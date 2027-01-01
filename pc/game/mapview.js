// Карта: светлая земля, серые улицы с белой кромкой, чёрные значки с белой обводкой.
// Одни и те же краски и значки у мини-карты и у большой карты на весь экран.
import { shopCat } from "./shopint.js";
import { keyOf } from "./keys.js";
import { finish } from "./chores.js";

export const LIME = "#c6ff2e";
const LAND = "#f5ecdf", WATER = "#62aeb8", BLD = "#d3d3d5", BLDL = "#bcbcc0", ROAD = "#8f8c84", PATH = "#d2c8b6";
const AREA = { 1: WATER, 2: "#cfe0b0", 3: "#d6e4b9", 4: "#bfd6a2", 5: "#fbe6bb", 6: "#c4dcb4", 7: "#e2ddd3", 8: "#efdccf", 9: "#eae0d0", 10: "#cfe0b0", 11: "#ece4d6", 12: "#c9dcab" };

// значки 24×24
const GLYPH = {
  home: "M12 2.5 1.8 11.2H5V21h5.4v-6h3.2v6H19v-9.8h3.2z",
  house: "M12 2.5 1.8 11.2H5V21h14v-9.8h3.2zm0 6.6a2.4 2.4 0 0 1 1.2 4.5l.8 4h-4l.8-4A2.4 2.4 0 0 1 12 9.1z",
  biz: "M9 3.5h6A2.3 2.3 0 0 1 17.3 6v1.3H20a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9.3a2 2 0 0 1 2-2h2.7V6A2.3 2.3 0 0 1 9 3.5zm0 3.8h6V6H9z",
  shop: "M8 8V7a4 4 0 0 1 8 0v1h3.2L20.5 21h-17L4.8 8zm2.2 0h3.6V7a1.8 1.8 0 0 0-3.6 0z",
  market: "M2 6.5h19.5V11H19l-1.2 2h-4.6l-1.5 3H9.4L8 21.5H3L5 12.8 2 11.5zM11.4 11l-.8 2.6h.9l1.2-2.6z",
  station: "M12 1.5 21 5v6.2c0 5.4-3.8 9.7-9 11.5-5.2-1.8-9-6.1-9-11.5V5zM12 6l-1.5 3.7-4 .3 3.1 2.6-1 3.9L12 14.4l3.4 2.1-1-3.9L17.5 10l-4-.3z",
  depot: "M12 1.8 21.5 6.5v11L12 22.2 2.5 17.5v-11zm0 2.7L7 7l5 2.5L17 7zM4.7 9v7.2l6.2 3.1v-7.2z",
  chop: "M21.8 6.8a5.6 5.6 0 0 1-7.5 5.3l-7.4 7.4a2.5 2.5 0 0 1-3.5-3.5l7.4-7.4A5.6 5.6 0 0 1 18.1 1.7L14.9 4.9l.7 2.7 2.7.7 3.2-3.2c.2.5.3 1.1.3 1.7z",
  taxi: "M6 9.6l1.5-4A2.2 2.2 0 0 1 9.5 4.2V2.3h5v1.9a2.2 2.2 0 0 1 2 1.4l1.5 4h.4a2.6 2.6 0 0 1 2.6 2.6V18h-1.8v2.2h-3.4V18H8.2v2.2H4.8V18H3v-5.8a2.6 2.6 0 0 1 2.6-2.6zm2.3 0h7.4l-1.1-3H9.4z",
  metro: "M1.5 20 7.3 4.5 12 13l4.7-8.5L22.5 20h-5.2l-2-5.6L12 20l-3.3-5.6-2 5.6z",
  watches: "M8.5 1.5h7l.7 4.2a7.6 7.6 0 0 1 0 12.6l-.7 4.2h-7l-.7-4.2a7.6 7.6 0 0 1 0-12.6zM12 7.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm-.9 1.5h1.8v2.7l1.7 1.2-1 1.5-2.5-1.8z",
  valet: "M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm4.6 4v12.3h2.8v-4h2a4.2 4.2 0 0 0 0-8.3zm2.8 2.4h1.8a1.8 1.8 0 0 1 0 3.6h-1.8z",
  ramp: "M1.5 20.5h21V5.2C19 12.6 11.4 17.4 1.5 18.2zM8 3.2l7.4-1.9-1.9 7.4-2-2-4.6 4.6-1.9-1.9 4.6-4.6z",
  promo: "M20.5 2.5v17l-8.3-3.7v2.4a3.2 3.2 0 0 1-6.4 0v-2.9a5.3 5.3 0 0 1 .3-10.3h6z",
  guard: "M12 1.5 21 5v6.2c0 5.4-3.8 9.7-9 11.5-5.2-1.8-9-6.1-9-11.5V5zm-1.3 14.2 6.5-6.5-1.8-1.8-4.7 4.7-2.3-2.3-1.8 1.8z",
  bar: "M2 2.5h20l-8.3 10.3v6.7H18v2.7H6v-2.7h4.3v-6.7zm5.3 2.6 1.8 2.3h5.8l1.8-2.3z",
  heli: "M3 2.5h18v2.3h-7.8V7H15a6.5 6.5 0 0 1 6.5 6.5v1.7a2.3 2.3 0 0 1-2.3 2.3h-7.7L3.8 11H1.5V6.5h2L5.6 9h5.2V4.8H3zM7 19.3h13v2.2H7z",
  coffee: "M3 6h14.5v2h1.3a3.7 3.7 0 0 1 0 7.4h-1.7A6 6 0 0 1 11 20.5H9.5A6.5 6.5 0 0 1 3 14zm14.5 4.3v2.8h1.2a1.4 1.4 0 0 0 0-2.8zM6 1.5h2V5H6zm5 0h2V5h-2z",
  pill: "M9 2h6v7h7v6h-7v7H9v-7H2V9h7z",
  grocery: "M1.5 3h3.7l.8 3h16l-2.2 9.5H7.5L4 5.5H1.5zM9.3 21.5a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4zm8 0a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4z",
  alcohol: "M9.5 1.5h5v5.3c0 1.5 2.5 2.3 2.5 5.2v8.5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V12c0-2.9 2.5-3.7 2.5-5.2zM9 13v5h6v-5z",
  gem: "M6 3h12l4.5 6.5L12 22 1.5 9.5zm1.2 2.5L5.3 8.3h3.2zm9.6 0-1.3 2.8h3.2zM12 5.5l-1.5 2.8h3zM5.6 10.8l4.3 5.1-1.3-5.1zm12.8 0h-3l-1.3 5.1z",
  tech: "M7.5 1.5h9a2 2 0 0 1 2 2v17a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-17a2 2 0 0 1 2-2zM8 4.5v12.2h8V4.5zM12 18a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z",
  wear: "M8 2.5 1.5 6l2.3 5 2.7-1.2V21.5h11V9.8l2.7 1.2L22.5 6 16 2.5a4 4 0 0 1-8 0z",
  care: "M5.5 14a4 4 0 0 1 3.3 1.7l2-2.4L3.5 3.5 6 1.8l6 8 6-8 2.5 1.7-7.3 9.8 2 2.4a4 4 0 1 1-1.8 1.6L12 15.5l-1.4 1.8A4 4 0 1 1 5.5 14zm0 2.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zm13 0a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z",
  bank: "M12 1.5 1.5 7v2.5h21V7zM4 11h3.3v7H4zm6.3 0h3.4v7h-3.4zm6.4 0H20v7h-3.3zM1.5 19.5h21v3h-21z",
  books: "M3 4.5c3.5-.8 6.5-.3 9 1.5 2.5-1.8 5.5-2.3 9-1.5v14.7c-3.5-.8-6.5-.3-9 1.5-2.5-1.8-5.5-2.3-9-1.5zM10.8 8c-1.6-.9-3.3-1.3-5.2-1.2v9.7c1.9-.1 3.6.3 5.2 1z",
  outpost: "M12 1.8 21.5 6.5v11L12 22.2 2.5 17.5v-11zm0 2.7L7 7l5 2.5L17 7zM4.7 9v7.2l6.2 3.1v-7.2z",
  skull: "M12 1.5a9 9 0 0 0-9 9c0 3.2 1.6 5.6 3.7 7v3.2a1.6 1.6 0 0 0 1.6 1.6h7.4a1.6 1.6 0 0 0 1.6-1.6v-3.2c2.1-1.4 3.7-3.8 3.7-7a9 9 0 0 0-9-9zM8.3 9a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zm7.4 0a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM12 14.3l1.3 2.6h-2.6z",
  flag: "M5 1.5h2.5V3H21l-3.5 4.8L21 12.5H7.5v10H5z",
  tree: "M12 1 17.6 8.6h-2.9l5 6.4h-3.3l5.1 5.6h-7.9V23h-3.2v-2.4H2.5L7.6 15H4.3l5-6.4H6.4z",
  drop: "M12 1.5 21.5 7v10L12 22.5 2.5 17V7zm-1.5 5v6h3v-6zm0 8v3h3v-3z",
  auto: "M12 1.8 21.5 6.5v11L12 22.2 2.5 17.5v-11zm0 6a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z",
};
const SHOPG = { cafe: "coffee", pharmacy: "pill", grocery: "grocery", alcohol: "alcohol", gold: "gem", tech: "tech", wear: "wear", care: "care", bank: "bank", books: "books", outpost: "outpost", auto: "auto" };
const paths = {};
const P2 = (k) => (paths[k] ||= new Path2D(GLYPH[k] || GLYPH.flag));
// значок рода заведения для боковой панели вывески; у кого его нет, там первая буква названия
const PANEL = { cafe: "coffee", "shop:coffee": "coffee", bar: "bar", pub: "bar", nightclub: "bar", pharmacy: "pill", bank: "bank", "shop:hairdresser": "care", "shop:beauty": "care", "shop:alcohol": "alcohol", "shop:wine": "alcohol", "shop:books": "books", "shop:jewelry": "gem", "shop:watches": "watches", "shop:mobile_phone": "tech", "shop:electronics": "tech", "shop:clothes": "wear", "shop:supermarket": "grocery", "shop:convenience": "grocery" };
export const signIcon = (kind) => (PANEL[kind] ? P2(PANEL[kind]) : null);
const sprites = new Map();
// значок: тёмный с белой кромкой, свой — на лаймовой плашке
export function glyph(kind, px, style = "ink") {
  const key = kind + px + style; let s = sprites.get(key); if (s) return s;
  const pad = Math.ceil(px * 0.28), W = px + pad * 2; s = document.createElement("canvas"); s.width = s.height = W;
  const g = s.getContext("2d"), k = px / 24;
  if (style === "mine" || style === "goal") {
    g.fillStyle = style === "mine" ? LIME : "#ffd23f"; g.strokeStyle = "#17181c"; g.lineWidth = Math.max(1.5, px * 0.09);
    g.beginPath(); g.roundRect(pad * 0.35, pad * 0.35, W - pad * 0.7, W - pad * 0.7, px * 0.22); g.fill(); g.stroke();
    g.translate(W / 2 - 12 * k * 0.82, W / 2 - 12 * k * 0.82); g.scale(k * 0.82, k * 0.82); g.fillStyle = "#17181c"; g.fill(P2(kind), "evenodd");
  } else {
    g.translate(pad, pad); g.scale(k, k); g.lineJoin = "round"; g.strokeStyle = "#ffffff"; g.lineWidth = 4.6; g.stroke(P2(kind));
    g.fillStyle = "#fff"; g.fill(P2(kind));
    g.fillStyle = style === "cop" ? "#2f5fe0" : style === "metro" ? "#d8322c" : style === "dim" ? "#8b8b90" : "#1b1c20"; g.fill(P2(kind), "evenodd");
  }
  sprites.set(key, s); return s;
}
export const glyphPath = (k) => GLYPH[k];

export function createMapView(X, o) {
  const { G, P, C, DISTRICTS, OWNERS, api } = X, T = G.T;
  const FONT = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';

  // ───────── подложка из тайлов ─────────
  const paintTiles = (...a) => finish(paintSteps(...a)), tiny = document.createElement("canvas").getContext("2d"); tiny.canvas.width = tiny.canvas.height = 1;
  // Холст копит линии и рисует их разом, когда его показывают. Показываем его точке размером с пиксель каждые несколько шагов, и рисование тоже идёт понемногу
  function* paintSlow(c, ...a) { const it = paintSteps(c, ...a); for (let n = 1; ; n++) { const r = it.next(); if (r.done || n % 5 === 0) tiny.drawImage(c.canvas, 0, 0, 1, 1); if (r.done) return; yield r.value; } }
  function* paintSteps(c, cx, cz, k, W, H) { // мини-карта рисуется по кварталу за шаг (chores.js)
    const ox = W / 2 - cx * k, oz = H / 2 - cz * k, rx = W / 2 / k + 10, rz = H / 2 / k + 10, tiles = [];
    for (let i = Math.floor((cx - rx) / T); i <= Math.floor((cx + rx) / T); i++)
      for (let j = Math.floor((cz - rz) / T); j <= Math.floor((cz + rz) / T); j++) { const t = G.tile(i, j); if (t) tiles.push(t); yield "кварталы"; }
    const path = (rings) => { c.beginPath(); for (const R of rings) { c.moveTo(R[0] * k + ox, R[1] * k + oz); for (let q = 2; q < R.length; q += 2) c.lineTo(R[q] * k + ox, R[q + 1] * k + oz); c.closePath(); } };
    const line = (L) => { c.beginPath(); c.moveTo(L[0] * k + ox, L[1] * k + oz); for (let q = 2; q < L.length; q += 2) c.lineTo(L[q] * k + ox, L[q + 1] * k + oz); c.stroke(); };
    c.fillStyle = LAND; c.fillRect(0, 0, W, H);
    for (const t of tiles) {
      for (const a of t.a) { if (a.k === 1) continue; c.fillStyle = AREA[a.k] || "#e6dfd2"; path(a.rings); c.fill("evenodd"); }
      if (t.wvis) {
        c.fillStyle = WATER; const s = G.WM * k + 0.6;
        for (let gj = 0; gj < G.WN; gj++) for (let gi = 0; gi < G.WN; gi++) if (t.wvis[gi + gj * G.WN]) c.fillRect((t.i * T + gi * G.WM) * k + ox, (t.j * T + gj * G.WM) * k + oz, s, s);
      }
      yield "земля";
    }
    c.lineCap = "round"; c.lineJoin = "round";
    const W0 = (r) => Math.max(r.cl <= 4 ? 2.4 : 1.5, r.w * k), rim = Math.max(1.1, Math.min(3, 2.6 * k));
    // тропинки, потом белая кромка у всех улиц сразу, потом сами улицы: перекрёстки выходят цельными
    c.strokeStyle = PATH; for (const t of tiles) for (const r of t.r) if (r.cl >= 11) { c.lineWidth = Math.max(0.9, 1.7 * k); line(r.pts); } yield "тропинки";
    c.strokeStyle = "#ffffff"; for (const t of tiles) { for (const r of t.r) if (r.cl < 11) { c.lineWidth = W0(r) + rim * 2; line(r.pts); } yield "кромки"; }
    for (const big of [0, 1]) for (const t of tiles) { for (const r of t.r) { if (r.cl >= 11 || (r.cl <= 4 ? 1 : 0) !== big) continue; c.strokeStyle = big ? "#7f7c75" : ROAD; c.lineWidth = W0(r); line(r.pts); } yield "улицы"; }
    c.strokeStyle = "#6f6b64"; c.lineCap = "butt"; c.lineWidth = Math.max(1.2, 1.5 * k); c.setLineDash([Math.max(3, 4 * k), Math.max(2.5, 3 * k)]);
    for (const t of tiles) for (const r of t.rail) line(r.pts); c.setLineDash([]);
    c.lineWidth = Math.max(0.6, 0.5 * k); c.strokeStyle = BLDL;
    for (const t of tiles) { for (const b of t.b) { if (b.flags & 2) continue; c.fillStyle = BLD; path(b.rings); c.fill("evenodd"); if (k > 0.45) c.stroke(); } yield "дома"; }
    return tiles.length;
  }
  // весь город: улицы графом, зелень и вода упрощённо, поверх — соты районов по хозяевам
  function paintFar(c, cx, cz, k, W, H, hex) {
    const ox = W / 2 - cx * k, oz = H / 2 - cz * k, x0 = cx - W / 2 / k, x1 = cx + W / 2 / k, z0 = cz - H / 2 / k, z1 = cz + H / 2 / k;
    c.fillStyle = LAND; c.fillRect(0, 0, W, H);
    const poly = (rings) => { c.beginPath(); for (const R of rings) { c.moveTo(R[0][0] * k + ox, R[0][1] * k + oz); for (const [x, z] of R) c.lineTo(x * k + ox, z * k + oz); c.closePath(); } };
    const plan = G.I.plan || {};
    c.fillStyle = AREA[2]; for (const p of plan.green || []) { poly(p); c.fill("evenodd"); }
    c.fillStyle = WATER; for (const p of plan.water || []) { poly(p); c.fill("evenodd"); }
    if (hex) paintHex(c, ox, oz, k, W, H);
    c.lineCap = "round"; c.lineJoin = "round";
    const maxCl = k > 0.16 ? 9 : k > 0.09 ? 7 : 5, list = [];
    for (const e of G.edges) { if (e.cl > maxCl) continue; const p = e.pts, n = p.length; if (Math.max(p[0], p[n - 2]) < x0 || Math.min(p[0], p[n - 2]) > x1 || Math.max(p[1], p[n - 1]) < z0 || Math.min(p[1], p[n - 1]) > z1) continue; list.push(e); }
    const w = (e) => Math.max(e.cl <= 2 ? 2.8 : e.cl <= 4 ? 2 : 0.9, e.w * k);
    const draw = (e) => { const p = e.pts; c.beginPath(); c.moveTo(p[0] * k + ox, p[1] * k + oz); for (let q = 2; q < p.length; q += 2) c.lineTo(p[q] * k + ox, p[q + 1] * k + oz); c.stroke(); };
    c.strokeStyle = "#fff"; for (const e of list) if (e.cl <= 6 || k > 0.16) { c.lineWidth = w(e) + 2.2; draw(e); }
    for (const pass of [0, 1]) for (const e of list) if ((e.cl <= 4 ? 1 : 0) === pass) { c.strokeStyle = pass ? "#7f7c75" : "#a5a199"; c.lineWidth = w(e); draw(e); }
  }
  // кто держит район: по точкам банд рядом
  const gangAt = (x, z) => { let best = null, bd = 1100; for (const m of X.markers) { if (m.kind !== "biz") continue; const g = m.ref?.owner; if (!g || !OWNERS[g]?.gang) continue; const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = g; } } return best; };
  function paintHex(c, ox, oz, k, W, H) {
    const R = 260, dx = R * Math.sqrt(3), dz = R * 1.5, B = o.BOUNDS;
    for (let j = Math.floor((-oz / k) / dz) - 1; j <= ((H - oz) / k) / dz + 1; j++) for (let i = Math.floor((-ox / k) / dx) - 1; i <= ((W - ox) / k) / dx + 1; i++) {
      const x = (i + (j & 1) * 0.5) * dx, z = j * dz; if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) continue;
      const D = X.districtAt(x, z), g = gangAt(x, z), h = Math.abs(Math.sin(i * 12.9 + j * 78.2)) * 0.05;
      c.beginPath(); for (let q = 0; q < 6; q++) { const a = Math.PI / 6 + (q * Math.PI) / 3; c.lineTo((x + Math.cos(a) * R * 0.96) * k + ox, (z + Math.sin(a) * R * 0.96) * k + oz); } c.closePath();
      c.globalAlpha = 0.2 + h; c.fillStyle = g ? OWNERS[g].dot : D.palette?.[0] || "#b9ac94"; c.fill(); c.globalAlpha = 0.35; c.strokeStyle = "#fff"; c.lineWidth = 1; c.stroke(); c.globalAlpha = 1;
    }
  }

  // ───────── что показывать значками ─────────
  const nameOf = (m) => m.ref?.name || m.name || "Точка";
  const markerGlyph = (m) => (m.kind === "station" ? ["station", "cop"] : m.kind === "metro" ? ["metro", "metro"] : m.kind === "home" ? ["home", "mine"] : [GLYPH[m.kind] ? m.kind : "flag", o.ringKind(m) === "mine" ? "mine" : o.ringKind(m) === "closed" ? "dim" : "ink"]);
  function put(c, g, x, y) { c.drawImage(g, Math.round(x - g.width / 2), Math.round(y - g.height / 2)); }
  function arrow(c, x, y, a, s) {
    c.save(); c.translate(x, y); c.rotate(-a); c.fillStyle = LIME; c.strokeStyle = "#17181c"; c.lineWidth = s * 0.2; c.lineJoin = "round";
    c.beginPath(); c.moveTo(0, -s * 1.15); c.lineTo(s * 0.85, s * 0.9); c.lineTo(0, s * 0.42); c.lineTo(-s * 0.85, s * 0.9); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  function goal(c, x, y, s, now) { const u = Math.sin(now / 260) * s * 0.12; c.save(); c.translate(x, y + u); c.fillStyle = "#ffd23f"; c.strokeStyle = "#17181c"; c.lineWidth = s * 0.18; c.lineJoin = "round"; c.beginPath(); c.moveTo(0, s * 0.2); c.lineTo(-s * 0.75, -s * 0.85); c.lineTo(0, -s * 0.5); c.lineTo(s * 0.75, -s * 0.85); c.closePath(); c.stroke(); c.fill(); c.restore(); }

  // ───────── большая карта ─────────
  const $ = (s) => document.querySelector(s), box = $("#map"), cv = $("#map-cv"), g = cv.getContext("2d"), card = $("#map-card"), spots = $("#map-spots"), slider = $("#map-z");
  const view = { x: 0, z: 0, k: 0.7 }, KMIN = 0.035, KMAX = 3.2;
  let base = null, at = null, opened = false, raf = 0, baseT = 0, sel = null, W = 0, H = 0, D = 1;
  const kToS = (k) => Math.round((Math.log(k / KMIN) / Math.log(KMAX / KMIN)) * 100), sToK = (s) => KMIN * (KMAX / KMIN) ** (s / 100);
  function size() { D = Math.min(1.75, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * D); cv.height = Math.round(H * D); base = base || document.createElement("canvas"); base.width = Math.round(cv.width * 1.3); base.height = Math.round(cv.height * 1.3); at = null; }
  const NEAR = 0.32;
  async function rebase() {
    if (!opened) return;
    const near = view.k >= NEAR, k = view.k * D, x = view.x, z = view.z;
    if (near) { await G.ensure(x, z, (base.width / k / 2) * 1.05).catch(() => {}); if (!opened || Math.abs(view.k * D - k) > 1e-6) return; }
    const c = base.getContext("2d");
    if (near) paintTiles(c, x, z, k, base.width, base.height); else paintFar(c, x, z, k, base.width, base.height, view.k < 0.12);
    at = { x, z, k }; draw();
  }
  const later = () => { clearTimeout(baseT); baseT = setTimeout(rebase, 140); };
  const sx = (x) => W / 2 + (x - view.x) * view.k, sz = (z) => H / 2 + (z - view.z) * view.k;
  const wx = (px) => view.x + (px - W / 2) / view.k, wz = (py) => view.z + (py - H / 2) / view.k;
  let shown = [];
  function draw() {
    if (!opened) return;
    const k = view.k; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = LAND; g.fillRect(0, 0, cv.width, cv.height);
    if (at) { const r = (k * D) / at.k; g.imageSmoothingEnabled = true; g.drawImage(base, cv.width / 2 + (at.x - view.x) * k * D - (base.width / 2) * r, cv.height / 2 + (at.z - view.z) * k * D - (base.height / 2) * r, base.width * r, base.height * r); }
    g.setTransform(D, 0, 0, D, 0, 0); g.textAlign = "center"; g.textBaseline = "middle";
    // крупные бледные названия районов
    const far = k < 0.12;
    if (!far) for (const [id, x, z] of G.I.districts) {
      const d = DISTRICTS.find((q) => q.id === id); if (!d) continue; const X0 = sx(x), Z0 = sz(z); if (X0 < -300 || X0 > W + 300 || Z0 < -80 || Z0 > H + 80) continue;
      g.font = `italic 800 ${Math.max(26, Math.min(120, 300 * k))}px ${FONT}`; g.fillStyle = "rgba(27,28,32,0.17)"; g.fillText(d.name, X0, Z0);
    }
    // улицы
    if (k > 0.55) {
      g.font = `600 ${k > 1.4 ? 14 : 12}px ${FONT}`; const seen = new Set(); g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,0.92)"; g.fillStyle = "#4b4a47"; g.lineJoin = "round";
      for (const e of G.edgesNear(view.x, view.z, Math.min(900, Math.hypot(W, H) / 2 / k), (e) => e.name && e.len > 70 / k && e.cl <= 9)) {
        const nm = G.STR[e.name]; const q = G.along(e, e.len / 2), px = sx(q.x), py = sz(q.z), key = nm + Math.round(px / 420) + "," + Math.round(py / 420); if (seen.has(key) || px < 20 || py < 60 || px > W - 20 || py > H - 60) continue; seen.add(key);
        g.save(); g.translate(px, py); let a = Math.atan2(q.dz, q.dx); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; g.rotate(a); g.strokeText(nm, 0, 0); g.fillText(nm, 0, 0); g.restore();
      }
    }
    // значки: важные первыми, соседние не налезают друг на друга
    shown = []; const cell = new Set(), px = k > 0.9 ? 24 : k > 0.35 ? 20 : 16;
    const place = (kind, style, x, z, name, sub, force) => {
      const a = sx(x), b = sz(z); if (a < -20 || b < -20 || a > W + 20 || b > H + 20) return; const kx = Math.round(a / (px * 1.15)), ky = Math.round(b / (px * 1.15));
      if (!force && (cell.has(kx + "," + ky) || cell.has(kx + 1 + "," + ky) || cell.has(kx + "," + (ky + 1)))) return; cell.add(kx + "," + ky);
      const im = glyph(kind, Math.round(px * D), style); g.drawImage(im, a - im.width / D / 2, b - im.height / D / 2, im.width / D, im.height / D); shown.push({ x, z, a, b, name, sub });
    };
    place("home", "mine", X.homeMarker.x, X.homeMarker.z, "Твой дом", "Схрон, гардероб, сейф", true);
    for (const s of o.extra()) place(s.kind, s.style || "goal", s.x, s.z, s.name, s.sub, true);
    const rank = { station: 1, market: 2, metro: 3, chop: 4, biz: 5, shop: 6 };
    for (const m of [...X.markers].filter((m) => m.kind !== "home" && (k > 0.12 || m.kind === "metro" || m.kind === "market" || o.ringKind(m) === "mine")).sort((a, b) => (o.ringKind(b) === "mine") - (o.ringKind(a) === "mine") || (rank[a.kind] || 9) - (rank[b.kind] || 9))) {
      const [gk, st] = markerGlyph(m); place(gk, st, m.x, m.z, nameOf(m), SUB[m.kind] || (st === "mine" ? "Твоё" : ""));
    }
    if (k > 0.2) for (const s of o.metro?.() || []) place("metro", "metro", s.x, s.z, s.name, SUB.metro);
    if (k > 0.8) for (const s of X.signs?.nearby(view.x, view.z, Math.hypot(W, H) / 2 / k) || []) { const ct = shopCat(s.kind); if (ct) place(SHOPG[ct] || "shop", "ink", s.x, s.z, s.name, "Можно зайти"); }
    // издалека у района плашка: чей он и сколько там твоих точек
    const plates = [];
    if (far) for (const [id, x, z] of G.I.districts) {
      const d = DISTRICTS.find((q) => q.id === id); if (!d) continue; const X0 = sx(x); let Z0 = sz(z) + 21; if (X0 < -80 || X0 > W + 80 || Z0 < -30 || Z0 > H + 30) continue;
      const gg = gangAt(x, z), mine = X.markers.reduce((a, m) => a + (o.ringKind(m) === "mine" && X.districtAt(m.x, m.z).id === id ? 1 : 0), 0);
      g.font = `800 15px ${FONT}`; const name = o.SHORT[id] || d.name.split(" и ")[0], tw = g.measureText(name).width, w = tw + 12 + (gg ? 16 : 0) + (mine ? 20 : 0), x0 = X0 - w / 2; for (let k = 0; k < 4; k++) { const q = plates.find((p) => x0 < p[0] + p[2] + 3 && x0 + w > p[0] - 3 && Math.abs(Z0 - p[1]) < 22); if (!q) break; Z0 = q[1] + 23; } plates.push([x0, Z0, w]);
      g.fillStyle = "rgba(23,24,28,0.92)"; g.beginPath(); g.roundRect(x0, Z0 - 10, w, 20, 4); g.fill();
      if (gg) { g.save(); g.translate(x0 + 5, Z0 - 7); g.scale(14 / 24, 14 / 24); g.fillStyle = OWNERS[gg].dot; g.fill(P2("skull"), "evenodd"); g.restore(); }
      g.textAlign = "left"; g.fillStyle = "#f4f4f4"; g.fillText(name, x0 + 6 + (gg ? 16 : 0), Z0 + 1); if (mine) { g.fillStyle = LIME; g.fillText("×" + mine, x0 + 10 + (gg ? 16 : 0) + tw, Z0 + 1); } g.textAlign = "center";
    }
    if (sel) { const a = sx(sel.x), b = sz(sel.z); g.strokeStyle = "#17181c"; g.lineWidth = 6; g.beginPath(); g.arc(a, b, px * 0.95, 0, 7); g.stroke(); g.strokeStyle = LIME; g.lineWidth = 3; g.beginPath(); g.arc(a, b, px * 0.95, 0, 7); g.stroke(); }
    const t = o.currentTarget(); if (t) goal(g, sx(t.x), sz(t.z) - px * 0.6, 17, 0);
    arrow(g, sx(P.x), sz(P.z), P.car ? P.dir : X.yaw(), 12);
  }
  const SUB = { station: "Отделение полиции", market: "Стволы, броня, скупка", metro: "Проезд по городу", depot: "Работа курьером", taxi: "Работа и поездки", chop: "Сдать угнанную тачку", house: "Особняк", shop: "Магазин с кассой", valet: "Работа", promo: "Работа", guard: "Работа", watches: "Поддельные часы" };
  const btn = (label, fn, cls = "map-btn") => { const b = document.createElement("button"); b.className = cls; b.textContent = label; b.addEventListener("click", fn); return b; };
  function pick(s) {
    sel = s; card.replaceChildren(); card.hidden = !s; if (!s) { draw(); return; }
    const h = document.createElement("b"), p = document.createElement("span"), d = Math.round(Math.hypot(s.x - P.x, s.z - P.z));
    h.textContent = s.name; p.textContent = [s.sub, d > 950 ? (d / 1000).toFixed(1).replace(".", ",") + " км" : d + " м"].filter(Boolean).join(". ");
    const r = document.createElement("div"); r.className = "map-row"; r.append(btn("Поставить метку", () => { o.setWaypoint({ x: s.x, z: s.z, name: s.name }); close(); }, "map-btn on"), btn("Убрать", () => pick(null)));
    card.append(h, p, r); draw();
  }
  function go(x, z, k) { view.x = x; view.z = z; if (k) view.k = k; slider.value = kToS(view.k); draw(); later(); }
  function nearestTo(kind) { let b = null, bd = 1e12; for (const m of X.markers) if (m.kind === kind) { const d = Math.hypot(m.x - P.x, m.z - P.z); if (d < bd) { bd = d; b = m; } } return b; }
  function open(whole) {
    opened = true; box.hidden = false; X.pause(true); size(); view.x = P.x; view.z = P.z; view.k = whole ? 0.075 : 0.8; if (whole) { const B = o.BOUNDS; if (P.x > B.x0) { view.x = (B.x0 + B.x1) / 2; view.z = (B.z0 + B.z1) / 2; } const a = W / (B.x1 - B.x0), b = H / (B.z1 - B.z0); view.k = Math.max(KMIN, Math.min(Math.max(a, b) * 1.02, Math.min(a, b) * 1.7)); }
    $("#map-title").textContent = X.districtAt(P.x, P.z).name; $("#map-here").textContent = o.here(); pick(null);
    const L = [["Я", P, ""], ["Дом", X.homeMarker, "Схрон, гардероб, сейф"], ...o.extra().filter((s) => s.quick).map((s) => [s.quick, s, s.sub, s.name]), ["Чёрный рынок", nearestTo("market"), SUB.market], ["Отделение", nearestTo("station"), SUB.station], ["Метро", nearestTo("metro"), SUB.metro]];
    spots.replaceChildren(...L.filter((l) => l[1]).map(([n, m, s, nm]) => btn(n, () => { go(m.x, m.z, Math.max(view.k, 0.8)); if (m !== P) pick({ x: m.x, z: m.z, name: nm || (m.ref ? nameOf(m) : n), sub: s }); })));
    slider.value = kToS(view.k); draw(); rebase();
  }
  function close() { if (!opened) return; opened = false; box.hidden = true; X.pause(false); api.resetClock?.(); }
  $("#map-close").addEventListener("click", close); $("#map-addr").addEventListener("click", () => { close(); o.openAddr(); });
  $("#map-in").addEventListener("click", () => zoom(1.5, W / 2, H / 2)); $("#map-out").addEventListener("click", () => zoom(1 / 1.5, W / 2, H / 2));
  slider.addEventListener("input", () => { view.k = sToK(+slider.value); draw(); later(); });
  function zoom(f, px, py) { const x = wx(px), z = wz(py); view.k = Math.max(KMIN, Math.min(KMAX, view.k * f)); view.x = x - (px - W / 2) / view.k; view.z = z - (py - H / 2) / view.k; slider.value = kToS(view.k); draw(); later(); }
  const ptr = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener("pointerdown", (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (ptr.size === 1) moved = 0; pinch = 0; });
  cv.addEventListener("pointermove", (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.hypot(dx, dy);
    const L = [...ptr.values()];
    if (L.length === 2) { const d = Math.hypot(L[0][0] - L[1][0], L[0][1] - L[1][1]); view.x -= dx / 2 / view.k; view.z -= dy / 2 / view.k; if (pinch) zoom(d / pinch, (L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2); pinch = d; moved += 20; }
    else { view.x -= dx / view.k; view.z -= dy / view.k; }
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); later();
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId) || e.type !== "pointerup" || moved > 9) { pinch = 0; return; } pinch = 0;
    let b = null, bd = 26; for (const s of shown) { const d = Math.hypot(s.a - e.clientX, s.b - e.clientY); if (d < bd) { bd = d; b = s; } }
    const x = wx(e.clientX), z = wz(e.clientY); pick(b || { x, z, name: (view.k >= NEAR && G.addrOf(G.buildingAt(x, z, 20))) || X.districtAt(x, z).name, sub: "Точка на карте" });
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
  addEventListener("resize", () => { if (opened) { size(); draw(); rebase(); } });
  addEventListener("keydown", (e) => { if (opened && (["escape", "m"].includes(keyOf(e)))) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);

  return { paintTiles, paintSlow, markerGlyph, glyph, put, arrow, goal, open, close, pick, view, get opened() { return opened; }, LAND, SHOPG, shopCat };
}
