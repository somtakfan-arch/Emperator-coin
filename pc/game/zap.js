// Шокер по машине: водителя вырубает, он вываливается наружу и дёргается на асфальте. Мотор глохнет, пустую машину можно забрать.
//
// createZap(THREE, X, Q) → { car(c, at), step(dt, near), grab(c), arcs(get, life) }
//   Q: { enterCar, resetTraffic, resetPcar, shown, crash, speedOf(c), priceOf(c), arc: (a, b, w) => голубая нить на кадр }
const clamp = (v, m) => Math.max(-m, Math.min(m, v)), hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a);

export function createZap(THREE, X, Q) {
  const { P, C, api, traffic, cars, pcars, npcs } = X, V3 = THREE.Vector3, live = [], A = new V3(), B = new V3(), M = new V3();
  const say = (n, o) => api.snd?.play(n, o);

  // ───────── разряд: ломаные нити дрожат на теле или кузове ─────────
  // at() даёт случайную точку на поверхности; пока идёт разряд, рядом мигает голубой свет
  function arcs(at, life = 0.7, light = null, big = 0.011) {
    const lamp = light && { color: new THREE.Color(0x6fa8ff), intensity: 0, x: light.x, y: 1.1, z: light.z, dist: 9 }; if (lamp) X.moreLights.add(lamp); live.push({ at, life, t: 0, lamp, light, big });
    for (let i = 0; i < 12; i++) api.sfx.tone?.(rnd(1500, 4200), 0.018, "sawtooth", 0.045 * (1 - i / 15), 0, (i / 12) * life + Math.random() * 0.03);
  }
  // два провода от шокера до цели: провисают и рвутся, если машина уехала
  const wire = (end, life = 0.6) => live.push({ wire: end, life, t: 0 });
  function drawWire(q, k) { Q.muzzle(A); q.wire(M); if (A.distanceTo(M) > 14) { q.t = 99; return; } for (const o of [-0.02, 0.02]) { let px = A.x, py = A.y, pz = A.z; const jx = rnd(-0.03, 0.03) * k; for (let i = 1; i <= 4; i++) { const u = i / 4, sag = Math.sin(u * Math.PI) * 0.14; A.set(px, py, pz); Q.muzzle(B); B.lerp(M, u); B.y += o - sag; B.x += jx * Math.sin(u * 9); px = B.x; py = B.y; pz = B.z; Q.arc(A, B, 0.008); } Q.muzzle(A); } }
  function drawArcs(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const q = live[i]; if ((q.t += dt) >= q.life) { live.splice(i, 1); if (q.lamp) X.moreLights.delete(q.lamp); continue; } const k = 1 - q.t / q.life;
      if (q.wire) { drawWire(q, k); continue; }
      if (q.lamp) { q.lamp.x = q.light.x; q.lamp.z = q.light.z; q.lamp.intensity = Math.random() < 0.65 ? 26 * k + 6 : 2; }
      for (let n = 0; n < 5; n++) { if (Math.random() > 0.35 + k * 0.65) continue; q.at(A); let L = 0; for (let s = 0; s < 3; s++) { q.at(M); M.sub(A); const l = M.length() || 1, w = rnd(0.12, 0.34) * (q.big > 0.012 ? 1.7 : 1); M.multiplyScalar(Math.min(1, w / l)); B.copy(A).add(M); B.x += rnd(-0.04, 0.04); B.y += rnd(-0.03, 0.07); B.z += rnd(-0.04, 0.04); Q.arc(A, B, q.big * (0.6 + 0.4 * k)); A.copy(B); L += w; } }
    }
  }
  // точка на кузове: борта, капот, крыша
  const onCar = (c, S) => (v) => { const s = Math.sin(c.dir), k = Math.cos(c.dir), top = S.gc + S.H, r = Math.random(), u = r < 0.4 ? -1 : r < 0.8 ? 1 : rnd(-1, 1), l = rnd(-0.46, 0.46) * S.L, y = r < 0.8 ? rnd(S.gc + 0.1, top) : top + 0.03, w = u * (S.Wd / 2 + 0.02); return v.set(c.x + k * w + s * l, y, c.z - s * w + k * l); };
  const onMan = (e) => (v) => { const x = e.d.x, i = Math.floor(Math.random() * (x.length / 3)) * 3; return v.set(x[i] + rnd(-0.09, 0.09), x[i + 1] + rnd(-0.06, 0.1), x[i + 2] + rnd(-0.09, 0.09)); };
  const jolts = []; // кого ещё бьёт током
  function shake(dt) {
    for (let i = jolts.length - 1; i >= 0; i--) { const q = jolts[i]; q.t -= dt; if (q.t <= 0 || q.e.w.doll !== q.e || q.e.st !== "fall") { jolts.splice(i, 1); continue; } if ((q.n -= dt) > 0) continue; q.n = 0.07; const x = q.e.d.x, b = Math.floor(Math.random() * (x.length / 3)) * 3; X.falls.push(q.e, { x: x[b], y: x[b + 1], z: x[b + 2], v: [rnd(-1.3, 1.3), rnd(0, 1.2), rnd(-1.3, 1.3)], rest: 0.02 }); }
  }
  // человека ударило: нити по телу и судороги
  function man(e, cord = false) { arcs(onMan(e), 1.1, e.w); jolts.push({ e, t: 1.3, n: 0 }); if (cord) wire((v) => v.set(e.d.x[0], e.d.x[1] + 0.25, e.d.x[2]), 0.5); }

  // ───────── кто сидел за рулём ─────────
  function driver(c) {
    if (c.cop) { const n = npcs.filter((n) => n.cop && !n.dead && !n.doll && n.state !== "down" && hyp(n.x - P.x, n.z - P.z) > 28).sort((a, b) => !!a.heavy - !!b.heavy || hyp(b.x - P.x, b.z - P.z) - hyp(a.x - P.x, a.z - P.z))[0]; if (n) { n.e = null; n.way = null; n.hp = null; n.post = 0; n.armed = false; } return n || null; }
    const T = X.crowd?.ext, o = { kind: "amb", mode: "stand", t: 1 }; if (!T) return null; let p = T.alloc(o); if (p) return p;
    let w = null, m = 45; for (const q of X.crowd.people) { if (q.dead || q.doll || q.kind !== "amb") continue; const d = hyp(q.x - P.x, q.z - P.z); if (d > m && !Q.shown(q.x, q.z, 1, 2)) { m = d; w = q; } } if (w) { T.release(w); p = T.alloc(o); } return p;
  }
  function car(c, at) {
    if (c.net) return X.lan.zap(c);
    const S = X.CAR_SPECS[c.g.userData.shape] || X.CAR_SPECS.sedan, bot = !!c.bot, mine = cars.includes(c) && !bot, was = c.zap; arcs(onCar(c, S), 1, c, 0.02); { const s = Math.sin(c.dir), k = Math.cos(c.dir), dx = at.x - c.x, dz = at.z - c.z, lx = clamp(dx * k - dz * s, S.Wd / 2), lz = clamp(dx * s + dz * k, S.L / 2); wire((v) => { const s = Math.sin(c.dir), k = Math.cos(c.dir); v.set(c.x + lx * k + lz * s, at.y, c.z - lx * s + lz * k); }); }
    if (was || mine || c.fled || c.wreck || c.hp <= 0 || c.fire) { if (T - told > 1.5) { told = T; api.toast("Внутри никого", 1100); } return false; }
    if (c.cop && (c.state === "block" || c.crew > 0)) { c.zap = 1; c.open = true; c.state = "empty"; c.path = c.seek = null; api.toast("Экипаж снаружи, патрулька пустая. Бери", 1800); return false; } // менты уже вышли
    const b = Q.crash.take(c, c.v || 0), w = bot ? X.bots.unseat(c) : driver(c); if (bot) { w.after = "bot"; w.looted = false; c.open = true; } else { c.zap = 1; c.fled = 1; c.open = true; } if (c.cop) { c.state = "empty"; c.dead = 0; c.path = c.seek = null; } Q.crash.phys.wakeUp(b);
    if (w) {
      // сидел слева: вылетает в свою дверь, скорость машины остаётся при нём
      const s = Math.sin(c.dir), k = Math.cos(c.dir), side = S.Wd / 2 - 0.42, fw = S.L * 0.02; w.x = c.x - k * side - s * fw; w.z = c.z + s * side - k * fw; w.y = 0; w.dir = c.dir + 0.5;
      const e = X.falls.down(w, { v: [b.vx * 0.9 - k * 2.4, 0.9, b.vz * 0.9 + s * 2.4], up: S.gc * 0.6, lie: rnd(12, 16), hard: 2, loot: true, quick: 1.15, skip: c, clip: "idleCrouch" });
      if (e) { X.falls.rag.spin(e.d, s * 3.2, rnd(-1, 1), k * 3.2); e.skipT = 1.3; man(e); X.falls.voice(w, 0.95); }
    }
    say("carOpen", { v: 0.7, x: c.x, z: c.z, ref: 7 }); X.falls.fear(c.x, c.z, 1); X.addHeat(c.cop ? 1.3 : 0.9); if (c.cop) X.alertCops(45); C.stats.zapped = (C.stats.zapped || 0) + 1; api.persist();
    api.toast(c.cop ? "Мента вырубило. Патрулька твоя, если успеешь" : "Водителя вырубило. Тачка свободна", 1900); return true;
  }

  // ───────── пустая машина ─────────
  // из потока она переходит к герою, а в поток встаёт самая дальняя из припаркованных: новую модель собирать не нужно
  function grab(c) {
    if (c.zap === 2) { X.enterCar(c); return; } Q.crash.drop(c); // тело собираем заново: у хозяина другая скорость
    if (c.cop) { c.speed = 21; c.value = 3500; c.name = "Патрулька"; c.zap = 2; X.enterCar(c); X.addHeat(1); api.toast("Угнал патрульку. Мигалка включена", 1800); C.stats.zapCop = (C.stats.zapCop || 0) + 1; return; }
    let o = null, m = 55; for (const q of cars) { if (q === P.car || q.body) continue; const d = hyp(q.x - P.x, q.z - P.z); if (d > m && !Q.shown(q.x, q.z, 3, 3)) { m = d; o = q; } }
    const i = traffic.indexOf(c); c.zap = c.fled = c.wreck = c.free = 0; c.panic = false; c.e = null; c.speed = Q.speedOf(c); c.base = c.value = Q.priceOf(c); c.open = true;
    if (o) { cars[cars.indexOf(o)] = c; Q.crash.forget(o); o.open = false; o.boot = null; o.speed = rnd(8, 12); o.v = 0; traffic[i] = o; Q.resetTraffic(o, 120, 260); } else { cars.push(c); traffic.splice(i, 1); }
    X.enterCar(c); X.addHeat(0.4);
  }
  let T = 0, told = -9, lit = false;
  function step(dt, near) {
    T += dt; if (live.length || lit) { drawArcs(dt); Q.arcEnd(); lit = live.length > 0; } shake(dt); if (P.car || P.doll || X.inside()) return;
    for (const L of [traffic, pcars]) for (const c of L) if (c.zap && !c.off && c.hp > 0 && !c.fire && Math.abs(c.x - P.x) < 4 && Math.abs(c.z - P.z) < 4) { const d = hyp(c.x - P.x, c.z - P.z); if (d < 2.9 && Math.abs(c.body?.vf || 0) < 3.5) near(d, { title: c.cop ? "Патрулька без экипажа" : "Машина без водителя", label: "Сесть", fn: () => grab(c) }); }
  }
  return { car, man, step, grab, arcs };
}
