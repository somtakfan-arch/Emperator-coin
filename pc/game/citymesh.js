// 3D настоящей Москвы: из тайла карты (geo.js) собираются меши зданий, крыш, куполов, дорог с разметкой,
// зебр, трамвайных путей, парков, воды с набережными, мостов, заборов, деревьев, фонарей и светофоров.
// Всё одного вида в тайле склеивается в один меш, чтобы телефон тянул.
import { ringArea, inRing, inPoly, KIND, postsOf } from "./geo.js";
import { iconBuild } from "./iconic.js";
import { Buf } from "./buf.js";
import { cutPits } from "./under.js";
import { finish } from "./chores.js";

export function createMesher(THREE, art, cutAt, opt = {}) {
  const MAT = art.MAT;
  const SRGB = THREE.SRGBColorSpace;
  const tmpC = new THREE.Color();
  // цвет из карты бывает просто словом: «blue», «gray». Настоящая фасадная краска бледнее, а бетон теплее и светлее
  const paintOf = (rgb) => {
    const mx = Math.max(...rgb), mn = Math.min(...rgb), s = mx ? (mx - mn) / mx : 0;
    if (s < 0.08) { const v = mx / 255; if (v > 0.3 && v < 0.76) { const k = 255 * (v + (0.76 - v) * 0.6) / mx; return [rgb[0] * k, rgb[1] * k * 0.985, rgb[2] * k * 0.95]; } return rgb; }
    const warm = rgb[0] === mx && rgb[2] <= rgb[1] * 1.1, lilac = rgb[1] === mn && rgb[2] > rgb[1] * 1.12, green = !warm && !lilac && rgb[1] === mx && rgb[2] < mx * 0.92, lim = warm ? 0.62 : lilac ? 0.13 : green ? 0.115 : 0.21; // сиреневых и ярко-синих домов в центре нет, есть пастельные
    if ((warm || green) && s > 0.4 && mx > 150 && rgb[1] > mx * 0.88 && rgb[2] < mx * 0.75) { const v = Math.min(mx, 226), q = 1 - Math.min(s, 0.42); return [v, v * (1 - (1 - q) * 0.38), v * q]; } // «yellow» и «lime» из карты это московская охра
    if (warm && s > 0.45 && mx > 226) { const k = 226 / mx, m = 1 - 0.52 / s; return rgb.map((c) => (c + (mx - c) * Math.max(0, m)) * k); }
    if (s <= lim) return rgb;
    const S = lim + (s - lim) * 0.15, up = warm ? 1 : Math.min(212 / mx, Math.max(1, 186 / mx)), k = S / s, out = rgb.map((c) => (mx - (mx - c) * k) * up);
    if (green) out[0] += (out[1] - out[0]) * 0.3; // зелёная фасадная краска уходит в оливковый
    return out;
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
    dirt: TX.mat("soil", { offset: 1.5, stoch: true, two: "meadow", color: "#afe2ff", gain: 1.5, snow: 0.9, wet: true }),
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
    bort: TX.mat("granite", { color: "#8f8781", snow: 0.8, macro: 0.5 }), plast: TX.mat("plaster", { color: "#ffffff", snow: 0.8, macro: 0.8 }), cope: TX.mat("concrete", { color: "#b3ada3", snow: 1, macro: 0.4 }),
    fence: metal("#2e3136", { bars: true }),
    retain: TX.mat("concrete", { color: "#a39d94", snow: 0.8, macro: 0.8 }),
  };
  const AREA = { 1: "water", 2: "park", 3: "grass", 4: "wood", 5: "play", 6: "pitch", 7: "parking", 8: "flower", 9: "dirt", 10: "park", 11: "square", 12: "shrub" };
  const AY = { water: -1.35, park: 0.01, grass: 0.022, wood: 0.024, play: 0.03, pitch: 0.03, parking: 0.026, flower: 0.034, dirt: 0.018, square: 0.014, shrub: 0.028 };
  // у каждого типа домов своя небольшая программа: 0 обычные и глухие стены, 1 ручные, 2 особые, 3 собранные из деталей
  const facMs = [1, 2, 4, 8].map((k) => art.facadePolyMaterial(cutAt, k)), facKind = (s) => (s > 28.5 ? 3 : s < 9.5 || s === 20 || s === 27 ? 0 : s < 19.5 ? 1 : 2);
  // красные крыши — черепица, остальные — фальцевое железо, как в старой Москве
  const roofM = TX.mat("seam", { two: "claytile", twoBy: "red", roof: true, cut: cutAt, snow: 1, macro: 0.7, rough: 0.9, base: { vertexColors: true, metalness: 0.08 } });
  const domeM = art.cutMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75 }), cutAt);

  // ───────── построитель геометрии ─────────
  // буферы остаются на следующий квартал: обычные массивы давали полтора гигабайта мусора на переезд
  const attr = (b, n) => new THREE.BufferAttribute(b.take(), n);
  // attrs: добавочные атрибуты, у каждого по четыре числа на вершину
  function Geo(attrs) {
    const g = { pos: new Buf(), nor: new Buf(), col: new Buf(), uv: new Buf(), extra: attrs ? attrs.map(() => new Buf()) : [] }, { pos, nor, col, uv, extra } = g, E = extra.length;
    g.v = (x, y, z, nx, ny, nz, c, u, v, ex) => {
      pos.push3(x, y, z); nor.push3(nx, ny, nz);
      if (c) col.push3(c[0], c[1], c[2]);
      if (u !== undefined) uv.push2(u, v);
      if (ex) for (let k = 0; k < E; k++) extra[k].push4(ex[k]);
    };
    g.reset = () => { pos.n = nor.n = col.n = uv.n = 0; for (const e of extra) e.n = 0; };
    g.build = () => {
      if (!pos.n) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", attr(pos, 3)); geo.setAttribute("normal", attr(nor, 3));
      if (col.n) geo.setAttribute("color", attr(col, 3));
      if (uv.n) geo.setAttribute("uv", attr(uv, 2));
      if (attrs) attrs.forEach((a, k) => geo.setAttribute(a[0], attr(extra[k], a[1])));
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
    const at = (p) => g.v(p[0], y, p[1], 0, 1, 0, col, p[0], p[1]);
    if (cr < 0) { at(a); at(b); at(c); at(a); at(c); at(d); } else { at(a); at(c); at(b); at(a); at(d); at(c); }
  }
  function disc(g, x, z, r, y, seg = 12) {
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const x1 = x + Math.cos(a0) * r, z1 = z + Math.sin(a0) * r, x2 = x + Math.cos(a1) * r, z2 = z + Math.sin(a1) * r;
      g.v(x, y, z, 0, 1, 0, null, x, z); g.v(x2, y, z2, 0, 1, 0, null, x2, z2); g.v(x1, y, z1, 0, 1, 0, null, x1, z1);
    }
  }
  // вертикальная стенка от y0 до y1 вдоль отрезка, нормаль (nx, nz)
  function wallQuad(g, ax, az, bx, bz, y0, y1, nx, nz, col, uv0 = 0, ex, y2 = y1) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const A = [ax, y0, az, uv0, y0], B = [bx, y0, bz, uv0 + L, y0], Cc = [bx, y2, bz, uv0 + L, y2], D = [ax, y1, az, uv0, y1];
    const face = -dz * nx + dx * nz > 0; // ABC смотрит в (-dz, dx)
    const order = face ? [A, B, Cc, A, Cc, D] : [A, Cc, B, A, D, Cc];
    for (const p of order) g.v(p[0], p[1], p[2], nx, 0, nz, col, p[3], p[4], ex ? ex(p) : null);
  }

  // этажей на доме должно быть столько, сколько в жизни: под карнизом остаётся место, поэтому этаж чуть ниже, иначе верхний ряд окон пропадал
  const WTOP = { 0: 0.805, 1: 0.825, 2: 0.825, 3: 0.865, 5: 0.865, 6: 0.885, 8: 0.865, 9: 0.785 };
  function fitFloors(b, top) {
    const f = (b.f0 ||= b.fh || 3.2), q = WTOP[b.st]; if (!q) return f;
    const n = Math.max(1, Math.round(top / f)), rich = b.st === 2 || b.st === 5, c = rich ? Math.max(0.6, Math.min(1.2, (top - b.mh) * 0.075)) * 1.5 : 0.85, k = (top - c - 0.03) / (n - 1 + q);
    return k < f && k > 2.4 ? k : f;
  }
  // ───────── здания ─────────
  function* buildingGeo(t, out) {
    const fac = out.fac, roof = out.roof, dome = out.dome, walls = (out.walls = []), cuts = out.cuts, SRC = cuts ? [...facG, roof] : [], at = SRC.map(() => 0);
    let was = null; const cut = () => { if (was) SRC.forEach((g, k) => { const n = g.pos.n / 3; if (n > at[k]) cuts[k].push([at[k], n - at[k], was]); at[k] = n; }); };
    let nb = 0; for (const b of t.b) {
      if (nb++ && !t.far) yield; if (cuts) { cut(); was = b; }
      if (b.flags & 1) continue; // контур, у которого есть части: рисуем части
      const R0 = b.rings[0];
      if (R0.length < 6) continue;
      const wallC = lin(b.st === 4 || (b.st >= 10 && b.st !== 28) ? b.wall : paintOf(b.wall)), roofC = lin(b.st >= 20 && b.st !== 28 ? b.roof : paintOf(b.roof));
      const pitched = b.rs && b.rs !== 4 && b.rs !== 5 && b.rings.length === 1;
      const round = b.rs === 4 || b.rs === 5;
      const top = b.h - (b.rs && b.rh ? b.rh : 0);
      const y0 = b.mh;
      const bare = top - y0 < 0.04; // шатёр или купол без стен под ним
      if (bare && !b.rs) continue;
      const sd = ((b.cx * 13.7 + b.cz * 7.3) % 97 + 97) % 97;
      // у домов, сделанных вручную (стиль 10 и выше), в сиде ещё и число этажей: окна только на них
      const gfl = b.gfl ?? (b.mh > 0.1 ? 0 : (b.flags & 4 ? 0 : (b.st === 0 && sd % 2 ? 2 : (b.st === 2 || b.st === 3 || b.st === 5 || b.st === 7) && sd % 3 === 0 ? 1 : 0)));
      const drum = b.st === 23 && (round || (y0 > 3 && Math.max(b.box[2] - b.box[0], b.box[3] - b.box[1]) < 13)), special = b.st >= 20;
      b.fh = fitFloors(b, top);
      const facA = [b.st, (special ? (drum || b.kind === KIND.wall ? 1 : 0) : gfl) + (b.mat || 0) * 10, special ? Math.floor(sd) : b.st >= 10 ? Math.floor(sd) + (b.lv || 0) * 100 : sd, b.fh || 3.2];
      if (t.far) { facA[2] = Math.floor(b.cx / 200); facA[3] = Math.floor(b.cz / 200); } out.cur = facA;
      if (b.kind === KIND.canopy) { canopyGeo(t, b, out, wallC, roofC); continue; }
      if (b.kind === KIND.stand) { standGeo(b, fac, wallC, facA); continue; }
      const done = b.icon && !t.far ? iconBuild(THREE, b, fac, art.TX.q > 1 ? 2 : art.TX.q > 0 ? 1 : 0) : null; // известный дом: лицевые стены уже собраны
      const sib = []; // все стены одного дома: по ним выбираем, где двор, а где улица
      const slope = b.rs === 6 && b.up != null && b.rh > 0.05 ? slopeOf(b, top) : null;
      // стены: соседние почти прямые рёбра — одна стена, окна по всей её длине
      for (let ri = 0; ri < b.rings.length && !(bare && !slope); ri++) {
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
          // обычный дом: запоминаем стену, на неё stucco.js ставит наличники, карнизы и балконы. На стеклянный — только витрины и входы
          const plain = b.st < 10 && !t.far && !b.kind && !bare && top - y0 > 2.7 && len > 1.6;
          let u = 0;
          for (const ei of wall) {
            const e = ei % n, f = (e + 1) % n;
            const ax = R[e * 2], az = R[e * 2 + 1], bx = R[f * 2], bz = R[f * 2 + 1];
            const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
            const nx = (dz / l) * sgn, nz = (-dx / l) * sgn;
            // стена от самой земли заслоняет всё за собой (sight.js). У известных домов фасад рельефный: берём плоскость на три метра глубже
            if (out.occ && y0 < 0.35 && l > 0.05) {
              const hid = done && outer && done.has(e), k = hid ? 3 : 0, h = slope ? Math.min(slope(ax, az), slope(bx, bz)) : top;
              if (h > 1.5 && l > k * 2 + 0.02) { const sx = (dx / l) * k, sz = (dz / l) * k, x0 = ax + sx - nx * k, z0 = az + sz - nz * k, x1 = bx - sx - nx * k, z1 = bz - sz - nz * k; if (sgn < 0) out.occ.push(x0, z0, x1, z1, h); else out.occ.push(x1, z1, x0, z0, h); }
            }
            if (done && outer && done.has(e)) { u += l; continue; }
            if (plain && l > 0.4) { const k = (q0, q1) => { let d = dir(q1) - dir(q0); while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.max(-1.2, Math.min(1.2, Math.tan((d * sgn) / 2))); }; const w = { sib, ax, az, bx, bz, l, nx, nz, u, len, y0, top, sl: !!slope, st: b.st, gfl, sd: Math.floor(sd + 0.5), fh: b.fh || 3.2, col: wallC, ka: k(e + n - 1, e), kb: k(e, e + 1) }; sib.push(w); walls.push(w); }
            if (slope) wallQuad(fac, ax, az, bx, bz, y0, slope(ax, az), nx, nz, wallC, u, (p) => [[p[3], p[4], len, b.h], facA], slope(bx, bz));
            else wallQuad(fac, ax, az, bx, bz, y0, top, nx, nz, wallC, u, (p) => [[p[3], p[4], len, top], facA]);
            u += l;
          }
        }
      }
      if (y0 > 2 && !bare && !(b.mini && b.box[2] - b.box[0] < 1.5)) flatRoof(fac, b.rings, y0, wallC, facA, 0, true);
      // крыша
      if (slope) { const own = b.kind || b.rh < 1.2; flatRoof(own ? fac : roof, b.rings, slope, roofC, facA, own ? 0 : 1); continue; }
      if (b.kind === KIND.wall) merlonsGeo(b, fac, top, wallC, facA);
      if (b.kind === KIND.domes) { const rh = Math.min(b.rs && b.rh ? Math.max(1.6, b.rh) : 9, 2.6, b.h * 0.22), hip = b.rings.length === 1 && !bent(R0); if (hip) hipRoof(roof, fac, { rs: 2, rh, cx: b.cx, cz: b.cz }, R0, top, roofC, wallC, facA); else flatRoof(fac, b.rings, top, roofC, facA); churchDomes(b, out, wallC, facA, top, hip ? rh * 0.55 : 0); continue; }
      if (!b.rs || (!pitched && !round)) { flatRoof(fac, b.rings, top, roofC, facA); continue; }
      if (round && b.icon && bare) continue; // стеклянный купол собран отдельно
      if (round) { domeRoof(b, top, roofC, (b.flags & 4) || b.roof[0] > 150 ? dome : roof, b.flags & 4 && !t.b.some((o) => o !== b && o.mh >= b.h - 0.6 && Math.abs(o.cx - b.cx) < 0.6 && Math.abs(o.cz - b.cz) < 0.6)); continue; }
      hipRoof(roof, fac, b, R0, top, roofC, wallC, facA);
    }
    if (cuts) cut();
  }
  // уклон односкатной крыши: высота в точке. up — куда поднимается
  function slopeOf(b, top) {
    const ux = Math.cos(b.up), uz = Math.sin(b.up), R = b.rings[0]; let lo = 1e9, hi = -1e9; for (let q = 0; q < R.length; q += 2) { const s = R[q] * ux + R[q + 1] * uz; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    const f = (x, z) => Math.max(b.mh, top + b.rh * Math.max(0, Math.min(1, (x * ux + z * uz - lo) / (hi - lo || 1)))), k = b.rh / (hi - lo || 1), l = Math.hypot(1, k); f.n = [(-ux * k) / l, 1 / l, (-uz * k) / l]; return f;
  }
  const PLAIN = (mat, seed = 0, lit = false) => [lit ? 27 : 20, mat * 10, seed, 3.2], M_PLASTER = 1, M_BRICK = 4, M_CERAMIC = 7, M_LIME = 8, M_GRANITE = 9, M_SHUTTER = 13, M_CONCRETE = 14;
  function boxGeo(g, x0, y0, z0, x1, y1, z1, c, facA, ry = 0, lid = true) { // ящик с поворотом ry вокруг своей середины
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, cs = Math.cos(ry), sn = Math.sin(ry), P = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [mx + a * cs - b * sn, mz + a * sn + b * cs]);
    for (let q = 0; q < 4; q++) { const a = P[q], b = P[(q + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; wallQuad(g, a[0], a[1], b[0], b[1], y0, y1, (b[1] - a[1]) / l, -(b[0] - a[0]) / l, c, 0, (p) => [[p[3], p[4], l, y1], facA]); }
    if (lid) flatRoof(g, [new Float32Array(P.flat())], y1, c, facA);
  }
  // навес: тонкая плита на столбах, под ней можно ходить
  function canopyGeo(t, b, out, wallC, roofC) {
    const rh = b.rs && b.rs !== 4 && b.rs !== 5 ? b.rh : 0, top = b.h - rh, th = Math.min(0.42, top * 0.12), fac = out.fac, A = PLAIN(M_SHUTTER), edge = lin([206, 208, 210]), pole = lin([112, 116, 122]);
    for (const R of b.rings) { const n = R.length / 2, s = (ringArea(R) > 0) === (R === b.rings[0]) ? 1 : -1; for (let q = 0; q < n; q++) { const e = (q + 1) % n, ax = R[q * 2], az = R[q * 2 + 1], bx = R[e * 2], bz = R[e * 2 + 1], l = Math.hypot(bx - ax, bz - az) || 1; wallQuad(fac, ax, az, bx, bz, top - th, top, ((bz - az) / l) * s, (-(bx - ax) / l) * s, edge, 0, (p) => [[p[3], p[4], l, top], A]); } }
    flatRoof(fac, b.rings, top - th, lin([226, 226, 222]), A, 0, true);
    if (rh > 0.3 && b.rings.length === 1) hipRoof(out.roof, fac, b, b.rings[0], top, roofC, wallC, A); else flatRoof(fac, b.rings, top, roofC, A);
    for (const [x, z] of b.posts || (b.posts = postsOf(b.rings, () => true))) boxGeo(fac, x - 0.14, 0, z - 0.14, x + 0.14, top - th, z + 0.14, pole, A, 0, false);
  }
  // часть многоугольника между двумя параллельными линиями
  function strip(R, ux, uz, lo, hi) {
    let P = []; for (let q = 0; q < R.length; q += 2) P.push([R[q], R[q + 1]]);
    for (const [s, k] of [[1, lo], [-1, -hi]]) { const O = []; P.forEach((a, q) => { const b = P[(q + 1) % P.length], da = (a[0] * ux + a[1] * uz) * s - k, db = (b[0] * ux + b[1] * uz) * s - k; if (da >= 0) O.push(a); if (da >= 0 !== db >= 0) { const m = da / (da - db); O.push([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]); } }); P = O; if (P.length < 3) return null; }
    return new Float32Array(P.flat());
  }
  // трибуна: ряды ступенями вверх
  function standGeo(b, g, c, facA) {
    const R = b.rings[0], ux = Math.cos(b.up || 0), uz = Math.sin(b.up || 0); let lo = 1e9, hi = -1e9; for (let q = 0; q < R.length; q += 2) { const s = R[q] * ux + R[q + 1] * uz; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    const n = Math.max(2, Math.min(40, Math.round((hi - lo) / 0.85)));
    for (let k = 0; k < n; k++) {
      const P = strip(R, ux, uz, lo + ((hi - lo) * k) / n, lo + ((hi - lo) * (k + 1)) / n); if (!P) continue; const y0 = b.mh, y1 = b.mh + ((b.h - b.mh) * (k + 1)) / n, m = P.length / 2, s = ringArea(P) > 0 ? 1 : -1;
      for (let q = 0; q < m; q++) { const e = (q + 1) % m, ax = P[q * 2], az = P[q * 2 + 1], bx = P[e * 2], bz = P[e * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; const nx = ((bz - az) / l) * s, nz = (-(bx - ax) / l) * s, in1 = nx * ux + nz * uz > 0.95 && k < n - 1; if (in1) continue; wallQuad(g, ax, az, bx, bz, nx * ux + nz * uz < -0.95 && k ? b.mh + ((b.h - b.mh) * k) / n : y0, y1, nx, nz, c, 0, (p) => [[p[3], p[4], l, y1], facA]); }
      flatRoof(g, [P], y1, c, facA);
    }
  }
  // зубцы кремлёвской стены: «ласточкин хвост», через 2,1 м, с белым камнем в вырезе. Стоят по наружному краю
  function merlonsGeo(b, g, y, c, facA) {
    const R = b.rings[0], n = R.length / 2, s = ringArea(R) > 0 ? 1 : -1, F = PLAIN(M_BRICK, facA[2], true), W = PLAIN(M_LIME, facA[2], true), white = lin([222, 214, 200]), w = 0.72, H = 2.3, notch = 0.62, th = 0.7;
    for (let q = 0; q < n; q++) {
      const e = (q + 1) % n, ax = R[q * 2], az = R[q * 2 + 1], dx = R[e * 2] - ax, dz = R[e * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 2.4) continue; const ux = dx / l, uz = dz / l, nx = uz * s, nz = -ux * s; if (nx * ((ax + dx / 2) + 20) + nz * ((az + dz / 2) - 40) < 0) continue;
      const k = Math.max(1, Math.floor(l / 2.12)), st = l / k;
      for (let i = 0; i < k; i++) {
        const m = (i + 0.5) * st, P = (a, h, o) => [ax + ux * (m + a) - nx * o, y + h, az + uz * (m + a) - nz * o, m + a, y + h];
        const face = (pts, NX, NY, NZ, col, A) => { const [p0, p1, p2] = pts, x = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]), yy = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]), z = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]), Q = x * NX + yy * NY + z * NZ > 0 ? pts : [...pts].reverse(); for (let v = 2; v < Q.length; v++) for (const p of [Q[0], Q[v - 1], Q[v]]) g.v(p[0], p[1], p[2], NX, NY, NZ, col, p[3], p[4], [[p[3], p[4], 99, y + H], A]); };
        for (const [o, sg] of [[0, 1], [th, -1]]) { face([P(0, H - notch, o), P(-w, H, o), P(-w, 0, o), P(0, 0, o)], nx * sg, 0, nz * sg, c, F); face([P(0, H - notch, o), P(w, H, o), P(w, 0, o), P(0, 0, o)], nx * sg, 0, nz * sg, c, F); }
        for (const a of [-w, w]) face([P(a, 0, 0), P(a, 0, th), P(a, H, th), P(a, H, 0)], ux * Math.sign(a), 0, uz * Math.sign(a), c, F);
        const kk = Math.hypot(w, notch); for (const a of [-w, w]) face([P(a, H, 0), P(a, H, th), P(0, H - notch, th), P(0, H - notch, 0)], (-ux * Math.sign(a) * notch) / kk, w / kk, (-uz * Math.sign(a) * notch) / kk, white, W);
      }
    }
  }
  // у церкви в карте нет ни одной главы: ставим одну или пять на барабанах, по размеру храма
  function churchDomes(b, out, wallC, facA, top, lift) { // барабаны стоят на кровле: начинаются чуть ниже неё
    const R = b.rings[0], area = Math.abs(ringArea(R)); let x = b.cx, z = b.cz; if (!inRing(R, x, z)) return; const sd = facA[2], five = area > 260 && sd % 3 !== 0, y = top + lift, r = Math.max(1.0, Math.min(3.4, Math.sqrt(area) * (five ? 0.11 : 0.14)));
    const e = (() => { let best = [0, 1, 0]; for (let q = 0; q < R.length; q += 2) { const k = (q + 2) % R.length, dx = R[k] - R[q], dz = R[k + 1] - R[q + 1], l = Math.hypot(dx, dz); if (l > best[0]) best = [l, dx / l, dz / l]; } return best; })(), d = r * 2.5, spots = [[0, 0, 1]]; if (five) for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) spots.push([a * d, c * d, 0.62]);
    const gold = [[217, 176, 72], [58, 122, 92], [56, 88, 150], [217, 176, 72], [92, 98, 106]][sd % 5];
    for (const [a, c, k] of spots) {
      const px = x + e[1] * a - e[2] * c, pz = z + e[2] * a + e[1] * c, rr = r * k, h = rr * 2.1, y0 = top - 0.4, y1 = y + h * 0.8, P = new Float32Array(24); if (k < 1 && !inRing(R, px, pz)) continue; for (let q = 0; q < 12; q++) { P[q * 2] = px + Math.cos((q / 12) * Math.PI * 2) * rr; P[q * 2 + 1] = pz + Math.sin((q / 12) * Math.PI * 2) * rr; }
      const per = 2 * Math.PI * rr, A = [23, 1 + 10 * M_PLASTER, sd, 3.2]; for (let q = 0; q < 12; q++) { const f = (q + 1) % 12, m = ((q + 0.5) / 12) * Math.PI * 2; wallQuad(out.fac, P[q * 2], P[q * 2 + 1], P[f * 2], P[f * 2 + 1], y0, y1, Math.cos(m), Math.sin(m), wallC, (q / 12) * per, (p) => [[p[3], p[4], per, y1], [A[0], A[1], A[2], A[3]]]); }
      domeRoof({ rings: [P], cx: px, cz: pz, rs: 5, rh: rr * 2.5, flags: 4 }, y1, lin(gold), out.dome, true);
    }
  }
  // y — высота или функция от точки. bare 1: обычная скатная кровля без данных фасада; down: потолок навеса
  function flatRoof(g, rings, y, c, facA, bare = 0, down = false) {
    const toV = (R) => { const a = []; for (let q = 0; q < R.length; q += 2) a.push(new THREE.Vector2(R[q], R[q + 1])); return a; };
    const contour = toV(rings[0]), holes = rings.slice(1).map(toV).filter((h) => h.length >= 3);
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, holes); } catch (e) { return; }
    const all = contour.concat(...holes);
    for (const t of tris) {
      const a = all[t[0]], b = all[t[1]], d = all[t[2]];
      const cr = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
      const N = y.n || [0, down ? -1 : 1, 0]; for (const p of cr < 0 !== down ? [a, b, d] : [a, d, b]) { const h = y.n ? y(p.x, p.y) : y; g.v(p.x, h, p.y, N[0], N[1], N[2], c, p.x, p.y, bare ? null : [[p.x, p.y, 99, h], facA]); }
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
    const rh = b.mini || b.st >= 20 ? Math.max(0.05, b.rh) : Math.max(0.6, b.rh);
    if (b.rs === 7 && n === 4) { vaultRoof(g, fac, b, R, y, rh, c, wallC, facA); return; }
    // двускатная: прямоугольник 4 вершины
    if ((b.rs === 1 || b.rs === 6) && n === 4) {
      const e = (q) => Math.hypot(R[((q + 1) % 4) * 2] - R[q * 2], R[((q + 1) % 4) * 2 + 1] - R[q * 2 + 1]);
      const lie = (q) => Math.abs((R[((q + 1) % 4) * 2] - R[q * 2]) * Math.cos(b.up) + (R[((q + 1) % 4) * 2 + 1] - R[q * 2 + 1]) * Math.sin(b.up)) / (e(q) || 1), longA = b.up != null ? (lie(0) >= lie(1) ? 0 : 1) : e(0) + e(2) >= e(1) + e(3) ? 0 : 1; // рёбра longA и longA+2 — длинные, конёк вдоль них; up — направление конька, если оно известно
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
  // свод: полукруглая крыша вдоль длинной стороны. Так сделаны кокошники и стеклянные крыши пассажей
  function vaultRoof(g, fac, b, R, y, rh, c, wallC, facA) {
    const P = (q) => [R[(q % 4) * 2], R[(q % 4) * 2 + 1]], len = (q) => Math.hypot(P(q + 1)[0] - P(q)[0], P(q + 1)[1] - P(q)[1]), a = len(0) + len(2) >= len(1) + len(3) ? 0 : 1, p0 = P(a), p1 = P(a + 1), p2 = P(a + 2), p3 = P(a + 3), K = 10, small = b.st >= 20 && len(a + 1) < 7;
    const at = (s, k) => { const A = s ? p1 : p0, D = s ? p2 : p3, t = (1 - Math.cos((k / K) * Math.PI)) / 2; return [A[0] + (D[0] - A[0]) * t, y + rh * Math.sin((k / K) * Math.PI), A[1] + (D[1] - A[1]) * t]; }, wx = p3[0] - p0[0], wz = p3[1] - p0[1], W = Math.hypot(wx, wz) || 1, vx = wx / W, vz = wz / W, lx = p1[0] - p0[0], lz = p1[1] - p0[1], L = Math.hypot(lx, lz) || 1;
    const N = (k) => { const an = (k / K) * Math.PI, ax = -Math.cos(an) / (W / 2), ay = Math.sin(an) / rh, l = Math.hypot(ax, ay) || 1; return [(vx * ax) / l, ay / l, (vz * ax) / l]; }, put = (p, q, r, np, nq, nr) => { const cx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), cy = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), cz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), T = cx * np[0] + cy * np[1] + cz * np[2] > 0 ? [[p, np], [q, nq], [r, nr]] : [[p, np], [r, nr], [q, nq]]; for (const [v, m] of T) g.v(v[0], v[1], v[2], m[0], m[1], m[2], c, v[0], v[2]); };
    for (let k = 0; k < K; k++) { const A = at(0, k), B = at(1, k), C = at(1, k + 1), D = at(0, k + 1), n0 = N(k), n1 = N(k + 1); put(A, B, C, n0, n0, n1); put(A, C, D, n0, n1, n1); }
    const end = (s, scale, off, col, A) => { const o = s ? 1 : -1, nx = (lx / L) * o, nz = (lz / L) * o, mx = (at(s, 0)[0] + at(s, K)[0]) / 2, mz = (at(s, 0)[2] + at(s, K)[2]) / 2, Q = (k) => { const p = at(s, k); return [mx + (p[0] - mx) * scale + nx * off, y + (p[1] - y) * scale, mz + (p[2] - mz) * scale + nz * off]; }, C0 = [mx + nx * off, y, mz + nz * off]; for (let k = 0; k < K; k++) { const p = Q(k), q = Q(k + 1), cr = ((p[1] - C0[1]) * (q[2] - C0[2]) - (p[2] - C0[2]) * (q[1] - C0[1])) * nx + ((p[0] - C0[0]) * (q[1] - C0[1]) - (p[1] - C0[1]) * (q[0] - C0[0])) * nz; for (const v of cr > 0 ? [C0, p, q] : [C0, q, p]) fac.v(v[0], v[1], v[2], nx, 0, nz, col, v[0], v[2], [[Math.hypot(v[0] - p0[0], v[2] - p0[1]), v[1], W, y + rh], A]); } };
    for (const s of [0, 1]) { if (small) { end(s, 1, 0, lin([232, 224, 208]), PLAIN(M_PLASTER, 0, true)); end(s, 0.8, 0.04, wallC, PLAIN(M_PLASTER, 0, true)); } else end(s, 1, 0, wallC, facA); }
  }
  // крест: столб, большая и малая перекладины, косая внизу; в основании шар
  function crossGeo(g, x, y, z, h) {
    const gold = lin([226, 184, 78]), w = Math.max(0.05, h * 0.028), box = (x0, y0, x1, y1, tilt = 0) => { const P = [[x0, y0 + tilt, z - w], [x1, y0 - tilt, z - w], [x1, y1 - tilt, z - w], [x0, y1 + tilt, z - w], [x0, y0 + tilt, z + w], [x1, y0 - tilt, z + w], [x1, y1 - tilt, z + w], [x0, y1 + tilt, z + w]]; for (const f of [[0, 1, 2, 3, 0, 0, -1], [5, 4, 7, 6, 0, 0, 1], [4, 0, 3, 7, -1, 0, 0], [1, 5, 6, 2, 1, 0, 0], [3, 2, 6, 7, 0, 1, 0], [4, 5, 1, 0, 0, -1, 0]]) for (const i of [f[0], f[2], f[1], f[0], f[3], f[2]]) g.v(P[i][0], P[i][1], P[i][2], f[4], f[5], f[6], gold, 0, 0); };
    box(x - w, y, x + w, y + h); box(x - h * 0.27, y + h * 0.62, x + h * 0.27, y + h * 0.62 + w * 2); box(x - h * 0.13, y + h * 0.80, x + h * 0.13, y + h * 0.80 + w * 2); box(x - h * 0.15, y + h * 0.32, x + h * 0.15, y + h * 0.32 + w * 2, h * 0.045);
    const r = h * 0.085, S = 8, T = 5, V = (i, j) => { const a = (i / S) * Math.PI * 2, e = (j / T - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; }; for (let i = 0; i < S; i++) for (let j = 0; j < T; j++) for (const v of [V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i, j), V(i + 1, j + 1), V(i + 1, j)]) g.v(x + v[0] * r, y + r * 0.6 + v[1] * r, z + v[2] * r, v[0], v[1], v[2], gold, 0, 0);
  }
  // купол или луковка над барабаном
  function domeRoof(b, y, c, g, cross) {
    const R = b.rings[0];
    const area = Math.abs(ringArea(R));
    const r = Math.sqrt(area / Math.PI) * 0.98;
    const h = Math.max(r * 0.8, b.rh);
    const onion = b.rs === 5;
    const prof = onion
      ? [[0.96, 0], [1.10, 0.07], [1.19, 0.16], [1.22, 0.25], [1.18, 0.34], [1.07, 0.43], [0.90, 0.52], [0.70, 0.61], [0.50, 0.69], [0.33, 0.77], [0.20, 0.85], [0.10, 0.93], [0.03, 1]]
      : [[1, 0], [0.99, 0.12], [0.95, 0.27], [0.88, 0.42], [0.78, 0.57], [0.65, 0.71], [0.48, 0.84], [0.27, 0.95], [0, 1]];
    const seg = r > 5 ? 32 : r > 1.6 ? 20 : 12, nm = (s) => { const a = prof[Math.max(0, s - 1)], d = prof[Math.min(prof.length - 1, s + 1)]; let x = ((d[1] - a[1]) * h) / r, yy = -(d[0] - a[0]); const l = Math.hypot(x, yy) || 1; return [x / l, yy / l]; };
    for (let s = 0; s < prof.length - 1; s++) {
      const [r0, h0] = prof[s], [r1, h1] = prof[s + 1];
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
        const P = (rr, hh, a) => [b.cx + Math.cos(a) * rr * r, y + hh * h, b.cz + Math.sin(a) * rr * r];
        const p00 = P(r0, h0, a0), p01 = P(r0, h0, a1), p10 = P(r1, h1, a0), p11 = P(r1, h1, a1);
        const m0 = nm(s), m1 = nm(s + 1), N = (a, m) => [Math.cos(a) * m[0], m[1], Math.sin(a) * m[0]];
        for (const [p, nn] of [[p00, N(a0, m0)], [p10, N(a0, m1)], [p11, N(a1, m1)], [p00, N(a0, m0)], [p11, N(a1, m1)], [p01, N(a1, m0)]]) g.v(p[0], p[1], p[2], nn[0], nn[1], nn[2], c, p[0], p[2]);
      }
    }
    if (cross && r > 0.35) crossGeo(g, b.cx, y + h * (onion ? 0.985 : 1), b.cz, Math.max(1.1, Math.min(5, r * 1.35)));
  }

  // ───────── дороги ─────────
  // проезды лежат чуть ниже пешеходных улиц: плитка Арбата или Никольской идёт поверх, без асфальтовых заплаток
  const ROADY = (cl) => (cl <= 2 ? 0.07 : cl <= 4 ? 0.066 : cl <= 7 ? 0.062 : cl <= 9 ? 0.05 : cl === 10 ? 0.052 : 0.048);
  // проезд через мощёную площадь: на карте покрытия нет, значит, оно такое же, как у площади
  const onSquare = (sq, P) => { let n = 0, k = 0; for (let q = 2; q < P.length; q += 2) { const L = Math.hypot(P[q] - P[q - 2], P[q + 1] - P[q - 1]), m = Math.max(1, Math.round(L / 4)); for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, x = P[q - 2] + (P[q] - P[q - 2]) * u, z = P[q - 1] + (P[q + 1] - P[q - 1]) * u; n++; if (sq.some((R) => inPoly(R, x, z))) k++; } } return k > n * 0.6; };
  // покрытие по карте: 1 брусчатка, 2 плитка, 3 гравий и грунт, 4 асфальт на дорожке, 5 доски
  let surf = null; fetch("/assets/surf.bin").then((r) => r.arrayBuffer()).then((b) => { const v = new DataView(b), n = v.getUint32(0, true), at = new Map(); for (let q = 0, o = 4; q < n; q++, o += 12) at.set(v.getInt16(o, true) + "," + v.getInt16(o + 2, true), [v.getUint32(o + 4, true), v.getUint32(o + 8, true)]); surf = { at, S: new Int16Array(b.slice(4 + n * 12)) }; }).catch(() => {});
  function surfOf(t, P) {
    const e = surf?.at.get(t.i + "," + t.j); if (!e) return 0; let L = 0, mx = 0, mz = 0; for (let q = 2; q < P.length; q += 2) { const l = Math.hypot(P[q] - P[q - 2], P[q + 1] - P[q - 1]); if (l > L) { L = l; mx = (P[q] + P[q - 2]) / 2; mz = (P[q + 1] + P[q - 1]) / 2; } }
    mx = (mx - t.i * 200) * 10; mz = (mz - t.j * 200) * 10; const S = surf.S; let best = 81, k = 0; for (let q = e[0] * 5, z = q + e[1] * 5; q < z; q += 5) { const ax = S[q], az = S[q + 1], dx = S[q + 2] - ax, dz = S[q + 3] - az, l = dx * dx + dz * dz, u = l ? Math.max(0, Math.min(1, ((mx - ax) * dx + (mz - az) * dz) / l)) : 0, ex = ax + dx * u - mx, ez = az + dz * u - mz, d = ex * ex + ez * ez; if (d < best) { best = d; k = S[q + 4]; } }
    return k;
  }
  function roadsGeo(t, out) {
    const sq = t.a.filter((a) => AREA[a.k] === "square").map((a) => a.rings);
    for (const r of t.r) {
      const P = r.pts, hw = r.w / 2; let sf = r.flags & 4 || r.cl === 14 ? 0 : surfOf(t, P); if (!sf && sq.length && (r.cl === 8 || r.cl === 9) && !(r.flags & 6) && onSquare(sq, P)) sf = 1;
      if (r.flags & 4) { zebra(out.mark, P, Math.max(2.5, r.w)); continue; }
      let g, y = ROADY(r.cl);
      // бортовой камень: полоса гранита чуть шире дороги, лежит под всеми дорогами, поэтому на перекрёстках её нет
      if (r.cl <= 8 && !(r.flags & 2) && !(sf === 1 && r.cl === 8)) { ribbon(out.curb, P, hw + 0.17, 0.044); const n = P.length; disc(out.curb, P[0], P[1], hw + 0.17, 0.044, 12); disc(out.curb, P[n - 2], P[n - 1], hw + 0.17, 0.044, 12); }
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
  // фонари с шарами: на пешеходных улицах три шара на кованых дугах, во дворах и на аллеях один
  function lantern(three) {
    const P = [], N = [], C = [], U = [], I = [], H = three ? 4.5 : 3.7, dark = [0.022, 0.026, 0.027], milk = [0.78, 0.76, 0.70], turn = (l, n) => new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(x, y)), n);
    const add = (g, x, y, z, glow) => { const p = g.attributes.position, n = g.attributes.normal, b = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...(glow ? milk : dark)); U.push(glow ? 0.75 : 0.25, 0.5); } for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); g.dispose(); };
    add(turn(three ? [[0.22, 0], [0.22, 0.1], [0.17, 0.14], [0.15, 0.55], [0.18, 0.6], [0.11, 0.68], [0.072, 0.8], [0.062, 1.6], [0.078, 1.64], [0.054, 1.7], [0.045, H - 0.8], [0.07, H - 0.76], [0.042, H - 0.7], [0.038, H - 0.1], [0.1, H - 0.05], [0.11, H]] : [[0.13, 0], [0.13, 0.07], [0.085, 0.12], [0.072, 0.55], [0.048, 0.62], [0.04, H - 0.1], [0.09, H - 0.05], [0.09, H]], three ? 10 : 7), 0, 0, 0);
    const ball = (x, y, r) => { add(new THREE.SphereGeometry(r, three ? 12 : 10, three ? 8 : 7), x, y + r * 0.92, 0, true); add(turn([[r * 0.42, r * 1.8], [r * 0.3, r * 1.98], [0.0, r * 2.3]], 6), x, y, 0); }; ball(0, H, three ? 0.2 : 0.21);
    if (three) for (const s of [-1, 1]) { add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.03, H - 1.05], [0.24, H - 0.98], [0.46, H - 0.8], [0.52, H - 0.56]].map(([x, y]) => new THREE.Vector3(x * s, y, 0))), 8, 0.02, 5), 0, 0, 0); add(turn([[0.02, -0.1], [0.08, -0.03], [0.09, 0]], 7), 0.52 * s, H - 0.5, 0); ball(0.52 * s, H - 0.5, 0.17); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const ballGeo = [lantern(true), lantern(false)];
  const o3 = new THREE.Object3D(), facG = facMs.map(() => Geo([["aW", 4], ["aFac", 4]])), KIT = { fac: { v: (x, y, z, nx, ny, nz, c, u, v, ex) => facG[facKind(ex[1][0])].v(x, y, z, nx, ny, nz, c, u, v, ex), reset() { for (const g of facG) g.reset(); } } }; // буферы одни на все кварталы
  for (const k of "ground curb roof dome road road2 ped foot path steps mark rail ballast gran rails water park grass wood play pitch parking flower dirt square shrub deck".split(" ")) KIT[k] = Geo();
  // Квартал собирается до сорока миллисекунд. На ходу — по дому за шаг (chores.js), после телепорта целиком.
  // Буферы у всех кварталов общие: начатый квартал надо бросить, прежде чем браться за другой
  const build = (t, lampsOn) => finish(raise(t, lampsOn));
  function* raise(t, lampsOn = true) {
    const grp = new THREE.Group();
    const own = [];
    const out = { ...KIT }; for (const k in KIT) KIT[k].reset();
    groundGeo(t, out.ground); yield;
    out.occ = []; out.cuts = facG.map(() => []).concat([[]]); yield* buildingGeo(t, out); grp.userData.walls = out.walls; grp.userData.occ = out.occ; yield;
    roadsGeo(t, out); yield;
    areasGeo(t, out); yield;
    if (t.pits?.length) for (const k of ["ground", "curb", "road", "road2", "ped", "foot", "path", "steps", "park", "grass", "wood", "play", "pitch", "parking", "flower", "dirt", "square", "shrub", "deck", "ballast", "mark"]) { cutPits(out[k], t.pits); yield; }
    const add = (geo, mat, shadow = false, recv = true) => {
      if (!geo) return;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow; m.receiveShadow = recv;
      grp.add(m); own.push(geo);
      return m;
    };
    // стены и крыши идут и в первый проход, где рисуется только глубина (post.js)
    for (let k = 0; k <= facG.length; k++) { const m = k < facG.length ? add(facG[k].build(), facMs[k], true) : add(out.roof.build(), roofM, true); if (m) { m.layers.enable(2); m.userData.cuts = out.cuts[k]; yield; } }
    add(out.dome.build(), domeM, true); yield;
    for (const k of ["ground", "curb", "road", "road2", "ped", "foot", "path", "steps", "park", "grass", "wood", "play", "pitch", "parking", "flower", "dirt", "square", "shrub", "deck", "water", "ballast"]) if (add(out[k].build(), GM[k])) yield;
    add(out.mark.build(), GM.mark);
    add(out.rail.build(), GM.rail);
    add(out.gran.build(), GM.granite, false);
    add(out.rails.build(), GM.railing, false); yield;
    // заборы и стены
    const bars = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, PAINT = ["#d8b67a", "#d6cbb5", "#dfcb95", "#b9b4ab", "#e0dbd0", "#c9a98a"];
    for (const r of t.bar) {
      const P = r.pts, q0 = Math.abs(Math.sin(P[0] * 12.9898 + P[1] * 78.233) * 43758.5453) % 1, k = r.k === 1 && q0 > 0.38 ? 4 : r.low ? 5 : r.k; // 4 — крашеная штукатурка, 5 — гранитный борт, 6 — плита сверху
      for (let q = 2; q < P.length; q += 2) { const s = [P[q - 2], P[q - 1], P[q], P[q + 1], r.h, PAINT[Math.floor(q0 * 97) % PAINT.length]]; bars[k]?.push(s); if ((k === 1 || k === 4 || k === 5) && r.h > 0.8) bars[6].push(s); }
    }
    for (const k of [1, 2, 3, 4, 5, 6]) {
      const list = bars[k];
      if (!list.length) continue;
      const m = new THREE.InstancedMesh(G1, [, GM.wall, GM.fence, GM.retain, GM.plast, GM.bort, GM.cope][k], list.length);
      list.forEach(([ax, az, bx, bz, h, c], i) => {
        const L = Math.hypot(bx - ax, bz - az);
        o3.position.set((ax + bx) / 2, k === 6 ? h + 0.045 : h / 2, (az + bz) / 2); o3.rotation.set(0, -Math.atan2(bz - az, bx - ax), 0);
        o3.scale.set(L + (k === 6 ? 0.14 : 0.05), k === 6 ? 0.09 : h, [0, 0.45, 0.06, 0.35, 0.42, 0.35, h > 1.2 ? 0.6 : 0.46][k]); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); if (k === 4) m.setColorAt(i, new THREE.Color(c));
      });
      m.castShadow = k !== 2; m.receiveShadow = true; m.computeBoundingSphere(); // у решётки тень была бы сплошной
      grp.add(m);
    }
    yield;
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
      for (const m of [tr, cr]) {
        m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.direct = true; grp.add(m);
        const r = new THREE.InstancedMesh(m.geometry, m.material, 0); r.count = list.length; r.instanceMatrix = new THREE.InstancedBufferAttribute(m.instanceMatrix.array.slice(), 16); r.instanceColor = m.instanceColor; r.boundingSphere = m.boundingSphere; r.layers.set(1); grp.add(r); // для отражений: у них свой список, ближние деревья его не меняют
      }
      woods.push({ sp, v: twin, list: out, crown: cr, trunk: tr, box });
    });
    grp.userData.trees = woods; yield;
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
          for (const s of r.cl <= 4 ? [side, -side] : [side]) { const lx = x - dz * hw * s, lz = z + dx * hw * s; if (!t.onRoad(lx, lz)) lamps.push([lx, lz, Math.atan2(-dz * s, dx * s)]); }
          acc += 30; side = -side;
        }
        acc -= L;
      }
    }
    yield;
    // пешеходные улицы, дворы, аллеи: фонари с шарами там, где до ближайшего далеко
    const balls = [], lit = (x, z, r) => lamps.some((l) => (l[0] - x) ** 2 + (l[1] - z) ** 2 < r * r) || balls.some((l) => (l[0] - x) ** 2 + (l[1] - z) ** 2 < r * r), stuff = [...t.tree.map((q) => [q[0], q[1], 1.3]), ...(t.st?.items || []).map((q) => [q.x, q.z, 1.5]), ...(t.st?.mon || []).map((q) => [q[0], q[1], 4])], plazas = t.a.filter((q) => q.k === 11), plaza = (x, z) => plazas.some((q) => inRing(q.rings[0], x, z)), taken = (x, z) => t.onRoad(x, z, 0.35) || stuff.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < q[2] * q[2]) || opt.solid?.(x, z);
    if (lampsOn) for (const kind of [10, 11, 9]) for (const r of t.r) {
      if (r.cl !== kind || r.flags & 6 || (kind === 10 && r.w < 5.5) || (kind === 11 && r.w < 2.2)) continue; const wide = kind === 10, P = r.pts, hw = wide ? r.w / 2 - 0.8 : r.w / 2 + 0.7, step = wide ? 21 : kind === 11 ? 27 : 34, keep = wide ? 9 : kind === 11 ? 20 : 22; let acc = step * 0.4, side = 1;
      for (let q = 2; q < P.length; q += 2) {
        const ax = P[q - 2], az = P[q - 1], L = Math.hypot(P[q] - ax, P[q + 1] - az); if (L < 0.1) continue; const dx = (P[q] - ax) / L, dz = (P[q + 1] - az) / L;
        while (acc < L) { for (const s of wide && r.w > 7 ? [side, -side] : [side]) { const x = ax + dx * acc - dz * hw * s, z = az + dz * acc + dx * hw * s; if (!lit(x, z, keep) && !taken(x, z) && !(plaza(x, z) && (!wide || Math.hypot(x - 205, z + 224) < 260))) balls.push([x, z, Math.atan2(-dz, dx), wide ? 1 : 2]); } acc += step; side = -side; }
        acc -= L;
      }
    }
    for (const k of [1, 2]) { const L = balls.filter((l) => l[3] === k); if (!L.length) continue; const m = new THREE.InstancedMesh(ballGeo[k - 1], MAT.globe, L.length); L.forEach(([x, z, ry], i) => { o3.position.set(x, 0, z); o3.rotation.set(0, ry + (k === 1 ? Math.PI / 2 : 0), 0); o3.scale.set(1, 1, 1); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); }); m.castShadow = k === 1; m.receiveShadow = true; m.computeBoundingSphere(); grp.add(m); (grp.userData.ballSets ||= []).push({ k, mesh: m, list: L }); }
    yield;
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
      grp.userData.lampSet = { list: lamps, set: [pole, arm, head, pool] }; // smash.js роняет столбы по одному
    }
    if (balls.length) grp.userData.lamps = [...(grp.userData.lamps || []), ...balls.map((q) => (q.light = [q[0], q[1], q[3]]))]; // третье число: какой фонарь
    // светофоры
    if (t.sig.length && opt.signals) for (const m of opt.signals.tile(t)) { grp.add(m); own.push(m.geometry); }
    return { grp, own };
  }

  // дальние высотки: Сити, сталинские дома и башни Кремля видно с любой точки. Одна сетка на весь город; где кусок города
  // уже загружен, его дальние копии прячет маленькая карта отметок
  function skyline(list) {
    const cell = (b) => Math.floor(b.cx / 200) * 4096 + Math.floor(b.cz / 200), cells = new Map(), cuts = []; list = [...list].sort((a, b) => cell(a) - cell(b)); let ci = 1e9, cj = 0, nv = 0; // дома одного квартала лежат подряд: рисуются только те кварталы, что видно
    const fac = Geo([["aW", 4], ["aFac", 4]]), out = {}, put = (x, y, z, nx, ny, nz, c, u, v, ex) => { if (out.cur[2] !== ci || out.cur[3] !== cj) { ci = out.cur[2]; cj = out.cur[3]; const k = ci + "," + cj; let o = cells.get(k); if (!o) cells.set(k, (o = { off: false })); cuts.push([nv, 0, o]); } cuts[cuts.length - 1][1]++; nv++; fac.v(x, y, z, nx, ny, nz, c, u, v, [ex ? ex[0] : [0, 0, 0, 0], [ex ? ex[1][0] : 99, 0, out.cur[2], out.cur[3]]]); };
    out.fac = out.roof = out.dome = { v: put }; finish(buildingGeo({ b: list, far: true }, out));
    const N = 256, seen = new Uint8Array(N * N), tSeen = new THREE.DataTexture(seen, N, N, THREE.RedFormat); tSeen.needsUpdate = true;
    const m = new THREE.ShaderMaterial({
      uniforms: { uHor: TX.U.uHor, uZen: TX.U.uZen, uNight: TX.U.uNight, uSun: TX.U.uSun, tSeen: { value: tSeen } }, fog: false, vertexColors: true,
      vertexShader: "attribute vec4 aW; attribute vec4 aFac; uniform sampler2D tSeen; varying vec3 vC; varying vec3 vN; varying vec4 vW; varying float vD; varying float vS; varying vec3 vP; void main() { vC = color; vN = normal; vW = aW; vS = aFac.x; vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; if (texture2D(tSeen, (aFac.zw + 128.5) / 256.0).r > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }",
      fragmentShader: `varying vec3 vC; varying vec3 vN; varying vec4 vW; varying float vD; varying float vS; varying vec3 vP; uniform vec3 uHor; uniform vec3 uZen; uniform vec3 uSun; uniform float uNight;
float band(float x, float a, float b, float w) { float f = fract(x); return mix(smoothstep(a - w, a + w, f) * (1.0 - smoothstep(b - w, b + w, f)), b - a, clamp(w * 2.2, 0.0, 1.0)); }
void main() {
  // башня в дымке: чем дальше, тем ближе к небу у горизонта, но всегда чуть темнее его
  vec3 n = (vN / max(length(vN), 1e-4)), vd = normalize(vP - cameraPosition); float st = floor(vS + 0.5);
  float sun = max(0.0, dot(n, uSun)) * smoothstep(-0.02, 0.15, uSun.y); vec3 amb = mix(uHor, uZen, 0.45 + 0.3 * n.y) * 0.52;
  vec3 c = vC * (amb + vec3(1.0, 0.92, 0.80) * sun * 0.42 * (1.0 - uNight));
  bool wall = vW.z > 0.5 && abs(n.y) < 0.5, glass = st == 4.0 || st == 7.0, win = wall && (st < 19.5 || st == 25.0 || st == 26.0);
  float px = fwidth(vW.x), py = fwidth(vW.y), h = fract(sin(dot(floor(vec2(vW.x / 3.0, vW.y / 3.6)), vec2(12.98, 78.23))) * 43758.5);
  vec3 r = reflect(vd, n), sky = mix(uHor, uZen, smoothstep(0.0, 0.5, r.y)) * mix(1.0, 0.62, smoothstep(0.05, -0.1, r.y));
  if (win) {
    float f = glass ? band(vW.y / 3.8, 0.2, 1.0, py / 3.8) * (0.86 + 0.14 * band(vW.x / 1.6, 0.06, 1.0, px / 1.6)) : band(vW.y / 3.3, 0.26, 0.8, py / 3.3) * band(vW.x / 3.0, 0.27, 0.73, px / 3.0);
    float F = 0.16 + 0.7 * pow(1.0 - clamp(-dot(vd, n), 0.0, 1.0), 3.0); vec3 g = glass ? mix(vC * 0.42 * amb, sky * mix(vec3(0.80), vC * 1.25, 0.55), 0.30 + 0.45 * F) : mix(vec3(0.035, 0.04, 0.05), sky, F * 0.8);
    c = mix(c, g, f); c += mix(vec3(1.0, 0.72, 0.42), vec3(0.85, 0.92, 1.0), step(0.8, fract(h * 7.0))) * f * step(glass ? 0.62 : 0.55, h) * uNight * (glass ? 0.42 : 0.6);
  } else if (st >= 22.0 && st < 27.5) c += vC * vec3(1.0, 0.74, 0.46) * 0.34 * uNight;
  c = min(c, uHor * 0.90 + uNight); float hz = 1.0 - exp(-vD * 0.00042);
  gl_FragColor = vec4(mix(c, mix(uHor, uZen, 0.3) * 0.97, hz * 0.86), 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const geo = fac.build(), mesh = geo ? new THREE.Mesh(geo, m) : null; if (mesh) { mesh.frustumCulled = false; mesh.userData.cuts = cuts; }
    return { mesh, mark: (key, on) => { const [i, j] = key.split(",").map(Number); seen[(i + 128) + (j + 128) * N] = on ? 255 : 0; tSeen.needsUpdate = true; const o = cells.get(key); if (o) o.off = on; } };
  }

  // невидимые образцы: по ним все программы стен собираются при загрузке, а не когда рядом окажется первый такой дом
  const warm = new THREE.Group(); warm.visible = false; for (const m of facMs) { const g = Geo([["aW", 4], ["aFac", 4]]); for (let k = 0; k < 3; k++) g.v(0, -50, 0, 0, 1, 0, [1, 1, 1], undefined, undefined, [[0, 0, 1, 1], [0, 0, 0, 0]]); warm.add(new THREE.Mesh(g.build(), m)); }

  return { build, raise, skyline, warm };
}
