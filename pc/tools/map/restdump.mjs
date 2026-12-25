// все контуры с частями и всё, что внутри них, для rest.py
import fs from 'fs'; import { G } from './lib.mjs'; const T = G.T, [i0, i1, j0, j1] = [-27, 27, -23, 23];
for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) await G.ensure(i * T + 100, j * T + 100, 2).catch(() => {});
const all = new Set(), out = []; const rd = (r) => [...r].map((v) => Math.round(v * 100) / 100);
for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { const t = G.tile(i, j); if (!t) continue; for (const b of t.b) if (!all.has(b)) { all.add(b); out.push({ f: b.flags, k: b.kind || 0, st: b.st, h: b.h, h0: b.h0 ?? b.h, mh: b.mh || 0, rs: b.rs, rh: b.rh, fh: b.fh, mini: b.mini ? 1 : 0, icon: b.icon || '', w: [...b.wall], o: [...b.roof], c: [b.cx, b.cz], a: (b.house && G.addrOf(b)) || '', r: b.rings.map(rd) }); } }
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(out.length);
