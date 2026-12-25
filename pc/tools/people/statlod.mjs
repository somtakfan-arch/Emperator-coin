// Упрощённые копии бронзовых фигур прямо в файл: раньше игра считала их сама, по 15 мс на фигуру, и на ходу дёргалась.
// Запуск после statues.py: node statlod.mjs ../../assets/statues.bin
// К записи фигуры добавляются [начало, треугольников] для средней и дальней копии; точки у всех копий общие.
import { readFileSync, writeFileSync } from "node:fs";
import { MeshoptSimplifier as S } from "../../vendor/meshoptimizer/meshopt_simplifier.js";
await S.ready;
const slim = readFileSync(new URL("../../game/slim.js", import.meta.url), "utf8"), body = slim.slice(slim.indexOf("export function slimIndex"), slim.indexOf("// у геометрии без списка")).replace("export ", "");
const slimIndex = new Function("S", body + "; return slimIndex;")(S); // та же функция, что в игре
const file = process.argv[2], D = readFileSync(file), n = D.readUInt32LE(0), H = JSON.parse(D.toString("utf8", 4, 4 + n)), data = [D.subarray(4 + n)]; let end = data[0].length; const o = 4 + n;
for (const [id, R] of Object.entries(H)) {
  if (R.length > 7) { console.log("копии уже есть:", id); process.exit(1); }
  const [off, nv, nt, x, y, z, k] = R, q = new Uint16Array(D.buffer.slice(D.byteOffset + o + off, D.byteOffset + o + off + nv * 6)), p = new Float32Array(nv * 3), ix = new Uint16Array(D.buffer.slice(D.byteOffset + o + off + nv * 10, D.byteOffset + o + off + nv * 10 + nt * 6));
  for (let i = 0; i < nv; i++) { p[i * 3] = x + q[i * 3] * k; p[i * 3 + 1] = y + q[i * 3 + 1] * k; p[i * 3 + 2] = z + q[i * 3 + 2] * k; }
  for (const [share, err] of [[0.3, 0.02], [0.07, 0.06]]) { const r = Uint16Array.from(slimIndex(Uint32Array.from(ix), p, nt * share, err)); R.push(end, r.length / 3); const b = Buffer.from(r.buffer); data.push(b); end += b.length; }
}
let head = Buffer.from(JSON.stringify(H), "utf8"); const pad = (4 - ((4 + head.length) % 4)) % 4; head = Buffer.concat([head, Buffer.alloc(pad, 32)]); const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
writeFileSync(file, Buffer.concat([len, head, ...data])); console.log(Object.keys(H).length, "фигур,", (4 + head.length + end), "байт,", Object.entries(H).slice(0, 4).map(([k, v]) => k + " " + [v[2], v[8], v[10]].join("/")).join(", "));
