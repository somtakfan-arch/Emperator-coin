// Подстройка под видеокарту. Меряем, сколько миллисекунд карта правда тратит на кадр (таймер самой карты, не счётчик кадров),
// и двигаем чёткость так, чтобы хватало на 60 кадров. Не хватает и на самой низкой чёткости: ставим графику проще.
export const BUDGET = 14; // мс на кадр: 60 кадров с небольшим запасом
export function createTuner(gl) {
  const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2"), free = [], busy = []; let on = null, ms = 0, n = 0, skip = 0;
  function begin() { if (!ext || on || busy.length > 6) return; on = free.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, on); }
  function end() {
    if (on) { gl.endQuery(ext.TIME_ELAPSED_EXT); busy.push(on); on = null; }
    while (busy.length && gl.getQueryParameter(busy[0], gl.QUERY_RESULT_AVAILABLE)) { const q = busy.shift(), v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, bad = gl.getParameter(ext.GPU_DISJOINT_EXT); free.push(q); if (bad || v <= 0 || v > 900) continue; if (skip > 0) { skip--; continue; } ms = n ? ms + (v - ms) * (n < 6 ? 0.4 : 0.12) : v; n++; }
  }
  // после смены чёткости первые кадры не в счёт
  function reset() { ms = 0; n = 0; skip = 4; }
  return { begin, end, reset, get ok() { return !!ext && n > 7; }, get ms() { return ms; }, get has() { return !!ext; } };
}
// что делать дальше: { k } новая чёткость, { lower: true } графику проще, null ничего
export function decide(ms, k, min = 0.6) {
  if (ms > BUDGET * 1.12) { const q = Math.max(min, k * Math.sqrt((BUDGET * 0.93) / ms)); if (k - q > 0.04) return { k: q }; if (ms > BUDGET * 1.3 && k <= min + 0.05) return { lower: true }; }
  else if (ms < BUDGET * 0.66 && k < 1) { const q = Math.min(1, k * Math.sqrt((BUDGET * 0.86) / Math.max(1, ms))); if (q - k > 0.05) return { k: q }; }
  return null;
}
