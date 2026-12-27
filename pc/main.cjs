// Хапуга для компьютера: окно, полный экран, файлы игры, настройки запуска.
const { app, BrowserWindow, protocol, ipcMain, shell, Menu, session, dialog } = require("electron");
const path = require("node:path"), fs = require("node:fs"), { find } = require("./files.cjs"), upnp = require("./upnp.cjs");

const HOST = "hapuga://game/";
app.setName("Хапуга");
app.setPath("userData", path.join(app.getPath("appData"), "Hapuga")); // сохранения: AppData\\Roaming\\Hapuga
if (!app.requestSingleInstanceLock()) app.quit();

// ───────── настройки запуска: лежат рядом с сохранениями, игра меняет их из меню ─────────
const cfgFile = () => path.join(app.getPath("userData"), "window.json");
const cfg = { mode: "full", w: 1600, h: 900, vsync: true };
try { Object.assign(cfg, JSON.parse(fs.readFileSync(cfgFile(), "utf8"))); } catch { /* первый запуск */ }
const saveCfg = () => { try { fs.mkdirSync(path.dirname(cfgFile()), { recursive: true }); fs.writeFileSync(cfgFile(), JSON.stringify(cfg)); } catch (e) { console.warn(e); } };

// ───────── журнал: видеокарта, ошибки, кадры. Лежит рядом с сохранениями и никуда не отправляется ─────────
const logFile = () => path.join(app.getPath("userData"), "log.txt"); let logged = 0;
const log = (...a) => { if (logged++ > 600) return; try { fs.appendFileSync(logFile(), `${new Date().toISOString().slice(11, 19)} ${a.join(" ").slice(0, 1500)}\n`); } catch { /* диск занят, не беда */ } };
try { fs.mkdirSync(app.getPath("userData"), { recursive: true }); if (fs.existsSync(logFile())) fs.renameSync(logFile(), logFile().replace("log.txt", "log-old.txt")); } catch { /* ничего */ }
log(`Хапуга ${app.getVersion()}, Electron ${process.versions.electron}, ${process.platform} ${require("node:os").release()}, память ${Math.round(require("node:os").totalmem() / 2 ** 30)} ГБ, ${new Date().toISOString().slice(0, 10)}`);

app.commandLine.appendSwitch("force_high_performance_gpu"); // ноутбук с двумя видеокартами: берём мощную
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("disable-features", "WebRtcHideLocalIpsWithMdns"); // игроки в одной квартире находят друг друга напрямую
// собранные шейдеры храним на диске: по умолчанию места 6 МБ, наши не помещались и собирались при каждом запуске
app.commandLine.appendSwitch("gpu-program-cache-size-kb", "196608");
app.commandLine.appendSwitch("gpu-disk-cache-size-kb", "393216");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
if (!cfg.vsync) { app.commandLine.appendSwitch("disable-frame-rate-limit"); app.commandLine.appendSwitch("disable-gpu-vsync"); }

protocol.registerSchemesAsPrivileged([{ scheme: "hapuga", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true, codeCache: true } }]);

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: cfg.w, height: cfg.h, minWidth: 960, minHeight: 540, show: false, backgroundColor: "#0c0d10", title: "Хапуга", fullscreen: cfg.mode === "full", autoHideMenuBar: true,
    icon: path.join(__dirname, "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false },
  });
  win.once("ready-to-show", () => win.show());
  win.on("resize", () => { if (!win.isFullScreen()) { [cfg.w, cfg.h] = win.getSize(); } });
  win.on("close", saveCfg);
  for (const e of ["enter-full-screen", "leave-full-screen"]) win.on(e, () => { cfg.mode = win.isFullScreen() ? "full" : "window"; win.webContents.send("window", { mode: cfg.mode }); });
  win.webContents.on("before-input-event", (e, k) => {
    if (k.type !== "keyDown") return;
    if (k.key === "F11" || (k.key === "Enter" && k.alt)) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (k.key === "F12" && k.shift) win.webContents.toggleDevTools();
    else if ((k.key === "r" || k.key === "w" || k.key === "+" || k.key === "-" || k.key === "=" || k.key === "0") && k.control) e.preventDefault(); // чтобы не перезагрузить и не увеличить игру случайно
  });
  win.webContents.on("console-message", (e, lvl, msg) => { const l = e.level ?? lvl, m = e.message ?? msg; if (l === "error" || l === "warning" || l >= 2) log(l === "error" || l === 3 ? "ошибка:" : "заметка:", m); });
  win.webContents.on("render-process-gone", (_e, d) => {
    if (d.reason === "clean-exit") return; log("игра упала:", d.reason, d.exitCode);
    const n = dialog.showMessageBoxSync(win, { type: "error", title: "Хапуга", message: "Игра вылетела", detail: `Сохранение цело. Если повторяется, поставь графику ниже и пришли файл ${logFile()}`, buttons: ["Открыть заново", "Выйти"], defaultId: 0, cancelId: 1 }); if (n === 0) win.loadURL(HOST + "index.html"); else app.quit();
  });
  // ссылки наружу открывает обычный браузер, игра остаётся на месте
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(HOST)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.loadURL(HOST + "index.html" + (process.env.HAPUGA_QUERY || ""));
}

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle("hapuga", (req) => {
    const f = find(new URL(req.url).pathname); if (!f) return new Response("нет файла", { status: 404 });
    return new Response(require("node:stream").Readable.toWeb(fs.createReadStream(f.file)), { headers: { "content-type": f.type, "content-length": String(fs.statSync(f.file).size), "cache-control": "no-cache" } });
  });
  // из разрешений игре нужны мышь, полный экран и микрофон для рации
  session.defaultSession.setPermissionRequestHandler((wc, what, cb) => cb(wc.getURL().startsWith(HOST) && ["pointerLock", "fullscreen", "media", "keyboardLock"].includes(what)));
  ipcMain.handle("window:get", () => ({ ...cfg, version: app.getVersion() }));
  ipcMain.handle("window:set", (_e, o) => {
    if (o.mode === "full" || o.mode === "window") { cfg.mode = o.mode; win.setFullScreen(o.mode === "full"); }
    if (Number.isFinite(o.w) && Number.isFinite(o.h) && !win.isFullScreen()) { win.setSize(Math.round(o.w), Math.round(o.h)); win.center(); }
    const re = typeof o.vsync === "boolean" && o.vsync !== cfg.vsync; if (re) cfg.vsync = o.vsync;
    saveCfg(); return { ...cfg, restart: re };
  });
  // игра с друзьями: порт на роутере открываем на время сервера и закрываем за собой
  ipcMain.handle("net:open", (_e, port, ip) => upnp.openPort(Number(port) || 0, String(ip || "")).catch((e) => { log("роутер:", e.message); return null; }));
  ipcMain.on("net:close", () => upnp.closePorts()); let bye = false; app.on("will-quit", (e) => { if (bye || !upnp.count) return; bye = true; e.preventDefault(); Promise.race([upnp.closePorts(), new Promise((ok) => setTimeout(ok, 1500))]).then(() => app.quit()); });
  ipcMain.on("window:quit", () => app.quit());
  ipcMain.on("log:note", (_e, t) => log(String(t)));
  ipcMain.on("log:show", () => shell.showItemInFolder(logFile()));
  app.on("child-process-gone", (_e, d) => log("процесс", d.type, "упал:", d.reason));
  app.getGPUInfo("basic").then((i) => log("видеокарты:", JSON.stringify((i.gpuDevice || []).map((g) => [g.vendorId?.toString(16), g.deviceId?.toString(16), g.active, g.driverVersion]))), () => {});
  createWindow();
});
app.on("window-all-closed", () => app.quit());
