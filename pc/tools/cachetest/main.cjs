// Какие собранные шейдеры Chromium кладёт на диск. electron pc/tools/cachetest, дважды подряд с одной папкой CT_DIR
const { app, BrowserWindow } = require("electron"), path = require("node:path"), fs = require("node:fs"), D = process.env.CT_DIR;
app.setPath("userData", D); for (const x of (process.env.CT_SW || "").split(" ").filter(Boolean)) { const [k, v] = x.split("="); app.commandLine.appendSwitch(k, v); }
const list = () => { const f = path.join(D, "GPUCache"); if (!fs.existsSync(f)) return "нет"; const i = fs.readFileSync(path.join(f, "index")); return `записей ${i.readInt32LE(8)}, файлы КБ: ${fs.readdirSync(f).filter((n) => n.startsWith("f_")).map((n) => Math.round(fs.statSync(path.join(f, n)).size / 1024)).join(" ")}`; };
app.whenReady().then(async () => {
  console.log("до:", list()); const w = new BrowserWindow({ width: 400, height: 300, show: true }); await w.loadFile(path.join(__dirname, "p.html")); const r = await w.webContents.executeJavaScript(`go(${JSON.stringify(process.env.CT_MODE || "all")})`);
  for (const x of r) console.log(x); await new Promise((q) => setTimeout(q, 3000)); console.log("после:", list()); app.quit();
});
