// Фототекстуры города. Файлы в tex/ собирает tools/tex/pack.py из материалов CC0 (Poly Haven, ambientCG).
// На каждый материал цвет (имя.webp) и лист 2×2 (имя_n.webp): наклон x, наклон y, шероховатость, высота.
//
// Всё накладывается в метрах мира, поэтому кирпич везде размером с кирпич, а плитка с плитку.
// Повторы прячутся: случайные материалы (асфальт, трава) берутся дважды со сдвигом, у плитки гуляет тон.
// Пока файлы не пришли (или нет сети), стоит рисованная текстура или ровный цвет — игра не ждёт.
//
// Качество: "high" — всё, "mid" — вдвое меньше картинки, "low" — только цвет, без рельефа.

import { envKit } from "./envkit.js";
import { pool } from "./pool.js";
const DIR = "./tex/";
const METRES = {
  asphalt: 2.4, asphalt2: 3, slab: 2, foot: 1.825, ped: 2, cobble: 2.5, gravel: 2, ballast: 2, lawn: 1.8, meadow: 2, forest: 2.6, soil: 2, rubber: 1.6, step: 1.8, snow: 2,
  plaster: 2.6, stucco: 1.6, peeling: 3, brick: 1.4, brickold: 3, panel: 2.71, ceramic: 1, lime: 3, granite: 1.2, plank: 2, seam: 2, bitumen: 2, claytile: 2.6, rubble: 2.4, shutter: 1.6, concrete: 2.7,
  parquet: 3.4, laminate: 2, marble: 2, marbledark: 2, checker: 2, tilewhite: 1.2, garage: 3, wallpaper: 1.2, wallpaper2: 1.2, carpet: 0.8, oak: 1.2, walnut: 1.2, ply: 1.6, deck: 2, bark: 1.6, birch: 1.2, rust: 1.6,
  jersey: 0.5, denim: 0.4, leather: 0.5, knit: 0.5, nylon: 0.5, wool: 0.5, fleece: 0.4, teddy: 0.5,
};
// у этих цвет — множитель к цвету из игры, а не готовая краска
const GRAY = new Set(["rubber", "plaster", "stucco", "peeling", "brick", "brickold", "panel", "ceramic", "lime", "granite", "plank", "seam", "bitumen", "claytile", "rubble", "shutter", "concrete", "jersey", "denim", "leather", "knit", "nylon", "wool", "fleece", "teddy", "skin", "hair", "wallpaper", "wallpaper2", "carpet"]);
import { coverMips } from "./mips.js";
export const WALL_LAYERS = ["plaster", "stucco", "peeling", "brick", "brickold", "panel", "ceramic", "lime", "granite", "plank", "bitumen", "rubble", "shutter", "concrete"];
// средний цвет цветных текстур: им закрашено всё, пока картинка едет
const AVG = { asphalt: "4b4b4b", asphalt2: "474746", ballast: "535351", bark: "524e45", birch: "d4d1c9", blades: "527327", checker: "79716d", cobble: "62605c", deck: "785838", env_day: "414249", env_night: "1b130c", foot: "807e7b", forest: "5b5c3e", garage: "545552", gravel: "84827a", laminate: "95714d", lawn: "4b5b33", leaves: "4b6c23", marble: "acadb6", marbledark: "3e403f", meadow: "64613f", oak: "a17e57", parquet: "906f4f", ped: "757575", ply: "7b5e3e", rust: "a2885c", sky: "7f7f7f", slab: "87827d", snow: "dbdbdb", soil: "55482f", step: "7c7873", tilewhite: "f8f8f8", walnut: "5d2b18" };
export const CLOTH_LAYERS = ["jersey", "denim", "leather", "knit", "nylon", "wool", "fleece", "teddy", "skin", "hair"];

// отражение: небо над крышами и дома напротив. Одно на окна, лужи и реку
export const REFLECT_GLSL = /* glsl */ `
uniform vec3 uHor; uniform vec3 uZen; uniform float uNight; uniform sampler2D tNoise; uniform samplerCube tPr; uniform float uPr;
vec3 skyRef(vec3 R, float city) {
  // настоящая улица вокруг героя, снятая в кубик (probe.js); без неё небо и дома нарисованные
  if (uPr > 0.5) return textureLod(tPr, R, 0.7).rgb;
  float h = R.y, az = atan(R.z, R.x);
  vec3 sky = mix(uHor, uZen, smoothstep(0.0, 0.5, h));
  float cl = texture2D(tNoise, vec2(az * 0.32, h * 0.9)).r;
  sky = mix(sky, vec3(dot(sky, vec3(0.34)) + 0.25 * (1.0 - uNight)), smoothstep(0.58, 0.95, cl) * 0.5);
  float roof = city * (0.16 + 0.26 * floor(texture2D(tNoise, vec2(az * 0.7, 0.37)).r * 6.0) / 6.0);
  float b = smoothstep(roof + 0.02, roof - 0.02, h);
  vec2 wc = vec2(az * 26.0, h * 34.0);
  vec2 wf = fract(wc); float win = smoothstep(0.42, 0.50, wf.x) * smoothstep(1.0, 0.93, wf.x) * smoothstep(0.38, 0.46, wf.y) * smoothstep(1.0, 0.93, wf.y);
  float wr = fract(sin(dot(floor(wc), vec2(12.9898, 78.233))) * 43758.5453), glass = step(0.95, city);
  win *= glass;
  // ночью дома напротив подсвечены снизу фонарями, горит примерно каждое шестое окно
  vec3 bl = mix(uHor * vec3(0.52, 0.47, 0.42), uHor * 0.24, win * 0.7)
    + uNight * (mix(vec3(1.0, 0.68, 0.38), vec3(0.78, 0.87, 1.0), step(0.95, wr)) * win * step(0.83, wr) * 0.34 + glass * vec3(0.105, 0.072, 0.045) * (1.0 - 0.7 * win) * (1.0 - smoothstep(-0.1, 0.5, h)));
  return mix(sky, bl, b);
}`;

// цвет снега по глубине впадины и следы людей: тропинки в трёх направлениях, на каждой отпечатки через шаг. xy — наклон, z — глубина
export const SNOW_GLSL = /* glsl */ `
vec3 snowC(float h) { return mix(vec3(0.42, 0.48, 0.59), vec3(0.69, 0.71, 0.745), clamp(h, 0.0, 1.0)); }
vec4 tracks(vec2 p) {
  vec4 r = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float f = float(i), a = f * 1.05 + 0.35, c = cos(a), s = sin(a); vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x + f * 1.7); q.y += 0.55 * sin(q.x * 0.31 + f * 2.1) + 0.2 * sin(q.x * 0.83 + f); // тропа вьётся
    float w = 3.4 + f * 1.7, ln = floor(q.y / w), h = fract(sin(ln * 91.7 + f * 17.3) * 4375.85), sg = floor(q.x / 17.0 + h * 5.0); if (fract(sin(dot(vec3(sg, ln, f), vec3(127.1, 311.7, 74.7))) * 43758.5) < 0.36) continue; // где-то не ходили
    float v = (fract(q.y / w) - 0.5) * w - (h - 0.5) * (w - 1.1), u = q.x / 0.66 + h * 9.0, n = floor(u), j = fract(sin(n * 57.3 + ln * 13.1 + f) * 9731.7), sd = mod(n, 2.0) * 2.0 - 1.0, to = h > 0.5 ? 1.0 : -1.0;
    vec2 e = vec2((fract(u) - 0.5) * 0.66 + (j - 0.5) * 0.10, v - sd * (0.10 + 0.03 * j)); vec2 R = vec2(0.150, 0.050 + 0.009 * clamp(e.x * to * 11.0, -1.0, 1.0)), z = e / R, az = abs(z); float l = max(0.001, pow(az.x * az.x * az.x + az.y * az.y * az.y, 0.3333)), t = clamp((l - 0.74) / 0.40, 0.0, 1.0), d = (1.0 - t * t * (3.0 - 2.0 * t)) * (1.0 - 0.45 * smoothstep(0.034, 0.008, abs(e.x * to + 0.040))); // носок и каблук
    vec2 g = z * az / (R * l * l) * (6.0 * t * (1.0 - t) / 0.40) * 0.0095; r.z = max(r.z, d); r.xy -= vec2(c * g.x - s * g.y, s * g.x + c * g.y); r.w = max(r.w, (1.0 - smoothstep(1.0, 1.5, l)) * step(1.0, l));
  }
  return r;
}`;

export function createTextures(THREE, renderer) {
  const SRGB = THREE.SRGBColorSpace;
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  let Q = 2; // 2 — high, 1 — mid, 0 — low
  const mats = new Set();          // материалы, которым при смене качества надо пересобраться
  const pix = (w, h, rgba) => { const a = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) a.set(rgba, i * 4); return a; };

  // ───────── загрузка ─────────
  let chain = Promise.resolve();
  let busy = performance.now();
  const pause = async () => { if (performance.now() - busy > 9) { await new Promise((r) => setTimeout(r, 0)); busy = performance.now(); } };
  // картинка в холст нужного размера, строки перевёрнуты: v = 0 внизу, как привык three.js
  async function bitmap(name, size, wide = 1) {
    const res = await fetch((name.startsWith("twig") ? "/assets/" : DIR) + name + ".webp");
    if (!res.ok) throw new Error(name + " " + res.status);
    const blob = await res.blob();
    let img;
    try { img = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }
    catch (e) {
      img = await new Promise((ok, bad) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = bad; i.src = u; });
    }
    const w = size ? Math.min(size * wide, img.width) : img.width, h = Math.round((w * img.height) / img.width);
    return { img, w, h };
  }
  function draw({ img, w, h }, flip = true) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    if (flip) { g.translate(0, h); g.scale(1, -1); }
    g.drawImage(img, 0, 0, w, h);
    img.close?.();
    return c;
  }
  // лист 2×2 в один RGBA: наклон x, наклон y, шероховатость, высота
  function unquad(c) {
    const n = c.width >> 1, m = c.height >> 1, src = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(n * m * 4), W = c.width;
    // холст перевёрнут: верхняя пара листов лежит внизу
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4, a = ((y + m) * W + x) * 4, b = (y * W + x) * 4;
      out[o] = src[a]; out[o + 1] = src[a + n * 4]; out[o + 2] = src[b]; out[o + 3] = src[b + n * 4];
    }
    return { data: out, w: n, h: m };
  }
  const sizes = () => (Q === 2 ? [2048, 1024, 1024] : Q === 1 ? [1024, 512, 512] : [512, 0, 256]); // цвет земли, рельеф, слои массивов
  const get = (name, size, wide) => bitmap(name, size, wide).catch((e) => { console.warn("[hapuga] текстура", name, e.message || e); return null; });
  // картинка уже в видеопамяти — копию в обычной отпускаем: на телефоне её мало.
  // Если браузер отберёт видеопамять, после возврата всё грузится заново
  const release = (t) => { const im = t.image; if (im && im.getContext) { im.width = im.height = 1; } else if (im) im.data = null; };
  renderer.domElement?.addEventListener?.("webglcontextrestored", () => {
    for (const s of sets.values()) s.q = -1;
    for (const A of arrays) A.q = -1;
    if (started) start();
  });
  // очередь: разбираем картинки не дольше 9 мс подряд, потом отдаём ход кадру, чтобы игра не дёргалась
  const queue = (fn) => { const p = chain.then(fn).then(async (r) => { await pause(); return r; }); chain = p.catch(() => {}); return p; };

  const turn = pool(4); // картинок, раскрытых в памяти одновременно
  const sets = new Map(); // имя → { c, n } с готовыми или временными текстурами
  const neutralN = () => { const t = new THREE.DataTexture(pix(1, 1, [128, 128, 218, 128]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
  function setup(t, srgb) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.flipY = false;
    t.colorSpace = srgb ? SRGB : THREE.NoColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  // набор: c и n — это uniform-объекты, их значение подменяется, когда картинка готова
  function set(name, fallback) {
    let s = sets.get(name);
    if (!s) {
      const gray = GRAY.has(name);
      const av = AVG[name] ? parseInt(AVG[name], 16) : 0x787672;
      const f = fallback || new THREE.DataTexture(pix(1, 1, gray ? [128, 128, 128, 255] : [av >> 16, (av >> 8) & 255, av & 255, 255]), 1, 1);
      if (!fallback) { f.colorSpace = gray ? THREE.NoColorSpace : SRGB; f.needsUpdate = true; }
      s = { name, gray, c: { value: f }, n: { value: neutralN() }, q: -1 };
      sets.set(name, s);
      if (started) fill(s);
    }
    return s;
  }
  let started = false;
  function fill(s) {
    if (s.q === Q) return s.job;
    s.q = Q;
    const q = Q, [cs, ns] = sizes();
    s.job = turn(async () => {
      if (s.q !== q) return;
      const [cb, nb] = await Promise.all([get(s.name, cs), ns && s.name !== "birch" ? get(s.name + "_n", ns, 2) : null]);
      await queue(() => {
        if (s.q !== q) return;
        if (cb) { const t = setup(new THREE.CanvasTexture(draw(cb)), !s.gray); renderer.initTexture(t); release(t); swap(s.c, t); }
        if (nb) { const u = unquad(draw(nb)); const t = setup(new THREE.DataTexture(u.data, u.w, u.h), false); renderer.initTexture(t); release(t); swap(s.n, t); }
      });
    });
    return s.job;
  }
  function swap(u, t) { const old = u.value; u.value = t; if (old && old !== t && !old.userData.keep) old.dispose(); }

  // массив слоёв: стены домов и ткани. Один на все дома, слой выбирает шейдер
  // keep — картинки нужны и второму рендереру (примерочная), копию не отпускаем
  function array(names, keep = false, fallbackRough = 218) {
    const mk = (rgba) => { const t = new THREE.DataArrayTexture(pix(1, 1, rgba), 1, 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    const A = { names, c: { value: mk([128, 128, 128, 255]) }, n: { value: mk([128, 128, fallbackRough, 128]) }, ready: { value: 0 }, q: -1, keep };
    arrays.push(A);
    if (started) fillArray(A);
    return A;
  }
  const arrays = [];
  function fillArray(A) {
    if (A.q === Q || Q === 0) return A.job;
    A.q = Q;
    const q = Q, n = sizes()[2], N = A.names;
    A.job = (async () => {
      const cd = new Uint8Array(n * n * 4 * N.length), nd = new Uint8Array(n * n * 4 * N.length);
      for (let i = 0; i < N.length; i++) cd.fill(128, i * n * n * 4, (i + 1) * n * n * 4);
      await Promise.all(N.map((name, i) => turn(async () => {
        const [cb, nb] = await Promise.all([bitmap(name, n).catch(() => null), bitmap(name + "_n", n, 2).catch(() => null)]);
        await queue(() => {
          if (cb) { cb.w = cb.h = n; const c = draw(cb); cd.set(c.getContext("2d").getImageData(0, 0, n, n).data, i * n * n * 4); }
          if (nb) { nb.w = nb.h = n * 2; nd.set(unquad(draw(nb)).data, i * n * n * 4); }
          else for (let k = 0; k < n * n; k++) nd.set([128, 128, 218, 128], (i * n * n + k) * 4);
        });
      })));
      if (A.q !== q) return;
      for (const [u, d] of [[A.c, cd], [A.n, nd]]) {
        await queue(() => {
          const t = new THREE.DataArrayTexture(d, n, n, N.length);
          setup(t, false); t.wrapR = THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(4, aniso);
          renderer.initTexture(t); if (!A.keep) release(t); swap(u, t);
        });
      }
      A.ready.value = 1;
    })();
    return A.job;
  }

  // ───────── общее для всех шейдеров ─────────
  const noise = set("noise");
  noise.c = noise.n; // у шума цвета нет, только лист
  const U = {
    tPr: { value: null }, uPr: { value: 0 }, uTime: { value: 0 }, uGr: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uFlake: { value: 0 }, uIce: { value: 0 }, uNight: { value: 0 }, uFlat: { value: 0 },
    uHor: { value: new THREE.Color("#bcd6ee") }, uZen: { value: new THREE.Color("#4f86c6") },
    uSun: { value: new THREE.Vector3(0.3, 0.8, 0.3) }, tNoise: noise.n, tSnow: set("snow").n, // снег: наклон, шероховатость, впадины
    // ямы лестниц в переходы: там не рисуем воду, которая лежит под всем городом
    uPitA: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uPitB: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1, 0, 0, 0)) },
  };

  // лист 2×2 «шума» приходит без цвета
  async function fillNoise() {
    const nb = await get("noise_n", 512, 2);
    if (nb) await queue(() => { const u = unquad(draw(nb)); const t = setup(new THREE.DataTexture(u.data, u.w, u.h), false); renderer.initTexture(t); swap(noise.n, t); });
  }

  // ───────── материал в метрах мира ─────────
  // o: size — метров на повтор; color; rough — множитель шероховатости; nk — сила рельефа; stoch — случайная укладка;
  //    two — второй материал пятнами (или по цвету: twoBy "red"); macro — крупные пятна; cells — плиток в повторе;
  //    paint — краска поверх (разметка); wet — собирает ли лужи; snow — сколько ложится снега; uv — свои координаты;
  //    roof — швы вдоль ската; offset — сдвиг глубины; base — остальное для MeshStandardMaterial; fallback — рисованная замена
  function mat(name, o = {}) {
    const s = set(name, o.fallback), s2 = o.two ? set(o.two) : null;
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...(o.base || {}) });
    if (o.color) m.color.set(o.color);
    if (o.gain) m.color.multiplyScalar(o.gain);
    if (o.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -o.offset; m.polygonOffsetUnits = -o.offset * 2; }
    const D = m.defines || (m.defines = {});
    D.TQ = Q;
    if (s.gray) D.W_GRAY = 1;
    if (o.stoch) D.W_STOCH = 1;
    if (s2) { D.W_TWO = 1; if (s2.gray && !s.gray) D.W_TWOG = 1; if (o.twoBy === "red") D.W_RED = 1; }
    if (o.cells) D.W_CELLS = 1;
    if (o.paint) D.W_PAINT = 1;
    if (o.wet) D.W_WET = 1;
    if (o.glow) D.W_GLOW = 1; // четвёртое число цвета точки — сколько на неё светит лампа
    if (o.pud) D.PUD = o.pud.toFixed(2); // лужи, которые не сохнут
    if (o.snow) D.W_SNOW = 1;
    if (o.uv) D.W_UV = 1;
    if (o.roof) D.W_ROOF = 1;
    if (o.plax) D.W_PLAX = 1;
    if (o.cut) D.W_CUT = 1;
    if (o.bars) D.W_BARS = 1;
    const own = {
      tC: s.c, tN: s.n, tC2: s2 ? s2.c : s.c, tN2: s2 ? s2.n : s.n,
      uW: { value: new THREE.Vector4(1 / (o.size || METRES[name] || 2), o.nk ?? 1, o.rough ?? 1, o.macro ?? 0.35) },
      uW2: { value: new THREE.Vector4(1 / (o.size2 || METRES[o.two] || 2), o.snow || 0, o.plax || 0, o.detail ?? 1) },
      uCells: { value: new THREE.Vector2(...(o.cells || [1, 1])) },
      uPaint: { value: new THREE.Color(o.paint || "#fff") },
    };
    const key = "w7-" + Object.keys(D).filter((k) => k !== "TQ").join("");
    m.customProgramCacheKey = () => key;
    m.userData.own = own;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, own, U);
      if (o.cut) sh.uniforms.uCut = o.cut;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vBarY;\n#ifdef W_UV\nvarying vec2 vWUv;\n#endif")
        .replace("#include <project_vertex>", `#include <project_vertex>
{
  vec4 wp = vec4(transformed, 1.0); vec3 wn = objectNormal;
#ifdef USE_INSTANCING
  wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * (wn / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2])));
#endif
  vWP = (modelMatrix * wp).xyz; vWN = mat3(modelMatrix) * wn;
#ifdef USE_INSTANCING
  vBarY = position.y + 0.5;
#else
  vBarY = clamp((position.y - 0.3) / 0.85, 0.0, 1.0);
#endif
#ifdef W_UV
  vWUv = uv;
#endif
}`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vWP; varying vec3 vWN; varying float vBarY;
#ifdef W_UV
varying vec2 vWUv;
#endif
#ifdef W_CUT
uniform vec3 uCut;
#endif
uniform sampler2D tC; uniform sampler2D tN; uniform sampler2D tC2; uniform sampler2D tN2; uniform sampler2D tSnow;
uniform vec4 uW; uniform vec4 uW2; uniform vec2 uCells; uniform vec3 uPaint; uniform float uWet; uniform float uSnow; uniform float uFlat; uniform float uTime; uniform float uGr;
${REFLECT_GLSL}
vec3 wN3; float wRough; vec3 wEm;
${SNOW_GLSL}
void wTake(sampler2D c, sampler2D n, vec2 uv, float k, out vec3 col, out vec4 aux) {
#ifdef W_STOCH
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float l = k * 7.0, i = floor(l), f = fract(l);
  vec2 oa = sin(vec2(3.0, 7.0) * i), ob = sin(vec2(3.0, 7.0) * (i + 1.0));
  vec3 a = textureGrad(c, uv + oa, dx, dy).rgb, b = textureGrad(c, uv + ob, dx, dy).rgb;
  float w = smoothstep(0.2, 0.8, f - 0.25 * (a.g - b.g));
  col = mix(a, b, w);
#if TQ > 1
  aux = mix(textureGrad(n, uv + oa, dx, dy), textureGrad(n, uv + ob, dx, dy), w);
#elif TQ > 0
  aux = textureGrad(n, uv + (w > 0.5 ? ob : oa), dx, dy);
#else
  aux = vec4(0.5, 0.5, 0.85, 0.5);
#endif
#else
  col = texture2D(c, uv).rgb;
#if TQ > 0
  aux = texture2D(n, uv);
#else
  aux = vec4(0.5, 0.5, 0.85, 0.5);
#endif
#endif
}`)
        // альфа плотных материалов — шероховатость: по ней экранные отражения знают, где мокро и гладко
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n#if !defined(W_BARS) && defined(OPAQUE)\ngl_FragColor.a = mix(roughnessFactor, 1.0, uFlat);\n#endif")
        .replace("void main() {", `void main() {
#ifdef W_CUT
vec3 cutD = vWP - uCut;
if (uCut.z > -9e8 && cutD.z > 1.5 && abs(cutD.x) < 13.0 && vWP.y > cutD.z * uCut.y + 0.8) discard;
#endif`)
        .replace("#include <color_fragment>", `#include <color_fragment>
#ifdef W_BARS
{
  // решётка: прутья через 13 см, две перекладины и столбы. Издали прутья сливаются в полупрозрачную сетку
  vec3 bn = (vWN / max(length(vWN), 1e-4));
  if (abs(bn.y) < 0.7) {
    float bu = dot(vWP, normalize(vec3(bn.z, 0.0, -bn.x))), bf = max(fwidth(bu), 0.0001);
    float d1 = abs(fract(bu / 0.13) - 0.5) * 0.13, bar = clamp((0.012 - d1) / bf + 0.5, 0.0, 1.0);
    bar = mix(bar, 0.2, smoothstep(0.05, 0.13, bf));
    float d2 = abs(fract(bu / 2.6) - 0.5) * 2.6, post = clamp((0.045 - d2) / bf + 0.5, 0.0, 1.0);
    float vb = vBarY, rl = vb > 0.93 || (vb > 0.08 && vb < 0.12) ? 1.0 : 0.0;
    float a = max(max(bar, post), rl);
    // сглаживания точками у нас нет, поэтому долю прута отдаём россыпью точек: узор меняется каждый кадр и сливается в ровную сетку
    if (a <= fract(52.9829189 * fract(dot(gl_FragCoord.xy + uGr * 5.588238, vec2(0.06711056, 0.00583715)))) * 0.98 + 0.01) discard;
  }
}
#endif
{
  vec3 gN = (vWN / max(length(vWN), 1e-4)) * (gl_FrontFacing ? 1.0 : -1.0), gT, gB; vec2 uv0;
  float dist = length(vWP - cameraPosition);
#ifdef W_UV
  uv0 = vWUv; vec2 uv = vWUv * uW.x; gT = normalize(vec3(gN.z, 0.0001, -gN.x)); gB = cross(gN, gT);
#else
#ifdef W_ROOF
  bool top = gN.y > 0.985;
#else
  bool top = abs(gN.y) > 0.7;
#endif
  if (top) { gT = vec3(1.0, 0.0, 0.0); gB = vec3(0.0, 0.0, 1.0); }
  else { gT = normalize(vec3(gN.z, 0.0, -gN.x)); gB = cross(gN, gT); }
  uv0 = vec2(dot(vWP, gT), dot(vWP, gB));
  vec2 uv = uv0 * uW.x;
#endif
  vec4 nz = texture2D(tNoise, vWP.xz * 0.021 + vWP.y * 0.013);
  vec4 nf = texture2D(tNoise, vWP.xz * 0.13 + vWP.y * 0.09);
  vec3 vDir = (cameraPosition - vWP) / max(dist, 0.01);
#if defined(W_PLAX) && TQ > 1
  if (dist < 14.0) {
    // камни и швы: сдвиг по высоте, вблизи видно, что швы глубже
    float hh = texture2D(tN, uv).a - 0.7;
    uv += vec2(dot(vDir, gT), dot(vDir, gB)) / max(0.35, dot(vDir, gN)) * hh * uW2.z * uW.x * smoothstep(14.0, 8.0, dist);
  }
#endif
  vec3 col; vec4 aux;
  wTake(tC, tN, uv, nz.r, col, aux);
#ifdef W_TWO
  {
    vec3 c2; vec4 a2;
    wTake(tC2, tN2, uv0 * uW2.x, nz.r, c2, a2);
#ifdef W_RED
    float k2 = step(1.35, diffuseColor.r / max(0.001, diffuseColor.g));
#else
    float k2 = smoothstep(0.50, 0.62, nz.r + (aux.a - 0.5) * 0.25 + (nf.r - 0.5) * 0.3);
#endif
    col = mix(col, c2, k2); aux = mix(aux, a2, k2);
  }
#endif
#ifdef W_GRAY
  col = mix(vec3(0.5), col, uW2.w) * 2.0;
#endif
#ifdef W_CELLS
  // каждая плитка чуть своего тона
  vec2 cell = floor(uv * uCells);
  float ch = fract(sin(dot(mod(cell, 512.0), vec2(41.3, 289.1))) * 43758.5453);
  col *= 0.93 + 0.14 * ch;
#endif
  // крупные разводы и мелкая грязь
  col *= 1.0 + uW.w * ((nz.r - 0.5) * 0.55 + (nf.r - 0.5) * 0.3) - uW.w * 0.35 * nz.b * nf.b;
  diffuseColor.rgb *= col;
#ifdef W_PAINT
  // краска стёрта колёсами: сквозь неё видно асфальт
  float wear = smoothstep(0.72, 0.36, nf.a * 0.55 + nf.r * 0.45 - (aux.a - 0.5) * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, uPaint * (0.86 + 0.2 * aux.a), 0.25 + 0.7 * wear);
#endif
  wRough = clamp(aux.b * uW.z, 0.04, 1.0);
  vec2 nn = (aux.xy * 2.0 - 1.0) * uW.y;
  wEm = vec3(0.0);
#if defined(W_WET) && TQ > 0
#ifdef PUD
  float wK = max(uWet, float(PUD));
#else
  float wK = uWet;
#endif
  if (wK > 0.01 && gN.y > 0.7) {
    float pud = smoothstep(0.60 - 0.18 * wK, 0.70 - 0.18 * wK, nz.r * 0.75 + nf.r * 0.25 + (0.5 - aux.a) * 0.22) * min(1.0, wK * 1.6);
    diffuseColor.rgb *= 1.0 - 0.42 * wK - 0.15 * pud;
    wRough = mix(wRough * (1.0 - 0.45 * wK), 0.05, pud);
    nn *= 1.0 - 0.95 * pud;
    vec2 rip = (texture2D(tNoise, vWP.xz * 0.7 + vec2(uTime * 0.05, -uTime * 0.04)).ra - 0.5) * 0.05 * pud;
    vec3 Nn = normalize(gT * (nn.x * 0.25 + rip.x) + gN + gB * (nn.y * 0.25 + rip.y));
    float F = 0.03 + 0.97 * pow(1.0 - clamp(dot(vDir, Nn), 0.0, 1.0), 5.0);
    wEm = skyRef(reflect(-vDir, Nn), 0.9) * F * (0.25 * wK + 0.75 * pud) * mix(0.85, 0.6, uNight);
  }
#endif
#ifdef W_SNOW
  if (uSnow > 0.01) {
    float cover = uW2.y > 0.85 ? min(1.35, uSnow * 2.6 * uW2.y) : uSnow * uW2.y * 1.25; // газоны, крыши и клумбы белые всю зиму, дорожки чистят
    float k = smoothstep(1.0 - cover, 1.28 - cover, nz.r * 0.45 + nf.r * 0.35 + (1.0 - aux.a) * 0.3) * smoothstep(0.35, 0.75, gN.y);
    vec4 s0 = texture2D(tSnow, vWP.xz * 0.5), s1 = texture2D(tSnow, mat2(0.829, 0.559, -0.559, 0.829) * vWP.xz * 0.137 + 0.31); // второй раз крупнее и под углом: повтора не видно
    vec2 sg = (s0.xy * 2.0 - 1.0) * 0.9 + mat2(0.829, -0.559, 0.559, 0.829) * (s1.xy * 2.0 - 1.0) * 0.8; float sh = s0.a * 0.6 + s1.a * 0.4;
    vec4 st = vec4(0.0);
#ifndef W_UV
    if (uW2.y > 0.6 && k > 0.15 && dist < 34.0 && top && vWP.y < 0.8) st = tracks(vWP.xz) * (1.0 - smoothstep(18.0, 34.0, dist)); // натоптано везде, кроме проезжей части
#endif
    vec3 sn = snowC(sh - st.z * 0.55 + st.w * 0.12) * (0.94 + 0.12 * nz.r); sg = sg * (1.0 - 0.6 * st.z) + st.xy;
    float sr = 0.78;
#if TQ > 0
    if (dist < 7.0) { float gh = fract(sin(dot(mod(floor(vWP.xz * 150.0), 1024.0), vec2(12.9898, 78.233))) * 43758.5453); if (gh > 0.988) { float ga = gh * 9000.0; sg += vec2(cos(ga), sin(ga)) * 0.35; sr = 0.16; } } // отдельные снежинки ловят солнце
#endif
    wRough = mix(wRough, sr, k);
    diffuseColor.rgb = mix(diffuseColor.rgb, sn, k); nn = mix(nn, nn * 0.25 + sg, k); wEm *= 1.0 - k;
  }
#endif
#ifdef W_GLOW
  wEm += diffuseColor.rgb * vColor.a * vec3(1.0, 0.94, 0.82);
#endif
  nn *= 1.0 - smoothstep(25.0, 90.0, dist) * 0.8;
  wN3 = normalize(gT * nn.x + gB * nn.y + gN * sqrt(max(0.05, 1.0 - dot(nn, nn))));
}`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * wRough;")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#if TQ > 0
normal = normalize((viewMatrix * vec4(wN3, 0.0)).xyz);
#endif`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += wEm;");
    };
    mats.add(m);
    return m;
  }

  // ───────── вода: две бегущие ряби, глубина и отражение неба с домами ─────────
  const waterSet = set("water");
  waterSet.c = waterSet.n;
  async function fillWater() {
    const nb = await get("water_n", Q === 2 ? 512 : 256, 2);
    if (nb) await queue(() => { const u = unquad(draw(nb)); const t = setup(new THREE.DataTexture(u.data, u.w, u.h), false); renderer.initTexture(t); swap(waterSet.n, t); });
  }
  function water(o = {}) {
    const m = new THREE.MeshStandardMaterial({ color: o.color || "#2c4644", roughness: 0.09, metalness: 0, ...(o.base || {}) });
    m.defines = { TQ: Q };
    m.customProgramCacheKey = () => "water8";
    const own = { tW: waterSet.n, uK: { value: new THREE.Vector4(o.scale || 0.07, o.wave ?? 0.42, o.speed ?? 1, o.city ?? 0.85) } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, own, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;").replace("#include <project_vertex>", `#include <project_vertex>
{ vec4 wp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wp = instanceMatrix * wp;
#endif
vWP = (modelMatrix * wp).xyz; }`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying vec3 vWP; uniform vec4 uPitA[8]; uniform vec4 uPitB[8]; uniform sampler2D tW; uniform vec4 uK; uniform float uTime; uniform float uFlat; uniform float uIce; uniform float uSnow; uniform sampler2D tSnow; float iceK = 0.0; vec3 wN3; vec3 wEm;
${REFLECT_GLSL}
// без живых отражений берег рисуем сами: тёмные кроны и дома, над ними небо
vec3 bankRef(vec3 R, float city) {
  vec3 s = skyRef(R, city); if (uPr > 0.5) return s; float az = atan(R.z, R.x), t = texture2D(tNoise, vec2(az * 0.9, 0.71)).r, leaf = texture2D(tNoise, vec2(az * 5.0, R.y * 3.0)).r, top = 0.11 + 0.24 * t;
  return mix(s, uHor * vec3(0.12, 0.16, 0.075) * (0.55 + leaf), smoothstep(top + 0.05, top - 0.03, R.y + leaf * 0.08) * smoothstep(0.30, 0.44, t) * min(1.0, city * 1.2));
}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  for (int i = 0; i < 8; i++) { vec2 pd = vWP.xz - uPitA[i].xy; float ps = dot(pd, uPitA[i].zw); if (ps > uPitB[i].x && ps < uPitB[i].y && abs(pd.x * uPitA[i].w - pd.y * uPitA[i].z) < uPitB[i].z) discard; }
  vec3 vd = cameraPosition - vWP; float dist = length(vd); vd /= dist;
  float t = uTime * uK.z;
  vec2 p = vWP.xz * uK.x;
  vec4 a = texture2D(tW, p + vec2(0.021, 0.013) * t), b = texture2D(tW, p.yx * 0.37 + vec2(-0.009, 0.017) * t), c = texture2D(tW, p * 3.1 + vec2(-0.05, 0.04) * t);
  vec2 n = (a.xy + b.xy - 1.0) * uK.y + (c.xy - 0.5) * uK.y * 0.6 * smoothstep(60.0, 8.0, dist);
  n *= 1.0 / (1.0 + dist * 0.03);
  wN3 = normalize(vec3(n.x, 1.0, n.y));
  float F = 0.03 + 0.97 * pow(1.0 - clamp(dot(vd, wN3), 0.09, 1.0), 5.0);
  vec3 R = reflect(-vd, wN3); R.y = abs(R.y);
  float crest = smoothstep(0.55, 0.95, a.a * 0.6 + b.a * 0.5);
  diffuseColor.rgb *= (0.75 + 0.5 * crest) * (1.0 - F);
  wEm = bankRef(R, uK.w) * F * 0.9;
  if (uIce > 0.01) { // зимой вода подо льдом: где-то его замело, где-то он тёмный и гладкий, с трещинами
    vec4 q = texture2D(tNoise, vWP.xz * 0.017), q2 = texture2D(tNoise, vWP.xz * 0.13 + 0.37), q3 = texture2D(tNoise, vWP.xz * 0.045 + 0.7); float drift = smoothstep(0.30, 0.56, q.r * 0.55 + q2.g * 0.25 + q3.b * 0.2 + (uSnow - 0.55) * 0.45);
    float wd = 0.012 + dist * 0.0006, crack = smoothstep(wd, 0.0, abs(q3.r - 0.5)) * 0.7 + smoothstep(wd * 0.7, 0.0, abs(q2.r - 0.52)) * 0.35; vec3 bare = mix(vec3(0.115, 0.150, 0.165), vec3(0.24, 0.29, 0.31), q2.b) + crack * 0.22, snowC = mix(vec3(0.60, 0.68, 0.80), vec3(0.88, 0.90, 0.93), texture2D(tSnow, vWP.xz * 0.5).a);
    vec2 g = (q2.rg - 0.5) * mix(0.02, 0.16, drift); vec3 iN = normalize(vec3(g.x, 1.0, g.y)); float iF = (0.04 + 0.5 * pow(1.0 - clamp(dot(vd, iN), 0.0, 1.0), 5.0)) * (1.0 - drift); vec3 iR = reflect(-vd, iN); iR.y = abs(iR.y);
    iceK = uIce; diffuseColor.rgb = mix(diffuseColor.rgb, mix(bare, snowC, drift), iceK); wEm = mix(wEm, bankRef(iR, uK.w) * iF * 0.8, iceK); wN3 = normalize(mix(wN3, iN, iceK));
  }
}`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.62, iceK);")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(wN3, 0.0)).xyz);")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += wEm;")
        // альфа 0.05 — вода: экранные отражения кладут на неё берег с рябью
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a = mix(0.05, 1.0, max(uFlat, step(0.5, iceK)));");
    };
    mats.add(m);
    return m;
  }

  // ───────── картинки с прозрачностью: листва и трава ─────────
  const cards = new Map();
  function card(name) {
    let u = cards.get(name);
    if (!u) {
      const t = new THREE.DataTexture(pix(1, 1, [90, 130, 70, 255]), 1, 1); t.colorSpace = SRGB; t.needsUpdate = true;
      u = { value: t, name };
      cards.set(name, u);
      if (started) fillCard(u);
    }
    return u;
  }
  const fillCard = (u) => turn(async () => {
    if (u.name === "sky") { // облака снимаем покрупнее и одним каналом: 8 тысяч точек по кругу
      try {
        const b = await createImageBitmap(await (await fetch("/assets/sky.webp")).blob(), Q ? { imageOrientation: "flipY" } : { imageOrientation: "flipY", resizeWidth: 4096, resizeHeight: 1024, resizeQuality: "high" });
        await queue(() => { const t = setup(new THREE.Texture(b), false); t.format = THREE.RedFormat; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; renderer.initTexture(t); b.close?.(); swap(u, t); }); return;
      } catch (e) { console.warn("[hapuga] облака", e.message || e); }
    }
    const twig = u.name.startsWith("twig"), b = await get(u.name, 0);
    if (!b) return;
    await queue(() => {
      const c = draw(b), id = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      const t = setup(new THREE.DataTexture(new Uint8Array(id.data.buffer), c.width, c.height), true);
      if (twig) { t.mipmaps = coverMips(new Uint8Array(id.data.buffer), c.width, c.height); t.generateMipmaps = false; }
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      renderer.initTexture(t); swap(u, t);
      for (const f of u.on || []) f(t);
    });
  });
  // для материалов three.js, которым нужен map напрямую
  const onCard = (name, fn) => { const u = card(name); (u.on || (u.on = [])).push(fn); fn(u.value); };

  // ───────── отражения улицы для машин и стекла ─────────
  // в файле корень из яркости, делённой на 16: так в 8 бит влезает и солнце, и тень
  async function envMap(name) {
    const b = await bitmap(name, 0);
    // солнце светит отдельно: останься оно ещё и в отражении, белые крыши машин выгорали бы пятном
    const top = name === "env_day" ? 1.7 : 5, c = draw(b), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, f = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i += 4) for (let k = 0; k < 3; k++) { const v = d[i + k] / 255, e = v * v * 16; f[i + k] = e > top ? top + (e - top) * 0.1 : e; f[i + 3] = 1; }
    const t = new THREE.DataTexture(f, c.width, c.height, THREE.RGBAFormat, THREE.FloatType);
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace;
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    while (hold?.()) await new Promise((r) => setTimeout(r, 60)); // пока собираются шейдеры, рисовать нельзя: карта встанет в общую очередь за сотней сборок
    const out = envKit(THREE, renderer).fromPano(t).texture; t.dispose();
    return out;
  }

  // ───────── порядок загрузки ─────────
  // сначала то, что под ногами, потом стены, листва и одежда; комнаты — когда заходишь
  let doneCb = null, ready = false, hold = null;
  function start(first = []) {
    started = true;
    const rest = [...sets.values()].filter((s) => s !== noise && s !== waterSet);
    const order = [...first.map((n) => sets.get(n)).filter(Boolean), ...rest.filter((s) => !first.includes(s.name))];
    const head = Promise.all([fillNoise(), ...order.slice(0, first.length).map(fill)]);
    const all = head.then(() => Promise.all([...arrays.map(fillArray), ...[...cards.values()].map(fillCard), fillWater(), ...order.slice(first.length).map(fill)]));
    all.then(() => { ready = true; doneCb?.(); });
    return { head, all };
  }
  function setQuality(g) {
    const q = g === "low" ? 0 : g === "mid" ? 1 : 2;
    if (q === Q) return;
    Q = q;
    for (const m of mats) { if (m.defines) m.defines.TQ = Q; m.needsUpdate = true; }
    if (!Q) for (const A of arrays) { A.q = -1; A.ready.value = 0; }
    if (started) { for (const s of sets.values()) if (s !== noise && s !== waterSet) fill(s); arrays.forEach(fillArray); }
  }

  // снимок для карточки или иконки: непрозрачное остаётся непрозрачным
  const flat = (f) => { U.uFlat.value = 1; try { return f(); } finally { U.uFlat.value = 0; } };
  return { U, flat, waterN: waterSet.n, mat, water, set, array, card, onCard, envMap, start, setQuality, mats, METRES, get q() { return Q; }, get started() { return started; }, get ready() { return ready; }, onDone(f) { doneCb = f; }, set hold(f) { hold = f; } };
}
