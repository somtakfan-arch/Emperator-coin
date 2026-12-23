// Обработка кадра: сцена рисуется в HDR-буфер, потом свечение ярких мест, мягкие тени в углах (на высокой графике),
// закатная цветокоррекция и виньетка. На простой графике всё выключено, кадр идёт сразу на экран.
export function createPost(THREE, renderer) {
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
  quad.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quad.frustumCulled = false;
  const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad);
  const VS = "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const pass = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: "varying vec2 vUv;\n" + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });

  const LEV = 5; // ступеней свечения: от тонкой каймы до широкого ореола
  let main = null, down = [], up = [], ao = null, ao2 = null, mode = "off", W = 0, H = 0;
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });

  // яркое выше порога, мягкий перегиб; усреднение по Карису, чтобы блики не мерцали
  const mBright = pass(`uniform sampler2D t; uniform vec2 px; uniform float thr;
vec3 S(vec2 o) { return min(texture2D(t, vUv + o * px).rgb, vec3(24.0)); }
float L(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }
void main() {
  vec3 a = S(vec2(-1.0, -1.0)), b = S(vec2(1.0, -1.0)), c = S(vec2(-1.0, 1.0)), d = S(vec2(1.0, 1.0)), e = S(vec2(0.0));
  float wa = 1.0 / (1.0 + L(a)), wb = 1.0 / (1.0 + L(b)), wc = 1.0 / (1.0 + L(c)), wd = 1.0 / (1.0 + L(d)), we = 2.0 / (1.0 + L(e));
  vec3 s = (a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we);
  float m = max(s.r, max(s.g, s.b)), k = clamp(m - thr + 0.35, 0.0, 0.7); k = k * k / 1.4;
  gl_FragColor = vec4(s * max(k, m - thr) / max(m, 1e-4), 1.0);
}`, { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 1 } });
  const mDown = pass(`uniform sampler2D t; uniform vec2 px;
void main() {
  vec3 c = texture2D(t, vUv).rgb * 4.0;
  c += texture2D(t, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const mUp = pass(`uniform sampler2D t; uniform sampler2D t2; uniform vec2 px; uniform float k;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(t, vUv + px * vec2(-2.0, 0.0)).rgb + texture2D(t, vUv + px * vec2(2.0, 0.0)).rgb + texture2D(t, vUv + px * vec2(0.0, 2.0)).rgb + texture2D(t, vUv + px * vec2(0.0, -2.0)).rgb;
  c += 2.0 * (texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv - px).rgb);
  gl_FragColor = vec4(texture2D(t2, vUv).rgb + c / 12.0 * k, 1.0);
}`, { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });

  // затенение в углах по глубине: под машинами, у стен, под ногами
  const DEP = `uniform highp sampler2D d; uniform vec4 cam; // near, far, tan(fov/2)*aspect, tan(fov/2)
float Z(vec2 u) { float z = texture2D(d, u).r * 2.0 - 1.0; return 2.0 * cam.x * cam.y / (cam.y + cam.x - z * (cam.y - cam.x)); }
vec3 V(vec2 u) { float z = Z(u); return vec3((u * 2.0 - 1.0) * cam.zw * z, -z); }`;
  const mAO = pass(`${DEP} uniform vec2 px; uniform float rad;
// глубину берём ровно из середины точки: на границе двух соседних появляются полосы
void main() {
  vec2 c0 = (floor(vUv / px + 0.25) + 0.5) * px;
  vec3 p = V(c0); float z = -p.z;
  if (z > 60.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
  vec3 r = V(c0 + vec2(px.x, 0.0)) - p, l = p - V(c0 - vec2(px.x, 0.0)), u = V(c0 + vec2(0.0, px.y)) - p, b = p - V(c0 - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, s = 0.0;
  vec2 R = rad / z / cam.zw * 0.5;
  for (int i = 0; i < 10; i++) {
    float f = (float(i) + 0.5) / 10.0, a = a0 + float(i) * 2.39996;
    vec3 v = V((floor((c0 + vec2(cos(a), sin(a)) * R * f) / px) + 0.5) * px) - p; float q = dot(v, v);
    s += max(0.0, dot(v, n) - 0.012 * z * 0.12 - 0.01) / (q + 0.02) * smoothstep(rad * rad * 1.6, 0.0, q);
  }
  gl_FragColor = vec4(clamp(1.0 - s * rad * 0.34, 0.0, 1.0), z, 0.0, 1.0);
}`, { d: { value: null }, cam: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, rad: { value: 0.7 } });
  const mAB = pass(`uniform sampler2D t; uniform vec2 px;
void main() {
  vec2 c = texture2D(t, vUv).rg; float s = c.r, w = 1.0;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 q = texture2D(t, vUv + vec2(float(i), float(j)) * px).rg; float k = 1.0 / (0.05 + abs(q.g - c.g) * 6.0 / (0.3 + c.g * 0.1)); s += q.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0.0, 1.0);
}`, { t: { value: null }, px: { value: new THREE.Vector2() } });

  // сборка кадра
  const U = { t: { value: null }, tB: { value: null }, tA: { value: null }, uExp: { value: 1 }, uBloom: { value: 0.5 }, uDusk: { value: 0 }, uNight: { value: 0 }, uAO: { value: 0 }, uSat: { value: 1 }, uAsp: { value: 1 }, uSunP: { value: new THREE.Vector3(0, 0, 0) }, uSunC: { value: new THREE.Color(1, 0.7, 0.4) }, uT: { value: 0 } };
  const mOut = pass(`uniform sampler2D t; uniform sampler2D tB; uniform sampler2D tA; uniform float uExp; uniform float uBloom; uniform float uDusk; uniform float uNight; uniform float uAO; uniform float uSat; uniform float uAsp; uniform vec3 uSunP; uniform vec3 uSunC; uniform float uT;
vec3 aces(vec3 c) {
  const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = A * (c / 0.6); c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(B * c, 0.0, 1.0);
}
void main() {
  vec3 c = texture2D(t, vUv).rgb;
#ifdef AO
  float o = mix(1.0, texture2D(tA, vUv).r, uAO); c *= mix(vec3(o), vec3(1.0), (1.0 - o) * 0.12);
#endif
  c += texture2D(tB, vUv).rgb * uBloom;
  // засветка вокруг низкого солнца
  if (uSunP.z > 0.0) { vec2 q = (vUv - uSunP.xy) * vec2(uAsp, 1.0); c += uSunC * exp(-dot(q, q) * 5.0) * uSunP.z; }
  c = aces(c * uExp);
  c = pow(c, vec3(1.0 / 2.2));
  // тени в холод, света в тепло: к закату сильнее
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(vec3(l), c, uSat);
  vec3 sh = mix(vec3(0.985, 0.995, 1.02), vec3(0.95, 0.965, 1.07), max(uDusk, uNight * 0.6)), hi = mix(vec3(1.01, 1.0, 0.985), vec3(1.06, 1.0, 0.925), uDusk);
  c *= mix(sh, hi, smoothstep(0.12, 0.75, l));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  vec2 v = (vUv - 0.5) * vec2(mix(1.0, uAsp, 0.35), 1.0); c *= 1.0 - dot(v, v) * 0.55;
  c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  gl_FragColor = vec4(c, 1.0);
}`, U);

  function drop() { for (const r of [main, ao, ao2, ...down, ...up]) { r?.depthTexture?.dispose(); r?.dispose(); } main = ao = ao2 = null; down = []; up = []; W = H = 0; }
  function alloc() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (s.x === W && s.y === H && main) return;
    drop(); W = s.x; H = s.y;
    const hi = mode === "high";
    main = rt(W, H, { depthBuffer: true, samples: hi ? 4 : 2 });
    if (hi) { main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); ao = rt(W / 2, H / 2); ao2 = rt(W / 2, H / 2); }
    let w = W / 2, h = H / 2;
    for (let i = 0; i < LEV; i++) { down.push(rt(w, h)); if (i < LEV - 1) up.push(rt(w, h)); w /= 2; h /= 2; }
    mOut.defines = hi ? { AO: 1 } : {}; mOut.needsUpdate = true;
  }
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  function setMode(q) { const m = q === "high" ? "high" : q === "mid" ? "mid" : "off"; if (m !== mode) { mode = m; drop(); } }

  // look: { exposure, dusk, night, bloom, sat, sun: {x,y,k}, sunC }
  function render(scene, cam, look) {
    if (mode === "off") { renderer.render(scene, cam); return; }
    alloc();
    const shadow = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, cam);
    const calls = renderer.info.render.calls, tris = renderer.info.render.triangles;
    renderer.shadowMap.autoUpdate = false;
    if (mode === "high") {
      const t = Math.tan(cam.fov * Math.PI / 360); mAO.uniforms.cam.value.set(cam.near, cam.far, t * cam.aspect, t); mAO.uniforms.d.value = main.depthTexture; mAO.uniforms.px.value.set(1 / W, 1 / H); run(mAO, ao);
      mAB.uniforms.t.value = ao.texture; mAB.uniforms.px.value.set(2 / W, 2 / H); run(mAB, ao2); U.tA.value = ao2.texture;
    }
    mBright.uniforms.t.value = main.texture; mBright.uniforms.px.value.set(1 / W, 1 / H); mBright.uniforms.thr.value = look.thr ?? 1; run(mBright, down[0]);
    for (let i = 1; i < LEV; i++) { mDown.uniforms.t.value = down[i - 1].texture; mDown.uniforms.px.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); run(mDown, down[i]); }
    let last = down[LEV - 1];
    for (let i = LEV - 2; i >= 0; i--) { mUp.uniforms.t.value = last.texture; mUp.uniforms.t2.value = down[i].texture; mUp.uniforms.px.value.set(0.5 / last.width, 0.5 / last.height); mUp.uniforms.k.value = 0.9; run(mUp, up[i]); last = up[i]; }
    U.t.value = main.texture; U.tB.value = last.texture; U.uExp.value = look.exposure; U.uBloom.value = look.bloom; U.uDusk.value = look.dusk; U.uNight.value = look.night; U.uSat.value = look.sat ?? 1; U.uAO.value = look.ao ?? 0.85; U.uAsp.value = W / H; U.uT.value = (U.uT.value + 1.37) % 97;
    if (look.sun) { U.uSunP.value.set(look.sun.x, look.sun.y, look.sun.k); U.uSunC.value.copy(look.sunC); } else U.uSunP.value.z = 0;
    run(mOut, null);
    renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = shadow; info.calls = calls; info.tris = tris;
  }
  const info = { calls: 0, tris: 0 };
  return { render, setMode, drop, info, get mode() { return mode; } };
}
