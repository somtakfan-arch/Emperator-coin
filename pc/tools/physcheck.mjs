// Проверка механики без игры: разгон, торможение, повороты, занос, удары, перевороты и долгая езда по настоящей карте.
// node pc/tools/physcheck.mjs [быстро]
import { createPhysics } from "../game/physics.js";
const quick = process.argv[2] === "быстро", R2D = 180 / Math.PI, hyp = Math.hypot; let bad = 0;
const say = (ok, name, ...t) => { if (!ok) bad++; console.log((ok ? "  " : "✗ ") + name.padEnd(34), ...t); }, f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const CARS = {
  седан: { L: 4.4, W: 1.8, h: 1.46, gc: 0.2, wr: 0.34, ax: [-1.32, 1.34], top: 15, acc: 8.5 }, копейка: { L: 4.1, W: 1.62, h: 1.44, gc: 0.22, wr: 0.3, ax: [-1.35, 1.07], top: 11.5, acc: 6, rwd: true },
  гелик: { L: 4.6, W: 1.9, h: 1.98, gc: 0.38, wr: 0.4, ax: [-1.42, 1.42], top: 18, acc: 9.5 }, бугатти: { L: 4.6, W: 2.02, h: 1.2, gc: 0.12, wr: 0.39, ax: [-1.34, 1.36], top: 36, acc: 21 },
  // та же бугатти со всем тюнингом и закисью
  болид: { L: 4.6, W: 2.02, h: 1.2, gc: 0.12, wr: 0.39, ax: [-1.34, 1.36], top: 66, acc: 63, grip: 1.28, brk: 1.48 },
};
const run = (P, b, sec, f, dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) { f?.(t); P.step(dt); } };

for (const [name, o] of Object.entries(CARS)) {
  console.log(name);
  { const P = createPhysics(), b = P.car(o); b.y += 0.5; run(P, b, 3); say(Math.abs(b.y - b.ch) < 0.012 && b.up > 0.9999 && b.asleep, "упал и встал", "высота", f2(b.y - b.ch), "спит", b.asleep); }
  for (const gr of [1, 0.65]) {
    const P = createPhysics(), b = P.car(o); b.grip = gr * (o.grip || 1); b.brk = o.brk || 1; b.gas = 1; let t90 = 0; run(P, b, o.brk ? 14 : 9, (t) => { if (!t90 && b.vf > o.top * 0.9) t90 = t; }); const v = b.vf; say(v > o.top * 0.97 && v < o.top * 1.03, `разгон, сцепление ${gr}`, "потолок", f1(v), "из", o.top, "до 90% за", f1(t90), "с, увело", f2(b.x));
    b.gas = -1; const z = b.z; let ts = 0; run(P, b, 5, (t) => { if (!ts && b.vf < 0.4) ts = t, (b.gas = 0); }); say(ts > 0 && Math.abs(b.dir) < 0.05, "  торможение", "путь", f1(Math.abs(b.z - z)), "м за", f1(ts), "с");
  }
  for (const v of [4, 9, 15, o.top]) { // круг на полном руле: радиус, крен, не встал ли на бок
    const P = createPhysics(), b = P.car({ ...o, v }); let roll = 0; run(P, b, 5, () => { b.gas = b.vf < v ? 1 : b.vf / o.top; b.steer = 1; roll = Math.max(roll, Math.acos(Math.min(1, b.up)) * R2D); }); const w = Math.abs(b.wy), sp = hyp(b.vx, b.vz); say(b.up > 0.95 && w > Math.min(0.3, 14 / v), `круг на ${v} м/с`, "радиус", f1(sp / w), "скорость", f1(sp), "перегрузка", f2((sp * w) / 9.8), "крен до", f1(roll), "снос", f1(Math.atan2(b.vr, b.vf) * R2D));
  }
  { const P = createPhysics(), b = P.car({ ...o, v: 13 }); const d0 = b.dir; let far = 0; run(P, b, 1.1, () => { b.hand = true; b.steer = 1; b.gas = 0; }); const a1 = (d0 - b.dir) * R2D, s1 = Math.atan2(b.vr, b.vf) * R2D; b.hand = false; b.steer = 0; b.gas = 1; let back = 0; run(P, b, 2.5, (t) => { const s = Math.abs(Math.atan2(b.vr, b.vf)); far = Math.max(far, s); if (!back && s < 0.12) back = t; }); say(back > 0 && back < 2.2 && b.up > 0.95, "ручник и выход из заноса", "повернул", f1(a1), "снос", f1(s1), "поймал за", f2(back)); }
  { const P = createPhysics(), b = P.car({ ...o, v: Math.min(o.top, 14) }); let mx = 0; run(P, b, 6, (t) => { b.gas = 1; b.steer = Math.floor(t / 0.45) % 2 ? 1 : -1; mx = Math.max(mx, Math.acos(Math.min(1, b.up)) * R2D); }); say(b.up > 0.9, "змейка на полном руле", "крен до", f1(mx)); }
}

console.log("удары");
const wall = [[-30, -20, 30, -20, { h: 6 }]], S = CARS.седан;
for (const v of [6, 15, 27, 45, 66]) for (const fps of [60, 20]) { const P = createPhysics({ segs: () => wall }), b = P.car({ ...S, v, z: -20 + S.L / 2 + v * 0.05 }); let dv = 0, up = 0, deep = 0; run(P, b, 2, () => { for (const h of b.hits.values()) if (h.kind === "wall") dv = Math.max(dv, h.dv); up = Math.max(up, Math.acos(Math.min(1, b.up)) * R2D); deep = Math.max(deep, -20 - (b.z - S.L / 2)); }, 1 / fps); say(dv > v * 0.8 && deep < 0.35 && b.up > 0.9, `в стену на ${v}, ${fps} к/с`, "потерял", f1(dv), "клюнул на", f1(up), "зашёл на", f2(deep), "откат", f1(b.z - S.L / 2 + 20)); }
for (const a of [20, 45, 70]) { const P = createPhysics({ segs: () => wall }), b = P.car({ ...S, v: 16, dir: a / R2D, x: 0, z: -15 }); let dv = 0; run(P, b, 2.5, () => { for (const h of b.hits.values()) dv = Math.max(dv, h.dv); b.gas = 0; }); say(b.z > -20 && b.up > 0.9, `вскользь под ${a}°`, "потерял", f1(dv), "осталось", f1(hyp(b.vx, b.vz)), "развернуло на", f1((b.dir - a / R2D) * R2D)); }
{ const P = createPhysics(), a = P.car({ ...S, v: 16 }), b = P.car({ ...S, x: 0.2, z: -4, dir: Math.PI / 2 }); let hit = 0; run(P, a, 1.2, () => { for (const h of a.hits.values()) hit = Math.max(hit, h.dv); }); say(b.z < -5 && Number.isFinite(a.x), "в бок стоящей на 16", "ударивший потерял", f1(hit), "вторую сдвинуло на", f1(-4 - b.z), "развернуло", f1((b.dir - Math.PI / 2) * R2D), "крен", f1(Math.acos(b.up) * R2D)); }
{ const P = createPhysics(), a = P.car({ ...S, v: 14 }), b = P.car({ ...S, z: -9, x: 0.6, dir: Math.PI, v: 14 }); run(P, a, 3); say(Math.abs(a.z) < 40 && a.up > 0.7 && b.up > 0.7, "лоб в лоб 14 и 14", "первая", f1(a.z), "вторая", f1(b.z), "крен", f1(Math.acos(a.up) * R2D), f1(Math.acos(b.up) * R2D)); }
{ const P = createPhysics(), a = P.car({ ...CARS.гелик, v: 18 }), b = P.car({ ...CARS.копейка, z: -5.5, x: 1.1, dir: 0.4 }); run(P, a, 3); say(Number.isFinite(b.x) && b.y > 0.2, "гелик в угол копейке", "копейка уехала на", f1(hyp(b.x - 1.1, b.z + 5.5)), "вращение", f1((b.dir - 0.4) * R2D), "гелик едет", f1(hyp(a.vx, a.vz))); }
{ const P = createPhysics({ round: () => [{ x: 0.5, z: -4, r: 0.2, h: 8 }] }), b = P.car({ ...S, v: 16 }); let dv = 0; run(P, b, 2, () => { for (const h of b.hits.values()) dv = Math.max(dv, h.dv); }); say(dv > 6 && b.z > -3.8, "в дерево носом", "потерял", f1(dv), "развернуло", f1(b.dir * R2D)); }
{ const P = createPhysics(), b = P.car({ ...S, v: 12 }); P.kick(b, 0, 0, 0); b.wz = 6; b.vy = 3.4; run(P, b, 4); const lay = b.up; b.steer = 1; let tb = 0; run(P, b, 6, (t) => { if (!tb && b.up > 0.95 && b.on > 2) { tb = t; b.steer = 0; } }); say(b.y > 0.15 && b.y < 1.4, "переворот", "лёг", f2(lay), "встал рулём за", tb ? f1(tb) + " с" : "не встал"); if (b.up < 0.9) { P.right(b); run(P, b, 2); say(b.up > 0.99, "  поставили на колёса"); } }
{ const P = createPhysics(), a = P.car(S), b = P.car({ ...S, x: 0.2, z: 0.6 }); b.y += 2.2; run(P, a, 5); say(Math.abs(a.x - b.x) < 8 && b.y > 0.2 && Number.isFinite(b.y), "упал другой на крышу", "высоты", f2(a.y), f2(b.y), "спят", a.asleep, b.asleep); }
{ const P = createPhysics(), L = []; for (let i = 0; i < 12; i++) L.push(P.car({ ...S, x: (i % 4) * 2.2, z: -Math.floor(i / 4) * 5 })); const c = P.car({ ...CARS.гелик, x: 3, z: 25, v: 18 }); const t0 = performance.now(); run(P, c, 6, (t) => { c.gas = t < 2 ? 1 : 0; }); say(L.every((q) => Number.isFinite(q.x) && q.y > 0.2) && L.every((q) => q.asleep), "гелик в стоянку из 12", "все уснули", L.filter((q) => q.asleep).length, "время", f1(performance.now() - t0), "мс на 360 кадров"); }

if (!quick) {
  console.log("по городу");
  const { G, T } = await import("./map/lib.mjs"), warm = (x, z) => { const i = Math.floor(x / T), j = Math.floor(z / T); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) G.tile(i + a, j + b); }, pts = [[-2620, 1955], [0, -300], [-1500, -900], [1300, -700], [-3900, -300], [600, 1500]];
  const cross = (ax, az, bx, bz) => { for (const s of G.segsNear((ax + bx) / 2, (az + bz) / 2, 2)) { if ((s[4]?.h ?? 3) < 0.7) continue; const d1 = (s[2] - s[0]) * (az - s[1]) - (s[3] - s[1]) * (ax - s[0]), d2 = (s[2] - s[0]) * (bz - s[1]) - (s[3] - s[1]) * (bx - s[0]); if (d1 > 0 === d2 > 0) continue; const d3 = (bx - ax) * (s[1] - az) - (bz - az) * (s[0] - ax), d4 = (bx - ax) * (s[3] - az) - (bz - az) * (s[2] - ax); if (d3 > 0 !== d4 > 0) return s; } return null; };
  for (const [fps, o] of [[60, CARS.бугатти], [20, CARS.седан], [60, CARS.болид], [20, CARS.болид]]) for (const [px, pz] of pts) {
    await G.ensure(px, pz, 1200); const h = G.nearestEdge(px, pz, (e) => e.cl >= 2 && e.cl <= 6, 600); if (!h) { console.log("  нет дороги у", px, pz); continue; } const p = G.along(h.e, h.s); warm(p.x, p.z);
    const P = createPhysics({ segs: G.segsNear, wet: G.wet }), b = P.car({ ...o, x: p.x, z: p.z, dir: Math.atan2(-p.dx, -p.dz) }); b.grip = o.grip || 1; b.brk = o.brk || 1; let seed = 7 + px; const rnd = () => ((seed = (seed * 16807) % 2147483647) < 0 ? (seed += 2147483647) : seed) / 2147483647; let next = 0, through = 0, hits = 0, mx = 0, far = 0, flips = 0, ms = 0, stuck = 0, lx = b.x, lz = b.z; const sec = 60, dt = 1 / fps;
    for (let t = 0; t < sec; t += dt) {
      if (t > next) { next = t + 0.3 + rnd() * 1.4; b.steer = [0, 0, 0, 1, -1, 0.5, -0.5][Math.floor(rnd() * 7)]; b.gas = rnd() < 0.82 ? 1 : -1; b.hand = rnd() < 0.08; } if (stuck > 1.2) { b.gas = -1; b.steer = Math.sin(t); if (stuck > 3) { stuck = 0; b.gas = 1; } } if (t % 1 < dt) { warm(b.x, b.z); if (hyp(b.x - lx, b.z - lz) < 1) stuck++; else stuck = 0; lx = b.x; lz = b.z; } if (Math.floor(t * 10) % 40 === 0) await G.ensure(b.x, b.z, 700);
      const x = b.x, z = b.z, q = performance.now(); P.step(dt); ms += performance.now() - q; far += hyp(b.x - x, b.z - z); if (cross(x, z, b.x, b.z)) through++; for (const h2 of b.hits.values()) if (h2.dv > 2) { hits++; mx = Math.max(mx, h2.dv); } if (b.up < 0.3) { flips++; P.right(b); } if (!Number.isFinite(b.x)) { say(false, "координаты сломались"); break; }
    }
    say(through === 0, `${px}, ${pz}, ${fps} к/с, до ${o.top}`, "проехал", Math.round(far), "м, ударов", hits, "сильнейший", f1(mx), "сквозь стены", through, "переворотов", flips, "мс на кадр", (ms / (sec * fps)).toFixed(3));
  }
}
console.log(bad ? `НЕ ПРОШЛО: ${bad}` : "всё прошло"); process.exit(bad ? 1 : 0);
