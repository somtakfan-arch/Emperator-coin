// Вторая очередь известных домов: Пашков дом, особняк Морозова, гостиница на Тверской, Политехнический.
// Устроено как в iconic.js: MORE — где дом стоит и чем рисовать двор и дальний вид, MAKE2 — сам фасад.
import { M, K } from "./facadekit.js";
import { finial, figure, dot } from "./iconic.js";

const PI = Math.PI, PL = M.plaster, LM = M.lime, GR = M.granite;
// part — высота части на карте (дом собран из частей), off — какие части убрать, plain — просто гладкая стена своего цвета
export const MORE = {
  pashC: { at: [-566.0, 250.3], part: 19, h: 19, wall: "#ece8de", roof: "#9aa3a4", lv: 3, off: [[-566.4, 249.7, 22], [-565.2, 250.1, 30], [-545.5, 218.7, 17], [-573.3, 285.1, 17]] },
  pashA: { at: [-569.4, 248.5], part: 9, h: 9, wall: "#e6e1d5", roof: "#c9c5ba", lv: 2 },
  pashD: { at: [-565.1, 250.2], part: 27, h: 27, wall: "#ece8de", roof: "#9aa3a4", lv: 8 },
  pashN: { at: [-547.0, 218.0], part: 13, h: 13, wall: "#ece8de", roof: "#9aa3a4", lv: 3 },
  pashS: { at: [-574.6, 284.5], part: 13, h: 13, wall: "#ece8de", roof: "#9aa3a4", lv: 3 },
  pashG: { at: [-552.9, 230.8], part: 9.5, h: 8.4, wall: "#e6e1d5", roof: "#9aa3a4", lv: 2 },
  pashH: { at: [-570.2, 272.5], part: 9.5, h: 8.4, wall: "#e6e1d5", roof: "#9aa3a4", lv: 2 },
  pashP: { at: [-545.5, 218.7], part: 2, h: 2, wall: "#cfcabd", roof: "#cfcabd", plain: 1 },
  pashQ: { at: [-573.3, 285.1], part: 2, h: 2, wall: "#cfcabd", roof: "#cfcabd", plain: 1 },
  morozov: { at: [-868.1, -131.8], h: 11.6, wall: "#d8d0bf", roof: "#5f6468", lv: 3 },
  carlton: { at: [-272.8, -576.5], h: 38, wall: "#dccdb2", roof: "#4f5860", lv: 11 },
  // гостиница «Москва»: на карте два десятка частей, лицо у неё к Манежной площади
  msF: { at: [-57.1, -528.3], part: 64, h: 64, wall: "#dfd3ba", roof: "#6b7075", lv: 18 },
  msL: { at: [-87.7, -549.2], part: 52, h: 52, wall: "#dfd3ba", roof: "#6b7075", lv: 15 },
  msR: { at: [-35.0, -505.6], part: 52, h: 52, wall: "#dfd3ba", roof: "#6b7075", lv: 15 },
  msT: { at: [34.2, -593.3], part: 50, h: 50, wall: "#dfd3ba", roof: "#6b7075", lv: 14 },
  msU: { at: [-9.5, -651.3], part: 50, h: 50, wall: "#dfd3ba", roof: "#6b7075", lv: 14 },
  msM: { at: [-18.3, -581.6], part: 44, mh: 16, h: 44, wall: "#dfd3ba", roof: "#6b7075", lv: 8 },
  msB: { at: [10.4, -614.6], part: 16, h: 16, wall: "#d3c8b1", roof: "#6b7075", lv: 4 },
  msP: { at: [-65.9, -521.6], part: 20, mh: 8, h: 20, wall: "#d3c8b1", roof: "#cfc6b4", lv: 3 },
  msA: { at: [-66.4, -521.1], part: 8, h: 8, wall: "#7d766c", roof: "#cfc6b4", plain: 1 },
  msC: { at: [-65.5, -522.1], part: 22.5, mh: 20, h: 22.5, wall: "#e6dcc6", roof: "#cfc6b4", plain: 1 },
  // стеклянные купола торгового центра под Манежной площадью, самый большой — «Часы мира»
  ...Object.fromEntries([[-178.9, -427.8, 5], [-120.8, -476.2, 2], [-141.8, -462.0, 2], [-161.9, -448.3, 2], [-252.8, -323.2, 3], [-236.8, -348.7, 2], [-270.3, -295.7, 2]].map(([x, z, h], i) => ["cup" + i, { at: [x, z], part: h, h, dome: 1, wall: "#8f887d", roof: "#5f8fb0" }])),
  poly: { at: [741.7, -659.5], h: 19.5, wall: "#cdb996", roof: "#5c6a66", lv: 5, drop: 1 },
  mht: { at: [-290.7, -945.0], h: 15, wall: "#b4bba2", roof: "#5b6462", lv: 3 },
  mhat: { at: [-862.2, -1056.3], h: 21, wall: "#8d6a58", roof: "#5a5654", lv: 6 },
  scena: { at: [-34.4, -867.9], h: 26, wall: "#dfcfa6", roof: "#6f8a80", lv: 5 },
  gost: { at: [532.5, -177.2], part: 14.4, h: 14.4, wall: "#ead8ab", roof: "#7d8f88", lv: 2 },
};

// переход из настоящих координат в оси стены
const local = (F, x, z) => { const p = F.at(0, 0, 0), dx = x - p[0], dz = z - p[2]; return [dx * F.rx + dz * F.rz, dx * F.nx + dz * F.nz]; };
// ваза на балюстраде
const vase = (F, s, y, o, col, k = 1) => F.lathe(s, o, [[0.20 * k, y], [0.20 * k, y + 0.12 * k], [0.08 * k, y + 0.22 * k], [0.10 * k, y + 0.34 * k], [0.30 * k, y + 0.62 * k], [0.32 * k, y + 0.82 * k], [0.18 * k, y + 0.96 * k], [0.24 * k, y + 1.06 * k], [0.05 * k, y + 1.20 * k], [0.07 * k, y + 1.32 * k], [0.01, y + 1.42 * k]], col, PL, false, 8);
// двускатная крыша над портиком: от края фронтона назад
function slopes(F, s0, s1, y, h, o0, o1, col) { const c = (s0 + s1) / 2, l = Math.hypot(h, c - s0), A = F.skin(M.shutter); F.quad([[s0, y, o0], [c, y + h, o0], [c, y + h, o1], [s0, y, o1]], [-h / l, (c - s0) / l, 0], col, A); F.quad([[s1, y, o0], [c, y + h, o0], [c, y + h, o1], [s1, y, o1]], [h / l, (c - s0) / l, 0], col, A); }

// ───────── Пашков дом: белый дворец на холме напротив Кремля, круглый бельведер, флигели с портиками ─────────
const PW = "#f0ece3", PS = "#e7e2d6", PB = "#d9d4c6", PR = "#98a3a5", PO = { col: PW, sur: 0.16, sp: 0.07 }, FR = (F) => dot(F, 0.93, 0.38) > 0.98, BK = (F) => dot(F, -0.92, -0.38) > 0.98;
function pashC(k) {
  for (const F of k.faces) {
    const L = F.L, long = FR(F) || BK(F), N = long ? 9 : 5, m = 0.7, q = (L - 2 * m) / N, S = F.axes(m, L - m, N);
    F.tiers(S, [[0, 3.2, PB, LM, 2, [[1.0, 1.1, 1.2, { ...PO, sur: 0.08, sill: 0, fr: 1 }]]], [3.2, 9, PS, PL, 1, [[4.2, 1.5, 3.5, { ...PO, arch: 1, key: 1 }]]], [9, 16.4, PW, PL, 0, [[9.9, 1.45, 3.3, { ...PO, sand: 2 }], [14.5, 1.3, 1.25, PO]]]]);
    F.band(0, L, 2.95, 0.35, 0.16, PW); F.cornice(0, L, 8.5, 0.55, 0.42, PW, { dent: 0 }); F.band(0, L, 9.05, 0.5, 0.12, PW);
    for (let i = 0; i <= N; i++) F.pil(Math.min(L - 0.5, Math.max(0.5, m + i * q)), 9.55, 16.4, 0.78, 0.2, PW);
    F.box(0, L, 16.4, 17.7, 0, 0.24, PW, PL, "t"); F.relief(0.1, L - 0.1, 16.95, 17.6, 0.26, PW, 2); F.cornice(0, L, 17.7, 1.3, 0.85, PW, { b: 0.18, dent: 0.26, step: 0.6 }); F.box(0, L, 19, 19.4, -0.45, 0.02, PW, PL, "b"); F.balus(0, L, 19.4, 1.0, 0, PW, PL, q); for (let i = 0; i <= N; i += 2) vase(F, Math.min(L - 0.4, Math.max(0.4, i * (L / N))), 20.5, -0.12, PW);
  }
}
// выступ с аркадой и лоджия с четырьмя колоннами
function pashA(k) {
  for (const F of k.faces) {
    const L = F.L, main = FR(F) && L > 15, yard = BK(F) && L > 10, flush = (L > 20 && !main) || (Math.abs(L - 6.8) < 0.15) || (Math.abs(L - 5.8) < 0.15); if (flush) { F.wall(0, 0.01, 0, 0.01, [], PS); continue; }
    if (!main && !yard) { F.tiers(L > 2.9 ? [L / 2] : [], [[0, 3.2, PB, LM, 2], [3.2, 9, PS, PL, 1, [[4.2, 1.3, 3.5, { ...PO, arch: 1, key: 1 }]]]]); F.band(0, L, 2.95, 0.35, 0.16, PW); F.cornice(0, L, 8.4, 0.6, 0.5, PW, { dent: 0 }); F.balus(0, L, 9, 1, 0, PW, PL, 3); continue; }
    const N = main ? 5 : 3, q = L / N, S = F.axes(0, L, N), c = L / 2; F.tiers(S, [[0, 9, PS, PL, 1, [[main ? 2.4 : 1.0, main ? 2.3 : 2.5, main ? 5.4 : 6.2, { ...PO, arch: 1, key: 1, rev: 0.7, sur: 0.3, kind: K.arch, sill: main ? 1 : 0 }]]]]); F.band(0, L, 0, 0.9, 0.14, PB, LM); F.cornice(0, L, 8.3, 0.7, 0.6, PW, { dent: 0.2 });
    const X = [-1.5, -0.5, 0.5, 1.5].map((v) => c + v * 3.75), a = X[0] - 1.0, z = X[3] + 1.0, dp = main ? 3.2 : 4.1; if (!main) { F.balus(0, L, 9, 1, 0, PW, PL, 3.2); for (const s of [0.4, L - 0.4]) vase(F, s, 10.1, -0.12, PW); continue; }
    for (const s of X) F.column(s, 9, 16.4, 0.5, { ord: "cor", col: PW, out: -0.85 }); F.box(a, z, 16.4, 17.7, -dp, -0.22, PW); F.relief(a + 0.1, z - 0.1, 16.95, 17.6, -0.2, PW, 2); F.cornice(a, z, 17.7, 1.3, 0.85, PW, { b: -0.26, dent: 0.26, step: 0.6, c0: null, c1: null }); F.box(a, z, 18.6, 19, -dp, -0.3, PW, PL, "b"); F.balus(a, z, 19, 1.4, -0.25, PW, PL, 3.75); for (const s of X) vase(F, s, 20.5, -0.4, PW);
    F.balus(0, X[0] - 0.9, 9, 1, 0, PW, PL, 2.4); F.balus(X[3] + 0.9, L, 9, 1, 0, PW, PL, 2.4); for (let i = 0; i < 3; i++) F.balus(X[i] + 0.7, X[i + 1] - 0.7, 9, 1, -0.6, PW, PL, 3); for (const s of [1.1, L - 1.1]) { F.box(s - 0.6, s + 0.6, 9, 10.5, -1.5, -0.2, PW, PL, "b"); figure(F, s, 10.5, 2.7, -0.4, PW, PL); }
  }
}
// бельведер: барабан с парными колоннами, балюстрада и низкий купол
function pashD(k) {
  k.faces.forEach((F, i) => {
    const L = F.L, c = L / 2; F.wall(0, L, 18.9, 25.2, [F.win(c, 20.9, 1.7, 3.6, { ...PO, arch: 1, key: 1 })], PW); F.box(0, L, 18.9, 20.2, 0, 0.75, PW, PL, "b"); for (const s of [0.42, 1.35, L - 1.35, L - 0.42]) F.column(s, 20.2, 25.2, 0.3, { ord: "ion", col: PW, out: 0.4 });
    F.box(0, L, 25.2, 26, 0, 0.62, PW, PL, "t"); F.cornice(0, L, 26, 1.0, 0.6, PW, { b: 0.55, dent: 0.2 }); F.balus(0, L, 27, 0.95, 0.25, PW, PL, L); for (const s of [0]) vase(F, s, 28.05, 0.1, PW, 0.9);
    if (i === 0) { const [s, o] = local(F, -565.1, 250.2); F.lathe(s, o, [[6.7, 27], [6.1, 27.05], [5.6, 27.2], [5.6, 28.1], [5.9, 28.2], [5.9, 28.4], [5.3, 28.6]], PW, PL, false, 28); F.lathe(s, o, [[5.4, 28.5], [5.1, 29.1], [4.3, 29.9], [3.1, 30.55], [1.7, 30.95], [1.0, 31.05]], PR, M.shutter, false, 28); F.lathe(s, o, [[1.0, 31.0], [1.0, 31.5], [0.75, 31.6], [0.7, 32.3], [0.95, 32.45], [0.5, 32.7], [0.42, 33.3], [0.62, 33.7], [0.34, 34.1], [0.05, 35.2]], PW, PL, false, 12); }
  });
}
// флигель: четыре ионические колонны, фронтон, за ними окна
function pashN(k) {
  for (const F of k.faces) {
    const L = F.L, c = L / 2, f = FR(F), N = f ? 3 : 3, S = F.axes(0.5, L - 0.5, N);
    F.tiers(S, [[0, 2.4, PB, LM, 2, f ? [] : [[0.8, 1.0, 1.0, { ...PO, sur: 0.06, sill: 0, fr: 1 }]]], [2.4, 10.4, PW, PL, 0, f ? [[2.4, 1.6, 4.3, { ...PO, sill: 0, kind: K.door, sand: 2 }, [S[1]]], [3.4, 1.5, 3.2, { ...PO, sand: 2 }, [S[0], S[2]]], [8.2, 1.25, 1.2, PO]] : [[3.4, 1.4, 3.2, { ...PO, sand: 1 }], [8.2, 1.25, 1.2, PO]]]]); if (f) F.door(S[1], 2.4, 1.6, 4.3, -0.18, "#5d4630");
    F.band(0, L, 2.1, 0.35, 0.14, PW); if (!f) for (const s of [0.45, L - 0.45]) F.pil(s, 2.5, 10.4, 0.8, 0.16, PW); const o = f ? 3.0 : 0.12; F.box(0, L, 10.4, 11.7, 0, o, PW, PL, "t"); F.relief(0.1, L - 0.1, 10.95, 11.6, o + 0.02, PW, 2); F.cornice(0, L, 11.7, 1.3, 0.8, PW, { b: o - 0.04, dent: 0.24, step: 0.56 });
    if (!f) { if (BK(F)) F.gable(-0.7, L + 0.7, 13, 2.7, 0.05, 0.9, 0.4, PW, PS); continue; }
    const X = [0, 1, 2, 3].map((i) => 0.85 + (i * (L - 1.7)) / 3); for (const s of X) F.column(s, 2, 10.4, 0.48, { ord: "ion", col: PW, out: 2.35 }); for (const s of [X[0], X[3]]) F.pil(s, 2.4, 10.4, 0.8, 0.16, PW);
    F.gable(-0.75, L + 0.75, 13, 2.7, 2.3, 3.85, 0.42, PW, PS); F.relief(c - 3.4, c + 3.4, 13.25, 14.4, 2.62, PW, 0); slopes(F, -0.75, L + 0.75, 13.4, 2.7, 3.0, -12.9, PR); F.box(-0.3, L + 0.3, 12.6, 13.02, -12.6, 3.0, PW); for (const [s, y] of [[-0.3, 13.4], [c, 16.1], [L + 0.3, 13.4]]) vase(F, s, y, 3.3, PW, 0.9);
    for (let i = 0; i < 6; i++) F.box(0.2, L - 0.2, 0, 2 - (i + 1) * 0.29, 3.2 + i * 0.36, 3.2 + (i + 1) * 0.36, PB, LM, "b");
  }
}
// галереи между домом и флигелями
function pashG(k) {
  for (const F of k.faces) { const L = F.L, N = Math.max(3, Math.round(L / 2.9)), q = L / N, S = F.axes(0, L, N); F.tiers(S, [[0, 2.4, PB, LM, 2], [2.4, 7.2, PS, PL, 1, [[2.9, 1.5, 3.4, { ...PO, arch: 1, key: 1 }]]]]); F.band(0, L, 2.1, 0.35, 0.14, PW); for (let i = 0; i <= N; i++) F.pil(Math.min(L - 0.35, Math.max(0.35, i * q)), 2.5, 7.2, 0.5, 0.12, PW, { leaf: 0 }); F.box(0, L, 7.2, 7.6, 0, 0.14, PW, PL, "t"); F.cornice(0, L, 7.6, 0.8, 0.5, PW, { dent: 0.2 }); F.box(0, L, 8.4, 8.6, -0.4, 0, PW, PL, "b"); F.balus(0, L, 8.6, 0.9, 0, PW, PL, q); }
}

// ───────── особняк Морозова на Воздвиженке: две башни в каменных ракушках, витые колонны, кружевной карниз ─────────
const MZ = "#dcd3c1", MB = "#bdb4a2", MD = "#c9bfab", MS = "#a39985";
// столбик, свитый как канат
const rope = (F, s, y0, y1, r, o, col = MZ) => { const n = Math.max(3, Math.round((y1 - y0) / 0.34)), P = [[r * 1.5, y0], [r * 1.5, y0 + 0.16], [r * 1.05, y0 + 0.24]]; for (let i = 0; i < n; i++) { const a = y0 + 0.26 + ((y1 - y0 - 0.6) * i) / n, h = (y1 - y0 - 0.6) / n; P.push([r * 0.82, a], [r * 1.08, a + h * 0.5]); } P.push([r * 0.85, y1 - 0.34], [r * 1.5, y1 - 0.16], [r * 1.5, y1]); F.lathe(s, o, P, col, LM, false, 8); };
// ракушка на стене: веер из пяти граней
function shell(F, s, o, R, t, y, r) { const A = F.skin(LM), at = (a, d, e) => { const u = t + (Math.cos(a) * d) / R; return [s + Math.sin(u) * (R + e), y + Math.sin(a) * d, o + Math.cos(u) * (R + e)]; }, n = [Math.sin(t), 0.25, Math.cos(t)], top = at(-PI / 2, r * 0.55, 0.16); for (let i = 0; i < 4; i++) { const a = -0.35 + (i * (PI + 0.7)) / 4, b = -0.35 + ((i + 1) * (PI + 0.7)) / 4; F.quad([top, at(a, r, 0.02), at((a + b) / 2, r * 1.04, 0.07), at(b, r, 0.02)], [n[0] + Math.sin(t + 1.57) * Math.cos((a + b) / 2) * 0.5, n[1] + Math.sin((a + b) / 2) * 0.4, n[2] + Math.cos(t + 1.57) * Math.cos((a + b) / 2) * 0.5].map((v, _, q) => v / Math.hypot(...q)), MS, A); } }
// зубчатая корона: столбики и дужки между ними
function crown(F, s0, s1, y, o, col = MZ) { const n = Math.max(2, Math.round((s1 - s0) / 0.95)), q = (s1 - s0) / n; F.box(s0, s1, y, y + 0.3, o - 0.3, o, col, LM, "b"); for (let i = 0; i <= n; i++) { const s = s0 + i * q; F.box(s - 0.13, s + 0.13, y + 0.3, y + 1.05, o - 0.28, o - 0.02, col, LM, "b"); F.lathe(s, o - 0.15, [[0.17, y + 1.05], [0.05, y + 1.45], [0.01, y + 1.6]], col, LM, false, 4); if (i < n) { F.ring(s + q / 2, y + 0.3, q * 0.22, q * 0.38, o - 0.24, o - 0.06, col, LM, 1.35, 6); } } }
function tower(F, x, z, R, H) {
  const [s, o] = local(F, x, z); F.lathe(s, o, [[R + 0.22, 0], [R + 0.22, 1.5], [R + 0.05, 1.7], [R, 1.75], [R, 2.0], [R + 0.13, 2.08], [R + 0.13, 2.26], [R, 2.34], [R, H - 1.7], [R + 0.16, H - 1.6], [R + 0.16, H - 1.4], [R + 0.05, H - 1.3], [R + 0.05, H - 0.6], [R + 0.5, H - 0.2], [R + 0.5, H], [R - 0.3, H + 0.02], [0.05, H + 0.9]], MZ, LM, false, 28);
  const rows = Math.floor((H - 4.4) / 0.86), per = Math.round((2 * PI * R) / 0.98); for (let i = 0; i < rows; i++) for (let j = 0; j < per; j++) { const t = ((j + (i % 2) * 0.5) / per) * 2 * PI - PI; if (Math.cos(t - Math.atan2(-0.11 * F.rx + 0.99 * F.rz, -0.11 * F.nx + 0.99 * F.nz)) < -0.25) continue; shell(F, s, o, R, t, 2.9 + i * 0.86, 0.33); }
  const N = Math.round((2 * PI * R) / 1.0); for (let i = 0; i < N; i++) { const t = (i / N) * 2 * PI, u = Math.sin(t), v = Math.cos(t), q = R + 0.32; F.lathe(s + u * q, o + v * q, [[0.27, H], [0.30, H + 0.5], [0.22, H + 0.62], [0.34, H + 0.86], [0.16, H + 1.06], [0.05, H + 1.2], [0.01, H + 1.34]], MZ, LM, false, 6); } F.lathe(s, o, [[R + 0.46, H], [R + 0.46, H + 0.34], [R + 0.18, H + 0.34], [R + 0.18, H]], MZ, LM, false, 28);
}
function morozov(k) {
  let left = false, right = false;
  for (const F of k.faces) {
    const L = F.L, street = F.mz > -124.2, lt = street && F.mx > -880 && F.mx < -875.4 && F.mz > -122.5, rt = street && F.mx > -868 && F.mx < -858.6; if (lt) { if (!left) { left = true; F.wall(0, 0.01, 0, 0.01, [], MZ); tower(F, -878.3, -118.9, 3.05, 14.2); } else F.wall(0, 0.01, 0, 0.01, [], MZ); continue; } if (rt) { if (!right) { right = true; tower(F, -863.3, -120.6, 4.35, 14.2); } F.wall(0, 0.01, 0, 0.01, [], MZ); continue; }
    const N = Math.max(1, Math.round(L / 3.4)), q = L / N, S = F.axes(0, L, N), hall = street && Math.abs(L - 9.3) < 0.3, W = { col: MZ, mt: LM, sur: 0.24, sp: 0.14 };
    if (hall) { // вход: подкова на витых колоннах, над ней балкон и тройное окно
      const c = L / 2; F.wall(0, L, 0, 11.6, [F.win(c, 0.9, 2.5, 4.6, { ...W, arch: 1.15, kind: K.door, rev: 0.9, sill: 0, key: 1 }), ...[-2.1, 0, 2.1].map((d) => F.win(c + d, 7.0, 1.2, 2.9, { ...W, arch: 1.2, fr: 1, sill: 0 }))], MZ, LM, 3); F.door(c, 0.9, 2.5, 4.4, -0.8, "#4b321f"); F.ring(c, 4.0, 1.5, 2.0, 0, 0.42, MZ, LM, 1.15); for (const d of [-1.95, -1.55, 1.55, 1.95]) rope(F, c + d, 0.9, 4.1, 0.17, 0.42); F.box(c - 2.5, c + 2.5, 5.95, 6.3, 0, 1.0, MZ, LM); crown(F, c - 2.5, c + 2.5, 6.3, 1.0); for (const d of [-3.1, -1.05, 1.05, 3.1]) rope(F, c + d, 6.6, 10.2, 0.12, 0.2); for (let i = 0; i < 4; i++) F.box(c - 2.6 - i * 0.2, c + 2.6 + i * 0.2, 0, 0.9 - i * 0.22, 0, 1.0 + i * 0.36, MB, GR, "b"); F.medal(c, 6.0, 0.4, 1.02, MD, MZ, LM);
    } else if (L < 2.6) F.tiers([], [[0, 1.5, MB, LM, 2], [1.5, 11.6, MZ, LM, 3]]); else {
      F.tiers(S, [[0, 1.5, MB, LM, 2, [[0.4, 1.0, 0.7, { sur: 0.06, sill: 0, fr: 1, col: MB, mt: LM }]]], [1.5, 11.6, MZ, LM, 3, [[2.6, 1.5, 3.0, { ...W, arch: street ? 0.8 : 0.3, fr: 1 }], [7.3, 1.35, 2.6, { ...W, arch: street ? 1.1 : 0.3, fr: 1 }]]]]);
      if (street) for (const s of S) { for (const d of [-1.05, 1.05]) { rope(F, s + d, 2.4, 5.3, 0.12, 0.2); rope(F, s + d * 0.92, 7.1, 9.7, 0.1, 0.18); } F.cap(s - 1.3, s + 1.3, 5.75, 0.24, 0.4, MZ, LM); }
    }
    F.band(0, L, 1.35, 0.35, 0.2, MZ, LM); F.band(0, L, 6.3, 0.3, 0.16, MZ, LM); F.relief(0.05, L - 0.05, 10.3, 11.2, 0.03, MZ, 2); F.cornice(0, L, 11.0, 0.6, 0.55, MZ, { mt: LM, dent: 0.14, step: 0.3 }); crown(F, 0, L, 11.6, 0.25);
  }
}

// ───────── гостиница на углу Манежной: песчаный камень, арки внизу, два верхних этажа под мансардой ─────────
function carlton(k) {
  const w = "#dfd0b4", l = "#ece2cd", b0 = "#a39583", rf = "#525b63";
  for (const F of k.faces) {
    const L = F.L, N = Math.max(1, Math.round(L / 3.6)), q = L / N, S = F.axes(0, L, N), W = { col: l, mt: LM, sur: 0.16 }, small = L < 3.2;
    F.tiers(small ? [] : S, [[0, 7.6, b0, GR, 2, [[0.7, Math.min(2.3, q - 0.9), 5.4, { ...W, arch: 0.9, kind: K.arch, rev: 0.45, key: 1, sill: 0 }]]], [7.6, 28, w, LM, 3, [[8.7, 1.5, 2.3, { ...W, sand: 1 }], [12.1, 1.5, 2.3, W], [15.5, 1.5, 2.2, W], [18.8, 1.5, 2.1, W], [22.0, 1.5, 2.1, W], [25.2, 1.5, 1.8, W]]], [28, 31.4, w, LM, 0, [[28.8, 1.5, 1.9, W]]]]);
    F.cornice(0, L, 7.0, 0.6, 0.5, l, { mt: LM, dent: 0 }); F.band(0, L, 11.4, 0.3, 0.14, l, LM); F.cornice(0, L, 27.2, 0.8, 0.7, l, { mt: LM, dent: 0.22 }); F.cornice(0, L, 30.7, 0.7, 0.7, l, { mt: LM, dent: 0.2 }); if (!small) for (let i = 0; i <= N; i += 2) F.pil(Math.min(L - 0.5, Math.max(0.5, i * q)), 11.8, 27.2, 0.8, 0.2, l, { mt: LM }); if (!small) for (let i = 1; i < N; i += 3) F.balcony(S[i] - 1.2, S[i] + 1.2, 12.0, 0.8, l, { mt: LM });
    F.mould([[0, 31.4], [-1.6, 36.4], [-3.2, 38]], 0, L, rf, M.shutter); if (!small) for (const s of S) { F.box(s - 0.85, s + 0.85, 31.7, 34.4, -1.5, -0.1, l, LM, "b"); F.pane(s - 0.6, s + 0.6, 32.1, 34.0, -0.08, K.win, 0); F.cap(s - 1.05, s + 1.05, 34.4, 0.22, 0.15, l, LM); }
  }
}

// ───────── гостиница «Москва»: гранитный низ, портик из двенадцати пилонов, лоджии с арками под самым карнизом ─────────
const HW = "#e2d6bd", HL = "#efe6d3", HG = "#7f786e", obelisk = (F, s, y, o, h, col) => { F.box(s - 0.55, s + 0.55, y, y + h * 0.28, o - 1.1, o, col, LM, "b"); F.lathe(s, o - 0.55, [[0.44, y + h * 0.28], [0.26, y + h * 0.9], [0.01, y + h]], col, LM, false, 4); };
const mosk = (kind) => (k) => {
  for (const F of k.faces) {
    const L = F.L, out = kind === "P" ? dot(F, -0.65, 0.76) > 0.97 : L > 7 && (kind !== "F" || dot(F, -0.65, 0.76) > 0.97), N = Math.max(1, Math.round(L / 3.75)), q = L / N, S = F.axes(0, L, N), W = { col: HL, mt: LM, sur: 0.16, sp: 0.06 }, bare = { ...W, sur: 0, fr: 0 }, rows = (a, b, w = 1.6, h = 2.1, o = W) => { const R = []; for (let y = a; y + h < b; y += 3.5) R.push([y, w, h, o]); return R; };
    if (kind === "B") { if (L < 3) { F.tiers([], [[0, 6.2, HG, GR, 2], [6.2, 16, HW, LM, 3]]); continue; } F.tiers(S, [[0, 6.2, HG, GR, 2, [[0.6, Math.min(2.6, q - 0.9), 4.7, { ...W, col: HG, mt: GR, kind: K.shop, rev: 0.4, sur: 0.12, sill: 0 }]]], [6.2, 16, HW, LM, 3, rows(7.4, 15, 1.6, 2.2)]]); F.cornice(0, L, 5.8, 0.6, 0.45, HL, { mt: LM, dent: 0 }); F.cornice(0, L, 15.2, 0.8, 0.6, HL, { mt: LM, dent: 0 }); continue; }
    if (kind === "M") { F.tiers(L < 3 ? [] : S, [[16, 44, HW, LM, 3, L < 3 ? [] : L > 40 ? rows(17, 43) : rows(17, 43, 1.6, 2.1, bare)]]); F.cornice(0, L, 42.9, 1.1, 0.9, HL, { mt: LM, dent: 0.26 }); if (L > 40) for (let i = 1; i < N; i += 4) F.balcony(S[i] - 1.3, S[i] + 1.3, 27.3, 0.9, HL, { mt: LM }); continue; }
    if (kind === "P") { if (!out) { F.tiers([], [[8, 20, HW, LM, 3]]); continue; } const X = F.axes(0.8, L - 0.8, 11), d = (L - 1.6) / 11; F.tiers(X, [[8, 20, HW, LM, 3, [[8.8, 1.9, 4.4, { ...W, fr: 1 }], [14.6, 1.9, 3.6, { ...W, fr: 1 }]]]]); for (let i = 0; i <= 11; i++) F.pil(0.8 + i * d, 8, 19, 1.15, 0.5, HG, { mt: GR, leaf: 0 }); F.cornice(0, L, 19, 1.0, 0.8, HL, { mt: LM, dent: 0 }); continue; }
    if (kind === "F") {
      if (!out) { F.tiers(L > 7 ? S : [], [[0, 64, HW, LM, 3, L > 7 ? rows(45, 57, 1.6, 2.1, bare) : []]]); F.cornice(0, L, 61.2, 1.2, 1.0, HL, { mt: LM, dent: 0.3 }); continue; }
      const A = F.axes(1.2, L - 1.2, 9), d = (L - 2.4) / 9; F.tiers(S, [[22, 47.6, HW, LM, 3, [...rows(24.2, 36, 1.65, 2.3), ...rows(37.6, 47.4, 1.65, 2.2)]], [47.6, 58.6, HL, LM, 0, [[48.6, d - 1.5, 9.0, { ...W, arch: 1, kind: K.arch, rev: 1.6, sur: 0.32, sp: 0.12, key: 1, sill: 0 }, A]]], [58.6, 64, HW, LM, 3]]);
      F.cornice(0, L, 36.2, 0.7, 0.6, HL, { mt: LM, dent: 0 }); F.cornice(0, L, 47.0, 0.9, 0.9, HL, { mt: LM, dent: 0.26 }); for (const s of A) F.balus(s - d / 2 + 0.75, s + d / 2 - 0.75, 48.6, 1.1, -0.1, HL, LM, 9); for (let i = 0; i <= 9; i++) F.pil(1.2 + i * d, 47.9, 58.2, 0.95, 0.35, HL, { mt: LM, leaf: 0 }); F.cornice(0, L, 58.2, 1.6, 1.5, HL, { mt: LM, dent: 0.4, step: 1.0 }); F.relief(L / 2 - 9, L / 2 + 9, 60.6, 63.0, 0.03, HL, 0); F.cornice(0, L, 63.2, 0.8, 0.6, HL, { mt: LM, dent: 0 }); for (const s of [1, L * 0.32, L * 0.68, L - 1]) obelisk(F, s, 64, -0.2, 5.5, HL);
      for (let i = 1; i < N; i += 2) F.balcony(S[i] - 1.25, S[i] + 1.25, 41.0, 0.9, HL, { mt: LM }); continue; }
    if (!out) { F.tiers([], [[0, 52, HW, LM, 3]]); continue; } // боковые башни: балконы посередине, наверху тройная арка
    const H = kind === "T" ? 50 : 52, c = L / 2, A = F.axes(0.9, L - 0.9, Math.max(3, Math.round(L / 4.4))), d = (L - 1.8) / A.length; F.tiers(S, [[0, 7.4, HG, GR, 2, [[0.8, Math.min(2.4, q - 0.9), 5.2, { ...W, col: HG, mt: GR, arch: 1, kind: K.arch, rev: 0.4, sill: 0 }]]], [7.4, 40.6, HW, LM, 3, rows(9.0, 40, 1.6, 2.2)], [40.6, 48.4, HL, LM, 0, [[41.6, d - 1.4, 5.8, { ...W, arch: 1, kind: K.arch, rev: 1.3, sur: 0.26, sp: 0.1, key: 1, sill: 0 }, A]]], [48.4, H, HW, LM, 3]]);
    F.cornice(0, L, 6.9, 0.7, 0.55, HL, { mt: LM, dent: 0 }); F.cornice(0, L, 21.7, 0.6, 0.5, HL, { mt: LM, dent: 0 }); F.cornice(0, L, 40.0, 0.8, 0.8, HL, { mt: LM, dent: 0.24 }); for (const s of A) F.balus(s - d / 2 + 0.7, s + d / 2 - 0.7, 41.6, 1.0, -0.1, HL, LM, 9); F.cornice(0, L, 48.4, 1.4, 1.3, HL, { mt: LM, dent: 0.36, step: 0.9 }); for (const y of [12.1, 22.6, 29.6]) F.balcony(c - 2.4, c + 2.4, y, 1.1, HL, { mt: LM, stone: 1 }); if (F.i % 2 === 0) for (const s of [0.9, L - 0.9]) obelisk(F, s, H, -0.2, 4.2, HL);
  }
};

// ───────── Политехнический: русский стиль, арочные окна парами, бочонки-полуколонны, шатровые крыши ─────────
function poly(k) {
  const w = "#cfba95", l = "#f0e9da", b0 = "#a89a84", rf = "#4f6a62", W = { col: l, sur: 0.2, sp: 0.1 };
  // килевидный наличник: полукруг с острым верхом
  const keel = (F, s, y, r, o = 0) => { F.ring(s, y, r, r + 0.24, o, o + 0.2, l, PL, 1.05); F.rake(s - 0.42, y + r + 0.12, s, y + r + 0.66, 0.16, o, o + 0.2, l); F.rake(s, y + r + 0.66, s + 0.42, y + r + 0.12, 0.16, o, o + 0.2, l); };
  const melon = (F, s, y0, y1, r, o) => { const m = (y0 + y1) / 2; F.lathe(s, o, [[r * 1.35, y0], [r * 1.35, y0 + 0.2], [r * 0.8, y0 + 0.28], [r * 0.85, m - 0.4], [r * 1.3, m - 0.3], [r * 1.55, m], [r * 1.3, m + 0.3], [r * 0.85, m + 0.4], [r * 0.8, y1 - 0.3], [r * 1.35, y1 - 0.2], [r * 1.35, y1]], l, PL, true, 10); };
  for (const F of k.faces) {
    const L = F.L, sq = dot(F, -0.79, 0.61) > 0.97, yard = L < 2.6, N = Math.max(1, Math.round(L / (sq ? 4.3 : 3.9))), q = L / N, S = F.axes(0, L, N), mid = sq && L > 4.6 && L < 16; if (yard) { F.tiers([], [[0, 5.2, b0, LM, 2], [5.2, 19.5, w]]); F.cornice(0, L, 18.4, 1.1, 0.8, l, { dent: 0 }); continue; }
    const P = S.flatMap((s) => [s - 0.82, s + 0.82]), pr = q > 3.6 ? P : S; F.tiers(S, [[0, 5.2, b0, LM, 2, [[1.1, 1.9, 3.2, { ...W, arch: 0.9, key: 1, sur: 0.18 }]]], [5.2, 18.4, w, PL, 0, [[6.5, 1.15, 3.7, { ...W, arch: 1, fr: 1 }, pr], [12.6, 1.15, 3.6, { ...W, arch: 1, fr: 1 }, pr]]], [18.4, 19.5, w]]);
    F.band(0, L, 4.9, 0.4, 0.28, l); F.band(0, L, 11.4, 0.5, 0.24, l); F.cornice(0, L, 18.3, 1.2, 0.9, l, { dent: 0.26, step: 0.56 }); F.box(0, L, 17.6, 17.9, 0, 0.14, l); if (sq || L > 20) { for (const s of pr) { keel(F, s, 9.62, 0.66, 0.05); keel(F, s, 15.62, 0.66, 0.05); } for (let i = 0; i <= N; i++) { const s = Math.min(L - 0.35, Math.max(0.35, i * q)); melon(F, s, 5.4, 11.3, 0.2, 0.12); melon(F, s, 12.0, 17.5, 0.2, 0.12); } }
    F.box(0, L, 19.5, 20.3, -0.4, 0.05, l, PL, "b"); if (mid && L > 12) { const c = L / 2, A = F.skin(M.shutter); F.box(0, L, 19.5, 22.2, -11, 0.1, w, PL, "b"); F.cornice(0, L, 21.7, 0.7, 0.6, l, { dent: 0.2 }); for (const s of [L * 0.2, L * 0.5, L * 0.8]) { F.ring(s, 22.3, 0.1, 1.5, -0.2, 0.25, l, PL, 1.1); F.ring(s, 22.3, 0.02, 1.0, -0.2, 0.32, w, PL, 1.1); } const top = [[c, 31, -3.4], [c, 31, -7.6]], B = [[-0.3, 22.4, 0.4], [L + 0.3, 22.4, 0.4], [L + 0.3, 22.4, -11.4], [-0.3, 22.4, -11.4]]; F.quad([B[0], B[1], top[0]], [0, 0.42, 0.9], rf, A); F.quad([B[2], B[3], top[1]], [0, 0.42, -0.9], rf, A); F.quad([B[1], B[2], top[1], top[0]], [0.8, 0.6, 0], rf, A); F.quad([B[3], B[0], top[0], top[1]], [-0.8, 0.6, 0], rf, A); for (const t of top) F.lathe(c, t[2], [[0.12, 30.8], [0.06, 32.4], [0.18, 32.6], [0.01, 33.2]], "#c9a24a", M.shutter, false, 6); }
    if (sq && L > 60) for (const m of [0.25, 0.5, 0.75]) { const s = S[Math.floor(N * m)]; F.box(s - 2.4, s + 2.4, 20.3, 21.4, -0.5, 0.1, w, PL, "b"); F.gable(s - 2.7, s + 2.7, 21.4, 2.6, -0.4, 0.3, 0.22, l, w); }
  }
}

// ───────── МХАТ на Тверском бульваре: бурый туф, глухая стена с каменными складками, стеклянный низ ─────────
// ───────── Художественный театр в Камергерском: фисташковые стены, низ в серо-синей плитке, три дубовых входа с фонарями ─────────
function mht(k) {
  const g = "#b7bea6", w = "#ece9dc", t = "#7f918f", oak = "#4a3524", d = "#5c4632";
  for (const F of k.faces) {
    const L = F.L, front = dot(F, 0.54, 0.84) > 0.98 && L > 30, N = Math.max(1, Math.round(L / 3.6)), q = L / N, S = F.axes(0, L, N), W = { col: w, sur: 0.16, sp: 0.07 };
    if (!front) { if (L < 3) { F.tiers([], [[0, 15, g]]); continue; } F.tiers(S, [[0, 15, g, PL, 0, [[1.3, 1.3, 2.0, W], [5.8, 1.3, 2.2, W], [10.2, 1.3, 1.8, W]]]]); F.band(0, L, 4.6, 0.3, 0.12, w); F.cornice(0, L, 14.2, 0.8, 0.5, w, { dent: 0 }); continue; }
    const c = L / 2, D = [S[2], S[6], S[10]], free = S.filter((s) => !D.includes(s)), sq = { kind: K.grid, fr: 0, sill: 0, col: t, rc: oak, mt: M.ceramic, sur: 0 };
    // низ: плитка, широкие окна мелкой клеткой, входы с дубовыми дверями
    F.tiers(free, [[0, 4.7, t, M.ceramic, 0, [[1.05, 2.1, 2.9, sq], [0, 2.5, 4.1, { kind: K.door, rev: 0.7, sur: 0, sill: 0, rc: t, mt: M.ceramic }, []]]]]);
    F.band(0, L, 0, 0.8, 0.14, "#6b6a66", GR); for (const s of D) { F.box(s - 1.5, s + 1.5, 0, 4.3, 0, 0.16, d, M.plank, "b"); F.box(s - 1.12, s + 1.12, 0, 0.14, 0, 0.9, "#8b8880", GR, "b"); F.door(s, 0.14, 2.0, 2.75, 0.2, oak); F.pane(s - 1.0, s + 1.0, 2.98, 3.95, 0.2, K.grid); F.box(s - 1.62, s + 1.62, 4.12, 4.34, 0, 0.75, oak, M.shutter); }
    F.cornice(0, L, 4.6, 0.55, 0.36, w, { dent: 0 });
    // верх: высокие окна с полками, над ними ряд поменьше; середина чуть впереди
    F.tiers(S, [[5.1, 13.4, g, PL, 0, [[6.0, 1.45, 3.0, { ...W, sand: 1, key: 0 }], [10.6, 1.35, 1.9, W]]]]); F.band(0, L, 9.95, 0.24, 0.12, w);
    for (const s of [0.45, S[4] + q / 2, S[7] + q / 2, L - 0.45]) F.pil(s, 5.2, 13.3, 0.72, 0.18, w); F.cornice(0, L, 13.4, 1.6, 0.85, w, { dent: 0.26, step: 0.62 });
    F.box(c - 6.2, c + 6.2, 15, 16.5, -0.5, 0.1, g, PL, "b"); F.box(c - 6.35, c + 6.35, 16.5, 16.75, -0.6, 0.22, w); F.balus(0, c - 6.3, 15, 0.9, 0, w, PL, q); F.balus(c + 6.3, L, 15, 0.9, 0, w, PL, q);
    // горельеф «Пловец» над правым входом: волна и фигуры в ней
    const s = D[2]; F.box(s - 1.75, s + 1.75, 4.9, 6.05, 0, 0.3, "#6f7c6c", LM); F.relief(s - 1.7, s + 1.7, 4.95, 6.0, 0.33, "#7d8b78", 0);
  }
}

function mhat(k) {
  const t = "#90695a", d = "#76564a", l = "#a88372", br = "#5b4a35";
  for (const F of k.faces) {
    const L = F.L, front = dot(F, -0.87, -0.5) > 0.98, N = Math.round(L / 5.2), q = L / N, S = F.axes(0, L, N); F.tiers(front ? S : F.axes(3, L - 3, Math.round(L / 7)), [[0, 5.6, front ? d : t, LM, front ? 0 : 2, front ? [[0.35, q - 1.1, 4.9, { kind: K.glass, fr: 1, rev: 1.6, sur: 0, sill: 0, rc: d, mt: LM }]] : [[1.4, 1.6, 2.4, { col: d, mt: LM, sur: 0.1, fr: 1 }]]], [5.6, 21, t, LM, 3, front ? [] : [[8, 1.3, 1.6, { col: d, mt: LM, sur: 0.08, fr: 1 }], [13, 1.3, 1.6, { col: d, mt: LM, sur: 0.08, fr: 1 }]]]]);
    if (!front) { F.cornice(0, L, 19.8, 1.2, 0.5, l, { mt: LM, dent: 0 }); F.band(0, L, 5.4, 0.5, 0.2, l, LM); continue; }
    // три каменных козырька со складками, между ними гладкий туф
    for (const [y, h, p] of [[5.4, 1.5, 2.4], [10.4, 1.3, 1.5], [15.4, 1.3, 1.5], [19.6, 1.4, 1.1]]) { F.box(-0.02, L + 0.02, y, y + h, 0, p, t, LM, "", 3); const n = Math.round(L / 1.3), e = L / n; for (let i = 0; i < n; i++) F.quad([[i * e, y - 0.02, p + 0.02], [(i + 0.5) * e, y - 0.02, p + 0.34], [(i + 0.5) * e, y + h, p + 0.34], [i * e, y + h, p + 0.02]], [-0.45, 0, 0.9], l, F.skin(LM)), F.quad([[(i + 0.5) * e, y - 0.02, p + 0.34], [(i + 1) * e, y - 0.02, p + 0.02], [(i + 1) * e, y + h, p + 0.02], [(i + 0.5) * e, y + h, p + 0.34]], [0.45, 0, 0.9], l, F.skin(LM)); }
    for (let i = 0; i <= N; i++) { const s = Math.min(L - 0.3, Math.max(0.3, i * q)); F.box(s - 0.3, s + 0.3, 0, 5.4, 0, 1.4, d, GR, "b"); F.lathe(s, 1.9, [[0.1, 2.6], [0.24, 2.7], [0.24, 3.9], [0.1, 4.0]], br, M.shutter, false, 6); }
  }
}

// ───────── Новая сцена Большого: кремовые стены, высокие арочные окна, белые пилястры на цоколе ─────────
function scena(k) {
  const w = "#e2d2a9", l = "#f3ecdc", b0 = "#c9bfa8";
  for (const F of k.faces) {
    const L = F.L, N = Math.max(1, Math.round(L / 4.1)), q = L / N, S = F.axes(0, L, N), W = { col: l, sur: 0.2, sp: 0.08 }; if (L < 3.4) { F.tiers([], [[0, 5, b0, PL, 1], [5, 26, w]]); F.cornice(0, L, 20.2, 1.2, 0.9, l, { dent: 0 }); continue; }
    F.tiers(S, [[0, 5, b0, PL, 1, [[1.1, 1.5, 2.8, { ...W, key: 1 }]]], [5, 20.2, w, PL, 0, [[6.4, 1.9, 5.6, { ...W, arch: 1, key: 1 }], [14.2, 1.5, 2.0, W], [17.4, 1.5, 1.6, W]]], [20.2, 26, w, PL, 0, [[22.0, 1.4, 1.9, W]]]]); F.cornice(0, L, 4.6, 0.7, 0.5, l, { dent: 0 }); F.band(0, L, 13.1, 0.35, 0.16, l); for (let i = 0; i <= N; i++) F.pil(Math.min(L - 0.45, Math.max(0.45, i * q)), 5.4, 20.2, 0.8, 0.22, l); F.cornice(0, L, 20.2, 1.3, 1.0, l, { dent: 0.26, step: 0.6 }); F.cornice(0, L, 25.2, 0.8, 0.6, l, { dent: 0 }); F.balus(0, L, 26, 0.9, 0, l, PL, q);
  }
}

// ───────── Старый Гостиный двор: два яруса арок, между ними коринфские полуколонны во всю высоту ─────────
function gost(k) {
  const y = "#ead7a6", w = "#f4eede", b0 = "#c3bbaa", A = { col: w, sur: 0.2, sp: 0.07, arch: 1, key: 1, sill: 0 };
  for (const F of k.faces) {
    const L = F.L; if (L < 2.6) { F.tiers([], [[0, 1.1, b0, LM, 2], [1.1, 11.3, y]]); F.band(0, L, 5.75, 0.34, 0.16, w); F.box(0, L, 11.3, 12.15, 0, 0.42, w, PL, "t"); F.cornice(0, L, 12.15, 0.95, 0.85, w, { b: 0.42, dent: 0 }); F.box(0, L, 13.1, 14.4, -0.4, 0.12, y, PL, "b"); continue; }
    const N = Math.max(1, Math.round(L / 4.7)), q = L / N, S = F.axes(0, L, N), wd = Math.min(2.7, q - 1.5), door = S.filter((_, i) => N > 2 && i % 5 === 2), shop = S.filter((s) => !door.includes(s));
    F.tiers(S, [[0, 1.1, b0, LM, 2, [[0, wd, 1.1, { ...A, arch: 0, key: 0, sur: 0, kind: K.stone, rev: 0.6, mt: LM, rc: b0 }, door]]], [1.1, 11.3, y, PL, 0, [[1.1, wd, 4.0, { ...A, kind: K.shop, fr: 2, rev: 0.6 }, shop], [1.1, wd, 4.0, { ...A, kind: K.shop, fr: 2, rev: 0.6 }, door], [6.75, wd - 0.3, 3.7, { ...A, rev: 0.45, fr: 1 }]]]]);
    for (const s of door) { F.door(s, 0.06, wd - 0.3, 2.9, -0.5, "#5d4226"); F.box(s - wd / 2, s + wd / 2, 2.96, 3.14, -0.55, -0.4, "#4b3823", PL, "b"); }
    F.band(0, L, 5.75, 0.34, 0.16, w); for (const s of S) F.box(s - wd / 2 + 0.15, s + wd / 2 - 0.15, 6.2, 6.6, 0, 0.06, w);
    for (let i = 0; i <= N; i++) { const s = Math.min(L - 0.62, Math.max(0.62, i * q)); F.box(s - 0.66, s + 0.66, 0, 1.25, 0, 0.72, b0, LM, "b"); F.column(s, 1.25, 11.3, 0.44, { ord: "cor", col: w, half: true }); }
    F.box(0, L, 11.3, 12.15, 0, 0.5, w, PL, "t"); F.band(0, L, 11.62, 0.1, 0.55, w); F.cornice(0, L, 12.15, 0.95, 0.85, w, { b: 0.5, dent: 0.24, step: 0.55 });
    F.box(0, L, 13.1, 14.15, -0.4, 0.14, y, PL, "tb"); for (let i = 0; i <= N; i++) { const s = Math.min(L - 0.5, Math.max(0.5, i * q)); F.box(s - 0.5, s + 0.5, 13.1, 14.15, 0.1, 0.24, w, PL, "tb"); } F.cap(0, L, 14.15, 0.25, 0.34, w);
  }
}

// ───────── стеклянный купол: гранитный борт, рёбра и пояса; само стекло ставит iconic.js ─────────
export const cupSize = (k) => { let x = 0, z = 0, r = 0; const n = k.faces.length; for (const F of k.faces) { x += F.mx / n; z += F.mz / n; } for (const F of k.faces) r += Math.hypot(F.mx - x, F.mz - z) / n; return { x, z, r }; };
function cup(k) {
  const { x, z, r } = cupSize(k), F = k.faces[0], [s, o] = local(F, x, z), H = k.H, big = r > 6, y0 = 0.62, h = H - y0, met = big ? "#b8974f" : "#d5d8d8", A = F.skin(M.shutter), n = big ? 24 : 12, T = 8, w = big ? 0.07 : 0.045;
  F.lathe(s, o, [[r + 0.62, 0], [r + 0.62, 0.40], [r + 0.5, 0.46], [r + 0.16, 0.46], [r + 0.16, y0], [r - 0.1, y0 + 0.02]], "#8d867b", GR, false, 40);
  const at = (a, t, q) => { const c = Math.cos(t), v = Math.sin(t); return [s + Math.sin(a) * (r * c + q * c), y0 + h * v + q * v, o + Math.cos(a) * (r * c + q * c)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < T; j++) { const a = (i / n) * 2 * PI, t0 = (j / T) * PI * 0.485, t1 = ((j + 1) / T) * PI * 0.485, d0 = (w / r) / Math.max(0.12, Math.cos(t0)), d1 = (w / r) / Math.max(0.12, Math.cos(t1)), N = [Math.sin(a) * Math.cos(t0), Math.sin(t0), Math.cos(a) * Math.cos(t0)], e = [Math.cos(a), 0, -Math.sin(a)], q = 0.07; F.quad([at(a - d0, t0, q), at(a + d0, t0, q), at(a + d1, t1, q), at(a - d1, t1, q)], N, met, A); for (const g of [-1, 1]) F.quad([at(a + g * d0, t0, 0), at(a + g * d0, t0, q), at(a + g * d1, t1, q), at(a + g * d1, t1, 0)], e.map((v) => v * g), met, A); }
  for (const t of big ? [1, 2, 3, 4].map((j) => (j * PI) / 12) : [0.57, 1.07]) { const c = r * Math.cos(t), y = y0 + h * Math.sin(t); F.lathe(s, o, [[c + 0.09, y - w], [c + 0.09, y + w], [c - 0.05, y + w + 0.05]], met, M.shutter, false, 40); }
  F.lathe(s, o, big ? [[1.15, H - 0.14], [1.15, H + 0.1], [0.95, H + 0.16], [0.86, H + 0.62], [1.0, H + 0.7], [1.0, H + 0.82], [0.02, H + 0.84]] : [[0.32, H - 0.05], [0.32, H + 0.06], [0.1, H + 0.12], [0.14, H + 0.3], [0.02, H + 0.42]], met, M.shutter, false, 24);
}

export const MAKE2 = { mht, ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => ["cup" + i, cup])), msF: mosk("F"), msL: mosk("L"), msR: mosk("R"), msT: mosk("T"), msU: mosk("T"), msM: mosk("M"), msB: mosk("B"), msP: mosk("P"), poly, mhat, scena, gost, pashC, pashA, pashD, pashN, pashS: pashN, pashG, pashH: pashG, morozov, carlton };
