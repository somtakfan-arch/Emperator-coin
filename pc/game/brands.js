// Фирменный вид вещей: у каждого из ста брендов свой знак, надписи, большой принт и узор (рисует pc/tools/people/brands),
// а здесь из них собирается вид каждой вещи: где принт, где вставки другого цвета, какой узор на ткани, вышивка это или фольга.
// Вид вещи — строка в таблице tLook. В шейдере людей по номеру строки ткань красится на лету (WEAR), отдельных картинок на вещь нет.
import { BRANDS, hash } from "./fashion.js";
import { PAL } from "./brandpal.js";

const BASE = "/assets/people/brand/", PW = 32, LW = 512, LAYERS = 40, TAU = Math.PI * 2;
export const HOUSE = 100; // сотый знак — сама «Хапуга»: в её худи начинают игру
export const MINE = 101; // бренд самого игрока: название и цвет он придумывает в телефоне
let my = null;
const NB = MINE + 1, HOUSE_PAL = { bg: "#15161a", a: "#c6ff2e", b: "#f1ede2", c: "#6c727c", f: 3 };
const pal = (b) => PAL[b] || (b === MINE && my?.pal) || HOUSE_PAL;
const FIRST = []; { let n = 1; for (const b of BRANDS) { FIRST[b.id] = n; n += b.items.length; } FIRST[HOUSE] = n; FIRST[MINE] = n + 16; }
const TOTAL = FIRST[MINE] + 16; // по шестнадцать своих строк у «Хапуги» и у бренда игрока
const num = (it) => FIRST[it.brand] + +it.id.split("-")[1];
export const kindOf = (it) => it.name.split(",")[0];

// ───────── цвет ─────────
const s2l = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), l2s = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const lin = (h) => [1, 3, 5].map((i) => s2l(parseInt(h.slice(i, i + 2), 16) / 255));
const lab = ([r, g, b]) => { const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.6300 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const unlab = ([L, a, b]) => { const l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3; return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map((v) => Math.max(0, Math.min(1, v))); };
const gap = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.6, (p[2] - q[2]) * 1.6); };
const tone = (c, d) => { const p = lab(c); return unlab([Math.max(0.12, Math.min(0.97, p[0] + d)), p[1] * 0.96, p[2] * 0.96]); }; // темнее или светлее в тот же цвет
const INKS = ["#f3f0e8", "#141517"].map(lin);
const best = (L, from, need) => { let r = L[0], m = -1; for (const c of L) { let k = 9; for (let i = 0; i < from.length; i++) k = Math.min(k, gap(c, from[i]) / need[i]); if (k >= 1) return c; if (k > m) { m = k; r = c; } } return r; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// куски листа бренда, пиксели
const ART = { big: [0, 0, 256, 256], word: [256, 0, 256, 64], mark: [256, 64, 128, 128], tag: [384, 64, 128, 128], line: [256, 192, 256, 64] };
const F = 0, B = 1, L = 2, R = 3; // перед, спина, левый бок или рукав, правый

// ───────── вид вещи ─────────
// Размеры даны по мужской фигуре в метрах. Женская ниже и уже: пересчёт в fit()
function look(it, female) {
  const b = it.brand, n = num(it), P = pal(b), base = lin(it.color), t = kindOf(it), T = BRANDS[b] || { tier: 3, style: "street", items: [it] }, die = (k) => hash(n * 7 + 3, k * 13 + 5), pick = (a, k) => a[Math.floor(die(k) * a.length)];
  // какая это по счёту вещь такого типа у бренда: соседние вещи не повторяют друг друга
  let turn = 0; for (const q of T.items) { if (q === it) break; if (kindOf(q) === t) turn++; } turn += b;
  const inks = [P.a, P.b, P.c, P.bg].map(lin), lux = T.tier >= 4, d = { b, kind: { pants: 1, shoes: 2, hat: 3 }[it.slot] || 0, cuts: [], dec: [[], [], [], []], pat: null, fin: P.f, base };
  const kf = d.kind === 3 ? -0.090 : d.kind === 0 ? -0.072 : 0, w = female && d.kind < 2 ? (d.kind ? 0.92 : 0.87) : 1, y = (v) => (!female ? v : d.kind === 1 ? v * 0.92 : v + kf);
  // вставка другого цвета: свой цвет бренда, если он не сливается и не кричит, иначе та же краска темнее
  const L0 = lab(base)[0], deep = tone(base, L0 > 0.5 ? -0.24 : L0 > 0.3 ? -0.14 : 0.16), loud = T.style !== "classic" && die(1) < (T.tier === 0 ? 0.8 : lux ? 0.35 : 0.6), c2 = loud ? best([inks[3], inks[1], inks[2], INKS[1], INKS[0]], [base], [0.24]) : die(2) < 0.35 ? best([INKS[1], INKS[0]], [base], [0.3]) : deep;
  const A = best([inks[0], inks[3], ...INKS, inks[1]], [base], [0.46]), Bk = best([inks[1], inks[2], inks[3], inks[0], ...INKS], [base, A], [0.27, 0.2]), Ck = best([inks[2], inks[3], inks[1], tone(A, -0.3), tone(base, 0.25)], [base, A, Bk], [0.17, 0.14, 0.1]);
  const A2 = best([inks[0], inks[3], ...INKS, inks[1]], [c2], [0.46]), B2 = best([inks[1], inks[2], inks[3], inks[0], ...INKS], [c2, A2], [0.27, 0.2]), quiet = tone(base, L0 > 0.62 ? -0.16 : L0 > 0.3 ? 0.13 : 0.15), quiet2 = tone(base, L0 > 0.62 ? -0.27 : 0.24);
  Object.assign(d, { c2, c3: A, ink: [A, Bk, Ck], ink2: [A2, B2] });
  const cut = (ty, p, q, o = {}) => d.cuts.length < 4 && d.cuts.push([ty + (o.c3 ? 32 : 0), p, q, o.edge || 0]);
  const put = (rg, x, yy, wd, what = "mark", o = {}) => { const a = ART[what], hw = (wd * w) / 2; if (d.dec[rg].length < 2) d.dec[rg].push([x * w, d.kind === 0 && rg > 1 ? yy * (female ? 0.96 : 1) : y(yy), o.rot === 1 ? -hw : hw, (hw * a[3]) / a[2] * (o.rot === 2 ? -1 : 1), a, o.set ? 1 : 0]); };
  const sides = (f) => { f(L, 1); f(R, -1); }, band = (p, q, o) => cut(1, y(p), y(q), o), ring = (p, q, o) => cut(2, y(p), y(q), o), sleeve = (p, q, o) => cut(3, p * (female ? 0.96 : 1), q * (female ? 0.96 : 1), o), stripe = (p, h, o) => cut(4, p, h, o), side = (x, o) => cut(5, x * w, 0, o), halfs = (s, o) => cut(6, s, 0, o), slash = (a, c, o) => cut(7, a, c, o), fade = (p, q, o) => cut(8, y(p), y(q), o);
  // узор ткани: size — сторона плитки в метрах; soft — в цвет ткани, иначе красками бренда; where: 0 везде, 1 только тело, 2 только рукава, 3 только вставка, 4 всё кроме вставки, 5 полоса от p до q
  const weave = (size, o = {}) => { const s = o.soft !== false; d.pat = { size, soft: s, cols: s ? [quiet, o.accent ? Bk : quiet2, tone(base, L0 > 0.5 ? 0.06 : -0.06)] : [A, Bk, c2], k: s ? [o.k ?? 0.85, o.accent ? 0.9 : 0.85, 0.7] : [o.k ?? 1, 1, 0.9], where: o.where || 0, p: o.p ? y(o.p) : 0, q: o.q ? y(o.q) : 0 }; };
  const SIZE = { tartan: 0.17, hound: 0.11, herring: 0.05, glen: 0.13, pin: 0.13, camo: 0.36, topo: 0.3, malachite: 0.3, marble: 0.3, damask: 0.2, nordic: 0.17, windows: 0.17, meander: 0.13, chess: 0.16, awning: 0.17, bars: 0.15, rugby: 0.24, lattice: 0.13 }, own = (o) => weave(SIZE[TILE[b]] || 0.17, o);
  const V = (list) => list[turn % list.length]();
  const zip = /Бомбер|Олимпийка|Пуховик|Кожанка|Парка|Пальто|Пиджак|Рубашка/.test(t) || (/Флиска/.test(t) && false);

  if (b === HOUSE) { // стартовый комплект «Хапуги»: спокойный, знаки мелкие
    if (d.kind === 0) { put(F, 0.085, 1.315, 0.066); put(B, 0, 1.165, 0.27, "big"); put(L, 0, -0.13, 0.062, "tag"); } else if (d.kind === 1) put(F, 0.13, 0.75, 0.058); else if (d.kind === 2) shoe("mark", 0.046); else put(F, 0, 1.634, 0.040); return d;
  }
  switch (t) {
    case "Худи": V([
      () => { put(F, 0.085, 1.315, 0.062); put(B, 0, 1.165, 0.29, "big"); },
      () => { put(F, 0, 1.245, 0.235, "big"); sides((s) => put(s, 0, -0.27, 0.30, "line", { rot: s === L ? 1 : 2 })); },
      () => { put(F, 0, 1.285, 0.265, "word"); put(B, 0, 1.245, 0.30, "word"); put(B, 0, 1.12, 0.17); sleeve(0.36, 9); },
      () => { halfs(die(5) < 0.5 ? 1 : -1); put(F, 0.085, 1.31, 0.06, "tag", { set: d.cuts[0][1] < 0 }); put(B, 0, 1.165, 0.27, "big"); },
      () => { sleeve(-9, 9); put(F, 0, 1.275, 0.135); put(B, 0, 1.235, 0.30, "word"); sides((s) => put(s, 0, -0.24, 0.30, "line", { rot: s === L ? 1 : 2, set: 1 })); },
      () => { own(); put(F, 0, 1.29, 0.125, "tag"); put(B, 0, 1.17, 0.24, "tag"); },
      () => { band(1.225, 1.335, { edge: 0.006 }); put(F, 0, 1.28, 0.24, "word", { set: 1 }); put(B, 0, 1.28, 0.24, "word", { set: 1 }); put(B, 0, 1.105, 0.15); },
      () => { fade(1.12, 0.9); put(F, 0.085, 1.315, 0.062); put(B, 0, 1.165, 0.29, "big"); },
      () => { put(F, 0, 1.24, 0.20); put(B, 0, 1.28, 0.21, "line"); sides((s) => put(s, 0, -0.13, 0.075, "tag")); },
      () => { ring(1.29, 9, { edge: 0.006 }); put(F, 0, 1.235, 0.22, "word"); put(B, 0, 1.135, 0.24, "big"); },
    ]); break;
    case "Футболка оверсайз": case "Футболка": V([
      () => { put(F, 0, 1.225, 0.285, "big"); put(B, 0, 1.415, 0.045); },
      () => { put(F, 0.085, 1.315, 0.060); put(B, 0, 1.225, 0.31, "big"); },
      () => { put(F, 0, 1.29, 0.27, "word"); put(B, 0, 1.31, 0.29, "word"); put(B, 0, 1.17, 0.19); },
      () => { sleeve(-9, 9); put(F, 0, 1.25, 0.17); put(B, 0, 1.32, 0.23, "line"); },
      () => { own({ soft: T.style === "party" || (T.tier < 2 && die(6) < 0.6) ? false : undefined }); put(F, 0.085, 1.315, 0.062, "tag"); },
      () => { slash(0.62, 1.16, {}); d.cuts[0][3] = 0.05; put(F, 0.085, 1.33, 0.05); put(B, 0, 1.225, 0.30, "big"); },
      () => { band(1.19, 1.31, { edge: 0.006 }); put(F, 0, 1.25, 0.25, "word", { set: 1 }); put(B, 0, 1.25, 0.25, "word", { set: 1 }); },
      () => { side(0.128, { edge: 0.004 }); put(F, 0, 1.30, 0.18, "line"); put(B, 0, 1.225, 0.28, "big"); },
      () => { halfs(die(5) < 0.5 ? 1 : -1); put(F, 0, 1.24, 0.17, "tag"); put(B, 0, 1.415, 0.045); },
      () => { fade(1.10, 0.92); put(F, 0, 1.235, 0.27, "big"); put(B, 0, 1.33, 0.22, "line"); },
    ]); break;
    case "Бомбер": V([
      () => { sleeve(-9, 9); put(F, 0.095, 1.29, 0.085); put(B, 0, 1.175, 0.31, "big"); sides((s) => put(s, 0, -0.13, 0.08, "tag", { set: 1 })); },
      () => { put(B, 0, 1.30, 0.31, "word"); put(B, 0, 1.15, 0.20); put(F, 0.095, 1.30, 0.065, "tag"); sleeve(0.47, 9); band(-9, 0.955); },
      () => { own({ where: 1 }); put(F, 0.095, 1.30, 0.07, "tag"); put(B, 0, 1.19, 0.24, "tag"); },
      () => { ring(1.28, 9, { edge: 0.006 }); put(F, 0.095, 1.235, 0.075); put(B, 0, 1.12, 0.26, "big"); },
      () => { sides((s) => put(s, 0, -0.26, 0.33, "line", { rot: s === L ? 1 : 2 })); put(B, 0, 1.19, 0.27, "tag"); put(F, 0.095, 1.30, 0.06); },
    ]); break;
    case "Олимпийка": V([
      () => { ring(1.27, 9, { edge: 0.007 }); put(F, 0.095, 1.215, 0.07); put(B, 0, 1.175, 0.31, "word"); },
      () => { stripe(0, 0.022, { edge: 0.006 }); put(F, 0.092, 1.30, 0.065); put(B, 0, 1.25, 0.31, "word"); put(B, 0, 1.12, 0.16); },
      () => { halfs(die(5) < 0.5 ? 1 : -1); put(B, 0, 1.18, 0.29, "big"); put(F, 0.095, 1.30, 0.065, "tag", { set: d.cuts[0][1] < 0 }); },
      () => { side(0.12, { edge: 0.005 }); sleeve(0.33, 9); put(F, 0.075, 1.30, 0.062); put(B, 0, 1.18, 0.25, "big"); },
      () => { band(1.15, 1.26, { edge: 0.007 }); sleeve(0.17, 0.28, { edge: 0.007 }); put(B, 0, 1.205, 0.29, "word", { set: 1 }); put(F, 0.095, 1.315, 0.055); },
      () => { slash(0.55, 1.10, {}); d.cuts[0][3] = 0.075; put(B, 0, 1.20, 0.28, "big"); put(F, 0.095, 1.33, 0.055); },
    ]); break;
    case "Флиска": V([
      () => { ring(1.285, 9, { edge: 0.004 }); put(F, 0.09, 1.235, 0.055, "tag"); put(B, 0, 1.21, 0.17); },
      () => { own({ accent: 1 }); put(F, 0.09, 1.29, 0.055, "tag"); },
      () => { sleeve(-9, 9); put(F, 0.09, 1.29, 0.06); put(B, 0, 1.27, 0.24, "word"); },
      () => { band(1.10, 1.24, { edge: 0.006 }); put(F, 0.09, 1.30, 0.05); put(B, 0, 1.17, 0.22, "word", { set: 1 }); },
    ]); break;
    case "Пуховик": V([
      () => { ring(1.245, 9); put(F, 0.095, 1.315, 0.065, "mark", { set: 1 }); put(B, 0, 1.335, 0.24, "word", { set: 1 }); put(B, 0, 1.10, 0.19); sides((s) => put(s, 0, -0.12, 0.07, "tag", { set: 1 })); },
      () => { put(B, 0, 1.185, 0.32, "big"); put(F, 0.095, 1.315, 0.065); put(L, 0, -0.13, 0.07, "tag"); },
      () => { own({ k: 0.9 }); put(F, 0.095, 1.315, 0.065, "tag"); put(B, 0, 1.30, 0.25, "word"); },
      () => { band(1.115, 1.245); sleeve(0.20, 0.33); put(B, 0, 1.18, 0.29, "word", { set: 1 }); put(F, 0.095, 1.315, 0.06); },
      () => { sleeve(-9, 9); put(B, 0, 1.20, 0.26, "tag"); put(F, 0.095, 1.315, 0.065); sides((s) => put(s, 0, -0.25, 0.30, "line", { rot: s === L ? 1 : 2, set: 1 })); },
      () => { band(-9, 1.09); put(F, 0.095, 1.30, 0.07); put(B, 0, 1.255, 0.27, "word"); put(B, 0, 0.985, 0.15, "mark", { set: 1 }); },
    ]); break;
    case "Парка": V([
      () => { put(F, 0.10, 1.29, 0.062); put(L, 0, -0.13, 0.08, "tag"); put(B, 0, 0.90, 0.24, "word"); },
      () => { sleeve(-9, 9); put(F, 0.10, 1.29, 0.06); put(L, 0, -0.13, 0.075, "mark", { set: 1 }); },
      () => { own({ k: 0.7 }); put(L, 0, -0.13, 0.08, "tag"); put(F, 0.10, 1.29, 0.055); },
      () => { sides((s) => put(s, 0, -0.27, 0.30, "line", { rot: s === L ? 1 : 2 })); put(F, 0.10, 1.29, 0.06); put(B, 0, 0.88, 0.20, "big"); },
    ]); break;
    case "Пальто": V([() => cloth("herring", 0.055), () => mono(), () => cloth("glen", 0.15), () => plain(), () => cloth("pin", 0.2)]); put(L, 0.0, -0.485, 0.034, "tag"); break;
    case "Пиджак": V([() => plain(), () => cloth("pin", 0.15), () => cloth("glen", 0.12), () => mono(), () => cloth("herring", 0.04)]); if (T.tier > 2) put(F, 0.098, 1.275, 0.030); break;
    case "Пиджак бархатный": V([() => mono(0.9), () => { tex("damask", 0.24); }, () => { mono(0.7); put(F, 0.098, 1.275, 0.04); }]); d.sheen = 1; break;
    case "Рубашка": V([() => cloth("pin", 0.10, 1), () => { plain(); }, () => cloth("tattersall", 0.12, 1), () => mono(0.7, 0.11), () => cloth("glen", 0.10)]); put(F, 0.088, 1.285, 0.034); break;
    case "Рубашка с принтом": own({ soft: false, k: 1 }); d.pat.size *= pick([0.85, 1.05, 1.3], 8); if (turn % 3 === 2) { halfs(1); d.pat.where = 4; } break;
    case "Свитер": V([
      () => { put(F, 0, 1.215, 0.22); }, () => { own({ where: 5, p: 1.10, q: 1.30, accent: 1 }); band(1.093, 1.10, { c3: 1 }); band(1.30, 1.307, { c3: 1 }); }, () => { put(F, 0.085, 1.29, 0.045); sleeve(0.42, 9); band(-9, 1.0); },
      () => { band(1.16, 1.26, { edge: 0.012 }); sleeve(0.16, 0.26, { edge: 0.012 }); }, () => { own({ accent: 1 }); }, () => { put(F, 0, 1.24, 0.25, "word"); put(B, 0, 1.40, 0.04); },
    ]); break;
    case "Кожанка": V([
      () => { put(B, 0, 1.18, 0.30, "big"); put(F, 0.095, 1.29, 0.05); }, () => { put(B, 0, 1.19, 0.24); stripe(0, 0.018); }, () => { put(B, 0, 1.30, 0.29, "word"); put(B, 0, 1.15, 0.18, "tag"); }, () => { own({ k: 0.55 }); put(B, 0, 1.19, 0.22, "tag"); },
    ]); if (d.fin === 0 || d.fin === 1) d.fin = pick([2, 3], 9); break;

    case "Карго": case "Карго утеплённые": V([
      () => { sides((s, k) => put(s, -0.025 * k, 0.60, 0.085, "tag")); put(F, 0.12, 0.76, 0.05); }, () => { sides((s, k) => put(s, -0.025 * k, 0.47, 0.38, "line", { rot: s === L ? 1 : 2 })); },
      () => { own(); sides((s, k) => put(s, -0.025 * k, 0.60, 0.08, "tag")); }, () => { ring(0.40, 0.57); put(F, 0.125, 0.72, 0.055); put(B, 0.09, 0.83, 0.06, "tag"); }, () => { band(-9, 0.42); put(F, 0.13, 0.66, 0.11, "word"); },
    ]); break;
    case "Джинсы широкие": case "Джинсы": V([
      () => { put(B, 0.095, 0.835, 0.07, "tag"); put(F, 0.13, 0.70, 0.05); }, () => { own({ k: 0.8 }); put(B, 0.095, 0.835, 0.07, "tag"); }, () => { sides((s, k) => put(s, -0.025 * k, 0.45, 0.40, "line", { rot: s === L ? 1 : 2 })); },
      () => { halfs(1); put(F, 0.13, 0.68, 0.10, "tag", { set: 0 }); }, () => { put(F, -0.145, 0.46, 0.13, "big"); put(B, 0.095, 0.835, 0.07, "tag"); }, () => { fade(0.45, 0.12); put(F, 0.13, 0.70, 0.05); },
    ]); break;
    case "Джинсы рваные": V([() => { tex("splat", 0.42, false, 0.9); }, () => { sides((s, k) => put(s, -0.025 * k, 0.45, 0.40, "line", { rot: s === L ? 1 : 2 })); }, () => { put(F, 0.145, 0.50, 0.14, "big"); put(B, -0.095, 0.835, 0.07, "tag"); }, () => own({ soft: false, k: 0.9 })]); break;
    case "Спортивки": V([
      () => { stripe(0, 0.020, { edge: 0.005 }); put(F, 0.13, 0.75, 0.055); }, () => { stripe(-0.014, 0.006, { c3: 1 }); stripe(0.014, 0.006, { c3: 1 }); put(F, 0.13, 0.74, 0.10, "word"); }, () => { band(-9, 0.36, { edge: 0.006 }); put(F, 0.13, 0.74, 0.055); },
      () => { sides((s, k) => put(s, -0.025 * k, 0.52, 0.42, "line", { rot: s === L ? 1 : 2 })); }, () => { stripe(0, 0.034); sides((s, k) => put(s, -0.025 * k, 0.55, 0.36, "line", { rot: s === L ? 1 : 2, set: 1 })); }, () => { halfs(1); put(F, 0.13, 0.72, 0.06, "tag", { set: 0 }); },
    ]); break;
    case "Шорты": V([() => { stripe(0, 0.03, { edge: 0.005 }); put(F, 0.12, 0.62, 0.06); }, () => { put(F, 0.125, 0.63, 0.10, "tag"); }, () => own({ soft: T.tier > 2 ? undefined : false }), () => { ring(-9, 0.60, { edge: 0.005 }); put(F, 0.12, 0.70, 0.05); }]); break;
    case "Брюки": case "Чиносы": V([() => plain(), () => cloth("pin", 0.15), () => cloth("glen", 0.12), () => cloth("herring", 0.04), () => plain()]); put(B, 0.09, 0.90, 0.035, "tag"); break;
    case "Брюки клёш": V([() => stripe(0, 0.012), () => tex("damask", 0.24), () => cloth("pin", 0.22), () => own({ soft: false, k: 0.8 })]); break;

    case "Кроссовки": case "Кроссовки беговые": case "Кроссовки на платформе": case "Кеды": V([
      () => { cut(10, 0.035, 9); shoe("mark", 0.050); }, () => { cut(10, 0.035, 9); cut(10, -9, -0.17); shoe("word", 0.088); }, () => { own({ k: 0.9 }); shoe("tag", 0.045); cut(10, 0.04, 9); }, () => { cut(11, -0.085, 0.012); shoe("mark", 0.044, 0.02); }, () => { cut(12, 0.031, -9, {}); shoe("mark", 0.050); }, () => { cut(10, -9, -0.16); shoe("line", 0.10); },
    ]); break;
    case "Лоферы": case "Оксфорды": if (T.tier > 2 && turn % 3 === 0) { cut(10, -9, -0.165); cut(10, 0.03, 9); } break;
    case "Ботинки": V([() => { cut(10, 0.03, 9); shoe("mark", 0.042, 0.01, 0.075); }, () => shoe("tag", 0.040, 0.0, 0.08), () => { cut(12, 0.032, -9); shoe("mark", 0.042, 0.01, 0.075); }]); break;
    case "Казаки": V([() => { tex("paisley", 0.12); cut(10, -9, -0.175); }, () => { tex("damask", 0.10); }, () => { own({ k: 0.8 }); d.pat.size *= 0.7; }]); break;

    case "Кепка": case "Бейсболка": case "Кепи": V([() => put(F, 0, 1.694, 0.052), () => { cut(13, -0.135, 0); put(F, 0, 1.693, 0.082, "word"); }, () => { put(F, 0, 1.694, 0.050, "tag"); put(B, 0, 1.665, 0.06, "word"); }, () => { own({ k: 0.9 }); put(F, 0, 1.694, 0.048); }, () => { halfs(1); put(F, 0, 1.694, 0.050, "tag"); }]); break;
    case "Шапка": case "Шапка с отворотом": V([() => { ring(-9, 1.652); put(F, 0, 1.633, 0.066, "word", { set: 1 }); }, () => put(F, 0, 1.636, 0.036, "tag"), () => { ring(1.665, 1.685, { edge: 0.004 }); put(F, 0, 1.634, 0.034); }, () => { own({ accent: 1 }); d.pat.size = Math.min(0.126, d.pat.size); put(F, 0, 1.634, 0.034, "tag"); }, () => { put(F, 0, 1.634, 0.085, "line"); }]); break;
  }
  function shoe(what, wd, dz = 0, yy = 0.052) { put(L, -0.075 + dz, yy, wd, what); put(R, 0.075 - dz, yy, wd, what); }
  function plain() { /* однотонная ткань */ }
  function cloth(name, size, accent) { tex(name, size, true, 0.8, accent); }
  function mono(k = 0.8, size) { own({ k }); if (size) d.pat.size = size; else d.pat.size *= 0.8; }
  function tex(name, size, soft = true, k = 0.85, accent = 0) { weave(size, { soft, k, accent }); d.pat.tile = SHARED[name]; }
  // у люкса и классики знак вышит в цвет ткани или металлом, без крика
  if (T.style === "classic" && !lux && d.fin === 0) d.fin = 1; if (lux && die(11) < 0.3 && d.kind === 0 && d.fin !== 5) { d.ink = [quiet2, quiet, quiet2]; d.fin = 3; }
  if (/Свитер|Флиска|Шапка/.test(t) && d.fin !== 4) d.fin = 1; if (zip && d.kind === 0) for (const q of d.dec[F]) if (Math.abs(q[0]) < 0.02) q[2] = 0; // на молнии принта нет
  return d;
}
// общие узоры, которые берут из чужих плиток: имя → номер бренда, у которого он нарисован
const SHARED = { herring: 21, glen: 62, pin: 20, tattersall: 12, damask: 96, splat: 42, paisley: 68 }, TILE = [];
["mono", "tartan", "waves", "mono", "hound", "patch", "bars", "text", "mono", "awning", "mono", "mono", "tattersall", "weave", "mono", "rugby", "mono", "mono", "mono", "mono", "pin", "herring", "bauhaus", "text", "windows", "chevron", "check", "rugby", "camo", "rings", "stars", "diag", "bolts", "waves", "rugby", "dots", "nordic", "nordic", "topo", "topo", "scrawl", "camo", "splat", "bricks", "windows", "cobble", "windows", "bricks", "lines", "mono", "diag", "waves", "pin", "retro", "splat", "hazard", "lines", "check", "mono", "glitch", "herring", "pin", "glen", "pin", "bricks", "argyle", "mono", "ripple", "paisley", "argyle", "mono", "malachite", "hex", "marble", "herring", "scales", "scales", "lynx", "chevron", "scales", "mono", "mono", "glen", "mono", "mono", "damask", "mono", "argyle", "meander", "paisley", "chess", "chess", "pin", "shards", "tattersall", "lattice", "damask", "lattice", "shards", "lattice"].forEach((n, i) => { TILE[i] = n; });

// ───────── краска по ткани в шейдере людей ─────────
// vPR — точка вещи в позе покоя, в метрах. По ней находим рукав, перед, спину, бок и кладём вставки, узор и принты.
// Производные приходят снаружи: внутри ветки их брать нельзя
export const WEAR = `
uniform highp sampler2D tLook; uniform sampler2DArray tPrint, tTile; uniform vec4 uLay[${Math.ceil((NB + 3) / 4)}]; uniform float uDark; flat varying int vPr; varying vec3 vPR;
float gRel = 0.0, gMet = 0.0, gShe = 0.0; vec3 gEm = vec3(0.0);
vec4 wL(int i) { int k = vPr * ${PW} + i; return texelFetch(tLook, ivec2(k & ${LW - 1}, k >> 9), 0); }
float wB(float v, float p, float q, float w) { return smoothstep(p - w, p + w, v) * (1.0 - smoothstep(q - w, q + w, v)); }
void wear(inout vec3 T, inout vec4 cl, inout float ro, vec3 rx, vec3 ry) {
  vec4 d0 = wL(0), c2 = wL(5), c3 = wL(6); vec3 P = vPR; bool fem = (vPr & 1) == 1; float kd = c2.w, g = P.x < 0.0 ? -1.0 : 1.0, mpp = max(length(rx), length(ry)), w = max(mpp * 0.6, 0.0004), sl = 0.0, al = 0.0, cr = 0.0, ot = 0.0;
  vec3 U = vec3(P.z < 0.0 ? -1.0 : 1.0, 0.0, 0.0), V = vec3(0.0, 1.0, 0.0), U2 = vec3(0.0, 0.0, -g); int r1 = P.z < 0.0 ? 0 : 1, r2 = -1; vec2 up, Q = vec2(P.x * U.x, P.y);
  if (kd > 3.5) kd = P.y > (fem ? 0.70 : 0.77) ? 0.0 : 1.0; // костюм: пиджак сверху, брюки снизу
  if (kd < 0.5) {
    vec3 S = fem ? vec3(0.160 * g, 1.326, -0.021) : vec3(0.188 * g, 1.399, -0.021), E = fem ? vec3(0.325 * g, 1.145, -0.026) : vec3(0.355 * g, 1.208, -0.019), dU = vec3(0.66 * g, -0.75, 0.0), p = P - S; float a1 = dot(p, dU), L = fem ? 0.245 : 0.254;
    ot = dot(p, vec3(0.75 * g, 0.66, 0.0)); sl = smoothstep(-w, w, ot + 0.075 + max(0.0, a1 - 0.1) * 0.6) * smoothstep(-w, w, p.x * g * 0.95 - p.y * 0.30 - wL(9).w); // шов рукава: от плеча к подмышке, у худи он спущен
    if (sl > 0.5) {
      vec3 e = P - E, dF = vec3(0.506 * g, -0.483, -0.715), cF = vec3(0.518 * g, -0.494, 0.699); float b = dot(e, dF); r1 = g < 0.0 ? 2 : 3;
      float k = a1 > L - 0.06 ? smoothstep(-0.04, 0.04, b) : 0.0; al = mix(a1, L + b, k); cr = mix(p.z, dot(e, cF), k); ot = mix(ot, dot(e, vec3(0.69 * g, 0.72, 0.0)), k); if (k > 0.5) { U = cF * -g; V = -dF; } else { U = U2; V = -dU; } // у локтя один рисунок плавно переходит в другой
      Q = vec2(-g * cr, -al); up = vec2(-g * 0.06 * atan(cr, ot), -al);
    } else { float t = fem ? atan(P.x / 0.157, -P.z / 0.108) : atan(P.x / 0.18, -P.z / 0.12); up = vec2(-(0.15 * t + 0.015 * sin(2.0 * t)), P.y); }
  } else if (kd < 1.5) {
    float xl = fem ? 0.139 - (P.y - 0.463) * 0.082 : 0.152 - (P.y - 0.507) * 0.1085, zl = fem ? -0.040 : -0.026; ot = P.x * g - xl; cr = P.z - zl; up = vec2(-g * 0.1 * atan(cr, ot), P.y); r1 = cr < 0.0 ? 0 : 1; U.x = cr < 0.0 ? -1.0 : 1.0; Q.x = P.x * U.x; if (ot > 0.02) r2 = g < 0.0 ? 2 : 3;
  } else if (kd < 2.5) { float s = vPN.x < 0.0 ? -1.0 : 1.0; U = vec3(0.0, 0.0, -s); r1 = s < 0.0 ? 2 : 3; Q.x = -s * P.z; up = vec2(P.z, P.y + 0.045 - min(0.045, abs(P.x * g - (fem ? 0.171 : 0.197)))); }
  else { r1 = P.z < -0.03 ? 0 : 1; U.x = P.z < -0.03 ? -1.0 : 1.0; Q.x = P.x * U.x; up = vec2(-0.1 * atan(P.x, -P.z - 0.03), P.y); }
  // вставки другого цвета с кантом
  float cm = 0.0; int n = int(d0.y + 0.5);
  for (int i = 0; i < 4; i++) {
    if (i >= n) break; vec4 c = wL(1 + i); int ty = int(c.x + 0.5); vec3 cc = c2.rgb; if (ty >= 32) { ty -= 32; cc = c3.rgb; } float v = P.y, p = c.y, q = c.z, m = 1.0, e = c.w;
    if (ty == 1) m = 1.0 - sl; else if (ty == 3) { v = al; m = sl; } else if (ty == 4) { v = cr; p = c.y - c.z; q = c.y + c.z; m = smoothstep(-w, w, ot) * (kd < 0.5 ? sl : 1.0); } else if (ty == 5) { v = abs(P.x); q = 9.0; m = 1.0 - sl; } else if (ty == 6) { v = P.x * c.y; p = 0.0; q = 9.0; }
    else if (ty == 7) { v = P.y - P.x * c.y - c.z; p = -e; q = e; e = 0.0; } else if (ty == 8) { m = 1.0 - smoothstep(c.z, c.y, P.y); p = -9.0; q = 9.0; } else if (ty == 10 || ty == 11) v = P.z; else if (ty == 12) { p = -9.0; q = c.y; } else if (ty == 13) { v = P.z; p = -9.0; q = c.y; }
    m *= wB(v, p, q, w); float k = e > 0.0 ? m * (1.0 - wB(v, p + e, q - e, w)) : 0.0; if (ty == 12) { cl.rgb = mix(cl.rgb, cl.rgb * mix(0.27, 1.0, cl.a), m); cl.a = mix(cl.a, 1.0, m); } T = mix(mix(T, cc, m), c3.rgb, k); cm = max(cm, m);
  }
  // узор
  if (d0.z > 0.5) {
    vec4 a7 = wL(7), k = wL(15), q1 = wL(12), q2 = wL(13), q3 = wL(14); float wh = k.x, m = wh < 0.5 ? 1.0 : wh < 1.5 ? 1.0 - sl : wh < 2.5 ? sl : wh < 3.5 ? cm : wh < 4.5 ? 1.0 - cm : wB(P.y, k.y, k.z, w) * (1.0 - sl), f = kd > 2.5 ? max(1.0, floor(a7.w * 0.6283 + 0.5)) / 0.6283 : a7.w, z = clamp(mpp * f * 128.0, 0.25, 1.0);
    vec3 t = textureGrad(tTile, vec3(up.x * f, -up.y * f, wL(8).w), vec2(length(rx.xz), rx.y) * f, vec2(length(ry.xz), ry.y) * f).rgb; t = mix(smoothstep(0.5 - 0.5 * z, 0.5 + 0.5 * z, t), t, smoothstep(0.5, 1.0, z)) * m; T = mix(T, q1.rgb, t.r * q1.w); T = mix(T, q2.rgb, t.g * q2.w); T = mix(T, q3.rgb, t.b * q3.w);
  }
  gShe = c3.w; int b = int(d0.x + 0.5), ly = int(floor(uLay[b >> 2][b & 3] + 0.5)); if (ly < 0) return; // лист бренда ещё не приехал
  // принты: до двух на перед, спину и каждый бок
  for (int j = 0; j < 2; j++) {
    int r = j == 0 ? r1 : r2; if (r < 0) break; vec3 UU = j == 0 ? U : U2; vec2 q = j == 0 ? Q : vec2(-g * P.z, P.y), gx = vec2(dot(rx, UU), dot(rx, V)), gy = vec2(dot(ry, UU), dot(ry, V));
    for (int i = 0; i < 2; i++) {
      vec4 p = wL(16 + r * 4 + i * 2); if (p.z == 0.0) continue; vec2 c = q - p.xy, hx = gx, hy = gy, h = abs(p.zw); if (p.z < 0.0) { c = vec2(-c.y, c.x); hx = vec2(-hx.y, hx.x); hy = vec2(-hy.y, hy.x); } else if (p.w < 0.0) { c = vec2(c.y, -c.x); hx = vec2(hx.y, -hx.x); hy = vec2(hy.y, -hy.x); }
      if (abs(c.x) > h.x || abs(c.y) > h.y) continue; vec4 a = wL(17 + r * 4 + i * 2); bool s2 = a.x > 1.5; if (s2) a.x -= 2.0; vec2 k = a.zw / (2.0 * h); float px = mpp * k.x * 512.0, fade = 1.0 - smoothstep(12.0, 22.0, px); if (fade <= 0.0) continue; // меньше восьми точек на экране — уже не разобрать
      vec2 lm = min(vec2(8.0), vec2(0.5 * max(1.0, px))) / vec2(512.0, 256.0), uv = clamp(a.xy + a.zw * 0.5 + vec2(c.x, -c.y) * k, a.xy + lm, a.xy + a.zw - lm); vec3 m = textureGrad(tPrint, vec3(uv, float(ly)), vec2(hx.x, -hx.y) * k, vec2(hy.x, -hy.y) * k).rgb; float sm = m.r + m.g + m.b, s = min(1.0, sm), z = clamp(px, 0.2, 1.0), I = mix(smoothstep(0.5 - 0.5 * z, 0.5 + 0.5 * z, s), s, smoothstep(0.6, 1.0, z)) * fade; if (I < 0.004) continue;
      vec3 ink = ((s2 ? wL(10).rgb : wL(7).rgb) * m.r + (s2 ? wL(11).rgb : wL(8).rgb) * m.g + wL(9).rgb * m.b) / max(0.001, sm); float fi = d0.w, r0 = 0.78, near = 1.0 - smoothstep(0.0003, 0.0009, mpp), soft = 0.45;
      if (fi > 4.5) { vec2 cell = c / 0.0030, id = floor(cell), o = fract(cell) - 0.5; float h1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), nr = 1.0 - smoothstep(0.0008, 0.0022, mpp), dm = 1.0 - smoothstep(0.30, 0.50, length(o)); I *= mix(0.86, dm, nr); gRel += I * nr * (0.0009 * dm + (h1 - 0.5) * dot(o, vec2(cos(h1 * 40.0), sin(h1 * 40.0))) * 0.002); r0 = 0.14; gMet = max(gMet, 0.55 * I); ink *= 0.75 + 0.6 * h1; }
      else if (fi > 3.5) { gEm += ink * I * uDark * 0.75; r0 = 0.5; } else if (fi > 2.5) { gRel += I * 0.0011; r0 = 0.46; } else if (fi > 1.5) { gMet = max(gMet, 0.88 * I); r0 = 0.27; gRel += I * 0.0002; } else if (fi > 0.5) { float th = sin((c.x * 0.8 + c.y) * 5700.0); gRel += I * (0.0007 + th * 0.00006 * near); ink *= 1.0 + th * 0.14 * near; r0 = 0.52; soft = 0.6; } else gRel += I * 0.0001;
      T = mix(T, ink, I); ro = mix(ro, r0, I); cl.rgb = mix(cl.rgb, mix(cl.rgb, vec3(0.2141), soft), I * cl.a);
    }
  }
}`;

export function createBrands(THREE, renderer, TX) {
  const gl = renderer.getContext(), rows = new Float32Array(LW * Math.ceil((TOTAL * 2 * PW) / LW) * 4), made = new Uint8Array(TOTAL * 2), at = new Float32Array(NB + 3).fill(-1);
  const tLook = new THREE.DataTexture(rows, LW, rows.length / 4 / LW, THREE.RGBAFormat, THREE.FloatType), strip = new THREE.DataTexture(new Float32Array(PW * 4), PW, 1, THREE.RGBAFormat, THREE.FloatType), here = new THREE.Vector2(); tLook.needsUpdate = true; renderer.initTexture(tLook);
  // стопка картинок одного размера, данные кладём сами
  function pile(w, h, n, wrap) {
    const tex = new THREE.DataArrayTexture(null, 1, 1, n), p = renderer.properties.get(tex), t = gl.createTexture(), lv = Math.floor(Math.log2(Math.max(w, h))) + 1, bind = () => { renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); };
    p.__webglTexture = t; p.__webglInit = true; bind(); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, w, h, n); const e = wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, e], [gl.TEXTURE_WRAP_T, e]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    return { tex, w, h, put(i, px) { // уровни помельче считаем тут же: так видеокарта не пересчитывает всю стопку из-за одного листа
      bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); let a = px, x = w, y = h;
      for (let l = 0; l < lv; l++) { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, i, x, y, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); if (l === lv - 1) break; const X = Math.max(1, x >> 1), Y = Math.max(1, y >> 1), sx = x > 1 ? 4 : 0, sy = y > 1 ? x * 4 : 0, q = new Uint8Array(X * Y * 4); for (let j = 0, o = 0; j < Y; j++) for (let i2 = 0; i2 < X; i2++, o += 4) { const s = (j * (y > 1 ? 2 : 1) * x + i2 * (x > 1 ? 2 : 1)) * 4; for (let c = 0; c < 4; c++) q[o + c] = (a[s + c] + a[s + sx + c] + a[s + sy + c] + a[s + sx + sy + c] + 2) >> 2; } a = q; x = X; y = Y; }
      renderer.resetState();
    } };
  }
  const prints = pile(512, 256, LAYERS, false), tiles = pile(128, 128, 100, true), cvs = {}, sheetPx = new Map();
  const pixels = async (name, w, h) => { const b = await createImageBitmap(await (await fetch(`${BASE}${name}.webp`)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }), k = w + "x" + h; let c = cvs[k]; if (!c) { c = cvs[k] = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }); } c.drawImage(b, 0, 0); b.close(); return c.getImageData(0, 0, w, h).data; };
  // узоры всех брендов лежат в памяти всегда, это девять мегабайт
  const ready = pixels("tiles", 1280, 1280).then(async (d) => { for (let i = 0; i < 100; i++) { const q = new Uint8Array(128 * 128 * 4), X = (i % 10) * 128, Y = Math.floor(i / 10) * 128; for (let y = 0; y < 128; y++) q.set(d.subarray(((Y + y) * 1280 + X) * 4, ((Y + y) * 1280 + X + 128) * 4), y * 512); tiles.put(i, q); if (i % 8 === 7) await new Promise((r) => setTimeout(r)); } });
  // листы брендов: сорок мест, лишний раз не грузим. Кто дольше всех не нужен, уступает место
  const slot = new Array(LAYERS).fill(-1), used = new Float64Array(LAYERS), pins = new Map(), wait = new Map(), uLay = Array.from({ length: Math.ceil((NB + 3) / 4) }, () => new THREE.Vector4(-1, -1, -1, -1)); let clock = 1;
  const pinned = (b) => { for (const s of pins.values()) if (s.has(b)) return true; return false; }, set = (b, l) => { at[b] = l; uLay[b >> 2].setComponent(b & 3, l); };
  const data = (b) => { if (b === MINE && my) return my.px; let p = sheetPx.get(b); if (!p) { p = pixels(String(b).padStart(2, "0"), 512, 256).then((d) => new Uint8Array(d)); sheetPx.set(b, p); if (sheetPx.size > 12) sheetPx.delete(sheetPx.keys().next().value); } return p; };
  function need(b) {
    if (at[b] >= 0) { used[at[b]] = clock++; return null; } if (wait.has(b)) return wait.get(b);
    const p = data(b).then((d) => { wait.delete(b); if (at[b] >= 0) return; let l = slot.indexOf(-1); if (l < 0) { let m = Infinity; for (let i = 0; i < LAYERS; i++) if (used[i] < m && !pinned(slot[i])) { m = used[i]; l = i; } if (l < 0) return; set(slot[l], -1); } prints.put(l, d); slot[l] = b; used[l] = clock++; set(b, l); }).catch((e) => { wait.delete(b); console.warn("[hapuga] лист бренда", b, e?.message); });
    wait.set(b, p); return p;
  }
  // эти бренды сейчас на людях: их листы не выгружаем. key: кто держит (герой, прохожие, примерочная)
  function hold(key, list) { const s = new Set(list); if (s.size) pins.set(key, s); else pins.delete(key); return Promise.all([...s].map(need)); }

  function fill(it, sx) {
    const d = look(it, !!sx), o = strip.image.data; o.fill(0); const v = (i, a) => o.set(a, i * 4), P = d.pat, size = P ? P.size : 0.17, n = Math.max(1, Math.round(0.9425 / size));
    v(0, [d.b, d.cuts.length, P ? 1 : 0, d.fin]); d.cuts.forEach((c, i) => v(1 + i, c)); v(5, [...d.c2, it.look === "suit" ? 4 : d.kind]); v(6, [...d.c3, d.sheen || 0]);
    v(7, [...d.ink[0], P ? n / 0.9425 : 0]); v(8, [...d.ink[1], P ? P.tile ?? Math.min(99, d.b) : 0]); v(9, [...d.ink[2], d.kind === 0 && /^Худи/.test(it.name) ? (sx ? 0.03 : 0.02) : 0]); v(10, [...d.ink2[0], 0]); v(11, [...d.ink2[1], 0]);
    if (P) { v(12, [...P.cols[0], P.k[0]]); v(13, [...P.cols[1], P.k[1]]); v(14, [...P.cols[2], P.k[2]]); v(15, [P.where, P.p, P.q, 0]); }
    d.dec.forEach((L2, r) => L2.forEach((q, i) => { const [x, y, hw, hh, a, s] = q, k = 16 + r * 4 + i * 2; v(k, [x, y, hw, hh]); v(k + 1, [a[0] / 512 + (s ? 2 : 0), a[1] / 256, a[2] / 512, a[3] / 256]); }));
  }
  // номер строки для вещи: по нему шейдер красит ткань. sx: 0 мужская фигура, 1 женская
  function row(it, sx) {
    if (!it || !["top", "pants", "shoes", "hat"].includes(it.slot)) return 0; const r = num(it) * 2 + (sx ? 1 : 0); need(it.brand); if (made[r]) return r; made[r] = 1; fill(it, sx);
    const x = (r * PW) % LW, y = Math.floor((r * PW) / LW); rows.set(strip.image.data, (y * LW + x) * 4); here.set(x, y); strip.needsUpdate = true; renderer.copyTextureToTexture(strip, tLook, null, here, 0); return r;
  }
  // стартовые вещи: цвет выбирает игрок, поэтому строк шестнадцать и они переписываются по кругу
  const own = new Map(); function house(slot, color) { const k = slot + color; let it = own.get(k); if (it) return it; const i = own.size % 16; for (const [q, v] of own) if (+v.id.split("-")[1] === i) own.delete(q); it = { id: `${HOUSE}-${i}`, brand: HOUSE, name: { top: "Худи, своё", pants: "Спортивки, свои", shoes: "Кроссовки, свои", hat: "Шапка, своя" }[slot], slot, color }; const r = num(it) * 2; made[r] = made[r + 1] = 0; own.set(k, it); return it; }

  // ───────── одежда прохожих ─────────
  // По городу одновременно ходят вещи двадцати двух брендов: столько листов спокойно лежит в памяти. Каждый запуск игры бренды другие
  const pool = []; { const want = { street: 7, sport: 5, outdoor: 6, classic: 3, party: 1 }, luck = [1, 1.2, 1.3, 1.3, 0.8, 0.45]; for (const st in want) { const L = BRANDS.filter((b) => b.style === st).map((b) => [Math.random() ** (1 / luck[b.tier]), b]).sort((a, b) => b[0] - a[0]); for (const [, b] of L.slice(0, want[st])) pool.push(b); } }
  const LINES = { hoodie: ["Худи"], tee: ["Футболка оверсайз", "Футболка"], polo: ["Футболка"], bomber: ["Бомбер"], tracktop: ["Олимпийка"], leather: ["Кожанка"], puffer: ["Пуховик"], coat: ["Пальто"], parka: ["Парка"], suit: ["Пиджак"], suit2: ["Пиджак"], knit: ["Свитер"], sweater: ["Свитер"], fleece: ["Флиска"], shirt: ["Рубашка", "Рубашка с принтом"], blouse: ["Рубашка"], jeans: ["Джинсы широкие"], jeans1: ["Джинсы широкие"], jeans5: ["Джинсы рваные"], ripped: ["Джинсы рваные"], track: ["Спортивки"], tight: ["Спортивки", "Чиносы"], cargo: ["Карго", "Карго утеплённые"], trousers: ["Брюки", "Чиносы"], shorts: ["Шорты"], run: ["Кроссовки", "Кроссовки беговые"], comfy: ["Кроссовки беговые", "Кроссовки"], tennis: ["Кеды", "Кроссовки"], boots: ["Ботинки"], oxford: ["Оксфорды", "Лоферы"], flat: ["Лоферы", "Оксфорды"], beanie: ["Шапка", "Шапка с отворотом"], cap: ["Кепка", "Бейсболка"] };
  const racks = new Map(), RACK = 18;
  // как часто такой цвет встречается на улице: тёмное и бежевое часто, яркое изредка
  const calm = (hex) => { const [l, a, b] = lab(lin(hex)), c = Math.hypot(a, b); return c < 0.045 ? (l < 0.36 ? 3 : l < 0.62 ? 2.2 : l < 0.86 ? 1.1 : 0.5) : l < 0.43 ? 1.4 : c < 0.085 ? (l < 0.62 ? 1.2 : 0.28) : 0.07; };
  // вешалка: полтора десятка вещей на каждую модель одежды
  function* hang(part, sx) { // по шагам: заранее, между кадрами
    const k = part + sx, T = LINES[part], L = [], r = []; if (!T || racks.has(k)) return;
    for (const [n, b] of pool.entries()) { for (const it of b.items) if (T.includes(kindOf(it))) { const w = calm(it.color); L.push([Math.random() ** (1 / w), it, w]); } if (n % 6 === 5) yield part; }
    L.sort((a, b) => b[0] - a[0]); let sum = 0; for (const [, it, w] of L.slice(0, RACK)) { r.push({ it, row: row(it, sx), hex: parseInt(it.color.slice(1), 16), lab: lab(lin(it.color)), to: (sum += w) }); yield part; }
    if (!racks.has(k)) racks.set(k, r);
  }
  function rack(part, sx) { const k = part + sx; if (!LINES[part]) return []; if (!racks.has(k)) for (const _ of hang(part, sx)); return racks.get(k); }
  const any = (part, sx, r = Math.random()) => { const L = rack(part, sx); if (!L.length) return null; const v = r * L[L.length - 1].to; return L.find((q) => q.to >= v) || L[0]; };
  // самая похожая по цвету вещь: у своих и чужих банд цвет менять нельзя
  function near(part, sx, color, lim = 0.11) { const c = lin(color); let r = null, m = lim; for (const q of rack(part, sx)) { const g = gap(lin(q.it.color), c); if (g < m) { m = g; r = q; } } return r; }
  function* stock() { hold("crowd", pool.map((b) => b.id)); for (const part in LINES) for (const sx of [0, 1]) yield* hang(part, sx); }

  // ───────── бренд игрока ─────────
  // Знак с первой буквой, надпись и большой принт рисуем прямо тут: красный, зелёный и синий потом станут красками бренда
  const TYPES = [["Худи", "top", "hoodie"], ["Футболка", "top", "tee"], ["Пуховик", "top", "puffer"], ["Парка", "top", "coat"], ["Бомбер", "top", "jacket"], ["Свитер", "top", "knit"], ["Рубашка", "top", "shirt"], ["Шапка", "hat", "beanie"]];
  function mine(name, color) {
    const key = name + color; if (my?.key === key) return my; const h = Math.floor(hash([...key].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 7) % 1e6, 5) * 2 ** 30), c0 = lin(color), dark = lab(c0)[0] < 0.6, up = String(name).trim().toUpperCase() || "ХАПУГА", one = [...up][0];
    const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = 512; c.height = 256; g.fillStyle = "#000"; g.fillRect(0, 0, 512, 256); g.textAlign = "center"; g.textBaseline = "middle"; const F = ["900 # sign-unb, sans-serif", "700 # sign-mont, sans-serif", "700 # sign-osw, sans-serif", "400 # sign-rus, sans-serif", "700 # sign-play, serif"][h % 5];
    const text = (t, x, y, w, hh, col) => { g.font = F.replace("#", hh + "px"); const m = g.measureText(t).width, k = Math.min(1, w / m), s = Math.max(0.45, k) === k ? k : k; g.save(); g.translate(x, y + hh * 0.04); g.scale(s, Math.min(1, Math.max(s, s * 1.25))); g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
    const mark = (x, y, r) => { g.fillStyle = "#f00"; g.beginPath(); const n = [0, 6, 4, 8, 5][(h >>> 4) % 5]; if (!n) g.arc(x, y, r, 0, TAU); else for (let i = 0; i < n * (n === 5 ? 2 : 1); i++) { const a = -Math.PI / 2 + (i / (n * (n === 5 ? 2 : 1))) * TAU, q = n === 5 && i % 2 ? r * 0.72 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.strokeStyle = "#0f0"; g.lineWidth = r * 0.09; g.beginPath(); g.arc(x, y, r * (n === 4 ? 0.56 : 0.76), 0, TAU); g.stroke(); g.globalCompositeOperation = "source-over"; text(one, x, y, r, r * 0.98, "#000"); };
    mark(320, 128, 60); mark(128, 104, 86); text(up, 128, 218, 240, 54, "#f00"); g.fillStyle = "#0f0"; g.fillRect(28, 246, 200, 4); text(up, 384, 33, 246, 50, "#f00"); text(up + " · МОСКВА · " + up, 384, 224, 250, 26, "#f00");
    g.fillStyle = "#f00"; g.beginPath(); g.roundRect(388, 84, 120, 88, 14); g.fill(); text(up, 448, 117, 104, 34, "#000"); text("МОСКВА", 448, 150, 80, 18, "#000"); // знак 256–384, метка 384–512
    const d = g.getImageData(0, 0, 512, 256).data; my = { key, name, color, pal: { bg: color, a: dark ? "#f3f0e8" : "#141517", b: ["#e0503a", "#c6ff2e", "#f2c230", "#4aa3df"][(h >>> 8) % 4], c: dark ? "#9aa0a8" : "#5b6068", f: [0, 1, 3, 2][(h >>> 11) % 4] }, px: Promise.resolve(new Uint8Array(d)) };
    my.items = TYPES.flatMap(([t, slot, look], i) => [0, 1].map((k) => ({ id: `${MINE}-${i * 2 + k}`, brand: MINE, name: `${t}, свой бренд`, slot, look, color, price: 0, style: 0 }))); for (let i = FIRST[MINE] * 2; i < TOTAL * 2; i++) made[i] = 0;
    if (at[MINE] >= 0) { slot[at[MINE]] = -1; set(MINE, -1); } for (const k of [...arts.keys()]) if (k.startsWith(MINE + ",")) arts.delete(k); hold("mine", [MINE]); return my;
  }
  // вещь своего бренда для такой модели одежды
  const mineFor = (part, r = Math.random()) => { if (!my) return null; const T = LINES[part] || [], L = my.items.filter((q) => T.includes(kindOf(q))); return L.length ? L[Math.floor(r * L.length)] : null; };

  const U = { tLook: { value: tLook }, tPrint: { value: prints.tex }, tTile: { value: tiles.tex }, uLay: { value: uLay }, uDark: TX?.U?.uNight || { value: 0 } };

  // ───────── знак бренда для экранов: цветной, на своём фоне или на прозрачном ─────────
  const arts = new Map();
  function art(b, what = "mark", o = {}) {
    const P = pal(b), key = [b, what, o.bg ?? "", o.a ?? "", o.b ?? "", o.c ?? "", o.clear ? 1 : 0].join(); let c = arts.get(key); if (c) return c; const [x0, y0, w, h] = ART[what]; c = document.createElement("canvas"); c.width = w; c.height = h; arts.set(key, c); if (arts.size > 420) arts.delete(arts.keys().next().value);
    const hex = (q) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16)), K = [o.a || P.a, o.b || P.b, o.c || P.c].map(hex), bg = hex(o.bg || P.bg);
    c.done = data(b).then((d) => { const im = new ImageData(w, h), q = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y0 + y) * 512 + x0 + x) * 4, u = (y * w + x) * 4, r = d[i] / 255, g = d[i + 1] / 255, l = d[i + 2] / 255, s = Math.min(1, r + g + l), z = s > 0 ? s / (r + g + l) : 0; for (let k = 0; k < 3; k++) { const v = (K[0][k] * r + K[1][k] * g + K[2][k] * l) * z; q[u + k] = o.clear ? (s > 0 ? v / s : 0) : v + bg[k] * (1 - s); } q[u + 3] = o.clear ? s * 255 : 255; } c.getContext("2d").putImageData(im, 0, 0); }).catch(() => {}); return c;
  }
  // плакат бренда: светящиеся щиты на остановках, рамы над полками
  const SLOG = ["Новая коллекция", "Зима 2027", "Скидки до 50%", "Сшито в Москве", "Тёплое уже в магазинах", "Успей до Нового года", "Тираж сто штук", "Вторая вещь дешевле"];
  function poster(b, w = 320, h = 480, n = b) {
    const P = pal(b), c = document.createElement("canvas"), g = c.getContext("2d"), B0 = lin(P.bg), hex = (v) => "#" + v.map((q) => Math.round(Math.max(0, Math.min(1, l2s(q))) * 255).toString(16).padStart(2, "0")).join(""), wide = w > h; c.width = w; c.height = h; const bg = g.createLinearGradient(0, 0, w * 0.3, h); bg.addColorStop(0, hex(tone(B0, 0.05))); bg.addColorStop(1, hex(tone(B0, -0.09))); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const big = art(b, "big", { clear: 1 }), word = art(b, "word", { clear: 1 }), mk = art(b, "mark", { clear: 1 }), small = `600 ${Math.round(Math.min(w, h) * 0.062)}px "Golos Text", "Segoe UI", sans-serif`;
    c.done = Promise.all([big.done, word.done, mk.done]).then(() => {
      g.imageSmoothingQuality = "high"; const put = (im, x, y, ww) => { const hh = (ww * im.height) / im.width; g.drawImage(im, x - ww / 2, y - hh / 2, ww, hh); }, say = (t, x, y) => { g.font = small; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = P.a; g.globalAlpha = 0.92; g.fillText(t, x, y, w * 0.9); g.globalAlpha = 1; };
      if (wide) { put(mk, h * 0.52, h / 2, h * 0.70); put(word, h * 0.95 + (w - h * 1.05) / 2, h * 0.5, Math.min(w - h * 1.15, h * 3)); }
      else if (n % 3 === 0) { put(big, w / 2, h * 0.43, w * 0.98); say(SLOG[(n * 5) % 8], w / 2, h * 0.89); }
      else if (n % 3 === 1) { put(word, w / 2, h * 0.13, w * 0.80); g.save(); g.beginPath(); g.rect(0, h * 0.22, w, h * 0.78); g.clip(); put(mk, w * 0.60, h * 0.60, w * 1.12); g.restore(); g.fillStyle = hex(tone(B0, -0.09)); g.fillRect(0, h * 0.88, w, h * 0.12); say(SLOG[(n * 5 + 1) % 8], w / 2, h * 0.94); }
      else { g.strokeStyle = P.b; g.lineWidth = w * 0.016; g.strokeRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14); put(mk, w / 2, h * 0.34, w * 0.58); put(word, w / 2, h * 0.62, w * 0.72); say(SLOG[(n * 5 + 2) % 8], w / 2, h * 0.77); }
      return c; });
    return c;
  }
  // то же самое картинкой для страницы
  const urls = new Map();
  function logo(b, what = "mark", o = {}) { const im = document.createElement("img"), k = [b, what, JSON.stringify(o)].join(); im.alt = ""; im.draggable = false; im.className = "b-logo"; im.decoding = "async"; const u = urls.get(k); if (u) im.src = u; else { const c = art(b, what, o); c.done.then(() => { let v = urls.get(k); if (!v) urls.set(k, (v = c.toDataURL("image/png"))); im.src = v; }); } return im; }
  return { U, row, need, hold, ready, art, logo, pal, data, house, mine, mineFor, poster, pool, any, near, stock, HOUSE, has: (b) => at[b] >= 0, look, stat: () => ({ листов: slot.filter((b) => b >= 0).length, строк: made.reduce((a, v) => a + v, 0) }) };
}
