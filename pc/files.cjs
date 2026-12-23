// Где лежат файлы игры. В готовом приложении всё рядом, при разработке карта и текстуры берутся из версии для телефона.
const path = require("node:path"), fs = require("node:fs");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".bin": "application/octet-stream", ".hdr": "application/octet-stream", ".ktx2": "image/ktx2", ".wasm": "application/wasm", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".wav": "audio/wav" };
const roots = [["/vendor/", path.join(__dirname, "vendor")], ["/assets/", path.join(__dirname, "assets")], ["/", path.join(__dirname, "game")], ["/", path.join(__dirname, "..", "games", "hapuga")]];

function find(pathname) {
  let p = decodeURIComponent(pathname); if (p.endsWith("/")) p += "index.html";
  for (const [pre, dir] of roots) {
    if (!p.startsWith(pre)) continue;
    const f = path.normalize(path.join(dir, p.slice(pre.length))); if (!f.startsWith(dir + path.sep)) return null; // наружу из папки не пускаем
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return { file: f, type: TYPES[path.extname(f).toLowerCase()] || "application/octet-stream" };
  }
  return null;
}
module.exports = { find };
