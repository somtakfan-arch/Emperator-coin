// Сервер для разработки: отдаёт файлы так же, как приложение. node pc/tools/dev.mjs [порт]
import http from "node:http"; import fs from "node:fs"; import { createRequire } from "node:module";
const { find } = createRequire(import.meta.url)("../files.cjs"), port = +process.argv[2] || 8140;
http.createServer((q, r) => { const f = find(new URL(q.url, "http://x").pathname); if (!f) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": f.type, "cache-control": "no-store" }); fs.createReadStream(f.file).pipe(r); }).listen(port, () => console.log("http://localhost:" + port));
