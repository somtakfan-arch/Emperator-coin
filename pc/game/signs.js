// Вывески магазинов, боковые панели и синие адресные таблички. Данные из OpenStreetMap: map/g_I_J.txt.
// В центре Москвы вывеска — отдельные объёмные буквы на стене, без щита. Щиты со светом остаются у баров, у части сетей и у точек из игры.
// Все надписи тайла 200×200 м лежат в одной чёрно-белой картинке: где буква, там светло. Цвет приходит из вершин,
// поэтому картинка лёгкая, а край буквы ровный и вблизи.
//
// createSigns(THREE, scene, neon) → { hooks, nearby, update, clear, setOn, setQuality, count, meshes }
import { fetchGz } from "./geo.js";
import { holidays } from "./season.js";

const GROUP = 1600, TILE = 200, SIGN_H = 0.85, PLATE_W = 0.66, PLATE_H = 0.4, AW = 2048, PAD = 3;

// ───────── шрифты вывесок ─────────
// имя → толщина. Файлы лежат в assets/fonts, у каждого кириллица и латиница отдельно
const FACE = { mont: 700, osw: 600, rub: 700, unb: 700, gol: 700, play: 700, yes: 400, for: 400, lob: 400, pac: 400, mar: 400, com: 700, rus: 400, ten: 400, kel: 400, old: 400 };
const CAPS = { osw: 0.02, for: 0.05, ten: 0.09, unb: 0 }; // эти набираем прописными, с разрядкой
const BIG = { mar: 1.3, lob: 1.08, pac: 0.92, osw: 1.14, for: 1.12, kel: 1.08, unb: 0.8, rus: 0.95, old: 1.02, com: 0.96 }; // чтобы на глаз были одного роста
const THIN = { mar: "lob", ten: "mont", for: "play" };
const TYPE = {
  cafe: "com lob osw mont pac unb play", restaurant: "play for yes ten osw mar lob", bar: "osw rus kel unb", pub: "kel yes osw old", nightclub: "unb rus osw", fast_food: "rub rus osw mont unb", cinema: "osw unb mont",
  hotel: "play for ten yes", hostel: "com osw mont", museum: "for play yes", theatre: "for play yes", library: "play for", pharmacy: "mont rub gol", bank: "mont gol rub", bureau_de_change: "mont osw", clinic: "mont com gol", dentist: "com mont gol", veterinary: "com rub", post_office: "mont", fitness: "rus unb osw",
  beauty: "mar ten com play lob", hairdresser: "osw ten com play", cosmetics: "ten for mont", clothes: "ten mont for osw", shoes: "ten mont play", jewelry: "for ten play", watches: "for ten", florist: "lob mar com play", bakery: "lob pac play com", confectionery: "lob pac mar", books: "play for yes", gift: "lob play com", optician: "mont ten gol", furniture: "mont ten osw", antiques: "yes for old play",
  convenience: "rub rus mont", supermarket: "rub rus mont", alcohol: "osw lob yes play", wine: "play for yes", tobacco: "osw kel", mobile_phone: "mont unb gol", electronics: "unb mont gol", computer: "unb gol", outpost: "gol rub", copyshop: "rub osw", dry_cleaning: "com mont", tailor: "mar play ten", travel_agency: "com mont lob", pawnbroker: "rub osw", pet: "com rub", erotic: "lob osw", massage: "mar ten", tattoo: "kel osw", car: "mont osw", car_repair: "rus osw", car_parts: "rus rub", sports: "rus osw unb", fabric: "play lob", seafood: "lob rub", butcher: "rub osw kel",
};
// что это за место: мелко под названием, если из него самого не понятно
const WORD = {
  cafe: ["кафе", /кафе|cafe|café|coffee|кофе|чай/i], restaurant: ["ресторан", /рестора|restaur|трактир|бистро|bistro|кухн|хинкал|суши|пицц|pizz/i], pharmacy: ["аптека", /аптек/i], hotel: ["отель", /отел|hotel|гостиниц/i], hostel: ["хостел", /хостел|hostel/i], clinic: ["медицинский центр", /клиник|clinic|мед|центр|доктор/i], dentist: ["стоматология", /стомат|дент|dent|зуб|улыб/i], veterinary: ["ветклиника", /вет|vet/i], fitness: ["фитнес", /фитн|fit|gym|yoga|йога/i],
  beauty: ["салон красоты", /салон|beauty|студи|красот|nail|ногт|маникюр|барбер|barber/i], hairdresser: ["парикмахерская", /парикмах|barber|барбер|салон|стриж/i], florist: ["цветы", /цвет|flower|флор|flor|букет|роз/i], bakery: ["пекарня", /пекар|хлеб|bake|булоч|выпеч|brot/i], confectionery: ["сладости", /конфет|шокол|мармел|candy|choco|cioc|слад/i], convenience: ["продукты", /продукт|market|маркет|супер/i], alcohol: ["вино и напитки", /вин|wine|алко|напит|bottle/i], wine: ["винотека", /вин|wine|vin/i], clothes: ["одежда", /одежд|fashion|store|shop|jeans|моды/i], shoes: ["обувь", /обув|shoe/i], jewelry: ["ювелирный салон", /ювел|jewel|золот|gold|брилл/i], books: ["книги", /книг|book|букв/i], optician: ["оптика", /опти|очк|och|optic/i], furniture: ["мебель", /мебел|диван|кухн|home|дом/i], electronics: ["электроника", /электр|tech|техн/i], dry_cleaning: ["химчистка", /химч|clean|чист/i], tailor: ["ателье", /ателье|atelier|пошив|шв/i], travel_agency: ["путешествия", /тур|tour|travel|путеш/i], copyshop: ["печать и копии", /копи|copy|печат|print|принт/i], pet: ["зоотовары", /зоо|pet|лап|хвост/i], cosmetics: ["косметика", /космет|cosm|парфюм/i], gift: ["подарки", /подар|gift|сувен/i], pawnbroker: ["ломбард", /ломбард/i], antiques: ["антиквариат", /антик|antiq/i], massage: ["массаж", /массаж|massage|spa|спа/i], optics: null,
};
// у кого сбоку висит панель на кронштейне: доля
const SIDE = { pharmacy: 0.9, bar: 0.55, pub: 0.65, cafe: 0.5, restaurant: 0.35, fast_food: 0.35, bank: 0.35, hotel: 0.45, hostel: 0.4, dentist: 0.4, hairdresser: 0.6, beauty: 0.35, florist: 0.45, bakery: 0.5, alcohol: 0.35, books: 0.45, tailor: 0.4, optician: 0.5, jewelry: 0.3, pawnbroker: 0.4, tattoo: 0.5 };

// фирменные цвета сетей: [похоже на название, фон, текст, шрифт]
const BRANDS = [
  [/пят[её]рочк/i, "#e31e24", "#fff", "rub"], [/вкусвилл/i, "#3aa935", "#fff", "com"], [/^ozon/i, "#005bff", "#fff", "unb"],
  [/wildberries/i, "#a73afd", "#fff", "gol"], [/горздрав/i, "#009a4e", "#fff", "mont"], [/^36,6/, "#e3001b", "#fff", "mont"],
  [/красное\s*&\s*белое/i, "#7a1020", "#fff", "osw"], [/ароматный мир/i, "#1d1d1b", "#e8c46a", "play"], [/магноли/i, "#009640", "#fff", "com"],
  [/винлаб/i, "#6d1730", "#fff", "osw"], [/авито/i, "#00aaff", "#fff", "gol"], [/почта росси/i, "#0055a6", "#fff", "mont"],
  [/сбер/i, "#21a038", "#fff", "mont"], [/сдэк|cdek/i, "#1ab248", "#fff", "rus"], [/ригла/i, "#e30613", "#fff", "mont"], [/^втб/i, "#0a3ea0", "#fff", "mont"],
  [/cofix/i, "#5b2d8e", "#fff", "com"], [/дикси/i, "#f28c00", "#fff", "rub"], [/surf coffee/i, "#111", "#fff", "osw"], [/магнит/i, "#e1251b", "#fff", "rub"],
  [/^мтс/i, "#e30611", "#fff", "mont"], [/яндекс/i, "#fc3f1d", "#fff", "osw"], [/шоколадниц/i, "#4a2617", "#f0c66b", "lob"], [/boxberry/i, "#ed1651", "#fff", "mont"],
  [/rostic/i, "#c8102e", "#fff", "osw"], [/бургер кинг|burger king/i, "#f5ebdc", "#d62300", "rub"], [/перекр[её]сток/i, "#0b7a3e", "#fff", "rub"],
  [/вкусно.*точка/i, "#1e3c2e", "#ffbc0d", "mont"], [/азбука/i, "#14361f", "#fff", "play"], [/правда кофе/i, "#111", "#fff", "osw"], [/дринкит/i, "#ff6900", "#fff", "unb"],
  [/даблби/i, "#111", "#fff", "mont"], [/билайн/i, "#ffd200", "#000", "com"], [/теремок/i, "#a11d21", "#ffe6a8", "lob"], [/альфа/i, "#ef3124", "#fff", "mont"],
  [/додо/i, "#ff6900", "#fff", "rub"], [/subway/i, "#008c15", "#ffc600", "rus"], [/кофемани/i, "#fff", "#111", "ten"], [/^мегафон/i, "#00b956", "#fff", "mont"],
  [/^т2|^tele2/i, "#1f2229", "#fff", "unb"], [/^т-банк|тинькофф/i, "#ffdd2d", "#333", "gol"], [/газпромбанк/i, "#003e7e", "#fff", "mont"],
  [/kfc/i, "#a3080c", "#fff", "rus"], [/макдоналдс|mcdonald/i, "#da291c", "#ffc72c", "mont"], [/starbucks/i, "#00704a", "#fff", "gol"],
  [/zara/i, "#000", "#fff", "for"], [/ашан/i, "#e30613", "#fff", "rub"], [/лента/i, "#003c96", "#ffd400", "rub"], [/ленинградская/i, "#1d3a6b", "#fff", "play"],
];
const KIND = {
  pharmacy: ["#08924c", "#fff"], bank: ["#11336b", "#fff"], cafe: ["#3b2a20", "#f5dcb4"], restaurant: ["#1d1a17", "#e7c77d"],
  bar: ["#121212", "#ff5f9e"], pub: ["#2a1a10", "#f0c060"], nightclub: ["#14001f", "#d870ff"], fast_food: ["#c4281c", "#fff"],
  hotel: ["#10223f", "#e4c77d"], hostel: ["#2b5a7a", "#fff"], museum: ["#5a1d22", "#f1dfb0"], theatre: ["#5a1d22", "#f1dfb0"],
  cinema: ["#1b1b2e", "#ffcc33"], clinic: ["#ffffff", "#0077c8"], dentist: ["#ffffff", "#0aa0b5"], post_office: ["#0055a6", "#fff"],
  fitness: ["#111", "#c6ff00"], bureau_de_change: ["#0d3b2e", "#ffd45c"], "shop:beauty": ["#f6d7e2", "#7a2448"],
  "shop:hairdresser": ["#f6d7e2", "#7a2448"], "shop:clothes": ["#f4f1ec", "#111"], "shop:shoes": ["#f4f1ec", "#111"],
  "shop:convenience": ["#1f6e3a", "#fff"], "shop:supermarket": ["#1f6e3a", "#fff"], "shop:alcohol": ["#5a1424", "#fff"],
  "shop:florist": ["#e9f3e4", "#2f6b2a"], "shop:bakery": ["#f3e2c4", "#6b3a1a"], "shop:jewelry": ["#111", "#e6c76f"],
  "shop:books": ["#28406a", "#fff"], "shop:mobile_phone": ["#1b1f2a", "#fff"], "shop:optician": ["#fff", "#1c4f9c"],
};
export function look(kind, name) {
  for (const [re, bg, fg] of BRANDS) if (re.test(name)) return [bg, fg];
  return KIND[kind] || (kind.startsWith("shop:") ? ["#26323a", "#fff"] : ["#2a2a2e", "#fff"]);
}

// неон по роду заведения; у остальных — не у каждого и попроще. У объёмных букв свет их же цвета
const NEON = { bar: "pink", pub: "orange", nightclub: "violet", cafe: "warm", restaurant: "warm", fast_food: "red", cinema: "blue", hotel: "warm", "shop:alcohol": "red", "shop:beauty": "pink", "shop:hairdresser": "pink", pharmacy: "green", fitness: "green", "shop:mobile_phone": "blue", "shop:electronics": "blue", "shop:florist": "green", "shop:jewelry": "white", theatre: "red" };
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
export const neonOf = (r) => { if (r.nc !== undefined) return r.nc; const h = hash(r.x, r.z); if (NEON[r.kind]) return h < 0.8 ? NEON[r.kind] : "white"; return h < 0.3 ? ["cyan", "pink", "warm", "red", "blue", "violet"][Math.floor(h * 20)] : null; };
const BOXY = { bar: 0.72, pub: 0.6, nightclub: 0.85, cinema: 0.6, fast_food: 0.35, "shop:outpost": 0.5, "shop:convenience": 0.35, "shop:supermarket": 0.3, "shop:tobacco": 0.6, "shop:pawnbroker": 0.5 }; // доля щитов, у остальных 0.14
const HUES = [["red", 0], ["orange", 0.05], ["warm", 0.11], ["green", 0.34], ["cyan", 0.52], ["blue", 0.61], ["violet", 0.76], ["pink", 0.92], ["red", 1]];

export function createSigns(THREE, scene, neon) {
  const hooks = { ready: () => true, place() {}, gone() {}, extra: () => [], icon: () => null }, came = new Set(); // city.js: витрины под вывесками ставит stucco.js
  const tubeM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const U = { uLit: { value: 0 }, uT: { value: 0 } }, tint = new THREE.Color(), LC = new Map();
  const lin = (c) => { let v = LC.get(c); if (!v) { tint.set(c); LC.set(c, (v = [tint.r, tint.g, tint.b])); } return v; }, lum = (v) => v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722, contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const groups = new Map(); // "i,j" → Promise | массив записей по тайлам
  const byTile = new Map(); // "ti,tj" → записи
  const built = new Map(); // "ti,tj" → { mesh, letters, tex }
  let K = 104, SHELL = 5; // точек на метр и слоёв в толщине буквы

  const EDGE = new Set(["4,2", "4,3"]), have = (i, j) => (i >= -5 && i <= 3 && j >= -4 && j <= 3 && !(i > 3)) || EDGE.has(i + "," + j); // дальше вывесок на карте нет, файл не просим
  function loadGroup(gi, gj) {
    const k = gi + "," + gj;
    if (groups.has(k) || !have(gi, gj)) return;
    groups.set(k, fetchGz(`map/g_${gi}_${gj}.txt`).then((buf) => {
      const text = new TextDecoder().decode(buf);
      for (const l of text.split("\n")) {
        const f = l.split("|");
        if (f.length < 6) continue;
        const x = +f[1], z = +f[2], tk = Math.floor(x / TILE) + "," + Math.floor(z / TILE);
        const rec = f[0] === "S" ? { s: 1, x, z, a: +f[3], w: +f[4], kind: f[5], name: f.slice(6).join("|") } : { s: 0, x, z, a: +f[3], street: f[4], num: f[5] };
        if (!byTile.has(tk)) byTile.set(tk, []);
        byTile.get(tk).push(rec);
      }
    }).catch(() => {}).finally(() => came.add(k)));
  }

  // ───────── шрифты ─────────
  let fonts = false; const PART = { cyr: "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116", lat: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212" };
  Promise.allSettled(Object.keys(FACE).flatMap((f) => ["cyr", "lat"].map((s) => new FontFace("sign-" + f, `url(/assets/fonts/${f}-${s}.woff2)`, { weight: String(FACE[f]), unicodeRange: PART[s] }).load().then((x) => document.fonts.add(x))))).then(() => { fonts = true; hooks.chores?.add("шрифты вывесок", 0.9, (function* () { for (const f in FACE) { wide("Ёлка №1 Shop", f, 0); yield "шрифт"; } })()); });
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const font = (g, f, px, ls) => { g.font = `${FACE[f]} ${px.toFixed(1)}px "sign-${f}", "Golos Text", "Segoe UI", sans-serif`; g.letterSpacing = (ls * px).toFixed(2) + "px"; };
  const wide = (t, f, ls) => { font(pen, f, 100, ls); return pen.measureText(t).width / 100; };

  // ───────── какая вывеска ─────────
  const short = (kind) => (kind.startsWith("shop:") ? kind.slice(5) : kind);
  function style(r) {
    const h = hash(r.x * 1.31, r.z * 0.77), k = short(r.kind), B = BRANDS.find((b) => b[0].test(r.name)), T = (TYPE[k] || "mont osw rub gol com play ten").split(" ");
    r.let = !r.mk && !r.col && hash(r.z, r.x) >= (BOXY[r.kind] ?? 0.14); r.face = B ? B[3] : r.mk ? "gol" : T[Math.floor(h * T.length)]; if (!r.let && THIN[r.face]) r.face = THIN[r.face]; // на щите тонкие буквы не читаются
    const W = WORD[k]; r.sub = W && !r.mk && !W[1].test(r.name) && (k === "pharmacy" || (!B && hash(r.x * 0.37, r.z * 1.9) < 0.62)) ? W[0] : "";
  }
  // как ляжет надпись: одна или две строки, под ними мелко, что это за место. В метрах
  function lay(r) {
    const f = r.face, cap = f in CAPS, ls = CAPS[f] ?? 0.004, name = cap ? r.name.toUpperCase() : r.name, room = r.let ? Math.max(0.3, r.hl ?? 0.8) : 0.7, max = Math.max(0.7, Math.min(r.w, 9.6) - (r.let ? 0.1 : 0.4)), sub = r.sub && room > 0.62, big = Math.min((r.let ? 0.62 : 0.5) * (BIG[f] || 1) * (cap ? 0.84 : 1), (room - (sub ? 0.24 : 0)) * 1.12);
    let rows = [name], s = Math.min(big, max / wide(name, f, ls));
    if (s < big * 0.6 && /\s/.test(name.trim())) { const W = name.trim().split(/\s+/); let best = null; for (let i = 1; i < W.length; i++) { const a = W.slice(0, i).join(" "), b = W.slice(i).join(" "), q = Math.min(big * 0.6, max / Math.max(wide(a, f, ls), wide(b, f, ls))); if (!best || q > best[0]) best = [q, a, b]; } if (best[0] > s * 1.12) { s = best[0]; rows = best.slice(1); } }
    if (s < 0.15) { s = 0.15; rows = rows.map((t) => { if (wide(t, f, ls) * s <= max) return t; while (t.length > 3 && wide(t + "…", f, ls) * s > max) t = t.slice(0, -1).trimEnd(); return t + "…"; }); }
    const L = rows.map((t) => [t, f, s, ls]); if (sub && rows.length === 1 && s > 0.24) L.push([r.sub.toUpperCase(), "mont", Math.min(0.15, (max * 0.9) / wide(r.sub.toUpperCase(), "mont", 0.14)), 0.14]);
    let y = 0, w = 0; const D = []; L.forEach(([t, f, s, ls], i) => { font(pen, f, s * 100, ls); pen.textAlign = "center"; const m = pen.measureText(t), up = m.actualBoundingBoxAscent / 100, dn = Math.max(0, m.actualBoundingBoxDescent / 100); if (i) y += L.length > rows.length && i === L.length - 1 ? 0.09 : 0.05; D.push([t, f, s, ls, y + up]); y += up + dn; w = Math.max(w, 2 * Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight) / 100); });
    return { w, h: y, draw(g, x, y0, W) { g.textAlign = "center"; for (const [t, f, s, ls, b] of D) { font(g, f, s * K, ls); g.fillText(t, x + W / 2 + (ls * s * K) / 2, y0 + PAD + b * K); } } };
  }
  // московская табличка: белая рамка, сверху улица, ниже крупный номер
  function plate(r) {
    return { w: PLATE_W, h: PLATE_H, k: 1.9, draw(g, x, y, W, H) {
      const q = K * 1.9, fit = (t, w, size, max) => { font(g, "gol", 100, 0); const l = g.measureText(t).width / 100; font(g, "gol", Math.min(size, max / l), 0); }; g.textAlign = "center";
      g.fillRect(x + PAD, y + PAD, W - PAD * 2, H - PAD * 2); g.fillStyle = "#000"; const e = 0.022 * q; g.fillRect(x + PAD + e, y + PAD + e, W - PAD * 2 - e * 2, H - PAD * 2 - e * 2); g.fillStyle = "#fff";
      fit(r.street, W, 0.088 * q, W - PAD * 2 - 0.07 * q); g.fillText(r.street, x + W / 2, y + PAD + 0.125 * q); fit(r.num, W, 0.2 * q, W - PAD * 2 - 0.07 * q); g.fillText(r.num, x + W / 2, y + PAD + 0.32 * q);
    } };
  }
  const BR = 0.56; // сторона боковой панели
  function badge(r) {
    const P = hooks.icon(r.kind); return { w: BR, h: BR, draw(g, x, y, W, H) {
      const c = x + W / 2, d = y + H / 2; if (P) { const s = (BR * 0.62 * K) / 24; g.save(); g.translate(c - 12 * s, d - 12 * s); g.scale(s, s); g.fill(P, "evenodd"); g.restore(); return; }
      const t = [...r.name.replace(/[«»"'()\s]/g, "")][0]?.toUpperCase() || "•"; font(g, r.face, 0.42 * K, 0); g.textAlign = "center"; const m = g.measureText(t); g.fillText(t, c, d + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); } };
  }

  // ───────── материал: щиты сплошные, буквы прозрачные вокруг ─────────
  function material(letters) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(letters ? { transparent: true, depthWrite: false } : {}) }); m.userData.map = { value: null };
    m.customProgramCacheKey = () => "sign3";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.tA = m.userData.map; sh.uniforms.uLit = U.uLit; sh.uniforms.uT = U.uT;
      const v = "varying vec3 vA, vB; varying vec2 vK, vT; varying vec4 vR; uniform float uLit, uT;";
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nattribute vec3 aA, aB; attribute vec2 aK; attribute vec4 aR; ${v}`).replace("#include <begin_vertex>", "#include <begin_vertex>\nvA = aA; vB = aB; vK = aK; vT = uv; vR = aR;").replace("#include <fog_vertex>", "#include <fog_vertex>\nif (aK.x > 2.5 && aK.x < 3.5 && uLit < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\n${v} uniform sampler2D tA; vec3 signE;`)
        // вид: 0 щит, 1 буква спереди, 2 бок буквы, 3 свет на стене, 5 мигающий крест
        .replace("#include <map_fragment>", `bool wash = vK.x > 2.5 && vK.x < 3.5; vec2 tq = clamp(vT, vR.xy, vR.zw); float raw = texture2D(tA, tq).r, fw = clamp(fwidth(raw) * 0.75, 0.03, 0.5); vec2 tp = fwidth(vT) * vec2(textureSize(tA, 0));
          float cv = mix(smoothstep(0.5 - fw, 0.5 + fw, raw), min(1.0, raw * 1.3), clamp(max(tp.x, tp.y) * 1.6 - 0.9, 0.0, 1.0)); // издали тонкие штрихи не рвутся
          if (wash) { vec2 q = max(abs(vT) - vB.xy, 0.0); diffuseColor = vec4(vec3(0.0), exp(-dot(q, q) * 13.0) * uLit * vK.y); signE = vA; }
          else if (vK.x > 0.5 && vK.x < 2.5) { diffuseColor = vec4(vA, cv); signE = vA * vK.y; }
          else { diffuseColor = vec4(mix(vA, vB, cv), 1.0); signE = diffuseColor.rgb * vK.y; if (vK.x > 4.5) signE *= 0.35 + 0.65 * step(0.42, fract(uT * 0.62 + vR.x * 7.0)); }`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += signE * uLit * 1.45;");
    };
    return m;
  }
  const spare = []; // материалы не выбрасываем: иначе программа видеокарты собиралась бы заново
  const pair = () => spare.pop() || [material(false), material(true)];

  // ───────── сборка ─────────
  const bag = () => ({ p: [], n: [], u: [], a: [], b: [], k: [], r: [], i: [], q: 0 });
  function quad(o, c, nx, ny, nz, u, A, B, kind, glow, r = u) { const { p, n, a, b, k, i } = o, q = o.q; for (const v of c) p.push(v); for (let j = 0; j < 4; j++) { n.push(nx, ny, nz); a.push(A[0], A[1], A[2]); b.push(B[0], B[1], B[2]); k.push(kind, glow); o.r.push(r[0], r[1], r[2], r[3]); } o.u.push(u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]); i.push(q, q + 1, q + 2, q, q + 2, q + 3); o.q += 4; }
  const face = (x, y, z, nx, nz, hw, hh) => { const rx = nz * hw, rz = -nx * hw; return [x - rx, y - hh, z - rz, x + rx, y - hh, z + rz, x + rx, y + hh, z + rz, x - rx, y + hh, z - rz]; };
  function geo(o) {
    const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F("position", o.p, 3); F("normal", o.n, 3); F("uv", o.u, 2); F("aA", o.a, 3); F("aB", o.b, 3); F("aK", o.k, 2); F("aR", o.r, 4); g.setIndex(o.i); g.computeBoundingSphere(); return g;
  }
  // цвет букв: фирменный, если виден на этой стене, иначе светлый или тёмный
  function letterColor(r) {
    const [bg, fg] = look(r.kind, r.name).map(lin), wall = r.hit?.[0]?.col ? lum(r.hit[0].col) : 0.4, h = hash(r.x * 0.91, r.z * 0.53), brand = BRANDS.some((b) => b[0].test(r.name)), C = brand ? [bg, fg] : h < 0.2 ? [lin("#f4efe6"), lin("#1b1b1d")] : h < 0.32 ? [lin("#b98d3e"), bg, fg] : [bg, fg];
    let best = null; for (const [i, c] of [...C, lin("#f6f2ea"), lin("#202124")].entries()) { const q = contrast(lum(c), wall) * (i === 0 ? 1.6 : i < C.length ? 1.2 : 0.8); if (i === 0 && contrast(lum(c), wall) > 2.6) return c; if (!best || q > best[0]) best = [q, c]; } return best[1];
  }
  const HSL = {};
  function light(c) { tint.setRGB(c[0], c[1], c[2]).getHSL(HSL); if (HSL.s < 0.35 || HSL.l < 0.03) return lum(c) > 0.3 ? "white" : "warm"; let b = "warm", d = 9; for (const [n, h] of HUES) { const q = Math.abs(HSL.h - h); if (q < d) { d = q; b = n; } } return b; }

  // квартал вывесок рисуется до тридцати миллисекунд, поэтому по кусочкам: одна надпись, один шаг (chores.js)
  function* build(tk) {
    let whole = false, tex = null; try {
    const all = [...hooks.extra(tk), ...(byTile.get(tk) || [])];
    if (!all.length) { whole = true; return null; }
    for (const r of all) if (r.s && !r.d) style(r);
    yield; hooks.place(tk, all, look); yield; const recs = all.filter((r) => !r.hide && !r.d);
    // все картинки: сначала крупные, полками
    const items = [], item = (o) => { const k = K * (o.k || 1); o.W = Math.min(AW, Math.ceil(o.w * k) + PAD * 2); o.H = Math.ceil(o.h * k) + PAD * 2; items.push(o); return o; }, T = [], S2 = new Map();
    for (const r of recs) { T.push(item(r.s ? lay(r) : plate(r))); if (r.s) yield; }
    for (const r of recs) if (r.s && !r.mk && r.hit && hash(r.x * 2.7, r.z * 1.13) < (SIDE[short(r.kind)] ?? 0.2)) { // боковая панель: сбоку от вывески, где на стене свободно
      const [w, s] = r.hit, half = (r.vit ? r.hw : r.w / 2) + 0.36; for (const g of hash(r.x, r.z * 3) < 0.5 ? [1, -1] : [-1, 1]) { const at = s + g * half; if (at < 0.5 || at > w.l - 0.5 || recs.some((o) => o !== r && o.s && ((o.hit?.[0] === w && Math.abs(o.hit[1] - at) < (o.vit ? o.hw : o.w / 2) + 0.3) || (o.mk && Math.hypot(o.x - (w.ax + ((w.bx - w.ax) * at) / w.l), o.z - (w.az + ((w.bz - w.az) * at) / w.l)) < o.w / 2 + 0.6)))) continue; S2.set(r, [w.ax + ((w.bx - w.ax) * at) / w.l, w.az + ((w.bz - w.az) * at) / w.l, item(badge(r))]); break; }
    }
    let x = 12, y = 0, rowH = 10; for (const o of [...items].sort((a, b) => b.H - a.H)) { if (x + o.W > AW) { x = 0; y += rowH; rowH = 0; } o.x = x; o.y = y; x += o.W; rowH = Math.max(rowH, o.H); }
    const H = Math.min(4096, Math.max(16, y + rowH)), cv = document.createElement("canvas"); cv.width = AW; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true, alpha: false }); g.fillStyle = "#000"; g.fillRect(0, 0, AW, H); g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; yield;
    // браузер копит рисование и делает всё разом, когда холст читают. Читаем точку после каждой надписи, тогда и рисует он понемногу
    for (const o of items) if (o.y + o.H <= H) { o.draw(g, o.x, o.y, o.W, o.H); g.getImageData(o.x, o.y, 1, 1); yield "надпись"; } else o.off = true;
    const box = (o) => [(o.x + 0.5) / AW, 1 - (o.y + o.H - 0.5) / H, (o.x + o.W - 0.5) / AW, 1 - (o.y + 0.5) / H], none = [4 / AW, 1 - 4 / H, 5 / AW, 1 - 3 / H];
    const O = bag(), L = bag(), S = neon.strings(), tp = [], tc = [], ti = [], party = holidays();
    // трубка вокруг щита: четыре тонких бруска лицом наружу
    const tube = (r, w, h, yc, c) => {
      const nx = Math.sin(r.a), nz = Math.cos(r.a), ux = Math.cos(r.a), uz = -Math.sin(r.a), o = 0.19, t = 0.035;
      const P = (u, y) => [r.x + ux * u + nx * o, y, r.z + uz * u + nz * o];
      const bar = (u0, y0, u1, y1) => { const k = tp.length / 3; tp.push(...P(u0, y0), ...P(u1, y0), ...P(u1, y1), ...P(u0, y1)); for (let i = 0; i < 4; i++) tc.push(...c); ti.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const a = w / 2 + 0.06, b = h / 2 + 0.06;
      bar(-a, yc + b - t, a, yc + b + t); bar(-a, yc - b - t, a, yc - b + t); bar(-a - t, yc - b, -a + t, yc + b); bar(a - t, yc - b, a + t, yc + b);
    };
    // новогодняя бахрома висит под вывеской, над стеклом: поверх букв она мешала читать
    const skirt = (r, y, c) => { if (!party || r.awn) return; const h = r.vit ? r.hw : r.w / 2, t = r.vit ? Math.min(y, (r.y || 3.45) - 0.49) : y, e = (u) => [r.x + Math.cos(r.a) * u + Math.sin(r.a) * 0.2, t, r.z - Math.sin(r.a) * u + Math.cos(r.a) * 0.2]; S.fringe(e(-h + 0.1), e(h - 0.1), { c, step: 0.21, dy: 0.105, s: 0.042 }); };
    const one = (r, i) => {
      const o = T[i]; if (o.off) return; const nx = Math.sin(r.a), nz = Math.cos(r.a), ux = nz, uz = -nx, at = (off) => [r.x + nx * off, r.z + nz * off];
      if (!r.s) { const [px, pz] = at(0.05); quad(O, face(px, r.y || 2.6, pz, nx, nz, PLATE_W / 2, PLATE_H / 2), nx, 0, nz, [(o.x + PAD) / AW, 1 - (o.y + o.H - PAD) / H, (o.x + o.W - PAD) / AW, 1 - (o.y + PAD) / H], lin("#1c4796"), lin("#ffffff"), 0, 0.42); return; }
      const [bg, fg] = (r.col || look(r.kind, r.name)).map(lin), uv = box(o), hh = hash(r.z, r.x), hw = o.W / K / 2, hb = o.H / K / 2; let sign = [bg, fg];
      if (r.let) {
        const c = letterColor(r), dark = lum(c) < 0.035, yc = r.yl ?? r.y ?? 3.45, side = dark ? [0.13, 0.13, 0.135] : c.map((v) => v * 0.5 + 0.008), depth = o.h > 0.34 ? 0.085 : 0.06, wash = dark ? [0.95, 0.72, 0.42] : c.map((v) => v * 0.85 + 0.05); sign = lum(c) > 0.32 ? [lin("#26282c"), c] : [c, lin("#f6f2ea")];
        { const [px, pz] = at(0.02), a = o.w / 2, b = o.h / 2; quad(L, face(px, yc, pz, nx, nz, a + 0.6, b + 0.55), nx, 0, nz, [-a - 0.6, -b - 0.55, a + 0.6, b + 0.55], wash, [a, b, 0], 3, dark ? 0.5 : 0.34); }
        for (let k = 0; k <= SHELL; k++) { const [px, pz] = at(0.04 + (depth * k) / SHELL), f = face(px, yc, pz, nx, nz, hw, hb), end = k === SHELL; quad(L, f, nx, 0, nz, [o.x / AW, 1 - (o.y + o.H) / H, (o.x + o.W) / AW, 1 - o.y / H], end ? c : side, c, end ? 1 : 2, end ? (dark ? 0 : 1) : dark ? 0.2 : 0.5, uv); }
        r.nc = hh > 0.42 ? light(dark ? [1, 0.8, 0.5] : c) : null;
        if (hh > 0.55) skirt(r, yc - hb - 0.06, hh > 0.85 ? "white" : "warm");
      } else {
        // ночью светлый щит светит слабее тёмного: иначе белое поле слепит и буквы на нём сереют
        const w = r.mk || r.hit || r.w < 9.6 ? r.w : 9.6, yc = r.y || 3.45, dy = yc - 3.45, lb = lum(bg), nk = 1 - 0.6 * Math.max(0, Math.min(1, (lb - 0.3) / 0.35)), [px, pz] = at(0.15), cu = (o.x + o.W / 2) / AW, cw = 1 - (o.y + o.H / 2) / H, du = ((w / 2) * K) / AW, dv = ((SIGN_H / 2) * K) / H;
        quad(O, face(px, yc, pz, nx, nz, w / 2, SIGN_H / 2), nx, 0, nz, [cu - du, cw - dv, cu + du, cw + dv], bg, fg, 0, nk, uv);
        const c = neonOf(r), ex = (u, y, o) => [r.x + ux * u + nx * o, y, r.z + uz * u + nz * o];
        if (c && hh < 0.75) tube(r, w, SIGN_H, yc, neon.COL[c]);
        if (hh > 0.45) skirt(r, yc - SIGN_H / 2 - 0.04, hh > 0.8 ? "cyan" : hh > 0.62 ? "warm" : "white");
        else if (hh > 0.2) S.line(ex(-w / 2 - 0.8, 4.25 + dy, 0.26), ex(w / 2 + 0.8, 4.25 + dy, 0.26), { c: "warm", step: 0.3, sag: 0.12, s: 0.07 });
      }
      const b = S2.get(r); if (!b || b[2].off) return;
      // панель на кронштейне: видна, когда идёшь вдоль дома
      const [bx, bz, q] = b, cross = r.kind === "pharmacy", [A, B] = cross ? [lin("#0b2616"), lin("#2ee67a")] : sign, d = BR / 2, cx = bx + nx * (0.17 + d), cz = bz + nz * (0.17 + d), y0 = 3.1, th = 0.05, g2 = box(q), glow = cross ? 1.3 : lum(A) > 0.3 ? 0.4 : 0.85, kind = cross ? 5 : 0, rim = A.map((v) => v * 0.6 + 0.01), metal = [0.05, 0.052, 0.056];
      for (const s of [1, -1]) quad(O, face(cx + ux * s * th, y0, cz + uz * s * th, ux * s, uz * s, d, d), ux * s, 0, uz * s, g2, A, B, kind, glow);
      { const F = (s) => [cx + nx * d * s, cz + nz * d * s], [fx, fz] = F(1), [kx, kz] = F(-1); quad(O, face(fx, y0, fz, nx, nz, th, d), nx, 0, nz, none, rim, rim, 0, 0.25); quad(O, face(kx, y0, kz, -nx, -nz, th, d), -nx, 0, -nz, none, rim, rim, 0, 0); for (const s of [1, -1]) { const y = y0 + s * d, a = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, v]) => [cx + ux * th * e + nx * d * v * -s, y, cz + uz * th * e + nz * d * v * -s]); quad(O, a.flat(), 0, s, 0, none, rim, rim, 0, 0); } }
      for (const s of [0.2, -0.2]) for (const e of [1, -1]) quad(O, face(bx + nx * 0.085 + ux * e * 0.015, y0 + s, bz + nz * 0.085 + uz * e * 0.015, ux * e, uz * e, 0.095, 0.015), ux * e, 0, uz * e, none, metal, metal, 0, 0);
    };
    for (let i = 0; i < recs.length; i++) { one(recs[i], i); if (i % 4 === 3) yield; }
    if (!O.q && !L.q) { whole = true; return null; }
    // картинка чёрно-белая: видеокарте отдаём один канал, полосами. Целиком браузер переводил холст в серое за 5–7 мс
    const px = new Uint8Array(AW * H); for (let y0 = 0; y0 < H; y0 += 96) { const h = Math.min(96, H - y0), a = g.getImageData(0, y0, AW, h).data; for (let y = 0, q = 0; y < h; y++) for (let x = 0, o = (H - 1 - y0 - y) * AW; x < AW; x++, q += 4) px[o + x] = a[q]; yield "картинка"; }
    cv.width = cv.height = 1; tex = new THREE.DataTexture(px, AW, H, THREE.RedFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.onUpdate = () => { tex.onUpdate = null; tex.image.data = null; }; tex.needsUpdate = true; hooks.upload?.(tex); yield;
    const go = O.q ? geo(O) : null; yield; const gl = L.q ? geo(L) : null; yield; const extra = []; const pts = S.build(); if (pts) extra.push(pts);
    if (ti.length) { const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeBoundingSphere(); extra.push(new THREE.Mesh(tg, tubeM)); }
    yield; // дальше без остановок: на улице вывески появляются все сразу
    const mats = pair(); for (const m of mats) m.userData.map.value = tex;
    const mk = (g, m, order) => { const q = new THREE.Mesh(g || new THREE.BufferGeometry(), m); q.renderOrder = order; q.receiveShadow = true; q.visible = !!g; q.matrixAutoUpdate = false; if (g) scene.add(q); return q; }, mesh = mk(go, mats[0], 1), letters = mk(gl, mats[1], 2);
    for (const e of extra) scene.add(e);
    whole = true; return { mesh, letters, tex, mats, extra };
    } finally { if (!whole) { hooks.gone(tk); tex?.dispose(); } } // уехали раньше, чем дорисовали
  }

  function drop(tk) {
    const b = built.get(tk);
    built.delete(tk); hooks.gone(tk);
    if (!b) return;
    for (const e of b.extra) { scene.remove(e); e.geometry.dispose(); }
    for (const m of [b.mesh, b.letters]) { scene.remove(m); m.geometry.dispose(); } b.tex.dispose(); for (const m of b.mats) m.userData.map.value = null; spare.push(b.mats);
  }

  let tick = 0;
  // раз в полсекунды: подгружаем данные и строим надписи в радиусе одного тайла от игрока
  function update(px, pz) {
    tubeM.color.setScalar(0.18 + neon.lit * 2.4); U.uLit.value = Math.min(1, neon.lit); U.uT.value = (performance.now() / 1000) % 1000;
    if (--tick > 0 || !fonts) return;
    tick = 15;
    const gi = Math.floor(px / GROUP), gj = Math.floor(pz / GROUP);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const cx = (gi + a) * GROUP, cz = (gj + b) * GROUP;
      if (Math.abs(px - Math.max(cx, Math.min(cx + GROUP, px))) < 400 && Math.abs(pz - Math.max(cz, Math.min(cz + GROUP, pz))) < 400) loadGroup(gi + a, gj + b);
    }
    const ti = Math.floor(px / TILE), tj = Math.floor(pz / TILE);
    // свой тайл первым, потом соседние
    const want = new Set();
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) want.add((ti + a) + "," + (tj + b));
    for (const tk of [...built.keys()]) if (!want.has(tk)) {
      const [i, j] = tk.split(",").map(Number);
      if (Math.abs(i - ti) > 2 || Math.abs(j - tj) > 2) drop(tk);
    }
    let budget = 1;
    for (const tk of want) {
      if (built.has(tk) || budget <= 0 || hooks.chores.has("вывески " + tk) || !hooks.ready(tk)) continue; const [gx, gz] = tk.split(",").map((q) => Math.floor((+q * TILE) / GROUP)); if (have(gx, gz) && !came.has(gx + "," + gz)) { loadGroup(gx, gz); continue; } if (!byTile.has(tk) && !hooks.extra(tk).length) continue;
      budget--; hooks.chores.add("вывески " + tk, 1, build(tk), (nb) => { if (nb && !shown) show(nb, false); built.set(tk, nb); tick = Math.min(tick, 5); }); // есть ещё что строить: не ждём полсекунды
    }
    hooks.chores.drop((j) => j.key.startsWith("вывески ") && !want.has(j.key.slice(8)));
  }
  function clear() { hooks.chores.drop((j) => j.key.startsWith("вывески ")); for (const tk of [...built.keys()]) drop(tk); tick = 0; }
  let shown = true; const show = (b, v) => { for (const m of [b.mesh, b.letters, ...b.extra]) m.visible = v; };
  function setOn(v) { shown = v; for (const b of built.values()) if (b) show(b, v); }
  // чёткость букв под видеокарту: 0 — низко, 1 — средне, 2 — высоко
  function setQuality(q) { const k = [44, 76, 104][q] || 104; if (k === K) return; K = k; SHELL = [2, 3, 5][q] || 5; clear(); }
  // вывески магазинов рядом с точкой
  function nearby(x, z, r) {
    const out = [];
    for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++) for (let j = Math.floor((z - r) / TILE); j <= Math.floor((z + r) / TILE); j++)
      for (const q of byTile.get(i + "," + j) || []) if (q.s && !q.hide && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) out.push(q);
    return out;
  }
  // образцы щита, букв и трубок: шейдеры собираются заранее, до первой вывески
  function samples() { const g = new THREE.Group(), q = new THREE.PlaneGeometry(0.1, 0.1); for (const m of [...pair(), tubeM]) g.add(new THREE.Mesh(q, m)); g.visible = false; g.userData.still = true; return g; }
  return { samples, hooks, nearby, update, clear, setOn, setQuality, get count() { return built.size; }, get meshes() { return [...built.values()].filter(Boolean).flatMap((b) => [b.mesh, b.letters]); } };
}
