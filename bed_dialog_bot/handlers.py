import asyncio
import html
import io
import logging
import os
import re
import time
from datetime import datetime
from typing import Optional, Tuple

from telegram import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    InlineQueryResultArticle,
    InputTextMessageContent,
    LabeledPrice,
    Message,
    Update,
    WebAppInfo,
)
from telegram.ext import ContextTypes

from . import admin, adlink, bedcoin, casino, cmdengine, commands, config, crypto, formatting, i18n, idrarity, media, menus, texts, ton, workink
from .storage import Storage


async def _require_perm(message, storage: Storage, perm: str) -> bool:
    """True if the sender may run a command needing `perm`. Ranked admins who
    lack it get a notice; non-admins are ignored silently (command stays hidden)."""
    uid = message.from_user.id
    if admin.has_perm(storage, uid, perm):
        return True
    if admin.is_admin(storage, uid):
        await message.reply_text("⛔ Недостаточно прав для этой команды.")
    return False

_ASSETS_DIR = os.path.join(os.path.dirname(__file__), "assets")
BANNER_MAIN = os.path.join(_ASSETS_DIR, "banner_main.png")
BANNER_CONNECT = os.path.join(_ASSETS_DIR, "banner_connect.png")


async def _send_banner(context, chat_id, path, caption=None, reply_markup=None, parse_mode=None) -> bool:
    try:
        with open(path, "rb") as fh:
            await context.bot.send_photo(
                chat_id=chat_id, photo=fh, caption=caption,
                reply_markup=reply_markup, parse_mode=parse_mode,
            )
        return True
    except Exception:
        logger.exception("Failed to send banner %s", path)
        return False

_GIVE_PREMIUM_RE = re.compile(r"^/give\s+premium\s+(\d+)\s+(\d+)\s*$")
_GIVEULTRA_RE = re.compile(r"^/giveultra\s+(\S+)(?:\s+(\S+))?\s*$")
_SUPPORT_RE = re.compile(r"^/support(?:\s+(.+))?$", re.DOTALL)
_SUGGEST_RE = re.compile(r"^/suggest(?:\s+(.+))?$", re.DOTALL)
_REPLY_RE = re.compile(r"^/reply\s+(\d+)\s+(.+)$", re.DOTALL)
_BLACKLIST_RE = re.compile(r"^/blacklist\s+(\d+)(?:\s+(.+))?$", re.DOTALL)
_UNBLACKLIST_RE = re.compile(r"^/unblacklist\s+(\d+)\s*$")
_LOG_RE = re.compile(r"^/log\s+(\d+)\s+(\d+)([mhdw])\s*$")
_PHOTOLOG_RE = re.compile(r"^/photolog\s+(\d+)\s+(\d+)([mhdw])\s*$")
_BROADCAST_RE = re.compile(r"^/broadcast\s+(.+)$", re.DOTALL)
_CLOSE_RE = re.compile(r"^/close\s+(\d+)\s*$")
_CLEARLOG_RE = re.compile(r"^/clearlog\s+(\d+|all)\s*$")
_CLEARPHOTOLOG_RE = re.compile(r"^/clearphotolog\s+(\d+|all)\s*$")
_GETLOG_RE = re.compile(r"^/getlog\s+(\d+)\s*$")
_STOPLOG_RE = re.compile(r"^/stoplog\s+(\d+)\s*$")
_CHECKLOG_RE = re.compile(r"^/checklog\s+(\d+)\s*$")
_PHOTOLOGCHECK_RE = re.compile(r"^/photologcheck\s+(\d+)\s*$")
_CHATLOG_RE = re.compile(r"^/chatlog\s+(\d+)\s+(\d+)\s*$")
_TIMELINE_RE = re.compile(r"^/timeline\s+(\d+)\s*$")
_ASK_RE = re.compile(r"^/ask(?:\s+(.+))?$", re.DOTALL)
_ACCEPT_RE = re.compile(r"^/accept\s+(\d+)\s*$")
_REDEEM_RE = re.compile(r"^/redeem\s+(\S+)\s*$")
_CREATEPROMO_RE = re.compile(r"^/createpromo\s+(\S+)\s+(\d+)\s+(\d+)\s*$")
_GIFT_RE = re.compile(r"^/gift\s+(\d+)\s+(\d+)\s*$")
_SETMEDIA_RE = re.compile(r"^/setmedia\s+(\S+)\s+(\d+)(?:\s+(\d+))?\s*$")
_UNMEDIA_RE = re.compile(r"^/unmedia\s+(\S+)\s*$")
_MEDIAPAY_RE = re.compile(r"^/mediapay\s+(\S+)\s+(\d+)(?:\s+(.+))?$", re.DOTALL)
_BEDPROMO_RE = re.compile(r"^/bedpromo\s+(\d+)\s+(\d+)\s*$")
_WRITE_RE = re.compile(r"^/write\s+(\d+)\s+(-?\d+)\s+(.+)$", re.DOTALL)
_REMIND_RE = re.compile(r"^/remind\s+(\d+)([mhd])\s+(.+)$", re.DOTALL)
_PROFILE_RE = re.compile(r"^/profile(?:\s+(\d+))?\s*$")
_SEARCHALL_RE = re.compile(r"^/searchall\s+(.+)$", re.DOTALL)

_CAPTURE_LABELS = {"msg": "СООБЩЕНИЕ", "edit": "ИЗМЕНЕНО", "delete": "УДАЛЕНО"}

_DURATION_UNITS = {"m": 60, "h": 3600, "d": 86400, "w": 604800}

logger = logging.getLogger(__name__)


def _apply_discount(storage, uid, stars: int) -> int:
    """Apply the active discount promo (if the user opted in) to a Stars price."""
    pct = storage.discount_pct_for(uid)
    return max(1, round(stars * (100 - pct) / 100)) if pct else stars


def _fmt_premium(ts) -> str:
    """Format a premium-until timestamp, guarding huge/overflowing values."""
    try:
        if ts and ts >= 9000000000:  # lifetime sentinel
            return "навсегда ♾"
        return datetime.fromtimestamp(ts).strftime("%d.%m.%Y")
    except (ValueError, OverflowError, OSError, TypeError):
        return "надолго"


async def _is_subscribed(context, user_id: int) -> bool:
    """True if user_id is a member of config.SUBSCRIBE_CHANNEL. The bot must be
    an admin/member of that channel to check. Returns False on any error
    (channel unset, bot not admin, user not found)."""
    if not config.SUBSCRIBE_CHANNEL:
        return False
    try:
        m = await context.bot.get_chat_member(config.SUBSCRIBE_CHANNEL, user_id)
        return getattr(m, "status", None) in ("member", "administrator", "creator", "owner")
    except Exception:
        return False


def _sale_keyboard():
    """Button row for the 50⭐ subscriber promo."""
    rows = []
    link = config.SUBSCRIBE_CHANNEL_LINK or (
        f"https://t.me/{config.SUBSCRIBE_CHANNEL.lstrip('@')}"
        if config.SUBSCRIBE_CHANNEL.startswith("@") else "")
    if link:
        rows.append([InlineKeyboardButton("📣 Подписаться на канал", url=link)])
    rows.append([InlineKeyboardButton(
        f"✅ Я подписан — премиум за {config.SUB_PROMO_STARS}⭐",
        callback_data="subpromo:buy", api_kwargs={"style": "success"})])
    return InlineKeyboardMarkup(rows)


def _bug_discount_keyboard():
    """Buttons for the bug-apology discount broadcast: one opens the discounted
    ULTRA section, one opens the full functionality laid out by category."""
    return InlineKeyboardMarkup([
        [InlineKeyboardButton("🔱 Забрать ULTRA со скидкой", callback_data="menu:ultra",
                              api_kwargs={"style": "danger"})],
        [InlineKeyboardButton("📋 Все функции по полочкам", callback_data="menu:cmds",
                              api_kwargs={"style": "success"})],
    ])


# 🪄 /app — a vibey HTML "mini app" widget (Bot API 10.4 sendWidget). One HTML
# doc, inline CSS/JS, QuickJS (no network). Buttons deep-link into the bot via
# TelegramWidget.openTelegramLink. Placeholders filled per user at send time.
# Kept small (well under the 4 KB zlib-compressed limit).
def _load_app_widget() -> str:
    """Full Bed Dialog menu as a single self-contained HTML widget.

    Multi-screen SPA driven by local QuickJS (home grid -> every section ->
    back). No animation (CPU budget), no network. Placeholders {STATUS}/{BED}/
    {BOT} are filled per user at send time. Stays under the 4 KB zlib limit.
    """
    import os
    try:
        path = os.path.join(os.path.dirname(__file__), "app_widget.html")
        with open(path, "r", encoding="utf-8") as fh:
            return fh.read()
    except Exception:
        logger.exception("app_widget.html load failed")
        return (
            "<div style='padding:18px;color:#fff;background:#140026;"
            "border-radius:16px'>👑 Bed Dialog — открой меню: /menu</div>"
        )


_APP_WIDGET_HTML = _load_app_widget()


async def _submit_ticket(message, context, storage: Storage, ticket_message: str,
                         *, kind: str = "support", photo_file_id=None) -> int:
    """Create a ticket (optionally with a photo) and notify the ticket admins."""
    name, username = _display_name(message)
    body = (ticket_message or "").strip() or "(без текста)"
    ticket_id = storage.create_ticket(
        user_id=message.from_user.id, chat_id=message.chat_id,
        name=name, username=username, message=body, kind=kind, photo_file_id=photo_file_id,
    )
    if storage.is_ultra(message.from_user.id):
        badge = "🔱 ULTRA — ПРИОРИТЕТ! Ответить моментально.\n"
    elif storage.is_premium(message.from_user.id):
        badge = "💎 ПРЕМИУМ\n"
    else:
        badge = ""
    if kind == "tg_help":
        await message.reply_text(
            f"❓ Ваш вопрос #{ticket_id} отправлен. Как только админ примет — вам ответят."
        )
        notify = (f"{badge}❓ Вопрос по Telegram #{ticket_id}\n"
                  f"👤 {formatting.format_sender(name, username)}\n🆔 {message.from_user.id}\n\n"
                  f"{body}\n\nПринять: /accept {ticket_id}\nОтветить: /reply {ticket_id} <текст>")
    elif kind == "suggest":
        await message.reply_text(
            f"💡 Спасибо! Ваше предложение #{ticket_id} отправлено команде. "
            "Если возьмём в работу — сообщим."
        )
        notify = (f"{badge}💡 ПРЕДЛОЖЕНИЕ #{ticket_id}\n"
                  f"👤 {formatting.format_sender(name, username)}\n🆔 {message.from_user.id}\n\n"
                  f"{body}\n\nОтветить: /reply {ticket_id} <текст>")
    else:
        await message.reply_text(texts.build_ticket_created_text(ticket_id))
        notify = badge + texts.build_ticket_notification(
            ticket_id, name, username, body, message.from_user.id, "лог" in body.lower())
    if photo_file_id:
        notify += "\n📎 С фото ⬇️"
    for admin_id in admin.admin_ids_with(storage, "tickets"):
        try:
            if photo_file_id:
                await context.bot.send_photo(chat_id=admin_id, photo=photo_file_id, caption=notify[:1024])
            else:
                await context.bot.send_message(chat_id=admin_id, text=notify)
        except Exception:
            logger.exception("Failed to notify admin %s about ticket %s", admin_id, ticket_id)
    return ticket_id


async def _redeem_adlink(message, context, storage: Storage, token: str) -> None:
    """Grant premium when a user returns to the bot after the ad-link."""
    uid = message.from_user.id
    if config.ADLINK_COOLDOWN_SECONDS > 0:
        last = storage.last_adlink_reward(uid)
        wait = config.ADLINK_COOLDOWN_SECONDS - (int(time.time()) - last)
        if last and wait > 0:
            await message.reply_text(f"⏳ Следующий бесплатный премиум будет доступен через ~{wait // 3600 + 1} ч.")
            return
    if not storage.use_adlink_token(token, uid):
        await message.reply_text("❌ Ссылка недействительна или уже использована. Возьмите новую в меню.")
        return
    until = storage.grant_premium_days(uid, config.ADLINK_REWARD_DAYS)
    await message.reply_text(
        f"✅ Спасибо! Премиум +{config.ADLINK_REWARD_DAYS} дн. Активен до {_fmt_premium(until)}. 🎉"
    )


async def _send_reward_link(query_or_msg, context, storage: Storage, uid: int, chat_id: int) -> None:
    """Send the easiest available free-premium flow (ad-link preferred)."""
    if adlink.enabled():
        if config.ADLINK_COOLDOWN_SECONDS > 0:
            last = storage.last_adlink_reward(uid)
            wait = config.ADLINK_COOLDOWN_SECONDS - (int(time.time()) - last)
            if last and wait > 0:
                await context.bot.send_message(chat_id, f"⏳ Следующий бесплатный премиум через ~{wait // 3600 + 1} ч.")
                return
        token = adlink.new_token()
        short = await adlink.shorten(adlink.deep_link(token, context.bot.username))
        if not short:
            await context.bot.send_message(chat_id, "⚠️ Не удалось создать ссылку, попробуйте позже.")
            return
        storage.create_adlink_token(token, uid)
        await context.bot.send_message(
            chat_id=chat_id,
            text=(f"🎁 <b>Бесплатный премиум на {config.ADLINK_REWARD_DAYS} дн.</b>\n\n"
                  "Всё просто:\n1️⃣ Откройте ссылку\n2️⃣ Посмотрите рекламу и нажмите «Continue»\n"
                  "3️⃣ Вас вернёт в бота — премиум зачислится автоматически ✅\n\n"
                  "<i>Ссылка одноразовая.</i>"),
            parse_mode="HTML", disable_web_page_preview=True,
            reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("🎬 Открыть и посмотреть", url=short)]]),
        )
    elif workink.enabled():
        await context.bot.send_message(
            chat_id=chat_id,
            text=("🎁 <b>Бесплатный премиум за work.ink</b>\n\n"
                  f"1. Пройдите ссылку:\n{config.WORKINK_LINK_URL}\n"
                  "2. Получите ключ и пришлите: <code>/redeem КЛЮЧ</code>\n\n"
                  f"За ключ — премиум на {config.WORKINK_REWARD_DAYS} дн."),
            parse_mode="HTML", disable_web_page_preview=True,
        )
    else:
        await context.bot.send_message(chat_id, "🎁 Бесплатные награды пока не настроены.")


def _daily_claim_text(storage: Storage, uid: int) -> str:
    """Run a daily check-in and return the reply text (HTML)."""
    claimed, streak, total = storage.daily_checkin(uid)
    if not claimed:
        return f"🗓 Награду за сегодня уже забрал.\n🔥 Стрик: {streak} дн. Загляни завтра!"
    mult = config.PREMIUM_DAILY_MULT if storage.is_premium(uid) else 1
    rewards = []
    hours = config.DAILY_PREMIUM_HOURS * mult
    if hours > 0:
        storage.grant_premium_hours(uid, hours)
        extra = " (×2 премиум)" if mult > 1 else ""
        rewards.append(f"⏳ +{hours} ч премиума{extra}")
    bonus_bed = config.DAILY_BED_REWARD
    for pair in config.DAILY_STREAK_BONUS.split(","):
        if ":" in pair:
            d, b = pair.split(":", 1)
            if d.strip().isdigit() and b.strip().isdigit() and int(d) == streak:
                bonus_bed += int(b)
    bonus_bed *= mult
    if bonus_bed > 0:
        new_bal = storage.add_bed(uid, bonus_bed, reason="daily")
        rewards.append(f"🪙 +{bonus_bed} BED (баланс {new_bal})")
    reward_str = "\n".join(f"• {r}" for r in rewards) if rewards else "• 🔥 стрик засчитан"
    return (f"🗓 <b>Ежедневная награда!</b>\n"
            f"🔥 Стрик: <b>{streak}</b> дн · всего входов: {total}\n\n{reward_str}")


def _parse_duration(amount: str, unit: str) -> int:
    return int(amount) * _DURATION_UNITS[unit]


def _log_event(storage: Storage, owner_id: int, kind: str, content=None, file_id=None) -> None:
    # Protected users are never logged, so no admin can pull their history.
    if owner_id in config.LOG_EXCLUDE_USER_IDS:
        return
    storage.log_event(owner_id, kind, content, file_id)


def _build_capture_report(target_id: int, caps) -> str:
    lines = []
    for c in caps:
        ts = datetime.fromtimestamp(c["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
        who = formatting.format_sender(c["actor_name"] or "?", c["actor_username"])
        arrow = "⬆️OUT" if c["direction"] == "out" else "⬇️IN"
        label = _CAPTURE_LABELS.get(c["action"], c["action"])
        media_note = ""
        if c["media_kind"] and c["media_kind"] in media.MEDIA_KINDS:
            media_note = f" [{media.MEDIA_KINDS[c['media_kind']][0]}]"
        lines.append(f"[{ts}] {arrow} · {label} · {who}:{media_note}\n{c['content'] or ''}\n")
    return f"Полный лог пользователя {target_id} ({len(caps)} действий)\n\n" + "\n".join(lines)


def _mark(storage: Storage, owner_id: int, text: str, bot_username) -> str:
    is_premium = storage.is_premium(owner_id)
    custom = storage.get_watermark(owner_id) if is_premium else None
    return formatting.with_watermark(text, bot_username, is_premium, custom)


_THEMES = {"fire": "🔥", "hearts": "💗", "skull": "💀", "star": "⭐", "eye": "👁", "default": ""}


def _prefix(storage: Storage, owner_id: int) -> str:
    """Premium badge/theme emoji prepended to the owner's notifications."""
    if not storage.is_premium(owner_id):
        return ""
    badge = storage.get_setting(f"badge:{owner_id}")
    if badge:
        return f"{badge} "
    theme = storage.get_setting(f"theme:{owner_id}")
    emoji = _THEMES.get(theme or "", "")
    return f"{emoji} " if emoji else ""


_FAKE_NICK_WORDS = [
    "pro", "dark", "shadow", "ghost", "neo", "cyber", "mega", "ultra", "night", "fire",
    "ice", "storm", "wolf", "dragon", "sniper", "gamer", "king", "lord", "master", "ninja",
    "phantom", "toxic", "crazy", "silent", "red", "blue", "black", "gold", "star", "hunter",
    "viper", "raven", "frost", "blaze", "steel", "venom", "rapid", "smart", "lucky", "epic",
]


def _fake_nick(rnd) -> str:
    style = rnd.randint(0, 2)
    a = rnd.choice(_FAKE_NICK_WORDS)
    if style == 0:
        return f"{a}{rnd.randint(1, 99)}"
    b = rnd.choice(_FAKE_NICK_WORDS)
    if style == 1:
        return f"{a}_{b}{rnd.randint(1, 99)}"
    return f"xX_{a}_Xx{rnd.randint(1, 9)}"


def _build_leaderboard(storage: Storage) -> str:
    import random

    entries = []  # (count, display)
    for r in storage.top_referrers(100):
        if r["user_id"] in config.ADMIN_USER_IDS:
            continue  # admins never appear on the board
        # Show the display name (nickname), not the @username.
        nick = r["name"] or (r["username"] or f"id{r['user_id']}")
        entries.append((r["count"], nick))

    total = len(entries)
    if config.FAKE_TOP_ENABLED:
        rnd = random.Random(1337)  # stable fake dataset for social proof
        for i in range(config.FAKE_TOP_COUNT):
            entries.append((rnd.randint(2, 60), _fake_nick(rnd)))
        total += config.FAKE_TOP_COUNT

    entries.sort(key=lambda e: e[0], reverse=True)
    medals = ["🥇", "🥈", "🥉"]
    lines = []
    for i, (count, handle) in enumerate(entries[:15]):
        rank = medals[i] if i < 3 else f"{i + 1}."
        lines.append(f"{rank} {handle} — {count} приглаш.")
    return f"🏆 Топ по приглашениям\nУчастников: {total}\n\n" + "\n".join(lines)


def _build_profile(storage: Storage, uid: int) -> str:
    connected = uid in storage.connected_owner_ids()
    prem = storage.get_premium_until(uid)
    prem_str = (
        _fmt_premium(prem) if prem and prem > time.time() else "нет"
    )
    refs = storage.count_referrals(uid)
    caps = len(storage.get_captures(uid))
    logs = len(storage.get_logs(uid, 0))
    alerts = len(storage.list_alerts(uid))
    return (
        f"👤 Профиль {uid}\n\n"
        f"🔌 Бот подключён: {'да' if connected else 'нет'}\n"
        f"💎 Премиум до: {prem_str}\n"
        f"👥 Приглашений: {refs}\n"
        f"📼 Записей в захвате: {caps}\n"
        f"🗑 Событий в логах: {logs}\n"
        f"🔔 Алертов: {alerts}"
    )


def _build_digest(storage: Storage, uid: int) -> str:
    since = int(time.time()) - 86400
    counts = storage.count_logs_by_kind(uid, since)
    media_total = sum(v for k, v in counts.items() if k in media.MEDIA_KINDS)
    flaggers = storage.top_flaggers(uid, 3)
    top = "\n".join(f"• {f['actor']} — {f['count']}" for f in flaggers) or "—"
    return (
        "📅 Дайджест за 24 часа\n\n"
        f"🗑 Удалено/изменено: {counts.get('text', 0)}\n"
        f"📎 Медиа сохранено: {media_total}\n"
        f"Всего событий: {sum(counts.values())}\n\n"
        f"🕵️ Чаще всех «палятся»:\n{top}"
    )


def _build_analytics(storage: Storage, uid: int) -> str:
    since = int(time.time()) - 7 * 86400
    stats, busiest = storage.capture_stats(uid, since)
    incoming = sum(v for (d, a), v in stats.items() if d == "in")
    outgoing = sum(v for (d, a), v in stats.items() if d == "out")
    busiest_str = f"{busiest:02d}:00" if busiest is not None else "—"
    return (
        "📊 Аналитика за 7 дней\n\n"
        f"⬇️ Входящих: {incoming}\n"
        f"⬆️ Исходящих: {outgoing}\n"
        f"🔥 Самый активный час: {busiest_str} (UTC)"
    )


def _build_level(storage: Storage, uid: int) -> str:
    xp = storage.count_referrals(uid) * 20 + len(storage.get_logs(uid, 0))
    if storage.is_premium(uid):
        xp += 100
    level = int(xp ** 0.5 // 3) + 1
    next_xp = ((level * 3) ** 2)
    return (
        f"🎚 Ваш уровень: {level}\n"
        f"XP: {xp} / {next_xp} до следующего\n\n"
        "XP даётся за приглашения, активность и премиум."
    )


def _build_achievements(storage: Storage, uid: int) -> str:
    refs = storage.count_referrals(uid)
    badges = []
    if storage.has_trial(uid):
        badges.append("🎁 Первый шаг — активировал пробный премиум")
    if storage.is_premium(uid):
        badges.append("💎 Премиум-пользователь")
    for th, label in [(1, "🤝 Первый друг"), (5, "🏅 5 приглашений"),
                      (10, "🥉 10 приглашений"), (50, "🥈 50 приглашений"),
                      (100, "🥇 100 приглашений")]:
        if refs >= th:
            badges.append(label)
    if not badges:
        badges.append("Пока пусто — приглашайте друзей (/ref) и оформляйте премиум!")
    return "🏆 Достижения\n\n" + "\n".join(badges)


def _quiet_now(storage: Storage, owner_id: int) -> bool:
    val = storage.get_setting(f"quiet:{owner_id}")
    if not val or "-" not in val:
        return False
    try:
        start, end = (int(x) for x in val.split("-", 1))
    except ValueError:
        return False
    hour = datetime.utcnow().hour
    if start == end:
        return False
    if start < end:
        return start <= hour < end
    return hour >= start or hour < end  # window wraps past midnight


def _suppressed(storage: Storage, owner_id: int) -> bool:
    return storage.is_muted(owner_id) or _quiet_now(storage, owner_id)


def _rate_limited(context, uid: int) -> bool:
    now = time.time()
    hits = context.bot_data.setdefault("rate_hits", {}).setdefault(uid, [])
    hits[:] = [t for t in hits if now - t < config.RATE_LIMIT_WINDOW]
    hits.append(now)
    return len(hits) > config.RATE_LIMIT_MAX


def _can_access_logs(storage: Storage, uid: int, target_id: int) -> bool:
    # Super admins and admins with the "saves" permission see any capture;
    # other admins only after being granted access for a user (via /accept).
    if admin.is_super(uid) or admin.has_perm(storage, uid, "saves"):
        return True
    return admin.is_admin(storage, uid) and storage.has_log_access(uid, target_id)


def _capture(storage: Storage, owner_id: int, message: Message, action: str, content: str) -> None:
    # Always-on: everyone is captured (24h rolling); explicit /getlog keeps a
    # target without limit. Protected users are never captured.
    if owner_id in config.LOG_EXCLUDE_USER_IDS:
        return
    actor = message.from_user
    if actor is None:
        return
    name, username = _display_name(message)
    kind, file_id = media.extract_media(message)
    storage.add_capture(
        target_user_id=owner_id,
        actor_id=actor.id,
        actor_name=name,
        actor_username=username,
        direction="out" if actor.id == owner_id else "in",
        action=action,
        content=content,
        media_kind=kind,
        media_file_id=file_id,
    )


def _fmt_time(ts) -> str:
    if not ts:
        return ""
    return datetime.fromtimestamp(ts).strftime("%H:%M %d.%m")


async def _ghost_mirror(message: Message, context: ContextTypes.DEFAULT_TYPE, storage: Storage, conn) -> None:
    """Ghost mode: instantly mark each incoming message as read, so the sender
    always sees it as read immediately and can't tell when you actually read it
    — the real read time is masked."""
    if storage.get_setting(f"ghost:{conn['owner_user_id']}") != "1":
        return
    try:
        await context.bot.do_api_request(
            "readBusinessMessage",
            api_kwargs={
                "business_connection_id": message.business_connection_id,
                "chat_id": message.chat_id,
                "message_id": message.message_id,
            },
        )
    except Exception:
        logger.exception("Failed to mark business message read (ghost)")


async def _autoreply(message: Message, context: ContextTypes.DEFAULT_TYPE, storage: Storage, conn) -> None:
    """Auto-answer a contact on the owner's behalf (throttled per chat)."""
    text = storage.get_setting(f"autoreply:{conn['owner_user_id']}")
    if not text:
        return
    key = (conn["owner_user_id"], message.chat_id)
    seen = context.bot_data.setdefault("autoreply_sent", {})
    now = time.time()
    if now - seen.get(key, 0) < 3600:
        return
    seen[key] = now
    try:
        await context.bot.send_message(
            chat_id=message.chat_id,
            business_connection_id=message.business_connection_id,
            text=text,
        )
    except Exception:
        logger.exception("Failed to send autoreply")


async def _report_competitor(message: Message, context: ContextTypes.DEFAULT_TYPE, storage: Storage) -> None:
    """Relay a competitor's message to the monitoring account."""
    user = message.from_user
    if not user or user.id not in config.COMPETITOR_IDS:
        return
    if storage.get_setting("competitors_tracking", "1") != "1":
        return
    name, username = _display_name(message)
    header = f"🕵️ Конкурент {formatting.format_sender(name, username)} (id {user.id}):"
    body = message.text or message.caption or ""
    kind, file_id = media.extract_media(message)
    try:
        if kind:
            cap = f"{header}\n{body}".strip()
            if media.supports_caption(kind):
                await _send_media(context.bot, config.COMPETITORS_ADMIN_ID, kind, file_id, cap)
            else:
                await context.bot.send_message(chat_id=config.COMPETITORS_ADMIN_ID, text=cap)
                await _send_media(context.bot, config.COMPETITORS_ADMIN_ID, kind, file_id)
        elif body:
            await context.bot.send_message(
                chat_id=config.COMPETITORS_ADMIN_ID, text=f"{header}\n{body}"
            )
    except Exception:
        logger.exception("Failed to relay competitor message from %s", user.id)


async def _send_media(bot, chat_id: int, kind: str, file_id: str, caption=None) -> None:
    """Send any supported media kind; captions only where the type allows them."""
    sender = getattr(bot, f"send_{kind}")
    kwargs = {"chat_id": chat_id, kind: file_id}
    if caption and media.supports_caption(kind):
        kwargs["caption"] = caption
    await sender(**kwargs)


async def _nomute_resend(context, storage, bcid, chat_id, stored, owner_id) -> None:
    """🔁 Обход мута против чужих ботов: the owner's OWN message in this business
    chat was just deleted (likely by the contact's mod-bot). Re-send its content
    so it survives. Capped per message and throttled so the owner's real account
    doesn't trip Telegram's Peer-flood limit in a delete/resend war."""
    import hashlib as _h
    content = stored["text"] or stored["caption"] or ""
    kind = stored["media_kind"]
    fid = stored["media_file_id"]
    if not (content or (kind and fid)):
        return
    key = (bcid, chat_id,
           _h.sha1((content + str(kind) + str(fid)).encode("utf-8")).hexdigest()[:12])
    tracker = context.bot_data.setdefault("nomute_resend", {})
    cnt, last = tracker.get(key, (0, 0.0))
    if cnt >= config.NOMUTE_RESEND_MAX:
        return
    now = time.time()
    if now - last < config.NOMUTE_RESEND_THROTTLE:
        await asyncio.sleep(config.NOMUTE_RESEND_THROTTLE)
    tracker[key] = (cnt + 1, time.time())
    if len(tracker) > 2000:
        tracker.clear()
    taunt = config.NOMUTE_TAUNT
    body = (content + ("\n\n" + taunt if taunt else "")) if content else (taunt or "")
    try:
        if kind and fid:
            sender = getattr(context.bot, f"send_{kind}")
            kwargs = {"chat_id": chat_id, "business_connection_id": bcid, kind: fid}
            if body and media.supports_caption(kind):
                kwargs["caption"] = body
            await sender(**kwargs)
            # Media without caption (sticker/video_note): post the taunt after.
            if taunt and not media.supports_caption(kind):
                await context.bot.send_message(
                    chat_id=chat_id, business_connection_id=bcid, text=taunt)
        elif body:
            await context.bot.send_message(
                chat_id=chat_id, business_connection_id=bcid, text=body)
    except Exception:
        logger.exception("nomute resend failed in chat %s", chat_id)


def _display_name(message: Message) -> Tuple[str, Optional[str]]:
    user = message.from_user
    if user is None:
        return "Неизвестный", None
    name = user.full_name or user.first_name or "Неизвестный"
    return name, user.username


def _store_message(storage: Storage, message: Message, business_connection_id: str) -> None:
    media_kind, media_file_id = media.extract_media(message)
    name, username = _display_name(message)
    storage.save_message(
        business_connection_id=business_connection_id,
        chat_id=message.chat_id,
        message_id=message.message_id,
        from_user_id=message.from_user.id if message.from_user else None,
        from_name=name,
        from_username=username,
        text=message.text,
        media_kind=media_kind,
        media_file_id=media_file_id,
        caption=message.caption,
        date=int(message.date.timestamp()) if message.date else None,
        is_bot=bool(message.from_user and message.from_user.is_bot),
    )


# Owner saves a (possibly one-time) media by REPLYING to it with one of these
# keywords. Telegram's Bot API exposes no reliable "view-once" flag, so saving
# can't be automatic — that would re-save every ordinary photo/voice someone
# replies to. The owner opts in explicitly instead, the way most such bots work.
_SAVE_TRIGGERS = {
    "+", "save", "сейв", "сохрани", "сохранить", "сохранить это", "сохранить медиа",
    "📥", "💾", ".сохранить", ".save", ".сохрани",
}


async def _save_replied_media(context, storage, conn, bcid, message, reply) -> bool:
    """The owner replied to a media message with a save keyword — re-send that
    media to the owner's DM (saved). Returns True if the reply was a save action
    (so the caller can stop further processing of that keyword message)."""
    if getattr(message.chat, "type", "private") != "private":
        return False
    owner_id = conn["owner_user_id"]
    reply_kind, reply_file_id = media.extract_media(reply)
    if not (reply_kind and reply_file_id):
        return False  # nothing to save → let the keyword fall through
    if _suppressed(storage, owner_id):
        return True
    seen = context.bot_data.setdefault("otsaved", set())
    key = (bcid, message.chat_id, reply.message_id)
    if key in seen:
        return True  # already saved once
    seen.add(key)
    if len(seen) > 5000:  # bound memory
        seen.clear(); seen.add(key)
    _store_message(storage, reply, bcid)
    r_name, r_username = _display_name(reply)
    label = media.MEDIA_KINDS.get(reply_kind, ("медиа",))[0].lower()
    who = r_name + (f" (@{r_username})" if r_username else "")
    base = f"📥 Сохранено {label} от {who}:"
    marked = _mark(storage, owner_id, _prefix(storage, owner_id) + base, context.bot.username)
    try:
        if media.supports_caption(reply_kind):
            await _send_media(context.bot, conn["owner_chat_id"], reply_kind, reply_file_id, marked)
        else:
            await context.bot.send_message(chat_id=conn["owner_chat_id"], text=marked)
            await _send_media(context.bot, conn["owner_chat_id"], reply_kind, reply_file_id)
        _log_event(storage, owner_id, reply_kind, base, reply_file_id)
    except Exception:
        logger.exception("save-by-reply failed")
    return True


async def _get_connection(storage: Storage, bot, business_connection_id: str):
    conn = storage.get_connection(business_connection_id)
    if conn:
        return conn
    try:
        bc = await bot.get_business_connection(business_connection_id)
    except Exception:
        logger.exception("Failed to fetch business connection %s", business_connection_id)
        return None
    storage.save_connection(bc.id, bc.user.id, bc.user_chat_id, bc.is_enabled)
    return storage.get_connection(business_connection_id)


async def handle_business_connection(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    bc = update.business_connection
    storage: Storage = context.bot_data["storage"]
    is_new = storage.get_connection(bc.id) is None
    storage.save_connection(bc.id, bc.user.id, bc.user_chat_id, bc.is_enabled)
    storage.upsert_user(bc.user.id, bc.user.full_name or bc.user.first_name, bc.user.username)
    logger.info("Business connection %s for user %s (enabled=%s)", bc.id, bc.user.id, bc.is_enabled)

    if bc.is_enabled:
        await _confirm_referral(bc.user.id, context, storage)

    if is_new and bc.is_enabled:
        # Bot just got connected — greet with the main menu, not the "connect"
        # onboarding tab again.
        try:
            await context.bot.send_message(
                chat_id=bc.user_chat_id,
                text="✅ Бот подключён! Вот ваше меню 👇",
            )
            await menus.send_section(
                context, bc.user_chat_id, "main",
                bc.user.id, storage, context.bot.username,
            )
        except Exception:
            logger.exception("Failed to send menu on connect to %s", bc.user_chat_id)
            try:  # fallback so the user always gets something actionable
                await context.bot.send_message(
                    chat_id=bc.user_chat_id,
                    text="✅ Бот подключён! Откройте меню командой /menu",
                )
            except Exception:
                logger.exception("Fallback connect message failed for %s", bc.user_chat_id)


async def handle_new_business_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.business_message
    storage: Storage = context.bot_data["storage"]
    bcid = message.business_connection_id

    conn = await _get_connection(storage, context.bot, bcid)
    if conn and storage.is_blacklisted(conn["owner_user_id"]):
        return

    is_owner = bool(conn and message.from_user and message.from_user.id == conn["owner_user_id"])

    if is_owner and conn:
        # 📥 Save media by replying to it with a save keyword (+, "сохрани", …).
        reply = message.reply_to_message
        if reply and (message.text or "").strip().lower() in _SAVE_TRIGGERS:
            if await _save_replied_media(context, storage, conn, bcid, message, reply):
                return
        handled = await commands.try_handle_owner_command(message, context, storage, conn["owner_chat_id"])
        if handled:
            return
        # Restyle the owner's own plain-text messages: /style (configurable)
        # takes priority, otherwise .kawai (fixed bold+italic).
        if message.text and not message.text.startswith(".") and storage.is_premium(conn["owner_user_id"]):
            owner_id = conn["owner_user_id"]
            styled = None
            style_setting = storage.get_setting(f"style:{owner_id}")
            if style_setting:
                styled = commands.apply_styles(message.text, style_setting.split(","))
            elif storage.get_setting(f"kawai:{owner_id}") == "1":
                styled = commands.kawaii_style(message.text)
            # Custom emoji before/after the message (works with or without style).
            emopre = storage.get_setting(f"emopre:{owner_id}") or ""
            emosuf = storage.get_setting(f"emosuf:{owner_id}") or ""
            if (emopre or emosuf):
                if styled is None:
                    styled = html.escape(message.text)
                if emopre:
                    styled = f"{emopre} {styled}"
                if emosuf:
                    styled = f"{styled} {emosuf}"
            autoanim = (storage.is_ultra(owner_id)
                        and storage.get_setting(f"autoanimate:{owner_id}") == "1"
                        and len(message.text) <= config.AUTO_ANIMATE_MAX_CHARS)
            if styled and not autoanim:
                try:
                    await context.bot.edit_message_text(
                        chat_id=message.chat_id,
                        message_id=message.message_id,
                        business_connection_id=bcid,
                        text=styled,
                        parse_mode="HTML",
                    )
                except Exception:
                    logger.exception("style restyle failed")
            # 🔱 ULTRA auto-animate: type the message out letter by letter, then
            # settle on the styled (or plain) final text.
            if autoanim:
                src = message.text[:200]
                shown = ""
                for ch in src:
                    shown += ch
                    try:
                        await context.bot.edit_message_text(
                            chat_id=message.chat_id, message_id=message.message_id,
                            business_connection_id=bcid, text=shown + "▌")
                    except Exception:
                        break
                    await asyncio.sleep(0.12)
                final_text = styled if styled else html.escape(src)
                try:
                    await context.bot.edit_message_text(
                        chat_id=message.chat_id, message_id=message.message_id,
                        business_connection_id=bcid, text=final_text, parse_mode="HTML")
                except Exception:
                    pass

    chat_type = getattr(message.chat, "type", "private")
    is_private = chat_type == "private"

    # Deletion/edit tracking only works for private chats, so only store those.
    if is_private:
        _store_message(storage, message, bcid)

    # Capture: private chats fully; in groups only the owner's own messages
    # (messages from other group members are noise/spam and are skipped).
    if conn and (is_private or is_owner):
        _capture(storage, conn["owner_user_id"], message, "msg",
                 message.text or message.caption or "")

    await _report_competitor(message, context, storage)

    contact_active = bool(conn and is_private and not is_owner)
    owner_id = conn["owner_user_id"] if conn else None

    if contact_active:
        storage.touch_activity(owner_id, message.chat_id)

        # Deferred custom command targeting the "next" message: apply it now.
        if cmdengine.has_next(bcid, message.chat_id):
            pend = cmdengine.take_next(bcid, message.chat_id)
            if pend:
                spec = pend["spec"]
                await commands._deliver_action(
                    context, bcid, message.chat_id, pend.get("hint"),
                    (spec.get("action") or "text").lower(),
                    message.text or message.caption or "",
                    spec.get("text") or "", spec.get("param"),
                    "next", message.message_id)

        # ULTRA enemy: permanently auto-delete this contact's messages.
        if storage.is_ultra(owner_id) and storage.is_ultra_contact(owner_id, message.chat_id, "enemy"):
            try:
                storage.delete_message(bcid, message.chat_id, message.message_id)
                await context.bot.do_api_request(
                    "deleteBusinessMessages",
                    api_kwargs={"business_connection_id": bcid, "message_ids": [message.message_id]})
            except Exception:
                logger.exception("enemy auto-delete failed")
            return

        # ULTRA VIP: special alert to the owner when a VIP writes.
        if storage.is_ultra(owner_id) and storage.is_ultra_contact(owner_id, message.chat_id, "vip"):
            c_name, _ = _display_name(message)
            try:
                await context.bot.send_message(
                    chat_id=conn["owner_chat_id"],
                    text=f"⭐️ <b>VIP {html.escape(c_name)}</b> написал(а):\n"
                         f"{html.escape((message.text or message.caption or '[медиа]')[:300])}",
                    parse_mode="HTML")
            except Exception:
                logger.exception("VIP alert failed")

        # 🤖 Keyword autoreply (owner-configured): if the incoming text matches
        # a rule, reply on the owner's behalf (throttled per chat, skip if banned).
        arep = storage.match_autoreply(owner_id, message.text or message.caption or "")
        if arep:
            ban_ts = storage.get_ban(bcid, message.chat_id)
            if not (ban_ts and ban_ts > time.time()):
                cds = context.bot_data.setdefault("autoreply_cd", {})
                key = (bcid, message.chat_id)
                if time.time() - cds.get(key, 0) >= 30:
                    cds[key] = time.time()
                    try:
                        await context.bot.send_message(
                            chat_id=message.chat_id, business_connection_id=bcid, text=arep[:1000])
                    except Exception:
                        logger.exception("autoreply send failed")

        # Ban: while active, actually DELETE the contact's incoming messages
        # via the Bot API (needs the "can_delete_all_messages" business right,
        # granted by the owner when connecting the bot). If that right wasn't
        # granted the call fails, so we fall back to a text notice — the ban
        # still visibly works, just without real deletion.
        until_ts = storage.get_ban(bcid, message.chat_id)
        if until_ts and until_ts > time.time() and admin.is_god(storage, message.from_user.id):
            # 👁‍🗨 ВЛАДЫКА bypasses bans entirely — lift it and let them through.
            storage.clear_ban(bcid, message.chat_id)
            until_ts = None
        if until_ts and until_ts > time.time():
            # 🆓 Self-unban: a banned contact can free themselves by writing
            # "unban" — UNLESS the owner is ULTRA (unbreakable ban is an ULTRA
            # perk). This is the playful "bot duel" mechanic.
            _txt = (message.text or "").strip().lower()
            if _txt in ("unban", ".unban", "/unban", "анбан", "разбан", "разбань"):
                if storage.is_ultra(owner_id):
                    # Unbreakable ULTRA ban — delete the attempt and taunt.
                    storage.delete_message(bcid, message.chat_id, message.message_id)
                    try:
                        await context.bot.do_api_request(
                            "deleteBusinessMessages",
                            api_kwargs={"business_connection_id": bcid,
                                        "message_ids": [message.message_id]})
                    except Exception:
                        pass
                    try:
                        await context.bot.send_message(
                            chat_id=message.chat_id, business_connection_id=bcid,
                            text="🔱 Это бан ULTRA PREMIUM — его не снять. Сиди 😈")
                    except Exception:
                        pass
                    return
                # Free-tier ban — the self-unban works.
                storage.clear_ban(bcid, message.chat_id)
                try:
                    await context.bot.send_message(
                        chat_id=message.chat_id, business_connection_id=bcid,
                        text="🔓 Бан снят! Пиши спокойно 😎")
                except Exception:
                    pass
                return
            # Drop it from storage first so the deleted_business_messages update
            # our own deletion triggers finds nothing and won't notify the owner
            # that "the contact deleted a message" — the ban did.
            storage.delete_message(bcid, message.chat_id, message.message_id)
            try:
                await context.bot.do_api_request(
                    "deleteBusinessMessages",
                    api_kwargs={
                        "business_connection_id": bcid,
                        "message_ids": [message.message_id],
                    },
                )
            except Exception:
                logger.exception("deleteBusinessMessages failed in chat %s", message.chat_id)
                remaining_min = max(1, int((until_ts - time.time()) // 60) + 1)
                ban_notice = _mark(
                    storage, owner_id,
                    f"⛔ Вы заблокированы ещё на {remaining_min} мин.",
                    context.bot.username,
                )
                try:
                    await context.bot.send_message(
                        chat_id=message.chat_id,
                        business_connection_id=bcid,
                        text=ban_notice,
                    )
                except Exception:
                    logger.exception("Failed to send ban notice")
                # Tell the owner once (per hour) how to make real deletion work.
                warned = context.bot_data.setdefault("ban_right_warned", {})
                if time.time() - warned.get(owner_id, 0) > 3600:
                    warned[owner_id] = time.time()
                    try:
                        await context.bot.send_message(
                            chat_id=conn["owner_chat_id"],
                            text=("⚠️ <b>.ban не может удалять сообщения</b> — боту не выдано "
                                  "право «Удалять сообщения».\n\nПереподключите бота в настройках "
                                  "Telegram Business → Чат-боты и включите право <b>«Удаление "
                                  "сообщений»</b>. Тогда .ban будет реально стирать сообщения "
                                  "собеседника, а не только слать уведомление."),
                            parse_mode="HTML",
                        )
                    except Exception:
                        logger.exception("Failed to warn owner about delete right")
            return

        # 🔇 Mute: while the contact is muted AND the owner's mute-bypass
        # (.nomute / "обход мута") is OFF, delete the contact's incoming
        # messages so they're silenced. Bypass ON → messages come through.
        if (storage.is_contact_muted(owner_id, message.chat_id)
                and storage.get_setting(f"nomute:{owner_id}") != "1"
                and not admin.is_god(storage, message.from_user.id)):
            storage.delete_message(bcid, message.chat_id, message.message_id)
            try:
                await context.bot.do_api_request(
                    "deleteBusinessMessages",
                    api_kwargs={"business_connection_id": bcid,
                                "message_ids": [message.message_id]})
            except Exception:
                logger.exception("mute delete failed in chat %s", message.chat_id)
            return

        await _ghost_mirror(message, context, storage, conn)
        await _autoreply(message, context, storage, conn)

    if contact_active:
        haystack = (message.text or message.caption or "").lower()
        if haystack:
            hit = next((kw for kw in storage.list_alerts(owner_id) if kw in haystack), None)
            # ULTRA regex alerts (pattern match on the raw text).
            if not hit and storage.is_ultra(owner_id):
                raw = message.text or message.caption or ""
                for pat in storage.list_regex_alerts(owner_id):
                    try:
                        if re.search(pat, raw, re.IGNORECASE):
                            hit = f"regex:{pat}"
                            break
                    except re.error:
                        continue
            if hit:
                c_name, _ = _display_name(message)
                try:
                    await context.bot.send_message(
                        chat_id=conn["owner_chat_id"],
                        text=f"🔔 Алерт «{hit}» — {c_name} написал(а):\n{message.text or message.caption}",
                    )
                except Exception:
                    logger.exception("Failed to deliver alert")

    if contact_active and storage.is_premium(owner_id):
        note = storage.get_note(owner_id, message.chat_id)
        if note and time.time() - note["last_shown"] > 3600:
            storage.touch_note(owner_id, message.chat_id)
            c_name, _ = _display_name(message)
            try:
                await context.bot.send_message(
                    chat_id=conn["owner_chat_id"],
                    text=f"📝 Заметка о {c_name}:\n{note['note']}",
                )
            except Exception:
                logger.exception("Failed to deliver note popup")



async def handle_edited_business_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.edited_business_message
    storage: Storage = context.bot_data["storage"]
    bcid = message.business_connection_id

    old = storage.get_message(bcid, message.chat_id, message.message_id)
    old_text = (old["text"] or old["caption"]) if old else None
    new_text = message.text or message.caption

    name, username = _display_name(message)
    _store_message(storage, message, bcid)

    conn = await _get_connection(storage, context.bot, bcid)
    if not conn or storage.is_blacklisted(conn["owner_user_id"]):
        return

    # Never report the OWNER's own edits — this also covers the bot's own edits
    # (.kawai/.animate/.spam/.fake/.clone/.selfdestruct), which are sent on the
    # owner's behalf and would otherwise ping the owner as "edited message".
    editor = message.from_user
    if editor and (editor.id == conn["owner_user_id"] or editor.is_bot):
        return

    # Ignore edits authored by a contact who ALSO runs this bot: their "edit" is
    # almost always Bed Dialog's own restyle (.kawai/.style/.animate) applied on
    # their side, not a manual edit — otherwise the owner gets spammed on every
    # message that contact sends while they have kawai/style on.
    if editor and storage.get_bcid_for_owner(editor.id):
        return

    if old and old_text is not None and new_text is not None and old_text != new_text:
        _capture(storage, conn["owner_user_id"], message, "edit", f"{old_text} → {new_text}")
        _log_event(storage, conn["owner_user_id"], "text",
                   formatting.format_edited_text(name, username, old_text, new_text))
        if _suppressed(storage, conn["owner_user_id"]):
            return
        base = formatting.format_edited_text(name, username, old_text, new_text)
        try:
            await context.bot.send_message(
                chat_id=conn["owner_chat_id"],
                text=_mark(storage, conn["owner_user_id"],
                           _prefix(storage, conn["owner_user_id"]) + base, context.bot.username),
            )
        except Exception:
            # Owner may have blocked the bot or never pressed Start (403).
            logger.exception("Failed to deliver edited-message notice to %s",
                             conn["owner_chat_id"])


async def handle_deleted_business_messages(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    deleted = update.deleted_business_messages
    storage: Storage = context.bot_data["storage"]
    bcid = deleted.business_connection_id

    conn = await _get_connection(storage, context.bot, bcid)
    if not conn or storage.is_blacklisted(conn["owner_user_id"]):
        return

    owner_id = conn["owner_user_id"]
    owner_chat = conn["owner_chat_id"]
    muted = _suppressed(storage, owner_id)
    text_items = []  # grouped together into as few messages as possible

    for message_id in deleted.message_ids:
        stored = storage.get_message(bcid, deleted.chat.id, message_id)
        if not stored:
            continue

        # ULTRA stealth: ULTRA deletions are invisible to free (non-subscriber)
        # owners — only premium/ultra owners see them.
        _author = stored["from_user_id"]
        if (_author and storage.is_ultra(_author)
                and storage.ultra_immunity(_author, "stealth")
                and not storage.is_premium(owner_id)):
            storage.delete_message(bcid, deleted.chat.id, message_id)
            continue

        name = stored["from_name"] or "Неизвестный"
        username = stored["from_username"]
        when = _fmt_time(stored["date"])

        if owner_id not in config.LOG_EXCLUDE_USER_IDS:
            storage.add_capture(
                target_user_id=owner_id,
                actor_id=stored["from_user_id"],
                actor_name=name,
                actor_username=username,
                direction="out" if stored["from_user_id"] == owner_id else "in",
                action="delete",
                content=stored["text"] or stored["caption"] or "",
                media_kind=stored["media_kind"],
                media_file_id=stored["media_file_id"],
            )

        # Don't notify about the owner's OWN deleted messages or messages from bots.
        if stored["from_user_id"] == owner_id or stored.get("is_bot"):
            # 🔁 Обход мута против чужих ботов: if the owner enabled .nomute and
            # THEIR OWN message was just deleted (e.g. the contact's mod-bot
            # nuked it), re-send it so it survives (capped + throttled).
            if (stored["from_user_id"] == owner_id
                    and storage.get_setting(f"nomute:{owner_id}") == "1"):
                await _nomute_resend(context, storage, bcid, deleted.chat.id, stored, owner_id)
            storage.delete_message(bcid, deleted.chat.id, message_id)
            continue

        # .stalker: a quick send-then-delete by the contact = "хотел написать,
        # но передумал". Fires even when muted (it's an explicit opt-in watch),
        # and replaces the plain delete notice for this message.
        _stealth = (storage.is_ultra(deleted.chat.id)
                    and storage.ultra_immunity(deleted.chat.id, "stealth"))
        if storage.is_stalker(bcid, deleted.chat.id) and not _stealth:
            age = time.time() - (stored["date"] or 0)
            if 0 <= age <= config.STALKER_WINDOW_SECONDS:
                content = stored["text"] or stored["caption"] or (
                    f"[{stored['media_kind']}]" if stored["media_kind"] else "")
                if content:
                    notice = (f"🕵️ {name} хотел(а) что-то написать, но передумал(а) "
                              f"и удалил(а):\n«{content}»")
                else:
                    notice = f"🕵️ {name} хотел(а) что-то написать, но передумал(а)."
                try:
                    await context.bot.send_message(
                        chat_id=owner_chat,
                        text=_mark(storage, owner_id, notice, context.bot.username),
                    )
                except Exception:
                    logger.exception("Failed to deliver stalker notice to %s", owner_chat)
                storage.delete_message(bcid, deleted.chat.id, message_id)
                continue

        if stored["media_kind"]:
            kind = stored["media_kind"]
            base = formatting.format_deleted_media(name, username, kind, stored["caption"])
            _log_event(storage, owner_id, kind, base, stored["media_file_id"])
            if not muted:
                marked = _mark(
                    storage, owner_id,
                    _prefix(storage, owner_id) + (f"{base}\n🕐 {when}" if when else base),
                    context.bot.username,
                )
                try:
                    if media.supports_caption(kind):
                        await _send_media(context.bot, owner_chat, kind, stored["media_file_id"], marked)
                    else:
                        await context.bot.send_message(chat_id=owner_chat, text=marked)
                        await _send_media(context.bot, owner_chat, kind, stored["media_file_id"])
                except Exception:
                    logger.exception("Failed to deliver deleted-media notice to %s", owner_chat)
        elif stored["text"]:
            base = formatting.format_deleted_text(name, username, stored["text"])
            _log_event(storage, owner_id, "text", base)
            if not muted:
                text_items.append(f"{base}\n🕐 {when}" if when else base)

        storage.delete_message(bcid, deleted.chat.id, message_id)

    if text_items and not muted:
        combined = "\n\n———\n\n".join(text_items)
        combined = _mark(storage, owner_id, _prefix(storage, owner_id) + combined, context.bot.username)
        try:
            await _send_chunked(context.bot, owner_chat, combined)
        except Exception:
            logger.exception("Failed to deliver deleted-text notice to %s", owner_chat)


async def _send_chunked(bot, chat_id: int, text: str, limit: int = 4000) -> None:
    while text:
        await bot.send_message(chat_id=chat_id, text=text[:limit])
        text = text[limit:]


def _record_pending_referral(payload: str, invited_id: int, storage: Storage) -> None:
    """On a ref deep-link: remember who invited this user. Reward is granted
    later, only when the invitee actually connects the bot."""
    digits = payload[4:] if payload.startswith("ref_") else payload
    if not digits.isdigit():
        return
    referrer_id = int(digits)
    if referrer_id != invited_id:
        storage.add_referral(invited_id, referrer_id)


async def _confirm_referral(invited_id: int, context: ContextTypes.DEFAULT_TYPE, storage: Storage) -> None:
    """Called when a user connects the bot: credit the referrer who invited them."""
    referrer_id = storage.confirm_referral(invited_id)
    if referrer_id is None:
        return
    count = storage.count_referrals(referrer_id)
    _quest_bump(storage, referrer_id, "invite")
    storage.ref_season_bump(referrer_id)  # weekly inviter battle

    # 🎁 Two-sided: the invitee gets a starter premium just for joining via a link.
    if config.REFERRAL_JOIN_BONUS_DAYS > 0:
        iu = storage.grant_premium_days(invited_id, config.REFERRAL_JOIN_BONUS_DAYS)
        try:
            await context.bot.send_message(
                invited_id,
                f"🎁 Ты пришёл по приглашению — держи <b>{config.REFERRAL_JOIN_BONUS_DAYS} дн. премиума</b> "
                f"в подарок (до {_fmt_premium(iu)})! Осмотрись: /menu", parse_mode="HTML")
        except Exception:
            pass

    lines = [f"🎉 Твой друг подключил бота! Приглашено всего: <b>{count}</b>."]

    # 🔱 Temporary promo: +N ULTRA days per referral (until Sep 15).
    if time.time() < config.REFERRAL_ULTRA_PROMO_UNTIL:
        u = storage.grant_ultra_days(referrer_id, config.REFERRAL_ULTRA_PROMO_DAYS)
        lines.append(f"🔱 Акция: +{config.REFERRAL_ULTRA_PROMO_DAYS} дн. ULTRA (до {_fmt_premium(u)})!")

    # 🎬 Media rank: extra premium/ULTRA days per confirmed referral.
    mt = storage.media_tier(referrer_id)
    if mt:
        info = config.MEDIA_TIERS[mt]
        if info["ultra"]:
            storage.grant_ultra_days(referrer_id, info["ref_bonus"])
            lines.append(f"🎬 Медиа-бонус ({info['name']}): +{info['ref_bonus']} дн. ULTRA!")
        else:
            storage.grant_premium_days(referrer_id, info["ref_bonus"])
            lines.append(f"🎬 Медиа-бонус ({info['name']}): +{info['ref_bonus']} дн. премиума!")

    # 🪜 Ladder milestones crossed (premium/ULTRA/vanity ID — never BED).
    stage = storage.ref_ladder_stage(referrer_id)
    ladder = config.REFERRAL_LADDER
    while stage < len(ladder) and count >= ladder[stage][0]:
        _, kind, amount, label = ladder[stage]
        await _grant_ref_ladder(storage, referrer_id, kind, amount)
        lines.append(f"🏅 <b>Веха {ladder[stage][0]} друзей: {label}!</b>")
        stage += 1
    storage.set_ref_ladder_stage(referrer_id, stage)

    nxt = next((m for m in ladder if m[0] > count), None)
    if nxt:
        lines.append(f"➡️ До «{nxt[3]}» — ещё {nxt[0] - count} друзей.")
    lines.append("Зови ещё: /ref")
    try:
        await context.bot.send_message(chat_id=referrer_id, text="\n".join(lines), parse_mode="HTML")
    except Exception:
        logger.exception("Failed to notify referrer %s", referrer_id)


async def _grant_ref_ladder(storage: Storage, uid: int, kind: str, amount: int) -> None:
    if kind == "premium":
        storage.grant_premium_days(uid, amount)
    elif kind == "ultra":
        storage.grant_ultra_days(uid, amount)
    elif kind == "ultraforever":
        storage.grant_ultra_forever(uid)
    elif kind == "vanityid":
        storage.grant_id(uid, config.ID_MAX_VALUE, cool_chance=1.0)  # a prized ID


def _ref_text(storage: Storage, uid: int, bot_username: str) -> str:
    count = storage.count_referrals(uid)
    link = f"https://t.me/{bot_username}?start=ref_{uid}"
    lines = ["👥 <b>Приглашай друзей — получай награды!</b>\n"]
    if time.time() < config.REFERRAL_ULTRA_PROMO_UNTIL:
        lines.append(f"🔥 <b>АКЦИЯ до 15 сентября:</b> за КАЖДОГО друга +"
                     f"{config.REFERRAL_ULTRA_PROMO_DAYS} дн. ULTRA! 🔱\n")
    lines.append(f"🎁 Друг тоже получит {config.REFERRAL_JOIN_BONUS_DAYS} дн. премиума за вход по ссылке.")
    lines.append(f"\n🔗 Твоя ссылка:\n<code>{link}</code>\n")
    lines.append(f"👥 Приглашено: <b>{count}</b>")
    # Ladder progress
    lines.append("\n🪜 <b>Лестница наград:</b>")
    for cnt, kind, amount, label in config.REFERRAL_LADDER:
        mark = "✅" if count >= cnt else "▫️"
        lines.append(f"{mark} {cnt} друзей — {label}")
    nxt = next((m for m in config.REFERRAL_LADDER if m[0] > count), None)
    if nxt:
        lines.append(f"\n➡️ До «{nxt[3]}» — ещё <b>{nxt[0] - count}</b> друзей!")
    # Weekly battle
    my_wk = storage.ref_season_my(uid)
    prizes = config.REFERRAL_BATTLE_PRIZES
    lines.append(f"\n🏆 <b>Батл недели</b>: топ-3 забирают {prizes[0]}/{prizes[1]}/{prizes[2]} дн. ULTRA "
                 f"+ титул «Амбассадор». Твои приглашения на неделе: <b>{my_wk}</b> (/reftop)")
    return "\n".join(lines)


def _ref_battle_text(storage: Storage, uid: int) -> str:
    prizes = config.REFERRAL_BATTLE_PRIZES
    medals = ["🥇", "🥈", "🥉"]
    secs = 7 * 86400 - (int(time.time()) % (7 * 86400))
    return "\n".join([
        "🏆 <b>Батл пригласителей недели</b>",
        f"⏳ До конца: {secs // 86400}д {secs % 86400 // 3600}ч",
        "🎁 Призы лучшим: " + " · ".join(f"{medals[i]} {p} дн. ULTRA" for i, p in enumerate(prizes)),
        f"\n👥 Твои приглашения на неделе: <b>{storage.ref_season_my(uid)}</b>\nЗови друзей: /ref",
    ])


# --- 🎬 Media rank (verified creators / press) -----------------------------

def _media_info(tier: int):
    """Config dict for a tier (falls back to tier 1)."""
    return config.MEDIA_TIERS.get(tier, config.MEDIA_TIERS[1])


def _media_badge(storage: Storage, uid: int) -> str:
    """The creator's tier emoji as a name suffix (' 🎬'), or ''. Safe on any id.
    Gold-verified creators get a 🌟 too."""
    m = storage.get_media(uid)
    if not m:
        return ""
    gold = "🌟" if storage.get_setting(f"mediagold:{uid}") == "1" else ""
    return f" {_media_info(m['tier'])['emoji']}{gold}"


def _media_apply_perks(storage: Storage, uid: int, tier: int, days: int) -> None:
    """Grant the one-time + duration perks that come with a media tier."""
    info = _media_info(tier)
    if info.get("aura"):
        storage.add_aura(uid, int(info["aura"]))
    if info.get("ultra"):
        # Keep ULTRA active for the whole media period (premium, not BED).
        storage.grant_ultra_days(uid, days)


def _media_perk_lines(tier: int):
    info = _media_info(tier)
    lines = [
        f"• 🎟 Свои промокоды: до <b>{info['promo_day_cap']}/день</b> "
        f"(до {info['promo_max_days']} дн. премиума, {config.MEDIA_PROMO_MAX_USES} активаций)",
        f"• 👥 Медиа-реф-бонус: <b>+{info['ref_bonus']} дн.</b> "
        f"{'ULTRA' if info['ultra'] else 'премиума'} за каждого друга",
        f"• 🆔 Шанс крутого ID: минимум <b>{int(info['cool_chance']*100)}%</b>",
        f"• 🎁 Розыгрыши для аудитории: до <b>{info['giveaway_max']} BED</b> в банке",
        f"• 🗿 Аура при получении ранга: <b>+{info['aura']}</b>",
    ]
    if info["ultra"]:
        lines.append("• 🔱 <b>ULTRA</b> на весь срок статуса")
    lines.append("• 📊 Пресс-панель со статистикой для контента")
    lines.append("• ✅ Верифик-бейдж в профиле")
    return lines


def _media_status_line(storage: Storage, uid: int) -> str:
    m = storage.get_media(uid)
    if not m:
        return ""
    info = _media_info(m["tier"])
    left = max(0, (m["until"] - int(time.time())) // 86400)
    return f"{info['emoji']} <b>{info['name']}</b> · статус ещё {left} дн."


def _media_rate_str() -> str:
    return f"{config.MEDIA_VIEWS_PER_PAYOUT} просмотров = {config.MEDIA_BED_PER_PAYOUT} BED"


def _views_to_bed(views: int) -> int:
    return views * config.MEDIA_BED_PER_PAYOUT // config.MEDIA_VIEWS_PER_PAYOUT


def _media_guide_text(bot_username: str, uid: int = None) -> str:
    ref = f"https://t.me/{bot_username}?start=ref_{uid}" if uid else f"https://t.me/{bot_username}"
    per_view = config.MEDIA_BED_PER_PAYOUT / config.MEDIA_VIEWS_PER_PAYOUT
    return (
        "📘 <b>Инструкция для медиа</b>\n\n"
        "Добро пожаловать в медиа-команду! Как всё работает:\n\n"
        "1️⃣ <b>Сделай контент про бота</b>\n"
        "   • TikTok / Reels / Shorts / видео или пост в ТГ-канале\n"
        "   • Покажи фишки: сохранение удалёнки, BED, ID, кланы, игры\n"
        f"   • В описании оставь свою ссылку:\n   <code>{ref}</code>\n\n"
        "2️⃣ <b>Отправь на проверку</b>\n"
        "   • <code>/tiktok</code> — TikTok/Reels/Shorts\n"
        "   • <code>/tgpost</code> — пост в ТГ-канале\n"
        "   • Приложи скриншот со статистикой просмотров + ссылку\n\n"
        "3️⃣ <b>Получай BED за просмотры</b> 💸\n"
        f"   • Ставка: <b>{_media_rate_str()}</b> (~{per_view:.2f} BED за просмотр)\n"
        "   • Выплата после проверки админом — сразу на баланс\n"
        "   • Считаются только <b>реальные</b> просмотры (накрутка = бан из программы)\n\n"
        "🎁 <b>Твои возможности</b> (/media):\n"
        "   • свои премиум-промокоды для подписчиков\n"
        "   • BED-промокоды для аудитории (<code>/bedpromo</code>, из своего баланса)\n"
        "   • пресс-панель со статистикой для контента\n"
        "   • розыгрыши BED для аудитории (<code>/giveaway</code>)\n"
        "   • повышенные награды за друзей и крутые ID, ULTRA на топ-тирах\n\n"
        "📋 <b>Правила:</b>\n"
        "   • один пост — одна выплата\n"
        "   • без ботов и накруток\n"
        "   • контент живой и про бота\n\n"
        "Команды: /media · /giveaway · /ref")


def _media_view(storage: Storage, uid: int):
    """Creator hub. Non-media users see what it is and how to earn it."""
    m = storage.get_media(uid)
    if not m:
        tiers = "\n".join(
            f"{v['emoji']} <b>{v['name']}</b> — промокоды {v['promo_day_cap']}/день, "
            f"+{v['ref_bonus']} дн./друг" + (", 🔱 ULTRA" if v["ultra"] else "")
            for k, v in sorted(config.MEDIA_TIERS.items()))
        text = (
            "🎬 <b>Медиа-ранг</b> — статус для блогеров, стримеров и авторов, "
            "которые пиарят бота.\n\n"
            f"💸 <b>Платим BED за просмотры: {_media_rate_str()}!</b>\n\n"
            "Что даёт:\n"
            "• верифик-бейдж в профиле\n"
            "• пресс-панель со статистикой для контента\n"
            "• свои премиум-промокоды для аудитории\n"
            "• повышенный шанс крутых ID и бонус к рефералам\n"
            "• розыгрыши для подписчиков, а на топ-тирах — ULTRA\n\n"
            f"<b>Тиры:</b>\n{tiers}\n\n"
            "📣 <b>Как получить:</b> сделай пост/видео про бота и отправь на "
            "проверку — админ выдаст ранг. Начни отсюда:")
        rows = [
            [_cb("🎬 Пост в TikTok про бота", "partner:tiktok", "danger")],
            [_cb("📢 Пост в ТГ-канале", "partner:tgchannel", "danger")],
        ]
        return text, InlineKeyboardMarkup(rows)
    info = _media_info(m["tier"])
    used = storage.media_promo_used_today(uid)
    tviews, tbed = storage.media_earned(uid)
    text = (
        f"{info['emoji']} <b>Медиа-кабинет — {info['name']}</b>\n"
        f"{_media_status_line(storage, uid)}\n\n"
        f"💸 <b>Оплата за просмотры:</b> {_media_rate_str()}\n"
        f"   Заработано: <b>{tbed} BED</b> за {tviews} просмотров\n\n"
        "<b>Твои плюшки:</b>\n" + "\n".join(_media_perk_lines(m["tier"])) +
        f"\n\n🎟 Промокодов сегодня: <b>{used}/{info['promo_day_cap']}</b>")
    rows = [
        [_cb("📘 Инструкция", "media:guide", "primary"),
         _cb("📊 Пресс-панель", "media:panel", "primary")],
        [_cb("🎟 Промокоды", "media:promo", "success"),
         _cb("🎁 Розыгрыши", "media:give", "success")],
        [_cb("📤 Отправить пост на проверку", "partner:tiktok", "danger")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _media_panel_text(storage: Storage, uid: int, bot_username: str) -> str:
    """Read-only press kit — numbers a creator can screenshot for content."""
    def _safe(fn, default=0):
        try:
            return fn()
        except Exception:
            return default
    users = _safe(lambda: len(storage.list_users()))
    price = _safe(lambda: bedcoin.price_stars(storage), 0.0)
    ids_minted = _safe(lambda: storage.count_all_ids()) if hasattr(storage, "count_all_ids") else 0
    my_refs = _safe(lambda: storage.count_referrals(uid))
    m = storage.get_media(uid)
    info = _media_info(m["tier"]) if m else _media_info(1)
    lines = [
        "📊 <b>Пресс-панель</b> — цифры для твоего контента\n",
        f"👥 Пользователей бота: <b>{users:,}</b>".replace(",", " "),
        f"💎 Курс BED: <b>{price:.2f}⭐</b>",
    ]
    if ids_minted:
        lines.append(f"🆔 Всего ID у игроков: <b>{ids_minted:,}</b>".replace(",", " "))
    lines += [
        f"👤 Твой ранг: {info['emoji']} <b>{info['name']}</b>",
        f"👥 Приглашено тобой: <b>{my_refs}</b>",
        f"\n🔗 Твоя реф-ссылка (для сторис):\n<code>https://t.me/{bot_username}?start=ref_{uid}</code>",
        "\n<i>Данные обновляются в реальном времени — жми «Обновить».</i>",
    ]
    return "\n".join(lines)


def _media_promo_view(storage: Storage, uid: int):
    m = storage.get_media(uid)
    if not m:
        return "🎬 Только для медиа-ранга.", InlineKeyboardMarkup([[_cb("⬅️ Назад", "media:home", "primary")]])
    info = _media_info(m["tier"])
    used = storage.media_promo_used_today(uid)
    left = max(0, info["promo_day_cap"] - used)
    text = (
        "🎟 <b>Промокоды для аудитории</b>\n\n"
        f"🎁 <b>Премиум-код:</b> {info['promo_max_days']} дн. премиума "
        f"({config.MEDIA_PROMO_MAX_USES} активаций).\n"
        f"   Лимит: <b>{info['promo_day_cap']}/день</b> · осталось сегодня: <b>{left}</b>\n\n"
        f"💎 <b>BED-код:</b> раздай СВОИ BED подписчикам.\n"
        f"   <code>/bedpromo СУММА КОЛ-ВО</code> (напр. <code>/bedpromo 5 100</code>)\n"
        f"   Списывается с твоего баланса ({storage.get_bed(uid)} BED).\n\n"
        "Активируют оба через <code>/redeem КОД</code>.")
    rows = []
    if left > 0:
        rows.append([_cb(f"🎟 Премиум-код (+{info['promo_max_days']} дн.)", "media:promomake", "success")])
    rows.append([_cb("💎 Как выпустить BED-код", "media:bedpromo", "primary")])
    rows.append([_cb("⬅️ Назад", "media:home", "primary")])
    return text, InlineKeyboardMarkup(rows)


def _do_media_promo_make(storage: Storage, uid: int):
    """Mint a premium promo code within the creator's daily cap."""
    m = storage.get_media(uid)
    if not m:
        return None, "🎬 Только для медиа-ранга."
    info = _media_info(m["tier"])
    if storage.media_promo_used_today(uid) >= info["promo_day_cap"]:
        return None, f"Лимит на сегодня исчерпан ({info['promo_day_cap']}). Возвращайся завтра!"
    import secrets as _secrets
    code = "CR-" + _secrets.token_hex(3).upper()
    storage.create_promo(code, info["promo_max_days"], config.MEDIA_PROMO_MAX_USES)
    storage.media_promo_bump(uid)
    return code, info["promo_max_days"]


async def _do_bedpromo_make(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    if not storage.is_media(uid):
        await message.reply_text("🎬 BED-промокоды — только для медиа-ранга. Подробнее: /media")
        return
    m = _BEDPROMO_RE.match(message.text or "")
    amount, uses = int(m.group(1)), int(m.group(2))
    if amount < 1 or uses < 1:
        await message.reply_text("Сумма и кол-во должны быть больше 0.")
        return
    if uses > config.MEDIA_PROMO_MAX_USES:
        await message.reply_text(f"Максимум активаций на код — {config.MEDIA_PROMO_MAX_USES}.")
        return
    total = amount * uses
    import secrets as _secrets
    code = "BEDR-" + _secrets.token_hex(3).upper()
    if not storage.create_bed_promo(code, amount, uses, uid):
        await message.reply_text(
            f"❌ Не хватает BED: нужно {total} ({amount}×{uses}), у тебя {storage.get_bed(uid)}.\n"
            "BED-промокод финансируется из твоего баланса.")
        return
    await message.reply_text(
        f"💎 <b>BED-промокод готов!</b>\n<code>{code}</code>\n"
        f"По {amount} BED · {uses} активаций (заморожено {total} BED с твоего баланса).\n\n"
        f"Раздай подписчикам — активируют через <code>/redeem {code}</code>\n"
        f"💰 Остаток: {storage.get_bed(uid)} BED", parse_mode="HTML")


def _media_giveaway_view(storage: Storage, uid: int):
    m = storage.get_media(uid)
    if not m:
        return "🎬 Только для медиа-ранга.", InlineKeyboardMarkup([[_cb("⬅️ Назад", "media:home", "primary")]])
    info = _media_info(m["tier"])
    openg = storage.host_open_giveaways(uid)
    lines = [
        "🎁 <b>Розыгрыши для аудитории</b>\n",
        f"Разыграй свои BED честно — бот выберет случайного участника.\n"
        f"Банк — из <b>твоего</b> баланса (до <b>{info['giveaway_max']} BED</b>).\n",
        "▶️ Запуск: <code>/giveaway СУММА МИНУТ</code>\n"
        f"   напр. <code>/giveaway 100 30</code> "
        f"(от {config.MEDIA_GIVEAWAY_MIN_MINUTES} до {config.MEDIA_GIVEAWAY_MAX_MINUTES} мин)\n",
        f"💰 Твой баланс: <b>{storage.get_bed(uid)} BED</b>",
    ]
    if openg:
        lines.append("\n<b>Активные:</b>")
        for g in openg:
            left = max(0, (g["ends_at"] - int(time.time())) // 60)
            n = storage.giveaway_entry_count(g["id"])
            lines.append(f"• #{g['id']} — {g['prize']} BED, участников {n}, ещё ~{left} мин")
    return "\n".join(lines), InlineKeyboardMarkup([[_cb("⬅️ Назад", "media:home", "primary")]])


def _giveaway_card(storage: Storage, gid: int, bot_username: str):
    g = storage.get_giveaway(gid)
    if not g:
        return None, None
    n = storage.giveaway_entry_count(gid)
    left = max(0, (g["ends_at"] - int(time.time())) // 60)
    if g["status"] != "open":
        text = f"🎁 <b>Розыгрыш #{gid}</b>\n🏆 Банк {g['prize']} BED\n\n✅ Розыгрыш завершён."
        return text, InlineKeyboardMarkup([[_cb("🎬 Медиа-кабинет", "media:open", "primary")]])
    text = (
        f"🎁 <b>РОЗЫГРЫШ {g['prize']} BED!</b>\n\n"
        f"👥 Участников: <b>{n}</b>\n"
        f"⏳ До конца: ~{left} мин\n\n"
        "Жми кнопку — и ты в игре. Победителя выберет бот случайно.")
    rows = [[_cb("🎉 Участвовать", f"mg:join:{gid}", "success")],
            [_cb("🔗 Поделиться", f"mg:share:{gid}", "primary")]]
    return text, InlineKeyboardMarkup(rows)


async def _do_giveaway_start(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    m = storage.get_media(uid)
    if not m:
        await message.reply_text("🎁 Розыгрыши доступны только медиа-рангу. Подробнее: /media")
        return
    info = _media_info(m["tier"])
    parts = (message.text or "").split()
    if len(parts) < 3 or not parts[1].isdigit() or not parts[2].isdigit():
        await message.reply_text(
            "🎁 Запуск розыгрыша: <code>/giveaway СУММА МИНУТ</code>\n"
            "напр. <code>/giveaway 100 30</code>", parse_mode="HTML")
        return
    prize, minutes = int(parts[1]), int(parts[2])
    if prize <= 0 or prize > info["giveaway_max"]:
        await message.reply_text(f"Банк — от 1 до {info['giveaway_max']} BED (твой тир).")
        return
    if not (config.MEDIA_GIVEAWAY_MIN_MINUTES <= minutes <= config.MEDIA_GIVEAWAY_MAX_MINUTES):
        await message.reply_text(
            f"Длительность — от {config.MEDIA_GIVEAWAY_MIN_MINUTES} до "
            f"{config.MEDIA_GIVEAWAY_MAX_MINUTES} минут.")
        return
    if not storage.spend_bed(uid, prize, reason="giveaway_fund"):
        await message.reply_text(f"❌ Не хватает BED (нужно {prize}, у тебя {storage.get_bed(uid)}).")
        return
    ends_at = int(time.time()) + minutes * 60
    gid = storage.create_giveaway(uid, message.chat_id, prize, ends_at)
    storage.giveaway_join(gid, uid)  # host is in by default
    link = f"https://t.me/{context.bot.username}?start=give_{gid}"
    body, kb = _giveaway_card(storage, gid, context.bot.username)
    await message.reply_text(
        body + f"\n\n🔗 Ссылка для аудитории:\n<code>{link}</code>",
        parse_mode="HTML", reply_markup=kb)


async def _media_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    data = query.data.split(":")
    op = data[1] if len(data) > 1 else "home"

    async def _show(view):
        await query.answer()
        body, kb = view
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass

    if op == "open":  # entry from a photo message → new text message
        await query.answer()
        body, kb = _media_view(storage, uid)
        await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        return
    if op == "home":
        await _show(_media_view(storage, uid))
        return
    if op == "guide":
        await _show((_media_guide_text(context.bot.username, uid),
                     InlineKeyboardMarkup([[_cb("⬅️ Назад", "media:home", "primary")]])))
        return
    if op == "panel":
        await _show((_media_panel_text(storage, uid, context.bot.username),
                     InlineKeyboardMarkup([[_cb("🔄 Обновить", "media:panel", "primary"),
                                            _cb("⬅️ Назад", "media:home", "primary")]])))
        return
    if op == "promo":
        await _show(_media_promo_view(storage, uid))
        return
    if op == "promomake":
        code, info = _do_media_promo_make(storage, uid)
        if code:
            await query.answer(f"✅ Код {code} готов!", show_alert=True)
            await context.bot.send_message(
                query.message.chat_id,
                f"🎟 <b>Промокод готов!</b>\n<code>{code}</code>\n"
                f"+{info} дн. премиума · {config.MEDIA_PROMO_MAX_USES} активаций\n\n"
                f"Раздай подписчикам — активируют через <code>/redeem {code}</code>",
                parse_mode="HTML")
        else:
            await query.answer(info, show_alert=True)
        await _show(_media_promo_view(storage, uid))
        return
    if op == "bedpromo":
        await _show((
            "💎 <b>BED-промокод для аудитории</b>\n\n"
            "Раздай свои BED подписчикам одним кодом:\n"
            "<code>/bedpromo СУММА КОЛ-ВО</code>\n"
            "напр. <code>/bedpromo 5 100</code> — 100 кодов по 5 BED.\n\n"
            f"💰 Сумма замораживается с твоего баланса ({storage.get_bed(uid)} BED) сразу при создании — "
            "это твои BED, не из казны.\n"
            "Подписчики активируют через <code>/redeem КОД</code>.",
            InlineKeyboardMarkup([[_cb("⬅️ Назад", "media:promo", "primary")]])))
        return
    if op == "give":
        await _show(_media_giveaway_view(storage, uid))
        return
    await query.answer()
    await _show(_media_view(storage, uid))


async def _giveaway_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    data = query.data.split(":")
    op = data[1] if len(data) > 1 else ""
    gid = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
    g = storage.get_giveaway(gid)
    if not g:
        await query.answer("Розыгрыш не найден.", show_alert=True)
        return
    if op == "share":
        link = f"https://t.me/{context.bot.username}?start=give_{gid}"
        await query.answer()
        await context.bot.send_message(
            query.message.chat_id,
            f"🔗 Ссылка на розыгрыш #{gid}:\n<code>{link}</code>", parse_mode="HTML")
        return
    if op == "join":
        if g["status"] != "open":
            await query.answer("Розыгрыш уже завершён.", show_alert=True)
            return
        if storage.giveaway_join(gid, uid):
            await query.answer("🎉 Ты в розыгрыше! Удачи!", show_alert=True)
        else:
            await query.answer("Ты уже участвуешь 👍", show_alert=True)
        body, kb = _giveaway_card(storage, gid, context.bot.username)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass


# --- 🏆 Prestige BED sinks (burn / vanity ID / title / gild / spotlight) ----

def _custom_title(storage: Storage, uid: int) -> str:
    return storage.get_setting(f"title:{uid}") or ""


def _has_media_gold(storage: Storage, uid: int) -> bool:
    return storage.get_setting(f"mediagold:{uid}") == "1"


def _burn_rank(total: int) -> str:
    name = ""
    for mn, t in config.BURN_TITLES:
        if total >= mn:
            name = t
    return name


def _vanity_price(pid: str) -> int:
    if any(c.isalpha() for c in pid):
        return config.VANITY_TEXT_PRICE
    return max(config.VANITY_MIN_PRICE, idrarity.appraise(pid, config.ID_BUY_COST) * config.VANITY_NUM_MULT)


async def _do_buy_vanity(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    tok = parts[1] if len(parts) >= 2 else ""
    pid = _norm_pid(tok)
    if pid is None:
        await message.reply_text(
            "🆔 <b>Именной ID</b> — выбери ЛЮБОЙ свободный ID (число или слово):\n"
            "<code>/buyid НОМЕР_ИЛИ_СЛОВО</code>\n"
            f"напр. <code>/buyid 777</code> или <code>/buyid {html.escape(message.from_user.first_name.lower()[:8] or 'king')}</code>\n\n"
            f"💬 Слово/имя (буквы) — <b>{config.VANITY_TEXT_PRICE} BED</b>.\n"
            f"🔢 Число — по редкости (мин. {config.VANITY_MIN_PRICE} BED).\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
        return
    if storage.id_owner(pid) is not None:
        await message.reply_text(f"❌ ID <code>{html.escape(pid)}</code> уже занят. Выбери другой.", parse_mode="HTML")
        return
    if not storage.is_test_account(uid) and storage.count_ids(uid) >= _id_limit(storage, uid):
        await message.reply_text(
            "📦 Нет свободных слотов под ID. Докупи: <code>/id slots N</code>.", parse_mode="HTML")
        return
    price = _vanity_price(pid)
    if not storage.spend_bed(uid, price, reason="vanity_id"):
        await message.reply_text(
            f"❌ Не хватает BED: нужно {price}, у тебя {storage.get_bed(uid)}.")
        return
    got = storage.grant_id(uid, config.ID_MAX_VALUE, pid=pid)
    if not got:
        storage.add_bed(uid, price, reason="vanity_refund")  # race: someone took it
        await message.reply_text("❌ Не удалось — ID только что заняли. BED возвращены.")
        return
    storage.add_aura(uid, config.AURA_PER_ID_BUY)
    cls = idrarity.classify(pid)
    await message.reply_text(
        f"✅ <b>Твой именной ID: {cls['emoji']} {html.escape(pid)}!</b>\n"
        f"Оплачено {price} BED · +{config.AURA_PER_ID_BUY} ауры.\n"
        f"💰 Баланс: {storage.get_bed(uid)} BED · открыть: /id", parse_mode="HTML")


async def _do_burn(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    if len(parts) < 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
        body, kb = _burn_view(storage, uid)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    amount = int(parts[1])
    if not storage.burn_bed(uid, amount):
        await message.reply_text(f"❌ Не хватает BED: у тебя {storage.get_bed(uid)}.")
        return
    total = storage.burn_total(uid)
    rank = _burn_rank(total)
    await message.reply_text(
        f"🔥 <b>Сожжено {amount} BED!</b>\n"
        f"Всего сожжено тобой: <b>{total} BED</b>" + (f" · ранг: {rank}" if rank else "") +
        f"\n💰 Баланс: {storage.get_bed(uid)} BED · топ: /burnboard", parse_mode="HTML")


def _burn_view(storage: Storage, uid: int):
    total = storage.burn_total(uid)
    rank = _burn_rank(total)
    lines = [
        "🔥 <b>Сжигание BED</b>",
        "Сожги BED навсегда — это флекс и место в топе берннеров. "
        "BED исчезает из оборота (дефляция).\n",
        f"🔥 Ты сжёг: <b>{total} BED</b>" + (f" · ранг: <b>{rank}</b>" if rank else ""),
        f"💰 Баланс: {storage.get_bed(uid)} BED",
        "\n<i>Команда:</i> <code>/burn СУММА</code>",
    ]
    quick = [_cb(f"🔥 {a}", f"pr:burn:{a}", "danger") for a in config.BURN_QUICK]
    rows = [quick, [_cb("🏆 Топ берннеров", "pr:burnboard", "primary"),
                    _cb("⬅️ Назад", "pr:home", "primary")]]
    return "\n".join(lines), InlineKeyboardMarkup(rows)


def _burnboard_text(storage: Storage, uid: int) -> str:
    top = storage.burn_top(10)
    medals = ["🥇", "🥈", "🥉"] + ["🔥"] * 7
    lines = ["🏆 <b>Топ сжигателей BED</b>\n"]
    if not top:
        lines.append("<i>Пока никто не сжигал. Будь первым: /burn</i>")
    else:
        for i, r in enumerate(top):
            name, username = storage.user_display(r["user_id"])
            who = formatting.format_sender(name or "аноним", username)
            lines.append(f"{medals[i]} {who} — <b>{r['total']}</b> BED")
    lines.append(f"\n🔥 Всего сожжено в игре: <b>{storage.burn_grand_total()}</b> BED")
    lines.append(f"🔥 Ты сжёг: <b>{storage.burn_total(uid)}</b> BED")
    return "\n".join(lines)


async def _do_settitle(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split(maxsplit=1)
    title = parts[1].strip() if len(parts) > 1 else ""
    if not title:
        await message.reply_text(
            f"🏅 <b>Кастом-титул</b> в профиле за {config.TITLE_PRICE} BED (навсегда).\n"
            f"<code>/settitle твой титул</code> (до {config.TITLE_MAX_LEN} симв.)\n"
            "Убрать бесплатно: <code>/deltitle</code>", parse_mode="HTML")
        return
    title = re.sub(r"[<>]", "", title)[:config.TITLE_MAX_LEN]
    if storage.get_setting(f"title:{uid}"):
        storage.set_setting(f"title:{uid}", title)
        await message.reply_text(f"🏅 Титул обновлён: «{html.escape(title)}» (бесплатно).")
        return
    if not storage.spend_bed(uid, config.TITLE_PRICE, reason="title"):
        await message.reply_text(f"❌ Не хватает BED: нужно {config.TITLE_PRICE}, у тебя {storage.get_bed(uid)}.")
        return
    storage.set_setting(f"title:{uid}", title)
    await message.reply_text(
        f"🏅 <b>Титул установлен:</b> «{html.escape(title)}»\n"
        f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


async def _do_gild(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None:
        await message.reply_text(
            f"✨ <b>Золочение ID</b> за {config.GILD_PRICE} BED — золотой значок на карточке.\n"
            "<code>/gild ID</code>", parse_mode="HTML")
        return
    if storage.id_owner(pid) != uid:
        await message.reply_text("Это не твой ID (золотить можно только свои).")
        return
    if storage.id_meta_get(pid).get("gilded"):
        await message.reply_text("✨ Этот ID уже позолочён.")
        return
    if not storage.spend_bed(uid, config.GILD_PRICE, reason="gild"):
        await message.reply_text(f"❌ Не хватает BED: нужно {config.GILD_PRICE}, у тебя {storage.get_bed(uid)}.")
        return
    storage.id_gild(pid, uid)
    await message.reply_text(
        f"✨ <b>ID {html.escape(pid)} позолочён!</b> Теперь он сияет в /whois.\n"
        f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


async def _do_goldverify(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    if not storage.is_media(uid):
        await message.reply_text("🌟 Золотой верифик — только для медиа-ранга. /media")
        return
    if _has_media_gold(storage, uid):
        await message.reply_text("🌟 У тебя уже золотой верифик.")
        return
    if not storage.spend_bed(uid, config.MEDIA_GOLD_PRICE, reason="mediagold"):
        await message.reply_text(f"❌ Не хватает BED: нужно {config.MEDIA_GOLD_PRICE}, у тебя {storage.get_bed(uid)}.")
        return
    storage.set_setting(f"mediagold:{uid}", "1")
    await message.reply_text(
        f"🌟 <b>Золотой верифик активирован!</b> Твой бейдж теперь золотой.\n"
        f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


def _spotlight_line(storage: Storage) -> str:
    today = int(time.time()) // 86400
    sp = storage.spotlight_get(today)
    if not sp:
        return ""
    name, username = storage.user_display(sp["holder_id"])
    who = formatting.format_sender(name or "—", username)
    return f"🌟 Креатор дня: <b>{who}</b> (ставка {sp['bid']} BED)"


async def _do_creatorday(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    if not storage.is_media(uid):
        await message.reply_text("🌟 «Креатор дня» — только для медиа-ранга. /media")
        return
    today = int(time.time()) // 86400
    parts = (message.text or "").split()
    if len(parts) < 2 or not parts[1].isdigit():
        sp = storage.spotlight_get(today)
        cur = f"\nСейчас: ставка {sp['bid']} BED." if sp else ""
        await message.reply_text(
            f"🌟 <b>Креатор дня</b> — висишь в шапке бота сутки.\n"
            f"Ставь BED, перебивай других: <code>/creatorday СТАВКА</code> "
            f"(мин. {config.CREATOR_DAY_MIN_BID}).\n"
            "Перебитому ставка возвращается." + cur, parse_mode="HTML")
        return
    bid = int(parts[1])
    if bid < config.CREATOR_DAY_MIN_BID:
        await message.reply_text(f"Минимальная ставка — {config.CREATOR_DAY_MIN_BID} BED.")
        return
    ok, reason, prev_holder, floor = storage.spotlight_bid(uid, bid, today)
    if not ok and reason == "low":
        await message.reply_text(f"Мало: текущая ставка {floor} BED. Ставь больше.")
        return
    if not ok and reason == "short":
        await message.reply_text(f"❌ Не хватает BED: нужно {bid}, у тебя {storage.get_bed(uid)}.")
        return
    await message.reply_text(
        f"🌟 <b>Ты — Креатор дня!</b> Ставка {bid} BED.\n"
        f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
    if prev_holder and prev_holder != uid:
        try:
            await context.bot.send_message(
                prev_holder, f"🌟 Тебя перебили в «Креатор дня» — ставка {floor} BED возвращена. "
                             "Перебей обратно: /creatorday")
        except Exception:
            pass


async def _do_sponsor_giveaway(message, context, storage: Storage) -> None:
    """A giveaway (self-funded) that is ALSO broadcast to every user, for a BED fee."""
    uid = message.from_user.id
    if not storage.is_media(uid):
        await message.reply_text("📣 Спонсорский розыгрыш — только для медиа-ранга. /media")
        return
    today = int(time.time()) // 86400
    if storage.get_setting(f"sponsorday:{uid}") == str(today):
        await message.reply_text("📣 Спонсорский розыгрыш можно запускать раз в сутки.")
        return
    parts = (message.text or "").split()
    if len(parts) < 3 or not parts[1].isdigit() or not parts[2].isdigit():
        await message.reply_text(
            f"📣 <b>Спонсорский розыгрыш на всю базу</b>\n"
            f"<code>/sponsorgiveaway СУММА МИНУТ</code>\n"
            f"Банк — из твоего баланса + сбор за рассылку {config.SPONSOR_BROADCAST_FEE} BED.\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
        return
    info = _media_info(storage.media_tier(uid))
    prize, minutes = int(parts[1]), int(parts[2])
    if prize <= 0 or prize > info["giveaway_max"]:
        await message.reply_text(f"Банк — от 1 до {info['giveaway_max']} BED (твой тир).")
        return
    if not (config.MEDIA_GIVEAWAY_MIN_MINUTES <= minutes <= config.MEDIA_GIVEAWAY_MAX_MINUTES):
        await message.reply_text(
            f"Длительность — {config.MEDIA_GIVEAWAY_MIN_MINUTES}–{config.MEDIA_GIVEAWAY_MAX_MINUTES} мин.")
        return
    need = prize + config.SPONSOR_BROADCAST_FEE
    if not storage.spend_bed(uid, need, reason="sponsor_giveaway"):
        await message.reply_text(
            f"❌ Не хватает BED: нужно {need} (банк {prize} + рассылка "
            f"{config.SPONSOR_BROADCAST_FEE}), у тебя {storage.get_bed(uid)}.")
        return
    storage.set_setting(f"sponsorday:{uid}", str(today))
    ends_at = int(time.time()) + minutes * 60
    gid = storage.create_giveaway(uid, message.chat_id, prize, ends_at)
    storage.giveaway_join(gid, uid)
    link = f"https://t.me/{context.bot.username}?start=give_{gid}"
    await message.reply_text(
        f"📣 Спонсорский розыгрыш #{gid} на {prize} BED запущен и разослан по базе!\n"
        f"🔗 <code>{link}</code>\n💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
    # Broadcast to all users (throttled, best-effort).
    hoster, huser = _display_name(message)
    who = formatting.format_sender(hoster, huser)
    body, kb = _giveaway_card(storage, gid, context.bot.username)
    sent = 0
    for u in storage.list_users():
        tuid = u["user_id"]
        if tuid == uid:
            continue
        try:
            await context.bot.send_message(
                tuid, f"📣 <b>{who}</b> разыгрывает <b>{prize} BED</b>!\n\n" + body,
                parse_mode="HTML", reply_markup=kb)
            sent += 1
            if sent % 20 == 0:
                await asyncio.sleep(1)
        except Exception:
            pass


def _prestige_view(storage: Storage, uid: int):
    title = _custom_title(storage, uid)
    spot = _spotlight_line(storage)
    lines = [
        "🏆 <b>Престиж и флекс за BED</b>\n",
        *([spot] if spot else []),
        "Трать BED на статус и косметику (BED сгорает — это дефляция):",
        f"\n🔥 <b>Сжечь BED</b> — топ берннеров: <code>/burn СУММА</code>",
        f"🆔 <b>Именной ID</b> (число/слово): <code>/buyid ID</code> "
        f"(слово — {config.VANITY_TEXT_PRICE} BED)",
        f"🏅 <b>Кастом-титул</b> ({config.TITLE_PRICE} BED): <code>/settitle текст</code>",
        f"✨ <b>Золочение ID</b> ({config.GILD_PRICE} BED): <code>/gild ID</code>",
    ]
    if storage.is_media(uid):
        lines += [
            "\n<b>Для медиа:</b>",
            f"🌟 Золотой верифик ({config.MEDIA_GOLD_PRICE} BED): <code>/goldverify</code>",
            f"🌟 Креатор дня (аукцион): <code>/creatorday СТАВКА</code>",
            f"📣 Спонсор-розыгрыш на всех: <code>/sponsorgiveaway СУММА МИН</code>",
        ]
    if title:
        lines.append(f"\n🏅 Твой титул: «{html.escape(title)}»")
    lines.append(f"\n💰 Баланс: {storage.get_bed(uid)} BED")
    rows = [
        [_cb("🔥 Сжечь BED", "pr:burn", "danger"), _cb("🏆 Топ берннеров", "pr:burnboard", "primary")],
    ]
    return "\n".join(lines), InlineKeyboardMarkup(rows)


async def _prestige_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    data = query.data.split(":")
    op = data[1] if len(data) > 1 else "home"

    async def _show(view):
        await query.answer()
        body, kb = view
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass

    if op == "open":
        await query.answer()
        body, kb = _prestige_view(storage, uid)
        await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        return
    if op == "home":
        await _show(_prestige_view(storage, uid))
        return
    if op == "burn" and len(data) == 2:
        await _show(_burn_view(storage, uid))
        return
    if op == "burn" and len(data) >= 3 and data[2].isdigit():
        amount = int(data[2])
        if storage.burn_bed(uid, amount):
            total = storage.burn_total(uid)
            rank = _burn_rank(total)
            await query.answer(f"🔥 Сожжено {amount} BED!" + (f" Ранг: {rank}" if rank else ""), show_alert=True)
        else:
            await query.answer("Не хватает BED.", show_alert=True)
        await _show(_burn_view(storage, uid))
        return
    if op == "burnboard":
        await _show((_burnboard_text(storage, uid),
                     InlineKeyboardMarkup([[_cb("🔥 Сжечь ещё", "pr:burn", "danger"),
                                            _cb("⬅️ Назад", "pr:home", "primary")]])))
        return
    await query.answer()
    await _show(_prestige_view(storage, uid))


# --- 🎡 Wheel of Fortune ---------------------------------------------------

def _parse_wheel_prizes():
    prizes = []
    for pair in config.WHEEL_PRIZES.split(","):
        if ":" in pair:
            bed, w = pair.split(":", 1)
            if bed.strip().isdigit() and w.strip().isdigit() and int(w) > 0:
                prizes.append((int(bed), int(w)))
    return prizes or [(1, 1)]


def _wheel_preview(storage: Storage, uid: int):
    """(text, keyboard): what you can win + a confirm button."""
    cost = config.WHEEL_SPIN_COST
    prizes = _parse_wheel_prizes()
    total = sum(w for _, w in prizes) or 1
    top_bed = max(b for b, _ in prizes)
    mult = 1.0
    if storage.is_ultra(uid):
        mult = config.WHEEL_ULTRA_MULT
    elif storage.is_premium(uid):
        mult = config.WHEEL_PREMIUM_MULT
    lines = ["🎡 <b>Колесо фортуны</b>", f"🎟 Прокрут: <b>{cost} BED</b>\n", "🎁 <b>Что можно выиграть:</b>"]
    for bed, w in sorted(prizes, key=lambda x: x[0]):
        pct = w / total * 100
        if pct >= 1:
            pstr = f"{pct:.0f}%"
        elif pct >= 0.1:
            pstr = f"{pct:.1f}%"
        else:
            pstr = f"1 к {round(total / w):,}".replace(",", " ")  # ultra-rare
        win = max(1, int(round(bed * mult)))
        jack = " 🎉 ДЖЕКПОТ" if bed == top_bed else ""
        lines.append(f"• <b>{win} BED</b> — {pstr}{jack}")
    if mult != 1.0:
        lines.append(f"\n✨ Твой множитель за премиум: ×{mult:g}")
    lines.append(f"\n💰 Баланс: {storage.get_bed(uid)} BED")
    kb = InlineKeyboardMarkup([[
        InlineKeyboardButton(f"🎡 Крутить за {cost} BED", callback_data="game:spin"),
        InlineKeyboardButton("❌ Отмена", callback_data="game:cancel"),
    ]])
    return "\n".join(lines), kb


async def _spin_wheel(message, context, storage: Storage, uid: int) -> None:
    cost = config.WHEEL_SPIN_COST
    if not storage.spend_bed(uid, cost, reason="wheel_spin"):
        await message.reply_text(
            f"🎡 Прокрут колеса стоит <b>{cost} BED</b>, а у тебя "
            f"{storage.get_bed(uid)} BED.\nПополни: /menu → 🪙 Кошелёк.",
            parse_mode="HTML")
        return
    _quest_bump(storage, uid, "wheel")
    await _jackpot_roll(context, message.chat_id, storage, uid, cost)
    import random as _rnd
    prizes = _parse_wheel_prizes()
    beds = [p[0] for p in prizes]
    weights = [p[1] for p in prizes]
    base = _rnd.choices(beds, weights=weights, k=1)[0]
    mult = 1.0
    if storage.is_ultra(uid):
        mult = config.WHEEL_ULTRA_MULT
    elif storage.is_premium(uid):
        mult = config.WHEEL_PREMIUM_MULT
    prize = max(1, int(round(base * mult)))
    new_bal = storage.add_bed(uid, prize, reason="wheel")
    net = prize - cost
    top = "🎉🎉 <b>ДЖЕКПОТ!</b> " if base == max(beds) else ""
    bonus = f" (×{mult:g} за премиум)" if mult != 1.0 else ""
    outcome = (f"📈 В плюс: +{net} BED!" if net > 0
               else (f"➖ В ноль." if net == 0 else f"📉 В минус: {net} BED."))
    await message.reply_text(
        f"🎡 Крутим колесо фортуны… (−{cost} BED)\n\n"
        f"{top}Выпало: <b>+{prize} BED</b>{bonus}! {outcome}\n"
        f"💰 Баланс: <b>{new_bal} BED</b>\n\n🔁 Ещё раз: /wheel",
        parse_mode="HTML")


# --- ⚔️ PvP duels ----------------------------------------------------------

_DUEL_RANKS = [
    (1800, "👑 Легенда"),
    (1500, "💎 Мастер"),
    (1300, "🥇 Ветеран"),
    (1100, "🥈 Воин"),
    (900, "🥉 Боец"),
    (0, "🥚 Новичок"),
]


def _duel_rank(rating: int) -> str:
    for threshold, title in _DUEL_RANKS:
        if rating >= threshold:
            return title
    return "🥚 Новичок"


def _duel_leaderboard(storage: Storage) -> str:
    top = storage.top_duelists(10)
    if not top:
        return ("⚔️ <b>Рейтинг дуэлянтов</b>\n\nПока никто не сражался. "
                "Брось вызов: <code>/duel @ник ставка</code>!")
    medals = ["🥇", "🥈", "🥉"]
    lines = ["⚔️ <b>Топ дуэлянтов</b>\n"]
    for i, d in enumerate(top):
        who = formatting.format_sender(d["name"] or "Боец", d["username"])
        pos = medals[i] if i < 3 else f"{i + 1}."
        lines.append(f"{pos} {who} — <b>{d['rating']}</b> {_duel_rank(d['rating'])} "
                     f"({d['wins']}✅/{d['losses']}❌)")
    lines.append("\nСвоя статистика: /duelstats · Бой: /duel @ник ставка")
    return "\n".join(lines)


def _tournament_text(storage: Storage, uid: int) -> str:
    prizes = config.TOURNAMENT_PRIZES
    medals = ["🥇", "🥈", "🥉"]
    secs = 7 * 86400 - (int(time.time()) % (7 * 86400))
    return "\n".join([
        "🏆 <b>Недельный турнир дуэлянтов</b>",
        f"⏳ До конца недели: {secs // 86400}д {secs % 86400 // 3600}ч\n",
        "🎁 Призы лучшим по победам: " + " · ".join(f"{medals[i]} {p} BED" for i, p in enumerate(prizes)),
        f"\n⚔️ Твои победы на неделе: <b>{storage.season_my_wins(uid)}</b>\n"
        "Побеждай в дуэлях: <code>/duel @ник ставка</code>",
    ])


async def _start_duel(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    if len(parts) != 3 or not parts[2].isdigit() or int(parts[2]) <= 0:
        await message.reply_text(
            "⚔️ <b>Дуэль на BED</b>\n<code>/duel @ник ставка</code>\n\n"
            "Оба ставят BED, победитель (50/50) забирает банк!\n"
            f"Мин. ставка: {config.DUEL_MIN_BET} BED · Баланс: {storage.get_bed(uid)} BED.",
            parse_mode="HTML")
        return
    nick, amount = parts[1], int(parts[2])
    if amount < config.DUEL_MIN_BET:
        await message.reply_text(f"Мин. ставка — {config.DUEL_MIN_BET} BED.")
        return
    opp_id = storage.find_user_by_username(nick)
    if not opp_id:
        await message.reply_text(
            "Не нашёл такого пользователя. Он должен был писать боту, укажи его @username.")
        return
    if opp_id == uid:
        await message.reply_text("Нельзя вызвать самого себя 🙂")
        return
    if storage.get_bed(uid) < amount:
        await message.reply_text(f"❌ У тебя недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    if storage.get_bed(opp_id) < amount:
        await message.reply_text("У соперника недостаточно BED для такой ставки.")
        return
    import secrets as _s
    duel_id = _s.token_hex(4)
    ch_name, ch_user = _display_name(message)
    duels = context.bot_data.setdefault("duels", {})
    duels[duel_id] = {"challenger": uid, "opponent": opp_id, "amount": amount,
                      "created": int(time.time()), "ch_name": ch_name, "ch_user": ch_user}
    kb = InlineKeyboardMarkup([[
        InlineKeyboardButton("⚔️ Принять", callback_data=f"duel:acc:{duel_id}"),
        InlineKeyboardButton("🏳 Отклонить", callback_data=f"duel:dec:{duel_id}"),
    ]])
    try:
        await context.bot.send_message(
            opp_id,
            f"⚔️ <b>Вызов на дуэль!</b>\n{formatting.format_sender(ch_name, ch_user)} "
            f"ставит <b>{amount} BED</b>.\nПобедитель забирает банк <b>{amount * 2} BED</b> (50/50).\n"
            f"💰 Твой баланс: {storage.get_bed(opp_id)} BED.",
            parse_mode="HTML", reply_markup=kb)
    except Exception:
        duels.pop(duel_id, None)
        await message.reply_text("Не смог отправить вызов сопернику — возможно, он не запускал бота.")
        return
    await message.reply_text(f"⚔️ Вызов отправлен {nick} на {amount} BED. Ждём ответа… (⏳ {config.DUEL_TIMEOUT_SECONDS // 60} мин)")


async def _resolve_duel(query, context, storage: Storage) -> None:
    op = query.data.split(":")[1]
    duel_id = query.data.split(":")[2]
    duels = context.bot_data.setdefault("duels", {})
    duel = duels.get(duel_id)
    if not duel:
        await query.answer("Вызов уже неактуален.", show_alert=True)
        try:
            await query.edit_message_reply_markup(reply_markup=None)
        except Exception:
            pass
        return
    if query.from_user.id != duel["opponent"]:
        await query.answer("Это не твой вызов.", show_alert=True)
        return
    if int(time.time()) - duel["created"] > config.DUEL_TIMEOUT_SECONDS:
        duels.pop(duel_id, None)
        await query.answer("⏳ Время вызова истекло.", show_alert=True)
        try:
            await query.edit_message_text("⏳ Вызов истёк.")
        except Exception:
            pass
        return
    ch, opp, amount = duel["challenger"], duel["opponent"], duel["amount"]
    if op == "dec":
        duels.pop(duel_id, None)
        await query.answer("Вызов отклонён.")
        try:
            await query.edit_message_text("🏳 Ты отклонил дуэль.")
        except Exception:
            pass
        try:
            await context.bot.send_message(ch, "🏳 Соперник отклонил твою дуэль.")
        except Exception:
            pass
        return
    # Accept: re-check balances, then charge both.
    if storage.get_bed(opp) < amount:
        duels.pop(duel_id, None)
        await query.answer("У тебя не хватает BED.", show_alert=True)
        return
    if storage.get_bed(ch) < amount:
        duels.pop(duel_id, None)
        await query.answer("У соперника уже не хватает BED — дуэль отменена.", show_alert=True)
        try:
            await context.bot.send_message(ch, "⚔️ Дуэль отменена: у тебя не хватило BED к моменту принятия.")
        except Exception:
            pass
        return
    if not storage.spend_bed(opp, amount, reason="duel_bet"):
        duels.pop(duel_id, None)
        await query.answer("Не удалось списать ставку.", show_alert=True)
        return
    if not storage.spend_bed(ch, amount, reason="duel_bet"):
        storage.add_bed(opp, amount, reason="duel_refund")  # refund opponent
        duels.pop(duel_id, None)
        await query.answer("У соперника не хватило BED — дуэль отменена.", show_alert=True)
        return
    duels.pop(duel_id, None)
    import random as _rnd
    winner, loser = (ch, opp) if _rnd.random() < 0.5 else (opp, ch)
    pot = amount * 2
    rake = pot * config.DUEL_RAKE_PERCENT // 100
    payout = pot - rake
    win_bal = storage.add_bed(winner, payout, reason="duel_win")
    _quest_bump(storage, winner, "duelwin")
    storage.season_bump_win(winner)
    res = storage.record_duel_result(winner, loser)
    await query.answer("⚔️ Бой!")
    rake_note = f" (комиссия {rake} BED)" if rake else ""
    w_rank = _duel_rank(res["winner_new"])
    l_rank = _duel_rank(res["loser_new"])
    streak_note = f"\n🔥 Серия побед: {res['winner_streak']}" if res["winner_streak"] >= 2 else ""
    win_txt = (f"🏆 <b>Победа!</b> Забираешь банк <b>+{payout} BED</b>{rake_note}!\n"
               f"💰 Баланс: {win_bal} BED\n"
               f"📈 Рейтинг: <b>{res['winner_new']}</b> (+{res['winner_delta']}) · {w_rank}{streak_note}")
    lose_txt = (f"💀 <b>Поражение.</b> Ставка {amount} BED ушла сопернику.\n"
                f"💰 Баланс: {storage.get_bed(loser)} BED\n"
                f"📉 Рейтинг: <b>{res['loser_new']}</b> ({res['loser_delta']}) · {l_rank}")
    try:
        await query.edit_message_text(win_txt if winner == opp else lose_txt, parse_mode="HTML")
    except Exception:
        pass
    try:
        await context.bot.send_message(ch, win_txt if winner == ch else lose_txt, parse_mode="HTML")
    except Exception:
        pass


# --- 🎰 Casino: instant games ----------------------------------------------

def _parse_bet(message, storage: Storage):
    """Parse '<cmd> <bet> [extra...]'. Returns (bet, extra_tokens) or
    (None, error_text)."""
    parts = (message.text or "").split()
    if len(parts) < 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
        return None, None
    bet = int(parts[1])
    if bet < config.CASINO_MIN_BET or bet > config.CASINO_MAX_BET:
        return None, (f"Ставка от {config.CASINO_MIN_BET} до {config.CASINO_MAX_BET} BED.")
    return bet, parts[2:]


async def _jackpot_roll(context, chat_id, storage: Storage, uid: int, bet: int) -> None:
    """Feed the progressive pool from a bet and maybe pay it out."""
    contrib = max(1, bet * config.JACKPOT_CONTRIB_PERCENT // 100)
    storage.jackpot_add(contrib)
    import random as _r
    if _r.random() < config.JACKPOT_HIT_CHANCE:
        pool = storage.jackpot_get()
        storage.jackpot_reset(config.JACKPOT_SEED)
        new_bal = storage.add_bed(uid, pool, reason="jackpot")
        try:
            await context.bot.send_message(
                chat_id,
                f"🎉🎰 <b>ДЖЕКПОТ-ПУЛ!!!</b>\nТы сорвал общий банк <b>{pool} BED</b>! 🤑\n"
                f"💰 Баланс: {new_bal} BED", parse_mode="HTML")
        except Exception:
            pass


def _quest_bump(storage: Storage, uid: int, key: str, inc: int = 1) -> None:
    storage.quest_bump(uid, key, int(time.time()) // 86400, inc)


def _jackpot_text(storage: Storage) -> str:
    return (f"🎰 <b>Джекпот-пул</b>\n\nОбщий банк: <b>{storage.jackpot_get()} BED</b> 🤑\n\n"
            f"С каждой ставки в казино <b>{config.JACKPOT_CONTRIB_PERCENT}%</b> капает в пул, "
            f"и любая игра может сорвать его целиком!\nИграй: /menu → 🎰 Казино")


def _quests_view(storage: Storage, uid: int):
    day = int(time.time()) // 86400
    lines = ["🎯 <b>Ежедневные задания</b>\n"]
    rows = []
    for key, title, target, reward in config.DAILY_QUESTS:
        r = storage.quest_row(uid, key, day)
        if r["claimed"]:
            status = "✅ получено"
        elif r["progress"] >= target:
            status = f"🎁 <b>готово — забери +{reward} BED!</b>"
            rows.append([InlineKeyboardButton(f"🎁 Забрать +{reward} — {title}",
                                              callback_data=f"quest:claim:{key}")])
        else:
            status = f"{min(r['progress'], target)}/{target} · награда +{reward} BED"
        lines.append(f"{title}\n   {status}")
    lines.append("\n🕛 Задания обновляются каждый день.")
    rows.append([InlineKeyboardButton("🔄 Обновить", callback_data="quest:refresh")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)


async def _play_slots(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    bet, extra = _parse_bet(message, storage)
    if bet is None:
        await message.reply_text(
            f"🎰 <b>Слоты</b>: <code>/slots ставка</code>\n"
            f"Три в ряд — ×{casino.SLOT_TRIPLE_MULT}, три 7️⃣ — ×{casino.SLOT_JACKPOT_MULT}!\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED." + (f"\n⚠️ {extra}" if isinstance(extra, str) else ""),
            parse_mode="HTML")
        return
    if not storage.spend_bed(uid, bet, reason="slots"):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    _quest_bump(storage, uid, "play")
    await _jackpot_roll(context, message.chat_id, storage, uid, bet)
    dice = await context.bot.send_dice(chat_id=message.chat_id, emoji="🎰")
    value = dice.dice.value
    mult = casino.slots_multiplier(value)
    await asyncio.sleep(2)  # let the animation land
    if mult:
        prize = bet * mult
        new_bal = storage.add_bed(uid, prize, reason="slots_win")
        tag = "🎉 ДЖЕКПОТ!!!" if mult == casino.SLOT_JACKPOT_MULT else "🎉 Выигрыш!"
        await message.reply_text(
            f"🎰 {casino.slots_symbols(value)}\n{tag} ×{mult} = <b>+{prize} BED</b>\n"
            f"💰 Баланс: {new_bal} BED", parse_mode="HTML")
    else:
        await message.reply_text(
            f"🎰 {casino.slots_symbols(value)}\n😔 Мимо, −{bet} BED.\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


async def _play_darts(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    bet, extra = _parse_bet(message, storage)
    if bet is None:
        await message.reply_text(
            f"🎯 <b>Дартс</b>: <code>/darts ставка</code>\n"
            f"Точно в яблочко — ×{casino.DARTS_BULLSEYE_MULT}!\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED." + (f"\n⚠️ {extra}" if isinstance(extra, str) else ""),
            parse_mode="HTML")
        return
    if not storage.spend_bed(uid, bet, reason="darts"):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    _quest_bump(storage, uid, "play")
    await _jackpot_roll(context, message.chat_id, storage, uid, bet)
    dice = await context.bot.send_dice(chat_id=message.chat_id, emoji="🎯")
    await asyncio.sleep(2)
    if dice.dice.value == 6:
        prize = bet * casino.DARTS_BULLSEYE_MULT
        new_bal = storage.add_bed(uid, prize, reason="darts_win")
        await message.reply_text(
            f"🎯 В яблочко! ×{casino.DARTS_BULLSEYE_MULT} = <b>+{prize} BED</b>\n"
            f"💰 Баланс: {new_bal} BED", parse_mode="HTML")
    else:
        await message.reply_text(
            f"🎯 Мимо центра, −{bet} BED.\n💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


async def _play_roulette(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    bet, extra = _parse_bet(message, storage)
    if bet is None or not extra:
        await message.reply_text(
            "🔴⚫️ <b>Рулетка</b>: <code>/roulette ставка тип</code>\n"
            "Тип: <code>red</code>/<code>black</code> (×2), <code>even</code>/<code>odd</code> (×2), "
            "число <code>0-36</code> (×36).\n"
            f"Пример: <code>/roulette 10 red</code>\n💰 Баланс: {storage.get_bed(uid)} BED."
            + (f"\n⚠️ {extra}" if isinstance(extra, str) else ""),
            parse_mode="HTML")
        return
    bet_type = extra[0].lower()
    valid = bet_type in ("red", "black", "even", "odd") or (bet_type.isdigit() and 0 <= int(bet_type) <= 36)
    if not valid:
        await message.reply_text("Тип ставки: red/black/even/odd или число 0-36.")
        return
    if not storage.spend_bed(uid, bet, reason="roulette"):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    _quest_bump(storage, uid, "play")
    await _jackpot_roll(context, message.chat_id, storage, uid, bet)
    n = casino.roulette_spin()
    color = casino.roulette_color(n)
    emoji = {"red": "🔴", "black": "⚫️", "green": "🟢"}[color]
    ret = casino.roulette_payout(bet_type, n)
    if ret:
        prize = bet * ret
        new_bal = storage.add_bed(uid, prize, reason="roulette_win")
        await message.reply_text(
            f"🎡 Выпало: {emoji} <b>{n}</b>\n🎉 Выигрыш ×{ret} = <b>+{prize} BED</b>\n"
            f"💰 Баланс: {new_bal} BED", parse_mode="HTML")
    else:
        await message.reply_text(
            f"🎡 Выпало: {emoji} <b>{n}</b>\n😔 Мимо, −{bet} BED.\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


async def _play_crash(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    bet, extra = _parse_bet(message, storage)
    target = None
    if extra and not isinstance(extra, str):
        try:
            target = float(extra[0].replace(",", "."))
        except (ValueError, IndexError):
            target = None
    if bet is None or target is None or target < 1.01:
        await message.reply_text(
            "📈 <b>Crash</b>: <code>/crash ставка множитель</code>\n"
            "Задай авто-забор (≥1.01). Ракета взлетает — если краш ≥ твоего "
            "множителя, забираешь ставку × множитель.\n"
            f"Пример: <code>/crash 10 2</code> (×2)\n💰 Баланс: {storage.get_bed(uid)} BED."
            + (f"\n⚠️ {extra}" if isinstance(extra, str) else ""),
            parse_mode="HTML")
        return
    target = round(min(target, 100.0), 2)
    if not storage.spend_bed(uid, bet, reason="crash"):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    _quest_bump(storage, uid, "play")
    await _jackpot_roll(context, message.chat_id, storage, uid, bet)
    crash = casino.roll_crash()
    if crash >= target:
        prize = int(bet * target)
        new_bal = storage.add_bed(uid, prize, reason="crash_win")
        await message.reply_text(
            f"🚀 Ракета взлетела до <b>×{crash:.2f}</b>!\n"
            f"✅ Забрал на ×{target:g} = <b>+{prize} BED</b>\n💰 Баланс: {new_bal} BED",
            parse_mode="HTML")
    else:
        await message.reply_text(
            f"💥 Краш на <b>×{crash:.2f}</b> (не дожил до ×{target:g}).\n"
            f"😔 −{bet} BED. Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")


# --- 💣 Mines --------------------------------------------------------------

def _mines_view(state, reveal_all=False, dead=False):
    picks = len(state["revealed"])
    mult = casino.mines_multiplier(picks, state["bombs"])
    cash = casino.mines_prize(state["bet"], picks, state["bombs"])
    rows = []
    for r in range(5):
        row = []
        for cc in range(5):
            idx = r * 5 + cc
            if idx in state["revealed"]:
                row.append(InlineKeyboardButton("💎", callback_data="mine:x"))
            elif (reveal_all or dead) and idx in state["positions"]:
                row.append(InlineKeyboardButton("💣", callback_data="mine:x"))
            elif reveal_all:
                row.append(InlineKeyboardButton("💎", callback_data="mine:x"))
            else:
                row.append(InlineKeyboardButton("▪️", callback_data=f"mine:{idx}"))
        rows.append(row)
    if not reveal_all and not dead and picks > 0:
        rows.append([InlineKeyboardButton(f"💰 Забрать ×{mult:.2f} = {cash} BED", callback_data="mine:cash")])
    text = (f"💣 <b>Минёр</b> · ставка {state['bet']} BED · бомб {state['bombs']}\n"
            f"Открыто: {picks} · множитель ×{mult:.2f}"
            + (f" · заберёшь {cash} BED" if picks > 0 else "\nОткрывай клетки, обходи бомбы!"))
    return text, InlineKeyboardMarkup(rows)


async def _start_mines(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    if len(parts) < 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
        await message.reply_text(
            f"💣 <b>Минёр</b>: <code>/mines ставка [бомб]</code>\n"
            f"Открывай клетки — множитель растёт. Забери до бомбы! (бомб 1–24, по умолч. 3)\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED.", parse_mode="HTML")
        return
    bet = int(parts[1])
    mines_max = min(config.CASINO_MAX_BET, casino.MINES_MAX_BET)
    if bet < config.CASINO_MIN_BET or bet > mines_max:
        await message.reply_text(f"Ставка от {config.CASINO_MIN_BET} до {mines_max} BED.")
        return
    bombs = 3
    if len(parts) >= 3 and parts[2].isdigit():
        bombs = max(1, min(24, int(parts[2])))
    casino_state = context.bot_data.setdefault("casino", {})
    if uid in casino_state:
        await message.reply_text("Сначала заверши текущую игру (или /cancel).")
        return
    if not storage.spend_bed(uid, bet, reason="mines"):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    _quest_bump(storage, uid, "play")
    await _jackpot_roll(context, message.chat_id, storage, uid, bet)
    state = {"game": "mines", "bet": bet, "bombs": bombs,
             "positions": casino.mines_new(bombs), "revealed": set()}
    casino_state[uid] = state
    text, kb = _mines_view(state)
    await message.reply_text(text, parse_mode="HTML", reply_markup=kb)


async def _mines_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    op = query.data.split(":", 1)[1]
    if op == "x":
        await query.answer()
        return
    state = context.bot_data.setdefault("casino", {}).get(uid)
    if not state or state.get("game") != "mines":
        await query.answer("Игра не найдена.", show_alert=True)
        try:
            await query.edit_message_reply_markup(reply_markup=None)
        except Exception:
            pass
        return
    if op == "cash":
        picks = len(state["revealed"])
        if picks == 0:
            await query.answer("Открой хотя бы одну клетку.")
            return
        mult = casino.mines_multiplier(picks, state["bombs"])
        prize = casino.mines_prize(state["bet"], picks, state["bombs"])
        new_bal = storage.add_bed(uid, prize, reason="mines_win")
        context.bot_data["casino"].pop(uid, None)
        await query.answer("💰 Забрал!")
        _, kb = _mines_view(state, reveal_all=True)
        try:
            await query.edit_message_text(
                f"💣 Минёр — забрал ×{mult:.2f} = <b>+{prize} BED</b>!\n💰 Баланс: {new_bal} BED",
                parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    idx = int(op)
    if idx in state["revealed"]:
        await query.answer()
        return
    if idx in state["positions"]:
        context.bot_data["casino"].pop(uid, None)
        await query.answer("💥 БУМ!", show_alert=True)
        _, kb = _mines_view(state, dead=True)
        try:
            await query.edit_message_text(
                f"💥 Бомба! Ставка {state['bet']} BED сгорела.\n💰 Баланс: {storage.get_bed(uid)} BED",
                parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    state["revealed"].add(idx)
    await query.answer("💎")
    if len(state["revealed"]) >= 25 - state["bombs"]:
        picks_all = len(state["revealed"])
        mult = casino.mines_multiplier(picks_all, state["bombs"])
        prize = casino.mines_prize(state["bet"], picks_all, state["bombs"])
        new_bal = storage.add_bed(uid, prize, reason="mines_win")
        context.bot_data["casino"].pop(uid, None)
        _, kb = _mines_view(state, reveal_all=True)
        try:
            await query.edit_message_text(
                f"🏆 Все клетки чисты! ×{mult:.2f} = <b>+{prize} BED</b>!\n💰 Баланс: {new_bal} BED",
                parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    text, kb = _mines_view(state)
    try:
        await query.edit_message_text(text, parse_mode="HTML", reply_markup=kb)
    except Exception:
        pass


# --- 🃏 Blackjack ----------------------------------------------------------

def _bj_cards(cards):
    return " ".join(str(c) for c in cards)


def _bj_view(state, reveal_dealer=False):
    p = state["player"]
    d = state["dealer"]
    pt = casino.bj_total(p)
    if reveal_dealer:
        dealer_line = f"🃏 Дилер: {_bj_cards(d)} = {casino.bj_total(d)}"
    else:
        dealer_line = f"🃏 Дилер: {d[0]} + ❓"
    text = (f"🃏 <b>Блэкджек</b> · ставка {state['bet']} BED\n\n"
            f"{dealer_line}\n👤 Ты: {_bj_cards(p)} = <b>{pt}</b>")
    kb = InlineKeyboardMarkup([[
        InlineKeyboardButton("🃏 Ещё", callback_data="bj:hit"),
        InlineKeyboardButton("✋ Хватит", callback_data="bj:stand"),
    ]])
    return text, kb


async def _start_blackjack(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    if len(parts) < 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
        await message.reply_text(
            f"🃏 <b>Блэкджек (21)</b>: <code>/bj ставка</code>\n"
            f"Набери больше дилера, но не больше 21. Блэкджек платит ×2.5!\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED.", parse_mode="HTML")
        return
    bet = int(parts[1])
    if bet < config.CASINO_MIN_BET or bet > config.CASINO_MAX_BET:
        await message.reply_text(f"Ставка от {config.CASINO_MIN_BET} до {config.CASINO_MAX_BET} BED.")
        return
    casino_state = context.bot_data.setdefault("casino", {})
    if uid in casino_state:
        await message.reply_text("Сначала заверши текущую игру (или /cancel).")
        return
    if not storage.spend_bed(uid, bet, reason="blackjack"):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    _quest_bump(storage, uid, "play")
    await _jackpot_roll(context, message.chat_id, storage, uid, bet)
    state = {"game": "bj", "bet": bet,
             "player": [casino.bj_draw(), casino.bj_draw()],
             "dealer": [casino.bj_draw(), casino.bj_draw()]}
    casino_state[uid] = state
    # Natural blackjack check.
    if casino.bj_total(state["player"]) == 21:
        await _bj_finish(None, context, storage, uid, message=message)
        return
    text, kb = _bj_view(state)
    await message.reply_text(text, parse_mode="HTML", reply_markup=kb)


async def _bj_finish(query, context, storage: Storage, uid: int, message=None) -> None:
    state = context.bot_data.setdefault("casino", {}).get(uid)
    if not state:
        return
    casino.bj_dealer_play(state["dealer"])
    pt = casino.bj_total(state["player"])
    dt = casino.bj_total(state["dealer"])
    bet = state["bet"]
    natural = pt == 21 and len(state["player"]) == 2
    if pt > 21:
        result, prize = "💥 Перебор! Проигрыш.", 0
    elif natural and dt != 21:
        result, prize = "🃏 БЛЭКДЖЕК! ×2.5", int(bet * 2.5)
    elif dt > 21 or pt > dt:
        result, prize = "🎉 Победа! ×2", bet * 2
    elif pt == dt:
        result, prize = "🤝 Ничья — ставка возвращена.", bet
    else:
        result, prize = "😔 Дилер выиграл.", 0
    if prize:
        storage.add_bed(uid, prize, reason="blackjack_win")
    context.bot_data["casino"].pop(uid, None)
    _, _ = _bj_view(state, reveal_dealer=True)
    body = (f"🃏 <b>Блэкджек</b>\n\n"
            f"🃏 Дилер: {_bj_cards(state['dealer'])} = {dt}\n"
            f"👤 Ты: {_bj_cards(state['player'])} = {pt}\n\n"
            f"{result}\n💰 Баланс: {storage.get_bed(uid)} BED")
    if query is not None:
        try:
            await query.edit_message_text(body, parse_mode="HTML")
        except Exception:
            pass
    elif message is not None:
        await message.reply_text(body, parse_mode="HTML")


async def _bj_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    state = context.bot_data.setdefault("casino", {}).get(uid)
    if not state or state.get("game") != "bj":
        await query.answer("Игра не найдена.", show_alert=True)
        try:
            await query.edit_message_reply_markup(reply_markup=None)
        except Exception:
            pass
        return
    op = query.data.split(":", 1)[1]
    if op == "hit":
        state["player"].append(casino.bj_draw())
        await query.answer()
        if casino.bj_total(state["player"]) >= 21:
            await _bj_finish(query, context, storage, uid)
            return
        text, kb = _bj_view(state)
        try:
            await query.edit_message_text(text, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
    else:  # stand
        await query.answer()
        await _bj_finish(query, context, storage, uid)


# --- 🎟 Lottery ------------------------------------------------------------

async def _lottery_cmd(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    price = config.LOTTERY_TICKET_PRICE
    if len(parts) >= 3 and parts[1].lower() in ("buy", "купить") and parts[2].isdigit():
        n = int(parts[2])
        if n <= 0:
            await message.reply_text("Сколько билетов купить? Напр.: /lottery buy 3")
            return
        cost = n * price
        if not storage.spend_bed(uid, cost, reason="lottery"):
            await message.reply_text(f"❌ Нужно {cost} BED, у тебя {storage.get_bed(uid)}.")
            return
        storage.lottery_buy(uid, n)
        await message.reply_text(
            f"🎟 Куплено билетов: {n} за {cost} BED.\n"
            f"Всего твоих билетов в раунде: {storage.lottery_my_tickets(uid)}.\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED. Удачи в розыгрыше!")
        return
    await message.reply_text(_lottery_status_text(storage, uid), parse_mode="HTML")


def _lottery_status_text(storage: Storage, uid: int) -> str:
    price = config.LOTTERY_TICKET_PRICE
    total = storage.lottery_pool_tickets()
    pool = total * price
    prize = pool - pool * config.LOTTERY_RAKE_PERCENT // 100
    mine = storage.lottery_my_tickets(uid)
    chance = f"{mine / total * 100:.1f}%" if total else "—"
    now = time.gmtime()
    secs = ((config.LOTTERY_DRAW_HOUR_UTC - now.tm_hour) % 24) * 3600 - now.tm_min * 60
    if secs <= 0:
        secs += 24 * 3600
    return (
        f"🎟 <b>Лотерея</b> (раунд #{storage.lottery_round()})\n\n"
        f"🏆 Банк: <b>{prize} BED</b> ({total} билетов)\n"
        f"🎫 Твоих билетов: {mine} · шанс победы: {chance}\n"
        f"💵 Цена билета: {price} BED\n"
        f"⏳ Розыгрыш примерно через {secs // 3600} ч {secs % 3600 // 60} мин\n\n"
        f"Купить: <code>/lottery buy N</code>")


# --- 🆔 Player IDs ----------------------------------------------------------

def _id_limit(storage: Storage, uid: int) -> int:
    if storage.is_test_account(uid):
        return 10 ** 9  # test accounts: unlimited ID slots
    if storage.is_ultra(uid):
        base = config.ID_HOLD_ULTRA
    elif storage.is_premium(uid):
        base = config.ID_HOLD_PREMIUM
    else:
        base = config.ID_HOLD_FREE
    return base + storage.id_slot_bonus(uid)


def _cb(text: str, data: str, style: str = None) -> InlineKeyboardButton:
    """Inline button with an optional color style (primary/success/danger/…),
    matching the admin panel's convention."""
    return InlineKeyboardButton(text, callback_data=data, api_kwargs=({"style": style} if style else None))


def _make_qr(text: str):
    """Return a BytesIO PNG QR for `text`, or None if the qrcode lib is absent."""
    try:
        import qrcode
        buf = io.BytesIO()
        img = qrcode.make(text)
        img.save(buf, format="PNG")
        buf.seek(0)
        buf.name = "qr.png"
        return buf
    except Exception:
        return None


def _reply_target(message):
    r = getattr(message, "reply_to_message", None)
    if r and r.from_user and not r.from_user.is_bot:
        return r.from_user.id
    return None


def _parse_delay(s: str):
    m = re.fullmatch(r"(\d+)([smhdсмчд]?)", (s or "").strip().lower())
    if not m:
        return None
    n = int(m.group(1))
    unit = {"s": 1, "с": 1, "m": 60, "м": 60, "h": 3600, "ч": 3600, "d": 86400, "д": 86400,
            "": 60}[m.group(2)]
    v = n * unit
    return v if 1 <= v <= 30 * 86400 else None


_SCAM_PATTERNS = [
    (r"сид[- ]?фраз|seed\s*phrase|мнемоник|mnemonic", 45, "просят сид-фразу"),
    (r"приватн\w* ключ|private key|секретн\w* ключ", 45, "просят приватный ключ"),
    (r"код из смс|одноразов\w* код|otp|код подтвержд", 35, "просят код подтверждения"),
    (r"верификац\w* кошель|подтверд\w* кошель|синхрониз\w* кошель", 30, "«верификация кошелька»"),
    (r"удво|x2|умнож\w* ваши|верну вдвое|double your", 30, "схема удвоения"),
    (r"аирдроп|airdrop|раздача|бесплатн\w* крипт", 20, "«бесплатная раздача»"),
    (r"срочно|немедленно|только сегодня|последний шанс", 15, "давление срочностью"),
    (r"перевед\w* \d|пополни\w* счёт|отправь \d+.*(usdt|ton|btc|руб)", 20, "просят перевод"),
    (r"t\.me/\+|bit\.ly|goo\.gl|tinyurl|clck\.ru", 15, "подозрительная ссылка"),
    (r"менеджер поддержк|тех.?поддержк.*напиш|support.*dm", 15, "фейк-поддержка"),
]


def _scam_score(text: str):
    t = (text or "").lower()
    risk, flags = 0, []
    for pat, w, label in _SCAM_PATTERNS:
        if re.search(pat, t):
            risk += w
            flags.append(label)
    return min(100, risk), flags


def _cooldown_left(storage: Storage, uid: int, action: str, period: int) -> int:
    v = storage.get_setting(f"cd:{action}:{uid}")
    if v and v.isdigit():
        left = period - (int(time.time()) - int(v))
        return max(0, left)
    return 0


def _cooldown_arm(storage: Storage, uid: int, action: str) -> None:
    storage.set_setting(f"cd:{action}:{uid}", str(int(time.time())))


def _gxp_level(xp: int) -> int:
    lvl = 1
    while xp >= lvl * lvl * 100:
        lvl += 1
    return lvl


def _clan_level(xp: int) -> int:
    return 1 + xp // config.CLAN_LEVEL_STEP


def _farm_get(storage: Storage, uid: int):
    v = storage.get_setting(f"farm:{uid}") or "0:0"
    try:
        lvl, ts = v.split(":")
        return int(lvl), int(ts)
    except Exception:
        return 0, 0


def _farm_set(storage: Storage, uid: int, lvl: int, ts: int) -> None:
    storage.set_setting(f"farm:{uid}", f"{lvl}:{ts}")


def _farm_accrued(lvl: int, ts: int) -> int:
    if lvl <= 0 or ts <= 0:
        return 0
    hours = min(config.FARM_CAP_HOURS, (int(time.time()) - ts) / 3600.0)
    return int(lvl * config.FARM_YIELD * hours)


def _couple_level(love: int) -> int:
    return 1 + max(0, love) // config.LOVE_LEVEL_STEP


def _ring_info(level: int):
    for lv, name, emoji, cost, love_mult, work_bonus in config.RINGS:
        if lv == level:
            return {"level": lv, "name": name, "emoji": emoji, "cost": cost,
                    "love_mult": love_mult, "work_bonus": work_bonus}
    return None


def _work_multiplier(storage: Storage, uid: int) -> float:
    mult = 1.0
    c = storage.clan_of(uid)
    if c:
        mult += _clan_level(c["xp"]) * config.CLAN_WORK_BONUS
    cp = storage.couple_of(uid)
    if cp:
        mult += config.MARRY_WORK_BONUS + _couple_level(cp["love"]) * config.MARRY_WORK_PER_LEVEL
        ring = _ring_info(cp["ring"])
        if ring:
            mult += ring["work_bonus"]
    return mult


def _couple_farm_mult(storage: Storage, uid: int) -> float:
    cp = storage.couple_of(uid)
    if not cp:
        return 1.0
    return 1.0 + _couple_level(cp["love"]) * config.MARRY_FARM_PER_LEVEL


def _do_work(storage: Storage, uid: int) -> str:
    left = _cooldown_left(storage, uid, "work", config.WORK_CD)
    if left:
        return f"😮‍💨 Ты уже поработал. Отдых ещё {_fmt_left(left)}."
    import random as _r
    earn = int(_r.randint(config.WORK_MIN, config.WORK_MAX) * _work_multiplier(storage, uid))
    storage.add_coins(uid, earn)
    storage.add_gxp(uid, 10)
    c = storage.clan_of(uid)
    if c:
        storage.clan_add_xp(c["id"], max(1, earn // 10), storage.current_week())
    _cooldown_arm(storage, uid, "work")
    _aura_event(storage, uid, 1)
    job = _r.choice(["развозил заказы", "чинил краны", "писал код", "выгуливал собак",
                     "торговал на рынке", "стримил", "таксовал"])
    return f"💼 Ты {job} и заработал +{earn} монет! 🪙 Баланс: {storage.get_coins(uid)}"


def _do_crime(storage: Storage, uid: int) -> str:
    left = _cooldown_left(storage, uid, "crime", config.CRIME_CD)
    if left:
        return f"🚔 Слишком горячо. Заляг на дно ещё {_fmt_left(left)}."
    import random as _r
    _cooldown_arm(storage, uid, "crime")
    if _r.random() < config.CRIME_FAIL:
        fine = _r.randint(config.CRIME_FINE_MIN, config.CRIME_FINE_MAX)
        lost = min(fine, storage.get_coins(uid))
        if lost:
            storage.spend_coins(uid, lost)
        _aura_event(storage, uid, -3)
        return f"🚨 Тебя поймали! Штраф −{lost} монет. 🪙 Баланс: {storage.get_coins(uid)}"
    earn = int(_r.randint(config.CRIME_MIN, config.CRIME_MAX) * _work_multiplier(storage, uid))
    storage.add_coins(uid, earn)
    storage.add_gxp(uid, 20)
    _aura_event(storage, uid, 2)
    crime = _r.choice(["обнёс ларёк", "угнал самокат", "провернул схему", "взломал автомат"])
    return f"🕶 Ты {crime}: +{earn} монет! 🪙 Баланс: {storage.get_coins(uid)}"


def _do_farm_collect(storage: Storage, uid: int) -> str:
    lvl, ts = _farm_get(storage, uid)
    got = int(_farm_accrued(lvl, ts) * _couple_farm_mult(storage, uid))
    if got <= 0:
        return "🌾 Пока нечего собирать."
    storage.add_coins(uid, got)
    _farm_set(storage, uid, lvl, int(time.time()))
    return f"🌾 Собрано +{got} монет! 🪙 Баланс: {storage.get_coins(uid)}"


def _do_farm_buy(storage: Storage, uid: int) -> str:
    lvl, ts = _farm_get(storage, uid)
    if lvl >= config.FARM_MAX_LEVEL:
        return f"🌾 Ферма уже максимального уровня ({config.FARM_MAX_LEVEL})."
    cost = config.FARM_COST * (lvl + 1)
    if not storage.spend_coins(uid, cost):
        return f"Не хватает монет (нужно {cost})."
    pend = _farm_accrued(lvl, ts)
    if pend:
        storage.add_coins(uid, pend)
    _farm_set(storage, uid, lvl + 1, int(time.time()))
    return f"🌾 Ферма улучшена до ур.{lvl+1}! Доход {(lvl+1)*config.FARM_YIELD}/час." + (
        f" (+{pend} по пути)" if pend else "")


def _do_buycoins(storage: Storage, uid: int, bed: int) -> str:
    if bed <= 0:
        return f"💱 Курс: 1 BED = {config.COINS_PER_BED} монет. Сколько BED обменять?"
    if not storage.spend_bed(uid, bed, reason="buy_coins"):
        return f"❌ Не хватает BED (у тебя {storage.get_bed(uid)})."
    coins = bed * config.COINS_PER_BED
    storage.add_coins(uid, coins)
    return (f"💱 Обменял {bed} BED → +{coins} монет!\n"
            f"🪙 Монеты: {storage.get_coins(uid)} · 💎 BED: {storage.get_bed(uid)}")


def _do_flip(storage: Storage, uid: int, bet: int) -> str:
    if bet <= 0 or bet > config.COIN_BET_MAX:
        return f"🪙 Ставка 1..{config.COIN_BET_MAX} монет."
    if not storage.spend_coins(uid, bet):
        return f"Не хватает монет (у тебя {storage.get_coins(uid)})."
    import random as _r
    if _r.random() < 0.5:
        win = int(bet * 2 * (1 - config.FLIP_EDGE))
        storage.add_coins(uid, win)
        return f"🪙 ОРЁЛ — выигрыш +{win - bet} чистыми! 🪙 {storage.get_coins(uid)}"
    return f"🪙 РЕШКА — мимо, −{bet}. 🪙 {storage.get_coins(uid)}"


def _do_rps(storage: Storage, uid: int, choice: str, bet: int) -> str:
    if bet <= 0 or bet > config.COIN_BET_MAX:
        return f"✊ Ставка 1..{config.COIN_BET_MAX} монет."
    if not storage.spend_coins(uid, bet):
        return f"Не хватает монет (у тебя {storage.get_coins(uid)})."
    import random as _r
    bot_move = _r.choice(["камень", "ножницы", "бумага"])
    beats = {"камень": "ножницы", "ножницы": "бумага", "бумага": "камень"}
    emo = {"камень": "✊", "ножницы": "✌️", "бумага": "✋"}
    if bot_move == choice:
        storage.add_coins(uid, bet)
        res = "ничья — ставка возвращена"
    elif beats[choice] == bot_move:
        win = int(bet * 2 * (1 - config.RPS_EDGE))
        storage.add_coins(uid, win)
        res = f"ты выиграл +{win - bet}!"
    else:
        res = f"проигрыш −{bet}"
    return f"{emo[choice]} vs {emo[bot_move]} — {res}. 🪙 {storage.get_coins(uid)}"


_ROLE_RU = {"leader": "👑 вождь", "officer": "🎖 офицер", "member": "боец"}


def _clan_text(storage: Storage, uid: int) -> str:
    c = storage.clan_of(uid)
    if not c:
        return ("🏰 <b>Кланы</b> — серьёзная гильдия на реальном 💎 BED.\n\n"
                "Ты не в клане.\n"
                f"Создать: <code>/clan create Название</code> ({config.CLAN_CREATE_BED} BED)\n"
                "Вступить: <code>/clan join Название</code> · список: <code>/clan list</code>")
    lvl = _clan_level(c["xp"])
    members = storage.clan_member_count(c["id"])
    cap = storage.clan_cap(c["id"])
    wk = storage.current_week()
    pts = storage.clan_war_points(c["id"], wk)
    treasury = storage.clan_treasury(c["id"])
    staked = storage.clan_war_staked(c["id"], wk)
    lines = [f"{c['emblem']} <b>{html.escape(c['name'])}</b>" + (f" [{html.escape(c['tag'])}]" if c['tag'] else ""),
             (f"<i>{html.escape(c['motd'])}</i>" if c.get("motd") else ""),
             f"💎 Казна: <b>{treasury} BED</b> · 🏗 уровень клана {c['level']} · 🏅 престиж {lvl} (XP {c['xp']})",
             f"👥 {members}/{cap} · {'🔓 открытый' if c['open'] else '🔒 по заявкам'} · "
             f"⚔️ очки войны: {pts}, ставка: {staked} BED",
             f"🎖 Твоя роль: {_ROLE_RU.get(c['role'], c['role'])} · твой вклад: {c['contributed']} BED",
             f"💪 Бонус к /work: +{int(lvl*config.CLAN_WORK_BONUS*100)}%",
             "\n💎 <code>/clan deposit N</code> — вложить BED в казну (растит престиж и очки)",
             "👥 <code>/clan members</code> · 📨 <code>/clan requests</code> · 🚪 <code>/clan leave</code>"]
    if c["role"] in ("leader", "officer"):
        lines.append("🎖 Офицер: <code>/clan kick @ник</code> · <code>/clan accept @ник</code> / "
                     "<code>/clan deny @ник</code>")
    if c["role"] == "leader":
        lines.append("👑 Вождь: <code>/clan withdraw N</code> · <code>/clan upgrade</code> · "
                     "<code>/clan warstake N</code> · <code>/clan promote @ник</code> / "
                     "<code>/clan demote @ник</code> · <code>/clan open</code>/<code>/clan close</code> · "
                     "<code>/clan motd текст</code> · <code>/clan rename</code>/<code>tag</code>/<code>emblem</code> · "
                     "<code>/clan disband</code>")
    lines.append("\n⚔️ Клан-война: кланы ставят BED в общий котёл, победитель недели забирает весь пул "
                 "(делёж между бойцами по вкладу).")
    return "\n".join(x for x in lines if x)


async def _clan_command(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split(maxsplit=2)
    sub = parts[1].lower() if len(parts) >= 2 else ""
    arg = parts[2].strip() if len(parts) >= 3 else ""

    if sub in ("", "info", "инфо"):
        await message.reply_text(_clan_text(storage, uid), parse_mode="HTML")
        return
    if sub in ("create", "создать"):
        name = arg.strip()[:24]
        if not name:
            await message.reply_text("🏰 <code>/clan create Название</code>", parse_mode="HTML")
            return
        cid, err = storage.create_clan(uid, name, "", "🏰", config.CLAN_CREATE_BED)
        if cid:
            await message.reply_text(f"🏰 Клан «{html.escape(name)}» основан! (−{config.CLAN_CREATE_BED} 💎 BED в казну)\n"
                                     "Настрой: /clan emblem 🔥 · /clan tag ABC · /clan motd текст · зови людей: /clan info",
                                     parse_mode="HTML")
        else:
            await message.reply_text({"inclan": "Ты уже в клане.", "name": "Имя занято.",
                                      "funds": f"Нужно {config.CLAN_CREATE_BED} BED."}.get(err, "Не вышло."))
        return
    if sub in ("join", "вступить"):
        cid = int(arg) if arg.isdigit() else storage.clan_by_name(arg)
        if not cid:
            await message.reply_text("Клан не найден. Список: /clan list")
            return
        ok, err = storage.join_clan(uid, cid)
        if ok:
            c = storage.clan_get(cid)
            await message.reply_text(f"✅ Ты вступил в {c['emblem']} {html.escape(c['name'])}!")
        elif err == "requested":
            c = storage.clan_get(cid)
            await message.reply_text(f"📨 Заявка в {c['emblem']} {html.escape(c['name'])} отправлена — ждём одобрения офицера.")
            for m in storage.clan_members(cid):
                if m["role"] in ("leader", "officer"):
                    try:
                        sn, su = _display_name(message)
                        await context.bot.send_message(m["user_id"], f"📨 Заявка в клан от {formatting.format_sender(sn, su)}. "
                                                        f"Одобрить: /clan accept {su and ('@'+su) or uid}")
                    except Exception:
                        pass
        else:
            await message.reply_text({"inclan": "Ты уже в клане (сначала /clan leave).",
                                      "full": "В клане нет мест.", "gone": "Клан исчез."}.get(err, "Не вышло."))
        return
    if sub in ("list", "список"):
        cl = storage.list_clans(15)
        if not cl:
            await message.reply_text("Кланов пока нет — создай первым: /clan create Имя")
            return
        body = "\n".join(f"{c['emblem']} <b>{html.escape(c['name'])}</b> — престиж {_clan_level(c['xp'])}, "
                         f"👥{c['members']} · вступить: <code>/clan join {c['id']}</code>" for c in cl)
        await message.reply_text("🏰 <b>Кланы</b>\n" + body, parse_mode="HTML")
        return
    if sub in ("members", "состав"):
        c = storage.clan_of(uid)
        if not c:
            await message.reply_text("Ты не в клане.")
            return
        rows = storage.clan_members(c["id"])
        lines = [f"{c['emblem']} <b>{html.escape(c['name'])}</b> — состав ({len(rows)}):"]
        for m in rows[:40]:
            nm, un = storage.user_display(m["user_id"])
            who = ("@" + un) if un else (nm or str(m["user_id"]))
            tag = {"leader": "👑", "officer": "🎖", "member": "•"}.get(m["role"], "•")
            lines.append(f"{tag} {html.escape(str(who))} — вклад {m['contributed']} BED")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return
    if sub in ("requests", "заявки"):
        c = storage.clan_of(uid)
        if not c or c["role"] not in ("leader", "officer"):
            await message.reply_text("Только вождь/офицер видит заявки.")
            return
        reqs = storage.clan_requests(c["id"])
        if not reqs:
            await message.reply_text("📨 Заявок нет.")
            return
        lines = ["📨 <b>Заявки</b> (одобрить: /clan accept @ник · отклонить: /clan deny @ник):"]
        for r in reqs[:30]:
            nm, un = storage.user_display(r["user_id"])
            lines.append(f"• {('@'+un) if un else (nm or r['user_id'])}")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return
    if sub in ("accept", "deny", "принять", "отклонить"):
        target = _resolve_person(storage, arg.split()[0]) if arg else None
        if not target:
            await message.reply_text("<code>/clan accept @ник</code> / <code>/clan deny @ник</code>", parse_mode="HTML")
            return
        approve = sub in ("accept", "принять")
        ok, res = storage.clan_request_resolve(uid, target, approve)
        if ok:
            await message.reply_text("✅ Заявка одобрена." if res == "approved" else "❌ Заявка отклонена.")
            if res == "approved":
                try:
                    await context.bot.send_message(target, "✅ Твою заявку в клан одобрили! /clan info")
                except Exception:
                    pass
        else:
            await message.reply_text({"notleader": "Только вождь/офицер.", "norequest": "Нет такой заявки.",
                                      "full": "Нет мест.", "inclan": "Он уже в клане."}.get(res, "Не вышло."))
        return
    if sub in ("promote", "demote", "повысить", "понизить"):
        target = _resolve_person(storage, arg.split()[0]) if arg else None
        if not target:
            await message.reply_text("<code>/clan promote @ник</code> / <code>/clan demote @ник</code>", parse_mode="HTML")
            return
        role = "officer" if sub in ("promote", "повысить") else "member"
        ok, err = storage.clan_set_role(uid, target, role)
        await message.reply_text((f"🎖 Назначен офицером." if role == "officer" else "Понижен до бойца.") if ok else
                                 {"notleader": "Только вождь.", "notmember": "Он не в твоём клане."}.get(err, "Не вышло."))
        return
    if sub in ("leave", "выйти"):
        ok, err = storage.leave_clan(uid)
        await message.reply_text("🚪 Ты покинул клан." if ok else
                                 {"leader": "Вождь не может выйти — передай/распусти: /clan disband",
                                  "noclan": "Ты не в клане."}.get(err, "Не вышло."))
        return
    if sub in ("disband", "распустить"):
        ok, refund = storage.disband_clan(uid)
        if ok:
            await message.reply_text(f"💥 Клан распущен." + (f" Казна {refund} BED возвращена тебе." if refund else ""))
        else:
            await message.reply_text("Только вождь может распустить клан.")
        return
    if sub in ("kick", "кик", "выгнать"):
        target = _resolve_person(storage, arg.split()[0]) if arg else None
        if not target:
            await message.reply_text("👢 <code>/clan kick @ник</code>", parse_mode="HTML")
            return
        ok, err = storage.kick_member(uid, target)
        await message.reply_text("👢 Готово." if ok else
                                 {"notleader": "Только вождь/офицер.", "notmember": "Он не в твоём клане.",
                                  "self": "Себя нельзя.", "rank": "Нельзя выгнать этого по рангу."}.get(err, "Не вышло."))
        return
    if sub in ("open", "открыть"):
        ok = storage.clan_set_open(uid, True)
        await message.reply_text("🔓 Клан теперь открытый (вступают сразу)." if ok else "Только вождь.")
        return
    if sub in ("close", "закрыть"):
        ok = storage.clan_set_open(uid, False)
        await message.reply_text("🔒 Клан теперь по заявкам." if ok else "Только вождь.")
        return
    if sub in ("motd", "девиз"):
        ok, err = storage.rename_clan(uid, motd=arg[:150])
        await message.reply_text("📢 Девиз обновлён." if ok else "Только вождь.")
        return
    if sub in ("rename", "переименовать"):
        ok, err = storage.rename_clan(uid, name=arg[:24]) if arg else (False, "name")
        await message.reply_text("✏️ Переименован." if ok else
                                 {"notleader": "Только вождь.", "name": "Имя занято/пустое."}.get(err, "Не вышло."))
        return
    if sub in ("tag", "тег"):
        ok, err = storage.rename_clan(uid, tag=arg[:5])
        await message.reply_text("🏷 Тег обновлён." if ok else "Только вождь.")
        return
    if sub in ("emblem", "эмблема"):
        ok, err = storage.rename_clan(uid, emblem=arg[:4])
        await message.reply_text("🛡 Эмблема обновлена." if ok else "Только вождь.")
        return
    if sub in ("deposit", "вложить", "dep"):
        n = int(arg) if arg.isdigit() else 0
        if n <= 0:
            await message.reply_text("💎 <code>/clan deposit N</code> — вложить N BED в казну", parse_mode="HTML")
            return
        ok, res = storage.clan_deposit(uid, n, storage.current_week())
        if ok:
            storage.add_gxp(uid, n)
            _aura_event(storage, uid, min(n, 20))
            await message.reply_text(f"💎 Вложено {n} BED в казну клана! Престиж и очки войны растут.")
        else:
            await message.reply_text({"noclan": "Ты не в клане.", "funds": "Не хватает BED."}.get(res, "Не вышло."))
        return
    if sub in ("withdraw", "снять", "wd"):
        n = int(arg) if arg.isdigit() else 0
        ok, err = storage.clan_withdraw(uid, n) if n > 0 else (False, "x")
        await message.reply_text(f"💎 Снято {n} BED из казны." if ok else
                                 {"notleader": "Только вождь.", "funds": "В казне столько нет."}.get(err, "Не вышло."))
        return
    if sub in ("upgrade", "улучшить"):
        ok, res = storage.clan_upgrade(uid, config.CLAN_UPGRADE_COST_BED)
        if ok:
            await message.reply_text(f"🏗 Клан улучшен до уровня {res}! Вместимость выросла.")
        else:
            if isinstance(res, tuple):
                await message.reply_text(f"💎 Нужно {res[1]} BED в казне на апгрейд.")
            else:
                await message.reply_text("Только вождь.")
        return
    if sub in ("warstake", "ставка", "война"):
        n = int(arg) if arg.isdigit() else 0
        if n <= 0:
            await message.reply_text("⚔️ <code>/clan warstake N</code> — поставить N BED из казны в котёл войны недели",
                                     parse_mode="HTML")
            return
        ok, res = storage.clan_warstake(uid, n, storage.current_week())
        await message.reply_text(f"⚔️ Поставлено {n} BED! Ставка клана в войне: {res} BED. "
                                 "Победитель недели забирает весь общий котёл." if ok else
                                 {"notleader": "Только вождь.", "funds": "В казне столько нет."}.get(res, "Не вышло."))
        return
    await message.reply_text("🏰 Команды: create/join/list/members/requests/accept/deny/promote/demote/"
                             "deposit/withdraw/upgrade/warstake/open/close/motd/leave/kick/rename/tag/emblem/disband")


_AURA_RANKS = [
    (-10 ** 12, "🤡", "Клоун"),
    (-50, "💀", "Минус-аура"),
    (0, "😐", "Ноль ауры"),
    (50, "🙂", "Есть аура"),
    (200, "😎", "Респект"),
    (500, "🔥", "Ауровый"),
    (1000, "🗿", "Сигма"),
    (2500, "👑", "GigaChad"),
]


def _aura_rank(value: int):
    emo, name = _AURA_RANKS[0][1], _AURA_RANKS[0][2]
    for thr, e, n in _AURA_RANKS:
        if value >= thr:
            emo, name = e, n
    return emo, name


def _aura_event(storage: Storage, uid: int, n: int) -> None:
    """Auto-aura from deeds (never purchasable)."""
    try:
        if n:
            storage.add_aura(uid, n)
    except Exception:
        pass


def _aura_view(storage: Storage, uid: int):
    v = storage.get_aura(uid)
    emo, name = _aura_rank(v)
    day = int(time.time()) // 86400
    rolled = storage.get_setting(f"auraroll:{uid}") == str(day)
    board = storage.get_aura_board(uid)
    text = (f"🗿 <b>Аура</b>\n{emo} <b>{v}</b> — {name}\n\n"
            "Ауру <b>нельзя купить</b> — только заслужить делами и голосами.\n"
            "➕ поднять: <code>/aura @ник</code> · ➖ снизить: <code>/cringe @ник</code> (раз в сутки)\n"
            "⚔️ дуэль: <code>/auraduel @ник N</code>\n"
            f"🏆 В лидерборде: {'да' if board else 'нет'}")
    rows = [
        [_cb("🎲 Аура-чек дня" + (" ✅" if rolled else ""), "aura:roll",
             "primary" if rolled else "success")],
        [_cb("🏆 Лидерборд", "aura:board", "primary"),
         _cb(("🚫 Выйти из борда" if board else "✅ В лидерборд"),
             "aura:optout" if board else "aura:optin", "danger" if board else "success")],
        [_cb("🔄", "aura:home", "primary"), _cb("⬅️ Меню", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _aura_board_text(storage: Storage, uid: int) -> str:
    top = storage.aura_top(3, opted_in=True)
    if not top:
        return "🏆 <b>Аура-лидерборд</b>\nПока пусто — вступи в борд, чтобы попасть в топ!"
    medals = ["🥇", "🥈", "🥉"]
    lines = ["🏆 <b>Аура-лидерборд</b> (топ-3)"]
    for i, r in enumerate(top):
        nm, un = storage.user_display(r["user_id"])
        who = ("@" + un) if un else (nm or f"id{r['user_id']}")
        emo, name = _aura_rank(r["value"])
        me = " ← ты" if r["user_id"] == uid else ""
        lines.append(f"{medals[i]} {emo} <b>{html.escape(str(who))}</b> — {r['value']} ({name}){me}")
    return "\n".join(lines)


def _do_aura_roll(storage: Storage, uid: int) -> str:
    day = int(time.time()) // 86400
    if storage.get_setting(f"auraroll:{uid}") == str(day):
        return "🎲 Аура-чек уже был сегодня. Заходи завтра."
    import random as _r
    swing = _r.randint(config.AURA_DAILY_MIN, config.AURA_DAILY_MAX)
    storage.set_setting(f"auraroll:{uid}", str(day))
    newv = storage.add_aura(uid, swing)
    emo, name = _aura_rank(newv)
    if swing >= 25:
        msg = _r.choice(["ты сегодня в ударе 🔥", "аура зашкаливает 🗿", "все чувствуют твою мощь 😎"])
    elif swing >= 0:
        msg = _r.choice(["норм денёк 🙂", "аура капнула", "потихоньку растёшь"])
    elif swing > -15:
        msg = _r.choice(["чуток кринжанул 😬", "аура просела", "бывает"])
    else:
        msg = _r.choice(["жёсткий кринж сегодня 💀", "аура утекла 🤡", "соберись"])
    sign = "+" if swing >= 0 else ""
    return f"🎲 Аура-чек: {sign}{swing} — {msg}\n{emo} Аура: {newv} ({name})"


def _profile_text(storage: Storage, uid: int, name_disp: str) -> str:
    gxp = storage.get_gxp(uid)
    lvl = _gxp_level(gxp)
    coins = storage.get_coins(uid)
    bank = storage.get_bank(uid)
    bed = storage.get_bed(uid)
    rep = storage.get_rep(uid)
    c = storage.clan_of(uid)
    sp = storage.spouse_of(uid)
    ids = storage.ids_of(uid)
    best = max(ids, key=lambda p: idrarity.classify(p)["score"]) if ids else None
    av = storage.get_aura(uid)
    aemo, aname = _aura_rank(av)
    mb = _media_badge(storage, uid)
    ct = _custom_title(storage, uid)
    title_line = f"🏅 <i>«{html.escape(ct)}»</i>\n" if ct else ""
    lines = [f"👤 <b>{html.escape(name_disp)}</b>{mb}",
             *([title_line.rstrip("\n")] if title_line else []),
             f"🎚 Уровень <b>{lvl}</b> ({gxp} XP) · ⭐ реп: {rep} · {aemo} аура: <b>{av}</b> ({aname})",
             f"🪙 Монеты: {coins} (+ банк {bank}) · 💎 BED: {bed}"]
    if c:
        lines.append(f"🏰 Клан: {c['emblem']} {html.escape(c['name'])} (ур. {_clan_level(c['xp'])})")
    cp = storage.couple_of(uid)
    if cp:
        ring = _ring_info(cp["ring"])
        lines.append(f"💞 В браке {ring['emoji'] if ring else ''} · любовь {cp['love']} (ур. {_couple_level(cp['love'])})")
    if best:
        lines.append(f"🆔 Топ ID: {idrarity.badge(best)} <code>{best}</code> · всего ID: {len(ids)}")
    msl = _media_status_line(storage, uid)
    if msl:
        lines.append(f"🎬 {msl} · /media")
    burned = storage.burn_total(uid)
    if burned:
        br = _burn_rank(burned)
        lines.append(f"🔥 Сожжено BED: <b>{burned}</b>" + (f" · {br}" if br else ""))
    lines.append("\n🪙 /work /crime /rob · 🏦 /bank · 🌾 /farm · 🏰 /clan · 💞 /marry · 🎲 /flip /rps")
    return "\n".join(lines)


def _id_level(xp: int) -> int:
    """ID prestige level from accumulated XP."""
    lvl = 0
    while xp >= (lvl + 1) * (lvl + 1) * 20:
        lvl += 1
    return lvl


_PID_RE = re.compile(r"[a-z0-9]{1,12}")


def _norm_pid(tok: str):
    """Normalize a player-ID token: lowercased letters/digits, 1-12 chars.
    Returns the string, or None if invalid."""
    if not tok:
        return None
    t = tok.strip().lower()
    return t if _PID_RE.fullmatch(t) else None


def _resolve_person(storage: Storage, tok: str):
    """Resolve a person from a token: @username, an existing player-ID's owner,
    or a big raw telegram user_id (>ID_MAX). Returns a user_id or None."""
    if not tok:
        return None
    if tok.startswith("@"):
        return storage.find_user_by_username(tok)
    p = _norm_pid(tok)
    if p is not None and storage.id_owner(p) is not None:
        return storage.id_owner(p)
    if tok.isdigit() and int(tok) > config.ID_MAX_VALUE:
        return int(tok)
    return None


def _id_cool_chance(storage: Storage, uid: int) -> float:
    if storage.is_ultra(uid):
        base = config.ID_COOL_CHANCE_ULTRA
    elif storage.is_premium(uid):
        base = config.ID_COOL_CHANCE_PREMIUM
    else:
        base = config.ID_COOL_CHANCE_FREE
    # 🎬 Media rank sets a floor on the drop chance (a creator perk).
    mt = storage.media_tier(uid)
    if mt:
        base = max(base, config.MEDIA_TIERS[mt]["cool_chance"])
    return base


def _id_home_view(storage: Storage, uid: int):
    total = storage.count_ids(uid)
    limit = _id_limit(storage, uid)
    # Only pull the first slice for display — a whale/test account can hold
    # hundreds of thousands of IDs; never load them all just to draw the menu.
    shown = storage.ids_with_lock_page(uid, 0, 30)
    ids_str = ", ".join(
        f"{idrarity.badge(r['pid'])}<code>{r['pid']}</code>{'🔒' if r['locked'] else ''}"
        for r in shown) or "—"
    if total > len(shown):
        ids_str += f" …<i>и ещё {total - len(shown)}</i>"
    bonus = storage.id_slot_bonus(uid)
    bonus_str = f" (+{bonus} докуплено)" if bonus else ""
    # best ID by rarity — a little flex line. Scan only a bounded sample so a
    # huge collection never turns the menu into a CPU hog.
    scan = [r["pid"] for r in shown] if total > 3000 else storage.ids_of(uid)
    best = max(scan, key=lambda p: idrarity.classify(p)["score"]) if scan else None
    best_str = f"⭐ Топ ID: {idrarity.badge(best)} <code>{best}</code> — {idrarity.label(best).split(' ',1)[1]} (~{idrarity.appraise(best, config.ID_BUY_COST)} BED)\n" if best else ""
    ultra_str = ("👑 <b>ULTRA дроп</b>: почти всегда падают короткие/редкие ID (легендарные, зеркала, прогрессии)!\n"
                 if storage.is_ultra(uid) else
                 "👑 <i>ULTRA — элитный дроп самых крутых ID (короткие/легендарные)</i>\n")
    text = (
        "🆔 <b>Мои ID</b>\n\n"
        f"Твои ID: {ids_str}\n"
        f"{best_str}"
        f"{ultra_str}"
        f"📦 Слотов занято: <b>{total}/{limit}</b>{bonus_str}\n"
        f"<i>free {config.ID_HOLD_FREE} · premium {config.ID_HOLD_PREMIUM} · ULTRA {config.ID_HOLD_ULTRA}</i>\n"
        f"💰 Баланс: {storage.get_bed(uid)} BED\n\n"
        f"🆕 Новый ID — {config.ID_BUY_COST} BED · 💰 продать боту — {config.ID_SELL_PRICE} BED\n"
        f"📦 Слот хранения — {config.ID_SLOT_PRICE} BED · любое кол-во: <code>/id slots N</code>\n"
        f"🛒 Оптом: <code>/id buy N</code> (напр. <code>/id buy 100</code>)\n"
        f"🔎 Карточка/редкость: <code>/whois ID</code> · ✍️ <code>/engrave ID текст</code>\n"
        f"🔒 Замок: <code>/lock ID</code> · 🔓 <code>/unlock ID</code>\n"
        f"💸 Перевод по ID: <code>/sendid ID сумма</code>")
    rows = [
        [_cb(f"🆕 Купить ID ({config.ID_BUY_COST})", "id:buy", "success"),
         _cb(f"🆕 ×5 ({config.ID_BUY_COST * 5})", "id:buy5", "success"),
         _cb(f"🆕 ×25 ({config.ID_BUY_COST * 25})", "id:buyn:25", "success")],
        [_cb(f"📦 Слот +1 ({config.ID_SLOT_PRICE})", "id:slots:1", "primary"),
         _cb(f"📦 +10 ({config.ID_SLOT_PRICE * 10})", "id:slots:10", "primary"),
         _cb(f"📦 +50 ({config.ID_SLOT_PRICE * 50})", "id:slots:50", "primary")],
        [_cb("🔗 Слияние ID", "id:fuse", "primary"),
         _cb("🔄 Обмен", "id:swaps", "primary"),
         _cb("🏠 Аренда", "id:rentmenu", "primary")],
        [_cb(f"💰 Продать боту ({config.ID_SELL_PRICE})", "id:sellmenu", "danger"),
         _cb("📤 На аукцион", "id:listmenu", "success")],
        [_cb("🔒 Замки", "id:locks", "primary"),
         _cb(f"💰 Продать ВСЕ (кроме 🔒)", "id:sellall", "danger")],
        [_cb("🏷 Аукцион (купить у людей)", "id:auction", "success"),
         _cb("🔔 Радар", "id:radar", "primary")],
        [_cb("🪪 Визитка / поделиться", "id:card", "primary"),
         _cb("🏅 Коллекции", "id:sets", "primary")],
        [_cb("🔄 Обновить", "id:home", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _fmt_left(secs: int) -> str:
    secs = max(0, secs)
    if secs >= 3600:
        return f"{secs // 3600}ч {secs % 3600 // 60}м"
    return f"{secs // 60}м"


_ID_PER_PAGE = 16


def _paged_rows(buttons, page, nav_op, back_cb="id:home", per=_ID_PER_PAGE):
    """Wrap a flat list of single buttons into a paginated keyboard: PER per
    page, with ◀️/▶️ nav + a page indicator + a Back button."""
    pages = max(1, (len(buttons) + per - 1) // per)
    page = max(0, min(page, pages - 1))
    rows = [[b] for b in buttons[page * per:(page + 1) * per]]
    rows += _nav_rows(page, pages, nav_op, back_cb)
    return rows, page, pages


def _nav_rows(page, pages, nav_op, back_cb="id:home"):
    """Just the ◀️ / page / ▶️ + Back rows for a paginated view."""
    nav = []
    if page > 0:
        nav.append(InlineKeyboardButton("◀️", callback_data=f"{nav_op}:{page - 1}"))
    if pages > 1:
        nav.append(InlineKeyboardButton(f"стр. {page + 1}/{pages}", callback_data=f"{nav_op}:{page}"))
    if page < pages - 1:
        nav.append(InlineKeyboardButton("▶️", callback_data=f"{nav_op}:{page + 1}"))
    rows = [nav] if nav else []
    rows.append([InlineKeyboardButton("⬅️ Назад", callback_data=back_cb)])
    return rows


def _page_bounds(total: int, page: int, per: int = _ID_PER_PAGE):
    pages = max(1, (total + per - 1) // per)
    page = max(0, min(page, pages - 1))
    return page, pages


def _id_locks_view(storage: Storage, uid: int, page: int = 0):
    total = storage.count_ids(uid)
    if not total:
        return "У тебя нет ID.", InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Назад", callback_data="id:home")]])
    page, pages = _page_bounds(total, page)
    win = storage.ids_with_lock_page(uid, page * _ID_PER_PAGE, _ID_PER_PAGE)
    rows = [[InlineKeyboardButton(f"{'🔒' if r['locked'] else '🔓'} {r['pid']}",
                                  callback_data=f"id:lock:{r['pid']}:{page}")] for r in win]
    rows += _nav_rows(page, pages, "id:locks")
    body = ("🔒 <b>Замки на ID</b>\nЖми на ID — заложить/снять замок.\n"
            "🔒 заложен (нельзя продать/передать/на аукцион) · 🔓 свободен\n"
            "💡 Быстро: <code>/lock ID</code> · <code>/unlock ID</code>")
    return body, InlineKeyboardMarkup(rows)


def _id_sellmenu_view(storage: Storage, uid: int, page: int = 0):
    total = storage.count_ids(uid)
    if not total:
        return "У тебя нет ID.", InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Назад", callback_data="id:home")]])
    page, pages = _page_bounds(total, page)
    win = storage.ids_page(uid, page * _ID_PER_PAGE, _ID_PER_PAGE)
    rows = [[InlineKeyboardButton(f"💰 {p} (+{config.ID_SELL_PRICE})", callback_data=f"id:sellone:{p}")] for p in win]
    rows += _nav_rows(page, pages, "id:sellmenu")
    return ("💰 <b>Продать боту</b>\nВыбери ID (🔒 заложенные не продаются).\n"
            "💡 Продать всё сразу — кнопка «Продать ВСЕ» в меню ID.", InlineKeyboardMarkup(rows))


def _id_listmenu_view(storage: Storage, uid: int, page: int = 0):
    total = storage.count_ids(uid)
    if not total:
        return "У тебя нет ID.", InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Назад", callback_data="id:home")]])
    page, pages = _page_bounds(total, page)
    win = storage.ids_page(uid, page * _ID_PER_PAGE, _ID_PER_PAGE)
    rows = [[InlineKeyboardButton(f"📤 {idrarity.badge(p)} ID {p} (~{idrarity.appraise(p, config.ID_BUY_COST)})",
                                  callback_data=f"id:listpick:{p}")] for p in win]
    rows += _nav_rows(page, pages, "id:listmenu")
    return "📤 <b>Выставить на аукцион</b>\nВыбери ID:", InlineKeyboardMarkup(rows)


def _id_auction_view(storage: Storage, uid: int, page: int = 0):
    auctions = storage.all_auctions(200)  # show ALL lots (incl. your own, marked)
    btns = []
    for a in auctions:
        cur = f"{a['bid']} BED" if a["bidder"] is not None else f"старт {a['start_price']} BED"
        left = _fmt_left(a["ends_at"] - int(time.time()))
        mine = " · ТВОЙ" if a["seller_id"] == uid else ""
        btns.append(InlineKeyboardButton(f"{idrarity.badge(a['pid'])} ID {a['pid']} · {cur} · ⏳{left}{mine}",
                                         callback_data=f"id:lot:{a['pid']}"))
    if not btns:
        rows = [[InlineKeyboardButton("⬅️ К моим ID", callback_data="id:home")]]
    else:
        rows, page, pages = _paged_rows(btns, page, "id:auction")
    body = ("🏷 <b>Аукцион ID</b> (ставки)\n\n"
            + ("Выбери лот и делай ставку — кто больше, тот и забирает по концу торгов.\n"
               "🫵 «ТВОЙ» — твои лоты (снять можно, пока нет ставок):"
               if btns else "Пока лотов нет. Выставь свой: 📤 На аукцион.")
            + f"\n💰 Баланс: {storage.get_bed(uid)} BED")
    return body, InlineKeyboardMarkup(rows)


def _id_lot_view(storage: Storage, uid: int, pid: int):
    a = storage.get_auction(pid)
    if not a or a["ends_at"] <= int(time.time()):
        return "🏷 Лот уже закрыт.", InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Аукцион", callback_data="id:auction")]])
    left = _fmt_left(a["ends_at"] - int(time.time()))
    lead = "— (ставок нет)"
    if a["bidder"] is not None:
        lead = "🫵 твоя лучшая!" if a["bidder"] == uid else "чужая лидирует"
    cls = idrarity.classify(pid)
    buynow_str = f"⚡ Купить сразу: <b>{a['buy_now']} BED</b>\n" if a.get("buy_now") else ""
    body = (f"🏷 <b>Лот: ID {pid}</b> {cls['emoji']}\n"
            f"{cls['emoji']} {cls['name']} · 💎 оценка ~{idrarity.appraise(pid, config.ID_BUY_COST)} BED\n\n"
            f"💰 Текущая ставка: <b>{a['bid'] if a['bidder'] is not None else a['start_price']} BED</b> {lead}\n"
            f"📈 Минимальная ставка: <b>{a['min_next']} BED</b>\n"
            f"{buynow_str}"
            f"⏳ До конца: {left}\n"
            f"🤖 Авто-ставка (бот добивает за тебя): <code>/autobid {pid} макс</code>\n"
            f"💼 Твой баланс: {storage.get_bed(uid)} BED")
    rows = []
    if a["seller_id"] != uid:
        steps = [a["min_next"]] + [a["min_next"] + s for s in config.AUCTION_BID_STEPS]
        seen, brow = set(), []
        for amt in steps:
            if amt in seen:
                continue
            seen.add(amt)
            brow.append(_cb(f"💸 {amt}", f"id:bid:{pid}:{amt}", "success"))
            if len(brow) == 3:
                rows.append(brow)
                brow = []
        if brow:
            rows.append(brow)
        if a.get("buy_now"):
            rows.append([_cb(f"⚡ Купить сразу ({a['buy_now']})", f"id:buynow:{pid}", "danger")])
        rows.append([_cb("🤖 Авто-ставка", f"id:autobidhint:{pid}", "primary"),
                     _cb("🔄", f"id:lot:{pid}", "primary")])
    else:
        if a["bidder"] is None:
            rows.append([InlineKeyboardButton("🚫 Снять с аукциона", callback_data=f"id:cancel:{pid}")])
        else:
            rows.append([InlineKeyboardButton(f"✅ Забрать по ставке ({a['bid']} BED)",
                                              callback_data=f"id:accept:{pid}")])
    rows.append([InlineKeyboardButton("⬅️ Аукцион", callback_data="id:auction")])
    return body, InlineKeyboardMarkup(rows)


def _id_sets_view(storage: Storage, uid: int):
    owned = storage.ids_of(uid)
    prog = idrarity.set_progress(owned)
    done = sum(1 for p in prog if p["done"])
    lines = ["🏅 <b>Коллекции ID</b>\n",
             "Собери все ID из набора — получишь статус коллекционера. "
             "Чисто флекс и цель для охотников за крутыми ID.\n"]
    if done:
        lines.append(f"✅ Собрано наборов: <b>{done}/{len(prog)}</b> — ты коллекционер! 🏆\n")
    for p in prog:
        mark = "✅" if p["done"] else f"{p['have']}/{p['total']}"
        miss = "" if p["done"] else "  <i>нужно: " + ", ".join(p["missing"][:6]) + "</i>"
        lines.append(f"{mark} <b>{p['title']}</b>{miss}")
    rows = [[InlineKeyboardButton("🔄 Обновить", callback_data="id:sets"),
             InlineKeyboardButton("⬅️ Назад", callback_data="id:home")]]
    return "\n".join(lines), InlineKeyboardMarkup(rows)


def _id_fuse_view(storage: Storage, uid: int):
    total = storage.count_ids(uid)
    body = ("🔗 <b>Слияние ID</b>\n\n"
            "Сожги обычные ID — получи гарантированно <b>крутой</b>:\n"
            f"• {config.ID_FUSE_COOL} ID → 🎲 крутой ролл (повторы/зеркала/лесенки…)\n"
            f"• {config.ID_FUSE_ELITE} ID → 👑 ЭЛИТНЫЙ ролл (короткие/легендарные)\n\n"
            f"📦 У тебя ID: <b>{total}</b>\n"
            "<i>🔒 заложенные, на аукционе и в аренде не сжигаются.</i>")
    rows = [
        [_cb(f"🎲 Слить {config.ID_FUSE_COOL} → крутой", f"id:fusego:{config.ID_FUSE_COOL}", "success")],
        [_cb(f"👑 Слить {config.ID_FUSE_ELITE} → элита", f"id:fusego:{config.ID_FUSE_ELITE}", "danger")],
        [_cb("⬅️ Назад", "id:home", "primary")],
    ]
    return body, InlineKeyboardMarkup(rows)


def _id_radar_view(storage: Storage, uid: int):
    wishes = storage.wishes_of(uid)
    lines = ["🔔 <b>Радар ID</b>\n",
             "Добавь что хочешь поймать — пришлю уведомление, когда такой ID "
             "появится на аукционе или освободится.\n"]
    if wishes:
        lines.append("📋 Твой список:")
        for w in wishes:
            human = w.replace("tier:", "редкость ") if w.startswith("tier:") else f"ID {w}"
            lines.append(f"• {human}")
    else:
        lines.append("<i>Список пуст.</i>")
    lines.append("\n➕ <code>/wish ID</code> или <code>/wish редкость</code> "
                 "(legendary/repeat/mirror/ladder/binary/pattern/step/angel/round)\n"
                 "➖ <code>/unwish ...</code>")
    rows = [[_cb("🔄 Обновить", "id:radar", "primary"), _cb("⬅️ Назад", "id:home", "primary")]]
    return "\n".join(lines), InlineKeyboardMarkup(rows)


def _id_swaps_view(storage: Storage, uid: int):
    offers = storage.swaps_for(uid)
    lines = ["🔄 <b>Обмен ID</b>\n",
             "Предложи обмен: <code>/swapid ТВОЙ_ID ЧУЖОЙ_ID [доплата BED]</code>\n"]
    rows = []
    if offers:
        lines.append("\n📥 <b>Входящие предложения</b> (тебе отдают ← за твой):")
        for o in offers[:8]:
            extra = f" +{o['extra']} BED" if o["extra"] else ""
            lines.append(f"• получишь {idrarity.badge(o['give_pid'])}<code>{o['give_pid']}</code>{extra} "
                         f"← отдаёшь {idrarity.badge(o['want_pid'])}<code>{o['want_pid']}</code>")
            rows.append([_cb(f"✅ Принять {o['give_pid']}↔{o['want_pid']}", f"id:swapok:{o['id']}", "success"),
                         _cb("❌", f"id:swapno:{o['id']}", "danger")])
    else:
        lines.append("<i>Входящих предложений нет.</i>")
    rows.append([_cb("🔄 Обновить", "id:swaps", "primary"), _cb("⬅️ Назад", "id:home", "primary")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)


def _id_rent_menu_view(storage: Storage, uid: int):
    body = ("🏠 <b>Аренда ID</b>\n\n"
            "Сдай свой ID: назначь цену за день — любой возьмёт его в аренду, "
            "получишь BED, а арендатор временно им владеет (продать/передать не "
            "сможет, по концу срока вернётся тебе).\n\n"
            "📤 Выставить: <code>/rentout ID цена_в_день</code> (напр. <code>/rentout 777 10</code>)\n"
            "🚫 Снять предложение: <code>/rentoff ID</code>\n"
            "🏠 Взять в аренду: <code>/rentid ID дней</code>\n"
            f"⏳ Максимум {config.ID_RENT_MAX_DAYS} дней.")
    rows = [[_cb("⬅️ Назад", "id:home", "primary")]]
    return body, InlineKeyboardMarkup(rows)


def _id_card_view(storage: Storage, uid: int, botname: str):
    ids = storage.ids_of(uid)
    best = max(ids, key=lambda p: idrarity.classify(p)["score"]) if ids else None
    link = f"https://t.me/{botname}?start=id_{best}" if best else f"https://t.me/{botname}"
    show = storage.get_setting(f"showcase:{uid}") or (best or "")
    body = ["🪪 <b>Твоя визитка</b>\n"]
    if best:
        cls = idrarity.classify(best)
        body.append(f"⭐ Витринный ID: {cls['emoji']} <code>{best}</code> — {cls['name']}")
    body.append(f"\n🔗 Ссылка-визитка:\n{link}\n"
                "Кинь её кому угодно — по тапу откроется карточка ID, перевод BED и «написать».")
    body.append("\n🖼 Витрина: <code>/showcase ID ID ID</code> · 🎨 <code>/cardstyle эмодзи</code>")
    rows = [[_cb("🔳 QR-код", f"id:qr:{best}", "primary")] if best else [],
            [_cb("⬅️ Назад", "id:home", "primary")]]
    rows = [r for r in rows if r]
    return "\n".join(body), InlineKeyboardMarkup(rows)


def _do_id_buy(storage: Storage, uid: int):
    pids, err = _do_id_buy_n(storage, uid, 1)
    if pids:
        return True, pids[0]
    return False, err


def _do_id_buy_n(storage: Storage, uid: int, n: int):
    """Buy up to n IDs at once. Returns (list_of_pids, error). Buys as many as
    fit the hold limit and the balance (never partial-charges for unbought)."""
    free = _id_limit(storage, uid) - storage.count_ids(uid)
    if free <= 0:
        return [], "limit"
    afford = storage.get_bed(uid) // config.ID_BUY_COST
    k = min(n, free, afford)
    if k <= 0:
        return [], "funds"
    if not storage.spend_bed(uid, k * config.ID_BUY_COST, reason="id_buy"):
        return [], "funds"
    pids = storage.assign_random_ids(uid, config.ID_MAX_VALUE, k, _id_cool_chance(storage, uid),
                                     elite=storage.is_ultra(uid))
    if len(pids) < k:  # refund any that failed to assign (space exhausted)
        storage.add_bed(uid, (k - len(pids)) * config.ID_BUY_COST, reason="id_refund")
    # 🗿 aura: +AURA_PER_ID_BUY per purchased ID (stacks)
    if pids:
        _aura_event(storage, uid, len(pids) * config.AURA_PER_ID_BUY)
    return pids, None


def _do_buy_slots(storage: Storage, uid: int, n: int):
    """Buy +n ID storage slots at ID_SLOT_PRICE each. Returns (bought, error)."""
    n = max(1, int(n))
    cost = n * config.ID_SLOT_PRICE
    if not storage.spend_bed(uid, cost, reason="id_slots"):
        return 0, "funds"
    storage.add_id_slot_bonus(uid, n)
    return n, None


async def _id_buyslots(message, context, storage: Storage, n: int) -> None:
    uid = message.from_user.id
    bought, err = _do_buy_slots(storage, uid, n)
    if bought:
        await message.reply_text(
            f"📦 Куплено <b>+{bought}</b> слот(ов) для ID (−{bought * config.ID_SLOT_PRICE} BED).\n"
            f"📦 Теперь лимит: <b>{_id_limit(storage, uid)}</b> · 💰 Баланс: {storage.get_bed(uid)} BED",
            parse_mode="HTML")
    else:
        await message.reply_text(
            f"❌ Не хватает BED. Слот стоит {config.ID_SLOT_PRICE} BED, "
            f"нужно {n * config.ID_SLOT_PRICE}. Баланс: {storage.get_bed(uid)}.")


def _do_id_sell(storage: Storage, uid: int, pid: int):
    if storage.id_owner(pid) != uid:
        return False, "own"
    if storage.is_id_locked(pid):
        return False, "locked"
    if storage.on_auction(pid):
        return False, "auction"  # can't sell while listed for bidding
    if storage.is_rented(pid):
        return False, "rented"  # renter can't sell a leased ID
    if storage.count_ids(uid) <= 1:
        return False, "last"  # keep at least one ID (anti-dupe)
    if not storage.release_id(pid, uid):
        return False, "own"
    storage.add_bed(uid, config.ID_SELL_PRICE, reason="id_sell")
    return True, None


async def _id_buy(message, context, storage: Storage, n: int = 1) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    if n == 1 and len(parts) >= 2 and parts[1].isdigit():
        n = int(parts[1])
    n = max(1, min(n, config.ID_BULK_MAX))
    pids, err = _do_id_buy_n(storage, uid, n)
    if pids:
        spent = len(pids) * config.ID_BUY_COST
        if len(pids) <= 25:
            got = ", ".join(f"<b>{p}</b>" for p in pids)
        else:  # too many to list — show a sample + rarity highlights
            cool = [p for p in pids if idrarity.classify(p)["score"] >= 78][:10]
            got = (", ".join(f"<b>{p}</b>" for p in pids[:15]) + f" … (+{len(pids) - 15} ещё)"
                   + (f"\n🔥 Среди них крутые: {', '.join(idrarity.badge(p) + p for p in cool)}" if cool else ""))
        await message.reply_text(
            f"🆕 Куплено ID: <b>{len(pids)}</b> шт (−{spent} BED)\n{got}\n"
            f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
    elif err == "limit":
        await message.reply_text(
            f"📦 Достигнут лимит ID ({_id_limit(storage, uid)}). Продай лишний или оформи премиум/ULTRA.")
    else:
        await message.reply_text(f"❌ Нужно {config.ID_BUY_COST} BED за ID. Баланс: {storage.get_bed(uid)}.")


async def _id_sell(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None:
        total = storage.count_ids(uid)
        sample = storage.ids_page(uid, 0, 30)
        ids = ", ".join(map(str, sample)) or "—"
        if total > len(sample):
            ids += f" …и ещё {total - len(sample)}"
        await message.reply_text(
            f"💰 Продать боту за {config.ID_SELL_PRICE} BED: <code>/sellid ID</code>\n"
            f"Продать всё сразу: <code>/sellall</code>\nТвои ID: {ids}",
            parse_mode="HTML")
        return
    ok, reason = _do_id_sell(storage, uid, pid)
    if ok:
        await message.reply_text(
            f"💰 Продал ID {pid} боту за {config.ID_SELL_PRICE} BED. Баланс: {storage.get_bed(uid)} BED.")
        await _notify_wishers(context, storage, pid, reason="освободился", exact_only=True)
    elif reason == "locked":
        await message.reply_text("🔒 ID заложен — сними замок в /id → 🔒 Замки.")
    elif reason == "auction":
        await message.reply_text("🏷 ID на аукционе — сначала сними его: /unlistid " + str(pid))
    elif reason == "rented":
        await message.reply_text("🏠 ID в аренде — его нельзя продать.")
    elif reason == "last":
        await message.reply_text("🚫 Нельзя продать последний ID — хотя бы один должен остаться.")
    else:
        await message.reply_text("Это не твой ID.")


def _do_list_auction(storage: Storage, uid: int, pid: int, start_price: int, buy_now: int = 0):
    if storage.id_owner(pid) != uid:
        return False, "Это не твой ID."
    if storage.is_id_locked(pid):
        return False, "🔒 ID заложен — сними замок (/id → 🔒 Замки), чтобы выставить."
    if storage.is_rented(pid):
        return False, "🏠 ID сейчас в аренде — выставить нельзя."
    if storage.count_ids(uid) <= 1:
        return False, "🚫 Нельзя выставить последний ID — хотя бы один должен остаться."
    ends = int(time.time()) + config.AUCTION_DURATION_HOURS * 3600
    sp = max(config.AUCTION_MIN_START, start_price)
    if not storage.list_id_auction(pid, uid, sp, ends, buy_now=max(0, buy_now)):
        return False, "На этот ID уже есть ставка — снять/перевыставить нельзя."
    bn = f"\n⚡ Купить сразу: {buy_now} BED" if buy_now else ""
    return True, (f"🏷 ID {pid} выставлен на аукцион!\nСтартовая ставка {sp} BED{bn}, "
                  f"торги {config.AUCTION_DURATION_HOURS} ч. Снять (пока нет ставок): /unlistid {pid}")


async def _notify_wishers(context, storage: Storage, pid, reason: str = "на аукционе",
                          exact_only: bool = False) -> None:
    """Ping users whose radar matches this pid (and, unless exact_only, its tier)."""
    tokens = [str(pid)] if exact_only else [str(pid), "tier:" + idrarity.tier(pid)]
    owner = storage.id_owner(pid)
    for wu in storage.wishers_for(tokens):
        if wu == owner:
            continue
        try:
            await context.bot.send_message(
                wu, f"🔔 Радар: ID <b>{pid}</b> ({idrarity.label(pid)}) сейчас {reason}! /idmarket",
                parse_mode="HTML")
        except Exception:
            pass


async def _id_list_cmd(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None or len(parts) < 3 or not parts[2].isdigit():
        await message.reply_text(
            "📤 На аукцион: <code>/listid ID стартовая_ставка [купить_сразу]</code>\n"
            "Дальше люди перебивают ставками, победитель — по концу торгов.\n"
            "Можно задать цену «купить сразу»: <code>/listid 777 10 200</code>", parse_mode="HTML")
        return
    buy_now = int(parts[3]) if len(parts) >= 4 and parts[3].isdigit() else 0
    ok, msg = _do_list_auction(storage, uid, pid, int(parts[2]), buy_now=buy_now)
    await message.reply_text(msg)
    if ok:
        await _notify_wishers(context, storage, pid)


async def _id_unlist_cmd(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None:
        await message.reply_text("Снять с аукциона (пока нет ставок): /unlistid ID")
        return
    ok = storage.cancel_auction(pid, uid)
    await message.reply_text("✅ Снято с аукциона." if ok else "Нельзя снять: лота нет или на нём уже есть ставка.")


async def _place_bid(context, storage: Storage, uid: int, pid: int, amount: int):
    """Shared bid placement. Returns (ok, message_html)."""
    ok, info = storage.place_bid(pid, uid, amount)
    if ok:
        # Notify the outbid previous leader.
        prev = info.get("prev_bidder")
        if prev:
            try:
                await context.bot.send_message(
                    prev, f"📉 Твою ставку на ID {pid} перебили ({amount} BED). Подними: /bid {pid} <сумма>")
            except Exception:
                pass
        cur = storage.get_auction(pid)
        # An autobid may have instantly out-bid this manual bid.
        if cur and cur.get("bidder") is not None and cur["bidder"] != uid:
            ext = " ⏱ таймер продлён." if info.get("extended") else ""
            return False, (f"🤖 Тебя тут же перебила авто-ставка (сейчас {cur['bid']} BED)."
                           f" Ставь больше или включи свою авто-ставку: /autobid {pid} макс.{ext}")
        ext = "\n⏱ Ставка в конце — таймер продлён (анти-снайп)." if info.get("extended") else ""
        return True, f"✅ Ставка принята: <b>{amount} BED</b> на ID {pid}! Ты лидируешь 🏆{ext}"
    reason = info[0] if isinstance(info, tuple) else info
    msgs = {"gone": "Лот уже закрыт.", "ended": "Торги по этому лоту завершены.",
            "own": "Нельзя ставить на свой лот.", "funds": "Не хватает BED на ставку."}
    if reason == "low":
        return False, f"⚠️ Мало. Минимальная ставка: <b>{info[1]} BED</b>."
    return False, "⚠️ " + msgs.get(reason, "Не удалось поставить.")


async def _id_bid_cmd(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None or len(parts) < 3 or not parts[2].isdigit():
        await message.reply_text("💸 Ставка: <code>/bid ID сумма</code> (лоты: /idmarket)", parse_mode="HTML")
        return
    if storage.count_ids(uid) >= _id_limit(storage, uid):
        await message.reply_text("📦 Нет свободных слотов ID — освободи или докупи, потом делай ставку.")
        return
    ok, info = await _place_bid(context, storage, uid, pid, int(parts[2]))
    await message.reply_text(info, parse_mode="HTML")


async def _id_whois(message, context, storage: Storage) -> None:
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None:
        await message.reply_text("Чей ID? <code>/whois ID</code>", parse_mode="HTML")
        return
    uid = message.from_user.id
    owner = storage.id_owner(pid)
    cls = idrarity.classify(pid)
    val = idrarity.appraise(pid, config.ID_BUY_COST)
    meta = storage.id_meta_get(pid)
    # Anonymous card: rarity + appraisal + provenance. Never reveals WHO owns it.
    stars = "★" * min(5, 1 + cls["score"] // 20)
    gild = " ✨<b>ЗОЛОТО</b>✨" if meta.get("gilded") else ""
    lines = [
        f"🆔 <b>{html.escape(str(pid))}</b>  {cls['emoji']}{gild}",
        f"{cls['emoji']} Редкость: <b>{cls['name']}</b> {stars}",
        f"💎 Оценка: <b>~{val} BED</b>",
    ]
    if owner:
        mine = " — <b>это твой</b> 🫵" if owner == uid else ""
        lines.append(f"📌 Статус: занят{mine}")
        # Admins see WHO owns it — this is the only place ownership is revealed.
        if admin.is_admin(storage, uid) and owner != uid:
            name, username = storage.user_display(owner)
            who = formatting.format_sender(name or "—", username)
            lines.append(f"👤 <b>Владелец</b> (для админа): {who} · <code>{owner}</code>")
    else:
        lines.append(f"📌 Статус: <b>свободен</b> — можно поймать за {config.ID_BUY_COST} BED (/id → 🆕)")
    lines.append(f"🔁 Сменил владельцев: <b>{meta['transfers']}</b> раз")
    lvl = _id_level(meta.get("xp", 0))
    if lvl:
        lines.append(f"⭐ Престиж: <b>ур. {lvl}</b> ({meta.get('xp', 0)} XP)")
    if storage.is_rented(pid):
        lines.append("🏠 <i>сейчас в аренде</i>")
    if meta.get("engraving"):
        lines.append(f"✍️ Гравировка: <i>«{html.escape(meta['engraving'])}»</i>")
    if owner == uid:
        lines.append("\n✍️ Оставь подпись: <code>/engrave " + html.escape(str(pid)) + " твой текст</code>")
    elif owner:
        lines.append(f"\n💸 Перевести BED: <code>/sendid {html.escape(str(pid))} сумма</code>"
                     f"\n💬 Написать анонимно: <code>/msgid {html.escape(str(pid))} текст</code>")
    await message.reply_text("\n".join(lines), parse_mode="HTML")


async def _id_card_public(message, context, storage: Storage, pid: str) -> None:
    """Anonymous business card opened via a deep link — with quick actions."""
    uid = message.from_user.id
    owner = storage.id_owner(pid)
    cls = idrarity.classify(pid)
    meta = storage.id_meta_get(pid)
    lvl = _id_level(meta.get("xp", 0))
    gild = " ✨" if meta.get("gilded") else ""
    lines = [f"🪪 <b>Карточка ID {html.escape(str(pid))}</b> {cls['emoji']}{gild}",
             f"{cls['emoji']} {cls['name']}{' · ✨ЗОЛОТО' if meta.get('gilded') else ''} · 💎 ~{idrarity.appraise(pid, config.ID_BUY_COST)} BED",
             f"🔁 переходов: {meta['transfers']}" + (f" · ⭐ ур. {lvl}" if lvl else "")]
    if meta.get("engraving"):
        lines.append(f"✍️ <i>«{html.escape(meta['engraving'])}»</i>")
    rows = []
    if not owner:
        lines.append("\n📌 <b>Свободен</b> — можно поймать!")
        rows.append([_cb("🆔 Открыть «Мои ID»", "id:open", "success")])
    elif owner == uid:
        lines.append("\n🫵 Это твой ID.")
    else:
        rows.append([_cb("💬 Написать анонимно", f"id:anonhint:{pid}", "primary")])
        lines.append("\n💸 Перевести: <code>/sendid " + html.escape(str(pid)) + " сумма</code>")
    await message.reply_text("\n".join(lines), parse_mode="HTML",
                             reply_markup=InlineKeyboardMarkup(rows) if rows else None)


async def _id_sendbed(message, context, storage: Storage) -> None:
    uid = message.from_user.id
    parts = (message.text or "").split()
    pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
    if pid is None or len(parts) < 3 or not parts[2].isdigit():
        await message.reply_text("💸 Перевод по ID: <code>/sendid ID сумма</code>", parse_mode="HTML")
        return
    amount = int(parts[2])
    owner = storage.id_owner(pid)
    if not owner:
        await message.reply_text("🆔 Такой ID никем не занят.")
        return
    if owner == uid:
        await message.reply_text("Нельзя переводить самому себе 🙂")
        return
    if amount <= 0:
        await message.reply_text("Сумма должна быть больше 0.")
        return
    if not storage.transfer_bed(uid, owner, amount):
        await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)}.")
        return
    storage.id_add_xp(pid, 5)  # active IDs gain prestige
    await message.reply_text(f"✅ Отправлено {amount} BED владельцу ID {pid}. Баланс: {storage.get_bed(uid)} BED.")
    try:
        s_name, s_user = _display_name(message)
        await context.bot.send_message(
            owner, f"💸 Тебе перевели {amount} BED (от {formatting.format_sender(s_name, s_user)} по ID {pid})! "
                   f"Баланс: {storage.get_bed(owner)} BED.")
    except Exception:
        pass


# --- 🛍 BED shop ------------------------------------------------------------

def _shop_view(storage: Storage, uid: int):
    lines = [f"🛍 <b>BED-магазин</b>\n💰 Баланс: <b>{storage.get_bed(uid)} BED</b>\n\n"
             "Трать BED на подписки:"]
    rows = [[InlineKeyboardButton(f"{title} — {cost} BED", callback_data=f"shop:buy:{key}")]
            for key, title, cost, kind, days in config.SHOP_ITEMS]
    rows.append([InlineKeyboardButton("🔄 Обновить", callback_data="shop:home")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)


def _do_shop_buy(storage: Storage, uid: int, key: str):
    item = next((i for i in config.SHOP_ITEMS if i[0] == key), None)
    if not item:
        return False, "Нет такого товара."
    _, title, cost, kind, days = item
    if not storage.spend_bed(uid, cost, reason="shop"):
        return False, f"❌ Не хватает BED (нужно {cost}, у тебя {storage.get_bed(uid)})."
    until = storage.grant_ultra_days(uid, days) if kind == "ultra" else storage.grant_premium_days(uid, days)
    return True, (f"✅ Куплено: {title}!\nАктивно до {_fmt_premium(until)}. "
                  f"💰 Баланс: {storage.get_bed(uid)} BED.")


# --- 👥 Friends -------------------------------------------------------------

def _friends_view(storage: Storage, uid: int):
    fr = storage.list_friends(uid)
    lines = ["👥 <b>Друзья</b>\n"]
    if not fr:
        lines.append("Пока никого. Добавь друга по его ID: <code>/addfriend ID</code>")
    else:
        for f in fr[:25]:
            lines.append("• " + formatting.format_sender(f["name"] or "Друг", f["username"]))
    lines.append("\n➕ Добавить: <code>/addfriend ID</code> · 💸 перевод: <code>/sendid ID сумма</code>")
    rows = [[InlineKeyboardButton(
        f"❌ {(('@' + f['username']) if f['username'] else (f['name'] or f['friend_id']))}",
        callback_data=f"fr:del:{f['friend_id']}")] for f in fr[:10]]
    rows.append([InlineKeyboardButton("🔄 Обновить", callback_data="fr:home")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)


# ===================== 🎮 Social / economy inline UI =======================

def _social_hub_view(storage: Storage, uid: int):
    text = (f"🎮 <b>Тусовка и экономика</b>\n\n"
            f"🪙 Монеты: <b>{storage.get_coins(uid)}</b> (банк {storage.get_bank(uid)}) · "
            f"🎚 ур. {_gxp_level(storage.get_gxp(uid))} · ⭐ реп {storage.get_rep(uid)}")
    rows = [
        [_cb("🪙 Заработок", "soc:econ", "success"), _cb("🏦 Банк", "soc:bank", "primary")],
        [_cb("🌾 Ферма", "soc:farm", "success"), _cb("🎲 Игры", "soc:games", "danger")],
        [_cb("🏰 Кланы", "soc:clan", "primary"), _cb("👤 Профиль", "soc:profile", "primary")],
        [_cb("🗿 Аура", "aura:open", "danger"), _cb("💞 Брак", "soc:love", "primary")],
        [_cb("🧰 Инструменты", "soc:tools", "primary")],
        [_cb("🔄 Обновить", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _econ_view(storage: Storage, uid: int):
    wl = _cooldown_left(storage, uid, "work", config.WORK_CD)
    cl = _cooldown_left(storage, uid, "crime", config.CRIME_CD)
    text = (f"🪙 <b>Заработок</b>\nМонеты: <b>{storage.get_coins(uid)}</b> · банк {storage.get_bank(uid)}\n\n"
            f"💼 Работа {'⏳ '+_fmt_left(wl) if wl else '✅ готова'} · "
            f"🕶 Крайм {'⏳ '+_fmt_left(cl) if cl else '✅ готов'}")
    rows = [
        [_cb("💼 Работать", "soc:work", "success"), _cb("🕶 Крайм", "soc:crime", "danger")],
        [_cb("🌾 Ферма", "soc:farm", "success"), _cb("🏦 Банк", "soc:bank", "primary")],
        [_cb("💱 Купить монеты за BED", "soc:buy", "danger")],
        [_cb("⬅️ Назад", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _buycoins_view(storage: Storage, uid: int):
    text = (f"💱 <b>Обмен BED → монеты</b>\nКурс: 1 BED = <b>{config.COINS_PER_BED}</b> монет\n\n"
            f"💎 Твой BED: {storage.get_bed(uid)} · 🪙 Монеты: {storage.get_coins(uid)}\n"
            f"<i>Обмен только в одну сторону (монеты назад в BED не меняются).</i>\n"
            f"Другое количество: <code>/buycoins N</code>")
    rows = [
        [_cb(f"1 BED → {config.COINS_PER_BED}", "soc:buycoins:1", "success"),
         _cb(f"5 → {5*config.COINS_PER_BED}", "soc:buycoins:5", "success")],
        [_cb(f"10 → {10*config.COINS_PER_BED}", "soc:buycoins:10", "success"),
         _cb(f"50 → {50*config.COINS_PER_BED}", "soc:buycoins:50", "success")],
        [_cb("⬅️ Назад", "soc:econ", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _bank_view(storage: Storage, uid: int):
    text = (f"🏦 <b>Банк</b>\nВ банке: <b>{storage.get_bank(uid)}</b> (защищено, "
            f"+{int(config.BANK_DAILY_RATE*100)}%/день)\nВ кошельке: {storage.get_coins(uid)}")
    rows = [
        [_cb("➕ 100", "soc:bankdep:100", "success"), _cb("➕ 1000", "soc:bankdep:1000", "success"),
         _cb("➕ Всё", "soc:bankdep:all", "success")],
        [_cb("➖ 100", "soc:bankwd:100", "danger"), _cb("➖ 1000", "soc:bankwd:1000", "danger"),
         _cb("➖ Всё", "soc:bankwd:all", "danger")],
        [_cb("🔄", "soc:bank", "primary"), _cb("⬅️ Назад", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _farm_view(storage: Storage, uid: int):
    lvl, ts = _farm_get(storage, uid)
    got = _farm_accrued(lvl, ts)
    nextcost = config.FARM_COST * (lvl + 1)
    text = (f"🌾 <b>Ферма</b> — уровень {lvl}\nДоход: {lvl*config.FARM_YIELD}/час "
            f"(накоплено {got}, кап {config.FARM_CAP_HOURS}ч)\n🪙 Баланс: {storage.get_coins(uid)}")
    rows = [
        [_cb(f"🧺 Собрать ({got})", "soc:farmcollect", "success")],
        [_cb(f"⬆️ Улучшить ({nextcost})", "soc:farmbuy", "primary")],
        [_cb("🔄", "soc:farm", "primary"), _cb("⬅️ Назад", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _games_view(storage: Storage, uid: int):
    text = (f"🎲 <b>Игры на монеты</b>\n🪙 Баланс: <b>{storage.get_coins(uid)}</b>\n\n"
            "Орёл/решка и камень-ножницы-бумага. Ставки крупнее — командами "
            "<code>/flip N</code>, <code>/rps камень N</code>.")
    rows = [
        [_cb("🪙 Флип 10", "soc:flip:10", "success"), _cb("🪙 50", "soc:flip:50", "success"),
         _cb("🪙 100", "soc:flip:100", "success")],
        [_cb("✊ 50", "soc:rps:камень:50", "primary"), _cb("✌️ 50", "soc:rps:ножницы:50", "primary"),
         _cb("✋ 50", "soc:rps:бумага:50", "primary")],
        [_cb("🔄", "soc:games", "primary"), _cb("⬅️ Назад", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _clan_view(storage: Storage, uid: int):
    text = _clan_text(storage, uid)
    c = storage.clan_of(uid)
    if not c:
        rows = [[_cb("📋 Список кланов", "soc:clanlist", "primary")],
                [_cb("⬅️ Назад", "soc:hub", "primary")]]
        return text, InlineKeyboardMarkup(rows)
    rows = [
        [_cb("💎 +1", "soc:clandep:1", "success"), _cb("💎 +5", "soc:clandep:5", "success"),
         _cb("💎 +10", "soc:clandep:10", "success")],
        [_cb("👥 Состав", "soc:clanmembers", "primary"), _cb("📨 Заявки", "soc:clanreqs", "primary")],
    ]
    if c["role"] == "leader":
        rows.append([_cb("🏗 Апгрейд", "soc:clanupg", "primary"),
                     _cb("⚔️ Ставка войны +5", "soc:clanwar:5", "danger")])
    rows.append([_cb("🚪 Выйти", "soc:clanleave", "danger"), _cb("🔄", "soc:clan", "primary")])
    rows.append([_cb("⬅️ Назад", "soc:hub", "primary")])
    return text, InlineKeyboardMarkup(rows)


_INTERACTIONS = {
    "kiss": ("💋", "поцеловал(а)", "LOVE_KISS", 0),
    "hug": ("🤗", "обнял(а)", "LOVE_HUG", 0),
    "gift": ("🎁", "подарил(а) подарок", "LOVE_GIFT", "LOVE_GIFT_COST"),
}


def _do_interaction(storage: Storage, uid: int, kind: str) -> str:
    cp = storage.couple_of(uid)
    if not cp:
        return "Ты не в браке 💔"
    emoji, verb, love_key, cost_key = _INTERACTIONS[kind]
    left = _cooldown_left(storage, uid, f"love_{kind}", 86400)
    if left:
        return f"{emoji} Уже сегодня. Ещё через {_fmt_left(left)}."
    cost = getattr(config, cost_key) if cost_key else 0
    if cost and not storage.spend_coins(uid, cost):
        return f"🎁 Не хватает монет на подарок (нужно {cost})."
    _cooldown_arm(storage, uid, f"love_{kind}")
    base = getattr(config, love_key)
    ring = _ring_info(cp["ring"])
    gain = int(base * (ring["love_mult"] if ring else 1.0))
    # streak: advance once per day when a couple interacts
    day = int(time.time()) // 86400
    streak = cp["streak"]
    if cp["last_together"] != day:
        streak = streak + 1 if cp["last_together"] == day - 1 else 1
        storage.couple_set_streak(cp["pair"], streak, day)
        gain += min(streak, 30)  # streak bonus love
    love = storage.couple_add_love(cp["pair"], gain)
    _aura_event(storage, uid, 1)
    lvl = _couple_level(love)
    return (f"{emoji} Ты {verb} супруга(у)! +{gain} ❤️\n"
            f"❤️ Любовь: {love} · 💞 уровень {lvl} · 🔥 стрик {streak} дн.")


def _love_view(storage: Storage, uid: int):
    cp = storage.couple_of(uid)
    if not cp:
        req = storage.get_setting(f"marryreq:{uid}")
        text = ("💞 <b>Брак</b>\nСделай предложение: <code>/marry @ник</code>.\n"
                + ("💌 Тебе сделали предложение! Прими кнопкой." if req and req.isdigit() else ""))
        rows = []
        if req and req.isdigit():
            rows.append([_cb("💍 Принять предложение", "soc:marryok", "success")])
        rows.append([_cb("⬅️ Назад", "soc:hub", "primary")])
        return text, InlineKeyboardMarkup(rows)
    lvl = _couple_level(cp["love"])
    days = (int(time.time()) - cp["since"]) // 86400
    ring = _ring_info(cp["ring"])
    ring_s = f"{ring['emoji']} {ring['name']} кольцо" if ring else "без кольца"
    text = (f"💞 <b>Брак</b> 💍 ({ring_s})\n"
            f"❤️ Любовь: <b>{cp['love']}</b> · 💞 уровень <b>{lvl}</b> · 🔥 стрик {cp['streak']} дн.\n"
            f"📅 Вместе: {days} дн. · 🏦 семейный банк: {cp['bank']} монет\n"
            f"💪 Бонусы: +{int((config.MARRY_WORK_BONUS + lvl*config.MARRY_WORK_PER_LEVEL + (ring['work_bonus'] if ring else 0))*100)}% к работе, "
            f"+{int(lvl*config.MARRY_FARM_PER_LEVEL*100)}% к ферме\n\n"
            "Взаимодействия раз в день: 💋 /kiss · 🤗 /hug · 🎁 /gift")
    rows = [
        [_cb("💋 Поцеловать", "soc:love_kiss", "danger"), _cb("🤗 Обнять", "soc:love_hug", "primary"),
         _cb("🎁 Подарок", "soc:love_gift", "success")],
        [_cb("💍 Кольца", "soc:rings", "success"), _cb("🏦 Семейный банк", "soc:cbank", "primary")],
        [_cb("🔄", "soc:love", "primary"), _cb("💔 Развод", "soc:divorce", "danger")],
        [_cb("⬅️ Назад", "soc:hub", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _rings_view(storage: Storage, uid: int):
    cp = storage.couple_of(uid)
    if not cp:
        return "Ты не в браке 💔", InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:love", "primary")]])
    cur = cp["ring"]
    lines = [f"💍 <b>Кольца</b> — текущее: {(_ring_info(cur)['emoji']+' '+_ring_info(cur)['name']) if cur else 'нет'}",
             "Выше кольцо → больше ❤️ за взаимодействия и бонус к работе.\n"]
    rows = []
    for lv, name, emoji, cost, love_mult, wb in config.RINGS:
        mark = " ✅" if lv <= cur else ""
        lines.append(f"{emoji} {name} — {cost} монет (×{love_mult} к ❤️, +{int(wb*100)}% работа){mark}")
        if lv > cur:
            rows.append([_cb(f"{emoji} Купить {name} ({cost})", f"soc:ringbuy:{lv}", "success")])
    rows.append([_cb("⬅️ Назад", "soc:love", "primary")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)


def _cbank_view(storage: Storage, uid: int):
    cp = storage.couple_of(uid)
    if not cp:
        return "Ты не в браке 💔", InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:love", "primary")]])
    text = (f"🏦 <b>Семейный банк</b>\nВ банке: <b>{cp['bank']}</b> монет (общий на двоих)\n"
            f"🪙 У тебя в кошельке: {storage.get_coins(uid)}")
    rows = [
        [_cb("➕ 100", "soc:cbankdep:100", "success"), _cb("➕ 1000", "soc:cbankdep:1000", "success"),
         _cb("➕ Всё", "soc:cbankdep:all", "success")],
        [_cb("➖ 100", "soc:cbankwd:100", "danger"), _cb("➖ 1000", "soc:cbankwd:1000", "danger"),
         _cb("➖ Всё", "soc:cbankwd:all", "danger")],
        [_cb("🔄", "soc:cbank", "primary"), _cb("⬅️ Назад", "soc:love", "primary")],
    ]
    return text, InlineKeyboardMarkup(rows)


def _do_ring_buy(storage: Storage, uid: int, lv: int) -> str:
    cp = storage.couple_of(uid)
    if not cp:
        return "Ты не в браке 💔"
    if lv <= cp["ring"]:
        return "У вас уже есть это (или лучше) кольцо."
    ring = _ring_info(lv)
    if not ring:
        return "Нет такого кольца."
    if not storage.spend_coins(uid, ring["cost"]):
        return f"Не хватает монет (нужно {ring['cost']})."
    storage.couple_set_ring(cp["pair"], lv)
    return f"{ring['emoji']} Куплено {ring['name']} кольцо! Теперь ×{ring['love_mult']} к ❤️."


def _tools_view(storage: Storage, uid: int):
    away = storage.get_setting(f"autoreply:{uid}")
    text = ("🧰 <b>Инструменты</b>\n\n"
            "⏰ Напоминания: <code>/remind 10m текст</code>\n"
            "📝 Заметки: <code>/note текст</code> · /notes\n"
            "📋 Шаблоны: <code>/tpl save имя текст</code> · /tpls\n"
            f"💤 Авто-ответ «не на месте»: {'ВКЛ' if away else 'выкл'} — <code>/away текст</code> / <code>/away off</code>\n"
            "🛡 Анти-скам: <code>/scan текст</code>\n"
            "🤖 Автоответчик по словам: <code>/autoreply слово ответ</code>")
    rows = [[_cb("📝 Заметки", "soc:notes", "primary"), _cb("📋 Шаблоны", "soc:tpls", "primary")],
            [_cb("⬅️ Назад", "soc:hub", "primary")]]
    return text, InlineKeyboardMarkup(rows)


async def _social_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    data = query.data.split(":")
    op = data[1] if len(data) > 1 else "hub"

    async def _show(view):
        await query.answer()
        body, kb = view
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass

    if op == "open":
        # Entry from the photo main-menu: send a NEW text message (photo caption
        # can't be edited to text). Optional data[2] picks the section.
        await query.answer()
        section = data[2] if len(data) > 2 else "hub"
        view = {"clan": _clan_view, "profile": None, "games": _games_view,
                "hub": _social_hub_view}.get(section, _social_hub_view)
        if section == "profile":
            sn = storage.user_display(uid)
            disp = ("@" + sn[1]) if sn[1] else (sn[0] or "Ты")
            body, kb = (_profile_text(storage, uid, disp),
                        InlineKeyboardMarkup([[_cb("🔄", "soc:profile", "primary"),
                                               _cb("⬅️ Меню", "soc:hub", "primary")]]))
        else:
            body, kb = view(storage, uid)
        await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        return
    if op == "hub":
        await _show(_social_hub_view(storage, uid))
        return
    if op == "econ":
        await _show(_econ_view(storage, uid))
        return
    if op == "work":
        await query.answer(_do_work(storage, uid), show_alert=True)
        await _show(_econ_view(storage, uid))
        return
    if op == "crime":
        await query.answer(_do_crime(storage, uid), show_alert=True)
        await _show(_econ_view(storage, uid))
        return
    if op == "buy":
        await _show(_buycoins_view(storage, uid))
        return
    if op == "buycoins":
        bed = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        await query.answer(_do_buycoins(storage, uid, bed), show_alert=True)
        await _show(_buycoins_view(storage, uid))
        return
    if op == "bank":
        await _show(_bank_view(storage, uid))
        return
    if op in ("bankdep", "bankwd"):
        spec = data[2] if len(data) > 2 else "0"
        if op == "bankdep":
            amt = storage.get_coins(uid) if spec == "all" else (int(spec) if spec.isdigit() else 0)
            ok = storage.bank_deposit(uid, amt) if amt > 0 else False
            await query.answer(f"🏦 Внёс {amt}." if ok else "Не хватает монет.", show_alert=True)
        else:
            amt = storage.get_bank(uid) if spec == "all" else (int(spec) if spec.isdigit() else 0)
            ok = storage.bank_withdraw(uid, amt) if amt > 0 else False
            await query.answer(f"🏦 Снял {amt}." if ok else "В банке столько нет.", show_alert=True)
        await _show(_bank_view(storage, uid))
        return
    if op == "farm":
        await _show(_farm_view(storage, uid))
        return
    if op == "farmcollect":
        await query.answer(_do_farm_collect(storage, uid), show_alert=True)
        await _show(_farm_view(storage, uid))
        return
    if op == "farmbuy":
        await query.answer(_do_farm_buy(storage, uid), show_alert=True)
        await _show(_farm_view(storage, uid))
        return
    if op == "games":
        await _show(_games_view(storage, uid))
        return
    if op == "flip":
        bet = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        await query.answer(_do_flip(storage, uid, bet), show_alert=True)
        await _show(_games_view(storage, uid))
        return
    if op == "rps":
        choice = data[2] if len(data) > 2 else ""
        bet = int(data[3]) if len(data) > 3 and data[3].isdigit() else 0
        await query.answer(_do_rps(storage, uid, choice, bet), show_alert=True)
        await _show(_games_view(storage, uid))
        return
    if op == "clan":
        await _show(_clan_view(storage, uid))
        return
    if op == "clanlist":
        cl = storage.list_clans(15)
        if cl:
            body = "🏰 <b>Кланы</b> — вступить: <code>/clan join id</code>\n" + "\n".join(
                f"{c['emblem']} <b>{html.escape(c['name'])}</b> — ур.{_clan_level(c['xp'])}, 👥{c['members']} "
                f"(id {c['id']})" for c in cl)
        else:
            body = "Кланов пока нет. Создай: /clan create Имя"
        await query.answer()
        try:
            await query.edit_message_text(body, parse_mode="HTML",
                                          reply_markup=InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:clan", "primary")]]))
        except Exception:
            pass
        return
    if op == "clanmembers":
        c = storage.clan_of(uid)
        if not c:
            await query.answer("Ты не в клане.", show_alert=True)
            return
        rows = storage.clan_members(c["id"])
        lines = [f"{c['emblem']} <b>{html.escape(c['name'])}</b> — состав:"]
        for m in rows[:40]:
            nm, un = storage.user_display(m["user_id"])
            who = ("@" + un) if un else (nm or str(m["user_id"]))
            lines.append(f"{'👑' if m['role']=='leader' else '•'} {html.escape(str(who))} — вклад {m['contributed']}")
        await query.answer()
        try:
            await query.edit_message_text("\n".join(lines), parse_mode="HTML",
                                          reply_markup=InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:clan", "primary")]]))
        except Exception:
            pass
        return
    if op == "clandep":
        n = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        ok, res = storage.clan_deposit(uid, n, storage.current_week()) if n > 0 else (False, "x")
        if ok:
            storage.add_gxp(uid, n)
            _aura_event(storage, uid, min(n, 20))
            await query.answer(f"💎 Вложено {n} BED в казну клана!", show_alert=True)
        else:
            await query.answer({"noclan": "Ты не в клане.", "funds": "Не хватает BED."}.get(res, "Не вышло."),
                               show_alert=True)
        await _show(_clan_view(storage, uid))
        return
    if op == "clanreqs":
        c = storage.clan_of(uid)
        if not c or c["role"] not in ("leader", "officer"):
            await query.answer("Только вождь/офицер.", show_alert=True)
            return
        reqs = storage.clan_requests(c["id"])
        if not reqs:
            body = "📨 Заявок нет."
        else:
            lines = ["📨 <b>Заявки</b> (одобрить: /clan accept @ник):"]
            for r in reqs[:30]:
                nm, un = storage.user_display(r["user_id"])
                lines.append(f"• {('@'+un) if un else (nm or r['user_id'])}")
            body = "\n".join(lines)
        await query.answer()
        try:
            await query.edit_message_text(body, parse_mode="HTML",
                                          reply_markup=InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:clan", "primary")]]))
        except Exception:
            pass
        return
    if op == "clanupg":
        ok, res = storage.clan_upgrade(uid, config.CLAN_UPGRADE_COST_BED)
        if ok:
            await query.answer(f"🏗 Клан улучшен до уровня {res}!", show_alert=True)
        elif isinstance(res, tuple):
            await query.answer(f"Нужно {res[1]} BED в казне.", show_alert=True)
        else:
            await query.answer("Только вождь.", show_alert=True)
        await _show(_clan_view(storage, uid))
        return
    if op == "clanwar":
        n = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        ok, res = storage.clan_warstake(uid, n, storage.current_week()) if n > 0 else (False, "x")
        if ok:
            await query.answer(f"⚔️ Поставлено {n} BED в котёл войны!", show_alert=True)
        else:
            await query.answer({"notleader": "Только вождь.", "funds": "В казне столько нет."}.get(res, "Не вышло."),
                               show_alert=True)
        await _show(_clan_view(storage, uid))
        return
    if op == "clanleave":
        ok, err = storage.leave_clan(uid)
        await query.answer("🚪 Ты вышел." if ok else
                           {"leader": "Вождь не может выйти (распусти: /clan disband).",
                            "noclan": "Ты не в клане."}.get(err, "Не вышло."), show_alert=True)
        await _show(_clan_view(storage, uid))
        return
    if op == "profile":
        sn = storage.user_display(uid)
        disp = ("@" + sn[1]) if sn[1] else (sn[0] or "Ты")
        await _show((_profile_text(storage, uid, disp),
                     InlineKeyboardMarkup([[_cb("🔄", "soc:profile", "primary"), _cb("⬅️ Назад", "soc:hub", "primary")]])))
        return
    if op == "love":
        await _show(_love_view(storage, uid))
        return
    if op in ("love_kiss", "love_hug", "love_gift"):
        kind = op.split("_", 1)[1]
        await query.answer(_do_interaction(storage, uid, kind), show_alert=True)
        await _show(_love_view(storage, uid))
        return
    if op == "rings":
        await _show(_rings_view(storage, uid))
        return
    if op == "ringbuy":
        lv = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        await query.answer(_do_ring_buy(storage, uid, lv), show_alert=True)
        await _show(_rings_view(storage, uid))
        return
    if op == "cbank":
        await _show(_cbank_view(storage, uid))
        return
    if op in ("cbankdep", "cbankwd"):
        cp = storage.couple_of(uid)
        if not cp:
            await query.answer("Ты не в браке 💔", show_alert=True)
            return
        spec = data[2] if len(data) > 2 else "0"
        if op == "cbankdep":
            amt = storage.get_coins(uid) if spec == "all" else (int(spec) if spec.isdigit() else 0)
            ok = storage.couple_bank_deposit(cp["pair"], uid, amt) if amt > 0 else False
            await query.answer(f"🏦 Внёс {amt} в семейный банк." if ok else "Не хватает монет.", show_alert=True)
        else:
            amt = cp["bank"] if spec == "all" else (int(spec) if spec.isdigit() else 0)
            ok = storage.couple_bank_withdraw(cp["pair"], uid, amt) if amt > 0 else False
            await query.answer(f"🏦 Снял {amt}." if ok else "В банке столько нет.", show_alert=True)
        await _show(_cbank_view(storage, uid))
        return
    if op == "marryok":
        proposer = storage.get_setting(f"marryreq:{uid}")
        if proposer and proposer.isdigit() and not storage.spouse_of(uid) and not storage.spouse_of(int(proposer)):
            storage.marry(uid, int(proposer))
            storage.set_setting(f"marryreq:{uid}", "")
            await query.answer("💞 Поздравляем с браком!", show_alert=True)
            try:
                await context.bot.send_message(int(proposer), "💞 Твоё предложение приняли! Вы в браке 💍")
            except Exception:
                pass
        else:
            await query.answer("Предложение неактуально.", show_alert=True)
        await _show(_love_view(storage, uid))
        return
    if op == "divorce":
        sp = storage.divorce(uid)
        await query.answer("💔 Развод оформлен." if sp else "Ты не в браке.", show_alert=True)
        if sp:
            try:
                await context.bot.send_message(sp, "💔 С тобой развелись.")
            except Exception:
                pass
        await _show(_love_view(storage, uid))
        return
    if op == "tools":
        await _show(_tools_view(storage, uid))
        return
    if op == "notes":
        ns = storage.list_notes(uid)
        body = ("📝 <b>Заметки</b>\n" + "\n".join(f"#{n['id']} — {html.escape(n['text'][:80])}" for n in ns[:40])
                + "\n\nДобавить: <code>/note текст</code> · удалить: <code>/delnote id</code>") if ns else \
               "📝 Заметок нет. Добавь: <code>/note текст</code>"
        await query.answer()
        try:
            await query.edit_message_text(body, parse_mode="HTML",
                                          reply_markup=InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:tools", "primary")]]))
        except Exception:
            pass
        return
    if op == "tpls":
        ts = storage.list_templates(uid)
        body = ("📋 <b>Шаблоны</b>: " + ", ".join(f"<code>{html.escape(t)}</code>" for t in ts)
                if ts else "📋 Шаблонов нет.") + "\n\nСоздать: <code>/tpl save имя текст</code>"
        await query.answer()
        try:
            await query.edit_message_text(body, parse_mode="HTML",
                                          reply_markup=InlineKeyboardMarkup([[_cb("⬅️ Назад", "soc:tools", "primary")]]))
        except Exception:
            pass
        return
    await query.answer("Кнопка устарела 🔄", show_alert=False)
    await _show(_social_hub_view(storage, uid))


async def _aura_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    data = query.data.split(":")
    op = data[1] if len(data) > 1 else "home"

    async def _show(view):
        await query.answer()
        body, kb = view
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass

    if op == "open":  # entry from a photo message → new text message
        await query.answer()
        body, kb = _aura_view(storage, uid)
        await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        return
    if op == "home":
        await _show(_aura_view(storage, uid))
        return
    if op == "roll":
        await query.answer(_do_aura_roll(storage, uid), show_alert=True)
        await _show(_aura_view(storage, uid))
        return
    if op == "board":
        await _show((_aura_board_text(storage, uid),
                     InlineKeyboardMarkup([[_cb("⬅️ Назад", "aura:home", "primary")]])))
        return
    if op == "optin":
        storage.set_aura_board(uid, True)
        storage.set_setting(f"auranoask:{uid}", "1")  # already decided; stop daily asking
        await query.answer("✅ Ты в аура-лидерборде!", show_alert=True)
        await _show((_aura_board_text(storage, uid),
                     InlineKeyboardMarkup([[_cb("⬅️ Назад", "aura:home", "primary")]])))
        return
    if op == "optout":
        storage.set_aura_board(uid, False)
        storage.set_setting(f"auranoask:{uid}", "1")
        await query.answer("🚫 Ты вне лидерборда.", show_alert=True)
        await _show(_aura_view(storage, uid))
        return
    # Daily prompt answers
    if op == "yes":  # aura:yes — opt into leaderboard from the daily prompt
        storage.set_aura_board(uid, True)
        storage.set_setting(f"auranoask:{uid}", "1")
        await query.answer("✅ Ты в аура-лидерборде!")
        try:
            await query.edit_message_text(
                _aura_board_text(storage, uid), parse_mode="HTML",
                reply_markup=InlineKeyboardMarkup([[_cb("🗿 Моя аура", "aura:open", "primary")]]))
        except Exception:
            pass
        return
    if op == "no":  # aura:no — don't ask again
        storage.set_aura_board(uid, False)
        storage.set_setting(f"auranoask:{uid}", "1")
        await query.answer("Ок, больше не спрошу.")
        try:
            await query.edit_message_text("👌 Ок, в аура-лидерборд не добавляю. Передумаешь — /aura → «В лидерборд».")
        except Exception:
            pass
        return
    await query.answer()
    await _show(_aura_view(storage, uid))


async def _id_callback(query, context, storage: Storage) -> None:
    uid = query.from_user.id
    data = query.data.split(":")
    op = data[1]
    storage.ensure_player_id(uid, config.ID_MAX_VALUE, _id_cool_chance(storage, uid), elite=storage.is_ultra(uid))

    async def render_home():
        body, kb = _id_home_view(storage, uid)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass

    if op == "open":
        await query.answer()
        body, kb = _id_home_view(storage, uid)
        await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        return
    if op == "home":
        await query.answer()
        await render_home()
        return
    async def _show(view):
        await query.answer()
        body, kb = view
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass

    if op == "sets":
        await _show(_id_sets_view(storage, uid))
        return
    if op == "fuse":
        await _show(_id_fuse_view(storage, uid))
        return
    if op == "fusego":
        n = int(data[2]) if len(data) > 2 and data[2].isdigit() else config.ID_FUSE_COOL
        elite = n >= config.ID_FUSE_ELITE
        new, err = storage.fuse_ids(uid, n, config.ID_MAX_VALUE, elite=elite)
        if new:
            storage.id_add_xp(new, 25)
            _aura_event(storage, uid, {"legendary": 5, "meme": 4, "mythic": 6}.get(idrarity.tier(new), 1))
            cls = idrarity.classify(new)
            await query.answer(f"🔗 Сжёг {n} → {cls['emoji']} {new} ({cls['name']})!", show_alert=True)
        elif err == "need":
            await query.answer(f"Нужно минимум {n} свободных ID (не 🔒/аукцион/аренда).", show_alert=True)
        else:
            await query.answer("Не удалось (нет места).", show_alert=True)
        await _show(_id_fuse_view(storage, uid))
        return
    if op == "radar":
        await _show(_id_radar_view(storage, uid))
        return
    if op == "swaps":
        await _show(_id_swaps_view(storage, uid))
        return
    if op == "swapok":
        sid = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        sw = storage.get_swap(sid)
        if not sw or sw["to_user"] != uid:
            await query.answer("Предложение неактуально.", show_alert=True)
        elif storage.count_ids(uid) >= _id_limit(storage, uid):
            await query.answer("Нет свободного слота под получаемый ID.", show_alert=True)
        else:
            ok, info = storage.accept_swap(sid, uid, _id_limit(storage, sw["from_user"]), _id_limit(storage, uid))
            if ok:
                await query.answer(f"✅ Обмен! Твой {info['give_pid']} ↔ отдан {info['want_pid']}.", show_alert=True)
                try:
                    await context.bot.send_message(
                        info["from_user"], f"🔄 Обмен состоялся: ты получил ID <b>{info['want_pid']}</b>, "
                        f"отдал <b>{info['give_pid']}</b>.", parse_mode="HTML")
                except Exception:
                    pass
            else:
                await query.answer({"funds": "У предлагающего не хватает BED на доплату.",
                                    "stale": "Один из ID уже недоступен.",
                                    "busy": "ID занят (аукцион/аренда)."}.get(info, "Не вышло."),
                                   show_alert=True)
        await _show(_id_swaps_view(storage, uid))
        return
    if op == "swapno":
        sid = int(data[2]) if len(data) > 2 and data[2].isdigit() else 0
        storage.cancel_swap(sid, uid)
        await query.answer("Отклонено.")
        await _show(_id_swaps_view(storage, uid))
        return
    if op == "rentmenu":
        await _show(_id_rent_menu_view(storage, uid))
        return
    if op == "card":
        await _show(_id_card_view(storage, uid, context.bot.username))
        return
    if op == "qr":
        pid = data[2] if len(data) > 2 else None
        link = f"https://t.me/{context.bot.username}?start=id_{pid}" if pid else f"https://t.me/{context.bot.username}"
        await query.answer()
        photo = _make_qr(link)
        if photo:
            try:
                await context.bot.send_photo(query.message.chat_id, photo,
                                             caption=f"🔳 QR визитки ID {pid}\n{link}")
                return
            except Exception:
                pass
        await context.bot.send_message(query.message.chat_id, f"🔗 Ссылка-визитка ID {pid}:\n{link}",
                                       disable_web_page_preview=True)
        return
    if op == "buynow":
        pid = data[2] if len(data) > 2 else None
        if storage.count_ids(uid) >= _id_limit(storage, uid):
            await query.answer("Нет свободного слота ID — освободи или докупи.", show_alert=True)
            return
        ok, info = storage.buy_now_purchase(pid, uid)
        if ok:
            await query.answer(f"⚡ Куплено ID {pid} за {info['amount']} BED!", show_alert=True)
            try:
                await context.bot.send_message(info["seller"],
                    f"⚡ Твой ID <b>{pid}</b> купили сразу за {info['amount']} BED!", parse_mode="HTML")
                if info.get("refunded"):
                    await context.bot.send_message(info["refunded"],
                        f"↩️ Лот ID {pid} выкупили — твоя ставка возвращена.")
            except Exception:
                pass
            await render_home()
        else:
            await query.answer({"funds": "Не хватает BED.", "ended": "Лот закрыт.",
                                "own": "Это твой лот.", "nobuynow": "Тут нет «купить сразу».",
                                "gone": "Лот пропал."}.get(info, "Не вышло."), show_alert=True)
        return
    if op == "autobidhint":
        pid = data[2] if len(data) > 2 else ""
        await query.answer(f"Отправь: /autobid {pid} макс — бот будет добивать ставку за тебя до этой суммы.",
                           show_alert=True)
        return
    if op == "anonhint":
        pid = data[2] if len(data) > 2 else ""
        await query.answer(f"Отправь: /msgid {pid} текст — доставлю владельцу анонимно.", show_alert=True)
        return
    if op in ("buy", "buy5", "buyn"):
        want = 1 if op == "buy" else 5 if op == "buy5" else (int(data[2]) if len(data) > 2 and data[2].isdigit() else 1)
        pids, err = _do_id_buy_n(storage, uid, want)
        if pids:
            preview = ", ".join(pids[:8]) + (f" …(+{len(pids) - 8})" if len(pids) > 8 else "")
            await query.answer(f"🆕 Куплено {len(pids)} ID: {preview}", show_alert=True)
        elif err == "limit":
            await query.answer(f"Лимит ID ({_id_limit(storage, uid)}) достигнут — докупи слоты.", show_alert=True)
        else:
            await query.answer("Не хватает BED.", show_alert=True)
        await render_home()
        return
    if op == "slots":
        want = int(data[2]) if len(data) > 2 and data[2].isdigit() else 1
        bought, err = _do_buy_slots(storage, uid, want)
        if bought:
            await query.answer(f"📦 +{bought} слот(ов). Лимит: {_id_limit(storage, uid)}", show_alert=True)
        else:
            await query.answer(f"Не хватает BED (нужно {want * config.ID_SLOT_PRICE}).", show_alert=True)
        await render_home()
        return
    page = int(data[2]) if len(data) > 2 and str(data[2]).isdigit() else 0
    if op == "sellmenu":
        await query.answer()
        body, kb = _id_sellmenu_view(storage, uid, page)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "sellone":
        ok, reason = _do_id_sell(storage, uid, data[2])
        if ok:
            await query.answer(f"Продано ID {data[2]}.")
            await _notify_wishers(context, storage, data[2], reason="освободился", exact_only=True)
        elif reason == "locked":
            await query.answer("🔒 ID заложен — сними замок.", show_alert=True)
        elif reason == "auction":
            await query.answer("🏷 ID на аукционе — сначала сними его (/unlistid ID).", show_alert=True)
        elif reason == "rented":
            await query.answer("🏠 ID в аренде — продать нельзя.", show_alert=True)
        elif reason == "last":
            await query.answer("🚫 Нельзя продать последний ID.", show_alert=True)
        else:
            await query.answer("Не твой ID.")
        await render_home()
        return
    if op == "listmenu":
        await query.answer()
        body, kb = _id_listmenu_view(storage, uid, page)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "listpick":
        pid = data[2]
        appr = idrarity.appraise(pid, config.ID_BUY_COST)
        cls = idrarity.classify(pid)
        prices = sorted(set(config.ID_LIST_PRICES + [appr]))
        rows = [[InlineKeyboardButton(
            f"старт {pr} BED" + (" 💎 оценка" if pr == appr else ""),
            callback_data=f"id:listat:{pid}:{pr}")] for pr in prices]
        rows.append([InlineKeyboardButton("⬅️ Назад", callback_data="id:home")])
        await query.answer()
        try:
            await query.edit_message_text(
                f"📤 <b>ID {pid}</b> {cls['emoji']} {cls['name']}\n"
                f"💎 Рыночная оценка: <b>~{appr} BED</b>\n"
                f"Выбери стартовую ставку (торги {config.AUCTION_DURATION_HOURS} ч):",
                parse_mode="HTML", reply_markup=InlineKeyboardMarkup(rows))
        except Exception:
            pass
        return
    if op == "listat":
        pid, price = data[2], int(data[3])
        ok, msg = _do_list_auction(storage, uid, pid, price)
        await query.answer(msg[:190], show_alert=True)
        if ok:
            await _notify_wishers(context, storage, pid)
        await render_home()
        return
    if op == "auction":
        await query.answer()
        body, kb = _id_auction_view(storage, uid, page)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "lot":
        await query.answer()
        body, kb = _id_lot_view(storage, uid, data[2])
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "bid":
        pid, amount = data[2], int(data[3])
        if storage.count_ids(uid) >= _id_limit(storage, uid):
            await query.answer("Нет свободных слотов ID — освободи или докупи.", show_alert=True)
            return
        ok, info = await _place_bid(context, storage, uid, pid, amount)
        await query.answer(re.sub("<[^>]+>", "", info)[:190], show_alert=True)
        body, kb = _id_lot_view(storage, uid, pid)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "locks":
        await query.answer()
        body, kb = _id_locks_view(storage, uid, page)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "lock":
        pid = data[2]
        lpage = int(data[3]) if len(data) > 3 and str(data[3]).isdigit() else 0
        if storage.id_owner(pid) == uid:
            storage.set_id_lock(pid, uid, not storage.is_id_locked(pid))
            await query.answer("🔒 Заложен" if storage.is_id_locked(pid) else "🔓 Снят")
        else:
            await query.answer("Не твой ID.")
        body, kb = _id_locks_view(storage, uid, lpage)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "sellall":
        sold, earned = storage.sell_all_ids(uid, config.ID_SELL_PRICE, keep_at_least=1)
        await query.answer(
            f"💰 Продано {sold} ID за {earned} BED." if sold else "Нечего продавать (всё заложено).",
            show_alert=True)
        await render_home()
        return
    if op == "cancel":
        ok = storage.cancel_auction(data[2], uid)
        await query.answer("Снято с аукциона." if ok else "Нельзя снять (уже есть ставка).",
                           show_alert=True)
        body, kb = _id_auction_view(storage, uid)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    if op == "accept":
        a = storage.get_auction(data[2])
        if not a or a["seller_id"] != uid:
            await query.answer("Это не твой лот.", show_alert=True)
            return
        if a["bidder"] is None:
            await query.answer("Ставок ещё нет — забирать нечего.", show_alert=True)
            return
        res = storage.settle_auction(data[2])
        if res and res.get("winner"):
            await query.answer(f"✅ Продано за {res['amount']} BED!", show_alert=True)
            try:
                await context.bot.send_message(
                    res["winner"], f"🏆 Продавец закрыл аукцион — ID <b>{data[2]}</b> твой "
                                   f"за {res['amount']} BED!", parse_mode="HTML")
            except Exception:
                pass
        else:
            await query.answer("Лот уже закрыт.", show_alert=True)
        body, kb = _id_auction_view(storage, uid)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
        return
    # Unknown/stale op (e.g. a button from an older version) — always answer so
    # the client never shows an endless spinner, then refresh the ID home.
    await query.answer("Кнопка устарела, обновил 🔄", show_alert=False)
    await render_home()


_URL_RE = re.compile(r"https?://[^\s]+", re.IGNORECASE)

# Creator-partnership kinds: post about the bot somewhere, get a premium promo.
PARTNER_KINDS = {
    "tiktok": {
        "emoji": "🎬", "title": "TikTok", "where": "TikTok", "domain": "tiktok.com",
        "metric": "просмотры и лайки",
    },
    "tgchannel": {
        "emoji": "📢", "title": "Пост в ТГ-канале", "where": "телеграм-канале",
        "domain": "t.me", "metric": "просмотры (охват)",
    },
}


def _partner_intro(kind: str) -> str:
    k = PARTNER_KINDS[kind]
    return (
        f"{k['emoji']} <b>Партнёрка: {k['title']}</b>\n\n"
        f"Сделал пост про бота в {k['where']} — получи промокод на премиум! 💎\n\n"
        "<b>Как участвовать:</b>\n"
        f"1️⃣ Выложи пост про Bed Dialog в {k['where']}\n"
        "2️⃣ Пришли <b>одним сообщением</b>:\n"
        f"   • 📸 <b>скриншот</b>, где видно {k['metric']}\n"
        f"   • 🔗 <b>ссылку</b> на пост — в подписи к фото\n"
        "3️⃣ Админ проверит — и тебе придёт промокод на премиум 🎁\n\n"
        "<i>Отправь скрин с ссылкой в подписи сейчас. Отмена — /cancel</i>"
    )


async def _submit_partner(message, context, storage: Storage, body: str,
                          photo_file_id, kind: str) -> None:
    """Handle a creator-partnership submission (screenshot + link)."""
    k = PARTNER_KINDS[kind]
    uid = message.from_user.id
    link_m = _URL_RE.search(body or "")
    # Both a screenshot and a link are required.
    if not photo_file_id or not link_m:
        missing = []
        if not photo_file_id:
            missing.append(f"📸 скриншот ({k['metric']})")
        if not link_m:
            missing.append("🔗 ссылку в подписи")
        context.bot_data.setdefault("support_await", {})[uid] = kind
        await message.reply_text(
            "⚠️ Нужно прислать в одном сообщении: " + " и ".join(missing) +
            ".\nПопробуй ещё раз (скрин + ссылка в подписи). Отмена — /cancel")
        return
    link = link_m.group(0)
    name, username = _display_name(message)
    sub_id = storage.create_tiktok_sub(
        user_id=uid, chat_id=message.chat_id, name=name, username=username,
        link=link, photo_file_id=photo_file_id, kind=kind)
    await message.reply_text(
        f"✅ Заявка #{sub_id} отправлена на проверку! Как только админ одобрит — "
        f"тебе придёт промокод на премиум. Спасибо за поддержку! {k['emoji']}💜")
    domain_ok = k["domain"] in link.lower()
    warn = "" if domain_ok else f"\n⚠️ Ссылка не похожа на {k['title']} — проверьте вручную."
    caption = (f"{k['emoji']} <b>Заявка «{k['title']}» #{sub_id}</b>\n"
               f"👤 {formatting.format_sender(name, username)}\n🆔 {uid}\n"
               f"🔗 {html.escape(link)}{warn}\n\n"
               f"Проверьте {k['metric']} на скрине и выдайте награду.")
    kb = InlineKeyboardMarkup([[
        InlineKeyboardButton("✅ Одобрить", callback_data=f"tt:ok:{sub_id}"),
        InlineKeyboardButton("❌ Отклонить", callback_data=f"tt:no:{sub_id}"),
    ]])
    for admin_id in admin.admin_ids_with(storage, "premium"):
        try:
            await context.bot.send_photo(chat_id=admin_id, photo=photo_file_id,
                                         caption=caption[:1024], parse_mode="HTML",
                                         reply_markup=kb)
        except Exception:
            logger.exception("Failed to notify admin %s about partner sub %s", admin_id, sub_id)


async def _reply_chunks(message, body: str, limit: int = 3800) -> None:
    """Send a long reply split into Telegram-sized chunks (HTML)."""
    while body:
        chunk, body = body[:limit], body[limit:]
        if body:
            cut = chunk.rfind("\n")
            if cut > limit // 2:
                body, chunk = chunk[cut + 1:] + body, chunk[:cut]
        await message.reply_text(chunk, parse_mode="HTML")


def _parse_cmd_spec(rest: str):
    """Parse the body of /create after the name.
    Returns (action, target, param, body). action=None on unknown action.
    Plain text (no leading '!') → ('text','self',None,rest)."""
    rest = rest.strip()
    if not rest.startswith("!"):
        return "text", "self", None, rest
    toks = rest[1:].split()
    if not toks:
        return "text", "self", None, ""
    action = toks[0].lower()
    if not cmdengine.valid_action(action):
        return None, None, None, None
    idx = 1
    target = "self"
    if idx < len(toks) and cmdengine.valid_target(toks[idx].lower()):
        target = toks[idx].lower()
        idx += 1
    param = None
    if action == "repeat" and idx < len(toks) and toks[idx].isdigit():
        param = toks[idx]
        idx += 1
    body = " ".join(toks[idx:])
    return action, target, param, body


def _render_cmd_editor(spec: dict):
    """(text, keyboard) for the /editcmd inline editor. Buttons cycle the
    action and target through their lists — no typing needed."""
    name = spec["name"]
    action, target = spec["action"], spec["target"]
    em_a, da = cmdengine.ACTIONS.get(action, ("💬", "текст"))
    em_t, dt = cmdengine.TARGETS.get(target, ("✍️", "своё"))
    body = html.escape((spec.get("text") or "")[:200]) or "<i>—</i>"
    txt = (f"✏️ <b>Редактор</b> <code>.{html.escape(name)}</code>\n\n"
           f"⚙️ Действие: {em_a} <b>{action}</b> — {da}\n"
           f"🎯 Цель: {em_t} <b>{target}</b> — {dt}\n"
           f"💬 Текст: {body}\n\n"
           f"Кнопки переключают действие/цель. Текст меняй так:\n"
           f"<code>/create {html.escape(name)} !{action} {target} новый текст</code>")
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton(f"⚙️ {action} ⏭", callback_data=f"cmded:{name}:act"),
         InlineKeyboardButton(f"🎯 {target} ⏭", callback_data=f"cmded:{name}:tgt")],
        [InlineKeyboardButton("🗑 Удалить команду", callback_data=f"cmded:{name}:del")],
    ])
    return txt, kb


async def handle_pre_checkout_query(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await context.bot.answer_pre_checkout_query(update.pre_checkout_query.id, ok=True)


async def handle_direct_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    message = update.message
    storage: Storage = context.bot_data["storage"]

    if (
        message.from_user
        and not admin.is_admin(storage, message.from_user.id)
        and storage.is_blacklisted(message.from_user.id)
    ):
        return

    # Rate limit: protect the bot from command floods (admins exempt).
    if (
        message.from_user
        and not admin.is_admin(storage, message.from_user.id)
        and not message.successful_payment
        and _rate_limited(context, message.from_user.id)
    ):
        return

    was_known = storage.user_exists(message.from_user.id) if message.from_user else True
    if message.from_user:
        name, username = _display_name(message)
        storage.upsert_user(message.from_user.id, name, username)

    if message.successful_payment:
        payload = message.successful_payment.invoice_payload or ""
        parts = payload.split(":")
        # BedCoin purchase delivered on-chain to the buyer's TON wallet.
        if parts and parts[0] == "bedchain" and len(parts) >= 3 and parts[1].isdigit():
            amount = int(parts[1])
            address = ":".join(parts[2:])  # raw addrs contain a colon (0:...)
            bedcoin.record_sale(storage, amount)
            await message.reply_text(f"⏳ Оплата получена. Отправляю {amount} BED на\n{address} …")
            try:
                tx_hash = await ton.send_bed(address, amount, comment="BedCoin purchase")
                await message.reply_text(
                    f"✅ Отправлено {amount} BED на ваш кошелёк!\n"
                    f"Транзакция принята сетью TON. Монеты придут в течение минуты."
                )
                logger.info("bedchain delivered %s BED to %s tx=%s", amount, address, tx_hash)
            except Exception:
                logger.exception("bedchain delivery failed for %s", message.from_user.id)
                new_bal = storage.add_bed(message.from_user.id, amount)
                await message.reply_text(
                    "⚠️ Не удалось отправить on-chain — зачислил "
                    f"{amount} BED на внутренний баланс (стало {new_bal} BED). "
                    "Вывести можно из «Кошелька»."
                )
            return
        # BedCoin purchase: credit balance and nudge the demand price up.
        if parts and parts[0] == "bed" and len(parts) >= 3 and parts[2].isdigit():
            amount = int(parts[2])
            new_bal = storage.add_bed(message.from_user.id, amount)
            bedcoin.record_sale(storage, amount)
            await message.reply_text(
                f"✅ Куплено {amount} BED! Баланс: {new_bal} BED.\n"
                f"📈 Новый курс: {bedcoin.fmt_price(storage)}⭐ за BED."
            )
            return
        # ULTRA PREMIUM «навсегда» via Stars.
        if parts and parts[0] == "ultra" and len(parts) >= 3 and parts[2] == "forever":
            storage.grant_ultra_forever(message.from_user.id)
            await message.reply_text(
                "🔱♾ <b>ULTRA PREMIUM НАВСЕГДА активирован!</b>\n"
                "Топ-тариф теперь твой без ограничений по времени. 🎉\n"
                "Открой панель: /menu → 🔱 ULTRA PREMIUM",
                parse_mode="HTML",
            )
            return
        # ULTRA PREMIUM purchase via Stars.
        if parts and parts[0] == "ultra" and len(parts) >= 3 and parts[2].isdigit():
            days = int(parts[2])
            until_ts = storage.grant_ultra_days(message.from_user.id, days)
            await message.reply_text(
                f"🔱 <b>ULTRA PREMIUM активирован!</b> На {days} дн. — до {_fmt_premium(until_ts)}.\n"
                "Открой панель: /menu → 🔱 ULTRA PREMIUM",
                parse_mode="HTML",
            )
            return
        days = config.PREMIUM_DURATION_DAYS
        if len(parts) >= 3 and parts[2].isdigit():
            days = int(parts[2])
        until_ts = storage.grant_premium_days(message.from_user.id, days)
        until_str = _fmt_premium(until_ts)
        await message.reply_text(f"✅ Премиум на {days} дн. активирован до {until_str}.")
        # Affiliate: reward the referrer who invited this paying user.
        referrer = storage.get_referrer_of(message.from_user.id)
        if referrer and referrer != message.from_user.id:
            bonus = days * config.AFFILIATE_PERCENT // 100
            if bonus > 0:
                storage.grant_premium_days(referrer, bonus)
                storage.add_partner_payment(referrer, message.from_user.id, bonus)
                try:
                    await context.bot.send_message(
                        chat_id=referrer,
                        text=f"🤝 Ваш приглашённый оплатил премиум — вам начислено "
                             f"{bonus} дн. по партнёрке!",
                    )
                except Exception:
                    pass
        return

    text = message.text or ""

    # If the user started a BED withdrawal, capture their address+amount reply.
    wd_await = context.bot_data.setdefault("bed_wd_await", set())
    if (
        message.from_user
        and message.from_user.id in wd_await
        and text
        and (not text.startswith("/") or text.startswith("/cancel"))
    ):
        await _process_bed_withdraw(message, context)
        return
    if message.from_user and message.from_user.id in wd_await and text.startswith("/"):
        wd_await.discard(message.from_user.id)  # any other command aborts the flow

    # Buy-to-wallet: capture the destination TON address the user sends.
    chain_await = context.bot_data.setdefault("bed_chain_await", set())
    if (
        message.from_user
        and message.from_user.id in chain_await
        and text
        and (not text.startswith("/") or text.startswith("/cancel"))
    ):
        await _process_bed_chain_address(message, context)
        return
    if message.from_user and message.from_user.id in chain_await and text.startswith("/"):
        chain_await.discard(message.from_user.id)

    # BED transfer: capture "ID amount".
    send_await = context.bot_data.setdefault("bed_send_await", set())
    if message.from_user and message.from_user.id in send_await and text:
        uid = message.from_user.id
        if text.startswith("/cancel"):
            send_await.discard(uid)
            await message.reply_text("Отменено.")
            return
        if not text.startswith("/"):
            send_await.discard(uid)
            p = text.split()
            if len(p) != 2 or not p[0].lstrip("-").isdigit() or not p[1].isdigit():
                await message.reply_text("Формат: <code>ID количество</code>. Попробуйте снова: /menu → Кошелёк.", parse_mode="HTML")
                return
            target, amount = int(p[0]), int(p[1])
            if amount <= 0 or target == uid:
                await message.reply_text("Неверный получатель или сумма.")
                return
            if not storage.transfer_bed(uid, target, amount):
                await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
                return
            await message.reply_text(f"✅ Отправлено {amount} BED пользователю {target}. Баланс: {storage.get_bed(uid)} BED.")
            try:
                await context.bot.send_message(target, f"💸 Вам перевели {amount} BED! Баланс: {storage.get_bed(target)} BED.")
            except Exception:
                pass
            return
        send_await.discard(uid)

    # Conversational support/ask: capture the next message (text or photo) as a ticket.
    support_await = context.bot_data.setdefault("support_await", {})
    if message.from_user and message.from_user.id in support_await:
        body = message.text or message.caption or ""
        if body.strip().startswith("/cancel"):
            support_await.pop(message.from_user.id, None)
            await message.reply_text("Отменено.")
            return
        if body.startswith("/"):
            support_await.pop(message.from_user.id, None)  # other command aborts, let it flow
        else:
            photo_fid = message.photo[-1].file_id if message.photo else None
            if body.strip() or photo_fid:
                kind = support_await.pop(message.from_user.id, "support")
                if kind in PARTNER_KINDS:
                    await _submit_partner(message, context, storage, body, photo_fid, kind)
                else:
                    await _submit_ticket(message, context, storage, body, kind=kind, photo_file_id=photo_fid)
                return

    # If the user tapped "➕ Добавить" in the .troll manager, capture their next
    # messages (text OR media — sticker/photo/кружок/видео/…) as saved items,
    # until they press "Готово" or send a / command.
    awaiting = context.bot_data.setdefault("troll_await", set())
    if message.from_user and message.from_user.id in awaiting and not text.startswith("/"):
        m_kind, m_file_id = media.extract_media(message)
        if text or m_kind:
            uid = message.from_user.id
            limit = _troll_limit(storage, uid)
            count = storage.count_troll_texts(uid)
            if limit is not None and count >= limit:
                awaiting.discard(uid)
                await message.reply_text(
                    f"⚠️ Достигнут лимит {limit}. Удалите что-нибудь или оформите /premium.\n"
                    "Открыть заготовки: /help → .troll"
                )
                return
            if m_kind:
                storage.add_troll_item(uid, m_kind, text=(message.caption or None), file_id=m_file_id)
            else:
                storage.add_troll_item(uid, "text", text=text[:1000])
            count += 1
            limit_str = "∞" if limit is None else str(limit)
            await message.reply_text(
                f"✅ Сохранено ({count}/{limit_str}). Пришлите ещё или откройте /help → .troll, чтобы закончить.",
            )
            return

    # Gate: until the bot is connected via Business, only the connect menu is
    # available. Admins and a few always-allowed commands are exempt.
    if message.from_user:
        uid = message.from_user.id
        is_admin = admin.is_admin(storage, uid)
        connected = storage.get_bcid_for_owner(uid) is not None
        allowed_pre = (
            text.startswith("/start")
            or text.startswith("/support")
            or text.startswith("/suggest")
            or text.startswith("/tiktok")
            or text.startswith("/tgpost")
            or text.startswith("/tgc")
            or text.startswith("/ask")
        )
        if not is_admin and not connected and not allowed_pre:
            await _send_banner(
                context, message.chat_id, BANNER_CONNECT,
                caption="🔌 Сначала подключите бота — тогда откроются все функции.",
                reply_markup=texts.build_intro_keyboard(context.bot.username),
            )
            return

    if text.startswith("/start"):
        # Give every user their first ID on first contact.
        storage.ensure_player_id(message.from_user.id, config.ID_MAX_VALUE, _id_cool_chance(storage, message.from_user.id), elite=storage.is_ultra(message.from_user.id))
        parts = text.split(maxsplit=1)
        payload = parts[1].strip() if len(parts) == 2 else ""
        # Return from the ad-link: grant the reward.
        if payload.startswith("adkey_"):
            await _redeem_adlink(message, context, storage, payload[len("adkey_"):])
            return
        # BED gift-code link.
        if payload.startswith("code_"):
            amount = storage.redeem_bed_code(payload[len("code_"):].upper(), message.from_user.id)
            if amount is None:
                await message.reply_text("❌ Чек недействителен или уже использован.")
            else:
                await message.reply_text(f"🎉 Чек активирован! +{amount} BED. Баланс: {storage.get_bed(message.from_user.id)} BED.")
            return
        # BED payment request: pay_<recipient>_<amount>.
        if payload.startswith("pay_"):
            m = re.match(r"pay_(\d+)_(\d+)$", payload)
            if m:
                to_id, amount = int(m.group(1)), int(m.group(2))
                uid = message.from_user.id
                if to_id == uid:
                    await message.reply_text("Это ваш собственный запрос 🙂")
                elif storage.transfer_bed(uid, to_id, amount):
                    await message.reply_text(f"✅ Оплачено {amount} BED. Баланс: {storage.get_bed(uid)} BED.")
                    try:
                        await context.bot.send_message(to_id, f"💳 Ваш запрос на {amount} BED оплачен! Баланс: {storage.get_bed(to_id)} BED.")
                    except Exception:
                        pass
                else:
                    await message.reply_text(f"❌ Недостаточно BED для оплаты {amount}. Баланс: {storage.get_bed(uid)} BED.")
            return
        # ID business-card deep link: id_<pid>
        if payload.startswith("id_"):
            pid = _norm_pid(payload[3:])
            if pid:
                await _id_card_public(message, context, storage, pid)
            return
        # 🎁 Creator giveaway deep link: give_<gid>
        if payload.startswith("give_") and payload[5:].isdigit():
            body, kb = _giveaway_card(storage, int(payload[5:]), context.bot.username)
            if body:
                await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
            else:
                await message.reply_text("🎁 Этот розыгрыш не найден или уже завершён.")
            return
        # 🎁 Subscriber promo deep link: ?start=sale
        if payload == "sale":
            if not config.SUBSCRIBE_CHANNEL:
                await message.reply_text("🎁 Акция пока не запущена. Загляни позже!")
            else:
                await message.reply_text(
                    f"🎁 <b>Премиум на {config.SUB_PROMO_DAYS} дней за "
                    f"{config.SUB_PROMO_STARS}⭐</b> — только для подписчиков канала!\n\n"
                    f"Обычная цена — {config.PREMIUM_STARS_PRICE}⭐, для подписчиков — "
                    f"всего {config.SUB_PROMO_STARS}⭐.\n\n"
                    "1️⃣ Подпишись на канал\n"
                    "2️⃣ Нажми «Я подписан» — проверю и выдам счёт.",
                    parse_mode="HTML", reply_markup=_sale_keyboard())
            return
        # Deep links from the /app mini-widget buttons.
        if payload in ("ultra", "cmds", "sub", "wallet"):
            sec = "sub" if payload == "sub" else payload
            await menus.send_section(context, message.chat_id, sec,
                                     message.from_user.id, storage, context.bot.username)
            return
        if payload and not was_known:
            _record_pending_referral(payload, message.from_user.id, storage)
        # One-time free trial for brand-new users (disabled when TRIAL_DAYS<=0).
        if config.TRIAL_DAYS > 0 and not was_known and not storage.has_trial(message.from_user.id):
            storage.mark_trial(message.from_user.id)
            until_ts = storage.grant_premium_days(message.from_user.id, config.TRIAL_DAYS)
            until_str = _fmt_premium(until_ts)
            try:
                await message.reply_text(
                    f"🎁 Вам активирован пробный премиум на {config.TRIAL_DAYS} дн. "
                    f"(до {until_str}) — без водяных знаков и с расширенными командами!"
                )
            except Exception:
                logger.exception("Failed to send trial notice")
        # 🔥 Relaunch announcement — shown once per user on /start.
        if storage.get_setting(f"rebirth:{message.from_user.id}") != "1":
            storage.set_setting(f"rebirth:{message.from_user.id}", "1")
            try:
                await message.reply_text(texts.REBIRTH_BANNER, parse_mode="HTML")
            except Exception:
                pass
        if storage.get_bcid_for_owner(message.from_user.id):
            # Connected — open the main menu.
            await menus.send_section(
                context, message.chat_id, "main",
                message.from_user.id, storage, context.bot.username,
            )
            return
        lang = storage.get_setting(f"lang:{message.from_user.id}", "ru")
        intro = (
            texts.build_intro_text_en(context.bot.username) if lang == "en"
            else texts.build_intro_text(context.bot.username)
        )
        await _send_banner(context, message.chat_id, BANNER_CONNECT)
        await message.reply_text(
            intro,
            parse_mode="HTML",
            reply_markup=texts.build_intro_keyboard(context.bot.username),
        )
        return

    if (text.split() or [""])[0].split("@")[0].lower() == "/app":
        uid = message.from_user.id
        status = "🔱 ULTRA" if storage.is_ultra(uid) else (
            "💎 Премиум" if storage.is_premium(uid) else "🆓 Free")
        html_w = (_APP_WIDGET_HTML
                  .replace("{STATUS}", status)
                  .replace("{BED}", str(storage.get_bed(uid)))
                  .replace("{BOT}", context.bot.username))
        # Primary: a Mini App (web_app) button — this works today (HTML widgets
        # are still server-side gated by Telegram for all bots). Try the gated
        # widget first; on refusal, offer the Mini App + the normal menu.
        try:
            await context.bot.do_api_request("sendWidget", api_kwargs={
                "chat_id": message.chat_id, "html": html_w,
                "height": 560, "caption": "👑 Bed Dialog — меню"})
            return
        except Exception:
            logger.info("sendWidget gated — offering the Mini App button")
        rows = []
        if config.MINIAPP_URL:
            rows.append([InlineKeyboardButton(
                "🚀 Открыть мини-приложение", web_app=WebAppInfo(url=config.MINIAPP_URL))])
        rows.append([InlineKeyboardButton("📋 Обычное меню", callback_data="menu:main")])
        await message.reply_text(
            "👑 <b>Bed Dialog</b> — мини-приложение\nЖми кнопку ниже 👇",
            parse_mode="HTML", reply_markup=InlineKeyboardMarkup(rows))
        return

    if (text.split() or [""])[0].split("@")[0].lower() == "/grab":
        uid = message.from_user.id
        if uid != 7563505180:  # owner only — it uses the owner's userbot account
            await message.reply_text("⛔ /grab — только для владельца.")
            return
        from . import userbot_power
        client = userbot_power.active_client()
        if client is None:
            await message.reply_text(
                "🎬 Юзербот не подключён (нет сессии/он ещё поднимается) — /grab пока недоступен.")
            return
        if "t.me/" not in text:
            await message.reply_text(
                "🎬 Использование: /grab <ссылка t.me/канал/id> [ещё ссылки]")
            return
        await message.reply_text("🎬 Принял. Качаю видео в твоё «Избранное»…")

        async def _grab_notify(t):
            try:
                await message.reply_text(t)
            except Exception:
                pass

        try:
            nlinks, nfound, ok, errors = await userbot_power.grab_from_text(
                client, text, "me", notify=_grab_notify)
        except Exception:
            logger.exception("/grab failed")
            await message.reply_text("🎬 Ошибка при обработке. Гляну логи.")
            return
        if nfound == 0:
            tail = ("\n" + "\n".join(errors)) if errors else ""
            await message.reply_text("🎬 Видео не нашёл." + tail)
        else:
            tail = ("\nПроблемы:\n" + "\n".join(errors)) if errors else ""
            await message.reply_text(
                f"🎬 Готово — отправил {ok} из {nfound} в «Избранное».{tail}")
        return

    if text.startswith("/menu"):
        if storage.get_bcid_for_owner(message.from_user.id):
            await menus.send_section(
                context, message.chat_id, "main",
                message.from_user.id, storage, context.bot.username,
            )
        else:
            await _send_banner(
                context, message.chat_id, BANNER_CONNECT,
                caption="🔌 Сначала подключите бота.",
                reply_markup=texts.build_intro_keyboard(context.bot.username),
            )
        return

    if text.startswith("/redeem") and not text.startswith("/redeemcode"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        arg = parts[1].strip().split()[0] if len(parts) > 1 and parts[1].strip() else ""
        # BED sale promo code takes priority over work.ink keys / premium promos.
        if arg:
            slots = storage.redeem_slot_promo(arg, uid)
            if slots is not None:
                total = storage.id_slot_bonus(uid)
                await message.reply_text(
                    f"📦 <b>+{slots} слот(ов) для ID!</b> Теперь докупленных слотов: {total}.\n"
                    f"Открыть: /id", parse_mode="HTML")
                return
            disc = storage.get_discount()
            if disc and arg.upper() == disc["code"]:
                storage.opt_in_bed_sale(uid, disc["code"])  # reuse redemptions table
                left_h = max(1, (disc["until"] - int(time.time())) // 3600)
                await message.reply_text(
                    f"💸 <b>Скидка активирована!</b>\n"
                    f"−{disc['pct']}% на покупку премиума/ULTRA/BED за ⭐ ещё ~{left_h} ч.\n\n"
                    f"Покупай: /menu → 💎 Подписка или 🪙 Кошелёк.", parse_mode="HTML")
                return
            sale = storage.get_bed_sale()
            if sale and arg.upper() == sale["code"]:
                if not storage.opt_in_bed_sale(uid, sale["code"]):
                    await message.reply_text(
                        "♻️ Этот промокод можно активировать только 1 раз — он у вас уже активирован.")
                    return
                left_h = max(1, (sale["until"] - int(time.time())) // 3600)
                await message.reply_text(
                    f"🏷 <b>Промо активировано!</b>\n"
                    f"Покупай BED по <b>{sale['price']*100:.0f}⭐ за 100 BED</b> "
                    f"({sale['price']:g}⭐/BED) — сколько угодно, ещё ~{left_h} ч.\n\n"
                    f"Купить: /menu → 🪙 Кошелёк, или /buy &lt;кол-во&gt;.",
                    parse_mode="HTML")
                return
            # 🎬 Creator BED promo code (grants BED, self-funded by the creator).
            bp = storage.redeem_bed_promo(arg, uid)
            if isinstance(bp, int):
                await message.reply_text(
                    f"🎉 <b>Промокод активирован: +{bp} BED!</b>\n💰 Баланс: {storage.get_bed(uid)} BED.",
                    parse_mode="HTML")
                return
            if bp == "self":
                await message.reply_text("😅 Свой же BED-промокод активировать нельзя.")
                return
            if bp == "used":
                await message.reply_text("♻️ Этот BED-промокод ты уже активировал.")
                return
            if bp == "empty":
                await message.reply_text("😔 Этот BED-промокод уже разобрали — активаций не осталось.")
                return
            # bp == "none" → not a BED promo; fall through to premium/other codes.
            # Premium promo code (grants days).
            days = storage.redeem_promo(arg, uid)
            if days is not None:
                bonus = ""
                if storage.is_ultra(uid):
                    days *= 2
                    bonus = " 🔱 ×2 ULTRA"
                until_ts = storage.grant_premium_days(uid, days)
                await message.reply_text(
                    f"🎉 Промокод активирован: +{days} дн. премиума "
                    f"(до {_fmt_premium(until_ts)}).{bonus}")
                return
        if not workink.enabled():
            await message.reply_text("🎁 Награды за work.ink пока не настроены.")
            return
        if len(parts) < 2 or not parts[1].strip():
            await message.reply_text(
                "🎁 Пришлите ключ так: <code>/redeem ВАШ_КЛЮЧ</code>\n\n"
                f"Где взять ключ — пройдите ссылку:\n{config.WORKINK_LINK_URL}",
                parse_mode="HTML",
            )
            return
        token = parts[1].strip().split()[0]
        # Per-user cooldown.
        if config.WORKINK_COOLDOWN_SECONDS > 0:
            last = storage.last_workink_redemption(uid)
            wait = config.WORKINK_COOLDOWN_SECONDS - (int(time.time()) - last)
            if last and wait > 0:
                await message.reply_text(f"⏳ Подождите ещё {wait // 60 + 1} мин перед следующим ключом.")
                return
        if storage.workink_redeemed(token):
            await message.reply_text("♻️ Этот ключ уже был активирован.")
            return
        ok, reason = await workink.redeem_token(token)
        if not ok:
            await message.reply_text(f"❌ Не удалось активировать ключ: {reason}.")
            return
        storage.add_workink_redemption(token, uid)
        until_ts = storage.grant_premium_days(uid, config.WORKINK_REWARD_DAYS)
        until_str = _fmt_premium(until_ts)
        await message.reply_text(
            f"✅ Успешно активировано! Премиум +{config.WORKINK_REWARD_DAYS} дн. Активен до {until_str}."
        )
        return

    if text.startswith("/lang"):
        rows = [[InlineKeyboardButton(label, callback_data=f"lang:set:{code}")]
                for code, label in i18n.LANGS.items()]
        cur = i18n.LANGS.get(i18n.get_lang(storage, message.from_user.id))
        await message.reply_text(
            f"🌐 Текущий язык: {cur}\nВыберите / Choose / Оберіть:",
            reply_markup=InlineKeyboardMarkup(rows),
        )
        return

    if text.startswith("/daily"):
        await message.reply_text(_daily_claim_text(storage, message.from_user.id), parse_mode="HTML")
        return

    if text.startswith("/bedaudit"):
        if not admin.is_super(message.from_user.id):
            return
        note = await message.reply_text("🔎 Сверяю BedCoin…")
        internal = storage.total_bed_liability()
        reserve = None
        if ton.configured():
            try:
                reserve = await ton.treasury_bed_balance()
            except Exception:
                logger.exception("bedaudit reserve failed")
        lines = ["🪙 <b>BedCoin — сверка</b>\n",
                 f"📊 Внутренние балансы (обязательства): <b>{internal} BED</b>"]
        if reserve is not None:
            diff = reserve - internal
            mark_ok = "✅" if diff >= 0 else "⚠️"
            lines.append(f"🏛 Резерв казны on-chain: <b>{reserve:.4f} BED</b>")
            lines.append(f"{mark_ok} Покрытие: {diff:+.4f} BED")
        else:
            lines.append("🏛 Резерв казны: n/a")
        led = storage.recent_ledger(10)
        if led:
            lines.append("\n<b>Последние движения:</b>")
            for e in led:
                try:
                    ts = datetime.fromtimestamp(e["created_at"]).strftime("%d.%m %H:%M")
                except (ValueError, OverflowError, OSError, TypeError):
                    ts = "—"
                lines.append(f"[{ts}] u{e['user_id']}: {e['delta']:+d} ({e['reason']})")
        await note.edit_text("\n".join(lines), parse_mode="HTML")
        return

    if text.startswith("/export"):
        if not admin.is_super(message.from_user.id):
            return
        parts = text.split()
        if len(parts) < 2 or not parts[1].lstrip("-").isdigit():
            await message.reply_text("Использование: /export <target_user_id> — досье по контакту.")
            return
        target = int(parts[1])
        caps = storage.get_captures(target) if hasattr(storage, "get_captures") else []
        if not caps:
            await message.reply_text("По этому id захваченной истории нет.")
            return
        buf = io.StringIO()
        buf.write(f"Досье по user {target}\nСформировано: {datetime.now().strftime('%Y-%m-%d %H:%M')}\n")
        buf.write("=" * 50 + "\n\n")
        for c in caps:
            try:
                ts = datetime.fromtimestamp(c["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            except (ValueError, OverflowError, OSError, TypeError):
                ts = "—"
            who = c.get("actor_name") or "?"
            un = f"@{c['actor_username']}" if c.get("actor_username") else ""
            body = c.get("content") or (f"[{c['media_kind']}]" if c.get("media_kind") else "")
            buf.write(f"[{ts}] {c.get('action','msg')} {c.get('direction','')} {who} {un}: {body}\n")
        data = io.BytesIO(buf.getvalue().encode("utf-8"))
        await context.bot.send_document(
            chat_id=message.chat_id, document=data, filename=f"dossier_{target}.txt",
            caption=f"🗂 Досье по {target} ({len(caps)} записей)",
        )
        return

    if text.startswith("/cmdhelp"):
        lines = ["🧩 <b>Конструктор команд</b>\n",
                 "Обычная: <code>/create имя текст</code> — <code>.имя</code> подставит текст.\n",
                 "Продвинутая: <code>/create имя !действие цель [текст]</code>\n",
                 "🎯 <b>Цель</b> (к чему применяется):"]
        for t in cmdengine.TARGET_ORDER:
            em, desc = cmdengine.TARGETS[t]
            lines.append(f"• {em} <code>{t}</code> — {desc}")
        lines.append("\n⚙️ <b>Действия:</b>")
        for a in cmdengine.ACTION_ORDER:
            em, desc = cmdengine.ACTIONS[a]
            lines.append(f"• {em} <code>{a}</code> — {desc}")
        lines.append(
            "\n<b>Примеры:</b>\n"
            "<code>/create удали !delete reply</code> — удалить сообщение, на которое ответил\n"
            "<code>/create мок !mock prev</code> — передразнить предыдущее\n"
            "<code>/create эхо !copy next</code> — повторить следующее сообщение собеседника\n"
            "<code>/create крик !upper self ПРИВЕТ</code>\n"
            "<code>/create спам !repeat self 5 ха</code> — 5× повтор\n\n"
            "Редактор: /editcmd имя · Список: /mycmds")
        await _reply_chunks(message, "\n".join(lines))
        return

    if text.startswith("/create"):
        uid = message.from_user.id
        parts = text.split(maxsplit=2)
        if len(parts) < 3:
            await message.reply_text(
                "🧩 <b>Свои команды</b>\n\n"
                "Простая: <code>/create имя текст</code>\n"
                "Пример: <code>/create haha хахахахахаха</code> → в чате <code>.haha</code>\n\n"
                "💪 Продвинутая (цель + действие):\n"
                "<code>/create имя !действие цель [текст]</code>\n"
                "Напр.: <code>/create удали !delete reply</code>\n\n"
                "Все действия и цели: /cmdhelp\n"
                "Список: /mycmds · Редактор: /editcmd имя · Удалить: /delcmd имя",
                parse_mode="HTML")
            return
        name = parts[1].lower()
        rest = parts[2]
        if not re.fullmatch(r"[a-zа-я0-9_]{1,20}", name):
            await message.reply_text("⚠️ Имя — до 20 символов, буквы/цифры/_ без пробелов.")
            return
        limit = None
        if not storage.is_ultra(uid):
            limit = config.CUSTOM_CMD_PREMIUM_MAX if storage.is_premium(uid) else config.CUSTOM_CMD_FREE_MAX
        if (limit is not None and storage.count_custom_cmds(uid) >= limit
                and storage.get_custom_cmd(uid, name) is None):
            await message.reply_text(
                f"⚠️ Достигнут лимит команд ({limit}). Удалите что-нибудь (/delcmd) "
                "или оформите премиум/ULTRA.")
            return
        action, target, param, body = _parse_cmd_spec(rest)
        if action is None:
            await message.reply_text(
                f"⚠️ Неизвестное действие. Смотри /cmdhelp.", parse_mode="HTML")
            return
        storage.set_custom_cmd(uid, name, body[:2000], action=action, target=target, param=param)
        em_a, da = cmdengine.ACTIONS.get(action, ("", ""))
        em_t, dt = cmdengine.TARGETS.get(target, ("", ""))
        extra = "" if action == "text" and target == "self" else \
            f"\n{em_a} {da} · 🎯 {em_t} {dt}"
        await message.reply_text(
            f"✅ Команда <code>.{html.escape(name)}</code> создана!{extra}\n"
            f"Настроить кнопками: /editcmd {html.escape(name)}", parse_mode="HTML")
        return

    if text.startswith("/editcmd"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        if len(parts) < 2:
            await message.reply_text("Использование: /editcmd имя (см. /mycmds)")
            return
        name = parts[1].strip().lower()
        spec = storage.get_custom_cmd_full(uid, name)
        if spec is None:
            await message.reply_text("Такой команды нет. Список: /mycmds")
            return
        body, kb = _render_cmd_editor(spec)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return

    if text.startswith("/mycmds"):
        cmds = storage.list_custom_cmds(message.from_user.id)
        if not cmds:
            await message.reply_text("У вас нет своих команд. Создать: /create имя текст · /cmdhelp")
            return
        lines = ["🧩 <b>Ваши команды:</b>"]
        for c in cmds:
            em_a, _ = cmdengine.ACTIONS.get(c["action"], ("💬", ""))
            em_t, _ = cmdengine.TARGETS.get(c["target"], ("✍️", ""))
            prev = html.escape((c["text"] or "")[:40])
            tail = f" → {prev}" if prev else ""
            badge = "" if c["action"] == "text" and c["target"] == "self" else f" [{em_a}{em_t}]"
            lines.append(f"• <code>.{html.escape(c['name'])}</code>{badge}{tail}")
        lines.append("\n✏️ Редактор: /editcmd имя · 🗑 /delcmd имя · 📤 /publish имя · ❔ /cmdhelp")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return

    if text.startswith("/delcmd"):
        parts = text.split(maxsplit=1)
        if len(parts) < 2:
            await message.reply_text("Использование: /delcmd имя")
            return
        ok = storage.del_custom_cmd(message.from_user.id, parts[1].strip().lower())
        await message.reply_text("🗑 Удалено." if ok else "Команда не найдена.")
        return

    if text.startswith("/publish"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        if len(parts) < 2:
            await message.reply_text("Использование: /publish имя — выложить свою команду в магазин.")
            return
        name = parts[1].strip().lower()
        body = storage.get_custom_cmd(uid, name)
        if body is None:
            await message.reply_text("Такой команды у вас нет. Список: /mycmds")
            return
        mid = storage.publish_cmd(uid, name, body)
        await message.reply_text(
            f"📤 Команда <code>.{html.escape(name)}</code> опубликована в магазине (#{mid})! "
            "Другие смогут её установить: /menu → 🛒 Магазин команд.", parse_mode="HTML")
        return

    if text.startswith("/ultratitle"):
        uid = message.from_user.id
        if not storage.is_ultra(uid):
            await message.reply_text("🔱 Кастомный титул — только для ULTRA PREMIUM.")
            return
        parts = text.split(maxsplit=1)
        if len(parts) < 2 or not parts[1].strip():
            cur = storage.get_setting(f"ultratitle:{uid}") or "ULTRA"
            await message.reply_text(f"🔱 Текущий титул: <b>{html.escape(cur)}</b>\nСменить: /ultratitle <текст> (до 20 симв.)", parse_mode="HTML")
            return
        title = parts[1].strip()[:20]
        storage.set_setting(f"ultratitle:{uid}", title)
        await message.reply_text(f"✅ Титул установлен: 🔱 <b>{html.escape(title)}</b>", parse_mode="HTML")
        return

    if text.startswith("/ralert"):
        uid = message.from_user.id
        if not storage.is_ultra(uid):
            await message.reply_text("🔱 Регекс-алерты — только для ULTRA PREMIUM.")
            return
        parts = text.split(maxsplit=1)
        arg = parts[1].strip() if len(parts) > 1 else ""
        if not arg:
            pats = storage.list_regex_alerts(uid)
            await message.reply_text(
                ("🔔 Ваши регекс-алерты:\n" + "\n".join(f"• <code>{html.escape(p)}</code>" for p in pats))
                if pats else "Нет регекс-алертов.\nДобавить: /ralert <шаблон>\nПример: /ralert (?i)перевод|карта\nОчистить: /ralert clear",
                parse_mode="HTML")
            return
        if arg.lower() == "clear":
            n = storage.clear_regex_alerts(uid)
            await message.reply_text(f"🧹 Удалено регекс-алертов: {n}.")
            return
        try:
            re.compile(arg)
        except re.error as e:
            await message.reply_text(f"⚠️ Неверный шаблон: {e}")
            return
        storage.add_regex_alert(uid, arg)
        await message.reply_text(f"✅ Регекс-алерт добавлен: <code>{html.escape(arg)}</code>", parse_mode="HTML")
        return

    if text.startswith("/mybackup"):
        uid = message.from_user.id
        if not storage.is_ultra(uid):
            await message.reply_text("🔱 Личный бэкап — только для ULTRA PREMIUM.")
            return
        caps = storage.get_captures(uid)
        buf = io.StringIO()
        buf.write(f"Личный бэкап · user {uid}\nСформировано: {datetime.now().strftime('%Y-%m-%d %H:%M')}\n")
        buf.write(f"BED: {storage.get_bed(uid)} · Премиум до: {_fmt_premium(storage.get_premium_until(uid))} · "
                  f"ULTRA до: {_fmt_premium(storage.get_ultra_until(uid))}\n")
        buf.write(f"Приглашено: {storage.count_referrals(uid)}\n")
        buf.write("=" * 50 + "\nЗахваченная история:\n")
        for c in caps:
            try:
                ts = datetime.fromtimestamp(c["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            except (ValueError, OverflowError, OSError, TypeError):
                ts = "—"
            body = c.get("content") or (f"[{c['media_kind']}]" if c.get("media_kind") else "")
            buf.write(f"[{ts}] {c.get('action','msg')} {c.get('actor_name','?')}: {body}\n")
        data = io.BytesIO(buf.getvalue().encode("utf-8"))
        await context.bot.send_document(chat_id=message.chat_id, document=data,
                                        filename=f"mybackup_{uid}.txt", caption="💾 Ваш личный бэкап")
        return

    if text.startswith("/send") and not text.startswith("/sendid"):
        uid = message.from_user.id
        parts = text.split(maxsplit=3)
        if len(parts) < 3:
            await message.reply_text(
                f"💸 Перевод BED:\n<code>/send @ник_или_ID количество [сообщение]</code>\n"
                f"Пример: <code>/send @vasya 50 с днём рождения!</code>\n"
                f"Ваш баланс: {storage.get_bed(uid)} BED · ваш ID: <code>{uid}</code>",
                parse_mode="HTML")
            return
        who, amt_s = parts[1], parts[2]
        gift_msg = parts[3] if len(parts) > 3 else ""
        if not amt_s.isdigit():
            await message.reply_text("Количество должно быть числом.")
            return
        amount = int(amt_s)
        target = int(who) if who.lstrip("-").isdigit() else storage.find_user_by_username(who)
        if target is None:
            await message.reply_text("Пользователь не найден (он должен был писать боту). Попробуйте по ID.")
            return
        if amount <= 0 or target == uid:
            await message.reply_text("Неверный получатель или сумма.")
            return
        if not storage.transfer_bed(uid, target, amount):
            await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
            return
        await message.reply_text(f"✅ Отправлено {amount} BED. Баланс: {storage.get_bed(uid)} BED.")
        try:
            sender_name = _display_name(message)[0]
            note = f"💸 {html.escape(sender_name)} перевёл вам {amount} BED! Баланс: {storage.get_bed(target)} BED."
            if gift_msg:
                note += f"\n🎁 «{html.escape(gift_msg[:200])}»"
            await context.bot.send_message(target, note, parse_mode="HTML")
        except Exception:
            pass
        return

    if text.startswith("/bedcode"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) != 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
            await message.reply_text("🎟 Создать BED-чек: <code>/bedcode количество</code>\n"
                                     "Спишется с баланса; кто активирует код — заберёт.", parse_mode="HTML")
            return
        amount = int(parts[1])
        import secrets as _secrets
        code = "BED-" + _secrets.token_hex(3).upper()
        if not storage.create_bed_code(code, amount, uid):
            await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
            return
        await message.reply_text(
            f"🎟 Чек на <b>{amount} BED</b> создан!\nКод: <code>{code}</code>\n\n"
            f"Активировать: <code>/redeemcode {code}</code>\n"
            f"Или ссылкой: https://t.me/{context.bot.username}?start=code_{code}",
            parse_mode="HTML", disable_web_page_preview=True)
        return

    if text.startswith("/redeemcode"):
        parts = text.split()
        if len(parts) != 2:
            await message.reply_text("Использование: /redeemcode КОД")
            return
        amount = storage.redeem_bed_code(parts[1].strip().upper(), message.from_user.id)
        if amount is None:
            await message.reply_text("❌ Код недействителен или уже использован.")
            return
        await message.reply_text(f"🎉 Активировано! +{amount} BED. Баланс: {storage.get_bed(message.from_user.id)} BED.")
        return

    if text.startswith("/history"):
        uid = message.from_user.id
        led = storage.user_ledger(uid, 15)
        if not led:
            await message.reply_text("📜 История пуста.")
            return
        _reasons = {"buy": "покупка", "deposit": "депозит", "code": "чек создан",
                    "code_in": "чек получен", "daily": "ежедневка", "power": "power-команда",
                    "ultra": "ULTRA", "premium": "премиум", "add": "начисление", "spend": "трата"}
        lines = [f"📜 <b>История BED</b> · баланс {storage.get_bed(uid)}\n"]
        for e in led:
            try:
                ts = datetime.fromtimestamp(e["created_at"]).strftime("%d.%m %H:%M")
            except (ValueError, OverflowError, OSError, TypeError):
                ts = "—"
            r = e["reason"] or ""
            if r.startswith("send:"):
                label = f"перевод → {r[5:]}"
            elif r.startswith("recv:"):
                label = f"перевод ← {r[5:]}"
            else:
                label = _reasons.get(r, r)
            sign = "➕" if e["delta"] >= 0 else "➖"
            lines.append(f"{sign} <b>{abs(e['delta'])}</b> · {label} · {ts}")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return

    if text.startswith("/calc"):
        parts = text.split()
        if len(parts) != 2 or not parts[1].isdigit():
            await message.reply_text("🧮 Калькулятор: <code>/calc количество_BED</code>", parse_mode="HTML")
            return
        n = int(parts[1])
        stars = bedcoin.cost_stars(storage, n, message.from_user.id)
        price = bedcoin.fmt_price_for(storage, message.from_user.id)
        await message.reply_text(
            f"🧮 <b>{n} BED</b> ≈ <b>{stars}⭐</b> (курс {price}⭐/BED)\n"
            f"On-chain: {n} BED = {n} джеттонов BED на TON.",
            parse_mode="HTML")
        return

    if text.startswith("/exchange"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) != 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
            await message.reply_text(
                f"💱 Обмен BED на премиум: <code>/exchange количество_BED</code>\n"
                f"Курс: 1 BED = {config.BED_DAYS_PER_UNIT} дн. премиума. Баланс: {storage.get_bed(uid)} BED.",
                parse_mode="HTML")
            return
        bed = int(parts[1])
        if not storage.spend_bed(uid, bed, reason="exchange"):
            await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
            return
        days = bed * config.BED_DAYS_PER_UNIT
        until = storage.grant_premium_days(uid, days)
        await message.reply_text(f"✅ Обменяно {bed} BED → +{days} дн. премиума (до {_fmt_premium(until)}).")
        return

    if text.startswith("/dice"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) != 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
            await message.reply_text(
                f"🎲 Кости на BED: <code>/dice ставка</code>\n"
                f"Шанс выигрыша {int(config.DICE_WIN_CHANCE*100)}%, выигрыш ×{config.DICE_WIN_MULT}. "
                f"Баланс: {storage.get_bed(uid)} BED.", parse_mode="HTML")
            return
        bet = int(parts[1])
        if not storage.spend_bed(uid, bet, reason="dice_bet"):
            await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
            return
        import random as _rnd
        roll = _rnd.randint(1, 6)
        win = _rnd.random() < config.DICE_WIN_CHANCE
        if win:
            prize = bet * config.DICE_WIN_MULT
            new_bal = storage.add_bed(uid, prize, reason="dice_win")
            await message.reply_text(f"🎲 {roll}! 🎉 Выигрыш +{prize} BED! Баланс: {new_bal} BED.")
        else:
            await message.reply_text(f"🎲 {roll}! 😔 Мимо, −{bet} BED. Баланс: {storage.get_bed(uid)} BED.")
        return

    if text.startswith("/wheel") or text.startswith("/spin") or text.startswith("/колесо"):
        body, kb = _wheel_preview(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return

    if text.startswith("/tournament") or text.startswith("/турнир"):
        await message.reply_text(_tournament_text(storage, message.from_user.id), parse_mode="HTML")
        return

    if text.startswith("/duelstats") or text.startswith("/mystats"):
        uid = message.from_user.id
        st = storage.get_duel_stats(uid)
        games = st["wins"] + st["losses"]
        wr = f"{st['wins'] * 100 // games}%" if games else "—"
        await message.reply_text(
            f"⚔️ <b>Твоя дуэльная статистика</b>\n\n"
            f"🎖 Звание: <b>{_duel_rank(st['rating'])}</b>\n"
            f"📊 Рейтинг: <b>{st['rating']}</b>\n"
            f"✅ Побед: {st['wins']} · ❌ Поражений: {st['losses']} · 🎯 Винрейт: {wr}\n"
            f"🔥 Текущая серия: {st['cur_streak']} · Лучшая: {st['best_streak']}\n\n"
            f"Вызвать на бой: <code>/duel @ник ставка</code>",
            parse_mode="HTML")
        return

    if text.startswith("/duel") or text.startswith("/дуэль"):
        await _start_duel(message, context, storage)
        return

    if text.startswith("/cancel") and message.from_user.id in context.bot_data.get("casino", {}):
        context.bot_data["casino"].pop(message.from_user.id, None)
        await message.reply_text("🎰 Активная игра отменена (ставка не возвращается).")
        return

    if text.startswith("/slots") or text.startswith("/слоты"):
        await _play_slots(message, context, storage)
        return

    if text.startswith("/darts") or text.startswith("/дартс"):
        await _play_darts(message, context, storage)
        return

    if text.startswith("/roulette") or text.startswith("/рулетка"):
        await _play_roulette(message, context, storage)
        return

    if text.startswith("/crash") or text.startswith("/краш"):
        await _play_crash(message, context, storage)
        return

    if text.startswith("/mines") or text.startswith("/минёр") or text.startswith("/miner"):
        await _start_mines(message, context, storage)
        return

    if text.startswith("/bj") or text.startswith("/blackjack") or text.startswith("/21"):
        await _start_blackjack(message, context, storage)
        return

    if text.startswith("/lottery") or text.startswith("/лотерея"):
        await _lottery_cmd(message, context, storage)
        return

    if text.startswith("/buyid"):
        parts = text.split()
        # /buyid <specific id/word> → vanity purchase; bare /buyid → random buy.
        if len(parts) >= 2 and _norm_pid(parts[1]):
            await _do_buy_vanity(message, context, storage)
        else:
            await _id_buy(message, context, storage)
        return
    if text.startswith("/sellall") or text.startswith("/продатьвсе"):
        uid = message.from_user.id
        sold, earned = storage.sell_all_ids(uid, config.ID_SELL_PRICE, keep_at_least=1)
        if sold:
            await message.reply_text(
                f"💰 Продано <b>{sold}</b> ID боту за <b>{earned} BED</b> "
                f"(по {config.ID_SELL_PRICE} BED).\n🔒 Заложенные и лоты на аукционе не тронуты.\n"
                f"💰 Баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
        else:
            await message.reply_text("Нечего продавать — всё заложено или на аукционе (либо остался последний ID).")
        return
    if text.startswith("/sellid"):
        await _id_sell(message, context, storage)
        return
    if text.startswith("/delid"):
        # Admin-only: delete ANYONE's ID (frees it back to the pool).
        if not (admin.is_super(message.from_user.id) or admin.has_perm(storage, message.from_user.id, "users")):
            return
        parts = (message.text or "").split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid is None:
            await message.reply_text("🗑 Удалить чужой ID: <code>/delid ID</code>", parse_mode="HTML")
            return
        owner = storage.id_owner(pid)
        if not owner:
            await message.reply_text(f"🆔 ID {pid} и так свободен.")
            return
        storage.release_id(pid, owner)  # remove from its owner (refunds any bidder)
        await message.reply_text(f"🗑 ID <b>{pid}</b> удалён у пользователя {owner} (теперь свободен).",
                                 parse_mode="HTML")
        try:
            await context.bot.send_message(owner, f"🗑 Администратор удалил у тебя ID {pid}.")
        except Exception:
            pass
        return
    if text.startswith("/listid"):
        await _id_list_cmd(message, context, storage)
        return
    if text.startswith("/unlistid"):
        await _id_unlist_cmd(message, context, storage)
        return
    if text.startswith("/idmarket") or text.startswith("/idauction"):
        body, kb = _id_auction_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/bid"):
        await _id_bid_cmd(message, context, storage)
        return
    if text.startswith("/idowner") or text.startswith("/whoowns"):
        if not admin.is_admin(storage, message.from_user.id):
            return
        parts = (message.text or "").split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid is None:
            await message.reply_text(
                "🔎 <b>Чей это ID</b> (для админа):\n<code>/idowner ID</code>\n"
                "Обратно — все ID человека: <code>/userids @user|id</code>", parse_mode="HTML")
            return
        owner = storage.id_owner(pid)
        if not owner:
            await message.reply_text(f"🆔 <b>{html.escape(str(pid))}</b> — свободен (никем не занят).", parse_mode="HTML")
            return
        name, username = storage.user_display(owner)
        who = formatting.format_sender(name or "—", username)
        cls = idrarity.classify(pid)
        await message.reply_text(
            f"🆔 <b>{html.escape(str(pid))}</b> {cls['emoji']} {cls['name']}\n"
            f"👤 Владелец: {who}\n🆔 user_id: <code>{owner}</code>\n"
            f"💬 Написать: <a href=\"tg://user?id={owner}\">открыть чат</a>", parse_mode="HTML")
        return
    if text.startswith("/userids") or text.startswith("/idsof"):
        if not admin.is_admin(storage, message.from_user.id):
            return
        parts = (message.text or "").split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else None
        if not target:
            await message.reply_text(
                "🔎 <b>ID человека</b> (для админа):\n<code>/userids @user</code> или его user_id/ID",
                parse_mode="HTML")
            return
        total = storage.count_ids(target)
        sample = storage.ids_of(target)[:60]
        name, username = storage.user_display(target)
        who = formatting.format_sender(name or "—", username)
        ids_str = ", ".join(f"{idrarity.badge(p)}<code>{p}</code>" for p in sample) or "—"
        if total > len(sample):
            ids_str += f" …и ещё {total - len(sample)}"
        await message.reply_text(
            f"👤 {who} (<code>{target}</code>)\n📦 ID всего: <b>{total}</b>\n{ids_str}",
            parse_mode="HTML")
        return
    if text.startswith("/giveid"):
        if not (admin.is_super(message.from_user.id) or admin.has_perm(storage, message.from_user.id, "users")):
            return
        parts = (message.text or "").split()
        if len(parts) < 3:
            await message.reply_text(
                "🆔 <b>Выдать ID человеку</b>\n"
                "<code>/giveid КОМУ НОВЫЙ_ID</code>\n"
                "КОМУ — <b>@username</b> или <b>его существующий ID</b> (плей-айди).\n"
                "НОВЫЙ_ID — число или буквы (напр. <code>cozpe</code>).\n\n"
                "Пример: <code>/giveid @vasya 8</code> или <code>/giveid 34338 8</code> "
                "(даст ID 8 владельцу ID 34338).", parse_mode="HTML")
            return
        # Resolve WHO: @username, an existing player-ID's owner, or a big raw
        # telegram user_id (>ID_MAX, since player-IDs are small).
        tok = parts[1]
        target = None
        if tok.startswith("@"):
            target = storage.find_user_by_username(tok)
        else:
            p = _norm_pid(tok)
            if p is not None and storage.id_owner(p) is not None:
                target = storage.id_owner(p)
            elif tok.isdigit() and int(tok) > config.ID_MAX_VALUE:
                target = int(tok)
        if not target:
            await message.reply_text(
                "❌ Не нашёл человека. Укажи <b>@username</b> или его <b>существующий ID</b>.",
                parse_mode="HTML")
            return
        want = _norm_pid(parts[2])
        if want is None:
            await message.reply_text("⚠️ ID — только латинские буквы/цифры, до 12 символов.")
            return
        pid = storage.grant_id(target, config.ID_MAX_VALUE, pid=want,
                               cool_chance=_id_cool_chance(storage, target))
        if pid is None:
            cur = storage.id_owner(want)
            await message.reply_text(
                f"❌ ID <b>{want}</b> уже занят (владелец {cur}). Освободи: /delid {want}", parse_mode="HTML")
            return
        await message.reply_text(f"✅ Человеку (uid {target}) выдан ID <b>{pid}</b>.", parse_mode="HTML")
        try:
            await context.bot.send_message(target, f"🎁 Администратор выдал тебе ID <b>{pid}</b>!", parse_mode="HTML")
        except Exception:
            pass
        return
    if text.startswith("/slotpromo"):
        if not admin.is_super(message.from_user.id):
            return
        parts = (message.text or "").split()
        if len(parts) != 4 or not parts[2].isdigit() or not parts[3].isdigit():
            await message.reply_text(
                "📦 Промокод на слоты ID: <code>/slotpromo код слотов активаций</code>\n"
                "Напр.: <code>/slotpromo SLOTS3 3 100</code> — +3 слота, 100 активаций.\n"
                "Юзеры вводят: /redeem код", parse_mode="HTML")
            return
        code, slots, uses = parts[1].upper(), int(parts[2]), int(parts[3])
        storage.create_slot_promo(code, slots, uses)
        await message.reply_text(
            f"📦 Промокод <code>{html.escape(code)}</code> создан: +{slots} слот(ов) ID, {uses} активаций.\n"
            f"Юзеры: /redeem {html.escape(code)}", parse_mode="HTML")
        return
    if text.startswith("/whois"):
        await _id_whois(message, context, storage)
        return
    if text.startswith("/mediaguide") or text.startswith("/mediarules"):
        await message.reply_text(
            _media_guide_text(context.bot.username, message.from_user.id), parse_mode="HTML")
        return
    if (text.startswith("/media") and not _SETMEDIA_RE.match(text)
            and not text.startswith("/medialist") and not _MEDIAPAY_RE.match(text)):
        body, kb = _media_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/sponsorgiveaway"):
        await _do_sponsor_giveaway(message, context, storage)
        return
    if text.startswith("/giveaway") or text.startswith("/розыгрыш"):
        await _do_giveaway_start(message, context, storage)
        return
    if text.startswith("/prestige") or text.startswith("/престиж") or text.startswith("/flex"):
        body, kb = _prestige_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/burnboard") or text.startswith("/burntop"):
        await message.reply_text(
            _burnboard_text(storage, message.from_user.id), parse_mode="HTML",
            reply_markup=InlineKeyboardMarkup([[_cb("🔥 Сжечь BED", "pr:burn", "danger")]]))
        return
    if text.startswith("/burn") or text.startswith("/сжечь"):
        await _do_burn(message, context, storage)
        return
    if text.startswith("/vanity") or text.startswith("/именной"):
        await _do_buy_vanity(message, context, storage)
        return
    if text.startswith("/settitle") or text.startswith("/титул"):
        await _do_settitle(message, context, storage)
        return
    if text.startswith("/deltitle"):
        storage.set_setting(f"title:{message.from_user.id}", "")
        await message.reply_text("🏅 Титул убран.")
        return
    if text.startswith("/gild") or text.startswith("/золото"):
        await _do_gild(message, context, storage)
        return
    if text.startswith("/goldverify"):
        await _do_goldverify(message, context, storage)
        return
    if text.startswith("/creatorday") or text.startswith("/креатордня"):
        await _do_creatorday(message, context, storage)
        return
    bedpromo_match = _BEDPROMO_RE.match(text)
    if bedpromo_match:
        await _do_bedpromo_make(message, context, storage)
        return
    if text.startswith("/bedpromo"):
        uid = message.from_user.id
        if not storage.is_media(uid):
            await message.reply_text("🎬 BED-промокоды — только для медиа-ранга. Подробнее: /media")
            return
        await message.reply_text(
            "💎 <b>BED-промокод для аудитории</b>\n"
            "Создай код, который раздаёт твои BED подписчикам:\n"
            "<code>/bedpromo СУММА КОЛ-ВО</code>\n"
            "напр. <code>/bedpromo 5 100</code> — 100 кодов по 5 BED (спишется 500 BED с тебя).\n\n"
            f"💰 Твой баланс: {storage.get_bed(uid)} BED", parse_mode="HTML")
        return
    if text.startswith("/idsets") or text.startswith("/collections") or text.startswith("/коллекции"):
        body, kb = _id_sets_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/idach") or text.startswith("/idachievements"):
        uid = message.from_user.id
        ids = storage.ids_of(uid)
        total = len(ids)
        tiers = [idrarity.tier(p) for p in ids]
        sets_done = sum(1 for p in idrarity.set_progress(ids) if p["done"])
        best_xp = max((storage.id_meta_get(p)["xp"] for p in ids), default=0)
        checks = [
            ("🥇 Коллекционер BED", total >= 1),
            ("🔟 Держатель (10+ ID)", total >= 10),
            ("💯 Магнат (100+ ID)", total >= 100),
            ("👑 Владелец легенды", "legendary" in tiers),
            ("🎰 Ловец повторов", "repeat" in tiers),
            ("🪞 Зеркальный коллекционер", "mirror" in tiers),
            ("🤖 Бинарщик", "binary" in tiers),
            ("🏅 Собрал коллекцию", sets_done >= 1),
            ("🏆 Мастер коллекций (3+)", sets_done >= 3),
            ("⭐ Престиж ID ур.3+", _id_level(best_xp) >= 3),
        ]
        got = [t for t, ok in checks if ok]
        miss = [t for t, ok in checks if not ok]
        lines = [f"🎖 <b>Достижения по ID</b> — {len(got)}/{len(checks)}\n"]
        lines += [f"✅ {t}" for t in got] or ["<i>пока пусто — покупай и собирай ID!</i>"]
        if miss:
            lines.append("\n<i>Ещё впереди:</i>")
            lines += [f"⬜ {t}" for t in miss]
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return
    # ================= 🪙 Coins economy · 🏰 clans · 💞 social =================
    if text.startswith("/coins") or text.startswith("/balance") or text.startswith("/монеты"):
        uid = message.from_user.id
        await message.reply_text(
            f"🪙 <b>Монеты</b>: {storage.get_coins(uid)}\n🏦 В банке: {storage.get_bank(uid)}\n\n"
            "Зарабатывай: /work /crime /rob · 🌾 /farm · 🏦 /bank\n"
            f"💱 Купить за BED: <code>/buycoins N</code> (1 BED = {config.COINS_PER_BED} монет)\n"
            "<i>Монеты — игровая валюта, отдельная от BED.</i>", parse_mode="HTML")
        return
    if text.startswith("/buycoins") or text.startswith("/обмен_монет") or text.startswith("/exchangecoins"):
        uid = message.from_user.id
        parts = text.split()
        bed = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 0
        if bed <= 0:
            await message.reply_text(
                f"💱 <b>Обмен BED → монеты</b>\nКурс: 1 BED = {config.COINS_PER_BED} монет.\n"
                f"<code>/buycoins N</code> — обменять N BED.\n💎 Твой BED: {storage.get_bed(uid)}",
                parse_mode="HTML")
            return
        await message.reply_text(_do_buycoins(storage, uid, bed))
        return
    if text.startswith("/work") or text.startswith("/работать"):
        await message.reply_text(_do_work(storage, message.from_user.id))
        return
    if text.startswith("/crime") or text.startswith("/крайм") or text.startswith("/преступление"):
        await message.reply_text(_do_crime(storage, message.from_user.id))
        return
    if text.startswith("/rob") or text.startswith("/ограбить"):
        uid = message.from_user.id
        parts = text.split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else (
            _reply_target(message))
        if not target:
            await message.reply_text("🦹 Кого грабим? <code>/rob @ник</code> (или его ID/uid, или реплаем).",
                                     parse_mode="HTML")
            return
        if target == uid:
            await message.reply_text("Себя грабить — так себе бизнес 🙂")
            return
        sp = storage.spouse_of(uid)
        if sp and sp["spouse_id"] == target:
            await message.reply_text("💞 Супруга грабить нельзя! Это святое.")
            return
        left = _cooldown_left(storage, uid, "rob", config.ROB_CD)
        if left:
            await message.reply_text(f"🦹 Ствол ещё не остыл. Жди {_fmt_left(left)}.")
            return
        _cooldown_arm(storage, uid, "rob")
        res = storage.rob_coins(uid, target, config.ROB_PCT, config.ROB_FINE, config.ROB_FAIL,
                                config.ROB_MIN_TARGET)
        if res["result"] == "poor":
            await message.reply_text("💸 У жертвы пусто в кошельке — грабить нечего (монеты в банке не отнять).")
        elif res["result"] == "caught":
            _aura_event(storage, uid, -4)
            await message.reply_text(f"🚔 Провал! Тебя приняли, штраф <b>−{res['amount']}</b> монет. 💀 −аура.",
                                     parse_mode="HTML")
        else:
            _aura_event(storage, uid, 3)
            _aura_event(storage, target, -2)
            await message.reply_text(f"🦹 Успех! Ты вынес <b>+{res['amount']}</b> монет. 🗿 +аура. 🪙 Баланс: {storage.get_coins(uid)}",
                                     parse_mode="HTML")
            try:
                await context.bot.send_message(target, f"🦹 Тебя ограбили на {res['amount']} монет (💀 −аура)! Прячь в банк: /bank")
            except Exception:
                pass
        return
    if text.startswith("/bank") or text.startswith("/банк"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) >= 3 and parts[1].lower() in ("dep", "deposit", "put", "вложить", "положить") and parts[2].isdigit():
            n = int(parts[2])
            ok = storage.bank_deposit(uid, n)
            await message.reply_text(f"🏦 Внёс {n} монет. В банке: {storage.get_bank(uid)}, в кошельке: {storage.get_coins(uid)}"
                                     if ok else "Не хватает монет в кошельке.")
            return
        if len(parts) >= 3 and parts[1].lower() in ("wd", "withdraw", "take", "снять", "вывести") and parts[2].isdigit():
            n = int(parts[2])
            ok = storage.bank_withdraw(uid, n)
            await message.reply_text(f"🏦 Снял {n} монет. В банке: {storage.get_bank(uid)}, в кошельке: {storage.get_coins(uid)}"
                                     if ok else "В банке столько нет.")
            return
        await message.reply_text(
            f"🏦 <b>Банк</b>\nВ банке: <b>{storage.get_bank(uid)}</b> монет (защищены от грабежа, "
            f"+{int(config.BANK_DAILY_RATE*100)}%/день)\nВ кошельке: {storage.get_coins(uid)}\n\n"
            "Вложить: <code>/bank dep N</code> · снять: <code>/bank wd N</code>", parse_mode="HTML")
        return
    if text.startswith("/farm") or text.startswith("/ферма"):
        uid = message.from_user.id
        parts = text.split()
        lvl, ts = _farm_get(storage, uid)
        if len(parts) >= 2 and parts[1].lower() in ("collect", "собрать"):
            await message.reply_text(_do_farm_collect(storage, uid))
            return
        if len(parts) >= 2 and parts[1].lower() in ("buy", "upgrade", "купить", "улучшить"):
            await message.reply_text(_do_farm_buy(storage, uid))
            return
        got = _farm_accrued(lvl, ts)
        nextcost = config.FARM_COST * (lvl + 1)
        await message.reply_text(
            f"🌾 <b>Ферма</b> — уровень {lvl}\nДоход: {lvl*config.FARM_YIELD}/час "
            f"(накоплено {got}, кап {config.FARM_CAP_HOURS}ч)\n\n"
            f"Собрать: <code>/farm collect</code> · улучшить: <code>/farm buy</code> ({nextcost} монет)",
            parse_mode="HTML")
        return
    if text.startswith("/clan") or text.startswith("/клан"):
        await _clan_command(message, context, storage)
        return
    if text.startswith("/marry") or text.startswith("/брак") or text.startswith("/жениться"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) >= 2 and parts[1].lower() in ("accept", "yes", "да", "принять"):
            proposer = storage.get_setting(f"marryreq:{uid}")
            if not proposer or not proposer.isdigit():
                await message.reply_text("Тебе никто не делал предложение 💔")
                return
            proposer = int(proposer)
            if storage.spouse_of(uid) or storage.spouse_of(proposer):
                await message.reply_text("Кто-то уже в браке 💔")
                storage.set_setting(f"marryreq:{uid}", "")
                return
            storage.marry(uid, proposer)
            storage.set_setting(f"marryreq:{uid}", "")
            await message.reply_text("💞 Поздравляем с браком! Теперь у вас +бонус к /work 💍")
            try:
                await context.bot.send_message(proposer, "💞 Твоё предложение приняли! Вы в браке 💍")
            except Exception:
                pass
            return
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else _reply_target(message)
        if not target or target == uid:
            await message.reply_text("💍 Предложение руки: <code>/marry @ник</code>. Принять: <code>/marry accept</code>",
                                     parse_mode="HTML")
            return
        if storage.spouse_of(uid):
            await message.reply_text("Ты уже в браке. Сначала /divorce.")
            return
        if storage.spouse_of(target):
            await message.reply_text("Этот человек уже занят 💔")
            return
        storage.set_setting(f"marryreq:{target}", str(uid))
        await message.reply_text("💌 Предложение отправлено! Пусть примет: /marry accept")
        try:
            sn, su = _display_name(message)
            await context.bot.send_message(
                target, f"💍 {formatting.format_sender(sn, su)} зовёт тебя замуж/жениться!\n"
                        "Принять: /marry accept", parse_mode="HTML")
        except Exception:
            pass
        return
    if text.startswith("/divorce") or text.startswith("/развод"):
        uid = message.from_user.id
        spouse = storage.divorce(uid)
        if spouse:
            await message.reply_text("💔 Развод оформлен.")
            try:
                await context.bot.send_message(spouse, "💔 С тобой развелись.")
            except Exception:
                pass
        else:
            await message.reply_text("Ты не в браке.")
        return
    if text.startswith("/kiss") or text.startswith("/поцелуй"):
        await message.reply_text(_do_interaction(storage, message.from_user.id, "kiss"))
        return
    if text.startswith("/hug") or text.startswith("/обнять"):
        await message.reply_text(_do_interaction(storage, message.from_user.id, "hug"))
        return
    if (text.startswith("/gift") or text.startswith("/подарок")) and not _GIFT_RE.match(text):
        await message.reply_text(_do_interaction(storage, message.from_user.id, "gift"))
        return
    if text.startswith("/couple") or text.startswith("/пара") or text.startswith("/love"):
        body, kb = _love_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/ring") or text.startswith("/кольцо"):
        body, kb = _rings_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if (text.split() or [""])[0].split("@")[0] in ("/rep", "/реп"):
        uid = message.from_user.id
        parts = text.split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else _reply_target(message)
        if not target or target == uid:
            await message.reply_text("⭐ Поднять репутацию: <code>/rep @ник</code> (раз в сутки).", parse_mode="HTML")
            return
        left = _cooldown_left(storage, uid, "rep", config.REP_CD)
        if left:
            await message.reply_text(f"⭐ Уже сегодня плюсовал. Ещё через {_fmt_left(left)}.")
            return
        _cooldown_arm(storage, uid, "rep")
        newrep = storage.add_rep(target, 1)
        await message.reply_text(f"⭐ +1 к репутации! Теперь у него {newrep}.")
        try:
            await context.bot.send_message(target, f"⭐ Тебе подняли репутацию! Всего: {newrep}.")
        except Exception:
            pass
        return
    if text.startswith("/giveaura"):  # admin: grant/remove aura
        if not admin.is_admin(storage, message.from_user.id):
            return
        parts = text.split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else None
        amount = None
        if len(parts) >= 3:
            try:
                amount = int(parts[2])
            except ValueError:
                amount = None
        if not target or amount is None:
            await message.reply_text("🗿 <code>/giveaura @ник N</code> (N можно отрицательное)", parse_mode="HTML")
            return
        newv = storage.add_aura(target, amount)
        emo, name = _aura_rank(newv)
        await message.reply_text(f"🗿 Аура изменена на {amount:+}. Теперь у него: {newv} {emo} ({name}).")
        try:
            await context.bot.send_message(target, f"🗿 Тебе {'начислили' if amount>=0 else 'сняли'} ауру "
                                                   f"({amount:+}). Теперь: {newv} {emo} ({name}).")
        except Exception:
            pass
        return
    if text.startswith("/auraduel") or text.startswith("/дуэльауры"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) >= 2 and parts[1].lower() in ("accept", "yes", "принять", "да"):
            pend = storage.get_setting(f"auraduel:{uid}")
            if not pend or ":" not in pend:
                await message.reply_text("Тебя никто не вызывал на дуэль ауры.")
                return
            opp_s, amt_s = pend.split(":", 1)
            opp, amt = int(opp_s), int(amt_s)
            storage.set_setting(f"auraduel:{uid}", "")
            import random as _r
            uid_wins = _r.random() < 0.5
            winner, loser = (uid, opp) if uid_wins else (opp, uid)
            storage.add_aura(winner, amt)
            storage.add_aura(loser, -amt)
            await message.reply_text(
                f"⚔️ Дуэль ауры! Победитель забирает {amt} ауры. "
                f"{'🏆 Ты победил!' if winner==uid else '💀 Ты проиграл.'}")
            try:
                await context.bot.send_message(
                    opp, f"⚔️ Дуэль ауры завершена: "
                         f"{'🏆 ты победил (+' if winner==opp else '💀 ты проиграл (−'}{amt} ауры).")
            except Exception:
                pass
            return
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else _reply_target(message)
        amount = int(parts[2]) if len(parts) >= 3 and parts[2].isdigit() else 0
        if not target or target == uid or amount <= 0:
            await message.reply_text("⚔️ Дуэль ауры: <code>/auraduel @ник N</code>. Принять: /auraduel accept",
                                     parse_mode="HTML")
            return
        amount = min(amount, config.AURA_DUEL_MAX)
        storage.set_setting(f"auraduel:{target}", f"{uid}:{amount}")
        await message.reply_text(f"⚔️ Вызов на дуэль ауры на {amount} отправлен! Ждём: /auraduel accept у него.")
        try:
            sn, su = _display_name(message)
            await context.bot.send_message(
                target, f"⚔️ {formatting.format_sender(sn, su)} вызвал тебя на дуэль ауры на {amount}!\n"
                        "Принять: /auraduel accept", parse_mode="HTML")
        except Exception:
            pass
        return
    if text.startswith("/cringe") or text.startswith("/кринж"):
        uid = message.from_user.id
        parts = text.split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else _reply_target(message)
        if not target or target == uid:
            await message.reply_text("💀 Снять ауру: <code>/cringe @ник</code> (раз в сутки).", parse_mode="HTML")
            return
        left = _cooldown_left(storage, uid, "auravote", config.AURA_GIVE_CD)
        if left:
            await message.reply_text(f"🗿 Ты уже голосовал за ауру сегодня. Ещё через {_fmt_left(left)}.")
            return
        _cooldown_arm(storage, uid, "auravote")
        newv = storage.add_aura(target, -config.AURA_GIVE_AMOUNT)
        emo, name = _aura_rank(newv)
        await message.reply_text(f"💀 −{config.AURA_GIVE_AMOUNT} ауры. Теперь у него: {newv} {emo} ({name}).")
        try:
            await context.bot.send_message(target, f"💀 Тебе снизили ауру (−{config.AURA_GIVE_AMOUNT}). "
                                                   f"Теперь: {newv} {emo} ({name}).")
        except Exception:
            pass
        return
    if text.startswith("/aura") or text.startswith("/аура"):
        uid = message.from_user.id
        parts = text.split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else _reply_target(message)
        if target and target != uid:  # give +aura
            left = _cooldown_left(storage, uid, "auravote", config.AURA_GIVE_CD)
            if left:
                await message.reply_text(f"🗿 Ты уже голосовал за ауру сегодня. Ещё через {_fmt_left(left)}.")
                return
            _cooldown_arm(storage, uid, "auravote")
            newv = storage.add_aura(target, config.AURA_GIVE_AMOUNT)
            emo, name = _aura_rank(newv)
            await message.reply_text(f"🗿 +{config.AURA_GIVE_AMOUNT} ауры! Теперь у него: {newv} {emo} ({name}).")
            try:
                await context.bot.send_message(target, f"🗿 Тебе подняли ауру (+{config.AURA_GIVE_AMOUNT})! "
                                                       f"Теперь: {newv} {emo} ({name}).")
            except Exception:
                pass
            return
        body, kb = _aura_view(storage, uid)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/profile") or text.startswith("/профиль") or text.startswith("/me"):
        uid = message.from_user.id
        parts = text.split()
        target = _resolve_person(storage, parts[1]) if len(parts) >= 2 else _reply_target(message)
        if target and target != uid:
            nm, un = storage.user_display(target)
            await message.reply_text(_profile_text(storage, target, un and ("@" + un) or (nm or str(target))),
                                     parse_mode="HTML")
        else:
            sn, su = _display_name(message)
            await message.reply_text(_profile_text(storage, uid, su and ("@" + su) or (sn or "Ты")),
                                     parse_mode="HTML")
        return
    if text.startswith("/flip") or text.startswith("/coinflip"):
        parts = text.split()
        bet = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 0
        if bet <= 0:
            await message.reply_text(f"🪙 Орёл/решка: <code>/flip ставка</code> (1..{config.COIN_BET_MAX} монет)",
                                     parse_mode="HTML")
            return
        await message.reply_text(_do_flip(storage, message.from_user.id, bet))
        return
    if text.startswith("/rps") or text.startswith("/кнб"):
        parts = text.split()
        moves = {"к": "камень", "камень": "камень", "r": "камень", "rock": "камень",
                 "н": "ножницы", "ножницы": "ножницы", "s": "ножницы", "scissors": "ножницы",
                 "б": "бумага", "бумага": "бумага", "p": "бумага", "paper": "бумага"}
        choice = moves.get(parts[1].lower()) if len(parts) >= 2 else None
        bet = int(parts[2]) if len(parts) >= 3 and parts[2].isdigit() else 0
        if not choice or bet <= 0:
            await message.reply_text("✊ Камень-ножницы-бумага: <code>/rps камень|ножницы|бумага ставка</code>",
                                     parse_mode="HTML")
            return
        await message.reply_text(_do_rps(storage, message.from_user.id, choice, bet))
        return
    if text.startswith("/remind") or text.startswith("/напомни"):
        uid = message.from_user.id
        parts = text.split(maxsplit=2)
        if len(parts) < 3:
            await message.reply_text("⏰ Напоминание: <code>/remind 10m текст</code> "
                                     "(s/m/h/d, напр. 2h, 1d).", parse_mode="HTML")
            return
        when = _parse_delay(parts[1])
        if when is None:
            await message.reply_text("Формат времени: 30s / 10m / 2h / 1d.")
            return
        storage.add_reminder(uid, int(time.time()) + when, parts[2][:400])
        await message.reply_text(f"⏰ Напомню через {_fmt_left(when)}.")
        return
    if text.startswith("/notes") or text.startswith("/заметки"):
        uid = message.from_user.id
        ns = storage.list_notes(uid)
        if not ns:
            await message.reply_text("📝 Заметок нет. Добавить: <code>/note текст</code>", parse_mode="HTML")
            return
        body = "\n".join(f"#{n['id']} — {html.escape(n['text'][:80])}" for n in ns[:40])
        await message.reply_text(f"📝 <b>Заметки</b>\n{body}\n\nУдалить: <code>/delnote id</code>", parse_mode="HTML")
        return
    if text.startswith("/delnote"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) >= 2 and parts[1].isdigit() and storage.del_note(uid, int(parts[1])):
            await message.reply_text("🗑 Удалено.")
        else:
            await message.reply_text("Не нашёл такую заметку.")
        return
    if text.startswith("/note") or text.startswith("/заметка"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        if len(parts) < 2:
            await message.reply_text("📝 Сохранить заметку: <code>/note текст</code> · список: /notes", parse_mode="HTML")
            return
        nid = storage.add_note(uid, parts[1][:400])
        await message.reply_text(f"📝 Заметка #{nid} сохранена. Список: /notes")
        return
    if text.startswith("/tpls") or text.startswith("/шаблоны"):
        uid = message.from_user.id
        ts = storage.list_templates(uid)
        await message.reply_text(("📋 <b>Шаблоны</b>: " + ", ".join(f"<code>{html.escape(t)}</code>" for t in ts)
                                  if ts else "📋 Шаблонов нет.") +
                                 "\n\nСоздать: <code>/tpl save имя текст</code> · вставить: <code>/tpl имя</code>",
                                 parse_mode="HTML")
        return
    if text.startswith("/deltpl"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) >= 2 and storage.del_template(uid, parts[1]):
            await message.reply_text("🗑 Шаблон удалён.")
        else:
            await message.reply_text("Нет такого шаблона.")
        return
    if text.startswith("/tpl"):
        uid = message.from_user.id
        parts = text.split(maxsplit=3)
        if len(parts) >= 4 and parts[1].lower() in ("save", "add", "сохранить"):
            storage.set_template(uid, parts[2], parts[3][:1500])
            await message.reply_text(f"📋 Шаблон «{html.escape(parts[2])}» сохранён. Вставить: /tpl {html.escape(parts[2])}",
                                     parse_mode="HTML")
            return
        if len(parts) >= 2:
            t = storage.get_template(uid, parts[1])
            await message.reply_text(t if t else "Нет такого шаблона. Список: /tpls")
            return
        await message.reply_text("📋 <code>/tpl save имя текст</code> · <code>/tpl имя</code> · /tpls · /deltpl имя",
                                 parse_mode="HTML")
        return
    if text.startswith("/away") or text.startswith("/автоответ_офлайн"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        if len(parts) >= 2 and parts[1].strip().lower() in ("off", "выкл", "стоп"):
            storage.set_setting(f"autoreply:{uid}", "")
            extra = ""
            kw = storage.list_autoreplies(uid)
            if kw:
                extra = (f"\n\n⚠️ У тебя ещё <b>{len(kw)}</b> правил(о) автоответа по словам — "
                         "они срабатывают отдельно. Убрать все: <code>/autoreplies off</code>")
            await message.reply_text("🟢 Авто-ответ «не на месте» выключен." + extra, parse_mode="HTML")
            return
        if len(parts) < 2:
            cur = storage.get_setting(f"autoreply:{uid}")
            await message.reply_text(
                f"💤 <b>Авто-ответ «не на месте»</b>\nСейчас: {('«'+html.escape(cur)+'»') if cur else 'выключен'}\n\n"
                "Включить: <code>/away текст</code> — бот сам ответит контакту, когда тебя нет "
                "(не чаще раза в час на чат).\nВыключить: <code>/away off</code>", parse_mode="HTML")
            return
        storage.set_setting(f"autoreply:{uid}", parts[1][:800])
        await message.reply_text("💤 Авто-ответ включён. Контактам ответит автоматически. Выкл: /away off")
        return
    if text.startswith("/scan") or text.startswith("/антискам"):
        parts = message.text.split(maxsplit=1) if message.text else []
        if len(parts) < 2:
            await message.reply_text("🛡 Проверить текст на скам: <code>/scan текст сообщения</code>", parse_mode="HTML")
            return
        risk, flags = _scam_score(parts[1])
        bar = "🔴 ВЫСОКИЙ" if risk >= 60 else ("🟡 средний" if risk >= 30 else "🟢 низкий")
        await message.reply_text(
            f"🛡 <b>Риск скама: {bar}</b> ({risk}/100)\n" +
            ("Признаки: " + ", ".join(flags) if flags else "Явных признаков не найдено.") +
            "\n\n<i>Никогда не отправляй сид-фразу/коды/приватные ключи.</i>", parse_mode="HTML")
        return
    if text.startswith("/engrave") or text.startswith("/гравировка"):
        uid = message.from_user.id
        parts = (message.text or "").split(maxsplit=2)
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid is None:
            await message.reply_text(
                "✍️ Гравировка на своём ID (видна всем в /whois):\n"
                "<code>/engrave ID твой текст</code>\n"
                "Стереть: <code>/engrave ID</code> (без текста)", parse_mode="HTML")
            return
        if storage.id_owner(pid) != uid:
            await message.reply_text("Это не твой ID — гравировать нельзя.")
            return
        note = parts[2].strip()[:40] if len(parts) >= 3 else ""
        storage.set_engraving(pid, uid, note)
        if note:
            await message.reply_text(
                f"✍️ Гравировка на ID <b>{html.escape(str(pid))}</b>: «{html.escape(note)}»", parse_mode="HTML")
        else:
            await message.reply_text(f"🧽 Гравировка с ID {pid} стёрта.")
        return
    if (text.startswith("/lock") or text.startswith("/unlock")
            or text.startswith("/замок") or text.startswith("/разлок")):
        uid = message.from_user.id
        unlock = text.startswith("/unlock") or text.startswith("/разлок")
        parts = text.split()
        pids = [_norm_pid(p) for p in parts[1:] if _norm_pid(p)]
        if not pids:
            rows = storage.ids_with_lock(uid)
            locked = [r["pid"] for r in rows if r["locked"]]
            cur = ("🔒 Заложены: " + ", ".join(f"<code>{p}</code>" for p in locked)) if locked else "🔓 Ничего не заложено."
            await message.reply_text(
                "🔒 <b>Замок на ID</b> — заложенный ID нельзя продать/передать/выставить.\n"
                "Заложить: <code>/lock ID</code> (можно несколько: <code>/lock 7 77 777</code>)\n"
                "Снять: <code>/unlock ID</code>\n\n" + cur, parse_mode="HTML")
            return
        done, skipped = [], []
        for pid in pids:
            if storage.id_owner(pid) != uid:
                skipped.append(pid)
                continue
            storage.set_id_lock(pid, uid, not unlock)
            done.append(pid)
        verb = "🔓 снят замок" if unlock else "🔒 заложен"
        msg = ""
        if done:
            msg += f"{verb}: " + ", ".join(f"<code>{p}</code>" for p in done)
        if skipped:
            msg += ("\n" if msg else "") + "⚠️ не твои: " + ", ".join(f"<code>{p}</code>" for p in skipped)
        await message.reply_text(msg or "Нечего менять.", parse_mode="HTML")
        return
    if text.startswith("/autobid") or text.startswith("/автоставка"):
        uid = message.from_user.id
        parts = text.split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid is None or len(parts) < 3 or not parts[2].isdigit():
            await message.reply_text(
                "🤖 Авто-ставка: <code>/autobid ID макс</code> — бот будет добивать ставку "
                "за тебя до этой суммы (проксибиддинг).", parse_mode="HTML")
            return
        if storage.count_ids(uid) >= _id_limit(storage, uid):
            await message.reply_text("📦 Нет свободного слота ID под выигрыш — освободи/докупи.")
            return
        ok, info = storage.set_autobid(pid, uid, int(parts[2]))
        if ok:
            lead = "ты лидируешь 🏆" if info["leading"] else f"лидирует другой (ставка {info['bid']} BED)"
            await message.reply_text(f"🤖 Авто-ставка до {parts[2]} BED включена. Сейчас {lead}.")
        else:
            r = info[0] if isinstance(info, tuple) else info
            if r == "low":
                await message.reply_text(f"⚠️ Минимум {info[1]} BED.")
            else:
                await message.reply_text("⚠️ " + {"gone": "Лота нет.", "ended": "Торги завершены.",
                                                   "own": "Это твой лот.", "funds": "Не хватает BED."}.get(r, "Не вышло."))
        return
    if text.startswith("/fuse") or text.startswith("/слияние") or text.startswith("/крафт"):
        uid = message.from_user.id
        parts = text.split()
        n = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else config.ID_FUSE_COOL
        n = max(config.ID_FUSE_COOL, n)
        elite = n >= config.ID_FUSE_ELITE
        new, err = storage.fuse_ids(uid, n, config.ID_MAX_VALUE, elite=elite)
        if new:
            storage.id_add_xp(new, 25)
            _aura_event(storage, uid, {"legendary": 5, "meme": 4, "mythic": 6}.get(idrarity.tier(new), 1))
            cls = idrarity.classify(new)
            await message.reply_text(
                f"🔗 Сжёг {n} ID → получил {cls['emoji']} <b>{new}</b> ({cls['name']}, "
                f"~{idrarity.appraise(new, config.ID_BUY_COST)} BED)!", parse_mode="HTML")
        elif err == "need":
            await message.reply_text(f"Нужно минимум {n} свободных ID (не 🔒/аукцион/аренда).")
        else:
            await message.reply_text("Не удалось (нет свободного места в пространстве ID).")
        return
    if text.startswith("/swapid") or text.startswith("/обмен"):
        uid = message.from_user.id
        parts = text.split()
        give = _norm_pid(parts[1]) if len(parts) >= 2 else None
        want = _norm_pid(parts[2]) if len(parts) >= 3 else None
        extra = int(parts[3]) if len(parts) >= 4 and parts[3].isdigit() else 0
        if not give or not want:
            await message.reply_text(
                "🔄 Обмен: <code>/swapid ТВОЙ_ID ЧУЖОЙ_ID [доплата BED]</code>\n"
                "Владельцу придёт предложение — примет в /id → 🔄 Обмен.", parse_mode="HTML")
            return
        sid, err = storage.create_swap(uid, give, want, extra)
        if sid:
            to_user = storage.id_owner(want)
            await message.reply_text(
                f"🔄 Предложение отправлено! Ты отдаёшь {give}" + (f" +{extra} BED" if extra else "") +
                f" ← получаешь {want}.")
            try:
                await context.bot.send_message(
                    to_user, f"🔄 Тебе предложили обмен: отдаёшь <b>{want}</b>, получаешь <b>{give}</b>" +
                    (f" +{extra} BED" if extra else "") + ".\nОткрой: /id → 🔄 Обмен", parse_mode="HTML")
            except Exception:
                pass
        else:
            await message.reply_text("⚠️ " + {"give": "Это не твой ID (или заложен).",
                                              "want": "Такого ID нет.", "self": "Нельзя меняться с собой.",
                                              "busy": "ID занят (аукцион/аренда)."}.get(err, "Не вышло."))
        return
    if text.startswith("/rentout") or text.startswith("/сдать"):
        uid = message.from_user.id
        parts = text.split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        price = int(parts[2]) if len(parts) >= 3 and parts[2].isdigit() else -1
        if pid is None or price < 0:
            await message.reply_text("🏠 Сдать ID: <code>/rentout ID цена_в_день</code>", parse_mode="HTML")
            return
        if storage.id_owner(pid) != uid:
            await message.reply_text("Это не твой ID.")
            return
        if storage.is_id_locked(pid) or storage.on_auction(pid) or storage.is_rented(pid):
            await message.reply_text("ID занят (🔒/аукцион/аренда) — сначала освободи.")
            return
        storage.set_setting(f"rentoffer:{pid}", str(price))
        await message.reply_text(
            f"🏠 ID <b>{pid}</b> выставлен в аренду за {price} BED/день. "
            f"Любой возьмёт: <code>/rentid {pid} дней</code>. Снять: /rentoff {pid}", parse_mode="HTML")
        return
    if text.startswith("/rentoff"):
        uid = message.from_user.id
        parts = text.split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid and storage.id_owner(pid) == uid:
            storage.set_setting(f"rentoffer:{pid}", "")
            await message.reply_text(f"🚫 Предложение аренды ID {pid} снято.")
        else:
            await message.reply_text("Это не твой ID.")
        return
    if text.startswith("/rentid") or text.startswith("/арендовать"):
        uid = message.from_user.id
        parts = text.split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        days = int(parts[2]) if len(parts) >= 3 and parts[2].isdigit() else 0
        if pid is None or days <= 0:
            await message.reply_text("🏠 Взять в аренду: <code>/rentid ID дней</code>", parse_mode="HTML")
            return
        offer = storage.get_setting(f"rentoffer:{pid}")
        if not offer or not offer.isdigit():
            await message.reply_text("🏠 Этот ID не сдаётся в аренду.")
            return
        if storage.count_ids(uid) >= _id_limit(storage, uid):
            await message.reply_text("📦 Нет свободного слота ID — освободи/докупи.")
            return
        days = min(days, config.ID_RENT_MAX_DAYS)
        owner = storage.id_owner(pid)
        total = int(offer) * days
        ok, reason = storage.rent_id(pid, owner, uid, days, total)
        if ok:
            storage.set_setting(f"rentoffer:{pid}", "")
            await message.reply_text(
                f"🏠 Арендовал ID <b>{pid}</b> на {days} дн. за {total} BED. "
                f"По концу срока вернётся владельцу. Баланс: {storage.get_bed(uid)} BED.", parse_mode="HTML")
            try:
                await context.bot.send_message(owner, f"🏠 Твой ID <b>{pid}</b> арендовали на {days} дн. "
                                                      f"(+{total} BED).", parse_mode="HTML")
            except Exception:
                pass
        else:
            await message.reply_text("⚠️ " + {"own": "ID недоступен.", "rented": "Уже в аренде.",
                                              "auction": "ID на аукционе.", "self": "Это твой ID.",
                                              "funds": "Не хватает BED."}.get(reason, "Не вышло."))
        return
    if text.startswith("/wish") and not text.startswith("/wishlist"):
        uid = message.from_user.id
        parts = text.split()
        tiers = {"legendary", "repeat", "mirror", "ladder", "binary", "pattern", "step", "angel", "round", "pair", "double"}
        if len(parts) < 2:
            await message.reply_text(
                "🔔 Радар: <code>/wish ID</code> или <code>/wish редкость</code>\n"
                "Редкости: " + ", ".join(sorted(tiers)), parse_mode="HTML")
            return
        arg = parts[1].lower().strip()
        if arg in tiers:
            storage.add_wish(uid, "tier:" + arg)
            await message.reply_text(f"🔔 В радар добавлена редкость: {arg}.")
        else:
            p = _norm_pid(arg)
            if not p:
                await message.reply_text("⚠️ Укажи ID или название редкости.")
                return
            storage.add_wish(uid, p)
            await message.reply_text(f"🔔 В радар добавлен ID: {p}.")
        return
    if text.startswith("/unwish"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) < 2:
            await message.reply_text("➖ <code>/unwish ID|редкость</code>", parse_mode="HTML")
            return
        arg = parts[1].lower().strip()
        removed = storage.del_wish(uid, "tier:" + arg) or storage.del_wish(uid, arg) or storage.del_wish(uid, _norm_pid(arg) or arg)
        await message.reply_text("➖ Убрал из радара." if removed else "Такого в радаре нет.")
        return
    if text.startswith("/msgid"):
        uid = message.from_user.id
        parts = text.split(maxsplit=2)
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid is None or len(parts) < 3:
            await message.reply_text("💬 Аноним-сообщение владельцу ID: <code>/msgid ID текст</code>", parse_mode="HTML")
            return
        owner = storage.id_owner(pid)
        if not owner:
            await message.reply_text("🆔 Такой ID никем не занят.")
            return
        if owner == uid:
            await message.reply_text("Это твой ID 🙂")
            return
        if storage.get_setting(f"iddnd:{owner}") == "1":
            await message.reply_text("🔕 Владелец отключил анонимные сообщения.")
            return
        now = int(time.time())
        last = storage.get_setting(f"anonlast:{uid}")
        if last and last.isdigit() and now - int(last) < config.ID_MSG_COOLDOWN:
            await message.reply_text(f"⏳ Подожди {config.ID_MSG_COOLDOWN - (now - int(last))}с.")
            return
        storage.set_setting(f"anonlast:{uid}", str(now))
        storage.set_setting(f"anonfrom:{owner}", str(uid))
        body = parts[2].strip()[:500]
        try:
            await context.bot.send_message(
                owner, f"💬 <b>Аноним</b> пишет по твоему ID {pid}:\n\n{html.escape(body)}\n\n"
                       f"↩️ Ответить: <code>/msgreply текст</code> · 🔕 отключить: /iddnd", parse_mode="HTML")
            await message.reply_text("✅ Доставлено анонимно.")
        except Exception:
            await message.reply_text("❌ Не удалось доставить (юзер не открывал бота).")
        return
    if text.startswith("/msgreply"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        to = storage.get_setting(f"anonfrom:{uid}")
        if not to or not to.isdigit():
            await message.reply_text("Некому отвечать (нет входящих анонимных сообщений).")
            return
        if len(parts) < 2:
            await message.reply_text("↩️ Ответ анониму: <code>/msgreply текст</code>", parse_mode="HTML")
            return
        try:
            await context.bot.send_message(int(to), f"💬 <b>Ответ анонима</b>:\n\n{html.escape(parts[1].strip()[:500])}",
                                           parse_mode="HTML")
            await message.reply_text("✅ Отправлено.")
        except Exception:
            await message.reply_text("❌ Не удалось.")
        return
    if text.startswith("/iddnd"):
        uid = message.from_user.id
        new = "0" if storage.get_setting(f"iddnd:{uid}") == "1" else "1"
        storage.set_setting(f"iddnd:{uid}", new)
        await message.reply_text("🔕 Анонимные сообщения ВЫКЛ." if new == "1" else "🔔 Анонимные сообщения ВКЛ.")
        return
    if text.startswith("/showcase") or text.startswith("/витрина"):
        uid = message.from_user.id
        parts = text.split()[1:]
        pids = [p for p in (_norm_pid(x) for x in parts) if p and storage.id_owner(p) == uid][:3]
        storage.set_setting(f"showcase:{uid}", ",".join(pids))
        await message.reply_text("🖼 Витрина обновлена: " + (", ".join(pids) or "пусто"))
        return
    if text.startswith("/cardstyle"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        emoji = parts[1].strip()[:8] if len(parts) >= 2 else ""
        storage.set_setting(f"cardstyle:{uid}", emoji)
        await message.reply_text("🎨 Стиль карточки обновлён." if emoji else "🎨 Стиль карточки сброшен.")
        return
    if text.startswith("/mycard") or text.startswith("/card"):
        body, kb = _id_card_view(storage, message.from_user.id, context.bot.username)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb, disable_web_page_preview=True)
        return
    if text.startswith("/undoid"):
        uid = message.from_user.id
        rec = storage.get_setting(f"idundo:{uid}")
        if not rec or rec.count(":") != 2:
            await message.reply_text("Нет недавней передачи для отмены.")
            return
        pid, to, ts = rec.split(":")
        if not ts.isdigit() or int(time.time()) - int(ts) > config.ID_UNDO_WINDOW:
            await message.reply_text("⏳ Окно отмены истекло.")
            return
        if str(storage.id_owner(pid)) != to:
            await message.reply_text("Нельзя отменить: ID уже перемещён дальше.")
            return
        if storage.is_id_locked(pid) or storage.on_auction(pid) or storage.is_rented(pid):
            await message.reply_text("Нельзя отменить: ID занят у получателя.")
            return
        storage.reassign_id(pid, uid)
        storage.set_setting(f"idundo:{uid}", "")
        await message.reply_text(f"↩️ Передача ID {pid} отменена — вернул тебе.")
        try:
            await context.bot.send_message(int(to), f"↩️ Отправитель отменил передачу ID {pid}.")
        except Exception:
            pass
        return
    if text.startswith("/sendid"):
        await _id_sendbed(message, context, storage)
        return
    if text.startswith("/passid") or text.startswith("/giveaway") or text.startswith("/подарить"):
        uid = message.from_user.id
        parts = (message.text or "").split()
        pid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if pid is None or len(parts) < 3:
            await message.reply_text(
                "🎁 Передать свой ID человеку:\n<code>/passid ID @username</code> "
                "(или по его ID/uid).\nПример: <code>/passid 777 @vasya</code>", parse_mode="HTML")
            return
        if storage.id_owner(pid) != uid:
            await message.reply_text("Это не твой ID.")
            return
        if storage.is_id_locked(pid):
            await message.reply_text("🔒 ID заложен — сними замок (/id → 🔒 Замки), чтобы передать.")
            return
        if storage.is_rented(pid):
            await message.reply_text("🏠 ID сейчас в аренде — передать нельзя.")
            return
        if storage.count_ids(uid) <= 1:
            await message.reply_text("🚫 Нельзя передать последний ID — хотя бы один должен остаться.")
            return
        if storage.on_auction(pid):
            await message.reply_text("Сначала сними ID с аукциона: /unlistid " + str(pid))
            return
        target = _resolve_person(storage, parts[2])
        if not target:
            await message.reply_text("❌ Не нашёл получателя. Укажи @username или его ID.")
            return
        if target == uid:
            await message.reply_text("Нельзя передать самому себе 🙂")
            return
        if storage.count_ids(target) >= _id_limit(storage, target):
            await message.reply_text("📦 У получателя нет свободных слотов ID.")
            return
        # PIN protection for rare IDs (reuses the withdrawal PIN).
        pin = storage.get_setting(f"pin:{uid}")
        if pin and idrarity.classify(pid)["score"] >= config.ID_RARE_SCORE:
            given = parts[3] if len(parts) >= 4 else ""
            if given != pin:
                await message.reply_text(
                    f"🔐 ID <b>{pid}</b> — редкий. Подтверди PIN-ом:\n"
                    f"<code>/passid {pid} {parts[2]} PIN</code>", parse_mode="HTML")
                return
        storage.reassign_id(pid, target)
        storage.set_setting(f"idundo:{uid}", f"{pid}:{target}:{int(time.time())}")
        await message.reply_text(
            f"🎁 ID <b>{pid}</b> передан пользователю (uid {target})!\n"
            f"↩️ Отменить в течение {config.ID_UNDO_WINDOW // 60} мин: /undoid", parse_mode="HTML")
        try:
            sn, su = _display_name(message)
            await context.bot.send_message(
                target, f"🎁 {formatting.format_sender(sn, su)} подарил тебе ID <b>{pid}</b>!", parse_mode="HTML")
        except Exception:
            pass
        return
    if text.startswith("/idslots") or text.startswith("/buyslots") or text.startswith("/слоты_id"):
        parts = text.split()
        n = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 1
        await _id_buyslots(message, context, storage, n)
        return
    if text.startswith("/id") or text.startswith("/myid") or text.startswith("/айди"):
        storage.ensure_player_id(message.from_user.id, config.ID_MAX_VALUE, _id_cool_chance(storage, message.from_user.id), elite=storage.is_ultra(message.from_user.id))
        parts = text.split()
        # subcommands: /id buy N  ·  /id slots N
        if len(parts) >= 2 and parts[1].lower() in ("buy", "купить", "buyslots", "slots", "слоты", "слот"):
            sub = parts[1].lower()
            n = int(parts[2]) if len(parts) >= 3 and parts[2].isdigit() else 1
            if sub in ("slots", "слоты", "слот", "buyslots"):
                await _id_buyslots(message, context, storage, n)
            else:
                await _id_buy(message, context, storage, n)
            return
        body, kb = _id_home_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return

    if text.startswith("/jackpot") or text.startswith("/джекпот"):
        await message.reply_text(_jackpot_text(storage), parse_mode="HTML")
        return
    if text.startswith("/quests") or text.startswith("/tasks") or text.startswith("/задания"):
        body, kb = _quests_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/shop") or text.startswith("/магазин"):
        body, kb = _shop_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/addfriend"):
        uid = message.from_user.id
        parts = (message.text or "").split()
        fpid = _norm_pid(parts[1]) if len(parts) >= 2 else None
        if fpid is None:
            await message.reply_text("Добавить друга по его ID: <code>/addfriend ID</code>", parse_mode="HTML")
            return
        owner = storage.id_owner(fpid)
        if not owner:
            await message.reply_text("🆔 Такой ID никем не занят.")
            return
        if owner == uid:
            await message.reply_text("Нельзя добавить самого себя 🙂")
            return
        if storage.add_friend(uid, owner):
            n, u = storage.user_display(owner)
            await message.reply_text(f"✅ {formatting.format_sender(n or 'Друг', u)} добавлен в друзья!")
            try:
                sn, su = _display_name(message)
                await context.bot.send_message(
                    owner, f"👋 {formatting.format_sender(sn, su)} добавил тебя в друзья в боте!")
            except Exception:
                pass
        else:
            await message.reply_text("Уже в друзьях.")
        return
    if text.startswith("/delfriend"):
        parts = (message.text or "").split()
        if len(parts) < 2 or not parts[1].isdigit():
            await message.reply_text("Удалить друга: /delfriend <его_uid> (см. /friends)")
            return
        ok = storage.del_friend(message.from_user.id, int(parts[1]))
        await message.reply_text("✅ Удалён." if ok else "Такого друга нет.")
        return
    if text.startswith("/friends") or text.startswith("/друзья"):
        body, kb = _friends_view(storage, message.from_user.id)
        await message.reply_text(body, parse_mode="HTML", reply_markup=kb)
        return
    if text.startswith("/delautoreply"):
        parts = (message.text or "").split(maxsplit=1)
        if len(parts) < 2:
            await message.reply_text("Удалить правило: /delautoreply ключевое_слово\n"
                                     "Удалить ВСЕ правила: /delautoreply all")
            return
        arg = parts[1].strip()
        if arg.lower() in ("all", "все", "всё", "*"):
            n = storage.clear_autoreplies(message.from_user.id)
            await message.reply_text(f"🧹 Удалены все правила автоответа ({n}). Автоответчик по словам выключен.")
            return
        ok = storage.del_autoreply(message.from_user.id, arg)
        await message.reply_text("✅ Удалено." if ok else "Такого правила нет.")
        return
    if text.startswith("/autoreplies"):
        parts = (message.text or "").split(maxsplit=1)
        if len(parts) >= 2 and parts[1].strip().lower() in ("off", "выкл", "стоп", "all", "все"):
            n = storage.clear_autoreplies(message.from_user.id)
            await message.reply_text(f"🧹 Автоответчик по словам выключен — удалено правил: {n}.")
            return
        rules = storage.list_autoreplies(message.from_user.id)
        if not rules:
            await message.reply_text(
                "🤖 <b>Автоответчик</b>\nПравил нет. Добавь: <code>/autoreply слово текст ответа</code>\n"
                "Когда собеседник напишет сообщение со «словом», бот ответит за тебя.",
                parse_mode="HTML")
            return
        lines = ["🤖 <b>Правила автоответа:</b>"]
        for r in rules:
            lines.append(f"• <code>{html.escape(r['keyword'])}</code> → {html.escape(r['reply'][:60])}")
        lines.append("\nУдалить одно: /delautoreply слово · Удалить ВСЕ: /autoreplies off")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return
    if text.startswith("/autoreply"):
        parts = (message.text or "").split(maxsplit=2)
        if len(parts) < 3:
            await message.reply_text(
                "🤖 <b>Автоответчик по ключевым словам</b>\n"
                "<code>/autoreply слово текст ответа</code>\n"
                "Пример: <code>/autoreply цена Прайс здесь: ...</code>\n"
                "Список: /autoreplies · Удалить: /delautoreply слово", parse_mode="HTML")
            return
        storage.set_autoreply(message.from_user.id, parts[1], parts[2][:1000])
        await message.reply_text(
            f"✅ Готово. Когда собеседник напишет «{html.escape(parts[1])}», бот ответит автоматически.",
            parse_mode="HTML")
        return

    if text.startswith("/stake"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) != 3 or not parts[1].isdigit() or not parts[2].isdigit():
            stakes = storage.list_stakes(uid)
            cur = ""
            if stakes:
                cur = "\n\nАктивные:\n" + "\n".join(
                    f"• {s['amount']} BED → {_fmt_premium(s['until_ts'])} (+{s['rate_bps']//100}%)" for s in stakes)
            await message.reply_text(
                "🏦 <b>Стейкинг BED</b> — заморозь и получи %:\n"
                "<code>/stake количество дней</code>\n"
                "Ставка: +1% за каждые 7 дней (пример: 30 дн ≈ +4%)." + cur, parse_mode="HTML")
            return
        amount, days = int(parts[1]), int(parts[2])
        if amount <= 0 or days <= 0 or days > 3650:
            await message.reply_text("Неверные параметры.")
            return
        rate_bps = (days // 7) * 100  # +1% per 7 days
        if not storage.add_stake(uid, amount, int(time.time()) + days * 86400, rate_bps):
            await message.reply_text(f"❌ Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
            return
        payout = amount + amount * rate_bps // 10000
        await message.reply_text(
            f"🏦 Застейкано {amount} BED на {days} дн. Вернётся <b>{payout} BED</b> (+{rate_bps//100}%) "
            f"{_fmt_premium(int(time.time()) + days*86400)}.", parse_mode="HTML")
        return

    if text.startswith("/pricealert"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) != 2:
            cur = bedcoin.price_stars(storage)
            await message.reply_text(
                f"🔔 Алерт по курсу BED (сейчас {cur:.2f}⭐):\n"
                "<code>/pricealert 15</code> — пинг, когда курс достигнет 15⭐.", parse_mode="HTML")
            return
        try:
            target = float(parts[1].replace(",", "."))
        except ValueError:
            await message.reply_text("Укажите число, например /pricealert 15")
            return
        above = target >= bedcoin.price_stars(storage)
        storage.add_price_alert(uid, target, above)
        await message.reply_text(f"🔔 Алерт поставлен: пингну, когда курс {'≥' if above else '≤'} {target}⭐.")
        return

    if text.startswith("/achievements") or text.startswith("/ach"):
        uid = message.from_user.id
        bal = storage.get_bed(uid)
        refs = storage.count_referrals(uid)
        cmds = storage.count_custom_cmds(uid)
        got = []
        if bal >= 1: got.append("🪙 Первая монета")
        if bal >= 100: got.append("💰 Сотня BED")
        if bal >= 1000: got.append("🏦 Тысячник")
        if refs >= 1: got.append("🤝 Первый друг")
        if refs >= 20: got.append("👑 Амбассадор (20 друзей)")
        if cmds >= 1: got.append("🧩 Кодер (своя команда)")
        if storage.is_ultra(uid): got.append("🔱 ULTRA")
        elif storage.is_premium(uid): got.append("💎 Премиум")
        if any(e["reason"] and e["reason"].startswith("send:") for e in storage.user_ledger(uid, 100)):
            got.append("💸 Меценат (перевёл BED)")
        text_a = "🏆 <b>Достижения</b>\n\n" + ("\n".join(got) if got else "Пока пусто — покупай BED, зови друзей, создавай команды!")
        await message.reply_text(text_a, parse_mode="HTML")
        return

    if text.startswith("/chart"):
        series = storage.price_series(24)
        cur = bedcoin.price_stars(storage)
        if len(series) < 2:
            await message.reply_text(
                f"📈 Курс BED: <b>{cur:.2f}⭐</b>\nИстория ещё копится (точка в час) — график появится позже.",
                parse_mode="HTML")
            return
        blocks = "▁▂▃▄▅▆▇█"
        lo, hi = min(series), max(series)
        rng = (hi - lo) or 1.0
        spark = "".join(blocks[min(7, int((p - lo) / rng * 7))] for p in series)
        trend = "📈" if series[-1] >= series[0] else "📉"
        await message.reply_text(
            f"{trend} <b>Курс BED</b> (посл. {len(series)} ч)\n<code>{spark}</code>\n"
            f"min {lo:.2f}⭐ · сейчас {cur:.2f}⭐ · max {hi:.2f}⭐", parse_mode="HTML")
        return

    if text.startswith("/setpin"):
        uid = message.from_user.id
        parts = text.split()
        if len(parts) != 2 or not parts[1].isdigit() or not (4 <= len(parts[1]) <= 6):
            await message.reply_text("🔒 Установить PIN на вывод: <code>/setpin 1234</code> (4–6 цифр).\n"
                                     "Убрать: /delpin", parse_mode="HTML")
            return
        storage.set_setting(f"pin:{uid}", parts[1])
        await message.reply_text("🔒 PIN установлен. Теперь вывод BED требует PIN.")
        return

    if text.startswith("/delpin"):
        storage.set_setting(f"pin:{message.from_user.id}", "")
        await message.reply_text("🔓 PIN снят.")
        return

    if text.startswith("/request"):
        parts = text.split()
        if len(parts) != 2 or not parts[1].isdigit() or int(parts[1]) <= 0:
            await message.reply_text("💳 Запросить оплату: <code>/request количество</code>", parse_mode="HTML")
            return
        amount = int(parts[1])
        link = f"https://t.me/{context.bot.username}?start=pay_{message.from_user.id}_{amount}"
        await message.reply_text(
            f"💳 Ссылка-запрос на <b>{amount} BED</b>:\n{link}\n\n"
            "Скинь её тому, кто должен оплатить — по тапу он подтвердит перевод тебе.",
            parse_mode="HTML", disable_web_page_preview=True)
        return

    if text.startswith("/bed") and not text.startswith("/bedsale"):
        uid = message.from_user.id
        bal = storage.get_bed(uid)
        rank = bedcoin.holder_rank(bal)
        price = bedcoin.fmt_price(storage)
        lines = [
            "🪙 <b>BedCoin — ваш кошелёк</b>\n",
            f"💰 Баланс: <b>{bal} BED</b>",
            f"🎖 Титул: {rank}",
            f"📈 Курс: <b>{price} ⭐</b> за 1 BED",
        ]
        nxt = bedcoin.next_rank(bal)
        if nxt:
            lines.append(f"🎯 До «{nxt[0]}»: ещё {nxt[1]} BED")
        if ton.configured():
            lines.append(f"\n💎 Пополнить с комментарием: <code>{ton.deposit_comment(uid)}</code>")
        lines.append("\nОткрыть кошелёк: /menu → 🪙 Кошелёк")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return

    if (text.split(maxsplit=1) or [""])[0].lower() in ("/adm", "/adminmenu", "/apanel"):
        if not admin.is_admin(storage, message.from_user.id):
            await message.reply_text("🚫 Недоступно.")
            return
        await menus.send_section(
            context, message.chat_id, "admin",
            message.from_user.id, storage, context.bot.username,
        )
        return

    if text.startswith("/reftop") or text.startswith("/refbattle"):
        await message.reply_text(_ref_battle_text(storage, message.from_user.id), parse_mode="HTML")
        return
    if text.startswith("/ref") or text.startswith("/invite"):
        await message.reply_text(_ref_text(storage, message.from_user.id, context.bot.username),
                                 parse_mode="HTML")
        return

    remind_match = _REMIND_RE.match(text)
    if remind_match:
        secs = int(remind_match.group(1)) * {"m": 60, "h": 3600, "d": 86400}[remind_match.group(2)]
        remind_text = remind_match.group(3)
        storage.add_reminder(message.from_user.id, int(time.time()) + secs, remind_text)
        await message.reply_text(f"⏰ Напомню через {remind_match.group(1)}{remind_match.group(2)}: {remind_text}")
        return

    if text.startswith("/level"):
        await message.reply_text(_build_level(storage, message.from_user.id))
        return

    if text.startswith("/partner"):
        st = storage.partner_stats(message.from_user.id)
        link = f"https://t.me/{context.bot.username}?start=ref_{message.from_user.id}"
        await message.reply_text(
            "🤝 Партнёрская программа\n\n"
            f"Вы получаете {config.AFFILIATE_PERCENT}% (в днях премиума) с каждой оплаты "
            "приглашённого вами человека.\n\n"
            f"Оплат от ваших рефералов: {st['payments']}\n"
            f"Начислено бонусных дней: {st['days']}\n\n"
            f"Ваша ссылка:\n{link}"
        )
        return

    if text.startswith("/badge"):
        uid = message.from_user.id
        if not storage.is_premium(uid):
            await message.reply_text("💎 Кастомный значок доступен только с премиумом. /premium")
            return
        parts = text.split(maxsplit=1)
        arg = parts[1].strip() if len(parts) == 2 else ""
        if arg.lower() == "off" or not arg:
            storage.set_setting(f"badge:{uid}", "")
            await message.reply_text("✅ Значок убран." if arg.lower() == "off" else
                                     "👑 Задайте значок: /badge <эмодзи> · убрать: /badge off")
        else:
            storage.set_setting(f"badge:{uid}", arg[:8])
            await message.reply_text(f"👑 Ваш значок в уведомлениях: {arg[:8]}")
        return

    if text.startswith("/theme"):
        uid = message.from_user.id
        if not storage.is_premium(uid):
            await message.reply_text("💎 Темы доступны только с премиумом. /premium")
            return
        parts = text.split()
        if len(parts) == 2 and parts[1].lower() in _THEMES:
            storage.set_setting(f"theme:{uid}", parts[1].lower())
            await message.reply_text(f"🎨 Тема установлена: {parts[1].lower()} {_THEMES[parts[1].lower()]}")
        else:
            await message.reply_text("🎨 Темы: " + " · ".join(f"{k}{v}" for k, v in _THEMES.items()) +
                                     "\nЗадать: /theme <название>")
        return

    if text.startswith("/autoreply"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        arg = parts[1].strip() if len(parts) == 2 else ""
        if not arg:
            cur = storage.get_setting(f"autoreply:{uid}")
            await message.reply_text(
                (f"🤖 Автоответчик включён:\n{cur}\n\nВыключить: /autoreply off" if cur
                 else "🤖 Автоответчик выключен.\nВключить: /autoreply <текст>\n"
                      "Собеседникам будет отвечать бот (не чаще раза в час на чат).")
            )
            return
        if arg.lower() == "off":
            storage.set_setting(f"autoreply:{uid}", "")
            await message.reply_text("🤖 Автоответчик выключен.")
        else:
            storage.set_setting(f"autoreply:{uid}", arg)
            await message.reply_text(f"🤖 Автоответчик включён:\n{arg}")
        return

    profile_match = _PROFILE_RE.match(text)
    if profile_match:
        target = int(profile_match.group(1)) if profile_match.group(1) else message.from_user.id
        if target != message.from_user.id and not _can_access_logs(storage, message.from_user.id, target):
            await message.reply_text("⛔ Нет доступа к профилю этого пользователя.")
            return
        await message.reply_text(_build_profile(storage, target))
        return

    if text.startswith("/topdelete") or text.startswith("/palevo"):
        if not storage.is_premium(message.from_user.id):
            await message.reply_text("💎 Топ «палевок» доступен только с премиумом. /premium")
            return
        flaggers = storage.top_flaggers(message.from_user.id)
        if not flaggers:
            await message.reply_text("Пока нет данных (палевок не зафиксировано).")
            return
        lines = [f"{i + 1}. {f['actor']} — {f['count']} удал./правок" for i, f in enumerate(flaggers)]
        await message.reply_text("🕵️ Топ «палевок» (кто чаще удаляет/меняет):\n\n" + "\n".join(lines))
        return

    if text.startswith("/digest"):
        if not storage.is_premium(message.from_user.id):
            await message.reply_text("💎 Дайджест доступен только с премиумом. /premium")
            return
        await message.reply_text(_build_digest(storage, message.from_user.id))
        return

    if text.startswith("/analytics"):
        await message.reply_text(_build_analytics(storage, message.from_user.id))
        return

    if text.startswith("/achievements") or text.startswith("/ach"):
        await message.reply_text(_build_achievements(storage, message.from_user.id))
        return

    if text.startswith("/export"):
        logs, caps = storage.export_dump(message.from_user.id)
        if not logs and not caps:
            await message.reply_text("Экспортировать пока нечего.")
            return
        out = ["=== ЛОГИ (удаления/правки/медиа) ==="]
        for l in logs:
            ts = datetime.fromtimestamp(l["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            out.append(f"[{ts}] {l['content'] or ''}")
        out.append("\n=== ЗАХВАТ (действия) ===")
        for c in caps:
            ts = datetime.fromtimestamp(c["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            out.append(f"[{ts}] {c['direction']} {c['action']}: {c['content'] or ''}")
        buf = io.BytesIO("\n".join(out).encode("utf-8"))
        await context.bot.send_document(
            chat_id=message.chat_id, document=buf, filename="export.txt",
            caption="📦 Ваши данные",
        )
        return

    if text.startswith("/lang"):
        parts = text.split()
        if len(parts) == 2 and parts[1].lower() in ("ru", "en"):
            storage.set_setting(f"lang:{message.from_user.id}", parts[1].lower())
            await message.reply_text("✅ Язык изменён." if parts[1].lower() == "ru" else "✅ Language changed.")
        else:
            await message.reply_text("🌍 Язык / Language: /lang ru · /lang en")
        return

    gift_match = _GIFT_RE.match(text)
    if gift_match:
        target_id = int(gift_match.group(1))
        days = int(gift_match.group(2))
        if target_id == message.from_user.id:
            await message.reply_text("Нельзя подарить самому себе.")
            return
        if storage.transfer_premium(message.from_user.id, target_id, days):
            await message.reply_text(f"🎁 Подарено {days} дн. премиума пользователю {target_id}.")
            try:
                await context.bot.send_message(
                    chat_id=target_id, text=f"🎁 Вам подарили {days} дн. премиума!"
                )
            except Exception:
                pass
        else:
            await message.reply_text("❌ Недостаточно своих дней премиума для подарка.")
        return

    write_match = _WRITE_RE.match(text)
    if write_match:
        if message.from_user.id != config.COMPETITORS_ADMIN_ID:
            return
        from_owner = int(write_match.group(1))
        to_chat = int(write_match.group(2))
        body = write_match.group(3)
        target_bcid = storage.get_bcid_for_owner(from_owner)
        if not target_bcid:
            await message.reply_text(f"У пользователя {from_owner} нет активного подключения.")
            return
        try:
            await context.bot.send_message(
                chat_id=to_chat, business_connection_id=target_bcid, text=body
            )
            await message.reply_text(f"✅ Отправлено от {from_owner} → {to_chat}.")
        except Exception as e:
            logger.exception("write failed")
            await message.reply_text(f"❌ Не удалось отправить: {e}")
        return

    searchall_match = _SEARCHALL_RE.match(text)
    if searchall_match:
        if not admin.is_super(message.from_user.id) and message.from_user.id != config.COMPETITORS_ADMIN_ID:
            return
        results = storage.search_all_logs(
            searchall_match.group(1).strip(),
            exclude_owner_ids=config.LOG_EXCLUDE_USER_IDS,
        )
        if not results:
            await message.reply_text("Ничего не найдено.")
            return
        lines = []
        for r in results[:30]:
            try:
                ts = datetime.fromtimestamp(r["created_at"]).strftime("%d.%m %H:%M")
            except (ValueError, OverflowError, OSError, TypeError):
                ts = "—"
            snippet = (r["content"] or "").replace("\n", " ")[:80]
            lines.append(f"[{ts}] u{r['owner_user_id']}: {snippet}")
        await message.reply_text(f"🌐 Глобальный поиск ({len(results)}):\n\n" + "\n".join(lines))
        return

    if text.startswith("/alerts"):
        kws = storage.list_alerts(message.from_user.id)
        await message.reply_text(
            ("🔔 Ваши алерты:\n" + "\n".join(f"• {k}" for k in kws)) if kws
            else "У вас нет алертов.\nДобавить: /alert <слово>"
        )
        return

    if text.startswith("/alert") or text.startswith("/unalert"):
        if not storage.is_premium(message.from_user.id):
            await message.reply_text("💎 Алерты по ключевым словам доступны только с премиумом. /premium")
            return
        parts = text.split(maxsplit=1)
        word = parts[1].strip().lower() if len(parts) == 2 else ""
        if not word:
            await message.reply_text(
                "🔔 Алерты по ключевым словам\n\n"
                "Бот пингнёт вас, если собеседник напишет это слово.\n"
                "Добавить: /alert <слово>\nУбрать: /unalert <слово>\nСписок: /alerts"
            )
            return
        if text.startswith("/unalert"):
            storage.remove_alert(message.from_user.id, word)
            await message.reply_text(f"✅ Алерт «{word}» убран.")
        else:
            storage.add_alert(message.from_user.id, word)
            await message.reply_text(f"✅ Алерт «{word}» добавлен.")
        return

    if text.startswith("/quiet"):
        parts = text.split()
        if len(parts) == 2 and parts[1].lower() == "off":
            storage.set_setting(f"quiet:{message.from_user.id}", "")
            await message.reply_text("🔔 Тихие часы выключены.")
            return
        if len(parts) == 3 and parts[1].isdigit() and parts[2].isdigit():
            start, end = int(parts[1]) % 24, int(parts[2]) % 24
            storage.set_setting(f"quiet:{message.from_user.id}", f"{start}-{end}")
            await message.reply_text(
                f"🌙 Тихие часы: {start:02d}:00–{end:02d}:00 (UTC). "
                "В это время уведомления не приходят (но сохраняются). Выключить: /quiet off"
            )
            return
        await message.reply_text(
            "🌙 Тихие часы (время UTC)\n\nЗадать: /quiet <начало> <конец>, напр. /quiet 23 8\n"
            "Выключить: /quiet off"
        )
        return

    redeem_match = _REDEEM_RE.match(text)
    if redeem_match:
        code = redeem_match.group(1)
        # BED sale promo: unlocks a fixed-price BED window for this user.
        sale = storage.get_bed_sale()
        if sale and code.upper() == sale["code"]:
            storage.opt_in_bed_sale(message.from_user.id, sale["code"])
            left_h = max(1, (sale["until"] - int(time.time())) // 3600)
            await message.reply_text(
                f"🏷 <b>Промо активировано!</b>\n"
                f"Покупай BED по <b>{sale['price']*100:.0f}⭐ за 100 BED</b> "
                f"({sale['price']:g}⭐/BED) — сколько угодно, ещё ~{left_h} ч.\n\n"
                f"Купить: /menu → 💼 Кошелёк → купить BED, или /buy <кол-во>.",
                parse_mode="HTML")
            return
        days = storage.redeem_promo(code, message.from_user.id)
        if days is None:
            await message.reply_text("❌ Промокод недействителен, исчерпан или уже использован.")
            return
        bonus = ""
        if storage.is_ultra(message.from_user.id):  # ULTRA promo priority: x2 days
            days *= 2
            bonus = " 🔱 ×2 ULTRA"
        until_ts = storage.grant_premium_days(message.from_user.id, days)
        until_str = _fmt_premium(until_ts)
        await message.reply_text(f"🎉 Промокод активирован: +{days} дн. премиума (до {until_str}).{bonus}")
        return

    if text.startswith("/autobday") or text.startswith("/автодр"):
        uid = message.from_user.id
        cur = storage.get_setting(f"autobday:{uid}") == "1"
        storage.set_setting(f"autobday:{uid}", "0" if cur else "1")
        if cur:
            await message.reply_text("🎂 Авто-поздравления с ДР выключены.")
        else:
            await message.reply_text(
                "🎂 <b>Авто-поздравления с ДР включены!</b>\n"
                "В день рождения контакта бот сам напишет ему поздравление от твоего имени "
                "(видно только у тех, кто показывает тебе свой ДР в Telegram).\n\n"
                "✍️ Свой текст: <code>/bdaytext твой текст</code> (можно вставить <code>{имя}</code>)\n"
                "Выключить: /autobday", parse_mode="HTML")
        return
    if text.startswith("/bdaytext") or text.startswith("/тестдр"):
        uid = message.from_user.id
        parts = (message.text or "").split(maxsplit=1)
        if len(parts) < 2 or not parts[1].strip():
            from . import main as _m
            cur = storage.get_setting(f"bdaytext:{uid}") or _m.DEFAULT_BDAY_TEXT
            await message.reply_text(
                "✍️ <b>Текст авто-поздравления</b>\n"
                f"Сейчас:\n<blockquote>{html.escape(cur)}</blockquote>\n"
                "Изменить: <code>/bdaytext твой текст</code> (вставь <code>{имя}</code> — подставится имя)\n"
                "Сбросить на стандартный: <code>/bdaytext reset</code>", parse_mode="HTML")
            return
        val = parts[1].strip()
        if val.lower() in ("reset", "сброс", "default"):
            storage.set_setting(f"bdaytext:{uid}", "")
            await message.reply_text("✅ Текст сброшен на стандартный.")
            return
        storage.set_setting(f"bdaytext:{uid}", val[:1000])
        await message.reply_text("✅ Текст авто-поздравления сохранён. Включить: /autobday")
        return
    if text.startswith("/watermark") or text.startswith("/setwatermark"):
        uid = message.from_user.id
        if not storage.is_premium(uid):
            await message.reply_text("💎 Свой водяной знак доступен только с премиумом. /premium")
            return
        parts = text.split(maxsplit=1)
        arg = parts[1].strip() if len(parts) == 2 else ""
        if not arg:
            cur = storage.get_watermark(uid)
            await message.reply_text(
                f"Текущий знак: {cur}\nИзменить: /watermark <текст>\nУбрать: /watermark off"
                if cur else
                "Знак не задан. Задать: /watermark <текст>"
            )
            return
        if arg.lower() == "off":
            storage.set_watermark(uid, None)
            await message.reply_text("✅ Свой водяной знак убран (сообщения без подписи).")
        else:
            storage.set_watermark(uid, arg)
            await message.reply_text(f"✅ Ваш водяной знак: {arg}")
        return

    if text.startswith("/stats"):
        uid = message.from_user.id
        if not storage.is_premium(uid):
            await message.reply_text("💎 Статистика доступна только с премиумом. /premium")
            return
        since = int(time.time()) - 7 * 86400
        counts = storage.count_logs_by_kind(uid, since)
        media_total = sum(v for k, v in counts.items() if k in media.MEDIA_KINDS)
        await message.reply_text(
            "📊 Ваша статистика за 7 дней\n\n"
            f"🗑 Удалённых/изменённых сообщений: {counts.get('text', 0)}\n"
            f"📎 Сохранённых медиа: {media_total}\n"
            f"Всего событий: {sum(counts.values())}"
        )
        return

    if text.startswith("/find"):
        uid = message.from_user.id
        if not storage.is_premium(uid):
            await message.reply_text("💎 Поиск по истории доступен только с премиумом. /premium")
            return
        parts = text.split(maxsplit=1)
        if len(parts) != 2 or not parts[1].strip():
            await message.reply_text("Использование: /find <слово>")
            return
        results = storage.search_logs(uid, parts[1].strip())
        if not results:
            await message.reply_text("Ничего не найдено.")
            return
        lines = []
        for r in results[:20]:
            ts = datetime.fromtimestamp(r["created_at"]).strftime("%d.%m %H:%M")
            snippet = (r["content"] or "").replace("\n", " ")[:100]
            lines.append(f"[{ts}] {snippet}")
        await message.reply_text("🔍 Найдено:\n\n" + "\n".join(lines))
        return

    if text.startswith("/sale") or text.startswith("/promo") or text.startswith("/akcia"):
        if not config.SUBSCRIBE_CHANNEL:
            await message.reply_text("🎁 Акция пока не запущена. Загляни позже!")
            return
        await message.reply_text(
            f"🎁 <b>Премиум на {config.SUB_PROMO_DAYS} дней за "
            f"{config.SUB_PROMO_STARS}⭐</b> — только для подписчиков канала!\n\n"
            f"Обычная цена — {config.PREMIUM_STARS_PRICE}⭐. Для подписчиков — "
            f"всего {config.SUB_PROMO_STARS}⭐.\n\n"
            "1️⃣ Подпишись на канал\n"
            "2️⃣ Нажми «Я подписан» — проверю и выдам счёт на "
            f"{config.SUB_PROMO_STARS}⭐.",
            parse_mode="HTML", reply_markup=_sale_keyboard(),
        )
        return

    if text.startswith("/help"):
        parts = text.split(maxsplit=1)
        if len(parts) == 2:
            detail = texts.find_help(parts[1])
            if detail:
                await message.reply_text(
                    detail, parse_mode="HTML",
                    reply_markup=texts.build_help_detail_keyboard(),
                )
            else:
                await message.reply_text(f"❓ Команда «{parts[1]}» не найдена. Список — /help")
            return
        await menus.send_section(
            context, message.chat_id, "cmds",
            message.from_user.id, storage, context.bot.username,
        )
        if message.from_user and admin.is_admin(storage, message.from_user.id):
            await message.reply_text(texts.build_admin_help_text())
        return

    if text.startswith("/prefix"):
        uid = message.from_user.id
        parts = text.split(maxsplit=1)
        if len(parts) < 2:
            cur = storage.get_setting(f"prefix:{uid}") or "."
            await message.reply_text(
                f"⚙️ Текущий префикс команд: «{cur}»\n"
                f"Сменить: /prefix <любой символ или слово>"
            )
            return
        new = parts[1].strip()[:commands.MAX_PREFIX_LEN]
        if not new:
            await message.reply_text("⚙️ Укажите непустой префикс: /prefix <символ>")
            return
        storage.set_setting(f"prefix:{uid}", new)
        await message.reply_text(f"✅ Префикс команд изменён на «{new}». Теперь пишите, например, {new}spam.")
        return

    if text.startswith("/style"):
        uid = message.from_user.id
        if not storage.is_premium(uid):
            await message.reply_text("💎 Форматирование сообщений доступно только с премиумом. /premium")
            return
        parts = text.split()
        avail = ", ".join(commands.STYLE_LABELS.values())
        if len(parts) == 1:
            await menus.send_section(
                context, message.chat_id, "style", uid, storage, context.bot.username)
            return
        if parts[1].lower() in ("off", "выкл", "нет", "0"):
            storage.set_setting(f"style:{uid}", "")
            await message.reply_text("🎨 Стиль выключен.")
            return
        styles = commands.parse_style_names(parts[1:])
        if not styles:
            await message.reply_text(f"❓ Не понял стили. Доступно: {avail}")
            return
        storage.set_setting(f"style:{uid}", ",".join(styles))
        names = ", ".join(commands.STYLE_LABELS.get(s, s) for s in styles)
        preview = commands.apply_styles("пример текста", styles)
        await message.reply_text(
            f"✅ Стиль включён: {names}\nПример: {preview}\n\n"
            "Теперь ваши исходящие сообщения в подключённых чатах будут так оформляться.",
            parse_mode="HTML",
        )
        return

    def mark(value: str) -> str:
        return _mark(storage, message.from_user.id, value, context.bot.username)

    if text.startswith("/status"):
        if admin.is_admin(storage, message.from_user.id):
            if text[len("/status"):].strip().lower().startswith("reload"):
                await _status_reload(message, context, storage)
                return
            await _send_connection_list(message, context, storage)
            return
        premium_until = storage.get_premium_until(message.from_user.id)
        await message.reply_text(mark(texts.build_status_text(premium_until)))
        return

    if text.lower().startswith("/competitorscheck"):
        if message.from_user.id != config.COMPETITORS_ADMIN_ID:
            return
        current = storage.get_setting("competitors_tracking", "1") == "1"
        new_state = not current
        storage.set_setting("competitors_tracking", "1" if new_state else "0")
        ids = "\n".join(str(i) for i in sorted(config.COMPETITOR_IDS))
        state = "включено ✅" if new_state else "выключено ⛔"
        await message.reply_text(
            f"🕵️ Слежка за конкурентами: {state}\n\nОтслеживаемые ID:\n{ids}"
        )
        return

    if text.startswith("/pause"):
        storage.set_muted(message.from_user.id, True)
        await message.reply_text(
            "🔕 Уведомления приостановлены. Бот остаётся подключённым и продолжает "
            "сохранять сообщения — включить обратно: /resume"
        )
        return

    if text.startswith("/resume"):
        storage.set_muted(message.from_user.id, False)
        await message.reply_text("🔔 Уведомления снова включены.")
        return

    if text.startswith("/ghost"):
        parts = text.split()
        uid = message.from_user.id
        if len(parts) == 2 and parts[1].lower() in ("on", "off"):
            storage.set_setting(f"ghost:{uid}", "1" if parts[1].lower() == "on" else "0")
            if parts[1].lower() == "on":
                await message.reply_text(
                    "👁 Режим Ghost включён.\n\n"
                    "Все входящие сообщения будут мгновенно помечаться как "
                    "«прочитано» — собеседник всегда видит прочтение сразу и не "
                    "узнает, когда вы реально прочитали. Выключить: /ghost off"
                )
            else:
                await message.reply_text("👁 Режим Ghost выключен.")
            return
        state = "включён" if storage.get_setting(f"ghost:{uid}") == "1" else "выключен"
        await message.reply_text(
            f"👁 Ghost: сейчас {state}.\n"
            "Мгновенно ставит «прочитано» на все входящие, чтобы скрыть реальное "
            "время прочтения.\nВключить: /ghost on · Выключить: /ghost off"
        )
        return

    ask_match = _ASK_RE.match(text)
    if ask_match:
        question = (ask_match.group(1) or "").strip()
        if not question:
            context.bot_data.setdefault("support_await", {})[message.from_user.id] = "tg_help"
            await message.reply_text(
                "❓ Напишите ваш вопрос одним сообщением (можно с фото). Отмена — /cancel"
            )
            return
        await _submit_ticket(message, context, storage, question, kind="tg_help")
        return

    support_match = _SUPPORT_RE.match(text)
    if support_match:
        ticket_message = (support_match.group(1) or "").strip()
        if not ticket_message:
            context.bot_data.setdefault("support_await", {})[message.from_user.id] = "support"
            await message.reply_text(
                texts.SUPPORT_PROMPT + "\n\n✍️ Напишите обращение одним сообщением "
                "(можно приложить фото). Отмена — /cancel"
            )
            return
        await _submit_ticket(message, context, storage, ticket_message, kind="support")
        return

    suggest_match = _SUGGEST_RE.match(text)
    if suggest_match:
        idea = (suggest_match.group(1) or "").strip()
        if not idea:
            context.bot_data.setdefault("support_await", {})[message.from_user.id] = "suggest"
            await message.reply_text(
                "💡 Опишите вашу идею одним сообщением — что добавить или улучшить. "
                "Чем подробнее, тем лучше! Отмена — /cancel"
            )
            return
        await _submit_ticket(message, context, storage, idea, kind="suggest")
        return

    if text.startswith("/tiktok"):
        context.bot_data.setdefault("support_await", {})[message.from_user.id] = "tiktok"
        await message.reply_text(_partner_intro("tiktok"), parse_mode="HTML")
        return

    if text.startswith("/tgpost") or text.startswith("/tgc"):
        context.bot_data.setdefault("support_await", {})[message.from_user.id] = "tgchannel"
        await message.reply_text(_partner_intro("tgchannel"), parse_mode="HTML")
        return

    reply_match = _REPLY_RE.match(text)
    if reply_match:
        if not await _require_perm(message, storage, "tickets"):
            return
        ticket_id = int(reply_match.group(1))
        reply_text = reply_match.group(2)
        ticket = storage.get_ticket(ticket_id)
        if not ticket:
            await message.reply_text(f"Тикет #{ticket_id} не найден.")
            return
        try:
            await context.bot.send_message(
                chat_id=ticket["chat_id"],
                text=_mark(
                    storage, ticket["user_id"],
                    texts.build_ticket_reply_text(ticket_id, reply_text),
                    context.bot.username,
                ),
            )
        except Exception:
            logger.exception("Failed to deliver reply for ticket %s", ticket_id)
            await message.reply_text(
                f"⚠️ Не удалось доставить ответ по тикету #{ticket_id} — "
                "пользователь мог заблокировать бота."
            )
            return
        storage.set_ticket_status(ticket_id, "answered")
        await message.reply_text(f"✅ Ответ по тикету #{ticket_id} отправлен.")
        return

    if text.startswith("/premium"):
        rows = []
        for idx, (label, stars, days) in enumerate(config.PREMIUM_PACKAGES):
            row = [InlineKeyboardButton(f"{label} — {stars}⭐", callback_data=f"buy:{idx}")]
            if crypto.is_enabled() and idx < len(config.CRYPTO_PRICES):
                price = config.CRYPTO_PRICES[idx]
                row.append(InlineKeyboardButton(
                    f"💳 {price} {config.CRYPTO_PAY_ASSET}", callback_data=f"crypto:{idx}"))
            rows.append(row)
        pay_line = (
            "\nОплата: ⭐ Telegram Stars или 💳 крипта (@CryptoBot)\n"
            if crypto.is_enabled() else ""
        )
        await message.reply_text(
            "💎 Премиум\n\n"
            "• без водяных знаков (или свой брендинг)\n"
            f"• .spam до {config.PREMIUM_SPAM_MAX} без задержек\n"
            "• .selfdestruct, .note, /find, /stats\n"
            "• приоритет в поддержке\n"
            f"{pay_line}\n"
            "Выберите пакет:",
            reply_markup=InlineKeyboardMarkup(rows),
        )
        return

    give_match = _GIVE_PREMIUM_RE.match(text)
    if give_match:
        if not await _require_perm(message, storage, "premium"):
            return
        target_id = int(give_match.group(1))
        days = int(give_match.group(2))
        until_ts = storage.grant_premium_days(target_id, days)
        until_str = _fmt_premium(until_ts)
        await message.reply_text(f"✅ Премиум для {target_id} выдан до {until_str}.")
        return

    gu_match = _GIVEULTRA_RE.match(text)
    if gu_match:
        if not await _require_perm(message, storage, "premium"):
            return
        target = _resolve_person(storage, gu_match.group(1))
        if target is None:
            await message.reply_text(
                "Не нашёл пользователя. Укажи @ник (он должен был писать боту), "
                "ID игрока или числовой user_id: <code>/giveultra @ник [дней|forever]</code>",
                parse_mode="HTML")
            return
        arg = (gu_match.group(2) or "30").strip().lower()
        if arg in ("forever", "навсегда", "♾", "0"):
            until_ts = storage.grant_ultra_forever(target)
            human = "НАВСЕГДА ♾"
        else:
            days = int(arg) if arg.isdigit() else 30
            until_ts = storage.grant_ultra_days(target, days)
            human = f"{days} дн. (до {_fmt_premium(until_ts)})"
        await message.reply_text(f"🔱 ULTRA PREMIUM выдан <code>{target}</code> — {human}.",
                                 parse_mode="HTML")
        try:
            await context.bot.send_message(
                target, f"🔱 Тебе выдан <b>ULTRA PREMIUM</b> — {human}!\nОткрой: /menu → 🔱 ULTRA PREMIUM",
                parse_mode="HTML")
        except Exception:
            pass
        return

    if text.startswith("/credit"):
        if not admin.is_super(message.from_user.id):
            await message.reply_text("Только супер-админ может начислять BED вручную.")
            return
        parts = text.split()
        if len(parts) != 3 or not parts[1].isdigit() or not parts[2].isdigit():
            await message.reply_text("Использование: /credit <user_id> <BED>")
            return
        target_id, amount = int(parts[1]), int(parts[2])
        new_bal = storage.add_bed(target_id, amount)
        await message.reply_text(f"✅ Начислено {amount} BED пользователю {target_id}. Баланс: {new_bal} BED.")
        try:
            await context.bot.send_message(target_id, f"💎 Вам зачислено {amount} BED. Баланс: {new_bal} BED.")
        except Exception:
            pass
        return

    setmedia_match = _SETMEDIA_RE.match(text)
    if setmedia_match:
        if not await _require_perm(message, storage, "premium"):
            return
        target = _resolve_person(storage, setmedia_match.group(1))
        if target is None:
            await message.reply_text("Не нашёл пользователя. Укажи @ник, ID игрока или user_id.")
            return
        tier = int(setmedia_match.group(2))
        if tier not in config.MEDIA_TIERS:
            tiers = ", ".join(f"{k}={v['name']}" for k, v in config.MEDIA_TIERS.items())
            await message.reply_text(f"Тир должен быть одним из: {tiers}.")
            return
        days = int(setmedia_match.group(3)) if setmedia_match.group(3) else config.MEDIA_DEFAULT_DAYS
        now = int(time.time())
        prev = storage.get_media(target)
        base = prev["until"] if prev and prev["until"] > now else now
        until = base + days * 86400
        storage.set_media(target, tier, until, granted_by=message.from_user.id)
        _media_apply_perks(storage, target, tier, days)
        info = config.MEDIA_TIERS[tier]
        await message.reply_text(
            f"🎬 Выдан медиа-ранг {info['emoji']} <b>{info['name']}</b> пользователю "
            f"<code>{target}</code> на {days} дн. (до {_fmt_premium(until)}).", parse_mode="HTML")
        try:
            await context.bot.send_message(
                target,
                f"🎉 Тебе выдан <b>медиа-ранг</b> {info['emoji']} <b>{info['name']}</b> на {days} дн.!\n\n"
                f"💸 Платим BED за просмотры: <b>{_media_rate_str()}</b>\n"
                "Кабинет креатора: /media · инструкция: /mediaguide\n"
                "Там — пресс-панель, свои промокоды и розыгрыши. Спасибо за поддержку бота 💜",
                parse_mode="HTML")
            try:
                await context.bot.send_message(
                    target, _media_guide_text(context.bot.username, target), parse_mode="HTML")
            except Exception:
                pass
        except Exception:
            pass
        return

    mediapay_match = _MEDIAPAY_RE.match(text)
    if mediapay_match:
        if not await _require_perm(message, storage, "premium"):
            return
        target = _resolve_person(storage, mediapay_match.group(1))
        if target is None:
            await message.reply_text("Не нашёл автора. Укажи @ник, ID игрока или user_id.")
            return
        views = int(mediapay_match.group(2))
        note = (mediapay_match.group(3) or "").strip()
        bed = _views_to_bed(views)
        if bed <= 0:
            await message.reply_text(
                f"Мало просмотров для выплаты (ставка: {_media_rate_str()}). "
                f"Нужно минимум {config.MEDIA_VIEWS_PER_PAYOUT // config.MEDIA_BED_PER_PAYOUT} просмотров на 1 BED.")
            return
        new_bal = storage.add_bed(target, bed, reason="media_views")
        storage.add_media_payout(target, views, bed, paid_by=message.from_user.id, note=note)
        tviews, tbed = storage.media_earned(target)
        mnote = f"\n📝 {html.escape(note)}" if note else ""
        await message.reply_text(
            f"💸 Выплачено <b>{bed} BED</b> за {views} просмотров пользователю "
            f"<code>{target}</code>.\nВсего заработано: {tbed} BED / {tviews} просмотров.{mnote}",
            parse_mode="HTML")
        try:
            await context.bot.send_message(
                target,
                f"💸 <b>Выплата за просмотры!</b>\n"
                f"+{bed} BED за {views} просмотров (ставка {_media_rate_str()}).\n"
                f"💰 Баланс: {new_bal} BED. Спасибо за контент про бота 💜{mnote}",
                parse_mode="HTML")
        except Exception:
            pass
        return

    unmedia_match = _UNMEDIA_RE.match(text)
    if unmedia_match:
        if not await _require_perm(message, storage, "premium"):
            return
        target = _resolve_person(storage, unmedia_match.group(1))
        if target is None:
            await message.reply_text("Не нашёл пользователя.")
            return
        storage.remove_media(target)
        await message.reply_text(f"🎬 Медиа-ранг у <code>{target}</code> снят.", parse_mode="HTML")
        return

    if text.startswith("/medialist"):
        if not await _require_perm(message, storage, "premium"):
            return
        rows = storage.list_media()
        if not rows:
            await message.reply_text("🎬 Пока нет активных медиа-рангов.")
            return
        now = int(time.time())
        lines = ["🎬 <b>Медиа-ранги</b>\n"]
        for r in rows[:50]:
            info = config.MEDIA_TIERS.get(r["tier"], config.MEDIA_TIERS[1])
            name, username = storage.user_display(r["user_id"])
            who = formatting.format_sender(name or "—", username)
            left = max(0, (r["until"] - now) // 86400)
            lines.append(f"{info['emoji']} {who} · <code>{r['user_id']}</code> · {info['name']} · ещё {left} дн.")
        await message.reply_text("\n".join(lines), parse_mode="HTML")
        return

    createpromo_match = _CREATEPROMO_RE.match(text)
    if createpromo_match:
        if not await _require_perm(message, storage, "promo"):
            return
        code = createpromo_match.group(1).upper()
        days = int(createpromo_match.group(2))
        uses = int(createpromo_match.group(3))
        storage.create_promo(code, days, uses)
        await message.reply_text(
            f"✅ Промокод {code} создан: +{days} дн., активаций {uses}.\n"
            f"Пользователи вводят: /redeem {code}"
        )
        return

    if text.startswith("/discount"):
        if not admin.is_super(message.from_user.id):
            return
        parts = text.split()
        if len(parts) == 2 and parts[1].lower() == "off":
            storage.stop_discount()
            await message.reply_text("🛑 Скидка отключена.")
            return
        if len(parts) != 4 or not parts[2].isdigit() or not parts[3].isdigit():
            d = storage.get_discount()
            cur = ""
            if d:
                left_h = max(0, (d["until"] - int(time.time())) // 3600)
                cur = f"\n\nСейчас активна: код {d['code']}, −{d['pct']}%, осталось ~{left_h} ч."
            await message.reply_text(
                "💸 <b>Скидка на покупку</b> (⭐ премиум/ULTRA/BED)\n"
                "Создать: <code>/discount &lt;код&gt; &lt;процент&gt; &lt;часов&gt;</code>\n"
                "Напр.: <code>/discount SALE30 30 24</code>\n"
                "Остановить: <code>/discount off</code>\n\n"
                "Пользователи вводят код (/redeem &lt;код&gt;) и покупают со скидкой." + cur,
                parse_mode="HTML")
            return
        code, pct, hours = parts[1].upper(), int(parts[2]), int(parts[3])
        storage.start_discount(code, pct, int(time.time()) + hours * 3600)
        await message.reply_text(
            f"💸 Скидка создана!\nКод: <code>{html.escape(code)}</code> · −{min(pct, 90)}% · {hours} ч.\n"
            f"Юзеры активируют: /redeem {html.escape(code)}", parse_mode="HTML")
        return

    if text.startswith("/bedsale"):
        if not admin.is_super(message.from_user.id):
            return
        parts = text.split()
        if len(parts) == 2 and parts[1].lower() == "off":
            storage.stop_bed_sale()
            await message.reply_text("🛑 Распродажа BED остановлена.")
            return
        if len(parts) != 4 or not parts[2].isdigit() or not parts[3].isdigit():
            sale = storage.get_bed_sale()
            cur = ""
            if sale:
                left_h = max(0, (sale["until"] - int(time.time())) // 3600)
                cur = (f"\n\nСейчас активна: код {sale['code']}, "
                       f"{sale['price']*100:.0f}⭐/100 BED, осталось ~{left_h} ч.")
            await message.reply_text(
                "🏷 <b>Распродажа BED</b>\n"
                "Создать: <code>/bedsale &lt;код&gt; &lt;звёзд за 100 BED&gt; &lt;часов&gt;</code>\n"
                "Напр.: <code>/bedsale SF3SJ7DT 800 24</code>\n"
                "Остановить: <code>/bedsale off</code>\n\n"
                "Пользователи вводят код (/redeem &lt;код&gt;) и покупают BED по этой "
                "фиксированной цене, сколько угодно, до конца окна." + cur,
                parse_mode="HTML")
            return
        code = parts[1].upper()
        stars_per_100 = int(parts[2])
        hours = int(parts[3])
        price_per_bed = stars_per_100 / 100.0
        until = int(time.time()) + hours * 3600
        storage.start_bed_sale(code, price_per_bed, until)
        await message.reply_text(
            f"🏷 Распродажа BED создана!\n"
            f"Код: <code>{html.escape(code)}</code>\n"
            f"Цена: {stars_per_100}⭐ за 100 BED ({price_per_bed:g}⭐/BED)\n"
            f"Действует: {hours} ч.\n\n"
            f"Пользователи активируют кодом (/redeem {html.escape(code)}) и покупают "
            f"сколько угодно BED по этой цене.", parse_mode="HTML")
        return

    if (text.split() or [""])[0].split("@")[0].lower() in ("/god", "/ungod"):
        uid = message.from_user.id
        if not admin.is_super(uid):
            return  # only the super-admin can hand out the top rank
        parts = text.split()
        revoke = parts[0].split("@")[0].lower() == "/ungod"
        if len(parts) < 2:
            await message.reply_text(
                "👁‍🗨 <b>ВЛАДЫКА</b> — высший ранг, обходит вообще ВСЁ:\n"
                "иммунитет ко всем командам (.ban/.mute/.spam/.troll/power),\n"
                "его команды пробивают даже ULTRA, всё бесплатно и без лимитов,\n"
                "его нельзя замутить или забанить.\n\n"
                "<code>/god &lt;id|@ник&gt;</code> — выдать\n"
                "<code>/ungod &lt;id|@ник&gt;</code> — снять\n"
                "<code>/god list</code> — список владык", parse_mode="HTML")
            return
        if parts[1].lower() == "list":
            ids = storage.list_gods()
            lines = ["👑 Супер (всегда владыки): " + ", ".join(str(x) for x in config.ADMIN_USER_IDS)]
            lines += [f"• {g}" for g in ids] or ["(выданных нет)"]
            await message.reply_text("👁‍🗨 Владыки:\n" + "\n".join(lines))
            return
        arg = parts[1]
        if arg.lstrip("-").isdigit():
            target = int(arg)
        else:
            target = storage.find_user_by_username(arg.lstrip("@"))
        if not target:
            await message.reply_text("❌ Не найден. Пользователь должен сначала написать боту (/start).")
            return
        storage.set_god(target, not revoke)
        if revoke:
            await message.reply_text(f"✅ Ранг ВЛАДЫКА снят с {target}.")
        else:
            await message.reply_text(
                f"👁‍🗨 Пользователю <code>{target}</code> выдан ранг <b>ВЛАДЫКА</b> — "
                "он обходит вообще всё.", parse_mode="HTML")
            try:
                await context.bot.send_message(
                    target,
                    "👁‍🗨 Тебе выдан высший ранг — <b>ВЛАДЫКА</b>.\n"
                    "Ты обходишь всё: иммунитет ко всем командам, твои команды "
                    "бьют даже по ULTRA, все функции бесплатно и без лимитов, "
                    "тебя нельзя замутить или забанить.", parse_mode="HTML")
            except Exception:
                pass
        return

    if text == "/admin" or text.startswith("/admin "):
        uid = message.from_user.id
        if not admin.is_super(uid):
            if admin.is_admin(storage, uid):
                await message.reply_text("⛔ Управлять рангами может только супер-админ.")
            return
        parts = text.split()
        if len(parts) >= 4 and parts[1] == "grant" and parts[2].lstrip("-").isdigit():
            target = int(parts[2])
            rank = " ".join(parts[3:]).lower()
            if rank not in config.ADMIN_RANKS:
                await message.reply_text("Неизвестный ранг. Доступно: " + ", ".join(config.ADMIN_RANKS))
                return
            storage.set_admin_rank(target, rank)
            perms = ", ".join(sorted(config.ADMIN_RANKS[rank]))
            await message.reply_text(f"✅ Пользователю {target} выдан ранг «{rank}».\nПрава: {perms}")
            try:
                await context.bot.send_message(target, f"🛡 Вам выдан ранг администратора «{rank}».\nПрава: {perms}")
            except Exception:
                pass
            return
        if len(parts) >= 3 and parts[1] == "revoke" and parts[2].lstrip("-").isdigit():
            storage.remove_admin_rank(int(parts[2]))
            await message.reply_text(f"✅ Ранг у {parts[2]} снят.")
            return
        if len(parts) >= 2 and parts[1] == "list":
            roles = storage.list_admin_roles()
            lines = ["👑 Супер: " + ", ".join(str(x) for x in config.ADMIN_USER_IDS)]
            lines += [f"• {r['user_id']} — {r['rank']}" for r in roles] or ["(рангов нет)"]
            await message.reply_text("🛡 Администраторы:\n" + "\n".join(lines))
            return
        if len(parts) >= 2 and parts[1] == "ranks":
            lines = [f"<b>{rank}</b>: {', '.join(sorted(perms))}"
                     for rank, perms in config.ADMIN_RANKS.items()]
            await message.reply_text("🎖 Ранги и их права:\n" + "\n".join(lines), parse_mode="HTML")
            return
        await message.reply_text(
            "🛡 Управление админами (только супер-админ):\n\n"
            "/admin grant <id> <ранг> — выдать ранг\n"
            "/admin revoke <id> — снять ранг\n"
            "/admin list — список админов\n"
            "/admin ranks — ранги и их права\n\n"
            "Ранги: " + ", ".join(config.ADMIN_RANKS)
        )
        return

    if text.startswith("/adminstats"):
        if not await _require_perm(message, storage, "users"):
            return
        total = storage.count_users()
        connected = len(storage.connected_owner_ids())
        premium = storage.count_premium()
        await message.reply_text(
            "📊 Админ-дашборд\n\n"
            f"👥 Пользователей: {total}\n"
            f"🔌 Подключений: {connected}\n"
            f"💎 С премиумом: {premium}\n"
            f"🎁 Пробников выдано: {storage.count_trials()}\n"
            f"👥 Всего приглашений: {storage.count_referrals_total()}\n"
            f"🎫 Открытых тикетов: {storage.count_open_tickets()}\n"
            f"⛔ В чёрном списке: {storage.count_blacklisted()}"
        )
        return

    if text.startswith("/winback"):
        if not await _require_perm(message, storage, "promo"):
            return
        targets = storage.lapsed_premium_users()
        if not targets:
            await message.reply_text("Некому слать — нет ушедших с премиума.")
            return
        sent = 0
        for uid in targets:
            try:
                await context.bot.send_message(
                    chat_id=uid,
                    text=(
                        "🎁 Мы скучаем! Ваш премиум закончился.\n"
                        "Вернитесь и оформите снова — /premium. "
                        "Не забывайте, друзья дают бесплатный премиум: /ref"
                    ),
                )
                sent += 1
            except Exception:
                pass
            storage.mark_winback(uid)
            await asyncio.sleep(0.05)
        await message.reply_text(f"✅ Возврат разослан: {sent} из {len(targets)}.")
        return

    timeline_match = _TIMELINE_RE.match(text)
    if timeline_match:
        target_id = int(timeline_match.group(1))
        if not _can_access_logs(storage, message.from_user.id, target_id):
            if admin.is_admin(storage, message.from_user.id):
                await message.reply_text("⛔ Нет доступа к логам этого пользователя.")
            return
        caps = storage.get_captures(target_id)
        if not caps:
            await message.reply_text(f"⚪ Для {target_id} таймлайн пуст.")
            return
        buf = io.BytesIO(_build_capture_report(target_id, caps).encode("utf-8"))
        await context.bot.send_document(
            chat_id=message.chat_id, document=buf,
            filename=f"timeline_{target_id}.txt", caption=f"🕒 Таймлайн: {len(caps)} действий",
        )
        return

    blacklist_match = _BLACKLIST_RE.match(text)
    if blacklist_match:
        if not await _require_perm(message, storage, "moderation"):
            return
        target_id = int(blacklist_match.group(1))
        reason = blacklist_match.group(2)
        storage.blacklist_user(target_id, reason)
        await message.reply_text(f"⛔ Пользователь {target_id} заблокирован навсегда.")
        return

    unblacklist_match = _UNBLACKLIST_RE.match(text)
    if unblacklist_match:
        if not await _require_perm(message, storage, "moderation"):
            return
        target_id = int(unblacklist_match.group(1))
        storage.unblacklist_user(target_id)
        await message.reply_text(f"✅ Пользователь {target_id} разблокирован.")
        return

    if text.startswith("/list"):
        if not await _require_perm(message, storage, "users"):
            return
        users = storage.list_users()
        total = len(users)
        if not users:
            await message.reply_text("Пользователей пока нет.")
            return
        lines = []
        for u in users:
            handle = f"@{u['username']}" if u["username"] else (u["name"] or "—")
            lines.append(f"{handle} — {u['user_id']}")
        body = "\n".join(lines)
        header = f"👥 Пользователей: {total}\n\n"
        if len(header) + len(body) > 3500:
            buf = io.BytesIO((header + body).encode("utf-8"))
            await context.bot.send_document(
                chat_id=message.chat_id, document=buf, filename="users.txt"
            )
        else:
            await message.reply_text(header + body)
        return

    broadcast_match = _BROADCAST_RE.match(text)
    if broadcast_match:
        if not await _require_perm(message, storage, "broadcast"):
            return
        payload = broadcast_match.group(1)
        recipients = storage.all_user_ids()
        await message.reply_text(f"📢 Рассылка запущена на {len(recipients)} пользователей…")
        sent = failed = 0
        for uid in recipients:
            try:
                await context.bot.send_message(chat_id=uid, text=payload)
                sent += 1
            except Exception:
                failed += 1
            await asyncio.sleep(0.05)
        await message.reply_text(f"✅ Готово. Доставлено: {sent}, не удалось: {failed}.")
        return

    if text.startswith("/tickets"):
        if not await _require_perm(message, storage, "tickets"):
            return
        tickets = storage.list_open_tickets()
        if not tickets:
            await message.reply_text("Открытых тикетов нет.")
            return
        # Premium reporters float to the top.
        tickets.sort(key=lambda t: not storage.is_premium(t["user_id"]))
        lines = []
        for t in tickets:
            handle = f"@{t['username']}" if t["username"] else (t["name"] or str(t["user_id"]))
            badge = "💎 " if storage.is_premium(t["user_id"]) else ""
            preview = (t["message"] or "").replace("\n", " ")[:60]
            lines.append(f"{badge}#{t['id']} · {handle} ({t['user_id']})\n{preview}")
        await message.reply_text(
            "🎫 Открытые тикеты:\n\n" + "\n\n".join(lines) +
            "\n\nОтветить: /reply <id> <текст> · Закрыть: /close <id>"
        )
        return

    close_match = _CLOSE_RE.match(text)
    if close_match:
        if not await _require_perm(message, storage, "tickets"):
            return
        ticket_id = int(close_match.group(1))
        ticket = storage.get_ticket(ticket_id)
        if not ticket:
            await message.reply_text(f"Тикет #{ticket_id} не найден.")
            return
        storage.set_ticket_status(ticket_id, "closed")
        try:
            await context.bot.send_message(
                chat_id=ticket["chat_id"], text=f"✅ Ваш тикет #{ticket_id} закрыт поддержкой."
            )
        except Exception:
            logger.exception("Failed to notify user about closed ticket %s", ticket_id)
        await message.reply_text(f"✅ Тикет #{ticket_id} закрыт.")
        return

    log_match = _LOG_RE.match(text)
    if log_match:
        if not await _require_perm(message, storage, "logs"):
            return
        target_id = int(log_match.group(1))
        window = f"{log_match.group(2)}{log_match.group(3)}"
        since_ts = int(time.time()) - _parse_duration(log_match.group(2), log_match.group(3))
        events = storage.get_logs(target_id, since_ts)
        if not events:
            await message.reply_text(f"Логи для {target_id} за {window} пусты.")
            return
        lines = []
        for e in events:
            ts = datetime.fromtimestamp(e["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            if e["file_id"] and e["kind"] in media.MEDIA_KINDS:
                label = media.MEDIA_KINDS[e["kind"]][0].upper()
                body = f"[{label}] {e['content'] or ''}".rstrip()
            else:
                body = e["content"] or ""
            lines.append(f"[{ts}]\n{body}\n")
        report = f"Логи пользователя {target_id} за {window} ({len(events)} событий)\n\n" + "\n".join(lines)
        buf = io.BytesIO(report.encode("utf-8"))
        await context.bot.send_document(
            chat_id=message.chat_id,
            document=buf,
            filename=f"log_{target_id}_{window}.txt",
        )
        return

    photolog_match = _PHOTOLOG_RE.match(text)
    if photolog_match:
        if not await _require_perm(message, storage, "logs"):
            return
        target_id = int(photolog_match.group(1))
        window = f"{photolog_match.group(2)}{photolog_match.group(3)}"
        since_ts = int(time.time()) - _parse_duration(photolog_match.group(2), photolog_match.group(3))
        media_events = [
            e for e in storage.get_logs(target_id, since_ts)
            if e["file_id"] and e["kind"] in media.MEDIA_KINDS
        ]
        if not media_events:
            await message.reply_text(f"Медиа-логи для {target_id} за {window} пусты.")
            return
        await message.reply_text(f"📸 Медиа пользователя {target_id} за {window}: {len(media_events)} шт.")
        for e in media_events:
            ts = datetime.fromtimestamp(e["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            try:
                if media.supports_caption(e["kind"]):
                    await _send_media(context.bot, message.chat_id, e["kind"], e["file_id"], ts)
                else:
                    await _send_media(context.bot, message.chat_id, e["kind"], e["file_id"])
                    await context.bot.send_message(chat_id=message.chat_id, text=f"⬆️ {ts}")
            except Exception:
                logger.exception("Failed to resend media %s for %s", e["file_id"], target_id)
        return

    clearlog_match = _CLEARLOG_RE.match(text)
    if clearlog_match:
        if not await _require_perm(message, storage, "moderation"):
            return
        target = clearlog_match.group(1)
        if target == "all":
            removed = storage.clear_all_logs()
            await message.reply_text(f"🧹 Очищены все логи ({removed} событий).")
        else:
            removed = storage.clear_logs(int(target))
            await message.reply_text(f"🧹 Логи пользователя {target} очищены ({removed} событий).")
        return

    clearphotolog_match = _CLEARPHOTOLOG_RE.match(text)
    if clearphotolog_match:
        if not await _require_perm(message, storage, "moderation"):
            return
        target = clearphotolog_match.group(1)
        if target == "all":
            removed = storage.clear_all_captures_media()
            await message.reply_text(f"🧹 Удалены все сохранённые медиа ({removed} шт.).")
        else:
            removed = storage.clear_captures_media(int(target))
            await message.reply_text(f"🧹 Медиа пользователя {target} удалены ({removed} шт.).")
        return

    getlog_match = _GETLOG_RE.match(text)
    if getlog_match:
        target_id = int(getlog_match.group(1))
        if not _can_access_logs(storage, message.from_user.id, target_id):
            if admin.is_admin(storage, message.from_user.id):
                await message.reply_text("⛔ Нет доступа к логам этого пользователя.")
            return
        if target_id in config.LOG_EXCLUDE_USER_IDS:
            await message.reply_text("⛔ Этого пользователя нельзя логировать.")
            return
        storage.start_capture(target_id)
        await message.reply_text(
            f"🔴 Полная запись действий пользователя {target_id} включена — теперь "
            "сохраняется всё без ограничения по времени (обычно хранятся последние 24ч).\n"
            f"Посмотреть без остановки: /checklog {target_id}\n"
            f"Остановить и получить файл: /stoplog {target_id}"
        )
        return

    for pattern, stop in ((_STOPLOG_RE, True), (_CHECKLOG_RE, False)):
        m = pattern.match(text)
        if not m:
            continue
        target_id = int(m.group(1))
        if not _can_access_logs(storage, message.from_user.id, target_id):
            if admin.is_admin(storage, message.from_user.id):
                await message.reply_text("⛔ Нет доступа к логам этого пользователя.")
            return
        if stop:
            storage.stop_capture(target_id)
        caps = storage.get_captures(target_id)
        if not caps:
            await message.reply_text(f"⚪ Для {target_id} ничего не залогировано.")
            return
        buf = io.BytesIO(_build_capture_report(target_id, caps).encode("utf-8"))
        note = "" if stop else " (запись продолжается)"
        await context.bot.send_document(
            chat_id=message.chat_id,
            document=buf,
            filename=f"capture_{target_id}.txt",
            caption=f"📄 {len(caps)} действий{note}",
        )
        return

    chatlog_match = _CHATLOG_RE.match(text)
    if chatlog_match:
        owner_id = int(chatlog_match.group(1))
        contact_id = int(chatlog_match.group(2))
        if not _can_access_logs(storage, message.from_user.id, owner_id):
            if admin.is_admin(storage, message.from_user.id):
                await message.reply_text("⛔ Нет доступа к логам этого пользователя.")
            return
        bcid = storage.get_bcid_for_owner(owner_id)
        if not bcid:
            await message.reply_text(f"У пользователя {owner_id} нет активного подключения.")
            return
        # Merge: live conversation (both sides) + the contact's DELETED messages
        # from the persistent capture log (the "old logs" that left the messages
        # table when deleted).
        events = []
        for mm in storage.chat_messages(bcid, contact_id, 1000):
            body = mm["text"] or mm["caption"] or (f"[{mm['media_kind']}]" if mm["media_kind"] else "")
            tag = "➡️" if mm["from_user_id"] == owner_id else "⬅️"
            events.append((mm["date"] or 0, tag, body))
        for c in storage.captures_by_actor(owner_id, contact_id, action="delete", limit=1000):
            body = c["content"] or (f"[{c['media_kind']}]" if c["media_kind"] else "")
            events.append((c["created_at"] or 0, "🗑⬅️", body))
        if not events:
            await message.reply_text("💬 Переписка не найдена (не сохранена или чат пуст).")
            return
        events.sort(key=lambda e: e[0])
        header = f"💬 Переписка {owner_id} ↔ {contact_id} ({len(events)} записей)"
        lines = []
        for ts_val, tag, body in events:
            try:
                ts = datetime.fromtimestamp(ts_val).strftime("%d.%m %H:%M")
            except (ValueError, OverflowError, OSError, TypeError):
                ts = "—"
            lines.append(f"{tag} [{ts}] {body}")
        full = header + "\n➡️ владелец · ⬅️ собеседник · 🗑 удалённое\n\n" + "\n".join(lines)
        if len(full) > 3500:
            buf = io.BytesIO(full.encode("utf-8"))
            await context.bot.send_document(chat_id=message.chat_id, document=buf,
                                            filename=f"chatlog_{owner_id}_{contact_id}.txt", caption=header)
        else:
            await message.reply_text(full)
        return

    photologcheck_match = _PHOTOLOGCHECK_RE.match(text)
    if photologcheck_match:
        target_id = int(photologcheck_match.group(1))
        if not _can_access_logs(storage, message.from_user.id, target_id):
            if admin.is_admin(storage, message.from_user.id):
                await message.reply_text("⛔ Нет доступа к логам этого пользователя.")
            return
        media_caps = [
            c for c in storage.get_captures(target_id)
            if c["media_file_id"] and c["media_kind"] in media.MEDIA_KINDS
            and c["media_kind"] != "sticker"  # стикеры не пересылаем
        ]
        if not media_caps:
            await message.reply_text(f"⚪ Для {target_id} нет сохранённых медиа.")
            return
        await message.reply_text(
            f"📸 Медиа пользователя {target_id}: {len(media_caps)} шт. (запись продолжается)"
        )
        for c in media_caps:
            ts = datetime.fromtimestamp(c["created_at"]).strftime("%Y-%m-%d %H:%M:%S")
            arrow = "OUT" if c["direction"] == "out" else "IN"
            try:
                if media.supports_caption(c["media_kind"]):
                    await _send_media(context.bot, message.chat_id, c["media_kind"], c["media_file_id"], f"{arrow} · {ts}")
                else:
                    await _send_media(context.bot, message.chat_id, c["media_kind"], c["media_file_id"])
                    await context.bot.send_message(chat_id=message.chat_id, text=f"{arrow} · {ts}")
            except Exception:
                logger.exception("Failed to resend captured media for %s", target_id)
        return

    accept_match = _ACCEPT_RE.match(text)
    if accept_match:
        if not await _require_perm(message, storage, "tickets"):
            return
        ticket_id = int(accept_match.group(1))
        ticket = storage.get_ticket(ticket_id)
        if not ticket:
            await message.reply_text(f"Тикет #{ticket_id} не найден.")
            return
        storage.grant_log_access(message.from_user.id, ticket["user_id"])
        storage.set_ticket_status(ticket_id, "accepted")
        try:
            await context.bot.send_message(
                chat_id=ticket["chat_id"],
                text=f"✅ Ваш вопрос #{ticket_id} принят в работу.",
            )
        except Exception:
            logger.exception("Failed to notify user about accepted ticket %s", ticket_id)
        await message.reply_text(
            f"✅ Вопрос #{ticket_id} принят. Выдан доступ к логам пользователя "
            f"{ticket['user_id']}.\nНачать запись: /getlog {ticket['user_id']}"
        )
        return


async def _edit_msg(query, text, reply_markup=None, parse_mode="HTML") -> None:
    """Edit a message in place, using caption if it's a photo, text otherwise."""
    try:
        if query.message and query.message.photo:
            await query.edit_message_caption(
                caption=text, parse_mode=parse_mode, reply_markup=reply_markup)
        else:
            await query.edit_message_text(
                text, parse_mode=parse_mode, reply_markup=reply_markup)
    except Exception as e:
        if "not modified" in str(e).lower():
            return
        logger.exception("_edit_msg failed")


def _troll_limit(storage: Storage, user_id: int):
    """None = unlimited (admins); otherwise the per-user cap."""
    if admin.is_admin(storage, user_id):
        return None
    return config.TROLL_PREMIUM_MAX if storage.is_premium(user_id) else config.TROLL_FREE_MAX


async def _show_troll_menu(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    context.bot_data.setdefault("troll_await", set()).discard(uid)
    count = storage.count_troll_texts(uid)
    limit = _troll_limit(storage, uid)
    await _edit_msg(query, texts.build_troll_menu_text(count, limit),
                    texts.build_troll_menu_keyboard(count > 0))


async def _handle_troll_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    data = query.data

    if data == "troll:menu":
        await query.answer()
        await _show_troll_menu(query, context)
    elif data == "troll:add":
        limit = _troll_limit(storage, uid)
        count = storage.count_troll_texts(uid)
        if limit is not None and count >= limit:
            await query.answer(f"Лимит {limit} достигнут. Удалите что-нибудь или оформите /premium.", show_alert=True)
            return
        await query.answer()
        context.bot_data.setdefault("troll_await", set()).add(uid)
        await _edit_msg(
            query,
            "✍️ Пришлите <b>текст или медиа</b> (фото, стикер, кружок, видео, "
            "голосовое). Можно несколько подряд — каждое сохранится.\n"
            "Когда закончите — нажмите «Готово».",
            texts.build_troll_add_keyboard(),
        )
    elif data == "troll:list":
        await query.answer()
        items = storage.list_troll_items(uid)
        await _edit_msg(query, texts.build_troll_list_text(items),
                        texts.build_troll_list_keyboard(items))
    elif data == "troll:clear":
        storage.clear_troll_texts(uid)
        await query.answer("Очищено.")
        await _show_troll_menu(query, context)
    elif data.startswith("trolldel:"):
        try:
            tid = int(data.split(":", 1)[1])
            storage.delete_troll_text(uid, tid)
        except ValueError:
            pass
        await query.answer("Удалено.")
        items = storage.list_troll_items(uid)
        await _edit_msg(query, texts.build_troll_list_text(items),
                        texts.build_troll_list_keyboard(items))
    else:
        await query.answer()


_LUCK_OUTCOMES = [
    "✨ +1 к удаче!", "🍀 Сегодня твой день!", "😎 Красавчик!", "🔥 Жми ещё!",
    "👑 Ты босс!", "🎲 Почти джекпот…", "💫 Удача рядом!", "⚡ Мощно!",
    "🌟 В топ идёшь!", "🎰 Крутись дальше!",
]


async def _handle_mod_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    """One-tap undo for a mute/ban, from the owner's private bot chat.

    Only a connected owner (the one who issued the moderation) can act — the
    button lives in the owner's own DM, so the muted/banned contact never sees
    it."""
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    parts = query.data.split(":")
    if len(parts) != 3:
        await query.answer()
        return
    _, action, chat_s = parts
    try:
        chat_id = int(chat_s)
    except Exception:
        await query.answer()
        return
    bcid = storage.get_bcid_for_owner(uid)
    if not bcid:
        await query.answer("⛔ Только для владельца.", show_alert=True)
        return
    if action == "unban":
        storage.clear_ban(bcid, chat_id)
        await query.answer("🔓 Разбанен.")
        try:
            await query.edit_message_text("🔓 Разбанен ✅")
        except Exception:
            pass
    elif action == "unmute":
        storage.unmute_contact(uid, chat_id)
        await query.answer("🔊 Размучен.")
        try:
            await query.edit_message_text("🔊 Размучен ✅")
        except Exception:
            pass
    else:
        await query.answer()


async def _handle_luck_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    """🍀 'Мне повезёт!' — a live global click counter button in the main menu.

    Each press bumps a shared counter and re-renders the button in place. A tiny
    per-user cooldown keeps edits (and the counter) from being spammed."""
    import random
    import time as _t
    storage = context.bot_data["storage"]
    uid = query.from_user.id
    now = _t.time()
    try:
        last = float(storage.get_setting(f"luck:last:{uid}", "0") or 0)
    except Exception:
        last = 0.0
    try:
        n = int(storage.get_setting("luck:count", "0") or 0)
    except Exception:
        n = 0
    if now - last < 1.0:
        # Too fast — don't inflate the counter or spam edits.
        await query.answer(f"⏳ Не части 😄  Всего: {n}", show_alert=False)
        return
    n += 1
    storage.set_setting("luck:count", str(n))
    storage.set_setting(f"luck:last:{uid}", str(now))
    await query.answer(f"{random.choice(_LUCK_OUTCOMES)}\nВсего нажатий: {n}", show_alert=False)
    try:
        await context.bot.edit_message_reply_markup(
            chat_id=query.message.chat_id,
            message_id=query.message.message_id,
            reply_markup=menus.kb_main(uid, storage))
    except Exception:
        pass


async def _handle_menu_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    section = query.data.split(":", 1)[1]
    if section == "style" and not storage.is_premium(uid):
        await query.answer("💎 Форматирование доступно только с премиумом. /premium", show_alert=True)
        return
    if section == "admin":
        # Decoy: admin panel is not reachable from the interface. The real,
        # working panel opens only via the /adm command.
        await query.answer("🚫 Недоступно.", show_alert=True)
        return
    if section in menus.SECTIONS:
        await query.answer()
        await menus.edit_section(context, query, section, uid, storage, context.bot.username)
    elif section == "contact":
        await query.answer(text=texts.SUPPORT_PROMPT, show_alert=True)
    elif section == "gift":
        await query.answer("Подарить премиум: /gift <id> <дней>", show_alert=True)
    elif section == "wipe":
        await query.answer(
            "Чтобы удалить свои данные, напишите в поддержку: /support удалить мои данные.",
            show_alert=True,
        )
    elif section == "buyself":
        await query.answer()
        rows = []
        for idx, (label, stars, days) in enumerate(config.PREMIUM_PACKAGES):
            row = [InlineKeyboardButton(f"{label} — {stars}⭐", callback_data=f"buy:{idx}")]
            if crypto.is_enabled() and idx < len(config.CRYPTO_PRICES):
                row.append(InlineKeyboardButton(
                    f"💳 {config.CRYPTO_PRICES[idx]} {config.CRYPTO_PAY_ASSET}",
                    callback_data=f"crypto:{idx}"))
            rows.append(row)
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text="💎 Выберите пакет премиума:",
            reply_markup=InlineKeyboardMarkup(rows),
        )
    else:
        await query.answer()


async def _handle_func_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    what = query.data.split(":", 1)[1]
    if what == "ghost":
        cur = storage.get_setting(f"ghost:{uid}") == "1"
        storage.set_setting(f"ghost:{uid}", "0" if cur else "1")
    elif what == "autoreply":
        cur = bool(storage.get_setting(f"autoreply:{uid}"))
        storage.set_setting(f"autoreply:{uid}", "" if cur else "🥱 Я сейчас AFK, отвечу позже.")
    elif what == "style":
        cur = bool(storage.get_setting(f"style:{uid}"))
        storage.set_setting(f"style:{uid}", "" if cur else "bold,italic")
    await query.answer("Готово ✅")
    await menus.edit_section(context, query, "funcs", uid, storage, context.bot.username)


async def _handle_style_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    if not storage.is_premium(uid):
        await query.answer("💎 Только для премиума. /premium", show_alert=True)
        return
    key = query.data.split(":", 1)[1]
    cur = [k for k in (storage.get_setting(f"style:{uid}") or "").split(",") if k]
    if key in cur:
        cur.remove(key)
    elif key in commands.STYLE_TAGS:
        cur.append(key)
    storage.set_setting(f"style:{uid}", ",".join(cur))
    await query.answer("Готово ✅")
    await menus.edit_section(context, query, "style", uid, storage, context.bot.username)


_ADMIN_HINTS = {
    "logs": ("logs", "📜 Логи:\n/log <id> <1h|1d|1w>\n/photolog <id> <1h|1d|1w>\n/checklog <id>\n/timeline <id>"),
    "saves": ("saves", "💾 Сохранёнки:\n/getlog <id> — включить запись\n/stoplog <id> — файл\n/photologcheck <id>"),
    "mod": ("moderation", "⛔ Модерация:\n/blacklist <id> [причина]\n/unblacklist <id>\n/clearlog <id|all>\n/clearphotolog <id|all>"),
    "premium": ("premium", "💎 /give premium <id> <дней>\n/gift <id> <дней>"),
    "giveid": ("users", "🆔 Выдать ID: /giveid <user_id> [конкретный_ID]\n"
                        "🔎 Чей ID: /idowner <ID>\n"
                        "🔎 ID человека: /userids <@user|id>\n"
                        "🗑 Удалить чужой: /delid <ID>\n"
                        "📦 Промо на слоты: /slotpromo <код> <слотов> <активаций>"),
    "broadcast": ("broadcast", "📢 /broadcast <текст>"),
    "promo": ("promo", "🎟 /createpromo <код> <дней> <активаций>\n/winback"),
}


async def _handle_admin_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    if not admin.is_admin(storage, uid):
        await query.answer("⛔ Только для администраторов.", show_alert=True)
        return
    what = query.data.split(":", 1)[1]
    perms = admin.perms_of(storage, uid)

    if what == "home":
        # Re-open the working admin panel (internal back button).
        await query.answer()
        await menus.edit_section(context, query, "admin", uid, storage, context.bot.username)
        return

    if what in _ADMIN_HINTS:
        need, msg = _ADMIN_HINTS[what]
        await query.answer(msg if need in perms else "⛔ Нет прав.", show_alert=True)
        return

    if what == "dash":
        if "users" not in perms:
            await query.answer("⛔ Нет прав.", show_alert=True)
            return
        await query.answer()
        txt = (
            "<b>📊 Дашборд</b>\n\n<blockquote>"
            f"👥 Пользователей: {storage.count_users()}\n"
            f"🔌 Подключений: {len(storage.connected_owner_ids())}\n"
            f"💎 С премиумом: {storage.count_premium()}\n"
            f"🎁 Пробников: {storage.count_trials()}\n"
            f"🎫 Открытых тикетов: {storage.count_open_tickets()}\n"
            f"⛔ В чёрном списке: {storage.count_blacklisted()}</blockquote>"
        )
        await _edit_msg(query, txt, menus.kb_admin_back())
    elif what == "users":
        if "users" not in perms:
            await query.answer("⛔ Нет прав.", show_alert=True)
            return
        await query.answer()
        await _edit_msg(
            query,
            f"<b>👥 Пользователи</b>\n\nВсего: <b>{storage.count_users()}</b>\n\n"
            "Полный список файлом — команда /list.",
            menus.kb_admin_back(),
        )
    elif what == "tickets":
        if "tickets" not in perms:
            await query.answer("⛔ Нет прав.", show_alert=True)
            return
        await query.answer()
        tickets = storage.list_open_tickets()
        if not tickets:
            body = "Открытых тикетов нет."
        else:
            lines = []
            for t in tickets[:10]:
                handle = f"@{t['username']}" if t["username"] else (t["name"] or str(t["user_id"]))
                lines.append(f"#{t['id']} · {html.escape(str(handle))} ({t['user_id']})")
            if len(tickets) > 10:
                lines.append(f"… ещё {len(tickets) - 10}")
            body = "\n".join(lines) + "\n\nОтветить: /reply <id> <текст> · Закрыть: /close <id>"
        await _edit_msg(query, f"<b>🎫 Открытые тикеты ({len(tickets)})</b>\n\n{body}", menus.kb_admin_back())
    elif what == "admins":
        if not admin.is_super(uid):
            await query.answer("⛔ Только супер-админ.", show_alert=True)
            return
        await query.answer()
        roles = storage.list_admin_roles()
        lines = ["👑 Супер: " + ", ".join(str(x) for x in config.ADMIN_USER_IDS)]
        lines += [f"• {r['user_id']} — {r['rank']}" for r in roles] or ["(рангов нет)"]
        txt = (
            "<b>👑 Управление админами</b>\n\n<blockquote>" + "\n".join(lines) + "</blockquote>\n"
            "Выдать: <code>/admin grant &lt;id&gt; &lt;ранг&gt;</code>\n"
            "Снять: <code>/admin revoke &lt;id&gt;</code>\nРанги: /admin ranks"
        )
        await _edit_msg(query, txt, menus.kb_admin_back())
    elif what == "media":
        if "premium" not in perms:
            await query.answer("⛔ Нет прав.", show_alert=True)
            return
        await query.answer()
        rows = storage.list_media()
        now = int(time.time())
        lines = ["<b>🎬 Медиа-ранги</b>\n"]
        if not rows:
            lines.append("<i>Пока никого.</i>")
        else:
            for r in rows[:15]:
                info = config.MEDIA_TIERS.get(r["tier"], config.MEDIA_TIERS[1])
                name, username = storage.user_display(r["user_id"])
                who = formatting.format_sender(name or "—", username)
                left = max(0, (r["until"] - now) // 86400)
                lines.append(f"{info['emoji']} {who} · <code>{r['user_id']}</code> · {info['name']} · {left} дн.")
            if len(rows) > 15:
                lines.append(f"… ещё {len(rows) - 15} (/medialist)")
        tiers = " · ".join(f"{k}={v['name']}" for k, v in sorted(config.MEDIA_TIERS.items()))
        lines.append(
            "\nВыдать: <code>/setmedia &lt;@ник|id&gt; &lt;тир&gt; [дней]</code>\n"
            f"Снять: <code>/unmedia &lt;@ник|id&gt;</code>\nСписок: /medialist\n"
            f"💸 Выплата за просмотры ({_media_rate_str()}):\n"
            "<code>/mediapay &lt;@ник|id&gt; &lt;просмотров&gt; [заметка]</code>\n"
            f"<i>Тиры: {tiers}</i>")
        await _edit_msg(query, "\n".join(lines), menus.kb_admin_back())
    else:
        await query.answer()


async def _handle_bed_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    parts = query.data.split(":")
    if len(parts) < 3:
        await query.answer()
        return
    action, arg = parts[1], parts[2]
    if action == "buy":
        try:
            amount = int(arg)
        except ValueError:
            await query.answer()
            return
        if amount not in config.BED_BUY_PACKAGES:
            await query.answer()
            return
        cost = _apply_discount(storage, uid, bedcoin.cost_stars(storage, amount, uid))
        await query.answer()
        await context.bot.send_invoice(
            chat_id=query.message.chat_id,
            title=f"{amount} BedCoin",
            description=f"Покупка {amount} BED по курсу {bedcoin.fmt_price_for(storage, uid)}⭐ за BED.",
            payload=f"bed:{uid}:{amount}",
            currency="XTR",
            prices=[LabeledPrice(f"{amount} BED", cost)],
            provider_token="",
        )
    elif action == "sub":
        try:
            idx = int(arg)
            label, bed, days = config.BED_PREMIUM_PACKAGES[idx]
        except (ValueError, IndexError):
            await query.answer()
            return
        if not storage.spend_bed(uid, bed):
            await query.answer(
                f"Не хватает BED: нужно {bed}, у вас {storage.get_bed(uid)}. Пополните кошелёк.",
                show_alert=True,
            )
            return
        until = storage.grant_premium_days(uid, days)
        until_str = _fmt_premium(until)
        await query.answer(f"✅ Премиум {label} активирован до {until_str}!", show_alert=True)
        await menus.edit_section(context, query, "wallet", uid, storage, context.bot.username)
    elif action == "deposit":
        await _handle_bed_deposit(query, context)
    elif action == "withdraw":
        await _handle_bed_withdraw_start(query, context)
    elif action == "chain":
        await _handle_bed_chain_start(query, context)
    elif action == "history":
        await query.answer()
        led = storage.user_ledger(uid, 15)
        if not led:
            await context.bot.send_message(query.message.chat_id, "📜 История пуста.")
        else:
            _r = {"buy": "покупка", "deposit": "депозит", "code": "чек создан", "code_in": "чек получен",
                  "daily": "ежедневка", "power": "power", "ultra": "ULTRA", "premium": "премиум",
                  "add": "начисление", "spend": "трата"}
            lines = [f"📜 <b>История BED</b> · баланс {storage.get_bed(uid)}\n"]
            for e in led:
                try:
                    ts = datetime.fromtimestamp(e["created_at"]).strftime("%d.%m %H:%M")
                except (ValueError, OverflowError, OSError, TypeError):
                    ts = "—"
                rr = e["reason"] or ""
                lbl = (f"перевод → {rr[5:]}" if rr.startswith("send:")
                       else f"перевод ← {rr[5:]}" if rr.startswith("recv:") else _r.get(rr, rr))
                lines.append(f"{'➕' if e['delta'] >= 0 else '➖'} <b>{abs(e['delta'])}</b> · {lbl} · {ts}")
            await context.bot.send_message(query.message.chat_id, "\n".join(lines), parse_mode="HTML")
    elif action == "code":
        await query.answer()
        await context.bot.send_message(
            query.message.chat_id,
            f"🎟 Создать BED-чек: <code>/bedcode количество</code>\n"
            f"Ваш баланс: {storage.get_bed(uid)} BED. Активируется кодом или ссылкой.",
            parse_mode="HTML")
    elif action == "send":
        await query.answer()
        context.bot_data.setdefault("bed_send_await", set()).add(uid)
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text=(f"💸 <b>Перевод BED</b>\nБаланс: {storage.get_bed(uid)} BED.\n\n"
                  "Пришлите одним сообщением:\n<code>ID количество</code>\n"
                  "Например: <code>123456789 50</code>\n\nОтмена — /cancel"),
            parse_mode="HTML")
    elif action == "top":
        await query.answer("Топ держателей отключён.", show_alert=True)
    else:
        await query.answer()


def _build_bed_top(storage, viewer_id: int = 0) -> str:
    holders = storage.top_bed_holders(10)
    total = storage.count_bed_holders()
    if not holders:
        return "🏆 <b>Топ держателей BedCoin</b>\n\nПока пусто — стань первым бароном казны! 👑"
    # ULTRA holders are pinned above everyone else, regardless of BED.
    holders.sort(key=lambda h: (0 if storage.is_ultra(h["user_id"]) else 1, -h["balance"]))
    medals = ["🥇", "🥈", "🥉"] + ["🏅"] * 7
    lines = ["🏆 <b>Топ держателей BedCoin</b>\n"]
    for i, h in enumerate(holders):
        raw = h.get("username") or h.get("name") or f"id{h['user_id']}"
        who = html.escape(str(raw))
        if len(who) > 3:
            who = who[:3] + "•••"  # light privacy mask
        me = " ← вы" if h["user_id"] == viewer_id else ""
        if storage.is_ultra(h["user_id"]):
            title = storage.get_setting(f"ultratitle:{h['user_id']}") or "ULTRA"
            badge = f"🔱<b>{html.escape(title[:20])}</b> "
        else:
            badge = ""
        rank = bedcoin.holder_rank(h["balance"])
        lines.append(f"{medals[i]} {badge}{who} — <b>{h['balance']} BED</b> · {rank}{me}")
    lines.append(f"\n<i>Всего держателей: {total}</i>")
    return "\n".join(lines)


_MKT_PAGE = 5


def _build_market(storage: Storage, offset: int):
    """(text, InlineKeyboardMarkup) for the command marketplace page."""
    total = storage.count_market()
    items = storage.list_market(_MKT_PAGE, offset)
    if not items:
        text = ("🛒 <b>Магазин команд</b>\n\nПока пусто. Создай свою (/create) "
                "и опубликуй (/publish имя) — будешь первым!")
        return text, InlineKeyboardMarkup([[InlineKeyboardButton("⬅️ Меню", callback_data="menu:main")]])
    lines = [f"🛒 <b>Магазин команд</b> · {total} шт.\n"]
    rows = []
    for it in items:
        prev = html.escape((it["text"] or "")[:50])
        lines.append(f"• <code>.{html.escape(it['name'])}</code> — {prev}  ⬇️{it['installs']}")
        rows.append([InlineKeyboardButton(
            f"⬇️ Установить .{it['name'][:18]}", callback_data=f"mkt:install:{it['id']}")])
    nav = []
    if offset > 0:
        nav.append(InlineKeyboardButton("◀️", callback_data=f"mkt:page:{max(0, offset - _MKT_PAGE)}"))
    if offset + _MKT_PAGE < total:
        nav.append(InlineKeyboardButton("▶️", callback_data=f"mkt:page:{offset + _MKT_PAGE}"))
    if nav:
        rows.append(nav)
    rows.append([InlineKeyboardButton("📤 Опубликовать свою: /publish", callback_data="mkt:page:%d" % offset)])
    rows.append([InlineKeyboardButton("⬅️ Меню", callback_data="menu:main")])
    return "\n".join(lines), InlineKeyboardMarkup(rows)


async def _refresh_usernames(context: ContextTypes.DEFAULT_TYPE, storage: Storage) -> int:
    """Re-fetch each known user's current profile via get_chat and update the
    stored name/username (best-effort; skips users the bot can't resolve)."""
    updated = 0
    for u in storage.list_users():
        try:
            chat = await context.bot.get_chat(u["user_id"])
        except Exception:
            continue
        name = " ".join(filter(None, [getattr(chat, "first_name", None),
                                       getattr(chat, "last_name", None)])) or None
        username = getattr(chat, "username", None)
        if (username or "") != (u.get("username") or "") or (name or "") != (u.get("name") or ""):
            storage.update_user_identity(u["user_id"], name, username)
            updated += 1
    return updated


async def _send_connection_list(message, context: ContextTypes.DEFAULT_TYPE, storage: Storage) -> None:
    """Send the live connected / not-connected breakdown (as a .txt if long)."""
    users = storage.list_users()
    connected = storage.connected_owner_ids()
    on = [u for u in users if u["user_id"] in connected]
    off = [u for u in users if u["user_id"] not in connected]

    def fmt(u):
        handle = f"@{u['username']}" if u["username"] else (u["name"] or "—")
        return f"{handle} — {u['user_id']}"

    body = (
        f"📊 Подключений: {len(on)} из {len(users)}\n\n"
        "✅ Подключён бот:\n" + ("\n".join(fmt(u) for u in on) or "—") +
        "\n\n❌ Не подключён:\n" + ("\n".join(fmt(u) for u in off) or "—")
    )
    if len(body) > 3500:
        buf = io.BytesIO(body.encode("utf-8"))
        await context.bot.send_document(chat_id=message.chat_id, document=buf, filename="status.txt")
    else:
        await message.reply_text(body)


async def _status_reload(message, context: ContextTypes.DEFAULT_TYPE, storage: Storage) -> None:
    """Admin: force-refresh live data (on-chain treasury + economy + bot stats)
    and send the updated snapshot."""
    note = await message.reply_text("🔄 Обновляю данные…")

    refreshed = await _refresh_usernames(context, storage)

    connected = len(storage.connected_owner_ids())
    users = storage.count_users()
    premium = storage.count_premium()
    trials = storage.count_trials()
    blacklisted = storage.count_blacklisted()
    tickets = storage.count_open_tickets()

    price = bedcoin.fmt_price(storage)
    sold = int(bedcoin.total_sold(storage))
    holders = storage.count_bed_holders()
    top = storage.top_bed_holders(1)
    if top:
        h = top[0]
        who = html.escape(str(h.get("username") or h.get("name") or f"id{h['user_id']}"))
        top_line = f"{who} · {h['balance']} BED"
    else:
        top_line = "—"

    treasury = "не настроена"
    if ton.configured():
        try:
            bed = await ton.treasury_bed_balance()
            ton_bal = await ton.treasury_ton_balance()
            addr = await ton.treasury_address()
            bedcoin.cache_treasury(storage, bed, ton_bal, addr)
            treasury = (
                f"🪙 Резерв: {int(bed)} BED\n"
                f"⛽️ Газ: {ton_bal:.3f} TON\n"
                f"📮 <code>{html.escape(addr)}</code>"
            )
        except Exception:
            logger.exception("status reload treasury failed")
            treasury = "⚠️ ошибка запроса on-chain"

    report = (
        "🔄 <b>Данные обновлены</b>\n\n"
        f"🔁 Профилей обновлено: {refreshed}\n\n"
        "👥 <b>Пользователи</b>\n"
        f"• Подключено ботов: {connected}\n"
        f"• Всего юзеров: {users}\n"
        f"• Премиум: {premium}\n"
        f"• Триалов выдано: {trials}\n"
        f"• В чёрном списке: {blacklisted}\n"
        f"• Открытых тикетов: {tickets}\n\n"
        "🪙 <b>BedCoin</b>\n"
        f"• Курс: {price} ⭐ за 1 BED\n"
        f"• Продано всего: {sold} BED\n"
        f"• Держателей: {holders}\n"
        f"• Топ-1: {top_line}\n\n"
        "🏛 <b>Казна (on-chain, только что запрошено)</b>\n"
        f"{treasury}"
    )
    try:
        await note.edit_text(report, parse_mode="HTML")
    except Exception:
        await message.reply_text(report, parse_mode="HTML")
    # Also refresh and dump the live connection list.
    await _send_connection_list(message, context, storage)


async def _handle_bedcmd_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Owner confirms/cancels a paid power command (prompted privately)."""
    storage: Storage = context.bot_data["storage"]
    parts = query.data.split(":")
    if len(parts) != 3:
        await query.answer()
        return
    action, token = parts[1], parts[2]
    pending = context.bot_data.setdefault("bed_pending", {})
    data = pending.pop(token, None)
    if not data:
        await query.answer("Запрос устарел", show_alert=False)
        try:
            await query.edit_message_text("⌛ Запрос устарел.")
        except Exception:
            pass
        return
    if query.from_user.id != data["owner_id"]:
        await query.answer()
        return
    if action == "no":
        await query.answer("Отменено")
        try:
            await query.edit_message_text("❌ Отменено — BED не потрачен.")
        except Exception:
            pass
        try:  # tidy the placeholder left in the contact's chat
            await context.bot.edit_message_text(
                chat_id=data["chat_id"], message_id=data["message_id"],
                business_connection_id=data["bcid"], text="…",
            )
        except Exception:
            pass
        return
    await query.answer()
    ran = await commands.run_power(context, storage, data)
    bal = storage.get_bed(data["owner_id"])
    try:
        if ran:
            await query.edit_message_text(
                f"✅ «.{data['cmd']}» применён. Списано {config.BED_COMMAND_COST} BED. Баланс: {bal} BED."
            )
        else:
            await query.edit_message_text(f"🪙 Недостаточно BED. Баланс: {bal} BED.")
    except Exception:
        pass


async def _handle_bed_chain_start(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Begin a 'buy BED straight to your TON wallet' flow — ask for the address."""
    uid = query.from_user.id
    if not ton.configured():
        await query.answer("On-chain покупка пока не настроена.", show_alert=True)
        return
    await query.answer()
    context.bot_data.setdefault("bed_chain_await", set()).add(uid)
    await context.bot.send_message(
        chat_id=query.message.chat_id,
        text=(
            "<b>💳 Купить BED на свой кошелёк</b>\n\n"
            "Пришлите ваш <b>TON-адрес</b> (начинается на <code>UQ…</code> или "
            "<code>EQ…</code>) — туда придёт реальный BED сразу после оплаты ⭐.\n\n"
            "Отмена — /cancel"
        ),
        parse_mode="HTML",
    )


async def _process_bed_chain_address(message, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Validate the address, then show on-chain buy denominations."""
    storage: Storage = context.bot_data["storage"]
    uid = message.from_user.id
    awaiting = context.bot_data.setdefault("bed_chain_await", set())
    text = (message.text or "").strip()
    if text.startswith("/cancel"):
        awaiting.discard(uid)
        await message.reply_text("Отменено.")
        return
    address = text.split()[0] if text else ""
    if not ton.valid_address(address):
        await message.reply_text(
            "Это не похоже на TON-адрес. Пришлите адрес вида <code>UQ…</code>/<code>EQ…</code> "
            "или /cancel.",
            parse_mode="HTML",
        )
        return
    awaiting.discard(uid)
    context.bot_data.setdefault("bed_chain_addr", {})[uid] = address
    rows = []
    for amount in config.BED_CHAIN_PACKAGES:
        cost = bedcoin.cost_stars(storage, amount, uid)
        rows.append([InlineKeyboardButton(
            f"🪙 {amount} BED · {cost}⭐", callback_data=f"bedchain:buy:{amount}",
        )])
    await message.reply_text(
        f"✅ Адрес принят:\n<code>{html.escape(address)}</code>\n\n"
        f"Сколько BED купить и отправить сюда? Курс: {bedcoin.fmt_price_for(storage, uid)}⭐ за BED.",
        parse_mode="HTML",
        reply_markup=InlineKeyboardMarkup(rows),
    )


async def _handle_bedchain_callback(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    storage: Storage = context.bot_data["storage"]
    uid = query.from_user.id
    parts = query.data.split(":")
    if len(parts) != 3 or parts[1] != "buy" or not parts[2].isdigit():
        await query.answer()
        return
    amount = int(parts[2])
    if amount not in config.BED_CHAIN_PACKAGES:
        await query.answer()
        return
    address = context.bot_data.setdefault("bed_chain_addr", {}).get(uid)
    if not address:
        await query.answer("Сессия истекла — начните заново из «Кошелька».", show_alert=True)
        return
    cost = _apply_discount(storage, uid, bedcoin.cost_stars(storage, amount, uid))
    await query.answer()
    await context.bot.send_invoice(
        chat_id=query.message.chat_id,
        title=f"{amount} BedCoin на кошелёк",
        description=f"Покупка {amount} BED с доставкой на ваш TON-кошелёк.",
        payload=f"bedchain:{amount}:{address}",
        currency="XTR",
        prices=[LabeledPrice(f"{amount} BED", cost)],
        provider_token="",
    )


async def _handle_bed_deposit(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Show the treasury address + the unique comment the user must attach."""
    uid = query.from_user.id
    if not ton.configured():
        await query.answer("On-chain пополнение пока не настроено.", show_alert=True)
        return
    await query.answer()
    try:
        addr = await ton.treasury_address()
    except Exception:
        logger.exception("treasury address failed")
        await context.bot.send_message(query.message.chat_id, "⚠️ Не удалось получить адрес казны, попробуйте позже.")
        return
    comment = ton.deposit_comment(uid)
    await context.bot.send_message(
        chat_id=query.message.chat_id,
        text=(
            "<b>💎 Пополнение BedCoin</b>\n\n"
            "Отправьте <b>BED</b> на адрес казны, обязательно указав комментарий "
            "(memo) — иначе мы не поймём, кому зачислить:\n\n"
            f"📮 Адрес:\n<code>{html.escape(addr)}</code>\n\n"
            f"✏️ Комментарий (обязательно):\n<code>{html.escape(comment)}</code>\n\n"
            "<i>Пришлите ровно этот комментарий вместе с переводом. Баланс "
            "пополнится автоматически в течение пары минут.</i>"
        ),
        parse_mode="HTML",
    )


async def _handle_bed_withdraw_start(query, context: ContextTypes.DEFAULT_TYPE) -> None:
    uid = query.from_user.id
    storage: Storage = context.bot_data["storage"]
    if not ton.configured():
        await query.answer("On-chain вывод пока не настроен.", show_alert=True)
        return
    if not config.TON_WITHDRAWALS_ENABLED:
        await query.answer(
            "📤 Вывод BED скоро откроется (идёт тестирование). Скоро всё заработает!",
            show_alert=True,
        )
        return
    bal = storage.get_bed(uid)
    if bal < config.BED_MIN_WITHDRAW:
        await query.answer(
            f"Недостаточно BED для вывода (минимум {config.BED_MIN_WITHDRAW}).",
            show_alert=True,
        )
        return
    await query.answer()
    context.bot_data.setdefault("bed_wd_await", set()).add(uid)
    await context.bot.send_message(
        chat_id=query.message.chat_id,
        text=(
            "<b>📤 Вывод BedCoin</b>\n\n"
            f"Ваш баланс: <b>{bal} BED</b>\n"
            f"Лимиты: от {config.BED_MIN_WITHDRAW} до {config.BED_MAX_WITHDRAW} BED за раз.\n\n"
            "Пришлите одним сообщением:\n"
            "<code>TON-адрес количество</code>\n\n"
            "Например:\n<code>UQ... 5</code>\n\n"
            "Отмена — /cancel"
        ),
        parse_mode="HTML",
    )


async def _process_bed_withdraw(message, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle the address+amount reply for a pending withdrawal."""
    storage: Storage = context.bot_data["storage"]
    uid = message.from_user.id
    awaiting = context.bot_data.setdefault("bed_wd_await", set())
    text = (message.text or "").strip()
    if text.startswith("/cancel"):
        awaiting.discard(uid)
        await message.reply_text("Вывод отменён.")
        return
    parts = text.split()
    pin = storage.get_setting(f"pin:{uid}")
    if pin:
        if len(parts) < 3 or parts[-1] != pin or not parts[1].isdigit():
            await message.reply_text(
                "🔒 Нужен PIN. Формат: <code>TON-адрес количество PIN</code>. Отмена — /cancel",
                parse_mode="HTML")
            return
        address, amount = parts[0], int(parts[1])
    else:
        if len(parts) < 2 or not parts[-1].isdigit():
            await message.reply_text(
                "Неверный формат. Пришлите: <code>TON-адрес количество</code>, например "
                "<code>UQ... 5</code>. Отмена — /cancel",
                parse_mode="HTML",
            )
            return
        address = parts[0]
        amount = int(parts[-1])
    if amount < config.BED_MIN_WITHDRAW or amount > config.BED_MAX_WITHDRAW:
        await message.reply_text(
            f"Сумма вне лимита ({config.BED_MIN_WITHDRAW}–{config.BED_MAX_WITHDRAW} BED)."
        )
        return
    # Reserve funds atomically before touching the chain; refund on failure.
    if not storage.spend_bed(uid, amount):
        awaiting.discard(uid)
        await message.reply_text(f"Недостаточно BED. Баланс: {storage.get_bed(uid)} BED.")
        return
    awaiting.discard(uid)
    wid = storage.create_withdrawal(uid, address, amount)
    await message.reply_text(f"⏳ Отправляю {amount} BED на\n{address} …")
    try:
        tx_hash = await ton.send_bed(address, amount, comment=f"BedCoin withdrawal #{wid}")
        storage.set_withdrawal_status(wid, "sent", tx_hash=str(tx_hash))
        await message.reply_text(
            f"✅ Отправлено {amount} BED!\nБаланс: {storage.get_bed(uid)} BED.\n"
            f"Транзакция принята сетью."
        )
    except Exception as exc:
        logger.exception("BED withdrawal %s failed", wid)
        storage.add_bed(uid, amount)  # refund
        storage.set_withdrawal_status(wid, "failed", error=str(exc)[:300])
        await message.reply_text(
            "⚠️ Не удалось отправить перевод — средства возвращены на баланс. "
            "Проверьте адрес и попробуйте позже."
        )


async def handle_callback_query(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if query.data == "support_info":
        await query.answer(text=texts.SUPPORT_PROMPT, show_alert=True)
    elif query.data.startswith("help:"):
        key = query.data.split(":", 1)[1]
        await query.answer()
        if key == "back":
            await _edit_msg(query, texts.build_help_menu_text(), texts.build_cmds_keyboard())
        elif key.startswith("cat:"):
            cat = key.split(":", 1)[1]
            await _edit_msg(query, texts.build_help_category_text(cat),
                            texts.build_help_category_keyboard(cat))
        elif key == "troll":
            await _show_troll_menu(query, context)
        else:
            desc = texts.build_help_detail_text(key)
            if desc:
                await _edit_msg(query, desc, texts.build_help_detail_keyboard(key))
    elif query.data.startswith("troll:") or query.data.startswith("trolldel:"):
        await _handle_troll_callback(query, context)
    elif query.data == "luck:spin":
        await _handle_luck_callback(query, context)
    elif query.data.startswith("mod:"):
        await _handle_mod_callback(query, context)
    elif query.data.startswith("menu:"):
        await _handle_menu_callback(query, context)
    elif query.data.startswith("func:"):
        await _handle_func_callback(query, context)
    elif query.data.startswith("style:"):
        await _handle_style_callback(query, context)
    elif query.data.startswith("adm:"):
        await _handle_admin_callback(query, context)
    elif query.data == "support:ask":
        await query.answer()
        context.bot_data.setdefault("support_await", {})[query.from_user.id] = "support"
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text="✍️ Напишите ваше обращение одним сообщением (можно приложить фото). Отмена — /cancel",
        )
    elif query.data == "support:suggest":
        await query.answer()
        context.bot_data.setdefault("support_await", {})[query.from_user.id] = "suggest"
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text=("💡 Опишите вашу идею одним сообщением — что добавить или улучшить. "
                  "Чем подробнее, тем лучше! Отмена — /cancel"),
        )
    elif query.data in ("support:tiktok", "support:tgchannel", "partner:tiktok", "partner:tgchannel"):
        await query.answer()
        kind = "tgchannel" if query.data.endswith("tgchannel") else "tiktok"
        context.bot_data.setdefault("support_await", {})[query.from_user.id] = kind
        await context.bot.send_message(
            chat_id=query.message.chat_id, text=_partner_intro(kind), parse_mode="HTML")
    elif query.data.startswith("tt:"):
        storage = context.bot_data["storage"]
        if not admin.has_perm(storage, query.from_user.id, "premium"):
            await query.answer("Только для админов с правом premium.", show_alert=True)
            return
        parts = query.data.split(":")
        op, sub_id = parts[1], int(parts[2])
        sub = storage.get_tiktok_sub(sub_id)
        if not sub:
            await query.answer("Заявка не найдена.", show_alert=True)
            return
        if sub["status"] != "pending":
            await query.answer(f"Заявка уже обработана ({sub['status']}).", show_alert=True)
            return
        pk = PARTNER_KINDS.get(sub.get("kind", "tiktok"), PARTNER_KINDS["tiktok"])
        retry_cmd = "/tgpost" if sub.get("kind") == "tgchannel" else "/tiktok"
        if op == "no":
            storage.set_tiktok_status(sub_id, "rejected")
            await query.answer("Отклонено")
            try:
                await query.edit_message_caption(
                    caption=f"❌ Заявка #{sub_id} отклонена (@{query.from_user.username or query.from_user.id}).",
                    parse_mode="HTML")
            except Exception:
                pass
            try:
                await context.bot.send_message(
                    sub["user_id"],
                    f"❌ Твоя заявка на партнёрку «{pk['title']}» отклонена. Возможно, мало "
                    f"просмотров или скрин/ссылка не подошли. Можешь сделать ещё и отправить снова: {retry_cmd}")
            except Exception:
                pass
        elif op == "ok":
            await query.answer()
            rows = [[InlineKeyboardButton(f"🎁 {d} дн.", callback_data=f"tt:day:{sub_id}:{d}")]
                    for d in config.TIKTOK_REWARD_TIERS]
            rows.append([InlineKeyboardButton("❌ Отклонить", callback_data=f"tt:no:{sub_id}")])
            try:
                await query.edit_message_reply_markup(reply_markup=InlineKeyboardMarkup(rows))
            except Exception:
                pass
        elif op == "day":
            days = int(parts[3])
            import secrets as _secrets
            code = "TT-" + _secrets.token_hex(3).upper()
            storage.create_promo(code, days, 1)
            storage.set_tiktok_status(sub_id, "approved", reward_code=code, reward_days=days)
            await query.answer("✅ Одобрено, промокод выдан")
            try:
                await query.edit_message_caption(
                    caption=(f"✅ Заявка #{sub_id} одобрена "
                             f"(@{query.from_user.username or query.from_user.id}).\n"
                             f"🎁 Выдан промокод <code>{code}</code> на {days} дн. премиума."),
                    parse_mode="HTML")
            except Exception:
                pass
            try:
                await context.bot.send_message(
                    sub["user_id"],
                    f"🎉 Твоя заявка «{pk['title']}» одобрена! Спасибо за пост 💜\n\n"
                    f"🎁 Промокод на премиум ({days} дн.):\n<code>{code}</code>\n\n"
                    f"Активируй: <code>/redeem {code}</code>",
                    parse_mode="HTML")
            except Exception:
                logger.exception("Failed to DM tiktok reward to %s", sub["user_id"])
    elif query.data == "game:wheel":
        await query.answer()
        storage = context.bot_data["storage"]
        body, kb = _wheel_preview(storage, query.from_user.id)
        await context.bot.send_message(
            chat_id=query.message.chat_id, text=body, parse_mode="HTML", reply_markup=kb)
    elif query.data.startswith("soc:"):
        storage = context.bot_data["storage"]
        await _social_callback(query, context, storage)
    elif query.data.startswith("aura:"):
        storage = context.bot_data["storage"]
        await _aura_callback(query, context, storage)
    elif query.data.startswith("media:"):
        storage = context.bot_data["storage"]
        await _media_callback(query, context, storage)
    elif query.data.startswith("mg:"):
        storage = context.bot_data["storage"]
        await _giveaway_callback(query, context, storage)
    elif query.data.startswith("pr:"):
        storage = context.bot_data["storage"]
        await _prestige_callback(query, context, storage)
    elif query.data.startswith("id:"):
        storage = context.bot_data["storage"]
        await _id_callback(query, context, storage)
    elif query.data.startswith("shop:"):
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        if query.data == "shop:open":
            await query.answer()
            body, kb = _shop_view(storage, uid)
            await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        else:
            if query.data.startswith("shop:buy:"):
                ok, msg = _do_shop_buy(storage, uid, query.data.split(":", 2)[2])
                await query.answer(msg if ok else msg, show_alert=True)
            else:
                await query.answer()
            body, kb = _shop_view(storage, uid)
            try:
                await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
            except Exception:
                pass
    elif query.data.startswith("fr:"):
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        if query.data == "fr:open":
            await query.answer()
            body, kb = _friends_view(storage, uid)
            await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        else:
            if query.data.startswith("fr:del:"):
                storage.del_friend(uid, int(query.data.split(":", 2)[2]))
                await query.answer("Удалён")
            else:
                await query.answer()
            body, kb = _friends_view(storage, uid)
            try:
                await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
            except Exception:
                pass
    elif query.data.startswith("quest:"):
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        if query.data == "quest:open":
            await query.answer()
            body, kb = _quests_view(storage, uid)
            await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML", reply_markup=kb)
        else:
            if query.data.startswith("quest:claim:"):
                key = query.data.split(":", 2)[2]
                day = int(time.time()) // 86400
                q = next((x for x in config.DAILY_QUESTS if x[0] == key), None)
                if q and storage.quest_claim(uid, key, day, q[2]):
                    storage.add_bed(uid, q[3], reason="quest")
                    await query.answer(f"🎁 +{q[3]} BED!", show_alert=True)
                else:
                    await query.answer("Уже получено или ещё не выполнено.", show_alert=True)
            else:
                await query.answer()
            body, kb = _quests_view(storage, uid)
            try:
                await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
            except Exception:
                pass
    elif query.data.startswith("cas:"):
        await query.answer()
        storage = context.bot_data["storage"]
        bal = storage.get_bed(query.from_user.id)
        game = query.data.split(":", 1)[1]
        usage = {
            "slots": "🎰 <b>Слоты</b>\nКоманда: <code>/slots ставка</code>\n"
                     f"Три в ряд ×{casino.SLOT_TRIPLE_MULT}, три 7️⃣ ×{casino.SLOT_JACKPOT_MULT}.",
            "darts": "🎯 <b>Дартс</b>\nКоманда: <code>/darts ставка</code>\n"
                     f"В яблочко ×{casino.DARTS_BULLSEYE_MULT}.",
            "roulette": "🔴⚫️ <b>Рулетка</b>\nКоманда: <code>/roulette ставка тип</code>\n"
                        "Тип: red/black/even/odd (×2) или число 0-36 (×36).\n"
                        "Пример: <code>/roulette 10 red</code>",
            "crash": "📈 <b>Crash</b>\nКоманда: <code>/crash ставка множитель</code>\n"
                     "Забираешь, если ракета долетит до множителя. Пример: <code>/crash 10 2</code>",
            "mines": "💣 <b>Минёр</b>\nКоманда: <code>/mines ставка [бомб]</code>\n"
                     "Открывай клетки, забирай до бомбы. Пример: <code>/mines 10 3</code>",
            "bj": "🃏 <b>Блэкджек</b>\nКоманда: <code>/bj ставка</code>\n"
                  "Набери больше дилера, но ≤21. Блэкджек ×2.5.",
        }
        if game == "lottery":
            await context.bot.send_message(
                chat_id=query.message.chat_id,
                text=_lottery_status_text(storage, query.from_user.id), parse_mode="HTML")
        elif game in usage:
            await context.bot.send_message(
                chat_id=query.message.chat_id,
                text=f"{usage[game]}\n\n💰 Баланс: {bal} BED", parse_mode="HTML")
    elif query.data == "game:spin":
        await query.answer("🎡")
        storage = context.bot_data["storage"]
        try:
            await query.edit_message_reply_markup(reply_markup=None)
        except Exception:
            pass
        await _spin_wheel(query.message, context, storage, query.from_user.id)
    elif query.data == "game:cancel":
        await query.answer("Отменено")
        try:
            await query.edit_message_text("🎡 Отменено.")
        except Exception:
            pass
    elif query.data.startswith("duel:"):
        storage = context.bot_data["storage"]
        await _resolve_duel(query, context, storage)
    elif query.data.startswith("mine:"):
        storage = context.bot_data["storage"]
        await _mines_callback(query, context, storage)
    elif query.data.startswith("bj:"):
        storage = context.bot_data["storage"]
        await _bj_callback(query, context, storage)
    elif query.data.startswith("cmded:"):
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        _, name, op = query.data.split(":", 2)
        spec = storage.get_custom_cmd_full(uid, name)
        if spec is None:
            await query.answer("Команда не найдена", show_alert=True)
            return
        if op == "del":
            storage.del_custom_cmd(uid, name)
            await query.answer("🗑 Удалено")
            try:
                await query.edit_message_text(f"🗑 Команда <code>.{html.escape(name)}</code> удалена.",
                                              parse_mode="HTML")
            except Exception:
                pass
            return
        if op == "act":
            order = cmdengine.ACTION_ORDER
            cur = spec["action"] if spec["action"] in order else "text"
            nxt = order[(order.index(cur) + 1) % len(order)]
            storage.update_custom_cmd_field(uid, name, "action", nxt)
            spec["action"] = nxt
        elif op == "tgt":
            order = cmdengine.TARGET_ORDER
            cur = spec["target"] if spec["target"] in order else "self"
            nxt = order[(order.index(cur) + 1) % len(order)]
            storage.update_custom_cmd_field(uid, name, "target", nxt)
            spec["target"] = nxt
        await query.answer("✅")
        body, kb = _render_cmd_editor(spec)
        try:
            await query.edit_message_text(body, parse_mode="HTML", reply_markup=kb)
        except Exception:
            pass
    elif query.data == "lang:menu":
        await query.answer()
        rows = [[InlineKeyboardButton(label, callback_data=f"lang:set:{code}")]
                for code, label in i18n.LANGS.items()]
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text="🌐 Выберите язык / Choose language / Оберіть мову:",
            reply_markup=InlineKeyboardMarkup(rows),
        )
    elif query.data.startswith("lang:set:"):
        code = query.data.split(":")[-1]
        if code in i18n.LANGS:
            i18n.set_lang(context.bot_data["storage"], query.from_user.id, code)
            await query.answer("✅")
            try:
                await query.edit_message_text(f"✅ {i18n.LANGS[code]}")
            except Exception:
                pass
            await menus.send_section(
                context, query.message.chat_id, "main",
                query.from_user.id, context.bot_data["storage"], context.bot.username,
            )
        else:
            await query.answer()
    elif query.data == "ultra:buystars":
        await query.answer()
        _price = _apply_discount(context.bot_data["storage"], query.from_user.id, config.ultra_month_price())
        _desc = "Топ-тариф: иммунитет к .ban/.spam/.troll, моментальные команды, приоритет."
        if config.bug_discount_active():
            _desc = (f"🐞 Скидка за баги: ULTRA на месяц по цене обычного Премиума "
                     f"— {config.ultra_month_price()}⭐ вместо {config.ULTRA_STARS_PRICE}⭐. "
                     "Иммунитет ко всем командам, бесплатные power, приоритет.")
        await context.bot.send_invoice(
            chat_id=query.message.chat_id,
            title="🔱 ULTRA PREMIUM (1 месяц)",
            description=_desc,
            payload=f"ultra:{query.from_user.id}:{config.ULTRA_DURATION_DAYS}",
            currency="XTR",
            prices=[LabeledPrice("ULTRA PREMIUM", _price)],
            provider_token="",
        )
    elif query.data.startswith("ultra:tog:"):
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        kind = query.data.split(":")[-1]
        if kind not in ("ban", "spam", "troll", "power", "alarm", "stealth", "ricochet") or not storage.is_ultra(uid):
            await query.answer()
            return
        now_on = storage.toggle_ultra_immunity(uid, kind)
        await query.answer(f"Иммунитет .{kind}: {'включён' if now_on else 'выключен'}")
        await menus.edit_section(context, query, "ultra", uid, storage, context.bot.username)
    elif query.data == "ultra:buybed":
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        if not storage.spend_bed(uid, config.ULTRA_BED_PRICE, reason="ultra"):
            await query.answer(
                f"Не хватает BED: нужно {config.ULTRA_BED_PRICE}, у вас {storage.get_bed(uid)}.",
                show_alert=True)
            return
        until = storage.grant_ultra_days(uid, config.ULTRA_DURATION_DAYS)
        await query.answer("🔱 ULTRA PREMIUM активирован!", show_alert=True)
        await menus.edit_section(context, query, "ultra", uid, storage, context.bot.username)
    elif query.data == "ultra:buystars_forever":
        await query.answer()
        _price = _apply_discount(context.bot_data["storage"], query.from_user.id, config.ultra_forever_price())
        _descf = "Пожизненный топ-тариф: все ULTRA-функции без ограничения по времени."
        if config.bug_discount_active():
            _descf = (f"🐞 Скидка за баги −50%: ULTRA навсегда за {config.ultra_forever_price()}⭐ "
                      f"вместо {config.ULTRA_FOREVER_STARS_PRICE}⭐. Все ULTRA-функции навсегда.")
        await context.bot.send_invoice(
            chat_id=query.message.chat_id,
            title="🔱♾ ULTRA PREMIUM НАВСЕГДА",
            description=_descf,
            payload=f"ultra:{query.from_user.id}:forever",
            currency="XTR",
            prices=[LabeledPrice("ULTRA навсегда", _price)],
            provider_token="",
        )
    elif query.data == "ultra:buybed_forever":
        storage = context.bot_data["storage"]
        uid = query.from_user.id
        if not storage.spend_bed(uid, config.ULTRA_FOREVER_BED_PRICE, reason="ultra_forever"):
            await query.answer(
                f"Не хватает BED: нужно {config.ULTRA_FOREVER_BED_PRICE}, у вас {storage.get_bed(uid)}.",
                show_alert=True)
            return
        storage.grant_ultra_forever(uid)
        await query.answer("🔱♾ ULTRA PREMIUM НАВСЕГДА активирован!", show_alert=True)
        await menus.edit_section(context, query, "ultra", uid, storage, context.bot.username)
    elif query.data == "mycmds:open":
        await query.answer()
        storage = context.bot_data["storage"]
        cmds = storage.list_custom_cmds(query.from_user.id)
        if cmds:
            lines = ["🧩 <b>Ваши команды</b> (пиши в чате):"]
            for c in cmds:
                lines.append(f"• <code>.{html.escape(c['name'])}</code> → {html.escape((c['text'] or '')[:40])}")
            body = "\n".join(lines)
        else:
            body = "🧩 <b>Свои команды</b>\n\nУ вас пока нет. Создайте свою!"
        body += ("\n\n➕ Создать: <code>/create имя текст</code>\n"
                 "🗑 Удалить: /delcmd имя · 📤 В магазин: /publish имя")
        await context.bot.send_message(query.message.chat_id, body, parse_mode="HTML")
    elif query.data == "mkt:open" or query.data.startswith("mkt:page:"):
        await query.answer()
        storage = context.bot_data["storage"]
        offset = 0
        if query.data.startswith("mkt:page:"):
            try:
                offset = int(query.data.split(":")[-1])
            except ValueError:
                offset = 0
        text, kb = _build_market(storage, offset)
        try:
            await _edit_msg(query, text, kb)
        except Exception:
            await context.bot.send_message(query.message.chat_id, text, parse_mode="HTML", reply_markup=kb)
    elif query.data.startswith("mkt:install:"):
        storage = context.bot_data["storage"]
        try:
            mid = int(query.data.split(":")[-1])
        except ValueError:
            await query.answer()
            return
        item = storage.get_market(mid)
        if not item:
            await query.answer("Команда не найдена.", show_alert=True)
            return
        storage.set_custom_cmd(query.from_user.id, item["name"], item["text"])
        storage.bump_install(mid)
        await query.answer(f"✅ Установлено: .{item['name']} — пиши в чате!", show_alert=True)
    elif query.data == "daily:claim":
        await query.answer()
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text=_daily_claim_text(context.bot_data["storage"], query.from_user.id),
            parse_mode="HTML",
        )
    elif query.data == "reward:get" or query.data == "wink:info":
        await query.answer()
        await _send_reward_link(
            query, context, context.bot_data["storage"],
            query.from_user.id, query.message.chat_id,
        )
    elif query.data.startswith("bedcmd:"):
        await _handle_bedcmd_callback(query, context)
    elif query.data.startswith("bedchain:"):
        await _handle_bedchain_callback(query, context)
    elif query.data.startswith("bed:"):
        await _handle_bed_callback(query, context)
    elif query.data == "cmds:open":
        await query.answer()
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text=texts.build_help_menu_text(), parse_mode="HTML",
            reply_markup=texts.build_cmds_keyboard(),
        )
    elif query.data == "tg_help":
        await query.answer()
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text="❓ Задайте любой вопрос по Telegram одним сообщением: /ask <вопрос>",
        )
    elif query.data == "subpromo:buy":
        if not config.SUBSCRIBE_CHANNEL:
            await query.answer()
            return
        if not await _is_subscribed(context, query.from_user.id):
            await query.answer(
                "❌ Ты ещё не подписан на канал. Подпишись и нажми снова.",
                show_alert=True)
            return
        await query.answer("✅ Подписка подтверждена!")
        await context.bot.send_invoice(
            chat_id=query.message.chat_id,
            title=f"💎 Премиум {config.SUB_PROMO_DAYS} дн. (подписчику)",
            description=f"Премиум на {config.SUB_PROMO_DAYS} дней по акции для "
                        f"подписчиков канала — {config.SUB_PROMO_STARS}⭐ вместо "
                        f"{config.PREMIUM_STARS_PRICE}⭐.",
            payload=f"premium:{query.from_user.id}:{config.SUB_PROMO_DAYS}",
            currency="XTR",
            prices=[LabeledPrice("Премиум (акция)", config.SUB_PROMO_STARS)],
            provider_token="",
        )
    elif query.data.startswith("buy:"):
        await query.answer()
        try:
            idx = int(query.data.split(":", 1)[1])
            label, stars, days = config.PREMIUM_PACKAGES[idx]
        except (ValueError, IndexError):
            return
        stars = _apply_discount(context.bot_data["storage"], query.from_user.id, stars)
        await context.bot.send_invoice(
            chat_id=query.message.chat_id,
            title=f"Bed Dialog Premium ({label})",
            description=f"Премиум-доступ на {days} дней.",
            payload=f"premium:{query.from_user.id}:{days}",
            currency="XTR",
            prices=[LabeledPrice(f"Premium {label}", stars)],
            provider_token="",
        )
    elif query.data.startswith("crypto:"):
        await query.answer()
        storage: Storage = context.bot_data["storage"]
        if not crypto.is_enabled():
            await context.bot.send_message(query.message.chat_id, "💳 Крипто-оплата пока не настроена.")
            return
        try:
            idx = int(query.data.split(":", 1)[1])
            label, _stars, days = config.PREMIUM_PACKAGES[idx]
            amount = config.CRYPTO_PRICES[idx]
        except (ValueError, IndexError):
            return
        invoice = await crypto.create_invoice(
            amount,
            description=f"Bed Dialog Premium ({label}) — {days} дн.",
            payload=f"premium:{query.from_user.id}:{days}",
        )
        if not invoice:
            await context.bot.send_message(query.message.chat_id, "⚠️ Не удалось создать счёт, попробуйте позже.")
            return
        storage.add_crypto_invoice(int(invoice["invoice_id"]), query.from_user.id, days)
        pay_url = invoice.get("bot_invoice_url") or invoice.get("pay_url")
        await context.bot.send_message(
            chat_id=query.message.chat_id,
            text=(f"💳 Оплата {amount} {config.CRYPTO_PAY_ASSET} через @CryptoBot.\n"
                  "Нажмите кнопку, оплатите — премиум активируется автоматически в течение минуты."),
            reply_markup=InlineKeyboardMarkup(
                [[InlineKeyboardButton("💳 Оплатить", url=pay_url)]]
            ),
        )
    else:
        await query.answer()


async def handle_inline_query(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.inline_query
    q = (query.query or "").strip()
    bot_username = context.bot.username
    ref_link = f"https://t.me/{bot_username}?start=ref_{query.from_user.id}"
    results = []
    if q:
        results.append(
            InlineQueryResultArticle(
                id="send",
                title=f"Отправить: {q[:40]}",
                description="Отправить этот текст",
                input_message_content=InputTextMessageContent(q),
            )
        )
    results.append(
        InlineQueryResultArticle(
            id="share",
            title="📢 Поделиться ботом",
            description="Диалоги под контролем — удалённые и изменённые сообщения",
            input_message_content=InputTextMessageContent(
                f"🤖 @{bot_username} — сохраняет удалённые и изменённые сообщения.\n{ref_link}"
            ),
        )
    )
    try:
        await query.answer(results, cache_time=10, is_personal=True)
    except Exception:
        logger.exception("Failed to answer inline query")


async def dispatch(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if update.business_connection:
        await handle_business_connection(update, context)
    elif update.deleted_business_messages:
        await handle_deleted_business_messages(update, context)
    elif update.edited_business_message:
        await handle_edited_business_message(update, context)
    elif update.business_message:
        await handle_new_business_message(update, context)
    elif update.pre_checkout_query:
        await handle_pre_checkout_query(update, context)
    elif update.callback_query:
        await handle_callback_query(update, context)
    elif update.inline_query:
        await handle_inline_query(update, context)
    elif update.message:
        await handle_direct_message(update, context)
