// Толпа: сотни прохожих, уличные кружки, парад на Тверской и концерты.
// Модели те же, что у героев (human.js): вблизи подробные, дальше проще, вдали силуэт.
// Поза считается в шейдере, поэтому вся толпа — пара десятков вызовов отрисовки.

import { finish } from "./chores.js";
import { createBeam } from "./chopper.js";

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pickR = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// сколько народу в районе днём (1 = Тверская в выходной)
const DENS = {
  kremlin: 1, tverskaya: 1, arbat: 1, kitay: 0.95, patriki: 0.9, chistye: 0.8, city: 0.75, meshchansky: 0.6,
  khamovniki: 0.6, zamosk: 0.6, taganka: 0.6, presnya: 0.55, yakimanka: 0.55, basman: 0.55, rublevka: 0.06,
};
// где ночью тоже людно
const NIGHTLIFE = { patriki: 0.75, kitay: 0.8, chistye: 0.6, arbat: 0.55, tverskaya: 0.5, kremlin: 0.45 };

// доли как на московской улице: шатенов и тёмно-русых большинство, блондинов и рыжих немного
const SKINS = [0xe8c4a8, 0xe8c4a8, 0xe8c4a8, 0xe8c4a8, 0xe8c4a8, 0xd9a882, 0xd9a882, 0xd9a882, 0xd9a882, 0xf0d2b8, 0xf0d2b8, 0xf0d2b8, 0xf0d2b8, 0xe3b896, 0xe3b896, 0xe3b896, 0xe3b896, 0xdcb08e, 0xdcb08e, 0xc08a64, 0x8a5a3c];
const HAIRS = [0x15100c, 0x15100c, 0x1f1610, 0x1f1610, 0x1f1610, 0x1f1610, 0x2a1c13, 0x2a1c13, 0x2a1c13, 0x2a1c13, 0x2a1c13, 0x3a2618, 0x3a2618, 0x3a2618, 0x3a2618, 0x3a2618, 0x4a3220, 0x4a3220, 0x4a3220, 0x4a3220, 0x5e4229, 0x5e4229, 0x5e4229, 0x7a5a38, 0x7a5a38, 0xa07e50, 0xc2a472, 0x6a3319];
const TOPS = [0x1c1d21, 0x16171b, 0x2b2d33, 0xb9b3a4, 0x27405f, 0x5a2320, 0x3f4630, 0x5e626b, 0x6b3a4a, 0x8a7440, 0x2c354c, 0x4f3a2a, 0x2a4a38, 0x8f8878, 0x3a2c55, 0x7a4a2a, 0x1f2633, 0x64707e];
const PANTS = [0x1a2236, 0x17181b, 0x2c354c, 0x3f4630, 0x55585f, 0x22242c, 0x8f8878, 0x4f3a2a, 0x101010, 0x38445c];
const SHOES = [0xd9d6cf, 0x17181b, 0x5e626b, 0x3a2516, 0x6a2622, 0x26395a, 0x111111];

// парад: секции колонны
const PARADE_SECTIONS = [
  { name: "Знамёна", rows: 3, top: 0xf2efe8, pants: 0x1a2444, flag: true, mode: "march" },
  { name: "Барабанщики", rows: 4, top: 0xc8352e, pants: 0xf2efe8, mode: "drum" },
  { name: "Ростовые куклы", rows: 2, top: 0xf2c230, pants: 0x2a5fb0, big: true, mode: "cheer" },
  { name: "Танцоры", rows: 4, tops: [0xe8609a, 0x7b4dff, 0x3fd6cf, 0xff7a2f], pants: 0x17181b, mode: "dance" },
  { name: "Платформа", float: true },
  { name: "Байкеры", rows: 2, top: 0x16171b, pants: 0x16171b, mode: "march" },
  { name: "Спортсмены", rows: 4, top: 0x2a5fb0, pants: 0xf2efe8, mode: "march", flag: true },
  { name: "Оркестр", rows: 3, top: 0x24335e, pants: 0x24335e, mode: "drum" },
];

// где бывают концерты: по очереди каждый вечер
const VENUES = [
  { id: "vasil", name: "Васильевский спуск", at: [55.7511, 37.6247] },
  { id: "gorky", name: "Парк Горького", at: [55.7300, 37.6040] },
  { id: "manezh", name: "Манежная площадь", at: [55.7558, 37.6145] },
];
const PARADE_ROUTE = { name: "Тверская", from: [55.7656, 37.6047], to: [55.7577, 37.6137] };
const ARTISTS = ["МС Хапуга", "Сестра Сирена", "Бульвар Кольцо", "Кравец и Ко", "DJ Таганка", "Ночные Совы", "Лиса и Сити"];

const GATHER = {
  musician: { name: "Уличный музыкант", perf: 1, ring: [10, 18], night: false },
  dancers: { name: "Брейкеры", perf: 3, ring: [12, 22], night: false },
  magician: { name: "Фокусник", perf: 1, ring: [8, 14], night: false },
  blogger: { name: "Блогер снимает", perf: 2, ring: [8, 16], night: false, districts: ["patriki", "arbat", "city", "kremlin"] },
  fight: { name: "Бой на кулаках", perf: 2, ring: [14, 24], night: true },
  party: { name: "Тусовка у бара", perf: 0, ring: [14, 26], night: true, onlyNight: true, districts: ["patriki", "kitay", "chistye", "arbat", "tverskaya"] },
  mic: { name: "Открытый микрофон", perf: 0, ring: [10, 18], night: false, mic: true },
};

export function createCrowd(X) {
  const { THREE, scene, G, P, C, api, fmt, chores } = X;
  const life = () => X.life;
  const gain = (v) => { C.cash += v; api.persist(); };

  // ───────── формы ─────────
  const shadowG = new THREE.CircleGeometry(0.46, 16); shadowG.rotateX(-Math.PI / 2);
  // флаг на древке (держит в правой руке), шар на нитке, огонёк телефона
  const flagG = (() => {
    const pole = new THREE.CylinderGeometry(0.018, 0.018, 1.6, 4); pole.translate(0, 0.2, 0);
    const cloth = new THREE.PlaneGeometry(0.85, 0.55, 4, 1); cloth.translate(0.43, 0.72, 0);
    return [pole, cloth];
  })();
  const balloonG = new THREE.SphereGeometry(0.2, 8, 6); balloonG.scale(1, 1.2, 1); balloonG.translate(0, 1.15, 0);
  const lightG = new THREE.BoxGeometry(0.07, 0.13, 0.02);
  const umbG = new THREE.ConeGeometry(0.58, 0.28, 10, 1, true); umbG.translate(0, 0.75, 0);

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const blob = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,0.62)"); r.addColorStop(0.45, "rgba(0,0,0,0.3)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const shadowMat = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 }); // выше плитки и разметки, иначе пятно видно кусками
  const clothMat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // до скольких метров подробная, средняя и простая модель, и до скольких тени
  const MOST = { ultra: [6, 40, 150], high: [2, 11, 80], mid: [1, 6, 45], low: [0, 3, 20] };
  const NEAR = { ultra: [7, 20, 42, 45], high: [4.5, 11, 26, 40], mid: [3, 9, 20, 34], low: [0, 7, 16, 0] };
  const Q = { ultra: [760, 420], high: [620, 420], mid: [380, 300], low: [200, 170] };
  const MAX = 1040;
  function inst(geo, material, count, shadow = false) {
    const m = new THREE.InstancedMesh(geo, material, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false; m.count = 0;
    m.setColorAt(0, new THREE.Color(1, 1, 1)); m.userData.still = true;
    scene.add(m);
    return m;
  }
  const M = {
    shadow: inst(shadowG, shadowMat, MAX),
    pole: inst(flagG[0], mat, 160), cloth: inst(flagG[1], clothMat, 160), balloon: inst(balloonG, mat, 160), light: inst(lightG, glowMat, 260),
    umb: inst(umbG, clothMat, 420),
  };
  M.shadow.renderOrder = -1;
  // модели толпы: [вблизи, средне, вдали, совсем вдали] на каждый вид, создаются по мере надобности. 4 и 5 — упрощённые копии для теней
  const KIT = X.crowdKit, NV = KIT.PUPS.length, MALE = [], FEM = [];
  KIT.PUPS.forEach((v, i) => { if (!v.fest) (v.female ? FEM : MALE).push(i); });
  const CAP = [24, 90, 400, 500, 40, 160], packs = [[], [], [], [], [], []];
  const OTHER = [[1, 2, 3], [2, 3, 0], [3, 1, 0], [2, 1, 0], [5], [4]], wish = [];
  function pack(lod, i) {
    const k = packs[lod][i]; if (k) return k; const key = lod * 100 + i; if (!wish.includes(key)) wish.push(key);
    if (!chores) return hang(lod, i, finish(sew(lod, i))); if (!chores.has("прохожий")) chores.add("прохожий", 0.5, hurry());
    for (const l of OTHER[lod]) if (packs[l][i]) return packs[l][i]; return null; // самый первый раз человек выйдет на пару кадров позже
  }
  let hung = false; const sew = (lod, i) => KIT.mesh(i, lod > 3 ? lod - 2 : lod, CAP[lod], lod > 3), half = new Map();
  function hang(lod, i, k) { packs[lod][i] = k; if (lod < 4) { k.m.castShadow = false; k.m.receiveShadow = lod < 2; } k.m.userData.still = true; scene.add(k.m); k.begin(); return k; }
  // Модель вида собирается до двадцати миллисекунд. Готовим их заранее по одной вещи за шаг, а не когда прохожий вышел из-за угла
  function* prepare() {
    for (const lod of [2, 3, 5, 1, 4, 0]) for (let i = 0; i < NV; i++) if (!KIT.PUPS[i].fest) yield* one(lod, i);
  }
  function* one(lod, i) { const key = lod * 100 + i; let it = half.get(key); if (!packs[lod][i] && !it) half.set(key, (it = sew(lod, i))); while (!packs[lod][i]) { const r = it.next(); if (r.done) { half.delete(key); hang(lod, i, r.value); } yield lod + (r.done ? " готов" : ""); } }
  function* hurry() { while (wish.length) { const key = wish.shift(); yield* one(Math.floor(key / 100), key % 100); } }
  const warm = () => { chores?.drop((j) => j.key === "прохожие" || j.key === "прохожий"); half.clear(); wish.length = 0; chores?.add("прохожие", 4, prepare()); if (KIT.stock && !hung) { hung = true; chores?.add("вешалки", 3.5, KIT.stock()); } };

  // ───────── люди ─────────
  // каждый человек занимает постоянный слот; свободные слоты прячем нулевым масштабом
  const people = [];
  function redress() { for (const L of packs) { for (const k of L) if (k) { scene.remove(k.m); k.m.geometry.dispose(); } L.length = 0; } SITTERS = sitters(); warm(); for (const p of people) { if (p.kind === "spot" && p.mode === "sit" && !SITTERS[p.female ? 1 : 0].includes(p.va)) p.va = pickR(SITTERS[p.female ? 1 : 0]); wear(p, p.own); } } // сменилось время года
  const free = [];
  for (let i = MAX - 1; i >= 0; i--) free.push(i);
  const col = new THREE.Color();
  function setCol(mesh, i, hex) { col.setHex(hex); mesh.setColorAt(i, col); mesh.instanceColor.needsUpdate = true; }
  function alloc(o) {
    if (!free.length) return null;
    const slot = free.pop();
    const female = Math.random() < 0.5;
    const p = {
      slot, x: 0, z: 0, y: 0, dir: 0, ph: Math.random() * TAU, spd: rnd(1.05, 1.55), mode: "walk", t: 0,
      h: female ? rnd(0.9, 1.0) : rnd(0.97, 1.08), w: female ? rnd(0.86, 0.96) : rnd(0.96, 1.12), female,
      top: pickR(TOPS), pants: pickR(PANTS), skin: pickR(SKINS), hair: pickR(HAIRS), shoes: pickR(SHOES),
      bald: !female && Math.random() < 0.08, big: false, prop: null, propCol: 0xffffff, energy: rnd(0.4, 1),
      kind: "amb", sold: false, picked: 0, va: pickR(female ? FEM : MALE), fb: Math.floor(Math.random() * 3), ...o,
    };
    if (o?.mode === "march" || o?.mode === "drum") p.va = KIT.MARCH[female ? 1 : 0];
    { const u = KIT.PUPS[p.va]; if (u.face === (female ? 5 : 7)) p.hair = 0x0f0c0a; else if (u.old) p.hair = pickR([0x8a8a88, 0xa9a7a2, 0x6e6a66, 0x5e4229]); }
    wear(p, (p.own = { ...o?.look, ...(o?.top !== undefined && { top: 1 }), ...(o?.pants !== undefined && { pants: 1 }), ...(o?.shoes !== undefined && { shoes: 1 }) }));
    if (o?.look) Object.assign(p, o.look);
    if (p.kind === "amb" && umbrella && Math.random() < umbrella) { p.prop = "umbrella"; p.propCol = pickR([0x16171b, 0x2a5fb0, 0xc8352e, 0x55603a, 0xe8609a, 0xf2c230]); }
    people.push(p);
    return p;
  }
  // одеваем: кто-то в фирменном, а часть народа в вещах бренда игрока, с его названием на спине
  function wear(p, own) { KIT.clothe?.(p, own); if (brand && !own?.top && (p.kind === "amb" || p.kind === "spot") && Math.random() < brand.share) { p.top = brand.color; p.dt = KIT.mine?.(p, brand) || 0; } }
  function release(p) {
    if (p.dead) return;
    free.push(p.slot);
    p.dead = true;
  }
  function sweep() {
    for (let k = people.length - 1; k >= 0; k--) if (people[k].dead) people.splice(k, 1);
  }

  // ───────── поза ─────────
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ"), v = new THREE.Vector3(), s = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function put(mesh, i, x, y, z, yaw, pitch, roll, sx, sy, sz) {
    e.set(pitch, yaw, roll); q.setFromEuler(e); v.set(x, y, z); s.set(sx, sy, sz);
    m4.compose(v, q, s); mesh.setMatrixAt(i, m4);
  }
  const cam = new THREE.Vector3(), fwd = new THREE.Vector3(), hv = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
  let propN = { pole: 0, balloon: 0, light: 0, umb: 0 }, viewCos = 0, lodAt = [5, 16, 38, 40], lodN = [3, 20, 80]; const seen = [];
  const rec = new Float32Array(28); let spotN = 0, tk = 0; // раз в полсекунды смотрим, не зашёл ли прохожий в стену: такого не рисуем
  function draw(p, now) {
    const i = p.slot, h = p.h, w = 1 + (p.w - 1) * 0.55;
    const away = Math.abs(p.x - P.x) + Math.abs(p.z - P.z); const doll = p.doll; if (doll) p.wall = false; else if (p.wall === undefined || (tk + i) % (away < 34 ? 7 : 30) === 0) p.wall = p.y < 0.5 && away < 130 && !!G.buildingAt(p.x, p.z, 0.3);
    if (p.wall) return;
    const by = p.y; // высота опоры (сцена, платформа)
    // в кадр попадает? вблизи рисуем всегда: видны тень и плечо. За домом не рисуем вовсе, а тень оставляем, если она выходит из-за угла
    const dx = p.x - cam.x, dz = p.z - cam.z, dist = Math.hypot(dx, by + 1 - cam.y, dz);
    const near = dist < 9 || (dx * fwd.x + (by + 1 - cam.y) * fwd.y + dz * fwd.z) / dist > viewCos; if (!near) return;
    const eye = X.sight.eye, tall = by + (p.prop && p.prop !== "light" ? 3 : 2.15) * h, see = eye.disc(p.x, p.z, p.prop ? 1.3 : 0.75, tall), cast = dist < lodAt[3] && (see || X.sight.casts(p.x - 0.5, p.z - 0.5, p.x + 0.5, p.z + 0.5, by + 2 * h)); if (!see && !cast) return; p.vt = tk;
    if (!doll || doll.st === "end" || !p.clip) KIT.act(p, now); const a = rec; // какое движение и где в нём
    if (!(dist < 6 && X.camBlock(p.x, p.z))) {
      a[0] = p.x; a[1] = by; a[2] = p.z; a[3] = p.dir;
      a[4] = w; a[5] = h; a[6] = p.big ? 2.2 : 1; a[7] = p.hair;
      KIT.write(a, 8, p, now);
      a[20] = p.top; a[21] = p.pants; a[22] = p.skin; a[23] = p.dt; a[25] = p.dp; a[26] = p.ds; a[27] = p.dh; a[16] = p.hatc; // цвета и номера рисунков одежды
      a[24] = p.shoes;
      if (doll) { X.falls.blend(p, p.clip, p.ct); a[0] = doll.ox; a[1] = 0; a[2] = doll.oz; a[3] = 0; a[4] = a[5] = a[6] = 1; a[8] = KIT.live.row(doll.row); a[9] = 1; a[10] = a[11] = a[15] = 0; } // позу считает физика
      // подробных моделей не больше, чем положено графике: ближние по счёту с прошлого кадра
      if (see) {
        const rk = p.rk ?? 999; p.dd = dist; seen.push(p); let lod = dist < lodAt[0] && rk < lodN[0] ? 0 : dist < lodAt[1] && rk < lodN[1] ? 1 : dist < lodAt[2] && rk < lodN[2] ? 2 : 3, k = pack(lod, p.va);
        while (k && k.n >= k.cap && lod < 3) k = pack(++lod, p.va);
        if (k && k.n < k.cap) k.a.set(a, k.n++ * 28);
      }
      if (cast) { const t = pack(dist < 12 ? 4 : 5, p.va); if (t && t.n < t.cap) t.a.set(a, t.n++ * 28); }
    }
    if (!see) return; { const t = M.shadow.instanceMatrix.array, o = spotN++ * 16; t[o] = t[o + 10] = doll ? 1.5 : w; t[o + 5] = t[o + 15] = 1; t[o + 12] = p.x; t[o + 13] = by + 0.02; t[o + 14] = p.z; } // пятно под ногами
    // предмет в правой руке: считаем кисть
    if (p.prop) {
      const hd = KIT.hand(p), lx = hd[0] * w, lz = hd[2] * w, c = Math.cos(p.dir), sn = Math.sin(p.dir);
      const hxw = p.x + lx * c + lz * sn, hyw = by + hd[1] * h, hzw = p.z - lx * sn + lz * c;
      if (p.prop === "flag" && propN.pole < 160) {
        const j = propN.pole++;
        put(M.pole, j, hxw, hyw, hzw, p.dir + Math.PI / 2, 0, Math.sin(now * 0.003 + p.ph) * 0.08, 1, 1, 1);
        put(M.cloth, j, hxw, hyw, hzw, p.dir + Math.PI / 2 + Math.sin(now * 0.004 + p.ph) * 0.25, 0, 0, 1, 1, 1);
        setCol(M.cloth, j, p.propCol);
      } else if (p.prop === "balloon" && propN.balloon < 160) {
        const j = propN.balloon++;
        put(M.balloon, j, hxw, hyw, hzw, 0, Math.sin(now * 0.002 + p.ph) * 0.1, 0, 1, 1, 1);
        setCol(M.balloon, j, p.propCol);
      } else if (p.prop === "umbrella" && propN.umb < 420) {
        const j = propN.umb++;
        put(M.umb, j, hxw, hyw, hzw, p.dir, 0, 0, 1, 1, 1);
        setCol(M.umb, j, p.propCol);
      } else if (p.prop === "light" && propN.light < 260) {
        const j = propN.light++;
        put(M.light, j, hxw, hyw + 0.06, hzw, p.dir, 0, 0, 1, 1, 1);
      }
    }
  }
  function flush() {
    for (const L of packs) for (const k of L) k?.end();
    M.shadow.count = spotN; M.shadow.instanceMatrix.clearUpdateRanges(); M.shadow.instanceMatrix.addUpdateRange(0, spotN * 16); M.shadow.instanceMatrix.needsUpdate = spotN > 0;
    M.pole.count = M.cloth.count = propN.pole; M.balloon.count = propN.balloon; M.light.count = propN.light; M.umb.count = propN.umb;
    for (const k of ["pole", "cloth", "balloon", "light", "umb"]) if (M[k].count) M[k].instanceMatrix.needsUpdate = true;
  }

  // ───────── прохожие на тротуарах ─────────
  const cap = () => { const L = Q[C.settings?.gfx] || Q.high, k = C.settings?.folk ?? 1; return k === 1 ? L : L.map((v) => Math.round(v * k)); }; // процессор не успевает: людей меньше, картинка та же
  const hour = () => X.gameHour();
  const isNight = () => { const h = hour(); return h >= 23 || h < 6; };
  let mulFn = () => 1, brand = null, umbrella = 0; // погода гонит людей домой; свой бренд на прохожих
  function densAt(x, z) {
    const D = X.districtAt(x, z), h = hour();
    let d = (DENS[D.id] ?? 0.6) * mulFn();
    if (h >= 23 || h < 6) d = NIGHTLIFE[D.id] ? d * NIGHTLIFE[D.id] : d * 0.25;
    else if (h < 8) d *= 0.5;
    else if ((h >= 8 && h < 10) || (h >= 18 && h < 21)) d *= 1.15; // час пик
    return d;
  }
  // место занято: ближе r уже кто-то стоит
  const tight = (x, z, r, me) => { for (const q of people) if (q !== me && !q.dead && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && (q.y || 0) < 0.5 && Math.hypot(q.x - x, q.z - z) < r) return true; return false; };
  function placeWalker(p, r0, r1) {
    for (let t = 0; t < 5; t++) {
      // у метро и на пешеходных улицах народу больше
      // точка в кольце, ближе к герою гуще: там, где смотрит камера
      const ang = Math.random() * TAU, rr = r0 + (r1 - r0) * Math.pow(Math.random(), 0.9);
      let cx = P.x + Math.cos(ang) * rr, cz = P.z + Math.sin(ang) * rr, a1 = 18;
      const m = metros.length && Math.random() < 0.18 ? metros.find((mk) => Math.hypot(mk.x - P.x, mk.z - P.z) < r1 + 60) : null;
      if (m) { cx = m.x; cz = m.z; a1 = 45; }
      const sp = X.spotNear(cx, cz, 0, a1, (e) => X.walkRoad(e) && !e.noWalk);
      if (!sp) return false;
      const pt = G.along(sp.e, sp.s);
      if (Math.random() > densAt(pt.x, pt.z) + (sp.e.cl === 10 ? 0.4 : 0)) continue;
      X.putOn(p, sp, Math.random() < 0.5 ? 1 : -1); p.lane = null; p.lead = null;
      if (!W.place(p) || tight(p.x, p.z, 0.75, p) || Math.hypot(p.x - P.x, p.z - P.z) < r0) continue;
      // кто-то стоит у стены, болтает или залип в телефон
      const r = Math.random(); p.halt = 0;
      p.mode = r < 0.08 ? "phone" : r < 0.13 ? "stand" : "walk"; p.t = p.mode === "walk" ? 0 : rnd(6, 20);
      if (p.mode !== "walk") { p.lane = 0.96; const [x, z] = W.aim(p); p.x = x; p.z = z; p.dir += Math.PI / 2 * (p.rs > 0 ? 1 : -1) + rnd(-0.7, 0.7); }
      return true;
    }
    return false;
  }
  // двое идут рядом или стоят и болтают
  function mate(p) {
    if (free.length < 30) return; const q = alloc({ kind: "amb" }); if (!q) return; q.lead = p; q.e = p.e; q.s = p.s; q.fwd = p.fwd; q.rs = p.rs; q.lane = p.lane; q.spd = p.spd; const [x, z] = W.aim(p, 0.68); q.x = x; q.z = z; q.dir = p.dir; q.mode = p.mode === "walk" ? "walk" : "talk"; if (p.mode !== "walk") p.mode = "talk"; p.pal = q;
  }
  let metros = [];
  let ambWant = 0, densT = 0, lastX = 1e9, lastZ = 1e9;
  function ambient(dt, now) {
    densT -= dt;
    if (densT <= 0) {
      densT = 1.5;
      metros = X.markers.filter((mk) => mk.kind === "metro");
      ambWant = Math.round(cap()[0] * clamp(densAt(P.x, P.z) * 1.05, 0, 1));
    }
    let n = 0;
    for (const p of people) if (p.kind === "amb" && !p.dead) n++;
    // прыгнул далеко (метро, такси, телепорт) — расставляем всех заново вокруг
    const jump = Math.hypot(P.x - lastX, P.z - lastZ) > 60; W.begin(jump ? 45 : fresh > 0 ? 6 : 1.5);
    lastX = P.x; lastZ = P.z;
    if (jump) { for (const p of people) if (p.kind === "amb" && !p.dead) { if (p.lead || !placeWalker(p, 3, 125)) { release(p); n--; } else { p.pal = null; if (Math.random() < 0.2) couples.push(p); } } for (const p of couples) if (n < ambWant + 20) { mate(p); n++; } couples.length = 0; spotT = 0; fresh = 1.2; }
    // добавляем понемногу, чтобы кадр не проседал; пока народу мало — прямо рядом
    for (let k = 0; k < 16 && n < ambWant && free.length; k++) {
      const p = alloc({ kind: "amb" });
      if (!p) break;
      if (!placeWalker(p, n < ambWant * 0.6 ? 3 : 60, 125)) { release(p); break; }
      n++; if (n < ambWant && Math.random() < 0.24) { mate(p); n++; }
    }
    nearL.length = 0;
    for (const p of people) {
      if (p.dead || p.kind === "doll" || (p.y || 0) > 0.5) continue; const d = Math.hypot(p.x - P.x, p.z - P.z);
      if (p.kind === "amb") {
        if (d > 140 && !p.lead) {
          const q = p.pal; if (q && q.lead === p && !q.dead) { release(q); n--; } p.pal = null;
          if (n > ambWant || !placeWalker(p, 60, 125)) { release(p); n--; continue; }
        }
        // кого сейчас не видно, шагает раз в четыре кадра, зато шире; дальние — через кадр
        const rare = d < 14 ? 1 : p.vt !== tk ? 4 : d > 60 ? 2 : 1; p.acc = (p.acc || 0) + dt;
        if (rare === 1 || (tk + (p.lead || p).slot) % rare === 0) { const t = p.acc; p.acc = 0; stepWalker(p, t, d); }
      }
      p.mov = p.mode === "walk" && p.kind === "amb" && p.cross !== 1; if (d < 46) nearL.push(p);
    }
    for (const o of X.npcs || []) if (!o.dead && !o.doll && Math.abs(o.x - P.x) < 46 && Math.abs(o.z - P.z) < 46) { o.mov = o.state === "walk" && !o.stand; nearL.push(o); }
    if (!P.car) { me.x = P.x; me.z = P.z; nearL.push(me); } W.apart(nearL, dt);
  }
  const couples = [], nearL = [], me = { x: 0, z: 0, mov: false }, W = X.walk;
  function stepWalker(p, dt, d) {
    if (!P.car && d < 0.6) {
      const dx = p.x - P.x, dz = p.z - P.z, l = Math.hypot(dx, dz) || 1;
      p.x += (dx / l) * (0.6 - d); p.z += (dz / l) * (0.6 - d);
    }
    if (p.mode === "flee") { // бежит, куда глаза глядят, не сквозь стены
      if ((p.t -= dt) > 0) { const v = p.rush || 4.4; [p.x, p.z] = X.collide(p.x - Math.sin(p.dir) * v * dt, p.z - Math.cos(p.dir) * v * dt, 0.35, p); return; }
      p.mode = "walk"; p.rush = 0; p.lead = null; const h = G.nearestEdge(p.x, p.z, X.walkRoad, 60); if (h) { p.e = h.e; p.s = h.s; p.cross = 0; p.rs ||= 1; p.fwd ??= true; }
    }
    // друг: как ведущий, так и он
    const l = p.lead; if (l && (l.dead || l.kind !== "amb" || l.pal !== p)) { p.lead = null; p.mode = "walk"; p.cross = 0; } else if (l) {
      if (l.mode === "walk") { p.mode = "walk"; W.beside(p, dt); } else if (l.mode === "flee") { p.mode = "flee"; p.t = l.t; p.dir = l.dir; } else { p.mode = "talk"; W.turn(p, Math.atan2(-(l.x - p.x), -(l.z - p.z)), dt * 4); W.turn(l, Math.atan2(-(p.x - l.x), -(p.z - l.z)), dt * 4); l.mode = "talk"; }
      return;
    }
    if (p.mode !== "walk") { p.t -= dt; if (p.t <= 0) { p.mode = "walk"; p.lane = null; p.cross = 0; if (!p.e) { const h = G.nearestEdge(p.x, p.z, X.walkRoad, 60); if (!h) { release(p); return; } p.e = h.e; p.s = h.s; p.fwd = Math.random() < 0.5; p.rs = 1; } } return; }
    W.step(p, dt, p.spd);
    // остановиться: сначала отойти к стене, чтобы не стоять у всех на пути
    if (p.halt > 0) { p.halt -= dt; if (p.halt <= 0) { p.mode = p.want; p.t = rnd(5, 14); if (!p.pal) p.dir += (Math.PI / 2) * (p.rs > 0 ? 1 : -1) + rnd(-0.6, 0.6); } }
    else if (!p.cross && Math.random() < dt * 0.01) { p.want = Math.random() < 0.55 ? "phone" : "stand"; p.lane = 0.97; p.halt = 2.2; }
  }

  // ───────── лестницы в переходы и метро: одни спускаются, другие выходят на улицу ─────────
  let stairT = 0, stairL = [], stairAt = [1e9, 0];
  function stairs(dt) {
    if (!G.under) return; stairT -= dt; const far = Math.hypot(P.x - stairAt[0], P.z - stairAt[1]) > 60;
    if (stairT <= 0 || far) { stairT = 1; stairL = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of G.tile(Math.floor(P.x / G.T) + a, Math.floor(P.z / G.T) + b)?.down || []) if (Math.hypot(q.x - P.x, q.z - P.z) < 80) { q.want = Math.round((q.st ? 6 : 2.2) * clamp(densAt(q.x, q.z) * 1.2, 0.12, 1)); q.n = 0; stairL.push(q); } }
    for (const q of stairL) q.n = 0; for (const p of people) if (p.kind === "stair" && !p.dead) p.q.n++;
    const lane = (q, up) => (up ? -1 : 1) * q.W * rnd(0.14, 0.32);
    for (const q of stairL) {
      if (q.n >= q.want || free.length < 20) continue;
      if (far) { while (q.n < q.want) { const up = Math.random() < 0.5, p = alloc({ kind: "stair", q, up }); if (!p) break; p.s = rnd(0, q.len); p.l = p.el = lane(q, up); q.n++; stairStep(p, 0); } continue; }
      if (Math.random() > dt * (q.st ? 1.3 : 0.45)) continue;
      if (Math.random() < 0.5) { const p = alloc({ kind: "stair", q, up: true }); if (p) { p.s = q.len + 2.4; p.l = p.el = lane(q, true); stairStep(p, 0); } continue; }
      // спускается тот, кто и так шёл мимо
      let best = null, bd = 9; for (const p of people) { if (p.kind !== "amb" || p.dead || p.mode !== "walk" || p.lead || p.pal || p.cross) continue; const dx = p.x - q.x, dz = p.z - q.z, s = dx * q.ux + dz * q.uz; if (s > -0.8) continue; const d = Math.hypot(dx, dz); if (d < bd) { bd = d; best = p; } }
      if (best) { best.kind = "stair"; best.q = q; best.up = false; best.s = -99; best.l = lane(q, false); best.halt = 0; }
    }
    stairAt = [P.x, P.z]; for (const p of people) if (p.kind === "stair" && !p.dead) stairStep(p, dt);
  }
  function stairStep(p, dt) {
    const q = p.q; if (Math.hypot(p.x - P.x, p.z - P.z) > 95 && p.s > -99 && dt) { release(p); return; } p.mode = "walk";
    if (p.s === -99) { // дойти до верхней ступени
      const [x, z] = q.at(-0.7, p.l), dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l < 0.35) { const ex = p.x - q.x, ez = p.z - q.z; p.s = ex * q.ux + ez * q.uz; p.el = ex * q.uz - ez * q.ux; return; }
      W.turn(p, Math.atan2(-dx, -dz), dt * 6); [p.x, p.z] = X.collide(p.x + (dx / l) * p.spd * dt, p.z + (dz / l) * p.spd * dt, 0.3, p); if ((p.t -= dt) < -14) { p.kind = "amb"; p.mode = "stand"; p.t = 0; p.e = null; } return;
    }
    const st = p.s > 0 && p.s < q.len + 1 ? 0.62 : 1; p.s += (p.up ? -1 : 1) * p.spd * st * dt; p.el += (p.l - p.el) * Math.min(1, dt * 1.5); [p.x, p.z] = q.at(p.s, p.el); p.y = q.y(p.s); if (dt) W.turn(p, p.up ? q.a : q.a + Math.PI, dt * 6); else p.dir = p.up ? q.a : q.a + Math.PI;
    if (!p.up && p.s > q.len + 2.6) release(p); else if (p.up && p.s < -1.2) { p.y = 0; p.kind = "amb"; p.mode = "stand"; p.t = 0; p.lane = null; p.e = null; p.cross = 0; }
  }

  // ───────── лавки и остановки ─────────
  // места в осях вещи: x вдоль, z вперёд; люди появляются вдали или сразу после переезда, а не на глазах
  const SEATS = { bench: [[-0.62, 0.02], [0, 0.02], [0.62, 0.02]], bench2: [[-0.68, 0.03], [0, 0.03], [0.68, 0.03]], bench3: [[-0.75, 0.04], [0, 0.04], [0.75, 0.04], [-0.4, -0.04, 1], [0.4, -0.04, 1]] };
  const ALONE = ["sit", "sitPhone", "sitFold", "sitSmoke", "sit", "sitEat", "sitPhone"], sitters = () => [0, 1].map((f) => (f ? FEM : MALE).filter((i) => !/coat|parka/.test(KIT.PUPS[i].look) && KIT.PUPS[i].ids?.legs !== "skirt")), busyAt = new Map(); let spotT = 0, fresh = 0, SITTERS = sitters();
  function seat(it, L, x, z, back, o) {
    const p = alloc({ kind: "spot" }); if (!p) return null; const sn = Math.sin(it.a), cs = Math.cos(it.a); p.va = pickR(SITTERS[p.female ? 1 : 0]); wear(p, p.own); p.h = clamp(p.h, 0.97, 1.04); p.x = it.x + x * cs + z * sn; p.z = it.z - x * sn + z * cs; p.dir = it.a + (back ? 0 : Math.PI) + rnd(-0.06, 0.06); p.mode = "sit"; p.act = pickR(ALONE); p.prop = null; { const u = KIT.PUPS[p.va]; if (u.old) p.hair = 0x8a8a88; } Object.assign(p, o); L.push(p); return p;
  }
  function wait(it, L, x, z) {
    const sn = Math.sin(it.a), cs = Math.cos(it.a), wx = it.x + x * cs + z * sn, wz = it.z - x * sn + z * cs; if (G.buildingAt(wx, wz, 0.3) || G.tileAt(wx, wz)?.onRoad(wx, wz, 0.1) || tight(wx, wz, 0.65)) return; const p = alloc({ kind: "spot" }); if (!p) return;
    p.x = wx; p.z = wz; p.dir = it.a + Math.PI + rnd(-0.9, 0.6); p.mode = Math.random() < 0.45 ? "phone" : "stand"; p.t = 1e9; L.push(p);
  }
  function spots(dt) {
    fresh = Math.max(0, fresh - dt); if ((spotT -= dt) > 0) return; spotT = 0.5;
    for (const [it, L] of busyAt) { const d = Math.hypot(it.x - P.x, it.z - P.z), left = L.filter((p) => !p.dead && p.kind === "spot"); if (d > 120 || !left.length) { for (const p of left) release(p); busyAt.delete(it); if (d <= 120) it.idle = Date.now() + 40000; } }
    const T = G.T, ti = Math.floor(P.x / T), tj = Math.floor(P.z / T), rain = umbrella > 0.2, lim = { ultra: 90, high: 70, mid: 45, low: 20 }[C.settings?.gfx] || 60; let used = 0; for (const L of busyAt.values()) used += L.length;
    for (let i = ti - 1; i <= ti + 1; i++) for (let j = tj - 1; j <= tj + 1; j++) for (const it of G.tiles.get(i + "," + j)?.data?.st?.items || []) {
      const S = SEATS[it.k]; if ((!S && it.k !== "stop" && it.k !== "sign") || busyAt.has(it) || used > lim || free.length < 40 || it.idle > Date.now()) continue; const d = Math.hypot(it.x - P.x, it.z - P.z); if (d > 95 || (d < 26 && !fresh)) continue;
      const D = Math.min(1, densAt(it.x, it.z) * 0.95), L = []; busyAt.set(it, L);
      if (S) {
        if (rain || Math.random() > D * 0.65) continue; const n = S.length, k = Math.floor(Math.random() * Math.min(3, n)), a = seat(it, L, S[k][0], S[k][1], S[k][2]); if (!a) continue;
        if (Math.random() < 0.45) { const m = k === 1 ? pickR([0, 2]) : 1, b = seat(it, L, S[m][0], S[m][1], S[m][2], { act: pickR(["sitTalk", "sitLaugh"]) }); if (b) { a.act = pickR(["sit", "sitLaugh", "sitTalk"]); const t = Math.sign(S[m][0] - S[k][0]) * 0.3; a.dir += t; b.dir -= t; } }
        if (n > 3 && Math.random() < 0.4) { const c = pickR([3, 4]); seat(it, L, S[c][0], S[c][1], 1); }
      } else {
        const n = Math.round(rnd(0, 6) * D); for (let c = 0; c < n; c++) { if (it.k === "stop" && c < 2 && Math.random() < 0.7) seat(it, L, c ? 0.55 : -0.35, STOP_Z); else wait(it, L, it.k === "stop" ? pickR([-1, 1]) * rnd(2.5, 4.4) : rnd(-2.6, 2.6), rnd(-0.6, 0.5)); }
      }
      used += L.length;
    }
  }
  const STOP_Z = -0.32;

  // ───────── кружки на улице ─────────
  const gathers = [];
  let gatherT = 20;
  function spawnGather(kind) {
    const D = X.districtAt(P.x, P.z);
    const night = isNight();
    const pool = Object.entries(GATHER).filter(([, g]) => (!g.onlyNight || night) && (night ? g.night || g.onlyNight : true) && (!g.districts || g.districts.includes(D.id)));
    const [k, def] = kind ? [kind, GATHER[kind]] : pickR(pool.length ? pool : [["musician", GATHER.musician]]);
    const sp = X.spotNear(P.x, P.z, 35, 140, (e) => X.walkRoad(e) && (e.cl >= 7 || e.len > 40));
    if (!sp) return null;
    const pt = G.along(sp.e, sp.s), rs = Math.random() < 0.5 ? 1 : -1, off = sp.e.cl === 10 ? 0 : sp.e.w / 2 + 4;
    let cx = pt.x - pt.dz * off * rs, cz = pt.z + pt.dx * off * rs;
    if (G.buildingAt(cx, cz, 2.5)) { cx = pt.x - pt.dz * (off - 2) * rs; cz = pt.z + pt.dx * (off - 2) * rs; }
    const g = { kind: k, def, x: cx, z: cz, t: rnd(150, 240), ppl: [], perf: [], tip: 0, done: false, pot: 0 };
    const nPerf = def.perf;
    for (let j = 0; j < nPerf; j++) {
      const a = (j / Math.max(1, nPerf)) * TAU;
      const p = alloc({ kind: "gather", look: k === "fight" ? { top: j ? 0x2a5fb0 : 0xc8352e, pants: 0x17181b } : k === "dancers" ? { top: pickR([0xf2c230, 0xe8609a, 0x3fd6cf]) } : {} });
      if (!p) break;
      p.x = cx + (nPerf > 1 ? Math.cos(a) * 0.9 : 0); p.z = cz + (nPerf > 1 ? Math.sin(a) * 0.9 : 0);
      p.mode = k === "musician" ? "strum" : k === "fight" ? "fight" : k === "blogger" ? (j ? "phone" : "perform") : "perform";
      p.dir = nPerf > 1 ? Math.atan2(-(cx - p.x), -(cz - p.z)) + (k === "fight" ? Math.PI : 0) : rnd(0, TAU);
      if (k === "fight") p.dir = Math.atan2(p.x - cx, p.z - cz);
      p.gather = g; g.perf.push(p);
    }
    const n = rndi(def.ring[0], def.ring[1]);
    for (let j = 0; j < n; j++) {
      const p = alloc({ kind: "gather" });
      if (!p) break;
      let x = 0, z = 0, ok = false; for (let q = 0; q < 24 && !ok; q++) { const a = rnd(0, TAU), r = rnd(2.4, 3.1 + j * 0.07 + q * 0.06); x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; ok = !G.buildingAt(x, z, 0.3) && !tight(x, z, 0.66, p); } // плечом к плечу, но не друг в друге
      if (!ok) { release(p); continue; }
      p.x = x; p.z = z; p.dir = Math.atan2(-(cx - x), -(cz - z));
      p.mode = k === "party" ? "dance" : pickR(k === "fight" ? ["cheer", "cheer", "stand", "phone"] : ["clap", "stand", "phone", "stand", "cheer"]);
      if (isNight() && Math.random() < 0.3) p.prop = "light";
      p.gather = g; g.ppl.push(p);
    }
    if (k === "fight") { g.red = 0.5; g.bet = null; }
    gathers.push(g);
    return g;
  }
  function endGather(g) {
    for (const p of [...g.perf, ...g.ppl]) {
      if (p.dead) continue;
      // зрители расходятся, становятся обычными прохожими
      const sp = G.nearestEdge(p.x, p.z, X.walkRoad, 60);
      if (sp) { p.e = sp.e; p.s = sp.s; p.fwd = Math.random() < 0.5; p.rs = Math.random() < 0.5 ? 1 : -1; p.off = rnd(-0.9, 1.1); p.kind = "amb"; p.mode = "walk"; p.prop = null; p.gather = null; p.lane = null; p.cross = 0; continue; }
      release(p);
    }
    g.done = true;
  }
  function updGathers(dt, now) {
    gatherT -= dt;
    const dens = densAt(P.x, P.z);
    if (gatherT <= 0) {
      gatherT = rnd(35, 70) / Math.max(0.3, dens);
      if (gathers.length < 3 && dens > 0.3 && !X.busy()) spawnGather();
    }
    for (const g of gathers) {
      g.t -= dt;
      const d = Math.hypot(g.x - P.x, g.z - P.z);
      if (g.t <= 0 || d > 260) { endGather(g); continue; }
      if (g.kind === "fight" && g.bet && !g.bet.done) {
        g.bet.t -= dt;
        if (g.bet.t <= 0) settleFight(g);
      }
    }
    for (let k = gathers.length - 1; k >= 0; k--) if (gathers[k].done) gathers.splice(k, 1);
  }
  function settleFight(g) {
    const b = g.bet; b.done = true;
    const redWins = Math.random() < 0.5;
    const loser = g.perf[redWins ? 1 : 0];
    if (loser) { loser.mode = "stand"; loser.dir += Math.PI * 0.5; }
    for (const p of g.ppl) p.mode = "cheer";
    const win = (b.side === "red") === redWins;
    if (win) { gain(b.amount * 2); api.sfx.big(); X.say(redWins ? "Красный уложил синего" : "Синий уложил красного", `Ставка сыграла: +${fmt(b.amount * 2)}`); }
    else { api.sfx.hit(); X.say(redWins ? "Красный уложил синего" : "Синий уложил красного", `Ставка ${fmt(b.amount)} сгорела.`); }
    g.t = Math.min(g.t, 12);
  }
  function gatherActions(g, d, near) {
    if (g.kind === "fight" && !g.bet) {
      near(d, { label: "Ставка на бой", fn: () => fightBet(g) });
    } else if ((g.kind === "musician" || g.kind === "magician") && !g.tip) {
      near(d, { label: "Кинуть сотку", fn: () => { if (C.cash < 100) { api.toast("Налика нет", 1200); return; } C.cash -= 100; g.tip = 1; api.sfx.coin(); api.toast("Музыкант кивнул. Народ теперь смотрит на тебя добрее", 1800); g.kind === "musician" && g.ppl.forEach((p) => (p.mode = "clap")); } });
    } else if (g.def.mic || g.kind === "dancers") {
      if (!g.played) near(d, { label: g.def.mic ? "Выйти к микрофону" : "Станцевать в кругу", fn: () => perform(g) });
    } else if (g.kind === "blogger" && !g.played) {
      near(d, { label: "Влезть в кадр", fn: () => { g.played = true; const v = Math.round(rnd(300, 900) * (X.districtAt(P.x, P.z).wealth || 1)); gain(v); api.sfx.big(); api.toast(`Блогер заплатил за кадр +${fmt(v)}`, 1800); life()?.gainXp(30); } });
    }
  }
  function fightBet(g) {
    const opts = [];
    for (const amt of [500, 2000, 10000]) for (const side of ["red", "blue"]) {
      opts.push({ label: `${fmt(amt)} на ${side === "red" ? "красного" : "синего"}`, disabled: C.cash < amt, fn: () => { C.cash -= amt; g.bet = { side, amount: amt, t: 9 }; X.closeDialog(); api.toast("Ставка принята. Смотри бой", 1500); for (const p of g.ppl) p.mode = "cheer"; } });
    }
    opts.push({ label: "Не буду", fn: () => X.closeDialog() });
    X.dialog({ title: "Бой на кулаках", text: "Двое бьются в кругу, народ ставит. Угадаешь победителя — получишь вдвое. Ставка из налика.", options: opts });
  }
  function perform(g) {
    X.mash({
      title: g.def.mic ? "Читаешь рэп" : "Танцуешь в кругу",
      text: "Жми чаще: чем громче толпа, тем больше кинут",
      onWin: () => {
        g.played = true;
        const D = X.districtAt(P.x, P.z);
        const tips = Math.round(g.ppl.length * rnd(35, 75) * Math.max(0.8, D.wealth || 1));
        gain(tips);
        for (const p of g.ppl) p.mode = "cheer";
        api.sfx.big(); X.say("Толпа в восторге", `Накидали ${fmt(tips)}. ${g.ppl.length} человек снимали тебя на телефоны.`);
        life()?.gainXp(60);
        X.event?.("perform");
      },
      onFail: () => { g.played = true; api.toast("Сбился. Пара человек похлопала из жалости", 1800); gain(rndi(40, 120)); },
    });
  }

  // ───────── парад ─────────
  let parade = null;
  const DAY_MIN = 24; // сутки в игре — 24 минуты
  const dayNo = () => Math.floor(((Date.now() + (C.clockShift || 0)) / 60000 + 10) / DAY_MIN);
  function buildRoute(fromLL, toLL) {
    const [ax, az] = G.fromLatLon(...fromLL), [bx, bz] = G.fromLatLon(...toLL);
    let pts = G.path(ax, az, bx, bz, (e) => e.cl <= 6, 9000);
    if (!pts || pts.length < 2) pts = [[ax, az], [bx, bz]];
    else pts = [[ax, az], ...pts];
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, acc, L: acc[acc.length - 1] };
  }
  function along(R, s) {
    s = clamp(s, 0, R.L);
    let i = 1;
    while (i < R.acc.length - 1 && R.acc[i] < s) i++;
    const a = R.pts[i - 1], b = R.pts[i], l = R.acc[i] - R.acc[i - 1] || 1, t = (s - R.acc[i - 1]) / l;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx, dz };
  }
  function makeFloat() {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 9), new THREE.MeshStandardMaterial({ color: 0x2a5fb0, roughness: 0.6 }));
    deck.position.y = 0.75; g.add(deck);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.5, 9.1), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8 }));
    skirt.position.y = 0.3; g.add(skirt);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.1), new THREE.MeshBasicMaterial({ map: X.labelTex("День города", "#c8352e"), side: THREE.DoubleSide }));
    sign.position.set(0, 3.1, -4.4); g.add(sign);
    for (const sx of [-1.4, 1.4]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0xd9d3c4 })); pole.position.set(sx * 1.4, 2.4, -4.4); g.add(pole); }
    const bc = [0xc8352e, 0xf2efe8, 0x2a5fb0, 0xf2c230, 0x3fd6cf, 0xe8609a];
    for (let k = 0; k < 26; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.25, 0.4), 10, 8), new THREE.MeshStandardMaterial({ color: pickR(bc), roughness: 0.3, metalness: 0.1 }));
      b.position.set(rnd(-1.6, 1.6), rnd(1.6, 3.6), rnd(-4.3, 4.3)); g.add(b);
    }
    scene.add(g);
    return g;
  }
  function startParade(now) {
    const R = buildRoute(PARADE_ROUTE.from, PARADE_ROUTE.to);
    parade = { R, head: 0, speed: 2.6, t: 0, members: [], spect: new Map(), cars: [], float: null, floatAt: 0, len: 0, stage: "go", walked: 0, paid: false, stalls: [] };
    // колонна: ряды по 5 человек
    let back = 14; // за головной машиной
    for (const sec of PARADE_SECTIONS) {
      if (sec.float) {
        parade.floatAt = back + 5; parade.float = makeFloat();
        for (let k = 0; k < 4; k++) {
          const p = alloc({ kind: "parade", look: { top: pickR([0xe8609a, 0xf2c230, 0x3fd6cf]), pants: 0xf2efe8 } });
          if (!p) break;
          p.mode = "dance"; p.energy = 1; p.onFloat = true; p.back = back + 5 + (k - 1.5) * 2.2; p.lat = k % 2 ? 0.8 : -0.8;
          parade.members.push(p);
        }
        back += 12;
        continue;
      }
      for (let r = 0; r < sec.rows; r++) {
        for (let c = 0; c < 5; c++) {
          const top = sec.tops ? sec.tops[(r + c) % sec.tops.length] : sec.top;
          const p = alloc({ kind: "parade", look: { top, pants: sec.pants, shoes: 0x111111 } });
          if (!p) break;
          p.mode = sec.mode; p.back = back; p.lat = (c - 2) * 1.6; p.big = !!sec.big; p.energy = 1;
          if (sec.flag && r === 0) { p.prop = "flag"; p.propCol = [0xf2efe8, 0x2a5fb0, 0xc8352e, 0xf2c230, 0x2f8f4a][c]; }
          parade.members.push(p);
        }
        back += 1.9;
      }
      back += 3;
    }
    parade.len = back + 8;
    // машины полиции в голове и хвосте
    for (const off of [0, parade.len]) {
      const { g, lights } = X.buildCar(null, true);
      scene.add(g);
      parade.cars.push({ g, lights, back: off });
    }
    // лотки с флажками у старта и посередине
    for (const s0 of [30, R.L * 0.5]) parade.stalls.push(makeStall(along(R, s0), "Флажки и шарики", "flags"));
    X.news?.("На Тверской начался парад ко Дню города. Зрители по обе стороны, лотки с флажками у Пушкинской и на середине");
    api.toast("Начался парад на Тверской", 2200);
  }
  function endParade() {
    for (const p of parade.members) if (!p.dead) release(p);
    for (const p of parade.spect.values()) if (!p.dead) release(p);
    for (const c of parade.cars) scene.remove(c.g);
    if (parade.float) scene.remove(parade.float);
    for (const s0 of parade.stalls) scene.remove(s0.g);
    parade = null;
  }
  // зрители стоят вдоль маршрута рядом с тобой: по мере движения одни уходят, другие встают
  function updSpectators(now) {
    const R = parade.R;
    // где ты на маршруте
    let best = 1e9, bs = 0;
    for (let s0 = 0; s0 <= R.L; s0 += 10) { const a = along(R, s0), d = Math.hypot(a.x - P.x, a.z - P.z); if (d < best) { best = d; bs = s0; } }
    parade.near = best;
    const want = new Set();
    if (best < 160) {
      const room = Math.min(cap()[1] - parade.members.length, 260);
      const step = 1.25, span = Math.max(20, Math.min(110, (room / 2 / 2) * step));
      for (let s0 = Math.max(0, Math.round((bs - span) / step)); s0 * step <= Math.min(R.L, bs + span); s0++) {
        for (const side of [-1, 1]) for (const row of [0, 1]) want.add(`${s0}:${side}:${row}`);
      }
    }
    for (const [k, p] of parade.spect) if (!want.has(k)) { release(p); parade.spect.delete(k); }
    for (const k of want) {
      if (parade.spect.has(k)) continue;
      const [si, side, row] = k.split(":").map(Number);
      const a = along(R, si * 1.25 + (row ? 0.6 : 0));
      const e2 = G.nearestEdge(a.x, a.z, (e) => e.cl <= 6, 30);
      const half = (e2 ? e2.e.w / 2 : 7) + 1.2 + row * 0.75;
      const x = a.x - a.dz * half * side + rnd(-0.2, 0.2), z = a.z + a.dx * half * side + rnd(-0.2, 0.2);
      if (G.buildingAt(x, z, 0.2) || G.pitAt?.(x, z, 0.3)) continue;
      const p = alloc({ kind: "spect" });
      if (!p) break;
      p.x = x; p.z = z; p.dir = Math.atan2(a.dz * side, -a.dx * side);
      p.mode = pickR(["stand", "clap", "phone", "stand"]);
      const r = Math.random();
      if (r < 0.08) { p.prop = "balloon"; p.propCol = pickR([0xc8352e, 0xf2c230, 0x2a5fb0, 0xe8609a, 0x3fd6cf]); }
      else if (r < 0.14) { p.prop = "flag"; p.propCol = pickR([0xf2efe8, 0x2a5fb0, 0xc8352e]); }
      parade.spect.set(k, p);
      if (free.length < 20) break;
    }
  }
  function updParade(dt, now) {
    const pr = parade, R = pr.R;
    pr.head += pr.speed * dt;
    if (pr.head - pr.len > R.L + 10) { endParade(); X.news?.("Парад на Тверской закончился"); return; }
    for (const p of pr.members) {
      if (p.kind !== "parade") continue; const sAt = pr.head - p.back;
      if (sAt < 0 || sAt > R.L) { p.y = -50; continue; }
      const a = along(R, sAt);
      p.x = a.x - a.dz * p.lat; p.z = a.z + a.dx * p.lat; p.dir = Math.atan2(-a.dx, -a.dz);
      p.y = p.onFloat ? 1.3 : 0;
      p.ph = now * 0.0075 + (p.mode === "march" || p.mode === "drum" ? 0 : p.lat);
    }
    for (const c of pr.cars) {
      const a = along(R, pr.head - c.back);
      c.g.position.set(a.x, 0, a.z); c.g.rotation.y = Math.atan2(-a.dx, -a.dz);
      const on = Math.floor(now / 220) % 2;
      if (c.lights) { c.lights[0].emissiveIntensity = on ? 3 : 0.2; c.lights[1].emissiveIntensity = on ? 0.2 : 3; }
    }
    if (pr.float) {
      const a = along(R, pr.head - pr.floatAt);
      pr.float.position.set(a.x, 0, a.z); pr.float.rotation.y = Math.atan2(-a.dx, -a.dz);
    }
    updSpectators(now);
    // зрители рядом с колонной ликуют
    for (const p of pr.spect.values()) {
      if (p.dead || p.kind !== "spect") continue;
      if (p.prop === "flag" || p.prop === "balloon") { p.mode = "cheer"; continue; }
      let close = false;
      // проекция на маршрут грубо: по расстоянию до головы и хвоста
      const h = along(R, pr.head), t = along(R, pr.head - pr.len);
      const dh = Math.hypot(p.x - h.x, p.z - h.z), dtl = Math.hypot(p.x - t.x, p.z - t.z);
      close = dh + dtl < pr.len + 30;
      if (close && p.mode !== "cheer" && Math.random() < dt * 2) p.mode = Math.random() < 0.6 ? "cheer" : "clap";
      if (!close && p.mode === "cheer" && Math.random() < dt * 0.3) p.mode = "stand";
    }
    // идёшь вместе с колонной — платят за участие
    if (!P.car && !pr.paid) {
      const mid = along(R, pr.head - pr.len / 2);
      if (Math.hypot(P.x - mid.x, P.z - mid.z) < pr.len / 2 + 4 && (P.speed || 0) > 0.5) {
        pr.walked += dt;
        if (pr.walked > 40) { pr.paid = true; gain(1500); api.sfx.big(); api.toast("Прошёл с парадом: организаторы дали 1 500", 2000); life()?.gainXp(80); }
      }
    }
  }

  // ───────── лотки: флажки на параде, вода на концерте ─────────
  function makeStall(a, name, goods) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd9d3c4, roughness: 0.8 }));
    box.position.y = 0.5; g.add(box);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 1.4), new THREE.MeshStandardMaterial({ map: X.stripeTex ? X.stripeTex("#c8352e", "#f2efe8") : null, color: X.stripeTex ? 0xffffff : 0xc8352e }));
    roof.position.y = 2.2; g.add(roof);
    for (const sx of [-1.1, 1.1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), new THREE.MeshStandardMaterial({ color: 0x55565c })); pole.position.set(sx, 1.1, 0.6); g.add(pole); }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.45), new THREE.MeshBasicMaterial({ map: X.labelTex(name, "#2f5f3a"), side: THREE.DoubleSide }));
    sign.position.set(0, 1.7, 0.62); g.add(sign);
    const e2 = G.nearestEdge(a.x, a.z, X.walkRoad, 40);
    const half = e2 ? e2.e.w / 2 + 3.2 : 9;
    const x = a.x - a.dz * half, z = a.z + a.dx * half;
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-a.dz, a.dx) + Math.PI / 2;
    scene.add(g);
    return { g, x, z, goods, name };
  }
  const TRAY = {
    flags: { name: "лоток флажков", n: 20, cost: 300, price: [45, 95], sell: "Продать флажок", item: "флажок" },
    water: { name: "ящик воды", n: 24, cost: 240, price: [40, 80], sell: "Продать воду", item: "воду" },
  };
  let tray = null; // { kind, left }
  function takeTray(kind) {
    const T = TRAY[kind];
    if (tray?.left) { api.toast(`У тебя ещё ${tray.left} шт. Сначала распродай`, 1500); return; }
    if (C.cash < T.cost) { api.toast(`Нужно ${fmt(T.cost)} налом`, 1400); return; }
    C.cash -= T.cost; tray = { kind, left: T.n };
    api.sfx.coin(); api.toast(`Взял ${T.name}: ${T.n} шт. Подходи к людям и продавай`, 2200);
  }
  function sell(p) {
    const T = TRAY[tray.kind];
    if (T.only && !T.only()) { api.toast(T.onlyMsg, 1500); return; }
    p.sold = true;
    if (T.heat) X.addHeat(T.heat);
    if (Math.random() < 0.72) {
      const v = Math.round(rnd(T.price[0], T.price[1]) * Math.max(0.8, X.districtAt(P.x, P.z).wealth || 1));
      C.cash += v; tray.left--;
      if (tray.kind === "flags") { p.prop = "flag"; p.propCol = pickR([0xf2efe8, 0x2a5fb0, 0xc8352e]); }
      api.sfx.coin(); api.toast(`Купили ${T.item} +${v}` + (tray.left ? ` · осталось ${tray.left}` : " · всё продал"), 1200);
      C.stats.sold = (C.stats.sold || 0) + 1;
      if (!tray.left) { tray = null; life()?.gainXp(50); }
    } else api.toast("Не надо, спасибо", 900);
  }

  // ───────── концерт ─────────
  let concert = null, rays = null; const rayA = new THREE.Vector3(), rayB = new THREE.Vector3();
  function freeSpot(x, z, r = 0.4) { return !G.buildingAt(x, z, r) && !G.wet(x, z) && !G.shut?.(x, z) && !G.pitAt?.(x, z, r); }
  function stageFacing(x, z) {
    // смотрим туда, где больше всего свободного места
    let best = 0, bd = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, dx = Math.sin(a), dz = Math.cos(a);
      let n = 0;
      for (let r = 8; r <= 60; r += 4) for (const w of [-12, 0, 12]) if (freeSpot(x + dx * r - dz * w, z + dz * r + dx * w, 0.5)) n++;
      if (n > best) { best = n; bd = a; }
    }
    return bd;
  }
  function screenTex() {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return { cv, ctx: cv.getContext("2d"), tex };
  }
  function makeStage(x, z, face, artist) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.7 }), metal = new THREE.MeshStandardMaterial({ color: 0x8a8f9a, roughness: 0.4, metalness: 0.6 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 1.6, 10), dark); deck.position.y = 0.8; deck.castShadow = true; g.add(deck);
    // фермы и крыша
    for (const sx of [-10.5, 10.5]) for (const sz of [-4.5, 4.5]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 10, 0.4), metal); t.position.set(sx, 5, sz); g.add(t); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(22, 0.5, 10), metal); roof.position.y = 10; g.add(roof);
    // экран
    const S = screenTex();
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(16, 7.5), new THREE.MeshBasicMaterial({ map: S.tex, toneMapped: false }));
    scr.position.set(0, 5.6, 4.6); scr.rotation.y = Math.PI; g.add(scr);
    // колонки
    for (const sx of [-12.8, 12.8]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6, 2), dark); sp.position.set(sx, 3, -2); g.add(sp); }
    // лучи света: мягкие, видны в дыму над толпой; днём почти пропадают. Одни и те же на все концерты
    const beams = []; rays ||= [0xff3fa4, 0x3fd6cf, 0xffd23f, 0x7b4dff, 0xff7a2f, 0x5b8cff].map((c) => createBeam(THREE, X.fall, { half: 0.034, len: 64, color: c, air: 42, thin: 1, pool: false }));
    for (let k = 0; k < 6; k++) {
      const piv = new THREE.Group(); piv.position.set(-9 + k * 3.6, 9.6, -3.5);
      g.add(piv); beams.push(piv);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.2), new THREE.MeshBasicMaterial({ map: X.labelTex(artist, "#17181b"), toneMapped: false }));
    sign.position.set(0, 10.9, -5.05); sign.rotation.y = Math.PI; g.add(sign);
    // свет на толпу
    // не своя лампа, а заявка в общие: число ламп в городе постоянное, иначе пересобирались бы все шейдеры
    const lamp = { color: new THREE.Color(0xff6ad5), intensity: 40, x: x + Math.sin(face) * 10, y: 9, z: z + Math.cos(face) * 10, dist: 60 }; X.moreLights.add(lamp);
    g.position.set(x, 0, z); g.rotation.y = face + Math.PI;
    scene.add(g);
    return { g, S, beams, lamp };
  }
  // фейерверк: облака точек, которые разлетаются и гаснут
  const fwPool = [];
  function firework(x, y, z) {
    let f = fwPool.find((o) => !o.on);
    if (!f) {
      if (fwPool.length > 10) return;
      const n = 90, geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.PointsMaterial({ size: 0.7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      f = { pts: new THREE.Points(geo, m), vel: new Float32Array(n * 3), n, on: false };
      f.pts.frustumCulled = false;
      scene.add(f.pts); fwPool.push(f);
    }
    f.on = true; f.t = 0; f.pts.visible = true;
    f.pts.material.color.setHex(pickR([0xff3fa4, 0xffd23f, 0x3fd6cf, 0xffffff, 0xff7a2f, 0x9fe0b0]));
    const pos = f.pts.geometry.attributes.position.array;
    for (let i = 0; i < f.n; i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const a = rnd(0, TAU), b = Math.acos(rnd(-1, 1)), sp = rnd(9, 14);
      f.vel[i * 3] = Math.sin(b) * Math.cos(a) * sp; f.vel[i * 3 + 1] = Math.cos(b) * sp; f.vel[i * 3 + 2] = Math.sin(b) * Math.sin(a) * sp;
    }
    f.pts.geometry.attributes.position.needsUpdate = true;
    boom(x, z);
  }
  function updFireworks(dt) {
    for (const f of fwPool) {
      if (!f.on) continue;
      f.t += dt;
      const pos = f.pts.geometry.attributes.position.array;
      for (let i = 0; i < f.n; i++) {
        f.vel[i * 3 + 1] -= 6 * dt; f.vel[i * 3] *= 0.985; f.vel[i * 3 + 2] *= 0.985;
        pos[i * 3] += f.vel[i * 3] * dt; pos[i * 3 + 1] += f.vel[i * 3 + 1] * dt; pos[i * 3 + 2] += f.vel[i * 3 + 2] * dt;
      }
      f.pts.geometry.attributes.position.needsUpdate = true;
      f.pts.material.opacity = Math.max(0, 1 - f.t / 2.2);
      if (f.t > 2.2) { f.on = false; f.pts.visible = false; }
    }
  }
  function startConcert(vIdx) {
    const V = VENUES[vIdx ?? dayNo() % VENUES.length];
    const [vx, vz] = G.fromLatLon(...V.at);
    const face = stageFacing(vx, vz);
    const fx = Math.sin(face), fz = Math.cos(face);
    const artist = ARTISTS[dayNo() % ARTISTS.length];
    const st = makeStage(vx, vz, face, artist);
    concert = { V, x: vx, z: vz, face, fx, fz, artist, st, ppl: [], band: [], t: 0, len: 330, stage: "show", beat: 0, nextBeat: 0, step: 0, played: false, stalls: [], fwT: 0 };
    // музыканты на сцене
    for (let k = 0; k < 3; k++) {
      const p = alloc({ kind: "band", look: { top: [0xffd23f, 0x16171b, 0xe8609a][k], pants: 0x16171b } });
      if (!p) break;
      const lx = (k - 1) * 5;
      p.x = vx - fz * lx - fx * 2; p.z = vz + fx * lx - fz * 2; p.y = 1.6; p.dir = Math.atan2(-fx, -fz); p.mode = k === 1 ? "perform" : "strum"; p.energy = 1;
      concert.band.push(p);
    }
    // лоток с водой сбоку
    concert.stalls.push(makeStall({ x: vx + fx * 30 - fz * 22, z: vz + fz * 30 + fx * 22, dx: fx, dz: fz }, "Вода и мерч", "water"));
    X.news?.(`Концерт: ${artist}, ${V.name}. Начало сейчас`);
    api.toast(`Концерт: ${artist} на площадке «${V.name}»`, 2400);
  }
  function fillConcert(dt) {
    const c = concert;
    const want = Math.min(cap()[1] - c.band.length, 380);
    const dist = Math.hypot(P.x - c.x, P.z - c.z);
    if (dist > 320) { if (c.ppl.length) { for (const p of c.ppl) release(p); c.ppl = []; } return; }
    for (let k = 0; k < 18 && c.ppl.length < want && free.length > 12; k++) {
      // веер перед сценой: ближе плотнее
      const r = 7 + Math.pow(Math.random(), 1.4) * 52, w = rnd(-1, 1) * (8 + r * 0.55);
      const x = c.x + c.fx * r - c.fz * w + rnd(-0.3, 0.3), z = c.z + c.fz * r + c.fx * w + rnd(-0.3, 0.3);
      if (!freeSpot(x, z, 0.3)) continue;
      if (Math.hypot(x - P.x, z - P.z) < 1 || tight(x, z, r < 20 ? 0.52 : 0.6)) continue;
      const p = alloc({ kind: "fan" });
      if (!p) break;
      p.x = x; p.z = z; p.dir = Math.atan2(-(c.x - x), -(c.z - z)) + Math.PI;
      p.dir = Math.atan2(c.x - x, c.z - z) + Math.PI;
      p.mode = Math.random() < 0.85 ? "dance" : pickR(["stand", "phone", "talk"]);
      p.energy = clamp(1.2 - r / 55 + rnd(-0.2, 0.2), 0.2, 1);
      if (isNight() && Math.random() < 0.22) p.prop = "light";
      c.ppl.push(p);
    }
  }
  function drawScreen(c, now) {
    const { ctx, tex } = c.st.S;
    if ((c.scrT = (c.scrT || 0) + 1) % 3) return;
    const t = now / 1000;
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, `hsl(${(t * 40) % 360},80%,25%)`); g.addColorStop(1, `hsl(${(t * 40 + 120) % 360},80%,15%)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
    const beat = Math.pow(1 - ((t * 124 / 60) % 1), 3);
    for (let i = 0; i < 24; i++) {
      const hgt = (0.25 + 0.75 * Math.abs(Math.sin(t * 3 + i * 0.7)) * (0.5 + beat * 0.5)) * 70;
      ctx.fillStyle = `hsl(${(i * 15 + t * 60) % 360},90%,60%)`;
      ctx.fillRect(8 + i * 10, 118 - hgt, 7, hgt);
    }
    ctx.fillStyle = "#fff"; ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(c.artist, 128, 32);
    tex.needsUpdate = true;
  }
  // музыка: бочка, хэт и бас, громкость по расстоянию
  const BASS = [55, 55, 65.4, 49, 55, 73.4, 65.4, 49];
  function music(c, now, dist) {
    if (dist > 240 || !api.sfx.tone) return;
    const vol = clamp(1 - dist / 240, 0, 1) * (X.active() ? 1 : 0);
    if (vol <= 0.02) return;
    const t = performance.now() / 1000, spb = 60 / 124 / 2; // восьмые
    if (!c.nextBeat || t - c.nextBeat > 0.5) c.nextBeat = t;
    while (c.nextBeat <= t + 0.05) {
      const st = c.step++ % 16, delay = Math.max(0, c.nextBeat - t);
      if (st % 2 === 0) api.sfx.tone(130, 0.16, "sine", 0.22 * vol, -95, delay);
      else api.sfx.tone(7200, 0.03, "square", 0.012 * vol, 0, delay);
      api.sfx.tone(BASS[Math.floor(st / 2)] * (st % 2 ? 2 : 1), 0.18, "sawtooth", 0.05 * vol, 0, delay);
      if (st === 0 || st === 6 || st === 12) api.sfx.tone([440, 523, 392][st / 6], 0.12, "square", 0.025 * vol, 0, delay);
      c.nextBeat += spb;
    }
  }
  function boom(x, z) {
    const d = Math.hypot(x - P.x, z - P.z);
    if (d < 300 && api.sfx.tone) api.sfx.tone(90, 0.5, "sawtooth", 0.12 * (1 - d / 300), -60);
  }
  function updConcert(dt, now) {
    const c = concert;
    c.t += dt;
    const dist = Math.hypot(P.x - c.x, P.z - c.z);
    fillConcert(dt);
    if (dist < 400) {
      drawScreen(c, now);
      for (let k = 0; k < c.st.beams.length; k++) {
        const b = c.st.beams[k];
        // через один: в небо веером и по толпе; на сильную долю веер раскрывается
        const up = k % 2, w = Math.sin(now * 0.00085 + k * 1.7) * 0.55 + (k - 2.5) * 0.13, a = up ? 0.5 + 0.3 * Math.sin(now * 0.0007 + k * 2.1) : -0.2 - 0.09 * Math.sin(now * 0.0012 + k), ca = Math.cos(a) * 40;
        b.getWorldPosition(rayA); rayB.set(rayA.x + (c.fx * Math.cos(w) - c.fz * Math.sin(w)) * ca, rayA.y + Math.sin(a) * 40, rayA.z + (c.fz * Math.cos(w) + c.fx * Math.sin(w)) * ca); rays[k].set(rayA.x, rayA.y, rayA.z, rayB.x, rayB.y, rayB.z, X.inside() ? 0 : 0.12 + 1.1 * X.art.night);
      }
      c.st.lamp.color.setHSL(((now / 4000) % 1), 0.9, 0.6);
      c.st.lamp.intensity = 30 + Math.pow(1 - (((now / 1000) * 124 / 60) % 1), 3) * 60;
    }
    music(c, now, dist);
    // финал: салют
    if (c.t > c.len - 30) {
      c.fwT -= dt;
      if (c.fwT <= 0) { c.fwT = rnd(0.25, 0.6); firework(c.x + rnd(-25, 25) - c.fx * 10, rnd(32, 55), c.z + rnd(-25, 25) - c.fz * 10); }
      if (!c.fin) { c.fin = true; if (dist < 300) api.toast("Финал: салют", 1500); for (const p of c.ppl) if (p.mode === "dance") p.energy = 1; }
    }
    if (c.t > c.len) endConcert();
  }
  function endConcert() {
    const c = concert;
    // фанаты расходятся по улицам
    for (const p of [...c.ppl, ...c.band]) {
      const sp = G.nearestEdge(p.x, p.z, X.walkRoad, 60);
      if (sp && p.kind === "fan" && Math.random() < 0.6) { p.e = sp.e; p.s = sp.s; p.fwd = Math.random() < 0.5; p.rs = 1; p.off = rnd(-0.9, 1.1); p.kind = "amb"; p.mode = "walk"; p.prop = null; p.y = 0; }
      else release(p);
    }
    scene.remove(c.st.g); X.moreLights.delete(c.st.lamp); for (const r of rays) r.hide();
    for (const s0 of c.stalls) scene.remove(s0.g);
    concert = null;
    X.news?.("Концерт закончился, народ расходится");
  }
  function stageAct(c) {
    if (c.played) return;
    if (X.heat() >= 1) { api.toast("Охрана тебя знает. С розыском на сцену не пустят", 1800); return; }
    const lvl = life()?.level() || 1;
    if (lvl < 3) { api.toast("Охрана не пускает. Нужен 3 уровень", 1600); return; }
    X.mash({
      title: "Зажигаешь на сцене",
      text: "Долби кнопку, держи зал",
      onWin: () => {
        c.played = true;
        const v = Math.round(2500 + c.ppl.length * 12);
        gain(v);
        for (const p of c.ppl) { p.mode = "dance"; p.energy = 1; }
        api.sfx.big(); X.say("Зал твой", `Артист пожал руку, сторис разлетелись. +${fmt(v)}`);
        X.news?.(`Неизвестный парень зажёг на концерте ${c.artist}. Видео собирает просмотры`);
        life()?.gainXp(150);
      },
      onFail: () => { c.played = true; api.toast("Охрана стащила тебя со сцены", 1600); },
    });
  }

  // ───────── расписание: парад днём, концерт вечером ─────────
  let lastDay = -1, firedParade = -1, firedConcert = -1;
  function schedule() {
    const h = hour(), d = dayNo();
    if (C.settings.time !== "auto") {
      // время остановлено: парад и концерт идут по кругу
      if (!parade && !concert && Math.random() < 0.0008) Math.random() < 0.5 ? startParade() : startConcert();
      return;
    }
    if (h >= 12 && h < 17 && firedParade !== d && !parade) { firedParade = d; startParade(); }
    if ((h >= 20 || h < 1) && firedConcert !== d && !concert) { firedConcert = h < 1 ? d - 1 : d; startConcert(); }
    lastDay = d;
  }
  function afisha() {
    const h = hour();
    const until = (t) => { let dh = t - h; if (dh < 0) dh += 24; return Math.round(dh * 60 / 60); };
    const V = VENUES[dayNo() % VENUES.length];
    const [px, pz] = G.fromLatLon(...PARADE_ROUTE.from), [vx, vz] = G.fromLatLon(...V.at);
    return [
      { name: "Парад ко Дню города", where: "Тверская, от Пушкинской к Манежной", when: "12:00", on: !!parade, mins: parade ? 0 : until(12), x: parade ? along(parade.R, Math.max(0, parade.head - 20)).x : px, z: parade ? along(parade.R, Math.max(0, parade.head - 20)).z : pz, text: "Продавай флажки у лотков, щипай зевак, пройди с колонной" },
      { name: `Концерт: ${concert ? concert.artist : ARTISTS[dayNo() % ARTISTS.length]}`, where: concert ? concert.V.name : V.name, when: "20:00", on: !!concert, mins: concert ? 0 : until(20), x: concert ? concert.x : vx, z: concert ? concert.z : vz, text: "Вода с лотка, телефоны в толпе, а с 3 уровня можно выйти на сцену" },
    ];
  }

  // ───────── кадр ─────────
  function update(dt, near, now) {
    propN = { pole: 0, balloon: 0, light: 0, umb: 0 }; spotN = 0;
    schedule();
    ambient(dt, now); spots(dt); stairs(dt);
    updGathers(dt, now);
    if (parade) updParade(dt, now);
    if (concert) updConcert(dt, now);
    updFireworks(dt);
    sweep();
    // рисуем
    const cm = X.camera; cm.getWorldPosition(cam); cm.getWorldDirection(fwd);
    viewCos = Math.cos(Math.min(1.5, Math.atan(Math.tan((cm.fov * Math.PI) / 360) * Math.hypot(1, cm.aspect)) + 0.16));
    const g = C.settings?.gfx; lodAt = NEAR[g] || NEAR.high; lodN = MOST[g] || MOST.high; seen.length = 0;
    for (const L of packs) for (const k of L) k?.begin();
    tk++; for (const p of people) {
      const d = Math.abs(p.x - P.x) + Math.abs(p.z - P.z);
      if (d < 360) draw(p, now);
    }
    seen.sort((a, b) => a.dd - b.dd); for (let i = 0; i < seen.length; i++) seen[i].rk = i;
    flush();
    hideT -= dt;
    updWitness(dt, near);
    actions(near);
  }

  // кнопки рядом: карман в толпе, лотки, продажа, кружки, сцена
  let hideT = 0;
  function crowdNear(x, z, r) {
    let n = 0;
    for (const p of people) if (!p.dead && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && p.y < 0.5 && p.kind !== "band" && p.kind !== "parade") n++;
    return n;
  }
  function actions(near) {
    if (P.car || X.busy()) return;
    // лотки
    for (const st of [...(parade?.stalls || []), ...(concert?.stalls || [])]) {
      const d = Math.hypot(st.x - P.x, st.z - P.z);
      if (d < 3.2) near(d, { label: `${TRAY[st.goods].name[0].toUpperCase() + TRAY[st.goods].name.slice(1)} за ${fmt(TRAY[st.goods].cost)}`, fn: () => takeTray(st.goods) });
    }
    // сцена
    if (concert && !concert.played) {
      const sx = concert.x + concert.fx * 5.5, sz = concert.z + concert.fz * 5.5;
      const d = Math.hypot(sx - P.x, sz - P.z);
      if (d < 4) near(d, { label: "Залезть на сцену", fn: () => stageAct(concert) });
    }
    // кружки
    for (const g of gathers) {
      const d = Math.hypot(g.x - P.x, g.z - P.z);
      if (d < 4.5) gatherActions(g, d, near);
    }
    // ближайший человек в толпе
    let best = null, bd = 1.7;
    for (const p of people) {
      if (p.dead || p.doll || p.y > 0.5 || p.kind === "band" || p.kind === "parade") continue;
      const dx = p.x - P.x, dz = p.z - P.z;
      if (Math.abs(dx) > bd || Math.abs(dz) > bd) continue;
      const d = Math.hypot(dx, dz);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    if (tray?.left && !best.sold && (best.kind === "spect" || best.kind === "fan" || best.kind === "gather" || best.kind === "amb")) {
      near(bd + 0.01, { label: TRAY[tray.kind].sell, fn: () => sell(best) });
      return;
    }
    if (Date.now() - best.picked > 60000 && X.shiftKind?.() !== "cop") near(bd + 0.05, { label: "Щипнуть в толпе", fn: () => pickCrowd(best) });
  }
  function pickCrowd(p) {
    X.dutyCrime?.();
    p.picked = Date.now();
    const n = crowdNear(P.x, P.z, 5);
    const stealth = life()?.skillLvl?.("stealth") || 0;
    const ev = parade || concert ? 1.6 : 1;
    const ok = Math.random() < clamp(0.62 + n * 0.02 + stealth * 0.03, 0, 0.95);
    if (ok) {
      const w = Math.max(0.7, X.districtAt(P.x, P.z).wealth || 1);
      const v = Math.round(rnd(20, 80) * w * ev);
      const phone = Math.random() < (concert ? 0.4 : 0.2) ? rndi(80, 220) : 0;
      C.cash += v; C.goods += phone; C.stats.pockets = (C.stats.pockets || 0) + 1;
      X.addHeat(n >= 8 ? 0.25 : 0.6);
      life()?.skillXp?.("stealth", 6);
      api.sfx.coin(); api.toast(`В толпе не заметили +${v}` + (phone ? `, телефон в хабар +${phone}` : ""), 1400);
      X.event?.("pickpocket");
      api.persist();
    } else {
      X.addHeat(1.2);
      if (p.kind === "spot") { p.kind = "amb"; p.e = null; } p.mode = "talk"; p.t = 4; p.dir = Math.atan2(p.x - P.x, p.z - P.z); p.pal = p.lead = null; // повернулся к тебе и орёт
      api.sfx.hit(); api.toast("Заметили! Орут «держи вора»", 1500);
      X.alertCops?.(25);
    }
  }

  // ───────── свидетели: кто-то видел и звонит в 112 ─────────
  let wit = null;
  function witness(chance = 0.7) {
    if (wit || P.car || Math.random() > chance) return null;
    let best = null, bd = 28;
    for (const p of people) {
      if (p.dead || p.kind !== "amb") continue;
      const d = Math.hypot(p.x - P.x, p.z - P.z);
      if (d > 4 && d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    best.kind = "witness"; best.mode = "run"; best.prop = "light";
    wit = { p: best, t: 11 };
    api.toast("Тебя видели! Свидетель звонит в 112, догони", 1800);
    return wit;
  }
  function updWitness(dt, near) {
    if (!wit) return;
    const p = wit.p;
    if (p.dead) { wit = null; return; }
    wit.t -= dt;
    const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz) || 1;
    // убегает от тебя, не в стены
    const nx = p.x + (dx / d) * dt * 4.6, nz = p.z + (dz / d) * dt * 4.6;
    const [cx, cz] = X.collide(nx, nz, 0.3, p);
    p.x = cx; p.z = cz; p.dir = Math.atan2(-dx, -dz) + Math.PI; p.dir = Math.atan2(dx, dz) + Math.PI; p.ph += dt * 14; p.mode = "run";
    if (d < 1.8 && !P.car) near(d - 0.5, { label: "Заткнуть свидетеля", fn: shutWitness });
    if (wit.t <= 0) {
      api.toast("Свидетель дозвонился. Копы едут", 1800); api.sfx.hit();
      X.addHeat(1.2, true); X.alertCops?.(60); X.sendCars?.(1);
      endWitness();
    }
  }
  function endWitness() { if (!wit) return; const p = wit.p; p.kind = "amb"; p.prop = null; p.mode = "walk"; wit = null; }
  function shutWitness() {
    X.dialog({ title: "Свидетель", text: "Мужик с телефоном у уха, уже набрал 112.", options: [
      { label: "Дать 300, чтоб забыл", main: true, disabled: C.cash < 300, fn: () => { C.cash -= 300; X.closeDialog(); api.toast("Сбросил звонок и ушёл", 1400); endWitness(); } },
      { label: "Припугнуть", sub: "шанс 70%", fn: () => { X.closeDialog(); if (Math.random() < 0.7) { api.toast("Испугался и убрал телефон", 1400); endWitness(); } else { api.toast("Заорал ещё громче", 1400); if (wit) wit.t = 0.1; } } },
      { label: "Отпустить", fn: () => X.closeDialog() },
    ] });
  }

  // затеряться: в плотной толпе копы теряют тебя быстрее
  function hidden() {
    if (P.car) return false;
    return crowdNear(P.x, P.z, 6) >= 10;
  }

  function drawMap(c, mx, mz, S, now) {
    if (parade) {
      const R = parade.R;
      c.strokeStyle = "rgba(255,210,63,0.75)"; c.lineWidth = 3; c.beginPath();
      R.pts.forEach((p0, i) => (i ? c.lineTo(mx(p0[0]), mz(p0[1])) : c.moveTo(mx(p0[0]), mz(p0[1]))));
      c.stroke();
      const h = along(R, Math.max(0, parade.head - parade.len / 2));
      c.fillStyle = "#ffd23f"; c.beginPath(); c.arc(mx(h.x), mz(h.z), 6, 0, TAU); c.fill();
    }
    if (concert) {
      const r = 7 + Math.abs(Math.sin(now / 250)) * 3;
      c.fillStyle = "#ff3fa4"; c.beginPath(); c.arc(mx(concert.x), mz(concert.z), r, 0, TAU); c.fill();
    }
    c.fillStyle = "#b98cff";
    for (const g of gathers) c.fillRect(mx(g.x) - 3, mz(g.z) - 3, 6, 6);
    if (wit) { c.fillStyle = Math.floor(now / 200) % 2 ? "#ff4140" : "#fff"; c.beginPath(); c.arc(mx(wit.p.x), mz(wit.p.z), 5, 0, TAU); c.fill(); }
  }
  function hud() {
    const near = (x, z, r) => Math.hypot(x - P.x, z - P.z) < r;
    if (wit) return ["Свидетель звонит в 112", `Догони его и заткни, осталось ${Math.ceil(wit.t)} с`];
    if (concert && near(concert.x, concert.z, 120)) {
      const left = Math.max(0, Math.ceil((concert.len - concert.t) / 60));
      return [`Концерт: ${concert.artist}`, tray?.left ? `${TRAY[tray.kind].sell}: осталось ${tray.left} шт.` : `Лоток с водой сбоку, карманы в толпе${concert.played ? "" : ", сцена ждёт"}. Ещё ${left} мин`];
    }
    if (parade && parade.near < 80) return ["Парад на Тверской", tray?.left ? `${TRAY[tray.kind].sell}: осталось ${tray.left} шт.` : "Флажки у лотков, карманы у зевак. Пройди с колонной — заплатят"];
    if (tray?.left) return [`У тебя ${TRAY[tray.kind].name}`, `Осталось ${tray.left} шт. Подходи к людям`];
    return null;
  }

  return {
    redress, warm,
    update, drawMap, hud, hidden, crowdNear, afisha, witness, get wit() { return wit; },
    // для других модулей: свои люди в общей толпе
    ext: { alloc, release, firework, draw, setUmbrella: (v) => { umbrella = v; }, setMul: (f) => { mulFn = f; }, setBrand: (b) => { brand = b; }, densAt, isNight, along, buildRoute, makeStall, TRAY },
    get tray() { return tray; }, set tray(v) { tray = v; },
    get parade() { return parade; }, get concert() { return concert; }, get gathers() { return gathers; },
    count: () => people.length, get people() { return people; },
    // кто из толпы рядом: для выстрелов и паники
    list: (x, z, r) => people.filter((p) => !p.dead && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && (p.y || 0) < 0.5),
    scare: (x, z, r) => { for (const p of people) { const d = Math.hypot(p.x - x, p.z - z); if (p.dead || p.doll || d > r || (p.y || 0) > 0.5) continue; if (p.kind === "spot" || p.kind === "gather" || p.kind === "fan" || p.kind === "spect" || (p.kind === "fair" && !p.clerk && p.mode !== "skate")) p.kind = "amb"; p.mode = "flee"; p.t = 3 + Math.random() * 3; p.dir = Math.atan2(x - p.x, z - p.z) + (Math.random() - 0.5) * 0.7; p.pal = p.lead = null; } },
    release,
    _dbg: { NEAR, MOST, startParade, startConcert, spawnGather, endParade: () => parade && endParade(), endConcert: () => concert && endConcert(), people, get tray() { return tray; }, takeTray, sell, pickCrowd, firework, setParadeHead: (s) => { if (parade) parade.head = s; } },
  };
}
