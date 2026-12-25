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

// Гладкие нормали, то же, что computeVertexNormals, но прямо по массивам и с остановками: на сугробах и кузовах three.js тратил до семи миллисекунд за раз
export function* smoothNormals(P, I) {
  const N = new Float32Array(P.length);
  for (let k = 0; k < I.length; k += 3) {
    if (k && k % 45000 === 0) yield "нормали";
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, bx = P[b], by = P[b + 1], bz = P[b + 2], ux = P[c] - bx, uy = P[c + 1] - by, uz = P[c + 2] - bz, vx = P[a] - bx, vy = P[a + 1] - by, vz = P[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
