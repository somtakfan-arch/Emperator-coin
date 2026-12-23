// Сборка приложения для Windows. Запуск: node pc/build.mjs [папка для результата]
// Берёт готовый Electron, кладёт внутрь игру, ставит иконку и имя, складывает zip.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { createRequire } from "node:module";
const VER = "45.8.2", HERE = import.meta.dirname, ROOT = path.join(HERE, ".."), OUT = path.resolve(process.argv[2] || path.join(HERE, "dist")), CACHE = path.join(OUT, "cache"), APP = path.join(OUT, "Hapuga");
const pkg = JSON.parse(fs.readFileSync(path.join(HERE, "package.json"), "utf8"));
fs.mkdirSync(CACHE, { recursive: true });

const zip = process.env.ELECTRON_WIN_ZIP || path.join(CACHE, `electron-${VER}-win32-x64.zip`);
if (!fs.existsSync(zip)) { console.log("качаю Electron"); execFileSync("curl", ["-fL", "-o", zip, `https://github.com/electron/electron/releases/download/v${VER}/electron-v${VER}-win32-x64.zip`], { stdio: "inherit" }); }
if (fs.existsSync(APP)) fs.rmSync(APP, { recursive: true });
fs.mkdirSync(APP); execFileSync("unzip", ["-q", zip, "-d", APP]);
fs.rmSync(path.join(APP, "resources", "default_app.asar"));
// лишние языки интерфейса Chromium игре не нужны
for (const f of fs.readdirSync(path.join(APP, "locales"))) if (!/^(ru|en-US)\.pak$/.test(f)) fs.rmSync(path.join(APP, "locales", f));

const app = path.join(APP, "resources", "app"), copy = (from, to, skip) => fs.cpSync(from, path.join(app, to), { recursive: true, filter: (f) => !skip?.test(f) });
fs.mkdirSync(app, { recursive: true });
for (const f of ["package.json", "main.cjs", "preload.cjs", "files.cjs", "icon.png", "LICENSES.md"]) if (fs.existsSync(path.join(HERE, f))) fs.copyFileSync(path.join(HERE, f), path.join(app, f));
copy(path.join(HERE, "vendor"), "vendor"); copy(path.join(HERE, "assets"), "assets");
// карта Москвы и старые текстуры общие с версией для телефона, свои файлы поверх
for (const d of ["map", "tex"]) copy(path.join(ROOT, "games", "hapuga", d), "game/" + d);
copy(path.join(HERE, "game"), "game");

// имя, версия и иконка в .exe
const exe = path.join(APP, "Hapuga.exe"); fs.renameSync(path.join(APP, "electron.exe"), exe);
const require = createRequire(path.join(process.env.NODE_TOOLS || HERE, "x.js")), R = require("resedit");
const pe = R.NtExecutable.from(fs.readFileSync(exe)), res = R.NtExecutableResource.from(pe), ico = R.Data.IconFile.from(fs.readFileSync(path.join(HERE, "icon.ico")));
for (const g of R.Resource.IconGroupEntry.fromEntries(res.entries)) R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map((i) => i.data));
const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0], v = pkg.version.split(".").map(Number); vi.setFileVersion(v[0], v[1], v[2], 0, 1033); vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
vi.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: "Хапуга", FileDescription: "Хапуга", CompanyName: "Emperator", InternalName: "Hapuga", OriginalFilename: "Hapuga.exe", LegalCopyright: "" }); vi.outputToResourceEntries(res.entries);
res.outputResource(pe); fs.writeFileSync(exe, Buffer.from(pe.generate()));

const out = path.join(OUT, `Hapuga-${pkg.version}-win64.zip`); if (fs.existsSync(out)) fs.rmSync(out);
execFileSync("zip", ["-q", "-r", "-9", out, "Hapuga"], { cwd: OUT });
console.log("готово:", out, Math.round(fs.statSync(out).size / 1e6), "МБ");
