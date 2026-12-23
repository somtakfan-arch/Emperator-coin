// Мостик между игрой и окном: режим экрана и выход. Больше ничего игре не доступно.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pc", {
  get: () => ipcRenderer.invoke("window:get"),
  set: (o) => ipcRenderer.invoke("window:set", { mode: o?.mode, w: o?.w, h: o?.h, vsync: o?.vsync }),
  quit: () => ipcRenderer.send("window:quit"),
  note: (t) => ipcRenderer.send("log:note", String(t).slice(0, 500)),
  showLog: () => ipcRenderer.send("log:show"),
  onWindow: (fn) => ipcRenderer.on("window", (_e, s) => fn(s)),
});
