// Машины: кузов из carbody.js, колёса, зеркала, номера, мигалки. Модель смотрит в −z.
// Геометрия считается один раз на модель и делится между всеми машинами этой модели: на машину 3–4 вызова отрисовки.
// createCars(THREE, renderer, TX) → { init(RIDES), build(spec, color, opts) → { g, lights }, tick(scene, cam), setEnv(k) }

import { createBodies } from "./carbody.js";

export function createCars(THREE, renderer, TX) {
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;

  // ───────── отражения: небо, горизонт, асфальт и пара ярких «окон» для бликов ─────────
  let envMap = null;
  try {
    const sc = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(10, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `varying vec3 vP;
        void main(){
          float h = normalize(vP).y;
          vec3 top = vec3(0.42,0.62,0.9), hor = vec3(0.92,0.94,0.96), gr = vec3(0.22,0.21,0.2);
          vec3 c = h > 0. ? mix(hor, top, pow(h, 0.6)) : mix(hor * 0.7, gr, pow(-h, 0.35));
          // полосы домов на горизонте дают реалистичные блики на боках
          float b = step(0.0, h) * step(h, 0.18) * (0.55 + 0.45 * step(0.5, fract(atan(vP.z, vP.x) * 5.0)));
          c = mix(c, vec3(0.38,0.37,0.36), b * 0.7);
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    sc.add(new THREE.Mesh(skyGeo, skyMat));
    // солнце и софтбоксы
    const lamp = (x, y, z, s, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.4), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
    lamp(4, 7, -3, 3, "#fff8e8");
    lamp(-6, 4, 4, 4, "#e8f0ff");
    lamp(0, 8, 0, 5, "#ffffff");
    const pm = new THREE.PMREMGenerator(renderer);
    envMap = pm.fromScene(sc, 0.03).texture;
    pm.dispose();
    skyGeo.dispose(); skyMat.dispose();
  } catch (e) { envMap = null; }

  // ───────── материалы ─────────
  const bodies = createBodies(THREE, TX);
  const paints = new Map();
  const allEnv = [];
  const reg = (m) => { if (m.envMap) allEnv.push(m); return m; };
  // liv: 1 полиция, 2 такси
  function paint(hex, liv = 0) {
    const key = hex + liv; let m = paints.get(key);
    if (m) return m;
    m = reg(bodies.dress(new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.42, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.04, envMap, envMapIntensity: 1 }), liv));
    paints.set(key, m);
    return m;
  }
  // железо и пластик одним куском: тёмное матовое, светлое блестит как хром
  const hardM = (o) => { const m = reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5, envMap, envMapIntensity: 1, ...o })); m.customProgramCacheKey = () => "hard1"; m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <metalnessmap_fragment>", "float hl = smoothstep(0.10, 0.38, min(vColor.r, min(vColor.g, vColor.b))); float metalnessFactor = hl;").replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.72, 0.2, smoothstep(0.10, 0.38, min(vColor.r, min(vColor.g, vColor.b))));"); }; return m; };
  const MAT = { trim: reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, envMap, envMapIntensity: 0.5 })), hard: hardM() };
  MAT.parked = MAT.hard;
  const K = new Map([[MAT.trim, 0.5], [MAT.hard, 1.05]]);
  // настоящие панорамы улицы вместо нарисованного неба: днём одна, ночью другая
  const envs = { day: null, night: null };
  let cur = envMap;
  const users = [];
  Promise.all([TX.envMap("env_day"), TX.envMap("env_night")]).then(([d, n]) => { envs.day = d; envs.night = n; }).catch(() => {});
  function setEnv(k, night = 0) {
    const e = envs.day ? (night > 0.55 ? envs.night : envs.day) : envMap;
    const mul = envs.day ? (night > 0.55 ? 0.72 : 0.95 * (1 - night)) : k;
    if (e !== cur) { cur = e; for (const m of allEnv) { m.envMap = e; m.needsUpdate = true; } for (const f of users) f(e); }
    for (const m of allEnv) m.envMapIntensity = (K.get(m) || 0.74) * mul;
    return mul;
  }

  // ───────── сборщик треугольников по корзинам ─────────
  function Bucket() {
    return { pos: [], nor: [], col: [] };
  }
  const tmpC = new THREE.Color(), tv = new V3(), tn = new V3(), nm = new THREE.Matrix3();
  function put(B, geo, mat, color) {
    const own = color === "own" ? geo.attributes.color : null; // цвет из самой геометрии
    if (!own) tmpC.set(color || "#ffffff");
    nm.getNormalMatrix(mat);
    const P = geo.attributes.position, N = geo.attributes.normal, idx = geo.index;
    const cnt = idx ? idx.count : P.count;
    const flip = mat.determinant() < 0;
    for (let k = 0; k < cnt; k += 3) {
      for (let q = 0; q < 3; q++) {
        const i = idx ? idx.getX(k + (flip ? 2 - q : q)) : k + (flip ? 2 - q : q);
        tv.fromBufferAttribute(P, i).applyMatrix4(mat);
        tn.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        if (own) tmpC.setRGB(own.getX(i), own.getY(i), own.getZ(i));
        B.pos.push(tv.x, tv.y, tv.z); B.nor.push(tn.x, tn.y, tn.z); B.col.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
  }
  function toGeo(B) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3));
    g.computeBoundingSphere();
    return g;
  }
  const T = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
    new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));

  // примитивы
  const rbox = (() => {
    // коробка со скруглёнными рёбрами
    const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4), p = g.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const c = new V3(Math.max(-0.38, Math.min(0.38, v.x)), Math.max(-0.38, Math.min(0.38, v.y)), Math.max(-0.38, Math.min(0.38, v.z)));
      const d = v.clone().sub(c);
      if (d.length() > 0) d.setLength(0.12);
      p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z);
    }
    g.computeVertexNormals();
    return g;
  })();
  const PR = {
    box: new THREE.BoxGeometry(1, 1, 1), rbox,
    sph: new THREE.SphereGeometry(1, 14, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  };

  // ───────── колёса: шина, обод с глубиной, спицы. Ось вдоль x, лицо в +x, радиус 1 ─────────
  const RUB = "#141517", tri = (B, p, c) => { const [a, b, d] = p, u = b.clone().sub(a), v = d.clone().sub(a), n = u.cross(v).normalize(); tmpC.set(c); for (const q of p) { B.pos.push(q.x, q.y, q.z); B.nor.push(n.x, n.y, n.z); B.col.push(tmpC.r, tmpC.g, tmpC.b); } };
  const quad = (B, a, b, c, d, col) => { tri(B, [a, b, c], col); tri(B, [a, c, d], col); };
  function lathe(B, pts, seg, col) { // pts: [радиус, x]
    if (pts[0][0] > pts[pts.length - 1][0]) { pts = [...pts].reverse(); if (Array.isArray(col)) col = [...col].reverse(); } // лицо смотрит в +x, когда радиус растёт
    for (let j = 0; j < pts.length - 1; j++) { const [r0, x0] = pts[j], [r1, x1] = pts[j + 1], l = Math.hypot(r1 - r0, x1 - x0) || 1, nr = (x0 - x1) / l, nx = (r1 - r0) / l; tmpC.set(Array.isArray(col) ? col[j] : col);
      for (let k = 0; k < seg; k++) { const V = (r, x, a) => { B.pos.push(x, Math.cos(a) * r, Math.sin(a) * r); B.nor.push(nx, Math.cos(a) * nr, Math.sin(a) * nr); B.col.push(tmpC.r, tmpC.g, tmpC.b); }, a = (k / seg) * Math.PI * 2, b = ((k + 1) / seg) * Math.PI * 2; V(r0, x0, a); V(r1, x1, a); V(r1, x1, b); V(r0, x0, a); V(r1, x1, b); V(r0, x0, b); } }
  }
  // спица: клин от ступицы к ободу, с гранью посередине
  function spoke(B, ang, r0, r1, w0, w1, x0, x1, col, dep = 0.12, skew = 0) {
    const P = (r, w, x) => { const a = ang + skew * (r - r0) / (r1 - r0), c = Math.cos(a), s = Math.sin(a); return new V3(x, c * r - s * w, s * r + c * w); };
    const a = P(r0, -w0, x0 - 0.02), b = P(r1, -w1, x1 - 0.02), c = P(r1, w1, x1 - 0.02), d = P(r0, w0, x0 - 0.02), m0 = P(r0, 0, x0), m1 = P(r1, 0, x1), a2 = P(r0, -w0, x0 - dep), b2 = P(r1, -w1, x1 - dep), c2 = P(r1, w1, x1 - dep), d2 = P(r0, w0, x0 - dep), dk = new THREE.Color(col).multiplyScalar(0.55);
    quad(B, a, b, m1, m0, col); quad(B, m0, m1, c, d, col); quad(B, a2, b2, b, a, dk); quad(B, d, c, c2, d2, dk);
  }
  const STYLE = { kopeyka: 0, diga: 0, niva: 0, pickup: 1, solaris: 1, sedan: 1, mini: 1, camry: 2, bmw: 2, merin: 2, kruzak: 2, tesla: 5, gelik: 3, urus: 3, porsche: 3, lambo: 3, ferrari: 3, bugatti: 3, rolls: 4, maybach: 4 };
  const styleOf = (S) => STYLE[S.id === "police" ? "sedan" : S.id === "taxi" ? "solaris" : S.id] ?? 1;
  function wheelInto(B, style, lo) {
    const seg = lo ? 12 : 30, SV = "#c4c9cf", DK = "#26282c", rimC = style === 3 ? DK : SV;
    lathe(B, lo ? [[0.7, 0.3], [0.93, 0.335], [1, 0.24], [1, -0.26], [0.7, -0.33]] : [[0.72, 0.3], [0.78, 0.335], [0.9, 0.34], [0.965, 0.305], [1, 0.235], [1, 0.05], [0.985, 0.045], [0.985, 0.025], [1, 0.02], [1, -0.24], [0.96, -0.31], [0.72, -0.33]], seg, RUB);
    if (lo) { lathe(B, [[0, 0.24], [0.2, 0.26], [0.72, 0.3]], 12, ["#9a9fa6", "#6d7177"]); return; }
    lathe(B, [[0.735, 0.305], [0.7, 0.32], [0.665, 0.3], [0.64, 0.2], [0.62, -0.08]], seg, [rimC, rimC, style === 3 ? "#1b1d20" : "#8d9299", "#3a3d42"]);
    lathe(B, [[0.63, -0.08], [0.0, -0.08]], 16, "#0c0d0f");
    if (style === 0) { lathe(B, [[0.67, 0.27], [0.52, 0.2], [0.34, 0.25], [0.22, 0.24]], seg, ["#aeb3b9", "#9ea3aa", "#b8bdc3"]); lathe(B, [[0.24, 0.24], [0.2, 0.31], [0, 0.33]], 16, ["#dfe3e8", "#eef1f4"]); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; put(B, PR.cyl8, T(0.222, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.045, 0.02, 0.045, 0, 0, Math.PI / 2), "#101114"); } return; }
    if (style === 1) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; spoke(B, a, 0.14, 0.68, 0.1, 0.13, 0.26, 0.3, SV, 0.14); }
    if (style === 2) for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + (k % 2 ? -0.1 : 0.1); spoke(B, a, 0.15, 0.68, 0.045, 0.05, 0.25, 0.305, SV, 0.12); }
    if (style === 3) for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; spoke(B, a, 0.14, 0.42, 0.075, 0.07, 0.24, 0.27, "#34373c", 0.13); spoke(B, a + 0.02, 0.4, 0.69, 0.045, 0.04, 0.27, 0.31, "#34373c", 0.12, 0.24); spoke(B, a - 0.02, 0.4, 0.69, 0.045, 0.04, 0.27, 0.31, "#34373c", 0.12, -0.24); }
    if (style === 4) { for (let k = 0; k < 18; k++) spoke(B, (k / 18) * Math.PI * 2, 0.26, 0.68, 0.035, 0.07, 0.27, 0.3, "#d5dade", 0.08, 0.1); lathe(B, [[0.28, 0.27], [0.25, 0.31], [0, 0.33]], 20, ["#eef1f4", "#dfe3e8"]); return; }
    if (style === 5) for (let k = 0; k < 7; k++) spoke(B, (k / 7) * Math.PI * 2, 0.12, 0.69, 0.07, 0.2, 0.27, 0.3, k % 2 ? "#5d6268" : "#6a6f76", 0.1, 0.3);
    lathe(B, [[0.17, 0.2], [0.15, 0.285], [0, 0.295]], 16, [SV, style === 3 ? "#8d9299" : "#e2e6ea"]);
  }
  // колпак зеркала: полусфера с плоской стороной назад
  const cap = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI, 0, Math.PI).rotateY(Math.PI);
  const wheelGeos = new Map();
  function wheelGeo(style) { let g = wheelGeos.get(style); if (!g) { const B = Bucket(); wheelInto(B, style); g = toGeo(B); wheelGeos.set(style, g); } return g; }
  const wheelW = (S) => S.wr * (S.price > 90000 && S.wr < 0.4 ? 1.16 : 1) * 1.0;

  // ───────── модель: кузов, железо, колёса ─────────
  const cache = new Map();
  function model(S, lo = false) {
    const key = S.id + ":" + Number(lo);
    let m = cache.get(key);
    if (!m) { m = makeModel(S, lo); cache.set(key, m); }
    return m;
  }
  function makeModel(S, lo) {
    const b = bodies.body(S, !!lo), F = b.F, { q, L, hw, gc, wr, kb } = F, [w0, w1, w2, w3] = q.w, z = F.z, h = Bucket(), pnt = Bucket(), whl = Bucket(), BLK = "#121316", CR = "#e4e8ec";
    const sideX = (d, y) => { const yB = F.belt(d); return F.plan(d) * F.side(Math.max(0, Math.min(1, (y - gc) / (yB - gc)))); }, faceZ = (y) => -L / 2 + F.rake(y, 0), backZ = (y) => L / 2 + F.rake(y, L);
    const bar = (B, front, y, hh, dep, xm, inset, col, n = 12) => { for (let k = 0; k < n; k++) { const Z = (x) => { const e = front ? q.pf : q.pr, d = e[0] * (1 - Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / hw), e[1])), 1 / e[1])); return front ? -L / 2 + d - inset : L / 2 - d + inset; }, xa = -xm + (2 * xm * k) / n, xb = -xm + (2 * xm * (k + 1)) / n, za = Z(xa), zb = Z(xb); put(B, PR.box, T((xa + xb) / 2, y, (za + zb) / 2, Math.hypot(xb - xa, zb - za) + 0.012, hh, dep, 0, -Math.atan2(zb - za, xb - xa), 0), col); } };
    const wx = hw - 0.125, W4 = [];
    for (const [i, a] of q.a.entries()) for (const sx of [-1, 1]) W4.push([sx * wx, wr, z(a), sx, i]);
    const wb = Bucket(); wheelInto(wb, styleOf(S), !!lo); const wg = toGeo(wb);
    for (const [x, y, zz, sx] of W4) put(whl, wg, T(x, y, zz, wheelW(S), wr, wr, 0, sx < 0 ? Math.PI : 0, 0), "own");
    // диск и суппорт за спицами
    if (!lo) for (const [x, y, zz, sx] of W4) { put(h, PR.cyl, T(x + sx * 0.015, y, zz, wr * 0.56, 0.02, wr * 0.56, 0, 0, Math.PI / 2), "#8f949a"); put(h, PR.box, T(x + sx * 0.03, y + wr * 0.32, zz + wr * 0.22, 0.05, wr * 0.26, wr * 0.34, 0.6, 0, 0), S.price > 60000 ? "#8f1414" : "#1d1e21"); }
    // зеркала
    const dm = w0 + (F.sq > 0.4 ? 0.34 : 0.5) + (q.sl > 1 ? 0.12 : 0), my = F.belt(dm) + 0.085, mx = F.plan(dm) * kb;
    for (const sx of [-1, 1]) {
      put(h, PR.box, T(sx * (mx + 0.03), my - 0.045, z(dm), 0.12, 0.028, 0.07), BLK);
      put(pnt, cap, T(sx * (mx + 0.115), my + 0.012, z(dm) + 0.05, 0.105, 0.07, 0.115, 0, sx * 0.12, 0), "#fff");
      if (!lo) put(h, PR.sph, T(sx * (mx + 0.115), my + 0.012, z(dm) + 0.05, 0.094, 0.06, 0.01, 0, sx * 0.12, 0), "#39414a");
    }
    if (!lo) {
      // ручки дверей
      const two = q.dr[1] === q.dr[2], hc = S.chrome ? CR : BLK;
      for (const d of two ? [q.dr[1] - 0.17] : [q.dr[1] - 0.15, q.dr[2] - 0.17]) for (const sx of [-1, 1]) { const y = F.belt(d) - 0.125; if (S.chrome || S.price < 9000) put(h, PR.rbox, T(sx * (sideX(d, y) + 0.012), y, z(d), 0.028, 0.03, 0.19), hc); else put(pnt, PR.rbox, T(sx * (sideX(d, y) + 0.01), y, z(d), 0.026, 0.032, 0.19), "#fff"); }
      // плавник антенны
      if (S.price > 4000 && !q.bed) put(pnt, PR.sph, T(0, F.top(w2 - 0.12) + 0.002, z(w2) - 0.12, 0.018, 0.045, 0.1, 0.25, 0, 0), "#fff");
    }
    // рамки номеров
    const pf = q.pl ? q.pl[0] : gc + 0.2, pr = q.pl ? q.pl[1] : q.t - 0.24;
    put(h, PR.box, T(0, pf, faceZ(pf) - 0.004, 0.545, 0.135, 0.03), BLK); put(h, PR.box, T(0, pr, backZ(pr) + 0.004, 0.545, 0.135, 0.03), BLK);
    // хромированные бампера классики, фигурка на капоте
    if (S.id === "kopeyka") { bar(h, true, 0.47, 0.085, 0.07, hw * 0.98, 0.05, CR); bar(h, false, 0.47, 0.085, 0.07, hw * 0.98, 0.05, CR); for (const s of [-1, 1]) for (const f of [-1, 1]) put(h, PR.rbox, T(s * 0.42, 0.47, f * (L / 2 + 0.07), 0.07, 0.16, 0.06), BLK); }
    if (S.id === "rolls") { put(h, PR.cyl8, T(0, q.n + 0.005, -L / 2 + 0.05, 0.035, 0.03, 0.035), CR); put(h, PR.sph, T(0, q.n + 0.055, -L / 2 + 0.05, 0.016, 0.05, 0.03, -0.4, 0, 0), CR); for (const s of [-1, 1]) put(h, PR.sph, T(s * 0.022, q.n + 0.075, -L / 2 + 0.075, 0.008, 0.014, 0.045, -0.5, s * 0.5, 0), CR); }
    // спойлеры
    if (S.spoiler === "wing") { put(pnt, PR.rbox, T(0, q.t + 0.3, L / 2 - 0.2, S.Wd * 0.86, 0.035, 0.32, -0.1, 0, 0), "#fff"); for (const s of [-1, 1]) { put(h, PR.box, T(s * S.Wd * 0.26, q.t + 0.14, L / 2 - 0.24, 0.03, 0.32, 0.16, -0.25, 0, 0), BLK); put(pnt, PR.rbox, T(s * S.Wd * 0.43, q.t + 0.31, L / 2 - 0.2, 0.02, 0.12, 0.34), "#fff"); } }
    else if (S.spoiler === "duck") put(pnt, PR.rbox, T(0, q.t + 0.035, L / 2 - 0.2, S.Wd * 0.74, 0.05, 0.26, -0.24, 0, 0), "#fff");
    else if (S.spoiler === "lip") put(pnt, PR.rbox, T(0, q.t + 0.012, L / 2 - 0.1, S.Wd * 0.64, 0.028, 0.12, -0.18, 0, 0), "#fff");
    // рейлинги и багажник на крыше
    if (S.rack) { const r0 = z(w1) + 0.15, r1 = z(w2) - 0.1, len = r1 - r0, x = hw * 0.62; for (const s of [-1, 1]) { put(h, PR.rbox, T(s * x, q.h + 0.03, (r0 + r1) / 2, 0.045, 0.045, len), BLK); for (const e of [r0, r1]) put(h, PR.box, T(s * x, q.h - 0.02, e, 0.05, 0.08, 0.08), BLK); } if (!lo) for (const t of [0.12, 0.5, 0.88]) put(h, PR.box, T(0, q.h + 0.055, r0 + len * t, x * 2, 0.022, 0.06), "#1a1b1e"); }
    // запаска на задней двери
    if (S.spare) { put(h, wg, T(0, 0.98 + (F.sq > 0.9 ? 0.06 : -0.06), L / 2 + 0.1, wr, wr * 0.94, wr * 0.94, 0, -Math.PI / 2, 0), "own"); put(h, PR.cyl, T(0, 0.98 + (F.sq > 0.9 ? 0.06 : -0.06), L / 2 + 0.02, 0.12, 0.1, 0.12, Math.PI / 2, 0, 0), BLK); }
    if (S.bull) { const y = gc + 0.42; for (const [yy, x] of [[y + 0.2, 0.62], [y - 0.06, 0.56]]) put(h, PR.cyl8, T(0, yy, -L / 2 - 0.12, 0.028, S.Wd * x, 0.028, 0, 0, Math.PI / 2), "#26282c"); for (const s of [-1, 1]) put(h, PR.cyl8, T(s * S.Wd * 0.28, y + 0.05, -L / 2 - 0.12, 0.028, 0.52, 0.028), "#26282c"); }
    if (q.bed) { const zz = z(w3) + 0.1; for (const s of [-1, 1]) { put(h, PR.cyl8, T(s * hw * 0.74, q.h - 0.42, zz, 0.032, 0.66, 0.032), "#1d1e21"); put(h, PR.cyl8, T(s * hw * 0.74, q.h - 0.44, zz + 0.28, 0.028, 0.8, 0.028, 0.75, 0, 0), "#1d1e21"); } put(h, PR.cyl8, T(0, q.h - 0.1, zz, 0.032, hw * 1.5, 0.032, 0, 0, Math.PI / 2), "#1d1e21"); if (!lo) for (const x of [-0.45, -0.15, 0.15, 0.45]) put(h, PR.cyl8, T(x, q.h - 0.02, zz - 0.02, 0.075, 0.05, 0.075, Math.PI / 2, 0, 0), "#e8e4d8"); }
    if (S.id === "gelik" && !lo) for (const s of [-1, 1]) { put(h, PR.rbox, T(s * (hw - 0.17), q.n + 0.035, z(0.32), 0.1, 0.045, 0.15), "#c8711a"); put(h, PR.cyl8, T(s * (hw - 0.02), gc + 0.08, z((q.a[0] + q.a[1]) / 2), 0.045, 1.9, 0.045, Math.PI / 2, 0, 0), "#2b2d31"); }
    const D = { L, W: S.Wd, belt: F.belt((w0 + w3) / 2), roofY: q.h, zb0: z(w0), zb1: z(w3), cz: z((w1 + w2) / 2), wheels: W4, wb: q.a[1] - q.a[0], pf: [pf, faceZ(pf) - 0.034], pr: [pr, backZ(pr) + 0.034] };
    return { body: bodies.join(b, pnt), hard: toGeo(h), wheels: toGeo(whl), dims: D };
  }

  // ───────── номера: белые гражданские, синие у полиции ─────────
  const plates = new Map(), LETTERS = "АВЕКМНОРСТУХ", REG = ["77", "97", "99", "177", "197", "777", "799", "50", "150"];
  const rl = () => LETTERS[Math.floor(Math.random() * 12)], rn = (n) => String(1 + Math.floor(Math.random() * (10 ** n - 1))).padStart(n, "0");
  function plateMat(num, reg, cop) {
    const key = num + reg + cop; let m = plates.get(key); if (m) return m;
    const c = document.createElement("canvas"); c.width = 256; c.height = 56; const g = c.getContext("2d"), ink = cop ? "#ffffff" : "#15161a";
    g.fillStyle = cop ? "#1c49a8" : "#f3f3ee"; g.fillRect(0, 0, 256, 56); g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.roundRect(3, 3, 250, 50, 6); g.moveTo(192, 3); g.lineTo(192, 53); g.stroke();
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic"; const W = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
    if (cop) { g.font = `800 52px ${W}`; g.fillText(num, 98, 45); } else { g.font = `800 42px ${W}`; g.fillText(num[0], 24, 45); g.fillText(num.slice(4), 160, 45); g.font = `800 54px ${W}`; g.letterSpacing = "3px"; g.fillText(num.slice(1, 4), 85, 45); g.letterSpacing = "0px"; }
    g.font = `800 34px ${W}`; g.fillText(reg, 222, 31); g.font = `600 14px ${W}`; g.fillText("RUS", 212, 47); if (!cop) for (const [y, q] of [[37, "#ffffff"], [41, "#2456b0"], [45, "#d02f2f"]]) { g.fillStyle = q; g.fillRect(228, y, 16, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.05 }); plates.set(key, m); return m;
  }
  const pool = [], copPool = [];
  const anyPlate = (cop) => { const L = cop ? copPool : pool; if (L.length < (cop ? 4 : 20)) { const m = cop ? plateMat(rl() + rn(4), "77", true) : plateMat(rl() + rn(3) + rl() + rl(), REG[Math.floor(Math.random() * REG.length)], false); L.push(m); return m; } return L[Math.floor(Math.random() * L.length)]; };
  const plateGeos = new Map();
  function plateGeo(S, D) {
    let g = plateGeos.get(S.id); if (g) return g; const w = 0.255, h = 0.056, P = [], N = [], U = [], q = (y, z, s) => { const v = [[-w, -h, 0, 0], [w, -h, 1, 0], [w, h, 1, 1], [-w, -h, 0, 0], [w, h, 1, 1], [-w, h, 0, 1]]; for (const [x, yy, u, t] of v) { P.push(x * s, y + yy, z); N.push(0, 0, s); U.push(u, t); } };
    q(D.pf[0], D.pf[1], -1); q(D.pr[0], D.pr[1], 1); g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.computeBoundingSphere(); plateGeos.set(S.id, g); return g;
  }

  // ───────── сборка машины ─────────
  // opts: cop, taxi, still (мигалки горят без анимации), num (свой номер)
  function build(S, color, opts = {}) {
    const md = model(S), far = model(S, true), g = new THREE.Group(), D = md.dims;
    g.userData.shape = S.id;
    const liv = opts.cop ? 1 : opts.taxi || S.taxi ? 2 : 0, pm = paint(opts.cop ? "#f2f4f7" : color || S.color, liv);
    // близко подробная, дальше простая: окна, фары и щели у обеих рисует шейдер
    const lod = new THREE.LOD(); g.add(lod); const dist = opts.lodDist || 40;
    const level = (m, d, wheels) => {
      const grp = new THREE.Group(), add = (geo, mat, shadow = true) => { const x = new THREE.Mesh(geo, mat); x.castShadow = shadow; grp.add(x); };
      add(m.body, pm); add(m.hard, MAT.hard); if (wheels) add(m.wheels, MAT.hard);
      if (m === md) add(plateGeo(S, D), opts.num ? plateMat(opts.num, "777", false) : anyPlate(!!opts.cop), false);
      lod.addLevel(grp, d);
    };
    level(md, 0, !!opts.still); level(far, dist, true);
    // у едущих машин колёса крутятся: их рисует общий набор, см. tick
    if (!opts.still) { const rec = { g, D, S, st: styleOf(S), far: dist, spin: 0, steer: 0, x: null, z: 0, dir: 0 }; g.addEventListener("added", () => moving.add(rec)); g.addEventListener("removed", () => moving.delete(rec)); }
    let lights = null;
    if (opts.cop) {
      const red = opts.still ? lightMats.red : new THREE.MeshStandardMaterial({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 0 });
      const blue = opts.still ? lightMats.blue : new THREE.MeshStandardMaterial({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 0 });
      const base = new THREE.Mesh(PR.box, barM); base.position.set(0, D.roofY + 0.035, D.cz); base.scale.set(1.16, 0.05, 0.26); g.add(base);
      for (const [mat, x] of [[red, -0.33], [blue, 0.33]]) { const m = new THREE.Mesh(PR.rbox, mat); m.position.set(x, D.roofY + 0.1, D.cz); m.scale.set(0.5, 0.12, 0.27); g.add(m); }
      const mid = new THREE.Mesh(PR.rbox, barM); mid.position.set(0, D.roofY + 0.095, D.cz); mid.scale.set(0.17, 0.1, 0.24); g.add(mid);
      lights = [red, blue];
    }
    if (liv === 2) { const sign = new THREE.Mesh(PR.rbox, taxiSignM); sign.position.set(0, D.roofY + 0.09, D.cz); sign.scale.set(0.56, 0.17, 0.2); g.add(sign); }
    return { g, lights };
  }
  const barM = new THREE.MeshStandardMaterial({ color: "#1a1c20", roughness: 0.5 });
  const lightMats = {
    red: new THREE.MeshStandardMaterial({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 1.4 }),
    blue: new THREE.MeshStandardMaterial({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 1.4 }),
  };
  const taxiSignM = new THREE.MeshStandardMaterial({ color: "#ffd23f", emissive: "#ffb000", emissiveIntensity: 0.7 });

  // ───────── колёса на ходу: крутятся по пройденному пути, передние поворачивают ─────────
  const moving = new Set(), rigs = new Map(), mw = new M4(), ml = new M4(), eul = new THREE.Euler(0, 0, 0, "YXZ"), qw = new THREE.Quaternion(), pw = new V3(), sw = new V3();
  function tick(scene, cam) {
    let R = rigs.get(scene); if (!R) { R = [0, 1, 2, 3, 4, 5].map((s) => { const m = new THREE.InstancedMesh(wheelGeo(s), MAT.hard, 96); m.frustumCulled = false; m.count = 0; m.visible = false; scene.add(m); return m; }); rigs.set(scene, R); }
    for (const m of R) m.count = 0; const e = cam.matrixWorld.elements;
    for (const c of moving) {
      const g = c.g; if (g.parent !== scene || !g.visible) continue; const p = g.position, dir = g.rotation.y;
      if (c.x !== null) { const ds = -(p.x - c.x) * Math.sin(dir) - (p.z - c.z) * Math.cos(dir); if (Math.abs(ds) < 3) c.spin = (c.spin + ds / c.S.wr) % (Math.PI * 2); let da = dir - c.dir; da = Math.atan2(Math.sin(da), Math.cos(da)); const want = Math.abs(ds) > 0.006 ? Math.max(-0.55, Math.min(0.55, Math.atan((c.D.wb * da) / ds))) : c.steer; c.steer += (want - c.steer) * 0.25; }
      c.x = p.x; c.z = p.z; c.dir = dir; if (Math.hypot(p.x - e[12], p.y - e[13], p.z - e[14]) > c.far) continue;
      const m = R[c.st]; if (m.count > 92) continue; g.updateMatrixWorld();
      for (const [x, y, z, sx, rear] of c.D.wheels) { eul.set(sx < 0 ? c.spin : -c.spin, (sx < 0 ? Math.PI : 0) + (rear ? 0 : c.steer), 0); ml.compose(pw.set(x, y, z), qw.setFromEuler(eul), sw.set(wheelW(c.S), c.S.wr, c.S.wr)); m.setMatrixAt(m.count++, mw.multiplyMatrices(g.matrixWorld, ml)); }
    }
    for (const m of R) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true; }
  }

  // машина у тротуара для инстансинга: кузов отдельно (цвет у каждой свой), остальное одним куском
  function parked(S) {
    const m = model(S, true), W = Bucket(), P = [], N = [], C2 = [], take = (g) => { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); C2.push(...g.attributes.color.array); };
    take(m.hard); take(model(S).wheels); const rest = new THREE.BufferGeometry();
    rest.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); rest.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); rest.setAttribute("color", new THREE.Float32BufferAttribute(C2, 3)); rest.computeBoundingSphere();
    return { body: m.body, rest };
  }

  return { build, setEnv, paint, parked, tick, MAT, envMap, init: (R) => bodies.init(R), relabel: () => bodies.relabel(), onEnv(f) { users.push(f); if (cur) f(cur); } };
}
