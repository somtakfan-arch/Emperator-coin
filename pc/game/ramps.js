// Трамплины: форма, высота под колесом, бока. Без three.js: этим же файлом пользуются физика и поиск мест (pc/tools/ramps/find.mjs).
// Трамплин смотрит по dir, s — вдоль от низа к вылету, t — поперёк от середины вправо.
import { RAMPS } from "./ramplist.js";

const abs = Math.abs, hyp = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// форма: up длина подъёма, H высота вылета, W ширина, p изгиб (1 прямой), flat площадка, down спуск, twist перекос вылета (бочка)
export function shape(o) {
  const r = { flat: 0, down: 0, p: 1.5, twist: 0, ...o }; r.L = r.up + r.flat + r.down; r.fx = -Math.sin(r.dir); r.fz = -Math.cos(r.dir); r.rx = -r.fz; r.rz = r.fx; r.R = hyp(r.L, r.W / 2) + 1;
  r.prof = (s) => (s <= 0 ? 0 : s < r.up ? r.H * (s / r.up) ** r.p : s <= r.up + r.flat ? r.H : r.down && s < r.L ? r.H * ((r.L - s) / r.down) ** r.p : 0);
  r.h = (s, t) => { const h = r.prof(s); return r.twist ? h * (1 + r.twist * clamp(t / (r.W / 2), -1, 1)) : h; };
  r.st = (x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * r.fx + dz * r.fz, dx * r.rx + dz * r.rz]; };
  r.at = (s, t) => [r.x + r.fx * s + r.rx * t, r.z + r.fz * s + r.rz * t];
  return r;
}
// высота и нормаль трамплина r в точке; false — точка мимо
export function surf(r, x, z, out) {
  const dx = x - r.x, dz = z - r.z, s = dx * r.fx + dz * r.fz; if (s < 0 || s > r.L) return false; const t = dx * r.rx + dz * r.rz; if (abs(t) > r.W / 2) return false;
  const e = 0.06, h = r.h(s, t), a = Math.max(0, s - e), b = Math.min(r.L - 1e-4, s + e), gs = (r.h(b, t) - r.h(a, t)) / (b - a || 1), gt = r.twist ? (r.prof(s) * r.twist) / (r.W / 2) : 0, l = 1 / Math.sqrt(1 + gs * gs + gt * gt);
  out.h = h; out.nx = -(gs * r.fx + gt * r.rx) * l; out.ny = l; out.nz = -(gs * r.fz + gt * r.rz) * l; out.s = s; return true;
}
// бока и задняя стенка отрезками для пеших, камеры и удара с земли
export function sides(r) {
  const L = [], n = Math.ceil(r.L / 1.1), w = r.W / 2, own = (h) => ({ ramp: r, h, mh: 0, rh: 0, low: true, basin: true });
  for (let i = 0; i < n; i++) { const a = (i / n) * r.L, b = ((i + 1) / n) * r.L; for (const s of [-1, 1]) { const h = r.h(Math.min((a + b) / 2, r.L - 1e-3), s * w); if (h < 0.2) continue; L.push([...r.at(a, s * w), ...r.at(b, s * w), own(h)]); } }
  if (!r.down) { const k = r.twist ? 4 : 1; for (let i = 0; i < k; i++) { const a = -w + (i / k) * r.W, b = a + r.W / k; L.push([...r.at(r.L, a), ...r.at(r.L, b), own(r.h(r.L - 1e-3, (a + b) / 2))]); } }
  return L;
}
export function createRamps(G, list = RAMPS) {
  const all = list.map((o, i) => shape({ ...o, i })), grid = new Map(), C = 64, key = (i, j) => i * 65536 + j, S = {};
  for (const r of all) { const cx = r.x + r.fx * r.L / 2, cz = r.z + r.fz * r.L / 2, q = r.L / 2 + r.W + 34; for (let i = Math.floor((cx - q) / C); i <= Math.floor((cx + q) / C); i++) for (let j = Math.floor((cz - q) / C); j <= Math.floor((cz + q) / C); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(r); } if (G?.addSeg) for (const s of sides(r)) G.addSeg(...s); }
  const near = (x, z) => grid.get(key(Math.floor(x / C), Math.floor(z / C))) || null;
  // высота настила под ногами, если до неё достают
  const top = (x, z, y) => { let h = 0; for (const r of near(x, z) || []) if (surf(r, x, z, S) && S.h > h && S.h <= y + 0.5) h = S.h; return h; };
  const on = (x, z, e = 0) => (near(x, z) || []).some((r) => { const [s, t] = r.st(x, z); return s > -e && s < r.L + e && abs(t) < r.W / 2 + e; });
  return { all, near, top, on };
}
