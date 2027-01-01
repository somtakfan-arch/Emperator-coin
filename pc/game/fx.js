// Дым, пыль, искры, огонь, осколки и следы шин.
// Клубы и искры летят на видеокарте: процессор только записывает, откуда и куда. Рисуются в сцене осадков (fall.js), после сглаживания.
// Осколки — маленькие тела с отскоком. Следы — одна длинная лента четырёхугольников по кругу.
//
// createFx(THREE, { scene, fall, TX, sound, G }) → { hit, scrape, shards, boom, car, tyres, snow, debris, update }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const SMOKE = 0, FIRE = 1, SPARK = 2, BIT = 3, STAR = 4, JET = 5; // STAR и JET — вспышка выстрела: спереди и сбоку ствола

export function createFx(THREE, { scene, fall, TX, sound, G, dents }) {
  // ───────── клубы и искры ─────────
  const N = 1400, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const at = ["aA", "aB", "aC", "aD"].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; }), [aA, aB, aC, aD] = at; for (let i = 0; i < N; i++) aA.setW(i, -1e6);
  let head = 0, until = -1, used = 0, dirty = false;
  const clock = { value: 0 }, U = { ...fall.common, uT: clock, uW: { value: new THREE.Vector3(0.35, 0, 0.2) }, tNoise: TX.U.tNoise, uZen: TX.U.uZen, uFx: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, uniforms: { ...U, uH: fall.uH }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD; uniform float uT; uniform float uH; uniform vec3 uW; varying vec2 vQ; varying vec4 vP; varying vec3 vT2; ${fall.LIGHT}
varying vec3 vC; varying float vA; varying float vZ; varying vec3 vL;
void main() { float t = uT - aA.w, k = t / max(aB.w, 0.01); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vZ = 0.0; vQ = position.xy; vC = vec3(0.0); vL = vec3(0.0); vP = vec4(0.0); vT2 = vec3(0.0); if (t < 0.0 || k >= 1.0) return;
  float kd = aC.w; if (kd > 3.5) { // вспышка не летит: стоит у ствола, aB — куда он смотрит
    vec3 a = mat3(viewMatrix) * aB.xyz, m = (viewMatrix * vec4(aA.xyz, 1.0)).xyz; if (m.z > -0.2) return; float g = 1.0 + 0.35 * k;
    if (kd < 4.5) { float w = aD.w * 6.2832, c = cos(w), s = sin(w); m += a * 0.05; m.xy += vec2(vQ.x * c - vQ.y * s, vQ.x * s + vQ.y * c) * aC.x * g; } else m += a * (vQ.y * 0.5 + 0.5) * aC.y * g + normalize(cross(a, m) + vec3(1e-4)) * vQ.x * aC.x;
    gl_Position = projectionMatrix * vec4(m, 1.0); vZ = -m.z - 0.02; vC = aD.rgb; vP = vec4(kd, k, aD.w, t); vA = aC.z * (1.0 - k * k); return; }
  float dr = kd < 0.5 ? 1.9 : kd < 1.5 ? 1.5 : kd < 2.5 ? 0.9 : 0.35, e = exp(-dr * t); vec3 v = aB.xyz * e, p = aA.xyz + aB.xyz * (1.0 - e) / dr;
  float up = kd < 0.5 ? 0.35 + 0.9 * (1.0 - aD.r) : kd < 1.5 ? 1.5 : 0.0; if (kd > 1.5) { p.y -= 4.9 * t * t; v.y -= 9.8 * t; if (p.y < 0.09) { p.y = 0.09; v = vec3(v.x, 0.0, v.z) * 0.2; } } else { p.y += up * (t - (1.0 - exp(-1.2 * t)) / 1.2); p += uW * t * smoothstep(0.0, 2.0, t) * (kd < 0.5 ? 1.0 : 0.4); p.y = max(p.y, 0.1 + 0.25 * aC.x); }
  float r = mix(aC.x, aC.y, kd > 1.5 ? 0.0 : sqrt(k)); vec4 mv = viewMatrix * vec4(p, 1.0); float z = -mv.z; if (z < 0.15) return; vec2 q = position.xy;
  if (kd > 1.5 && kd < 2.5) { vec3 vv = mat3(viewMatrix) * v; float s = length(vv.xy); vec2 d = s > 0.02 ? vv.xy / s : vec2(1.0, 0.0), n = vec2(-d.y, d.x); float w = max(r, 0.75 * z / uH), L = clamp(s * 0.022, w, 0.5); mv.xy += d * q.y * L + n * q.x * w; }
  else { float a = aD.w * 6.2832 + (aD.w - 0.5) * t * (kd < 0.5 ? 0.7 : 1.6), c = cos(a), s = sin(a); float R = kd > 2.5 ? max(r, 0.8 * z / uH) : r; mv.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c) * R; }
  gl_Position = projectionMatrix * mv; vZ = kd < 1.5 ? z - r * 0.5 : z; vC = aD.rgb; vP = vec4(kd, k, aD.w, t); vT2 = p; vL = litAt(p) + uFlash * 0.4;
  float in0 = smoothstep(0.0, kd < 0.5 ? 0.10 : 0.04, k), out0 = kd < 1.5 ? (1.0 - k) * (1.0 - k) : 1.0 - k * k * k; vA = aC.z * in0 * out0 * smoothstep(0.25, kd < 1.5 ? 1.4 : 0.5, z); }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vP; varying vec3 vT2; varying vec3 vL; uniform sampler2D tNoise; uniform vec3 uZen; ${fall.FRAG}
void main() { float r = length(vQ), kd = vP.x, k = vP.y; if (r > 1.0 && kd < 2.5 && kd < 1.5) discard; float rm = kd > 1.5 && kd < 3.5 ? 1.0 : room(); if (rm <= 0.0) discard;
  if (kd > 3.5) { vec3 c; if (kd < 4.5) { float an = atan(vQ.y, vQ.x), s = vP.z * 50.0, n = texture2D(tNoise, vQ * 0.35 + vP.z * vec2(9.0, 5.0)).r, l = 0.42 + 0.26 * cos(an * 2.0 + s) + 0.2 * cos(an * 3.0 - s * 1.7) + 0.12 * cos(an * 7.0 + s * 2.3), x = r / max(0.1, l * (0.6 + 0.8 * n)), e = max(0.0, 1.0 - r); e *= e; c = vec3(7.5, 5.6, 3.2) * exp(-r * r * 60.0) + vec3(3.4, 1.45, 0.34) * exp(-x * x * 3.6) * e + vec3(0.42, 0.14, 0.03) * exp(-r * 3.4) * e; }
    else { float v = vQ.y * 0.5 + 0.5, n = texture2D(tNoise, vec2(vQ.x * 0.22 + vP.z * 7.0, v * 0.55 + vP.z * 3.0)).r, w = sqrt(v) * (1.0 - v) * 2.1 * (0.45 + n) + 0.05, e = smoothstep(1.0, 0.0, abs(vQ.x) / w); c = mix(vec3(6.5, 4.4, 2.2), vec3(2.4, 0.75, 0.14), smoothstep(0.0, 0.7, v)) * e * e * (1.0 - v); }
    gl_FragColor = vec4(c * vC * vA * rm, 0.0); return; }
  if (kd < 0.5) { vec2 u = vQ * 0.16 + vP.z * vec2(7.3, 3.1); float n = texture2D(tNoise, u + vec2(0.0, vP.w * 0.013)).r * 0.65 + texture2D(tNoise, u * 2.7 - vec2(vP.w * 0.02, 0.0)).g * 0.35; float a = smoothstep(1.0, 0.12, r + (n - 0.5) * 1.15) * vA * rm; if (a < 0.003) discard;
    float sh = 0.72 + 0.5 * (n - 0.4) + 0.22 * vQ.y; gl_FragColor = vec4(vC * vL * sh * a, a); }
  else if (kd < 1.5) { vec2 u = vQ * 0.22 + vP.z * vec2(5.1, 9.7); float n = texture2D(tNoise, u - vec2(0.0, vP.w * 0.22)).r * 0.6 + texture2D(tNoise, u * 2.3 - vec2(0.0, vP.w * 0.4)).b * 0.4; float h = (1.0 - r * r) * 1.35 - k * 0.85 + (n - 0.5) * 1.9; if (h < 0.02) discard;
    vec3 c = mix(vec3(0.9, 0.10, 0.01), vec3(1.0, 0.42, 0.06), smoothstep(0.1, 0.55, h)); c = mix(c, vec3(1.0, 0.82, 0.42), smoothstep(0.55, 1.1, h)); float a = smoothstep(0.02, 0.35, h) * vA * rm; gl_FragColor = vec4(c * (0.6 + 3.4 * h * h) * a * vC.r, a * 0.35); }
  else if (kd < 2.5) { float a = (1.0 - vQ.x * vQ.x) * smoothstep(1.0, 0.2, abs(vQ.y)) * vA; if (texture2D(tD, gl_FragCoord.xy * uPx).r < 0.0) discard; float zz = room2(); a *= zz; gl_FragColor = vec4(mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.86, 0.55), pow(1.0 - k, 2.0)) * vC * a * 7.0, 0.0); }
  else { float a = smoothstep(1.0, 0.75, r) * vA * room2(); if (a < 0.02) discard; gl_FragColor = vec4(vC * vL * a, a); } }`.replace("void main()", "float room2() { float d = texture2D(tD, gl_FragCoord.xy * uPx).r; float z = (2.0 * uCam.x * uCam.y) / (uCam.y + uCam.x - (d * 2.0 - 1.0) * (uCam.y - uCam.x)); return smoothstep(-0.12, 0.02, z - vZ); }\nvoid main()") });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; fall.scene.add(mesh);
  const time = () => clock.value;
  // kind, место, скорость, жизнь, размеры, плотность, цвет
  function add(kind, x, y, z, vx, vy, vz, life, r0, r1, a, r = 1, g = r, b = r, late = 0) {
    const i = head; head = (head + 1) % N; used = Math.max(used, i + 1); const t = time() + late; aA.setXYZW(i, x, y, z, t); aB.setXYZW(i, vx, vy, vz, life); aC.setXYZW(i, r0, r1, a, kind); aD.setXYZW(i, r, g, b, Math.random()); until = Math.max(until, t + life); dirty = true;
  }

  // ───────── осколки ─────────
  const M = 220, sg = new THREE.BufferGeometry(); { const v = [[-0.5, 0.1, -0.32], [0.42, 0.06, -0.5], [0.5, 0.12, 0.28], [-0.1, 0.08, 0.5], [-0.5, -0.1, -0.32], [0.42, -0.06, -0.5], [0.5, -0.12, 0.28], [-0.1, -0.08, 0.5]], f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]], P = []; for (const t of f) for (const i of t) P.push(...v[i]); sg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); sg.computeVertexNormals(); }
  const bitM = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.25, envMapIntensity: 0.9 }), bits = new THREE.InstancedMesh(sg, bitM, M); bits.setColorAt(0, new THREE.Color(1, 1, 1)); bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bits.instanceColor.setUsage(THREE.DynamicDrawUsage); bits.frustumCulled = false; bits.count = 1; bits.receiveShadow = true; bits.userData.still = true; bits.matrixAutoUpdate = false; bits.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0)); scene.add(bits);
  const B = [], q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), ax = new THREE.Vector3(), m0 = new THREE.Matrix4(), p0 = new THREE.Vector3(), s0 = new THREE.Vector3(), col = new THREE.Color(); let bi = 0, moving = false;
  function bit(x, y, z, vx, vy, vz, sx, sy, sz, c, life = 14) { let b = B[bi]; if (!b) B[bi] = b = { q: new THREE.Quaternion(), w: new THREE.Vector3() }; Object.assign(b, { x, y, z, vx, vy, vz, sx, sy, sz, t: life, on: true, calm: false, i: bi }); b.q.setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))); b.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); bits.setColorAt(bi, c?.isColor ? c : col.set(c)); bits.instanceColor.needsUpdate = true; bi = (bi + 1) % M; bits.count = Math.max(bits.count, B.length); moving = true; }
  function stepBits(dt) {
    if (!moving) return; moving = false; let ch = false;
    for (const b of B) {
      if (!b.on) continue; moving = true; b.t -= dt; if (b.calm && b.t > 0.6) continue; ch = true; const fade = Math.min(1, b.t / 0.6); if (b.t <= 0) { b.on = false; bits.setMatrixAt(b.i, m0.makeScale(0, 0, 0)); continue; }
      if (!b.calm) { b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const w = b.w.length(); if (w > 0.01) b.q.premultiply(q0.setFromAxisAngle(ax.copy(b.w).divideScalar(w), w * dt)); const fl = 0.078 + b.sy * 0.12 + 0.004; if (b.y < fl) { b.y = fl; if (b.vy < -1.1) { b.vy *= -0.32; b.vx *= 0.62; b.vz *= 0.62; b.w.multiplyScalar(0.55); } else { b.vy = 0; const f = Math.exp(-dt * 7); b.vx *= f; b.vz *= f; b.w.multiplyScalar(Math.exp(-dt * 12)); q1.setFromUnitVectors(ax.set(0, 1, 0).applyQuaternion(b.q), p0.set(0, ax.y < 0 ? -1 : 1, 0)); b.q.premultiply(q1.slerp(q0.identity(), Math.exp(-dt * 10))); if (b.vx * b.vx + b.vz * b.vz < 0.01) b.calm = true; } } }
      bits.setMatrixAt(b.i, m0.compose(p0.set(b.x, b.y, b.z), b.q, s0.set(b.sx * fade, b.sy * fade, b.sz * fade)));
    }
    if (ch) bits.instanceMatrix.needsUpdate = true;
  }
  const GLASS = new THREE.Color("#bcd6d8"), BLACK = new THREE.Color("#121316"), CHROME = new THREE.Color("#b9bec4"), RED = new THREE.Color("#c0221a"), CLEAR = new THREE.Color("#f2f4f6");
  function debris(x, y, z, vx, vy, vz, n, cols, size = 0.06, spread = 2.4) { for (let i = 0; i < n; i++) { const s = size * rnd(0.5, 1.6); bit(x + rnd(-0.2, 0.2), Math.max(0.15, y + rnd(-0.15, 0.2)), z + rnd(-0.2, 0.2), vx + rnd(-spread, spread), Math.max(0, vy) + rnd(0.4, spread * 1.3), vz + rnd(-spread, spread), s * rnd(0.8, 1.8), s * rnd(0.12, 0.5), s, cols[Math.floor(Math.random() * cols.length)], rnd(9, 17)); } }

  // ───────── следы шин ─────────
  const K = 1500, tp = new THREE.BufferAttribute(new Float32Array(K * 12), 3), ta = new THREE.BufferAttribute(new Float32Array(K * 12), 3), tg = new THREE.BufferGeometry(); { const ix = new Uint16Array(K * 6); for (let i = 0; i < K; i++) ix.set([0, 1, 2, 2, 1, 3].map((v) => v + i * 4), i * 6); tg.setIndex(new THREE.BufferAttribute(ix, 1)); } for (const a of [tp, ta]) a.setUsage(THREE.DynamicDrawUsage); tg.setAttribute("position", tp); tg.setAttribute("aK", ta);
  const trM = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); trM.customProgramCacheKey = () => "skid1";
  trM.onBeforeCompile = (sh) => { sh.uniforms.tNoise = TX.U.tNoise; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aK; varying vec3 vK; varying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvK = aK; vWp = position;").replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vK; varying vec3 vWp; uniform sampler2D tNoise;").replace("#include <color_fragment>", `#include <color_fragment>
{ float e = 1.0 - abs(vK.x), n = texture2D(tNoise, vWp.xz * 0.9).r, rib = vK.z > 0.5 ? 0.75 + 0.25 * step(0.5, fract(vK.x * 2.2 + 0.25)) : 0.7 + 0.3 * smoothstep(0.2, 0.5, abs(fract(vK.x * 2.0) - 0.5)); diffuseColor.a = vK.y * smoothstep(0.0, 0.22, e) * rib * (0.55 + 0.75 * n); if (vK.z > 0.5) diffuseColor.rgb = vec3(0.12, 0.13, 0.15); if (diffuseColor.a < 0.01) discard; }`); };
  const trail = new THREE.Mesh(tg, trM); trail.frustumCulled = false; trail.receiveShadow = true; trail.renderOrder = 3; trail.userData.still = true; trail.matrixAutoUpdate = false; tg.setDrawRange(0, 6); tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); scene.add(trail);
  let ti = 0, tn = 0; const last = new WeakMap(), rng = [];
  // x,z — где колесо, dx,dz — поперёк следа, w — полширины, a — густота, snow — след на снегу
  function mark(key, i, x, z, w, a, dirx, dirz, snow) {
    let L = last.get(key); if (!L) last.set(key, (L = [])); const o = L[i]; if (a < 0.03) { L[i] = null; return; } const y = 0.079; if (!o) { L[i] = { x, z, a, lx: x - dirz * w, lz: z + dirx * w, rx: x + dirz * w, rz: z - dirx * w }; return; }
    const dx = x - o.x, dz = z - o.z, d = dx * dx + dz * dz; if (d < 0.07) return; if (d > 9) { L[i] = null; return; } const l = Math.sqrt(d), nx = -dz / l, nz = dx / l, lx = x + nx * w, lz = z + nz * w, rx = x - nx * w, rz = z - nz * w; if (o.first !== false) { o.lx = o.x + nx * w; o.lz = o.z + nz * w; o.rx = o.x - nx * w; o.rz = o.z - nz * w; }
    const j = ti * 12; tp.array.set([o.lx, y, o.lz, o.rx, y, o.rz, lx, y, lz, rx, y, rz], j); ta.array.set([-1, o.a, snow, 1, o.a, snow, -1, a, snow, 1, a, snow], j); rng.push(ti); ti = (ti + 1) % K; tn = Math.max(tn, Math.min(K, ti || K)); L[i] = { x, z, a, lx, lz, rx, rz, first: false };
  }
  function flushMarks() { if (!rng.length) return; for (const a of [tp, ta]) { for (const i of rng) a.addUpdateRange(i * 12, 12); a.needsUpdate = true; } rng.length = 0; tg.setDrawRange(0, tn * 6); }

  // ───────── события ─────────
  let winter = 0, wind = 0, cam = { x: 0, z: 0 }, scrT = 0;
  const S = (n, o) => sound?.play(n, o);
  const pick = (L) => L[Math.floor(Math.random() * L.length)];
  function hit(h, loud, o = {}) {
    const { x, y, z, nx, ny, nz } = h, far = Math.hypot(x - cam.x, z - cam.z), few = far > 45 ? 0.35 : 1;
    if (o.metal !== false && loud > 0.12) { const n = Math.round(loud * 34 * few); for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(2, 5 + loud * 9); add(SPARK, x, Math.max(0.12, y), z, nx * s * 0.4 + Math.cos(a) * s * 0.8, rnd(0.5, 4 + loud * 3), nz * s * 0.4 + Math.sin(a) * s * 0.8, rnd(0.25, 0.8), rnd(0.004, 0.009), 0, 1); } }
    const d = Math.round((o.wall ? 5 : 3) * loud * few + 1); for (let i = 0; i < d; i++) { const a = rnd(0, TAU), q = winter > 0.3 ? 0.95 : 0.52; add(SMOKE, x + rnd(-0.3, 0.3), Math.max(0.2, y), z + rnd(-0.3, 0.3), nx * rnd(0.5, 2) + Math.cos(a) * loud * 2, rnd(0.2, 1.2), nz * rnd(0.5, 2) + Math.sin(a) * loud * 2, rnd(0.7, 1.7), 0.12 + loud * 0.2, 0.6 + loud * 1.3, 0.3 + loud * 0.25, q, q * 0.98, q * 0.95); }
    if (loud > 0.3 && o.car) { const c = o.car.g.userData.paint, vx = o.car.body?.vx || 0, vz = o.car.body?.vz || 0; debris(x, y, z, nx * 2 + vx * 0.4, 1, nz * 2 + vz * 0.4, Math.round((4 + loud * 12) * few), [new THREE.Color(c || "#888"), BLACK, BLACK, CHROME, GLASS, CLEAR, RED], 0.05 + loud * 0.04, 1.6 + loud * 2.6); }
    if (o.soft) return; // у сбитой вещи свой звук
    // стекло звенит отдельно от удара
    const v = clamp(0.25 + loud * 0.9, 0, 1.1); if (o.metal === false) S(pick(["thud0", "thud1"]), { v: v * 0.6, x, z, ref: 8 }); else S(loud > 0.55 ? pick(["crash", "crash1", "crash2"]) : pick(["bump0", "bump1", "bump2"]), { v, x, z, ref: 9 + loud * 12, echo: loud * 0.5, rate: rnd(0.9, 1.1) }); if (loud > 0.45) S("glass", { v: loud * 0.5, x, z, ref: 8, rate: rnd(0.8, 1.1), at: 0.05 });
  }
  // тачка скребёт бортом или крышей: сноп искр, пока трётся
  function scrape(h, b, dt) { scrT += dt * clamp(h.vt * 9, 20, 130); while (scrT > 1) { scrT -= 1; const s = rnd(0.3, 0.9); add(SPARK, h.x + rnd(-0.1, 0.1), Math.max(0.1, h.y + rnd(-0.1, 0.1)), h.z + rnd(-0.1, 0.1), b.vx * s + h.nx * rnd(0, 2.4) + rnd(-1, 1), rnd(0.2, 2.6), b.vz * s + h.nz * rnd(0, 2.4) + rnd(-1, 1), rnd(0.2, 0.6), rnd(0.003, 0.007), 0, 1); } }
  function shards(c, b, h) { const n = h.dv > 13 ? 26 : 14; debris(h.x, Math.max(0.6, h.y), h.z, b.vx * 0.5 + h.nx * 2.4, 2, b.vz * 0.5 + h.nz * 2.4, n, [GLASS, CLEAR, GLASS, BLACK], 0.03, 3.2); }
  const flash = { t: 0, x: 0, y: 0, z: 0, k: 0 };
  // выстрел: огонь из ствола каждый раз другой, дымок уносит вперёд, рядом на мгновение светлеет
  const lit = { k: 0, x: 0, y: 0, z: 0, on: false };
  function shot(p, d, k = 1, far = 0) {
    const s = k * rnd(0.8, 1.2), x = p.x, y = p.y, z = p.z; add(STAR, x, y, z, d.x, d.y, d.z, 0.05, 0.27 * s, 0, 1); add(JET, x, y, z, d.x, d.y, d.z, 0.042, 0.11 * s, 0.5 * s, 1); if (far < 60) { lit.k = 1; lit.x = x + d.x * 0.3; lit.y = y + d.y * 0.3; lit.z = z + d.z * 0.3; }
    if (far > 40) return; for (let i = 0; i < 2; i++) { const v = rnd(1.4, 3.4), q = rnd(0.5, 0.68); add(SMOKE, x + d.x * 0.08, y + d.y * 0.08, z + d.z * 0.08, d.x * v + rnd(-0.3, 0.3), d.y * v + rnd(0, 0.4), d.z * v + rnd(-0.3, 0.3), rnd(0.35, 0.8), 0.03, rnd(0.2, 0.36) * k, 0.15, q); }
    if (k > 0.95 && Math.random() < 0.6) for (let i = 0; i < 3 * k; i++) { const v = rnd(5, 13); add(SPARK, x, y, z, d.x * v + rnd(-1.6, 1.6), d.y * v + rnd(-1, 1.6), d.z * v + rnd(-1.6, 1.6), rnd(0.04, 0.12), 0.0022, 0, 0.8); }
  }
  function boom(x, y, z) {
    for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), u = rnd(-0.1, 1), s = rnd(2, 11), r = rnd(0.5, 1.2); add(FIRE, x + rnd(-0.5, 0.5), y + rnd(0, 0.5), z + rnd(-0.5, 0.5), Math.cos(a) * s * (1 - u * 0.5), u * s * 0.9 + 1, Math.sin(a) * s * (1 - u * 0.5), rnd(0.45, 1.15), r, r * rnd(1.8, 3), 1, 1.5); }
    for (let i = 0; i < 34; i++) { const a = rnd(0, TAU), s = rnd(0.5, 5), q = rnd(0.06, 0.16); add(SMOKE, x + rnd(-0.8, 0.8), y + rnd(0, 1), z + rnd(-0.8, 0.8), Math.cos(a) * s, rnd(1.5, 6), Math.sin(a) * s, rnd(2.6, 6.5), rnd(0.8, 1.4), rnd(2.4, 5), 0.85, q, q, q, rnd(0, 0.35)); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, s = rnd(9, 14), q = winter > 0.3 ? 0.95 : 0.6; add(SMOKE, x + Math.cos(a), 0.3, z + Math.sin(a), Math.cos(a) * s, rnd(0, 0.6), Math.sin(a) * s, rnd(0.8, 1.6), 0.6, 2.4, 0.4, q, q, q); }
    for (let i = 0; i < 90; i++) { const a = rnd(0, TAU), s = rnd(4, 19); add(SPARK, x, y, z, Math.cos(a) * s, rnd(2, 14), Math.sin(a) * s, rnd(0.6, 1.9), rnd(0.006, 0.015), 0, 1); }
    debris(x, y, z, 0, 5, 0, 40, [BLACK, BLACK, CHROME, new THREE.Color("#3a2a20")], 0.13, 8); Object.assign(flash, { t: 0.9, x, y: y + 1.6, z, k: 1 }); S("boom", { v: 1.3, x, z, ref: 40, echo: 0.8 });
  }
  // побитая машина: пар из-под капота, чёрный дым, потом огонь
  const puffT = new WeakMap(), V = new THREE.Vector3();
  function car(c, dt) {
    const hp = c.hp ?? 100; if (hp > 38 && !c.fire) return; if (Math.hypot(c.x - cam.x, c.z - cam.z) > 85) return; let t = (puffT.get(c) || 0) - dt; const L = (c.L || 4.5) / 2, back = /lambo|ferrari|bugatti|porsche/.test(c.g.userData.shape) ? 1 : -1; if (t > 0) { puffT.set(c, t); return; }
    const vx = c.body?.vx || 0, vz = c.body?.vz || 0, at = (sx, y, f) => V.set(sx, y, back * L * f).applyMatrix4(c.g.matrixWorld);
    if (c.fire) { at(rnd(-0.5, 0.5), rnd(0.75, 1), rnd(0.35, 0.85)); const big = c.fire > 1 ? 1.3 : 1; add(FIRE, V.x, V.y, V.z, vx * 0.6 + rnd(-0.3, 0.3), rnd(0.8, 2), vz * 0.6 + rnd(-0.3, 0.3), rnd(0.35, 0.75) * big, 0.28 * big, 0.62 * big, 1, 1.25); if (Math.random() < 0.55) { const q = rnd(0.05, 0.12); add(SMOKE, V.x, V.y + 0.7, V.z, vx * 0.4, rnd(1.4, 2.6), vz * 0.4, rnd(2.2, 4.2), 0.4, rnd(1.5, 2.8), 0.6, q, q, q); } if (Math.random() < 0.25) add(SPARK, V.x, V.y, V.z, rnd(-1.5, 1.5), rnd(2, 5), rnd(-1.5, 1.5), rnd(0.5, 1.1), 0.006, 0, 1); puffT.set(c, 0.045); if (c.fire > 1 && (c.burn = (c.burn || 0) + 0.045) > 38) { c.fire = 0; c.hp = 0; c.ash = 1; } return; }
    at(rnd(-0.45, 0.45), 0.95, 0.72); const q = hp < 14 ? rnd(0.09, 0.2) : hp < 25 ? 0.42 : 0.92; add(SMOKE, V.x, V.y, V.z, vx * 0.55 + rnd(-0.2, 0.2), rnd(0.6, 1.3), vz * 0.55 + rnd(-0.2, 0.2), rnd(1.2, 2.6), 0.16, rnd(0.8, 1.6), hp < 25 ? 0.5 : 0.32, q, q, q); puffT.set(c, hp < 14 ? 0.07 : 0.12);
  }
  // шины: след, дым на асфальте, снежная пыль
  const kick = new WeakMap();
  function tyres(c, b, dt, player) {
    if (Math.hypot(b.x - cam.x, b.z - cam.z) > 70) return; const sp = Math.hypot(b.vx, b.vz); let k = kick.get(b) || 0, any = 0;
    b.wheels.forEach((w, i) => {
      if (!w.on || w.hi || sp < 0.8) { mark(b, i, 0, 0, 0, 0); return; } const sl = clamp((w.slip - 0.3) * 1.5, 0, 1) * clamp(sp / 5, 0, 1), sn = winter > 0.35 ? 1 : 0, a = Math.max(sl * (sn ? 0.5 : 0.8), sn && player ? 0.22 * winter : 0); mark(b, i, w.cx, w.cz, 0.105, a, w.dx, w.dz, sn); if (sl > 0.25) any = Math.max(any, sl);
      if (sl > (player && c.puff ? 0.22 : 0.35) && Math.random() < dt * (player && c.puff ? 62 : 34) * sl) { const q = sn ? 0.97 : 0.8, C = player && c.puff ? c.puff : [q, q, q]; add(SMOKE, w.cx, 0.2, w.cz, b.vx * 0.3 + rnd(-0.6, 0.6), rnd(0.2, 0.9), b.vz * 0.3 + rnd(-0.6, 0.6), rnd(0.7, 1.7) * (player && c.puff ? 1.35 : 1), 0.2, rnd(0.8, 1.7) * (player && c.puff ? 1.2 : 1), (player && c.puff ? 0.55 : sn ? 0.4 : 0.26) * sl, ...C); if (sn && Math.random() < 0.8) for (let j = 0; j < 2; j++) add(BIT, w.cx, 0.12, w.cz, b.vx * 0.5 + rnd(-2, 2), rnd(0.8, 3.2), b.vz * 0.5 + rnd(-2, 2), rnd(0.4, 0.9), rnd(0.008, 0.02), 0, 0.9, 0.95); }
      if (sn && player && w.rear && sp > 7 && Math.random() < dt * sp * 0.9) add(SMOKE, w.cx, 0.15, w.cz, b.vx * 0.25, rnd(0.3, 0.8), b.vz * 0.25, rnd(0.5, 1.1), 0.12, rnd(0.5, 1), 0.16, 0.97);
    }); kick.set(b, k); return any;
  }
  function update(dt, P, w) {
    if (lit.k > 0) lit.k = Math.max(0, lit.k - dt * 16);
    cam = P; clock.value += dt; if (clock.value > 1800 && until < clock.value) { clock.value = 0; until = -1; for (let i = 0; i < N; i++) aA.setW(i, -1e6); dirty = true; } winter = TX.U.uSnow?.value || 0; wind = w; U.uW.value.set((w || 1) * 0.22, 0, (w || 1) * 0.12); stepBits(dt); flushMarks(); flash.t = Math.max(0, flash.t - dt); flash.k = flash.t > 0 ? Math.pow(flash.t / 0.9, 1.6) : 0;
    if (dirty) { for (const a of at) a.needsUpdate = true; geo.instanceCount = N; dirty = false; } mesh.visible = until > clock.value; if (!mesh.visible) used = head = 0;
  }
  const more = fall.also; fall.also = () => mesh.visible || dirty || !!more?.();
  // приземлился: пыль из-под колёс; упал в воду: столб брызг
  function slam(b, k) { const q = winter > 0.3 ? 0.95 : 0.5; for (const w of b.wheels || []) for (let i = 0, n = Math.round(3 + k * 9); i < n; i++) { const a = rnd(0, TAU), s = rnd(0.6, 2.2 + k * 2.4); add(SMOKE, w.cx || b.x, Math.max(0.12, b.y - b.ch + 0.1), w.cz || b.z, Math.cos(a) * s + b.vx * 0.25, rnd(0.2, 0.9), Math.sin(a) * s + b.vz * 0.25, rnd(0.7, 1.5), 0.15, 0.7 + k * 0.9, 0.2 + k * 0.3, q, q * 0.98, q * 0.95); } if (k > 0.45) for (let i = 0; i < 26 * k; i++) add(SPARK, b.x + rnd(-0.8, 0.8), Math.max(0.1, b.y - b.ch + 0.08), b.z + rnd(-0.8, 0.8), b.vx * 0.5 + rnd(-3, 3), rnd(0.4, 3), b.vz * 0.5 + rnd(-3, 3), rnd(0.2, 0.6), 0.006, 0, 1); }
  function plunge(x, z, v = 8) { for (let i = 0; i < 90; i++) { const a = rnd(0, TAU), s = rnd(0.4, 3.6), up = rnd(2, 4 + v * 0.5); add(SMOKE, x + Math.cos(a) * 1.2, 0.1, z + Math.sin(a) * 1.2, Math.cos(a) * s, up, Math.sin(a) * s, rnd(0.7, 1.7), 0.14, 0.9, 0.5, 0.86, 0.92, 0.96); } }
  return { slam, plunge, add, hit, scrape, shards, boom, car, tyres, debris, bit, shot, lit, update, flash, SMOKE, FIRE, SPARK, BIT, mats: [mat, bitM, trM], cols: { GLASS, BLACK, CHROME, RED, CLEAR }, get stat() { return { used, until, bits: B.filter((b) => b.on).length, marks: tn }; } };
}
