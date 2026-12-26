// Люди: один скелетный меш на человека (тело, лицо, волосы и одежда склеены, цвета в вершинах).
// Скелет: таз → поясница → грудь → шея → голова; плечо → локоть → кисть; бедро → колено → стопа.
// Одежда задаётся тем же набором, что и раньше (top, look, pants, shoes, hat, glasses, chain),
// плюс внешность: skin, hair, hairStyle, female, beard. Модель смотрит в −z, ноги в нуле.

import { CLOTH_LAYERS } from "./textures.js";
import { createBags } from "./bags.js";

export function createHumans(THREE, TX) {
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;

  // ───────── материал: один на всего человека ─────────
  // у каждой детали свой слой: трикотаж, джинса, кожа, шерсть, волосы… Фактура ложится в метрах
  // в позе покоя, поэтому на сгибах не плывёт. Слой −1 — блестящее: пряжки, очки, лак.
  const CM = { jersey: 0.3, denim: 0.27, leather: 0.4, knit: 0.3, nylon: 0.3, wool: 0.3, fleece: 0.3, teddy: 0.4, skin: 0.09, hair: 0.12 };
  const LAY = Object.fromEntries(CLOTH_LAYERS.map((n, i) => [n, i])); LAY.shiny = -1; LAY.eye = -2;
  const cloth = TX.array(CLOTH_LAYERS, true);
  function bodyMat(o = {}, crowd = false) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...o });
    m.defines = { TQ: TX.q };
    m.customProgramCacheKey = () => "body8" + (crowd ? "c" : "");
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, TX.U, { aC: cloth.c, aN: cloth.n, uRdy: cloth.ready });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aLay; varying vec3 vRP; varying vec3 vRN; varying float vLay;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRP = position; vRN = normal; vLay = aLay;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vRP; varying vec3 vRN; varying float vLay;
uniform highp sampler2DArray aC; uniform highp sampler2DArray aN; uniform float uRdy; uniform sampler2D tNoise; uniform vec3 uHor; uniform float uNight; uniform float uWet; uniform float uSnow;
const float CS[${CLOTH_LAYERS.length}] = float[${CLOTH_LAYERS.length}](${CLOTH_LAYERS.map((n) => (1 / CM[n]).toFixed(4)).join(", ")});
vec2 bUv; vec2 bN; float bR; float bM; vec3 bEm;
float fh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// плавный шум и его наклон
vec3 fold(vec2 x) { vec2 i = floor(x), w = fract(x), u = w * w * (3.0 - 2.0 * w), du = 6.0 * w * (1.0 - w); float a = fh(i), b = fh(i + vec2(1.0, 0.0)), c = fh(i + vec2(0.0, 1.0)), d = fh(i + vec2(1.0)); return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  int L = int(floor(vLay + 0.5)); bN = vec2(0.0); bR = 0.9; bM = 0.0; bEm = vec3(0.0);
  vec3 an = abs(vRN);
  // коробочная укладка: сверху, спереди или сбоку — откуда деталь видно лучше
  bUv = an.y > 0.8 ? vRP.xz : an.x > an.z ? vRP.zy : vRP.xy;
  if (L == -1) { bR = 0.22; bM = 0.65; }
  else if (L == -2) {
    // глаз: белок, радужка с тёмным ободком, зрачок, тень от века
    vec2 q = vec2(abs(vRP.x) - 0.0305, vRP.y - 1.644); float d = length(q);
    vec3 ir = diffuseColor.rgb * (0.7 + 1.5 * smoothstep(0.0022, 0.0050, d)) * (1.0 - 0.7 * smoothstep(0.0044, 0.0056, d));
    diffuseColor.rgb = mix(ir, vec3(0.74, 0.70, 0.66), smoothstep(0.0052, 0.0060, d));
    diffuseColor.rgb *= smoothstep(0.0018, 0.0025, d) * 0.985 + 0.015;
    diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.0062, 0.0015, q.y));
    bR = 0.06;
  }
  else {
    float dist = length(vViewPosition);
#if TQ > 0
    if (uRdy > 0.5) {
      vec3 q = vec3(bUv * CS[L], float(L));
      vec2 dx = dFdx(q.xy), dy = dFdy(q.xy);
      vec3 t = textureGrad(aC, q, dx, dy).rgb * 2.0; vec4 a = textureGrad(aN, q, dx, dy);
      diffuseColor.rgb *= mix(vec3(1.0), t, L == ${LAY.skin} ? 0.25 : 1.0);
      bN = (a.xy * 2.0 - 1.0) * (L == ${LAY.skin} ? 0.16 : L == ${LAY.teddy} ? 0.3 : L == ${LAY.fleece} ? 0.5 : 0.6) * (1.0 - smoothstep(3.0, 14.0, dist));
      bR = clamp(a.b, 0.3, 1.0);
    }
#endif
    if (L == ${LAY.skin}) {
      bR = min(bR, 0.62);
      if (vRP.y > 1.50) {
        vec2 f = vec2(abs(vRP.x), vRP.y - 1.637); float fz = vRP.z;
        float code = floor(fract(vLay + 1e-5) * 256.0 + 0.5), fem = mod(code, 2.0), brd = mod(floor(code / 2.0), 2.0), lum = floor(code / 4.0) / 31.0;
        vec3 hc = mix(vec3(0.010, 0.007, 0.005), vec3(0.13, 0.07, 0.035), min(lum * 2.4, 1.0)); hc = mix(hc, vec3(0.42, 0.30, 0.17), clamp(lum * 2.2 - 0.8, 0.0, 1.0));
        float n1 = texture2D(tNoise, vRP.xy * vec2(9.0, 5.0)).r, n2 = texture2D(tNoise, vRP.xy * 23.0 + vRP.z * 7.0).a;
        float fr = step(fz, -0.03);
        // румянец, глазницы, ноздри, складка под губой, тень под челюстью
        float bl = smoothstep(0.032, 0.0, length(f - vec2(0.046, -0.026))) + 0.55 * smoothstep(0.018, 0.0, length(f - vec2(0.0, -0.034)));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.06, 0.82, 0.78), clamp(bl, 0.0, 1.0) * fr * (0.35 + 0.25 * fem));
        float so = exp(-pow((f.x - 0.0305) / 0.019, 2.0) - pow((f.y - 0.012) / 0.011, 2.0));
        float no = exp(-(pow(f.x - 0.0062, 2.0) + pow(f.y + 0.0440, 2.0)) / 0.0000085) * step(fz, -0.088);
        float ch = exp(-pow(f.x / 0.022, 2.0) - pow((f.y + 0.082) / 0.005, 2.0));
        float ao = fr * (so * 0.26 + no * 0.8 + ch * 0.18) + smoothstep(-0.098, -0.125, f.y) * 0.35;
        // щетина или борода
        float jaw = smoothstep(-0.030, -0.060, f.y + 0.35 * max(0.0, f.x - 0.05)) * smoothstep(0.045, 0.025, fz) * smoothstep(-0.150, -0.125, f.y);
        float mou = smoothstep(0.0, 1.0, 1.0 - length((f - vec2(0.0, -0.066)) / vec2(0.028, 0.011)));
        jaw = max(jaw, fr * smoothstep(0.030, 0.022, f.x) * smoothstep(-0.047, -0.051, f.y)) * (1.0 - smoothstep(0.0, 0.25, mou));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(0.72, 0.74, 0.78), hc, brd), jaw * (1.0 - fem) * mix(0.35 + 0.35 * n2, smoothstep(0.1, 0.5, n2 + 0.35), brd));
        // брови
        float yb = 0.0275 + 0.005 * smoothstep(0.012, 0.034, f.x) - 0.010 * smoothstep(0.036, 0.056, f.x), ht = mix(0.0052, 0.0020, smoothstep(0.014, 0.054, f.x)) * (1.0 - 0.32 * fem);
        float br = (1.0 - smoothstep(ht * 0.5, ht, abs(f.y - yb))) * smoothstep(0.0110, 0.0165, f.x) * (1.0 - smoothstep(0.046, 0.055, f.x)) * fr;
        diffuseColor.rgb = mix(diffuseColor.rgb, hc, br * (0.62 + 0.5 * n1));
        // губы
        float lx = f.x / 0.0245, up = -0.0660 + 0.0078 * (1.0 - lx * lx) - 0.0016 * exp(-pow(f.x / 0.004, 2.0)), dn = -0.0660 - 0.0098 * (1.0 - pow(lx, 2.6));
        float li = smoothstep(up + 0.0012, up - 0.0008, f.y) * smoothstep(dn - 0.0012, dn + 0.0012, f.y) * fr * step(lx, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.86, 0.60, 0.57), vec3(0.95, 0.42, 0.44), fem), li * 0.85);
        float ml = exp(-pow((f.y + 0.0660 + 0.0012 * lx * lx) / 0.0010, 2.0)) * smoothstep(1.12, 0.9, lx) * fr;
        diffuseColor.rgb *= 1.0 - 0.62 * ml; bR = mix(bR, 0.34, li);
        diffuseColor.rgb *= 1.0 - clamp(ao, 0.0, 0.92);
      }
      bEm = diffuseColor.rgb * vec3(0.10, 0.035, 0.02) * uHor * (1.0 - uNight * 0.7);
    } else if (L != ${LAY.hair}) {
      // складки: у локтей, на поясе и под коленями их больше
      vec2 fu = bUv * vec2(0.34, 0.80) + vRP.z * 0.25; float f = texture2D(tNoise, fu).r - 0.5;
      float k = 0.4 + smoothstep(0.10, 0.0, abs(vRP.y - 1.12)) + smoothstep(0.10, 0.0, abs(vRP.y - 0.50)) + 0.6 * smoothstep(0.07, 0.0, abs(vRP.y - 0.16));
      if (L == ${LAY.leather} || L == ${LAY.wool}) k *= 0.5;
      k = min(k, 1.3) * smoothstep(16.0, 6.0, dist);
      if (k > 0.02) {
        // заломы гладким шумом с точным наклоном: острый гребень, мягкая впадина, без зерна вдалеке
        float arm = step(0.15, abs(vRP.x)) * step(0.86, vRP.y), leg = step(vRP.y, 0.9), kk = min(0.55 + 0.75 * k, 1.35) * (L == ${LAY.leather} ? 1.2 : 1.0);
        vec2 sc = vec2(leg > 0.5 ? 9.0 : 6.0, leg > 0.5 ? 7.0 : 10.0); float sk = arm > 0.5 ? 5.5 : 2.6;
        vec2 cp = vec2(bUv.x * sc.x + bUv.y * sk, bUv.y * sc.y) + floor(vRP.x * 1.9 + 0.5) * 7.3; vec3 n1 = fold(cp), n2 = fold(cp * 2.3 + 11.7);
        float r1 = 1.0 - abs(n1.x * 2.0 - 1.0) * 1.25, r2 = 1.0 - abs(n2.x * 2.0 - 1.0) * 1.25; r1 = max(r1, 0.0); r2 = max(r2, 0.0);
        vec2 g1 = -5.0 * r1 * sign(n1.x - 0.5) * smoothstep(0.0, 0.06, abs(n1.x - 0.5)) * n1.yz, g2 = -5.0 * r2 * sign(n2.x - 0.5) * smoothstep(0.0, 0.08, abs(n2.x - 0.5)) * n2.yz * 2.3;
        vec2 gr = g1 * 0.0125 + g2 * 0.0035; bN -= clamp(vec2(gr.x * sc.x, gr.x * sk + gr.y * sc.y) * kk, -0.6, 0.6);
        diffuseColor.rgb *= 1.0 + (r1 * r1 * 0.7 + r2 * r2 * 0.3 - 0.42) * 0.34 * kk;
      }
      if (L != ${LAY.leather}) bR = max(bR, 0.66);
      diffuseColor.rgb *= 1.0 + f * 0.22;
      // под дождём ткань темнее, под снегом белеют плечи
      diffuseColor.rgb *= 1.0 - 0.22 * uWet; bR = mix(bR, bR * 0.7, uWet);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.90, 0.94), uSnow * smoothstep(0.65, 0.95, vRN.y) * step(1.3, vRP.y) * 0.8);
    }
  }
}`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = bR;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = bM;")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#if TQ > 0
if (abs(bN.x) + abs(bN.y) > 0.01) {
  vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 u1 = dFdx(bUv), u2 = dFdy(bUv);
  vec3 c1 = cross(p2, normal), c2 = cross(normal, p1);
  vec3 tt = c1 * u1.x + c2 * u2.x, bb = c1 * u1.y + c2 * u2.y;
  float det = max(dot(tt, tt), dot(bb, bb)), sc = det == 0.0 ? 0.0 : inversesqrt(det);
  normal = normalize(normal + (tt * bN.x + bb * bN.y) * sc * (dot(cross(p1, p2), normal) < 0.0 ? -1.0 : 1.0));
}
#endif`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += bEm;");
    };
    if (crowd) { const f0 = m.onBeforeCompile; m.onBeforeCompile = (sh) => { f0(sh); puppet(sh); }; }
    TX.mats.add(m);
    return m;
  }
  // кукла: поза считается в шейдере из нескольких углов, поэтому сотня прохожих — один вызов отрисовки
  const PUP = `
attribute vec4 iP; attribute vec4 iS; attribute vec4 iA; attribute vec4 iB; attribute vec4 iD; attribute vec4 iC; attribute vec4 aV;
vec3 rX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 rZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
vec3 hexC(float h) { vec3 c = vec3(floor(h / 65536.0), floor(mod(h, 65536.0) / 256.0), mod(h, 256.0)) / 255.0; return pow(c, vec3(2.2)); }
// j > 0 — точка, j = 0 — нормаль (только поворот)
vec3 bone(int b, vec3 p, float j) {
  if (b >= 11) {
    bool r = b >= 14; float s = r ? 0.095 : -0.095;
    vec3 K = vec3(s, 0.50, 0.0) * j, H = vec3(s, 0.91, 0.0) * j;
    if (b != 11 && b != 14) p = rX(p - K, r ? iA.w : iA.z) + K;
    return rX(p - H, r ? iA.y : iA.x) + H;
  }
  vec3 S = vec3(0.0, 0.95, 0.0) * j;
  if (b >= 5) {
    bool r = b >= 8; float s = (r ? 1.0 : -1.0) * SHW;
    vec3 E = vec3(s, 1.13, 0.0) * j, A = vec3(s, 1.42, 0.0) * j;
    if (b != 5 && b != 8) p = rX(p - E, r ? iB.w : iB.z) + E;
    p = rX(rZ(p - A, r ? iD.y : iD.x), r ? iB.y : iB.x) + A;
  } else if (b == 4) { vec3 N = vec3(0.0, 1.50, 0.0) * j; p = rX((p - N) * mix(1.0, iS.z, j), iD.w) + N; }
  if (b > 0) p = rX(p - S, iD.z) + S;
  return p;
}
vec3 pose1(vec3 p, float j) {
  int b0 = int(mod(aV.z, 32.0) + 0.5), b1 = int(floor(aV.z / 32.0) + 0.5);
  vec3 q = bone(b0, p, j); if (aV.w > 0.01) q = mix(q, bone(b1, p, j), aV.w);
  q *= mix(vec3(1.0), vec3(iS.x, iS.y, iS.x), j);
  float c = cos(iP.w), s = sin(iP.w);
  return vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + iP.xyz * j;
}`;
  const pupAttr = (sh, f) => { sh.defines = sh.defines || {}; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n#define SHW " + "0.186" + PUP); };
  function puppet(sh) {
    pupAttr(sh, false);
    sh.vertexShader = sh.vertexShader.replace("#define SHW 0.186", "#define SHW (aV.y > 9.5 ? 0.158 : 0.186)")
      .replace("attribute float aLay;", "")
      .replace("vRP = position; vRN = normal; vLay = aLay;", "vRP = position; vRN = normal; vLay = (int(mod(aV.y, 10.0) + 0.5) == 1 && aV.x >= 0.0) ? iC.w : aV.x; transformed = pose1(position, 1.0);")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(pose1(normal, 0.0));")
      .replace("#include <color_vertex>", `#include <color_vertex>
{ int sl = int(mod(aV.y, 10.0) + 0.5); if (sl > 0) vColor.rgb *= hexC(sl == 1 ? iC.x : sl == 2 ? iC.y : sl == 3 ? iC.z : sl == 4 ? iS.w : iE); }`)
      .replace("attribute vec4 aV;", "attribute vec4 aV; attribute float iE;");
  }
  function pupDepth() {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.customProgramCacheKey = () => "pupd";
    m.onBeforeCompile = (sh) => {
      pupAttr(sh, false);
      sh.vertexShader = sh.vertexShader.replace("#define SHW 0.186", "#define SHW (aV.y > 9.5 ? 0.158 : 0.186)").replace("#include <begin_vertex>", "vec3 transformed = pose1(position, 1.0);");
    };
    return m;
  }
  const MATS = { body: bodyMat() };
  const ghostMats = { body: bodyMat({ transparent: true, opacity: 0.35, depthWrite: false }) };

  // ───────── заготовки форм (единичные, растягиваются матрицей) ─────────
  const U_HI = {
    sphere: new THREE.SphereGeometry(1, 16, 12),
    sphereLo: new THREE.SphereGeometry(1, 10, 8),
    half: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 8, 1),
    box: new THREE.BoxGeometry(1, 1, 1),
    torus: new THREE.TorusGeometry(1, 0.12, 6, 20),
    thin: new THREE.TorusGeometry(1, 0.05, 5, 22),
    cone: new THREE.ConeGeometry(1, 1, 10),
    disc: new THREE.CircleGeometry(1, 12),
  };
  for (const [k, a] of [["lidU", 1.22], ["lidD", 1.02]]) U_HI[k] = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, a);
  U_HI.lash = new THREE.SphereGeometry(1, 16, 2, 0, Math.PI * 2, 1.13, 0.15);
  // дальняя версия: те же формы, но в 4–6 раз меньше треугольников
  const U_LO = {
    sphere: new THREE.SphereGeometry(1, 8, 6),
    sphereLo: new THREE.SphereGeometry(1, 6, 4),
    half: new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 7, 1),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 5, 1),
    box: U_HI.box,
    torus: new THREE.TorusGeometry(1, 0.12, 3, 10),
    thin: new THREE.TorusGeometry(1, 0.05, 3, 10),
    cone: new THREE.ConeGeometry(1, 1, 6),
    disc: new THREE.CircleGeometry(1, 6),
  };
  // совсем вдали: силуэт
  const U_FAR = {
    sphere: new THREE.SphereGeometry(1, 6, 4), sphereLo: new THREE.SphereGeometry(1, 4, 3),
    half: new THREE.SphereGeometry(1, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2), cyl: new THREE.CylinderGeometry(1, 1, 1, 5, 1), cylLo: new THREE.CylinderGeometry(1, 1, 1, 4, 1),
    box: U_HI.box, torus: new THREE.TorusGeometry(1, 0.12, 3, 6), thin: new THREE.TorusGeometry(1, 0.05, 3, 6), cone: new THREE.ConeGeometry(1, 1, 5), disc: new THREE.CircleGeometry(1, 5),
  };
  let U = U_HI, LO = 0;
  // гладкая конечность: усечённый конус со скруглёнными торцами, длина 1 вниз от нуля
  const limbCache = new Map();
  function limb(r0, r1) {
    const k = r0.toFixed(3) + ":" + r1.toFixed(3) + ":" + LO;
    let g = limbCache.get(k);
    if (g) return g;
    const pts = [];
    const N = LO === 2 ? 1 : LO ? 2 : 5, M = LO === 2 ? 1 : LO ? 3 : 6;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r0, Math.cos(a) * r0 * 0.6)); }
    for (let i = 1; i < M; i++) { const t = i / M; pts.push(new THREE.Vector2(r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * (r0 * 0.08), -t)); }
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -1 - Math.sin(a) * r1 * 0.6)); }
    pts.reverse();
    g = new THREE.LatheGeometry(pts, LO === 2 ? 4 : LO ? 7 : 14);
    limbCache.set(k, g);
    return g;
  }
  // ───────── лепка: поверхности по сетке ─────────
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const gs = (x, w) => Math.exp(-(x / w) * (x / w));
  const spow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
  // сетка по двум спискам параметров; лицевую сторону выбираем сами, по центру тяжести
  function grid(us, vs, fn, ctr = [0, 0, 0], inward = false) {
    const P = [], I = [], nu = us.length, nv = vs.length;
    for (const v of vs) for (const u of us) P.push(...fn(u, v));
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; I.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    let out = 0; const N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) out += N[i] * (P[i] - ctr[0]) + N[i + 1] * (P[i + 1] - ctr[1]) + N[i + 2] * (P[i + 2] - ctr[2]);
    if (out < 0 !== inward) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); g.computeVertexNormals(); }
    // шов сзади: сглаживаем нормали первого и последнего столбца
    for (let j = 0; j < nv; j++) { const a = j * nu * 3, b = (j * nu + nu - 1) * 3; if (Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) < 1e-5) for (let k = 0; k < 3; k++) { const m = (N[a + k] + N[b + k]) / 2; N[a + k] = N[b + k] = m; } }
    return g;
  }
  const geoCache = new Map();
  const cached = (key, make) => { let g = geoCache.get(key); if (!g) { g = make(); g.userData.shared = true; geoCache.set(key, g); } return g; };
  const mirror = (half) => [...half.slice(1).reverse().map((x) => -x), ...half];

  // череп: a — вокруг (0 — лицо), y — высота от центра головы
  const HH = 0.122;
  function skull(a, y, f) {
    const se = Math.max(-1, Math.min(1, y / HH)), ce = Math.sqrt(Math.max(0, 1 - se * se)), low = y < 0, sa = Math.sin(a), ca = Math.cos(a);
    const w = 0.079 * (f ? 0.96 : 1) * Math.pow(ce, low ? (f ? 0.74 : 0.62) : 0.9) * (1 - (f ? 0.2 : 0.12) * sm(-0.02, -0.112, y));
    const fr = 0.096 * Math.pow(ce, low ? 0.46 : 0.82), bk = 0.102 * Math.pow(ce, 0.88) * (1 - 0.42 * sm(0.0, -0.1, y));
    return [w * spow(sa, 0.94), y, ca > 0 ? -fr * Math.pow(ca, 0.78) : bk * Math.pow(-ca, 0.9)];
  }
  function face(a, y, f) {
    const p = skull(a, y, f), ca = Math.cos(a);
    if (ca <= 0) return p;
    const x = Math.abs(p[0]), k = sm(0.0, 0.4, ca), ns = f ? 0.84 : 1;
    let d = 0;
    // нос: спинка, кончик, крылья
    const nh = y > -0.031 ? 0.0255 + (0.0035 - 0.0255) * clamp01((y + 0.031) / 0.049) : 0.0255 * (1 - sm(-0.031, -0.0445, y));
    d += nh * ns * gs(x, 0.0060 + 0.0042 * sm(0.015, -0.032, y)) * sm(0.03, 0.012, y);
    d += 0.0085 * ns * gs(x - 0.0122, 0.0050) * gs(y + 0.0365, 0.0062);
    // глазницы, надбровье, скулы, впадина щеки
    d -= 0.0105 * gs(x - 0.0305, 0.0165) * gs(y - 0.008, 0.0115);
    d += (f ? 0.0020 : 0.0042) * gs(y - 0.030, 0.0075) * sm(0.064, 0.04, x);
    d += 0.0055 * gs(x - 0.047, 0.016) * gs(y + 0.018, 0.015);
    d -= (f ? 0.0020 : 0.0036) * gs(x - 0.046, 0.013) * gs(y + 0.056, 0.016);
    // губы, подбородок, желобок
    const lp = (f ? 1.2 : 1) * sm(0.027, 0.012, x);
    d += 0.0062 * lp * gs(y + 0.0605, 0.0042) + 0.0076 * lp * gs(y + 0.0720, 0.0050) - 0.0030 * lp * gs(y + 0.0660, 0.0016);
    d -= 0.0022 * gs(x, 0.0032) * gs(y + 0.0525, 0.005);
    d -= 0.0034 * gs(x, 0.018) * gs(y + 0.0830, 0.0050);
    d += (f ? 0.0110 : 0.0150) * gs(x, 0.019) * gs(y + 0.1010, 0.0140);
    d += (f ? 0.0 : 0.004) * gs(x - 0.050, 0.02) * gs(y + 0.082, 0.018);
    p[2] -= d * k;
    return p;
  }
  const FY = [-0.122, -0.1195, -0.114, -0.108, -0.101, -0.094, -0.088, -0.083, -0.079, -0.075, -0.071, -0.068, -0.0655, -0.063, -0.06, -0.056, -0.051, -0.046, -0.0425, -0.039, -0.035, -0.03, -0.024, -0.017, -0.01, -0.003, 0.003, 0.009, 0.015, 0.021, 0.028, 0.036, 0.046, 0.058, 0.072, 0.087, 0.101, 0.112, 0.1195, 0.122];
  const FA = [0, 0.045, 0.09, 0.14, 0.19, 0.25, 0.31, 0.37, 0.44, 0.52, 0.62, 0.75, 0.92, 1.12, 1.35, 1.6, 1.9, 2.3, 2.7, Math.PI];
  const headGeo = (f) => cached("head" + f + LO, () => LO === 2 ? grid(mirror([0, 0.8, 1.6, 2.4, Math.PI]), [-0.122, -0.09, -0.03, 0.05, 0.1, 0.122], (a, y) => skull(a, y, f))
    : LO ? grid(mirror([0, 0.12, 0.36, 0.75, 1.3, 2.1, Math.PI]), [-0.122, -0.112, -0.095, -0.075, -0.06, -0.044, -0.033, -0.01, 0.012, 0.032, 0.07, 0.108, 0.122], (a, y) => face(a, y, f))
      : grid(mirror(FA), FY, (a, y) => face(a, y, f)));

  // волосы: шапка от линии роста до макушки, у длинных ещё полотно вниз
  const HL = [[0, 0.079], [0.5, 0.081], [0.8, 0.067], [1.0, 0.05], [1.14, 0.028], [1.24, -0.004], [1.38, -0.006], [1.5, 0.016], [1.75, 0.014], [1.95, -0.02], [2.3, -0.056], [Math.PI, -0.074]];
  const hairline = (a, f) => { a = Math.abs(a); for (let i = 1; i < HL.length; i++) if (a <= HL[i][0]) { const [x0, y0] = HL[i - 1], [x1, y1] = HL[i], y = y0 + (y1 - y0) * sm(x0, x1, a); return f && a > 1.1 && a < 1.5 ? Math.max(y, 0.012) : y; } return -0.074; };
  function hairGeo(style, f, hat) {
    return cached("hair" + style + f + hat + LO, () => {
      const na = LO === 2 ? 8 : LO ? 14 : 52, nt = LO === 2 ? 3 : LO ? 5 : 12;
      const us = Array.from({ length: na + 1 }, (_, i) => -Math.PI + (i / na) * Math.PI * 2), ts = Array.from({ length: nt + 1 }, (_, i) => Math.pow(i / nt, 1.25));
      const jag = LO ? 0 : 1;
      return grid(us, ts, (a, t) => {
        const y0 = hairline(a, f) + jag * (Math.sin(a * 23) + Math.sin(a * 41 + 1)) * 0.0016, e0 = Math.asin(y0 / HH), e = e0 + (Math.PI / 2 - e0) * t, y = Math.sin(e) * HH, top = sm(0.02, 0.1, y);
        const p = skull(a, y, f), front = Math.max(0, Math.cos(a)), nz = Math.sin(a * 17 + e * 5) * 0.5 + Math.sin(a * 31 - e * 9) * 0.3 + Math.sin(a * 53) * 0.2;
        let th = 0.012;
        if (hat || style === "buzz") th = 0.004;
        else if (style === "short") th = 0.009 + 0.009 * top + 0.007 * front * front * top + 0.0022 * nz;
        else if (style === "side") th = 0.009 + 0.022 * top * (0.55 + 0.45 * Math.sin(a + 0.7)) + 0.008 * front * sm(0.05, 0.085, y) + 0.0018 * nz;
        else if (style === "curly") th = 0.021 + 0.013 * top + 0.007 * (Math.sin(a * 9 + e * 3) * Math.sin(e * 13) + 0.6 * Math.sin(a * 15 - e * 7));
        else if (style === "long" || style === "bob") th = 0.011 + 0.007 * top - 0.007 * gs(p[0] - 0.006, 0.006) * sm(0.03, -0.02, p[2]) * top + 0.0016 * nz;
        else if (style === "knot") th = top < 0 ? 0 : -0.006 + (0.019 + 0.0016 * Math.sin(a * 46) + 0.0012 * nz) * sm(0.035, 0.062, y) + 0.004 * front * sm(0.05, 0.085, y);
        else th = 0.0065 + 0.0014 * nz;
        th *= 0.12 + 0.88 * sm(0, 0.13, t);
        const l = Math.hypot(...p) || 1;
        return [p[0] + (p[0] / l) * th, p[1] + (p[1] / l) * th, p[2] + (p[2] / l) * th];
      });
    });
  }
  function hairFall(style, f, inner) {
    return cached("fall" + style + f + inner + LO, () => {
      const na = LO === 2 ? 5 : LO ? 10 : 40, nt = LO === 2 ? 1 : LO ? 3 : 9, a0 = 1.2;
      const us = Array.from({ length: na + 1 }, (_, i) => a0 + (i / na) * (Math.PI * 2 - a0 * 2)), ts = Array.from({ length: nt + 1 }, (_, i) => i / nt);
      return grid(us, ts, (a, t) => {
        const b = Math.min(a, Math.PI * 2 - a), back = sm(1.3, 2.3, b), len = style === "long" ? 0.215 + 0.13 * back : 0.150, y = 0.05 - t * (len + (LO ? 0 : 0.006 * Math.sin(a * 11)));
        const p = skull(a, 0.03, f), nz = (Math.sin(a * 41) * 0.5 + Math.sin(a * 73 + t * 3) * 0.35 + Math.sin(a * 19 - t * 2) * 0.6) * 0.0022 * sm(0, 0.3, t);
        const off = (inner ? 0.006 : 0.015) * sm(-0.1, 0.35, t) + nz, l = Math.hypot(p[0], p[2]) || 1, k = style === "bob" ? 1 - 0.10 * sm(0.5, 1, t) : 1 - 0.05 * sm(0.35, 0.7, t);
        return [(p[0] + (p[0] / l) * off) * k, y, (p[2] + (p[2] / l) * off) * k + (style === "long" ? 0.018 * back * sm(0.4, 1, t) : 0)];
      }, [0, -0.1, 0.02], inner);
    });
  }

  // капюшон на спине: валик вокруг шеи, сзади раскрывается мешком и обвисает складками
  const hoodGeo = (f) => cached("hood" + f + LO, () => {
    const na = LO === 2 ? 8 : LO ? 14 : 48, nt = LO === 2 ? 5 : LO ? 7 : 18;
    return grid(Array.from({ length: na + 1 }, (_, i) => -Math.PI + (i / na) * Math.PI * 2), Array.from({ length: nt + 1 }, (_, i) => (i / nt) * Math.PI * 2), (a, t) => {
      const b = sm(-0.25, 0.95, -Math.cos(a)), sx = Math.sin(a), c = Math.cos(t), s = Math.sin(t);
      const nz = LO ? 0 : (Math.sin(a * 7 + s * 2) * 0.5 + Math.sin(a * 13 - t) * 0.35) * 0.006 * b;
      const rw = 0.017 + 0.036 * b + nz, rh = (0.02 + (s < 0 ? 0.078 : 0.03) * b) * (1 + nz * 6), R = 0.072 + 0.028 * b + (f ? -0.006 : 0);
      const y = 1.462 + 0.012 * b + s * rh - 0.016 * c * b, r = R + c * rw + (s < 0 ? 0.018 * b * s : -0.012 * b * s);
      return [sx * r * (1.02 + 0.16 * b * Math.abs(sx)), y, 0.012 - Math.cos(a) * r * (0.92 + 0.12 * b)];
    }, [0, 1.46, 0.09]);
  });

  // рукав и штанина одним куском: радиус по высоте, у локтя и колена кости плавно сменяют друг друга
  const along = (K, y) => { for (let i = 1; i < K.length; i++) if (y <= K[i][0]) { const t = (y - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * t * t * (3 - 2 * t); } return K[K.length - 1][1]; };
  const LEG = [[0.105, 0.047], [0.125, 0.056], [0.2, 0.059], [0.34, 0.066], [0.46, 0.066], [0.52, 0.068], [0.66, 0.077], [0.8, 0.086], [0.93, 0.088]];
  function legPt(a, y, s, k, off = 0) {
    const r = along(LEG, y) * k, up = sm(0.62, 0.86, y), fold = LO ? 0 : 0.0045 * Math.sin(y * 62 + a * 2) * gs(y - 0.19, 0.06) + 0.003 * Math.sin(a * 3 * s + y * 44) * gs(y - 0.5, 0.07) + 0.002 * Math.sin(a * 4 + y * 23);
    const cx = s * (0.095 - 0.007 * up), rr = r + fold + off;
    return [cx + Math.sin(a) * rr * (1 - 0.1 * up), y, Math.cos(a) * rr * (1 + 0.02 * up) + 0.012 * gs(y - 0.33, 0.12) * (Math.cos(a) > 0 ? 1 : 0) - 0.004];
  }
  const legGeo = (s, k) => cached("leg" + s + k.toFixed(2) + LO, () => {
    const na = LO === 2 ? 5 : LO ? 8 : 24, ys = LO === 2 ? [0.105, 0.34, 0.5, 0.93] : LO ? [0.105, 0.2, 0.34, 0.46, 0.54, 0.7, 0.93] : Array.from({ length: 34 }, (_, i) => 0.105 + (i / 33) * 0.825);
    return grid(Array.from({ length: na + 1 }, (_, i) => (i / na) * Math.PI * 2), ys, (a, y) => legPt(a, y, s, k), [s * 0.095, 0.5, 0]);
  });
  // полоса вдоль штанины
  const trimGeo = (s, k, a0, w) => cached("trim" + s + k.toFixed(2) + a0 + LO, () => grid([0, 0.5, 1], LO ? [0.125, 0.3, 0.5, 0.7, 0.93] : Array.from({ length: 30 }, (_, i) => 0.125 + (i / 29) * 0.8), (u, y) => legPt(s * (Math.PI / 2 - a0) + s * ((u - 0.5) * w) / along(LEG, y), y, s, k, LO ? 0.005 : 0.0016), [s * 0.095, 0.5, 0]));
  const ARM = [[0, 0.060], [0.08, 0.058], [0.2, 0.050], [0.29, 0.049], [0.38, 0.047], [0.46, 0.041], [0.5, 0.043], [0.518, 0.041], [0.532, 0.032]];
  // форма голой руки: дельта, бицепс, локоть, мышцы предплечья, запястье
  const BARE = [[0, 1], [0.1, 0.98], [0.17, 0.94], [0.255, 0.80], [0.29, 0.79], [0.33, 0.86], [0.38, 0.82], [0.48, 0.70], [0.532, 0.86]];
  const bareGeo = (s, sh, k) => cached("bare" + s + sh + k.toFixed(2) + LO, () => {
    const na = LO === 2 ? 5 : LO ? 8 : 18, D = LO === 2 ? [0.05, 0.29, 0.53] : LO ? [0.05, 0.17, 0.29, 0.38, 0.53] : Array.from({ length: 20 }, (_, i) => 0.05 + (i / 19) * 0.482);
    return grid(Array.from({ length: na + 1 }, (_, i) => (i / na) * Math.PI * 2), D, (a, d) => { const q = armPt(a, 0, d, s, sh, k * along(BARE, d), 0, true); q[2] += 0.004 * gs(d - 0.34, 0.06) - 0.003 * gs(d - 0.29, 0.02); return q; }, [s * sh, 1.15, 0]);
  });
  const teeGeo = (s, sh, k) => cached("tee" + s + sh + k.toFixed(2) + LO, () => {
    const na = LO === 2 ? 5 : LO ? 8 : 20, L = 0.185, D = LO ? [0.02, L] : [0.02, 0.05, 0.08, 0.11, 0.14, 0.165, L - 0.004, L], N = LO === 2 ? 1 : LO ? 2 : 6, vs = [];
    for (let i = 0; i <= N; i++) vs.push([Math.PI / 2 - (i / N) * Math.PI / 2, 0]); for (const d of D) vs.push([0, d]); if (!LO) vs.push([0, L - 0.012, 1]);
    return grid(Array.from({ length: na + 1 }, (_, i) => (i / na) * Math.PI * 2), vs, (a, v) => { const w = LO ? 0 : 0.0022 * Math.sin(a * 3 + v[1] * 40) * sm(0.05, 0.12, v[1]); return armPt(a, v[0], v[1] + (v[1] > 0.1 ? 0.012 * Math.sin(a) * s * sm(0.1, L, v[1]) : 0), s, sh, k, v[2] ? -0.012 : 0.009 * sm(0.04, L, v[1]) + w, true); }, [s * sh, 1.3, 0]);
  });
  const armGeo = (s, sh, k) => cached("arm" + s + sh + k.toFixed(2) + LO, () => {
    const na = LO === 2 ? 5 : LO ? 8 : 20, D = LO === 2 ? [0.02, 0.29, 0.53] : LO ? [0.02, 0.12, 0.24, 0.33, 0.45, 0.53] : Array.from({ length: 24 }, (_, i) => 0.02 + (i / 23) * 0.512), N = LO === 2 ? 1 : LO ? 2 : 6, vs = [];
    for (let i = 0; i <= N; i++) vs.push([Math.PI / 2 - (i / N) * Math.PI / 2, 0]); for (const d of D) vs.push([0, d]);
    return grid(Array.from({ length: na + 1 }, (_, i) => (i / na) * Math.PI * 2), vs, (a, v) => armPt(a, v[0], v[1], s, sh, k), [s * sh, 1.15, 0]);
  });
  function armPt(a, ph, d, s, sh, k, off = 0, bare = false) {
    const fold = LO || bare ? 0 : 0.003 * Math.sin(d * 70 + a * 2) * gs(d - 0.29, 0.06) + 0.0035 * Math.sin(d * 95 - a) * gs(d - 0.45, 0.05), r = Math.max(0.0001, (along(ARM, d) * k + fold + off) * Math.cos(ph)), cx = s * sh * (0.955 + 0.05 * sm(0, 0.25, d));
    return [cx + Math.sin(a) * r, 1.38 + Math.sin(ph) * 0.0516 * k - d, Math.cos(a) * r * 1.06];
  }

  // рукав с круглым плечом: ось вниз, ноль в центре плеча
  const sleeve = (r0, r1, len) => cached("slv" + r0.toFixed(3) + r1.toFixed(3) + len + LO, () => {
    const N = LO === 2 ? 2 : LO ? 3 : 7, M = LO === 2 ? 1 : LO ? 3 : 7, pts = [new THREE.Vector2(r1 * 0.55, -len - 0.004), new THREE.Vector2(r1, -len)];
    for (let i = 1; i < M; i++) { const t = i / M; pts.push(new THREE.Vector2(r1 + (r0 - r1) * Math.pow(t, 0.8) + Math.sin(t * Math.PI) * r0 * 0.05, -len * (1 - t))); }
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r0), Math.sin(a) * r0 * 0.86)); }
    return new THREE.LatheGeometry(pts, LO === 2 ? 5 : LO ? 8 : 18);
  });

  // туловище: ширина и глубина по высоте (спереди и сзади разные), плечи покатые
  const TM = [[0.862, 0.02, 0.02, 0.02], [0.875, 0.140, 0.084, 0.094], [0.895, 0.158, 0.098, 0.110], [0.92, 0.162, 0.102, 0.115], [0.97, 0.156, 0.100, 0.108], [0.99, 0.152, 0.098, 0.102], [1.03, 0.145, 0.097, 0.096], [1.1, 0.147, 0.099, 0.09], [1.18, 0.159, 0.106, 0.098], [1.26, 0.172, 0.114, 0.107], [1.33, 0.178, 0.116, 0.111], [1.385, 0.181, 0.107, 0.107], [1.42, 0.172, 0.092, 0.099], [1.445, 0.146, 0.078, 0.09], [1.465, 0.113, 0.067, 0.079], [1.476, 0.088, 0.06, 0.07], [1.5, 0.061, 0.053, 0.058], [1.53, 0.054, 0.05, 0.053]];
  const TF = [[0.862, 0.02, 0.02, 0.02], [0.875, 0.144, 0.08, 0.096], [0.895, 0.163, 0.094, 0.114], [0.92, 0.167, 0.097, 0.120], [0.97, 0.160, 0.095, 0.113], [0.99, 0.152, 0.093, 0.106], [1.03, 0.138, 0.089, 0.093], [1.1, 0.125, 0.085, 0.083], [1.18, 0.133, 0.095, 0.086], [1.26, 0.146, 0.112, 0.093], [1.33, 0.150, 0.108, 0.096], [1.385, 0.153, 0.092, 0.094], [1.42, 0.146, 0.08, 0.088], [1.445, 0.125, 0.068, 0.08], [1.465, 0.104, 0.06, 0.07], [1.476, 0.076, 0.054, 0.062], [1.5, 0.053, 0.048, 0.052], [1.53, 0.046, 0.045, 0.047]];
  const profile = (f, y) => { const P = f ? TF : TM; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i].map((v, k) => P[i - 1][k] + (v - P[i - 1][k]) * t); } return P[P.length - 1]; };
  // крой: 1 — пуховик, 2 — худи (свободнее, напуск над резинкой)
  function torsoPt(a, y, f, puff) {
    const [, w, df, db] = profile(f, y), k = puff === 2 ? (y > 0.985 && y < 1.47 ? 1 + 0.075 * sm(0.985, 1.02, y) * sm(1.47, 1.41, y) + 0.075 * gs(y - 1.035, 0.035) + (LO ? 0 : 0.016 * Math.sin(a * 5 + y * 46) * gs(y - 1.07, 0.09)) : 1) : puff && y > 0.98 && y < 1.46 ? 1.14 + 0.035 * Math.abs(Math.sin((y - 0.98) * Math.PI / 0.095)) : 1, sx = Math.sin(a), cz = Math.cos(a);
    const x = w * k * spow(sx, 0.86);
    let z = cz > 0 ? -df * k * Math.pow(cz, 0.8) : db * k * Math.pow(-cz, 0.84);
    if (cz > 0) z -= (f ? 0.016 * gs(Math.abs(x) - 0.066, 0.045) * gs(y - 1.275, 0.05) : 0.006 * gs(Math.abs(x) - 0.075, 0.06) * gs(y - 1.32, 0.06)) * cz;
    else z -= 0.010 * gs(x, 0.022) * sm(0.95, 1.05, y) * sm(1.45, 1.35, y);
    return [x, y, z];
  }
  function torsoGeo(f, puff) {
    return cached("torso" + f + puff + LO, () => {
      const na = LO === 2 ? 8 : LO ? 12 : puff === 2 ? 40 : 30, P = f ? TF : TM;
      let ys = P.map((r) => r[0]);
      if (LO === 2) ys = [0.862, 0.895, 0.99, 1.1, 1.33, 1.42, 1.476, 1.53];
      else if (!LO) { const q = []; ys.forEach((y, i) => { if (i && y - ys[i - 1] > 0.03) { const n = puff === 1 ? 3 : 2; for (let k = 1; k < n; k++) q.push(ys[i - 1] + ((y - ys[i - 1]) * k) / n); } q.push(y); }); ys = q; }
      return grid(Array.from({ length: na + 1 }, (_, i) => -Math.PI + (i / na) * Math.PI * 2), ys, (a, y) => torsoPt(a, y, f, puff), [0, 1.2, 0]);
    });
  }
  // обувь и подошва: сечения вдоль стопы [z, полуширина, низ, верх]
  function loft(key, S) {
    return cached("loft" + key + LO, () => {
      const n = LO === 2 ? 5 : LO ? 7 : 14, us = Array.from({ length: n + 1 }, (_, i) => (i / n) * Math.PI * 2);
      const L = LO ? S.filter((_, i) => i % 2 === 0 || i === S.length - 1) : S, A = L[0], Z = L[L.length - 1];
      return grid(us, [[A[0], 0, (A[2] + A[3]) / 2, (A[2] + A[3]) / 2], ...L, [Z[0], 0, (Z[2] + Z[3]) / 2, (Z[2] + Z[3]) / 2]], (u, [z, w, y0, y1]) => [w * spow(Math.cos(u), 0.62), (y0 + y1) / 2 + ((y1 - y0) / 2) * spow(Math.sin(u), 0.62), z], [0, 0.045, -0.04]);
    });
  }
  const UPPER = [[0.088, 0.024, 0.02, 0.07], [0.078, 0.034, 0.018, 0.098], [0.05, 0.039, 0.018, 0.112], [0.015, 0.041, 0.018, 0.108], [-0.025, 0.043, 0.018, 0.088], [-0.065, 0.047, 0.018, 0.07], [-0.105, 0.047, 0.018, 0.057], [-0.138, 0.04, 0.018, 0.048], [-0.16, 0.026, 0.02, 0.04], [-0.17, 0.012, 0.022, 0.032]];
  const SOLE = [[0.094, 0.026, 0, 0.032], [0.082, 0.037, 0, 0.032], [0.04, 0.042, 0, 0.03], [0, 0.043, 0, 0.028], [-0.05, 0.048, 0, 0.026], [-0.1, 0.051, 0, 0.025], [-0.14, 0.044, 0, 0.026], [-0.166, 0.028, 0.004, 0.028], [-0.178, 0.012, 0.01, 0.028]];

  // ───────── сборщик ─────────
  // кости по порядку: имя, родитель, где сустав в позе покоя (sh — ширина плеч)
  const BONES = (sh) => [
    ["hips", -1, [0, 0.95, 0]], ["spine", 0, [0, 1.07, 0]], ["chest", 1, [0, 1.27, 0]], ["neck", 2, [0, 1.49, 0]], ["head", 3, [0, 1.552, 0]],
    ["armL", 2, [-sh, 1.42, 0]], ["foreL", 5, [-sh, 1.13, 0]], ["handL", 6, [-sh, 0.87, 0]],
    ["armR", 2, [sh, 1.42, 0]], ["foreR", 8, [sh, 1.13, 0]], ["handR", 9, [sh, 0.87, 0]],
    ["legL", 0, [-0.095, 0.91, 0]], ["shinL", 11, [-0.095, 0.5, 0]], ["footL", 12, [-0.095, 0.11, 0]],
    ["legR", 0, [0.095, 0.91, 0]], ["shinR", 14, [0.095, 0.5, 0]], ["footR", 15, [0.095, 0.11, 0]],
    // пальцы: костяшки и второй сустав, чтобы держать рукоятку
    ["fingL", 7, [-sh, 0.798, 0]], ["tipL", 17, [-sh, 0.757, 0]], ["fingR", 10, [sh, 0.798, 0]], ["tipR", 19, [sh, 0.757, 0]],
  ];
  const BI = Object.fromEntries(BONES(0.186).map((b, i) => [b[0], i]));

  function Builder() {
    const B = { pos: [], nor: [], col: [], lay: [], slot: [], si: [], sw: [], ix: [] };
    const m = new M4(), nm = new THREE.Matrix3(), v = new V3(), n = new V3(), c = new THREE.Color();
    const st = { fab: LAY.jersey, code: 0 };
    // part(geo, матрица, цвет, что это, кость или функция (y) → [кость, кость2, вес2]); «cloth» берёт текущую ткань st.fab
    function part(geo, mat, color, layer, bone) {
      c.set(color);
      const lay = layer === "cloth" ? st.fab : layer === "skin" ? LAY.skin + st.code / 256 : LAY[layer], slot = color.slot || 0;
      nm.getNormalMatrix(mat);
      const flip = mat.determinant() < 0;
      const P = geo.attributes.position, N = geo.attributes.normal, idx = geo.index, map = new Map();
      const count = idx ? idx.count : P.count, ids = [];
      for (let k = 0; k < count; k++) {
        const i = idx ? idx.getX(k) : k;
        let q = map.get(i);
        if (q === undefined) {
          q = B.lay.length; map.set(i, q);
          v.fromBufferAttribute(P, i).applyMatrix4(mat);
          n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          B.pos.push(v.x, v.y, v.z); B.nor.push(n.x, n.y, n.z);
          B.col.push(c.r, c.g, c.b); B.lay.push(lay); B.slot.push(slot);
          if (typeof bone === "function") { const [b0, b1, w] = bone(v); B.si.push(b0, b1, 0, 0); B.sw.push(1 - w, w, 0, 0); }
          else { B.si.push(bone, 0, 0, 0); B.sw.push(1, 0, 0, 0); }
        }
        ids.push(q);
      }
      for (let k = 0; k < ids.length; k += 3) if (flip) B.ix.push(ids[k], ids[k + 2], ids[k + 1]); else B.ix.push(ids[k], ids[k + 1], ids[k + 2]);
    }
    function build(ghost) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3));
      g.setAttribute("aLay", new THREE.Float32BufferAttribute(B.lay, 1));
      g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(B.si, 4));
      g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(B.sw, 4));
      g.setIndex(B.ix);
      g.computeBoundingSphere();
      return { geo: g, mats: (ghost ? ghostMats : MATS).body };
    }
    // для толпы: всё в одном vec4 — ткань, чей цвет, кости, вес
    function buildPup(f) {
      const g = new THREE.InstancedBufferGeometry(), V = [];
      for (let i = 0; i < B.lay.length; i++) V.push(B.lay[i], B.slot[i] + (f ? 10 : 0), B.si[i * 4] + 32 * B.si[i * 4 + 1], B.sw[i * 4 + 1]);
      g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3));
      g.setAttribute("aV", new THREE.Float32BufferAttribute(V, 4));
      g.setIndex(B.ix);
      return g;
    }
    return { part, build, buildPup, st };
  }
  const T = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
  const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); c.slot = hex.slot; return c; };
  const mix = (a, b, t) => { const c = new THREE.Color(a).lerp(new THREE.Color(b), t); c.slot = a.slot; return c; };

  // ───────── человек ─────────
  function make(o) {
    U = U_HI; LO = 0;
    const hi = assemble(o);
    U = U_LO; LO = 1;
    const lo = assemble(o);
    U = U_HI; LO = 0;
    return rig(o, hi, lo);
  }
  function assemble(o) {
    const f = !!o.female;
    const skin = o.skin || "#d9a882";
    const top = o.top || "#5a5f6a", pants = o.pants || "#2b2e36", shoes = o.shoes || "#17181b";
    const look = o.look || (o.cop ? "uniform" : "hoodie");
    const hair = o.hair || "#2a1a10";
    const bld = Builder();
    // пол, борода и светлота волос — шейдеру лица
    { const h0 = new THREE.Color(hair), lum = hair.slot ? 0.35 : Math.sqrt(h0.r * 0.3 + h0.g * 0.6 + h0.b * 0.1); bld.st.code = (f ? 1 : 0) + (o.beard ? 2 : 0) + 4 * Math.min(31, Math.round(lum * 31)); }
    const F = (name) => { bld.st.fab = LAY[name]; };
    // из чего сшито: по фасону и цвету
    const hsl = {}; new THREE.Color(pants).getHSL(hsl);
    const rich = Math.abs(Math.round((new THREE.Color(top).getHex() * 7) % 10));
    const topF = o.topFab || { hoodie: "fleece", tee: "jersey", jacket: rich < 3 ? "leather" : rich < 5 ? "denim" : "nylon", uniform: "nylon", coat: rich < 2 ? "teddy" : "wool", puffer: "nylon", suit: "wool" }[look] || "jersey";
    const pantsF = o.pantsFab || (look === "suit" || o.cop || look === "coat" ? "wool" : (hsl.h > 0.5 && hsl.h < 0.75 && hsl.s > 0.05) || hsl.l < 0.12 ? "denim" : o.shorts ? "nylon" : "jersey");
    // вдали мелочь (глаза, пуговицы, шнурки) не видна: не строим
    const sc3 = new V3();
    const p = LO ? (geo, mat, ...rest) => { sc3.setFromMatrixScale(mat); if (Math.max(sc3.x, sc3.y, sc3.z) < (LO === 2 ? 0.06 : 0.03) && (LO === 2 || geo !== U.box)) return; bld.part(geo, mat, ...rest); } : bld.part;
    const sh = f ? 0.158 : 0.186; // ширина плеч
    // ─ туловище: кости по высоте с плавным переходом
    const torsoBone = (vv) => {
      const y = vv.y, ox = Math.abs(vv.x) / sh;
      // край плеча идёт за рукой, как вшитый рукав
      if (y > 1.33 && y < 1.46 && ox > 0.66) return [BI.chest, vv.x < 0 ? BI.armL : BI.armR, 0.5 * sm(0.66, 1.0, ox) * sm(1.33, 1.39, y)];
      if (y < 1.0) return [BI.hips, BI.spine, Math.max(0, (y - 0.95) / 0.05)];
      if (y < 1.16) return [BI.spine, BI.chest, Math.max(0, (y - 1.1) / 0.06)];
      if (y < 1.47) return [BI.chest, BI.neck, Math.max(0, (y - 1.44) / 0.03)];
      return [BI.neck, BI.neck, 0];
    };
    const puff = look === "puffer" ? 1 : look === "hoodie" ? 2 : 0;
    const tg = torsoGeo(f, puff);
    // верх тела цвета кофты, низ — брюк, у шеи кожа
    {
      const P2 = tg.attributes.position;
      const cols = [];
      for (let i = 0; i < P2.count; i++) {
        const y = P2.getY(i);
        cols.push(y > 1.475 ? "skin" : y < 0.99 && look !== "coat" ? "pants" : "top");
      }
      // делим лате на три цветовые части по треугольникам
      const idx = tg.index;
      const groupsC = { skin: [], pants: [], top: [] };
      for (let k = 0; k < idx.count; k += 3) {
        const a = idx.getX(k), b = idx.getX(k + 1), d = idx.getX(k + 2);
        // по полосе между кольцами, а не по вершинам: так граница ровная, без зубцов
        const ys = [P2.getY(a), P2.getY(b), P2.getY(d)];
        const ym = (Math.min(...ys) + Math.max(...ys)) / 2;
        const kind = ym > 1.475 ? "skin" : ym < 0.99 && look !== "coat" ? "pants" : "top";
        groupsC[kind].push(a, b, d);
      }
      for (const kind of ["top", "pants", "skin"]) {
        F(kind === "pants" ? pantsF : topF);
        if (!groupsC[kind].length) continue;
        const g2 = tg.clone(); g2.setIndex(groupsC[kind]);
        p(g2, new M4(), kind === "top" ? top : kind === "pants" ? pants : skin, kind === "skin" ? "skin" : "cloth", torsoBone);
      }
    }
    // ─ шея и голова
    p(limb(f ? 0.045 : 0.054, f ? 0.048 : 0.058), T(0, 1.578, 0.012, 1, 0.11, 1), skin, "skin", (vv) => (vv.y > 1.533 ? [BI.head, BI.neck, 0.4] : [BI.neck, BI.neck, 0]));
    // скат от шеи к плечам
    if (look === "tee") p(cached("trap" + f + LO, () => grid(Array.from({ length: (LO ? 8 : 20) + 1 }, (_, i) => -Math.PI + (i / (LO ? 8 : 20)) * Math.PI * 2), LO ? [0, 1] : [0, 0.25, 0.5, 0.75, 1], (a, t) => { const e = t * t, r = 0.05 + 0.034 * e; return [Math.sin(a) * r * (f ? 0.86 : 1) * (1 + 0.28 * e), 1.532 - 0.066 * t, 0.014 - Math.cos(a) * r * (0.98 - 0.22 * e) * (f ? 0.9 : 1)]; }, [0, 1.4, 0])), new M4(), skin, "skin", BI.neck);
    const hy = 1.637;
    p(headGeo(f), T(0, hy, 0, 1, 1, 1), skin, "skin", BI.head);
    // уши: раковина и углубление
    for (const s of [-1, 1]) {
      p(U.sphereLo, T(s * 0.079, hy - 0.004, 0.010, 0.0085, 0.030, 0.018, 0.12, s * -0.35, s * 0.1), skin, "skin", BI.head);
      if (!LO) { p(U.torus, T(s * 0.084, hy + 0.002, 0.012, 0.0145, 0.022, 0.03, 0, Math.PI / 2 + s * 0.35, 0), skin, "skin", BI.head); p(U.sphereLo, T(s * 0.0835, hy - 0.004, 0.008, 0.004, 0.013, 0.008), shade(skin, 0.55), "skin", BI.head); }
    }
    // глаза: яблоко, веки, ресницы. Радужку и зрачок рисует шейдер
    const iris = o.eyes || "#4a3322";
    if (!LO) for (const s of [-1, 1]) {
      const ex = s * 0.0305, ey = hy + 0.007, ez = -0.0762;
      p(U.sphere, T(ex, ey, ez, 0.0118, 0.0118, 0.0118), iris, "eye", BI.head);
      p(U.lidU, T(ex, ey, ez, 0.0133, 0.0133, 0.0133, f ? -0.02 : -0.13, 0, s * -0.06), shade(skin, 0.9), "skin", BI.head);
      p(U.lidD, T(ex, ey, ez, 0.0130, -0.0130, 0.0130, 0.05), shade(skin, 0.93), "skin", BI.head);
      p(U.lash, T(ex, ey, ez, f ? 0.0142 : 0.0136, f ? 0.0142 : 0.0136, f ? 0.0142 : 0.0136, f ? -0.02 : -0.13, 0, s * -0.06), "#120c09", "hair", BI.head);
    }
    // волосы
    F("hair");
    const style = o.hairStyle || (f ? ["long", "bun", "bob", "pony"][(o.seed || 0) % 4] : ["short", "buzz", "side", "curly", "bald"][(o.seed || 0) % 5]);
    const hat = o.cop ? "cop" : o.hat || "none";
    if (style !== "bald") {
      const H0 = T(0, hy, 0, 1, 1, 1), hs = shade(hair, 1);
      if (style === "knot" && hat === "none") p(hairGeo("buzz", f, false), H0, mix(shade(hair, 0.62), skin, 0.2), "cloth", BI.head);
      p(hairGeo(style, f, hat !== "none"), H0, hs, "cloth", BI.head);
      if (style === "long" || style === "bob") {
        const hb = (vv) => { const w = style === "long" ? sm(1.53, 1.43, vv.y) : 0; return [BI.head, BI.chest, w]; };
        p(hairFall(style, f, false), H0, hs, "cloth", hb);
        if (LO < 2) p(hairFall(style, f, true), H0, shade(hair, 0.6), "cloth", hb);
      }
      if (style === "knot" && hat === "none") { p(U.sphere, T(0, hy + 0.118, 0.066, 0.03, 0.027, 0.03, -0.5), hs, "cloth", BI.head); if (!LO) { p(U.torus, T(0, hy + 0.121, 0.069, 0.024, 0.02, 0.35, -0.9, 0.3), shade(hair, 0.8), "cloth", BI.head); p(U.torus, T(0, hy + 0.107, 0.055, 0.017, 0.017, 0.12, -0.75), "#0c0c0e", "cloth", BI.head); p(U.sphere, T(0.012, hy + 0.135, 0.082, 0.012, 0.014, 0.012, 0.4, 0, 0.6), hs, "cloth", BI.head); } }
      if (style === "bun") { p(U.sphere, T(0, hy + 0.075, 0.098, 0.042, 0.038, 0.036), hs, "cloth", BI.head); p(U.torus, T(0, hy + 0.062, 0.082, 0.03, 0.03, 0.06, -0.7), shade(hair, 0.7), "cloth", BI.head); }
      if (style === "pony") { p(U.torus, T(0, hy + 0.045, 0.108, 0.018, 0.018, 0.09, -0.5), "#1b1b1f", "cloth", BI.head); p(limb(0.026, 0.012), T(0, hy + 0.05, 0.118, 1, 0.24, 0.85, -0.28), hs, "cloth", BI.head); }
    }
    // ─ головные уборы
    F(hat === "beanie" ? "knit" : hat === "cop" ? "wool" : "denim");
    if (hat === "cop") {
      p(U.cyl, T(0, hy + 0.085, 0.006, 0.09, 0.06, 0.108), "#16213f", "cloth", BI.head);
      p(U.sphere, T(0, hy + 0.13, -0.004, 0.128, 0.03, 0.142, 0.06), "#16213f", "cloth", BI.head);
      p(U.sphere, T(0, hy + 0.058, -0.105, 0.078, 0.007, 0.05, -0.32), "#0c1226", "shiny", BI.head);
      p(U.disc, T(0, hy + 0.092, -0.112, 0.018, 0.02, 1, 0, Math.PI), "#e8c25a", "shiny", BI.head);
    } else if (hat === "beanie") {
      p(U.half, T(0, hy + 0.045, 0.006, 0.092, 0.105, 0.112, 0.12), o.hatColor || "#1c1d21", "cloth", BI.head);
      p(U.torus, T(0, hy + 0.05, 0.006, 0.09, 0.109, 0.2, Math.PI / 2 + 0.12), shade(o.hatColor || "#1c1d21", 0.85), "cloth", BI.head);
    } else if (hat === "cap") {
      p(U.half, T(0, hy + 0.044, 0.006, 0.091, 0.092, 0.111, 0.08), o.hatColor, "cloth", BI.head);
      p(U.sphere, T(0, hy + 0.05, -0.12, 0.072, 0.0065, 0.072, -0.16), shade(o.hatColor, 0.9), "cloth", BI.head);
      p(U.sphereLo, T(0, hy + 0.136, 0.008, 0.01, 0.006, 0.01), shade(o.hatColor, 0.8), "cloth", BI.head);
    } else if (hat === "bucket") {
      p(U.cyl, T(0, hy + 0.09, 0.004, 0.094, 0.08, 0.112), o.hatColor, "cloth", BI.head);
      p(U.cyl, T(0, hy + 0.05, 0.002, 0.148, 0.01, 0.162), shade(o.hatColor, 0.92), "cloth", BI.head);
    }
    if (o.glasses || o.shades) {
      const gl = o.glasses === "specs" ? "#c9a227" : "#0b0c0e";
      const lens = o.glasses === "specs" ? "#aac4d8" : "#0b0c0e", rx = 0.0225, ry = o.glasses === "specs" ? 0.0185 : 0.0175;
      for (const s of [-1, 1]) {
        p(U.sphere, T(s * 0.0315, hy + 0.006, -0.099, rx, ry, 0.0035, 0, s * 0.16), lens, "shiny", BI.head);
        p(U.thin, T(s * 0.0315, hy + 0.006, -0.099, rx, ry, 0.04, 0, s * 0.16), gl, "shiny", BI.head);
        p(U.box, T(s * 0.0775, hy + 0.012, -0.045, 0.004, 0.005, 0.1, 0, s * 0.09), gl, "shiny", BI.head);
      }
      p(U.box, T(0, hy + 0.012, -0.103, 0.02, 0.004, 0.004), gl, "shiny", BI.head);
    }
    // ─ одежда на туловище
    F(topF);
    // передняя поверхность одежды на этой высоте
    const zAt = (y, x = 0) => torsoPt(Math.asin(Math.min(1, Math.abs(x) / profile(f, y)[1])), y, f, puff)[2];
    const chestZ = zAt(1.27);
    if (look === "hoodie") {
      // капюшон на спине, карман-кенгуру, шнурки
      p(hoodGeo(f), new M4(), top, "cloth", BI.chest);
      p(U.sphere, T(0, 1.468, 0.05, 0.07, 0.03, 0.055, 0.2), shade(top, 0.45), "cloth", BI.chest);
      if (o.stripes) {
        const zb = (vv) => (vv.y < 1.1 ? [BI.spine, BI.spine, 0] : [BI.chest, BI.chest, 0]);
        if (LO < 2) for (let k = 0; k < 9; k++) { const y = 1.0 + k * 0.05, z0 = zAt(y - 0.025), z1 = zAt(y + 0.025); p(U.box, T(0, y, (z0 + z1) / 2 - 0.0015, 0.008, 0.052, 0.006, Math.atan2(z1 - z0, 0.05)), "#8d8f94", "shiny", zb); for (const q of [-1, 1]) p(U.box, T(q * 0.009, y, (z0 + z1) / 2 - 0.0006, 0.01, 0.052, 0.006, Math.atan2(z1 - z0, 0.05)), shade(top, 0.7), "cloth", zb); }
        for (const q of [-1, 1]) p(U.box, T(q * 0.09, 1.07, zAt(1.07, 0.09) - 0.001, 0.006, 0.1, 0.006, 0, q * 0.5, q * 0.45), shade(top, 0.45), "cloth", BI.spine);
        p(U.torus, T(0, 0.962, -0.002, 0.151, 0.104, 0.1, Math.PI / 2), "#cfccc4", "cloth", BI.hips);
      } else p(U.sphere, T(0, 1.055, zAt(1.055) + 0.004, 0.098, 0.056, 0.013), shade(top, 0.93), "cloth", BI.spine);
      for (const s of [-1, 1]) p(U.cylLo, T(s * 0.026, 1.385, zAt(1.38, 0.026) - 0.004, 0.0028, 0.1, 0.0028, 0.12), "#e8e4dc", "cloth", BI.chest);
      p(U.torus, T(0, 0.985, -0.002, 0.143, 0.098, 0.2, Math.PI / 2), shade(top, 0.88), "cloth", BI.hips);
    } else if (look === "tee") {
      p(U.thin, T(0, 1.478, 0.004, 0.074, 0.062, 0.12, Math.PI / 2 - 0.12), shade(top, 0.85), "cloth", BI.chest);
    } else if (look === "jacket" || look === "uniform") {
      for (let k = 0; k < 6; k++) { const y = 1.02 + k * 0.075, z0 = zAt(y - 0.0375), z1 = zAt(y + 0.0375); p(U.box, T(0, y, (z0 + z1) / 2 - 0.001, 0.009, 0.077, 0.007, Math.atan2(z1 - z0, 0.075)), look === "uniform" ? "#c9a227" : "#c9c9cf", "shiny", (vv) => (vv.y < 1.1 ? [BI.spine, BI.spine, 0] : [BI.chest, BI.chest, 0])); }
      p(U.torus, T(0, 1.487, 0.006, 0.072, 0.064, 0.30, Math.PI / 2 - 0.1), shade(top, 0.85), "cloth", BI.chest);
      for (const s of [-1, 1]) p(U.box, T(s * 0.085, 1.3, zAt(1.3, 0.085) + 0.001, 0.07, 0.05, 0.008, 0, s * 0.3), shade(top, 0.88), "cloth", BI.chest);
      p(U.torus, T(0, 0.985, -0.002, 0.144, 0.099, 0.17, Math.PI / 2), shade(top, 0.8), "cloth", BI.hips);
      if (look === "uniform") {
        p(U.box, T(-0.085, 1.345, zAt(1.345, 0.085) - 0.002, 0.034, 0.045, 0.006, 0, -0.3), "#e8c25a", "shiny", BI.chest); // жетон
        for (const s of [-1, 1]) p(U.box, T(s * sh * 0.74, 1.448, 0, 0.085, 0.01, 0.045, 0, 0, s * -0.42), "#2a3a6e", "cloth", BI.chest); // погоны
        p(U.box, T(0.115, 1.33, zAt(1.33, 0.115) - 0.008, 0.035, 0.075, 0.022, 0, 0.4), "#111", "cloth", BI.chest); // рация
      }
    } else if (look === "coat" || look === "puffer") {
      if (look === "coat") {
        // полы ниже колен, лацканы, пуговицы
        const na = LO === 2 ? 8 : LO ? 12 : 44, nt = LO ? 2 : 6;
        const skirt = cached("skirt" + f + LO, () => grid(Array.from({ length: na + 1 }, (_, i) => -Math.PI + (i / na) * Math.PI * 2), Array.from({ length: nt + 1 }, (_, i) => i / nt), (a, t) => {
          const [, w, df, db] = profile(f, 0.985), r = 1.02 + 0.36 * t + (LO ? 0 : 0.045 * t * Math.sin(a * 9 + Math.sin(a * 2)));
          return [w * r * spow(Math.sin(a), 0.9), 1.0 - t * 0.52, Math.cos(a) > 0 ? -df * r * Math.pow(Math.cos(a), 0.85) : db * r * Math.pow(-Math.cos(a), 0.9)];
        }, [0, 0.75, 0]));
        // полы идут за ногами
        const sb = (vv) => { const w = 0.62 * sm(0.93, 0.55, vv.y) * sm(0.0, 0.05, Math.abs(vv.x)); return [BI.hips, vv.x < 0 ? BI.legL : BI.legR, w]; };
        p(skirt, new M4(), top, "cloth", sb);
        p(U.box, T(0.012, 0.74, -0.118, 0.004, 0.5, 0.006, -0.055), shade(top, 0.5), "cloth", BI.hips);
        p(U.torus, T(0, 1.483, 0.008, 0.078, 0.07, 0.34, Math.PI / 2 - 0.12), shade(top, 0.9), "cloth", BI.chest);
        for (const s of [-1, 1]) p(U.box, T(s * 0.052, 1.375, zAt(1.375, 0.05) - 0.003, 0.05, 0.17, 0.008, 0.2, s * 0.25, s * 0.35), shade(top, 0.86), "cloth", BI.chest);
        for (let k = 0; k < 3; k++) p(U.sphereLo, T(0.03, 1.24 - k * 0.12, zAt(1.24 - k * 0.12, 0.03) - 0.001, 0.009, 0.009, 0.004), "#1b1b1f", "shiny", k ? BI.spine : BI.chest);
      } else {
        p(U.torus, T(0, 1.492, 0.006, 0.078, 0.07, 0.55, Math.PI / 2 - 0.08), shade(top, 0.92), "cloth", BI.chest);
        for (let k = 0; k < 5; k++) { const y = 1.04 + k * 0.088; p(U.box, T(0, y, zAt(y) - 0.002, 0.009, 0.09, 0.009, Math.atan2(zAt(y + 0.044) - zAt(y - 0.044), 0.088)), "#c9c9cf", "shiny", y < 1.1 ? BI.spine : BI.chest); }
      }
    } else if (look === "suit") {
      // рубашка, галстук, лацканы
      p(U.box, T(0, 1.375, zAt(1.375) + 0.001, 0.075, 0.17, 0.008, 0.2), "#f2efe8", "cloth", BI.chest);
      p(U.box, T(0, 1.355, zAt(1.355) - 0.004, 0.026, 0.19, 0.005, 0.16), o.tie || "#1b1b1f", "cloth", BI.chest);
      for (const s of [-1, 1]) p(U.box, T(s * 0.052, 1.36, zAt(1.36, 0.05) - 0.003, 0.042, 0.2, 0.006, 0.17, s * 0.25, s * 0.3), shade(top, 0.82), "cloth", BI.chest);
      p(U.torus, T(0, 1.49, 0.008, 0.064, 0.058, 0.22, Math.PI / 2 - 0.12), "#f2efe8", "cloth", BI.chest);
      p(U.sphereLo, T(0, 1.17, zAt(1.17) - 0.002, 0.01, 0.01, 0.006), "#1b1b1f", "shiny", BI.chest);
    }
    if (o.chain) p(U.thin, T(0, 1.435, -0.028, 0.078, 0.096, 0.5, Math.PI / 2 - 0.72), "#e8c25a", "shiny", BI.chest);
    // ремень с пряжкой (если не пальто)
    F("leather");
    if (look !== "coat" && !o.stripes) {
      p(U.torus, T(0, 0.972, -0.002, 0.147, 0.1, 0.13, Math.PI / 2), "#1b1b1f", "cloth", BI.hips);
      p(U.box, T(0, 0.972, zAt(0.972) - 0.006, 0.036, 0.026, 0.008), "#b8b8bd", "shiny", BI.hips);
    }
    // ─ руки
    F(topF);
    const longSleeve = look !== "tee";
    for (const s of [-1, 1]) {
      const A = s < 0 ? BI.armL : BI.armR, F = s < 0 ? BI.foreL : BI.foreR, H = s < 0 ? BI.handL : BI.handR;
      const FG = o.pup ? H : s < 0 ? BI.fingL : BI.fingR, FT = o.pup ? H : s < 0 ? BI.tipL : BI.tipR;
      const ax = s * sh, ay = 1.42;
      const thick = puff === 1 ? 1.35 : puff === 2 ? 1.17 : look === "coat" ? 1.12 : 1;
      // рукав и плечо — одна поверхность: сверху круглый купол, он же дельтовидная мышца, внутренний край держится за грудь
      const SM = (r0, r1, len, c, L) => p(sleeve(r0, r1, len), T(ax * 0.955, ay - 0.040, 0, 1, 1, 1.06, 0, 0, s * 0.03), c, L, (vv) => [A, BI.chest, 0.55 * sm(sh * 1.02, sh * 0.72, vv.x * s) * sm(ay - 0.09, ay - 0.03, vv.y)]);
      const AB = (vv) => { const w = 0.55 * sm(sh * 1.02, sh * 0.72, vv.x * s) * sm(ay - 0.09, ay - 0.03, vv.y); return w > 0 ? [A, BI.chest, w] : [A, F, sm(ay - 0.25, ay - 0.33, vv.y)]; };
      if (longSleeve) {
        const ak = (f ? 0.87 : 1) * (puff === 1 ? 1.26 : puff === 2 ? 1.06 : look === "coat" ? 1.05 : 0.97);
        p(armGeo(s, sh, ak), new M4(), top, "cloth", AB);
        // вставка на рукаве: светлее, с двумя тонкими кантами
        if (o.stripes && LO < 2) {
          const band = (d0, d1, off) => cached("band" + s + sh + ak.toFixed(2) + d0 + LO, () => grid(Array.from({ length: LO ? 9 : 21 }, (_, i) => (i / (LO ? 8 : 20)) * Math.PI * 2), LO ? [d0, d1] : [d0, d0 + (d1 - d0) * 0.33, d0 + (d1 - d0) * 0.67, d1], (a, d) => armPt(a, 0, d + 0.012 * Math.sin(a), s, sh, ak, off), [s * sh, 1.15, 0]));
          p(band(0.115, 0.215, 0.0016), new M4(), o.trim || "#55575f", "cloth", AB); for (const d of [0.226, 0.243]) p(band(d, d + 0.007, 0.0018), new M4(), o.trim || "#55575f", "cloth", AB);
        }
      }
      else {
        p(teeGeo(s, sh, f ? 0.84 : 0.98), new M4(), top, "cloth", AB);
        p(bareGeo(s, sh, f ? 0.76 : 0.92), new M4(), skin, "skin", AB);
      }
      if (longSleeve) p(U.cylLo, T(ax * 1.004, ay - 0.557, 0, (f ? 0.029 : 0.0335) * (puff === 1 ? 1.15 : 1), 0.032, (f ? 0.031 : 0.0355) * (puff === 1 ? 1.15 : 1)), shade(top, 0.8), "cloth", F); // манжет
      // кисть: ладонь, пальцы, большой палец
      const wy = ay - 0.55;
      p(U.sphere, T(ax, wy - 0.042, -0.002, 0.0185, 0.050, 0.037, 0, 0, s * 0.06), skin, "skin", H);
      if (LO) p(U.sphereLo, T(ax - s * 0.004, wy - 0.1, -0.002, 0.012, 0.035, 0.03), skin, "skin", FG);
      else {
        for (let k = 0; k < 4; k++) { const fz = -0.0265 + k * 0.0165, fl = [0.066, 0.074, 0.07, 0.056][k]; p(limb(0.0100, 0.0084), T(ax - s * 0.002, wy - 0.076, fz, 1, fl * 0.55, 1, 0, 0, s * -0.10), skin, "skin", FG); p(limb(0.0086, 0.0070), T(ax - s * (0.002 + fl * 0.055), wy - 0.076 - fl * 0.55, fz, 1, fl * 0.5, 1, 0, 0, s * -0.34), skin, "skin", FT); }
        p(limb(0.0120, 0.0088), T(ax - s * 0.004, wy - 0.03, -0.027, 1, 0.052, 1, 0.55, 0, s * -0.3), skin, "skin", H);
      }
      if (o.watch && s < 0) p(U.cylLo, T(ax, wy + 0.012, 0, 0.032, 0.014, 0.032), "#c9a227", "shiny", F);
    }
    // ─ ноги
    const shorts = !!o.shorts;
    for (const s of [-1, 1]) {
      const Lg = s < 0 ? BI.legL : BI.legR, S = s < 0 ? BI.shinL : BI.shinR, Fo = s < 0 ? BI.footL : BI.footR;
      const lx = s * 0.095, ly = 0.91;
      const wide = 1, lk = (f ? 0.93 : 1) * (look === "suit" || o.cop ? 0.93 : 1);
      F(pantsF);
      const LB = (vv) => [Lg, S, sm(0.56, 0.45, vv.y)];
      if (!shorts) {
        p(legGeo(s, lk), new M4(), pants, "cloth", LB);
        if (o.stripes && look !== "coat" && LO < 2) for (const a0 of [0.05, 0.42]) p(trimGeo(s, lk, -a0, 0.0135), new M4(), o.stripes, "cloth", LB);
      }
      if (shorts) p(limb((f ? 0.081 : 0.079) * (1 + (wide - 1) * 0.6), (f ? 0.056 : 0.059) * wide), T(lx * 0.93, ly, 0, 1, shorts ? 0.24 : 0.41, 1), pants, "cloth", Lg);
      if (shorts) p(limb(0.058, 0.054), T(lx, ly - 0.24, 0, 1, 0.17, 1), skin, "skin", Lg);
      if (shorts) p(U.sphereLo, T(lx, ly - 0.41, -0.005, 0.058 * wide, 0.06, 0.06 * wide), shorts ? skin : pants, shorts ? "skin" : "cloth", S);
      if (shorts) p(limb((f ? 0.053 : 0.056) * wide, (f ? 0.038 : 0.042) * (1 + (wide - 1) * 2)), T(lx, ly - 0.41, 0, 1, 0.38, 1), shorts ? skin : pants, shorts ? "skin" : "cloth", S);
      if (!shorts && look !== "coat") p(U.cylLo, T(lx, ly - 0.8, 0.002, 0.0465 * lk, 0.034, 0.05 * lk), shade(pants, 0.8), "cloth", S); // манжет
      // обувь
      const fy = 0.0, fz = -0.045;
      const st = o.boots ? "boots" : o.shoeLook || "sneakers";
      F("leather");
      const foot = (key, S, c, L = "cloth", up = 1) => p(loft(key, S), T(lx, 0, 0, 1, up, 1), c, L, Fo);
      if (st === "boots") {
        p(U.cyl, T(lx, 0.15, 0.022, 0.05, 0.13, 0.056), shoes, "cloth", Fo);
        p(U.torus, T(lx, 0.213, 0.022, 0.047, 0.053, 0.05, Math.PI / 2), shade(shoes, 0.8), "cloth", Fo);
        foot("up", UPPER, shoes, "cloth", 1.12); foot("so", SOLE, "#1b1b1f", "cloth", 1.35);
        for (let k = 0; k < 4; k++) p(U.box, T(lx, 0.1 + k * 0.022, -0.026 - (3 - k) * 0.006 + k * 0.002, 0.042, 0.005, 0.006), "#2a2521", "cloth", Fo);
      } else if (st === "shoes") {
        foot("up", UPPER, shoes, "shiny", 0.92); foot("so", SOLE, "#111", "cloth", 0.6);
        p(U.box, T(lx, 0.008, 0.055, 0.066, 0.02, 0.055), "#0c0c0d", "cloth", Fo);
      } else {
        // кроссовки: подошва, верх, язычок, шнурки
        foot("up", UPPER, shoes); foot("so", SOLE, o.sole || "#f2efe8");
        p(U.sphere, T(lx, 0.104, -0.004, 0.026, 0.026, 0.02, 0.5), shade(shoes, 0.85), "cloth", Fo);
        for (let k = 0; k < 4; k++) p(U.box, T(lx, 0.103 - k * 0.0095, -0.018 - k * 0.018, 0.044 + k * 0.004, 0.004, 0.007, -0.45), "#f2efe8", "cloth", Fo);
        for (const sx of [-1, 1]) p(U.box, T(lx + sx * 0.0435, 0.055, -0.02, 0.003, 0.012, 0.06, 0.35), o.sole || "#f2efe8", "cloth", Fo);
      }
    }
    return o.pup ? bld.buildPup(f) : { ...bld.build(!!o.ghost), sh };
  }
  const bags = createBags(THREE, TX, torsoPt);
  const bagOf = (o) => bags.make(o.bag === true ? "pack" : o.bag, { female: !!o.female, puff: o.look === "puffer" || o.ids?.top === "parka" ? 1 : o.look === "hoodie" ? 2 : 0, ghost: !!o.ghost });
  // сменить сумку на живой модели
  function setBag(h, kind) {
    if ((h.bag?.userData.kind || "") === (kind || "")) return;
    h.bag?.parent?.remove(h.bag);
    h.bag = kind ? bagOf({ ...h.look, bag: kind }) : null;
    if (h.bag) h.chest.add(h.bag);
  }
  function rig(o, hi, lo) {
    const { geo, mats, sh } = hi;
    const f = !!o.female;
    const BL = BONES(sh);
    const bones = BL.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; });
    BL.forEach(([, parent, w], i) => {
      const pw = parent >= 0 ? BL[parent][2] : [0, 0, 0];
      bones[i].position.set(w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]);
      if (parent >= 0) bones[parent].add(bones[i]);
    });
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    const mesh = new THREE.SkinnedMesh(geo, mats);
    const meshLo = new THREE.SkinnedMesh(lo.geo, lo.mats);
    mesh.add(bones[0]);
    // близко подробный, дальше простой: переключает сам рендер
    const lod = new THREE.LOD();
    lod.addLevel(mesh, 0);
    lod.addLevel(meshLo, o.lodDist || 26);
    inner.add(lod);
    inner.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones);
    mesh.bind(skel);
    meshLo.bind(skel);
    for (const m of [mesh, meshLo]) { m.castShadow = !o.ghost; m.frustumCulled = false; }
    const bone = (n) => bones[BI[n]];
    // сумка за спиной у героя
    const bag = o.bag ? bagOf(o) : null;
    if (bag) bone("chest").add(bag);
    const h = {
      root, inner, mesh, bones,
      torso: bone("spine"), chest: bone("chest"), head: bone("head"), neck: bone("neck"), hips: bone("hips"),
      legs: [bone("legL"), bone("legR")], knees: [bone("shinL"), bone("shinR")], feet: [bone("footL"), bone("footR")],
      arms: [bone("armL"), bone("armR")], elbows: [bone("foreL"), bone("foreR")], hands: [bone("handL"), bone("handR")], fingers: [[bone("fingL"), bone("tipL")], [bone("fingR"), bone("tipR")]],
      bag, female: f, look: o,
      dispose() { geo.dispose(); lo.geo.dispose(); skel.dispose(); },
    };
    return h;
  }

  // ───────── толпа ─────────
  // набор моделей для сотен прохожих: цвета и позу каждый получает при отрисовке
  const slotC = (n) => { const c = new THREE.Color(1, 1, 1); c.slot = n; return c; };
  const PUPS = [
    { look: "hoodie", hairStyle: "short" }, { look: "jacket", hairStyle: "side" }, { look: "tee", hairStyle: "buzz" }, { look: "coat", hairStyle: "short", glasses: "specs" }, { look: "suit", hairStyle: "side", shoeLook: "shoes" }, { look: "puffer", hat: "beanie", hairStyle: "short" }, { look: "tee", hairStyle: "curly", beard: true },
    { look: "coat", female: true, hairStyle: "long", boots: true }, { look: "hoodie", female: true, hairStyle: "pony" }, { look: "tee", female: true, hairStyle: "bob" }, { look: "puffer", female: true, hairStyle: "long", boots: true }, { look: "jacket", female: true, hairStyle: "bun" },
  ];
  // какие ткани бывают у этого верха
  const PUP_FAB = { hoodie: ["fleece", "jersey", "knit"], jacket: ["leather", "denim", "nylon"], tee: ["jersey", "jersey", "knit"], coat: ["wool", "teddy", "wool"], suit: ["wool"], puffer: ["nylon"] };
  const pupMat = bodyMat({}, true), pupDepthMat = pupDepth();
  function crowdMesh(i, lod, cap) {
    U = [U_HI, U_LO, U_FAR][lod]; LO = lod;
    const V = PUPS[i], g = assemble({ ...V, pup: true, top: slotC(1), pants: slotC(2), skin: slotC(3), hair: slotC(4), shoes: slotC(5), hatColor: "#23262c", pantsFab: V.look === "suit" || V.look === "coat" ? "wool" : "denim" });
    U = U_HI; LO = 0;
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 28), 28, 1);
    buf.setUsage(THREE.DynamicDrawUsage);
    ["iP", "iS", "iA", "iB", "iD", "iC"].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, k * 4)));
    g.setAttribute("iE", new THREE.InterleavedBufferAttribute(buf, 1, 24));
    g.instanceCount = 0;
    const m = new THREE.Mesh(g, pupMat);
    m.customDepthMaterial = pupDepthMat; m.frustumCulled = false; m.visible = false;
    return { m, a: buf.array, n: 0, cap, begin() { this.n = 0; }, end() { g.instanceCount = this.n; m.visible = this.n > 0; if (this.n) { buf.clearUpdateRanges(); buf.addUpdateRange(0, this.n * 28); buf.needsUpdate = true; } } };
  }
  const crowdKit = { PUPS, FAB: PUPS.map((v) => PUP_FAB[v.look].map((n) => LAY[n])), mesh: crowdMesh };

  // ───────── позы ─────────
  // gait: 0 стоит, ~0.45 идёт, 1 бежит. Старые вызовы без gait — бег (забег)
  function pose(h, phase, air, slide, fill, gait = 1) {
    const s = Math.sin(phase), c = Math.cos(phase);
    const run = Math.max(0, Math.min(1, (gait - 0.45) / 0.55)), walk = Math.min(1, gait / 0.45);
    for (const b of h.bones) { if (b !== h.hips) b.rotation.set(0, 0, 0); }
    h.hips.rotation.set(0, 0, 0);
    h.inner.position.y = 0;
    if (slide) {
      h.inner.position.y = -0.48;
      h.torso.rotation.x = 0.9;
      h.legs.forEach((l, i) => { l.rotation.x = i ? 1.0 : 1.4; });
      h.knees.forEach((k, i) => { k.rotation.x = i ? -1.1 : -0.15; });
      h.arms.forEach((a, i) => { a.rotation.x = -0.5 + (i ? 0.2 : -0.2); a.rotation.z = (i ? 1 : -1) * 0.3; });
    } else if (air) {
      h.torso.rotation.x = -0.15;
      h.legs[0].rotation.x = 0.9; h.legs[1].rotation.x = -0.5;
      h.knees[0].rotation.x = -1.2; h.knees[1].rotation.x = -0.5;
      h.arms[0].rotation.x = -0.7; h.arms[1].rotation.x = 1.4;
      h.elbows[0].rotation.x = 0.7; h.elbows[1].rotation.x = 0.5;
    } else if (gait < 0.02) {
      // стоит: дыхание, руки чуть в стороны
      const br = Math.sin(performance.now() / 900) * 0.015;
      h.chest.rotation.x = br;
      h.arms[0].rotation.z = -0.08; h.arms[1].rotation.z = 0.08;
      h.elbows[0].rotation.x = 0.12; h.elbows[1].rotation.x = 0.12;
      h.head.rotation.y = Math.sin(performance.now() / 2300) * 0.15;
    } else {
      // шаг: бедро, колено, стопа, противоход рук и плеч, наклон на бегу
      const swing = 0.45 * walk + 0.4 * run;
      h.legs[0].rotation.x = s * swing; h.legs[1].rotation.x = -s * swing;
      const kneeA = 0.25 * walk + 0.9 * run;
      h.knees[0].rotation.x = -(Math.max(0, -c) * kneeA + Math.max(0, -s) * 0.2 * walk + 0.06);
      h.knees[1].rotation.x = -(Math.max(0, c) * kneeA + Math.max(0, s) * 0.2 * walk + 0.06);
      h.feet[0].rotation.x = -Math.max(0, s) * 0.3; h.feet[1].rotation.x = -Math.max(0, -s) * 0.3;
      const arm = 0.35 * walk + 0.55 * run;
      h.arms[0].rotation.x = -s * arm; h.arms[1].rotation.x = s * arm;
      h.arms[0].rotation.z = -0.07; h.arms[1].rotation.z = 0.07;
      const elb = 0.18 * walk + 1.1 * run;
      h.elbows[0].rotation.x = elb + Math.max(0, s) * 0.25; h.elbows[1].rotation.x = elb + Math.max(0, -s) * 0.25;
      h.torso.rotation.x = -0.04 * walk - 0.16 * run;
      h.chest.rotation.y = s * (0.06 * walk + 0.1 * run);
      h.hips.rotation.y = -s * (0.05 * walk + 0.06 * run);
      h.inner.position.y = Math.abs(c) * (0.03 * walk + 0.06 * run) - 0.02 * run;
    }
    h.bag?.userData.set(fill || 0, phase, air || slide ? 0 : gait);
  }

  // дотянуться кистью до точки: плечо и локоть сами находят угол. T, pole — в мире, Q — поворот кисти
  const rT = new V3(), rD = new V3(), rP = new V3(), rU = new V3(), rX = new V3(), rY = new V3(), rZ = new V3(), rM = new M4(), rQ = new THREE.Quaternion(), rQ2 = new THREE.Quaternion();
  function reach(h, s, T, pole, Q) {
    const i = s < 0 ? 0 : 1, arm = h.arms[i], fore = h.elbows[i], hand = h.hands[i], par = arm.parent, A = h.len?.[0] || 0.29, B = h.len?.[1] || 0.26;
    par.updateWorldMatrix(true, false);
    rM.copy(par.matrixWorld).invert();
    rT.copy(T).applyMatrix4(rM).sub(arm.position); rP.copy(pole).transformDirection(rM);
    const D = Math.max(0.1, Math.min(A + B - 0.004, rT.length())); rD.copy(rT).normalize();
    rP.addScaledVector(rD, -rP.dot(rD)).normalize();
    const ca = Math.max(-1, Math.min(1, (A * A + D * D - B * B) / (2 * A * D))), sa = Math.sqrt(1 - ca * ca), cb = Math.max(-1, Math.min(1, (D * D - A * A - B * B) / (2 * A * B)));
    rU.copy(rD).multiplyScalar(ca).addScaledVector(rP, sa);
    rZ.copy(rP).multiplyScalar(ca).addScaledVector(rD, -sa); rY.copy(rU).negate(); rX.crossVectors(rY, rZ);
    arm.quaternion.setFromRotationMatrix(rM.makeBasis(rX, rY, rZ));
    fore.rotation.set(Math.acos(cb), 0, 0);
    if (Q) { par.getWorldQuaternion(rQ).multiply(arm.quaternion).multiply(fore.quaternion); hand.quaternion.copy(rQ2.copy(rQ).invert().multiply(Q));
      // запястье: больше половины поворота кисти вокруг своей оси берёт на себя предплечье, иначе кожа скручивается фантиком
      if (h.pc) { let tw = 2 * Math.atan2(hand.quaternion.y, hand.quaternion.w); if (tw > Math.PI) tw -= 2 * Math.PI; else if (tw < -Math.PI) tw += 2 * Math.PI; tw = Math.max(-1.5, Math.min(1.5, tw)) * 0.6; rQ.setFromAxisAngle(rY.set(0, 1, 0), tw); fore.quaternion.multiply(rQ); hand.quaternion.premultiply(rQ.invert()); }
    }
  }
  // сжать пальцы: 0 — ладонь, 1 — кулак
  function grip(h, s, k, spread = 1) { const F = h.fingers[s < 0 ? 0 : 1]; F[0].rotation.z = -s * 1.35 * k * spread; F[1].rotation.z = -s * 1.5 * k; }

  // ───────── рука в кадре от первого лица: предплечье вдоль −z, пальцы расслаблены ─────────
  function arm(s, o) {
    U = U_HI; LO = 0;
    const b = Builder(), H = Math.PI / 2, top = o.top || "#5a5f6a", skin = o.skin || "#e2b48f", bare = o.look === "tee";
    b.st.fab = LAY[{ jacket: "leather", puffer: "nylon", coat: "wool", suit: "wool", uniform: "nylon", tee: "jersey" }[o.look] || "fleece"];
    const p = (g, m, c, l) => b.part(g, m, c, l, 0);
    if (bare) p(limb(0.046, 0.030), T(0, 0, 0.28, 1, 0.57, 1, H), skin, "skin");
    else {
      p(limb(0.060, 0.043), T(0, 0, 0.28, 1, 0.52, 1, H), top, "cloth");
      p(U.torus, T(0, 0, -0.235, 0.040, 0.037, 0.24), shade(top, 0.8), "cloth");
      p(limb(0.031, 0.029), T(0, 0, -0.2, 1, 0.1, 0.9, H), skin, "skin");
    }
    // ладонь: тыльная сторона, подушечка большого пальца, перепонка у костяшек
    p(U.sphere, T(0, 0.001, -0.328, 0.041, 0.019, 0.056, -0.1), skin, "skin");
    p(U.sphere, T(0, 0.0, -0.362, 0.0405, 0.0135, 0.022, -0.2), skin, "skin");
    p(U.sphere, T(-s * 0.02, -0.007, -0.308, 0.023, 0.017, 0.036, 0, s * 0.35), skin, "skin");
    const Lf = [0.040, 0.046, 0.043, 0.033], R = 0.0098;
    // палец: три фаланги внахлёст, на сгибах шарик того же радиуса, поэтому шва нет
    const finger = (x, y, z, bends, ls, r) => {
      for (let q = 0; q < 3; q++) {
        const an = H - bends[q], l = ls[q], r1 = r * (1 - q * 0.09), r2 = r * (0.91 - q * 0.09);
        p(limb(r1, r2), T(x, y, z, 1, l, 1, an), skin, "skin");
        y -= Math.cos(an) * l; z -= Math.sin(an) * l;
        p(U.sphereLo, T(x, y, z, r2 * 1.03, r2 * 1.03, r2 * 1.03), skin, "skin");
      }
      return [y, z];
    };
    for (let k = 0; k < 4; k++) {
      const x = -s * (0.0287 - k * 0.0188), b0 = 0.38 + k * 0.05, l = Lf[k];
      const e = finger(x, 0.002, -0.366 + Math.abs(k - 1) * 0.004, [b0, b0 + 0.55, b0 + 0.95], [l, l * 0.62, l * 0.46], R * (k === 3 ? 0.86 : 1));
      const bt = b0 + 0.95, cb = Math.cos(bt), sb = Math.sin(bt);
      p(U.sphereLo, T(x, e[0] + cb * 0.0062 + sb * 0.004, e[1] - sb * 0.0062 + cb * 0.004, 0.0056, 0.0022, 0.0068, -bt), mix(skin, "#f4cfc4", 0.55), "skin");
    }
    // большой палец лежит вдоль ладони и смотрит вперёд
    const th = [[-0.030, -0.002, -0.300], [-0.050, -0.003, -0.332], [-0.054, -0.007, -0.362], [-0.049, -0.013, -0.384]];
    const V = (a) => new THREE.Vector3(-s * -a[0], a[1], a[2]), up = new THREE.Vector3(0, -1, 0);
    for (let q = 0; q < 3; q++) {
      const a = V(th[q]), c = V(th[q + 1]), d = c.clone().sub(a), l = d.length(), r1 = [0.0145, 0.0118, 0.0106][q], r2 = [0.0118, 0.0106, 0.0086][q];
      const m4 = new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(up, d.divideScalar(l)), new THREE.Vector3(1, l, 1));
      p(limb(r1, r2), m4, skin, "skin");
      p(U.sphereLo, T(c.x, c.y, c.z, r2 * 1.02, r2 * 1.02, r2 * 1.02), skin, "skin");
    }
    const { geo, mats } = b.build(false), m = new THREE.Mesh(geo, mats);
    m.frustumCulled = false;
    return m;
  }
  return { bagModel: (k, o) => bags.make(k, o || {}), make, pose, setBag, reach, grip, MATS, crowdKit, arm };
}
