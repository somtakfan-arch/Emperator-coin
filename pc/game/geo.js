// Настоящая Москва из OpenStreetMap: загрузка и разбор данных карты, столкновения, граф дорог, адреса.
// Данные лежат в map/: index.txt (районы, станции, места для точек, строки), graph.txt (дороги для машин и людей),
// addr.txt (адреса домов) и s_I_J.txt — куски 1,6×1,6 км, внутри тайлы по 200 м. Всё сжато gzip и записано в base64.
// Координаты: метры от Красной площади, x на восток, z на юг.

import { loadStreet } from "./street.js";
import { loadUnder } from "./under.js";
import { iconFix } from "./iconic.js";
const GZ = typeof DecompressionStream !== "undefined";
// файлы карты лежат как gzip в base64 (.txt), так их отдаёт любой хостинг
export async function fetchGz(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("map " + url + " " + res.status);
  if (!GZ) throw new Error("нет DecompressionStream");
  const b64 = (await res.text()).trim();
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const ds = new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"));
  return await new Response(ds).arrayBuffer();
}

// ───────── уточнения к домам (tools/map/fix.py) ─────────
// Части дома берут стиль и краску у своего дома, навесы стоят на столбах, у крепостей зубцы; плюс колонны и купола, которых в карте не было
export const KIND = { canopy: 1, stand: 2, plain: 3, site: 4, glass: 5, skip: 6, wall: 7, domes: 8 };
const FIX = new Map(), MINI = new Map(), FAR = [], fixKey = (i, j) => (i + 40000) * 80000 + j + 40000;
export async function loadFix(url, T) {
  const res = await fetch(url); if (!res.ok) return; const dv = new DataView(await res.arrayBuffer()); let o = 0; const u8 = () => dv.getUint8(o++), c3 = () => [u8(), u8(), u8()], up = () => { const v = u8(); return v ? (v / 256) * Math.PI * 2 : null; };
  for (let n = dv.getUint32(0, true), k = (o = 4, 0); k < n; k++) {
    const f = { x: dv.getInt32(o, true) / 10, z: dv.getInt32(o + 4, true) / 10, h: dv.getUint16(o + 8, true) / 10, mh: dv.getUint16(o + 10, true) / 10 }; o += 12; f.w = u8() / 2; f.d = u8() / 2; f.kind = u8(); f.up = up(); f.mat = u8(); f.st = u8(); f.wall = c3(); f.roof = c3(); f.fh = u8() / 10; f.rh = dv.getUint16(o, true); o += 2;
    const q = fixKey(Math.floor(f.x / 4), Math.floor(f.z / 4)); let l = FIX.get(q); if (!l) FIX.set(q, (l = [])); l.push(f);
  }
  for (let m = dv.getUint32(o, true), k = (o += 4, 0); k < m; k++) {
    const x = dv.getInt32(o, true) / 10, z = dv.getInt32(o + 4, true) / 10, b = { h: dv.getUint16(o + 8, true) / 10, mh: dv.getUint16(o + 10, true) / 10, rs: dv.getUint8(o + 12), rh: dv.getUint16(o + 13, true) / 10 }; o += 15; b.kind = u8(); b.up = up(); b.mat = u8(); b.st = u8(); b.wall = c3(); b.roof = c3();
    const n = u8(), far = u8(), fh = u8() / 10 || 3.2, R = new Float32Array(n * 2); for (let q = 0; q < n * 2; q++) { if (far) { R[q] = dv.getInt16(o, true) / 10; o += 2; } else R[q] = dv.getInt8(o++) / 20; R[q] += q & 1 ? z : x; }
    Object.assign(b, { rings: [R], flags: 2, fh, lv: 0, street: 0, house: 0, name: 0, mini: true }); const key = Math.floor(x / T) + "," + Math.floor(z / T); let l = MINI.get(key); if (!l) MINI.set(key, (l = [])); l.push(b);
  }
  for (let m = dv.getUint32(o, true), k = (o += 4, 0); k < m; k++) { // высокие дома для дальнего вида
    const x = dv.getInt32(o, true) / 10, z = dv.getInt32(o + 4, true) / 10, b = { h: dv.getUint16(o + 8, true) / 10, mh: dv.getUint16(o + 10, true) / 10, rs: dv.getUint8(o + 12), rh: dv.getUint16(o + 13, true) / 10 }; o += 15; b.kind = u8(); b.up = up(); b.mat = u8(); b.st = u8(); b.wall = c3(); b.roof = c3(); b.fh = u8() / 10; b.flags = u8(); b.lv = u8();
    const n = u8(), R = new Float32Array(n * 2); for (let q = 0; q < n * 2; q++) { R[q] = dv.getInt16(o, true) / 10 + (q & 1 ? z : x); o += 2; } b.rings = [R]; box(b); FAR.push(b);
  }
}
// ───────── недостающие куски домов (tools/map/rest.py) ─────────
// У части домов на карте расписана одна башенка или крыло, а сам дом только контуром. Контур минус части — это остальной дом
let REST = null;
async function loadRest(url) {
  const res = await fetch(url); if (!res.ok) return; REST = await res.json();
  for (const [n, st, wall, roof, fh] of REST.far) for (const g of REST.rest[n][4]) { const b = { rings: ringsOf(REST.rest[n], g), h: REST.rest[n][2] / 10, mh: 0, st, flags: 2, rs: 0, rh: 0, wall, roof, fh: fh / 10, kind: 0, up: null, mat: 0 }; b.lv = Math.round(b.h / b.fh); box(b); FAR.push(b); }
}
const ringsOf = (e, g) => g.map((r) => Float32Array.from(r, (v, q) => (v + e[q & 1]) / 100));
function addRest(t) {
  const add = []; for (const b of t.b) {
    const X = b.cx * 100, Z = b.cz * 100, at = (e) => Math.abs(e[0] - X) < 3 && Math.abs(e[1] - Z) < 3, low = (e) => at(e) && Math.abs(e[2] - b.mh * 10) < 1;
    if ((b.flags & 3) === 1) { const e = REST.rest.find(at); if (e) for (const g of e[4]) add.push({ ...b, rings: ringsOf(e, g), h: e[2] / 10, h0: e[2] / 10, mh: 0, flags: 2 | (b.flags & 4), rs: e[3] ? b.rs : 0, rh: e[3] ? b.rh : 0, lv: Math.max(1, Math.round(e[2] / 10 / (b.fh || 3.3))), street: 0, house: 0, name: 0, rest: true }); }
    else if (b.flags & 2) { if (REST.hide.some(low)) b.flags |= 1; else { const e = REST.lift.find(low); if (e) b.mh = e[3] / 10; } }
  }
  for (const b of add) { box(b); b.tile = t; b.idx = t.b.length; t.b.push(b); }
}
// под землёй, а карта поднимала их над площадями и дворами: торговый центр под Манежной, гаражи, бункеры. Середина рамки, метры
const SUNK = [[-181.5, -420], [-1757.2, 2681.2], [2534.1, -3560.3], [5574.6, -3910.5], [-6666.2, -5267.5], [2117.4, -3859.9], [1772.9, -4713.6], [-6598.6, -521.3], [-1094.5, -4975.9], [-1710.3, 2542.2], [5537.5, -6059.1], [5558.3, -5997.7], [-6586.4, -4591.1]];
function applyFix(t) {
  if (t.b.some((b) => SUNK.some(([x, z]) => Math.abs((b.box[0] + b.box[2]) / 2 - x) < 0.4 && Math.abs((b.box[1] + b.box[3]) / 2 - z) < 0.4))) { t.b = t.b.filter((b) => !SUNK.some(([x, z]) => Math.abs((b.box[0] + b.box[2]) / 2 - x) < 0.4 && Math.abs((b.box[1] + b.box[3]) / 2 - z) < 0.4)); t.b.forEach((b, i) => (b.idx = i)); }
  for (const b of t.b) {
    const x = (b.box[0] + b.box[2]) / 2, z = (b.box[1] + b.box[3]) / 2, w = b.box[2] - b.box[0], d = b.box[3] - b.box[1], i = Math.floor(x / 4), j = Math.floor(z / 4); let f = null, best = 1e9;
    for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const q of FIX.get(fixKey(i + a, j + c)) || []) { const e = Math.abs(q.x - x) + Math.abs(q.z - z); if (e > 0.5 || Math.abs(Math.min(127, w) - q.w) > 0.6 || Math.abs(Math.min(127, d) - q.d) > 0.6) continue; const s = e + Math.abs(q.h - b.h0) + Math.abs(q.mh - b.mh); if (s < best && s < 1) { best = s; f = q; } }
    if (!f) continue; b.kind = f.kind; b.up = f.up; b.mat = f.mat; b.st = f.st; b.wall = f.wall; b.roof = f.roof; if (f.fh) b.fh = f.fh; if (f.rh < 65535) b.rh = f.rh / 10; if (f.kind === KIND.skip) b.flags |= 1; if (f.st === 23) b.flags |= 4;
  }
  // невысокий «дом-стройка» в центре на деле стоит на реставрации, под полотном
  for (const b of t.b) if (b.st === 21 && b.h <= 24 && b.mh < 0.2 && b.rings[0][0] ** 2 + b.rings[0][1] ** 2 < 2700 ** 2) b.st = 28;
  if (REST) addRest(t);
  for (const b of MINI.get(t.i + "," + t.j) || []) { box(b); if (b.st === 23 || ((b.rs === 5 || b.rs === 4) && b.st === 20)) b.flags |= 4; b.tile = t; b.idx = t.b.length; t.b.push(b); }
  iconFix(t);
}
function box(b) {
  const R = b.rings[0]; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, sx = 0, sz = 0;
  for (let q = 0; q < R.length; q += 2) { const x = R[q], z = R[q + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; sx += x; sz += z; }
  b.box = [x0, z0, x1, z1]; b.cx = sx / (R.length / 2); b.cz = sz / (R.length / 2);
}

// ───────── разбор тайла ─────────
function readTile(dv, o, i, j, T) {
  const cx = (i + 0.5) * T, cz = (j + 0.5) * T;
  const u8 = () => dv.getUint8(o++);
  const u16 = () => { const v = dv.getUint16(o, true); o += 2; return v; };
  const u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; };
  const pts = () => {
    const n = u16(), a = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) { a[k * 2] = cx + dv.getInt16(o, true) / 10; a[k * 2 + 1] = cz + dv.getInt16(o + 2, true) / 10; o += 4; }
    return a;
  };
  const t = { i, j, cx, cz, b: [], r: [], a: [], rail: [], bar: [], tree: [], lamp: [], sig: [] };
  let n = u16();
  for (let k = 0; k < n; k++) {
    const nr = u8(), rings = [];
    for (let q = 0; q < nr; q++) rings.push(pts());
    const b = { rings, h: u16() / 10, mh: u16() / 10, st: u8(), flags: u8(), rs: u8(), rh: u16() / 10 }; b.h0 = b.h;
    b.wall = [u8(), u8(), u8()]; b.roof = [u8(), u8(), u8()]; b.fh = u8() / 10; b.lv = u8();
    // высота по этажам, крыша скатная: этажи считаются до карниза, а крыша стоит сверху, а не вместо них
    if (b.rs && b.rh && b.lv && Math.abs(b.h - (b.lv * 3.1 + (b.lv > 1 ? 0.6 : 0.2))) < 0.07) { const w = b.h - b.mh; b.rh = Math.min(b.rh, 3.4, w * 0.45); b.fh = Math.max(2.6, w / b.lv); b.h += b.rh; }
    b.street = u32(); b.house = u32(); b.name = u32();
    box(b);
    b.tile = t; b.idx = k;
    t.b.push(b);
  }
  n = u16();
  for (let k = 0; k < n; k++) { const r = { cl: u8(), w: u8() / 4, flags: u8(), lanes: u8(), name: u32() }; r.pts = pts(); t.r.push(r); }
  n = u16();
  for (let k = 0; k < n; k++) { const kind = u8(), nr = u8(), rings = []; for (let q = 0; q < nr; q++) rings.push(pts()); t.a.push({ k: kind, rings }); }
  n = u16();
  for (let k = 0; k < n; k++) { const kind = u8(); t.rail.push({ k: kind, pts: pts() }); }
  n = u16();
  for (let k = 0; k < n; k++) { const kind = u8(), h = u8() / 10; const P = pts(); let L = 0; for (let q = 2; q < P.length; q += 2) L += Math.hypot(P[q] - P[q - 2], P[q + 1] - P[q - 1]);
    // короткая стенка без высоты на карте — это борт перехода, лестницы или въезда: низкая и каменная, а не кирпичный забор
    t.bar.push(kind === 1 && h === 2.2 && L < 30 ? { k: 3, h: 1.1, pts: P, low: 1 } : { k: kind, h, pts: P }); }
  n = u16();
  for (let k = 0; k < n; k++) { t.tree.push([cx + dv.getInt16(o, true) / 10, cz + dv.getInt16(o + 2, true) / 10, dv.getUint8(o + 4)]); o += 5; }
  n = u16();
  for (let k = 0; k < n; k++) { t.lamp.push([cx + dv.getInt16(o, true) / 10, cz + dv.getInt16(o + 2, true) / 10]); o += 4; }
  n = u16();
  for (let k = 0; k < n; k++) { t.sig.push([cx + dv.getInt16(o, true) / 10, cz + dv.getInt16(o + 2, true) / 10]); o += 4; }
  return tidy(t);
}
// дерево не растёт в пруду, на дороге и в доме, фонарь стоит у края дороги, а не на полосе
const boxOf = (P, m = 0) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let q = 0; q < P.length; q += 2) { a = Math.min(a, P[q]); c = Math.max(c, P[q]); b = Math.min(b, P[q + 1]); d = Math.max(d, P[q + 1]); } return [a - m, b - m, c + m, d + m]; };
const inBox = (B, x, z) => x > B[0] && z > B[1] && x < B[2] && z < B[3];
// ближайшая точка оси дороги: [расстояние, x, z, вдоль x, вдоль z]
function toAxis(P, x, z) {
  let best = [1e9, 0, 0, 1, 0]; for (let q = 2; q < P.length; q += 2) { const ax = P[q - 2], az = P[q - 1], dx = P[q] - ax, dz = P[q + 1] - az, l = dx * dx + dz * dz; if (l < 1e-4) continue; const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz); if (d < best[0]) { const k = Math.sqrt(l); best = [d, px, pz, dx / k, dz / k]; } }
  return best;
}
function tidy(t) {
  applyFix(t);
  const W = t.a.filter((a) => a.k === 1).map((a) => [boxOf(a.rings[0]), a.rings]), R = t.r.filter((r) => r.cl <= 9 && !(r.flags & 4)).map((r) => [boxOf(r.pts, r.w / 2 + 1), r]), B = t.b.filter((b) => b.kind !== KIND.canopy && !(b.mh > 2.2)).map((b) => [boxOf(b.rings[0], 0.6), b.rings]);
  const wet = (x, z) => W.some(([b, g]) => inBox(b, x, z) && inPoly(g, x, z)), road = (x, z, m) => { for (const [b, r] of R) if (inBox(b, x, z)) { const a = toAxis(r.pts, x, z); if (a[0] < r.w / 2 + m) return [a, r]; } return null; };
  t.tree = t.tree.filter(([x, z]) => !wet(x, z) && !road(x, z, 0.35) && !B.some(([b, g]) => inBox(b, x, z) && inPoly(g, x, z)));
  // то же без временных массивов: спрашивают тысячи раз в секунду
  t.onRoad = (x, z, m = 0.2) => {
    for (let k = 0; k < R.length; k++) {
      const b = R[k][0]; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; const r = R[k][1], P = r.pts, w = r.w / 2 + m, w2 = w * w;
      for (let q = 2; q < P.length; q += 2) { const ax = P[q - 2], az = P[q - 1], dx = P[q] - ax, dz = P[q + 1] - az, l = dx * dx + dz * dz; if (l < 1e-4) continue; let u = ((x - ax) * dx + (z - az) * dz) / l; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = x - ax - dx * u, ez = z - az - dz * u; if (ex * ex + ez * ez < w2) return true; }
    }
    return false;
  };
  t.lamp = t.lamp.map((p) => { let [x, z] = p; for (let k = 0; k < 3; k++) { const h = road(x, z, 0.25); if (!h) return [x, z]; const [[d, px, pz, ux, uz], r] = h, s = (x - px) * -uz + (z - pz) * ux >= 0 ? 1 : -1, e = r.w / 2 + 0.7; x = px - uz * s * e; z = pz + ux * s * e; } return null; }).filter(Boolean);
  return t;
}

// точка внутри многоугольника (чётно-нечётно), кольцо — Float32Array [x, z, x, z ...]
export function inRing(R, x, z) {
  let c = false;
  for (let a = 0, b = R.length - 2; a < R.length; b = a, a += 2) {
    const ax = R[a], az = R[a + 1], bx = R[b], bz = R[b + 1];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c;
  }
  return c;
}
export function inPoly(rings, x, z) {
  if (!inRing(rings[0], x, z)) return false;
  for (let q = 1; q < rings.length; q++) if (inRing(rings[q], x, z)) return false;
  return true;
}
export const ringArea = (R) => { let s = 0; for (let a = 0, b = R.length - 2; a < R.length; b = a, a += 2) s += R[b] * R[a + 1] - R[a] * R[b + 1]; return s / 2; };

// столбы навеса: вдоль края через 6 м, у широких ещё и рядами внутри
export function postsOf(rings, ok) {
  const out = [], R = rings[0], n = R.length / 2, sg = ringArea(R) > 0 ? 1 : -1, put = (x, z) => { if (inPoly(rings, x, z) && ok(x, z) && !out.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.6)) out.push([x, z]); }; let best = [0, 1, 0];
  for (const P of rings) for (let q = 0, m = P.length / 2; q < m; q++) {
    const e = (q + 1) % m, ax = P[q * 2], az = P[q * 2 + 1], dx = P[e * 2] - ax, dz = P[e * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 0.6) continue; const ux = dx / l, uz = dz / l, k = Math.max(1, Math.round(l / 6)); if (P === R && l > best[0]) best = [l, ux, uz];
    for (const s of [1, -1]) for (let i = 0; i <= k; i++) { const a = Math.max(0.45, Math.min(l - 0.45, (i / k) * l)); put(ax + ux * a - uz * 0.45 * s, az + uz * a + ux * 0.45 * s); }
  }
  const [, ux, uz] = best, b = [1e9, 1e9, -1e9, -1e9]; for (let q = 0; q < n; q++) { const s = R[q * 2] * ux + R[q * 2 + 1] * uz, t = -R[q * 2] * uz + R[q * 2 + 1] * ux; b[0] = Math.min(b[0], s); b[2] = Math.max(b[2], s); b[1] = Math.min(b[1], t); b[3] = Math.max(b[3], t); }
  const edge = (x, z) => { let d = 1e9; for (const P of rings) d = Math.min(d, toAxis([...P, P[0], P[1]], x, z)[0]); return d; };
  if (b[3] - b[1] > 13 && b[2] - b[0] > 13) for (let s = b[0] + 7; s < b[2]; s += 8) for (let t = b[1] + 7; t < b[3]; t += 8) { const x = s * ux - t * uz, z = s * uz + t * ux; if (inPoly(rings, x, z) && edge(x, z) > 4.5) put(x, z); }
  return out.slice(0, 160);
}
export async function loadGeo(base) {
  const [idxBuf, graphBuf, addrBuf] = await Promise.all([fetchGz(base + "index.txt"), fetchGz(base + "graph.txt"), fetchGz(base + "addr.txt")]);
  const I = JSON.parse(new TextDecoder().decode(idxBuf));
  const T = I.tile, SUP = I.sup;
  const [, street, under] = await Promise.all([loadFix("/assets/fix.bin", T).catch((e) => console.warn("fix", e)), loadStreet("/assets/street.bin", T).catch((e) => console.warn("street", e)), loadUnder("/assets/under.json", T).catch((e) => console.warn("under", e)), loadRest("/assets/rest.json").catch((e) => console.warn("rest", e))]);
  const STR = I.strings;
  const quick = new Map(); // те же кварталы по числу вместо строки: спрашивают тысячи раз в секунду
  const G = { I, T, STR, under, pitAt: (x, z, m) => under?.pitAt(x, z, m) || null, far: FAR, tiles: new Map(), sups: new Map(), pending: new Map() };

  // ───────── районы: взвешенный Вороной ─────────
  G.districtIdx = (x, z) => {
    let best = 0, bd = 1e18;
    I.districts.forEach((d, k) => { const v = Math.hypot(x - d[1], z - d[2]) / d[3]; if (v < bd) { bd = v; best = k; } });
    return best;
  };

  // ───────── граф дорог ─────────
  {
    const dv = new DataView(graphBuf);
    let o = 0;
    const nn = dv.getUint32(o, true); o += 4;
    const nx = new Float32Array(nn), nz = new Float32Array(nn);
    for (let k = 0; k < nn; k++) { nx[k] = dv.getInt32(o, true) / 10; nz[k] = dv.getInt32(o + 4, true) / 10; o += 8; }
    const ne = dv.getUint32(o, true); o += 4;
    const edges = new Array(ne);
    const deg = new Uint16Array(nn);
    for (let k = 0; k < ne; k++) {
      const a = dv.getUint32(o, true), b = dv.getUint32(o + 4, true), cl = dv.getUint8(o + 8), fl = dv.getUint8(o + 9), w = dv.getUint8(o + 10) / 4, name = dv.getUint32(o + 12, true);
      const ni = dv.getUint16(o + 16, true); o += 18;
      const pts = new Float32Array((ni + 2) * 2);
      let px = nx[a], pz = nz[a];
      pts[0] = px; pts[1] = pz;
      for (let q = 0; q < ni; q++) { px += dv.getInt16(o, true) / 10; pz += dv.getInt16(o + 2, true) / 10; o += 4; pts[(q + 1) * 2] = px; pts[(q + 1) * 2 + 1] = pz; }
      pts[(ni + 1) * 2] = nx[b]; pts[(ni + 1) * 2 + 1] = nz[b];
      while (o % 4) o++;
      const lens = new Float32Array(ni + 2);
      for (let q = 1; q < ni + 2; q++) lens[q] = lens[q - 1] + Math.hypot(pts[q * 2] - pts[q * 2 - 2], pts[q * 2 + 1] - pts[q * 2 - 1]);
      edges[k] = { id: k, a, b, cl, oneway: !!(fl & 1), side: !!(fl & 2), w, name, pts, lens, len: lens[ni + 1] };
      deg[a]++; deg[b]++;
    }
    const adj = new Array(nn);
    for (let k = 0; k < nn; k++) adj[k] = [];
    for (const e of edges) { adj[e.a].push(e); if (e.b !== e.a) adj[e.b].push(e); }
    G.nx = nx; G.nz = nz; G.edges = edges; G.adj = adj;
    // сетка рёбер для поиска ближайшей дороги
    const CELL = 50, grid = new Map(), cellAt = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL); let stamp = 0;
    for (const e of edges) {
      const seen = new Set();
      for (let q = 0; q < e.pts.length; q += 2) {
        const key = cellAt(e.pts[q], e.pts[q + 1]);
        if (seen.has(key)) continue;
        seen.add(key);
        let l = grid.get(key); if (!l) grid.set(key, (l = [])); l.push(e);
      }
      // длинные отрезки без промежуточных точек: добавим середины
      for (let q = 2; q < e.pts.length; q += 2) {
        const L = Math.hypot(e.pts[q] - e.pts[q - 2], e.pts[q + 1] - e.pts[q - 1]);
        for (let s = CELL / 2; s < L; s += CELL / 2) {
          const t = s / L, x = e.pts[q - 2] + (e.pts[q] - e.pts[q - 2]) * t, z = e.pts[q - 1] + (e.pts[q + 1] - e.pts[q - 1]) * t;
          const key = cellAt(x, z);
          if (seen.has(key)) continue;
          seen.add(key);
          let l = grid.get(key); if (!l) grid.set(key, (l = [])); l.push(e);
        }
      }
    }
    G.edgesNear = (x, z, r, filter) => {
      const out = [], me = ++stamp, i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = grid.get(i * 65536 + j); if (l) for (const e of l) if (e.seen !== me) { e.seen = me; if (!filter || filter(e)) out.push(e); } }
      return out;
    };
  }
  // точка на ребре по расстоянию от начала: x, z, направление
  G.along = (e, s) => {
    const L = e.lens, P = e.pts;
    s = Math.max(0, Math.min(e.len, s));
    let q = 1;
    while (q < L.length - 1 && L[q] < s) q++;
    const seg = L[q] - L[q - 1] || 1, t = (s - L[q - 1]) / seg;
    const ax = P[q * 2 - 2], az = P[q * 2 - 1], bx = P[q * 2], bz = P[q * 2 + 1];
    const dx = (bx - ax) / seg, dz = (bz - az) / seg;
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx, dz };
  };
  // ближайшая точка на ребре
  G.project = (e, x, z) => {
    const P = e.pts;
    let best = 1e18, bs = 0;
    for (let q = 2; q < P.length; q += 2) {
      const ax = P[q - 2], az = P[q - 1], bx = P[q], bz = P[q + 1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; bs = e.lens[q / 2 - 1] + Math.sqrt(l2) * t; }
    }
    return { d: Math.sqrt(best), s: bs };
  };
  G.nearestEdge = (x, z, filter, r = 120) => {
    let best = null, bd = 1e9, bs = 0;
    for (const e of G.edgesNear(x, z, r, filter)) { const p = G.project(e, x, z); if (p.d < bd) { bd = p.d; best = e; bs = p.s; } }
    return best ? { e: best, s: bs, d: bd } : null;
  };
  G.nearestNode = (x, z, filter) => {
    const ne = G.nearestEdge(x, z, filter, 160);
    if (!ne) return -1;
    const e = ne.e;
    return ne.s < e.len / 2 ? e.a : e.b;
  };
  // путь по графу (A*), возвращает список точек
  G.path = (fromX, fromZ, toX, toZ, filter, maxNodes = 6000) => {
    const s = G.nearestNode(fromX, fromZ, filter), t = G.nearestNode(toX, toZ, filter);
    if (s < 0 || t < 0) return null;
    if (s === t) return [[toX, toZ]];
    const nx = G.nx, nz = G.nz;
    const h = (n) => Math.hypot(nx[n] - nx[t], nz[n] - nz[t]);
    const gS = new Map([[s, 0]]), from = new Map();
    const open = [[h(s), s]];
    let it = 0;
    while (open.length && it++ < maxNodes) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
      const [, n] = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (n === t) break;
      const g = gS.get(n);
      for (const e of G.adj[n]) {
        if (filter && !filter(e)) continue;
        const m = e.a === n ? e.b : e.a;
        const ng = g + e.len;
        if (ng < (gS.get(m) ?? 1e18)) { gS.set(m, ng); from.set(m, [n, e]); open.push([ng + h(m), m]); }
      }
    }
    if (!from.has(t)) return null;
    const pts = [];
    let n = t;
    while (n !== s) {
      const [p, e] = from.get(n);
      const P = e.pts, fwd = e.a === p;
      const seq = [];
      for (let q = 0; q < P.length; q += 2) seq.push([P[q], P[q + 1]]);
      if (!fwd) seq.reverse();
      seq.pop();
      pts.unshift(...seq);
      n = p;
    }
    pts.push([toX, toZ]);
    return pts;
  };

  // ───────── адреса ─────────
  {
    const dv = new DataView(addrBuf);
    const n = dv.getUint32(0, true);
    const A = new Array(n);
    for (let k = 0; k < n; k++) { const o = 4 + k * 16; A[k] = { street: STR[dv.getUint32(o, true)], house: STR[dv.getUint32(o + 4, true)], x: dv.getInt32(o + 8, true) / 10, z: dv.getInt32(o + 12, true) / 10 }; }
    G.addr = A;
  }
  const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  const STREET_WORDS = /\b(улица|ул|переулок|пер|проспект|пр-т|пр|бульвар|б-р|площадь|пл|набережная|наб|шоссе|ш|проезд|тупик|аллея|вал|линия|просек)\b/g;
  G.search = (q, limit = 20) => {
    q = norm(q);
    if (!q) return [];
    const m = /(\d+\S*)\s*$/.exec(q);
    const num = m ? m[1] : "";
    const words = norm(num ? q.slice(0, m.index) : q).replace(STREET_WORDS, " ").split(" ").filter((w) => w.length > 1);
    const out = [];
    for (const a of G.addr) {
      const st = norm(a.street);
      if (!words.every((w) => st.includes(w))) continue;
      const hn = norm(a.house);
      if (num && !(hn === num || hn.startsWith(num + " ") || hn.startsWith(num + "к") || hn.startsWith(num + "с") || hn.startsWith(num + "/"))) continue;
      out.push(a);
      if (out.length >= 4000) break;
    }
    // точное совпадение улицы выше, потом улица с этого слова, потом остальное
    const core = (st) => norm(st).replace(STREET_WORDS, " ").replace(/\s+/g, " ").trim();
    const want = words.join(" ");
    const rank = (a) => { const c = core(a.street); return (c === want ? 0 : c.startsWith(want) ? 1 : c.split(" ").some((w) => w.startsWith(words[0] || "")) ? 2 : 3) * 2 + (norm(a.house) === num ? 0 : 1); };
    out.sort((a, b) => rank(a) - rank(b) || a.street.localeCompare(b.street) || parseInt(a.house) - parseInt(b.house));
    return out.slice(0, limit);
  };

  // ───────── куски карты ─────────
  const supKey = (si, sj) => si + "," + sj;
  const supOf = new Set(I.sups.map(([a, b]) => supKey(a, b)));
  G.hasSup = (si, sj) => supOf.has(supKey(si, sj));
  async function loadSup(si, sj) {
    const key = supKey(si, sj);
    if (G.sups.has(key) || !supOf.has(key)) return;
    if (G.pending.has(key)) return G.pending.get(key);
    const p = fetchGz(base + `s_${si}_${sj}.txt`).then((buf) => {
      const dv = new DataView(buf);
      const n = dv.getUint32(0, true);
      let o = 4 + n * 12;
      for (let k = 0; k < n; k++) {
        const i = dv.getInt32(4 + k * 12, true), j = dv.getInt32(8 + k * 12, true), len = dv.getUint32(12 + k * 12, true);
        { const e = { raw: [dv, o, i, j], data: null }; G.tiles.set(i + "," + j, e); quick.set(i * 4096 + j, e); }
        o += len;
      }
      G.sups.set(key, true);
      G.pending.delete(key);
    }).catch((e) => { console.warn(e); G.pending.delete(key); });
    G.pending.set(key, p);
    return p;
  }
  // загрузить всё в радиусе r метров от точки
  G.ensure = (x, z, r = 600) => {
    const S = T * SUP, list = [];
    for (let si = Math.floor((x - r) / S); si <= Math.floor((x + r) / S); si++)
      for (let sj = Math.floor((z - r) / S); sj <= Math.floor((z + r) / S); sj++)
        if (supOf.has(supKey(si, sj)) && !G.sups.has(supKey(si, sj))) list.push(loadSup(si, sj));
    return Promise.all(list);
  };
  G.loaded = (x, z) => G.sups.has(supKey(Math.floor(x / (T * SUP)), Math.floor(z / (T * SUP)))) || !supOf.has(supKey(Math.floor(x / (T * SUP)), Math.floor(z / (T * SUP))));
  let li = NaN, lj = NaN, last = null; // подряд почти всегда спрашивают один и тот же квартал
  G.tile = (i, j) => {
    if (i === li && j === lj) return last; const e = quick.get(i * 4096 + j);
    if (!e) return null;
    // G.patch — ручные правки улиц (pirogovka.js): дома, ширина проезжей части, машины у тротуара
    if (!e.data) { e.data = readTile(...e.raw, T); e.raw = null; G.patch?.(e.data); prepTile(e.data); }
    li = i; lj = j; return (last = e.data);
  };
  G.tileAt = (x, z) => G.tile(Math.floor(x / T), Math.floor(z / T));

  // ───────── столкновения: отрезки стен в сетке 16 м, вода маской 2 м ─────────
  const SC = 16;
  const segGrid = new Map();
  const addSeg = (x0, z0, x1, z1, owner) => {
    const s = [x0, z0, x1, z1, owner];
    const i0 = Math.floor(Math.min(x0, x1) / SC), i1 = Math.floor(Math.max(x0, x1) / SC), j0 = Math.floor(Math.min(z0, z1) / SC), j1 = Math.floor(Math.max(z0, z1) / SC);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 65536 + j; let l = segGrid.get(k); if (!l) segGrid.set(k, (l = [])); l.push(s); }
  };
  G.addSeg = addSeg;
  const WM = 2, WN = Math.round(T / WM);
  G.WM = WM; G.WN = WN;
  function prepTile(t) {
    street?.(t, addSeg); // памятники, лавки, остановки
    under?.tile(t, addSeg); // лестницы в переходы и метро
    for (const b of t.b) {
      if (b.mh > 2.2) continue; // висящие части (купола, верхние ярусы) не мешают ходить
      if (b.kind === KIND.canopy) { for (const [x, z] of (b.posts = postsOf(b.rings, (x, z) => !t.onRoad(x, z, 0.3)))) for (const [p, q, r, s] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) addSeg(x + p * 0.16, z + q * 0.16, x + r * 0.16, z + s * 0.16, b); continue; }
      for (const R of b.rings) for (let a = 0, p = R.length - 2; a < R.length; p = a, a += 2) addSeg(R[p], R[p + 1], R[a], R[a + 1], b);
    }
    for (const r of t.bar) {
      if (r.h < 0.9) continue;
      const P = r.pts;
      for (let q = 2; q < P.length; q += 2) addSeg(P[q - 2], P[q - 1], P[q], P[q + 1], r);
    }
    // вода: маска клеток 2×2 м, мосты над ней сухие
    const water = t.a.filter((a) => a.k === 1);
    if (water.length) {
      const m = new Uint8Array(WN * WN), x0 = t.i * T, z0 = t.j * T;
      for (let gj = 0; gj < WN; gj++) {
        const z = z0 + (gj + 0.5) * WM;
        for (let gi = 0; gi < WN; gi++) {
          const x = x0 + (gi + 0.5) * WM;
          for (const a of water) if (inPoly(a.rings, x, z)) { m[gi + gj * WN] = 1; break; }
        }
      }
      t.wvis = m.slice(); // для картинки: под мостами вода остаётся водой
      for (const r of t.r) {
        if (!(r.flags & 2)) continue;
        const P = r.pts, hw = r.w / 2 + 0.6;
        for (let q = 2; q < P.length; q += 2) {
          const ax = P[q - 2], az = P[q - 1], bx = P[q], bz = P[q + 1], L = Math.hypot(bx - ax, bz - az);
          for (let s = 0; s <= L; s += 1) {
            const px = ax + ((bx - ax) * s) / (L || 1), pz = az + ((bz - az) * s) / (L || 1);
            for (let dx = -hw; dx <= hw; dx += 1) for (let dz = -hw; dz <= hw; dz += 1) {
              if (dx * dx + dz * dz > hw * hw) continue;
              const gi = Math.floor((px + dx - x0) / WM), gj = Math.floor((pz + dz - z0) / WM);
              if (gi >= 0 && gj >= 0 && gi < WN && gj < WN) m[gi + gj * WN] = 0;
            }
          }
        }
      }
      t.wmask = m;
    }
  }
  G.wet = (x, z) => {
    const t = G.tileAt(x, z);
    if (!t || !t.wmask) return false;
    const gi = Math.floor((x - t.i * T) / WM), gj = Math.floor((z - t.j * T) / WM);
    return !!t.wmask[gi + gj * WN];
  };
  // подгрузить тайлы вокруг точки (для столкновений)
  G.touch = (x, z, r = 1) => {
    const i = Math.floor(x / T), j = Math.floor(z / T);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) G.tile(i + a, j + b);
  };
  G.segsNear = (x, z, r) => {
    const out = new Set();
    for (let i = Math.floor((x - r) / SC); i <= Math.floor((x + r) / SC); i++)
      for (let j = Math.floor((z - r) / SC); j <= Math.floor((z + r) / SC); j++) { const l = segGrid.get(i * 65536 + j); if (l) for (const s of l) if (!s[4]?.off) out.add(s); }
    return out;
  };
  // Ноги на высоте y: над лавкой, клумбой, тумбой и оградкой по пояс проходят. Ямы переходов (pit) и дома не перепрыгнуть
  G.over = (o, y) => y > 0.15 && !!o && !o.pit && (o.street || o.hub || o.pts || o.low || y > 2.2) && o.h + (y > 2.2 ? (o.rh || 0) * 0.6 : 0) <= y + 0.38;
  // самое высокое из того, над чем сейчас проходят ноги
  G.crest = (x, z, y, r = 0.42) => {
    let h = 0; for (const s of G.segsNear(x, z, r)) { const o = s[4]; if (!G.over(o, y) || o.h <= h) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), qx = x - s[0] - dx * t, qz = z - s[1] - dz * t; if (qx * qx + qz * qz < r * r) h = o.h; } return h;
  };
  // на чём можно стоять: верх лавки, тумбы, бетонного блока. Контур собираем из отрезков одного хозяина
  G.deck = (x, z, y) => {
    let best = 0; const odd = new Map(); for (const s of G.segsNear(x, z, 3)) { const o = s[4]; if (!o || o.pts || o.basin || o.off || !G.over(o, y)) continue; if ((s[1] > z) !== (s[3] > z) && x < ((s[2] - s[0]) * (z - s[1])) / (s[3] - s[1]) + s[0]) odd.set(o, !odd.get(o)); }
    for (const [o, on] of odd) if (on) best = Math.max(best, o.sit ?? o.h); return best;
  };
  // крыша дома под точкой: на неё можно приземлиться
  G.roof = (x, z) => { const b = G.buildingAt(x, z, 0); return b && !(b.mh > 2.2) ? { h: b.h + (b.rh || 0) * 0.6, b } : null; };
  // толкаем круг радиуса r из стен; если упёрся в воду — не пускаем
  G.collide = (ox, oz, x, z, r, y = 0) => {
    for (let pass = 0; pass < 2; pass++) {
      for (const s of G.segsNear(x, z, r + 0.5)) {
        if (y && G.over(s[4], y)) continue;
        const ax = s[0], az = s[1], dx = s[2] - ax, dz = s[3] - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const px = ax + dx * t, pz = az + dz * t;
        const ex = x - px, ez = z - pz, d = Math.hypot(ex, ez);
        if (d < r) {
          if (d > 1e-4) { x = px + (ex / d) * r; z = pz + (ez / d) * r; }
          else { const n = Math.hypot(dx, dz) || 1; x = px - (dz / n) * r; z = pz + (dx / n) * r; }
        }
      }
    }
    if (G.wet(x, z)) {
      if (!G.wet(x, oz)) return [x, oz];
      if (!G.wet(ox, z)) return [ox, z];
      return [ox, oz];
    }
    return [x, z];
  };
  // видно ли одну точку из другой (никаких стен между)
  G.sees = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    for (const s of G.segsNear(mx, mz, L / 2 + 1)) {
      const d1 = (s[2] - s[0]) * (az - s[1]) - (s[3] - s[1]) * (ax - s[0]);
      const d2 = (s[2] - s[0]) * (bz - s[1]) - (s[3] - s[1]) * (bx - s[0]);
      if ((d1 > 0) === (d2 > 0)) continue;
      const d3 = (bx - ax) * (s[1] - az) - (bz - az) * (s[0] - ax);
      const d4 = (bx - ax) * (s[3] - az) - (bz - az) * (s[2] - ax);
      if ((d3 > 0) !== (d4 > 0)) return false;
    }
    return true;
  };
  // первая стена на пути луча: доля отрезка 0…1 или 2, если чисто. y0→y1 — высота луча в начале и в конце:
  // поверх забора и низкой пристройки и смотрится, и летит
  G.hit = (ax, az, bx, bz, y0 = 1.5, y1 = y0) => {
    let best = 2;
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 24));
    for (let q = 0; q < n && best > 1; q++) {
      const t0 = q / n, t1 = (q + 1) / n, sx = ax + (bx - ax) * t0, sz = az + (bz - az) * t0, ex = ax + (bx - ax) * t1, ez = az + (bz - az) * t1;
      for (const s of G.segsNear((sx + ex) / 2, (sz + ez) / 2, L / n / 2 + 0.5)) {
        const rx = bx - ax, rz = bz - az, qx = s[2] - s[0], qz = s[3] - s[1], den = rx * qz - rz * qx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((s[0] - ax) * qz - (s[1] - az) * qx) / den, u = ((s[0] - ax) * rz - (s[1] - az) * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1 || t >= best) continue;
        const y = y0 + (y1 - y0) * t, o = s[4];
        if (o && y > (o.h || 3) + (o.rh || 0) * 0.5) continue;
        best = t;
      }
    }
    return best;
  };
  // здание под точкой. Дома квартала разложены по клеткам 25 м, соседний квартал смотрим, только если его дома сюда заходят:
  // спрашивают сотни раз за кадр, поэтому перебирать все дома девяти кварталов дорого
  const BC = 25, BR = 1; // дальше метра от стены спрашивают редко, тогда смотрим всё подряд
  function sheds(t) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const b of t.b) { x0 = Math.min(x0, b.box[0]); z0 = Math.min(z0, b.box[1]); x1 = Math.max(x1, b.box[2]); z1 = Math.max(z1, b.box[3]); }
    const S = { n: t.b.length, x0: x0 - BR, z0: z0 - BR, x1: x1 + BR, z1: z1 + BR, w: 0, L: [] }; if (!S.n) return S; S.w = Math.ceil((S.x1 - S.x0) / BC) || 1;
    for (const b of t.b) for (let j = Math.floor((b.box[1] - BR - S.z0) / BC), j1 = Math.floor((b.box[3] + BR - S.z0) / BC); j <= j1; j++) for (let i = Math.floor((b.box[0] - BR - S.x0) / BC), i1 = Math.floor((b.box[2] + BR - S.x0) / BC); i <= i1; i++) (S.L[j * (S.w + 1) + i] ||= []).push(b);
    return S;
  }
  G.buildingAt = (x, z, r = 0) => {
    const ti = Math.floor(x / T), tj = Math.floor(z / T); if (!G.tile(ti, tj)) return null;
    let best = null, bd = 1e9;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const t = G.tile(ti + a, tj + c);
      if (!t) continue;
      const S = t.sheds && t.sheds.n === t.b.length ? t.sheds : (t.sheds = sheds(t)); let L = t.b;
      if (r <= BR) { if (x < S.x0 || x > S.x1 || z < S.z0 || z > S.z1) continue; L = S.L[Math.floor((z - S.z0) / BC) * (S.w + 1) + Math.floor((x - S.x0) / BC)]; if (!L) continue; }
      for (const b of L) {
        if (b.flags & 2) continue;
        if (x < b.box[0] - r || x > b.box[2] + r || z < b.box[1] - r || z > b.box[3] + r) continue;
        if (inPoly(b.rings, x, z)) return b;
        if (r) {
          const R = b.rings[0];
          for (let q = 0, p = R.length - 2; q < R.length; p = q, q += 2) {
            const ax = R[p], az = R[p + 1], dx = R[q] - ax, dz = R[q + 1] - az, l2 = dx * dx + dz * dz || 1;
            const t2 = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
            const d = Math.hypot(ax + dx * t2 - x, az + dz * t2 - z);
            if (d < r && d < bd) { bd = d; best = b; }
          }
        }
      }
    }
    return best;
  };
  G.addrOf = (b) => (b && b.house && b.street ? `${STR[b.street]}, ${STR[b.house]}` : "");
  G.toLatLon = (x, z) => [I.origin[0] - z / I.kz, I.origin[1] + x / I.kx];
  G.fromLatLon = (lat, lon) => [(lon - I.origin[1]) * I.kx, -(lat - I.origin[0]) * I.kz];
  return G;
}
