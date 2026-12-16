// Карта: центр Москвы 100×100 кварталов. Только данные, без three.js.
// Районы — области вокруг «семян» (как на настоящей карте, но упрощённо), река течёт полосой кварталов.

export const N = 100;          // кварталов в ряд
export const PITCH = 48;       // шаг кварталов, метров
export const BLOCK = 36;       // квартал вместе с тротуаром
export const WALKW = 3;
export const HALF = (N * PITCH) / 2;
export const blockCenter = (i, j) => [(i - (N - 1) / 2) * PITCH, (j - (N - 1) / 2) * PITCH];
export const nodePos = (k) => -HALF + k * PITCH;
export const cellAt = (x, z) => [Math.floor((x + HALF) / PITCH), Math.floor((z + HALF) / PITCH)];
export const inMap = (i, j) => i >= 0 && j >= 0 && i < N && j < N;

// ───────── районы ─────────
// seed: центр района в кварталах [i, j] (i — запад→восток, j — север→юг), w: вес (больше — шире район)
export const DISTRICTS = [
  { id: "kremlin", name: "Кремль и Красная площадь", seed: [50, 50], w: 0.7, wealth: 2.2, cops: 3, h: [6, 12],
    palette: ["#b3433a", "#c0503e", "#a63d33", "#e8dcc6", "#d9b48a"], map: "#c0503e", tourists: true, metro: "Охотный Ряд",
    tag: "Копы на каждом шагу. Туристы с полными карманами, но тут легко спалиться." },
  { id: "kitay", name: "Китай-город", seed: [57, 48], w: 0.9, wealth: 1.5, cops: 1.5, h: [9, 18],
    palette: ["#e8c07a", "#c98a4b", "#e07a5f", "#d9d3c4", "#8d6e5a"], map: "#e8a05a", tourists: true, metro: "Китай-город",
    tag: "Бары на Маросейке, хостелы и ночная жизнь." },
  { id: "tverskaya", name: "Тверская", seed: [47, 40], w: 1, wealth: 1.8, cops: 2, h: [18, 30],
    palette: ["#e9dcc0", "#d6b17a", "#c7c1b5", "#b5654a", "#f2cc8f"], map: "#d6b17a", tourists: true, metro: "Тверская",
    tag: "Главная улица: бутики, отели и патрули." },
  { id: "patriki", name: "Патрики", seed: [38, 38], w: 1, wealth: 2, cops: 1, h: [12, 21], bloggers: true,
    palette: ["#f4d6c6", "#e8a0bf", "#f7d794", "#d9d3c4", "#9fc5e8"], map: "#e88ab8", metro: "Маяковская",
    tag: "Блогеры, бары и тусовки у пруда. Все снимают сторис." },
  { id: "presnya", name: "Пресня", seed: [29, 44], w: 1, wealth: 1.4, cops: 1, h: [12, 24],
    palette: ["#c98a4b", "#a65a3a", "#d9d3c4", "#7e6a55", "#81b29a"], map: "#a67a5a", metro: "Краснопресненская",
    tag: "Старые фабрики, лофты и суши-бары." },
  { id: "city", name: "Москва-Сити", seed: [18, 47], w: 0.9, wealth: 2.5, cops: 1.2, h: [45, 140], glass: true,
    palette: ["#5a8fb8", "#7fb0d0", "#3d6f96", "#9fc5e8", "#4a6f8a"], map: "#5a9fd8", metro: "Выставочная",
    tag: "Стеклянные башни, крипта и офисный планктон." },
  { id: "arbat", name: "Арбат", seed: [41, 50], w: 0.9, wealth: 1.6, cops: 1.5, h: [9, 18], tourists: true,
    palette: ["#f2cc8f", "#e07a5f", "#f4a259", "#d9d3c4", "#c44569"], map: "#f4a259", metro: "Арбатская",
    tag: "Туристы, художники и матрёшки. Тут впаривают часы." },
  { id: "khamovniki", name: "Хамовники", seed: [35, 61], w: 1.1, wealth: 1.7, cops: 1, h: [12, 24],
    palette: ["#81b29a", "#5bc0be", "#e8a0bf", "#9a8fd9", "#f2cc8f"], map: "#5bc0a0", metro: "Парк культуры",
    tag: "Здесь зарождается движ: клубы, студии и коворкинги." },
  { id: "yakimanka", name: "Якиманка и Остоженка", seed: [45, 62], w: 0.9, wealth: 2.4, cops: 1.5, h: [12, 24],
    palette: ["#e9e4d8", "#d9d3c4", "#c7b48a", "#f4f1ea", "#b5a58c"], map: "#d8c48a", metro: "Октябрьская",
    tag: "Золотая миля. Тихо, дорого, охрана у каждой двери." },
  { id: "zamosk", name: "Замоскворечье", seed: [56, 63], w: 1, wealth: 1.2, cops: 1, h: [6, 15],
    palette: ["#f7d794", "#e07a5f", "#81b29a", "#f2cc8f", "#c98a4b"], map: "#c9b05a", metro: "Новокузнецкая",
    tag: "Купеческие особняки и тихие переулки." },
  { id: "taganka", name: "Таганка", seed: [64, 56], w: 1.1, wealth: 0.9, cops: 1, h: [9, 21],
    palette: ["#e07a5f", "#f2cc8f", "#81b29a", "#5b8fd9", "#e8a0bf", "#f4a259", "#5bc0be", "#c44569"], map: "#8a8f9a", metro: "Таганская",
    tag: "Тут ты начинал. Спортики и Шакалы делят улицы." },
  { id: "basman", name: "Басманный", seed: [70, 46], w: 1.2, wealth: 1.1, cops: 1, h: [9, 18],
    palette: ["#c98a4b", "#a65a3a", "#e8c07a", "#7e6a55", "#d9d3c4"], map: "#b07a5a", metro: "Курская",
    tag: "Покровка, пивоварни и студенты." },
  { id: "chistye", name: "Чистые пруды", seed: [60, 39], w: 0.9, wealth: 1.4, cops: 1, h: [12, 21],
    palette: ["#9fc5e8", "#f2cc8f", "#e9dcc0", "#81b29a", "#d9d3c4"], map: "#7fb0c0", metro: "Чистые пруды",
    tag: "Бульвары, трамваи и кофейни." },
  { id: "meshchansky", name: "Мещанский", seed: [53, 27], w: 1.3, wealth: 1, cops: 1, h: [12, 27],
    palette: ["#8d8a84", "#b3a996", "#c7c1b5", "#5e5a55", "#e07a5f"], map: "#9a9488", metro: "Проспект Мира",
    tag: "Рынки, склады, Рижская. Тут можно достать что угодно." },
  { id: "rublevka", name: "Рублёвка", seed: [5, 54], w: 1.9, wealth: 4, cops: 0.6, h: null, mansions: true,
    palette: ["#f4f1ea", "#e9e4d8", "#d9d3c4"], map: "#4f8a3f", metro: "Барвиха",
    tag: "Тихо и дорого. Особняки за высокими заборами и частная охрана." },
];
export const DI = Object.fromEntries(DISTRICTS.map((d, k) => [d.id, k]));

// ───────── река ─────────
const RIVER = [[0, 37], [9, 40], [15, 49], [21, 57], [25, 66], [31, 73], [38, 72], [43, 64], [47, 56], [53, 56], [58, 62], [64, 66], [74, 67], [86, 65], [100, 69]];
function riverDist(i, j) {
  let best = 1e9;
  for (let k = 0; k < RIVER.length - 1; k++) {
    const [ax, az] = RIVER[k], [bx, bz] = RIVER[k + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((i - ax) * dx + (j - az) * dz) / l2));
    best = Math.min(best, Math.hypot(i - (ax + dx * t), j - (az + dz * t)));
  }
  return best;
}
// мосты: дороги по линиям, кратным трём
export const BRIDGE = (k) => k % 3 === 0;

// детерминированный случайный
export function ihash(a, b, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ───────── шаблоны точек по районам ─────────
// [название, цена, у кого (необязательно), флаги]
const BIZ = {
  kremlin: [["Сувениры у стены", 9000], ["Кафе в Зарядье", 22000], ["Универмаг на площади", 70000, "olig"]],
  kitay: [["Бар на Маросейке", 12000], ["Хостел «Чердак»", 8000], ["Караоке", 15000], ["Рюмочная", 5000], ["Кальянная на Солянке", 9000]],
  tverskaya: [["Бутик на Тверской", 35000], ["Ресторан «Тверской»", 28000], ["Отель на Тверской", 60000], ["Магазин часов", 25000], ["Кальянная", 9000]],
  patriki: [["Бар у пруда", 20000], ["Кофейня для блогеров", 9000], ["Студия контента", 16000], ["Салон бровей", 7000], ["Ресторан на Бронной", 35000], ["Шоурум", 14000], ["Винный бар", 18000]],
  presnya: [["Суши-бар", 9000], ["Лофт для вечеринок", 18000], ["Студия йоги", 7000], ["Автомойка премиум", 14000]],
  city: [["Офис в башне", 90000], ["Ресторан на 80 этаже", 120000], ["Крипто-обменник", 50000], ["Фитнес-клуб", 40000], ["Автосалон премиум", 150000, null, "cars"], ["Покерный клуб", 80000, "olig", "gamble"]],
  arbat: [["Сувенирная лавка", 6000], ["Матрёшки", 4000], ["Уличное кафе", 9000], ["Букинист", 5000], ["Шаурма на Арбате", 3000], ["Скупка на Арбате", 12000, null, "fence"]],
  khamovniki: [["Клуб «Движ»", 30000], ["Барбершоп на Фрунзенской", 8000], ["Коворкинг", 20000], ["Веган-кафе", 9000], ["Студия звукозаписи", 15000], ["Скейт-шоп", 6000], ["Тату на Комсомольском", 10000]],
  yakimanka: [["Галерея", 45000], ["Ресторан для олигархов", 90000, "olig"], ["Частная клиника", 70000], ["Ювелирный дом", 80000, "olig"], ["Винотека", 30000]],
  zamosk: [["Чайная", 4000], ["Антикварная лавка", 12000], ["Пекарня купца", 6000], ["Типография", 9000]],
  taganka: [["Рюмочная на Таганке", 3000], ["Ларёк с пивом", 1200], ["Шиномонтаж", 4000]],
  basman: [["Бар на Покровке", 10000], ["Пивоварня", 14000], ["Книжный", 5000], ["Студенческая столовая", 4000], ["Хостел у Курской", 7000]],
  chistye: [["Кофейня на бульваре", 7000], ["Цветочный", 4000], ["Ресторан у пруда", 22000], ["Театральный буфет", 6000]],
  meshchansky: [["Рынок у Рижской", 15000], ["Шаурма у Рижской", 2500], ["Мебельный", 9000], ["Склад", 12000], ["Ломбард у Рижской", 10000, null, "fence picks"], ["Хозтовары", 3000, null, "picks"]],
  rublevka: [["Ресторан на Рублёвке", 120000, "olig"], ["Конюшня", 60000], ["Гольф-клуб", 150000, "olig", "gamble"], ["Автосалон суперкаров", 250000, null, "cars"]],
};
const BIZ_COLORS = ["#c8352e", "#2f8f9d", "#e39b4b", "#5aa0e0", "#8a6430", "#e2543b", "#3b3355", "#6a2a7a", "#2e8a73", "#2f7a4a", "#8a2d9e", "#e8609a", "#d9a21b", "#3f7ec2"];
// магазины для налёта: имя, base, rate (в секунду), goods (в секунду), aMin, aMax
const SHOP_T = [["Продукты 24", 40, 45, 0, 3, 7], ["Аптека", 60, 75, 0, 2.5, 6], ["Ювелирка", 0, 25, 300, 2, 5], ["Обменник", 100, 380, 0, 1.6, 4.2],
  ["Бутик", 0, 30, 220, 2.5, 6], ["Винный", 50, 60, 40, 3, 7], ["Салон связи", 20, 30, 180, 2.5, 6]];
const SHOP_BY = {
  kremlin: [6], kitay: [5, 0], tverskaya: [4, 2], patriki: [4, 5], presnya: [0, 6], city: [3, 6], arbat: [2, 0], khamovniki: [5, 1],
  yakimanka: [2, 4], zamosk: [0, 1], taganka: [5], basman: [5, 6], chistye: [1, 0], meshchansky: [6, 3], rublevka: [2],
};
// особые места районов
const EXTRA = {
  arbat: [{ kind: "watches", name: "Лоток с часами" }],
  patriki: [{ kind: "valet", name: "Парковщик у ресторана" }],
  khamovniki: [{ kind: "promo", name: "Промоутеры «Движа»" }],
  rublevka: [{ kind: "guard", name: "Пост охраны" }],
};
const HOUSES_BY = { rublevka: 70, yakimanka: 5, zamosk: 8, khamovniki: 4, patriki: 3, presnya: 3 };
const HOUSE_NAME = { rublevka: "Особняк на Рублёвке", yakimanka: "Особняк на Остоженке", zamosk: "Купеческий дом", khamovniki: "Таунхаус", patriki: "Дом на Малой Бронной", presnya: "Дача на Пресне" };

// ───────── генерация ─────────
// cells[i + j*N] = { d, kind, sp, hv } ; kind: normal | park | pond | forest | water | kremlin | plaza | special
export function buildWorld(fixed) {
  const cells = new Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let best = 0, bd = 1e9;
    DISTRICTS.forEach((d, k) => {
      const dd = Math.hypot(i - d.seed[0], j - d.seed[1]) / d.w;
      if (dd < bd) { bd = dd; best = k; }
    });
    const c = { i, j, d: best, kind: "normal", sp: null, hv: ihash(i, j) };
    if (riverDist(i + 0.5, j + 0.5) < 0.95) c.kind = "water";
    cells[i + j * N] = c;
  }
  const at = (i, j) => (inMap(i, j) ? cells[i + j * N] : null);
  const set = (i, j, kind, sp) => { const c = at(i, j); if (c && c.kind !== "water") { c.kind = kind; c.sp = sp || null; } };

  // достопримечательности
  for (let i = 49; i <= 51; i++) for (let j = 49; j <= 51; j++) set(i, j, "kremlin");
  set(52, 49, "plaza"); set(52, 50, "plaza"); set(52, 51, "plaza");
  set(38, 38, "pond", { name: "Патриарший пруд" });
  set(61, 39, "pond", { name: "Чистые пруды" });
  for (const [i, j] of [[48, 49], [48, 50], [48, 51]]) set(i, j, "park", { name: "Александровский сад" });
  for (const [i, j] of [[53, 52], [54, 52]]) set(i, j, "park", { name: "Зарядье" });
  for (const [i, j] of [[42, 66], [43, 66], [42, 67], [43, 67], [41, 68]]) set(i, j, "park", { name: "Парк Горького" });
  for (const [i, j] of [[30, 62], [31, 63]]) set(i, j, "park", { name: "Лужники" });
  // зелень: немного случайных скверов, Рублёвка в лесу
  for (const c of cells) {
    if (c.kind !== "normal") continue;
    const D = DISTRICTS[c.d];
    if (D.mansions) c.kind = c.hv < 0.45 ? "forest" : "normal";
    else if (c.hv < 0.035) c.kind = "park";
  }

  // фиксированные точки (сюжет): клетки заданы снаружи
  const markers = [];
  const place = (c, sp) => { if (!c) return; c.kind = "special"; c.sp = sp; sp.i = c.i; sp.j = c.j; sp.d = c.d; markers.push(sp); };
  for (const f of fixed) {
    const c = at(f.i, f.j);
    if (f.kind === "park") { c.kind = "park"; continue; }
    c.kind = "special"; c.sp = f; f.d = c.d; markers.push(f);
  }

  // точки районов: ближе к центру района
  const byD = DISTRICTS.map(() => []);
  for (const c of cells) if (c.kind === "normal") byD[c.d].push(c);
  DISTRICTS.forEach((D, k) => {
    const list = byD[k].sort((a, b) => Math.hypot(a.i - D.seed[0], a.j - D.seed[1]) + a.hv * 7 - (Math.hypot(b.i - D.seed[0], b.j - D.seed[1]) + b.hv * 7));
    let n = 0;
    const next = () => list[n++];
    const W = D.wealth;
    place(next(), { kind: "metro", id: "metro-" + D.id, name: (D.mansions ? "Станция " : "Метро ") + D.metro, district: D.id });
    if (D.id !== "taganka") {
      place(next(), { kind: "station", id: "station-" + D.id, name: "Полиция", district: D.id });
      place(next(), { kind: "depot", id: "depot-" + D.id, name: "Доставка", district: D.id });
      if (!D.mansions) place(next(), { kind: "taxi", id: "taxi-" + D.id, name: "Стоянка такси", district: D.id });
    }
    for (const e of EXTRA[D.id] || []) place(next(), { ...e, id: e.kind, district: D.id });
    (BIZ[D.id] || []).forEach(([name, price, owner, flags], q) => {
      const p = Math.round(price);
      place(next(), {
        kind: "biz", id: `${D.id}-${q}`, name, price: p, rate: Math.max(2, Math.round(p / 300)), cap: Math.round(p * 0.7),
        color: BIZ_COLORS[(q * 5 + k) % BIZ_COLORS.length], owner: owner || undefined,
        fence: flags?.includes("fence"), picks: flags?.includes("picks"), cars: flags?.includes("cars"), gamble: flags?.includes("gamble"), district: D.id,
      });
    });
    (SHOP_BY[D.id] || []).forEach((t, q) => {
      const [name, base, rate, goods, aMin, aMax] = SHOP_T[t];
      place(next(), { kind: "shop", id: `${D.id}-s${q}`, name, base: Math.round(base * W), rate: Math.round(rate * W), goods: Math.round(goods * W), aMin, aMax,
        color: ["#3f9e4a", "#1fa38a", "#c9a227", "#2b5fa8", "#c44569", "#7a2f4a", "#3f74ff"][t], district: D.id });
    });
    const nh = HOUSES_BY[D.id] || 0;
    for (let q = 0; q < nh && n < list.length; q++) {
      const c = next();
      const price = Math.round((D.mansions ? 120000 + c.hv * 480000 : 20000 + c.hv * 70000) * (D.mansions ? 1 : W) / 1000) * 1000;
      place(c, { kind: "house", id: `h-${D.id}-${q}`, name: `${HOUSE_NAME[D.id]}, ${q + 1}`, price, rate: Math.round(price / 1300), safe: Math.round(price / 2),
        color: D.palette[q % D.palette.length], roof: ["#b0413a", "#4a4f6b", "#7a4a2a", "#2f5f4a"][q % 4], district: D.id, big: !!D.mansions });
    }
  });
  assignDesigns(cells, markers);
  return { cells, at, markers };
}

// ───────── дизайн: ни один парк и ни один дом не повторяются ─────────
// фасады: 0 панелька, 1 кирпич, 2 сталинка, 3 модерн, 4 стекло, 5 особняк XIX века, 6 лофт, 7 бизнес-центр,
// 8 вилла под штукатуркой, 9 шале с деревом
export const FACADES = {
  kremlin: [2, 5], kitay: [5, 1, 2, 6], tverskaya: [2, 5, 3], patriki: [5, 2, 3, 1], presnya: [6, 1, 3, 0], city: [4, 7],
  arbat: [5, 2, 1], khamovniki: [6, 3, 1, 0, 2], yakimanka: [3, 2, 5], zamosk: [5, 1, 2], taganka: [0, 1, 2, 6],
  basman: [6, 1, 5, 2], chistye: [5, 2, 1], meshchansky: [0, 1, 7, 6, 3], rublevka: [3],
};
export function genHeight(D, i, j, k) {
  const [a, b] = D.h, step = D.glass ? 15 : 3;
  return a + Math.floor(ihash(i, j, k + 11) * (Math.floor((b - a) / step) + 1)) * step;
}
// сколько зданий даёт квартал и какие у них номера (как в раскладке города)
export function blockSlots(c) {
  const D = DISTRICTS[c.d];
  if (D.mansions) return [];
  if (c.kind === "normal") return D.glass ? [0] : [1, 2, 3, 4];
  if (c.kind === "special" && c.sp && c.sp.kind !== "taxi" && c.sp.kind !== "house") return D.glass ? [] : [1, 2, 4];
  return [];
}
// перебор вариантов «по смешанному основанию»: номер → набор цифр, разные номера дают разные наборы
const digits = (n, bases) => bases.map((b) => { const d = n % b; n = Math.floor(n / b); return d; });
const coprimeStep = (total) => { let s = Math.floor(total * 0.618) | 1; const g = (a, b) => (b ? g(b, a % b) : a); while (g(s, total) !== 1) s += 2; return s; };

export const PARK_BASES = [6, 9, 9, 5, 4]; // дорожки, центр, второй объект, деревья, газон
export const HOUSE_BASES = [6, 5, 3, 4, 3, 5, 4]; // стиль, крыша, этажи, план, крыльцо, пристройка, забор

function assignDesigns(cells, markers) {
  // парки и скверы (и стоянки такси в сквериках)
  const parks = cells.filter((c) => c.kind === "park" || (c.kind === "special" && c.sp?.kind === "taxi"));
  const ptotal = PARK_BASES.reduce((a, b) => a * b, 1), pstep = coprimeStep(ptotal);
  parks.forEach((c, k) => { const [p, ce, si, tr, gr] = digits((k * pstep + 17) % ptotal, PARK_BASES); c.park = { p, ce, si, tr, gr }; });
  // частные дома и особняки
  const houses = markers.filter((m) => m.kind === "house");
  const htotal = HOUSE_BASES.reduce((a, b) => a * b, 1), hstep = coprimeStep(htotal);
  houses.forEach((h, k) => {
    const [style, roof, floors, plan, porch, extra, fence] = digits((k * hstep + 5) % htotal, HOUSE_BASES);
    h.design = { style, roof, floors: floors + 1, plan, porch, extra, fence, wall: WALLS[(k * 7) % WALLS.length], roofCol: ROOFS[(k * 3 + style) % ROOFS.length], seed: k };
  });
  // многоэтажки: одинаковых не больше двух на всю Москву
  const seen = new Map();
  for (const c of cells) {
    const slots = blockSlots(c);
    if (!slots.length) continue;
    const D = DISTRICTS[c.d], fac = FACADES[D.id];
    c.bs = {};
    for (const k of slots) {
      const h = genHeight(D, c.i, c.j, k);
      const r = (n) => ihash(c.i, c.j, k * 31 + n);
      let t = { h, f: fac[Math.floor(r(1) * fac.length)], col: Math.floor(r(2) * D.palette.length), sh: Math.floor(r(3) * 4), fp: Math.floor(r(4) * 4), rf: Math.floor(r(5) * 6), gf: Math.floor(r(6) * 3) };
      const key = (o) => `${D.id}|${o.h}|${o.f}|${o.col}|${o.sh}|${o.fp}|${o.rf}|${o.gf}`;
      for (let n = 0; (seen.get(key(t)) || 0) >= 2 && n < 600; n++) {
        const [a, b, d, e, f2] = digits(n + 1, [6, 4, 4, 3, 4]);
        t = { ...t, rf: (t.rf + a) % 6, sh: (t.sh + b) % 4, fp: (t.fp + d) % 4, gf: (t.gf + e) % 3, col: (t.col + f2) % D.palette.length };
      }
      seen.set(key(t), (seen.get(key(t)) || 0) + 1);
      c.bs[k] = t;
    }
  }
}
const WALLS = ["#f4f1ea", "#e9dcc0", "#f2cc8f", "#d9b48a", "#c98a4b", "#b5654a", "#e8c8b0", "#dfe4ee", "#a9b8a0", "#f7d794", "#e0c4c4", "#c7c1b5", "#8d6e5a", "#f0e6d2", "#b9c7d6", "#d6c3a3", "#9a8a7a"];
const ROOFS = ["#7a3b2e", "#4a4f6b", "#2f3a2f", "#5b4636", "#8a8f9a", "#2b2d33", "#9e4a2f", "#3d5a6b", "#6b2a2a"];
