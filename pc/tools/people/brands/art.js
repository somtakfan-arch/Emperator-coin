// Листы ста брендов: знак, надпись, вторая метка, строка и большой принт в трёх красках. Готовые картинки складывает bake.mjs
import { kit } from "./kit.js";
import { MARKS } from "./marks.js";
import { BRANDS } from "/game/fashion.js";

const OLD = { mont: 700, osw: 600, rub: 700, unb: 700, gol: 700, play: 700, yes: 400, for: 400, lob: 400, pac: 400, mar: 400, com: 700, rus: 400, ten: 400, kel: 400, old: 400 }, NEW = { wet: 400, mono: 400, p2p: 400, rusl: 400, stal: 400, poi: 400, neu: 400, cav: 700, dela: 400, gli: 400, ama: 700, bad: 400, tek: 800, cor: 600, bub: 400, sey: 400, pro: 400, spr: 400, fad: 400, ptm: 400, pod: 700, und: 400, kur: 400, oi: 400, dirt: 400 };
const load = (f, wt, base) => ["cyr", "lat"].map((s) => new FontFace(f, `url(${base}${f}-${s}.woff2)`, { weight: String(wt), unicodeRange: s === "cyr" ? "U+0400-04FF, U+2116" : "U+0000-00FF, U+0131, U+2000-206F, U+2190-21FF" }).load().then((x) => document.fonts.add(x), (e) => console.log("нет шрифта", f, s, e.message)));
export const ready = Promise.all([...Object.entries(OLD).flatMap(([f, w]) => load(f, w, "/assets/fonts/")), ...Object.entries(NEW).flatMap(([f, w]) => load(f, w, "/tools/people/brands/fonts/"))]);

const nameOf = (b) => BRANDS[b]?.name || "Хапуга";
const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
// знак в квадрате x, y, размер
export function mark(g, b, x, y, z) { g.save(); g.translate(x, y); g.scale(z / 100, z / 100); g.translate(3, 3); g.scale(0.94, 0.94); MARKS[b](kit(g)); g.restore(); }
// краски листа → цвета для просмотра
export function paint(src, inks, bg) { const c = cv(src.width, src.height), g = c.getContext("2d"), a = src.getContext("2d").getImageData(0, 0, src.width, src.height), d = a.data, H = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), I = inks.map(H), B = H(bg); for (let i = 0; i < d.length; i += 4) { const k = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], s = Math.min(1, k[0] + k[1] + k[2]); for (let q = 0; q < 3; q++) d[i + q] = B[q] * (1 - s) + k[0] * I[0][q] + k[1] * I[1][q] + k[2] * I[2][q]; d[i + 3] = 255; } g.putImageData(a, 0, 0); return c; }

export function marks(from, to) {
  const Z = 176, N = 12, rows = Math.ceil((to - from) / N), c = cv(N * (Z + 16), rows * (Z + 40)), g = c.getContext("2d"); g.fillStyle = "#1b1c20"; g.fillRect(0, 0, c.width, c.height); g.font = "15px gol"; g.textAlign = "center";
  for (let b = from; b < to; b++) { const s = cv(Z, Z), q = s.getContext("2d"); q.fillStyle = "#000"; q.fillRect(0, 0, Z, Z); try { mark(q, b, 0, 0, Z); } catch (e) { console.log(b, nameOf(b), e.message); } const i = b - from, x = (i % N) * (Z + 16) + 8, y = Math.floor(i / N) * (Z + 40) + 8; g.drawImage(paint(s, ["#f1eee6", "#e0503a", "#4a7fd0"], "#2a2c32"), x, y); g.fillStyle = "#b9bcc4"; g.fillText(b + " " + nameOf(b), x + Z / 2, y + Z + 20); }
  return c.toDataURL("image/png");
}

// ───────── лист бренда: 512 × 256 и плитка узора 128 × 128 ─────────
import { BOOK } from "./book.js";
import { PRINTS } from "./prints.js";
import { TILES } from "./tiles.js";
const SM = { f: "mont", wt: 700 }, WT = (f) => OLD[f] || NEW[f];
export const count = MARKS.length;
export const tiles = () => { const c = cv(1280, 1280), g = c.getContext("2d"); for (let b = 0; b < 100; b++) g.drawImage(tile(b), (b % 10) * 128, Math.floor(b / 10) * 128); return c; };
export function helper(b) {
  const B = BOOK[b], [f, o = {}, L0] = B.w, L = L0 || [nameOf(b)], base = { f, wt: WT(f), ls: o.ls || 0, sk: o.sk, i: o.i, ...(o.out ? { out: o.out, hol: o.hol } : {}) };
  const line = (k, t, x, y, w, h, q) => { const s = { ...base, ...q, w, h, squeeze: q.squeeze || 0.8 }; if (o.wtx && !s.out) k.text(t, x, y, { ...s, out: h * 0.05, in: s.ink ?? 1 }); else k.text(t, x, y, s); };
  const W = { b, f, wt: WT(f), up: L.join(" ").toUpperCase(), name: L.join(" "), ln: B.ln, two: L.length > 1, cur: null,
    mark(g, x, y, z) { mark(g, b, x - z / 2, y - z / 2, z); },
    word(g, x, y, w, h, q = {}) { const k = kit(g), { two, ...p } = q; if (two && L.length > 1) L.forEach((t, i) => line(k, t, x, y + (i - (L.length - 1) / 2) * h * 0.54, w, h * 0.42, p)); else line(k, L.join(" "), x, y, w, h * 0.8, p); } };
  return W;
}
const blank = (w, h) => { const c = cv(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, w, h); return [c, g]; };
const part = (g, x, y, w, h, fn) => { const [c, q] = blank(w, h); q.save(); fn(q); q.restore(); g.drawImage(c, x, y); };
export function tile(b, z = 128) { const [c, g] = blank(128, 128), [n, o = {}] = BOOK[b].pt, w = helper(b); TILES[n](g, { b, t: w.up, f: w.f, wt: w.wt, ...o, mark: (g2, x, y, s) => mark(g2, b, x, y, s) }); if (z === 128) return c; const d = cv(z, z); d.getContext("2d").drawImage(c, 0, 0, z, z); return d; }
export function sheet(b) {
  const [c, g] = blank(512, 256), B = BOOK[b], w = helper(b);
  part(g, 0, 0, 256, 256, (q) => { const [n, o = {}] = B.pr, W = { ...w, mark: (x, y, z) => w.mark(q, x, y, z), word: (x, y, a, h, r) => w.word(q, x, y, a, h, r), tile: (p, x, y, z) => { const [t, tg] = blank(128, 128); TILES[p](tg, { b, mark: (g2, x2, y2, s) => mark(g2, b, x2, y2, s) }); q.drawImage(t, x, y, z, z); } }; q.translate(4, 4); q.scale(248 / 256, 248 / 256); PRINTS[n](kit(q), W, o); });
  part(g, 256, 0, 256, 64, (q) => w.word(q, 128, 32, 240, w.two && B.w[2].join(" ").length > 11 ? 56 : 58, { two: w.two && B.w[2].join(" ").length > 11 }));
  part(g, 256, 64, 128, 128, (q) => w.mark(q, 64, 64, 124));
  // вторая метка: круглая печать с короткой меткой
  part(g, 384, 64, 128, 128, (q) => { const k = kit(q), t = b % 4; if (t === 0) { k.o(64, 64, 57, 4); k.arc(w.up, 64, 64, 38, -90, { ...SM, h: 11, span: 200, ls: 0.04 }); k.arc("МОСКВА", 64, 64, 39, 90, { ...SM, h: 9.5, span: 100, ls: 0.08, ink: 2 }); k.text(B.tx, 64, 65, { f: w.f, wt: w.wt, h: 26, w: 56 }); } else if (t === 1) { k.r(6, 26, 116, 76, 1, 8); k.text(B.tx, 64, 64, { f: w.f, wt: w.wt, h: 42, w: 98, ink: 0 }); k.r(6, 108, 116, 7, 2); } else if (t === 2) { k.f("M64 4L118 34V94L64 124L10 94V34Z"); k.f("M64 12L111 38V90L64 116L17 90V38Z", 0); k.f("M64 17L106 41V87L64 111L22 87V41Z"); k.text(B.tx, 64, 64, { f: w.f, wt: w.wt, h: 34, w: 74, ink: 0 }); } else { k.text(B.tx, 64, 48, { f: w.f, wt: w.wt, h: 56, w: 116 }); k.r(8, 88, 112, 5, 2); k.text(w.up, 64, 108, { ...SM, h: 11, w: 112, ls: 0.04 }); } });
  // строка для рукава и штанины: знак, имя, знак
  part(g, 256, 192, 256, 64, (q) => { const k = kit(q); w.mark(q, 26, 32, 46); k.r(54, 14, 2.5, 36, 2); k.text(w.up, 66, 25, { ...SM, h: 17, w: 184, ls: 0.1, a: "l", squeeze: 0.7 }); k.text(B.ln.toUpperCase(), 66, 47, { ...SM, h: 7.5, w: 184, ls: 0.08, a: "l", ink: 2, squeeze: 0.7 }); });
  return c;
}
export function sheets(from, to) {
  const N = 4, W = 656, H = 292, rows = Math.ceil((to - from) / N), c = cv(N * W, rows * H), g = c.getContext("2d"); g.fillStyle = "#1b1c20"; g.fillRect(0, 0, c.width, c.height); g.font = "15px gol";
  for (let b = from; b < to; b++) { const i = b - from, x = (i % N) * W + 6, y = Math.floor(i / N) * H + 26; try { g.drawImage(paint(sheet(b), ["#f1eee6", "#e0503a", "#4a7fd0"], "#2a2c32"), x, y); const t = paint(tile(b), ["#8b8f99", "#d8a23a", "#33363e"], "#5a5e68"); g.save(); g.beginPath(); g.rect(x + 516, y, 128, 256); g.clip(); g.translate(x + 516, y); g.scale(0.5, 0.5); for (let u = 0; u < 2; u++) for (let v = 0; v < 4; v++) g.drawImage(t, u * 128, v * 128); g.restore(); } catch (e) { console.log(b, nameOf(b), e.message, (e.stack || "").split("\n")[1]); } g.fillStyle = "#b9bcc4"; g.fillText(b + " " + nameOf(b), x, y - 8); }
  return c.toDataURL("image/png");
}
