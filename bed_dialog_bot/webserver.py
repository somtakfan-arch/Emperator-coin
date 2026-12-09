"""Mini App web server + sync API, served from inside the bot process.

Serves the Telegram Mini App page (webapp.html) and a small JSON API that
returns the viewer's REAL data (status, BED balance, holder rank, aura) and
persists their Mini App setting toggles. The viewer is authenticated from the
signed Telegram ``initData`` (HMAC with the bot token) — no data is served
without a valid signature.

Runs on $PORT (default 8080). Best-effort: every error is swallowed so a
web-server/API problem can never take the bot down.
"""
import hashlib
import hmac
import json
import logging
import os
from urllib.parse import parse_qsl

logger = logging.getLogger(__name__)

_PAGE_PATH = os.path.join(os.path.dirname(__file__), "webapp.html")

# Mini App setting toggles: (key, default_on). Keys must match the page.
_TOGGLES = [
    ("notif", 1), ("pricealert", 0), ("onetime", 1), ("antidel", 1),
    ("online", 0), ("pin", 0), ("ultraimm", 1),
]
_TOGGLE_KEYS = {k for k, _ in _TOGGLES}


def _load_page() -> str:
    try:
        with open(_PAGE_PATH, "r", encoding="utf-8") as fh:
            return fh.read()
    except Exception:
        logger.exception("webserver: failed to read webapp.html")
        return "<!doctype html><meta charset=utf-8><h1>👑 Bed Dialog</h1>"


def _verify_init_data(init_data: str, token: str):
    """Return the Telegram user dict if initData's signature is valid, else None."""
    if not init_data or not token:
        return None
    try:
        pairs = dict(parse_qsl(init_data, strict_parsing=False))
    except Exception:
        return None
    got = pairs.pop("hash", None)
    if not got:
        return None
    dcs = "\n".join(f"{k}={pairs[k]}" for k in sorted(pairs))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    calc = hmac.new(secret, dcs.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(calc, got):
        return None
    try:
        return json.loads(pairs.get("user", "{}"))
    except Exception:
        return None


async def start_webserver(application=None) -> None:
    """Start the aiohttp server. Never raises to the caller."""
    try:
        from aiohttp import web
    except Exception as e:
        logger.error("webserver: aiohttp unavailable: %r", e)
        return

    token = application.bot.token if application else ""
    storage = application.bot_data.get("storage") if application else None

    def _uid(request):
        user = _verify_init_data(request.headers.get("X-Init-Data", ""), token)
        try:
            return int(user["id"]) if user and "id" in user else None
        except Exception:
            return None

    async def index(_request):
        return web.Response(text=_load_page(), content_type="text/html")

    async def health(_request):
        return web.Response(text="ok")

    async def api_me(request):
        uid = _uid(request)
        if uid is None or storage is None:
            return web.json_response({"ok": False, "reason": "unauthorized"}, status=401)
        try:
            from . import bedcoin
            bed = storage.get_bed(uid)
            if storage.is_ultra(uid):
                status = "🔱 ULTRA"
            elif storage.is_premium(uid):
                status = "💎 Премиум"
            else:
                status = "🆓 FREE"
            try:
                rank = bedcoin.holder_rank(bed)
            except Exception:
                rank = ""
            try:
                aura = storage.get_aura(uid)
            except Exception:
                aura = 0
            toggles = {}
            for k, d in _TOGGLES:
                v = storage.get_setting(f"app:{k}:{uid}", None)
                toggles[k] = (v == "1") if v is not None else bool(d)
            return web.json_response({
                "ok": True, "status": status, "bed": bed,
                "rank": rank, "aura": aura, "toggles": toggles})
        except Exception:
            logger.exception("webserver: api_me failed")
            return web.json_response({"ok": False}, status=500)

    async def api_set(request):
        uid = _uid(request)
        if uid is None or storage is None:
            return web.json_response({"ok": False, "reason": "unauthorized"}, status=401)
        try:
            data = await request.json()
        except Exception:
            data = {}
        key = str(data.get("key", ""))
        if key not in _TOGGLE_KEYS:
            return web.json_response({"ok": False, "reason": "bad key"}, status=400)
        on = bool(data.get("on"))
        try:
            storage.set_setting(f"app:{key}:{uid}", "1" if on else "0")
            return web.json_response({"ok": True, "key": key, "on": on})
        except Exception:
            logger.exception("webserver: api_set failed")
            return web.json_response({"ok": False}, status=500)

    try:
        app = web.Application()
        app.router.add_get("/", index)
        app.router.add_get("/app", index)
        app.router.add_get("/health", health)
        app.router.add_get("/api/me", api_me)
        app.router.add_post("/api/set", api_set)
        port = int(os.environ.get("PORT") or 8080)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, "0.0.0.0", port)
        await site.start()
        logger.info("🌐 Mini App web server listening on :%d (sync API ready)", port)
    except Exception:
        logger.exception("webserver: failed to start")
