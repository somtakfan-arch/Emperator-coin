// Чёрный рынок: подвалы по всей Москве. Стволы висят на стене, патроны и сумки на стеллаже,
// барыга скупает награбленное по цене дня. Через телефон можно заказать закладку.
import { LOOT, CATS, WEAPONS, AMMO, GEAR, BAGS, BAG_ORDER, nameOf, bagKind, endless } from "./items.js";

const STOCK = ["knife", "bat", "crowbar", "taser", "osa", "pm", "nagan", "tt", "glock", "deagle", "sawn", "pump", "uzi", "aksu", "ak"];
const GEARS = ["bandage", "medkit", "mask", "vest1", "vest2", "jammer", "charge"];

export function createMarket(X) {
  const { THREE, C, P, G, save, api, bag, items, kit, fmt } = X;
  const K = X.interiors.kit, { Room, shell, lights, finish, tx, col, glow, std, G: GEO, wood, canvasTex } = K, F = X.interiors.F;
  C.drop = C.drop || null; // заказанная закладка: { list, x, z, name }
  const level = () => X.life?.level?.() || 1;

  // ───────── цены дня: у каждой категории свой спрос, одна сегодня в цене ─────────
  const day = () => Math.floor(Date.now() / 86400000);
  const h01 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const catList = Object.keys(CATS);
  const hot = () => catList[Math.floor(h01(day() * 3.7) * catList.length)];
  const demand = (cat) => (cat === hot() ? 1.45 : 0.82 + h01(day() * 1.3 + catList.indexOf(cat) * 9.1) * 0.36);
  const RATE = 0.68; // доля цены, которую даёт барыга

  // ───────── продать награбленное ─────────
  // S — откуда: сумка и багажник своей тачки, если она рядом
  function sources() {
    const L = [["сумка", bag.bagSlots()]], c = X.ownCar();
    if (c && Math.hypot(c.x - P.x, c.z - P.z) < 45) L.push(["багажник", bag.trunkSlots(c.id)]);
    return L;
  }
  function sell(rate = RATE, title = "Барыга", dealer = false) {
    const src = sources(), by = new Map();
    for (const [, S] of src) for (const s of S) if (s && LOOT[s.id]) { const c = LOOT[s.id].cat; const v = LOOT[s.id].v * s.n * rate * (dealer ? demand(c) : 1); const q = by.get(c) || { v: 0, n: 0 }; q.v += v; q.n += s.n; by.set(c, q); }
    const old = Math.round(C.goods * (dealer ? 0.8 : rate)); // хабар с карманок и домов
    // стволы и снятые с людей рюкзаки берёт только барыга и только отдельно: вместе с товаром их не продашь случайно
    const guns = []; if (dealer) for (const [, S] of src) S.forEach((s, i) => { if (s && WEAPONS[s.id]) guns.push([S, i, Math.round(WEAPONS[s.id].price * 0.25)]); });
    const bags = dealer ? Object.entries(C.spare || {}).filter(([k, n]) => n > 0 && BAGS[k]) : [], bagV = bags.reduce((a, [k, n]) => a + BAGS[k].price * 0.3 * n, 0), bagN = bags.reduce((a, [, n]) => a + n, 0), gunV = guns.reduce((a, g) => a + g[2], 0);
    const cashIn = (v, t) => { v = Math.round(v); C.cash += v; C.stats.fenced = (C.stats.fenced || 0) + v; X.onBag(); api.persist(); api.sfx.big(); api.toast(`${t}, +${fmt(v)} налом`, 1700); X.event("fence"); sell(rate, title, dealer); };
    const total = Math.round([...by.values()].reduce((a, q) => a + q.v, 0)) + old;
    const doSell = (cat) => {
      let v = 0; for (const [, S] of src) for (let i = 0; i < S.length; i++) { const s = S[i]; if (s && LOOT[s.id] && (!cat || LOOT[s.id].cat === cat)) { v += LOOT[s.id].v * s.n * rate * (dealer ? demand(LOOT[s.id].cat) : 1); S[i] = null; } }
      if (!cat) { v += old; C.goods = 0; } v = Math.round(v); C.cash += v; C.stats.fenced = (C.stats.fenced || 0) + v; X.onBag(); api.persist(); api.sfx.big(); api.toast(`Продал, +${fmt(v)} налом`, 1700); X.event("fence"); if (cat) sell(rate, title, dealer);
    };
    X.dialog({ title, text: total || guns.length || bagN ? `Беру всё${src.length > 1 ? ", и из багажника тоже" : ""}. ${dealer ? `Сегодня в цене ${CATS[hot()]}.` : "Полцены, зато без вопросов."}` : "Пустой пришёл? Неси товар, поговорим.", options: [
      { label: `Продать всё за ${fmt(total)}`, main: true, disabled: total < 1, fn: () => doSell(null) },
      ...[...by].sort((a, b) => b[1].v - a[1].v).map(([c, q]) => ({ label: `${CATS[c][0].toUpperCase() + CATS[c].slice(1)}: ${fmt(Math.round(q.v))}`, sub: `${q.n} шт.${dealer ? (demand(c) > 1.2 ? ", цена сегодня отличная" : demand(c) < 0.92 ? ", сегодня берут плохо" : "") : ""}`, keep: true, fn: () => doSell(c) })),
      ...(guns.length ? [{ label: `Стволы из сумки: ${fmt(gunV)}`, sub: `${guns.length} шт. Те, что в руках, останутся у тебя`, keep: true, fn: () => { for (const [S, i] of guns) S[i] = null; cashIn(gunV, "Сдал стволы"); } }] : []),
      ...(bagN ? [{ label: `Снятые рюкзаки: ${fmt(Math.round(bagV))}`, sub: `${bagN} шт.`, keep: true, fn: () => { C.spare = {}; cashIn(bagV, "Сдал рюкзаки"); } }] : []),
      { label: "Уйти" },
    ] });
  }

  // ───────── купить ─────────
  const spec = (w) => (w.cls === "melee" ? `Урон ${w.dmg}, бьёт ${w.rpm > 100 ? "быстро" : w.rpm > 85 ? "средне" : "медленно"}` : w.stun ? `Валит на ${w.stun} секунд, без убийства` : `Урон ${w.dmg}${w.pel ? ` × ${w.pel} дробин` : ""}, магазин ${w.mag}, ${w.auto ? "очередями" : "одиночными"}, бьёт до ${w.rng} м`);
  function buyGun(id, k = 1) {
    const w = WEAPONS[id], price = Math.round(w.price * k), lock = level() < (w.lvl || 1), am = w.ammo && AMMO[w.ammo];
    X.dialog({ title: w.n, text: `${spec(w)}.${w.note ? ` ${w.note[0].toUpperCase() + w.note.slice(1)}.` : ""}${am ? ` Патроны: ${am.n.toLowerCase()}, у тебя ${C.ammo[w.ammo] || 0}.` : ""}`, options: [
      { label: lock ? `С ${w.lvl} уровня` : `Купить за ${fmt(price)}`, main: !lock, disabled: lock || X.money() < price, sub: lock ? "барыга тебя ещё не знает" : bag.hasWeapon(id) ? "такой у тебя уже есть" : "", fn: () => { if (!C.hands.includes(null) && !bag.room(bag.bagSlots(), id)) { api.toast("Некуда положить: руки и сумка заняты", 1500); return; } if (!X.pay(price)) return; bag.giveWeapon(id); if (w.ammo) bag.addAmmo(w.ammo, w.mag); api.sfx.big(); api.toast(`${w.n} твой`, 1400); X.event("buygun"); } },
      ...(am ? [{ label: `Патроны ${am.pack} шт. за ${fmt(am.price)}`, sub: bag.ammoRoom(w.ammo) < am.pack ? "больше на пояс не влезет" : "", keep: true, disabled: X.money() < am.price || bag.ammoRoom(w.ammo) < am.pack, fn: () => { if (X.pay(am.price)) { bag.addAmmo(w.ammo, am.pack); api.sfx.coin?.(); buyGun(id, k); } } }] : []),
      { label: "Назад" },
    ] });
  }
  function buyAmmo() {
    X.dialog({ title: "Патроны", text: "Лежат на поясе, места в сумке не занимают.", options: [...Object.entries(AMMO).map(([t, a]) => ({ label: `${a.n}, ${a.pack} шт. за ${fmt(a.price)}`, sub: `у тебя ${C.ammo[t] || 0}${bag.ammoRoom(t) < a.pack ? ", больше не влезет" : ""}`, keep: true, disabled: X.money() < a.price || bag.ammoRoom(t) < a.pack, fn: () => { if (X.pay(a.price)) { bag.addAmmo(t, a.pack); api.sfx.coin?.(); buyAmmo(); } } })), { label: "Назад" }] });
  }
  function buyGear() {
    X.dialog({ title: "Снаряжение", text: "Броня, маски, аптечки и всё для сейфов.", options: [
      { label: `Отмычки, 5 штук за ${fmt(350)}`, sub: `у тебя ${C.picks}`, keep: true, disabled: X.money() < 350, fn: () => { if (X.pay(350)) { C.picks += 5; api.persist(); buyGear(); } } },
      ...GEARS.flatMap((id) => (endless(id) ? [1, 10] : [1]).map((k) => ({ label: `${GEAR[id].n}, ${k > 1 ? `${k} штук за ` : ""}${fmt(GEAR[id].v * k)}`, sub: k > 1 ? `у тебя ${bag.count(id)}, в сумке занимают один слот` : GEAR[id].desc, keep: true, disabled: X.money() < GEAR[id].v * k, fn: () => { if (!bag.room(bag.bagSlots(), id)) { api.toast("Сумка забита", 1100); return; } if (X.pay(GEAR[id].v * k)) { let n = k; if (GEAR[id].armor && !(C.armor > 0)) { C.armor = GEAR[id].armor; api.toast("Надел броню", 1100); n--; } if (n) bag.add(id, n); api.sfx.coin?.(); buyGear(); } } }))),
      { label: "Назад" }] });
  }
  function buyBag() {
    const cur = BAG_ORDER.indexOf(bagKind(C));
    X.dialog({ title: "Сумки", text: `Сейчас: ${BAGS[bagKind(C)].n.toLowerCase()}, ${BAGS[bagKind(C)].slots} слотов.`, options: [...BAG_ORDER.slice(1).map((k, i) => { const b = BAGS[k], own = i + 1 <= cur, lock = level() < b.lvl; return { label: own ? `${b.n}: есть` : `${b.n}, ${fmt(b.price)}`, sub: lock && !own ? `с ${b.lvl} уровня` : `${b.slots} слотов`, main: i === cur, disabled: own || lock || X.money() < b.price, fn: () => { if (X.pay(b.price)) { bag.setBag(k); api.sfx.big(); api.toast(`${b.n}: ${b.slots} слотов`, 1500); } } }; }), { label: "Назад" }] });
  }

  // ───────── подвал ─────────
  let room = null;
  function build(mk) {
    const W = 9.4, D = 7.6, H = 2.75, R = Room(W, D, H);
    shell(R, { floor: "concrete", floorColor: "#8f8d88", floorRough: 1, floorShine: 0.25, wall: "brickold", wallColor: "#a57a66", ceil: "#4e4a45", skirting: "#3a3834" });
    lights(R, { hemi: 0.42, sun: 0.35, sky: "#e8dcc8", ground: "#3a332c", points: [[-2.6, 2.2, -1.6, "#ffd9a0", 7, 7], [2.4, 2.2, -1.8, "#ffd9a0", 7, 7], [0.6, 2.2, 2.0, "#ffc98a", 4, 6]] });
    R.sunLight.position.set(1.5, 9, 2.5);
    const pipe = col("#6d6a64", 0.5, 0.7);
    for (const z of [-D / 2 + 0.4, D / 2 - 0.5]) { const p = R.mesh(GEO.cyl, pipe, 0, H - 0.2, z, 0.06, W - 0.3, 0.06); p.rotation.z = Math.PI / 2; }
    for (const [x, y, z] of [[-2.6, 2.3, -1.6], [2.4, 2.3, -1.8], [0.6, 2.3, 2.0]]) { R.mesh(GEO.cyl, col("#26241f", 0.5), x, y + 0.26, z, 0.008, 0.5, 0.008); R.mesh(GEO.cone, col("#2f4a3a", 0.4, 0.4), x, y + 0.05, z, 0.24, 0.16, 0.24); R.mesh(GEO.sph, glow("#ffdf9a", 2.2), x, y - 0.03, z, 0.05, 0.06, 0.05).castShadow = false; }
    F.door(R, 3.4, D / 2 - 0.1, Math.PI, "Выход", "#3a3f46");
    R.spawn = { x: 3.4, z: D / 2 - 1.05, dir: 0 };
    R.spots.push({ id: "exit", x: 3.4, z: D / 2 - 0.65, r: 0.8, label: "На улицу" });

    const S = { R, people: [], acts: [], mk, update, render, hurt, shot() {}, shotAt() {}, smash() {}, leave };
    // оружейная стена: перфорированный щит, подсветка, под каждым стволом ценник
    const board = tx("seam", { color: "#4a4d50", shine: 0.5 }), wz = -D / 2 + 0.16;
    R.mesh(GEO.box, board, -0.9, 1.45, wz - 0.03, 6.6, 2.0, 0.05);
    R.mesh(GEO.box, glow("#ffe9c4", 1.4), -0.9, 2.5, wz + 0.05, 6.4, 0.03, 0.05).castShadow = false;
    const place = (id, x, y) => {
      const w = WEAPONS[id], g = items.model(id), wrap = new THREE.Group(); wrap.add(g); g.rotation.y = -Math.PI / 2; if (w.cls === "melee") { g.rotation.set(0, -Math.PI / 2, 0); }
      const bb = new THREE.Box3().setFromObject(wrap), c = bb.getCenter(new THREE.Vector3()); g.position.x -= c.x; g.position.y -= c.y; wrap.position.set(x, y, wz + 0.07); wrap.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); R.root.add(wrap);
      const lock = level() < (w.lvl || 1), t = canvasTex(`tag${id}${lock}`, 256, 64, (q, a, b) => { q.fillStyle = "#1b1b1f"; q.fillRect(0, 0, a, b); q.fillStyle = lock ? "#8b8e98" : "#ffb84a"; q.font = "700 25px 'Golos Text', sans-serif"; q.textAlign = "center"; q.fillText(w.n.replace("Помповое ", "").replace("Травмат ", ""), a / 2, 27); q.fillStyle = "#f4efe4"; q.font = "600 24px 'Golos Text', sans-serif"; q.fillText(lock ? `с ${w.lvl} уровня` : fmt(w.price), a / 2, 54); });
      R.mesh(GEO.plane, std(`tagm${id}${lock}`, { map: t, roughness: 0.7, emissive: "#fff", emissiveMap: t, emissiveIntensity: 0.35 }), x, y - (w.two || w.cls === "auto" ? 0.2 : 0.19), wz + 0.02, 0.36, 0.09, 1).castShadow = false;
      S.acts.push({ x, z: wz + 0.95, y, r: 0.85, label: `${w.n}: ${lock ? `с ${w.lvl} уровня` : fmt(w.price)}`, fn: () => buyGun(id) });
    };
    // длинные сверху, короткие ниже
    [["ak", -3.55], ["aksu", -2.5], ["pump", -1.3], ["sawn", -0.1], ["uzi", 0.8], ["bat", 1.7]].forEach(([id, x]) => place(id, x, 2.1));
    [["deagle", -3.8], ["glock", -3.2], ["tt", -2.6], ["nagan", -2.0], ["pm", -1.4], ["osa", -0.8], ["taser", -0.2], ["knife", 0.45], ["crowbar", 1.35]].forEach(([id, x]) => place(id, x, 1.5));
    // верстак под стеной с патронами
    const bench = wood("#5a4030", 0.8, 0.4); R.mesh(GEO.box, bench, -0.9, 0.86, wz + 0.28, 6.4, 0.06, 0.6); for (const x of [-3.9, -0.9, 2.1]) R.mesh(GEO.box, bench, x, 0.42, wz + 0.28, 0.08, 0.84, 0.5); R.boxes.push([-4.2, -D / 2, 2.4, wz + 0.6, 0.9]);
    const crate = tx("plank", { color: "#6a7048", nk: 0.6 }), brass = col("#c9a14a", 0.3, 1);
    for (let i = 0; i < 7; i++) { const x = -3.7 + i * 0.9; R.mesh(GEO.box, crate, x, 0.99, wz + 0.3, 0.42, 0.2, 0.3, (i % 3 - 1) * 0.12); if (i % 2) for (let k = 0; k < 9; k++) R.mesh(GEO.cyl, brass, x - 0.14 + (k % 5) * 0.07, 1.12, wz + 0.24 + Math.floor(k / 5) * 0.09, 0.012, 0.07, 0.012); }
    for (let i = 0; i < 3; i++) R.mesh(GEO.box, crate, -3.2 + i * 2.4, 0.2, wz + 0.3, 0.8, 0.34, 0.45);
    // стеллаж со снаряжением и сумками у левой стены
    const st = col("#4c5056", 0.45, 0.6), sx = -W / 2 + 0.42;
    for (const z of [-0.9, 2.5]) for (const dx of [-0.24, 0.24]) R.mesh(GEO.box, st, sx + dx, 1.05, z, 0.04, 2.1, 0.04); for (const y of [0.25, 0.95, 1.6]) R.mesh(GEO.box, st, sx, y, 0.8, 0.56, 0.035, 3.5); R.boxes.push([-W / 2, -1.0, sx + 0.3, 2.6, 2.1]);
    BAG_ORDER.slice(1).forEach((k, i) => { const b = kit.bagModel(k); if (k === "huge") { b.rotation.y = Math.PI / 2; const q = new THREE.Box3().setFromObject(b); b.position.set(sx + 0.1 - (q.min.x + q.max.x) / 2, 0.01 - q.min.y, 3.12 - (q.min.z + q.max.z) / 2); R.root.add(b); return; } /* большой стоит на полу */ b.position.set(sx + 0.05, 0.95 + 0.02, -0.5 + i * 0.85); const bb = new THREE.Box3().setFromObject(b); b.position.y += 0.97 - bb.min.y; b.position.z += (-0.5 + i * 0.85) - (bb.min.z + bb.max.z) / 2; b.position.x += sx - (bb.min.x + bb.max.x) / 2; R.root.add(b); });
    let gz = -0.7; for (const id of ["medkit", "medkit", "bandage", "mask", "vest1", "vest2", "jammer", "charge", "medkit"]) { const m = items.model(id), bb = new THREE.Box3().setFromObject(m), s = bb.getSize(new THREE.Vector3()); m.position.set(sx, 1.62 - bb.min.y, gz + s.z / 2); m.rotation.y = Math.PI / 2; R.root.add(m); gz += Math.max(0.24, Math.max(s.x, s.z) + 0.05); if (gz > 2.3) break; }
    for (let i = 0; i < 4; i++) R.mesh(GEO.box, crate, sx, 0.45, -0.5 + i * 0.85, 0.44, 0.36, 0.6);
    S.acts.push({ x: sx + 0.85, z: 0.0, r: 0.9, label: "Сумки", fn: buyBag }, { x: sx + 0.85, z: 1.7, r: 0.9, label: "Снаряжение и броня", fn: buyGear }, { x: 1.9, z: wz + 1.0, r: 0.7, label: "Патроны", fn: buyAmmo });
    // стол барыги: весы, деньги, ноутбук, лампа
    const tx0 = 2.9, tz0 = -1.0; F.table(R, tx0, tz0, 0, 1.9, 0.85, 0.78, "#4a3324", "#1b1b1f"); R.boxes[R.boxes.length - 1][4] = 0.8;
    const cash = col("#7d9a72", 0.8); for (let i = 0; i < 11; i++) R.mesh(GEO.box, cash, tx0 - 0.6 + (i % 4) * 0.17, 0.82 + Math.floor(i / 4) * 0.025, tz0 + 0.05, 0.15, 0.024, 0.07, (i % 3) * 0.05);
    const lp = items.model("laptop"); lp.position.set(tx0 + 0.45, 0.805, tz0 - 0.05); R.root.add(lp); const ig = items.model("ingot"); ig.position.set(tx0 + 0.02, 0.805, tz0 + 0.2); R.root.add(ig); const cm = items.model("camera"); cm.position.set(tx0 - 0.1, 0.805, tz0 - 0.2); R.root.add(cm);
    F.painting(R, 3.7, 1.6, -D / 2 + 0.12, 0, 17); F.boxes(R, W / 2 - 0.8, 1.3, 5); F.sofa(R, -0.6, D / 2 - 0.62, Math.PI, "#4a3a30", 2.0); F.poster(R, 1.4, 1.55, D / 2 - 0.12, Math.PI, "#1b1b1f", "#ffb84a", "ТЕНЬ");
    S.acts.push({ x: tx0, z: tz0 + 0.95, r: 1.1, get label() { const n = X.armory?.count() || 0; return n ? `Забрать заказ, вещей: ${n}` : "Барыга: сбыть товар"; }, fn: talk });
    // заказы из интернета лежат коробками у стола
    if (X.armory?.count()) { const cb = col("#b08a5c", 0.86), tape = col("#d8cfae", 0.5); for (const [x, y, z, w, h, d, r] of [[4.12, 0.2, -0.95, 0.52, 0.4, 0.42, 0.08], [4.14, 0.55, -0.93, 0.42, 0.3, 0.36, -0.14], [4.1, 0.16, -0.3, 0.44, 0.32, 0.4, 0.3]]) { R.mesh(GEO.box, cb, x, y, z, w, h, d, r); R.mesh(GEO.box, tape, x, y, z, w * 1.004, h * 1.004, 0.055, r); } R.boxes.push([3.85, -1.2, 4.4, -0.1, 0.6]); }
    // люди: барыга за столом и его охранник у двери
    const mkMan = (o, x, z, dir) => { const rig = kit.makeHuman(o); R.scene.add(rig.root); const p = { rig, x, z, dir, hdir: dir, phase: Math.random() * 6, state: "idle", hands: false, seed: Math.random() * 9 }; S.people.push(p); return p; };
    mkMan({ top: "#2a2d33", pants: "#1b1d22", skin: "#d9a882", hair: "#1b1410", look: "jacket", beard: true, hat: "cap", hatColor: "#1b1b1f", chain: true, watch: true }, tx0, tz0 - 0.78, Math.PI);
    const g = mkMan({ top: "#17181b", pants: "#17181b", skin: "#c68f6a", hair: "#111", look: "suit", shades: true, hairStyle: "bald", shoeLook: "shoes", shoes: "#0d0d0f" }, 2.0, D / 2 - 0.75, Math.PI * 0.1); g.gunId = "uzi";
    finish(R); S.t = 0; return S;
  }
  let S = null;
  function update(dt, near) {
    S.t += dt; const me = X.me(), fx = me.x - Math.sin(me.dir) * 0.3, fz = me.z - Math.cos(me.dir) * 0.3; let b = null, bd = 1e9;
    for (const a of S.acts) { let d = Math.hypot(a.x - fx, a.z - fz); X.dot(a.x, a.y || 1.2, a.z, d, 7); if (d > a.r) continue; if (a.y) d += Math.abs(X.look.pitch - (a.y > 1.8 ? 0.02 : -0.22)) * 1.6; if (d < bd) { bd = d; b = a; } }
    if (b) near(Math.min(0.6, bd), { label: b.label, fn: b.fn });
    for (const p of S.people) { const d = Math.hypot(p.x - me.x, p.z - me.z), a = d < 4 ? Math.atan2(-(me.x - p.x), -(me.z - p.z)) : p.hdir, lim = Math.atan2(Math.sin(a - p.hdir), Math.cos(a - p.hdir)), t = p.hdir + Math.max(-1.3, Math.min(1.3, lim)); p.dir += Math.atan2(Math.sin(t - p.dir), Math.cos(t - p.dir)) * Math.min(1, dt * 3); }
  }
  function render() {
    for (const p of S.people) {
      kit.pose(p.rig, p.phase, false, false, 0, 0); p.rig.root.position.set(p.x, 0, p.z); p.rig.root.rotation.set(0, p.dir, 0);
      if (p.gunId) X.guns.guardPose(p); else { p.rig.arms[0].rotation.x = 0.7; p.rig.arms[1].rotation.x = 0.6 + Math.sin(S.t * 1.7) * 0.1; }
    }
  }
  // тут не стреляют: охранник вежливо напомнит
  function hurt() { api.toast("Барыга: ствол убери. Тут все свои", 1600); X.guns.select(-1); }
  function leave() { if (!S) return; for (const p of S.people) { X.guns.setHoldOff(p); p.rig.dispose?.(); } S = null; }
  function enter(mk) {
    if (X.heat() >= 3) { X.say(mk.name, "Из-за двери: «За тобой хвост. Скинь ментов и приходи»."); return; }
    S = build(mk); if (!X.enterRoom(S.R, "market", S)) { S = null; return; }
    if (!C.flags.marketTip) { C.flags.marketTip = true; api.toast("Подходи к стене: каждый ствол можно взять в руки за деньги. Барыга за столом скупает товар", 3600); }
  }
  function talk() {
    X.dialog({ title: "Барыга", text: `Сегодня в цене ${CATS[hot()]}. Беру из сумки${sources().length > 1 ? " и из твоего багажника" : "; подгонишь тачку к дверям, возьму и из багажника"}.`, options: [
      ...(X.armory?.count() ? [{ label: "Забрать заказ", sub: X.armory.lines().join(", "), main: true, fn: () => X.armory.take() }] : []),
      { label: "Сбыть товар", main: !X.armory?.count(), fn: () => sell(RATE, "Барыга", true) }, { label: "Патроны", fn: buyAmmo }, { label: "Снаряжение и броня", fn: buyGear }, { label: "Маски", fn: () => X.masks.shop("Маски", ["bandana", "balaclava", "coon", "bear", "matr"]) }, { label: "Сумки", fn: buyBag }, { label: "Уйти" } ] });
  }

  // ───────── закладка по телефону ─────────
  function order(kind, id) {
    const price = Math.round((kind === "gun" ? WEAPONS[id].price : kind === "ammo" ? AMMO[id].price : GEAR[id].v) * 1.15);
    if (C.drop) { api.toast("Сначала забери прошлую закладку", 1400); return false; } if (!X.pay(price)) return false;
    let p = null; for (let k = 0; k < 30 && !p; k++) { const a = Math.random() * 6.28, r = 180 + Math.random() * 260, q = G.nearestEdge(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, X.walkRoad, 80); if (q) { const s = G.along(q.e, q.s), off = q.e.w / 2 + 1.4, [x, z] = G.collide(s.x, s.z, s.x - s.dz * off, s.z + s.dx * off, 0.5); if (!G.wet?.(x, z)) p = { x, z }; } }
    if (!p) p = { x: P.x + 4, z: P.z }; C.drop = { kind, id, ...p }; api.persist(); api.toast("Закладка готова, метка на карте", 1700); return true;
  }
  let box = null;
  function outside(dt, near) {
    const c = C.drop; if (!c) { if (box) { X.scene.remove(box); box = null; } return; }
    if (!box) { box = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.32), items.mat("cloth", "#26282d")); m.position.y = 0.13; m.castShadow = true; const r = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 32), new THREE.MeshBasicMaterial({ color: "#c77dff", transparent: true, opacity: 0.8 })); r.rotation.x = -Math.PI / 2; r.position.y = 0.08; box.add(m, r); X.scene.add(box); }
    box.position.set(c.x, 0.12, c.z); const d = Math.hypot(c.x - P.x, c.z - P.z);
    if (d < 1.8 && !P.car) near(d * 0.5, { label: "Забрать закладку", fn: () => { if (c.kind === "ammo") bag.addAmmo(c.id, AMMO[c.id].pack); else if (c.kind === "gun") { if (!bag.giveWeapon(c.id)) { api.toast("Некуда положить", 1200); return; } if (WEAPONS[c.id].ammo) bag.addAmmo(WEAPONS[c.id].ammo, WEAPONS[c.id].mag); } else if (!bag.add(c.id, 1)) { api.toast("Сумка забита", 1200); return; } C.drop = null; api.persist(); api.sfx.big(); api.toast(`Забрал: ${(c.kind === "ammo" ? AMMO[c.id].n : nameOf(c.id)).toLowerCase()}`, 1500); } });
  }
  function drawMap(c, mx, mz) { if (!C.drop) return; c.fillStyle = "#c77dff"; c.beginPath(); c.arc(mx(C.drop.x), mz(C.drop.z), 7, 0, 7); c.fill(); }
  const points = () => X.markers.filter((m) => m.kind === "market").map((m) => ({ m, d: Math.hypot(m.x - P.x, m.z - P.z) })).sort((a, b) => a.d - b.d);
  return { enter, sell, outside, order, drawMap, points, demand, hot, level, STOCK, GEARS, spec, buyBag, RATE, get S() { return S; } };
}
