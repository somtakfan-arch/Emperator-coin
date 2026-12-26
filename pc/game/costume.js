// Костюмы, которых нет среди вещей: коньки, шуба с опушкой, борода, боярка, мешок и коса.
// Детали строятся в позе покоя и пришиваются к готовому телу (graft в people.js).
//
// createCostumes(THREE, SKEL, NAMES) → (вид, пол, уровень) → { items, paint } или null
export function createCostumes(THREE, SKEL, NAMES, under = {}) {
  const V2 = THREE.Vector2, V3 = THREE.Vector3, BI = Object.fromEntries(NAMES.map((n, i) => [n, i])), done = new Map(), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const WHITE = [0.80, 0.80, 0.79], STEEL = [0.60, 0.64, 0.70], GOLD = [0.62, 0.40, 0.10], RED = [0.42, 0.018, 0.022], BLUE = [0.06, 0.20, 0.52];
  // сетка из строк точек; col(i, j) — множитель яркости
  function sheet(rows, col, wrap = false) {
    const n = rows[0].length, P = rows.flat(2), C = [], I = []; rows.forEach((r, j) => r.forEach((_, i) => { const c = col ? col(i, j) : 1; C.push(c, c, c); if (j && (wrap || i)) { const a = (j - 1) * n + ((i + n - 1) % n), b = (j - 1) * n + i, d = j * n + ((i + n - 1) % n), e = j * n + i; I.push(a, d, b, b, d, e); } }));
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    // наружу ли смотрят грани: сверяемся с серединой каждой строки
    const N = g.attributes.normal.array; let out = 0; rows.forEach((r, j) => { const c = [0, 1, 2].map((k) => r.reduce((q, p) => q + p[k], 0) / n); r.forEach((p, i) => { for (let k = 0; k < 3; k++) out += (p[k] - c[k]) * N[(j * n + i) * 3 + k]; }); }); if (out < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.setIndex(I); for (let i = 0; i < N.length; i++) N[i] = -N[i]; }
    return g;
  }
  // пряди поверх формы: rows — сетка точек (строки по ходу волос), каждая прядь ложится по ней тремя звеньями
  const noise = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
  function locks(rows, n, len, wide, { lift = 0.004, wave = 0.4, tone = [0.72, 1.0], from = 0, wrap = false, seg = 3 } = {}) {
    const R = rows.length - 1, C = rows[0].length - (wrap ? 0 : 1), P = [], N = [], K = [], I = [], a = new V3(), b = new V3(), c = new V3(), d = new V3(), o = new V3(), at = (u, v, t) => { u = wrap ? ((u % C) + C) % C : Math.max(0, Math.min(C - 1e-4, u)); v = Math.max(0, Math.min(R - 1e-4, v)); const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = rows[0].length, A = rows[j][i], B = rows[j][(i + 1) % q], D = rows[j + 1][i], E = rows[j + 1][(i + 1) % q]; return t.set(...[0, 1, 2].map((k) => (A[k] * (1 - f) + B[k] * f) * (1 - g) + (D[k] * (1 - f) + E[k] * f) * g)); };
    const mid = rows.map((r) => r.reduce((s, p) => s.add(new V3(...p)), new V3()).divideScalar(rows[0].length));
    for (let i = 0; i < n; i++) {
      const u0 = noise(i) * C, v0 = (from + (1 - from) * noise(i + 0.37)) * R * 0.94, L = len * (0.6 + 0.8 * noise(i + 0.71)), w = wide * (0.6 + 0.8 * noise(i + 0.13)), tn = tone[0] + (tone[1] - tone[0]) * noise(i + 0.53), k0 = P.length / 3, ph = noise(i + 0.9) * 6; at(u0, v0, a); at(u0, v0 + 0.5, b); const dv = 0.5 / Math.max(0.002, a.distanceTo(b)), m = mid[Math.min(R, Math.round(v0))];
      for (let s = 0; s <= seg; s++) {
        const t = s / seg, v = v0 + dv * L * t, u = u0 + Math.sin(t * 3 + ph) * wave * t; at(u, v, a); at(u + 0.2, v, b); at(u, v + 0.2, c); d.subVectors(b, a).normalize(); if (v >= R - 0.01) a.y -= L * Math.max(0, t - (R - v0) / Math.max(0.01, dv * L)); o.crossVectors(d, c.sub(at(u, Math.max(0, v - 0.01), new V3())).normalize()).normalize(); if (o.dot(b.set(a.x - m.x, 0, a.z - m.z)) < 0) o.negate(); a.addScaledVector(o, lift * (0.5 + Math.sin(Math.PI * Math.min(1, t * 1.2)) * (0.6 + 0.8 * noise(i + 0.29)))); const h = w * (s === seg ? 0 : 1 - 0.45 * t), x = tn * (0.80 + 0.20 * t);
        for (const q of s === seg ? [0] : [-1, 1]) { P.push(a.x + d.x * h * q, a.y + d.y * h * q, a.z + d.z * h * q); N.push(o.x + d.x * q * 0.45, o.y + d.y * q * 0.45 + 0.15, o.z + d.z * q * 0.45); K.push(x, x, x); }
        if (s) { const e = k0 + (s - 1) * 2; if (s === seg) I.push(e, e + 1, e + 2); else I.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
      }
    }
    // наружу лицом
    const e1 = new V3(), e2 = new V3(); for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; e1.set(P[y] - P[x], P[y + 1] - P[x + 1], P[y + 2] - P[x + 2]); e2.set(P[z] - P[x], P[z + 1] - P[x + 1], P[z + 2] - P[x + 2]); if (e1.cross(e2).dot(e2.set(N[x], N[x + 1], N[x + 2])) < 0) { const q = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = q; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
  }
  // мех россыпью: по короткой шерстинке на точку. pts: { p, n, w } в той же позе, что и вещь
  function tufts(pts, n, len, down = 0.35) {
    const P = [], N = [], K = [], W = [], I = [], d = new V3(), s = new V3(), o = new V3(); if (!pts.length) return null;
    for (let i = 0; i < n; i++) { const a = pts.length === n ? pts[i] : pts[Math.floor(noise(i) * pts.length)], r = (k) => noise(i * 3.1 + k) - 0.5; o.set(...a.n).normalize(); d.set(o.x + r(0.1) * 1.1, o.y - down + r(0.2) * 1.1, o.z + r(0.3) * 1.1).normalize(); s.crossVectors(d, o).normalize(); const L = len * (0.6 + 0.8 * noise(i + 0.4)), w = 0.0022 * (0.7 + 0.8 * noise(i + 0.6)), q = 0.78 + 0.22 * noise(i + 0.8), b = [a.p[0] + r(0.4) * 0.012 * (1 - Math.abs(o.x)), a.p[1] + r(0.5) * 0.012 * (1 - Math.abs(o.y)), a.p[2] + r(0.6) * 0.012 * (1 - Math.abs(o.z))]; P.push(b[0] - s.x * w, b[1] - s.y * w, b[2] - s.z * w, b[0] + s.x * w, b[1] + s.y * w, b[2] + s.z * w, b[0] + d.x * L, b[1] + d.y * L, b[2] + d.z * L); for (let k = 0; k < 3; k++) { N.push(o.x, o.y + 0.1, o.z); W.push(a.w); const c = k === 2 ? q : q * 0.82; K.push(c, c, c); } I.push(i * 3, i * 3 + 1, i * 3 + 2); d.cross(s); if (d.dot(o) > 0) { I[I.length - 1] = i * 3 + 1; I[I.length - 2] = i * 3 + 2; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return { geo: g, w: W };
  }
  const tube = (pts, r, seg = 8, n = 10) => { const L = pts.map((p) => new V3(...p)), c = new THREE.CatmullRomCurve3(L), rows = [], F = c.computeFrenetFrames(n, false); for (let j = 0; j <= n; j++) { const t = j / n, p = c.getPoint(t), k = t * (r.length - 1), a = Math.min(r.length - 2, Math.floor(k)), q = r[a] + (r[a + 1] - r[a]) * (k - a); rows.push(Array.from({ length: seg }, (_, i) => { const w = (i / seg) * Math.PI * 2, v = p.clone().addScaledVector(F.normals[j], Math.cos(w) * q).addScaledVector(F.binormals[j], Math.sin(w) * q); return [v.x, v.y, v.z]; })); } return sheet(rows, null, true); };

  // ───────── коньки: лезвие с загибом, стойки, у хоккейных чёрный стакан ─────────
  function skates(s, kind) {
    const J = SKEL[s].J, items = [];
    for (const S of ["L", "R"]) {
      const F = J[BI["foot" + S]], T = J[BI["toe" + S]], x = (F[0] + T[0]) / 2, z = (v) => F[2] - v, plate = (pts, w) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new V2(a, b))), { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g; };
      // форма: вдоль стопы вперёд (+) и вверх; после поворота «вперёд» смотрит в −z
      const run = kind === "ice" ? [[-0.055, -0.052], [0.10, -0.056], [0.20, -0.048], [0.232, -0.026], [0.222, -0.018], [0.19, -0.034], [-0.055, -0.034]] : [[-0.05, -0.050], [0.02, -0.056], [0.14, -0.056], [0.215, -0.044], [0.215, -0.030], [-0.05, -0.030]];
      const add = (pts, w, tint, rough) => { const g = plate(pts, w); g.translate(x, -0.018, F[2]); items.push({ geo: g, bone: "foot" + S, tint, rough }); };
      add(run, 0.006, STEEL, 0.16);
      if (kind === "ice") { add([[-0.045, -0.036], [0.0, -0.036], [0.012, 0.012], [-0.055, 0.012]], 0.022, WHITE, 0.4); add([[0.10, -0.036], [0.155, -0.036], [0.185, 0.004], [0.085, 0.004]], 0.030, WHITE, 0.4); }
      else { add([[-0.052, -0.034], [0.005, -0.034], [0.03, 0.006], [-0.060, 0.010]], 0.026, [0.02, 0.021, 0.024], 0.35); add([[0.09, -0.034], [0.205, -0.034], [0.215, 0.004], [0.07, 0.004]], 0.030, [0.02, 0.021, 0.024], 0.35); }
    }
    return items;
  }

  // ───────── борода до груди и усы ─────────
  function beard(s, lod) {
    const H = J(s, "head"), U = lod > 1 ? 8 : 26, V = lod > 1 ? 6 : 18, K = [[0, 0.066, -0.052, 0.040], [0.10, 0.078, -0.060, 0.070], [0.24, 0.086, -0.066, 0.088], [0.45, 0.094, -0.076, 0.094], [0.65, 0.084, -0.086, 0.084], [0.84, 0.056, -0.100, 0.062], [1, 0.012, -0.120, 0.034]], rows = [], at = (v, k) => { let i = 1; while (i < K.length - 1 && K[i][0] < v) i++; const a = K[i - 1], b = K[i]; return a[k] + (b[k] - a[k]) * ((v - a[0]) / (b[0] - a[0])); };
    for (let j = 0; j <= V; j++) rows.push(Array.from({ length: U + 1 }, (_, i) => { const v = j / V, a = (i / U - 0.5) * 3.7, top = 0.010 + 0.050 * sm(0.35, 1.5, Math.abs(a)), y = top + (-0.40 - top) * v, st = Math.sin(a * 9 + Math.sin(v * 6 + a) * 1.1) * 0.5 + Math.sin(a * 17 - v * 9) * 0.3, e = 1 + st * 0.05 * sm(0, 0.15, v), w = at(v, 1) * e; return [H[0] + Math.sin(a) * w + Math.sin(v * 5) * 0.006 * v, H[1] + y - Math.abs(Math.sin(a * 6)) * 0.02 * sm(0.8, 1, v), H[2] + at(v, 2) - Math.cos(a) * at(v, 3) * e]; }));
    const g = sheet(rows, (i, j) => { const a = (i / U - 0.5) * 3.7, v = j / V; return 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(a * 9 + Math.sin(v * 6 + a) * 1.1)); }), skin = (x, y) => { const k = sm(H[1] - 0.24, H[1] - 0.08, y); return [["head", k], ["chest", 1 - k]]; }, L = [{ geo: g, bone: "head", skin, tint: WHITE, rough: 0.85 }];
    if (!lod) L.push({ geo: locks(rows, 760, 0.12, 0.0040, { lift: 0.006, wave: 0.6, tone: [0.66, 1.04] }), bone: "head", skin, tint: WHITE, rough: 0.9 });
    if (lod < 3) for (const q of [-1, 1]) {
      const P = [[H[0] + q * 0.001, H[1] + 0.030, H[2] - 0.130], [H[0] + q * 0.024, H[1] + 0.026, H[2] - 0.127], [H[0] + q * 0.047, H[1] + 0.009, H[2] - 0.112], [H[0] + q * 0.064, H[1] - 0.024, H[2] - 0.098]], r = [0.011, 0.015, 0.012, 0.004]; L.push({ geo: tube(P, r, 7, 7), bone: "head", tint: WHITE.map((c) => c * 0.8), rough: 0.9 }); if (lod) continue;
      const c = new THREE.CatmullRomCurve3(P.map((p) => new V3(...p))), t = Array.from({ length: 8 }, (_, j) => { const p = c.getPoint(j / 7), k = (j / 7) * 3, i = Math.min(2, Math.floor(k)), R = r[i] + (r[i + 1] - r[i]) * (k - i); return Array.from({ length: 7 }, (_, e) => { const w = -Math.PI * 0.62 + (e / 6) * Math.PI * 1.24; return [p.x + q * 0.2 * R, p.y + Math.sin(w) * R, p.z - Math.cos(w) * R]; }); });
      L.push({ geo: locks(t, 150, 0.040, 0.0024, { lift: 0.003, wave: 0.5, tone: [0.70, 1.05] }), bone: "head", tint: WHITE, rough: 0.9 });
    }
    return L;
  }
  const J = (s, n) => SKEL[s].J[BI[n]];
  // шерстинки по готовой сетке; w — веса костей: одни на всех или по месту
  function hairy(geo, n, len, w, bone, down) { const p = geo.attributes.position.array, q = geo.attributes.normal.array, X = geo.index.array, F = X.length / 3, pts = []; for (let i = 0; i < n; i++) { const f = Math.floor(((i + noise(i + 0.23)) / n) * F) % F, [a, b, c] = [X[f * 3], X[f * 3 + 1], X[f * 3 + 2]]; let u = noise(i + 0.11), v = noise(i + 0.47); if (u + v > 1) { u = 1 - u; v = 1 - v; } const mix = (A) => [0, 1, 2].map((k) => A[a * 3 + k] * (1 - u - v) + A[b * 3 + k] * u + A[c * 3 + k] * v), at = mix(p); pts.push({ p: at, n: mix(q), w: typeof w === "function" ? w(...at, a) : w }); } return { ...tufts(pts, n, len, down), bone, tint: WHITE, rough: 1 }; }

  // ───────── боярка: тулья и меховой околыш ─────────
  function boyar(s, lod, crown) {
    const H = J(s, "head"), k = s === "f" ? 0.97 : 1, N = lod > 1 ? 10 : 26, y0 = H[1] + 0.106, cz = H[2] - 0.018, ring = (y, a, b, tilt = 0) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2; return [H[0] + Math.sin(w) * a * k, y + Math.cos(w) * -tilt, cz + Math.cos(w) * b * k]; });
    const top = sheet([ring(y0, 0.098, 0.120, 0.018), ring(y0 + 0.05, 0.106, 0.126, 0.010), ring(y0 + 0.10, 0.107, 0.124, 0.004), ring(y0 + 0.132, 0.092, 0.107), ring(y0 + 0.150, 0.056, 0.066), ring(y0 + 0.156, 0.002, 0.002)], null, true);
    const M = lod > 1 ? 5 : 9, fur = []; for (let j = 0; j <= M; j++) fur.push(Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2, t = (j / M) * Math.PI * 2, n = 1 + (lod > 1 ? 0 : 0.16 * Math.sin(i * 12.9 + j * 78.2) * Math.cos(i * 4.1 - j * 3.3)), r = 0.027 * n, a = 0.103 + Math.cos(t) * r, b = 0.123 + Math.cos(t) * r; return [H[0] + Math.sin(w) * a * k, y0 + 0.004 - Math.cos(w) * 0.020 + Math.sin(t) * r * 1.35, cz + Math.cos(w) * b * k]; }));
    const roll = sheet(fur, (i, j) => 0.86 + 0.14 * Math.sin(i * 7.7 + j * 5.1), true), out = [{ geo: top, bone: "head", tint: crown, rough: 0.62 }, { geo: roll, bone: "head", tint: WHITE, rough: 0.95, fur: 1 }]; if (!lod) out.push(hairy(roll, 2400, 0.016, [["head", 1]], "head")); return out;
  }
  // мешок с подарками за спиной, перевязан верёвкой
  function sack(s, lod) {
    const C = J(s, "chest"), N = lod > 1 ? 8 : 16, P = [[0.02, -0.42], [0.13, -0.40], [0.205, -0.30], [0.225, -0.14], [0.20, 0.02], [0.14, 0.14], [0.065, 0.215], [0.045, 0.235], [0.085, 0.29], [0.06, 0.30]], rows = P.map(([r, y], j) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2, f = 1 + 0.045 * Math.sin(w * 5 + j * 1.3) * (r > 0.1 ? 1 : 2); return [C[0] + 0.02 + Math.cos(w) * r * f * 1.08 + y * 0.14, C[1] + y, C[2] + 0.245 + Math.sin(w) * r * f * 0.86 - Math.max(0, y) * 0.42]; }));
    return [{ geo: sheet(rows, (i, j) => 0.86 + 0.14 * Math.sin(i * 2.4 + j), true), bone: "chest", tint: [0.30, 0.012, 0.018], rough: 0.85, fur: 1 }, { geo: tube(Array.from({ length: 9 }, (_, i) => { const w = (i / 8) * Math.PI * 2; return [C[0] + 0.05 + Math.cos(w) * 0.058, C[1] + 0.226, C[2] + 0.15 + Math.sin(w) * 0.05]; }), [0.010, 0.010], 5, 14), bone: "chest", tint: GOLD, rough: 0.5 }];
  }
  // коса на грудь, внизу бант
  function braid(s, lod, front) {
    const N = J(s, "neck"), L = [], n = 9, pos = (t) => [N[0] + 0.055 + 0.030 * Math.sin(t * 1.6), N[1] - 0.02 - t * 0.44, 0], rows = []; const S = lod > 1 ? 6 : 9;
    // лежит поверх шубы: глубину берём у неё самой
    const Z = Array.from({ length: 13 }, (_, i) => { const p = pos(i / 12); return Math.min(N[2] - 0.075, front(p[0], p[1])) - 0.016; }), at = (t) => { const p = pos(t), k = Math.min(11.99, t * 12), i = Math.floor(k); p[2] = Z[i] + (Z[i + 1] - Z[i]) * (k - i); return p; };
    const tint = [0.46, 0.30, 0.14]; if (lod > 1) { for (let j = 0; j <= n * 2; j++) { const t = j / (n * 2), p = at(t), r = 0.026 - 0.009 * t; rows.push(Array.from({ length: S }, (_, i) => { const w = (i / S) * Math.PI * 2; return [p[0] + Math.cos(w) * r * 1.25, p[1], p[2] + Math.sin(w) * r]; })); } L.push({ geo: sheet(rows, null, true), bone: "chest", tint, rough: 0.55 }); }
    else for (let k = 0; k < 3; k++) { // три пряди заплетены восьмёркой
      const E = n * 6, Q = 9, R = Array.from({ length: E + 1 }, (_, j) => { const t = (j / E) * 0.96, p = at(t), u = t * n * 2.1 + (k * 2 * Math.PI) / 3, r = 0.027 - 0.010 * t; return Array.from({ length: Q }, (_, i) => { const w = (i / Q) * Math.PI * 2; return [p[0] + Math.sin(u) * r * 0.82 + Math.cos(w) * r * 0.60, p[1] + Math.sin(w) * r * 0.10, p[2] - 0.004 + Math.sin(2 * u) * r * 0.42 + Math.sin(w) * r * 0.46]; }); });
      L.push({ geo: sheet(R, (i, j) => 0.62 + 0.38 * Math.abs(Math.sin(i * 2.3 + j * 0.21 + k)), true), bone: "chest", tint, rough: 0.5 }); L.push({ geo: locks(R, 240, 0.055, 0.0019, { lift: 0.0012, wave: 0.7, tone: [0.55, 1.25], wrap: true }), bone: "chest", tint, rough: 0.45 });
    } const e = at(0.93); for (const q of [-1, 1]) L.push({ geo: new THREE.SphereGeometry(0.03, 7, 5).scale(1.1, 0.7, 0.4).translate(e[0] + q * 0.03, e[1], e[2] - 0.012), bone: "chest", tint: BLUE, rough: 0.4 }); return L;
  }

  // валенки: голенище до самого подола и мягкий носок
  function valenki(s, tint) {
    const items = [], N = 12; for (const S of ["L", "R"]) {
      const F = J(s, "foot" + S), T = J(s, "toe" + S), x = F[0], y1 = s === "m" ? 0.455 : 0.41, rows = [[y1, 0.074, 0.080, 0], [y1 - 0.02, 0.078, 0.084, 0], [0.26, 0.074, 0.080, 0], [0.16, 0.066, 0.072, 0], [0.10, 0.062, 0.080, -0.014], [0.065, 0.060, 0.115, -0.050], [0.035, 0.060, 0.138, -0.066], [0.0, 0.059, 0.141, -0.068], [-0.022, 0.056, 0.136, -0.068], [-0.024, 0.004, 0.01, -0.06]].map(([y, a, b, z]) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2; return [x + (T[0] - x) * Math.max(0, -z) * 7 + Math.sin(w) * a, y, F[2] + z + Math.cos(w) * b]; }));
      items.push({ geo: sheet(rows, null, true), bone: "foot" + S, skin: (a, y) => { const k = sm(0.09, 0.17, y); return [["shin" + S, k], ["foot" + S, 1 - k]]; }, tint, rough: 0.95, fur: 1 });
    } return items;
  }

  // Шуба: полы сводим вместе, по краям мех, штанины прячем в валенки. Пояс ложится по настоящему обхвату
  const LONG = { m: { hem: 0.400, low: 0.315, neck: 1.415, belt: 1.075 }, f: { hem: 0.372, low: 0.292, neck: 1.325, belt: 1.030 } };
  function coat(s, main, items, sash, extra, lod = 0) {
    const base = items.length, q = LONG[s], fore = SKEL[s].J[BI.foreL][1] - SKEL[s].J[BI.handL][1], gap = new Float32Array(90).fill(9); let ring = null; const at = (y) => { const k = Math.max(0, Math.min(88.99, y * 50)), i = Math.floor(k), f = k - i; return gap[i] * (1 - f) + gap[i + 1] * f; };
    const isArm = (v) => /^(arm|fore|hand)/.test(v.bone), paint = (v) => {
      // штанины в валенки, водолазка и пояс брюк вглубь, чтобы не проступали сквозь шубу
      if (v.slot === 2) { if (v.y < q.hem + 0.10) { const r = Math.hypot(v.l[0], v.l[2]), k = Math.min(1, 0.018 / Math.max(0.001, r)); return { c: main, l: [v.l[0] * k, v.l[1], v.l[2] * k] }; } const low = v.bone.startsWith("shin") && v.l[1] < -0.02, ft = /^(foot|toe)/.test(v.bone), r = Math.hypot(v.l[0], v.l[2]), knee = v.bone.startsWith("leg") && v.y < q.hem + 0.14, k = low || ft || knee ? Math.min(1, (ft ? 0.03 : knee ? 0.06 : 0.052) / Math.max(0.001, r)) : 1; return { c: main.map((c) => c * 0.8), l: [v.l[0] * k, ft ? Math.min(v.l[1], 0.05) : v.l[1], v.l[2] * k], up: k === 1 ? -0.02 : 0 }; }
      if (v.slot === 5 && v.bone.startsWith("shin")) { const k = Math.min(1, 0.03 / Math.max(0.001, Math.hypot(v.l[0], v.l[2]))); return { l: [v.l[0] * k, v.l[1], v.l[2] * k] }; }
      if (v.slot !== 1 && /^(foot|toe)/.test(v.bone)) return { l: [v.l[0] * 0.5, v.l[1] * 0.6, v.l[2] * (v.bone.startsWith("toe") || v.l[2] > 0 ? 0.35 : 0.7)] };
      if (v.layer === under[s]) return v.y > q.neck - 0.04 ? { c: WHITE, rough: 0.95 } : { up: -0.04 };
      if (v.slot === 0 && v.y < q.neck - 0.04 && /^(chest|spine|hips|arm|clav)/.test(v.bone)) return { up: -0.04 };
      if (v.slot === 6) return { c: WHITE, rough: 0.95 }; // шапка из толпы под боярской: в цвет опушки
      if (v.slot !== 1) return null; const a = Math.abs(v.x);
      if (isArm(v)) return { c: main, rough: 0.75 };
      const front = v.z < -0.02 && a < 0.20, g = at(v.y), x = front ? Math.sign(v.x) * (0.20 * Math.max(-0.05, (a - g) / (0.20 - g))) : v.x, z = v.z - (front ? 0.012 * Math.max(0, 1 - a / 0.12) : 0), white = v.y > q.neck && a < 0.16, up = white ? 0.014 : 0;
      return { c: white ? WHITE : main, rough: white ? 0.95 : 0.75, p: [x + v.n[0] * up, v.y + v.n[1] * up, z + v.n[2] * up] };
    };
    paint.start = (all, W) => {
      items.length = base; const C = all.filter((v) => v.slot === 1 && !isArm(v)), top = q.belt - 0.07; let hem0 = 9; for (const v of C) hem0 = Math.min(hem0, v.y);
      // пальто короче шубы: подол тянем вниз и слегка разводим
      for (const v of C) if (v.y < top) { const t = (top - v.y) / (top - hem0), f = 1 + 0.10 * t; v.y = top - t * (top - q.low); v.x *= f; v.z = (v.z + 0.03) * f - 0.03; }
      for (const v of C) if (v.z < -0.02 && v.n[2] < 0.2) { const i = Math.floor(v.y * 50); if (i >= 0 && i < 90) gap[i] = Math.min(gap[i], Math.abs(v.x)); } let last = 0.05; for (let i = 0; i < 90; i++) { if (gap[i] > 0.14) gap[i] = last; last = gap[i]; } const b = gap.slice(); for (let i = 1; i < 89; i++) gap[i] = (b[i - 1] + b[i] + b[i + 1]) / 3;
      if (extra) items.push(...extra((x, y) => { let z = 9; for (const v of C) if (Math.abs(v.x - x) < 0.045 && Math.abs(v.y - y) < 0.035) z = Math.min(z, v.z); return z; }));
      // меховая полоса спереди, от ворота до подола, по самой выпуклой линии шубы
      const Y0 = q.low - 0.012, Y1 = q.neck + 0.05, M = 26, F = Array.from({ length: M + 1 }, (_, k) => { const y = Y1 + ((Y0 - Y1) * k) / M; let z = 0; for (const v of C) if (Math.abs(v.y - y) < 0.05 && Math.abs(v.x) < 0.13) z = Math.min(z, v.z); return z; }), rows = F.map((_, k) => { const z = (F[Math.max(0, k - 1)] + F[k] * 2 + F[Math.min(M, k + 1)]) / 4 - 0.008, y = Y1 + ((Y0 - Y1) * k) / M, w = 0.043 * (1 + 0.10 * Math.sin(k * 2.7)); return [[-w, y, z + 0.022], [-w * 0.8, y, z - 0.002], [-w * 0.35, y, z - 0.014], [w * 0.35, y, z - 0.014], [w * 0.8, y, z - 0.002], [w, y, z + 0.022]]; });
      const hipY = SKEL[s].J[0][1], spY = J(s, "spine")[1], chY = J(s, "chest")[1], band = sheet(rows, (i, k) => 0.88 + 0.12 * Math.sin(k * 3.1 + i * 2.2)), skin = (x, y) => { const a = sm(spY - 0.05, chY + 0.04, y), b = 1 - sm(hipY - 0.30, hipY - 0.02, y), h = Math.max(0, 1 - a - b); return b > 0 ? [["legL", b * 0.5], ["legR", b * 0.5], ["hips", h + a * 0.5], ["chest", a * 0.5]] : [["chest", a], ["spine", (1 - a) * 0.6], ["hips", (1 - a) * 0.4]]; }; items.push({ geo: band, bone: "chest", skin, tint: WHITE, rough: 0.95, fur: 1 });
      // меховой валик по подолу: ложится по обхвату шубы и ходит вместе с ней
      const HN = lod > 1 ? 14 : 40, HR = new Array(HN).fill(null), ID = new Map(all.map((v, i) => [v, i])); for (const v of C) if (v.y < q.low + 0.05) { const k = Math.round(((Math.atan2(v.x, v.z + 0.03) / (2 * Math.PI)) + 1) * HN) % HN, r = Math.hypot(v.x, v.z + 0.03); if (!HR[k] || HR[k].r < r) HR[k] = { r, w: W(ID.get(v)) }; }
      for (let r = 0; r < HN; r++) for (let i = 0; i < HN; i++) if (!HR[i]) { const a = HR[(i + 1) % HN], b = HR[(i + HN - 1) % HN]; if (a || b) HR[i] = { r: (a || b).r, w: (a || b).w }; }
      if (HR[0]) { const M2 = lod > 1 ? 5 : 8, T = Array.from({ length: M2 + 1 }, (_, j) => Array.from({ length: HN }, (_, i) => { const w = (i / HN) * Math.PI * 2, t = (j / M2) * Math.PI * 2, r = (HR[i].r * 2 + HR[(i + 1) % HN].r + HR[(i + HN - 1) % HN].r) / 4 - 0.004 + Math.cos(t) * 0.019 * (1 + 0.14 * Math.sin(i * 12.9 + j * 78.2)); return [Math.sin(w) * r, q.low + 0.038 + Math.sin(t) * 0.046, -0.03 + Math.cos(w) * r]; })), g = sheet(T, (i, j) => 0.86 + 0.14 * Math.sin(i * 7.7 + j * 5.1), true), w = T.flatMap(() => HR.map((h) => h.w)); items.push({ geo: g, w, raw: true, bone: "hips", tint: WHITE, rough: 0.95, fur: 1 }); if (!lod) items.push({ ...hairy(g, 3200, 0.018, (x, y, z, i) => w[i], "hips"), raw: true }); }
      if (!lod) { // ворс на вороте, манжетах и полосе спереди
        items.push(hairy(band, 2200, 0.016, skin, "chest")); const pts = []; for (const v of all) if (v.slot === 1) { const on = !isArm(v) && v.y > q.neck - 0.012 && Math.abs(v.x) < 0.17; if (on) pts.push({ p: [v.x + v.n[0] * 0.013, v.y + v.n[1] * 0.013, v.z + v.n[2] * 0.013], n: v.n, w: W(ID.get(v)) }); } const f = tufts(pts, 3600, 0.017); if (f) items.push({ ...f, raw: true, bone: "chest", tint: WHITE, rough: 1 }); }
      // манжеты: такой же валик вокруг запястья, в осях предплечья
      for (const S of ["L", "R"]) {
        const B = "fore" + S, O = J(s, B), N = lod > 1 ? 9 : 20, y0 = -(fore - 0.030), V = all.filter((v) => v.slot === 1 && v.bone === B && Math.abs(v.l[1] - y0) < 0.045); if (V.length < 6) continue; const cx = V.reduce((a, v) => a + v.l[0], 0) / V.length, cz = V.reduce((a, v) => a + v.l[2], 0) / V.length, R = new Float32Array(N); for (const v of V) { const k = Math.round((Math.atan2(v.l[0] - cx, v.l[2] - cz) / (2 * Math.PI) + 1) * N) % N; R[k] = Math.max(R[k], Math.hypot(v.l[0] - cx, v.l[2] - cz)); }
        for (let r = 0; r < N; r++) for (let i = 0; i < N; i++) if (!R[i]) R[i] = Math.max(R[(i + 1) % N], R[(i + N - 1) % N]); const M3 = lod > 1 ? 5 : 8, g = sheet(Array.from({ length: M3 + 1 }, (_, j) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2, t = (j / M3) * Math.PI * 2, r = (R[i] * 2 + R[(i + 1) % N] + R[(i + N - 1) % N]) / 4 + 0.001 + Math.cos(t) * 0.017 * (1 + 0.14 * Math.sin(i * 12.9 + j * 78.2)); return [O[0] + cx + Math.sin(w) * r, O[1] + y0 + Math.sin(t) * 0.047, O[2] + cz + Math.cos(w) * r]; })), (i, j) => 0.86 + 0.14 * Math.sin(i * 7.7 + j * 5.1), true);
        items.push({ geo: g, bone: B, tint: WHITE, rough: 0.95, fur: 1 }); if (!lod) items.push(hairy(g, 800, 0.016, [[B, 1]], B));
      }
      if (!sash) return; const N = 28, R = new Float32Array(N); for (const v of C) if (Math.abs(v.y - q.belt) < 0.035) { const k = Math.round(((Math.atan2(v.x, v.z + 0.03) / (2 * Math.PI)) + 1) * N) % N; R[k] = Math.max(R[k], Math.hypot(v.x, v.z + 0.03)); } for (let r = 0; r < 4; r++) for (let i = 0; i < N; i++) if (!R[i]) R[i] = Math.max(R[(i + 1) % N], R[(i + N - 1) % N]) * 0.99; const L = (h, o) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2, r = (R[i] * 2 + R[(i + 1) % N] + R[(i + N - 1) % N]) / 4 + o + 0.020 * Math.exp(-((w - Math.PI) ** 2) / 0.10); return [Math.sin(w) * r, q.belt + h, -0.03 + Math.cos(w) * r]; });
      items.push({ geo: sheet([L(0.030, 0.004), L(0.024, 0.014), L(-0.024, 0.014), L(-0.030, 0.004)], null, true), bone: "spine", tint: sash, rough: 0.45 });
    };
    return paint;
  }

  const robe = (s, l, main, items, sash, extra) => ({ items, paint: coat(s, main, items, sash, extra, l) });
  const MAKE = {
    ice: (s) => ({ items: skates(s, "ice"), paint: (v) => { if (v.slot !== 2 || !/^(shin|foot|toe)/.test(v.bone)) return null; const shin = v.bone.startsWith("shin"), L = J(s, "shinL")[1] - J(s, "footL")[1]; if (shin && v.l[1] > -(L - 0.115)) return null; const k = Math.min(1, 0.036 / Math.max(0.001, Math.hypot(v.l[0], v.l[2]))); return { l: [v.l[0] * k, v.l[1], v.l[2] * k] }; } }), hockey: (s) => ({ items: skates(s, "hockey") }),
    ded: (s, l) => robe(s, l, RED, [...beard(s, l), ...boyar(s, l, RED), ...sack(s, l), ...valenki(s, [0.46, 0.45, 0.43])], GOLD),
    sneg: (s, l) => robe(s, l, BLUE, [...boyar(s, l, BLUE), ...valenki(s, WHITE)], null, (front) => braid(s, l, front)),
  };
  return (kind, s, lod) => { const k = [kind, s, lod].join(); if (!done.has(k)) done.set(k, MAKE[kind]?.(s, lod) || null); return done.get(k); };
}
