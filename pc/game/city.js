// Город: настоящий центр Москвы по данным OpenStreetMap (geo.js, citymesh.js). Районы, река, Кремль, метро,
// копы пешком и на машинах, банды, дом, бизнесы, налёты, угон, доставка, работы и скупка хабара.
// 3D берётся из render3d.js (kit), погоня — это забег из game.js (api.startChase).
// Мир грузится тайлами 200 м вокруг игрока, дальние выгружаются. Люди ходят по тротуарам, машины ездят по полосам.

import { createPost, PRESETS } from "./post.js";
import { createSun } from "./light.js";
import { createThings } from "./things.js";
import { seasonOf, holidays } from "./season.js";
import { createFall } from "./fall.js";
import { createFrost } from "./frost.js";
import { createDrifts } from "./drifts.js";
import { createRamps } from "./ramps.js";
import { createRampart } from "./rampart.js";
import { createSight } from "./sight.js";
import { createProbe } from "./probe.js";
import { createNeon } from "./neon.js";
import { createHub, HUB } from "./hub.js";
import { createBots } from "./bots.js";
import { createMeters } from "./meters.js";
import { createMapView, glyph, signIcon } from "./mapview.js";
import { createHud, gesture, calm as quiet } from "./hud.js";
import { createBinds } from "./binds.js";
import { createZap } from "./zap.js";
import { createKnock } from "./knock.js";
import { createCrash } from "./crash.js";
import { createHunt } from "./hunt.js";
import { createFx } from "./fx.js";
import { createSmash } from "./smash.js";
import { createFalls } from "./falls.js";
import { createSpoils } from "./spoils.js";
import { createSalon } from "./salon.js";
import { createItems, nameOf, WEAPONS } from "./items.js";
import { createBag } from "./bag.js";
import { createMasks } from "./masks.js";
import { createGuns } from "./guns.js";
import { createShops, shopCat } from "./shopint.js";
import { createMarket } from "./market.js";
import { STORY, STORY_INTRO, ITEMS } from "./story.js";
import { createArt } from "./cityart.js";
import { createPhone } from "./phone.js";
import { ITEM_BY_ID, styleScore } from "./fashion.js";
import { DISTRICTS, DI, buildMarkers, ihash } from "./world.js";
import { loadGeo } from "./geo.js";
import { createMesher } from "./citymesh.js";
import { patchGeo, createPirogovka, addRealPlaces } from "./pirogovka.js";
import { createInteriors } from "./interior.js";
import { openFitting, createShots } from "./fitting.js";
import { createArmory } from "./armory.js";
import { tuneOf } from "./tuning.js";
import { modelOf } from "./fashion.js";
import { neonOf, createSigns } from "./signs.js";
import { GOOGLE_KEY } from "./google-key.js";
import { createLife, TURF_FOR, RANKS, SKILLS, SKILL_XP, CREW } from "./life.js";
import { createCrowd } from "./crowd.js";
import { createExtras } from "./extras.js";
import { createEcon } from "./econ.js";
import { createAtm } from "./atm.js";
import { createStation, stationFacade } from "./station.js";
import { createDots } from "./dots.js";
import { canvasTex } from "./props.js";
import { createOnline } from "./online.js";
import { createGive } from "./give.js";
import { createLan } from "./lan.js";
import { keyOf } from "./keys.js";
import { createForest } from "./forest.js";
import { solo } from "./slim.js";
import { createLandmarks } from "./landmarks.js";
import { createStreet } from "./street.js";
import { createFestive } from "./festive.js";
import { createStucco, FRONT } from "./stucco.js";
import { createUnder } from "./under.js";
import { createIconic } from "./iconic.js";
import { createWalk } from "./walk.js";
import { createMonuments } from "./monuments.js";
import { createNightMap } from "./nightmap.js";
import { createChores, finish } from "./chores.js";
import { createGrass } from "./grass.js";
import { createSignals } from "./signals.js";
import { createCockpit } from "./cockpit.js";
import { createBikes } from "./bikes.js";
import { createFlex } from "./flex.js";
import { lookOf as carLook } from "./carlook.js";
const grab = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* мышь уже захвачена игрой */ } };

const $ = (s) => document.querySelector(s);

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
  sport: { boss: "Бульдог", bossTo: "Бульдогу", gang: "Спортики", top: "#7c1f22", pants: "#7c1f22", turf: ["kiosk", "auto", "barber", "chop", "jewelry"], dot: "#ff5a4f" },
  jackal: { boss: "Жека Шакал", bossTo: "Жеке Шакалу", gang: "Шакалы", top: "#46265f", pants: "#1b1b1f", turf: ["laundry", "casino", "hotel", "depot", "exchange"], dot: "#c084ff" },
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
  work: "#b98cff", rival: "#ff3fa4", market: "#c77dff",
};
const THIEF_PAY = 180;

// свои тачки: speed в метрах в секунду (угнанная едет 15, полиция до 14.5).
// У каждой своя форма: длина L, ширина Wd, высота кузова H, клиренс gc, кабина [длина, высота, сдвиг, скос спереди, скос сзади],
// колёса wr, клин капота wedge и детали: спойлер, багажник, кенгурятник, запаска, хром, крыша другого цвета, кузов пикапа
export const RIDES = [
  { id: "kopeyka", name: "Копейка", price: 900, speed: 11.5, color: "#8a2d2d", L: 4.1, Wd: 1.62, H: 0.62, gc: 0.22, cab: [2.0, 0.6, 0.15, 0.12, 0.1], wr: 0.3, chrome: true, tag: "старая, но своя" },
  { id: "diga", name: "Дига", price: 1500, speed: 12.5, color: "#d8d2c2", L: 4.0, Wd: 1.65, H: 0.66, gc: 0.22, cab: [1.9, 0.62, 0.05, 0.3, 0.12], wr: 0.3, tag: "на ней все начинали" },
  { id: "niva", name: "Нива", price: 3500, speed: 13, color: "#2f5f3a", L: 3.7, Wd: 1.7, H: 0.78, gc: 0.38, cab: [2.0, 0.72, 0.25, 0.15, 0.05], wr: 0.38, rack: true, spare: true, tag: "проедет где угодно" },
  { id: "solaris", name: "Солярис", price: 5000, speed: 14, color: "#e7e3da", L: 4.3, Wd: 1.72, H: 0.66, gc: 0.2, cab: [2.1, 0.6, 0.15, 0.4, 0.35], wr: 0.32, tag: "такси на минималках" },
  { id: "sedan", name: "Седан", price: 6000, speed: 15, color: "#2a6fd6", L: 4.4, Wd: 1.8, H: 0.68, gc: 0.2, cab: [2.2, 0.6, 0.2, 0.35, 0.3], wr: 0.34, tag: "без лишнего" },
  { id: "mini", name: "Мини", price: 9000, speed: 15.5, color: "#2a9d4a", L: 3.6, Wd: 1.72, H: 0.64, gc: 0.18, cab: [2.0, 0.6, 0.15, 0.2, 0.12], wr: 0.32, roof: "#f4f1ea", stripes: true, tag: "белая крыша и полосы" },
  { id: "camry", name: "Камри", price: 12000, speed: 16, color: "#1f1f24", L: 4.85, Wd: 1.84, H: 0.68, gc: 0.2, cab: [2.3, 0.6, 0.25, 0.45, 0.4], wr: 0.35, chrome: true, tag: "три с половиной" },
  { id: "bmw", name: "Бэха", price: 18000, speed: 18.5, color: "#2b3f6b", L: 4.7, Wd: 1.84, H: 0.64, gc: 0.17, cab: [2.1, 0.58, 0.3, 0.45, 0.35], wr: 0.36, spoiler: "lip", tag: "низкая, злая" },
  { id: "pickup", name: "Пикап", price: 22000, speed: 16, color: "#b0413a", L: 5.2, Wd: 1.9, H: 0.82, gc: 0.4, cab: [1.9, 0.72, -0.9, 0.3, 0.05], wr: 0.42, bed: true, bull: true, tag: "кузов для хабара" },
  { id: "tesla", name: "Тесла", price: 38000, speed: 23, color: "#f4f4f4", L: 4.7, Wd: 1.86, H: 0.62, gc: 0.16, cab: [2.6, 0.6, 0.1, 0.6, 0.55], wr: 0.35, glassRoof: true, noGrille: true, tag: "тихая и быстрая" },
  { id: "gelik", name: "Гелик", price: 45000, speed: 19.5, color: "#2f3a2f", L: 4.6, Wd: 1.9, H: 0.95, gc: 0.38, cab: [2.6, 0.85, 0.2, 0.05, 0.02], wr: 0.4, spare: true, chrome: true, boxy: true, tag: "квадратный, как надо" },
  { id: "kruzak", name: "Крузак", price: 55000, speed: 17.5, color: "#e9e4d8", L: 4.95, Wd: 1.96, H: 0.92, gc: 0.36, cab: [2.8, 0.8, 0.15, 0.3, 0.12], wr: 0.4, rack: true, chrome: true, tag: "двести, без пробега" },
  { id: "merin", name: "Мерин", price: 70000, speed: 21.5, color: "#2b2d33", L: 5.1, Wd: 1.9, H: 0.68, gc: 0.18, cab: [2.5, 0.62, 0.3, 0.5, 0.45], wr: 0.37, chrome: true, tag: "S-класс" },
  { id: "porsche", name: "Порш", price: 95000, speed: 26, color: "#c8352e", L: 4.5, Wd: 1.85, H: 0.55, gc: 0.13, cab: [2.0, 0.5, 0.4, 0.6, 0.9], wr: 0.36, wedge: 0.15, spoiler: "duck", tag: "911, классика" },
  { id: "lambo", name: "Ламба", price: 150000, speed: 30, color: "#f2c230", L: 4.7, Wd: 2.0, H: 0.5, gc: 0.12, cab: [1.9, 0.48, 0.2, 0.9, 0.5], wr: 0.38, wedge: 0.3, spoiler: "wing", tag: "клин и крыло" },
  { id: "urus", name: "Урус", price: 180000, speed: 26, color: "#f2a33a", L: 5.1, Wd: 2.0, H: 0.8, gc: 0.28, cab: [2.5, 0.66, 0.3, 0.7, 0.7], wr: 0.42, wedge: 0.2, tag: "кроссовер с характером" },
  { id: "ferrari", name: "Феррари", price: 220000, speed: 32, color: "#d42a2a", L: 4.6, Wd: 1.98, H: 0.5, gc: 0.12, cab: [1.8, 0.48, 0.5, 0.75, 0.65], wr: 0.37, wedge: 0.25, spoiler: "lip", stripes: true, tag: "красная, итальянская" },
  { id: "rolls", name: "Роллс", price: 300000, speed: 22.5, color: "#3a3355", L: 5.6, Wd: 2.0, H: 0.8, gc: 0.2, cab: [2.6, 0.66, 0.5, 0.3, 0.3], wr: 0.42, chrome: true, roof: "#e9e4d8", bigGrille: true, tag: "двери против хода" },
  { id: "maybach", name: "Майбах", price: 350000, speed: 23.5, color: "#1b1b1f", L: 5.5, Wd: 1.98, H: 0.72, gc: 0.18, cab: [2.8, 0.62, 0.4, 0.45, 0.4], wr: 0.4, chrome: true, roof: "#b9b9c0", tag: "чёрно-серебряный" },
  { id: "bugatti", name: "Бугатти", price: 400000, speed: 36, color: "#1d3f9e", L: 4.6, Wd: 2.02, H: 0.52, gc: 0.12, cab: [2.0, 0.5, 0.3, 0.8, 0.6], wr: 0.39, wedge: 0.22, roof: "#121318", spoiler: "wing", tag: "быстрее всех в Москве" },
];
export const CAR_SPECS = Object.fromEntries(RIDES.map((r) => [r.id, r]));
CAR_SPECS.police = { ...CAR_SPECS.sedan, id: "police" };
CAR_SPECS.taxi = { ...CAR_SPECS.solaris, id: "taxi", taxi: true };

// ───────── мир ─────────
// сюжетные точки стоят в Таганке у настоящих домов (world.js раскладывает их по входам зданий)
const FIXED = [
  { kind: "home", id: "home", ref: { name: "Дом" } },
  ...BUSINESSES.map((b) => ({ kind: "biz", id: b.id, ref: b })),
  ...SHOPS.map((s) => ({ kind: "shop", id: s.id, ref: s })),
  ...PLACES.map((p) => ({ kind: p.kind, id: p.id, ref: p })),
  { kind: "taxi", id: "taxi", ref: { name: "Стоянка такси" } },
];

export async function createCity(kit, api) {
  const { THREE, renderer, makeHuman, pose, setBag, facadeMat, colorMat, M, boxUV, CELLS, TX, crowdKit, cars3d } = kit;
  kit.HUM.setEnv?.(cars3d.envMap); cars3d.onEnv?.((e) => kit.HUM.setEnv?.(e)); // очки и цепи блестят тем же небом, что и машины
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
  // слабый телефон начинает со средней графики, дальше игра сама следит за кадрами (autoGfx)
  C.settings = Object.assign({ time: "auto", gfx: "high" }, C.settings || {});
  C.settings.gfxAuto ??= C.settings.gfx !== "low";
  C.wardrobe = Object.assign({ owned: [], wear: {} }, C.wardrobe || {});
  C.wardrobe.body = Object.assign({ skin: "#e2b48f", hair: "#3a2516", hairStyle: "short", beard: false }, C.wardrobe.body || {});
  // новая внешность по умолчанию тем, кто старую не трогал
  if (!C.flags.lookV2) { C.flags.lookV2 = 1; const b = C.wardrobe.body; if (b.hairStyle === "short" && b.hair === "#3a2516") { b.hairStyle = "knot"; b.hair = "#1b1410"; } }
  if (!C.flags.lookV3) { C.flags.lookV3 = 1; const b = C.wardrobe.body; if (b.hairStyle === "knot" && b.hair === "#1b1410") b.hair = "#5f3420"; }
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

  // ───────── данные карты ─────────
  const load = (k, t) => api.load?.(k, t); load(0.12, "Загружаю карту Москвы");
  const G = await loadGeo("map/"); load(0.3, "Расставляю дома");
  patchGeo(G); // Малая Пироговская вручную: дома, ширина улицы, машины у тротуаров
  const markers = buildMarkers(G, FIXED);
  addRealPlaces(markers, DISTRICTS[DI.khamovniki], DI.khamovniki); // «Магнит», «36,6», «Кофемания» и другие — у своих дверей
  for (const m of markers) m.ring = null;
  const ALLBIZ = markers.filter((m) => m.kind === "biz").map((m) => m.ref);
  const HOUSES = markers.filter((m) => m.kind === "house").map((m) => m.ref);
  const districtAt = (x, z) => DISTRICTS[G.districtIdx(x, z)] || DISTRICTS[DI.taganka];

  // ───────── сцена ─────────
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 420);
  TX.setQuality(C.settings.gfx);
  let crash = null, fx = null, smash = null, falls = null, zap = null, flex = null;
  const art = createArt(THREE, renderer, scene, TX);
  let season = seasonOf(C.settings); art.setSeason(season); crowdKit?.setWinter?.(season.winter);
  // ночной свет: ближние фонари светят по-настоящему, у тачки фары.
  // Источников всегда одно и то же число, днём они просто гаснут, чтобы шейдеры не пересобирались.
  const neon = createNeon(THREE, TX);
  const signs = createSigns(THREE, scene, neon); signs.hooks.icon = signIcon;
  const LAMP_N = 6;
  const lampLights = [];
  for (let i = 0; i < LAMP_N; i++) {
    const L = new THREE.PointLight(0xffc27a, 0, 26, 1.1);
    L.position.set(0, -50, 0);
    scene.add(L); lampLights.push(L);
  }
  const headL = new THREE.SpotLight(0xfff1d8, 0, 60, 0.55, 0.45, 1);
  scene.add(headL, headL.target);
  // свет всех фонарей, вывесок и гирлянд района одной картой: см. nightmap.js
  // три вида фонарей: уличный, три шара на пешеходной улице, один шар во дворе. Свет в карте ночи и настоящая лампа рядом
  const LAMPS = [[[2.7, 1.78, 0.92, 6.4, 21], [6.4, 0xffc27a, 5, 26]], [[2.4, 1.85, 1.18, 4.5, 15], [4.4, 0xffd9a4, 3.4, 18]], [[1.7, 1.24, 0.72, 3.8, 13], [3.7, 0xffcf92, 2.6, 15]]];
  const glowMap = createNightMap(THREE, headL), glowFrom = (P, R) => {
    const L = [], R2 = R * R; for (const ch of chunks.values()) for (const l of ch?.grp?.userData.lamps || []) if ((l[0] - P.x) ** 2 + (l[1] - P.z) ** 2 < R2 * 2) L.push([l[0], l[1], ...LAMPS[l[2] || 0][0]]);
    for (const ch of chunks.values()) for (const l of ch?.grp?.userData.festive || []) if ((l[0] - P.x) ** 2 + (l[1] - P.z) ** 2 < R2 * 2) L.push(l);
    L.push(...festive.lights(P, R)); for (const l of X.glowExtra || []) if ((l[0] - P.x) ** 2 + (l[1] - P.z) ** 2 < R2 * 2) L.push(l);
    for (const l of hub?.lights || []) L.push([l[0], l[1], l[3][0] * 1.4, l[3][1] * 1.4, l[3][2] * 1.4, Math.max(2, l[2]), 11]);
    for (const s of signs.nearby(P.x, P.z, R)) { const c = neonOf(s), k = c ? neon.COL[c] : null; if (k) L.push([s.x + Math.sin(s.a) * 1.6, s.z + Math.cos(s.a) * 1.6, k[0] * 0.8, k[1] * 0.8, k[2] * 0.8, 2.9, 8]); }
    return L;
  };
  let lampScan = 0;
  function nightLights() { nightLamps(); const f = fx?.flash; if (f?.k > 0) { const L = lampLights[LAMP_N - 1]; L.position.set(f.x, f.y + 1, f.z); L.color.setRGB(1, 0.55, 0.22); L.distance = 60; L.decay = 1.2; L.intensity = f.k * 90; csm.lamps = LAMP_N; lampScan = 0; } const z = fx?.lit; if (z && art.night > 0.05 && !inside) { if (z.k > 0) { z.on = true; const L = lampLights[LAMP_N - 2]; L.position.set(z.x, z.y, z.z); L.color.setRGB(1, 0.6, 0.26); L.distance = 15; L.decay = 1.5; L.intensity = z.k * 16 * art.night; L.userData.src = null; csm.lamps = LAMP_N; } else if (z.on) { z.on = false; lampScan = 0; } } }
  function nightLamps() {
    const n = Math.max(art.night, neon.lit * 0.75);
    glowMap.update(P, real3d ? 0 : n, glowFrom); csm.lamps = n < 0.05 ? 0 : LAMP_N; if (n < 0.05) { for (const L of lampLights) L.intensity = 0; headL.intensity = 0; return; }
    if (--lampScan <= 0) {
      lampScan = 12;
      const best = [];
      for (const ch of chunks.values()) {
        const ls = ch?.grp?.userData.lamps;
        if (!ls) continue;
        for (const l of ls) {
          const d = (l[0] - P.x) ** 2 + (l[1] - P.z) ** 2;
          if (d > 2500) continue;
          if (best.length < LAMP_N) { best.push([d, l]); best.sort((a, b) => a[0] - b[0]); }
          else if (d < best[LAMP_N - 1][0]) { best[LAMP_N - 1] = [d, l]; best.sort((a, b) => a[0] - b[0]); }
        }
      }
      // половина источников — ближние вывески, бочки и неон у бара: они красят стены и асфальт
      const col = [...(hub?.lights || [])].map((l) => [(l[0] - P.x) ** 2 + (l[1] - P.z) ** 2, l]).filter((q) => q[0] < 1400);
      for (const s of signs.nearby(P.x, P.z, 26)) { const c = neonOf(s); if (c) col.push([(s.x - P.x) ** 2 + (s.z - P.z) ** 2 + 30, [s.x + Math.sin(s.a) * 1.3, s.z + Math.cos(s.a) * 1.3, 2.9, neon.COL[c], 9, 11]]); }
      for (const m of X.moreLights) { const q = (m.x - P.x) ** 2 + (m.z - P.z) ** 2; if (q < 4900) col.push([q * 0.2 - 400, [m.x, m.z, m.y, [m.color.r, m.color.g, m.color.b], m.intensity, m.dist, 0, m]]); }
      col.sort((a, b) => a[0] - b[0]); const nc = Math.min(4, col.length, Math.max(3, LAMP_N - best.length));
      lampLights.forEach((L, i) => {
        const b = i < nc ? null : best[i - nc];
        if (i < nc) { const l = col[i][1]; L.position.set(l[0], l[2], l[1]); L.color.setRGB(...l[3]); L.userData.k = l[4]; L.distance = l[5]; L.decay = l[7] ? 1.6 : 1.3; L.userData.fire = l[6]; L.userData.src = l[7]; }
        else if (b) { const q = LAMPS[b[1][2] || 0][1]; L.position.set(b[1][0], q[0], b[1][1]); L.color.set(q[1]); L.userData.k = q[2]; L.distance = q[3]; L.decay = 1.1; L.userData.fire = 0; L.userData.src = null; }
        else L.position.set(0, -50, 0);
      });
    }
    for (const L of lampLights) { const s = L.userData.src; if (s) { L.color.copy(s.color); L.userData.k = s.intensity; } }
    for (const L of lampLights) L.intensity = L.position.y > 0 ? n * L.userData.k * (L.userData.fire ? 0.8 + 0.2 * Math.sin(performance.now() / 70 + L.position.x) * Math.sin(performance.now() / 113) : 1) : 0;
    if (P.car && !inside) {
      const fx = -Math.sin(P.dir), fz = -Math.cos(P.dir);
      headL.position.set(P.x + fx * 2, 1.1, P.z + fz * 2);
      headL.target.position.set(P.x + fx * 22, 0, P.z + fz * 22);
      flex?.lamp(headL, n);
    } else headL.intensity = 0;
  }
  const MAT = art.MAT, sun = art.sun, post = createPost(THREE, renderer), fall = createFall(THREE, TX.U, glowMap), csm = createSun(THREE, scene, sun), sunDir = new THREE.Vector3(), sunCol = new THREE.Color();
  post.fx = fall;
  post.setMode(C.settings.gfx);

  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

  // под всем — вода: она видна в реке и за краем карты. Плоскость ездит за камерой
  const under = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), MAT.water);
  under.rotation.x = -Math.PI / 2;
  under.position.y = -1.36;
  scene.add(under);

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
  const markersByTile = new Map();
  for (const m of markers) { const k = Math.floor(m.x / G.T) + "," + Math.floor(m.z / G.T); let l = markersByTile.get(k); if (!l) markersByTile.set(k, (l = [])); l.push(m); }

  // ───────── машины ─────────
  // кузов, колёса и детали собирает carmesh.js: гладкий лофт с арками, лак с отражениями
  function buildCar(color, cop, shape, parent = scene, still = false, num = undefined, look = null) {
    const S = CAR_SPECS[cop && shape !== "lambo" && shape !== "bugatti" ? "police" : shape] || CAR_SPECS.sedan;
    const r = cars3d.build(S, color, { cop, still, taxi: S.taxi, num, look: look || undefined });
    parent.add(r.g);
    return r;
  }

  // ───────── куски мира: настоящие тайлы 200 м ─────────
  const signals = createSignals(THREE, G, TX.U), mesher = createMesher(THREE, art, cutAt, { signals, solid: (x, z) => !!G.buildingAt(x, z, 0.5) || !!G.wet?.(x, z) });
  const piro = createPirogovka(THREE, art, G, cutAt, cars3d, CAR_SPECS); scene.add(piro.root);
  TX.start(["asphalt", "asphalt2", "slab", "foot", "granite", "ped", "lawn", "meadow"]);
  mesher.warm.traverse((o) => (o.userData.big = true)); scene.add(mesher.warm); const sky = mesher.skyline(G.far);
  if (sky.mesh) { sky.mesh.castShadow = false; scene.add(sky.mesh); }
  const chunks = new Map(); // "i,j" → { grp, own } или null для пустого тайла
  // ───────── настоящие дома Google 3D ─────────
  let real3d = false, g3d = null, g3dLoading = false;
  const g3dAttr = document.getElementById("c-g3d");
  async function setReal3d(v) {
    v = !!v && !!GOOGLE_KEY;
    real3d = v; stucco.on = !v; forest.root.visible = !v; marks.root.visible = !v;
    for (const ch of chunks.values()) if (ch) ch.grp.visible = !v;
    if (sky.mesh) sky.mesh.visible = !v;
    under.visible = !v;
    signs.setOn(!v);
    if (g3dAttr) g3dAttr.hidden = !v;
    if (v && !g3d && !g3dLoading) {
      g3dLoading = true;
      try {
        const { createGoogle3D } = await import("./gtiles.js");
        g3d = await createGoogle3D(THREE, { scene, camera, renderer, key: GOOGLE_KEY, lat0: 55.752, lon0: 37.6175 });
      } catch (e) {
        console.warn("[hapuga] Google 3D не загрузился:", e);
        api.toast("Настоящие дома не загрузились, включаю обычные", 2200);
        g3dLoading = false;
        C.settings.real3d = false; return setReal3d(false);
      }
      g3dLoading = false;
      g3d.setOn(real3d);
    } else if (g3d) g3d.setOn(v);
  }
  const viewTiles = 3; // радиус в тайлах
  let doorSet = null, stationFront = null;
  // стекло дверей и павильонов: отражает живую улицу, под прямым углом темнеет и виден зал
  function glassM() {
    const m = new THREE.MeshPhysicalMaterial({ color: "#0d1316", roughness: 0.04, metalness: 0, specularIntensity: 1, ior: 1.9, envMap: cars3d.envMap, envMapIntensity: 1.5 });
    m.customProgramCacheKey = () => "pglass1"; m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, TX.U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGP;").replace("#include <project_vertex>", "#include <project_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.0)).xyz;"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGP; uniform float uNight;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{ vec3 e = normalize(vGP - cameraPosition), q = vGP + e * 1.6; float lamp = smoothstep(0.42, 0.5, abs(fract(q.x * 0.42 + q.z * 0.42) - 0.5) * 2.0 * 0.5 + 0.25) * smoothstep(2.0, 2.35, q.y) * smoothstep(2.75, 2.5, q.y); float fl = smoothstep(0.75, 0.0, q.y);
  totalEmissiveRadiance += (vec3(0.055, 0.052, 0.046) * (0.35 + 0.65 * smoothstep(0.0, 2.6, q.y)) + vec3(0.05, 0.045, 0.04) * fl + vec3(1.0, 0.93, 0.8) * lamp * 0.9) * (0.55 + uNight * 0.5); }`); };
    cars3d.onEnv((e) => { m.envMap = e; m.needsUpdate = true; }); return m;
  }
  const doorMats = () => doorSet || (doorSet = {
    alu: new THREE.MeshStandardMaterial({ color: "#8d9298", roughness: 0.45, metalness: 0.5, envMap: cars3d.envMap, envMapIntensity: 0.7 }), frame: std({ color: "#7a736b", roughness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ color: "#c9ccd0", roughness: 0.25, metalness: 0.9, envMap: cars3d.envMap }), glass: glassM(),
    step: TX.mat("granite", { color: "#a9a49c", macro: 0.1 }), leafs: ["#9a6a48", "#7b8f80", "#8d7468", "#b07a50", "#8494a4"].map((c) => TX.mat("plaster", { uv: false, color: c, size: 1.2, nk: 0.4, rough: 0.6, macro: 0.1 })),
  });
  // мелочи у точек этого тайла
  function decorate(t, grp, own) {
    const list = markersByTile.get(t.i + "," + t.j);
    if (!list) return;
    const add = (o) => { grp.add(o); return o; };
    const mesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = true; return add(m); };
    const sign = (mk, name, color, y, w = 1) => {
      const tex = labelTex(name, color), mat = std({ map: tex, emissive: "#ffffff", emissiveIntensity: 0.18 });
      own.push(tex, mat);
      const ry = Math.atan2(mk.nx, mk.nz);
      return mesh(GEO.sign, mat, mk.fx + mk.nx * 0.2, y, mk.fz + mk.nz * 0.2, w * 0.72, 0.8, 1, ry);
    };
    // сбоку от точки вдоль фасада
    const side = (mk, d, out) => [mk.x + mk.nz * d + mk.nx * out, mk.z - mk.nx * d + mk.nz * out];
    for (const mk of list) {
      const ring = new THREE.Mesh(ringGeo, ringMats[ringKind(mk)]);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(mk.x, 0.14, mk.z);
      add(ring);
      mk.ring = ring;
      const r = mk.ref, hy = Math.min(4.6, Math.max(2.8, (mk.h || 6) - 1.2));
      switch (mk.kind) {
        // вход и вывеску у них ставят signs.js и stucco.js
        case "home": case "house": case "biz": case "shop": case "chop": case "watches": case "promo": break;
        case "station": {
          stationFront ||= stationFacade({ THREE, TX, G, envMap: cars3d.envMap }); for (const [x, z, ry] of stationFront(mk, grp, own)) { const car = buildCar(null, true, null, grp, true); car.g.position.set(x, 0, z); car.g.rotation.y = ry; }
          break;
        }
        case "depot": {
          const [x, z] = side(mk, 2.6, -0.4);
          for (const [dy, dd] of [[0.5, 0], [0.5, 1], [1.5, 0.5]]) mesh(G1, M.wood, x + mk.nz * dd, dy, z - mk.nx * dd, 0.95, 0.95, 0.95, Math.atan2(mk.nx, mk.nz));
          break;
        }
        case "metro": {
          if (mk.pit || mk.door) break; // настоящий вход строит under.js
          const ry = Math.atan2(mk.nx, mk.nz), [sx, sz] = side(mk, 2.2, 0.2), tex = labelTex("М", "#c8352e"), mat = std({ map: tex, emissive: "#ff3a2a", emissiveIntensity: 0.5 }); own.push(tex, mat);
          mesh(G1, doorMats().alu, sx, 2.2, sz, 0.8, 4.4, 0.2, ry); mesh(G1, mat, sx, 4.0, sz, 0.7, 0.7, 0.24, ry);
          break;
        }
        case "taxi": {
          const [x, z] = side(mk, -4, 1.6);
          const t2 = buildCar("#ffd23f", false, "taxi", grp, true);
          t2.g.position.set(x, 0, z); t2.g.rotation.y = Math.atan2(mk.nz, -mk.nx);
          const tex = labelTex("Такси", "#c99a00"), mat = std({ map: tex, emissive: "#ffffff", emissiveIntensity: 0.2 });
          own.push(tex, mat);
          mesh(G1, doorMats().alu, mk.x + mk.nz * 1.8, 1.4, mk.z - mk.nx * 1.8, 0.12, 2.8, 0.12);
          mesh(GEO.sign, mat, mk.x + mk.nz * 1.8, 3.1, mk.z - mk.nx * 1.8, 0.3, 0.5, 0.4, Math.atan2(mk.nx, mk.nz));
          break;
        }
        case "valet": {
          const [x, z] = side(mk, 5, 2.6);
          const c2 = buildCar("#f2c230", false, "lambo", grp, true); c2.g.position.set(x, 0, z); c2.g.rotation.y = Math.atan2(mk.nz, -mk.nx);
          break;
        }
        case "market": {
          // железная дверь, фонарь над ней и ящики: вывески нет
          mesh(G1, std({ color: "#c77dff", emissive: "#a050ff", emissiveIntensity: 1.6 }), mk.fx + mk.nx * 0.16, 2.55, mk.fz + mk.nz * 0.16, 0.5, 0.1, 0.12, Math.atan2(mk.nx, mk.nz));
          const [x, z] = side(mk, 1.9, -0.7); if (!G.tileAt(x, z)?.onRoad(x, z, 0.5)) for (const [dy, dd] of [[0.3, 0], [0.3, 0.7], [0.85, 0.3]]) mesh(G1, M.wood, x + mk.nz * dd, dy, z - mk.nx * dd, 0.6, 0.55, 0.55, Math.atan2(mk.nx, mk.nz) + dd * 0.2);
          break;
        }
        case "guard": {
          const [x, z] = side(mk, 0, -1.8);
          mesh(G1, MAT.booth, x, 1.4, z, 2.4, 2.8, 2.4, Math.atan2(mk.nx, mk.nz));
          sign(mk, "Охрана", "#2a2d34", 3.4, 0.6);
          break;
        }
      }
    }
  }
  // вывески игровых мест: те же, что у настоящих магазинов. Род заведения — по названию, от него зависит зал за стеклом и неон
  const KINDS = [[/^Метро /, "office"], [/кафе|кофейн|чайн|столов|буфет|шаурм|суши|пекарн/i, "cafe"], [/рестор/i, "restaurant"], [/\bбар|бар |рюмочн|кальян|караоке|пив|винн|винот|клуб|покер|лофт/i, "bar"], [/обменник|банк/i, "bureau_de_change"], [/офис|хостел|отель|клиник|коворк|типограф|студи|фитнес|автомойк|шиномонт|склад|достав|парковщ|конюшн|гольф|разбор/i, "office"], [/аптек/i, "pharmacy"], [/ювелир/i, "shop:jewelry"], [/бутик|шоурум|бров|барбер|тату|мебел|галере|антиквар|сувенир|матр|скейт|ломбард|скупк|часов|часы/i, "shop:gift"], [/цвет/i, "shop:florist"], [/салон связи/i, "shop:mobile_phone"]];
  const OWN = { chop: ["Разборка", "#c4572a"], depot: ["Доставка", "#2a9d9a"], watches: ["Часы и сувениры", "#c9a227"], valet: ["Парковщик", "#c44569"], promo: ["Клуб «Движ»", "#8a2d9e"] }, placeMemo = new Map();
  function placeRecs(tk) {
    let L = placeMemo.get(tk); if (L) return L; L = []; const [ti, tj] = tk.split(",").map(Number); for (const mk of [...(markersByTile.get(tk) || []), ...(G.tile(ti, tj)?.mdoors || [])]) { const f = FRONT[mk.kind]; if (!f || mk.bare) continue; const [name, bg] = OWN[mk.kind] || [mk.ref.name, mk.ref.color || "#2a2a2e"], c = new THREE.Color(bg), lum = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; L.push({ s: f === 1 ? 1 : 0, d: f !== 1, mk, x: mk.fx, z: mk.fz, a: Math.atan2(mk.nx, mk.nz), w: 5, name, kind: (KINDS.find(([re]) => re.test(name)) || [0, "shop:convenience"])[1], col: [bg, lum > 0.42 ? "#17171a" : "#ffffff"] }); }
    placeMemo.set(tk, L); return L;
  }
  const sight = createSight(THREE, renderer); // что закрыто домами, видеокарте не отдаём
  if (sky.mesh) { sky.mesh.updateMatrixWorld(true); sight.tile("даль", sky.mesh); }
  const probe = createProbe(THREE, renderer, scene, TX.U), probeAt = new THREE.Vector3(1e9, 0, 0); let probeN = 0; probe.sight = sight; const shown = (x, z, r, h) => sight.eye.disc(x, z, r, h) || sight.casts(x - r, z - r, x + r, z + r, h); // виден сам или его тень
  const q3 = () => post.mode === "high" || post.mode === "ultra";
  const chores = createChores(); signs.hooks.chores = chores; signs.hooks.upload = (t) => renderer.initTexture(t); kit.HUM.chores.on = chores;
  const things = createThings(THREE, scene, G, cars3d.envMap), anyRoad = (e) => e.cl <= 9, forest = createForest(THREE, scene, art.TREES), grass = createGrass(THREE, scene, G, TX.U), drifts = createDrifts(THREE, scene, G, TX, sight), street = createStreet(THREE, { scene, TX, things, envMap: cars3d.envMap, hour: () => gameHour() }), marks = createLandmarks(THREE, G, TX, scene, () => gameHour()), monuments = createMonuments(THREE, G, TX, scene, street, cars3d.envMap, chores);
  // плакаты брендов: рисуем, когда город уже ожил, и ещё раз, когда игрок открыл свой бренд
  const ads = () => street.ads(kit.HUM.brands, C.brand, (t) => renderer.initTexture(t)).catch((e) => console.warn("[hapuga] плакаты", e.message || e)); setTimeout(ads, 5000);
  const festive = createFestive(THREE, { neon, G, art, TX, envMap: cars3d.envMap, active: () => holidays() && season.winter });
  const gilt = new THREE.MeshStandardMaterial({ color: "#d9a94a", metalness: 1, roughness: 0.32, envMap: cars3d.envMap, envMapIntensity: 1.2 });
  const iconic = createIconic(THREE, TX, { envMap: cars3d.envMap, statue: (f, H, fn) => street.whenReady(() => fn(street.statue(f, H, gilt))) }), stucco = createStucco(THREE, TX, G, (x, z, plain) => (markersByTile.get(Math.floor(x / G.T) + "," + Math.floor(z / G.T)) || []).some((m) => !(plain && FRONT[m.kind] === 1) && Math.hypot(m.x - x, m.z - z) < 5), things.front); scene.add(stucco.root); // дом у точки может лежать в соседнем квартале: вывески и витрины игровых мест ставим, когда построены все кварталы вокруг
  const around = (k) => { const [i, j] = k.split(",").map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!chunks.has(i + a + "," + (j + b)) && G.loaded((i + a) * G.T + 1, (j + b) * G.T + 1) && G.tile(i + a, j + b)) return false; return true; };
  Object.assign(signs.hooks, { ready: (k) => chunks.has(k) && (!placeRecs(k).length || around(k)), place: stucco.shops, gone: (k) => { stucco.unshop(k); things.front(k, []); }, extra: placeRecs });
  const under3d = createUnder(THREE, { TX, G, envMap: cars3d.envMap });

  // Квартал на ходу строим по кусочкам, пару миллисекунд за кадр (chores.js), после телепорта целиком. Пока не готов, его нет ни в chunks, ни на улице
  function* raiseTile(t, key) {
    // соседей читаем заранее: у самого края вещи ищут стены и дороги и там
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && G.loaded((t.i + a) * G.T + 1, (t.j + b) * G.T + 1)) { G.tile(t.i + a, t.j + b); yield "сосед"; }
    const ch = yield* mesher.raise(t, true), { grp, own } = ch, walls = grp.userData.walls; let whole = false; yield "дома";
    try {
      stucco.add(key, walls); stucco.anchor([...(markersByTile.get(key) || []), ...(t.mdoors || [])]); yield "двери"; yield* under3d.decorate(t, grp, own); yield "спуски";
      decorate(t, grp, own); yield "точки"; piro.decorate(t, grp, own); yield "пироговка"; yield* street.decorate(t, grp, own); yield "памятники";
      const str = neon.street((grp.userData.lamps || []).filter((l) => !l[2])); if (str) { grp.add(str); own.push(str.geometry); } yield "гирлянды";
      festive.decorate(t, ch); yield "праздник"; iconic.decorate(t, grp); for (const b of t.b) if (b.solids) { for (const q of b.solids) G.addSeg(q[0], q[1], q[2], q[3], { h: 4, mh: 0, rh: 0 }); b.solids = null; } yield "известные дома"; yield* things.tile(key, t, anyRoad, walls); smash?.tile(key, t, ch); yield "вещи";
      { const mine = new Set(own); grp.traverse((o) => { if (o.isInstancedMesh && !mine.has(o.geometry)) o.geometry = solo(THREE, o.geometry); }); }
      probe.mark(grp); grp.updateMatrixWorld(true); grp.userData.still = true; sight.tile(key, grp, grp.userData.occ); yield "видимость"; // квартал никуда не едет: место каждой вещи считаем один раз
      grp.visible = !real3d; scene.add(grp); scene.userData.pre = true; chunks.set(key, ch); forest.tile(key, grp); marks.tileCranes(key, t); glowMap.refresh(); sky.mark(key, true); whole = true;
    } finally { if (!whole) { chunks.set(key, ch); dropChunk(key); } }
  }
  // У копий своя краска для карт теней: с общей three.js на каждом предмете перебирал настройки шейдера
  { const dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), put = (o, value) => Object.defineProperty(o, "customDepthMaterial", { value, writable: true, configurable: true, enumerable: true });
    Object.defineProperty(THREE.InstancedMesh.prototype, "customDepthMaterial", { configurable: true, get() { return this.material.alphaTest > 0 ? undefined : dark; }, set(v) { put(this, v); } }); }
  // Положение предметов считаем один раз за кадр, а не перед каждым проходом. Спрятанное и неподвижное не считаем вовсе
  scene.matrixWorldAutoUpdate = false;
  // мелочь на стенах, предметы, деревья и машины у тротуара: в списки идёт только то, что сейчас видно
  const gather = () => { for (const q of [stucco, things, forest, piro]) q.show(sight, camera); };
  // кто едет и идёт сам: сглаживанию нужно знать, где они были кадр назад (flow.js)
  function flowOf(f, where) {
    const C0 = camera.position, seen = (g) => { for (let o = g; o; o = o.parent) if (!o.visible) return false; return true; }; let close = 0;
    const ride = (c) => { if (!c?.g || c.off || !seen(c.g)) return; const m = c.g.matrixWorld.elements; if (Math.abs(m[12] - C0.x) + Math.abs(m[14] - C0.z) > 170) return; const S = c.bike ? null : crash.dims(crash.spec(c)); f.car(c, S || { W: 0.8, L: 2.2 }, S ? S.h : 1.5); };
    if (where !== scene) return void (inside && seen(hero.root) && f.rig(hero, true)); if (life?.chop.on) f.car(life.chop, { W: 2.4, L: 12 }, 3.6); if (P.car) ride(P.car); for (const c of crash.live) if (c !== P.car) ride(c); for (const L of [traffic, pcars, crash.extra]) for (const c of L) if (c !== P.car && !crash.live.has(c)) ride(c);
    for (const n of npcs) { const h = n.rig; if (!h || !seen(h.root)) continue; const m = h.root.matrixWorld.elements, d = Math.hypot(m[12] - C0.x, m[14] - C0.z); if (d > 70) continue; const k = d < 15 && close < 8 && !!h.bones?.length; if (k) close++; if (k || !n.doll) f.rig(h, k); }
    for (const p of crowd.people) if (p.vt && !p.dead && !p.doll && Math.abs(p.x - C0.x) + Math.abs(p.z - C0.z) < 60) f.man(p); if (seen(hero.root)) f.rig(hero, true);
  }
  const place = () => { for (const o of scene.children) if (o.visible && !o.userData.still) o.updateMatrixWorld(); };
  function dropChunk(key) {
    const ch = chunks.get(key);
    chunks.delete(key); smash?.drop(key); things.drop(key); stucco.drop(key); forest.drop(key); piro.drop(key); marks.dropTile(key); sky.mark(key, false); sight.drop(key);
    if (!ch) return;
    scene.remove(ch.grp);
    ch.grp.traverse((o) => { if (o.isInstancedMesh) { o.geometry.free?.(); o.dispose(); } });
    for (const d of ch.own) d.dispose();
    for (const m of markersByTile.get(key) || []) m.ring = null;
  }
  // тайлы вокруг игрока: ближние первыми, по одному за кадр (или все сразу после телепорта)
  let mapWait = false, waitGfx = false, waitAt = 0;
  const WAIT = "Загружаю район…";
  // живая картинка готова: снимок двора в меню плавно уступает ей место
  // люди без текстур чёрные: заставку держим, пока они не готовы, но не дольше минуты
  let folk = false; kit.HUM.ready?.then(() => (folk = true), () => (folk = true)); if (!kit.HUM.ready) folk = true; setTimeout(() => (folk = true), 60000);
  function reveal() { load(1); const w = ui.wait; w.classList.add("go"); setTimeout(() => { w.hidden = true; w.classList.remove("still", "go"); }, 650); }
  TX.hold = () => post.waiting; post.grain = (n) => { TX.U.uGr.value = n; kit.HUM.dither?.(n); };
  post.onWait = (k, n, ms, st) => {
    if (n) { load(0.64 + 0.24 * (k / n), "Готовлю графику"); if (ms > 250 || waitGfx) { waitGfx = true; ui.wait.hidden = false; if (ms > 500) ui.wait.textContent = `Готовлю графику: ${Math.round((100 * k) / n)}%`; } return; }
    if (waitGfx) { waitGfx = false; ui.wait.textContent = WAIT; if (!menu.on) ui.wait.hidden = true; }
    if (st && st.ms > 400) window.pc?.note(`шейдеры: ${st.n} за ${(st.ms / 1000).toFixed(1)} с, дольше всех: ${st.slow.slice(0, 4).map(([t, k2]) => (t / 1000).toFixed(1) + " " + k2).join(" | ")}`);
  };
  // Первый кадр двора показываем, когда всё на месте: предметы, люди и картинки. Картинки отдаём видеокарте понемногу: иначе первый кадр
  // ждал бы их все разом, и полоса внизу стояла бы
  let yardSeen = false, pics = null, picN = 1, from = 0;
  function yardReady() {
    if (yardSeen) return true; const now = performance.now(); from ||= now; if (!menu.on) return (yardSeen = true);
    if (!folk || ((things.busy || post.fresh) && now - from < 15000)) { load(0.88 + 0.05 * (kit.HUM.dressed?.() ?? 1), "Одеваю прохожих"); return false; }
    if (!pics) { pics = post.pictures(scene, true); picN = pics.length || 1; } while (pics.length && performance.now() - now < 14) renderer.initTexture(pics.pop());
    if (pics.length) { load(0.93 + 0.06 * (1 - pics.length / picN), "Крашу стены"); return false; }
    return (yardSeen = true);
  }
  let wantAt = "", want = [], gone = [];
  function updateChunks(all) {
    const T = G.T, pi = Math.floor(P.x / T), pj = Math.floor(P.z / T), R = viewTiles, at = pi + "," + pj + "," + R;
    G.ensure(P.x, P.z, (R + 1.5) * T);
    G.touch(P.x, P.z, 1);
    if (at !== wantAt || all) { // перешли в другой квартал: новый список, ближние первыми
      wantAt = at; want = []; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (a * a + b * b <= R * R + 1) want.push([a * a + b * b, pi + a, pj + b, pi + a + "," + (pj + b)]);
      want.sort((p, q) => p[0] - q[0]); gone = [...chunks.keys()].filter((k) => { const [i, j] = k.split(",").map(Number); return Math.abs(i - pi) > R + 1 || Math.abs(j - pj) > R + 1; });
    }
    if (all) chores.drop("квартал"); // начатый бросаем: буферы у кварталов общие
    mapWait = false;
    for (const [d, i, j, key] of want) {
      if (chunks.has(key)) continue;
      if (!G.loaded(i * T + 1, j * T + 1)) { if (d <= 2) mapWait = true; continue; }
      if (!all && chores.has("квартал")) break;
      const t = G.tile(i, j); if (!t) { chunks.set(key, null); sky.mark(key, true); continue; }
      if (all) finish(raiseTile(t, key)); else { chores.add("квартал", 0, raiseTile(t, key)); break; }
    }
    for (let n = all ? 999 : 1; gone.length && n > 0; n--) dropChunk(gone.pop()); // дальние убираем по одному
  }

  // ───────── дом: настоящий подъезд, над ним табличка ─────────
  let homeLabel = null;
  const homeTag = (text) => {
    const c = document.createElement("canvas"), q = c.getContext("2d"), H = 192, F = "600 92px 'Golos Text', system-ui, sans-serif"; q.font = F; const W = Math.ceil(q.measureText(text).width) + 262; c.width = W; c.height = H;
    q.fillStyle = "rgba(17, 19, 23, 0.9)"; q.beginPath(); q.roundRect(6, 6, W - 12, H - 12, 46); q.fill(); q.fillStyle = "#b7f32c"; q.beginPath(); q.roundRect(26, 26, H - 52, H - 52, 30); q.fill();
    q.fillStyle = "#14161a"; q.beginPath(); q.moveTo(96, 52); q.lineTo(144, 94); q.lineTo(131, 94); q.lineTo(131, 138); q.lineTo(106, 138); q.lineTo(106, 112); q.lineTo(86, 112); q.lineTo(86, 138); q.lineTo(61, 138); q.lineTo(61, 94); q.lineTo(48, 94); q.closePath(); q.fill();
    q.font = F; q.fillStyle = "#fff"; q.textBaseline = "middle"; q.fillText(text, 194, H / 2 + 6); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set((0.62 * W) / H, 0.62, 1); return s;
  };
  function rebuildHome() {
    const mk = homeMarker, L = HOME_LEVELS[C.home];
    if (homeLabel) { scene.remove(homeLabel); homeLabel.material.map.dispose(); homeLabel.material.dispose(); }
    homeLabel = homeTag(L.name);
    homeLabel.position.set(mk.fx + mk.nx * 0.8, Math.min(3.9, (mk.h || 8) + 1), mk.fz + mk.nz * 0.8);
    scene.add(homeLabel);
  }

  function ringKind(m) {
    let k = m.kind;
    if (k === "biz") {
      const b = m.ref;
      k = C.biz[b.id] ? "mine" : online?.ownerOf("biz", b.id) ? "rival" : b.owner && !C.npc[b.id + ":taken"] ? "npc" : "sale";
    } else if (k === "shop") k = shopClosed(m.ref) ? "closed" : "shop";
    else if (k === "house") k = C.houses[m.id] ? "mine" : online?.ownerOf("house", m.ref.id) ? "rival" : houseClosed(m.ref) ? "closed" : "house";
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
  const P = { x: homeMarker.x, z: homeMarker.z, dir: Math.atan2(-homeMarker.nx, -homeMarker.nz), phase: 0, moving: false, car: null, stamina: 100, boost: C.boost > 0 ? C.boost : 0, speed: 0, cv: 0, y: 0, air: null, ask: 0, vx: 0, vz: 0 };
  // сумка на спине: какая куплена, такая и видна
  const bagLook = () => (C.bag?.big ? "huge" : C.bag?.kind && C.bag.kind !== "pockets" ? C.bag.kind : null);
  const bikes = createBikes(THREE, { reach: kit.reach, grip: kit.grip }); cars3d.onEnv?.((e) => bikes.setEnv(e)); let helmetM = null;
  let masks = null, hero = makeHuman({ ...outfit(), bag: bagLook(), lodDist: 90 });
  scene.add(hero.root);
  const copWear = () => ({ top: "#24335e", pants: "#1a2444", cop: true, look: "uniform", cold: season.winter, gloves: season.winter ? 1 : 0, shoeLook: "shoes", shoes: "#111" });
  function refreshHero() {
    hero.root.parent?.remove(hero.root);
    hero.dispose?.();
    kit.HUM.brands?.hold("hero", [100, ...Object.values(C.wardrobe.wear).map((id) => ITEM_BY_ID.get(id)?.brand ?? 100)]); // листы своих брендов всегда в памяти
    const B = C.wardrobe.body, me1 = fpv && !menu?.on; // своё тело без головы нужно только в игре: в меню герой виден целиком
    const moto = P.car?.bike === "moto" ? { hairStyle: "buzz", hat: "none", glasses: null, shades: false } : null; // под шлемом волосы не торчат
    hero = shift?.kind === "cop"
      ? (shift.guard ? makeHuman({ ...B, top: "#1b1b1f", pants: "#1b1b1f", look: "suit", shoeLook: "shoes", shoes: "#111", shades: true, lodDist: 90, first: me1, fine: true }) : makeHuman({ ...B, ...copWear(), lodDist: 90, first: me1 }))
      : makeHuman({ ...outfit(), ...moto, mask: masks?.look() || null, bag: bagLook(), lodDist: 90, first: me1, fine: true });
    hero.root.visible = !P.car; eye.on = false; if (moto && !me1) hero.head.add((helmetM ||= bikes.helmet("#17181c")));
    (inside ? inside.R.scene : scene).add(hero.root);
  }

  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pickR = (a) => a[Math.floor(Math.random() * a.length)];

  // ───────── дороги: люди по тротуарам, машины по своей полосе ─────────
  const carRoad = (e) => e.cl <= 9 && !e.shut;
  const walkRoad = (e) => e.cl >= 2 && e.cl <= 10;
  const walk = createWalk(G, { walkRoad, green: (x, z, hx, hz) => signals.walk(x, z, hx, hz) });
  const curbRoad = (e) => e.cl >= 4 && e.cl <= 8 && e.len > 25;
  const sideOff = (e) => (e.cl === 10 ? 1.2 : e.w / 2 + 1.7);
  const laneOff = (e) => e.lane ?? (e.oneway ? Math.min(1.8, e.w / 6) : Math.min(e.w / 4, 1.9));
  // ребро и место на нём рядом с точкой: дальше r0, ближе r1
  function spotNear(x, z, r0, r1, filter = walkRoad) {
    const list = G.edgesNear(x, z, r1, filter);
    for (let t = 0; t < 30 && list.length; t++) {
      const e = pickR(list), s = Math.random() * e.len, p = G.along(e, s), d = Math.hypot(p.x - x, p.z - z);
      if (d >= r0 && d <= r1) return { e, s };
    }
    const ne = G.nearestEdge(x, z, filter, 400);
    return ne ? { e: ne.e, s: ne.s } : null;
  }
  // поставить на ребро; rs: +1 правая сторона по ходу, −1 левая
  function putOn(a, sp, rs = 1) { a.e = sp.e; a.s = sp.s; a.fwd = Math.random() < 0.5; a.rs = rs; a.legs = 0; }
  function snapTo(a, filter) {
    const ne = G.nearestEdge(a.x, a.z, filter, 200);
    if (!ne) return false;
    a.e = ne.e; a.s = ne.s; a.fwd = Math.random() < 0.5; a.legs = 0; a.cross = 0;
    if (a.rs == null) a.rs = 1;
    return true;
  }
  // шаг вдоль графа: на перекрёстке случайный поворот, назад только в тупике; машины уважают одностороннее
  function stepAgent(a, dist, filter, car) {
    let e = a.e;
    a.s += a.fwd ? dist : -dist;
    for (let g = 0; g < 8 && (a.s > e.len || a.s < 0); g++) {
      const n = a.s > e.len ? e.b : e.a, over = a.s > e.len ? a.s - e.len : -a.s;
      let opts = G.adj[n].filter((f) => f !== e && filter(f) && (!car || !f.oneway || f.a === n));
      if (!opts.length) opts = [e];
      // машины чаще едут по большим улицам и прямо
      let f = opts[0];
      if (opts.length > 1) {
        const p = G.along(e, a.fwd ? e.len : 0), hx = a.fwd ? p.dx : -p.dx, hz = a.fwd ? p.dz : -p.dz;
        let tot = 0;
        const w = opts.map((o) => { const q = G.along(o, o.a === n ? 0 : o.len), ox = o.a === n ? q.dx : -q.dx, oz = o.a === n ? q.dz : -q.dz; const v = (1.2 + hx * ox + hz * oz) * (car && o.cl <= 5 ? 1.6 : 1); tot += v; return v; });
        let r = Math.random() * tot;
        for (let k = 0; k < opts.length; k++) { r -= w[k]; if (r <= 0) { f = opts[k]; break; } }
      }
      a.fwd = f.a === n;
      e = a.e = f;
      a.s = a.fwd ? over : f.len - over;
      a.legs++;
    }
    if (a.s > e.len) a.s = e.len; if (a.s < 0) a.s = 0;
  }
  // куда агент должен встать сейчас: точка на ребре со сдвигом вбок
  function aim(a, off) {
    const p = G.along(a.e, a.s), sg = a.fwd ? 1 : -1, hx = p.dx * sg, hz = p.dz * sg;
    return [p.x - hz * off * a.rs, p.z + hx * off * a.rs, hx, hz];
  }
  // идёт или едет за целью: догоняет её не быстрее max, разворачивается плавно
  function follow(a, tx, tz, max, dt, k = 8) {
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d < 1e-3) return 0;
    const st = Math.min(d, max * dt);
    a.x += (dx / d) * st; a.z += (dz / d) * st;
    if (st > 0.002) a.dir = turn(a.dir, Math.atan2(-dx, -dz), Math.min(1, dt * k));
    return st;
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
    if (c === P.car || c.bot) return; crash?.forget(c);
    for (let t = 0; t < 30; t++) {
      const sp = spotNear(P.x, P.z, 35, 170, curbRoad);
      if (!sp) return;
      const rs = Math.random() < 0.5 ? 1 : -1, p = G.along(sp.e, sp.s), off = sp.e.w / 2 - 1.1;
      const x = p.x - p.dz * off * rs, z = p.z + p.dx * off * rs;
      if (cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 6) || piro.parkedNear(x, z, 6)) continue;
      const D = districtAt(x, z);
      c.x = x; c.z = z; c.dir = Math.atan2(-p.dx * rs, -p.dz * rs); c.open = false;
      c.value = Math.round(c.base * Math.max(0.8, D.wealth));
      c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.dir; c.g.visible = true;
      return;
    }
  }

  // полиция и обычный поток едут по графу дорог, по правой полосе
  const pcars = [];
  function spawnPcar(k) {
    const fast = k === 2 ? "lambo" : k === 5 ? "bugatti" : null, { g, lights } = buildCar(null, true, fast);
    const pc = { g, lights, fast: fast ? 1.25 : 1, car: true, cop: true, state: "patrol", cool: 0, dir: 0, x: 0, z: 0 };
    resetPcar(pc);
    pcars.push(pc);
    return pc;
  }
  function resetPcar(pc, r0 = 120, r1 = 320) {
    const sp = spotNear(P.x, P.z, r0, r1, carRoad);
    if (!sp || pc === P.car) return; crash?.forget(pc); pc.dmg = pc.dead = pc.rev = pc.stuck = pc.zap = 0; pc.open = false;
    putOn(pc, sp, 1);
    const [x, z, hx, hz] = aim(pc, laneOff(pc.e));
    pc.x = x; pc.z = z; pc.dir = Math.atan2(-hx, -hz); pc.state = "patrol"; pc.path = null;
  }
  // обычные машины: едут, где-то сворачивают; далеко уехали — появляются снова у игрока
  const TRAFFIC = ["#c8352e", "#2a6fd6", "#e7e3da", "#1f1f24", "#8a8f9a", "#f4f4f4", "#2f5f3a", "#ffd23f", "#b0413a", "#3a3355", "#d8d2c2"];
  const SHAPES = ["solaris", "sedan", "camry", "diga", "bmw", "kruzak", "gelik", "tesla", "merin", "mini", "niva", "pickup", "kopeyka"];
  const traffic = [];
  function resetTraffic(c, r0 = 90, r1 = 260) {
    const sp = spotNear(P.x, P.z, r0, r1, carRoad);
    if (!sp) return; if (c.body || c.wreck || c.fled || c.hp < 100) crash?.forget(c); c.zap = c.fled = 0; c.open = false;
    putOn(c, sp, 1);
    const [x, z, hx, hz] = aim(c, laneOff(c.e));
    c.x = x; c.z = z; c.dir = Math.atan2(-hx, -hz); c.v = c.speed;
  }

  // ───────── прохожие, копы и банды ─────────
  const LOOKS = [
    { top: "#5a2a35", pants: "#1f2128", bag: "#8a6a3a" }, { top: "#2f4660", pants: "#26272b", bag: "#5a2c28" },
    { top: "#8f8069", pants: "#2e2620", bag: "#1c1d20" }, { top: "#3c4a34", pants: "#1f2126", bag: "#6e675a" },
    { top: "#6b4c33", pants: "#26282d", bag: "#33283f" }, { top: "#2c4a4c", pants: "#212329", bag: "#6a4236" },
    { top: "#9a927f", pants: "#2c3447", bag: "#26406a" }, { top: "#1c1d21", pants: "#39404a", bag: "#6e5a24" },
    { top: "#4a1f20", pants: "#17171a", bag: "#8a857a" }, { top: "#b9b3a4", pants: "#4a4036", bag: "#2a2638" },
    { top: "#17181b", pants: "#17181b", bag: "#2b2d33" }, { top: "#34363c", pants: "#1a2438", bag: "#1c1d20" },
  ];
  const BLOGGER = [{ top: "#cfc9bd", pants: "#9a6f80" }, { top: "#a87488", pants: "#cfc9bd" }, { top: "#1b1b1f", pants: "#a8a294" }, { top: "#b39c6c", pants: "#2b2e36" }];
  const RICH = [{ top: "#1b1b1f", pants: "#1b1b1f", bag: "#c9a227" }, { top: "#e9e4d8", pants: "#3d4a6b", bag: "#8a6430" }];
  const SKINS = ["#e8c4a8", "#e8c4a8", "#e8c4a8", "#e8c4a8", "#e8c4a8", "#d9a882", "#d9a882", "#d9a882", "#d9a882", "#f0d2b8", "#f0d2b8", "#f0d2b8", "#f0d2b8", "#e3b896", "#e3b896", "#e3b896", "#e3b896", "#dcb08e", "#dcb08e", "#c08a64", "#8a5a3c"];
  const HAIRS = ["#15100c", "#15100c", "#1f1610", "#1f1610", "#1f1610", "#1f1610", "#2a1c13", "#2a1c13", "#2a1c13", "#2a1c13", "#2a1c13", "#3a2618", "#3a2618", "#3a2618", "#3a2618", "#3a2618", "#4a3220", "#4a3220", "#4a3220", "#4a3220", "#5e4229", "#5e4229", "#5e4229", "#7a5a38", "#7a5a38", "#a07e50", "#c2a472", "#6a3319", "#8a8a88"];
  const handbagGeo = new THREE.BoxGeometry(0.34, 0.28, 0.14);
  const phoneGeo = new THREE.BoxGeometry(0.09, 0.17, 0.02);
  const camGeo = new THREE.BoxGeometry(0.22, 0.15, 0.12);
  const npcs = []; let nids = 0;
  // случайная внешность и одежда: из 6 фасонов, 4 обувей, 5 головных уборов
  const TOPS = ["hoodie", "tee", "jacket", "coat", "puffer", "suit", "tee", "jacket"];
  const WTOPS = ["puffer", "coat", "puffer", "parka", "jacket", "puffer", "coat", "parka", "jacket"];
  const people = (o) => makeHuman(looks(o)), looks = (o) => {
    const female = o.female ?? Math.random() < 0.5, cold = season.winter;
    const look = o.look || pickR(cold ? WTOPS : TOPS);
    const formal = look === "suit" || look === "coat";
    const r = Math.random();
    return {
      skin: pickR(SKINS), hair: pickR(HAIRS), female, look,
      shoeLook: formal && !(cold && female) ? "shoes" : r < (cold ? 0.6 : 0.15) ? "boots" : "sneakers", boots: !(formal && !(cold && female)) && r < (cold ? 0.6 : 0.15), gloves: cold && Math.random() < 0.55 ? 1 : 0,
      shoes: formal ? pickR(["#111", "#3a2516", "#6b4a32"]) : pickR(["#d9d6cf", "#17181b", "#17181b", "#5e626b", "#6a2622", "#26395a"]),
      hat: Math.random() < (cold ? 0.55 : 0.25) ? pickR(cold ? ["beanie", "beanie", "beanie", "cap"] : ["cap", "beanie", "bucket"]) : "none", hatColor: pickR(["#1c1d21", "#1c1d21", "#5a2320", "#8a857a", "#3c442b"]),
      glasses: Math.random() < 0.18 ? pickR(["shades", "specs"]) : null, beard: !female && Math.random() < 0.3,
      shorts: !cold && look === "tee" && Math.random() < 0.3, watch: Math.random() < 0.3, chain: look === "tee" && Math.random() < 0.15,
      ...o, female,
    };
  };
  const dress = (n, D) => finish(dressSteps(n, D));
  function* dressSteps(n, D) {
    const old = n.rig, G2 = OWNERS[n.type];
    let rig, bag = null, role = null;
    if (n.heavy) rig = yield* kit.HUM.makeSteps({ skin: pickR(SKINS), hair: "#2a1a10", cop: true, look: "uniform", heavy: 1, visor: Math.random() < 0.35 ? 1 : 0, mask: "balaclava", gloves: 1, shoeLook: "boots", shoes: "#111", seed: Math.floor(Math.random() * 1e9) });
    else if (n.type === "cop") rig = makeHuman({ top: "#24335e", pants: "#1a2444", skin: pickR(SKINS), hair: "#2a1a10", cop: true, look: "uniform", cold: season.winter, gloves: season.winter ? 1 : 0, shoeLook: "shoes", shoes: "#111", female: Math.random() < 0.2 });
    else if (n.type === "goon") rig = makeHuman({ top: "#16171b", pants: "#16171b", skin: "#d9a882", hair: "#1b1410", shades: true, look: "suit", shoeLook: "shoes", shoes: "#0d0d0f", hairStyle: "buzz" });
    else if (n.type === "thief") rig = makeHuman({ top: "#b8571b", pants: "#1f2128", skin: pickR(SKINS), hood: true, look: "hoodie", hat: "beanie", hatColor: "#1c1d21" });
    else if (G2) rig = makeHuman({ top: G2.top, pants: G2.pants, skin: pickR(SKINS), hair: "#1b1410", look: season.winter ? (n.type === "sport" ? "puffer" : "jacket") : n.type === "sport" ? "jacket" : "tee", chain: true, gloves: season.winter ? 1 : 0, hat: n.type === "sport" ? "cap" : season.winter ? "beanie" : "none", hatColor: "#1b1b1f", hairStyle: "buzz", shades: Math.random() < 0.4 });
    else {
      role = D.bloggers && Math.random() < 0.5 ? "blogger" : D.tourists && Math.random() < 0.45 ? "tourist" : null;
      const look = role === "blogger" ? pickR(BLOGGER) : D.wealth >= 2.2 && Math.random() < 0.5 ? pickR(RICH) : pickR(LOOKS);
      rig = yield* kit.HUM.makeSteps({ seed: Math.floor(Math.random() * 1e9), ...looks({ top: look.top, pants: look.pants, female: role === "blogger" ? true : undefined }) });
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
    if (old) { if (!npcs.includes(n)) { rig.dispose?.(); return; } scene.remove(old.root); old.dispose?.(); }
    scene.add(rig.root);
    n.rig = rig; n.bag = bag; n.role = role;
    n.hasBag = n.type === "walk"; n.flyer = false; n.done = false; n.t = 0;
  }
  // поставить человека на тротуар рядом с точкой (или у центра, если задан)
  function placeNpc(n, at = P, r0 = 20, r1 = 120) {
    const sp = spotNear(at.x, at.z, r0, r1, walkRoad);
    if (sp) {
      putOn(n, sp, Math.random() < 0.5 ? 1 : -1); n.lane = null; walk.begin(3);
      if (!walk.place(n)) { const [x, z] = aim(n, sideOff(n.e)); n.x = x; n.z = z; }
    } else { n.x = at.x + 5; n.z = at.z + 5; }
    n.state = "walk"; n.cool = 0;
    return districtAt(n.x, n.z);
  }
  function spawnNpc(type, at, r0, r1) {
    const n = { type, cop: type === "cop", thief: type === "thief", goon: type === "goon", gang: OWNERS[type]?.gang ? type : null, dir: 0, phase: Math.random() * 6,
      speed: type === "cop" ? 1.6 : OWNERS[type] ? 1.3 : 1.1 + Math.random() * 0.5, state: "walk", t: 0, cool: 0 };
    if (n.gang) n.home = turfCenter(type);
    const D = placeNpc(n, at || P, r0 ?? 20, r1 ?? 120);
    dress(n, D);
    npcs.push(n);
    return n;
  }
  // ушёл далеко от игрока — появляется снова где-то рядом
  function respawnNpc(n) {
    if (n.net) return;
    if (n.bot) { bots.recycle(n); return; }
    if (n.doll) falls.drop(n);
    const D = n.gang ? placeNpc(n, n.home, 0, 90) : placeNpc(n, P, n.cop ? (districtAt(P.x, P.z).cops >= 1.5 ? 25 : 50) : 30, 120);
    if (!n.cop && !n.gang) { const key = "переодеть " + (n.nid ??= ++nids); chores.drop(key); chores.add(key, 0.7, dressSteps(n, D)); } // новая внешность шьётся по кусочкам
  }
  function turfCenter(g) {
    const ids = OWNERS[g].turf.map(markerOf).filter(Boolean);
    return ids.length ? { x: ids.reduce((a, m) => a + m.x, 0) / ids.length, z: ids.reduce((a, m) => a + m.z, 0) / ids.length } : { x: homeMarker.x, z: homeMarker.z };
  }

  for (let k = 0; k < 14; k++) {
    const look = CAR_LOOKS[k % CAR_LOOKS.length];
    const { g } = buildCar(look.color, false, look.shape);
    const c = { g, base: look.value, value: look.value, color: look.color, x: 1e5, z: 1e5 };
    cars.push(c);
    placeCar(c);
  }
  for (let k = 0; k < 6; k++) spawnPcar(k);
  for (let k = 0; k < 26; k++) {
    const { g } = buildCar(TRAFFIC[k % TRAFFIC.length], false, SHAPES[k % SHAPES.length]);
    const c = { g, speed: 8 + Math.random() * 4, x: 0, z: 0, dir: 0 };
    traffic.push(c);
    resetTraffic(c, 20, 260);
  }
  for (let i = 0; i < 18; i++) spawnNpc("walk");
  for (let i = 0; i < 8; i++) spawnNpc("cop");
  for (const g of GANGS) { const h = turfCenter(g); for (let i = 0; i < 5; i++) spawnNpc(g, h, 0, 90); }

  // ───────── состояние ─────────
  let life = null, online = null, crowd = null, extras = null, econ = null, guns = null, bag = null, shops = null, market = null, hub = null, meters = null; // модули города, создаются ниже
  let fogFar0 = 240;
  const ramps = createRamps(G); let heat = 0, atm = null, rampart = null;
  // крыша под ногами: дом ищем, когда шагнул
  const roofAt = { x: 1e9, z: 0, q: null }, roofUnder = (x, z, y) => { if (Math.hypot(x - roofAt.x, z - roofAt.z) > 0.15) { roofAt.x = x; roofAt.z = z; roofAt.q = G.roof(x, z); } const h = roofAt.q?.h || 0; return h <= y + 0.5 ? h : 0; };
  let paused = false;
  let lastDt = 0.016;
  let sprint = false;     // кнопка «Бег»
  let fpv = false;        // вид от первого лица
  const look = { yaw: 0, pitch: -0.12, carYaw: 0, idle: 0 }; // куда смотрит камера; idle — сколько секунд её не трогали
  // пока не загрузились тайлы вокруг — стоим (после телепорта, метро, такси)
  let loadingMap = false, loadReady = false;
  function loadAround(x, z) {
    loadingMap = true; loadReady = false;
    // пока района нет, под ногами пустая вода: закрываем её заставкой, экран и карточки остаются видны
    if (!menu.on) ui.wait.hidden = chunks.has(Math.floor(x / G.T) + "," + Math.floor(z / G.T));
    load(0.55, "Загружаю район"); return G.ensure(x, z, 700).then(() => { loadReady = true; load(0.62, "Строю район"); });
  }
  function finishLoad() {
    loadingMap = false;
    updateChunks(true); post.mark(); // после телепорта ждём сразу весь район, а не показываем по кусочку
    // заставка держится, пока не готовы и шейдеры, и картинки: иначе на миг был виден пустой лёд без домов
    if (!menu.on && !ui.wait.hidden) { waitGfx = true; waitAt = performance.now(); }
    api.resetClock();
  }
  let action = null; // { label, fn }
  let job = null;    // доставка: { to, pay, gray, left }
  let shift = null;  // работа: мент, почтальон или таксист
  let ms = null;     // текущее задание сюжета: таймер, враги, машина
  let raidT = 200 + Math.random() * 150;
  let curD = null;

  // ───────── интерфейс ─────────
  const ui = {
    hud: $("#city-hud"), cash: $("#c-cash"), safe: $("#c-safe"), goods: $("#c-goods"), goodsBox: $("#c-goods-box"),
    stars: [...document.querySelectorAll("#c-heat i")], map: $("#c-map"),
    quest: $("#c-quest"), hint: $("#c-hint"), act: $("#act-btn"), actT: $("#act-t"), actL: $("#act-l"), joy: $("#joy"), knob: $("#joy-knob"),
    carBtn: $("#c-car-btn"), district: $("#c-district"), invBtn: $("#c-inv-btn"),
    run: $("#run-btn"), view: $("#c-view-btn"), stamina: $("#c-stamina"), staminaFill: $("#c-stamina-fill"), cross: $("#c-cross"),
    lvl: $("#c-lvl"), rank: $("#c-rank"), lvlFill: $("#c-lvl-fill"),
    dlg: $("#dlg"), dlgTitle: $("#dlg-title"), dlgText: $("#dlg-text"), dlgBody: $("#dlg-body"), dlgOpts: $("#dlg-opts"), fade: $("#fade"), wait: $("#map-wait"),
  };
  quiet(ui);
  const mapCtx = ui.map.getContext("2d");
  const actK = { l: "", t: "" };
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
    // без мини-игры внутри это карточка сбоку от героя, город за ней виден
    ui.dlg.classList.toggle("card", !body); ui.hud.classList.add("talk");
    options.forEach((o, i) => {
      const b = document.createElement("button"), k = document.createElement("kbd"), t = document.createElement("span");
      b.className = "btn" + (o.main ? " btn-main" : ""); t.textContent = o.label;
      if (o.sub) { const s = document.createElement("small"); s.textContent = o.sub; t.append(s); }
      if (!body && i < 9) { k.textContent = i + 1; b.append(k); }
      b.append(t); if (o.pic) { const im = new Image(); im.src = o.pic; im.alt = ""; im.className = "opt-pic"; b.append(im); } b.disabled = !!o.disabled; if (!o.fn && !o.keep) b.dataset.quit = 1;
      b.addEventListener("click", () => { if (!o.keep) closeDialog(); o.fn?.(); });
      b.addEventListener("pointerenter", () => { if (!b.disabled) dlgMark(b); });
      ui.dlgOpts.append(b);
    });
    const L = [...ui.dlgOpts.children]; dlgMark(body ? null : L.find((b) => b.classList.contains("btn-main") && !b.disabled) || L.find((b) => !b.disabled));
    ui.dlg.hidden = false; ui.dlgOpts.scrollTop = 0; document.exitPointerLock?.();
  }
  const dlgMark = (b) => { for (const o of ui.dlg.querySelectorAll(".btn")) o.classList.toggle("sel", o === b); b?.scrollIntoView?.({ block: "nearest" }); };
  // клавиши: стрелки или W и S выбирают, E берёт, цифры сразу, Esc закрывает без ответа. Список станций в две колонки, по нему ходят и вбок
  const QUIT = /^(Уйти|Выйти|Назад|Не сейчас|Понял|Закрыть|Ясно|Отмена|Потом|Позже|Держись|Не надо|Остаться|Отойти|Отказаться|Бросить)/;
  window.addEventListener("keydown", (e) => {
    if (ui.dlg.hidden || (e.target instanceof HTMLInputElement && keyOf(e) !== "escape")) return;
    const k = keyOf(e), go = (b) => { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && b && !b.disabled) b.click(); };
    if (k === "escape") { go([...ui.dlgOpts.children].reverse().find((b) => !b.disabled && (b.dataset.quit || QUIT.test(b.querySelector("span")?.textContent || "")))); return; }
    const list = ui.dlgBody.querySelector(".metro-list"); if (!list && !ui.dlg.classList.contains("card")) return;
    const opts = [...ui.dlgOpts.children].filter((b) => !b.disabled), L = [...(list ? list.querySelectorAll(".btn") : []), ...opts], n = L.length - opts.length, at = L.findIndex((b) => b.classList.contains("sel"));
    const down = ["arrowdown", "s"].includes(k), up = ["arrowup", "w"].includes(k), side = n && at >= 0 && at < n ? (["arrowright", "d"].includes(k) ? 1 : ["arrowleft", "a"].includes(k) ? -1 : 0) : 0;
    if ((down || up || side) && L.length) { e.preventDefault(); const to = side ? Math.max(0, Math.min(n - 1, at + side)) : at < 0 ? 0 : at < n ? (down ? Math.min(n, at + 2) : at - 2) : at + (down ? 1 : -1); dlgMark(L[(to + L.length) % L.length]); } else if (["e", "enter"].includes(k)) go(L[at]); else if (!list && k >= "1" && k <= "9") go(ui.dlgOpts.children[+k - 1]);
  }, true);
  function closeDialog() {
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    ui.dlg.hidden = true; paused = false; ui.hud.classList.remove("talk"); api.resetClock();
  }
  const say = (title, text) => dialog({ title, text, options: [{ label: "Понял", main: true }] });

  let leaveT = 0;
  let kmhWas = -1; // что показывает спидометр
  function updateHud() {
    const short = (n) => (n >= 1e6 ? (Math.floor(n / 1e5) / 10).toString().replace(".", ",") + "М" : n >= 1e4 ? Math.floor(n / 1000) + "К" : fmt(n));
    ui.cash.textContent = short(C.cash);
    ui.safe.textContent = short(save.coins);
    ui.goodsBox.hidden = C.goods < 1;
    ui.goods.textContent = fmt(C.goods);
    ui.stars.forEach((el, i) => { el.style.opacity = 0.18 + Math.max(0, Math.min(1, heat - i)) * 0.82; });
    if (shift) {
      const left = `Осталось ${Math.max(0, Math.ceil(shift.left))} с`;
      if (shift.net) { const w = lan?.wanted() || []; ui.quest.textContent = `Патруль: задержано ${shift.caught}`; ui.hint.textContent = w.length ? `В розыске: ${w.slice(0, 3).join(", ")}${w.length > 3 ? ` и ещё ${w.length - 3}` : ""}. На карте оранжевые точки.` : "Пока никто не в розыске. Форму сдают в отделе."; }
      else if (shift.kind === "cop") { ui.quest.textContent = `${shift.guard ? "Охрана" : "Патруль"}: поймано ${shift.caught} из 3`; ui.hint.textContent = `Воры в оранжевом, на карте оранжевые точки. ${left}`; }
      else if (shift.kind === "promo") { ui.quest.textContent = `Флаеры: роздано ${shift.given} из ${PROMO_N}`; ui.hint.textContent = `Подходи к прохожим. ${left}`; }
      else if (shift.kind === "valet") { ui.quest.textContent = `Парковщик: тачка ${shift.n + 1} из 3, гони на парковку`; ui.hint.textContent = `${left}. Можно и угнать, но клиент заявит.`; }
      else if (shift.kind === "post") { ui.quest.textContent = `Почта: адрес ${shift.i + 1} из ${shift.stops.length}, ${shift.stops[shift.i].ref.name}`; ui.hint.textContent = `${left}. Успеешь, и сверху 200.`; }
      else { ui.quest.textContent = shift.stage === "pickup" ? `Такси: забери клиента, ${shift.from.ref.name}` : `Такси: вези в ${shift.to.ref.name}`; ui.hint.textContent = `За смену ${fmt(shift.earned)}.` + (shift.stage === "ride" ? ` ${left} до конца чаевых` : ""); }
    } else if (job) {
      ui.quest.textContent = (job.gray ? "Серая посылка: " : "Посылка: ") + job.to.ref.name;
      ui.hint.textContent = `Осталось ${Math.ceil(job.left)} с, заплатят ${fmt(job.pay)}`;
    } else if (online?.hud() || life?.hud(!!mission()) || extras?.hud() || crowd?.hud()) {
      const [q, h] = online?.hud() || life.hud(!!mission()) || extras.hud() || crowd.hud();
      ui.quest.textContent = q; ui.hint.textContent = h;
    } else {
      const m = mission();
      ui.quest.textContent = m ? m.title : C.mode === "free" ? "Москва твоя" : "Сюжет пройден. Москва твоя";
      let hint = m ? m.hint : "Скупай бизнесы, особняки и тачки.";
      if (m && ms) {
        if (m.type === "beat") hint = `Уложено ${ms.beaten} из ${m.n}. ` + hint;
        if (m.type === "cash") hint = `Есть ${fmt(money())} из ${fmt(m.amount)}. ` + hint;
        if ((m.type === "tail" || m.type === "catch") && ms.car) hint = `До машины ${Math.round(Math.hypot(ms.car.x - P.x, ms.car.z - P.z))} м. ` + hint;
        if (ms.t > 0 && m.type !== "escape") hint = `Осталось ${Math.ceil(ms.t)} с. ` + hint;
      }
      ui.hint.textContent = hint;
    }
    // за рулём «Выйти» не висит посреди дороги: в углу, пока стоишь
    { const lv = !!(action?.leave && P.car), go = lv && Math.abs(P.car.v || 0) > 1.5; leaveT = lv && !go ? leaveT + lastDt : 0; ui.act.classList.toggle("side", lv); ui.act.hidden = !action || go || leaveT > 5; }
    holdUpdate(lastDt);
    ui.run.hidden = !!P.car;
    const bo = P.boost > 0 ? Math.ceil(P.boost) : 0; if (bo) ui.stamina.dataset.t = bo >= 60 ? `Энергетик ${Math.floor(bo / 60)}:${String(bo % 60).padStart(2, "0")}` : `Энергетик ${bo} с`; ui.stamina.classList.toggle("boost", !!bo);
    const kv = P.car && !inside ? Math.abs(Math.round((P.cv || 0) * 6.84)) : -1; if (kv !== kmhWas) { if (!ui.kmh) { ui.kmh = document.createElement("div"); ui.kmh.id = "c-kmh"; ui.kmh.append(document.createElement("b"), " км/ч"); $("#city-hud").append(ui.kmh); } ui.kmh.hidden = kv < 0; if (kv >= 0) ui.kmh.firstChild.textContent = kv; ui.kmh.classList.toggle("fast", kv > 230); kmhWas = kv; }
    const nos = P.car && P.nosMax > 0; if (nos) ui.stamina.dataset.t = P.burn ? "Закись" : P.nos >= 0.995 ? "Закись: Shift" : "Закись копится"; ui.stamina.classList.toggle("nos", !!nos);
    ui.stamina.hidden = P.car ? !nos : !bo && P.stamina >= 99.5 && !P.running;
    ui.staminaFill.style.width = (nos ? P.nos * 100 : bo ? 100 : P.stamina) + "%";
    ui.stamina.classList.toggle("low", P.stamina < 25);
    ui.cross.classList.toggle("hot", !!action);
    ui.carBtn.hidden = !C.garage.length;
    ui.carBtn.classList.toggle("on", !!P.car?.own);
    if (action && (action.label !== actK.l || (action.title || "") !== actK.t)) { actK.l = action.label; actK.t = action.title || ""; ui.actT.textContent = actK.t; ui.actL.textContent = actK.l; }
    if (life) {
      const l = life.level();
      if (ui.lvl.textContent !== String(l)) { ui.lvl.textContent = l; ui.rank.textContent = life.rank(); }
      ui.lvlFill.style.width = Math.round(life.levelProgress() * 100) + "%";
    }
  }

  function event(ev) {
    life?.onEvent(ev);
    extras?.onEvent(ev); econ?.onEvent(ev);
    const m = mission();
    if (m?.type === "ev" && m.ev === ev && ms) completeMission();
  }

  // quiet: рост розыска не от твоего дела (свидетель дозвонился), без новых свидетелей
  function addHeat(v, quiet) {
    if (v > 0 && extras?.stream) v *= 1.15; // зрители стрима стучат
    if (v > 0) v *= masks?.hide() ?? 1; // лица не видно
    if (v > 0) X.hunt?.spot(); // шум: теперь знают, где ты
    heat = Math.max(0, Math.min(5, heat + (v > 0 && life ? v * life.heatMul() : v)));
    let live = false;
    try { live = active && !inside; } catch { live = false; }
    if (v > 0 && !quiet && live) { econ?.crime(v); crowd?.witness(econ ? econ.witnessChance() : 0.5); }
  }

  // ───────── деньги ─────────
  const safeCap = () => (atm?.limit() || 0) + HOME_LEVELS[C.home].safe + HOUSES.reduce((a, h) => a + (C.houses[h.id] ? h.safe : 0), 0);
  const money = () => C.cash + save.coins + (lan?.free ? 1e9 : 0);
  function pay(price) {
    // сначала из кармана, остальное из сейфа
    if (lan?.free) return true; // свой сервер, «Всё бесплатно»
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
    if (st.issue) return Math.min(b.cap * st.lvl, st.frozen || 0);
    return Math.min(b.cap * st.lvl, bizRate(b, st) * ((Date.now() - st.last) / 60000));
  }
  const shopClosed = (s) => (Date.now() - (C.shops[s.id] || 0)) / 1000 < SHOP_REOPEN;

  // ───────── дом ─────────
  // ───────── бизнесы ─────────
  function fenceOption(rate) {
    const v = Math.floor(C.goods * rate);
    return { label: `Сдать хабар за ${fmt(v)}`, sub: rate < 1 ? "Толик берёт 70% цены" : "твой ломбард, полная цена", disabled: C.goods < 1, fn: () => {
      C.cash += v; C.goods = 0; api.persist(); api.sfx.big(); api.toast(`Хабар сдан, +${fmt(v)} налом`); event("fence");
    } };
  }
  const lootOption = (rate) => ({ label: "Сдать вещи из сумки", sub: "полцены, без вопросов", disabled: !bag.lootValue(), fn: () => market.sell(rate, "Ломбард") });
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
        text: st.issue ? `${life.ISSUES[st.issue.kind].name}! ${life.ISSUES[st.issue.kind].text} В кассе застыло ${fmt(reg)}.` : `Уровень ${st.lvl}, охрана ${st.guard} из 3. Касса ${fmt(reg)}, капает ${fmt(bizRate(b, st))} в минуту, даже когда тебя нет в игре.` + turfNote(b),
        options: [
          ...(life ? life.issueOptions(b) : []),
          { label: `Забрать выручку ${fmt(reg)}`, main: !st.issue, disabled: reg < 1 || !!st.issue, fn: () => collectBiz(b) },
          ...(b.fence ? [fenceOption(1), lootOption(0.6)] : []),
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
    const rival = online?.ownerOf("biz", b.id);
    if (rival) {
      const v = online.raidAmount("biz", b);
      dialog({
        title: b.name,
        text: `Это бизнес игрока ${rival.nick}. Можно обнести его кассу: простоишь у неё ${40} секунд, а хозяину сразу придёт уведомление. Успеет приехать — сорвёт налёт.`,
        options: [
          ...(b.fence ? [fenceOption(0.7), lootOption(0.45)] : []),
          ...(b.picks ? [picksOption(), gearOption()] : []),
          { label: `Грабить кассу игрока`, main: true, sub: life.level() < 2 ? "откроется на 2 уровне" : `примерно ${fmt(v)}`, disabled: life.level() < 2 || !!online.myRaid, fn: () => { dutyCrime(); online.startRaid("biz", b, P.x, P.z); } },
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
          ...(b.fence ? [fenceOption(0.7), lootOption(0.45)] : []),
          ...(b.picks ? [picksOption(), gearOption()] : []),
          ...(b.gamble ? gambleOptions(b) : []),
          { label: "Вскрыть кассу", main: true, disabled: reg < 20, sub: reg < 20 ? "касса пустая, зайди позже" : `нужна отмычка, у тебя ${C.picks}`, fn: () => crack(b) },
          { label: `Отжать у ${O.gang ? "банды" : O.bossFrom}`, sub: `${fmt(buyout)}`, disabled: money() < buyout, fn: () => {
            if (!pay(buyout)) return;
            C.npc[b.id + ":taken"] = true; C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; afterBuy("biz", b, buyout);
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
          api.toast("Бизнес твой", 1800); event("buy:" + b.id); afterBuy("biz", b, b.price);
        } },
        ...(b.fence ? [fenceOption(0.7), lootOption(0.45)] : []),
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
  function lockpick({ title, tol = 10, onWin: win, quit = "Бросить", onQuit }) {
    if (C.picks < 1) { noPicks(); return; }
    tol += life ? life.lockTol() : 0;
    const onWin = () => { life?.skillXp("lock", 25); win(); };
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
          if (C.picks < 1) { over = true; closeDialog(); if (onQuit) { api.toast("Последняя отмычка сломалась", 1600); onQuit(); } else say("Отмычки кончились", "Последняя сломалась. Купи ещё в ломбарде или в Табачке."); return; }
          info(hint + " Хрусь, отмычка сломалась, достал новую.");
        } else {
          api.sfx.coin();
          info(hint);
        }
      }, 420);
    };
    dialog({ title, body: wrap, options: [
      { label: "Повернуть", main: true, keep: true, fn: turn },
      { label: quit, fn: () => { over = true; closeDialog(); onQuit?.(); } },
    ] });
  }

  // драка: долби кнопку, пока шкала не дойдёт до конца, противник её отжимает
  function mash({ title, text, onWin: win, onFail, quit }) {
    const onWin = () => { life?.skillXp("fight", 30); win(); };
    const hit = 0.09 + (life ? life.fightPow() : 0);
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
        power += hit; api.sfx.coin();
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

  // ───────── магазины: заходим внутрь (shopint.js) ─────────
  const kindOf = (s) => ({ grocery: "shop:convenience", pharmacy: "pharmacy", jewelry: "shop:jewelry", exchange: "bureau_de_change" }[s.id]
    || (/аптек|36,6|горздрав|ригла/i.test(s.name) ? "pharmacy" : /ювелир|золот|часы/i.test(s.name) ? "shop:jewelry" : /обмен|банк|сбер|втб/i.test(s.name) ? "bureau_de_change" : /бутик|цум|одежд|мода/i.test(s.name) ? "shop:clothes" : /винн|вино|красное/i.test(s.name) ? "shop:wine" : /связ|мтс|билайн|мегафон|техник/i.test(s.name) ? "shop:mobile_phone" : /кофе|кафе|ресторан|бар/i.test(s.name) ? "cafe" : "shop:convenience"));
  function openShop(s) {
    const mk = markers.find((m) => m.ref === s) || P;
    shops.visit({ id: s.id, kind: kindOf(s), name: s.name, x: mk.x, z: mk.z, marker: true });
  }

  // быстрый налёт без захода внутрь: вагон метро, частный дом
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
      life?.bigJob?.(1, cash() + goods(), ""); event("robshop:" + s.id);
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
    const rival = !C.houses[h.id] && online?.ownerOf("house", h.id);
    if (rival) {
      dialog({
        title: h.name,
        text: `Дом игрока ${rival.nick}. Вскроешь дверь и будешь выносить вещи 40 секунд, хозяину придёт уведомление.`,
        options: [
          { label: "Обнести дом игрока", main: true, sub: life.level() < 2 ? "откроется на 2 уровне" : `нужна отмычка, примерно ${fmt(online.raidAmount("house", h))}`, disabled: life.level() < 2 || !!online.myRaid, fn: () => {
            dutyCrime();
            lockpick({ title: "Дверь: " + h.name, tol: h.big ? 8 : 11, onWin: () => online.startRaid("house", h, P.x, P.z) });
          } },
          { label: "Уйти" },
        ],
      });
      return;
    }
    if (C.houses[h.id]) {
      const r = rent(h);
      dialog({
        title: h.name,
        text: `Твой дом. Сейф тут добавляет ${fmt(h.safe)} к общему. Жильцы платят ${fmt(h.rate)} в минуту, накопилось ${fmt(r)}.`,
        options: [
          { label: "Зайти внутрь", main: true, fn: () => enterInterior("home", h.big ? 4 : 3) },
          { label: `Забрать аренду ${fmt(r)}`, disabled: r < 1, fn: () => { C.cash += Math.floor(r); C.houses[h.id].last = Date.now(); api.persist(); api.toast(`+${fmt(r)} налом`); } },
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
        { label: `Купить за ${fmt(h.price)}`, main: closed, sub: life.level() < life.houseLevel(h) ? `особняки с ${life.houseLevel(h)} уровня` : "", disabled: money() < h.price || life.level() < life.houseLevel(h), fn: () => {
          if (!pay(h.price)) return;
          C.houses[h.id] = { last: Date.now() }; api.persist(); refreshMarkers(); api.sfx.big(); afterBuy("house", h, h.price);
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
          const need = life.carLevel(r.price);
          return { label: `${r.name} за ${fmt(r.price)}`, sub: life.level() < need ? `с ${need} уровня` : `скорость ${r.speed}`, disabled: money() < r.price || life.level() < need, fn: () => {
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
  // где твоя тачка стоит сейчас: из неё вышел, она ждёт, в багажнике вещи
  let ownCar = null;
  const rearOf = (c, k = 0.35) => { const L = (CAR_SPECS[c.g.userData.shape] || CAR_SPECS.sedan).L / 2 + k; return { x: c.x + Math.sin(c.dir) * L, z: c.z + Math.cos(c.dir) * L }; };
  function trunkAct(c, near) {
    const r = rearOf(c), d = Math.hypot(P.x - r.x, P.z - r.z);
    if (d > 1.5) return;
    if (c.own) near(d - 0.6, { title: "Багажник", label: "Открыть", fn: () => { api.sfx.tone(180, 0.12, "triangle", 0.08, 60); bag.openTrunk(c.id, c.name); } });
    else if (c.boot) near(d - 0.6, { title: "Чужой багажник", label: "Открыть", fn: () => openBoot(c) });
    else if (!c.open) near(d - 0.6, { title: "Багажник", label: `Вскрыть, отмычек ${C.picks}`, fn: () => { if (shift) { api.toast("Ты на смене, не до этого", 1400); return; } lockpick({ title: "Багажник", tol: 13, quit: "Отойти", onWin: () => { c.boot = bootLoot(c); addHeat(0.5); openBoot(c); } }); } });
  }
  const openBoot = (c) => bag.open({ title: "Чужой багажник", slots: () => c.boot, takeOnly: true });
  // в дорогой тачке и лежит дорогое
  function bootLoot(c) {
    const lux = Math.min(1, (c.value || 200) / 1500), S = Array(8).fill(null), n = 1 + Math.floor(Math.random() * 3.4);
    const A = ["tools", "radio", "tyres", "booze", "jacket", "snack", "sneakers"], B = ["laptop", "handbag", "perfume", "camera", "wine", "swiss", "bonds", "painting"];
    for (let i = 0; i < n; i++) bag.put(S, pickR(Math.random() < 0.15 + lux * 0.6 ? B : A), 1 + (Math.random() < 0.3 ? 1 : 0));
    if (Math.random() < 0.07) { const w = pickR(["bat", "crowbar", "osa", "pm"]); bag.put(S, w, 1, { mag: 0 }); }
    return S;
  }
  // куда поставить тачку, чтобы не воткнуть её в чужую или в стену: ищем вокруг игрока
  function carSpot() {
    const busy = (x, z) => [...cars, ...pcars, ...traffic, ownCar, rentC].some((c) => c && Math.hypot(c.x - x, c.z - z) < 4.7);
    for (const r of [0, 3, 4.5, 6, 8, 10]) for (let k = 0; k < (r ? 10 : 1); k++) {
      const a = P.dir + (k / 10) * Math.PI * 2, x = P.x - Math.sin(a) * r, z = P.z - Math.cos(a) * r, [cx, cz] = collide(x, z, 1.7, P);
      if (Math.hypot(cx - x, cz - z) < 0.3 && !busy(x, z)) return { x, z, dir: P.dir };
    }
    return { x: P.x, z: P.z, dir: P.dir };
  }
  // взятая напрокат: ездит как своя, но время тикает
  let rentC = null;
  function rentCar(r, price, sec) {
    if (P.car) { api.toast("Сначала выйди из тачки", 1200); return; }
    if (!pay(price)) return;
    if (rentC) { crash.drop(rentC); scene.remove(rentC.g); }
    const { g } = buildCar(r.color, false, r.id);
    rentC = { g, own: true, rent: true, id: "rent", name: r.name, speed: r.speed, open: true, ...carSpot(), left: sec };
    enterCar(rentC); api.persist(); api.toast(`«${r.name}» твоя на ${Math.round(sec / 60)} минут`, 1600);
  }
  // патрульная тачка на смену: забираешь у дежурного, сдаёшь вместе с формой
  function patrolCar(shape) {
    leaveInterior(); if (P.car) exitCar(false); if (rentC) { crash.drop(rentC); scene.remove(rentC.g); }
    const S = CAR_SPECS[shape], { g, lights } = buildCar(null, true, shape); rentC = { g, lights, own: true, rent: true, cop: true, patrol: true, arm: 0.35, id: "patrol", name: shape === "sedan" ? "Патрулька" : `Патрульная ${S.name}`, speed: shape === "sedan" ? 24 : S.speed * 1.1, open: true, ...carSpot(), left: Infinity };
    enterCar(rentC); api.toast(`${rentC.name} твоя до конца смены`, 1700);
  }
  const rentTime = () => { if (rentC.patrol) return "служебная"; const s = Math.max(0, Math.ceil(rentC.left)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function updRent(dt) {
    if (!rentC || (rentC.left -= dt) > 0) return;
    if (P.car === rentC) exitCar(true); else scene.remove(rentC.g);
    rentC = null; api.toast("Аренда кончилась, тачку забрали", 2000);
  }
  function ownCarToggle() {
    if (paused) return;
    if (P.car?.own) { exitCar(false); return; }
    if (P.car) { api.toast("Ты уже за рулём", 1200); return; }
    if (shift && shift.kind !== "post") { api.toast("Ты на смене", 1200); return; }
    const r = RIDES.find((x) => x.id === C.ride) || RIDES.find((x) => x.id === C.garage[0]);
    if (!r) return;
    if (ownCar && ownCar.id === r.id && Math.hypot(ownCar.x - P.x, ownCar.z - P.z) < 25) { enterCar(ownCar); return; }
    if (ownCar) { crash.drop(ownCar); scene.remove(ownCar.g); }
    const { g } = buildCar(rideColor(r), false, r.id, scene, false, C.plate?.[r.id], carLook(C, r));
    ownCar = null; ownCar = { g, own: true, id: r.id, name: r.name, speed: r.speed, open: true, ...carSpot() };
    flex.dress(ownCar, r); salon.dressCar(ownCar);
    enterCar(ownCar);
    api.toast(`«${r.name}» подана`, 1200);
  }
  ui.carBtn.addEventListener("click", ownCarToggle);
  // перекрасил или поменял номер: своя тачка на улице и в гараже меняется сразу
  function refreshOwn(id) {
    if (ownCar?.id === id) {
      const r = RIDES.find((x) => x.id === id), was = ownCar.g, { g } = buildCar(rideColor(r), false, id, was.parent || scene, false, C.plate?.[id], carLook(C, r));
      g.position.copy(was.position); g.rotation.copy(was.rotation); g.visible = was.visible; was.parent?.remove(was); ownCar.g = g; g.userData.body = ownCar.body || null; flex.dress(ownCar, r); salon.dressCar(ownCar);
    }
    if (inside?.kind === "garage") { const { x, z, dir } = inside; enterInterior("garage", inside.level); Object.assign(inside, { x, z, dir }); }
  }


  // ───────── внутри: своё жильё и гараж ─────────
  const items = createItems(THREE, { TX, envMap: cars3d.envMap, renderer });
  const ITEM_NAME = nameOf;
  const interiors = createInteriors(THREE, { envMap: cars3d.envMap, buildCar, CAR_SPECS, TX });
  const inCam = new THREE.PerspectiveCamera(50, 1, 0.05, 120);
  let inside = null; // { R, kind, x, z, dir, phase, moving }
  function garageRides() {
    return C.garage.map((id) => RIDES.find((r) => r.id === id)).filter(Boolean).map((r) => ({ id: r.id, name: r.name, color: rideColor(r), num: C.plate?.[r.id], look: carLook(C, r) }));
  }
  function enterInterior(kind, level = C.home) {
    if (P.car) { api.toast("Сначала выйди из тачки", 1200); return; }
    const was = inside;
    const R = kind === "garage" ? interiors.garage(garageRides(), { level }) : interiors.home(level);
    if (was) was.R.scene.remove(hero.root); else scene.remove(hero.root);
    R.scene.add(hero.root);
    R.scene.add(inCam);
    startInside(R, kind, level);
    if (!C.flags.homeTip) { C.flags.homeTip = true; api.toast("Подходи к вещам: сейф, шкаф, ноутбук, кровать. Глаз вверху — вид от первого лица", 3200); }
  }
  // зайти в любую собранную комнату: магазин, чёрный рынок
  function enterRoom(R, kind, shop = null) {
    api.snd?.play("doorIn", { v: 0.55 });
    if (P.car) { api.toast("Сначала выйди из тачки", 1200); return false; }
    if (inside) inside.R.scene.remove(hero.root); else scene.remove(hero.root);
    R.scene.add(hero.root); R.scene.add(inCam);
    startInside(R, kind, 0); inside.shop = shop; if (shop && kind !== "station" && kind !== "market") ui.hud.classList.add("in-shop");
    return true;
  }
  function startInside(R, kind, level) {
    inside = { R, kind, level, x: R.spawn.x, z: R.spawn.z, dir: R.spawn.dir, phase: 0, moving: false, cx: R.spawn.x, cz: R.spawn.z };
    look.yaw = R.spawn.dir; look.pitch = -0.12; tp.dist = tp.fov = tp.hold = 0; guns?.stopFire();
    ui.hud.classList.add("indoors");
    api.sfx.tone(240, 0.09, "triangle", 0.05, -60);
  }
  function leaveInterior() {
    if (inside) api.snd?.play("doorOut", { v: 0.55 });
    if (!inside) return;
    inside.shop?.leave?.(); guns?.stopFire(); tp.dist = tp.fov = tp.hold = 0;
    inside.R.scene.remove(hero.root);
    // теневые карты и таблички комнаты видеокарте больше не нужны
    inside.R.scene.traverse((o) => { if (o.isLight && o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } });
    for (const q of inside.R.trash || []) q.dispose();
    scene.add(hero.root); eye.on = false;
    inside = null;
    ui.hud.classList.remove("indoors", "in-shop");
  }
  function openHome() { enterInterior("home"); }
  function openSafe() {
    const room = Math.max(0, safeCap() - save.coins);
    dialog({
      title: "Сейф",
      text: `В сейфе ${fmt(save.coins)} из ${fmt(safeCap())}. В кармане ${fmt(C.cash)}. Деньги в сейфе копы не заберут. ${atm.note()}`,
      options: [
        { label: "Положить чистый нал", sub: fmt(Math.min(room, atm.clean())), disabled: atm.clean() < 1 || room < 1, main: true, fn: () => {
          api.toast(`В сейфе +${fmt(atm.put(room, 0, "в сейф"))}`);
        } },
        { label: "Взять 500", disabled: save.coins < 1, fn: () => { const v = Math.min(500, save.coins); save.coins -= v; C.cash += v; api.persist(); } },
        { label: "Взять 5000", disabled: save.coins < 1, fn: () => { const v = Math.min(5000, save.coins); save.coins -= v; C.cash += v; api.persist(); } },
        { label: "Схрон: вещи и стволы", sub: "сюда менты не доберутся", fn: () => bag.openStash() },
        { label: "Закрыть" },
      ],
    });
  }
  function sleep() {
    dialog({
      title: "Кровать",
      text: heat > 0.05 ? "Ляжешь, и про тебя забудут: розыск в ноль. Проснёшься утром с полной дыхалкой." : "Проспишь до утра, дыхалка полная.",
      options: [
        { label: "Лечь спать", main: true, fn: () => {
          heat = 0; calmAll(); P.stamina = 100;
          if (C.settings.time === "auto") { C.clockShift = (C.clockShift || 0) + ((rawH(8) - rawH(gameHour()) + 24) % 24) * 60000; }
          api.persist(); api.toast("Выспался. Утро, 08:00", 1800);
        } },
        { label: "Не сейчас" },
      ],
    });
  }
  function openTv() {
    const list = C.news.slice(-5).reverse();
    dialog({ title: "Новости Москвы", text: list.length ? list.map(([t, x]) => `${t} · ${x}`).join("\n") : "Пока тихо. Город ждёт, что ты натворишь.", options: [{ label: "Выключить" }] });
  }
  function eatFridge() {
    P.stamina = 100; P.boost = Math.max(P.boost || 0, 15);
    api.toast("Перекусил: дыхалка полная, 15 секунд бегаешь быстрее", 1800);
  }

  // ноутбук: переезд и заработок из дома
  C.farm = Object.assign({ rigs: 0, last: Date.now() }, C.farm || {});
  C.flip = C.flip || null; // { id, buy, sell, ready }
  C.blogAt = C.blogAt || 0;
  const FARM_PRICE = (n) => 4000 + n * 2500, FARM_RATE = 45; // в минуту с одной фермы
  const farmIncome = () => Math.min(C.farm.rigs * FARM_RATE * 180, C.farm.rigs * FARM_RATE * ((Date.now() - C.farm.last) / 60000));
  function openLaptop() {
    const next = HOME_LEVELS[C.home + 1];
    const inc = Math.floor(farmIncome());
    const flipLeft = C.flip ? Math.max(0, Math.ceil((C.flip.ready - Date.now()) / 1000)) : 0;
    const blogLeft = Math.max(0, Math.ceil((C.blogAt - Date.now()) / 1000));
    const blogPay = Math.round(150 * sty() * (1 + C.home * 0.5));
    dialog({
      title: "Ноутбук",
      text: `Ферма: ${C.farm.rigs} шт., капает ${fmt(C.farm.rigs * FARM_RATE)} в минуту, накопилось ${fmt(inc)}.`,
      options: [
        { label: `Забрать с фермы ${fmt(inc)}`, main: inc > 0, disabled: inc < 1, fn: () => { C.cash += inc; C.farm.last = Date.now(); api.persist(); api.sfx.big(); api.toast(`+${fmt(inc)} с фермы`); openLaptop(); } },
        { label: `Купить ферму за ${fmt(FARM_PRICE(C.farm.rigs))}`, sub: `+${FARM_RATE} в минуту, даже когда ты не в игре`, disabled: money() < FARM_PRICE(C.farm.rigs) || C.farm.rigs >= 10, fn: () => {
          if (inc > 0) { C.cash += inc; }
          if (!pay(FARM_PRICE(C.farm.rigs))) return;
          C.farm.rigs++; C.farm.last = Date.now(); api.persist(); api.toast(`Ферм: ${C.farm.rigs}`); openLaptop();
        } },
        C.flip
          ? { label: flipLeft ? `Перепродажа «${C.flip.name}»: ещё ${flipLeft} с` : `Продать «${C.flip.name}» за ${fmt(C.flip.sell)}`, main: !flipLeft, disabled: flipLeft > 0, fn: () => {
            C.cash += C.flip.sell; api.toast(`Перепродал, +${fmt(C.flip.sell - C.flip.buy)} чистыми`, 1800); news(`Перекуп заработал на «${C.flip.name}»`); C.flip = null; api.persist(); api.sfx.big(); openLaptop();
          } }
          : flipOffer(),
        { label: blogLeft ? `Блог: новый пост через ${blogLeft} с` : `Выложить пост в блог: +${fmt(blogPay)}`, sub: "чем стильнее шмот и круче дом, тем больше платят", disabled: blogLeft > 0, fn: () => {
          C.cash += blogPay; C.blogAt = Date.now() + 90000; api.persist(); api.sfx.coin(); api.toast(`Пост залетел: +${fmt(blogPay)}`); openLaptop();
        } },
        next ? { label: `Переехать: ${next.name}`, sub: `${fmt(next.price)}, сейф до ${fmt(next.safe)}`, disabled: money() < next.price, fn: () => {
          if (!pay(next.price)) return;
          C.home++; api.persist(); rebuildHome(); api.sfx.big(); api.toast("Новый дом: " + next.name, 1800); event("home" + C.home);
          enterInterior("home");
        } } : { label: "Лучше жилья в Москве нет", disabled: true },
        { label: "Закрыть" },
      ],
    });
  }
  // перекуп: берёшь тачку с объявления, через пару минут продаёшь дороже
  function flipOffer() {
    const pool = RIDES.filter((r) => r.price <= Math.max(3000, money() * 0.8));
    const r = pool.length ? pool[Math.floor((Date.now() / 120000) % pool.length)] : RIDES[0];
    const buy = Math.round(r.price * 0.55), sell = Math.round(r.price * 0.85);
    return { label: `Перекуп: «${r.name}» за ${fmt(buy)}`, sub: `через 2 минуты продашь за ${fmt(sell)}`, disabled: money() < buy, fn: () => {
      if (!pay(buy)) return;
      C.flip = { id: r.id, name: r.name, buy, sell, ready: Date.now() + 120000 }; api.persist(); api.toast("Тачка твоя, объявление висит", 1600); openLaptop();
    } };
  }
  function openGarageCar(id) {
    const r = RIDES.find((x) => x.id === id);
    if (!r) return;
    dialog({
      title: r.name,
      text: `${r.tag}. Скорость ${r.speed}.`,
      options: [
        { label: "Сесть и выехать", main: true, fn: () => { C.ride = r.id; api.persist(); leaveInterior(); ownCarToggle(); } },
        { label: "Стайлинг", sub: "диски, обвес, плёнка, свет, номер", fn: () => salon.open("style", r.id) },
        { label: "Тюнинг", sub: "мотор, тормоза, закись", fn: () => salon.open("tune", r.id) },
        { label: "Отойти" },
      ],
    });
  }
  function useSpot(s) {
    const id = s.id;
    if (id === "exit") leaveInterior();
    else if (id === "garage") enterInterior("garage", inside.level);
    else if (id === "home") enterInterior("home", inside.level);
    else if (id === "safe") openSafe();
    else if (id === "bed") sleep();
    else if (id === "wardrobe") openWardrobe();
    else if (id === "laptop") openLaptop();
    else if (id === "tv") openTv();
    else if (id === "fridge") eatFridge();
    else if (id === "piano") { api.sfx.coin?.(); api.toast("Сыграл «Собачий вальс». Соседи аплодируют", 1600); }
    else if (id === "bar") { api.toast("Налил себе сок. Бармен ты сам", 1400); }
    else if (id === "pool") { const w = Math.random() < 0.5; api.toast(w ? "Шар в лузе, красавчик" : "Промазал. Бывает", 1300); }
    else if (id.startsWith("car:")) openGarageCar(id.slice(4));
  }
  function insideUpdate(dt, mx, mz) {
    const I = inside, m = Math.min(1, Math.hypot(mx, mz));
    I.moving = m > 0.08;
    if (I.moving) {
      const run = (sprint || keys.has("shift")) && !P.knocked;
      const sp = (P.knocked ? 0.75 : run ? 4.4 : 1.3 + 1.8 * m) * sideways(mx, mz);
      const n = Math.hypot(mx, mz);
      [I.x, I.z] = I.R.collide(I.x + (mx / n) * sp * dt, I.z + (mz / n) * sp * dt, 0.28);
      I.dir = facing(I.dir, mx, mz, dt);
      I.phase += dt * (4 + sp * 1.4);
      I.gait = run ? 1 : 0.45;
    } else I.dir = facing(I.dir, 0, 0, dt);
    hop(dt, true);
    action = null; dots.begin();
    let best = 99;
    for (const s of I.R.spots) {
      if (!s.label || !s.r) continue;
      const d = Math.hypot(I.x - s.x, I.z - s.z); dots.add(s.x, 1.15, s.z, d, 9);
      if (d < s.r && d < best) { best = d; action = { label: s.label, fn: () => useSpot(s) }; }
    }
    if (I.shop) { P.moving = I.moving; P.running = I.moving && I.gait > 0.6; I.shop.update(dt, (d, a) => { if (d < best) { best = d; action = a; } }); }
  }
  function renderInside(now) {
    const I = inside, R = I.R;
    const t = now / 1000;
    R.update(t, art.night);
    hero.root.visible = true;
    hero.root.position.set(I.x, P.y, I.z);
    hero.root.rotation.set(0, I.dir, 0); attend(I.dir);
    pose(hero, I.phase, false, false, bag.fill(), I.moving ? I.gait : 0);
    hud.pose(hero, now, I.moving); knock.pose(hero, I.phase, I.moving);
    I.shop?.render(now);
    inCam.aspect = camera.aspect;
    if (fpv) {
      inCam.near = 0.05;
      eyeCam(inCam, I.x, I.z, lastDt, I.moving, I.gait > 0.6);
      guns.poseHero(hero, I.moving, I.gait > 0.6, I.phase, inCam); reachOut(inCam);
      R.cull?.(null);
    } else {
      guns.poseHero(hero, I.moving, I.gait > 0.6, I.phase); reachOut();
      shoulderCam(inCam, I.x, (P.knocked ? -0.2 : 0) + camLift(lastDt), I.z, lastDt, (x0, y0, z0, x1, y1, z1) => roomHit(R, x0, y0, z0, x1, y1, z1));
      inCam.near = 0.05;
      hero.root.visible = tp.dist > 0.55;
      R.cull?.(inCam.position);
    }
    inCam.updateProjectionMatrix();
    guns.render(lastDt);
    LK.fx = LK.sight = null; LK.exposure = 1.02; LK.dusk = 0.25; LK.night = 0; LK.bloom = 0.42; LK.thr = 1.0; LK.sat = 0.94; LK.sun = null; LK.ao = 0.95; LK.csm = null; LK.dens = 0; LK.lock = fpv ? 0.9 : tp.dist + 0.9;
    dots.flush(R.scene, renderer, dotsOn()); post.render(R.scene, inCam, LK);
    hud.update(lastDt, look.yaw, inCam); binds.update(lastDt);
  }

  // ───────── работа ─────────
  const busy = () => !!(shift || job || P.car || extras?.jobBusy());
  const inRange = (m, p, a, b) => { const d = Math.hypot(m.x - p.x, m.z - p.z); return d > a && d < b; };
  const farMarkers = (from, d, max = 520) => markers.filter((m) => m !== from && m.kind !== "taxi" && m.kind !== "home" && inRange(m, from, d, max));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function startCop(guard) {
    const net = !guard && !!lan?.on; // на сервере ловим живых игроков, смена без срока
    shift = { kind: "cop", net, guard: !!guard, pay: guard ? 400 : THIEF_PAY, left: net ? Infinity : 150, caught: 0, thieves: [] };
    for (let k = 0; k < (net ? 0 : 3); k++) {
      const n = spawnNpc("thief", P, 50, 150);
      n.state = "rob"; n.speed = 3.2;
      shift.thieves.push(n);
    }
    heat = 0; calmAll(); refreshHero();
    api.toast(guard ? "Костюм охранника твой. Лови воров на Рублёвке" : net ? "Форма твоя. Лови игроков в розыске" : "Форма твоя. Лови воров", 1800);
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
    const pass = people({ top: pick(LOOKS).top, pants: "#33363c" });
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
      if (rentC?.patrol) { if (P.car === rentC) exitCar(true); else { crash.drop(rentC); scene.remove(rentC.g); rentC = null; } }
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
      if (sh.net && !lan?.on) endShift("Сервер закрыт, смена кончилась"); else if (!sh.net && !sh.guard && lan?.on) endShift("На сервере своя служба: выйди на смену заново"); else if (sh.left <= 0) endShift(`Смена кончилась. Поймал ${sh.caught} из 3`);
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
          C.cash += bonus; life?.onEvent("post");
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
        C.cash += v; sh.earned += v; api.sfx.big(); api.persist(); life?.onEvent("taxi");
        api.toast(`Поездка +${fmt(sh.fare)}` + (tip ? `, чаевые +${fmt(tip)}` : ", без чаевых, долго ехал"), 1800);
        nextFare();
      }
    }
  }

  function catchThief(n) {
    n.dead = true; scene.remove(n.rig.root);
    const v = shift.pay;
    C.cash += v; shift.caught++; C.stats.thieves = (C.stats.thieves || 0) + 1; life?.onEvent("thief"); if (!shift.guard) station.caught(); api.sfx.big(); api.persist();
    if (shift.caught >= 3) { C.cash += 150; endShift(`Все трое пойманы. +${fmt(v)} и премия 150`); }
    else api.toast(`Задержан, +${v}`, 1500);
  }

  function copCaught(nick, h) { if (!shift?.net) return; const v = Math.round(600 * h); C.cash += v; shift.caught++; C.stats.thieves = (C.stats.thieves || 0) + 1; life?.onEvent("thief"); station.caught(); api.sfx.big(); api.persist(); hud.feed(`Ты задержал ${nick}`, "good"); api.toast(`${nick} задержан, +${fmt(v)}`, 2000); }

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
    P.car = c; c.open = true; if (c.body && c.bike && !c.body.upright) { c.body.upright = true; crash.phys.right(c.body); }
    P.x = c.x; P.z = c.z; P.dir = c.dir; P.cv = 0; P.steer = 0; tp.dist = 0; guns?.stopFire();
    if (c.bike === "moto") refreshHero(); hero.root.visible = !!c.bike; if (!c.bike) { api.snd?.play("carOpen", { v: 0.5 }); api.snd?.play("carShut", { v: 0.6, at: 0.5 }); } if (c.bike !== "scooter") api.snd?.play("start", { v: 0.6, at: c.bike ? 0.1 : 0.9 });
  }
  function exitCar(remove, thrown) {
    const c = P.car;
    if (!c) return; look.yaw = (fpv ? P.dir : tp.yaw) + (look.carYaw || 0); look.carYaw = 0; look.base = look.ret = null; const b0 = c.body, sp0 = b0 && !remove && !thrown && !c.bike && !inside ? Math.hypot(b0.vx, b0.vz) : 0; if (sp0 > 5.5) { const e = tumble(c, [b0.vx * 0.86 + Math.cos(P.dir) * 1.4, 1.1, b0.vz * 0.86 - Math.sin(P.dir) * 1.4], (sp0 - 5) * 2.2, 0, "асфальт"); if (e) return; }
    P.y = b0 ? Math.max(0, b0.F.cy - b0.F.ey) : 0; if (P.y < 0.3) P.y = 0; // вышел на трамплине, на крыше или в воздухе
    P.car = null; if (!c.bike) { api.snd?.play("carOpen", { v: 0.4 }); api.snd?.play("carShut", { v: 0.6, at: 0.45 }); }
    leaveCab(); if (hero.root.parent !== scene) scene.add(hero.root); if (c.bike === "moto") refreshHero(); hero.root.visible = true;
    if (c.body) { c.body.gas = c.body.steer = 0; c.body.hand = c.body.firm = false; c.body.wh = c.body.tc = c.body.aero = c.body.drift = 0; }
    if (c.valet || (c.lux && remove)) { crash.drop(c); scene.remove(c.g); return; }
    if (c.own && remove) { crash.drop(c); scene.remove(c.g); if (c === ownCar) ownCar = null; if (c === rentC) rentC = null; return; }
    P.cv = 0;
    if (remove && !c.net) c.cop ? resetPcar(c) : placeCar(c);
    else { c.x = P.x; c.z = P.z; c.dir = P.dir; [P.x, P.z] = collide(P.x + Math.cos(P.dir) * 1.8, P.z - Math.sin(P.dir) * 1.8, 0.4, P); }
  }
  function stealCar(c) {
    if (shift) { api.toast("Ты на смене, не до этого", 1400); return; }
    if (c.open) { enterCar(c); return; }
    lockpick({ title: "Угон", tol: 12, quit: "Отойти",
      onWin: () => { enterCar(c); addHeat(0.8); api.sfx.big(); api.toast("Заводится. Гони на разборку", 1800); },
    });
  }

  // ───────── сюжет «Флешка» ─────────
  // C.mode: "story" — идёт сюжет, "free" — взял 80 000 и живёт без сюжета
  const mission = () => (C.mode === "free" ? undefined : STORY[C.quest]);
  // в сюжете задания платят вдвое больше, а за каждую главу премия
  const CH_BONUS = [8000, 12000, 18000, 25000, 35000, 60000];
  const chapterOf = (q) => STORY.slice(0, q + 1).filter((m) => m.ch).length - 1;
  const START_FREE = 80000;
  const storyTotal = () => STORY.reduce((a, m) => a + (m.reward || 0) * 2, 0) + CH_BONUS.reduce((a, b) => a + b, 0);
  const missionRisky = () => { const m = mission(); return m && (m.time || ["escape", "chase", "tail", "catch", "beat"].includes(m.type)); };
  function cleanupMission() {
    if (!ms) return;
    for (const n of ms.goons) { n.dead = true; scene.remove(n.rig.root); }
    if (ms.car) { crash.extra.delete(ms.car); crash.drop(ms.car); scene.remove(ms.car.g); }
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
      const n = spawnNpc("goon", P, 10, 40);
      const a = Math.random() * Math.PI * 2;
      [n.x, n.z] = collide(P.x + Math.cos(a) * 16, P.z + Math.sin(a) * 16, 0.4, P);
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
    const earned = (m.reward || 0) * 2;
    if (earned) C.cash += earned;
    life?.onEvent("mission");
    const q = C.quest;
    C.quest++;
    // глава закрыта: следующее задание начинает новую или сюжет кончился
    let bonus = 0;
    if (!C.flags.tookFree && (m.end || !STORY[C.quest] || STORY[C.quest].ch)) {
      bonus = CH_BONUS[Math.min(CH_BONUS.length - 1, chapterOf(q))] || 0;
      save.coins += bonus;
    }
    api.persist(); api.sfx.big();
    api.toast("Задание выполнено" + (earned ? ` +${fmt(earned)}` : "") + (bonus ? `. Глава закрыта: премия ${fmt(bonus)} в сейф` : ""), bonus ? 2800 : 1800);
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
      const g = spawnNpc("goon", P, 40, 70);
      g.speed = 1.3;
      ms.goons.push(g);
    }
  }
  // уложил человека Глыбы из оружия
  function beatGoon(n) {
    const m = mission(); n.t = 1e9;
    if (ms && m?.type === "beat") ms.beaten++;
    if (ms && m?.type === "chase" && n === ms.runner) ms.caught = true; // подстрелил беглеца — тоже догнал
    addHeat(0.4); api.persist();
    api.toast(m?.type === "beat" && ms ? `Уложил. Осталось ${Math.max(0, m.n - ms.beaten)}` : ms?.caught ? "Упал. Подойди и забери" : "Уложил", 1500);
  }
  // в толпе попали в прохожего: на его месте падает настоящая модель
  function fallen(p) {
    const n = npcs.filter((q) => q.type === "walk" && q.state !== "down" && q.state !== "scared").sort((a, b) => Math.hypot(b.x - P.x, b.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z))[0];
    if (!n) return null;
    n.x = p.x; n.z = p.z; n.dir = p.dir || 0; n.e = null; n.state = "flee"; n.t = 4; n.hp = null; crowd.release(p);
    return n;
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
    const { g } = buildCar(m.type === "catch" ? "#e8e1cd" : "#16171b", false, m.type === "catch" ? "maybach" : "gelik");
    const c = { g, x: P.x, z: P.z, dir: 0, dist: 0, goal: m.steps * 48, speed: m.speed, ref: { name: "Машина" } };
    const sp = spotNear(P.x, P.z, 25, 70, (e) => carRoad(e) && e.cl <= 7);
    if (sp) { putOn(c, sp, 1); const [x, z, hx, hz] = aim(c, laneOff(c.e)); c.x = x; c.z = z; c.dir = Math.atan2(-hx, -hz); }
    crash.extra.add(c); return c;
  }
  function driveStoryCar(c, dt) {
    if (!c.e || crash.traffic(c, dt)) return;
    stepAgent(c, c.speed * dt, (e) => carRoad(e) && e.cl <= 7, true);
    const [x, z] = aim(c, laneOff(c.e));
    c.dist += follow(c, x, z, c.speed * 1.4, dt, 6);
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
      case "chase":
        if (ms.caught && Math.hypot(P.x - ms.runner.x, P.z - ms.runner.z) < 3) completeMission();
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
        else if (c.dist >= c.goal) completeMission();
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
    } else if (id === "energy") { P.boost = Math.max(P.boost || 0, 30); api.toast("Энергетик: 30 секунд бегаешь быстрее", 1800); }
    else if (id === "turbo") { P.boost = Math.max(0, P.boost || 0) + 600; P.stamina = 100; C.boost = P.boost; api.sfx.big(); api.toast("«Турбина»: 10 минут летаешь и не устаёшь", 2000); }
    else if (id === "cap") {
      heat = Math.max(0, heat - 1);
      for (const g of GANGS) C.gang[g].paid = Math.max(C.gang[g].paid, Date.now() + 120000);
      api.toast("Переоделся. Розыск ниже, банды не узнают", 1800);
    } else return;
    addItem(id, -1);
    api.sfx.coin();
  }
  const openInventory = () => bag.open();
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
    falls.drop(P);
    P.x = x; P.z = z; P.cv = 0; tp.dist = 0;
    calmAll();
    loadAround(x, z);
    for (const n of npcs) if (!n.gang && !n.thief) respawnNpc(n);
    for (const c of cars) placeCar(c);
    for (const pc of pcars) resetPcar(pc);
    for (const c of traffic) resetTraffic(c, 25, 260);
  }

  // ───────── метро и подземные переходы: входы стоят там же, где в Москве ─────────
  const METRO_FARE = 30, metroMk = new Map();
  // у входа без своей точки на карте делаем такую же запись, чтобы работал любой вход любой станции
  const metroOf = (w) => markers.find((m) => m.pit === w || m.door === w) || metroMk.get(w) || metroMk.set(w, { kind: "metro", id: "st-" + w.st.name, d: G.districtIdx(w.x, w.z), ref: { name: "Метро " + w.st.name }, name: "Метро " + w.st.name, x: w.x, z: w.z, [w.ux != null ? "pit" : "door"]: w }).get(w);
  let stationList = null;
  const stations = () => stationList || (stationList = (() => {
    const by = new Map(), nm = (s) => s.toLowerCase().replace(/ё/g, "е"); if (!G.under) return []; for (const w of [...G.under.p.filter((q) => q.st), ...G.under.doors]) { const c = G.I.stations.find((s) => nm(s[0]) === nm(w.st.name)), d = c ? Math.hypot(w.x - c[1], w.z - c[2]) : 0, b = by.get(w.st.name); if (!b || d < b[1]) by.set(w.st.name, [w, d]); }
    return [...by.entries()].map(([name, [w]]) => ({ name, w, st: w.st })).sort((p, q) => p.name.localeCompare(q.name, "ru"));
  })());
  // спустились, экран гаснет, вышли в другом месте лицом на улицу
  function dive(fn) { paused = true; ui.fade?.classList.add("on"); setTimeout(() => { fn(); ui.fade?.classList.remove("on"); paused = false; api.resetClock(); }, 520); }
  function emerge(w) { if (!w) return; const [x, z] = w.ux != null ? w.at(-1.6, 0) : [w.x, w.z]; P.x = x; P.z = z; P.cv = 0; P.dir = look.yaw = w.ux != null ? w.a : Math.atan2(-w.nx, -w.nz); look.pitch = -0.1; tp.dist = 0; }
  const exitName = (q, r) => { const s = under3d.street(r) || districtName(DISTRICTS[G.districtIdx(r.x, r.z)]?.id), n = Math.max(2, Math.round(Math.hypot(r.x - q.x, r.z - q.z) / 2)); let road = false; for (let k = 1; k < n; k++) { const x = q.x + ((r.x - q.x) * k) / n, z = q.z + ((r.z - q.z) * k) / n; if (G.tileAt(x, z)?.onRoad(x, z, 0)) { road = true; break; } } return s + (road ? ", через дорогу" : ", эта сторона"); };
  function crossUnder(q) {
    const L = (q.to || []).map((k) => G.under.p[k]).filter(Boolean), go = (r) => dive(() => { const [x, z] = r.at(-1.6, 0); emerge(r); loadAround(x, z); api.toast(exitName(q, r).split(",")[0], 1600); });
    if (!L.length) { api.toast("Дальше закрыто на ремонт", 1400); return; } if (L.length === 1) { go(L[0]); return; }
    dialog({ title: "Подземный переход", text: "Куда выходим?", options: [...L.map((r, i) => ({ label: exitName(q, r), sub: `${Math.max(5, Math.round(Math.hypot(r.x - q.x, r.z - q.z) / 5) * 5)} м отсюда${r.st ? ", у метро " + r.st.name : ""}`, main: !i, fn: () => go(r) })), { label: "Остаться" }] });
  }
  function openMetro(mk) {
    const D = DISTRICTS[mk.d];
    const wrap = document.createElement("div");
    wrap.className = "metro-list";
    const here = mk.ref.name.replace(/^(Метро|Станция) /, ""), had = new Set([here]);
    const add = (name, sub, m, w, col) => {
      const b = document.createElement("button"), s = document.createElement("small"); b.className = "btn metro-st";
      if (col) { const i = document.createElement("i"); i.style.background = col; b.append(i); }
      b.append(name); s.textContent = sub; b.append(s); b.disabled = money() < METRO_FARE;
      b.addEventListener("click", () => {
        closeDialog();
        if (!pay(METRO_FARE)) return;
        dive(() => { teleport(m ? m.x : w.x, m ? m.z : w.z); emerge(w); api.toast(`Метро ${name}. ${sub}`, 2600); event("metro"); });
      });
      wrap.append(b);
    };
    for (const m of markers) if (m.kind === "metro" && m !== mk) { const name = m.ref.name.replace(/^(Метро|Станция) /, ""), w = m.pit || m.door; if (had.has(name)) continue; had.add(name); add(name, DISTRICTS[m.d].name, m, w, w?.st.col); }
    for (const s of stations()) if (!had.has(s.name)) { had.add(s.name); add(s.name, DISTRICTS[G.districtIdx(s.w.x, s.w.z)]?.name || "Москва", null, s.w, s.st.col); }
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
        ...(mk.pit?.to?.length ? [{ label: "Перейти под улицей", fn: () => crossUnder(mk.pit) }] : []),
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
    const sp = spotNear(P.x, P.z, 120, 260, curbRoad);
    const p = sp ? G.along(sp.e, sp.s) : { x: P.x + 100, z: P.z, dx: 1, dz: 0 }, off = sp ? sp.e.w / 2 - 1.1 : 0;
    shift.to = { x: p.x - p.dz * off, z: p.z + p.dx * off, ref: { name: "Парковка" } };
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
    X.hunt?.spot(); for (const n of npcs) if (n.cop && n.state !== "down" && Math.hypot(n.x - P.x, n.z - P.z) < radius) { n.state = "chase"; n.cool = 0; }
  }
  function sendCars(k) {
    pcars.filter((c) => !c.zap).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, k).forEach((pc) => { pc.state = "chase"; pc.cool = 0; pc.path = pc.seek = null; }); X.hunt?.spot();
  }

  // ───────── остановка копом ─────────
  // из тачки тебя сначала надо вытащить: пока едешь, не возьмут, а встал — дёргают дверь
  let pullT = 0, cuffT = 0;
  function arrestTry(cop) {
    if (P.car && !P.car.taxi) {
      if (P.speed > 2.2) { pullT = Math.max(0, pullT - 0.05); return; }
      pullT += lastDt;
      if (pullT < 1.4) { if (!cop.warned) { cop.warned = true; api.toast("Мент дёргает дверь. Газуй!", 1300); api.sfx.hit(); } return; }
      pullT = 0; cop.warned = false;
      api.toast("Тебя выкинули из тачки мордой в асфальт", 1700);
    } else if (!P.car) {
      if (P.knocked || P.doll || P.cuffed) return;
      cuffT += lastDt * 2.2; knock.progress(cuffT / 1.3, P.handsUp ? "Сдаёшься…" : "Арест… вырывайся!"); if (cuffT < 1.3) return; cuffT = 0;
    }
    stopped(cop);
  }
  function calm(cop) { cop.cool = 25; cop.state = cop.car ? "back" : "walk"; }
  function calmAll() {
    X.hunt?.clear(); if (X.hunt) X.hunt.trail.t = 99;
    for (const n of npcs) if (n.cop && n.state === "chase") { n.state = "walk"; n.cool = 12; }
    for (const pc of pcars) if (pc.state === "chase") { pc.state = "back"; pc.cool = 12; }
  }
  // что нашли при обыске: товар, стволы, патроны. Багажник и схрон не трогают
  function seized() { const r = bag.confiscate(); masks.off(); return (r.v ? ` Товар на ${fmt(r.v)} изъяли.` : "") + (r.guns ? ` Стволы забрали: ${r.guns}.` : ""); }
  // очнулся: налик и товар при себе пропали, остальное цело
  const places = () => [{ id: "sklif", name: "Склиф", sub: "Больница на Сухаревке", x: 1016, z: -2405 }, { id: "home", name: "Твой дом", sub: G.addrOf(G.buildingAt(homeMarker.x, homeMarker.z, 25)) || "Схрон и гардероб рядом", x: homeMarker.x, z: homeMarker.z }, ...(hub ? [{ id: "bar", name: "Бар «Хапуга»", sub: "Свои дотащили", x: hub.door.x, z: hub.door.z }] : [])];
  function respawn(p, done) {
    ui.fade?.classList.add("on");
    setTimeout(() => {
      if (inside) { shops.S?.leave(true); leaveInterior(); }
      if (P.car) exitCar(true);
      bag.dropLoot(); C.cash = 0; heat = 0; calmAll(); job = null; if (shift) endShift("Смену сорвали"); if (ms && missionRisky()) failMission("Тебя вырубили.");
      done(); masks.off();
      const h = G.nearestEdge(p.x, p.z, walkRoad, 400), q = p.id === "sklif" && h ? G.along(h.e, h.s) : p; teleport(q.x, q.z);
      ui.fade?.classList.remove("on"); paused = false; api.resetClock(); api.persist(); hud.zone(p.name, "Очухался. Пропали нал и товар, остальное цело", 4000);
    }, 700);
  }
  function stopped(cop, byPlayer) {
    const notes = [];
    if (P.car?.taxi || P.car?.valet) { endShift("Смену сорвали"); notes.push("Смену сорвали."); }
    if (P.car?.own) exitCar(false);
    if (P.car) { exitCar(true); notes.push("Тачку забрали на штрафстоянку."); addHeat(0.5); }
    if (job?.gray) { job = null; notes.push("Серую посылку нашли и отобрали."); addHeat(1); }
    const checkOnly = heat < 0.5;
    const serious = heat >= 3 || !!(ms && missionRisky());
    const cash = C.cash;
    const bribe = Math.round(60 + heat * 90 + cash * 0.1);
    const lieChance = Math.max(0.1, 0.65 - heat * 0.12 + (cash < 100 ? 0.15 : 0));
    const bribeChance = Math.max(0.15, 0.9 - heat * 0.12);
    const jail = () => (serious ? sizo() : station());
    // серьёзный арест: СИЗО, три выхода
    const sizo = (fineK = 0.2) => {
      heat = 0; calmAll();
      if (ms && missionRisky()) failMission("Тебя закрыли в СИЗО.");
      const lawyer = Math.max(20000, Math.round(save.coins * 0.15));
      const sit = () => {
        const fine = Math.max(100, Math.round(save.coins * fineK)), lost = C.cash, goods = C.goods;
        C.cash = 0; C.goods = 0; save.coins = Math.max(0, save.coins - fine); job = null; life?.onJail(); econ?.rep(-5); const took = seized();
        C.clockShift = (C.clockShift || 0) + 6 * 60000; api.persist();
        say("СИЗО", `Отсидел до суда. Забрали ${fmt(lost)} налика${goods ? " и весь хабар" : ""}, штраф ${fmt(fine)} из сейфа.${took} Вышел через шесть часов.`);
        teleport(nearest((m) => m.kind === "station").x, nearest((m) => m.kind === "station").z);
      };
      const escape = () => {
        mash({ title: "Побег", text: "Замок открыт. Конвойный заметил, вали его!", onWin: () => {
          const s0 = spotNear(P.x + (Math.random() - 0.5) * 600, P.z + (Math.random() - 0.5) * 600, 0, 80), sp = s0 ? G.along(s0.e, s0.s) : { x: P.x, z: P.z };
          teleport(sp.x, sp.z); heat = 0; addHeat(3, true); life?.gainXp?.(60); event("escape");
          say("Побег", "Ушёл через двор СИЗО. Налик при тебе, но вся Москва тебя ищет: три звезды.");
        }, onFail: () => { api.toast("Скрутили при побеге. Штраф больше", 1800); sit2(); } });
      };
      const sit2 = () => { fineK = 0.3; sit(); };
      dialog({
        title: "СИЗО",
        text: `Майор Рябов закрыл тебя в СИЗО на Матросской. С розыском так просто не отпустят. В кармане ${fmt(C.cash)}, в сейфе ${fmt(save.coins)}.`,
        options: [
          { label: "Отсидеть", sub: `заберут налик и хабар, штраф ${Math.round(fineK * 100)}% сейфа`, fn: sit },
          { label: `Адвокат ${fmt(lawyer)}`, sub: "выйдешь сразу, налик и хабар при тебе", disabled: save.coins + C.cash < lawyer, fn: () => {
            let need = lawyer; const fromSafe = Math.min(save.coins, need); save.coins -= fromSafe; need -= fromSafe; C.cash -= need;
            api.persist(); api.sfx.coin(); say("Адвокат", "Нашёл ошибку в протоколе. Ты свободен.");
          } },
          { label: "Побег", main: true, sub: C.picks ? `вскрыть камеру отмычкой (есть ${C.picks}), потом конвойный` : "нужна отмычка", disabled: C.picks < 1, fn: () => {
            lockpick({ title: "Замок камеры", tol: 8, quit: "Сдаться", onWin: escape, onQuit: sit2 });
          } },
        ],
      });
    };
    const station = () => {
      const fine = Math.max(50, Math.round(save.coins * 0.1));
      const lost = C.cash, goods = C.goods;
      C.cash = 0; C.goods = 0; save.coins = Math.max(0, save.coins - fine); heat = 0; job = null; calmAll(); life?.onJail(); const took = seized(); api.persist();
      if (ms && (missionRisky())) failMission("Тебя забрали в отделение.");
      say("Отделение", `Рябов забрал ${fmt(lost)} налика${goods ? " и весь хабар" : ""}, выписал штраф ${fmt(fine)} из сейфа.${took} Отпустили утром.`);
      const st = nearest((m) => m.kind === "station");
      teleport(st.x, st.z);
    };
    if (byPlayer) { jail(); return; } // живой мент: без разговоров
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
        { label: "Рвануть", main: true, sub: "розыск вырастет, оторвись от них", fn: () => {
          addHeat(Math.max(0.6, 2 - heat), true); cop.cool = 2.2; cop.state = cop.car ? cop.state : "walk"; P.stamina = 100; P.boost = Math.max(P.boost || 0, 4);
          for (const n of npcs) if (n.cop && n !== cop && n.state !== "down" && Math.hypot(n.x - P.x, n.z - P.z) < 45) { n.state = "chase"; n.cool = 0; }
          api.toast("Беги! Оторвись или спрячься", 1500); event("run");
        } },
      ],
    });
  }

  // ───────── пока тебя не было и пока ты тут ─────────
  function raid(b, st, share, cap = Infinity) {
    const reg = register(b);
    const lost = Math.floor(Math.min(cap, reg * share));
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
    joy.id = e.pointerId; grab(ui.joy, e);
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
    const k = keyOf(e); keys.add(k); if (k === "b" && !paused && !e.repeat && P.car) flex.horn(true); if (k === " " && !paused) { e.preventDefault(); if (!e.repeat) P.ask = 0.16; } // пробел — прыжок и ручник, а не нажатие на кнопку, которая была в фокусе
    if ((k === "e" || k === "enter") && action && !paused) { if (action.hold) hold.on = true; else if (!e.repeat) { reachNow(); action.fn(); } }
  });
  window.addEventListener("keydown", (e) => { if (active && !paused && !e.repeat && keyOf(e) === "x" && !(e.target instanceof HTMLInputElement)) masks.quick(); });
  window.addEventListener("keyup", (e) => { const k = keyOf(e); keys.delete(k); if (k === "b") flex.horn(false); });
  // колесо зажато или C: осмотреться, не поворачивая героя
  window.addEventListener("mousedown", (e) => { if (e.button === 1 && active && !paused) { e.preventDefault(); keys.add("mid"); } });
  window.addEventListener("mouseup", (e) => { if (e.button === 1) keys.delete("mid"); });
  window.addEventListener("blur", () => { keys.clear(); hold.on = false; flex.horn(false); }); // свернул игру с зажатой клавишей
  // обычное действие — нажал, долгое (грести кассу, полку) — держишь
  let actHold = 0, lastTouch = matchMedia("(pointer: coarse)").matches;
  const hold = { on: false, t: 0, a: null };
  ui.act.addEventListener("click", () => { if (action && !paused && !action.hold) action.fn(); });
  ui.act.addEventListener("pointerdown", (e) => { if (action?.hold && !paused) { hold.on = true; grab(ui.act, e); } });
  for (const t of ["pointerup", "pointercancel"]) ui.act.addEventListener(t, () => { hold.on = false; });
  window.addEventListener("pointerdown", (e) => { lastTouch = e.pointerType !== "mouse"; }, true);
  window.addEventListener("keyup", (e) => { if (["e", "enter"].includes(keyOf(e))) hold.on = false; });
  function holdUpdate(dt) {
    const a = action;
    if (!a?.hold || !hold.on) { hold.t = 0; }
    else {
      if (hold.a !== a.key) { hold.a = a.key; hold.t = 0; }
      hold.t += dt;
      if (hold.t >= a.hold) { hold.t = 0; a.fn(); if (!a.again) hold.on = false; }
    }
    ui.act.style.setProperty("--p", a?.hold ? Math.round((hold.t / a.hold) * 100) + "%" : "0%");
    ui.act.classList.toggle("holding", !!a?.hold);
  }
  // бег: тап включает и выключает, удержание — бежит, пока держишь
  let runHold = 0;
  ui.run.addEventListener("pointerdown", (e) => { e.preventDefault(); runHold = performance.now(); sprint = !sprint; if (sprint) guns?.stopAim(); ui.run.classList.toggle("on", sprint); ui.run.setAttribute("aria-pressed", sprint); });
  ui.run.addEventListener("pointerup", () => { if (performance.now() - runHold > 450) { sprint = false; ui.run.classList.remove("on"); ui.run.setAttribute("aria-pressed", "false"); } });
  // вид от первого лица
  // ───────── вид из глаз ─────────
  // камера сидит на голове своего же тела. Покачивание шага берём настоящее, но вполсилы, чтобы не укачивало
  const eye = { a: new THREE.Vector3(), on: false }, eh = new THREE.Vector3(), eb = new THREE.Vector3();
  scene.add(camera);
  function eyeCam(cam, x, z, dt, moving, running) {
    const c = Math.cos(look.yaw), s = Math.sin(look.yaw), a = eye.a, by = hero.root.position.y; tp.dip = (tp.dip || 0) * Math.exp(-dt * 7);
    hero.root.updateWorldMatrix(true, true); hero.head.getWorldPosition(eh); const dx = eh.x - x, dz = eh.z - z; eh.set(dx * c - dz * s, eh.y - by, dx * s + dz * c);
    const far = eb.copy(eh).sub(a).length(); if (!eye.on || far > 1.2) { a.copy(eh); eye.on = true; } else a.lerp(eh, 1 - Math.exp(-dt * (3 + 70 * Math.max(0, far - 0.08))));
    eh.sub(a).multiplyScalar(0.42).add(a); const [, ey, ez] = hero.eye || [0, 0.06, -0.1], p = look.pitch, cp = Math.cos(p), sp = Math.sin(p);
    const lz = Math.max(-0.42, Math.min(0.3, eh.z + ey * sp + ez * cp - 0.05 * Math.max(0, -sp))), lx = Math.max(-0.25, Math.min(0.25, eh.x));
    shake = Math.max(0, shake - dt * 1.6); const q = shake * 0.05;
    cam.position.set(x + lx * c + lz * s + (Math.random() - 0.5) * q, Math.max(0.16, by - tp.dip + eh.y + ey * cp - ez * sp + (Math.random() - 0.5) * q), z - lx * s + lz * c);
    cam.rotation.set(p, look.yaw, moving && !P.knocked ? Math.sin(P.phase) * (running ? 0.007 : 0.003) : 0, "YXZ");
    const f = aiming() && guns.scoped() ? baseFov * 0.78 : baseFov + (running ? 4 : 0); tp.fov = tp.fov ? tp.fov + (f - tp.fov) * Math.min(1, dt * 9) : f; cam.fov = tp.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  // нажал на действие: правая рука тянется вперёд и возвращается
  let reachT = 0; const REACH = 0.42, reachQ = [0, 0, 0, 0].map(() => new THREE.Quaternion()), rT = new THREE.Vector3(), rP = new THREE.Vector3(), rQ = new THREE.Quaternion(), rE = new THREE.Euler();
  const reachNow = () => { if (!P.car && !guns?.armed()) reachT = REACH; };
  function reachOut(cam) {
    if (reachT <= 0) return; reachT = Math.max(0, reachT - lastDt); if (P.knocked || P.handsUp || P.car) return;
    const u = 1 - reachT / REACH, k = Math.sin(Math.min(1, u * 1.25) * Math.PI * (u < 0.4 ? 1 : 0.8)) ** 0.7, L = [hero.arms[1], hero.elbows[1], hero.hands[1]], M = cam ? cam.matrixWorld : hero.root.matrixWorld;
    L.forEach((b, i) => reachQ[i].copy(b.quaternion)); hero.root.updateWorldMatrix(true, true);
    if (cam) { rT.set(0.09, -0.13, -0.42); rE.set(1.35, 0.25, 0); } else { rT.set(0.14, 1.27, -0.44); rE.set(1.35, 0.15, 0); }
    rT.applyMatrix4(M); rP.set(0.75, -0.7, 0.2).transformDirection(M); kit.reach(hero, 1, rT, rP, rQ.setFromRotationMatrix(M).multiply(reachQ[3].setFromEuler(rE))); kit.grip(hero, 1, 1, "point");
    L.forEach((b, i) => b.quaternion.slerpQuaternions(reachQ[i], reachQ[3].copy(b.quaternion), k));
  }
  ui.act.addEventListener("pointerdown", reachNow);

  // ───────── за рулём своими глазами ─────────
  const ck = createCockpit(THREE, { TX, map: ui.map, reach: kit.reach, grip: kit.grip }), cabs = new Map(); cars3d.onEnv?.((e) => ck.setEnv(e));
  const cab = { v: 0, a: 0, s: 0, car: null, t: 0, place: "" }, cabE = new THREE.Euler();
  // салон собирается один раз на модель и цвет, помним три последних
  function cabFor(car) {
    const U = car.g.userData, S = CAR_SPECS[U.shape] || CAR_SPECS.sedan, key = S.id + (U.paint || ""); let g = cabs.get(key);
    if (g) cabs.delete(key); else { g = ck.build(S, S.id, U.paint); if (cabs.size > 2) { const [k, q] = cabs.entries().next().value; if (hero.root.parent === q) scene.add(hero.root); ck.dispose(q); cabs.delete(k); } }
    cabs.set(key, g); return g;
  }
  function leaveCab() {
    if (!cab.car) return; cab.car.g.userData.open?.(false); cab.car = null; for (const g of cabs.values()) g.parent?.remove(g);
    scene.add(hero.root); hero.root.scale.setScalar(1); eye.on = false; extras?.dry?.(0);
  }
  // отпустил мышь на ходу: взгляд сам возвращается на дорогу
  function recentre(dt, v) { look.idle += dt; if (look.idle > 1.4 && Math.abs(v) > 1) { look.carYaw = turn(look.carYaw || 0, 0, Math.min(1, dt * 2.6)); if (look.idle > 2.6) look.pitch += (-0.04 - look.pitch) * Math.min(1, dt * 1.4); } }
  // с мотоцикла: глаза чуть отодвинуты назад, чтобы были видны приборка и зеркала, в повороте горизонт заваливается
  function bikeCam(dt) {
    const car = P.car, moto = car.bike === "moto", v = P.cv || 0, y = look.carYaw || 0, [, ey, ez] = hero.eye || [0, 0.06, -0.1], p = Math.max(-1.2, Math.min(0.8, look.pitch - (moto ? 0.20 : 0.06))), cp = Math.cos(p), sp = Math.sin(p), yaw = P.dir + y, c = Math.cos(yaw), s = Math.sin(yaw);
    recentre(dt, v); hero.head.getWorldPosition(eh); const lz = ey * sp + ez * cp + (moto ? 0.10 : 0.02), a = eye.a; eh.x -= P.x; eh.z -= P.z; if (!eye.on) { a.copy(eh); eye.on = true; } else a.lerp(eh, 1 - Math.exp(-dt * 22)); shake = Math.max(0, shake - dt * 1.4); const q = shake * 0.05;
    camera.position.set(P.x + a.x + lz * s + (Math.random() - 0.5) * q, a.y + ey * cp - ez * sp - (moto ? 0.05 : 0) + (Math.random() - 0.5) * q, P.z + a.z + lz * c); camera.rotation.set(p, yaw, (car.lean || 0) * 0.6, "YXZ");
    const f = baseFov + (moto ? 17 : 8) + Math.min(6, Math.abs(v) * 0.25); tp.fov = tp.fov ? tp.fov + (f - tp.fov) * Math.min(1, dt * 4) : f; if (Math.abs(camera.fov - tp.fov) > 0.02) { camera.fov = tp.fov; camera.updateProjectionMatrix(); }
  }
  function cabCam(now, dt) {
    const car = P.car, S = CAR_SPECS[car.g.userData.shape] || CAR_SPECS.sedan, g = cabFor(car), e = g.userData.eye, v = P.cv || 0;
    if (cab.car !== car || g.parent !== car.g) { leaveCab(); cab.car = car; cab.v = v; car.g.add(g); car.g.userData.open?.(true); extras?.dry?.(1.9); }
    const acc = Math.max(-14, Math.min(14, (v - cab.v) / Math.max(dt, 1e-3))); cab.v = v; cab.a += (acc - cab.a) * Math.min(1, dt * 5); cab.s += ((P.steer || 0) * Math.min(1, Math.abs(v) / 9) - cab.s) * Math.min(1, dt * 4);
    crash.pose(car); car.g.updateMatrixWorld(true); jolt.multiplyScalar(Math.exp(-dt * 7));
    if (now > cab.t) { cab.t = now + 900; cab.place = streetHere() || districtAt(P.x, P.z)?.name || "Москва"; } ck.update(g, { v, top: (car.speed || 15) * (life ? life.carMul() : 1), steer: P.steer || 0, gas: P.gas || 0, night: art.night, rain: extras?.weather?.rain || 0, now, dt, clock: clockText(), place: cab.place });
    ck.sit(g, hero); hero.root.visible = true;
    // голова клонится в повороте, при разгоне прижимает к креслу, на ходу чуть трясёт
    recentre(dt, v); shake = Math.max(0, shake - dt * 1.4);
    const y = look.carYaw || 0, hum = Math.min(1, Math.abs(v) / 22) * 0.0016 + shake * 0.03, t = now / 1000, sx = e.x + cab.s * 0.030 - Math.sin(y) * 0.05, sy = e.y + Math.sin(t * 31) * hum + Math.sin(t * 19.3) * hum, sz = e.z + cab.a * 0.0035 - 0.02 * (1 - Math.cos(y));
    camera.position.set(sx, sy, sz).applyMatrix4(car.g.matrixWorld).addScaledVector(jolt, -0.11); camera.quaternion.setFromEuler(cabE.set(Math.max(-1.1, Math.min(0.7, look.pitch)) - 0.05 - cab.a * 0.0016, y, -cab.s * 0.022, "YXZ")).premultiply(car.g.quaternion);
    const f = baseFov + 4 + Math.min(15, Math.abs(v) * 0.25) + (P.burn ? 5 : 0); tp.fov = tp.fov ? tp.fov + (f - tp.fov) * Math.min(1, dt * 3) : f; if (Math.abs(camera.fov - tp.fov) > 0.02) { camera.fov = tp.fov; camera.updateProjectionMatrix(); }
  }
  let eyesBack = false; // сбили: камера выходит из глаз, встал — вернётся
  function setView(on) {
    fpv = on;
    ui.view.classList.toggle("on", fpv);
    look.yaw = inside ? inside.dir : P.car ? P.dir : look.yaw; look.pitch = fpv ? -0.04 : -0.12; look.carYaw = 0; tp.dist = tp.fov = 0; leaveCab();
    cutAt.value.y = 1e6;
    camera.near = 0.08;
    camera.far = 1600;
    camera.updateProjectionMatrix();
    refreshHero();
  }
  ui.view.addEventListener("click", () => { if (active && !paused) setView(!fpv); });
  window.addEventListener("keydown", (e) => { if (active && !paused && keyOf(e) === "v" && !(e.target instanceof HTMLInputElement)) setView(!fpv); });
  // смотреть по сторонам: палец по свободной части экрана, мышь с зажатой кнопкой (или после клика — с захватом)
  const lookPtr = { id: null, x: 0, y: 0, moved: 0, t: 0 };
  const lookable = (e) => e.target instanceof HTMLCanvasElement && e.target.id !== "c-map";
  window.addEventListener("pointerdown", (e) => {
    if (!active || paused || !lookable(e) || lookPtr.id !== null) return;
    lookPtr.id = e.pointerId; lookPtr.x = e.clientX; lookPtr.y = e.clientY; lookPtr.moved = 0; lookPtr.t = performance.now();
  });
  window.addEventListener("pointermove", (e) => {
    if (document.pointerLockElement && active && !paused) { turnLook(e.movementX, e.movementY, 0.0026); return; }
    if (e.pointerId !== lookPtr.id) return;
    const dx = e.clientX - lookPtr.x, dy = e.clientY - lookPtr.y;
    lookPtr.x = e.clientX; lookPtr.y = e.clientY; lookPtr.moved += Math.abs(dx) + Math.abs(dy);
    turnLook(dx, dy, e.pointerType === "mouse" ? 0.004 : 0.0068);
  });
  const endLook = (e) => {
    if (e.pointerId !== lookPtr.id) return;
    lookPtr.id = null;
    // короткий тап без движения — действие по прицелу
    if (lookPtr.moved < 8 && performance.now() - lookPtr.t < 300 && action && !action.hold && !guns.armed()) action.fn();
    else if (lookPtr.moved < 8 && e.pointerType === "mouse" && !document.pointerLockElement) e.target.requestPointerLock?.();
  };
  window.addEventListener("pointerup", endLook);
  window.addEventListener("pointercancel", endLook);
  function turnLook(dx, dy, k) {
    look.idle = 0;
    if (aiming()) k *= 0.6; k *= opts.sens; dy *= opts.invert;
    if (P.car) { look.carYaw = (look.carYaw || 0) - dx * k; if (fpv) look.carYaw = Math.max(-1.9, Math.min(1.9, look.carYaw)); }
    else { look.yaw -= dx * k; if (look.ret != null) look.ret -= dx * k; }
    look.pitch = Math.max(fpv ? -1.25 : -1.1, Math.min(fpv ? 1.1 : 0.75, look.pitch - dy * k));
  }

  // ───────── время суток и качество картинки ─────────
  // сутки в Москве идут 24 минуты: минута — час
  // сутки длятся 24 минуты: утро и день 9, закат и сумерки 8, ночь 7
  const WR = [0, 9, 17, 24], WH = [6.2, 18.2, 21.2, 30.2];
  const warpH = (r) => { let k = 0; while (k < 2 && r >= WR[k + 1]) k++; return (WH[k] + (r - WR[k]) / (WR[k + 1] - WR[k]) * (WH[k + 1] - WH[k])) % 24; };
  const rawH = (h) => { if (h < WH[0]) h += 24; let k = 0; while (k < 2 && h >= WH[k + 1]) k++; return WR[k] + (h - WH[k]) / (WH[k + 1] - WH[k]) * (WR[k + 1] - WR[k]); };
  let lan = null; const gameHour = () => lan?.hour() ?? (C.settings.time === "day" ? 13 : C.settings.time === "night" ? 23.5 : C.settings.time === "evening" ? 19.6 : warpH(((Date.now() + (C.clockShift || 0)) / 60000 + 10) % 24));
  const clockText = () => { const h = gameHour(); return `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`; };
  let g3dAttrT = 0;
  // сменилось время года: другие деревья и другая толпа, районы вокруг собираем заново
  function syncSeason() {
    const s = seasonOf(C.settings); if (s.winter === season.winter && s.bare === season.bare) { season = s; return; } const win = s.winter !== season.winter, bare = s.bare !== season.bare; season = s;
    if (win) { crowdKit?.setWinter?.(s.winter); crowd?.redress?.(); }
    if (bare) { art.setSeason(s); forest.reset(); chores.drop("квартал"); for (const key of [...chunks.keys()]) dropChunk(key); updateChunks(true); refreshMarkers(); }
    festive.sync(scene); post.mark();
  }
  function applyGfx() {
    const q = C.settings.gfx;
    const pq = PRESETS[q] || PRESETS.high; renderer.shadowMap.enabled = true; csm.setSize(pq.shadow); csm.setQuality(pq.taps);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene.fog.near = 50;
    scene.fog.far = q === "low" ? 420 : q === "mid" ? 700 : 1100;
    fogFar0 = scene.fog.far;
    TX.setQuality(q === "ultra" ? "high" : q); signs.setQuality(q === "low" ? 0 : q === "mid" ? 1 : 2); post.setMode(q);
    scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; }); post.mark();
  }

  // ───────── телефон ─────────
  const sty = () => 1 + styleScore(C.wardrobe.wear) / 200 + (flex?.cool() || 0) / 250; // одежда и понты тачки
  function news(text) {
    C.news.push([clockText(), text]);
    if (C.news.length > 40) C.news.splice(0, C.news.length - 40);
  }
  const bankLog = (t) => { C.bankLog.push(`${clockText()} · ${t}`); if (C.bankLog.length > 30) C.bankLog.splice(0, C.bankLog.length - 30); };
  function buyHouse(h) {
    if (C.houses[h.id] || online?.ownerOf("house", h.id) || (life && life.level() < life.houseLevel(h)) || !pay(h.price)) return false;
    afterBuy("house", h, h.price);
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
    online?.release("house", h.id);
    const v = Math.round(h.price * 0.7);
    save.coins += v; api.persist(); refreshMarkers();
    api.toast(`Продано, +${fmt(v)} в сейф`, 1800);
    bankLog(`продажа: ${h.name}, +${fmt(v)}`);
  }
  function buyBiz(b) {
    if (C.biz[b.id] || foreign(b) || online?.ownerOf("biz", b.id) || !pay(b.price)) return false;
    afterBuy("biz", b, b.price);
    C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; api.persist(); refreshMarkers();
    api.toast("Бизнес твой", 1800); event("buy:" + b.id);
    news(`${b.name} сменил владельца`);
    bankLog(`покупка: ${b.name}, −${fmt(b.price)}`);
    return true;
  }
  function collectBiz(b, k = 1) {
    const st = C.biz[b.id], reg = register(b);
    if (!st || reg < 1) return;
    if (st.issue) { api.toast("Сначала реши проблему на точке", 1600); return; }
    const inc = online ? online.income(b.district, Math.floor(reg * k)) : { v: Math.floor(reg * k), note: "" };
    const v = inc.v;
    C.cash += v; st.last = Date.now(); api.persist(); api.toast(`+${fmt(v)} налом` + (inc.note ? `, ${inc.note}` : ""), 2000);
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
    if (C.garage.includes(r.id) || (life && life.level() < life.carLevel(r.price)) || !pay(r.price)) return false;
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
    if (v > 0) atm.put(v, fee, label); else atm.out(-v, label);
  }
  // приехать к своему: телепорт, если не висит погоня
  function goTo(mk, name) {
    if (P.cuffed) { api.toast("Ты в наручниках", 1200); return; }
    if (heat >= 2) { api.toast("С розыском так не выйдет, сначала оторвись", 1800); return; }
    if (P.car) exitCar(!P.car.own);
    teleport(mk.x, mk.z);
    api.toast(name ? `Ты на месте: ${name}` : "Ты на месте", 1400);
  }
  function taxiBlocked() {
    if (P.cuffed) return "В наручниках такси не вызовешь.";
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
        teleport(x, z);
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
  // примерочная: образ целиком, предпросмотр на своём персонаже. fitR рисует её вместо города
  let fitR = null, shots = null; const lookOf = (w, b) => ({ ...outfit(w, b), bag: null });
  // картинки вещей для телефона: снимаются в той же студии, по одной за кадр
  const wearPics = () => (shots ||= createShots({ THREE, makeHuman, pose, look: lookOf, kit: { renderer, TX, HUM: kit.HUM } }, null));
  function openWardrobe(mode = "closet") {
    paused = true;
    openFitting({
      THREE, makeHuman, pose, C, mode, fmt, money, look: lookOf, kit: { renderer, post, TX, cars3d, HUM: kit.HUM }, setRender: (f) => { fitR = f; },
      onClose: () => { paused = false; api.resetClock?.(); },
      onDone: (draft, body, need) => {
        const cost = need.reduce((a, it) => a + it.price, 0);
        if (cost && !pay(cost)) { api.toast("Не хватает денег", 1200); return false; }
        for (const it of need) C.wardrobe.owned.push(it.id);
        const oldTop = C.wardrobe.wear.top, oldHat = C.wardrobe.wear.hat;
        C.wardrobe.wear = { ...draft };
        C.wardrobe.body = { ...body };
        if (heat >= 0.5 && Date.now() - lastChange > 180000 && (draft.top !== oldTop || draft.hat !== oldHat)) { lastChange = Date.now(); heat = Math.max(0, heat - 1); api.toast("Переоделся, копы потеряли приметы", 1600); }
        api.persist(); refreshHero();
        if (need.length) { api.sfx.big(); api.toast(`Обновка: ${need.length} шт. за ${fmt(cost)}`, 1600); news("Новый образ в городе: стиль " + styleScore(draft)); }
        else api.toast("Переоделся", 1000);
        return true;
      },
    });
  }
  function unwear(slot) { delete C.wardrobe.wear[slot]; api.persist(); refreshHero(); }
  function buyItem(it) {
    if (C.wardrobe.owned.includes(it.id) || !pay(it.price)) return false;
    C.wardrobe.owned.push(it.id);
    wear(it.id);
    api.sfx.coin();
    return true;
  }
  // что надето: своё или то, что примеряют
  function outfit(W = C.wardrobe.wear, body = C.wardrobe.body) {
    const g = (s) => ITEM_BY_ID.get(W[s]);
    const top = g("top"), pants = g("pants"), shoes = g("shoes"), hat = g("hat"), gl = g("glasses"), ch = g("chain"), own = kit.HUM.brands?.house; // чего не купил, то своё, от «Хапуги»
    return {
      wear: { top: top || own?.("top", api.skinColor()), pants: pants || own?.("pants", "#212228"), shoes, hat },
      hero: 1, uid: "hero", face: body.face || 0, ...body, ids: { top: modelOf(top, body.female), legs: modelOf(pants, body.female), feet: modelOf(shoes, body.female) },
      shoeLook: shoes?.look === "shoes" ? "shoes" : shoes?.look === "boots" ? "boots" : "sneakers",
      top: top ? top.color : api.skinColor(), look: top ? top.look : "hoodie",
      pants: pants ? pants.color : "#212228", stripes: pants ? null : "#dedbd2", pantsFab: pants ? undefined : "jersey", shorts: pants?.look === "shorts",
      shoes: shoes ? shoes.color : "#17181b", boots: shoes?.look === "boots",
      trim: top ? null : "#5c5e67", hat: hat ? hat.look : "none", hatColor: hat ? hat.color : "#1c1d21",
      glasses: gl ? gl.look : null, glassesColor: gl?.look === "specs" ? null : gl?.color, chain: ch ? ch.color : null, chainK: !ch ? 1 : /толстая/.test(ch.name) ? 1.75 : /Цепочка/.test(ch.name) ? 0.66 : 1,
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
  // ───────── уровни, события, дела и онлайн ─────────
  // купил — застолбить в онлайне; если другой игрок успел раньше, вернуть деньги
  function afterBuy(kind, ref, price) {
    online?.claim(kind, ref.id, ref.name).then((ok) => {
      if (ok) return;
      if (kind === "biz") delete C.biz[ref.id]; else delete C.houses[ref.id];
      save.coins += price; api.persist(); refreshMarkers();
      say("Опередили", `«${ref.name}» за секунду до тебя купил другой игрок. ${fmt(price)} вернулись в сейф.`);
    });
  }
  function turfNote(b) {
    const c = online?.controller(b.district);
    if (!c) return "";
    return online.crew && c.id === online.crew.id ? ` Район держит твоя банда: выручка +10%.` : ` Район держит банда [${c.tag}]: 10% выручки уходит им.`;
  }
  // налёт игрока на твой дом: забирает часть накопленной аренды
  function robHouseRent(h, cap) {
    const st = C.houses[h.id];
    if (!st) return 0;
    const lost = Math.floor(Math.min(cap, rent(h)));
    st.last += (lost / h.rate) * 60000;
    return lost;
  }
  const worth = () => money()
    + ALLBIZ.reduce((a, b) => a + (C.biz[b.id] ? b.price * (C.biz[b.id].lvl || 1) : 0), 0)
    + HOUSES.reduce((a, h) => a + (C.houses[h.id] ? h.price : 0), 0)
    + C.garage.reduce((a, id) => a + (RIDES.find((r) => r.id === id)?.price || 0), 0)
    + HOME_LEVELS.slice(0, C.home + 1).reduce((a, l) => a + l.price, 0);
  const dots = createDots({ THREE }), dotsOn = () => active && !P.car && !P.knocked && !P.doll && !guns.aiming() && ui.dlg.hidden;
  const X = { art, sight, street, ads, festive, fall, syncSeason, chores, moreLights: new Set(), bikes, dt: () => lastDt,
    things, dot: dots.add, fpv: () => fpv,
    THREE, scene, camera, crowdKit, G, P, C, save, api, fmt, RIDES, GANGS, OWNERS, HOUSES, ALLBIZ, markers, homeMarker, TURF_FOR,
    buildCar, people, makeHuman, pose, labelTex, stripeTex, spotNear, putOn, aim, stepAgent, walk, follow, carRoad, laneOff, walkRoad, curbRoad, collide,
    districtAt, turfCenter, angerGang, dialog, say, closeDialog, mash, lockpick, addHeat, heat: () => heat, setHeat: (v) => { heat = v; if (v < 0.5) calmAll(); },
    alertCops, sendCars, news, money, pay, gameHour, busy, missionRisky, enterCar, exitCar, register, bizRate, refreshMarkers, dutyCrime, outfit, raid, robHouseRent, worth,
    active: () => active, event, shiftKind: () => shift?.kind, patrol: () => !!shift?.net, uniform: () => copWear(), copCaught, arrest: () => { closeDialog(); stopped(null, true); }, kit,
    cars, placeCar, nearest, markerOf, addItem, DISTRICTS, districtName, RIDES, traffic, pcars, npcs, CAR_SPECS, TX, items, look, useItem, reach: kit.reach, grip: kit.grip, gripMix: kit.gripMix, knuckle: kit.knuckle, setBag, interiors, signs, near: null,
    pause: (v) => { paused = v; }, paused: () => paused, inside: () => inside, sceneNow: () => (inside ? inside.R.scene : scene), cam: () => (inside ? inCam : camera), me: () => inside || P, roomHit, roomShot, turnLook, shift: () => shift, ownCar: () => ownCar, stopped, updateHud, heroRig: () => (hero.root.visible ? hero : null), deposit: () => { const v = Math.min(C.cash, Math.max(0, safeCap() - save.coins)); C.cash -= v; save.coins += v; api.toast(v ? `На счёт: ${fmt(v)}` : "Лимит счёта исчерпан, купи дом побольше", 1500); if (v) event("deposit"); }, shake: (k) => { shake = Math.max(shake, k); },
    lastTouch: () => lastTouch, camBlock, catchThief, startCop, endShift, beatGoon, fallen, die: (done, who) => { const f = () => knock.down(who, done); if (!falls.wait(f)) f(); }, yaw: () => look.yaw, emote: (id) => hud.play(id), enterRoom, leaveInterior, shopClosed, hero: () => hero, onBag: () => { setBag(hero, bagLook()); if (C.maskOn && masks && !masks.has(masks.cur())) masks.off(); }, pickR, setAct: (a) => { action = a; }, holdFor: (s) => { actHold = s; },
    weather: () => extras?.weather, winter: () => season.winter, rush: () => extras?.rush(), onXp: (v) => econ?.seasonXp(v), rep: (v, did) => econ?.rep(v, did),
  };
  bag = createBag(X); X.bag = bag;
  masks = X.masks = createMasks(X, { hero: () => refreshHero(), moto: () => P.car?.bike === "moto", unseen: () => heat >= 0.5 && X.hunt?.trail.t > 3 && Date.now() - lastChange > 180000, calmDown: () => { lastChange = Date.now(); heat = Math.max(0, heat - 1); api.toast("Тебя теперь не узнать, копы потеряли приметы", 1700); } });
  guns = createGuns(X); X.guns = guns;
  const binds = X.binds = createBinds(X, { heal: (v) => knock.heal(v) }); // раньше экрана города: клавиша с вещью важнее обычной
  const hud = createHud(X, { currentTarget: () => currentTarget(), clock: () => clockText(), nameOf, dt: () => lastDt, openMap: () => openBigMap(), whistle: () => { for (const n of npcs) if (!n.cop && !n.gang && n.state === "walk" && Math.hypot(n.x - P.x, n.z - P.z) < 14) n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z)); } });
  X.hud = hud;
  const knock = createKnock(X, { exitCar: () => exitCar(true), stopRun: () => { sprint = false; ui.run.classList.remove("on"); }, places, respawn });
  X.knock = knock;
  const toast0 = api.toast; api.toast = (t, ms = 1400) => { toast0(t, ms); if (active) setTimeout(() => hud.feed(t), ms); };
  shops = createShops(X); X.shops = shops;
  market = createMarket(X); X.market = market; items.bagOf = (k) => kit.bagModel(k);
  const armory = createArmory(X, { makeHuman, pose, look: lookOf, kit: { post, TX, cars3d }, setRender: (f) => { fitR = f; }, onOpen: () => { paused = true; }, onClose: () => { paused = false; api.resetClock?.(); } }); X.armory = armory; X.hasWay = () => !!waypoint; X.markXZ = (x, z, name) => { waypoint = { x, z, name }; api.toast(`Метка: ${name}`, 1600); };
  rampart = X.rampart = createRampart(THREE, X, { ramps, scene, lift: 0.03, common: things.common, white: things.white, ui: $("#city-hud") }); X.ramps = ramps;
  atm = X.atm = createAtm(THREE, X, { things, dots, T: G.T, envMap: cars3d.envMap, log: bankLog }); Object.assign(X, { safeCap, bankLog, patrolCar, carArmor: (c) => crash.armor(c) });
  const station = createStation(X); X.station = station;
  Object.assign(X, { neon, cars3d, openPhone: (a) => phone.open(a), teleport });
  const salon = createSalon(X, { RIDES, CAR_SPECS, renderer, post, buyCar, callCar, refreshOwn, trunkSize: bag.trunkSize, openWardrobe: () => openWardrobe("closet") });
  X.openSalon = (t, id) => salon.open(t, id);
  // стайлинг на улице: гудок, кто уступает и снимает, цвет фар и дыма, хлопки в трубах
  flex = X.flex = createFlex(THREE, X, { traffic, spec: (c) => CAR_SPECS[c.id] || CAR_SPECS[c.g?.userData.shape] || CAR_SPECS.sedan, snow: () => TX.U.uSnow?.value || 0, alarm: (c, hi) => beepAlarm(c, hi), fire: (x, y, z, vx, vy, vz, life, r) => fx?.add(1, x, y, z, vx, vy, vz, life, r, r * 0.3, 1, 1.5), speed: () => lastDt });
  X.salon = salon;
  load(0.45, "Собираю город"); try { await Promise.race([document.fonts.load('60px "Russo One"', "ХАПУГА"), new Promise((ok) => setTimeout(ok, 4000))]); } catch { /* нарисуем запасным шрифтом */ }
  document.fonts.load('800 italic 60px "Sofia Sans Extra Condensed"', "ПОЛИЦИЯ").then(() => cars3d.relabel()).catch(() => {});
  await festive.ready; festive.sync(scene);
  const frost = createFrost(X, { fall, cars: [traffic, pcars] });
  hub = createHub(X); sight.tile("двор", null, hub.occ);
  life = createLife(X);
  online = createOnline(X);
  X.life = life; X.online = online;
  crowd = createCrowd(X);
  // воры и гангстеры, которые играют как живые люди
  const bots = X.bots = createBots(X, { block: (...a) => crash.block(...a), deck: (...a) => crash.deck(...a), collide, walkRoad, shown, shopCat, gesture, sew: (o) => kit.HUM.makeSteps(o), brands: () => kit.HUM.brands, mode: () => post.mode, mood: () => opts.mood, hub: () => HUB, snap: (n) => snapTo(n, walkRoad), carRoad, snapCar: (c) => { snapTo(c, carRoad); c.legs = 0; }, enter: (c) => enterCar(c) });
  X.give = createGive(X);
  lan = X.lan = createLan(X, { bag: () => bagLook(), mask: () => masks?.look() || null, sew: (q) => kit.HUM.makeSteps(q), teleport: (x, z) => teleport(x, z), keyOf });
  crowdKit?.bake?.(); X.crowd = crowd; scene.add(things.samples(), signs.samples(), ...(crowdKit?.samples ? [crowdKit.samples()] : [])); cars3d.tick(scene, camera); post.more.push(probe.sheet);
  chores.add("шрифты", 0.9, (function* () { const g = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); for (const f of ['600 46px "Segoe UI", system-ui, sans-serif', '700 46px "Times New Roman", Georgia, serif', '700 40px "Golos Text", sans-serif']) { g.font = f; g.fillText("Ёлка №1 «Shop»", 0, 46); g.getImageData(0, 0, 1, 1); yield "шрифт"; } })());
  chores.add("машины", 3, (function* () { for (const id of ["police", "taxi", ...SHAPES, ...(C.garage || []), "lambo", "maybach", "ferrari", "porsche", "urus"]) if (CAR_SPECS[id]) yield* cars3d.prepare(CAR_SPECS[id]); })()); crowd.warm();
  chores.add("стволы", 0.85, items.warm(scene));
  extras = createExtras(X);
  econ = createEcon(X);
  X.extras = extras; X.econ = econ;
  X.callCar = callCar; X.rentCar = rentCar;
  meters = createMeters(X); X.meters = meters; meters.add(...hub.meter);

  const phone = createPhone({
    life, online, crowd, extras, econ, market, bag, items, RANKS, SKILLS, SKILL_XP, CREW,
    markXZ: (x, z, name) => { waypoint = { x, z, name }; api.toast(`Метка: ${name}`, 1600); },
    C, save, api, fmt, money, pay, markers, HOUSES, ALLBIZ, RIDES, DISTRICTS, GANGS, OWNERS, STORY, ITEMS,
    homeMarker, markerOf, districtName, rent, register, bizRate, foreign, safeCap, mission, addItem, clockText, applyGfx, syncSeason, setReal3d, hasReal3d: !!GOOGLE_KEY,
    homeLevel: () => HOME_LEVELS[C.home],
    setPaused: (v) => { paused = v; },
    heat: () => heat, setHeat: (v) => { heat = v; if (v < 0.5) calmAll(); },
    openFitting: (m) => openWardrobe(m), armory, currentTarget, goTo, buyHouse, collectRent, sellHouse, buyBiz, collectBiz, upgradeBiz, buyCar, callCar, rideColor, bank, carPic: (im, r, c) => salon.pic(im, r, c), swag: (id) => flex.cool(id), brands: kit.HUM.brands, wearPic: (it, back) => wearPics().pic(it.slot, { [it.slot]: it.id }, C.wardrobe.body, back), openSalon: (t, id) => salon.open(t, id),
    taxiBlocked, taxiPrice, taxiRide, wear, unwear, buyItem, photoMode,
    openBigMap, openInventory,
    searchAddr: (q) => G.search(q, 25),
    addrHere: () => G.addrOf(G.buildingAt(P.x, P.z, 25)),
    atm, lanOn: () => !!lan?.on && lan.players.size > 0, setWaypoint, addrSpot, startStoryLater, storyTotal, isFree: () => C.mode === "free", clearWaypoint: () => { waypoint = null; }, get waypoint() { return waypoint; },
  });
  $("#c-phone-btn").addEventListener("click", () => { if (active && !paused) phone.open(); });

  // ───────── кадр ─────────
  let active = false;
  function enter() {
    active = true;
    ui.hud.hidden = false;
    if (!chunks.size) loadAround(P.x, P.z);
    applyGfx();
    if (!!C.settings.real3d !== real3d) setReal3d(C.settings.real3d);
    refreshHero(); refreshMarkers(); updateHud();
    if (P.car) hero.root.visible = false;
    online.start();
    if (!C.mode && C.quest === 0) { chooseMode(); return; }
    if (!C.mode) C.mode = "story";
    life.onEnter();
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
  // выбор в начале: сюжет с заработком или сразу деньги без сюжета
  function chooseMode() {
    dialog({
      title: "Как играешь?",
      text: `Сюжет «Флешка»: 6 глав и ${STORY.length} заданий. Каждое платит, за каждую главу премия, за всё прохождение около ${fmt(storyTotal())}. Или бери ${fmt(START_FREE)} сразу и живи в Москве как хочешь, без сюжета.`,
      options: [
        { label: "Сюжет и заработок", main: true, fn: () => { C.mode = "story"; api.persist(); enter(); } },
        { label: `${fmt(START_FREE)} сразу, без сюжета`, fn: () => {
          C.mode = "free"; C.intro = true; C.flags.tookFree = true;
          save.coins += START_FREE;
          api.persist(); updateHud(); refreshMarkers(); life.onEnter();
          say("Москва твоя", `${fmt(START_FREE)} лежат в сейфе. Заданий нет: зарабатывай как хочешь. Передумаешь — сюжет можно начать в телефоне, в «Заданиях», но премий за главы уже не будет.`);
        } },
      ],
    });
  }
  function startStoryLater() {
    C.mode = "story"; C.quest = 0; C.intro = true; api.persist(); refreshMarkers(); updateHud();
    say("Флешка", STORY_INTRO.join(" "));
  }
  function leave() {
    active = false; ui.hud.hidden = true;
    online.pause();
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    ui.dlg.hidden = true; paused = false; ui.hud.classList.remove("talk");
    C.lastSeen = Date.now(); api.persist();
  }

  // стены настоящих домов, заборы и вода; o — откуда шли (чтобы не пустить в реку)
  // кто встал между камерой и героем, того не рисуем: иначе вместо города чужая спина
  function camBlock(x, z) {
    const c = camera.position, dx = P.x - c.x, dz = P.z - c.z, ax = x - c.x, az = z - c.z;
    if (tp.dist > 1.2 && ax * ax + az * az < 2.9) return true; // вплотную к камере
    if (P.car || tp.dist < 0.6) return false;
    const t = (ax * dx + az * dz) / (dx * dx + dz * dz || 1);
    if (t < -0.3 || t > 0.85) return false;
    const ex = ax - dx * t, ez = az - dz * t; return ex * ex + ez * ez < 0.22;
  }
  // длинный шаг (мало кадров, быстрая тачка) идёт по частям: иначе за один кадр можно проскочить сквозь стену
  // y — на какой высоте ноги: низкое не держит
  function collide(x, z, r, o, y = 0) {
    if (!o) return G.collide(x, z, x, z, r, y); const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), n = d > 6 ? 1 : Math.ceil(d / (r * 0.7)); if (n < 2) return G.collide(o.x, o.z, x, z, r, y);
    let p = [o.x, o.z]; for (let i = 0; i < n; i++) p = G.collide(p[0], p[1], p[0] + dx / n, p[1] + dz / n, r, y); return p;
  }
  const turn = (from, to, k) => { let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + d * k; };

  // ───────── ОМОН: от четырёх звёзд дальних постовых по одному меняют бойцы в шлемах и броне, на двух они уезжают ─────────
  let squadT = 0;
  function squad(dt) {
    if ((squadT -= dt) > 0) return; squadT = 0.6; const want = heat >= 3.9 && shift?.kind !== "cop" ? 4 : heat >= 2.5 ? -1 : 0; if (want < 0) return;
    let k = 0, best = null, bd = 0; for (const n of npcs) if (n.heavy) k++; if (k === want) return; const on = k < want;
    for (const n of npcs) { if (!n.cop || !!n.heavy === on || n.state === "down" || n.doll) continue; const d = Math.hypot(n.x - P.x, n.z - P.z); if (d > bd && (d > 75 || !shown(n.x, n.z, 2.5, 2.6))) { bd = d; best = n; } }
    if (!best) return; best.heavy = on; best.hp = null; guns.armNpc(best, false); best.gunId = null; const key = "переодеть " + (best.nid ??= ++nids); chores.drop(key); chores.add(key, 0.2, dressSteps(best, districtAt(best.x, best.z)));
  }
  // двое выскакивают из машины с оружием: берём самых дальних постовых, на четырёх звёздах сначала ОМОН
  function crewOut(pc) {
    const L = npcs.filter((n) => n.cop && n.state !== "down" && Math.hypot(n.x - P.x, n.z - P.z) > 30).sort((a, b) => (heat >= 3.9 ? !!b.heavy - !!a.heavy : 0) || Math.hypot(b.x - P.x, b.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z)).slice(0, 2);
    L.forEach((n, i) => { const s = i ? 1 : -1; n.x = pc.x + Math.cos(pc.dir) * s * 1.5; n.z = pc.z - Math.sin(pc.dir) * s * 1.5; n.e = null; n.state = "chase"; n.cool = 0; n.armed = true; n.hp = null; });
    if (L.length) api.toast(L.some((n) => n.heavy) ? "ОМОН на месте. На них броня" : "Экипаж вышел, стреляют", 1500);
  }
  // у кого есть ствол и рюкзак, того обыскивают окном, у прохожих просто карманы
  const packed = (n) => n.bot || n.cop || n.gang || n.goon || n.thief;
  function frisk(n) {
    if (packed(n)) { X.spoils.frisk(n); return; }
    n.looted = true; const v = Math.round(45 * (0.6 + Math.random()) * Math.max(0.8, districtAt(P.x, P.z).wealth || 1));
    C.cash += v; let t = `+${fmt(v)}`; if (Math.random() < 0.45 && bag.add("phone", 1)) t += ", телефон";
    api.sfx.big(); api.toast(`В карманах: ${t}`, 1700); api.persist(); addHeat(0.3);
  }
  // обчистить того, кто на мушке
  function mug(n) {
    n.robbed = 1; n.fear = 1.2; const D = districtAt(P.x, P.z), v = Math.round((40 + Math.random() * 110) * Math.max(0.8, D.wealth || 1));
    C.cash += v; let t = `+${fmt(v)}`;
    if (Math.random() < 0.6) { const id = pickR(D.wealth >= 2 ? ["phone", "swiss", "ring", "chain", "ears"] : ["phone", "ears", "watch"]); if (bag.add(id, 1)) t += `, ${ITEM_NAME(id).toLowerCase()}`; }
    if (n.bag) { n.hasBag = false; n.bag.visible = false; n.t = 0; }
    dutyCrime(); addHeat(1.1); api.sfx.big(); api.toast(`Отдал всё: ${t}`, 1700); C.stats.mugs = (C.stats.mugs || 0) + 1; api.persist(); event("mug");
  }

  function updatePcar(pc, dt) {
    pc.cool = Math.max(0, pc.cool - dt);
    const dp = Math.hypot(P.x - pc.x, P.z - pc.z);
    const sees = shift?.kind !== "cop" && pc.cool <= 0 && ((heat >= 2 && dp < 22 + heat * 5) || (P.car && heat >= 1 && dp < 30) || (life?.heliOn() && dp < 320));
    if (pc.zap) { if (pc === P.car) return false; crash.halt(pc); if (dp > 130 && !shown(pc.x, pc.z, 3, 3)) resetPcar(pc); return false; } // экипаж вырубило
    if (pc.state === "block") { crash.halt(pc); return false; } // стоит поперёк улицы
    if (pc.state !== "chase" && sees && (hunt.trail.t < 9 || (dp < 45 && G.sees(pc.x, pc.z, P.x, P.z)))) { pc.state = "chase"; pc.path = pc.seek = null; api.toast("Мигалки за спиной", 1000); }
    if (pc.hp <= 0 || pc.fire) { if (dp > 90 && !shown(pc.x, pc.z, 3, 3)) resetPcar(pc); return false; }
    if (pc.dead > 0) { crash.halt(pc); pc.dead -= dt; if (pc.dead <= 0) { pc.dead = 0; pc.dmg = 0; if (dp > 80) resetPcar(pc); } return false; }
    pc.crew = Math.max(0, (pc.crew || 0) - dt);
    if (pc.state === "chase" && heat >= 3 && !P.car && dp < 24 && (pc.crew > 0 || G.sees(pc.x, pc.z, P.x, P.z))) {
      crash.halt(pc); if (pc.crew <= 0) { pc.crew = 25; crewOut(pc); }
      return false;
    }
    if (pc.state === "chase") {
      if (dp > 420 || pc.cool > 0 || hunt.gone()) { pc.state = "patrol"; pc.seek = null; pc.cool = Math.max(pc.cool, 4); snapTo(pc, carRoad); pc.legs = 0; return false; }
      const T = hunt.goal(pc, dt), hot = T === P, dg = Math.hypot(T.x - pc.x, T.z - pc.z); // цель: ты, последнее место или круг рядом с ним
      const sp = Math.min(P.car ? 19 : 15, (P.car ? 11.5 : 8.6) + heat * 0.5 + Math.max(0, Math.min(P.car ? 5 : 3, (dp - 22) * 0.1))) * (hot ? 1 : 0.72);
      let tx = T.x, tz = T.z;
      // не видит — едет по улицам туда, где тебя видели
      if (dg > 12 && !G.sees(pc.x, pc.z, tx, tz)) {
        pc.pt = (pc.pt || 0) - dt;
        if (pc.pt <= 0 && (!pc.path || Math.hypot(pc.path.at(-1)[0] - tx, pc.path.at(-1)[1] - tz) > 9)) { pc.path = G.path(pc.x, pc.z, tx, tz, carRoad, 2500) || null; pc.pi = 0; pc.pt = 1.2 + Math.random() * 0.6; }
        if (pc.path) {
          const near = Math.max(5, (pc.body ? Math.abs(pc.body.vf) : sp) * 0.42);
          while (pc.pi < pc.path.length - 1 && Math.hypot(pc.path[pc.pi][0] - pc.x, pc.path[pc.pi][1] - pc.z) < near) pc.pi++;
          [tx, tz] = pc.path[pc.pi];
        }
      } else pc.path = null;
      // рядом рулят по-настоящему и таранят, вдали хватает простой езды
      if (dp < 75) { const lead = hot && P.car && dp < 26 ? 0.4 : 0, b = P.car?.body; if (b && hot && b.vf > 6 && dp < 55 && Math.sin(pc.dir) * Math.sin(P.dir) + Math.cos(pc.dir) * Math.cos(P.dir) < -0.6) { const s = (pc.x - P.x) * Math.cos(P.dir) - (pc.z - P.z) * Math.sin(P.dir) < 0 ? -1 : 1; tx += Math.cos(P.dir) * s * 2.3; tz -= Math.sin(P.dir) * s * 2.3; } // встречный проходит вскользь, а не лоб в лоб
        if (hot && !P.car && dp < 7) crash.halt(pc); else crash.chase(pc, tx + (b ? b.vx * lead : 0), tz + (b ? b.vz * lead : 0), (sp + (P.car ? 1.5 : 0)) * (pc.fast || 1), dt, !!P.car && dp < 14); }
      else { if (pc.body) crash.drop(pc); pc.dir = turn(pc.dir, Math.atan2(-(tx - pc.x), -(tz - pc.z)), Math.min(1, dt * 5)); const v = sp * 1.3 * dt; [pc.x, pc.z] = collide(pc.x - Math.sin(pc.dir) * v, pc.z - Math.cos(pc.dir) * v, 1.2, pc); }
      if (hot && dp < (pc.body ? 5 : 3)) { arrestTry(pc); return paused; }
      return false;
    }
    if (bots.patrol(pc, dt)) return false; // гонится за ботом
    // патруль по своей полосе; после аварии сначала на неё возвращается
    if (!pc.e) { resetPcar(pc); return false; } if (crash.traffic(pc, dt)) return false;
    stepAgent(pc, 8.5 * dt, carRoad, true);
    const [x, z] = aim(pc, laneOff(pc.e));
    follow(pc, x, z, 12, dt, 5);
    return false;
  }
  function beepAlarm(c, hi) { const k = 1 - Math.hypot(c.x - P.x, c.z - P.z) / 60; if (k > 0) api.sfx.tone?.(hi ? 1040 : 780, 0.3, "square", 0.03 * k * k, 0); }
  function updateTraffic(c, dt, mul = 1) {
    if (!c.e || crash.traffic(c, dt)) return;
    // притормаживает перед тобой и полицией; в час пик ползёт
    const gv = flex.aside(c, dt); let v = c.speed * (c.e.cl <= 4 ? mul : 1) * (1 - gv * 0.35);
    const fx = -Math.sin(c.dir), fz = -Math.cos(c.dir);
    const ahead = (o) => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz; return f > 0 && f < 9 && Math.abs(dx * fz - dz * fx) < 2.2; };
    if ((c.look = (c.look || 0) - dt) <= 0) { c.look = 0.12 + Math.random() * 0.06; c.red = signals.red(c); } // на красный стоит
    if (c.red || ahead(P) || pcars.some(ahead) || traffic.some((o) => o !== c && !o.off && ahead(o)) || falls?.ahead(c, fx, fz)) v = 0;
    c.v += (v - c.v) * Math.min(1, dt * (v < c.v ? 4 : 1.2));
    stepAgent(c, c.v * dt, carRoad, true);
    const lo = laneOff(c.e), [x, z] = aim(c, lo + gv * Math.max(0, Math.min(1.7, c.e.w / 2 - lo - 1.1))); // уступает: ближе к бордюру
    follow(c, x, z, Math.max(2, c.v * 1.5), dt, 5);
  }

  // припаркованную у тротуара задели: вместо нарисованной ставим настоящую. Уедешь — она снова стоит на месте
  function unpark(v) {
    const L = crash.loose; if (L.length > 11) { let w = null, m = 40; for (const c of L) { const q = Math.hypot(c.x - P.x, c.z - P.z); if (q > m && !shown(c.x, c.z, 3, 3)) { m = q; w = c; } } if (w) crash.forget(w); else if (L.length > 22) return null; }
    const c = { g: buildCar(v.paint, false, v.shape).g, x: v.x, z: v.z, dir: v.dir, v: 0, hp: 100, spot: v, speed: CAR_SPECS[v.shape].speed }; crash.pose(c); L.push(c); v.body = c; if (v.bar) v.bar.off = true; piro.touch(); return c;
  }
  // ───────── аварии (crash.js): удары, занос, погоня ─────────
  crash = createCrash(THREE, {
    still: () => piro.cars, unpark, repark(c) { const v = c.spot; if (!v) return; v.body = null; if (v.bar) v.bar.off = false; piro.touch(); },
    alarm: (c, hi) => beepAlarm(c, hi),
    ramps, splash: (c) => { if (c === P.car || Math.hypot(c.x - P.x, c.z - P.z) < 60) api.snd?.play("crash", { v: 0.7, rate: 0.6, x: c.x, z: c.z, ref: 12 }); }, fished: (c) => { if (c === P.car) api.toast("Тачку вытащили из воды", 2200); }, landed(c, a, k) { rampart.land(a); if (!a.wet && a.t > 0.35) { api.snd?.play("bump" + (leaps++ % 3), { v: Math.min(1, 0.35 + k), rate: 0.75 }); if (k > 0.5) api.snd?.play("crash", { v: k * 0.6, rate: 0.8 }); } },
    P, G, api, cars3d, CAR_SPECS, cars, traffic, pcars, ownCar: () => ownCar, rentC: () => rentC, carRoad, aim, laneOff, resetTraffic, shown, carMul: () => (life ? life.carMul() : 1), tune: (c) => flex.tune(c, tuneOf(c && c === ownCar ? C : {}, c?.id)), dt: () => lastDt, nos: () => keys.has("shift"), helm: () => opts.helm || 1,
    whoosh: () => { api.snd?.play?.("whoosh", { v: 0.8, rate: 0.7 }); api.sfx.stash?.(); },
    // огонь из выхлопа: два коротких факела позади
    flame: (c) => flex.flame(c, 3, 0.2), grip: () => (extras ? extras.grip() : 1),
    jolt(k, h) { shake = Math.max(shake, Math.min(1.1, k * 1.25)); jolt.set(h.nx, h.ny, h.nz).multiplyScalar(Math.min(1, k * 1.2)); },
    warn() { api.toast("Горит! Прыгай из тачки", 2600); }, dead(c) { if (c === P.car && !c.fire) api.toast("Тачке конец, дальше пешком", 2200); },
    // въехал в чужую: мент включает мигалку, за сильный удар по другим растёт розыск
    blame(o, h) { if (shift?.kind === "cop" || o.zap) return; if (o.cop) { addHeat(o.state === "chase" ? 0.12 : 0.8); if (o.state !== "chase") { o.state = "chase"; o.cool = 0; o.path = null; api.toast("Протаранил ментов", 1500); } } else if (h.v > 6) addHeat(Math.min(0.5, h.v * 0.02)); },
    blast(c, r) { lan?.boom(c); if (P.car === c) { exitCar(false); } falls?.blast(c.x, c.z, r); },
    thrown(c, h) { const b = c.body, v = [b.vx - h.nx * h.dv, 0, b.vz - h.nz * h.dv], s = Math.hypot(v[0], v[2]); tumble(c, [v[0] * 0.8, 2.2 + s * 0.1, v[2] * 0.8], (h.dv - 3) * 4.4, 0.45, "асфальт"); if (c.bike === "moto" && b) { b.upright = false; const q = (Math.random() < 0.5 ? -1 : 1) * 5; b.wx += b.R[6] * q; b.wy += rand(-2, 2); b.wz += b.R[8] * q; } },
  });
  const rand = (a, b) => a + Math.random() * (b - a);
  // вылетел: из машины на ходу или с мотоцикла
  function tumble(c, v, dmg, up, who) { const x = P.x, z = P.z; exitCar(false, true); if (c.bike) { P.x = x; P.z = z; } const e = falls.heroDown({ v, up, skip: c, lie: 0.3 }); if (e) { if (dmg > 2) e.hurt = [dmg, P.x - v[0], P.z - v[2], who]; falls.voice(P, 0.8, true); } return e; }
  fx = X.fx = createFx(THREE, { scene, fall, TX, sound: { play: (n, o) => api.snd?.play(n, o) }, G }); smash = createSmash(THREE, { G, crash, things, fx, play: (n, o) => api.snd?.play(n, o), relight: () => { lampScan = 0; glowMap.refresh(); } }); crash.wire({ fx, props: smash });
  const hunt = X.hunt = createHunt({ P, G, pcars, npcs, carRoad, walkRoad, api, shown, spotNear, heat: () => heat, duty: () => shift?.kind, crowded: () => hideCrowd, tinted: () => flex.tinted(), heli: () => (life?.heliOn() ? life.heliAt : null),
    busy: (x, z, r, me) => [traffic, pcars, cars].some((L) => L.some((o) => o !== me && !o.off && o.g.visible && Math.hypot(o.x - x, o.z - z) < r)),
    put(c, sp) { crash.forget(c); c.dmg = c.dead = c.rev = c.stuck = c.crew = 0; c.path = c.seek = null; putOn(c, { e: sp.e, s: sp.s }, 1); const [x, z, hx, hz] = aim(c, laneOff(c.e)); c.x = x; c.z = z; c.dir = Math.atan2(-hx, -hz); },
    snap(o, foot) { snapTo(o, foot ? walkRoad : carRoad); o.legs = 0; } });
  X.spoils = createSpoils(THREE, X, { dots, shown, crew: (k) => bots.CREWS[k].n });
  X.crash = crash; falls = X.falls = createFalls(THREE, { P, G, C, X, crash, npcs, api, renderer, kit: { crowdKit, rig: kit.HUM.rig }, crowd: () => crowd, hero: () => hero, dots, shown, frisk, who: (n) => { if (!packed(n)) return undefined; const t = X.spoils.title(n).who; return t[0].toUpperCase() + t.slice(1); }, spill: (n, v) => { if (packed(n)) X.spoils.spill(n, v); }, rose: (n) => X.spoils.rose(n), respawn: respawnNpc, spec: crash.spec, winter: () => season.winter, duty: () => shift?.kind === "cop", jolt(k, h) { shake = Math.max(shake, Math.min(0.9, k)); jolt.set(h.nx, h.ny, h.nz).multiplyScalar(Math.min(1, k)); }, face: (a) => { if (fpv) look.yaw = a; }, view: (down) => { if (down) { if (fpv) { eyesBack = true; setView(false); } } else if (eyesBack) { eyesBack = false; setView(true); } } });
  // шокер по машине (zap.js): водитель вываливается, пустую можно забрать
  zap = X.zap = createZap(THREE, X, { crash, shown, resetTraffic, resetPcar, arc: (a, b, w) => guns.arc(a, b, w), arcEnd: () => guns.arcEnd(), muzzle: (v) => guns.muzzle(v), speedOf: (c) => CAR_SPECS[c.g.userData.shape]?.speed || 15, priceOf: (c) => Math.round((260 + Math.sqrt(CAR_SPECS[c.g.userData.shape]?.price || 6000) * 8.2) / 50) * 50 });
  // руль: джойстик вперёд — газ, назад — тормоз и задний ход, вбок — поворот. С клавиатуры W/S и A/D, пробел — ручник
  function driveUpdate(dt) {
    let gas = 0, steer = 0, keyed = false;
    const jm = Math.hypot(joy.dx, joy.dy);
    if (jm > 0.12) {
      const a = Math.atan2(joy.dx, -joy.dy), b = Math.abs(a); // 0 — вперёд, ±π — назад
      if (b < 2.2) { gas = Math.min(1, jm); steer = Math.sign(a) * Math.min(1, Math.max(0, b - 0.06) / 0.95); }
      else { gas = -Math.min(1, jm); steer = Math.sign(a) * Math.min(1, (Math.PI - b) / 0.7); }
    }
    if (keys.has("w") || keys.has("arrowup") || keys.has("ц")) gas += 1;
    if (keys.has("s") || keys.has("arrowdown") || keys.has("ы")) gas -= 1;
    if (keys.has("a") || keys.has("arrowleft") || keys.has("ф")) { steer -= 1; keyed = true; }
    if (keys.has("d") || keys.has("arrowright") || keys.has("в")) { steer += 1; keyed = true; }
    gas = Math.max(-1, Math.min(1, gas + (P.trig || 0))); steer = Math.max(-1, Math.min(1, steer));
    if (P.car.net) return; P.px = P.x; P.pz = P.z; crash.drive(gas, steer, keys.has(" ") || P.brake, !keyed && steer !== 0);
  }

  let hideCrowd = false, hideToast = false;
  // ───────── пешком: перед там, куда смотрит мышь ─────────
  // Герой повёрнут за камерой, ноги идут туда, куда жмёшь (motion.js, feet). C или колесо мыши — оглядеться, не поворачиваясь
  const free = () => !P.car && !fpv && !aiming() && (keys.has("c") || keys.has("mid"));
  function front() { if (free()) look.base ??= look.yaw; else if (look.base != null) { look.ret = look.base; look.base = null; } return look.base ?? look.ret ?? look.yaw; }
  // отпустил: взгляд возвращается за спину
  function lookBack(dt) { if (look.ret == null) return; if (P.car || fpv) { look.ret = null; return; } look.yaw = turn(look.yaw, look.ret, 1 - Math.exp(-dt * 13)); if (Math.abs(look.yaw - look.ret) < 0.01) look.ret = null; }
  // куда идём относительно взгляда: 0 вперёд, ±π назад
  const slant = (mx, mz) => { const a = Math.atan2(-mx, -mz) - front(); return Math.atan2(Math.sin(a), Math.cos(a)); };
  // боком чуть медленнее, спиной вперёд — заметно
  const sideways = (mx, mz) => { const a = Math.abs(slant(mx, mz)); return a < 0.9 ? 1 : a < 1.75 ? 0.9 : P.running || keys.has("shift") ? 0.55 : 0.74; };
  function facing(dir, mx, mz, dt) {
    const f = front(), go = mx || mz; if (fpv || aiming()) return f; if (opts.lock === false) return go ? turn(dir, Math.atan2(-mx, -mz), Math.min(1, dt * 12)) : dir;
    let o = 0; if (go) { o = slant(mx, mz); if (Math.abs(o) > 1.65) o -= Math.sign(o) * Math.PI; } return turn(dir, f + o * 0.42, 1 - Math.exp(-dt * 22)); // боком корпус идёт вполоборота
  }
  // голова смотрит, куда смотрит игрок
  function attend(dir) {
    hero.twist = dir != null; hero.air = P.leap; if (dir == null || fpv || P.knocked) { hero.gaze = hero.nod = 0; return; } let a = look.yaw - dir; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > 1.9) a = 0;
    const k = 1 - Math.exp(-lastDt * 10); hero.gaze = (hero.gaze || 0) + (Math.max(-1.1, Math.min(1.1, a)) - (hero.gaze || 0)) * k; hero.nod = (hero.nod || 0) + ((aiming() ? 0 : Math.max(-0.45, Math.min(0.4, (look.pitch + 0.12) * 0.6))) - (hero.nod || 0)) * k;
  }
  // шаг: на земле скорость сразу та, что нажали, в воздухе летим по инерции и чуть подруливаем
  function stride(dt, vx, vz) {
    if (P.air) { const k = Math.min(1, dt * (vx || vz ? 3.2 : 0.8)); P.vx += (vx - P.vx) * k; P.vz += (vz - P.vz) * k; } else { P.vx = vx; P.vz = vz; } if (Math.abs(P.vx) + Math.abs(P.vz) < 0.02) return;
    const x = P.x, z = P.z; [P.x, P.z] = collide(...crash.block(x + P.vx * dt, z + P.vz * dt, 0.34, null, P.y), P.air ? 0.3 : 0.4, P, P.y); if (P.air) { const q = 1 / Math.max(dt, 1e-3), ax = (P.x - x) * q, az = (P.z - z) * q; if (Math.hypot(ax - P.vx, az - P.vz) > 1) { P.vx = ax; P.vz = az; } }
  }
  // ───────── прыжок ─────────
  // Пробел: отрыв сразу, отпустил раньше — прыжок ниже. Над лавкой, клумбой, оградкой и капотом ноги проходят, встать можно на всё, что окажется под ними
  const JUMP = 4.7, DROP = 12.6, ride = { c: null, x: 0, z: 0, dir: 0 }; let camY = 0, leaps = 0;
  const canJump = () => !P.knocked && !P.cuffed && !P.handsUp && !P.doll && !P.car;
  function hop(dt, room) {
    // тачка под ногами поехала: едем вместе с ней
    if (ride.c && !room && !P.air) { const c = ride.c, d = c.dir - ride.dir, dx = P.x - ride.x, dz = P.z - ride.z, s = Math.sin(d), k = Math.cos(d); if (Math.hypot(c.x - ride.x, c.z - ride.z) < 3) { P.x = c.x + dx * k + dz * s; P.z = c.z - dx * s + dz * k; look.yaw += d; P.dir += d; } }
    P.ask = Math.max(0, P.ask - dt); const F = room ? null : crash.deck(P.x, P.z, P.y), top = room ? 0 : Math.max(F.y, P.y > 0.15 ? G.deck(P.x, P.z, P.y) : 0, ramps.top(P.x, P.z, P.y), P.y > 2.2 ? roofUnder(P.x, P.z, P.y) : 0); ride.c = F && F.y > 0 && F.y >= top ? F.who : null; if (ride.c) { ride.x = ride.c.x; ride.z = ride.c.z; ride.dir = ride.c.dir; }
    if (!P.air) {
      if (top < P.y - 0.12) { P.air = { v: 0, t: 0 }; P.leap = { on: true, n: ++leaps, s: 0.55, run: Math.hypot(P.vx, P.vz) > 2.2 ? 1 : 0 }; } else P.y += (top - P.y) * Math.min(1, dt * 16); // сошёл с края или идёт по кузову
      P.rest = (P.rest || 0) + dt; if ((P.ask > 0 || (keys.has(" ") && P.rest > 0.3 && P.leap)) && canJump()) {
        P.ask = 0; P.air = { v: room ? 3.7 : JUMP, t: 0, v0: room ? 3.7 : JUMP, pad: P.pad }; P.pad = 0; P.leap = { on: true, n: ++leaps, s: 0, run: Math.min(1, Math.max(0, (Math.hypot(P.vx, P.vz) - 1.6) / 2)) }; if (room) P.leap.run = inside.moving ? 1 : 0; if (!(P.boost > 0)) P.stamina = Math.max(0, P.stamina - 6); api.snd?.play(api.snd.any("step", 6), { v: 0.4, rate: 0.86 });
      }
    }
    const A = P.air; if (!A) return; A.t += dt; if (!room && A.v0) { const h = G.crest(P.x, P.z, P.y) - 0.1; if (h > P.y) A.v = Math.max(A.v, Math.sqrt(2 * DROP * (h - P.y))); } // над стенкой по пояс подтягивается, чтобы ноги не шли сквозь неё
     if (A.v0 && !A.cut && A.t > 0.07 && A.v > 1.8 && !keys.has(" ") && !A.pad) { A.cut = 1; A.v *= 0.74; }
    const v1 = A.v - DROP * dt; P.y += ((A.v + v1) / 2) * dt; A.v = v1; P.leap.s = Math.max(P.leap.s, Math.min(0.97, A.v0 ? (A.v0 - A.v) / (2 * A.v0) : 0.55 - A.v * 0.06));
    if (A.v <= 0 && P.y <= top) { // приземлился
      const hard = -A.v; P.y = P.y < top - 0.2 ? P.y : top; P.air = null; P.rest = 0; P.leap.on = false; tp.dip = Math.min(0.16, hard * 0.018); api.snd?.play(room ? api.snd.any("wood", 3) : ride.c ? "bump" + (leaps % 3) : api.snd.any("step", 6), { v: ride.c ? 0.5 : 0.75, rate: ride.c ? 1.3 : 0.82 });
      if (ride.c && hard > 2.4) { // прыгнул на чужую тачку: вмятина, гудок, а патрульным это не понравится
        const c = ride.c, dx = P.x - c.x, dz = P.z - c.z, s = Math.sin(c.dir), k = Math.cos(c.dir); c.g.userData.dent?.([dx * k - dz * s, top - 0.045, dx * s + dz * k], [0, -1, 0], hard * 0.55); const now = performance.now(); if (!c.own && now - (c.honk || 0) > 4000) { c.honk = now; if (pcars.includes(c)) addHeat(0.6); if (traffic.includes(c)) api.snd?.play("horn" + (leaps & 1), { v: 0.8, at: 0.15, x: c.x, z: c.z, ref: 9 }); }
      }
    }
  }
  // камера за прыжком идёт мягко, при касании чуть проседает
  function camLift(dt) { camY += (P.y - camY) * Math.min(1, dt * 13); tp.dip = (tp.dip || 0) * Math.exp(-dt * 7); return camY - tp.dip; }

  function update(dt) {
    if (post.waiting) return; // шейдеры ещё собираются, экран закрыт: город ждёт
    // район достраивается и при открытой карточке, иначе за ней голая вода
    if (paused) { if (loadingMap && loadReady) finishLoad(); return; }
    const now = performance.now();
    hideCrowd = heat > 0 && !!crowd?.hidden();
    // ход: пешком или на угнанной тачке
    let mx = joy.dx, mz = joy.dy;
    if (keys.has("a") || keys.has("arrowleft") || keys.has("ф")) mx -= 1;
    if (keys.has("d") || keys.has("arrowright") || keys.has("в")) mx += 1;
    if (keys.has("w") || keys.has("arrowup") || keys.has("ц")) mz -= 1;
    if (keys.has("s") || keys.has("arrowdown") || keys.has("ы")) mz += 1;
    if (falls.heroStep()) mx = mz = 0; lastDt = dt; things.update(P, dt); street.update(dt); festive.update(P, neon.lit); iconic.update(gameHour()); stucco.update(P, camera.position); under3d.update(P, Math.min(1, art.night * 1.6)); marks.update(P); monuments.update(P); forest.update(P, post.mode); grass.update(P, real3d || season.winter ? "low" : post.mode); drifts.update(P, season.winter && !real3d, post.mode === "low" ? 60 : 150);
    atm.tick(dt); rampart.update(dt); rampart.air(P.car?.body, dt); if (loadingMap) { if (loadReady) finishLoad(); else return; }
    // вперёд, назад и вбок — относительно того, куда смотрит камера, и на улице, и в помещении
    lookBack(dt);
    if (P.car) { driveUpdate(dt); mx = mz = 0; }
    else { const a = front(), c = Math.cos(a), s2 = Math.sin(a), ux = mx, uz = mz; mx = ux * c + uz * s2; mz = -ux * s2 + uz * c; }
    if (!inside) { crash.step(dt); smash.step(dt); flex.step(dt); if (!P.car && P.moving && !P.knocked && P.y < 0.3) smash.kick(P.x, P.z, mx / Math.max(0.01, Math.hypot(mx, mz)), mz / Math.max(0.01, Math.hypot(mx, mz)), P.running ? 5 : 1.8); fx.update(dt, { x: camera.position.x, z: camera.position.z }, extras?.weather?.wind || 1); }
    if (inside) { insideUpdate(dt, mx, mz); guns.update(dt); knock.update(dt); if (knock.on) action = null; updateHud(); return; }
    guns.update(dt); cuffT = Math.max(0, cuffT - dt); knock.update(dt);
    if (paused) return;
    const m = Math.min(1, Math.hypot(mx, mz));
    const ox = P.car ? P.px : P.x, oz = P.car ? P.pz : P.z;
    if (!P.car) P.moving = m > 0.08;
    // бег: пока есть дыхалка (энергетик — без ограничений)
    const wantRun = (sprint || keys.has("shift")) && !P.car && P.moving && !P.knocked && !P.handsUp;
    P.running = wantRun && (P.stamina > 0 || P.boost > 0);
    if (P.running && !(P.boost > 0)) P.stamina = Math.max(0, P.stamina - dt * 11);
    else if (!P.running) P.stamina = Math.min(100, P.stamina + dt * (P.moving ? 7 : 14));
    if (P.stamina <= 0 && sprint) { sprint = false; ui.run.classList.remove("on"); api.toast("Выдохся. Отдышись", 1100); }
    const slide = P.car || P.doll ? null : extras?.ice?.(dt, mx, mz, P.running); // на катке едет с накатом
    if (slide) {
      const x = P.x, z = P.z; [P.x, P.z] = collide(P.x + slide[0], P.z + slide[1], 0.4, P); const v = extras.slid(P.x - x, P.z - z, dt), go = P.moving; P.moving = go || v > 0.25;
      if (fpv || aiming()) P.dir = look.yaw; else if (go) P.dir = turn(P.dir, Math.atan2(-mx, -mz), Math.min(1, dt * 5)); P.y = 0; P.air = null; P.ask = 0; if (!extras.ny?.rent) P.phase += dt * (2 + v * 1.4);
    } else if (P.moving && !P.car) {
      const slow = P.cuffed ? 0 : P.knocked ? 0.2 : P.handsUp ? 0.5 : aiming() ? 0.55 : 1;
      const sp = (P.running ? 8.4 : 1.6 + 2.8 * m) * (P.boost > 0 ? 1.35 : 1) * slow * sideways(mx, mz);
      const n = Math.hypot(mx, mz);
      stride(dt, (mx / n) * sp, (mz / n) * sp);
      P.dir = facing(P.dir, mx, mz, dt);
      if (!P.air) P.phase += dt * (4 + sp * 1.4);
    } else if (!P.car && !P.doll) { stride(dt, 0, 0); P.dir = facing(P.dir, 0, 0, dt); }
    if (!P.car && !P.doll) hop(dt, false); else { P.y = 0; P.air = null; P.ask = 0; }
    P.speed = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, 1e-3);

    updateChunks(false);
    const D = districtAt(P.x, P.z);
    if (D !== curD) {
      if (curD) hud.zone(D.name, D.tag);
      curD = D; ui.district.textContent = D.name;
      const rt = econ?.repTag(D.id);
      if (rt) ui.district.textContent += ` · ${rt}`;
      const tc = online?.controller(D.id);
      if (tc) ui.district.textContent += ` · держит [${tc.tag}]`;
    }

    if (P.boost > 0) { P.boost -= dt; if (C.boost > 0) C.boost = Math.max(0, P.boost); } // долгий энергетик переживает выход из игры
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

    action = null; dots.begin();
    let best = 99;
    const near = (d, a) => { if (d < best) { best = d; action = a; } };
    if (homeLabel) homeLabel.visible = Math.hypot(P.x - homeMarker.x, P.z - homeMarker.z) > 18; // издалека видно, где дом; у двери табличка не нужна

    const tWant = extras ? extras.trafficWant(14, traffic.length - 14) : 14, tMul = extras ? extras.trafficMul() : 1;
    for (let i = 0; i < traffic.length; i++) {
      const c = traffic[i];
      const on = i < tWant || !!c.zap;
      if (!on) { if (!c.off && (c.body || c.wreck)) crash.forget(c); c.g.visible = false; c.off = true; continue; }
      if (c.off) { c.off = false; c.g.visible = true; resetTraffic(c, 100, 260); }
      if (Math.hypot(c.x - P.x, c.z - P.z) > 300) resetTraffic(c, 150, 280);
      updateTraffic(c, dt, tMul);
    }
    const nightCops = life?.night() && heat < 2; squad(dt); hunt.step(dt);
    for (let i = 0; i < pcars.length; i++) {
      const pc = pcars[i];
      // ночью патрулей меньше: двое стоят в отделении, пока нет розыска
      const off = nightCops && i >= 3 && !pc.zap; pc.g.visible = !off;
      if (off) { if (pc.state === "chase") pc.state = "patrol"; continue; }
      if (!pc.zap && pc.state !== "chase" && pc.state !== "block" && Math.hypot(pc.x - P.x, pc.z - P.z) > 340) resetPcar(pc, 160, 320);
      if (updatePcar(pc, dt)) return;
    }

    // прохожие, копы и банды
    bots.tick(dt);
    for (const n of npcs) {
      if (n.net) continue; // живой игрок с сервера: им управляет lan.js
      n.cool = Math.max(0, n.cool - dt);
      const dp = Math.hypot(P.x - n.x, P.z - n.z);
      if (!n.gang && !n.bot && !n.thief && !n.goon && n.state !== "chase" && dp > 140 && !(n.post > 0)) { respawnNpc(n); continue; }
      if (n.gang && n.state === "walk" && dp > 70 && Math.hypot(n.x - n.home.x, n.z - n.home.z) > 180) { respawnNpc(n); continue; }
      if (n.state === "down") {
        if (n.doll || (n.fallT === undefined && falls.down(n, { lie: n.t, hard: 1, v: [Math.sin(n.dir) * 2.4, 0.6, Math.cos(n.dir) * 2.4] }))) continue; n.fallT ??= 0;
        n.t -= dt;
        if (!P.car && n.looted === false) dots.add(n.x, 0.45, n.z, dp, 14);
        if (!P.car && dp < 1.7 && n.looted === false) near(dp, { title: packed(n) ? X.spoils.title(n).who : undefined, label: "Обыскать", fn: () => frisk(n) });
        if (n.t <= 0) { n.hp = null; if (n.t > -1e6 && dp > 30 && !n.goon) respawnNpc(n); n.state = "walk"; n.cool = 15; n.fallT = undefined; }
        continue;
      }
      if (n.bot) { bots.step(n, dt, dp); continue; }
      n.stand = false;
      if (n.state === "scared") {
        n.fear -= dt; n.hands = true;
        if (!P.car && dp < 2 && !n.robbed) near(dp - 0.5, { label: "Обчистить", fn: () => mug(n) });
        if (n.fear <= 0) { const q = n.by || P; n.by = null; n.hands = false; n.state = "flee"; n.t = 5; n.dir = Math.atan2(-(n.x - q.x), -(n.z - q.z)); }
        continue;
      }
      n.hands = false;
      if (n.cuffT > 0) { n.cuffT -= dt; n.stand = true; continue; } // надевает браслеты, ведёт knock.js
      if (n.cop && shift?.kind === "cop") { /* свой */ }
      else if (n.post > 0) { // стоит за машинами на перекрытии
        n.post -= dt; n.stand = true; n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z)); if (heat < 2.5) n.post = 0; else if (dp < 45) guns.npcShoot(n, dt, dp, G.sees(n.x, n.z, P.x, P.z)); continue;
      }
      else if (n.cop) {
        if (n.state !== "chase" && !(heat >= 1 && dp < 26) && bots.police(n, dt, dp)) continue;
        const sees = heat >= 1 && dp < (life?.night() ? 4 + heat * 2.4 : 6 + heat * 3) * (hideCrowd ? 0.45 : 1);
        if (n.state !== "chase" && sees && n.cool <= 0) { n.state = "chase"; api.toast("Стоять", 900); }
        if (n.state === "chase") {
          if (dp > (heat >= 3 ? 95 : 26) || hunt.gone()) { n.state = "walk"; n.armed = false; guns.armNpc(n, false); }
          else {
            // от трёх звёзд стреляют: держат дистанцию, а не бегут под руку
            const eye = G.sees(n.x, n.z, P.x, P.z);
            if ((heat >= 3 || n.armed) && !P.knocked) { if (guns.npcShoot(n, dt, dp, eye)) { n.stand = true; continue; } } else guns.armNpc(n, false);
            const [gx, gz] = hunt.run(n, dt, eye), dg = Math.max(0.01, Math.hypot(gx - n.x, gz - n.z)); if (!eye && dg < 1.3) { n.stand = true; n.dir += dt * 0.9 * (n.seed ??= Math.random() < 0.5 ? -1 : 1); continue; } // добежал, а тебя тут нет: осматривается
            const sp = dp < 0.95 ? 0 : (6.4 + heat * 0.25) * (n.heavy ? 0.9 : 1);
            n.dir = Math.atan2(-(gx - n.x), -(gz - n.z));
            [n.x, n.z] = collide(n.x + ((gx - n.x) / dg) * sp * dt, n.z + ((gz - n.z) / dg) * sp * dt, 0.4, n);
            n.phase += dt * 14;
            if (dp < (P.car ? 2.6 : 1.3)) { arrestTry(n); if (paused) { n.state = "walk"; snapTo(n, walkRoad); return; } }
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
              bots.hands(n).d = dp; bots.run(n, dt, w.x, w.z, { near: 0.8, sp: 0.55 });
            }
          }
          if (dp < 9) n.state = "run";
        } else {
          bots.hands(n).d = dp; bots.evade(n, dt, P.x, P.z, { sp: dp < 20 ? 0.76 : 0.4 }); // убегает улицами, петляет и прыгает через оградки
        }
        n.phase += dt * 12;
        if (dp < 1.3) catchThief(n);
        continue;
      } else if (n.goon) {
        if (n.dead) continue;
        if (n.runner) {
          bots.hands(n).d = dp; bots.evade(n, dt, P.x, P.z, { sp: dp < 22 ? 0.77 : 0.42 }); n.state = "run"; // убегает с добычей
          if (dp < 1.4 && !P.car) { n.dead = true; scene.remove(n.rig.root); completeMission(); return; }
          continue;
        }
        if (dp < 75 && n.cool <= 0 && !P.car) {
          n.state = "hunt";
          bots.hands(n).d = dp; if (P.knocked) { bots.stand(n, dt); continue; } if (n.armed || (guns.isGun() && dp < 30)) { n.armed = true; bots.duel(n, dt, P, { sp: 0.85 }); continue; }
          bots.run(n, dt, P.x, P.z, { near: 1.2, sp: 0.63 });
          if (dp < 1.4) { goonFight(n); return; }
          continue;
        }
        n.state = "walk";
      } else if (n.gang) {
        if (n.prey && n.state !== "hunt" && bots.settle(n, dt, dp)) continue; // разбирается с тем, кто стрелял по своим
        const st = C.gang[n.gang];
        const wants = !P.car && shift?.kind !== "cop" && n.cool <= 0 && ((st.anger > 0.5 && dp < (st.anger > 2 ? 26 : 14)) || (dp < 7 && C.cash >= 100 && Date.now() > st.paid));
        if (n.state === "walk" && wants) n.state = "hunt";
        if (n.state === "hunt") {
          if (dp > (n.armed ? 45 : 22) || (P.car && !n.armed)) { n.state = "walk"; n.armed = false; guns.armNpc(n, false); }
          else if (P.knocked) { bots.hands(n).d = dp; bots.stand(n, dt); continue; }
          else if (n.armed || st.anger > 2) { bots.hands(n).d = dp; n.armed = true; bots.duel(n, dt, P, { sp: 0.92 }); continue; }
          else if (n.cool <= 0) {
            bots.hands(n).d = dp; bots.run(n, dt, P.x, P.z, { near: 1.2, sp: st.anger > 0.5 ? 0.72 : 0.56 });
            if (dp < 1.4) { gangStop(n); return; }
            continue;
          } else continue;
        }
        if (!P.car && dp < 1.9) near(dp, { label: "Наехать", fn: () => fight(n) });
      } else if (n.state === "flee") {
        n.t -= dt;
        // бежит туда, куда смотрит
        [n.x, n.z] = collide(n.x - Math.sin(n.dir) * 5 * dt, n.z - Math.cos(n.dir) * 5 * dt, 0.4, n);
        n.phase += dt * 14;
        if (n.t <= 0) { n.state = "walk"; }
        continue;
      }
      // ходьба по тротуару: вдоль улицы, на перекрёстке поворот
      if (!n.e) snapTo(n, walkRoad);
      if (n.e) {
        if (walk.step(n, dt, n.speed)) n.phase += dt * n.speed * 4.5;
      }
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
    heat = Math.max(0, heat - hunt.fade(dt));
    if (hideCrowd && heat >= 0.5 && !hideToast) { hideToast = true; api.toast("Затерялся в толпе: копы теряют тебя быстрее", 1800); }
    if (!hideCrowd) hideToast = false;

    // тачки
    if (P.car?.taxi) near(50, { label: "Закончить смену", fn: () => endShift(`Смена такси закрыта, заработал ${fmt(shift.earned)}`) });
    else if (P.car) {
      const ch = markerOf("chop");
      if (!P.car.own && Math.hypot(P.x - ch.x, P.z - ch.z) < 5) near(0, { label: "Сдать тачку", fn: chopCar });
      else if (P.car.valet) near(50, { label: "Бросить смену", fn: () => endShift(`Смена закрыта, заработал ${fmt(shift.earned)}`) });
      else near(50, { title: P.car.rent ? P.car.patrol ? P.car.name : `${P.car.name}, аренда ${rentTime()}` : P.car.name || "Тачка", label: "Выйти", leave: true, fn: () => exitCar(false) });
    } else {
      if (Math.random() < dt) for (const c of cars) if (!c.bot && Math.hypot(c.x - P.x, c.z - P.z) > 200) placeCar(c);
      for (const c of cars) {
        const d = Math.hypot(P.x - c.x, P.z - c.z);
        if (c.bot) { if (d < 3.2 && Math.abs(c.body?.vf || 0) < 5) near(d * 0.4, { title: bots.nick(c.bot), label: "Выкинуть из тачки", fn: () => bots.pull(c) }); continue; }
        trunkAct(c, near);
        if (d < 2.8) near(d + 0.5, { title: "Чужая тачка", label: c.open ? "Сесть" : `Угнать, отмычек ${C.picks}`, fn: () => stealCar(c) });
      }
      // лестница под землю: в метро или на другую сторону улицы
      const q = G.pitAt(P.x, P.z, 2.6);
      if (q) { const dx = P.x - q.x, dz = P.z - q.z, s = dx * q.ux + dz * q.uz; if (s < 0.6 && Math.abs(dx * q.uz - dz * q.ux) < q.W / 2 + 0.45) { const d = Math.max(0.12, -s * 0.4); if (q.st) { const m = metroOf(q); if (metroMk.has(q)) near(d, { title: m.ref.name, label: "Спуститься", fn: () => openMetro(m) }); } else if (q.to.length) near(d, { title: under3d.street(q) || "Подземный переход", label: "Спуститься в переход", fn: () => crossUnder(q) }); } }
      for (const w of G.tileAt(P.x, P.z)?.mdoors || []) { const d = Math.hypot(P.x - w.x, P.z - w.z); if (d < 2.6) { const m = metroOf(w); if (metroMk.has(w)) near(d, { title: m.ref.name, label: "Спуститься", fn: () => openMetro(m) }); } }
    }

    if (ownCar && !P.car) {
      const d = Math.hypot(P.x - ownCar.x, P.z - ownCar.z);
      trunkAct(ownCar, near);
      dots.add(ownCar.x, 1.05, ownCar.z, d, 24);
      if (d < 2.8) near(d + 0.4, { title: ownCar.name, label: "Сесть", fn: () => enterCar(ownCar) });
    }

    if (rentC && !P.car) { const d = Math.hypot(P.x - rentC.x, P.z - rentC.z); dots.add(rentC.x, 1.05, rentC.z, d, 24); if (d < 2.8) near(d + 0.4, { title: rentC.patrol ? rentC.name : `${rentC.name}, аренда ${rentTime()}`, label: "Сесть", fn: () => enterCar(rentC) }); }
    updRent(dt);

    // круги
    for (const mk of markers) {
      const d = Math.hypot(P.x - mk.x, P.z - mk.z);
      if (mk.ring && d < 60) { mk.ring.rotation.z += dt; mk.ring.updateMatrixWorld(); }
      if (P.car) continue;
      if (d < 26) dots.add(mk.fx == null ? mk.x : mk.x * 0.35 + mk.fx * 0.65, 1.3, mk.fz == null ? mk.z : mk.z * 0.35 + mk.fz * 0.65, d, 26);
      if (d >= 1.8) continue;
      if (mk.kind === "home") near(d, { title: "Твой дом", label: "Зайти", fn: openHome });
      else if (mk.kind === "biz") near(d, { title: mk.ref.name, label: "Зайти по делу", fn: () => openBiz(mk.ref) });
      else if (mk.kind === "market") near(d, { title: "Чёрный рынок", label: "Спуститься", fn: () => market.enter(mk) });
      else if (mk.kind === "shop") near(d, { title: mk.ref.name, label: "Осмотреться", fn: () => openShop(mk.ref) });
      else if (mk.kind === "station") near(d, { title: "Отдел полиции", label: "Зайти", fn: () => station.enter(mk) });
      else if (mk.kind === "depot") near(d, { title: "Доставка", label: "Взять заказ", fn: openDepot });
      else if (mk.kind === "chop") near(d, { title: "Разборка", label: "Поговорить", fn: openChop });
      else if (mk.kind === "taxi") near(d, { title: "Стоянка такси", label: "Поговорить", fn: openTaxi });
      else if (mk.kind === "house") near(d, { title: mk.ref.name, label: "Подойти к двери", fn: () => openPrivate(mk.ref) });
      else if (mk.kind === "metro") near(d, { title: mk.ref.name, label: "Спуститься", fn: () => openMetro(mk) });
      else if (mk.kind === "watches") near(d, { title: "Лоток с часами", label: "Посмотреть", fn: openWatches });
      else if (mk.kind === "valet") near(d, { title: "Парковщик", label: "Поговорить", fn: openValet });
      else if (mk.kind === "promo") near(d, { title: "Промоутеры", label: "Поговорить", fn: openPromo });
      else if (mk.kind === "guard") near(d, { title: "Пост охраны", label: "Поговорить", fn: openGuard });
    }
    shops.outside(dt, near); market.outside(dt, near); hub.update(dt, near); meters.update(dt, near);
    life.update(dt, near);
    online.update(dt, near); lan.frame(dt, near);
    falls.step(dt, near); X.spoils.step(dt, near); zap.step(dt, near); crowd.update(dt, near, now); masks.step(dt, near); if (P.doll || P.cuffed) action = null; if (!P.cuffed) atm.step(dt, near);
    extras.update(dt, near, now);
    econ.update(dt, near);
    if (paused) return;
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
  // своя метка из поиска адреса: держится, пока не дойдёшь
  let waypoint = null;
  function setWaypoint(a) {
    const ne = G.nearestEdge(a.x, a.z, walkRoad, 200);
    const p = ne ? G.along(ne.e, ne.s) : { x: a.x, z: a.z };
    waypoint = { x: p.x, z: p.z, name: `${a.street}, ${a.house}` };
    api.toast(`Метка: ${waypoint.name}`, 1600);
  }
  function addrSpot(a) {
    const ne = G.nearestEdge(a.x, a.z, walkRoad, 200);
    return ne ? G.along(ne.e, ne.s) : { x: a.x, z: a.z };
  }
  function currentTarget() {
    if (waypoint && Math.hypot(P.x - waypoint.x, P.z - waypoint.z) < 14) { api.toast(`Ты на месте: ${waypoint.name}`, 1600); waypoint = null; }
    const t = missionTarget();
    return t || online?.target() || extras?.target() || waypoint;
  }
  function missionTarget() {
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
  let radarBase = null, radarNext = null, radarAt = { x: 1e9, z: 1e9, n: -1 }, shopDots = [], shopT = 0;
  let mapT = 0;
  function drawMap(now) {
    if (now - mapT < 30 && now >= mapT) return; mapT = now; const css = ui.map.clientWidth; if (!css) return;
    const want = Math.round(css * Math.min(2, Math.max(1.5, devicePixelRatio || 1))); if (ui.map.width !== want) { ui.map.width = ui.map.height = want; radarAt.x = 1e9; }
    const c = mapCtx, S = want, q = S / css, R = P.car ? RADAR * 1.35 : css < 150 ? RADAR * 0.72 : RADAR, k = S / 2 / R;
    const mx = (x) => S / 2 + (x - P.x) * k, mz = (z) => S / 2 + (z - P.z) * k, BS = S * 2, ic = Math.round((css < 150 ? 13 : 16) * q);
    // подложка рисуется заново, только когда отошёл далеко или догрузились тайлы
    if (!radarBase) radarBase = document.createElement("canvas");
    if (radarBase.width !== BS) { radarBase.width = radarBase.height = BS; radarAt.x = 1e9; }
    if (Math.hypot(P.x - radarAt.x, P.z - radarAt.z) > R * 0.6 || radarAt.k !== k || (chunks.size !== radarAt.n && now - (radarAt.t || 0) > 700)) {
      // подложка шире экрана вдвое: новую рисуем на запасном листе понемногу, старой пока хватает
      const at = { x: P.x, z: P.z, n: chunks.size, t: now, k }, base = radarBase; if (radarAt.x > 1e8 || radarAt.k !== k || Math.hypot(P.x - radarAt.x, P.z - radarAt.z) > R * 0.95) { chores.drop("мини-карта"); radarAt = at; mapv.paintTiles(base.getContext("2d"), at.x, at.z, k, BS, BS); }
      else if (!chores.has("мини-карта")) { radarNext ||= document.createElement("canvas"); if (radarNext.width !== BS) radarNext.width = radarNext.height = BS; const next = radarNext; chores.add("мини-карта", 0.3, mapv.paintSlow(next.getContext("2d"), at.x, at.z, k, BS, BS), () => { radarNext = radarBase; radarBase = next; radarAt = at; }); }
    }
    c.fillStyle = mapv.LAND; c.fillRect(0, 0, S, S);
    c.drawImage(radarBase, S / 2 - BS / 2 + (radarAt.x - P.x) * k, S / 2 - BS / 2 + (radarAt.z - P.z) * k);
    // настоящие магазины вокруг: значок по виду, без толкучки
    if (now - shopT > 900) {
      shopT = now; const cell = new Set(), step = 25 / (k / q); shopDots = [];
      for (const m of markers) if (Math.abs(m.x - P.x) < R + 40 && Math.abs(m.z - P.z) < R + 40) cell.add(Math.round(m.x / step) + "," + Math.round(m.z / step));
      for (const r of signs.nearby(P.x, P.z, R + 30)) { const ct = mapv.shopCat(r.kind), key = Math.round(r.x / step) + "," + Math.round(r.z / step); if (!ct || cell.has(key)) continue; cell.add(key); shopDots.push([r.x, r.z, glyph(mapv.SHOPG[ct] || "shop", Math.round(ic * 0.85), "ink")]); }
    }
    for (const [x, z, g] of shopDots) mapv.put(c, g, mx(x), mz(z));
    for (const m of markers) { if (Math.abs(m.x - P.x) > R + 6 || Math.abs(m.z - P.z) > R + 6) continue; const [gk, st] = mapv.markerGlyph(m); mapv.put(c, glyph(gk, ic, st), mx(m.x), mz(m.z)); }
    for (const e of mapMetro()) if (Math.abs(e.x - P.x) < R && Math.abs(e.z - P.z) < R) mapv.put(c, glyph("metro", ic, "metro"), mx(e.x), mz(e.z));
    for (const e of mapExtra()) if (Math.abs(e.x - P.x) < R && Math.abs(e.z - P.z) < R) mapv.put(c, glyph(e.kind, ic, e.style || "goal"), mx(e.x), mz(e.z));
    const dot = (x, z, r, col) => { c.fillStyle = col; c.strokeStyle = "#fff"; c.lineWidth = 1.5 * q; c.beginPath(); c.arc(mx(x), mz(z), r * q, 0, 7); c.fill(); c.stroke(); };
    for (const n of npcs) {
      if (!n.cop && !n.gang && !n.bot && !n.thief && !n.goon) continue;
      if (n.dead || (n.goon && n.state === "down")) continue;
      if (n.bot) { const k = bots.dot(n); if (k) dot(n.x, n.z, 3.2, k); continue; }
      dot(n.x, n.z, 3.2, n.cop ? "#2f5fe0" : n.thief ? "#ff7a1a" : n.runner ? "#ffb800" : n.goon ? "#1b1c20" : OWNERS[n.gang].dot);
    }
    hunt.drawMap(c, mx, mz, q, now); for (const pc of pcars) dot(pc.x, pc.z, 5, Math.floor(now / 200) % 2 && (pc.state === "chase" || pc.state === "block" || pc.prey) ? "#ff2f2c" : "#2f5fe0");
    life.drawMap(c, mx, mz, S, now); market.drawMap(c, mx, mz); crowd.drawMap(c, mx, mz, S, now); extras.drawMap(c, mx, mz, S, now); econ.drawMap(c, mx, mz); online.drawMap(c, mx, mz);
    const t = currentTarget();
    if (t) {
      const tx = mx(t.x), tz = mz(t.z), pad = 13 * q;
      if (tx > pad && tx < S - pad && tz > pad && tz < S - pad) mapv.goal(c, tx, tz, 11 * q, now);
      else { const a = Math.atan2(tz - S / 2, tx - S / 2), f = (S / 2 - pad) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); c.save(); c.translate(S / 2 + Math.cos(a) * f, S / 2 + Math.sin(a) * f); c.rotate(a); c.fillStyle = "#ffd23f"; c.strokeStyle = "#17181c"; c.lineWidth = 2 * q; c.lineJoin = "round"; c.beginPath(); c.moveTo(9 * q, 0); c.lineTo(-6 * q, -8 * q); c.lineTo(-3 * q, 0); c.lineTo(-6 * q, 8 * q); c.closePath(); c.stroke(); c.fill(); c.restore(); }
    }
    mapv.arrow(c, S / 2, S / 2, P.car ? P.dir : look.yaw, 9 * q);
  }
  // свои и особые места на карте
  const mapExtra = () => { const L = rampart.map().slice(); if (hub) L.unshift({ kind: "bar", style: "mine", x: hub.door.x, z: hub.door.z, name: "Бар «Хапуга»", sub: "Свои люди, скупка, тачки", quick: "Бар" }); if (ownCar && ownCar !== P.car) L.push({ kind: "taxi", style: "mine", x: ownCar.x, z: ownCar.z, name: ownCar.name, sub: "Твоя тачка", quick: "Тачка" }); if (C.drop) L.push({ kind: "drop", x: C.drop.x, z: C.drop.z, name: "Закладка", sub: "Забери заказ" }); if (extras.ny?.on) L.push({ kind: "tree", style: "ink", x: extras.ny.gate[0], z: extras.ny.gate[1], name: "Ёлка на Красной площади", sub: "Каток, ярмарка, карусель", quick: "Ёлка" }); L.push(...atm.map()); return L; };

  // все входы в метро; несколько спусков одной станции рядом — один значок
  let metroPts = null;
  const mapMetro = () => metroPts || (metroPts = (() => { const L = [], own = markers.filter((m) => m.kind === "metro"); for (const w of G.under ? [...G.under.p.filter((q) => q.st), ...G.under.doors] : []) { if (own.some((m) => Math.hypot(m.x - w.x, m.z - w.z) < 60) || L.some((q) => q.name === "Метро " + w.st.name && Math.hypot(q.x - w.x, q.z - w.z) < 60)) continue; const [x, z] = w.ux != null ? w.at(-1.25, 0) : [w.x, w.z]; L.push({ x, z, name: "Метро " + w.st.name }); } return L; })());

  // большая карта по тапу на мини-карту: улицы вокруг тебя или вся Москва
  const SHORT = { kremlin: "Кремль", yakimanka: "Якиманка", city: "Сити", chistye: "Чистые", meshchansky: "Мещанский", kitay: "Китай-город", zamosk: "Замоскв.", khamovniki: "Хамовники", basman: "Басманный" };
  // границы центра (Рублёвка лежит отдельно, далеко на западе)
  const centerSups = G.I.sups.filter(([si]) => si * G.T * G.I.sup > -12000);
  const BOUNDS = (() => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let k = 0; k < G.nx.length; k++) { const x = G.nx[k], z = G.nz[k]; if (x < -12000) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const pad = 150, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = Math.max(x1 - x0, z1 - z0) / 2 + pad;
    return { x0: cx - h, z0: cz - h, x1: cx + h, z1: cz + h };
  })();
  const mapv = createMapView(X, { SHORT, BOUNDS, ringKind, currentTarget, extra: mapExtra, metro: mapMetro, setWaypoint: (w) => { waypoint = w; api.toast(`Метка: ${w.name}`, 1600); }, here: () => G.addrOf(G.buildingAt(P.x, P.z, 25)) || streetHere(), openAddr: () => phone.open("addr") });
  function openBigMap(whole = false) { mapv.open(!!whole); }
  // название улицы, на которой стоишь
  function streetHere() {
    const ne = G.nearestEdge(P.x, P.z, (e) => e.name > 0, 60);
    return ne ? G.STR[ne.e.name] : "";
  }
  ui.map.addEventListener("click", () => { if (active && !paused) openBigMap(); });

  // ───────── камера от третьего лица ─────────
  // пешком — за правым плечом, при прицеле ближе; в машине — сзади. Стена между камерой и героем подтягивает её вперёд
  const tp = { dist: 0, side: 0.42, yaw: 0, h: 1.52, fov: 0, s: 0.42, hold: 0 };
  // ближе — плавно, обратно — только когда за спиной полсекунды чисто: угол дома или столб не дёргают камеру туда-сюда
  function camDist(max, blocked, dt, slow = 5) {
    if (!tp.dist) { tp.dist = max; return; }
    if (max < tp.dist) tp.dist -= Math.min((tp.dist - max) * Math.min(1, dt * 8), dt * 6);
    else if (!(tp.hold > 0)) tp.dist += (max - tp.dist) * Math.min(1, dt * (blocked ? 2.5 : slow));
    tp.hold = blocked ? 0.5 : Math.max(0, tp.hold - dt);
  }
  let shake = 0; const jolt = new THREE.Vector3();
  const v3 = new THREE.Vector3(), v3b = new THREE.Vector3(), sunV = new THREE.Vector3(), sunS = { x: 0, y: 0, k: 0 }, LK = { sunC: new THREE.Color(1, 0.55, 0.25), sight };
  const streetHit = (x0, y0, z0, x1, y1, z1) => {
    let t = G.hit(x0, z0, x1, z1, y0, y1);
    if (y1 < 0.25 && y0 > 0.25) t = Math.min(t, (y0 - 0.25) / (y0 - y1)); // не под землю
    return t;
  };
  // стены и высокая мебель комнаты: boxes [x0,z0,x1,z1,высота]
  function roomShot(R, ...a) { return roomHit(R, ...a, true); } // для пуль и взглядов: стены настоящие, низкие прилавки тоже считаются
  function roomHit(R, x0, y0, z0, x1, y1, z1, strict = false) {
    let best = 2;
    const { W, D, H } = R.size, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const slab = (o, d, lim) => { if (d > 1e-6) best = Math.min(best, (lim - o) / d); else if (d < -1e-6) best = Math.min(best, (-lim - o) / d); };
    slab(x0, dx, W / 2 + (strict ? -0.09 : 1.9)); slab(z0, dz, D / 2 + (strict ? -0.09 : 1.9)); // чуть за стену можно: она прозрачная (R.cull)
    if (dy > 1e-6) best = Math.min(best, (H - 0.12 - y0) / dy);
    if (dy < -1e-6) best = Math.min(best, (0.2 - y0) / dy);
    for (const b of R.boxes) {
      const h = b[4] || 0;
      if (h < (strict ? 0.3 : 1.3)) continue;
      if (!strict && b[6] && b[6]()) continue; // перегородка, за которой стоит герой, прозрачная
      let a = 0, z = 1;
      for (const [o, d, lo, hi] of [[x0, dx, b[0], b[2]], [z0, dz, b[1], b[3]], [y0, dy, b[5] || 0, h]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { a = 2; break; } continue; }
        let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p];
        a = Math.max(a, p); z = Math.min(z, q);
      }
      if (a > 0.001 && a <= z && a < best) best = a;
    }
    return best;
  }
  // камера пешехода упирается и в машины: низкая коробка на всю длину и кабина повыше. 0…1 — где упёрлась, 2 — свободно
  function carHit(x0, y0, z0, x1, y1, z1) {
    let best = 2; for (const L of [crash.live, crash.list]) for (const c of L) {
      if (c.bike || c === P.car || (L === crash.list && c.body) || Math.abs(c.x - x0) > 8 || Math.abs(c.z - z0) > 8 || (c.body && c.body.up < 0.6)) continue; const S = crash.dims(crash.spec(c)), s = Math.sin(c.dir), k = Math.cos(c.dir), ax = x0 - c.x, az = z0 - c.z, bx = x1 - x0, bz = z1 - z0, dy = y1 - y0;
      const u = k * ax - s * az, v = s * ax + k * az, du = k * bx - s * bz, dv = s * bx + k * bz;
      for (const [hw, z2, z3, top] of [[S.W / 2 + 0.15, -S.L / 2 - 0.15, S.L / 2 + 0.15, 1.08], [S.W / 2 + 0.05, -S.L * 0.24, S.L * 0.4, S.h + 0.16]]) {
        let a = 0, z = 1; for (const [o, d, lo, hi] of [[u, du, -hw, hw], [v, dv, z2, z3], [y0, dy, 0, top]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { a = 2; break; } continue; } let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); z = Math.min(z, q); }
        if (a > 0.001 && a <= z && a < best) best = a;
      }
    } return best;
  }
  const footHit = (...a) => Math.min(streetHit(...a), carHit(...a));
  function shoulderCam(cam, x, y, z, dt, hit) {
    // приближает только кнопка прицела; стрельба от бедра камеру не трогает
    const aim = aiming() && guns.scoped(), narrow = cam.aspect < 0.8;
    // с большим рюкзаком камера дальше и правее, иначе он закрывает полкадра
    const pack = narrow ? 0 : { huge: 1, pack: 0.4, heist: 0.4, sport: 0.2 }[hero.bag?.userData.kind] || 0;
    const want = (photo ? 5.5 : aim ? 1.7 + pack * 0.55 : inside ? 2.5 : (P.running ? 3.3 : 2.75) + pack * 0.35) * (narrow ? 1.22 : 1);
    const side = aim ? 0.52 + pack * 0.5 : narrow ? 0.38 : 0.6 + pack * 0.22;
    tp.side += (side - tp.side) * Math.min(1, dt * 9);
    tp.h += ((aim ? 1.56 : 1.66) - tp.h) * Math.min(1, dt * 9);
    // на четвереньках камера смотрит чуть сверху
    tp.down = (tp.down || 0) + ((P.knocked ? -0.24 : 0) - (tp.down || 0)) * Math.min(1, dt * 5); const pitch = Math.max(-1.2, look.pitch + tp.down);
    const cy = Math.cos(look.yaw), sy = Math.sin(look.yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const px = x, py = y + tp.h, pz = z;
    // плечо: вбок от головы, тоже не сквозь стену
    let s = tp.side; const ts = hit(px, py, pz, px + cy * (s + 0.25), py, pz - sy * (s + 0.25));
    if (ts < 1) s = Math.max(0, ts * (s + 0.25) - 0.25);
    tp.s += (s - tp.s) * Math.min(1, dt * 12); s = tp.s;
    const sx = px + cy * s, sz = pz - sy * s;
    const bx = sy * cp, by = -sp, bz = cy * cp;
    const t = hit(sx, py, sz, sx + bx * (want + 0.3), py + by * (want + 0.3), sz + bz * (want + 0.3));
    // вплотную к затылку не подъезжаем: стены изнутри прозрачные, героя за ними видно
    const max = t < 1 ? Math.max(Math.min(want, inside ? 1.1 : 1.7), t * (want + 0.3) - 0.3) : want;
    camDist(max, t < 1, dt, 6);
    shake = Math.max(0, shake - dt * 1.6);
    const q = shake * 0.12;
    cam.position.set(sx + bx * tp.dist + (Math.random() - 0.5) * q, Math.max(y + 0.16, py + by * tp.dist + (Math.random() - 0.5) * q), sz + bz * tp.dist);
    cam.rotation.set(pitch + (aim ? guns.kick * 0.006 : 0), look.yaw, 0, "YXZ");
    const f = aim ? baseFov * 0.8 : baseFov + (P.running && !inside ? 3 : 0);
    tp.fov = tp.fov ? tp.fov + (f - tp.fov) * Math.min(1, dt * 9) : f;
    if (Math.abs(cam.fov - tp.fov) > 0.02) { cam.fov = tp.fov; cam.updateProjectionMatrix(); }
  }
  let peek = 0;
  function carCam(dt) {
    const S = CAR_SPECS[P.car.g.userData.shape] || CAR_SPECS.sedan, sp = Math.abs(P.cv || 0);
    look.idle += dt;
    if (look.idle > 1.6 && sp > 1) look.carYaw = turn(look.carYaw || 0, 0, Math.min(1, dt * 2.2));
    // камера чуть отстаёт от поворота, в заносе смотрит туда, куда тачку несёт
    const b = P.car.body, slip = b && b.vf > 4 ? turn(P.dir, Math.atan2(-b.vx, -b.vz), 0.42) : P.dir; jolt.multiplyScalar(Math.exp(-dt * 6));
    peek += ((P.steer || 0) * Math.min(1, sp / 7) * (b && b.vf < 0 ? 0 : 0.13) - peek) * Math.min(1, dt * 3.2); // заглядывает в поворот
    tp.yaw = tp.dist ? turn(tp.yaw, slip, Math.min(1, dt * 5)) : P.dir;
    const yaw = tp.yaw - peek + (look.carYaw || 0), pitch = Math.min(0.1, look.pitch) - 0.1;
    const up = b ? Math.max(-0.6, b.y - b.ch) : 0; if (tp.fly === undefined || !tp.dist) tp.fly = up; const fk = up > tp.fly ? 9 : 14; tp.fly += (up + (b?.air ? b.vy / fk : 0) - tp.fly) * Math.min(1, dt * fk); // в полёте камера идёт следом и отъезжает
    const want = (P.car.bike ? 4.4 : S.L * 0.5 + 4.3) + sp * 0.05 + (photo ? 3 : 0) + (b?.air ? Math.min(2.2, b.air.t * 2) : 0), py = (P.car.bike ? 1.4 : S.gc + S.H + 0.75) + tp.fly;
    const bx = Math.sin(yaw) * Math.cos(pitch), by = -Math.sin(pitch), bz = Math.cos(yaw) * Math.cos(pitch);
    const t = streetHit(P.x, py, P.z, P.x + bx * (want + 0.4), py + by * (want + 0.4), P.z + bz * (want + 0.4));
    const max = t < 1 ? Math.max(3.2, t * (want + 0.4) - 0.4) : want;
    camDist(max, t < 1, dt, 4);
    shake = Math.max(0, shake - dt * 1.4);
    const q = shake * 0.4;
    camera.position.set(P.x + bx * tp.dist + (Math.random() - 0.5) * q - jolt.x * 0.4, Math.max(0.35, py + by * tp.dist + (Math.random() - 0.5) * q), P.z + bz * tp.dist - jolt.z * 0.4);
    camera.rotation.set(pitch + 0.03, yaw, 0, "YXZ");
    const f = baseFov + Math.min(9, sp * 0.35);
    tp.fov = tp.fov ? tp.fov + (f - tp.fov) * Math.min(1, dt * 3) : f;
    if (Math.abs(camera.fov - tp.fov) > 0.02) { camera.fov = tp.fov; camera.updateProjectionMatrix(); }
  }
  const aiming = () => !!guns?.aiming();

  let salonT = 0;
  let hearAt = 0;
  function render(now) {
    hear(Math.min(0.05, (now - (hearAt || now)) / 1000)); hearAt = now; if (waitGfx && !loadingMap && !post.waiting && performance.now() - waitAt > 1500) post.onWait(0, 0, 0); // ждать нечего
    chores.run(menu.on || paused || post.waiting || fitR || salon.opened ? 8 : Math.max(2.4, Math.min(6, lastDt * 170))); // в меню и пока собираются шейдеры времени больше. В магазине город за стеной тоже достраивается
    if (paused && !fitR && shots?.left) shots.step();
    if (fitR || salon.opened || inside || !q3() || real3d) probe.use(false);
    if (fitR) { fitR(now, Math.min(0.05, (now - (salonT || now)) / 1000)); salonT = now; return; }
    if (salon.opened) { salon.render(now, Math.min(0.05, (now - (salonT || now)) / 1000)); salonT = now; return; }
    if (inside) { const U = TX.U, sn = U.uSnow.value, wt = U.uWet.value; art.setTime(gameHour(), P.x, P.z); U.uSnow.value = U.uWet.value = 0; try { renderInside(now); } finally { U.uSnow.value = sn; U.uWet.value = wt; } return; } // под крышей ни снега, ни луж: в гараже тачки сухие
    if (!post.gate(scene, camera) || !yardReady()) return false; // отражения и тени рисуют тот же город: пускаем их, только когда шейдеры готовы
    const ride = P.car?.bike ? P.car : null, inCab = fpv && !!P.car && !ride && !menu.on; if (!inCab) leaveCab();
    hero.root.visible = menu.on || !P.car || !!ride || inCab;
    if (!P.car || menu.on) {
      if (hero.root.parent !== scene) { scene.add(hero.root); eye.on = false; } hero.root.position.set(P.x, menu.on ? 0 : P.y, P.z); hero.root.rotation.set(0, P.dir, 0); attend(menu.on ? null : P.dir);
      pose(hero, P.phase, false, false, bag.fill(), P.moving ? (P.running ? 1 : 0.45) : 0); hud.pose(hero, now, P.moving); knock.pose(hero, P.phase, P.moving); if (P.cuffed) knock.tied(hero);
      const eyes = fpv && !menu.on; if (eyes) { falls.pose(P, hero); eyeCam(camera, P.x, P.z, lastDt, P.moving, P.running); } guns.poseHero(hero, P.moving, P.running, P.phase, eyes ? camera : null); reachOut(eyes ? camera : null); if (!eyes) falls.pose(P, hero); // лёжа поза оружия не нужна
    }
    if (P.car) { P.car.x = P.x; P.car.z = P.z; P.car.dir = P.dir; crash.pose(P.car); if (menu.on) ; else if (inCab) cabCam(now, lastDt); else if (ride) { ride.sit?.(hero, { steer: P.steer || 0, v: P.cv || 0, now }); if (fpv) bikeCam(lastDt); } }
    if (!fpv) { if (P.car) carCam(lastDt); else { const F = falls.eye(lastDt); shoulderCam(camera, F ? F.x : P.x, (P.knocked ? -0.2 : 0) - (F ? F.k * 0.55 : 0) + camLift(lastDt), F ? F.z : P.z, lastDt, footHit); } if (!P.car && !photo && !menu.on && !P.doll && tp.dist <= 0.55) hero.root.visible = false; }
    cutAt.value.set(P.x, 1e6, P.z);
    if (menu.on) { menuCam(); cutAt.value.set(P.x, 1e6, P.z); }
    sight.on = !real3d; sight.look(camera, TX.U.uSun.value); gather();
    art.setTime(menu.on ? 19.35 : gameHour(), P.x, P.z);
    extras?.applyLight(art, fogFar0);
    nightLights();
    neon.update(Math.min(1, art.night * 2.4), camera, renderer.domElement.height); hub.render(now, camera);
    if (!real3d) signs.update(P.x, P.z, art.night);
    if (real3d && g3d) {
      g3d.update(P.x, P.z, art.night, 1 / 30);
      if (g3dAttr && (g3dAttrT = (g3dAttrT || 0) - 1) <= 0) { g3dAttrT = 60; g3dAttr.textContent = "Google" + (g3d.attributions() ? " · " + g3d.attributions() : ""); }
    }
    // что вокруг, то и отражается: каждую третью картинку переснимаем одну сторону
    if (q3() && !real3d) { if (!probeN) { scene.traverse((o) => { if (o.isLight) o.layers.enable(probe.LAYER); }); probe.mark(art.dome); probe.mark(hub.root); probe.mark(under); } const px = P.x, pz = P.z, jump = Math.hypot(px - probeAt.x, pz - probeAt.z) > 40; probeAt.set(px, 1.5, pz); probe.every = Math.abs(P.speed || 0) > 7 ? 3 : 6; if (probeN > 2 || jump) probe.update(probeAt, jump && probeN > 1); else probe.use(true); probeN++; }
    cars3d.setEnv(1 - art.night * 0.85, art.night, q3() && !real3d ? probe.tex : null);
    TX.U.uTime.value = (now * 0.001) % 3600;
    if (extras) { art.setWeather(extras.weather, lastDt, scene.background, season.winter); fall.flash.value = extras.flash; frost.update(lastDt, season.winter && !real3d); fall.update(lastDt, now, camera, extras.weather, !real3d, post.mode); }
    art.leafCut.value.copy(cutAt.value);
    under.position.set(Math.round(camera.position.x / 30) * 30, -1.36, Math.round(camera.position.z / 30) * 30);

    for (const c of cars) if (c !== P.car) crash.pose(c);
    for (const c of [ownCar, rentC]) if (c && c !== P.car) crash.pose(c); for (const c of crash.loose) crash.pose(c); for (const c of crash.extra) if (c !== P.car) crash.pose(c);
    for (const c of traffic) { crash.pose(c); c.g.userData.driver?.(!c.fled); }
    for (const c of cars) c.g.userData.driver?.(c === P.car || !!c.bot); for (const c of [ownCar, rentC]) c?.g.userData.driver?.(c === P.car); P.car?.g.userData.driver?.(!fpv);
    const blink = Math.floor(now / 160) % 2; if (rentC?.lights) { const on = P.car === rentC; rentC.lights[0].emissiveIntensity = on ? (blink ? 3 : 0.2) : 0.5; rentC.lights[1].emissiveIntensity = on ? (blink ? 0.2 : 3) : 0.5; }
    for (const pc of pcars) {
      const me = pc === P.car; if (!me) { crash.pose(pc); pc.g.userData.driver?.(pc.state !== "block" && !pc.zap && !(pc.crew > 0 && !P.car)); }
      const on = me || pc.state === "chase" || pc.state === "block" || !!pc.prey;
      pc.lights[0].emissiveIntensity = on ? (blink ? 3 : 0.2) : 0.5;
      pc.lights[1].emissiveIntensity = on ? (blink ? 0.2 : 3) : 0.5;
    }
    cars3d.tick(scene, camera, shown); // колёса и стёкла ставим после кузовов, иначе они отстают на кадр
    for (const n of npcs) {
      const far = Math.abs(n.x - camera.position.x) > 200 || Math.abs(n.z - camera.position.z) > 200;
      if (!far && (n.wallT = (n.wallT || 0) - 1) <= 0) { n.wallT = 9; n.wall = n.state !== "hunt" && n.state !== "chase" && !n.bot && !!G.buildingAt(n.x, n.z, 0.25); } // зашёл в стену: наружу торчала бы рука
      n.rig.root.visible = !far && !n.wall && !(n.b?.gone > 0) && !n.b?.car && !n.b?.pass && (n.gang || n.cop || n.bot || !camBlock(n.x, n.z)) && shown(n.x, n.z, 1.1, 2.4);
      if (far) continue;
      if (n.doll) { n.wall = false; n.wallT = 2; if (!n.rig.root.visible) continue; if (n.doll.st === "end") pose(n.rig, n.phase, false, false, 0, n.state === "flee" || n.state === "chase" ? 1 : 0); n.rig.root.position.set(n.x, 0, n.z); n.rig.root.rotation.set(0, n.dir, 0); falls.pose(n, n.rig); continue; }
      if (n.b?.live > 0 && n.state !== "down") { if (n.rig.root.visible) bots.pose(n, lastDt); else n.b.live -= lastDt; continue; }
      const fall = n.state === "down" ? Math.min(1, (n.fallT = (n.fallT ?? 1) + lastDt * 3.2)) : 0, fk = fall * fall; if (!n.rig.root.visible) continue;
      n.rig.root.position.set(n.x, fk * 0.15, n.z);
      n.rig.root.rotation.set(fk * Math.PI / 2, n.dir, 0, "YXZ");
      const still = n.state === "scared" || n.stand || (n.state === "walk" && n.cross === 1);
      const fast = !still && n.state === "chase" || n.state === "hunt" || n.state === "run" || n.state === "flee";
      pose(n.rig, n.phase, false, false, 0, still || n.state === "down" ? 0 : fast ? 1 : 0.4);
      if ((n.cop && n.state === "chase") || ((n.gang || n.goon) && n.state === "hunt") || ((n.thief || n.runner) && n.state === "run")) n.rig.arms[0].rotation.x = 1.5;
      if (n.cuffT > 0) knock.poseCop(n); else if (n.state === "down") n.rig.legs[0].rotation.set(0.25, 0, 0); else guns.poseNpc(n, fast || n.state === "walk");
    }
    life.render(now);
    const tg = currentTarget();
    beacon.visible = !!tg;
    if (tg) beacon.position.set(tg.x, 20, tg.z);
    guns.render(lastDt); lan.render(now); bots.labels(camera, lastDt);
    // кадр: свечение и цвет зависят от времени суток, солнце у горизонта засвечивает объектив
    const dk = art.dusk, nt = art.night;
    LK.fx = fall; LK.sight = sight; LK.exposure = renderer.toneMappingExposure * (1 + dk * 0.12); LK.dusk = dk; LK.night = nt; LK.bloom = 0.28 + Math.max(dk * 0.22, nt * 0.34); LK.thr = 1.15 - nt * 0.25; LK.sat = 1.06 - dk * 0.1 - nt * 0.06; LK.ao = 0.75;
    sunV.copy(art.skyU.uSunV.value).multiplyScalar(100).add(camera.position).project(camera);
    const ahead = v3.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(art.skyU.uSunV.value);
    if (dk > 0.05 && ahead > 0.1) { sunS.x = sunV.x * 0.5 + 0.5; sunS.y = sunV.y * 0.5 + 0.5; sunS.k = dk * 0.17 * (streetHit(camera.position.x, camera.position.y, camera.position.z, camera.position.x + art.skyU.uSunV.value.x * 60, camera.position.y + 9, camera.position.z + art.skyU.uSunV.value.z * 60) < 1 ? 0.35 : 1); LK.sun = sunS; } else LK.sun = null;
    dots.flush(scene, renderer, dotsOn());
    place(); sunDir.copy(TX.U.uSun.value); csm.update(camera, sunDir); LK.csm = csm; LK.sunV = sunDir; LK.sunCol = sunCol.copy(sun.color).multiplyScalar(sun.intensity); LK.dens = 0.0016 + dk * 0.0065 + nt * 0.0012 + TX.U.uWet.value * 0.004 + (extras?.weather.snow || 0) * 0.0045; LK.lock = fpv ? (P.car ? 1.9 : 0.9) : P.car ? 7.5 : tp.dist + 0.9;
    LK.flow = flowOf;
    if (menu.on) { LK.dof = [camera.position.distanceTo(hero.root.position), 1.5, 0.12]; LK.lock = 0; const ok = post.render(scene, camera, LK); LK.dof = null; if (ok && ui.wait.classList.contains("still")) { if (folk) reveal(); else load(0.97, "Одеваю прохожих"); } return ok; }
    if (!post.render(scene, camera, LK)) return false;
    hud.update(lastDt, P.car ? (fpv ? P.dir : tp.yaw) + (look.carYaw || 0) : look.yaw, camera); binds.update(lastDt);
    drawMap(now);
  }

  // ───────── ПК: живой двор за главным меню, настройки, геймпад ─────────
  // что слышно вокруг: собираем раз в кадр для sound.js
  const bang = (v) => { if (!api.snd?.ready) { api.sfx.hit(); return; } api.snd.play("crash", { v: Math.min(1, v / 20), echo: 0.3 }); if (v > 14) api.snd.play("glass", { v: 0.5, at: 0.04 }); };
  let earT = 0, near = { cars: [], cop: null, people: 0, green: 0, dens: 1, grass: false }, fires = null;
  function hear(dt) {
    if (!api.snd) return; const ear = menu.on ? { x: camera.position.x, z: camera.position.z, yaw: hub.HUB.a } : { x: P.x, z: P.z, yaw: P.car ? tp.yaw : look.yaw };
    if ((earT -= dt) < 0) { earT = 0.25; const D = (c) => Math.hypot(c.x - ear.x, c.z - ear.z); near.cars = [...traffic, ...pcars, ...cars.filter((c) => c.bot)].filter((c) => D(c) < 45).sort((a, b) => D(a) - D(b)).slice(0, 3); near.cop = pcars.filter((c) => c.state === "chase" || c.prey).sort((a, b) => D(a) - D(b))[0] || null; near.people = crowd?.list?.(ear.x, ear.z, 32)?.length || 0; const h = G.nearestEdge(ear.x, ear.z, anyRoad, 60); near.grass = !h || h.d > h.e.w / 2 + 9; near.green = districtAt(ear.x, ear.z).id === "rublevka" || near.grass ? 1 : 0.25; near.dens = districtAt(ear.x, ear.z).id === "rublevka" ? 0.25 : 1; fires ||= [[-5.2, 6.6], [6.6, 7.6]].map(([x, z]) => hub.W(x, z)); }
    for (const c of near.cars) { const v = c.hx != null ? Math.hypot(c.x - c.hx, c.z - c.hz) / Math.max(0.004, dt) : 0; c.hx = c.x; c.hz = c.z; c.hv = (c.hv || 0) * 0.9 + Math.min(30, v) * 0.1; }
    const S = P.car && (CAR_SPECS[P.car.g.userData.shape] || CAR_SPECS.sedan), W = extras?.weather || {}, bar = hub.W(0, 0.6);
    api.snd.update(dt, { on: (active && !paused) || menu.on, ear, inside: !!inside, night: art.night, wet: TX.U.uWet.value, rain: W.rain ? Math.min(1, W.rain) : 0, people: near.people, green: near.green, dens: near.dens, grass: near.grass, moving: P.moving && !P.knocked && !P.air && !menu.on, run: P.running, sneak: P.sneak, phase: hero.an?.ph || 0, bar: { x: bar[0], z: bar[1] }, fire: fires || [], cop: near.cop, heli: life?.chop.on ? life.chop.at : null, cars: near.cars.map((c) => ({ x: c.x, z: c.z, sp: c.hv || 0 })), skid: menu.on || inside ? 0 : crash.skid, scrape: menu.on || inside ? 0 : crash.scrape, winter: TX.U.uSnow?.value || 0, car: S && !menu.on ? { sp: P.cv || 0, gas: P.gas || 0, sport: (S.price > 60000 ? 1.12 : S.price < 3000 ? 0.9 : 1) * flex.bass(), loud: flex.loud(), nos: !!P.burn } : null });
  }
  const opts = { fov: 52, sens: 1, invert: 1 }, menu = { on: false, keep: null, t: 0, ok: false };
  function menuView(v) {
    if (v === menu.on) return; menu.on = v; menu.ok = false; if (fpv) refreshHero();
    if (v) { ui.wait.classList.remove("go"); ui.wait.classList.add("still"); ui.wait.textContent = WAIT; ui.wait.hidden = false; menu.keep = [P.x, P.z, P.dir]; const [x, z] = hub.W(2.95, 12.1); P.x = x; P.z = z; P.dir = hub.HUB.a + Math.PI + 0.5; tp.dist = 3; refreshHero(); applyGfx(); loadAround(x, z); }
    else { ui.wait.classList.remove("still", "go"); [P.x, P.z, P.dir] = menu.keep; camera.fov = baseFov; tp.fov = 0; camera.updateProjectionMatrix(); ui.wait.hidden = true; loadAround(P.x, P.z); }
  }
  function menuTick(dt, now) { lastDt = dt; if (loadingMap) { if (!loadReady) return false; finishLoad(); } if (post.waiting) return true; menu.t += dt; things.update(P, dt); street.update(dt); festive.update(P, neon.lit); iconic.update(gameHour()); stucco.update(P, camera.position); under3d.update(P, Math.min(1, art.night * 1.6)); marks.update(P); monuments.update(P); forest.update(P, post.mode); grass.update(P, season.winter ? "low" : post.mode); drifts.update(P, season.winter, 60); crowd.update(dt, () => {}, now); menu.ok = true; return true; }
  function menuCam() {
    const a = hub.HUB.a, s = Math.sin(menu.t * 0.11), [x, z] = hub.W(2.3 + s * 0.35, 15.9 + Math.cos(menu.t * 0.09) * 0.25), [lx, lz] = hub.W(2.1, 6); camera.position.set(x, 1.42 + Math.sin(menu.t * 0.17) * 0.05, z); camera.fov = 36; camera.lookAt(lx, 2.15, lz); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); return a;
  }
  function setOptions(o) { opts.fov = o.fov; opts.sens = o.sens / 100; opts.invert = o.invert ? -1 : 1; opts.lock = o.lock !== false; opts.mood = o.mood || "norm"; C.settings.folk = o.folk || 1; opts.helm = { soft: 1.5, sharp: 0.62 }[o.helm] || 1; if (C.settings.gfx !== o.gfx) { C.settings.gfx = o.gfx; C.settings.gfxAuto = false; if (active || menu.on) applyGfx(); } C.settings.gfxAuto = false; baseFov = o.fov; if (!menu.on) { camera.fov = baseFov; tp.fov = 0; camera.updateProjectionMatrix(); } }
  const padMove = (x, y) => { joy.dx = x; joy.dy = y; }, padLook = (x, y) => { if (!paused) turnLook(x, y, 0.0026); }, padRun = () => { if (!P.car) ui.run.click(); }, padJump = () => { if (!P.car && !paused) { P.ask = 0.16; if (P.air) P.air.pad = 1; else P.pad = 1; } }, padDrive = (rt, lt, hand) => { const on = !!P.car && !paused; P.trig = on ? rt - lt : 0; P.brake = on && hand; }, padGun = (f, a) => { if (menu.f !== f) { menu.f = f; guns.press(f); } if (menu.a !== a) { menu.a = a; guns.setAim(a); } };

  let baseFov = 60;
  function resize(w, h) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); camera.aspect = w / h;
    baseFov = opts.fov;
    camera.fov = baseFov; tp.fov = 0;
    camera.updateProjectionMatrix();
  }

  rebuildHome();
  refreshMarkers();

  return {
    enter, leave, update, render, resize,
    // улицы рядом с героем качаются заранее, пока открыто меню
    prepare: () => (chunks.size ? Promise.resolve() : G.ensure(P.x, P.z, 700)),
    binds, lan, get active() { return active; }, get busy() { return post.waiting || mapWait; }, doing: () => (chores.top[0] > 3 ? `${chores.top[1].trim()} ${chores.top[0].toFixed(0)}` : ""), get paused() { return paused; }, setPause: (v) => { paused = v; if (!v) api.resetClock(); }, menuView, menuTick, get menuOn() { return menu.on; }, setOptions, setScale: (k) => { if (Math.abs(post.scaleK - k) > 0.02) post.scaleK = k; }, padMove, padLook, padRun, padGun,
    resetHero: refreshHero,
    _dbg: { fall, frost, crash, get falls() { return falls; }, get fx() { return fx; }, get smash() { return smash; }, sight, chores, gather, drive: driveUpdate, csm, stucco, signs, drifts, keys, setView, get fpv() { return fpv; }, cabs, probe, forest, grass, signals, glowMap, glowFrom, items2: () => ITEM_BY_ID.values(), dots, hero, get ownCar() { return ownCar; }, look, tp, post, neon, hud, knock, salon, get mapv() { return mapv; }, get hub() { return hub; }, kit, setBag, items, X, get guns() { return guns; }, get bag() { return bag; }, get shops() { return shops; }, get market() { return market; }, get ownCar() { return ownCar; }, hot: (k, v) => { X[k] = v; if (k === "shops") shops = v; else if (k === "market") market = v; }, get paused() { return paused; }, camera, openWardrobe, crowdKit, cars3d, makeHuman, pose, CAR_SPECS, TX, art, scene, applyGfx, setView, signs, life, online, crowd, extras, econ, stopped, exitCar, openBiz, openShop, openPrivate, ALLBIZ, get dlg() { return ui.dlg.hidden ? null : ui.dlgTitle.textContent; }, get inside() { return inside; }, get hero() { return hero; }, enterInterior, leaveInterior, useSpot, G, traffic, get fpv() { return fpv; }, renderer, phone, get ms() { return ms; }, mission, startMission, completeMission, addItem, useItem, openInventory, openGear, STORY, P, npcs, HOUSES, teleport, openMetro, openBigMap, markerOf, chunks, get curD() { return curD; }, openDealer, ownCarToggle, get shift() { return shift; }, startCop, startPost, startTaxi, pcars, cars, markers, enterCar, winFight: (n) => { n.state = "down"; n.t = 40; C.gang[n.gang].beaten++; event("fight"); }, setHeat: (v) => { heat = v; }, get heat() { return heat; }, C, get job() { return job; }, get action() { return action; } },
  };
}
