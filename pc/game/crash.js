// Аварии: связывает машины игры с физикой из physics.js. Тело есть только у тех, кто рядом и кого задело: твоя тачка, менты в погоне,
// помятые водители. Остальные едут по полосе как ехали и получают тело в миг удара.
//
// createCrash(THREE, Q) → { drive, step, pose, take, drop, chase, traffic, block, … }: Q — всё, что нужно от города (city.js)
import { createPhysics } from "./physics.js";
import { handle, wheel, winter } from "./handling.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), abs = Math.abs, hyp = Math.hypot, TAU = Math.PI * 2;
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
export const LIFT = 0.045; // асфальт чуть выше нуля: колёса стоят на нём, а не в нём
const REAR = new Set(["kopeyka", "bmw", "merin", "porsche", "lambo", "ferrari", "rolls", "maybach"]); // задний привод

export function createCrash(THREE, Q) {
  const { P, G, api, cars3d } = Q, rnd = (a, b) => a + Math.random() * (b - a);
  const spec = (c) => Q.CAR_SPECS[c.g?.userData.shape] || Q.CAR_SPECS.sedan;
  const live = new Set(), extra = new Set(), loose = []; // с телом; чужие списки (гонщики, кортежи); настоящие вместо нарисованных у тротуара
  let skid = 0, list = [], listT = 0, fx = null, ped = null, props = null, T = 0;

  // ───────── деревья и фонари: по сетке 16 м, собираем, когда кто-то подъехал ─────────
  const CELL = 16;
  function roundOf(t) {
    if (t.rnd) return t.rnd; const M = (t.rnd = new Map()), add = (o) => { const k = Math.floor(o.x / CELL) * 65536 + Math.floor(o.z / CELL); let l = M.get(k); if (!l) M.set(k, (l = [])); l.push(o); };
    for (const q of t.tree) add({ x: q[0], z: q[1], r: 0.17 + ((q[2] >> 2) % 5) * 0.03, h: 6, tree: q, soft: 1 }); for (const o of t.posts || []) add(o); return M;
  }
  const out = [];
  function round(x, z, r) {
    out.length = 0; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const t = G.tileAt((i + 0.5) * CELL, (j + 0.5) * CELL), l = t && roundOf(t).get(i * 65536 + j); if (l) for (const o of l) if (!o.off) out.push(o); } return out.length ? out.slice() : null;
  }
  // фонари знает тот, кто их рисует (citymesh.js): он и отдаёт список на квартал
  function posts(t, L) { t.posts = L; t.rnd = null; }

  // ───────── кто рядом без тела ─────────
  const shown = (c) => c && !c.body && !c.off && c.g && c.g.visible !== false && c.g.parent;
  function gather() {
    list.length = 0; const R = 90, near = (c) => { if (shown(c) && c !== P.car && abs(c.x - P.x) < R && abs(c.z - P.z) < R) { if (!c.L) { const S = spec(c); c.L = c.bike ? 2.1 : S.L; c.W = c.bike ? 0.7 : S.Wd; } list.push(c); } };
    for (const c of Q.traffic) near(c); for (const c of Q.cars) near(c); for (const c of Q.pcars) near(c); for (const c of extra) near(c); for (const c of loose) near(c); for (const c of Q.still()) near(c); near(Q.ownCar()); near(Q.rentC());
  }
  const pick = [];
  function near(b, r) { pick.length = 0; for (const c of list) if (!c.body && abs(c.x - b.x) < r && abs(c.z - b.z) < r) pick.push(c); return pick; }

  const phys = createPhysics({ ramps: Q.ramps.near, roof: G.roof, splash: (b) => { const c = b.who; if (!c?.g) return; fx?.plunge(b.x, b.z, -b.vy); Q.splash?.(c); }, segs: G.segsNear, round, near, wet: G.wet, wake: (c0, by) => { const c = real(c0); if (!c) return; const b = take(c, c.v ?? (c.cop ? 6 : 0)); if (c.spot || Q.cars.includes(c)) { c.alarm = rnd(6, 10); loud.add(c); } b.asleep = false; if (by.who === P.car) c.byMe = T; Q.woke?.(c); }, snap: (o, b, v) => (props ? props.snap(o, b, v) : false) });
  const axes = new Map(), loud = new Set(), real = (c) => (c.still ? Q.unpark(c) : c); // нарисованную у тротуара машину меняем на настоящую
  function dims(S) { let q = axes.get(S.id); if (!q) { const F = cars3d.shape(S); axes.set(S.id, (q = { L: S.L, W: S.Wd, h: F.q.h, gc: S.gc, wr: S.wr, ax: [F.z(F.q.a[0]), F.z(F.q.a[1])], top: F.top, F })); } return q; }
  function take(c, v = 0) {
    if (c.body) return c.body; const S = spec(c), q = c.bike ? { L: 2.05, W: 0.66, h: 1.15, gc: 0.22, wr: 0.32, ax: [-0.72, 0.7], mass: c.bike === "moto" ? 290 : 110 } : dims(S), sp = c.speed || S.speed || 15;
    const b = phys.car({ ...q, x: c.x, z: c.z, dir: c.dir, v, top: sp, acc: c.bike ? 9 : 5.6 + (sp - 11) * 0.62, rwd: REAR.has(S.id), who: c }); b.upright = !!c.bike; c.body = b; c.hp ??= 100; c.g.userData.body = b; live.add(c); return b;
  }
  function drop(c) { const b = c.body; if (!b) return; phys.remove(b); live.delete(c); c.body = null; if (c.g) c.g.userData.body = null; c.v = 0; }
  function forget(c) { drop(c); c.hp = 100; c.wreck = c.free = c.fire = c.fled = c.zap = 0; c.wait = 0; c.boom = null; c.g?.userData.fix?.(); const i = loose.indexOf(c); if (i >= 0) { loose.splice(i, 1); c.g.parent?.remove(c.g); Q.repark(c); } }

  // ───────── твой руль ─────────
  let was = { x: 0, z: 0, cv: 0, c: null };
  // закись: горит, пока держишь Shift, потом сама накапливается
  function nitro(c, T, gas) {
    const dt = Math.min(0.05, Q.dt()), on = T.nos > 0 && Q.nos() && gas > 0.2 && (P.nos ?? 1) > (P.burn ? 0 : 0.12) && !P.locked; if (!T.nos) { P.nosMax = 0; P.burn = false; return false; }
    if (on && !P.burn) Q.whoosh?.(c); P.burn = on; P.nosMax = T.nos; P.nos = Math.max(0, Math.min(1, (P.nos ?? 1) + (on ? -dt / T.nos : dt / 13))); if (on) Q.flame?.(c); return on;
  }
  const stiff = (b, k) => { const r = k / (b.stf || 1); if (r === 1) return; b.stf = k; b.ks *= r; b.sag /= r; b.cs *= Math.sqrt(r); }; // пружины жёстче или мягче, высота та же
  // soft: руль с геймпада, он и так плавный
  function drive(gas, steer, hand, soft) {
    const c = P.car, b = take(c), moved = was.c === c && (abs(P.x - was.x) + abs(P.z - was.z) > 0.03); if (was.c !== c) { b.asleep = false; was.c = c; b.wh = b.drift = 0; } else if (moved) { const v = b.vf, far = abs(P.x - was.x) + abs(P.z - was.z) > 6; phys.put(b, P.x, P.z, P.dir); if (!far && P.cv === was.cv) { b.vx = -Math.sin(P.dir) * v; b.vz = -Math.cos(P.dir) * v; } }
    if (P.cv !== was.cv) { const k = was.cv ? clamp(P.cv / was.cv, -1, 1) : 0; b.vx *= k; b.vz *= k; } // остановили снаружи: кортеж, перекрытый мост
    b.firm = true; b.tc = 1; b.dead = c.hp <= 0; const T = Q.tune(c), K = handle(c.bike || spec(c).id, T, c.look), N = nitro(c, T, gas); b.aero = K.aero; stiff(b, T.stiff || 1); b.brk = T.brk; b.acc0 ??= b.acc; b.acc = b.acc0 * T.acc * (N ? 1.45 : 1); b.top = (c.speed || 15) * T.top * (N ? 1.15 : 1) * Q.carMul() * (c.hp < 25 ? 0.62 : c.hp < 50 ? 0.85 : 1); b.grip = winter(Q.grip()) * T.grip * K.grip * (c.flat && !(T.armor >= 1) ? 0.75 : 1); b.gas = gas; b.hand = hand; wheel(b, steer, Math.min(0.05, Q.dt()), K.h, soft, Q.helm()); if (gas || steer || hand) phys.wakeUp(b);
  }
  function sync(c) { const b = c.body; c.x = b.x; c.z = b.z; c.dir = b.dir; c.v = b.vf; }

  // ───────── водитель после аварии: посидел, пришёл в себя, вернулся на полосу ─────────
  function recover(c, dt) {
    const b = c.body; b.grip = Q.grip(); if (c.zap && c.hp > 0 && !c.fire) { b.dead = false; b.gas = b.vf > 0.6 ? -0.5 : 0; b.steer = 0; b.hand = b.vf < 1.2; return; } if (c.hp <= 0 || c.fire || c.fled) { b.gas = b.steer = 0; b.dead = true; return; } b.dead = false; c.wait = Math.max(0, (c.wait || 0) - dt); if (c.wait > 0 || b.up < 0.7) { b.gas = b.steer = 0; b.hand = c.wait > 0.5; if (b.up < 0.7 && b.asleep) c.lay = (c.lay || 0) + dt; return; } b.hand = false;
    if (!c.e || (c.snapT = (c.snapT || 0) - dt) <= 0) { const h = G.nearestEdge(c.x, c.z, Q.carRoad, 60); c.snapT = 1.2; if (!h) { c.fled = 1; return; } const p = G.along(h.e, h.s), al = -Math.sin(c.dir) * p.dx - Math.cos(c.dir) * p.dz; c.e = h.e; c.s = h.s; c.fwd = h.e.oneway ? true : al >= 0; c.rs = 1; c.legs = 0; }
    const [ax, az, hx, hz] = Q.aim(c, Q.laneOff(c.e)), side = (c.x - ax) * -hz + (c.z - az) * hx, head = Math.atan2(-hx, -hz), off = abs(wrap(head - c.dir)); if (abs(side) < 0.7 && off < 0.22 && b.vf > 1.5 && b.slip < 0.2) { const v = b.vf; drop(c); c.v = v; c.free = 0; return; }
    const L = clamp(abs(side) * 1.4 + 4, 5, 11), want = Math.atan2(-(ax + hx * L - c.x), -(az + hz * L - c.z)), err = wrap(want - c.dir); phys.wakeUp(b); b.top = abs(err) > 0.8 ? 3.2 : 6.5;
    if (c.rev > 0) { c.rev -= dt; b.gas = -0.7; b.steer = clamp(err * 1.6, -1, 1); return; } b.steer = clamp(-err * 1.7, -1, 1); b.gas = blocked(c, 5.4) ? 0 : 1; if (abs(b.vf) < 0.5 && b.gas) { c.stuck = (c.stuck || 0) + dt; if (c.stuck > 1.3) { c.stuck = 0; c.rev = rnd(0.9, 1.5); if ((c.tries = (c.tries || 0) + 1) > 6) { c.fled = 1; c.tries = 0; } } } else c.stuck = 0;
  }
  // есть ли кто прямо перед носом
  function blocked(c, far) { const fx1 = -Math.sin(c.dir), fz = -Math.cos(c.dir), hit = (x, z) => { const dx = x - c.x, dz = z - c.z, f = dx * fx1 + dz * fz; return f > 0.5 && f < far && abs(dx * fz - dz * fx1) < 1.5; }; if (hit(P.x, P.z)) return true; for (const o of live) if (o !== c && hit(o.x, o.z)) return true; for (const o of list) if (o !== c && !o.body && hit(o.x, o.z)) return true; return false; }
  // свободна ли прямая до точки: гонщики смотрят, с какой стороны обойти
  function open(c, tx, tz) { const dx = tx - c.x, dz = tz - c.z, L = hyp(dx, dz) || 1, ux = dx / L, uz = dz / L, hit = (o) => { const ex = o.x - c.x, ez = o.z - c.z, f = ex * ux + ez * uz; return f > 1.5 && f < L + 3 && abs(ex * uz - ez * ux) < 2.2; }; for (const o of live) if (o !== c && hit(o)) return false; for (const o of list) if (o !== c && !o.body && hit(o)) return false; return true; }
  // вызывает поток машин: true — машина занята своим делом, по полосе её не ведём
  function traffic(c, dt) {
    if (c.body) { c.free = 1; recover(c, dt); return true; }
    if (c.wreck) { c.v = 0; return true; } return false;
  }

  // ───────── погоня: менты рулят по-настоящему, таранят и застревают ─────────
  function chase(pc, tx, tz, sp, dt, ram) {
    const b = take(pc, pc.v || 8); if (pc.hp <= 0) { b.gas = b.steer = 0; b.dead = true; return false; } b.dead = false; b.firm = true; b.tc = 0.5; b.grip = Math.min(1, Q.grip() + 0.1); b.acc = 10; b.hand = false; phys.wakeUp(b);
    if (b.up < 0.6) { b.gas = 0; pc.lay = (pc.lay || 0) + dt; if (pc.lay > 6) { pc.lay = 0; phys.right(b); } return true; } pc.lay = 0;
    const dx = tx - pc.x, dz = tz - pc.z, d = hyp(dx, dz), err = wrap(Math.atan2(-dx, -dz) - pc.dir), a = abs(err); if (pc.rev > 0) { pc.rev -= dt; b.gas = -1; b.top = 6; b.steer = clamp(err * 2.2, -1, 1) * (pc.revS || 1); return true; }
    if (a > 2.1 && d < 16 && b.vf < 5) { pc.rev = 0.8; pc.revS = 1; return true; } b.steer = clamp(-err * 2, -1, 1); b.top = sp * (a > 1.1 ? 0.42 : a > 0.5 ? 0.66 : 1); b.gas = 1; if (a > 0.7 && b.vf > 9) b.gas = -0.7; if (!ram && blocked(pc, 5) && b.vf > 3) b.gas = -0.4;
    if (abs(b.vf) < 0.6) { pc.stuck = (pc.stuck || 0) + dt; if (pc.stuck > 0.9) { pc.stuck = 0; pc.rev = rnd(0.7, 1.4); pc.revS = Math.random() < 0.75 ? 1 : -1; } } else pc.stuck = Math.max(0, (pc.stuck || 0) - dt); return true;
  }
  const halt = (c) => { if (c.body) { c.body.gas = c.body.vf > 0.5 ? -0.9 : 0; c.body.steer = 0; } };

  // ───────── кадр ─────────
  function step(dt) {
    T += dt; if ((listT -= dt) <= 0) { listT = 0.2; gather(); } if (P.car && !P.car.body && !P.car.net) take(P.car); if (!live.size && !phys.bodies.length) { skid = 0; for (const c of list) if (c.fire || c.hp < 39) { fx?.car(c, dt); if (c.fire) burn(c, dt); } return; }
    for (let i = loose.length - 1; i >= 0; i--) if (hyp(loose[i].x - P.x, loose[i].z - P.z) > 170) forget(loose[i]);
    phys.step(dt); for (const c of loud) { if ((c.alarm -= dt) <= 0 || c.hp <= 0) { loud.delete(c); continue; } if ((c.beep = (c.beep || 0) - dt) <= 0) { c.beep = 0.56; c.tick = !c.tick; Q.alarm(c, c.tick); } }
    let sk = 0; for (const c of [...live]) { const b = c.body; if (!b) continue; sync(c); if (b.land) landed(c, b); if (b.sunk > 2.4) { fish(c, b); continue; } if (b.hits.size) hits(c, b, dt); if (c.fire) burn(c, dt); if (!b.asleep && fx) { const q = fx.tyres(c, b, dt, c === P.car) || 0; sk = Math.max(sk, q * clamp(1.15 - hyp(c.x - P.x, c.z - P.z) / 50, 0, 1)); } } skid += (sk - skid) * Math.min(1, dt * 12);
    if (P.car?.body) { const b = P.car.body; P.x = b.x; P.z = b.z; P.dir = b.dir; P.cv = b.vf; P.steer = (P.steer || 0) + (b.steer - (P.steer || 0)) * Math.min(1, dt * 14); P.moving = hyp(b.vx, b.vz) > 0.3; P.gas = Math.min(1, abs(b.gas)); was.x = P.x; was.z = P.z; was.cv = P.cv; } else was.c = null;
    for (const c of [...live]) {
      const b = c.body; if (!b || c === P.car) continue; b.firm = c.state === "chase"; const far = hyp(c.x - P.x, c.z - P.z); if (far > 170) { const was = c; if (Q.traffic.includes(c)) { forget(c); Q.resetTraffic(c); } else if (loose.includes(c)) forget(c); else drop(was); continue; }
      if (!b.asleep) continue; // спит и стоит на колёсах: тело больше не нужно
      if (b.up > 0.996 && b.y - b.ch < 0.25) { if (c.state === "chase") continue; if (Q.traffic.includes(c) && (c.hp > 0 && !c.fled)) continue; const w = c.hp <= 0 || c.fled; drop(c); if (w && (Q.traffic.includes(c) || extra.has(c))) c.wreck = 1; }
    }
    if (fx) { for (const c of live) if (c.hp < 39 || c.fire) fx.car(c, dt); for (const c of list) if (!c.body && (c.hp < 39 || c.fire)) { fx.car(c, dt); if (c.fire) burn(c, dt); } }
    // разбитые исчезают, когда их никто не видит
    for (const c of Q.traffic) if ((c.wreck || c.lay > 14) && hyp(c.x - P.x, c.z - P.z) > 70 && !Q.shown(c.x, c.z, 3, 3)) { forget(c); c.lay = 0; Q.resetTraffic(c); }
  }

  // ───────── полёт: приземление и вода ─────────
  // мягко подвеска съедает сама, с большой высоты бьёт кузов
  function landed(c, b) { const a = b.land, v = Math.max(0, -(a.vy || 0)), mine = c === P.car; b.land = null; if (a.wet) { if (mine) Q.landed?.(c, a); return; } const k = clamp((v - 2) / 16, 0, 1); fx?.slam(b, k); if (mine) { Q.jolt(k * 0.9, { nx: 0, ny: 1, nz: 0 }); Q.landed?.(c, a, k); } if (v > 9.5) hurt(c, { dv: v - 7.3 }, 1.3); }
  // утонула: достаём и ставим на ближайшую дорогу
  function fish(c, b) { const h = G.nearestEdge(b.x, b.z, Q.carRoad, 400); if (!h || (c !== P.car && !c.own)) { if (Q.traffic.includes(c)) { forget(c); Q.resetTraffic(c); } else { if (h) { const q = G.along(h.e, h.s); phys.put(b, q.x, q.z, Math.atan2(-q.dx, -q.dz)); } b.sunk = 0; c.hp = 0; } return; } const q = G.along(h.e, h.s); phys.put(b, q.x, q.z, Math.atan2(-q.dx, -q.dz)); sync(c); hurt(c, { dv: 14 }, 2); if (c === P.car) { P.x = b.x; P.z = b.z; P.dir = b.dir; P.cv = 0; was.x = P.x; was.z = P.z; was.cv = 0; } Q.fished?.(c); }

  // ───────── удары ─────────
  const beat = new Map(); let scr = 0;
  function hits(c, b, dt) {
    const mine = c === P.car, cam = hyp(c.x - P.x, c.z - P.z); if (cam > 90) return;
    for (const h of b.hits.values()) {
      const o = h.who?.who || null, wall = h.kind === "wall" || h.kind === "post"; if (h.kind === "water") continue;
      // каждая пара считается один раз: звук и искры от первого
      const pairKey = o ? (c.g.id < o.g.id ? c.g.id * 1e6 + o.g.id : o.g.id * 1e6 + c.g.id) : c.g.id * 1e6 + (wall ? 1 : 2), prev = beat.get(pairKey), first = !prev || T - prev.t > 0.16 || h.dv > prev.v * 1.6;
      if (h.dv > 0.7 && first) {
        beat.set(pairKey, { t: T, v: h.dv }); if (beat.size > 200) beat.clear(); const loud = clamp(h.dv / 13, 0.06, 1); fx?.hit(h, loud, { car: c, other: o, wall, soft: h.soft, metal: h.kind !== "ground" || b.up < 0.7 }); if (mine || o === P.car) Q.jolt(loud, h);
      }
      if (h.dv > 1.4 && h.kind !== "ground") { hurt(c, h, mine ? 2 : 3.1); dent(c, b, h); } else if (h.kind === "ground" && b.up < 0.75 && h.dv > 1.6) { hurt(c, h, 1.6); dent(c, b, h, 0.6); }
      if (h.vt > 3.2 && h.dv > 0.004 && (h.kind !== "ground" || b.up < 0.8)) { scr = Math.max(scr, clamp(h.vt / 16, 0.15, 1)); fx?.scrape(h, b, dt); }
      if (mine && c.bike && h.dv > 5.5 && h.kind !== "ground") { Q.thrown?.(c, h); return; }
      // кого задел ты
      if (mine && o && h.v > 2.5) blame(o, h); else if (o === P.car && h.v > 2.5 && c.byMe === T) blame(c, h); if (h.dv > 2 && !mine && c.state !== "chase") c.wait = Math.max(c.wait || 0, rnd(1.2, 2.2) + h.dv * 0.16);
    }
  }
  // броня: 0 — обычное железо, 1 — не сломать ничем
  const arm = (c) => c.arm ?? ((c.own || c === P.car) && !c.bike ? Q.tune(c).armor || 0 : 0);
  function hurt(c, h, k) { const d = Math.max(0, h.dv - 2.2) * k * (1 - arm(c)); if (!d) return; const old = c.hp; c.hp = Math.max(0, c.hp - d); if (c.hp <= 0 && old > 0) Q.dead?.(c); if (c.hp < 12 && !c.fire && Math.random() < 0.75) ignite(c); }
  function dent(c, b, h, k = 1) { const f = c.g.userData.dent; if (!f) return; k *= 1 - arm(c); if (h.dv * k < 0.6) return; const p = phys.local(b, h.x, h.y, h.z), n = phys.local(b, h.nx, h.ny, h.nz, true); f(p, n, h.dv * k, { post: h.kind === "post", wide: (h.kind === "wall" || h.kind === "car") && abs(n[2]) > 0.8 && h.dv > 5 }); if (h.dv > 8 && fx) fx.shards(c, b, h); }
  let blameT = 0;
  function blame(o, h) { if (T - blameT < 1.2 || o === P.car) return; blameT = T; Q.blame?.(o, h); }

  // ───────── огонь и взрыв ─────────
  function ignite(c) { if (c.fire || c.bike || arm(c) >= 1) return; c.fire = 1; c.boom = rnd(5.5, 8); if (c === P.car) Q.warn?.(c); }
  function burn(c, dt) { if (c.boom === null) return; c.boom -= dt; if (c.boom > 0) return; c.boom = null; explode(c); }
  function explode(c) {
    if (arm(c) >= 1) { c.fire = 0; c.boom = null; return; }
    c.hp = 0; c.fire = 2; const b = take(c); phys.kick(b, rnd(-1, 1) * b.m, 5.4 * b.m, rnd(-1, 1) * b.m, b.x + rnd(-0.6, 0.6), b.y, b.z + rnd(-0.9, 0.9)); c.g.userData.dent?.([0, 0.9, 0], [0, -1, 0], 12); c.g.userData.burnt?.();
    fx?.boom(c.x, 0.8, c.z); gather(); for (const o0 of [...list, ...live]) { if (o0 === c || (o0.still && o0.body) || abs(o0.x - c.x) > 9 || abs(o0.z - c.z) > 9) continue; const o = real(o0); if (!o) continue; const dx = o.x - c.x, dz = o.z - c.z, d = hyp(dx, dz); if (d > 9 || d < 0.1) continue; const q = take(o, o.v || 0), k = (1 - d / 9) * 7; phys.kick(q, (dx / d) * k * q.m, k * 0.45 * q.m, (dz / d) * k * q.m, q.x - dx / d, q.y - 0.2, q.z - dz / d); hurt(o, { dv: k * 2.4 }, 2.2); }
    props?.blast(c.x, c.z, 9); Q.blast?.(c, 7.5);
  }

  // ───────── что под ногами: капот, стекло, крыша ─────────
  // высота кузова под точкой, если туда достают ноги (y — их высота). who — чья машина, u и v — место на ней
  const DECK = { y: 0, who: null };
  const topAt = (c, u, v) => { const S = dims(spec(c)); return abs(u) > S.W / 2 + 0.06 || abs(v) > S.L / 2 ? -1 : S.top(clamp(S.L / 2 - v, 0, S.L)) + LIFT; };
  const flat = (c) => !(c.body && c.body.y - c.body.ch > 0.4) && !c.bike && !c.off && c.g?.visible !== false && (!c.body || c.body.up > 0.9);
  function deck(x, z, y) {
    DECK.y = 0; DECK.who = null; for (const L of [list, live]) for (const c of L) { if (c === P.car || (L === list && c.body) || !flat(c)) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 14) continue; const s = Math.sin(c.dir), k = Math.cos(c.dir), h = topAt(c, dx * k - dz * s, -dx * s - dz * k); if (h > DECK.y && h <= y + 0.34) { DECK.y = h; DECK.who = c; } } return DECK;
  }

  // ───────── люди обходят кузов ─────────
  // y — высота ног: над капотом и крышей кузов не мешает
  function block(x, z, r, skip, y = 0) {
    for (const L of [list, live]) for (const c of L) {
      if (c === skip || c === P.car || (L === list && c.body) || c.bike) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 12) continue; let ex = (c.W || 1.8) / 2, ez = (c.L || 4.5) / 2, fx1 = -Math.sin(c.dir), fz = -Math.cos(c.dir); if (c.body) { const F = c.body.F; if (F.cy - F.ey > 1.3) continue; ex = F.ex; ez = F.ez; fx1 = F.fx; fz = F.fz; }
      const u = dx * -fz + dz * fx1, v = dx * fx1 + dz * fz, qx = clamp(u, -ex, ex), qz = clamp(v, -ez, ez); if (y > 0.2 && flat(c)) { const h = topAt(c, qx * 0.98, qz * 0.98); if (h >= 0 && h <= y + 0.34) continue; } let eu = u - qx, ev = v - qz, d = hyp(eu, ev); if (d >= r) continue; if (d < 1e-4) { const a = ex - abs(u), e = ez - abs(v); if (a < e) { eu = Math.sign(u || 1); ev = 0; d = -a; } else { eu = 0; ev = Math.sign(v || 1); d = -e; } } else { eu /= d; ev /= d; }
      const k = r - d; x += (eu * -fz + ev * fx1) * k; z += (eu * fx1 + ev * fz) * k;
    } return [x, z];
  }

  // ───────── картинка ─────────
  function pose(c) {
    const b = c.body, g = c.g; if (!b) { g.position.set(c.x, LIFT, c.z); g.rotation.set(0, c.dir, c.lean || 0); return; }
    const R = b.R; g.position.set(b.x - R[3] * b.ch, b.y - R[4] * b.ch + LIFT, b.z - R[5] * b.ch); g.quaternion.set(b.qx, b.qy, b.qz, b.qw); if (c.lean) g.rotateZ(c.lean);
  }
  return { armor: arm,
    phys, live, extra, loose, dims, spec, deck, topAt, take, drop, forget, drive, step, chase, open, halt, traffic, pose, block, posts, round, hurt, ignite, explode, gather,
    get scrape() { const v = scr; scr = 0; return v; }, get skid() { return skid; }, get list() { return list; }, wire(o) { if (o.fx) fx = o.fx; if (o.ped) ped = o.ped; if (o.props) props = o.props; }, get ped() { return ped; }, now: () => T,
  };
}
