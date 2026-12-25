// Новый год на Красной площади: кто катается, торгует и гуляет, прокат коньков, заезд на время, Деды Морозы и салют.
// Сама площадь (ёлка, лёд, домики, карусель) собрана в nyscene.js.
//
// createNewYear(X, { crowd, life, hour, dayNo, placeWalker, walkStep }) → { update(dt, now), acts(near), hud(), drawMap, ice(dt, mx, mz, run), on, deds, tree }
import { createSquare, rinkPath, inRink, PLAN, STALLS } from "./nyscene.js";
import { seasonOf, holidays } from "./season.js";

const TAU = Math.PI * 2, ICE = 0.08;
const rnd = (a, b) => a + Math.random() * (b - a), rndi = (a, b) => Math.floor(rnd(a, b + 1)), pickR = (a) => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// угол фасада ГУМа и поворот площади на карте
const AT = [113.6, -348.8], C0 = 0.748, S0 = 0.664;
const world = (x, z) => [AT[0] + x * C0 - z * S0, AT[1] + x * S0 + z * C0], local = (x, z) => { x -= AT[0]; z -= AT[1]; return [x * C0 + z * S0, -x * S0 + z * C0]; }, facing = (fx, fz) => Math.atan2(-(fx * C0 - fz * S0), -(fx * S0 + fz * C0));
const MID = world(150, 30), TREE = world(PLAN.tree.x, PLAN.tree.z);
// полосы на льду: отступ от борта, скорость, сколько человек; у борта новички
const LANES = [{ d: 1.35, v: 1.2, n: 8, novice: 1 }, { d: 3.3, v: 2.3, n: 12 }, { d: 5.1, v: 3.0, n: 11 }, { d: 6.9, v: 3.7, n: 8 }, { d: 8.5, v: 4.3, n: 6 }];
const COAT = [0x7a2a2a, 0x27405f, 0x3f4630, 0xb9b3a4, 0xd9d4ca, 0x6b3a4a, 0x5e626b, 0xa3201f, 0x2a5a6b, 0xc9a13a, 0x1f2633, 0x8c3f6a], WARM = { hot: [250, 30], sweet: [180, 18] };

export function createNewYear(X, { crowd, life, hour, dayNo, placeWalker, walkStep }) {
  const { THREE, scene, G, P, C, api, fmt } = X, K = crowd, solids = { off: true }, robbed = {};
  const calendar = () => holidays(), wanted = () => calendar() && seasonOf(C.settings).winter;
  let sq = null, on = false, folk = [], skaters = [], deds = [], lastH = hour(), salute = 0, tick = 0, rent = false, race = null, raceT = 0, lx = 1e9, lz = 0, fresh = 0, hello = 25;

  // ───────── полосы катка: точки через полметра ─────────
  const R0 = PLAN.rink, lanes = LANES.map((l) => {
    const hz = R0.hz - l.d, hx = R0.hx - l.d, r = l.novice ? Math.min(hz, R0.r - 0.6) : hz - 0.01, A = rinkPath({ hx, hz, r, gate: 0 }, 0.5), len = A[A.length - 1].s, n = Math.ceil(len / 0.5), T = new Float32Array((n + 1) * 4); let j = 0;
    for (let i = 0; i <= n; i++) { const s = Math.min(len, (i / n) * len); while (j < A.length - 2 && A[j + 1].s < s) j++; const a = A[j], b = A[j + 1], f = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0; T.set([a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, a.nx + (b.nx - a.nx) * f, a.nz + (b.nz - a.nz) * f], i * 4); } return { ...l, len, n, T };
  });
  function onLane(p) { const L = lanes[p.ln], u = (p.s / L.len) * L.n, i = Math.min(L.n - 1, Math.floor(u)), f = u - i, q = (k) => L.T[i * 4 + k] * (1 - f) + L.T[i * 4 + 4 + k] * f, nx = q(2), nz = q(3), l = Math.hypot(nx, nz) || 1, w = p.off + Math.sin(p.s * 0.31 + p.seed) * 0.28; [p.x, p.z] = world(R0.x + q(0) + (nx / l) * w, R0.z + q(1) + (nz / l) * w); p.dir = facing(nz / l, -nx / l); } // едут против часовой стрелки

  // ───────── площадь появляется и убирается ─────────
  function edges(list) { for (const e of G.edgesNear(MID[0], MID[1], 190, () => true)) { let hit = 0; for (let s = 0; s <= e.len; s += 5) { const p = G.along(e, s), [x, z] = local(p.x, p.z); if (x > -14 && x < 252 && z > 1 && z < 72) { hit = 1; break; } } if (!hit) continue; e.wkR = e.wkL = e.noWalk = undefined; e.shut = list && e.cl <= 9 ? true : undefined; } }
  function open() {
    if (!sq) {
      sq = createSquare(THREE, { TX: X.TX, neon: X.neon, leafM: X.art.leafM, figure: X.street.figure, envMap: X.cars3d.envMap }); sq.root.position.set(AT[0], 0, AT[1]); sq.root.rotation.y = -Math.atan2(S0, C0);
      X.cars3d.onEnv?.((e) => sq.root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.envMap) m.envMap = e; }));
      for (const s of sq.solids) G.addSeg(...world(s[0], s[1]), ...world(s[2], s[3]), Object.assign(Object.create(solids), { h: s[4], mh: 0 }));
      sq.glow = sq.lamps.map((l) => [...world(l[0], l[1]), l[2], l[3], l[4], l[5], l[6]]);
    }
    scene.add(sq.root); on = true; solids.off = false; X.glowExtra = sq.glow; G.shut = (x, z) => { const [a, b] = local(x, z); return a > -5 && a < 250 && b > 0 && b < 62 && sq.shut(a, b); }; edges(true);
    for (const c of X.traffic) if (c.e?.shut) c.x = c.z = 1e6; // чтобы никто не ехал по площади
  }
  function close() { clear(); for (const p of deds) K()?.release(p); deds = []; scene.remove(sq.root); on = false; solids.off = true; X.glowExtra = null; G.shut = null; edges(false); rent = false; race = null; }
  function clear() { const k = K(); for (const p of [...folk, ...skaters]) if (p.kind === "fair") k?.release(p); folk = []; skaters = []; for (const s of STALLS) s.man = null; }

  // ───────── люди ─────────
  const share = () => ({ low: 0.45, mid: 0.7 }[C.settings.gfx] || 1), awake = () => { const h = hour(); return h >= 9 || h < 2; };
  // чтобы никто не возникал на глазах
  const cam = new THREE.Vector3(), fwd = new THREE.Vector3(), seen = (x, z) => { const c = X.cam(); c.getWorldPosition(cam); c.getWorldDirection(fwd); const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); return !fresh && (d < 5 || (d < 85 && (dx * fwd.x + dz * fwd.z) / d > 0.45)); };
  function person(x, z, o = {}) { const w = world(x, z); if (o.sure !== 1 && seen(...w)) return null; const p = K().alloc({ kind: "fair", mode: "idle", ...o }); if (!p) return null; [p.x, p.z] = w; p.lx = p.x; p.lz = p.z; p.seed ??= rndi(0, 1e6); return p; }
  function skater(ln, s) {
    const k = X.crowdKit.FEST, f = Math.random() < 0.52, L = lanes[ln], p = K().alloc({ kind: "fair", mode: "skate", female: f, va: pickR(f ? k.f : k.m), top: pickR(COAT), shoes: f ? 0xf2f0ea : 0x17181b, novice: !!L.novice, h: f ? rnd(0.92, 1.0) : rnd(0.97, 1.06), w: f ? rnd(0.88, 0.96) : rnd(0.96, 1.08) }); if (!p) return null;
    p.ln = ln; p.s = s; p.off = rnd(-0.45, 0.45); p.seed = rndi(0, 1e6); p.y = ICE; onLane(p); p.lx = p.x; p.lz = p.z; if (seen(p.x, p.z)) { K().release(p); return null; } return p;
  }
  // где кто стоит: у прилавков, вокруг ёлки, у карусели и за бортом катка
  const spots = []; STALLS.forEach((q, i) => { const c = Math.cos(q.a), s = Math.sin(q.a), put = (x, z) => [q.x + x * c + z * s, q.z - x * s + z * c], n = i % 3 === 0 ? 3 : i % 3; for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.95 + rnd(-0.15, 0.15), z = 1.95 + (k % 2) * 0.35 + rnd(0, 0.2); spots.push({ p: put(x, z), f: [-s, -c], m: k ? pickR(["phone", "idle", "talk"]) : "idle" }); } });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rnd(-0.12, 0.12), r = PLAN.tree.r + rnd(1.3, 4.6); spots.push({ p: [PLAN.tree.x + Math.cos(a) * r, PLAN.tree.z + Math.sin(a) * r], f: [-Math.cos(a), -Math.sin(a)], m: pickR(["phone", "phone", "idle", "talk"]) }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, r = PLAN.wheel.r + rnd(1.0, 2.4); spots.push({ p: [PLAN.wheel.x + Math.cos(a) * r, PLAN.wheel.z + Math.sin(a) * r], f: [-Math.cos(a), -Math.sin(a)], m: pickR(["phone", "idle", "talk", "clap"]) }); }
  for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, x = -20 + i * 4 + rnd(-0.6, 0.6); if (s < 0 && Math.abs(x) < 3) continue; spots.push({ p: [R0.x + x, R0.z + s * (R0.hz + 0.55)], f: [0, -s], m: pickR(["idle", "phone", "talk"]) }); }
  const free = new Set(spots); // не занятые места
  function people(dt) {
    const k = K(), go = awake(), q = share(); if (!k) return;
    for (let i = folk.length - 1; i >= 0; i--) { const p = folk[i]; if (p.dead || p.kind !== "fair") { free.add(p.sp); folk.splice(i, 1); } else if (!go && !seen(p.x, p.z)) { k.release(p); free.add(p.sp); folk.splice(i, 1); } }
    if (go) {
      for (let t = 0; t < 6 && free.size && folk.length < spots.length * q; t++) { const sp = pickR([...free]), p = person(...sp.p, { mode: sp.m }); if (!p) continue; p.dir = facing(...sp.f) + rnd(-0.25, 0.25); p.sp = sp; free.delete(sp); folk.push(p); }
      LANES.forEach((L, i) => { const have = skaters.filter((p) => p.ln === i), n = Math.round(L.n * q); if (have.length >= n) return; const s = rnd(0, lanes[i].len), gap = lanes[i].len / L.n * 0.6; if (have.every((p) => { const d = Math.abs(p.s - s); return Math.min(d, lanes[i].len - d) > gap; })) { const p = skater(i, s); if (p) skaters.push(p); } });
    }
    // продавцы: стоят за прилавком, при стрельбе ныряют под него
    for (const s of STALLS) {
      if (s.man && (s.man.dead || s.man.kind !== "fair")) s.man = null; if (!s.man && go) { const c = Math.cos(s.a), n = Math.sin(s.a), p = person(s.x - n * 0.25, s.z - c * 0.25, { mode: "idle" }); if (p) { p.dir = facing(n, c); p.y = 0.12; p.clerk = s; p.home = p.dir; s.man = p; } }
      const m = s.man; if (m) { if (!go && !seen(m.x, m.z)) { k.release(m); s.man = null; continue; } if (m.mode === "flee") { m.duck = 9; m.mode = "idle"; } m.dir = m.home; m.duck = Math.max(0, (m.duck || 0) - dt); m.y += ((m.duck > 0 ? -0.72 : 0.12) - m.y) * Math.min(1, dt * 7); }
    }
  }
  function skate(dt, now) {
    const go = awake();
    for (let i = skaters.length - 1; i >= 0; i--) {
      const p = skaters[i], L = lanes[p.ln]; if (p.dead || p.kind !== "fair" || (!go && !seen(p.x, p.z))) { if (!p.dead && p.kind === "fair") K().release(p); skaters.splice(i, 1); continue; }
      if (p.mode === "flee") { p.panic = 5; p.mode = "skate"; } p.panic = Math.max(0, (p.panic || 0) - dt); p.s -= L.v * (1 + 0.07 * Math.sin(now * 0.0006 + p.seed)) * (p.panic ? 1.5 : 1) * dt; if (p.s < 0) p.s += L.len; const x = p.x, z = p.z; onLane(p);
      if (P.car === null && Math.hypot(p.x - P.x, p.z - P.z) < 0.7) { p.s += L.v * dt; p.x = x; p.z = z; } // не проезжает сквозь тебя
    }
  }

  // ───────── Деды Морозы: добрые дарят мелочь, ряженые воры тянут налик ─────────
  const dist = (a) => Math.hypot(a.x - P.x, a.z - P.z);
  function santas(dt, k) {
    while (deds.length < 7) {
      const i = deds.length, girl = i === 1, p = k.alloc({ kind: "ded", female: girl, va: girl ? X.crowdKit.FEST.sneg : X.crowdKit.FEST.ded, h: girl ? 0.97 : 1.05, w: girl ? 0.94 : 1.2, look: { pants: girl ? 0xd9d4ca : 0x5a1a1a, hair: girl ? 0xa07e50 : 0xd8d6d0, shoes: 0xe9e6df } }); if (!p) break; p.seed = rndi(0, 1e6);
      if (i < 2) { [p.x, p.z] = world(PLAN.tree.x - 9.2, PLAN.tree.z - 1.1 + i * 1.5); p.dir = facing(-1, 0); p.fixed = true; p.mode = i ? "cheer" : "idle"; p.thief = false; } else { p.thief = Math.random() < 0.4; if (!placeWalker(p, 20, 110)) { k.release(p); break; } } p.gave = false; p.robbed = 0; deds.push(p);
    }
    for (const p of deds) {
      const d = dist(p); if (p.fixed) { if (p.mode === "flee") p.mode = "idle"; continue; }
      if (p.state === "run") {
        const dx = p.x - P.x, dz = p.z - P.z, l = Math.hypot(dx, dz) || 1; [p.x, p.z] = X.collide(p.x + (dx / l) * 5.2 * dt, p.z + (dz / l) * 5.2 * dt, 0.3, p); p.dir = Math.atan2(dx, dz) + Math.PI; p.mode = "run"; p.t -= dt;
        if (p.t <= 0 || d > 120) { api.toast("Ряженый Дед Мороз ушёл с твоими деньгами", 1800); p.state = null; p.robbed = 0; placeWalker(p, 60, 110); } continue;
      }
      if (d > 140) { placeWalker(p, 40, 110); continue; } walkStep(p, dt);
      if (p.thief && !P.car && d < 1.3 && C.cash > 200 && !p.robbed) { const v = Math.min(2000, Math.round(C.cash * 0.08)); C.cash -= v; p.robbed = v; p.state = "run"; p.t = 30; api.sfx.hit(); api.toast(`Дед Мороз вытащил у тебя ${fmt(v)}! Догони`, 2200); }
    }
  }

  // ───────── свой выход на лёд ─────────
  let vx = 0, vz = 0, w = 0; const at = [0, 0];
  // герой на льду: с коньками едет с накатом, без них скользит. Возвращает сдвиг за кадр или null, если он не на льду
  function ice(dt, mx, mz, run) {
    if (!on || P.car || !inRink(...local(P.x, P.z), -0.15)) { vx = vz = 0; return null; }
    const push = Math.hypot(mx, mz), top = rent ? (run ? 9 : 6) : 2.2, acc = (rent ? (run ? 7 : 5) : 5) * dt; if (push > 0.08) { const tx = (mx / push) * top * Math.min(1, push), tz = (mz / push) * top * Math.min(1, push), dx = tx - vx, dz = tz - vz, l = Math.hypot(dx, dz); if (l > 1e-4) { const k = Math.min(1, acc / l); vx += dx * k; vz += dz * k; } } else { const s = Math.hypot(vx, vz), k = s > 0 ? Math.max(0, 1 - ((rent ? 0.7 : 1.6) * dt) / s) : 0; vx *= k; vz *= k; }
    at[0] = vx * dt; at[1] = vz * dt; return at;
  }
  // после столкновения с бортом скорость гаснет
  function slid(dx, dz, dt) { if (dt > 0) { const x = dx / dt, z = dz / dt; if (Math.hypot(x - vx, z - vz) > 0.4) { vx = x * 0.7; vz = z * 0.7; } } return Math.hypot(vx, vz); }
  function body(dt) {
    const h = X.hero(), here = on && rent && !P.car && !X.inside() && inRink(...local(P.x, P.z), -0.15); w = clamp(w + (here ? dt : -dt) * 4, 0, 1); if (h) { h.skate = w; h.push = P.moving && here ? 1 : 0; h.iceSpeed = Math.hypot(vx, vz); h.iceVx = vx; h.iceVz = vz; X.people.blades?.(h, w > 0.5); }
  }

  // ───────── заезд на время: два круга ─────────
  const PRIZE = [[36, 9000], [46, 4500], [60, 2000]];
  function startRace() { if (C.cash < 1000) { api.toast("Нужна тысяча на взнос", 1300); return; } C.cash -= 1000; race = { t: 0, a: 0, last: null, ready: true }; api.toast("Два круга против часовой стрелки. Время пойдёт, когда тронешься", 2600); }
  function updRace(dt) {
    raceT = Math.max(0, raceT - dt); if (!race) return; const [x, z] = local(P.x, P.z), u = (x - R0.x) / R0.hx, v = (z - R0.z) / R0.hz, r = Math.max(Math.abs(u), Math.abs(v)), a = Math.atan2(v, u); if (P.car || !inRink(x, z, 1.5)) { if (!race.ready) { race = null; api.toast("Ушёл со льда, заезд не засчитан", 1600); } return; }
    if (race.last !== null && r > 0.45) { let d = race.last - a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; race.a += d; } race.last = a; if (race.ready && Math.hypot(vx, vz) > 0.8) race.ready = false; if (!race.ready) race.t += dt;
    if (race.a >= TAU * 2) { const t = race.t, w0 = PRIZE.find((q) => t <= q[0]); race = null; raceT = 180; if (w0) { C.cash += w0[1]; api.sfx.big(); api.toast(`Два круга за ${t.toFixed(1)} с. Приз ${fmt(w0[1])}`, 2600); life()?.gainXp?.(120); } else { api.sfx.hit(); api.toast(`Два круга за ${t.toFixed(1)} с. Приз дают быстрее минуты`, 2200); } api.persist(); }
    else if (race.t > 120) { race = null; api.toast("Время вышло", 1400); }
  }

  // ───────── что можно сделать рядом ─────────
  function acts(near) {
    if (!on || P.car) return; const [x, z] = local(P.x, P.z);
    for (const p of deds) {
      const d = dist(p); if (p.state === "run" && d < 1.6) near(d - 0.3, { label: "Сорвать бороду", fn: () => { const back = p.robbed + 500; C.cash += back; p.state = null; p.robbed = 0; p.thief = false; api.sfx.big(); api.toast(`Сорвал бороду, а под ней пацан с Таганки. Вернул своё и ещё 500: +${fmt(back)}`, 2200); placeWalker(p, 60, 110); } });
      else if (!p.thief && !p.gave && d < 1.8) near(d, { label: p.female ? "Взять подарок у Снегурочки" : "Взять подарок у Деда Мороза", fn: () => { p.gave = true; if (Math.random() < 0.5) { X.addItem?.(pickR(["energy", "cap", "smoke"])); api.toast("В мешке нашлось кое-что для тебя. Смотри в сумке", 1800); } else { const v = rndi(100, 400); C.cash += v; api.toast(`${p.female ? "Снегурочка дала" : "Дед Мороз дал"} конверт: +${v}`, 1600); } api.sfx.coin(); } });
    }
    if (x < 70 || x > 230 || z < 0 || z > 60) return;
    for (const s of STALLS) {
      const dx = x - s.x, dz = z - s.z, c = Math.cos(s.a), n = Math.sin(s.a), a = dx * c - dz * n, b = dx * n + dz * c, W2 = s.w / 2; if (b < 1.1 || b > 3.3 || Math.abs(a) > W2 + 0.2) continue; const d = b - 2.8 + Math.abs(a) * 0.3, day = dayNo(); // у прилавка сначала ларёк, потом карманы толпы
      if (X.guns?.aiming?.() && robbed[s.n] !== day && s.man) { near(d - 2, { label: `Выгрести кассу: ${s.name}`, hold: 1.6, fn: () => { robbed[s.n] = day; const v = rndi(4000, 11000); C.cash += v; if (s.man) s.man.duck = 14; X.addHeat(1.7); X.alertCops?.(45); K() && X.crowd.scare?.(P.x, P.z, 24); api.sfx.big(); api.toast(`Касса ларька: +${fmt(v)}`, 1600); X.event?.("holdup"); api.persist(); } }); return; }
      if (!s.man || s.man.duck > 0) { near(d, { label: s.man ? "Продавец спрятался" : "Закрыто до 9:00", fn: () => {} }); return; }
      if (s.kind === "skate") {
        if (!rent) near(d, { label: "Взять коньки за 500", fn: () => { if (C.cash < 500) { api.toast("Не хватает денег", 1100); return; } C.cash -= 500; rent = true; api.sfx.coin(); api.toast("Коньки твои до конца вечера. Калитка напротив, наденутся сами", 2400); } });
        else if (!race && raceT <= 0) near(d, { label: "Заезд на время, взнос 1000", fn: startRace }); else if (!race) near(d, { label: `Следующий заезд через ${Math.ceil(raceT)} с`, fn: () => {} });
      } else if (WARM[s.kind]) { const [cost, hp] = WARM[s.kind]; near(d, { label: `${s.name}: ${cost}`, fn: () => { if (C.cash < cost) { api.toast("Не хватает денег", 1100); return; } C.cash -= cost; C.hp = Math.min(100, C.hp + hp); P.stamina = 100; if (s.kind === "hot") P.boost = Math.max(P.boost || 0, 12); api.sfx.coin(); api.toast(s.kind === "hot" ? "Согрелся, ноги сами несут" : "Вкусно, сил прибавилось", 1300); } }); }
      else if (s.kind === "wear") near(d, { label: "Вязаная маска: 900", fn: () => { if (C.cash < 900) { api.toast("Не хватает денег", 1100); return; } if (!X.bag.add("mask")) { api.toast("В сумке нет места", 1200); return; } C.cash -= 900; api.sfx.coin(); api.toast("Маска в сумке. В ней тебя не запомнят", 1500); } });
      else near(d, { label: `${s.name}: взять на удачу за 1000`, fn: () => { if (C.cash < 1000) { api.toast("Не хватает денег", 1100); return; } C.cash -= 1000; const r = Math.random(), v = r < 0.05 ? 7000 : r < 0.25 ? 2000 : 0; C.cash += v; v ? api.sfx.big() : api.sfx.coin(); api.toast(v ? `Внутри свёрнутые купюры: +${fmt(v)}` : "Внутри пусто, зато красивая", 1500); } });
      return;
    }
  }

  // ───────── кадр ─────────
  function update(dt, now) {
    if ((tick -= dt) <= 0) { tick = 1; const want = wanted(); if (want !== on) want ? open() : close(); } if (!on) return;
    // первый раз за праздники: сказать, что площадь открылась
    if (C.nySeen !== true && (hello -= dt) <= 0) { C.nySeen = true; X.news?.("На Красной площади ёлка, каток и ярмарка"); if (!X.busy?.()) api.toast("На Красной площади ёлка, каток и ярмарка. Место есть на карте", 3200); api.persist(); }
    const far = Math.hypot(MID[0] - P.x, MID[1] - P.z), k = K(); sq.root.visible = far < 900; if (far < 900) sq.update(dt, X.neon.lit, far);
    // только что оказался здесь (загрузка, такси, телепорт): все уже на местах
    fresh = Math.hypot(P.x - lx, P.z - lz) > 25 ? 1 : 0; lx = P.x; lz = P.z;
    if (k) { if (far < 270) { for (let i = 0; i < (fresh ? 60 : 1); i++) people(i ? 0 : dt); fresh = 0; skate(dt, now); } else if (far > 320 && (folk.length || skaters.length)) { clear(); for (const s of spots) free.add(s); } santas(dt, k); } body(dt); updRace(dt);
    // полночь: салют над Кремлём
    const h = hour(); if (lastH > 23 && h < 1) { salute = 40; if (far < 1500) { api.toast("Полночь. Салют над Кремлём!", 2400); X.news?.("В полночь над Кремлём салют"); } } lastH = h;
    if (salute > 0) { salute -= dt; if (far < 1500 && Math.random() < dt * 3) k?.firework(TREE[0] + rnd(-60, 60), rnd(40, 75), TREE[1] + rnd(-60, 60)); }
  }
  const hud = () => { for (const p of deds) if (p.state === "run") return ["Ряженый Дед Мороз с твоими деньгами", `Догони и сорви бороду, ${Math.ceil(p.t)} с`]; if (race) return race.ready ? ["Заезд на время", "Выезжай на лёд через калитку и держись ближе к бортам"] : [`Заезд: круг ${Math.min(2, Math.floor(Math.max(0, race.a) / TAU) + 1)} из 2`, `${race.t.toFixed(1)} с. Приз быстрее 60 с, большой быстрее 36 с`]; return null; };
  function drawMap(c, mx, mz) { if (!on) return; c.fillStyle = "#3fd66a"; c.beginPath(); c.arc(mx(TREE[0]), mz(TREE[1]), 6, 0, TAU); c.fill(); for (const p of deds) if (p.state === "run") { c.fillStyle = "#ffcc00"; c.fillRect(mx(p.x) - 4, mz(p.z) - 4, 8, 8); } }
  // где взять коньки: сюда ведёт метка на карте
  const RENT = (() => { const s = STALLS.find((q) => q.kind === "skate") || STALLS[0]; return world(s.x + Math.sin(s.a) * 3, s.z + Math.cos(s.a) * 3); })();
  if (wanted()) open();
  return { update, acts, hud, drawMap, ice, slid, calendar, get on() { return on; }, get deds() { return deds; }, get skaters() { return skaters; }, get folk() { return folk; }, get square() { return sq; }, tree: TREE, gate: RENT, world, local, get rent() { return rent; }, set rent(v) { rent = v; }, startRace };
}
