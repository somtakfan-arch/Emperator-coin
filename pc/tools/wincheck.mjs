// Проверка собранного приложения на той системе, где запущена: окно, шейдеры, город, экраны, сохранение.
// node pc/tools/wincheck.mjs путь-к-exe [папка-приложения] [флаги Electron…]
import { createRequire } from "node:module"; import path from "node:path"; import fs from "node:fs";
const { _electron } = createRequire(path.join(process.env.NODE_TOOLS || process.cwd(), "x.js"))(process.env.PLAYWRIGHT || "playwright-core");
const [exe, appDir, ...flags] = process.argv.slice(2), t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + " с"; let bad = 0;
const say = (...a) => console.log(T(), ...a.map((x) => (typeof x === "string" ? x : JSON.stringify(x)))), ok = (n, v, x = "") => { if (!v) bad++; say(v ? "ok  " : "СБОЙ", n, x); };
const DATA = process.env.APPDATA || process.env.XDG_CONFIG_HOME, dir = path.join(DATA, "Hapuga"); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "window.json"), '{"mode":"window","w":980,"h":580,"vsync":true}');
const open = async () => { const app = await _electron.launch({ executablePath: exe, args: [...flags, ...(appDir && appDir !== "-" ? [appDir] : [])], env: process.env, timeout: 90000 }), p = await app.firstWindow({ timeout: 90000 }); p.setDefaultTimeout(240000); const errs = []; p.on("pageerror", (e) => errs.push("исключение: " + e.message.slice(0, 300))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 1200)); }); p.on("response", (r) => { if (r.status() >= 400) errs.push(r.status() + " " + r.url()); }); return { app, p, errs }; };
let { app, p, errs } = await open(); await p.waitForFunction(() => !!window.__hapuga, null, { polling: 300 }); ok("окно открылось", true, p.url());
say(await p.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return [g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "нет WebGL2", navigator.userAgent.match(/Electron\/\S+/)?.[0], g && g.getParameter(g.MAX_ARRAY_TEXTURE_LAYERS), g && g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS)]; }));
const shot = async (n) => { try { const b = await p.screenshot({ type: "jpeg", quality: 55, timeout: 120000 }); fs.writeFileSync(`check-${n}.jpg`, b); if (process.env.SHOW) { console.log(`КАДР ${n} ${b.length}`); const s = b.toString("base64"); for (let i = 0; i < s.length; i += 3000) console.log("Ж" + s.slice(i, i + 3000)); console.log("КОНЕЦ"); } } catch (e) { say("скрин", n, e.message.slice(0, 100)); } };
// подождать n настоящих кадров и сказать, сколько занял самый долгий: в первый раз тут собираются шейдеры
const frames = (n) => p.evaluate((n) => new Promise((done) => { let last = performance.now(), mx = 0, t = last, k = 0; const f = () => { const q = performance.now(); mx = Math.max(mx, q - last); last = q; if (++k >= n) done([Math.round(q - t), Math.round(mx), window.__hapuga.city?._dbg?.renderer?.info?.programs?.length]); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), n);
const seen = (name) => { const L = errs.splice(0); ok(name, !L.length, L.length ? L.slice(0, 3).join(" ¦ ") : ""); };
await p.waitForTimeout(3000); say("меню, кадры [всего мс, самый долгий, программ]:", await frames(4)); seen("меню без ошибок"); await shot("menu");
await p.evaluate(() => [...document.querySelectorAll(".pcm-i")].find((b) => b.textContent === "В город").click()); await p.waitForFunction(() => window.__hapuga.city?.active && document.querySelector("#map-wait").hidden, null, { polling: 500 }); ok("в городе", true);
await p.evaluate(() => document.querySelectorAll("#dlg-opts button")[1].click()); await p.waitForTimeout(800); const coins = await p.evaluate(() => window.__hapuga.save.coins); ok("деньги взяты", coins >= 80000, String(coins));
await p.evaluate(() => { window.d = window.__hapuga.city._dbg; const S = window.__hapuga.save.pc; S.auto = false; });
for (const g of (process.env.GFX || "low,mid,high,ultra").split(",")) { await p.evaluate((g) => { window.__hapuga.save.pc.gfx = g; d.C.settings.gfx = g; d.applyGfx(); }, g); say(`графика ${g}:`, await frames(4), "и ещё", await frames(3)); seen(`графика ${g} без ошибок`); if (g !== "mid") await shot(g); }
const go = async (name, f) => { await p.evaluate(f); await p.waitForTimeout(1200); say(name + ":", await frames(4)); seen(name + " без ошибок"); await shot(name.replace(/\s/g, "-")); };
await p.evaluate(() => { window.__hapuga.save.pc.gfx = "high"; d.C.settings.gfx = "high"; d.applyGfx(); });
await go("двор ночью", () => { d.C.settings.time = "night"; const [x, z] = d.hub.W(3, 13); d.teleport(x, z); d.look.yaw = d.X.P.dir = d.hub.HUB.a + 0.25; });
await go("дождь днём", () => { d.C.settings.time = "day"; d.C.settings.weather = "rain"; });
await go("ювелирка", () => { d.C.settings.weather = "clear"; d.shops.enter({ x: 137, z: 55, kind: "shop:jewelry", name: "Золото 585" }, "gold", false); });
await go("дома", () => { d.leaveInterior(); d.enterInterior("home", 3); });
await go("примерочная", () => { d.leaveInterior(); d.openWardrobe("shop"); });
await go("тачки", () => { document.querySelector(".fitr .salon-foot .map-btn").click(); d.salon.open("cars"); });
await p.evaluate(() => d.salon.close()); await p.waitForTimeout(500); await p.evaluate(() => { window.__hapuga.save.nick = "Проверка"; }); await app.close();
({ app, p, errs } = await open()); await p.waitForFunction(() => !!window.__hapuga, null, { polling: 300 }); const c2 = await p.evaluate(() => window.__hapuga.save.coins); ok("сохранение на месте", c2 >= 80000, String(c2)); await app.close();
console.log("журнал игры:\n" + fs.readFileSync(path.join(dir, "log-old.txt"), "utf8").slice(0, 3000)); console.log(bad ? `ПЛОХО: ${bad}` : "ВСЁ ХОРОШО"); process.exit(bad ? 1 : 0);
