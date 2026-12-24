// Уменьшенные копии для картинок с дырками (ветки, хвоя). Обычное сжатие размывает тонкие ветки, и издали дерево лысеет.
// Здесь на каждом уровне поднимаем непрозрачность так, чтобы доля видимых точек осталась такой же, как вблизи. Отдельно для каждой ячейки атласа.
export function coverMips(src, W, H, thr = 0.38, cells = 2, thin = 0.09) { // thin — насколько прозрачнее крона становится с каждым уровнем
  const out = [{ data: src, width: W, height: H }], T = thr * 255, want = [], hist = new Uint32Array(256);
  const cell = (d, w, h, c, step, f) => { const cw = Math.floor(w / cells), ch = Math.floor(h / cells), x0 = (c % cells) * cw, y0 = Math.floor(c / cells) * ch; for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) f(y * w + x); return cw * ch; };
  for (let c = 0; c < cells * cells; c++) { let n = 0; const all = cell(src, W, H, c, 1, (i) => { if (src[i * 4 + 3] > T) n++; }); want.push(n / all); }
  let w = W, h = H, prev = new Float32Array(W * H * 4); for (let i = 0; i < W * H; i++) { const a = src[i * 4 + 3] / 255; prev[i * 4] = src[i * 4] * a; prev[i * 4 + 1] = src[i * 4 + 1] * a; prev[i * 4 + 2] = src[i * 4 + 2] * a; prev[i * 4 + 3] = a; }
  const k = want.map(() => 1); let lvl = 0;
  while (w > 1 || h > 1) {
    lvl++;
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), cur = new Float32Array(nw * nh * 4), D = new Uint8Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const a = (y * 2 * w + x * 2) * 4, b = a + (w > 1 ? 4 : 0), c = a + (h > 1 ? w * 4 : 0), e = c + (w > 1 ? 4 : 0), o = (y * nw + x) * 4; for (let q = 0; q < 4; q++) cur[o + q] = (prev[a + q] + prev[b + q] + prev[c + q] + prev[e + q]) / 4; }
    if (nw >= cells * 4) for (let c = 0; c < want.length; c++) { hist.fill(0); const all = cell(cur, nw, nh, c, 1, (i) => { hist[Math.min(255, Math.round(cur[i * 4 + 3] * 255))]++; }); let left = want[c] * Math.max(0.45, 1 - thin * lvl) * all, v = 255; while (v > 1 && (left -= hist[v]) > 0) v--; k[c] = Math.max(1, Math.min(9, T / v)); }
    const half = Math.max(1, Math.floor(nw / cells)), halfH = Math.max(1, Math.floor(nh / cells));
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const o = (y * nw + x) * 4, a = cur[o + 3], c = Math.min(cells - 1, Math.floor(y / halfH)) * cells + Math.min(cells - 1, Math.floor(x / half)); if (a > 1e-4) { D[o] = cur[o] / a; D[o + 1] = cur[o + 1] / a; D[o + 2] = cur[o + 2] / a; } D[o + 3] = Math.min(255, a * k[c] * 255); }
    out.push({ data: D, width: nw, height: nh }); prev = cur; w = nw; h = nh;
  }
  return out;
}
