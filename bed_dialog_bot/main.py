import asyncio
import logging
import time as _time

from telegram import Update
from telegram.ext import AIORateLimiter, Application, TypeHandler

from . import bedcoin, config, crypto, ton
from .config import BOT_TOKEN, DB_PATH
from .handlers import dispatch
from .storage import Storage

# Throttle for the noisy toncenter treasury-refresh failures (1 log/hour).
_last_treasury_warn = [0]

logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger(__name__)


class FloodSafeRateLimiter(AIORateLimiter):
    """AIORateLimiter plus a per-chat send throttle with BURST.

    Vanilla AIORateLimiter doesn't limit sends to a single private/business
    chat, so a burst (.spam/.troll/.phantom) to one contact trips Telegram's
    per-chat flood limit and earns a long RetryAfter penalty.

    This uses a per-chat token bucket (aiolimiter): the first few messages go
    out fast (feels snappy), then it settles to a safe sustained rate — so it
    never crashes into a flood but also isn't a crawling one-per-second. ULTRA
    sends get a bigger, faster bucket. Written signature-agnostically so it
    can't break the request pipeline.
    """

    _SEND_EXTRA = {"copyMessage", "forwardMessage", "sendMediaGroup"}

    def __init__(self, *args, burst: int = 6, sustained_rate: float = 1.2,
                 ultra_burst: int = 25, ultra_rate: float = 6.0, **kwargs):
        super().__init__(*args, **kwargs)
        self._burst, self._rate = burst, sustained_rate
        self._ultra_burst, self._ultra_rate = ultra_burst, ultra_rate
        self._buckets: dict = {}
        self._ultra_buckets: dict = {}

    def _throttled(self, endpoint) -> bool:
        return bool(endpoint) and (str(endpoint).startswith("send") or endpoint in self._SEND_EXTRA)

    def _bucket(self, chat_id, ultra):
        from aiolimiter import AsyncLimiter
        pool = self._ultra_buckets if ultra else self._buckets
        lim = pool.get(chat_id)
        if lim is None:
            burst = self._ultra_burst if ultra else self._burst
            rate = self._ultra_rate if ultra else self._rate
            lim = AsyncLimiter(burst, burst / rate)  # `burst` sends per (burst/rate)s
            if len(pool) > 5000:
                pool.clear()
            pool[chat_id] = lim
        return lim

    async def process_request(self, *args, **kwargs):
        chat_id, endpoint, rla = None, None, None
        try:
            endpoint = args[3] if len(args) > 3 else kwargs.get("endpoint")
            data = args[4] if len(args) > 4 else kwargs.get("data")
            rla = args[5] if len(args) > 5 else kwargs.get("rate_limit_args")
            if isinstance(data, dict):
                chat_id = data.get("chat_id")
        except Exception:
            chat_id = None
        # The base AIORateLimiter chokes on a dict rate_limit_args (it expects a
        # number), so our {"ultra": True} flag must be consumed here and stripped
        # to None before delegating.
        ultra = bool(isinstance(rla, dict) and rla.get("ultra"))
        args = list(args)
        if len(args) > 5:
            args[5] = None
        if "rate_limit_args" in kwargs:
            kwargs["rate_limit_args"] = None
        if chat_id is not None and self._throttled(endpoint):
            try:
                async with self._bucket(chat_id, ultra):
                    return await super().process_request(*args, **kwargs)
            except Exception:
                # Never let the throttle break the send pipeline.
                return await super().process_request(*args, **kwargs)
        return await super().process_request(*args, **kwargs)


async def _reminder_loop(application: Application) -> None:
    """Deliver due reminders roughly every 30 seconds."""
    storage: Storage = application.bot_data["storage"]
    import time as _time

    while True:
        try:
            for r in storage.due_reminders(int(_time.time())):
                try:
                    await application.bot.send_message(chat_id=r["user_id"], text=f"⏰ Напоминание:\n{r['text']}")
                except Exception:
                    logger.exception("Failed to deliver reminder %s", r["id"])
                storage.delete_reminder(r["id"])
        except Exception:
            logger.exception("Reminder loop error")
        # Matured stakes: return principal + interest.
        try:
            now = int(_time.time())
            for st in storage.due_stakes(now):
                payout = st["amount"] + st["amount"] * st["rate_bps"] // 10000
                storage.close_stake(st["id"], st["user_id"], payout)
                try:
                    await application.bot.send_message(
                        chat_id=st["user_id"],
                        text=f"🏦 Стейк созрел! Вам вернулось {payout} BED (было {st['amount']}).")
                except Exception:
                    pass
        except Exception:
            logger.exception("Stake loop error")
        # 🎟 Lottery daily draw (after the configured UTC hour, once per day).
        try:
            today = int(_time.time()) // 86400
            last = storage.get_setting("lottery_last_draw_day")
            last = int(last) if last and last.isdigit() else 0
            if _time.gmtime().tm_hour >= config.LOTTERY_DRAW_HOUR_UTC and today > last:
                entries = storage.lottery_entries()
                storage.set_setting("lottery_last_draw_day", str(today))
                if entries:
                    import random as _rnd
                    total = sum(e["tickets"] for e in entries)
                    pool = total * config.LOTTERY_TICKET_PRICE
                    prize = pool - pool * config.LOTTERY_RAKE_PERCENT // 100
                    pick = _rnd.randint(1, total)
                    acc, winner = 0, entries[-1]["user_id"]
                    for e in entries:
                        acc += e["tickets"]
                        if pick <= acc:
                            winner = e["user_id"]
                            break
                    rnd = storage.lottery_round()
                    storage.lottery_advance_round()
                    storage.add_bed(winner, prize, reason="lottery_win")
                    for e in entries:
                        won = e["user_id"] == winner
                        msg = (f"🎟 Лотерея #{rnd}: ты ПОБЕДИЛ! 🎉\n🏆 Банк {prize} BED зачислен! "
                               f"(билетов в розыгрыше: {total})"
                               if won else
                               f"🎟 Лотерея #{rnd} разыграна. Банк {prize} BED забрал другой участник. "
                               f"Новый раунд уже идёт — участвуй: /lottery")
                        try:
                            await application.bot.send_message(chat_id=e["user_id"], text=msg)
                        except Exception:
                            pass
        except Exception:
            logger.exception("Lottery draw error")
        # 🏷 Settle ended ID auctions.
        try:
            for pid in storage.due_auctions(int(_time.time())):
                res = storage.settle_auction(pid)
                if not res:
                    continue
                if res.get("winner"):
                    try:
                        await application.bot.send_message(
                            chat_id=res["winner"],
                            text=f"🏆 Ты выиграл аукцион! ID <b>{pid}</b> твой за {res['amount']} BED.",
                            parse_mode="HTML")
                    except Exception:
                        pass
                    try:
                        await application.bot.send_message(
                            chat_id=res["seller"],
                            text=f"💰 Твой ID {pid} продан на аукционе за {res['payout']} BED!")
                    except Exception:
                        pass
                elif res.get("refunded"):
                    try:
                        await application.bot.send_message(
                            chat_id=res["refunded"],
                            text=f"↩️ Аукцион ID {pid} отменён (продавец больше не владеет им) — ставка возвращена.")
                    except Exception:
                        pass
                # Unsold bot lot → return the ID to the free pool.
                if not res.get("winner") and res.get("seller") == config.SYSTEM_SELLER_ID:
                    storage.release_system_id(pid, config.SYSTEM_SELLER_ID)
        except Exception:
            logger.exception("Auction settle error")
        # 🤖 Auto-auction: every N minutes the bot lists a random free nice ID.
        try:
            now_ts = int(_time.time())
            last = storage.get_setting("auto_auction_last")
            last = int(last) if last and last.isdigit() else 0
            if now_ts - last >= config.AUTO_AUCTION_MINUTES * 60:
                storage.set_setting("auto_auction_last", str(now_ts))
                lot = storage.create_auto_auction(config.SYSTEM_SELLER_ID, config.ID_MAX_VALUE,
                                                  config.AUTO_AUCTION_HOURS)
                if lot:
                    tokens = [lot["pid"], "tier:" + lot["tier"]]
                    for wu in storage.wishers_for(tokens):
                        try:
                            await application.bot.send_message(
                                chat_id=wu,
                                text=(f"🤖 Аукцион! Бот выставил ID <b>{lot['pid']}</b> "
                                      f"(старт {lot['start']} BED, купить сразу {lot['buy_now']} BED). /idmarket"),
                                parse_mode="HTML")
                        except Exception:
                            pass
        except Exception:
            logger.exception("Auto-auction error")
        # 🗿 Aura: daily decay toward 0.
        try:
            today = int(_time.time()) // 86400
            last = storage.get_setting("aura_decay_day")
            last = int(last) if last and last.isdigit() else 0
            if today > last:
                storage.set_setting("aura_decay_day", str(today))
                for row in storage.aura_nonzero():
                    v = row["value"]
                    step = max(config.AURA_DECAY_MIN, int(abs(v) * config.AURA_DECAY_PCT))
                    step = min(step, abs(v))
                    storage.add_aura(row["user_id"], -step if v > 0 else step)
        except Exception:
            logger.exception("Aura decay error")
        # 🗿 Aura leaderboard: drip a daily opt-in prompt to users (throttled).
        try:
            from telegram import InlineKeyboardButton as _Btn, InlineKeyboardMarkup as _Kb
            now_ts = int(_time.time())
            ptick = storage.get_setting("aura_prompt_tick")
            ptick = int(ptick) if ptick and ptick.isdigit() else 0
            if now_ts - ptick >= 60:
                storage.set_setting("aura_prompt_tick", str(now_ts))
                today = now_ts // 86400
                sent = 0
                for u in storage.list_users():
                    if sent >= config.AURA_PROMPT_BATCH:
                        break
                    uid = u["user_id"]
                    if storage.get_aura_board(uid) or storage.get_setting(f"auranoask:{uid}") == "1":
                        continue
                    if storage.get_setting(f"auraday:{uid}") == str(today):
                        continue
                    storage.set_setting(f"auraday:{uid}", str(today))
                    kb = _Kb([[_Btn("✅ Да", callback_data="aura:yes"),
                               _Btn("🚫 Нет", callback_data="aura:no")]])
                    try:
                        await application.bot.send_message(
                            chat_id=uid,
                            text="🗿 Хочешь быть в <b>аура-лидерборде</b>? Отвечу — покажу топ-3 по ауре!",
                            parse_mode="HTML", reply_markup=kb)
                        sent += 1
                    except Exception:
                        pass
        except Exception:
            logger.exception("Aura prompt error")
        # 💞 Marriage anniversaries: reward couples at day milestones.
        try:
            today = int(_time.time()) // 86400
            last = storage.get_setting("anniv_day")
            last = int(last) if last and last.isdigit() else 0
            if today > last:
                storage.set_setting("anniv_day", str(today))
                now2 = int(_time.time())
                for cp in storage.couples_all():
                    days = (now2 - cp["since"]) // 86400
                    reached = cp["anniv_paid"]
                    for m in config.ANNIV_MILESTONES:
                        if days >= m > reached:
                            reached = m
                    if reached > cp["anniv_paid"]:
                        storage.couple_set_anniv(cp["pair"], reached)
                        coins = min(reached * 10, 3000)
                        aura = reached // 2
                        prem = 1 if reached >= 100 else 0
                        prem = 3 if reached >= 365 else prem
                        for u in (cp["a_id"], cp["b_id"]):
                            storage.add_coins(u, coins)
                            storage.add_aura(u, aura)
                            if prem:
                                storage.grant_premium_days(u, prem)
                            try:
                                await application.bot.send_message(
                                    chat_id=u,
                                    text=(f"💐 <b>Годовщина {reached} дней в браке!</b>\n"
                                          f"Награда паре: +{coins} монет, +{aura} ауры"
                                          + (f", +{prem} дн. премиума" if prem else "") + " 💞"),
                                    parse_mode="HTML")
                            except Exception:
                                pass
        except Exception:
            logger.exception("Anniversary error")
        # 🏠 Return expired ID rentals to their owners.
        try:
            for pid in storage.due_rentals(int(_time.time())):
                r = storage.return_rental(pid)
                if not r:
                    continue
                owner_id, renter_id = r
                for who, txt in ((owner_id, f"🏠 Аренда ID <b>{pid}</b> закончилась — он вернулся к тебе."),
                                 (renter_id, f"🏠 Срок аренды ID <b>{pid}</b> истёк — он вернулся владельцу.")):
                    try:
                        await application.bot.send_message(chat_id=who, text=txt, parse_mode="HTML")
                    except Exception:
                        pass
        except Exception:
            logger.exception("Rental return error")
        # 🔥 Weekly referral battle: award top inviters of the week that ended.
        try:
            cur_week = storage.current_week()
            last = storage.get_setting("refbattle_last_week")
            last = int(last) if last and last.lstrip("-").isdigit() else None
            if last is None:
                storage.set_setting("refbattle_last_week", str(cur_week))
            elif cur_week > last:
                winners = storage.ref_season_top(week=last, limit=len(config.REFERRAL_BATTLE_PRIZES))
                storage.set_setting("refbattle_last_week", str(cur_week))
                medals = ["🥇", "🥈", "🥉"]
                for i, w in enumerate(winners):
                    days = config.REFERRAL_BATTLE_PRIZES[i]
                    storage.grant_ultra_days(w["user_id"], days)
                    if i == 0:
                        storage.set_setting(f"ultratitle:{w['user_id']}", "Амбассадор")
                    try:
                        await application.bot.send_message(
                            chat_id=w["user_id"],
                            text=(f"🏆 Итоги батла пригласителей!\n{medals[i]} Ты в топе "
                                  f"({w['invites']} приглашений) — приз <b>{days} дн. ULTRA</b>"
                                  + (" + титул «Амбассадор» 🎖" if i == 0 else "") +
                                  "! Новая неделя пошла 🔥"),
                            parse_mode="HTML")
                    except Exception:
                        pass
        except Exception:
            logger.exception("Referral battle award error")
        # 🏆 Weekly duel tournament: award top-3 of the week that just ended.
        try:
            cur_week = storage.current_week()
            last = storage.get_setting("tournament_last_week")
            last = int(last) if last and last.lstrip("-").isdigit() else None
            if last is None:
                storage.set_setting("tournament_last_week", str(cur_week))
            elif cur_week > last:
                winners = storage.season_top(week=last, limit=len(config.TOURNAMENT_PRIZES))
                storage.set_setting("tournament_last_week", str(cur_week))
                medals = ["🥇", "🥈", "🥉"]
                for i, w in enumerate(winners):
                    prize = config.TOURNAMENT_PRIZES[i]
                    storage.add_bed(w["user_id"], prize, reason="tournament")
                    try:
                        await application.bot.send_message(
                            chat_id=w["user_id"],
                            text=(f"🏆 Итоги недельного турнира дуэлянтов!\n"
                                  f"{medals[i]} Ты в топе с {w['wins']} победами — приз "
                                  f"<b>{prize} BED</b> зачислен! Новый сезон уже идёт ⚔️"),
                            parse_mode="HTML")
                    except Exception:
                        pass
        except Exception:
            logger.exception("Tournament award error")
        # 🏰 Weekly clan war: winner takes the real-BED prize pool (staked by
        # all clans), split among its members by contribution.
        try:
            cur_week = storage.current_week()
            last = storage.get_setting("clanwar_last_week")
            last = int(last) if last and last.lstrip("-").isdigit() else None
            if last is None:
                storage.set_setting("clanwar_last_week", str(cur_week))
            elif cur_week > last:
                storage.set_setting("clanwar_last_week", str(cur_week))
                res = storage.settle_clan_war(week=last)
                if res:
                    share_by = dict(res["shares"])
                    for muid, amt in res["shares"]:
                        try:
                            await application.bot.send_message(
                                chat_id=muid,
                                text=(f"⚔️ <b>Победа в клан-войне!</b> {res['emblem']} {res['name']} "
                                      f"забрал котёл {res['pot']} 💎 BED — твоя доля <b>{amt} BED</b>! 🏆"),
                                parse_mode="HTML")
                        except Exception:
                            pass
                    # notify losing-clan leaders they lost their stake
                    for cw in storage.clan_war_top(week=last, limit=50):
                        if cw["clan_id"] == res["winner_clan"]:
                            continue
                        ldr = next((m["user_id"] for m in storage.clan_members(cw["clan_id"])
                                    if m["role"] == "leader"), None)
                        if ldr and storage.clan_war_staked(cw["clan_id"], last) > 0:
                            try:
                                await application.bot.send_message(
                                    chat_id=ldr,
                                    text=f"⚔️ Клан-война окончена. {res['emblem']} {res['name']} победил и забрал котёл. "
                                         "Ставка сгорела — в следующий раз! 🏰")
                            except Exception:
                                pass
        except Exception:
            logger.exception("Clan war award error")
        # Price alerts + hourly price history for the chart.
        try:
            price = bedcoin.price_stars(storage)
            storage.record_price((int(_time.time()) // 3600) * 3600, price)  # one point/hour
            for al in storage.all_price_alerts():
                hit = (price >= al["target"]) if al["above"] else (price <= al["target"])
                if hit:
                    storage.del_price_alert(al["id"])
                    try:
                        await application.bot.send_message(
                            chat_id=al["user_id"],
                            text=f"🔔 Курс BED достиг {price:.2f}⭐ (ваш алерт: {al['target']}⭐)!")
                    except Exception:
                        pass
        except Exception:
            logger.exception("Price-alert loop error")
        # 🎁 Creator giveaways: draw a winner when a raffle's timer ends.
        try:
            import random as _rnd
            for gid in storage.due_giveaways(int(_time.time())):
                g = storage.get_giveaway(gid)
                if not g:
                    continue
                storage.set_giveaway_status(gid, "done")
                entrants = [u for u in storage.giveaway_entrants(gid) if u != g["host_id"]]
                if not entrants:
                    # No participants — refund the host's locked BED.
                    storage.add_bed(g["host_id"], g["prize"], reason="giveaway_refund")
                    try:
                        await application.bot.send_message(
                            chat_id=g["host_id"],
                            text=f"🎁 Розыгрыш #{gid}: участников не было — {g['prize']} BED возвращены тебе.")
                    except Exception:
                        pass
                    continue
                winner = _rnd.choice(entrants)
                storage.add_bed(winner, g["prize"], reason="giveaway_win")
                try:
                    await application.bot.send_message(
                        chat_id=winner,
                        text=f"🎉 Ты ПОБЕДИЛ в розыгрыше #{gid}! 🏆 +{g['prize']} BED зачислены!")
                except Exception:
                    pass
                for u in entrants:
                    if u == winner:
                        continue
                    try:
                        await application.bot.send_message(
                            chat_id=u,
                            text=f"🎁 Розыгрыш #{gid} завершён. В этот раз повезло другому — "
                                 "не расстраивайся, будут ещё!")
                    except Exception:
                        pass
                try:
                    await application.bot.send_message(
                        chat_id=g["host_id"],
                        text=f"🎁 Твой розыгрыш #{gid} завершён! Победитель определён "
                             f"({len(entrants)} участников). 🏆 {g['prize']} BED ушли счастливчику.")
                except Exception:
                    pass
        except Exception:
            logger.exception("Giveaway settle error")
        await asyncio.sleep(30)


async def _crypto_loop(application: Application) -> None:
    """Poll pending Crypto Pay invoices and grant premium once paid."""
    if not crypto.is_enabled():
        return
    storage: Storage = application.bot_data["storage"]
    while True:
        try:
            pending = storage.pending_crypto_invoices()
            if pending:
                by_id = {p["invoice_id"]: p for p in pending}
                invoices = await crypto.get_invoices(list(by_id.keys()))
                for inv in invoices:
                    inv_id = int(inv.get("invoice_id", 0))
                    p = by_id.get(inv_id)
                    if not p:
                        continue
                    status = inv.get("status")
                    if status == "paid":
                        until = storage.grant_premium_days(p["user_id"], p["days"])
                        storage.delete_crypto_invoice(inv_id)
                        try:
                            await application.bot.send_message(
                                chat_id=p["user_id"],
                                text=f"✅ Оплата получена! Премиум активен на {p['days']} дн.",
                            )
                        except Exception:
                            logger.exception("Failed to notify crypto payer %s", p["user_id"])
                    elif status == "expired":
                        storage.delete_crypto_invoice(inv_id)
        except Exception:
            logger.exception("Crypto loop error")
        await asyncio.sleep(45)


async def _deposit_loop(application: Application) -> None:
    """Poll the TON treasury for incoming BED deposits and credit balances."""
    if not ton.configured():
        return
    storage: Storage = application.bot_data["storage"]
    # 🛡 Fresh-start guard: after a DB reset the ton_deposits table is empty, so
    # the poller would re-credit EVERY historical on-chain deposit (phantom BED).
    # On the first cycle, mark all current on-chain deposits as already processed
    # WITHOUT crediting, and zero any phantom balances once. Only genuinely NEW
    # deposits after this baseline get credited.
    if storage.get_setting("deposit_baseline") != "1":
        try:
            baseline = await ton.fetch_deposits(200)
            for d in baseline:
                tx = d.get("tx_hash")
                if tx:
                    storage.record_deposit(tx, ton.match_user(d.get("comment")) or 0, 0, 0)
            storage.wipe_bed_balances()
            storage.set_setting("deposit_baseline", "1")
            logger.warning("Deposit baseline set: %d historical deposits marked seen, "
                           "balances zeroed (fresh start).", len(baseline))
        except Exception:
            logger.exception("Deposit baseline failed; will retry next boot")
    while True:
        try:
            for d in await ton.fetch_deposits(40):
                tx = d.get("tx_hash")
                if not tx or storage.deposit_seen(tx):
                    continue
                uid = ton.match_user(d.get("comment"))
                amount = float(d.get("amount") or 0)  # may be fractional
                if uid and amount > 0:
                    new_bal, dust, credited = storage.credit_bed_fractional(uid, amount)
                    storage.record_deposit(tx, uid, credited, 1)
                    tail = f"\n💫 В копилке ещё {dust:.4f} BED (зачислю с добора)." if dust > 1e-6 else ""
                    try:
                        await application.bot.send_message(
                            chat_id=uid,
                            text=f"✅ Пополнение {amount:.4f} BED! Баланс: {new_bal} BED.{tail}".replace(".0000", ""),
                        )
                    except Exception:
                        logger.exception("Failed to notify depositor %s", uid)
                else:
                    # Unmatched (no/bad comment): record without crediting so a
                    # super-admin can resolve it with /credit.
                    storage.record_deposit(tx, uid or 0, int(amount), 0)
                    logger.warning("Unmatched BED deposit %s amount=%s comment=%r",
                                   tx, amount, d.get("comment"))
            # Refresh cached treasury stats for the Wallet menu.
            try:
                bed = await ton.treasury_bed_balance()
                ton_bal = await ton.treasury_ton_balance()
                addr = await ton.treasury_address()
                bedcoin.cache_treasury(storage, bed, ton_bal, addr)
            except Exception:
                # toncenter is often flaky (500/timeout) — log at most once an
                # hour so it doesn't flood the log buffer.
                nowt = int(_time.time())
                if nowt - _last_treasury_warn[0] > 3600:
                    _last_treasury_warn[0] = nowt
                    logger.warning("Treasury stats refresh failing (toncenter), throttled 1/h.")
        except Exception:
            logger.exception("Deposit loop error")
        await asyncio.sleep(config.TON_DEPOSIT_POLL_SECONDS)


async def _backup_loop(application: Application) -> None:
    """Every BACKUP_INTERVAL_HOURS, send a consistent DB snapshot to the admin."""
    import os
    import sqlite3
    import tempfile
    import gzip
    import shutil

    interval = max(1, config.BACKUP_INTERVAL_HOURS) * 3600
    while True:
        await asyncio.sleep(interval)
        tmp = os.path.join(tempfile.gettempdir(), "bed_dialog_backup.db")
        gz = tmp + ".gz"
        try:
            # Online backup — safe to run while the bot is using the DB.
            src = sqlite3.connect(DB_PATH)
            dst = sqlite3.connect(tmp)
            with dst:
                src.backup(dst)
            src.close()
            dst.close()
            # Gzip it — a SQLite DB compresses several-fold, keeping us under
            # Telegram's 50 MB bot-upload limit far longer.
            with open(tmp, "rb") as f_in, gzip.open(gz, "wb", compresslevel=9) as f_out:
                shutil.copyfileobj(f_in, f_out)
            import time as _t
            stamp = _t.strftime("%Y-%m-%d_%H-%M")
            size = os.path.getsize(gz)
            if size > 49 * 1024 * 1024:
                # Too large even compressed — don't fail silently; warn the admin.
                await application.bot.send_message(
                    chat_id=config.BACKUP_CHAT_ID,
                    text=(f"⚠️ Авто-бэкап БД не отправлен: архив {size // 1024 // 1024} МБ "
                          f"(> лимита Telegram 50 МБ). База разрослась — нужна чистка "
                          f"старых захватов или внешний бэкап."))
            else:
                with open(gz, "rb") as fh:
                    await application.bot.send_document(
                        chat_id=config.BACKUP_CHAT_ID, document=fh,
                        filename=f"bed_dialog_{stamp}.db.gz",
                        caption=f"💾 Авто-бэкап БД ({stamp}, {size // 1024 // 1024 or 1} МБ, gzip)",
                    )
        except Exception:
            logger.exception("Backup failed")
        finally:
            for p in (tmp, gz):
                try:
                    os.remove(p)
                except Exception:
                    pass


def _run_boot_admin(storage) -> None:
    """One-time admin actions driven by env vars (guarded so they run once):
    BOOT_GRANT_ULTRA = "<username>[:days|:forever]"  (grant ULTRA to a username)
    BOOT_MAKE_PROMOS = "<count>:<days>"              (create N premium promo codes)
    Results are logged with WARNING so they're easy to find in the deploy logs.
    """
    import os as _os
    import secrets as _secrets
    # BOOT_UNGOD = "<id|@user>[,<id|@user>…]" — revoke the ВЛАДЫКА rank at boot.
    try:
        u = (_os.environ.get("BOOT_UNGOD", "") or "").strip()
        if u and storage.get_setting(f"bootungod:{u}") != "1":
            for part in u.replace(",", " ").split():
                _uid = int(part) if part.lstrip("-").isdigit() else storage.find_user_by_username(part.lstrip("@"))
                if _uid:
                    storage.set_god(_uid, False)
                    logger.warning("BOOT: revoked ВЛАДЫКА from %s", _uid)
            storage.set_setting(f"bootungod:{u}", "1")
    except Exception:
        logger.exception("BOOT_UNGOD failed")
    # BOOT_GRANT_GOD = "<username|id>" — grant the ВЛАДЫКА rank at boot (once).
    try:
        gg = (_os.environ.get("BOOT_GRANT_GOD", "") or "").strip()
        if gg and storage.get_setting(f"bootgod:{gg}") != "1":
            _guid = int(gg) if gg.lstrip("-").isdigit() else storage.find_user_by_username(gg.lstrip("@"))
            if _guid:
                storage.set_god(_guid, True)
                logger.warning("BOOT: granted ВЛАДЫКА to %s (id %s)", gg, _guid)
                storage.set_setting(f"bootgod:{gg}", "1")
            else:
                logger.warning("BOOT: god grant FAILED — %s not found (must /start first)", gg)
    except Exception:
        logger.exception("BOOT_GRANT_GOD failed")
    try:
        g = (_os.environ.get("BOOT_GRANT_ULTRA", "") or "").strip()
        if g and storage.get_setting(f"bootgrant:{g}") != "1":
            parts = g.split(":")
            uname = parts[0].lstrip("@")
            dur = parts[1].strip().lower() if len(parts) > 1 else "forever"
            uid = storage.find_user_by_username(uname)
            if not uid:
                logger.warning("BOOT: ULTRA grant FAILED — @%s not found (must /start the bot first)", uname)
            else:
                if dur in ("forever", "навсегда", "0"):
                    storage.grant_ultra_forever(uid)
                    logger.warning("BOOT: granted ULTRA FOREVER to @%s (id %s)", uname, uid)
                else:
                    storage.grant_ultra_days(uid, int(dur))
                    logger.warning("BOOT: granted ULTRA %s days to @%s (id %s)", dur, uname, uid)
                storage.set_setting(f"bootgrant:{g}", "1")
    except Exception:
        logger.exception("BOOT_GRANT_ULTRA failed")
    try:
        p = (_os.environ.get("BOOT_MAKE_PROMOS", "") or "").strip()
        if p and storage.get_setting(f"bootpromos:{p}") != "1":
            cnt_s, days_s = (p.split(":") + ["1"])[:2]
            cnt, days = int(cnt_s), int(days_s)
            codes = []
            for _ in range(max(0, cnt)):
                code = "PREM-" + _secrets.token_hex(3).upper()
                storage.create_promo(code, days, 1)
                codes.append(code)
            if codes:
                logger.warning("BOOT: created %d premium promos (%d days, 1 use each): %s",
                               cnt, days, ", ".join(codes))
                storage.set_setting(f"bootpromos:{p}", "1")
    except Exception:
        logger.exception("BOOT_MAKE_PROMOS failed")


async def _run_boot_broadcast(application: Application) -> None:
    """One-shot broadcast driven by the BOOT_BROADCAST env var, so an operator
    can fire a mailing to ALL users by setting the text and redeploying.

    Guarded by a per-text hash flag (marked BEFORE sending) so a restart never
    re-sends the same text to everyone. Changing the text = a new broadcast.
    If SUBSCRIBE_CHANNEL is set (and BOOT_BROADCAST_SALE != "0"), the 50⭐ promo
    buttons are attached to every message. Sent as HTML."""
    import os as _os
    import hashlib as _hash
    storage: Storage = application.bot_data["storage"]
    text = (_os.environ.get("BOOT_BROADCAST", "") or "").strip()
    if not text:
        return
    sig = _hash.sha1(text.encode("utf-8")).hexdigest()[:12]
    if storage.get_setting(f"bootbcast:{sig}") == "1":
        return
    storage.set_setting(f"bootbcast:{sig}", "1")  # mark first → no double-send
    try:
        from . import config, handlers
        kb = None
        # Choose the broadcast's buttons. BOOT_BROADCAST_KB forces a choice:
        # "discount" = ULTRA bug-discount buttons, "sale" = channel-sub promo,
        # "none" = no buttons. Default: discount while it's active, else sale.
        _kbsel = (_os.environ.get("BOOT_BROADCAST_KB", "") or "").strip().lower()
        if not _kbsel:
            _kbsel = "discount" if config.bug_discount_active() else "sale"
        try:
            if _kbsel == "discount":
                kb = handlers._bug_discount_keyboard()
            elif _kbsel == "sale" and config.SUBSCRIBE_CHANNEL:
                kb = handlers._sale_keyboard()
        except Exception:
            kb = None
        recipients = storage.all_user_ids()
        logger.warning("BOOT_BROADCAST: sending to %d users (sig %s)…", len(recipients), sig)
        sent = failed = 0
        for uid in recipients:
            try:
                await application.bot.send_message(
                    chat_id=uid, text=text, parse_mode="HTML",
                    reply_markup=kb, disable_web_page_preview=True)
                sent += 1
            except Exception:
                failed += 1
            await asyncio.sleep(0.05)
        logger.warning("BOOT_BROADCAST done (sig %s): delivered %d, failed %d", sig, sent, failed)
        try:
            await application.bot.send_message(
                chat_id=config.BACKUP_CHAT_ID,
                text=f"📢 Рассылка завершена: доставлено {sent}, не удалось {failed}.")
        except Exception:
            pass
    except Exception:
        logger.exception("BOOT_BROADCAST failed")


DEFAULT_BDAY_TEXT = (
    "🎉 Приве-е-ет! С Днём Рождения! 🎂🥳\n"
    "Желаю тебе всего самого лучшего: здоровья, счастья, любви и чтобы все "
    "мечты сбывались! 💛"
)


async def _birthday_congrats_loop(application: Application) -> None:
    """Once a day, auto-congratulate the owner's contacts whose birthday is today
    (owner opt-in via 'autobday:<owner_id>'). Sent on the owner's behalf over the
    business connection; guarded so each contact gets at most one congrats/year.
    Birthdays come from getChat().birthdate (visible only if the contact shares
    their birthday with the owner)."""
    storage: Storage = application.bot_data["storage"]
    import time as _t
    import os as _os
    off = int(_os.environ.get("BDAY_TZ_OFFSET", "3"))      # MSK = UTC+3
    send_h = int(_os.environ.get("BDAY_SEND_HOUR", "0"))
    send_m = int(_os.environ.get("BDAY_SEND_MIN", "1"))
    while True:
        try:
            ltime = _t.time() + off * 3600          # local (MSK) epoch
            lt = _t.gmtime(ltime)                    # local wall-clock as struct
            day_idx = int(ltime) // 86400            # local day index
            if (storage.get_setting("bday_congrats_day") != str(day_idx)
                    and (lt.tm_hour, lt.tm_min) >= (send_h, send_m)):
                storage.set_setting("bday_congrats_day", str(day_idx))
                today = lt
                since = int(_t.time()) - 120 * 86400  # contacts active last ~4 months
                for owner_id in storage.connected_owner_ids():
                    if storage.get_setting(f"autobday:{owner_id}") != "1":
                        continue
                    bcid = storage.get_bcid_for_owner(owner_id)
                    if not bcid:
                        continue
                    tmpl = storage.get_setting(f"bdaytext:{owner_id}") or DEFAULT_BDAY_TEXT
                    for chat_id in storage.list_owner_contacts(owner_id, since):
                        try:
                            full = await application.bot.get_chat(chat_id)
                            bd = getattr(full, "birthdate", None)
                            if not bd or bd.day != today.tm_mday or bd.month != today.tm_mon:
                                continue
                            key = f"bdaysent:{owner_id}:{chat_id}:{today.tm_year}"
                            if storage.get_setting(key) == "1":
                                continue
                            name = getattr(full, "first_name", None) or ""
                            await application.bot.send_message(
                                chat_id=chat_id, business_connection_id=bcid,
                                text=tmpl.replace("{name}", name).replace("{имя}", name))
                            storage.set_setting(key, "1")
                            try:
                                await application.bot.send_message(
                                    chat_id=owner_id,
                                    text=f"🎂 Поздравил {name or chat_id} с днём рождения от твоего имени.")
                            except Exception:
                                pass
                            await asyncio.sleep(1)
                        except Exception:
                            pass
                        await asyncio.sleep(0.3)  # throttle getChat
        except Exception:
            logger.exception("Birthday congrats loop error")
        await asyncio.sleep(60)  # re-check every minute (fires once per local day)


async def _widget_watch_loop(application: Application) -> None:
    """Silently probe HTML-widget availability (Bot API 10.4). While Telegram
    keeps our bot gated, sendWidget returns NOT_ALLOWED. The moment it's ungated
    the probe succeeds — then notify the owner once and stop. Each failed probe
    is silent (no message)."""
    import os as _os
    storage: Storage = application.bot_data["storage"]
    from . import config as _cfg
    if storage.get_setting("widgets_live") == "1":
        return
    interval = max(1, int(_os.environ.get("WIDGET_WATCH_HOURS", "3"))) * 3600
    while True:
        await asyncio.sleep(interval)
        if storage.get_setting("widgets_live") == "1":
            return
        try:
            await application.bot.do_api_request(
                "sendWidget",
                api_kwargs={"chat_id": _cfg.BACKUP_CHAT_ID, "html": "<b>✅ widgets live</b>"})
        except Exception:
            continue  # still gated (NOT_ALLOWED) or transient — keep waiting
        # Success → Telegram ungated widgets for this bot.
        storage.set_setting("widgets_live", "1")
        logger.warning("🎉 HTML widgets UNLOCKED for this bot!")
        try:
            await application.bot.send_message(
                chat_id=_cfg.BACKUP_CHAT_ID,
                text="🎉 HTML-виджеты включились для бота! Теперь /app шлёт настоящий виджет. "
                     "Напиши мне — докручу дизайн и живой интерактив.")
        except Exception:
            pass
        return


async def _post_init(application: Application) -> None:
    _run_boot_admin(application.bot_data["storage"])
    # 🌐 Mini App web server (serves the web_app page). Best-effort: a failure
    # here must never take the bot down.
    try:
        from . import webserver
        application.create_task(webserver.start_webserver(application))
        logger.info("🌐 Mini App web server scheduled.")
    except Exception:
        logger.exception("webserver scheduling failed")
    # 🧩 Make the chat "Menu" button open the Mini App (web_app) for everyone.
    try:
        from telegram import MenuButtonWebApp, WebAppInfo
        from . import config as _cfg
        if _cfg.MINIAPP_URL:
            await application.bot.set_chat_menu_button(
                menu_button=MenuButtonWebApp(
                    text="Меню", web_app=WebAppInfo(url=_cfg.MINIAPP_URL)))
            logger.info("🧩 Default menu button → Mini App.")
    except Exception:
        logger.exception("set_chat_menu_button failed")
    application.create_task(_run_boot_broadcast(application))
    application.create_task(_widget_watch_loop(application))
    application.create_task(_reminder_loop(application))
    application.create_task(_crypto_loop(application))
    application.create_task(_deposit_loop(application))
    application.create_task(_backup_loop(application))
    application.create_task(_birthday_congrats_loop(application))
    # 🎂 Optional userbot: "eternal birthday" on the owner's own account (only
    # runs when TG_API_ID/TG_API_HASH/USERBOT_SESSION are configured).
    from . import userbot
    if userbot.enabled():
        application.create_task(userbot.birthday_loop(application))
        logger.info("🎂 Userbot birthday feature enabled.")
        # Power features (online + anti-delete + one-time + ghost + commands)
        # run on ONE persistent MTProto client, so online lives here, not in the
        # separate online_loop (avoids two connections on the same session).
        from . import userbot_power
        application.create_task(userbot_power.run(application))
        logger.info("🛰️ Userbot power features enabled.")


def _restore_seed_if_needed() -> None:
    """One-time migration: if the DB volume is empty but a bundled _seed.db
    exists, restore it before the bot opens the database. No-op once the DB
    exists, so it never overwrites live data."""
    import os
    import shutil
    if os.path.exists(DB_PATH):
        return
    here = os.path.dirname(__file__)
    candidates = [
        "_seed.db",
        os.path.join(os.path.dirname(here), "_seed.db"),
        os.path.join(here, "_seed.db"),
    ]
    for cand in candidates:
        if os.path.exists(cand):
            db_dir = os.path.dirname(DB_PATH)
            if db_dir:
                os.makedirs(db_dir, exist_ok=True)
            shutil.copy(cand, DB_PATH)
            logger.info("Restored database from seed %s -> %s", cand, DB_PATH)
            return


def main() -> None:
    _restore_seed_if_needed()
    application = (
        Application.builder()
        .token(BOT_TOKEN)
        .concurrent_updates(True)
        # Unified anti-flood: overall + per-chat throttle so bursts to one chat
        # can't trip Telegram's flood limit.
        .rate_limiter(FloodSafeRateLimiter(
            overall_max_rate=25, overall_time_period=1,
            group_max_rate=18, group_time_period=60,
            max_retries=2,
            burst=6, sustained_rate=1.2, ultra_burst=25, ultra_rate=6.0))
        .post_init(_post_init)
        .build()
    )
    application.bot_data["storage"] = Storage(DB_PATH)
    application.add_handler(TypeHandler(Update, dispatch))
    application.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
