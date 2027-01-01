// Отсканированные предметы (Poly Haven, CC0): бочки, коробки, мешки, щитки, лавки, мелкий мусор.
// Двор у бара расставлен руками, по городу предметы раскладываются сами вдоль стен: у каждого дома всегда одни и те же.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { slim, solo } from "./slim.js";
import { acSpot } from "./stucco.js";

export function createThings(THREE, scene, G, envMap) {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const cache = new Map();
  // Стекло из файлов с настоящим преломлением: ради него three.js рисует весь город второй раз. Лампа у бара и бутылки того не стоят, берём простое
  // модель → список { geo, mat, m, lod, r }: положение узла внутри файла запоминаем, чтобы ставить копиями. lod: вблизи как есть, подальше четверть
  // треугольников, вдали одна шестнадцатая. Кондиционеры на стенах без этого были четвертью всей работы видеокарты
  const lods = (g) => { const n = (g.index ? g.index.count : g.attributes.position.count) / 3; return n < 300 ? [g, g, g] : [g, slim(THREE, g, 0.25, 0.02), slim(THREE, g, Math.max(0.06, 90 / n), 0.08)]; };
  // Одинаковый набор картинок и одни и те же настройки: тогда на все предметы хватает четырёх шейдеров вместо пятнадцати, и каждый собирается заранее
  const dot = (...c) => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }, WHITE = dot(255, 255, 255, 255), FLAT = dot(128, 128, 255, 255);
  function same(s) {
    const m = new THREE.MeshStandardMaterial(); for (const k of ["name", "map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "roughness", "metalness", "emissiveIntensity", "opacity", "transparent", "alphaTest", "depthWrite"]) if (s[k] !== undefined) m[k] = s[k];
    m.color.copy(s.color); m.emissive.copy(s.emissive); if (s.normalScale) m.normalScale.copy(s.normalScale); m.map ||= WHITE; m.normalMap ||= FLAT; m.roughnessMap ||= WHITE; m.metalnessMap ||= m.roughnessMap; m.side = THREE.DoubleSide; m.userData.tr = s.transmission || 0; return m;
  }
  let busy = 0; // сколько моделей ещё в пути
  function load(id) {
    if (!cache.has(id)) busy++, cache.set(id, L.loadAsync("/assets/things/" + id + ".glb").then((g) => {
      const out = []; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const m = same(o.material); m.envMap = envMap; m.envMapIntensity = 0.75; if (m.userData.tr > 0) { m.transparent = true; m.forceSinglePass = true; m.opacity = /wine_(red|light)/.test(m.name) ? 0.85 : 0.38; m.depthWrite = false; m.roughness = Math.min(m.roughness, 0.12); m.envMapIntensity = 1.4; m.userData.glass = 1; } if (m.transparent && m.map && !m.userData.glass) { m.transparent = false; m.alphaTest = 0.5; } for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8; out.push({ geo: o.geometry, mat: m, m: o.matrixWorld.clone(), name: o.name }); });
      const b = new THREE.Box3(), q = new THREE.Box3(); for (const p of out) { p.geo.computeBoundingBox(); q.copy(p.geo.boundingBox).applyMatrix4(p.m); b.union(q); p.r = q.getSize(new THREE.Vector3()).length() / 2; p.lod = lods(p.geo); } out.box = b; return out;
    }).catch((e) => { console.warn("[hapuga] предмет", id, e.message || e); return Object.assign([], { box: new THREE.Box3() }); }).finally(() => busy--));
    return cache.get(id);
  }
  // одна вещь: группа, в которую модель приедет, когда загрузится. part — номер куска, если в файле набор
  function make(id, { s = 1, part = null, ground = true, shadow = true } = {}) {
    const g = new THREE.Group(); load(id).then((L) => {
      const use = L.filter((_, i) => part === null || part === i), y = ground && L.length ? L.box.min.y : 0, r = Math.max(0.05, ...use.map((p) => p.r)) * s, lod = new THREE.LOD();
      const put = (to, p, k) => { const m = new THREE.Mesh(p.lod[k], p.mat); m.matrixAutoUpdate = false; m.matrix.copy(p.m); m.matrix.elements[13] -= y; to.add(m); return m; };
      [0, 1, 2].forEach((k) => { const h = new THREE.Group(); for (const p of use) put(h, p, k).receiveShadow = true; lod.addLevel(h, [0, 10, 38][k] * r); }); g.add(lod);
      if (shadow) for (const p of use) { const m = put(g, p, r > 0.5 ? 1 : 2); m.castShadow = true; m.layers.set(3); }
      g.scale.setScalar(s); g.userData.box = L.box;
    }); return g;
  }
  function place(to, list) { for (const [id, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, part = null] of list) { const g = make(id, { s, part, ground: !rx && !rz }); g.position.set(x, y, z); g.rotation.set(rx, ry, rz, "YXZ"); to.add(g); } }

  // ───────── город ─────────
  // id: сколько копий рисуем сразу, дальность, высота над землёй
  const KIND = {
    trashbag: { n: 60, d: 90 }, cardboard_box_01: { n: 60, d: 80 }, metal_trash_can: { n: 40, d: 110, part: 1 }, utility_box_01: { n: 24, d: 130 }, utility_box_02: { n: 24, d: 130 }, power_box_01: { n: 40, d: 100 }, security_camera_01: { n: 40, d: 60 }, exterior_aircon_unit: { n: 150, d: 150, part: 0 },
    plastic_crate_02: { n: 30, d: 70 }, wooden_crate_02: { n: 24, d: 90 }, old_tyre: { n: 24, d: 80 }, can_rusted: { n: 40, d: 30 }, russian_food_cans_01: { n: 20, d: 30 }, spray_paint_bottles: { n: 14, d: 26, part: 1 }, water_manhole_cover: { n: 60, d: 90 }, planter_box_01: { n: 30, d: 110 }, security_light: { n: 40, d: 90 }, street_rat: { n: 6, d: 40 },
  };
  const tiles = new Map(), ims = new Map(); let dirty = true, lx = 1e9, lz = 1e9, t = 0;
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; };
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  const mat = (x, y, z, ry, s = 1, rx = 0) => new THREE.Matrix4().compose(v0.set(x, y, z), q0.setFromEuler(e0.set(rx, ry, 0, "YXZ")), v1.set(s, s, s));
  // дорога и чужие дома: туда ничего не ставим
  const free = (x, z, r, road) => { if (G.buildingAt(x, z, 0) || G.pitAt?.(x, z, 0.8)) return false; const h = G.nearestEdge(x, z, road, 24); return !h || h.d > (h.e.w || 6) / 2 + r; };
  // витрины и двери: [x, z, нормаль, полуширина, верх]. Перед ними и поверх них ничего не ставим
  const fronts = new Map(), round = (key) => { const [i, j] = key.split(",").map(Number), L = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) L.push(i + a + "," + (j + b)); return L; };
  const inWay = (o, F) => { for (const f of F) { const dx = o.x - f[0], dz = o.z - f[1]; if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue; const out = dx * f[2] + dz * f[3]; if (out > -0.5 && out < 1.6 && Math.abs(dx * f[3] - dz * f[2]) < f[4] + 0.45 && o.m.elements[13] < f[5]) return true; } return false; };
  // чего не рисуем, то и не держит
  const keep = (o, F) => { if (o.id === "water_manhole_cover" || o.free || !inWay(o, F)) return true; o.gone = true; if (o.own) o.own.off = true; return false; };
  function front(key, F) { if (F.length) fronts.set(key, F); else fronts.delete(key); if (F.length) for (const k of round(key)) { const L = tiles.get(k); if (!L) continue; const n = L.filter((o) => keep(o, F)); if (n.length < L.length) { tiles.set(k, n); dirty = true; } } }
  function* tile(key, T, road, walls = []) {
    const out = []; let seed = 7; for (const c of key) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619); const R = rng(seed), add = (id, m) => { const r = { id, m, key, x: m.elements[12], z: m.elements[14] }; out.push(r); return r; };
    let nb = 0; for (const b of T.b) {
      if (++nb % 2 === 0) yield "вещи у домов"; if (b.flags & 1 || b.h < 5 || b.mh > 0.2 || b.st >= 20 || b.icon || b.kind) continue; const P = b.rings[0], n = P.length / 2; let ar = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; } const sg = ar > 0 ? 1 : -1; let left = 3;
      for (let i = 0; i < n && left > 0; i++) {
        if (i % 12 === 11) yield "вещи у домов"; const j = (i + 1) % n, ax = P[i * 2], az = P[i * 2 + 1], dx = P[j * 2] - ax, dz = P[j * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 7) continue; const ux = dx / l, uz = dz / l, nx = uz * sg, nz = -ux * sg, ry = Math.atan2(nx, nz), at = (s, o) => [ax + ux * s + nx * o, az + uz * s + nz * o];
        if (R() < 0.3) { const [x, z] = at(1 + R() * (l - 2), 0.12); add("security_camera_01", mat(x, 3.0, z, ry)); }
        if (R() < 0.25) { const [x, z] = at(1 + R() * (l - 2), 0.1); add("security_light", mat(x, 3.2, z, ry)); }
        if (R() < 0.35) { const [x, z] = at(1 + R() * (l - 2), 0.14); add("power_box_01", mat(x, 1.1, z, ry)); }
        if (R() > 0.42) continue; const s = 2 + R() * (l - 4), [x, z] = at(s, 0.75); if (!free(x, z, 0.9, road)) continue; left--; const k = R();
        if (k < 0.34) { add("trashbag", mat(x, 0, z, ry + R() * 6, 0.9 + R() * 0.3)); if (R() < 0.7) { const [x2, z2] = at(s + 1.1, 0.6); add("cardboard_box_01", mat(x2, 0, z2, R() * 6)); } if (R() < 0.4) { const [x2, z2] = at(s - 1, 0.7); add("metal_trash_can", mat(x2, 0, z2, R() * 6)); } if (R() < 0.12) { const [x2, z2] = at(s + 2.2, 0.5); add("street_rat", mat(x2, 0, z2, ry + 1.5)); } }
        else if (k < 0.5) { add(R() < 0.5 ? "utility_box_01" : "utility_box_02", mat(...[at(s, 0.5)[0], 0, at(s, 0.5)[1]], ry)); if (R() < 0.4) { const [x2, z2] = at(s + 1.2, 0.35); add("spray_paint_bottles", mat(x2, 0, z2, R() * 6)); } }
        else if (k < 0.68) { add("wooden_crate_02", mat(x, 0, z, ry + (R() - 0.5) * 0.6)); if (R() < 0.6) { const [x2, z2] = at(s + 1, 0.6); add("plastic_crate_02", mat(x2, 0, z2, R() * 6)); } if (R() < 0.5) { const [x2, z2] = at(s + 1.6, 0.5); add("old_tyre", mat(x2, 0.0, z2, R() * 6)); } }
        else if (k < 0.86) add("planter_box_01", mat(x, 0, z, ry)); else { add("can_rusted", mat(x, 0, z, R() * 6)); const [x2, z2] = at(s + 0.7, 0.9); add("russian_food_cans_01", mat(x2, 0, z2, R() * 6)); }
      }
    }
    yield "вещи у домов";
    // кондиционеры под окнами, со второго этажа: место считает stucco.js, поэтому рамы и балконы они не перекрывают
    for (const w of walls) if (w.l > 6 && w.top > 6 && R() < 0.6) for (let k = 0, n = 1 + Math.floor(R() * Math.min(5, w.l / 7)); k < n; k++) { if (++nb % 12 === 0) yield "кондиционеры"; const p = acSpot(w, R); if (p) add("exterior_aircon_unit", mat(p[0], p[1], p[2], p[3])); }
    yield "кондиционеры";
    // банкоматы: в стене, лицом к улице, до трёх на квартал. Свой счёт случайностей, чтобы остальные вещи остались на местах
    const RA = rng(seed ^ 0x5bd1e995), spots = []; let bn = 0;
    for (const b of T.b) {
      if (++bn % 6 === 0) yield "банкоматы"; if (b.flags & 1 || b.h < 6 || b.mh > 0.2 || b.st >= 20 || b.icon || b.kind) continue; const P = b.rings[0], n = P.length / 2; let ar = 0, best = null; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += P[i * 2] * P[j * 2 + 1] - P[j * 2] * P[i * 2 + 1]; } const sg = ar > 0 ? 1 : -1;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = P[i * 2], az = P[i * 2 + 1], dx = P[j * 2] - ax, dz = P[j * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < 6) continue; const ux = dx / l, uz = dz / l, nx = uz * sg, nz = -ux * sg, s = 1.1 + RA() * (l - 2.2), x = ax + ux * s, z = az + uz * s, h = G.nearestEdge(x + nx * 6, z + nz * 6, road, 20); if (!h || h.d > 13) continue; const q = G.along(h.e, h.s), face = ((q.x - x) * nx + (q.z - z) * nz) / (Math.hypot(q.x - x, q.z - z) || 1); if (face < 0.55 || !free(x + nx * 0.9, z + nz * 0.9, 0.5, road) || (best && best.k > face)) continue; best = { k: face, x: x + nx * 0.02, z: z + nz * 0.02, ry: Math.atan2(nx, nz) }; }
      if (best) spots.push(best);
    }
    for (let k = 0; k < 3 && spots.length; ) { const a = spots.splice(Math.floor(RA() * spots.length), 1)[0]; if (out.some((o) => o.id === "atm" && Math.hypot(o.x - a.x, o.z - a.z) < 45)) continue; add("atm", mat(a.x, 0, a.z, a.ry)); k++; }
    // люки на проезжей части
    const S = G.T, [ti, tj] = key.split(",").map(Number); for (let k = 0; k < 9; k++) { const h = G.nearestEdge((ti + R()) * S, (tj + R()) * S, road, 60); if (h && h.e.w > 5) { const p = G.along(h.e, h.s); add("water_manhole_cover", mat(p.x + (R() - 0.5) * h.e.w * 0.4, 0.05, p.z + (R() - 0.5) * h.e.w * 0.4, R() * 6)); } }
    for (const o of T.st?.items || []) { const id = "s" + o.k; o.rec = null; if (KIND[id]) { const r = add(id, mat(o.x, 0, o.z, o.a)); if (o.own) { r.own = o.own; o.rec = r; } } }
    yield "люки"; const F = round(key).flatMap((k) => fronts.get(k) || []); tiles.set(key, F.length ? out.filter((o) => keep(o, F)) : out); dirty = true;
  }
  function drop(key) { if (tiles.delete(key)) dirty = true; }
  // свои модели в той же раскладке: define — из готовых частей, alias — другое имя для файла со своими пределами
  function define(id, parts, K) { const box = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()), L = parts.map((p) => { p.geo.computeBoundingSphere(); return { geo: p.geo, mat: (own.push(p), p.mat), ns: p.ns, m: new THREE.Matrix4(), lod: [p.geo, p.geo, p.geo], r: Math.max(0.3, p.geo.boundingSphere.radius) }; }); L.box = box; cache.set(id, Promise.resolve(L)); KIND[id] = K; }
  function alias(id, file, K) { KIND[id] = K; const mk0 = () => load(file); Object.defineProperty(KIND[id], "file", { value: file }); return mk0; }
  const WALL = /^atm$|aircon|camera|light|power_box/; // висят на стене: высоту не трогаем
  async function mk(id) { const K = KIND[id], L = await load(K.file || id), use = L.filter((_, i) => K.part == null || K.part === i), B = new THREE.Box3(), b = new THREE.Box3(); for (const p of use) { if (!p.geo.boundingBox) p.geo.computeBoundingBox(); B.union(b.copy(p.geo.boundingBox).applyMatrix4(p.m)); }
    const y = WALL.test(id) ? 0 : L.box.min.y, R = use.map((p) => ({ im: [0, 1, 2, 2].map((k, i) => { const q = new THREE.InstancedMesh(solo(THREE, p.lod[k]), p.mat, K.n); q.count = 0; q.frustumCulled = false; q.castShadow = i === 3; q.receiveShadow = i < 3; if (i === 3) q.layers.set(3); q.userData.still = true; scene.add(q); return q; }), m: p.m.clone(), y: L.box.min.y, r: p.r, ns: p.ns })); R.rad = Math.hypot(Math.max(-B.min.x, B.max.x, -B.min.z, B.max.z), B.max.y - y) + 0.1; R.hi = Math.max(B.max.y - y, 0.1) + 0.1; R.lo = B.min.y - y - 0.1; R.box = B; R.y0 = y; return R; }
  let on = true;
  // smash.js: что стоит в квартале, размеры модели, вещь сдвинулась
  const records = (key) => (tiles.get(key) || []).filter((o) => !WALL.test(o.id) && !o.gone), atms = (key) => (tiles.get(key) || []).filter((o) => o.id === "atm" && !o.gone), model = (id) => ims.get(id) || null;
  function moved(o, x, y, z, r) { const v = (o.see ||= { m: o.m, d: 0, on: false }); v.free = true; v.m = o.m; v.x0 = x - r; v.x1 = x + r; v.z0 = z - r; v.z1 = z + r; v.y0 = y - r; v.y1 = y + r; stale = true; }
  // что может понадобиться вокруг: список раз в пару шагов, а каждый кадр show() отдаёт видеокарте только то, что видно
  const cand = [], lists = new Map(); let stale = true;
  function update(P, dt) {
    t -= dt; if (t > 0 || !on) return; t = 0.4; if (!dirty && Math.hypot(P.x - lx, P.z - lz) < 2.5) return; dirty = false; lx = P.x; lz = P.z; const by = {}; cand.length = 0; lists.clear(); stale = true;
    for (const A of tiles.values()) for (const o of A) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < (KIND[o.id]?.d || 0)) (by[o.id] ||= []).push([d, o]); }
    for (const id in KIND) {
      const l = (by[id] || []).sort((a, b) => a[0] - b[0]).slice(0, KIND[id].n); if (!ims.has(id)) { if (!l.length) continue; ims.set(id, null); mk(id).then((r) => { ims.set(id, r); dirty = true; }); continue; } const R = ims.get(id); if (!R) continue;
      lists.set(id, l.map(([d, o]) => { const e = o.m.elements, y = e[13], v = (o.see ||= ((s) => ({ m: o.m, d: 0, on: false, x0: o.x - R.rad * s, z0: o.z - R.rad * s, x1: o.x + R.rad * s, z1: o.z + R.rad * s, y0: y + R.lo * s, y1: y + R.hi * s }))(Math.hypot(e[0], e[1], e[2]))); v.d = d; cand.push(v); return v; }));
    }
  }
  function show(S, cam) {
    if (!on || !S.sift(cand, cam, stale, 20)) return; stale = false;
    for (const [id, R] of ims) {
      if (!R) continue; const l = lists.get(id) || [], wall = WALL.test(id); for (const { im, m, y, r, ns } of R) {
        for (const q of im) q.count = 0;
        // камера стоит в паре метров от героя: берём с запасом
        for (const v of l) { if (!v.on) continue; const d = v.d - 3.5, k = d < r * 10 ? 0 : d < r * 38 ? 1 : 2; m4.multiplyMatrices(v.m, m); if (!wall && !v.free) m4.elements[13] -= y; im[k].setMatrixAt(im[k].count++, m4); if (d < 32 && r > 0.18 && !ns) im[3].setMatrixAt(im[3].count++, m4); }
        for (const q of im) if (q.count) { q.instanceMatrix.clearUpdateRanges(); q.instanceMatrix.addUpdateRange(0, q.count * 16); q.instanceMatrix.needsUpdate = true; }
      }
    }
  }
  // Образцы всех видов: в кадр не попадают, нужны, чтобы их шейдеры собрались вместе со всеми, а не в кадре, где предмет показался впервые
  const own = [];
  function samples() {
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(0.1, 0.1, 0.1), put = (q, m, dark = true) => { for (const o of [new THREE.InstancedMesh(q, m, 1), ...(dark ? [new THREE.Mesh(q, m)] : [])]) { o.castShadow = true; o.matrixAutoUpdate = false; g.add(o); } };
    for (const o of [{}, { alphaTest: 0.5 }, { transparent: true, forceSinglePass: true, opacity: 0.4 }, { emissive: "#ffffff", emissiveMap: WHITE }]) { const { emissive, ...r } = o, m = same(new THREE.MeshStandardMaterial(emissive ? { ...r, emissive } : r)); if (o.forceSinglePass) m.forceSinglePass = true; m.envMap = envMap; put(geo, m); }
    for (const p of own) put(p.geo, p.mat, false); g.visible = false; g.userData.still = true; return g;
  }
  const common = (q) => { const m = same(new THREE.MeshStandardMaterial(q)); m.envMap = envMap; return m; }; // материал на общем шейдере
  return { common, white: WHITE, get busy() { return busy + (dirty ? 1 : 0) + [...ims.values()].filter((v) => !v).length; }, samples, load, make, place, atms, records, model, moved, tile, drop, front, update, show, define, alias, KIND, set on(v) { on = v; if (!v) for (const R of ims.values()) R?.forEach((q) => { for (const o of q.im) o.count = 0; }); dirty = true; } };
}
