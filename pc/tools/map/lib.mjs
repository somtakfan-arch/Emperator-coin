// карта игры в Node: копия всех модулей игры, чтобы считать по ней без браузера
import fs from "fs"; import path from "path"; import url from "url"; import os from "os";
export const PC = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "../.."), WEB = path.resolve(PC, "../games/hapuga");
globalThis.fetch = async (u) => { u = String(u).split("?")[0]; const f = u.startsWith("/assets/") ? PC + u : path.join(WEB, u.replace(/^\.?\//, "")); const b = fs.readFileSync(f); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), text: async () => b.toString(), body: new Blob([b]).stream(), json: async () => JSON.parse(b) }; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "geo-")); process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
for (const f of fs.readdirSync(PC + "/game")) if (f.endsWith(".js")) fs.writeFileSync(`${tmp}/${f.slice(0, -3)}.mjs`, f === "slim.js" ? "export const slim = () => null;" : fs.readFileSync(`${PC}/game/${f}`, "utf8").replace(/"\.\/(\w+)\.js"/g, '"./$1.mjs"').replace(/from "three[^"]*"/g, `from "${PC}/vendor/three/build/three.module.js"`));
export const mod = (n) => import(url.pathToFileURL(`${tmp}/${n}.mjs`));
export const geo = await mod("geo"); export const G = await geo.loadGeo("map/"); export const T = G.T;
