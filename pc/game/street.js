// Памятники, фонтаны и мелочи улиц на своих местах: лавки, урны, остановки, столбики, шлагбаумы, флаги, часы.
// Места из OpenStreetMap (© участники OpenStreetMap, ODbL), собраны tools/map/street.py и streetpack.py. Фигуры отлиты tools/people/statues.py.
import { inPoly, KIND } from "./geo.js";
import { KINDS } from "./smash.js";

const NAMES = ["bench", "bin", "stop", "boll", "post", "flag", "bar", "phone", "clock"];
// постамент под фигуру: половина ширины и длины, чтобы не проходить сквозь камень
const SCALE = (f, H) => H / (/^bust/.test(f) ? 0.70 : /^marx/.test(f) ? 0.92 : /vladimir/.test(f) ? 3.12 : /@/.test(f) ? 2.72 : /ostrov|chaik|tolst|dost|cello/.test(f) ? 1.45 : 1.86);
// большие памятники строит monuments.js, здесь только камень под ногами и место без деревьев: x, z, радиус, высота, без деревьев
const OWN = [[857.4, -520.8, 4.6, 13, 13], [-575, 1488.2, 11.6, 98, 40]];
// Триумфальную арку рисуем сами: формы карты остаются только стенами
const HIDE = [[-6102.1, 1692.35, 13]];
const foot = (m) => { const [, , , f, H, , t, , w] = m, s = f ? SCALE(f, H) : 1; return t === "long" ? [s * 0.52 + 0.25, s * 1.42 + 0.2] : t === "stele" ? [0.5, 0.2] : t === "obelisk" ? [0.6, 0.6] : t === "bust" ? [0.46, 0.46] : t === "rock" ? [s * 0.62, s * 0.55] : [(s * 0.47 + 0.16) * w, s * 0.47 + 0.16]; };

export async function loadStreet(url, T) {
  const D = await (await fetch(url)).arrayBuffer(), v = new DataView(D), n = v.getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(D, 4, n))), base = 4 + n;
  // что стоит в клетке. Мимо дорог, домов и воды; деревья, которые росли бы сквозь памятник, убираем
  return function street(t, addSeg) {
    const key = t.i + "," + t.j, out = (t.st = { items: [], mon: [], fount: [], pads: [] }), cx = (t.i + 0.5) * T, cz = (t.j + 0.5) * T, gone = [];
    const inside = (x, z) => t.b.some((b) => b.mh < 2.2 && b.kind !== KIND.canopy && inPoly(b.rings, x, z)), wet = (x, z) => t.a.some((a) => a.k === 1 && inPoly(a.rings, x, z));
    const G0 = t.a.filter((a) => [2, 3, 4, 8, 10, 12].includes(a.k)), hard = t.a.filter((a) => a.k === 11 || a.k === 9), green = (x, z) => G0.some((a) => inPoly(a.rings, x, z)) && !hard.some((a) => inPoly(a.rings, x, z)), park = t.a.filter((a) => a.k === 2 || a.k === 10 || a.k === 4);
    const solid = (x, z, w, d, a, h, only) => { const c = Math.cos(a), s = Math.sin(a), P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([p, q]) => [x + p * c + q * s, z - p * s + q * c]), o = { h, mh: 0, rh: 0, street: 1, basin: !!only }; for (let k = 0; k < 4; k++) if (!only || only.includes(k)) addSeg(...P[k], ...P[(k + 1) % 4], o); return o; };
    const own = (it, o) => { const K = KINDS["s" + it.k]; if (K) { o.give = K.give; o.item = it; it.own = o; } };
    for (const m of H.mon[key] || []) { const [x, z, a, f, , p] = m, [w, d] = foot(m); if (!f && (t.onRoad(x, z, 0.4) || inside(x, z))) continue; out.mon.push(m); solid(x, z, w, d, a, p + 1); const all = p + (f ? m[4] : 0), r0 = Math.hypot(w, d) + 1.4; gone.push([x, z, all > 4 ? Math.max(r0, all * 0.75) : r0]); if (all > 4) for (const k of [0.9, 1.5, 2.1]) gone.push([x + Math.sin(a) * all * k, z + Math.cos(a) * all * k, all * (0.25 + k * 0.22)]);
      if (green(x, z)) { const e = Math.min(5, 0.7 + all * 0.32), W = (m[6] === "round" ? w * 2.1 : w * 1.6) + e, L = (m[6] === "round" ? w * 2.1 : d * 1.6) + e, c = Math.cos(a), s = Math.sin(a), n = m[6] === "round" ? 28 : 4, R = []; for (let k = 0; k < n; k++) { const b = ((k + 0.5) / n) * Math.PI * 2, q = n === 4 ? 1.41421356 : 1, p = Math.cos(b) * q * W, o = Math.sin(b) * q * L; R.push(x + p * c + o * s, z - p * s + o * c); } out.pads.push(new Float32Array(R)); } }
    for (const [x, z, r] of HIDE) for (const b of t.b) if (Math.hypot((b.box[0] + b.box[2]) / 2 - x, (b.box[1] + b.box[3]) / 2 - z) < r) b.flags |= 1;
    for (const [x, z, r, h, far] of OWN) { if (Math.floor(x / T) !== t.i || Math.floor(z / T) !== t.j) continue; for (const a of [0, Math.PI / 4]) solid(x, z, r * 0.76, r * 0.76, a, h); gone.push([x, z, far]); }
    for (const f of H.fount[key] || []) {
      const [x, z, R] = f; if (inside(x, z) || t.onRoad(x, z, 0.5)) continue; const ring = Array.isArray(R) ? R : Array.from({ length: 16 }, (_, k) => [x + Math.cos((k / 16) * Math.PI * 2) * R, z + Math.sin((k / 16) * Math.PI * 2) * R]), o = { h: 0.55, mh: 0, rh: 0, street: 1, basin: 1 };
      let r = 1e9, far = 0; for (let k = 0; k < ring.length; k++) { const p = ring[k], q = ring[(k + 1) % ring.length], dx = q[0] - p[0], dz = q[1] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); r = Math.min(r, Math.hypot(x - p[0] - dx * u, z - p[1] - dz * u)); far = Math.max(far, Math.hypot(p[0] - x, p[1] - z)); addSeg(...p, ...q, o); }
      out.fount.push({ x, z, ring, r, far, pond: wet(x, z) }); gone.push([x, z, Math.min(r + 0.6, 30)]);
    }
    const [i0, k] = H.tiles[key] || [0, 0];
    for (let q = 0; q < k; q++) {
      const o = base + (i0 + q) * 8, kind = NAMES[v.getUint8(o)], a = (v.getUint8(o + 1) / 256) * Math.PI * 2, id = v.getUint16(o + 6, true); let x = cx + v.getInt16(o + 2, true) / 10, z = cz + v.getInt16(o + 4, true) / 10; const it = { k: kind, x, z, a, n: id === 65535 ? "" : H.names[id], id: i0 + q };
      if (kind === "phone") continue;
      if (kind === "bar") { // тумба у края проезда, стрела поднята
        let w = 3.4; for (const r of t.r) for (let p = 2; p < r.pts.length; p += 2) { const ax = r.pts[p - 2], az = r.pts[p - 1], dx = r.pts[p] - ax, dz = r.pts[p + 1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * u, z - az - dz * u) < 1.2) w = Math.max(3, Math.min(9, r.w)); }
        it.x = x - Math.cos(a) * (w / 2 + 0.4); it.z = z + Math.sin(a) * (w / 2 + 0.4); if (inside(it.x, it.z) || t.onRoad(it.x, it.z, 0.1)) { it.x = x + Math.cos(a) * (w / 2 + 0.4); it.z = z - Math.sin(a) * (w / 2 + 0.4); it.a = a + Math.PI; if (inside(it.x, it.z) || t.onRoad(it.x, it.z, 0.1)) continue; }
        out.items.push(it); own(it, solid(it.x, it.z, 0.16, 0.18, a, 1)); continue;
      }
      const m = kind === "stop" ? 1.05 : kind === "bench" ? 0.5 : 0.3; if (kind === "stop") for (let s = 0; s < 9 && (t.onRoad(it.x, it.z, m) || inside(it.x, it.z)); s++) { it.x -= Math.sin(a) * 0.5; it.z -= Math.cos(a) * 0.5; }
      // у стены: отодвигаем на свою глубину, лавку и ящик разворачиваем от стены
      if (kind !== "stop") { const r = { bench: 0.42, post: 0.24, bin: 0.32, clock: 0.55, boll: 0.2, flag: 0.3 }[kind]; let d = 1e9, nx = 0, nz = 0; for (const b of t.b) { if (b.mh > 2.2 || b.kind === KIND.canopy || it.x < b.box[0] - 1 || it.x > b.box[2] + 1 || it.z < b.box[1] - 1 || it.z > b.box[3] + 1) continue; const R = b.rings[0], n = R.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = R[i * 2], az = R[i * 2 + 1], dx = R[j * 2] - ax, dz = R[j * 2 + 1] - az, l = Math.hypot(dx, dz) || 1, u = Math.max(0, Math.min(1, ((it.x - ax) * dx + (it.z - az) * dz) / (l * l))), e = Math.hypot(it.x - ax - dx * u, it.z - az - dz * u); if (e < d) { d = e; nx = dz / l; nz = -dx / l; const px = ax + dx * u + nx * 0.3, pz = az + dz * u + nz * 0.3; if (inPoly(b.rings, px, pz)) { nx = -nx; nz = -nz; } it.wx = ax + dx * u; it.wz = az + dz * u; } } } if (d < r) { it.x = it.wx + nx * r; it.z = it.wz + nz * r; if (kind !== "clock") it.a = Math.atan2(nx, nz); } }
      if (t.onRoad(it.x, it.z, m) || inside(it.x, it.z) || wet(it.x, it.z)) continue; if (kind === "stop" && (inside(it.x - Math.sin(a), it.z - Math.cos(a)) || inside(it.x + Math.cos(a) * 2.2, it.z - Math.sin(a) * 2.2) || inside(it.x - Math.cos(a) * 2.2, it.z + Math.sin(a) * 2.2))) it.k = "sign";
      if (out.mon.some((q) => Math.hypot(q[0] - it.x, q[1] - it.z) < Math.hypot(...foot(q)) + 0.4)) continue;
      out.items.push(it); if (it.k === "stop") { own(it, solid(it.x, it.z, 2.05, 0.7, a, 2.6, [0, 1, 3])); gone.push([it.x, it.z, 2.8]); } else if (kind === "bench") { it.k = park.some((a) => inPoly(a.rings, x, z)) ? (it.id % 7 === 3 ? "bench2" : "bench") : ["bench2", "bench3", "bench2", "bench"][it.id % 4]; const o = solid(it.x, it.z, 0.95, 0.27, a, 0.8); o.sit = 0.46; own(it, o); } else own(it, solid(it.x, it.z, 0.12, 0.12, a, kind === "bin" || kind === "boll" ? 0.9 : 3));
    }
    if (gone.length) { const ok = (p) => !gone.some(([x, z, r]) => Math.abs(p[0] - x) < r && Math.hypot(p[0] - x, p[1] - z) < r); t.tree = t.tree.filter(ok); t.lamp = t.lamp.filter(ok); }
  };
}

// ───────── простая лепка: короба, точёные тела, вытянутые контуры, цвет на точке ─────────
export function shaper(THREE) {
  const g = { p: [], n: [], c: [] }, col = (h) => { const v = new THREE.Color(h); return [v.r, v.g, v.b]; };
  const tri = (a, b, d, c, n) => { if (!n) { const x = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), y = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), z = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), l = Math.hypot(x, y, z) || 1; n = [x / l, y / l, z / l]; } g.p.push(...a, ...b, ...d); for (let k = 0; k < 3; k++) { g.n.push(...(Array.isArray(n[0]) ? n[k] : n)); g.c.push(...c); } };
  const quad = (a, b, c, d, k, n) => { tri(a, b, c, k, n); tri(a, c, d, k, n); };
  let X = 0, Y = 0, Z = 0, cs = 1, sn = 0; const W = (x, y, z) => [X + x * cs + z * sn, Y + y, Z - x * sn + z * cs];
  g.at = (x, y, z, a = 0) => { X = x; Y = y; Z = z; cs = Math.cos(a); sn = Math.sin(a); return g; };
  // короб: центр снизу, верх может быть уже низа
  g.box = (x, y, z, w, h, d, c, k = 1, kd = k) => { c = Array.isArray(c) ? c : col(c); const a = w / 2, b = d / 2, P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a * k, h, -b * kd], [a * k, h, -b * kd], [a * k, h, b * kd], [-a * k, h, b * kd]].map(([p, q, r]) => W(x + p, y + q, z + r)); quad(P[3], P[2], P[6], P[7], c); quad(P[1], P[0], P[4], P[5], c); quad(P[2], P[1], P[5], P[6], c); quad(P[0], P[3], P[7], P[4], c); quad(P[7], P[6], P[5], P[4], c); if (Y + y > 0.1) quad(P[0], P[1], P[2], P[3], c); return g; }; // низ нужен всему, что висит над землёй: карнизы видно снизу
  // L — профиль [радиус, высота]; sx, sz растягивают круг
  g.lathe = (x, y, z, L, c, S = 24, sx = 1, sz = 1) => { c = Array.isArray(c) ? c : col(c); for (let i = 0; i + 1 < L.length; i++) { const [r0, h0] = L[i], [r1, h1] = L[i + 1], l = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / l, ny = -(r1 - r0) / l; for (let k = 0; k < S; k++) { const a = (k / S) * Math.PI * 2, b = ((k + 1) / S) * Math.PI * 2, V = (r, h, q) => W(x + Math.cos(q) * r * sx, y + h, z + Math.sin(q) * r * sz), N = (q) => { const A = [Math.cos(q) * nr, Math.sin(q) * nr]; return [A[0] * cs + A[1] * sn, ny, -A[0] * sn + A[1] * cs]; }, na = N(a), nb = N(b); if (r0 > 1e-4) tri(V(r0, h0, a), V(r1, h1, b), V(r0, h0, b), c, [na, nb, nb]); if (r1 > 1e-4) tri(V(r0, h0, a), V(r1, h1, a), V(r1, h1, b), c, [na, na, nb]); } } return g; };
  // стенка по контуру: внутрь на w, высотой h, сверху полка
  g.rim = (R, y, h, w, c) => { c = Array.isArray(c) ? c : col(c); const n = R.length; let ar = 0; for (let i = 0; i < n; i++) { const q = R[(i + 1) % n]; ar += R[i][0] * q[1] - q[0] * R[i][1]; } const P = ar > 0 ? R : [...R].reverse(), off = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], d0 = [p[0] - a[0], p[1] - a[1]], d1 = [b[0] - p[0], b[1] - p[1]], l0 = Math.hypot(...d0) || 1, l1 = Math.hypot(...d1) || 1, m = [-(d0[1] / l0 + d1[1] / l1), d0[0] / l0 + d1[0] / l1], l = Math.hypot(...m) || 1, k = Math.min(2, 1 / Math.max(0.35, l / 2)); return [p[0] + (m[0] / l) * w * k, p[1] + (m[1] / l) * w * k]; }); for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = P[i], B = P[j], a = off[i], b = off[j]; quad([B[0], y, B[1]], [A[0], y, A[1]], [A[0], y + h, A[1]], [B[0], y + h, B[1]], c); quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], c); quad([B[0], y + h, B[1]], [A[0], y + h, A[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]], c); } return off; };
  g.geo = () => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(g.p, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(g.n, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(g.c, 3)); q.computeBoundingSphere(); q.computeBoundingBox(); return q; };
  g.col = col; g.tri = tri; g.quad = quad; g.W = W; return g;
}

export function createStreet(THREE, { scene, TX, things, envMap, hour, mode }) {
  const U = TX.U, std = (o) => new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.8, ...o });
  const stone = TX.mat("granite", { size: 1.7, nk: 0.45, rough: 0.62, macro: 0.25, snow: 0.7, base: { vertexColors: true, envMap, envMapIntensity: 0.6 } });
  // ───────── бронза: потемневшая, в складках и потёками зелёная патина ─────────
  const bronze = std({ color: "#ffffff", metalness: 1, roughness: 1, envMapIntensity: 1.15 });
  bronze.customProgramCacheKey = () => "bronze2";
  bronze.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tNoise: U.tNoise, uNight: U.uNight, uSnow: U.uSnow, tSnow: U.tSnow });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aAO; varying float vAO; varying vec3 vBP; varying vec3 vBN;").replace("#include <project_vertex>", "#include <project_vertex>\nvAO = aAO; vBP = (modelMatrix * vec4(transformed, 1.0)).xyz; vBN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vAO; varying vec3 vBP; varying vec3 vBN; uniform sampler2D tNoise; uniform sampler2D tSnow; uniform float uNight; uniform float uSnow; float bPat; float bSn;")
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  vec3 n = normalize(vBN); vec4 a = texture2D(tNoise, vBP.xz * 0.31 + vBP.y * 0.23), b = texture2D(tNoise, vBP.zy * 0.83 + vBP.x * 0.4);
  float run = texture2D(tNoise, vec2(dot(vBP.xz, vec2(0.83, 0.71)) * 0.9, vBP.y * 0.05)).r;
  bPat = smoothstep(0.50, 0.95, (1.0 - vAO) * 0.75 + max(0.0, n.y) * 0.30 + (run - 0.5) * 0.9 + (a.r - 0.5) * 0.55 + (b.r - 0.5) * 0.25 + 0.12);
  float edge = smoothstep(0.86, 1.0, vAO) * (0.5 + 0.5 * b.g);
  vec3 c = mix(vec3(0.150, 0.098, 0.052), vec3(0.260, 0.165, 0.080), edge * 0.6 + (b.r - 0.5) * 0.4); c = mix(c, vec3(0.155, 0.235, 0.190), bPat * 0.72);
  bSn = uSnow * smoothstep(0.45, 0.85, n.y + (a.r - 0.5) * 0.3); diffuseColor.rgb = mix(c * (0.35 + 0.65 * vAO), mix(vec3(0.60, 0.68, 0.80), vec3(0.88, 0.90, 0.93), texture2D(tSnow, vBP.xz * 0.5).a), bSn);
}`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(0.40, 0.78, bPat), 0.8, bSn);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(0.82, 0.18, bPat) * (1.0 - bSn);")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= vAO; reflectedLight.indirectSpecular *= vAO;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb + vec3(0.03, 0.02, 0.012)) * vec3(1.0, 0.86, 0.66) * uNight * 0.34 * (0.45 + 0.55 * max(0.0, -normalize(vBN).y + 0.35)) * vAO;");
  };
  const slabs = TX.mat("slab", { cells: [5, 5], wet: true, snow: 0.8, macro: 0.4, base: { color: "#e6e2da" } });
  const rock = TX.mat("granite", { size: 1.4, nk: 0.6, rough: 0.9, macro: 0.3, snow: 0.8, base: { color: "#8b8986" } });

  // ───────── фигуры ─────────
  let figs = null; const waiting = [], geos = new Map();
  const ready = fetch("/assets/statues.bin").then((r) => r.arrayBuffer()).then((D) => { const n = new DataView(D).getUint32(0, true); figs = { D, H: JSON.parse(new TextDecoder().decode(new Uint8Array(D, 4, n))), o: 4 + n }; for (const f of waiting.splice(0)) f(); }).catch((e) => console.warn("[hapuga] памятники", e.message || e));
  function figure(id) {
    let L = geos.get(id); if (L) return L; const R = figs.H[id]; if (!R) return null; const [off, nv, nt, x, y, z, k, o1, n1, o2, n2] = R, o = figs.o + off, q = new Uint16Array(figs.D.slice(o, o + nv * 6)), p = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { p[i * 3] = x + q[i * 3] * k; p[i * 3 + 1] = y + q[i * 3 + 1] * k; p[i * 3 + 2] = z + q[i * 3 + 2] * k; }
    const nb = new THREE.InterleavedBuffer(new Int8Array(figs.D.slice(o + nv * 6, o + nv * 10)), 4), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute("aAO", new THREE.InterleavedBufferAttribute(nb, 1, 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(figs.D.slice(o + nv * 10, o + nv * 10 + nt * 6)), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const lite = (a, n) => { const c = new THREE.BufferGeometry(); for (const e in g.attributes) c.setAttribute(e, g.attributes[e]); c.setIndex(new THREE.BufferAttribute(new Uint16Array(figs.D.slice(figs.o + a, figs.o + a + n * 6)), 1)); c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere; return c; };
    L = [g, lite(o1, n1), lite(o2, n2)]; geos.set(id, L); return L; // простые копии уже в файле (tools/people/statlod.mjs)
  }
  // куда ставить каждую часть группы: сдвиг в ростах фигуры, поворот, посадка
  const SEAT = { horse1: 1.296, horse2: 1.322, horse3: 1.575 }, TILT = { horse3: 0.36 };
  function statue(f, H, mat = bronze) {
    const G = new THREE.Group(), s = SCALE(f, H), add = (id, x, y, z, ry = 0, rx = 0) => { const L = figure(id); if (!L) return; const lod = new THREE.LOD(); L.forEach((g, k) => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; lod.addLevel(m, [0, 7, 26][k] * H); }); const sh = new THREE.Mesh(L[1], mat); sh.castShadow = true; sh.layers.set(3); const w = new THREE.Group(); w.add(lod, sh); w.position.set(x * s, y * s, z * s); w.rotation.set(rx, ry, 0, "YXZ"); w.scale.setScalar(s); G.add(w); };
    // фигуры отлиты лицом в −z, конь в −x; памятник смотрит в +z
    if (f.includes("@")) { const [r, h] = f.split("@"); add(h, 0, 0, 0, Math.PI / 2 + Math.PI); const t = TILT[h] || 0; add(r, 0, SEAT[h] - 0.80, h === "horse3" ? -0.12 : 0, Math.PI, -t); }
    else if (f === "minin+pozhar") { add("minin", -0.62, 0, -0.10, Math.PI + 0.12); add("pozhar", 0.52, 0, 0.12, Math.PI - 0.25); }
    else if (f.includes("+")) { const [a, b] = f.split("+"); add(a, -0.42, 0, 0, Math.PI + 0.1); add(b, 0.42, 0, 0, Math.PI - 0.1); }
    else { const b = /^bust|^marx/.test(f), L = figure(f); add(f, 0, L ? -L[0].boundingBox.min.y : 0, 0, Math.PI); if (b && L) G.userData.bust = 1; }
    return G;
  }

  // ───────── постаменты ─────────
  function pedestal(g, m) {
    const [x, z, a, f, H, p, t, c0, w0] = m, s = f ? SCALE(f, H) : 1, c = g.col(c0), dk = c.map((v) => v * 0.8), [hw, hd] = foot(m), w = hw * 2, d = hd * 2; g.at(x, 0, z, a); let front = hd, py = p * 0.62, pw = w * 0.8;
    if (t === "stele") { g.box(0, 0, 0, 1.05, 0.14, 0.44, dk); g.box(0, 0.14, 0, 0.78, p - 0.14, 0.15, c, 1, 0.9); front = 0.075; py = p * 0.72; pw = 0.7; }
    else if (t === "obelisk") { g.box(0, 0, 0, 2.2, 0.16, 2.2, dk); g.box(0, 0.16, 0, 1.2, 0.8, 1.2, c, 0.95); g.box(0, 0.96, 0, 0.8, p * 1.9, 0.8, c, 0.68); g.box(0, 0.96 + p * 1.9, 0, 0.545, 0.5, 0.545, c, 0.02); front = 0.59; py = 0.6; pw = 1.05; }
    else if (t === "bust") { g.box(0, 0, 0, 1.15, 0.12, 1.15, dk); g.box(0, 0.12, 0, 0.8, 0.16, 0.8, c); g.box(0, 0.28, 0, 0.64, p - 0.40, 0.64, c, 0.92); g.box(0, p - 0.12, 0, 0.68, 0.12, 0.68, c); g.lathe(0, p, 0, [[0.17, 0], [0.12, 0.05], [0.13, 0.13]], c, 16, 1.2, 1); front = 0.30; pw = 0.52; py = p * 0.66; }
    else if (t === "round") { const r = hw * 1.08; g.lathe(0, 0, 0, [[r * 1.9, 0], [r * 1.9, 0.16], [r * 1.5, 0.16], [r * 1.5, 0.34], [r * 1.12, 0.34], [r * 1.12, Math.min(0.9, p * 0.3)], [r, Math.min(1.0, p * 0.36)], [r * 0.95, p - 0.3], [r * 1.06, p - 0.22], [r * 1.06, p], [0, p]], c, 40); front = r * 0.99; pw = r * 1.05; py = p > 3 ? p * 0.55 : p * 0.62; }
    else if (t === "low") { g.box(0, 0, 0, w * 1.5, 0.16, d * 1.5, dk); g.box(0, 0.16, 0, w * 1.1, p - 0.16, d * 1.1, c, 0.97); front = hd * 1.09; py = 0.16 + (p - 0.16) * 0.55; pw = w * 0.9; }
    else if (t === "rock") { g.box(0, 0, 0, w * 1.5, 0.2, d * 1.6, dk); g.box(0, 0.2, -hd * 0.15, w * 1.12, p - 0.2, d * 1.15, c, 0.97, 0.9); front = hd * 0.98; pw = w * 0.9; }
    else if (t === "long") { const e = (y, h, k, cc, q = k) => { g.box(0, y, 0, w * k, h, (d - w * 0.7) * 1.0 + w * (k - 1), cc, q / k, 1); for (const v of [-1, 1]) g.lathe(0, y, v * ((d - w * 0.7) / 2 + (w * (k - 1)) / 2), [[(w * k) / 2, 0], [(w * q) / 2, h], [0, h]], cc, 24, 1, 0.7); }; g.box(0, 0, 0, w * 2.1, 0.16, d * 1.35, dk); g.box(0, 0.16, 0, w * 1.75, 0.18, d * 1.2, dk); e(0.34, Math.min(0.7, p * 0.16), 1.16, c); e(0.34 + Math.min(0.7, p * 0.16), p - 0.72 - Math.min(0.7, p * 0.16), 1.02, c, 0.96); e(p - 0.38, 0.38, 1.1, c); front = 0; g.side = 1; }
    else { const b = Math.min(0.8, p * 0.2), k = Math.min(0.42, p * 0.13); g.box(0, 0, 0, w * 2.0, 0.15, d * 2.1, dk); g.box(0, 0.15, 0, w * 1.6, 0.15, d * 1.65, dk); g.box(0, 0.30, 0, w * 1.18, b, d * 1.18, c, 0.98); g.box(0, 0.30 + b, 0, w * 1.02, p - 0.30 - b - k, d * 1.02, c, 0.95); g.box(0, p - k, 0, w * 1.03, k * 0.55, d * 1.03, c, 1.05); g.box(0, p - k * 0.45, 0, w * 1.08, k * 0.45, d * 1.08, c); front = hd * 0.995; }
    // где висит надпись: у длинного постамента она сбоку
    return t === "long" ? { x: hw * 1.0, z: 0, ry: Math.PI / 2, y: p * 0.52, w: d * 0.5, both: 1 } : { x: 0, z: front + 0.012, ry: 0, y: py, w: pw };
  }

  // ───────── фонтаны ─────────
  const pool = TX.water({ color: "#3b6f78", wave: 0.65, scale: 0.42, speed: 2.4, city: 0.7 });
  // струи: ленты вдоль полёта капель, повёрнуты к камере, рисунок бежит вниз по струе
  const jetM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uHor: U.uHor, uNight: U.uNight, tNoise: U.tNoise, uSun: U.uSun }, vertexShader: `attribute vec3 aDir; attribute vec4 aJ; varying vec4 vJ; varying float vD;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec3 v = cameraPosition - w.xyz, s = normalize(cross(normalize(mat3(modelMatrix) * aDir), v) + 1e-5); w.xyz += s * aJ.x * aJ.z; vJ = aJ; vD = length(v); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `uniform float uTime; uniform vec3 uHor; uniform float uNight; uniform vec3 uSun; uniform sampler2D tNoise; varying vec4 vJ; varying float vD;
void main() { float t = vJ.y, e = 1.0 - abs(vJ.x); float n = texture2D(tNoise, vec2(vJ.x * 0.11 + vJ.w * 7.1, t * 0.55 - uTime * 0.62)).r, m = texture2D(tNoise, vec2(vJ.x * 0.23 + vJ.w * 3.7, t * 1.7 - uTime * 1.35)).a; float a = smoothstep(0.0, 0.55, e) * smoothstep(0.30, 0.78, n * 0.62 + m * 0.5 + (1.0 - t) * 0.22) * (1.0 - smoothstep(0.80, 1.0, t)) * (0.78 - 0.28 * t) * smoothstep(90.0, 45.0, vD);
  vec3 c = mix(uHor * 1.05 + vec3(0.25, 0.26, 0.27) * smoothstep(0.0, 0.3, uSun.y), vec3(0.55, 0.60, 0.70) * 0.9, uNight); gl_FragColor = vec4(c, a * 0.8); if (gl_FragColor.a < 0.01) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  function jets(list) { // [x, y, z, вбок x, вверх, вбок z, толщина]
    const P = [], D = [], J = [], I = [], N = 12; let id = 0;
    for (const [x, y, z, vx, vy, vz, w] of list) { const T = (2 * vy) / 9.8, sd = (id++ * 0.377) % 1; for (let i = 0; i <= N; i++) { const t = (i / N) * T * 1.04, px = x + vx * t, py = Math.max(0.3, y + vy * t - 4.9 * t * t), pz = z + vz * t, ww = w * (0.55 + 2.1 * (i / N)); for (const s of [-1, 1]) { P.push(px, py, pz); D.push(vx, vy - 9.8 * t, vz + 0.001); J.push(s, i / N, ww, sd); } if (i < N) { const o = P.length / 3 - 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("aDir", new THREE.Float32BufferAttribute(D, 3)); g.setAttribute("aJ", new THREE.Float32BufferAttribute(J, 4)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 1; return g;
  }

  // ───────── надписи: бронзовые буквы на камне и названия остановок ─────────
  function* board(cells, own) { // cells: { text, bg, fg, w, h (м), at: [x, y, z], a, lit }
    const CW = 512, CH = 64, cols = 2, rows = Math.ceil(cells.length / cols), H = Math.min(4096, 1 << Math.ceil(Math.log2(Math.max(64, rows * CH)))), cv = document.createElement("canvas"); cv.width = CW * cols; cv.height = H; const g = cv.getContext("2d"), P = [], UV = [], N = [], I = []; g.textAlign = "center"; g.textBaseline = "middle";
    for (const [k, c] of cells.entries()) {
      if (k % 3 === 2) yield "таблички"; const X = (k % cols) * CW, Y = Math.floor(k / cols) * CH; if (Y + CH > H) break; if (c.bg) { g.fillStyle = c.bg; g.fillRect(X, Y, CW, CH); } let s = 46; const face = c.bg ? '600 %px "Segoe UI", system-ui, sans-serif' : '700 %px "Times New Roman", Georgia, serif'; do g.font = face.replace("%", s); while (g.measureText(c.text).width > CW - 24 && (s -= 2) > 12); g.fillStyle = c.fg; g.fillText(c.text, X + CW / 2, Y + CH / 2 + 2);
      const asp = CW / CH, w = Math.min(c.w, c.h * asp), h = w / asp, ux = Math.cos(c.a), uz = -Math.sin(c.a), [x, y, z] = c.at, o = P.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + (ux * p * w) / 2, y + (q * h) / 2, z + (uz * p * w) / 2); N.push(Math.sin(c.a), 0, Math.cos(c.a)); UV.push((X + (p > 0 ? CW - 1 : 1)) / cv.width, 1 - (Y + (q > 0 ? 1 : CH - 1)) / H); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    yield "таблички"; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); q.setIndex(I);
    const lit = cells[0].bg, m = std({ map: t, transparent: !lit, depthWrite: !!lit, roughness: 0.4, metalness: lit ? 0 : 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, ...(lit ? { emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.35 } : {}) }); own.push(q, m, t); const mesh = new THREE.Mesh(q, m); mesh.receiveShadow = true; return mesh;
  }

  // ───────── клетка города ─────────
  const stopText = [];
  function* decorate(t, grp, own) {
    const S = t.st; if (!S || !(S.mon.length + S.fount.length + S.items.length)) return; const g = shaper(THREE), plates = [], stops = []; let alive = true; own.push({ dispose() { alive = false; } });
    for (const m of S.mon) {
      yield "памятник"; const [x, z, a, f, H, p, , c, , text] = m, L = pedestal(g, m), cs = Math.cos(a), sn = Math.sin(a), lum = g.col(c).reduce((s, v) => s + v, 0);
      for (const s of L.both ? [1, -1] : [1]) plates.push({ text: text.toUpperCase(), fg: lum < 0.5 ? "#d0ac66" : "#33261a", w: L.w, h: Math.min(0.62, Math.max(0.13, L.w * 0.16)), at: [x + s * L.x * cs + L.z * sn, L.y, z - s * L.x * sn + L.z * cs], a: a + s * L.ry });
      if (f) { const put = () => { if (!alive) return; const G = statue(f, H, f === "marx" ? rock : bronze); G.position.set(x, p, z); G.rotation.y = a; if (f === "marx") { G.position.x += sn * 0.1; G.position.z += cs * 0.1; } grp.add(G); G.updateMatrixWorld(true); scene.userData.pre = true; }; if (figs) put(); else waiting.push(put); }
    }
    yield "площадка"; // чаша, вода и струи
    if (S.pads.length) { const q = shaper(THREE); for (const R of S.pads) { const P = []; for (let k = 0; k < R.length; k += 2) P.push([R[k], R[k + 1]]); const c = q.col("#ffffff"), i = q.rim(P, 0, 0.055, 0.28, c); let ar = 0; for (let k = 0; k < i.length; k++) { const n = i[(k + 1) % i.length]; ar += i[k][0] * n[1] - n[0] * i[k][1]; } for (let k = 1; k + 1 < i.length; k++) { const A = i[0], B = i[k], C = i[k + 1]; q.tri([A[0], 0.05, A[1]], [C[0], 0.05, C[1]], [B[0], 0.05, B[1]], c, [0, 1, 0]); } } const g2 = q.geo(), m = new THREE.Mesh(g2, slabs); m.receiveShadow = true; own.push(g2); grp.add(m); }
    const wet = [], jl = [];
    for (const f of S.fount) {
      const h = 0.42, big = f.r > 5, inner = g.at(0, 0, 0).rim(f.ring, 0, h, Math.min(0.42, f.r * 0.22), "#a8a39a"); g.rim(f.ring.map(([x, z]) => [f.x + (x - f.x) * (1 + 0.5 / Math.max(1.5, f.r)), f.z + (z - f.z) * (1 + 0.5 / Math.max(1.5, f.r))]), 0, 0.10, 0.6, "#8f8a82"); if (!f.pond) wet.push(inner); const R = Math.min(f.r * 0.62, 7);
      g.lathe(f.x, 0, f.z, [[0.34, 0], [0.30, 0.5], [0.16, 0.62], [0.13, 0.9], [Math.min(0.9, f.r * 0.34), 1.05], [Math.min(0.95, f.r * 0.36), 1.13], [0.1, 1.08]], "#9b958b", 24); const k0 = Math.min(1.5, 0.75 + f.r * 0.08), n = Math.min(20, 8 + Math.floor(f.r * 1.5));
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; jl.push([f.x, 1.1, f.z, Math.cos(a) * 0.22, 4.4 * k0, Math.sin(a) * 0.22, 0.07 * k0]); } for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, v = 4.2 * k0, T = (2 * v) / 9.8; jl.push([f.x + Math.cos(a) * R, 0.38, f.z + Math.sin(a) * R, (-Math.cos(a) * R * 0.72) / T, v, (-Math.sin(a) * R * 0.72) / T, 0.05]); }
      if (big) for (let k = 0; k < 10; k++) { const a = (k / 10 + 0.05) * Math.PI * 2, v = 6.2; jl.push([f.x, 1.1, f.z, Math.cos(a) * R * 0.52, v, Math.sin(a) * R * 0.52, 0.07]); }
    }
    yield "фонтан"; if (wet.length) { const P = [], I = []; for (const R of wet) { const o = P.length / 3, v = R.map(([x, z]) => new THREE.Vector2(x, z)), F = THREE.ShapeUtils.triangulateShape(v, []); for (const q of v) P.push(q.x, 0.34, q.y); for (const [a, b, c] of F) { const A = v[a], B = v[b], C = v[c], s = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); I.push(o + a, ...(s > 0 ? [o + c, o + b] : [o + b, o + c])); } } const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); own.push(q); grp.add(new THREE.Mesh(q, pool)); }
    if (jl.length) { const q = jets(jl), m = new THREE.Mesh(q, jetM); m.renderOrder = 3; m.userData.jet = 1; own.push(q); grp.add(m); flows.add(m); own.push({ dispose() { flows.delete(m); } }); }
    for (const it of S.items) if (it.k === "stop") stops.push({ text: it.n || "Остановка", bg: "#1d2a3a", fg: "#ffffff", w: 3.6, h: 0.26, at: [it.x + Math.sin(it.a) * 0.88, 2.62, it.z + Math.cos(it.a) * 0.88], a: it.a });
    if (g.p.length) { const q = g.geo(), m = new THREE.Mesh(q, stone); m.castShadow = m.receiveShadow = true; own.push(q); grp.add(m); } if (plates.length) { yield "камень"; grp.add(yield* board(plates, own)); } if (stops.length) { yield "таблички"; grp.add(yield* board(stops, own)); }
  }
  const flows = new Set();

  // ───────── мелочи: одна модель на вид, рисуются копиями через things ─────────
  let ad = null; const iron = std({ vertexColors: true, roughness: 0.48, metalness: 0.55 }), plain = std({ vertexColors: true, roughness: 0.62, metalness: 0.0 }), glass = std({ color: "#a9c4c9", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.26, depthWrite: false, envMapIntensity: 1.3 , forceSinglePass: true});
  const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const flat = (w, h, m4, uv = [0, 0, 1, 1]) => { const q = new THREE.PlaneGeometry(w, h), a = q.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1])); return q.applyMatrix4(m4); }, M = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const join = (L) => { const p = [], n = [], u = [], ix = []; for (const g of L) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); u.push(...g.attributes.uv.array); for (const i of g.index.array) ix.push(i + o); } const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); return q; };
  {
    const DK = "#33363b", S = () => shaper(THREE);
    // остановка: крыша на стойках, стекло сзади и сбоку, светящийся щит, лавка
    const f = S(); f.box(0, 0, 0, 4.5, 0.05, 1.9, "#8b8a88"); for (const x of [-2.02, -0.68, 0.68, 2.02]) f.box(x, 0.05, -0.66, 0.07, 2.42, 0.07, DK); f.box(-2.02, 0.05, 0.62, 0.07, 2.42, 0.07, DK); f.box(0, 2.46, 0.02, 4.5, 0.12, 1.86, DK); f.box(0, 2.47, 0.86, 4.0, 0.30, 0.05, DK); f.box(0, 0.32, -0.66, 4.1, 0.05, 0.04, DK); f.box(2.02, 0.12, 0.0, 0.17, 2.0, 1.36, DK); for (const x of [-1.5, -0.1]) f.box(x, 0.05, -0.36, 0.06, 0.40, 0.34, DK);
    const w = S(); for (let k = 0; k < 4; k++) w.box(-0.8, 0.45, -0.52 + k * 0.105, 1.9, 0.035, 0.085, "#8a5a34"); const gl = join([flat(1.27, 1.95, M(-1.35, 1.42, -0.66)), flat(1.27, 1.95, M(0, 1.42, -0.66)), flat(1.27, 1.95, M(1.35, 1.42, -0.66)), flat(1.2, 1.95, M(-2.02, 1.42, 0, Math.PI / 2))]); glass.side = THREE.DoubleSide;
    // щиты: восемь плакатов на одной картинке, у каждой остановки свои два. Кофе и кино всегда, остальные места у брендов одежды (ads ниже)
    const AW = 320, AH = 480; ad = canvas(AW * 4, AH * 2, (g) => {
      const card = (i, a, b, t1, t2, t3, art) => { g.save(); g.translate((i % 4) * AW, Math.floor(i / 4) * AH); const q = g.createLinearGradient(0, 0, AW, AH); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, AW, AH); g.scale(1.25, 1.25); g.fillStyle = "#fff"; g.textAlign = "center"; for (const [f, t, y] of [["800 32px", t1, 70], ["500 20px", t2, 106], ["700 26px", t3, 350]]) { g.font = f + ' "Golos Text", "Segoe UI", system-ui, sans-serif'; g.fillText(t, 128, y, 236); } art(); g.restore(); };
      const cup = () => { g.fillStyle = "#f7ead6"; g.beginPath(); g.moveTo(88, 170); g.lineTo(168, 170); g.lineTo(156, 300); g.lineTo(100, 300); g.fill(); g.fillStyle = "#5a2f1c"; g.fillRect(84, 156, 88, 18); g.fillStyle = "#c98d4e"; g.fillRect(94, 205, 68, 44); }, film = () => { g.fillStyle = "#ffd36b"; for (let k = 0; k < 7; k++) g.fillRect(34 + k * 27, 170, 15, 20); g.fillStyle = "#e9eef5"; g.fillRect(28, 200, 200, 100); g.fillStyle = "#1c3f6e"; g.beginPath(); g.moveTo(110, 222); g.lineTo(156, 250); g.lineTo(110, 278); g.fill(); };
      for (let i = 0; i < 8; i++) if (i % 2) card(i, "#1c3f6e", "#0d1a33", "Ночной кинотеатр", "три фильма до утра", "сегодня", film); else card(i, "#e4572e", "#7b1e3a", "Кофе у дома", "с шести утра", "160 ₽", cup);
    });
    const adM = std({ map: ad, emissive: "#ffffff", emissiveMap: ad, emissiveIntensity: 0.55, roughness: 0.25 }), adG = join([flat(1.18, 1.76, M(2.108, 1.12, 0, Math.PI / 2)), flat(1.18, 1.76, M(1.932, 1.12, 0, -Math.PI / 2))]);
    adM.customProgramCacheKey = () => "ads1"; adM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
#ifdef USE_INSTANCING
float aK = floor(fract(sin(dot(floor(instanceMatrix[3].xz), vec2(12.9898, 78.233))) * 43758.5453) * 8.0);
#else
float aK = 2.0;
#endif
aK = mod(aK + (normal.x > 0.0 ? 0.0 : 3.0), 8.0); vMapUv = (vec2(mod(aK, 4.0), 1.0 - floor(aK / 4.0)) + uv) * vec2(0.25, 0.5); vEmissiveMapUv = vMapUv;`); };
    const def = (id, n, d, parts) => things.define(id, parts.map(([geo, mat, o]) => ({ geo, mat, ...o })), { n, d });
    def("sstop", 14, 170, [[f.geo(), iron], [w.geo(), plain], [gl, glass, { ns: 1 }], [adG, adM, { ns: 1 }]]);
    // знак остановки там, где павильон не встаёт
    const sg = S(); sg.box(0, 0, 0, 0.07, 2.7, 0.07, "#8d9196"); const sgn = canvas(128, 160, (g, W, H) => { g.fillStyle = "#f3f3f0"; g.fillRect(0, 0, W, H); g.fillStyle = "#17508f"; g.fillRect(6, 6, W - 12, 100); g.fillStyle = "#fff"; g.font = '800 84px "Segoe UI", system-ui, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("А", W / 2, 60); g.fillStyle = "#333"; for (let k = 0; k < 3; k++) g.fillRect(16, 118 + k * 12, W - 32 - k * 14, 5); });
    def("ssign", 30, 120, [[sg.geo(), iron], [join([flat(0.48, 0.60, M(0, 2.38, 0.045)), flat(0.48, 0.60, M(0, 2.38, -0.045, Math.PI))]), std({ map: sgn, roughness: 0.5 }), { ns: 1 }]]);
    const b = S(); b.lathe(0, 0, 0, [[0.21, 0], [0.21, 0.05], [0.17, 0.06], [0.205, 0.10], [0.225, 0.74], [0.245, 0.75], [0.245, 0.82], [0.19, 0.84], [0.185, 0.70], [0, 0.70]], "#3a3d40", 20); b.lathe(0, 0, 0, [[0.2305, 0.60], [0.2315, 0.66]], "#b7babd", 20); def("sbin", 50, 90, [[b.geo(), iron]]);
    const bo = S(); bo.lathe(0, 0, 0, [[0.09, 0], [0.09, 0.04], [0.055, 0.05], [0.055, 0.78], [0.075, 0.80], [0.075, 0.87], [0.03, 0.92], [0, 0.925]], "#2c2f33", 14); bo.lathe(0, 0, 0, [[0.057, 0.64], [0.057, 0.71]], "#d9d6cc", 14); def("sboll", 90, 80, [[bo.geo(), iron]]);
    const po = S(); po.box(0, 0, 0, 0.08, 1.0, 0.08, "#50555b"); po.box(0, 0.92, 0, 0.46, 0.58, 0.30, "#1a4fa0"); po.lathe(0, 1.5, 0, [[0.15, 0], [0.12, 0.05], [0, 0.07]], "#1a4fa0", 16, 1.53, 1); po.box(0, 1.32, 0.151, 0.30, 0.03, 0.02, "#0c1c38"); const pt = canvas(128, 64, (g, W, H) => { g.fillStyle = "#1a4fa0"; g.fillRect(0, 0, W, H); g.fillStyle = "#fff"; g.font = '800 30px "Segoe UI", system-ui, sans-serif'; g.textAlign = "center"; g.fillText("Почта", W / 2, 34); g.fillStyle = "#d8262c"; g.fillRect(14, 46, W - 28, 6); }); def("spost", 12, 90, [[po.geo(), plain], [flat(0.36, 0.18, M(0, 1.12, 0.153)), std({ map: pt, roughness: 0.5 }), { ns: 1 }]]);
    // шлагбаум: тумба и поднятая полосатая стрела
    const ba = S(); ba.box(0, 0, 0, 0.30, 1.02, 0.34, "#e0a21f"); ba.box(0, 1.02, 0, 0.32, 0.05, 0.36, "#3a3d40"); const ang = 1.36, L = 3.4, n = 9; for (let k = 0; k < n; k++) { const a0 = (k / n) * L, a1 = ((k + 1) / n) * L, c = ba.col(k % 2 ? "#d2282b" : "#eeeeea"), P = (s, u, v) => [Math.cos(ang) * s - Math.sin(ang) * u + 0.05, 0.92 + Math.sin(ang) * s + Math.cos(ang) * u, 0.21 + v], h = 0.045, d = 0.02; ba.quad(P(a0, -h, d), P(a1, -h, d), P(a1, h, d), P(a0, h, d), c); ba.quad(P(a1, -h, -d), P(a0, -h, -d), P(a0, h, -d), P(a1, h, -d), c); ba.quad(P(a0, h, d), P(a1, h, d), P(a1, h, -d), P(a0, h, -d), c); ba.quad(P(a0, -h, -d), P(a1, -h, -d), P(a1, -h, d), P(a0, -h, d), c); } def("sbar", 40, 130, [[ba.geo(), plain]]);
    const fp = S(); fp.lathe(0, 0, 0, [[0.16, 0], [0.16, 0.25], [0.055, 0.28], [0.032, 7.6], [0.06, 7.64], [0, 7.72]], "#d7d9db", 12); const fl = new THREE.PlaneGeometry(1.8, 1.2, 14, 3).translate(0.94, 6.9, 0), fm = std({ color: "#ffffff", roughness: 0.85, metalness: 0, side: THREE.DoubleSide }); fm.customProgramCacheKey = () => "flag1"; fm.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.uTime; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; varying float vFy;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFy = (position.y - 6.3) / 1.2; float fx = position.x / 1.8; float ph = uTime * 5.2 - position.x * 4.1 + instanceMatrix[3].x; transformed.z += sin(ph) * 0.13 * fx + sin(ph * 0.43 + position.y) * 0.16 * fx; transformed.y -= fx * fx * 0.16;"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFy;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = vFy > 0.667 ? vec3(0.86) : vFy > 0.333 ? vec3(0.012, 0.075, 0.38) : vec3(0.62, 0.022, 0.018);"); }; def("sflag", 24, 220, [[fp.geo(), plain], [fl, fm, { ns: 1 }]]);
    // уличные часы показывают время игры
    const face = document.createElement("canvas"); face.width = face.height = 256; const ft = new THREE.CanvasTexture(face); ft.colorSpace = THREE.SRGBColorSpace; const cl = S(); cl.lathe(0, 0, 0, [[0.2, 0], [0.2, 0.3], [0.09, 0.4], [0.06, 3.2], [0.09, 3.3], [0, 3.32]], "#2b2f33", 14); cl.box(0, 3.3, 0, 0.98, 0.98, 0.22, "#2b2f33"); clock = { cv: face, t: ft, last: -1 };
    def("sclock", 8, 160, [[cl.geo(), iron], [join([flat(0.86, 0.86, M(0, 3.79, 0.114)), flat(0.86, 0.86, M(0, 3.79, -0.114, Math.PI))]), std({ map: ft, emissive: "#ffffff", emissiveMap: ft, emissiveIntensity: 0.3, roughness: 0.4 }), { ns: 1 }]]);
    const wood = (color, rough = 0.85, gain = 1) => TX.mat("ply", { uv: true, color, gain, size: 1.1, nk: 0.55, rough, macro: 0.4, snow: 0.8, base: { envMap, envMapIntensity: 0.4 } }), slabM = TX.mat("granite", { size: 0.9, nk: 0.4, rough: 0.8, macro: 0.2, snow: 0.7, base: { color: "#9a9691", envMap, envMapIntensity: 0.5 } });
    // доска вдоль x: свои координаты в метрах, волокно по длине, у каждой доски свой кусок рисунка
    const slats = (L) => { const p = [], n = [], u = [], ix = []; L.forEach(([y, z, tilt, len, w = 0.062, t = 0.03, x0 = 0], q) => { const c = Math.cos(tilt), s = Math.sin(tilt), V = (x, a, b) => [x0 + x, y + b * c + a * s, z + a * c - b * s], F = [[[-1, 1], [1, 1], 0, 1], [[1, 1], [1, -1], 1, 0], [[1, -1], [-1, -1], 0, -1], [[-1, -1], [-1, 1], -1, 0]]; let v = q * 0.137; for (const [A, B, nz, ny] of F) { const o = p.length / 3, a = [(A[0] * w) / 2, (A[1] * t) / 2], b = [(B[0] * w) / 2, (B[1] * t) / 2], d = Math.hypot(a[0] - b[0], a[1] - b[1]); for (const [x, e, k] of [[-len / 2, a, 0], [len / 2, a, 0], [len / 2, b, d], [-len / 2, b, d]]) { p.push(...V(x, e[0], e[1])); n.push(0, ny * c + nz * s, nz * c - ny * s); u.push(x + q * 0.71, v + k); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); v += d; } for (const e of [-1, 1]) { const o = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...V((e * len) / 2, (a * w) / 2, (b * t) / 2)); n.push(e, 0, 0); u.push(a * w * 0.5, b * t * 0.5 + q); } e > 0 ? ix.push(o, o + 1, o + 2, o, o + 2, o + 3) : ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
    // полоса металла по ломаной в плоскости yz
    const strap = (g, x, P, w, d, c) => { c = g.col(c); const N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), V = (i, s, e) => [x + (e * d) / 2, P[i][1] + N[i][1] * s * w * 0.5, P[i][0] + N[i][0] * s * w * 0.5]; for (let i = 0; i + 1 < P.length; i++) { const j = i + 1; g.quad(V(i, 1, -1), V(j, 1, -1), V(j, 1, 1), V(i, 1, 1), c); g.quad(V(i, -1, 1), V(j, -1, 1), V(j, -1, -1), V(i, -1, -1), c); g.quad(V(i, 1, 1), V(j, 1, 1), V(j, -1, 1), V(i, -1, 1), c); g.quad(V(i, -1, -1), V(j, -1, -1), V(j, 1, -1), V(i, 1, -1), c); } };
    const arc = (K, n = 4) => { const o = []; for (let i = 0; i + 1 < K.length; i++) { const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); o.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } } o.push(K[K.length - 1]); return o; };
    { const g = S(), C = "#1d2220"; for (const x of [-0.78, 0.78]) { strap(g, x, arc([[0.27, 0], [0.21, 0.10], [0.235, 0.26], [0.20, 0.415]]), 0.05, 0.045, C); strap(g, x, arc([[0.24, 0.425], [0.04, 0.415], [-0.17, 0.41], [-0.255, 0.58], [-0.30, 0.76], [-0.375, 0.93]]), 0.042, 0.045, C); strap(g, x, arc([[-0.15, 0.41], [-0.19, 0.22], [-0.27, 0.10], [-0.37, 0]]), 0.05, 0.045, C); strap(g, x, arc([[-0.275, 0.66], [-0.10, 0.655], [0.10, 0.665], [0.225, 0.63], [0.235, 0.555], [0.175, 0.53], [0.145, 0.57]]), 0.036, 0.045, C); strap(g, x, arc([[0.14, 0.42], [0.10, 0.52], [0.13, 0.655]]), 0.03, 0.04, C); strap(g, x, arc([[0.20, 0.20], [0.02, 0.27], [-0.18, 0.20]]), 0.028, 0.03, C); g.box(x, 0, 0.27, 0.07, 0.02, 0.10, C); g.box(x, 0, -0.37, 0.07, 0.02, 0.10, C); }
      def("sbench", 60, 110, [[g.geo(), iron], [slats([[0.462, 0.225, -0.10, 1.9], [0.455, 0.150, 0.0, 1.9], [0.452, 0.075, 0.02, 1.9], [0.449, 0.0, 0.03, 1.9], [0.446, -0.075, 0.03, 1.9], [0.447, -0.150, 0.06, 1.9], [0.545, -0.222, 1.24, 1.9], [0.625, -0.248, 1.24, 1.9], [0.705, -0.270, 1.26, 1.9], [0.785, -0.296, 1.2, 1.9], [0.865, -0.330, 1.12, 1.9], [0.935, -0.362, 1.08, 1.9]]), wood("#fff0dd", 0.8, 1.25)]]); }
    { const g = S(), C = "#2a2d31"; for (const x of [-0.86, 0.86]) { g.box(x, 0, 0.21, 0.06, 0.40, 0.05, C); g.box(x, 0, -0.23, 0.06, 0.40, 0.05, C); g.box(x, 0.36, -0.01, 0.06, 0.05, 0.49, C); g.box(x, 0, -0.01, 0.06, 0.03, 0.49, C); strap(g, x, [[-0.235, 0.38], [-0.335, 0.90]], 0.05, 0.06, C); strap(g, x, [[-0.27, 0.64], [0.215, 0.64], [0.215, 0.41]], 0.045, 0.06, C); }
      def("sbench2", 50, 110, [[g.geo(), iron], [slats([[0.437, 0.185, 0, 2.05, 0.10, 0.045], [0.437, 0.075, 0, 2.05, 0.10, 0.045], [0.437, -0.035, 0, 2.05, 0.10, 0.045], [0.437, -0.145, 0, 2.05, 0.10, 0.045], [0.60, -0.232, 1.38, 2.05, 0.10, 0.04], [0.72, -0.256, 1.38, 2.05, 0.10, 0.04], [0.84, -0.280, 1.38, 2.05, 0.10, 0.04]]), wood("#fff4e6", 0.75, 1.9)]]); }
    { const g = S(); g.box(0, 0, 0, 2.2, 0.38, 0.50, "#ffffff", 0.985, 0.95); def("sbench3", 40, 110, [[g.geo(), slabM], [slats([-0.20, -0.12, -0.04, 0.04, 0.12, 0.20].map((z) => [0.405, z, 0, 2.2, 0.068, 0.05])), wood("#ffe9d0", 0.75, 1.5)]]); }
  }
  var clock;
  function update(dt) {
    const h = hour(), m = Math.floor(h * 60); if (clock && clock.last !== m) { clock.last = m; const g = clock.cv.getContext("2d"); g.fillStyle = "#f4f1e6"; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.strokeStyle = "#23262b"; for (let k = 0; k < 12; k++) { g.lineWidth = k % 3 ? 5 : 10; g.beginPath(); g.moveTo(0, -114); g.lineTo(0, k % 3 ? -100 : -92); g.stroke(); g.rotate(Math.PI / 6); } const hand = (a, l, w) => { g.save(); g.rotate(a); g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 16); g.lineTo(0, -l); g.stroke(); g.restore(); }; hand(((h % 12) / 12) * Math.PI * 2, 62, 12); hand((h % 1) * Math.PI * 2, 94, 7); g.setTransform(1, 0, 0, 1, 0, 0); clock.t.needsUpdate = true; }
    const off = U.uSnow.value > 0.3; for (const f of flows) f.visible = !off; // зимой фонтаны стоят
  }
  // плакаты брендов на остановках: B — вешалка брендов, own — бренд игрока, если он есть
  let adRun = 0;
  async function ads(B, own, send) {
    if (!B) return; const run = ++adRun, L = [...B.pool].sort(() => Math.random() - 0.5).slice(0, 6).map((b) => b.id); if (own) { B.mine(own.name, "#" + own.color.toString(16).padStart(6, "0")); L[0] = L[3] = 101; }
    const g = ad.image.getContext("2d"), at = [2, 3, 4, 5, 6, 7]; for (let i = 0; i < 6; i++) { const c = await B.poster(L[i], 320, 480, L[i] + i).done; if (run !== adRun) return; g.drawImage(c, (at[i] % 4) * 320, Math.floor(at[i] / 4) * 480); await new Promise((r) => setTimeout(r, 60)); }
    ad.needsUpdate = true; send?.(ad);
  }
  return { decorate, update, statue, figure, ads, ready, bronze, stone, shaper: () => shaper(THREE), get figs() { return figs; }, then: undefined, whenReady: (fn) => (figs ? fn() : waiting.push(fn)) };
}
