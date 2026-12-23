// Люди ПК-версии: модели MakeHuman с настоящей одеждой. Данные собирает pc/tools/people, тут их склеиваем в одного человека:
// голова + кисти + верх + низ + обувь + волосы + головной убор. Скелет и позы те же, что у старых людей (human.js),
// поэтому всё, что двигает руки и ноги, работает без переделок.
import { createHumans } from "./human.js";
import { createMotion } from "./motion.js";
import { createMob } from "./mob.js";

const BASE = "/assets/people/";
const [META, BIN] = await Promise.all([fetch(BASE + "people.json").then((r) => r.json()), fetch(BASE + "people.bin").then((r) => r.arrayBuffer())]);
const PART = META.parts, NAMES = META.bones, BI = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const TYPE = { cloth: 0, skin: 1, hair: 2, eye: 3 };

// ───────── текстуры: стопки картинок одного размера ─────────
function stack(THREE, renderer, w, h, names, dir, srgb, note) {
  const gl = renderer.getContext(), tex = new THREE.DataArrayTexture(null, 1, 1, names.length), p = renderer.properties.get(tex), t = gl.createTexture(), lv = Math.floor(Math.log2(Math.max(w, h))) + 1;
  const bind = () => { renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); };
  p.__webglTexture = t; p.__webglInit = true; bind(); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, names.length);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const one = async (n, i) => {
    const b = await createImageBitmap(await (await fetch(`${BASE}${dir}${n}.webp`)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: "flipY" });
    bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); note?.();
  };
  const ready = Promise.all(names.map(one)).then(() => { bind(); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.resetState(); });
  return { tex, ready };
}

export function createPeople(THREE, TX, renderer) {
  const old = createHumans(THREE, TX), V3 = THREE.Vector3, M4 = THREE.Matrix4, L = META.layers;
  const cloth = stack(THREE, renderer, 1024, 1024, L.cloth, "cloth/", true), clothn = stack(THREE, renderer, 1024, 1024, L.cloth, "clothn/", false), skin = stack(THREE, renderer, 2048, 1024, L.skin, "skin/", true), skinn = stack(THREE, renderer, 2048, 1024, ["skinn"], "", false), hair = stack(THREE, renderer, 1024, 1024, L.hair, "hair/", true);
  const ready = Promise.all([cloth, clothn, skin, skinn, hair].map((q) => q.ready)), U = { tCloth: { value: cloth.tex }, tClothN: { value: clothn.tex }, tSkin: { value: skin.tex }, tSkinN: { value: skinn.tex }, tHair: { value: hair.tex }, uSnow: TX.U.uSnow || { value: 0 }, uWet: TX.U.uWet || { value: 0 } };

  // ───────── материал ─────────
  const PARS = `
attribute vec4 aMat; attribute vec4 aTint; attribute vec2 aUV; varying vec2 vPU; varying vec4 vPM; varying vec4 vPT; varying vec3 vPN;`;
  function bodyMat(o = {}, isHair = false) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: isHair ? THREE.DoubleSide : THREE.FrontSide, ...o });
    m.customProgramCacheKey = () => "people1" + (isHair ? "h" : "b"); if (isHair) m.defines = { HAIR: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>" + PARS).replace("#include <begin_vertex>", "#include <begin_vertex>\nvPU = aUV; vPM = aMat; vPT = aTint; vPN = normal;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray tCloth, tClothN, tSkin, tSkinN, tHair; uniform float uSnow, uWet; varying vec2 vPU; varying vec4 vPM; varying vec4 vPT; varying vec3 vPN;
float pSkin = 0.0, pAO = 1.0, pRough = 0.9;
vec3 skinNL(float d) { return saturate(vec3(d + 0.30, d + 0.10, d + 0.055) / vec3(1.30, 1.10, 1.055)); }`)
        .replace("#include <map_fragment>", `
int pTy = int(vPM.x + 0.5); float pLay = floor(vPM.y + 0.5); vec2 pdx = dFdx(vPU), pdy = dFdy(vPU); vec3 pTint = vPT.rgb * vPT.rgb; pAO = vPT.a; vec4 pNT = vec4(0.5, 0.5, 0.9, 1.0);
#ifdef HAIR
{ vec4 c = textureGrad(tHair, vec3(vPU, pLay), pdx * 0.7, pdy * 0.7); if (c.a < 0.42) discard; diffuseColor.rgb = min(c.rgb * 4.67, vec3(3.0)) * pTint; pNT.z = 0.52; }
#else
if (pTy == 1) { vec4 c = textureGrad(tSkin, vec3(vPU, pLay), pdx * 0.6, pdy * 0.6); pNT = textureGrad(tSkinN, vec3(vPU, 0.0), pdx * 0.6, pdy * 0.6); diffuseColor.rgb = c.rgb * pTint; pSkin = 1.0; pNT.z = mix(0.62, 0.36, pNT.z); }
else { vec4 c = textureGrad(tCloth, vec3(vPU, pLay), pdx * 0.7, pdy * 0.7); pNT = textureGrad(tClothN, vec3(vPU, pLay), pdx * 0.7, pdy * 0.7); diffuseColor.rgb = c.rgb * mix(vec3(1.0), pTint * 4.67, c.a); if (vPM.w > 0.5) pNT.z = vPM.w / 255.0; }
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.92), uSnow * smoothstep(0.62, 0.95, vPN.y) * (1.0 - pSkin) * 0.75);
pRough = mix(pNT.z, min(pNT.z, 0.45), uWet * 0.55 * (1.0 - pSkin));`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = pRough;")
        .replace("#include <normal_fragment_maps>", `
{ vec3 e1 = dFdx(-vViewPosition), e2 = dFdy(-vViewPosition), q1 = cross(e2, normal), q2 = cross(normal, e1); vec3 tt = q1 * pdx.x + q2 * pdy.x, bb = q1 * pdx.y + q2 * pdy.y; float dd = max(dot(tt, tt), dot(bb, bb)), sc = dd == 0.0 ? 0.0 : inversesqrt(dd); vec2 nn = pNT.xy * 2.0 - 1.0; normal = normalize(tt * sc * nn.x + bb * sc * nn.y + normal * sqrt(max(0.1, 1.0 - dot(nn, nn)))); }`)
        .replace("#include <aomap_fragment>", `
{ float ao = pAO * pNT.a; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(1.0, ao, 0.4); reflectedLight.directSpecular *= ao;
 float fr = pow(1.0 - saturate(dot(normal, geometryViewDir)), 4.0); reflectedLight.indirectDiffuse *= 1.0 + fr * (1.0 - pSkin) * 1.1; }`);
      // кожа: свет заходит за границу тени красноватым
      sh.fragmentShader = sh.fragmentShader.replace("#include <lights_physical_pars_fragment>", THREE.ShaderChunk.lights_physical_pars_fragment.replace("reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );", "reflectedLight.directDiffuse += mix(vec3(dotNL), skinNL(dot(geometryNormal, directLight.direction)), pSkin) * directLight.color * BRDF_Lambert( material.diffuseColor );"));
    };
    return m;
  }
  const MATS = { body: bodyMat(), hair: bodyMat({}, true) }, GHOST = { body: bodyMat({ transparent: true, opacity: 0.35, depthWrite: false }), hair: bodyMat({ transparent: true, opacity: 0.35, depthWrite: false }, true) };

  // ───────── склейка ─────────
  const col = new THREE.Color(), WHITE = [1, 1, 1], lin = (h, k = 1) => { col.set(h); return [col.r * k, col.g * k, col.b * k]; }, enc = (x) => Math.max(0, Math.min(255, Math.round(Math.sqrt(x) * 255)));
  const cache = new Map();
  // list: [{ id, tint, uv, rough, xf }], lod 0..2 → геометрия из двух групп: плотное и волосы
  function weld(list, lod, slots = false) {
    const parts = list.map((q) => ({ ...q, m: PART[q.id] })).filter((q) => q.m), ord = [...parts.filter((q) => q.m.mat !== "hair"), ...parts.filter((q) => q.m.mat === "hair")];
    let nv = 0, ni = 0; for (const q of ord) { q.l = q.m.lods[lod]; nv += q.l[1]; ni += q.l[2]; }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), T = new Uint16Array(nv * 2), SI = new Uint8Array(nv * 4), SW = new Uint8Array(nv * 4), C = new Uint8Array(nv * 4), A = new Uint8Array(nv * 4), IX = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0, solid = 0;
    for (const q of ord) {
      const [o, n, k, big] = q.l, p = new Int16Array(BIN, o, n * 4), nr = new Int8Array(BIN, o + n * 8, n * 4), uv = new Uint16Array(BIN, o + n * 12, n * 2), si = new Uint8Array(BIN, o + n * 16, n * 4), sw = new Uint8Array(BIN, o + n * 20, n * 4), ix = big ? new Uint32Array(BIN, o + n * 24, k) : new Uint16Array(BIN, o + n * 24, k);
      const t = q.tint || WHITE, r = enc(t[0]), g = enc(t[1]), b = enc(t[2]), ty = TYPE[q.m.mat], ly = q.layer ?? q.m.layer, x = q.xf, uo = q.uv ? [q.uv[0] * 65535, q.uv[1] * 65535] : [0, 0], gr = q.grow || 0, sl = slots && !q.fix ? { top: 1, over: 1, full: 1, legs: 2, hair: 4, brows: 4, feet: 5 }[q.m.slot] || 0 : 0;
      for (let j = 0; j < n; j++) {
        let X = p[j * 4] / 16000, Y = p[j * 4 + 1] / 16000, Z = p[j * 4 + 2] / 16000; if (x) { X = x.c[0] + (X - x.c0[0]) * x.s[0]; Y = x.c[1] + (Y - x.c0[1]) * x.s[1]; Z = x.c[2] + (Z - x.c0[2]) * x.s[2]; }
        if (gr) { X += nr[j * 4] / 127 * gr; Y += nr[j * 4 + 1] / 127 * gr; Z += nr[j * 4 + 2] / 127 * gr; }
        const a = v + j; P[a * 3] = X; P[a * 3 + 1] = Y; P[a * 3 + 2] = Z; N[a * 4] = nr[j * 4]; N[a * 4 + 1] = nr[j * 4 + 1]; N[a * 4 + 2] = nr[j * 4 + 2];
        T[a * 2] = uv[j * 2] + uo[0]; T[a * 2 + 1] = uv[j * 2 + 1] + uo[1]; C[a * 4] = r; C[a * 4 + 1] = g; C[a * 4 + 2] = b; C[a * 4 + 3] = nr[j * 4 + 3] * 2 + 1; A[a * 4] = ty; A[a * 4 + 1] = ly; A[a * 4 + 2] = sl; A[a * 4 + 3] = q.rough ? q.rough * 255 : 0;
      }
      SI.set(si, v * 4); SW.set(sw, v * 4); for (let j = 0; j < k; j++) IX[i + j] = ix[j] + v; v += n; i += k; if (q.m.mat !== "hair") solid = i;
    }
    const g = new THREE.BufferGeometry(), at = (n, a, s, z) => g.setAttribute(n, new THREE.BufferAttribute(a, s, z));
    at("position", P, 3); at("normal", N, 4, true); at("aUV", T, 2, true); at("skinIndex", SI, 4); at("skinWeight", SW, 4, true); at("aTint", C, 4, true); at("aMat", A, 4); g.setIndex(new THREE.BufferAttribute(IX, 1));
    g.addGroup(0, solid, 0); if (ni > solid) g.addGroup(solid, ni - solid, 1); g.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.4); return g;
  }

  // ───────── из старого описания человека в список вещей ─────────
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const lum = (h) => { col.set(h); return col.r * 0.3 + col.g * 0.6 + col.b * 0.1; };
  const HERO = { m: { short: "short04", side: "short03", curly: "short01", buzz: null, bald: null, knot: ["bun", "knot"], long: "short02", bob: "short03", pony: ["bun", "knot"], bun: ["bun", "knot"] }, f: { long: "long01", bob: "bob01", pony: "ponytail01", bun: "braid01", short: "elvs_short_daisy_hair", side: "bob02", curly: "elvs_ashley_may_hair", buzz: null, bald: null, knot: "ponytail01" } };
  const LONGS = ["long01", "elvs_adrienne_hair", "elvs_hazel_hair", "elvs_ashley_may_hair"], BOBS = ["bob01", "elvs_short_daisy_hair", "bob02"], SHORTS = ["short04", "short02", "short03"];
  function dress(o) {
    const s = o.female ? "f" : "m", rnd = hash(o.uid || [o.top, o.pants, o.skin, o.hair, o.hairStyle, o.look, o.seed].join()), pick = (a, k = 0) => a[(rnd >>> (k * 4)) % a.length], L = [], I = o.ids || {}, add = (id, q = {}) => { if (PART[`${s}_${id}`]) L.push({ id: `${s}_${id}`, ...q }); };
    // лицо: по тону кожи, бороде, седине
    const sk = lum(o.skin || "#d9a882"), hl = lum(o.hair || "#2a1a10"), grey = o.old || (hl > 0.28 && Math.abs(new THREE.Color(o.hair).r - new THREE.Color(o.hair).b) < 0.12); let f = o.face;
    if (f == null) f = s === "m" ? (sk < 0.13 ? 7 : grey ? 4 : o.beard ? (sk < 0.36 ? 6 : 3) : sk < 0.34 ? pick([5, 6, 6]) : pick([1, 2, 8, 1, 5, 8])) : sk < 0.13 ? 5 : grey ? 3 : sk < 0.36 ? pick([4, 0]) : pick([0, 1, 2, 0, 1]);
    const H = PART[`${s}_head${f}`], xf = { c: H.c, s: H.s, c0: PART[`${s}_head0`].c };
    add(`head${f}`, { tint: o.tan ? lin(o.tan) : [1, 1, 1] }); add("hands", { layer: H.layer }); add(`eyes${f}`, { uv: [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]][o.eyeN ?? (sk < 0.36 ? 0 : pick([0, 1, 2, 3], 1))] });
    const hc = lin(o.hair || "#2a1a10"), brow = hc.map((x) => x * 0.55 + 0.004); add(`brows${f}`, { tint: brow }); add(`lashes${f}`, { tint: [0.006, 0.005, 0.004] });
    // верх и низ
    const look = o.look || (o.cop ? "uniform" : "hoodie"), top = lin(o.top || "#5a5f6a"), pants = lin(o.pants || "#2b2e36"), white = [0.72, 0.72, 0.7]; let full = false, bare = false, leg = false;
    const T = (id, tint, q) => { add(id, { tint, ...q }); if (PART[`${s}_${id}`]?.bare) bare = true; if (PART[`${s}_${id}`]?.bareleg) leg = true; };
    if (look === "hoodie") T("hoodie", top, { rough: 0.94, ...(o.stripes ? { layer: PART.m_hoodie.alt } : {}) });
    else if (look === "tee") T(I.top || (s === "m" ? pick(["tee", "tee", "polo"]) : "tee"), top);
    else if (look === "jacket") T(I.top || (s === "m" ? pick(["jacket", "denim", "jacket"]) : pick(["knit", "sweater"])), top);
    else if (look === "coat") { T("under", lin(pick(["#d8d2c6", "#2b2d33", "#6a2f2f", "#8a8d92"], 2)), { fix: 1 }); T("coat", top, { grow: s === "m" ? 0.012 : 0.004 }); }
    else if (look === "puffer") T("puffer", top, { rough: 0.42 });
    else if (look === "suit") { full = true; T(I.top || (s === "m" ? pick(["suit", "suit2"]) : "suit"), top); }
    else if (look === "uniform") { T(s === "m" ? "copshirt" : "blouse", top); if (o.vest !== false && s === "m") T("vest", [0.018, 0.022, 0.032], {}); }
    else if (look === "work") { full = true; T("work", WHITE); }
    else T(I.top || (s === "m" ? pick(["sweater", "knit", "shirt"]) : pick(["sweater", "knit", "lace"])), top);
    if (!full) {
      if (I.legs) T(I.legs, pants); else if (o.shorts) T(s === "m" ? "shorts" : "skirt", pants); else if (o.stripes) T("track", pants, { layer: PART.m_track.alt, rough: 0.6 }); else if (look === "uniform" || look === "coat") T(s === "m" ? (look === "coat" ? "trousers" : "cargo") : pick(["tight", "skirt"], 3), pants);
      else { const den = o.pantsFab === "denim" || pants[2] > pants[0] * 1.15; T(s === "m" ? (den ? pick(["jeans", "jeans", "jeans5"], 2) : pick(["cargo", "trousers", "track"], 2)) : pick(["tight", "ripped", "jeans1", "tight", "skirt"], 2), pants); }
    }
    if (bare) add("arms", { layer: H.layer }); if (leg) add("legs", { layer: H.layer });
    const st = o.boots ? "boots" : o.shoeLook || "sneakers"; add(s === "m" ? (st === "boots" || o.cop ? "boots" : st === "shoes" ? "oxford" : lum(o.shoes || "#17181b") > 0.3 ? "tennis" : "run") : st === "boots" ? "boots" : pick(["tennis", "flat", "comfy"], 3), { tint: lin(o.shoes || "#17181b") });
    // волосы и шапки
    const hat = o.cop ? "cop" : o.hat || "none", style = o.hairStyle || (s === "f" ? "long" : "short"); let hn = HERO[s][style]; if (!o.hero) { if (s === "m" && style === "short") hn = f === 7 ? "short01" : pick(SHORTS, 1); if (s === "f" && style === "long") hn = pick(LONGS, 1); if (s === "f" && style === "bob") hn = pick(BOBS, 1); if (f === 7 && hn) hn = "short01"; }
    if (I.hair) hn = I.hair; if (s === "f" && hat === "cap") hn = "ponytail01"; const capped = hat !== "none" || o.mask === "balaclava";
    if (hn && !(capped && s === "m") && !(capped && hat === "beanie" && s === "f" && !LONGS.includes(hn))) for (const q of [].concat(hn)) add("h_" + q, { tint: hc, xf });
    const hcol = lin(o.hatColor || "#23262c"); if (hat === "cop") L.push({ id: "m_copcap", tint: lin("#101c38"), xf: { ...xf, c0: PART.m_head0.c } }); else if (hat === "beanie") add(`beanie${f}`, { tint: hcol }); else if (hat === "cap" || hat === "bucket") L.push({ id: "m_cap", tint: hcol, xf: { ...xf, c0: PART.m_head0.c } });
    if (o.mask && s === "m") add(`${o.mask === "balaclava" ? "balaclava" : "bandana"}${f}`, { tint: [0.012, 0.012, 0.014] });
    return L;
  }

  // ───────── скелет ─────────
  const SK = {}; for (const s of "mf") { const q = META.skel[s]; SK[s] = { J: q.J, inv: q.M.map((a) => { const m = new M4(); m.set(a[0], a[3], a[6], a[9], a[1], a[4], a[7], a[10], a[2], a[5], a[8], a[11], 0, 0, 0, 1); return m; }) }; }
  const motion = createMotion(THREE, META.skel, NAMES);
  // старые позы нужны только прыжку и подкату в забеге
  function pose(h, phase, air, slide, fill, gait = 1) {
    if (!h.pc) return old.pose(h, phase, air, slide, fill, gait);
    if (air || slide) { h.hips.position.copy(h.base); old.pose(h, phase, air, slide, fill, gait); return; }
    motion.pose(h, gait); h.bag?.userData.set(fill || 0, phase, gait);
  }
  function make(o) {
    const s = o.female ? "f" : "m", { J, inv } = SK[s], list = dress(o), geo = [0, 1, 2].map((k) => weld(list, k)), mats = o.ghost ? [GHOST.body, GHOST.hair] : [MATS.body, MATS.hair];
    const bones = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; return b; }); NAMES.forEach((n, i) => { const p = META.par[i], a = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const root = new THREE.Group(), inner = new THREE.Group(), skel = new THREE.Skeleton(bones, inv), lod = new THREE.LOD(), mesh = geo.map((g) => { const m = new THREE.SkinnedMesh(g, mats); m.castShadow = !o.ghost; m.receiveShadow = true; m.frustumCulled = false; return m; });
    root.add(inner); mesh[0].add(bones[0]); const far = (o.lodDist || 26) / 26; mesh.forEach((m, k) => lod.addLevel(m, [0, 7, 20][k] * far)); inner.add(lod); inner.updateMatrixWorld(true); mesh.forEach((m) => m.bind(skel, new M4()));
    const bone = (n) => bones[BI[n]], h = {
      root, inner, mesh: mesh[0], bones, torso: bone("spine"), chest: bone("chest"), head: bone("head"), neck: bone("neck"), hips: bone("hips"), legs: [bone("legL"), bone("legR")], knees: [bone("shinL"), bone("shinR")], feet: [bone("footL"), bone("footR")], toes: [bone("toeL"), bone("toeR")],
      arms: [bone("armL"), bone("armR")], elbows: [bone("foreL"), bone("foreR")], hands: [bone("handL"), bone("handR")], fingers: [[bone("fingL"), bone("tipL")], [bone("fingR"), bone("tipR")]], clav: [bone("clavL"), bone("clavR")], female: s === "f", look: o, pc: true, bag: null, base: bone("hips").position.clone(), rnd: hash(o.uid || [o.top, o.pants, o.skin, o.hair, o.look, o.seed].join()),
      len: [Math.hypot(...J[BI.foreL].map((x, i) => x - J[BI.armL][i])), Math.hypot(...J[BI.handL].map((x, i) => x - J[BI.foreL][i]))],
      dispose() { geo.forEach((g) => g.dispose()); skel.dispose(); },
    };
    if (o.bag) old.setBag(h, o.bag === true ? "pack" : o.bag); return h;
  }
  const crowdKit = createMob(THREE, { META, NAMES, SK, motion, weld, dress, bodyMat });
  return { ...old, make, pose, motion, dress, crowdKit, MATS: { ...old.MATS, people: MATS }, ready, old };
}
