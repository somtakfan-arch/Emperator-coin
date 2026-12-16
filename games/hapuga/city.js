// Город: центр Москвы 100×100 кварталов. Районы, река, Кремль, метро, копы пешком и на машинах,
// банды, дом, бизнесы, налёты, угон, доставка, работы и скупка хабара.
// 3D берётся из render3d.js (kit), погоня — это забег из game.js (api.startChase).
// Мир строится кусками вокруг игрока: дальние куски выгружаются.

import { STORY, STORY_INTRO, ITEMS } from "./story.js";
import { createArt } from "./cityart.js";
import { createPhone } from "./phone.js";
import { ITEM_BY_ID, styleScore } from "./fashion.js";
import { N, PITCH, BLOCK, WALKW, HALF, blockCenter, nodePos, cellAt, inMap, DISTRICTS, BRIDGE, buildWorld, ihash, FACADES } from "./world.js";

const $ = (s) => document.querySelector(s);

// старый район с сюжетом стоит в Таганке: кварталы 5×5 начиная с BASE
const BASE = [60, 54];
const B = (i, j) => [BASE[0] + i, BASE[1] + j];

const HOME_LEVELS = [
  { name: "Подвал", safe: 500, price: 0, h: 3.5, w: 10, color: "#6b625a" },
  { name: "Комната в общаге", safe: 2000, price: 400, h: 13, w: 12, color: "#b5a58c" },
  { name: "Квартира", safe: 8000, price: 3000, h: 19, w: 13, color: "#e0915a" },
  { name: "Дом", safe: 30000, price: 12000, h: 8, w: 15, color: "#f2cc8f" },
  { name: "Особняк", safe: 150000, price: 50000, h: 11, w: 16, color: "#f4f1ea" },
];

// хозяева чужих точек
const OWNERS = {
  tolik: { boss: "Барыга Толик", bossFrom: "Толика" },
  olig: { boss: "Олигарх Вадик", bossFrom: "Вадика" },
  sport: { boss: "Бульдог", bossTo: "Бульдогу", gang: "Спортики", top: "#d42a2a", pants: "#d42a2a", turf: [[3, 0], [4, 0], [3, 1], [4, 1], [4, 2]].map(([i, j]) => B(i, j)), dot: "#ff5a4f" },
  jackal: { boss: "Жека Шакал", bossTo: "Жеке Шакалу", gang: "Шакалы", top: "#7a35b0", pants: "#1b1b1f", turf: [[3, 3], [4, 3], [3, 4], [4, 4], [2, 4]].map(([i, j]) => B(i, j)), dot: "#c084ff" },
};
const GANGS = ["sport", "jackal"];

// rate: выручка в минуту на 1 уровне, cap: сколько максимум копится в кассе
const BUSINESSES = [
  { id: "flowers", name: "Цветы 24", price: 300, rate: 2, cap: 400, block: [0, 1], color: "#e8609a" },
  { id: "shawa", name: "Шаурма у вокзала", price: 600, rate: 3, cap: 600, block: [1, 0], color: "#c8352e" },
  { id: "kiosk", name: "Табачка", price: 900, rate: 4, cap: 800, block: [3, 0], color: "#d9a21b", picks: true },
  { id: "barber", name: "Барбершоп", price: 1800, rate: 7, cap: 1500, block: [3, 1], color: "#2f8f9d", owner: "sport" },
  { id: "wash", name: "Автомойка", price: 2500, rate: 10, cap: 2400, block: [1, 1], color: "#3f7ec2" },
  { id: "coffee", name: "Кофейня", price: 3500, rate: 13, cap: 3000, block: [1, 2], color: "#9a6440" },
  { id: "bakery", name: "Пекарня", price: 4500, rate: 16, cap: 3800, block: [0, 3], color: "#e39b4b", owner: "sport" },
  { id: "laundry", name: "Прачечная", price: 5000, rate: 18, cap: 4200, block: [3, 3], color: "#5aa0e0" },
  { id: "pawn", name: "Ломбард Толика", price: 6000, rate: 22, cap: 5000, block: [3, 2], color: "#8a6430", owner: "tolik", fence: true, picks: true },
  { id: "pizza", name: "Пиццерия", price: 8000, rate: 28, cap: 7000, block: [0, 4], color: "#e2543b" },
  { id: "tattoo", name: "Тату-салон", price: 10000, rate: 34, cap: 8500, block: [1, 4], color: "#3b3355", owner: "jackal" },
  { id: "club", name: "Клуб «Подвал»", price: 15000, rate: 50, cap: 12000, block: [1, 3], color: "#6a2a7a", owner: "tolik" },
  { id: "hotel", name: "Гостиница", price: 25000, rate: 80, cap: 20000, block: [3, 4], color: "#2e8a73" },
  { id: "auto", name: "Автосалон", price: 40000, rate: 120, cap: 30000, block: [4, 0], color: "#2f7a4a", cars: true },
  { id: "casino", name: "Казино «Шакал»", price: 60000, rate: 170, cap: 45000, block: [4, 3], color: "#8a2d9e", owner: "jackal", gamble: true },
];

// магазины для налёта: base + rate в секунду, сигнализация срабатывает между aMin и aMax секундами
const SHOPS = [
  { id: "grocery", name: "Продукты 24", block: [2, 1], color: "#3f9e4a", base: 40, rate: 45, goods: 0, aMin: 3, aMax: 7 },
  { id: "pharmacy", name: "Аптека", block: [2, 3], color: "#1fa38a", base: 60, rate: 75, goods: 0, aMin: 2.5, aMax: 6 },
  { id: "jewelry", name: "Ювелирка", block: [4, 2], color: "#c9a227", base: 0, rate: 25, goods: 300, aMin: 2, aMax: 5 },
  { id: "exchange", name: "Обменник", block: [2, 4], color: "#2b5fa8", base: 100, rate: 380, goods: 0, aMin: 1.6, aMax: 4.2 },
];
const SHOP_REOPEN = 150; // секунд

const PLACES = [
  { id: "station", kind: "station", name: "Полиция", block: [2, 0], color: "#2f5fd0" },
  { id: "chop", kind: "chop", name: "Разборка Бульдога", block: [4, 1], color: "#c4572a" },
  { id: "depot", kind: "depot", name: "Доставка", block: [4, 4], color: "#2a9d9a" },
];

const RING = {
  home: "#4cc178", mine: "#ffb23f", sale: "#f3eee6", npc: "#ff4140", shop: "#ff6fc8", closed: "#6b6e78",
  station: "#3f74ff", chop: "#ff8a3d", depot: "#3fd6cf", taxi: "#ffd23f", house: "#c9f27a", metro: "#e8453c",
  work: "#b98cff",
};
const THIEF_PAY = 180;

// свои тачки: speed в метрах в секунду (угнанная едет 15, полиция до 14.5).
// У каждой своя форма: длина L, ширина Wd, высота кузова H, клиренс gc, кабина [длина, высота, сдвиг, скос спереди, скос сзади],
// колёса wr, клин капота wedge и детали: спойлер, багажник, кенгурятник, запаска, хром, крыша другого цвета, кузов пикапа
const RIDES = [
  { id: "kopeyka", name: "Копейка", price: 900, speed: 11.5, color: "#8a2d2d", L: 4.1, Wd: 1.62, H: 0.62, gc: 0.22, cab: [2.0, 0.6, 0.15, 0.12, 0.1], wr: 0.3, chrome: true, tag: "старая, но своя" },
  { id: "diga", name: "Дига", price: 1500, speed: 12.5, color: "#d8d2c2", L: 4.0, Wd: 1.65, H: 0.66, gc: 0.22, cab: [1.9, 0.62, 0.05, 0.3, 0.12], wr: 0.3, tag: "на ней все начинали" },
  { id: "niva", name: "Нива", price: 3500, speed: 13, color: "#2f5f3a", L: 3.7, Wd: 1.7, H: 0.78, gc: 0.38, cab: [2.0, 0.72, 0.25, 0.15, 0.05], wr: 0.38, rack: true, spare: true, tag: "проедет где угодно" },
  { id: "solaris", name: "Солярис", price: 5000, speed: 14, color: "#e7e3da", L: 4.3, Wd: 1.72, H: 0.66, gc: 0.2, cab: [2.1, 0.6, 0.15, 0.4, 0.35], wr: 0.32, tag: "такси на минималках" },
  { id: "sedan", name: "Седан", price: 6000, speed: 15, color: "#2a6fd6", L: 4.4, Wd: 1.8, H: 0.68, gc: 0.2, cab: [2.2, 0.6, 0.2, 0.35, 0.3], wr: 0.34, tag: "без лишнего" },
  { id: "mini", name: "Мини", price: 9000, speed: 15.5, color: "#2a9d4a", L: 3.6, Wd: 1.72, H: 0.64, gc: 0.18, cab: [2.0, 0.6, 0.15, 0.2, 0.12], wr: 0.32, roof: "#f4f1ea", stripes: true, tag: "белая крыша и полосы" },
  { id: "camry", name: "Камри", price: 12000, speed: 16, color: "#1f1f24", L: 4.85, Wd: 1.84, H: 0.68, gc: 0.2, cab: [2.3, 0.6, 0.25, 0.45, 0.4], wr: 0.35, chrome: true, tag: "три с половиной" },
  { id: "bmw", name: "Бэха", price: 18000, speed: 17, color: "#2b3f6b", L: 4.7, Wd: 1.84, H: 0.64, gc: 0.17, cab: [2.1, 0.58, 0.3, 0.45, 0.35], wr: 0.36, spoiler: "lip", tag: "низкая, злая" },
  { id: "pickup", name: "Пикап", price: 22000, speed: 16, color: "#b0413a", L: 5.2, Wd: 1.9, H: 0.82, gc: 0.4, cab: [1.9, 0.72, -0.9, 0.3, 0.05], wr: 0.42, bed: true, bull: true, tag: "кузов для хабара" },
  { id: "tesla", name: "Тесла", price: 38000, speed: 19, color: "#f4f4f4", L: 4.7, Wd: 1.86, H: 0.62, gc: 0.16, cab: [2.6, 0.6, 0.1, 0.6, 0.55], wr: 0.35, glassRoof: true, noGrille: true, tag: "тихая и быстрая" },
  { id: "gelik", name: "Гелик", price: 45000, speed: 18, color: "#2f3a2f", L: 4.6, Wd: 1.9, H: 0.95, gc: 0.38, cab: [2.6, 0.85, 0.2, 0.05, 0.02], wr: 0.4, spare: true, chrome: true, boxy: true, tag: "квадратный, как надо" },
  { id: "kruzak", name: "Крузак", price: 55000, speed: 17.5, color: "#e9e4d8", L: 4.95, Wd: 1.96, H: 0.92, gc: 0.36, cab: [2.8, 0.8, 0.15, 0.3, 0.12], wr: 0.4, rack: true, chrome: true, tag: "двести, без пробега" },
  { id: "merin", name: "Мерин", price: 70000, speed: 19, color: "#2b2d33", L: 5.1, Wd: 1.9, H: 0.68, gc: 0.18, cab: [2.5, 0.62, 0.3, 0.5, 0.45], wr: 0.37, chrome: true, tag: "S-класс" },
  { id: "porsche", name: "Порш", price: 95000, speed: 21, color: "#c8352e", L: 4.5, Wd: 1.85, H: 0.55, gc: 0.13, cab: [2.0, 0.5, 0.4, 0.6, 0.9], wr: 0.36, wedge: 0.15, spoiler: "duck", tag: "911, классика" },
  { id: "lambo", name: "Ламба", price: 150000, speed: 23, color: "#f2c230", L: 4.7, Wd: 2.0, H: 0.5, gc: 0.12, cab: [1.9, 0.48, 0.2, 0.9, 0.5], wr: 0.38, wedge: 0.3, spoiler: "wing", tag: "клин и крыло" },
  { id: "urus", name: "Урус", price: 180000, speed: 22, color: "#f2a33a", L: 5.1, Wd: 2.0, H: 0.8, gc: 0.28, cab: [2.5, 0.66, 0.3, 0.7, 0.7], wr: 0.42, wedge: 0.2, tag: "кроссовер с характером" },
  { id: "ferrari", name: "Феррари", price: 220000, speed: 24.5, color: "#d42a2a", L: 4.6, Wd: 1.98, H: 0.5, gc: 0.12, cab: [1.8, 0.48, 0.5, 0.75, 0.65], wr: 0.37, wedge: 0.25, spoiler: "lip", stripes: true, tag: "красная, итальянская" },
  { id: "rolls", name: "Роллс", price: 300000, speed: 20, color: "#3a3355", L: 5.6, Wd: 2.0, H: 0.8, gc: 0.2, cab: [2.6, 0.66, 0.5, 0.3, 0.3], wr: 0.42, chrome: true, roof: "#e9e4d8", bigGrille: true, tag: "двери против хода" },
  { id: "maybach", name: "Майбах", price: 350000, speed: 20.5, color: "#1b1b1f", L: 5.5, Wd: 1.98, H: 0.72, gc: 0.18, cab: [2.8, 0.62, 0.4, 0.45, 0.4], wr: 0.4, chrome: true, roof: "#b9b9c0", tag: "чёрно-серебряный" },
  { id: "bugatti", name: "Бугатти", price: 400000, speed: 27, color: "#1d3f9e", L: 4.6, Wd: 2.02, H: 0.52, gc: 0.12, cab: [2.0, 0.5, 0.3, 0.8, 0.6], wr: 0.39, wedge: 0.22, roof: "#121318", spoiler: "wing", tag: "быстрее всех в Москве" },
];
const CAR_SPECS = Object.fromEntries(RIDES.map((r) => [r.id, r]));
CAR_SPECS.police = { ...CAR_SPECS.sedan, id: "police" };
CAR_SPECS.taxi = { ...CAR_SPECS.solaris, id: "taxi", taxi: true };

// ───────── мир ─────────
const FIXED = [
  { kind: "home", id: "home", ref: { name: "Дом" }, block: [0, 0] },
  ...BUSINESSES.map((b) => ({ kind: "biz", id: b.id, ref: b, block: b.block })),
  ...SHOPS.map((s) => ({ kind: "shop", id: s.id, ref: s, block: s.block })),
  ...PLACES.map((p) => ({ kind: p.kind, id: p.id, ref: p, block: p.block })),
  { kind: "taxi", id: "taxi", ref: { name: "Стоянка такси" }, block: [2, 2] },
  { kind: "park", block: [0, 2] },
].map((f) => { const [i, j] = B(...f.block); return { ...f, i, j }; });
const W = buildWorld(FIXED);
const markers = W.markers.map((sp) => {
  const m = { kind: sp.kind, id: sp.id, ref: sp.ref || sp, i: sp.i, j: sp.j, d: sp.d, ring: null };
  const [cx, cz] = blockCenter(m.i, m.j);
  const inner = BLOCK - WALKW * 2;
  if (m.kind === "house") { m.bx = cx; m.bz = cz; m.x = cx; m.z = cz + BLOCK / 2 - 1.4; }
  else if (m.kind === "taxi") { m.x = cx + 6; m.z = cz + BLOCK / 2 - 1.4; m.bx = m.x; m.bz = m.z; }
  else { m.bx = cx - inner / 4; m.bz = cz + inner / 4; m.x = m.bx; m.z = cz + BLOCK / 2 - 1.4; }
  return m;
});
const ALLBIZ = markers.filter((m) => m.kind === "biz").map((m) => m.ref);
const HOUSES = markers.filter((m) => m.kind === "house").map((m) => m.ref);
const districtAt = (x, z) => { const [i, j] = cellAt(x, z); return inMap(i, j) ? DISTRICTS[W.at(i, j).d] : DISTRICTS[0]; };

// раскладка квартала: что где стоит (одна и та же для картинки и для столкновений)
const PART = (BLOCK - WALKW * 2) / 2 - 1.5;
// пятно застройки: квадрат, вытянутый вдоль или поперёк, или поменьше
const FOOT = [[0, 0], [-2.5, 0], [0, -2.5], [-3.5, -3.5]];
const GLASS_FOOT = [[22, 22], [18, 22], [22, 18], [16, 16]];
// оттенок стены: светлее или темнее палитры
const SHADES = [1, 0.9, 1.08, 0.8];
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = SHADES[k] || 1;
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
// частный дом: из каких объёмов состоит (основной корпус и крылья)
function houseParts(r, cx, cz) {
  const d = r.design, big = r.big, fh = 3.2;
  const Wd = big ? 13 + (d.seed % 3) * 1.5 : 8.5 + (d.seed % 3), Dp = big ? 10 + (d.seed % 2) * 1.5 : 7.5;
  const hz = cz - 3;
  const parts = [{ x: cx, z: hz, w: Wd, d: Dp, h: d.floors * fh + 0.5, main: true }];
  const wh = Math.max(1, d.floors - 1) * fh + 0.5;
  if (d.plan === 1) { const ww = big ? 6 : 4.5; parts.push({ x: cx + Wd / 2 + ww / 2 - 0.3, z: hz + 1, w: ww, d: Dp - 2, h: wh }); }
  if (d.plan === 2) parts.push({ x: cx, z: hz - Dp / 2 - (big ? 2.5 : 2) + 0.3, w: Wd * 0.5, d: big ? 5 : 4, h: wh });
  if (d.plan === 3) { const ww = big ? 4.5 : 3.4; for (const sg of [-1, 1]) parts.push({ x: cx + sg * (Wd / 2 - ww / 2), z: hz + Dp / 2 + ww / 2 - 0.3, w: ww, d: ww, h: wh }); }
  return parts;
}
const layoutCache = new Map();
function layout(i, j) {
  const key = i + j * N;
  let L = layoutCache.get(key);
  if (L) return L;
  L = { gen: [], solids: [], trees: [], water: [], rails: [], ground: "curb" };
  layoutCache.set(key, L);
  if (!inMap(i, j)) return L;
  const c = W.at(i, j), D = DISTRICTS[c.d];
  const [cx, cz] = blockCenter(i, j);
  const inner = BLOCK - WALKW * 2;
  const solid = (x, z, w, d) => L.solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  const tree = (x, z) => L.trees.push([x, z]);
  const scatter = (n, r0, k0) => {
    for (let k = 0; k < n; k++) {
      const a = ihash(i, j, k0 + k) * Math.PI * 2, r = r0 + ihash(j, i, k0 + k) * (inner / 2 - r0 - 1);
      tree(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    }
  };
  const kind = c.kind;
  if (kind === "water") {
    L.ground = "none";
    const x0 = nodePos(i), x1 = nodePos(i + 1), z0 = nodePos(j), z1 = nodePos(j + 1), e = (PITCH - BLOCK) / 2;
    const xs = [[x0, x0 + e, !BRIDGE(i)], [x0 + e, x1 - e, true], [x1 - e, x1, !BRIDGE(i + 1)]];
    const zs = [[z0, z0 + e, !BRIDGE(j)], [z0 + e, z1 - e, true], [z1 - e, z1, !BRIDGE(j + 1)]];
    for (const a of xs) for (const b of zs) if (a[2] && b[2]) {
      const r = { x0: a[0], x1: a[1], z0: b[0], z1: b[1] };
      L.water.push(r); L.solids.push(r);
    }
    // перила мостов
    const zA = z0 + (BRIDGE(j) ? e : 0), zB = z1 - (BRIDGE(j + 1) ? e : 0);
    const xA = x0 + (BRIDGE(i) ? e : 0), xB = x1 - (BRIDGE(i + 1) ? e : 0);
    if (BRIDGE(i)) L.rails.push([x0 + e, (zA + zB) / 2, 0.3, zB - zA]);
    if (BRIDGE(i + 1)) L.rails.push([x1 - e, (zA + zB) / 2, 0.3, zB - zA]);
    if (BRIDGE(j)) L.rails.push([(xA + xB) / 2, z0 + e, xB - xA, 0.3]);
    if (BRIDGE(j + 1)) L.rails.push([(xA + xB) / 2, z1 - e, xB - xA, 0.3]);
    return L;
  }
  if (kind === "park") { parkLayout(L, c, cx, cz, solid, tree); return L; }
  if (kind === "forest" || (kind === "normal" && D.mansions)) {
    L.ground = "grass";
    scatter(22, 2, 0);
    for (const t of L.trees) t[2] = ihash(Math.round(t[0]), Math.round(t[1]), 4) < 0.6 ? 1 : 2;
    return L;
  }
  if (kind === "pond") { L.ground = "grass"; solid(cx, cz, 20, 20); scatter(12, 11.5, 0); return L; }
  if (kind === "kremlin") {
    L.ground = "grass";
    if (i === 50 && j === 50) solid(cx, cz, 22, 14); else solid(cx, cz, 10, 10);
    const e = BLOCK / 2 - 0.6;
    const out = (di, dj) => W.at(i + di, j + dj)?.kind !== "kremlin";
    if (out(0, -1)) solid(cx, cz - e, BLOCK, 1.2);
    if (out(0, 1)) solid(cx, cz + e, BLOCK, 1.2);
    if (out(-1, 0)) solid(cx - e, cz, 1.2, BLOCK);
    if (out(1, 0)) solid(cx + e, cz, 1.2, BLOCK);
    return L;
  }
  if (kind === "plaza") {
    L.ground = "plaza";
    if (j === 49) solid(cx + 9, cz, 10, 30);
    else if (j === 50) solid(cx - 10, cz, 8, 5);
    else solid(cx, cz, 12, 12);
    return L;
  }
  const sp = kind === "special" ? c.sp : null;
  if (sp?.kind === "taxi") { parkLayout(L, c, cx, cz, solid, tree, true); return L; }
  if (sp?.kind === "house") {
    L.ground = "grass";
    for (const pt of houseParts(sp, cx, cz)) solid(pt.x, pt.z, pt.w, pt.d);
    // деревья вдоль забора, не перед домом
    const e = BLOCK / 2 - 3;
    const n = sp.big ? 9 : 5;
    for (let k = 0; k < n; k++) {
      const a = ihash(i, j, 40 + k);
      const side = k % 3;
      if (side === 0) tree(cx - e + a * 2 * e, cz - e);
      else tree(cx + (side === 1 ? -e : e), cz - e + a * (e + 4));
    }
    for (const t of L.trees) t[2] = sp.design.seed % 4 === 0 ? 1 : sp.design.seed % 4 === 1 ? 3 : 0;
    return L;
  }
  if (D.mansions) {
    // особые места на Рублёвке: никаких панелек вокруг
    L.ground = "grass";
    scatter(10, 3, 0);
    if (sp && sp.kind !== "home") solid(cx - inner / 4, cz + inner / 4, 11, 11);
    return L;
  }
  const genOf = (t, x, z, w, d) => ({ x, z, w, d, h: t.h, col: shade(D.palette[t.col], t.sh), f: t.f, gf: t.gf, rf: t.rf, seed: ihash(i, j, 77 + x) * 97 });
  if (D.glass && !sp) {
    const t = c.bs[0], [w, d] = GLASS_FOOT[t.fp];
    L.gen.push(genOf(t, cx, cz, w, d));
    solid(cx, cz, w, d);
  } else {
    let k = 0;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      k++;
      if (sp && px === -1 && pz === 1) continue;
      const x = cx + px * inner / 4, z = cz + pz * inner / 4, t = c.bs?.[k];
      if (!t) continue;
      const w = PART + FOOT[t.fp][0], d = PART + FOOT[t.fp][1];
      L.gen.push(genOf(t, x, z, w, d));
      solid(x, z, w, d);
    }
    if (sp && sp.kind !== "home") solid(cx - inner / 4, cz + inner / 4, 11, 11);
  }
  // деревья по краю тротуара
  const e = BLOCK / 2 - 0.7;
  for (let t = -e + 4; t < e - 2; t += 7.5) {
    tree(cx + t, cz - e);
    if (!sp || t > -inner / 4 + 6) tree(cx + t, cz + e);
    tree(cx - e, cz + t); tree(cx + e, cz + t);
  }
  return L;
}

// сквер: дорожки, центр, второй объект и деревья из уникального набора (см. world.js)
function parkLayout(L, c, cx, cz, solid, tree, taxi) {
  L.ground = "grass";
  const pk = c.park, inner = BLOCK - WALKW * 2, e = inner / 2 - 1.5;
  const fz = taxi ? cz - 4 : cz;
  // центр: чем занят
  const CEN = [6.4, 6.4, 3, 6, 11, 7, 2.4, 8, 3];
  const cs = CEN[pk.ce];
  if (pk.ce === 7) solid(cx, fz - 2, cs, 4); else if (pk.ce !== 5) solid(cx, fz, cs, cs);
  // второй объект в своей четверти
  const q = taxi ? [[-1, -1], [1, -1]][pk.si % 2] : [[-1, -1], [1, -1], [-1, 1], [1, 1]][(pk.si + pk.p) % 4];
  L.side = { x: cx + q[0] * inner / 4 + q[0] * 0.5, z: cz + q[1] * inner / 4 + q[1] * 0.5 };
  if (pk.si === 6 || pk.si === 4) solid(L.side.x, L.side.z, pk.si === 6 ? 6 : 3, pk.si === 6 ? 4 : 3);
  // деревья
  const sp = [0, 3, 0, 2, 1][pk.tr]; // 0 круглые, 1 ели, 2 берёзы, 3 тополя
  const mix = (k) => (pk.tr === 4 ? [1, 2][k % 2] : pk.tr === 2 ? [0, 2, 3][k % 3] : sp);
  const ok = (x, z) => Math.hypot(x - cx, z - fz) > cs / 2 + 2.5 && Math.hypot(x - L.side.x, z - L.side.z) > 5 && Math.abs(x - cx) > 1.6 && Math.abs(z - cz) > 1.6;
  const put = (x, z, k) => { if (ok(x, z)) { tree(x, z); L.trees[L.trees.length - 1][2] = mix(k); } };
  let k = 0;
  if (pk.tr === 0) for (let t = -e + 2; t <= e - 2; t += 4.5) { put(cx + t, cz - 3, k++); put(cx + t, cz + 3, k++); put(cx - 3, cz + t, k++); put(cx + 3, cz + t, k++); }
  else if (pk.tr === 1) for (let a = 0; a < 16; a++) { const r = e - 1.5; put(cx + Math.cos(a / 16 * Math.PI * 2) * r, fz + Math.sin(a / 16 * Math.PI * 2) * r, k++); }
  else if (pk.tr === 2) for (let g = 0; g < 4; g++) { const gx = cx + (g % 2 ? 1 : -1) * e * 0.55, gz = cz + (g < 2 ? -1 : 1) * e * 0.55; for (let t = 0; t < 4; t++) put(gx + (ihash(c.i, c.j, g * 9 + t) - 0.5) * 6, gz + (ihash(c.j, c.i, g * 9 + t) - 0.5) * 6, k++); }
  else if (pk.tr === 3) for (let t = 0; t < 18; t++) put(cx + (ihash(c.i, c.j, t + 60) - 0.5) * 2 * e, cz + (ihash(c.j, c.i, t + 60) - 0.5) * 2 * e, k++);
  else for (let t = -e + 1; t <= e - 1; t += 3.4) { put(cx + t, cz - e + 0.5, k++); put(cx + t, cz + e - 0.5, k++); }
}

// можно ли проехать по дороге между двумя перекрёстками (через реку только по мостам)
function roadOK(a, b) {
  const [k, l] = a, [k2, l2] = b;
  if (k2 < 0 || l2 < 0 || k2 > N || l2 > N) return false;
  const wet = (i, j) => W.at(i, j)?.kind === "water";
  if (k === k2) { const j = Math.min(l, l2); return BRIDGE(k) || !(wet(k - 1, j) || wet(k, j)); }
  const i = Math.min(k, k2);
  return BRIDGE(l) || !(wet(i, l - 1) || wet(i, l));
}

export function createCity(kit, api) {
  const { THREE, renderer, makeHuman, pose, facadeMat, colorMat, M, boxUV, CELLS } = kit;
  const save = api.save;
  save.city = Object.assign({ cash: 0, goods: 0, home: 0, biz: {}, npc: {}, shops: {}, gang: {}, quest: 0, intro: false, lastSeen: Date.now() }, save.city || {});
  const C = save.city;
  C.goods = C.goods || 0;
  if (C.picks == null) C.picks = 3;
  C.houses = C.houses || {};
  C.garage = C.garage || [];
  C.shops = C.shops || {};
  C.gang = C.gang || {};
  C.watches = C.watches || 0;
  C.inv = C.inv || {};
  C.flags = C.flags || {};
  C.settings = Object.assign({ time: "auto", gfx: "high" }, C.settings || {});
  C.wardrobe = Object.assign({ owned: [], wear: {} }, C.wardrobe || {});
  C.paint = C.paint || {};
  C.stats = C.stats || {};
  C.news = C.news || [];
  C.bankLog = C.bankLog || [];
  // сюжет «Флешка» заменил старый: все начинают его с начала, деньги и имущество остаются
  let storyReset = false;
  if (!C.story2) { storyReset = C.intro && C.quest > 0; C.story2 = true; C.quest = 0; C.flags = {}; C.intro = false; }
  for (const g of GANGS) C.gang[g] = Object.assign({ anger: 0, paid: 0, beaten: 0 }, C.gang[g] || {});
  // старый частный сектор снесли: деньги за купленные там дома возвращаются в сейф
  let refund = 0;
  for (const id of Object.keys(C.houses)) {
    const m = /^p(\d+)$/.exec(id);
    if (m) { refund += 8000 + +m[1] * 4500; delete C.houses[id]; }
  }
  if (refund) { save.coins += refund; api.persist(); }

  // ───────── сцена ─────────
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 420);
  const art = createArt(THREE, renderer, scene);
  const MAT = art.MAT, sun = art.sun;

  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

  const GROUND = HALF * 2 + 300;
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND), MAT.asphalt);
  MAT.asphalt.map.repeat.set(GROUND / 7, GROUND / 7);
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  scene.add(asphalt);

  const labelTex = (text, bg, fg = "#fff") => {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.fillStyle = fg;
    g.font = '58px "Russo One", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 256, 68, 490);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const stripeTex = (a, b) => {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 4;
    const g = c.getContext("2d");
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? b : a; g.fillRect(k * 8, 0, 8, 4); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // общие геометрии и материалы для кусков мира
  const G1 = new THREE.BoxGeometry(1, 1, 1);
  // дома срезаются наискось, если стоят между камерой и игроком: иначе высотки закрывают обзор
  const cutAt = { value: new THREE.Vector3() };
  const facadeM = art.facadeMaterial(cutAt);
  const cutMats = new Map();
  const cutMat = (m) => { let c = cutMats.get(m); if (!c) { c = art.cutMaterial(m, cutAt); cutMats.set(m, c); } return c; };
  // треугольная призма для двускатных крыш: конёк вдоль z
  const prism = (() => {
    const v = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5,
      -0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0, 1, -0.5, -0.5, 0, -0.5,
      0.5, 0, 0.5, 0.5, 0, -0.5, 0, 1, -0.5, 0.5, 0, 0.5, 0, 1, -0.5, 0, 1, 0.5];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  })();
  const GEO = {
    sign: new THREE.BoxGeometry(9, 1.6, 0.3), awning: new THREE.BoxGeometry(9.6, 0.14, 2.2),
    dome: new THREE.SphereGeometry(1, 16, 12), half: new THREE.SphereGeometry(1, 16, 10, 0, Math.PI), cone: new THREE.ConeGeometry(1, 1, 10),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 18), cyl8: new THREE.CylinderGeometry(1, 1, 1, 8), roof: new THREE.ConeGeometry(1, 1, 4),
    mansard: new THREE.CylinderGeometry(0.66, 1, 1, 4), obelisk: new THREE.CylinderGeometry(0.35, 0.75, 1, 4), torus: new THREE.TorusGeometry(1, 0.08, 6, 16),
    prism, disc: new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), head: new THREE.SphereGeometry(1, 10, 8),
  };
  const ROOF_COLS = ["#7a3b2e", "#4a4f6b", "#2f4a3a", "#5b4636", "#3d5a6b"];

  const ringGeo = new THREE.RingGeometry(1.1, 1.5, 32);
  const ringMats = {};
  for (const k in RING) ringMats[k] = new THREE.MeshBasicMaterial({ color: RING[k], transparent: true, opacity: 0.85 });
  const markerOf = (id) => markers.find((m) => m.id === id);
  const homeMarker = markerOf("home");
  const markersByCell = new Map();
  for (const m of markers) markersByCell.set(m.i + m.j * N, m);

  // ───────── машины ─────────
  // кузов и кабина: коробка, у которой верх сдвинут (скосы стёкол, клин капота)
  const deformed = new Map();
  function shapedBox(tf, tb, ts, wedgeF = 0) {
    const k = [tf, tb, ts, wedgeF].join();
    let g = deformed.get(k);
    if (g) return g;
    g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0) {
        p.setX(i, x * (1 - ts));
        if (z < -0.4) p.setZ(i, z + tf);
        else if (z > 0.4) p.setZ(i, z - tb);
        if (wedgeF && z < 0.1) p.setY(i, y - wedgeF * (0.1 - z) / 0.6);
      }
    }
    g.computeVertexNormals();
    deformed.set(k, g);
    return g;
  }
  const carGeo = {
    tire: new THREE.CylinderGeometry(1, 1, 1, 16), rim: new THREE.CylinderGeometry(1, 1, 1, 10), box: G1,
    bar: new THREE.BoxGeometry(0.6, 0.18, 0.36),
  };
  const CM = {
    headlight: std({ color: "#fff6d8", emissive: "#fff0b0", emissiveIntensity: 1.2 }),
    chrome: std({ color: "#d9dde2", metalness: 1, roughness: 0.18 }),
    rim: std({ color: "#9aa0a8", metalness: 0.9, roughness: 0.3 }),
    black: std({ color: "#141518", roughness: 0.6 }),
    glass: std({ color: "#1b2430", metalness: 0.5, roughness: 0.08 }),
    plate: std({ color: "#f2efe6" }),
    taxi: std({ color: "#ffd23f", emissive: "#ffb000", emissiveIntensity: 0.6 }),
  };
  const lightMats = { red: std({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 1.2 }), blue: std({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 1.2 }) };
  const paint = (hex) => colorMat(hex, { roughness: 0.28, metalness: 0.55 });
  function buildCar(color, cop, shape, parent = scene, still = false) {
    const S = CAR_SPECS[cop ? "police" : shape] || CAR_SPECS.sedan;
    const g = new THREE.Group();
    const part = (geo, mat, x, y, z, sx, sy, sz, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = shadow; g.add(m); return m; };
    const L = S.L, Wd = S.Wd, H = S.H, gc = S.gc, wr = S.wr;
    const bodyM = cop ? M.copWhite : paint(color || S.color);
    const by = gc + H / 2 + 0.05;
    // кузов
    part(shapedBox(0, 0, 0.04, S.wedge || 0), bodyM, 0, by, 0, Wd, H, L);
    // кабина: стекло, сверху крыша цвета кузова или своего
    const [cl, ch, cz, tf, tb] = S.cab;
    const cabY = by + H / 2 + ch / 2 - 0.02;
    if (S.bed) {
      part(shapedBox(tf, tb, 0.1), CM.glass, 0, cabY, cz, Wd * 0.92, ch, cl);
      const bz = cz + cl / 2 + (L / 2 - cz - cl / 2) / 2;
      for (const s of [-1, 1]) part(G1, bodyM, s * (Wd / 2 - 0.06), by + H / 2 + 0.2, bz, 0.1, 0.4, L / 2 - cz - cl / 2 - 0.1);
      part(G1, bodyM, 0, by + H / 2 + 0.2, L / 2 - 0.06, Wd, 0.4, 0.1);
    } else part(shapedBox(tf, tb, 0.12), CM.glass, 0, cabY, cz, Wd * 0.9, ch, cl);
    const roofM = S.glassRoof ? CM.glass : S.roof ? paint(S.roof) : bodyM;
    part(shapedBox(0, 0, 0.12), roofM, 0, cabY + ch / 2 + 0.02, cz + (tf - tb) * cl / 2, Wd * 0.9 * (1 - 0.12) + 0.02, 0.06, cl * (1 - tf - tb) + 0.05);
    // колёса с дисками
    const wx = Wd / 2 - 0.08, wz = L / 2 - wr - 0.45;
    for (const sx of [-1, 1]) for (const sz of [-wz, wz]) {
      const t = part(carGeo.tire, M.tire, sx * wx, wr, sz, wr, 0.28, wr); t.rotation.z = Math.PI / 2;
      const r = part(carGeo.rim, S.chrome ? CM.chrome : CM.rim, sx * (wx + 0.13), wr, sz, wr * 0.62, 0.04, wr * 0.62, false); r.rotation.z = Math.PI / 2;
    }
    // перед и зад
    const fy = by + H * 0.15, fz = -L / 2 - 0.02;
    for (const sx of [-1, 1]) {
      part(G1, CM.headlight, sx * (Wd / 2 - 0.3), fy + (S.wedge ? -0.05 : 0), fz, 0.42, 0.13, 0.06, false);
      part(G1, M.tail, sx * (Wd / 2 - 0.3), fy, -fz, 0.42, 0.12, 0.06, false);
      part(G1, CM.black, sx * (Wd / 2 + 0.06), cabY - ch / 3, cz - cl / 2 + 0.2, 0.14, 0.1, 0.18, false); // зеркала
    }
    if (!S.noGrille) part(G1, S.chrome ? CM.chrome : CM.black, 0, fy, fz, S.bigGrille ? 0.7 : Wd * 0.42, S.bigGrille ? H * 0.75 : 0.16, 0.05, false);
    part(G1, CM.black, 0, gc + 0.12, fz - 0.05, Wd, 0.2, 0.12, false);
    part(G1, CM.black, 0, gc + 0.12, -fz + 0.05, Wd, 0.2, 0.12, false);
    part(G1, CM.plate, 0, gc + 0.3, -fz + 0.04, 0.5, 0.12, 0.02, false);
    if (S.spoiler === "wing") { part(G1, CM.black, 0, by + H / 2 + 0.38, L / 2 - 0.3, Wd * 0.9, 0.06, 0.38); for (const s of [-0.5, 0.5]) part(G1, CM.black, s * Wd * 0.7, by + H / 2 + 0.2, L / 2 - 0.3, 0.06, 0.36, 0.1, false); }
    else if (S.spoiler === "duck") part(G1, bodyM, 0, by + H / 2 + 0.08, L / 2 - 0.15, Wd * 0.8, 0.08, 0.3);
    else if (S.spoiler === "lip") part(G1, CM.black, 0, by + H / 2 + 0.03, L / 2 - 0.08, Wd * 0.7, 0.05, 0.14, false);
    if (S.rack) { for (const s of [-1, 1]) part(G1, CM.black, s * Wd * 0.36, cabY + ch / 2 + 0.12, cz, 0.06, 0.06, cl * 0.8, false); for (const t of [-1, 0, 1]) part(G1, CM.black, 0, cabY + ch / 2 + 0.14, cz + t * cl * 0.3, Wd * 0.75, 0.04, 0.06, false); }
    if (S.spare) { const sp = part(carGeo.tire, M.tire, 0, by + 0.1, L / 2 + 0.16, wr * 0.95, 0.24, wr * 0.95); sp.rotation.x = Math.PI / 2; }
    if (S.bull) part(G1, CM.black, 0, by - 0.05, fz - 0.2, Wd * 0.7, H * 0.8, 0.08, false);
    if (S.stripes) for (const s of [-0.18, 0.18]) part(G1, paint(S.roof || "#f4f1ea"), s, by + H / 2 + 0.005, -L / 4, 0.18, 0.012, L / 2 - 0.1, false);
    let lights = null;
    if (cop) {
      part(G1, M.copBlue, 0, by, 0, Wd + 0.02, 0.18, L - 0.4, false);
      const red = still ? lightMats.red : std({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 0 });
      const blue = still ? lightMats.blue : std({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 0 });
      part(carGeo.bar, red, -0.33, cabY + ch / 2 + 0.12, cz, 1, 1, 1, false);
      part(carGeo.bar, blue, 0.33, cabY + ch / 2 + 0.12, cz, 1, 1, 1, false);
      lights = [red, blue];
    }
    if (S.taxi) part(G1, CM.taxi, 0, cabY + ch / 2 + 0.16, cz, 0.7, 0.22, 0.3, false);
    parent.add(g);
    return { g, lights };
  }

  // ───────── куски мира ─────────
  const CH = 6, NCH = Math.ceil(N / CH);
  const chunks = new Map();
  function buildChunk(ci, cj) {
    const grp = new THREE.Group();
    const own = []; // текстуры, материалы и геометрии этого куска
    const boxes = new Map(); // материал → [x, y, z, sx, sy, sz]
    const addBox = (mat, x, y, z, sx, sy, sz) => { let l = boxes.get(mat); if (!l) boxes.set(mat, (l = [])); l.push([x, y, z, sx, sy, sz]); };
    // одинаковые объекты любой формы: геометрия + материал → список матриц
    const insts = new Map();
    const o3 = new THREE.Object3D();
    const inst = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => {
      const k = geo.uuid + mat.uuid;
      let e = insts.get(k);
      if (!e) insts.set(k, (e = { geo, mat, list: [] }));
      o3.position.set(x, y, z); o3.rotation.set(rx, ry, rz); o3.scale.set(sx, sy, sz); o3.updateMatrix();
      e.list.push(o3.matrix.clone());
    };
    const ibox = (mat, x, y, z, sx, sy, sz, ry = 0) => inst(G1, mat, x, y, z, sx, sy, sz, ry);
    const fac = []; // [x, y, z, w, h, d, цвет, стиль, первый этаж, зерно, высота основания]
    const facade = (x, z, w, d, h, col, st, gf = 0, sd = 0, y0 = 0) => fac.push([x, y0 + h / 2, z, w, h, d, col, st, gf, sd, y0]);
    const trees = [[], [], [], []];
    const lines = [];
    const lamps = [];
    const add = (o) => { grp.add(o); return o; };
    const mesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; return add(m); };
    const sign = (x, y, z, name, color) => {
      const tex = labelTex(name, color), mat = std({ map: tex, emissive: "#ffffff", emissiveIntensity: 0.12 });
      own.push(tex, mat);
      return mesh(GEO.sign, mat, x, y, z);
    };
    const awnings = new Map();
    function storefront(x, z, name, color, awning = true) {
      sign(x, 5.6, z + 5.7, name, color);
      if (awning) {
        let mat = awnings.get(color);
        if (!mat) { const tex = stripeTex(color, "#f4f1ea"); mat = std({ map: tex }); own.push(tex, mat); awnings.set(color, mat); }
        const a = mesh(GEO.awning, mat, x, 3.4, z + 6.5);
        a.rotation.x = 0.28;
      }
    }
    const dome = (x, y, z, r, mat) => { mesh(GEO.dome, mat, x, y, z, r, r * 1.15, r); mesh(GEO.cone, mat, x, y + r * 1.35, z, r * 0.35, r * 0.9, r * 0.35); };
    const lamp = (x, z, ry) => lamps.push([x, z, ry]);
    const bench = (x, z, ry) => { ibox(MAT.bench, x, 0.5, z, 1.9, 0.1, 0.5, ry); ibox(MAT.bench, x - Math.sin(ry) * 0.22, 0.78, z - Math.cos(ry) * 0.22, 1.9, 0.45, 0.08, ry); ibox(MAT.iron, x, 0.28, z, 1.7, 0.45, 0.4, ry); };
    const groundMat = (gr) => [MAT.grass, MAT.dryGrass, MAT.darkGrass, MAT.grass][gr || 0];

    // многоэтажка: фасад и крыша по её набору
    function tower(g) {
      facade(g.x, g.z, g.w, g.d, g.h, g.col, g.f, g.gf, g.seed);
      const top = g.h, rc = cutMat(MAT.granite), sd = g.seed;
      if (g.rf === 1) for (let k = 0; k < 3; k++) ibox(rc, g.x - g.w / 4 + (k * g.w) / 4, top + 0.6, g.z + ((sd * (k + 1)) % 3 - 1) * g.d / 5, 1.6, 1.2, 1.2);
      else if (g.rf === 2) { ibox(rc, g.x + g.w / 5, top + 1.3, g.z - g.d / 6, 3, 2.6, 3); inst(GEO.cyl8, cutMat(MAT.iron), g.x - g.w / 5, top + 1.6, g.z + g.d / 6, 1.1, 2.4, 1.1); }
      else if (g.rf === 3) { const th = 3 + Math.round(g.h * 0.18 / 3) * 3; facade(g.x, g.z, g.w * 0.62, g.d * 0.62, th, g.col, g.f, 0, sd + 3, top); }
      else if (g.rf === 4 && g.h <= 24 && g.f !== 4) inst(GEO.roof, cutMat(colorMat(ROOF_COLS[Math.floor(sd) % ROOF_COLS.length])), g.x, top + 1.6, g.z, g.w * 0.73, 3.2, g.d * 0.73, Math.PI / 4);
      else if (g.rf === 5 || g.rf === 4) {
        if (g.f === 2 || g.f === 4) { ibox(rc, g.x, top + 2, g.z, g.w * 0.3, 4, g.d * 0.3); inst(GEO.cone, cutMat(g.f === 2 ? MAT.gold : MAT.iron), g.x, top + 4 + g.h * 0.06, g.z, 0.9, g.h * 0.12 + 2, 0.9); }
        else { inst(GEO.cyl8, cutMat(MAT.iron), g.x + g.w / 4, top + 3, g.z, 0.08, 6, 0.08); inst(GEO.head, cutMat(MAT.red), g.x + g.w / 4, top + 6.1, g.z, 0.18, 0.18, 0.18); }
      }
    }

    // сквер: дорожки, центр, второй объект, лавочки и фонари (набор у каждого свой)
    function park(c, cx, cz, L, taxi) {
      const pk = c.park, inner = BLOCK - WALKW * 2, e = inner / 2;
      const fz = taxi ? cz - 4 : cz;
      addBox(groundMat(pk.gr), cx, 0.2, cz, inner, 0.06, inner);
      const py = 0.245, pw = 2.2;
      const path = (x, z, l, ry) => { ibox(MAT.path, x, py, z, pw, 0.03, l, ry); };
      if (pk.p === 0) { path(cx, cz, inner, 0); path(cx, cz, inner, Math.PI / 2); }
      else if (pk.p === 1) { path(cx, cz, inner * 1.38, Math.PI / 4); path(cx, cz, inner * 1.38, -Math.PI / 4); }
      else if (pk.p === 2) { for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; path(cx + Math.cos(a) * 9, fz + Math.sin(a) * 9, 3.1, -a); } path(cx, cz - e + 3, 6, 0); path(cx, cz + e - 3, 6, 0); path(cx - e + 3, cz, 6, Math.PI / 2); path(cx + e - 3, cz, 6, Math.PI / 2); }
      else if (pk.p === 3) { let px = cx - e, pz = cz - e * 0.6; for (let k = 0; k < 9; k++) { const nx = cx - e + ((k + 1) * inner) / 9, nz = cz + Math.sin((k + 1) * 0.9 + c.i) * e * 0.55; path((px + nx) / 2, (pz + nz) / 2, Math.hypot(nx - px, nz - pz) + 0.6, Math.atan2(nx - px, nz - pz)); px = nx; pz = nz; } }
      else if (pk.p === 4) { const r = e - 2; path(cx, cz - r, inner - 2, Math.PI / 2); path(cx, cz + r, inner - 2, Math.PI / 2); path(cx - r, cz, inner - 2, 0); path(cx + r, cz, inner - 2, 0); path(cx, cz + r + 1, 3, 0); path(cx, cz - r - 1, 3, 0); }
      else { for (const s of [-1, 1]) { path(cx + s * inner / 4, cz, inner, 0); path(cx, cz + s * inner / 4, inner, Math.PI / 2); } }
      if (pk.gr === 3) inst(GEO.cyl, MAT.paving, cx, 0.23, fz, 6.5, 0.04, 6.5);
      // центр
      switch (pk.ce) {
        case 0: inst(GEO.cyl, MAT.granite, cx, 0.35, fz, 3.2, 0.7, 3.2); inst(GEO.cyl, MAT.fountain, cx, 0.66, fz, 2.85, 0.1, 2.85); inst(GEO.cyl, MAT.granite, cx, 1.2, fz, 0.35, 1.8, 0.35); inst(GEO.cyl, MAT.granite, cx, 2.1, fz, 1.2, 0.2, 1.2); inst(GEO.cone, MAT.fountain, cx, 2.9, fz, 0.35, 1.4, 0.35); break;
        case 1: ibox(MAT.granite, cx, 0.3, fz, 6.4, 0.6, 6.4); ibox(MAT.fountain, cx, 0.62, fz, 5.6, 0.06, 5.6); for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [0, 0]]) inst(GEO.cone, MAT.fountain, cx + dx, 1.4, fz + dz, 0.22, dx || dz ? 1.6 : 2.6, 0.22); break;
        case 2: ibox(MAT.granite, cx, 1.2, fz, 2.2, 2.4, 2.2); inst(GEO.cyl8, MAT.bronze, cx, 3.4, fz, 0.35, 2, 0.35); inst(GEO.head, MAT.bronze, cx, 4.65, fz, 0.32, 0.36, 0.32); ibox(MAT.bronze, cx + 0.5, 4.2, fz, 0.18, 1.2, 0.18); break;
        case 3: inst(GEO.cyl, MAT.stone, cx, 0.3, fz, 3.2, 0.5, 3.2); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; inst(GEO.cyl8, MAT.white, cx + Math.cos(a) * 2.6, 2.2, fz + Math.sin(a) * 2.6, 0.2, 3.6, 0.2); } inst(GEO.cyl, MAT.white, cx, 4.1, fz, 3, 0.35, 3); inst(GEO.dome, MAT.spire, cx, 4.2, fz, 2.9, 1.5, 2.9); break;
        case 4: inst(GEO.cyl, MAT.granite, cx, 0.25, fz, 5.6, 0.4, 5.6); inst(GEO.cyl, MAT.water, cx, 0.46, fz, 5.2, 0.05, 5.2); ibox(MAT.bench, cx, 0.62, fz, 10.6, 0.15, 1.6); inst(GEO.head, MAT.yellow, cx + 2, 0.6, fz + 2, 0.18, 0.15, 0.25); inst(GEO.head, MAT.white, cx - 2.5, 0.6, fz - 1, 0.2, 0.16, 0.28); break;
        case 5: { const r = [3.4, 2.7, 2, 1.2]; r.forEach((rr, k) => inst(GEO.cyl, MAT.flower[(k + c.i) % 5], cx, 0.26 + k * 0.03, fz, rr, 0.08, rr)); ibox(MAT.iron, cx + 0.8, 0.42, fz, 1.6, 0.05, 0.12, 0.4); ibox(MAT.iron, cx, 0.43, fz - 0.6, 0.1, 0.05, 1.2); break; }
        case 6: ibox(MAT.granite, cx, 0.6, fz, 2.4, 1.2, 2.4); inst(GEO.obelisk, MAT.granite, cx, 5.6, fz, 1, 9, 1, Math.PI / 4); inst(GEO.cone, MAT.gold, cx, 10.6, fz, 0.3, 1, 0.3); break;
        case 7: inst(GEO.half, MAT.white, cx, 0.2, fz - 3.2, 3.6, 4, 3, Math.PI); ibox(MAT.bench, cx, 0.55, fz - 2, 7.5, 0.7, 4); for (let k = 0; k < 3; k++) bench(cx - 2 + k * 2, fz + 3.5, 0), bench(cx - 2 + k * 2, fz + 5, 0); break;
        case 8: trees[0].push([cx, fz, 0, 2.1]); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ibox(MAT.bench, cx + Math.cos(a) * 2.3, 0.5, fz + Math.sin(a) * 2.3, 1.7, 0.12, 0.5, -a + Math.PI / 2); } break;
      }
      // второй объект
      const sx = L.side.x, sz = L.side.z;
      switch (pk.si) {
        case 0: ibox(MAT.rubber, sx, 0.25, sz, 6.5, 0.04, 6.5); ibox(MAT.yellow, sx - 1.5, 1.1, sz, 0.9, 0.08, 3.4, 0); inst(G1, MAT.yellow, sx - 1.5, 1.05, sz, 0.9, 0.08, 3.4, 0, 0.55); ibox(MAT.red, sx - 1.5, 1.6, sz - 1.7, 1, 0.1, 1); for (const dx of [0.9, 2.9]) ibox(MAT.iron, sx + dx, 1.3, sz, 0.1, 2.6, 0.1); ibox(MAT.iron, sx + 1.9, 2.6, sz, 2.2, 0.1, 0.1); ibox(MAT.blue, sx + 1.5, 0.6, sz, 0.5, 0.06, 0.3); ibox(MAT.red, sx + 2.3, 0.6, sz, 0.5, 0.06, 0.3); ibox(MAT.fence, sx, 0.3, sz + 2.2, 2.4, 0.25, 2.4); ibox(MAT.path, sx, 0.4, sz + 2.2, 2, 0.06, 2); break;
        case 1: ibox(MAT.court, sx, 0.25, sz, 7.5, 0.04, 5); ibox(MAT.white, sx, 0.28, sz, 0.08, 0.01, 5); for (const s of [-1, 1]) { ibox(MAT.iron, sx + s * 3.5, 1.6, sz, 0.12, 3.2, 0.12); ibox(MAT.white, sx + s * 3.3, 3, sz, 0.08, 1, 1.4); inst(GEO.torus, MAT.red, sx + s * 3, 2.8, sz, 0.3, 0.3, 0.3, 0, Math.PI / 2); } break;
        case 2: for (const s of [-1, 1]) { ibox(MAT.iron, sx + s * 3, 0.6, sz, 0.06, 1.2, 6); ibox(MAT.iron, sx, 0.6, sz + s * 3, 6, 1.2, 0.06); } ibox(MAT.yellow, sx - 1, 0.4, sz, 0.08, 0.5, 1.4); ibox(MAT.blue, sx + 1, 0.3, sz + 1, 1.6, 0.6, 0.08); break;
        case 3: for (let k = 0; k < 4; k++) { ibox(MAT.stone, sx, 0.32, sz - 2.4 + k * 1.6, 5.4, 0.22, 1.1); ibox(MAT.flower[(k + c.j) % 5], sx, 0.46, sz - 2.4 + k * 1.6, 5, 0.12, 0.8); } break;
        case 4: ibox(colorMat(["#c8352e", "#2a9d9a", "#e39b4b", "#3f74ff"][c.i % 4]), sx, 1.3, sz - 1.5, 3, 2.6, 2.4); for (let k = 0; k < 3; k++) { const ux = sx - 2 + k * 2, uz = sz + 1.8; inst(GEO.cyl8, MAT.iron, ux, 1.2, uz, 0.04, 2.4, 0.04); inst(GEO.cone, MAT.flower[(k + c.i) % 5], ux, 2.5, uz, 1.1, 0.6, 1.1); inst(GEO.cyl, MAT.white, ux, 0.75, uz, 0.45, 0.06, 0.45); } break;
        case 5: for (let k = 0; k < 3; k++) { const tx = sx - 2.2 + k * 2.2; inst(GEO.cyl, MAT.granite, tx, 0.45, sz, 0.45, 0.9, 0.45); ibox(MAT.white, tx, 0.92, sz, 0.6, 0.02, 0.6); for (const d of [-0.8, 0.8]) inst(GEO.cyl8, MAT.granite, tx, 0.25, sz + d, 0.2, 0.5, 0.2); } break;
        case 6: for (const s of [-1, 1]) inst(GEO.prism, MAT.granite, sx + s * 1.6, 0.2, sz, 3, 1.6, 4, s * Math.PI / 2); ibox(MAT.iron, sx, 0.6, sz, 0.08, 0.08, 3.6); break;
        case 7: inst(GEO.cyl, MAT.stone, sx, 0.25, sz, 2.8, 0.3, 2.8); inst(GEO.cyl, MAT.water, sx, 0.42, sz, 2.5, 0.04, 2.5); inst(GEO.head, MAT.yellow, sx + 0.8, 0.52, sz, 0.15, 0.12, 0.2); inst(GEO.head, MAT.yellow, sx - 0.6, 0.52, sz + 0.7, 0.15, 0.12, 0.2); break;
        case 8: for (let k = 0; k < 3; k++) { const bx = sx - 2 + k * 2; ibox(MAT.iron, bx, 1.2 + k * 0.3, sz - 1, 0.08, 2.4 + k * 0.6, 0.08); ibox(MAT.iron, bx, 1.2 + k * 0.3, sz + 1, 0.08, 2.4 + k * 0.6, 0.08); ibox(MAT.iron, bx, 2.4 + k * 0.6, sz, 0.06, 0.06, 2); } break;
      }
      // лавочки и фонари вдоль дорожек
      const nb = 3 + (pk.p + pk.tr) % 3;
      for (let k = 0; k < nb; k++) { const a = (k / nb) * Math.PI * 2 + pk.si; const r = 6 + (k % 2) * 3; const bx = cx + Math.cos(a) * r, bz = fz + Math.sin(a) * r; if (Math.hypot(bx - sx, bz - sz) > 4.5) bench(bx, bz, -a + Math.PI / 2); }
      for (const [dx, dz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]].slice(0, 2 + (pk.gr % 3))) lamp(cx + dx * (e - 3), cz + dz * (e - 3), 0);
    }

    // частный дом: свой стиль, крыша, план, крыльцо, пристройка и забор
    const HOUSE_STYLE = [8, 5, 1, 3, 9, 2];
    function house(mk, cx, cz) {
      const r = mk.ref, d = r.design, big = r.big;
      const st = HOUSE_STYLE[d.style];
      const parts = houseParts(r, cx, cz);
      const roofM = colorMat(d.roofCol, { roughness: 0.7 });
      const modern = st === 3;
      for (const pt of parts) {
        facade(pt.x, pt.z, pt.w, pt.d, pt.h, d.wall, st, 0, d.seed * 1.7 + pt.x);
        const top = pt.h, rw = pt.w + 0.7, rd = pt.d + 0.7, rh = Math.min(rw, rd) * 0.38;
        if (modern) {
          ibox(MAT.white, pt.x, top + 0.15, pt.z, pt.w + 0.4, 0.3, pt.d + 0.4);
          if (pt.main && d.roof === 1) { for (const s of [-1, 1]) ibox(MAT.iron, pt.x + s * pt.w / 3, top + 1.4, pt.z, 0.1, 2.4, 0.1); ibox(MAT.wood || MAT.fence, pt.x, top + 2.6, pt.z, pt.w * 0.75, 0.12, pt.d * 0.6); }
          if (pt.main && d.roof === 2) for (let k = 0; k < 3; k++) inst(G1, MAT.glass, pt.x - pt.w / 4 + k * pt.w / 4, top + 0.6, pt.z, pt.w / 4.6, 0.08, pt.d * 0.6, 0, 0.35);
          if (pt.main && d.roof === 3) facade(pt.x - pt.w / 6, pt.z - pt.d / 8, pt.w * 0.5, pt.d * 0.55, 3.2, d.wall, 4, 0, d.seed, top);
          if (pt.main && d.roof === 4) inst(G1, roofM, pt.x, top + 0.8, pt.z, rw, 0.25, rd, 0, 0.18);
          continue;
        }
        const alongX = pt.w >= pt.d;
        if (d.roof === 0) inst(GEO.prism, roofM, pt.x, top, pt.z, alongX ? rd : rw, rh, alongX ? rw : rd, alongX ? Math.PI / 2 : 0);
        else if (d.roof === 1) inst(GEO.roof, roofM, pt.x, top + rh / 2, pt.z, rw * 0.72, rh, rd * 0.72, Math.PI / 4);
        else if (d.roof === 2) { ibox(roofM, pt.x, top + 0.2, pt.z, rw, 0.4, rd); ibox(MAT.white, pt.x, top + 0.55, pt.z, pt.w - 0.6, 0.3, pt.d - 0.6); }
        else if (d.roof === 3) { inst(GEO.mansard, roofM, pt.x, top + 1.2, pt.z, rw * 0.72, 2.4, rd * 0.72, Math.PI / 4); ibox(roofM, pt.x, top + 2.45, pt.z, rw * 0.66, 0.12, rd * 0.66); }
        else { inst(GEO.prism, roofM, pt.x, top, pt.z, alongX ? rd : rw, rh * 1.5, alongX ? rw : rd, alongX ? Math.PI / 2 : 0); if (pt.main) inst(GEO.prism, roofM, pt.x, top, pt.z + pt.d / 4, 3.4, rh * 1.2, pt.d / 2 + 0.5); }
      }
      const main = parts[0], fz = main.z + main.d / 2;
      // дверь и крыльцо
      ibox(MAT.door, main.x, 1.25, fz + 0.06, 1.5, 2.5, 0.12);
      ibox(MAT.stone, main.x, 0.3, fz + 0.9, 3.2, 0.25, 1.8);
      if (d.porch === 0) { for (const s of [-1, 1]) inst(GEO.cyl8, MAT.white, main.x + s * 1.7, 1.9, fz + 1.6, 0.2, 3.4, 0.2); ibox(MAT.white, main.x, 3.65, fz + 1.2, 4.2, 0.25, 2.2); inst(GEO.prism, roofM, main.x, 3.78, fz + 1.2, 4.4, 1.1, 2.4, Math.PI / 2); }
      else if (d.porch === 1) { for (const s of [-1, 1]) ibox(MAT.iron, main.x + s * 1.5, 1.4, fz + 1.7, 0.1, 2.8, 0.1); ibox(MAT.glass, main.x, 2.85, fz + 1, 3.6, 0.1, 2); }
      // дорожка от калитки
      ibox(MAT.paving, cx, 0.24, (fz + cz + BLOCK / 2 - 1) / 2 + 0.5, 2.6, 0.04, cz + BLOCK / 2 - 1 - fz);
      // пристройка
      const yz = cz + 9.5, side = d.plan === 1 ? -1 : 1, ex = cx + side * (big ? 9 : 7.5);
      if (d.extra === 0) { inst(G1, MAT.white, cx - side * 7, 0.25, yz, big ? 8 : 6, 0.3, big ? 4.4 : 3.4); ibox(MAT.pool, cx - side * 7, 0.42, yz, big ? 7.2 : 5.2, 0.06, big ? 3.6 : 2.6); bench(cx - side * 7, yz + 3, Math.PI); }
      else if (d.extra === 1) { facade(ex, main.z + 1, 5, 6, 3, d.wall, st === 9 ? 1 : st, 2, d.seed + 9); ibox(roofM, ex, 3.15, main.z + 1, 5.6, 0.3, 6.6); ibox(MAT.iron, ex, 1.2, main.z + 4.05, 3.6, 2.4, 0.1); ibox(MAT.paving, ex, 0.24, (main.z + 4 + cz + BLOCK / 2 - 1) / 2, 3.6, 0.04, cz + BLOCK / 2 - 1 - main.z - 4); }
      else if (d.extra === 2) { const tx = main.x + side * (main.w / 2), tz = fz - 0.5, th = main.h + 2.5; inst(GEO.cyl, colorMat(d.wall), tx, th / 2, tz, 1.6, th, 1.6); inst(GEO.cone, roofM, tx, th + 1.3, tz, 2, 2.6, 2); }
      else if (d.extra === 3) { if (d.floors > 1) { ibox(MAT.white, main.x, 3.3, fz + 1, main.w * 0.8, 0.22, 2); ibox(MAT.iron, main.x, 3.9, fz + 1.95, main.w * 0.8, 0.9, 0.05); } else { for (const s of [-1, 1]) for (const t of [-1, 1]) ibox(MAT.fence, cx - side * 7 + s * 2, 1.3, yz + t * 1.5, 0.15, 2.6, 0.15); ibox(MAT.fence, cx - side * 7, 2.65, yz, 4.6, 0.12, 3.6); bench(cx - side * 7, yz, 0); } }
      else { inst(GEO.cyl, MAT.granite, cx - side * 7, 0.35, yz, 1.8, 0.6, 1.8); inst(GEO.cyl, MAT.fountain, cx - side * 7, 0.62, yz, 1.5, 0.06, 1.5); inst(GEO.cone, MAT.fountain, cx - side * 7, 1.3, yz, 0.18, 1.4, 0.18); }
      // забор
      const yw = BLOCK - 2, e = yw / 2;
      const fh = [1.1, 1.9, big ? 2.8 : 2.2, 1.6][d.fence], fm = [MAT.fence, MAT.iron, MAT.stone, MAT.hedge][d.fence], th = [0.12, 0.06, 0.4, 0.8][d.fence];
      const wallSeg = (x, z, w, dd) => ibox(fm, x, fh / 2 + 0.2, z, w, fh, dd);
      wallSeg(cx, cz - e, yw, th); wallSeg(cx - e, cz, th, yw); wallSeg(cx + e, cz, th, yw);
      wallSeg(cx - e / 2 - 1.5, cz + e, e - 3, th); wallSeg(cx + e / 2 + 1.5, cz + e, e - 3, th);
      if (d.fence === 2 || d.fence === 1) for (const x of [cx - e, cx - 3, cx + 3, cx + e]) ibox(MAT.stone, x, fh / 2 + 0.35, cz + e, 0.6, fh + 0.3, 0.6);
      if (d.fence === 0) for (let x = -e; x <= e; x += 0.5) if (Math.abs(x) > 3) ibox(MAT.fence, cx + x, 0.75, cz + e, 0.1, 1.1, 0.04);
      lamp(cx - 3.6, cz + e + 0.6, 0); lamp(cx + 3.6, cz + e + 0.6, 0);
    }

    for (let i = ci * CH; i < Math.min(N, ci * CH + CH); i++) for (let j = cj * CH; j < Math.min(N, cj * CH + CH); j++) {
      const c = W.at(i, j), D = DISTRICTS[c.d], L = layout(i, j);
      const [cx, cz] = blockCenter(i, j);
      const inner = BLOCK - WALKW * 2;
      // разметка на западной и северной кромке клетки
      const wet = (a, b) => W.at(a, b)?.kind === "water";
      const x0 = nodePos(i), z0 = nodePos(j);
      if (!((wet(i, j) || wet(i - 1, j)) && !BRIDGE(i))) for (let t = z0 + 13; t < z0 + PITCH - 10; t += 6) lines.push([x0, t, 0]);
      if (!((wet(i, j) || wet(i, j - 1)) && !BRIDGE(j))) for (let t = x0 + 13; t < x0 + PITCH - 10; t += 6) lines.push([t, z0, 1]);
      if (!(wet(i, j) || wet(i - 1, j) || wet(i, j - 1) || wet(i - 1, j - 1))) {
        for (let s = -4.5; s <= 4.5; s += 1.5) {
          addBox(MAT.zebra, x0 + s, 0.012, z0 + 7.6, 0.75, 0.02, 2.4);
          addBox(MAT.zebra, x0 + 7.6, 0.012, z0 + s, 2.4, 0.02, 0.75);
        }
      }
      for (const r of L.water) addBox(MAT.water, (r.x0 + r.x1) / 2, 0.04, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.08, r.z1 - r.z0);
      for (const r of L.rails) addBox(MAT.rail, r[0], 0.45, r[1], r[2], 0.9, r[3]);
      if (L.ground !== "none") {
        addBox(MAT.walk, cx, 0.09, cz, BLOCK, 0.18, BLOCK);
        if (L.ground === "grass" && c.kind !== "park" && c.sp?.kind !== "taxi") addBox(c.kind === "forest" ? MAT.forest : MAT.grass, cx, 0.2, cz, inner, 0.06, inner);
        if (L.ground === "plaza") addBox(MAT.plaza, cx, 0.2, cz, BLOCK - 1, 0.06, BLOCK - 1);
        // фонари вдоль проезжей части (в лесу и у особняков их нет)
        if (!D.mansions && c.kind !== "kremlin") {
          const e = BLOCK / 2 - 0.35;
          for (const t of [-9, 9]) { lamp(cx + t, cz - e, Math.PI); lamp(cx - t, cz + e, 0); lamp(cx - e, cz - t, -Math.PI / 2); lamp(cx + e, cz + t, Math.PI / 2); }
        }
      }
      for (const g of L.gen) tower(g);
      for (const t of L.trees) {
        const sp = t[2] != null ? t[2] : ihash(Math.round(t[0]), Math.round(t[1]), 21) < 0.3 ? 3 : 0;
        trees[sp].push([t[0], t[1], sp, t[3] || 0]);
      }

      if (c.kind === "park") park(c, cx, cz, L);
      else if (c.kind === "pond") {
        inst(GEO.cyl, MAT.granite, cx, 0.3, cz, 10.6, 0.5, 10.6);
        inst(GEO.cyl, MAT.water, cx, 0.56, cz, 10, 0.06, 10);
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; bench(cx + Math.cos(a) * 12.4, cz + Math.sin(a) * 12.4, -a - Math.PI / 2); }
      } else if (c.kind === "kremlin") {
        if (i === 50 && j === 50) {
          facade(cx, cz, 22, 14, 14, "#f1ece2", 5, 0, 3);
          mesh(G1, cutMat(MAT.spire), cx, 14.6, cz, 22.4, 1.2, 14.4);
          dome(cx, 16.5, cz, 2.2, cutMat(MAT.spire));
        } else {
          facade(cx, cz, 10, 10, 9, "#f1ece2", 5, 0, i + j);
          dome(cx, 11, cz, 2.4, cutMat(MAT.gold));
          for (const [dx, dz] of [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]]) { mesh(GEO.cyl, MAT.white, cx + dx, 10, cz + dz, 0.9, 2, 0.9); dome(cx + dx, 11.6, cz + dz, 1.1, cutMat(MAT.gold)); }
        }
        const e = BLOCK / 2 - 0.6;
        const out = (di, dj) => W.at(i + di, j + dj)?.kind !== "kremlin";
        const tw = (x, z) => { ibox(MAT.wall, x, 5, z, 3, 10, 3); inst(GEO.roof, MAT.spire, x, 12, z, 2.2, 4, 2.2, Math.PI / 4); inst(GEO.cone, MAT.red, x, 14.6, z, 0.3, 1.2, 0.3); };
        const crenel = (x, z, len, alongX) => { for (let t = -len / 2 + 0.6; t < len / 2; t += 1.4) ibox(MAT.wall, alongX ? x + t : x, 6.5, alongX ? z : z + t, alongX ? 0.7 : 1.2, 1, alongX ? 1.2 : 0.7); };
        if (out(0, -1)) { ibox(MAT.wall, cx, 3, cz - e, BLOCK, 6, 1.2); crenel(cx, cz - e, BLOCK, true); tw(cx - e, cz - e); tw(cx + e, cz - e); }
        if (out(0, 1)) { ibox(MAT.wall, cx, 3, cz + e, BLOCK, 6, 1.2); crenel(cx, cz + e, BLOCK, true); tw(cx - e, cz + e); tw(cx + e, cz + e); }
        if (out(-1, 0)) { ibox(MAT.wall, cx - e, 3, cz, 1.2, 6, BLOCK); crenel(cx - e, cz, BLOCK, false); tw(cx - e, cz - e); tw(cx - e, cz + e); }
        if (out(1, 0)) { ibox(MAT.wall, cx + e, 3, cz, 1.2, 6, BLOCK); crenel(cx + e, cz, BLOCK, false); tw(cx + e, cz - e); tw(cx + e, cz + e); }
      } else if (c.kind === "plaza") {
        if (j === 49) { facade(cx + 9, cz, 10, 30, 12, "#e8dcc6", 5, 1, 11); sign(cx + 3.9, 5.6, cz, "ГУМ", "#8a2d2d").rotation.y = -Math.PI / 2; }
        else if (j === 50) { ibox(colorMat("#6b2a2a"), cx - 10, 2, cz, 8, 4, 5); ibox(MAT.granite, cx - 10, 4.3, cz, 6, 0.6, 3); }
        else {
          // храм с разноцветными куполами
          mesh(GEO.cyl, MAT.white, cx, 6, cz, 3, 12, 3);
          mesh(GEO.cone, cutMat(MAT.spire), cx, 14, cz, 3, 5, 3);
          const cols = ["#c8352e", "#2f8f4a", "#3f74ff", "#e8b93a", "#e07a5f", "#5bc0be", "#8a2d9e", "#f2cc8f"];
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2, x = cx + Math.cos(a) * 4.6, z = cz + Math.sin(a) * 4.6;
            mesh(GEO.cyl, MAT.white, x, 3.5, z, 1.4, 7, 1.4);
            dome(x, 8, z, 1.6, cutMat(colorMat(cols[k])));
          }
        }
      } else if (c.kind === "special") {
        const m = markersByCell.get(i + j * N);
        if (m) specialMesh(m, D, cx, cz, c, L);
      }
    }

    function specialMesh(mk, D, cx, cz, c, L) {
      const ring = new THREE.Mesh(ringGeo, ringMats[ringKind(mk)]);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(mk.x, 0.24, mk.z);
      add(ring);
      mk.ring = ring;
      const r = mk.ref;
      const st = FACADES[D.id][0];
      const wallCol = shade(D.palette[(mk.i * 3 + mk.j) % D.palette.length], (mk.i + mk.j) % 4);
      const building = (h, col = wallCol, s = st, gf = 1) => facade(mk.bx, mk.bz, 11, 11, h, col, s, gf, mk.i * 1.3 + mk.j);
      switch (mk.kind) {
        case "home": break;
        case "biz": case "shop":
          building(6 + ((mk.i + mk.j) % 3) * 3);
          storefront(mk.bx, mk.bz, r.name, r.color);
          break;
        case "station":
          building(9, "#dfe4ee", 3, 2);
          storefront(mk.bx, mk.bz, "Полиция", "#2f5fd0", false);
          for (const dx of [-2.6, 2.6]) { const car = buildCar(null, true, null, grp, true); car.g.position.set(mk.bx + dx, 0, mk.bz + 9.6); }
          break;
        case "chop":
          building(6, "#6a6a70", 6, 2);
          storefront(mk.bx, mk.bz, "Разборка", "#c4572a");
          ibox(M.darkMetal, mk.bx, 1.8, mk.bz + 5.6, 6, 3.6, 0.15);
          break;
        case "depot":
          building(6, "#e9e4d8", 6, 2);
          storefront(mk.bx, mk.bz, "Доставка", "#2a9d9a");
          for (const [dx, dy] of [[3.6, 0.5], [4.6, 0.5], [4.1, 1.5]]) ibox(M.wood, mk.bx + dx, dy, mk.bz + 6.6, 0.95, 0.95, 0.95);
          break;
        case "metro": {
          building(5, "#d9d3c4", 2, 2);
          storefront(mk.bx, mk.bz, r.name.replace(/^(Метро|Станция) /, ""), "#c8352e", false);
          const tex = labelTex("М", "#c8352e"), mat = std({ map: tex, emissive: "#ff3a2a", emissiveIntensity: 0.35 });
          own.push(tex, mat);
          mesh(G1, M.darkMetal, mk.bx + 4.5, 3, mk.bz + 6.5, 0.25, 6, 0.25);
          mesh(G1, mat, mk.bx + 4.5, 6.6, mk.bz + 6.5, 2.2, 2.2, 0.3);
          break;
        }
        case "taxi": {
          park(c, cx, cz, L, true);
          const t = buildCar("#ffd23f", false, "taxi", grp);
          t.g.position.set(mk.x - 4, 0, mk.z + 3.2); t.g.rotation.y = Math.PI / 2;
          sign(mk.x, 3.4, mk.z - 1.6, "Такси", "#c99a00").scale.set(0.6, 0.8, 1);
          break;
        }
        case "watches":
          building(4.5, "#f2cc8f", 5);
          storefront(mk.bx, mk.bz, "Часы и сувениры", "#c9a227");
          break;
        case "valet":
          building(8, "#f4d6c6", 5);
          storefront(mk.bx, mk.bz, "Парковщик", "#c44569");
          buildCar("#f2c230", false, "lambo", grp).g.position.set(mk.bx + 6, 0, mk.bz + 9.4);
          break;
        case "promo":
          building(9, "#3b3355", 6);
          storefront(mk.bx, mk.bz, "Клуб «Движ»", "#8a2d9e");
          break;
        case "guard":
          ibox(MAT.booth, mk.bx, 1.8, mk.bz, 6, 3.6, 6);
          storefront(mk.bx, mk.bz - 2.6, "Охрана", "#2a2d34", false);
          break;
        case "house": house(mk, cx, cz); break;
      }
    }

    // одинаковое — одним мешем
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    const im = (geo, mat, n, shadow = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.receiveShadow = true; m.castShadow = shadow; return m; };
    for (const [mat, list] of boxes) {
      const m = im(G1, mat, list.length);
      list.forEach((b, k) => { o.position.set(b[0], b[1], b[2]); o.rotation.set(0, 0, 0); o.scale.set(b[3], b[4], b[5]); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
      m.computeBoundingSphere();
      add(m);
    }
    for (const { geo, mat, list } of insts.values()) {
      const m = im(geo, mat, list.length, true);
      list.forEach((mx, k) => m.setMatrixAt(k, mx));
      m.computeBoundingSphere();
      add(m);
    }
    if (fac.length) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const attr = new Float32Array(fac.length * 4);
      const m = new THREE.InstancedMesh(geo, facadeM, fac.length);
      fac.forEach((f, k) => {
        o.position.set(f[0], f[1], f[2]); o.rotation.set(0, 0, 0); o.scale.set(f[3], f[4], f[5]); o.updateMatrix();
        m.setMatrixAt(k, o.matrix); m.setColorAt(k, col.set(f[6]));
        attr.set([f[7], f[8], f[9] % 97, f[10]], k * 4);
      });
      geo.setAttribute("aFac", new THREE.InstancedBufferAttribute(attr, 4));
      m.castShadow = true; m.receiveShadow = true;
      m.computeBoundingSphere();
      own.push(geo);
      add(m);
    }
    if (lines.length) {
      const m = im(G1, MAT.line, lines.length);
      lines.forEach((l, k) => { o.position.set(l[0], 0.01, l[1]); o.rotation.set(0, 0, 0); o.scale.set(l[2] ? 2.6 : 0.18, 0.02, l[2] ? 0.18 : 2.6); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
      m.computeBoundingSphere();
      add(m);
    }
    trees.forEach((list, sp) => {
      if (!list.length) return;
      const T = art.TREES[sp];
      const tr = im(T.trunk, T.tm, list.length, true), cr = im(T.crown, MAT.crown, list.length, true);
      list.forEach((t, k) => {
        const s = (t[3] || 0.8 + ihash(Math.round(t[0] * 7), Math.round(t[1] * 7), 3) * 0.5);
        o.position.set(t[0], 0.2, t[1]); o.rotation.set(0, s * 9, 0); o.scale.set(s, s, s); o.updateMatrix();
        tr.setMatrixAt(k, o.matrix); cr.setMatrixAt(k, o.matrix);
        cr.setColorAt(k, col.set(T.greens[Math.floor(ihash(Math.round(t[1] * 5), Math.round(t[0] * 5), 9) * T.greens.length)]));
      });
      tr.computeBoundingSphere(); cr.computeBoundingSphere();
      add(tr); add(cr);
    });
    if (lamps.length) {
      const n = lamps.length;
      const pole = im(G1, MAT.pole, n, true), arm = im(G1, MAT.pole, n), head = im(G1, MAT.lamp, n), pool = new THREE.InstancedMesh(GEO.disc, MAT.pool2, n);
      lamps.forEach(([x, z, ry], k) => {
        const dx = -Math.sin(ry), dz = -Math.cos(ry);
        o.rotation.set(0, ry, 0);
        o.position.set(x, 2.7, z); o.scale.set(0.07, 5.2, 0.07); o.updateMatrix(); pole.setMatrixAt(k, o.matrix);
        o.position.set(x + dx * 0.55, 5.25, z + dz * 0.55); o.scale.set(0.08, 0.08, 1.1); o.updateMatrix(); arm.setMatrixAt(k, o.matrix);
        o.position.set(x + dx * 1.05, 5.12, z + dz * 1.05); o.scale.set(0.34, 0.14, 0.6); o.updateMatrix(); head.setMatrixAt(k, o.matrix);
        o.position.set(x + dx * 1.05, 0.26, z + dz * 1.05); o.scale.set(3.6, 1, 3.6); o.updateMatrix(); pool.setMatrixAt(k, o.matrix);
      });
      for (const m of [pole, arm, head, pool]) { m.computeBoundingSphere(); add(m); }
    }
    scene.add(grp);
    return { grp, own };
  }
  function dropChunk(key) {
    const ch = chunks.get(key);
    chunks.delete(key);
    scene.remove(ch.grp);
    ch.grp.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    for (const d of ch.own) d.dispose();
    for (const m of markers) if (m.ring && m.ring.parent === ch.grp) m.ring = null;
  }
  // грузим куски вокруг игрока, по одному за кадр (или все сразу после телепорта)
  function updateChunks(all) {
    const [pi, pj] = cellAt(P.x, P.z);
    const ci = Math.floor(pi / CH), cj = Math.floor(pj / CH);
    let budget = all ? 99 : 1;
    // сначала ближние
    const want = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const x = ci + a, y = cj + b;
      if (x < 0 || y < 0 || x >= NCH || y >= NCH) continue;
      want.push([Math.abs(a) + Math.abs(b), x, y]);
    }
    want.sort((p, q) => p[0] - q[0]);
    for (const [, x, y] of want) {
      const key = x + y * NCH;
      if (chunks.has(key) || budget <= 0) continue;
      chunks.set(key, buildChunk(x, y));
      budget--;
    }
    for (const key of [...chunks.keys()]) {
      const x = key % NCH, y = Math.floor(key / NCH);
      if (Math.abs(x - ci) > 2 || Math.abs(y - cj) > 2) dropChunk(key);
    }
  }

  // ───────── дом ─────────
  let homeMesh = null, homeLabel = null;
  const extraSolids = [];
  const floatLabel = (text, color) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(text, color), depthWrite: false }));
    s.scale.set(7, 1.75, 1);
    return s;
  };
  function rebuildHome() {
    const mk = homeMarker;
    if (homeMesh) { scene.remove(homeMesh); extraSolids.splice(extraSolids.indexOf(homeMesh.userData.solid), 1); }
    const L = HOME_LEVELS[C.home];
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(L.w, L.h, L.w);
    boxUV(geo, L.w, L.h, L.w, 3 * CELLS);
    const body = new THREE.Mesh(geo, facadeMat(L.color));
    body.position.y = L.h / 2;
    body.castShadow = true;
    g.add(body);
    if (C.home >= 3) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(L.w * 0.78, 4, 4), std({ color: "#b0413a" }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = L.h + 2;
      roof.castShadow = true;
      g.add(roof);
    }
    g.position.set(mk.bx, 0, mk.bz);
    scene.add(g);
    const solid = { x0: mk.bx - L.w / 2, x1: mk.bx + L.w / 2, z0: mk.bz - L.w / 2, z1: mk.bz + L.w / 2 };
    extraSolids.push(solid);
    g.userData.solid = solid;
    homeMesh = g;
    if (homeLabel) scene.remove(homeLabel);
    homeLabel = floatLabel("Дом: " + L.name, "#2f7d4d");
    homeLabel.position.set(mk.bx, L.h + (C.home >= 3 ? 5.5 : 2), mk.bz);
    scene.add(homeLabel);
  }

  function ringKind(m) {
    let k = m.kind;
    if (k === "biz") {
      const b = m.ref;
      k = C.biz[b.id] ? "mine" : b.owner && !C.npc[b.id + ":taken"] ? "npc" : "sale";
    } else if (k === "shop") k = shopClosed(m.ref) ? "closed" : "shop";
    else if (k === "house") k = C.houses[m.id] ? "mine" : houseClosed(m.ref) ? "closed" : "house";
    else if (k === "watches" || k === "valet" || k === "promo" || k === "guard") k = "work";
    return k;
  }
  function refreshMarkers() {
    for (const m of markers) {
      const k = ringKind(m);
      m.color = RING[k];
      if (m.ring) m.ring.material = ringMats[k];
    }
  }

  // ───────── игрок ─────────
  const P = { x: homeMarker.x + 3, z: homeMarker.z + 2, dir: 0, phase: 0, moving: false, car: null };
  let hero = makeHuman({ ...outfit(), skin: "#3a2a20", bag: true });
  scene.add(hero.root);
  function refreshHero() {
    scene.remove(hero.root);
    hero = shift?.kind === "cop"
      ? (shift.guard ? makeHuman({ top: "#1b1b1f", pants: "#1b1b1f", skin: "#3a2a20", cop: true }) : makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#3a2a20", cop: true }))
      : makeHuman({ ...outfit(), skin: "#3a2a20", bag: true });
    hero.root.visible = !P.car;
    scene.add(hero.root);
  }

  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  // случайный квартал на расстоянии от r0 до r1 кварталов от игрока, по которому можно ходить
  function nearCell(r0, r1, around = P) {
    const [pi, pj] = cellAt(around.x, around.z);
    for (let t = 0; t < 40; t++) {
      const i = pi + randInt(-r1, r1), j = pj + randInt(-r1, r1);
      if (Math.max(Math.abs(i - pi), Math.abs(j - pj)) < r0 || !inMap(i, j)) continue;
      const k = W.at(i, j).kind;
      if (k === "water" || k === "kremlin") continue;
      return [i, j];
    }
    return [homeMarker.i, homeMarker.j];
  }

  // припаркованные тачки вдоль бордюров
  // машины у обочин: разные модели, чёрные и дорогие ценятся на разборке больше
  const CAR_LOOKS = [
    { color: "#c8352e", value: 900, shape: "solaris" }, { color: "#2a6fd6", value: 600, shape: "diga" }, { color: "#f2c230", value: 450, shape: "kopeyka" },
    { color: "#e7e3da", value: 500, shape: "niva" }, { color: "#1f1f24", value: 1300, shape: "camry" }, { color: "#3fae6a", value: 700, shape: "mini" },
    { color: "#ff7a2f", value: 1100, shape: "sedan" }, { color: "#8a8f9a", value: 1600, shape: "bmw" }, { color: "#b0413a", value: 1200, shape: "pickup" },
    { color: "#f4f4f4", value: 1800, shape: "tesla" },
  ];
  const cars = [];
  function placeCar(c) {
    for (let t = 0; t < 30; t++) {
      const [i, j] = nearCell(1, 3);
      if (W.at(i, j).kind === "water") continue;
      const [cx, cz] = blockCenter(i, j);
      const x = cx + (Math.random() < 0.5 ? -8 : 8), z = cz + (Math.random() < 0.5 ? -1 : 1) * (BLOCK / 2 + 1.7);
      if (Math.hypot(x - P.x, z - P.z) < 30) continue;
      if (cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 5)) continue;
      const D = DISTRICTS[W.at(i, j).d];
      c.x = x; c.z = z; c.dir = Math.PI / 2; c.open = false;
      c.value = Math.round(c.base * Math.max(0.8, D.wealth));
      c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.dir; c.g.visible = true;
      return;
    }
  }

  // полицейские машины ездят по сетке дорог
  const pcars = [];
  function nearNode(r0, r1) {
    const [i, j] = nearCell(r0, r1);
    return [i, j];
  }
  function spawnPcar() {
    const { g, lights } = buildCar(null, true);
    const pc = { g, lights, car: true, cop: true, state: "patrol", cool: 0, dir: 0 };
    resetPcar(pc);
    pcars.push(pc);
    return pc;
  }
  function resetPcar(pc) {
    const [k, l] = nearNode(2, 4);
    pc.a = [k, l]; pc.b = [k, l]; pc.t = 1; pc.x = nodePos(k); pc.z = nodePos(l); pc.state = "patrol";
  }

  // ───────── прохожие, копы и банды ─────────
  const perim = (i, j) => {
    const [cx, cz] = blockCenter(i, j);
    const e = BLOCK / 2 - 1.3;
    return [[cx - e, cz - e], [cx + e, cz - e], [cx + e, cz + e], [cx - e, cz + e]];
  };
  const LOOKS = [
    { top: "#d0567e", pants: "#2a2d3a", bag: "#f2b43a" },
    { top: "#3f8ad0", pants: "#3a3a3a", bag: "#b0413a" },
    { top: "#f2cc8f", pants: "#4a3a2a", bag: "#222326" },
    { top: "#6bb04a", pants: "#25272c", bag: "#e8e1cd" },
    { top: "#f4a259", pants: "#33363c", bag: "#7a35b0" },
    { top: "#5bc0be", pants: "#2b2e36", bag: "#e07a5f" },
    { top: "#f7d794", pants: "#3d4a6b", bag: "#2a6fd6" },
  ];
  const BLOGGER = [{ top: "#f4f1ea", pants: "#e8a0bf" }, { top: "#e8a0bf", pants: "#f4f1ea" }, { top: "#1b1b1f", pants: "#d9d3c4" }, { top: "#f7d794", pants: "#2b2e36" }];
  const RICH = [{ top: "#1b1b1f", pants: "#1b1b1f", bag: "#c9a227" }, { top: "#e9e4d8", pants: "#3d4a6b", bag: "#8a6430" }];
  const handbagGeo = new THREE.BoxGeometry(0.34, 0.28, 0.14);
  const phoneGeo = new THREE.BoxGeometry(0.09, 0.17, 0.02);
  const camGeo = new THREE.BoxGeometry(0.22, 0.15, 0.12);
  const npcs = [];
  function dress(n, D) {
    if (n.rig) scene.remove(n.rig.root);
    const G = OWNERS[n.type];
    let rig, bag = null, role = null;
    if (n.type === "cop") rig = makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#2a2018", cop: true });
    else if (n.type === "goon") rig = makeHuman({ top: "#16171b", pants: "#16171b", skin: "#3a2a20" });
    else if (n.type === "thief") rig = makeHuman({ top: "#ff7a1a", pants: "#2a2d3a", skin: "#3a2a20" });
    else if (G) rig = makeHuman({ top: G.top, pants: G.pants, skin: "#3a2a20" });
    else {
      role = D.bloggers && Math.random() < 0.5 ? "blogger" : D.tourists && Math.random() < 0.45 ? "tourist" : null;
      const look = role === "blogger" ? BLOGGER[randInt(0, BLOGGER.length - 1)] : D.wealth >= 2.2 && Math.random() < 0.5 ? RICH[randInt(0, 1)] : LOOKS[randInt(0, LOOKS.length - 1)];
      rig = makeHuman({ top: look.top, pants: look.pants, skin: "#3a2a20" });
      bag = new THREE.Mesh(handbagGeo, colorMat(look.bag || "#c44569"));
      bag.position.set(0.36, 0.25, 0.05);
      rig.torso.add(bag);
      if (role === "blogger") {
        const ph = new THREE.Mesh(phoneGeo, colorMat("#17181b"));
        ph.position.set(0, -0.62, -0.08);
        rig.arms[0].add(ph);
      } else if (role === "tourist") {
        const cam = new THREE.Mesh(camGeo, colorMat("#17181b"));
        cam.position.set(0, 0.25, -0.2);
        rig.torso.add(cam);
      }
    }
    scene.add(rig.root);
    n.rig = rig; n.bag = bag; n.role = role;
    n.hasBag = n.type === "walk"; n.flyer = false; n.done = false; n.t = 0;
  }
  function placeNpc(n, cell, path) {
    const [i, j] = cell;
    n.pts = path || perim(i, j);
    n.k = randInt(0, 3); n.x = n.pts[n.k][0]; n.z = n.pts[n.k][1];
    n.state = "walk"; n.cool = 0;
    return DISTRICTS[W.at(i, j).d];
  }
  function spawnNpc(type, cell, path) {
    const n = { type, cop: type === "cop", thief: type === "thief", goon: type === "goon", gang: OWNERS[type]?.gang ? type : null, cw: Math.random() < 0.5 ? 1 : -1, dir: 0, phase: Math.random() * 6,
      speed: type === "cop" ? 1.6 : OWNERS[type] ? 1.3 : 1.1 + Math.random() * 0.5, state: "walk", t: 0, cool: 0 };
    const D = placeNpc(n, cell || nearCell(0, 2), path);
    dress(n, D);
    npcs.push(n);
    return n;
  }
  // ушёл далеко от игрока — появляется снова где-то рядом
  function respawnNpc(n) {
    const D = placeNpc(n, n.cop ? nearCell(districtAt(P.x, P.z).cops >= 1.5 ? 1 : 2, 3) : nearCell(1, 3));
    if (!n.cop) dress(n, D);
  }

  for (let k = 0; k < 14; k++) {
    const look = CAR_LOOKS[k % CAR_LOOKS.length];
    const { g } = buildCar(look.color, false, look.shape);
    const c = { g, base: look.value, value: look.value, color: look.color, x: 1e5, z: 1e5 };
    cars.push(c);
    placeCar(c);
  }
  for (let k = 0; k < 5; k++) spawnPcar();
  for (let i = 0; i < 24; i++) spawnNpc("walk");
  for (let i = 0; i < 8; i++) spawnNpc("cop");
  for (const g of GANGS) for (let i = 0; i < 5; i++) spawnNpc(g, OWNERS[g].turf[i % OWNERS[g].turf.length]);

  // ───────── состояние ─────────
  let heat = 0;
  let paused = false;
  let action = null; // { label, fn }
  let job = null;    // доставка: { to, pay, gray, left }
  let shift = null;  // работа: мент, почтальон или таксист
  let ms = null;     // текущее задание сюжета: таймер, враги, машина
  let raidT = 200 + Math.random() * 150;
  let camX = P.x, camZ = P.z;
  let curD = null;

  // ───────── интерфейс ─────────
  const ui = {
    hud: $("#city-hud"), cash: $("#c-cash"), safe: $("#c-safe"), goods: $("#c-goods"), goodsBox: $("#c-goods-box"),
    stars: [...document.querySelectorAll("#c-heat i")], map: $("#c-map"),
    quest: $("#c-quest"), hint: $("#c-hint"), act: $("#act-btn"), joy: $("#joy"), knob: $("#joy-knob"),
    carBtn: $("#c-car-btn"), district: $("#c-district"), invBtn: $("#c-inv-btn"),
    dlg: $("#dlg"), dlgTitle: $("#dlg-title"), dlgText: $("#dlg-text"), dlgBody: $("#dlg-body"), dlgOpts: $("#dlg-opts"),
  };
  const mapCtx = ui.map.getContext("2d");
  const fmt = (n) => Math.floor(n).toLocaleString("ru-RU");

  let dlgCleanup = null;
  function dialog({ title, text, body, options, cleanup }) {
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    paused = true;
    dlgCleanup = cleanup || null;
    ui.dlgTitle.textContent = title;
    ui.dlgText.textContent = text || "";
    ui.dlgBody.innerHTML = "";
    if (body) ui.dlgBody.append(body);
    ui.dlgOpts.innerHTML = "";
    for (const o of options) {
      const b = document.createElement("button");
      b.className = "btn" + (o.main ? " btn-main" : "");
      b.textContent = o.label;
      if (o.sub) { const s = document.createElement("small"); s.textContent = o.sub; b.append(s); }
      b.disabled = !!o.disabled;
      b.addEventListener("click", () => { if (!o.keep) closeDialog(); o.fn?.(); });
      ui.dlgOpts.append(b);
    }
    ui.dlg.hidden = false;
  }
  function closeDialog() {
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    ui.dlg.hidden = true; paused = false; api.resetClock();
  }
  const say = (title, text) => dialog({ title, text, options: [{ label: "Понял", main: true }] });

  function updateHud() {
    const short = (n) => (n >= 1e6 ? (Math.floor(n / 1e5) / 10).toString().replace(".", ",") + "М" : n >= 1e4 ? Math.floor(n / 1000) + "К" : fmt(n));
    ui.cash.textContent = short(C.cash);
    ui.safe.textContent = short(save.coins);
    ui.goodsBox.hidden = C.goods < 1;
    ui.goods.textContent = fmt(C.goods);
    ui.stars.forEach((el, i) => { el.style.opacity = 0.18 + Math.max(0, Math.min(1, heat - i)) * 0.82; });
    if (shift) {
      const left = `Осталось ${Math.max(0, Math.ceil(shift.left))} с`;
      if (shift.kind === "cop") { ui.quest.textContent = `${shift.guard ? "Охрана" : "Патруль"}: поймано ${shift.caught} из 3`; ui.hint.textContent = `Воры в оранжевом, на карте оранжевые точки. ${left}`; }
      else if (shift.kind === "promo") { ui.quest.textContent = `Флаеры: роздано ${shift.given} из ${PROMO_N}`; ui.hint.textContent = `Подходи к прохожим. ${left}`; }
      else if (shift.kind === "valet") { ui.quest.textContent = `Парковщик: тачка ${shift.n + 1} из 3, гони на парковку`; ui.hint.textContent = `${left}. Можно и угнать, но клиент заявит.`; }
      else if (shift.kind === "post") { ui.quest.textContent = `Почта: адрес ${shift.i + 1} из ${shift.stops.length}, ${shift.stops[shift.i].ref.name}`; ui.hint.textContent = `${left}. Успеешь, и сверху 200.`; }
      else { ui.quest.textContent = shift.stage === "pickup" ? `Такси: забери клиента, ${shift.from.ref.name}` : `Такси: вези в ${shift.to.ref.name}`; ui.hint.textContent = `За смену ${fmt(shift.earned)}.` + (shift.stage === "ride" ? ` ${left} до конца чаевых` : ""); }
    } else if (job) {
      ui.quest.textContent = (job.gray ? "Серая посылка: " : "Посылка: ") + job.to.ref.name;
      ui.hint.textContent = `Осталось ${Math.ceil(job.left)} с, заплатят ${fmt(job.pay)}`;
    } else {
      const m = mission();
      ui.quest.textContent = m ? m.title : "Сюжет пройден. Москва твоя";
      let hint = m ? m.hint : "Скупай бизнесы, особняки и тачки.";
      if (m && ms) {
        if (m.type === "beat") hint = `Уложено ${ms.beaten} из ${m.n}. ` + hint;
        if (m.type === "cash") hint = `Есть ${fmt(money())} из ${fmt(m.amount)}. ` + hint;
        if ((m.type === "tail" || m.type === "catch") && ms.car) hint = `До машины ${Math.round(Math.hypot(ms.car.x - P.x, ms.car.z - P.z))} м. ` + hint;
        if (ms.t > 0 && m.type !== "escape") hint = `Осталось ${Math.ceil(ms.t)} с. ` + hint;
      }
      ui.hint.textContent = hint;
    }
    ui.act.hidden = !action;
    ui.carBtn.hidden = !C.garage.length;
    ui.carBtn.classList.toggle("on", !!P.car?.own);
    if (action) ui.act.textContent = action.label;
  }

  function event(ev) {
    const m = mission();
    if (m?.type === "ev" && m.ev === ev && ms) completeMission();
  }

  function addHeat(v) { heat = Math.max(0, Math.min(5, heat + v)); }

  // ───────── деньги ─────────
  const safeCap = () => HOME_LEVELS[C.home].safe + HOUSES.reduce((a, h) => a + (C.houses[h.id] ? h.safe : 0), 0);
  const money = () => C.cash + save.coins;
  function pay(price) {
    // сначала из кармана, остальное из сейфа
    if (money() < price) return false;
    const fromCash = Math.min(C.cash, price);
    C.cash -= fromCash;
    save.coins -= price - fromCash;
    api.persist();
    return true;
  }
  const bizRate = (b, st) => b.rate * Math.pow(1.5, (st?.lvl || 1) - 1);
  const foreign = (b) => b.owner && !C.biz[b.id] && !C.npc[b.id + ":taken"];
  function register(b) {
    if (foreign(b)) {
      const last = C.npc[b.id] || Date.now() - 40 * 60000;
      return Math.min(b.cap, b.rate * 1.2 * ((Date.now() - last) / 60000));
    }
    const st = C.biz[b.id];
    if (!st) return 0;
    return Math.min(b.cap * st.lvl, bizRate(b, st) * ((Date.now() - st.last) / 60000));
  }
  const shopClosed = (s) => (Date.now() - (C.shops[s.id] || 0)) / 1000 < SHOP_REOPEN;

  // ───────── дом ─────────
  function openHome() {
    const L = HOME_LEVELS[C.home], next = HOME_LEVELS[C.home + 1];
    const room = Math.max(0, safeCap() - save.coins);
    dialog({
      title: L.name,
      text: `В сейфе ${fmt(save.coins)} из ${fmt(safeCap())}. В кармане ${fmt(C.cash)}. Деньги в сейфе копы не заберут.`,
      options: [
        { label: "Положить налик в сейф", sub: room < C.cash ? `влезет ${fmt(room)}` : "", disabled: C.cash < 1 || room < 1, main: true, fn: () => {
          const v = Math.min(C.cash, room); C.cash -= v; save.coins += v; api.persist(); api.toast(`В сейфе +${fmt(v)}`); event("deposit");
        } },
        { label: "Взять 500 из сейфа", disabled: save.coins < 1, fn: () => { const v = Math.min(500, save.coins); save.coins -= v; C.cash += v; api.persist(); } },
        next ? { label: `Переехать: ${next.name}`, sub: `${fmt(next.price)}, сейф до ${fmt(next.safe)}`, disabled: money() < next.price, fn: () => {
          if (!pay(next.price)) return;
          C.home++; api.persist(); rebuildHome(); api.toast("Новый дом: " + next.name, 1800); event("home" + C.home);
        } } : { label: "Лучше дома не бывает", disabled: true },
        { label: "Отлежаться", sub: "розыск в ноль", disabled: heat < 0.05, fn: () => { heat = 0; calmAll(); api.toast("Отлежался, про тебя забыли"); } },
        { label: "Снаряжение для погони", fn: () => api.openShop() },
        { label: "Выйти на улицу" },
      ],
    });
  }

  // ───────── бизнесы ─────────
  function fenceOption(rate) {
    const v = Math.floor(C.goods * rate);
    return { label: `Сдать хабар за ${fmt(v)}`, sub: rate < 1 ? "Толик берёт 70% цены" : "твой ломбард, полная цена", disabled: C.goods < 1, fn: () => {
      C.cash += v; C.goods = 0; api.persist(); api.sfx.big(); api.toast(`Хабар сдан, +${fmt(v)} налом`); event("fence");
    } };
  }
  function gambleOptions(b) {
    const bet = (v) => ({ label: `Поставить ${fmt(v)}`, sub: "47% удвоить", disabled: C.cash < v, fn: () => {
      if (Math.random() < 0.47) { C.cash += v; api.sfx.big(); api.toast(`Выиграл +${fmt(v)}`); }
      else { C.cash -= v; api.sfx.hit(); api.toast(`Проиграл ${fmt(v)}`); }
      api.persist();
      openBiz(b);
    } });
    return [bet(100), bet(1000)];
  }

  function openBiz(b) {
    const st = C.biz[b.id];
    const reg = register(b);
    if (st) {
      const upPrice = Math.round(b.price * 0.6 * st.lvl);
      const guardPrice = Math.round(b.price * 0.4 * (st.guard + 1));
      dialog({
        title: b.name,
        text: `Уровень ${st.lvl}, охрана ${st.guard} из 3. Касса ${fmt(reg)}, капает ${fmt(bizRate(b, st))} в минуту, даже когда тебя нет в игре.`,
        options: [
          { label: `Забрать выручку ${fmt(reg)}`, main: true, disabled: reg < 1, fn: () => { C.cash += Math.floor(reg); st.last = Date.now(); api.persist(); api.toast(`+${fmt(reg)} налом`); } },
          ...(b.fence ? [fenceOption(1)] : []),
          ...(b.picks ? [picksOption(), gearOption()] : []),
          ...(b.cars ? [{ label: "Каталог тачек", fn: openDealer }] : []),
          ...(b.gamble ? gambleOptions(b) : []),
          { label: "Расширить бизнес", sub: `${fmt(upPrice)}, выручка ×1.5`, disabled: st.lvl >= 5 || money() < upPrice, fn: () => {
            st.last = Date.now() - (reg / bizRate(b, { lvl: st.lvl + 1 })) * 60000;
            if (pay(upPrice)) { st.lvl++; api.persist(); api.toast("Бизнес расширен"); }
          } },
          { label: "Нанять охрану", sub: `${fmt(guardPrice)}, реже обносят`, disabled: st.guard >= 3 || money() < guardPrice, fn: () => { if (pay(guardPrice)) { st.guard++; api.persist(); api.toast("Охрана на месте"); } } },
          { label: "Уйти" },
        ],
      });
      return;
    }
    if (foreign(b)) {
      const O = OWNERS[b.owner];
      const beaten = O.gang ? Math.min(5, C.gang[b.owner].beaten) : 0;
      const buyout = Math.round(b.price * (1.5 - beaten * 0.1));
      dialog({
        title: b.name,
        text: O.gang
          ? `Точка банды «${O.gang}», держит ${O.boss}. В кассе примерно ${fmt(reg)}. Обнесёшь, и вся банда выйдет тебя искать.${beaten ? " Тебя тут уже побаиваются, отжать дешевле." : ""}`
          : `Хозяин: ${O.boss}. В кассе примерно ${fmt(reg)}. Обнесёшь, поднимется розыск, копы будут рядом.`,
        options: [
          ...(b.fence ? [fenceOption(0.7)] : []),
          ...(b.picks ? [picksOption(), gearOption()] : []),
          ...(b.gamble ? gambleOptions(b) : []),
          { label: "Вскрыть кассу", main: true, disabled: reg < 20, sub: reg < 20 ? "касса пустая, зайди позже" : `нужна отмычка, у тебя ${C.picks}`, fn: () => crack(b) },
          { label: `Отжать у ${O.gang ? "банды" : O.bossFrom}`, sub: `${fmt(buyout)}`, disabled: money() < buyout, fn: () => {
            if (!pay(buyout)) return;
            C.npc[b.id + ":taken"] = true; C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() };
            if (O.gang) C.gang[b.owner].anger += 1;
            api.persist(); refreshMarkers();
            api.toast("Теперь это твоё", 1800); event("buy:" + b.id); if (O.gang) event("takegang");
          } },
          { label: "Не сейчас" },
        ],
      });
      return;
    }
    dialog({
      title: b.name,
      text: `${b.district ? districtName(b.district) + ". " : ""}Продаётся. Выручка ${fmt(b.rate)} в минуту, касса держит до ${fmt(b.cap)}.`,
      options: [
        { label: `Купить за ${fmt(b.price)}`, main: true, disabled: money() < b.price, fn: () => {
          if (!pay(b.price)) return;
          C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; api.persist(); refreshMarkers();
          api.toast("Бизнес твой", 1800); event("buy:" + b.id);
        } },
        ...(b.fence ? [fenceOption(0.7)] : []),
        ...(b.picks ? [picksOption(), gearOption()] : []),
        ...(b.cars ? [{ label: "Каталог тачек", fn: openDealer }] : []),
        ...(b.gamble ? gambleOptions(b) : []),
        { label: "Не сейчас" },
      ],
    });
  }

  // отмычки: продаются у Толика и в Табачке
  const PICKS_PRICE = 150;
  function picksOption() {
    return { label: `Купить 3 отмычки за ${PICKS_PRICE}`, sub: `сейчас у тебя ${C.picks}`, disabled: money() < PICKS_PRICE, fn: () => {
      if (pay(PICKS_PRICE)) { C.picks += 3; api.persist(); api.sfx.coin(); api.toast(`Отмычек теперь ${C.picks}`); }
    } };
  }
  const noPicks = () => say("Нет отмычек", "Без отмычки замок не открыть. Купи их в ломбарде Толика, в Табачке или в хозтоварах у Рижской, по 3 штуки за 150.");

  // взлом: двигаешь отмычку ползунком и пробуешь повернуть замок.
  // Чем ближе к нужному месту, тем сильнее замок поддаётся. Мимо — отмычка изнашивается и ломается.
  function lockpick({ title, tol = 10, onWin, quit = "Бросить" }) {
    if (C.picks < 1) { noPicks(); return; }
    const sweet = 15 + Math.random() * 150;
    let wear = 0, busyTurn = false, over = false;
    const wrap = document.createElement("div");
    wrap.className = "lock";
    wrap.innerHTML = `
      <div class="lock-face">
        <div class="lock-core"><div class="lock-hole"></div></div>
        <div class="lock-pick"></div>
      </div>
      <input class="lock-slider" type="range" min="0" max="180" step="1" value="90" aria-label="Положение отмычки">
      <div class="lock-wear"><div class="lock-wear-fill"></div></div>
      <p class="crack-count"></p>`;
    const core = wrap.querySelector(".lock-core"), pick = wrap.querySelector(".lock-pick"), slider = wrap.querySelector(".lock-slider");
    const wearFill = wrap.querySelector(".lock-wear-fill"), count = wrap.querySelector(".crack-count");
    const angle = () => +slider.value;
    const setPick = () => { pick.style.transform = `rotate(${angle() - 90}deg)`; };
    const info = (msg) => { count.textContent = `${msg} Отмычек: ${C.picks}.`; wearFill.style.width = wear * 100 + "%"; };
    slider.addEventListener("input", setPick);
    setPick();
    info("Двигай отмычку и жми «Повернуть». Чем сильнее замок поддаётся, тем ты ближе.");
    const turn = () => {
      if (busyTurn || over) return;
      const d = Math.abs(angle() - sweet);
      const amount = d <= tol ? 1 : Math.max(0, 1 - (d - tol) / 55);
      busyTurn = true;
      core.style.transform = `rotate(${Math.round(amount * 90)}deg)`;
      if (amount >= 1) {
        api.sfx.big(); over = true;
        setTimeout(() => { closeDialog(); onWin(); }, 450);
        return;
      }
      wear += 0.28 + (1 - amount) * 0.1;
      setTimeout(() => {
        core.style.transform = "";
        busyTurn = false;
        const hint = amount > 0.75 ? `Почти! Замок поддался на ${Math.round(amount * 100)}%.` : amount > 0.35 ? `Теплее, поддался на ${Math.round(amount * 100)}%.` : "Не туда, замок стоит мёртво.";
        if (wear >= 1) {
          C.picks--; wear = 0; api.sfx.hit(); api.persist();
          wrap.classList.add("snap"); setTimeout(() => wrap.classList.remove("snap"), 300);
          if (C.picks < 1) { over = true; closeDialog(); say("Отмычки кончились", "Последняя сломалась. Купи ещё в ломбарде или в Табачке."); return; }
          info(hint + " Хрусь, отмычка сломалась, достал новую.");
        } else {
          api.sfx.coin();
          info(hint);
        }
      }, 420);
    };
    dialog({ title, body: wrap, options: [
      { label: "Повернуть", main: true, keep: true, fn: turn },
      { label: quit },
    ] });
  }

  // драка: долби кнопку, пока шкала не дойдёт до конца, противник её отжимает
  function mash({ title, text, onWin, onFail, quit }) {
    const wrap = document.createElement("div");
    wrap.className = "mash";
    wrap.innerHTML = '<div class="loot-bar"><div class="loot-fill"></div></div><p class="crack-count"></p>';
    const fill = wrap.querySelector(".loot-fill"), count = wrap.querySelector(".crack-count");
    let power = 0.35, left = 7, raf = 0, last = performance.now(), over = false;
    const end = (win) => { if (over) return; over = true; closeDialog(); (win ? onWin : onFail)(); };
    count.textContent = text;
    const tick = (now) => {
      const dt = (now - last) / 1000; last = now;
      left -= dt; power = Math.max(0, power - dt * 0.1);
      fill.style.width = power * 100 + "%";
      count.textContent = `${text} Осталось ${Math.max(0, Math.ceil(left))} с.`;
      if (power <= 0 || left <= 0) { end(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    dialog({ title, body: wrap, cleanup: () => { over = true; cancelAnimationFrame(raf); }, options: [
      { label: "Бей", main: true, keep: true, fn: () => {
        if (over) return;
        power += 0.09; api.sfx.coin();
        if (power >= 1) end(true);
      } },
      { label: quit },
    ] });
  }

  function crack(b) {
    dutyCrime();
    lockpick({ title: "Касса: " + b.name, tol: 9, onWin: () => robbed(b) });
  }

  function robbed(b) {
    const v = Math.floor(register(b));
    C.cash += v;
    C.npc[b.id] = Date.now();
    const gang = OWNERS[b.owner]?.gang;
    if (gang) { addHeat(1.5); angerGang(b.owner, 2); alertCops(25); api.toast(`Касса пустая, +${fmt(v)}. ${gang} вышли на охоту`, 2400); }
    else { addHeat(3); alertCops(55); api.toast(`Касса пустая, у тебя +${fmt(v)}. Копы едут`, 2200); }
    api.persist();
    api.sfx.big();
    event("rob:" + b.id);
  }

  // ───────── налёт на магазин ─────────
  function openShop(s) {
    if (shopClosed(s)) {
      const left = Math.ceil((SHOP_REOPEN - (Date.now() - C.shops[s.id]) / 1000) / 60);
      say(s.name, `Закрыто после налёта, внутри копы. Приходи минут через ${left}.`);
      return;
    }
    const top = Math.round(s.base + s.rate * s.aMax);
    dialog({
      title: s.name,
      text: `Кассир скучает у прилавка. Чем дольше гребёшь, тем больше унесёшь, но кнопка тревоги у него под рукой. ${s.goods ? "Тут золото: налом его не возьмёшь, неси в ломбард." : `Обычно уносят до ${fmt(top)}.`}`,
      options: [
        { label: "Ограбить", main: true, fn: () => { dutyCrime(); holdup(s); } },
        { label: "Уйти" },
      ],
    });
  }

  function holdup(s) {
    const wrap = document.createElement("div");
    wrap.className = "loot";
    wrap.innerHTML = '<div class="loot-bar"><div class="loot-fill"></div></div><p class="crack-count"></p>';
    const fill = wrap.querySelector(".loot-fill"), count = wrap.querySelector(".crack-count");
    const alarmAt = s.aMin + Math.random() * (s.aMax - s.aMin);
    let t = 0, raf = 0, last = performance.now(), done = false;
    const cash = () => Math.floor(s.base + s.rate * t), goods = () => Math.floor(s.goods * t);
    const finish = (alarmed) => {
      if (done) return;
      done = true;
      C.cash += cash(); C.goods += goods();
      C.shops[s.id] = Date.now();
      C.stats.robs = (C.stats.robs || 0) + 1;
      news(`${districtAt(P.x, P.z).name}: обнесли «${s.name}»${alarmed ? ", сработала сигнализация" : ", грабитель ушёл тихо"}`);
      if (alarmed) { addHeat(3.2); alertCops(70); sendCars(2); api.sfx.hit(); }
      else { addHeat(1.4); alertCops(18); api.sfx.big(); }
      api.toast((alarmed ? "Сигнализация! " : "Чисто ушёл. ") + `+${fmt(cash())}` + (goods() ? `, хабар +${fmt(goods())}` : ""), 2200);
      api.persist(); refreshMarkers();
      event("robshop:" + s.id);
    };
    const tick = (now) => {
      t += (now - last) / 1000; last = now;
      fill.style.width = Math.min(100, (t / s.aMax) * 100) + "%";
      const warn = t > alarmAt - 0.8;
      wrap.classList.toggle("warn", warn);
      count.textContent = warn ? (s.warn || "Кассир тянется под прилавок") : `В сумке ${fmt(cash())}` + (s.goods ? `, ${s.goodsWord || "золота на"} ${fmt(goods())}` : "");
      if (t >= alarmAt) { closeDialog(); finish(true); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    dialog({ title: "Налёт: " + s.name, body: wrap, cleanup: () => cancelAnimationFrame(raf), options: [
      { label: "Валить", main: true, fn: () => finish(false) },
    ] });
  }

  // ───────── отделение, доставка, разборка ─────────
  function openStation() {
    const price = Math.round(150 + heat * 350);
    dialog({
      title: "Отделение",
      text: "Дежурный косится на тебя. Тут можно решить вопрос с розыском, если есть чем.",
      options: [
        { label: `Откупиться от розыска за ${fmt(price)}`, main: heat >= 0.05, disabled: heat < 0.05 || money() < price, fn: () => { if (pay(price)) { heat = 0; calmAll(); api.toast("Тебя тут не было"); } } },
        { label: "Выйти в патруль", main: heat < 0.05, sub: heat >= 0.05 ? "с розыском в форму не пустят" : `поймай трёх воров за 150 с, ${THIEF_PAY} за каждого`, disabled: heat >= 0.05 || busy(), fn: startCop },
        { label: "Уйти" },
      ],
    });
  }

  function openDepot() {
    if (shift) { say("Доставка", "Сначала закончи смену."); return; }
    if (job) { say("Доставка", `У тебя уже есть заказ: ${job.to.ref.name}.`); return; }
    const pool = markers.filter((m) => m.kind !== "depot" && m.kind !== "station" && m.kind !== "home" && inRange(m, P, 70, 420));
    const to = pool[Math.floor(Math.random() * pool.length)];
    const dist = Math.hypot(to.x - P.x, to.z - P.z);
    const reward = Math.round(120 + dist * 2.2), time = Math.round(dist / 5 + 18);
    const name = to.ref.name;
    dialog({
      title: "Доставка",
      text: `Заказ в «${name}». Время ${time} с. Серую посылку копам лучше не показывать: если стопнут, отберут и добавят розыск.`,
      options: [
        { label: `Обычная, ${fmt(reward)}`, main: true, fn: () => { job = { to, pay: reward, gray: false, left: time }; api.toast("Беги, время пошло"); } },
        { label: "Смена почтальона", sub: "4 адреса, 70 за каждый и 200 сверху за скорость", fn: startPost },
        { label: `Серая, ${fmt(reward * 2.5)}`, sub: "розыск +1", fn: () => { job = { to, pay: Math.round(reward * 2.5), gray: true, left: time }; addHeat(1); api.toast("Не попадись"); } },
        { label: "Не сейчас" },
      ],
    });
  }

  // ───────── частные дома ─────────
  const HOUSE_REOPEN = 240;
  const houseClosed = (h) => (Date.now() - (C.shops["h:" + h.id] || 0)) / 1000 < HOUSE_REOPEN;
  const rent = (h) => { const st = C.houses[h.id]; return st ? Math.min(h.rate * 60, h.rate * ((Date.now() - st.last) / 60000)) : 0; };
  function openPrivate(h) {
    if (C.houses[h.id]) {
      const r = rent(h);
      dialog({
        title: h.name,
        text: `Твой дом. Сейф тут добавляет ${fmt(h.safe)} к общему. Жильцы платят ${fmt(h.rate)} в минуту, накопилось ${fmt(r)}.`,
        options: [
          { label: `Забрать аренду ${fmt(r)}`, main: true, disabled: r < 1, fn: () => { C.cash += Math.floor(r); C.houses[h.id].last = Date.now(); api.persist(); api.toast(`+${fmt(r)} налом`); } },
          { label: "Уйти" },
        ],
      });
      return;
    }
    const closed = houseClosed(h);
    dialog({
      title: h.name,
      text: closed
        ? "После налёта хозяева сменили замки и сидят дома. Приходи позже."
        : `${h.big ? "Особняк за высоким забором. Охрана на обходе, хозяева на Мальдивах." : "Дом за забором. Хозяева на работе, во дворе тихо."} Купишь, и он станет твоим: больше места в сейфе (+${fmt(h.safe)}) и аренда ${fmt(h.rate)} в минуту.`,
      options: [
        { label: `Купить за ${fmt(h.price)}`, main: closed, disabled: money() < h.price, fn: () => {
          if (!pay(h.price)) return;
          C.houses[h.id] = { last: Date.now() }; api.persist(); refreshMarkers(); api.sfx.big();
          api.toast(`${h.name} теперь твой`, 2000);
          if (h.big) event("mansion");
        } },
        ...(closed ? [] : [{ label: "Обнести", main: true, sub: `нужна отмычка, у тебя ${C.picks}`, fn: () => {
          dutyCrime();
          lockpick({ title: "Дверь: " + h.name, tol: h.big ? 8 : 11, onWin: () => holdup({
            id: "h:" + h.id, name: h.name, base: 30, rate: 40 + h.rate * 2, goods: 60 + h.rate * 4, aMin: h.big ? 2 : 2.5, aMax: h.big ? 5 : 6,
            warn: "Наверху скрипнула кровать, хозяин дома", goodsWord: "вещей на",
          }) });
        } }]),
        { label: "Уйти" },
      ],
    });
  }

  // ───────── свои тачки ─────────
  function openDealer() {
    dialog({
      title: "Автосалон",
      text: "Своя тачка законная: на разборку её не сдашь, зато копы её не отберут. Чем дороже, тем быстрее. Полиция разгоняется до 14, всё что быстрее, от неё уйдёт.",
      options: [
        ...RIDES.map((r) => {
          const own = C.garage.includes(r.id);
          if (own) return { label: r.name, sub: C.ride === r.id ? "ездишь на ней" : `твоя, скорость ${r.speed}, выбрать`, disabled: C.ride === r.id, fn: () => { C.ride = r.id; api.persist(); api.toast(`Теперь ездишь на «${r.name}»`); openDealer(); } };
          return { label: `${r.name} за ${fmt(r.price)}`, sub: `скорость ${r.speed}`, disabled: money() < r.price, fn: () => {
            if (!pay(r.price)) return;
            C.garage.push(r.id); C.ride = r.id; api.persist(); api.sfx.big();
            api.toast(`«${r.name}» твоя. Кнопка с машинкой вверху вызывает её`, 2600);
            openDealer();
          } };
        }),
        { label: "Уйти" },
      ],
    });
  }
  function ownCarToggle() {
    if (paused) return;
    if (P.car?.own) { exitCar(false); return; }
    if (P.car) { api.toast("Ты уже за рулём", 1200); return; }
    if (shift && shift.kind !== "post") { api.toast("Ты на смене", 1200); return; }
    const r = RIDES.find((x) => x.id === C.ride) || RIDES.find((x) => x.id === C.garage[0]);
    if (!r) return;
    const { g } = buildCar(rideColor(r), false, r.id);
    enterCar({ g, own: true, speed: r.speed, open: true, x: P.x, z: P.z, dir: P.dir });
    api.toast(`«${r.name}» подана`, 1200);
  }
  ui.carBtn.addEventListener("click", ownCarToggle);

  // ───────── работа ─────────
  const busy = () => !!(shift || job || P.car);
  const inRange = (m, p, a, b) => { const d = Math.hypot(m.x - p.x, m.z - p.z); return d > a && d < b; };
  const farMarkers = (from, d, max = 520) => markers.filter((m) => m !== from && m.kind !== "taxi" && m.kind !== "home" && inRange(m, from, d, max));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function startCop(guard) {
    shift = { kind: "cop", guard: !!guard, pay: guard ? 400 : THIEF_PAY, left: 150, caught: 0, thieves: [] };
    for (let k = 0; k < 3; k++) {
      const n = spawnNpc("thief", nearCell(1, 3));
      n.state = "rob"; n.speed = 3.2;
      shift.thieves.push(n);
    }
    heat = 0; calmAll(); refreshHero();
    api.toast(guard ? "Костюм охранника твой. Лови воров на Рублёвке" : "Форма твоя. Лови воров", 1800);
  }

  function startPost() {
    const stops = [];
    let at = { x: P.x, z: P.z }, path = 0;
    const pool = markers.filter((m) => m.kind !== "depot" && m.kind !== "taxi" && m.kind !== "home" && inRange(m, P, 0, 400));
    for (let k = 0; k < 4; k++) {
      const cand = pool.filter((m) => !stops.includes(m)).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).slice(1, 5);
      const m = pick(cand);
      path += Math.hypot(m.x - at.x, m.z - at.z);
      stops.push(m); at = m;
    }
    shift = { kind: "post", stops, i: 0, left: Math.round(path / 5.5 + 25), earned: 0 };
    api.toast("Сумка с письмами твоя. Первый адрес на карте", 1800);
  }

  function startTaxi() {
    const { g } = buildCar("#ffd23f", false, "taxi");
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.4), std({ map: labelTex("Такси", "#1b1b1f", "#ffd23f"), emissive: "#ffd23f", emissiveIntensity: 0.3 }));
    top.position.set(0, 1.62, 0.15);
    g.add(top);
    const car = { g, taxi: true, open: true, x: P.x, z: P.z, dir: 0 };
    const pass = makeHuman({ top: pick(LOOKS).top, pants: "#33363c", skin: "#3a2a20" });
    scene.add(pass.root);
    shift = { kind: "taxi", car, pass, earned: 0, left: 0 };
    [P.x, P.z] = [P.x, P.z + 3.5];
    enterCar(car);
    nextFare();
    api.toast("Смена началась. Клиент ждёт", 1800);
  }
  function nextFare() {
    shift.stage = "pickup";
    shift.from = pick(farMarkers({ x: P.x, z: P.z }, 35, 260));
    shift.pass.root.visible = true;
    shift.pass.root.position.set(shift.from.x + 1.2, 0, shift.from.z + 0.6);
  }

  function endShift(msg, fired) {
    const sh = shift;
    if (!sh) return;
    shift = null;
    if (sh.kind === "cop") {
      for (const n of npcs) if (n.thief) { n.dead = true; scene.remove(n.rig.root); }
      refreshHero();
      if (sh.guard && sh.caught > 0) event("guard");
    }
    if (sh.kind === "valet" && P.car === sh.car) { P.car = null; hero.root.visible = true; scene.remove(sh.car.g); }
    if (sh.kind === "taxi") {
      if (P.car === sh.car) { P.car = null; hero.root.visible = true; }
      scene.remove(sh.car.g); scene.remove(sh.pass.root);
    }
    if (fired) addHeat(2);
    api.persist();
    api.toast(msg, 2400);
  }
  // преступление на смене: увольняют на месте
  function dutyCrime() {
    if (shift?.kind === "cop") endShift("Спалился в форме. Уволили, розыск вырос", true);
  }

  function openTaxi() {
    dialog({
      title: "Стоянка такси",
      text: "Диспетчер: «Машина заправлена. Вози клиентов, плачу за каждую поездку. Довёз быстро — клиент оставит чаевые»",
      options: [
        { label: "Сесть за руль", main: true, disabled: busy(), sub: busy() ? "сначала закончи другое дело" : "", fn: startTaxi },
        { label: "Не сейчас" },
      ],
    });
  }

  function updateShift(dt) {
    const sh = shift;
    sh.left -= dt;
    if (sh.kind === "cop") {
      if (sh.left <= 0) endShift(`Смена кончилась. Поймал ${sh.caught} из 3`);
    } else if (sh.kind === "promo") {
      if (sh.left <= 0) { endShift(`Время вышло. Роздано ${sh.given}, +${fmt(sh.earned)}`); if (sh.given >= PROMO_N / 2) event("promo"); }
    } else if (sh.kind === "valet") {
      if (sh.left <= 0) endShift("Гости ждали слишком долго. Ключи отобрали");
      else if (P.car === sh.car && Math.hypot(P.x - sh.to.x, P.z - sh.to.z) < 4.5) {
        P.car = null; hero.root.visible = true; scene.remove(sh.car.g);
        { const v = Math.round(150 * sty()); C.cash += v; sh.earned += v; } sh.n++; api.sfx.big(); api.persist();
        if (sh.n >= 3) endShift(`Все тачки на парковке, +${fmt(sh.earned)}`);
        else { api.toast("Припарковал, +150. Следующего гостя пригнали к тебе", 1800); nextValet(); }
      }
    } else if (sh.kind === "post") {
      const m = sh.stops[sh.i];
      if (Math.hypot(P.x - m.x, P.z - m.z) < 2.6) {
        C.cash += 70; sh.earned += 70; sh.i++; api.sfx.coin();
        if (sh.i >= sh.stops.length) {
          const bonus = sh.left > 0 ? 200 : 0;
          C.cash += bonus;
          endShift(`Почта разнесена: +${fmt(sh.earned + bonus)}` + (bonus ? ", с бонусом за скорость" : ""));
        } else api.toast(`Письмо вручено, +70. Дальше: ${sh.stops[sh.i].ref.name}`, 1600);
      }
    } else if (sh.kind === "taxi") {
      if (sh.stage === "pickup") {
        if (Math.hypot(P.x - sh.from.x, P.z - sh.from.z) < 4.5) {
          sh.pass.root.visible = false;
          sh.to = pick(farMarkers(sh.from, 90, 600));
          const d = Math.hypot(sh.to.x - sh.from.x, sh.to.z - sh.from.z);
          sh.fare = Math.round(60 + d * 1.4); sh.left = Math.round(d / 9 + 12); sh.stage = "ride";
          api.toast(`Клиент сел. Вези в «${sh.to.ref.name}»`, 1800);
        }
      } else if (Math.hypot(P.x - sh.to.x, P.z - sh.to.z) < 4.5) {
        const tip = sh.left > 0 ? Math.round(sh.fare * 0.4) : 0;
        const v = Math.round((sh.fare + tip) * sty());
        C.cash += v; sh.earned += v; api.sfx.big(); api.persist();
        api.toast(`Поездка +${fmt(sh.fare)}` + (tip ? `, чаевые +${fmt(tip)}` : ", без чаевых, долго ехал"), 1800);
        nextFare();
      }
    }
  }

  function catchThief(n) {
    n.dead = true; scene.remove(n.rig.root);
    const v = shift.pay;
    C.cash += v; shift.caught++; C.stats.thieves = (C.stats.thieves || 0) + 1; api.sfx.big(); api.persist();
    if (shift.caught >= 3) { C.cash += 150; endShift(`Все трое пойманы. +${fmt(v)} и премия 150`); }
    else api.toast(`Задержан, +${v}`, 1500);
  }

  function openChop() {
    say("Разборка Бульдога", "Бульдог: «Пригони тачку, заплачу налом. Красные дороже, чёрные ещё дороже. Только без хвоста».");
  }

  function chopCar() {
    const c = P.car;
    if (c.valet) {
      shift = null;
      P.car = null; hero.root.visible = true; scene.remove(c.g);
      C.cash += c.value; addHeat(2.5); alertCops(40); api.persist(); api.sfx.big();
      api.toast(`Тачку клиента разобрали, +${fmt(c.value)}. Клиент уже звонит в полицию`, 2600);
      return;
    }
    const angry = C.gang.sport.anger > 0.5;
    const v = Math.round(c.value * (angry ? 0.6 : 1));
    exitCar(true);
    C.cash += v; C.stats.cars = (C.stats.cars || 0) + 1; api.persist(); api.sfx.big();
    news("Сводка: в Таганке на разборке опять разбирают угнанную тачку");
    api.toast(angry ? `Бульдог зол на тебя и платит меньше: +${fmt(v)}` : `Тачка сдана, +${fmt(v)}`, 2200);
    event("chop");
  }

  function enterCar(c) {
    P.car = c; c.open = true;
    hero.root.visible = false;
  }
  function exitCar(remove) {
    const c = P.car;
    if (!c) return;
    P.car = null;
    hero.root.visible = true;
    if (c.own || c.valet) { scene.remove(c.g); return; }
    if (remove) placeCar(c);
    else { c.x = P.x; c.z = P.z; c.dir = P.dir; [P.x, P.z] = collide(P.x + Math.cos(P.dir) * 1.8, P.z - Math.sin(P.dir) * 1.8, 0.4); }
  }
  function stealCar(c) {
    if (shift) { api.toast("Ты на смене, не до этого", 1400); return; }
    if (c.open) { enterCar(c); return; }
    lockpick({ title: "Угон", tol: 12, quit: "Отойти",
      onWin: () => { enterCar(c); addHeat(0.8); api.sfx.big(); api.toast("Заводится. Гони на разборку", 1800); },
    });
  }

  // ───────── сюжет «Флешка» ─────────
  const mission = () => STORY[C.quest];
  const missionRisky = () => { const m = mission(); return m && (m.time || ["escape", "chase", "tail", "catch", "beat"].includes(m.type)); };
  function cleanupMission() {
    if (!ms) return;
    for (const n of ms.goons) { n.dead = true; scene.remove(n.rig.root); }
    if (ms.car) scene.remove(ms.car.g);
    if (ms.crate) scene.remove(ms.crate.mesh);
    ms = null;
  }
  function startMission() {
    cleanupMission();
    while (STORY[C.quest]?.only && !C.flags[STORY[C.quest].only]) C.quest++;
    const m = mission();
    if (!m) return;
    ms = { t: m.time || 0, beaten: 0, goons: [], lost: 0, close: 0, asked: false };
    if (m.ch) api.toast(m.ch, 2600);
    if (m.startHeat) { addHeat(m.startHeat); alertCops(40); }
    if (m.type === "beat") spawnGoons(m.n);
    else if (m.type === "escape") { heat = Math.max(heat, m.heat); alertCops(90); sendCars(Math.min(3, m.heat - 1)); }
    else if (m.type === "chase") {
      const n = spawnNpc("goon", nearCell(0, 1));
      const a = Math.random() * Math.PI * 2;
      [n.x, n.z] = collide(P.x + Math.cos(a) * 16, P.z + Math.sin(a) * 16, 0.4);
      n.runner = true; n.state = "run";
      ms.goons.push(n); ms.runner = n;
    } else if (m.type === "tail" || m.type === "catch") ms.car = spawnStoryCar(m);
    else if (m.type === "pickup") {
      const mk = markerOf(m.target);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), std({ color: "#ffd23f", emissive: "#ffb000", emissiveIntensity: 0.8 }));
      mesh.position.set(mk.x + 3, 0.6, mk.z);
      scene.add(mesh);
      ms.crate = { mesh, x: mk.x + 3, z: mk.z, ref: { name: "Ячейка" } };
    }
  }
  function completeMission(talk) {
    const m = mission();
    cleanupMission();
    if (m.give) addItem(m.give);
    if (m.take) addItem(m.take, -1);
    if (m.reward) C.cash += m.reward;
    C.quest++;
    api.persist(); api.sfx.big();
    api.toast("Задание выполнено" + (m.reward ? ` +${fmt(m.reward)}` : ""), 1800);
    // сообщение сразу: пока оно открыто, следующее задание не стартует
    const msg = talk || m.msg;
    if (msg && active) dialog({ title: msg[0], text: msg[1], options: [{ label: m.end ? "Конец. Играть дальше" : "Дальше", main: true }] });
  }
  function failMission(reason) {
    cleanupMission();
    api.sfx.hit();
    if (active) dialog({ title: "Провал", text: reason + " Задание начнётся заново.", options: [{ label: "Ещё раз", main: true }] });
  }
  function spawnGoons(n) {
    for (let k = 0; k < n; k++) {
      const g = spawnNpc("goon", nearCell(1, 1));
      g.speed = 1.3;
      ms.goons.push(g);
    }
  }
  function goonFight(n) {
    n.cool = 6;
    const m = mission();
    mash({ title: "Драка: люди Глыбы", text: "Долби «Бей», пока шкала не дойдёт до конца.", quit: "Убежать",
      onWin: () => {
        n.state = "down"; n.t = 1e9;
        if (ms && m?.type === "beat") ms.beaten++;
        addHeat(0.3); api.sfx.big(); api.persist();
        api.toast(m?.type === "beat" && ms ? `Уложил. Осталось ${Math.max(0, m.n - ms.beaten)}` : "Уложил", 1500);
      },
      onFail: () => {
        const lost = Math.floor(C.cash * 0.3);
        C.cash -= lost; n.cool = 5; api.persist(); api.sfx.hit();
        api.toast(`Отпинали${lost ? ` и забрали ${fmt(lost)}` : ""}. Вставай`, 1800);
      },
    });
  }
  // машина, за которой следишь или которую догоняешь: едет по дорогам, через реку только по мостам
  function spawnStoryCar(m) {
    const [k, l] = nearCell(0, 1);
    const { g } = buildCar(m.type === "catch" ? "#e8e1cd" : "#16171b", false, m.type === "catch" ? "maybach" : "gelik");
    return { g, a: [k, l], b: [k, l], t: 1, x: nodePos(k), z: nodePos(l), dir: 0, steps: m.steps, speed: m.speed, ref: { name: "Машина" } };
  }
  function driveStoryCar(c, dt) {
    if (c.t >= 1) {
      const [k, l] = c.b;
      let opts = [[k + 1, l], [k - 1, l], [k, l + 1], [k, l - 1]].filter((b) => roadOK(c.b, b));
      if (opts.length > 1) opts = opts.filter(([a, b]) => !(a === c.a[0] && b === c.a[1]));
      c.a = c.b; c.b = opts.length ? opts[Math.floor(Math.random() * opts.length)] : c.b; c.t = 0; c.steps--;
    }
    c.t += (c.speed / PITCH) * dt;
    const ax = nodePos(c.a[0]), az = nodePos(c.a[1]), bx = nodePos(c.b[0]), bz = nodePos(c.b[1]);
    const ux = Math.sign(bx - ax), uz = Math.sign(bz - az), t = Math.min(1, c.t);
    c.x = ax + (bx - ax) * t - uz * 2.6;
    c.z = az + (bz - az) * t + ux * 2.6;
    c.dir = turn(c.dir, Math.atan2(-ux, -uz), Math.min(1, dt * 6));
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.dir;
  }
  function updateMission(dt) {
    if (!ms) { if (!paused && mission()) startMission(); return; }
    const m = mission();
    if (!m) return;
    if (m.time) { ms.t -= dt; if (ms.t <= 0) { failMission("Не успел."); return; } }
    const tg = m.target ? markerOf(m.target) : null;
    const dist = tg ? Math.hypot(P.x - tg.x, P.z - tg.z) : 1e9;
    const near = dist < (P.car ? 5 : 3.2);
    if (dist > 7 || m.type === "talk") ms.asked = false; // разговор не закрыть без ответа: если его перебили, он откроется снова
    switch (m.type) {
      case "go":
        if (!near) break;
        if (m.clean && heat >= 0.05) { if (!ms.asked) { ms.asked = true; api.toast("С розыском не пустят. Сначала остынь", 2000); } break; }
        if (m.car && !P.car) { if (!ms.asked) { ms.asked = true; api.toast("Сюда нужно приехать на тачке", 2000); } break; }
        completeMission();
        break;
      case "talk":
        if (!near || P.car || ms.asked) break;
        ms.asked = true;
        dialog({ title: m.talk[0], text: m.talk[1], options: m.choice.map((c) => ({ label: c.label, sub: c.cash ? `+${fmt(c.cash)}` : "", fn: () => {
          C.flags[c.set] = true;
          if (c.cash) C.cash += c.cash;
          completeMission([m.talk[0], c.msg]);
        } })) });
        break;
      case "pay":
        if (!near || P.car || ms.asked) break;
        ms.asked = true;
        dialog({ title: tg.ref.name, text: `Лиса ждёт деньги: ${fmt(m.amount)}. У тебя ${fmt(money())}.`, options: [
          { label: `Отдать ${fmt(m.amount)}`, main: true, disabled: money() < m.amount, fn: () => { if (pay(m.amount)) completeMission(); } },
          { label: "Позже" },
        ] });
        break;
      case "crack":
        if (!near || P.car || ms.asked) break;
        ms.asked = true;
        dutyCrime();
        lockpick({ title: "Замок: " + tg.ref.name, tol: m.tol || 9, quit: "Отойти", onWin: () => completeMission() });
        break;
      case "pickup":
        if (Math.hypot(P.x - ms.crate.x, P.z - ms.crate.z) < (P.car ? 4 : 2)) {
          if (!P.car) completeMission();
          else if (!ms.asked) { ms.asked = true; api.toast("Выйди из тачки и подбери", 1800); }
        }
        else ms.crate.mesh.rotation.y += dt * 2;
        break;
      case "beat":
        if (ms.beaten >= m.n) completeMission();
        break;
      case "escape":
        ms.t += dt;
        if (ms.t > 3 && heat < 0.3) completeMission();
        break;
      case "cash":
        if (money() >= m.amount) completeMission();
        break;
      case "tail": case "catch": {
        const c = ms.car;
        driveStoryCar(c, dt);
        const d = Math.hypot(P.x - c.x, P.z - c.z);
        if (m.type === "catch") {
          ms.t += dt;
          if (d < 4.5 && P.car) completeMission();
          else if (d > 160) failMission("Кортеж ушёл.");
          else if (ms.t > 150) failMission("Не догнал.");
          break;
        }
        ms.close = d < 6 ? ms.close + dt : 0;
        if (d < 50) ms.seen = true;
        ms.lost = d > 50 && ms.seen ? ms.lost + dt : 0;
        ms.t += ms.seen ? 0 : dt;
        if (!ms.seen && ms.t > 30) { failMission("Не успел сесть на хвост."); break; }
        if (ms.close > 1.5) failMission("Водитель тебя заметил.");
        else if (ms.lost > 7) failMission("Потерял машину.");
        else if (c.steps <= 0 && c.t >= 1) completeMission();
        break;
      }
    }
  }

  // ───────── инвентарь ─────────
  function addItem(id, n = 1) {
    C.inv[id] = Math.max(0, (C.inv[id] || 0) + n);
    if (!C.inv[id]) delete C.inv[id];
    api.persist();
  }
  function useItem(id) {
    if (!C.inv[id]) return;
    if (id === "smoke") {
      heat = Math.max(0, heat - 2); calmAll();
      for (const n of npcs) if (n.goon || (n.gang && n.state === "hunt")) { n.cool = 8; n.state = "walk"; }
      api.toast("Дым! Копы тебя потеряли", 1800);
    } else if (id === "energy") { P.boost = 30; api.toast("Энергетик: 30 секунд бегаешь быстрее", 1800); }
    else if (id === "cap") {
      heat = Math.max(0, heat - 1);
      for (const g of GANGS) C.gang[g].paid = Math.max(C.gang[g].paid, Date.now() + 120000);
      api.toast("Переоделся. Розыск ниже, банды не узнают", 1800);
    } else return;
    addItem(id, -1);
    api.sfx.coin();
  }
  function openInventory() {
    const wrap = document.createElement("ul");
    wrap.className = "inv-list";
    const row = (name, count, desc, story) => {
      const li = document.createElement("li");
      if (story) li.className = "story";
      const b = document.createElement("b"); b.textContent = count > 1 ? `${name} ×${count}` : name;
      const s = document.createElement("span"); s.textContent = desc;
      li.append(b, s);
      wrap.append(li);
    };
    if (C.picks) row("Отмычка", C.picks, "Вскрыть кассу, дверь, сейф или тачку");
    if (C.watches) row("Поддельные часы", C.watches, "Впарить туристу с фотоаппаратом");
    if (C.goods) row("Хабар", 1, `Краденое на ${fmt(C.goods)}. Сдать в ломбард или скупку`);
    for (const [id, n] of Object.entries(C.inv)) { const it = ITEMS[id]; if (it && n > 0) row(it.name, n, it.desc, it.story); }
    if (!wrap.children.length) row("Пусто", 1, "Снаряжение продают в Табачке, ломбарде Толика и хозтоварах у Рижской");
    dialog({
      title: "Инвентарь",
      body: wrap,
      options: [
        ...Object.keys(ITEMS).filter((id) => ITEMS[id].use && C.inv[id]).map((id) => ({ label: `${ITEMS[id].name}: использовать`, sub: ITEMS[id].desc, fn: () => useItem(id) })),
        { label: "Закрыть", main: true },
      ],
    });
  }
  ui.invBtn.addEventListener("click", () => { if (active && !paused) openInventory(); });
  const gearOption = () => ({ label: "Снаряжение", sub: "шашки, энергетики, кепки, конверты", fn: openGear });
  function openGear() {
    dialog({
      title: "Снаряжение",
      text: `Всё уходит в инвентарь, кнопка с сумкой вверху. В кармане ${fmt(C.cash)}, в сейфе ${fmt(save.coins)}.`,
      options: [
        ...Object.entries(ITEMS).filter(([, it]) => it.price).map(([id, it]) => ({ label: `${it.name} за ${fmt(it.price)}`, sub: `${it.desc}. У тебя ${C.inv[id] || 0}`, disabled: money() < it.price, fn: () => {
          if (pay(it.price)) { addItem(id); api.sfx.coin(); api.toast(`${it.name} в инвентаре`); openGear(); }
        } })),
        { label: "Уйти" },
      ],
    });
  }

  // ───────── Москва: метро, лоток, парковщик, промоутеры, охрана ─────────
  const districtName = (id) => DISTRICTS.find((d) => d.id === id)?.name || "";
  const nearest = (f) => {
    let best = null, bd = Infinity;
    for (const m of markers) if (f(m)) { const d = (m.x - P.x) ** 2 + (m.z - P.z) ** 2; if (d < bd) { bd = d; best = m; } }
    return best;
  };
  function teleport(x, z) {
    P.x = x; P.z = z; camX = x; camZ = z;
    calmAll();
    updateChunks(true);
    for (const n of npcs) if (!n.gang && !n.thief) respawnNpc(n);
    for (const c of cars) placeCar(c);
    for (const pc of pcars) resetPcar(pc);
  }

  const METRO_FARE = 30;
  function openMetro(mk) {
    const D = DISTRICTS[mk.d];
    const wrap = document.createElement("div");
    wrap.className = "metro-list";
    for (const m of markers) {
      if (m.kind !== "metro" || m === mk) continue;
      const b = document.createElement("button");
      b.className = "btn metro-st";
      b.textContent = m.ref.name.replace(/^(Метро|Станция) /, "");
      const s = document.createElement("small");
      s.textContent = DISTRICTS[m.d].name;
      b.append(s);
      b.disabled = money() < METRO_FARE;
      b.addEventListener("click", () => {
        closeDialog();
        if (!pay(METRO_FARE)) return;
        teleport(m.x, m.z + 2.5);
        api.toast(`${m.ref.name}. ${DISTRICTS[m.d].tag}`, 2600);
        event("metro");
      });
      wrap.append(b);
    }
    const left = (C.shops["m:" + mk.id] || 0) + 120000 - Date.now();
    dialog({
      title: mk.ref.name,
      text: `Проезд ${METRO_FARE}. Куда едем? В вагоне можно пощипать карманы, только пассажиры тут нервные.`,
      body: wrap,
      options: [
        { label: "Щипать в вагоне", sub: left > 0 ? `пассажиры настороже, ещё ${Math.ceil(left / 60000)} мин` : "чем дольше, тем больше унесёшь", disabled: left > 0, fn: () => {
          dutyCrime();
          holdup({ id: "m:" + mk.id, name: "Вагон метро", base: 0, rate: Math.round(30 * D.wealth), goods: Math.round(20 * D.wealth), aMin: 2.5, aMax: 6.5,
            warn: "Пассажир почуял руку в кармане", goodsWord: "телефонов на" });
        } },
        { label: "Выйти" },
      ],
    });
  }

  const WATCH_PRICE = 300;
  function openWatches() {
    dialog({
      title: "Лоток с часами",
      text: `Продавец: «Ролексы по 60, бери пачку. Туристы с фотиками берут за 150–250, если красиво рассказать». У тебя ${C.watches} шт.`,
      options: [
        { label: `Купить 5 часов за ${WATCH_PRICE}`, main: true, disabled: money() < WATCH_PRICE, fn: () => { if (pay(WATCH_PRICE)) { C.watches += 5; api.persist(); api.sfx.coin(); api.toast(`Часов в сумке: ${C.watches}`); } } },
        { label: "Уйти" },
      ],
    });
  }
  function sellWatch(n) {
    dutyCrime();
    n.done = true; C.watches--;
    if (Math.random() < 0.72) { const v = Math.round(randInt(150, 250) * sty()); C.cash += v; api.sfx.big(); api.toast(`Турист доволен, +${v}. Часов осталось ${C.watches}`); event("watch"); }
    else { addHeat(0.8); alertCops(18); api.sfx.hit(); api.toast("Турист понял, что это подделка, и зовёт полицию", 2000); }
    api.persist();
  }

  function blogger(n) {
    n.done = true;
    dialog({
      title: "Блогерша",
      text: "«Ой, снимешь меня? Чтобы свет красивый и пруд сзади. Я заплачу». Телефон последней модели уже у тебя в руках.",
      options: [
        { label: "Снять сторис", sub: `+${Math.round(120 * sty())}`, main: true, fn: () => { const v = Math.round(120 * sty()); C.cash += v; api.persist(); api.sfx.coin(); api.toast(`Сторис вышла огонь, +${v}`); event("story"); } },
        { label: "Снять и уйти с телефоном", sub: "хабар +300, но она заорёт", fn: () => {
          dutyCrime();
          C.goods += 300; n.hasBag = false; if (n.bag) n.bag.visible = false;
          addHeat(1.6); alertCops(30);
          n.state = "flee"; n.t = 3; n.dir = Math.atan2(-(n.x - P.x), -(n.z - P.z));
          api.persist(); api.sfx.big(); api.toast("Телефон твой. Беги", 1600); event("story");
        } },
        { label: "Отказаться" },
      ],
    });
  }

  const PROMO_N = 12;
  function openPromo() {
    dialog({
      title: "Промоутеры «Движа»",
      text: `«Раздай ${PROMO_N} флаеров за две минуты. По 15 за каждый и 150 сверху, если успеешь все. Сегодня в клубе все наши».`,
      options: [
        { label: "Взять флаеры", main: true, disabled: busy(), sub: busy() ? "сначала закончи другое дело" : "", fn: () => {
          shift = { kind: "promo", left: 120, given: 0, earned: 0 };
          for (const n of npcs) n.flyer = false;
          api.toast("Подходи к прохожим и давай флаер", 1800);
        } },
        { label: "Не сейчас" },
      ],
    });
  }
  function giveFlyer(n) {
    { const v = Math.round(15 * sty()); n.flyer = true; shift.given++; shift.earned += v; C.cash += v; } api.sfx.coin();
    if (shift.given >= PROMO_N) { C.cash += 150; endShift(`Флаеры розданы, +${fmt(shift.earned + 150)} с премией`); event("promo"); }
    api.persist();
  }

  const VALET_CARS = [
    { color: "#f2c230", shape: "lambo", value: 9000, name: "Ламба" },
    { color: "#1f1f24", shape: "gelik", value: 6000, name: "Гелик" },
    { color: "#e7e3da", shape: "porsche", value: 7500, name: "Порш" },
    { color: "#2b2d33", shape: "merin", value: 6500, name: "Мерин" },
  ];
  function openValet() {
    dialog({
      title: "Парковщик у ресторана",
      text: "Администратор: «Гости подъезжают на дорогих тачках. Отгони три на парковку за три минуты, 150 за каждую». Тачки дорогие. Бульдог на разборке за такую дал бы хорошо.",
      options: [
        { label: "Взять ключи", main: true, disabled: busy(), sub: busy() ? "сначала закончи другое дело" : "", fn: () => { shift = { kind: "valet", n: 0, left: 180, earned: 0 }; nextValet(); } },
        { label: "Не сейчас" },
      ],
    });
  }
  function nextValet() {
    const v = VALET_CARS[shift.n % VALET_CARS.length];
    const { g } = buildCar(v.color, false, v.shape);
    const car = { g, valet: true, value: v.value, speed: 17, open: true, x: P.x, z: P.z, dir: P.dir };
    enterCar(car);
    shift.car = car;
    const [i, j] = nearCell(2, 4);
    const [cx, cz] = blockCenter(i, j);
    shift.to = { x: cx + 8, z: cz + BLOCK / 2 + 1.7, ref: { name: "Парковка" } };
    api.toast(`${v.name} гостя. Гони на парковку, она на карте`, 1800);
  }

  function openGuard() {
    dialog({
      title: "Пост охраны",
      text: "Начальник охраны: «Воры лезут к особнякам каждую ночь. Поймаешь троих за две с половиной минуты, заплачу по 400». Полиции сюда без звонка не заезжают.",
      options: [
        { label: "Выйти на смену", main: true, disabled: heat >= 0.05 || busy(), sub: heat >= 0.05 ? "с розыском не возьмут" : busy() ? "сначала закончи другое дело" : "", fn: () => startCop(true) },
        { label: "Не сейчас" },
      ],
    });
  }

  // ───────── банды ─────────
  function angerGang(g, v) {
    C.gang[g].anger = Math.min(5, C.gang[g].anger + v);
    for (const n of npcs) if (n.gang === g && n.state !== "down") { n.state = "hunt"; n.cool = 0; }
  }

  function gangStop(n) {
    const g = n.gang, O = OWNERS[g], st = C.gang[g];
    const angry = st.anger > 0.5;
    const toll = Math.max(50, Math.round(C.cash * 0.3 + (angry ? st.anger * 250 : 0)));
    n.state = "walk"; n.cool = 12;
    dialog({
      title: O.gang,
      text: angry
        ? `${O.boss} передаёт привет. «Ты обнёс нашу точку. Гони ${fmt(toll)}, или ляжешь прямо тут».`
        : `«Опа, ты на нашей земле. Тут платят ${O.bossTo}. Гони ${fmt(toll)} и гуляй».`,
      options: [
        { label: `Отдать ${fmt(toll)}`, disabled: C.cash < toll, fn: () => { C.cash -= toll; st.paid = Date.now() + 180000; st.anger = 0; api.persist(); api.toast("Заплатил. Три минуты не тронут"); } },
        { label: "Драться", main: true, sub: "долби кнопку", fn: () => fight(n) },
        { label: "Свалить", sub: "побежит за тобой", fn: () => { n.cool = 1.5; n.state = "hunt"; } },
      ],
    });
  }

  function fight(n) {
    const g = n.gang, O = OWNERS[g];
    mash({ title: "Драка: " + O.gang, text: "Долби «Бей», пока шкала не дойдёт до конца.", quit: "Убежать",
      onWin: () => {
        const v = 80 + Math.floor(Math.random() * 180);
        C.cash += v; C.gang[g].beaten++; C.gang[g].anger = Math.min(5, C.gang[g].anger + 0.5);
        n.state = "down"; n.t = 40;
        addHeat(0.6); api.persist(); api.sfx.big();
        api.toast(`Уложил. Карманы его: +${fmt(v)}`, 1800);
        event("fight");
      },
      onFail: () => {
        const lost = Math.floor(C.cash * 0.5);
        C.cash -= lost; n.state = "walk"; n.cool = 20; api.persist(); api.sfx.hit();
        api.toast(`Отпинали и вытрясли ${fmt(lost)}`, 2000);
      },
    });
  }

  function alertCops(radius) {
    for (const n of npcs) if (n.cop && Math.hypot(n.x - P.x, n.z - P.z) < radius) { n.state = "chase"; n.cool = 0; }
  }
  function sendCars(k) {
    [...pcars].sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, k).forEach((pc) => { pc.state = "chase"; pc.cool = 0; });
  }

  // ───────── остановка копом ─────────
  function calm(cop) { cop.cool = 25; cop.state = cop.car ? "back" : "walk"; }
  function calmAll() {
    for (const n of npcs) if (n.cop && n.state === "chase") { n.state = "walk"; n.cool = 12; }
    for (const pc of pcars) if (pc.state === "chase") { pc.state = "back"; pc.cool = 12; }
  }
  function stopped(cop) {
    const notes = [];
    if (P.car?.taxi || P.car?.valet) { endShift("Смену сорвали"); notes.push("Смену сорвали."); }
    if (P.car?.own) exitCar(false);
    if (P.car) { exitCar(true); notes.push("Тачку забрали на штрафстоянку."); addHeat(0.5); }
    if (job?.gray) { job = null; notes.push("Серую посылку нашли и отобрали."); addHeat(1); }
    const checkOnly = heat < 0.5;
    const cash = C.cash;
    const bribe = Math.round(60 + heat * 90 + cash * 0.1);
    const lieChance = Math.max(0.1, 0.65 - heat * 0.12 + (cash < 100 ? 0.15 : 0));
    const bribeChance = Math.max(0.15, 0.9 - heat * 0.12);
    const jail = () => {
      const fine = Math.max(50, Math.round(save.coins * 0.1));
      const lost = C.cash, goods = C.goods;
      C.cash = 0; C.goods = 0; save.coins = Math.max(0, save.coins - fine); heat = 0; job = null; calmAll(); api.persist();
      if (ms && (missionRisky())) failMission("Тебя забрали в отделение.");
      say("Отделение", `Рябов забрал ${fmt(lost)} налика${goods ? " и весь хабар" : ""}, выписал штраф ${fmt(fine)} из сейфа. Отпустили утром.`);
      const st = nearest((m) => m.kind === "station");
      P.x = st.x + 2; P.z = st.z + 3; camX = P.x; camZ = P.z;
      updateChunks(true);
    };
    const free = (msg) => { heat = 0; calm(cop); calmAll(); api.persist(); api.toast(msg, 1800); event("stopfree"); };
    dialog({
      title: checkOnly ? "Проверка документов" : "Стоять, полиция",
      text: (checkOnly
        ? `Патрульный: «Документы. Что в карманах?» В кармане ${fmt(cash)}.`
        : `Майор Рябов: «Попался, курьер. Сам всё отдашь или поедем в отделение?» В кармане ${fmt(cash)}.`) + (notes.length ? " " + notes.join(" ") : ""),
      options: [
        ...(C.inv.envelope ? [{ label: "Отдать конверт", sub: `отпустят наверняка, конвертов ${C.inv.envelope}`, main: true, fn: () => { addItem("envelope", -1); free("Конверт взял. Свободен"); } }] : []),
        { label: `Отдать налик (${fmt(cash)})`, disabled: cash < 1, fn: () => { C.cash = 0; heat = 0; calm(cop); calmAll(); api.persist(); api.toast("Отдал всё, отпустили"); } },
        { label: `Сунуть взятку ${fmt(bribe)}`, sub: `шанс ${Math.round(bribeChance * 100)}%`, disabled: cash < bribe, fn: () => {
          C.cash -= bribe;
          if (Math.random() < bribeChance) free("Взял и отвернулся");
          else { api.toast("Взятку взял, а тебя всё равно забрал", 1800); jail(); }
        } },
        { label: "Наплести, что ты курьер", sub: `шанс ${Math.round(lieChance * 100)}%`, fn: () => {
          if (Math.random() < lieChance) free("Поверил. Иди, курьер");
          else jail();
        } },
        { label: "Рвануть", main: true, sub: "погоня: добеги до тайника с наликом", fn: () => {
          calm(cop);
          api.startChase(C.cash, (escaped, kept) => {
            if (escaped) { C.cash = kept; free("Ушёл от погони"); }
            else jail();
          });
        } },
      ],
    });
  }

  // ───────── пока тебя не было и пока ты тут ─────────
  function raid(b, st, share) {
    const reg = register(b);
    const lost = Math.floor(reg * share);
    if (lost > 0) st.last += (lost / bizRate(b, st)) * 60000;
    return lost;
  }
  function offlineEvents() {
    const away = (Date.now() - (C.lastSeen || Date.now())) / 3600000;
    const lines = [];
    for (const b of ALLBIZ) {
      const st = C.biz[b.id];
      if (!st) continue;
      const chance = Math.min(0.8, away * 0.12) * (1 - st.guard * 0.3);
      if (Math.random() < chance) {
        const lost = raid(b, st, 0.5);
        const who = OWNERS[GANGS[Math.floor(Math.random() * 2)]].gang;
        if (lost > 0) lines.push(`${b.name}: ${who} обнесли на ${fmt(lost)}`);
      }
    }
    C.lastSeen = Date.now();
    api.persist();
    if (lines.length) say("Пока тебя не было", "Лиса: " + lines.join(". ") + ". Найми охрану.");
  }

  // ───────── управление ─────────
  const joy = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
  ui.joy.addEventListener("pointerdown", (e) => {
    joy.id = e.pointerId; ui.joy.setPointerCapture(e.pointerId);
    const r = ui.joy.getBoundingClientRect();
    joy.x = r.left + r.width / 2; joy.y = r.top + r.height / 2;
    moveJoy(e);
  });
  const moveJoy = (e) => {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.x, dy = e.clientY - joy.y;
    const m = Math.hypot(dx, dy), max = 46;
    if (m > max) { dx *= max / m; dy *= max / m; }
    joy.dx = dx / max; joy.dy = dy / max;
    ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  ui.joy.addEventListener("pointermove", moveJoy);
  const endJoy = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.dx = joy.dy = 0; ui.knob.style.transform = ""; };
  ui.joy.addEventListener("pointerup", endJoy);
  ui.joy.addEventListener("pointercancel", endJoy);
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    if (!active || e.target instanceof HTMLInputElement) return;
    keys.add(e.key.toLowerCase());
    if ((e.key === "e" || e.key === "у" || e.key === "Enter") && action && !paused) action.fn();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  ui.act.addEventListener("click", () => { if (action && !paused) action.fn(); });

  // ───────── время суток и качество картинки ─────────
  // сутки в Москве идут 24 минуты: минута — час
  const gameHour = () => (C.settings.time === "day" ? 13 : C.settings.time === "night" ? 23.5 : C.settings.time === "evening" ? 19.6 : (Date.now() / 60000 + 10) % 24);
  const clockText = () => { const h = gameHour(); return `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`; };
  function applyGfx() {
    const q = C.settings.gfx;
    renderer.shadowMap.enabled = q !== "low";
    sun.castShadow = q !== "low";
    const size = q === "high" ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === "high" ? 1.75 : q === "mid" ? 1.3 : 1));
    scene.fog.far = q === "low" ? 150 : 210;
    scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; });
  }

  // ───────── телефон ─────────
  const sty = () => 1 + styleScore(C.wardrobe.wear) / 200;
  function news(text) {
    C.news.push([clockText(), text]);
    if (C.news.length > 40) C.news.splice(0, C.news.length - 40);
  }
  const bankLog = (t) => { C.bankLog.push(`${clockText()} · ${t}`); if (C.bankLog.length > 30) C.bankLog.splice(0, C.bankLog.length - 30); };
  function buyHouse(h) {
    if (C.houses[h.id] || !pay(h.price)) return false;
    C.houses[h.id] = { last: Date.now() }; api.persist(); refreshMarkers(); api.sfx.big();
    api.toast(`${h.name} теперь твой`, 2000);
    news(`Сделка дня: ${h.name} ушёл новому хозяину за ${fmt(h.price)}`);
    bankLog(`покупка: ${h.name}, −${fmt(h.price)}`);
    if (h.big) event("mansion");
    return true;
  }
  function collectRent(h) {
    const r = Math.floor(rent(h));
    if (r < 1) return;
    C.cash += r; C.houses[h.id].last = Date.now(); api.persist(); api.toast(`+${fmt(r)} налом`);
  }
  function sellHouse(h) {
    if (!C.houses[h.id]) return;
    collectRent(h);
    delete C.houses[h.id];
    const v = Math.round(h.price * 0.7);
    save.coins += v; api.persist(); refreshMarkers();
    api.toast(`Продано, +${fmt(v)} в сейф`, 1800);
    bankLog(`продажа: ${h.name}, +${fmt(v)}`);
  }
  function buyBiz(b) {
    if (C.biz[b.id] || foreign(b) || !pay(b.price)) return false;
    C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; api.persist(); refreshMarkers();
    api.toast("Бизнес твой", 1800); event("buy:" + b.id);
    news(`${b.name} сменил владельца`);
    bankLog(`покупка: ${b.name}, −${fmt(b.price)}`);
    return true;
  }
  function collectBiz(b, k = 1) {
    const st = C.biz[b.id], reg = register(b);
    if (!st || reg < 1) return;
    const v = Math.floor(reg * k);
    C.cash += v; st.last = Date.now(); api.persist(); api.toast(`+${fmt(v)} налом`);
  }
  function upgradeBiz(b) {
    const st = C.biz[b.id];
    const up = Math.round(b.price * 0.6 * st.lvl), reg = register(b);
    if (st.lvl >= 5 || !pay(up)) return;
    st.last = Date.now() - (reg / bizRate(b, { lvl: st.lvl + 1 })) * 60000;
    st.lvl++; api.persist(); api.toast("Бизнес расширен");
  }
  const rideColor = (r) => C.paint[r.id] || r.color;
  function buyCar(r) {
    if (C.garage.includes(r.id) || !pay(r.price)) return false;
    C.garage.push(r.id); C.ride = r.id; api.persist(); api.sfx.big();
    api.toast(`«${r.name}» твоя. Кнопка с машинкой вверху подаёт её`, 2400);
    news(`В Москве на одну «${r.name}» больше`);
    bankLog(`тачка «${r.name}», −${fmt(r.price)}`);
    return true;
  }
  function callCar() {
    if (P.car?.own) exitCar(false);
    if (P.car) { api.toast("Ты уже за рулём", 1200); return; }
    ownCarToggle();
  }
  function bank(v, fee, label) {
    if (v > 0) { v = Math.min(v, C.cash); const got = Math.floor(v * (1 - fee)); C.cash -= v; save.coins += got; bankLog(`${label}: +${fmt(got)}${fee ? `, комиссия ${fmt(v - got)}` : ""}`); }
    else { const w = Math.min(-v, save.coins); save.coins -= w; C.cash += w; bankLog(`${label}: ${fmt(w)}`); }
    api.persist(); api.sfx.coin();
  }
  // приехать к своему: телепорт, если не висит погоня
  function goTo(mk, name) {
    if (heat >= 2) { api.toast("С розыском так не выйдет, сначала оторвись", 1800); return; }
    if (P.car) exitCar(!P.car.own);
    teleport(mk.x, mk.z + 1.5);
    api.toast(name ? `Ты на месте: ${name}` : "Ты на месте", 1400);
  }
  function taxiBlocked() {
    const m = mission();
    if (heat >= 2) return "С розыском таксист тебя не повезёт. Сначала оторвись от копов.";
    if (shift) return "Ты на смене. Закончи её, потом вызывай такси.";
    if (m && ms && ["tail", "catch", "chase", "escape", "beat"].includes(m.type)) return "Сейчас не до такси: задание горит.";
    return "";
  }
  const taxiPrice = (x, z) => Math.round(40 + Math.hypot(x - P.x, z - P.z) * 0.05);
  const fade = $("#fade");
  function taxiRide(x, z, name, price) {
    if (taxiBlocked() || !pay(price)) return;
    paused = true;
    const { g } = buildCar("#ffd23f", false, "taxi");
    g.position.set(P.x + 3, 0, P.z); g.rotation.y = Math.PI / 2;
    api.toast("Такси подъехало", 1000);
    setTimeout(() => {
      hero.root.visible = false;
      fade.classList.add("on");
      setTimeout(() => {
        scene.remove(g);
        if (P.car) exitCar(!P.car.own);
        teleport(x, z + 1.5);
        g.position.set(P.x + 3, 0, P.z);
        scene.add(g);
        hero.root.visible = true;
        fade.classList.remove("on");
        paused = false; api.resetClock();
        C.stats.taxi = (C.stats.taxi || 0) + 1;
        bankLog(`такси до «${name}», −${fmt(price)}`);
        api.toast(`Приехали: ${name}`, 1600);
        setTimeout(() => scene.remove(g), 2500);
      }, 900);
    }, 900);
  }
  // одежда
  let lastChange = 0;
  function wear(id) {
    const it = ITEM_BY_ID.get(id);
    if (!it || !C.wardrobe.owned.includes(id)) return;
    C.wardrobe.wear[it.slot] = id;
    if (heat >= 0.5 && Date.now() - lastChange > 180000 && (it.slot === "top" || it.slot === "hat")) { lastChange = Date.now(); heat = Math.max(0, heat - 1); api.toast("Переоделся, копы потеряли приметы", 1600); }
    api.persist(); refreshHero();
  }
  function unwear(slot) { delete C.wardrobe.wear[slot]; api.persist(); refreshHero(); }
  function buyItem(it) {
    if (C.wardrobe.owned.includes(it.id) || !pay(it.price)) return false;
    C.wardrobe.owned.push(it.id);
    wear(it.id);
    api.sfx.coin();
    return true;
  }
  function outfit() {
    const W = C.wardrobe.wear, g = (s) => ITEM_BY_ID.get(W[s]);
    const top = g("top"), pants = g("pants"), shoes = g("shoes"), hat = g("hat"), gl = g("glasses"), ch = g("chain");
    return {
      top: top ? top.color : api.skinColor(), look: top ? top.look : "hoodie",
      pants: pants ? pants.color : "#2b2e36", shorts: pants?.look === "shorts",
      shoes: shoes ? shoes.color : "#17181b", boots: shoes?.look === "boots",
      hat: hat ? hat.look : top ? "none" : "beanie", hatColor: hat ? hat.color : "#1c1d21",
      glasses: gl ? gl.look : null, chain: !!ch,
    };
  }
  // фото: интерфейс прячется, камера отъезжает, тап возвращает
  let photo = false;
  function photoMode() {
    photo = true;
    ui.hud.classList.add("photo");
    api.toast("Режим фото. Нажми на экран, чтобы вернуться", 2000);
    setTimeout(() => window.addEventListener("pointerdown", () => { photo = false; ui.hud.classList.remove("photo"); }, { once: true }), 300);
  }
  const phone = createPhone({
    C, save, api, fmt, money, pay, markers, HOUSES, ALLBIZ, RIDES, DISTRICTS, GANGS, OWNERS, STORY, ITEMS,
    homeMarker, markerOf, districtName, rent, register, bizRate, foreign, safeCap, mission, addItem, clockText, applyGfx,
    homeLevel: () => HOME_LEVELS[C.home],
    setPaused: (v) => { paused = v; },
    heat: () => heat, setHeat: (v) => { heat = v; if (v < 0.5) calmAll(); },
    currentTarget, goTo, buyHouse, collectRent, sellHouse, buyBiz, collectBiz, upgradeBiz, buyCar, callCar, rideColor, bank,
    taxiBlocked, taxiPrice, taxiRide, wear, unwear, buyItem, photoMode,
    openBigMap, openInventory,
  });
  $("#c-phone-btn").addEventListener("click", () => { if (active && !paused) phone.open(); });

  // ───────── кадр ─────────
  let active = false;
  function enter() {
    active = true;
    ui.hud.hidden = false;
    updateChunks(true);
    applyGfx();
    refreshHero(); refreshMarkers(); updateHud();
    if (P.car) hero.root.visible = false;
    if (!C.intro) {
      C.intro = true; api.persist();
      let k = 0;
      const step = () => dialog({ title: k === 0 ? "Хапуга: Флешка" : "Хапуга", text: (k === 0 && storyReset ? "Сюжет новый, начинается с начала. Деньги, дома, бизнесы и тачки остаются твоими. " : "") + STORY_INTRO[k], options: [{ label: k < STORY_INTRO.length - 1 ? "Дальше" : "Погнали", main: true, fn: () => { k++; if (k < STORY_INTRO.length) step(); } }] });
      step();
    } else {
      offlineEvents();
      if (refund) { say("Москва", `Город вырос до всего центра Москвы. Старый частный сектор снесли, за твои дома там вернули ${fmt(refund)} в сейф. Новые дома и особняки ищи на Рублёвке, Остоженке и в Замоскворечье.`); refund = 0; }
    }
  }
  function leave() {
    active = false; ui.hud.hidden = true;
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    ui.dlg.hidden = true; paused = false;
    C.lastSeen = Date.now(); api.persist();
  }

  function collide(x, z, r) {
    const [ci, cj] = cellAt(x, z);
    const list = [...extraSolids];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = layout(ci + a, cj + b); for (const s of L.solids) list.push(s); }
    for (const s of list) {
      const cx = Math.max(s.x0, Math.min(x, s.x1)), cz = Math.max(s.z0, Math.min(z, s.z1));
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 0.0001) { x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
        else { const l = x - s.x0, rr = s.x1 - x, t = z - s.z0, b = s.z1 - z; const m = Math.min(l, rr, t, b); if (m === l) x = s.x0 - r; else if (m === rr) x = s.x1 + r; else if (m === t) z = s.z0 - r; else z = s.z1 + r; }
      }
    }
    const lim = HALF - 2;
    return [Math.max(-lim, Math.min(lim, x)), Math.max(-lim, Math.min(lim, z))];
  }
  const turn = (from, to, k) => { let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + d * k; };

  function updatePcar(pc, dt) {
    pc.cool = Math.max(0, pc.cool - dt);
    const dp = Math.hypot(P.x - pc.x, P.z - pc.z);
    const sees = shift?.kind !== "cop" && pc.cool <= 0 && ((heat >= 2 && dp < 16 + heat * 3) || (P.car && heat >= 1 && dp < 22));
    if (pc.state !== "chase" && sees) { pc.state = "chase"; api.toast("Мигалки за спиной", 1000); }
    if (pc.state === "chase") {
      if (dp > 45) { pc.state = "back"; return false; }
      const sp = Math.min(14.5, (P.car ? 11.5 : 8.6) + heat * 0.5);
      pc.dir = turn(pc.dir, Math.atan2(-(P.x - pc.x), -(P.z - pc.z)), Math.min(1, dt * 5));
      [pc.x, pc.z] = collide(pc.x - Math.sin(pc.dir) * sp * dt, pc.z - Math.cos(pc.dir) * sp * dt, 1.2);
      if (dp < 2.6) { stopped(pc); return true; }
      return false;
    }
    if (pc.state === "back") {
      // к ближайшему перекрёстку, потом снова патруль
      const k = Math.max(0, Math.min(N, Math.round((pc.x + HALF) / PITCH))), l = Math.max(0, Math.min(N, Math.round((pc.z + HALF) / PITCH)));
      const tx = nodePos(k), tz = nodePos(l), d = Math.hypot(tx - pc.x, tz - pc.z);
      if (d < 1) { pc.state = "patrol"; pc.a = pc.b = [k, l]; pc.t = 1; return false; }
      pc.dir = turn(pc.dir, Math.atan2(-(tx - pc.x), -(tz - pc.z)), Math.min(1, dt * 5));
      [pc.x, pc.z] = collide(pc.x - Math.sin(pc.dir) * 8 * dt, pc.z - Math.cos(pc.dir) * 8 * dt, 1.2);
      return false;
    }
    // патруль от перекрёстка к перекрёстку, по правой полосе
    if (pc.t >= 1) {
      const [k, l] = pc.b;
      let opts = [[k + 1, l], [k - 1, l], [k, l + 1], [k, l - 1]].filter((b) => roadOK(pc.b, b));
      if (opts.length > 1) opts = opts.filter(([a, b]) => !(a === pc.a[0] && b === pc.a[1]));
      pc.a = pc.b; pc.b = opts.length ? opts[Math.floor(Math.random() * opts.length)] : pc.b; pc.t = 0;
    }
    pc.t += (8 / PITCH) * dt;
    const ax = nodePos(pc.a[0]), az = nodePos(pc.a[1]), bx = nodePos(pc.b[0]), bz = nodePos(pc.b[1]);
    const ux = Math.sign(bx - ax), uz = Math.sign(bz - az);
    const t = Math.min(1, pc.t);
    pc.x = ax + (bx - ax) * t - uz * 2.6;
    pc.z = az + (bz - az) * t + ux * 2.6;
    pc.dir = turn(pc.dir, Math.atan2(-ux, -uz), Math.min(1, dt * 6));
    return false;
  }

  function update(dt) {
    if (paused) return;
    // ход: пешком или на угнанной тачке
    let mx = joy.dx, mz = joy.dy;
    if (keys.has("a") || keys.has("arrowleft") || keys.has("ф")) mx -= 1;
    if (keys.has("d") || keys.has("arrowright") || keys.has("в")) mx += 1;
    if (keys.has("w") || keys.has("arrowup") || keys.has("ц")) mz -= 1;
    if (keys.has("s") || keys.has("arrowdown") || keys.has("ы")) mz += 1;
    const m = Math.min(1, Math.hypot(mx, mz));
    P.moving = m > 0.08;
    if (P.moving) {
      const sp = P.car ? (P.car.speed || 15) * m : (3 + 4.6 * m) * (P.boost > 0 ? 1.5 : 1);
      const n = Math.hypot(mx, mz);
      [P.x, P.z] = collide(P.x + (mx / n) * sp * (P.car ? 1 : m) * dt, P.z + (mz / n) * sp * (P.car ? 1 : m) * dt, P.car ? 1.2 : 0.4);
      P.dir = turn(P.dir, Math.atan2(-mx, -mz), Math.min(1, dt * (P.car ? 7 : 12)));
      P.phase += dt * (4 + sp * 1.4);
    }

    updateChunks(false);
    const D = districtAt(P.x, P.z);
    if (D !== curD) {
      if (curD) api.toast(`${D.name}. ${D.tag}`, 2600);
      curD = D; ui.district.textContent = D.name;
    }

    if (P.boost > 0) P.boost -= dt;
    if (shift) { updateShift(dt); if (paused) return; }
    updateMission(dt);
    if (paused) return;
    // доставка
    if (job) {
      job.left -= dt;
      if (Math.hypot(P.x - job.to.x, P.z - job.to.z) < 2.6) {
        C.cash += job.pay; api.sfx.big(); api.toast(`Доставлено, +${fmt(job.pay)}`); job = null; api.persist(); event("courier");
      } else if (job.left <= 0) { api.toast("Опоздал, клиент отказался", 1800); job = null; }
    }

    // налёты банд на твои точки, пока ты в городе
    raidT -= dt;
    if (raidT <= 0) {
      raidT = 180 + Math.random() * 160;
      const mine = ALLBIZ.filter((b) => C.biz[b.id] && C.biz[b.id].guard < 3);
      if (mine.length) {
        const b = mine[Math.floor(Math.random() * mine.length)], st = C.biz[b.id];
        if (Math.random() > st.guard * 0.3) {
          const lost = raid(b, st, 0.4);
          if (lost > 0) { api.toast(`${OWNERS[GANGS[Math.floor(Math.random() * 2)]].gang} тряхнули «${b.name}» на ${fmt(lost)}. Найми охрану`, 2600); api.persist(); }
        }
      }
    }
    for (const g of GANGS) C.gang[g].anger = Math.max(0, C.gang[g].anger - dt / 150);

    let chased = false;
    action = null;
    let best = 99;
    const near = (d, a) => { if (d < best) { best = d; action = a; } };

    for (const pc of pcars) {
      if (pc.state !== "chase" && Math.hypot(pc.x - P.x, pc.z - P.z) > 300) resetPcar(pc);
      if (updatePcar(pc, dt)) return;
      if (pc.state === "chase") chased = true;
    }

    // прохожие, копы и банды
    for (const n of npcs) {
      n.cool = Math.max(0, n.cool - dt);
      const dp = Math.hypot(P.x - n.x, P.z - n.z);
      if (!n.gang && !n.thief && !n.goon && n.state !== "chase" && dp > 130) { respawnNpc(n); continue; }
      if (n.state === "down") { n.t -= dt; if (n.t <= 0) { n.state = "walk"; n.cool = 15; } continue; }
      if (n.cop && shift?.kind === "cop") { /* свой */ }
      else if (n.cop) {
        const sees = heat >= 1 && dp < 6 + heat * 3;
        if (n.state !== "chase" && sees && n.cool <= 0) { n.state = "chase"; api.toast("Стоять", 900); }
        if (n.state === "chase") {
          chased = true;
          if (dp > 26) { n.state = "walk"; }
          else {
            const sp = 6.4 + heat * 0.25;
            n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z));
            [n.x, n.z] = collide(n.x + ((P.x - n.x) / dp) * sp * dt, n.z + ((P.z - n.z) / dp) * sp * dt, 0.4);
            n.phase += dt * 14;
            if (dp < (P.car ? 2.2 : 1.3)) { n.state = "walk"; stopped(n); return; }
            continue;
          }
        }
        // случайная проверка документов, если ты рядом и при деньгах
        if (heat < 1 && !P.car && dp < 2.2 && n.cool <= 0 && C.cash > 150) {
          n.cool = 40;
          if (Math.random() < 0.35) { stopped(n); return; }
        }
      } else if (n.thief) {
        if (n.dead) continue;
        if (n.state === "rob") {
          let w = n.target;
          if (!w || !w.hasBag || w.state !== "walk") {
            w = null; let bd = 1e9;
            for (const o of npcs) if (o.bag && o.hasBag && o.state === "walk") { const d = Math.hypot(o.x - n.x, o.z - n.z); if (d < bd) { bd = d; w = o; } }
            n.target = w;
          }
          if (w) {
            const d = Math.hypot(w.x - n.x, w.z - n.z);
            if (d < 1) {
              w.hasBag = false; w.bag.visible = false; w.state = "flee"; w.t = 3; w.dir = n.dir;
              n.state = "run";
              if (dp < 40) api.toast("Вор вырвал сумку", 1200);
            } else {
              n.dir = Math.atan2(-(w.x - n.x), -(w.z - n.z));
              [n.x, n.z] = collide(n.x + ((w.x - n.x) / d) * 3.2 * dt, n.z + ((w.z - n.z) / d) * 3.2 * dt, 0.4);
            }
          }
          if (dp < 9) n.state = "run";
        } else {
          // убегает от игрока, немного петляя
          const a = Math.atan2(n.x - P.x, n.z - P.z) + Math.sin(n.phase * 0.15) * 0.6;
          const sp = dp < 20 ? 6.3 : 3;
          n.dir = Math.atan2(-Math.sin(a), -Math.cos(a));
          [n.x, n.z] = collide(n.x + Math.sin(a) * sp * dt, n.z + Math.cos(a) * sp * dt, 0.4);
        }
        n.phase += dt * 12;
        if (dp < 1.3) catchThief(n);
        continue;
      } else if (n.goon) {
        if (n.dead) continue;
        if (n.runner) {
          // убегает с добычей, петляя
          const a = Math.atan2(n.x - P.x, n.z - P.z) + Math.sin(n.phase * 0.12) * 0.7;
          const sp = dp < 22 ? 6.5 : 3.4;
          n.dir = Math.atan2(-Math.sin(a), -Math.cos(a));
          [n.x, n.z] = collide(n.x + Math.sin(a) * sp * dt, n.z + Math.cos(a) * sp * dt, 0.4);
          n.phase += dt * 12; n.state = "run";
          if (dp < 1.4 && !P.car) { n.dead = true; scene.remove(n.rig.root); completeMission(); return; }
          continue;
        }
        if (dp < 75 && n.cool <= 0 && !P.car) {
          n.state = "hunt";
          n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z));
          [n.x, n.z] = collide(n.x + ((P.x - n.x) / dp) * 5.3 * dt, n.z + ((P.z - n.z) / dp) * 5.3 * dt, 0.4);
          n.phase += dt * 12;
          if (dp < 1.4) { goonFight(n); return; }
          continue;
        }
        n.state = "walk";
      } else if (n.gang) {
        const st = C.gang[n.gang];
        const wants = !P.car && shift?.kind !== "cop" && n.cool <= 0 && ((st.anger > 0.5 && dp < 14) || (dp < 7 && C.cash >= 100 && Date.now() > st.paid));
        if (n.state === "walk" && wants) n.state = "hunt";
        if (n.state === "hunt") {
          if (dp > 22 || P.car) { n.state = "walk"; }
          else if (n.cool <= 0) {
            const sp = st.anger > 0.5 ? 6 : 4.6;
            n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z));
            [n.x, n.z] = collide(n.x + ((P.x - n.x) / dp) * sp * dt, n.z + ((P.z - n.z) / dp) * sp * dt, 0.4);
            n.phase += dt * 12;
            if (dp < 1.4) { gangStop(n); return; }
            continue;
          } else continue;
        }
        if (!P.car && dp < 1.9) near(dp, { label: "Наехать", fn: () => fight(n) });
      } else if (n.state === "flee") {
        n.t -= dt;
        n.x += -Math.sin(n.dir) * 5 * dt; // бежит туда, куда смотрит
        n.z += -Math.cos(n.dir) * 5 * dt;
        [n.x, n.z] = collide(n.x, n.z, 0.4);
        n.phase += dt * 14;
        if (n.t <= 0) { n.state = "walk"; }
        continue;
      }
      // ходьба вокруг квартала
      const nk = (n.k + n.cw + 4) % 4;
      const [tx, tz] = n.pts[nk];
      const dx = tx - n.x, dz = tz - n.z, dd = Math.hypot(dx, dz);
      if (dd < 0.3) n.k = nk;
      else {
        n.x += (dx / dd) * n.speed * dt; n.z += (dz / dd) * n.speed * dt;
        n.dir = Math.atan2(-dx, -dz);
      }
      n.phase += dt * n.speed * 4.5;
      if (n.bag && !n.hasBag) { n.t += dt; if (n.t > 60) { n.hasBag = true; n.bag.visible = true; n.t = 0; } }

      // карманка: со спины, близко
      if (n.bag && n.hasBag && !P.car && dp < 1.9) {
        const fx = -Math.sin(n.dir), fz = -Math.cos(n.dir);
        const behind = ((P.x - n.x) * fx + (P.z - n.z) * fz) / dp < -0.2;
        near(dp, { label: "Тянуть сумку", fn: () => pickpocket(n, behind) });
      }
      if (!P.car && dp < 2.2 && n.type === "walk") {
        if (shift?.kind === "promo" && !n.flyer) near(dp - 0.1, { label: "Дать флаер", fn: () => giveFlyer(n) });
        else if (!shift && n.role === "blogger" && !n.done) near(dp - 0.05, { label: "Снять сторис", fn: () => blogger(n) });
        else if (n.role === "tourist" && !n.done && C.watches > 0) near(dp - 0.05, { label: `Впарить часы (${C.watches})`, fn: () => sellWatch(n) });
      }
    }
    for (let k = npcs.length - 1; k >= 0; k--) if (npcs[k].dead) npcs.splice(k, 1);
    if (!chased) heat = Math.max(0, heat - dt * 0.05);

    // тачки
    if (P.car?.taxi) near(50, { label: "Закончить смену", fn: () => endShift(`Смена такси закрыта, заработал ${fmt(shift.earned)}`) });
    else if (P.car) {
      const ch = markerOf("chop");
      if (!P.car.own && Math.hypot(P.x - ch.x, P.z - ch.z) < 5) near(0, { label: "Сдать тачку", fn: chopCar });
      else if (P.car.valet) near(50, { label: "Бросить смену", fn: () => endShift(`Смена закрыта, заработал ${fmt(shift.earned)}`) });
      else near(50, { label: "Выйти из тачки", fn: () => exitCar(false) });
    } else {
      if (Math.random() < dt) for (const c of cars) if (Math.hypot(c.x - P.x, c.z - P.z) > 170) placeCar(c);
      for (const c of cars) {
        const d = Math.hypot(P.x - c.x, P.z - c.z);
        if (d < 2.8) near(d + 0.5, { label: c.open ? "Сесть в тачку" : `Угнать тачку (отмычек ${C.picks})`, fn: () => stealCar(c) });
      }
    }

    // круги
    for (const mk of markers) {
      if (mk.ring) mk.ring.rotation.z += dt;
      if (P.car) continue;
      const d = Math.hypot(P.x - mk.x, P.z - mk.z);
      if (d >= 1.8) continue;
      if (mk.kind === "home") near(d, { label: "Зайти домой", fn: openHome });
      else if (mk.kind === "biz") near(d, { label: mk.ref.name, fn: () => openBiz(mk.ref) });
      else if (mk.kind === "shop") near(d, { label: mk.ref.name, fn: () => openShop(mk.ref) });
      else if (mk.kind === "station") near(d, { label: "Отделение", fn: openStation });
      else if (mk.kind === "depot") near(d, { label: "Доставка", fn: openDepot });
      else if (mk.kind === "chop") near(d, { label: "Разборка", fn: openChop });
      else if (mk.kind === "taxi") near(d, { label: "Такси", fn: openTaxi });
      else if (mk.kind === "house") near(d, { label: mk.ref.name, fn: () => openPrivate(mk.ref) });
      else if (mk.kind === "metro") near(d, { label: mk.ref.name, fn: () => openMetro(mk) });
      else if (mk.kind === "watches") near(d, { label: "Лоток с часами", fn: openWatches });
      else if (mk.kind === "valet") near(d, { label: "Парковщик", fn: openValet });
      else if (mk.kind === "promo") near(d, { label: "Промоутеры", fn: openPromo });
      else if (mk.kind === "guard") near(d, { label: "Пост охраны", fn: openGuard });
    }
    if (Math.random() < dt) refreshMarkers(); // магазины открываются сами
    updateHud();
  }

  function pickpocket(n, behind) {
    dutyCrime();
    if (behind && Math.random() < 0.9) {
      const v = 15 + Math.floor(Math.random() * 45) + Math.floor(heat * 10);
      C.cash += v; n.hasBag = false; n.bag.visible = false; n.t = 0; C.stats.pockets = (C.stats.pockets || 0) + 1;
      const phone = Math.random() < 0.3 ? 60 + Math.floor(Math.random() * 90) : 0;
      if (Math.random() < 0.12) { const it = Math.random() < 0.6 ? "energy" : "cap"; addItem(it); setTimeout(() => api.toast(`В сумке нашёлся: ${ITEMS[it].name}`, 1600), 1300); }
      C.goods += phone;
      addHeat(0.8);
      api.sfx.big(); api.toast(`Чистая работа +${v}` + (phone ? `, телефон в хабар +${phone}` : ""));
      api.persist();
      event("pickpocket");
    } else {
      addHeat(1.4);
      api.sfx.hit(); api.toast("Спалился, орёт на всю улицу", 1600);
      alertCops(30);
    }
    n.state = "flee"; n.t = 3; n.dir = Math.atan2(-(n.x - P.x), -(n.z - P.z));
  }

  // ───────── цель: столб света и кружок на карте ─────────
  function currentTarget() {
    if (shift?.kind === "post") return shift.stops[shift.i];
    if (shift?.kind === "taxi") return shift.stage === "pickup" ? shift.from : shift.to;
    if (shift?.kind === "valet") return shift.to;
    if (shift) return null;
    if (job) return job.to;
    const m = mission();
    if (!m) return null;
    if (ms?.runner) return ms.runner;
    if (ms?.car) return ms.car;
    if (ms?.crate) return ms.crate;
    if (m.type === "beat" || m.type === "escape" || m.type === "cash") return null;
    return m.target ? markerOf(m.target) : null;
  }
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.28, depthWrite: false }));
  scene.add(beacon);

  // ───────── карта ─────────
  const RADAR = 150; // метров от игрока до края мини-карты
  const shade = (hex, k) => { const v = parseInt(hex.slice(1), 16); return `rgb(${((v >> 16) * k) | 0},${(((v >> 8) & 255) * k) | 0},${((v & 255) * k) | 0})`; };
  const dimCols = DISTRICTS.map((d) => shade(d.map, 0.55));
  const cellColor = (cell) => cell.kind === "water" ? "#2f6fa8" : cell.kind === "park" || cell.kind === "forest" || cell.kind === "pond" ? "#3f7a35"
    : cell.kind === "kremlin" ? "#b3433a" : cell.kind === "plaza" ? "#8f6f62" : dimCols[cell.d];
  function drawMap(now) {
    const c = mapCtx, S = ui.map.width, k = S / 2 / RADAR;
    const mx = (x) => S / 2 + (x - P.x) * k, mz = (z) => S / 2 + (z - P.z) * k;
    c.fillStyle = "#26272d";
    c.fillRect(0, 0, S, S);
    const [pi, pj] = cellAt(P.x, P.z), r = Math.ceil(RADAR / PITCH) + 1;
    for (let i = pi - r; i <= pi + r; i++) for (let j = pj - r; j <= pj + r; j++) {
      if (!inMap(i, j)) continue;
      const cell = W.at(i, j), [cx, cz] = blockCenter(i, j), s = cell.kind === "water" ? PITCH : BLOCK;
      c.fillStyle = cellColor(cell);
      c.fillRect(mx(cx - s / 2), mz(cz - s / 2), s * k + 0.6, s * k + 0.6);
    }
    for (const m of markers) {
      if (Math.abs(m.x - P.x) > RADAR + 6 || Math.abs(m.z - P.z) > RADAR + 6) continue;
      c.fillStyle = m.color || "#fff";
      c.fillRect(mx(m.x) - 5, mz(m.z) - 5, 10, 10);
    }
    for (const n of npcs) {
      if (!n.cop && !n.gang && !n.thief && !n.goon) continue;
      if (n.dead || (n.goon && n.state === "down")) continue;
      c.fillStyle = n.cop ? "#5b8cff" : n.thief ? "#ff9a2f" : n.runner ? "#ffd23f" : n.goon ? "#f4f1ea" : OWNERS[n.gang].dot;
      c.fillRect(mx(n.x) - 3, mz(n.z) - 3, 6, 6);
    }
    for (const pc of pcars) {
      c.fillStyle = Math.floor(now / 200) % 2 && pc.state === "chase" ? "#ff4140" : "#5b8cff";
      c.fillRect(mx(pc.x) - 6, mz(pc.z) - 6, 12, 12);
    }
    const target = currentTarget();
    if (target) {
      const tx = mx(target.x), tz = mz(target.z);
      c.strokeStyle = "#ffb23f"; c.fillStyle = "#ffb23f"; c.lineWidth = 4;
      if (tx > 8 && tx < S - 8 && tz > 8 && tz < S - 8) {
        if (Math.floor(now / 350) % 2) { c.beginPath(); c.arc(tx, tz, 13, 0, Math.PI * 2); c.stroke(); }
      } else {
        // цель далеко: стрелка у края
        const a = Math.atan2(tz - S / 2, tx - S / 2), R = S / 2 - 14;
        c.save();
        c.translate(S / 2 + Math.cos(a) * R, S / 2 + Math.sin(a) * R);
        c.rotate(a);
        c.beginPath(); c.moveTo(12, 0); c.lineTo(-8, -9); c.lineTo(-8, 9); c.closePath(); c.fill();
        c.restore();
      }
    }
    c.save();
    c.translate(S / 2, S / 2);
    c.rotate(-P.dir);
    c.fillStyle = "#ffffff";
    c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 8); c.lineTo(-7, 8); c.closePath(); c.fill();
    c.restore();
  }

  // большая карта по тапу на мини-карту: район вокруг тебя или вся Москва
  const SHORT = { kremlin: "Кремль", yakimanka: "Якиманка", city: "Сити", chistye: "Чистые пруды", meshchansky: "Мещанский", kitay: "Китай-город" };
  const LABEL_DY = { patriki: -10, tverskaya: 10, kitay: 10, chistye: -8, arbat: 6 };
  let bigBase = null;
  function bigMapBase() {
    if (bigBase) return bigBase;
    const S = 8, cv = document.createElement("canvas");
    cv.width = cv.height = N * S;
    const g = cv.getContext("2d");
    g.fillStyle = "#26272d";
    g.fillRect(0, 0, cv.width, cv.height);
    for (const cell of W.cells) {
      g.fillStyle = cell.kind === "water" || cell.kind === "park" || cell.kind === "forest" || cell.kind === "pond" || cell.kind === "kremlin" ? cellColor(cell) : shade(DISTRICTS[cell.d].map, 0.8);
      const s = cell.kind === "water" ? S : S - 2;
      g.fillRect(cell.i * S, cell.j * S, s, s);
    }
    bigBase = cv;
    return cv;
  }
  function openBigMap(whole = false) {
    const base = bigMapBase(), S = 8;
    // окно: 36 кварталов вокруг игрока или вся карта
    const [pi, pj] = cellAt(P.x, P.z);
    const span = whole ? N : 36;
    const i0 = whole ? 0 : Math.max(0, Math.min(N - span, pi - span / 2)), j0 = whole ? 0 : Math.max(0, Math.min(N - span, pj - span / 2));
    const out = 480, k = out / (span * S);
    const cv = document.createElement("canvas");
    cv.width = cv.height = out;
    cv.className = "bigmap";
    const g = cv.getContext("2d");
    g.drawImage(base, i0 * S, j0 * S, span * S, span * S, 0, 0, out, out);
    const to = (v, o) => (((v + HALF) / PITCH - o) * S) * k;
    g.font = `${whole ? 17 : 19}px "Russo One", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,0.8)"; g.fillStyle = "#ffffff";
    for (const d of DISTRICTS) {
      if (whole && d.w < 1 && d.id !== "city") continue; // мелкие районы на всей карте не подписываем
      const name = whole ? (SHORT[d.id] || d.name) : d.name.split(" и ")[0];
      const x = (d.seed[0] + 0.5 - i0) * S * k, y = (d.seed[1] + 0.5 - j0) * S * k + (LABEL_DY[d.id] || 0) * (whole ? 1 : 1.6);
      if (x < -20 || y < -10 || x > out + 20 || y > out + 10) continue;
      const cx = Math.max(50, Math.min(out - 50, x));
      g.strokeText(name, cx, y); g.fillText(name, cx, y);
    }
    for (const m of markers) {
      const mine = m.kind === "home" || ringKind(m) === "mine";
      if (m.kind !== "metro" && !mine) continue;
      g.fillStyle = mine ? "#ffb23f" : "#e8453c";
      const r = whole ? 4 : 6;
      g.fillRect(to(m.x, i0) - r, to(m.z, j0) - r, r * 2, r * 2);
    }
    const t = currentTarget();
    if (t) { g.strokeStyle = "#ffb23f"; g.lineWidth = 4; g.beginPath(); g.arc(to(t.x, i0), to(t.z, j0), 12, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = "#ffffff"; g.strokeStyle = "#000000"; g.lineWidth = 3;
    g.beginPath(); g.arc(to(P.x, i0), to(P.z, j0), 8, 0, Math.PI * 2); g.fill(); g.stroke();
    dialog({
      title: whole ? "Вся Москва" : "Москва рядом с тобой",
      text: "Белая точка — ты. Красные — метро, жёлтые — твоё, кружок — цель.",
      body: cv,
      options: [
        { label: whole ? "Ближе" : "Вся Москва", fn: () => openBigMap(!whole) },
        { label: "Закрыть", main: true },
      ],
    });
  }
  ui.map.addEventListener("click", () => { if (active && !paused) openBigMap(); });

  function render(now) {
    camX += (P.x - camX) * 0.12; camZ += (P.z - camZ) * 0.12;
    // камера под 45°, чтобы видно было фасады; на тачке выше и дальше
    const hgt = (P.car ? 22 + Math.max(0, (P.car.speed || 15) - 15) * 0.6 : 15) * (photo ? 1.7 : 1);
    const back = hgt * (P.car ? 0.95 : 1.05);
    camera.position.set(camX, hgt, camZ + back);
    camera.lookAt(camX, 1, camZ - 2);
    cutAt.value.set(camX, (hgt / back) * 0.62, camZ);
    art.setTime(gameHour(), camX, camZ);
    MAT.water.map.offset.set((now * 0.000015) % 1, (now * 0.00001) % 1);

    hero.root.position.set(P.x, 0, P.z);
    hero.root.rotation.y = P.dir;
    pose(hero, P.phase, false, false, Math.min(1.4, C.cash / 1500));
    if (!P.moving) { hero.legs.forEach((l) => (l.rotation.x = 0)); hero.arms.forEach((a) => (a.rotation.x = 0)); }
    if (P.car) { P.car.x = P.x; P.car.z = P.z; P.car.dir = P.dir; P.car.g.position.set(P.x, 0, P.z); P.car.g.rotation.y = P.dir; }
    for (const c of cars) { c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.dir; }
    const blink = Math.floor(now / 160) % 2;
    for (const pc of pcars) {
      pc.g.position.set(pc.x, 0, pc.z);
      pc.g.rotation.y = pc.dir;
      const on = pc.state === "chase";
      pc.lights[0].emissiveIntensity = on ? (blink ? 3 : 0.2) : 0.5;
      pc.lights[1].emissiveIntensity = on ? (blink ? 0.2 : 3) : 0.5;
    }
    for (const n of npcs) {
      n.rig.root.position.set(n.x, n.state === "down" ? 0.25 : 0, n.z);
      n.rig.root.rotation.set(n.state === "down" ? -Math.PI / 2 : 0, n.dir, 0);
      pose(n.rig, n.phase, false, false, 0);
      if ((n.cop && n.state === "chase") || ((n.gang || n.goon) && n.state === "hunt") || ((n.thief || n.runner) && n.state === "run")) n.rig.arms[0].rotation.x = 1.5;
    }
    const tg = currentTarget();
    beacon.visible = !!tg;
    if (tg) beacon.position.set(tg.x, 20, tg.z);
    renderer.render(scene, camera);
    drawMap(now);
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.fov = w < h ? 62 : 45;
    camera.updateProjectionMatrix();
  }

  rebuildHome();
  refreshMarkers();

  return {
    enter, leave, update, render, resize,
    get active() { return active; },
    resetHero: refreshHero,
    _dbg: { renderer, phone, get ms() { return ms; }, mission, startMission, completeMission, addItem, useItem, openInventory, openGear, STORY, P, npcs, HOUSES, W, teleport, openMetro, openBigMap, markerOf, chunks, get curD() { return curD; }, openDealer, ownCarToggle, get shift() { return shift; }, startCop, startPost, startTaxi, pcars, cars, markers, enterCar, winFight: (n) => { n.state = "down"; n.t = 40; C.gang[n.gang].beaten++; event("fight"); }, setHeat: (v) => { heat = v; }, get heat() { return heat; }, C, get job() { return job; }, get action() { return action; } },
  };
}
