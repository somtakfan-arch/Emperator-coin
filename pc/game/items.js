// Предметы: что можно вынести, чем стрелять, что носить с собой. Каталог, модели и картинки для инвентаря.
// Модель собирается из простых тел в сантиметрах, картинка для слота — снимок той же модели.

// v — цена новой вещи, st — сколько влезает в один слот, cat — кому и как продаётся
import { createArms } from "./arms3d.js";

export const LOOT = {
  snack: { n: "Колбаса и сыр", v: 45, st: 10, cat: "food" }, coffee: { n: "Кофе в зёрнах", v: 80, st: 8, cat: "food" },
  caviar: { n: "Банка икры", v: 260, st: 8, cat: "food" }, cigs: { n: "Блок сигарет", v: 120, st: 6, cat: "food" },
  booze: { n: "Бутылка вискаря", v: 190, st: 6, cat: "food" }, wine: { n: "Коллекционное вино", v: 520, st: 4, cat: "food" },
  meds: { n: "Лекарства", v: 90, st: 10, cat: "care" }, vitamins: { n: "Витамины", v: 60, st: 10, cat: "care" }, perfume: { n: "Духи", v: 340, st: 6, cat: "care" }, cream: { n: "Крем люкс", v: 210, st: 8, cat: "care" },
  phone: { n: "Телефон", v: 780, st: 4, cat: "tech" }, tablet: { n: "Планшет", v: 640, st: 3, cat: "tech" }, laptop: { n: "Ноутбук", v: 1350, st: 2, cat: "tech" },
  ears: { n: "Наушники", v: 280, st: 6, cat: "tech" }, watch: { n: "Умные часы", v: 390, st: 6, cat: "tech" }, camera: { n: "Камера", v: 980, st: 2, cat: "tech" }, console: { n: "Приставка", v: 720, st: 1, cat: "tech" },
  jeans: { n: "Джинсы", v: 150, st: 4, cat: "wear" }, jacket: { n: "Куртка", v: 420, st: 2, cat: "wear" }, sneakers: { n: "Кроссы в коробке", v: 360, st: 2, cat: "wear" }, handbag: { n: "Сумка люкс", v: 1600, st: 1, cat: "wear" },
  ring: { n: "Кольцо с камнем", v: 1500, st: 8, cat: "gold" }, chain: { n: "Золотая цепь", v: 1150, st: 8, cat: "gold" }, earrings: { n: "Серьги", v: 900, st: 8, cat: "gold" }, swiss: { n: "Швейцарские часы", v: 4200, st: 4, cat: "gold" },
  ingot: { n: "Слиток золота", v: 7500, st: 2, cat: "gold" }, bonds: { n: "Пачка валюты", v: 2600, st: 6, cat: "gold" },
  book: { n: "Редкая книга", v: 310, st: 4, cat: "art" }, icon: { n: "Старая икона", v: 5200, st: 1, cat: "art" }, painting: { n: "Картина в тубусе", v: 6800, st: 1, cat: "art" },
  tools: { n: "Набор инструментов", v: 170, st: 3, cat: "auto" }, radio: { n: "Магнитола", v: 230, st: 3, cat: "auto" }, tyres: { n: "Литой диск", v: 340, st: 1, cat: "auto" },
};
export const CATS = { food: "продукты", care: "аптека и косметика", tech: "техника", wear: "шмотки", gold: "золото и валюта", art: "искусство", auto: "автохлам" };

// оружие. dmg — урон, rpm — выстрелов в минуту, spr — разброс в градусах (от бедра и в прицеле), rng — дальность,
// kick — отдача, load — перезарядка в секундах, lvl — с какого уровня продают
export const WEAPONS = {
  knife: { n: "Нож", cls: "melee", dmg: 34, rpm: 110, rng: 1.9, price: 350, lvl: 1 },
  bat: { n: "Бита", cls: "melee", dmg: 42, rpm: 75, rng: 2.3, price: 500, lvl: 1, two: true },
  crowbar: { n: "Монтировка", cls: "melee", dmg: 38, rpm: 80, rng: 2.1, price: 700, lvl: 1, pry: true, note: "вскрывает двери и витрины" },
  taser: { n: "Электрошокер", cls: "pistol", ammo: "cart", dmg: 0, stun: 14, rpm: 40, mag: 1, load: 1.6, spr: [2.5, 0.8], rng: 9, kick: 0.2, price: 1200, lvl: 1, quiet: true, note: "кладёт без крови, водителя выбивает из машины" },
  osa: { n: "Травмат «Оса»", cls: "pistol", ammo: "r18", dmg: 26, rpm: 140, mag: 4, load: 2.4, spr: [3.2, 1.3], rng: 26, kick: 1.1, price: 1800, lvl: 1 },
  pm: { n: "ПМ", cls: "pistol", ammo: "p9", dmg: 27, rpm: 330, mag: 8, load: 1.5, spr: [2.6, 0.7], rng: 55, kick: 0.9, price: 3500, lvl: 1 },
  nagan: { n: "Наган", cls: "pistol", ammo: "p9", dmg: 36, rpm: 150, mag: 7, load: 3.1, spr: [2.4, 0.5], rng: 60, kick: 1.2, price: 4200, lvl: 2 },
  tt: { n: "ТТ", cls: "pistol", ammo: "p9", dmg: 32, rpm: 340, mag: 8, load: 1.5, spr: [2.5, 0.6], rng: 65, kick: 1.1, price: 5200, lvl: 2 },
  glock: { n: "Глок 17", cls: "pistol", ammo: "p9", dmg: 29, rpm: 420, mag: 17, load: 1.4, spr: [2.3, 0.5], rng: 60, kick: 0.8, price: 9000, lvl: 3 },
  deagle: { n: "Дигл", cls: "pistol", ammo: "p9", dmg: 62, rpm: 190, mag: 7, load: 1.7, spr: [3.2, 0.7], rng: 75, kick: 2.4, price: 18000, lvl: 5 },
  sawn: { n: "Обрез", cls: "shot", ammo: "g12", dmg: 17, pel: 9, rpm: 200, mag: 2, load: 2.2, spr: [6.5, 5], rng: 22, kick: 3.2, price: 6500, lvl: 2, two: true },
  pump: { n: "Помповое МР-133", cls: "shot", ammo: "g12", dmg: 16, pel: 9, rpm: 75, mag: 6, load: 3.4, spr: [4.6, 3], rng: 34, kick: 2.8, price: 14000, lvl: 4, two: true },
  uzi: { n: "Узи", cls: "auto", ammo: "p9", dmg: 19, rpm: 640, mag: 32, load: 1.9, spr: [4, 1.7], rng: 50, kick: 0.75, price: 16000, lvl: 4, two: true, auto: true },
  aksu: { n: "АКС-74У", cls: "auto", ammo: "r5", dmg: 31, rpm: 600, mag: 30, load: 2.2, spr: [3.6, 1.1], rng: 90, kick: 1.05, price: 32000, lvl: 6, two: true, auto: true },
  ak: { n: "АК-74", cls: "auto", ammo: "r5", dmg: 35, rpm: 600, mag: 30, load: 2.3, spr: [3.2, 0.7], rng: 120, kick: 0.95, price: 48000, lvl: 8, two: true, auto: true },
  baton: { n: "Дубинка", cls: "melee", dmg: 26, rpm: 95, rng: 2.0, price: 250, lvl: 1 },
};
// патроны: пачка и цена. Лежат на поясе, слоты не занимают
export const AMMO = {
  cart: { n: "Картриджи шокера", pack: 3, price: 240 }, r18: { n: "Резиновые 18×45", pack: 12, price: 260 }, p9: { n: "Пистолетные 9 мм", pack: 30, price: 320 },
  g12: { n: "Картечь 12 калибра", pack: 12, price: 380 }, r5: { n: "Автоматные 5,45", pack: 60, price: 1100 },
};
export const AMMO_MAX = 5000; // столько патронов одного калибра держим на поясе
// снаряжение: носится на себе или тратится
export const GEAR = {
  medkit: { n: "Аптечка", v: 350, st: Infinity, use: true, desc: "возвращает здоровье полностью" },
  bandage: { n: "Бинт", v: 90, st: Infinity, use: true, desc: "плюс 40 здоровья" },
  mask: { n: "Бандана", v: 300, st: 2, desc: "с ней на лице тебя не запомнят: розыск растёт на треть меньше" },
  vest1: { n: "Лёгкий бронежилет", v: 2400, st: Infinity, use: true, armor: 50, desc: "броня 50" },
  vest2: { n: "Бронежилет с плитами", v: 7800, st: Infinity, use: true, armor: 100, desc: "броня 100" },
  jammer: { n: "Глушилка", v: 1900, st: 2, desc: "сигнализация в магазине молчит на 40 секунд дольше" },
  charge: { n: "Термитный заряд", v: 2600, st: 2, desc: "прожигает сейф без отмычки, но громко" },
};
// маски: hide — во сколько раз медленнее растёт розыск
export const MASKS = {
  bandana: { n: "Бандана", v: 300, hide: 0.66, desc: "розыск растёт на треть медленнее, но мент рядом насторожится" },
  balaclava: { n: "Балаклава", v: 900, hide: 0.55, desc: "видно только глаза, розыск растёт почти вдвое медленнее. Мент рядом насторожится" },
  nordic: { n: "Вязаная маска с оленями", v: 900, hide: 0.55, desc: "прячет как балаклава, а зимой менты на неё не смотрят" },
  coon: { n: "Голова енота", v: 4900, hide: 0.5, desc: "розыск вдвое медленнее, менты не цепляются, прохожие платят за фото" },
  bear: { n: "Голова медведя", v: 4900, hide: 0.5, desc: "розыск вдвое медленнее, менты не цепляются, прохожие платят за фото" },
  matr: { n: "Голова матрёшки", v: 5500, hide: 0.5, desc: "розыск вдвое медленнее, менты не цепляются, прохожие платят за фото" },
  snowy: { n: "Голова снеговика", v: 3900, hide: 0.5, desc: "розыск вдвое медленнее, менты не цепляются, прохожие платят за фото" },
  ded: { n: "Костюм Деда Мороза", v: 6900, hide: 0.5, desc: "шуба, валенки и мешок. Поздравляй прохожих за деньги, зимой менты не цепляются" },
};
export const BAGS = {
  pockets: { n: "Карманы", slots: 6, price: 0 },
  sling: { n: "Барыжка через плечо", slots: 9, price: 900, lvl: 1 },
  pack: { n: "Рюкзак", slots: 14, price: 3500, lvl: 2 },
  sport: { n: "Спортивная сумка", slots: 20, price: 12000, lvl: 4 },
  heist: { n: "Сумка налётчика", slots: 28, price: 40000, lvl: 7 },
  huge: { n: "Рюкзак «Экспедиция»", slots: 180, price: 350000 },
};
export const BAG_ORDER = ["pockets", "sling", "pack", "sport", "heist", "huge"];
// какая сумка на спине. Экспедиционный рюкзак есть только на компе: в общем сохранении он числится сумкой налётчика с пометкой
export const bagKind = (C) => (C.bag?.big ? "huge" : C.bag?.kind || "pockets");

// что в чужом рюкзаке лежит, а в сумку не ложится: деньги уходят в карман, патроны на пояс, отмычки к отмычкам
export const STUFF = {
  cash: { n: "Наличка", desc: "Уйдёт прямо в карман." }, picks: { n: "Отмычки", desc: "Вскрывают двери, витрины, багажники и сейфы." }, energy: { n: "Энергетик", desc: "С ним какое-то время не устаёшь." },
  ...Object.fromEntries(Object.entries(AMMO).map(([t, a]) => ["am_" + t, { n: a.n, desc: "Патроны уйдут на пояс, слоты не занимают." }])),
};
export const itemOf = (id) => LOOT[id] || GEAR[id] || WEAPONS[id] || STUFF[id] || null;
export const nameOf = (id) => itemOf(id)?.n || id;
export const valueOf = (id) => LOOT[id]?.v || GEAR[id]?.v || WEAPONS[id]?.price || 0;
export const stackOf = (id) => LOOT[id]?.st || GEAR[id]?.st || 1;
export const endless = (id) => GEAR[id]?.st === Infinity; // аптечки, бинты и броники: сколько угодно в одном слоте

export function createItems(THREE, { TX, envMap, renderer }) {
  const cm = 0.01, mats = new Map(), geos = new Map();
  const mat = (kind, c) => {
    const k = kind + c;
    let m = mats.get(k);
    if (m) return m;
    const P = {
      steel: { roughness: 0.34, metalness: 0.92, envMapIntensity: 1.1 }, blued: { roughness: 0.42, metalness: 0.75, envMapIntensity: 0.9 }, plastic: { roughness: 0.62, metalness: 0.02, envMapIntensity: 0.4 },
      gloss: { roughness: 0.14, metalness: 0.05, envMapIntensity: 0.8 }, gold: { roughness: 0.22, metalness: 1, envMapIntensity: 1.3 }, paper: { roughness: 0.92, metalness: 0, envMapIntensity: 0.1 },
      glass: { roughness: 0.06, metalness: 0.1, envMapIntensity: 1.2, transparent: true, opacity: 0.62 }, gem: { roughness: 0.03, metalness: 0.2, envMapIntensity: 2.2 }, screen: { roughness: 0.1, metalness: 0.2, emissive: c, emissiveIntensity: 0.55 },
    }[kind];
    if (kind === "wood") { m = TX.mat("walnut", { rough: 0.55, nk: 0.5, macro: 0.1, size: 0.35, base: { envMap, envMapIntensity: 0.5 } }); m.color.set(c); }
    else if (kind === "leather") { m = TX.mat("leather", { rough: 0.7, nk: 1, size: 0.25, base: { envMap, envMapIntensity: 0.6 } }); m.color.set(c); }
    else if (kind === "cloth") { m = TX.mat("fleece", { nk: 1, size: 0.3, base: { envMap, envMapIntensity: 0.15 } }); m.color.set(c); }
    else m = new THREE.MeshStandardMaterial({ color: c, envMap, ...P });
    mats.set(k, m);
    return m;
  };
  const gcache = (k, f) => { let g = geos.get(k); if (!g) { g = f(); geos.set(k, g); } return g; };
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  // сборщик: все размеры в сантиметрах, вперёд это −z, вверх y
  function Kit() {
    const g = new THREE.Group();
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x * cm, y * cm, z * cm); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
    const K = {
      g,
      box: (m, x, y, z, w, h, d, rx, ry, rz) => { const o = add(BOX, m, x, y, z, rx, ry, rz); o.scale.set(w * cm, h * cm, d * cm); return o; },
      // скруглённый брусок
      rbox: (m, x, y, z, w, h, d, r = 0.4, rx, ry, rz) => add(gcache(`rb${w},${h},${d},${r}`, () => {
        const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
        s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -b); s.lineTo(w / 2, b); s.quadraticCurveTo(w / 2, h / 2, a, h / 2); s.lineTo(-a, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, b); s.lineTo(-w / 2, -b); s.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
        const q = Math.min(r * 0.6, d * 0.2, 0.4), e = new THREE.ExtrudeGeometry(s, { depth: d - q * 2, bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelOffset: -q, bevelSegments: 2, curveSegments: 5 });
        e.translate(0, 0, -(d - q * 2) / 2); e.scale(cm, cm, cm); return e;
      }), m, x, y, z, rx, ry, rz),
      // цилиндр вдоль оси: "z" ствол, "y" стоит, "x" поперёк
      cyl: (m, x, y, z, r0, r1, l, ax = "y", seg = 18) => add(gcache(`c${r0},${r1},${l},${ax},${seg}`, () => { const c = new THREE.CylinderGeometry(r1 * cm, r0 * cm, l * cm, seg); if (ax === "z") c.rotateX(-Math.PI / 2); if (ax === "x") c.rotateZ(-Math.PI / 2); return c; }), m, x, y, z),
      sph: (m, x, y, z, r, sx = 1, sy = 1, sz = 1) => { const o = add(gcache("s" + r, () => new THREE.SphereGeometry(r * cm, 18, 12)), m, x, y, z); o.scale.set(sx, sy, sz); return o; },
      ring: (m, x, y, z, R, r, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) => add(gcache(`t${R},${r},${arc}`, () => new THREE.TorusGeometry(R * cm, r * cm, 10, 32, arc)), m, x, y, z, rx, ry, rz),
      // боковой профиль [вперёд, вверх], вытянутый в толщину w; hole — вырез (скоба, окно)
      side: (m, pts, w, x = 0, bev = 0.12, hole) => add(gcache("p" + JSON.stringify(pts) + w + bev + JSON.stringify(hole || 0), () => {
        const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
        if (hole) for (const h of hole) s.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))));
        const e = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, w - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2 });
        e.translate(0, 0, -(w - bev * 2) / 2); e.rotateY(Math.PI / 2); e.scale(cm, cm, cm); return e;
      }), m, x, 0, 0),
    };
    return K;
  }

  const arms = createArms(THREE, { TX, envMap }); // оружие: arms3d.js

  // ───────── вещи: стоят на нуле, центр посередине ─────────
  const label = (text, bg, fg, w = 128, h = 128) => gcacheTex("l" + text + bg + fg + w, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; let s = h * 0.34; g.font = `800 ${s}px system-ui, sans-serif`; while (g.measureText(text).width > w * 0.86 && s > 8) { s -= 1; g.font = `800 ${s}px system-ui, sans-serif`; }
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2); g.globalAlpha = 0.5; g.fillRect(w * 0.14, h * 0.78, w * 0.72, h * 0.04);
  });
  const texs = new Map();
  function gcacheTex(k, w, h, draw) { let t = texs.get(k); if (!t) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texs.set(k, t); } return t; }
  const print = (text, bg, fg, rough = 0.6) => { const k = "pr" + text + bg; let m = mats.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ map: label(text, bg, fg), roughness: rough, envMap, envMapIntensity: 0.3 }); mats.set(k, m); } return m; };
  const pack = (text, bg, fg, w, h, d) => () => { const K = Kit(); K.box(print(text, bg, fg), 0, h / 2, 0, w, h, d); return K; };
  const bottle = (glass, lab, text, cap, hgt = 28, r = 3.6) => () => {
    const K = Kit(), pts = [[0, 0], [r, 0], [r, hgt * 0.56], [r * 0.72, hgt * 0.68], [r * 0.36, hgt * 0.76], [r * 0.34, hgt * 0.94], [0, hgt * 0.95]].map(([a, b]) => new THREE.Vector2(a * cm, b * cm));
    const m = new THREE.Mesh(gcache("bt" + hgt + r, () => new THREE.LatheGeometry(pts, 22)), mat("glass", glass)); m.castShadow = true; K.g.add(m);
    K.cyl(print(text, lab, "#1b1b1f"), 0, hgt * 0.3, 0, r * 1.015, r * 1.015, hgt * 0.3); K.cyl(mat("gold", cap), 0, hgt * 0.95, 0, r * 0.4, r * 0.4, hgt * 0.1);
    return K;
  };
  const BOXSET = {
    snack: () => { const K = Kit(); K.cyl(mat("gloss", "#8a2f2a"), 0, 3, 0, 2.8, 2.8, 26, "x"); for (const x of [-14, 14]) K.sph(mat("gloss", "#c9b08a"), x, 3, 0, 1.4); K.box(print("СЫР", "#f2c23c", "#7a4a10"), 2, 2.5, 8, 15, 5, 7); return K; },
    coffee: pack("КОФЕ", "#3a2217", "#f0d9a8", 11, 24, 7), cigs: pack("ЯВА", "#c8d8e8", "#1b3f7a", 28, 5.2, 9), meds: pack("+ МЕД", "#ffffff", "#c8202a", 13, 8, 5), vitamins: () => { const K = Kit(); K.cyl(print("VIT C", "#f28c1c", "#fff"), 0, 5, 0, 3.4, 3.4, 10); K.cyl(mat("plastic", "#f4f4f4"), 0, 11, 0, 3, 3, 2.4); return K; },
    caviar: () => { const K = Kit(); K.cyl(print("ИКРА", "#1d3f9e", "#f0d060"), 0, 2.2, 0, 5, 5, 4.4); K.cyl(mat("gold", "#d9b45a"), 0, 4.7, 0, 5.1, 5.1, 0.8); return K; },
    booze: bottle("#b0692a", "#efe2c2", "WHISKY", "#1b1b1f"), wine: bottle("#28361f", "#f4efe2", "1996", "#7a1020", 31, 3.7),
    perfume: () => { const K = Kit(); K.rbox(mat("glass", "#e8b7a0"), 0, 4, 0, 7, 8, 3.6, 0.7); K.cyl(mat("gold", "#e0bd68"), 0, 9.6, 0, 1.5, 1.5, 3.2); K.box(print("NOIR", "#f6ede4", "#1b1b1f"), 0, 4, 1.86, 4, 2.6, 0.06); return K; },
    cream: () => { const K = Kit(); K.cyl(mat("gloss", "#f3eee8"), 0, 2.2, 0, 4, 4, 4.4); K.cyl(mat("gold", "#d9b45a"), 0, 5.2, 0, 4.05, 4.05, 1.8); return K; },
    phone: () => { const K = Kit(); K.rbox(mat("gloss", "#2a2c33"), 0, 8, 0, 7.6, 16, 0.9, 1.0, -0.16); K.rbox(mat("screen", "#2f6fd0"), 0, 8, 0.45, 7, 15.2, 0.12, 0.9, -0.16); return K; },
    tablet: () => { const K = Kit(); K.rbox(mat("steel", "#b9bcc2"), 0, 12, 0, 18, 24, 0.8, 1.2, -0.16); K.rbox(mat("screen", "#5a4fd0"), 0, 12, 0.42, 16.6, 22.6, 0.1, 0.8, -0.16); return K; },
    laptop: () => { const K = Kit(); K.rbox(mat("steel", "#a9adb4"), 0, 0.9, 4, 32, 1.4, 22, 0.5); K.box(mat("plastic", "#17181b"), 0, 1.68, 1.5, 28, 0.1, 11); K.rbox(mat("steel", "#a9adb4"), 0, 11.4, -9, 32, 21, 0.9, 0.8, -0.24); K.box(mat("screen", "#2a7fc8"), 0, 11.5, -8.45, 30, 18.6, 0.1, -0.24); return K; },
    ears: () => { const K = Kit(); K.ring(mat("gloss", "#f2f2f4"), 0, 9, 0, 8, 0.9, 0, 0, 0, Math.PI); for (const x of [-8, 8]) K.cyl(mat("leather", "#d8d9dd"), x, 7, 0, 3.8, 3.8, 3.6, "x"); return K; },
    watch: () => { const K = Kit(); K.rbox(mat("gloss", "#1b1c20"), 0, 5, 1.6, 3.8, 4.4, 1.1, 0.9); K.rbox(mat("screen", "#2fae7a"), 0, 5, 2.2, 3.2, 3.8, 0.1, 0.7); K.ring(mat("plastic", "#2b2d33"), 0, 5, -1.2, 3.1, 0.6, 0, Math.PI / 2); return K; },
    camera: () => { const K = Kit(); K.rbox(mat("leather", "#1d1e22"), 0, 5, 0, 13.6, 9, 6, 1.1); K.cyl(mat("blued", "#2b2d33"), 0, 5, 5.6, 3.6, 3.4, 6, "z"); K.cyl(mat("gem", "#23305a"), 0, 5, 8.7, 2.8, 2.8, 0.2, "z"); K.box(mat("plastic", "#17181b"), 0, 10.4, -0.4, 5, 2.4, 5); return K; },
    console: () => { const K = Kit(); K.rbox(mat("gloss", "#f3f4f6"), -3, 13, 0, 7, 26, 20, 1.4); K.box(mat("gloss", "#17181b"), -3, 13, 0.2, 4, 26.3, 20.2); K.rbox(mat("plastic", "#f3f4f6"), 9, 3, 6, 14, 4, 9, 1.4); return K; },
    jeans: () => { const K = Kit(); for (let i = 0; i < 3; i++) K.rbox(mat("cloth", ["#2f4a78", "#3a5788", "#273f68"][i]), 0, 2 + i * 3.8, 0, 26, 3.6, 22, 1.5); K.box(print("501", "#b0693a", "#2a1a10"), 7, 11.2, 10.9, 6, 3, 0.3); return K; },
    jacket: () => { const K = Kit(); K.rbox(mat("leather", "#2a211d"), 0, 5, 0, 32, 9, 26, 2.4); K.rbox(mat("leather", "#33291f"), 0, 9.6, -6, 18, 3.4, 9, 1.4); K.box(mat("steel", "#c9c9cf"), 0, 9.7, 5, 0.6, 0.3, 15); return K; },
    sneakers: () => { const K = Kit(); K.box(print("RUN", "#f0502a", "#ffffff"), 0, 6, 0, 33, 12, 20); K.box(mat("paper", "#d94420"), 0, 12.4, 0, 33.8, 2.4, 20.8); return K; },
    handbag: () => { const K = Kit(); K.rbox(mat("leather", "#a8322f"), 0, 9.5, 0, 27, 19, 11, 2.2); K.ring(mat("leather", "#8a2624"), 0, 19, 0, 7, 0.8, 0, 0, 0, Math.PI); K.rbox(mat("gold", "#e0bd68"), 0, 12.5, 5.7, 3.6, 2.6, 0.6, 0.5); return K; },
    ring: () => { const K = Kit(); K.rbox(mat("cloth", "#1c2b52"), 0, 2, 0, 6.4, 4, 6.4, 0.7); K.ring(mat("gold", "#e8c25a"), 0, 5.4, 0, 1.7, 0.26); const g = K.sph(mat("gem", "#dff3ff"), 0, 7.6, 0, 0.95); g.geometry = gcache("gem", () => new THREE.OctahedronGeometry(1.05 * cm, 1)); return K; },
    chain: () => { const K = Kit(); K.rbox(mat("cloth", "#1b1b1f"), 0, 1.2, 0, 15, 2.4, 13, 0.7); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; K.ring(mat("gold", "#e8c25a"), Math.sin(a) * 5, 2.9, Math.cos(a) * 4.2, 0.72, 0.2, i % 2 ? Math.PI / 2 : 0.4, a, 0); } return K; },
    earrings: () => { const K = Kit(); K.rbox(mat("cloth", "#5a1d2c"), 0, 2, 0, 8, 4, 6.4, 0.7); for (const x of [-1.7, 1.7]) { K.ring(mat("gold", "#e8c25a"), x, 5.4, 0, 1.0, 0.18); const g = K.sph(mat("gem", "#c8203a"), x, 4.6, 0.5, 0.6); g.geometry = gcache("gem2", () => new THREE.OctahedronGeometry(0.7 * cm, 1)); } return K; },
    swiss: () => { const K = Kit(); K.cyl(mat("gold", "#d9b45a"), 0, 6, 1.6, 2.6, 2.6, 1.2, "z", 28); K.cyl(mat("gloss", "#f4f1e8"), 0, 6, 2.25, 2.1, 2.1, 0.1, "z", 28); K.box(mat("plastic", "#17181b"), 0, 6.6, 2.35, 0.16, 1.4, 0.06); K.box(mat("plastic", "#17181b"), 0.6, 6, 2.35, 1.2, 0.16, 0.06); K.ring(mat("steel", "#c9ccd2"), 0, 6, -1.2, 3.1, 0.8, 0, Math.PI / 2); return K; },
    ingot: () => { const K = Kit(), m = new THREE.Mesh(gcache("ingot", () => { const g = new THREE.CylinderGeometry(4.6 * cm, 6.2 * cm, 4.2 * cm, 4, 1); g.rotateY(Math.PI / 4); g.scale(1.6, 1, 0.75); return g; }), mat("gold", "#f0c23c")); m.position.y = 2.1 * cm; m.castShadow = true; K.g.add(m); K.box(mat("gold", "#d9a82a"), 0, 4.25, 0, 5.4, 0.12, 2.2); return K; },
    bonds: () => { const K = Kit(); for (let i = 0; i < 3; i++) { K.box(print("100", "#9fc39a", "#24452a"), 0, 1.2 + i * 2.5, (i % 2) * 0.6, 15.6, 2.3, 6.8, 0, i * 0.08); K.box(mat("paper", "#e8dcb8"), 0, 1.2 + i * 2.5, (i % 2) * 0.6, 3, 2.42, 6.9, 0, i * 0.08); } return K; },
    book: () => { const K = Kit(); K.box(mat("paper", "#eee2c4"), 0, 2.5, 0, 14.6, 3.8, 20.4); for (const y of [0.4, 4.6]) K.box(mat("leather", "#5a2a1c"), 0, y, 0, 15.6, 0.6, 21.4); K.box(mat("leather", "#5a2a1c"), -7.6, 2.5, 0, 0.6, 4.8, 21.4); K.box(mat("gold", "#d9b45a"), 0, 5, 0, 9, 0.1, 12); return K; },
    icon: () => { const K = Kit(); K.rbox(mat("wood", "#6a4326"), 0, 15, 0, 23, 30, 2.4, 0.4, -0.12); K.box(mat("gold", "#d9b45a"), 0, 15, 1.25, 19, 26, 0.3, -0.12); K.box(mat("cloth", "#7a2a22"), 0, 11, 1.5, 10, 14, 0.2, -0.12); K.sph(mat("plastic", "#c99a6a"), 0, 21, 0.9, 2.7, 1, 1.15, 0.3); K.ring(mat("gold", "#f0d070"), 0, 21, 1.0, 4, 0.35, -0.12); return K; },
    painting: () => { const K = Kit(); K.cyl(mat("leather", "#3a2a20"), 0, 5, 0, 4.6, 4.6, 62, "x"); for (const x of [-31, 31]) K.cyl(mat("steel", "#b9a468"), x, 5, 0, 4.9, 4.9, 3, "x"); return K; },
    tools: () => { const K = Kit(); K.rbox(mat("plastic", "#c8342a"), 0, 8, 0, 36, 15, 17, 1.4); K.box(mat("plastic", "#17181b"), 0, 12, 0, 36.4, 1, 17.4); K.ring(mat("plastic", "#17181b"), 0, 15, 0, 6, 1, 0, 0, 0, Math.PI); for (const x of [-10, 10]) K.box(mat("steel", "#c9ccd2"), x, 11, 8.8, 3, 4, 0.8); return K; },
    radio: () => { const K = Kit(); K.rbox(mat("plastic", "#1b1c20"), 0, 4, -4, 18, 7, 15, 0.5); K.box(mat("screen", "#28c0a0"), 1, 5, 3.6, 9, 2.4, 0.2); K.cyl(mat("steel", "#8a8d93"), -6.4, 4, 4, 1.6, 1.6, 1.6, "z"); return K; },
    tyres: () => { const K = Kit(); K.ring(mat("plastic", "#17181b"), 0, 30, 0, 24, 6.5); K.ring(mat("steel", "#c9ccd2"), 0, 30, 3, 17.5, 1.4); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; K.box(mat("steel", "#b9bcc2"), Math.sin(a) * 9, 30 + Math.cos(a) * 9, 3, 3.4, 17, 2, 0, 0, -a); } K.cyl(mat("steel", "#8a8d93"), 0, 30, 4, 3, 3, 2, "z"); return K; },
    medkit: () => { const K = Kit(); K.rbox(mat("cloth", "#c8202a"), 0, 8, 0, 24, 15, 10, 2); K.box(mat("paper", "#ffffff"), 0, 8, 5.1, 9, 2.8, 0.2); K.box(mat("paper", "#ffffff"), 0, 8, 5.1, 2.8, 9, 0.2); return K; },
    bandage: () => { const K = Kit(); K.cyl(mat("cloth", "#f0ece2"), 0, 3.6, 0, 3.6, 3.6, 8, "x"); K.cyl(mat("paper", "#c8202a"), 0, 3.6, 0, 3.7, 3.7, 1.2, "x"); return K; },
    mask: () => { const K = Kit(), m = mat("cloth", "#1d2027"), w = mat("cloth", "#e9e6dd"); K.side(m, [[-11, 14], [11, 14], [0, 1]], 0.9, 0, 0.3); K.side(m, [[-10.4, 13.2], [10.4, 13.2], [0.6, 2.6]], 0.7, 0.9, 0.2); for (const s of [-0.62, 1.36]) { K.box(w, s, 13, 0, 0.12, 0.5, 19); for (let r = 0; r < 4; r++) for (let k = -r; k <= r; k++) K.sph(w, s, 4.6 + r * 2.2, k * 2.6, 0.62, 0.3, 1.25, 0.8); } return K; },
    vest1: () => vest("#2b2f38"), vest2: () => vest("#3a4030", true),
    jammer: () => { const K = Kit(); K.rbox(mat("plastic", "#1b1c20"), 0, 7, 0, 9, 13, 3.6, 0.8); for (let i = 0; i < 4; i++) K.cyl(mat("plastic", "#0d0e10"), -3.2 + i * 2.1, 18, 0, 0.6, 0.4, 9); K.sph(mat("screen", "#ff3a2a"), 2.6, 10.6, 1.9, 0.6); return K; },
    charge: () => { const K = Kit(); K.rbox(mat("paper", "#c9a46a"), 0, 4, 0, 16, 8, 10, 0.8); for (const x of [-4, 4]) K.box(mat("plastic", "#17181b"), x, 4, 0, 1.6, 8.3, 10.3); K.rbox(mat("plastic", "#1b1c20"), 0, 9, 0, 7, 3, 5, 0.6); K.sph(mat("screen", "#ff3a2a"), 2, 10.4, 1, 0.6); return K; },
    ammo: () => { const K = Kit(); K.box(print("9 мм", "#b99a5a", "#2a2016"), 0, 3.6, 0, 13, 7, 8); for (let i = 0; i < 3; i++) K.cyl(mat("gold", "#d9a84a"), -3 + i * 3, 2, 7, 0.9, 0.9, 4); return K; },
    cash: () => BOXSET.bonds(),
    // детали тюнинга
    t_engine: () => { const K = Kit(), al = mat("steel", "#b4b8be"), dk = mat("plastic", "#17181b"), bl = mat("blued", "#474b53"), rd = mat("gloss", "#c8202a");
      K.rbox(bl, 0, 6, 0, 38, 11, 36, 2); K.rbox(al, 0, 21, 0, 44, 22, 38, 2); for (const s of [-1, 1]) { K.rbox(al, s * 13, 36, 0, 17, 11, 38, 1.6, 0, 0, -s * 0.42); K.rbox(rd, s * 17, 43, 0, 15, 6, 37, 2, 0, 0, -s * 0.42); for (let i = 0; i < 4; i++) { K.cyl(dk, s * 19, 47, -13.5 + i * 9, 1.8, 1.8, 3.4); K.cyl(al, s * 26, 25, -13.5 + i * 9, 2.6, 2.2, 13); } }
      K.rbox(dk, 0, 45, -2, 13, 9, 32, 2.6); for (let i = 0; i < 4; i++) K.cyl(al, 0, 47.6, -13.5 + i * 8, 6.6, 6.6, 3.2, "x"); K.cyl(al, 0, 13, 20.5, 9, 9, 3.4, "z", 30); K.cyl(dk, 0, 13, 22.4, 3, 3, 1, "z"); K.cyl(al, -14, 31, 20.5, 5.4, 5.4, 3, "z", 24); K.cyl(al, 14, 31, 20.5, 5.4, 5.4, 3, "z", 24); K.ring(dk, 0, 13, 20.6, 9.3, 0.8); K.box(dk, -8.6, 22.6, 20.6, 1.2, 25, 2.2, 0, 0, 0.5); K.box(dk, 8.6, 22.6, 20.6, 1.2, 25, 2.2, 0, 0, -0.5); K.box(dk, 0, 36.2, 20.6, 28, 1.2, 2.2); return K; },
    t_turbo: () => { const K = Kit(), al = mat("steel", "#c4c8ce"), ir = mat("blued", "#7a5a48"), dk = mat("plastic", "#101114"), go = mat("gold", "#d9b45a");
      K.ring(al, 0, 20, 4, 11, 6.4); K.cyl(al, 0, 20, 4, 11, 11, 8, "z", 30); K.cyl(al, 0, 20, 12, 8.6, 9.6, 7, "z", 30); K.cyl(dk, 0, 20, 15.4, 7.6, 7.6, 0.5, "z", 30); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; K.box(al, Math.sin(a) * 4, 20 + Math.cos(a) * 4, 15.9, 0.6, 6.6, 1.2, 0, 0.5, -a + 0.35); } K.sph(go, 0, 20, 16.2, 1.7); K.cyl(al, 15.4, 31, 4, 5.2, 5.8, 20); K.ring(go, 15.4, 40, 4, 5.4, 0.7, Math.PI / 2);
      K.cyl(mat("blued", "#3c3f46"), 0, 20, -6, 6.4, 6.4, 12, "z"); K.ring(ir, 0, 20, -15, 10, 6.6); K.cyl(ir, 0, 20, -15, 10, 10, 9, "z", 28); K.cyl(ir, 0, 20, -24, 8.4, 7.4, 8, "z", 28); K.cyl(ir, -14, 9, -15, 5.4, 6.2, 18); K.rbox(ir, -14, 0.4, -15, 17, 2, 15, 0.6); K.cyl(go, 0, 27, -6, 1.5, 1.5, 6); return K; },
    t_tyres: () => BOXSET.tyres(),
    t_brakes: () => { const K = Kit(), st = mat("steel", "#aeb2b8"), dk = mat("plastic", "#101114"), rd = mat("gloss", "#d8261e"); K.cyl(st, 0, 20, 1.5, 19, 19, 1.2, "z", 48); K.cyl(dk, 0, 20, 0, 17.5, 17.5, 1.9, "z", 40); K.cyl(st, 0, 20, -1.5, 19, 19, 1.2, "z", 48); for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, r = 11.6 + (i % 3) * 2.5; K.cyl(dk, Math.sin(a) * r, 20 + Math.cos(a) * r, 2.15, 0.55, 0.55, 0.2, "z", 8); } K.cyl(mat("blued", "#4a4d54"), 0, 20, 3.4, 8.6, 9.2, 4, "z", 30); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; K.cyl(st, Math.sin(a) * 5.6, 20 + Math.cos(a) * 5.6, 5.8, 0.8, 0.8, 1.6, "z", 8); }
      K.rbox(rd, -14.6, 27, 0.6, 9.5, 23, 11, 2.2, 0, 0, 0.5); K.box(mat("paper", "#f4f1e8"), -15.2, 27.4, 6.2, 2, 13, 0.2, 0, 0, 0.5); return K; },
    t_weight: () => { const K = Kit(), cb = mat("gloss", "#1a1b20"), dk = mat("plastic", "#0c0d0f"), li = mat("gloss", "#2a2c33"); K.rbox(cb, 0, 24, 0, 62, 46, 2.6, 2.4, -0.22); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) K.box(dk, s * 16, 16 + i * 4.4, 3.4 - (i * 4.4 + 16 - 24) * 0.22, 15, 2, 1.4, -0.5); K.box(li, s * 27.5, 24, 1.6, 1.4, 42, 1, -0.22); } K.rbox(li, 0, 32, 0.6, 20, 12, 3.4, 1.6, -0.22); K.box(dk, 0, 28.6, 3.2, 16, 3.4, 1.4, -0.22); for (let i = 0; i < 7; i++) K.box(li, -24 + i * 8, 24, 1.42, 0.5, 45, 0.3, -0.22, 0, 0.5); return K; },
    t_susp: () => { const K = Kit(), st = mat("steel", "#d2d5da"), dk = mat("plastic", "#141519"), rd = mat("gloss", "#d8261e"), go = mat("gold", "#d9b45a"), bl = mat("blued", "#3c3f46");
      for (const [x, z] of [[-11, 3], [11, -3]]) { K.cyl(bl, x, 11, z, 4.6, 4.6, 20, "y", 28); K.cyl(st, x, 33, z, 1.9, 1.9, 26, "y", 18); K.cyl(dk, x, 47.5, z, 7.6, 8.4, 2.4, "y", 30); K.cyl(st, x, 49.6, z, 4.2, 5, 2.4, "y", 24); for (const a of [0.4, 2.5, 4.6]) K.cyl(st, x + Math.cos(a) * 6, 50.4, z + Math.sin(a) * 6, 0.8, 0.8, 4.4); K.cyl(go, x, 52.4, z, 1.5, 1.5, 3.4, "y", 6);
        for (const y of [12.6, 15.2]) K.cyl(go, x, y, z, 6.4, 6.4, 1.7, "y", 12); for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2 * 7.5, y = 17.2 + (i / 71) * 28, w = i < 5 ? 0.6 : 1; K.sph(rd, x + Math.cos(a) * 6.6, y, z + Math.sin(a) * 6.6, 1.35 * w, 1.55, 0.9, 1.55); }
        K.cyl(dk, x, -1.4, z, 2.6, 2.6, 5, "x", 20); K.cyl(st, x, -1.4, z, 1.3, 1.3, 6.4, "x", 14); K.cyl(go, x, 4.4, z, 5, 5, 1.2, "y", 24); } return K; },
    t_aero: () => { const K = Kit(), cb = mat("gloss", "#15161a"), li = mat("gloss", "#2b2d34"), rd = mat("gloss", "#d8261e"), al = mat("steel", "#c4c8ce");
      K.rbox(cb, 0, 36, 0, 66, 2.2, 14, 1, 0.20); K.rbox(li, 0, 41.6, 6.6, 66, 1.6, 7, 0.7, 0.55); K.box(rd, 0, 37.3, 6.4, 64, 0.5, 1.6, 0.20); for (const s of [-1, 1]) { K.rbox(rd, s * 33.4, 36, 1.6, 1.3, 17, 20, 0.5); K.box(li, s * 34.2, 36, 1.6, 0.5, 1, 15); K.rbox(al, s * 13, 23.5, 1.2, 1.6, 25, 5, 0.5, -0.10); K.rbox(cb, s * 13, 11.4, 0, 5, 1.4, 11, 0.5); }
      K.rbox(li, 0, 8.4, -2, 60, 4, 16, 1.4, 0.06); K.rbox(cb, 0, 2.4, 4, 58, 1.8, 20, 0.6, -0.34); for (let i = -3; i <= 3; i++) K.rbox(cb, i * 8.6, 1.6, 7, 0.9, 8.4, 17, 0.3, -0.2); K.box(rd, 0, 6.2, 6.6, 58, 0.7, 0.7); return K; },
    t_nitro: () => { const K = Kit(), bl = mat("gloss", "#1c62d8"), st = mat("steel", "#c9ccd2"), go = mat("gold", "#d9b45a"); K.cyl(bl, 0, 23, 0, 8.4, 8.4, 34, "y", 30); K.sph(bl, 0, 40, 0, 8.4, 1, 0.75, 1); K.sph(bl, 0, 6, 0, 8.4, 1, 0.5, 1); K.cyl(print("ЗАКИСЬ", "#1c62d8", "#ffffff"), 0, 24, 0, 8.5, 8.5, 15, "y", 30); K.cyl(go, 0, 47.5, 0, 2.6, 2.6, 5); K.cyl(go, 3.4, 48.6, 0, 1.2, 1.2, 6, "x"); K.cyl(st, 0, 51.5, 0, 3.4, 3.4, 1.4); K.cyl(st, -3, 48.4, 0, 2.6, 2.6, 1.6, "x"); for (const y of [11, 36.5]) K.ring(st, 0, y, 0, 8.7, 0.7, Math.PI / 2); return K; },
    picks: () => { const K = Kit(); K.rbox(mat("leather", "#3a2a20"), 0, 0.6, 0, 20, 1.2, 13, 0.5); for (let i = 0; i < 5; i++) { const x = -7 + i * 3.5; K.box(mat("steel", "#c9ccd2"), x, 1.5, -0.5, 0.7, 0.4, 13 - i); K.box(mat("steel", "#c9ccd2"), x + 0.5, 1.5, -6.6 + i * 0.5, 1.6, 0.4, 0.7); K.box(mat("plastic", i % 2 ? "#c8342a" : "#17181b"), x, 1.6, 5.2, 1.1, 0.9, 4); } return K; },
    am_cart: () => { const K = Kit(); for (const x of [-4.6, 0, 4.6]) { K.rbox(mat("plastic", "#17181b"), x, 3, 0, 4, 6, 5, 0.6); K.box(mat("plastic", "#f2c21c"), x, 4.8, 0.1, 4.1, 1.4, 5.1); } return K; },
    am_r18: () => { const K = Kit(); K.box(print("18×45", "#2f6b3a", "#ffffff"), 0, 4, 0, 13, 8, 8); for (let i = 0; i < 3; i++) K.cyl(mat("plastic", "#2f2f33"), -4 + i * 4, 1.8, 7, 1.7, 1.7, 3.6); return K; },
    am_p9: () => BOXSET.ammo(),
    am_g12: () => { const K = Kit(); K.box(print("12", "#b3372c", "#ffe9b0"), 0, 4.5, 0, 13, 9, 8); for (let i = 0; i < 3; i++) { K.cyl(mat("plastic", "#c8342a"), -4 + i * 4, 3.6, 7, 1.5, 1.5, 5); K.cyl(mat("gold", "#d9a84a"), -4 + i * 4, 0.8, 7, 1.6, 1.6, 1.4); } return K; },
    am_r5: () => { const K = Kit(); K.box(print("5,45", "#5d6146", "#e8e2c8"), 0, 4.5, 0, 16, 9, 9); for (let i = 0; i < 4; i++) { K.cyl(mat("steel", "#6d7a4e"), -6 + i * 4, 2, 7.4, 0.75, 0.75, 4); K.cyl(mat("gold", "#c98a4a"), -6 + i * 4, 4.9, 7.4, 0.3, 0.62, 1.9); } return K; },
    smoke: () => { const K = Kit(); K.cyl(mat("steel", "#5d6a4e"), 0, 6.5, 0, 3.2, 3.2, 12); K.cyl(mat("plastic", "#d8d8d8"), 0, 7.4, 0, 3.26, 3.26, 1.6); K.cyl(mat("steel", "#8a8d92"), 0, 13.4, 0, 1.4, 1.8, 2.4); K.box(mat("steel", "#c9ccd2"), 1.9, 11, 0, 0.6, 6, 1.6); return K; },
    energy: () => { const K = Kit(); K.cyl(print("ТОК", "#1b2a5a", "#c6ff2e"), 0, 7, 0, 2.9, 2.9, 13); K.cyl(mat("steel", "#c9ccd2"), 0, 13.8, 0, 2.5, 2.8, 0.7); return K; },
    turbo: () => { const K = Kit(), lb = print("ТУРБИНА", "#0c0c0f", "#f2b632"); lb.map.wrapS = THREE.RepeatWrapping; lb.map.repeat.set(2, 1); K.cyl(lb, 0, 9, 0, 3.4, 3.4, 17, "y", 30); K.cyl(mat("steel", "#d9a63a"), 0, 17.9, 0, 2.9, 3.3, 0.8); K.cyl(mat("steel", "#d9a63a"), 0, 0.3, 0, 3.2, 3.0, 0.7); K.cyl(mat("steel", "#8a6a1e"), 0.6, 18.45, 0, 0.9, 0.9, 0.25); return K; },
    cap: () => { const K = Kit(); K.sph(mat("cloth", "#22242a"), 0, 2, 0, 9, 0.8, 1.05, 1); K.rbox(mat("cloth", "#22242a"), 0, 2.4, 10, 13, 1, 9, 0.5); K.rbox(mat("gloss", "#101114"), 0, 9.6, 2, 12, 3, 3, 1); return K; },
    envelope: () => { const K = Kit(); K.box(mat("paper", "#e6d5b0"), 0, 0.8, 0, 22, 1.4, 13); K.box(mat("paper", "#d6c298"), 0, 1.6, -2, 21, 0.2, 6); K.cyl(mat("gloss", "#a8262a"), 0, 1.8, 1, 1.6, 1.6, 0.4); return K; },
    disk: () => { const K = Kit(); K.rbox(mat("steel", "#a9adb4"), 0, 1.3, 0, 10, 2.4, 14.6, 0.5); K.box(mat("paper", "#f2f2f2"), 0, 2.55, 1, 8, 0.1, 8); return K; },
    bagIcon: () => { const K = Kit(); K.rbox(mat("cloth", "#22242a"), 0, 13, 0, 48, 25, 24, 6); K.ring(mat("cloth", "#15161a"), 0, 22, 0, 12, 1.4, 0, 0, 0, Math.PI); K.box(mat("steel", "#8a8d93"), 0, 25.4, 0, 34, 0.5, 0.9); return K; },
  };
  function vest(c, plates) {
    const K = Kit(), m = mat("cloth", c);
    K.rbox(m, 0, 20, 3, 34, 38, 7, 3); K.rbox(m, 0, 20, -6, 34, 38, 6, 3); for (const x of [-11, 11]) K.box(m, x, 41, -1, 7, 3, 14);
    if (plates) for (const x of [-9, 0, 9]) K.rbox(mat("cloth", "#2c3124"), x, 11, 8, 7.6, 12, 4, 1); K.box(print(plates ? "БР4" : "БР2", c, "#c9c9cf"), 0, 28, 6.7, 12, 5, 0.2);
    return K;
  }

  const protos = new Map();
  // модель оружия с точками и подвижными частями. Каждый вызов — свой экземпляр, геометрия общая
  function weapon(id) {
    let p = protos.get("w" + id);
    if (!p) { p = arms.make(id); protos.set("w" + id, p); }
    const g = p.g.clone(), parts = {}; for (const o of g.children) if (o.name) parts[o.name] = o;
    return { ...p, g, parts, muzzle: p.muzzle.map((v) => v * cm), fore: p.fore?.map((v) => v * cm), sight: (p.sight || p.muzzle[1] + 2) * cm, two: !!p.two };
  }
  let bagOf = null; // модели сумок приходят от людей: city.js
  function model(id) {
    if (WEAPONS[id]) return weapon(id).g;
    if (BAGS[id] && bagOf) return bagOf(id);
    let p = protos.get(id);
    if (!p) { p = (BOXSET[id] || BOXSET.snack)().g; protos.set(id, p); }
    return p.clone();
  }
  // вещь одной сеткой на материал — для витрин и полок, где их сотни
  function parts(id) {
    const g = model(id), out = new Map();
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh) return;
      const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      for (const n of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(n)) q.deleteAttribute(n);
      if (!out.has(o.material)) out.set(o.material, []);
      out.get(o.material).push(q);
    });
    return [...out].map(([m, list]) => {
      const n = list.reduce((a, q) => a + q.attributes.position.count, 0), geo = new THREE.BufferGeometry();
      for (const [name, k] of [["position", 3], ["normal", 3], ["uv", 2]]) { const arr = new Float32Array(n * k); let at = 0; for (const q of list) { arr.set(q.attributes[name].array, at); at += q.attributes[name].array.length; } geo.setAttribute(name, new THREE.BufferAttribute(arr, k)); }
      return { m, geo };
    });
  }

  // ───────── картинки для слотов ─────────
  const icons = new Map();
  const ics = {};
  function stage(S) {
    let ic = ics[S]; if (!ic) {
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.01, 10);
      scene.environment = envMap; scene.add(new THREE.HemisphereLight("#ffffff", "#5a564e", 1.7));
      const d = new THREE.DirectionalLight("#fff4e0", 2.6); d.position.set(-1.2, 2.2, 1.8); scene.add(d);
      const e = new THREE.DirectionalLight("#a8c4ff", 1.1); e.position.set(2, 0.6, -1.4); scene.add(e);
      const cv = document.createElement("canvas"); cv.width = cv.height = S;
      ic = ics[S] = { scene, cam, rt: new THREE.WebGLRenderTarget(S * 2, S * 2, { samples: 4 }), cv, buf: new Uint8Array(S * S * 16) };
      ic.rt.texture.colorSpace = THREE.SRGBColorSpace;
    }
    return ic;
  }
  // краски всех стволов и вещей собираем заранее, для города и для картинок в слотах: иначе первый взятый в руки автомат подвешивал игру
  function* warm(city) {
    const g = new THREE.Group(), seen = new Set();
    for (const id of [...Object.keys(WEAPONS), ...Object.keys(BOXSET)]) { model(id).traverse((o) => { if (!o.isMesh) return; const k = o.material.uuid + Object.keys(o.geometry.attributes).sort(); if (seen.has(k)) return; seen.add(k); g.add(new THREE.Mesh(o.geometry, o.material)); }); yield "вещь"; }
    const ic = stage(128), old = renderer.getRenderTarget(), sh = renderer.shadowMap.enabled; ic.scene.add(g); renderer.shadowMap.enabled = false; renderer.setRenderTarget(ic.rt); renderer.compile(ic.scene, ic.cam); renderer.setRenderTarget(old); renderer.shadowMap.enabled = sh; ic.scene.remove(g); yield "картинки";
    g.visible = false; g.userData.still = true; city.add(g);
  }
  function icon(id, S = 128) {
    const key = S === 128 ? id : id + S, u0 = icons.get(key); if (u0) return u0; let u; const ic = stage(S);
    const g = model(id), wrap = new THREE.Group();
    wrap.add(g);
    wrap.rotation.set(0, WEAPONS[id] ? Math.PI / 2 : BAGS[id] ? 0.45 : -0.6, 0);
    ic.scene.add(wrap); wrap.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(wrap), c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() / 2;
    const dir = WEAPONS[id] ? new THREE.Vector3(0.12, 0.2, 1) : new THREE.Vector3(0.1, 0.55, 1);
    ic.cam.position.copy(c).addScaledVector(dir.normalize(), (r / Math.sin((13 * Math.PI) / 180)) * (WEAPONS[id] ? 0.98 : 0.9)); ic.cam.lookAt(c); ic.cam.updateMatrixWorld();
    const old = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(ic.rt); renderer.setClearAlpha(0); renderer.clear(); TX.flat(() => renderer.render(ic.scene, ic.cam));
    const N = S * 2, px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(ic.rt, 0, 0, N, N, px);
    renderer.setRenderTarget(old); renderer.setClearAlpha(ca); renderer.shadowMap.enabled = sh;
    ic.scene.remove(wrap);
    const x = ic.cv.getContext("2d"), im = x.createImageData(S, S);
    // цель без тональной кривой и гаммы: переводим сами
    const G1 = (v) => { const l = Math.min(1, v); return l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; };
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { let a = 0, R = 0, Gn = 0, B = 0; for (let q = 0; q < 4; q++) { const i = ((N - 1 - (yy * 2 + (q >> 1))) * N + xx * 2 + (q & 1)) * 4, al = px[i + 3]; a += al; R += px[i]; Gn += px[i + 1]; B += px[i + 2]; } const o = (yy * S + xx) * 4, al = a / 4; im.data[o] = 255 * G1(R / 4 / 255 / Math.max(al / 255, 0.01)); im.data[o + 1] = 255 * G1(Gn / 4 / 255 / Math.max(al / 255, 0.01)); im.data[o + 2] = 255 * G1(B / 4 / 255 / Math.max(al / 255, 0.01)); im.data[o + 3] = al; }
    x.putImageData(im, 0, 0);
    u = ic.cv.toDataURL("image/png");
    if (TX.ready) icons.set(key, u);
    return u;
  }
  return { weapon, model, parts, icon, warm, mat, Kit, label, print, cm, set bagOf(f) { bagOf = f; } };
}
