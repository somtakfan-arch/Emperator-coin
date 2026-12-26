// Полицейский вертолёт: настоящая машина вместо шара с трубой, держится в стороне и выше крыш, ночью светит прожектором.
// Луч объёмный и мягкий: считается по длине пути взгляда внутри конуса и обрывается о дома, пятно подсвечивает то, на что попало.
// createChopper(THREE, X, { fall, night }) → { g, step(dt, on, за кем, потерял ли), off, beam, at, on }
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// обвод из сечений [z, полуширина, низ, верх, скругление]
export function loft(THREE, secs, n = 22) {
  const p = [], ix = [], uv = []; secs.forEach(([z, w, y0, y1, e = 0.8], k) => { for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sg = (t) => Math.sign(t) * Math.pow(Math.abs(t), e); p.push(sg(c) * w, (y0 + y1) / 2 + (sg(s) * (y1 - y0)) / 2, z); uv.push(i / n, k); } });
  for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ───────── луч ─────────
// fall — сцена поверх готового кадра, там видна глубина. pool: false — без пятна. Возвращает { set(x, y, z, tx, ty, tz, сила), hide() }
export function createBeam(THREE, fall, o = {}) {
  const half = o.half || 0.115, len = o.len || 90, tan = Math.tan(half), U = { ...fall.common, uA: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3(0, -1, 0) }, uCone: { value: new THREE.Vector3(Math.cos(half) ** 2, tan, len) }, uK: { value: 0 }, uCol: { value: new THREE.Color(o.color || "#fff1cf") }, uAir: { value: o.air ?? 1 }, uThin: { value: o.thin ?? 0 } };
  const geo = new THREE.ConeGeometry(tan * len * 1.02, len, 28, 1, false).rotateX(Math.PI).translate(0, len / 2, 0); // вершина в нуле, раскрывается вверх по y
  const VS = "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  // отрезок взгляда внутри конуса: вход и выход из квадратного уравнения, концы — плоскость лампы, дно и поверхность за ним
  const GL = `uniform sampler2D tD; uniform vec4 uCam; uniform vec2 uPx; uniform vec3 uA; uniform vec3 uD; uniform vec3 uCone; uniform float uK; uniform vec3 uCol; uniform float uAir; uniform float uThin; uniform float uT; varying vec3 vP;
vec3 V; float zS; float t0; float t1; vec3 co; float dv; float dc;
bool span() { V = vP - cameraPosition; V /= max(1e-4, dot(V, -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]))); float d = texture2D(tD, gl_FragCoord.xy * uPx).r; zS = (2.0 * uCam.x * uCam.y) / (uCam.y + uCam.x - (d * 2.0 - 1.0) * (uCam.y - uCam.x));
  co = cameraPosition - uA; dv = dot(V, uD); dc = dot(co, uD); float a = dv * dv - uCone.x * dot(V, V), b = dv * dc - uCone.x * dot(V, co), c = dc * dc - uCone.x * dot(co, co), q = b * b - a * c; t0 = 0.0; t1 = 1e4;
  if (q <= 0.0) { if (!(c > 0.0 && dc > 0.0)) return false; } else { q = sqrt(q); float r0 = (-b - q) / a, r1 = (-b + q) / a; if (r0 > r1) { float s = r0; r0 = r1; r1 = s; } if (a < 0.0) { t0 = r0; t1 = r1; } else if (dv > 0.0) t0 = r1; else t1 = r0; }
  if (abs(dv) > 1e-5) { float ta = (0.5 - dc) / dv, tb = (uCone.z - dc) / dv; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); } else if (dc < 0.5 || dc > uCone.z) return false; t0 = max(t0, 0.05); return true; }
float core(vec3 p, out float h) { h = dot(p, uD); float r = length(p - uD * h) / max(0.05, h * uCone.y); return max(0.0, 1.0 - r * r); }`;
  const base = { transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, uniforms: U, vertexShader: VS, blending: THREE.CustomBlending };
  // пятно: умножает уже нарисованное, поэтому виден настоящий асфальт, снег и люди, а не белый круг
  const pool = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, fragmentShader: `${GL}
void main() { if (!span() || zS > uCam.y * 0.98) discard; float h; vec3 p = co + V * zS; float e = core(p, h); if (e <= 0.0 || h > uCone.z || h < 0.5) discard; e = smoothstep(0.0, 0.42, e) * (0.72 + 0.28 * e); gl_FragColor = vec4(uCol * e * uK * 5.0, 0.0); }` }));
  // столб света в воздухе: плотнее у лампы и по оси, к краям сходит на нет
  const shaft = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fragmentShader: `${GL}
void main() { if (!span()) discard; t1 = min(t1, zS); if (t1 <= t0) discard; float s = 0.0, dt = (t1 - t0) / 10.0, h; for (int i = 0; i < 10; i++) { vec3 p = co + V * (t0 + (float(i) + 0.5) * dt); float e = core(p, h); s += e * e * (0.25 + 1.0 / (1.0 + h * h * 0.0035) + uThin / (0.15 + h * h * 0.03)) * smoothstep(uCone.z, uCone.z * 0.8, h); }
  s *= dt * length(V); gl_FragColor = vec4(uCol * (1.0 - exp(-s * 0.02 * uAir)) * uK * 0.5, 0.0); }` }));
  const g = new THREE.Group(); g.add(pool, shaft); g.visible = false; pool.visible = o.pool !== false; for (const m of [pool, shaft]) m.frustumCulled = false; pool.renderOrder = 1; shaft.renderOrder = 2; fall.scene.add(g);
  const was = fall.also; fall.also = () => g.visible || !!was?.(); const up = new THREE.Vector3(0, 1, 0);
  return {
    g, U, hide() { g.visible = false; },
    set(x, y, z, tx, ty, tz, k) { g.visible = k > 0.01; if (!g.visible) return; U.uA.value.set(x, y, z); U.uD.value.set(tx - x, ty - y, tz - z).normalize(); U.uK.value = k; g.position.copy(U.uA.value); g.quaternion.setFromUnitVectors(up, U.uD.value); g.updateMatrixWorld(true); },
  };
}

export function createChopper(THREE, X, Q) {
  const { scene, P, G } = X, std = (o) => new THREE.MeshStandardMaterial(o), env = { envMapIntensity: 0.9 };
  const M = { blue: std({ color: "#0d2a63", roughness: 0.36, metalness: 0.2, side: THREE.DoubleSide, ...env }), white: std({ color: "#dfe3e8", roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide, ...env }), glass: std({ color: "#0b1117", roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, ...env }), dark: std({ color: "#15171b", roughness: 0.55, metalness: 0.3 }), blade: std({ color: "#1a1b1e", roughness: 0.7, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }), lamp: std({ color: "#fff", emissive: "#fff3d6", emissiveIntensity: 0 }), red: std({ color: "#300", emissive: "#ff2418", emissiveIntensity: 0 }), cyan: std({ color: "#013", emissive: "#2f7bff", emissiveIntensity: 0 }) };
  const g = new THREE.Group(), by = new Map(), put = (geo, m, x = 0, y = 0, z = 0, r = [0, 0, 0]) => { const e = new THREE.Object3D(); e.position.set(x, y, z); e.rotation.set(...r); e.updateMatrix(); const q = geo.applyMatrix4(e.matrix); if (!by.has(m)) by.set(m, []); by.get(m).push(q); }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), L = (s) => loft(THREE, s);
  // нос вперёд по −z, белый верх, синий низ, хвостовая балка с килем
  put(L([[-3.3, 0.05, 1.02, 1.12], [-3.12, 0.46, 0.76, 1.36], [-2.7, 0.8, 0.6, 1.76], [-1.95, 1.0, 0.52, 2.2], [-0.95, 1.08, 0.5, 2.42], [0.4, 1.08, 0.5, 2.46], [1.4, 0.94, 0.66, 2.38], [2.2, 0.54, 1.14, 2.2], [3.0, 0.28, 1.54, 2.08], [7.2, 0.13, 1.82, 2.06], [7.3, 0.02, 1.92, 1.96]]), M.blue);
  put(L([[-2.0, 1.012, 1.5, 1.62, 0.5], [-0.95, 1.092, 1.42, 1.62, 0.5], [0.4, 1.092, 1.42, 1.62, 0.5], [1.4, 0.952, 1.46, 1.64, 0.5], [2.2, 0.55, 1.56, 1.7, 0.5], [3.0, 0.29, 1.72, 1.84, 0.5]]), M.white);
  put(L([[-3.0, 0.34, 1.16, 1.52], [-2.65, 0.74, 1.18, 1.82], [-1.95, 0.955, 1.3, 2.24], [-1.1, 1.04, 1.44, 2.44], [-1.0, 0.55, 1.6, 2.36]]), M.glass); for (const s of [-1, 1]) { put(box(0.03, 0.64, 1.0), M.glass, s * 1.085, 1.98, -0.2); put(box(0.03, 0.58, 0.78), M.glass, s * 1.06, 1.98, 0.84); }
  put(L([[-0.9, 0.12, 2.42, 2.52], [-0.55, 0.46, 2.36, 2.82], [0.7, 0.5, 2.36, 2.88], [1.7, 0.22, 2.3, 2.58], [1.9, 0.05, 2.36, 2.42]]), M.white); for (const s of [-1, 1]) put(cyl(0.09, 0.11, 0.5), M.dark, s * 0.36, 2.72, 1.5, [1.25, 0, 0]);
  put(cyl(0.07, 0.09, 0.8), M.dark, 0, 3.1, 0.05); put(cyl(0.22, 0.22, 0.12), M.dark, 0, 3.46, 0.05); put(box(0.08, 1.6, 0.66), M.blue, 0, 2.6, 7.1, [-0.42, 0, 0]); put(box(1.9, 0.05, 0.42), M.blue, 0, 2.0, 5.5); for (const s of [-1, 1]) put(box(0.05, 0.42, 0.5), M.white, s * 0.95, 2.06, 5.54);
  for (const s of [-1, 1]) { put(cyl(0.05, 0.05, 3.9, 8), M.dark, s * 1.06, 0.05, -0.4, [Math.PI / 2, 0, 0]); for (const z of [-1.5, 0.7]) put(cyl(0.038, 0.038, 0.82, 6), M.dark, s * 0.9, 0.34, z, [0, 0, s * 0.5]); }
  put(cyl(0.2, 0.24, 0.3, 14), M.dark, 0.62, 0.42, -1.7); put(cyl(0.17, 0.17, 0.03, 16), M.lamp, 0.62, 0.26, -1.7); put(box(0.12, 0.1, 0.12), M.red, 0, 3.5, 7.35); put(box(0.14, 0.1, 0.2), M.cyan, -0.3, 0.46, 0.2); put(box(0.14, 0.1, 0.2), M.red, 0.3, 0.46, 0.2);
  for (const [m, S] of by) { const q = new THREE.Mesh(mergeGeometries(S.map((e) => { for (const k of Object.keys(e.attributes)) if (!["position", "normal", "uv"].includes(k)) e.deleteAttribute(k); return e; })), m); q.castShadow = m !== M.lamp; g.add(q); }
  // надпись по бортам
  { const c = document.createElement("canvas"); c.width = 512; c.height = 96; const q = c.getContext("2d"); q.fillStyle = "#ffffff"; q.font = "800 84px 'Golos Text', sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("ПОЛИЦИЯ", 256, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = std({ map: t, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), m); b.position.set(s * 1.1, 1.1, 0.0); b.rotation.y = (s * Math.PI) / 2; g.add(b); } }
  // винты: лопасти размыты в диск, как на видео
  const rot = new THREE.Group(), tail = new THREE.Group(); { const D = new THREE.Mesh(new THREE.CircleGeometry(5.4, 48).rotateX(-Math.PI / 2), M.blade); rot.add(D); const bl = mergeGeometries([0, 1, 2, 3].map((k) => box(5.1, 0.03, 0.26).translate(2.7, 0, 0).rotateY((k * Math.PI) / 2))), B = new THREE.Mesh(bl, M.dark); rot.add(B); rot.position.set(0, 3.52, 0.05); g.add(rot); tail.add(new THREE.Mesh(new THREE.CircleGeometry(0.78, 24).rotateY(Math.PI / 2), M.blade), new THREE.Mesh(mergeGeometries([box(0.03, 1.5, 0.12), box(0.03, 0.12, 1.5)]), M.dark)); tail.position.set(0.16, 2.35, 7.2); g.add(tail); }
  g.visible = false; scene.add(g);

  const beam = createBeam(THREE, Q.fall, { half: 0.105, len: 120, air: 1.1 }), at = { x: 0, z: 0 }, hp = { x: 0, y: 60, z: 0, vx: 0, vz: 0, a: 0, yaw: 0, spot: [0, 0, 0], free: 0 }; let T = 0;
  // откуда героя видно: сторона, где между ним и вертолётом нет домов
  function side(t, h) { let best = hp.a, bs = -1; for (let i = 0; i < 10; i++) { const a = hp.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.62, x = t.x + Math.cos(a) * 26, z = t.z + Math.sin(a) * 26, f = Math.min(1, G.hit(t.x, t.z, x, z, 1.5, h)), s = f - i * 0.03; if (s > bs) { bs = s; best = a; } if (f >= 1) break; } return best; }
  // on — в небе ли он, t — за кем следит { x, z }, lost — потерял и ищет
  function step(dt, on, t, lost) {
    T += dt; if (!on) { if (g.visible) { hp.y += dt * 9; hp.x += hp.vx * dt; hp.z += hp.vz * dt; g.position.y = hp.y; beam.hide(); if (hp.y > 150) g.visible = false; else pose(dt); } return; }
    if (!g.visible) { g.visible = true; hp.a = Math.random() * 6.28; hp.x = t.x + Math.cos(hp.a) * 170; hp.z = t.z + Math.sin(hp.a) * 170; hp.y = 85; hp.vx = hp.vz = 0; hp.spot = [t.x, 0, t.z]; }
    const H = 46; if ((hp.free -= dt) <= 0) { hp.free = 2.2; hp.a = side(t, H); } hp.a += dt * (lost ? 0.35 : 0.05); const R = lost ? 44 : 26, tx = t.x + Math.cos(hp.a) * R, tz = t.z + Math.sin(hp.a) * R;
    // инерция: разгоняется и тормозит, а не едет по рельсам
    const ax = (tx - hp.x) * 0.9 - hp.vx * 1.5, az = (tz - hp.z) * 0.9 - hp.vz * 1.5; hp.vx += ax * dt; hp.vz += az * dt; const v = Math.hypot(hp.vx, hp.vz), lim = 62; if (v > lim) { hp.vx *= lim / v; hp.vz *= lim / v; } hp.x += hp.vx * dt; hp.z += hp.vz * dt; hp.y += (H + Math.sin(T * 0.7) * 1.2 - hp.y) * Math.min(1, dt * 0.8);
    const want = v > 6 ? Math.atan2(-hp.vx, -hp.vz) : Math.atan2(-(t.x - hp.x), -(t.z - hp.z)); hp.yaw += Math.atan2(Math.sin(want - hp.yaw), Math.cos(want - hp.yaw)) * Math.min(1, dt * 1.4); at.x = hp.x; at.z = hp.z;
    const s = Math.sin(hp.yaw), c = Math.cos(hp.yaw), fw = -(ax * s + az * c), sd = ax * c - az * s; g.rotation.set(Math.max(-0.35, Math.min(0.35, -fw * 0.022)), hp.yaw, Math.max(-0.4, Math.min(0.4, -sd * 0.026)), "YXZ"); g.position.set(hp.x, hp.y, hp.z); pose(dt);
    // прожектор ведут руками: пятно догоняет цель и гуляет вокруг неё
    const k = Math.min(1, dt * (lost ? 1.1 : 2.6)), wob = lost ? 9 : 0.7; hp.spot[0] += (t.x + Math.sin(T * 0.9) * wob - hp.spot[0]) * k; hp.spot[2] += (t.z + Math.cos(T * 0.7) * wob - hp.spot[2]) * k;
    const dark = Math.max(0, Math.min(1, (Q.night() - 0.25) / 0.4)), lx = hp.x + c * 0.62 - s * 1.7, lz = hp.z - s * 0.62 + c * -1.7; M.lamp.emissiveIntensity = dark * 14; beam.set(lx, hp.y + 0.2, lz, hp.spot[0], 0, hp.spot[2], X.inside() ? 0 : dark);
  }
  function pose(dt) { rot.rotation.y += dt * 38; tail.rotation.x += dt * 60; const b = (T * 1.6) % 1; M.red.emissiveIntensity = b < 0.12 ? 16 : 0; M.cyan.emissiveIntensity = b > 0.5 && b < 0.62 ? 18 : 0; g.updateMatrixWorld(true); }
  const off = () => { g.visible = false; beam.hide(); };
  return { g, step, off, beam, at, hp, get on() { return g.visible; } };
}
