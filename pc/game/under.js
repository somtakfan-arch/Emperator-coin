// Подземные переходы и метро. Лестницы стоят там же, где в Москве: места из OpenStreetMap (© участники OpenStreetMap, ODbL),
// собраны tools/map/metro.py и подогнаны tools/map/underfit.mjs → assets/under.json.
// Под каждой в земле вырезана настоящая яма: вниз уходят ступени, дальше коридор в плитке с лампами. У метро рядом стела с красной «М».
import { batcher, canvasTex } from "./props.js";

const RISE = 0.156, RUN = 0.31, DEEP = 3.9, WALL = 0.3, fr = (v) => v - Math.floor(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const FONT = '"PT Sans", "Segoe UI", Arial, sans-serif';

// высота ноги на лестнице: у длинных посередине площадка
export function stairY(q, s) { if (s <= 0) return 0; const m = 13 * RUN; if (q.len > 7.2) { if (s > m + 1.25) s -= 1.25 - RUN; else if (s > m) s = m + 0.16; } return -Math.min(DEEP, (s / RUN) * RISE + 0.06); }

// ───────── данные и клетки карты ─────────
export async function loadUnder(url, T) {
  const D = await (await fetch(url)).json(), CELL = 40, grid = new Map(), own = new Map(), doorsBy = new Map(), key = (x, z) => Math.floor(x / T) + "," + Math.floor(z / T), st = D.st.map(([names, col]) => ({ names, col, name: names[0], full: names.join(", ") }));
  const p = D.p.map(([x, z, deg, len, W, s, to, deep = 11], i) => { const a = (deg * Math.PI) / 180, h = fr(Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453)); return { i, x, z, a, ux: Math.sin(a), uz: Math.cos(a), len, W, st: st[s] || null, to, deep, h, kind: s >= 0 ? (h < 0.34 ? 2 : h < 0.62 ? 1 : 0) : h < 0.24 ? 1 : 0 }; });
  const world = (q, s, e) => [q.x + q.ux * s + q.uz * e, q.z + q.uz * s - q.ux * e];
  for (const q of p) { q.at = (s, e) => world(q, s, e); q.y = (s) => stairY(q, s); const k = key(q.x, q.z); (own.get(k) || own.set(k, []).get(k)).push(q); const C = [[-2, -1], [-2, 1], [1, -1], [1, 1]].map(([s, e]) => world(q, s < 0 ? s : q.len + 1, e * (q.W / 2 + 1.4))); const x0 = Math.min(...C.map((c) => c[0])), x1 = Math.max(...C.map((c) => c[0])), z0 = Math.min(...C.map((c) => c[1])), z1 = Math.max(...C.map((c) => c[1])); q.box = [x0, z0, x1, z1]; for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const c = i + "," + j; (grid.get(c) || grid.set(c, []).get(c)).push(q); } }
  const doors = D.d.map(([x, z, nx, nz, s, h]) => { const d = { x: x + nx * 2.3, z: z + nz * 2.3, fx: x, fz: z, nx, nz, h, st: st[s], kind: "mdoor" }, k = key(x, z); d.ref = { name: "Метро " + d.st.name, color: "#a51d18" }; (doorsBy.get(k) || doorsBy.set(k, []).get(k)).push(d); return d; });
  const near = (x, z) => grid.get(Math.floor(x / CELL) + "," + Math.floor(z / CELL)) || [];
  // попала ли точка в яму или на её борт
  const pitAt = (x, z, m = 0.3) => { for (const q of near(x, z)) { const dx = x - q.x, dz = z - q.z, s = dx * q.ux + dz * q.uz, e = dx * q.uz - dz * q.ux; if (s > -m && s < q.len + WALL + m && Math.abs(e) < q.W / 2 + WALL + m) return q; } return null; };
  function tile(t, addSeg) {
    const x0 = t.i * T, z0 = t.j * T, k = t.i + "," + t.j; t.down = own.get(k) || []; t.pits = []; t.mdoors = doorsBy.get(k) || [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of own.get(t.i + a + "," + (t.j + b)) || []) if (q.box[0] < x0 + T && q.box[2] > x0 && q.box[1] < z0 + T && q.box[3] > z0) t.pits.push(q);
    for (const q of t.down) { // борта с трёх сторон и край лестницы
      const w = q.W / 2 + WALL / 2, o = { h: q.kind === 2 ? 2.7 : 1.06, mh: 0, rh: 0, street: 1 }, low = { h: 0.3, mh: 0, rh: 0, street: 1 }, S = (s0, e0, s1, e1, ow) => addSeg(...world(q, s0, e0), ...world(q, s1, e1), ow); S(-0.1, -w, q.len + 0.15, -w, o); S(-0.1, w, q.len + 0.15, w, o); S(q.len + 0.15, -w, q.len + 0.15, w, o); S(0.16, -w, 0.16, w, low);
    }
    if (!t.pits.length) return; const free = (x, z, m) => !t.pits.some((q) => { const dx = x - q.x, dz = z - q.z, s = dx * q.ux + dz * q.uz, e = dx * q.uz - dz * q.ux; return s > -1.6 - m && s < q.len + WALL + m && Math.abs(e) < q.W / 2 + WALL + m; });
    t.tree = t.tree.filter((v) => free(v[0], v[1], 1.1)); t.lamp = t.lamp.filter((v) => free(v[0], v[1], 0.4)); t.sig = t.sig.filter((v) => free(v[0], v[1], 0.2)); if (t.st) t.st.items = t.st.items.filter((v) => free(v.x, v.z, v.k === "stop" ? 1.6 : 0.6));
    // борта этих же лестниц, как их нарисовали на карте: свои точнее
    t.bar = t.bar.filter((r) => { if (r.h > 1.6 && !r.low) return true; let n = 0; for (let q = 0; q < r.pts.length; q += 2) if (!free(r.pts[q], r.pts[q + 1], 1.3)) n++; return n < r.pts.length / 2 * 0.6; });
  }
  return { st, p, doors, tile, pitAt, near };
}

// ───────── вырез в земле ─────────
// каждый треугольник, который задевает яму, режется по её сторонам; остаётся всё, что снаружи
export function cutPits(g, pits) {
  const n = g.pos.length / 9; if (!n) return; const C = g.col.length > 0, U = g.uv.length > 0, S = 6 + (C ? 3 : 0) + (U ? 2 : 0), hit = new Map();
  const box = pits.map((q) => { const P = [[0, -1], [0, 1], [q.len, -1], [q.len, 1]].map(([s, e]) => q.at(s, (e * q.W) / 2)); return [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))]; });
  for (let i = 0; i < n; i++) { const o = i * 9, a = g.pos[o], b = g.pos[o + 3], c = g.pos[o + 6], e = g.pos[o + 2], f = g.pos[o + 5], h = g.pos[o + 8]; for (let k = 0; k < pits.length; k++) { const B = box[k]; if ((a < B[0] && b < B[0] && c < B[0]) || (a > B[2] && b > B[2] && c > B[2]) || (e < B[1] && f < B[1] && h < B[1]) || (e > B[3] && f > B[3] && h > B[3])) continue; (hit.get(i) || hit.set(i, []).get(i)).push(pits[k]); } }
  if (!hit.size) return; const out = { pos: [], nor: [], col: [], uv: [] };
  const take = (i) => { const o = i * 3, v = [g.pos[o], g.pos[o + 1], g.pos[o + 2], g.nor[o], g.nor[o + 1], g.nor[o + 2]]; if (C) v.push(g.col[o], g.col[o + 1], g.col[o + 2]); if (U) v.push(g.uv[i * 2], g.uv[i * 2 + 1]); return v; };
  const half = (P, d) => { const A = [], B = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], a = d(p), b = d(q); if (a >= 0) A.push(p); if (a <= 0) B.push(p); if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const t = a / (a - b), m = new Array(S); for (let k = 0; k < S; k++) m[k] = p[k] + (q[k] - p[k]) * t; A.push(m); B.push(m); } } return [A, B]; };
  for (const [i, Q] of hit) {
    let polys = [[take(i * 3), take(i * 3 + 1), take(i * 3 + 2)]];
    for (const q of Q) { const next = [], h = q.W / 2; for (let R of polys) { for (const d of [(v) => -((v[0] - q.x) * q.ux + (v[2] - q.z) * q.uz), (v) => (v[0] - q.x) * q.ux + (v[2] - q.z) * q.uz - q.len, (v) => -((v[0] - q.x) * q.uz - (v[2] - q.z) * q.ux) - h, (v) => (v[0] - q.x) * q.uz - (v[2] - q.z) * q.ux - h]) { const [A, B] = half(R, d); if (A.length > 2) next.push(A); R = B; if (R.length < 3) break; } } polys = next; }
    for (const P of polys) for (let k = 2; k < P.length; k++) for (const v of [P[0], P[k - 1], P[k]]) { out.pos.push(v[0], v[1], v[2]); out.nor.push(v[3], v[4], v[5]); if (C) out.col.push(v[6], v[7], v[8]); if (U) out.uv.push(v[S - 2], v[S - 1]); }
  }
  const strip = (A, k) => { const R = []; for (let i = 0; i < n; i++) if (!hit.has(i)) for (let q = 0; q < k; q++) R.push(A[i * k + q]); return R; };
  g.pos = strip(g.pos, 9); g.nor = strip(g.nor, 9); if (C) g.col = strip(g.col, 9); if (U) g.uv = strip(g.uv, 6);
  for (const k of ["pos", "nor", "col", "uv"]) for (const v of out[k]) g[k].push(v);
}

// ───────── лестницы, борта, стелы ─────────
export function createUnder(THREE, { TX, G, envMap }) {
  let M = null, ver = 0; const groups = new Map(), lit = [];
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...o }), lamp = (m, day, night) => { lit.push([m, day, night]); m.emissiveIntensity = day; return m; };
  const letter = (() => { const s = new THREE.Shape([[-0.5, 0], [-0.5, 0.86], [-0.27, 0.86], [0, 0.35], [0.27, 0.86], [0.5, 0.86], [0.5, 0], [0.3, 0], [0.3, 0.5], [0.07, 0.07], [-0.07, 0.07], [-0.3, 0.5], [-0.3, 0]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, -0.43, 0); })();
  const mats = () => {
    if (M) return M; const glow = (name, o) => TX.mat(name, { ...o, glow: 1, base: { vertexColors: true, ...(o.base || {}) } });
    // торец коридора: у метро двери, у перехода ларьки
    const end = canvasTex(THREE, 1024, 512, (g, w, h) => {
      const tile = (x) => { g.fillStyle = "#cfc7b4"; g.fillRect(x, 0, 512, h); g.strokeStyle = "rgba(90,80,62,0.35)"; g.lineWidth = 1.5; for (let q = 0; q <= 512; q += 32) { g.beginPath(); g.moveTo(x + q, 0); g.lineTo(x + q, h); g.moveTo(x, q); g.lineTo(x + 512, q); g.stroke(); } }; tile(0); tile(512);
      g.fillStyle = "#26282c"; g.fillRect(24, 96, 464, 416); g.font = `700 34px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#1b1d20"; g.fillRect(24, 36, 464, 56); g.fillStyle = "#f4f2ec"; g.fillText("ВХОД В МЕТРО", 256, 66);
      for (let k = 0; k < 4; k++) { const x = 34 + k * 113; g.fillStyle = "#8b5a33"; g.fillRect(x, 106, 106, 406); const q = g.createLinearGradient(0, 130, 0, 470); q.addColorStop(0, "#fff0c8"); q.addColorStop(0.5, "#d8b67c"); q.addColorStop(1, "#7d6140"); g.fillStyle = q; g.fillRect(x + 15, 128, 76, 250); g.fillStyle = "#6e4526"; g.fillRect(x + 15, 392, 76, 96); g.fillStyle = "#e9e4d6"; g.font = `700 17px ${FONT}`; g.fillText(k < 3 ? "ВХОД" : "НЕТ ВХОДА", x + 53, 262, 74); g.fillStyle = "#d9c48a"; g.fillRect(x + (k % 2 ? 18 : 80), 236, 8, 64); }
      // ларёк: свет, полки, вывеска
      for (const [x, wd, name, bg] of [[536, 224, "ЦВЕТЫ", "#3f7f43"], [780, 220, "РЕМОНТ ЧАСОВ", "#2f5b8f"]]) { g.fillStyle = bg; g.fillRect(x, 96, wd, 48); g.fillStyle = "#fff"; g.font = `700 26px ${FONT}`; g.fillText(name, x + wd / 2, 121, wd - 16); g.fillStyle = "#fff3d2"; g.fillRect(x, 146, wd, 230); g.fillStyle = "#8f979d"; g.fillRect(x, 376, wd, 136); const P = bg === "#3f7f43" ? ["#d8354a", "#f0b7c6", "#f6d34a", "#ffffff", "#b04a9a", "#e8702e"] : ["#3a3d42", "#c8a24a", "#8c9299", "#22252a", "#d9d2c4"]; for (let r = 0; r < 4; r++) { g.fillStyle = "#a08a64"; g.fillRect(x + 6, 196 + r * 46, wd - 12, 5); for (let k = 0; k < 13; k++) { g.fillStyle = P[(k * 7 + r * 3) % P.length]; if (bg === "#3f7f43") { g.beginPath(); g.arc(x + 18 + k * 16, 184 + r * 46 - (k % 3) * 4, 9, 0, 7); g.fill(); } else g.fillRect(x + 12 + k * 16, 170 + r * 46, 11, 25); } } }
    });
    const blue = canvasTex(THREE, 256, 256, (g, w) => { g.fillStyle = "#f4f6f8"; g.fillRect(0, 0, w, w); g.fillStyle = "#1552a6"; g.fillRect(10, 10, w - 20, w - 20); g.fillStyle = "#f4f6f8"; g.beginPath(); g.moveTo(34, 96); g.lineTo(76, 96); g.lineTo(76, 126); g.lineTo(112, 126); g.lineTo(112, 156); g.lineTo(148, 156); g.lineTo(148, 186); g.lineTo(184, 186); g.lineTo(184, 216); g.lineTo(226, 216); g.lineTo(226, 228); g.lineTo(34, 228); g.fill(); g.beginPath(); g.arc(150, 46, 16, 0, 7); g.fill(); g.lineWidth = 20; g.lineCap = "round"; g.strokeStyle = "#f4f6f8"; g.beginPath(); g.moveTo(144, 70); g.lineTo(134, 108); g.stroke(); g.lineWidth = 14; g.beginPath(); g.moveTo(134, 108); g.lineTo(152, 130); g.lineTo(150, 148); g.moveTo(134, 108); g.lineTo(112, 122); g.moveTo(144, 72); g.lineTo(172, 90); g.moveTo(142, 72); g.lineTo(116, 86); g.stroke(); });
    return (M = {
      step: glow("granite", { color: "#b7afa6", macro: 0.35, size: 1.1, detail: 0.5, rough: 1.7 }), floor: glow("slab", { color: "#c9bfae", macro: 0.2 }), tile: glow("tilewhite", { color: "#e9dfc9", macro: 0.25 }), tile2: glow("tilewhite", { color: "#cfd6d8", macro: 0.25 }), stone: glow("granite", { color: "#c3b3a4", macro: 0.3, size: 1.2, detail: 0.5, rough: 1.4 }), ceil: glow("plaster", { color: "#e6e2d8", macro: 0.2 }),
      bort: ["#a59d95", "#b59f90", "#87837f", "#c0b8ac"].map((c) => TX.mat("granite", { color: c, macro: 0.35, snow: 0.9, size: 1.2, detail: 0.6 })), cap: TX.mat("granite", { color: "#d2cbc0", macro: 0.2, snow: 1 }), sill: TX.mat("granite", { color: "#cfc6b8", macro: 0.3, wet: true, snow: 0.25 }), yellow: std({ color: "#c99b1c", roughness: 0.85 }),
      steel: std({ color: "#b9bec3", roughness: 0.28, metalness: 0.9, envMap, envMapIntensity: 1 }), dark: std({ color: "#26282c", roughness: 0.42, metalness: 0.45, envMap, envMapIntensity: 0.6 }), roof: TX.mat("seam", { color: "#4a4e54", snow: 1, macro: 0.2 }), soffit: std({ color: "#d9d5cc", roughness: 0.85 }),
      glass: new THREE.MeshStandardMaterial({ color: "#a9c4c6", transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, envMap, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false }),
      lampM: lamp(std({ color: "#fff8ea", emissive: "#fff0d2" }), 1.5, 2.1), red: lamp(std({ color: "#c81e18", emissive: "#e01810", roughness: 0.4 }), 0.75, 2.2), end: lamp(std({ map: end, emissiveMap: end, emissive: "#ffffff", roughness: 0.5 }), 0.5, 0.62), blue: lamp(std({ map: blue, emissiveMap: blue, emissive: "#ffffff", roughness: 0.4 }), 0.12, 0.34),
    });
  };
  // свой сборщик для ямы: у точек есть цвет (сколько неба видно) и свет ламп
  function pit(bat, q) {
    const { len, W } = q, h = W / 2, zE = len + q.deep, m = mats(), get = (mat) => bat.get(mat) || bat.set(mat, { p: [], n: [], c: [], u: [] }).get(mat), wm = q.st ? [m.tile, m.stone, m.tile2][Math.floor(q.h * 97) % 3] : [m.tile2, m.tile, m.stone, m.tile][Math.floor(q.h * 97) % 4];
    const day = (y, z) => (z > len + 0.05 ? 0.1 : Math.exp(Math.min(0, y) * 0.42) * (1 - 0.35 * sm(len - 2.5, len, z) * sm(0, -2, y))), warm = (y, z) => 0.62 * sm(len - 4.6, len + 1.2, z) * sm(0.2, -1.6, y);
    const V = (b, x, y, z, nx, ny, nz, sh = 1) => { const [wx, wz] = q.at(z, x), d = day(y, z), w = warm(y, z) * sh, k = (d + 0.1) * sh; b.p.push(wx, y, wz); b.n.push(nx * q.uz + nz * q.ux, ny, -nx * q.ux + nz * q.uz); b.c.push(k, k * 0.985, k * 0.95, w / k); b.u.push(x + z, y); };
    // сторону обхода выбираем по нормали: лицом к тому, кто смотрит. sh — своя тень у каждого угла
    const quad = (mat, P, n, sh) => { const b = get(mat), [a, c, d] = P, e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], f = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2]; for (const i of f > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) V(b, ...P[i], ...n, sh ? sh[i] : 1); };
    // сетка: чтобы свет плавно гас в глубину
    const grid = (mat, f, nu, nv, n) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) quad(mat, [f(i / nu, j / nv), f((i + 1) / nu, j / nv), f((i + 1) / nu, (j + 1) / nv), f(i / nu, (j + 1) / nv)], n); };
    // ступени с площадкой посередине у длинных
    const mid = len > 7.2 ? 13 : 99; let y = 0, z = 0, k = 0; const last = [];
    while (y > -DEEP + 0.01) { const d = k === mid ? 1.25 : RUN, y1 = Math.max(-DEEP, y - RISE); quad(m.step, [[-h, y1, z], [h, y1, z], [h, y, z], [-h, y, z]], [0, 0, 1]); quad(m.step, [[-h, y1, z], [-h, y1, z + d - 0.035], [h, y1, z + d - 0.035], [h, y1, z]], [0, 1, 0], [0.62, 1, 1, 0.62]); quad(m.step, [[-h, y1, z + d - 0.035], [-h, y1, z + d], [h, y1, z + d], [h, y1, z + d - 0.035]], [0, 1, 0], [0.5, 0.42, 0.42, 0.5]); last.push([y1, z, d]); y = y1; z += d; k++; }
    if (z < zE) grid(m.floor, (a, b) => [-h + W * b, -DEEP, z + (zE - z) * a], 5, 1, [0, 1, 0]);
    for (const s of [-1, 1]) { const n = [-s, 0, 0], o = (a, b) => (s < 0 ? [a, b] : [1 - a, b]); grid(wm, (a, b) => { const [t, v] = o(a, b); return [s * h, -DEEP + (DEEP + 0.02) * v, len * t]; }, 7, 4, n); if (zE > len + 0.5) grid(wm, (a, b) => { const [t, v] = o(a, b); return [s * h, -DEEP + (DEEP - 0.2) * v, len + (zE - len) * t]; }, 6, 2, n); }
    // перекрытие: торец с вывеской, наклонный потолок, дальше ровный
    const yL = -0.42, yC = -1.02, z1 = Math.min(zE, len + 2.6); quad(m.ceil, [[h, yL, len], [-h, yL, len], [-h, 0.02, len], [h, 0.02, len]].reverse(), [0, 0, -1]);
    grid(m.ceil, (a, b) => [-h + W * a, yL + (yC - yL) * b, len + (z1 - len) * b], 1, 3, [0, -1, 0]); if (zE > z1) grid(m.ceil, (a, b) => [-h + W * a, yC, z1 + (zE - z1) * b], 1, 4, [0, -1, 0]);
    return { last, wm, zE, yC, z1 };
  }
  // место для стелы и знака: свободный тротуар рядом с верхней ступенью
  const spot = (q, out, back) => { const h = q.W / 2 + WALL; for (const [e, s] of [[h + out, back], [-h - out, back], [h + out, back + 1.6], [-h - out, back + 1.6], [h + out, 2.6], [-h - out, 2.6]]) { const [x, z] = q.at(s, e), t = G.tileAt(x, z); if (t && !t.onRoad(x, z, 0.35) && !G.buildingAt(x, z, 0.35) && !G.wet?.(x, z)) return [x, z]; } return null; };
  function decorate(t, grp, own) {
    const L = t.down || []; if (!L.length && !t.mdoors?.length) return; const m = mats(), root = new THREE.Group(), bat = new Map(), B = batcher(THREE), { box, cyl } = B, tex = [];
    // надписи квартала на одном листе
    const text = (w, h, f) => { const r = { w, h, f }; tex.push(r); return r; }, wait = [];
    // стела: тёмная плита, красная «М» и названия станций с двух сторон
    const stele = (q, s0, dir) => {
        B.at(s0[0], 0, s0[1], 0, dir, 0); box(m.cap, 1.02, 0.16, 0.42, 0, 0.06, 0); box(m.dark, 0.86, 4.5, 0.2, 0, 2.35, 0); box(m.steel, 0.02, 4.5, 0.205, 0.43, 2.35, 0); box(m.steel, 0.02, 4.5, 0.205, -0.43, 2.35, 0);
        for (const s of [-1, 1]) { const g = letter.clone().scale(0.66, 0.66, 0.05); B.put(m.red, g, 0, 4.1, s * 0.1 + (s < 0 ? 0 : 0), 0, s < 0 ? Math.PI : 0, 0); }
        const pan = text(384, 960, (g, x, y, w, hh) => { g.fillStyle = "#26282c"; g.fillRect(x, y, w, hh); g.textAlign = "left"; g.textBaseline = "alphabetic"; let yy = y + 70; for (const nm of q.st.names) { g.fillStyle = q.st.col; g.fillRect(x + 26, yy - 38, 14, 46); g.fillStyle = "#f7f6f2"; const W2 = nm.split(" "), lines = []; let line = ""; let px = 50; for (const v of W2) if (v.length > 11) px = Math.min(px, (50 * 11.5) / v.length); g.font = `700 ${px}px ${FONT}`; for (const v of W2) { const n2 = line ? line + " " + v : v; if (g.measureText(n2).width > w - 74 && line) { lines.push(line); line = v; } else line = n2; } lines.push(line); for (const l of lines) { g.fillText(l, x + 54, yy, w - 66); yy += px * 1.12; } yy += 34; } g.fillStyle = "#aeb4ba"; g.font = `400 34px ${FONT}`; g.fillText("Вход", x + 54, y + hh - 46); g.beginPath(); g.moveTo(x + w - 74, y + hh - 92); g.lineTo(x + w - 58, y + hh - 92); g.lineTo(x + w - 58, y + hh - 62); g.lineTo(x + w - 42, y + hh - 62); g.lineTo(x + w - 66, y + hh - 32); g.lineTo(x + w - 90, y + hh - 62); g.lineTo(x + w - 74, y + hh - 62); g.fill(); });
        for (const s of [-1, 1]) wait.push([pan, { x: s0[0], z: s0[1], a: dir + (s < 0 ? 0 : Math.PI) }, 0, 2.62, -0.103, 0.8, 2]);
        if (!q.solid) { q.solid = 1; const c = Math.cos(dir), s = Math.sin(dir), o = { h: 4.6, mh: 0, rh: 0, street: 1 }; for (const [a, b, d, e] of [[-0.45, -0.14, 0.45, -0.14], [0.45, -0.14, 0.45, 0.14], [0.45, 0.14, -0.45, 0.14], [-0.45, 0.14, -0.45, -0.14]]) G.addSeg(s0[0] + a * c + b * s, s0[1] - a * s + b * c, s0[0] + d * c + e * s, s0[1] - d * s + e * c, o); }
    };
    for (const q of L) {
      const { len, W } = q, h = W / 2, P = pit(bat, q), bort = m.bort[Math.floor(q.h * 53) % 4], F = () => B.at(q.x, 0, q.z, 0, q.a, 0); G.touch?.(q.x, q.z);
      F(); box(m.sill, W + WALL * 2, 0.3, 0.42, 0, -0.068, -0.21); for (const s of [0, 1]) { const st = P.last[s ? P.last.length - 1 : 0]; if (!s) box(m.yellow, W - 0.1, 0.012, 0.07, 0, st[0] + 0.004, st[1] + st[2] - 0.05); }
      // поручни: вдоль обеих стен, у широких ещё и посередине
      const yE = -Math.min(DEEP, (len / RUN) * RISE * (len > 7.2 ? 0.87 : 1)) + 0.92; for (const e of W > 4.4 ? [-h + 0.09, 0, h - 0.09] : [-h + 0.09, h - 0.09]) { B.beam(m.steel, [e, 0.93, -0.18], [e, 0.93, 0.05], 0.024, 7); B.beam(m.steel, [e, 0.93, 0.05], [e, yE, len], 0.024, 7); B.beam(m.steel, [e, 0.06, -0.18], [e, 0.93, -0.18], 0.024, 7); if (!e) for (let s = 1.6; s < len; s += 1.6) { const yy = 0.93 + ((yE - 0.93) * s) / len; B.beam(m.steel, [0, yy - 0.95, s], [0, yy, s], 0.02, 6); } }
      if (q.kind === 0) { // гранитный борт с крышкой
        for (const s of [-1, 1]) { box(bort, WALL, 1.28, len + WALL + 0.12, s * (h + WALL / 2), 0.34, (len + WALL - 0.12) / 2); box(m.cap, WALL + 0.09, 0.09, len + WALL + 0.21, s * (h + WALL / 2), 1.02, (len + WALL - 0.165) / 2); } box(bort, W, 1.28, WALL, 0, 0.34, len + WALL / 2); box(m.cap, W, 0.09, WALL + 0.09, 0, 1.02, len + WALL / 2 + 0.02);
      } else { // цоколь, стойки и стекло; у павильона ещё крыша
        const top = q.kind === 2 ? 2.72 : 1.06, base = 0.26, n = Math.max(3, Math.round(len / 1.5)), post = q.kind === 2 ? m.dark : m.steel, z0 = q.kind === 2 ? -1.1 : 0;
        for (const s of [-1, 1]) { box(bort, WALL, 0.3 + base, len + WALL - z0 + 0.05, s * (h + WALL / 2), (base - 0.3) / 2, (len + WALL + z0) / 2); const x = s * (h + WALL / 2), lz = len + WALL / 2; for (let k = 0; k <= n; k++) box(post, 0.05, top - base, 0.07, x, (top + base) / 2, z0 + ((lz - z0) * k) / n); for (let k = 0; k < n; k++) box(m.glass, 0.014, top - base - 0.16, (lz - z0) / n - 0.08, x, (top + base) / 2 + 0.02, z0 + ((lz - z0) * (k + 0.5)) / n); box(post, 0.07, 0.05, lz - z0 + 0.07, x, top, (lz + z0) / 2); }
        box(bort, W, 0.3 + base, WALL, 0, (base - 0.3) / 2, len + WALL / 2); const kx = Math.max(2, Math.round(W / 1.4)); for (let k = 1; k < kx; k++) box(post, 0.05, top - base, 0.05, -h + (W * k) / kx, (top + base) / 2, len + WALL / 2); for (let k = 0; k < kx; k++) box(m.glass, W / kx - 0.07, top - base - 0.16, 0.014, -h + (W * (k + 0.5)) / kx, (top + base) / 2 + 0.02, len + WALL / 2); box(post, W + WALL, 0.05, 0.07, 0, top, len + WALL / 2);
        if (q.kind === 2) { const zR = (len + WALL - 1.75) / 2 + 0.1, lR = len + 2.35; box(m.dark, W + 1.1, 0.34, lR, 0, top + 0.19, zR); box(m.roof, W + 1.02, 0.04, lR - 0.08, 0, top + 0.37, zR); box(m.soffit, W + 0.9, 0.03, lR - 0.2, 0, top + 0.012, zR); for (const s of [-1, 1]) box(m.lampM, 0.09, 0.02, lR - 1.2, s * (h * 0.55), top - 0.008, zR); }
      }
      // под землёй: лампы, торец
      if (q.deep > 3) { for (let s = P.z1 - 0.6; s < P.zE - 0.5; s += 2.5) for (const e of W > 4 ? [-h * 0.5, h * 0.5] : [0]) box(m.lampM, 0.26, 0.05, 1.35, e, P.yC - 0.02, s); const g = new THREE.PlaneGeometry(W, DEEP + P.yC), u = g.attributes.uv, a = q.st ? 0 : 0.5; for (let i = 0; i < 4; i++) u.setXY(i, a + 0.5 * (q.st ? 0.5 + (u.getX(i) - 0.5) * Math.min(1, W / 4.2) : 0.5 + (u.getX(i) - 0.5) * Math.min(1, W / 4.2)), u.getY(i)); B.put(m.end, g, 0, (-DEEP + P.yC) / 2, P.zE - 0.01, 0, Math.PI, 0); }
      // надпись над спуском
      const name = q.st ? q.st.names.slice(0, 2).join(" · ") : street(q), sw = Math.min(W - 0.1, 5.2);
      const strip = text(1024, Math.round((1024 * 0.4) / sw), (g, x, y, w, hh) => { g.fillStyle = "#1d1f23"; g.fillRect(x, y, w, hh); g.textBaseline = "middle"; const c = y + hh * 0.53; let left = x + hh * 0.3; if (q.st) { g.fillStyle = "#e0251c"; g.font = `900 ${hh * 0.82}px ${FONT}`; g.textAlign = "left"; g.fillText("М", left, c); left += g.measureText("М").width + hh * 0.28; g.fillStyle = q.st.col; g.beginPath(); g.arc(left + hh * 0.16, c - hh * 0.02, hh * 0.17, 0, 7); g.fill(); left += hh * 0.52; } g.fillStyle = "#f6f5f1"; g.font = `700 ${hh * 0.56}px ${FONT}`; g.textAlign = q.st ? "left" : "center"; const s = q.st ? name : "Переход" + (name ? " · " + name : ""); g.fillText(s, q.st ? left : x + w / 2, c, w - (q.st ? left - x : 0) - hh * 0.35); });
      if (q.kind === 2) wait.push([strip, q, 0, 2.91, -1.27, sw, 0.3 * (sw / sw)]); else wait.push([strip, q, 0, -0.2, len - 0.012, sw, 0.4]);
      // стела метро или синий знак перехода
      const s0 = q.st ? spot(q, 0.75, -0.25) : spot(q, 0.35, 0.1);
      if (s0 && q.st) {
        stele(q, s0, q.a);
      } else if (s0) { B.at(s0[0], 0, s0[1], 0, q.a, 0); cyl(m.steel, 0.03, 0.03, 2.9, 0, 1.45, 0, 0, 0, 0, 8); box(m.dark, 0.72, 0.72, 0.03, 0, 2.62, -0.03); B.put(m.blue, new THREE.PlaneGeometry(0.7, 0.7), 0, 2.62, -0.047, 0, Math.PI, 0); B.put(m.blue, new THREE.PlaneGeometry(0.7, 0.7), 0, 2.62, -0.013); }
    }
    // дверь метро в доме: сами двери и вывеску ставят signs.js и stucco.js
    for (const d of t.mdoors || []) { let s0 = null; for (const [e, o] of [[3.3, 1.5], [-3.3, 1.5], [3.3, 2.6], [-3.3, 2.6], [4.4, 2], [-4.4, 2], [2.4, 3.4], [-2.4, 3.4]]) { const x = d.fx + d.nz * e + d.nx * o, z = d.fz - d.nx * e + d.nz * o, tt = G.tileAt(x, z); if (tt && !tt.onRoad(x, z, 0.35) && !G.buildingAt(x, z, 0.4) && !G.pitAt?.(x, z, 0.5)) { s0 = [x, z]; break; } } if (s0) stele(d, s0, Math.atan2(-d.nx, -d.nz)); }
    if (tex.length) { // раскладываем надписи по полкам одного листа
      let X = 0, Y = 0, R = 0; for (const r of [...tex].sort((a, b) => b.h - a.h)) { if (X + r.w > 1024) { X = 0; Y += R + 4; R = 0; } r.x = X; r.y = Y; X += r.w + 4; R = Math.max(R, r.h); } const H = Y + R, map = canvasTex(THREE, 1024, H, (g) => { g.fillStyle = "#1d1f23"; g.fillRect(0, 0, 1024, H); for (const r of tex) { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); r.f(g, r.x, r.y, r.w, r.h); g.restore(); } }), mat = lamp(std({ map, emissiveMap: map, emissive: "#ffffff", roughness: 0.45 }), 0.3, 0.95); own.push(map, mat, { dispose() { const i = lit.findIndex((l) => l[0] === mat); if (i >= 0) lit.splice(i, 1); } });
      for (const [r, q, x, y, z, w, h] of wait) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (r.x + 1 + u.getX(i) * (r.w - 2)) / 1024, 1 - (r.y + 1 + (1 - u.getY(i)) * (r.h - 2)) / H); B.at(q.x, 0, q.z, 0, q.a, 0); B.put(mat, g, x, y, z, 0, Math.PI, 0); }
    }
    B.flush(root, own);
    for (const [mat, b] of bat) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 4)); g.computeBoundingSphere(); const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; root.add(o); own.push(g); }
    root.name = "under"; grp.add(root); groups.set(t.i + "," + t.j, [root, L]); ver++; own.push({ dispose() { if (groups.get(t.i + "," + t.j)?.[0] === root) { groups.delete(t.i + "," + t.j); ver++; } } });
  }
  let was = -1, wx = 1e9, wz = 1e9, night0 = -1;
  // вода лежит плоскостью под всем городом: в ближних ямах её убираем
  function update(P, night) {
    if (Math.abs(night - night0) > 0.02) { night0 = night; for (const [m, a, b] of lit) m.emissiveIntensity = a + (b - a) * night; }
    if (Math.hypot(P.x - wx, P.z - wz) < 6 && was === ver) return; wx = P.x; wz = P.z; was = ver; const near = [];
    for (const [root, L] of groups.values()) for (const q of L) near.push([Math.hypot(q.x - P.x, q.z - P.z), q, root]); const show = new Set(near.filter((v) => v[0] < 230).map((v) => v[2])); for (const [root, L] of groups.values()) if (L.length) root.visible = show.has(root);
    near.sort((a, b) => a[0] - b[0]); const A = TX.U.uPitA.value, B = TX.U.uPitB.value; for (let k = 0; k < A.length; k++) { const q = near[k]?.[1]; if (q) { A[k].set(q.x, q.z, q.ux, q.uz); B[k].set(-0.02, q.len + q.deep + 0.05, q.W / 2 + 0.02, 0); } else B[k].set(1, 0, 0, 0); }
  }
  const street = (q) => { if (q.street != null) return q.street; const e = G.nearestEdge(q.x, q.z, (r) => r.cl <= 7 && r.name, 60); return (q.street = e ? G.STR[e.e.name] || "" : ""); };
  return { decorate, update, groups, street, get lit() { return lit; } };
}
