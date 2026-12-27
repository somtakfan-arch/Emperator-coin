// Просим домашний роутер открыть порт для игры с друзьями (UPnP). Говорим только с роутером в своей сети, наружу ничего не уходит.
const dgram = require("node:dgram"), http = require("node:http"), os = require("node:os");
const SVC = /urn:schemas-upnp-org:service:WAN(?:IP|PPP)Connection:\d/, home = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip), hidden = (ip) => home(ip) || /^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|169\.254\.|127\.|0\.)/.test(ip) || !/^\d+\.\d+\.\d+\.\d+$/.test(ip);
const mine = () => Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === "IPv4" && !a.internal && home(a.address)).map((a) => a.address);
let router = null; const open = new Map();
function ask(url, body, action) { return new Promise((ok, no) => { const u = new URL(url); if (u.protocol !== "http:" || !home(u.hostname)) return no(new Error("не роутер")); const r = http.request(u, { method: body ? "POST" : "GET", timeout: 2000, headers: body ? { "content-type": 'text/xml; charset="utf-8"', soapaction: `"${action}"`, "content-length": Buffer.byteLength(body) } : {} }, (q) => { let s = ""; q.setEncoding("utf8"); q.on("data", (c) => { if ((s += c).length > 3e5) q.destroy(); }); q.on("end", () => (q.statusCode < 300 ? ok(s) : no(new Error("ответ " + q.statusCode)))); q.on("error", no); }); r.on("timeout", () => r.destroy(new Error("долго"))); r.on("error", no); r.end(body); }); }
function find() {
  return (router ||= new Promise((ok) => {
    const socks = [], seen = new Set(), end = (v) => { for (const s of socks) try { s.close(); } catch { /* уже закрыт */ } ok(v); }; const t = setTimeout(() => end(null), 2600);
    for (const ip of mine()) {
      const s = dgram.createSocket("udp4"); socks.push(s); s.on("error", () => {}); s.on("message", async (m) => { const url = /^location:\s*(\S+)/im.exec(String(m))?.[1]; if (!url || seen.has(url)) return; seen.add(url); try { const x = await ask(url), b = x.split(/<service>/i).find((q) => SVC.test(q)), c = b && /<controlURL>\s*([^<\s]+)/i.exec(b)?.[1]; if (c) { clearTimeout(t); end({ url: new URL(c, /<URLBase>\s*([^<\s]+)/i.exec(x)?.[1] || url).href, svc: SVC.exec(b)[0] }); } } catch { /* не он */ } });
      s.bind(0, ip, () => { for (const st of ["urn:schemas-upnp-org:device:InternetGatewayDevice:1", "urn:schemas-upnp-org:device:InternetGatewayDevice:2", "urn:schemas-upnp-org:service:WANIPConnection:1"]) s.send(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: ${st}\r\n\r\n`, 1900, "239.255.255.250", () => {}); });
    }
    if (!socks.length) { clearTimeout(t); ok(null); }
  }));
}
const soap = (r, name, args = "") => ask(r.url, `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${name} xmlns:u="${r.svc}">${args}</u:${name}></s:Body></s:Envelope>`, `${r.svc}#${name}`);
// { ip, port } снаружи или null
async function openPort(port, ip) {
  const r = await find(); if (!r || !port) return null; if (!Number.isInteger(port) || port < 1024 || port > 65535 || !mine().includes(ip)) return null;
  const out = /<NewExternalIPAddress>\s*([\d.]+)/i.exec(await soap(r, "GetExternalIPAddress"))?.[1] || ""; if (hidden(out)) return null; // роутер сам сидит за другим роутером
  const add = (sec) => soap(r, "AddPortMapping", `<NewRemoteHost></NewRemoteHost><NewExternalPort>${port}</NewExternalPort><NewProtocol>UDP</NewProtocol><NewInternalPort>${port}</NewInternalPort><NewInternalClient>${ip}</NewInternalClient><NewEnabled>1</NewEnabled><NewPortMappingDescription>Game</NewPortMappingDescription><NewLeaseDuration>${sec}</NewLeaseDuration>`);
  try { await add(21600); } catch { await add(0); } open.set(port, r); return { ip: out, port };
}
async function closePorts() { const L = [...open]; open.clear(); await Promise.allSettled(L.map(([p, r]) => soap(r, "DeletePortMapping", `<NewRemoteHost></NewRemoteHost><NewExternalPort>${p}</NewExternalPort><NewProtocol>UDP</NewProtocol>`))); }
module.exports = { openPort, closePorts, get count() { return open.size; } };
