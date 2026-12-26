// Обработка кадра ПК-версии. Сцена рисуется в HDR, дальше по глубине: затенение в углах и отсвет цветного света,
// отражения на мокром и гладком, лучи в воздухе, сглаживание по времени, свечение, цвет плёнки, резкость.
import { EXT } from "./light.js";

import { createFlow } from "./flow.js";
export const PRESETS = {
  // scale и maxPx — в каком размере считается сцена, out — в каком размере накапливается готовый кадр
  low: { scale: 0.67, msaa: 0, taa: true, lite: true, ao: 0, gi: false, ssr: 0, vol: 0, shadow: 1024, taps: 0.5, maxPx: 0.95e6, out: 1.8e6 },
  mid: { scale: 0.75, msaa: 0, taa: true, ao: 6, gi: false, ssr: 0, vol: 0, shadow: 2048, taps: 0.45, maxPx: 1.35e6, out: 3.7e6 },
  high: { scale: 0.86, msaa: 0, taa: true, ao: 9, gi: true, ssr: 18, vol: 14, shadow: 2048, taps: 0.58, maxPx: 2e6, out: 3.7e6 },
  ultra: { scale: 1, msaa: 0, taa: true, ao: 16, gi: true, ssr: 32, vol: 24, shadow: 4096, taps: 1, maxPx: 3.7e6, out: 8.3e6 },
};

export function createPost(THREE, renderer) {
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null); quad.geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.frustumCulled = false;
  const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad); qs.matrixAutoUpdate = false;
  const VS = "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const V2 = () => ({ value: new THREE.Vector2() }), T = () => ({ value: null }), F = (v = 0) => ({ value: v }), M4 = () => ({ value: new THREE.Matrix4() });
  const pass = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: "varying vec2 vUv;\n#define tx(s, u) textureLod(s, u, 0.0)\n" + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const LEV = 6; let mode = "off", Q = PRESETS.high, W = 0, H = 0, w = 0, h = 0, ow = 0, oh = 0, full = null, vel = null, main = null, gi = null, gi2 = null, ssr = null, vol = null, vol2 = null, comb = null, hist = [], down = [], up = [], fr = 0, lastScene = null, scaleK = 1, maxK = 1, pre = true;

  const NOISE = "uniform float uF; float ign(float k) { return fract(52.9829189 * fract(dot(gl_FragCoord.xy + (uF + k) * 5.588238, vec2(0.06711056, 0.00583715)))); }";
  const DEP = `uniform highp sampler2D d; uniform vec4 cam; // near, far, tan(fov/2)*aspect, tan(fov/2)
float Zd(float r) { float z = r * 2.0 - 1.0; return 2.0 * cam.x * cam.y / (cam.y + cam.x - z * (cam.y - cam.x)); }
float Z(vec2 u) { return Zd(tx(d, u).r); }
vec3 V(vec2 u) { float z = Z(u); return vec3((u * 2.0 - 1.0) * cam.zw * z, -z); }
vec2 snap(vec2 u, vec2 px) { return (floor(u / px) + 0.5) * px; }
vec3 Nv(vec2 c, vec3 p, vec2 px) { vec3 r = V(c + vec2(px.x, 0.0)) - p, l = p - V(c - vec2(px.x, 0.0)), u = V(c + vec2(0.0, px.y)) - p, b = p - V(c - vec2(0.0, px.y)); return normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b)); }`;

  // затенение и отсвет: rgb — цветной свет от соседей, a — открытость
  // Битая точка (не число) в одном материале расползлась бы по всему экрану: сглаживание помнит прошлые кадры.
  // Сравнения с «не числом» ложны, на это и опираемся: isnan компилятор DirectX выкидывает
  const OK = "bool okc(vec3 c) { return c.r > -999.0 && c.g > -999.0 && c.b > -999.0; }\nvec3 good(vec3 c) { return okc(c) ? clamp(c, 0.0, 500.0) : vec3(0.0); }";
  const mGI = pass(`${DEP} ${OK} ${NOISE} uniform sampler2D t; uniform vec2 px; uniform float uNear;
void main() {
  vec2 c0 = snap(vUv, px); vec3 p = V(c0); float z = -p.z; if (z > 140.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 n = Nv(c0, p, px); float a0 = ign(0.0) * 6.2831853, j = ign(7.0), s = 0.0; vec3 g = vec3(0.0); float rad = 0.9 + z * 0.02; vec2 R = rad / z / cam.zw * 0.5; R = min(R, vec2(0.28));
  for (int i = 0; i < TAPS; i++) {
    float f = (float(i) + j) / float(TAPS), a = a0 + float(i) * 2.39996; vec3 v = V(snap(c0 + vec2(cos(a), sin(a)) * R * (0.03 + f), px)) - p; float q = dot(v, v), k = max(0.0, dot(v, n) - 0.006 - 0.0014 * z);
    s += k / (q + 0.02) * smoothstep(rad * rad * 1.7, 0.0, q);
#ifdef GI
    vec2 u2 = c0 + vec2(cos(a + 1.1), sin(a + 1.1)) * R * 4.5 * f * f; if (u2.x > 0.0 && u2.x < 1.0 && u2.y > 0.0 && u2.y < 1.0) { vec3 w = V(snap(u2, px)) - p; float d2 = dot(w, w), l = sqrt(d2) + 1e-3, nd = max(0.0, dot(w / l, n)); vec3 c = min(good(textureLod(t, u2, 0.0).rgb), vec3(9.0)); g += c * nd * smoothstep(5.5, 0.3, l); }
#endif
  }
  gl_FragColor = vec4(g / float(TAPS) * 1.35, clamp(1.0 - s * rad * 2.3 / float(TAPS), 0.22, 1.0));
}`, { d: T(), t: T(), cam: { value: new THREE.Vector4() }, px: V2(), uF: F(), uNear: F() });
  const mBlur = pass(`${DEP} uniform sampler2D t; uniform vec2 px; uniform vec2 dir;
void main() { float z = Z(vUv); vec4 s = tx(t, vUv); float w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 u = vUv + dir * px * float(i); float k = exp(-abs(Z(u) - z) * 9.0 / (0.25 + z * 0.12)) * (1.0 - abs(float(i)) * 0.2); s += tx(t, u) * k; w += k; } gl_FragColor = s / w; }`, { d: T(), t: T(), cam: { value: new THREE.Vector4() }, px: V2(), dir: V2() });

  // отражения на экране: только там, где материал сказал, что он гладкий (альфа сцены — шероховатость)
  const mSSR = pass(`${DEP} ${OK} ${NOISE} uniform sampler2D t; uniform vec2 px;
vec2 pr(vec3 q) { return q.xy / -q.z / cam.zw * 0.5 + 0.5; }
void main() {
  float ro = tx(t, vUv).a; gl_FragColor = vec4(0.0); if (ro > 0.62) return; vec2 c0 = snap(vUv, px); vec3 p = V(c0); float z = -p.z; if (z > 90.0) return;
  vec3 n = Nv(c0, p, px), e = normalize(p); float nz = ign(3.0), n2 = ign(11.0); n = normalize(n + (vec3(nz, n2, ign(19.0)) - 0.5) * ro * 0.22); vec3 r = reflect(e, n); if (dot(r, n) < 0.02) return;
  float st = 0.06 + z * 0.012, l = st * (0.4 + nz), hit = 0.0; vec3 q = p, prev = p; vec2 u;
  for (int i = 0; i < STEPS; i++) { prev = q; q = p + r * l; if (q.z > -cam.x) break; u = pr(q); if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break; float dz = -q.z - Z(u); if (dz > 0.0 && dz < st * 2.2 + l * 0.08) { hit = 1.0; break; } st *= 1.16; l += st; }
  if (hit < 0.5) return; for (int i = 0; i < 5; i++) { vec3 m = (prev + q) * 0.5; if (-m.z - Z(pr(m)) > 0.0) q = m; else prev = m; } u = pr(q);
  vec2 ed = smoothstep(vec2(0.0), vec2(0.12), u) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - u); float fr = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(-e, n)), 5.0), k = ed.x * ed.y * fr * (1.0 - smoothstep(0.28, 0.62, ro)) * smoothstep(60.0, 20.0, l);
  gl_FragColor = vec4(good(min(good(textureLod(t, u, 0.0).rgb), vec3(12.0)) * k), k > 0.0 ? min(k, 1.0) : 0.0);
}`, { d: T(), t: T(), cam: { value: new THREE.Vector4() }, px: V2(), uF: F() });

  // лучи в воздухе: идём от глаза к поверхности и спрашиваем карту теней, светит ли сюда солнце
  const mVol = pass(`#include <packing>
${DEP} ${NOISE} uniform sampler2D s1, s2; uniform mat4 m1, m2, iv; uniform vec3 eye, sunV, sunC; uniform float dens;
float lit(vec3 w) { vec3 c = (m1 * vec4(w, 1.0)).xyz; if (all(lessThan(abs(c.xy - 0.5), vec2(0.49)))) return step(c.z - 0.0012, unpackRGBAToDepth(tx(s1, c.xy))); c = (m2 * vec4(w, 1.0)).xyz; if (all(lessThan(abs(c.xy - 0.5), vec2(0.49)))) return step(c.z - 0.002, unpackRGBAToDepth(tx(s2, c.xy))); return 1.0; }
void main() {
  vec3 p = V(vUv); vec3 w = (iv * vec4(p, 1.0)).xyz, e = w - eye; float l = min(length(e), 110.0); e = normalize(e); float st = l / float(STEPS), t = st * ign(5.0), s = 0.0;
  for (int i = 0; i < STEPS; i++) { vec3 q = eye + e * t; s += lit(q) * exp(-max(0.0, q.y) * 0.035) * exp(-t * 0.012); t += st; }
  float mu = dot(e, sunV), g = 0.72, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.08 + 0.05; gl_FragColor = vec4(sunC * s * st * ph * dens, 1.0);
}`, { d: T(), cam: { value: new THREE.Vector4() }, uF: F(), s1: T(), s2: T(), m1: M4(), m2: M4(), iv: M4(), eye: { value: new THREE.Vector3() }, sunV: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, dens: F() });

  const mComb = pass(`${OK} uniform sampler2D t, tG, tR, tV; uniform float uAO, uGI;
void main() {
  vec4 s = tx(t, vUv); vec3 c = s.rgb;
  if (!okc(c)) { vec2 p1 = 1.0 / vec2(textureSize(t, 0)); vec4 a = vec4(0.0); for (int i = 0; i < 8; i++) { float q = float(i) * 0.7854; vec3 e = tx(t, vUv + vec2(cos(q), sin(q)) * p1 * 1.5).rgb; if (okc(e)) a += vec4(good(e), 1.0); } c = a.rgb / max(a.a, 1.0); } // берём цвет соседей
#ifdef AO
  vec4 g = tx(tG, vUv); float o = mix(1.0, g.a, uAO), l = dot(c, vec3(0.3, 0.55, 0.15)); c *= mix(vec3(o), vec3(1.0), (1.0 - o) * 0.10);
  c += g.rgb * uGI * (c / (l + 0.12)) * 0.55;
#endif
#ifdef SSR
  vec4 r = tx(tR, vUv); c = c * (1.0 - r.a * 0.6) + r.rgb;
#endif
#ifdef VOL
  c += tx(tV, vUv).rgb;
#endif
  gl_FragColor = vec4(good(c), 1.0);
}`, { t: T(), tG: T(), tR: T(), tV: T(), uAO: F(1), uGI: F(1) });

  // Сглаживание по времени: каждый кадр снят с крошечным сдвигом, прошлые кадры находим по глубине. Память о прошлых кадрах хранится в размере экрана,
  // а сцена считается меньше: за несколько кадров сдвиги покрывают каждую точку экрана, и картинка выходит чёткой, как если бы считалась целиком
  const mTAA = pass(`${DEP} ${OK} uniform sampler2D t, tH, tM; uniform mat4 iVP, pVP; uniform vec2 px, ho, jit; uniform float uReset, uLock;
vec3 Y(vec3 c) { c = c / (1.0 + max(c.r, max(c.g, c.b))); return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 iY(vec3 y) { vec3 c = vec3(y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z); c = max(c, 0.0); return c / max(1e-3, 1.0 - max(c.r, max(c.g, c.b))); }
vec3 cr(vec2 u) { vec2 s = u / ho, c = floor(s - 0.5) + 0.5, f = s - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2, o = w2 / w; vec2 a = (c - 1.0) * ho, b = (c + 2.0) * ho, m = (c + o) * ho;
  vec4 r = vec4(tx(tH, vec2(m.x, a.y)).rgb, 1.0) * w.x * w0.y + vec4(tx(tH, vec2(a.x, m.y)).rgb, 1.0) * w0.x * w.y + vec4(tx(tH, m).rgb, 1.0) * w.x * w.y + vec4(tx(tH, vec2(b.x, m.y)).rgb, 1.0) * w3.x * w.y + vec4(tx(tH, vec2(m.x, b.y)).rgb, 1.0) * w.x * w3.y; return max(r.rgb / r.a, 0.0); }
vec3 clipB(vec3 h, vec3 c, vec3 e) { vec3 v = h - c, a = abs(v / max(e, 1e-4)); float m = max(a.x, max(a.y, a.z)); return m > 1.0 ? c + v / m : h; }
void main() {
  // ip — где эта точка экрана на снимке этого кадра, dd — на сколько точек экрана от неё ушёл каждый из девяти соседних замеров
  vec2 ip = vUv / px - jit, c0 = floor(ip) + 0.5, rs = px / ho, bo = c0; float dm = 1.0, ws = 0.0, wm = 0.0, wl = 0.0, n = 0.0; vec3 m1 = vec3(0.0), m2 = vec3(0.0), yc = vec3(0.0), yl = vec3(0.0);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
#ifdef LITE
    if (i * j != 0) continue;
#endif
    vec2 c = c0 + vec2(float(i), float(j)), u = c * px, dd = (c - ip) * rs; float q = tx(d, u).r; if (q < dm) { dm = q; bo = c; } vec3 y = Y(tx(t, u).rgb); m1 += y; m2 += y * y; n += 1.0; float r2 = dot(c - ip, c - ip), k = exp(-dot(dd, dd) * 1.9), l = exp(-r2 * 1.5); yc += y * k; ws += k; wm = max(wm, k); yl += y * l; wl += l;
  }
  yc /= max(ws, 1e-5); yl /= max(wl, 1e-5); vec3 cur = iY(yl); if (uReset > 0.5) { gl_FragColor = vec4(okc(cur) ? cur : vec3(0.0), 1.0); return; }
  m1 /= n; vec3 sg = sqrt(max(m2 / n - m1 * m1, 0.0)) * 1.3 + 0.002; vec2 u0 = (bo + jit) * px; vec4 wp = iVP * vec4(u0 * 2.0 - 1.0, dm * 2.0 - 1.0, 1.0); wp /= wp.w; vec4 pp = pVP * wp; vec4 mv = tx(tM, bo * px); vec2 hu = vUv - (mv.b > 0.5 ? mv.xy : u0 - (pp.xy / pp.w * 0.5 + 0.5)); // едет сам — берём его сдвиг из flow.js
#ifdef LITE
  vec3 h = Y(tx(tH, hu).rgb), hc = clipB(h, m1, sg); float e = distance(h, hc);
#else
  vec3 h = Y(cr(hu)), hc = clipB(h, m1, sg); float e = distance(h, hc);
#endif
  if (Zd(dm) < uLock) { vec3 k = Y(tx(tH, vUv).rgb), kc = clipB(k, m1, sg); if (distance(k, kc) < e) { hc = kc; e = distance(k, kc); } } // то, что едет вместе с камерой: герой, своя тачка
  // замер попал рядом с точкой — верим ему больше, мимо — держимся за память. Память не подошла — берём мягкую выборку, иначе видны квадраты
  float bad = clamp(e * 6.0, 0.0, 1.0), a = mix(min(0.07 * rs.x * rs.y, 0.2) * min(1.0, wm * 1.25), 0.2, bad); yc = mix(yc, yl, max(bad, 1.0 - min(1.0, wm * 4.0))); if (hu.x < 0.0 || hu.x > 1.0 || hu.y < 0.0 || hu.y > 1.0) { a = 1.0; yc = yl; }
  vec3 res = iY(mix(hc, yc, a)); gl_FragColor = vec4(okc(res) ? min(res, vec3(500.0)) : cur, 1.0);
}`, { d: T(), t: T(), tH: T(), tM: T(), cam: { value: new THREE.Vector4() }, px: V2(), ho: V2(), jit: V2(), iVP: M4(), pVP: M4(), uReset: F(1), uLock: F(9) });

  const mCopy = pass(`uniform sampler2D t; void main() { gl_FragColor = vec4(tx(t, vUv).rgb, 1.0); }`, { t: T() });
  // ───────── свечение ─────────
  const mBright = pass(`uniform sampler2D t; uniform vec2 px; uniform float thr;
vec3 S(vec2 o) { return min(tx(t, vUv + o * px).rgb, vec3(24.0)); }
float L(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }
void main() { vec3 a = S(vec2(-1.0, -1.0)), b = S(vec2(1.0, -1.0)), c = S(vec2(-1.0, 1.0)), d = S(vec2(1.0, 1.0)), e = S(vec2(0.0)); float wa = 1.0 / (1.0 + L(a)), wb = 1.0 / (1.0 + L(b)), wc = 1.0 / (1.0 + L(c)), wd = 1.0 / (1.0 + L(d)), we = 2.0 / (1.0 + L(e));
  vec3 s = (a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we); float m = max(s.r, max(s.g, s.b)), k = clamp(m - thr + 0.35, 0.0, 0.7); k = k * k / 1.4; gl_FragColor = vec4(s * max(k, m - thr) / max(m, 1e-4), 1.0); }`, { t: T(), px: V2(), thr: F(1) });
  const mDown = pass(`uniform sampler2D t; uniform vec2 px;
void main() { vec3 c = tx(t, vUv).rgb * 4.0 + tx(t, vUv + px * vec2(-1.0, -1.0)).rgb + tx(t, vUv + px * vec2(1.0, -1.0)).rgb + tx(t, vUv + px * vec2(-1.0, 1.0)).rgb + tx(t, vUv + px).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`, { t: T(), px: V2() });
  const mUp = pass(`uniform sampler2D t, t2; uniform vec2 px; uniform float k;
void main() { vec3 c = tx(t, vUv + px * vec2(-2.0, 0.0)).rgb + tx(t, vUv + px * vec2(2.0, 0.0)).rgb + tx(t, vUv + px * vec2(0.0, 2.0)).rgb + tx(t, vUv + px * vec2(0.0, -2.0)).rgb; c += 2.0 * (tx(t, vUv + px * vec2(-1.0, 1.0)).rgb + tx(t, vUv + px).rgb + tx(t, vUv + px * vec2(1.0, -1.0)).rgb + tx(t, vUv - px).rgb); gl_FragColor = vec4(tx(t2, vUv).rgb + c / 12.0 * k, 1.0); }`, { t: T(), t2: T(), px: V2(), k: F(1) });

  // ───────── сборка: размытие фона, резкость, плёнка ─────────
  const U = { t: T(), tB: T(), d: T(), cam: { value: new THREE.Vector4() }, px: V2(), uExp: F(1), uBloom: F(0.5), uDusk: F(), uNight: F(), uSat: F(1), uAsp: F(1), uSunP: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color(1, 0.7, 0.4) }, uT: F(), uDof: { value: new THREE.Vector3(0, 0, 0) }, uSharp: F(0.5), uDirt: F(0) };
  const mOut = pass(`${DEP} uniform sampler2D t, tB; uniform vec2 px; uniform float uExp, uBloom, uDusk, uNight, uSat, uAsp, uT, uSharp; uniform vec3 uSunP, uSunC, uDof;
vec3 aces(vec3 c) { const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); c = A * (c / 0.6); c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); return clamp(B * c, 0.0, 1.0); }
vec3 S(vec2 u) { return tx(t, u).rgb; }
float coc(vec2 u) { return clamp(abs(1.0 - uDof.x / max(0.1, Z(u))) * uDof.y - uDof.z, 0.0, 1.0); }
void main() {
  vec3 c = S(vUv);
  // контраст мелких деталей: сглаживание слегка мылит, возвращаем
  { vec3 a = S(vUv + vec2(px.x, 0.0)), b = S(vUv - vec2(px.x, 0.0)), e = S(vUv + vec2(0.0, px.y)), f = S(vUv - vec2(0.0, px.y)), mn = min(c, min(min(a, b), min(e, f))), mx = max(c, max(max(a, b), max(e, f))); c = clamp(c + (c * 4.0 - a - b - e - f) * uSharp * 0.25, mn * 0.92, mx * 1.08); }
#ifdef DOF
  if (uDof.y > 0.0) { float r = coc(vUv), w = 1.0; vec3 s = c; float a0 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283; for (int i = 0; i < 28; i++) { float q = sqrt((float(i) + 0.5) / 28.0), an = a0 + float(i) * 2.39996; vec2 u = vUv + vec2(cos(an) / uAsp, sin(an)) * q * 0.016 * max(r, 0.35); float k = coc(u) >= q * 0.8 || Z(u) > Z(vUv) ? coc(u) + 0.02 : 0.0; k *= step(0.02, r + coc(u)); s += S(u) * k; w += k; } c = mix(c, s / w, smoothstep(0.0, 0.25, max(r, 0.0))); }
#endif
  c += tx(tB, vUv).rgb * uBloom;
  if (uSunP.z > 0.0) { vec2 q = (vUv - uSunP.xy) * vec2(uAsp, 1.0); c += uSunC * exp(-dot(q, q) * 5.0) * uSunP.z; }
  c = pow(aces(c * uExp), vec3(1.0 / 2.2)); float l = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(vec3(l), c, uSat);
  vec3 sh = mix(vec3(0.985, 0.995, 1.02), vec3(0.95, 0.965, 1.07), max(uDusk, uNight * 0.6)), hi = mix(vec3(1.01, 1.0, 0.985), vec3(1.06, 1.0, 0.925), uDusk); c *= mix(sh, hi, smoothstep(0.12, 0.75, l)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.24);
  vec2 v = (vUv - 0.5) * vec2(mix(1.0, uAsp, 0.35), 1.0); c *= 1.0 - dot(v, v) * 0.5; c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.016 * (1.0 - l * 0.6);
  gl_FragColor = vec4(c, 1.0);
}`, U);

  const free = (L) => { for (const r of L) { r?.depthTexture?.dispose(); r?.dispose(); } };
  function inner() { free([main, vel, gi, gi2, ssr, vol, vol2, comb, ...down, ...up]); main = vel = gi = gi2 = ssr = vol = vol2 = comb = null; down = []; up = []; }
  function drop() { inner(); free([full, ...hist]); full = null; hist = []; W = H = ow = oh = 0; }
  function alloc() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()), k = Math.min(Q.scale, Math.sqrt((Q.maxPx * maxK) / Math.max(1, s.x * s.y))) * scaleK; if (s.x === W && s.y === H && main && Math.abs(main.width - Math.round(s.x * k)) < 2) return;
    // сменилась только чёткость сцены: память о прошлых кадрах остаётся, и подстройка под видеокарту проходит незаметно
    const keep = s.x === W && s.y === H && hist.length; if (keep) inner(); else drop(); W = s.x; H = s.y; w = Math.round(W * k); h = Math.round(H * k);
    if (!keep) { const q = Q.taa ? Math.max(k, Math.min(1, Math.sqrt((Q.out * maxK) / (W * H)))) : k; ow = Math.round(W * q); oh = Math.round(H * q); hist = Q.taa ? [rt(ow, oh), rt(ow, oh)] : []; fr = 0; lastScene = null; }
    main = rt(w, h, { depthBuffer: true, samples: Q.msaa }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); comb = rt(w, h); if (Q.taa) vel = rt(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    if (Q.ao) { const d = mode === "ultra" ? 1.5 : 2; gi = rt(w / d, h / d); gi2 = rt(w / d, h / d); } if (Q.ssr) { const d = mode === "ultra" ? 1 : 2; ssr = rt(w / d, h / d); } if (Q.vol) { vol = rt(w / 3, h / 3); vol2 = rt(w / 3, h / 3); }
    let a = w / 2, b = h / 2; for (let i = 0; i < LEV; i++) { down.push(rt(a, b)); if (i < LEV - 1) up.push(rt(a, b)); a /= 2; b /= 2; } if (keep) return;
    const def = (m, o) => { m.defines = o; m.needsUpdate = true; }; def(mGI, { TAPS: Math.max(1, Q.ao), ...(Q.gi ? { GI: 1 } : {}) }); def(mSSR, { STEPS: Math.max(1, Q.ssr) }); def(mVol, { STEPS: Math.max(1, Q.vol) }); def(mComb, { ...(Q.ao ? { AO: 1 } : {}), ...(Q.ssr ? { SSR: 1 } : {}), ...(Q.vol ? { VOL: 1 } : {}) }); def(mTAA, Q.lite ? { LITE: 1 } : {}); def(mOut, mode === "low" ? {} : { DOF: 1 });
  }
  // ───────── сборка шейдеров ─────────
  // Новая сцена или другая графика: собираем все шейдеры заранее, драйвер раскладывает их по ядрам. Отдаём ему понемногу: так видеокарта
  // успевает рисовать меню и счётчик идёт. Пока не готово, кадр не рисуем. Иначе игра замирала бы на каждом шейдере по очереди.
  let asked = null, dirty = true, wait = null, shadowRT = null; const stat = [], known = new WeakSet(), PAR = Math.max(6, (navigator.hardwareConcurrency || 4) * 2);
  const bare = new THREE.Scene(), inkM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
  // шейдер зависит от материала и от того, как предмет его показывает: копиями, со скелетом, точками
  const form = (o) => { const a = o.geometry?.attributes || {}; return (o.isInstancedMesh ? (o.instanceColor ? "c" : "i") : "") + (o.isSkinnedMesh ? "s" : "") + (o.isPoints ? "p" : "") + (a.tangent ? "t" : "") + (a.color?.itemSize === 4 ? "a" : "") + (a.uv ? "u" : ""); };
  const only = (o, cam, sc, m) => { const was = o.material; if (m) o.material = m; try { renderer.compile({ traverse: (f) => f(o), traverseVisible() {} }, cam, sc); } finally { o.material = was; } };
  const book = new WeakMap(); // сцена → что для неё уже собирали
  function jobs(root, scene, cam) {
    const J = [], big = [], seen = book.get(scene), add = (k, L, f) => { if (!seen.has(k)) { seen.add(k); L.push(f); } }, first = pre && scene.userData.pre;
    root.traverse((o) => {
      if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const f = form(o), L = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of L) add(m.uuid + f, o.userData.big ? big : J, () => { renderer.setRenderTarget(main); only(o, cam, scene, m); });
      if (!o.isMesh) return; if (first && o.layers.isEnabled(PRE)) add("глубина" + f, J, () => { renderer.setRenderTarget(main); bare.fog = scene.fog; only(o, cam, bare, preM); bare.fog = null; });
      // карты теней рисуются своими шейдерами, без тумана. Настройки материала теней three.js берёт у самого предмета,
      // повторяем за ним
      if (o.castShadow) for (const m of L) { const c = o.customDepthMaterial || inkM, set = { side: m.shadowSide ?? SIDE[m.side], map: m.map || null, alphaMap: m.alphaMap || null, alphaTest: m.alphaTest }; add([c.uuid, f, set.side, m.map?.channel, m.alphaMap?.channel, m.alphaTest > 0].join(), J, () => { const fog = scene.fog; scene.fog = null; try { Object.assign(c, set); renderer.setRenderTarget(shadowRT ||= new THREE.WebGLRenderTarget(4, 4)); only(o, cam, scene, c); } finally { scene.fog = fog; } }); }
    }); return [J, big];
  }
  function plan(scene, cam) {
    book.set(scene, new Set()); const [J, big] = jobs(scene, scene, cam);
    for (const m of [mComb, mBright, mDown, mUp, ...(Q.ao ? [mGI, mBlur] : []), ...(Q.ssr ? [mSSR] : []), ...(Q.vol ? [mVol] : []), ...(Q.taa ? [mTAA, mCopy] : [])]) J.push(() => { renderer.setRenderTarget(main); quad.material = m; renderer.compile(qs, qc); });
    if (api.fx) J.push(() => { renderer.setRenderTarget(comb); renderer.compile(api.fx.scene, cam); });
    if (Q.taa) J.push(() => { renderer.setRenderTarget(vel); renderer.compile(flow.scene, qc); });
    for (const [o, c] of api.more) J.push(() => { renderer.setRenderTarget(main); renderer.compile(o, c); });
    J.push(() => { renderer.setRenderTarget(null); quad.material = mOut; renderer.compile(qs, qc); }); return [...J, ...big];
  }
  // Готовый шейдер сразу и расспрашиваем про его переменные: three.js делает это при первом показе, и тогда каждый вопрос ждёт,
  // пока карта дорисует всё, что ей уже отдали. Здесь очередь пустая, и ответ приходит сразу
  const warm = (p) => { if (known.has(p)) return; known.add(p); p.getUniforms(); p.getAttributes(); const gl = renderer.getContext(); if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error("шейдер не собрался:", p.name, String(p.cacheKey).slice(-60), gl.getProgramInfoLog(p.program)); };
  renderer.debug.checkShaderErrors = false; // журнал сборки спрашиваем только у несобравшихся: каждый такой вопрос держит кадр
  // Лампы ищем один раз на всю пачку, а не обходим сцену ради каждого шейдера
  function batch(scene, cam, fn) {
    const lamps = [], rt = renderer.getRenderTarget(), tm = renderer.toneMapping; scene.traverseVisible((o) => { if (o.isLight) lamps.push(o); }); scene.traverseVisible = (f) => lamps.forEach(f); renderer.toneMapping = THREE.NoToneMapping; cam.updateMatrixWorld();
    try { fn(); } finally { delete scene.traverseVisible; renderer.setRenderTarget(rt); renderer.toneMapping = tm; }
  }
  // Новое на ходу (квартал на горизонте, машина, праздник) показываем, когда его шейдеры собраны. Иначе кадр стоял бы, пока карта их
  // собирает: на Windows это до секунды на каждый
  const fresh = [], met = new WeakSet(); let pend = [], gated = false;
  // Картинки, которых у видеокарты ещё нет: отдаём их по одной, пока вещь не показана
  function pictures(root, seen = false) {
    const S = new Set(), put = (t) => { if (t?.isTexture && !t.isRenderTargetTexture && t.version > 0 && t.image && renderer.properties.get(t).__version !== t.version) S.add(t); };
    root[seen ? "traverseVisible" : "traverse"]((o) => { for (const m of o.material ? [].concat(o.material) : []) { for (const k in m) put(m[k]); const u = renderer.properties.get(m).uniforms; for (const k in u) { const v = u[k]?.value; if (Array.isArray(v)) v.forEach(put); else put(v); } } });
    return [...S];
  }
  function watch(scene) {
    if (scene.userData.watched) return; scene.userData.watched = true; for (const o of scene.children) met.add(o);
    scene.addEventListener("childadded", ({ child: o }) => {
      if (met.has(o) || o.isLight || o.isCamera) return; met.add(o); let want = o.visible; const as = (d) => Object.defineProperty(o, "visible", { configurable: true, enumerable: true, ...d });
      as({ get: () => false, set: (v) => { want = v; } }); fresh.push({ o, scene, t: performance.now(), J: null, L: null, show: () => as({ value: want, writable: true }) });
    });
  }
  function pour(scene, cam) {
    if (!fresh.length) return; const now = performance.now(), P = renderer.info.programs, live = new Set(P), spent = () => performance.now() - now, todo = fresh.filter((q) => q.scene === scene && q.o.parent === scene && !q.L);
    if (todo.length) batch(scene, cam, () => { for (const q of todo) { q.J ||= jobs(q.o, scene, cam).flat(); while (q.J.length && spent() < 5) { const n = P.length; q.J.pop()(); for (let i = n; i < P.length; i++) { pend.push(P[i]); live.add(P[i]); } } if (q.J.length) break; q.L = pend.slice(); } });
    pend = pend.filter((p) => live.has(p) && !known.has(p) && !(spent() < 9 && p.isReady() && (warm(p), true)));
    for (let i = 0; i < fresh.length; i++) { const q = fresh[i], gone = q.o.parent !== q.scene; if (!gone && !(q.scene === scene && q.L && (now - q.t > 8000 || !q.L.some((p) => pend.includes(p))))) continue; if (!gone && now - q.t < 9000) { q.T ||= pictures(q.o); while (q.T.length && spent() < 4) renderer.initTexture(q.T.pop()); if (q.T.length) continue; } q.show(); fresh.splice(i--, 1); }
  }
  function ready(scene, cam, flow = true) {
    const now = performance.now(), P = renderer.info.programs;
    if (dirty || asked !== scene) { asked = scene; dirty = false; watch(scene); const J = plan(scene, cam); wait = { J, L: P.filter((p) => !known.has(p)), n: J.length, k: 0, made: 0, t: now, slow: [] }; }
    if (!wait) { if (flow) pour(scene, cam); return true; } const ms = Math.round(now - wait.t);
    if (wait.J.length && ms < 90000) batch(scene, cam, () => { while (wait.J.length && wait.L.length < PAR && performance.now() - now < (wait.made ? 12 : 150)) { const n = P.length; wait.J.pop()(); for (let i = n; i < P.length; i++) { wait.L.push(P[i]); wait.made++; } } });
    const live = new Set(P); // удалённый за это время шейдер готовым не станет никогда
    wait.L = wait.L.filter((p) => { if (!live.has(p)) return false; if (performance.now() - now > 24 || !p.isReady()) return true; warm(p); if (ms) wait.slow.push([ms, String(p.cacheKey).slice(-46).replace(/\s+/g, " ")]); return false; });
    const left = wait.J.length + wait.L.length; if (left && ms < 90000) { wait.k = Math.max(wait.k, wait.n - left); api.onWait?.(wait.k, wait.n, ms); return false; }
    // пока ждали, в сцене прибавилось: кварталы, люди, стволы. Собираем и их, иначе они подвесили бы игру при первом показе
    if (ms < 60000) { let n = 0; for (const q of fresh) if (q.scene === scene && q.o.parent === scene && !q.L) { q.L = []; const J = jobs(q.o, scene, cam).flat(); n += J.length; wait.J.push(...J); } if (n) { wait.n += n; return false; } }
    // и картинки района тоже под заставкой: иначе первый кадр ждал бы их все разом, а дома стояли бы без стен
    wait.T ||= [...new Set([...pictures(scene, true), ...fresh.flatMap((q) => (q.scene === scene && q.o.parent === scene ? pictures(q.o) : []))])];
    while (wait.T.length && performance.now() - now < 16) renderer.initTexture(wait.T.pop()); if (wait.T.length && ms < 90000) { api.onWait?.(wait.n, wait.n, ms); return false; }
    stat.push({ n: wait.made, ms, slow: wait.slow.sort((a, b) => b[0] - a[0]).slice(0, 60) }); if (stat.length > 40) stat.shift(); wait = null; api.onWait?.(0, 0, ms, stat[stat.length - 1]); pour(scene, cam); return true;
  }
  // Сначала только глубина стен, крыш и дорог, без раскраски: закрытое ими потом не считается вообще. Чуть отодвигаем, чтобы сама стена прошла проверку
  const PRE = 2, preM = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  // решётки балконов из facadekit.js дырявые: в проход глубины их не пускаем, иначе сквозь прутья видно небо вместо стены
  preM.onBeforeCompile = (sh) => { sh.vertexShader = "attribute vec4 aFac;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nif (aFac.x > 28.5 && abs(aFac.y - 8.0) < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);"); };
  // Своя сцена с теми же предметами. Ламп в этом проходе нет, и в общей сцене three.js решал бы, что свет поменялся, и дважды за кадр
  // заново разбирал все материалы города
  const early = new THREE.Scene(), NONE = []; early.matrixAutoUpdate = early.matrixWorldAutoUpdate = false; early.overrideMaterial = preM;
  function depthFirst(scene, cam) {
    if (!pre || !scene.userData.pre) return false; const mask = cam.layers.mask, au = renderer.shadowMap.autoUpdate, ac = renderer.autoClear; cam.layers.set(PRE); renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
    early.children = scene.children; early.fog = scene.fog; renderer.render(early, cam); early.children = NONE; cam.layers.mask = mask; renderer.shadowMap.autoUpdate = au; renderer.autoClear = ac; return true;
  }
  const flow = createFlow(THREE), away = new THREE.Matrix4(), eye = new THREE.Vector3();
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  function setMode(q) { const m = PRESETS[q] ? q : "high"; if (m !== mode) { mode = m; Q = PRESETS[m]; drop(); } }
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const near = new THREE.Matrix4(), ppv = new THREE.Matrix4(), vp = new THREE.Matrix4(), pvp = new THREE.Matrix4(), ivp = new THREE.Matrix4(), info = { calls: 0, tris: 0 };

  // look: { exposure, dusk, night, bloom, sat, sun: {x,y,k}, sunC, csm, sunV, sunCol, dens, dof: [фокус, сила, мёртвая зона], lock }
  function render(scene, cam, look) {
    alloc(); const calm = !gated; gated = false; if (!ready(scene, cam, calm)) return false; const shadow = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); eye.setFromMatrixPosition(cam.matrixWorld); ivp.copy(vp).multiply(away.makeTranslation(eye.x, eye.y, eye.z)); const nvp = near.copy(ivp); ivp.invert(); const cut = scene !== lastScene; lastScene = scene;
    let jx = 0, jy = 0; if (Q.taa) { const i = (fr % Math.max(12, Math.min(32, Math.ceil(8 * (ow / w) ** 2)))) + 1; jx = hal(i, 2) - 0.5; jy = hal(i, 3) - 0.5; cam.projectionMatrix.elements[8] += (jx * 2) / w; cam.projectionMatrix.elements[9] += (jy * 2) / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    api.grain?.(Q.taa ? (fr % 61) + 1 : 0); // край волос: узор точек на этот кадр
    renderer.setRenderTarget(main); renderer.setClearAlpha(1); renderer.clear(); const S = (sight = look.sight || null); if (S) S.pass = 1; renderer.autoClearDepth = !depthFirst(scene, cam); renderer.render(scene, cam); renderer.autoClearDepth = true; if (S) S.pass = 0; info.calls = renderer.info.render.calls; info.tris = renderer.info.render.triangles; api.grain?.(0); renderer.shadowMap.autoUpdate = false; if (Q.taa) cam.updateProjectionMatrix();
    const t = Math.tan((cam.fov * Math.PI) / 360) / (cam.zoom || 1), C = [cam.near, cam.far, t * cam.aspect, t], D = main.depthTexture, set = (m, o) => { for (const k in o) { const u = m.uniforms[k]; Array.isArray(o[k]) ? u.value.set(...o[k]) : (u.value = o[k]); } }; const n = fr % 64;
    if (Q.ao) { set(mGI, { d: D, t: main.texture, cam: C, px: [1 / w, 1 / h], uF: n }); run(mGI, gi); set(mBlur, { d: D, t: gi.texture, cam: C, px: [1 / gi.width, 1 / gi.height], dir: [1, 0] }); run(mBlur, gi2); set(mBlur, { t: gi2.texture, dir: [0, 1] }); run(mBlur, gi); }
    if (Q.ssr) { set(mSSR, { d: D, t: main.texture, cam: C, px: [1 / w, 1 / h], uF: n }); run(mSSR, ssr); }
    const csm = look.csm, vOn = Q.vol && csm?.on && csm.L[1].shadow.map && look.dens > 0; if (vOn) { set(mVol, { d: D, cam: C, uF: n, s1: csm.L[1].shadow.map.texture, s2: csm.L[2].shadow.map?.texture || csm.L[1].shadow.map.texture, dens: look.dens }); mVol.uniforms.m1.value.copy(csm.L[1].shadow.matrix); mVol.uniforms.m2.value.copy(csm.L[2].shadow.matrix); mVol.uniforms.iv.value.copy(cam.matrixWorld); mVol.uniforms.eye.value.setFromMatrixPosition(cam.matrixWorld); mVol.uniforms.sunV.value.copy(look.sunV); mVol.uniforms.sunC.value.copy(look.sunCol); run(mVol, vol); set(mBlur, { d: D, t: vol.texture, cam: C, px: [1 / vol.width, 1 / vol.height], dir: [1, 0] }); run(mBlur, vol2); set(mBlur, { t: vol2.texture, dir: [0, 1] }); run(mBlur, vol); } else if (vol) { renderer.setRenderTarget(vol); renderer.setClearColor(0, 1); renderer.clear(); }
    set(mComb, { t: main.texture, tG: gi?.texture || null, tR: ssr?.texture || null, tV: vol?.texture || null, uAO: look.ao ?? 0.95, uGI: look.gi ?? 1 }); run(mComb, comb); let img = comb;
    if (Q.taa) {
      ppv.copy(pvp).multiply(away); flow.begin(eye); if (!cut) look.flow?.(flow, scene); flow.end(); renderer.setRenderTarget(vel); renderer.setClearColor(0, 0); renderer.clear(); if (flow.n) { const u = flow.mat.uniforms; u.d.value = D; u.uVP.value.copy(nvp); u.iVP.value.copy(ivp); u.pVP.value.copy(ppv); u.px.value.set(1 / w, 1 / h); u.jit.value.set(jx, jy); renderer.render(flow.scene, qc); }
      const a = hist[fr & 1], b = hist[(fr + 1) & 1]; set(mTAA, { d: D, t: comb.texture, tH: b.texture, tM: vel.texture, cam: C, px: [1 / w, 1 / h], ho: [1 / ow, 1 / oh], jit: [jx, jy], uReset: cut || fr === 0 ? 1 : 0, uLock: look.lock ?? 9 }); mTAA.uniforms.iVP.value.copy(ivp); mTAA.uniforms.pVP.value.copy(ppv); run(mTAA, a); img = a; } pvp.copy(vp);
    // снег и дождь кладём после сглаживания: за кадр они успевают улететь, и оно размазало бы их
    if (look.fx?.scene.visible) { const to = Q.taa ? (full ||= rt(ow, oh)) : comb; if (Q.taa) { set(mCopy, { t: img.texture }); run(mCopy, full); img = full; } look.fx.wire(D, cam, to.width, to.height); const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(to); renderer.render(look.fx.scene, cam); renderer.autoClear = ac; }
    set(mBright, { t: img.texture, px: [1 / w, 1 / h], thr: look.thr ?? 1 }); run(mBright, down[0]); for (let i = 1; i < LEV; i++) { set(mDown, { t: down[i - 1].texture, px: [1 / down[i - 1].width, 1 / down[i - 1].height] }); run(mDown, down[i]); }
    let last = down[LEV - 1]; for (let i = LEV - 2; i >= 0; i--) { set(mUp, { t: last.texture, t2: down[i].texture, px: [0.5 / last.width, 0.5 / last.height], k: 0.9 }); run(mUp, up[i]); last = up[i]; }
    set(mOut, { t: img.texture, tB: last.texture, d: D, cam: C, px: [1 / img.width, 1 / img.height], uExp: look.exposure, uBloom: look.bloom * 0.92, uDusk: look.dusk, uNight: look.night, uSat: look.sat ?? 1, uAsp: W / H, uDof: look.dof || [0, 0, 0], uSharp: Q.taa ? 0.62 : 0.2 }); U.uT.value = (U.uT.value + 1.37) % 97;
    if (look.sun) { U.uSunP.value.set(look.sun.x, look.sun.y, look.sun.k); U.uSunC.value.copy(look.sunC); } else U.uSunP.value.z = 0; run(mOut, null); renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = shadow; fr++; return true;
  }
  // разрешение внутри кадра можно менять на ходу, если видеокарта не успевает
  const late = () => { const L = renderer.info.programs.filter((p) => !known.has(p)); return L.map((p) => p.name + " " + String(p.cacheKey).slice(-70).replace(/\s+/g, " ")); };
  // карты теней видят ещё слой 3: там упрощённые копии людей и предметов, сами они в кадр не попадают. Что закрыто домами, решает sight.js
  let sight = null; { const SM = renderer.shadowMap, f = SM.render; SM.render = function (l, s, c) { const m = c.layers.mask, p = sight?.pass; c.layers.enable(3); if (p) sight.pass = 2; try { f.call(this, l, s, c); } finally { c.layers.mask = m; if (p) sight.pass = p; } }; }
  const api = { pictures, late, more: [], get main() { return main; }, PRE, set pre(v) { pre = v; }, set maxK(v) { maxK = v; }, render, gate: (scene, cam) => { alloc(); gated = true; return ready(scene, cam); }, setMode, drop, info, PRESETS, stat, onWait: null, grain: null, fx: null, mark() { dirty = true; }, get waiting() { return !!wait; }, get fresh() { return fresh.length; }, get mode() { return mode; }, get q() { return Q; }, get size() { return [w, h, ow, oh, W, H]; }, flow, set scaleK(v) { scaleK = v; }, get scaleK() { return scaleK; }, reset() { fr = 0; } };
  return api;
}
