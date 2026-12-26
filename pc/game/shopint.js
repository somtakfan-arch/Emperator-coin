// Магазины изнутри: почти любая вывеска из карты Москвы открывается. Зал собирается под тип магазина,
// внутри кассир, покупатели, охрана, касса, полки, витрины, подсобка с сейфом, щиток сигнализации.
import { LOOT, WEAPONS, nameOf } from "./items.js";
import { look as signLook } from "./signs.js";

// ───────── какой зал под какую вывеску ─────────
const GROUPS = {
  grocery: "convenience supermarket greengrocer seafood butcher tea confectionery deli variety_store farm cheese dairy frozen_food food kiosk nutrition_supplements coffee spices health_food pet pet_grooming general honey pasta",
  alcohol: "alcohol wine beverages tobacco e-cigarette hookah",
  care: "beauty hairdresser cosmetics perfumery massage erotic tattoo nails herbalist chemist",
  pharmacy: "medical_supply optician hearing_aids",
  tech: "mobile_phone electronics computer hifi photo games copyshop musical_instrument music video video_games telecommunication ticket bookmaker camera appliance",
  gold: "jewelry watches pawnbroker antiques money_lender gold_buyer coins",
  wear: "clothes shoes sports outdoor boutique bag second_hand tailor fabric baby_goods department_store mall fashion_accessories curtain leather fashion carpet bed",
  books: "books gift art stationery frame craft religion toys florist interior_decoration houseware kitchen party collector map newsagent travel_agency anime lighting household_linen garden_centre",
  auto: "car_parts hardware doityourself power_tools bicycle motorcycle car_repair tyres paint electrical doors flooring furniture car tool_hire trade security locksmith dry_cleaning laundry storage_rental glaziery bathroom_furnishing tiles",
  outpost: "outpost",
  cafe: "bakery pastry",
};
const BYKIND = { cafe: "cafe", restaurant: "cafe", fast_food: "cafe", bar: "cafe", pub: "cafe", nightclub: "cafe", ice_cream: "cafe", food_court: "cafe", pharmacy: "pharmacy", clinic: "pharmacy", dentist: "pharmacy", veterinary: "pharmacy", bank: "bank", bureau_de_change: "bank", post_office: "outpost" };
for (const [g, l] of Object.entries(GROUPS)) for (const k of l.split(" ")) BYKIND["shop:" + k] = g;
export const shopCat = (kind) => BYKIND[kind] || (kind.startsWith("shop:") ? "books" : null);

// зал: размеры, отделка, деньги в кассе и в сейфе, что в сейфе, сколько людей, шанс охраны
const CFG = {
  grocery: { W: 9.6, D: 9, floor: ["tilewhite", "#e9e7e0", 0.6], wall: "#eef0ea", cash: [500, 1500], safe: [900, 2600], loot: [], guests: [1, 3], guard: 0.12, word: "продукты" },
  alcohol: { W: 8, D: 8, floor: ["laminate", "#c8a07a", 0.8], wall: "#e6dccb", cash: [700, 1800], safe: [1200, 3000], loot: [], guests: [1, 2], guard: 0.2, word: "бухло" },
  pharmacy: { W: 8, D: 7.4, floor: ["tilewhite", "#f4f5f3", 0.5], wall: "#eef6f1", cash: [600, 1700], safe: [900, 2400], loot: [], guests: [1, 2], guard: 0.05, word: "аптека" },
  care: { W: 8, D: 7.4, floor: ["marble", "#ffffff", 0.35], wall: "#f3e9ea", cash: [700, 2000], safe: [900, 2600], loot: [["perfume", 3]], guests: [1, 2], guard: 0.05, word: "косметика" },
  tech: { W: 9.6, D: 8.4, floor: ["laminate", "#d9d6d0", 0.5], wall: "#f2f3f5", cash: [900, 2600], safe: [2000, 6000], loot: [["phone", 4]], guests: [1, 3], guard: 0.4, word: "техника" },
  gold: { W: 8.4, D: 7.4, floor: ["marbledark", "#ffffff", 0.3], wall: "#e9e2d4", cash: [1500, 4000], safe: [4000, 11000], loot: [["ring", 5], ["chain", 5], ["swiss", 2]], guests: [0, 2], guard: 0.85, word: "золото" },
  bank: { W: 10.5, D: 9, floor: ["marble", "#ffffff", 0.3], wall: "#eceae6", cash: [3500, 9000], safe: [12000, 30000], loot: [["bonds", 6], ["ingot", 3]], guests: [1, 3], guard: 1, word: "валюта" },
  wear: { W: 9.6, D: 8.6, floor: ["parquet", "#e6d6c0", 0.6], wall: "#f1eee8", cash: [900, 2600], safe: [1200, 3600], loot: [["handbag", 1]], guests: [1, 3], guard: 0.35, word: "шмотки" },
  books: { W: 8.4, D: 8, floor: ["parquet", "#c9a888", 0.7], wall: "#e8e0d0", cash: [400, 1200], safe: [700, 2000], loot: [["icon", 1]], guests: [0, 2], guard: 0.05, word: "книги" },
  auto: { W: 9, D: 8, floor: ["concrete", "#bdbcb8", 0.8], wall: "#dcdcd8", cash: [600, 1700], safe: [900, 2600], loot: [["radio", 2]], guests: [0, 2], guard: 0.1, word: "инструмент" },
  outpost: { W: 7.6, D: 7.4, floor: ["laminate", "#dedcd6", 0.6], wall: "#f3f3f5", cash: [200, 700], safe: [300, 900], loot: [], guests: [1, 3], guard: 0, word: "посылки" },
  cafe: { W: 9.2, D: 8.6, floor: ["parquet", "#b08a68", 0.7], wall: "#d9cdbb", cash: [700, 2000], safe: [900, 2600], loot: [["wine", 2]], guests: [2, 4], guard: 0.05, word: "кафе" },
};
const REOPEN = 600; // секунд, у настоящих вывесок
const PARCEL = ["phone", "ears", "watch", "sneakers", "jacket", "jeans", "cream", "perfume", "tools", "book", "vitamins", "coffee", "camera", "tablet", "handbag"];

export function createShops(X) {
  const { THREE, C, P, api, bag, items, kit, fmt } = X;
  const K = X.interiors.kit, { Room, shell, lights, finish, tx, col, glow, std, M, G, wood, leather, fabric, canvasTex } = K, F = X.interiors.F;
  const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = (s) => document.querySelector(s), hud = { box: $("#c-heist"), t: $("#heist-t"), f: $("#heist-f"), s: $("#heist-s") };
  const partsCache = new Map(), sizes = new Map();
  const partsOf = (id) => { let p = partsCache.get(id); if (!p) { p = id === "parcel" ? [{ m: tx("plaster", { color: "#c4935c", nk: 0.25, shine: 0.1, size: 0.9 }), geo: G.box }] : id.startsWith("hang") ? hangParts(id) : items.parts(id); partsCache.set(id, p); } return p; };
  function sizeOf(id) { let s = sizes.get(id); if (!s) { const b = new THREE.Box3(); for (const { geo } of partsOf(id)) { geo.computeBoundingBox(); b.union(geo.boundingBox); } s = { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z, y0: b.min.y, cz: (b.max.z + b.min.z) / 2, cx: (b.max.x + b.min.x) / 2 }; sizes.set(id, s); } return s; }
  // вещь на плечиках: силуэт куртки или штанов
  function hangParts(id) {
    const [, kind, c] = id.split("-"), s = new THREE.Shape();
    const P0 = kind === "jeans" ? [[-0.17, 0], [0.17, 0], [0.19, -0.72], [0.03, -0.72], [0, -0.2], [-0.03, -0.72], [-0.19, -0.72]] : [[-0.05, 0], [0.05, 0], [0.22, -0.07], [0.27, -0.5], [0.2, -0.51], [0.185, -0.2], [0.185, -0.66], [-0.185, -0.66], [-0.185, -0.2], [-0.2, -0.51], [-0.27, -0.5], [-0.22, -0.07]];
    P0.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 2 }).toNonIndexed(); geo.translate(0, 0, -0.018);
    const hook = new THREE.TorusGeometry(0.028, 0.004, 6, 14, Math.PI * 1.3).toNonIndexed(); hook.translate(0, 0.045, 0);
    return [{ m: fabric("#" + c, kind === "jeans" ? "denim" : "wool", 0.45), geo }, { m: col("#c9cdd2", 0.25, 1), geo: hook }];
  }
  const baseId = (id) => (id.startsWith("hang") ? id.split("-")[1] : id);

  // ───────── вывески рядом ─────────
  const idOf = (r) => r.id || `s:${Math.round(r.x)},${Math.round(r.z)}`;
  const closedFor = (r) => Math.max(0, (r.marker ? 150 : REOPEN) - (Date.now() - (C.shops[idOf(r)] || 0)) / 1000);
  let lastNear = null, tick = 0;
  // ───────── двери под настоящими вывесками: четыре вызова отрисовки на всю улицу ─────────
  const DOORS = 56, doors = { x: 1e9, z: 1e9, n: -1, t: 0, ims: null };
  function buildDoors() {
    const W = 1.7, H = 2.3, box = new THREE.BoxGeometry(1, 1, 1), std = (o) => new THREE.MeshStandardMaterial({ envMap: kit.cars3d.envMap, ...o });
    const alu = [[-W / 2, H / 2, 0.08, 0.1, H, 0.2], [W / 2, H / 2, 0.08, 0.1, H, 0.2], [0, H, 0.08, W + 0.1, 0.1, 0.2]], glass = [], bar = [];
    for (const q of [-1, 1]) { const x = q * W / 4; glass.push([x, H / 2 + 0.08, 0.07, W / 2 - 0.16, H - 0.36, 0.03]); alu.push([x, 0.26, 0.08, W / 2 - 0.08, 0.16, 0.07], [x, H - 0.1, 0.08, W / 2 - 0.08, 0.1, 0.07], [q * 0.045, H / 2, 0.08, 0.07, H - 0.1, 0.07]); bar.push([q * 0.13, 1.1, 0.16, 0.03, 0.5, 0.03]); }
    doors.ims = [
      [alu, std({ color: "#3b3631", roughness: 0.5, metalness: 0.3, envMapIntensity: 0.6 })], [glass, std({ color: "#1c2124", roughness: 0.1, metalness: 0, envMapIntensity: 0.55, emissive: "#ffd9a0", emissiveIntensity: 0 })],
      [bar, std({ color: "#c9ccd0", roughness: 0.25, metalness: 0.9 })], [[[0, 0.09, 0.32, W + 0.5, 0.18, 0.62]], kit.TX.mat("granite", { color: "#a9a49c", macro: 0.1 })],
    ].map(([L, m]) => { const im = new THREE.InstancedMesh(box, m, L.length * DOORS); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; X.scene.add(im); return { L, im }; });
  }
  function streetDoors(dt) {
    doors.t -= dt; if (doors.t > 0) return; doors.t = 0.5;
    if (doors.ims) doors.ims[1].im.material.emissiveIntensity = X.life?.night?.() ? 0.26 : 0; // вечером за стеклом горит свет
    const all = X.signs.nearby(P.x, P.z, 100), here = Math.hypot(P.x - doors.x, P.z - doors.z) < 14, num = all.length * 1000 + X.signs.count; // у кого под вывеской есть витрина, у того есть и дверь
    if (here && doors.n === num) return;
    if (!doors.ims) buildDoors(); if (!here) { doors.x = P.x; doors.z = P.z; } doors.n = num;
    const list = all.filter((r) => shopCat(r.kind) && !r.vit).map((r) => ({ r, d: Math.hypot(r.x - P.x, r.z - P.z) })).sort((a, b) => a.d - b.d).slice(0, DOORS), base = new THREE.Matrix4(), one = new THREE.Matrix4(), rot = new THREE.Quaternion(), up = new V3(0, 1, 0), p = new V3(), sc = new V3(), q0 = new THREE.Quaternion();
    for (const { L, im } of doors.ims) {
      let n = 0; for (const { r } of list) { base.compose(p.set(r.x, 0, r.z), rot.setFromAxisAngle(up, r.a), sc.set(1, 1, 1)); for (const b of L) { one.compose(p.set(b[0], b[1], b[2]), q0, sc.set(b[3], b[4], b[5])); im.setMatrixAt(n++, one.premultiply(base)); } }
      im.count = n; im.instanceMatrix.needsUpdate = true;
    }
  }
  function outside(dt, near) {
    tick -= dt; streetDoors(dt);
    if (tick <= 0) { tick = 0.2; lastNear = null; if (!P.car) { let bd = 3.1; for (const r of X.signs.nearby(P.x, P.z, 4)) { if (!shopCat(r.kind)) continue; const d = Math.hypot(r.x - P.x, r.z - P.z); if (d < bd) { bd = d; lastNear = r; } } } }
    if (lastNear && !P.car && !X.shift()) near(Math.hypot(lastNear.x - P.x, lastNear.z - P.z) * 0.4 + 0.8, { label: `Зайти: ${lastNear.name}`, fn: () => visit(lastNear) });
  }
  function visit(r) {
    const left = closedFor(r);
    if (left > 0) { X.say(r.name, `Закрыто после налёта, внутри менты. Приходи минут через ${Math.ceil(left / 60)}.`); return; }
    const cat = r.cat || shopCat(r.kind), late = X.life?.night?.() && !/24|круглосут/i.test(r.name) && !/bar|pub|nightclub/.test(r.kind || "");
    if (!late) { enter(r, cat, false); return; }
    const pry = C.hands.some((h) => h?.id === "crowbar");
    X.dialog({ title: r.name, text: "Ночь, закрыто до 6 утра. Внутри никого, но стоит сигнализация: после входа у тебя 25 секунд, чтобы найти щиток и вырубить её.", options: [
      { label: "Вскрыть дверь отмычкой", main: true, sub: `тихо, отмычек ${C.picks}`, disabled: C.picks < 1, fn: () => X.lockpick({ title: "Дверь: " + r.name, tol: 11, onWin: () => enter(r, cat, true) }) },
      ...(pry ? [{ label: "Выломать монтировкой", sub: "быстро, но розыск +1", fn: () => { X.addHeat(1); enter(r, cat, true); } }] : []),
      { label: "Уйти" },
    ] });
  }

  // ───────── сборка зала ─────────
  let S = null;
  function enter(rec, cat, empty) {
    const cfg = CFG[cat] || CFG.books, seed = Math.abs(Math.round(rec.x * 13 + rec.z * 7)) + 11; let q = seed % 2147483647;
    const r = () => (q = (q * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + r() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1)), pick = (a) => a[Math.floor(r() * a.length)];
    const big = rec.kind === "shop:supermarket" || rec.kind === "shop:mall" || rec.kind === "shop:department_store", W = cfg.W + (big ? 4 : 0) + Math.round(r() * 2) * 0.4, D = cfg.D + (big ? 3 : 0) + Math.round(r() * 2) * 0.4, H = big ? 3.6 : 3.1;
    const [bg, fg] = signLook(rec.kind || "", rec.name), wealth = X.districtAt(P.x, P.z)?.wealth || 1, rich = clamp(0.8 + wealth * 0.22, 0.8, 1.6);
    const R = Room(W, D, H), side = r() < 0.5 ? -1 : 1, doorX = side * (W / 2 - 1.5);
    S = { R, rec, cat, cfg, empty, people: [], units: [], acts: [], stock: new Map(), on: false, loud: false, fear: 0, panel: true, took: 0, money: 0, cops: 0, wave: 0, t: 0, entry: empty ? 25 : 0, key: 0, cash: Math.round(rr(...cfg.cash) * rich * (empty ? 0.5 : 1)), safeCash: Math.round(rr(...cfg.safe) * rich), done: false, r, rr, ri, pick, bg, fg, side, W, D, H, doorX, noise: 0, fx: [] };
    const nW = Math.max(1, Math.floor((W - 3) / 2.6)), wins = []; for (let i = 0; i < nW; i++) wins.push({ c: side * (W / 2 - 3.6 - i * 2.5) * -1, w: 2.1, y0: 0.55, y1: 2.55 });
    shell(R, { floor: cfg.floor[0], floorColor: cfg.floor[1], floorRough: cfg.floor[2], floorShine: 0.9, wall: "plaster", wallColor: cfg.wall, wallN: 0.4, ceil: "#f1f0ec", skirting: "#8f8d88", frame: "#26282c", seed: seed % 9 + 1, frontWins: wins.filter((w) => Math.abs(w.c) < W / 2 - 1.1) });
    lights(R, { hemi: empty ? 0.22 : 1.15, sun: empty ? 0.15 : 0.9, sky: "#ffffff", ground: "#8f8a80", points: empty ? [[side * (W / 2 - 1), 2.4, -D / 2 + 1.2, "#8fb8ff", 2, 7]] : [[-W * 0.22, H - 0.5, 0, "#fff4e2", 4, 11], [W * 0.22, H - 0.5, -D * 0.2, "#fff4e2", 4, 11]] });
    R.sunLight.position.set(W * 0.12, H * 3, D * 0.25);
    // светильники под потолком, фирменная полоса и имя магазина над прилавком
    for (let i = 0; i < Math.round(D / 2.4); i++) for (const s of W > 11 ? [-0.3, 0, 0.3] : [-0.24, 0.24]) { const m = R.mesh(G.box, empty ? col("#d8d8d4", 0.6) : glow("#fffaf0", 1.1), s * W, H - 0.03, -D / 2 + 1.3 + i * 2.4, 0.22, 0.04, 1.3); m.castShadow = false; R.frontWall.push(m); }
    const band = std("band" + bg, { color: bg, roughness: 0.55 });
    R.mesh(G.box, band, 0, 2.5, -D / 2 + 0.1, W - 0.3, 0.6, 0.05).userData.keep = true;
    for (const s of [-1, 1]) R.mesh(G.box, band, s * (W / 2 - 0.1), 2.7, 0, 0.05, 0.16, D - 0.3);
    F.door(R, doorX, D / 2 - 0.12, Math.PI, "Выход", "#2a2c30");
    S.brand = band;
    backroom();
    {
      // имя магазина во всю открытую часть задней стены
      const b = backSpan(), bw = b.w + 0.62, cw = Math.round(bw * 200);
      const nc = document.createElement("canvas"); nc.width = cw; nc.height = 120; ((g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; let fs = 80; g.textAlign = "center"; g.textBaseline = "middle"; do { g.font = `700 ${fs}px "Golos Text", sans-serif`; fs -= 4; } while (g.measureText(rec.name).width > w - 60 && fs > 22); g.fillText(rec.name, w / 2, h / 2 + 4); })(nc.getContext("2d"), cw, 120);
      const nt = new THREE.CanvasTexture(nc); nt.colorSpace = THREE.SRGBColorSpace; nt.anisotropy = 4;
      const nm = new THREE.MeshStandardMaterial({ map: nt, roughness: 0.5, emissive: "#fff", emissiveMap: nt, emissiveIntensity: 0.3 }); R.trash = [nt, nm];
      const sm = R.mesh(G.plane, nm, b.c, 2.5, -D / 2 + 0.135, bw, 0.6, 1); sm.castShadow = false;
    }
    LAY[cat]?.(); panelBox();
    fillStock();
    R.spawn = { x: doorX, z: D / 2 - 1.05, dir: 0 };
    R.spots.push({ id: "exit", x: doorX, z: D / 2 - 0.65, r: 0.8, label: "На улицу" });
    finish(R);
    if (!empty) crew();
    S.grid = grid();
    Object.assign(S, api2);
    if (!X.enterRoom(R, "shop", S)) { S = null; return; }
    if (empty) api.toast("Тихо. Найди щиток сигнализации", 1800);
    else if (!C.flags.shopTip) { C.flags.shopTip = true; api.toast("Товар можно таскать по-тихому. Для налёта наведи ствол на кассира или нажми у кассы «Ограбить»", 3800); }
    X.updateHud?.();
  }
  // вещи на полках: по одной сетке с экземплярами на каждый вид
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), UP = new V3(0, 1, 0), one = new V3(1, 1, 1), zero = new THREE.Matrix4().makeScale(0, 0, 0), sc = new V3();
  function stockUp(u, id, x, y, z, ry, s) { if (!S.stock.has(id)) S.stock.set(id, []); const L = S.stock.get(id), it = { id, x, y, z, ry, s, u, i: L.length }; L.push(it); u.items.push(it); }
  function fillStock() {
    S.inst = new Map();
    for (const [id, L] of S.stock) {
      const ms = partsOf(id).map(({ m, geo }) => { const im = new THREE.InstancedMesh(geo, m, L.length); im.castShadow = id === "parcel" || id.startsWith("hang"); im.receiveShadow = true; im.frustumCulled = false; im.userData.keep = true; S.R.root.add(im); return im; });
      L.forEach((t, i) => { m4.compose(sc.set(t.x, t.y, t.z).clone(), qq.setFromAxisAngle(UP, t.ry), t.s ? new V3(...t.s) : one); for (const im of ms) im.setMatrixAt(i, m4); });
      S.inst.set(id, ms);
    }
  }
  const unit = (x, z, ox = x, oz = z, r = 1.05) => { const u = { x: ox, z: oz, items: [], key: "u" + S.key++, locked: false }; S.units.push(u); S.acts.push({ x: ox, z: oz, r, get: () => unitAct(u) }); return u; };
  const blockH = (x, z, w, d, ry, h) => { S.R.block(x, z, w, d, ry); S.R.boxes[S.R.boxes.length - 1][4] = h; return S.R.boxes[S.R.boxes.length - 1]; };
  const tagTex = () => canvasTex("tags", 512, 32, (g, w, h) => { g.fillStyle = "#e9e9e6"; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { g.fillStyle = i % 4 === 1 ? "#ffd84a" : "#fff"; g.fillRect(i * 43 + 4, 3, 34, 26); g.fillStyle = "#1b1b1f"; g.font = "bold 15px sans-serif"; g.fillText([99, 249, 179, 390, 59, 1290, 349, 89, 499, 129, 219, 799][i], i * 43 + 7, 22); } });
  const tagM = () => M("tagm", () => new THREE.MeshStandardMaterial({ map: tagTex(), roughness: 0.6 }));
  // односторонний стеллаж. ry: куда смотрит лицом: 0 — в −z… группа повёрнута, лицо у −z
  function rack(x, z, ry, w, ids, o = {}) {
    const R = S.R, h = o.h || 2.05, d = o.d || 0.42, lv = o.lv || 5, g = R.at(x, z, ry), body = o.wood ? wood(o.wood) : col(o.c || "#e4e5e4", 0.45, 0.1);
    R.part(g, G.box, body, 0, h / 2, d / 2 - 0.02, w, h, 0.03); for (const s of [-1, 1]) R.part(g, G.box, body, s * (w / 2 - 0.015), h / 2, 0, 0.03, h, d);
    R.part(g, G.box, o.wood ? body : S.brand, 0, h + 0.07, 0, w, 0.14, d * 0.9);
    const cs = Math.cos(ry), sn = Math.sin(ry), wx = (lx, lz) => x + lx * cs + lz * sn, wz = (lx, lz) => z - lx * sn + lz * cs, u = unit(x, z, wx(0, -0.62), wz(0, -0.62), Math.max(0.95, w * 0.5));
    for (let k = 0; k < lv; k++) {
      const y = 0.12 + k * (h - 0.14) / lv, dd = k === 0 ? d : d - 0.03;
      R.part(g, G.box, body, 0, y - 0.015, 0, w - 0.05, 0.025, dd); if (!o.wood) R.part(g, G.box, tagM(), 0, y - 0.012, -dd / 2 - 0.006, w - 0.06, 0.045, 0.008);
      const id = o.mix ? null : ids[(k + (o.shift || 0)) % ids.length]; let lx = -w / 2 + 0.07;
      while (lx < w / 2 - 0.07) {
        const q = id || S.pick(ids), par = q === "parcel", ps = par ? [S.rr(0.18, 0.4), S.rr(0.1, (h - 0.14) / lv - 0.08), S.rr(0.2, 0.36)] : null, sz = par ? { x: ps[0], y0: -0.5, cz: 0, z: ps[2] } : sizeOf(q), wd = Math.min(sz.x, 0.5);
        if (lx + wd > w / 2 - 0.04) break;
        if (S.r() > 0.07) for (let n = 0; n < (o.deep && !par ? 2 : 1); n++) { const px = lx + wd / 2 + (par ? 0 : -sz.cx), pz = par ? 0 : -dd / 2 + sz.z / 2 + 0.035 + n * (sz.z + 0.02); if (pz + sz.z / 2 > d / 2) break; stockUp(u, q, wx(px, pz), y + (par ? ps[1] / 2 : -sz.y0), wz(px, pz), ry + Math.PI * (par ? 0 : 1) + (S.r() - 0.5) * 0.12, ps); }
        lx += wd + (par ? 0.03 : 0.022);
      }
    }
    blockH(x, z, w, d, ry, h); return u;
  }
  // двусторонний стеллаж посреди зала (вдоль z)
  function gondola(x, z, len, ids, o = {}) { rack(x - 0.24, z, Math.PI / 2, len, ids, { h: 1.55, lv: 4, d: 0.44, ...o }); rack(x + 0.24, z, -Math.PI / 2, len, ids, { h: 1.55, lv: 4, d: 0.44, shift: 2, ...o }); }
  function fridge(x, z, ry, w, ids) {
    const u = rack(x, z, ry, w, ids, { h: 2.0, lv: 5, d: 0.6, c: "#2a2d33" }), g = S.R.at(x, z, ry);
    S.R.part(g, G.box, glow("#dff2ff", S.empty ? 0.25 : 1.2), 0, 1.97, -0.22, w - 0.1, 0.03, 0.05).castShadow = false;
    const gl = std("fglass", { color: "#d8ecf6", roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.14, envMapIntensity: 1.4 }), n = Math.max(1, Math.round(w / 0.75));
    for (let i = 0; i < n; i++) { const c = -w / 2 + (i + 0.5) * w / n; S.R.part(g, G.box, gl, c, 1.05, -0.33, w / n - 0.03, 1.85, 0.015).castShadow = false; S.R.part(g, G.box, col("#c9cdd2", 0.25, 1), c + w / n / 2 - 0.08, 1.1, -0.36, 0.02, 0.5, 0.03); }
    return u;
  }
  // прилавок с кассой. лицо (покупатель) у −z в своих осях
  function counter(x, z, ry, len, o = {}) {
    const R = S.R, g = R.at(x, z, ry), d = o.d || 0.7, h = o.h || 1.0, cs = Math.cos(ry), sn = Math.sin(ry);
    R.part(g, G.box, o.wood ? wood(o.wood, 0.6, 0.8) : S.brand, 0, h / 2 - 0.02, 0, len, h - 0.06, d - 0.06); R.part(g, G.box, o.top === "marble" ? tx("marble", { rough: 0.35, shine: 1.1 }) : wood("#8a6a4a", 0.5, 0.8), 0, h, 0, len + 0.06, 0.05, d + 0.06);
    R.part(g, G.box, glow("#ffe9c8", S.empty ? 0.1 : 0.9), 0, 0.06, -d / 2 + 0.01, len - 0.1, 0.02, 0.01).castShadow = false;
    const tl = o.till ?? 0, y = h + 0.03, dk = col("#1d1f23", 0.4), gr = col("#cfd2d6", 0.4, 0.2);
    R.part(g, G.rbox, dk, tl, y + 0.06, 0.05, 0.42, 0.13, 0.4); R.part(g, G.box, glow("#9fd8ff", 0.7), tl, y + 0.27, 0.0, 0.34, 0.22, 0.015).rotation.x = -0.25; R.part(g, G.box, dk, tl, y + 0.27, -0.012, 0.37, 0.25, 0.015).rotation.x = -0.25;
    R.part(g, G.rbox, gr, tl + 0.42, y + 0.05, -0.12, 0.1, 0.1, 0.17); R.part(g, G.box, glow("#7fffb0", 0.6), tl + 0.42, y + 0.105, -0.13, 0.07, 0.01, 0.08);
    const b = blockH(x, z, len, d, ry, h + 0.1), wx = (lx, lz) => x + lx * cs + lz * sn, wz = (lx, lz) => z - lx * sn + lz * cs;
    S.till = { x: wx(tl, 0), z: wz(tl, 0), y: h };
    for (const s of [-1, 1]) S.acts.push({ x: wx(tl, s * 0.75), z: wz(tl, s * 0.75), r: 1.0, get: tillAct });
    S.staffAt = S.staffAt || []; S.staffAt.push({ x: wx(tl, 0.75), z: wz(tl, 0.75), dir: ry });
    return b;
  }
  // стеклянная витрина с дорогим
  function showcase(x, z, ry, w, ids, o = {}) {
    const R = S.R, g = R.at(x, z, ry), d = 0.55, base = o.base || 0.78, gh = 0.34, m = o.dark ? wood("#2a1c14", 0.4, 0.9) : col("#e9e7e2", 0.4);
    R.part(g, G.box, m, 0, base / 2, 0, w, base, d); R.part(g, G.box, fabric(o.cloth || "#1b2b4a", "jersey", 0.3), 0, base + 0.012, 0, w - 0.04, 0.02, d - 0.04);
    const gl = std("sglass", { color: "#e4f2f8", roughness: 0.02, metalness: 0.15, transparent: true, opacity: 0.2, envMapIntensity: 1.7 }), glass = [];
    for (const [a, b, c, e, f, i] of [[0, base + gh, 0, w, 0.012, d], [0, base + gh / 2, -d / 2, w, gh, 0.012], [-w / 2, base + gh / 2, 0, 0.012, gh, d], [w / 2, base + gh / 2, 0, 0.012, gh, d], [0, base + gh / 2, d / 2, w, gh, 0.012]]) { const q = R.part(g, G.box, gl, a, b, c, e, f, i); q.castShadow = false; glass.push(q); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) R.part(g, G.box, col("#c9a96a", 0.3, 1), s * w / 2, base + gh / 2, t * d / 2, 0.018, gh, 0.018);
    R.part(g, G.box, glow("#fff1d0", S.empty ? 0.2 : 1.3), 0, base + gh - 0.02, -d / 2 + 0.03, w - 0.08, 0.012, 0.02).castShadow = false;
    const cs = Math.cos(ry), sn = Math.sin(ry), wx = (lx, lz) => x + lx * cs + lz * sn, wz = (lx, lz) => z - lx * sn + lz * cs, u = unit(x, z, wx(0, -0.65), wz(0, -0.65), Math.max(0.9, w * 0.55)); u.locked = true; u.glass = glass; u.cx = x; u.cz = z; u.w = w;
    S.acts.push({ x: wx(0, 0.65), z: wz(0, 0.65), r: 0.9, get: () => unitAct(u) });
    for (const lz of [-0.13, 0.12]) { let lx = -w / 2 + 0.1; while (lx < w / 2 - 0.08) { const q = S.pick(ids), sz = sizeOf(q), wd = Math.max(0.07, sz.x); if (lx + wd > w / 2 - 0.05) break; stockUp(u, q, wx(lx + wd / 2, lz), base + 0.024 - sz.y0, wz(lx + wd / 2, lz), ry + Math.PI + (S.r() - 0.5) * 0.3); lx += wd + 0.06; } }
    blockH(x, z, w, d, ry, base + gh); return u;
  }
  function hangers(x, z, ry, w, kinds) {
    const R = S.R, g = R.at(x, z, ry), st = col("#2b2d31", 0.35, 0.8), cs = Math.cos(ry), sn = Math.sin(ry), wx = (lx, lz) => x + lx * cs + lz * sn, wz = (lx, lz) => z - lx * sn + lz * cs;
    for (const s of [-1, 1]) { R.part(g, G.cyl, st, s * w / 2, 0.75, 0, 0.018, 1.5, 0.018); R.part(g, G.box, st, s * w / 2, 0.02, 0, 0.05, 0.04, 0.5); } R.part(g, G.cyl, st, 0, 1.5, 0, 0.016, w, 0.016).rotation.z = Math.PI / 2;
    const u = unit(x, z, wx(0, 0), wz(0, 0), Math.max(1.1, w * 0.55)), cl = ["2b2e36", "7a2f2a", "c9b28a", "3f5a46", "e8e2d6", "2a5fb0", "8a8d93", "d9a441"], n = Math.floor(w / 0.085);
    let k = S.pick(kinds), c = S.pick(cl); for (let i = 0; i < n; i++) { if (i % 5 === 0) { k = S.pick(kinds); c = S.pick(cl); } const lx = -w / 2 + 0.08 + i * (w - 0.16) / n; stockUp(u, `hang-${k}-${c}`, wx(lx, 0), 1.44, wz(lx, 0), ry + Math.PI / 2 + (S.r() - 0.5) * 0.2); }
    blockH(x, z, w, 0.4, ry, 1.45);
  }
  function mannequin(x, z, dir) { const c = S.pick(["#2b2e36", "#c9b28a", "#7a2f2a", "#e8e2d6", "#3f5a46"]), h = kit.makeHuman({ shop: 1, seed: S.ri(1, 1e6), top: c, pants: S.pick(["#1d2433", "#55524a", "#e8e2d6"]), skin: "#e9e6e0", hair: "#e9e6e0", hairStyle: "bald", doll: S.pick(["#dedbd4", "#dedbd4", "#26272b"]), look: S.pick(["puffer", "suit", "hoodie", "coat", "parka", "jacket", "jacket"]), female: S.r() < 0.5 }); h.root.position.set(x, 0.12, z); h.root.rotation.y = dir; if (h.pc) kit.HUM.motion.clip(h, h.female ? S.pick(["idleHips", "idle"]) : S.pick(["idleProud", "idle", "idlePocket"]), S.r() * 2, 1); else kit.pose(h, 0, false, false, 0, 0); S.R.scene.add(h.root); S.R.mesh(G.cyl, col("#e4e2dc", 0.4), x, 0.06, z, 0.36, 0.12, 0.36); blockH(x, z, 0.6, 0.6, 0, 1.8); (S.dolls = S.dolls || []).push(h); }
  // световой короб с плакатом бренда: над полками узкий, на свободной стене высокий
  function adBox(b, x, y, z, ry, w, h) {
    const B = kit.HUM?.brands; if (!B) return; const k = 640 / Math.max(w, h), c = B.poster(b, Math.round(w * k), Math.round(h * k), b + S.ri(0, 2)), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const R = S.R, g = R.at(x, z, ry), m = new THREE.MeshStandardMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: (S.empty ? 0.12 : 0.5) * (new THREE.Color(B.pal(b).bg).getHSL({}).l > 0.6 ? 0.3 : 1), roughness: 0.35 }); // белые таблички и так яркие
    R.part(g, G.box, col("#1b1c20", 0.35, 0.6), 0, y, 0, w + 0.05, h + 0.05, 0.05); const q = R.part(g, S.pane ||= new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), m, 0, y, -0.028, w, h, 1); q.castShadow = false; (S.lits = S.lits || []).push(t, m); c.done.then(() => { t.needsUpdate = true; });
  }
  const cafeSet = (x, z) => { F.table(S.R, x, z, 0, 0.75, 0.75, 0.74, "#7a5638", "#2a2522"); S.R.boxes[S.R.boxes.length - 1][4] = 0.76; F.chair(S.R, x, z - 0.72, Math.PI, "#5a3f2c"); F.chair(S.R, x, z + 0.72, 0, "#5a3f2c"); (S.seats = S.seats || []).push({ x: x + 0.75, z, dir: Math.PI / 2 }); };

  // ───────── подсобка: перегородка, дверь, сейф ─────────
  function backroom() {
    const { R, W, D, H, side } = S, bw = S.cat === "bank" ? 3.4 : 2.7, bd = 2.5, s = -side, x0 = s > 0 ? W / 2 - bw : -W / 2, x1 = s > 0 ? W / 2 : -W / 2 + bw, zf = -D / 2 + bd, m = tx("plaster", { color: S.cfg.wall, shine: 0.2, nk: 0.4 }), inX = s > 0 ? x0 : x1;
    S.back = { x0, x1, zf, inX, s };
    const back = () => { const me = X.me(); return S && S.R === R && me.z < zf - 0.05 && (s > 0 ? me.x > x0 : me.x < x1); }, soft = [], keep = (o) => { soft.push(o); return o; }, wallBox = (b) => { b[5] = 0; b[6] = back; R.boxes.push(b); };
    S.soft = { back, list: soft, vis: true };
    // боковая перегородка целиком, передняя с дверным проёмом
    keep(R.mesh(G.box, m, inX, H / 2, -D / 2 + bd / 2, 0.12, H, bd)); wallBox([inX - 0.08, -D / 2, inX + 0.08, zf, H]);
    const dw = 0.95, dx = (x0 + x1) / 2 - s * (bw / 2 - 0.85), L = [[x0, dx - dw / 2], [dx + dw / 2, x1]];
    for (const [a, b] of L) if (b - a > 0.05) { keep(R.mesh(G.box, m, (a + b) / 2, H / 2, zf, b - a, H, 0.12)); wallBox([a, zf - 0.08, b, zf + 0.08, H]); }
    keep(R.mesh(G.box, m, dx, (2.12 + H) / 2, zf, dw, H - 2.12, 0.12));
    const vault = S.cat === "bank", piv = new THREE.Group(); piv.position.set(dx - s * dw / 2, 0, zf); R.root.add(piv); keep(piv);
    const dm = vault ? std("vault", { color: "#8f959c", roughness: 0.32, metalness: 0.9 }) : wood("#7a5a40", 0.7), leaf = R.mesh(G.box, dm, s * dw / 2, 1.06, 0, dw - 0.03, 2.1, vault ? 0.14 : 0.05, 0, piv);
    if (vault) { const wh = R.mesh(G.torus, col("#d9dde2", 0.2, 1), s * dw / 2, 1.1, 0.13, 0.19, 0.19, 0.5, 0, piv); for (let i = 0; i < 3; i++) R.mesh(G.box, col("#d9dde2", 0.2, 1), s * dw / 2, 1.1, 0.13, 0.36, 0.025, 0.025, 0, piv).rotation.z = i * Math.PI / 3; wh.castShadow = false; }
    else { const t = canvasTex("staffonly", 256, 96, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#b3261e"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.fillText("Служебное", w / 2, 40); g.fillText("помещение", w / 2, 76); }); R.mesh(G.box, M("staffm", () => new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })), s * dw / 2, 1.6, 0.03, 0.34, 0.13, 0.01, 0, piv); }
    R.mesh(G.box, col("#c9cdd2", 0.25, 1), s * (dw - 0.12), 1.0, 0.05, 0.12, 0.03, 0.05, 0, piv);
    const box = [dx - dw / 2, zf - 0.08, dx + dw / 2, zf + 0.08, 2.1]; R.boxes.push(box);
    S.door = { open: false, piv, box, s, t: 0, vault };
    S.acts.push({ x: dx, z: zf + 0.55, r: 0.9, get: () => (S.door.open ? null : doorAct()) });
    // внутри: сейф, коробки, лампа
    const sx = s > 0 ? W / 2 - 0.6 : -W / 2 + 0.6, sz = -D / 2 + 0.55, bigS = vault || S.cat === "gold"; F.safe(R, sx, sz, Math.PI, bigS); R.boxes[R.boxes.length - 1][4] = bigS ? 1.3 : 0.85;
    S.safe = { open: false, burn: 0, x: sx, z: sz, left: S.safeCash, loot: S.cfg.loot.map(([id, n]) => [id, Math.max(1, Math.round(n * S.rr(0.6, 1.1)))]) };
    S.acts.push({ x: sx, z: sz + (bigS ? 0.95 : 0.8), r: 0.95, get: safeAct });
    F.boxes(R, s > 0 ? x0 + 0.75 : x1 - 0.75, -D / 2 + 0.7, 5);
    if (vault) { const g = R.at(inX + s * 0.25, -D / 2 + 1.5, s > 0 ? -Math.PI / 2 : Math.PI / 2), bx = std("dbox", { color: "#b9bfc6", roughness: 0.35, metalness: 0.85 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) { R.part(g, G.box, bx, -0.54 + i * 0.36, 0.3 + j * 0.26, 0, 0.34, 0.24, 0.3); R.part(g, G.cyl, col("#5a5f66", 0.3, 1), -0.44 + i * 0.36, 0.3 + j * 0.26, -0.155, 0.02, 0.02, 0.02).rotation.x = Math.PI / 2; } blockH(inX + s * 0.25, -D / 2 + 1.5, 1.5, 0.3, Math.PI / 2, 2); const u = unit(0, 0, inX + s * 0.95, -D / 2 + 1.5, 0.9); u.hidden = ["bonds", "ring", "chain", "earrings", "swiss", "bonds", "ingot"].filter(() => S.r() < 0.72); u.word = "Ячейки"; }
    const pl = new THREE.PointLight("#ffe6bc", 2.4, 5, 1.7); pl.position.set((x0 + x1) / 2, H - 0.5, -D / 2 + bd / 2); R.scene.add(pl); (R.points = R.points || []).push(pl);
  }
  function panelBox() {
    // щиток на стене у подсобки, со стороны зала
    const b = S.back, x = b.inX - b.s * 0.09, z = b.zf - 0.75, R = S.R; let px = x, pz = z, ry = b.s > 0 ? -Math.PI / 2 : Math.PI / 2;
    R.mesh(G.rbox, col("#e9eaeb", 0.5), px, 1.45, pz, 0.05, 0.36, 0.28); S.led = R.mesh(G.box, new THREE.MeshStandardMaterial({ color: "#2aff6a", emissive: "#2aff6a", emissiveIntensity: 1.6 }), px - b.s * 0.03, 1.57, pz, 0.012, 0.03, 0.05); R.mesh(G.box, glow("#9fd8ff", 0.5), px - b.s * 0.03, 1.49, pz, 0.01, 0.06, 0.16); void ry;
    S.panelAt = { x: px - b.s * 0.55, z: pz };
    S.acts.push({ x: S.panelAt.x, z: S.panelAt.z, r: 0.85, get: () => (S.panel && !S.loud ? { key: "panel", hold: 3.2, label: "Отключить сигнализацию", fn: () => { S.panel = false; S.entry = 0; S.led.material.color.set("#555"); S.led.material.emissive.set("#ff3020"); api.sfx.tone(660, 0.12, "sine", 0.08, -200); api.toast("Сигнализация вырублена", 1500); } } : null) });
    // камеры под потолком
    for (const s of [-1, 1]) { const g = R.at(s * (S.W / 2 - 0.3), S.D / 2 - 0.4, s * 0.8); R.part(g, G.box, col("#e9eaeb", 0.4), 0, S.H - 0.25, 0, 0.09, 0.09, 0.22); R.part(g, G.cyl, col("#111", 0.1), 0, S.H - 0.25, -0.12, 0.03, 0.02, 0.03).rotation.x = Math.PI / 2; }
  }
  function openDoor() { const d = S.door; d.open = true; const i = S.R.boxes.indexOf(d.box); if (i >= 0) S.R.boxes.splice(i, 1); S.grid = grid(); api.sfx.tone(150, 0.2, "triangle", 0.1, -40); }

  // ───────── раскладка по типам ─────────
  const inner = () => { const { W, D, side, back } = S; return { L: -W / 2 + 0.35, Rr: W / 2 - 0.35, B: -D / 2 + 0.35, Fz: D / 2 - 0.35, s: side, back, bx: back.inX }; };
  // свободный кусок задней стены: от подсобки до дальнего угла
  const backSpan = () => { const { W, back, side } = S, a = back.inX, b = side * W / 2; return { c: (a + b) / 2 - side * 0.12, w: Math.abs(b - a) - 0.7 }; };
  const sideWall = (sd, z0, z1, ids, o) => { const len = z1 - z0; if (len > 0.7) (o?.fr ? fridge : rack)(sd * (S.W / 2 - (o?.fr ? 0.42 : 0.33)), (z0 + z1) / 2, sd > 0 ? Math.PI / 2 : -Math.PI / 2, len, ids, o); };
  const LAY = {
    grocery() { market(["snack", "coffee", "vitamins", "caviar", "snack"], ["snack", "wine", "coffee"], ["cigs", "booze"]); },
    alcohol() { market(["booze", "wine", "booze"], ["wine", "snack"], ["cigs", "wine"], "#6b4a32"); },
    books() { market(["book", "book", "coffee", "perfume"], null, ["book", "icon"], "#7a5638"); if (S.r() < 0.6) F.painting(S.R, -S.side * 0.4, 1.55, S.D / 2 - 0.12, Math.PI, S.ri(1, 40)); },
    auto() { market(["tools", "radio", "tools"], null, ["tools", "radio"]); for (let i = 0; i < 2; i++) { const u = unit(0, 0, S.side * (S.W / 2 - 1.2), 0.6 + i * 0.9, 0.7); for (let k = 0; k < 3; k++) stockUp(u, "tyres", S.side * (S.W / 2 - 0.6), k * 0.21 - sizeOf("tyres").y0, 0.6 + i * 0.9, 0); blockH(S.side * (S.W / 2 - 0.6), 0.6 + i * 0.9, 0.7, 0.7, 0, 0.6); } },
    outpost() { const b = backSpan(), z = -S.D / 2 + 2.35; rack(b.c, -S.D / 2 + 0.38, Math.PI, b.w, ["parcel"], { h: 2.2, lv: 4, d: 0.5 }); counter(b.c - S.side * 0.45, z, 0, b.w - 0.6, { till: 0.3 }); S.staffAt[0].z = z - 0.7; flipStaff(); sideWall(-S.side, S.back.zf + 0.5, S.D / 2 - 0.9, ["parcel"], { lv: 4 }); sideWall(S.side, z + 1.3, S.D / 2 - 2.2, ["parcel"], { lv: 4 }); fitting(); },
    pharmacy() { const b = backSpan(), z = -S.D / 2 + 1.75; rack(b.c, -S.D / 2 + 0.34, Math.PI, b.w, ["meds", "vitamins", "cream", "meds"], { deep: true }); counter(b.c - S.side * 0.45, z, 0, b.w - 0.5, { till: 0.4, top: "marble" }); S.staffAt[0].z = z - 0.62; flipStaff(); sideWall(-S.side, S.back.zf + 0.5, S.D / 2 - 0.9, ["cream", "vitamins", "perfume", "meds"], { deep: true }); sideWall(S.side, z + 1.2, S.D / 2 - 2.4, ["vitamins", "meds"], { deep: true }); gondola(-S.side * 0.6, 0.9, 2.0, ["vitamins", "cream", "meds"]); },
    care() { const b = backSpan(), z = -S.D / 2 + 1.75; rack(b.c, -S.D / 2 + 0.34, Math.PI, b.w, ["perfume", "cream", "perfume"], { deep: true }); counter(b.c - S.side * 0.45, z, 0, b.w - 0.5, { till: 0.4, top: "marble" }); S.staffAt[0].z = z - 0.62; flipStaff(); sideWall(-S.side, S.back.zf + 0.5, S.D / 2 - 0.9, ["cream", "perfume", "cream"], { deep: true }); showcase(-S.side * 0.5, 0.7, 0, 1.6, ["perfume", "earrings"], { cloth: "#6a2a44" }); showcase(-S.side * 0.5, 1.9, 0, 1.6, ["perfume", "cream"], { cloth: "#6a2a44" }); },
    tech() { const b = backSpan(), z = -S.D / 2 + 1.75; rack(b.c, -S.D / 2 + 0.34, Math.PI, b.w, ["ears", "console", "camera", "ears"], { lv: 4 }); counter(b.c - S.side * 0.45, z, 0, b.w - 0.5, { till: 0.4 }); S.staffAt[0].z = z - 0.62; flipStaff(); for (let i = 0; i < 3; i++) deskOf(-S.side * 1.6 + S.side * i * 1.0 * 1.6, S.D * 0.08 + (i % 2) * 0.4, ["phone", "tablet", "laptop"], i); sideWall(-S.side, S.back.zf + 0.5, S.D / 2 - 0.9, ["ears", "watch", "console"], { lv: 4 }); showcase(S.side * (S.W / 2 - 0.45), 0.1, S.side > 0 ? Math.PI / 2 : -Math.PI / 2, 1.7, ["watch", "phone", "camera"], {}); },
    gold() { const b = backSpan(), z = -S.D / 2 + 1.7; F.painting(S.R, b.c, 1.5, -S.D / 2 + 0.1, 0, S.ri(1, 40)); showcase(b.c - S.side * 0.75, z, 0, b.w - 1.6, ["ring", "chain", "earrings", "swiss"], { dark: true, cloth: "#14233f" }); counter(b.c + S.side * (b.w / 2 - 1.0), z, 0, 1.1, { wood: "#2a1c14", top: "marble", d: 0.55 }); S.staffAt[0].z = z - 0.62; flipStaff(); for (const [x, zz, ry, w] of [[-S.side * (S.W / 2 - 0.5), 0.9, S.side > 0 ? -Math.PI / 2 : Math.PI / 2, 2.4], [S.side * (S.W / 2 - 0.5), 0.2, S.side > 0 ? Math.PI / 2 : -Math.PI / 2, 1.8], [-S.side * 0.3, 1.1, 0, 1.5]]) showcase(x, zz, ry, w, ["ring", "chain", "earrings", "swiss", "ring"], { dark: true, cloth: S.pick(["#14233f", "#3a1220", "#17181b"]) }); F.plant(S.R, S.side * (S.W / 2 - 0.5), -S.D / 2 + 0.55, 0.9); },
    bank() { const b = backSpan(), z = -S.D / 2 + 2.0, n = Math.floor(b.w / 1.7); counter(b.c - S.side * 0.4, z, 0, b.w - 0.4, { till: 0, h: 1.08, wood: "#3a2c22", top: "marble" }); S.staffAt.length = 0; for (let i = 0; i < n; i++) { const x = b.c - S.side * 0.4 - (n - 1) * 0.8 + i * 1.6; S.staffAt.push({ x, z: z - 0.65, dir: Math.PI }); const gl = std("fglass", {}); S.R.mesh(G.box, gl, x, 1.68, z - 0.05, 1.45, 1.05, 0.02).castShadow = false; S.R.mesh(G.box, col("#c9cdd2", 0.3, 1), x + 0.78, 1.66, z - 0.05, 0.04, 1.14, 0.04); }
      S.R.boxes.push([b.c - S.side * 0.4 - (b.w - 0.4) / 2, z - 0.08, b.c - S.side * 0.4 + (b.w - 0.4) / 2, z, 2.2, 1.45]);
      for (let i = 0; i < 2; i++) { const g = S.R.at(-S.side * (S.W / 2 - 0.5), 0.8 + i * 0.95, S.side > 0 ? -Math.PI / 2 : Math.PI / 2); S.R.part(g, G.rbox, S.brand, 0, 0.8, 0, 0.75, 1.6, 0.6); S.R.part(g, G.box, glow("#9fd8ff", 0.9), 0, 1.15, -0.3, 0.4, 0.28, 0.02); S.R.part(g, G.box, col("#2a2c30", 0.4), 0, 0.85, -0.32, 0.45, 0.1, 0.06); blockH(-S.side * (S.W / 2 - 0.5), 0.8 + i * 0.95, 0.75, 0.6, Math.PI / 2, 1.6); const u = unit(0, 0, -S.side * (S.W / 2 - 1.2), 0.8 + i * 0.95, 0.6); u.hidden = ["bonds", "bonds"]; u.word = "Банкомат"; u.locked = true; u.atm = true; }
      F.sofa(S.R, S.side * (S.W / 2 - 0.7), 0.2, S.side > 0 ? Math.PI / 2 : -Math.PI / 2, "#2f3b52", 1.9); F.plant(S.R, S.side * (S.W / 2 - 0.5), 1.7, 1.1); F.plant(S.R, -S.side * 0.6, 0.6, 1.0); },
    wear() { counter(-S.side * (S.W / 2 - 1.1), S.D / 2 - 2.0, S.side > 0 ? -Math.PI / 2 : Math.PI / 2, 1.9, { wood: "#5a4030" }); const b = backSpan(); rack(b.c, -S.D / 2 + 0.36, Math.PI, b.w, S.rec.kind === "shop:shoes" ? ["sneakers"] : ["sneakers", "handbag", "jeans"], { lv: 4, wood: "#8a6a4a" }); sideWall(S.side, -S.D / 2 + 1.4, S.D / 2 - 2.6, ["jeans", "sneakers", "jacket"], { lv: 4, wood: "#8a6a4a" }); hangers(-S.side * 0.9, -0.7, 0, 2.4, ["jacket"]); hangers(-S.side * 0.9, 0.6, 0, 2.4, ["jacket", "jeans"]); hangers(S.side * 1.7, 0.0, Math.PI / 2, 1.8, ["jeans"]); mannequin(-S.side * 0.6, S.D / 2 - 1.0, Math.PI); if (S.D > 8.8) mannequin(-S.side * 1.5, S.D / 2 - 1.0, Math.PI + 0.3);
      { const L = [...(kit.HUM?.brands?.pool || [])].map((q) => [S.r(), q.id]).sort((p, q) => p[0] - q[0]).map((q) => q[1]), sx = S.side; if (C.brand && L.length) { kit.HUM.brands.mine(C.brand.name, "#" + C.brand.color.toString(16).padStart(6, "0")); L.unshift(101); } if (L.length) { const y = Math.min(S.H - 0.36, 2.62), z0 = -S.D / 2 + 1.4, z1 = S.D / 2 - 2.6, k = Math.max(1, Math.round((z1 - z0) / 2.0)); for (let i = 0; i < k; i++) adBox(L.shift(), sx * (S.W / 2 - 0.12), y, z0 + ((i + 0.5) * (z1 - z0)) / k, sx > 0 ? Math.PI / 2 : -Math.PI / 2, (z1 - z0) / k - 0.12, 0.44); adBox(L.shift(), sx * (S.W / 2 - 0.12), 1.55, S.D / 2 - 1.45, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 1.0, 1.5); } } },
    cafe() { const b = backSpan(), z = -S.D / 2 + 1.75, bar = /bar|pub|nightclub/.test(S.rec.kind); rack(b.c, -S.D / 2 + 0.32, Math.PI, b.w, bar ? ["booze", "wine", "booze"] : ["coffee", "wine", "coffee"], { wood: "#4a3324", lv: 4, h: 2.0 }); counter(b.c - S.side * 0.45, z, 0, b.w - 0.5, { till: 0.7, wood: "#3a2418", top: "marble", h: 1.08 }); S.staffAt[0].z = z - 0.62; flipStaff();
      const g = S.R.at(b.c - S.side * 0.45 - 0.6, z, 0), st = std("steel", { color: "#d3d7db", roughness: 0.25, metalness: 0.95 }); S.R.part(g, G.rbox, st, 0, 1.36, 0.05, 0.62, 0.44, 0.42); for (const s of [-0.15, 0.15]) S.R.part(g, G.cyl, col("#1b1b1f", 0.3), s, 1.24, 0.3, 0.035, 0.05, 0.035); S.R.part(g, G.box, S.brand, 0, 1.6, 0.05, 0.4, 0.03, 0.3);
      for (const [x, zz] of [[-S.side * (S.W / 2 - 1.1), 0.2], [-S.side * (S.W / 2 - 1.1), 2.3], [-S.side * 1.0, 0.9], [-S.side * 1.0, 2.9], [S.side * (S.W / 2 - 1.1), 0.0]]) if (zz < S.D / 2 - 0.9 && zz - 0.9 > S.back.zf + 0.3) cafeSet(x, zz); for (const s of [-1, 1]) F.painting(S.R, s * (S.W / 2 - 0.1), 1.6, s * S.side > 0 ? 1.2 : 1.4, -s * Math.PI / 2, S.ri(1, 60)); },
  };
  // продавец стоит за прилавком у задней стены и смотрит в зал
  function flipStaff() { S.staffAt.forEach((a) => { a.dir = Math.PI; }); }
  function market(ids, cold, top, wd) {
    const { W, D, side, back } = S, b = backSpan(), o = wd ? { wood: wd } : {};
    counter(-side * (W / 2 - 1.35), D / 2 - 2.1, side > 0 ? -Math.PI / 2 : Math.PI / 2, 2.0, { d: 0.75 });
    rack(-side * (W / 2 - 0.3), D / 2 - 2.1, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1.8, top, { h: 1.95, lv: 5, d: 0.32, ...o });
    if (cold) fridge(b.c, -D / 2 + 0.44, Math.PI, b.w, cold); else rack(b.c, -D / 2 + 0.36, Math.PI, b.w, ids, { deep: true, ...o });
    sideWall(side, -D / 2 + 1.5, D / 2 - 2.7, ids, { deep: true, ...o });
    if (D / 2 - 3.6 - back.zf > 1) sideWall(-side, back.zf + 0.4, D / 2 - 3.6, ids, { deep: true, shift: 1, ...o });
    const x0 = side > 0 ? -W / 2 + 1.75 : -W / 2 + 1.55, x1 = side > 0 ? W / 2 - 1.55 : W / 2 - 1.75, n = Math.max(1, Math.floor((x1 - x0) / 2.1)), len = D - 5.6;
    for (let i = 0; i < n; i++) gondola(x0 + (i + 0.5) * (x1 - x0) / n, -0.35 + (back.zf + D / 2 - 2.5) * 0.12, Math.max(1.6, len), ids.map((_, k) => ids[(k + i) % ids.length]), { ...o });
  }
  function deskOf(x, z, ids, i) {
    const R = S.R, g = R.at(x, z, 0), m = wood("#d9b88a", 0.5, 0.7); R.part(g, G.box, m, 0, 0.8, 0, 1.25, 0.06, 0.75); for (const a of [-1, 1]) for (const b of [-1, 1]) R.part(g, G.box, m, a * 0.55, 0.39, b * 0.3, 0.07, 0.78, 0.07);
    blockH(x, z, 1.25, 0.75, 0, 0.85); for (const f of [-1, 1]) { const u = unit(x, z, x, z + f * 0.7, 0.75), q = ids[(i + (f > 0 ? 1 : 0)) % ids.length], sz = sizeOf(q), n = Math.max(2, Math.floor(1.1 / (sz.x + 0.12))); for (let k = 0; k < n; k++) stockUp(u, q, x - 0.5 + (k + 0.5) * 1.0 / n, 0.835 - sz.y0, z + f * 0.17, f > 0 ? 0 : Math.PI); }
  }
  // примерочная на пункте выдачи: просто шторка и зеркало
  function fitting() { const g = S.R.at(S.side * (S.W / 2 - 0.75), S.D / 2 - 2.6 - 0.9, 0); S.R.part(g, K.curtainGeo, fabric("#5a4a8a", "jersey", 0.7), 0, 1.05, 0.5, 1.1, 2, 1).castShadow = false; }

  // ───────── люди ─────────
  const SK = ["#f0c8a8", "#e2b48f", "#d9a882", "#c68f6a", "#a87450"];
  function person(role, x, z, dir) {
    const f = S.r() < (role === "guard" || role === "cop" ? 0.1 : 0.55), skin = S.pick(SK), hair = S.pick(["#2a1a10", "#1b1410", "#5a3a22", "#8a6a3a", "#c9a45a"]);
    const hv = role === "cop" && X.heat() >= 3.9, o = hv ? { cop: true, look: "uniform", heavy: 1, visor: S.r() < 0.35 ? 1 : 0, mask: "balaclava", gloves: 1, shoes: "#111", female: false } : role === "cop" ? { top: "#24335e", pants: "#1a2444", cop: true, look: "uniform", cold: X.winter?.(), gloves: X.winter?.() ? 1 : 0, shoeLook: "shoes", shoes: "#111" } : role === "guard" ? { top: "#1d1f24", pants: "#17181b", look: "suit", shoeLook: "shoes", shoes: "#0d0d0f", hairStyle: "buzz" } : role === "staff" ? (S.cat === "bank" || S.cat === "gold" ? { top: "#22283a", pants: "#1b1d24", look: "suit", shoeLook: "shoes", shoes: "#111" } : { top: S.bg === "#fff" || S.bg === "#ffffff" ? "#3a6ea5" : S.bg, pants: "#2a2d36", look: S.pick(["tee", "hoodie", "shirt"]) }) : { top: S.pick(["#7a2f2a", "#3f5a46", "#c9b28a", "#2b3f6b", "#d9d4c8", "#55524a"]), pants: S.pick(["#2b2e36", "#55524a", "#1d2433"]), look: S.pick(["jacket", "hoodie", "coat", "tee"]) };
    const rig = kit.makeHuman({ skin, hair, female: f, ...(f ? { hairStyle: S.pick(["long", "bun", "bob"]) } : {}), ...o });
    const p = { rig, role, cop: role === "cop", x, z, dir, hx: x, hz: z, hdir: dir, phase: S.r() * 6, state: "idle", hp: hv ? 260 : role === "cop" ? 110 : role === "guard" ? 95 : 55, t: S.rr(3, 9), hands: false, k: 0, down: 0, gunId: hv ? S.pick(["ak", "aksu"]) : role === "guard" ? S.pick(["pm", "pm", "osa"]) : null, heavy: hv, seed: S.r() * 9 };
    S.R.scene.add(rig.root); S.people.push(p); return p;
  }
  function crew() {
    const at = S.staffAt || []; at.slice(0, S.cat === "bank" ? 3 : 1).forEach((a) => person("staff", a.x, a.z, a.dir));
    if (S.r() < S.cfg.guard) { const x = S.doorX - S.side * 1.15, z = S.D / 2 - 0.85, q = S.R.collide(x, z, 0.3); person("guard", q[0], q[1], S.side > 0 ? Math.PI * 0.35 : -Math.PI * 0.35); }
    const n = S.ri(...S.cfg.guests); for (let i = 0; i < n; i++) { const s = S.seats?.[i], c = s || freeSpot(); if (c) person("guest", c.x, c.z, c.dir ?? S.r() * 6.28); }
  }
  // точка у полки, где может стоять покупатель
  function freeSpot() { for (let k = 0; k < 14; k++) { const u = S.pick(S.units.filter((q) => q.items.length)); if (!u) return null; const [x, z] = S.R.collide(u.x + S.rr(-0.5, 0.5), u.z + S.rr(-0.5, 0.5), 0.35); if (z < S.back.zf && (S.back.s > 0 ? x > S.back.x0 : x < S.back.x1)) continue; if (S.staffAt?.some((a) => Math.hypot(a.x - x, a.z - z) < 1.2) || S.people.some((p) => Math.hypot(p.x - x, p.z - z) < 0.8)) continue; const i = u.items[Math.floor(S.r() * u.items.length)]; return { x, z, dir: Math.atan2(-(i.x - x), -(i.z - z)) }; } return null; }
  const awake = (p) => p.state !== "down" && !p.gone;
  const los = (p, q) => X.roomShot(S.R, p.x, 1.5, p.z, q.x, 1.4, q.z) >= 1;

  // поле путей: от игрока волной по клеткам, менты идут по нему вокруг полок
  const CELL = 0.4;
  function grid() { const nx = Math.ceil(S.W / CELL), nz = Math.ceil(S.D / CELL), f = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = -S.W / 2 + (i + 0.5) * CELL, z = -S.D / 2 + (j + 0.5) * CELL, q = S.R.collide(x, z, 0.24); f[j * nx + i] = Math.hypot(q[0] - x, q[1] - z) > 0.03 ? 1 : 0; } return { nx, nz, f, d: new Int16Array(nx * nz), t: 0 }; }
  const cellOf = (x, z) => [clamp(Math.floor((x + S.W / 2) / CELL), 0, S.grid.nx - 1), clamp(Math.floor((z + S.D / 2) / CELL), 0, S.grid.nz - 1)];
  function wave(x, z) { const g = S.grid, [a, b] = cellOf(x, z); g.d.fill(-1); const Q = [b * g.nx + a]; g.d[Q[0]] = 0; for (let h = 0; h < Q.length; h++) { const c = Q[h], i = c % g.nx, j = (c - i) / g.nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz) continue; const n = jj * g.nx + ii; if (g.d[n] >= 0 || (g.f[n] && h > 3)) continue; g.d[n] = g.d[c] + 1; Q.push(n); } } }
  function stepTo(p, sp, dt) { const g = S.grid, [i, j] = cellOf(p.x, p.z); let best = null, bd = g.d[j * g.nx + i]; if (bd < 0) bd = 999; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz) continue; const v = g.d[jj * g.nx + ii]; if (v >= 0 && v < bd) { if (di && dj && (g.f[j * g.nx + ii] || g.f[jj * g.nx + i])) continue; bd = v; best = [ii, jj]; } } if (!best) return; const tx1 = -S.W / 2 + (best[0] + 0.5) * CELL - p.x, tz1 = -S.D / 2 + (best[1] + 0.5) * CELL - p.z, l = Math.hypot(tx1, tz1) || 1; walk(p, tx1 / l, tz1 / l, sp, dt); }
  function walk(p, dx, dz, sp, dt) { [p.x, p.z] = S.R.collide(p.x + dx * sp * dt, p.z + dz * sp * dt, 0.22); const a = Math.atan2(-dx, -dz); p.dir += Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * Math.min(1, dt * 10); p.phase += dt * sp * 2.6; p.mv = 0.1; }

  // ───────── действия ─────────
  const calm = () => !S.on && S.people.some((p) => awake(p) && p.role !== "cop");
  const canPry = () => C.hands.some((h) => h && WEAPONS[h.id].pry);
  function unitAct(u) {
    if (u.locked && !u.open) {
      if (u.atm) return !S.on && !S.empty ? null : { key: u.key, hold: canPry() ? 2.5 : 6, label: canPry() ? "Взломать банкомат" : "Ковырять банкомат", fn: () => { u.open = true; S.noise = 1; ring("Банкомат заорал"); } };
      if (!u.items.some((i) => !i.off)) return null;
      return C.picks > 0 ? { label: `Вскрыть витрину (отмычек ${C.picks})`, fn: () => { if (calm() && noticed(0.5)) return; X.lockpick({ title: "Витрина", tol: 12, quit: "Отойти", onWin: () => { u.open = true; for (const g of u.glass.slice(0, 1)) g.visible = false; api.sfx.tone(880, 0.08, "sine", 0.06, 200); } }); } } : { key: u.key, hold: 0.7, label: "Разбить витрину", fn: () => smashUnit(u) };
    }
    if (u.hidden) { if (!u.hidden.length) return null; const id = u.hidden[0]; return full(id) || { key: u.key, hold: 0.8, again: true, label: `${u.word}: ${nameOf(id).toLowerCase()}`, fn: () => { u.hidden.shift(); got(id, u.x, 1.1, u.z); } }; }
    const it = nearestItem(u); if (!it) return null;
    const id = it.id === "parcel" ? "parcel" : baseId(it.id), n = id === "parcel" ? "посылка" : nameOf(id).toLowerCase(), quiet = calm();
    return full(id === "parcel" ? "phone" : id) || { key: u.key, hold: quiet ? 0.7 : 0.28, again: true, label: quiet ? `Стащить: ${n}` : `Сгребать: ${n}`, fn: () => { take(it); if (quiet) noticed(id === "parcel" ? 0.3 : 0.22 + (LOOT[id]?.v || 0) / 5000); } };
  }
  const full = (id) => (bag.room(bag.bagSlots(), id) > 0 ? null : { label: "Сумка забита", fn: () => bag.open() });
  function nearestItem(u) { const me = X.me(); let b = null, bd = 1e9; for (const i of u.items) { if (i.off) continue; const d = Math.hypot(i.x - me.x, i.z - me.z) + Math.abs(i.y - 1.1) * 0.5; if (d < bd) { bd = d; b = i; } } return b; }
  function take(it) { it.off = true; for (const im of S.inst.get(it.id)) { im.setMatrixAt(it.i, zero); im.instanceMatrix.needsUpdate = true; } got(it.id === "parcel" ? X.pickR(PARCEL) : baseId(it.id), it.x, it.y, it.z, it.id === "parcel"); }
  function got(id, x, y, z, say) { bag.add(id, 1); S.took += LOOT[id]?.v || 0; S.dirty = true; S.reach = { x, y, z, t: 0.3 }; api.sfx.tone(420 + Math.random() * 120, 0.05, "triangle", 0.05, 80); if (say) api.toast(`В посылке: ${nameOf(id).toLowerCase()}`, 900); X.onBag(); }
  function cashIn(v) { C.cash += v; S.money += v; S.dirty = true; api.sfx.coin?.(); }
  function tillAct() {
    if (S.on || !S.people.some((p) => p.role === "staff" && awake(p))) return S.cash > 0 ? { key: "till", hold: 0.36, again: true, label: `Грести кассу: ${fmt(S.cash)}`, fn: () => { const v = Math.min(S.cash, Math.ceil(S.cash0 / 8)); S.cash -= v; cashIn(v); S.reach = { x: S.till.x, y: S.till.y + 0.1, z: S.till.z, t: 0.3 }; } } : null;
    return { label: "К кассе", fn: talk };
  }
  function doorAct() {
    const v = S.door.vault;
    if (v && bag.count("charge")) return { key: "vault", hold: 2, label: "Поставить термит на хранилище", fn: () => { bag.take("charge", 1); burn("door"); } };
    if (canPry() && !v) return { key: "pry", hold: 1.8, label: "Выломать дверь", fn: () => { openDoor(); if (calm()) noticed(2); } };
    return { label: `${v ? "Вскрыть хранилище" : "Вскрыть подсобку"} (отмычек ${C.picks})`, fn: () => { if (calm() && noticed(0.6)) return; X.lockpick({ title: v ? "Дверь хранилища" : "Подсобка", tol: v ? 6 : 12, quit: "Отойти", onWin: openDoor }); } };
  }
  function safeAct() {
    const s = S.safe; if (s.burn > 0) return { label: `Термит горит: ${Math.ceil(s.burn)} с`, fn() {} };
    if (!s.open) { if (bag.count("charge")) return { key: "ch", hold: 1.6, label: "Поставить термит", fn: () => { bag.take("charge", 1); burn("safe"); } }; return { label: `Вскрыть сейф (отмычек ${C.picks})`, fn: () => X.lockpick({ title: "Сейф", tol: 7, quit: "Отойти", onWin: safeOpen }) }; }
    if (s.left > 0) return { key: "safe", hold: 0.4, again: true, label: `Выгребать сейф: ${fmt(s.left)}`, fn: () => { const v = Math.min(s.left, Math.ceil(S.safeCash / 8)); s.left -= v; cashIn(v); S.reach = { x: s.x, y: 0.6, z: s.z, t: 0.3 }; } };
    const L = s.loot.find((l) => l[1] > 0); if (!L) return null;
    return full(L[0]) || { key: "safel", hold: 0.45, again: true, label: `Из сейфа: ${nameOf(L[0]).toLowerCase()}`, fn: () => { L[1]--; got(L[0], s.x, 0.6, s.z); } };
  }
  function safeOpen() { S.safe.open = true; api.sfx.big(); api.toast("Сейф открыт", 1100); }
  function burn(what) { S.safe.burnWhat = what; S.safe.burn = 6; api.toast("Термит пошёл, отойди", 1300); }
  function smashUnit(u) { if (!u.glass || u.open) return; u.open = true; const g0 = u.glass[0]; for (const g of u.glass) g.visible = false; g0.getWorldPosition(tmp); for (let i = 0; i < 6; i++) X.guns.puff(new V3(tmp.x + (Math.random() - 0.5) * u.w, tmp.y, tmp.z + (Math.random() - 0.5) * 0.4), "metal"); glassNoise(); if (S.panel) ring("Датчик разбития"); start(60); }
  const tmp = new V3();
  function glassNoise() { for (let i = 0; i < 5; i++) setTimeout(() => api.sfx.tone(2200 + Math.random() * 2600, 0.12, "triangle", 0.06, -900), i * 28); }

  // разговор у кассы: купить, ограбить
  function talk() {
    const L = goodsFor(S.cat, S.rec), armed = X.guns.armed() || C.hands.some(Boolean);
    const row = (g) => ({ label: `${g.n}, ${fmt(g.price)}`, sub: g.sub, disabled: X.money() < g.price, keep: true, fn: () => { if (!X.pay(g.price)) return; if (g.fn() === false) { C.cash += g.price; return; } api.sfx.coin?.(); X.event("shopbuy"); api.persist(); talk(); } });
    X.dialog({ title: S.rec.name, text: L.length ? "Кассир улыбается: что берём?" : "Кассир скучает.", options: [
      ...L.map(row), ...(S.rec.kind === "shop:pawnbroker" || S.cat === "gold" ? [{ label: "Сдать товар в скупку", sub: "возьмут за полцены, без вопросов", fn: () => X.market?.sell(0.45, "Скупка") }] : []),
      { label: "Это ограбление!", main: true, sub: armed ? "" : "без ствола его надолго не хватит", fn: () => { if (!X.guns.armed()) { const i = C.hands.findIndex((h) => h && WEAPONS[h.id].cls !== "melee"), j = i < 0 ? C.hands.findIndex(Boolean) : i; X.guns.select(j < 0 ? 3 : j); } start(X.guns.isGun() ? 85 : armed ? 60 : 38); } },
      { label: "Уйти" },
    ] });
  }
  function goodsFor(cat, rec) {
    const heal = (v, t) => () => { if (C.hp >= 100) { api.toast("Ты и так здоров", 900); return false; } C.hp = Math.min(100, C.hp + v); api.toast(t, 1000); }, give = (id) => () => { if (!bag.add(id, 1)) { api.toast("Сумка забита", 1000); return false; } }, picks = { n: "Отмычки, 3 штуки", price: 240, sub: `у тебя ${C.picks}`, fn: () => { C.picks += 3; } }, lay = (d) => () => { X.setHeat(Math.max(0, X.heat() - d)); };
    return { grocery: [{ n: "Перекус", price: 60, sub: "плюс 25 здоровья", fn: heal(25, "Сытно") }, { n: "Энергетик", price: 90, sub: "30 секунд бегаешь быстрее, лежит в карманах", fn: () => X.addItem("energy", 1) }, { n: "Бинт", price: 90, sub: "плюс 40 здоровья", fn: give("bandage") }],
      alcohol: [{ n: "Чекушка", price: 120, sub: "плюс 15 здоровья", fn: heal(15, "Согрелся") }], pharmacy: [{ n: "Аптечка", price: 350, sub: "здоровье полностью", fn: give("medkit") }, { n: "Бинт", price: 80, sub: "плюс 40 здоровья", fn: give("bandage") }],
      care: [{ n: "Сменить причёску", price: 500, sub: "розыск ниже на одну звезду", fn: lay(1) }], tech: [{ n: "Глушилка", price: 1900, sub: "менты едут на 40 секунд дольше", fn: give("jammer") }, { n: "Левая симка", price: 450, sub: "розыск ниже на ползвезды", fn: lay(0.5) }],
      gold: [], bank: [{ n: "Положить налик на счёт", price: 0, sub: `при тебе ${fmt(C.cash)}`, fn: () => X.deposit() }], wear: [{ n: "Бандана", price: 300, sub: "с банданой на лице розыск растёт медленнее", fn: give("mask") }, ...(/sports|outdoor/.test(rec.kind || "") ? [{ n: "Бита", price: 500, sub: "для бейсбола, конечно", fn: () => (bag.giveWeapon("bat") ? undefined : false) }] : [])],
      books: [], auto: [picks, { n: "Монтировка", price: 700, sub: "вскрывает двери и банкоматы", fn: () => (bag.giveWeapon("crowbar") ? undefined : false) }], outpost: C.flags.parcelDay === new Date().toDateString() ? [] : [{ n: "Забрать свою посылку", price: 0, sub: "раз в день", fn: () => { C.flags.parcelDay = new Date().toDateString(); const id = X.pickR(PARCEL); if (bag.add(id, 1)) api.toast(`Пришло: ${nameOf(id).toLowerCase()}`, 1500); } }],
      cafe: [{ n: "Кофе", price: 90, sub: "плюс 20 здоровья", fn: heal(20, "Бодрит") }, { n: "Поесть нормально", price: 280, sub: "плюс 70 здоровья", fn: heal(70, "Вот это обед") }] }[cat] || [];
  }

  // ───────── налёт: страх, кнопка, тревога, менты ─────────
  function start(fear) {
    if (S.loud || S.on) { S.fear = Math.max(S.fear, fear); S.on = true; return; }
    if (S.empty) return;
    S.on = true; S.fear = fear; S.dirty = true; S.guardT = 1.1; X.dutyCrime?.();
    api.toast("Всем на пол! Держи их на мушке", 1500); api.sfx.hit(); X.event("holdup");
    for (const p of S.people) if (awake(p)) { p.kneel = p.role === "guest" && Math.random() < 0.7; if (p.role !== "guard") { p.state = "scared"; p.hands = true; } }
  }
  // заметили, как тащишь
  function noticed(k) {
    const me = X.me();
    for (const p of S.people) { if (!awake(p) || p.role === "cop") continue; const d = Math.hypot(p.x - me.x, p.z - me.z), a = Math.atan2(-(me.x - p.x), -(me.z - p.z)), da = Math.abs(Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir))); if (d > 8 || !los(p, me)) continue; const ch = k * (p.role === "guest" ? 0.25 : p.role === "guard" ? 1.3 : 1) * (da < 1.2 ? 1 : 0.15) * (d < 3 ? 1.2 : 0.8); if (Math.random() < ch) { api.toast(p.role === "guard" ? "Охранник: положил на место!" : p.role === "staff" ? "Кассир: ты чё творишь?!" : "Покупатель: он ворует!", 1600); X.addHeat(0.35); start(X.guns.armed() ? 55 : 26); return true; } }
    return false;
  }
  function ring(why) {
    if (S.loud) return; S.loud = true; S.on = true; S.dirty = true; let t = 38; if (bag.count("jammer")) { bag.take("jammer", 1); t += 40; api.toast("Глушилка сработала: плюс 40 секунд", 1600); } else api.toast(`${why}! Менты едут`, 1600);
    S.cops = S.cops0 = t; api.sfx.siren?.(); X.addHeat(Math.max(0.8, 2.6 - X.heat()), true);
  }
  function arrive() {
    S.wave++; const n = Math.min(4, 1 + S.wave + (X.heat() >= 4 ? 1 : 0)); S.queue = (S.queue || 0) + n; S.qT = 0; S.cops = S.cops0 = 34; X.addHeat(Math.max(0, 3.2 - X.heat()), true); api.sfx.siren?.(); api.toast(S.wave === 1 ? "Менты заходят" : "Ещё наряд", 1500);
  }
  const aimedAt = () => { if (!X.guns.aiming()) return null; const cam = X.cam(), me = X.me(); cam.getWorldDirection(tmp); let b = null, bd = 12; for (const p of S.people) { if (!awake(p)) continue; const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz); if (d < bd && (dx * tmp.x + dz * tmp.z) / (d * Math.hypot(tmp.x, tmp.z)) > (d < 2 ? 0.88 : 0.955) && los(p, me)) { bd = d; b = p; } } return b; };

  function update(dt, near) {
    const me = X.me(); S.t += dt; S.cash0 = S.cash0 || S.cash;
    // действия рядом: смотрим на точку перед собой
    const fx = me.x - Math.sin(me.dir) * 0.4, fz = me.z - Math.cos(me.dir) * 0.4; let bd = 1e9, ba = null;
    for (const a of S.acts) { const d = Math.hypot(a.x - fx, a.z - fz); if (d < 6.5 && d > 0.3) { if (((S.t * 4 + a.x * 7) | 0) % 4 === 0 || a.on == null) a.on = !!a.get(); if (a.on) X.dot(a.x, 1.2, a.z, d, 6.5); } if (d < a.r && d < bd) { const q = a.get(); if (q) { bd = d; ba = q; } } }
    for (const p of S.people) if (p.state === "down" && !p.gone && !p.looted) { const d = Math.hypot(p.x - me.x, p.z - me.z); X.dot(p.x, 0.4, p.z, d, 8); if (d < 1.3 && d < bd + 0.2) { bd = d; ba = { label: "Обыскать", fn: () => { p.looted = true; const v = Math.round((p.role === "guest" ? 90 : 60) * (0.5 + Math.random())); cashIn(v); let t = `+${fmt(v)}`; if (p.gunId) { bag.addAmmo("p9", 10); t += ", патроны +10"; if (Math.random() < 0.35 && bag.giveWeapon(p.gunId, 0)) t += `, ${WEAPONS[p.gunId].n}`; } api.toast(`В карманах: ${t}`, 1400); } }; } }
    if (ba) near(Math.min(bd, 0.75), ba);
    // дверь подсобки, термит, тайник сигнализации
    const D0 = S.door; if (D0.open && D0.t < 1) { D0.t = Math.min(1, D0.t + dt * 2.2); D0.piv.rotation.y = D0.s * D0.t * 1.75; }
    if (S.safe.burn > 0) { S.safe.burn -= dt; const w = S.safe.burnWhat === "door", x = w ? D0.box[0] + 0.45 : S.safe.x, z = w ? S.back.zf + 0.1 : S.safe.z + 0.35; if (Math.random() < dt * 14) X.guns.puff(new V3(x + (Math.random() - 0.5) * 0.15, w ? 1.1 : 0.55, z), "metal"); if (S.safe.burn <= 0) { S.safe.burn = 0; w ? openDoor() : safeOpen(); if (S.panel) ring("Датчик дыма"); else if (!S.empty) start(70); } }
    if (S.entry > 0 && S.panel) { S.entry -= dt; if (S.entry <= 0) ring("Сигнализация"); }
    if (S.panel && !S.loud) S.led.material.emissiveIntensity = S.entry > 0 ? 1 + Math.sin(S.t * 12) : 1.6;
    // страх держится, пока их видно на мушке
    const target = aimedAt();
    if (target && !S.on && target.role !== "cop") start(75);
    if (S.on && !S.loud) {
      S.fear = clamp(S.fear + (target ? 42 : X.guns.isGun() ? -5.5 : X.guns.armed() ? -7.5 : -12) * dt, 0, 100);
      if (S.panel && S.fear < 34 && !S.actor) { const L = S.people.filter((p) => awake(p) && (p.role === "staff" || p.role === "guest")).sort((a, b) => (a.role === "staff" ? 0 : 1) - (b.role === "staff" ? 0 : 1)); if (L[0]) { S.actor = L[0]; S.press = 0; L[0].state = "press"; L[0].hands = false; L[0].kneel = false; } }
      if (S.actor) { const a = S.actor; if (!awake(a) || target === a || S.fear > 60) { if (awake(a)) { a.state = "scared"; a.hands = true; S.fear = Math.max(S.fear, 45); } S.actor = null; } else { S.press += dt; if (S.press > 3.2) { S.actor = null; a.state = "scared"; a.hands = true; ring(a.role === "staff" ? "Кассир нажал кнопку" : "Кто-то набрал 112"); } } }
    }
    if (S.loud) { S.cops -= dt; if (S.cops <= 0 && S.wave < 4) arrive(); if (S.queue > 0) { S.qT -= dt; if (S.qT <= 0) { S.qT = 1.3; S.queue--; const p = person("cop", S.doorX, S.D / 2 - 0.55, 0); p.state = "armed"; } } if (Math.floor(S.t * 1.1) !== Math.floor((S.t - dt) * 1.1) && S.wave < 1) api.sfx.tone(980, 0.16, "square", 0.025, -260); }
    // охранник: успел навести первым — сдастся, нет — достаёт ствол
    if (S.on) { S.guardT -= dt; for (const g of S.people) if (g.role === "guard" && awake(g)) { if (target === g && g.state !== "armed") { g.state = "scared"; g.hands = true; g.brave = 0; } else if (g.state === "scared") { g.brave = (g.brave || 0) + dt * (target === g ? 0 : 1); if (g.brave > 7 && S.fear < 55) { g.state = "armed"; g.hands = false; } } else if (g.state === "idle" && S.guardT <= 0) { g.state = "armed"; api.toast("Охранник достал ствол", 1100); } } }
    // люди
    S.grid.t -= dt; if (S.grid.t <= 0) { S.grid.t = 0.35; wave(me.x, me.z); }
    let close = null;
    for (const p of S.people) {
      p.mv = Math.max(0, (p.mv || 0) - dt); if (!awake(p)) { p.down = Math.min(1, p.down + dt * 3.2); continue; }
      const d = Math.hypot(p.x - me.x, p.z - me.z), sees = los(p, me);
      if (p.state === "armed") { const hold = X.guns.npcShoot(p, dt, d, sees); if (!hold && !(p.role === "guard" && sees && d < 5)) stepTo(p, 3.4, dt); if (p.cop && d < 1.15) close = p; }
      else if (p.state === "press") { const tg = p.role === "staff" ? S.till : { x: S.doorX, z: S.D / 2 - 0.6 }; const dx = tg.x - p.x, dz = tg.z - p.z, l = Math.hypot(dx, dz); if (l > 0.85) walk(p, dx / l, dz / l, 1.1, dt); else p.dir = Math.atan2(-dx, -dz); }
      else if (p.state === "scared") { const a = Math.atan2(-(me.x - p.x), -(me.z - p.z)); p.dir += Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * Math.min(1, dt * 5); }
      else { p.t -= dt; if (p.role === "guest" && !S.seats) { if (p.go) { const dx = p.go.x - p.x, dz = p.go.z - p.z, l = Math.hypot(dx, dz); if (l < 0.15 || p.t < -5) { p.dir = p.go.dir; p.go = null; p.t = S.rr(4, 11); } else walk(p, dx / l, dz / l, 1.1, dt); } else if (p.t <= 0) { const q = freeSpot(); p.t = 3; if (q && X.roomShot(S.R, p.x, 0.5, p.z, q.x, 0.5, q.z) >= 1) p.go = q; } } else if (p.role === "staff" && d < 4 && sees) { const a = Math.atan2(-(me.x - p.x), -(me.z - p.z)); p.dir += Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)) * Math.min(1, dt * 3); } }
    }
    if (close && !X.guns.isGun()) { const p = close; X.leaveInterior(); X.stopped({ ...p, cool: 0, state: "chase", rig: p.rig }); return; }
    if (S.reach) { S.reach.t -= dt; if (S.reach.t <= 0) S.reach = null; }
    panel();
  }
  let hk = "";
  function panel() {
    const on = S.on || S.entry > 0, inC = S.people.filter((p) => p.cop && awake(p)).length, k = !on ? "" : S.loud ? `L${Math.ceil(S.cops)}${S.wave}${inC}` : S.entry > 0 ? `E${Math.ceil(S.entry)}` : `F${Math.round(S.fear / 3)}${S.actor ? 1 : 0}${S.took + S.money}`;
    if (k === hk) return; hk = k; hud.box.hidden = !on; if (!on) return;
    hud.box.classList.toggle("loud", S.loud || !!S.actor);
    if (S.loud) { hud.t.textContent = S.wave ? (inC ? `Внутри ментов: ${inC}` : "Путь свободен, вали") : `Менты через ${Math.ceil(S.cops)} с`; hud.f.style.width = (S.cops / S.cops0) * 100 + "%"; hud.s.textContent = `Взял на ${fmt(S.took + S.money)}`; }
    else if (S.entry > 0) { hud.t.textContent = `До тревоги ${Math.ceil(S.entry)} с`; hud.f.style.width = (S.entry / 25) * 100 + "%"; hud.s.textContent = "Щиток на стене подсобки"; }
    else { hud.t.textContent = S.actor ? (S.actor.role === "staff" ? "Кассир тянется к кнопке" : "Кто-то звонит в 112") : "Держи их на мушке"; hud.f.style.width = S.fear + "%"; hud.s.textContent = S.actor ? "Наведи ствол на него" : `Страх. Взял на ${fmt(S.took + S.money)}`; }
  }
  // позы людей и рука, которая берёт вещь
  const T = new V3(), Pl = new V3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  function render() {
    const vis = X.heroRig();
    { const q = S.soft, me = X.me(), c = X.cam().position, v = !(q.back() && Math.hypot(c.x - me.x, c.z - me.z) > 0.6); if (v !== q.vis) { q.vis = v; for (const o of q.list) o.visible = v; } }
    for (const p of S.people) {
      const g = p.mv > 0 ? (p.state === "armed" ? 0.8 : 0.45) : 0, h = p.rig; kit.pose(h, p.phase, false, false, 0, g);
      const kn = p.kneel && p.state === "scared" ? 1 : 0; p.k += (kn - p.k) * 0.18; const f = p.state === "down" ? p.down * p.down : 0;
      if (p.k > 0.02 && !f) { h.legs.forEach((l) => { l.rotation.x = 0.12 * p.k; }); h.knees.forEach((l) => { l.rotation.x = -1.66 * p.k; }); }
      if (p.role === "staff" && p.state === "idle" && !g) { h.arms[0].rotation.x = 0.55; h.arms[1].rotation.x = 0.45 + Math.sin(S.t * 1.3 + p.seed) * 0.08; }
      if (p.state === "press" && p.role === "staff") h.arms[1].rotation.x = 1.1;
      h.root.position.set(p.x, f * 0.15 - p.k * 0.44 * (1 - f), p.z); h.root.rotation.set(f * Math.PI / 2, p.dir, 0, "YXZ");
      if (p.state !== "down") X.guns.poseNpc(p, g > 0);
    }
    if (S.reach && vis) { const s = X.guns.armed() ? -1 : 1, k = Math.sin(Math.min(1, S.reach.t / 0.3) * Math.PI), me = X.me(); vis.root.updateWorldMatrix(true, false); T.set(s * 0.24, 0.95, -0.2).applyMatrix4(vis.root.matrixWorld); Pl.set(S.reach.x, S.reach.y, S.reach.z); const l = Math.hypot(Pl.x - me.x, Pl.z - me.z); if (l > 0.6) { Pl.x = me.x + (Pl.x - me.x) * 0.6 / l; Pl.z = me.z + (Pl.z - me.z) * 0.6 / l; } T.lerp(Pl, k); Pl.set(s * 0.6, -0.8, 0.2).transformDirection(vis.root.matrixWorld); E.set(Math.PI / 2, 0, 0); Q.setFromRotationMatrix(vis.root.matrixWorld).multiply(q0.setFromEuler(E)); kit.reach(vis, s, T, Pl, Q); kit.grip(vis, s, 0.35 + (1 - k) * 0.4); }
  }
  const q0 = new THREE.Quaternion();
  function hurt(p, dmg, o = {}) {
    if (!awake(p)) return; p.hp -= dmg; if (!S.on) start(95); S.fear = 100;
    if (p.hp > 0 && !o.stun) { if (p.role === "guard" && p.state !== "armed" && Math.random() < 0.5) { p.state = "armed"; p.hands = false; } return; }
    p.state = "down"; p.down = 0; p.hands = false; if (S.actor === p) S.actor = null; if (!o.stun) X.addHeat(p.cop ? 1 : p.role === "guard" ? 0.8 : 1.1, true); C.stats.shopdown = (C.stats.shopdown || 0) + 1;
  }
  // выстрел внутри: все в ужасе, через минуту приедут даже без сигнализации
  function shot() { if (S.empty) { if (!S.loud) ring("Соседи услышали выстрел"); return; } start(100); S.fear = 100; if (!S.loud && !S.shots) { S.shots = 1; setTimeout(((s) => () => { if (S === s && !s.done) ring("Соседи услышали выстрел"); })(S), 9000); } }
  function shotAt(p) { for (const u of S.units) if (u.glass && !u.open && Math.hypot(u.cx - p.x, u.cz - p.z) < u.w * 0.75) { smashUnit(u); return; } }
  function smash(me, yaw, w) { const x = me.x - Math.sin(me.dir) * 0.8, z = me.z - Math.cos(me.dir) * 0.8; void yaw; for (const u of S.units) if (u.glass && !u.open && Math.hypot(u.cx - x, u.cz - z) < Math.max(0.7, u.w * 0.6)) { smashUnit(u); return; } if (w.pry && !S.door.open && !S.door.vault && Math.hypot(x - (S.door.box[0] + S.door.box[2]) / 2, z - S.back.zf) < 0.8) openDoor(); }
  // после какого налёта какой уровень: ювелирка 4, банк 5, хранилище банка вычистил 6
  const jobLevel = (cat, sum) => (cat === "bank" ? (sum >= 40000 ? 6 : sum >= 10000 ? 5 : sum >= 3500 ? 4 : 1) : cat === "gold" ? (sum >= 5000 ? 4 : sum >= 2000 ? 3 : 1) : sum >= 20000 ? 4 : sum >= 8000 ? 3 : 1);
  function leave(force) {
    if (!S || S.done) return; const s = S; s.done = true; hud.box.hidden = true; hk = "";
    for (const p of s.people) X.guns.setHoldOff(p);
    if (s.dirty) {
      const id = idOf(s.rec), sum = s.took + s.money, rob = s.on || s.empty; if (rob) C.shops[id] = Date.now();
      if (rob && !force) {
        C.stats.robs = (C.stats.robs || 0) + 1; X.news?.(`${X.districtAt(P.x, P.z)?.name || "Москва"}: обнесли «${s.rec.name}»${s.loud ? ", грабитель ушёл со стрельбой" : ", ушли тихо"}`);
        if (s.loud) { X.addHeat(Math.max(0, 3.2 - X.heat()), true); X.alertCops(70); X.sendCars(2); api.sfx.hit(); } else { X.addHeat(s.on ? 1.2 : 0.4); if (s.on) X.alertCops(18); api.sfx.big(); }
        api.toast(`${s.loud ? "Вырвался" : "Чисто ушёл"}. Налик ${fmt(s.money)}, товар на ${fmt(s.took)}`, 2600); X.life?.bigJob?.(jobLevel(s.cat, sum), sum, `«${s.rec.name}»`); X.event("robshop:" + (s.rec.id || "sign")); if (sum > 20000) X.event("bigrob");
      } else if (!force && s.took) api.toast(`Вынес незаметно: товар на ${fmt(s.took)}`, 1900);
      api.persist(); X.refreshMarkers?.();
    }
    for (const [, ms] of s.inst) for (const im of ms) im.dispose(); for (const p of s.people) p.rig.dispose?.(); for (const d of s.dolls || []) d.dispose?.(); for (const q of s.lits || []) q.dispose();
    S = null;
  }
  const api2 = { update, render, hurt, shot, shotAt, smash, leave };
  return { outside, visit, enter, shopCat, get S() { return S; }, closedFor };
}
