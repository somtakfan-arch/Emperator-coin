// Машины: гладкий кузов, вытянутый по сечениям (лофт), с арками колёс, стёклами,
// фарами, решёткой, дисками со спицами и лаком, в котором отражается небо.
// Геометрия считается один раз на модель и делится между всеми машинами этой модели:
// на машину 4–5 вызовов отрисовки вместо 25 коробок.
//
// createCars(THREE, renderer) → { build(spec, color, opts) → { g, lights }, setEnv(k) }
// spec — запись из RIDES (L, Wd, H, gc, cab, wr, wedge, детали), модель смотрит в −z.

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
  const paints = new Map();
  const allEnv = [];
  const reg = (m) => { if (m.envMap) allEnv.push(m); return m; };
  // лак: блёстки металлика, щели дверей, капота и багажника, дорожная грязь понизу, снег на крыше.
  // Размеры кузова (где кабина, где колёса) приходят в вершинах, поэтому шейдер один на все модели
  function dress(m) {
    m.customProgramCacheKey = () => "paint4";
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, TX.U);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aDim; attribute vec4 aDim2; varying vec3 vCP; varying vec3 vCN; varying vec4 vD1; varying vec4 vD2;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCP = position; vCN = normal; vD1 = aDim; vD2 = aDim2;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vCP; varying vec3 vCN; varying vec4 vD1; varying vec4 vD2;
uniform sampler2D tNoise; uniform float uWet; uniform float uSnow; float cR; float cM;
float cl(float d, float fw) { return clamp((0.0045 - abs(d)) / fw + 0.5, 0.0, 1.0) * min(1.0, 0.012 / fw + 0.25); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  vec3 p = vCP, n = normalize(vCN); float dist = length(vViewPosition);
  cR = 0.0; cM = 1.0;
  float zb0 = vD1.x, zb1 = vD1.y, belt = vD1.z, gc = vD1.w, L2 = vD2.x, hw = vD2.y, wz = vD2.z, wr = vD2.w;
  if (zb1 - zb0 > 0.8 && dist < 45.0) {
    float fw = max(fwidth(p.z), fwidth(p.y)) + 1e-5, fx = max(fwidth(p.x), fwidth(p.z)) + 1e-5, s = 0.0;
    float ax = abs(p.x);
    if (abs(n.x) > 0.5 && p.y < belt + 0.03 && p.y > gc + 0.13) {
      float z0 = max(zb0 + 0.30, -wz + wr * 1.25), z1 = min(zb1 - 0.12, wz - wr * 1.12), zm = zb1 - zb0 > 1.95 ? mix(z0, z1, 0.52) : z1;
      s = max(cl(p.z - z0, fw), cl(p.z - zm, fw));
      if (zm < z1 - 0.1) s = max(s, cl(p.z - z1, fw));
      if (p.z > z0 && p.z < z1) s = max(s, cl(p.y - gc - 0.15, fw));
      // лючок бензобака
      if (p.x > 0.0) s = max(s, cl(length(vec2(p.z - wz, p.y - belt + 0.13)) - 0.075, fw) * 0.8);
      // штамповка по борту
      diffuseColor.rgb *= 1.0 - 0.10 * smoothstep(0.02, 0.0, abs(p.y - (belt - 0.20)));
    } else if (n.y > 0.35 && p.y < belt + 0.12) {
      float hx = hw * 0.80;
      if (p.z < zb0 + 0.06 && p.z > -L2 + 0.14) s = cl(ax - hx, fx);
      if (ax < hx) s = max(s, max(cl(p.z + L2 - 0.15, fx), cl(p.z - zb0 - 0.02, fx)));
      if (p.z > zb1 - 0.02 && p.z < L2 - 0.10) s = max(s, cl(ax - hx, fx));
      if (ax < hx) s = max(s, cl(p.z - zb1 - 0.02, fx));
    }
    diffuseColor.rgb *= 1.0 - 0.86 * s; cR = s * 0.6; cM = 1.0 - s;
  }
  // блёстки металлика
  if (dist < 9.0) diffuseColor.rgb *= 1.0 + 0.22 * (fract(sin(dot(floor(p * 700.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5) * smoothstep(9.0, 3.0, dist);
  // грязь понизу и за колёсами
  vec4 nz = texture2D(tNoise, p.zy * vec2(0.55, 1.1) + p.x * 0.3);
  float dirt = smoothstep(gc + 0.42, gc + 0.02, p.y) * (0.25 + 0.75 * nz.r) * (0.55 + 0.35 * uWet);
  dirt = clamp(dirt + 0.05 * nz.b, 0.0, 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.15, 0.13), dirt); cR = max(cR, dirt * 0.8); cM *= 1.0 - dirt;
  float sn = uSnow * smoothstep(0.55, 0.85, n.y) * smoothstep(0.25, 0.5, nz.r + 0.3 * uSnow);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.90, 0.94), sn); cR = max(cR, sn * 0.8); cM *= 1.0 - sn;
}`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.9, cR);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * cM;")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= cM;\n#endif");
    };
    return m;
  }
  function paint(hex) {
    let m = paints.get(hex);
    if (m) return m;
    m = reg(dress(new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.5, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.04, envMap, envMapIntensity: 1 })));
    paints.set(hex, m);
    return m;
  }
  const MAT = {
    glass: reg(new THREE.MeshPhysicalMaterial({ color: "#0d141c", metalness: 0.2, roughness: 0.04, clearcoat: 1, envMap, envMapIntensity: 1.1 })),
    trim: reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, envMap, envMapIntensity: 0.5 })),
    chrome: reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 1, envMap, envMapIntensity: 1.3 })),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    // у стоящих машин стёкла, шины и фары одним куском: какая вершина чем блестит, понятно по цвету
    parked: reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.35, envMap, envMapIntensity: 0.9 })),
  };
  const K = new Map([[MAT.glass, 1.1], [MAT.chrome, 1.3], [MAT.trim, 0.5], [MAT.parked, 0.9]]);
  // настоящие панорамы улицы вместо нарисованного неба: днём одна, ночью другая
  const envs = { day: null, night: null };
  let cur = envMap;
  const users = [];
  Promise.all([TX.envMap("env_day"), TX.envMap("env_night")]).then(([d, n]) => { envs.day = d; envs.night = n; }).catch(() => {});
  function setEnv(k, night = 0) {
    const e = envs.day ? (night > 0.55 ? envs.night : envs.day) : envMap;
    const mul = envs.day ? (night > 0.55 ? 1.1 : 0.95 * (1 - night)) : k;
    if (e !== cur) { cur = e; for (const m of allEnv) { m.envMap = e; m.needsUpdate = true; } for (const f of users) f(e); }
    for (const m of allEnv) m.envMapIntensity = (K.get(m) || 1) * mul;
    return mul;
  }

  // ───────── сборщик треугольников по корзинам ─────────
  function Bucket() {
    return { pos: [], nor: [], col: [] };
  }
  const tmpC = new THREE.Color(), tv = new V3(), tn = new V3(), nm = new THREE.Matrix3();
  function put(B, geo, mat, color) {
    tmpC.set(color || "#ffffff");
    nm.getNormalMatrix(mat);
    const P = geo.attributes.position, N = geo.attributes.normal, idx = geo.index;
    const cnt = idx ? idx.count : P.count;
    const flip = mat.determinant() < 0;
    for (let k = 0; k < cnt; k += 3) {
      for (let q = 0; q < 3; q++) {
        const i = idx ? idx.getX(k + (flip ? 2 - q : q)) : k + (flip ? 2 - q : q);
        tv.fromBufferAttribute(P, i).applyMatrix4(mat);
        tn.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        B.pos.push(tv.x, tv.y, tv.z); B.nor.push(tn.x, tn.y, tn.z); B.col.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
  }
  // размеры кузова в каждой вершине: по ним лак рисует щели
  function dims(g, d) {
    const n = g.attributes.position.count, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { a.set(d[0], i * 4); b.set(d[1], i * 4); }
    g.setAttribute("aDim", new THREE.BufferAttribute(a, 4)); g.setAttribute("aDim2", new THREE.BufferAttribute(b, 4));
    return g;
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
  // шина: профиль с закруглёнными боковинами, ось вдоль x
  const tireGeo = (() => {
    const pts = [];
    const r = 1, w = 0.5;
    pts.push(new THREE.Vector2(0.62, -w * 0.48));
    for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; pts.push(new THREE.Vector2(r - 0.12 + Math.cos(a) * 0.12, Math.sin(a) * w * 0.5)); }
    pts.push(new THREE.Vector2(0.62, w * 0.48));
    const g = new THREE.LatheGeometry(pts, 24);
    g.rotateZ(Math.PI / 2);
    return g;
  })();

  // колёсная ниша: верхняя половина цилиндра (низ всё равно под асфальтом), ось вдоль x
  const archGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  // ───────── кузов ─────────
  const cache = new Map();
  function model(S, lo = false) {
    const key = S.id + ":" + Number(lo);
    let m = cache.get(key);
    if (m) return m;
    m = makeModel(S, lo);
    cache.set(key, m);
    return m;
  }

  function makeModel(S, lo) {
    const L = S.L, W = S.Wd, H = S.H, gc = S.gc, wr = S.wr;
    const [cl, ch, cz] = S.cab;
    // скосы стёкол не могут съесть всю крышу
    let [, , , tf, tb] = S.cab;
    if (tf + tb > 0.86) { const k = 0.86 / (tf + tb); tf *= k; tb *= k; }
    const boxy = !!S.boxy, wedge = S.wedge || 0;
    const p = boxy ? 9 : 4.2; // насколько квадратный кузов в плане
    const hw = W / 2;
    const wz = L / 2 - wr - 0.45; // оси колёс
    const axles = [-wz, wz];
    // где кончается кабина
    const zb0 = cz - cl / 2, zb1 = cz + cl / 2, zr0 = zb0 + tf * cl, zr1 = zb1 - tb * cl;
    const belt = gc + H;
    const roofY = belt + ch;
    const noseY = gc + H * (0.66 - wedge * 1.1);
    const tailY = gc + H * (S.bed ? 1 : 0.9);

    const planW = (z) => { const u = Math.min(1, Math.abs(z) / (L / 2)); return hw * Math.pow(Math.max(0, 1 - Math.pow(u, p)), 1 / p); };
    const ease = (t) => t * t * (3 - 2 * t);
    // верх кузова по бокам: капот поднимается к стеклу, багажник опускается к корме
    const deck = (z) => {
      if (z < zb0) { const t = (z + L / 2) / Math.max(0.01, zb0 + L / 2); return noseY + (belt - noseY) * (wedge ? t : ease(Math.min(1, t * 1.25))); }
      if (z > zb1) { const t = (z - zb1) / Math.max(0.01, L / 2 - zb1); return belt + (tailY - belt) * ease(t); }
      return belt;
    };
    // высота стеклянной части: 0 вне кабины, 1 под крышей
    const gh = (z) => {
      if (S.bed && z > zb1) return 0;
      if (z <= zb0 || z >= zb1) return 0;
      if (z < zr0) return (z - zb0) / Math.max(0.01, zr0 - zb0);
      if (z > zr1) return 1 - (z - zr1) / Math.max(0.01, zb1 - zr1);
      return 1;
    };
    // крылья: над колесом кузов не ниже верха шины (у низких спорткаров это горбы по бокам)
    const hump = (z) => {
      let y = 0;
      if (!wedge) return y;
      for (const a of axles) {
        const R = wr * 1.5, dz = Math.abs(z - a);
        if (dz < R) y = Math.max(y, wr * 2.1 + 0.05 - (dz / R) * (dz / R) * wr * 0.9);
      }
      return y;
    };
    // днище: поднимается над колёсами (арки)
    const floor = (z) => {
      let y = gc;
      for (const a of axles) {
        const R = wr * 1.16, dz = Math.abs(z - a);
        if (dz < R) y = Math.max(y, wr + Math.sqrt(R * R - dz * dz) * 0.98);
      }
      return y;
    };

    // станции по длине: гуще у концов и у арок
    const zs = new Set();
    const N = lo === 2 ? 20 : lo ? 12 : 44, NA = lo === 2 ? 3 : lo ? 2 : 6;
    for (let i = 0; i <= N; i++) { const t = i / N; zs.add(+(-L / 2 + L * (0.5 - 0.5 * Math.cos(t * Math.PI))).toFixed(4)); }
    for (const a of axles) for (let k = -NA; k <= NA; k++) zs.add(+(a + (k / NA) * wr * 1.2).toFixed(4));
    for (const z of [zb0, zr0, zr1, zb1, (zr0 + zr1) / 2 - 0.05, (zr0 + zr1) / 2 + 0.05, zr1 - 0.25, zr1 - 0.12]) if (z > -L / 2 && z < L / 2) zs.add(+z.toFixed(4));
    const Z = [...zs].sort((a, b) => a - b);

    // сечение (правая половина), снизу от середины днища вверх до середины крыши
    const RING = 11;
    function section(z) {
      const w = planW(z);
      const end = 1 - w / hw; // 0 в середине, 1 на самом конце
      let ys = deck(z);
      ys -= (ys - gc) * 0.22 * Math.pow(end, 0.6);
      const hu = hump(z);
      const yo = Math.max(ys, hu); // верх крыла
      ys = Math.max(ys, hu - 0.05); // капот между крыльями чуть ниже
      const y0 = Math.min(floor(z), yo - 0.08);
      const g = gh(z);
      const top = ys + g * ch;
      const wt = w * (boxy ? 0.9 : 0.74); // ширина крыши
      const pts = [
        [0, y0 + 0.01],
        [w * 0.86, y0],
        [w * 0.97, y0 + 0.06],
        [w, y0 + Math.max(0.04, Math.min(0.1, (yo - y0) * 0.3))],
        [w * 1.0, yo - (yo - y0) * 0.22],
        [w * 0.985, yo - 0.03],
        [w * 0.94, yo + 0.005],
        [w * 0.9 - (1 - g) * w * 0.05, ys + 0.015 + g * 0.03],
        [w * 0.9 + (wt * 0.96 - w * 0.9) * g, ys + 0.02 + g * (ch - 0.06)],
        [w * 0.86 + (wt * 0.82 - w * 0.86) * g, ys + 0.03 + g * (ch - 0.005)],
        [0, ys + 0.04 + g * (ch + 0.02)],
      ];
      // горб крыла плавно уходит к середине
      if (yo > ys + 0.01) { pts[7][1] = Math.max(pts[7][1], ys + (yo - ys) * 0.75); pts[7][0] = Math.min(pts[7][0], w * 0.86); }
      return { pts, g, w, ys, y0 };
    }
    const secs = Z.map(section);

    // вершины: кольцо = правая половина 0..10, левая 9..1 (зеркально)
    const pos = [], idxPaint = [], idxGlass = [], idxRoof = [];
    const ringIdx = [];
    for (let s = 0; s < Z.length; s++) {
      const base = pos.length / 3, sec = secs[s];
      for (let j = 0; j < RING; j++) pos.push(sec.pts[j][0], sec.pts[j][1], Z[s]);
      for (let j = RING - 2; j >= 1; j--) pos.push(-sec.pts[j][0], sec.pts[j][1], Z[s]);
      ringIdx.push(base);
    }
    const RL = RING + (RING - 2); // вершин в кольце
    // номер отрезка правой половины для отрезка полного кольца
    const segOf = (k) => (k < RING - 1 ? k : RL - 1 - k);
    const midB = (zr0 + zr1) / 2;
    for (let s = 0; s < Z.length - 1; s++) {
      const za = Z[s], zb = Z[s + 1], zm = (za + zb) / 2;
      const ga = secs[s].g, gb = secs[s + 1].g, gm = (ga + gb) / 2;
      for (let k = 0; k < RL; k++) {
        const k2 = (k + 1) % RL;
        const a = ringIdx[s] + k, b = ringIdx[s] + k2, c = ringIdx[s + 1] + k, d = ringIdx[s + 1] + k2;
        const seg = segOf(k);
        let kind = "paint";
        if (gm > 0.02) {
          const ramp = zm < zr0 || zm > zr1;
          const pillarB = Math.abs(zm - midB) < 0.05 && cl > 2.2;
          const pillarC = !ramp && zm > zr1 - 0.25 && zm < zr1 - 0.1 && !S.bed;
          if (seg === 7) kind = pillarB || pillarC ? "paint" : "glass"; // боковое окно
          else if (seg === 8) kind = ramp ? "roof" : "roof"; // стойка и край крыши
          else if (seg === 9) kind = ramp ? "glass" : S.glassRoof ? "glass" : "roof"; // лобовое, заднее, крыша
          if (ramp && seg === 7 && gm < 0.15) kind = "roof";
        }
        const L2 = kind === "glass" ? idxGlass : kind === "roof" ? idxRoof : idxPaint;
        // порядок обхода: наружу
        L2.push(a, b, c, b, d, c);
      }
    }
    // торцы: веер к центру сечения
    for (const s of [0, Z.length - 1]) {
      const sec = secs[s];
      const cy = (sec.y0 + sec.ys) / 2;
      const ci = pos.length / 3;
      pos.push(0, cy, Z[s]);
      for (let k = 0; k < RL; k++) {
        const a = ringIdx[s] + k, b = ringIdx[s] + ((k + 1) % RL);
        if (s === 0) idxPaint.push(ci, b, a); else idxPaint.push(ci, a, b);
      }
    }
    const body = new THREE.BufferGeometry();
    body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    body.setIndex([...idxPaint, ...idxRoof, ...idxGlass]);
    body.addGroup(0, idxPaint.length, 0);
    body.addGroup(idxPaint.length, idxRoof.length, 1);
    body.addGroup(idxPaint.length + idxRoof.length, idxGlass.length, 2);
    body.computeVertexNormals();
    const DM = [[zb0, zb1, belt, gc], [L / 2, hw, wz, wr]];
    dims(body, DM);
    // нормали на торцах сглаживаются со стенками: для лака это даже лучше
    body.computeBoundingSphere();

    // поверхность спереди и сзади: где кузов на высоте x
    const endZ = (x, sign) => {
      const u = Math.pow(Math.max(0, 1 - Math.pow(Math.min(0.999, Math.abs(x) / hw), p)), 1 / p);
      return sign * (L / 2) * u;
    };
    const yawAt = (x, sign) => { const d = 0.02; return -Math.atan((endZ(x + d, sign) - endZ(x - d, sign)) / (2 * d)); };
    // полоса по изгибу носа или кормы: бамперы, фары-полоски
    const strip = (B, sign, y, h, depth, xMax, inset, color, x0 = -xMax, n = 10) => {
      for (let k = 0; k < n; k++) {
        const xa = x0 + ((xMax - x0) * k) / n, xb = x0 + ((xMax - x0) * (k + 1)) / n;
        const za = endZ(xa, sign) - sign * inset, zb2 = endZ(xb, sign) - sign * inset;
        const len = Math.hypot(xb - xa, zb2 - za);
        put(B, PR.box, T((xa + xb) / 2, y, (za + zb2) / 2, len + 0.012, h, depth, 0, -Math.atan2(zb2 - za, xb - xa), 0), color);
      }
    };

    const trim = Bucket(), chrome = Bucket(), light = Bucket(), extraPaint = Bucket();
    if (lo) {
      for (const sx of [-1, 1]) for (const az of axles) {
        put(trim, PR.cyl8, T(sx * (hw - 0.14), wr, az, wr, 0.24, wr, 0, 0, Math.PI / 2), "#18191b");
        put(chrome, PR.cyl8, T(sx * (hw - 0.02), wr, az, wr * 0.6, 0.02, wr * 0.6, 0, 0, Math.PI / 2), "#b9bec5");
        put(trim, PR.box, T(sx * (hw - 0.26), wr + wr * 0.4, az, 0.26, wr * 0.9, wr * 2), "#0b0b0c");
      }
      for (const sx of [-1, 1]) {
        put(light, PR.box, T(sx * hw * 0.68, Math.max(gc + 0.18, deck(-L / 2 + 0.25) - 0.1), endZ(sx * hw * 0.68, -1), 0.3, 0.08, 0.06, 0, yawAt(sx * hw * 0.68, -1), 0), "#f4f7ff");
        put(light, PR.box, T(sx * hw * 0.7, Math.max(gc + 0.2, tailY - 0.12), endZ(sx * hw * 0.7, 1), 0.3, 0.08, 0.06, 0, yawAt(sx * hw * 0.7, 1), 0), "#ff1e26");
      }
      put(trim, PR.box, T(0, gc + 0.1, -L / 2 + 0.12, W * 0.8, 0.12, 0.22), "#222428");
      put(trim, PR.box, T(0, gc + 0.1, L / 2 - 0.12, W * 0.8, 0.12, 0.22), "#222428");
      if (lo === 2) {
        // стоит у тротуара, её видно вблизи: колёса покруглее, зеркала, решётка, номера
        for (const sx of [-1, 1]) for (const az of axles) {
          put(trim, PR.cyl, T(sx * (hw - 0.13), wr, az, wr, 0.25, wr, 0, 0, Math.PI / 2), "#101113");
          put(trim, PR.cyl8, T(sx * (hw - 0.0), wr, az, wr * 0.52, 0.03, wr * 0.52, 0, 0, Math.PI / 2), "#2a2c30");
          for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; put(chrome, PR.box, T(sx * (hw + 0.015), wr - Math.sin(a) * wr * 0.29, az + Math.cos(a) * wr * 0.29, 0.02, wr * 0.1, wr * 0.56, a, 0, 0), "#b9bec5"); }
        }
        for (const sx of [-1, 1]) {
          const mz = zb0 + 0.25; put(trim, PR.box, T(sx * (planW(mz) + 0.07), belt + 0.08, mz, 0.17, 0.11, 0.09), "#17181b");
          for (const z of [zb0 + 0.62, (zb0 + zb1) / 2 + 0.4]) if (z < zb1) put(trim, PR.box, T(sx * (planW(z) + 0.004), belt - 0.12, z, 0.025, 0.03, 0.14), "#1c1d20");
          put(trim, PR.box, T(sx * (hw - 0.02), gc + 0.05, 0, 0.05, 0.08, wz * 2 - wr * 2.4), "#1d1e21");
        }
        put(trim, PR.box, T(0, Math.max(gc + 0.18, deck(-L / 2 + 0.25) - 0.16), endZ(0, -1) + 0.0, W * 0.4, 0.14, 0.06), "#0f1012");
        put(trim, PR.box, T(0, gc + 0.27, endZ(0, -1) - 0.015, 0.52, 0.11, 0.03), "#f4f2ea");
        put(trim, PR.box, T(0, gc + 0.36, endZ(0, 1) + 0.015, 0.52, 0.11, 0.03), "#f4f2ea");
      }
      return { body, idx: [idxPaint, idxRoof, idxGlass], paintExtra: null, trim: toGeo(trim), chrome: toGeo(chrome), light: toGeo(light), dims: { L, W, belt, roofY, zb0, zb1, cz, wz } };
    }
    const blackC = "#121316", rubber = "#18191b", plasticC = "#222428";
    const brightC = S.chrome ? chrome : trim;
    const brightCol = S.chrome ? "#e8ebef" : blackC;

    // ─ колёса: шина, диск со спицами, суппорт
    const spokes = S.price > 90000 ? 10 : S.price > 15000 ? 6 : 5;
    for (const sx of [-1, 1]) for (const az of axles) {
      const wx = sx * (hw - 0.14);
      put(trim, tireGeo, T(wx, wr, az, 0.5 + (W - 1.7) * 0.3, wr, wr), rubber);
      // обод и спицы
      put(chrome, PR.cyl, T(wx + sx * 0.1, wr, az, wr * 0.64, 0.05, wr * 0.64, 0, 0, Math.PI / 2), S.chrome ? "#dfe3e8" : "#a9aeb5");
      put(trim, PR.cyl, T(wx + sx * 0.115, wr, az, wr * 0.56, 0.03, wr * 0.56, 0, 0, Math.PI / 2), "#2a2c30");
      for (let k = 0; k < spokes; k++) {
        const a = (k / spokes) * Math.PI * 2;
        put(chrome, PR.box, T(wx + sx * 0.13, wr - Math.sin(a) * wr * 0.29, az + Math.cos(a) * wr * 0.29, 0.03, wr * 0.09, wr * 0.56, a, 0, 0), S.chrome ? "#e8ebef" : "#b9bec5");
      }
      put(chrome, PR.cyl8, T(wx + sx * 0.14, wr, az, wr * 0.14, 0.04, wr * 0.14, 0, 0, Math.PI / 2), "#d9dde2");
      // тормозной суппорт за спицами
      put(trim, PR.box, T(wx + sx * 0.08, wr + wr * 0.3, az - wr * 0.25, 0.05, wr * 0.25, wr * 0.3), S.price > 90000 ? "#d42a2a" : "#3a3c40");
      // подкрылок: тёмная арка внутри
      const sa = section(az), ry = Math.max(wr * 0.9, Math.min(wr * 1.13, sa.pts[4][1] - 0.06 - wr));
      put(trim, archGeo, T(sx * (hw - 0.26), wr, az, 0.26, ry, wr * 1.13), "#0b0b0c");
    }

    // ─ перед
    const fyH = Math.max(gc + 0.18, deck(-L / 2 + 0.25) - 0.1);
    for (const sx of [-1, 1]) {
      const x = sx * hw * 0.68;
      const z = endZ(x, -1) - 0.005;
      const yaw = yawAt(x, -1);
      if (S.id === "kopeyka" || S.id === "niva" || S.id === "gelik" || S.id === "mini") {
        // круглые фары
        put(chrome, PR.cyl, T(x, fyH, z + 0.02, 0.12, 0.05, 0.12, Math.PI / 2, 0, 0), "#d9dde2");
        put(light, PR.sph, T(x, fyH, z - 0.01, 0.1, 0.1, 0.04), "#fff6dc");
      } else {
        // вытянутая фара и полоса ходовых огней
        put(trim, PR.rbox, T(x, fyH, z + 0.03, wedge ? 0.42 : 0.34, wedge ? 0.07 : 0.12, 0.12, 0, yaw, 0), "#0e1014");
        put(light, PR.rbox, T(x + sx * 0.02, fyH + 0.01, z + 0.0, wedge ? 0.36 : 0.26, wedge ? 0.035 : 0.06, 0.08, 0, yaw, 0), "#f4f7ff");
        put(light, PR.box, T(x - sx * 0.04, fyH - (wedge ? 0.05 : 0.08), z + 0.01, 0.28, 0.015, 0.05, 0, yaw, 0), "#dff0ff");
      }
      // противотуманки
      put(light, PR.cyl8, T(sx * hw * 0.7, gc + 0.2, endZ(sx * hw * 0.7, -1) + 0.02, 0.045, 0.03, 0.045, Math.PI / 2, 0, 0), "#fff2cc");
      // зеркала: ножка и корпус у основания стойки
      const mz = zb0 + 0.25, my = belt + 0.1;
      put(trim, PR.box, T(sx * (planW(mz) + 0.04), my - 0.04, mz, 0.1, 0.04, 0.06), blackC);
      put(extraPaint, PR.rbox, T(sx * (planW(mz) + 0.09), my, mz, 0.15, 0.1, 0.09), "#fff");
      put(trim, PR.box, T(sx * (planW(mz) + 0.09), my, mz + 0.047, 0.12, 0.07, 0.01), "#3a4250");
    }
    // решётка
    const gz = endZ(0, -1) - 0.01;
    if (!S.noGrille) {
      if (S.bigGrille) {
        put(chrome, PR.box, T(0, gc + H * 0.55, gz + 0.02, 0.5, H * 0.46, 0.05), "#e8ebef");
        for (let k = -5; k <= 5; k++) put(chrome, PR.box, T(k * 0.042, gc + H * 0.55, gz - 0.005, 0.012, H * 0.42, 0.03), "#ffffff");
        put(chrome, PR.sph, T(0, gc + H * 0.82, gz + 0.06, 0.03, 0.06, 0.03), "#e8ebef"); // фигурка на капоте
      } else if (S.boxy) {
        put(trim, PR.box, T(0, fyH, gz + 0.02, W * 0.48, 0.22, 0.04), blackC);
        for (let k = -1; k <= 1; k++) put(chrome, PR.box, T(0, fyH + k * 0.06, gz - 0.002, W * 0.46, 0.012, 0.03), "#d9dde2");
      } else if (S.id === "bmw") {
        for (const sx of [-1, 1]) {
          put(chrome, PR.rbox, T(sx * 0.13, fyH - 0.02, gz + 0.03, 0.22, 0.16, 0.06), "#d9dde2");
          put(trim, PR.rbox, T(sx * 0.13, fyH - 0.02, gz + 0.02, 0.19, 0.13, 0.06), "#101114");
        }
      } else {
        put(trim, PR.rbox, T(0, fyH - 0.06, gz + 0.04, W * (wedge ? 0.5 : 0.36), wedge ? 0.08 : 0.15, 0.08), "#0f1012");
        if (S.chrome) put(chrome, PR.box, T(0, fyH - 0.06, gz + 0.0, W * 0.36, 0.015, 0.02), "#e8ebef");
      }
    }
    // нижний воздухозаборник и губа
    strip(trim, -1, gc + 0.1, 0.1, 0.1, hw * 0.88, 0.0, wedge ? "#0b0b0d" : plasticC, undefined, 14);
    if (wedge) for (const sx of [-1, 1]) strip(trim, -1, gc + 0.22, 0.1, 0.05, sx > 0 ? hw * 0.62 : -hw * 0.3, -0.005, "#0b0b0d", sx > 0 ? hw * 0.3 : -hw * 0.62, 4);
    // номер спереди
    put(trim, PR.box, T(0, gc + 0.28, endZ(0, -1) - 0.01, 0.52, 0.11, 0.02), "#f4f2ea");

    // ─ зад
    const ryH = Math.max(gc + 0.2, tailY - 0.12);
    for (const sx of [-1, 1]) {
      const x = sx * hw * 0.7;
      const z = endZ(x, 1) + 0.005;
      const yaw = yawAt(x, 1);
      put(trim, PR.rbox, T(x, ryH, z - 0.015, 0.4, wedge ? 0.08 : 0.14, 0.1, 0, yaw, 0), "#2a0608");
      put(light, PR.rbox, T(x, ryH, z - 0.005, 0.34, wedge ? 0.05 : 0.09, 0.08, 0, yaw, 0), "#ff1e26");
      put(light, PR.box, T(x - sx * 0.06, ryH - (wedge ? 0.05 : 0.07), z - 0.01, 0.12, 0.03, 0.06, 0, yaw, 0), "#ffffff");
      // выхлоп
      put(chrome, PR.cyl, T(sx * hw * (S.price > 60000 ? 0.5 : 0.6), gc + 0.08, endZ(sx * hw * 0.55, 1) - 0.02, 0.045, 0.14, 0.045, Math.PI / 2, 0, 0), "#c9cdd2");
    }
    if (S.id === "tesla" || S.id === "porsche" || S.id === "urus" || S.id === "lambo") strip(light, 1, ryH + 0.04, 0.018, 0.04, hw * 0.55, -0.004, "#ff2a30", undefined, 8);
    put(trim, PR.box, T(0, gc + 0.32, endZ(0, 1) + 0.01, 0.52, 0.11, 0.02), "#f4f2ea");
    strip(trim, 1, gc + 0.11, 0.11, 0.1, hw * 0.88, 0.0, plasticC, undefined, 14);
    if (S.price > 30000) strip(trim, 1, gc + 0.05, 0.05, 0.14, hw * 0.5, 0.02, "#0b0b0d", undefined, 6); // диффузор

    // ─ бока: пороги, ручки, молдинг
    for (const sx of [-1, 1]) {
      put(trim, PR.box, T(sx * (hw - 0.02), gc + 0.05, 0, 0.05, 0.08, wz * 2 - wr * 2.4), plasticC);
      const hz = [zb0 + 0.55, (zb0 + zb1) / 2 + 0.35];
      for (const z of hz) if (z < zb1) put(brightC, PR.rbox, T(sx * (planW(z) + 0.005), belt - 0.12, z, 0.03, 0.035, 0.14), brightCol);
      if (S.chrome) put(chrome, PR.box, T(sx * (hw * 0.95 + 0.005), belt + 0.005, (zb0 + zb1) / 2, 0.02, 0.02, cl * 0.95), "#e8ebef");
      // рамка окон
      put(trim, PR.box, T(sx * (hw * 0.9 + 0.003), belt + 0.03, (zb0 + zb1) / 2, 0.02, 0.03, cl * 0.9), blackC);
    }

    // ─ особые детали
    if (S.spoiler === "wing") {
      put(trim, PR.rbox, T(0, belt + 0.36, L / 2 - 0.3, W * 0.92, 0.04, 0.34), blackC);
      for (const sx of [-1, 1]) put(trim, PR.box, T(sx * W * 0.3, belt + 0.18, L / 2 - 0.3, 0.05, 0.34, 0.12), blackC);
    } else if (S.spoiler === "duck") put(extraPaint, PR.rbox, T(0, tailY + 0.05, L / 2 - 0.22, W * 0.78, 0.06, 0.28, -0.25, 0, 0), "#fff");
    else if (S.spoiler === "lip") put(trim, PR.box, T(0, tailY + 0.025, L / 2 - 0.15, W * 0.6, 0.03, 0.12), blackC);
    if (S.rack) {
      for (const sx of [-1, 1]) put(trim, PR.box, T(sx * (hw * 0.62), roofY + 0.07, cz, 0.05, 0.05, cl * 0.75), blackC);
      for (const t of [-1, 0, 1]) put(trim, PR.box, T(0, roofY + 0.1, cz + t * cl * 0.25, W * 0.66, 0.03, 0.05), blackC);
    }
    if (S.spare) {
      put(trim, tireGeo, T(0, belt - H * 0.35, L / 2 + 0.12, 0.5, wr * 0.95, wr * 0.95, 0, Math.PI / 2, 0), rubber);
      put(chrome, PR.cyl, T(0, belt - H * 0.35, L / 2 + 0.2, wr * 0.55, 0.03, wr * 0.55, Math.PI / 2, 0, 0), "#c9cdd2");
    }
    if (S.bull) {
      put(chrome, PR.box, T(0, gc + H * 0.55, -L / 2 - 0.12, W * 0.72, 0.05, 0.05), "#c9cdd2");
      for (const sx of [-1, 1]) put(chrome, PR.box, T(sx * W * 0.25, gc + H * 0.4, -L / 2 - 0.12, 0.05, H * 0.6, 0.05), "#c9cdd2");
    }
    if (S.bed) {
      // кузов пикапа: борта и пол
      const z0 = zb1 + 0.04, z1 = L / 2 - 0.06, zc = (z0 + z1) / 2, len = z1 - z0;
      for (const sx of [-1, 1]) put(extraPaint, PR.box, T(sx * (hw - 0.05), belt + 0.16, zc, 0.08, 0.32, len), "#fff");
      put(extraPaint, PR.box, T(0, belt + 0.16, z1, W - 0.05, 0.32, 0.07), "#fff");
      put(trim, PR.box, T(0, belt + 0.02, zc, W - 0.18, 0.02, len - 0.04), "#1d1e21");
    }
    if (S.stripes) {
      // полосы по капоту, крыше и багажнику: кусками по верху кузова
      for (let k = 0; k < 24; k++) {
        const za = -L / 2 + 0.25 + (k / 24) * (L - 0.5), zb2 = za + (L - 0.5) / 24, zm = (za + zb2) / 2;
        const ya = section(za).pts[10][1], yb = section(zb2).pts[10][1];
        if (gh(zm) > 0.05 && gh(zm) < 0.95) continue; // на стёклах полос нет
        for (const sx of [-0.16, 0.16]) put(trim, PR.box, T(sx, (ya + yb) / 2 + 0.004, zm, 0.14, 0.008, Math.hypot(zb2 - za, yb - ya) + 0.01, -Math.atan2(yb - ya, zb2 - za), 0, 0), S.roof || "#f4f1ea");
      }
    }
    // антенна-плавник
    put(trim, PR.rbox, T(0, roofY + 0.04, zr1 - 0.1, 0.05, 0.06, 0.16), blackC);

    const parts = {
      body,
      paintExtra: extraPaint.pos.length ? dims(toGeo(extraPaint), [[0, 0, 0, gc], [0, 0, 0, 0]]) : null,
      trim: toGeo(trim), chrome: toGeo(chrome), light: toGeo(light),
      dims: { L, W, belt, roofY, zb0, zb1, cz, wz },
    };
    return parts;
  }

  // ───────── сборка машины ─────────
  // opts: cop, taxi, still (мигалки горят без анимации)
  function build(S, color, opts = {}) {
    const md = model(S);
    const g = new THREE.Group();
    g.userData.shape = S.id;
    const bodyCol = opts.cop ? "#f4f6f8" : color || S.color;
    const pm = paint(bodyCol);
    const roofM = S.roof && !opts.cop ? paint(S.roof) : pm;
    // близко подробная, дальше 40 м простая (в 5 раз меньше треугольников)
    const lod = new THREE.LOD();
    g.add(lod);
    const level = (m, dist) => {
      const grp = new THREE.Group();
      const add = (geo, mat, shadow = true) => { const x = new THREE.Mesh(geo, mat); x.castShadow = shadow; grp.add(x); return x; };
      add(m.body, [pm, roofM, MAT.glass]);
      if (m.paintExtra) add(m.paintExtra, pm);
      add(m.trim, MAT.trim);
      add(m.chrome, MAT.chrome, false);
      add(m.light, MAT.light, false);
      lod.addLevel(grp, dist);
    };
    level(md, 0);
    level(model(S, true), opts.lodDist || 40);
    const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; g.add(m); return m; };
    let lights = null;
    const D = md.dims;
    if (opts.cop) {
      // ливрея: синяя полоса и надпись, люстра на крыше
      const liv = copLivery(S);
      add(liv, MAT.trim, false);
      const red = opts.still ? lightMats.red : new THREE.MeshStandardMaterial({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 0 });
      const blue = opts.still ? lightMats.blue : new THREE.MeshStandardMaterial({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 0 });
      const base = new THREE.Mesh(PR.box, MAT.trim); base.position.set(0, D.roofY + 0.06, D.cz); base.scale.set(1.2, 0.05, 0.32); g.add(base);
      for (const [mat, x] of [[red, -0.3], [blue, 0.3]]) { const m = new THREE.Mesh(PR.rbox, mat); m.position.set(x, D.roofY + 0.13, D.cz); m.scale.set(0.56, 0.12, 0.28); g.add(m); }
      lights = [red, blue];
    }
    if (opts.taxi || S.taxi) {
      const sign = new THREE.Mesh(PR.rbox, taxiSignM); sign.position.set(0, D.roofY + 0.14, D.cz); sign.scale.set(0.62, 0.2, 0.26); g.add(sign);
      add(taxiChecks(S), MAT.trim, false);
    }
    return { g, lights };
  }
  const lightMats = {
    red: new THREE.MeshStandardMaterial({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 1.4 }),
    blue: new THREE.MeshStandardMaterial({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 1.4 }),
  };
  const taxiSignM = new THREE.MeshStandardMaterial({ color: "#ffd23f", emissive: "#ffb000", emissiveIntensity: 0.7 });
  const livCache = new Map();
  function copLivery(S) {
    if (livCache.has(S.id)) return livCache.get(S.id);
    const md = model(S), D = md.dims, B = Bucket();
    for (const sx of [-1, 1]) {
      put(B, PR.box, T(sx * (D.W / 2 + 0.004), D.belt - 0.26, 0, 0.012, 0.16, D.L * 0.86), "#1f4fb8");
      put(B, PR.box, T(sx * (D.W / 2 + 0.006), D.belt - 0.15, 0, 0.012, 0.03, D.L * 0.8), "#e8303a");
    }
    put(B, PR.box, T(0, D.belt + 0.002, -D.L / 2 + 0.7, D.W * 0.5, 0.01, 0.5), "#1f4fb8");
    const g = toGeo(B);
    livCache.set(S.id, g);
    return g;
  }
  const taxiCache = new Map();
  function taxiChecks(S) {
    if (taxiCache.has(S.id)) return taxiCache.get(S.id);
    const md = model(S), D = md.dims, B = Bucket();
    for (const sx of [-1, 1]) for (let k = 0; k < 12; k++) for (let r = 0; r < 2; r++) {
      put(B, PR.box, T(sx * (D.W / 2 + 0.004), D.belt - 0.12 - r * 0.05, D.zb0 + 0.2 + k * 0.1 + (r % 2) * 0.05, 0.012, 0.05, 0.05), (k + r) % 2 ? "#16171a" : "#ffd23f");
    }
    const g = toGeo(B);
    taxiCache.set(S.id, g);
    return g;
  }

  // машина у тротуара для инстансинга: кузов отдельно (цвет у каждой свой), остальное одним куском. Нос в +x
  function parked(S) {
    const m = model(S, 2);
    const sub = (ix) => { const g = new THREE.BufferGeometry(); for (const k of ["position", "normal", "aDim", "aDim2"]) g.setAttribute(k, m.body.attributes[k]); g.setIndex(ix); return g; };
    const body = sub([...m.idx[0], ...m.idx[1]]);
    const glass = sub(m.idx[2]).toNonIndexed(), P = [], N = [], C2 = [];
    const take = (g, c) => { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); if (g.attributes.color) C2.push(...g.attributes.color.array); else { tmpC.set(c); for (let i = 0; i < g.attributes.position.count; i++) C2.push(tmpC.r, tmpC.g, tmpC.b); } };
    take(glass, "#10161d"); take(m.trim); take(m.chrome); take(m.light);
    const rest = new THREE.BufferGeometry();
    rest.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); rest.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); rest.setAttribute("color", new THREE.Float32BufferAttribute(C2, 3));
    rest.computeBoundingSphere(); body.computeBoundingSphere();
    return { body, rest };
  }

  return { build, setEnv, paint, parked, MAT, envMap, onEnv(f) { users.push(f); if (cur) f(cur); } };
}
