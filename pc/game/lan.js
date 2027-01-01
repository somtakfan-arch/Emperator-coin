// Сервер на компе игрока: остальные видны на улице, ездят, стреляют, пишут в чат. Связь держит link.js.
// Каждый считает сам себя: где стоит, сколько здоровья, попали ли в него. Остальным шлёт своё состояние 20 раз в секунду.
// Хозяин раздаёт всем состояния остальных, а ещё время суток и погоду. Чужим данным не верим: числа проверены, строки обрезаны.
import { createLink, WHY } from "./link.js";
import { WEAPONS } from "./items.js";
import { createDeals, KINDS } from "./deals.js";
const SZ = 52, STATE = 1, PACK = 4, SHOT = 5, GUNS = ["", ...Object.keys(WEAPONS)], TAU = Math.PI * 2;
const F = { go: 1, run: 2, aim: 4, air: 8, down: 16, up: 32, drive: 64, room: 128, load: 256, swing: 512, doll: 1024, pass: 2048, car: 4096, away: 8192, cop: 16384, tied: 32768 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, num = (v, m = 1e5) => (Number.isFinite(+v) ? clamp(+v, -m, m) : 0);
const word = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, " ").trim().slice(0, n), key = (v) => (/^[\w#.-]{1,24}$/.test(v) ? v : null);

export function createLan(X, o) {
  const { P, C, G, api, npcs, scene, THREE } = X, players = new Map(), subs = new Set(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  let free = false, on = false, me = 0, info = {}, env = null, timer = 0, sentWho = "", sentCar = "", envT = 0, whoT = 0, last = null, jump = false, fin = 0, by = null, typing = false, state = "", welcome = null, seen = null;
  const tell = (t, k) => X.hud?.feed(t, k), fire = () => { for (const f of subs) f(); };
  const link = createLink({ state: (t) => { state = t; fire(); }, open: opened, gone, safe, fast });
  const host = () => link.role === "host", all = (m, but) => { const s = JSON.stringify(m); for (const p of link.peers.values()) if (p.id !== but) link.safe(p, s); }, send = (m) => { if (host()) all({ ...m, from: 0 }); else link.safe(link.peers.get(0), m); };
  const to = (id, m) => { m.to = id; if (host()) link.safe(link.peers.get(id), { ...m, from: 0 }); else link.safe(link.peers.get(0), m); };

  const deals = createDeals(X, { to, send, all, host, me: () => me, players, F, tell, word, on: () => on });

  // ───────── кто я ─────────
  const who = () => ({ nick: word(X.save.nick || "Игрок", 16), lvl: X.life?.level?.() || 1, look: X.online.look(), bag: o.bag(), mask: o.mask(), cop: X.patrol() });
  // своя тачка для остальных: та, за рулём которой сидит, или которую только что оставил рядом
  function mine() { const c = P.car; if (c?.net) return null; if (c) last = c; return last && last.g?.parent && !last.off && hyp(last.x - P.x, last.z - P.z) < 140 ? last : null; }
  function carOf(c) { const u = c.g.userData; return { n: c.g.id, shape: u.shape || "sedan", color: c.color || u.color || "#888", cop: !!c.cop, bike: c.bike || "", num: (c.own && C.plate?.[c.id]) || "", look: (c.own && c.look) || null, arm: Math.round((X.carArmor?.(c) || 0) * 100) / 100 }; }
  function write(v, a) {
    const c = mine(), I = X.inside(), h = X.guns.now, fl = (P.moving ? F.go : 0) | (P.running ? F.run : 0) | (h.aim ? F.aim : 0) | (P.air ? F.air : 0) | (P.knocked ? F.down : 0) | (P.handsUp ? F.up : 0) | (P.car && !P.car.net ? F.drive : 0) | (I ? F.room : 0) | (h.load ? F.load : 0) | (h.swing ? F.swing : 0) | (P.doll ? F.doll : 0) | (P.car?.net ? F.pass : 0) | (c ? F.car : 0) | (X.active() ? 0 : F.away) | (X.patrol() ? F.cop : 0) | (P.cuffed ? F.tied : 0);
    v.setUint32(a, performance.now() >>> 0); v.setUint16(a + 4, fl); v.setUint8(a + 6, Math.max(0, GUNS.indexOf(h.id || ""))); v.setUint8(a + 7, P.car?.net ? P.car.net.id : 0); v.setFloat32(a + 8, P.x); v.setFloat32(a + 12, P.z);
    const i16 = (q, x, k) => v.setInt16(a + q, clamp(Math.round(x * k), -32767, 32767)); i16(16, P.y || 0, 100); i16(18, wrap(P.dir), 1e4); i16(20, wrap(X.look.yaw), 1e4); i16(22, X.look.pitch, 1e4); v.setUint8(a + 24, clamp(Math.round(C.hp), 0, 255)); v.setUint8(a + 25, clamp(Math.round((C.armor || 0) / 2), 0, 255)); v.setUint8(a + 26, clamp(Math.round(deals.heat() * 50), 0, 250)); v.setInt8(a + 27, clamp(Math.round((P.steer || 0) * 100), -127, 127));
    if (!c) return; const b = c.body; v.setFloat32(a + 28, c.x); v.setFloat32(a + 32, c.z); i16(36, b ? b.y - b.R[4] * b.ch : 0, 100); i16(38, b?.vx || 0, 100); i16(40, b?.vz || 0, 100); if (b) Q.set(b.qx, b.qy, b.qz, b.qw); else Q.setFromAxisAngle(UP, c.dir); i16(42, Q.x, 32000); i16(44, Q.y, 32000); i16(46, Q.z, 32000); i16(48, Q.w, 32000); v.setUint8(a + 50, clamp(Math.round(c.hp ?? 100), 0, 100));
  }
  function read(v, a) {
    const i = (q, k) => v.getInt16(a + q) / k, s = { t: v.getUint32(a), fl: v.getUint16(a + 4), gun: GUNS[v.getUint8(a + 6)] || "", seat: v.getUint8(a + 7), x: v.getFloat32(a + 8), z: v.getFloat32(a + 12), y: i(16, 100), dir: i(18, 1e4), yaw: i(20, 1e4), pit: i(22, 1e4), hp: v.getUint8(a + 24), ar: v.getUint8(a + 25) * 2, heat: v.getUint8(a + 26) / 50, steer: v.getInt8(a + 27) / 100, cx: v.getFloat32(a + 28), cz: v.getFloat32(a + 32), cy: i(36, 100), vx: i(38, 100), vz: i(40, 100), q: [i(42, 32000), i(44, 32000), i(46, 32000), i(48, 32000)], chp: v.getUint8(a + 50) };
    for (const k of ["x", "z", "cx", "cz"]) if (!(Math.abs(s[k]) < 1e5)) return null; return s;
  }

  // ───────── отправка: 20 раз в секунду, даже когда игра на паузе ─────────
  function tick() {
    const now = performance.now(); if (now > whoT) { whoT = now + 1500; const w = who(), s = JSON.stringify(w); if (s !== sentWho) { sentWho = s; send({ k: "who", who: w }); } }
    const c = mine(), cs = c ? JSON.stringify(carOf(c)) : ""; if (cs && cs !== sentCar) { sentCar = cs; send({ k: "car", car: JSON.parse(cs) }); }
    if (host()) {
      if (now > envT) { envT = now + 4000; all({ k: "env", ...mood() }); } const mineB = new DataView(new ArrayBuffer(SZ)); write(mineB, 0);
      for (const p of link.peers.values()) { const L = [[0, mineB]]; for (const q of players.values()) if (q.id !== p.id && q.raw && q.rawT !== p["s" + q.id]) { p["s" + q.id] = q.rawT; L.push([q.id, q.raw]); } const out = new Uint8Array(2 + L.length * (SZ + 1)); out[0] = PACK; out[1] = L.length; L.forEach(([id, b], i) => { out[2 + i * (SZ + 1)] = id; out.set(new Uint8Array(b.buffer, b.byteOffset, SZ), 3 + i * (SZ + 1)); }); link.fast(p, out.buffer); }
    } else { const b = new DataView(new ArrayBuffer(1 + SZ)); b.setUint8(0, STATE); write(b, 1); link.fast(link.peers.get(0), b.buffer); }
  }
  const mood = () => ({ h: X.gameHour(), r: ["day", "night", "evening"].includes(C.settings.time) ? 0 : 1, w: X.extras?.weather?.key || "" });
  function took(id, v, a) { const p = players.get(id); if (!p) return; const s = read(v, a); if (!s) return; const now = performance.now(), d = now - s.t, B = p.buf; if (B.length && s.t <= B[B.length - 1].t) return; if (p.off == null || Math.abs(d - p.off) > 2000) { p.off = d; B.length = 0; } else p.off = d < p.off ? d : p.off + (d - p.off) * 0.004; p.jit = Math.max((p.jit || 0) * 0.985, Math.min(140, d - p.off)); B.push(s); if (B.length > 40) B.shift(); p.raw = new DataView(v.buffer.slice(v.byteOffset + a, v.byteOffset + a + SZ)); p.rawT = s.t; }

  // ───────── приём ─────────
  function fast(p, v) {
    const k = v.getUint8(0);
    if (k === STATE && host() && v.byteLength >= 1 + SZ) took(p.id, v, 1);
    else if (k === PACK && !host()) { const n = Math.min(32, v.getUint8(1)); for (let i = 0; i < n && 3 + i * (SZ + 1) + SZ <= v.byteLength; i++) { const id = v.getUint8(2 + i * (SZ + 1)); if (id !== me) took(id, v, 3 + i * (SZ + 1)); } }
    else if (k === SHOT && v.byteLength >= 4) { const id = host() ? p.id : v.getUint8(1); if (host()) { v.setUint8(1, id); for (const q of link.peers.values()) if (q.id !== id) link.fast(q, v.buffer); } shotSeen(id, v); }
  }
  function opened(p) {
    if (host()) { const L = [{ id: 0, who: who(), car: mine() ? carOf(mine()) : null }, ...[...players.values()].map((q) => ({ id: q.id, who: q.who, car: q.look }))]; link.safe(p, { k: "wel", id: p.id, name: info.name, pvp: info.pvp, list: L, env: mood() }); for (const d of deals.list()) link.safe(p, { k: "drop", d }); return; }
    sentWho = sentCar = ""; whoT = 0;
  }
  function gone(p, why) {
    if (host()) { const q = players.get(p.id); if (q) { all({ k: "out", id: p.id }); tell(`${q.who.nick} вышел с сервера`); out(p.id); } return; }
    if (!on) return; for (const id of [...players.keys()]) out(id);
    if (why !== "lost") { end(WHY[why] || WHY.lost); return; } tell("Связь с сервером пропала, пробую вернуться"); link.back().then((ok) => { if (!ok && on) end(WHY.lost); });
  }
  function safe(p, m) {
    const from = host() ? p.id : m.from | 0;
    if (host()) { // пересылаем остальным, подписываем сами
      if (m.to != null && m.to !== 0) { if (["hit", "up", "won", "grab", "pull", "cuff", "bust", ...KINDS].includes(m.k)) link.safe(link.peers.get(m.to | 0), { ...m, from }); return; }
      if (["who", "car", "chat", "boom"].includes(m.k)) { if (m.k === "chat") { const t = performance.now(); if (t < (p.chatT || 0)) return; p.chatT = t + 400; m.t = word(m.t, 140); } all({ ...m, from }, from); }
    }
    const q = players.get(from);
    if (m.k === "wel" && !host()) { me = m.id | 0; info = { name: word(m.name, 32), pvp: m.pvp !== false }; for (const e of Array.isArray(m.list) ? m.list.slice(0, 32) : []) { if ((e.id | 0) === me) continue; join1(e.id | 0, e.who); if (e.car) car1(players.get(e.id | 0), e.car); } setEnv(m.env); welcome?.(); }
    else if (m.k === "who") { const had = !!q; join1(from, m.who); if (!had) { tell(`${players.get(from).who.nick} зашёл на сервер`, "good"); api.sfx.coin?.(); } }
    else if (m.k === "out") { const w = players.get(m.id | 0); if (w) { tell(`${w.who.nick} вышел с сервера`); out(m.id | 0); } }
    else if (m.k === "env" && !host()) setEnv(m); else if (!q) return;
    else if (m.k === "car" && m.car) car1(q, m.car);
    else if (m.k === "chat") heard(q, word(m.t, 140));
    else if (m.k === "hit") struck(q, m);
    else if (m.k === "up") { if (P.knocked && X.knock.on) { X.knock.raise(50); api.toast(`${q.who.nick} поднял тебя`, 1800); fin = 0; } }
    else if (m.k === "won") { const h = num(m.h, 5); api.sfx.big?.(); q.lead = null; if (X.patrol() && h >= 0.5 && performance.now() - (q.paidT || -1e9) > 20000) { q.paidT = performance.now(); X.copCaught(q.who.nick, h); } else api.toast(`${q.who.nick} выбит. Рюкзак и нал лежат рядом`, 2200); tell(`Ты выбил ${q.who.nick}`, "good"); if (!X.patrol()) X.addHeat(1.2, true); api.persist(); }
    else if (m.k === "grab" || m.k === "pull" || m.k === "cuff") nabbed(q, m.k);
    else if (m.k === "bust") { if (X.patrol() && q.nabT && performance.now() - q.nabT < 15000) { q.nabT = 0; X.copCaught(q.who.nick, clamp(num(m.h), 0.5, 5)); } }
    else if (KINDS.includes(m.k) || m.k === "drop" || m.k === "claim" || m.k === "took") deals.got(q, m);
    else if (m.k === "boom") { const c = q.car; if (c && !c.fire) X.crash.explode(c); }
  }
  function setEnv(e) { if (!e) return; env = { h: num(e.h, 24), r: e.r ? 1 : 0, w: key(e.w) || "", t: performance.now() }; }

  // ───────── появились и ушли ─────────
  function clean(w) { w = w && typeof w === "object" ? w : {}; const L = w.look && typeof w.look === "object" ? w.look : {}, look = { w: {} }; for (const k of ["top", "pants", "skin", "hair", "look", "hat", "hatColor", "shoes", "shoeLook", "hairStyle"]) { const v = L[k]; if (typeof v === "string" && key(v)) look[k] = v; } look.female = !!L.female; look.beard = !!L.beard; for (const k of ["top", "pants", "shoes", "hat"]) { const v = L.w?.[k]; if (typeof v === "string" || typeof v === "number") look.w[k] = v; } return { nick: word(w.nick, 16) || "Игрок", lvl: clamp(num(w.lvl) | 0, 1, 99), look, bag: key(w.bag || ""), mask: key(w.mask || ""), cop: w.cop === true }; }
  function join1(id, w0) {
    const w = clean(w0); let p = players.get(id); if (!p) players.set(id, (p = { id, buf: [], off: null, jit: 0, n: null, car: null, look: null, dx: 0, dz: 0 })); const s = JSON.stringify([w.look, w.bag, w.mask, w.cop]); p.who = w; if (p.n) p.n.b.r.nick = w.nick; if (p.sew !== s) { p.sew = s; X.chores.add("игрок " + id, 0.05, sew(p, s)); } fire();
  }
  function* sew(p, s) {
    const w = p.who, q = X.online.person(w.look, "n" + p.id); let rig; try { rig = yield* o.sew(w.cop ? { uid: q.uid + "c", lodDist: 90, skin: q.skin, hair: q.hair, hairStyle: q.hairStyle, female: q.female, beard: q.beard, ...X.uniform() } : { ...q, bag: w.bag, mask: w.mask }); } catch (e) { console.warn("[сеть] одежда", e); rig = yield* o.sew({ uid: "pn" + p.id, lodDist: 90 }); }
    if (players.get(p.id) !== p || p.sew !== s) { rig.dispose?.(); return; }
    if (p.n) { X.falls.drop(p.n); p.n.rig.root.parent?.remove(p.n.rig.root); p.n.rig.dispose?.(); p.n.rig = rig; scene.add(rig.root); return; }
    const n = (p.n = { type: "net", net: p, bot: true, cop: false, thief: false, goon: false, gang: null, dir: 0, phase: 0, speed: 1.4, state: "bot", t: 0, cool: 0, x: 0, z: -9e4, rig }), b = X.bots.hands(n); Object.assign(b, { r: { nick: w.nick, net: { tag: "", c: "#9fe8b8", dot: "#19c37d", n: "игрок" } }, max: 100, hp: 100, arm: 0, gone: 1, live: 1, guns: [{ id: "", mag: 0 }], cur: 0, d: 999 }); rig.root.visible = false; scene.add(rig.root); npcs.push(n);
  }
  function out(id) { const p = players.get(id); if (!p) return; players.delete(id); X.chores.drop?.("игрок " + id); if (P.car?.net === p) X.exitCar(false); dropCar(p); if (p.n) { X.falls.drop(p.n); p.n.dead = true; const i = npcs.indexOf(p.n); if (i >= 0) npcs.splice(i, 1); p.n.rig.root.parent?.remove(p.n.rig.root); p.n.rig.dispose?.(); p.n = null; } fire(); }
  function dropCar(p) { const c = p.car; if (!c) return; p.car = null; if (P.car === c) X.exitCar(false); if (p.n && p.n.rig.root.parent === c.g) scene.add(p.n.rig.root); X.crash.extra.delete(c); X.crash.drop(c); scene.remove(c.g); if (c.bike) X.bikes.dispose(c.g); }
  function car1(p, d) {
    if (!p) return; const shape = X.CAR_SPECS[d.shape] ? d.shape : "sedan", color = /^#[0-9a-f]{3,8}$/i.test(d.color) ? d.color : "#888888", bike = d.bike === "moto" || d.bike === "scooter" ? d.bike : ""; p.look = { n: d.n | 0, shape, color, cop: !!d.cop, bike, num: word(d.num, 12), look: d.look && typeof d.look === "object" ? d.look : null, arm: clamp(num(d.arm, 1), 0, 1) }; const k = JSON.stringify(p.look); if (k === p.carKey) return; p.carKey = k;
    X.chores.add("тачка " + p.id, 0.04, (function* () { yield; if (players.get(p.id) !== p || p.carKey !== k) return; dropCar(p); const L = p.look; let g, S = null; if (bike) { S = X.bikes.build(bike, color); g = S.g; scene.add(g); } else { const R = X.buildCar(color, L.cop, shape, undefined, false, L.num || undefined, X.online.styleOf({ car: shape, lk: L.look ? JSON.stringify(L.look) : "" })); g = R.g; S = { lights: R.lights }; } g.position.set(0, 0, -9e4); p.car = { g, net: p, x: 0, z: -9e4, dir: 0, v: 0, hp: 100, open: true, bike, sit: S?.sit, lights: S?.lights || null, arm: L.arm, speed: X.CAR_SPECS[shape].speed, name: "Тачка", off: true }; g.visible = false; X.crash.extra.add(p.car); })());
  }

  // ───────── где сейчас игрок: между двумя последними пакетами ─────────
  function sample(p) {
    const B = p.buf; if (!B.length || p.off == null) return null; const t = performance.now() - p.off - 70 - p.jit * 0.9; let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1]; if (i > 2) B.splice(0, i - 2);
    if (!b) { const k = clamp((t - a.t) / 1000, 0, 0.25), prev = B[B.indexOf(a) - 1], g = prev ? Math.max(0.02, (a.t - prev.t) / 1000) : 0; return { ...a, x: a.x + (g ? ((a.x - prev.x) / g) * k : 0), z: a.z + (g ? ((a.z - prev.z) / g) * k : 0), cx: a.cx + a.vx * k, cz: a.cz + a.vz * k, old: t - a.t }; }
    const k = clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1), m = (x, y) => x + (y - x) * k, r = (x, y) => x + wrap(y - x) * k, far = hyp(b.x - a.x, b.z - a.z) > 25; Q.fromArray(a.q); Q1.fromArray(b.q); Q.slerp(Q1, k);
    return { ...b, x: far ? b.x : m(a.x, b.x), z: far ? b.z : m(a.z, b.z), y: m(a.y, b.y), dir: r(a.dir, b.dir), yaw: r(a.yaw, b.yaw), pit: m(a.pit, b.pit), steer: m(a.steer, b.steer), cx: far ? b.cx : m(a.cx, b.cx), cz: far ? b.cz : m(a.cz, b.cz), cy: m(a.cy, b.cy), vx: m(a.vx, b.vx), vz: m(a.vz, b.vz), q: Q.toArray(), old: 0 };
  }
  function frame(dt, near) {
    if (!on) return; if (jump && X.active() && !X.paused()) { const h = players.get(0)?.buf.at(-1); if (h) { jump = false; if (!(h.fl & F.away)) beside(h); } }
    if (P.car?.net) { const c = P.car, p = c.net; if (!p.s || !(p.s.fl & F.drive) || p.car !== c) X.exitCar(false); else { P.px = P.x; P.pz = P.z; P.x = c.x; P.z = c.z; P.dir = c.dir; P.cv = c.v; P.steer = p.s.steer; P.moving = Math.abs(c.v) > 0.3; } }
    if (!P.knocked) fin = 0; if (cuffs) hold(dt); deals.follow(dt);
    for (const p of players.values()) { const s = (p.s = sample(p)); if (!s) continue; if (p.car) drive(p, s, dt, near); if (p.n) walk(p, s, dt, near); }
  }
  function drive(p, s, dt, near) {
    const c = p.car, b = c.body; c.off = !(s.fl & F.car) || !!(s.fl & F.away); c.g.visible = !c.off; if (c.off) { if (b) X.crash.drop(c); c.x = 0; c.z = -9e4; c.g.position.set(0, 0, -9e4); return; } Q.fromArray(s.q).normalize(); const fx = 2 * (Q.x * Q.z + Q.w * Q.y), fz = 1 - 2 * (Q.x * Q.x + Q.y * Q.y), dir = Math.atan2(fx, fz);
    if (!c.fire) c.hp = Math.max(13, s.chp); const sp = -(s.vx * Math.sin(dir) + s.vz * Math.cos(dir));
    if (!b) { c.x = s.cx; c.z = s.cz; c.dir = dir; c.v = sp; X.crash.pose(c); c.g.position.y += s.cy; c.g.quaternion.copy(Q); c.free = 0; }
    else { // её толкнули здесь: пусть физика отыграет удар, а потом мягко вернём туда, где она у хозяина
      const ex = s.cx - b.x, ez = s.cz - b.z, k = 1 - Math.exp(-dt * 7), da = wrap(dir - b.dir); X.crash.phys.wakeUp(b); if (hyp(ex, ez) > 7) { X.crash.phys.put(b, s.cx, s.cz, dir); b.vx = s.vx; b.vz = s.vz; } else { b.vx += (s.vx + ex * 3.2 - b.vx) * k; b.vz += (s.vz + ez * 3.2 - b.vz) * k; if (b.up > 0.6) b.wy += (da * 4 - b.wy) * k; } c.free = (c.free || 0) + dt; if (c.free > 0.9 && hyp(ex, ez) < 0.4 && Math.abs(da) < 0.14 && b.up > 0.9) { X.crash.drop(c); c.free = 0; }
    }
    if (!P.car && s.fl & F.drive && !c.bike && !X.inside() && !prey(p, s)) { const d = hyp(P.x - c.x, P.z - c.z); if (d < 3 && Math.abs(sp) < 3.5) near(d + 0.2, { title: p.who.nick, label: "Сесть к нему", fn: () => { if (c.body) X.crash.drop(c); X.enterCar(c); } }); }
  }
  function walk(p, s, dt, near) {
    const n = p.n, b = n.b, fl = s.fl, has = (q) => !!(fl & q); n.cool = 0; b.live = 1; b.gone = has(F.room) || has(F.away) || s.old > 4000 ? 1 : 0; b.pass = has(F.pass) ? 1 : 0; b.car = has(F.drive) ? p.car || 1 : null;
    if (has(F.doll) && !has(F.drive) && !b.gone) { if (!n.doll && !p.fell) { p.fell = true; const v = p.v || [0, 0]; n.after = "bot"; X.falls.down(n, { v: [v[0], 1.3, v[1]], stay: true, self: true, lie: 1e9 }); } } else { p.fell = false; if (n.doll) { if (has(F.down) || b.car || b.gone || b.pass) X.falls.drop(n); else { n.after = "bot"; n.doll.stay = false; n.doll.lie = 0; } } }
    if (n.doll) { p.dx = n.x - s.x; p.dz = n.z - s.z; b.d = hyp(P.x - n.x, P.z - n.z); return; } n.state = "bot"; const k = Math.exp(-dt * 6); p.dx *= k; p.dz *= k; if (hyp(p.dx, p.dz) > 6) p.dx = p.dz = 0;
    const x = s.x + p.dx, z = s.z + p.dz, dt1 = Math.max(0.004, dt), sp = hyp(x - n.x, z - n.z) / dt1; p.v = sp < 60 ? [(x - n.x) / dt1, (z - n.z) / dt1] : [0, 0]; n.x = x; n.z = z; n.dir = s.dir; b.y = s.y; b.yaw = s.yaw; b.pit = s.pit; b.go = has(F.go); b.sp = Math.min(9, sp); b.run = has(F.run); n.phase += b.go ? dt * (4 + b.sp * 1.4) : 0; n.hands = has(F.up); p.tied = has(F.tied) && !has(F.down); b.d = hyp(P.x - x, P.z - z);
    if (has(F.air)) { if (!b.leap?.on) b.leap = { on: true, n: (p.leaps = (p.leaps || 0) + 1), s: 0, run: b.sp > 3 ? 1 : 0 }; b.leap.s = Math.min(0.97, b.leap.s + dt * 1.35); } else if (b.leap) b.leap.on = false;
    const g = WEAPONS[s.gun] ? s.gun : ""; if (b.guns[0].id !== g) b.guns[0] = { id: g, mag: 0 }; b.fight = b.tense = g ? 1 : 0; b.aim += ((has(F.aim) ? 1 : 0) - b.aim) * (1 - Math.exp(-dt * 12)); b.rel = has(F.load) ? Math.max(0.05, (b.rel || WEAPONS[g]?.load || 1) - dt) : 0; b.swing = has(F.swing) ? Math.max(0.02, (b.swing || 1) - dt * 2.4) : 0; b.swap = 0; b.emo = null; b.foe = null;
    if (s.hp < b.hp - 0.5) b.hurtT = 5; b.hurtT = Math.max(0, (b.hurtT || 0) - dt); b.hp = s.hp; b.arm = s.ar; if (b.sayT > 0) b.sayT -= dt;
    const cop = has(F.cop), st = s.heat >= 0.5 && !cop ? Math.ceil(s.heat) : 0, N = b.r.net; N.tag = cop ? "Мент" : "★".repeat(st); N.c = cop ? "#7fb2ff" : st ? "#ffb347" : "#9fe8b8"; N.dot = cop ? "#2f6bff" : st ? "#ff7a1a" : "#19c37d";
    const led = deals.prisoner(p, s, b.d, near), can = deals.canCuff(p, s), foot = !b.gone && !P.car && !P.knocked && !P.cuffed && !X.inside();
    if (!led && can && foot && cuffs?.p !== p) { const sit = has(F.drive) || has(F.pass), r = hyp(P.x - s.x, P.z - s.z); if (sit ? r < 3.6 && hyp(...p.v) < 4 : r < 2.3) near(r - 1, sit ? { title: p.who.nick, label: "Вытащить из тачки", fn: () => to(p.id, { k: "pull" }) } : { title: p.who.nick, label: has(F.down) ? "Надеть наручники" : "Задержать", fn: () => { cuffs = { p, t: 0 }; to(p.id, { k: "grab" }); api.toast(`Крутишь ${p.who.nick}, не отходи`, 1400); } }); }
    p.low = has(F.down); if (foot && !led && !can && !p.low && !p.tied && !has(F.drive) && !has(F.pass) && b.d < 1.9) near(b.d + 0.9, { title: p.who.nick, label: "Дать денег", fn: () => deals.give(p) });
    if (p.low && !can && !led && !b.gone && !P.car && !X.inside() && b.d < 1.9) near(b.d, { title: p.who.nick, label: "Поднять", fn: () => { to(p.id, { k: "up" }); api.toast(`Поднимаешь ${p.who.nick}`, 1200); } });
  }
  // ───────── служба: мент на смене задерживает живых игроков в розыске ─────────
  let cuffs = null; const prey = (p, s) => X.patrol() && s.heat >= 0.5 && !(s.fl & F.cop);
  function hold(dt) { const { p } = cuffs, s = p.s; if (!s || players.get(p.id) !== p || !deals.canCuff(p, s) || P.knocked || P.car || X.inside()) { cuffs = null; return; } if (hyp(P.x - s.x, P.z - s.z) > 3.6 || s.fl & F.drive) { cuffs = null; api.toast(`${p.who.nick} вырвался`, 1400); return; } cuffs.t += dt * (s.fl & (F.down | F.up | F.doll) ? 3 : 1); if (cuffs.t >= 1.6) { cuffs = null; p.nabT = performance.now(); to(p.id, { k: "cuff" }); } }
  // это со мной: проверяем у себя, что мент на смене, рядом, а мы и правда в розыске
  function nabbed(q, k) {
    const s = q.buf.at(-1); if (!s || !(s.fl & F.cop) || X.patrol() || deals.held || (X.heat() < 0.5 && !P.knocked) || !X.active() || X.inside() || hyp(s.x - P.x, s.z - P.z) > 7) return;
    if (k === "grab") { api.sfx.hit?.(); api.toast(`${q.who.nick} крутит тебя. Беги!`, 1600); return; }
    if (k === "pull") { if (!P.car || Math.abs(P.cv || 0) > 5) return; X.exitCar(false, true); X.falls.heroDown({ v: [0, 0.4, 0], lie: 1 }); api.toast(`${q.who.nick} вытащил тебя из тачки`, 1600); return; }
    if (P.car || q.busy) return; q.busy = true; const t0 = performance.now(), go = () => { if (P.doll && performance.now() - t0 < 5000) { setTimeout(go, 120); return; } q.busy = false; deals.tie(q); }; go();
  }
  // после того как расставлены все люди: ездок на мотоцикле держится за руль
  function render(now) { if (!on) return; for (const p of players.values()) { const c = p.car, n = p.n; if (c?.lights && !c.off) { const b = Math.floor(now / 160) % 2; c.lights[0].emissiveIntensity = b ? 3 : 0.2; c.lights[1].emissiveIntensity = b ? 0.2 : 3; } if (!n) continue; const r = n.rig.root; if (c?.bike && c.sit && n.b.car === c && p.s) c.sit(n.rig, { v: c.v, steer: p.s.steer, now }); else if (r.parent !== scene) scene.add(r); } }

  // ───────── стрельба и урон ─────────
  function shot(id, ends) { if (!on || X.inside() || !ends.length) return; const L = ends.slice(0, 6), v = new DataView(new ArrayBuffer(4 + L.length * 13)); v.setUint8(0, SHOT); v.setUint8(1, me); v.setUint8(2, Math.max(0, GUNS.indexOf(id))); v.setUint8(3, L.length); L.forEach(([p, k], i) => { const a = 4 + i * 13; v.setFloat32(a, p.x); v.setFloat32(a + 4, p.y); v.setFloat32(a + 8, p.z); v.setUint8(a + 12, k); }); for (const p of link.peers.values()) link.fast(p, v.buffer); }
  function shotSeen(id, v) { const p = players.get(id), w = GUNS[v.getUint8(2)]; if (!p?.n || !w || !X.active() || X.paused()) return; const L = []; for (let i = 0, n = Math.min(6, v.getUint8(3)); i < n && 4 + i * 13 + 13 <= v.byteLength; i++) { const a = 4 + i * 13, q = new THREE.Vector3(v.getFloat32(a), v.getFloat32(a + 4), v.getFloat32(a + 8)); if (Number.isFinite(q.x + q.y + q.z) && hyp(q.x - p.n.x, q.z - p.n.z) < 600) L.push([q, v.getUint8(a + 12)]); } X.guns.ghost(p.n, w, L); }
  // ты попал в игрока: урон он посчитает у себя
  let saidPvp = 0; function hit(n, dmg, a = {}) { const p = n.net; if (!on || !p || a.by) return; if (!info.pvp) { if (performance.now() > saidPvp) { saidPvp = performance.now() + 6000; api.toast("На этом сервере своих не бьют", 1400); } return; } n.b.hurtT = 5; if (p.who.cop && !X.patrol()) X.addHeat(0.3, true); const d = a.dir || { x: 0, z: 0 }; to(p.id, { k: "hit", d: Math.round(dmg * 10) / 10, s: a.stun ? 1 : 0, v: [+num(d.x, 1).toFixed(2), +num(d.z, 1).toFixed(2)] }); }
  function hitCar(c, dmg) { const p = c.net; if (p?.n && p.s && p.s.fl & F.drive) hit(p.n, dmg * 0.6); }
  function zap(c) { const p = c.net; if (!p?.n || !p.s || !(p.s.fl & F.drive)) return false; hit(p.n, 4, { stun: 12 }); return info.pvp; }
  function struck(q, m) {
    if (!info.pvp || !X.active() || X.inside()) return; const now = performance.now(), d = clamp(num(m.d), 0, 160); if (now > (q.quota || 0)) { q.quota = now + 1000; q.dealt = 0; } if ((q.dealt += d) > 700) return; const x = q.n?.x ?? P.x, z = q.n?.z ?? P.z, v = Array.isArray(m.v) ? m.v.map((a) => num(a, 1)) : [0, 0]; by = { id: q.id, t: now };
    if (P.knocked) { if ((fin += d) > 60) { fin = 0; X.knock.lose(); } return; } if (m.s) { if (P.car) X.exitCar(false, true); X.falls.heroDown({ v: [v[0] * 2.5, 0.6, v[1] * 2.5], lie: 2.6 }); api.toast(`${q.who.nick} ударил тебя шокером`, 1500); } X.guns.hurtPlayer(d * 0.4 * (P.car && !P.car.bike ? 1 - 0.8 * (X.carArmor?.(P.car) || 0) : 1), x, z, q.who.nick);
  }
  // тебя добили: рюкзак и нал остаются на земле, менту платят за звёзды
  function lost() { if (on && by && performance.now() - by.t < 40000 && players.has(by.id)) { to(by.id, { k: "won", h: Math.round(deals.heat() * 10) / 10 }); tell(`${players.get(by.id).who.nick} тебя выбил`, "bad"); } by = null; fin = 0; return on && deals.die(); }
  function boom(c) { if (on && c && c === mine()) send({ k: "boom" }); }

  // ───────── чат ─────────
  const box = document.createElement("form"), inp = document.createElement("input"), line = document.createElement("p"); box.id = "c-chat"; box.hidden = true; inp.maxLength = 140; inp.autocomplete = "off"; inp.placeholder = "Написать всем"; inp.setAttribute("aria-label", "Сообщение всем на сервере"); box.append(inp); line.id = "c-net"; line.hidden = true; document.querySelector("#c-feed").parentElement.append(box, line);
  function heard(p, t) { if (!t) return; tell(`${p.who.nick}: ${t}`, "chat"); if (p.n) { p.n.b.say = t.length > 60 ? t.slice(0, 58) + "…" : t; p.n.b.sayT = 3.5 + t.length * 0.06; } api.sfx.tone?.(880, 0.05, "sine", 0.05, 120); }
  function chat(v) { typing = v; box.hidden = !v; if (v) { inp.value = ""; dispatchEvent(new Event("blur")); inp.focus(); } else inp.blur(); }
  box.addEventListener("submit", (e) => { e.preventDefault(); const t = word(inp.value, 140); chat(false); if (t && on) { send({ k: "chat", t }); tell(`Ты: ${t}`, "chat"); } });
  inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); chat(false); } }); inp.addEventListener("blur", () => { if (typing) chat(false); });
  addEventListener("keydown", (e) => { if (!on || typing || e.repeat || e.ctrlKey || e.altKey || o.keyOf(e) !== "y" || !X.active() || X.paused() || e.target instanceof HTMLInputElement) return; e.preventDefault(); chat(true); });
  function mark() { const t = on ? `${info.name}: ${players.size + 1} в игре, чат на ${X.binds?.label(X.binds.at("y")) || "Y"}` : ""; if (line.textContent !== t) line.textContent = t; line.hidden = !on; }
  subs.add(mark);

  // ───────── открыть, войти, выйти ─────────
  function begin(i) { info = i; on = true; clearInterval(timer); timer = setInterval(tick, 50); sentWho = sentCar = ""; whoT = envT = 0; state = ""; fire(); }
  async function open(q) { leave(); await link.host(q); me = 0; begin({ name: word(q.name, 32), pvp: q.pvp !== false, pass: q.pass, max: q.max }); }
  async function join(q) { leave(); for (const id of [...players.keys()]) out(id); const ok = new Promise((y, n) => { welcome = y; setTimeout(() => n(Object.assign(new Error(WHY.silent), { code: "silent" })), 21000); }); ok.catch(() => {}); try { await link.join(q); await ok; } catch (e) { link.stop(); welcome = null; for (const id of [...players.keys()]) out(id); state = ""; throw e; } welcome = null; begin({ ...info, pass: q.pass }); jump = true; }
  function end(text) { leave(); if (text) { seen?.(text); api.toast(text, 4200); tell(text, "bad"); } }
  function leave() { const was = on; on = false; jump = false; free = false; cuffs = null; deals.clear(); clearInterval(timer); for (const id of [...players.keys()]) out(id); if (link.role) link.stop(); env = null; state = ""; if (typing) chat(false); if (was) fire(); }
  function beside(s) { if (P.car) X.exitCar(false); if (X.inside()) return; const h = G.nearestEdge(s.x, s.z, X.walkRoad, 60); let x = s.x + 2.5, z = s.z + 1.5; if (h) { const q = G.along(h.e, h.s); if (G.buildingAt(x, z, 0.6)) { x = q.x; z = q.z; } } o.teleport(x, z); }
  function go(id) { const p = players.get(id), s = p?.buf.at(-1); if (!s || s.fl & F.away) return "Он сейчас в меню"; if (P.cuffed) return "Ты в наручниках"; if (P.knocked || X.heat() >= 2) return P.knocked ? "Сначала встань" : "Сбрось хвост, потом телепорт"; if (X.inside()) return "Сначала выйди на улицу"; beside(s); return ""; }
  return {
    deals, open, join, leave, go, frame, render, shot, hit, hitCar, zap, lost, boom, players, link, kick: (id) => link.kick(id), sub: (f) => { subs.add(f); return () => subs.delete(f); }, set onEnd(f) { seen = f; },
    get free() { return free && on && host(); }, set free(v) { free = !!v; }, wanted: () => [...players.values()].filter((p) => p.s && p.s.heat >= 0.5 && !(p.s.fl & (F.cop | F.away))).map((p) => p.who.nick),
    get on() { return on; }, get host() { return host(); }, get info() { return info; }, get state() { return state; }, get me() { return me; }, get typing() { return typing; },
    cars: { *[Symbol.iterator]() { if (on) for (const p of players.values()) if (p.car) yield p.car; } }, ping: (id) => Math.round((host() ? link.peers.get(id)?.rtt : link.peers.get(0)?.rtt) || 0),
    hour: () => (on && !host() && env ? (env.h + (env.r ? (performance.now() - env.t) / 60000 : 0)) % 24 : null), get weather() { return on && !host() && env ? env.w : ""; }, _t: { players, read, write, F, SZ, tick },
  };
}
