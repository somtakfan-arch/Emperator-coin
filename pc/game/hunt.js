// Погоня. Полиция помнит, где тебя видели: туда едут экипажи с разных сторон, на большом розыске перекрывают улицу впереди.
// Скрылся из виду — экипажи кружат рядом с последним местом, потом теряют след, и розыск падает.
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createHunt(Q) {
  const { P, G, pcars, npcs, carRoad, walkRoad, api } = Q;
  const trail = { x: 0, z: 0, t: 99 }; // последнее место, где тебя видели, и сколько секунд назад
  const LOSE = 6, WANT = [0, 0, 1, 2, 3, 4], EVERY = [9, 9, 12, 9, 6, 5];
  let eyeT = 0, callT = 0, blockT = 12, coverT = 0, cover = false, told = false, wall = null, tries = 0;

  const alive = (c) => !(c.dead > 0) && !(c.hp <= 0) && !c.fire && !c.zap;
  const wanted = () => Q.heat() >= 0.5 && Q.duty() !== "cop";
  const size = (L) => { let s = 0; for (let i = 1; i < L.length; i++) s += hyp(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return s; };
  // тебя увидели или услышали выстрел, крик, сигнализацию
  function spot() { trail.x = P.x; trail.z = P.z; trail.t = 0; told = false; }

  // двор, арка и мост прячут от вертолёта: смотрим, сколько стен вокруг
  function covered() {
    if (coverT > 0) return cover; coverT = 0.7; let k = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; if (G.hit(P.x, P.z, P.x + Math.sin(a) * 20, P.z + Math.cos(a) * 20, 5, 5) < 1) k++; }
    return (cover = k >= 5 || !!G.pitAt?.(P.x, P.z));
  }
  function eyes() {
    const far = Q.crowded() ? 12 : 1e9; // в толпе узнают только вблизи
    for (const c of pcars) if ((c.state === "chase" || c.state === "block") && alive(c)) { const d = hyp(c.x - P.x, c.z - P.z); if (d < Math.min(far, 115) && (d < 7 || G.sees(c.x, c.z, P.x, P.z))) return true; }
    for (const n of npcs) if (n.cop && n.state === "chase") { const d = hyp(n.x - P.x, n.z - P.z); if (d < Math.min(far, 58) && (d < 3 || G.sees(n.x, n.z, P.x, P.z))) return true; }
    const h = Q.heli(); return !!h && far > 99 && hyp(h.x - P.x, h.z - P.z) < 40 && !covered();
  }

  // ───────── подмога: машина выезжает из-за угла и едет к тебе по улицам ─────────
  const free = () => pcars.filter((c) => !c.zap && c.state !== "block" && !(c.state === "chase" && alive(c) && hyp(c.x - P.x, c.z - P.z) < 170) && !Q.shown(c.x, c.z, 3, 3) && c.g.visible !== false).sort((a, b) => hyp(b.x - P.x, b.z - P.z) - hyp(a.x - P.x, a.z - P.z));
  function call() {
    const c = free()[0]; if (!c) return false; const sp = Q.spotNear(trail.x, trail.z, 55, 125, carRoad); if (!sp) return false; const p = G.along(sp.e, sp.s);
    if (hyp(p.x - P.x, p.z - P.z) < 48 || Q.shown(p.x, p.z, 4, 3) || Q.busy(p.x, p.z, 9, c)) return false; const way = G.path(p.x, p.z, trail.x, trail.z, carRoad, 500); if (!way || size(way) > (tries++ < 14 ? 170 : 300)) return false; // сперва ищем близкий подъезд, потом какой есть
    // ближний постовой тоже слышит рацию
    if (Q.heat() >= 3) { let b = null, bd = 85; for (const n of npcs) if (n.cop && n.state === "walk" && !n.doll && !(n.post > 0)) { const d = hyp(n.x - trail.x, n.z - trail.z); if (d < bd) { bd = d; b = n; } } if (b) { b.state = "chase"; b.cool = 0; } }
    tries = 0; Q.put(c, sp); const q = way.find(([x, z]) => hyp(x - c.x, z - c.z) > 6) || way.at(-1); c.dir = Math.atan2(-(q[0] - c.x), -(q[1] - c.z)); c.state = "chase"; c.cool = 0; c.path = way; c.pi = 0; c.pt = 1.6; c.seek = null; return true;
  }

  // ───────── улица перекрыта: две машины поперёк, за ними бойцы ─────────
  function barrier() {
    const D = 110 + Math.random() * 150, x = P.x - Math.sin(P.dir) * D, z = P.z - Math.cos(P.dir) * D, ne = G.nearestEdge(x, z, carRoad, 30); if (!ne || ne.e.len < 30 || ne.e.w < 7 || ne.s < 12 || ne.s > ne.e.len - 12) return false;
    const p = G.along(ne.e, ne.s), d = hyp(p.x - P.x, p.z - P.z); if (d < 95 || (d < 220 && Q.shown(p.x, p.z, 7, 3)) || Q.busy(p.x, p.z, 11)) return false; const way = G.path(P.x, P.z, p.x, p.z, carRoad, 700); if (!way || size(way) > d * 1.3) return false;
    const L = free(); if (L.length < 2) return false; const s = (P.x - p.x) * p.dx + (P.z - p.z) * p.dz > 0 ? 1 : -1, fx = p.dx * s, fz = p.dz * s, nx = -fz, nz = fx, gap = Math.min(ne.e.w * 0.24, 3.4); // f — навстречу тебе
    wall = { x: p.x, z: p.z, t: 45, cars: [], men: [] };
    L.slice(0, 2).forEach((c, i) => { const k = i ? 1 : -1; Q.put(c, ne); c.x = p.x + nx * gap * k + fx * i * 2.2; c.z = p.z + nz * gap * k + fz * i * 2.2; c.dir = Math.atan2(-(nx * k + fx * 0.3), -(nz * k + fz * 0.3)); c.state = "block"; c.cool = 0; c.crew = 99; wall.cars.push(c); });
    const men = npcs.filter((n) => n.cop && n.state === "walk" && !n.doll && hyp(n.x - P.x, n.z - P.z) > 40).sort((a, b) => !!b.heavy - !!a.heavy).slice(0, 3);
    men.forEach((n, i) => { const k = i - 1; n.x = p.x - fx * 3.4 + nx * k * 2.6; n.z = p.z - fz * 3.4 + nz * k * 2.6; n.dir = Math.atan2(-fx, -fz); n.e = null; n.hp = null; n.post = 45; n.cool = 0; n.armed = true; wall.men.push(n); });
    api.toast("Дорогу впереди перекрыли", 1800); return true;
  }
  function lift(hot) { if (!wall) return; for (const c of wall.cars) if (c.state === "block") { c.state = hot ? "chase" : "patrol"; c.crew = 0; c.path = null; if (!hot) Q.snap(c); } for (const n of wall.men) if (n.post) { n.post = 0; if (hot && n.state === "walk") n.state = "chase"; else if (!hot) Q.snap(n, true); } wall = null; }

  // ───────── кадр ─────────
  function step(dt) {
    trail.t += dt; coverT -= dt; if (!wanted()) { trail.t = 99; if (wall) lift(false); return; }
    if ((eyeT -= dt) <= 0) { eyeT = 0.2; if (eyes()) spot(); }
    const h = Q.heat(), k = Math.min(5, Math.floor(h + 0.1)); callT -= dt; blockT -= dt;
    if (trail.t > LOSE && !told && h >= 1.5 && trail.t < 60) { told = true; api.toast("Из виду ушёл. Не светись, пока ищут", 2000); }
    if (k >= 2 && !gone() && callT <= 0) { let n = 0; for (const c of pcars) if (c.state === "chase" && alive(c) && hyp(c.x - P.x, c.z - P.z) < 170) n++; callT = n < WANT[k] ? (call() ? EVERY[k] * (0.8 + Math.random() * 0.5) : 0.1) : 1; }
    if (h >= 3.9 && P.car && P.cv > 8 && blockT <= 0 && !wall && trail.t < 4) blockT = barrier() ? 40 : 0.3;
    if (wall) { wall.t -= dt; const d = hyp(wall.x - P.x, wall.z - P.z); if (wall.t <= 0 || h < 2.5 || d > 330 || (d > 70 && (wall.x - P.x) * -Math.sin(P.dir) + (wall.z - P.z) * -Math.cos(P.dir) < 0) || (d < 16 && !P.car)) lift(h >= 2.5); }
  }
  // куда ехать экипажу: к тебе, пока видят; потом к последнему месту; потом кругами рядом
  function goal(c, dt) {
    if (trail.t < 1.6 || c.state !== "chase") { c.seek = null; return P; } if (!c.seek) c.seek = { x: trail.x, z: trail.z, n: 0 };
    c.seekT = (c.seekT || 0) - dt; if (hyp(c.seek.x - c.x, c.seek.z - c.z) < 14 || c.seekT < 0) { const sp = Q.spotNear(trail.x, trail.z, 25, 60 + Math.min(80, trail.t * 4), carRoad), p = sp && G.along(sp.e, sp.s); if (p) { c.seek = { x: p.x, z: p.z, n: c.seek.n + 1 }; c.path = null; c.pt = 0; } c.seekT = 9; }
    return c.seek;
  }
  // след потерян: экипаж возвращается к патрулю
  const gone = () => trail.t > LOSE + 8 + Q.heat() * 3;
  // постовой бежит вокруг угла, а не в стену
  const ways = { n: 0 };
  function run(n, dt, sees) {
    const far = trail.t > 2.5, tx = far ? trail.x : P.x, tz = far ? trail.z : P.z; if (sees || hyp(tx - n.x, tz - n.z) < 5) { n.way = null; n.wayT = 0; return [tx, tz]; }
    n.wayT = (n.wayT ?? 0.35) - dt; if (n.wayT <= 0 && ways.n < 1) { ways.n++; n.wayT = 2.2 + Math.random(); n.way = G.path(n.x, n.z, tx, tz, walkRoad, 350); n.wi = 0; }
    const L = n.way; if (!L) return [tx, tz]; while (n.wi < L.length - 1 && hyp(L[n.wi][0] - n.x, L[n.wi][1] - n.z) < 1.8) n.wi++; return L[n.wi];
  }
  const fade = (dt) => { ways.n = 0; if (trail.t < 2.5) return 0; return dt * (Q.tinted?.() ? 1.35 : 1) * (Q.crowded() ? 0.16 : 0.04 + clamp((trail.t - 14) / 25, 0, 1) * 0.05); }; // сколько розыска спадает за кадр
  function drawMap(c, mx, mz, q, now) {
    if (!wanted() || trail.t < 2.5 || trail.t > 80 || Q.heat() < 1.5) return; const r = Math.abs(mx(trail.x + 30 + Math.min(90, trail.t * 4)) - mx(trail.x)); c.save(); c.beginPath(); c.arc(mx(trail.x), mz(trail.z), r, 0, 7); c.fillStyle = "rgba(47,95,224,0.13)"; c.fill(); c.setLineDash([6 * q, 5 * q]); c.lineDashOffset = -now / 60; c.lineWidth = 2 * q; c.strokeStyle = "#2f5fe0"; c.stroke(); c.restore();
  }
  return { trail, step, goal, gone, run, fade, spot, drawMap, covered, lost: () => wanted() && trail.t > LOSE && trail.t < 90, get wall() { return wall; }, clear: () => lift(false), barrier, call };
}
