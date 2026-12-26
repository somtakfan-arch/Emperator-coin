// Боты за рулём: угоняют припаркованные тачки, катаются по настоящим улицам своей полосой, уходят от патрульных машин.
// Рядом с героем машина едет по-настоящему, её можно подрезать, разбить и отобрать. Вдали идёт ровно по линии и ничего не стоит.
//
// createRides(X, Q, B) → { drive, board, leave, unseat, patrol, tick, pick, count }
const hyp = Math.hypot, abs = Math.abs, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createRides(X, Q, B) {
  const { P, G, api } = X, rolling = new Map(), dist = (o) => hyp(o.x - P.x, o.z - P.z), spec = (c) => X.CAR_SPECS[c.g.userData.shape] || X.CAR_SPECS.sedan;
  const riders = () => B.list.filter((n) => n.b.car).length;

  // ───────── маршрут ─────────
  function line(L) { // ось улиц → своя правая полоса, с длиной до каждой точки
    const pts = [], acc = [0]; for (let i = 0; i < L.length; i++) {
      const a = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 1)], l = hyp(q[0] - a[0], q[1] - a[1]) || 1, rx = -(q[1] - a[1]) / l, rz = (q[0] - a[0]) / l; let put = L[i]; for (const w of [2.7, 1.7]) { const x = L[i][0] + rx * w, z = L[i][1] + rz * w; if (G.tileAt(x, z)?.onRoad(x, z, -0.7)) { put = [x, z]; break; } } pts.push(put);
    }
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, acc, L: acc[acc.length - 1] };
  }
  function at(R, s) { const { pts, acc } = R; let i = 1; while (i < acc.length - 1 && acc[i] < s) i++; const t = clamp((s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1), 0, 1), a = pts[i - 1], q = pts[i]; return { x: a[0] + (q[0] - a[0]) * t, z: a[1] + (q[1] - a[1]) * t, dir: Math.atan2(-(q[0] - a[0]), -(q[1] - a[1])) }; }
  function near(R, c, from, to) { let best = 1e9, bs = from; for (let s = Math.max(0, from); s < Math.min(R.L, to); s += 2) { const w = at(R, s), D = hyp(w.x - c.x, w.z - c.z); if (D < best) { best = D; bs = s; } } return bs; }
  // куда ехать: на улицы вокруг героя, лучше вперёд, чем с разворотом
  function plan(c, tries) {
    if (!B.turn()) return null; let to = null, m = -1e9; for (let i = 0; i < 5; i++) { const s = X.spotNear(P.x, P.z, 20, 170, Q.carRoad); if (!s) continue; const p = G.along(s.e, s.s), d = hyp(p.x - c.x, p.z - c.z), ang = abs(wrap(Math.atan2(-(p.x - c.x), -(p.z - c.z)) - c.dir)), v = Math.min(d, 180) - ang * 45; if (d > 45 && v > m) { m = v; to = p; } }
    if (!to) return null; const L = G.path(c.x, c.z, to.x, to.z, Q.carRoad, 700); if (!L || L.length < 2) return null; const R = line(L); if (R.L < 40) return null; R.s = near(R, c, 0, 70); if (tries < 3 && abs(wrap(at(R, R.s + 6).dir - c.dir)) > 2) return null; return R;
  }
  // руль: объезжает стоящих, в поворотах тормозит
  function follow(c, R, dt, v) {
    const d = dist(c); if (d < 82 || (c.body && d < 95)) {
      const vf = Math.max(0, c.body?.vf ?? v), q = at(R, R.s + 6 + vf * 0.5), f1 = at(R, R.s + 9 + vf * 1.4), f2 = at(R, R.s + 10 + vf); c.o ??= 0; let pick = 0, cost = 1e9;
      for (const o of [0, -3, 2.4, -5.6]) { const x = f2.x + Math.cos(f2.dir) * o, z = f2.z - Math.sin(f2.dir) * o, w = abs(o - c.o) * 0.3 + abs(o) * 0.25 + (X.crash.open(c, x, z) ? 0 : 6) + (G.tileAt(x, z)?.onRoad(x, z, -0.8) ? 0 : 4); if (w < cost) { cost = w; pick = o; } } c.o += clamp(pick - c.o, -dt * 5, dt * 5);
      const turn = abs(wrap(f1.dir - c.dir)); c.v ||= v * 0.6; X.crash.chase(c, q.x + Math.cos(q.dir) * c.o, q.z - Math.sin(q.dir) * c.o, v * (1 - Math.min(0.6, turn * 0.45)) * (cost > 6.4 ? 0.45 : 1), dt);
      const s = near(R, c, R.s - 6, R.s + 26); if (s > (R.far || 0) + 1.5) { R.far = s; c.lost = 0; } else c.lost = (c.lost || 0) + dt; R.s = s;
      if (c.lost > 4 && d > 26 && !Q.shown(c.x, c.z, 3, 3)) { X.crash.drop(c); c.lost = 0; } else return;
    }
    if (c.body) X.crash.drop(c); const k = at(R, R.s), w = at(R, R.s + 12); R.s += v * 0.9 * (1 - Math.min(0.5, abs(wrap(w.dir - k.dir)) * 0.4)) * dt; c.x = k.x; c.z = k.z; c.dir += wrap(k.dir - c.dir) * Math.min(1, dt * 6); c.v = v;
  }

  // ───────── сел, вышел, выкинули ─────────
  const door = (c, side = -1, out = 1.45) => [c.x + Math.cos(c.dir) * side * out, c.z - Math.sin(c.dir) * side * out]; // −1 левая, водительская
  function board(n, c) { const b = n.b; c.bot = n; b.car = c; b.seat = 0; c.open = true; c.lost = 0; c.o = 0; b.rt = null; b.rtT = 0; b.tries = 0; b.y = 0; b.air = null; b.aim = 0; n.rig.root.visible = false; c.g.userData.driver?.(true); rolling.delete(c); B.snd(n, "carShut", 0.7); }
  function hop(n, c, i) { const b = n.b; b.pass = c; b.seat = i; b.y = 0; b.air = null; b.aim = 0; n.rig.root.visible = false; B.snd(n, "carShut", 0.6); }
  function step2(n, c, i) { const b = n.b, w = spec(c).Wd / 2 + 0.55; let [x, z] = door(c, i % 2 ? 1 : -1, w); x -= Math.sin(c.dir) * (i > 1 ? -1.1 : 0); z -= Math.cos(c.dir) * (i > 1 ? -1.1 : 0); [n.x, n.z] = Q.collide(x, z, 0.4, { x: c.x, z: c.z }); n.dir = b.yaw = c.dir + (i % 2 ? -1.2 : 1.2); b.car = b.pass = null; b.live = 0; b.stuck = 0; b.way = null; if (n.rig.an) n.rig.an.x = null; B.snd(n, "carOpen", 0.6); }
  // все выходят: водитель и кто был с ним
  function leave(n) { const c = n.b.car; if (!c) return; c.bot = null; c.g.userData.driver?.(false); step2(n, c, 0); for (const q of B.list) if (q.b.pass === c) { step2(q, c, q.b.seat || 1); q.b.goal = null; } if (c.body) rolling.set(c, 4); }
  // водителя достали снаружи: шокером или руками. Возвращает его самого, уже на улице
  function unseat(c) { const n = c.bot; if (!n) return null; leave(n); n.b.goal = { k: "flee", x: P.x, z: P.z, t: 8 }; n.b.rideOff = B.T + 60; return n; }

  // ───────── едет ─────────
  function drive(n, dt) {
    const b = n.b, c = b.car; n.rig.root.visible = false; n.x = c.x; n.z = c.z; n.dir = b.yaw = c.dir; b.d = dist(c); b.sp = abs(c.body?.vf ?? c.v ?? 0); b.rideT -= dt;
    if (b.d > 240) { leave(n); B.recycle(n); return; } if (c.fire || c.hp <= 32 || c === P.car) { leave(n); b.goal = { k: "flee", x: c.x, z: c.z, t: 7 }; b.rideOff = B.T + 40; return; } if (c.body && c.body.up < 0.4) { b.over = (b.over || 0) + dt; if (b.over > 1.6) { b.over = 0; leave(n); b.goal = { k: "flee", x: c.x, z: c.z, t: 5 }; return; } } else b.over = 0;
    if (b.wait > 0) { b.wait -= dt; X.crash.halt(c); if (!B.list.some((q) => q.b.goal?.k === "hop" && q.b.goal.c === c)) b.wait = 0; return; } // ждёт своих
    if (!b.rt || b.rt.s > b.rt.L - 9) {
      if (b.rideT <= 0 && !(b.tail > 0)) { X.crash.halt(c); if (b.sp < 1.2 || !c.body) { leave(n); b.goal = null; b.rideOff = B.T + rnd(40, 90); } return; }
      if ((b.rtT -= dt) <= 0) { b.rtT = 0.25; const R = plan(c, b.tries++); if (R) { b.rt = R; b.tries = 0; } else if (b.tries > 9) { b.tries = 0; b.rideT = 0; b.tail = 0; b.rt = null; } } if (!b.rt || b.rt.s > b.rt.L - 9) { X.crash.halt(c); return; }
    }
    b.tail = Math.max(0, (b.tail || 0) - dt); follow(c, b.rt, dt, clamp((c.speed || spec(c).speed || 15) * 0.95, 11, 20) * (b.tail > 0 ? 1.12 : 0.86) * (0.9 + b.skill * 0.2)); if (c.lost > 7) { c.lost = 0; leave(n); b.goal = { k: "flee", x: c.x, z: c.z, t: 5 }; b.rideOff = B.T + 40; }
  }
  function pick(n) { let best = null, m = 46; for (const c of X.cars) { if (c.bot || c.goal || c.off || c === P.car || c.fire || c.hp < 60 || c.g.visible === false) continue; const d = hyp(c.x - n.x, c.z - n.z); if (d < m && dist(c) < 130 && !(dist(c) < 6)) { m = d; best = c; } } return best; }

  // ───────── патрулька гонится за ботом ─────────
  function patrol(pc, dt) {
    if (X.heat() >= 1.5 || X.shiftKind() === "cop") { if (pc.prey) off(pc); return false; } let q = pc.prey;
    if (!q) { if ((pc.eye = (pc.eye ?? Math.random()) - dt) > 0) return false; pc.eye = 0.7; let m = 58; for (const n of B.list) { if (n.b.heat < 1.8 || n.b.cuff > 0 || n.b.gone > 0 || n.state === "down" || n.dead) continue; const d = hyp(n.x - pc.x, n.z - pc.z); if (d < m && G.sees(pc.x, pc.z, n.x, n.z)) { m = d; q = n; } } if (!q) return false; pc.prey = q; pc.lose = 0; pc.long = 0; pc.way = null; pc.crewed = 0; B.say(q, "cops", 0.6); }
    const b = q.b, c = b.car || b.pass, d = hyp(q.x - pc.x, q.z - pc.z), dp = dist(pc); if ((pc.eyeT = (pc.eyeT || 0) - dt) <= 0) { pc.eyeT = 0.25; pc.see = d < 90 && G.sees(pc.x, pc.z, q.x, q.z); } pc.lose = pc.see ? 0 : pc.lose + dt;
    if (q.dead || q.state === "down" || b.cuff > 0 || b.gone > 0 || b.heat < 0.4 || d > 170 || pc.lose > 11 || (pc.long = (pc.long || 0) + dt) > 55 || !B.list.includes(q)) { off(pc); return false; }
    if (c) { b.tail = 5; b.heat = Math.max(b.heat, 1.8); if (d < 8 && abs(c.body?.vf ?? 9) < 2.2) { b.boxed = (b.boxed || 0) + dt; if (b.boxed > 1.3 && b.car) { b.boxed = 0; leave(q); q.b.rideOff = B.T + 60; crew(pc, q); } } else b.boxed = 0; }
    else if (d < 17) { X.crash.halt(pc); if (!pc.crewed && abs(pc.body?.vf ?? 0) < 3) crew(pc, q); if ((pc.crewed || 0) > 0 && (pc.crewed -= dt) <= 0) { off(pc); return false; } return true; }
    let tx = q.x, tz = q.z; if (!pc.see && d > 12) { pc.pt = (pc.pt || 0) - dt; if ((!pc.way || pc.pt <= 0) && B.turn()) { pc.way = G.path(pc.x, pc.z, tx, tz, Q.carRoad, 700); pc.wi = 0; pc.pt = 1.6; } const L = pc.way; if (L) { while (pc.wi < L.length - 1 && hyp(L[pc.wi][0] - pc.x, L[pc.wi][1] - pc.z) < 7) pc.wi++; [tx, tz] = L[pc.wi]; } } else pc.way = null;
    if (dp < 82) X.crash.chase(pc, tx, tz, c ? 17.5 : 13, dt, !!c && d < 12); else { if (pc.body) X.crash.drop(pc); pc.dir += wrap(Math.atan2(-(tx - pc.x), -(tz - pc.z)) - pc.dir) * Math.min(1, dt * 5); const v = Math.min(15, d) * dt; [pc.x, pc.z] = Q.collide(pc.x - Math.sin(pc.dir) * v, pc.z - Math.cos(pc.dir) * v, 1.2, pc); }
    return true;
  }
  function off(pc) { pc.prey = null; pc.way = null; pc.eye = pc.long > 55 ? 25 : 4; pc.long = 0; pc.crewed = 0; Q.snapCar(pc); }
  // из патрульки выскакивает мент и бежит за ботом
  function crew(pc, q) { pc.crewed = 9; const n = X.npcs.filter((n) => n.cop && !n.dead && !n.doll && !n.heavy && !n.prey && n.state === "walk" && !(n.post > 0) && dist(n) > 35 && !Q.shown(n.x, n.z, 1, 2.4)).sort((a, z) => dist(z) - dist(a))[0]; if (!n) return; [n.x, n.z] = Q.collide(...door(pc, 1, 1.7), 0.4, pc); n.e = null; n.way = null; n.dir = pc.dir; n.hp = null; n.prey = q; n.preyL = 0; if (n.b) { n.b.yaw = pc.dir; n.b.way = null; } if (n.rig.an) n.rig.an.x = null; B.snd(n, "carOpen", 0.7); }

  // брошенная машина докатывается и встаёт
  function tick(dt) { for (const [c, t] of rolling) { if (t <= 0 || !c.body || c.bot || c === P.car) { rolling.delete(c); continue; } X.crash.halt(c); rolling.set(c, t - dt); } }
  return { drive, board, hop, leave, unseat, patrol, tick, pick, door, get count() { return riders(); } };
}
