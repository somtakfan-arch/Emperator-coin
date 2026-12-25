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
    for (let j = 0; j <= V; j++) rows.push(Array.from({ length: U + 1 }, (_, i) => { const v = j / V, a = (i / U - 0.5) * 3.7, top = -0.004 + 0.062 * sm(0.35, 1.5, Math.abs(a)), y = top + (-0.40 - top) * v, st = Math.sin(a * 9 + Math.sin(v * 6 + a) * 1.1) * 0.5 + Math.sin(a * 17 - v * 9) * 0.3, e = 1 + st * 0.05 * sm(0, 0.15, v), w = at(v, 1) * e; return [H[0] + Math.sin(a) * w + Math.sin(v * 5) * 0.006 * v, H[1] + y - Math.abs(Math.sin(a * 6)) * 0.02 * sm(0.8, 1, v), H[2] + at(v, 2) - Math.cos(a) * at(v, 3) * e]; }));
    const g = sheet(rows, (i, j) => { const a = (i / U - 0.5) * 3.7, v = j / V; return 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(a * 9 + Math.sin(v * 6 + a) * 1.1)); }), skin = (x, y) => { const k = sm(H[1] - 0.24, H[1] - 0.08, y); return [["head", k], ["chest", 1 - k]]; }, L = [{ geo: g, bone: "head", skin, tint: WHITE, rough: 0.85 }];
    if (lod < 3) for (const q of [-1, 1]) L.push({ geo: tube([[H[0] + q * 0.003, H[1] + 0.026, H[2] - 0.128], [H[0] + q * 0.026, H[1] + 0.024, H[2] - 0.124], [H[0] + q * 0.050, H[1] + 0.008, H[2] - 0.108], [H[0] + q * 0.066, H[1] - 0.022, H[2] - 0.092]], [0.009, 0.014, 0.012, 0.004], 7, 7), bone: "head", tint: WHITE, rough: 0.85 });
    return L;
  }
  const J = (s, n) => SKEL[s].J[BI[n]];

  // ───────── боярка: тулья и меховой околыш ─────────
  function boyar(s, lod, crown) {
    const H = J(s, "head"), k = s === "f" ? 0.97 : 1, N = lod > 1 ? 10 : 26, y0 = H[1] + 0.078, cz = H[2] - 0.018, ring = (y, a, b, tilt = 0) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2; return [H[0] + Math.sin(w) * a * k, y + Math.cos(w) * -tilt, cz + Math.cos(w) * b * k]; });
    const top = sheet([ring(y0, 0.098, 0.120, 0.018), ring(y0 + 0.05, 0.106, 0.126, 0.010), ring(y0 + 0.10, 0.107, 0.124, 0.004), ring(y0 + 0.132, 0.092, 0.107), ring(y0 + 0.150, 0.056, 0.066), ring(y0 + 0.156, 0.002, 0.002)], null, true);
    const M = lod > 1 ? 5 : 9, fur = []; for (let j = 0; j <= M; j++) fur.push(Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2, t = (j / M) * Math.PI * 2, n = 1 + (lod > 1 ? 0 : 0.16 * Math.sin(i * 12.9 + j * 78.2) * Math.cos(i * 4.1 - j * 3.3)), r = 0.027 * n, a = 0.103 + Math.cos(t) * r, b = 0.123 + Math.cos(t) * r; return [H[0] + Math.sin(w) * a * k, y0 + 0.004 - Math.cos(w) * 0.020 + Math.sin(t) * r * 1.35, cz + Math.cos(w) * b * k]; }));
    return [{ geo: top, bone: "head", tint: crown, rough: 0.62 }, { geo: sheet(fur, (i, j) => 0.86 + 0.14 * Math.sin(i * 7.7 + j * 5.1), true), bone: "head", tint: WHITE, rough: 0.95, fur: 1 }];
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
    for (let j = 0; j <= n * 4; j++) { const t = j / (n * 4), p = at(t), r = (0.024 - 0.009 * t) * (0.80 + 0.24 * Math.abs(Math.sin(t * n * Math.PI))); rows.push(Array.from({ length: S }, (_, i) => { const w = (i / S) * Math.PI * 2; return [p[0] + Math.cos(w) * r * 1.25 + Math.sin(t * n * Math.PI) * 0.004, p[1], p[2] + Math.sin(w) * r]; })); }
    L.push({ geo: sheet(rows, (i, j) => 0.72 + 0.28 * Math.abs(Math.sin((j / (n * 4)) * n * Math.PI)), true), bone: "chest", tint: [0.50, 0.33, 0.15], rough: 0.55 }); const e = at(0.93); for (const q of [-1, 1]) L.push({ geo: new THREE.SphereGeometry(0.03, 7, 5).scale(1.1, 0.7, 0.4).translate(e[0] + q * 0.03, e[1], e[2] - 0.012), bone: "chest", tint: BLUE, rough: 0.4 }); return L;
  }

  // валенки: голенище до самого подола и мягкий носок
  function valenki(s, tint) {
    const items = [], N = 12; for (const S of ["L", "R"]) {
      const F = J(s, "foot" + S), T = J(s, "toe" + S), x = F[0], y1 = s === "m" ? 0.455 : 0.41, rows = [[y1, 0.074, 0.080, 0], [y1 - 0.02, 0.078, 0.084, 0], [0.26, 0.074, 0.080, 0], [0.16, 0.066, 0.072, 0], [0.10, 0.062, 0.080, -0.014], [0.065, 0.060, 0.115, -0.050], [0.035, 0.060, 0.138, -0.066], [0.0, 0.059, 0.141, -0.068], [-0.022, 0.056, 0.136, -0.068], [-0.024, 0.004, 0.01, -0.06]].map(([y, a, b, z]) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2; return [x + (T[0] - x) * Math.max(0, -z) * 7 + Math.sin(w) * a, y, F[2] + z + Math.cos(w) * b]; }));
      items.push({ geo: sheet(rows, null, true), bone: "foot" + S, skin: (a, y) => { const k = sm(0.09, 0.17, y); return [["shin" + S, k], ["foot" + S, 1 - k]]; }, tint, rough: 0.95, fur: 1 });
    } return items;
  }

  // Шуба: полы сводим вместе, по краям мех, штанины прячем в валенки. Пояс ложится по настоящему обхвату
  const LONG = { m: { hem: 0.435, neck: 1.415, belt: 1.075 }, f: { hem: 0.392, neck: 1.325, belt: 1.030 } };
  function coat(s, main, items, sash, extra) {
    const q = LONG[s], fore = SKEL[s].J[BI.foreL][1] - SKEL[s].J[BI.handL][1], gap = new Float32Array(90).fill(9); let ring = null; const at = (y) => { const k = Math.max(0, Math.min(88.99, y * 50)), i = Math.floor(k), f = k - i; return gap[i] * (1 - f) + gap[i + 1] * f; };
    const isArm = (v) => /^(arm|fore|hand)/.test(v.bone), paint = (v) => {
      // штанины в валенки, водолазка и пояс брюк вглубь, чтобы не проступали сквозь шубу
      if (v.slot === 2) { const low = v.bone.startsWith("shin") && v.l[1] < -0.02, ft = /^(foot|toe)/.test(v.bone), r = Math.hypot(v.l[0], v.l[2]), knee = v.bone.startsWith("leg") && v.y < q.hem + 0.14, k = low || ft || knee ? Math.min(1, (ft ? 0.03 : knee ? 0.06 : 0.052) / Math.max(0.001, r)) : 1; return { c: main.map((c) => c * 0.8), l: [v.l[0] * k, ft ? Math.min(v.l[1], 0.05) : v.l[1], v.l[2] * k], up: k === 1 ? -0.02 : 0 }; }
      if (v.slot === 5 && v.bone.startsWith("shin")) { const k = Math.min(1, 0.03 / Math.max(0.001, Math.hypot(v.l[0], v.l[2]))); return { l: [v.l[0] * k, v.l[1], v.l[2] * k] }; }
      if (v.slot !== 1 && /^(foot|toe)/.test(v.bone)) return { l: [v.l[0] * 0.5, v.l[1] * 0.6, v.l[2] * (v.bone.startsWith("toe") || v.l[2] > 0 ? 0.35 : 0.7)] };
      if (v.layer === under[s]) return v.y > q.neck - 0.04 ? { c: WHITE, rough: 0.95 } : { up: -0.04 };
      if (v.slot === 0 && v.y < q.neck - 0.04 && /^(chest|spine|hips|arm|clav)/.test(v.bone)) return { up: -0.04 };
      if (v.slot !== 1) return null; const a = Math.abs(v.x);
      if (isArm(v)) { const cuff = v.bone.startsWith("hand") || (v.bone.startsWith("fore") && v.l[1] < -(fore - 0.085)); return cuff ? { c: WHITE, up: 0.013, rough: 0.95 } : { c: main, rough: 0.75 }; }
      const front = v.z < -0.02 && a < 0.20, g = at(v.y), x = front ? Math.sign(v.x) * (0.20 * Math.max(-0.05, (a - g) / (0.20 - g))) : v.x, z = v.z - (front ? 0.012 * Math.max(0, 1 - a / 0.12) : 0), white = v.y < q.hem || (v.y > q.neck && a < 0.16), up = white ? 0.014 : 0;
      return { c: white ? WHITE : main, rough: white ? 0.95 : 0.75, p: [x + v.n[0] * up, v.y + v.n[1] * up, z + v.n[2] * up] };
    };
    paint.start = (all) => {
      const C = all.filter((v) => v.slot === 1 && !isArm(v)); for (const v of C) if (v.z < -0.02 && v.n[2] < 0.2) { const i = Math.floor(v.y * 50); if (i >= 0 && i < 90) gap[i] = Math.min(gap[i], Math.abs(v.x)); } let last = 0.05; for (let i = 0; i < 90; i++) { if (gap[i] > 0.14) gap[i] = last; last = gap[i]; } const b = gap.slice(); for (let i = 1; i < 89; i++) gap[i] = (b[i - 1] + b[i] + b[i + 1]) / 3;
      if (extra) items.push(...extra((x, y) => { let z = 9; for (const v of C) if (Math.abs(v.x - x) < 0.045 && Math.abs(v.y - y) < 0.035) z = Math.min(z, v.z); return z; }));
      // меховая полоса спереди, от ворота до подола, по самой выпуклой линии шубы
      const Y0 = q.hem - 0.10, Y1 = q.neck + 0.05, M = 26, F = Array.from({ length: M + 1 }, (_, k) => { const y = Y1 + ((Y0 - Y1) * k) / M; let z = 0; for (const v of C) if (Math.abs(v.y - y) < 0.05 && Math.abs(v.x) < 0.13) z = Math.min(z, v.z); return z; }), rows = F.map((_, k) => { const z = (F[Math.max(0, k - 1)] + F[k] * 2 + F[Math.min(M, k + 1)]) / 4 - 0.008, y = Y1 + ((Y0 - Y1) * k) / M, w = 0.043 * (1 + 0.10 * Math.sin(k * 2.7)); return [[-w, y, z + 0.022], [-w * 0.8, y, z - 0.002], [-w * 0.35, y, z - 0.014], [w * 0.35, y, z - 0.014], [w * 0.8, y, z - 0.002], [w, y, z + 0.022]]; });
      const hipY = SKEL[s].J[0][1], spY = J(s, "spine")[1], chY = J(s, "chest")[1]; items.push({ geo: sheet(rows, (i, k) => 0.88 + 0.12 * Math.sin(k * 3.1 + i * 2.2)), bone: "chest", skin: (x, y) => { const a = sm(spY - 0.05, chY + 0.04, y), b = 1 - sm(hipY - 0.30, hipY - 0.02, y), h = Math.max(0, 1 - a - b); return b > 0 ? [["legL", b * 0.5], ["legR", b * 0.5], ["hips", h + a * 0.5], ["chest", a * 0.5]] : [["chest", a], ["spine", (1 - a) * 0.6], ["hips", (1 - a) * 0.4]]; }, tint: WHITE, rough: 0.95, fur: 1 });
      if (!sash) return; const N = 28, R = new Float32Array(N); for (const v of C) if (Math.abs(v.y - q.belt) < 0.035) { const k = Math.round(((Math.atan2(v.x, v.z + 0.03) / (2 * Math.PI)) + 1) * N) % N; R[k] = Math.max(R[k], Math.hypot(v.x, v.z + 0.03)); } for (let r = 0; r < 4; r++) for (let i = 0; i < N; i++) if (!R[i]) R[i] = Math.max(R[(i + 1) % N], R[(i + N - 1) % N]) * 0.99; const L = (h, o) => Array.from({ length: N }, (_, i) => { const w = (i / N) * Math.PI * 2, r = (R[i] * 2 + R[(i + 1) % N] + R[(i + N - 1) % N]) / 4 + o; return [Math.sin(w) * r, q.belt + h, -0.03 + Math.cos(w) * r]; });
      items.push({ geo: sheet([L(0.030, 0.004), L(0.024, 0.014), L(-0.024, 0.014), L(-0.030, 0.004)], null, true), bone: "spine", tint: sash, rough: 0.45 });
    };
    return paint;
  }

  const robe = (s, l, main, items, sash, extra) => ({ items, paint: coat(s, main, items, sash, extra) });
  const MAKE = {
    ice: (s) => ({ items: skates(s, "ice"), paint: (v) => { if (v.slot !== 2 || !/^(shin|foot|toe)/.test(v.bone)) return null; const shin = v.bone.startsWith("shin"), L = J(s, "shinL")[1] - J(s, "footL")[1]; if (shin && v.l[1] > -(L - 0.115)) return null; const k = Math.min(1, 0.036 / Math.max(0.001, Math.hypot(v.l[0], v.l[2]))); return { l: [v.l[0] * k, v.l[1], v.l[2] * k] }; } }), hockey: (s) => ({ items: skates(s, "hockey") }),
    ded: (s, l) => robe(s, l, RED, [...beard(s, l), ...boyar(s, l, RED), ...sack(s, l), ...valenki(s, [0.46, 0.45, 0.43])], GOLD),
    sneg: (s, l) => robe(s, l, BLUE, [...boyar(s, l, BLUE), ...valenki(s, WHITE)], null, (front) => braid(s, l, front)),
  };
  return (kind, s, lod) => { const k = [kind, s, lod].join(); if (!done.has(k)) done.set(k, MAKE[kind]?.(s, lod) || null); return done.get(k); };
}
