// Полёты без игры: разные машины на разных трамплинах. node pc/tools/ramps/aircheck.mjs
import { createPhysics } from "../../game/physics.js"; import { shape } from "../../game/ramps.js";
const CARS = {
  седан: { L: 4.4, W: 1.8, h: 1.46, gc: 0.2, wr: 0.34, ax: [-1.32, 1.34], top: 15, acc: 8.5 }, гелик: { L: 4.6, W: 1.9, h: 1.98, gc: 0.38, wr: 0.4, ax: [-1.42, 1.42], top: 18, acc: 9.5 },
  бугатти: { L: 4.6, W: 2.02, h: 1.2, gc: 0.12, wr: 0.39, ax: [-1.34, 1.36], top: 36, acc: 21 }, болид: { L: 4.6, W: 2.02, h: 1.2, gc: 0.12, wr: 0.39, ax: [-1.34, 1.36], top: 66, acc: 63 },
  мотоцикл: { L: 2.05, W: 0.66, h: 1.15, gc: 0.22, wr: 0.32, ax: [-0.72, 0.7], mass: 290, top: 20, acc: 9, up: true } };
const R = { прямой: { up: 8, H: 1.6, p: 1.15, W: 4 }, дуга: { up: 16, H: 3.4, p: 1.6, W: 5 }, мега: { up: 30, H: 7, p: 1.5, W: 6 }, стол: { up: 9, H: 2, p: 1.5, flat: 7, down: 10, W: 5 }, бочка: { up: 14, H: 2.2, p: 1.5, W: 4.4, twist: -0.55 } };
let bad = 0;
for (const [rn, r0] of Object.entries(R)) for (const [cn, c] of Object.entries(CARS)) for (const fps of [60, 24]) {
  const r = shape({ x: 0, z: -20, dir: 0, ...r0 }), P = createPhysics({ ramps: (x, z) => (Math.abs(z + 20) < 300 ? [r] : null) }), b = P.car({ ...c, v: c.top, z: 0 }); b.upright = !!c.up; let air = null, v0 = c.top, deep = 0, dv = 0, pit = 0, tl = 0;
  for (let t = 0; t < 14; t += 1 / fps) { b.gas = b.air ? 0 : b.land || air ? 0 : 1; P.step(1 / fps); if (b.air) pit = Math.max(pit, Math.abs(Math.asin(b.R[7]) * 57.3)); if (b.land) { if (!air || b.land.t > air.t) { air = b.land; tl = t; } b.land = null; } for (const h of b.hits.values()) if (h.kind === "ground") dv = Math.max(dv, h.dv); deep = Math.min(deep, b.F.cy - b.F.ey); }
  const a = air || { t: 0, d: 0, top: 0 }, ok = Number.isFinite(b.x) && deep > (r.twist ? -0.6 : -0.35) && b.up > (r.twist ? -1.1 : 0.9) && (c.top < 14 || a.t > 0.3); if (!ok) bad++;
  if (fps === 60 || !ok) console.log(ok ? " " : "✗", rn.padEnd(8), cn.padEnd(9), fps, "полёт", a.t.toFixed(2), "с", a.d.toFixed(0).padStart(4), "м, высота", a.top.toFixed(1), "нос до", pit.toFixed(0) + "°", "бочка", ((a.roll || 0) * 57.3).toFixed(0), "удар", dv.toFixed(1), "встала", b.up.toFixed(2), "глубже земли", deep.toFixed(2));
}
console.log(bad ? "НЕ ПРОШЛО: " + bad : "полёты прошли"); process.exit(bad ? 1 : 0);
