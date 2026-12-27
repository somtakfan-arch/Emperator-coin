// Мостик между игрой и окном: режим экрана и выход. Больше ничего игре не доступно.
const { contextBridge, ipcRenderer, webFrame } = require("electron");
contextBridge.exposeInMainWorld("pc", {
  get: () => ipcRenderer.invoke("window:get"),
  set: (o) => ipcRenderer.invoke("window:set", { mode: o?.mode, w: o?.w, h: o?.h, vsync: o?.vsync }),
  zoom: (k) => { if (k) webFrame.setZoomFactor(Math.max(0.5, Math.min(3, Number(k) || 1))); return webFrame.getZoomFactor(); }, // размер интерфейса под большой экран
  openPort: (port, ip) => ipcRenderer.invoke("net:open", port, ip), closePorts: () => ipcRenderer.send("net:close"), // игра с друзьями: порт на домашнем роутере
  quit: () => ipcRenderer.send("window:quit"),
  note: (t) => ipcRenderer.send("log:note", String(t).slice(0, 500)),
  showLog: () => ipcRenderer.send("log:show"),
  onWindow: (fn) => ipcRenderer.on("window", (_e, s) => fn(s)),
});
