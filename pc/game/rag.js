// Тряпичная кукла: семнадцать точек с массой, связанных костями, и мышцы, которые не дают телу сложиться пополам.
// Точки бьются о землю, стены, столбы и кузова машин, а по ним собираются повороты всех костей той же модели, что ходит по улице.
// Потом человек встаёт: записи с живого актёра (CMU 140) подхватывают позу, в которой он лежал.
//
// createRag(THREE, { SK, NAMES, par, motion }) → { make, step, frames, skin, toRig, rise, riseStep, fade, … }. Про игру здесь ничего нет: она в falls.js
const hyp = Math.hypot, abs = Math.abs, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const W = 0, HL = 1, HR = 2, SL = 3, SR = 4, NK = 5, HD = 6, EL = 7, ER = 8, AL = 9, AR = 10, KL = 11, KR = 12, FL = 13, FR = 14, TL = 15, TR = 16, N = 17;
const RAD = [0.115, 0.105, 0.105, 0.08, 0.08, 0.06, 0.105, 0.045, 0.045, 0.04, 0.04, 0.06, 0.06, 0.055, 0.055, 0.032, 0.032], MASS = [15, 9, 9, 7, 7, 5, 5, 2.2, 2.2, 1.5, 1.5, 5, 5, 2.8, 2.8, 1, 1];
export const PART = ["тело", "таз", "таз", "плечо", "плечо", "шея", "голова", "рука", "рука", "рука", "рука", "нога", "нога", "нога", "нога", "нога", "нога"];

export function createRag(THREE, { SK, NAMES, par, motion }) {
  const NB = NAMES.length, BI = Object.fromEntries(NAMES.map((n, i) => [n, i])), B = Object.fromEntries(NAMES.map((n, i) => [n, i])), H = 1 / 120, G9 = 11.5, { CLIPS, JOINTS } = motion, JI = NAMES.map((n) => JOINTS.indexOf(n)), IM = MASS.map((m) => 1 / m);
  const skels = new Map(), f0 = new Float64Array(9), f1 = new Float64Array(9);

  // ───────── маленькая математика: матрицы 3×3 по строкам, столбцы — оси кости ─────────
  // базис: первая ось вдоль p, третья перпендикулярна p и s
  function fit(o, px, py, pz, sx, sy, sz) { let l = 1 / (hyp(px, py, pz) || 1); px *= l; py *= l; pz *= l; let zx = py * sz - pz * sy, zy = pz * sx - px * sz, zz = px * sy - py * sx; l = hyp(zx, zy, zz); if (l < 1e-5) { zx = pz; zy = 0; zz = -px; l = hyp(zx, zz) || 1; } l = 1 / l; zx *= l; zy *= l; zz *= l; o[0] = px; o[3] = py; o[6] = pz; o[1] = zy * pz - zz * py; o[4] = zz * px - zx * pz; o[7] = zx * py - zy * px; o[2] = zx; o[5] = zy; o[8] = zz; }
  // o[k…] = A · Bᵀ
  function mulT(o, k, A, B9) { for (let i = 0; i < 3; i++) { const a = A[i * 3], b = A[i * 3 + 1], c = A[i * 3 + 2]; o[k + i * 3] = a * B9[0] + b * B9[1] + c * B9[2]; o[k + i * 3 + 1] = a * B9[3] + b * B9[4] + c * B9[5]; o[k + i * 3 + 2] = a * B9[6] + b * B9[7] + c * B9[8]; } }
  // кость, которая в покое висит вниз: ось Y против направления, ось X ближе к подсказке
  function limb(R, b, dx, dy, dz, hx, hy, hz) { let l = -1 / (hyp(dx, dy, dz) || 1); const yx = dx * l, yy = dy * l, yz = dz * l, q = hx * yx + hy * yy + hz * yz; hx -= q * yx; hy -= q * yy; hz -= q * yz; l = hyp(hx, hy, hz); if (l < 1e-4) { hx = yy; hy = -yx; hz = 0; l = hyp(hx, hy); if (l < 1e-4) { hx = 1; hy = 0; l = 1; } } l = 1 / l; hx *= l; hy *= l; hz *= l; const k = b * 9; R[k] = hx; R[k + 3] = hy; R[k + 6] = hz; R[k + 1] = yx; R[k + 4] = yy; R[k + 7] = yz; R[k + 2] = hy * yz - hz * yy; R[k + 5] = hz * yx - hx * yz; R[k + 8] = hx * yy - hy * yx; }
  // среднее двух поворотов
  function half(R, b, a, c) { const A = a * 9, C = c * 9, k = b * 9; let x0 = R[A] + R[C], x1 = R[A + 3] + R[C + 3], x2 = R[A + 6] + R[C + 6], y0 = R[A + 1] + R[C + 1], y1 = R[A + 4] + R[C + 4], y2 = R[A + 7] + R[C + 7]; fit(f1, y0, y1, y2, x0, x1, x2); // первая ось — Y, вторая — X, третья — Y×X = −Z
    R[k] = f1[1]; R[k + 3] = f1[4]; R[k + 6] = f1[7]; R[k + 1] = f1[0]; R[k + 4] = f1[3]; R[k + 7] = f1[6]; R[k + 2] = -f1[2]; R[k + 5] = -f1[5]; R[k + 8] = -f1[8]; }
  const copy = (R, b, a) => { for (let i = 0; i < 9; i++) R[b * 9 + i] = R[a * 9 + i]; };
  // R[b] = R[a] · поворот q
  function turnBy(R, b, a, x, y, z, w) { const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y - z * w), m2 = 2 * (x * z + y * w), m3 = 2 * (x * y + z * w), m4 = 1 - 2 * (x * x + z * z), m5 = 2 * (y * z - x * w), m6 = 2 * (x * z - y * w), m7 = 2 * (y * z + x * w), m8 = 1 - 2 * (x * x + y * y); for (let i = 0; i < 3; i++) { const p = R[a * 9 + i * 3], q = R[a * 9 + i * 3 + 1], r = R[a * 9 + i * 3 + 2]; R[b * 9 + i * 3] = p * m0 + q * m3 + r * m6; R[b * 9 + i * 3 + 1] = p * m1 + q * m4 + r * m7; R[b * 9 + i * 3 + 2] = p * m2 + q * m5 + r * m8; } }
  // кватернион поворота Aᵀ·C (кость C в осях кости A); a < 0 — просто C
  function quatOf(o, k, R, a, c) {
    let m0, m1, m2, m3, m4, m5, m6, m7, m8; const C = c * 9; if (a < 0) { m0 = R[C]; m1 = R[C + 1]; m2 = R[C + 2]; m3 = R[C + 3]; m4 = R[C + 4]; m5 = R[C + 5]; m6 = R[C + 6]; m7 = R[C + 7]; m8 = R[C + 8]; } else { const A = a * 9, f = (i, j) => R[A + i] * R[C + j] + R[A + 3 + i] * R[C + 3 + j] + R[A + 6 + i] * R[C + 6 + j]; m0 = f(0, 0); m1 = f(0, 1); m2 = f(0, 2); m3 = f(1, 0); m4 = f(1, 1); m5 = f(1, 2); m6 = f(2, 0); m7 = f(2, 1); m8 = f(2, 2); }
    const t = m0 + m4 + m8; let x, y, z, w, s; if (t > 0) { s = Math.sqrt(t + 1) * 2; w = s / 4; x = (m7 - m5) / s; y = (m2 - m6) / s; z = (m3 - m1) / s; } else if (m0 > m4 && m0 > m8) { s = Math.sqrt(1 + m0 - m4 - m8) * 2; w = (m7 - m5) / s; x = s / 4; y = (m1 + m3) / s; z = (m2 + m6) / s; } else if (m4 > m8) { s = Math.sqrt(1 + m4 - m0 - m8) * 2; w = (m2 - m6) / s; x = (m1 + m3) / s; y = s / 4; z = (m5 + m7) / s; } else { s = Math.sqrt(1 + m8 - m0 - m4) * 2; w = (m3 - m1) / s; x = (m2 + m6) / s; y = (m5 + m7) / s; z = s / 4; }
    s = 1 / hyp(x, y, z, w); o[k] = x * s; o[k + 1] = y * s; o[k + 2] = z * s; o[k + 3] = w * s;
  }

  // ───────── скелет нужного роста ─────────
  function skel(sx, w, h) {
    const key = sx + Math.round(w * 40) + "|" + Math.round(h * 40); let S = skels.get(key); if (S) return S; const J = SK[sx].J.map((a) => [a[0] * w, a[1] * h, a[2] * w]), at = (n, dy = 0, dz = 0) => { const a = J[BI[n]]; return [a[0], a[1] + dy, a[2] + dz]; };
    const p = [at("spine"), at("legL"), at("legR"), at("armL"), at("armR"), at("neck"), at("head", 0.1 * h, -0.012), at("foreL"), at("foreR"), at("handL", -0.05), at("handR", -0.05), at("shinL"), at("shinR"), at("footL"), at("footR"), at("toeL"), at("toeR")];
    const I = [], Jx = [], lo = [], hi = [], K = [], C = [], len = (a, b) => hyp(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]), put = (a, b, x, y, k = 1, c = 1) => { I.push(a); Jx.push(b); lo.push(x); hi.push(y); K.push(k); C.push(c); }, eq = (a, b, k) => { const l = len(a, b); put(a, b, l, l, k); }, lim = (a, b, x, y, k, c) => put(a, b, len(a, b) * x, len(a, b) * y, k, c), room = (a, b, x, k = 0.6) => put(a, b, x, 9, k);
    // мышцы: тянут к обычной стойке, но не сильнее своего предела (последнее число — метры за один проход): тело обмякает, но не складывается как тряпка
    lim(HL, SL, 0.97, 1.02, 0.2, 9e-4); lim(HR, SR, 0.97, 1.02, 0.2, 9e-4); lim(HD, SL, 0.96, 1.04, 0.2, 4e-4); lim(HD, SR, 0.96, 1.04, 0.2, 4e-4); lim(HL, FL, 0.86, 0.97, 0.1, 5e-4); lim(HR, FR, 0.88, 0.98, 0.1, 5e-4); lim(SL, AL, 0.7, 0.93, 0.1, 2.5e-4); lim(SR, AR, 0.7, 0.93, 0.1, 2.5e-4);
    lim(KL, SL, 0.8, 1.02, 0.1, 6e-4); lim(KR, SR, 0.86, 1.02, 0.1, 6e-4); lim(KL, KR, 1, 1.9, 0.1, 2e-4); lim(EL, W, 1, 1.9, 0.1, 1.5e-4); lim(ER, W, 1, 1.9, 0.1, 1.5e-4);
    // пределы суставов
    lim(HL, SL, 0.72, 1.05); lim(HR, SR, 0.72, 1.05); lim(HL, SR, 0.78, 1.06); lim(HR, SL, 0.78, 1.06); lim(HD, SL, 0.8, 1.22); lim(HD, SR, 0.8, 1.22); lim(HD, W, 0.82, 1.03); lim(SL, AL, 0.36, 1); lim(SR, AR, 0.36, 1); lim(HL, FL, 0.36, 1); lim(HR, FR, 0.36, 1); lim(KL, TL, 0.88, 1.09); lim(KR, TR, 0.88, 1.09);
    room(EL, W, 0.2); room(ER, W, 0.2); room(AL, W, 0.17); room(AR, W, 0.17); room(AL, HL, 0.12); room(AR, HR, 0.12); room(AL, HR, 0.13); room(AR, HL, 0.13); room(EL, NK, 0.15); room(ER, NK, 0.15); room(AL, HD, 0.15); room(AR, HD, 0.15); room(KL, KR, 0.125); room(FL, FR, 0.11); room(TL, TR, 0.075); room(KL, W, 0.33); room(KR, W, 0.33); room(KL, SL, 0.34); room(KR, SR, 0.34); room(KL, HD, 0.24); room(KR, HD, 0.24); room(FL, HD, 0.2); room(FR, HD, 0.2); room(FL, KR, 0.11); room(FR, KL, 0.11); room(EL, ER, 0.2); room(AL, AR, 0.07);
    eq(HL, HR); eq(W, HL); eq(W, HR); eq(SL, SR); eq(SL, NK); eq(SR, NK); eq(W, SL); eq(W, SR); eq(W, NK); eq(NK, HD); eq(SL, EL); eq(SR, ER); eq(EL, AL); eq(ER, AR); eq(HL, KL); eq(HR, KR); eq(KL, FL); eq(KR, FR); eq(FL, TL); eq(FR, TR);
    const hipR = new Float64Array(9), chR = new Float64Array(9), hdR = new Float64Array(9), ftR = [new Float64Array(9), new Float64Array(9)], mid = [0, 1, 2].map((k) => (p[HL][k] + p[HR][k]) / 2), d3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    fit(hipR, ...d3(p[HR], p[HL]), ...d3(p[W], mid)); fit(chR, ...d3(p[NK], p[W]), ...d3(p[SR], p[SL])); fit(hdR, ...d3(p[HD], p[NK]), 1, 0, 0); fit(ftR[0], ...d3(p[TL], p[FL]), 1, 0, 0); fit(ftR[1], ...d3(p[TR], p[FR]), 1, 0, 0);
    // кожа → кость с учётом роста и ширины; из кости → кожа, чтобы снять позу с записи
    const post = SK[sx].inv.map((m) => { const e = m.elements, s = [w, h, w], o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(e[c * 4 + r] * s[r]); return o; }), bind = SK[sx].inv.map((m) => m.clone().invert());
    S = { sx, w, h, J, p, n: I.length, I: new Uint8Array(I), J2: new Uint8Array(Jx), lo: new Float64Array(lo), hi: new Float64Array(hi), K: new Float64Array(K), C: new Float64Array(C), off: J.map((a, i) => (par[i] < 0 ? a.slice() : d3(a, J[par[i]]))), hipR, chR, hdR, ftR, hipOff: d3(J[0], mid), post, bind, leg: SK[sx].J[0][1] * h, thigh: len(HL, KL), shin: len(KL, FL), trunk: len(W, NK) }; skels.set(key, S); return S;
  }

  // ───────── новая кукла ─────────
  // o: { sx, w, h, R (27×9) и T (27×3) — где сейчас кости, vx, vy, vz }
  function make(o) {
    const S = skel(o.sx, o.w || 1, o.h || 1), d = { S, x: new Float64Array(N * 3), p: new Float64Array(N * 3), v: new Float64Array(N * 3), R: new Float64Array(NB * 9), T: new Float64Array(NB * 3), q: new Float32Array(NB * 4), hp: [0, 0, 0], root: [0, 0, 0, 0], acc: 0, t: 0, still: 0, asleep: false, limp: 0, gy: 0.05, mu: 0.75, segs: [], posts: [], hulls: [], hit: { v: 0, kind: "", part: 0, x: 0, y: 0, z: 0 }, rise: null, y0: 0 };
    d.R.set(o.R); d.T.set(o.T); const at = (k, n, dx = 0, dy = 0, dz = 0) => { const b = BI[n], r = b * 9, t = b * 3; for (let i = 0; i < 3; i++) d.x[k * 3 + i] = d.T[t + i] + d.R[r + i * 3] * dx + d.R[r + i * 3 + 1] * dy + d.R[r + i * 3 + 2] * dz; };
    ["spine", "legL", "legR", "armL", "armR", "neck", "head", "foreL", "foreR", "handL", "handR", "shinL", "shinR", "footL", "footR", "toeL", "toeR"].forEach((n, k) => at(k, n, 0, k === HD ? 0.1 * S.h : k === AL || k === AR ? -0.05 : 0, k === HD ? -0.012 : 0));
    for (let i = 0; i < N; i++) { d.v[i * 3] = o.vx || 0; d.v[i * 3 + 1] = o.vy || 0; d.v[i * 3 + 2] = o.vz || 0; } d.p.set(d.x); return d;
  }
  // толчок: все точки или одна, k — доля для остальных
  function kick(d, vx, vy, vz, at = -1, rest = 1) { d.asleep = false; d.still = 0; for (let i = 0; i < N; i++) { const k = at < 0 || i === at ? 1 : rest; d.v[i * 3] += vx * k; d.v[i * 3 + 1] += vy * k; d.v[i * 3 + 2] += vz * k; } }
  // закрутить вокруг пояса
  function spin(d, wx, wy, wz) { const x = d.x, v = d.v, cx = x[0], cy = x[1], cz = x[2]; for (let i = 0; i < N; i++) { const a = x[i * 3] - cx, b = x[i * 3 + 1] - cy, c = x[i * 3 + 2] - cz; v[i * 3] += wy * c - wz * b; v[i * 3 + 1] += wz * a - wx * c; v[i * 3 + 2] += wx * b - wy * a; } }

  // ───────── физика ─────────
  const mark = (d, i, v, kind) => { if (v > d.hit.v) { const h = d.hit; h.v = v; h.kind = kind; h.part = i; h.x = d.x[i * 3]; h.y = d.x[i * 3 + 1]; h.z = d.x[i * 3 + 2]; } };
  function rub(d, i, mu, depth, sx = 0, sy = 0, sz = 0, nx = 0, ny = 1, nz = 0) { // трение: гасим сдвиг вдоль опоры, s — сдвиг самой опоры
    const x = d.x, p = d.p, k = i * 3; let a = x[k] - p[k] - sx, b = x[k + 1] - p[k + 1] - sy, c = x[k + 2] - p[k + 2] - sz; const q = a * nx + b * ny + c * nz; a -= q * nx; b -= q * ny; c -= q * nz; const l = hyp(a, b, c); if (l < 1e-7) return; const f = Math.min(1, (mu * depth) / l); x[k] -= a * f; x[k + 1] -= b * f; x[k + 2] -= c * f;
  }
  function ground(d, last) { const { x, p, v } = d; for (let i = 0; i < N; i++) { const k = i * 3, g = d.gy + RAD[i]; if (x[k + 1] >= g) continue; const dp = g - x[k + 1]; if (last && v[k + 1] < -1.2 && p[k + 1] > g + 0.002) mark(d, i, -v[k + 1], "ground"); x[k + 1] = g; rub(d, i, d.mu, dp + 0.0004); } }
  function walls(d) {
    const { x, p } = d; for (const s of d.segs) {
      const o = s[4]; if (o.off) continue; const dx = s[2] - s[0], dz = s[3] - s[1], l = hyp(dx, dz) || 1, nx = -dz / l, nz = dx / l; for (let i = 0; i < N; i++) {
        const k = i * 3, y = x[k + 1]; if (y > (o.h ?? 9) || y < (o.mh || 0) - 0.05) continue; const a = (x[k] - s[0]) * nx + (x[k + 2] - s[1]) * nz, b = (p[k] - s[0]) * nx + (p[k + 2] - s[1]) * nz, r = RAD[i]; if (abs(a) >= r && a * b > 0) continue; const t = ((x[k] - s[0]) * dx + (x[k + 2] - s[1]) * dz) / (l * l); if (t < 0 || t > 1) continue;
        const sd = b < 0 ? -1 : 1, dp = r - a * sd; if (dp <= 0 || dp > 0.7) continue; const vn = -(d.v[k] * nx + d.v[k + 2] * nz) * sd; if (vn > 1.4) mark(d, i, vn, "wall"); x[k] += nx * sd * dp; x[k + 2] += nz * sd * dp; rub(d, i, 0.4, dp, 0, 0, 0, nx * sd, 0, nz * sd);
      }
    }
    for (const o of d.posts) { if (o.off) continue; for (let i = 0; i < N; i++) { const k = i * 3, r = RAD[i] + o.r; if (x[k + 1] > o.h) continue; const a = x[k] - o.x, b = x[k + 2] - o.z, l = hyp(a, b); if (l >= r || l < 1e-4) continue; const nx = a / l, nz = b / l, vn = -(d.v[k] * nx + d.v[k + 2] * nz); if (vn > 1.4) mark(d, i, vn, "wall"); x[k] += nx * (r - l); x[k + 2] += nz * (r - l); rub(d, i, 0.35, r - l, 0, 0, 0, nx, 0, nz); } }
  }
  // кузов: { x, y, z — земля под серединой, R — оси (как в physics.js), hw, L, top(d), bot, vx, vy, vz, wy }
  function hulls(d) {
    const { x } = d; for (const c of d.hulls) {
      const R = c.R; for (let i = 0; i < N; i++) {
        const k = i * 3, r = RAD[i], a = x[k] - c.x, b = x[k + 1] - c.y, e = x[k + 2] - c.z, u = R[0] * a + R[1] * b + R[2] * e; if (abs(u) > c.hw + r) continue; const w = R[6] * a + R[7] * b + R[8] * e, s = w + c.L / 2; if (s < -r || s > c.L + r) continue; const y = R[3] * a + R[4] * b + R[5] * e, q = clamp(s, 0, c.L), top = c.top(q); if (y > top + r || y + r * 0.6 < c.bot) continue;
        // скорость кузова в этой точке и где точка была шаг назад относительно него
        const vx = c.vx + c.wy * e, vz = c.vz - c.wy * a, rx = d.v[k] - vx, ry = d.v[k + 1] - c.vy, rz = d.v[k + 2] - vz, du = (R[0] * rx + R[1] * ry + R[2] * rz) * H, dw = (R[6] * rx + R[7] * ry + R[8] * rz) * H, dy = (R[3] * rx + R[4] * ry + R[5] * rz) * H;
        const eps = 0.012, wasF = s - dw < -r + eps, wasB = s - dw > c.L + r - eps, wasS = abs(u - du) > c.hw + r - eps, wasT = y - dy > c.top(clamp(s - dw, 0, c.L)) + r - 0.03; let nu = 0, ny = 0, nw = 0, dp = 0, pf = s + r, pb = c.L + r - s, ps = c.hw + r - abs(u), pt = top + r - y; const slope = clamp((c.top(Math.min(c.L, q + 0.12)) - c.top(Math.max(0, q - 0.12))) / 0.24, -2.4, 2.4), nl = 1 / Math.sqrt(1 + slope * slope); pt *= nl;
        let m = wasT ? 3 : wasF ? 0 : wasS ? 2 : wasB ? 1 : -1; if (m < 0) { const best = Math.min(pf, pb, ps, pt); m = best === pt ? 3 : best === pf ? 0 : best === ps ? 2 : 1; }
        if (m === 0) { nw = -1; dp = pf; } else if (m === 1) { nw = 1; dp = pb; } else if (m === 2) { nu = Math.sign(u) || 1; dp = ps; } else { ny = nl; nw = -slope * nl; dp = pt; }
        const nx = R[0] * nu + R[3] * ny + R[6] * nw, n1 = R[1] * nu + R[4] * ny + R[7] * nw, nz = R[2] * nu + R[5] * ny + R[8] * nw, vn = -(rx * nx + ry * n1 + rz * nz); if (vn > 0.8) { mark(d, i, vn, "car"); d.hit.car = c.who; }
        dp = Math.min(dp, 0.09 + Math.max(0, vn) * H); x[k] += nx * dp; x[k + 1] += n1 * dp; x[k + 2] += nz * dp; const ex = dp - Math.max(0, vn) * H * 1.18; if (ex > 0) { d.p[k] += nx * ex; d.p[k + 1] += n1 * ex; d.p[k + 2] += nz * ex; } const j = (MASS[i] * dp) / H; c.jx -= nx * j; c.jy -= n1 * j; c.jz -= nz * j; rub(d, i, 0.35, dp, vx * H, c.vy * H, vz * H, nx, n1, nz);
      }
    }
  }
  function bonds(S, x) {
    const { I, J2, lo, hi, K, C, n } = S; for (let c = 0; c < n; c++) {
      const a = I[c], b = J2[c], i = a * 3, j = b * 3, dx = x[i] - x[j], dy = x[i + 1] - x[j + 1], dz = x[i + 2] - x[j + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, t = l < lo[c] ? lo[c] : l > hi[c] ? hi[c] : -1; if (t < 0) continue; const wa = IM[a], wb = IM[b], f = clamp((l - t) * K[c], -C[c], C[c]) / (l * (wa + wb)), p = f * wa, q = f * wb; x[i] -= dx * p; x[i + 1] -= dy * p; x[i + 2] -= dz * p; x[j] += dx * q; x[j + 1] += dy * q; x[j + 2] += dz * q;
    }
  }
  // суставы гнутся только в свою сторону: спина назад чуть-чуть, колени вперёд, бедро назад недалеко
  function hinges(S, x) {
    let ax = x[HR * 3] - x[HL * 3], ay = x[HR * 3 + 1] - x[HL * 3 + 1], az = x[HR * 3 + 2] - x[HL * 3 + 2], l = 1 / (hyp(ax, ay, az) || 1); ax *= l; ay *= l; az *= l; let ux = x[0] - (x[3] + x[6]) / 2, uy = x[1] - (x[4] + x[7]) / 2, uz = x[2] - (x[5] + x[8]) / 2; let bx = ay * uz - az * uy, by = az * ux - ax * uz, bz = ax * uy - ay * ux; l = 1 / (hyp(bx, by, bz) || 1); bx *= l; by *= l; bz *= l; // b смотрит назад
    { const tx = x[NK * 3] - x[0], ty = x[NK * 3 + 1] - x[1], tz = x[NK * 3 + 2] - x[2], s = (tx * bx + ty * by + tz * bz) / S.trunk - 0.42; if (s > 0) { const k = s * S.trunk * 0.3; for (const i of [NK, SL, SR, HD]) { x[i * 3] -= bx * k; x[i * 3 + 1] -= by * k; x[i * 3 + 2] -= bz * k; } for (const i of [HL, HR]) { x[i * 3] -= bx * k; x[i * 3 + 1] -= by * k; x[i * 3 + 2] -= bz * k; } x[0] += bx * k; x[1] += by * k; x[2] += bz * k; } }
    for (const [h, k, f] of [[HL * 3, KL * 3, FL * 3], [HR * 3, KR * 3, FR * 3]]) {
      let tx = x[k] - x[h], ty = x[k + 1] - x[h + 1], tz = x[k + 2] - x[h + 2]; const e = (tx * bx + ty * by + tz * bz) / S.thigh - 0.45; if (e > 0) { const q = e * S.thigh * 0.45; x[k] -= bx * q; x[k + 1] -= by * q; x[k + 2] -= bz * q; tx = x[k] - x[h]; ty = x[k + 1] - x[h + 1]; tz = x[k + 2] - x[h + 2]; }
      const sx = x[f] - x[k], sy = x[f + 1] - x[k + 1], sz = x[f + 2] - x[k + 2], nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx, v = (nx * ax + ny * ay + nz * az) / (S.thigh * S.shin); if (v < 0.01) continue; // переразогнуто
      let gx = ay * tz - az * ty, gy = az * tx - ax * tz, gz = ax * ty - ay * tx; l = 1 / (hyp(gx, gy, gz) || 1); const q = Math.min(0.06, v * S.shin * 0.3); gx *= l * q; gy *= l * q; gz *= l * q; x[k] += gx; x[k + 1] += gy; x[k + 2] += gz; x[f] -= gx; x[f + 1] -= gy; x[f + 2] -= gz; x[h] -= gx * 0.4; x[h + 1] -= gy * 0.4; x[h + 2] -= gz * 0.4;
    }
  }
  function step(d, dt) {
    if (d.asleep) return; d.t += dt; d.acc = Math.min(d.acc + dt, 0.07); d.hit.v = 0; d.hit.car = null; const { x, p, v, S } = d; for (const c of d.hulls) c.jx = c.jy = c.jz = 0; let top = 0;
    while (d.acc >= H) {
      d.acc -= H; let mx = 0, my = 0, mz = 0; for (let i = 0; i < N; i++) { mx += v[i * 3] * MASS[i]; my += v[i * 3 + 1] * MASS[i]; mz += v[i * 3 + 2] * MASS[i]; } const M = 1 / 83; mx *= M; my *= M; mz *= M; const hv = hyp(mx, mz), cut = hv > 16 ? 16 / hv : 1, cuy = my > 6.5 ? 6.5 - my : 0; if (cut < 1 || cuy) for (let i = 0; i < N; i++) { v[i * 3] += mx * (cut - 1); v[i * 3 + 1] += cuy; v[i * 3 + 2] += mz * (cut - 1); } mx *= cut; my += cuy; mz *= cut; const calm = H * (d.t < 0.6 ? 1.1 : 2.2);
      for (let i = 0; i < N; i++) { const k = i * 3; v[k] += (mx - v[k]) * calm; v[k + 1] += (my - v[k + 1]) * calm - G9 * H; v[k + 2] += (mz - v[k + 2]) * calm; p[k] = x[k]; p[k + 1] = x[k + 1]; p[k + 2] = x[k + 2]; x[k] += v[k] * H; x[k + 1] += v[k + 1] * H; x[k + 2] += v[k + 2] * H; }
      for (const c of d.hulls) { c.x += c.vx * H; c.y += c.vy * H; c.z += c.vz * H; }
      if (d.hulls.length) hulls(d); if (d.segs.length || d.posts.length) walls(d); ground(d, true); for (let it = 0; it < 7; it++) { bonds(S, x); if (it & 1) hinges(S, x); if (it > 3) ground(d, false); } if (d.hulls.length) hulls(d); if (d.segs.length || d.posts.length) walls(d);
      top = 0; for (let i = 0; i < N * 3; i++) { v[i] = clamp((x[i] - p[i]) / H, -34, 34); top = Math.max(top, abs(v[i])); }
    }
    if (!Number.isFinite(x[0] + x[20] + x[40])) { d.bad = true; d.asleep = true; return; } d.still = top < 0.35 && !d.hulls.some((c) => hyp(c.vx, c.vz) > 0.5) ? d.still + dt : 0; if (d.still > 0.35) { d.asleep = true; v.fill(0); }
  }

  // ───────── точки → повороты костей ─────────
  // повернуть подсказку вокруг кости к нужной оси, не быстрее чем можно
  const hx = [0, 0, 0]; function steer(R, b, dx, dy, dz, tx, ty, tz, k) {
    const c = b * 9; let l = 1 / (hyp(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l; let ax = R[c], ay = R[c + 3], az = R[c + 6], q = ax * dx + ay * dy + az * dz; ax -= q * dx; ay -= q * dy; az -= q * dz; l = hyp(ax, ay, az); if (l < 0.05) { hx[0] = tx; hx[1] = ty; hx[2] = tz; return; } ax /= l; ay /= l; az /= l; q = tx * dx + ty * dy + tz * dz; tx -= q * dx; ty -= q * dy; tz -= q * dz; l = hyp(tx, ty, tz); if (l < 0.05) { hx[0] = ax; hx[1] = ay; hx[2] = az; return; } tx /= l; ty /= l; tz /= l;
    const sx = ay * tz - az * ty, sy = az * tx - ax * tz, sz = ax * ty - ay * tx, g = Math.atan2(sx * dx + sy * dy + sz * dz, ax * tx + ay * ty + az * tz) * k, cs = Math.cos(g), sn = Math.sin(g); hx[0] = ax * cs + (dy * az - dz * ay) * sn; hx[1] = ay * cs + (dz * ax - dx * az) * sn; hx[2] = az * cs + (dx * ay - dy * ax) * sn;
  }
  function frames(d, dt) {
    const { x, R, T, S } = d, g = (a, b, i) => x[a * 3 + i] - x[b * 3 + i], k1 = 1 - Math.exp(-dt * 9), mx = (x[HL * 3] + x[HR * 3]) / 2, my = (x[HL * 3 + 1] + x[HR * 3 + 1]) / 2, mz = (x[HL * 3 + 2] + x[HR * 3 + 2]) / 2;
    fit(f0, g(HR, HL, 0), g(HR, HL, 1), g(HR, HL, 2), x[0] - mx, x[1] - my, x[2] - mz); mulT(R, B.hips * 9, f0, S.hipR); fit(f0, g(NK, W, 0), g(NK, W, 1), g(NK, W, 2), g(SR, SL, 0), g(SR, SL, 1), g(SR, SL, 2)); mulT(R, B.chest * 9, f0, S.chR); half(R, B.spine, B.hips, B.chest);
    const c = B.chest * 9; fit(f0, g(HD, NK, 0), g(HD, NK, 1), g(HD, NK, 2), R[c], R[c + 3], R[c + 6]); mulT(R, B.head * 9, f0, S.hdR); half(R, B.neck, B.chest, B.head); copy(R, B.clavL, B.chest); copy(R, B.clavR, B.chest);
    for (const [s, e, a, bA, bF, bH, f, t, th] of [[SL, EL, AL, B.armL, B.foreL, B.handL, B.fingL, B.tipL, B.thumbL], [SR, ER, AR, B.armR, B.foreR, B.handR, B.fingR, B.tipR, B.thumbR]]) {
      const ux = g(e, s, 0), uy = g(e, s, 1), uz = g(e, s, 2), vx = g(a, e, 0), vy = g(a, e, 1), vz = g(a, e, 2), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, bend = clamp((hyp(nx, ny, nz) / ((hyp(ux, uy, uz) || 1) * (hyp(vx, vy, vz) || 1))) * 1.5, 0, 1); steer(R, bA, ux, uy, uz, nx, ny, nz, k1 * bend * bend); limb(R, bA, ux, uy, uz, hx[0], hx[1], hx[2]); const m = bA * 9; steer(R, bF, vx, vy, vz, R[m], R[m + 3], R[m + 6], k1 * 0.5); limb(R, bF, vx, vy, vz, hx[0], hx[1], hx[2]);
      const z = s === SL ? 1 : -1; turnBy(R, bH, bF, 0.09, 0, z * 0.06, 0.994); turnBy(R, f, bH, 0, 0, z * 0.19, 0.982); turnBy(R, t, f, 0, 0, z * 0.19, 0.982); copy(R, th, bH);
    }
    const hp = B.hips * 9; for (const [h, n, f, t, bL, bS, bF, bT, i] of [[HL, KL, FL, TL, B.legL, B.shinL, B.footL, B.toeL, 0], [HR, KR, FR, TR, B.legR, B.shinR, B.footR, B.toeR, 1]]) {
      const ux = g(n, h, 0), uy = g(n, h, 1), uz = g(n, h, 2), vx = g(f, n, 0), vy = g(f, n, 1), vz = g(f, n, 2), nx = -(uy * vz - uz * vy), ny = -(uz * vx - ux * vz), nz = -(ux * vy - uy * vx), l = hyp(nx, ny, nz) || 1, b = clamp((l / (S.thigh * S.shin)) * 2, 0, 1) ** 2; steer(R, bL, ux, uy, uz, R[hp] * (1 - b) + (nx / l) * b, R[hp + 3] * (1 - b) + (ny / l) * b, R[hp + 6] * (1 - b) + (nz / l) * b, k1); limb(R, bL, ux, uy, uz, hx[0], hx[1], hx[2]); const m = bL * 9; limb(R, bS, vx, vy, vz, R[m], R[m + 3], R[m + 6]); fit(f0, g(t, f, 0), g(t, f, 1), g(t, f, 2), R[m], R[m + 3], R[m + 6]); mulT(R, bF * 9, f0, S.ftR[i]); copy(R, bT, bF);
    }
    const o = S.hipOff; T[0] = mx + R[0] * o[0] + R[1] * o[1] + R[2] * o[2]; T[1] = my + R[3] * o[0] + R[4] * o[1] + R[5] * o[2]; T[2] = mz + R[6] * o[0] + R[7] * o[1] + R[8] * o[2]; chain(d);
  }
  // суставы по цепочке от таза
  function chain(d) { const { R, T, S } = d; for (let b = 1; b < NB; b++) { const p = par[b], o = S.off[b], r = p * 9; T[b * 3] = T[p * 3] + R[r] * o[0] + R[r + 1] * o[1] + R[r + 2] * o[2]; T[b * 3 + 1] = T[p * 3 + 1] + R[r + 3] * o[0] + R[r + 4] * o[1] + R[r + 5] * o[2]; T[b * 3 + 2] = T[p * 3 + 2] + R[r + 6] * o[0] + R[r + 7] * o[1] + R[r + 8] * o[2]; } }
  // матрицы для видеокарты: 27 костей по три строки, начало в (ox, oz)
  function skin(d, A, k, ox, oz) { const { R, T, S } = d; for (let b = 0; b < NB; b++) { const m = S.post[b], r = b * 9; for (let i = 0; i < 3; i++) { const a = R[r + i * 3], e = R[r + i * 3 + 1], f = R[r + i * 3 + 2]; A[k++] = a * m[0] + e * m[4] + f * m[8]; A[k++] = a * m[1] + e * m[5] + f * m[9]; A[k++] = a * m[2] + e * m[6] + f * m[10]; A[k++] = a * m[3] + e * m[7] + f * m[11] + T[b * 3 + i] - (i === 0 ? ox : i === 2 ? oz : 0); } } }

  // ───────── поза ⇄ повороты в осях родителя ─────────
  const tq = new THREE.Quaternion(), tv = new THREE.Vector3(), Ry = new Float64Array(9);
  // снять повороты: root = [x, y, z, dir]
  function locals(d, root, Qo = d.q, P = d.hp) { const { R, T } = d, c = Math.cos(root[3]), s = Math.sin(root[3]); for (let b = 1; b < NB; b++) quatOf(Qo, b * 4, R, par[b], b); for (let i = 0; i < 3; i++) { Ry[i] = c * R[i] - s * R[6 + i]; Ry[3 + i] = R[3 + i]; Ry[6 + i] = s * R[i] + c * R[6 + i]; } quatOf(Qo, 0, Ry, -1, 0); const x = T[0] - root[0], z = T[2] - root[2]; P[0] = c * x - s * z; P[1] = T[1] - root[1]; P[2] = s * x + c * z; }
  // и обратно: повороты → кости в мире
  function globals(d, root, Qi = d.q, P = d.hp) {
    const { R, T } = d, c = Math.cos(root[3]), s = Math.sin(root[3]), m = f1; for (let b = 0; b < NB; b++) { const k = b * 4; if (b) { turnBy(R, b, par[b], Qi[k], Qi[k + 1], Qi[k + 2], Qi[k + 3]); continue; } const x = Qi[0], y = Qi[1], z = Qi[2], w = Qi[3]; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * w); m[2] = 2 * (x * z + y * w); m[3] = 2 * (x * y + z * w); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - x * w); m[6] = 2 * (x * z - y * w); m[7] = 2 * (y * z + x * w); m[8] = 1 - 2 * (x * x + y * y); for (let i = 0; i < 3; i++) { R[i] = c * m[i] + s * m[6 + i]; R[3 + i] = m[3 + i]; R[6 + i] = -s * m[i] + c * m[6 + i]; } }
    T[0] = root[0] + c * P[0] + s * P[2]; T[1] = root[1] + P[1]; T[2] = root[2] - s * P[0] + c * P[2]; chain(d);
  }
  // запись движения в те же повороты
  function sample(S, name, t, Qo, P) {
    const c = CLIPS[name], F = motion.fixOf(S.sx), L = motion.liftOf(S.sx)[name], one = c.kind === "rise", f = one ? clamp(t, 0, 1) * (c.n - 1) : (t - Math.floor(t)) * c.n, i = Math.min(c.n - 1, Math.floor(f)), j = one ? Math.min(c.n - 1, i + 1) : (i + 1) % c.n, k = f - i, NJ = JOINTS.length, ps = (c.ps || 1) / 32000;
    for (let b = 0; b < NB; b++) { const q = JI[b], n = NAMES[b]; if (q >= 0) { const a = (i * NJ + q) * 4, e = (j * NJ + q) * 4, Z = c.q, s = Z[a] * Z[e] + Z[a + 1] * Z[e + 1] + Z[a + 2] * Z[e + 2] + Z[a + 3] * Z[e + 3] < 0 ? -k : k; motion.turn(tq.set(Z[a] * (1 - k) + Z[e] * s, Z[a + 1] * (1 - k) + Z[e + 1] * s, Z[a + 2] * (1 - k) + Z[e + 2] * s, Z[a + 3] * (1 - k) + Z[e + 3] * s).normalize(), F[q]); } else if (/^fing|^tip/.test(n)) tq.set(0, 0, n.endsWith("L") ? 0.179 : -0.179, 0.984); else tq.identity(); Qo[b * 4] = tq.x; Qo[b * 4 + 1] = tq.y; Qo[b * 4 + 2] = tq.z; Qo[b * 4 + 3] = tq.w; }
    const o = S.J[0], a = i * 3, e = j * 3, m = (n) => (c.p[a + n] * (1 - k) + c.p[e + n] * k) * ps; P[0] = o[0] + m(0) * S.leg * (S.w / S.h); P[1] = o[1] + (m(1) + (one ? 0 : L[i] * (1 - k) + L[j] * k)) * S.leg; P[2] = o[2] + m(2) * S.leg * (S.w / S.h);
  }
  function mix(A, C, k, o) { for (let b = 0; b < NB * 4; b += 4) { const s = A[b] * C[b] + A[b + 1] * C[b + 1] + A[b + 2] * C[b + 2] + A[b + 3] * C[b + 3] < 0 ? -k : k, j = 1 - k; let x = A[b] * j + C[b] * s, y = A[b + 1] * j + C[b + 1] * s, z = A[b + 2] * j + C[b + 2] * s, w = A[b + 3] * j + C[b + 3] * s; const l = 1 / (hyp(x, y, z, w) || 1); o[b] = x * l; o[b + 1] = y * l; o[b + 2] = z * l; o[b + 3] = w * l; } }
  const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  // ───────── встаёт ─────────
  const RISE = Object.keys(CLIPS).filter((n) => CLIPS[n].kind === "rise"), qa = new Float32Array(NB * 4), pa = [0, 0, 0];
  const faceUp = (d) => -d.R[B.chest * 9 + 5]; // куда смотрит грудь: 1 — в небо
  function rise(d, name, speed = 1) {
    const up = faceUp(d) > 0, S = d.S; name ||= (() => { const L = RISE.filter((n) => !!CLIPS[n].back === up); return L[Math.floor(Math.random() * L.length)]; })(); if (!name) return false; const c = CLIPS[name], save = [d.R.slice(), d.T.slice()];
    sample(S, name, 0, qa, pa); globals(d, [0, 0, 0, 0], qa, pa); const bx = d.T[B.neck * 3] - d.T[0], bz = d.T[B.neck * 3 + 2] - d.T[2], P0 = [d.T[0], d.T[2]]; d.R.set(save[0]); d.T.set(save[1]); const th = Math.atan2(d.T[B.neck * 3] - d.T[0], d.T[B.neck * 3 + 2] - d.T[2]) - Math.atan2(bx, bz), cs = Math.cos(th), sn = Math.sin(th);
    d.root = [d.T[0] - (P0[0] * cs + P0[1] * sn), 0, d.T[2] - (-P0[0] * sn + P0[1] * cs), th]; locals(d, d.root); d.rise = { name, t: 0, sec: c.sec / speed, q0: d.q.slice(), p0: d.hp.slice(), low: 0, sx: 0, sz: 0 }; return true;
  }
  // нижняя точка тела: по ней ставим на землю
  const LOW = [["footL", 0.066], ["footR", 0.066], ["toeL", 0.012], ["toeR", 0.012], ["shinL", 0.055], ["shinR", 0.055], ["handL", 0.03], ["handR", 0.03], ["hips", 0.12], ["foreL", 0.04], ["foreR", 0.04], ["chest", 0.1], ["armL", 0.06], ["armR", 0.06]].map(([n, r]) => [BI[n], r]);
  function lowest(d) { let l = 9; for (const [b, r] of LOW) l = Math.min(l, d.T[b * 3 + 1] - r); return l; }
  // шаг подъёма: true — встал. d.root — где он теперь стоит
  function riseStep(d, dt) {
    const r = d.rise; r.t += dt; const u = r.t / r.sec, k = smooth(r.t / 0.75); sample(d.S, r.name, u, qa, pa); mix(r.q0, qa, k, d.q); for (let i = 0; i < 3; i++) d.hp[i] = r.p0[i] * (1 - k) + pa[i] * k; const root = [d.root[0] + r.sx * smooth(u), d.gy - 0.02, d.root[2] + r.sz * smooth(u), d.root[3]]; root[1] = 0; globals(d, root); const l = lowest(d) - 0.05, want = r.t < 0.05 ? 0 : -l; r.low += (clamp(want, -0.25, 0.25) - r.low) * Math.min(1, dt * 9); d.hp[1] += r.low * k; for (let b = 0; b < NB; b++) d.T[b * 3 + 1] += r.low * k; return u >= 1;
  }
  // плавно отдать тело обычному движению: name и t — что сейчас играет, k: 0 поза куклы → 1 обычная
  function fade(d, root, name, t, k) { sample(d.S, name, t, qa, pa); mix(d.q0 || d.q, qa, k, d.q); const p = d.p0 || d.hp; for (let i = 0; i < 3; i++) d.hp[i] = p[i] * (1 - k) + pa[i] * k; globals(d, root); }
  const keep = (d, root) => { locals(d, root); d.q0 = d.q.slice(); d.p0 = d.hp.slice(); };

  // ───────── модели ─────────
  // готовая модель (герой, менты): поставить её кости. Корень модели стоит в root
  function toRig(d, h, root, k = 1) { if (root) locals(d, root); if (k < 1) h.hips.position.add(h.inner.position); h.inner.position.set(0, 0, 0); h.inner.rotation.set(0, 0, 0); const q = d.q; h.bones.forEach((b, i) => { tq.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); if (k >= 1) b.quaternion.copy(tq); else b.quaternion.slerp(tq, k); }); tv.set(d.hp[0] / d.S.w, d.hp[1] / d.S.h, d.hp[2] / d.S.w); if (k >= 1) h.hips.position.copy(tv); else h.hips.position.lerp(tv, k); }
  // снять позу с модели
  function fromRig(h) { h.root.updateWorldMatrix(true, true); const R = new Float64Array(NB * 9), T = new Float64Array(NB * 3); h.bones.forEach((b, i) => { const e = b.matrixWorld.elements; for (let c = 0; c < 3; c++) { const l = 1 / (hyp(e[c * 4], e[c * 4 + 1], e[c * 4 + 2]) || 1); for (let r = 0; r < 3; r++) R[i * 9 + r * 3 + c] = e[c * 4 + r] * l; } T[i * 3] = e[12]; T[i * 3 + 1] = e[13]; T[i * 3 + 2] = e[14]; }); return { R, T }; }
  // снять позу с записи: стоит в (x, y, z), смотрит в dir
  function fromClip(sx, w, h, name, t, x, y, z, dir) { const S = skel(sx, w, h), d = { S, R: new Float64Array(NB * 9), T: new Float64Array(NB * 3), q: qa, hp: pa }; sample(S, name, t, qa, pa); globals(d, [x, y, z, dir], qa, pa); return { R: d.R, T: d.T }; }
  return { N, NB, RAD, MASS, make, kick, spin, step, frames, skin, locals, globals, sample, rise, riseStep, fade, keep, toRig, fromRig, fromClip, faceUp, lowest, smooth, skel, RISE, P: { W, HL, HR, SL, SR, NK, HD, EL, ER, AL, AR, KL, KR, FL, FR, TL, TR } };
}
