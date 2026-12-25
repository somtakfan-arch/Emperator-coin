// Известные дома центра: каждый собран по фотографиям из настоящих деталей (facadekit.js), а не узором на плоской стене.
// Карта даёт только контур, а цвет, высоту и сам фасад задаём здесь: в карте мэрия была сиреневой, а «Националь» кирпичным.
import { facadeKit, M, K } from "./facadekit.js";

const PI = Math.PI, GR = M.granite, LM = M.lime, CR = M.ceramic, BR = M.brick;
// что за дом: центр контура на карте, высота стен, цвет (для дворов и дальнего вида), крыша. st — чем рисовать дворовые стены,
// drop — убрать части дома с карты: они уже учтены в фасаде
export const ICONS = {
  mos: { at: [-556.3, -1018.2], h: 29, wall: "#b5503f", roof: "#4d5257" },
  metropol: { at: [255.2, -708.1], h: 26, wall: "#d5c6aa", roof: "#565a5e", lv: 6 },
  duma: { at: [-116.8, -657.4], h: 40, wall: "#c8c5bc", roof: "#6d6e70", lv: 10, st: 7, drop: 1 },
  lub1: { at: [670.9, -984.2], h: 33.6, wall: "#cfa866", roof: "#5a5d61", lv: 8 },
  lub2: { at: [706.8, -958.6], h: 33.6, wall: "#cfa866", roof: "#5a5d61", lv: 8 },
  detmir: { at: [461.4, -908.4], h: 30, wall: "#dccba6", roof: "#63666a", lv: 7 },
  tsum: { at: [148.8, -977.2], h: 25.6, wall: "#d6cfbf", roof: "#5d6266", lv: 6 },
};
const HEX = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), KEYS = Object.entries(ICONS);

// правим дом сразу после чтения карты: и стены, и столкновения, и тень считаются уже по-новому
export function iconFix(t) {
  for (const [k, o] of KEYS) {
    if (Math.abs(o.at[0] - t.cx) > 180 || Math.abs(o.at[1] - t.cz) > 180) continue;
    for (const b of t.b) {
      if ((b.mh || 0) > 0.5 || b.flags & 2 || Math.abs(b.cx - o.at[0]) > 0.6 || Math.abs(b.cz - o.at[1]) > 0.6) continue;
      b.icon = k; b.h = o.h; b.st = o.st ?? 5; b.wall = HEX(o.wall); b.roof = HEX(o.roof); b.rs = 0; b.rh = 0; b.mat = o.mt || 1; b.kind = 0; b.flags &= ~1; if (o.lv) { b.lv = o.lv; b.fh = o.h / o.lv; }
      if (o.drop) for (const q of t.b) if (q !== b && q.flags & 2 && inside(b.rings[0], q.cx, q.cz)) q.flags |= 1;
    }
  }
}
const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 2; i < R.length; j = i, i += 2) if (R[i + 1] > z !== R[j + 1] > z && x < ((R[j] - R[i]) * (z - R[i + 1])) / (R[j + 1] - R[i + 1]) + R[i]) c = !c; return c; };

const dot = (F, x, z) => F.nx * x + F.nz * z;

// ───────── мэрия, Тверская, 13: красные стены, белые колонны, золотой герб на фронтоне ─────────
function mos(k) {
  const cream = "#e0d4b8", red = "#b5503f", base = "#cfc6b0";
  for (const F of k.faces) {
    const st = dot(F, 0.85, -0.53) > 0.9 && F.mx > -540, mid = st && F.L > 20, side = F.L > 60 || F.L < 6 || st, L = F.L; if (!side) continue;
    // общие тяги по всему периметру: цоколь, пояс над третьим этажом, антаблемент
    F.band(0, L, 2.5, 0.34, 0.16, cream); F.band(0, L, 13.4, 0.3, 0.14, cream); F.cornice(0, L, 14.6, 1.0, 0.55, cream, { dent: 0.2 }); F.mould([[0, 15.6], [0.3, 15.6], [0.3, 16.5], [0, 16.5]], 0, L, cream);
    F.mould([[0, 25.6], [0.12, 25.6], [0.12, 25.95], [0.18, 26.0], [0.18, 27.0], [0, 27.0]], 0, L, cream); F.cornice(0, L, 27.0, 1.7, 1.15, cream, { dent: 0.42, step: 0.95, deep: 0.62 });
    if (L < 6) { F.wall(0, L, 0, 2.6, [], base, M.lime, 1); F.wall(0, L, 2.6, 27, [], red); continue; }
    const W = { col: cream, sur: 0.2, sp: 0.07 };
    if (!mid) {
      const S = F.axes(L < 20 ? 0.5 : 0.8, L - (L < 20 ? 0.5 : 0.8), Math.round(L / 3.65)), H = [...F.row(S, 1.0, 1.0, 0.75, { ...W, sur: 0, sill: 0, fr: 1 }), ...F.row(S, 3.5, 1.35, 2.15, { ...W, sand: 1 }), ...F.row(S, 7.0, 1.35, 3.1, { ...W, arch: 1, key: 1 }), ...F.row(S, 11.2, 1.35, 1.5, W)];
      F.wall(0, L, 0, 2.6, H.slice(0, S.length), base, M.lime, 1); F.wall(0, L, 2.6, 15.6, H.slice(S.length), red);
      F.wall(0, L, 15.6, 27, [...F.row(S, 17.3, 1.35, 3.0, { ...W, sand: 1 }), ...F.row(S, 22.6, 1.35, 1.9, W)], red);
    } else {
      // середина: внизу светлый выступ с парами пилястр и аркой, выше восемь колонн, над ними фронтон
      const c = L / 2, S = F.axes(1.2, L - 1.2, 7), side2 = S.filter((_, i) => i !== 3), o = 0.9;
      const lowH = [...F.row(side2, 3.6, 1.2, 2.2, { ...W, b: o, col: cream }), ...F.row(side2, 7.4, 1.2, 2.6, { ...W, b: o, sand: 1 }), ...F.row(side2, 11.1, 1.2, 1.3, { ...W, b: o })]; F.wall(0, L, 2.6, 14.6, [...lowH, [c - 2.3, c + 2.3, 7.0, 12.4, 1], [c - 1.5, c + 1.5, 0, 6.2, 0]], cream, M.lime, 0, o); F.box(0, L, 0, 14.6, 0, o, cream, M.lime, "f"); F.wall(0, L, 0, 2.6, [[c - 1.5, c + 1.5, 0, 6.2, 0]], base, M.lime, 1, o + 0.12);
      F.jamb(c - 1.5, c + 1.5, 0, 6.2, o, 0.6, cream, M.lime); F.door(c, 0.5, 3.0, 5.7, o - 0.6, "#8a6230"); F.jamb(c - 2.3, c + 2.3, 7.0, 12.4, o, 0.5, cream, M.lime, 1); F.box(c - 1.9, c - 1.5, 0, 6.6, o, o + 0.3, cream, M.lime); F.box(c + 1.5, c + 1.9, 0, 6.6, o, o + 0.3, cream, M.lime); F.cap(c - 2.2, c + 2.2, 6.6, 0.4, o + 0.55, cream); F.box(c - 2.4, c + 2.4, 0, 0.5, o, o + 1.4, "#8d8a84", M.granite);
      F.ring(c, 10.1, 2.3, 2.75, o, o + 0.16, cream); F.pane(c - 2.3, c + 2.3, 7.0, 12.4, o - 0.5, K.arch, 2); for (let i = 0; i < 11; i++) { const a = PI * ((i + 0.5) / 11); F.gold(c + Math.cos(a) * 2.05 - 0.16, c + Math.cos(a) * 2.05 + 0.16, 10.1 + Math.sin(a) * 2.05 - 0.16, 10.1 + Math.sin(a) * 2.05 + 0.16, o - 0.4, o - 0.38); }
      for (const [i, q] of [0.75, 2.2, 7.5, 8.95].entries()) for (const s of [q, L - q]) F.pil(s, 2.6, 13.6, 0.8, 0.22, cream, { b: o, cap: "#e8dec6" });
      F.cornice(0, L, 14.6, 1.0, 0.55, cream, { dent: 0.2, b: o, c0: null, c1: null }); F.balus(0, L, 15.6, 1.0, o + 0.25, cream, M.lime, L / 7);
      F.wall(0, L, 15.6, 27, [...F.row(S, 16.7, 1.4, 3.7, { ...W, arch: 1, key: 1 }), ...F.row(S, 22.9, 1.35, 1.9, W)], red); for (const s of S) F.medal(s, 21.6, 0.55, 0, cream, "#c8b48a");
      for (let i = 0; i < 8; i++) F.column(1.2 + (i * (L - 2.4)) / 7, 15.7, 25.7, 0.56, { ord: "cor", col: cream, cap: "#e6dcc4", out: 0.95 });
      F.box(0, L, 25.6, 27, 0, 1.55, cream); F.cornice(0, L, 27.0, 1.7, 1.0, cream, { dent: 0.42, step: 0.95, deep: 0.62, b: 1.55, c0: null, c1: null }); F.gable(-0.6, L + 0.6, 28.7, 5.0, 0.6, 2.5, 0.75, cream, red, M.plaster, 9); crest(F, c, 29.1, 3.3, 1.0);
    }
  }
}
// золотой герб с венком: щит, всадник намечен рельефом, по бокам ветви
function crest(F, s, y, h, o) {
  const A = [29, K.gold, 1, 0], w = h * 0.36, put = (P) => F.quad(P, [0, 0, 1], "#e0a83c", A), rim = (P) => { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; F.quad([[a[0], a[1], o - 0.2], [b[0], b[1], o - 0.2], [b[0], b[1], a[2]], [a[0], a[1], a[2]]], [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0], "#c98f2c", A); } };
  const S = [[s - w, y + h * 0.35, o], [s - w * 0.75, y + h * 0.12, o], [s, y, o], [s + w * 0.75, y + h * 0.12, o], [s + w, y + h * 0.35, o], [s + w, y + h, o], [s - w, y + h, o]]; for (let i = 1; i + 1 < S.length; i++) put([S[0], S[i], S[i + 1]]); rim(S);
  const blob = (x, yy, rx, ry, oo, N = 8) => { for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, b = ((i + 1) / N) * PI * 2, f = (t) => [x + Math.cos(t) * rx, yy + Math.sin(t) * ry, oo - 0.12]; F.quad([[x, yy, oo], f(a), f(b)], [[0, 0, 1], [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.6], [Math.cos(b) * 0.6, Math.sin(b) * 0.6, 0.6]], "#e8b44a", A); } };
  const u = h / 3.3; blob(s, y + 1.75 * u, 0.62 * u, 0.36 * u, o + 0.2); blob(s + 0.55 * u, y + 2.25 * u, 0.2 * u, 0.42 * u, o + 0.2); blob(s + 0.78 * u, y + 2.62 * u, 0.26 * u, 0.13 * u, o + 0.2); blob(s - 0.05 * u, y + 2.4 * u, 0.2 * u, 0.46 * u, o + 0.24); blob(s - 0.02 * u, y + 2.95 * u, 0.13 * u, 0.15 * u, o + 0.24); for (const [x, q] of [[-0.5, 1.15], [-0.28, 1.1], [0.36, 1.12], [0.62, 1.3]]) blob(s + x * u, y + q * u, 0.09 * u, 0.4 * u, o + 0.16); blob(s + 0.05 * u, y + 0.62 * u, 0.62 * u, 0.14 * u, o + 0.16);
  for (const d of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, x = s + d * (w + 0.12 * u + 0.62 * u * Math.sin(t * 2.6 + 0.35)), yy = y + 0.1 * u + t * h * 0.86; blob(x, yy, 0.26 * u, 0.15 * u, o + 0.05, 6); blob(x + d * 0.14 * u, yy + 0.14 * u, 0.2 * u, 0.11 * u, o + 0.02, 5); }
}

// лепное пятно: выпуклая капля
function blob(F, s, y, rx, ry, o, col, mt = LM, N = 8, d = 0.12) { const A = mt === "gold" ? [29, K.gold, 1, 0] : F.skin(mt); for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, b = ((i + 1) / N) * PI * 2, f = (t) => [s + Math.cos(t) * rx, y + Math.sin(t) * ry, o - d]; F.quad([[s, y, o], f(a), f(b)], [[0, 0, 1], [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.5], [Math.cos(b) * 0.7, Math.sin(b) * 0.7, 0.5]], col, A); } }
// герб с колосьями, земным шаром и звездой, каменный
function seal(F, s, y, h, o, col, mt = LM) {
  const r = h * 0.44, c = y + h * 0.46; F.medal(s, c, r * 0.72, o, col, col, mt); blob(F, s, c, r * 0.40, r * 0.40, o + 0.32, col, mt, 14, 0.26); for (const q of [-0.2, 0.08]) blob(F, s + q * r, c + q * r * 0.6, r * 0.24, r * 0.05, o + 0.36, col, mt, 8, 0.06);
  for (const d of [-1, 1]) { for (let i = 0; i < 11; i++) { const t = i / 10, a = -PI / 2 + d * (0.22 + t * 2.35), x = s + Math.cos(a) * r, yy = c + Math.sin(a) * r * 1.05; blob(F, x, yy, r * 0.17, r * 0.12, o + 0.16, col, mt, 6, 0.14); blob(F, x + Math.cos(a) * r * 0.13, yy + Math.sin(a) * r * 0.13, r * 0.10, r * 0.07, o + 0.10, col, mt, 5, 0.08); } for (let i = 0; i < 4; i++) blob(F, s + d * r * (0.62 + 0.16 * i), c - r * (0.72 - 0.42 * i), r * 0.13, r * 0.2, o + 0.26, col, mt, 6, 0.1); }
  const A = F.skin(mt), R = r * 0.3, Y = c + r * 1.12; for (let i = 0; i < 10; i++) { const a = PI / 2 + (i * PI) / 5, b = PI / 2 + ((i + 1) * PI) / 5, f = (t, k) => [s + Math.cos(t) * R * k, Y + Math.sin(t) * R * k, o + 0.04]; F.quad([[s, Y, o + 0.2], f(a, i % 2 ? 0.42 : 1), f(b, i % 2 ? 1 : 0.42)], [Math.cos((a + b) / 2) * 0.4, Math.sin((a + b) / 2) * 0.4, 0.8], col, A); }
}
// тумба с шаром или пиком на краю крыши
function finial(F, s, y, w, h, o, col, mt = LM, ball = 0) { F.box(s - w / 2, s + w / 2, y, y + h * 0.4, o - w, o, col, mt, "b"); if (ball) F.lathe(s, o - w / 2, [[w * 0.2, y + h * 0.4], [w * 0.16, y + h * 0.5], [w * 0.5, y + h * 0.7], [w * 0.34, y + h * 0.92], [0.01, y + h]], col, mt, false, 8); else F.lathe(s, o - w / 2, [[w * 0.62, y + h * 0.4], [w * 0.5, y + h * 0.46], [w * 0.2, y + h * 0.78], [w * 0.26, y + h * 0.82], [0.01, y + h]], col, mt, false, 6); }

// ───────── «Метрополь»: гранитные арки внизу, длинные балконы, фриз с фигурами, майолика и стеклянные фонари башен ─────────
function metropol(k) {
  const gr = "#7a4a42", st = "#d9cbae", up = "#c3a37a", tr = "#e6dcc4", iron = "#23282a", A = k.near(246.6, -768.8), D = k.near(223, -694.9);
  for (const F of k.faces) {
    const L = F.L;
    if (L < 8) { F.tiers([], [[0, 5.6, gr, GR, 2], [5.6, 17.2, st, LM, 0], [17.2, 26, up, CR, 0]]); F.cornice(0, L, 5.6, 0.7, 0.45, tr, { mt: LM, dent: 0 }); F.cornice(0, L, 18.6, 0.5, 0.42, tr, { mt: LM, dent: 0 }); F.cornice(0, L, 24.9, 1.1, 0.95, tr, { mt: LM }); continue; }
    const N = Math.max(2, Math.round((L - 1.6) / 5.3)), q = (L - 1.6) / N, S = F.axes(0.8, L - 0.8, N), W = { col: tr, mt: LM, fr: 2, rev: 0.3 }, P = S.flatMap((s) => [s - 0.72, s + 0.72]);
    F.tiers(S, [
      [0, 5.6, gr, GR, 2, [[0.55, q - 1.7, 4.4, { arch: 0.4, kind: K.shop, fr: 1, rev: 0.55, sur: 0.2, col: "#8b5a50", rc: gr, mt: GR, sill: 0, key: 1 }]]],
      [5.6, 17.2, st, LM, 0, [[6.75, 2.5, 3.2, { ...W, arch: 1, key: 1, sur: 0.24 }], [10.75, 2.7, 2.5, { ...W, sur: 0.18 }], [14.1, 2.7, 2.2, { ...W, sur: 0.14, sand: 1, gap: 0.05 }]]],
      [17.2, 26, up, CR, 0, [[19.35, 1.05, 2.3, { ...W, sur: 0.12, sill: 0 }, P], [22.75, 1.05, 1.75, { ...W, sur: 0.12, arch: 0.6 }, P]]]]);
    F.band(0, L, 0, 0.5, 0.14, "#553531", GR); F.cornice(0, L, 5.6, 0.7, 0.45, tr, { mt: LM, dent: 0 }); F.band(0, L, 13.75, 0.2, 0.1, tr, LM);
    for (let i = 0; i < N; i += 3) { const j = Math.min(N - 1, i + 1); F.balcony(S[i] - q * 0.44, S[j] + q * 0.44, 10.55, 1.15, tr, { mt: LM, iron, ex: 1 }); if (i + 2 < N) F.balcony(S[i + 2] - 1.7, S[i + 2] + 1.7, 13.95, 0.95, tr, { mt: LM, iron, ex: 1 }); }
    // фриз «Времена года», над ним майолика между окнами
    F.box(0, L, 17.0, 18.6, 0, 0.12, "#cdbd9d", LM, "lr"); F.relief(0, L, 17.05, 18.55, 0.13, "#d8c9aa", 0); F.band(0, L, 16.8, 0.24, 0.2, tr, LM); F.cornice(0, L, 18.6, 0.5, 0.42, tr, { mt: LM, dent: 0 });
    for (const s of S) { F.relief(s - 1.4, s + 1.4, 21.86, 22.58, 0.05, "#ffffff", 1); F.box(s - 0.14, s + 0.14, 19.2, 24.9, 0, 0.12, tr, LM, "tb"); } for (let i = 0; i <= N; i++) { const s = 0.8 + i * q; F.box(Math.max(0.02, s - 0.5), Math.min(L - 0.02, s + 0.5), 19.1, 24.9, 0, 0.26, up, CR, "tb", 1); F.relief(Math.max(0.1, s - 0.34), Math.min(L - 0.1, s + 0.34), 23.0, 24.5, 0.27, "#ffffff", 1); }
    F.cornice(0, L, 24.9, 1.1, 0.95, tr, { mt: LM, dent: 0.3, step: 0.9 }); F.balus(0, L, 26, 0.9, 0.1, tr, LM, q); for (let i = 0; i <= N; i += 2) { const s = Math.min(L - 0.5, Math.max(0.5, 0.8 + i * q)); if ((F !== A && F !== D) || Math.abs(s - L / 2) > (F === A ? 12.4 : 10)) finial(F, s, 26, 0.8, 3.6, 0.2, tr); }
    // полукруглый щипец с большой майоликой
    if (F === A || F === D) { const c = L / 2, r = F === A ? 8.6 : 6.4, y = 27.1, kk = 0.62; F.box(c - r - 0.9, c + r + 0.9, 26, y, -0.9, 0.25, tr, LM, "b"); F.ring(c, y, r, r + 0.9, -0.9, 0.42, tr, LM, kk, 22); for (let i = 0; i < 22; i++) { const a = PI * (1 - i / 22), b = PI * (1 - (i + 1) / 22), f = (t) => [c + Math.cos(t) * (r + 0.9), y + Math.sin(t) * (r + 0.9) * kk, -0.9]; F.quad([f(a), f(b), [c + Math.cos(b) * r, y, -0.9], [c + Math.cos(a) * r, y, -0.9]], [0, 0, -1], up, F.skin(CR)); } for (const d of [-1, 1]) lantern(F, c + d * (r + 2.3), 26, -0.9, 1.15, 7.4, tr); }
  }
  const cz = k.near(204, -741), F = cz; lantern(F, F.L < 1 ? 0 : (Math.hypot(F.at(0, 0, 0)[0] - 199.8, F.at(0, 0, 0)[2] + 754) < 2 ? 3.4 : F.L - 3.4), 26, -3.4, 2.7, 12.5, tr);
}
// восьмигранный стеклянный фонарь под шатром с шпилем
function lantern(F, s, y, o, r, h, col, roof = "#3f5a53") {
  const seg = 8, g = [29, K.glass, 5, 1]; F.lathe(s, o, [[r * 1.12, y - 0.6], [r * 1.12, y + h * 0.14], [r * 1.2, y + h * 0.16], [r, y + h * 0.18]], col, LM, false, seg); F.lathe(s, o, [[r * 0.94, y + h * 0.18], [r * 0.94, y + h * 0.44]], "#ffffff", 0, false, seg, g); for (let i = 0; i < seg; i++) { const a = ((i + 0) / seg) * PI * 2 - PI, x = s + Math.sin(a) * r * 0.98, z = o + Math.cos(a) * r * 0.98, w = r * 0.09; F.box(x - w, x + w, y + h * 0.17, y + h * 0.45, z - w, z + w, col, LM, "tb"); }
  F.lathe(s, o, [[r * 1.0, y + h * 0.44], [r * 1.22, y + h * 0.46], [r * 1.22, y + h * 0.49]], col, LM, false, seg); F.lathe(s, o, [[r * 1.16, y + h * 0.49], [r * 0.80, y + h * 0.60], [r * 0.34, y + h * 0.76], [r * 0.2, y + h * 0.80], [r * 0.24, y + h * 0.82], [0.02, y + h]], roof, M.shutter, false, seg);
}

// ───────── Госдума: тёмный гранит внизу, во всю высоту ряды пилонов, над серединой каменный герб ─────────
function duma(k) {
  const g = "#3d3c3f", st = "#cbc8bf", dk = "#96948d", lt = "#d8d5cc";
  for (const F of k.faces) {
    const L = F.L, H = 40; if (L < 4.6) { F.tiers([], [[0, 8.4, g, GR, 2], [8.4, H, st, LM, 3]]); F.band(0, L, 39.2, 0.8, 0.35, lt, LM); continue; }
    const N = Math.max(1, Math.round(L / 3.29)), q = L / N, S = F.axes(0, L, N), front = dot(F, 0.73, 0.68) > 0.98 && F.mx < 40, main = front && L > 80, W = { rev: 0.42, sur: 0, fr: 1, sill: 0, rc: dk, mt: LM }, c = 34.5, gate = main ? S.filter((s) => Math.abs(s - c) < 9.4) : [], out = S.filter((s) => !gate.includes(s));
    const low = [[1.1, 1.75, 3.7, { rev: 0.3, sur: 0, fr: 1, sill: 0, rc: g, mt: GR }, out], [5.9, 1.75, 1.7, { rev: 0.3, sur: 0, fr: 1, sill: 0, rc: g, mt: GR }, out], [0.3, 2.1, 6.2, { rev: 0.9, sur: 0.12, col: "#59575a", fr: 1, kind: K.shop, sill: 0, rc: g, mt: GR }, gate]];
    F.tiers(S, [[0, 8.4, g, GR, 3, low], [8.4, 36.4, dk, LM, 0, Array.from({ length: 8 }, (_, i) => [9.5 + i * 3.42, 1.75, 2.35, W])], [36.4, H, st, LM, 3, [[37.2, 1.3, 1.3, { ...W, rev: 0.25, sur: 0.1, col: lt }]]]]);
    F.band(0, L, 8.2, 0.6, 0.62, "#4a494c", GR); F.band(0, L, 36.2, 0.5, 0.66, lt, LM); F.cornice(0, L, 39.2, 0.8, 0.5, lt, { mt: LM, dent: 0 });
    for (let i = 0; i <= N; i++) { const s = i * q, a = Math.max(0, s - 0.55), b = Math.min(L, s + 0.55); F.box(a, b, 8.8, 36.2, 0, 0.55, st, LM, "tb", 3); }
    if (main) { // середина выше боковых, сзади она такая же
      const a = c - 18.1, b = c + 18.1, T = S.filter((s) => s > a && s < b); F.wall(a, b, H, 45.6, T.map((s) => F.win(s, 41.0, 1.5, 2.0, { ...W, rev: 0.3, sur: 0.12, col: lt })), st, LM, 3); for (const [p, d] of [[a, -1], [b, 1]]) F.quad([[p, H, 0], [p, 45.6, 0], [p, 45.6, -13], [p, H, -13]], [d, 0, 0], st, F.skin(LM, 3)); F.quad([[a, H, -13], [b, H, -13], [b, 45.6, -13], [a, 45.6, -13]], [0, 0, -1], st, F.skin(LM, 3)); F.quad([[a, 45.6, 0], [b, 45.6, 0], [b, 45.6, -13], [a, 45.6, -13]], [0, 1, 0], "#77777a", F.skin(M.bitumen)); F.cornice(a, b, 44.7, 0.9, 0.6, lt, { mt: LM, dent: 0, c0: null, c1: null });
      F.box(c - 7.5, c + 7.5, 45.6, 47.0, -2.2, 0.4, lt, LM, "b", 3); F.box(c - 5, c + 5, 47.0, 48.0, -2.0, 0.2, st, LM, "b", 3); seal(F, c, 47.2, 6.4, 0.1, "#bdb9ae"); F.box(c - 3.1, c + 3.1, 47.8, 53.0, -0.7, 0.0, "#b3afa5", LM); F.box(c - 0.06, c + 0.06, 48, 61, -5.1, -4.98, "#d9dbdd", M.shutter);
      // портал: гранитные столбы и плита над дверями
      F.box(c - 10.2, c + 10.2, 6.9, 8.2, 0, 1.5, "#474649", GR, "", 3); for (let i = 0; i <= gate.length; i++) { const s = (gate[0] ?? c) - q / 2 + i * q; F.box(s - 0.42, s + 0.42, 0, 6.9, 0, 1.15, "#4e4c50", GR, "tb"); } F.box(c - 11, c + 11, 0, 0.18, 0, 3.4, "#77757a", GR, "b"); F.box(c - 10.6, c + 10.6, 0.18, 0.36, 0, 2.7, "#77757a", GR, "b");
    }
  }
}

// ───────── Лубянка, 2: серый гранит внизу, охристые этажи, часы посередине ─────────
function lubyanka(k) {
  const g = "#57544f", oc = "#cfa866", tr = "#dfd0ae", gm = "#6a6660", H = 33.6;
  for (const F of k.faces) {
    const L = F.L; if (F.L < 4.6 || (dot(F, 0.61, 0.8) > 0.97 && F.mx < 720 && F.mz < -918 && L < 40) || (dot(F, -0.63, -0.77) > 0.97 && F.mx < 700)) { F.tiers([], [[0, 8.6, g, GR, 2], [8.6, H, oc, M.plaster]]); F.band(0, L, 8.4, 0.5, 0.3, tr, LM); F.cornice(0, L, 32.0, 1.6, 1.0, tr, { mt: LM, dent: 0 }); continue; }
    const N = Math.max(1, Math.round(L / 3.75)), q = L / N, S = F.axes(0, L, N), mid = L < 8 && F.mz > -921 && F.mx < 632, W = { col: tr, mt: LM, sur: 0.2, sp: 0.07, fr: 2 }, odd = S.filter((_, i) => i % 2), even = S.filter((_, i) => !(i % 2));
    F.tiers(S, [
      [0, 8.6, g, GR, 2, [[1.5, 1.45, 2.4, { rev: 0.4, sur: 0.16, col: gm, mt: GR, fr: 1 }, mid ? [] : S], [5.4, 1.45, 2.1, { rev: 0.36, sur: 0.12, col: gm, mt: GR, fr: 1 }]]],
      [8.6, 28.0, oc, M.plaster, 0, [[10.0, 1.5, 2.5, { ...W, sand: 2, gap: 0.08 }, even], [10.0, 1.5, 2.5, { ...W, sand: 1, gap: 0.1 }, odd], [14.1, 1.5, 2.2, W], [17.7, 1.5, 2.2, W], [21.3, 1.5, 2.2, W], [24.8, 1.5, 2.0, W]]],
      [28.0, H, oc, M.plaster, 0, [[29.0, 1.35, 2.0, { ...W, arch: 1, sur: 0.14 }]]]]);
    F.band(0, L, 0, 1.0, 0.2, "#403e3b", GR); F.cornice(0, L, 8.3, 0.7, 0.45, tr, { mt: LM, dent: 0 }); F.band(0, L, 13.35, 0.26, 0.12, tr, LM); F.band(0, L, 27.4, 0.6, 0.3, tr, LM);
    for (let i = 0; i <= N; i++) { const s = Math.min(L - 0.36, Math.max(0.36, i * q)); F.pil(s, 28.0, 32.0, 0.62, 0.16, tr, { mt: LM }); if (L > 20 && (i % 6 === 0 || i === N)) F.pil(s, 13.6, 27.4, 0.7, 0.14, tr, { mt: LM, leaf: 0 }); }
    F.cornice(0, L, 32.0, 1.6, 1.15, tr, { mt: LM, dent: 0.34, step: 0.85 }); F.box(0, L, H, H + 0.9, -0.4, -0.05, oc, M.plaster, "b"); F.box(0, L, H + 0.9, H + 1.05, -0.5, 0.05, tr, LM);
    if (mid) { // часы под фронтоном, вход и герб
      const c = L / 2, w = 5.2; F.box(c - w, c + w, H, 40.4, -3, 0.1, oc, M.plaster, "b"); F.pil(c - w + 0.5, H, 39.4, 0.8, 0.2, tr, { mt: LM, b: 0.1 }); F.pil(c + w - 0.5, H, 39.4, 0.8, 0.2, tr, { mt: LM, b: 0.1 }); F.cornice(c - w, c + w, 39.4, 1.0, 0.6, tr, { mt: LM, b: 0.1, c0: null, c1: null }); F.gable(c - w - 0.5, c + w + 0.5, 40.4, 1.7, 0.1, 0.7, 0.4, tr, oc, LM, 3); F.medal(c, 37.0, 1.95, 0.1, tr, tr, LM); for (const d of [-1, 1]) for (let i = 0; i < 5; i++) blob(F, c + d * (2.4 + 0.16 * i), 35.0 + i * 0.55, 0.3, 0.42, 0.3, tr);
      F.jamb(c - 1.5, c + 1.5, 0, 4.6, 0.55, 0.9, gm, GR); F.box(c - 2.4, c - 1.5, 0, 5.0, 0, 0.7, gm, GR, "b"); F.box(c + 1.5, c + 2.4, 0, 5.0, 0, 0.7, gm, GR, "b"); F.cap(c - 2.8, c + 2.8, 5.0, 0.4, 1.0, gm, GR); F.door(c, 0.3, 2.9, 4.2, 0.06, "#4a3320"); seal(F, c, 24.2, 3.2, 0.12, tr); F.box(c - 3, c + 3, 0, 0.3, 0, 1.6, "#6d6963", GR, "b");
    }
  }
}

// ───────── «Детский мир»: огромные арки с стеклом во всю высоту четырёх этажей, выше светлая плитка ─────────
function detmir(k) {
  const gr = "#8a7c72", st = "#d6c8ab", tl = "#ddc99c", tr = "#e9dfc8";
  for (const F of k.faces) {
    const L = F.L; if (L < 8) { F.tiers([], [[0, 3.2, gr, GR, 2], [3.2, 18.4, st, LM, 3], [18.4, 30, tl, CR, 3]]); F.cornice(0, L, 17.6, 1.0, 0.7, tr, { mt: LM, dent: 0 }); F.cornice(0, L, 28.3, 1.7, 1.2, tr, { mt: LM, dent: 0 }); continue; }
    const N = Math.round(L / 10.6), q = L / N, S = F.axes(0, L, N), w = q - 2.5, W = { col: tr, mt: LM, sur: 0.16, fr: 0 }, T = S.flatMap((s) => [s - q * 0.285, s, s + q * 0.285]);
    const big = (y0) => S.map((s) => [s - w / 2, s + w / 2, 0.9, 16.7, 1]); for (const s of S) F.win(s, 0.9, w, 15.8, { arch: 1, kind: K.glass, fr: 1, rev: 1.1, sur: 0, sill: 0, rc: tr, mt: LM });
    F.wall(0, L, 0, 3.2, big(), gr, GR, 2); F.wall(0, L, 3.2, 18.4, big(), st, LM, 3); F.band(0, L, 0, 0.9, 0.16, "#5f554e", GR); F.band(0, L, 3.0, 0.4, 0.16, tr, LM);
    for (const s of S) { F.ring(s, 16.7 - w / 2, w / 2, w / 2 + 0.75, 0, 0.24, tr, LM, 1, 18); F.box(s - 0.5, s + 0.5, 16.5, 17.7, 0, 0.55, tr, LM); blob(F, s, 17.1, 0.42, 0.42, 0.75, tr, LM, 8, 0.2); for (const d of [-1, 1]) F.box(s + d * (w / 2 + 0.375) - 0.375, s + d * (w / 2 + 0.375) + 0.375, 3.4, 16.7 - w / 2, 0, 0.24, tr, LM, "tb"); }
    // двери под каждой второй аркой, над ними козырёк
    S.forEach((s, i) => { if (i % 2) return; F.box(s - 2.1, s + 2.1, 3.5, 3.75, -1.1, 0.7, "#3a3d40", M.shutter); F.pane(s - 1.9, s + 1.9, 0.3, 3.5, -0.75, K.shop, 1); F.box(s - 2.1, s - 1.9, 0, 3.5, -1.1, -0.6, "#3a3d40", M.shutter); F.box(s + 1.9, s + 2.1, 0, 3.5, -1.1, -0.6, "#3a3d40", M.shutter); });
    for (let i = 1; i < N; i++) F.medal(i * q, 14.3, 0.75, 0, tr, "#cdbb95", LM);
    F.cornice(0, L, 17.6, 1.0, 0.75, tr, { mt: LM, dent: 0.34, step: 0.9 }); F.balus(0, L, 18.6, 0.75, 0.62, tr, LM, q / 2);
    F.tiers(T, [[18.4, 30, tl, CR, 3, [[19.9, 1.6, 2.4, { ...W, sand: 1, gap: 0.1 }], [23.4, 1.6, 2.2, W], [26.3, 1.3, 1.2, { ...W, sur: 0.1 }]]]]); for (let i = 0; i <= N; i++) F.pil(Math.min(L - 0.62, Math.max(0.62, i * q)), 18.8, 28.3, 1.1, 0.24, tr, { mt: LM });
    F.band(0, L, 25.9, 0.22, 0.1, tr, LM); F.cornice(0, L, 28.3, 1.7, 1.25, tr, { mt: LM, dent: 0.4, step: 1.0 }); F.balus(0, L, 30, 1.1, 0.0, tr, LM, q / 2);
  }
}

// ───────── ЦУМ: светлая готика, тонкие рёбра во всю высоту, между ними стекло, на углу башня с круглым окном ─────────
function tsum(k) {
  const st = "#ddd6c7", dk = "#b9b1a2", gr = "#5b5651", corner = k.near(125.3, -907.6);
  for (const F of k.faces) {
    const L = F.L; if (L < 5) { F.tiers([], [[0, 25.6, st, LM, 0]]); continue; }
    const N = Math.max(1, Math.round(L / 6.3)), q = L / N, S = F.axes(0, L, N), pier = 0.95, w = q - pier, G = { rev: 0.35, sur: 0, sill: 0, fr: 1, rc: dk, mt: LM }, T = S.flatMap((s) => [-1, 0, 1].map((d) => s + (d * w) / 3));
    F.tiers(S, [[0, 5.5, gr, GR, 0, [[0.6, w, 4.7, { ...G, kind: K.shop }]]], [5.5, 20.4, dk, LM, 0, [[6.3, w, 3.6, { ...G, kind: K.glass }], [10.9, w, 3.6, { ...G, kind: K.glass }], [15.5, w, 3.6, { ...G, kind: K.glass }]]], [20.4, 25.6, st, LM, 0, [[20.9, w / 3 - 0.36, 3.5, { ...G, kind: K.arch, arch: 1.5, rev: 0.3, sur: 0.09, col: st }, T]]]]);
    for (const [y0, y1] of [[5.4, 6.25], [10.0, 10.85], [14.6, 15.45], [19.2, 20.35]]) for (const s of S) F.relief(s - w / 2, s + w / 2, y0 + 0.08, y1 - 0.08, 0.05, st, 2);
    for (const s of S) for (const d of [-1, 1]) F.box(s + (d * w) / 6 - 0.14, s + (d * w) / 6 + 0.14, 5.5, 24.6, -0.1, 0.30, st, LM, "tb");
    for (let i = 0; i <= N; i++) { const s = i * q, a = Math.max(0, s - pier / 2), b = Math.min(L, s + pier / 2); F.box(a, b, 0, 6.0, 0, 0.66, gr, GR, "tb"); F.box(a, b, 6.0, 20.2, 0, 0.60, st, LM, "b"); F.box(a + 0.1, b - 0.1, 20.2, 25.8, 0, 0.46, st, LM, "tb"); finial(F, Math.min(L - 0.5, Math.max(0.5, s)), 25.6, 0.86, 4.6, 0.55, st); }
    F.cornice(0, L, 24.7, 0.9, 0.62, st, { mt: LM, dent: 0.2, step: 0.6 }); for (const s of S) { const m = 6; for (let i = 0; i < m; i++) { const a = s - w / 2 + (i * w) / m, c = w / m; F.box(a + c * 0.12, a + c * 0.30, 25.6, 26.9, -0.2, 0.2, st, LM, "tb"); F.box(a + c * 0.70, a + c * 0.88, 25.6, 26.9, -0.2, 0.2, st, LM, "tb"); } F.box(s - w / 2, s + w / 2, 26.9, 27.25, -0.25, 0.28, st, LM); F.gable(s - 1.5, s + 1.5, 27.25, 1.9, -0.2, 0.22, 0.2, st, dk, LM); }
  }
  // угловая башня
  const F = corner, c = F.L / 2, r = 4.4; for (const [y0, y1, rr] of [[25.6, 34, r]]) { const a = c - rr, b = c + rr, o = 0.35, d = -2 * rr; F.box(a, b, y0, y1, d, o, st, LM, "b", 3); F.medal(c, 30.4, 2.5, o, st, dk, LM); F.lathe(c, o + 0.04, [], st); wheel(F, c, 30.4, 2.0, o + 0.1); for (const x of [a, b]) for (const z of [o, d]) { F.box(x - 0.55, x + 0.55, y0, y1 + 1.2, z - 0.55, z + 0.55, st, LM, "b"); F.lathe(x, z, [[0.7, y1 + 1.2], [0.5, y1 + 1.5], [0.16, y1 + 4.2], [0.22, y1 + 4.3], [0.01, y1 + 5]], st, LM, false, 6); } F.cornice(a, b, y1 - 0.7, 0.7, 0.4, st, { mt: LM, dent: 0.2, b: o, c0: null, c1: null }); F.gable(a + 0.5, b - 0.5, y1, 4.6, o - 0.4, o + 0.1, 0.35, st, dk, LM); const top = y1 + 8.4, R = [[a, o], [b, o], [b, d], [a, d]]; for (let i = 0; i < 4; i++) { const p = R[i], e = R[(i + 1) % 4], mx = (p[0] + e[0]) / 2 - c, mz = (p[1] + e[1]) / 2 - (o + d) / 2, l = Math.hypot(mx, mz) || 1; F.quad([[p[0], y1, p[1]], [e[0], y1, e[1]], [c, top, (o + d) / 2]], [(mx / l) * 0.88, 0.47, (mz / l) * 0.88], "#59605f", F.skin(M.shutter)); } finial(F, c, top - 0.6, 0.5, 3, (o + d) / 2 + 0.25, st); }
}
// круглое готическое окно: спицы и лепестки поверх стекла
function wheel(F, s, y, r, o, col = "#ddd6c7") { const g = [29, K.grid, 3, 1], N = 16, A = F.skin(LM); for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, b = ((i + 1) / N) * PI * 2, f = (t, k, z = o) => [s + Math.cos(t) * r * k, y + Math.sin(t) * r * k, z]; F.quad([[s, y, o], f(a, 1), f(b, 1)], [0, 0, 1], "#ffffff", g, [[r, r], [r + Math.cos(a) * r, r + Math.sin(a) * r], [r + Math.cos(b) * r, r + Math.sin(b) * r]], [r * 2, r * 2]); if (i % 2 === 0) { const w = 0.05, nx = -Math.sin(a) * w, ny = Math.cos(a) * w; F.quad([[s + nx, y + ny, o + 0.07], [s - nx, y - ny, o + 0.07], [s + Math.cos(a) * r - nx, y + Math.sin(a) * r - ny, o + 0.07], [s + Math.cos(a) * r + nx, y + Math.sin(a) * r + ny, o + 0.07]], [0, 0, 1], col, A); F.ring(s + Math.cos(a + PI / 8) * r * 0.72, y + Math.sin(a + PI / 8) * r * 0.72, 0.42, 0.52, o, o + 0.08, col, LM, 1, 5); } } F.medal(s, y, 0.4, o + 0.06, col, col, LM); }

const MAKE = { mos, metropol, duma, lub1: lubyanka, lub2: lubyanka, detmir, tsum };
// собрать дом. Возвращает номера рёбер, которые уже нарисованы: остальные стены рисует citymesh.js как обычно
export function iconBuild(THREE, b, fac, detail = 2) {
  const k = facadeKit(THREE, fac, b.rings[0], b.h, b.cx + b.cz, detail), done = new Set(); for (const F of k.faces) { const { quad, wall } = F; F.wall = (...a) => { done.add(F.i); wall(...a); }; } MAKE[b.icon](k); return done;
}

// ───────── вывески, мозаики, часы и флаги: отдельные плоскости поверх собранных стен ─────────
export function createIconic(THREE, TX) {
  const cache = new Map(), clocks = [];
  // светится ночью: сила своя у каждого материала, а шейдер один на всех
  const lit = (o, k) => { const m = new THREE.MeshStandardMaterial(o); m.customProgramCacheKey = () => "iconic"; m.onBeforeCompile = (sh) => { sh.uniforms.uNight = TX.U.uNight; sh.uniforms.uK = { value: k }; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNight; uniform float uK;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.88, 0.70) * uNight * uK;"); }; return m; };
  const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d", { willReadFrequently: true }), w, h); return c; };
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const put = (grp, F, s, y, o, m) => { m.position.set(...F.at(s, y, o)); m.rotation.y = Math.atan2(F.nx, F.nz); grp.add(m); return m; };
  // объёмные буквы: несколько слоёв друг за другом, передний светлее
  function letters(grp, F, s, y, o, text, h, col, k = 1.1, font = "800 PXpx Arial, sans-serif", gap = 0.12, deep = 4) {
    const px = 150, c0 = canvas(8, 8, () => {}), g0 = c0.getContext("2d"); g0.font = font.replace("PX", px); const ws = [...text].map((q) => g0.measureText(q).width + px * gap), W = Math.ceil(ws.reduce((a, b) => a + b, 0)), H = Math.ceil(px * 1.02);
    const c = canvas(W, H, (g) => { g.font = font.replace("PX", px); g.textBaseline = "middle"; g.fillStyle = "#ffffff"; let x = px * gap * 0.5; [...text].forEach((q, i) => { g.fillText(q, x, H * 0.54); x += ws[i]; }); }), t = tex(c), w = (h * W) / H / 0.74, hh = h / 0.74, geo = new THREE.PlaneGeometry(w, hh), base = new THREE.Color(col);
    for (let i = 0; i < deep; i++) { const m = lit({ map: t, color: i === deep - 1 ? base : base.clone().multiplyScalar(0.55), alphaTest: 0.5, transparent: false, roughness: 0.5, metalness: 0 }, i === deep - 1 ? k : k * 0.3); put(grp, F, s, y + hh / 2, o + i * 0.035, new THREE.Mesh(geo, m)); }
  }
  // картина плиточками: рисуем мелко, потом каждая точка становится кусочком майолики
  function mosaic(w, h, k, draw) {
    const a = canvas(w, h, draw), d = a.getContext("2d").getImageData(0, 0, w, h).data;
    return canvas(w * k, h * k, (g) => { g.fillStyle = "#5c4a30"; g.fillRect(0, 0, w * k, h * k); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, q = 0.86 + 0.24 * Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1); g.fillStyle = `rgb(${Math.min(255, d[i] * q)},${Math.min(255, d[i + 1] * q)},${Math.min(255, d[i + 2] * q)})`; g.fillRect(x * k, y * k, k - 0.6, k - 0.6); } });
  }
  // «Принцесса Грёза»: корабль под парусом, над лежащим певцом с лирой склонилась девушка в белом с лилиями
  function dream(g, w, h) {
    const G = (x0, y0, x1, y1, S) => { const q = g.createLinearGradient(x0, y0, x1, y1); S.forEach(([a, c]) => q.addColorStop(a, c)); return q; }, X = (v) => v * w, Y = (v) => v * h, P = (c, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => (p.length === 2 ? (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))) : g.bezierCurveTo(X(p[0]), Y(p[1]), X(p[2]), Y(p[3]), X(p[4]), Y(p[5])))); if (close) { g.fillStyle = c; g.closePath(); g.fill(); } else { g.strokeStyle = c; g.stroke(); } };
    g.fillStyle = G(0, 0, w, h * 0.7, [[0, "#c9963f"], [0.45, "#e2b765"], [0.75, "#b9a072"], [1, "#6f8f8a"]]); g.fillRect(0, 0, w, h);
    g.lineWidth = h * 0.012; for (let i = 0; i < 9; i++) P(i % 2 ? "rgba(240,214,150,.55)" : "rgba(150,110,60,.4)", [[0.02 + i * 0.05, 0.5 - i * 0.03], [0.3, 0.1 + i * 0.04, 0.6, 0.55 - i * 0.05, 1, 0.16 + i * 0.05]], false);
    P("#e9d3a2", [[0.52, 0.0], [0.72, 0.12, 0.86, 0.4, 0.9, 0.72], [0.74, 0.62, 0.62, 0.6, 0.5, 0.66]]); P("#c98f4e", [[0.62, 0.05], [0.74, 0.2, 0.82, 0.42, 0.86, 0.7], [0.80, 0.64, 0.76, 0.62, 0.72, 0.62], [0.72, 0.4, 0.68, 0.2, 0.62, 0.05]]); g.lineWidth = h * 0.016; for (const x of [0.56, 0.64, 0.7, 0.78]) P("#7d5a34", [[0.5, 0.0], [x, 0.3, x + 0.06, 0.5, x + 0.1, 0.74]], false); g.lineWidth = h * 0.03; P("#5a3d24", [[0.5, 0.0], [0.49, 0.8]], false);
    // море завитками
    g.fillStyle = G(0, h * 0.66, 0, h, [[0, "#2f6f78"], [0.5, "#1d4c5e"], [1, "#143544"]]); g.beginPath(); g.moveTo(0, h * 0.72); for (let i = 0; i <= 20; i++) g.lineTo((w * i) / 20, h * (0.72 + 0.03 * Math.sin(i * 1.7))); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.lineWidth = h * 0.014; for (let i = 0; i < 30; i++) { const x = X((i * 0.618) % 1), y = Y(0.76 + ((i * 0.381) % 0.24)), r = h * (0.03 + 0.03 * ((i * 0.27) % 1)); g.strokeStyle = i % 3 ? "#7fb7b0" : "#d9e3cf"; g.beginPath(); g.arc(x, y, r, PI * 0.9, PI * 2.3); g.stroke(); }
    // борт корабля и лежащий певец
    P("#6b4426", [[0.40, 0.80], [0.6, 0.86, 0.8, 0.84, 0.98, 0.70], [0.96, 0.84], [0.8, 0.98, 0.56, 0.98, 0.42, 0.90]]); P("#8c2f2a", [[0.50, 0.74], [0.6, 0.66, 0.74, 0.70, 0.86, 0.74], [0.84, 0.82], [0.7, 0.84, 0.58, 0.84, 0.49, 0.80]]); P("#e0b48c", [[0.485, 0.70], [0.50, 0.65, 0.53, 0.66, 0.53, 0.71], [0.52, 0.75, 0.49, 0.75, 0.485, 0.70]]); P("#3b2418", [[0.475, 0.70], [0.48, 0.63, 0.53, 0.62, 0.535, 0.68], [0.51, 0.66], [0.49, 0.72]]); g.lineWidth = h * 0.02; P("#d8a63c", [[0.62, 0.72], [0.58, 0.56, 0.60, 0.50, 0.63, 0.52]], false); P("#d8a63c", [[0.66, 0.72], [0.70, 0.56, 0.68, 0.50, 0.65, 0.52]], false);
    // девушка в белом: платье стекает от плеч к лежащему
    P("#f0eadb", [[0.24, 0.20], [0.34, 0.26, 0.40, 0.42, 0.47, 0.62], [0.42, 0.72, 0.30, 0.80, 0.12, 0.86], [0.02, 0.88], [0.06, 0.66, 0.12, 0.36, 0.24, 0.20]]); P("#cfc6ae", [[0.22, 0.28], [0.26, 0.45, 0.28, 0.62, 0.20, 0.82], [0.14, 0.84], [0.20, 0.62, 0.20, 0.42, 0.22, 0.28]]); P("#d9d1ba", [[0.30, 0.34], [0.36, 0.50, 0.38, 0.62, 0.34, 0.75], [0.31, 0.77], [0.33, 0.60, 0.32, 0.46, 0.30, 0.34]]); P("#e6bd95", [[0.33, 0.30], [0.42, 0.40, 0.46, 0.48, 0.49, 0.60], [0.47, 0.62], [0.42, 0.52, 0.38, 0.44, 0.31, 0.38]]);
    P("#8a4f22", [[0.22, 0.12], [0.30, 0.02, 0.37, 0.08, 0.36, 0.18], [0.30, 0.30, 0.18, 0.40, 0.10, 0.58], [0.10, 0.40, 0.14, 0.24, 0.22, 0.12]]); P("#ecc39c", [[0.29, 0.13], [0.33, 0.09, 0.365, 0.13, 0.36, 0.20], [0.34, 0.25, 0.30, 0.24, 0.29, 0.13]]); g.fillStyle = "#e8c250"; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(X(0.265 + i * 0.016), Y(0.105 - Math.sin(i * 0.6) * 0.03), h * 0.016, 0, 7); g.fill(); }
    // лилии по краям
    for (const [x, y, s] of [[0.05, 0.6, 1], [0.09, 0.72, 1.2], [0.93, 0.58, 1], [0.96, 0.44, 0.8], [0.90, 0.40, 0.7], [0.03, 0.46, 0.8]]) { g.lineWidth = h * 0.012; P("#3f7a4c", [[x, y], [x + 0.02, y + 0.14, x - 0.02, y + 0.24, x, y + 0.36]], false); for (let k = 0; k < 5; k++) { g.save(); g.translate(X(x), Y(y)); g.rotate(-1.1 + k * 0.55); g.fillStyle = k % 2 ? "#ffffff" : "#e9e6cf"; g.beginPath(); g.ellipse(0, -h * 0.045 * s, h * 0.018 * s, h * 0.05 * s, 0, 0, 7); g.fill(); g.restore(); } }
  }
  // вторая мозаика: сад у воды, фигуры в светлых одеждах
  function garden(g, w, h) {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#7fb0b4"); q.addColorStop(0.5, "#d9c07c"); q.addColorStop(0.62, "#3f7f7a"); q.addColorStop(1, "#1f4a4c"); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const x = (w * (i + 0.5)) / 16 + Math.sin(i * 3) * w * 0.02; g.fillStyle = i % 2 ? "#2f5a35" : "#46753f"; g.beginPath(); g.ellipse(x, h * (0.36 + 0.05 * Math.sin(i * 2)), w * 0.022, h * 0.24, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 7; i++) { const x = w * (0.17 + i * 0.11), y = h * (0.56 + 0.04 * Math.sin(i * 2.3)); g.fillStyle = ["#efe6cf", "#c96f3e", "#e2c264", "#8d3a34"][i % 4]; g.beginPath(); g.moveTo(x, y - h * 0.16); g.bezierCurveTo(x + w * 0.03, y, x + w * 0.035, y + h * 0.2, x + w * 0.03, y + h * 0.3); g.lineTo(x - w * 0.03, y + h * 0.3); g.bezierCurveTo(x - w * 0.03, y + h * 0.1, x - w * 0.02, y, x, y - h * 0.16); g.fill(); g.fillStyle = "#e6bd95"; g.beginPath(); g.arc(x, y - h * 0.19, h * 0.035, 0, 7); g.fill(); g.fillStyle = i % 2 ? "#5a3a20" : "#a56a2c"; g.beginPath(); g.arc(x, y - h * 0.205, h * 0.036, PI, 0); g.fill(); }
    g.lineWidth = h * 0.012; for (let i = 0; i < 18; i++) { g.strokeStyle = i % 2 ? "#a9d0c4" : "#6fa9a2"; const y = h * (0.88 + 0.1 * ((i * 0.37) % 1)), x = (w * i) / 18; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w * 0.03, y - h * 0.03, x + w * 0.06, y); g.stroke(); }
  }
  function lunette(grp, F, s, y, o, r, kk, draw) { const geo = new THREE.CircleGeometry(r, 40, 0, PI).scale(1, kk, 1), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - 0.5) * 2); put(grp, F, s, y, o, new THREE.Mesh(geo, lit({ map: tex(mosaic(230, Math.round(115 * kk * 1.0), 6, draw)), roughness: 0.32 }, 0.5))); }
  // часы с живыми стрелками
  function clock(grp, F, s, y, o, r, face = "#efe9d8", ink = "#26221c") {
    const c = canvas(512, 512, (g, w) => { g.translate(w / 2, w / 2); g.fillStyle = face; g.beginPath(); g.arc(0, 0, w * 0.49, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, w * 0.47, 0, 7); g.stroke(); g.fillStyle = ink; g.font = "700 62px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((t, i) => { const a = (i * PI) / 6; g.save(); g.rotate(a); g.fillText(t, 0, -w * 0.36); g.restore(); }); for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * PI) / 30); g.fillRect(-2, -w * 0.455, i % 5 ? 4 : 8, i % 5 ? 10 : 18); g.restore(); } });
    put(grp, F, s, y, o, new THREE.Mesh(new THREE.CircleGeometry(r, 40), lit({ map: tex(c), roughness: 0.4 }, 0.9))); const hm = lit({ color: ink, roughness: 0.4 }, 0.05), H = [[0.52, 0.09], [0.80, 0.06]].map(([l, w], i) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(r * w, r * (l + 0.12)).translate(0, (r * (l - 0.12)) / 2, 0), hm); g.add(m); put(grp, F, s, y, o + 0.05 + i * 0.03, g); m.userData.spin = i; return m; }); clocks.push(H);
  }
  // флаг на древке: полотнище волной
  function flag(grp, F, s, y, o, w, h, cols) { const g = new THREE.PlaneGeometry(w, h, 14, 1).translate(w / 2, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 1.9) * 0.16 * Math.min(1, x)); p.setY(i, p.getY(i) - x * x * 0.018); } g.computeVertexNormals(); const c = canvas(64, 48, (q, a, b) => cols.forEach((e, i) => { q.fillStyle = e; q.fillRect(0, (b * i) / cols.length, a, b / cols.length + 1); })); put(grp, F, s, y, o, new THREE.Mesh(g, lit({ map: tex(c), side: THREE.DoubleSide, roughness: 0.8 }, 0.5))); }
  const RU = ["#f2f2f0", "#1f4aa0", "#c4281f"];
  const DECOR = {
    mos(k, grp) { const F = k.faces.find((f) => f.L > 20 && dot(f, 0.85, -0.53) > 0.9 && f.mx > -540); flag(grp, F, F.L / 2 + 0.05, 39.2, 0.4, 3.6, 2.4, RU); put(grp, F, F.L / 2, 37.4, 0.4, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 6.4, 8), lit({ color: "#d9dbdd", roughness: 0.35 }, 0.3))); },
    metropol(k, grp) { const A = k.near(246.6, -768.8), D = k.near(223, -694.9); lunette(grp, A, A.L / 2, 27.1, -0.12, 8.62, 0.62, dream); lunette(grp, D, D.L / 2, 27.1, -0.12, 6.42, 0.62, garden); letters(grp, D, D.L * 0.16, 27.05, 0.3, "МЕТРОПОЛЬ", 1.15, "#f2dfae", 1.5, "700 PXpx Georgia, serif"); letters(grp, A, A.L * 0.80, 27.05, 0.3, "МЕТРОПОЛЬ", 1.15, "#f2dfae", 1.5, "700 PXpx Georgia, serif"); },
    duma(k, grp) { const F = k.faces.find((f) => f.L > 80 && dot(f, 0.73, 0.68) > 0.98); letters(grp, F, 34.5, 7.2, 1.52, "ГОСУДАРСТВЕННАЯ ДУМА", 0.72, "#e3bb62", 1.0, "700 PXpx Georgia, serif", 0.16); flag(grp, F, 34.56, 59.2, -5.04, 5.1, 3.4, RU); },
    lub1(k, grp) { const F = k.faces.find((f) => f.L < 8 && f.L > 4.6 && f.mz > -921 && f.mx < 632); clock(grp, F, F.L / 2, 37.0, 0.22, 1.5); },
    detmir(k, grp) { const E = k.near(533, -905), S = k.near(464.8, -867.6); for (const [F, t] of [[E, "ДЕТСКИЙ МИР"], [S, "ЦЕНТРАЛЬНЫЙ ДЕТСКИЙ МАГАЗИН"]]) letters(grp, F, F.L / 2, 31.3, -0.1, t, 1.9, "#f4efe2", 1.5); },
    tsum(k, grp) { const F = k.near(125.3, -907.6), W = k.near(116.8, -928); letters(grp, F, F.L / 2, 4.55, 0.75, "ЦУМ", 1.0, "#f6f3ea", 1.6); letters(grp, W, W.L / 2, 4.55, 0.75, "ЦУМ", 1.0, "#f6f3ea", 1.6); },
  };
  return {
    decorate(t, grp) { for (const b of t.b) { if (!b.icon || !DECOR[b.icon]) continue; let g = cache.get(b.icon); if (!g) { g = new THREE.Group(); DECOR[b.icon](facadeKit(THREE, null, b.rings[0], b.h), g); g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); cache.set(b.icon, g); } grp.add(g); } },
    update(hour) { for (const H of clocks) for (const m of H) { const a = m.userData.spin ? hour % 1 : (hour % 12) / 12, z = -a * PI * 2; if (Math.abs(m.rotation.z - z) < 0.004) continue; m.rotation.z = z; m.updateMatrix(); if (m.parent) m.updateMatrixWorld(true); } },
  };
}
