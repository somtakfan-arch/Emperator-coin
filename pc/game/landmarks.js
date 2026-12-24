// Главные места Москвы, которых нет в карте как форм: купола Василия Блаженного, рубиновые звёзды и куранты, надпись на Мавзолее, краны на стройках.
import { inPoly, KIND } from "./geo.js";
// краска, которая ночью чуть светится сама: прожекторы достают до самых глав
export const litMat = (THREE, TX, o, k = 0.3) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.customProgramCacheKey = () => "lit" + k; m.onBeforeCompile = (sh) => { sh.uniforms.uNight = TX.U.uNight; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNight;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.80, 0.56) * uNight * ${k.toFixed(2)};`); }; return m; };

export function createLandmarks(THREE, G, TX, scene, hour) {
  const root = new THREE.Group(); scene.add(root);
  const lin = (c) => { const v = new THREE.Color(c); return [v.r, v.g, v.b]; };
  const lit = (o, k = 0.3) => litMat(THREE, TX, o, k);
  const paint = lit({ roughness: 0.42, metalness: 0.05 }), gilt = lit({ roughness: 0.24, metalness: 0.85 }, 0.42);
  const Buf = () => { const g = { p: [], n: [], c: [] }; g.tri = (a, b, d, c, na, nb, nd) => { if (!na) { const x = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), y = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), z = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), l = Math.hypot(x, y, z) || 1; na = nb = nd = [x / l, y / l, z / l]; } g.p.push(...a, ...b, ...d); g.n.push(...na, ...nb, ...nd); g.c.push(...c, ...c, ...c); }; g.mesh = (m) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(g.p, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(g.n, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(g.c, 3)); q.computeBoundingSphere(); const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; return o; }; return g; };

  // ───────── купола Василия Блаженного ─────────
  // профиль снят с ярусов карты: луковица шире барабана и тянется в тонкую шею
  const PR = [[0, 0.73], [0.05, 0.80], [0.10, 0.885], [0.15, 0.945], [0.20, 0.985], [0.27, 1], [0.33, 0.98], [0.38, 0.94], [0.43, 0.875], [0.48, 0.80], [0.53, 0.72], [0.58, 0.63], [0.64, 0.53], [0.70, 0.43], [0.76, 0.335], [0.82, 0.255], [0.88, 0.185], [0.94, 0.13], [1, 0.09]];
  const prof = (t) => { let k = 1; while (k < PR.length - 1 && PR[k][0] < t) k++; const [a, r0] = PR[k - 1], [b, r1] = PR[k], u = Math.max(0, Math.min(1, (t - a) / (b - a))); return r0 + (r1 - r0) * u; };
  const tri = (x) => Math.abs(((x % 1) + 1) % 1 - 0.5) * 2;
  // рёбра: ровные, винтом или зигзагом. Каждое выпуклое, цвета идут через одно
  function ribs(g, o) {
    const N = o.n * 2, C = 4, T = o.rows || 30, tw = o.zig ? (t) => (tri(t * o.zig) - 0.5) * o.twist : (t) => t * o.twist, P = (k, u, t) => { const a = ((k + u) / N) * Math.PI * 2 + tw(t), r = o.r * prof(t) * (1 + o.bulge * (Math.sin(u * Math.PI) - 0.6)); return [o.x + Math.cos(a) * r, o.y + t * o.h, o.z + Math.sin(a) * r]; };
    const nor = (k, u, t) => { const e = 0.02, a = P(k, Math.min(1, u + e), t), b = P(k, Math.max(0, u - e), t), c = P(k, u, Math.min(1, t + e)), d = P(k, u, Math.max(0, t - e)), x1 = a[0] - b[0], y1 = a[1] - b[1], z1 = a[2] - b[2], x2 = c[0] - d[0], y2 = c[1] - d[1], z2 = c[2] - d[2], x = y2 * z1 - z2 * y1, y = z2 * x1 - x2 * z1, z = x2 * y1 - y2 * x1, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    for (let k = 0; k < N; k++) { const c = o.c[k % o.c.length]; for (let i = 0; i < C; i++) for (let j = 0; j < T; j++) { const u0 = i / C, u1 = (i + 1) / C, t0 = j / T, t1 = (j + 1) / T, A = P(k, u0, t0), B = P(k, u1, t0), D = P(k, u1, t1), E = P(k, u0, t1), a = nor(k, u0, t0), b = nor(k, u1, t0), d = nor(k, u1, t1), e = nor(k, u0, t1); g.tri(A, D, B, c, a, d, b); g.tri(A, E, D, c, a, e, d); } }
  }
  // волны поясами: зубцы идут по кругу, цвета через пояс
  function waves(g, o) {
    const n = o.n * 4, M = o.rows, z = (i) => (0.5 - tri(i / 4)) * o.amp, P = (i, s, up) => { const a = (i / n) * Math.PI * 2, t = Math.max(0, Math.min(1, (s + z(i)) / M)), r = o.r * prof(t) * (1 + up); return [o.x + Math.cos(a) * r, o.y + t * o.h, o.z + Math.sin(a) * r]; };
    for (let j = -1; j <= M; j++) { const c = o.c[((j % o.c.length) + o.c.length) % o.c.length]; for (let i = 0; i < n; i++) for (const [s0, s1, u0, u1] of [[j, j + 0.5, -0.012, 0.014], [j + 0.5, j + 1, 0.014, -0.012]]) { const A = P(i, s0, u0), B = P(i + 1, s0, u0), D = P(i + 1, s1, u1), E = P(i, s1, u1); if (E[1] - A[1] < 1e-4 && D[1] - B[1] < 1e-4) continue; g.tri(A, D, B, c); g.tri(A, E, D, c); } }
  }
  // ромбы: пирамидки или сетка из рёбер
  function scales(g, o) {
    const da = Math.PI / o.n, P = (a, t, up = 0) => { const r = o.r * prof(t) + up * o.r; return [o.x + Math.cos(a) * r, o.y + t * o.h, o.z + Math.sin(a) * r]; }; const T = [0]; while (T[T.length - 1] < 1) { const t = T[T.length - 1]; T.push(t + Math.max(0.016, (o.r * prof(Math.min(1, t + 0.03)) * da * o.tall) / o.h)); }
    for (let j = 0; j + 2 < T.length; j++) for (let i = 0; i < o.n; i++) {
      const a = (i * 2 + (j & 1)) * da, t0 = T[j], t1 = T[j + 1], t2 = Math.min(1, T[j + 2]), c = o.c[(o.spiral ? i + (j >> 1) : j) % o.c.length], Q = [P(a, t0), P(a + da, t1), P(a, t2), P(a - da, t1)], sz = da * prof(t1);
      if (o.net) { const c1 = o.net, M = (x) => [a + (x[0] - a) * 0.72, t1 + (x[1] - t1) * 0.72], K = [[a, t0], [a + da, t1], [a, t2], [a - da, t1]], I = K.map((k) => P(...M(k), -0.004)), R = K.map((k) => P(k[0], k[1], 0.012)); for (let q = 0; q < 4; q++) { const n = (q + 1) % 4; g.tri(R[q], I[n], R[n], c1); g.tri(R[q], I[q], I[n], c1); } g.tri(I[0], I[2], I[1], c); g.tri(I[0], I[3], I[2], c); }
      else { const top = P(a, t1 - (t2 - t0) * 0.08, sz * o.up); for (let q = 0; q < 4; q++) g.tri(Q[q], top, Q[(q + 1) % 4], q === 0 || q === 3 ? c.map((v) => v * 0.8) : c); }
    }
  }
  const lathe = (g, x, z, L, c, S = 20) => { for (let k = 0; k + 1 < L.length; k++) for (let i = 0; i < S; i++) { const a = (i / S) * Math.PI * 2, b = ((i + 1) / S) * Math.PI * 2, [r0, y0] = L[k], [r1, y1] = L[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, V = (r, y, q) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r], N = (q) => [Math.cos(q) * nr, ny, Math.sin(q) * nr]; g.tri(V(r0, y0, a), V(r1, y1, b), V(r0, y0, b), c, N(a), N(b), N(b)); g.tri(V(r0, y0, a), V(r1, y1, a), V(r1, y1, b), c, N(a), N(a), N(b)); } };
  const box = (g, x, y, z, w, h, d, c, tilt = 0, ry = 0) => { const cs = Math.cos(ry), sn = Math.sin(ry), V = (a, b, e) => { const X = (a * w) / 2, Y = (b * h) / 2 - a * tilt, Z = (e * d) / 2; return [x + X * cs - Z * sn, y + Y, z + X * sn + Z * cs]; }; for (const [p, q, r, s] of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) { g.tri(V(...p), V(...q), V(...r), c); g.tri(V(...p), V(...r), V(...s), c); } };
  const GOLD = lin("#e2b34a");
  function cross(g, x, y, z, h) { const r = h * 0.09, w = h * 0.045, ry = -0.75; lathe(g, x, z, [[0.01, y - r * 0.4], [r * 0.8, y + r * 0.1], [r, y + r * 0.6], [r * 0.8, y + r * 1.2], [0.01, y + r * 1.7]], GOLD, 12); box(g, x, y + r + h / 2, z, w, h, w, GOLD, 0, ry); box(g, x, y + r + h * 0.68, z, h * 0.52, w, w, GOLD, 0, ry); box(g, x, y + r + h * 0.84, z, h * 0.24, w, w, GOLD, 0, ry); box(g, x, y + r + h * 0.36, z, h * 0.28, w, w, GOLD, h * 0.045, ry); }
  const [BX, BZ] = G.fromLatLon(55.75252, 37.62312), basil = new THREE.Group(); root.add(basil);
  {
    const g = Buf(), au = Buf(), C = (...a) => a.map(lin), D = [
      // север, к площади: бело-синие полосы
      [-9.3, -8.3, 26.9, 10.4, 4.8, "ribs", { n: 13, twist: 0.35, bulge: 0.09, c: C("#e9ebea", "#2c62a6") }],
      // восток: крученые зелёные и кремовые валики
      [9.3, -2.6, 26.9, 10.4, 4.8, "ribs", { n: 8, twist: 1.5, bulge: 0.13, rows: 40, c: C("#dccf9a", "#3f8a45") }],
      // запад: красно-зелёные пирамидки
      [-16.6, 10.8, 28.9, 10.4, 4.55, "scales", { n: 21, tall: 0.95, up: 0.85, spiral: 1, c: C("#a83a35", "#2f6b52") }],
      // юг: красно-белые волны поясами
      [3.0, 16.3, 26.9, 10.4, 4.8, "waves", { n: 20, rows: 30, amp: 1.5, c: C("#efeae0", "#c02f3a") }],
      // малые главы между большими
      [-14.4, 1.2, 20.9, 6.3, 3.1, "scales", { n: 14, tall: 1.15, net: lin("#2f7a56"), c: C("#dcae3c") }],
      [0.7, -6.6, 20.9, 6.3, 3.1, "ribs", { n: 13, twist: -1.5, bulge: 0.08, rows: 34, c: C("#2d5f5e", "#8a4a3c") }],
      [7.6, 6.6, 20.9, 6.3, 3.1, "ribs", { n: 15, twist: 1.35, bulge: 0.08, rows: 34, c: C("#2f7a4a", "#b9a044") }],
      [-7.6, 14.3, 20.9, 6.3, 3.1, "scales", { n: 18, tall: 0.95, up: 0.8, spiral: 0, c: C("#e0a92e", "#d59b26") }],
      // придел самого Василия Блаженного
      [7.6, -10.3, 14.0, 5.4, 2.78, "scales", { n: 15, tall: 1, up: 0.7, spiral: 1, c: C("#2f7352", "#cfa23d") }]];
    for (const [x, z, y, h, r, f, o] of D) {
      const q = { ...o, x: BX + x, z: BZ + z, y, h, r }; ({ ribs, waves, scales })[f](g, q);
      lathe(au, q.x, q.z, [[r * 0.70, y - 0.5], [r * 0.80, y - 0.42], [r * 0.80, y - 0.05], [r * 0.74, y + 0.06]], GOLD, 24); // золотой подзор под главой
      lathe(au, q.x, q.z, [[r * 0.16, y + h * 0.90], [r * 0.10, y + h * 0.97], [r * 0.055, y + h + r * 0.24], [0.02, y + h + r * 0.3]], GOLD, 14); cross(au, q.x, y + h + r * 0.24, q.z, r * 0.82);
    }
    const [x, z] = [BX - 3.6, BZ + 3.8]; lathe(au, x, z, [[1.1, 56.0], [1.32, 56.4], [1.62, 57.2], [1.66, 57.8], [1.5, 58.5], [1.1, 59.2], [0.66, 59.9], [0.32, 60.6], [0.14, 61.4], [0.05, 62.2]], GOLD, 24); lathe(au, x, z, [[1.3, 55.5], [1.42, 55.6], [1.42, 56.1], [1.1, 56.2]], GOLD, 24); cross(au, x, 62.0, z, 3.1);
    const [tx, tz] = [BX + 23.5, BZ + 7.3]; lathe(au, tx, tz, [[0.5, 31.6], [0.86, 32.1], [0.9, 32.6], [0.66, 33.2], [0.3, 33.8], [0.06, 34.5]], GOLD, 16); cross(au, tx, 34.3, tz, 1.7);
    basil.add(g.mesh(paint), au.mesh(gilt));
  }

  // ───────── звёзды и куранты ─────────
  const ruby = new THREE.MeshPhysicalMaterial({ color: "#b0101c", emissive: "#ff1a22", emissiveIntensity: 0.35, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 }), stars = new THREE.Group(); root.add(stars);
  const starGeo = (R, d) => { const g = Buf(), P = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + Math.PI / 2, r = k & 1 ? R * 0.42 : R; P.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } for (let k = 0; k < 10; k++) { const a = P[k], b = P[(k + 1) % 10]; g.tri([0, 0, d], a, b, [1, 1, 1]); g.tri([0, 0, -d], b, a, [1, 1, 1]); } return g; };
  const sGold = starGeo(1.86, 0.34).mesh(new THREE.MeshStandardMaterial({ color: "#d9a942", metalness: 0.9, roughness: 0.25 })), sRed = starGeo(1.62, 0.44).mesh(ruby), stem = (() => { const g = Buf(); lathe(g, 0, 0, [[0.2, -3.4], [0.16, -2.6], [0.34, -2.35], [0.34, -2.1], [0.12, -1.85], [0.1, -1.2]], GOLD, 12); return g.mesh(gilt); })();
  for (const [x, y, z, ry] of [[241.2, 70.0, -57.2, -0.83], [17.1, 73.0, -277.8, -0.35], [-181.5, 83.0, -29.8, 0.9], [-311.5, 55.0, 346.2, 0.6], [-244.0, 60.7, 435.7, 0.2]]) { const s = new THREE.Group(); for (const m of [sGold, sRed, stem]) { const q = m.clone(); q.castShadow = false; s.add(q); } s.position.set(x, y, z); s.rotation.y = ry; stars.add(s); }
  // золотые звёзды на шпилях высоток: Котельническая, Красные Ворота, «Ленинградская» (верх у них достроен в tools/map/fix.py)
  const spires = [[1584.7, 173.4, 547.0, 0.9], [1987.0, 135.4, -1942.9, 0.41], [2132.4, 133.4, -2452.8, -0.48]].map(([x, y, z, ry]) => { const s = new THREE.Group(), q = sGold.clone(), ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.13, 6, 28, Math.PI * 1.5).rotateZ(-Math.PI * 0.25 - Math.PI / 2 + Math.PI), sGold.material); q.castShadow = false; s.add(q, ring); s.scale.setScalar(1.25); s.position.set(x, y, z); s.rotation.y = ry; root.add(s); return s; });
  // циферблаты Спасской башни: римские цифры, стрелки идут по времени игры
  const dial = (() => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#0b0b0d"; g.beginPath(); g.arc(256, 256, 254, 0, 7); g.fill(); g.strokeStyle = "#d9a942"; g.lineWidth = 15; g.beginPath(); g.arc(256, 256, 245, 0, 7); g.stroke(); g.lineWidth = 5; g.beginPath(); g.arc(256, 256, 214, 0, 7); g.stroke(); g.beginPath(); g.arc(256, 256, 138, 0, 7); g.stroke(); g.fillStyle = "#e2b34a"; for (let k = 0; k < 60; k++) { g.save(); g.translate(256, 256); g.rotate((k / 60) * Math.PI * 2); g.fillRect(k % 5 ? -2 : -4, -235, k % 5 ? 4 : 8, 16); g.restore(); } g.font = "700 62px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "middle"; ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((s, k) => { g.save(); g.translate(256, 256); g.rotate((k / 12) * Math.PI * 2); g.scale(0.78, 1); g.fillText(s, 0, -176); g.restore(); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const face = new THREE.MeshStandardMaterial({ map: dial, emissiveMap: dial, emissive: "#ffd9a0", emissiveIntensity: 0, roughness: 0.5 }), handM = new THREE.MeshStandardMaterial({ color: "#e2b34a", metalness: 0.7, roughness: 0.3, emissive: "#8a6420", emissiveIntensity: 0 }), hands = [], clock = new THREE.Group(); root.add(clock);
  const rim = Buf(); { const S = 48; for (let i = 0; i < S; i++) { const a = (i / S) * Math.PI * 2, b = ((i + 1) / S) * Math.PI * 2, V = (r, q, d) => [Math.cos(q) * r, Math.sin(q) * r, d]; rim.tri(V(3.02, a, 0.05), V(3.02, b, 0.05), V(3.22, b, 0.16), GOLD); rim.tri(V(3.02, a, 0.05), V(3.22, b, 0.16), V(3.22, a, 0.16), GOLD); rim.tri(V(3.22, a, 0.16), V(3.22, b, 0.16), V(3.34, b, -0.4), GOLD); rim.tri(V(3.22, a, 0.16), V(3.34, b, -0.4), V(3.34, a, -0.4), GOLD); } }
  const rimM = rim.mesh(gilt), hand = (L, w) => { const s = new THREE.Shape(); s.moveTo(-w * 0.5, -L * 0.22); s.lineTo(w * 0.5, -L * 0.22); s.lineTo(w * 0.7, L * 0.55); s.lineTo(0, L); s.lineTo(-w * 0.7, L * 0.55); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }); }, hH = hand(1.95, 0.3), hM = hand(2.75, 0.2);
  for (let k = 0; k < 4; k++) {
    const c = [[235.7, -56.8], [241.6, -51.4], [247.0, -57.3], [241.1, -62.7]], a = c[k], b = c[(k + 1) % 4], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let nx = mx - 241.35, nz = mz + 57.05; const l = Math.hypot(nx, nz); nx /= l; nz /= l; const g = new THREE.Group(); g.position.set(mx + nx * 0.56, 38.0, mz + nz * 0.56); g.rotation.y = Math.atan2(nx, nz);
    const f = new THREE.Mesh(new THREE.CircleGeometry(3.06, 48), face), h = new THREE.Mesh(hH, handM), m = new THREE.Mesh(hM, handM); f.position.z = 0.04; h.position.z = 0.1; m.position.z = 0.17; f.receiveShadow = true; g.add(rimM.clone(), f, h, m); clock.add(g); hands.push([h, m]);
  }

  // ───────── Царская башня: шатёр на четырёх столбах-кувшинах поверх стены ─────────
  { const g = Buf(), au = Buf(), B = lin("#b9654f"), W = lin("#ece6da"), T = lin("#2f7a5c"), x = 253.3, z = -26.8, ry = 0.74, cs = Math.cos(ry), sn = Math.sin(ry), at = (a, b) => [x + a * cs - b * sn, z + a * sn + b * cs];
    box(g, x, 4.7, z, 4.9, 9.4, 4.9, B, 0, ry); box(g, x, 9.55, z, 5.3, 0.4, 5.3, W, 0, ry); for (const [a, b] of [[-1.85, -1.85], [1.85, -1.85], [1.85, 1.85], [-1.85, 1.85]]) { const [px, pz] = at(a, b); lathe(g, px, pz, [[0.42, 9.7], [0.42, 9.95], [0.28, 10.05], [0.50, 10.7], [0.52, 11.1], [0.3, 11.7], [0.3, 11.8], [0.46, 11.95], [0.46, 12.2]], B, 14); }
    for (const [a, b, r] of [[0, -1.85, 0], [0, 1.85, 0], [-1.85, 0, 1], [1.85, 0, 1]]) { const [px, pz] = at(a, b); box(g, px, 12.35, pz, 3.8, 0.5, 0.6, B, 0, ry + (r ? Math.PI / 2 : 0)); } box(g, x, 12.75, z, 5.1, 0.35, 5.1, W, 0, ry);
    const S = 8; for (let k = 0; k < S; k++) { const a = (k / S) * Math.PI * 2 + ry + 0.39, b = ((k + 1) / S) * Math.PI * 2 + ry + 0.39, V = (r, y, q) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r]; g.tri(V(2.6, 12.9, a), V(1.5, 14.6, b), V(2.6, 12.9, b), T); g.tri(V(2.6, 12.9, a), V(1.5, 14.6, a), V(1.5, 14.6, b), T); g.tri(V(1.5, 14.6, a), V(0.08, 18.2, b), V(1.5, 14.6, b), T); g.tri(V(1.5, 14.6, a), V(0.08, 18.2, a), V(0.08, 18.2, b), T); }
    lathe(au, x, z, [[0.07, 18.1], [0.2, 18.3], [0.2, 18.5], [0.05, 18.7], [0.04, 20.0]], GOLD, 10); box(au, ...((p) => [p[0], 19.6, p[1]])(at(0.5, 0)), 0.95, 0.55, 0.04, GOLD, 0, ry); root.add(g.mesh(paint), au.mesh(gilt)); }

  // ───────── Мавзолей: надпись над входом ─────────
  { const c = document.createElement("canvas"); c.width = 1024; c.height = 160; const g = c.getContext("2d"); g.fillStyle = "#1b191b"; g.fillRect(0, 0, 1024, 160); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${90 + Math.random() * 70 | 0},${110 + Math.random() * 90 | 0},${Math.random() * 0.22})`; g.fillRect(Math.random() * 1024, Math.random() * 160, 1 + Math.random() * 5, 1 + Math.random() * 3); } g.fillStyle = "#a5392f"; g.font = "700 118px Arial, 'Liberation Sans', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; "ЛЕНИН".split("").forEach((s, i) => g.fillText(s, 512 + (i - 2) * 122, 86)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const a = [148.4, -200.6], b = [159.3, -190.8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = 0.669, nz = -0.743, m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.18), new THREE.MeshStandardMaterial({ map: t, roughness: 0.18, metalness: 0.05, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0 })); m.position.set((a[0] + b[0]) / 2 + nx * 0.03, 3.9, (a[1] + b[1]) / 2 + nz * 0.03); m.rotation.y = Math.atan2(nx, nz); m.receiveShadow = true; root.add(m); root.userData.lenin = m; }

  // ───────── башенные краны на больших стройках ─────────
  const craneM = new THREE.MeshStandardMaterial({ color: "#d9a03a", roughness: 0.6, metalness: 0.2 }), cranes = new Map(), lamp = new THREE.MeshBasicMaterial({ color: "#ff2a1a" });
  function crane(x, z, h, ry) {
    const g = Buf(), c = [1, 1, 1], bar = (a, b, w) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map((v) => v / l), s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let p = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; const pl = Math.hypot(...p); p = p.map((v) => (v / pl) * w); const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]], K = [p, q, p.map((v) => -v), q.map((v) => -v)]; for (let k = 0; k < 4; k++) { const m = K[k], n = K[(k + 1) % 4], A = a.map((v, i) => v + m[i]), B = a.map((v, i) => v + n[i]), C = b.map((v, i) => v + n[i]), D = b.map((v, i) => v + m[i]); g.tri(A, C, B, c); g.tri(A, D, C, c); } };
    const W = 0.85, S = [[-W, -W], [W, -W], [W, W], [-W, W]]; for (let y = 0; y < h; y += 2.4) S.forEach((s, k) => { const n = S[(k + 1) % 4], y1 = Math.min(h, y + 2.4); bar([s[0], y, s[1]], [s[0], y1, s[1]], 0.09); bar([s[0], y1, s[1]], [n[0], y1, n[1]], 0.045); (Math.round(y / 2.4) & 1 ? bar([s[0], y, s[1]], [n[0], y1, n[1]], 0.045) : bar([n[0], y, n[1]], [s[0], y1, s[1]], 0.045)); });
    const J = 42, B = -13; for (let q = B; q < J; q += 2.2) { const e = Math.min(J, q + 2.2), U = (a) => [a, h + 1.5, 0], L1 = (a) => [a, h + 0.2, -0.7], L2 = (a) => [a, h + 0.2, 0.7]; bar(U(q), U(e), 0.07); bar(L1(q), L1(e), 0.07); bar(L2(q), L2(e), 0.07); bar(L1(q), U((q + e) / 2), 0.04); bar(L2(q), U((q + e) / 2), 0.04); bar(U((q + e) / 2), L1(e), 0.04); bar(U((q + e) / 2), L2(e), 0.04); bar(L1(q), L2(q), 0.04); }
    bar([0, h, 0], [0, h + 8, 0], 0.22); bar([0, h + 8, 0], [J * 0.7, h + 1.5, 0], 0.04); bar([0, h + 8, 0], [B, h + 1.5, 0], 0.04); box(g, B + 1.6, h - 0.6, 0, 2.6, 2.4, 1.5, [0.45, 0.45, 0.45]); box(g, 1.6, h - 0.9, 1.2, 1.6, 1.8, 1.3, [0.9, 0.92, 0.95]); bar([J * 0.55, h + 0.2, 0], [J * 0.55, h * 0.45, 0], 0.03); box(g, J * 0.55, h * 0.45 - 0.4, 0, 0.5, 0.8, 0.5, [0.25, 0.25, 0.25]);
    const m = g.mesh(craneM); m.position.set(x, 0, z); m.rotation.y = ry; const o = new THREE.Group(); o.add(m); for (const [a, y] of [[J, h + 1.8], [0, h + 8.2], [B, h + 1.8]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lamp); s.position.set(a, y, 0); m.add(s); } return o;
  }
  // краны появляются вместе с куском города
  function tileCranes(key, t) { const L = []; for (const b of t.b) { if (b.kind !== KIND.site || L.length > 2) continue; const w = b.box[2] - b.box[0], d = b.box[3] - b.box[1]; if (w * d < 700 || b.h < 14 || !inPoly(b.rings, b.cx, b.cz)) continue; const m = crane(b.cx, b.cz, b.h + 13, ((b.cx * 7.3 + b.cz) % 6.28)); root.add(m); L.push(m); } if (L.length) cranes.set(key, L); }
  function dropTile(key) { for (const m of cranes.get(key) || []) { root.remove(m); m.traverse((o) => o.geometry?.dispose()); } cranes.delete(key); }

  let last = -1;
  function update(P) {
    const n = TX.U.uNight.value; basil.visible = Math.hypot(P.x - BX, P.z - BZ) < 900; const dk = Math.hypot(P.x, P.z); stars.visible = dk < 2600; for (const q of spires) q.visible = Math.hypot(P.x - q.position.x, P.z - q.position.z) < 2600; clock.visible = Math.hypot(P.x - 241, P.z + 57) < 700; root.userData.lenin.visible = dk < 700;
    ruby.emissiveIntensity = 0.35 + n * 2.2; face.emissiveIntensity = n * 0.9; handM.emissiveIntensity = n; root.userData.lenin.material.emissiveIntensity = n * 0.35; lamp.color.setScalar(0).setRGB(0.6 + n * 2.4, 0.06, 0.03);
    const h = hour(), k = Math.floor(h * 60); if (k !== last) { last = k; for (const [a, b] of hands) { a.rotation.z = -((h % 12) / 12) * Math.PI * 2; b.rotation.z = -(h % 1) * Math.PI * 2; } }
  }
  return { root, update, tileCranes, dropTile };
}
