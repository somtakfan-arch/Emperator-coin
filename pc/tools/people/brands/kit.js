// Чем рисуем: холст 100 × 100 на знак, три краски шелкографии (красный, зелёный и синий каналы листа), чёрным вырезаем.
// Настоящий цвет краска получает уже в игре: у белого худи и у чёрного он разный.
export const INK = ["#000", "#f00", "#0f0", "#00f"];

export function kit(g) {
  const TAU = Math.PI * 2;
  const p = (d) => new Path2D(d);
  // залить и обвести: ink 0 вырезает
  const f = (d, ink = 1, rule) => { g.fillStyle = INK[ink]; g.fill(typeof d === "string" ? p(d) : d, rule || "nonzero"); };
  const s = (d, w = 4, ink = 1, o = {}) => { g.save(); g.strokeStyle = INK[ink]; g.lineWidth = w; g.lineCap = o.cap || "round"; g.lineJoin = o.join || "round"; if (o.dash) g.setLineDash(o.dash); g.stroke(typeof d === "string" ? p(d) : d); g.restore(); };
  const c = (x, y, r, ink = 1) => { g.fillStyle = INK[ink]; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const o = (x, y, r, w = 4, ink = 1, a = 0, b = TAU) => { g.save(); g.strokeStyle = INK[ink]; g.lineWidth = w; g.lineCap = "butt"; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); g.restore(); };
  const e = (x, y, rx, ry, ink = 1, rot = 0) => { g.fillStyle = INK[ink]; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
  const r = (x, y, w, h, ink = 1, rad = 0) => { g.fillStyle = INK[ink]; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); };
  const poly = (L, ink = 1) => { g.fillStyle = INK[ink]; g.beginPath(); L.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); };
  const line = (L, w = 4, ink = 1, q = {}) => { g.save(); g.strokeStyle = INK[ink]; g.lineWidth = w; g.lineCap = q.cap || "round"; g.lineJoin = q.join || "round"; g.beginPath(); L.forEach((a, i) => (i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1]))); if (q.close) g.closePath(); g.stroke(); g.restore(); };
  const spin = (n, fn, cx = 50, cy = 50, a0 = 0) => { for (let i = 0; i < n; i++) { g.save(); g.translate(cx, cy); g.rotate(a0 + (i / n) * TAU); g.translate(-cx, -cy); fn(i); g.restore(); } };
  const flip = (fn, cx = 50) => { fn(); g.save(); g.translate(cx * 2, 0); g.scale(-1, 1); fn(); g.restore(); };
  const at = (x, y, k, rot, fn) => { g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(k, k); g.translate(-50, -50); fn(); g.restore(); };
  const star = (x, y, R, n = 5, k = 0.42, ink = 1, a0 = -Math.PI / 2) => { const L = []; for (let i = 0; i < n * 2; i++) { const a = a0 + (i * Math.PI) / n, q = i % 2 ? R * k : R; L.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } poly(L, ink); };
  const ngon = (x, y, R, n, ink = 1, a0 = -Math.PI / 2) => star(x, y, R, n / 2, 1, ink, a0);
  const clip = (d, fn) => { g.save(); if (typeof d === "function") { g.beginPath(); d(g); g.clip(); } else g.clip(p(d)); fn(); g.restore(); };
  // надпись: w — вписать в ширину, h — высота прописной буквы. Возвращает занятую ширину
  const font = (q) => `${q.i ? "italic " : ""}${q.wt || 400} 100px "${q.f}"`;
  function text(str, x, y, q) {
    g.save(); g.font = font(q); g.letterSpacing = (q.ls || 0) * 100 + "px"; const m = g.measureText(str), cap = q.cap || (() => { const b = g.measureText("Н"); return b.actualBoundingBoxAscent; })(); let k = (q.h || 20) / cap; const w0 = m.width - (q.ls || 0) * 100; let sx = 1; if (q.w && w0 * k > q.w) { const need = q.w / (w0 * k); sx = Math.max(need, q.squeeze || 0.8); if (sx > need + 1e-4) { k *= need / sx; } } if (q.fill && q.w) { k = q.w / w0; if (q.h && k * cap > q.h) k = q.h / cap; sx = 1; }
    const W = w0 * k * sx, H = cap * k, ax = q.a === "l" ? 0 : q.a === "r" ? -W : -W / 2; g.translate(x + ax, y + H / 2); if (q.sk) g.transform(1, 0, -q.sk, 1, 0, 0); g.scale(k * sx, k); g.textBaseline = "alphabetic";
    if (q.sh) { g.fillStyle = INK[q.sh[2] ?? 2]; g.fillText(str, q.sh[0] / k, q.sh[1] / k); }
    if (q.out) { g.lineJoin = "round"; g.lineWidth = q.out / k; g.strokeStyle = INK[q.ink ?? 1]; g.strokeText(str, 0, 0); if (q.hol) { g.fillStyle = "#000"; g.fillText(str, 0, 0); } else if (q.in != null) { g.fillStyle = INK[q.in]; g.fillText(str, 0, 0); } }
    else { g.fillStyle = INK[q.ink ?? 1]; g.fillText(str, 0, 0); } g.restore(); return [W, H];
  }
  // надпись по дуге: центр, радиус, середина дуги в градусах (−90 — верх)
  function arc(str, x, y, R, mid, q) {
    g.save(); g.font = font(q); const cap = g.measureText("Н").actualBoundingBoxAscent; let k = (q.h || 10) / cap; const ls = (q.ls || 0) * 100, ch = [...str], W = ch.map((a) => g.measureText(a).width + ls); let tot = W.reduce((a, b) => a + b, 0) - ls; const lim = ((q.span || 300) * Math.PI) / 180 * R; if (tot * k > lim) k = lim / tot; const low = mid > 0, dir = low ? -1 : 1; let a = (mid * Math.PI) / 180 - (dir * tot * k) / R / 2;
    g.fillStyle = INK[q.ink ?? 1]; g.textBaseline = "alphabetic"; g.textAlign = "center"; for (let i = 0; i < ch.length; i++) { const w = (W[i] - ls) * k, t = a + (dir * w) / 2 / R; g.save(); g.translate(x + Math.cos(t) * R, y + Math.sin(t) * R); g.rotate(t + (dir * Math.PI) / 2); g.translate(0, low ? cap * k : 0); g.scale(k, k); if (q.out) { g.lineWidth = q.out / k; g.strokeStyle = INK[q.ink ?? 1]; g.strokeText(ch[i], 0, 0); } else g.fillText(ch[i], 0, 0); g.restore(); a += (dir * W[i] * k) / R; } g.restore();
  }
  return { g, f, s, c, o, e, r, poly, line, spin, flip, at, star, ngon, clip, text, arc, TAU };
}

// случайности по номеру: один и тот же лист каждый раз
export function dice(n) { let h = (n * 2654435761) >>> 0; return () => { h = (h + 0x6d2b79f5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
