// Набор деталей для настоящих фасадов: стена с проёмами, окна с откосами и наличниками, карнизы, колонны, пилястры,
// фронтоны, балюстрады. Всё пишется в тот же буфер, что и стены квартала (citymesh.js), поэтому лишних проходов нет.
//
// Оси стены: s — вдоль, слева направо, если стоять на улице; y — вверх; o — наружу от стены.
// kit(fac, ring, H, sd, detail) → { faces, … }: faces — стены по рёбрам контура, у каждой свои функции рисования.
import { ringArea } from "./geo.js";

// номер материала в шейдере фасадов (cityart.js), плюс один
export const M = { plaster: 1, stucco: 2, peeling: 3, brick: 4, brickold: 5, panel: 6, ceramic: 7, lime: 8, granite: 9, plank: 10, bitumen: 11, rubble: 12, shutter: 13, concrete: 14 };
// что за поверхность: камень, окно, витрина, мелкий переплёт, арочное окно, позолота, стеклянная стена, дверь, решётка, рельеф
export const K = { stone: 0, win: 1, shop: 2, grid: 3, arch: 4, gold: 5, glass: 6, door: 7, rail: 8, relief: 9 };

// рабочие массивы одной грани: заводить их заново на каждый кирпичик слишком дорого
const QP = new Float64Array(12), QN = new Float64Array(12), QX = [[0, 0, 0, 0], null], TRI = [0, 1, 2], TRIB = [0, 2, 1], QUAD = [0, 1, 2, 0, 2, 3], QUADB = [0, 2, 1, 0, 3, 2];

export function facadeKit(THREE, fac, ring, H, sd = 1, detail = 2) {
  const c3 = new THREE.Color(), memo = new Map(), lin = (h) => { if (Array.isArray(h)) return h; let v = memo.get(h); if (!v) { c3.set(h); memo.set(h, (v = [c3.r, c3.g, c3.b])); } return v; };
  let seed = Math.floor(sd * 7) % 89; const next = () => (seed = (seed + 37) % 997);
  const n = ring.length / 2, sg = ringArea(ring) > 0 ? 1 : -1, faces = [];
  const edge = (i) => { const a = ((i % n) + n) % n, b = (a + 1) % n, dx = ring[b * 2] - ring[a * 2], dz = ring[b * 2 + 1] - ring[a * 2 + 1], L = Math.hypot(dx, dz) || 1e-6; return { i: a, ax: ring[a * 2], az: ring[a * 2 + 1], bx: ring[b * 2], bz: ring[b * 2 + 1], L, nx: (dz / L) * sg, nz: (-dx / L) * sg }; };
  // насколько длиннее профиль на углу: у выпуклого угла карниз выходит дальше стены, у вогнутого не доходит
  const mitre = (e, q) => { const cs = e.nx * q.nx + e.nz * q.nz, sn = e.nx * q.nz - e.nz * q.nx, away = q.i === (e.i + 1) % n ? [q.bx - q.ax, q.bz - q.az] : [q.ax - q.bx, q.az - q.bz], out = away[0] * e.nx + away[1] * e.nz; if (Math.abs(sn) < 0.02) return 0; const t = Math.min(1.6, Math.abs((1 - cs) / sn)); return out < 0 ? t : -t; };

  function face(e) {
    const F = { i: e.i, L: e.L, nx: e.nx, nz: e.nz, rx: e.nz, rz: -e.nx }, prev = edge(e.i - 1), nxt = edge(e.i + 1);
    const flip = (e.bx - e.ax) * F.rx + (e.bz - e.az) * F.rz < 0; F.ax = flip ? e.bx : e.ax; F.az = flip ? e.bz : e.az; const mp = mitre(e, prev), mn = mitre(e, nxt); F.e0 = flip ? mn : mp; F.e1 = flip ? mp : mn;
    F.mx = (e.ax + e.bx) / 2; F.mz = (e.az + e.bz) / 2;
    const at = (s, y, o) => [F.ax + F.rx * s + F.nx * o, y, F.az + F.rz * s + F.nz * o], dirW = (a) => [F.rx * a[0] + F.nx * a[2], a[1], F.rz * a[0] + F.nz * a[2]];
    // четырёхугольник: точки [s, y, o] по кругу, нормаль в осях стены (одна или своя у каждой точки), uv — для стёкол
    function quad(P, N, col, A, uv, W) {
      const cnt = P.length, { rx, rz, nx, nz, ax, az } = F, many = Array.isArray(N[0]); let o = 0;
      for (let i = 0; i < cnt; i++, o += 3) { const p = P[i]; QP[o] = ax + rx * p[0] + nx * p[2]; QP[o + 1] = p[1]; QP[o + 2] = az + rz * p[0] + nz * p[2]; if (!i || many) { const a = many ? N[i] : N; QN[o] = rx * a[0] + nx * a[2]; QN[o + 1] = a[1]; QN[o + 2] = rz * a[0] + nz * a[2]; } }
      const ux = QP[3] - QP[0], uy = QP[4] - QP[1], uz = QP[5] - QP[2], vx = QP[6] - QP[0], vy = QP[7] - QP[1], vz = QP[8] - QP[2];
      const up = (uy * vz - uz * vy) * QN[0] + (uz * vx - ux * vz) * QN[1] + (ux * vy - uy * vx) * QN[2] > 0, C = lin(col), O = cnt === 3 ? (up ? TRI : TRIB) : up ? QUAD : QUADB, W4 = QX[0];
      W4[2] = W ? W[0] : F.L; W4[3] = W ? W[1] : H; QX[1] = A;
      for (let t = 0; t < O.length; t++) { const k = O[t], p = P[k], q = k * 3, m = many ? q : 0, u = uv ? uv[k][0] : p[0] + p[2], v = uv ? uv[k][1] : p[1]; W4[0] = u; W4[1] = v; fac.v(QP[q], QP[q + 1], QP[q + 2], QN[m], QN[m + 1], QN[m + 2], C, u, v, QX); }
    }
    const skin = (mt, ex = 0) => [29, mt * 10, 1, ex], glass = (kind, ex = 0) => [29, kind, next(), ex];
    // прямоугольный выступ. skip: какие грани не нужны (l, r, t, b, f)
    function box(s0, s1, y0, y1, o0, o1, col, mt = M.plaster, skip = "", ex = 0) {
      const A = skin(mt, ex); if (!skip.includes("f")) quad([[s0, y0, o1], [s1, y0, o1], [s1, y1, o1], [s0, y1, o1]], [0, 0, 1], col, A);
      if (!skip.includes("l")) quad([[s0, y0, o0], [s0, y0, o1], [s0, y1, o1], [s0, y1, o0]], [-1, 0, 0], col, A); if (!skip.includes("r")) quad([[s1, y0, o0], [s1, y0, o1], [s1, y1, o1], [s1, y1, o0]], [1, 0, 0], col, A);
      if (!skip.includes("t")) quad([[s0, y1, o0], [s1, y1, o0], [s1, y1, o1], [s0, y1, o1]], [0, 1, 0], col, A); if (!skip.includes("b")) quad([[s0, y0, o0], [s1, y0, o0], [s1, y0, o1], [s0, y0, o1]], [0, -1, 0], col, A);
    }
    // профиль, вытянутый вдоль стены: точки [вынос, высота] снизу вверх. На углах дома режется под угол
    function mould(prof, s0, s1, col, mt = M.plaster, c0 = s0 < 0.02 ? F.e0 : null, c1 = s1 > F.L - 0.02 ? F.e1 : null) {
      const A = skin(mt), a = (o) => s0 - (c0 == null ? 0 : o * c0), b = (o) => s1 + (c1 == null ? 0 : o * c1);
      for (let k = 0; k + 1 < prof.length; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], l = Math.hypot(o1 - o0, y1 - y0); if (l < 1e-4) continue; const N = [0, -(o1 - o0) / l, (y1 - y0) / l]; quad([[a(o0), y0, o0], [b(o0), y0, o0], [b(o1), y1, o1], [a(o1), y1, o1]], N, col, A); }
      for (const [c, s, d] of [[c0, s0, -1], [c1, s1, 1]]) if (c == null) for (let k = 0; k + 1 < prof.length; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1]; if (Math.abs(y1 - y0) < 1e-4) continue; quad([[s, y0, 0], [s, y0, o0], [s, y1, o1], [s, y1, 0]], [d, 0, 0], col, A); }
    }
    // карниз: h — высота, p — вынос; под полкой зубчики
    function cornice(s0, s1, y, h, p, col, o = {}) {
      const mt = o.mt || M.plaster, b = o.b || 0; mould([[b, y], [b + p * 0.12, y], [b + p * 0.16, y + h * 0.12], [b + p * 0.20, y + h * 0.40], [b + p * 0.36, y + h * 0.46], [b + p * 0.84, y + h * 0.52], [b + p * 0.84, y + h * 0.70], [b + p * 0.90, y + h * 0.74], [b + p, y + h * 0.94], [b + p, y + h], [0, y + h]], s0, s1, col, mt, o.c0, o.c1);
      if (detail && o.dent !== 0) { const w = o.dent || 0.22, st = (o.step || w * 2) * (detail > 1 ? 1 : 1.6), N = Math.max(1, Math.round((s1 - s0) / st)), q = (s1 - s0) / N; for (let k = 0; k < N; k++) { const s = s0 + (k + 0.5) * q; box(s - w / 2, s + w / 2, y + h * 0.20, y + h * 0.47, b + p * 0.18, b + p * (o.deep || 0.42), col, mt, "t"); } }
    }
    const band = (s0, s1, y, h, p, col, mt = M.plaster, c0, c1) => mould([[0, y], [p * 0.8, y], [p, y + h * 0.18], [p, y + h * 0.82], [p * 0.8, y + h], [0, y + h]], s0, s1, col, mt, c0, c1);

    // стена с дырками: holes — [s0, s1, y0, y1, арка ли]
    function wall(s0, s1, y0, y1, holes, col, mt = M.plaster, ex = 0, o = 0) {
      const A = skin(mt, ex), X = [s0, s1]; for (const h of holes) { if (h[0] > s0 && h[0] < s1) X.push(h[0]); if (h[1] > s0 && h[1] < s1) X.push(h[1]); } X.sort((a, b) => a - b);
      for (let k = 0; k + 1 < X.length; k++) {
        const a = X[k], b = X[k + 1]; if (b - a < 0.004) continue; const m = (a + b) / 2, L = holes.filter((h) => h[0] < m && h[1] > m && h[3] > y0 && h[2] < y1).sort((p, q) => p[2] - q[2]); let y = y0; const strip = (p, q) => { if (q - p > 0.004) quad([[a, p, o], [b, p, o], [b, q, o], [a, q, o]], [0, 0, 1], col, A); };
        for (const h of L) { strip(y, Math.min(y1, h[2])); y = Math.max(y, h[3]); } strip(y, y1);
      }
      for (const h of holes) if (h[4]) { // углы над аркой
        const r = (h[1] - h[0]) / 2, c = (h[0] + h[1]) / 2, ys = h[3] - r * h[4], N = 10; for (let k = 0; k < N; k++) { const a = Math.PI - (k / N) * Math.PI, b = Math.PI - ((k + 1) / N) * Math.PI, x0 = c + Math.cos(a) * r, x1 = c + Math.cos(b) * r; quad([[x0, ys + Math.sin(a) * r * h[4], o], [x1, ys + Math.sin(b) * r * h[4], o], [x1, h[3], o], [x0, h[3], o]], [0, 0, 1], col, A); }
      }
    }
    // окно: стекло в глубине, откосы, наличник, сандрик, подоконник. Возвращает дырку для стены
    function win(s, y, w, h, o = {}) {
      const { rev = 0.24, sur = 0.16, sp = 0.05, col = "#e6dcc6", rc = col, arch = 0, kind = arch ? K.arch : K.win, fr = 0, sand = 0, sill = 1, key = 0, b = 0, mt = M.plaster } = o, s0 = s - w / 2, s1 = s + w / 2, y1 = y + h, r = w / 2, ys = y1 - r * arch, i = b - rev, A = skin(mt), G = glass(kind, fr), W = [w, h], R = [];
      if (arch) { const N = 10; for (let k = 0; k <= N; k++) { const a = Math.PI - (k / N) * Math.PI; R.push([s + Math.cos(a) * r, ys + Math.sin(a) * r * arch]); } }
      const uv = (p) => [p[0] - s0, p[1] - y]; quad([[s0, y, i], [s1, y, i], [s1, ys, i], [s0, ys, i]], [0, 0, 1], "#ffffff", G, [[0, 0], [w, 0], [w, ys - y], [0, ys - y]], W);
      for (let k = 0; k + 1 < R.length; k++) { const p = R[k], q = R[k + 1]; quad([[p[0], ys, i], [q[0], ys, i], [q[0], q[1], i], [p[0], p[1], i]], [0, 0, 1], "#ffffff", G, [[p[0] - s0, ys - y], [q[0] - s0, ys - y], uv(q), uv(p)], W); }
      if (detail) {
        quad([[s0, y, i], [s0, y, b], [s0, ys, b], [s0, ys, i]], [1, 0, 0], rc, A); quad([[s1, y, i], [s1, y, b], [s1, ys, b], [s1, ys, i]], [-1, 0, 0], rc, A); quad([[s0, y, i], [s1, y, i], [s1, y, b], [s0, y, b]], [0, 1, 0], rc, A);
        if (!arch) quad([[s0, y1, i], [s1, y1, i], [s1, y1, b], [s0, y1, b]], [0, -1, 0], rc, A); else for (let k = 0; k + 1 < R.length; k++) { const p = R[k], q = R[k + 1], nx = s - (p[0] + q[0]) / 2, ny = ys - (p[1] + q[1]) / 2, l = Math.hypot(nx, ny) || 1; quad([[p[0], p[1], i], [q[0], q[1], i], [q[0], q[1], b], [p[0], p[1], b]], [nx / l, ny / l, 0], rc, A); }
      }
      if (sur && detail) {
        const p = b + sp; box(s0 - sur, s0, y, ys, b, p, col, mt, "tb"); box(s1, s1 + sur, y, ys, b, p, col, mt, "tb");
        if (!arch) box(s0 - sur, s1 + sur, y1, y1 + sur, b, p, col, mt, ""); else ring(s, ys, r, r + sur, b, p, col, mt, arch);
        if (key) box(s - 0.13, s + 0.13, y1 - 0.02, y1 + sur + 0.1, b, p + 0.07, col, mt);
      }
      if (sill && detail) box(s0 - sur - 0.06, s1 + sur + 0.06, y - 0.13, y, b, b + sp + 0.10, col, mt);
      if (sand) { const a = s0 - sur - 0.12, z = s1 + sur + 0.12, t = y1 + sur + (o.gap ?? 0.16); if (sand === 1) cap(a, z, t, 0.22, b + 0.26, col, mt); else if (sand === 2) { cap(a, z, t, 0.14, b + 0.24, col, mt); gable(a, z, t + 0.14, (z - a) * 0.22, b, b + 0.24, 0.12, col, col, mt); } else if (sand === 3) { cap(a, z, t, 0.14, b + 0.24, col, mt); bow(a, z, t + 0.14, (z - a) * 0.2, b, b + 0.24, col, mt); } if (detail && sand !== 1) for (const q of [s0 - sur / 2, s1 + sur / 2]) box(q - 0.09, q + 0.09, t - 0.34, t, b, b + 0.17, col, mt, "t"); }
      return [s0, s1, y, y1, arch];
    }
    // полочка со скосом
    const cap = (s0, s1, y, h, p, col, mt = M.plaster) => mould([[0, y], [p * 0.55, y], [p * 0.8, y + h * 0.45], [p, y + h * 0.55], [p, y + h], [0, y + h]], s0, s1, col, mt, null, null);
    // полукольцо: наличник арки
    function ring(s, y, r0, r1, b, p, col, mt = M.plaster, k = 1, N = 12) {
      const A = skin(mt); for (let i = 0; i < N; i++) { const a = Math.PI - (i / N) * Math.PI, c = Math.PI - ((i + 1) / N) * Math.PI, f = (t, r, o) => [s + Math.cos(t) * r, y + Math.sin(t) * r * k, o], m = (a + c) / 2; quad([f(a, r0, p), f(c, r0, p), f(c, r1, p), f(a, r1, p)], [0, 0, 1], col, A); quad([f(a, r1, b), f(c, r1, b), f(c, r1, p), f(a, r1, p)], [Math.cos(m), Math.sin(m), 0], col, A); quad([f(a, r0, b), f(c, r0, b), f(c, r0, p), f(a, r0, p)], [-Math.cos(m), -Math.sin(m), 0], col, A); }
    }
    // наклонная тяга: от точки к точке, h — толщина по вертикали
    function rake(s0, y0, s1, y1, h, o0, o1, col, mt = M.plaster) { const A = skin(mt), l = Math.hypot(s1 - s0, y1 - y0), N = [-(y1 - y0) / l, (s1 - s0) / l, 0]; quad([[s0, y0, o1], [s1, y1, o1], [s1, y1 + h, o1], [s0, y0 + h, o1]], [0, 0, 1], col, A); quad([[s0, y0 + h, o0], [s1, y1 + h, o0], [s1, y1 + h, o1], [s0, y0 + h, o1]], N, col, A); quad([[s0, y0, o0], [s1, y1, o0], [s1, y1, o1], [s0, y0, o1]], [-N[0], -N[1], 0], col, A); }
    // треугольный фронтон: поле, две наклонные тяги
    function gable(s0, s1, y, h, b, p, t, col, field, mt = M.plaster, back = 0) {
      const c = (s0 + s1) / 2, A = skin(mt); quad([[s0, y, b + (p - b) * 0.15], [s1, y, b + (p - b) * 0.15], [c, y + h, b + (p - b) * 0.15]], [0, 0, 1], field, A);
      for (const [a, z] of [[s0, c], [c, s1]]) { const l = a === s0; rake(a, l ? y : y + h, z, l ? y + h : y, t, b, p, col, mt); rake(a, l ? y - t * 0.7 : y + h - t * 0.7, z, l ? y + h - t * 0.7 : y - t * 0.7, t * 0.7, b, b + (p - b) * 0.7, col, mt); }
      if (back) { quad([[s0, y + t, 0], [c, y + h + t, 0], [c, y + h + t, -back], [s0, y + t, -back]], [-h, c - s0, 0].map((v) => v / Math.hypot(h, c - s0)), "#5d6166", skin(M.shutter)); quad([[s1, y + t, 0], [c, y + h + t, 0], [c, y + h + t, -back], [s1, y + t, -back]], [h, c - s0, 0].map((v) => v / Math.hypot(h, c - s0)), "#5d6166", skin(M.shutter)); }
    }
    // лучковый фронтон
    function bow(s0, s1, y, h, b, p, col, mt = M.plaster) { const A = skin(mt), N = 8, c = (s0 + s1) / 2, w = (s1 - s0) / 2, Y = (s) => y + h * (1 - ((s - c) / w) ** 2); for (let i = 0; i < N; i++) { const a = s0 + (i / N) * w * 2, z = s0 + ((i + 1) / N) * w * 2; quad([[a, y, b + 0.03], [z, y, b + 0.03], [z, Y(z), b + 0.03], [a, Y(a), b + 0.03]], [0, 0, 1], col, A); rake(a, Y(a), z, Y(z), 0.12, b, p, col, mt); } }

    // тело вращения у стены: профиль [радиус, высота] снизу вверх; half — только наружная половина
    function lathe(s, o, prof, col, mt = M.plaster, half = false, seg = 14, own = null) {
      const A = own || skin(mt), a0 = half ? -Math.PI / 2 : -Math.PI, a1 = half ? Math.PI / 2 : Math.PI, N = half ? Math.ceil(seg / 2) + 1 : seg; // угол от нормали стены
      for (let k = 0; k + 1 < prof.length; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l; if (l < 1e-4) continue; for (let i = 0; i < N; i++) { const p = a0 + ((a1 - a0) * i) / N, q = a0 + ((a1 - a0) * (i + 1)) / N, f = (t, r, y) => [s + Math.sin(t) * r, y, o + Math.cos(t) * r], m = (t) => [Math.sin(t) * nr, ny, Math.cos(t) * nr], u = (t, y) => [t * Math.max(r0, r1) + s, y]; quad([f(p, r0, y0), f(q, r0, y0), f(q, r1, y1), f(p, r1, y1)], [m(p), m(q), m(q), m(p)], col, A, [u(p, y0), u(q, y0), u(q, y1), u(p, y1)]); } }
    }
    // колонна с базой и капителью: tus — простая, ion — с завитками, cor — с листьями
    function column(s, y0, y1, r, o = {}) {
      const { ord = "cor", col = "#ece4d2", cap: cc = col, out = r, half = false, mt = M.plaster, seg = detail > 1 ? 16 : 10 } = o, bh = r * 0.95, ch = ord === "cor" ? r * 2.3 : ord === "ion" ? r * 0.95 : r * 0.85, t = y1 - ch, d = half ? 0 : out;
      box(s - r * 1.38, s + r * 1.38, y0, y0 + bh * 0.34, half ? 0 : d - r * 1.38, d + r * 1.38, col, mt); lathe(s, d, [[r * 1.3, y0 + bh * 0.34], [r * 1.36, y0 + bh * 0.5], [r * 1.24, y0 + bh * 0.66], [r * 1.12, y0 + bh * 0.72], [r * 1.18, y0 + bh * 0.86], [r * 1.04, y0 + bh], [r, y0 + bh * 1.05], [r * 0.985, y0 + (t - y0) * 0.36], [r * 0.93, y0 + (t - y0) * 0.68], [r * 0.85, t - r * 0.1], [r * 0.95, t - r * 0.06], [r * 0.95, t]], col, mt, half, seg);
      if (ord === "cor") {
        lathe(s, d, [[r * 0.84, t], [r * 0.86, t + ch * 0.55], [r * 1.02, t + ch * 0.78], [r * 1.28, t + ch * 0.88]], cc, mt, half, seg); box(s - r * 1.28, s + r * 1.28, t + ch * 0.88, y1, half ? 0 : d - r * 1.28, d + r * 1.28, cc, mt, "t");
        if (detail) { const A = skin(mt), leaf = (a, y, h, w, rr) => { const x = Math.sin(a), z = Math.cos(a), px = z, pz = -x, f = (u, v, e) => [s + x * (rr + e) + px * u, y + v, d + z * (rr + e) + pz * u]; quad([f(-w, 0, 0.01), f(w, 0, 0.01), f(w * 0.9, h * 0.72, r * 0.10), f(-w * 0.9, h * 0.72, r * 0.10)], [x, 0.1, z], cc, A); quad([f(-w * 0.9, h * 0.72, r * 0.10), f(w * 0.9, h * 0.72, r * 0.10), f(w * 0.45, h, r * 0.34), f(-w * 0.45, h, r * 0.34)], [x * 0.8, -0.6, z * 0.8], cc, A); }; const N = 8; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = a + Math.PI / N; if (!half || Math.cos(a) > -0.1) leaf(a, t, ch * 0.42, r * 0.30, r * 0.86); if (!half || Math.cos(b) > -0.1) leaf(b, t + ch * 0.22, ch * 0.48, r * 0.30, r * 0.87); } for (const [q, z] of [[-1, 1], [1, 1], ...(half ? [] : [[-1, -1], [1, -1]])]) box(s + q * r * 1.08 - r * 0.16, s + q * r * 1.08 + r * 0.16, t + ch * 0.66, t + ch * 0.88, d + z * r * 1.08 - r * 0.16, d + z * r * 1.08 + r * 0.16, cc, mt, "t"); }
      } else if (ord === "ion") {
        lathe(s, d, [[r * 0.88, t], [r * 1.12, t + ch * 0.38], [r * 1.12, t + ch * 0.5]], cc, mt, half, seg); box(s - r * 1.2, s + r * 1.2, t + ch * 0.5, t + ch * 0.8, half ? 0 : d - r * 1.0, d + r * 1.0, cc, mt, "t"); box(s - r * 1.3, s + r * 1.3, t + ch * 0.8, y1, half ? 0 : d - r * 1.15, d + r * 1.15, cc, mt, "t"); for (const q of [-1, 1]) scroll(s + q * r * 1.08, t + ch * 0.36, r * 0.40, half ? 0 : d - r * 1.02, d + r * 1.06, cc, mt);
      } else { lathe(s, d, [[r * 0.86, t], [r * 0.88, t + ch * 0.3], [r * 1.0, t + ch * 0.36], [r * 1.22, t + ch * 0.62]], cc, mt, half, seg); box(s - r * 1.3, s + r * 1.3, t + ch * 0.62, y1, half ? 0 : d - r * 1.3, d + r * 1.3, cc, mt, "t"); }
    }
    // валик поперёк стены: завиток капители
    function scroll(s, y, r, o0, o1, col, mt = M.plaster, N = 10) { const A = skin(mt); for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, f = (t, o, k = 1) => [s + Math.cos(t) * r * k, y + Math.sin(t) * r * k, o]; quad([f(a, o0), f(b, o0), f(b, o1), f(a, o1)], [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], col, A); quad([[s, y, o1], f(a, o1), f(b, o1)], [0, 0, 1], col, A); } }
    // пилястра с базой и капителью
    function pil(s, y0, y1, w, p, col, o = {}) { const mt = o.mt || M.plaster, b = o.b || 0, ch = o.ch ?? w * 0.75; box(s - w * 0.62, s + w * 0.62, y0, y0 + w * 0.3, b, b + p * 1.6, col, mt); box(s - w * 0.55, s + w * 0.55, y0 + w * 0.3, y0 + w * 0.42, b, b + p * 1.3, col, mt); box(s - w / 2, s + w / 2, y0 + w * 0.42, y1 - ch, b, b + p, col, mt, "tb"); if (ch) { const c = o.cap || col; mould2(s - w / 2, s + w / 2, [[p, y1 - ch], [p * 1.15, y1 - ch + 0.03], [p * 1.1, y1 - ch * 0.75], [p * 1.35, y1 - ch * 0.35], [p * 1.9, y1 - ch * 0.18]], b, c, mt); box(s - w * 0.66, s + w * 0.66, y1 - ch * 0.18, y1, b, b + p * 2.1, c, mt, "t"); if (detail && o.leaf !== 0) for (const q of [-0.33, 0, 0.33]) box(s + q * w - w * 0.12, s + q * w + w * 0.12, y1 - ch * 0.95, y1 - ch * 0.42, b, b + p * 1.55, c, mt, "b"); } }
    // профиль с возвратами по бокам: для капителей и раскреповок
    function mould2(s0, s1, prof, b, col, mt = M.plaster) { const A = skin(mt); for (let k = 0; k + 1 < prof.length; k++) { const [p0, y0] = prof[k], [p1, y1] = prof[k + 1], a0 = p0 * 0.6, a1 = p1 * 0.6, l = Math.hypot(p1 - p0, y1 - y0) || 1, N = [0, -(p1 - p0) / l, (y1 - y0) / l]; quad([[s0 - a0, y0, b + p0], [s1 + a0, y0, b + p0], [s1 + a1, y1, b + p1], [s0 - a1, y1, b + p1]], N, col, A); quad([[s0 - a0, y0, b], [s0 - a0, y0, b + p0], [s0 - a1, y1, b + p1], [s0 - a1, y1, b]], [-N[2], N[1], 0], col, A); quad([[s1 + a0, y0, b], [s1 + a0, y0, b + p0], [s1 + a1, y1, b + p1], [s1 + a1, y1, b]], [N[2], N[1], 0], col, A); } }
    // балюстрада: тумбы, перила и балясины
    function balus(s0, s1, y, h, o, col, mt = M.plaster, post = 3.6) {
      const N = Math.max(1, Math.round((s1 - s0) / post)), q = (s1 - s0) / N, w = 0.34, d = 0.24; box(s0, s1, y, y + h * 0.14, o - d, o, col, mt, "b"); box(s0, s1, y + h * 0.86, y + h, o - d - 0.04, o + 0.04, col, mt);
      for (let k = 0; k <= N; k++) { const s = s0 + k * q; box(Math.max(s0, s - w / 2), Math.min(s1, s + w / 2), y, y + h * 1.08, o - d - 0.03, o + 0.03, col, mt); if (k < N) { const m = detail > 1 ? Math.max(2, Math.floor((q - w) / 0.34)) : 0; for (let i = 0; i < m; i++) { const c = s + w / 2 + ((i + 0.5) * (q - w)) / m; box(c - 0.075, c + 0.075, y + h * 0.14, y + h * 0.86, o - d / 2 - 0.075, o - d / 2 + 0.075, col, mt, "tb"); } if (!m) quad([[s, y, o - d / 2], [s + q, y, o - d / 2], [s + q, y + h * 0.86, o - d / 2], [s, y + h * 0.86, o - d / 2]], [0, 0, 1], "#24262a", [29, K.rail, 1, 1]); } }
    }
    // кованая решётка: плоскость с прорезями, ex — рисунок
    const rail = (s0, s1, y, h, o, col = "#1d2023", ex = 0) => { quad([[s0, y, o], [s1, y, o], [s1, y + h, o], [s0, y + h, o]], [0, 0, 1], col, [29, K.rail, 1, ex], [[s0, 0], [s1, 0], [s1, h], [s0, h]], [s1 - s0, h]); };
    // балкон: плита на кронштейнах и решётка
    function balcony(s0, s1, y, p, col, o = {}) { const mt = o.mt || M.plaster, b = o.b || 0; box(s0, s1, y - 0.2, y, b, b + p, col, mt); box(s0 - 0.05, s1 + 0.05, y - 0.06, y, b, b + p + 0.05, col, mt); const N = Math.max(2, Math.round((s1 - s0) / 1.7) + 1); for (let k = 0; k < N; k++) { const s = s0 + 0.18 + (k * (s1 - s0 - 0.36)) / (N - 1); rake2(s, y - 0.2, b, p, col, mt); } if (o.stone) balus(s0, s1, y, 0.95, b + p, col, mt, o.post || 2); else { rail(s0, s1, y, 1, b + p - 0.05, o.iron, o.ex ?? 1); const A = [29, K.rail, 1, o.ex ?? 1], c = o.iron || "#1d2023"; for (const [s, d] of [[s0, -1], [s1, 1]]) quad([[s, y, b], [s, y, b + p - 0.05], [s, y + 1, b + p - 0.05], [s, y + 1, b]], [d, 0, 0], c, A, [[0, 0], [p, 0], [p, 1], [0, 1]], [p, 1]); } }
    // кронштейн под балконом
    function rake2(s, y, b, p, col, mt) { const A = skin(mt), w = 0.11, h = Math.min(0.75, p * 0.8), q = [[0, y - h], [p * 0.3, y - h * 0.62], [p * 0.72, y - h * 0.3], [p * 0.86, y]]; for (let k = 0; k + 1 < q.length; k++) { const [o0, y0] = q[k], [o1, y1] = q[k + 1], l = Math.hypot(o1 - o0, y1 - y0); quad([[s - w, y0, b + o0], [s + w, y0, b + o0], [s + w, y1, b + o1], [s - w, y1, b + o1]], [0, -(o1 - o0) / l, (y1 - y0) / l], col, A); for (const d of [-1, 1]) quad([[s + d * w, y0, b], [s + d * w, y0, b + o0], [s + d * w, y1, b + o1], [s + d * w, y1, b]], [d, 0, 0], col, A); } }
    // круглый рельеф
    function medal(s, y, r, o, col, field, mt = M.plaster) { const A = skin(mt), N = 18; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, f = (t, k, d) => [s + Math.cos(t) * r * k, y + Math.sin(t) * r * k, d]; quad([[s, y, o + 0.05], f(a, 0.8, o + 0.03), f(b, 0.8, o + 0.03)], [0, 0, 1], field || col, A); quad([f(a, 0.8, o + 0.09), f(b, 0.8, o + 0.09), f(b, 1, o + 0.05), f(a, 1, o + 0.05)], [0, 0, 1], col, A); quad([f(a, 1, o), f(b, 1, o), f(b, 1, o + 0.05), f(a, 1, o + 0.05)], [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], col, A); } }
    // дверь: две створки под дерево или бронзу
    const door = (s, y, w, h, o, col = "#5b3a1f", ex = 0) => quad([[s - w / 2, y, o], [s + w / 2, y, o], [s + w / 2, y + h, o], [s - w / 2, y + h, o]], [0, 0, 1], col, [29, K.door, next(), ex], [[0, 0], [w, 0], [w, h], [0, h]], [w, h]);
    const pane = (s0, s1, y0, y1, o, kind = K.win, ex = 0, col = "#ffffff") => quad([[s0, y0, o], [s1, y0, o], [s1, y1, o], [s0, y1, o]], [0, 0, 1], col, glass(kind, ex), [[0, 0], [s1 - s0, 0], [s1 - s0, y1 - y0], [0, y1 - y0]], [s1 - s0, y1 - y0]);
    const gold = (s0, s1, y0, y1, o0, o1) => { const A = [29, K.gold, 1, 0]; quad([[s0, y0, o1], [s1, y0, o1], [s1, y1, o1], [s0, y1, o1]], [0, 0, 1], "#e0a83c", A); };
    // проём с откосами: для порталов и ворот. b — плоскость стены, d — глубина
    function jamb(s0, s1, y0, y1, b, d, col, mt = M.plaster, arch = 0) { const A = skin(mt), i = b - d, r = (s1 - s0) / 2, c = (s0 + s1) / 2, ys = y1 - r * arch; quad([[s0, y0, i], [s0, y0, b], [s0, ys, b], [s0, ys, i]], [1, 0, 0], col, A); quad([[s1, y0, i], [s1, y0, b], [s1, ys, b], [s1, ys, i]], [-1, 0, 0], col, A); if (!arch) quad([[s0, y1, i], [s1, y1, i], [s1, y1, b], [s0, y1, b]], [0, -1, 0], col, A); else for (let k = 0; k < 10; k++) { const a = Math.PI * (1 - k / 10), q = Math.PI * (1 - (k + 1) / 10), m = (a + q) / 2, f = (t, o) => [c + Math.cos(t) * r, ys + Math.sin(t) * r * arch, o]; quad([f(a, i), f(q, i), f(q, b), f(a, b)], [-Math.cos(m), -Math.sin(m), 0], col, A); } }
    // рельефная полоса: 0 — фигуры, 1 — майолика, 2 — завитки
    const relief = (s0, s1, y0, y1, o, col, ex = 0) => quad([[s0, y0, o], [s1, y0, o], [s1, y1, o], [s0, y1, o]], [0, 0, 1], col, [29, K.relief, next(), ex], [[0, 0], [s1 - s0, 0], [s1 - s0, y1 - y0], [0, y1 - y0]], [s1 - s0, y1 - y0]);
    // ярусы: [y0, y1, цвет, материал, рисунок камня, [[y, ширина, высота, настройки, свои оси], …]]. o — насколько стена впереди
    const tiers = (S, T, s0 = 0, s1 = F.L, o = 0) => { for (const [y0, y1, col, mt = M.plaster, ex = 0, W = []] of T) wallOf(s0, s1, y0, y1, W.flatMap(([y, w, h, q, X]) => (X || S).map((s) => win(s, y, w, h, o ? { b: o, ...q } : q))), col, mt, ex, o); };
    // оси окон: n штук между s0 и s1
    const axes = (s0, s1, k) => Array.from({ length: k }, (_, i) => s0 + ((i + 0.5) * (s1 - s0)) / k);
    // ряд окон на каждой оси; возвращает дырки
    const row = (S, y, w, h, o) => S.map((s) => win(s, y, w, h, o));
    F.tiers = tiers; const wallOf = (...a) => F.wall(...a); return Object.assign(F, { at, quad, box, mould, cornice, band, wall, win, cap, ring, rake, gable, bow, lathe, column, scroll, pil, balus, rail, balcony, medal, door, pane, gold, jamb, relief, axes, row, skin, glass });
  }
  for (let i = 0; i < n; i++) { const e = edge(i); if (e.L > 0.05) faces.push(face(e)); }
  // стена, середина которой ближе всего к точке
  const near = (x, z) => faces.reduce((a, f) => (Math.hypot(f.mx - x, f.mz - z) < Math.hypot(a.mx - x, a.mz - z) ? f : a));
  return { faces, lin, next, near, H };
}
