// Ищет на карте места под трамплины: прямой разгон, свободная полоса, чистое приземление. Отдельно — прыжки через воду.
// node pc/tools/ramps/find.mjs > места.json
import { G, T } from "../map/lib.mjs"; import { createPhysics } from "../../game/physics.js"; import { shape } from "../../game/ramps.js";
const hyp = Math.hypot, t0 = Date.now(), log = (...a) => console.error(((Date.now() - t0) / 1000).toFixed(0) + "с", ...a), car = (e) => e.cl <= 9 && !e.shut, laneOff = (e) => e.lane ?? (e.oneway ? Math.min(1.8, e.w / 6) : Math.min(e.w / 4, 1.9));
const warm = (x, z) => G.tile(Math.floor(x / T), Math.floor(z / T));
const blocked = (x, z, r, low = 0.5) => { for (const s of G.segsNear(x, z, r)) { if ((s[4]?.h ?? 3) < low || (s[4]?.mh || 0) > 2.2) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (hyp(x - s[0] - dx * t, z - s[1] - dz * t) < r) return true; } return false; };
// деревья вдоль дорожки: город раскладываем по клеткам один раз
const wood = new Map(), tree = (x, z, r) => { for (const a of [-4, 4]) for (const b of [-4, 4]) { const i = Math.floor((x + a) / T), j = Math.floor((z + b) / T), k = i + "," + j; let M = wood.get(k); if (!M) { M = new Map(); wood.set(k, M); for (const q of G.tile(i, j)?.tree || []) { const c = Math.floor(q[0] / 8) + "," + Math.floor(q[1] / 8); (M.get(c) || M.set(c, []).get(c)).push(q); } } const c = Math.floor((x + a) / 8) + "," + Math.floor((z + b) / 8); for (const q of M.get(c) || []) if (hyp(q[0] - x, q[1] - z) < r + 0.7) return true; } return false; };
const clear = (x, z, r, wetOk) => { warm(x, z); return !tree(x, z, r) && !G.buildingAt(x, z, 0) && (wetOk || !G.wet(x, z)) && !blocked(x, z, r) && !G.pitAt?.(x, z, r); };
// дорожка разгона, трамплина и посадки
const line = (x, z, dx, dz, a, b, r) => { for (let s = a; s <= b; s += 2) if (!clear(x + dx * s, z + dz * s, r)) return s; return null; };
const lanes = (x, z, dx, dz, L) => { for (let s = -2; s <= L + 1; s += 2) for (const e of G.edgesNear(x + dx * s, z + dz * s, 24, car)) { const p = G.project(e, x + dx * s, z + dz * s); if (p.d < laneOff(e) + 3.3) return false; } return true; };
const out = { road: [], water: [] }, E = [...new Set(G.edges || [])]; log("улиц", E.length);
const C = [-900, -300], R = 7500; // центр, где чаще всего играют
const wide = E.filter((e) => car(e) && e.w >= 14 && e.len > 40); log("широких", wide.length);
const ring = []; for (let x = -7; x <= 5; x++) for (let z = -7; z <= 6; z++) ring.push([x * 1000, z * 1000]); for (const [x, z] of ring) await G.ensure(x, z, 700).catch(() => {}); log("карта");
for (const e of wide) for (let s = 20; s < e.len - 10; s += 28) for (const q of e.oneway ? [1] : [1, -1]) {
  const p = G.along(e, s); if (hyp(p.x - C[0], p.z - C[1]) > R) continue; const dx = p.dx * q, dz = p.dz * q, o = e.w / 2 - 2.7, x = p.x - dz * o, z = p.z + dx * o; if (!lanes(x, z, dx, dz, 24)) continue;
  const back = line(x, z, -dx, -dz, 0, 110, 1.6) ?? 110, fwd = line(x, z, dx, dz, 0, 170, 1.9) ?? 170; if (back < 60 || fwd < 90) continue; out.road.push({ x, z, dir: Math.atan2(-dx, -dz), back, fwd, w: e.w, name: G.STR[e.name] || "", score: back + fwd * 0.8 });
}
log("на дорогах", out.road.length);
// вода: берег, дальше вода 14–48 м, дальше берег
const near = E.filter((e) => e.cl <= 11), seen = new Set(); let n = 0;
for (const e of near) for (let s = 0; s < e.len; s += 12) {
  const p = G.along(e, s); if (hyp(p.x - C[0], p.z - C[1]) > R) continue; const k = Math.round(p.x / 12) + "," + Math.round(p.z / 12); if (seen.has(k)) continue; seen.add(k); let w = false; warm(p.x, p.z); for (let a = 0; a < 8 && !w; a++) { const x = p.x + Math.cos(a * 0.785) * 30, z = p.z + Math.sin(a * 0.785) * 30; warm(x, z); w = G.wet(x, z); } if (!w || G.wet(p.x, p.z)) continue; n++;
  for (let a = 0; a < 36; a++) { const dx = Math.cos(a * 0.17453), dz = Math.sin(a * 0.17453); let i = 1, o = 1; while (i < 30 && !G.wet(p.x + dx * i, p.z + dz * i)) i++; if (i >= 30) continue; o = i; while (o < i + 55 && (warm(p.x + dx * o, p.z + dz * o), G.wet(p.x + dx * o, p.z + dz * o))) o++; if (o - i < 12 || o - i > 48) continue;
    for (const end of [3, 7]) { const L = 20, x = p.x + dx * (i - end - L), z = p.z + dz * (i - end - L); const b = line(x, z, -dx, -dz, 0, 110, 1.5) ?? 110; if (b < 45) continue; if (line(x, z, dx, dz, 0, L - 1, 2.6) !== null || !lanes(x, z, dx, dz, L)) continue; const fx = p.x + dx * (o + 9), fz = p.z + dz * (o + 9), f = line(fx, fz, dx, dz, 0, 90, 2) ?? 90; if (f < 24) continue; out.water.push({ x, z, dir: Math.atan2(-dx, -dz), back: b, fwd: f, gap: o - i + end, L, score: b + f }); break; } }
}
log("у воды точек", n, "прыжков", out.water.length); console.log(JSON.stringify(out)); process.exit(0);
