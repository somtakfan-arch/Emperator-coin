// Не больше n дел сразу. Раньше все картинки города раскрывались в памяти разом, до четырёх гигабайт, и слабый компьютер вставал
export const pool = (n) => {
  let free = n; const q = [];
  return async (fn) => { if (free > 0) free--; else await new Promise((r) => q.push(r)); try { return await fn(); } finally { const r = q.shift(); if (r) r(); else free++; } };
};
