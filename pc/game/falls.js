// Сбитые и упавшие: кого задела машина, отбросило взрывом, уложила пуля, кто сам нырнул из-под колёс. Само тело считает rag.js, здесь правила:
// кто успел отскочить, сколько лежит, встаёт ли, что делают остальные и сколько за это дают розыска.
//
// createFalls(THREE, Q) → { step, down, blast, pose, hero…, ahead }. Q даёт city.js: { P, G, C, X, crash, crowd, npcs, api, kit, renderer, hero(), dots, heat… }
import { createRag } from "./rag.js";

const hyp = Math.hypot, abs = Math.abs, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a);
const MOST = 40, SOLVE = 12; // столько лежит разом; столько считаем за кадр
const ROAD = 0.052; // асфальт

export function createFalls(THREE, Q) {
  const { P, G, C, X, crash, npcs, api, kit } = Q, LIVE = kit.crowdKit.live, rag = createRag(THREE, kit.rig), dolls = []; let T = 0, blood = 0, told = -99, screamT = 0, matT = 0, winter = false;
  const say = (n, o) => api.snd?.play(n, o), any = (n, k) => n + Math.floor(Math.random() * k);
  // голос: женщина визжит, мужик орёт
  function voice(w, k = 1, soft = false) { if (T - screamT < 0.16) return; screamT = T; const f = w === P ? Q.hero().female : w.rig ? w.rig.female : w.female; say(f ? any("scream", 4) : soft ? any("ouch", 4) : Math.random() < 0.5 ? any("yell", 3) : any("ouch", 4), { v: k * (f ? 0.75 : 0.95), rate: rnd(0.93, 1.12), x: w.x, z: w.z, ref: 7 }); }

  // ───────── машины рядом: кузов как препятствие ─────────
  const hulls = [], pool = []; const DIMS = { L: 2.05, W: 0.66, top: () => 0.95, bot: 0.12 };
  function hullOf(c, dt) {
    const b = c.body, h = pool[hulls.length] || (pool[hulls.length] = { R: new Float64Array(9) }), S = c.bike ? DIMS : crash.dims(Q.spec(c)), R = h.R; let v = 0;
    if (b) { R.set(b.R); h.x = b.x - R[3] * b.ch; h.y = b.y - R[4] * b.ch + 0.045; h.z = b.z - R[5] * b.ch; h.vx = b.vx; h.vy = b.vy; h.vz = b.vz; h.wy = b.wy; }
    else { const s = Math.sin(c.dir), k = Math.cos(c.dir); v = c.v || 0; R.fill(0); R[0] = k; R[2] = -s; R[4] = 1; R[6] = s; R[8] = k; h.x = c.x; h.y = 0.045; h.z = c.z; h.vx = -s * v; h.vy = 0; h.vz = -k * v; h.wy = 0; }
    h.x -= h.vx * dt; h.y -= h.vy * dt; h.z -= h.vz * dt; // считаем от начала кадра: за шаг кукла и кузов приедут вместе
    h.hw = S.W / 2 - 0.03; h.L = S.L; h.top = S.top; h.bot = c.bike ? 0.12 : 0.2; h.sp = hyp(h.vx, h.vz); h.who = c; h.lane = !b; h.jx = h.jy = h.jz = 0; hulls.push(h); return h;
  }
  function gather(dt) {
    hulls.length = 0; const add = (c) => { if (c && !c.off && c.g && c.g.visible !== false && abs(c.x - P.x) < 75 && abs(c.z - P.z) < 75 && !hulls.some((h) => h.who === c)) hullOf(c, dt); };
    if (P.car) { P.car.x = P.x; P.car.z = P.z; P.car.dir = P.dir; add(P.car); } for (const c of crash.live) add(c); for (const c of crash.list) if (!c.body) add(c);
  }

  // ───────── кто на пути ─────────
  // место человека в осях кузова: вбок и вдоль (нос в минус)
  const loc = [0, 0]; const local = (h, x, z) => { const a = x - h.x, b = z - h.z; loc[0] = h.R[0] * a + h.R[2] * b; loc[1] = h.R[6] * a + h.R[8] * b; return loc; };
  function check(w, dt, d) {
    for (const h of hulls) {
      if ((h.lane && w !== P) || h.sp < 0.4 || h.R[4] < 0.4) continue; { const b = h.who?.body; if (b && b.F.cy - b.F.ey > 1.55 + (w === P ? P.y || 0 : 0)) continue; } // пролетела над головой const reach = h.L / 2 + 1 + h.sp * 0.95, ax = w.x - h.x, az = w.z - h.z; if (abs(ax) > reach || abs(az) > reach) continue; if (w === P && h.who === P.car) continue;
      if (w === P && P.y > 0.55) continue; const [u, v] = local(h, w.x, w.z), vu = h.R[0] * h.vx + h.R[2] * h.vz, vv = h.R[6] * h.vx + h.R[8] * h.vz, r = 0.2;
      const x0 = -h.hw - r + Math.min(0, vu * dt * 1.4), x1 = h.hw + r + Math.max(0, vu * dt * 1.4), y0 = -h.L / 2 - r + Math.min(0, vv * dt * 1.4), y1 = h.L / 2 + r + Math.max(0, vv * dt * 1.4);
      if (u > x0 && u < x1 && v > y0 && v < y1) {
        const end = abs(v) > h.L / 2 - 0.35, s = end ? Math.max(0, vv * Math.sign(v)) : Math.max(0, vu * Math.sign(u)); if (s < 0.3) continue; if (s < 2.1) { shove(w, h, u, v, s, dt); continue; } hit(w, h, s, u, v); return true;
      }
      // увидел, что летит на него: отскакивает или ныряет
      if (w === P || h.sp < 3.2 || w.dodge > T || w.state === "down" || w.cuffT > 0) continue; const f = -(vv < 0 ? v : -v) - h.L / 2, t = f / h.sp; if (f < 0 || t > 0.95 || abs(u - vu * t) > h.hw + 0.5) continue; w.dodge = T + 1.6;
      const face = (-Math.sin(w.dir) * -h.vx - Math.cos(w.dir) * -h.vz) / h.sp, sees = w.cop ? 0.9 : 0.62 + face * 0.2 + (t > 0.5 ? 0.08 : -0.08); if (Math.random() > sees) continue; jump(w, h, u, t);
    }
    return false;
  }
  // медленно теснит бампером
  function shove(w, h, u, v, s, dt) { const side = abs(u) / h.hw > abs(v) / (h.L / 2), k = (s + 0.8) * dt, sx = side || abs(v) < h.L / 2 ? Math.sign(u || 1) : 0, x = h.R[0] * sx * k + (sx ? 0 : h.R[6] * Math.sign(v) * k), z = h.R[2] * sx * k + (sx ? 0 : h.R[8] * Math.sign(v) * k); if (w === P) { [P.x, P.z] = X.collide(P.x + x, P.z + z, 0.35, P); return; } [w.x, w.z] = X.collide(w.x + x, w.z + z, 0.3, w); if (s > 0.9 && !(w.dodge > T)) { w.dodge = T + 2; run(w, Math.atan2(-x, -z), 0.7, 3); if (T - matT > 6 && Math.random() < 0.5) { matT = T; curse(w); } } }
  const curse = (w) => { if (w.rig ? w.rig.female : w.female) voice(w, 0.5); else say(any("mat", 6), { v: 0.9, rate: rnd(0.94, 1.06), x: w.x, z: w.z, ref: 8 }); };
  function run(w, dir, t, fast) { w.dir = dir; w.t = t; w.rush = fast; if (w.rig) { if (w.state !== "chase") w.state = "flee"; } else { free(w); w.mode = "flee"; } }
  // прохожего из любой компании — в обычные: дальше он живёт сам
  function free(p) { if (p.kind !== "amb" && p.kind !== "doll") p.kind = "amb"; p.lead = null; if (p.pal) { p.pal.pal = null; p.pal.lead = null; p.pal = null; } p.halt = 0; }
  function jump(w, h, u, t) {
    const s = u === 0 ? (Math.random() < 0.5 ? 1 : -1) : Math.sign(u), x = h.R[0] * s, z = h.R[2] * s, dir = Math.atan2(-x, -z), late = t < 0.62 && h.sp > 7; if (Math.random() < 0.5) voice(w, 0.7);
    if (late && Math.random() < 0.62) { if (w.rig) w.dir = dir; const e = down(w, { v: [x * rnd(3.6, 4.6), rnd(1.7, 2.3), z * rnd(3.6, 4.6)], lie: rnd(0.15, 0.8), quick: 1.7, self: true }); if (e) { rag.spin(e.d, -z * 1.6, 0, x * 1.6); return; } } run(w, dir, rnd(0.8, 1.3), 6.4);
    if (Math.random() < 0.35 && T - matT > 4) { matT = T; setTimeout(() => curse(w), 900); }
  }

  // ───────── удар ─────────
  function hit(w, h, s, u, v) {
    const c = h.who, mine = c === P.car || c.byMe > crash.now() - 3, hard = s > 10 ? 2 : s > 5.4 ? 1 : 0, vol = clamp(s / 13, 0.25, 1); say(any("thud", 3), { v: 0.55 + vol * 0.6, rate: rnd(0.86, 1.05), x: w.x, z: w.z, ref: 6 }); if (hard && Math.random() < 0.6) say(any("bump", 3), { v: 0.3 + vol * 0.4, rate: rnd(0.8, 0.95), x: w.x, z: w.z, ref: 6 });
    if (w === P) { const e = heroDown({ v: walk(P) }); if (!e) return; const who = c.cop ? "патруль" : "водитель"; e.hurt = [Math.max(4, (s - 1.4) * (c.cop ? 3.2 : 4.6)), h.x, h.z, who]; voice(P, 0.8, true); brake(c, h, s); return; }
    const e = down(w, { v: walk(w), lie: hard === 2 ? rnd(38, 60) : hard ? rnd(5, 11) : rnd(0.5, 1.8), hard, quick: hard ? 1.25 : 1.5 }); if (!e) return; e.by = c; if (hard < 2 || Math.random() < 0.5) voice(w, 0.6 + vol * 0.4, !hard);
    // отдача: машина чуть теряет ход, на капоте вмятина
    brake(c, h, s); if (s > 5) c.g.userData.dent?.([clamp(u, -h.hw, h.hw), rnd(0.62, 0.85), clamp(v, -h.L / 2, h.L / 2)], [0, -0.25, v < 0 ? 1 : -1], s * 0.24, { wide: true });
    if (c === P.car) { Q.jolt(clamp(s / 26, 0.08, 0.5), { nx: -h.vx / (h.sp || 1), ny: 0, nz: -h.vz / (h.sp || 1) }); crash.hurt(c, { dv: 2.2 + s * 0.12 }, 2); }
    if (mine) guilt(w, s, hard); if (hard || Math.random() < 0.5) fear(w.x, w.z, hard);
  }
  const walk = (w) => { if (w === P) return P.moving || P.air ? [P.vx || 0, P.air ? P.air.v : 0, P.vz || 0] : [0, 0, 0]; const v = w.rig ? (w.state === "walk" ? w.speed || 1.2 : w.state === "down" || w.stand ? 0 : 4.5) : w.mode === "walk" ? w.spd : w.mode === "flee" || w.mode === "run" ? 4.4 : 0, s = Math.min(8.4, v); return [-Math.sin(w.dir) * s, 0, -Math.cos(w.dir) * s]; };
  // водитель, который кого-то сбил, встаёт
  function brake(c, h, s) { const b = c.body || crash.take(c, c.v || 0); if (c !== P.car && c.state !== "chase") { c.wait = Math.max(c.wait || 0, rnd(2.5, 5)); if (Math.random() < 0.5) say(any("horn", 2), { v: 0.35, x: c.x, z: c.z, ref: 8 }); } const k = Math.min(0.12, (62 * s) / (b.m * Math.max(1, h.sp))); b.vx *= 1 - k; b.vz *= 1 - k; }
  function guilt(w, s, hard) {
    C.stats.runover = (C.stats.runover || 0) + 1; if (Q.duty()) return; const add = w.cop ? 1.2 + hard * 0.4 : [0.2, 0.7, 1.15][hard]; X.addHeat(blood > 1.6 ? add * 0.35 : add); blood += add; if (w.cop && w.state !== "chase") w.after = "chase";
    if (T - told > 14) { told = T; api.toast(w.cop ? "Сбил мента. Сейчас слетятся" : hard === 2 ? "Сбил человека. Вали, пока не приехали" : hard ? "Задел прохожего, народ уже звонит" : "Толкнул прохожего", 1900); } if (hard) X.crowd?.witness?.(hard === 2 ? 0.85 : 0.4);
  }
  // кто рядом: одни бегут, другие встают и снимают
  function fear(x, z, hard) {
    let n = 0; for (const p of Q.crowd().people) {
      if (p.dead || p.doll || (p.y || 0) > 0.5) continue; const dx = p.x - x, dz = p.z - z, d = hyp(dx, dz); if (d > 26 || p.kind === "parade" || p.kind === "band" || p.kind === "stair") continue;
      if (d < 7 + hard * 3) { free(p); p.mode = "flee"; p.t = rnd(1.6, 4.2); p.rush = 0; p.dir = Math.atan2(-dx, -dz) + rnd(-0.5, 0.5); if (n++ < 3 && Math.random() < 0.6) setTimeout(() => voice(p, 0.55), rnd(60, 700)); }
      else if (p.kind === "amb" && p.mode === "walk" && p.cross !== 1 && Math.random() < 0.5) { free(p); p.mode = Math.random() < 0.7 ? "film" : "stand"; p.t = rnd(6, 14); p.dir = Math.atan2(dx, dz); }
    }
    for (const o of npcs) { if (o.type !== "walk" || o.state !== "walk" || o.dead) continue; const dx = o.x - x, dz = o.z - z, d = hyp(dx, dz); if (d > 0.5 && d < 12) { o.state = "flee"; o.t = rnd(2, 4); o.dir = Math.atan2(-dx, -dz); } }
  }

  // ───────── положить человека ─────────
  // o: { v: [x, y, z], lie — сколько лежать, quick — как быстро встаёт, at: { x, y, z, v: [x, y, z] } — толчок в точку, hard, self — сам прыгнул }
  function down(w, o = {}) {
    if (w.doll) { if (o.at) push(w.doll, o.at); return w.doll; } if (dolls.length >= MOST && !spare()) return null; let p0, sx, sw = 1, sh = 1, row = -1; const kind = w === P ? "hero" : w.rig ? "npc" : "crowd";
    if (kind === "crowd") { row = LIVE.lend(); if (row < 0) return null; sx = w.female ? "f" : "m"; sw = 1 + (w.w - 1) * 0.55; sh = w.h; p0 = rag.fromClip(sx, sw, sh, w.clip || "idle", w.ct || 0, w.x, w.y || 0, w.z, w.dir); free(w); w.kind = "doll"; w.mode = "down"; w.prop = null; }
    else { const h = kind === "hero" ? Q.hero() : w.rig; sx = h.female ? "f" : "m"; h.root.position.set(w.x, 0, w.z); h.root.rotation.set(0, w.dir, 0); p0 = rag.fromRig(h); } if (o.up && !o.clip) for (let i = 1; i < p0.T.length; i += 3) p0.T[i] += o.up;
    if (o.clip) { p0 = rag.fromClip(sx, sw, sh, o.clip, 0, w.x, o.up || 0, w.z, w.dir); } // упал не стоя: сидел в машине
    const v = o.v || [0, 0, 0], e = { d: rag.make({ sx, w: sw, h: sh, ...p0, vx: v[0], vy: v[1], vz: v[2] }), w, kind, row, st: "fall", lie: o.lie ?? 20, rest: 0, quick: o.quick || 1.3, hard: o.hard || 0, wall: 0, thud: 0, t: 0, ox: w.x, oz: w.z, stay: !!o.stay, skip: o.skip || null }; e.d.gy = ROAD; e.d.mu = winter ? 0.5 : 0.8; dolls.push(e); w.doll = e; w.looted = !(o.hard === 2 || o.loot); if (kind === "npc" && !w.looted) Q.spill(w, v);
    if (o.at) push(e, o.at); if (kind === "npc") { w.back = w.state === "chase" ? "chase" : "walk"; w.state = "down"; w.t = 1e9; w.hands = false; w.cuffT = 0; } if (kind === "crowd") lay(e); return e;
  }
  // толчок в одну точку тела: пуля, кулак
  function push(e, a) { const d = e.d; let b = 0, bd = 9; for (let i = 0; i < rag.N; i++) { const l = hyp(d.x[i * 3] - a.x, d.x[i * 3 + 1] - a.y, d.x[i * 3 + 2] - a.z); if (l < bd) { bd = l; b = i; } } rag.kick(d, a.v[0], a.v[1], a.v[2], b, a.rest ?? 0.28); if (e.st !== "fall") again(e); }
  // лежал или вставал, а его снова задели
  function again(e) { const d = e.d; if (e.st === "rise" || e.st === "end") { const n = rag.make({ sx: d.S.sx, w: d.S.w, h: d.S.h, R: d.R, T: d.T, vx: 0, vy: 0, vz: 0 }); n.gy = d.gy; n.mu = d.mu; e.d = n; } e.st = "fall"; e.rest = 0; e.clear = false; e.side = 0; e.d.asleep = false; e.d.still = 0; e.d.rise = null; }
  function spare() { let b = null, m = 45; for (const e of dolls) { if (e.kind === "hero" || e.st !== "lie") continue; const l = hyp(e.w.x - P.x, e.w.z - P.z); if (l > m) { m = l; b = e; } } if (!b) return false; if (b.kind === "crowd") Q.crowd().release(b.w); else { b.w.state = "walk"; b.w.hp = null; Q.respawn(b.w); } end(b); return true; }
  // кто-то забрал человека из-под физики: переселили, увезли, убрали
  function drop(w) { const e = w.doll; if (!e) return; end(e); if (w.rig && w.state === "down") w.state = "walk"; }
  function end(e) { const i = dolls.indexOf(e); if (i >= 0) dolls.splice(i, 1); if (e.row >= 0) LIVE.free(e.row); e.row = -1; e.w.doll = null; if (e.kind === "hero") Q.view(false); }

  // ───────── кадр ─────────
  function step(dt, near) {
    T += dt; blood = Math.max(0, blood - dt * 0.12); winter = Q.winter(); gather(dt); let fast = false; for (const h of hulls) if (h.sp > 0.4) { fast = true; break; }
    if (fast) {
      for (const p of Q.crowd().people) { if (p.dead || p.doll || (p.y || 0) > 0.5 || p.y < -1) continue; const dx = p.x - P.x, dz = p.z - P.z; if (abs(dx) < 62 && abs(dz) < 62) check(p, dt); }
      for (const n of npcs) if (!n.dead && !n.net && !n.doll && n.state !== "down" && n.rig && !n.b?.car && !n.b?.pass && abs(n.x - P.x) < 62 && abs(n.z - P.z) < 62) check(n, dt); if (!P.car && !P.doll && !X.inside()) check(P, dt);
    }
    if (!P.car && !P.doll && P.running && P.speed > 6.4) barge();
    let k = 0; for (const e of [...dolls]) { const w = e.w; if (w.dead && e.kind !== "hero") { end(e); continue; } if (e.st === "fall" && !e.d.asleep && e.kind !== "hero" && ++k > SOLVE) { e.d.v.fill(0); } move(e, dt); if (e.w.doll === e && near && !P.car && !P.doll && w.looted === false && e.st !== "rise") { const d = hyp(P.x - w.x, P.z - w.z); if (d < 16) Q.dots.add(w.x, 0.4, w.z, d, 14); if (d < 1.8) near(d, { title: Q.who(w), label: "Обыскать", fn: () => Q.frisk(w) }); } }
    LIVE.flush(Q.renderer);
  }
  // на полном бегу врезался в прохожего
  function barge() { const v0 = hyp(P.vx || 0, P.vz || 0), fx = v0 > 1 ? P.vx / v0 : -Math.sin(P.dir), fz = v0 > 1 ? P.vz / v0 : -Math.cos(P.dir); for (const L of [Q.crowd().people, npcs]) for (const w of L) { if (w.dead || w.doll || w.state === "down" || (w.y || 0) > 0.5 || w.kind === "parade" || w.gang || w.goon || w.thief || w.net) continue; const dx = w.x - P.x, dz = w.z - P.z, d = hyp(dx, dz); if (d > 0.72 || (dx * fx + dz * fz) / (d || 1) < 0.72 || w.dodge > T) continue; w.dodge = T + 2.5; say(any("thud", 3), { v: 0.4, rate: 1.15, x: w.x, z: w.z, ref: 5 }); const e = down(w, { v: [fx * 3.4, 0.7, fz * 3.4], lie: rnd(0.3, 1), quick: 1.6, self: true }); if (e) { push(e, { x: w.x, y: 1.25, z: w.z, v: [fx * 2.4, 0.2, fz * 2.4], rest: 0 }); if (w.cop) { X.addHeat(0.7); w.back = "chase"; } } if (Math.random() < 0.5) voice(w, 0.6, true); else setTimeout(() => curse(w), 700); P.stamina = Math.max(0, P.stamina - 7); Q.jolt(0.12, { nx: fx, ny: 0, nz: fz }); return; } }
  function move(e, dt) {
    const d = e.d, w = e.w; e.t += dt;
    if (e.st === "fall" || e.st === "lie") {
      d.hulls.length = 0; for (const h of hulls) { if (h.who === e.skip && e.t < (e.skipT || 0.9)) continue; const r = h.L / 2 + 2.2; if (abs(h.x - d.x[0]) > r || abs(h.z - d.x[2]) > r) continue; if (e.st === "lie") { if (h.sp < 0.5) continue; const [u, v] = local(h, d.x[0], d.x[2]); if (abs(u) > h.hw + 0.9 || abs(v) > h.L / 2 + 1) continue; again(e); } d.hulls.push({ ...h }); }
      if (e.st === "fall") {
        if (--e.wall <= 0) { e.wall = 4; const r = 1.3 + hyp(d.v[0], d.v[2]) * 0.09; d.segs = [...G.segsNear(d.x[0], d.x[2], r)]; d.posts = crash.round(d.x[0], d.x[2], r) || []; }
        rag.step(d, dt); if (d.bad) { broke(e); return; } rag.frames(d, dt); w.x = e.ox = d.T[0]; w.z = e.oz = d.T[2]; const q = d.hit; sounds(e, q);
        for (const h of d.hulls) { const b = h.who.body; if (b && !b.asleep && (h.jx || h.jz)) { b.vx += clamp(h.jx / b.m, -0.25, 0.25); b.vz += clamp(h.jz / b.m, -0.25, 0.25); } }
        if (hyp(d.v[0], d.v[2]) > 5 && e.t < 3) bowl(e); if (d.asleep || e.t > 14) { e.st = "lie"; d.v.fill(0); } if (e.row >= 0) lay(e);
      } else if (e.st === "lie") {
        e.rest += dt; if (e.rest > (e.then ? 0.04 : 0.25) && out(e, dt)) return; if (e.stay) return; const far = hyp(w.x - P.x, w.z - P.z); if (e.kind !== "hero" && !w.goon && !w.runner && far > 85 && e.rest > 6 && !Q.shown(w.x, w.z, 1.2, 1)) { if (e.kind === "crowd") { Q.crowd().release(w); end(e); } else { w.hp = null; w.state = "walk"; end(e); Q.respawn(w); } return; }
        if (e.rest < e.lie) return; if (e.kind === "hero" && e.then) { const f = e.then, b = rag.P, x = d.x; e.then = null; e.fade = 0.7; e.st = "gone"; e.k = 0; w.dir = Math.atan2(x[0] - x[b.NK * 3], x[2] - x[b.NK * 3 + 2]); Q.face(w.dir); rag.keep(d, [w.x, 0, w.z, w.dir]); f(); return; }
        if (!rag.rise(d, null, e.quick)) return; const r = d.root, to = X.collide(r[0], r[2], 0.36, null); d.rise.sx = to[0] - r[0]; d.rise.sz = to[1] - r[2]; e.st = "rise"; w.looted = true;
      }
      return;
    }
    if (e.st === "rise") { if (e.kind !== "hero") for (const h of hulls) { if (h.sp < 2 || abs(h.x - w.x) > h.L || abs(h.z - w.z) > h.L) continue; const [u, v] = local(h, w.x, w.z); if (abs(u) < h.hw + 0.25 && abs(v) < h.L / 2 + 0.3) { again(e); return; } } const ok = rag.riseStep(d, dt); w.x = e.ox = d.T[0]; w.z = e.oz = d.T[2]; if (e.row >= 0) lay(e); if (ok) { e.st = "end"; e.k = 0; stand(e); } return; }
    if (e.st === "end") { // встал: за треть секунды поза переходит в обычную
      e.k += dt / 0.38; if (e.kind === "crowd") { if (e.k >= 1) { end(e); return; } } else if (e.k >= 1) end(e); return;
    }
    if (e.st === "gone") { e.k = (e.k || 0) + dt / (e.fade || 0.6); if (e.k >= 1) end(e); }
  }
  // остался под машиной: выползает вбок. true — ещё под ней
  function out(e, dt) {
    const d = e.d, x = d.x, n = rag.P.NK * 3, k = rag.P.KL * 3, cx = (x[0] + x[n] + x[k]) / 3, cz = (x[2] + x[n + 2] + x[k + 2]) / 3; if (e.clear) return false;
    for (const h of hulls) { if (h.sp > 1.5 || abs(h.x - cx) > 4 || abs(h.z - cz) > 4) continue; const [u, v] = local(h, cx, cz); if (abs(u) > h.hw + 0.32 || abs(v) > h.L / 2 + 0.3) continue; e.side ||= Math.sign(u) || 1; const a = h.R[0] * e.side * dt * 1.7, b = h.R[2] * e.side * dt * 1.7; for (let i = 0; i < rag.N; i++) { x[i * 3] += a; x[i * 3 + 2] += b; d.p[i * 3] += a; d.p[i * 3 + 2] += b; } for (let i = 0; i < rag.NB; i++) { d.T[i * 3] += a; d.T[i * 3 + 2] += b; } e.w.x = e.ox = d.T[0]; e.w.z = e.oz = d.T[2]; if (e.row >= 0) lay(e); return true; }
    e.clear = true; return false;
  }
  // дальше он живёт сам
  function stand(e) {
    const d = e.d, w = e.w; w.x = d.root[0] + d.rise.sx; w.z = d.root[2] + d.rise.sz; w.dir = d.root[3]; w.dodge = T + 1.5; const r = [w.x, 0, w.z, w.dir]; rag.keep(d, r); if (e.kind === "hero") { P.moving = false; Q.face(P.dir); return; }
    const angry = Math.random() < 0.35 && e.hard < 2; if (e.kind === "npc") { w.hp = null; w.cool = w.cop ? 0.6 : 8; w.fallT = undefined; w.state = w.after || (w.cop && (w.back === "chase" || X.heat() >= 1) ? "chase" : w.gang || w.goon ? "walk" : angry ? "walk" : "flee"); w.after = null; w.t = rnd(3, 6); w.lane = null; w.e = null; Q.rose?.(w); if (w.rig) w.rig.an && (w.rig.an.x = null); }
    else { w.kind = "amb"; w.e = null; w.lane = null; w.clip = null; w.limp = e.hard ? performance.now() + 4e4 : 0; if (angry) { w.mode = "talk"; w.t = rnd(3, 6); w.dir2 = Math.atan2(-(P.x - w.x), -(P.z - w.z)); } else { w.mode = "flee"; w.t = rnd(2.5, 5); w.rush = e.hard ? 2.2 : 0; } }
    if (angry && T - matT > 3) { matT = T; curse(w); }
  }
  function broke(e) { const w = e.w; console.warn("[hapuga] кукла сломалась"); if (e.kind === "crowd") Q.crowd().release(w); else { w.state = "walk"; w.hp = null; } end(e); }
  function sounds(e, q) { if (q.v < 2.2 || e.t - e.thud < 0.13) return; e.thud = e.t; const v = clamp(q.v / 11, 0.12, 1), l = q.part === 6 ? 1.15 : 1; say(any("thud", 3), { v: v * (q.kind === "ground" ? 0.7 : 0.9) * l, rate: rnd(0.92, 1.18), x: q.x, z: q.z, ref: 5 }); if (q.kind === "wall" && q.v > 6) say("bump0", { v: v * 0.5, x: q.x, z: q.z, ref: 5 }); }
  // летящее тело сбивает тех, кто на пути
  function bowl(e) { const d = e.d, vx = d.v[0], vz = d.v[2]; for (const L of [Q.crowd().people, npcs]) for (const w of L) { if (w.dead || w.net || w.doll || w === e.w || w.state === "down" || (w.y || 0) > 0.5 || w.kind === "parade") continue; if (abs(w.x - d.x[0]) > 0.6 || abs(w.z - d.x[2]) > 0.6 || d.x[1] > 1.7) continue; w.dodge = T + 2; const n = down(w, { v: [vx * 0.45, 0.8, vz * 0.45], lie: rnd(1, 4), quick: 1.4 }); if (n) voice(w, 0.6, true); rag.kick(d, -vx * 0.25, 0, -vz * 0.25); return; } }
  // поза куклы — в таблицу толпы
  function lay(e) { rag.skin(e.d, LIVE.data, LIVE.at(e.row), e.ox, e.oz); }

  // ───────── взрыв ─────────
  function blast(x, z, r = 8, power = 1) {
    const all = [...Q.crowd().people.filter((p) => !p.dead && (p.y || 0) < 0.5), ...npcs.filter((n) => !n.dead && !n.net)]; if (!P.car && !X.inside()) all.push(P); let n = 0;
    for (const w of all) { const dx = w.x - x, dz = w.z - z, d = Math.max(0.4, hyp(dx, dz)); if (d > r) continue; const k = (1 - d / r) * power, v = [(dx / d) * (3 + k * 10), 2.4 + k * 5, (dz / d) * (3 + k * 10)]; if (w === P) { const e = heroDown({ v }); if (e) { e.hurt = [18 + k * 90, x, z, "взрыв"]; rag.spin(e.d, (dz / d) * 3, rnd(-2, 2), (-dx / d) * 3); } continue; } if (w.doll) { rag.kick(w.doll.d, v[0] * 0.6, v[1] * 0.6, v[2] * 0.6); again(w.doll); continue; } if (n > 16) continue; const e = down(w, { v, lie: k > 0.35 ? rnd(40, 60) : rnd(4, 9), hard: k > 0.35 ? 2 : 1 }); if (e) { n++; rag.spin(e.d, (dz / d) * rnd(1, 4), rnd(-3, 3), (-dx / d) * rnd(1, 4)); } }
    fear(x, z, 2); X.crowd?.scare?.(x, z, 34); if (n) X.addHeat(Math.min(1.5, 0.4 + n * 0.25));
  }

  // ───────── герой ─────────
  function heroDown(o = {}) { if (P.doll || P.car || P.knocked || X.inside() || X.paused()) return null; P.handsUp = false; Q.view(true); const e = down(P, { lie: 0.35, quick: 1.75, ...o }); if (!e) { Q.view(false); return null; } P.moving = P.running = false; aim.on = true; aim.x = P.x; aim.z = P.z; return e; }
  // шаг героя: удар списываем, когда тело уже летит. true — руки и ноги не слушаются
  function heroStep() { const e = P.doll; if (!e) return false; if (e.hurt && e.t > 0.12) { const h = e.hurt; e.hurt = null; X.guns.hurtPlayer(h[0], h[1], h[2], h[3]); } return e.st !== "end" && e.st !== "gone"; }
  // смерть подождёт, пока тело долетит
  const wait = (f) => { const e = P.doll; if (!e || e.st === "end" || e.st === "gone") return false; e.then = f; e.lie = Math.min(e.lie, 0.2); if (e.st === "rise") again(e); return true; };

  // ───────── картинка: модели (менты, банды, герой) ─────────
  // Обычная поза уже поставлена, кладём поверх неё куклу. true — корень переставлен
  function pose(w, h) {
    const e = w.doll; if (!e || !h) return false; const d = e.d; if (e.st === "end" || e.st === "gone") { const k = 1 - rag.smooth(e.k || 0); if (k > 0.01) { d.q.set(d.q0); for (let i = 0; i < 3; i++) d.hp[i] = d.p0[i]; rag.toRig(d, h, null, k); } return true; }
    const r = e.st === "rise" ? [d.T[0], 0, d.T[2], d.root[3]] : [d.T[0], 0, d.T[2], w.dir]; h.root.position.set(r[0], 0, r[2]); h.root.rotation.set(0, r[3], 0); rag.toRig(d, h, r); return true;
  }
  // толпа: обычное движение и кукла сливаются в конце подъёма
  function blend(p, clip, t) { const e = p.doll; if (!e || e.st !== "end") return false; rag.fade(e.d, [p.x, 0, p.z, p.dir], clip, t, rag.smooth(e.k)); e.ox = p.x; e.oz = p.z; lay(e); return true; }
  // за чем следит камера: тело летит рывками, взгляд плавно
  const aim = { on: false, x: 0, z: 0, k: 0 };
  function eye(dt) { const e = P.doll, on = !!e && e.st !== "gone"; if (!on && !aim.on) return null; const r = 1 - Math.exp(-dt * (on ? 9 : 14)); aim.x += (P.x - aim.x) * r; aim.z += (P.z - aim.z) * r; aim.k += ((on && e.st !== "end" ? 1 : 0) - aim.k) * (1 - Math.exp(-dt * 4)); if (!on && hyp(P.x - aim.x, P.z - aim.z) < 0.03 && aim.k < 0.02) aim.on = false; return aim; }
  // пуля или кулак: куда и с какой силой
  function blow(o, base) { const d = o.dir, k = o.k || 2.5; if (!d || !o.at) return base; return { ...base, v: [d.x * k * 0.35, 0.4, d.z * k * 0.35], at: { x: o.at.x, y: o.at.y, z: o.at.z, v: [d.x * k, d.y * k + 0.3, d.z * k], rest: 0.15 } }; }
  // попали в прохожего из толпы
  function shot(p, dmg, o = {}) {
    if (p.doll || p.dead) { if (p.doll && o.at) push(p.doll, blow(o, {}).at); return; } p.hp = (p.hp ?? 55) - dmg; voice(p, 0.8); if (p.hp > 0 && !o.stun) { free(p); p.mode = "flee"; p.t = 5; p.rush = 3; p.limp = performance.now() + 4e4; p.dir = Math.atan2(-(p.x - P.x), -(p.z - P.z)); fear(p.x, p.z, 0); return; }
    p.hp = null; const e = down(p, blow(o, { lie: o.stun || rnd(42, 60), hard: 2 })); if (!e) { const n = X.fallen(p); if (n) X.guns.hurtNpc(n, 999, o); return; } if (o.stun) X.zap?.man(e, true); fear(p.x, p.z, 1); X.addHeat(1.1); api.persist();
  }
  // лежит ли кто на полосе перед машиной
  const ahead = (c, fx, fz) => { for (const e of dolls) { const dx = e.w.x - c.x, dz = e.w.z - c.z, f = dx * fx + dz * fz; if (f > 0 && f < 9.5 && abs(dx * fz - dz * fx) < 1.7) return true; } return false; };
  function clear() { for (const e of [...dolls]) { if (e.kind === "crowd") Q.crowd().release(e.w); else if (e.kind === "npc") { e.w.state = "walk"; e.w.hp = null; } end(e); } P.doll = null; }
  return { rag, dolls, step, down, push, blow, shot, drop, blast, pose, blend, heroDown, heroStep, wait, eye, ahead, fear, clear, voice, curse, get T() { return T; } };
}
