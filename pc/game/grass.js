// Живая трава вокруг героя: пучки травинок стоят на газонах, качаются и пригибаются под ногами. Где газон, считаем по карте:
// площади и дорожки района раскладываем в клетки по метру, один раз на квартал.
//
// createGrass(THREE, scene, G, U) → { update(P, gfx), root }
const LAYERS = [[2, 1], [10, 1], [11, 0], [9, 0], [3, 1], [4, 2], [7, 0], [12, 1], [5, 0], [6, 0], [8, 1], [1, 0]]; // площадь → 1 газон, 2 лес, 0 пусто; снизу вверх, как их рисует citymesh
const REACH = { low: null, mid: [5.5, 12, 0.42], high: [9, 20, 0.36], ultra: [14, 32, 0.32] }; // густо до, реже до, шаг
const hash = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

export function createGrass(THREE, scene, G, U) {
  const T = 200, masks = new Map(), CAP = 7000; let miss = false; // квартал ещё не загружен: спросим снова
  function fill(m, rings, x0, z0, v) { // многоугольник по строкам, дыры учитываются сами
    for (let j = 0; j < T; j++) {
      const z = z0 + j + 0.5, X = []; for (const R of rings) for (let q = 0, p = R.length - 2; q < R.length; p = q, q += 2) { const za = R[p + 1], zb = R[q + 1]; if (za > z !== zb > z) X.push(R[p] + ((z - za) / (zb - za)) * (R[q] - R[p])); }
      if (X.length < 2) continue; X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) { const a = Math.max(0, Math.ceil(X[k] - x0 - 0.5)), b = Math.min(T - 1, Math.floor(X[k + 1] - x0 - 0.5)); for (let i = a; i <= b; i++) m[i + j * T] = v; }
    }
  }
  function mask(i, j) {
    const key = i + "," + j; let m = masks.get(key); if (m !== undefined) return m; const t = G.loaded(i * T + 1, j * T + 1) ? G.tile(i, j) : null; if (!t) return null; m = new Uint8Array(T * T); const x0 = i * T, z0 = j * T; let any = false;
    for (const [k, v] of LAYERS) for (const a of t.a) if (a.k === k) { fill(m, a.rings, x0, z0, v); any ||= v > 0; }
    if (any) {
      for (const p of t.st?.pads || []) fill(m, [p], x0, z0, 0);
      for (const q of t.pits || []) { const w = q.W / 2 + 0.6; fill(m, [[...q.at(-0.9, -w), ...q.at(q.len + 0.7, -w), ...q.at(q.len + 0.7, w), ...q.at(-0.9, w)]], x0, z0, 0); }
      for (const b of t.b) if (!(b.mh > 2.2)) fill(m, b.rings, x0, z0, 0);
      for (const r of t.r) { const w = r.w / 2 + 0.45, P = r.pts; for (let q = 2; q < P.length; q += 2) { const ax = P[q - 2] - x0, az = P[q - 1] - z0, dx = P[q] - x0 - ax, dz = P[q + 1] - z0 - az, L2 = dx * dx + dz * dz || 1e-6, i0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - w)), i1 = Math.min(T - 1, Math.ceil(Math.max(ax, ax + dx) + w)), j0 = Math.max(0, Math.floor(Math.min(az, az + dz) - w)), j1 = Math.min(T - 1, Math.ceil(Math.max(az, az + dz) + w)); for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) { const px = ii + 0.5 - ax, pz = jj + 0.5 - az, u = Math.max(0, Math.min(1, (px * dx + pz * dz) / L2)); if ((px - dx * u) ** 2 + (pz - dz * u) ** 2 < w * w) m[ii + jj * T] = 0; } } }
    } else m = 0;
    masks.set(key, m); if (masks.size > 40) masks.delete(masks.keys().next().value); return m;
  }
  const at = (x, z) => { const i = Math.floor(x / T), j = Math.floor(z / T), m = mask(i, j); if (m === null) miss = true; return m ? m[Math.floor(x - i * T) + Math.floor(z - j * T) * T] : 0; };

  // пучок: одиннадцать травинок разной высоты
  const P = [], UV = [], I = []; for (let b = 0; b < 11; b++) {
    const a = b * 2.4, r = 0.05 + 0.17 * Math.sqrt((b + 0.5) / 11), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + 0.38 * hash(b, 1, 0), w = 0.0055 + 0.004 * hash(b, 2, 0), t = a * 1.7, cx = Math.cos(t), cz = Math.sin(t), lean = 0.18 + 0.30 * hash(b, 3, 0), base = P.length / 3;
    for (const [k, q] of [[0, 1], [0.55, 0.8], [1, 0]]) { const l = lean * h * k * k; for (const s of q ? [-1, 1] : [0]) { P.push(x + cx * w * q * s * 1.6 - cz * l, h * k, z + cz * w * q * s * 1.6 + cx * l); UV.push(hash(b, 4, 0), k); } }
    I.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); A.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iG", A); g.instanceCount = 0;
  const foot = { value: new THREE.Vector4(0, 0, 0, 20) }, m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }); m.customProgramCacheKey = () => "grass1";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uSnow: U.uSnow || { value: 0 }, uFoot: foot });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 iG; uniform float uTime; uniform vec4 uFoot; varying vec3 vGr;").replace("#include <begin_vertex>", `
float gc = cos(iG.z), gs = sin(iG.z), gh = position.y, gd = distance(iG.xy, cameraPosition.xz), gf = 1.0 - smoothstep(uFoot.w * 0.72, uFoot.w, gd), gz = fract(iG.w), gH = (0.055 + 0.075 * gz) * (floor(iG.w) > 1.5 ? 1.7 : 1.0) * gf;
vec3 transformed = vec3(position.x * gc + position.z * gs, gh * gH, -position.x * gs + position.z * gc); transformed.xz *= 0.75 + 0.6 * gz; transformed.xz += iG.xy;
float gw = uTime * 1.6 + iG.x * 0.55 + iG.y * 0.4; transformed.xz += vec2(sin(gw) + 0.4 * sin(gw * 2.7 + gz * 9.0), cos(gw * 0.8)) * 0.035 * gh * gh * gf;
vec2 gp = transformed.xz - uFoot.xz; float gl = length(gp); transformed.xz += gp / max(gl, 0.05) * smoothstep(0.55, 0.10, gl) * 0.12 * gh; transformed.y *= 1.0 - 0.7 * smoothstep(0.45, 0.10, gl);
vGr = vec3(gh, gz, uv.x);`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSnow; varying vec3 vGr;").replace("#include <color_fragment>", `
vec3 gA = mix(vec3(0.026, 0.045, 0.010), vec3(0.036, 0.052, 0.012), vGr.y), gB = mix(vec3(0.105, 0.185, 0.034), vec3(0.200, 0.215, 0.062), vGr.y * 0.55 + vGr.z * 0.35);
diffuseColor.rgb = mix(gA, gB, vGr.x * vGr.x * 0.75 + vGr.x * 0.25); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.84, 0.90), uSnow * smoothstep(0.15, 0.8, vGr.x));`).replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 nonPerturbedNormal = normal;");
  };
  const root = new THREE.Mesh(g, m); root.frustumCulled = false; root.receiveShadow = true; root.visible = false; root.name = "grass"; scene.add(root); let ox = 1e9, oz = 0, mode = "", n = 0, wait = 0;
  function update(p, gfx) {
    const Q = REACH[gfx]; foot.value.x = p.x; foot.value.z = p.z; if (!Q) { root.visible = false; return; } if (gfx === mode && Math.hypot(p.x - ox, p.z - oz) < 1.6 && wait-- > 0) return;
    mode = gfx; ox = p.x; oz = p.z; wait = 240; miss = false; const [r1, r2, s1] = Q, a = A.array; n = 0; foot.value.w = r2;
    const put = (s, lo, hi, k, big) => { const i0 = Math.floor((ox - hi) / s), i1 = Math.ceil((ox + hi) / s), j0 = Math.floor((oz - hi) / s), j1 = Math.ceil((oz + hi) / s); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (n >= CAP) return; const h1 = hash(i, j, k), h2 = hash(j, i, k + 3), x = (i + h1) * s, z = (j + h2) * s, d = Math.hypot(x - ox, z - oz); if (d < lo || d > hi) continue; const v = at(x, z); if (!v || (v === 2 && h1 > 0.45)) continue; a[n * 4] = x; a[n * 4 + 1] = z; a[n * 4 + 2] = h1 * 6.283; a[n * 4 + 3] = (v === 2 ? 2 : 1) + Math.min(0.99, h2 * 0.8 + big); n++; } };
    put(s1, 0, r1, 1, 0); put(s1 * 2.1, r1, r2, 2, 0.19); g.instanceCount = n; root.visible = n > 0; if (miss) wait = 25; A.clearUpdateRanges?.(); A.addUpdateRange?.(0, n * 4); A.needsUpdate = true;
  }
  return { update, root, get count() { return n; } };
}
