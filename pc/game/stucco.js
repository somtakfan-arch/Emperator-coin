// Объём на обычных домах рядом с героем: наличники, сандрики, карнизы, водосточные трубы, балконы, застеклённые и с решёткой.
// Сетку окон рисует шейдер фасада (cityart.js). Здесь та же арифметика, поэтому каждая деталь встаёт ровно на своё окно.
// Одна деталь — одна строка из 12 чисел, форма растягивается под окно на видеокарте. Издали всё плавно уходит в стену.
import { REFLECT_GLSL } from "./textures.js";

const fract = (x) => x - Math.floor(x), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// те же числа, что и в шейдере: только умножение и сложение, чтобы видеокарта и процессор получали одинаковый ответ
const V = [[0.6180340, 0.137], [0.7548777, 0.417], [0.5698403, 0.713]];
export const HOUSE_GLSL = "float v1 = fract(sd * 0.6180340 + 0.137), v2 = fract(sd * 0.7548777 + 0.417), v3 = fract(sd * 0.5698403 + 0.713);";
export const hv = (sd, k) => fract(sd * V[k][0] + V[k][1]);
// балкон: какая у него отделка. bh в шейдере считается так же
export const BALC_GLSL = "float bh(float bi, float fi, float sd) { return fract(bi * 0.6180340 + fi * 0.7548777 + sd * 0.5698403); }";
export const bh = (bi, fi, sd) => fract(bi * 0.6180340 + fi * 0.7548777 + sd * 0.5698403);
const BASE = { 0: [2.6, 0.24, 0.32, 0.78], 1: [2.8, 0.26, 0.28, 0.8], 2: [3.1, 0.27, 0.22, 0.8], 3: [3.6, 0.06, 0.18, 0.86], 5: [3.3, 0.3, 0.2, 0.84], 6: [3.6, 0.1, 0.14, 0.86], 8: [3.2, 0.3, 0.18, 0.84], 9: [3.0, 0.3, 0.26, 0.76] };
// окна на стене: сколько пролётов, их ширина и где в пролёте проём
export function grid(w) {
  const B = BASE[w.st]; if (!B) return null; let [bay, wx, y0, y1] = B; const v1 = hv(w.sd, 0), v2 = hv(w.sd, 1), v3 = hv(w.sd, 2);
  bay *= 0.90 + 0.24 * v1; if (w.st !== 3) { wx = clamp(wx + (v2 - 0.5) * 0.07, 0.05, 0.36); y0 += (v3 - 0.5) * 0.05; y1 += (v1 - 0.5) * 0.05; }
  const nb = Math.max(1, Math.floor(w.len / bay + 0.3)), rich = w.st === 2 || w.st === 5, corn = rich ? clamp((w.top - w.y0) * 0.075, 0.6, 1.2) : 0.8, last = w.top - (rich ? corn * 1.5 : 0.85);
  return { nb, bw: w.len / nb, fh: w.fh, wx, y0, y1, v1, v2, v3, rich, corn, band: w.top - corn, last, floors: Math.floor((last - y1 * w.fh) / w.fh + 1e-3), hw: ((1 - 2 * wx) * w.len) / nb / 2 };
}
// на каких этажах идёт пояс: над первым всегда, выше по-разному. Так же считает шейдер
const belt = (g, f) => f === 1 || g.v3 < 0.3 || (g.v3 > 0.75 && f === g.floors);
const rnd = (sd, n) => fract(Math.sin(sd * 12.9898 + n * 78.233) * 43758.5453);
// у какого окна балкон: у панельных через одно, у кирпичных и сталинских по своему рисунку
export function balcony(w, g, bi, f) {
  if (f < 1 || w.top - w.y0 < 11 || w.l < 7) return false; const { st, sd } = w, pal = rnd(sd, 5), k = bi + Math.floor(rnd(sd, 6) * 3);
  return st === 0 ? bi % 2 === 0 : st === 1 ? sd % 5 !== 0 && k % 3 === 0 : st === 2 ? f > 1 && f < g.floors && pal < 0.7 && k % (pal < 0.35 ? 4 : 6) === 0 : st === 5 && f === 1 && pal < 0.3 && k % 5 === 0;
}
// место под кондиционер: под окном без балкона, ближе к краю проёма. У домов с наличниками и арками под окном начинается лепнина
// нижнего окна, поэтому там он висит в простенке. R — генератор случайных чисел дома
export function acSpot(w, R) {
  const g = grid(w); if (!g || g.floors < 1) return null; const bi = Math.floor(R() * g.nb), f = 1 + Math.floor(R() * Math.min(5, g.floors)), gap = w.st === 5 || w.st === 8, side = R() < 0.5 ? -1 : 1, u = gap ? bi * g.bw : (bi + 0.5) * g.bw + side * Math.max(0, g.hw - 0.4), y = (f + g.y0) * g.fh + (gap ? 0.15 : -1.05); if (gap && (!bi || g.bw - g.hw * 2 < 1.5 || balcony(w, g, bi - 1, f))) return null;
  if (balcony(w, g, bi, f) || f > g.floors || y < w.y0 + 2.4 || u - 0.6 < w.u || u + 0.6 > w.u + w.l) return null; const k = (u - w.u) / w.l; return [w.ax + (w.bx - w.ax) * k + w.nx * 0.2, y, w.az + (w.bz - w.az) * k + w.nz * 0.2, Math.atan2(w.nx, w.nz)];
}

export const FRONT = { biz: 1, shop: 1, chop: 1, depot: 1, watches: 1, valet: 1, promo: 1, home: 2, house: 2, market: 3, mdoor: 1 };
export function createStucco(THREE, TX, G, busy = () => false, fronts = null) {
  // ───────── формы ─────────
  // Точка: якорь по ширине, высоте и выносу (умножается на размер окна) плюс сдвиг в метрах; arc — доля подъёма арки
  function shape() {
    const P = [], A = [], N = [], C = [], I = [], REP = [0.65, 1.8, 0.9];
    const vert = (p, n, c, m) => { P.push(p[1], p[3], p[5]); A.push(p[0], p[2], p[4], p[6] || 0); N.push(...n); C.push(...c, m); return P.length / 3 - 1; };
    const real = (p) => [p[0] * REP[0] + p[1], p[2] * REP[1] + p[3] + (p[6] || 0) * 0.35, p[4] * REP[2] + p[5]];
    const S = {
      quad(a, b, c, d, n, col = [1, 1, 1], m = 0) {
        const [p, q, r] = [a, b, c].map(real), u = q.map((v, i) => v - p[i]), v = r.map((w, i) => w - p[i]), cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...cr) || 1;
        n ||= cr.map((w) => w / l); const ok = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0, k = [a, b, c, d].map((w) => vert(w, n, col, m)); I.push(...(ok ? [k[0], k[1], k[2], k[0], k[2], k[3]] : [k[0], k[2], k[1], k[0], k[3], k[2]])); return S;
      },
      // ящик: края заданы парами [якорь, метры]; faces — f лицо, l r бока, t верх, b низ, k изнанка
      box(x0, x1, y0, y1, z0, z1, col, m = 0, faces = "flrtb") {
        const p = (x, y, z) => [x[0], x[1], y[0], y[1], z[0], z[1], 0], q = (a, b, c, d, n) => S.quad(a, b, c, d, n, col, m);
        for (const f of faces) {
          if (f === "f") q(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), [0, 0, 1]); else if (f === "k") q(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), [0, 0, -1]);
          else if (f === "l") q(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), [-1, 0, 0]); else if (f === "r") q(p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0), [1, 0, 0]);
          else if (f === "t") q(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), [0, 1, 0]); else q(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), [0, -1, 0]);
        }
        return S;
      },
      // профиль вдоль стены: L точек [вынос, высота], концы сходятся на углах дома
      run(L, col, m = 0) { for (let i = 0; i + 1 < L.length; i++) { const [z0, y0] = L[i], [z1, y1] = L[i + 1], dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dy, dz) || 1, n = [0, -dz / l, dy / l]; S.quad([0, 0, 0, y0, 0, z0], [1, 0, 0, y0, 0, z0], [1, 0, 0, y1, 0, z1], [0, 0, 0, y1, 0, z1], n, typeof col === "function" ? col(i) : col, m); } return S; },
      geo() {
        const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("aA", new THREE.Float32BufferAttribute(A, 4)); g.setAttribute("aT", new THREE.Float32BufferAttribute(C, 4));
        g.setIndex(I); g.userData.tris = I.length / 3; return g;
      },
    };
    return S;
  }
  const W = [1, 1, 1], DIM = [0.86, 0.86, 0.86], L = (m) => [-1, m], R = (m) => [1, m], at = (m) => [0, m], up = (m) => [1, m], far = (m) => [1, m];
  // подоконная полка на двух кронштейнах
  const shelf = (S, e = 0.2) => { S.box(L(-e), R(e), at(-0.10), at(-0.015), at(0), at(0.17), W, 0).box(L(-e + 0.04), R(e - 0.04), at(-0.16), at(-0.10), at(0), at(0.09), DIM, 0, "flrb"); for (const [a, b] of [[L(-0.10), L(0.02)], [R(-0.02), R(0.10)]]) S.box(a, b, at(-0.36), at(-0.16), at(0), at(0.085), W, 0, "flrb"); return S; };
  const console2 = (S, y) => { for (const [a, b] of [[L(-0.24), L(-0.13)], [R(0.13), R(0.24)]]) S.box(a, b, up(y), up(y + 0.13), at(0), at(0.13), W, 0, "flrb").box(a, b, up(y - 0.16), up(y), at(0), at(0.075), DIM, 0, "flrb"); return S; };
  const FORM = {
    // прямоугольное окно: наличник в два уступа с «ушками» наверху
    rect() { const S = shape(); for (const [a, b, c, d] of [[L(-0.15), L(0), L(-0.15), L(-0.055)], [R(0), R(0.15), R(0.055), R(0.15)]]) S.box(a, b, at(0), up(0), at(0), at(0.045), W, 0, "flr").box(c, d, at(0), up(0.02), at(0.045), at(0.085), W, 0, "flr"); S.box(L(-0.15), R(0.15), up(0), up(0.15), at(0), at(0.045), W, 0, "flrtb").box(L(-0.21), R(0.21), up(0.055), up(0.17), at(0.03), at(0.09), W, 0); return S; },
    // окно с пологой аркой: наличник идёт по дуге, наверху замковый камень
    arch() {
      const S = shape(), N = 10; for (const [a, b] of [[L(-0.13), L(0)], [R(0), R(0.13)]]) S.box(a, b, at(0), up(0), at(0), at(0.07), W, 0, "flr");
      for (let i = 0; i < N; i++) { const t0 = Math.PI * (1 - i / N), t1 = Math.PI * (1 - (i + 1) / N), p = (t, w, z) => [Math.cos(t), Math.cos(t) * w, 1, Math.sin(t) * w, 0, z, Math.sin(t)], tm = (t0 + t1) / 2, n = [Math.cos(tm) * 0.35, 0.94, 0]; S.quad(p(t0, 0, 0.07), p(t1, 0, 0.07), p(t1, 0.14, 0.07), p(t0, 0.14, 0.07), [0, 0, 1]); S.quad(p(t0, 0.14, 0), p(t1, 0.14, 0), p(t1, 0.14, 0.07), p(t0, 0.14, 0.07), n); S.quad(p(t0, 0, 0), p(t1, 0, 0), p(t1, 0, 0.07), p(t0, 0, 0.07), n.map((v) => -v), DIM); }
      const k = (x, y, z) => [0, x, 1, y, 0, z, 1]; S.quad(k(-0.075, -0.05, 0.12), k(0.075, -0.05, 0.12), k(0.12, 0.25, 0.12), k(-0.12, 0.25, 0.12), [0, 0, 1]); S.quad(k(-0.075, -0.05, 0), k(-0.075, -0.05, 0.12), k(-0.12, 0.25, 0.12), k(-0.12, 0.25, 0), [-1, 0, 0]); S.quad(k(0.075, -0.05, 0), k(0.075, -0.05, 0.12), k(0.12, 0.25, 0.12), k(0.12, 0.25, 0), [1, 0, 0]); S.quad(k(-0.075, -0.05, 0), k(0.075, -0.05, 0), k(0.075, -0.05, 0.12), k(-0.075, -0.05, 0.12), [0, -1, 0]);
      return S;
    },
    shelf() { return shelf(shape()); },
    // клинчатая перемычка первого этажа: пять камней веером
    key() { const S = shape(), N = 5; for (let i = 0; i < N; i++) { const a = (i / N) * 2 - 1, b = ((i + 1) / N) * 2 - 1, g = 0.012, z = i === 2 ? 0.11 : 0.055, h = i === 2 ? 0.46 : 0.36, p = (s, d, y, zz) => [s, d + s * (y > 0.1 ? 0.2 : 0), 1, y, 0, zz, 0]; S.quad(p(a, g, 0.0, z), p(b, -g, 0.0, z), p(b, -g, h, z), p(a, g, h, z), [0, 0, 1]); S.quad(p(a, g, 0.0, 0), p(a, g, 0.0, z), p(a, g, h, z), p(a, g, h, 0), [-1, 0, 0]); S.quad(p(b, -g, 0.0, 0), p(b, -g, 0.0, z), p(b, -g, h, z), p(b, -g, h, 0), [1, 0, 0]); S.quad(p(a, g, h, 0), p(b, -g, h, 0), p(b, -g, h, z), p(a, g, h, z), [0, 1, 0]); S.quad(p(a, g, 0.0, 0), p(b, -g, 0.0, 0), p(b, -g, 0.0, z), p(a, g, 0.0, z), [0, -1, 0]); } return S; },
    // прямой сандрик: фриз и карниз на кронштейнах
    hood() { const S = console2(shape(), 0.34); S.box(L(-0.2), R(0.2), up(0.30), up(0.46), at(0), at(0.05), W, 0, "flr"); return S.box(L(-0.3), R(0.3), up(0.46), up(0.53), at(0), at(0.17), W, 0).box(L(-0.34), R(0.34), up(0.53), up(0.60), at(0), at(0.22), W, 0); },
    // треугольный фронтончик
    tri() {
      const S = console2(shape(), 0.30); S.box(L(-0.32), R(0.32), up(0.42), up(0.51), at(0), at(0.18), W, 0); const y0 = 0.51, y1 = 0.88, p = (s, d, y, z) => [s, d, 1, y, 0, z, 0];
      S.quad(p(-1, -0.18, y0, 0.03), p(1, 0.18, y0, 0.03), p(0, 0.02, y1 - 0.11, 0.03), p(0, -0.02, y1 - 0.11, 0.03), [0, 0, 1], DIM);
      for (const s of [-1, 1]) { const o = [s, s * 0.36, y0], i = [s, s * 0.20, y0]; S.quad(p(...i, 0.19), p(...o, 0.19), p(0, 0, y1, 0.19), p(0, 0, y1 - 0.10, 0.19), [0, 0, 1]); S.quad(p(...o, 0), p(...o, 0.19), p(0, 0, y1, 0.19), p(0, 0, y1, 0), null); S.quad(p(...i, 0.02), p(...i, 0.19), p(0, 0, y1 - 0.10, 0.19), p(0, 0, y1 - 0.10, 0.02), [s * 0.4, -0.9, 0], DIM); } return S;
    },
    // лучковый фронтончик
    seg() {
      const S = console2(shape(), 0.30), N = 8; S.box(L(-0.32), R(0.32), up(0.42), up(0.51), at(0), at(0.18), W, 0); const p = (t, r, z) => [Math.cos(t), Math.cos(t) * (0.2 + r), 1, 0.51 + Math.sin(t) * (0.24 + r), 0, z, 0];
      for (let i = 0; i < N; i++) { const a = Math.PI * (1 - i / N), b = Math.PI * (1 - (i + 1) / N), m = (a + b) / 2, n = [Math.cos(m) * 0.5, 0.86, 0]; S.quad(p(a, 0, 0.19), p(b, 0, 0.19), p(b, 0.13, 0.19), p(a, 0.13, 0.19), [0, 0, 1]); S.quad(p(a, 0.13, 0), p(b, 0.13, 0), p(b, 0.13, 0.19), p(a, 0.13, 0.19), n); S.quad(p(a, 0, 0.02), p(b, 0, 0.02), p(b, 0, 0.19), p(a, 0, 0.19), n.map((v) => -v), DIM); S.quad([0, 0, 1, 0.51, 0, 0.03, 0], p(b, 0, 0.03), p(a, 0, 0.03), [0, 0, 1, 0.51, 0, 0.03, 0], [0, 0, 1], DIM); } return S;
    },
    // жестяной отлив под окном
    sill() { const S = shape(), c = [0.60, 0.61, 0.62]; S.quad([-1, -0.04, 0, 0.0, 0, 0], [1, 0.04, 0, 0.0, 0, 0], [1, 0.04, 0, -0.035, 0, 0.11], [-1, -0.04, 0, -0.035, 0, 0.11], [0, 0.95, 0.3], c, 1); S.box(L(-0.04), R(0.04), at(-0.075), at(-0.035), at(0.085), at(0.11), c, 1, "flrb"); S.quad([-1, -0.04, 0, -0.075, 0, 0], [1, 0.04, 0, -0.075, 0, 0], [1, 0.04, 0, -0.075, 0, 0.11], [-1, -0.04, 0, -0.075, 0, 0.11], [0, -1, 0], [0.3, 0.3, 0.3], 1); return S; },
    // балкон с глухим ограждением: плита, листы, перила
    bal1() { return parapet(shape()); },
    // застеклённый балкон: то же, выше рамы и стекло, сверху крышка
    bal2() {
      const S = parapet(shape()), Y0 = at(1.0), Y1 = up(0), fr = [0.80, 0.81, 0.82]; S.box(L(0.02), R(-0.02), Y0, Y1, far(-0.05), far(-0.045), [0.5, 0.5, 0.5], 2, "f"); S.box(L(0.03), L(0.03), Y0, Y1, at(0), far(-0.05), [0.5, 0.5, 0.5], 2, "l").box(R(-0.03), R(-0.03), Y0, Y1, at(0), far(-0.05), [0.5, 0.5, 0.5], 2, "r");
      for (const [a, d] of [[-1, 0], [-0.34, -0.03], [0.34, -0.03], [1, -0.06]]) S.box([a, d], [a, d + 0.06], Y0, Y1, far(-0.05), far(0.005), fr, 3, "flr"); for (const [a, b] of [[at(0.98), at(1.05)], [up(-0.07), up(0)]]) S.box(L(0), R(0), a, b, far(-0.05), far(0.01), fr, 3, "ftb").box(L(0), L(0.03), a, b, at(0), far(-0.03), fr, 3, "l").box(R(-0.03), R(0), a, b, at(0), far(-0.03), fr, 3, "r");
      return S.box(L(-0.05), R(0.05), up(0), up(0.05), at(0), far(0.07), [0.42, 0.43, 0.44], 1);
    },
    // кованый балкон на кронштейнах
    bal3() {
      const S = shape(), k = [0.022, 0.024, 0.026]; S.box(L(-0.06), R(0.06), at(-0.09), at(0), at(0), far(0.06), W, 0).box(L(0), R(0), at(-0.18), at(-0.09), at(0), far(-0.02), DIM, 0, "flrb");
      for (const [a, b] of [[L(0.10), L(0.24)], [R(-0.24), R(-0.10)]]) S.box(a, b, at(-0.40), at(-0.18), at(0), [0.62, 0], W, 0, "flrb").box(a, b, at(-0.62), at(-0.40), at(0), [0.34, 0], DIM, 0, "flrb").box(a, b, at(-0.80), at(-0.62), at(0), [0.16, 0], DIM, 0, "flrb");
      for (const [y, h] of [[0.94, 0.045], [0.10, 0.025], [0.78, 0.02]]) S.box(L(0), R(0), at(y), at(y + h), far(-0.035), far(0), k, 4, "ftbk").box(L(0), L(0.03), at(y), at(y + h), at(0), far(0), k, 4, "lrt").box(R(-0.03), R(0), at(y), at(y + h), at(0), far(0), k, 4, "lrt");
      const N = 18; for (let i = 0; i <= N; i++) { const s = (i / N) * 2 - 1; S.box([s, -0.011 - s * 0.011], [s, 0.011 - s * 0.011], at(0), at(0.94), far(-0.03), far(-0.008), k, 4, i % 6 ? "fk" : "fklr"); }
      for (let i = 1; i < 7; i++) for (const e of [L(0.011), R(-0.011)]) S.box([e[0], e[1] - 0.011], [e[0], e[1] + 0.011], at(0), at(0.94), [i / 7, -0.011], [i / 7, 0.011], k, 4, "lr"); return S;
    },
    // водосточная труба: воронка, колена, хомуты
    pipe() {
      const S = shape(), n = 8, z0 = 0.13, ring = (y, r, z = z0, x = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r + x, y, z + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; });
      const tube = (A0, B0, c = W) => { for (let i = 0; i < n; i++) { const a = A0[i], b = A0[i + 1], d = B0[i + 1], e = B0[i], p = (q) => [0, q[0], q[1][0], q[1][1], 0, q[2], 0], m = [(a[3] + b[3]) / 2, 0, (a[4] + b[4]) / 2]; S.quad(p(a), p(b), p(d), p(e), m, c, 8); } };
      tube(ring(at(0.42), 0.055), ring(up(-0.62), 0.055)); tube(ring(at(0.16), 0.055, 0.32), ring(at(0.42), 0.055)); tube(ring(at(0.08), 0.058, 0.36), ring(at(0.16), 0.055, 0.32)); tube(ring(up(-0.62), 0.055), ring(up(-0.40), 0.14)); tube(ring(up(-0.40), 0.15), ring(up(-0.28), 0.15)); tube(ring(up(-0.28), 0.06, 0.13), ring(up(0.0), 0.06, 0.30));
      for (const f of [0.12, 0.37, 0.62, 0.86]) { tube(ring([f, -0.02], 0.068), ring([f, 0.03], 0.068), DIM); S.box(at(-0.012), at(0.012), [f, -0.01], [f, 0.02], at(0), at(0.09), DIM, 8, "lrtb"); } return S;
    },
    // кронштейн под карнизом
    mod() { return shape().box([0, -0.085], [0, 0.085], at(-0.10), at(0.0), at(0), at(0.36), W, 0, "flrb").box([0, -0.075], [0, 0.075], at(-0.24), at(-0.10), at(0), at(0.22), DIM, 0, "flrb").box([0, -0.065], [0, 0.065], at(-0.34), at(-0.24), at(0), at(0.10), DIM, 0, "flrb"); },
    // подъезд: портал с козырьком, железная дверь, домофон, доска с объявлениями и лампа
    door() {
      const S = shape(), con = [0.50, 0.49, 0.47], tile = [0.36, 0.35, 0.33]; S.box(at(-1.15), at(1.15), at(0), at(2.78), at(0), at(0.03), tile, 6, "f").box(at(-1.2), at(-0.98), at(0), at(2.78), at(0), at(0.34), con, 6, "flr").box(at(0.98), at(1.2), at(0), at(2.78), at(0), at(0.34), con, 6, "flr");
      S.box(at(-0.62), at(-0.52), at(0.12), at(2.28), at(0.03), at(0.12), [0.16, 0.16, 0.17], 1, "flrt").box(at(0.52), at(0.62), at(0.12), at(2.28), at(0.03), at(0.12), [0.16, 0.16, 0.17], 1, "flrt").box(at(-0.62), at(0.62), at(2.2), at(2.3), at(0.03), at(0.12), [0.16, 0.16, 0.17], 1, "ftb").box(at(-0.52), at(0.52), at(0.12), at(2.2), at(0.03), at(0.08), W, 9, "f");
      for (const [y0, y1] of [[0.32, 1.0], [1.18, 2.02]]) S.box(at(-0.36), at(0.36), at(y0), at(y1), at(0.08), at(0.095), W, 9, "flrtb"); S.box(at(0.37), at(0.42), at(0.9), at(1.35), at(0.08), at(0.15), [0.55, 0.55, 0.56], 1).box(at(0.70), at(0.84), at(1.25), at(1.56), at(0.03), at(0.07), [0.30, 0.31, 0.32], 1).box(at(0.73), at(0.81), at(1.45), at(1.50), at(0.07), at(0.073), [0.15, 0.5, 0.2], 10, "f");
      S.box(at(-0.93), at(-0.67), at(1.15), at(1.75), at(0.03), at(0.05), [0.20, 0.27, 0.33], 1).box(at(-0.90), at(-0.80), at(1.45), at(1.70), at(0.05), at(0.053), [0.82, 0.82, 0.78], 12, "f").box(at(-0.79), at(-0.70), at(1.22), at(1.44), at(0.05), at(0.053), [0.86, 0.80, 0.50], 12, "f").box(at(-0.90), at(-0.81), at(1.20), at(1.38), at(0.05), at(0.053), [0.80, 0.82, 0.84], 12, "f");
      S.box(at(-1.45), at(1.45), at(2.78), at(2.92), at(0), at(1.25), con, 6).box(at(-1.48), at(1.48), at(2.90), at(2.97), at(0), at(1.29), [0.24, 0.25, 0.26], 1); S.box(at(-1.3), at(1.3), at(0), at(0.12), at(0), at(1.1), con, 6, "flrt");
      return S.box(at(-0.16), at(0.16), at(2.52), at(2.64), at(0.03), at(0.12), [1, 0.86, 0.62], 10, "flrtb").box(at(-0.19), at(0.19), at(2.64), at(2.68), at(0.03), at(0.15), [0.14, 0.14, 0.15], 1);
    },
    // парадная старого дома: пилястры, карниз, двустворчатая дверь с филёнками, фрамуга и фонарь
    door2() {
      const S = shape(), st = [0.80, 0.78, 0.72], gr = [0.27, 0.26, 0.26], br = [0.62, 0.42, 0.16]; S.box(at(-0.86), at(0.86), at(0), up(0), at(0), at(0.02), [0.10, 0.09, 0.085], 12, "f");
      for (const s of [-1, 1]) { const a = s < 0 ? -1.12 : 0.84, b = a + 0.28; S.box(at(a), at(b), at(0.0), up(-0.02), at(0), at(0.12), st, 12, "flr").box(at(a - 0.03), at(b + 0.03), at(0.0), at(0.34), at(0), at(0.16), st, 12, "flrt").box(at(a - 0.03), at(b + 0.03), up(-0.18), up(-0.02), at(0), at(0.16), st, 12, "flrtb"); }
      S.box(at(-1.16), at(1.16), up(-0.02), up(0.24), at(0), at(0.14), st, 12, "flrtb").box(at(-1.26), at(1.26), up(0.24), up(0.33), at(0), at(0.26), st, 12).box(at(-1.30), at(1.30), up(0.33), up(0.39), at(0), at(0.31), st, 12);
      for (const s of [-1, 1]) { const x = (a, b) => (s < 0 ? [at(-b), at(-a)] : [at(a), at(b)]), [a, b] = x(0.008, 0.83); S.box(a, b, at(0.14), at(2.26), at(0.02), at(0.06), W, 9, "f"); for (const [y0, y1] of [[0.28, 0.74], [0.86, 1.52], [1.64, 2.14]]) { const [c, d] = x(0.13, 0.71); S.box(c, d, at(y0), at(y1), at(0.06), at(0.085), W, 9, "flrtb"); } const [e, f] = x(0.03, 0.07); S.box(e, f, at(0.95), at(1.45), at(0.06), at(0.13), br, 1); }
      S.box(at(-0.84), at(0.84), at(2.26), at(2.34), at(0.02), at(0.09), W, 9, "ftb").box(at(-0.84), at(0.84), at(2.34), up(-0.02), at(0.02), at(0.03), [0.12, 0.13, 0.14], 11, "f"); for (const x of [-0.42, 0, 0.42]) S.box(at(x - 0.02), at(x + 0.02), at(2.34), up(-0.02), at(0.03), at(0.06), W, 9, "flr");
      S.box(at(-1.35), at(1.35), at(0), at(0.13), at(0), at(0.75), gr, 12, "flrt"); for (const s of [-1, 1]) S.box(at(s * 0.98 - 0.02), at(s * 0.98 + 0.02), at(2.02), at(2.10), at(0.12), at(0.30), [0.05, 0.05, 0.055], 4).box(at(s * 0.98 - 0.075), at(s * 0.98 + 0.075), at(1.72), at(2.02), at(0.20), at(0.35), [1, 0.80, 0.50], 10).box(at(s * 0.98 - 0.095), at(s * 0.98 + 0.095), at(2.0), at(2.05), at(0.18), at(0.37), [0.05, 0.05, 0.055], 4); return S;
    },
    // витрина под настоящей вывеской: рамы, стекло, дверь посередине, порог
    vit() {
      const S = shape(), gr = [0.10, 0.10, 0.105], H0 = 0.28, top = up(-0.13), Z = 0.115, pane = (a, b, y0, y1, z = Z) => S.box(a, b, y0, y1, at(z), at(z), W, 13, "f"), post = (a, b, y0 = at(0), y1 = up(0), z = 0.17) => S.box(a, b, y0, y1, at(0.02), at(z), W, 14, "flr");
      S.box(L(0), at(-0.56), at(0), at(H0), at(0), at(0.15), gr, 12, "ft").box(at(0.56), R(0), at(0), at(H0), at(0), at(0.15), gr, 12, "ft"); pane(L(0.05), at(-0.54), at(H0), top); pane(at(0.54), R(-0.05), at(H0), top); pane(at(-0.50), at(0.50), at(0.10), at(2.10), 0.09); pane(at(-0.50), at(0.50), at(2.14), top, 0.09);
      post(L(0), L(0.08)); post(R(-0.08), R(0)); post(at(-0.57), at(-0.48)); post(at(0.48), at(0.57)); post([-0.5, -0.31], [-0.5, -0.26], at(H0), top, 0.15); post([0.5, 0.26], [0.5, 0.31], at(H0), top, 0.15);
      S.box(L(0), R(0), top, up(0), at(0.02), at(0.18), W, 14, "flrtb").box(L(0.08), at(-0.57), at(H0), at(H0 + 0.05), at(0.02), at(0.16), W, 14, "ft").box(at(0.57), R(-0.08), at(H0), at(H0 + 0.05), at(0.02), at(0.16), W, 14, "ft").box(at(-0.48), at(0.48), at(2.08), at(2.16), at(0.02), at(0.15), W, 14, "ftb").box(at(-0.48), at(0.48), at(0.08), at(0.20), at(0.05), at(0.12), W, 14, "ft");
      for (const x of [-0.46, 0.40]) S.box(at(x), at(x + 0.06), at(0.2), at(2.08), at(0.05), at(0.12), W, 14, "flr"); S.box(at(0.30), at(0.33), at(0.85), at(1.45), at(0.12), at(0.17), [0.55, 0.56, 0.58], 1); return S.box(at(-0.95), at(0.95), at(0), at(0.09), at(0), at(0.62), gr, 12, "flrt");
    },
    // козырёк на тягах над стеклянным входом
    can() { const S = shape().box(L(-0.25), R(0.25), at(-0.07), at(0.09), at(0), at(1.25), [0.075, 0.078, 0.085], 14, "flrtb"); for (const f of [L, R]) S.box(f(-0.02), f(0.02), at(0.09), at(0.13), at(0), at(1.1), [0.3, 0.3, 0.31], 1, "flrt"); return S; },
    // короб вывески и маркиза над витриной
    plate() { return shape().box(L(0), R(0), at(-0.45), at(0.45), at(0), at(0.14), [0.5, 0.5, 0.5], 16, "flrtb"); },
    awn() { const S = shape(), a = [2.0, 0.12], p = (s, d, y, z) => [s, d, 0, y, 0, z, 0]; for (const [k, t] of [[1, W], [-1, [0.45, 0.45, 0.45]]]) { const n = [0, 0.9 * k, 0.42 * k]; S.quad(p(-1, 0, 0.0, 0.14), p(1, 0, 0.0, 0.14), p(1, 0, -0.46, 1.15), p(-1, 0, -0.46, 1.15), n, t, 15); S.quad(p(-1, 0, -0.46, 1.15), p(1, 0, -0.46, 1.15), p(1, 0, -0.66, 1.16), p(-1, 0, -0.66, 1.16), [0, 0, k], t, 15); for (const s of [-1, 1]) S.quad(p(s, 0, 0.0, 0.14), p(s, 0, -0.46, 1.15), p(s, 0, -0.66, 1.16), p(s, 0, -0.52, 0.14), [s * k, 0, 0], t, 15); } return S; },
    // венчающий карниз, пояс между этажами, цоколь, жестяной отлив по верху стены
    corn() { return shape().run([[0.0, -0.10], [0.06, -0.10], [0.06, 0.0], [0.14, 0.04], [0.14, 0.12], [0.42, 0.14], [0.42, 0.30], [0.46, 0.32], [0.55, 0.47], [0.55, 0.53], [0.0, 0.60]], (i) => (i === 4 || i === 2 ? DIM : W)); },
    course() { return shape().run([[0.0, -0.06], [0.05, -0.04], [0.05, 0.02], [0.095, 0.05], [0.095, 0.13], [0.0, 0.17]], (i) => (i === 1 ? DIM : W)); },
    plinth() { return shape().run([[0.07, -0.3], [0.07, 0.0], [0.0, 0.06]], W, 5); },
    cap() { return shape().run([[0.0, -0.05], [0.07, -0.05], [0.07, 0.035], [0.0, 0.05]], [0.40, 0.41, 0.43], 1); },
  };
  function parapet(S) { const c = W; S.box(L(-0.03), R(0.03), at(-0.14), at(0), at(0), far(0.03), [0.62, 0.61, 0.59], 6); S.box(L(0), R(0), at(-0.02), at(0.98), far(-0.04), far(0), c, 7, "fk").box(L(0), L(0.04), at(-0.02), at(0.98), at(0), far(0), c, 7, "lr").box(R(-0.04), R(0), at(-0.02), at(0.98), at(0), far(0), c, 7, "lr"); return S.box(L(-0.015), R(0.015), at(0.98), at(1.02), far(-0.06), far(0.015), [0.5, 0.5, 0.5], 1, "ftbk").box(L(-0.015), L(0.045), at(0.98), at(1.02), at(0), far(0), [0.5, 0.5, 0.5], 1, "lrt").box(R(-0.045), R(0.015), at(0.98), at(1.02), at(0), far(0), [0.5, 0.5, 0.5], 1, "lrt"); }

  // ───────── краска ─────────
  const U = { uEye: { value: new THREE.Vector3() }, uRad: { value: new THREE.Vector2(60, 80) } };
  const PLACE = (line) => `
  vec3 n0 = vec3(iP.w, 0.0, iS.w), r0 = vec3(iS.w, 0.0, -iP.w); float dst = distance(iP.xz ${line ? "+ r0.xz * clamp(dot(uEye.xz - iP.xz, r0.xz), 0.0, iS.x)" : ""}, uEye.xz), kf = 1.0 - smoothstep(uRad.x, uRad.y, dst);
  ${line ? "vec3 q = vec3(aA.x * iS.x + position.z * iC.w * kf * mix(-iS.y, iS.z, aA.x), position.y * iC.w, position.z * iC.w * kf);" : "vec3 q = vec3(aA.x * iS.x + position.x, aA.y * iS.y + aA.w * iS.z + position.y, (aA.z * iS.z + position.z) * kf);"}
  transformed = iP.xyz + r0 * q.x + vec3(0.0, q.y, 0.0) + n0 * (q.z + 0.004);`;
  const material = (line) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }); m.defines = { TQ: TX.q }; TX.mats.add(m); m.customProgramCacheKey = () => "stucco-v1" + line;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, TX.U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aA; attribute vec4 aT; attribute vec4 iP; attribute vec4 iS; attribute vec4 iC; attribute vec4 iU; uniform vec3 uEye; uniform vec2 uRad; varying vec3 vU; varying vec4 vT; varying vec4 vI; varying vec3 vWn; varying vec3 vWp; varying vec3 vQ; varying vec4 vB;")
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(iS.w, 0.0, -iP.w) * normal.x + vec3(0.0, normal.y, 0.0) + vec3(iP.w, 0.0, iS.w) * normal.z;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif")
        .replace("#include <begin_vertex>", "vec3 transformed;\n{" + PLACE(line).replace("transformed =", "vQ = vec3(q.xy, position.z); vB = vec4(aA.xy, iS.xy); vI = iC; vT = aT; vU = vec3(iU.x + iU.y * q.x, iU.zw); vWn = objectNormal; transformed =") + "\nvWp = transformed; if (kf < 0.004) transformed = vec3(0.0, -9999.0, 0.0); }");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vU; varying vec4 vT; varying vec4 vI; varying vec3 vWn; varying vec3 vWp; varying vec3 vQ; varying vec4 vB; uniform float uSnow; uniform float uWet;
${REFLECT_GLSL}
vec3 stEm; float stR, stM;
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// зал за витриной: луч доходит до стены, пола или потолка. kd: 0 магазин с полками, 1 кафе, 2 банк или контора, 3 одежда на вешалках
vec3 hall(vec3 p, vec3 d, float hw, float H, float sd, int kd, vec3 br) {
  const float D = 3.6; vec3 t3 = vec3(((d.x > 0.0 ? hw : -hw) - p.x) / (d.x > 0.0 ? max(d.x, 1e-3) : min(d.x, -1e-3)), ((d.y > 0.0 ? H : 0.0) - p.y) / (d.y > 0.0 ? max(d.y, 1e-3) : min(d.y, -1e-3)), D / max(1e-3, -d.z)); float t = min(t3.x, min(t3.y, t3.z)); vec3 q = p + d * t; float dep = 1.0 - 0.10 * -q.z; vec3 c;
  if (t == t3.y) {
    if (d.y > 0.0) { vec2 f = abs(fract(vec2(q.x / 1.5, q.z / 1.3)) - 0.5); c = f.x < 0.30 && f.y < 0.12 ? vec3(2.6) : vec3(0.62); }
    else { vec2 f = fract(q.xz / 0.6); c = vec3(kd == 1 ? 0.24 : 0.42) * (f.x < 0.03 || f.y < 0.03 ? 0.8 : 1.0); if (kd == 1) c *= vec3(1.0, 0.72, 0.5); }
    return c * dep;
  }
  vec2 w = t == t3.x ? vec2(q.z + 7.0, q.y) : vec2(q.x + 20.0, q.y); vec3 wall = kd == 1 ? vec3(0.40, 0.27, 0.18) : kd == 2 ? vec3(0.66, 0.67, 0.68) : vec3(0.74, 0.73, 0.70); c = wall;
  if (kd == 0 && w.y < 2.05) { // полки с товаром
    float r = floor(w.y / 0.40), fy = fract(w.y / 0.40), k = floor(w.x / 0.15 + r * 0.37), h = h2(vec2(k, r + sd * 91.0)), g = h2(vec2(floor(w.x / 0.62), r + sd * 37.0)); vec3 col = 0.52 + 0.46 * cos(6.283 * (vec3(0.02, 0.35, 0.67) + g * 1.7 + 0.12 * h)); col = mix(vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(1.06, 1.0, 0.9), col, 0.22 + 0.5 * fract(g * 7.7)); if (fract(g * 5.3) < 0.34) col = vec3(0.80, 0.78, 0.74) - 0.25 * h; c = fy < 0.10 ? vec3(0.78) : fy < 0.62 + 0.26 * h ? mix(col, vec3(0.8), 0.18) * (0.70 + 0.30 * h) * (fract(w.x / 0.15 + r * 0.37) < 0.08 ? 0.5 : 1.0) : vec3(0.20);
  } else if (kd == 3 && w.y < 1.9 && w.y > 0.45) { float k = floor(w.x / 0.09), h = h2(vec2(k, sd * 71.0)), len = 0.75 + 0.35 * h2(vec2(floor(w.x / 0.9), sd)); c = w.y > 1.84 ? vec3(0.12) : w.y > 1.84 - len ? (h < 0.34 ? vec3(0.05, 0.052, 0.06) : h < 0.52 ? vec3(0.56, 0.52, 0.45) : h < 0.66 ? vec3(0.13, 0.17, 0.27) : h < 0.80 ? vec3(0.34, 0.33, 0.32) : h < 0.90 ? vec3(0.42, 0.29, 0.18) : 0.40 + 0.22 * cos(6.283 * (vec3(0.0, 0.3, 0.6) + h * 9.0))) * (0.75 + 0.35 * fract(h * 31.0)) : wall * 0.8; }
  else if (kd == 1) { if (w.y < 0.95) c *= 0.55 + 0.2 * step(0.5, fract(w.x / 0.24)); vec2 f = vec2(fract(w.x / 1.4) - 0.5, w.y - 1.6); if (abs(f.x) < 0.24 && abs(f.y) < 0.30) c = abs(f.x) > 0.21 || abs(f.y) > 0.27 ? vec3(0.08) : 0.4 + 0.35 * cos(6.283 * (vec3(0.05, 0.3, 0.55) + h2(vec2(floor(w.x / 1.4), sd)))); }
  if (w.y > 2.05 && w.y < 2.35 && kd != 1) c = br * 0.9 + 0.05; return c * dep;
}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  int md = int(vT.w + 0.5); vec3 n = normalize(vWn), c = vI.rgb * vT.rgb; float nz = texture2D(tNoise, vec2(vWp.x + vWp.z, vWp.y) * 0.21).r, dirt = texture2D(tNoise, vec2((vWp.x - vWp.z) * 0.16, vWp.y * 0.035)).g; stEm = vec3(0.0); stR = 0.88; stM = 0.0;
  if (md == 12) c = vT.rgb;
  if (md == 0 || md == 12) c *= (0.90 + 0.14 * nz) * (1.0 - 0.10 * dirt) * mix(0.74, 1.0, smoothstep(0.0, 0.07, vQ.z)); // штукатурка: у самой стены копится пыль
  else if (md == 1 || md == 8) { if (md == 1) c = vT.rgb; c *= 0.86 + 0.24 * nz; stR = 0.42; stM = 0.25; } // жесть и трубы
  else if (md == 2) { // стекло балкона: улица в отражении, за ним занавески, цветы, коробки, вечером у кого-то свет
    vec3 vd = normalize(vWp - cameraPosition); float F = 0.05 + 0.95 * pow(1.0 - clamp(abs(dot(vd, n)), 0.0, 1.0), 4.0), h = fract(vI.a * 7.31), px = vB.x * 1.5 + 1.5, id = floor(px), hh = fract(h * 13.7 + id * 0.618);
    vec3 in0 = hh < 0.34 ? vec3(0.55, 0.53, 0.48) * (0.72 + 0.28 * sin(vQ.x * 46.0 + h * 9.0)) : hh < 0.5 ? vec3(0.30, 0.22, 0.16) : vec3(0.045, 0.05, 0.055); in0 *= 0.45 + 0.4 * smoothstep(1.0, 2.6, vQ.y); if (hh > 0.62 && vQ.y < 1.28 + 0.22 * hh) in0 = mix(vec3(0.10, 0.16, 0.07), vec3(0.24, 0.17, 0.11), step(0.8, hh));
    float on = step(fract(h * 5.77), 0.30) * uNight; stEm = skyRef(reflect(vd, n), 1.0) * F + in0 * vec3(1.0, 0.74, 0.44) * on * 1.5; c = in0 * 0.5; stR = 0.08;
  } else if (md == 3) { c = vT.rgb * (fract(vI.a * 3.77) < 0.24 ? vec3(0.34, 0.20, 0.12) : vec3(1.0)); stR = 0.4; }
  else if (md == 9) { // дверь: волокна дерева или крашеный лист, в углублениях темнее
    float g = texture2D(tNoise, vec2(vQ.x * 2.7, vQ.y * 0.16)).r; c = vI.rgb * (0.74 + 0.40 * g) * mix(0.62, 1.0, smoothstep(0.045, 0.10, vQ.z)); stR = 0.45; }
  else if (md == 10) { c = vT.rgb * 0.7; stEm = vT.rgb * (0.05 + 2.6 * uNight); stR = 0.3; } // лампа
  else if (md == 11) { vec3 vd = normalize(vWp - cameraPosition); float F = 0.05 + 0.95 * pow(1.0 - clamp(abs(dot(vd, n)), 0.0, 1.0), 4.0); stEm = skyRef(reflect(vd, n), 1.0) * F + vec3(1.0, 0.72, 0.42) * 0.55 * uNight; c = vec3(0.02); stR = 0.08; }
  else if (md == 13) { // витрина
    vec3 vd = normalize(vWp - cameraPosition), r0 = vec3(n.z, 0.0, -n.x), ld = vec3(dot(vd, r0), vd.y, dot(vd, n)); float F = 0.06 + 0.94 * pow(1.0 - clamp(-ld.z, 0.0, 1.0), 4.0), sd = floor(fract(vI.a) * 512.0 + 0.5) / 512.0; int kd = int(floor(vI.a)); vec3 warm = kd == 1 ? vec3(1.0, 0.74, 0.46) : mix(vec3(1.0, 0.86, 0.68), vec3(0.93, 0.97, 1.0), step(0.45, sd));
    stEm = hall(vec3(vQ.xy, 0.0), ld, vB.z, vB.w, sd, kd, vI.rgb) * warm * (kd == 1 ? 0.8 : 1.0) * (0.24 + 0.62 * uNight) * (1.0 - F) + skyRef(reflect(vd, n), 1.0) * F; c = vec3(0.015); stR = 0.06;
  } else if (md == 14) { float q = fract(vI.a * 5.3); c = (q < 0.62 ? vec3(0.035, 0.037, 0.04) : q < 0.8 ? vec3(0.55, 0.56, 0.56) : vec3(0.10, 0.062, 0.035)) * (0.85 + 0.3 * nz); stR = 0.4; stM = 0.3; }
  else if (md == 15) { float q = fract(vI.a * 3.1); vec3 b = max(vI.rgb, vec3(0.02)); c = vT.rgb * (q < 0.55 ? mix(b, vec3(0.80, 0.78, 0.73), step(0.5, fract(vQ.x / 0.44))) : b) * (0.86 + 0.24 * nz); stR = 0.85; }
  else if (md == 16) { c = vI.rgb * 0.75 + 0.01; stR = 0.5; }
  else if (md == 4) { c = vT.rgb; stR = 0.5; stM = 0.3; }
  else if (md == 5) { c *= 0.84 + 0.3 * nz; stR = 0.7; }
  else if (md == 6) c = vT.rgb * (0.72 + 0.4 * nz) * (1.0 - 0.3 * dirt); // бетон плиты с потёками
  else if (md == 7) { // ограждение: профлист, листы со швами или ровная плита
    float w = fract(vI.a * 9.1), a = dot(vWp.xz, vec2(-n.z, n.x)); if (w < 0.42) c *= 0.88 + 0.12 * smoothstep(-0.5, 0.5, sin(a * 52.0)); else if (w < 0.7) c *= abs(fract(a / 0.62) - 0.5) > 0.485 ? 0.6 : 1.0; c *= (0.84 + 0.22 * nz) * (1.0 - 0.22 * dirt * smoothstep(1.0, 0.2, vQ.y)); stR = 0.7; }
  if (uSnow > 0.01 && md != 2) { float k = smoothstep(0.45, 0.85, n.y) * smoothstep(0.02, 0.3, uSnow) * smoothstep(0.10, 0.45, nz + uSnow * 0.5); c = mix(c, vec3(0.84, 0.87, 0.92), k); stR = mix(stR, 0.8, k); stM *= 1.0 - k; }
  if (uWet > 0.01) { c *= 1.0 - 0.22 * uWet * step(0.4, n.y); }
  // прожекторы у земли, те же, что рисует стена (cityart.js)
  if (uNight > 0.02 && vU.y > 0.5 && md != 2) { float x = (fract(vU.x / vU.y) - 0.5) * vU.y, h = max(0.0, vWp.y - 0.25), w = 0.42 + 0.30 * h; stEm += c * mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.74, 0.46), vU.z) * exp(-x * x / (w * w)) * smoothstep(0.0, 0.7, h) * (1.0 / (1.0 + 0.22 * h + 0.018 * h * h)) * (0.72 - 0.5 * n.y) * 3.4 * uNight; }
  diffuseColor.rgb = c;
}`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = stR;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = stM;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += stEm;");
    };
    return m;
  };
  const depth = (line) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.customProgramCacheKey = () => "stucco-d" + line; m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aA; attribute vec4 iP; attribute vec4 iS; attribute vec4 iC; uniform vec3 uEye; uniform vec2 uRad;").replace("#include <begin_vertex>", "vec3 transformed;\n{" + PLACE(line) + "\nif (kf < 0.004) transformed = vec3(0.0, -9999.0, 0.0); }"); }; return m; };
  const mats = [material(0), material(1)], deps = [depth(0), depth(1)], LINE = { corn: 1, course: 1, plinth: 1, cap: 1 }, CAST = { awn: 1, plate: 1, can: 1, door: 1, door2: 1, bal1: 1, bal2: 1, bal3: 1, corn: 1, hood: 1, tri: 1, seg: 1 };
  // на слабой графике остаётся то, что видно в силуэте дома
  const LOW = { vit: 1, awn: 1, plate: 1, can: 1, door: 1, door2: 1, corn: 1, pipe: 1, bal1: 1, bal2: 1, bal3: 1, cap: 1 };

  // ───────── раскладка по стенам ─────────
  const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), WHITE = [0.93, 0.91, 0.86], ZINC = [0.42, 0.44, 0.46];
  const LIN = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  // чем зашивают балконы: в цвет дома, белый пластик, вагонка, синий и зелёный лист, кирпичный
  const SHEET = ["#e4e4df", "#8a5a34", "#41607c", "#4d6b57", "#a9a49a", "#7c3f33", "#c9b88f"].map(LIN);
  // железные двери подъездов и дерево парадных
  const DOORS = ["#7a5440", "#85898d", "#5b7a66", "#96694c", "#61728a", "#8a3f33"].map(LIN), WOOD = ["#8f6140", "#75492f", "#a87446", "#587062", "#6b4630"].map(LIN), street = (e) => e.cl <= 7;
  const over = (L, a, b) => { if (L) for (const s of L.values()) if (s[0] < b && s[1] > a) return true; return false; }, taken = (w, a, b) => over(w.shops, a, b) || over(w.fr, a, b);
  // где вход: у жилых домов подъезды со двора, раз в двадцать с лишним метров, у старых парадная посередине уличной стены
  function doors(w) {
    if (w.y0 > 0.1 || w.top < 5) return null;
    if (!w.sib.doors) {
      const D = (w.sib.doors = new Map()), yard = w.st === 0 || w.st === 1 || w.st === 3, L = w.sib.filter((q) => q.l > (yard ? 11 : 7)).sort((a, b) => b.l - a.l).slice(0, 5); if (!L.length || (!yard && w.gfl === 1)) return null;
      const far = (q) => { const x = (q.ax + q.bx) / 2 + q.nx * 3, z = (q.az + q.bz) / 2 + q.nz * 3; if (G.buildingAt(x, z, 0.5)) return null; return G.nearestEdge(x, z, street, 90)?.d ?? 90; }, R = L.map((q) => [q, far(q)]).filter((q) => q[1] != null); if (!R.length) return null;
      const s = ([q, d]) => (yard ? q.l * 1.2 + Math.min(d, 60) : q.l * 0.4 - d * 2), q = R.sort((a, b) => s(b) - s(a))[0][0], g = grid(q), n = yard ? Math.max(1, Math.round(q.l / 24)) : 1, out = [];
      for (let i = 0; i < n; i++) { const u0 = q.u + (q.l * (i + 0.5)) / n; let bi = Math.floor(u0 / g.bw); for (const k of [0, 1, -1, 2]) { const b = bi + k, u = (b + 0.5) * g.bw; if (b < 0 || b >= g.nb || u - 1.4 < q.u + 0.3 || u + 1.4 > q.u + q.l - 0.3 || (yard && balcony(q, g, b, 1))) continue; const m = (u - q.u) / q.l, x = q.ax + (q.bx - q.ax) * m + q.nx * 1.5, z = q.az + (q.bz - q.az) * m + q.nz * 1.5; if (busy(x, z) || G.buildingAt(x, z, 0.3) || taken(q, u - 1.4, u + 1.4)) continue; out.push(b); break; } }
      if (out.length) D.set(q, out);
    }
    return w.sib.doors.get(w);
  }
  function wall(w) {
    const by = {}, g = grid(w); if (!g) return by; const sd = w.sd, rx = w.nz, rz = -w.nx, dx = (w.bx - w.ax) / w.l, dz = (w.bz - w.az) / w.l, low = w.y0 < 0.1;
    const hs = fract(sd * 0.3819 + 0.17), wash = hs > (w.st === 2 || w.st === 5 || w.st === 8 ? 0.30 : 0.93) ? 4.4 + 2.2 * fract(hs * 7.3) : 0, washC = fract(hs * 13.7); let uAt = 0, uDir = 1;
    const add = (k, x, y, z, a, b, c, col, s = 0) => { (by[k] ||= []).push(x, y, z, w.nx, a, b, c, w.nz, col[0], col[1], col[2], s, uAt, uDir, wash, washC); };
    const st = w.st, rich = g.rich, trim = lerp3(w.col, WHITE, 0.75).map((v) => v * 0.95), top = w.top;
    // продольные детали: начало у левого края, как видно с улицы
    const rev = dx * rx + dz * rz < 0, lx = rev ? w.bx : w.ax, lz = rev ? w.bz : w.az, kl = rev ? w.kb : w.ka, kr = rev ? w.ka : w.kb, line = (k, y, col, s = 1) => { uAt = rev ? w.u + w.l : w.u; uDir = rev ? -1 : 1; add(k, lx, y, lz, w.l, kl, kr, col, s); };
    if (rich) { const c = lerp3(w.col, [0.92, 0.9, 0.85], 0.62).map((v) => v * 0.9); if (!w.sl) line("corn", top - 0.56 * g.corn / 1.2, c, g.corn / 1.2); for (let f = Math.floor(w.y0 / g.fh) + 1; f * g.fh < g.band - 0.8; f++) if (f * g.fh > w.y0 + 0.4 && belt(g, f)) line("course", f * g.fh, trim); } else if (!w.sl) line("cap", top - 0.02, W); // под односкатной крышей край стены идёт наискось: ровный карниз туда не ложится
    if (rich && low) line("plinth", 0.55, lerp3(w.col, [0.42, 0.41, 0.4], 0.85));
    const P = (u, o = 0) => { uAt = u; uDir = rev ? -1 : 1; return [w.ax + dx * (u - w.u) + w.nx * o, w.az + dz * (u - w.u) + w.nz * o]; }, inside = (u, h) => u - h > w.u + 0.06 && u + h < w.u + w.l - 0.06;
    if ((rich || st === 1 || st === 8) && low && !w.sl && w.len > 8) for (const u of [0.75, w.len - 0.75]) if (inside(u, 0.1) && !over(w.fr, u - 0.25, u + 0.25)) { const [x, z] = P(u); add("pipe", x, 0, z, 0, g.band + (rich ? 0.1 : 0.35), 0, rnd(sd, 3) < 0.6 ? ZINC : lerp3(w.col, [0.3, 0.3, 0.3], 0.2)); }
    if (rich && !w.sl && g.corn > 0.85) { const n = Math.max(1, Math.round(w.l / 0.96)); for (let i = 0; i < n; i++) { const u = w.u + (w.l * (i + 0.5)) / n, [x, z] = P(u); add("mod", x, top - 0.46 * g.corn / 1.2, z, 0, 0, 0, lerp3(w.col, [0.92, 0.9, 0.85], 0.62).map((v) => v * 0.9)); } }
    // отделка окон: у богатых домов второй этаж самый нарядный
    const hw = g.hw, wh = (g.y1 - g.y0) * g.fh, arch = st === 5 || st === 8, rise = arch ? 0.1 * g.fh : 0, f0 = Math.floor((w.y0 + 0.05) / g.fh), top1 = g.floors, pick = rnd(sd, 1), door = doors(w);
    const hood = (f, bi) => { if (st !== 2 && st !== 5) return null; if (f === 1) return pick < 0.28 ? "tri" : pick < 0.46 ? (bi % 2 ? "seg" : "tri") : pick < 0.58 ? "seg" : pick < 0.86 ? "hood" : null; if (f === 2) return pick < 0.62 ? "hood" : null; return f === 3 && pick < 0.2 && top1 > 4 ? "hood" : null; };
    for (let f = f0; f <= top1; f++) {
      const y = (f + g.y0) * g.fh; if (y < w.y0 + 0.05) continue; const shop = w.gfl === 1 && f === 0 && low, dark = w.gfl === 2 && f === 0 && low; if (shop) continue;
      for (let bi = Math.max(0, Math.floor(w.u / g.bw)); bi < g.nb; bi++) {
        const u = (bi + 0.5) * g.bw; if (u > w.u + w.l) break; if (!inside(u, hw) || u - hw < 0.45 || u + hw > w.len - 0.45) continue;
        if (f === 0 && taken(w, u - hw - 0.1, u + hw + 0.1)) continue; const [x, z] = P(u), h = bh(bi, f, sd);
        // парадная или подъезд вместо окна первого этажа
        if (f === 0 && door && door.includes(bi)) { const [dx2, dz2] = P(u); if (st === 3 || st === 6 || st === 7) { const H = clamp(y + wh + 0.04, 2.6, 3.6), b = Math.min(Math.max(hw + 0.06, 1.25), g.bw / 2 - 0.02); add("vit", dx2, 0, dz2, b, H, 0, [0.3, 0.3, 0.3], 2 + h * 0.98); add("can", dx2, H + 0.05, dz2, b, 0, 0, W); } else if (st === 0 || st === 1) add("door", dx2, 0, dz2, 0, 0, 0, DOORS[Math.floor(rnd(sd, 11) * DOORS.length)], h); else add("door2", dx2 + w.nx * 0.075, 0, dz2 + w.nz * 0.075, 0, Math.max(2.86, y + wh + 0.06), 0, WOOD[Math.floor(rnd(sd, 12) * WOOD.length)], h); continue; }
        if (dark) { add("sill", x, 0.45 * g.fh, z, hw, 0, 0, W); continue; }
        const soviet = st === 0 || st === 1; let bal = false;
        if (balcony(w, g, bi, f)) {
          const b = soviet ? Math.min(g.bw * 0.5 - 0.06, hw + 0.5) : hw + 0.34, d = soviet ? 0.95 : 0.85; const [qx, qz] = P(u, d + 0.9);
          if (inside(u, b + 0.1) && (w.ka > -0.2 || u - b - w.u > d + 0.3) && (w.kb > -0.2 || w.u + w.l - u - b > d + 0.3) && !G.buildingAt(qx, qz, 0.2)) {
            bal = true; const by0 = f * g.fh + (soviet ? 0.06 : 0.02), own = sd % 4 === 1 ? SHEET[Math.floor(rnd(sd, 8) * SHEET.length)] : w.col.map((v) => Math.min(0.9, v * 1.12)), c = h < 0.62 ? own : SHEET[Math.floor(fract(h * 17.3) * SHEET.length)], glazed = soviet && fract(h * 5.31 + 0.2) < 0.56;
            if (soviet) add(glazed ? "bal2" : "bal1", x, by0, z, b, g.fh - 0.2, d, c, h); else add("bal3", x, by0, z, b, 0, d, trim, h);
          }
        }
        if (st === 2 || st === 5 || st === 8 || st === 9) {
          if (f === 0 && (st === 2 || st === 5) && low) { if (arch) add("arch", x, y, z, hw, wh - rise, rise, trim); else add("key", x, y, z, hw, wh, 0, trim); add("sill", x, y, z, hw, 0, 0, W); continue; }
          add(arch ? "arch" : "rect", x, y, z, hw, wh - rise, rise, st === 9 ? [0.86, 0.87, 0.86] : trim); if (y > 0.7) add("shelf", x, y, z, hw, 0, 0, st === 9 ? [0.86, 0.87, 0.86] : trim); else add("sill", x, y, z, hw, 0, 0, W);
          const gap = (f + 1 + g.y0) * g.fh - (y + wh) + (f === top1 ? 0.5 : 0); let k = st === 9 ? "tri" : hood(f, bi); if (k && k !== "hood" && gap < 1.0) k = "hood"; if (k && gap > 0.9) add(k, x, y, z, hw, wh - (arch ? 0.02 : 0.08), 0, st === 9 ? [0.86, 0.87, 0.86] : trim);
        } else if (!bal) add("sill", x, y, z, hw, 0, 0, W);
      }
    }
    return by;
  }

  // ───────── показ ─────────
  const root = new THREE.Group(); root.name = "stucco"; root.userData.still = true; root.matrixAutoUpdate = false;
  const T = {}, STEP = 16;
  for (const k in FORM) {
    const g = FORM[k]().geo(), ln = LINE[k] ? 1 : 0, m = new THREE.Mesh(g, mats[ln]); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false; m.customDepthMaterial = deps[ln]; m.visible = false; root.add(m);
    T[k] = { g, m, cap: 0, n: 0, a: null, b: null };
  }
  const room = (t, n) => { if (n <= t.cap) return; const cap = Math.max(256, Math.ceil(n * 1.4)), a = new Float32Array(cap * STEP); if (t.a) a.set(t.a.subarray(0, t.n * STEP)); t.b?.dispose?.(); const b = new THREE.InstancedInterleavedBuffer(a, STEP, 1); b.setUsage(THREE.DynamicDrawUsage); t.g.setAttribute("iP", new THREE.InterleavedBufferAttribute(b, 4, 0)); t.g.setAttribute("iS", new THREE.InterleavedBufferAttribute(b, 4, 4)); t.g.setAttribute("iC", new THREE.InterleavedBufferAttribute(b, 4, 8)); t.g.setAttribute("iU", new THREE.InterleavedBufferAttribute(b, 4, 12)); delete t.g._maxInstanceCount; t.a = a; t.b = b; t.cap = cap; }; // three.js запоминает размер первого списка и лишнее не рисует
  const tiles = new Map(); let dirty = true, lx = 1e9, lz = 1e9, on = true, q = -1;
  const REACH = () => [46, 78, 105][TX.q];
  function add(key, walls) { if (walls?.length) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const w of walls) { x0 = Math.min(x0, w.ax, w.bx); x1 = Math.max(x1, w.ax, w.bx); z0 = Math.min(z0, w.az, w.bz); z1 = Math.max(z1, w.az, w.bz); } tiles.set(key, { walls, x0, z0, x1, z1 }); const o = shopsOf.get(key); if (o) shops(key, o.recs, o.look); dirty = true; } }
  function drop(key) { if (tiles.delete(key)) dirty = true; }
  // настоящие магазины: recs из signs.js. Под вывеской витрина по ширине вывески, высоту вывески подгоняем под этаж дома
  const shopsOf = new Map(), LK = (kind) => (/cafe|restaurant|fast_food|bar|pub|bakery|coffee|confectionery|ice_cream/.test(kind) ? 1 : /bank|office|estate|travel|notary|insurance|post|clinic|dentist|doctors|hotel|bureau|copy|tailor|dry|laundry/.test(kind) ? 2 : /cloth|shoes|fashion|boutique|bag|jewel|optic|beauty|hair|cosmetic|perfum|gift|watch|furniture/.test(kind) ? 3 : 0);
  function wallAt(x, z, nx, nz) { for (const t of tiles.values()) { if (x < t.x0 - 1 || x > t.x1 + 1 || z < t.z0 - 1 || z > t.z1 + 1) continue; for (const w of t.walls) { if (w.y0 > 0.1 || w.nx * nx + w.nz * nz < 0.96) continue; const px = x - w.ax, pz = z - w.az, o = px * w.nx + pz * w.nz; if (o < -0.6 || o > 0.8) continue; const s = (px * (w.bx - w.ax) + pz * (w.bz - w.az)) / w.l; if (s > 0.6 && s < w.l - 0.6) return [w, s]; } } return null; }
  // стена у точки из игры: точка часто стоит на самом углу, поэтому берём и чуть за концом стены, а совсем короткие обходим
  function wallBy(x, z, nx, nz) {
    let best = null, bd = 1e9; for (const t of tiles.values()) { if (x < t.x0 - 3 || x > t.x1 + 3 || z < t.z0 - 3 || z > t.z1 + 3) continue; for (const w of t.walls) { const al = w.nx * nx + w.nz * nz; if (w.y0 > 0.1 || al < 0.45) continue; const px = x - w.ax, pz = z - w.az, o = px * w.nx + pz * w.nz; if (o < -1 || o > 1.2) continue; const s = (px * (w.bx - w.ax) + pz * (w.bz - w.az)) / w.l, out = Math.max(0, -s, s - w.l); if (out > 1.8) continue; const c = out + Math.max(0, 5 - w.l) * 1.5 + Math.abs(o) * 0.5 + Math.max(0, 0.94 - al) * 4; if (c < bd) { bd = c; best = [w, Math.max(0, Math.min(w.l, s))]; } } }
    return best;
  }
  const under = (w, y) => Math.max(2.72, Math.min(y, w.top - 0.86)); // на низком доме вывеска прячется под карниз
  // места из игры: бизнесы и магазины получают настоящую витрину, дома — дверь. Точка сдвигается к середине окна, чтобы вход не резал соседние окна
  function front(mk) {
    const kind = FRONT[mk.kind]; if (!kind || mk.bare) return null; const o = (mk.at0 ||= [mk.fx, mk.fz, mk.x, mk.z, mk.nx, mk.nz]), hit = wallBy(o[0], o[1], o[4], o[5]), g = hit && grid(hit[0]), R = { kind, hw: kind === 1 ? 2.35 : 1.3, y: 3.45, w: null, top: 2.86 }; [mk.fx, mk.fz, mk.x, mk.z, mk.nx, mk.nz] = o; if (!hit) return R;
    const [w, s] = hit, dx = (w.bx - w.ax) / w.l, dz = (w.bz - w.az) / w.l; let u = w.u + s; R.w = w; R.a = Math.atan2(w.nx, w.nz);
    if (g) { const bw = g.bw, lo = Math.ceil((w.u + 0.15) / bw), hi = Math.floor((w.u + w.l - 0.15) / bw), n0 = Math.min(kind === 1 ? clamp(Math.round(5.4 / bw), 1, Math.max(1, Math.floor(7.4 / bw))) : 1, hi - lo); let ok = false;
      for (const lim of [3.2, 9]) for (let n = n0; n > 0 && !ok; n--) { if (kind === 1 && n * bw < 2.5) break; const b0 = clamp(Math.round(u / bw - n / 2), lo, hi - n), c = (b0 + n / 2) * bw; if (Math.abs(c - u) < lim) { ok = true; u = c; if (kind === 1) R.hw = (n * bw) / 2 - 0.05; } }
      R.y = clamp((Math.min(3.2, g.y1 * g.fh) + (1 + g.y0) * g.fh) / 2, 2.95, 3.9); if (kind === 1) R.y = under(w, R.y); R.top = Math.max(2.86, g.y1 * g.fh + 0.06); }
    R.hw = Math.min(R.hw, w.l / 2 - 0.12); u = clamp(u, w.u + R.hw + 0.1, w.u + w.l - R.hw - 0.1); const q = u - w.u; mk.fx = w.ax + dx * q; mk.fz = w.az + dz * q; {
      // точка встаёт прямо перед дверью. Если там чужая стена или узко, подходит ближе или остаётся на старом месте
      const free = (x, z) => !G.buildingAt(x, z, 0) && G.hit(o[2], o[3], x, z) > 1, D = clamp(Math.hypot(o[2] - o[0], o[3] - o[1]), 1.3, 2.4), spot = [[mk.fx + w.nx * D, mk.fz + w.nz * D], [mk.fx + w.nx * 1.3, mk.fz + w.nz * 1.3], [o[2] + dx * (q - s), o[3] + dz * (q - s)]].find(([x, z]) => free(x, z));
      if (spot) [mk.x, mk.z] = spot; mk.nx = w.nx; mk.nz = w.nz;
    }
    if (mk.ring) { mk.ring.position.set(mk.x, mk.ring.position.y, mk.z); mk.ring.updateMatrixWorld(true); }
    if (!w.fr?.has(mk)) { (w.fr ||= new Map()).set(mk, [u - (kind === 1 ? R.hw : 1.35), u + (kind === 1 ? R.hw : 1.35)]); for (const e of w.sib) e.g = null; w.sib.doors = null; dirty = true; } return R;
  }
  const anchor = (list) => { for (const mk of list || []) front(mk); };
  function shops(key, recs, look) {
    const by = {}, put = (k, r, nx, nz, x, y, z, a, b, c, col, s) => (by[k] ||= []).push(x, y, z, nx, a, b, c, nz, col[0], col[1], col[2], s, 0, 1, 0, 0), on = new Map();
    for (const r of recs) if (r.mk) { const F = (r.f = front(r.mk)); r.x = r.mk.fx; r.z = r.mk.fz; r.y = F.y; r.hw = F.hw; r.w = F.hw * 2; r.a = F.a ?? r.a; }
    for (const r of recs) { if (!r.s || r.mk) continue; r.hide = r.vit = r.awn = false; r.at ||= [r.x, r.z, r.w, r.a]; [r.x, r.z, r.w, r.a] = r.at; r.hw = 0; const nx = Math.sin(r.a), nz = Math.cos(r.a), hit = wallAt(r.x, r.z, nx, nz); r.y = 3.45; r.hit = hit; if (hit) { r.a = Math.atan2(hit[0].nx, hit[0].nz); const g = grid(hit[0]); if (g) { const a = Math.min(3.2, g.y1 * g.fh), b = (1 + g.y0) * g.fh; r.y = under(hit[0], clamp((a + b) / 2, 2.95, 3.9)); } if (!on.has(hit[0])) { on.set(hit[0], []); hit[0].shops = []; } on.get(hit[0]).push(r); } }
    for (const [w, L] of on) { L.sort((a, b) => a.hit[1] - b.hit[1]); const g = grid(w); let free = 0;
      L.forEach((r, i) => {
        const s = r.hit[1], uc = w.u + s, bw = g ? g.bw : 1, lo = Math.max(free, Math.ceil((w.u + 0.15) / bw)), hi = Math.floor((w.u + w.l - 0.15) / bw), later = L.length - 1 - i;
        for (let n = g ? clamp(Math.round(r.w / bw), 1, Math.max(1, Math.floor(8.8 / bw))) : 0; n > 0; n--) {
          const b1 = clamp(Math.round(uc / bw - n / 2), lo, Math.max(lo, hi - n)), b0 = [0, 1, -1, 2, -2].map((d) => b1 + d).find((b) => b >= lo && b + n <= hi && !(n > 1 && b + n + later > hi) && Math.abs((b + n / 2) * bw - uc) <= Math.max(2.6, bw * 0.9) && !over(w.fr, b * bw + 0.05, (b + n) * bw - 0.05)); if (b0 == null) continue;
          const u = (b0 + n / 2) * bw, m = (u - w.u) / w.l; free = b0 + n; r.hw = (n * bw) / 2 - 0.05; r.hit[1] = u - w.u; r.x = w.ax + (w.bx - w.ax) * m; r.z = w.az + (w.bz - w.az) * m; r.w = r.hw * 2; return; // вывеска во всю витрину
        }
        if (over(w.fr, uc - r.w / 2, uc + r.w / 2)) { r.hide = true; return; } // место занято входом из игры
        const a = i ? (s - L[i - 1].hit[1]) / 2 : 1e9, b = i + 1 < L.length ? (L[i + 1].hit[1] - s) / 2 : 1e9; r.hw = Math.min(r.w / 2 + 0.3, a - 0.06, b - 0.06, s - 0.25, w.l - s - 0.25, 4.2); if (g && r.hw > 0) free = Math.max(free, Math.ceil((uc + r.hw) / bw));
      }); }
    for (const r of recs) {
      if (r.hide) continue; const nx = Math.sin(r.a), nz = Math.cos(r.a); if (r.mk) { place(r, nx, nz, put, look); continue; } if (!r.s) continue; const [bg] = look(r.kind, r.name), col = LIN(bg), sd = fract(Math.abs(r.x * 3.17 + r.z * 7.31)) * 0.98 + 0.01, w = r.hit?.[0], open = w && !busy(r.x + nx * 1.5, r.z + nz * 1.5, true), win = open && r.hw > 0.95;
      if (r.let) { // объёмные буквы: место между витриной и вторым этажом, на богатом доме выше пояса
        const g = w && grid(w); if (!g) r.let = false; else { const lo = Math.max(win ? r.y - 0.36 : Math.min(3.2, g.y1 * g.fh) + 0.16, g.rich && g.fh < g.band - 0.8 ? g.fh + 0.14 : 0), hi = Math.min((1 + g.y0) * g.fh - (g.rich ? 0.24 : 0.14), g.band - 0.08, w.top - 0.3); if (hi - lo < 0.4) r.let = false; else { r.hl = Math.min(hi - lo, 0.95); r.yl = lo + r.hl / 2 + (hi - lo - r.hl) * 0.35; } }
      }
      if (!r.let) put("plate", r, nx, nz, r.x, r.y, r.z, Math.max(Math.min(r.w, 26) / 2, open ? r.hw : 0) + 0.02, 0, 0, col, sd);
      if (!win) continue; const kd = LK(r.kind), h = r.y - 0.47, uc = w.u + r.hit[1]; (w.shops ||= []).push([uc - r.hw, uc + r.hw]); w.g = null; for (const q of w.sib) q.g = null; w.sib.doors = null;
      r.vit = true; put("vit", r, nx, nz, r.x, 0, r.z, r.hw, h, 0, col.map((v) => v * 0.8 + 0.02), kd + sd); r.awn = fract(sd * 7.7) < (kd === 1 ? 0.55 : 0.12) && r.hw > 1.2; if (r.awn) put("awn", r, nx, nz, r.x, h + 0.02, r.z, r.hw, 0, 0, col, sd);
    }
    // табличка с адресом висит на простенке, а не за витриной и не на окне
    for (const r of recs) {
      if (r.s || r.mk) continue; r.at ||= [r.x, r.z, 0, r.a]; [r.x, r.z, , r.a] = r.at; r.y = 2.6; r.hide = false; const hit = wallAt(r.x, r.z, Math.sin(r.a), Math.cos(r.a)); if (!hit) continue; const [w, s] = hit, g = grid(w), u0 = w.u + s, a = w.u + 0.72, b = w.u + w.l - 0.72; if (b < a) continue;
      const near = (L) => { let u = null; for (const v of L) { const q = clamp(v, a, b); if (!taken(w, q - 0.42, q + 0.42) && (u === null || Math.abs(q - u0) < Math.abs(u - u0))) u = q; } return u; }, bays = (o) => { const L = []; for (let n = Math.floor(w.u / g.bw); n <= Math.ceil((w.u + w.l) / g.bw); n++) L.push((n + o) * g.bw); return L; }; let u = null;
      if (!g) u = near([0, 0.6, -0.6, 1.2, -1.2, 2, -2, 3, -3, 4.5, -4.5, 6, -6, 9, -9].map((d) => u0 + d));
      else { if (2 * g.wx * g.bw > 0.72) u = near(bays(0)); const lo = Math.min(3.2, g.y1 * g.fh), hi = (1 + g.y0) * g.fh; if (u === null && hi - lo > 0.46) { u = near([...bays(0), ...bays(0.5)]); r.y = (lo + hi) / 2; } }
      if (u === null) { r.hide = true; continue; } const m = (u - w.u) / w.l; r.x = w.ax + (w.bx - w.ax) * m; r.z = w.az + (w.bz - w.az) * m; r.a = Math.atan2(w.nx, w.nz);
    }
    fronts?.(key, recs.filter((r) => !r.hide && (r.mk || r.vit)).map((r) => [r.x, r.z, Math.sin(r.a), Math.cos(r.a), r.mk && r.f.kind !== 1 ? 1.1 : r.hw, r.mk && r.f.kind !== 1 ? r.f.top + 0.1 : r.y + 0.62]));
    const o = { recs, look, g: {}, x: 0, z: 0 }; for (const k in by) o.g[k] = new Float32Array(by[k]); shopsOf.set(key, o); dirty = true;
  }
  function place(r, nx, nz, put, look) {
    const { kind, w, top } = r.f, h = fract(Math.abs(r.x * 3.17 + r.z * 7.31)) * 0.98 + 0.01; if (kind === 1) { const col = LIN((r.col || look(r.kind, r.name))[0]), H = r.y - 0.47, kd = LK(r.kind); put("plate", r, nx, nz, r.x, r.y, r.z, r.hw + 0.02, 0, 0, col, h); put("vit", r, nx, nz, r.x, 0, r.z, r.hw, H, 0, col.map((v) => v * 0.8 + 0.02), kd + h); r.awn = fract(h * 7.7) < (kd === 1 ? 0.7 : 0.35); r.vit = true; if (r.awn) put("awn", r, nx, nz, r.x, H + 0.02, r.z, r.hw, 0, 0, col, h); return; }
    const st = w ? w.st : 5; if (kind === 3 || st === 0 || st === 1) put("door", r, nx, nz, r.x, 0, r.z, 0, 0, 0, kind === 3 ? LIN("#4a4e55") : DOORS[Math.floor(h * DOORS.length)], h);
    else if (st === 3 || st === 6) { const H = clamp(top, 2.6, 3.6); put("vit", r, nx, nz, r.x, 0, r.z, 1.25, H, 0, [0.3, 0.3, 0.3], 2 + h); put("can", r, nx, nz, r.x, H + 0.05, r.z, 1.25, 0, 0, W, h); } else { const o = w && (st === 2 || st === 5) ? 0.075 : 0; put("door2", r, nx, nz, r.x + nx * o, 0, r.z + nz * o, 0, top, 0, WOOD[Math.floor(h * WOOD.length)], h); }
  }
  function unshop(key) { if (shopsOf.delete(key)) dirty = true; }
  function update(P, cam) {
    const e = cam || P; U.uEye.value.set(e.x, 0, e.z); root.visible = on; if (!on) return; if (q !== TX.q) { q = TX.q; dirty = true; const r = REACH(); U.uRad.value.set(r * 0.66, r * 0.94); for (const k in T) T[k].m.castShadow = q > 0 && !!CAST[k]; }
    if (!dirty && Math.hypot(P.x - lx, P.z - lz) < 5) return; dirty = false; lx = P.x; lz = P.z; const r = REACH() + 6; let fresh = 0; cand.length = 0; stale = true;
    for (const t of tiles.values()) {
      if (Math.hypot(Math.max(t.x0 - P.x, 0, P.x - t.x1), Math.max(t.z0 - P.z, 0, P.z - t.z1)) > r) continue;
      for (const w of t.walls) {
        const px = P.x - w.ax, pz = P.z - w.az; if (px * w.nx + pz * w.nz < -9) continue; const dx = w.bx - w.ax, dz = w.bz - w.az, s = clamp((px * dx + pz * dz) / (w.l * w.l), 0, 1); if (Math.hypot(px - dx * s, pz - dz * s) > r) continue;
        if (!w.g) { if (fresh > 60) { dirty = true; continue; } fresh++; const by = wall(w); w.g = {}; for (const k in by) w.g[k] = new Float32Array(by[k]); }
        const v = (w.see ||= { x0: Math.min(w.ax, w.bx) - 1.6, z0: Math.min(w.az, w.bz) - 1.6, x1: Math.max(w.ax, w.bx) + 1.6, z1: Math.max(w.az, w.bz) + 1.6, y0: (w.y0 || 0) - 0.2, y1: w.top + 1.8, on: false, g: null }); v.g = w.g; cand.push(v);
      }
    }
    for (const o of shopsOf.values()) for (const v of (o.see ||= heaps(o.g))) if (Math.hypot(v.x - P.x, v.z - P.z) < r) cand.push(v);
  }
  // витрина, вывеска и дверь одного места — одна группа
  function heaps(g) {
    const at = new Map(); for (const k in g) { const a = g[k]; for (let i = 0; i < a.length; i += STEP) { const x = a[i], y = a[i + 1], z = a[i + 2], id = Math.round(x) + "," + Math.round(z); let v = at.get(id); if (!v) at.set(id, (v = { x, z, x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, y0: -0.2, y1: 4.5, on: false, g: {} })); const r = Math.max(1.4, a[i + 4]) + 1.6; v.x0 = Math.min(v.x0, x - r); v.x1 = Math.max(v.x1, x + r); v.z0 = Math.min(v.z0, z - r); v.z1 = Math.max(v.z1, z + r); v.y1 = Math.max(v.y1, y + Math.max(0, a[i + 5]) + 1.6); (v.g[k] ||= []).push(...a.subarray(i, i + STEP)); } }
    for (const v of at.values()) for (const k in v.g) v.g[k] = Float32Array.from(v.g[k]); return [...at.values()];
  }
  // каждый кадр: видеокарте отдаём детали только тех стен, которые видно
  const cand = []; let stale = true;
  function show(S, cam) {
    if (!on || !S.sift(cand, cam, stale, q > 0 ? 20 : 0)) return; stale = false; for (const k in T) T[k].n = 0;
    for (const l of cand) if (l.on) for (const k in l.g) { if (!q && !LOW[k]) continue; const t = T[k], a = l.g[k], n = a.length / STEP; room(t, t.n + n); t.a.set(a, t.n * STEP); t.n += n; }
    for (const k in T) { const t = T[k]; t.m.visible = t.n > 0; t.g.instanceCount = t.n; if (t.n) { t.b.clearUpdateRanges(); t.b.addUpdateRange(0, t.n * STEP); t.b.needsUpdate = true; } }
  }
  return { root, add, drop, update, show, shops, unshop, anchor, walls: () => [...tiles.values()].map((t) => t.walls), get stat() { let n = 0, tr = 0; const by = {}; for (const k in T) { n += T[k].n; tr += T[k].n * T[k].g.userData.tris; if (T[k].n) by[k] = T[k].n; } return { n, tris: tr, by }; }, set on(v) { on = v; root.visible = v; dirty = true; }, T };
}
