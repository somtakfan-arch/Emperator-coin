// Самый первый запуск глазами игрока: настроек ещё нет, полный экран, графика по видеокарте. Ждём, пока двор за меню оживёт.
// node pc/tools/firstrun.mjs путь-к-exe "имя видеокарты" [папка-приложения] [флаги Electron…]
import { createRequire } from "node:module"; import path from "node:path"; import fs from "node:fs"; import os from "node:os";
const { _electron } = createRequire(path.join(process.env.NODE_TOOLS || process.cwd(), "x.js"))(process.env.PLAYWRIGHT || "playwright-core");
const [exe, gpu, appDir, ...flags] = process.argv.slice(2), home = fs.mkdtempSync(path.join(os.tmpdir(), "hap-")), t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4) + " с";
const app = await _electron.launch({ executablePath: exe, args: [...flags, ...(appDir && appDir !== "-" ? [appDir] : [])], env: { ...process.env, APPDATA: home, XDG_CONFIG_HOME: home }, timeout: 90000 });
await app.context().addInitScript((n) => { const P = WebGL2RenderingContext.prototype, g = P.getParameter; P.getParameter = function (k) { return k === 0x9246 ? n : g.call(this, k); }; }, gpu); // только имя: графика выбирается по нему
const p = await app.firstWindow(), errs = []; p.on("pageerror", (e) => errs.push("исключение: " + e.message.slice(0, 300) + " " + (e.stack || "").split("\n").slice(1, 4).join(" ").slice(0, 300))); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 400)); }); await p.reload();
let last = "", live = false; for (let i = 0; i < 260 && !live; i++) {
  const s = JSON.stringify(await p.evaluate(() => { const c = window.__hapuga?.city, w = document.querySelector("#map-wait"); return [`${innerWidth}×${innerHeight} x${devicePixelRatio}`, window.__hapuga?.save.pc?.gfx, !!c?.menuOn, w.hidden, w.className, w.textContent]; }).catch((e) => e.message.slice(0, 80)));
  if (s !== last || errs.length) { console.log(T(), s, errs.length ? errs.splice(0).slice(0, 3) : ""); last = s; } live = /true,true,"map-wait"/.test(s); if (!live) await p.waitForTimeout(700);
}
console.log(T(), live ? "ok   двор ожил" : "СБОЙ двор не ожил"); const L = [home, path.join(home, "Hapuga"), path.join(process.env.APPDATA || home, "Hapuga")].map((d) => path.join(d, "log.txt")).find((f) => fs.existsSync(f)); console.log("журнал:\n" + (L ? fs.readFileSync(L, "utf8").slice(0, 5000) : "нет")); await app.close(); process.exit(live ? 0 : 1);
