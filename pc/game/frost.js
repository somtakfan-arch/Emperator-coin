// Мороз: пар изо рта у людей рядом, белый выхлоп за машинами, снежная пыль из-под коньков. Сами клубы рисует fall.js.
//
// createFrost(X, { fall, cars }) → { update(dt, on) }: cars — списки машин, on — на улице мороз и мы под открытым небом
export function createFrost(X, { fall, cars: lists }) {
  const P = X.P, V = new X.THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), puff = fall.puff, CALM = new Set(["dead", "down", "lie", "sleep"]);
  let pick = 0; const mouths = [], cars = [], beat = new WeakMap();
  // вдох и выдох: выдох длится треть вдоха, на бегу чаще
  function breathe(who, dt, x, y, z, dir, pace, busy) {
    let b = beat.get(who); if (!b) beat.set(who, (b = { t: Math.random() * 3, e: 0 })); b.t += dt * pace; if (b.t > 3.3) b.t -= 3.3; if (b.t > 0.75) { b.e = 0; return; }
    b.e -= dt; if (b.e > 0) return; b.e = 0.09; const s = Math.sin(dir), c = Math.cos(dir), v = busy ? 0.85 : 0.55; puff(x - s * 0.13, y, z - c * 0.13, -s * v + rnd(-0.06, 0.06), rnd(-0.10, 0.04), -c * v + rnd(-0.06, 0.06), rnd(1.1, 1.9), 0.028, rnd(0.15, 0.25), busy ? 0.40 : 0.36);
  }
  function update(dt, on) {
    if (!on) return;
    // раз в четверть секунды выбираем, у кого пар вообще видно
    if ((pick -= dt) <= 0) {
      pick = 0.25; mouths.length = cars.length = 0; for (const p of X.crowd?.people || []) { if (p.dead || p.mask || CALM.has(p.mode)) continue; const d = (p.x - P.x) ** 2 + (p.z - P.z) ** 2; if (d < 150) mouths.push([d, p]); } for (const n of X.npcs || []) { if (n.state === "down" || n.dead) continue; const d = (n.x - P.x) ** 2 + (n.z - P.z) ** 2; if (d < 150) mouths.push([d, n]); }
      mouths.sort((a, b) => a[0] - b[0]); mouths.length = Math.min(mouths.length, 14); for (const L of lists) for (const c of L) { const d = (c.x - P.x) ** 2 + (c.z - P.z) ** 2; if (d < 1600 && c.g?.visible !== false) cars.push([d, c]); } if (P.car && P.car.g) cars.push([0, P.car]); cars.sort((a, b) => a[0] - b[0]); cars.length = Math.min(cars.length, 9);
    }
    for (const [, p] of mouths) { const run = p.mode === "flee" || p.mode === "run" || p.mode === "skate", low = /^sit/.test(p.mode || "") ? 0.42 : 0; breathe(p, dt, p.x, (p.y || 0) + (p.female ? 1.50 : 1.57) * (p.h || 1) - low, p.z, p.dir || 0, run ? 2 : 1, run); }
    const h = X.hero?.(); if (h && !P.car && !X.inside() && h.head && h.root.visible) { h.head.getWorldPosition(V); breathe(h, dt, V.x, V.y - 0.005, V.z, P.dir, P.running ? 2.3 : P.moving ? 1.3 : 1, P.running); }
    // выхлоп: гуще на месте, на ходу тянется и рвётся
    for (const [, c] of cars) {
      const g = c.g; if (!g || c.off) continue; const sp = Math.abs(c === P.car ? P.cv || 0 : c.v || 0); c.puffT = (c.puffT || Math.random() * 0.2) - dt; if (c.puffT > 0) continue; c.puffT = sp > 3 ? 0.16 : 0.2;
      const L = (X.CAR_SPECS[g.userData.shape]?.L || 4.5) / 2, s = Math.sin(c.dir), q = Math.cos(c.dir), side = 0.5, back = 0.7; puff(c.x + s * L + q * side, 0.34, c.z + q * L - s * side, s * back + rnd(-0.1, 0.1), 0.18, q * back + rnd(-0.1, 0.1), rnd(1.3, 2.4), 0.07, rnd(0.5, 0.95), sp > 9 ? 0.07 : 0.20);
    }
    // коньки: пыль на резком повороте и торможении
    if (h?.skate > 0.6) { const a = Math.hypot((h.iceVx || 0) - (h.lastVx || 0), (h.iceVz || 0) - (h.lastVz || 0)) / Math.max(dt, 0.001); h.lastVx = h.iceVx; h.lastVz = h.iceVz; if (a > 3.5 && h.iceSpeed > 1.5) puff(P.x + rnd(-0.15, 0.15), 0.12, P.z + rnd(-0.15, 0.15), (h.iceVx || 0) * 0.5, 0.35, (h.iceVz || 0) * 0.5, rnd(0.35, 0.6), 0.03, rnd(0.16, 0.28), 0.32); }
  }
  return { update };
}
