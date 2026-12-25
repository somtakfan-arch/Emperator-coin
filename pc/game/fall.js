// Осадки: снег и дождь вокруг камеры. Каждую снежинку и каплю двигает видеокарта, процессор только сдвигает ветер.
// Рисуются отдельной сценой после сглаживания (post.js), иначе оно размазало бы их в хвосты. Глубину сверяют сами, поэтому края мягкие.
//
// createFall(THREE, U, glow) → { scene, update(dt, now, cam, W, on), dry }: U — свет неба (TX.U), glow — матрица и картинка ночного света
export function createFall(THREE, U, glow) {
  const scene = new THREE.Scene(), BOX = [40, 24, 40], rnd = Math.random;
  const common = { uC: { value: new THREE.Vector3() }, uM: { value: new THREE.Vector3() }, uHor: U.uHor, uNight: U.uNight, tGlow: { value: glow.tex }, uGM: { value: glow.mat }, tD: { value: null }, uCam: { value: new THREE.Vector4(0.1, 100, 1, 1) }, uPx: { value: new THREE.Vector2(1, 1) }, uDry: { value: 0 }, uT: { value: 0 }, uFlash: { value: 0 } };
  const LIGHT = `uniform vec3 uHor; uniform float uNight; uniform sampler2D tGlow; uniform mat4 uGM; uniform float uFlash;
vec3 litAt(vec3 p) { vec4 q = uGM * vec4(p, 1.0); vec3 g = vec3(0.0); if (q.w > 0.01 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { g = texture2D(tGlow, q.xy).rgb; g = g * g * 4.0 * q.w * smoothstep(9.5, 6.0, p.y); } return uHor * mix(1.05, 1.6, uNight) + g * 0.55 + uFlash; }`;
  const FRAG = `uniform sampler2D tD; uniform vec4 uCam; uniform vec2 uPx; varying vec3 vC; varying float vA; varying float vZ;
float room() { float d = texture2D(tD, gl_FragCoord.xy * uPx).r; float z = (2.0 * uCam.x * uCam.y) / (uCam.y + uCam.x - (d * 2.0 - 1.0) * (uCam.y - uCam.x)); return smoothstep(0.0, 0.25, z - vZ); }`;
  const wrap = `vec3 b = vec3(${BOX.map((v) => v.toFixed(1)).join(", ")});`;

  // ───────── снег: хлопья разного размера, кружатся, вблизи крупные и мягкие ─────────
  const NS = 26000, sg = new THREE.BufferGeometry(); { const p = new Float32Array(NS * 3), a = new Float32Array(NS * 4); for (let i = 0; i < NS; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = rnd(); a[i * 4] = i % 3; a[i * 4 + 1] = rnd(); a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); } sg.setAttribute("position", new THREE.BufferAttribute(p, 3)); sg.setAttribute("aS", new THREE.BufferAttribute(a, 4)); }
  const offS = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], us = { ...common, uOff: { value: offS }, uH: { value: 500 }, uGust: { value: 0 } };
  const snow = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: us, vertexShader: `attribute vec4 aS; uniform vec3 uC; uniform vec3 uM; uniform vec3 uOff[3]; uniform float uT; uniform float uH; uniform float uDry; uniform float uGust; varying vec3 vC; varying float vA; varying float vZ; varying vec3 vK; ${LIGHT}
void main() { ${wrap}
  int k = int(aS.x + 0.5); vec3 p = position * b + (k == 0 ? uOff[0] : k == 1 ? uOff[1] : uOff[2]); float t = uT * (0.7 + aS.y * 0.9) + aS.z * 6.283;
  p += vec3(sin(t), 0.12 * sin(t * 2.0), cos(t * 0.83 + aS.w * 6.0)) * (0.22 + 0.25 * aS.w) * (1.0 + uGust);
  vec3 q = mod(p - uM + b * 0.5, b) - b * 0.5; p = q + uC; vec4 mv = vec4(mat3(viewMatrix) * q, 1.0); gl_Position = projectionMatrix * mv; float z = -mv.z; vZ = z;
  float r = 0.011 + 0.020 * aS.w * aS.w, px = 2.0 * r * uH / max(z, 0.2); float s = clamp(px, 1.8, 40.0); gl_PointSize = s * 1.25; // точка не мельче полутора пикселей, но тогда бледнее
  vA = min(1.0, (px * px) / (s * s) * 1.9) * smoothstep(20.0, 13.0, length(q.xz)) * smoothstep(0.25, 0.9, z); if (length(q * vec3(1.0, 0.8, 1.0)) < uDry) vA = 0.0; if (px > 12.0) vA *= 0.75; // у самых глаз хлопья прозрачнее
  if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = litAt(p); vK = vec3(aS.y * 6.283, 0.75 + 0.5 * aS.z, uGust); }`, fragmentShader: `varying vec3 vK; ${FRAG}
void main() { vec2 q = (gl_PointCoord - 0.5) * 2.5; float c = cos(vK.x), s = sin(vK.x); q = vec2(q.x * c + q.y * s, (q.y * c - q.x * s) * vK.y); float r = length(q), w = atan(q.y, q.x); r *= 1.0 + 0.10 * sin(w * 3.0 + vK.x * 5.0) + 0.06 * sin(w * 7.0); float a = smoothstep(1.0, 0.25, r) * vA * room(); if (a < 0.004) discard; gl_FragColor = vec4(vC, a); }` }));
  // ───────── дождь: тонкие штрихи вдоль полёта капли ─────────
  const NR = 7000, rg = new THREE.InstancedBufferGeometry(); { rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); rg.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(NR * 4); for (let i = 0; i < a.length; i++) a[i] = rnd(); rg.setAttribute("aR", new THREE.InstancedBufferAttribute(a, 4)); }
  const offR = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], ur = { ...common, uOff: { value: offR }, uV: { value: new THREE.Vector3(0, -1, 0) }, uW: { value: 0.002 } };
  const rain = new THREE.Mesh(rg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: ur, vertexShader: `attribute vec4 aR; uniform vec3 uC; uniform vec3 uM; uniform vec3 uOff[3]; uniform vec3 uV; uniform float uW; uniform float uDry; varying vec3 vC; varying float vA; varying float vZ; varying vec2 vQ; ${LIGHT}
void main() { ${wrap}
  int k = int(aR.w * 2.999); vec3 p = aR.xyz * b + (k == 0 ? uOff[0] : k == 1 ? uOff[1] : uOff[2]); vec3 q = mod(p - uM + b * 0.5, b) - b * 0.5; p = q + uC; float L = 0.28 + 0.34 * fract(aR.w * 17.0);
  vec4 a = vec4(mat3(viewMatrix) * q, 1.0), e = vec4(mat3(viewMatrix) * (q - uV * L), 1.0); float z = max(0.3, -a.z); vec2 d = normalize(e.xy / max(0.2, -e.z) - a.xy / z + 1e-5), n = vec2(-d.y, d.x); float w = max(0.0016, uW * z); vec4 mv = mix(a, e, position.y); mv.xy += n * position.x * w; gl_Position = projectionMatrix * mv; vZ = z; vQ = vec2(position.x, position.y);
  vA = min(1.0, 0.0016 / w * 2.2) * smoothstep(20.0, 12.0, length(q.xz)) * smoothstep(0.35, 1.2, z) * 0.55; if (length(q * vec3(1.0, 0.8, 1.0)) < uDry) vA = 0.0; if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = litAt(p) * 1.15; }`, fragmentShader: `varying vec2 vQ; ${FRAG}
void main() { float a = (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.18, vQ.y) * smoothstep(1.0, 0.45, vQ.y) * vA * room(); if (a < 0.004) discard; gl_FragColor = vec4(vC, a); }` }));
  // ───────── клубы: пар изо рта, выхлоп на морозе, пыль из-под коньков ─────────
  const NP = 320, pg = new THREE.BufferGeometry(), pp = new THREE.BufferAttribute(new Float32Array(NP * 3), 3), pb = new THREE.BufferAttribute(new Float32Array(NP * 4), 4), pv = new THREE.BufferAttribute(new Float32Array(NP * 4), 4); for (const [k, a] of [["position", pp], ["aB", pb], ["aV", pv]]) { a.setUsage(THREE.DynamicDrawUsage); pg.setAttribute(k, a); } let head = 0, until = 0, clock = 0;
  const puffs = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...common, uH: us.uH }, vertexShader: `attribute vec4 aB; attribute vec4 aV; uniform float uT; uniform float uH; varying vec3 vC; varying float vA; varying float vZ; varying float vR; ${LIGHT}
void main() { float t = uT - aB.x, k = t / max(aB.y, 0.01); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; vZ = 0.0; vR = 0.0; vC = vec3(0.0); gl_PointSize = 1.0; if (t < 0.0 || k >= 1.0) return;
  vec3 p = position + aV.xyz * (1.0 - exp(-t * 2.4)) / 2.4 + vec3(0.12, 0.10, 0.07) * t; float r = mix(aB.z, aB.w, sqrt(k)); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; float z = -mv.z; gl_PointSize = clamp(2.0 * r * uH / max(z, 0.2), 1.0, 260.0);
  vZ = z - r * 0.4; vR = aB.x * 7.0 + k * 1.6; vA = aV.w * (1.0 - k) * (1.0 - k) * smoothstep(0.0, 0.06, k) * smoothstep(0.25, 0.8, z); vC = litAt(p) * 1.1; }`, fragmentShader: `varying float vR; ${FRAG}
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() { vec2 q = (gl_PointCoord - 0.5) * 2.0; float r = length(q), a = smoothstep(1.0, 0.1, r + (n2(q * 2.3 + vR) - 0.5) * 0.7) * vA * room(); if (a < 0.004) discard; gl_FragColor = vec4(vC, a); }` }));
  // место, скорость, сколько живёт, размер в начале и в конце, плотность
  function puff(x, y, z, vx, vy, vz, life, r0, r1, alpha) { const i = head; head = (head + 1) % NP; pp.setXYZ(i, x, y, z); pb.setXYZW(i, clock, life, r0, r1); pv.setXYZW(i, vx, vy, vz, alpha); for (const a of [pp, pb, pv]) a.needsUpdate = true; until = Math.max(until, clock + life); if (until - clock > 60) until = clock + life; }
  for (const m of [snow, rain, puffs]) { m.frustumCulled = false; m.visible = false; scene.add(m); }

  const v = new THREE.Vector3(), LIM = { low: 0.3, mid: 0.55, high: 0.8, ultra: 1 }; let amount = 0, wet = 0;
  // on — под открытым небом ли камера; осадки начинаются и кончаются не разом
  function update(dt, now, cam, W, on, mode = "high") {
    amount += ((W.snow ? Math.min(1, 0.35 + W.snow * 0.33) : 0) - amount) * Math.min(1, dt * 0.6); wet += ((W.rain ? Math.min(1, W.rain * 0.62) : 0) - wet) * Math.min(1, dt * 0.8); const k = LIM[mode] || 1, wind = W.wind || 1.2;
    snow.visible = on && amount > 0.02; rain.visible = on && wet > 0.02; clock = (now / 1000) % 3600; if (until - clock > 60) until = 0; puffs.visible = clock < until; common.uT.value = clock; scene.visible = snow.visible || rain.visible || puffs.visible || !!api.also?.(); if (!scene.visible) return; common.uT.value = clock; const c = common.uC.value.setFromMatrixPosition(cam.matrixWorld); common.uM.value.set(c.x % BOX[0], c.y % BOX[1], c.z % BOX[2]);
    const gust = 0.75 + 0.35 * Math.sin(now / 2300) + 0.2 * Math.sin(now / 910), fast = W.snow > 1 ? 1.7 : 1;
    if (snow.visible) { sg.setDrawRange(0, Math.floor(NS * k * amount)); us.uGust.value = W.snow > 1 ? 0.8 : 0; offS.forEach((o, i) => { o.x = (o.x + wind * (0.55 + i * 0.2) * gust * dt) % BOX[0]; o.z = (o.z + wind * 0.35 * gust * dt) % BOX[2]; o.y = (o.y - (0.75 + i * 0.28) * fast * dt) % BOX[1]; }); }
    if (rain.visible) { rg.instanceCount = Math.floor(NR * k * wet); v.set(wind * 0.055, -1, wind * 0.02).normalize(); ur.uV.value.copy(v); offR.forEach((o, i) => { const s = 7.5 + i * 0.9; o.x = (o.x + v.x * s * dt) % BOX[0]; o.y = (o.y + v.y * s * dt) % BOX[1]; o.z = (o.z + v.z * s * dt) % BOX[2]; }); }
  }
  // post.js перед рисованием: глубина кадра, размер, угол камеры
  function wire(depth, cam, w, h) { common.tD.value = depth; common.uCam.value.set(cam.near, cam.far, 1, 1); common.uPx.value.set(1 / w, 1 / h); const t = Math.tan((cam.fov * Math.PI) / 360) / (cam.zoom || 1); us.uH.value = h / (2 * t); ur.uW.value = (1.1 * 2 * t) / h; }
  const api = { scene, update, wire, puff, common, LIGHT, FRAG, uT: common.uT, uH: us.uH, also: null, dry: common.uDry, flash: common.uFlash, set(k, w) { amount = k; wet = w; } }; return api;
}
