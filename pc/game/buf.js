// Растущий массив чисел. Пишет сразу в типизированный массив и живёт долго: reset() вместо нового массива,
// take() отдаёт копию ровно по размеру. Обычные массивы на каждом квартале давали сотни мегабайт мусора и рывки.
export class Buf {
  constructor(Type = Float32Array, size = 768) { this.a = new Type(size); this.n = 0; }
  room(k) { if (this.n + k <= this.a.length) return this.a; const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); return (this.a = b); }
  push2(x, y) { const a = this.room(2), n = this.n; a[n] = x; a[n + 1] = y; this.n = n + 2; }
  push3(x, y, z) { const a = this.room(3), n = this.n; a[n] = x; a[n + 1] = y; a[n + 2] = z; this.n = n + 3; }
  push4(v) { const a = this.room(4), n = this.n; a[n] = v[0]; a[n + 1] = v[1]; a[n + 2] = v[2]; a[n + 3] = v[3]; this.n = n + 4; }
  // выбросить записи из набора, k чисел на запись
  strip(hit, k) { const a = this.a, m = this.n / k; let w = 0; for (let i = 0; i < m; i++) if (!hit.has(i)) { if (w !== i) a.copyWithin(w * k, i * k, i * k + k); w++; } this.n = w * k; }
  reset() { this.n = 0; }
  take() { return this.a.slice(0, this.n); }
}
