// Сумки на герое: барыжка через плечо, рюкзак, спортивная сумка и чёрная сумка налётчика.
// Мягкий корпус со швами, молнии, стропы с пряжками. Лямки лежат по телу, корпус пухнет, когда внутри есть добыча.
//
// createBags(THREE, TX, torsoPt) → { make(kind, { female, puff, ghost }) } → Group с userData.set(заполнено 0…1, фаза шага, ход)

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function createBags(THREE, TX, torsoPt) {
  const V3 = THREE.Vector3, Y0 = 1.27; // кость груди, от неё считаются координаты
  const mats = new Map(), geos = new Map();
  const once = (map, k, f) => { let v = map.get(k); if (!v) { v = f(); map.set(k, v); } return v; };
  const cloth = (c, fab = "nylon", nk = 1.5) => once(mats, "c" + c + fab + nk, () => TX.mat(fab, { color: c, uv: true, size: 0.22, nk, rough: 1, macro: 0.1 }));
  const hard = (c, r = 0.5, m = 0) => once(mats, "h" + c + r + m, () => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
  const flat = (c) => once(mats, "f" + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, transparent: true, opacity: 0.45, depthWrite: false }));

  // мягкая коробка: рёбра круглые, бока надуты, низ тяжелее, ткань в лёгких складках
  function pillow(w, h, d, o = {}) {
    return once(geos, "p" + JSON.stringify([w, h, d, o]), () => {
      const n = o.seg || 14, g = new THREE.BoxGeometry(2, 2, 2, n, n, n), P = g.attributes.position, uv = g.attributes.uv, e = o.e || 4.5, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        const L = Math.pow(Math.pow(Math.abs(x), e) + Math.pow(Math.abs(y), e) + Math.pow(Math.abs(z), e), 1 / e);
        let a = x / L, b = y / L, c = z / L;
        const sag = 1 + (o.sag ?? 0.06) * -b;
        const wr = (o.wr ?? 0.012) * (Math.sin(a * 5.1 + b * 7.7 + 1) * Math.sin(b * 6.3 - c * 4.1) + 0.5 * Math.sin(a * 13 + b * 9 + c * 7));
        a *= sag * (1 + wr); c *= sag * (1 + wr * 2); b *= 1 + wr * 0.6;
        const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i));
        P.setXYZ(i, (a * w) / 2, (b * h) / 2, (c * d) / 2);
        uv.setXY(i, ax > 0.5 ? (c * d) / 2 : (a * w) / 2, ay > 0.5 ? (c * d) / 2 : (b * h) / 2);
      }
      // нормали гладкие через рёбра исходной коробки
      g.computeVertexNormals();
      const M = new Map(), key = (i) => `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`;
      for (let i = 0; i < P.count; i++) { const k = key(i), v = M.get(k) || new V3(); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); M.set(k, v); }
      for (let i = 0; i < P.count; i++) { const v = M.get(key(i)); const l = v.length() || 1; N.setXYZ(i, v.x / l, v.y / l, v.z / l); }
      return g;
    });
  }
  // лента по точкам [x,y,z]; out(p) — куда смотрит лицевая сторона
  function ribbon(pts, w, t, out, n = 40, closed = false) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed, "centripetal"), len = cv.getLength();
    const pos = [], nor = [], uv = [], ix = [], a = new V3(), T = new V3(), O = new V3(), S = new V3(), q = new V3();
    for (let i = 0; i <= n; i++) {
      cv.getPointAt(i / n, a); cv.getTangentAt(i / n, T);
      O.copy(out(a)); O.addScaledVector(T, -O.dot(T)).normalize(); S.crossVectors(T, O).normalize();
      const C = [[-1, 1, 0, 1], [1, 1, 0, 1], [1, 1, 1, 0], [1, -1, 1, 0], [1, -1, 0, -1], [-1, -1, 0, -1], [-1, -1, -1, 0], [-1, 1, -1, 0]];
      for (const [s, o, ns, no] of C) {
        q.copy(a).addScaledVector(S, (s * w) / 2).addScaledVector(O, (o * t) / 2); pos.push(q.x, q.y, q.z);
        q.set(0, 0, 0).addScaledVector(S, ns).addScaledVector(O, no); nor.push(q.x, q.y, q.z);
        uv.push((i / n) * len, (s * w) / 2);
      }
      if (i < n) for (let k = 0; k < 8; k += 2) { const b = i * 8 + k; ix.push(b, b + 8, b + 1, b + 1, b + 8, b + 9); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    return g;
  }
  const radial = (p) => new V3(p.x, 0.25 * Math.sign(p.y - 0.1) * (p.y > 0.12 ? 1 : 0), p.z * 1.4).normalize();
  // чьё тело обшиваем: Tp(угол, высота) — точка на одежде, Cx — место кости груди. По умолчанию старый человечек, у людей ПК-версии всё своё
  let Tp = torsoPt, Cx = [0, Y0, 0], Hit = null;
  // точка на теле в координатах груди, off — насколько над тканью
  function skin(a, y, f, puff, off) {
    const p = Tp(a, y, f, puff), r = Math.hypot(p[0], p[2]) || 1;
    return [p[0] * (1 + off / r), p[1] - Cx[1], p[2] * (1 + off / r) - Cx[2]];
  }
  // лямка рюкзака: со спины через плечо, по груди и под мышку назад
  function shoulderPath(s, f, puff, x0, off) {
    const at = (y, front) => { const wide = Math.abs(Tp(Math.PI / 2, y, f, puff)[0]), a = Math.asin(Math.min(1, x0 / wide)); return [s * (front ? a : Math.PI - a), y]; };
    let top = 1.3; for (let y = 1.3; y < 1.5; y += 0.002) if (Math.abs(Tp(Math.PI / 2, y, f, puff)[0]) >= x0) top = y;
    const L = [];
    for (const y of [1.33, 1.39, top - 0.02]) L.push(skin(...at(y, false), f, puff, off));
    L.push([s * x0, top - Cx[1] + off + 0.004, 0.012 - Cx[2]]);
    for (const y of [top - 0.022, 1.38, 1.31, 1.24]) L.push(skin(...at(y, true), f, puff, off));
    for (const [k, y] of [[0.3, 1.18], [0.55, 1.145], [0.78, 1.125]]) L.push(skin(s * (Math.asin(0.6) + (Math.PI - Math.asin(0.6) - 0.5) * k), y, f, puff, off));
    return L;
  }
  // ремень через грудь по диагонали: с плеча на бедро и обратно по спине
  function crossPath(s, f, puff, off) {
    let top = 1.3; for (let y = 1.3; y < 1.5; y += 0.002) if (Math.abs(Tp(Math.PI / 2, y, f, puff)[0]) >= 0.09) top = y;
    const L = [[s * 0.09, top - Cx[1] + off + 0.004, 0.01 - Cx[2]]];
    for (let k = 1; k < 7; k++) { const t = k / 7, y = top - 0.02 - t * (top - 1.12), a = s * (0.62 - t * 1.75); L.push(skin(a, y, f, puff, off)); }
    L.push(skin(-s * Math.PI * 0.5, 1.1, f, puff, off));
    for (let k = 1; k < 7; k++) { const t = k / 7, y = 1.1 + t * (top - 1.12), a = -s * (Math.PI * 0.5 + t * (Math.PI * 0.5 + 0.5)); L.push(skin(a, y, f, puff, off)); }
    L.push(L[0].slice());
    return L;
  }

  // Лямка по настоящей одежде: из середины тела пускаем лучи, берём дальнюю точку ткани и натягиваем ленту, чтобы не проваливалась в складки.
  // rays: [ox, oy, oz, dx, dy, dz] в координатах тела; отдаёт точки и нормали в координатах груди
  function drape(rays, w, off, closed) {
    const n = rays.length, R = rays.map((q) => q.slice()), r = new Float32Array(n), S = [], at = (i, t = r[i]) => new V3(R[i][0] + R[i][3] * t, R[i][1] + R[i][4] * t, R[i][2] + R[i][5] * t), nb = (i) => (closed ? [(i + n - 1) % n, (i + 1) % n] : [Math.max(0, i - 1), Math.min(n - 1, i + 1)]);
    for (let i = 0; i < n; i++) r[i] = Hit(...R[i]); for (let i = 0; i < n; i++) if (!r[i]) { const [a, b] = nb(i); r[i] = Math.max(r[a], r[b], 0.08); }
    for (let i = 0; i < n; i++) { const [a, b] = nb(i), T = at(b).sub(at(a)).normalize(), d = new V3(R[i][3], R[i][4], R[i][5]), sd = new V3().crossVectors(T, d).normalize(), e = [-1, 1].map((k) => Hit(R[i][0] + sd.x * k * w * 0.42, R[i][1] + sd.y * k * w * 0.42, R[i][2] + sd.z * k * w * 0.42, R[i][3], R[i][4], R[i][5]) || r[i]); const q = Math.max(-0.032, Math.min(0.032, e[1] - e[0])); S.push(sd.multiplyScalar(w * 0.84).addScaledVector(d, q).normalize()); r[i] = Math.max(r[i], (e[0] + e[1]) / 2); }
    // между точками тоже смотрим: на стёганой куртке лямка лежит по верху валиков, а не проваливается к строчкам
    const top = r.slice(); for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, a = R[i], b = R[j]; for (const t of [0.25, 0.5, 0.75]) { const q = a.map((v, k) => v + (b[k] - v) * t), l = Math.hypot(q[3], q[4], q[5]) || 1, d = Hit(q[0], q[1], q[2], q[3] / l, q[4] / l, q[5] / l); if (!d || Math.abs(d - (r[i] + r[j]) / 2) > 0.03) continue; if (t <= 0.5) top[i] = Math.max(top[i], d); if (t >= 0.5) top[j] = Math.max(top[j], d); } }
    for (let i = 0; i < n; i++) r[i] = top[i] + off;
    for (let k = 0; k < 40; k++) for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) { const [a, b] = nb(i), m = at(a).add(at(b)).multiplyScalar(0.5), t = (m.x - R[i][0]) * R[i][3] + (m.y - R[i][1]) * R[i][4] + (m.z - R[i][2]) * R[i][5]; if (t > r[i]) r[i] += (t - r[i]) * 0.8; }
    for (let k = 0; k < 2; k++) { const q = S.map((v, i) => { const [a, b] = nb(i); return v.clone().multiplyScalar(2).add(S[a]).add(S[b]).normalize(); }); q.forEach((v, i) => S[i].copy(v)); }
    const pts = R.map((_, i) => at(i)), N = pts.map((_, i) => { const [a, b] = nb(i), T = pts[b].clone().sub(pts[a]).normalize(), o = new V3().crossVectors(S[i], T).normalize(); return o.dot(new V3(R[i][3], R[i][4], R[i][5])) < 0 ? o.negate() : o; });
    const P = pts.map((p) => [p.x - Cx[0], p.y - Cx[1], p.z - Cx[2]]);
    const out = (p) => { let b = 0, bd = 9, c = 0, cd = 9; P.forEach((q, i) => { const e = Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z); if (e < bd) { c = b; cd = bd; b = i; bd = e; } else if (e < cd) { c = i; cd = e; } }); return N[b].clone().multiplyScalar(cd + 1e-5).addScaledVector(N[c], bd + 1e-5).normalize(); };
    return { P, out, near: (y, front) => { let b = 0, bd = 9; P.forEach((q, i) => { const e = Math.abs(q[1] + Cx[1] - y) + ((q[2] + Cx[2] < -0.03) === !!front ? 0 : 1); if (e < bd) { bd = e; b = i; } }); return { p: P[b], n: N[b] }; } };
  }
  const Zm = -0.03, ease = (t) => t * t * (3 - 2 * t);
  // рюкзак: со спины через плечо, по груди и под мышку назад к нижнему углу
  function overShoulder(s, f, low) {
    const X = f ? 0.108 : 0.128, L = [];
    for (let k = 0; k <= 16; k++) { const a = -0.35 + (k / 16) * (Math.PI + 0.35 + 0.12), x = X - 0.022 * ease(Math.max(0, 1 - k / 6)) - 0.006 * ease(Math.max(0, (k - 10) / 6)); L.push([s * x, 1.27, Zm, 0, Math.sin(a), Math.cos(a)]); }
    for (let k = 1; k <= 11; k++) { const t = k / 11, a = 0.72 + t * 1.78, y = 1.225 - 0.13 * ease(Math.min(1, t * 1.25)) + low * t; L.push([0, y, Zm, s * Math.sin(a), 0, -Math.cos(a)]); }
    return L;
  }
  // через грудь: сечение тела наклонной плоскостью от плеча к другому боку
  function crossBody(s, f) {
    const A = new V3(s * (f ? 0.1 : 0.118), 1.43, Zm), B = new V3(-s * 0.15, 1.08, Zm), c = A.clone().add(B).multiplyScalar(0.5), u = A.sub(B).normalize(), L = [];
    for (let k = 0; k < 44; k++) { const a = (k / 44) * Math.PI * 2; L.push([c.x, c.y, c.z, u.x * Math.cos(a), u.y * Math.cos(a), -Math.sin(a)]); }
    return L;
  }

  const LOOKS = {
    sling: { main: "#2b2e36", dark: "#16181d", acc: "#8a8f9a" }, pack: { main: "#39434f", dark: "#1a1e25", acc: "#d8772a" },
    sport: { main: "#1a1b1f", dark: "#0d0e11", acc: "#d9d6cc" }, heist: { main: "#1f2126", dark: "#0d0e11", acc: "#5d626c" },
    huge: { main: "#4b5236", dark: "#1c1f17", acc: "#e07a24" },
  };
  function make(kind, o = {}) {
    const g = new THREE.Group(), L = LOOKS[kind];
    if (!L) { g.userData.set = () => {}; return g; }
    const f = !!o.female, puff = o.key || +o.puff || 0, gh = o.ghost; Tp = o.surf || torsoPt; Cx = o.at || [0, Y0, 0]; Hit = o.hit || null;
    const main = gh ? flat("#c9ccd2") : cloth(L.main), dark = gh ? flat("#8a8d93") : cloth(L.dark, "nylon", 2), web = gh ? flat("#8a8d93") : cloth(L.dark, "denim", 1.6), acc = gh ? flat("#ffffff") : cloth(L.acc, "nylon", 1), pl = gh ? flat("#8a8d93") : hard("#0f1013", 0.45), st = gh ? flat("#ffffff") : hard("#9a9ea6", 0.32, 0.9);
    const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, P = g) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = !gh; q.receiveShadow = !gh; P.add(q); return q; };
    const back = Tp(Math.PI, 1.25, f, puff)[2] - Cx[2], up0 = Y0 - Cx[1];
    const box = once(geos, "box", () => new THREE.BoxGeometry(1, 1, 1));
    const bx = (m, x, y, z, w, h, d, P = g, rx = 0, ry = 0, rz = 0) => { const q = add(box, m, x, y, z, rx, ry, rz, P); q.scale.set(w, h, d); return q; };
    // корпус отдельно: он дышит и покачивается
    const body = new THREE.Group(); g.add(body);
    // у людей ПК-версии лямки натянуты на их одежду, у старых человечков лежат по формуле
    const taut = (key, rays, w, closed) => { const D = once(geos, "d" + kind + key + f + puff, () => { const q = drape(rays(), w, 0.009, closed); q.geo = ribbon(closed ? [...q.P, q.P[0]] : q.P, w, 0.009, q.out, closed ? 72 : 60); return q; }); add(D.geo, web); return D; };
    const clip = (D, y, w) => { const { p, n } = D.near(y, true), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, -1), n); for (const [m, W, h, d] of [[pl, w, 0.03, 0.013], [st, w * 0.62, 0.012, 0.0145]]) { const b = add(box, m, p[0] + n.x * 0.003, p[1] + n.y * 0.003, p[2] + n.z * 0.003); b.quaternion.copy(q); b.scale.set(W, h, d); } };
    const strap = (path, w = 0.045, key) => add(once(geos, "s" + kind + key + f + puff + w, () => ribbon(path(), w, 0.009, radial, 48)), web);
    // молния: лента с бегунком по контуру поверхности
    const zip = (pts, out, P = body) => { add(ribbon(pts, 0.016, 0.005, out, 26), dark, 0, 0, 0, 0, 0, 0, P); add(ribbon(pts, 0.006, 0.0075, out, 26), st, 0, 0, 0, 0, 0, 0, P); };
    const pull = (x, y, z, P = body, rz = 0) => { bx(st, x, y, z, 0.009, 0.014, 0.007, P, 0, 0, rz); bx(acc, x, y - 0.025, z + 0.002, 0.008, 0.034, 0.004, P, 0.1, 0, rz); };
    const buckle = (x, y, z, P, rx = 0, ry = 0, rz = 0, w = 0.05) => { bx(pl, x, y, z, w, 0.03, 0.011, P, rx, ry, rz); bx(st, x, y, z, w * 0.62, 0.012, 0.0125, P, rx, ry, rz); };

    let depth = 0.16, zc = 0;
    if (kind === "huge") {
      // экспедиционный рюкзак: выше плеч, клапан, нижний отсек, коврик под дном и стяжки
      depth = 0.27; zc = back + depth / 2 - 0.012; const F = () => new V3(0, 0, 1);
      add(pillow(0.39, 0.60, depth, { sag: 0.05 }), main, 0, 0.02, 0, 0, 0, 0, body); add(pillow(0.40, 0.17, depth * 1.05, { sag: -0.04, e: 3.4 }), dark, 0, -0.24, 0, 0, 0, 0, body);
      add(pillow(0.41, 0.15, depth * 1.12, { sag: -0.06, e: 3.6 }), dark, 0, 0.325, 0.006, 0.06, 0, 0, body); add(pillow(0.27, 0.075, 0.13, { sag: 0.05 }), main, 0, 0.36, 0.045, 0.12, 0, 0, body); // клапан с карманом
      add(pillow(0.29, 0.30, 0.10, { sag: 0.08 }), main, 0, 0.03, depth / 2 + 0.014, 0, 0, 0, body); add(pillow(0.23, 0.13, 0.07, { sag: 0.08 }), dark, 0, -0.05, depth / 2 + 0.062, 0, 0, 0, body);
      for (const s of [-1, 1]) {
        add(pillow(0.10, 0.36, 0.17, { sag: 0.08 }), main, s * 0.215, 0.02, 0, 0, 0, 0, body); add(pillow(0.095, 0.17, 0.15, { sag: 0.1 }), dark, s * 0.218, -0.21, 0, 0, 0, 0, body);
        add(new THREE.CylinderGeometry(0.036, 0.036, 0.25, 16), hard("#c8ccd2", 0.3, 0.8), s * 0.245, -0.06, 0.03, 0, 0, s * 0.05, body); add(new THREE.CylinderGeometry(0.02, 0.026, 0.035, 14), pl, s * 0.238, 0.08, 0.03, 0, 0, s * 0.05, body); // фляги
        for (const y of [0.16, -0.12]) { add(ribbon([[s * 0.268, y, -0.02], [s * 0.255, y, 0.07], [s * 0.17, y - 0.004, depth / 2 + 0.03]], 0.022, 0.006, (p) => new V3(s * Math.max(0, Math.abs(p.x) - 0.12) * 6, 0, 0.7).normalize(), 20), web, 0, 0, 0, 0, 0, 0, body); buckle(s * 0.225, y, depth / 2 - 0.018, body, 0, s * 0.7, 0, 0.034); }
        add(ribbon([[s * 0.105, 0.40, 0.05], [s * 0.107, 0.32, depth / 2 + 0.026], [s * 0.107, 0.16, depth / 2 + 0.075]], 0.026, 0.006, (p) => new V3(0, p.y > 0.36 ? 1 : 0.15, 1).normalize(), 24), web, 0, 0, 0, 0, 0, 0, body); buckle(s * 0.107, 0.19, depth / 2 + 0.072, body, -0.15, 0, 0, 0.04);
        for (const y of [-0.355, -0.355]) add(new THREE.TorusGeometry(0.083, 0.0065, 6, 26), web, s * 0.15, y, 0.03, 0, Math.PI / 2, 0, body);
      }
      // коврик: рулон с видимым витком на торцах
      const roll = add(new THREE.CylinderGeometry(0.078, 0.078, 0.54, 28), acc, 0, -0.355, 0.03, 0, 0, Math.PI / 2, body); roll.name = "roll"; for (const s of [-1, 1]) for (const r of [0.062, 0.044, 0.026]) add(new THREE.TorusGeometry(r, 0.0035, 5, 24), dark, s * 0.271, -0.355, 0.03, 0, Math.PI / 2, 0, body);
      zip([[-0.12, 0.12, 0.196], [0, 0.145, 0.204], [0.12, 0.12, 0.196]], F); pull(0.09, 0.126, 0.206, body, 0.2); zip([[-0.1, 0.005, 0.228], [0, 0.016, 0.234], [0.1, 0.005, 0.228]], F); pull(0.07, 0.008, 0.238, body, 0.2);
      for (let k = 0; k < 5; k++) bx(web, 0, 0.145 - k * 0.038 + 0.09, depth / 2 + (k < 1 ? 0.052 : 0.066), 0.05, 0.011, 0.006, body); add(new THREE.TorusGeometry(0.026, 0.0045, 7, 20), hard("#e07a24", 0.35, 0.6), 0.03, 0.185, depth / 2 + 0.078, 0, 0.5, 0, body).scale.set(0.72, 1.25, 1);
      add(new THREE.TorusGeometry(0.04, 0.008, 6, 18, Math.PI), web, 0, 0.385, -0.09, 0, 0, 0, body); bx(acc, 0, -0.045, depth / 2 + 0.099, 0.085, 0.045, 0.003, body); bx(dark, 0, -0.045, depth / 2 + 0.101, 0.06, 0.008, 0.003, body);
    }
    if (kind === "pack" || kind === "huge") {
      if (kind === "pack") {
      depth = 0.19; zc = back + depth / 2 - 0.012;
      add(pillow(0.3, 0.46, depth, { sag: 0.05 }), main, 0, 0, 0, 0, 0, 0, body);
      add(pillow(0.285, 0.12, depth * 1.03, { sag: -0.05, e: 3.4 }), dark, 0, 0.19, 0.002, 0, 0, 0, body);           // клапан
      add(pillow(0.235, 0.2, 0.09, { sag: 0.08 }), main, 0, -0.09, depth / 2 + 0.008, 0, 0, 0, body);                // передний карман
      for (const s of [-1, 1]) { add(pillow(0.07, 0.17, 0.12, { sag: 0.1 }), dark, s * 0.152, -0.11, 0.004, 0, 0, 0, body); add(new THREE.TorusGeometry(0.035, 0.004, 6, 16), web, s * 0.16, -0.022, 0.004, Math.PI / 2, 0, 0, body); }
      const F = () => new V3(0, 0, 1);
      zip([[-0.1, -0.03, 0.137], [0, 0.0, 0.147], [0.1, -0.03, 0.137]].map((p) => [p[0], p[1] + 0.005, p[2] + 0.004]), F); pull(0.075, -0.018, 0.149, body, 0.2);
      const up = (p) => new V3(p.x * 0.4, 0.4, p.z).normalize();
      zip(Array.from({ length: 13 }, (_, k) => { const a = -1.45 + (k / 12) * 2.9; return [Math.sin(a) * 0.146, 0.128 + Math.cos(a) * 0.012, Math.cos(a) * 0.094 + 0.006]; }), up); pull(-0.09, 0.128, 0.088);
      for (const s of [-1, 1]) { add(ribbon([[s * 0.075, 0.24, 0.02], [s * 0.078, 0.2, depth / 2 + 0.006], [s * 0.078, 0.05, depth / 2 + 0.014]], 0.024, 0.006, (p) => new V3(0, p.y > 0.21 ? 1 : 0.1, 1).normalize(), 24), web, 0, 0, 0, 0, 0, 0, body); buckle(s * 0.078, 0.075, depth / 2 + 0.018, body, 0, 0, 0, 0.036); }
      add(new THREE.TorusGeometry(0.035, 0.007, 6, 18, Math.PI), web, 0, 0.225, -0.06, 0, 0, 0, body);               // ручка
      bx(acc, 0, -0.11, depth / 2 + 0.056, 0.062, 0.036, 0.003, body); bx(dark, 0, -0.11, depth / 2 + 0.058, 0.044, 0.007, 0.003, body);
      }
      if (Hit) { const D = [-1, 1].map((s) => taut("sh" + s, () => overShoulder(s, f, 0), 0.05)); D.forEach((q) => clip(q, 1.23, 0.056)); const e = D.map((q) => q.near(1.325, true)), z = Math.max(0.05, Hit(0, 1.3, Zm, 0, 0, -1), Hit(0, 1.325, Zm, 0, 0, -1), Hit(0, 1.35, Zm, 0, 0, -1)) + 0.012, m = [0, 1.325 - Cx[1], Zm - z - Cx[2]]; add(once(geos, "chest" + f + puff, () => ribbon([e[0].p, m, e[1].p], 0.02, 0.006, radial, 20)), web); buckle(m[0], m[1], m[2] - 0.003, g, 0, 0, 0, 0.034); }
      else { for (const s of [-1, 1]) { strap(() => shoulderPath(s, f, puff, 0.093, 0.016), 0.052, "sh" + s); const p = skin(s * 0.62, 1.2, f, puff, 0.026); buckle(p[0], p[1], p[2], g, 0, -s * 0.6, 0); }
      const c0 = skin(0.52, 1.33, f, puff, 0.014), c1 = skin(0, 1.325, f, puff, 0.014), c2 = skin(-0.52, 1.33, f, puff, 0.014);
      add(once(geos, "chest" + f + puff, () => ribbon([c0, c1, c2], 0.02, 0.006, radial, 20)), web); buckle(c1[0], c1[1], c1[2] - 0.003, g, 0, 0, 0, 0.034); }
    } else if (kind === "sling") {
      depth = 0.09; zc = back + depth / 2 - 0.004;
      body.rotation.z = -0.62;
      add(pillow(0.3, 0.18, depth, { sag: 0.03, e: 3.8 }), main, 0, 0, 0, 0, 0, 0, body);
      add(pillow(0.2, 0.11, 0.05, { sag: 0.04 }), dark, -0.02, -0.02, depth / 2 + 0.002, 0, 0, 0, body);
      const F = (p) => new V3(p.x, p.y * 2, 0.12).normalize();
      zip([[-0.12, 0.05, 0.042], [-0.05, 0.064, 0.043], [0.05, 0.064, 0.043], [0.12, 0.05, 0.042]], F); pull(0.09, 0.052, 0.05);
      zip([[-0.1, 0.018, depth / 2 + 0.024], [-0.02, 0.026, depth / 2 + 0.027], [0.06, 0.018, depth / 2 + 0.024]], () => new V3(0, 0.3, 1)); pull(0.04, 0.018, depth / 2 + 0.028);
      bx(acc, -0.02, -0.035, depth / 2 + 0.028, 0.05, 0.02, 0.003, body);
      if (Hit) clip(taut("x", () => crossBody(-1, f), 0.042, true), 1.33, 0.046);
      else { strap(() => crossPath(-1, f, puff, 0.016), 0.042, "x"); const p = skin(-0.25, 1.33, f, puff, 0.024); buckle(p[0], p[1], p[2], g, 0, 0.2, 0.75); }
    } else {
      // цилиндрическая сумка поперёк спины: спортивная — через плечо, налётчика — на двух лямках
      const heist = kind === "heist", W = heist ? 0.62 : 0.58, H = heist ? 0.33 : 0.29;
      depth = heist ? 0.28 : 0.25; zc = back + depth / 2 - 0.016;
      body.rotation.z = heist ? -0.2 : -0.36;
      add(pillow(W, H, depth, { sag: 0.07, e: 3.3, seg: 18, wr: 0.016 }), main, 0, 0, 0, 0, 0, 0, body);
      // торцы: тёмные вставки с кантом
      for (const s of [-1, 1]) { add(pillow(0.1, H * 0.93, depth * 0.94, { sag: 0.07, e: 3 }), dark, s * (W / 2 - 0.042), 0, 0, 0, 0, 0, body); const t = add(new THREE.TorusGeometry(1, 0.03, 8, 36), web, s * (W / 2 - 0.082), -0.002, 0, 0, Math.PI / 2, 0, body); t.scale.set(depth * 0.49, H * 0.49, 0.12); }
      const top = () => new V3(0, 1, 0.25).normalize(), fr = (p) => new V3(0, p.y, p.z).normalize();
      zip(Array.from({ length: 7 }, (_, k) => [-W * 0.36 + (k / 6) * W * 0.72, H * 0.485, depth * 0.1]), top); pull(W * 0.28, H * 0.49, depth * 0.13);
      // стропы вокруг корпуса, из них же ручки
      for (const s of [-1, 1]) {
        const x = s * W * 0.2, ring = Array.from({ length: 14 }, (_, k) => { const a = -0.5 + (k / 13) * 3.9; return [x, Math.cos(a) * H * 0.52, Math.sin(a) * depth * 0.53]; });
        add(ribbon(ring, 0.03, 0.006, fr, 40), web, 0, 0, 0, 0, 0, 0, body);
      }
      for (const z of [0.02, 0.075]) add(ribbon([[-W * 0.2, H * 0.46, z], [-W * 0.12, H * 0.56, z], [0, H * 0.61, z + 0.01], [W * 0.12, H * 0.56, z], [W * 0.2, H * 0.46, z]], 0.026, 0.008, () => new V3(0, 0.3, 1).normalize(), 26), web, 0, 0, 0, 0, 0, 0, body);
      bx(dark, 0, H * 0.6, 0.055, 0.1, 0.03, 0.045, body);
      // карман спереди
      add(pillow(W * 0.33, H * 0.5, 0.05, { sag: 0.06 }), dark, 0, -H * 0.08, depth / 2 - 0.004, 0, 0, 0, body);
      zip([[-W * 0.13, H * 0.09, depth / 2 + 0.02], [0, H * 0.1, depth / 2 + 0.023], [W * 0.13, H * 0.09, depth / 2 + 0.02]], () => new V3(0, 0.25, 1)); pull(W * 0.09, H * 0.09, depth / 2 + 0.025);
      if (!heist) for (const [y, w] of [[-0.1, 0.1], [-0.17, 0.07]]) bx(acc, 0, H * y, depth / 2 + 0.022, w, 0.011, 0.003, body); else bx(acc, 0, -H * 0.14, depth / 2 + 0.022, 0.05, 0.018, 0.003, body);
      if (Hit && heist) for (const s of [-1, 1]) clip(taut("sh" + s, () => overShoulder(s, f, 0), 0.052), 1.23, 0.058);
      else if (Hit) { const D = taut("x", () => crossBody(-1, f), 0.05, true); clip(D, 1.33, 0.056); }
      else if (heist) for (const s of [-1, 1]) { strap(() => shoulderPath(s, f, puff, 0.093, 0.016), 0.055, "sh" + s); const p = skin(s * 0.62, 1.2, f, puff, 0.026); buckle(p[0], p[1], p[2], g, 0, -s * 0.6, 0); }
      else { strap(() => crossPath(-1, f, puff, 0.016), 0.05, "x"); const p = skin(-0.25, 1.33, f, puff, 0.024); buckle(p[0], p[1], p[2], g, 0, 0.2, 0.75, 0.055); add(once(geos, "pad" + f + puff, () => ribbon(crossPath(-1, f, puff, 0.019).slice(0, 4), 0.066, 0.014, radial, 24)), dark); }
    }
    // сшить по материалам: иначе у рюкзака тридцать отдельных сеток, а с рюкзаками ходит полгорода
    const fuse = (P, key) => {
      const by = new Map(); for (const q of [...P.children]) if (q.isMesh && !q.name) { if (!by.has(q.material)) by.set(q.material, []); by.get(q.material).push(q); P.remove(q); } let i = 0;
      for (const [m, S] of by) {
        const geo = once(geos, "fuse" + key + "." + i++, () => mergeGeometries(S.map((q) => {
          q.updateMatrix(); const e = q.geometry.clone().applyMatrix4(q.matrix), n = e.attributes.position.count; e.morphAttributes = {}; for (const k of Object.keys(e.attributes)) if (!["position", "normal", "uv"].includes(k)) e.deleteAttribute(k);
          if (!e.attributes.uv) e.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2)); if (!e.index) e.setIndex(Array.from({ length: n }, (_, k) => k)); return e;
        })));
        const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = !gh; P.add(q);
      }
    };
    fuse(body, kind + (gh ? "g" : "")); fuse(g, kind + (gh ? "g" : "") + f + puff + (Hit ? "h" : ""));
    const y0 = { pack: -0.02, sling: 0.0, sport: -0.13, heist: -0.05, huge: 0.03 }[kind], z0 = zc, rz = body.rotation.z;
    // пустая сумка плоская и обвисшая, полная — тугая
    g.userData.set = (fill, phase = 0, gait = 0) => {
      const k = Math.max(0, Math.min(1.25, fill)), th = 0.62 + 0.46 * Math.pow(k, 0.7);
      const sw = gait * Math.sin(phase) * (0.02 + 0.03 * k), up = gait * Math.abs(Math.cos(phase)) * 0.012;
      body.scale.set(0.96 + 0.05 * k, 0.95 + 0.06 * k, th);
      body.position.set(sw * 0.2, up0 + y0 - 0.012 * (1 - k) + up, back - 0.012 + (z0 - back + 0.012) * th);
      body.rotation.set(gait * 0.03, 0, rz + sw);
    };
    g.userData.set(0.3);
    g.userData.kind = kind;
    return g;
  }
  return { make, pillow, ribbon };
}
