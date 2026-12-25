// Москва для игры: районы, что в них продаётся и где стоит. Сама карта (дома, улицы) — настоящая, из OpenStreetMap (geo.js);
// здесь только раскладка игровых точек по входам настоящих зданий.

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

// ───────── точки на настоящей карте ─────────
// spots из index.txt: [x, z, фасад x, фасад z, нормаль x, нормаль z, район, тип здания, этажей, площадь, есть адрес, улица, дом, высота]
// тип: 1 — частный дом, 2 — жилой, 3 — офис или магазин, 0 — прочее
const METRO_NAMES = { kremlin: ["Охотный ряд", "Театральная"], kitay: ["Китай-город"], tverskaya: ["Тверская", "Пушкинская"], patriki: ["Маяковская"], presnya: ["Краснопресненская", "Баррикадная"],
  city: ["Выставочная", "Деловой центр", "Международная"], arbat: ["Арбатская", "Смоленская"], khamovniki: ["Парк культуры", "Фрунзенская"], yakimanka: ["Октябрьская", "Кропоткинская"],
  zamosk: ["Новокузнецкая", "Третьяковская"], taganka: ["Таганская", "Марксистская"], basman: ["Курская", "Бауманская"], chistye: ["Чистые пруды", "Тургеневская"], meshchansky: ["Проспект Мира", "Сухаревская"], rublevka: ["Барвиха"] };
const MARKETS = { taganka: "Подвал на Таганке", basman: "Подвал на Хитровке", zamosk: "Склад у Болота", khamovniki: "Подвал в Хамовниках", presnya: "Гаражи на Пресне", tverskaya: "Подворотня на Тверской", meshchansky: "Подвал на Сухаревке", city: "Паркинг под Сити" };
// отделам полиции нужен дом с длинной ровной стеной и местом перед входом: точки подобраны заранее, номера из index.txt
const STATION_AT = { kremlin: 3877, kitay: 1760, tverskaya: 1714, patriki: 4326, presnya: 1174, city: 3515, arbat: 2909, khamovniki: 3470, yakimanka: 2673, zamosk: 412, taganka: 270, basman: 791, chistye: 3972, meshchansky: 2286, rublevka: 4902 };
// входы, которые для игры не годятся: пешком не дойти (закрытые дворы и Кремль за стеной, найдены заливкой всей карты,
// tools/map/flood.mjs), точка попала внутрь соседнего дома или вместо дома там навес, будка и простенок
const SHUT = new Set([42,44,47,84,107,135,152,207,218,241,260,295,349,366,371,382,388,395,403,406,410,420,434,472,493,504,512,536,558,591,598,637,641,653,661,682,730,758,762,766,769,776,806,820,831,849,855,858,865,905,932,980,984,1003,1011,1027,1080,1124,1127,1132,1223,1228,1254,1255,1264,1279,1409,1411,1413,1421,1428,1438,1447,1449,1454,1464,1465,1482,1487,1504,1512,1518,1531,1537,1555,1557,1558,1563,1564,1566,1577,1585,1586,1589,1591,1592,1599,1602,1624,1627,1640,1644,1650,1652,1657,1663,1667,1671,1674,1677,1681,1685,1703,1704,1707,1713,1717,1748,1755,1768,1769,1775,1779,1787,1790,1794,1800,1804,1817,1834,1837,1847,1859,1861,1862,1866,1869,1871,1874,1876,1886,1888,1892,1896,1903,1907,1917,1920,1921,1923,1924,1928,1934,1937,1946,1951,1954,1964,1971,1980,1986,1992,1993,2001,2007,2012,2020,2025,2031,2032,2033,2034,2038,2040,2041,2049,2053,2058,2059,2060,2065,2081,2082,2086,2091,2092,2097,2143,2170,2193,2195,2212,2227,2310,2418,2423,2431,2435,2440,2451,2457,2464,2470,2472,2493,2496,2500,2502,2514,2517,2529,2537,2540,2545,2551,2562,2567,2571,2584,2585,2628,2638,2642,2643,2645,2648,2667,2676,2716,2730,2737,2745,2760,2773,2787,2791,2798,2817,2820,2832,2835,2840,2846,2852,2855,2874,2875,2878,2881,2891,2897,2901,2903,2911,2914,2933,2951,2956,2977,2981,2993,2995,2998,3009,3021,3027,3035,3046,3055,3063,3078,3096,3103,3127,3158,3209,3229,3239,3261,3329,3331,3337,3394,3396,3419,3421,3438,3442,3453,3457,3462,3478,3486,3543,3547,3569,3573,3581,3593,3647,3671,3690,3740,3770,3830,3850,3852,3853,3855,3856,3857,3859,3860,3861,3862,3865,3866,3867,3869,3870,3871,3872,3873,3880,3881,3886,3896,3898,3899,3901,3902,3903,3905,3906,3907,3909,3911,3913,3915,3917,3918,3923,3924,3925,3926,3927,3929,3932,3933,3935,3936,3939,3942,3943,3946,3948,3950,3953,3955,3957,3959,3977,3979,3983,3985,4016,4022,4025,4037,4044,4053,4058,4064,4065,4066,4073,4091,4096,4103,4116,4121,4124,4132,4135,4147,4160,4165,4173,4186,4198,4201,4202,4216,4225,4233,4245,4253,4263,4267,4271,4284,4292,4301,4303,4323,4337,4340,4351,4353,4387,4393,4402,4404,4426,4432,4444,4450,4452,4466,4467,4478,4481,4486,4488,4492,4504,4505,4522,4524,4528,4531,4544,4556,4656,4865,4944,4970,5000]);
// у стен Кремля места подобраны руками: дома на соседних улицах, а универмаг — в ГУМе, со стороны площади
const AT = { "kremlin-0": 3937, "kremlin-1": 2093, "kremlin-s0": 3879, "depot-kremlin": 3941, "taxi-kremlin": 3945, "kremlin-2": [213.7, -263.1, 215.4, -265, -0.658, 0.753] };
export function buildMarkers(G, fixed, fixedDistrict = "taganka") {
  const I = G.I, STR = G.STR;
  const norm = (s) => s.toLowerCase().replace(/ё/g, "е");
  const used = new Set();
  const markers = [];
  const spotsBy = DISTRICTS.map(() => []);
  I.spots.forEach((sp, k) => spotsBy[sp[6]]?.push({ k, x: sp[0], z: sp[1], fx: sp[2], fz: sp[3], nx: sp[4], nz: sp[5], d: sp[6], kind: sp[7], lv: sp[8], area: sp[9], addr: sp[10] ? `${STR[sp[11]]}, ${STR[sp[12]]}` : "", h: sp[13] }));
  const seed = (D) => { const d = I.districts.find((x) => x[0] === D.id); return d ? [d[1], d[2]] : [0, 0]; };
  // точки района по удалённости от центра, с небольшим разбросом
  const order = DISTRICTS.map((D, k) => {
    const [sx, sz] = seed(D);
    return spotsBy[k].map((sp) => ({ sp, v: Math.hypot(sp.x - sx, sp.z - sz) + ihash(sp.k, 7) * 120 })).sort((a, b) => a.v - b.v).map((o) => o.sp);
  });
  // закрытый двор меняем на ближайший открытый вход из тех, что другим точкам района не достанутся: остальные остаются где были
  const open = (sp, list, ok) => { if (!SHUT.has(sp.k)) return sp; let b = null, bd = 1e9; for (const q of list.slice(70)) { if (used.has(q.k) || SHUT.has(q.k) || !ok(q)) continue; const d = Math.hypot(q.x - sp.x, q.z - sp.z); if (d < bd) { bd = d; b = q; } } if (b) used.add(b.k); return b || sp; };
  const spotOf = (k) => { const s = I.spots[k]; return { k, x: s[0], z: s[1], fx: s[2], fz: s[3], nx: s[4], nz: s[5], d: s[6], h: s[13], addr: s[10] ? `${STR[s[11]]}, ${STR[s[12]]}` : "" }; };
  const take = (k, ok = () => true) => {
    const list = order[k];
    for (const sp of list) if (!used.has(sp.k) && ok(sp)) { used.add(sp.k); return open(sp, list, ok); }
    for (const sp of list) if (!used.has(sp.k)) { used.add(sp.k); return open(sp, list, () => true); }
    return null;
  };
  const put = (sp, m) => {
    const at = AT[m.id]; if (at) sp = Array.isArray(at) ? { x: at[0], z: at[1], fx: at[2], fz: at[3], nx: at[4], nz: at[5], d: 0, h: 20, addr: "Красная площадь, 3", bare: true } : { ...spotOf(at), d: DI[m.district] };
    if (!sp) return null;
    const mk = { ...m, ...(sp.bare && { bare: true }), x: sp.x, z: sp.z, fx: sp.fx, fz: sp.fz, nx: sp.nx, nz: sp.nz, h: sp.h, addr: sp.addr, d: sp.d, ...(sp.pit && { pit: sp.pit }), ...(sp.door && { door: sp.door }) };
    markers.push(mk);
    return mk;
  };
  // метро: у настоящей станции, на ближайшем тротуаре
  const carE = (e) => e.cl >= 3 && e.cl <= 9;
  const metroAt = (D, k) => {
    for (const nm of METRO_NAMES[D.id] || []) {
      const st0 = I.stations.find((s) => norm(s[0]) === norm(nm)), at = st0 || [0, ...seed(D)], own = (s) => s?.names.some((q) => norm(q) === norm(nm)), far = (q) => Math.hypot(q.x - at[1], q.z - at[2]);
      // лестница вниз со стелой, а если станция спрятана в доме, то дверь с буквой «М»
      const q = (G.under?.p || []).filter((q) => own(q.st) && far(q) < 700).sort((a, b) => far(a) - far(b))[0]; if (q) { const [x, z] = q.at(-1.25, 0); return { k: -1, x, z, fx: q.x, fz: q.z, nx: -q.ux, nz: -q.uz, d: k, kind: 0, h: 6, addr: "", station: nm, pit: q }; }
      const w = (G.under?.doors || []).filter((q) => own(q.st) && far(q) < 700).sort((a, b) => far(a) - far(b))[0]; if (w) return { k: -1, x: w.x, z: w.z, fx: w.fx, fz: w.fz, nx: w.nx, nz: w.nz, d: k, kind: 0, h: w.h, addr: "", station: nm, door: w };
      const st = I.stations.find((s) => norm(s[0]) === norm(nm));
      if (!st) continue;
      const ne = G.nearestEdge(st[1], st[2], carE, 250);
      if (!ne) continue;
      const p = G.along(ne.e, ne.s);
      let nx = -p.dz, nz = p.dx;
      if ((st[1] - p.x) * nx + (st[2] - p.z) * nz < 0) { nx = -nx; nz = -nz; }
      const off = ne.e.w / 2 + 2.2;
      return { k: -1, x: p.x + nx * off, z: p.z + nz * off, fx: p.x + nx * (off + 3), fz: p.z + nz * (off + 3), nx: -nx, nz: -nz, d: k, kind: 0, h: 6, addr: "", station: nm };
    }
    return null;
  };
  const fk = DI[fixedDistrict];
  // сюжетные точки старого района: дом, бизнесы, магазины
  for (const f of fixed) {
    const sp = take(fk, (s) => (f.kind === "home" ? s.kind === 2 : s.kind !== 1));
    put(sp, { kind: f.kind, id: f.id, ref: f.ref || f, district: fixedDistrict });
  }
  DISTRICTS.forEach((D, k) => {
    const W = D.wealth;
    const ms = metroAt(D, k) || take(k);
    put(ms, { kind: "metro", id: "metro-" + D.id, name: (D.mansions ? "Станция " : "Метро ") + (ms?.station || D.metro), district: D.id });
    if (D.id !== "taganka") {
      put(take(k, (s) => s.kind !== 1), { kind: "station", id: "station-" + D.id, name: "Полиция", district: D.id });
      put(take(k, (s) => s.kind !== 1), { kind: "depot", id: "depot-" + D.id, name: "Доставка", district: D.id });
      if (!D.mansions) put(take(k), { kind: "taxi", id: "taxi-" + D.id, name: "Стоянка такси", district: D.id });
    }
    for (const e of EXTRA[D.id] || []) put(take(k), { ...e, id: e.kind, district: D.id });
    (BIZ[D.id] || []).forEach(([name, price, owner, flags], q) => {
      const p = Math.round(price);
      put(take(k, (s) => s.kind !== 1), {
        kind: "biz", id: `${D.id}-${q}`, name, price: p, rate: Math.max(2, Math.round(p / 300)), cap: Math.round(p * 0.7),
        color: BIZ_COLORS[(q * 5 + k) % BIZ_COLORS.length], owner: owner || undefined,
        fence: flags?.includes("fence"), picks: flags?.includes("picks"), cars: flags?.includes("cars"), gamble: flags?.includes("gamble"), district: D.id,
      });
    });
    (SHOP_BY[D.id] || []).forEach((t, q) => {
      const [name, base, rate, goods, aMin, aMax] = SHOP_T[t];
      put(take(k, (s) => s.kind !== 1), { kind: "shop", id: `${D.id}-s${q}`, name, base: Math.round(base * W), rate: Math.round(rate * W), goods: Math.round(goods * W), aMin, aMax,
        color: ["#3f9e4a", "#1fa38a", "#c9a227", "#2b5fa8", "#c44569", "#7a2f4a", "#3f74ff"][t], district: D.id });
    });
    const nh = HOUSES_BY[D.id] || 0;
    for (let q = 0; q < nh; q++) {
      const sp = take(k, (s) => s.kind === 1 || (s.lv <= 4 && s.area >= 120 && s.area <= 2500 && s.kind !== 3));
      if (!sp) break;
      const hv = ihash(sp.k, 3);
      const price = Math.round((D.mansions ? 120000 + hv * 480000 : 20000 + hv * 70000) * (D.mansions ? 1 : W) / 1000) * 1000;
      put(sp, { kind: "house", id: `h-${D.id}-${q}`, name: sp.addr ? `${HOUSE_NAME[D.id]}, ${sp.addr}` : `${HOUSE_NAME[D.id]}, ${q + 1}`, price, rate: Math.round(price / 1300), safe: Math.round(price / 2),
        color: D.palette[q % D.palette.length], district: D.id, big: !!D.mansions });
    }
  });
  // чёрные рынки: подвалы без вывески, по одному на район
  for (const [id, name] of Object.entries(MARKETS)) { const k = DI[id]; put(take(k, (s) => s.kind === 2 || s.kind === 0), { kind: "market", id: "market-" + id, name, district: id }); }
  for (const m of markers) {
    if (!m.ref) m.ref = m;
    const sp = m.kind === "station" && I.spots[STATION_AT[m.district]];
    if (sp) Object.assign(m, { x: sp[2] + sp[4] * 2.3, z: sp[3] + sp[5] * 2.3, fx: sp[2], fz: sp[3], nx: sp[4], nz: sp[5], h: sp[13], addr: sp[10] ? `${STR[sp[11]]}, ${STR[sp[12]]}` : "" });
  }
  return markers;
}

export const FACADES = {
  kremlin: [2, 5], kitay: [5, 1, 2, 6], tverskaya: [2, 5, 3], patriki: [5, 2, 3, 1], presnya: [6, 1, 3, 0], city: [4, 7],
  arbat: [5, 2, 1], khamovniki: [6, 3, 1, 0, 2], yakimanka: [3, 2, 5], zamosk: [5, 1, 2], taganka: [0, 1, 2, 6],
  basman: [6, 1, 5, 2], chistye: [5, 2, 1], meshchansky: [0, 1, 7, 6, 3], rublevka: [3],
};
