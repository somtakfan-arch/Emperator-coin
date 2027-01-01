// Добыча с вырубленных. Ствол вылетает из рук, рюкзак слетает со спины, пачки денег и патроны рассыпаются рядом.
// «Обыскать» открывает их рюкзак: видно каждую вещь, забирать можно по одной или всё сразу.
// createSpoils(THREE, X, Q) → { spill, frisk, step, rob, back, forget, clear, stock, title, list, things }
import { LOOT, WEAPONS, BAGS, BAG_ORDER, bagKind, valueOf } from "./items.js";

const rnd = (a, b) => a + Math.random() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1)), pick = (L) => L[Math.floor(Math.random() * L.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
const KEEP = 180, FAR = 150, MOST = 18; // сколько секунд лежит, с какого расстояния пропадает, сколько тел помним
const GROUND = 0.055, REACH = 1.9;
const TINT = [null, [0.72, 0.95, 0.2], [0.74, 0.5, 0.98], [1, 0.72, 0.16]]; // точка над вещью: рюкзак, хороший ствол, топовый
// чем опытнее человек, тем дороже у него лежит: от сигарет и магнитол до золота и картин
const POOL = [
  ["cigs", "booze", "snack", "radio", "tools", "jeans", "meds", "ears"],
  ["phone", "watch", "ears", "perfume", "tablet", "sneakers", "jacket", "wine", "tyres"],
  ["laptop", "camera", "ring", "chain", "earrings", "handbag", "phone", "console"],
  ["swiss", "bonds", "ring", "chain", "ingot", "icon", "painting", "laptop"],
];
// запасной ствол, который иногда лежит в рюкзаке
const SPARE = [["pm", "osa", "tt"], ["tt", "nagan", "glock", "sawn"], ["glock", "uzi", "pump"], ["deagle", "pump", "uzi", "aksu"], ["ak", "aksu", "deagle", "ak"]];

export function createSpoils(THREE, X, Q) {
  const { P, C, scene, api, fmt } = X, list = [], things = [];
  const play = (n, o, v, rate = 1) => api.snd?.play(n, { v, rate, x: o.x, z: o.z, ref: 4 });
  const slotsOf = (k) => BAGS[k || "pockets"].slots, rank = (k) => BAG_ORDER.indexOf(k || "pockets");

  // ───────── модели на земле ─────────
  // вещь лежит так, как упала бы: ствол на боку, рюкзак на спинке. Одна сетка на материал, геометрия общая
  const lay = new Map();
  function model(id) {
    let L = lay.get(id);
    if (!L) {
      L = X.items.parts(id); const M = new THREE.Matrix4(), bb = new THREE.Box3();
      if (WEAPONS[id]) M.makeRotationZ(Math.PI / 2); else if (BAGS[id]) M.makeRotationX(-Math.PI / 2);
      for (const q of L) { q.geo.applyMatrix4(M); q.geo.computeBoundingBox(); bb.union(q.geo.boundingBox); }
      const c = bb.getCenter(new THREE.Vector3()); for (const q of L) { q.geo.translate(-c.x, -bb.min.y, -c.z); q.geo.computeBoundingBox(); q.geo.computeBoundingSphere(); }
      L.h = bb.max.y - bb.min.y; lay.set(id, L);
    }
    const g = new THREE.Group(); g.rotation.order = "YXZ";
    for (const q of L) { const m = new THREE.Mesh(q.geo, q.m); m.receiveShadow = true; m.castShadow = !!BAGS[id]; g.add(m); }
    g.userData.h = L.h; return g;
  }

  // ───────── что у человека с собой ─────────
  const rung = (lvl) => clamp(Math.floor(lvl / 6) + (Math.random() < 0.22 ? 1 : 0) - (Math.random() < 0.3 ? 1 : 0), 0, 3);
  // набить рюкзак бота перед выходом в город; остальное он награбит сам
  function stock(n) { const b = n.b, k = Math.min(slotsOf(b.bag) - 4, ri(1, 3) + Math.floor(b.lvl / 6) + (b.bag ? 1 : 0)); b.loot = []; for (let i = 0; i < k; i++) b.loot.push(pick(POOL[rung(b.lvl)])); }
  const cap = (n) => Math.max(5, slotsOf(n.b.bag) - 5); // сколько товара бот утащит

  function title(n) { return n.b?.r ? { who: n.b.r.nick, sub: `Уровень ${n.b.lvl}${n.b.r.crew === "solo" ? ", сам по себе" : `, «${Q.crew(n.b.r.crew)}»`}` } : n.heavy ? { who: "боец ОМОНа", sub: "Служебное, но теперь твоё" } : n.cop ? { who: "сержант", sub: "Служебное, но теперь твоё" } : n.gang ? { who: "боец", sub: `Банда «${X.OWNERS[n.gang].gang}»` } : { who: n.thief ? "карманник" : "бандит", sub: "" }; }

  function fill(n) {
    const b = n.b?.r ? n.b : null, S = [], bits = [], at = { x: n.x, z: n.z }, add = (id, k = 1, e) => { if (k > 0) S.push({ id, n: k, ...e }); }, ch = Math.random;
    let gun = null, kind = b?.bag || "pockets", cash = 0; const arms = [];
    if (b) {
      const L = b.lvl, G2 = b.guns || [], g = G2[b.cur] || G2[0]; if (g) gun = { id: g.id, mag: g.mag || 0 }; for (const q of G2) if (q !== g) add(q.id, 1, { mag: q.mag || 0 }); arms.push(...G2.map((q) => q.id));
      if (b.bag && ch() < 0.12 + L * 0.016) { const id = pick(SPARE[ch() < 0.15 ? 4 : clamp(Math.floor(L / 4), 0, 4)]); if (!arms.includes(id)) { add(id, 1, { mag: ri(0, WEAPONS[id].mag) }); arms.push(id); } }
      add("medkit", b.med + (ch() < 0.4 ? 1 : 0)); add("bandage", ri(0, 3)); if (ch() < 0.12 + L * 0.022) add(L > 11 && ch() < 0.5 ? "vest2" : "vest1");
      if (ch() < 0.35) add("picks", ri(2, 6)); if (ch() < 0.08 + L * 0.008) add("charge"); if (ch() < 0.12) add("jammer"); if (ch() < 0.22) add("energy", ri(1, 2));
      cash = b.cash; const have = {}; for (const id of b.loot) have[id] = (have[id] || 0) + 1; for (const [id, k] of Object.entries(have)) for (let i = k; i > 0; i -= LOOT[id].st) add(id, Math.min(i, LOOT[id].st));
    } else {
      const own = n.gunId || (n.cop ? "pm" : ch() < 0.5 ? "knife" : null), D = X.districtAt(n.x, n.z), held = X.guns.inHand?.(n); n.gunId = own || undefined;
      if (own) { arms.push(own); if (held || n.heavy) gun = { id: own, mag: ri(0, WEAPONS[own].mag || 0) }; else add(own, 1, { mag: ri(1, WEAPONS[own].mag || 1) }); }
      if (n.cop) { if (ch() < 0.4) add("bandage", ri(1, 2)); if (ch() < (n.heavy ? 0.4 : 0.15)) add("medkit"); if (ch() < (n.heavy ? 0.3 : 0.1)) add(n.heavy ? "vest2" : "vest1"); if (n.heavy ? ch() < 0.2 : ch() < 0.3) add(n.heavy ? "charge" : "baton"); if (ch() < 0.12) add("taser", 1, { mag: 1 }); }
      else { if (ch() < 0.5) add(pick(POOL[clamp(Math.round(D.wealth || 1), 0, 2)])); if (ch() < 0.35) add(pick(POOL[ri(0, 2)])); if (ch() < 0.3) add("picks", ri(1, 4)); if (ch() < 0.3) add("bandage"); }
      cash = Math.round((n.heavy ? 180 : n.cop ? 60 : 160) * rnd(0.6, 1.6)); if (n.cop && !arms.some((id) => WEAPONS[id].ammo)) arms.push("pm");
    }
    // патроны к своим стволам: часть рассыпалась, остальное на поясе
    const seen = new Set(); for (const id of arms) { const w = WEAPONS[id]; if (!w.ammo || seen.has(w.ammo)) continue; seen.add(w.ammo); const m = Math.max(w.mag, w.ammo === "cart" ? 2 : 6); add("am_" + w.ammo, m * ri(1, b ? 3 : 1)); if (seen.size === 1 && (b || n.heavy)) bits.push({ id: "am_" + w.ammo, n: Math.min(30, m) }); }
    const part = b ? Math.round((cash * rnd(0.3, 0.5)) / 10) * 10 : 0, k = part ? ri(2, 3) : 0; for (let i = 0; i < k; i++) bits.push({ id: "cash", n: Math.max(5, Math.round(part / k / 5) * 5) }); add("cash", Math.max(0, cash - part));
    // сверху то, ради чего лезут: стволы, деньги, снаряжение, потом товар от дорогого к дешёвому
    const lane = (s) => (WEAPONS[s.id] ? 0 : s.id === "cash" ? 1 : LOOT[s.id] ? 3 : 2); S.sort((p, q) => lane(p) - lane(q) || valueOf(q.id) * q.n - valueOf(p.id) * p.n);
    const size = Math.max(slotsOf(kind), Math.ceil(S.length / 6) * 6); while (S.length < size) S.push(null);
    return { n, ...title(n), kind, slots: S, gun, bits, ...at, t: 0, seen: false, worn: false };
  }

  // ───────── падение ─────────
  function toss(o, x, z, v = [0, 0, 0]) {
    // тело летит по удару, вещи — в стороны от него, иначе ствол окажется под человеком
    const a = hyp(v[0] || 0, v[2] || 0) > 0.4 ? Math.atan2(v[2], v[0]) + (Math.random() < 0.5 ? 1 : -1) * rnd(1, 2) : rnd(0, 6.28), s = o.type === "bit" ? rnd(1.4, 2.8) : o.type === "gun" ? rnd(2, 3) : rnd(1.7, 2.4);
    Object.assign(o, { x, y: o.type === "bag" ? 0.95 : 1.15, z, vx: (v[0] || 0) * 0.4 + Math.cos(a) * s, vy: rnd(1.2, 2.6), vz: (v[2] || 0) * 0.4 + Math.sin(a) * s, yaw: rnd(0, 6.28), wy: rnd(-5, 5), tx: rnd(-0.7, 0.7), tz: rnd(-0.7, 0.7), wx: rnd(-8, 8), wz: rnd(-8, 8), down: false, rest: false, t: 0 });
    o.g = model(o.id); scene.add(o.g); things.push(o); set(o); return o;
  }
  const set = (o) => { o.g.position.set(o.x, o.y + (o.down ? 0 : o.g.userData.h * 0.5 * Math.min(1, Math.abs(Math.sin(o.tx)) + Math.abs(Math.sin(o.tz)))), o.z); o.g.rotation.set(o.tx, o.yaw, o.tz); };
  function fly(o, dt) {
    o.vy -= 11.5 * dt; o.y += o.vy * dt; const x = o.x + o.vx * dt, z = o.z + o.vz * dt, [qx, qz] = X.collide(x, z, 0.24, null); if (hyp(qx - x, qz - z) > 0.01) { o.vx *= -0.3; o.vz *= -0.3; } o.x = qx; o.z = qz; o.yaw += o.wy * dt;
    if (o.down) { const k = Math.exp(-dt * 13); o.tx *= k; o.tz *= k; } else { o.tx += o.wx * dt; o.tz += o.wz * dt; }
    if (o.y <= GROUND) {
      o.y = GROUND; const hit = -o.vy; if (!o.down) { o.down = true; const wrap = (a) => a - Math.round(a / Math.PI / 2) * Math.PI * 2; o.tx = wrap(o.tx); o.tz = wrap(o.tz); }
      if (hit > 1.5) { play(o.type === "bag" ? "thud1" : o.type === "gun" ? pick(["clank0", "clank1"]) : "item", o, o.type === "bit" ? 0.16 : 0.42, o.type === "gun" ? rnd(1.5, 1.8) : rnd(0.95, 1.15)); o.vy = hit * 0.26; o.vx *= 0.5; o.vz *= 0.5; o.wy *= 0.5; } else { o.vy = 0; const f = Math.exp(-dt * 9); o.vx *= f; o.vz *= f; o.wy *= f; if (hyp(o.vx, o.vz) < 0.05 && Math.abs(o.tx) + Math.abs(o.tz) < 0.01) { o.rest = true; o.tx = o.tz = 0; } }
    }
    set(o);
  }
  const kill = (o) => { const i = things.indexOf(o); if (i >= 0) things.splice(i, 1); scene.remove(o.g); };
  function gone(r) { const i = list.indexOf(r); if (i >= 0) list.splice(i, 1); for (const o of things.filter((q) => q.rec === r)) kill(o); if (r.n?.sp === r) { r.n.sp = null; if (r.n.looted === false) r.n.looted = true; } }

  // человека вырубили: v — с какой скоростью отлетел
  function spill(n, v) {
    if (n.sp && list.includes(n.sp)) return n.sp; const r = fill(n); n.sp = r; list.push(r); if (list.length > MOST) gone(list.find((q) => q !== r && hyp(q.x - P.x, q.z - P.z) > 12) || list[0]);
    if (r.gun) { toss({ type: "gun", id: r.gun.id, mag: r.gun.mag, rec: r }, n.x, n.z, v); if (n.b?.r) { n.b.guns = (n.b.guns || []).filter((q) => q.id !== r.gun.id); n.b.cur = 0; } else if (n.b) n.b.guns = null; }
    if (r.kind !== "pockets") { X.setBag(n.rig, null); toss({ type: "bag", id: r.kind, rec: r }, n.x, n.z, v); }
    for (const q of r.bits) toss({ type: "bit", id: q.id, n: q.n, rec: r }, n.x, n.z, v); return r;
  }

  // рюкзак убитого игрока: открыть можно, только если сервер отдал его тебе (claim)
  function lay2({ who, kind, slots, x, z, claim }) { const r = { n: null, who, sub: "", kind, slots, gun: null, bits: [], x, z, t: 0, seen: true, worn: true, claim }; list.push(r); toss({ type: "bag", id: kind, rec: r }, x, z); return r; }
  // ───────── забрать ─────────
  const better = (k) => rank(k) > rank(bagKind(C));
  const spare = (k) => { if (!k || k === "pockets") return; C.spare ||= {}; C.spare[k] = (C.spare[k] || 0) + 1; };
  // их рюкзак: лучше своего — надевает, нет — складывает на продажу
  function wear(r) {
    if (r.worn || r.kind === "pockets") return ""; r.worn = true; const mine = bagKind(C), up = better(r.kind); if (up) X.bag.setBag(r.kind); spare(up ? mine : r.kind); const o = things.find((q) => q.rec === r && q.type === "bag"); if (o) kill(o); api.persist();
    return up ? `надел: ${BAGS[r.kind].n.toLowerCase()}, ${slotsOf(r.kind)} слотов` : `${BAGS[r.kind].n.toLowerCase()} на продажу`;
  }
  function takeGun(o) {
    const w = WEAPONS[o.id]; if (X.bag.grab({ id: o.id, n: 1, mag: o.mag })) { kill(o); api.snd?.play("cock", { v: 0.45 }); api.toast(`Подобрал: ${w.n}`, 1200); }
    else { // руки и сумка заняты: меняет на то, что держит
      const i = X.guns.cur, h = i >= 0 && i < 3 ? C.hands[i] : null; if (!h) { api.toast("Руки и сумка заняты", 1300); return; } kill(o); C.hands[i] = { id: o.id, mag: o.mag }; X.guns.select(i); toss({ type: "gun", id: h.id, mag: h.mag || 0, rec: null }, P.x, P.z); api.toast(`Сменил ${WEAPONS[h.id].n} на ${w.n}`, 1500);
    } api.persist(); X.onBag();
  }
  let got = null; // что подобрал на ходу: одна надпись на всё сразу
  function collect(o) { const k = X.bag.grab({ id: o.id, n: o.n }); if (!k) { o.t = -4; return; } kill(o); got ||= { t: 0, cash: 0, ammo: 0 }; got.t = 0.35; if (o.id === "cash") got.cash += k; else got.ammo += k; if (o.id === "cash") api.sfx.coin?.(); else api.snd?.play("item", { v: 0.4 }); }

  function open(r) {
    if (!r) return; if (r.claim) { r.claim(); return; } if (!r.seen) { r.seen = true; X.addHeat(r.n?.cop ? 0.3 : 0.15); C.stats.looted = (C.stats.looted || 0) + 1; X.event("loot"); } api.snd?.play("zip", { v: 0.5 });
    const p = r.kind === "pockets"; X.bag.open({ title: p ? `Карманы: ${r.who}` : `${BAGS[r.kind].n}: ${r.who}`, sub: r.sub, slots: () => r.slots, takeOnly: true, pack: { get kind() { return p || r.worn ? null : r.kind; }, up: () => better(r.kind), wear: () => wear(r) }, onClose: () => shut(r) });
  }
  function shut(r) { if (r.slots.some(Boolean)) return; if (r.n?.sp === r) r.n.looted = true; r.empty = true; if (r.kind === "pockets" || r.worn) { if (!things.some((o) => o.rec === r)) gone(r); } }
  const frisk = (n) => open(n.sp && list.includes(n.sp) ? n.sp : (() => { const r = fill(n); if (r.gun) { r.slots.unshift({ id: r.gun.id, n: 1, mag: r.gun.mag }); r.gun = null; } n.sp = r; list.push(r); return r; })());

  // ───────── бот обыскал лежащего ─────────
  // забирает деньги, товар, аптечки, сумку, если своей нет, и ствол получше. Всё это потом выпадет из него
  function rob(n, v) {
    const b = n.b, r = v.sp; v.looted = true; if (!r || !list.includes(r)) { b.cash += 60; return; }
    if (rank(r.kind) > rank(b.bag) && !r.worn) { b.bag = r.kind; X.setBag(n.rig, r.kind); } const arms = r.gun && things.some((o) => o.rec === r && o.type === "gun") ? [r.gun] : [];
    for (const o of things) if (o.rec === r && o.type === "bit" && o.id === "cash") b.cash += o.n;
    for (const s of r.slots) if (s) { if (s.id === "cash") b.cash += s.n; else if (s.id === "medkit") b.med = Math.min(6, b.med + s.n); else if (LOOT[s.id]) for (let i = 0; i < s.n && b.loot.length < cap(n); i++) b.loot.push(s.id); else if (WEAPONS[s.id]) arms.push(s); }
    const top = arms.sort((p, q) => WEAPONS[q.id].price - WEAPONS[p.id].price)[0]; if (top && WEAPONS[top.id].price > Math.max(0, ...(b.guns || []).map((g) => WEAPONS[g.id].price))) { b.guns = [{ id: top.id, mag: WEAPONS[top.id].mag || 0 }, b.guns?.[0]].filter(Boolean); b.cur = 0; n.gunId = top.id; }
    gone(r);
  }
  // сам очнулся: не успели обыскать — собрал своё, обыскали — убегает пустой
  function back(n) {
    const b = n.b, r = n.sp; n.sp = null; if (!r) return !b.dead || b.guns?.length > 0; const mine = !r.seen && list.includes(r) && things.some((o) => o.rec === r && o.type === "gun");
    if (mine) { b.guns = [{ id: r.gun.id, mag: r.gun.mag }, ...(b.guns || [])].slice(0, 2); b.cur = 0; n.gunId = r.gun.id; if (b.bag) X.setBag(n.rig, b.bag); r.n = null; gone(r); return true; }
    r.n = null; b.guns = [{ id: "knife", mag: 0 }]; b.cur = 0; b.loot = []; b.cash = 0; b.med = 0; b.poor = true; return false;
  }
  // мент или бандит встал сам: свой ствол поднимает, если его никто не тронул. Обысканный уходит, вещи остаются лежать
  function rose(n) { const r = n.sp; if (!r || n.b?.r) return; if (!r.seen && things.some((o) => o.rec === r && o.type === "gun")) { r.n = n.sp = null; gone(r); } else forget(n); }
  const forget = (n) => { if (n.sp) { n.sp.n = null; n.sp = null; } }; // хозяина переселили, вещи остались лежать

  // ───────── кадр ─────────
  function step(dt, near) {
    const foot = !P.car && !P.doll && !P.knocked && !X.inside();
    for (let i = things.length - 1; i >= 0; i--) {
      const o = things[i], d = hyp(P.x - o.x, P.z - o.z); o.t += dt; if (!o.rec && (o.t > KEEP || d > FAR)) { kill(o); continue; }
      if (o.type === "bit" && foot && o.t > 0.45 && d < 2.6 && (P.y || 0) < 1) { const k = Math.min(1, dt * (d < 1.4 ? 14 : 7)); o.x += (P.x - o.x) * k; o.z += (P.z - o.z) * k; o.y += (0.7 - o.y) * k; o.rest = false; o.vy = 0; set(o); if (d < 0.75) { collect(o); continue; } } // мелочь сама липнет к рукам
      else if (!o.rest) fly(o, dt);
      o.g.visible = d < (o.type === "bit" ? 40 : 75) && (d < 5 || Q.shown(o.x, o.z, 0.6, 0.6)); if (!foot || o.type === "bit") continue;
      Q.dots.add(o.x, o.y + 0.22, o.z, d, 26, TINT[o.type === "bag" ? (o.rec.empty ? 0 : 1) : WEAPONS[o.id].price >= 14000 ? 3 : WEAPONS[o.id].price >= 5000 ? 2 : 0]); if (d > REACH) continue;
      if (o.type === "gun") near(d - 0.15, { title: WEAPONS[o.id].n, label: "Подобрать", fn: () => takeGun(o) });
      else { const r = o.rec; if (r.empty) near(d, { title: BAGS[r.kind].n, label: better(r.kind) ? "Надеть" : "Взять на продажу", fn: () => { const t = wear(r); api.toast(t[0].toUpperCase() + t.slice(1), 1500); shut(r); } }); else near(d, { title: `Рюкзак: ${r.who}`, label: "Открыть", fn: () => open(r) }); }
    }
    for (let i = list.length - 1; i >= 0; i--) { const r = list[i], d = hyp(P.x - r.x, P.z - r.z); r.t += dt; if (d > FAR || (r.t > KEEP && d > 25) || (r.empty && r.t > KEEP * 0.4 && d > 12) || (r.empty && (r.worn || r.kind === "pockets") && !things.some((o) => o.rec === r))) gone(r); }
    if (got && (got.t -= dt) <= 0) { api.toast([got.cash ? `+${fmt(got.cash)}` : "", got.ammo ? `патроны +${got.ammo}` : ""].filter(Boolean).join(", "), 1000); got = null; api.persist(); }
  }
  function clear() { for (const r of [...list]) gone(r); for (const o of [...things]) kill(o); }
  return { lay: lay2, gone, spill, frisk, step, rob, back, rose, forget, clear, stock, title, list, things, open, cap, wear, POOL };
}
