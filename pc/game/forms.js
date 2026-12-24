// Формы для мелких вещей с близкого расстояния: мотоциклы, оружие. Скругления, трубы, тела вращения, обтекаемые корпуса, профили сбоку.
// set() склеивает детали по материалам, чтобы вещь рисовалась за несколько вызовов.
import { mergeGeometries, mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export function createForms(THREE) {
  const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
  const build = (P, U, I) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
  // брусок с круглыми рёбрами
  function soft(w, h, d, r = 0.01, n = 3) {
    const g = new THREE.BoxGeometry(w, h, d, n + 2, n + 2, n + 2), P = g.attributes.position, N = g.attributes.normal, v = new V3(), c = new V3(); r = Math.min(r, w / 2 * 0.99, h / 2 * 0.99, d / 2 * 0.99);
    // сетку стягиваем к рёбрам: середина грани остаётся плоской
    const sn = (q, s) => { const k = Math.abs(q) / (s / 2), a = 1 - (2 * r) / s, i = Math.round((k * (n + 2)) / 1) / (n + 2); return Math.sign(q) * (s / 2) * (i >= 0.999 ? 1 : a + (1 - a) * Math.max(0, (i - 0.34) / 0.66) * 0.75); };
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.set(sn(v.x, w), sn(v.y, h), sn(v.z, d)); c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r)); v.sub(c); const l = v.length(); if (l > 1e-7) { v.divideScalar(l); P.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); N.setXYZ(i, v.x, v.y, v.z); } }
    return g;
  }
  const tube = (pts, r, n = 20, seg = 10, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed, "centripetal"), n, r, seg, closed);
  // стержень с торцами от точки до точки
  function rod(a, b, r0, r1 = r0, seg = 14) { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; }
  // тело вращения вокруг оси x: точки [радиус, x]; spinZ — вокруг оси z: точки [радиус, z]. Острые кромки остаются острыми
  const lathe = (pts, n) => toCreasedNormals(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(Math.max(0, r), x)), n), 0.62);
  const up = (p, keep) => (!keep && p[0][1] > p[p.length - 1][1] ? [...p].reverse() : p); // снизу вверх: тогда грани смотрят наружу. keep — порядок уже верный
  const spin = (pts, n = 48, keep) => { const g = lathe(up(pts, keep), n); g.rotateZ(-Math.PI / 2); return g; };
  const spinZ = (pts, n = 32, keep) => { const g = lathe(up(pts, keep), n); g.rotateX(Math.PI / 2); return g; };
  // обтекаемая форма вдоль z: сечения [z, середина y, полуширина, полувысота, угловатость, сдвиг x]; между ними плавная кривая
  function hull(S, nz = 44, na = 30) {
    if (S[S.length - 1][0] > S[0][0]) S = [...S].reverse(); // обход граней наружу
    const at = (k, c) => { const i = Math.min(S.length - 2, Math.floor(k)), t = k - i, g = (j) => S[clamp(j, 0, S.length - 1)][c] ?? (c === 4 ? 2.4 : 0), [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); };
    const P = [], U = [], I = []; for (let i = 0; i <= nz; i++) { const k = (i / nz) * (S.length - 1) * 0.99999, z = at(k, 0), yc = at(k, 1), w = Math.max(1e-5, at(k, 2)), h = Math.max(1e-5, at(k, 3)), e = 2 / Math.max(1.6, at(k, 4)), x0 = at(k, 5); for (let j = 0; j <= na; j++) { const a = (j / na) * TAU, c = Math.cos(a), s = Math.sin(a); P.push(x0 + w * Math.sign(c) * Math.abs(c) ** e, yc + h * Math.sign(s) * Math.abs(s) ** e, z); U.push(j / na, i / nz); if (i && j) { const q = (i - 1) * (na + 1) + j - 1, r = i * (na + 1) + j - 1; I.push(q, r, q + 1, r, r + 1, q + 1); } } }
    const g = build(P, U, I), N = g.attributes.normal, v = new V3(), w = new V3(); for (let i = 0; i <= nz; i++) { const a = i * (na + 1), b = a + na; v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } // шов
    // торцы отдельными вершинами, чтобы кромка не заваливалась
    const cap = []; for (const [i, dir] of [[0, 1], [nz, -1]]) { const b = i * (na + 1), p = [], u = [], ix = []; let y = 0, x = 0; for (let j = 0; j < na; j++) { y += P[(b + j) * 3 + 1]; x += P[(b + j) * 3]; } p.push(x / na, y / na, P[b * 3 + 2]); u.push(0.5, 0.5); for (let j = 0; j <= na; j++) { p.push(P[(b + j) * 3], P[(b + j) * 3 + 1], P[(b + j) * 3 + 2]); u.push(j / na, 0); if (j) dir > 0 ? ix.push(0, j, j + 1) : ix.push(0, j + 1, j); } cap.push(build(p, u, ix)); }
    const all = mergeGeometries([g, ...cap]); [g, ...cap].forEach((q) => q.dispose()); return all;
  }
  // лента по дуге сбоку: путь [[вперёд, вверх]…], сечение (t) → [полуширина, полутолщина, угловатость]. Скобы, рожки, крылья
  function sweep(path, prof, n = 40, na = 20, closed = false, x0 = 0) {
    const c = new THREE.CatmullRomCurve3(path.map(([f, u]) => new V3(0, u, -f)), closed, "centripetal"), P = [], U = [], I = [], m = closed ? n : n, f = typeof prof === "function" ? prof : () => prof;
    for (let i = 0; i <= m; i++) { const t = i / m, p = c.getPointAt(closed ? t % 1 : t), d = c.getTangentAt(closed ? t % 1 : t), ny = -d.z, nz = d.y, [w, h, e0 = 2.4] = f(t), e = 2 / e0; for (let j = 0; j <= na; j++) { const a = (j / na) * TAU, C = Math.cos(a), S = Math.sin(a), q = h * Math.sign(S) * Math.abs(S) ** e; P.push(x0 + w * Math.sign(C) * Math.abs(C) ** e, p.y + ny * q, p.z + nz * q); U.push(j / na, t); if (i && j) { const k = (i - 1) * (na + 1) + j - 1, r = i * (na + 1) + j - 1; I.push(k, k + 1, r, r, k + 1, r + 1); } } }
    const g = build(P, U, I); if (closed) return g; const cap = []; for (const [i, dir] of [[0, 1], [m, -1]]) { const b = i * (na + 1), pp = [0, 0, 0], u = [0.5, 0.5], ix = []; for (let j = 0; j < na; j++) for (let k = 0; k < 3; k++) pp[k] += P[(b + j) * 3 + k] / na; for (let j = 0; j <= na; j++) { pp.push(P[(b + j) * 3], P[(b + j) * 3 + 1], P[(b + j) * 3 + 2]); u.push(j / na, 0); if (j) dir > 0 ? ix.push(0, j + 1, j) : ix.push(0, j, j + 1); } cap.push(build(pp, u, ix)); }
    const all = mergeGeometries([g, ...cap]); [g, ...cap].forEach((q) => q.dispose()); return all;
  }
  // боковой профиль [вперёд, вверх, радиус угла], вытянутый поперёк на толщину w; кромки сняты фаской bev
  function outline(pts, S = new THREE.Shape()) { const n = pts.length, A = new THREE.Vector2(), B = new THREE.Vector2(); pts.forEach(([x, y, r = 0], i) => { const [px, py] = pts[(i + n - 1) % n], [qx, qy] = pts[(i + 1) % n]; if (!r) { i ? S.lineTo(x, y) : S.moveTo(x, y); return; } A.set(px - x, py - y); B.set(qx - x, qy - y); const a = Math.min(r, A.length() * 0.48), b = Math.min(r, B.length() * 0.48); A.setLength(a); B.setLength(b); i ? S.lineTo(x + A.x, y + A.y) : S.moveTo(x + A.x, y + A.y); S.quadraticCurveTo(x, y, x + B.x, y + B.y); }); S.closePath(); return S; }
  function plate(pts, w, { x = 0, bev = 0.12, holes = [], seg = 2, curve = 6 } = {}) {
    const s = outline(pts); for (const h of holes) s.holes.push(outline(h, new THREE.Path())); const b = Math.min(bev, w * 0.45), e = new THREE.ExtrudeGeometry(s, { depth: w - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve });
    e.translate(0, 0, -(w - b * 2) / 2); e.rotateY(Math.PI / 2); e.translate(x, 0, 0); return toCreasedNormals(e, 0.66);
  }
  // потёртость: на рёбрах краска светлее, неровно. Пишем в цвет вершин
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), L = (p, q, t) => p + (q - p) * t, h = (i, j, k) => hash(X + i, Y + j, Z + k); return L(L(L(h(0, 0, 0), h(1, 0, 0), a), L(h(0, 1, 0), h(1, 1, 0), a), b), L(L(h(0, 0, 1), h(1, 0, 1), a), L(h(0, 1, 1), h(1, 1, 1), a), b), c); };
  function wear(g, k) { const P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const a = Math.abs(N.getX(i)), b = Math.abs(N.getY(i)), c = Math.abs(N.getZ(i)), m = Math.max(a, b, c), e = clamp((1 - m) * 3.4 - 0.1, 0, 1), x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise(x * 1.7, y * 1.7, z * 1.7), v = 0.86 + n * 0.22 + k * e * clamp(n * 1.8 - 0.35, 0, 1); C[i * 3] = v; C[i * 3 + 1] = v; C[i * 3 + 2] = v; } g.setAttribute("color", new THREE.BufferAttribute(C, 3)); }
  // развёртка коробкой: картинка ложится одинаковым размером на все стороны
  function boxUV(g, size) { const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const a = Math.abs(N.getX(i)), b = Math.abs(N.getY(i)), c = Math.abs(N.getZ(i)), x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (a >= b && a >= c) U.setXY(i, z / size, y / size); else if (b >= c) U.setXY(i, z / size, x / size); else U.setXY(i, x / size, y / size); } }
  // набор деталей. Материал с userData.wear получает потёртость, с userData.uv — развёртку коробкой такого размера
  function set() {
    const by = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3();
    const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1) => { m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, "YXZ")), s.setScalar(k)); g.applyMatrix4(m4); if (!by.has(m)) by.set(m, []); by.get(m).push(g); return add; };
    add.done = (root, scale = 1) => {
      for (const [m, L] of by) {
        const N = L.map((x) => { for (const k of Object.keys(x.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") x.deleteAttribute(k); return x.index ? x.toNonIndexed() : x; }); let g = mergeGeometries(N); L.forEach((x) => x.dispose()); N.forEach((x) => x.dispose()); const u = m.userData || {};
        if (u.uv) boxUV(g, u.uv); if (u.wear !== undefined) wear(g, u.wear); g = mergeVertices(g, 1e-4); if (scale !== 1) g.scale(scale, scale, scale); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; root.add(o);
      } return root;
    }; return add;
  }
  return { soft, tube, rod, spin, spinZ, hull, sweep, plate, set, build, noise, clamp, TAU, V3 };
}
