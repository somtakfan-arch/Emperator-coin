"""Tiny web server that serves the Telegram Mini App page (web_app).

Runs inside the bot process on $PORT (default 8080). Best-effort: every error
is swallowed so a web-server problem can never take the bot down. The page is
the packaged ``webapp.html`` next to this module.
"""
import logging
import os

logger = logging.getLogger(__name__)

_PAGE_PATH = os.path.join(os.path.dirname(__file__), "webapp.html")


def _load_page() -> str:
    try:
        with open(_PAGE_PATH, "r", encoding="utf-8") as fh:
            return fh.read()
    except Exception:
        logger.exception("webserver: failed to read webapp.html")
        return "<!doctype html><meta charset=utf-8><h1>👑 Bed Dialog</h1>"


async def start_webserver(application=None) -> None:
    """Start the aiohttp server. Never raises to the caller."""
    try:
        from aiohttp import web
    except Exception as e:
        logger.error("webserver: aiohttp unavailable: %r", e)
        return

    html = _load_page()

    async def index(_request):
        # Re-read on each request is cheap and avoids stale content after a
        # redeploy that only changed the page.
        return web.Response(text=_load_page(), content_type="text/html")

    async def health(_request):
        return web.Response(text="ok")

    try:
        app = web.Application()
        app.router.add_get("/", index)
        app.router.add_get("/app", index)
        app.router.add_get("/health", health)
        port = int(os.environ.get("PORT") or 8080)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, "0.0.0.0", port)
        await site.start()
        logger.info("🌐 Mini App web server listening on :%d (%d bytes)", port, len(html))
    except Exception:
        logger.exception("webserver: failed to start")
