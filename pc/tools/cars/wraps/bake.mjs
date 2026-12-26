// Печёт плёнки для тачек в pc/game/tex/wraps: node bake.mjs [имя…]. Нужен playwright и python с Pillow (webp без потерь)
import { createServer } from "node:http"; import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const need = createRequire(import.meta.url); let pw; try { pw = need("playwright"); } catch { pw = createRequire("/opt/node22/lib/node_modules/")("playwright"); }
const PC = join(dirname(fileURLToPath(import.meta.url)), "../../.."), out = process.env.OUT || join(PC, "game/tex/wraps"), T = { ".js": "text/javascript", ".html": "text/html" }, tmp = mkdtempSync(join(tmpdir(), "wraps-")), py = process.env.PY || "python3";
const srv = createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") { r.setHeader("content-type", "text/html"); r.end("<!doctype html><meta charset=utf-8>"); return; } try { const b = readFileSync(join(PC, u)); r.setHeader("content-type", T[extname(u)] || "application/octet-stream"); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0, "127.0.0.1");
await new Promise((k) => srv.once("listening", k)); mkdirSync(out, { recursive: true });
const b = await pw.chromium.launch(), p = await b.newPage(); p.on("console", (m) => console.log(m.text())); p.on("pageerror", (e) => console.log("ошибка", e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/`);
const all = await p.evaluate(async () => { window.W = await import("/tools/cars/wraps/paint.js"); return W.NAMES; }), L = process.argv.slice(2).length ? process.argv.slice(2) : all;
// гладким переходам хватает сжатия с потерями, чётким краям нет
const SOFT = new Set(["marble", "space", "rust", "malach"]);
for (const n of L) { const d = await p.evaluate((n) => W.paint(n).toDataURL("image/png").split(",")[1], n), f = join(tmp, n + ".png"), o = join(out, n + ".webp"); writeFileSync(f, Buffer.from(d, "base64")); const r = spawnSync(py, ["-I", "-c", `import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nim.save(sys.argv[2],'WEBP',${SOFT.has(n) ? "quality=90,method=6" : "lossless=True,quality=100,method=6"})`, f, o]); if (r.status) console.log(String(r.stderr)); console.log(n, Math.round(statSync(o).size / 1024) + " КБ"); }
await b.close(); srv.close();
