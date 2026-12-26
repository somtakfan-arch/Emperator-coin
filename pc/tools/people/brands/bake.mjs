// Печёт листы брендов: node bake.mjs [папка] . Лист 512 × 256 на бренд и одна картинка со всеми узорами 1280 × 1280. Картинки без потерь
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const need = createRequire(import.meta.url); let pw; try { pw = need("playwright"); } catch { pw = createRequire("/opt/node22/lib/node_modules/")("playwright"); }
const PC = join(dirname(fileURLToPath(import.meta.url)), "../../.."), out = process.argv[2] || join(PC, "assets/people/brand"), T = { ".js": "text/javascript", ".html": "text/html", ".woff2": "font/woff2" };
const srv = createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") { r.setHeader("content-type", "text/html"); r.end("<!doctype html><meta charset=utf-8>"); return; } try { const b = readFileSync(join(PC, u)); r.setHeader("content-type", T[extname(u)] || "application/octet-stream"); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0, "127.0.0.1");
await new Promise((k) => srv.once("listening", k)); mkdirSync(out, { recursive: true });
const b = await pw.chromium.launch(), p = await b.newPage(); p.on("console", (m) => console.log(m.text())); p.on("pageerror", (e) => console.log("ошибка", e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/`);
const n = await p.evaluate(async () => { const A = await import("/tools/people/brands/art.js"); window.A = A; await A.ready; return A.count; }); let sum = 0;
const png = async (fn, k) => Buffer.from((await p.evaluate(`(() => { const c = A.${fn}(${k}); return c.toDataURL("image/png").split(",")[1]; })()`)), "base64");
for (let i = 0; i < n; i++) { const f = join(out, `${String(i).padStart(2, "0")}.png`), d = await png("sheet", i); writeFileSync(f, d); sum += d.length; }
writeFileSync(join(out, "tiles.png"), await png("tiles", "")); console.log("листов", n, "байт", sum); await b.close(); srv.close();
