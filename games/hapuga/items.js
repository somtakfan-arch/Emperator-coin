// Предметы: что можно вынести, чем стрелять, что носить с собой. Каталог, модели и картинки для инвентаря.
// Модель собирается из простых тел в сантиметрах, картинка для слота — снимок той же модели.

// v — цена новой вещи, st — сколько влезает в один слот, cat — кому и как продаётся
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
  taser: { n: "Электрошокер", cls: "pistol", ammo: "cart", dmg: 0, stun: 14, rpm: 40, mag: 1, load: 1.6, spr: [2.5, 0.8], rng: 9, kick: 0.2, price: 1200, lvl: 1, quiet: true, note: "кладёт без крови" },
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
// снаряжение: носится на себе или тратится
export const GEAR = {
  medkit: { n: "Аптечка", v: 350, st: 3, use: true, desc: "возвращает здоровье полностью" },
  bandage: { n: "Бинт", v: 90, st: 6, use: true, desc: "плюс 40 здоровья" },
  mask: { n: "Бандана", v: 300, st: 2, desc: "с ней на лице тебя не запомнят: розыск растёт на треть меньше" },
  vest1: { n: "Лёгкий бронежилет", v: 2400, st: 1, use: true, armor: 50, desc: "броня 50" },
  vest2: { n: "Бронежилет с плитами", v: 7800, st: 1, use: true, armor: 100, desc: "броня 100" },
  jammer: { n: "Глушилка", v: 1900, st: 2, desc: "сигнализация в магазине молчит на 40 секунд дольше" },
  charge: { n: "Термитный заряд", v: 2600, st: 2, desc: "прожигает сейф без отмычки, но громко" },
};
export const BAGS = {
  pockets: { n: "Карманы", slots: 6, price: 0 },
  sling: { n: "Барыжка через плечо", slots: 9, price: 900, lvl: 1 },
  pack: { n: "Рюкзак", slots: 14, price: 3500, lvl: 2 },
  sport: { n: "Спортивная сумка", slots: 20, price: 12000, lvl: 4 },
  heist: { n: "Сумка налётчика", slots: 28, price: 40000, lvl: 7 },
};
export const BAG_ORDER = ["pockets", "sling", "pack", "sport", "heist"];

export const itemOf = (id) => LOOT[id] || GEAR[id] || WEAPONS[id] || null;
export const nameOf = (id) => itemOf(id)?.n || id;
export const valueOf = (id) => LOOT[id]?.v || GEAR[id]?.v || WEAPONS[id]?.price || 0;
export const stackOf = (id) => LOOT[id]?.st || GEAR[id]?.st || 1;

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

  // ───────── оружие: начало координат в хвате правой руки ─────────
  const STEEL = "#4a4d52", BLACK = "#1b1c1f", BLUED = "#2a2c31";
  function pistol(o) {
    const K = Kit(), s = mat(o.sm || "blued", o.slide || BLUED), f = mat(o.fm || "blued", o.frame || BLUED), gr = mat(o.gm || "plastic", o.grip || BLACK);
    const L = o.L, b = o.back || 3.4, y0 = 4.2, h = o.sh || 2.7, w = o.w || 2.4;
    // затвор с косыми насечками и окном выброса
    K.side(s, [[-b, y0], [L - b, y0], [L - b, y0 + h - (o.nose || 0.2)], [L - b - 0.5, y0 + h], [-b + 0.3, y0 + h], [-b, y0 + h - 0.6]], w, 0, 0.22);
    for (let i = 0; i < 6; i++) K.box(mat("plastic", "#0d0e10"), 0, y0 + h * 0.5, b - 0.7 - i * 0.42, w + 0.06, h * 0.72, 0.14);
    K.box(mat("steel", "#9a9da3"), w * 0.32, y0 + h * 0.72, -(L - b) * 0.42, w * 0.42, h * 0.5, 2.3);
    // рамка и рукоятка
    const fr = L - b - (o.open || 0.8);
    K.side(f, [[-b + 0.2, y0], [fr, y0], [fr, y0 - 1.5], [3.4, y0 - 1.9], [1.4, y0 - 2.4], [-2.6, y0 - 1.6], [-b - 0.3, y0 - 0.8]], w * 0.92, 0, 0.16);
    const t = o.tilt || 0.3;
    K.side(f, [[-2.9, 3.2], [1.5, 2.6], [1.1 - t * 2, -1.5], [0.7 - t * 7, -7.2], [-3.5 - t * 7, -7.0], [-3.6 - t * 2, -1]], w * 0.84, 0, 0.3);
    K.side(gr, [[-2.7, 2.4], [1.0, 2.0], [0.7 - t * 2, -1.6], [0.35 - t * 7, -6.7], [-3.1 - t * 7, -6.5], [-3.3 - t * 2, -1]], w * 1.12, 0, 0.4);
    // спусковая скоба и крючок
    K.side(f, [[0.9, 2.5], [5.4, 2.6], [5.9, 1.2], [5.0, -0.3], [2.4, -0.6], [0.8, 0.4]], 0.9, 0, 0.12, [[[1.5, 2.1], [4.9, 2.1], [5.2, 1.1], [4.6, 0.3], [2.5, 0.05], [1.4, 0.8]]]);
    K.side(f, [[2.2, 2.4], [3.0, 2.4], [3.3, 1.2], [2.9, 0.5], [2.6, 1.3]], 0.6, 0, 0.1);
    // ствол, мушка, целик, курок, магазин
    K.cyl(mat("steel", STEEL), 0, y0 + h * 0.58, -(L - b) - 0.1, 0.62, 0.62, 0.9, "z");
    K.cyl(mat("plastic", "#050506"), 0, y0 + h * 0.58, -(L - b) - 0.56, 0.42, 0.42, 0.06, "z");
    K.box(s, 0, y0 + h + 0.25, -(L - b) + 1, 0.35, 0.6, 0.9);
    for (const x of [-0.5, 0.5]) K.box(s, x, y0 + h + 0.25, b - 1, 0.4, 0.55, 0.7);
    if (o.hammer !== false) K.side(f, [[-b, y0 + 1.6], [-b - 1.2, y0 + 2.4], [-b - 0.8, y0 + 1.2], [-b, y0 + 0.4]], 0.7, 0, 0.1);
    K.box(mat("blued", "#15161a"), 0, -7.2, 1.4 + t * 7, w * 0.95, 0.7, 4.2, -0.1);
    if (o.rail) K.box(f, 0, y0 - 1.7, -(fr - 2.2), w * 0.8, 0.5, 3);
    if (o.star) K.cyl(mat("plastic", "#5a2a1a"), 0, -2.2, 1.9, 0.9, 0.9, w * 1.18, "x");
    return { g: K.g, muzzle: [0, y0 + h * 0.58, -(L - b) - 1], fore: [0, -1.5, 0.5] };
  }
  const M = {
    pm: () => pistol({ L: 16, w: 2.5, sh: 2.6, grip: "#5a2f1c", star: true, tilt: 0.24 }),
    tt: () => pistol({ L: 19.5, w: 2.3, sh: 2.5, grip: "#231a16", tilt: 0.18, slide: "#33363c", star: true, open: 2.6 }),
    glock: () => pistol({ L: 18.6, w: 2.6, sh: 2.8, tilt: 0.34, fm: "plastic", frame: "#1a1b1e", grip: "#17181a", hammer: false, rail: true, nose: 0.05 }),
    deagle: () => pistol({ L: 27, w: 3.3, sh: 3.7, tilt: 0.26, sm: "steel", fm: "steel", slide: "#8d9097", frame: "#85888f", grip: "#1a1a1c", nose: 1.3 }),
    taser: () => { const o = pistol({ L: 15, w: 3.2, sh: 3.2, sm: "plastic", fm: "plastic", slide: "#e8c12a", frame: "#22242a", grip: "#1b1c20", hammer: false, tilt: 0.3 }); return o; },
    osa: () => {
      const K = Kit(), b = mat("plastic", "#202226"), s = mat("steel", "#6d7076");
      K.rbox(b, 0, 5.2, -3.6, 3.9, 5.2, 11, 0.8);
      for (const [x, y] of [[-0.85, 6.5], [0.85, 6.5], [-0.85, 4.6], [0.85, 4.6]]) { K.cyl(s, x, y, -9.2, 0.85, 0.85, 0.7, "z"); K.cyl(mat("plastic", "#050506"), x, y, -9.6, 0.62, 0.62, 0.06, "z"); }
      K.side(b, [[-2.8, 3], [1.6, 3], [0.4, -2], [-1.2, -6.6], [-5, -6.2], [-4, -1]], 2.7, 0, 0.4);
      K.side(b, [[0.9, 2.9], [5.2, 2.9], [5.4, 1.2], [4.6, 0], [1.8, -0.2]], 1, 0, 0.12, [[[1.5, 2.3], [4.6, 2.3], [4.7, 1.2], [4.2, 0.6], [2.1, 0.4]]]);
      return { g: K.g, muzzle: [0, 5.5, -10], fore: [0, -1.5, 0.5] };
    },
    nagan: () => {
      const K = Kit(), s = mat("blued", "#30333a"), w = mat("wood", "#8a5a3a");
      K.cyl(s, 0, 6.6, -10.5, 0.85, 0.75, 12, "z"); K.cyl(mat("plastic", "#050506"), 0, 6.6, -16.6, 0.4, 0.4, 0.1, "z");
      K.cyl(s, 0, 5.7, -2.4, 1.75, 1.75, 4.2, "z", 28);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; K.cyl(mat("plastic", "#101114"), Math.sin(a) * 1.75, 5.7 + Math.cos(a) * 1.75, -3.2, 0.28, 0.28, 2.6, "z", 8); }
      K.side(s, [[-1.6, 8], [5.2, 8.1], [5.2, 7.6], [0.3, 7.5], [0.3, 3.9], [5.4, 3.9], [5.4, 3.2], [-0.6, 2.8], [-2.8, 4.4]], 1.5, 0, 0.14);
      K.side(w, [[-2.6, 4.6], [-0.4, 3.0], [-0.6, -1], [-2, -5.6], [-5.6, -5.0], [-4.6, 0]], 2.5, 0, 0.5);
      K.side(s, [[0.2, 3.2], [5.0, 3.2], [5.0, 1.6], [3.8, 0.4], [1.2, 0.6]], 0.8, 0, 0.1, [[[0.9, 2.7], [4.4, 2.7], [4.4, 1.7], [3.5, 1], [1.5, 1.2]]]);
      K.side(s, [[-1.6, 7.6], [-3.4, 8.6], [-3, 7.4], [-1.8, 6.4]], 0.7, 0, 0.1); K.box(s, 0, 7.8, -15.6, 0.3, 1, 1);
      return { g: K.g, muzzle: [0, 6.6, -17], fore: [0, -1, 0.5] };
    },
    sawn: () => {
      const K = Kit(), s = mat("blued", "#3a3c42"), w = mat("wood", "#7a4a2c");
      for (const x of [-1.15, 1.15]) { K.cyl(s, x, 6.4, -20, 1.15, 1.1, 30, "z"); K.cyl(mat("plastic", "#050506"), x, 6.4, -35.05, 0.9, 0.9, 0.08, "z"); }
      K.box(s, 0, 7.5, -20, 0.5, 0.35, 29); K.sph(mat("gold", "#d9b45a"), 0, 7.9, -34, 0.22);
      K.side(s, [[-3, 7.6], [5.4, 7.8], [5.4, 4.2], [2, 3.4], [-2.8, 3.6]], 4.4, 0, 0.3);
      K.side(w, [[7, 5.6], [21, 5.4], [22, 4.2], [20, 3.3], [7, 3.0]], 4.2, 0, 0.7);
      K.side(w, [[-2.6, 7.2], [0.6, 3.6], [-1.6, -0.5], [-5, -5], [-8.6, -4], [-7.6, 1]], 3, 0, 0.7);
      K.side(s, [[-0.4, 3.6], [5.4, 3.6], [5.2, 1.6], [3.6, 0.6], [0.6, 1]], 0.8, 0, 0.1, [[[0.4, 3.1], [4.7, 3.1], [4.5, 1.9], [3.3, 1.2], [1, 1.5]]]);
      return { g: K.g, muzzle: [0, 6.4, -36], fore: [0, 3.0, -15], two: true };
    },
    pump: () => {
      const K = Kit(), s = mat("blued", "#26282d"), p = mat("plastic", "#17181b");
      K.cyl(s, 0, 7.2, -34, 1.15, 1.1, 54, "z"); K.cyl(mat("plastic", "#050506"), 0, 7.2, -61.05, 0.9, 0.9, 0.08, "z");
      K.cyl(s, 0, 4.8, -31, 1.2, 1.2, 46, "z"); K.cyl(s, 0, 4.8, -54.5, 1.35, 1.35, 2, "z");
      K.side(s, [[-6, 8.6], [13, 8.8], [13, 3.4], [-4, 3.2], [-7, 5]], 3.6, 0, 0.35);
      K.rbox(p, 0, 4.7, -26, 4.2, 4, 15, 1.2); for (let i = 0; i < 8; i++) K.box(mat("plastic", "#0b0c0d"), 0, 4.7, -20 - i * 1.7, 4.3, 3, 0.35);
      K.side(p, [[-5, 8], [-1, 3.4], [-3, -2], [-6, -6.4], [-9.6, -5.4], [-8.6, 0], [-9, 4]], 3, 0, 0.6);
      K.side(p, [[-6, 7.8], [-31, 6], [-32, -5.5], [-29, -6], [-12, 1.6], [-8, 3]], 3.4, 0, 0.7);
      K.box(mat("plastic", "#0c0c0e"), 0, 0.4, 32.4, 3.3, 11.6, 1.4, 0.03);
      K.side(s, [[-2, 3.4], [5.4, 3.4], [5.2, 1.2], [3.6, 0.2], [0, 0.6]], 0.8, 0, 0.1, [[[-1, 2.9], [4.7, 2.9], [4.5, 1.5], [3.3, 0.8], [0.4, 1.2]]]);
      K.sph(mat("gold", "#d9b45a"), 0, 8.5, -60, 0.25);
      return { g: K.g, muzzle: [0, 7.2, -62], fore: [0, 3.4, -26], two: true };
    },
    uzi: () => {
      const K = Kit(), s = mat("blued", "#2b2d32"), p = mat("plastic", "#1a1b1e");
      K.rbox(s, 0, 6.4, -4.5, 3.9, 5.2, 27, 0.7); K.box(s, 0, 9.2, -3, 1.2, 0.5, 12);
      K.cyl(s, 0, 6.6, -21, 1.1, 0.95, 7.5, "z"); K.cyl(mat("plastic", "#050506"), 0, 6.6, -24.8, 0.55, 0.55, 0.08, "z"); K.cyl(s, 0, 6.6, -18.6, 1.7, 1.7, 1.6, "z");
      K.side(p, [[-2.6, 4], [2.4, 4], [2.2, -7.4], [-2.4, -7.4]], 3.1, 0, 0.5); K.box(s, 0, -12, 0.1, 2.2, 10, 3.5);
      K.rbox(p, 0, 3.4, -12.5, 3.6, 3, 10, 0.6);
      K.side(s, [[2.2, 3.6], [7.4, 3.8], [7.2, 1.6], [5.6, 0.6], [2.2, 0.6]], 0.8, 0, 0.1, [[[2.8, 3.1], [6.7, 3.2], [6.5, 1.9], [5.2, 1.2], [2.8, 1.2]]]);
      for (const x of [-1.5, 1.5]) K.box(s, x, 5, 14, 0.5, 0.8, 11); K.box(s, 0, 3.6, 19.4, 3.6, 5.6, 0.7);
      K.box(s, 0, 9.9, -14, 0.4, 1.8, 0.6); for (const x of [-1, 1]) K.box(s, x, 9.8, -14, 0.3, 2, 1.6); K.box(s, 0, 9.8, 6, 1.6, 1.4, 0.8);
      return { g: K.g, muzzle: [0, 6.6, -25.5], fore: [0, 2.2, -12.5], two: true };
    },
    aksu: () => ak(true), ak: () => ak(false),
    knife: () => {
      const K = Kit();
      K.side(mat("steel", "#c5c9ce"), [[5, 0.9], [15, 1.1], [20, 2.2], [14, -1.2], [5, -1.1]], 0.32, 0, 0.12);
      K.box(mat("steel", "#6d7076"), 0, 0, -4.8, 1.2, 3.8, 0.6);
      K.side(mat("plastic", "#17181b"), [[4.6, 1.3], [-6, 1.5], [-7, -0.4], [-5.6, -1.6], [0, -1.1], [4.6, -1.4]], 1.9, 0, 0.5);
      return { g: K.g, muzzle: [0, 0, -20] };
    },
    bat: () => {
      const K = Kit(), pts = [[0, -14], [1.9, -14], [1.9, -13], [1.3, -12], [1.25, 6], [1.7, 22], [2.8, 40], [3.3, 56], [3.1, 64], [1.9, 67], [0, 67.4]].map(([r, y]) => new THREE.Vector2(r * cm, y * cm));
      const g = gcache("bat", () => { const q = new THREE.LatheGeometry(pts, 22); q.rotateX(-Math.PI / 2); return q; });
      const m = new THREE.Mesh(g, mat("wood", "#c89a62")); m.castShadow = true; K.g.add(m);
      K.cyl(mat("cloth", "#1b1b1f"), 0, 0, 0.5, 1.5, 1.45, 22, "z");
      return { g: K.g, muzzle: [0, 0, -66], fore: [0, 0, 9], two: true };
    },
    crowbar: () => {
      const K = Kit(), s = mat("blued", "#7c2a22"), e = mat("steel", "#5a5d63");
      K.cyl(s, 0, 0, -22, 1.05, 1.05, 60, "z", 6);
      K.ring(s, 0, 4, -52, 4, 1.0, 0, Math.PI / 2, 0, Math.PI * 0.95); K.side(e, [[47, 6.6], [49, 7.4], [46, 1.2], [44.4, 1.8]], 2.6, 0, 0.2);
      K.side(e, [[-8, 1], [-15, 2.2], [-15.4, 1.6], [-8, -1]], 2.4, 0, 0.2);
      return { g: K.g, muzzle: [0, 0, -52] };
    },
    baton: () => { const K = Kit(); K.cyl(mat("plastic", "#141518"), 0, 0, -20, 1.5, 1.5, 50, "z"); K.cyl(mat("plastic", "#0c0d0f"), 0, 0, 0.5, 1.8, 1.8, 13, "z"); K.sph(mat("plastic", "#141518"), 0, 0, -45, 1.5); return { g: K.g, muzzle: [0, 0, -45] }; },
  };
  function ak(short) {
    const K = Kit(), s = mat("blued", "#26282c"), w = mat("wood", short ? "#7a3f22" : "#8a4a26"), p = mat("plastic", "#7a3a20"), b = mat("plastic", "#1c1d20");
    const Lb = short ? 40 : 62, hz = short ? 24 : 32;
    // ствольная коробка, крышка, ствол, газовая трубка, цевьё
    K.side(s, [[-6, 6.6], [17, 6.6], [17, 3.4], [6, 3.0], [-6, 3.4]], 3.2, 0, 0.2);
    K.side(s, [[-6, 6.5], [13, 6.5], [13, 8.3], [11, 8.8], [-5, 8.8], [-6.2, 7.6]], 3.0, 0, 0.5); for (let i = 0; i < 5; i++) K.box(s, 0, 7.8, -1 - i * 2.2, 3.15, 1.4, 0.4);
    K.cyl(s, 0, 6.2, -(17 + (Lb - 17) / 2), 0.75, 0.68, Lb - 17, "z");
    K.cyl(s, 0, 8.2, -(17 + hz / 2 - 4), 0.95, 0.95, hz - 9, "z");
    K.side(w, [[17, 7.0], [17 + hz * 0.62, 6.8], [17 + hz * 0.62, 4], [22, 3.0], [17, 3.4]], 4, 0, 0.9);
    K.side(w, [[18, 9.3], [17 + hz * 0.6, 9.1], [17 + hz * 0.6, 7.3], [18, 7.3]], 3.2, 0, 0.7);
    // мушка, дульник, прицельная планка
    K.box(s, 0, 8.2, -(17 + hz - 5), 1.4, 4.2, 1.6); const fx = short ? 17 + hz - 5 : Lb - 5; K.box(s, 0, 8.4, -fx, 1.5, 4.6, 1.8); K.box(s, 0, 11, -fx, 0.25, 1.4, 0.3); for (const x of [-0.9, 0.9]) K.box(s, x, 11, -fx, 0.25, 1.9, 1.3);
    if (short) { K.cyl(s, 0, 6.2, -(Lb + 2.5), 1.5, 1.7, 7, "z"); K.cyl(mat("plastic", "#050506"), 0, 6.2, -(Lb + 6.05), 1.1, 1.1, 0.1, "z"); } else { K.cyl(s, 0, 6.2, -(Lb + 2), 1.1, 1.15, 6, "z"); K.cyl(mat("plastic", "#050506"), 0, 6.2, -(Lb + 5.05), 0.6, 0.6, 0.1, "z"); }
    K.box(s, 0, 9.4, -16.4, 1.6, 0.7, 4, 0.12); K.box(mat("steel", "#8a8d93"), 1.9, 7.2, -6.5, 1.6, 0.8, 0.9); K.box(s, 1.75, 4.9, 1, 0.25, 0.9, 9, 0.1);
    // рожок дугой
    const arc = [], R = 34, cz = 9.6; for (let i = 0; i <= 8; i++) { const a = (i / 8) * 0.62; arc.push([cz + 3.4 + R - Math.cos(a) * R, 3.4 - Math.sin(a) * R]); } for (let i = 8; i >= 0; i--) { const a = (i / 8) * 0.62; arc.push([cz - 3.2 + R - Math.cos(a) * R + 0.5 * (i / 8), 3.4 - Math.sin(a) * R * 1.04]); }
    K.side(p, arc, 2.4, 0, 0.35);
    // рукоятка, скоба, приклад
    K.side(b, [[-1.8, 3.4], [1.6, 3.2], [0.2, -2], [-1.8, -7], [-5.2, -6.2], [-4, -1]], 2.7, 0, 0.6);
    K.side(s, [[0.6, 3.3], [7, 3.1], [6.8, 1.2], [5.4, 0.2], [1, 0.8]], 0.8, 0, 0.1, [[[1.3, 2.8], [6.2, 2.7], [6, 1.5], [5, 0.8], [1.6, 1.3]]]);
    if (short) { for (const y of [[5.6, 4.6, 0.06], [1.6, 3.2, -0.2]]) K.box(s, 0, y[0] - 0.4, 17.5, 1.1, 1.1, 24, y[2]); K.side(s, [[-28, 6.4], [-29.6, 6], [-29.6, -3.4], [-28.4, -4]], 2.2, 0, 0.2); }
    else { K.side(w, [[-6, 6.6], [-32, 4.8], [-33, -6.6], [-30, -7.2], [-13, 1.4], [-6, 3.2]], 3.6, 0, 0.8); K.box(s, 0, -1, 33.4, 3.4, 11.6, 0.8, 0.04); }
    return { g: K.g, muzzle: [0, 6.2, -(Lb + (short ? 7 : 6))], fore: [0, 3.2, -(17 + hz * 0.3)], two: true };
  }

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
    picks: () => { const K = Kit(); K.rbox(mat("leather", "#3a2a20"), 0, 0.6, 0, 20, 1.2, 13, 0.5); for (let i = 0; i < 5; i++) { const x = -7 + i * 3.5; K.box(mat("steel", "#c9ccd2"), x, 1.5, -0.5, 0.7, 0.4, 13 - i); K.box(mat("steel", "#c9ccd2"), x + 0.5, 1.5, -6.6 + i * 0.5, 1.6, 0.4, 0.7); K.box(mat("plastic", i % 2 ? "#c8342a" : "#17181b"), x, 1.6, 5.2, 1.1, 0.9, 4); } return K; },
    am_cart: () => { const K = Kit(); for (const x of [-4.6, 0, 4.6]) { K.rbox(mat("plastic", "#17181b"), x, 3, 0, 4, 6, 5, 0.6); K.box(mat("plastic", "#f2c21c"), x, 4.8, 0.1, 4.1, 1.4, 5.1); } return K; },
    am_r18: () => { const K = Kit(); K.box(print("18×45", "#2f6b3a", "#ffffff"), 0, 4, 0, 13, 8, 8); for (let i = 0; i < 3; i++) K.cyl(mat("plastic", "#2f2f33"), -4 + i * 4, 1.8, 7, 1.7, 1.7, 3.6); return K; },
    am_p9: () => BOXSET.ammo(),
    am_g12: () => { const K = Kit(); K.box(print("12", "#b3372c", "#ffe9b0"), 0, 4.5, 0, 13, 9, 8); for (let i = 0; i < 3; i++) { K.cyl(mat("plastic", "#c8342a"), -4 + i * 4, 3.6, 7, 1.5, 1.5, 5); K.cyl(mat("gold", "#d9a84a"), -4 + i * 4, 0.8, 7, 1.6, 1.6, 1.4); } return K; },
    am_r5: () => { const K = Kit(); K.box(print("5,45", "#5d6146", "#e8e2c8"), 0, 4.5, 0, 16, 9, 9); for (let i = 0; i < 4; i++) { K.cyl(mat("steel", "#6d7a4e"), -6 + i * 4, 2, 7.4, 0.75, 0.75, 4); K.cyl(mat("gold", "#c98a4a"), -6 + i * 4, 4.9, 7.4, 0.3, 0.62, 1.9); } return K; },
    smoke: () => { const K = Kit(); K.cyl(mat("steel", "#5d6a4e"), 0, 6.5, 0, 3.2, 3.2, 12); K.cyl(mat("plastic", "#d8d8d8"), 0, 7.4, 0, 3.26, 3.26, 1.6); K.cyl(mat("steel", "#8a8d92"), 0, 13.4, 0, 1.4, 1.8, 2.4); K.box(mat("steel", "#c9ccd2"), 1.9, 11, 0, 0.6, 6, 1.6); return K; },
    energy: () => { const K = Kit(); K.cyl(print("ТОК", "#1b2a5a", "#c6ff2e"), 0, 7, 0, 2.9, 2.9, 13); K.cyl(mat("steel", "#c9ccd2"), 0, 13.8, 0, 2.5, 2.8, 0.7); return K; },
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
  // модель оружия с точками: дуло, цевьё. Каждый вызов — свой экземпляр, геометрия общая
  function weapon(id) {
    let p = protos.get("w" + id);
    if (!p) { p = M[id](); protos.set("w" + id, p); }
    return { g: p.g.clone(), muzzle: p.muzzle.map((v) => v * cm), fore: p.fore?.map((v) => v * cm), two: !!p.two };
  }
  function model(id) {
    if (WEAPONS[id]) return weapon(id).g;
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
  let ic = null;
  function icon(id) {
    let u = icons.get(id);
    if (u) return u;
    const S = 128;
    if (!ic) {
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.01, 10);
      scene.environment = envMap; scene.add(new THREE.HemisphereLight("#ffffff", "#5a564e", 1.7));
      const d = new THREE.DirectionalLight("#fff4e0", 2.6); d.position.set(-1.2, 2.2, 1.8); scene.add(d);
      const e = new THREE.DirectionalLight("#a8c4ff", 1.1); e.position.set(2, 0.6, -1.4); scene.add(e);
      const cv = document.createElement("canvas"); cv.width = cv.height = S;
      ic = { scene, cam, rt: new THREE.WebGLRenderTarget(S * 2, S * 2, { samples: 4 }), cv, buf: new Uint8Array(S * S * 16) };
      ic.rt.texture.colorSpace = THREE.SRGBColorSpace;
    }
    const g = model(id), wrap = new THREE.Group();
    wrap.add(g);
    wrap.rotation.set(0, WEAPONS[id] ? Math.PI / 2 : -0.6, 0);
    ic.scene.add(wrap); wrap.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(wrap), c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() / 2;
    const dir = WEAPONS[id] ? new THREE.Vector3(0.12, 0.2, 1) : new THREE.Vector3(0.1, 0.55, 1);
    ic.cam.position.copy(c).addScaledVector(dir.normalize(), (r / Math.sin((13 * Math.PI) / 180)) * (WEAPONS[id] ? 0.98 : 0.9)); ic.cam.lookAt(c); ic.cam.updateMatrixWorld();
    const old = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(ic.rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(ic.scene, ic.cam);
    const N = S * 2, px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(ic.rt, 0, 0, N, N, px);
    renderer.setRenderTarget(old); renderer.setClearAlpha(ca); renderer.shadowMap.enabled = sh;
    ic.scene.remove(wrap);
    const x = ic.cv.getContext("2d"), im = x.createImageData(S, S);
    // цель без тональной кривой и гаммы: переводим сами
    const G1 = (v) => { const l = Math.min(1, v); return l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; };
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { let a = 0, R = 0, Gn = 0, B = 0; for (let q = 0; q < 4; q++) { const i = ((N - 1 - (yy * 2 + (q >> 1))) * N + xx * 2 + (q & 1)) * 4, al = px[i + 3]; a += al; R += px[i]; Gn += px[i + 1]; B += px[i + 2]; } const o = (yy * S + xx) * 4, al = a / 4; im.data[o] = 255 * G1(R / 4 / 255 / Math.max(al / 255, 0.01)); im.data[o + 1] = 255 * G1(Gn / 4 / 255 / Math.max(al / 255, 0.01)); im.data[o + 2] = 255 * G1(B / 4 / 255 / Math.max(al / 255, 0.01)); im.data[o + 3] = al; }
    x.putImageData(im, 0, 0);
    u = ic.cv.toDataURL("image/png");
    if (TX.ready) icons.set(id, u);
    return u;
  }
  return { weapon, model, parts, icon, mat, Kit, label, print, cm };
}
