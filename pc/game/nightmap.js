// Карта ночного света. Настоящих ламп видеокарта потянет штук шесть, а фонарей и вывесок в районе сотни. Поэтому их свет
// заранее складываем в картинку сверху, метр на точку, и каждый материал берёт из неё свет своего места: асфальт, стены, люди, тачки.
// До шейдеров она доезжает как «картинка прожектора» фар: three.js сам раздаёт её всем материалам (см. light.js).
//
// createNightMap(THREE, spot) → { update(P, k, sources) }: k — насколько ночь, sources() отдаёт [x, z, r, g, b, высота, радиус]
export function createNightMap(THREE, spot) {
  const N = 256, M = N, tex = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.UnsignedByteType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  spot.map = tex; spot.shadow.updateMatrices = () => {}; const mat = spot.shadow.matrix; let cx = 1e9, cz = 0, job = null, k0 = -1, age = 0;
  const place = (x, z, k) => mat.set(1 / M, 0, 0, 0.5 - x / M, 0, 0, 1 / M, 0.5 - z / M, 0, 1, 0, 0, 0, 0, 0, k); place(0, 0, 0);
  function begin(P, list) { job = { x: Math.round(P.x / 8) * 8, z: Math.round(P.z / 8) * 8, F: new Float32Array(N * N * 3), L: list, i: 0 }; }
  // по нескольку десятков ламп за кадр, готовую карту меняем целиком
  function work(ms) {
    const J = job, t0 = performance.now(), ox = J.x - M / 2, oz = J.z - M / 2;
    while (J.i < J.L.length) {
      const [x, z, r, g, b, h, R] = J.L[J.i++], x0 = Math.max(0, Math.floor(x - R - ox)), x1 = Math.min(N - 1, Math.ceil(x + R - ox)), z0 = Math.max(0, Math.floor(z - R - oz)), z1 = Math.min(N - 1, Math.ceil(z + R - oz)), h2 = h * h, top = h * h * h;
      for (let j = z0; j <= z1; j++) { const dz = j + 0.5 + oz - z; for (let i = x0; i <= x1; i++) { const dx = i + 0.5 + ox - x, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; const q = h2 + d2, e = (1 - d2 / (R * R)) ** 2 * (top / (q * Math.sqrt(q))), o = (j * N + i) * 3; J.F[o] += r * e; J.F[o + 1] += g * e; J.F[o + 2] += b * e; } }
      if (performance.now() - t0 > ms) return;
    }
    const D = tex.image.data; for (let i = 0, o = 0, q = 0; i < N * N; i++, o += 4, q += 3) { D[o] = Math.min(255, Math.sqrt(J.F[q] / 4) * 255); D[o + 1] = Math.min(255, Math.sqrt(J.F[q + 1] / 4) * 255); D[o + 2] = Math.min(255, Math.sqrt(J.F[q + 2] / 4) * 255); }
    tex.needsUpdate = true; cx = J.x; cz = J.z; job = null; age = 0;
  }
  function update(P, k, sources) {
    if (k < 0.02) { if (k0 !== 0) { place(0, 0, 0); k0 = 0; } return; } const far = Math.hypot(P.x - cx, P.z - cz); age++;
    if (!job && (far > 22 || age > 900)) begin(P, sources(P, M / 2 + 18)); if (job) work(cx > 1e8 || far > 90 ? 40 : 1.2);
    k0 = k; if (cx < 1e8) place(cx, cz, k);
  }
  return { update, tex, mat, refresh() { age = Math.max(age, cx > 1e8 ? 1e6 : 880); } /* район достроился: пересчитать через треть секунды */ };
}
