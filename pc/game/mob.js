// Толпа ПК-версии: те же модели, что у героев. Все движения заранее посчитаны в одну текстуру с матрицами костей,
// поэтому сотни прохожих идут по записи с живых людей, а видеокарта рисует каждый вид одним вызовом.
export const PUPS = [
  { look: "hoodie", ids: { hair: "crop", legs: "jeans" }, face: 1 }, { look: "jacket", ids: { top: "bomber", hair: "messy", legs: "jeans5" }, face: 5 }, { look: "tee", ids: { top: "tee", hair: "slick", legs: "cargo" }, face: 8 }, { look: "coat", ids: { hair: "part" }, face: 2 }, { look: "suit", ids: { top: "suit", hair: "slick" }, face: 2, shoeLook: "shoes" },
  { look: "puffer", hat: "beanie", ids: { legs: "jeans" }, face: 1 }, { look: "jacket", ids: { top: "denim", hair: "crop", legs: "cargo" }, face: 6 }, { look: "puffer", hat: "cap", ids: { legs: "track" }, face: 3, beard: true }, { look: "knit", ids: { top: "sweater", hair: "part", legs: "trousers" }, face: 4, old: 1 }, { look: "hoodie", hat: "cap", ids: { legs: "cargo" }, face: 5 },
  { look: "tee", ids: { top: "polo", hair: "curly", legs: "jeans" }, face: 7 }, { look: "knit", ids: { top: "shirt", hair: "messy", legs: "jeans5" }, face: 8 },
  { look: "coat", female: true, ids: { hair: "bob", legs: "tight" }, face: 0, boots: true }, { look: "hoodie", female: true, ids: { hair: "bun", legs: "tight" }, face: 1 }, { look: "tee", female: true, ids: { hair: "long", legs: "ripped" }, face: 4 }, { look: "puffer", female: true, ids: { hair: "bun", legs: "tight" }, face: 0, boots: true }, { look: "knit", female: true, ids: { top: "knit", hair: "wave", legs: "jeans1" }, face: 2 },
  { look: "coat", female: true, hat: "beanie", ids: { hair: "low", legs: "skirt" }, face: 2, boots: true }, { look: "puffer", female: true, hat: "beanie", ids: { legs: "tight" }, face: 3, old: 1, boots: true }, { look: "suit", female: true, ids: { hair: "bun" }, face: 1, shoeLook: "shoes" }, { look: "tee", female: true, ids: { hair: "bob", legs: "skirt" }, face: 0 }, { look: "hoodie", female: true, ids: { hair: "curly", legs: "jeans1" }, face: 5 },
];
// Зимой те же люди одеты теплее: номера, лица и пол совпадают с летними
const WINTER = [
  { look: "puffer", hat: "beanie", ids: { legs: "jeans" }, boots: true, gloves: 1 }, { look: "jacket", hat: "beanie", ids: { top: "bomber", legs: "jeans5" }, gloves: 1 }, { look: "puffer", ids: { hair: "slick", legs: "cargo" }, boots: true }, { look: "coat", ids: { hair: "part" }, gloves: 1 }, { look: "coat", ids: { hair: "slick" }, shoeLook: "shoes", gloves: 1 },
  { look: "puffer", hat: "beanie", ids: { legs: "jeans" }, gloves: 1 }, { look: "parka", hat: "beanie", ids: { legs: "jeans" }, boots: true }, { look: "puffer", hat: "cap", ids: { legs: "track" }, boots: true }, { look: "coat", hat: "beanie", ids: { legs: "trousers" }, boots: true, gloves: 1 }, { look: "jacket", hat: "cap", ids: { top: "leather", legs: "cargo" }, boots: true },
  { look: "puffer", hat: "beanie", ids: { legs: "jeans" }, boots: true, gloves: 1 }, { look: "parka", ids: { hair: "messy", legs: "jeans5" }, gloves: 1 },
  { look: "coat", ids: { hair: "bob", legs: "tight" }, boots: true, gloves: 1 }, { look: "puffer", hat: "beanie", ids: { legs: "tight" }, boots: true }, { look: "parka", hat: "beanie", ids: { legs: "jeans1" }, boots: true, gloves: 1 }, { look: "puffer", ids: { hair: "bun", legs: "tight" }, boots: true, gloves: 1 }, { look: "puffer", ids: { hair: "pony", legs: "jeans1" }, boots: true },
  { look: "coat", hat: "beanie", ids: { hair: "low", legs: "skirt" }, boots: true, gloves: 1 }, { look: "puffer", hat: "beanie", ids: { legs: "tight" }, boots: true, gloves: 1 }, { look: "coat", ids: { hair: "bun", legs: "tight" }, boots: true, gloves: 1 }, { look: "parka", ids: { hair: "bob", legs: "tight" }, boots: true }, { look: "puffer", hat: "beanie", ids: { legs: "jeans1" }, boots: true, gloves: 1 },
].map((w, i) => ({ face: PUPS[i].face, old: PUPS[i].old, female: PUPS[i].female, beard: PUPS[i].beard, ...w }));
// Новогодние: Дед Мороз, Снегурочка и катающиеся на коньках. Стоят в конце обоих списков, в случайные прохожие не попадают
const FEST = [
  { fest: "ded", look: "coat", hat: "beanie", ids: { legs: "trousers" }, face: 4, boots: true, gloves: "#a3201f" }, { fest: "sneg", female: true, look: "coat", hat: "beanie", ids: { legs: "tight" }, face: 1, boots: true, gloves: "#e9e6df" },
  { fest: "hockey", look: "knit", ids: { top: "sweater", hair: "messy", legs: "jeans" }, face: 1, boots: true, gloves: 1 }, { fest: "hockey", look: "puffer", hat: "beanie", ids: { legs: "track" }, face: 5, boots: true }, { fest: "hockey", look: "jacket", hat: "beanie", ids: { top: "tracktop", legs: "jeans5" }, face: 8, boots: true, gloves: 1 }, { fest: "hockey", look: "hoodie", hat: "cap", ids: { legs: "track" }, face: 2, boots: true },
  { fest: "ice", female: true, look: "knit", ids: { top: "sweater", hair: "pony", legs: "tight" }, face: 1, boots: true, gloves: "#d9d4ca" }, { fest: "ice", female: true, look: "puffer", hat: "beanie", ids: { legs: "tight" }, face: 0, boots: true, gloves: 1 }, { fest: "ice", female: true, look: "hoodie", ids: { hair: "bun", legs: "jeans1" }, face: 2, boots: true }, { fest: "ice", female: true, look: "puffer", ids: { hair: "bob", legs: "jeans1" }, face: 4, boots: true, gloves: "#a3201f" },
];
const N0 = PUPS.length; PUPS.push(...FEST); WINTER.push(...FEST);
const WALK = [["walkFast", "walkFast", "walk", "walkPocket", "walkHeavy", "walkSwing", "walkProud", "walkPhone"], ["walkHips", "walkFast", "walkHips", "walkHips", "walkPhone", "walk"]];
const IDLE = [["idle", "idlePocket", "idleFold", "smoke", "idleProud", "idleHeavy"], ["idle", "idleHips", "idleFold", "idlePocket", "idleLook"]];
const USED = [...new Set([...WALK.flat(), ...IDLE.flat(), "walkSad", "idleOld", "walkLimp", "jog", "sprint", "idlePhone", "argue", "laugh", "cheer", "idleWave", "dance", "dance2", "box", "traffic", "cold", "walkDrunk", "film", "walkHappy", "eat", "drink", "sit", "sitPhone", "sitTalk", "sitLaugh", "sitFold", "sitSmoke", "sitEat", "skate", "skateNew"])];

export function createMob(THREE, K) {
  const { brands, META, NAMES, SK, motion, weldSteps, dress, bodyMat, wear } = K, NB = NAMES.length, W = 2046, { CLIPS, JOINTS } = motion, ROWS = {}, JI = NAMES.map((n) => JOINTS.indexOf(n)); let tex = null, hands = null, total = 0, now0 = PUPS;
  for (const s of "mf") for (const n of USED) { ROWS[s + n] = total; total += CLIPS[n].n; }
  function bake() {
    y0 = Math.ceil((total * NB * 3) / W); r0 = Math.ceil((y0 * W) / (NB * 3)); const D = new Float32Array(W * Math.ceil(((r0 + DOLLS) * NB * 3) / W) * 4), q = new THREE.Quaternion(), G = NAMES.map(() => new THREE.Matrix4()), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); hands = new Float32Array(total * 3);
    for (const s of "mf") {
      const { J, inv } = SK[s], leg = J[0][1], L = motion.liftOf(s), F = motion.fixOf(s), loc = J.map((a, i) => (META.par[i] < 0 ? a : a.map((x, k) => x - J[META.par[i]][k])));
      for (const n of USED) {
        const c = CLIPS[n]; let r = ROWS[s + n];
        for (let f = 0; f < c.n; f++, r++) for (let b = 0; b < NB; b++) {
          const j = JI[b], p = META.par[b]; if (j >= 0) { const k = (f * JOINTS.length + j) * 4; motion.turn(q.set(c.q[k], c.q[k + 1], c.q[k + 2], c.q[k + 3]).normalize(), F[j]); } else if (/^fing|^tip/.test(NAMES[b])) q.setFromAxisAngle(v.set(0, 0, 1), NAMES[b].endsWith("L") ? 0.36 : -0.36); else q.identity();
          v.set(...loc[b]); if (p < 0) v.set(loc[b][0] + c.p[f * 3] / 32000 * leg, loc[b][1] + (c.p[f * 3 + 1] / 32000 + L[n][f]) * leg, loc[b][2] + c.p[f * 3 + 2] / 32000 * leg);
          G[b].compose(v, q, one); if (p >= 0) G[b].premultiply(G[p]); if (NAMES[b] === "handR") { hands[r * 3] = G[b].elements[12]; hands[r * 3 + 1] = G[b].elements[13]; hands[r * 3 + 2] = G[b].elements[14]; }
          const e = m.multiplyMatrices(G[b], inv[b]).elements, o = (r * NB + b) * 12; for (let k = 0; k < 3; k++) { D[o + k * 4] = e[k]; D[o + k * 4 + 1] = e[4 + k]; D[o + k * 4 + 2] = e[8 + k]; D[o + k * 4 + 3] = e[12 + k]; }
        }
      }
    }
    tex = new THREE.DataTexture(D, W, D.length / 4 / W, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; U.tBone.value = tex;
    const h = tex.image.height - y0; tail = new THREE.DataTexture(new Float32Array(W * h * 4), W, h, THREE.RGBAFormat, THREE.FloatType); here.set(0, y0);
  }
  // Живые позы: сбитых ведёт физика (falls.js), готовой записи для них нет. Им отданы строки в хвосте той же таблицы, и за кадр в видеокарту досылается только эта полоска
  const DOLLS = 48, here = new THREE.Vector2(), rows = []; let y0 = 0, r0 = 0, tail = null, fresh = false; for (let i = DOLLS - 1; i >= 0; i--) rows.push(i);
  const live = { lend: () => (tex && rows.length ? rows.pop() : -1), free: (k) => { rows.push(k); }, at: (k) => { fresh = true; return ((r0 + k) * NB * 3 - y0 * W) * 4; }, get data() { return tail.image.data; }, row: (k) => r0 + k, flush(renderer) { if (!fresh) return; fresh = false; renderer.copyTextureToTexture(tail, tex, null, here, 0); } };
  const U = { tBone: { value: null } };
  const ATT = `
attribute vec4 iP; attribute vec4 iS; attribute vec4 iA; attribute vec4 iB; attribute vec4 iD; attribute vec4 iC; attribute vec4 iE; attribute vec4 skinIndex; attribute vec4 skinWeight; uniform highp sampler2D tBone;
vec4 bR(int i) { return texelFetch(tBone, ivec2(i % ${W}, i / ${W}), 0); }
mat4 bM(float b, int row) { int i = (row * ${NB} + int(b + 0.5)) * 3; vec4 x = bR(i), y = bR(i + 1), z = bR(i + 2); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
mat4 bS(int row) { mat4 m = bM(skinIndex.x, row) * skinWeight.x + bM(skinIndex.y, row) * skinWeight.y;
#ifndef FAR
 m += bM(skinIndex.z, row) * skinWeight.z + bM(skinIndex.w, row) * skinWeight.w;
#else
 m /= max(0.01, skinWeight.x + skinWeight.y);
#endif
 return m; }
mat4 bC(vec4 a) { float f = floor(a.z); int r = int(a.x + 0.5) + int(mod(f, a.y));
#ifdef FAR
 return bS(r);
#else
 int r1 = int(a.x + 0.5) + int(mod(f + 1.0, a.y)); float k = a.z - f; return bS(r) * (1.0 - k) + bS(r1) * k;
#endif
}
mat4 PM; vec3 hexC(float h) { vec3 c = vec3(floor(h / 65536.0), floor(mod(h, 65536.0) / 256.0), mod(h, 256.0)) / 255.0; return pow(c, vec3(1.1)); } // корень из яркости: в нём лежат и остальные цвета
void crowdM() { PM = bC(iA); if (iB.w > 0.02) PM = PM * (1.0 - iB.w) + bC(iB) * iB.w; }
vec3 crowdV(vec3 p, float j) { vec3 q = (PM * vec4(p, j)).xyz; q *= mix(vec3(1.0), vec3(iS.x, iS.y, iS.x), j); float c = cos(iP.w), s = sin(iP.w); return vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c) + iP.xyz * j; }`;
  const wire = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>" + ATT); };
  const mats = {}, matOf = (lod) => (mats[lod] ||= [false, true].map((hair) => {
    const m = bodyMat(lod === 2 && !hair ? { side: THREE.FrontSide } : {}, hair), f = m.onBeforeCompile; m.defines = { ...(m.defines || {}), ...(lod === 2 ? { FAR: 1 } : {}) }; m.customProgramCacheKey = () => "mob2" + hair + (lod === 2);
    m.onBeforeCompile = (sh) => { f(sh); wire(sh); sh.vertexShader = sh.vertexShader.replace("#include <beginnormal_vertex>", "crowdM(); vec3 objectNormal = normalize(crowdV(normal, 0.0));").replace("#include <begin_vertex>\n", "vec3 transformed = crowdV(position, 1.0);\n").replace("vPT = aTint;", "vPT = aTint; { float sl = aMat.z; if (sl > 0.5) vPT.rgb *= hexC(sl < 1.5 ? iC.x : sl < 2.5 ? iC.y : sl < 4.5 ? iS.w : sl < 5.5 ? iE.x : iD.x); }").replace("vPr = int(aPr + 0.5);", "{ float sl = aMat.z; vPr = int((sl < 0.5 ? 0.0 : sl < 1.5 ? iC.w : sl < 2.5 ? iE.y : sl < 4.5 ? 0.0 : sl < 5.5 ? iE.z : iE.w) + 0.5); }"); }; return m;
  }));
  const depth = {}; const depthOf = (lod) => (depth[lod] ||= (() => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.defines = lod === 2 ? { FAR: 1 } : {}; m.customProgramCacheKey = () => "mobd" + (lod === 2); m.onBeforeCompile = (sh) => { wire(sh); sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "crowdM(); vec3 transformed = crowdV(position, 1.0);"); }; return m; })());

  // dark: копия только для карт теней
  function* mesh(i, lod, cap, dark = false) {
    if (!tex) bake(); const o = now0[i], raw = yield* weldSteps(dress({ ...o, uid: "pup" + i, top: "#ffffff", pants: "#ffffff", hair: "#ffffff", shoes: "#ffffff", hatColor: "#ffffff", pup: 1 }), lod, true); if (o.fest) yield "костюм"; const g0 = yield* wear(raw, o.female ? "f" : "m", o.fest, lod), g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const [k, a] of Object.entries(g0.attributes)) g.setAttribute(k, a); g.groups = g0.groups;
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 28), 28, 1); buf.setUsage(THREE.DynamicDrawUsage); ["iP", "iS", "iA", "iB", "iD", "iC"].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, k * 4))); g.setAttribute("iE", new THREE.InterleavedBufferAttribute(buf, 4, 24)); g.instanceCount = 0;
    const L = Math.min(lod, 2); if (dark) g.groups = []; const m = new THREE.Mesh(g, dark ? matOf(L)[0] : matOf(L)); m.customDepthMaterial = depthOf(L); if (dark) { m.castShadow = true; m.layers.set(3); } m.frustumCulled = false; m.visible = false;
    return { m, a: buf.array, n: 0, cap, begin() { this.n = 0; }, end() { g.instanceCount = this.n; m.visible = this.n > 0; if (this.n) { buf.clearUpdateRanges(); buf.addUpdateRange(0, this.n * 28); buf.needsUpdate = true; } } };
  }
  // образцы: ближние и дальние люди и их тени. Шейдеры собираются заранее, а не когда первый прохожий вышел из-за угла
  function samples() { const g = new THREE.Group(), q = new THREE.PlaneGeometry(0.1, 0.1); for (const L of [1, 2]) for (const m of matOf(L)) { const o = new THREE.Mesh(q, m); o.customDepthMaterial = depthOf(L); o.castShadow = true; g.add(o); } g.visible = false; g.userData.still = true; return g; }
  // что надето на каждом виде: по этим моделям прохожему подбираются вещи с вешалки брендов
  const sets = new Map(); function worn(i) { const key = i + (now0 === WINTER ? 1000 : 0); let r = sets.get(key); if (r) return r; r = {}; for (const q of dress({ ...now0[i], uid: "pup" + i, top: "#ffffff", pants: "#ffffff", hair: "#ffffff", shoes: "#ffffff", pup: 1 })) { const s = META.parts[q.id].slot, n = q.id.slice(2).replace(/^(beanie|cap)\d$/, "$1"); if (q.fix) continue; if (s === "top" || s === "over" || s === "full") r.top = n; else if (s === "legs") r.pants = n; else if (s === "feet") r.shoes = n; else if (s === "hat") r.hat = n; } sets.set(key, r); return r; }
  // половина народу в фирменном: цвет вещи свой, рисунок свой. Остальные в простом
  const HATC = [0x23262c, 0x3a4a5a, 0x5a2a2a, 0x2f3a2c, 0x16171b, 0x8a857a];
  function clothe(p, look) {
    const k = worn(p.va), sx = p.female ? 1 : 0, get = (part, odds, key) => { const v = part && Math.random() < odds ? brands.any(part, sx) : null; if (v) p[key] = v.hex; return v ? v.row : 0; }; p.dt = p.dp = p.ds = p.dh = 0; p.hatc = HATC[Math.floor(Math.random() * HATC.length)]; if (!brands || now0[p.va].fest) return;
    if (!look?.top) p.dt = get(k.top, 0.6, "top"); if (!look?.pants) p.dp = get(k.pants, 0.4, "pants"); if (!look?.shoes) p.ds = get(k.shoes, 0.6, "shoes"); p.dh = get(k.hat, 0.7, "hatc");
  }
  const pick = (a, r) => a[r % a.length], LEG = { m: META.skel.m.J[0][1], f: META.skel.f.J[0][1] };
  // какое движение у прохожего сейчас: имя клипа и доля; фаза ходьбы — по пройденному пути
  function act(p, now) {
    const s = p.female ? "f" : "m", k = p.female ? 1 : 0, r = (p.seed ??= Math.floor(Math.random() * 1e6)), old = now0[p.va].old; let n; const hold = p.prop && p.prop !== "light";
    switch (p.mode) {
      case "walk": n = p.limp > now ? "walkLimp" : hold ? "walkPhone" : old ? "walkSad" : pick(WALK[k], r); break;
      case "run": case "flee": n = r % 3 ? "jog" : "sprint"; break; case "march": case "drum": n = "walkProud"; break;
      case "sit": n = p.act || "sit"; break; case "talk": n = r % 3 ? "argue" : "laugh"; break; case "phone": n = "idlePhone"; break; case "clap": n = "cheer"; break; case "cheer": n = r % 2 ? "cheer" : "idleWave"; break;
      case "skate": n = p.novice ? "skateNew" : "skate"; break; case "dance": n = p.prop === "light" ? "idleWave" : r % 2 ? "dance" : "dance2"; break; case "perform": n = r % 2 ? "dance2" : "dance"; break; case "strum": n = "idleFold"; break; case "fight": n = "box"; break; case "film": n = "film"; break;
      default: n = hold ? "idlePhone" : old ? "idleOld" : pick(IDLE[k], r >> 4);
    }
    const c = CLIPS[n], d = Math.min(1.2, Math.hypot(p.x - (p.lx ?? p.x), p.z - (p.lz ?? p.z))); p.lx = p.x; p.lz = p.z; p.cy = (p.cy ?? (r % 100) / 100) + (c.stride ? d / (c.stride * LEG[s] * p.h) : 0);
    const t = c.stride ? (p.cy / c.cyc) % 1 : ((now / 1000 + (r % 997) / 37) / c.sec) % 1;
    if (p.clip !== n) { p.was = p.clip; p.wasT = p.ct || 0; p.fade = p.clip ? now : -1e9; p.clip = n; } p.ct = t; return n;
  }
  const row = (p, n) => ROWS[(p.female ? "f" : "m") + n], H = [0, 0, 0];
  function hand(p) { const c = CLIPS[p.clip], o = (row(p, p.clip) + Math.floor(p.ct * c.n) % c.n) * 3; H[0] = hands ? hands[o] : 0.2; H[1] = hands ? hands[o + 1] : 0.9; H[2] = hands ? hands[o + 2] : 0; return H; }
  function write(a, o, p, now) { const c = CLIPS[p.clip], w = Math.max(0, 1 - (now - p.fade) / 260); a[o] = row(p, p.clip); a[o + 1] = c.n; a[o + 2] = p.ct * c.n; a[o + 3] = 0; if (w > 0.02 && p.was) { const q = CLIPS[p.was]; a[o + 4] = row(p, p.was); a[o + 5] = q.n; a[o + 6] = p.wasT * q.n; a[o + 7] = w; } else a[o + 7] = 0; }
  return { bake: () => { if (!tex) bake(); }, get PUPS() { return now0; }, setWinter(on) { now0 = on ? WINTER : PUPS; }, FAB: PUPS.map(() => [0]), MARCH: [4, 19], FEST: { ded: N0, sneg: N0 + 1, m: [2, 3, 4, 5].map((k) => N0 + k), f: [6, 7, 8, 9].map((k) => N0 + k) }, mesh, samples, act, hand, write, live, clothe, stock: () => brands.stock(), mine: (p, b) => { const part = worn(p.va).top, hex = "#" + b.color.toString(16).padStart(6, "0"); brands.mine(b.name, hex); const it = brands.mineFor(part); return it ? brands.row(it, p.female ? 1 : 0) : 0; }, pc: true };
}
