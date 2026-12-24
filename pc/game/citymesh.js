// 3D настоящей Москвы: из тайла карты (geo.js) собираются меши зданий, крыш, куполов, дорог с разметкой,
// зебр, трамвайных путей, парков, воды с набережными, мостов, заборов, деревьев, фонарей и светофоров.
// Всё одного вида в тайле склеивается в один меш, чтобы телефон тянул.
import { ringArea, inRing } from "./geo.js";

export function createMesher(THREE, art, cutAt, opt = {}) {
  const MAT = art.MAT;
  const SRGB = THREE.SRGBColorSpace;
  const tmpC = new THREE.Color();
  // цвет из карты бывает просто словом: «blue», «gray». Настоящая фасадная краска бледнее, а бетон теплее и светлее
  const paintOf = (rgb) => {
    const mx = Math.max(...rgb), mn = Math.min(...rgb), s = mx ? (mx - mn) / mx : 0;
    if (s < 0.08) { const v = mx / 255; if (v > 0.3 && v < 0.76) { const k = 255 * (v + (0.76 - v) * 0.6) / mx; return [rgb[0] * k, rgb[1] * k * 0.985, rgb[2] * k * 0.95]; } return rgb; }
    const warm = rgb[0] === mx && rgb[2] <= rgb[1] * 1.1, lilac = rgb[1] === mn && rgb[2] > rgb[1] * 1.12, lim = warm ? 0.62 : lilac ? 0.13 : 0.27; // сиреневых и ярко-синих домов в центре нет, есть пастельные
    if (s <= lim) return rgb;
    const S = lim + (s - lim) * 0.15, up = warm ? 1 : Math.max(1, 186 / mx), k = S / s;
    return rgb.map((c) => (mx - (mx - c) * k) * up);
  };
  const lin = (rgb) => { tmpC.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, SRGB); return [tmpC.r, tmpC.g, tmpC.b]; };

  // материалы земли: фототекстуры в мировых метрах. offset разводит слои, лежащие почти на одной высоте
  const TX = art.TX;
  const ROAD = { color: "#dde3ea", gain: 1.45, stoch: true, two: "asphalt2", wet: true, snow: 0.55 };
  const metal = (color, o = {}) => TX.mat("plaster", { color, size: 0.9, rough: 0.6, nk: 0.35, macro: 0.45, ...o, base: { metalness: 0.5, ...(o.base || {}) } });
  const GM = {
    ground: TX.mat("slab", { cells: [5, 5], wet: true, snow: 0.8, macro: 0.5 }),
    curb: TX.mat("granite", { color: "#7f7c78", offset: 2, size: 1.2, wet: true, snow: 0.6 }),
    road: TX.mat("asphalt", { ...ROAD, offset: 3 }),
    road2: TX.mat("asphalt", { ...ROAD, offset: 4, color: "#d2d6da", macro: 0.6 }),
    ped: TX.mat("ped", { offset: 3, wet: true, snow: 0.7 }),
    foot: TX.mat("foot", { offset: 2, wet: true, snow: 0.8 }),
    path: TX.mat("gravel", { offset: 2, stoch: true, wet: true, snow: 0.9 }),
    steps: TX.mat("step", { offset: 2, wet: true, snow: 0.8 }),
    park: TX.mat("lawn", { offset: 1, color: "#e8ffd2", gain: 1.25, stoch: true, two: "meadow", snow: 1 }),
    grass: TX.mat("lawn", { offset: 1.5, stoch: true, two: "meadow", color: "#e8fad6", gain: 1.2, snow: 1 }),
    wood: TX.mat("forest", { offset: 1.5, stoch: true, two: "meadow", snow: 0.95 }),
    play: TX.mat("rubber", { offset: 2, color: "#a8433e", stoch: true, wet: true, snow: 0.8 }),
    pitch: TX.mat("rubber", { offset: 2, color: "#3f7a4a", stoch: true, wet: true, snow: 0.8 }),
    parking: TX.mat("asphalt", { ...ROAD, offset: 2, color: "#dcdfe2" }),
    flower: TX.mat("soil", { offset: 2, stoch: true, snow: 0.9 }),
    dirt: TX.mat("soil", { offset: 1.5, stoch: true, two: "meadow", snow: 0.9, wet: true }),
    deck: TX.mat("deck", { offset: 2, wet: true, snow: 0.8 }),
    square: TX.mat("cobble", { offset: 1.5, color: "#dbe2ee", wet: true, snow: 0.7, plax: 0.03 }),
    shrub: TX.mat("lawn", { offset: 1.5, stoch: true, two: "forest", color: "#c2d2b0", snow: 1 }),
    water: MAT.water,
    mark: TX.mat("asphalt", { ...ROAD, offset: 6, paint: "#e9e6dc" }),
    markY: TX.mat("asphalt", { ...ROAD, offset: 6, paint: "#f2c230" }),
    rail: metal("#9a9da3", { offset: 5, rough: 0.4 }),
    ballast: TX.mat("ballast", { offset: 2, stoch: true, snow: 0.8 }),
    granite: TX.mat("granite", { color: "#9c918a", size: 1.6, snow: 0.8, macro: 0.6 }),
    railing: metal("#2a2c31", { bars: true }),
    wall: TX.mat("brick", { color: "#a2604a", snow: 0.8, macro: 0.8 }),
    fence: metal("#2e3136", { bars: true }),
    retain: TX.mat("concrete", { color: "#a39d94", snow: 0.8, macro: 0.8 }),
  };
  const AREA = { 1: "water", 2: "park", 3: "grass", 4: "wood", 5: "play", 6: "pitch", 7: "parking", 8: "flower", 9: "dirt", 10: "park", 11: "square", 12: "shrub" };
  const AY = { water: -1.35, park: 0.01, grass: 0.022, wood: 0.024, play: 0.03, pitch: 0.03, parking: 0.026, flower: 0.034, dirt: 0.018, square: 0.014, shrub: 0.028 };
  const facadeM = art.facadePolyMaterial(cutAt);
  // красные крыши — черепица, остальные — фальцевое железо, как в старой Москве
  const roofM = TX.mat("seam", { two: "claytile", twoBy: "red", roof: true, cut: cutAt, snow: 1, macro: 0.7, rough: 0.9, base: { vertexColors: true, metalness: 0.08 } });
  const domeM = art.cutMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75 }), cutAt);

  // ───────── построитель геометрии ─────────
  function Geo(attrs) {
    const g = { pos: [], nor: [], col: [], uv: [], extra: attrs ? attrs.map(() => []) : [] };
    g.v = (x, y, z, nx, ny, nz, c, u, v, ex) => {
      g.pos.push(x, y, z); g.nor.push(nx, ny, nz);
      if (c) g.col.push(c[0], c[1], c[2]);
      if (u !== undefined) g.uv.push(u, v);
      if (ex) ex.forEach((a, k) => g.extra[k].push(...a));
    };
    g.build = () => {
      if (!g.pos.length) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(g.nor, 3));
      if (g.col.length) geo.setAttribute("color", new THREE.Float32BufferAttribute(g.col, 3));
      if (g.uv.length) geo.setAttribute("uv", new THREE.Float32BufferAttribute(g.uv, 2));
      if (attrs) attrs.forEach((a, k) => geo.setAttribute(a[0], new THREE.Float32BufferAttribute(g.extra[k], a[1])));
      geo.computeBoundingSphere();
      return geo;
    };
    return g;
  }
  // плоский многоугольник с дырками на высоте y, текстура в мировых метрах
  function flat(g, rings, y, c, up = true) {
    const toV = (R) => { const a = []; for (let q = 0; q < R.length; q += 2) a.push(new THREE.Vector2(R[q], R[q + 1])); return a; };
    const contour = toV(rings[0]);
    if (contour.length < 3) return;
    const holes = rings.slice(1).map(toV).filter((h) => h.length >= 3);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { return; }
    const all = contour.concat(...holes);
    for (const t of tris) {
      const a = all[t[0]], b = all[t[1]], d = all[t[2]];
      const cr = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
      // нормаль вверх: в осях x, z (z на юг) обход должен быть по часовой стрелке
      const order = (cr < 0) === up ? [a, b, d] : [a, d, b];
      for (const p of order) g.v(p.x, y, p.y, 0, up ? 1 : -1, 0, c, p.x, p.y);
    }
  }
  // лента вдоль ломаной: дорога, дорожка, разметка
  function ribbon(g, P, hw, y, from = 0, to = Infinity, off = 0) {
    const n = P.length / 2;
    if (n < 2) return;
    const L = [];
    for (let q = 0; q < n; q++) {
      let nx = 0, nz = 0;
      if (q > 0) { const dx = P[q * 2] - P[q * 2 - 2], dz = P[q * 2 + 1] - P[q * 2 - 1], l = Math.hypot(dx, dz) || 1; nx += -dz / l; nz += dx / l; }
      if (q < n - 1) { const dx = P[q * 2 + 2] - P[q * 2], dz = P[q * 2 + 3] - P[q * 2 + 1], l = Math.hypot(dx, dz) || 1; nx += -dz / l; nz += dx / l; }
      const l = Math.hypot(nx, nz) || 1;
      nx /= l; nz /= l;
      let k = 1;
      if (q > 0 && q < n - 1) { const dx = P[q * 2 + 2] - P[q * 2], dz = P[q * 2 + 3] - P[q * 2 + 1], ll = Math.hypot(dx, dz) || 1; k = 1 / Math.max(0.5, Math.abs(nx * (-dz / ll) + nz * (dx / ll))); }
      L.push([nx * k, nz * k]);
    }
    for (let q = 0; q < n - 1; q++) {
      const ax = P[q * 2], az = P[q * 2 + 1], bx = P[q * 2 + 2], bz = P[q * 2 + 3];
      const [anx, anz] = L[q], [bnx, bnz] = L[q + 1];
      const a0 = [ax + anx * (off - hw), az + anz * (off - hw)], a1 = [ax + anx * (off + hw), az + anz * (off + hw)];
      const b0 = [bx + bnx * (off - hw), bz + bnz * (off - hw)], b1 = [bx + bnx * (off + hw), bz + bnz * (off + hw)];
      quadUp(g, a0, a1, b1, b0, y);
    }
  }
  function quadUp(g, a, b, c, d, y, col) {
    // a, b, c, d по кругу; нормаль вверх
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const tri = (p, q, r) => { for (const v of cr < 0 ? [p, q, r] : [p, r, q]) g.v(v[0], y, v[1], 0, 1, 0, col, v[0], v[1]); };
    tri(a, b, c); tri(a, c, d);
  }
  function disc(g, x, z, r, y, seg = 12) {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const p1 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p2 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      for (const v of [[x, z], p2, p1]) g.v(v[0], y, v[1], 0, 1, 0, null, v[0], v[1]);
    }
  }
  // вертикальная стенка от y0 до y1 вдоль отрезка, нормаль (nx, nz)
  function wallQuad(g, ax, az, bx, bz, y0, y1, nx, nz, col, uv0 = 0, ex) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const A = [ax, y0, az, uv0, y0], B = [bx, y0, bz, uv0 + L, y0], Cc = [bx, y1, bz, uv0 + L, y1], D = [ax, y1, az, uv0, y1];
    const face = -dz * nx + dx * nz > 0; // ABC смотрит в (-dz, dx)
    const order = face ? [A, B, Cc, A, Cc, D] : [A, Cc, B, A, D, Cc];
    for (const p of order) g.v(p[0], p[1], p[2], nx, 0, nz, col, p[3], p[4], ex ? ex(p) : null);
  }

  // ───────── здания ─────────
  function buildingGeo(t, out) {
    const fac = out.fac, roof = out.roof, dome = out.dome;
    for (const b of t.b) {
      if (b.flags & 1) continue; // контур, у которого есть части: рисуем части
      const R0 = b.rings[0];
      if (R0.length < 6) continue;
      const wallC = lin(b.st === 4 || b.st >= 10 ? b.wall : paintOf(b.wall)), roofC = lin(paintOf(b.roof));
      const pitched = b.rs && b.rs !== 4 && b.rs !== 5 && b.rings.length === 1;
      const round = b.rs === 4 || b.rs === 5;
      const top = b.h - (b.rs && b.rh ? b.rh : 0);
      const y0 = b.mh;
      if (top - y0 < 0.3 && !round) continue;
      const sd = ((b.cx * 13.7 + b.cz * 7.3) % 97 + 97) % 97;
      // у домов, сделанных вручную (стиль 10 и выше), в сиде ещё и число этажей: окна только на них
      const gfl = b.gfl ?? (b.mh > 0.1 ? 0 : (b.flags & 4 ? 0 : (b.st === 0 && sd % 2 ? 2 : (b.st === 2 || b.st === 3 || b.st === 5 || b.st === 7) && sd % 3 === 0 ? 1 : 0)));
      const facA = [b.st, gfl, b.st >= 10 ? Math.floor(sd) + (b.lv || 0) * 100 : sd, b.fh || 3.2];
      // стены: соседние почти прямые рёбра — одна стена, окна по всей её длине
      for (let ri = 0; ri < b.rings.length; ri++) {
        const R = b.rings[ri];
        const n = R.length / 2;
        const outer = ri === 0, ccw = ringArea(R) > 0;
        const sgn = (outer ? ccw : !ccw) ? 1 : -1;
        // разбиваем кольцо на стены
        const dir = (q) => { const a = q % n, c = (q + 1) % n; return Math.atan2(R[c * 2 + 1] - R[a * 2 + 1], R[c * 2] - R[a * 2]); };
        let start = 0;
        for (let q = 0; q < n; q++) { let d = Math.abs(dir(q) - dir(q - 1 + n)); if (d > Math.PI) d = Math.PI * 2 - d; if (d > 0.45) { start = q; break; } }
        let q = 0;
        while (q < n) {
          const wall = [start + q];
          let len = 0;
          const e0 = (start + q) % n;
          len += Math.hypot(R[((e0 + 1) % n) * 2] - R[e0 * 2], R[((e0 + 1) % n) * 2 + 1] - R[e0 * 2 + 1]);
          q++;
          while (q < n) {
            let d = Math.abs(dir(start + q) - dir(start + q - 1)); if (d > Math.PI) d = Math.PI * 2 - d;
            if (d > 0.45) break;
            const e = (start + q) % n;
            len += Math.hypot(R[((e + 1) % n) * 2] - R[e * 2], R[((e + 1) % n) * 2 + 1] - R[e * 2 + 1]);
            wall.push(start + q); q++;
          }
          let u = 0;
          for (const ei of wall) {
            const e = ei % n, f = (e + 1) % n;
            const ax = R[e * 2], az = R[e * 2 + 1], bx = R[f * 2], bz = R[f * 2 + 1];
            const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
            const nx = (dz / l) * sgn, nz = (-dx / l) * sgn;
            wallQuad(fac, ax, az, bx, bz, y0, top, nx, nz, wallC, u, (p) => [[p[3], p[4], len, top], facA]);
            u += l;
          }
        }
      }
      // крыша
      if (!b.rs || (!pitched && !round)) { flatRoof(fac, b.rings, top, roofC, facA); continue; }
      if (round) { domeRoof(b, top, roofC, (b.flags & 4) || b.roof[0] > 150 ? dome : roof); continue; }
      hipRoof(roof, fac, b, R0, top, roofC, wallC, facA);
    }
  }
  function flatRoof(g, rings, y, c, facA) {
    const toV = (R) => { const a = []; for (let q = 0; q < R.length; q += 2) a.push(new THREE.Vector2(R[q], R[q + 1])); return a; };
    const contour = toV(rings[0]), holes = rings.slice(1).map(toV).filter((h) => h.length >= 3);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { return; }
    const all = contour.concat(...holes);
    for (const t of tris) {
      const a = all[t[0]], b = all[t[1]], d = all[t[2]];
      const cr = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
      for (const p of cr < 0 ? [a, b, d] : [a, d, b]) g.v(p.x, y, p.y, 0, 1, 0, c, p.x, p.y, [[p.x, p.y, 99, y], facA]);
    }
  }
  // скатная крыша: кольцо сжимается к центру; у прямоугольных домов — двускатная с фронтонами
  // есть ли у контура входящие углы (заметнее 6 градусов)
  function bent(R) {
    const n = R.length / 2; let a = 0, b = 0;
    for (let q = 0; q < n; q++) { const p = (q + n - 1) % n, d = (q + 1) % n, ax = R[q * 2] - R[p * 2], az = R[q * 2 + 1] - R[p * 2 + 1], bx = R[d * 2] - R[q * 2], bz = R[d * 2 + 1] - R[q * 2 + 1], s = (ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1); if (s > 0.1) a++; else if (s < -0.1) b++; }
    return a > 0 && b > 0;
  }
  // контур, отступивший внутрь на d метров; null, если где-то вывернулся
  function inset(R, d) {
    const n = R.length / 2, sg = ringArea(R) > 0 ? 1 : -1, out = [], N = [];
    for (let q = 0; q < n; q++) { const e = (q + 1) % n, x = R[e * 2] - R[q * 2], z = R[e * 2 + 1] - R[q * 2 + 1], l = Math.hypot(x, z) || 1; N.push([x / l, z / l]); }
    for (const w of [1, -1]) { // какой стороной внутрь, проверяем по площади
      out.length = 0;
      for (let q = 0; q < n; q++) { const a = N[(q + n - 1) % n], b = N[q], mx = -(a[1] + b[1]) * w, mz = (a[0] + b[0]) * w, l = Math.hypot(mx, mz); if (l < 0.2) return null; const ux = mx / l, uz = mz / l, c = Math.max(0.4, ux * -a[1] * w + uz * a[0] * w); out.push([R[q * 2] + (ux * d) / c, R[q * 2 + 1] + (uz * d) / c]); }
      const F = new Float32Array(n * 2); out.forEach((p, q) => { F[q * 2] = p[0]; F[q * 2 + 1] = p[1]; }); const A = Math.abs(ringArea(R)), B = ringArea(F) * sg; if (B >= A) continue; if (B < A * 0.06) return null;
      for (let q = 0; q < n; q++) { const e = (q + 1) % n, x = out[e][0] - out[q][0], z = out[e][1] - out[q][1]; if (x * N[q][0] + z * N[q][1] < 0) return null; }
      return out.slice();
    }
    return null;
  }
  function hipRoof(g, fac, b, R, y, c, wallC, facA) {
    const n = R.length / 2;
    let cx = 0, cz = 0;
    for (let q = 0; q < n; q++) { cx += R[q * 2]; cz += R[q * 2 + 1]; }
    cx /= n; cz /= n;
    const rh = Math.max(0.6, b.rh);
    // двускатная: прямоугольник 4 вершины
    if ((b.rs === 1 || b.rs === 6) && n === 4) {
      const e = (q) => Math.hypot(R[((q + 1) % 4) * 2] - R[q * 2], R[((q + 1) % 4) * 2 + 1] - R[q * 2 + 1]);
      const longA = e(0) + e(2) >= e(1) + e(3) ? 0 : 1; // рёбра longA и longA+2 — длинные, конёк вдоль них
      const P = (q) => [R[(q % 4) * 2], R[(q % 4) * 2 + 1]];
      const p0 = P(longA), p1 = P(longA + 1), p2 = P(longA + 2), p3 = P(longA + 3);
      const m03 = [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2], m12 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      const skill = b.rs === 6;
      const r0 = skill ? p3 : m03, r1 = skill ? p2 : m12;
      const yt = y + rh;
      const tri = (A, B, Cc, tgt = g, ex = null) => {
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = Cc[0] - A[0], vy = Cc[1] - A[1], vz = Cc[2] - A[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        let pts = [A, B, Cc];
        // смотреть наружу от центра
        const mx = (A[0] + B[0] + Cc[0]) / 3 - cx, mz = (A[2] + B[2] + Cc[2]) / 3 - cz;
        if (nx * mx + nz * mz + ny * 0.3 < 0) { nx = -nx; ny = -ny; nz = -nz; pts = [A, Cc, B]; }
        for (const p of pts) tgt.v(p[0], p[1], p[2], nx, ny, nz, tgt === g ? c : wallC, p[0], p[2], ex ? ex(p) : null);
      };
      // скаты
      tri([p0[0], y, p0[1]], [p1[0], y, p1[1]], [r1[0], yt, r1[1]]); tri([p0[0], y, p0[1]], [r1[0], yt, r1[1]], [r0[0], yt, r0[1]]);
      if (!skill) { tri([p2[0], y, p2[1]], [p3[0], y, p3[1]], [r0[0], yt, r0[1]]); tri([p2[0], y, p2[1]], [r0[0], yt, r0[1]], [r1[0], yt, r1[1]]); }
      // фронтоны — стена с окнами
      const gab = (a, m, d) => {
        const L = Math.hypot(d[0] - a[0], d[1] - a[1]);
        const ex = (p) => [[Math.hypot(p[0] - a[0], p[2] - a[1]), p[1], L, yt], facA];
        tri([a[0], y, a[1]], [d[0], y, d[1]], [m[0], yt, m[1]], fac, ex);
      };
      if (skill) { gab(p1, p2, p2); gab(p3, p3, p0); const L = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]); tri([p2[0], y, p2[1]], [p3[0], y, p3[1]], [p3[0], yt, p3[1]], fac, (p) => [[0, p[1], L, yt], facA]); tri([p2[0], y, p2[1]], [p3[0], yt, p3[1]], [p2[0], yt, p2[1]], fac, (p) => [[0, p[1], L, yt], facA]); }
      else { gab(p1, m12, p2); gab(p3, m03, p0); }
      return;
    }
    // вальмовая/шатровая: внутреннее кольцо
    let rin = 1e9;
    for (let q = 0; q < n; q++) {
      const a = q, d = (q + 1) % n, ax = R[a * 2], az = R[a * 2 + 1], dx = R[d * 2] - ax, dz = R[d * 2 + 1] - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / l2));
      rin = Math.min(rin, Math.hypot(ax + dx * t - cx, az + dz * t - cz));
    }
    const k0 = b.rs === 3 ? 0 : Math.max(0, 1 - (rh * 1.3) / Math.max(0.5, rin));
    let yt = y + rh, k = k0;
    const inner = [];
    if (bent(R)) { // дом буквой Г или П: скаты отступают от каждой стены, к общему центру тянуть нельзя, крыша повиснет над двором
      let ins = null, d = Math.min(4.5, rh * 1.5); while (!ins && d > 0.7) { ins = inset(R, d); if (!ins) d *= 0.6; }
      if (!ins) { flatRoof(fac, b.rings, y, c, facA); return; }
      k = 1; yt = y + Math.min(rh, d * 0.62); inner.push(...ins);
    } else for (let q = 0; q < n; q++) inner.push([cx + (R[q * 2] - cx) * k, cz + (R[q * 2 + 1] - cz) * k]);
    for (let q = 0; q < n; q++) {
      const d = (q + 1) % n;
      const A = [R[q * 2], y, R[q * 2 + 1]], B = [R[d * 2], y, R[d * 2 + 1]], Cc = [inner[d][0], yt, inner[d][1]], D = [inner[q][0], yt, inner[q][1]];
      const face = (P1, P2, P3) => {
        const ux = P2[0] - P1[0], uy = P2[1] - P1[1], uz = P2[2] - P1[2], vx = P3[0] - P1[0], vy = P3[1] - P1[1], vz = P3[2] - P1[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-6) return;
        nx /= l; ny /= l; nz /= l;
        let pts = [P1, P2, P3];
        if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; pts = [P1, P3, P2]; }
        for (const p of pts) g.v(p[0], p[1], p[2], nx, ny, nz, c, p[0], p[2]);
      };
      face(A, B, Cc);
      if (k > 0.01) face(A, Cc, D);
    }
    if (k > 0.05) {
      const ring = new Float32Array(n * 2);
      inner.forEach((p, q) => { ring[q * 2] = p[0]; ring[q * 2 + 1] = p[1]; });
      flat(g, [ring], yt, c);
    }
  }
  // купол или луковка над барабаном
  function domeRoof(b, y, c, g) {
    const R = b.rings[0];
    const area = Math.abs(ringArea(R));
    const r = Math.sqrt(area / Math.PI) * 0.98;
    const h = Math.max(r * 0.8, b.rh);
    const onion = b.rs === 5;
    const prof = onion
      ? [[1, 0], [1.08, 0.1], [1.18, 0.25], [1.15, 0.4], [0.95, 0.55], [0.6, 0.72], [0.28, 0.86], [0.1, 0.95], [0, 1]]
      : [[1, 0], [0.98, 0.18], [0.92, 0.36], [0.81, 0.54], [0.64, 0.71], [0.43, 0.85], [0.2, 0.96], [0, 1]];
    const seg = 16;
    for (let s = 0; s < prof.length - 1; s++) {
      const [r0, h0] = prof[s], [r1, h1] = prof[s + 1];
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
        const P = (rr, hh, a) => [b.cx + Math.cos(a) * rr * r, y + hh * h, b.cz + Math.sin(a) * rr * r];
        const p00 = P(r0, h0, a0), p01 = P(r0, h0, a1), p10 = P(r1, h1, a0), p11 = P(r1, h1, a1);
        const dn = (a, rr, hh, rr2, hh2) => { const dr = rr2 - rr, dh = (hh2 - hh) * h / r; const nx = Math.cos(a) * dh, ny = -dr, nz = Math.sin(a) * dh; const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
        const n0 = dn(a0, r0, h0, r1, h1), n1 = dn(a1, r0, h0, r1, h1);
        for (const [p, nn] of [[p00, n0], [p10, n0], [p11, n1], [p00, n0], [p11, n1], [p01, n1]]) g.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], c, p[0], p[2]);
      }
    }
    // крест или шпиль
    if (b.flags & 4) {
      const gold = lin([217, 176, 72]);
      const yt = y + h;
      const bar = (x0, y0, z0, x1, y1, z1) => {
        const pts = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
        const F = [[0, 1, 2, 3, 0, 0, -1], [5, 4, 7, 6, 0, 0, 1], [4, 0, 3, 7, -1, 0, 0], [1, 5, 6, 2, 1, 0, 0], [3, 2, 6, 7, 0, 1, 0]];
        for (const f of F) for (const i of [f[0], f[1], f[2], f[0], f[2], f[3]]) g.v(pts[i][0], pts[i][1], pts[i][2], f[4], f[5], f[6], gold, 0, 0);
      };
      const s = Math.max(0.06, r * 0.05);
      bar(b.cx - s, yt, b.cz - s, b.cx + s, yt + r * 0.9 + 1, b.cz + s);
      bar(b.cx - r * 0.3, yt + r * 0.55, b.cz - s, b.cx + r * 0.3, yt + r * 0.55 + s * 2, b.cz + s);
    }
  }

  // ───────── дороги ─────────
  const ROADY = (cl) => (cl <= 2 ? 0.07 : cl <= 4 ? 0.066 : cl <= 7 ? 0.062 : cl <= 9 ? 0.058 : cl === 10 ? 0.052 : 0.048);
  // покрытие по карте: 1 брусчатка, 2 плитка, 3 гравий и грунт, 4 асфальт на дорожке, 5 доски
  let surf = null; fetch("/assets/surf.bin").then((r) => r.arrayBuffer()).then((b) => { const v = new DataView(b), n = v.getUint32(0, true), at = new Map(); for (let q = 0, o = 4; q < n; q++, o += 12) at.set(v.getInt16(o, true) + "," + v.getInt16(o + 2, true), [v.getUint32(o + 4, true), v.getUint32(o + 8, true)]); surf = { at, S: new Int16Array(b.slice(4 + n * 12)) }; }).catch(() => {});
  function surfOf(t, P) {
    const e = surf?.at.get(t.i + "," + t.j); if (!e) return 0; let L = 0, mx = 0, mz = 0; for (let q = 2; q < P.length; q += 2) { const l = Math.hypot(P[q] - P[q - 2], P[q + 1] - P[q - 1]); if (l > L) { L = l; mx = (P[q] + P[q - 2]) / 2; mz = (P[q + 1] + P[q - 1]) / 2; } }
    mx = (mx - t.i * 200) * 10; mz = (mz - t.j * 200) * 10; const S = surf.S; let best = 81, k = 0; for (let q = e[0] * 5, z = q + e[1] * 5; q < z; q += 5) { const ax = S[q], az = S[q + 1], dx = S[q + 2] - ax, dz = S[q + 3] - az, l = dx * dx + dz * dz, u = l ? Math.max(0, Math.min(1, ((mx - ax) * dx + (mz - az) * dz) / l)) : 0, ex = ax + dx * u - mx, ez = az + dz * u - mz, d = ex * ex + ez * ez; if (d < best) { best = d; k = S[q + 4]; } }
    return k;
  }
  function roadsGeo(t, out) {
    for (const r of t.r) {
      const P = r.pts, hw = r.w / 2, sf = r.flags & 4 || r.cl === 14 ? 0 : surfOf(t, P);
      if (r.flags & 4) { zebra(out.mark, P, Math.max(2.5, r.w)); continue; }
      let g, y = ROADY(r.cl);
      // бортовой камень: полоса гранита чуть шире дороги, лежит под всеми дорогами, поэтому на перекрёстках её нет
      if (r.cl <= 8 && !(r.flags & 2)) { ribbon(out.curb, P, hw + 0.17, 0.044); const n = P.length; disc(out.curb, P[0], P[1], hw + 0.17, 0.044, 12); disc(out.curb, P[n - 2], P[n - 1], hw + 0.17, 0.044, 12); }
      if (r.cl <= 9) g = r.cl <= 7 ? out.road : out.road2;
      else if (r.cl === 10) g = out.ped;
      else if (r.cl === 12 || r.cl === 15) g = out.path;
      else if (r.cl === 14) g = out.steps;
      else g = out.foot;
      if (sf === 1 && r.cl <= 13) g = out.square; else if (sf === 2 && r.cl >= 6 && r.cl <= 10) g = out.ped; else if (sf === 3 && r.cl >= 8) g = out.path; else if (sf === 4 && r.cl > 9) g = out.road2; else if (sf === 5) g = out.deck;
      ribbon(g, P, hw, y);
      // круглые концы закрывают углы на перекрёстках
      if (r.cl <= 10) { const n = P.length; disc(g, P[0], P[1], hw, y, 10); disc(g, P[n - 2], P[n - 1], hw, y, 10); }
      if (r.flags & 2) bridgeSides(out, P, hw, y);
      if (r.cl <= 7 && r.w >= 5.5 && sf !== 1 && sf !== 2) markings(out, r);
    }
    for (const r of t.rail) {
      const P = r.pts;
      if (r.k === 1) ribbon(out.ballast, P, 1.6, 0.05);
      ribbon(out.rail, P, 0.05, 0.085, 0, Infinity, -0.76);
      ribbon(out.rail, P, 0.05, 0.085, 0, Infinity, 0.76);
    }
  }
  // пунктир или сплошная вдоль ломаной со сдвигом
  function line(g, P, off, dash, gap, hw = 0.08, skip = 4) {
    const n = P.length / 2;
    let total = 0;
    const L = [0];
    for (let q = 1; q < n; q++) { total += Math.hypot(P[q * 2] - P[q * 2 - 2], P[q * 2 + 1] - P[q * 2 - 1]); L.push(total); }
    if (total < skip * 2 + 1) return;
    const at = (s) => {
      let q = 1; while (q < n - 1 && L[q] < s) q++;
      const seg = L[q] - L[q - 1] || 1, t = (s - L[q - 1]) / seg;
      const ax = P[q * 2 - 2], az = P[q * 2 - 1], bx = P[q * 2], bz = P[q * 2 + 1];
      const dx = (bx - ax) / seg, dz = (bz - az) / seg;
      return [ax + (bx - ax) * t - dz * off, az + (bz - az) * t + dx * off, dx, dz];
    };
    const step = dash ? dash + gap : 4;
    for (let s = skip; s < total - skip; s += step) {
      const e = Math.min(total - skip, s + (dash || step));
      const a = at(s), b = at(e);
      const nx = -a[3], nz = a[2], mx = -b[3], mz = b[2];
      quadUp(g, [a[0] - nx * hw, a[1] - nz * hw], [a[0] + nx * hw, a[1] + nz * hw], [b[0] + mx * hw, b[1] + mz * hw], [b[0] - mx * hw, b[1] - mz * hw], 0.075);
    }
  }
  function markings(out, r) {
    const P = r.pts, hw = r.w / 2, g = out.mark;
    const ow = r.flags & 1;
    const lanes = Math.max(1, r.lanes || (ow ? 1 : 2));
    const lw = r.w / lanes;
    if (!ow) {
      if (lanes >= 4) { line(g, P, -0.12, 0, 0); line(g, P, 0.12, 0, 0); }
      else line(g, P, 0, lanes >= 3 ? 0 : 3, lanes >= 3 ? 0 : 6);
      const per = Math.floor(lanes / 2);
      for (let k = 1; k < per; k++) { line(g, P, k * lw, 3, 6); line(g, P, -k * lw, 3, 6); }
    } else for (let k = 1; k < lanes; k++) line(g, P, -hw + k * lw, 3, 6);
    if (r.cl <= 4) { line(g, P, hw - 0.35, 0, 0, 0.07); line(g, P, -hw + 0.35, 0, 0, 0.07); }
  }
  function zebra(g, P, wid) {
    const n = P.length / 2;
    for (let q = 1; q < n; q++) {
      const ax = P[q * 2 - 2], az = P[q * 2 - 1], bx = P[q * 2], bz = P[q * 2 + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, px = -dz, pz = dx, hw = Math.min(2.2, wid / 2 + 0.5);
      for (let s = 0.3; s < L - 0.2; s += 1.0) {
        const cx = ax + dx * s, cz = az + dz * s, e = Math.min(L, s + 0.5);
        const ex = ax + dx * e, ez = az + dz * e;
        quadUp(g, [cx - px * hw, cz - pz * hw], [cx + px * hw, cz + pz * hw], [ex + px * hw, ez + pz * hw], [ex - px * hw, ez - pz * hw], 0.076);
      }
    }
  }
  function bridgeSides(out, P, hw, y) {
    const n = P.length / 2;
    for (let q = 1; q < n; q++) {
      const ax = P[q * 2 - 2], az = P[q * 2 - 1], bx = P[q * 2], bz = P[q * 2 + 1];
      const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (const s of [-1, 1]) {
        const ox = nx * s * (hw + 0.25), oz = nz * s * (hw + 0.25);
        wallQuad(out.gran, ax + ox, az + oz, bx + ox, bz + oz, -1.6, y + 0.25, nx * s, nz * s, null);
        const o2x = nx * s * (hw + 0.12), o2z = nz * s * (hw + 0.12);
        wallQuad(out.rails, ax + o2x, az + o2z, bx + o2x, bz + o2z, y + 0.25, y + 1.1, nx * s, nz * s, null);
        wallQuad(out.rails, ax + o2x, az + o2z, bx + o2x, bz + o2z, y + 0.25, y + 1.1, -nx * s, -nz * s, null);
      }
    }
  }

  // ───────── области ─────────
  function areasGeo(t, out) {
    const T = 200, x0 = t.i * T, z0 = t.j * T, x1 = x0 + T, z1 = z0 + T;
    const onBorder = (ax, az, bx, bz) => (Math.abs(ax - x0) < 0.2 && Math.abs(bx - x0) < 0.2) || (Math.abs(ax - x1) < 0.2 && Math.abs(bx - x1) < 0.2) || (Math.abs(az - z0) < 0.2 && Math.abs(bz - z0) < 0.2) || (Math.abs(az - z1) < 0.2 && Math.abs(bz - z1) < 0.2);
    // Пруд внутри парка: на карте парк нарисован целиком, вместе с прудом. Вырезаем воду, иначе она под травой
    const ponds = t.a.filter((a) => AREA[a.k] === "water").map((a) => a.rings), rim = (v, a, b) => (Math.abs(v - a) < 0.02 ? a + 0.0006 : Math.abs(v - b) < 0.02 ? b - 0.0006 : v);
    const holed = (rings) => {
      const holes = [], isles = []; for (const w of ponds) { const R = w[0]; let n = 0, k = 0; for (let q = 0; q < R.length; q += 2) { const edge = Math.abs(R[q] - x0) < 0.2 || Math.abs(R[q] - x1) < 0.2 || Math.abs(R[q + 1] - z0) < 0.2 || Math.abs(R[q + 1] - z1) < 0.2; if (edge) continue; k++; if (inRing(rings[0], R[q], R[q + 1])) n++; } if (!k || n < k * 0.98) continue; holes.push(R.map((v, i) => (i % 2 ? rim(v, z0, z1) : rim(v, x0, x1)))); isles.push(...w.slice(1)); }
      return [holes, isles];
    };
    for (const a of t.a) {
      const kind = AREA[a.k];
      if (!kind) continue;
      const [holes, isles] = kind !== "water" && ponds.length ? holed(a.rings) : [[], []];
      flat(out[kind], holes.length ? [...a.rings, ...holes] : a.rings, AY[kind]); for (const R of isles) flat(out[kind], [R], AY[kind]);
      if (kind === "water") {
        // набережные: гранит от воды до тротуара
        for (const R of a.rings) {
          const ccw = ringArea(R) > 0;
          for (let q = 0, p = R.length - 2; q < R.length; p = q, q += 2) {
            const ax = R[p], az = R[p + 1], bx = R[q], bz = R[q + 1];
            if (onBorder(ax, az, bx, bz)) continue;
            const L = Math.hypot(bx - ax, bz - az) || 1;
            // нормаль внутрь воды (стенку видно с воды и сверху)
            let nx = -(bz - az) / L, nz = (bx - ax) / L;
            const mx = (ax + bx) / 2 + nx * 0.3, mz = (az + bz) / 2 + nz * 0.3;
            if (!inRing(R, mx, mz)) { nx = -nx; nz = -nz; }
            wallQuad(out.gran, ax, az, bx, bz, -1.6, 0.35, nx, nz, null);
            // парапет
            wallQuad(out.gran, ax - nx * 0.4, az - nz * 0.4, bx - nx * 0.4, bz - nz * 0.4, 0, 0.95, -nx, -nz, null);
          }
        }
      }
    }
  }

  // земля тайла: тротуарная плитка и асфальт дворов, без воды (вода ниже, у набережных)
  function groundGeo(t, g) {
    const T = 200, x0 = t.i * T, z0 = t.j * T;
    if (!t.wvis) { quadUp(g, [x0, z0], [x0 + T, z0], [x0 + T, z0 + T], [x0, z0 + T], 0); return; }
    const WM = 2, WN = 100, m = t.wvis;
    // сухие клетки строками, соседние одинаковые строки склеиваем
    let prev = null, y0 = 0;
    const flush = (runs, ya, yb) => { if (runs) for (const [a, b] of runs) quadUp(g, [x0 + a * WM, z0 + ya * WM], [x0 + b * WM, z0 + ya * WM], [x0 + b * WM, z0 + yb * WM], [x0 + a * WM, z0 + yb * WM], 0); };
    for (let j = 0; j <= WN; j++) {
      let runs = null;
      if (j < WN) {
        runs = [];
        let st = -1;
        for (let i = 0; i <= WN; i++) {
          const dry = i < WN && !m[i + j * WN];
          if (dry && st < 0) st = i;
          if (!dry && st >= 0) { runs.push([st, i]); st = -1; }
        }
      }
      const key = runs ? runs.join(";") : "";
      if (prev === null) { prev = key; y0 = j; continue; }
      if (key !== prev || j === WN) {
        flush(prev ? prev.split(";").map((r) => r.split(",").map(Number)) : null, y0, j);
        prev = key; y0 = j;
      }
    }
  }

  // ───────── сборка тайла ─────────
  const G1 = new THREE.BoxGeometry(1, 1, 1);
  const discGeo = new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
  // столб фонаря: чугунное основание, сужается кверху; плафон снизу шире
  const poleGeo = new THREE.LatheGeometry([[0.95, -0.5], [0.95, -0.44], [0.62, -0.42], [0.6, -0.34], [0.5, -0.33], [0.28, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 8);
  const headGeo = new THREE.CylinderGeometry(0.36, 0.5, 1, 4, 1).rotateY(Math.PI / 4);
  const o3 = new THREE.Object3D();
  function build(t, lampsOn = true) {
    const grp = new THREE.Group();
    const own = [];
    const fac = Geo([["aW", 4], ["aFac", 4]]);
    const out = {
      fac, ground: Geo(), curb: Geo(), roof: Geo(), dome: Geo(), road: Geo(), road2: Geo(), ped: Geo(), foot: Geo(), path: Geo(), steps: Geo(), mark: Geo(), rail: Geo(), ballast: Geo(),
      gran: Geo(), rails: Geo(), water: Geo(), park: Geo(), grass: Geo(), wood: Geo(), play: Geo(), pitch: Geo(), parking: Geo(), flower: Geo(), dirt: Geo(), square: Geo(), shrub: Geo(), deck: Geo(),
    };
    groundGeo(t, out.ground);
    buildingGeo(t, out);
    roadsGeo(t, out);
    areasGeo(t, out);
    const add = (geo, mat, shadow = false, recv = true) => {
      if (!geo) return;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow; m.receiveShadow = recv;
      grp.add(m); own.push(geo);
      return m;
    };
    // стены и крыши идут и в первый проход, где рисуется только глубина (post.js)
    for (const m of [add(fac.build(), facadeM, true), add(out.roof.build(), roofM, true)]) m?.layers.enable(2);
    add(out.dome.build(), domeM, true);
    for (const k of ["ground", "curb", "road", "road2", "ped", "foot", "path", "steps", "park", "grass", "wood", "play", "pitch", "parking", "flower", "dirt", "square", "shrub", "deck", "water", "ballast"]) add(out[k].build(), GM[k]);
    add(out.mark.build(), GM.mark);
    add(out.rail.build(), GM.rail);
    add(out.gran.build(), GM.granite, false);
    add(out.rails.build(), GM.railing, false);
    // заборы и стены
    const bars = { 1: [], 2: [], 3: [] };
    for (const r of t.bar) {
      const P = r.pts;
      for (let q = 2; q < P.length; q += 2) bars[r.k]?.push([P[q - 2], P[q - 1], P[q], P[q + 1], r.h]);
    }
    for (const k of [1, 2, 3]) {
      const list = bars[k];
      if (!list.length) continue;
      const m = new THREE.InstancedMesh(G1, k === 1 ? GM.wall : k === 2 ? GM.fence : GM.retain, list.length);
      list.forEach(([ax, az, bx, bz, h], i) => {
        const L = Math.hypot(bx - ax, bz - az);
        o3.position.set((ax + bx) / 2, h / 2, (az + bz) / 2); o3.rotation.set(0, -Math.atan2(bz - az, bx - ax), 0);
        o3.scale.set(L + 0.05, h, k === 1 ? 0.45 : k === 2 ? 0.06 : 0.35); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix);
      });
      m.castShadow = k !== 2; m.receiveShadow = true; m.computeBoundingSphere(); // у решётки тень была бы сплошной
      grp.add(m);
    }
    // деревья: здесь дальние, ближние подробные рисует forest.js
    const bySp = [[], [], [], []], woods = [], twin = (t.i + t.j) & 1;
    for (const tr of t.tree) bySp[tr[2] & 3].push(tr);
    bySp.forEach((list, sp) => {
      if (!list.length) return;
      const T = art.TREES[sp], K = T.kinds[twin], out = [], box = [1e9, 1e9, -1e9, -1e9];
      const tr = new THREE.InstancedMesh(K.trunk[2], T.tm, list.length), cr = new THREE.InstancedMesh(K.crown[2], T.cm, list.length);
      list.forEach((p, k) => {
        const h = Math.abs(Math.sin(p[0] * 12.9898 + p[1] * 78.233) * 43758.5453) % 1, h2 = (h * 137.31) % 1;
        const s = 0.82 + h * 0.5;
        o3.position.set(p[0], 0, p[1]); o3.rotation.set((h2 - 0.5) * 0.05, h * 40, (h - 0.5) * 0.05); o3.scale.set(s * (0.92 + h2 * 0.18), s * (0.92 + h * 0.26), s * (1.1 - h2 * 0.18)); o3.updateMatrix();
        const col = new THREE.Color(T.greens[Math.floor(h * 97) % T.greens.length]); out.push({ x: p[0], z: p[1], m: o3.matrix.clone(), c: col });
        box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]);
        tr.setMatrixAt(k, o3.matrix); cr.setMatrixAt(k, o3.matrix); cr.setColorAt(k, col);
      });
      for (const m of [tr, cr]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); grp.add(m); }
      woods.push({ sp, v: twin, list: out, crown: cr, trunk: tr, box });
    });
    grp.userData.trees = woods;
    // фонари: из OSM и вдоль улиц через 30 м
    const lamps = t.lamp.map(([x, z]) => [x, z, 0]);
    for (const r of t.r) {
      if (r.cl > 8 || r.flags & 4) continue;
      const P = r.pts, hw = r.w / 2 + 0.9;
      let acc = 12, side = 1;
      for (let q = 2; q < P.length; q += 2) {
        const ax = P[q - 2], az = P[q - 1], bx = P[q], bz = P[q + 1], L = Math.hypot(bx - ax, bz - az);
        if (L < 0.1) continue;
        const dx = (bx - ax) / L, dz = (bz - az) / L;
        while (acc < L) {
          const x = ax + dx * acc, z = az + dz * acc;
          lamps.push([x - dz * hw * side, z + dx * hw * side, Math.atan2(-dz * side, dx * side)]);
          if (r.cl <= 4) lamps.push([x + dz * hw * side, z - dx * hw * side, Math.atan2(dz * side, -dx * side)]);
          acc += 30; side = -side;
        }
        acc -= L;
      }
    }
    if (lamps.length && lampsOn) {
      const n = lamps.length;
      const pole = new THREE.InstancedMesh(poleGeo, MAT.pole, n), arm = new THREE.InstancedMesh(G1, MAT.pole, n), head = new THREE.InstancedMesh(headGeo, MAT.lamp, n), pool = new THREE.InstancedMesh(discGeo, MAT.pool2, n);
      lamps.forEach(([x, z, ry], k) => {
        const dx = -Math.sin(ry), dz = -Math.cos(ry);
        o3.rotation.set(0, ry, 0);
        o3.position.set(x, 3.6, z); o3.scale.set(0.2, 7.2, 0.2); o3.updateMatrix(); pole.setMatrixAt(k, o3.matrix);
        o3.position.set(x + dx * 0.8, 7.15, z + dz * 0.8); o3.scale.set(0.1, 0.1, 1.6); o3.updateMatrix(); arm.setMatrixAt(k, o3.matrix);
        o3.position.set(x + dx * 1.5, 7.0, z + dz * 1.5); o3.scale.set(0.42, 0.16, 0.75); o3.updateMatrix(); head.setMatrixAt(k, o3.matrix);
        o3.position.set(x + dx * 1.5, 0.09, z + dz * 1.5); o3.scale.set(9, 1, 9); o3.updateMatrix(); pool.setMatrixAt(k, o3.matrix);
      });
      // где висят плафоны: city.js ставит у ближних настоящий свет
      grp.userData.lamps = lamps.map(([x, z, ry]) => [x - Math.sin(ry) * 1.5, z - Math.cos(ry) * 1.5]);
      pole.castShadow = true;
      for (const m of [pole, arm, head, pool]) { m.computeBoundingSphere(); grp.add(m); }
    }
    // светофоры
    if (t.sig.length && opt.signals) for (const m of opt.signals.tile(t)) { grp.add(m); own.push(m.geometry); }
    return { grp, own };
  }

  // дальние высотки (Сити видно с любой точки)
  function skyline(list) {
    const fac = Geo([["aW", 4], ["aFac", 4]]);
    const items = [];
    for (let [cx, cz, h, ring, wall] of list) {
      // чуть меньше настоящего здания: когда его кусок загружен, дальняя копия прячется внутри
      const R = new Float32Array(ring.flat());
      for (let q = 0; q < R.length; q += 2) { const dx = R[q] - cx, dz = R[q + 1] - cz, l = Math.hypot(dx, dz) || 1, k = Math.max(0, l - 0.6) / l; R[q] = cx + dx * k; R[q + 1] = cz + dz * k; }
      h -= 0.4;
      const n = R.length / 2, ccw = ringArea(R) > 0, c = lin([parseInt(wall.slice(1, 3), 16), parseInt(wall.slice(3, 5), 16), parseInt(wall.slice(5, 7), 16)]);
      const facA = [h > 70 ? 4 : 7, 0, (cx * 3) % 97, 3.6];
      let u = 0, per = 0;
      for (let q = 0; q < n; q++) { const f = (q + 1) % n; per += Math.hypot(R[f * 2] - R[q * 2], R[f * 2 + 1] - R[q * 2 + 1]); }
      for (let q = 0; q < n; q++) {
        const f = (q + 1) % n, ax = R[q * 2], az = R[q * 2 + 1], bx = R[f * 2], bz = R[f * 2 + 1];
        const l = Math.hypot(bx - ax, bz - az) || 1, s = ccw ? 1 : -1;
        wallQuad(fac, ax, az, bx, bz, 0, h, ((bz - az) / l) * s, (-(bx - ax) / l) * s, c, u, (p) => [[p[3], p[4], per, h], facA]);
        u += l;
      }
      flatRoof(fac, [R], h, lin([85, 87, 92]), facA);
      items.push({ cx, cz });
    }
    const geo = fac.build();
    const m = new THREE.ShaderMaterial({
      uniforms: { uHor: TX.U.uHor, uZen: TX.U.uZen, uNight: TX.U.uNight, uSun: TX.U.uSun }, fog: false, vertexColors: true,
      vertexShader: "attribute vec4 aW; varying vec3 vC; varying vec3 vN; varying vec4 vW; varying float vD; void main() { vC = color; vN = normal; vW = aW; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }",
      fragmentShader: `varying vec3 vC; varying vec3 vN; varying vec4 vW; varying float vD; uniform vec3 uHor; uniform vec3 uZen; uniform vec3 uSun; uniform float uNight;
void main() {
  // башня в дымке: чем дальше, тем ближе к небу у горизонта, но всегда чуть темнее его
  vec3 n = (vN / max(length(vN), 1e-4));
  float l = 0.35 + 0.65 * max(0.0, dot(n, uSun));
  float fl = step(0.3, fract(vW.y / 3.8)), h = fract(sin(dot(floor(vec2(vW.x / 3.0, vW.y / 3.8)), vec2(12.98, 78.23))) * 43758.5);
  vec3 c = mix(vC, uZen, 0.35) * l * (0.75 + 0.25 * fl) * mix(1.0, 0.12, uNight);
  c += vec3(1.0, 0.75, 0.45) * fl * step(0.72, h) * uNight * 0.6;
  float hz = 1.0 - exp(-vD * 0.00055);
  gl_FragColor = vec4(mix(c, mix(uHor, uZen, 0.3) * 0.96, hz * 0.8), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    return { mesh: geo ? new THREE.Mesh(geo, m) : null, items };
  }

  return { build, skyline, facadeM };
}
