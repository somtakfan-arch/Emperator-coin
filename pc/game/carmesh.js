// Машины: кузов из carbody.js, колёса, зеркала, номера, мигалки. Модель смотрит в −z.
// Геометрия считается один раз на модель и делится между всеми машинами этой модели: на машину 3–4 вызова отрисовки.
// createCars(THREE, renderer, TX) → { init(RIDES), build(spec, color, opts) → { g, lights }, tick(scene, cam), setEnv(k) }

import { createBodies } from "./carbody.js";
import { envKit } from "./envkit.js";
import { slim, slimIndex } from "./slim.js";
import { finish } from "./chores.js";
import { createDents } from "./dents.js";
import { createCarKit, WEAVE } from "./carkit.js";
import { WRAPS, LAMPS } from "./carlook.js";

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
    envMap = envKit(THREE, renderer).fromScene(sc).texture;
    skyGeo.dispose(); skyMat.dispose();
  } catch (e) { envMap = null; }

  // ───────── материалы ─────────
  const bodies = createBodies(THREE, TX), dents = createDents(THREE);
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
  const hardM = (o) => { const m = reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5, envMap, envMapIntensity: 1, ...o })); m.customProgramCacheKey = () => "hard3"; m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = TX.U.uNight;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vHP; varying vec3 vHN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHP = position; vHN = normal;");
    // к красному прибавлено 2 × номер материала: 0 как раньше, 1 полированный металл, 2 глянцевая краска, 3 карбон, 4 светится, 5 матовый металл, 6 резина и пластик
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vHP; varying vec3 vHN; uniform float uNight; uniform mat3 normalMatrix; vec3 hC; float hI; float hL; vec3 hT;\n${WEAVE}`)
      .replace("#include <color_fragment>", `hC = vColor; hI = floor((hC.r + 0.5) * 0.5); hC.r -= 2.0 * hI; hL = smoothstep(0.10, 0.38, min(hC.r, min(hC.g, hC.b))); hT = vec3(0.0);
if (hI > 2.5 && hI < 3.5) { vec3 a = abs(vHN); float px = max(length(dFdx(vHP)), length(dFdy(vHP))); vec4 w = a.y > max(a.x, a.z) ? weave(vHP.xz, px) : a.x > a.z ? weave(vHP.zy, px) : weave(vHP.xy, px); hT = a.y > max(a.x, a.z) ? vec3(w.x, 0.0, w.y) : a.x > a.z ? vec3(0.0, w.y, w.x) : vec3(w.xy, 0.0); hC = mix(vec3(0.010, 0.011, 0.013), vec3(0.052, 0.055, 0.062), w.z); }
diffuseColor.rgb *= hC;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif (hI > 2.5 && hI < 3.5) normal = normalize(normal + normalMatrix * hT * 0.55);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = hI < 0.5 ? hL : hI < 1.5 ? 1.0 : hI < 2.5 ? 0.0 : hI < 3.5 ? 0.0 : hI < 4.5 ? 0.0 : hI < 5.5 ? 0.9 : 0.0;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = hI < 0.5 ? mix(0.72, 0.2, hL) : hI < 1.5 ? 0.13 : hI < 2.5 ? 0.12 : hI < 3.5 ? 0.4 : hI < 4.5 ? 0.35 : hI < 5.5 ? 0.42 : 0.82;")
      .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nif (hI > 2.5 && hI < 3.5) radiance *= 0.55;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (hI > 3.5 && hI < 4.5) totalEmissiveRadiance += hC * mix(0.8, 3.2, uNight);");
  }; return m; };
  const MAT = { trim: reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, envMap, envMapIntensity: 0.5 })), hard: hardM(), roll: hardM() };
  MAT.parked = MAT.hard;
  const K = new Map([[MAT.trim, 0.5], [MAT.hard, 1.05], [MAT.roll, 1.05]]);
  // настоящие панорамы улицы вместо нарисованного неба: днём одна, ночью другая
  const envs = { day: null, night: null };
  let cur = envMap, envK = 1;
  const users = [];
  Promise.all([TX.envMap("env_day"), TX.envMap("env_night")]).then(([d, n]) => { envs.day = d; envs.night = n; }).catch(() => {});
  // probe — живое отражение улицы вокруг героя (probe.js), если оно есть
  function setEnv(k, night = 0, probe = null, dim = 1) {
    const e = probe || (envs.day ? (night > 0.55 ? envs.night : envs.day) : envMap);
    const mul = probe ? 1.35 : envs.day ? (night > 0.55 ? 0.72 : 0.95 * (1 - night)) : k, lit = mul * dim;
    if (e !== cur) { cur = e; for (const m of allEnv) { m.envMap = e; m.needsUpdate = true; } for (const f of users) f(e); }
    for (const m of allEnv) m.envMapIntensity = (K.get(m) || 0.74) * lit; envK = 0.74 * lit;
    return mul;
  }

  // ───────── сборщик треугольников по корзинам ─────────
  function Bucket() {
    return { pos: [], nor: [], col: [] };
  }
  const tmpC = new THREE.Color(), nm = new THREE.Matrix3();
  function put(B, geo, mat, color) {
    const own = color === "own" ? geo.attributes.color : null, id = Array.isArray(color) ? color[1] * 2 : 0; // цвет из самой геометрии; [цвет, из чего сделано] — см. hardM
    if (!own) tmpC.set((Array.isArray(color) ? color[0] : color) || "#ffffff");
    // прямо по массивам: через векторы three.js одно колесо переносилось пять миллисекунд
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, K = own?.array, ix = geo.index?.array, cnt = ix ? ix.length : P.length / 3, flip = mat.determinant() < 0, m = mat.elements, w = nm.getNormalMatrix(mat).elements, { pos, nor, col } = B; let r = tmpC.r + id, g = tmpC.g, b = tmpC.b;
    for (let k = 0; k < cnt; k += 3) for (let q = 0; q < 3; q++) {
      const j = k + (flip ? 2 - q : q), i = (ix ? ix[j] : j) * 3, x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], c = N[i + 1], d = N[i + 2], nx = w[0] * a + w[3] * c + w[6] * d, ny = w[1] * a + w[4] * c + w[7] * d, nz = w[2] * a + w[5] * c + w[8] * d, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); nor.push(nx / l, ny / l, nz / l); if (K) { r = K[i]; g = K[i + 1]; b = K[i + 2]; } col.push(r, g, b);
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
    back: new THREE.CircleGeometry(1, 20).rotateY(-Math.PI / 2), box: new THREE.BoxGeometry(1, 1, 1), rbox,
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
  // гладкая поверхность по сетке точек: спицы с округлым сечением
  function surf(B, rows, col) {
    const n = rows[0].length, P = [], I = []; for (const r of rows) for (const v of r) P.push(v.x, v.y, v.z); for (let a = 0; a < rows.length - 1; a++) for (let b = 0; b < n - 1; b++) { const q = a * n + b; I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); let s = 0; const N = g.attributes.normal; for (let k = 0; k < N.count; k++) s += N.getX(k); if (s < 0) { for (let k = 0; k < I.length; k += 3) [I[k], I[k + 1]] = [I[k + 1], I[k]]; g.setIndex(I); g.computeVertexNormals(); } put(B, g, new M4(), col); g.dispose();
  }
  let WQ = 1; // детальность колеса: у припаркованных попроще
  const turn = (B, pts, col, seg = 56, back = false) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(Math.max(1e-4, r), x)), Math.round(seg * WQ)).rotateZ(-Math.PI / 2); const N = g.attributes.normal, P = g.attributes.position; let s = 0; for (let k = 0; k < P.count; k++) s += N.getX(k) + (N.getY(k) * P.getY(k) + N.getZ(k) * P.getZ(k)) * 0.5; if (back ? s > 0 : s < 0) { const I = [...g.index.array]; for (let k = 0; k < I.length; k += 3) [I[k], I[k + 1]] = [I[k + 1], I[k]]; g.setIndex(I); for (let k = 0; k < N.count; k++) N.setXYZ(k, -N.getX(k), -N.getY(k), -N.getZ(k)); } put(B, g, new M4(), col); g.dispose(); };
  // спица: от ступицы к ободу, вогнутая (dish), сечение овальное, бока уходят вглубь
  function arm(B, ang, o, col) {
    const rows = [], N = WQ < 1 ? 3 : 9, C = WQ < 1 ? [[-1, -1], [-0.86, 0.25], [0, 1], [0.86, 0.25], [1, -1]] : [[-1, -1], [-1, -0.25], [-0.86, 0.25], [-0.55, 0.72], [-0.2, 0.96], [0, 1], [0.2, 0.96], [0.55, 0.72], [0.86, 0.25], [1, -0.25], [1, -1]];
    for (let k = 0; k <= N; k++) { const t = k / N, r = o.r0 + (o.r1 - o.r0) * t, w = o.w0 + (o.w1 - o.w0) * (o.fl ? Math.pow(t, o.fl) : t), a = ang + (o.skew || 0) * t * t, x = o.x0 + (o.x1 - o.x0) * t - (o.dish || 0.05) * Math.sin(t * Math.PI), c = Math.cos(a), s = Math.sin(a), h = o.h || 0.028; rows.push(C.map(([u, v]) => { const d = v < 0 ? v * (o.dep || 0.12) : v * h; return new V3(x + d - h, c * r - s * w * u, s * r + c * w * u); })); }
    surf(B, rows, col);
  }
  function* wheelInto(B, style, lo) {
    const SV = "#c4c9cf", DK = "#26282c", G = "#34373c", rimC = style === 3 || style === 7 ? DK : SV;
    if (lo) { lathe(B, [[0.7, 0.3], [0.93, 0.335], [1, 0.24], [1, -0.26], [0.7, -0.33]], 14, RUB); lathe(B, [[0, 0.24], [0.2, 0.26], [0.72, 0.3]], 12, ["#9a9fa6", "#6d7177"]); return; }
    // шина: бортик, боковина с поясками, плечо, протектор с канавками
    turn(B, [[0.72, 0.292], [0.745, 0.325], [0.79, 0.342], [0.835, 0.35], [0.842, 0.345], [0.85, 0.351], [0.9, 0.345], [0.935, 0.33], [0.962, 0.305], [0.982, 0.272], [0.994, 0.235], [1.0, 0.19]], RUB);
    for (const [a, b] of [[0.19, 0.115], [0.1, 0.012], [-0.012, -0.1], [-0.115, -0.19]]) { turn(B, [[1, a], [1.002, (a + b) / 2], [1, b]], "#18191b"); turn(B, [[1, b], [0.972, b - 0.002], [0.972, b - 0.011], [1, b - 0.013]], "#08090a"); if (WQ === 1) yield "шина"; }
    turn(B, [[1.0, -0.19], [0.982, -0.272], [0.935, -0.33], [0.84, -0.35], [0.66, -0.3]], RUB, 56, true);
    // обод: полка, фаска, глубокий барабан
    turn(B, [[0.742, 0.3], [0.738, 0.316], [0.722, 0.322], [0.706, 0.314], [0.698, 0.296]], rimC); turn(B, [[0.698, 0.296], [0.684, 0.262], [0.668, 0.2], [0.652, 0.08], [0.646, -0.1], [0.66, -0.3]], style === 3 || style === 7 ? "#17191c" : "#7d8289"); lathe(B, [[0.646, -0.16], [0.0, -0.16]], 24, "#0a0b0c"); put(B, PR.back, T(-0.26, 0, 0, 1, 0.662, 0.662), "#17181b"); // изнанка: сзади и снизу колесо не просвечивает
    const nuts = (n, r, x, c = "#5b6067") => { for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * Math.PI * 2; put(B, PR.cyl8, T(x, Math.cos(a) * r, Math.sin(a) * r, 0.017, 0.03, 0.017, 0, 0, Math.PI / 2), c); } };
    const hub = (r, x, c, c2) => { turn(B, [[r * 1.75, x - 0.06], [r * 1.6, x - 0.028], [r * 1.25, x - 0.016], [r * 1.02, x - 0.014]], c, 40); turn(B, [[r, x - 0.014], [r * 0.96, x + 0.004], [r * 0.7, x + 0.012], [0, x + 0.014]], c2, 32); };
    if (style === 0) { // штампованный диск с прорезями и колпачком
      turn(B, [[0.69, 0.27], [0.655, 0.225], [0.6, 0.2], [0.52, 0.205], [0.43, 0.236], [0.36, 0.25], [0.29, 0.244], [0.24, 0.236]], "#a9aeb4"); turn(B, [[0.25, 0.236], [0.236, 0.29], [0.19, 0.318], [0.1, 0.33], [0, 0.333]], "#e6eaee", 40);
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; put(B, PR.rbox, T(0.205, Math.cos(a) * 0.575, Math.sin(a) * 0.575, 0.05, 0.05, 0.1, a, 0, 0), "#0d0e10"); } return;
    }
    if (style === 1) { for (let k = 0; k < 5; k++) for (const s of [-1, 1]) yield arm(B, (k / 5) * Math.PI * 2 + s * 0.13, { r0: 0.13, r1: 0.705, w0: 0.052, w1: 0.05, x0: 0.255, x1: 0.306, dish: 0.045, skew: s * 0.05 }, SV); nuts(5, 0.185, 0.225); hub(0.088, 0.262, SV, "#d9dde1"); }
    if (style === 2) { for (let k = 0; k < 10; k++) { yield; const a = (k / 10) * Math.PI * 2; arm(B, a, { r0: 0.13, r1: 0.44, w0: 0.036, w1: 0.03, x0: 0.25, x1: 0.268, dish: 0.03 }, SV); for (const s of [-1, 1]) arm(B, a + s * 0.018, { r0: 0.41, r1: 0.71, w0: 0.02, w1: 0.021, x0: 0.266, x1: 0.31, dish: 0.012, skew: s * 0.15, h: 0.02 }, SV); } nuts(5, 0.18, 0.225); hub(0.085, 0.262, SV, "#3a78c8"); }
    if (style === 3) { for (let k = 0; k < 5; k++) { yield; const a = (k / 5) * Math.PI * 2; arm(B, a, { r0: 0.13, r1: 0.5, w0: 0.075, w1: 0.055, x0: 0.24, x1: 0.268, dish: 0.045 }, G); for (const s of [-1, 1]) arm(B, a + s * 0.03, { r0: 0.45, r1: 0.71, w0: 0.032, w1: 0.03, x0: 0.265, x1: 0.312, dish: 0.012, skew: s * 0.24, h: 0.022 }, G); } nuts(5, 0.18, 0.222, "#b8bdc3"); hub(0.085, 0.254, G, "#c8a03a"); turn(B, [[0.7, 0.312], [0.69, 0.318], [0.68, 0.312]], "#c23a2a"); }
    if (style === 4) { for (let k = 0; k < 24; k++) yield arm(B, (k / 24) * Math.PI * 2, { r0: 0.27, r1: 0.71, w0: 0.024, w1: 0.05, x0: 0.274, x1: 0.306, dish: 0.012, h: 0.02, dep: 0.07, skew: 0.06 }, "#d5dade"); turn(B, [[0.3, 0.262], [0.288, 0.292], [0.25, 0.312], [0.16, 0.322], [0, 0.325]], "#e8ecef", 44); return; }
    if (style === 5) { for (let k = 0; k < 9; k++) yield arm(B, (k / 9) * Math.PI * 2, { r0: 0.12, r1: 0.71, w0: 0.045, w1: 0.15, x0: 0.262, x1: 0.304, dish: 0.02, skew: 0.34, h: 0.03, dep: 0.08, fl: 1.6 }, k % 3 ? "#5f646b" : "#7d838a"); hub(0.085, 0.262, "#6a6f76", "#e2e6ea"); }
  }
  // колпак зеркала: полусфера с плоской стороной назад
  const cap = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI, 0, Math.PI).rotateY(Math.PI);
  const wheelGeos = new Map();
  const wheelGeo = (style) => finish(wheelSteps(style));
  // колесо одно на все машины с таким диском
  function* wheelSteps(style, lo = false) { const key = style + (lo ? "lo" : ""); let g = wheelGeos.get(key); if (!g) { const B = Bucket(); yield* wheelInto(B, style, lo); yield "колесо"; g = toGeo(B); wheelGeos.set(key, g); } return g; }
  const wheelW = (S) => S.wr * (S.price > 90000 && S.wr < 0.4 ? 1.16 : 1) * 1.0;

  // ───────── внешний тюнинг: детали, колёса и краска одной конкретной тачки (carkit.js, carlook.js) ─────────
  const CK = createCarKit(THREE, { T, PR, Bucket, put, toGeo, turn, arm, lathe }), kits = new Map(), bares = new Map();
  // свой спойлер, крыша или обвес вместо заводского: та же модель, но без него
  const bareOf = (S, look) => { if (!look) return S; const w = look.wing && S.spoiler, t = look.top && S.rack, l = look.kit === "trail" && S.bull, r = look.rims && S.spare; if (!w && !t && !l && !r) return S; const k = `${S.id}-${w ? 1 : 0}${t ? 1 : 0}${l ? 1 : 0}${r ? 1 : 0}`; let b = bares.get(k); if (!b) bares.set(k, (b = { ...S, key: k, spoiler: w ? null : S.spoiler, rack: t ? null : S.rack, bull: l ? null : S.bull, spare: r ? null : S.spare })); return b; };
  function kitOf(S, look, full = S) {
    const key = [S.id, look.kit, look.wing, look.hood, look.top, look.pipe, look.cal, full.spare && look.rims ? look.rims + look.rimc + look.line : ""].join(); let k = kits.get(key); if (k) { kits.delete(key); kits.set(key, k); return k; } const F = bodies.shape(S), p = CK.parts(full, F, look), any = (B, f) => (B.pos.length ? f(toGeo(B)) : null);
    k = { paint: any(p.paint, (g) => bodies.part(g, S)), hard: any(p.hard, (g) => g), wide: p.wide, pipes: p.pipes }; k.dark = k.paint || k.hard ? shadeOf({ body: k.paint, hard: k.hard }) : null; kits.set(key, k);
    // в примерочной деталей перебирают много: самые старые наборы выгружаем. Если такой ещё где-то стоит, рендер зальёт его заново
    if (kits.size > 90) { const [k0, q] = kits.entries().next().value; kits.delete(k0); for (const g of [q.paint, q.hard, q.dark]) g?.dispose(); } return k;
  }
  // колесо тачки: свой диск или заводской
  const rimOf = (S, look) => (look?.rims ? CK.wheel(look.rims, look.rimc || "silver", look.line) : null);
  // краска со всеми настройками. into — перекрасить готовый материал (витрина салона), без него — свой на каждый набор настроек
  const skins = new Map();
  const wrapTex = new Map(), wrapOf = (n) => { let t = wrapTex.get(n); if (!t) { t = new THREE.TextureLoader().load("tex/wraps/" + n + ".webp", () => { t.ready = true; for (const f of t.wait) f(); t.wait = []; }); t.wait = []; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; wrapTex.set(n, t); } return t; };
  function skin(S, hex, look, into) {
    const key = [S.id, hex, look.hood, look.roof, look.tint, look.wrap, look.wrc, look.fin, look.lamp, look.smoke, look.wing, look.pipe].join(); let m = into === true ? null : into || skins.get(key);
    if (!m) { const U = { uOa: { value: new THREE.Vector4() }, uOb: { value: new THREE.Vector4() }, uLp: { value: new V3() }, uC2: { value: new THREE.Color() }, tWr: { value: blank }, uWr: { value: new THREE.Vector4() }, uWa: { value: new THREE.Color() }, uWb: { value: new THREE.Color() }, uWc: { value: new THREE.Color() }, uWm: { value: new THREE.Vector4() }, uAr: { value: new V3() } }; m = reg(bodies.dress(new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.42, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.04, envMap: cur, envMapIntensity: envK }), 3, U)); m.look = U; if (!into) skins.set(key, m); }
    if (m.lookKey === key) return m; m.lookKey = key; const U = m.look, c = m.color.set(hex), h = { h: 0, s: 0, l: 0 }; c.getHSL(h);
    U.uOa.value.set({ carbon: 1, vents: 2 }[look.hood] || 0, { black: 1, carbon: 2, white: 3 }[look.roof] || 0, { light: 0.62, mid: 0.3, dark: 0.07, mirror: 0.12, gold: 0.16 }[look.tint] ?? 1, { gloss: 1, satin: 2, matte: 3, chrome: 4, cham: 5, spark: 6 }[look.fin] || 0);
    U.uOb.value.set({ mirror: 1, gold: 2 }[look.tint] || 0, look.smoke ? 1 : 0, look.hood === "carbon" && (look.wing === "gt" || look.wing === "bi") ? 1 : 0, look.pipe && look.pipe !== "stack" ? ({ kruzak: 0.59, urus: 0.512, ferrari: 0.41, lambo: 0.38, camry: 0.415, mini: 0.418, solaris: 0.39, rolls: 0.39, gelik: 0, niva: 0, pickup: 0, kopeyka: 0, diga: 0 }[S.id] ?? 0.37) : 0); U.uLp.value.set(...(LAMPS[look.lamp]?.k || [1, 1, 1])); U.uC2.value.setHSL((h.h + (h.s < 0.1 ? 0.72 : 0.36)) % 1, Math.max(0.75, h.s), 0.34);
    U.uAr.value.set(...bodies.arcs(S)); const w = look.wrap && WRAPS[look.wrap]; U.uWr.value.set(0, 1, 1, 0);
    if (w) { const pal = w.pal[look.wrc] || w.pal[Object.keys(w.pal)[0]], k = [...w.k], lay = () => { if (m.lookKey === key) U.uWr.value.set(...k); }; if (k[0] === 2) { const F = bodies.shape(S), s0 = F.gc + 0.03; k[1] = s0; k[2] = 0.8 / (F.belt(F.L * 0.5) - s0); } U.uWa.value.set(pal.c[0]); U.uWb.value.set(pal.c[1] || pal.c[0]); U.uWc.value.set(pal.c[2] || pal.c[0]); U.uWm.value.set(...(pal.m || [0, 0, 0]), pal.a ?? 1); if (w.tex) { const t = wrapOf(w.tex); U.tWr.value = t; if (t.ready) lay(); else t.wait.push(lay); } else lay(); }
    return m;
  }
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;

  // ───────── модель: кузов, железо, колёса ─────────
  const cache = new Map();
  function model(S, lo = false) {
    const key = (S.key || S.id) + ":" + Number(lo);
    let m = cache.get(key);
    if (!m) { m = finish(half.get(key) || makeModel(S, lo)); half.delete(key); cache.set(key, m); }
    return m;
  }
  // Модель целиком — до шестидесяти миллисекунд. Готовим её заранее по кусочкам (chores.js); если машина понадобилась раньше, доделываем сразу
  const half = new Map();
  function* prepare(S) {
    for (const lo of [true, false]) { const key = (S.key || S.id) + ":" + Number(lo); if (cache.has(key)) continue; const it = makeModel(S, lo); half.set(key, it); while (!cache.has(key)) { const r = it.next(); if (r.done) { half.delete(key); cache.set(key, r.value); } yield r.value?.body ? "модель целиком" : r.value; } }
    shadeOf(model(S, true)); yield "тень"; plateGeo(S, model(S).dims); yield "номер";
  }
  function* makeModel(S, lo) {
    const b = yield* bodies.bodySteps(S, !!lo), F = b.F, { q, L, hw, gc, wr, kb } = F, [w0, w1, w2, w3] = q.w, z = F.z, h = Bucket(), pnt = Bucket(), whl = Bucket(), BLK = "#121316", CR = "#e4e8ec";
    const sideX = (d, y) => { const yB = F.belt(d); return F.plan(d) * F.side(Math.max(0, Math.min(1, (y - gc) / (yB - gc)))); }, faceZ = (y) => -L / 2 + F.rake(y, 0), backZ = (y) => L / 2 + F.rake(y, L);
    const bar = (B, front, y, hh, dep, xm, inset, col, n = 12) => { for (let k = 0; k < n; k++) { const Z = (x) => { const e = front ? q.pf : q.pr, d = e[0] * (1 - Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / hw), e[1])), 1 / e[1])); return front ? -L / 2 + d - inset : L / 2 - d + inset; }, xa = -xm + (2 * xm * k) / n, xb = -xm + (2 * xm * (k + 1)) / n, za = Z(xa), zb = Z(xb); put(B, PR.box, T((xa + xb) / 2, y, (za + zb) / 2, Math.hypot(xb - xa, zb - za) + 0.012, hh, dep, 0, -Math.atan2(zb - za, xb - xa), 0), col); } };
    const wx = hw - 0.125, W4 = [];
    for (const [i, a] of q.a.entries()) for (const sx of [-1, 1]) W4.push([sx * wx, wr, z(a), sx, i]);
    yield "перед колёсами"; const wg = yield* wheelSteps(styleOf(S), !!lo);
    for (const [x, y, zz, sx] of W4) { yield "колёса"; put(whl, wg, T(x, y, zz, wheelW(S), wr, wr, 0, sx < 0 ? Math.PI : 0, 0), "own"); }
    // диск и суппорт за спицами
    // внутренние стенки ниш: без них сквозь арки видно другую сторону улицы
    if (!lo) for (const [i, a] of q.a.entries()) {
      const r = F.R * 0.995, zz = z(a), x = hw - (i ? 0.31 : 0.44), C2 = [[zz - r, gc + 0.02]], P2 = [], N2 = []; for (let k = 0; k <= 14; k++) { const t = (k / 14) * Math.PI; C2.push([zz - Math.cos(t) * r, wr + Math.sin(t) * r]); } C2.push([zz + r, gc + 0.02]);
      for (const s of [-1, 1]) for (let k = 1; k < C2.length - 1; k++) for (const p of s > 0 ? [C2[0], C2[k], C2[k + 1]] : [C2[0], C2[k + 1], C2[k]]) { P2.push(s * x, p[1], p[0]); N2.push(s, 0, 0); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N2, 3)); put(h, g, new M4(), "#08090a");
    }
    if (!lo) for (const [x, y, zz, sx] of W4) { yield "диски"; const dk = Bucket(); turn(dk, [[0.6, 0.012], [0.598, 0.02], [0.42, 0.021], [0.4, 0.02]], "#a4a9af", 40); turn(dk, [[0.4, 0.02], [0.36, 0.034], [0.22, 0.038], [0, 0.038]], "#3a3d42", 28); for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.2832; put(dk, PR.cyl8, T(0.021, Math.cos(a) * (0.47 + (k % 3) * 0.035), Math.sin(a) * (0.47 + (k % 3) * 0.035), 0.012, 0.004, 0.012, 0, 0, Math.PI / 2), "#26282b"); } put(h, toGeo(dk), T(x + sx * 0.01, y, zz, 1, wr, wr, 0, sx < 0 ? Math.PI : 0, 0), "own"); put(h, PR.rbox, T(x + sx * 0.03, y + wr * 0.3, zz + wr * 0.26, 0.075, wr * 0.2, wr * 0.44, 0.72, 0, 0), S.price > 60000 ? "#a01616" : "#2a2c30"); }
    yield;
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
    yield;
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
    yield "мелочи"; const body = bodies.join(b, pnt), withDriver = new THREE.BufferGeometry(); // тот же кузов, но за рулём кто-то сидит
    for (const k of ["position", "normal", "aQ"]) withDriver.setAttribute(k, body.attributes[k]); const at = body.attributes.aT.array.slice(); for (let i = 1; i < at.length; i += 3) at[i] += 0.3; withDriver.setAttribute("aT", new THREE.BufferAttribute(at, 3)); withDriver.setIndex(body.index); body.computeBoundingSphere(); withDriver.boundingSphere = body.boundingSphere;
    yield "с водителем"; const hard = toGeo(h); yield "железо"; return { body, withDriver, hard, wheels: toGeo(whl), dims: D };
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
  function plateGeo(S, D, trail) {
    const key = S.id + (trail ? "+" : ""); let g = plateGeos.get(key); if (g) return g; const w = 0.255, h = 0.056, P = [], N = [], U = [], q = (y, z, s) => { const v = [[-w, -h, 0, 0], [w, -h, 1, 0], [w, h, 1, 1], [-w, -h, 0, 0], [w, h, 1, 1], [-w, h, 0, 1]]; for (const [x, yy, u, t] of v) { P.push(x * s, y + yy, z); N.push(0, 0, s); U.push(u, t); } };
    if (trail) q(bodies.shape(S).gc + 0.37, -S.L / 2 - 0.145, -1); else q(D.pf[0], D.pf[1], -1); q(D.pr[0], D.pr[1], 1); g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.computeBoundingSphere(); plateGeos.set(key, g); return g;
  }

  // ───────── сборка машины ─────────
  // opts: cop, taxi, still (мигалки горят без анимации), num (свой номер), look (внешний тюнинг), skin (чем красить витринную машину), free (колёса
  // стоящей машины можно крутить: g.userData.roll(перед, зад, поворот, вертушка))
  function build(S0, color, opts = {}) {
    const look = opts.look && Object.keys(opts.look).length ? opts.look : null, S = bareOf(S0, look), kit = look && kitOf(S, look, S0), rim = rimOf(S, look), drop = look ? CK.drop(S, look) : 0, wide = kit?.wide || 0, camber = look?.drop === "stance" ? 0.085 : 0;
    const md = model(S), far = model(S, true), g = new THREE.Group(), D = md.dims;
    g.userData.shape = S.id; g.userData.look = look; g.userData.pipes = kit?.pipes?.map(([x, y, z]) => [x, y - drop, z]) || null;
    const liv = opts.cop ? 1 : opts.taxi || S.taxi ? 2 : 0, pm = (look || opts.skin) && !liv ? skin(S, color || S.color, look || {}, opts.skin) : paint(opts.cop ? "#f2f4f7" : color || S.color, liv);
    // близко подробная, дальше простая: окна, фары и щели у обеих рисует шейдер
    const lod = new THREE.LOD(); g.add(lod); const dist = opts.lodDist || 60, seats = []; let who = false;
    g.userData.driver = (v) => { if (v === who) return; who = v; for (const [b, m] of seats) b.geometry = v ? m.withDriver : m.body; };
    const level = (m, d, wheels) => {
      const grp = new THREE.Group(), add = (geo, mat, shadow = true) => { const x = new THREE.Mesh(geo, mat); x.castShadow = false; grp.add(x); };
      add(m.body, pm); const b = grp.children[0]; seats.push([b, m]); add(m.hard, MAT.hard); const loose = wheels && (rim || drop || wide || opts.free); if (wheels && !loose) add(m.wheels, MAT.hard);
      if (kit?.paint) add(kit.paint, pm); if (kit?.hard) add(kit.hard, MAT.hard); if (drop) for (const x of grp.children) if (x.geometry !== m.wheels) x.position.y = -drop;
      if (loose) { const W = []; for (const q of wheelSet(S, D, rim, wide, camber)) { const x = new THREE.Mesh(q.geo, MAT.hard); x.matrixAutoUpdate = false; x.matrix.copy(q.m); x.userData.wheel = true; grp.add(x); W.push([x, q]); } if (opts.free && m === md) g.userData.roll = (f, r, st, bl) => { for (const [x, { at: [px, py, pz, sx, rear], blade }] of W) { const a = blade ? bl : rear ? r : f; x.matrix.compose(pw.set(px + sx * wide, py, pz), qw.setFromEuler(eul.set(-sx * a, (sx < 0 ? Math.PI : 0) + (rear ? 0 : st), camber)), sw.set(wheelW(S), S.wr, S.wr)); x.matrixWorldNeedsUpdate = true; } }; }
      if (m === md) add(plateGeo(S, D, look?.kit === "trail"), opts.num ? plateMat(opts.num, "777", false) : anyPlate(!!opts.cop), false);
      if (drop) grp.children[grp.children.length - 1].position.y = grp.children[grp.children.length - 1].userData.wheel ? 0 : -drop;
      lod.addLevel(grp, d); for (const x of grp.children) if (x !== b && x.geometry !== m.wheels && !x.userData.wheel) iron.push(x);
    }, iron = [];
    level(md, 0, !!opts.still); level(far, dist, true); dents.attach(g, seats, iron, D);
    { const sh = new THREE.Mesh(shadeOf(far), MAT.hard); sh.castShadow = true; sh.layers.set(3); g.add(sh); g.userData.open = (v) => { sh.geometry = v ? openShade(S) : shadeOf(far); }; if (kit?.dark) { const k = new THREE.Mesh(kit.dark, MAT.hard); k.castShadow = true; k.layers.set(3); k.position.y = -drop; g.add(k); } } // тень от упрощённого кузова
    g.userData.paint = color || S.color;
    // у едущих машин колёса крутятся: их рисует общий набор, см. tick
    if (!opts.still) { const rec = { g, D, S, st: styleOf(S), rim, wide, camber, blade: 0, blv: 0, far: dist, spin: 0, steer: 0, x: null, z: 0, dir: 0 }; g.addEventListener("added", () => moving.add(rec)); g.addEventListener("removed", () => moving.delete(rec)); }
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
  // четыре колеса стоящей машины по одному: диск, шире колея, развал
  function wheelSet(S, D, rim, wide, camber) { const L = [], geo = rim ? rim.geo : wheelGeo(styleOf(S)); for (const at of D.wheels) for (const q of rim?.spin ? [geo, rim.spin] : [geo]) { const [x, y, z, sx] = at; L.push({ geo: q, at, blade: q !== geo, m: new M4().compose(new V3(x + sx * wide, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4 * sx, sx < 0 ? Math.PI : 0, camber, "YZX")), new V3(wheelW(S), S.wr, S.wr)) }); } return L; }
  const own = new Map(); // сцена → геометрия → набор
  function rigOf(scene, geo) { let R = own.get(scene); if (!R) own.set(scene, (R = new Map())); let m = R.get(geo); if (!m) { m = new THREE.InstancedMesh(geo, MAT.roll, 24); m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.still = true; scene.add(m); R.set(geo, m); } return m; }
  const moving = new Set(), rigs = new Map(), mw = new M4(), ml = new M4(), eul = new THREE.Euler(0, 0, 0, "YZX"), qw = new THREE.Quaternion(), pw = new V3(), sw = new V3();
  let lastT = 0;
  function tick(scene, cam, shown) {
    dents.run();
    let R = rigs.get(scene); if (!R) { R = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((s) => { const m = new THREE.InstancedMesh(s < 6 ? wheelGeo(s) : slim(THREE, wheelGeo(s - 6), 0.12, 0.04), MAT.roll, 96); m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.still = true; scene.add(m); return m; }); rigs.set(scene, R); } // последние шесть: те же колёса попроще, для машин дальше 13 метров
    for (const m of R) m.count = 0; const O = own.get(scene); if (O) for (const m of O.values()) m.count = 0; const e = cam.matrixWorld.elements, now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now;
    for (const c of moving) {
      const g = c.g; if (g.parent !== scene || !g.visible) continue; const p = g.position, bd = g.userData.body, wh = bd?.wheels, dir = wh ? bd.dir : g.rotation.y;
      if (wh) { c.steer = bd.st; c.spin = wh[2].spin; } else if (c.x !== null) { const ds = -(p.x - c.x) * Math.sin(dir) - (p.z - c.z) * Math.cos(dir); if (Math.abs(ds) < 3) c.spin = (c.spin + ds / c.S.wr) % (Math.PI * 2); let da = dir - c.dir; da = Math.atan2(Math.sin(da), Math.cos(da)); const want = Math.abs(ds) > 0.006 ? Math.max(-0.55, Math.min(0.55, Math.atan((c.D.wb * da) / ds))) : c.steer; c.steer += (want - c.steer) * 0.25; }
      c.x = p.x; c.z = p.z; c.dir = dir; const away = Math.hypot(p.x - e[12], p.y - e[13], p.z - e[14]); if (away > c.far || (shown && away > 6 && !shown(p.x, p.z, 2.7, p.y + 2))) continue;
      const m = c.rim ? rigOf(scene, c.rim.geo) : R[c.st + (away > 13 ? 6 : 0)], lim = c.rim ? 20 : 92; if (m.count > lim) continue; g.updateMatrixWorld();
      // вертушки разгоняются от колеса и потом крутятся сами
      const bl = c.rim?.spin ? rigOf(scene, c.rim.spin) : null; if (bl) { let v = (c.spin - (c.was || 0)); v = Math.atan2(Math.sin(v), Math.cos(v)) / Math.max(dt, 0.004); c.was = c.spin; c.blv += (v - c.blv) * (Math.abs(v) > Math.abs(c.blv) ? 1 - Math.exp(-dt * 1.6) : 1 - Math.exp(-dt * 0.22)); c.blade = (c.blade + c.blv * dt) % (Math.PI * 2); }
      let wi = 0; for (const [x, y, z, sx, rear] of c.D.wheels) { const w = wh && wh[wi++], sp = w ? w.spin : c.spin; eul.set(sx < 0 ? sp : -sp, (sx < 0 ? Math.PI : 0) + (rear ? 0 : c.steer), c.camber); ml.compose(pw.set(x + sx * c.wide, w ? w.y : y, z), qw.setFromEuler(eul), sw.set(wheelW(c.S), c.S.wr, c.S.wr)); m.setMatrixAt(m.count++, mw.multiplyMatrices(g.matrixWorld, ml)); if (bl) { eul.x = sx < 0 ? c.blade : -c.blade; ml.compose(pw, qw.setFromEuler(eul), sw); bl.setMatrixAt(bl.count++, mw.multiplyMatrices(g.matrixWorld, ml)); } }
    }
    for (const m of O ? [...R, ...own.get(scene).values()] : own.has(scene) ? [...R, ...own.get(scene).values()] : R) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true; }
  }

  // кузов, салон и колёса одним куском в полторы тысячи треугольников: для карт теней
  const shades = new WeakMap();
  function shadeOf(m) {
    let g = shades.get(m); if (g) return g; const at = new Map(), pos = [], ix = [];
    for (const q of [m.body, m.hard, m.wheels]) { if (!q) continue; const P = q.attributes.position, n = q.index ? q.index.count : P.count; for (let i = 0; i < n; i++) { const v = q.index ? q.index.getX(i) : i, x = P.getX(v), y = P.getY(v), z = P.getZ(v), k = Math.round(x * 300) + "," + Math.round(y * 300) + "," + Math.round(z * 300); let a = at.get(k); if (a === undefined) { a = pos.length / 3; at.set(k, a); pos.push(x, y, z); } ix.push(a); } }
    const I = []; for (let i = 0; i < ix.length; i += 3) if (ix[i] !== ix[i + 1] && ix[i + 1] !== ix[i + 2] && ix[i] !== ix[i + 2]) I.push(ix[i], ix[i + 1], ix[i + 2]);
    g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([...slimIndex(Uint32Array.from(I), Float32Array.from(pos), 1500, 0.04)]); g.computeBoundingSphere(); shades.set(m, g); return g;
  }
  // тот же кузов, но окна вырезаны: сидишь внутри, и солнце ложится на торпедо через стёкла
  const opens = new Map();
  function openShade(S) {
    let g = opens.get(S.key || S.id); if (g) return g; const b = model(S, true).body, P = b.attributes.position, Q = b.attributes.aQ, F = bodies.body(S, true).F, [w0, w1, w2, w3] = F.q.w, half = F.L / 2, I = [], ix = b.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i], c = ix[i + 1], d = ix[i + 2], q = (Q.getX(a) + Q.getX(c) + Q.getX(d)) / 3, z = (P.getZ(a) + P.getZ(c) + P.getZ(d)) / 3 + half, lo = Math.min(Q.getX(a), Q.getX(c), Q.getX(d)), hi = Math.max(Q.getX(a), Q.getX(c), Q.getX(d));
      if (lo > 1.99 && hi < 3.02 && z > w0 && z < w3) continue; // боковые стёкла
      if (q > 2.9 && ((z > w0 + 0.02 && z < w1 - 0.02) || (z > w2 + 0.02 && z < w3 - 0.02))) continue; // лобовое и заднее
      I.push(a, c, d);
    }
    g = new THREE.BufferGeometry(); g.setAttribute("position", P); g.setIndex(I); g.computeBoundingSphere(); opens.set(S.key || S.id, g); return g;
  }
  // машина у тротуара для инстансинга: кузов отдельно (цвет у каждой свой), остальное одним куском
  function parked(S) {
    const m = model(S, true), P = [], N = [], C2 = [], add = (to, a) => { for (let i = 0; i < a.length; i++) to.push(a[i]); }, take = (g) => { add(P, g.attributes.position.array); add(N, g.attributes.normal.array); add(C2, g.attributes.color.array); };
    WQ = 0.45; const wb = Bucket(), whl = Bucket(); finish(wheelInto(wb, styleOf(S))); WQ = 1; const wg = toGeo(wb); for (const [x, y, zz, sx] of m.dims.wheels) put(whl, wg, T(x, y, zz, wheelW(S), S.wr, S.wr, 0, sx < 0 ? Math.PI : 0, 0), "own");
    take(m.hard); take(toGeo(whl)); const rest = new THREE.BufferGeometry();
    rest.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); rest.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); rest.setAttribute("color", new THREE.Float32BufferAttribute(C2, 3)); rest.computeBoundingSphere();
    return { body: m.body, rest, dark: shadeOf(m) };
  }

  return { build, prepare, setEnv, paint, skin, kit: (S, look) => kitOf(bareOf(S, look), look, S), wrapOf, wrapOk: (n) => !WRAPS[n]?.tex || !!wrapOf(WRAPS[n].tex).ready, parked, tick, shape: (S) => bodies.shape(S), MAT, envMap, init: (R) => bodies.init(R), relabel: () => bodies.relabel(), mend: (ms) => dents.run(ms), onEnv(f) { users.push(f); if (cur) f(cur); } };
}
