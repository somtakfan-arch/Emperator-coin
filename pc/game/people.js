// Люди ПК-версии: модели MakeHuman с настоящей одеждой. Данные собирает pc/tools/people, тут их склеиваем в одного человека:
// голова + кисти + верх + низ + обувь + волосы + головной убор. Скелет и позы те же, что у старых людей (human.js),
// поэтому всё, что двигает руки и ноги, работает без переделок.
import { createCostumes } from "./costume.js";
import { createHumans } from "./human.js";
import { createHands } from "./hands.js";
import { createMotion } from "./motion.js";
import { createMob } from "./mob.js";
import { pool } from "./pool.js";
import { slimIndex } from "./slim.js";
import { finish } from "./chores.js";
import { createBrands, WEAR } from "./brands.js";

const BASE = "/assets/people/";
const [META, BIN] = await Promise.all([fetch(BASE + "people.json").then((r) => r.json()), fetch(BASE + "people.bin").then((r) => r.arrayBuffer())]);
const PART = META.parts, NAMES = META.bones, BI = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const TYPE = { cloth: 0, skin: 1, hair: 2, eye: 3 };

// ───────── текстуры: стопки картинок одного размера ─────────
const turn = pool(6), sum = { n: 0, k: 0 }; // сколько картинок всего и сколько уже у видеокарты
function stack(THREE, renderer, w, h, names, dir, srgb, note) {
  const gl = renderer.getContext(), tex = new THREE.DataArrayTexture(null, 1, 1, names.length), p = renderer.properties.get(tex), t = gl.createTexture(), lv = Math.floor(Math.log2(Math.max(w, h))) + 1;
  const bind = () => { renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); };
  p.__webglTexture = t; p.__webglInit = true; bind(); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, names.length);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  sum.n += names.length; const one = (n, i) => turn(async () => {
    const b = await createImageBitmap(await (await fetch(`${BASE}${dir}${n}.webp`)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: "flipY" });
    bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); sum.k++; note?.();
  });
  const ready = Promise.all(names.map(one)).then(() => { bind(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.resetState(); });
  return { tex, ready };
}

export function createPeople(THREE, TX, renderer) {
  const old = createHumans(THREE, TX), V3 = THREE.Vector3, M4 = THREE.Matrix4, L = META.layers;
  const cloth = stack(THREE, renderer, 1024, 1024, L.cloth, "cloth/", true), clothn = stack(THREE, renderer, 1024, 1024, L.cloth, "clothn/", false), skin = stack(THREE, renderer, 2048, 1024, L.skin, "skin/", true), skinn = stack(THREE, renderer, 2048, 1024, ["skinn"], "", false), hair = stack(THREE, renderer, 1024, 1024, L.hair, "hair/", true);
  const U = { tCloth: { value: cloth.tex }, tClothN: { value: clothn.tex }, tSkin: { value: skin.tex }, tSkinN: { value: skinn.tex }, tHair: { value: hair.tex }, uDith: { value: 0 }, uFlake: TX.U.uFlake || { value: 0 }, uWet: TX.U.uWet || { value: 0 } }, brands = createBrands(THREE, renderer, TX); Object.assign(U, brands.U); const ready = Promise.all([...[cloth, clothn, skin, skinn, hair].map((q) => q.ready), brands.ready.catch((e) => console.warn("[hapuga] узоры", e?.message))]);

  // ───────── материал ─────────
  const PARS = `
attribute vec4 aMat; attribute vec4 aTint; attribute vec2 aUV; varying vec2 vPU; varying vec4 vPM; varying vec4 vPT; varying vec3 vPN;
#ifndef HAIR
attribute float aPr; flat varying int vPr; varying vec3 vPR;
#endif`;
  // ткань двусторонняя: в штанине, рукаве и вороте видно тёмную изнанку, а не пустоту. Тень считаем по изнанке, как у обычных вещей
  function bodyMat(o = {}, isHair = false) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide, shadowSide: isHair ? null : THREE.BackSide, ...o });
    m.customProgramCacheKey = () => "people4" + (isHair ? "h" : "b"); if (isHair) m.defines = { HAIR: 1, CARDS: L.hair.indexOf("cards").toFixed(1) };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>" + PARS).replace("#include <begin_vertex>", "#include <begin_vertex>\nvPU = aUV; vPM = aMat; vPT = aTint; vPN = normal;\n#ifndef HAIR\nvPr = int(aPr + 0.5); vPR = position;\n#endif");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray tCloth, tClothN, tSkin, tSkinN, tHair; uniform float uFlake, uWet, uDith; varying vec2 vPU; varying vec4 vPM; varying vec4 vPT; varying vec3 vPN;
float pSkin = 0.0, pAO = 1.0, pRough = 0.9, pShift = 0.5; vec3 pT = vec3(0.0, 1.0, 0.0);
float grit(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float strand(vec3 T, vec3 H, float e) { float d = dot(T, H); return smoothstep(-1.0, 0.0, d) * pow(sqrt(max(0.0, 1.0 - d * d)), e); }
vec3 skinNL(float d) { return saturate(vec3(d + 0.30, d + 0.10, d + 0.055) / vec3(1.30, 1.10, 1.055)); }
#ifndef HAIR${WEAR}
#endif`)
        .replace("#include <map_fragment>", `
int pTy = int(vPM.x + 0.5); float pLay = floor(vPM.y + 0.5); vec2 pdx = dFdx(vPU), pdy = dFdy(vPU); vec3 pTint = vPT.rgb * vPT.rgb; pAO = vPT.a; vec4 pNT = vec4(0.5, 0.5, 0.9, 1.0);
#ifdef HAIR
{ vec4 c = textureGrad(tHair, vec3(vPU, pLay), pdx * 0.7, pdy * 0.7);
  // край волос мягкий: точки отсеиваются узором, который каждый кадр сдвигается, а сглаживание по времени их сводит. Без него порог обычный
  float lod = max(0.0, 0.5 * log2(max(dot(pdx, pdx), dot(pdy, pdy)) * 1048576.0)), al = pLay == CARDS ? c.a * (1.0 + lod * 0.2) : vPM.w > 128.0 ? c.a * (1.0 - smoothstep(1.2, 3.2, lod)) : c.a, th = uDith > 0.5 ? mix(pLay == CARDS ? 0.10 : 0.26, 0.86, fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uDith, vec2(0.06711056, 0.00583715))))) : 0.40; if (al < th) discard;
  if (pLay == CARDS) { pShift = c.g; diffuseColor.rgb = pTint * c.r * 4.67; pNT.z = 0.62; } else { diffuseColor.rgb = min(c.rgb * 4.67, vec3(3.0)) * pTint; pNT.z = 0.52; } }
#else
vec3 pRx = dFdx(vPR), pRy = dFdy(vPR);
if (pTy == 1) { vec4 c = textureGrad(tSkin, vec3(vPU, pLay), pdx * 0.6, pdy * 0.6); pNT = textureGrad(tSkinN, vec3(vPU, 0.0), pdx * 0.6, pdy * 0.6); diffuseColor.rgb = c.rgb * pTint; pSkin = 1.0; pNT.z = mix(0.62, 0.36, pNT.z); if (vPM.w > 0.5) { pNT.z = mix(pNT.z, 0.95, vPM.w / 255.0); pSkin = 1.0 - 0.75 * vPM.w / 255.0; } }
else { vec4 c = textureGrad(tCloth, vec3(vPU, pLay), pdx * 0.7, pdy * 0.7); pNT = textureGrad(tClothN, vec3(vPU, pLay), pdx * 0.7, pdy * 0.7); if (vPr > 0 && gl_FrontFacing) wear(pTint, c, pNT.z, pRx, pRy); diffuseColor.rgb = c.rgb * mix(vec3(1.0), pTint * 4.67, c.a); if (vPM.w > 0.5) pNT.z = vPM.w / 255.0; }
#endif
#if defined(DOUBLE_SIDED) && !defined(HAIR)
if (!gl_FrontFacing && vPM.w < 254.5) { pAO *= 0.45; pNT = vec4(0.5, 0.5, 0.95, 1.0); diffuseColor.rgb *= 0.7; }
#endif
pRough = mix(pNT.z, min(pNT.z, 0.45), uWet * 0.55 * (1.0 - pSkin));
{ float sA = uFlake * smoothstep(0.30, 0.92, vPN.y) * (1.0 - pSkin); // в снегопад на плечи и шапки ложатся хлопья и крошка, вдали они сливаются в налёт
if (sA > 0.01) { float w = max(length(pdx), length(pdy)), th = 1.0 - sA * 0.46, m = grit(vPU * 60.0) * 0.20 + grit(vPU * 330.0 + 7.3) * 0.44 + grit(vPU * 780.0) * 0.36; m = mix(smoothstep(th - 0.16, th + 0.06, m + 0.13) * 0.85, sA * sA * 0.30, smoothstep(0.0009, 0.0034, w)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.77, 0.82), m); pRough = mix(pRough, 0.86, m); } }`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = pRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness;\n#ifndef HAIR\nmetalnessFactor = max(metalness, gMet); totalEmissiveRadiance += gEm;\n#endif")
        .replace("#include <normal_fragment_maps>", `
{ if (vPM.w > 254.5) normal *= faceDirection; vec3 e1 = dFdx(-vViewPosition), e2 = dFdy(-vViewPosition), q1 = cross(e2, normal), q2 = cross(normal, e1); vec3 tt = q1 * pdx.x + q2 * pdy.x, bb = q1 * pdx.y + q2 * pdy.y; float dd = max(dot(tt, tt), dot(bb, bb)), sc = dd == 0.0 ? 0.0 : inversesqrt(dd); vec2 nn = (pNT.xy * 2.0 - 1.0) * (1.0 - 0.55 * pSkin);
#ifdef HAIR
 if (pLay == CARDS) { normal *= faceDirection; pT = normalize(bb + vec3(0.0, 1e-6, 0.0)); } else
#endif
 normal = normalize(tt * sc * nn.x + bb * sc * nn.y + normal * sqrt(max(0.1, 1.0 - dot(nn, nn))));
#ifndef HAIR
 float hx = dFdx(gRel), hy = dFdy(gRel); if (abs(hx) + abs(hy) > 0.0) { float dt = dot(e1, q1); normal = normalize(abs(dt) * normal - sign(dt) * (hx * q1 + hy * q2)); } // вышивка и толстая краска выпуклые
#endif
 }`)
        .replace("#include <aomap_fragment>", `
{ float ao = pAO * pNT.a; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao * HSPEC; reflectedLight.directDiffuse *= mix(1.0, ao, 0.4); reflectedLight.directSpecular *= ao;
 float fr = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0); 
#ifndef HAIR
 fr *= 1.0 + gShe * 3.0;
#endif
 reflectedLight.indirectDiffuse *= 1.0 + fr * (1.0 - pSkin) * 1.1; }`);
      // кожа: свет заходит за границу тени красноватым
      // волосы: два блика вдоль пряди, как на настоящих: белый ближе к корню и цветной ближе к кончику
      const LP = THREE.ShaderChunk.lights_physical_pars_fragment, spec = "reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );"; if (!LP.includes(spec)) console.warn("[hapuga] блик волос: строка шейдера изменилась");
      sh.fragmentShader = sh.fragmentShader.replace("#include <lights_physical_pars_fragment>", "#ifdef HAIR\n#define HSPEC 0.35\n#else\n#define HSPEC 1.0\n#endif\n" + LP.replace("reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );", `
#ifdef HAIR
 reflectedLight.directDiffuse += saturate((dot(geometryNormal, directLight.direction) + 0.3) / 1.3) * directLight.color * BRDF_Lambert( material.diffuseColor );
#else
 reflectedLight.directDiffuse += mix(vec3(dotNL), skinNL(dot(geometryNormal, directLight.direction)), pSkin) * directLight.color * BRDF_Lambert( material.diffuseColor );
#endif`).replace(spec, `
#ifdef HAIR
 { vec3 hH = normalize(directLight.direction + geometryViewDir); float q = pShift - 0.5, wr = saturate(dot(geometryNormal, directLight.direction) * 0.65 + 0.35);
   reflectedLight.directSpecular += directLight.color * wr * pAO * (vec3(0.030) * strand(normalize(pT + geometryNormal * (0.10 + q * 0.30)), hH, 110.0) + (material.diffuseColor * 0.55 + 0.004) * strand(normalize(pT - geometryNormal * (0.13 + q * 0.35)), hH, 20.0)); }
#else
 ${spec}
#endif`));
    };
    return m;
  }
  const MATS = { body: bodyMat(), hair: bodyMat({}, true) }, GHOST = { body: bodyMat({ transparent: true, opacity: 0.35, depthWrite: false, side: THREE.FrontSide }), hair: bodyMat({ transparent: true, opacity: 0.35, depthWrite: false }, true) };

  // ───────── склейка ─────────
  const col = new THREE.Color(), WHITE = [1, 1, 1], lin = (h, k = 1) => { col.set(h); return [col.r * k, col.g * k, col.b * k]; }, enc = (x) => Math.max(0, Math.min(255, Math.round(Math.sqrt(x) * 255)));
  const SKIN0 = [0.46, 0.26, 0.18]; // средний цвет кожи на картинке: на него делим, чтобы щетина не рыжела
  // list: [{ id, tint, uv, rough, xf }], lod 0..2 → геометрия из двух групп: плотное и волосы
  // уровень 3: пятая часть треугольников от уровня 2, для дальних планов и теней. Глаза, брови и ресницы оттуда не видны
  const lites = new Map(), TINY = new Set(["eyes", "brows", "lashes"]);
  function lite(id) {
    let r = lites.get(id); if (r) return r; const [o, n, k, big] = PART[id].lods[2], q = new Int16Array(BIN, o, n * 4), pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = q[i * 4 + c] / 16000;
    const a = slimIndex(big ? new Uint32Array(BIN, o + n * 24, k) : new Uint16Array(BIN, o + n * 24, k), pos, (k / 3) * 0.2, 0.06), at = new Int32Array(n).fill(-1), use = [], ix = new Uint32Array(a.length);
    for (let i = 0; i < a.length; i++) { const v = a[i]; if (at[v] < 0) { at[v] = use.length; use.push(v); } ix[i] = at[v]; } r = { use, ix }; lites.set(id, r); return r;
  }
  // Череп у каждого лица свой. Волосы и шапки сделаны на первом лице: сдвигаем их на разницу черепов в ту же сторону
  const sk = { na: 32, nt: 17, tm: 2.4 }, rad = (g, t, a) => { const u = Math.min(sk.nt - 1.001, (t / sk.tm) * (sk.nt - 1)), v = ((a / (2 * Math.PI) + 0.5) * sk.na + sk.na) % sk.na, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, q = (j + 1) % sk.na; return ((g[i * sk.na + j] * (1 - h) + g[i * sk.na + q] * h) * (1 - f) + (g[(i + 1) * sk.na + j] * (1 - h) + g[(i + 1) * sk.na + q] * h) * f) / 10000; };
  function seat(x, p) { const { f, b } = x, X = p[0] - b.o[0], Y = p[1] - b.o[1], Z = p[2] - b.o[2], r = Math.hypot(X, Y, Z) || 1e-6, t = Math.acos(Math.max(-1, Math.min(1, Y / r))), a = Math.atan2(X, -Z), R = rad(b.skull, t, a), w = Math.max(0, Math.min(1, (R + 0.075 - r) / 0.045)) * Math.max(0, Math.min(1, (2.25 - t) / 0.35)), k = 1 + ((rad(f.skull, t, a) - R) * w) / r; p[0] = f.o[0] + X * k; p[1] = f.o[1] + Y * k; p[2] = f.o[2] + Z * k; }
  // точка на коже этого лица → та же точка на первом
  const bulge = (x, p) => { const f = x.f, X = p[0] - f.o[0], Y = p[1] - f.o[1], Z = p[2] - f.o[2], r = Math.hypot(X, Y, Z) || 1e-6; return r - rad(f.skull, Math.acos(Math.max(-1, Math.min(1, Y / r))), Math.atan2(X, -Z)); }; // насколько точка торчит над черепом: так узнаём уши
  function unseat(x, p) { const { f, b } = x, X = p[0] - f.o[0], Y = p[1] - f.o[1], Z = p[2] - f.o[2], r = Math.hypot(X, Y, Z) || 1e-6, R = rad(b.skull, Math.acos(Math.max(-1, Math.min(1, Y / r))), Math.atan2(X, -Z)); return [b.o[0] + (X / r) * R, b.o[1] + (Y / r) * R, b.o[2] + (Z / r) * R]; }
  // Шапки. Край по кругу ото лба к затылку через каждые 30°: угол от макушки, сколько миллиметров под шапкой, и как волосы расходятся ниже края
  const flare = (d) => 50 * d + 350 * d * d, HATS = {
    beanie: { e: [1.40, 1.43, 1.48, 1.55, 1.70, 1.80, 1.84], r: [10, 14, 17, 13, 11.5, 11, 10.5], g: flare },
    cap: { e: [1.40, 1.42, 1.44, 1.47, 1.60, 1.69, 1.72], r: [6, 6, 6, 5, 6.5, 8, 7.5], g: flare },
    cop: { e: [1.15, 1.10, 1.02, 0.96, 0.98, 1.03, 1.04], r: [4, 4, 4, 4, 4, 4, 4], g: flare },
    ushanka: { e: [1.28, 1.30, 1.38, 1.50, 1.62, 1.84, 1.92], r: [5, 5, 6, 7, 8, 8, 8], g: flare },
    bucket: { e: [1.13, 1.11, 1.07, 1.02, 1.02, 1.06, 1.07], r: [4, 4, 13, 13, 11, 10, 10], g: (d) => (d < 0.56 ? 50 * d : 28 + 3 * flare(d - 0.56)) },
    fedora: { e: [1.13, 1.11, 1.07, 1.02, 1.02, 1.06, 1.07], r: [4, 4, 13, 13, 11, 10, 10], g: (d) => 300 * d },
  }, ringAt = (T, a) => { const k = (Math.abs(a) / Math.PI) * 6, i = Math.min(5, Math.floor(k)); return T[i] + (T[i + 1] - T[i]) * (k - i); };
  // высокий ворот: верхний край и наружная стенка по кругу вокруг шеи
  const rims = new Map(), round48 = (T, a) => { const i = Math.floor(a), f = a - i; return T[(i + 48) % 48] * (1 - f) + T[(i + 1) % 48] * f; };
  function rimOf(id) {
    let r = rims.get(id); if (r) return r; const [o, n] = PART[id].lods[0], p = new Int16Array(BIN, o, n * 4), y = new Array(48).fill(0), w = new Array(48).fill(0.09), lo = PART[id].neck.map((v) => v / 1000 - 0.03), each = (f) => { for (let i = 0; i < n; i++) { const X = p[i * 4] / 16000, Y = p[i * 4 + 1] / 16000, Z = p[i * 4 + 2] / 16000 + 0.02, R = Math.hypot(X, Z), a = (Math.atan2(X, -Z) / (2 * Math.PI) + 0.5) * 48 - 0.5; if (R < 0.055 || R > 0.135) continue; for (const j of [Math.floor(a), Math.ceil(a)]) f((j + 48) % 48, Y, R); } };
    each((j, Y) => { if (Y > lo[j]) y[j] = Math.max(y[j], Y); }); for (let j = 0; j < 48; j++) if (!y[j]) y[j] = lo[j] + 0.03; const m = new Array(48).fill(0); each((j, Y, R) => { if (Math.abs(Y - y[j]) < 0.014) m[j] = Math.max(m[j], R); });
    const soft = (T) => T.map((_, j) => { let q = 0; for (let k = -2; k <= 2; k++) q += T[(j + k + 48) % 48] * [0.1, 0.2, 0.4][2 - Math.abs(k)]; return q; }); r = { y: soft(y), r: soft(m.map((v, j) => v || w[j])), d: id === "f_puffer" || id === "f_parka" ? 0.074 : 0.068 }; rims.set(id, r); return r;
  }
  // Волосы выходят из-под края шапки и уходят внутрь высокого ворота, а не режутся поверх. Пряди поджимаем к голове, порядок слоёв остаётся
  function tress(q, h, P, v, n) {
    const { o, skull } = q.xf.f, H = HATS[q.hat], C = q.into ? rimOf(q.into) : null, press = (e, L) => L * (1 - Math.exp(-e / L));
    for (let a = 0; a < n; a++) {
      const w = (v + a) * 3;
      if (H) {
        const X = P[w] - o[0], Y = P[w + 1] - o[1], Z = P[w + 2] - o[2], r = Math.hypot(X, Y, Z) || 1e-6, t = Math.acos(Math.max(-1, Math.min(1, Y / r))), b = Math.atan2(X, -Z), d = t - ringAt(H.e, b); if (d < -0.1) h[a] = 1;
        const R = rad(skull, t, b), e = r - R, off = Math.min(1, Math.max(0, (d - 0.35) / 0.35)); if (e > 0 && off < 1) { const k = 1 + ((R + press(e, (ringAt(H.r, b) + H.g(Math.max(0, d))) / 1000)) / r - 1) * (1 - off); P[w] = o[0] + X * k; P[w + 1] = o[1] + Y * k; P[w + 2] = o[2] + Z * k; }
      }
      if (C) {
        const X = P[w], Z = P[w + 2] + 0.02, b = (Math.atan2(X, -Z) / (2 * Math.PI) + 0.5) * 48 - 0.5, up = P[w + 1] - round48(C.y, b), r = Math.hypot(X, Z); if (up < -0.03) h[a] = 1; if (up > 0.09 || r < 0.05) continue;
        const L = Math.max(0.006, round48(C.r, b) - C.d + Math.max(0, up) * 0.9), k = 1 + ((0.05 + press(r - 0.05, L)) / r - 1) * Math.min(1, (0.09 - up) / 0.04); P[w] = X * k; P[w + 2] = Z * k - 0.02;
      }
    }
  }
  // Кожа груди и плеч приходит вместе с головой. Что спрятано под одеждой, не рисуем вовсе: иначе на ходу она проступает сквозь ткань
  function collar(list) { let r = null; for (const q of list) { const n = PART[q.id]?.neck; if (n) r = r ? r.map((v, i) => Math.max(v, n[i])) : n; } return r; }
  const under = (nk, X, Y, Z) => { const a = (Math.atan2(X, -(Z + 0.02)) / (2 * Math.PI) + 0.5) * 48 - 0.5, i = Math.floor(a), f = a - i; return nk[(i + 48) % 48] * (1 - f) + nk[(i + 1) % 48] * f - Y * 1000; }; // на сколько мм ниже ворота
  // Обувь под длинной штаниной. Край штанины меряем по кругу. Носок и всё, что выше края, не рисуем; шнурки кончаются у переднего края;
  // голенище ботинка поджато и ходит вместе с голенью, чтобы не вылезало на шаге
  const SHIN = { m: [-0.197, 0.072, -0.019, -0.152, 0.507, -0.031], f: [-0.171, 0.071, -0.028, -0.139, 0.463, -0.048] }, hems = new Map(), step3 = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  // край штанины по кругу и её внутренний радиус чуть выше края: [нога][24 угла], [нога][24 угла × 7 полосок по сантиметру]
  function hemOf(id) {
    let r = hems.get(id); if (r) return r; const S = SHIN[id[0]], [o, n, k, big] = PART[id].lods[0], p = new Int16Array(BIN, o, n * 4), ix = big ? new Uint32Array(BIN, o + n * 24, k) : new Uint16Array(BIN, o + n * 24, k), q = [0, 0, 0], Y = [0, 1].map(() => new Array(24).fill(9)), R = [0, 1].map(() => new Array(24 * 7).fill(9));
    const each = (f) => { for (let i = 0; i < k; i += 3) { const a = ix[i] * 4, b = ix[i + 1] * 4, c = ix[i + 2] * 4; if (Math.min(p[a + 1], p[b + 1], p[c + 1]) > 3840) continue; for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4 - u; v++) { for (let j = 0; j < 3; j++) q[j] = (p[a + j] * (4 - u - v) + p[b + j] * u + p[c + j] * v) / 64000; const t = (q[1] - S[1]) / (S[4] - S[1]), g = q[0] < 0 ? 1 : -1, x = q[0] * g - S[0] - (S[3] - S[0]) * t, z = q[2] - S[2] - (S[5] - S[2]) * t; f(g < 0 ? 1 : 0, Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * 24) % 24, q[1], Math.hypot(x, z)); } } };
    each((s, b, y) => { if (y < Y[s][b]) Y[s][b] = y; }); const L = Y.map((T) => T.map((v, i) => { for (let d = 0; v > 8 && d < 24; d++) v = Math.min(T[(i + d) % 24], T[(i + 24 - d) % 24]); return v; })).map((T) => T.map((_, i) => T[(i + 23) % 24] * 0.25 + T[i] * 0.5 + T[(i + 1) % 24] * 0.25));
    each((s, b, y, d) => { const m = Math.floor((y - L[s][b]) * 100); if (m >= 0 && m < 7 && d < R[s][b * 7 + m]) R[s][b * 7 + m] = d; });
    r = { L, R: R.map((T) => T.map((_, i) => { const b = Math.floor(i / 7), m = i % 7; let v = 9; for (const e of [23, 0, 1]) for (const w of [-1, 0, 1]) if (m + w >= 0 && m + w < 7) v = Math.min(v, T[((b + e) % 24) * 7 + m + w]); return v; })) }; hems.set(id, r); return r;
  }
  function tuck(q, h, P, T, SI, SW, v, n, sk) {
    const [ax, ay, az, bx, by, bz] = SHIN[q.id[0]], H = hemOf(q.under), boot = sk > 1e8;
    for (let a = 0; a < n; a++) {
      const w = (v + a) * 3, y = P[w + 1], t = (y - ay) / (by - ay), g = P[w] < 0 ? 1 : -1, s = g < 0 ? 1 : 0, cx = (ax + (bx - ax) * t) * g, cz = az + (bz - az) * t, k = (Math.atan2((P[w] - cx) * g, P[w + 2] - cz) / (2 * Math.PI) + 0.5) * 24 - 0.5, i = Math.floor(k), L = H.L[s], up = y - (L[(i + 24) % 24] * (1 - k + i) + L[(i + 1) % 24] * (k - i)); if (up < -0.014) continue;
      const tu = T[(v + a) * 2] / 65535, tv = T[(v + a) * 2 + 1] / 65535, lace = tu > 0.715 && tv > 0.425 && tv < 0.485; if (up > (lace ? 0.010 : boot ? 0.055 : 0.008) && (lace || T[(v + a) * 2 + 1] < sk)) h[a] = 1;
      // внутрь штанины: не дальше её стенки
      const rr = Math.hypot(P[w] - cx, P[w + 2] - cz), lim = H.R[s][(Math.round(k + 24) % 24) * 7 + Math.max(0, Math.min(6, Math.floor(up * 100)))] - 0.005, on = step3((up + 0.012) / 0.014); let f = lace ? 1 - 0.10 * step3((up + 0.010) / 0.018) : boot ? 1 - 0.10 * step3((up + 0.012) / 0.03) : 1; if (rr * f > lim) f = f + (lim / rr - f) * on; if (f < 1) { P[w] = cx + (P[w] - cx) * f; P[w + 2] = cz + (P[w + 2] - cz) * f; }
      const m = boot && !lace ? Math.min(1, Math.max(0, (up + 0.010) / 0.024)) : 0; if (m > 0) { const e = (v + a) * 4, sh = g > 0 ? BI.shinL : BI.shinR; let j = -1, lo = 0, sum = 0; for (let c = 0; c < 4; c++) { if (SI[e + c] === sh && SW[e + c]) j = c; if (SW[e + c] < SW[e + lo]) lo = c; } if (j < 0) { j = lo; SI[e + j] = sh; SW[e + j] = 0; } for (let c = 0; c < 4; c++) if (c !== j) sum += SW[e + c] = Math.round(SW[e + c] * (1 - m)); SW[e + j] = 255 - sum; }
    }
  }
  // Ниже линии вещь не рисуем. Срез ровный: крайние точки едут по ребру до самой линии вместе с весами соседа, зубцов и щелей нет
  function snip(q, h, P, N, T, SI, SW, ix, k, v, n) {
    const lo = q.low, Y = (a) => P[(v + a) * 3 + 1], nb = new Map(), d2 = (a, b) => { const i = (v + a) * 3, j = (v + b) * 3; return (P[i] - P[j]) ** 2 + (P[i + 1] - P[j + 1]) ** 2 + (P[i + 2] - P[j + 2]) ** 2; };
    const lw = new Uint8Array(n); for (let a = 0; a < n; a++) if (Y(a) < lo) h[a] = lw[a] = 1;
    for (let j = 0; j < k; j += 3) { const t = [ix[j], ix[j + 1], ix[j + 2]], up = t.filter((a) => !lw[a]); if (up.length && up.length < 3) for (const a of t) if (lw[a]) for (const b of up) { const o = nb.get(a); if (o === undefined || d2(a, b) < d2(a, o)) nb.set(a, b); } }
    if (q.stiff) for (let a = 0; a < n; a++) if (!lw[a] && Y(a) < lo + 0.045) { const w = (v + a) * 4; SI[w] = P[(v + a) * 3] < 0 ? BI.shinL : BI.shinR; SW[w] = 255; SW[w + 1] = SW[w + 2] = SW[w + 3] = 0; }
    for (const [a, b] of nb) { const i = v + a, j = v + b, t = (lo - P[j * 3 + 1]) / (P[i * 3 + 1] - P[j * 3 + 1]); for (let c = 0; c < 3; c++) P[i * 3 + c] = P[j * 3 + c] + (P[i * 3 + c] - P[j * 3 + c]) * t; for (let c = 0; c < 4; c++) { SI[i * 4 + c] = SI[j * 4 + c]; SW[i * 4 + c] = SW[j * 4 + c]; if (c < 3) N[i * 4 + c] = N[j * 4 + c]; } if (Math.abs(T[i * 2] - T[j * 2]) < 6000 && Math.abs(T[i * 2 + 1] - T[j * 2 + 1]) < 6000) for (let c = 0; c < 2; c++) T[i * 2 + c] = T[j * 2 + c] + (T[i * 2 + c] - T[j * 2 + c]) * t; }
  }
  // Свитер под пальто: видно ворот, полоску в разрезе и манжеты. Остальное прячем, а грудь чуть утапливаем, чтобы вязка не лезла сквозь ткань
  function lining(q, h, P, N, v, n) {
    const f = q.id[0] === "f", sh = f ? 0.112 : 0.122;
    if (q.deep) { // под сшитым пальто свитер утоплен к телу и виден только в вырезе и у шеи
      const y1 = f ? 1.42 : 1.50;
      for (let a = 0; a < n; a++) { const w = (v + a) * 3, y = P[w + 1]; if (Math.abs(P[w]) > 0.138 || (P[w + 2] > 0.035 && y < y1 - 0.05)) { h[a] = 1; continue; } const t = Math.min(1, Math.max(0, (y1 - y) / 0.03)) * 0.011; for (let c = 0; c < 3; c++) P[w + c] -= N[(v + a) * 4 + c] / 127 * t; }
      return;
    }
    for (let a = 0; a < n; a++) {
      const w = (v + a) * 3, x0 = Math.abs(P[w]), y = P[w + 1], z = P[w + 2]; if (x0 >= 0.36) continue;
      if (x0 > sh || (y < q.vee && z > -0.02)) { h[a] = 1; continue; }
      const t = Math.min(1, Math.max(0, (q.vee + 0.03 - y) / 0.05)) * Math.min(1, Math.max(0.35, (x0 - 0.02) / 0.04)) * 0.007; for (let c = 0; c < 3; c++) P[w + c] -= N[(v + a) * 4 + c] / 127 * t;
    }
  }
  const weld = (...a) => finish(weldSteps(...a));
  function* weldSteps(list, lod, slots = false, fine = null) { // по одной вещи за шаг: толпу готовит заранее chores.js
    const nk = collar(list);
    const parts = list.map((q) => ({ ...q, m: PART[q.id] })).filter((q) => q.m && !(lod > 2 && TINY.has(q.m.slot))), ord = [...parts.filter((q) => q.m.mat !== "hair"), ...parts.filter((q) => q.m.mat === "hair")];
    let nv = 0, ni = 0; for (const q of ord) { q.l = q.m.lods[Math.min(lod, 2)]; q.s = lod > 2 ? lite(q.id) : null; nv += q.s ? q.s.use.length : q.l[1]; ni += q.s ? q.s.ix.length : q.l[2]; }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), T = new Uint16Array(nv * 2), SI = new Uint8Array(nv * 4), SW = new Uint8Array(nv * 4), C = new Uint8Array(nv * 4), A = new Uint8Array(nv * 4), PR = slots ? null : new Uint16Array(nv), IX = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0, solid = 0; const V = [0, 0, 0];
    for (const q of ord) {
      if (v) yield q.id; const [o, n0, k0, big] = q.l, use = q.s?.use, n = use ? use.length : n0, k = use ? q.s.ix.length : k0, p = new Int16Array(BIN, o, n0 * 4), nr = new Int8Array(BIN, o + n0 * 8, n0 * 4), uv = new Uint16Array(BIN, o + n0 * 12, n0 * 2), si = new Uint8Array(BIN, o + n0 * 16, n0 * 4), sw = new Uint8Array(BIN, o + n0 * 20, n0 * 4), ix = use ? q.s.ix : big ? new Uint32Array(BIN, o + n0 * 24, k) : new Uint16Array(BIN, o + n0 * 24, k);
      const t = q.tint || WHITE, sc = q.scalp, r = enc(t[0]), g = enc(t[1]), b = enc(t[2]), ty = TYPE[q.mat || q.m.mat], ly = q.layer ?? q.m.layer, x = q.xf, uo = q.uv ? [q.uv[0] * 65535, q.uv[1] * 65535] : [0, 0], gr = q.grow || 0, wst = q.waist ? q.waist - 0.05 : 9, cov = q.hat || q.into, hid = cov || q.under || q.low || q.vee || q.cut || q.wrap || (nk && (q.m.slot === "head" || q.m.slot === "mask")) ? new Uint8Array(n) : null, sl = slots && !q.fix ? { top: 1, over: 1, full: 1, legs: 2, hair: 4, beard: 4, brows: 4, feet: 5, hat: 6 }[q.m.slot] || 0 : 0; if (PR && q.pr) PR.fill(q.pr, v, v + n);
      for (let i0 = 0; i0 < n; i0++) {
        if (i0 && i0 % 3000 === 0) yield q.id; const j = use ? use[i0] : i0; let X = p[j * 4] / 16000, Y = p[j * 4 + 1] / 16000, Z = p[j * 4 + 2] / 16000; if (x) { V[0] = X; V[1] = Y; V[2] = Z; seat(x, V); X = V[0]; Y = V[1]; Z = V[2]; }
        if (gr) { X += nr[j * 4] / 127 * gr; Y += nr[j * 4 + 1] / 127 * gr; Z += nr[j * 4 + 2] / 127 * gr; }
        if (Y > wst && Math.abs(X) < 0.26) { const w = Math.min(1, (Y - wst) / 0.055) * 0.019; X -= nr[j * 4] / 127 * w; Z -= nr[j * 4 + 2] / 127 * w; } // пояс брюк уходит под низ кофты
        const a = v + i0; P[a * 3] = X; P[a * 3 + 1] = Y; P[a * 3 + 2] = Z; N[a * 4] = nr[j * 4]; N[a * 4 + 1] = nr[j * 4 + 1]; N[a * 4 + 2] = nr[j * 4 + 2];
        T[a * 2] = q.plain ? 61440 : uv[j * 2] + uo[0]; T[a * 2 + 1] = q.plain ? 8192 : uv[j * 2 + 1] + uo[1]; C[a * 4] = r; C[a * 4 + 1] = g; C[a * 4 + 2] = b; C[a * 4 + 3] = nr[j * 4 + 3] * 2 + 1; A[a * 4] = ty; A[a * 4 + 1] = ly; A[a * 4 + 2] = sl; A[a * 4 + 3] = q.rough ? q.rough * 255 : 0;
        if (sc) { V[0] = X; V[1] = Y; V[2] = Z; const u = unseat(sc, V), z = u[2] - sc.b.c[2], y = u[1] - sc.b.c[1], ln = z < -0.07 ? 0.05 + (-0.07 - z) * 0.45 : z < -0.02 ? 0.012 + (-0.02 - z) * 0.76 : z < 0.04 ? 0.012 - (z + 0.02) * 1.05 : -0.051, m = Math.max(0, Math.min(1, (y - ln + Math.sin(X * 210 + Z * 90) * 0.0035) / 0.013 + 0.5)) * sc.k * (sc.mesh && Math.abs(z - 0.01) < 0.05 && y < 0.05 ? 1 - Math.max(0, Math.min(1, (bulge(sc, V) - 0.003) / 0.004)) : 1); if (m > 0) A[a * 4 + 3] = Math.max(1, m * 225); if (sc.mesh) C[a * 4 + 3] *= 1 - 0.45 * m; if (slots && m > 0.35) A[a * 4 + 2] = 4; /* в толпе цвет волос у каждого свой, кожа под ними берёт его же */ for (let c = 0; c < 3; c++) C[a * 4 + c] = enc(t[c] * (1 - m) + Math.min(1, (sc.mesh ? sc.col[c] * 0.8 + 0.002 : sc.col[c] * 0.8 + 0.016) / SKIN0[c]) * m); }
      }
      if (n > 1500) yield q.id; // щетина под бородой
      if (q.chin) { const w = q.chin; for (let i0 = 0; i0 < n; i0++) { const a = v + i0; V[0] = P[a * 3]; V[1] = P[a * 3 + 1]; V[2] = P[a * 3 + 2]; const u = unseat(w, V), x0 = Math.abs(u[0]), y = u[1] - w.b.c[1], z = u[2] - w.b.c[2], up = z < -0.08 ? -0.052 : z < -0.065 ? -0.052 + (z + 0.08) * 0.33 : z < -0.045 ? -0.047 + (z + 0.065) * 0.85 : -0.03 + (z + 0.045) * 1.68; if (z > -0.018 || y > up || y < -0.112 || (x0 < 0.027 && y > -0.0755)) continue; const m = w.k * Math.min(1, (up - y) / 0.008 + 0.35); for (let c = 0; c < 3; c++) C[a * 4 + c] = enc(t[c] * (1 - m) + Math.min(1, (w.col[c] * 0.7 + 0.006) / SKIN0[c]) * m); } }
      if (use) for (let i0 = 0; i0 < n; i0++) for (let c = 0; c < 4; c++) { SI[(v + i0) * 4 + c] = si[use[i0] * 4 + c]; SW[(v + i0) * 4 + c] = sw[use[i0] * 4 + c]; } else { SI.set(si, v * 4); SW.set(sw, v * 4); }
      // у героя кисть висит на настоящих пальцах: 0 — ладонь, дальше по три сустава на палец, правая рука после левой
      const fl = fine && q.id.endsWith("_hands") && !use && META.fine[fine].lods[Math.min(lod, 2)]; if (fl) { const fi = new Uint8Array(BIN, fl[0], n * 4), fw = new Uint8Array(BIN, fl[0] + n * 4, n * 4); for (let i0 = 0; i0 < n; i0++) { const a = i0 * 4, d = (v + i0) * 4; if (!(fw[a] + fw[a + 1] + fw[a + 2] + fw[a + 3])) continue; const rt = p[a] > 0; for (let c = 0; c < 4; c++) { SI[d + c] = fi[a + c] ? NAMES.length + (rt ? 15 : 0) + fi[a + c] - 1 : rt ? BI.handR : BI.handL; SW[d + c] = fw[a + c]; } } }
      // у самого ворота кожа уходит чуть глубже ткани, ниже не рисуется
      if (hid) { const h = hid, cut = lod && q.far ? q.far : q.cut, all = lod && !q.far ? 1 : 2; /* у простой модели треугольники крупные: убираем только те, что спрятаны целиком, иначе под низом кофты дыра */ if (cut) for (let a = 0; a < n; a++) if (P[(v + a) * 3 + 1] > cut) h[a] = all; /* от первого лица всё выше ворота не рисуется */ if (cov) tress(q, h, P, v, n); const sk = q.m.sock ? q.m.sock * 65535 : 1e9; if (q.under) tuck(q, h, P, T, SI, SW, v, n, sk); if (q.vee) lining(q, h, P, N, v, n);
        if (q.low) snip(q, h, P, N, T, SI, SW, ix, k, v, n);
        if (nk && q.m.slot === "mask" && /balaclava|nordic/.test(q.id)) for (let a = 0; a < n; a++) { const w = (v + a) * 3; const d = under(nk, P[w], P[w + 1], P[w + 2]); if (d > (lod ? 16 : 6)) h[a] = 2; if (d > -60) { const z = P[w + 2] + 0.02, r = Math.hypot(P[w], z), k = Math.min(1, (0.067 + Math.max(0, -d) * 0.0007) / r); P[w] *= k; P[w + 2] = z * k - 0.02; } } // балаклава уходит под ворот, а не лежит на плечах
        if (q.wrap) for (let a = 0; a < n; a++) if (P[(v + a) * 3 + 1] < q.wrap && P[(v + a) * 3 + 1] > q.wrap - 0.1) h[a] = 1;
        if (!cov && nk && q.m.slot === "head") for (let a = 0; a < n; a++) { const w = (v + a) * 3, d = under(nk, P[w], P[w + 1], P[w + 2]); if (d > 12) h[a] = 1; if (d > -5) { const t = Math.min(1, (d + 5) / 9) * 0.0055; for (let c = 0; c < 3; c++) P[w + c] -= (N[(v + a) * 4 + c] / 127) * t; } } let c = 0; for (let j = 0; j < k; j += 3) { const h0 = h[ix[j]], h1 = h[ix[j + 1]], h2 = h[ix[j + 2]]; if ((h0 && h1 && h2) || h0 > 1 || h1 > 1 || h2 > 1) continue; IX[i + c] = ix[j] + v; IX[i + c + 1] = ix[j + 1] + v; IX[i + c + 2] = ix[j + 2] + v; c += 3; } v += n; i += c; }
      else { for (let j = 0; j < k; j++) IX[i + j] = ix[j] + v; v += n; i += k; }
      if (q.m.mat !== "hair") solid = i;
    }
    yield "сшито"; const g = new THREE.BufferGeometry(), at = (n, a, s, z) => g.setAttribute(n, new THREE.BufferAttribute(a, s, z));
    at("position", P, 3); at("normal", N, 4, true); at("aUV", T, 2, true); at("skinIndex", SI, 4); at("skinWeight", SW, 4, true); at("aTint", C, 4, true); at("aMat", A, 4); if (PR) at("aPr", PR, 1); g.setIndex(new THREE.BufferAttribute(i < ni ? IX.slice(0, i) : IX, 1));
    g.addGroup(0, solid, 0); if (i > solid) g.addGroup(solid, i - solid, 1); g.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.4); return g;
  }

  // Пришить к готовому телу свои детали (лезвия коньков, борода, мешок) и перекрасить часть одежды.
  // лезвия на ботинках героя: надеваются на льду
  const steel = {}; function blades(h, on) {
    if (!h.pc || !h.bones?.footL) return; if (on && !h.blades) { const sx = h.female ? "f" : "m"; h.blades = costume("hockey", sx, 0).items.map((it) => { const j = SK[sx].J[NAMES.indexOf(it.bone)], k = it.tint.join(), m = new THREE.Mesh(it.geo.clone().translate(-j[0], -j[1], -j[2]), (steel[k] ||= new THREE.MeshStandardMaterial({ color: new THREE.Color(...it.tint), roughness: it.rough, metalness: it.rough < 0.3 ? 0.7 : 0 }))); m.castShadow = true; h.bones[it.bone].add(m); return m; }); }
    for (const m of h.blades || []) m.visible = on;
  }
  // items: { geo — в позе покоя, bone или skin(x, y, z) → [[кость, вес], …], tint, rough }
  // paint(v) получает вершину { x, y, z, slot, bone, l: место в осях главной кости, n: нормаль } и отвечает { c: цвет, up: приподнять, l или p: новое место, rough } или null
  const graft = (...a) => finish(graftSteps(...a));
  function* graftSteps(g, sex, items = [], paint = null) {
    const { J, inv } = SK[sex], at = g.attributes, n0 = at.position.count;
    if (paint) {
      const P = at.position.array, T = at.aTint.array, A = at.aMat.array, NM = at.normal.array, SI = at.skinIndex.array, SW = at.skinWeight.array, all = new Array(n0), w = new V3(), back = inv.map((m) => m.clone().invert());
      for (let i = 0; i < n0; i++) { if (i && i % 2500 === 0) yield "костюм"; let b = 0; for (let k = 1; k < 4; k++) if (SW[i * 4 + k] > SW[i * 4 + b]) b = k; const b0 = SI[i * 4 + b], bi = inv[b0] ? b0 : P[i * 3] < 0 ? BI.handL : BI.handR; w.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); /* у подробной кисти героя свои кости пальцев */ const o = { x: w.x, y: w.y, z: w.z, slot: A[i * 4 + 2], layer: A[i * 4 + 1], bi, bone: NAMES[bi], n: [NM[i * 4] / 127, NM[i * 4 + 1] / 127, NM[i * 4 + 2] / 127] }; w.applyMatrix4(inv[bi]); o.l = [w.x, w.y, w.z]; all[i] = o; }
      yield "костюм"; paint.start?.(all, (i) => { const r = []; for (let k = 0; k < 4; k++) if (SW[i * 4 + k]) r.push([NAMES[SI[i * 4 + k]] || (P[i * 3] < 0 ? "handL" : "handR"), SW[i * 4 + k] / 255]); return r; }); for (let i = 0; i < n0; i++) { if (i % 2500 === 0) yield "краска"; const o = all[i], r = paint(o); if (!r) continue; if (r.l) { w.set(...r.l).applyMatrix4(back[o.bi]); P[i * 3] = w.x; P[i * 3 + 1] = w.y; P[i * 3 + 2] = w.z; } if (r.p) P.set(r.p, i * 3); if (r.w) for (let k = 0; k < 4; k++) { SI[i * 4 + k] = r.w[k] ? BI[r.w[k][0]] : 0; SW[i * 4 + k] = r.w[k] ? Math.round(r.w[k][1] * 255) : 0; } for (let k = 0; k < 3; k++) { if (r.c) T[i * 4 + k] = enc(r.c[k]); if (r.up) P[i * 3 + k] += o.n[k] * r.up; } if (r.c) A[i * 4 + 2] = 0; if (r.rough) A[i * 4 + 3] = r.rough * 255; }
    }
    if (!items.length) return g; let nv = n0, ni = 0; for (const q of items) { nv += q.geo.attributes.position.count; ni += q.geo.index ? q.geo.index.count : q.geo.attributes.position.count; }
    const grow = (n, z, K) => { const a = new K(nv * z); a.set(at[n].array); return a; }, P = grow("position", 3, Float32Array), N = grow("normal", 4, Int8Array), T = grow("aUV", 2, Uint16Array), SI = grow("skinIndex", 4, Uint8Array), SW = grow("skinWeight", 4, Uint8Array), C = grow("aTint", 4, Uint8Array), A = grow("aMat", 4, Uint8Array), PR = at.aPr && grow("aPr", 1, Uint16Array), X0 = [], v = new V3(), n = new V3(), M = new M4(), W = new M4(); let o = n0;
    for (const q of items) {
      yield "пришить"; const a = q.geo.attributes, c = a.position.count, B = BI[q.bone || "chest"], tint = q.tint || WHITE; if (q.raw) M.identity(); else M.copy(inv[B]).invert().multiply(W.makeTranslation(-J[B][0], -J[B][1], -J[B][2])); // из позы покоя в позу, в которой хранятся вещи
      for (let i = 0; i < c; i++) {
        const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), k = o + i, sk = q.w ? q.w[i] : q.skin ? q.skin(x, y, z) : [[q.bone, 1]]; v.set(x, y, z).applyMatrix4(M); n.set(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)).transformDirection(M); P.set([v.x, v.y, v.z], k * 3); N.set([n.x * 127, n.y * 127, n.z * 127], k * 4);
        T[k * 2] = (q.fur ? 0.25 + Math.max(-0.22, Math.min(0.22, x * 1.1)) : 0.9375) * 65535; T[k * 2 + 1] = (q.fur ? 0.125 + (((y * 0.9) % 0.2) + 0.2) % 0.2 - 0.1 : 0.125) * 65535; sk.slice(0, 4).forEach(([b, w], j) => { SI[k * 4 + j] = BI[b]; SW[k * 4 + j] = Math.round(w * 255); });
        const cl = a.color; for (let j = 0; j < 3; j++) C[k * 4 + j] = enc(tint[j] * (cl ? cl.array[i * 3 + j] : 1)); C[k * 4 + 3] = 255; A[k * 4] = 0; A[k * 4 + 1] = PART.m_cap.layer; A[k * 4 + 2] = 0; A[k * 4 + 3] = (q.rough || 0.9) * 255;
      }
      const m = q.geo.index ? q.geo.index.count : c; for (let i = 0; i < m; i++) X0.push(o + (q.geo.index ? q.geo.index.getX(i) : i)); o += c;
    }
    yield "пришить"; const ix = g.index.array, hair = g.groups.find((q) => q.materialIndex === 1), solid = hair ? hair.start : ix.length, IX = new (nv > 65535 ? Uint32Array : Uint16Array)(ix.length + ni); IX.set(ix.subarray(0, solid)); IX.set(X0, solid); IX.set(ix.subarray(solid), solid + ni);
    const r = new THREE.BufferGeometry(), put = (k, a, s, z) => r.setAttribute(k, new THREE.BufferAttribute(a, s, z)); put("position", P, 3); put("normal", N, 4, true); put("aUV", T, 2, true); put("skinIndex", SI, 4); put("skinWeight", SW, 4, true); put("aTint", C, 4, true); put("aMat", A, 4); if (PR) put("aPr", PR, 1); r.setIndex(new THREE.BufferAttribute(IX, 1));
    r.addGroup(0, solid + ni, 0); if (hair) r.addGroup(solid + ni, hair.count, 1); r.boundingSphere = g.boundingSphere; return r;
  }

  // ───────── из старого описания человека в список вещей ─────────
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const lum = (h) => { col.set(h); return col.r * 0.3 + col.g * 0.6 + col.b * 0.1; };
  // причёска → вещь. Капюшон и высокий ворот длинным волосам мешают, под них берём собранные
  const HERO = { m: { short: "crop", side: "part", slick: "slick", messy: "messy", curly: "curly", buzz: null, bald: null, knot: "knot", long: "messy", wave: "messy", bob: "messy", pony: "knot", bun: "knot" }, f: { long: "long", wave: "wave", bob: "bob", pony: "pony", bun: "bun", short: "pixie", messy: "pixie", side: "bob", slick: "bun", curly: "curly", buzz: null, bald: null, knot: "bun" } };
  const LONGS = ["long", "wave", "pony", "long"], HIGH = ["pony", "bun", "bob", "pony"], HOOD = ["bun", "bob", "bun", "curly"], SHORTS = ["crop", "part", "slick", "messy", "crop"];
  const SHAFT = { boots: 0.165, oxford: 0.165, tennis: 0.115, run: 0.035 }, BELT = {}; // ниже этой высоты стопа целиком в обуви
  // пояс спереди: свитер под пальто заправлен, ниже пояса его не видно
  const LOW = {}; function lowest(id) { if (LOW[id]) return LOW[id]; const l = PART[id].lods[0], p = new Int16Array(BIN, l[0], l[1] * 4); let y = 32000; for (let i = 0; i < l[1]; i++) if (Math.abs(p[i * 4]) < 900) y = Math.min(y, p[i * 4 + 1]); return (LOW[id] = y / 16000); } // где кончается кофта
  function belt(id) { if (BELT[id]) return BELT[id]; const l = PART[id]?.lods[0]; if (!l) return 0; const p = new Int16Array(BIN, l[0], l[1] * 4); let y = 0; for (let i = 0; i < l[1]; i++) if (Math.abs(p[i * 4]) < 800 && p[i * 4 + 2] < -480) y = Math.max(y, p[i * 4 + 1]); return (BELT[id] = y / 16000 - 0.012); }
  // форма полиции: зимой тёмно-синяя куртка, летом светлая рубашка
  const MASKS = { bandana: "#1c1d21", balaclava: "#1b1c1f", nordic: "#7d1a1f" }, HEADS = new Set(["bear", "coon", "matr", "snowy"]); // головы-маски надеваются целиком, своего лица под ними не видно
  // костюм целиком: пальто перекрашивается в шубу, борода, шапка и мешок пришиваются (costume.js)
  const SUIT = { ded: { look: "coat", hat: "beanie", hatColor: "#e2dfd8", ids: { legs: "trousers" }, gloves: "#a3201f" }, sneg: { look: "coat", hat: "beanie", hatColor: "#e2dfd8", hair: "#b8935f", ids: { legs: "tight" }, gloves: "#e9e6df" } }, PLAIN = { wear: null, bag: null, glasses: null, shades: false, beard: false, chain: null, shorts: false, stripes: null, boots: true, mask: null, cop: false };
  const COP = { winter: lin("#141b30"), summer: lin("#8fa3bd"), legs: lin("#161d33"), heavy: lin("#2b2e36") };
  const HID = new Set(["eyes", "brows", "lashes", "hair", "beard", "hat"]);
  function dress(o) {
    const s = o.female ? "f" : "m", rnd = hash(o.uid || [o.top, o.pants, o.skin, o.hair, o.hairStyle, o.look, o.seed].join()), pick = (a, k = 0) => a[(rnd >>> (k * 4)) % a.length], L = [], I = Object.fromEntries(Object.entries(o.ids || {}).filter(([k, v]) => PART[k === "hair" ? `${s}_h_${v}` : `${s}_${v}`])), add = (id, q = {}) => { if (PART[`${s}_${id}`]) L.push({ id: `${s}_${id}`, ...q }); };
    // лицо: по тону кожи, бороде, седине
    const sk = lum(o.skin || "#d9a882"), hl = lum(o.hair || "#2a1a10"), grey = o.old || (hl > 0.28 && Math.abs(new THREE.Color(o.hair).r - new THREE.Color(o.hair).b) < 0.12); let f = o.face;
    if (f == null) f = s === "m" ? (sk < 0.13 ? 7 : grey ? 4 : o.beard ? (sk < 0.36 ? 6 : 3) : sk < 0.34 ? pick([5, 6, 6]) : pick([1, 2, 8, 1, 5, 8])) : sk < 0.13 ? 5 : grey ? 3 : sk < 0.36 ? pick([4, 0]) : pick([0, 1, 2, 0, 1]);
    const H = PART[`${s}_head${f}`], xf = { f: H, b: PART[`${s}_head0`] }, doll = o.doll && { layer: PART.m_cap.layer, plain: 1, tint: lin(o.doll), fix: 1, rough: 0.36, mat: "cloth" }; // манекен: гладкий пластик вместо кожи
    add(`head${f}`, doll ? { ...doll } : { tint: o.tan ? lin(o.tan) : [1, 1, 1] }); add("hands", doll ? { ...doll } : o.gloves ? { layer: PART.m_cap.layer, plain: 1, tint: o.gloves === 1 ? [0.022, 0.02, 0.019] : lin(o.gloves), fix: 1, rough: 0.7, mat: "cloth" } : { layer: H.layer }); add(`eyes${f}`, doll ? { ...doll } : { uv: [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]][o.eyeN ?? (sk < 0.36 ? 0 : pick([0, 1, 2, 3], 1))] });
    const hc = lin(!o.hero && !o.pup && sk < 0.13 && hl > 0.03 ? "#0f0c0a" : o.hair || "#2a1a10"), brow = hc.map((x) => x * 0.55 + 0.004); if (!doll) { add(`brows${f}`, { tint: brow }); add(`lashes${f}`, { tint: [0.006, 0.005, 0.004], rough: 1 }); }
    // верх и низ
    const look = o.look === "coat" && I.top === "parka" ? "parka" : o.look || (o.cop ? "uniform" : "hoodie"), top = lin(o.top || "#5a5f6a"), pants = lin(o.pants || "#2b2e36"), white = [0.72, 0.72, 0.7]; let full = false, bare = false, leg = false;
    const T = (id, tint, q) => { add(id, { tint, ...q }); if (PART[`${s}_${id}`]?.bare) bare = true; if (PART[`${s}_${id}`]?.bareleg) leg = true; };
    if (look === "hoodie") { add("inner", { tint: lin(o.hero ? "#dcd8d0" : pick(["#dcd8d0", "#1f2024", "#8d9095", "#e6e4df"], 3)), fix: 1 }); T("hoodie", top, o.stripes ? { layer: PART.m_hoodie.alt } : {}); }
    else if (look === "tee") T(I.top || pick(["tee", "tee", "polo"]), top);
    else if (look === "jacket") { const id = I.top || pick(s === "m" ? ["bomber", "leather", "denim", "tracktop", "bomber"] : ["bomber", "leather", "tracktop", "bomber"]); T(id, top); }
    else if (look === "coat") { T("under", lin(pick(["#d8d2c6", "#2b2d33", "#6a2f2f", "#8a8d92"], 2)), { fix: 1, vee: 1, deep: 1, low: s === "m" ? 1.10 : 1.05 }); T("coat", top); }
    else if (look === "parka") T("parka", top);
    else if (look === "puffer") T("puffer", top);
    else if (look === "suit") { full = true; T(I.top || (s === "m" ? pick(["suit", "suit2"]) : "suit"), top); }
    else if (look === "uniform") T(o.heavy ? "omon" : o.cold ? "copcoat" : "copshirt", o.heavy ? COP.heavy : o.cold ? COP.winter : COP.summer); // heavy — ОМОН: броня, шлем, балаклава
    else if (look === "work") { full = true; T("work", WHITE); }
    else T(I.top || (s === "m" ? pick(["sweater", "sweater", "shirt"]) : pick(["sweater", "knit", "shirt", "blouse"])), top);
    if (!full) {
      if (I.legs) T(I.legs, pants); else if (o.shorts) T(s === "m" ? "shorts" : "skirt", pants); else if (o.stripes) s === "m" ? T("track", pants, { layer: PART.m_track.alt }) : T("tight", pants); else if (look === "uniform") { T("cargo", o.heavy ? COP.heavy : COP.legs); L.at(-1).cut = o.heavy ? 1.0 : o.cold ? (s === "m" ? 0.90 : 0.85) : s === "m" ? 1.034 : 0.972; /* выше ремня и под полой брюк не видно */ } else if (look === "coat") T(s === "m" ? "trousers" : pick(["tight", "skirt"], 3), pants);
      else { const den = o.pantsFab === "denim" || pants[2] > pants[0] * 1.15; T(s === "m" ? (den ? pick(["jeans", "jeans", "jeans5"], 2) : pick(["cargo", "trousers", "track"], 2)) : pick(["tight", "ripped", "jeans1", "tight", "skirt"], 2), pants); }
    }
    if (look === "coat" || look === "parka") for (const q of L) if (PART[q.id].slot === "legs") { q.cut = s === "m" ? 0.87 : 0.80; if (look === "coat") q.far = s === "m" ? 0.72 : 0.68; /* вдали пальто проще, и бедро на шаге прокалывало бы полу */ } // под полами брюк не видно, а при ходьбе они лезли бы сквозь ткань
    const sewn = L.find((q) => /^._(tee|polo|shirt|sweater|bomber|tracktop|leather|fleece|hoodie)$/.test(q.id)); if (sewn) for (const q of L) if (PART[q.id].slot === "legs") { const y = lowest(sewn.id); if (sewn.id.endsWith("hoodie")) q.cut = y + 0.05; /* у худи резинка облегает сама, прячем только пояс */ else { q.waist = y; q.cut = y + (s === "m" ? 0.08 : 0.055); } }
    if (bare) add("arms", doll ? { ...doll } : { layer: H.layer }); const st = o.boots || o.cop ? "boots" : o.shoeLook || "sneakers", shoe = PART[`${s}_${I.feet}`] ? I.feet : s === "m" ? (st === "boots" ? "boots" : st === "shoes" ? "oxford" : lum(o.shoes || "#17181b") > 0.3 ? "tennis" : "run") : st === "boots" ? "boots" : pick(["tennis", "flat", "comfy"], 3);
    if (leg) add("legs", { layer: H.layer, low: (PART[`${s}_${shoe}`]?.shaft || SHAFT[shoe]) - 0.010, stiff: shoe === "boots", ...(doll || (s === "f" && look === "coat") ? { layer: PART.m_cap.layer, plain: 1, mat: "cloth", tint: doll ? doll.tint : [0.021, 0.02, 0.022], fix: 1, rough: doll ? 0.36 : 0.72 } : {}) }); // к пальто плотные колготки
    const lq = L.find((q) => PART[q.id].hem), slim = lq && /^f_(tight|ripped|jeans1)$/.test(lq.id), up = slim && shoe === "boots"; if (up) { lq.low = PART[`${s}_boots`].shaft - 0.012; lq.stiff = 1; } // под длинной штаниной носок не рисуем, иначе он торчит сквозь складки. Узкие джинсы заправлены в ботинки
    add(shoe, { tint: lin(o.shoes || "#17181b"), ...(lq && !up ? { under: lq.id } : {}) });
    // волосы и шапки
    const hat = o.heavy ? "helmet" : o.cop ? (o.cold ? "ushanka" : "cop") : o.hat || "none", style = o.hairStyle || (s === "f" ? "long" : "short"); let hn = HERO[s][style]; const deep = look === "puffer" || look === "hoodie" || look === "parka", high = deep || look === "coat";
    if (!o.hero) { if (s === "m" && style === "short") hn = f === 7 ? "curly" : pick(SHORTS, 1); if (s === "f" && (style === "long" || (high && style === "bob") || (look === "hoodie" && (style === "pony" || style === "wave")))) hn = pick(look === "hoodie" ? HOOD : high ? HIGH : LONGS, 1); /* хвост не проходит сквозь капюшон */ if (hn && (s === "m" ? f === 7 : f === 5) && hn !== "knot") hn = s === "f" && style !== "short" ? pick(["curly", "bun"], 2) : "curly"; }
    if (I.hair) hn = I.hair; const capped = hat !== "none", sock = o.mask === "balaclava" || o.mask === "nordic"; if (sock) hn = null; else if (capped && (hn || s === "f")) hn = s === "m" ? "under" : o.cop || o.suit || o.fest === "sneg" ? "bun" : deep ? "bob" : "low"; // под шапкой видны только виски, затылок и длинные пряди. К пышному вороту и капюшону каре: длинные волосы рвались бы об него
    if (hn) add("h_" + hn, { tint: hc, xf, ...(capped ? { hat: HATS[hat] ? hat : "cap" } : {}), ...(s === "f" && /^(long|wave|bob|curly|low)$/.test(hn) && deep ? { into: `f_${look}` } : {}) }); if (o.beard && s === "m" && !o.mask) { add("h_beard", { tint: hc.map((v) => v * 0.85), xf }); L[0].chin = { ...xf, col: hc, k: 0.62 }; }
    // кожа под волосами тоже цвета волос: сквозь пряди не светит лысина. У выбритых висков щетина
    if (style !== "bald" && !sock) { const mesh = L.find((q) => PART[q.id].slot === "hair"), k = !mesh || mesh.id === "m_h_under" ? 0.93 : mesh.id === "m_h_knot" ? 0.66 : 0.975, own = !!mesh && k > 0.95; L[0].scalp = { ...xf, col: own ? hc.map((v) => v * 0.36) : hc, k, mesh: own }; } // между прядями видны корни, а не голая кожа
    const hcol = lin(o.hatColor || "#23262c"); if (o.heavy) L.push({ id: o.visor ? "m_helmet2" : "m_helmet", tint: WHITE, xf: { ...xf, b: PART.m_head0 } }); else if (o.cop) L.push(hat === "cop" ? { id: "m_copcap", tint: lin("#101c38"), xf: { ...xf, b: PART.m_head0 } } : { id: "m_ushanka", tint: COP.winter, xf: { ...xf, b: PART.m_head0 } }); else if (hat === "beanie") add(`beanie${f}`, { tint: hcol }); else if (hat === "cap") L.push({ id: "m_cap", tint: hcol, xf: { ...xf, b: PART.m_head0 } });
    if (sock) L[0].wrap = SK[s].J[NAMES.indexOf("head")][1] + EYES[s][1] - 0.031; // лицо под балаклавой ниже глаз не рисуется: вдали подбородок прокалывал бы вязку
    if (HEADS.has(o.mask)) { const y = SK[s].J[NAMES.indexOf("head")][1] + EYES[s][1] - 0.075; for (let i = L.length - 1; i > 0; i--) if (HID.has(PART[L[i].id].slot)) L.splice(i, 1); Object.assign(L[0], { cut: y, far: y, scalp: null, chin: null }); add(o.mask, { tint: WHITE }); }
    else if (o.mask) add(`${MASKS[o.mask] ? o.mask : "bandana"}${f}`, { tint: lin(o.maskColor || MASKS[o.mask] || MASKS.bandana) });
    // фирменный вид: вещи из магазина несут знаки и узоры своего бренда
    const sx = s === "f" ? 1 : 0; if (!o.wear && !o.hero && !o.pup && !o.cop && !o.ghost && o.brand !== 0) { // прохожие: shop — любая вещь с вешалки, остальным подбираем по цвету
      const odds = { top: 0.7, over: 0.6, full: 0.5, legs: 0.4, feet: 0.6, hat: 0.7 }; L.forEach((q, i) => { const sl = PART[q.id].slot; if (q.fix || !odds[sl] || /^._(vest|work|cop)/.test(q.id)) return; const h = hash(rnd + sl), part = q.id.slice(2).replace(/^(beanie|cap)\d$/, "$1"); if ((h % 997) / 997 > odds[sl]) return; const v = o.shop ? brands.any(part, sx, ((h >>> 10) % 991) / 991) : brands.near(part, sx, { feet: o.shoes, legs: o.pants, hat: o.hatColor }[sl] || o.top || "#5a5f6a"); if (v) { q.pr = v.row; if (o.shop) q.tint = lin(v.it.color); } });
    }
    if (o.wear) { const R = { top: "top", over: "top", full: "top", legs: "pants", feet: "shoes", hat: "hat" }; for (const q of L) { const it = !q.fix && o.wear[R[PART[q.id]?.slot]]; if (it) q.pr = brands.row(it, sx); } }
    return L;
  }

  // ───────── скелет ─────────
  const SK = {}; for (const s of "mf") { const q = META.skel[s]; SK[s] = { J: q.J.map((a) => a.slice()), inv: q.M.map((a) => { const m = new M4(); m.set(a[0], a[3], a[6], a[9], a[1], a[4], a[7], a[10], a[2], a[5], a[8], a[11], 0, 0, 0, 1); return m; }) }; }
  // Тело слеплено с разведёнными руками. Когда рука опущена, опускается и ключица, а плечевой сустав уходит вниз и ближе к телу.
  // Без этого у всех стояли задранные прямоугольные плечи. SLOPE: на сколько метров внутрь, вниз и назад
  const SLOPE = { m: [0.016, 0.02, 0.004], f: [0.01, 0.014, 0.003] };
  for (const s of "mf") for (const x of "LR") {
    const { J, inv } = SK[s], C = J[BI["clav" + x]], A = J[BI["arm" + x]], sd = Math.sign(A[0]), d = [-sd * SLOPE[s][0], -SLOPE[s][1], SLOPE[s][2]], v0 = new V3(A[0] - C[0], A[1] - C[1], A[2] - C[2]), v1 = v0.clone().add(new V3(...d));
    inv[BI["clav" + x]].premultiply(new M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v0.normalize(), v1.normalize())));
    for (const n of ["arm", "fore", "hand", "fing", "tip", "thumb"]) { const p = J[BI[n + x]]; for (let k = 0; k < 3; k++) p[k] += d[k]; }
  }
  const motion = createMotion(THREE, META.skel, NAMES), fingers = createHands(THREE, META.fine);
  // старые позы нужны только прыжку и подкату в забеге
  function pose(h, phase, air, slide, fill, gait = 1) {
    if (!h.pc) return old.pose(h, phase, air, slide, fill, gait); if (h.fine || h.hold) fingers.rest(h);
    if (air || slide) { h.hips.position.copy(h.base); old.pose(h, phase, air, slide, fill, gait); return; }
    motion.pose(h, gait); h.bag?.userData.set(fill || 0, phase, gait);
  }
  const DARK = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); // своя на всех людей, чтобы three.js не перебирал настройки на каждом предмете
  // подробные уровни строятся, когда к человеку подошли, и не больше одного за проход: раньше каждый прохожий собирался целиком и игра дёргалась
  const FACE = new Set(["eyes", "brows", "lashes", "hair", "beard", "hat", "mask"]), EYES = { m: [0, 0.061, -0.097], f: [0, 0.057, -0.088] }; // глаза относительно сустава головы
  const chores = { on: null }; let born = 0; // очередь тяжёлых дел даёт город (city.js)
  const SHADE = 3, BALL = new THREE.Sphere(new V3(0, 0.95, 0), 1.5), STEP = [0, 4.5, 15, 36]; let built = -1;
  // костюм пришивается к каждому уровню; от первого лица борода и шапка не нужны
  function* sewn(list, k, o, first, fine) {
    const s = o.female ? "f" : "m", c = o.suit && costume(o.suit, s, k); if (!c) return yield* weldSteps(list, k, first, fine);
    const g = yield* weldSteps(list, k, true, fine), r = yield* graftSteps(g, s, o.first ? c.items.filter((q) => q.bone !== "head" && q.bone !== "chest") : c.items, c.paint), A = r.attributes.aMat.array, n = A.length / 4; // краске нужны номера вещей, а шейдеру героя нет
    for (let i = 0; i < n; i++) A[i * 4 + 2] = 0; r.setAttribute("aPr", new THREE.BufferAttribute(new Uint16Array(n), 1)); return r;
  }
  function* levels(list, o, full, fine) { if (o.single || o.first) return [yield* sewn(list, 0, o, false, fine)]; const L = []; for (const k of [0, 1, 2, 3]) L.push(k > 1 || full ? yield* sewn(list, k, o, false, k ? null : fine) : null); return L; }
  const make = (o) => finish(makeSteps(o));
  function* makeSteps(o0) {
    const suit = o0.mask === "ded" ? (o0.female ? "sneg" : "ded") : null, o = suit ? { ...o0, ...PLAIN, ...SUIT[suit] } : o0; o.suit = suit;
    // first: своё тело от первого лица. Всё, что выше шеи, не рисуется, но в тени голова на месте
    const s = o.female ? "f" : "m", { J, inv } = SK[s], whole = dress(o), list = o.first ? whole.filter((q) => !FACE.has(PART[q.id].slot)).map((q) => (PART[q.id].slot === "head" ? { ...q, cut: J[BI.neck][1] - 0.02, scalp: null, chin: null } : q)) : whole, full = o.single || o.chain || (o.lodDist || 0) >= 60, fine = (o.first || o.fine) && META.fine ? s : null, geo = yield* levels(list, o, full, fine), mats = o.ghost ? [GHOST.body, GHOST.hair] : [MATS.body, MATS.hair], shg = o.first ? { 1: yield* sewn(whole, 1, { ...o, first: false }), 3: yield* sewn(whole, 3, { ...o, first: false }) } : geo; yield "скелет";
    const bones = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }); NAMES.forEach((n, i) => { const p = META.par[i], a = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const digits = fine ? [0, 1].map((r) => fingers.bones(bones[r ? BI.handR : BI.handL], s, r)) : null, invs = fine ? [...inv, ...fingers.inverse(inv[BI.handL], s, 0), ...fingers.inverse(inv[BI.handR], s, 1)] : inv;
    const root = new THREE.Group(), inner = new THREE.Group(), skel = new THREE.Skeleton(fine ? [...bones, ...digits[0], ...digits[1]] : bones, invs), lod = new THREE.LOD(), mesh = geo.map((g) => { const m = new THREE.SkinnedMesh(g || geo[2], mats); m.castShadow = !!o.single && !o.ghost; m.receiveShadow = true; m.boundingSphere = BALL; return m; });
    root.add(inner); inner.add(bones[0]); const far = (o.lodDist || 26) / 26; mesh.forEach((m, k) => lod.addLevel(m, STEP[k] * far)); inner.add(lod);
    const asked = [], mine = ++born; let dead = false; if (!full) lod.update = function (cam) {
      THREE.LOD.prototype.update.call(this, cam); const k = this.getCurrentLevel(), f = renderer.info.render.frame; if (geo[k] || asked[k]) return; const put = (g) => { if (dead) g.dispose(); else mesh[k].geometry = geo[k] = g; };
      if (chores.on) { asked[k] = true; chores.on.add(`человек ${mine}-${k}`, 0.4, sewn(list, k, o), put); } else if (f !== built) { built = f; put(finish(sewn(list, k, o))); }
    };
    // тень отбрасывает упрощённая копия: в кадре её нет, её видят только карты теней
    const dark = []; if (!o.single && !o.ghost) { const sh = new THREE.LOD(); for (const [k, d] of [[full ? 1 : 2, 0], [3, 15 * Math.min(far, 2)]]) { const m = new THREE.SkinnedMesh(shg[k], mats[0]); m.castShadow = true; m.customDepthMaterial = DARK; m.boundingSphere = BALL; m.layers.set(SHADE); sh.addLevel(m, d); dark.push(m); } sh.addLevel(new THREE.Object3D(), 60 * Math.max(1, far * 0.6)); inner.add(sh); }
    inner.updateMatrixWorld(true); for (const m of [...mesh, ...dark]) m.bind(skel, new M4());
    const bone = (n) => bones[BI[n]], h = {
      root, inner, mesh: mesh[0], bones, torso: bone("spine"), chest: bone("chest"), head: bone("head"), neck: bone("neck"), hips: bone("hips"), legs: [bone("legL"), bone("legR")], knees: [bone("shinL"), bone("shinR")], feet: [bone("footL"), bone("footR")], toes: [bone("toeL"), bone("toeR")],
      arms: [bone("armL"), bone("armR")], elbows: [bone("foreL"), bone("foreR")], hands: [bone("handL"), bone("handR")], fingers: [[bone("fingL"), bone("tipL")], [bone("fingR"), bone("tipR")]], clav: [bone("clavL"), bone("clavR")], thumbs: [bone("thumbL"), bone("thumbR")], female: s === "f", look: o, pc: true, bag: null, base: bone("hips").position.clone(), rnd: hash(o.uid || [o.top, o.pants, o.skin, o.hair, o.look, o.seed].join()),
      len: [Math.hypot(...J[BI.foreL].map((x, i) => x - J[BI.armL][i])), Math.hypot(...J[BI.handL].map((x, i) => x - J[BI.foreL][i]))],
      eye: EYES[s], first: !!o.first, fine: digits && digits.map((b) => ({ b })), dispose() { dead = true; chores.on?.drop((j) => j.key.startsWith(`человек ${mine}-`)); geo.forEach((g) => g?.dispose()); if (o.first) for (const k in shg) shg[k].dispose(); skel.dispose(); },
    };
    if (o.first) { h.list = list; if (o.bag) setBag(h, o.bag === true ? "pack" : o.bag); return h; } if (o.glasses || o.shades || o.bag || o.chain) yield "тело";
    const whole1 = HEADS.has(o.mask); if (!whole1 && (o.hat === "bucket" || o.hat === "fedora")) brim(h, s, list, o.hat, o.hatColor); if (!whole1 && (o.glasses || o.shades)) glasses(h, s, list, o.glasses || "shades", o.glassesColor); if (o.chain) chain(h, s, geo[0], o.chain, (o.lodDist || 0) > 60, o.chainK);
    h.list = list; if (o.bag) setBag(h, o.bag === true ? "pack" : o.bag); return h;
  }
  // ───────── сумки: лямки ложатся по настоящей одежде этого человека ─────────
  const shells = new Map(), TOPS = new Set(["top", "over", "full", "vest"]);
  function shellOf(h) {
    const s = h.female ? "f" : "m", mine = h.list.filter((q) => TOPS.has(PART[q.id]?.slot)), key = "pc" + mine.map((q) => q.id + (q.grow || "")).join(); let r = shells.get(key); if (r) return r;
    const { J, inv } = SK[s], A = new Set([BI.armL, BI.armR, BI.foreL, BI.foreR, BI.handL, BI.handR]), v = new V3(), t = new V3();
    // треугольники груди и спины в стойке «руки вниз», рукава не нужны
    const tris = (L) => { const g = weld(L, 1), P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index.array, X = new Float32Array(P.count * 3), ok = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { let a = 0, x = 0, y = 0, z = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), b = si.getComponent(i, k); if (!w) continue; if (A.has(b)) a += w; t.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(inv[b]); x += (t.x + J[b][0]) * w; y += (t.y + J[b][1]) * w; z += (t.z + J[b][2]) * w; } X.set([x, y, z], i * 3); ok[i] = a < 0.55 && y > 0.95; } const T = []; for (let i = 0; i < ix.length; i += 3) if (ok[ix[i]] && ok[ix[i + 1]] && ok[ix[i + 2]]) T.push(ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3); g.dispose(); return { X, T }; };
    const M = [tris(mine.length ? mine : [{ id: s + "_tee" }]), tris([{ id: s + "_tee" }])], Z0 = -0.03;
    // самое дальнее пересечение луча с одеждой: лямка ложится поверх всего, капюшон под ней прижат
    const cast = ({ X, T }, ox, oy, oz, dx, dy, dz) => { let best = 0; for (let i = 0; i < T.length; i += 3) { const a = T[i], b = T[i + 1], c = T[i + 2], e1x = X[b] - X[a], e1y = X[b + 1] - X[a + 1], e1z = X[b + 2] - X[a + 2], e2x = X[c] - X[a], e2y = X[c + 1] - X[a + 1], e2z = X[c + 2] - X[a + 2], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue; const tx = ox - X[a], ty = oy - X[a + 1], tz = oz - X[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < -1e-4 || u > 1.0001) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = (dx * qx + dy * qy + dz * qz) / det; if (w < -1e-4 || u + w > 1.0001) continue; const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t > best) best = t; } return best; };
    const hit = (ox, oy, oz, dx, dy, dz) => cast(M[0], ox, oy, oz, dx, dy, dz) || cast(M[1], ox, oy, oz, dx, dy, dz);
    const surf = (a, y) => { const dx = Math.sin(a), dz = -Math.cos(a), b = cast(M[1], 0, y, Z0, dx, 0, dz), g = cast(M[0], 0, y, Z0, dx, 0, dz), r = g - b > 0.035 || !g ? b + 0.02 : g; return [dx * r, y, Z0 + dz * r]; };
    r = { key, surf, hit, at: J[BI.chest] }; shells.set(key, r); return r;
  }
  function setBag(h, kind) {
    if (!h.pc) return old.setBag(h, kind); if ((h.bag?.userData.kind || "") === (kind || "")) return; h.bag?.parent?.remove(h.bag);
    h.bag = kind ? old.bagModel(kind, { female: h.female, ghost: !!h.look.ghost, ...shellOf(h) }) : null; if (h.bag) h.chest.add(h.bag);
  }
  // ───────── очки и цепь: садятся по лицу и по одежде ─────────
  const shiny = [], shine = (p) => { const m = new THREE.MeshStandardMaterial({ envMapIntensity: 1.2, ...p }); shiny.push(m); return m; }, setEnv = (e) => { for (const m of shiny) { m.envMap = e; m.needsUpdate = true; } };
  const TM = { frame: shine({ color: "#0c0d0f", roughness: 0.22 }), wire: shine({ color: "#d2a648", roughness: 0.24, metalness: 1 }), dark: shine({ color: "#08090b", roughness: 0.05, metalness: 0.55, side: THREE.DoubleSide }), clear: shine({ color: "#0b0e11", roughness: 0.03, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), mirror: shine({ color: "#26303c", roughness: 0.06, metalness: 0.9, side: THREE.DoubleSide }), rose: shine({ color: "#d98f73", roughness: 0.2, metalness: 1 }), black: shine({ color: "#24252a", roughness: 0.28, metalness: 0.9 }), gold: shine({ color: "#e2ad3e", roughness: 0.2, metalness: 1 }), steel: shine({ color: "#cfd3d8", roughness: 0.2, metalness: 1 }) };
  const verts = (id) => { const [o, n] = PART[id].lods[0]; return [new Int16Array(BIN, o, n * 4), n]; }, faceAt = new Map(), specs = new Map();
  // где на этом лице глаза и виски
  function faceOf(s, f) {
    const key = s + f; let r = faceAt.get(key); if (r) return r; let [p, n] = verts(`${s}_eyes${f}`), x = 0, y = 0, c = 0, z = 9, w = 0;
    for (let j = 0; j < n; j++) { const X = p[j * 4] / 16000; if (X < 0.004) continue; x += X; y += p[j * 4 + 1] / 16000; c++; z = Math.min(z, p[j * 4 + 2] / 16000); } x /= c; y /= c; [p, n] = verts(`${s}_head${f}`); const hz = PART[`${s}_head${f}`].c[2];
    for (let j = 0; j < n; j++) { const Z = p[j * 4 + 2] / 16000; if (Math.abs(p[j * 4 + 1] / 16000 - y - 0.006) < 0.01 && Z > z + 0.03 && Z < hz - 0.004) w = Math.max(w, Math.abs(p[j * 4] / 16000)); }
    r = { x, y, z, w: w || 0.072, hz }; faceAt.set(key, r); return r;
  }
  const tints = new Map(), tint = (base, c) => { if (!c) return base; const k = base.uuid + c; let m = tints.get(k); if (!m) { m = base.clone(); m.color.set(c); shiny.push(m); tints.set(k, m); } return m; };
  // shades: пластик, aviator: капля в тонкой оправе, sport: сплошной щиток, specs: круглая проволочная оправа
  function glasses(h, s, list, kind, color) {
    const f = +(/_head(\d+)$/.exec(list.find((q) => /_head\d+$/.test(q.id)).id)[1]), key = s + f + kind; let G = specs.get(key);
    if (!G) {
      const e = faceOf(s, f), specsK = kind === "specs", avi = kind === "aviator", sport = kind === "sport", wire = specsK || avi, rx = specsK ? 0.0232 : avi ? 0.0272 : sport ? 0.0292 : 0.0262, ry = specsK ? 0.0205 : avi ? 0.0232 : sport ? 0.0176 : 0.0198, pw = specsK ? 2.3 : avi ? 2.5 : 3.1, cx = e.x + (specsK ? 0.0015 : avi ? 0.0045 : sport ? 0.0022 : 0.004), cy = e.y - 0.0015, z0 = e.z - 0.0145, tube = wire ? 0.0009 : 0.0021, rim = [], N = 44;
      for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = Math.pow(Math.pow(Math.abs(ca), pw) + Math.pow(Math.abs(sa), pw), -1 / pw), X = ca * k * rx, Y = sa * k * ry; rim.push(avi ? new V3(X * (1 + 0.1 * (Y / ry)) - Math.max(0, -Y / ry) * 0.0022, Y * (Y < 0 ? 1.12 : 0.82) - Math.max(0, X / rx) * 0.002, 0) : sport ? new V3(X * (1 + 0.05 * (Y / ry)), Y * (1 - 0.16 * (X / rx)) + (X / rx) * 0.0022, 0) : new V3(X * (wire ? 1 : 1 + 0.12 * (Y / ry)), Y, 0)); }
      const parts = [], lens = [], wrap = (x) => Math.max(0, Math.abs(x) - 0.012) ** 2 * (sport ? 5.2 : 3.2); // оправа чуть обнимает лицо
      const put = (g, list) => { g.deleteAttribute("uv"); list.push(g.index ? g.toNonIndexed() : g); };
      for (const q of [-1, 1]) {
        const at = (v) => new V3(q * (cx + v.x), cy + v.y, z0 + wrap(cx + v.x)); const C = new THREE.CatmullRomCurve3(rim.map(at), true); put(new THREE.TubeGeometry(C, 72, tube, wire ? 6 : 8, true), parts);
        const sh = new THREE.ShapeGeometry(new THREE.Shape(rim.map((v) => new THREE.Vector2(v.x * 0.97, v.y * 0.97))), 8), P = sh.attributes.position; for (let i = 0; i < P.count; i++) { const v = at(new V3(P.getX(i), P.getY(i), 0)); P.setXYZ(i, v.x, v.y, v.z + 0.0004); } sh.computeVertexNormals(); put(sh, lens);
        const X = cx + rx, zh = z0 + wrap(X), T = [[X - 0.001, cy + ry * 0.42, zh], [Math.max(X + 0.004, e.w - 0.001), cy + ry * 0.46, zh + 0.009], [e.w + 0.0035, cy + ry * 0.4, e.hz - 0.03], [e.w + 0.004, cy + ry * 0.28, e.hz + 0.004], [e.w + 0.002, cy - ry * 1.1, e.hz + 0.026]].map(([a, b, c]) => new V3(q * a, b, c));
        put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(T, false, "catmullrom", 0.35), 40, wire ? 0.0011 : 0.0021, 6), parts);
      }
      const bx = cx - rx + 0.0012, by = cy + ry * (wire ? 0.18 : 0.38); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(-bx, by, z0), new V3(0, by + 0.0035, z0 - 0.0022), new V3(bx, by, z0)]), 14, wire ? 0.001 : 0.0023, 7), parts);
      const join = (L) => { const g = new THREE.BufferGeometry(); for (const k of ["position", "normal"]) { const a = new Float32Array(L.reduce((q, x) => q + x.attributes[k].array.length, 0)); let o = 0; for (const x of L) { a.set(x.attributes[k].array, o); o += x.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); } const J = META.skel[s].J[BI.head]; g.translate(-J[0], -J[1], -J[2]); return g; };
      G = { f: join(parts), l: join(lens), wire, clear: specsK }; specs.set(key, G);
    }
    const g = new THREE.Group(), a = new THREE.Mesh(G.f, G.wire ? TM.wire : tint(TM.frame, color)), b = new THREE.Mesh(G.l, G.clear ? TM.clear : kind === "sport" ? tint(TM.mirror, color) : TM.dark); a.castShadow = b.castShadow = !G.clear; g.add(a, b); h.head.add(g);
  }
  // панама и шляпа: тело вращения по размеру головы, тулья чуть вытянута вперёд-назад
  const hats = new Map(), hatM = new Map();
  function brim(h, s, list, kind, color = "#23262c") {
    const H = PART[list.find((q) => /_head\d+$/.test(q.id)).id], key = s + H.layer + kind; let g = hats.get(key);
    if (!g) {
      const f = kind === "fedora", c = H.c, k = H.s, up = s === "f" ? 1.045 : 1, pr = f ? [[1.62, 0.012], [1.64, 0.015], [1.6, 0.017], [1.3, 0.001], [1.05, -0.001], [1.02, 0.004], [1.0, 0.03], [0.96, 0.075], [0.9, 0.098], [0.8, 0.108], [0.55, 0.1], [0.3, 0.096], [0.001, 0.095]] : [[1.4, -0.05], [1.42, -0.048], [1.4, -0.044], [1.2, -0.02], [1.04, 0.0], [1.015, 0.004], [0.98, 0.035], [0.93, 0.072], [0.88, 0.082], [0.8, 0.0855], [0.4, 0.088], [0.001, 0.0885]];
      const L = new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 56), P = L.attributes.position, rx = 0.0855 * k[0] * up, rz = 0.1045 * k[2] * up, cy = c[1] + 0.05 * k[1], cz = c[2] + 0.0125;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, -z); let Y = y * k[1] * up, q = 1; if (f && r > 1.03) Y += Math.cos(2 * a) * -0.014 * (r - 1.03) / 0.6; if (f && y > 0.05) { q = 1 - 0.13 * Math.max(0, Math.cos(a)) * Math.min(1, (y - 0.05) / 0.04); Y -= Math.exp(-((x / 0.16) ** 2)) * 0.013 * Math.min(1, (y - 0.05) / 0.045); } P.setXYZ(i, x * rx * q, cy + Y, z * rz + cz); }
      L.computeVertexNormals(); const J = META.skel[s].J[BI.head]; L.translate(-J[0], -J[1], -J[2]); g = L; if (f) { const b = new THREE.CylinderGeometry(1.003, 1.024, 0.024, 56, 1, true); b.scale(rx, k[1] * up, rz); b.translate(0, cy + 0.0165, cz); b.translate(-J[0], -J[1], -J[2]); g.userData.band = b; } hats.set(key, g);
    }
    let m = hatM.get(color + kind); if (!m) { m = TX.mat(kind === "fedora" ? "wool" : "denim", { nk: 0.8, size: 0.24, rough: 0.92, macro: 0 }); m.color.set(color); m.side = THREE.DoubleSide; hatM.set(color + kind, m); }
    const o3 = new THREE.Mesh(g, m); o3.castShadow = true; h.head.add(o3); if (g.userData.band) h.head.add(new THREE.Mesh(g.userData.band, TM.black));
  }
  // цепь лежит на том, что надето: ищем, где поверхность одежды вокруг шеи
  function chain(h, s, geo, color, fine, K = 1) {
    const J = META.skel[s].J, nz = J[BI.neck][2] - 0.004, P = geo.attributes.position.array, ix = geo.index.array, end = geo.groups[0].count, N = 60, yb = J[BI.neck][1] + 0.004, yf = s === "f" ? 1.335 : 1.345, R = new Float32Array(N), Y = new Float32Array(N);
    for (let k = 0; k < N; k++) Y[k] = yf + (yb - yf) * Math.pow((1 - Math.cos((k / N) * Math.PI * 2)) / 2, 0.62);
    for (let i = 0; i < end; i++) { const j = ix[i] * 3, y = P[j + 1]; if (y < yf - 0.02 || y > yb + 0.02) continue; const x = P[j], z = P[j + 2] - nz, r = Math.hypot(x, z); if (r > 0.2) continue; const k = Math.round((Math.atan2(x, -z) / (Math.PI * 2) + 1) * N) % N; for (let q = -1; q <= 1; q++) { const m = (k + q + N) % N; if (Math.abs(Y[m] - y) < 0.014 && r > R[m]) R[m] = r; } }
    const neck = 0.066; for (let k = 0; k < N; k++) R[k] = Math.max(neck, Math.min(R[k] || neck, 0.078 + 0.078 * Math.pow(Math.cos((k / N) * Math.PI * 2) * 0.5 + 0.5, 1.5))); // к бокам уходит под ворот и капюшон
    const pt = []; for (let k = 0; k < N; k++) { let r = 0, w = 0; for (let q = -3; q <= 3; q++) { const g = 4 - Math.abs(q); r += R[(k + q + N) % N] * g; w += g; } const a = (k / N) * Math.PI * 2; r = r / w + 0.0045; pt.push(new V3(Math.sin(a) * r, Y[k], -Math.cos(a) * r + nz)); }
    const C = new THREE.CatmullRomCurve3(pt, true), o3 = J[BI.chest]; let g;
    if (!fine) g = new THREE.TubeGeometry(C, 80, 0.0032 * K, 5, true);
    else {
      const len = C.getLength(), n = Math.round(len / (0.0074 * K)), one = new THREE.TorusGeometry(0.0046 * K, 0.0014 * K, 6, 12), m = new M4(), X = new V3(), Z = new V3(), Yv = new V3(), c0 = new V3(0, 0, nz), M = one.attributes.position.count, p = new Float32Array(n * M * 3), nn = new Float32Array(n * M * 3), id = []; const v = new V3();
      for (let i = 0; i < n; i++) { const u = i / n, q = C.getPointAt(u); X.copy(C.getTangentAt(u)); c0.y = q.y; Z.copy(q).sub(c0).normalize(); Yv.crossVectors(Z, X).normalize(); Z.crossVectors(X, Yv); m.makeBasis(X, Yv, Z).multiply(new M4().makeRotationX(i % 2 ? 0.62 : -0.62)).multiply(new M4().makeScale(1.3, 1, 1)).setPosition(q); for (let j = 0; j < M; j++) { v.fromBufferAttribute(one.attributes.position, j).applyMatrix4(m).toArray(p, (i * M + j) * 3); v.fromBufferAttribute(one.attributes.normal, j).transformDirection(m).toArray(nn, (i * M + j) * 3); } for (const k of one.index.array) id.push(k + i * M); }
      g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nn, 3)); g.setIndex(id);
    }
    g.translate(-o3[0], -o3[1], -o3[2]); col.set(typeof color === "string" ? color : "#e2ad3e"); const hsl = col.getHSL({}); const m = new THREE.Mesh(g, typeof color !== "string" ? TM.gold : hsl.l < 0.12 ? TM.black : hsl.s < 0.22 ? TM.steel : hsl.h < 0.07 || hsl.h > 0.9 ? TM.rose : TM.gold); m.castShadow = true; h.chest.add(m); const d = h.dispose; h.dispose = () => { g.dispose(); d(); };
  }
  const costume = createCostumes(THREE, SK, NAMES, { m: PART.m_under?.layer, f: PART.f_under?.layer }), crowdKit = createMob(THREE, { brands, META, NAMES, SK, motion, weldSteps, dress, bodyMat, wear: function* (g, s, kind, lod) { const c = kind && costume(kind, s, lod); if (c) yield "костюм"; return c ? yield* graftSteps(g, s, c.items, c.paint) : g; } });
  return { ...old, brands, chores, makeSteps, dressed: () => sum.k / Math.max(1, sum.n), grip: (h, s, k, name) => (h.pc ? fingers.grip(h, s, k, name) : old.grip(h, s, k)), gripMix: (h, s, a, b, k) => h.pc && fingers.mix(h, s, a, b, k), knuckle: fingers.knuckle, dither: (v) => { U.uDith.value = v; }, make, pose, setBag, setEnv, motion, dress, crowdKit, rig: { SK, NAMES, par: META.par, motion }, blades, MATS: { ...old.MATS, people: MATS }, ready, old };
}
