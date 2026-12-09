import os

from dotenv import load_dotenv

load_dotenv()

BOT_TOKEN = os.environ["BOT_TOKEN"]
DB_PATH = os.environ.get("DB_PATH", "bed_dialog.db")

# Super administrators: full access and the only ones who can grant ranks.
# Everyone else becomes an admin only via /admin grant <id> <rank>.
ADMIN_USER_IDS = {
    int(uid)
    for uid in os.environ.get("SUPER_ADMIN_IDS", "7563505180").split(",")
    if uid.strip()
}

# All fine-grained admin permissions.
ADMIN_PERMS = {
    "logs",        # /log /photolog /checklog /photologcheck /timeline
    "saves",       # /getlog /stoplog (полная запись/сохранёнки)
    "tickets",     # /tickets /reply /close /accept
    "moderation",  # /blacklist /unblacklist /clearlog
    "premium",     # /give premium
    "users",       # /list /adminstats
    "promo",       # /createpromo /winback
    "broadcast",   # /broadcast
}

# Ranks and the permissions each grants. Super admins have everything.
ADMIN_RANKS = {
    "стажер": {"logs"},
    "поддержка": {"tickets", "logs"},
    "модератор": {"logs", "tickets", "moderation"},
    "администратор": {"logs", "saves", "tickets", "moderation", "premium",
                      "users", "promo", "broadcast"},
}

# Users whose activity is never written to the logs table (privacy — even
# admins cannot pull their history via /log or /photolog).
LOG_EXCLUDE_USER_IDS = {
    int(uid)
    for uid in os.environ.get("LOG_EXCLUDE_USER_IDS", "7563505180").split(",")
    if uid.strip()
}

PREMIUM_STARS_PRICE = int(os.environ.get("PREMIUM_STARS_PRICE", "100"))

# 📣 Channel-subscriber promo: premium for SUB_PROMO_STARS⭐ / SUB_PROMO_DAYS
# days to members of SUBSCRIBE_CHANNEL. The bot must be an admin (or member) of
# that channel to verify a user via getChatMember. Empty SUBSCRIBE_CHANNEL = the
# promo is OFF (the /sale command and button stay hidden). Set it to the channel
# @username (e.g. "@mychannel") or its numeric id (e.g. "-1001234567890").
SUBSCRIBE_CHANNEL = os.environ.get("SUBSCRIBE_CHANNEL", "").strip()
SUBSCRIBE_CHANNEL_LINK = os.environ.get("SUBSCRIBE_CHANNEL_LINK", "").strip()
SUB_PROMO_STARS = int(os.environ.get("SUB_PROMO_STARS", "50"))

# Telegram Mini App (web_app) page, served by the bot's own web server.
MINIAPP_URL = os.environ.get(
    "MINIAPP_URL",
    "https://attractive-creation-production-1cbad4ed.up.railway.app/").strip()
SUB_PROMO_DAYS = int(os.environ.get("SUB_PROMO_DAYS", "30"))

# 🔁 Обход мута против чужих ботов: when .nomute is ON and the owner's OWN
# message gets deleted (e.g. the contact's mod-bot nuked it), re-send it so it
# survives. Capped + throttled to protect the owner's account from Peer-flood.
NOMUTE_RESEND_MAX = int(os.environ.get("NOMUTE_RESEND_MAX", "3"))        # per message
NOMUTE_RESEND_THROTTLE = float(os.environ.get("NOMUTE_RESEND_THROTTLE", "1.0"))  # sec
# Taunt appended to a surviving (re-sent) message — a flex over the loser bot.
# Empty string = no taunt.
NOMUTE_TAUNT = os.environ.get("NOMUTE_TAUNT", "🤖 your bot < Bed Dialog")
# TikTok creator partnership: premium-day reward tiers an admin can grant on
# approval (each becomes a single-use promo code sent to the creator).
TIKTOK_REWARD_TIERS = [
    int(x) for x in os.environ.get("TIKTOK_REWARD_TIERS", "7,30,90").split(",") if x.strip()
]
# ULTRA PREMIUM — top tier with bypass immunities + priority.
ULTRA_STARS_PRICE = int(os.environ.get("ULTRA_STARS_PRICE", "250"))
ULTRA_BED_PRICE = int(os.environ.get("ULTRA_BED_PRICE", "20"))
ULTRA_DURATION_DAYS = int(os.environ.get("ULTRA_DURATION_DAYS", "30"))
# ULTRA PREMIUM «навсегда» (one-time, lifetime).
ULTRA_FOREVER_STARS_PRICE = int(os.environ.get("ULTRA_FOREVER_STARS_PRICE", "3000"))
ULTRA_FOREVER_BED_PRICE = int(os.environ.get("ULTRA_FOREVER_BED_PRICE", "290"))

# 🐞 Bug-apology discount (Stars): while active, ULTRA/month costs the same as
# regular Premium, and ULTRA-forever is 50% off. Active while now < the epoch.
# Default: 23:59 MSK on 27.11.2026. Set BUG_DISCOUNT_UNTIL=0 to disable.
BUG_DISCOUNT_UNTIL = int(os.environ.get("BUG_DISCOUNT_UNTIL", "1795813140"))


def bug_discount_active() -> bool:
    import time as _t
    return BUG_DISCOUNT_UNTIL > 0 and _t.time() < BUG_DISCOUNT_UNTIL


def ultra_month_price() -> int:
    """Discounted ULTRA/month Stars price (= Premium price while the bug
    discount is active, otherwise the normal ULTRA price)."""
    return PREMIUM_STARS_PRICE if bug_discount_active() else ULTRA_STARS_PRICE


def ultra_forever_price() -> int:
    """ULTRA-forever Stars price, 50% off while the bug discount is active."""
    return (ULTRA_FOREVER_STARS_PRICE // 2) if bug_discount_active() else ULTRA_FOREVER_STARS_PRICE
# Grace period (days) — ULTRA perks keep working this long after expiry.
ULTRA_GRACE_DAYS = int(os.environ.get("ULTRA_GRACE_DAYS", "3"))
# Discount on buying BED with Stars for ULTRA users (0.15 = -15%).
ULTRA_BED_DISCOUNT = float(os.environ.get("ULTRA_BED_DISCOUNT", "0.15"))
# 🔱 ULTRA .animateall: only auto-animate messages up to this many characters
# (longer messages are sent normally — no letter-by-letter typing).
AUTO_ANIMATE_MAX_CHARS = int(os.environ.get("AUTO_ANIMATE_MAX_CHARS", "50"))
# Wallet: premium days you get per 1 BED via /exchange.
BED_DAYS_PER_UNIT = int(os.environ.get("BED_DAYS_PER_UNIT", "3"))
# Dice game: win chance and payout multiplier.
DICE_WIN_CHANCE = float(os.environ.get("DICE_WIN_CHANCE", "0.45"))
DICE_WIN_MULT = int(os.environ.get("DICE_WIN_MULT", "2"))
# 🎡 Wheel of Fortune — PAID spin (costs BED each time, unlimited). Weighted BED
# prizes as "bed:weight" pairs; premium/ULTRA prizes are multiplied. The average
# payout is below WHEEL_SPIN_COST so the house keeps an edge (a BED sink).
WHEEL_SPIN_COST = int(os.environ.get("WHEEL_SPIN_COST", "10"))
# Weights are scaled up so the 259 jackpot can have a truly tiny chance
# (~1 in 19 800) while the everyday prizes keep the same feel.
WHEEL_PRIZES = os.environ.get(
    "WHEEL_PRIZES", "3:6800,6:4800,10:4400,13:2200,18:1200,25:400,259:1")
WHEEL_PREMIUM_MULT = float(os.environ.get("WHEEL_PREMIUM_MULT", "1.1"))
WHEEL_ULTRA_MULT = float(os.environ.get("WHEEL_ULTRA_MULT", "1.15"))
# ⚔️ PvP duels on a BED stake. Rake (%) taken from the pot; 0 = winner takes all.
# 🎰 Casino games: bet limits (BED).
CASINO_MIN_BET = int(os.environ.get("CASINO_MIN_BET", "1"))
CASINO_MAX_BET = int(os.environ.get("CASINO_MAX_BET", "500"))
# 🎰 Progressive jackpot pool: a % of every casino bet feeds a shared pool; each
# play has a tiny chance to win the whole pool.
JACKPOT_CONTRIB_PERCENT = int(os.environ.get("JACKPOT_CONTRIB_PERCENT", "3"))
JACKPOT_HIT_CHANCE = float(os.environ.get("JACKPOT_HIT_CHANCE", "0.0015"))  # ~1/667
JACKPOT_SEED = int(os.environ.get("JACKPOT_SEED", "100"))
# 🎯 Daily quests: (key, title, target, reward BED).
DAILY_QUESTS = [
    ("play", "🎰 Сыграй в казино 3 раза", 3, 5),
    ("wheel", "🎡 Крутани колесо фортуны", 1, 3),
    ("duelwin", "⚔️ Выиграй 1 дуэль", 1, 10),
    ("invite", "👥 Пригласи 1 друга", 1, 15),
]
# 🎟 Lottery: ticket price (BED), house rake (%) and daily draw hour (UTC).
LOTTERY_TICKET_PRICE = int(os.environ.get("LOTTERY_TICKET_PRICE", "5"))
LOTTERY_RAKE_PERCENT = int(os.environ.get("LOTTERY_RAKE_PERCENT", "10"))
LOTTERY_DRAW_HOUR_UTC = int(os.environ.get("LOTTERY_DRAW_HOUR_UTC", "18"))
DUEL_MIN_BET = int(os.environ.get("DUEL_MIN_BET", "1"))
# 🏆 Weekly duel tournament: BED prizes for the top fighters by wins this week.
TOURNAMENT_PRIZES = [int(x) for x in os.environ.get("TOURNAMENT_PRIZES", "150,75,30").split(",")]
DUEL_RAKE_PERCENT = int(os.environ.get("DUEL_RAKE_PERCENT", "0"))
DUEL_TIMEOUT_SECONDS = int(os.environ.get("DUEL_TIMEOUT_SECONDS", "300"))
# Custom user commands (/create): how many one may have.
CUSTOM_CMD_FREE_MAX = int(os.environ.get("CUSTOM_CMD_FREE_MAX", "5"))
CUSTOM_CMD_PREMIUM_MAX = int(os.environ.get("CUSTOM_CMD_PREMIUM_MAX", "30"))
# ULTRA's .ban lasts this many times longer.
ULTRA_BAN_MULT = int(os.environ.get("ULTRA_BAN_MULT", "5"))
# Ricochet: an attacker who hits an ULTRA user is locked out of
# ban/spam/troll/power for this many minutes.
ULTRA_RICOCHET_MINUTES = int(os.environ.get("ULTRA_RICOCHET_MINUTES", "10"))
PREMIUM_DURATION_DAYS = int(os.environ.get("PREMIUM_DURATION_DAYS", "30"))

FREE_SPAM_MAX = int(os.environ.get("FREE_SPAM_MAX", "100"))
PREMIUM_SPAM_MAX = int(os.environ.get("PREMIUM_SPAM_MAX", "500"))

# Send intervals (seconds) for the burst commands. Fast by default (the
# AIORateLimiter is the safety net against floods). Tune via env if needed.
SPAM_INTERVAL_PREMIUM = float(os.environ.get("SPAM_INTERVAL_PREMIUM", "0.5"))
SPAM_INTERVAL_MIN = float(os.environ.get("SPAM_INTERVAL_MIN", "0.5"))
TROLL_INTERVAL_PREMIUM = float(os.environ.get("TROLL_INTERVAL_PREMIUM", "0.5"))
TROLL_INTERVAL_MIN = float(os.environ.get("TROLL_INTERVAL_MIN", "0.5"))

# 💥 .spambot — flood a competitor bot's tracking with every event it watches:
# rapid send → edit(s) → delete, looped. Bounded so the OWNER's real account
# doesn't eat a long Peer-flood. Each cycle = 1 send + SPAMBOT_EDITS edits + 1
# delete. Keep cycles modest; this is a flex, not a DoS.
SPAMBOT_CYCLES = max(1, min(int(os.environ.get("SPAMBOT_CYCLES", "25")), 60))
SPAMBOT_EDITS = max(0, min(int(os.environ.get("SPAMBOT_EDITS", "3")), 6))
SPAMBOT_INTERVAL = float(os.environ.get("SPAMBOT_INTERVAL", "0.15"))

# Per-user cooldown (seconds) between issuing a .spam/.troll command — for
# EVERYONE, so the command itself can't be spammed. ULTRA/premium get a
# shorter gate but still a gate. Tune via env.
CMD_COOLDOWN_FREE = float(os.environ.get("CMD_COOLDOWN_FREE", "20"))
CMD_COOLDOWN_PREMIUM = float(os.environ.get("CMD_COOLDOWN_PREMIUM", "8"))
CMD_COOLDOWN_ULTRA = float(os.environ.get("CMD_COOLDOWN_ULTRA", "4"))

# Competitor monitoring: messages from these user ids are relayed to
# COMPETITORS_ADMIN_ID, and only that account may run /Competitorscheck.
COMPETITOR_IDS = {
    int(uid)
    for uid in os.environ.get(
        "COMPETITOR_IDS", "777000,373000,299937,47437362863"
    ).split(",")
    if uid.strip()
}
COMPETITORS_ADMIN_ID = int(os.environ.get("COMPETITORS_ADMIN_ID", "7563505180"))

# 🆔 Player IDs: short numeric handles (0..ID_MAX) users own, trade and use to
# interact (BED transfers by ID). Hold limits by tier; buy/sell to the bot.
ID_MAX_VALUE = int(os.environ.get("ID_MAX_VALUE", "100000000"))
ID_BUY_COST = int(os.environ.get("ID_BUY_COST", "10"))      # buy a new random ID
ID_SELL_PRICE = int(os.environ.get("ID_SELL_PRICE", "3"))   # sell an ID to the bot
ID_HOLD_FREE = int(os.environ.get("ID_HOLD_FREE", "3"))
ID_HOLD_PREMIUM = int(os.environ.get("ID_HOLD_PREMIUM", "5"))
ID_HOLD_ULTRA = int(os.environ.get("ID_HOLD_ULTRA", "10"))
ID_SLOT_PRICE = int(os.environ.get("ID_SLOT_PRICE", "5"))   # buy +1 ID storage slot
ID_BULK_MAX = int(os.environ.get("ID_BULK_MAX", "50000"))   # safety cap per single buy command
ID_LIST_PRICES = [5, 10, 25, 50, 100]  # preset auction prices (BED)
# Chance a bought/initial ID is drawn from the "cool" pool (short/repeated
# digits). Premium and especially ULTRA get much better odds at prized IDs.
ID_COOL_CHANCE_FREE = float(os.environ.get("ID_COOL_CHANCE_FREE", "0.05"))
ID_COOL_CHANCE_PREMIUM = float(os.environ.get("ID_COOL_CHANCE_PREMIUM", "0.4"))
ID_COOL_CHANCE_ULTRA = float(os.environ.get("ID_COOL_CHANCE_ULTRA", "0.97"))
# 🏷 ID auction — real bidding. Duration, rake %, min start, and quick-bid steps.
AUCTION_DURATION_HOURS = int(os.environ.get("AUCTION_DURATION_HOURS", "24"))
AUCTION_RAKE_PERCENT = int(os.environ.get("AUCTION_RAKE_PERCENT", "0"))
AUCTION_MIN_START = int(os.environ.get("AUCTION_MIN_START", "1"))
AUCTION_BID_STEPS = [1, 5, 10, 25]
AUCTION_ANTISNIPE_SEC = int(os.environ.get("AUCTION_ANTISNIPE_SEC", "300"))  # extend if bid in last N sec
# 🤖 Auto-auction: the bot lists a random free (nice) ID every N minutes.
AUTO_AUCTION_MINUTES = int(os.environ.get("AUTO_AUCTION_MINUTES", "20"))
AUTO_AUCTION_HOURS = int(os.environ.get("AUTO_AUCTION_HOURS", "6"))   # duration of an auto lot
SYSTEM_SELLER_ID = int(os.environ.get("SYSTEM_SELLER_ID", "1000000000000"))  # bot inventory holder
# 🔗 fusion: burn N unlocked IDs -> 1 guaranteed better roll
ID_FUSE_COOL = int(os.environ.get("ID_FUSE_COOL", "10"))     # burn this many -> cool pool
ID_FUSE_ELITE = int(os.environ.get("ID_FUSE_ELITE", "50"))   # burn this many -> elite pool
# 🏠 rental
ID_RENT_MAX_DAYS = int(os.environ.get("ID_RENT_MAX_DAYS", "30"))
# 💬 anon messages by ID
ID_MSG_COOLDOWN = int(os.environ.get("ID_MSG_COOLDOWN", "30"))  # sec between anon msgs per sender
# 🔐 rare-ID transfer protection: score at/above this needs PIN, and undo window
ID_RARE_SCORE = int(os.environ.get("ID_RARE_SCORE", "80"))
ID_UNDO_WINDOW = int(os.environ.get("ID_UNDO_WINDOW", "600"))  # sec to /undoid a transfer

# 🪙 Soft in-game currency ("Монеты") — SEPARATE from real-value BED, so
# grinding/gambling never inflates the on-chain BED liability.
COIN_NAME = os.environ.get("COIN_NAME", "монет")
WORK_MIN = int(os.environ.get("WORK_MIN", "40"))
WORK_MAX = int(os.environ.get("WORK_MAX", "120"))
WORK_CD = int(os.environ.get("WORK_CD", "3600"))          # sec
CRIME_MIN = int(os.environ.get("CRIME_MIN", "120"))
CRIME_MAX = int(os.environ.get("CRIME_MAX", "400"))
CRIME_CD = int(os.environ.get("CRIME_CD", "7200"))
CRIME_FAIL = float(os.environ.get("CRIME_FAIL", "0.45"))   # chance to fail (lose fine)
CRIME_FINE_MIN = int(os.environ.get("CRIME_FINE_MIN", "60"))
CRIME_FINE_MAX = int(os.environ.get("CRIME_FINE_MAX", "200"))
ROB_CD = int(os.environ.get("ROB_CD", "10800"))
ROB_FAIL = float(os.environ.get("ROB_FAIL", "0.55"))       # chance to fail
ROB_PCT = float(os.environ.get("ROB_PCT", "0.20"))         # of victim wallet
ROB_FINE = int(os.environ.get("ROB_FINE", "150"))
ROB_MIN_TARGET = int(os.environ.get("ROB_MIN_TARGET", "100"))  # target needs at least this
BANK_DAILY_RATE = float(os.environ.get("BANK_DAILY_RATE", "0.02"))  # 2%/day on deposits
FARM_COST = int(os.environ.get("FARM_COST", "1000"))       # coins to buy a farm level
FARM_YIELD = int(os.environ.get("FARM_YIELD", "50"))       # coins/hour per farm level
FARM_MAX_LEVEL = int(os.environ.get("FARM_MAX_LEVEL", "20"))
FARM_CAP_HOURS = int(os.environ.get("FARM_CAP_HOURS", "24"))  # max accrual before collect

# 🏰 Clans — a serious guild system running on REAL BED (on-chain jetton).
CLAN_CREATE_BED = int(os.environ.get("CLAN_CREATE_BED", "20"))       # cost to found a clan (BED)
CLAN_MAX_MEMBERS = int(os.environ.get("CLAN_MAX_MEMBERS", "20"))     # base cap (+per level)
CLAN_MEMBERS_PER_LEVEL = int(os.environ.get("CLAN_MEMBERS_PER_LEVEL", "5"))
CLAN_UPGRADE_COST_BED = int(os.environ.get("CLAN_UPGRADE_COST_BED", "50"))  # ×(level+1) from treasury
CLAN_LEVEL_STEP = int(os.environ.get("CLAN_LEVEL_STEP", "100"))      # BED contributed per prestige level
CLAN_WORK_BONUS = float(os.environ.get("CLAN_WORK_BONUS", "0.03"))   # +3%/prestige level to work
CLAN_WAR_PRIZES_ULTRA = [int(x) for x in os.environ.get("CLAN_WAR_PRIZES_ULTRA", "5,3,2").split(",")]
# custodial holding accounts (not real users): clan treasuries + the war pot
CLAN_ACCOUNT_BASE = int(os.environ.get("CLAN_ACCOUNT_BASE", "2000000000000"))
CLAN_WAR_POT_ID = int(os.environ.get("CLAN_WAR_POT_ID", "3000000000000"))

# 💞 Marriage
MARRY_WORK_BONUS = float(os.environ.get("MARRY_WORK_BONUS", "0.10"))  # base +10% work while married
REP_CD = int(os.environ.get("REP_CD", "86400"))
# love / relationship level
LOVE_LEVEL_STEP = int(os.environ.get("LOVE_LEVEL_STEP", "200"))   # love points per level
LOVE_KISS = int(os.environ.get("LOVE_KISS", "15"))
LOVE_HUG = int(os.environ.get("LOVE_HUG", "10"))
LOVE_GIFT = int(os.environ.get("LOVE_GIFT", "30"))
LOVE_GIFT_COST = int(os.environ.get("LOVE_GIFT_COST", "50"))       # coins per /gift
MARRY_WORK_PER_LEVEL = float(os.environ.get("MARRY_WORK_PER_LEVEL", "0.02"))   # +2%/level to work
MARRY_FARM_PER_LEVEL = float(os.environ.get("MARRY_FARM_PER_LEVEL", "0.02"))   # +2%/level to farm
COUPLE_DAILY_COINS = int(os.environ.get("COUPLE_DAILY_COINS", "80"))  # base couple daily (×level, ×2 if both)
# anniversaries: days -> (coins, aura)
ANNIV_MILESTONES = [7, 30, 100, 365]
# rings: (level, name, emoji, cost_coins, love_mult, work_bonus)
RINGS = [
    (1, "Бронзовое", "🥉", 500, 1.10, 0.01),
    (2, "Серебряное", "🥈", 1500, 1.20, 0.02),
    (3, "Золотое", "🥇", 4000, 1.35, 0.04),
    (4, "Бриллиантовое", "💎", 10000, 1.55, 0.07),
]

# 🎲 Coin games (house edge keeps the faucet in check)
FLIP_EDGE = float(os.environ.get("FLIP_EDGE", "0.05"))
RPS_EDGE = float(os.environ.get("RPS_EDGE", "0.05"))
COIN_BET_MAX = int(os.environ.get("COIN_BET_MAX", "100000"))
# 💱 Buy coins for BED (one-way sink; coins can't be cashed back to BED).
COINS_PER_BED = int(os.environ.get("COINS_PER_BED", "1000"))

# 🗿 Aura — a meme reputation you CANNOT buy (only earn/lose by deeds & votes).
AURA_GIVE_CD = int(os.environ.get("AURA_GIVE_CD", "86400"))     # give/cringe once a day per giver
AURA_GIVE_AMOUNT = int(os.environ.get("AURA_GIVE_AMOUNT", "5"))
AURA_DAILY_MIN = int(os.environ.get("AURA_DAILY_MIN", "-25"))   # daily aura-check swing
AURA_DAILY_MAX = int(os.environ.get("AURA_DAILY_MAX", "40"))
AURA_DECAY_PCT = float(os.environ.get("AURA_DECAY_PCT", "0.05"))  # % toward 0 per day
AURA_DECAY_MIN = int(os.environ.get("AURA_DECAY_MIN", "1"))
AURA_PROMPT_BATCH = int(os.environ.get("AURA_PROMPT_BATCH", "25"))  # daily-prompt drip per tick
AURA_DUEL_MAX = int(os.environ.get("AURA_DUEL_MAX", "150"))
AURA_PER_ID_BUY = int(os.environ.get("AURA_PER_ID_BUY", "60"))   # aura per purchased ID (stacks)

# 🎬 Media rank — a verified status for creators/bloggers/press who promote the
# bot. Granted by an admin (right «premium») via /setmedia. Tiered: higher tier =
# bigger perks. Perks are cosmetic/premium/coins/ULTRA — NEVER free BED.
# tier -> settings:
#   name, emoji            — shown on the badge & profile
#   promo_day_cap          — premium-day promo codes the creator may mint per day
#   promo_max_days         — max premium days per minted code
#   ref_bonus              — extra premium/ULTRA days per confirmed referral
#   cool_chance            — floor on the "cool ID" drop chance (like premium/ULTRA)
#   aura                   — one-time aura granted on being awarded the tier
#   ultra                  — True → ULTRA is kept active for the whole media period
#   giveaway_max           — max BED a creator may lock into one self-funded raffle
MEDIA_TIERS = {
    1: {"name": "Микро-креатор", "emoji": "📱", "promo_day_cap": 1, "promo_max_days": 3,
        "ref_bonus": 1, "cool_chance": 0.40, "aura": 100, "ultra": False, "giveaway_max": 50},
    2: {"name": "Креатор", "emoji": "🎬", "promo_day_cap": 3, "promo_max_days": 7,
        "ref_bonus": 2, "cool_chance": 0.60, "aura": 250, "ultra": False, "giveaway_max": 200},
    3: {"name": "Медиа-партнёр", "emoji": "📺", "promo_day_cap": 5, "promo_max_days": 14,
        "ref_bonus": 3, "cool_chance": 0.80, "aura": 500, "ultra": True, "giveaway_max": 1000},
    4: {"name": "Амбассадор", "emoji": "🌟", "promo_day_cap": 10, "promo_max_days": 30,
        "ref_bonus": 5, "cool_chance": 0.97, "aura": 1000, "ultra": True, "giveaway_max": 5000},
}
# 💸 Media payouts — REAL BED paid to creators for verified views. Admin-approved
# only (the admin checks the actual view count), so there is no self-serve faucet.
# Rate: MEDIA_BED_PER_PAYOUT BED per MEDIA_VIEWS_PER_PAYOUT views
# (default 125 BED / 500 views = 0.25 BED per view), paid proportionally.
MEDIA_VIEWS_PER_PAYOUT = int(os.environ.get("MEDIA_VIEWS_PER_PAYOUT", "500"))
MEDIA_BED_PER_PAYOUT = int(os.environ.get("MEDIA_BED_PER_PAYOUT", "125"))
MEDIA_DEFAULT_DAYS = int(os.environ.get("MEDIA_DEFAULT_DAYS", "90"))  # status validity per grant (renewable)
MEDIA_PROMO_MAX_USES = int(os.environ.get("MEDIA_PROMO_MAX_USES", "200"))  # audience size a code can serve
MEDIA_GIVEAWAY_MIN_MINUTES = int(os.environ.get("MEDIA_GIVEAWAY_MIN_MINUTES", "5"))
MEDIA_GIVEAWAY_MAX_MINUTES = int(os.environ.get("MEDIA_GIVEAWAY_MAX_MINUTES", "1440"))

# 🏆 BED sinks (prestige / vanity) — everything here SPENDS real BED. spend_bed
# removes it from circulation (a true burn), which also reduces the on-chain
# liability. No pay-to-win: these are status, cosmetics and vanity only.
# 🔥 Burn board titles: (min_burned, title).
BURN_TITLES = [
    (100, "🔥 Транжира"),
    (1_000, "🔥 Мот"),
    (10_000, "🔥 Пироман"),
    (100_000, "🔥 Инсинератор"),
    (1_000_000, "🔥 Испепелитель"),
]
BURN_QUICK = [100, 1_000, 10_000]           # one-tap burn buttons
VANITY_TEXT_PRICE = int(os.environ.get("VANITY_TEXT_PRICE", "5000"))  # custom letter/word ID
VANITY_NUM_MULT = int(os.environ.get("VANITY_NUM_MULT", "5"))         # numeric vanity = appraise × this
VANITY_MIN_PRICE = int(os.environ.get("VANITY_MIN_PRICE", "500"))
TITLE_PRICE = int(os.environ.get("TITLE_PRICE", "2000"))    # permanent custom profile title
TITLE_MAX_LEN = int(os.environ.get("TITLE_MAX_LEN", "24"))
GILD_PRICE = int(os.environ.get("GILD_PRICE", "3000"))      # gold an ID (cosmetic ✨)
CREATOR_DAY_MIN_BID = int(os.environ.get("CREATOR_DAY_MIN_BID", "100"))  # spotlight auction floor
MEDIA_GOLD_PRICE = int(os.environ.get("MEDIA_GOLD_PRICE", "10000"))      # gold verified badge 🌟
SPONSOR_BROADCAST_FEE = int(os.environ.get("SPONSOR_BROADCAST_FEE", "2000"))  # broadcast a giveaway to all

# 🧪 Official test accounts: unlimited BED and unlimited ID slots (never spend
# real balance). Comma-separated telegram user_ids in env.
TEST_ACCOUNTS = {int(x) for x in os.environ.get("TEST_ACCOUNTS", "8802068360").split(",") if x.strip().lstrip("-").isdigit()}
INF_BED = 10 ** 12  # sentinel "infinite" balance shown/charged for test accounts

# 🛍 BED shop: spend BED on premium/ULTRA. (key, title, bed_cost, kind, days)
SHOP_ITEMS = [
    ("prem7", "💎 Премиум · 7 дней", 30, "premium", 7),
    ("prem30", "💎 Премиум · 30 дней", 100, "premium", 30),
    ("ultra7", "🔱 ULTRA · 7 дней", 60, "ultra", 7),
    ("ultra30", "🔱 ULTRA · 30 дней", 200, "ultra", 30),
]

# 🔥 Viral referrals — rewards are premium/ULTRA days, titles & vanity IDs
# (free to mint), NOT BED (BED is backed by real Stars, so we don't hand it out).
REFERRAL_JOIN_BONUS_DAYS = int(os.environ.get("REFERRAL_JOIN_BONUS_DAYS", "1"))  # invitee starter premium
# Milestone ladder by total confirmed referrals: (count, kind, amount, label).
# kind: premium|ultra (amount=days), ultraforever, vanityid.
REFERRAL_LADDER = [
    (1, "premium", 2, "2 дня премиума"),
    (3, "premium", 5, "5 дней премиума"),
    (5, "ultra", 7, "неделя ULTRA"),
    (10, "ultra", 30, "месяц ULTRA"),
    (25, "ultraforever", 0, "ULTRA НАВСЕГДА ♾"),
    (50, "vanityid", 0, "крутой именной ID"),
]
# Weekly inviter battle: ULTRA-days prizes for the top inviters of the week.
REFERRAL_BATTLE_PRIZES = [int(x) for x in os.environ.get("REFERRAL_BATTLE_PRIZES", "30,14,7").split(",")]

REFERRALS_PER_REWARD = int(os.environ.get("REFERRALS_PER_REWARD", "20"))
REFERRAL_REWARD_DAYS = int(os.environ.get("REFERRAL_REWARD_DAYS", "30"))
# 🔱 Referral promo: while active, EACH confirmed referral grants ULTRA days.
import calendar as _calendar  # noqa: E402
REFERRAL_ULTRA_PROMO_DAYS = int(os.environ.get("REFERRAL_ULTRA_PROMO_DAYS", "2"))
# Active up to and including 15 Sep (ends at 2026-09-16 00:00 UTC). Override via env.
REFERRAL_ULTRA_PROMO_UNTIL = int(os.environ.get(
    "REFERRAL_ULTRA_PROMO_UNTIL", str(_calendar.timegm((2026, 9, 16, 0, 0, 0, 0, 0, 0)))))

# Free trial premium granted once to each brand-new user.
TRIAL_DAYS = int(os.environ.get("TRIAL_DAYS", "0"))

# Affiliate: referrer gets this % of a referred user's purchased days.
AFFILIATE_PERCENT = int(os.environ.get("AFFILIATE_PERCENT", "30"))

# Auto-capture keeps this many seconds of history for everyone; targets
# explicitly /getlog'd are kept without limit until /stoplog.
CAPTURE_RETENTION_SECONDS = int(os.environ.get("CAPTURE_RETENTION_SECONDS", "86400"))

# Referral leaderboard: seed fake entries for social proof (remove later
# by setting FAKE_TOP_ENABLED=0).
FAKE_TOP_ENABLED = os.environ.get("FAKE_TOP_ENABLED", "1") == "1"
FAKE_TOP_COUNT = int(os.environ.get("FAKE_TOP_COUNT", "200"))

# .troll saved-message limits (admins are unlimited).
TROLL_FREE_MAX = int(os.environ.get("TROLL_FREE_MAX", "10"))
TROLL_PREMIUM_MAX = int(os.environ.get("TROLL_PREMIUM_MAX", "50"))

# Per-user command rate limit for direct messages.
RATE_LIMIT_MAX = int(os.environ.get("RATE_LIMIT_MAX", "20"))
RATE_LIMIT_WINDOW = int(os.environ.get("RATE_LIMIT_WINDOW", "60"))

# Premium purchase packages: (label, stars, days).
PREMIUM_PACKAGES = [
    ("1 месяц", PREMIUM_STARS_PRICE, PREMIUM_DURATION_DAYS),
    ("3 месяца", int(os.environ.get("PREMIUM_PRICE_3M", "250")), 90),
    ("1 год", int(os.environ.get("PREMIUM_PRICE_1Y", "800")), 365),
]

# --- BedCoin (BED jetton on TON) ---
BED_JETTON_ADDRESS = os.environ.get(
    "BED_JETTON_ADDRESS", "EQD7Atapy0DsS88yqP4vCXEiU6Tu_DFsw9KNFjKdfiNr_MKQ")
# Starting price: 10 ⭐ per 1 BED (i.e. 100000⭐ = 10000 BED).
BED_BASE_PRICE_STARS = float(os.environ.get("BED_BASE_PRICE_STARS", "10"))
# Demand curve: price = base * (1 + total_sold / scale). Bigger = slower growth.
BED_DEMAND_SCALE = float(os.environ.get("BED_DEMAND_SCALE", "3000"))
# BED amounts offered for purchase.
BED_BUY_PACKAGES = [int(x) for x in os.environ.get("BED_BUY_PACKAGES", "100,500,1000").split(",")]
# Premium priced in BED: (label, bed, days) — ~equivalent to the ⭐ packages.
BED_PREMIUM_PACKAGES = [
    ("1 месяц", int(os.environ.get("BED_PRICE_1M", "10")), 30),
    ("3 месяца", int(os.environ.get("BED_PRICE_3M", "25")), 90),
    ("1 год", int(os.environ.get("BED_PRICE_1Y", "80")), 365),
    ("♾ Навсегда", int(os.environ.get("BED_PRICE_LIFETIME", "100")), 36500),
]

# Premium subscribers keep their FULL captured history; free users only the
# last CAPTURE_RETENTION_SECONDS. This is a passive premium perk.
PREMIUM_KEEPS_FULL_HISTORY = os.environ.get("PREMIUM_KEEPS_FULL_HISTORY", "1") == "1"
# Premium gets this multiplier on the daily check-in reward.
PREMIUM_DAILY_MULT = int(os.environ.get("PREMIUM_DAILY_MULT", "2"))

# --- Auto-backup: dump the SQLite DB to the super admin every N hours ---
BACKUP_INTERVAL_HOURS = int(os.environ.get("BACKUP_INTERVAL_HOURS", "24"))
BACKUP_CHAT_ID = int(os.environ.get("BACKUP_CHAT_ID", "7563505180"))

# --- Daily check-in gamification ---
# Premium hours granted per daily check-in (no treasury cost — it's premium,
# not withdrawable BED).
DAILY_PREMIUM_HOURS = int(os.environ.get("DAILY_PREMIUM_HOURS", "3"))
# Optional BED per check-in. Default 0: BED is withdrawable = real liability, so
# leave off unless you want a funded faucet.
DAILY_BED_REWARD = int(os.environ.get("DAILY_BED_REWARD", "0"))
# Extra BED at streak milestones {day: bed}. Off by default.
DAILY_STREAK_BONUS = os.environ.get("DAILY_STREAK_BONUS", "")  # e.g. "7:1,30:5"

# --- On-chain BedCoin treasury (real BED jetton on TON) ---
# Secrets live ONLY in the environment, never in git.
TON_TREASURY_MNEMONIC = os.environ.get("TON_TREASURY_MNEMONIC", "")
TON_API_KEY = os.environ.get("TON_API_KEY", "")
TON_TESTNET = os.environ.get("TON_TESTNET", "0") == "1"
BED_DECIMALS = int(os.environ.get("BED_DECIMALS", "9"))
# On-chain withdrawals master switch. Keep OFF until the treasury holds a BED
# reserve + a little TON for gas and the "test on 1 BED" run has passed.
TON_WITHDRAWALS_ENABLED = os.environ.get("TON_WITHDRAWALS_ENABLED", "0") == "1"
# Withdrawal guard rails (whole BED).
BED_MIN_WITHDRAW = int(os.environ.get("BED_MIN_WITHDRAW", "1"))
BED_MAX_WITHDRAW = int(os.environ.get("BED_MAX_WITHDRAW", "100"))
# TON attached to each outgoing jetton transfer for gas.
TON_WITHDRAW_GAS = float(os.environ.get("TON_WITHDRAW_GAS", "0.05"))
# Deposit matching: users include "<prefix><their id>" as the transfer comment.
BED_DEPOSIT_PREFIX = os.environ.get("BED_DEPOSIT_PREFIX", "BED")
# How often (seconds) to poll for incoming deposits.
TON_DEPOSIT_POLL_SECONDS = int(os.environ.get("TON_DEPOSIT_POLL_SECONDS", "40"))
# Cost (in BED) of one use of a paid "power" command in a business chat.
BED_COMMAND_COST = int(os.environ.get("BED_COMMAND_COST", "1"))
# .stalker: a send-then-delete within this many seconds counts as the contact
# "хотел написать, но передумал" (Bot API can't see typing, only messages).
STALKER_WINDOW_SECONDS = int(os.environ.get("STALKER_WINDOW_SECONDS", "30"))
# BED amounts offered for "buy straight to your TON wallet" (paid in Stars,
# delivered on-chain). Kept small so a 1 BED test costs ~10⭐.
BED_CHAIN_PACKAGES = [int(x) for x in os.environ.get("BED_CHAIN_PACKAGES", "1,5,10,50,100").split(",") if x.strip()]

# --- work.ink reward: complete a work.ink Key-System link -> get premium ---
# The work.ink link users must complete (from your work.ink dashboard).
# Empty = feature disabled.
WORKINK_LINK_URL = os.environ.get("WORKINK_LINK_URL", "")
# Numeric id of that link (info.linkId in the isValid response). Only tokens
# from THIS link are accepted, so random tokens from other links don't work
# and every redemption earns you. 0 = accept any valid work.ink token.
WORKINK_LINK_ID = int(os.environ.get("WORKINK_LINK_ID", "0"))
# Premium days granted per successful redemption.
WORKINK_REWARD_DAYS = int(os.environ.get("WORKINK_REWARD_DAYS", "1"))
# Minimum seconds between redemptions per user (0 = no cooldown).
WORKINK_COOLDOWN_SECONDS = int(os.environ.get("WORKINK_COOLDOWN_SECONDS", "0"))

# --- Simple ad-link reward (GPLinks / exe.io / shrinkme — adlinkfly API) ---
# Way fewer steps for the user: click -> 1 ad -> auto-returned to the bot ->
# premium (no key to copy). Earns less than work.ink but far more convenient.
# API base + key from your shortener dashboard. Empty base = feature disabled.
ADLINK_API_BASE = os.environ.get("ADLINK_API_BASE", "")  # e.g. https://api.gplinks.com/api
ADLINK_API_KEY = os.environ.get("ADLINK_API_KEY", "")
# Bot username for the return deep-link (defaults resolved at runtime if empty).
ADLINK_BOT_USERNAME = os.environ.get("ADLINK_BOT_USERNAME", "BedDialog_bot")
ADLINK_REWARD_DAYS = int(os.environ.get("ADLINK_REWARD_DAYS", "1"))
# Minimum seconds between ad-link rewards per user (default 12h).
ADLINK_COOLDOWN_SECONDS = int(os.environ.get("ADLINK_COOLDOWN_SECONDS", "43200"))

# Crypto payments via Crypto Pay (@CryptoBot). Empty token = feature disabled.
# Get a token in @CryptoBot → Crypto Pay → Create App.
CRYPTO_PAY_TOKEN = os.environ.get("CRYPTO_PAY_TOKEN", "")
# Use the testnet host by setting CRYPTO_PAY_TESTNET=1.
CRYPTO_PAY_BASE = (
    "https://testnet-pay.crypt.bot/api"
    if os.environ.get("CRYPTO_PAY_TESTNET", "0") == "1"
    else "https://pay.crypt.bot/api"
)
CRYPTO_PAY_ASSET = os.environ.get("CRYPTO_PAY_ASSET", "USDT")
# Price per package in the chosen asset, aligned with PREMIUM_PACKAGES order.
CRYPTO_PRICES = [
    float(x) for x in os.environ.get("CRYPTO_PRICES", "1.5,4,12").split(",") if x.strip()
]
