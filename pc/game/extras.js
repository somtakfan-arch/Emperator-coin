// Мир вокруг: погода, Новый год, фанаты и матч, звезда у ЦУМа, знаменитости
// для папарацци, мотоцикл и самокат, новые работы (эвакуатор, курьер еды,
// охрана концерта, перекуп билетов) и стрим.

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pickR = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (n) => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ───────── погода ─────────
export const WEATHER = {
  clear: { name: "Ясно", cloud: 0, crowd: 1, grip: 1 },
  cloudy: { name: "Пасмурно", cloud: 0.45, crowd: 0.95, grip: 1 },
  rain: { name: "Дождь", cloud: 0.72, crowd: 0.5, grip: 0.8, rain: 1, fog: 0.75, umb: 0.6 },
  storm: { name: "Гроза", cloud: 0.88, crowd: 0.35, grip: 0.7, rain: 1.6, fog: 0.6, umb: 0.7, flash: true },
  snow: { name: "Снег", cloud: 0.55, crowd: 0.75, grip: 0.65, snow: 1, fog: 0.8 },
  blizzard: { name: "Метель", cloud: 0.8, crowd: 0.45, grip: 0.55, snow: 2, fog: 0.5, wind: 6 },
  hot: { name: "Жара", cloud: -0.1, crowd: 0.9, grip: 1 },
};
const SEASONS = {
  winter: [["clear", 3], ["cloudy", 3], ["snow", 4], ["blizzard", 1]],
  mid: [["clear", 4], ["cloudy", 3], ["rain", 3], ["storm", 1]],
  summer: [["clear", 5], ["hot", 2], ["cloudy", 2], ["rain", 2], ["storm", 1]],
};

const CELEBS = [
  { name: "Певица Сирена", fame: 3, look: { top: 0xe8609a, pants: 0xf2efe8, female: true, hair: 0xd9c08a } },
  { name: "Рэпер Кубик", fame: 2, look: { top: 0x16171b, pants: 0x16171b, female: false, hair: 0x1b1410 } },
  { name: "Актриса Вера Звонова", fame: 3, look: { top: 0xf2efe8, pants: 0x1c1d21, female: true, hair: 0x3a2516 } },
  { name: "Блогер Макс Лайк", fame: 1, look: { top: 0xff7a2f, pants: 0x3d4a6b, female: false, hair: 0xb98a4a } },
  { name: "Футболист Гоша Мяч", fame: 2, look: { top: 0x2a5fb0, pants: 0xf2efe8, female: false, hair: 0x6b4426 } },
  { name: "Ведущая Лана Эфир", fame: 2, look: { top: 0xc8352e, pants: 0x16171b, female: true, hair: 0x1b1410 } },
];
const TEAMS = [
  { name: "Таганские Волки", col: 0xc8352e, col2: 0xf2efe8 },
  { name: "Пресненские Медведи", col: 0x2a5fb0, col2: 0xf2efe8 },
  { name: "Замоскворецкие Тигры", col: 0xf2c230, col2: 0x16171b },
  { name: "Басманные Грачи", col: 0x2f8f4a, col2: 0xf2efe8 },
];
const FOOD = /кафе|пицц|бургер|шаурм|кофе|пекар|суши|ресторан|бар|рюмоч|столов|пельмен|чебур|блин|грузин|хинкал|лапш|вок|донер|гриль/i;

export function createExtras(X) {
  const { THREE, scene, G, P, C, api, fmt } = X;
  const K = () => X.crowd?.ext;
  const life = () => X.life;
  C.photos = C.photos || [];
  C.bikes = C.bikes || [];
  C.matchBets = C.matchBets || [];
  C.stream = C.stream || { best: 0, total: 0 };
  const hour = () => X.gameHour();
  const DAY_MIN = 24;
  const dayNo = () => Math.floor(((Date.now() + (C.clockShift || 0)) / 60000 + 10) / DAY_MIN);
  const dist = (a) => Math.hypot(a.x - P.x, a.z - P.z);
  const at = (lat, lon) => { const [x, z] = G.fromLatLon(lat, lon); return { x, z }; };

  // ═════════ погода ═════════
  function seasonKey() { const m = new Date().getMonth(); return m === 11 || m <= 2 ? "winter" : m >= 5 && m <= 7 ? "summer" : "mid"; }
  function weatherNow() {
    const forced = C.settings?.weather;
    if (forced && forced !== "auto" && WEATHER[forced]) return forced;
    const seg = Math.floor(Date.now() / (8 * 60000));
    const list = SEASONS[seasonKey()];
    const tot = list.reduce((a, [, w]) => a + w, 0);
    let r = hash(seg) * tot;
    for (const [k, w] of list) { r -= w; if (r <= 0) return k; }
    return list[0][0];
  }
  let wk = weatherNow(), wMix = 0; // плавный переход
  let W = WEATHER[wk];
  // осадки: отрезки дождя и точки снега вокруг героя
  const RAIN_N = 1400, SNOW_N = 2200, BOX = 36, TOP = 26;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_N * 6);
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0.45 }));
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(SNOW_N * 3);
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, opacity: 0.95, depthWrite: false }));
  snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const rainV = new Float32Array(RAIN_N), snowPh = new Float32Array(SNOW_N);
  for (let i = 0; i < RAIN_N; i++) { rainV[i] = rnd(18, 26); rainPos[i * 6] = rnd(-BOX, BOX); rainPos[i * 6 + 1] = rnd(0, TOP); rainPos[i * 6 + 2] = rnd(-BOX, BOX); }
  for (let i = 0; i < SNOW_N; i++) { snowPh[i] = rnd(0, TAU); snowPos[i * 3] = rnd(-BOX, BOX); snowPos[i * 3 + 1] = rnd(0, TOP); snowPos[i * 3 + 2] = rnd(-BOX, BOX); }
  let rx0 = 0, rz0 = 0; // центр, вокруг которого крутятся осадки
  function wrap(v, c) { const d = v - c; return d > BOX ? v - BOX * 2 : d < -BOX ? v + BOX * 2 : v; }
  let flashT = 0, flashCool = 8;
  function updWeather(dt, now) {
    const k = weatherNow();
    if (k !== wk) {
      wk = k; W = WEATHER[k];
      api.toast(k === "clear" ? "Распогодилось" : k === "rain" ? "Пошёл дождь" : k === "storm" ? "Гроза" : k === "snow" ? "Пошёл снег" : k === "blizzard" ? "Метель, дороги скользкие" : k === "hot" ? "Жара" : "Затянуло тучами", 1800);
      X.news?.(`Погода в Москве: ${W.name.toLowerCase()}`);
    }
    K()?.setMul(() => W.crowd * (newYear() && X.districtAt(P.x, P.z).id === "kremlin" ? 1.25 : 1));
    K()?.setUmbrella?.(W.umb || 0);
    const cx = P.x, cz = P.z;
    rx0 = cx; rz0 = cz;
    const wind = W.wind || 1.5;
    rain.visible = !!W.rain;
    if (W.rain) {
      const n = Math.floor(RAIN_N * Math.min(1, W.rain * 0.7));
      for (let i = 0; i < RAIN_N; i++) {
        const o = i * 6;
        if (i >= n) { rainPos[o + 1] = rainPos[o + 4] = -50; continue; }
        let x = rainPos[o], y = rainPos[o + 1] - rainV[i] * dt, z = rainPos[o + 2];
        x += wind * 0.3 * dt;
        if (y < 0) { y = TOP; x = cx + rnd(-BOX, BOX); z = cz + rnd(-BOX, BOX); }
        x = wrap(x, cx); z = wrap(z, cz);
        rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
        rainPos[o + 3] = x - wind * 0.03; rainPos[o + 4] = y + 0.75; rainPos[o + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    snow.visible = !!W.snow;
    if (W.snow) {
      const n = Math.floor(SNOW_N * Math.min(1, W.snow * 0.55));
      const t = now / 1000;
      for (let i = 0; i < SNOW_N; i++) {
        const o = i * 3;
        if (i >= n) { snowPos[o + 1] = -50; continue; }
        let x = snowPos[o] + (Math.sin(t + snowPh[i]) * 0.5 + wind * 0.4) * dt, y = snowPos[o + 1] - (1.1 + (i % 7) * 0.12) * dt * (W.snow > 1 ? 1.6 : 1), z = snowPos[o + 2] + Math.cos(t * 0.7 + snowPh[i]) * 0.4 * dt;
        if (y < 0) { y = TOP; x = cx + rnd(-BOX, BOX); z = cz + rnd(-BOX, BOX); }
        snowPos[o] = wrap(x, cx); snowPos[o + 1] = y; snowPos[o + 2] = wrap(z, cz);
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
    // молния
    if (W.flash) {
      flashCool -= dt;
      if (flashCool <= 0) { flashCool = rnd(6, 16); flashT = 0.18; setTimeout(() => api.sfx.tone?.(55, 1.2, "sawtooth", 0.12, -25), rndi(300, 1400)); }
    }
    flashT = Math.max(0, flashT - dt);
  }
  // свет: после того как город выставил время суток, затягиваем небо тучами
  const grey = new THREE.Color();
  function applyLight(art, fogFar) {
    const c = W.cloud;
    if (c > 0) {
      const bg = scene.background;
      const l = (bg.r * 0.3 + bg.g * 0.55 + bg.b * 0.15) * 0.85;
      grey.setRGB(l, l * 1.02, l * 1.06);
      bg.lerp(grey, c * 0.75); scene.fog.color.copy(bg);
      art.sun.intensity *= 1 - c * 0.7;
      art.hemi.intensity *= 1 - c * 0.15;
    } else if (c < 0) { art.sun.intensity *= 1.15; }
    if (flashT > 0) { art.hemi.intensity += 3; scene.background.offsetHSL(0, 0, 0.25); }
    if (fogFar) scene.fog.far = fogFar * (W.fog || 1);
  }
  const grip = () => W.grip;

  // ═════════ пробки в час пик ═════════
  function rush() { const h = hour(); return (h >= 8 && h < 10) || (h >= 18 && h < 20.5); }
  let rushSaid = false;
  function trafficWant(base, extra) {
    const r = rush();
    if (r && !rushSaid) { rushSaid = true; api.toast("Час пик: на больших улицах пробки. На мотоцикле проскочишь", 2200); }
    if (!r) rushSaid = false;
    return base + (r ? extra : Math.round(extra * 0.25));
  }
  const trafficMul = () => (rush() ? 0.55 : 1) * (W.grip < 0.8 ? 0.8 : 1);

  // ═════════ Новый год ═════════
  function newYear() { const d = new Date(), m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 15) || (m === 0 && day <= 14); }
  let ny = null;
  function buildTree(x, z) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 3, 8), new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 }));
    trunk.position.y = 1.5; g.add(trunk);
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5a32, roughness: 0.85 });
    for (let k = 0; k < 6; k++) {
      const r = 7 - k * 1.05, h = 6 - k * 0.45;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), green);
      cone.position.y = 3 + k * 3.3 + h / 2; cone.castShadow = true; g.add(cone);
    }
    // шары и гирлянда
    const N = 220;
    const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    const cols = [0xff3b3b, 0xffd23f, 0x3fd6ff, 0xff7af0, 0xffffff, 0x7bff8a];
    for (let i = 0; i < N; i++) {
      const y = rnd(3.5, 22), lvl = (y - 3) / 3.3, rr = Math.max(0.6, 7 - lvl * 1.05) * (1 - ((y - 3) % 3.3) / 6.2) * 0.95;
      const a = rnd(0, TAU);
      m4.makeTranslation(Math.cos(a) * rr, y, Math.sin(a) * rr); balls.setMatrixAt(i, m4);
      col.setHex(cols[i % cols.length]); balls.setColorAt(i, col);
    }
    g.add(balls);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    star.position.y = 24.4; g.add(star);
    const light = { color: new THREE.Color(0xffc870), intensity: 30, x, y: 12, z, dist: 50 }; X.moreLights.add(light); // светит общая лампа города
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, balls, star, light, cols };
  }
  function buildRink(x, z) {
    const g = new THREE.Group();
    const ice = new THREE.Mesh(new THREE.CircleGeometry(17, 40), new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.15, metalness: 0.1 }));
    ice.rotation.x = -Math.PI / 2; ice.position.y = 0.04; g.add(ice);
    const board = new THREE.Mesh(new THREE.TorusGeometry(17.2, 0.25, 6, 48), new THREE.MeshStandardMaterial({ color: 0xc8352e }));
    board.rotation.x = Math.PI / 2; board.position.y = 0.5; g.add(board);
    g.position.set(x, 0, z); scene.add(g);
    return g;
  }
  function startNY() {
    const T = at(55.7536, 37.6207), R = at(55.7548, 37.6216);
    ny = { tree: buildTree(T.x, T.z), rink: buildRink(R.x, R.z), rx: R.x, rz: R.z, skaters: [], deds: [], salute: 0, lastH: hour(), twinkle: 0 };
  }
  function updNY(dt, now) {
    if (!ny) { if (newYear()) startNY(); else return; }
    const near = Math.hypot(ny.rx - P.x, ny.rz - P.z);
    // мигание гирлянды
    ny.twinkle -= dt;
    if (ny.twinkle <= 0 && near < 500) {
      ny.twinkle = 0.45;
      const col = new THREE.Color(), b = ny.tree.balls;
      for (let i = 0; i < 40; i++) { const j = rndi(0, b.count - 1); col.setHex(Math.random() < 0.3 ? 0x333333 : pickR(ny.tree.cols)); b.setColorAt(j, col); }
      b.instanceColor.needsUpdate = true;
      ny.tree.star.rotation.y += 0.3;
    }
    // каток: люди кружат
    const k = K();
    if (k) {
      if (near < 220 && ny.skaters.length < 34) {
        for (let i = 0; i < 4 && ny.skaters.length < 34; i++) {
          const p = k.alloc({ kind: "skate" });
          if (!p) break;
          p.ang = rnd(0, TAU); p.rad = rnd(4, 15.5); p.w2 = rnd(0.25, 0.45) * (Math.random() < 0.85 ? 1 : -1); p.mode = "walk";
          ny.skaters.push(p);
        }
      } else if (near > 260 && ny.skaters.length) { for (const p of ny.skaters) k.release(p); ny.skaters = []; }
      for (const p of ny.skaters) {
        p.ang += (p.w2 * dt * 3.2) / Math.max(4, p.rad) * 2;
        p.x = ny.rx + Math.cos(p.ang) * p.rad; p.z = ny.rz + Math.sin(p.ang) * p.rad;
        p.dir = -p.ang + (p.w2 > 0 ? 0 : Math.PI);
        p.ph += dt * 2.2;
      }
      updDeds(dt, k);
    }
    // полночь: салют над Кремлём
    const h = hour();
    if (ny.lastH > 23 && h < 1) { ny.salute = 40; if (near < 1500) { api.toast("Полночь. Салют над Кремлём!", 2400); X.news?.("В полночь над Кремлём салют"); } }
    ny.lastH = h;
    if (ny.salute > 0) {
      ny.salute -= dt;
      if (near < 1500 && Math.random() < dt * 3) k?.firework(ny.tree.g.position.x + rnd(-60, 60), rnd(40, 75), ny.tree.g.position.z + rnd(-60, 60));
    }
  }
  // Деды Морозы: добрые дарят мелочь, ряженые воры тянут налик
  function updDeds(dt, k) {
    while (ny.deds.length < 6) {
      const p = k.alloc({ kind: "ded", look: { top: 0xc8352e, pants: 0xc8352e, hair: 0xf2efe8, shoes: 0x16171b, bald: false } });
      if (!p) break;
      p.thief = Math.random() < 0.35; p.gave = false; p.robbed = 0;
      if (!placeWalker(p, 20, 110)) { k.release(p); break; }
      ny.deds.push(p);
    }
    for (const p of ny.deds) {
      const d = dist(p);
      if (p.state === "run") {
        const dx = p.x - P.x, dz = p.z - P.z, l = Math.hypot(dx, dz) || 1;
        [p.x, p.z] = X.collide(p.x + (dx / l) * 5.2 * dt, p.z + (dz / l) * 5.2 * dt, 0.3, p);
        p.dir = Math.atan2(dx, dz) + Math.PI; p.ph += dt * 14; p.mode = "run";
        p.t -= dt;
        if (p.t <= 0 || d > 120) { api.toast("Ряженый Дед Мороз ушёл с твоими деньгами", 1800); p.state = null; p.robbed = 0; placeWalker(p, 60, 110); }
        continue;
      }
      if (d > 140) { placeWalker(p, 40, 110); continue; }
      walkStep(p, dt);
      // вор подходит вплотную и тянет налик
      if (p.thief && !P.car && d < 1.3 && C.cash > 200 && !p.robbed) {
        const v = Math.min(2000, Math.round(C.cash * 0.08));
        C.cash -= v; p.robbed = v; p.state = "run"; p.t = 30;
        api.sfx.hit(); api.toast(`Дед Мороз вытащил у тебя ${fmt(v)}! Догони`, 2200);
      }
    }
  }
  function placeWalker(p, r0, r1) {
    const sp = X.spotNear(P.x, P.z, r0, r1, X.walkRoad);
    if (!sp) return false;
    X.putOn(p, sp, Math.random() < 0.5 ? 1 : -1);
    p.off = rnd(-0.6, 0.8);
    const [x, z, hx, hz] = X.aim(p, side(sp.e) + p.off);
    p.x = x; p.z = z; p.dir = Math.atan2(-hx, -hz); p.mode = "walk";
    return true;
  }
  const side = (e) => (e.cl === 10 ? 0 : e.w / 2 + 1.9);
  function walkStep(p, dt, spd = 1.2) {
    X.stepAgent(p, spd * dt, X.walkRoad, false);
    const [x, z, hx, hz] = X.aim(p, side(p.e) + (p.off || 0));
    const k = Math.min(1, dt * 6);
    p.x += (x - p.x) * k; p.z += (z - p.z) * k;
    p.dir = Math.atan2(-hx, -hz); p.ph += dt * spd * 4.4; p.mode = "walk";
  }

  // ═════════ матч: фанаты идут колонной, ставки ═════════
  let fans = null;
  const matchDay = () => dayNo() % 2 === 0;
  function teamsOf(d = dayNo()) { const a = d % TEAMS.length, b = (a + 1 + (d >> 1) % (TEAMS.length - 1)) % TEAMS.length; return [TEAMS[a], TEAMS[b === a ? (a + 1) % TEAMS.length : b]]; }
  function startFans() {
    const k = K(); if (!k) return;
    const R = k.buildRoute([55.7356, 37.5937], [55.7270, 37.5797]);
    const [home] = teamsOf();
    fans = { R, head: 0, len: 0, ppl: [], cars: [], t: 0, chant: 0 };
    let back = 10;
    for (let r = 0; r < 16; r++) {
      for (let c = 0; c < 5; c++) {
        const p = k.alloc({ kind: "fan2", look: { top: (r + c) % 3 ? home.col : home.col2, pants: 0x17181b } });
        if (!p) break;
        p.back = back + rnd(-0.4, 0.4); p.lat = (c - 2) * 1.4 + rnd(-0.3, 0.3); p.mode = "march";
        if (c === 2 && r % 3 === 0) { p.prop = "flag"; p.propCol = home.col; }
        fans.ppl.push(p);
      }
      back += 1.7;
    }
    fans.len = back + 6;
    for (const off of [0, fans.len]) { const { g, lights } = X.buildCar(null, true); scene.add(g); fans.cars.push({ g, lights, back: off }); }
    X.news?.(`Фанаты «${home.name}» идут по Комсомольскому на матч`);
    api.toast(`Фанаты «${home.name}» идут на матч`, 2000);
  }
  function endFans() {
    if (!fans) return;
    for (const p of fans.ppl) if (!p.dead) K()?.release(p);
    for (const c of fans.cars) scene.remove(c.g);
    fans = null;
  }
  function updFans(dt, now) {
    const h = hour();
    if (matchDay() && h >= 15 && h < 16.8 && !fans && fansFired !== dayNo()) { fansFired = dayNo(); startFans(); }
    // итог матча в 19:00
    if (h >= 19 && h < 20 && settledDay !== dayNo()) { settledDay = dayNo(); if (matchDay()) settleMatch(); }
    if (!fans) return;
    const k = K(), R = fans.R;
    fans.head += 1.7 * dt;
    if (fans.head - fans.len > R.L) { endFans(); return; }
    fans.chant -= dt;
    const loud = fans.chant <= 0;
    if (loud) fans.chant = 6;
    for (const p of fans.ppl) {
      const s = fans.head - p.back;
      if (s < 0 || s > R.L) { p.y = -50; continue; }
      p.y = 0;
      const a = k.along(R, s);
      p.x = a.x - a.dz * p.lat; p.z = a.z + a.dx * p.lat; p.dir = Math.atan2(-a.dx, -a.dz);
      p.ph = now * 0.0065 + p.lat;
      if (loud) p.mode = Math.random() < 0.5 ? "cheer" : "march";
    }
    if (loud && Math.hypot(k.along(R, fans.head - fans.len / 2).x - P.x, k.along(R, fans.head - fans.len / 2).z - P.z) < 120) {
      [392, 392, 523, 392].forEach((f, i) => api.sfx.tone?.(f, 0.2, "square", 0.03, 0, i * 0.25));
    }
    for (const c of fans.cars) {
      const a = k.along(R, fans.head - c.back);
      c.g.position.set(a.x, 0, a.z); c.g.rotation.y = Math.atan2(-a.dx, -a.dz);
      const on = Math.floor(now / 220) % 2;
      if (c.lights) { c.lights[0].emissiveIntensity = on ? 3 : 0.2; c.lights[1].emissiveIntensity = on ? 0.2 : 3; }
    }
  }
  let fansFired = -1, settledDay = -1;
  function betMatch(pick, amt) {
    if (!matchDay()) { api.toast("Сегодня матча нет", 1400); return false; }
    if (hour() >= 17) { api.toast("Матч уже начался, ставки закрыты", 1400); return false; }
    if (!X.pay(amt)) return false;
    C.matchBets.push({ day: dayNo(), pick, amt, odds: ODDS[pick] });
    api.persist(); api.sfx.coin();
    return true;
  }
  const ODDS = { home: 1.9, draw: 3.4, away: 2.1 };
  function settleMatch() {
    const d = dayNo();
    const r = Math.random(), res = r < 0.42 ? "home" : r < 0.67 ? "draw" : "away";
    const [h, a] = teamsOf(d);
    const g1 = res === "home" ? rndi(1, 4) : res === "draw" ? rndi(0, 2) : rndi(0, 2), g2 = res === "away" ? g1 + rndi(1, 2) : res === "draw" ? g1 : Math.max(0, g1 - rndi(1, g1 || 1));
    const score = `${h.name} ${res === "away" ? Math.min(g1, g2 - 1) : g1}:${g2} ${a.name}`;
    X.news?.(`Футбол: ${score}`);
    let won = 0, lost = 0;
    for (const b of C.matchBets.filter((b) => b.day === d)) { if (b.pick === res) won += Math.round(b.amt * b.odds); else lost += b.amt; }
    C.matchBets = C.matchBets.filter((b) => b.day > d);
    if (won) { C.cash += won; api.sfx.big(); X.say("Матч закончился", `${score}. Ставка сыграла: +${fmt(won)}`); }
    else if (lost) X.say("Матч закончился", `${score}. Ставка ${fmt(lost)} сгорела`);
    api.persist();
  }
  function matchInfo() {
    const [h, a] = teamsOf();
    return { on: matchDay(), home: h.name, away: a.name, open: matchDay() && hour() < 17, odds: ODDS, mine: C.matchBets.filter((b) => b.day === dayNo()), fans: !!fans,
      x: fans ? K().along(fans.R, Math.max(0, fans.head - fans.len / 2)).x : at(55.7356, 37.5937).x, z: fans ? K().along(fans.R, Math.max(0, fans.head - fans.len / 2)).z : at(55.7356, 37.5937).z };
  }

  // ═════════ звезда у ЦУМа ═════════
  let star = null, starFired = -1;
  function startStar() {
    const k = K(); if (!k) return;
    const c0 = at(55.7605, 37.6206);
    const ne = G.nearestEdge(c0.x, c0.z, X.curbRoad || X.carRoad, 120);
    const e = ne ? G.along(ne.e, ne.s) : { x: c0.x, z: c0.z, dx: 1, dz: 0 };
    const off = ne ? ne.e.w / 2 - 1.1 : 0;
    const cx = e.x - e.dz * off, cz = e.z + e.dx * off;
    const { g } = X.buildCar("#16171b", false, "gelik");
    g.position.set(cx, 0, cz); g.rotation.y = Math.atan2(-e.dx, -e.dz); scene.add(g);
    const C2 = pickR(CELEBS.filter((c) => c.fame >= 2));
    const rig = X.people({ top: "#f4f1ea", pants: "#e8609a", female: C2.look.female, look: "coat", glasses: "shades" });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.14), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.3 }));
    bag.position.set(0.36, 0.25, 0.05); rig.torso.add(bag);
    scene.add(rig.root);
    const sx = cx - e.dz * 2.6, sz = cz + e.dx * 2.6;
    star = { who: C2, rig, car: g, x: sx, z: sz, dir: Math.atan2(e.dz, -e.dx), t: 140, guards: [], ppl: [], shot: false, robbed: false };
    for (let j = 0; j < 2; j++) {
      const p = k.alloc({ kind: "guard", look: { top: 0x16171b, pants: 0x16171b, hair: 0x1b1410 } });
      if (!p) break;
      p.w = 1.22; p.h = 1.07; p.x = sx + (j ? 1 : -1) * 1.1; p.z = sz + 0.6; p.dir = star.dir; p.mode = "stand";
      star.guards.push(p);
    }
    for (let j = 0; j < 40; j++) {
      const p = k.alloc({ kind: "starfan" });
      if (!p) break;
      const a = rnd(-Math.PI * 0.9, Math.PI * 0.9) + star.dir + Math.PI, r = rnd(3.2, 8);
      let x = sx + Math.sin(a) * r, z = sz + Math.cos(a) * r;
      if (G.buildingAt(x, z, 0.2)) { x = sx + Math.sin(a) * 2.6; z = sz + Math.cos(a) * 2.6; }
      p.x = x; p.z = z; p.dir = Math.atan2(x - sx, z - sz) + Math.PI; p.dir = Math.atan2(sx - x, sz - z) + Math.PI;
      p.mode = pickR(["phone", "cheer", "clap", "phone"]); p.prop = Math.random() < 0.5 ? "light" : null;
      star.ppl.push(p);
    }
    X.news?.(`${C2.name} приехала в ЦУМ, у входа толпа`);
    api.toast(`У ЦУМа ${C2.name}! Толпа фанатов`, 2200);
  }
  function endStar() {
    if (!star) return;
    scene.remove(star.rig.root); scene.remove(star.car);
    for (const p of [...star.guards, ...star.ppl]) if (!p.dead) K()?.release(p);
    star = null;
  }
  function updStar(dt, near) {
    const h = hour();
    if (h >= 14.5 && h < 15.5 && !star && starFired !== dayNo()) { starFired = dayNo(); startStar(); }
    if (!star) return;
    star.t -= dt;
    if (star.t <= 0) { endStar(); return; }
    star.rig.root.position.set(star.x, 0, star.z); star.rig.root.rotation.y = star.dir;
    X.pose(star.rig, 0, false, false, 0, 0);
    star.rig.arms[1].rotation.x = -1.2 + Math.sin(performance.now() * 0.004) * 0.2; // машет
    const d = dist(star);
    if (P.car) return;
    if (!star.robbed && d < 1.8) near(d - 0.4, { label: "Вырвать сумку", fn: () => X.mash({
      title: "Сумка звезды", text: "Охрана уже тянется к тебе. Долби «Бей».", quit: "Отойти",
      onWin: () => {
        star.robbed = true;
        const v = rndi(18000, 35000), goods = rndi(1500, 3000);
        C.cash += v; C.goods += goods; api.persist();
        X.addHeat(3.5); X.alertCops(80); X.sendCars(2);
        api.sfx.big(); life()?.gainXp(200);
        X.news?.(`У ЦУМа у ${star.who.name} вырвали сумку. Полиция ищет`);
        X.say("Сумка твоя", `Внутри ${fmt(v)} налом и украшения на ${fmt(goods)}. Вся Москва уже смотрит видео. Беги`);
        star.t = Math.min(star.t, 8);
      },
      onFail: () => { X.addHeat(1.5); api.toast("Охрана откинула тебя от звезды", 1600); },
    }) });
    else if (!star.shot && d < 14) near(d, { label: `Сфоткать: ${star.who.name}`, fn: () => { star.shot = true; takePhoto(star.who, 5000); } });
  }

  // ═════════ знаменитости на Патриках, Арбате и в Сити ═════════
  const celebs = [];
  let celebT = 5;
  function updCelebs(dt, near) {
    const k = K(); if (!k) return;
    const D = X.districtAt(P.x, P.z);
    celebT -= dt;
    const hot = ["patriki", "arbat", "city", "tverskaya", "yakimanka"].includes(D.id);
    if (celebT <= 0 && hot && celebs.length < 2) {
      celebT = rnd(25, 50);
      const who = pickR(CELEBS.filter((c) => !celebs.some((o) => o.who === c)));
      const p = k.alloc({ kind: "celeb", look: { ...who.look } });
      if (p) {
        if (!placeWalker(p, 30, 110)) k.release(p);
        else {
          const g = k.alloc({ kind: "guard", look: { top: 0x16171b, pants: 0x16171b, hair: 0x1b1410 } });
          if (g) { g.w = 1.2; g.h = 1.06; }
          celebs.push({ who, p, g, shotAt: 0 });
        }
      }
    }
    for (let i = celebs.length - 1; i >= 0; i--) {
      const c = celebs[i];
      const d = dist(c.p);
      if (d > 180 || c.p.dead) { k.release(c.p); if (c.g) k.release(c.g); celebs.splice(i, 1); continue; }
      walkStep(c.p, dt, 0.9);
      if (c.g) {
        const bx = c.p.x + Math.sin(c.p.dir) * 1.5, bz = c.p.z + Math.cos(c.p.dir) * 1.5;
        c.g.x += (bx - c.g.x) * Math.min(1, dt * 3); c.g.z += (bz - c.g.z) * Math.min(1, dt * 3);
        c.g.dir = c.p.dir; c.g.ph += dt * 4; c.g.mode = "walk";
      }
      if (!P.car && d < 14 && Date.now() - c.shotAt > 240000) near(d + 0.2, { label: `Сфоткать: ${c.who.name}`, fn: () => { c.shotAt = Date.now(); takePhoto(c.who, c.who.fame * rndi(700, 1100)); } });
    }
  }
  function takePhoto(who, v) {
    C.photos.push({ who: who.name, v, at: Date.now() });
    if (C.photos.length > 20) C.photos.shift();
    api.sfx.tone?.(1800, 0.05, "square", 0.05); api.sfx.tone?.(1200, 0.08, "square", 0.04, 0, 0.06);
    api.toast(`Снимок: ${who.name}. Продай в телефоне, в «Работе», пока свежий`, 2200);
    life()?.skillXp?.("stealth", 4);
    onEvent("photo");
    api.persist();
  }
  const photoPrice = (ph) => { const age = (Date.now() - ph.at) / 60000; return Math.round(ph.v * (age < 5 ? 1 : Math.max(0.35, 1 - (age - 5) / 40))); };
  function sellPhotos() {
    if (!C.photos.length) return 0;
    const sum = C.photos.reduce((a, ph) => a + photoPrice(ph), 0);
    C.photos = []; C.cash += sum; api.persist(); api.sfx.big();
    X.news?.("Жёлтая пресса купила свежие снимки звёзд");
    return sum;
  }

  // ═════════ мотоцикл и самокат ═════════
  const BIKE = { moto: { name: "Мотоцикл", price: 35000, speed: 21, lvl: 2 }, scooter: { name: "Самокат", price: 30, speed: 7.5 } };
  function rider(standing) {
    const r = X.people(X.outfit ? { ...X.outfit() } : {});
    X.pose(r, 0, false, false, 0, 0);
    if (!standing) {
      r.legs.forEach((l, i) => { l.rotation.x = -1.35; l.rotation.z = (i ? -1 : 1) * 0.12; });
      r.knees.forEach((k) => { k.rotation.x = 1.5; });
      r.torso.rotation.x = 0.35;
      r.arms.forEach((a, i) => { a.rotation.x = -1.1; a.rotation.z = (i ? 1 : -1) * 0.15; });
      r.elbows.forEach((e) => { e.rotation.x = 0.4; });
      r.root.position.set(0, -0.05, 0.15);
    } else {
      r.arms.forEach((a) => { a.rotation.x = -0.9; });
      r.elbows.forEach((e) => { e.rotation.x = 0.4; });
      r.root.position.set(0, 0.16, 0.05);
    }
    return r;
  }
  function buildBike(kind) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.6 }), chrome = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.85, roughness: 0.25 });
    if (kind === "moto") {
      const paint = new THREE.MeshStandardMaterial({ color: C.bikeColor || 0xc8352e, metalness: 0.3, roughness: 0.35 });
      for (const z of [-0.72, 0.72]) {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.09, 8, 20), dark); w.rotation.y = Math.PI / 2; w.position.set(0, 0.4, z); g.add(w);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12), chrome); rim.rotation.z = Math.PI / 2; rim.position.set(0, 0.4, z); g.add(rim);
      }
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 1.1), dark); frame.position.set(0, 0.62, 0); frame.rotation.x = 0.1; g.add(frame);
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), paint); tank.scale.set(0.85, 0.65, 1.3); tank.position.set(0, 0.9, -0.22); g.add(tank);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.62), dark); seat.position.set(0, 0.88, 0.32); g.add(seat);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), paint); tail.position.set(0, 0.84, 0.72); tail.rotation.x = -0.3; g.add(tail);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6), chrome); fork.position.set(0, 0.72, -0.62); fork.rotation.x = -0.35; g.add(fork);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), chrome); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.08, -0.5); g.add(bar);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 1.5 })); lamp.position.set(0, 0.95, -0.78); g.add(lamp);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 8), chrome); pipe.rotation.x = Math.PI / 2; pipe.position.set(0.17, 0.42, 0.35); g.add(pipe);
      const r = rider(false); r.root.position.y += 0.18; r.root.position.z += 0.18; g.add(r.root);
    } else {
      const lime = new THREE.MeshStandardMaterial({ color: 0x9fe04a, roughness: 0.5 });
      for (const z of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(0, 0.11, z); g.add(w); }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.78), lime); deck.position.set(0, 0.16, 0); g.add(deck);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 6), dark); stem.position.set(0, 0.68, -0.43); stem.rotation.x = -0.12; g.add(stem);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), dark); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.18, -0.49); g.add(bar);
      const r = rider(true); g.add(r.root);
    }
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    scene.add(g);
    return g;
  }
  function rideBike(kind) {
    const B = BIKE[kind];
    if (P.car) { if (P.car.bike) X.exitCar(false); else { api.toast("Сначала выйди из тачки", 1200); return false; } }
    if (X.busy?.() && !(jobS?.kind === "food")) { api.toast("Ты занят", 1200); return false; }
    if (kind === "moto" && !C.bikes.includes("moto")) { api.toast("Сначала купи мотоцикл", 1400); return false; }
    if (kind === "scooter") { if (C.cash < B.price) { api.toast("Нужно 30 налом", 1200); return false; } C.cash -= B.price; }
    const g = buildBike(kind);
    X.enterCar({ g, own: true, bike: kind, speed: B.speed, open: true, x: P.x, z: P.z, dir: P.dir });
    api.toast(kind === "moto" ? "Мотоцикл подан. В пробках проскакиваешь между машин" : "Самокат взял. Езжай по тротуарам и дворам", 1800);
    return true;
  }
  function buyMoto() {
    if (C.bikes.includes("moto")) return true;
    if ((life()?.level() || 1) < BIKE.moto.lvl) { api.toast("Мотоцикл со 2 уровня", 1400); return false; }
    if (!X.pay(BIKE.moto.price)) return false;
    C.bikes.push("moto"); api.persist(); api.sfx.big();
    api.toast("Мотоцикл твой. Подать можно из телефона, в «Тачках»", 2200);
    return true;
  }
  let lastDir = 0;
  function leanBike(dt) {
    if (!P.car?.bike) return;
    let d = P.dir - lastDir; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    lastDir = P.dir;
    const want = clamp(-d / Math.max(dt, 1e-3) * 0.08 * Math.min(1, (P.speed || 0) / 8), -0.45, 0.45);
    P.car.lean = (P.car.lean || 0) + (want - (P.car.lean || 0)) * Math.min(1, dt * 6);
    P.car.g.rotation.z = P.car.lean;
  }

  // ═════════ работы ═════════
  let jobS = null; // { kind, ... }
  const jobBusy = () => !!jobS;
  function endJob(msg) {
    if (!jobS) return;
    const j = jobS;
    if (j.kind === "tow") { if (j.load) { j.load.g.visible = true; X.placeCar?.(j.load); } if (P.car?.tow) X.exitCar(false); }
    if (j.kind === "guard") for (const p of j.thieves || []) { if (!p.dead) { p.cthief = false; p.top = p.top0; K()?.paint?.(p); } }
    jobS = null;
    if (msg) api.toast(msg, 2200);
    api.persist();
  }
  // эвакуатор: грузишь неправильно стоящие тачки и везёшь на штрафстоянку
  function startTow() {
    if (jobS) { api.toast("Ты уже на работе", 1200); return; }
    if (P.car) X.exitCar(!P.car.own);
    const { g } = X.buildCar("#ff7a2f", false, "pickup");
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.22), new THREE.MeshStandardMaterial({ color: 0x664400, emissive: 0xffaa00, emissiveIntensity: 0 }));
    beacon.position.set(0, 2.0, -0.6); g.add(beacon);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.36), new THREE.MeshBasicMaterial({ map: X.labelTex("Эвакуатор", "#ff7a2f"), side: THREE.DoubleSide }));
    sign.position.set(0, 1.55, 2.64); g.add(sign);
    X.enterCar({ g, own: true, tow: true, speed: 13, open: true, x: P.x, z: P.z, dir: P.dir });
    jobS = { kind: "tow", beacon, target: null, load: null, done: 0, earned: 0, bed: null };
    pickTow();
    api.toast("Смена на эвакуаторе. Цель отмечена: грузи тачку и вези на штрафстоянку", 2400);
  }
  function pickTow() {
    const list = (X.cars || []).filter((c) => c.g.visible && !c.open && dist(c) > 40 && dist(c) < 450);
    jobS.target = list.sort(() => Math.random() - 0.5)[0] || null;
    if (!jobS.target) api.toast("Рядом нет нарушителей, покатайся", 1400);
  }
  function updTow(dt, near) {
    const j = jobS;
    if (!P.car?.tow) { endJob(`Смена окончена: ${j.done} тачек, ${fmt(j.earned)}`); return; }
    j.beacon.material.emissiveIntensity = Math.floor(performance.now() / 300) % 2 ? 3 : 0.3;
    if (!j.load) {
      if (!j.target || !j.target.g.visible) { pickTow(); return; }
      const d = dist(j.target);
      if (d < 6 && (P.speed || 0) < 2) near(d, { label: "Погрузить тачку", fn: () => {
        const c = j.target;
        c.g.visible = false; j.load = c; j.target = null;
        const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 3.6), new THREE.MeshStandardMaterial({ color: c.color || "#8a8f9a", roughness: 0.4, metalness: 0.3 }));
        bed.position.set(0, 1.55, 1.0); P.car.g.add(bed); j.bed = bed;
        api.sfx.coin(); api.toast("Тачка на платформе. Вези на штрафстоянку", 1800);
      } });
    } else {
      const st = X.nearest((m) => m.kind === "station");
      j.to = st;
      if (st && dist(st) < 9) near(dist(st), { label: "Сдать на штрафстоянку", fn: () => {
        const pay = 450, find = Math.random() < 0.25 ? rndi(100, 400) : 0;
        C.cash += pay; C.goods += find; j.done++; j.earned += pay;
        if (j.bed) { P.car.g.remove(j.bed); j.bed = null; }
        X.placeCar?.(j.load); j.load.g.visible = true; j.load = null;
        api.sfx.big(); api.toast(`Сдал, +${pay}` + (find ? `. В багажнике было добро на ${find}, забрал в хабар` : ""), 2000);
        onEvent("job"); X.rep?.(3); pickTow(); api.persist();
      } });
    }
  }
  // курьер еды: самокат, кафе → адрес, чаевые за скорость
  function startFood() {
    if (jobS) { api.toast("Ты уже на работе", 1200); return; }
    const cafes = X.ALLBIZ.filter((b) => FOOD.test(b.name)).map((b) => X.markerOf(b.id)).filter(Boolean);
    if (!cafes.length) { api.toast("Кафе рядом нет", 1200); return; }
    if (!P.car?.bike) { if (C.cash < 30) C.cash = 30; rideBike("scooter"); }
    jobS = { kind: "food", cafes, done: 0, earned: 0 };
    nextFood();
  }
  function nextFood() {
    const j = jobS;
    const from = j.cafes.filter((m) => dist(m) < 600).sort((a, b) => dist(a) - dist(b))[rndi(0, 3)] || j.cafes.sort((a, b) => dist(a) - dist(b))[0];
    const sp = X.spotNear(from.x, from.z, 220, 650, X.walkRoad);
    if (!sp) { endJob("Заказов нет"); return; }
    const p = G.along(sp.e, sp.s);
    const L = Math.hypot(p.x - from.x, p.z - from.z);
    j.from = from; j.to = { x: p.x, z: p.z, name: G.addrOf(G.buildingAt(p.x, p.z, 25)) || "клиент" }; j.stage = "pick";
    j.pay = Math.round(110 + L * 0.3); j.left = L / 5.5 + 30; j.max = j.left;
    api.toast(`Заказ: забери в «${from.ref?.name || "кафе"}»`, 1800);
  }
  function updFood(dt, near) {
    const j = jobS;
    if (j.stage === "pick") {
      const d = dist(j.from);
      if (d < 6) near(d, { label: "Забрать заказ", fn: () => { j.stage = "go"; api.sfx.coin(); api.toast(`Вези: ${j.to.name}. ${Math.round(j.left)} с`, 1800); } });
      return;
    }
    j.left -= dt;
    const d = dist(j.to);
    if (d < 6) near(d, { label: "Отдать заказ", fn: () => {
      const tip = j.left > j.max * 0.3 ? rndi(50, 160) : j.left > 0 ? rndi(0, 40) : 0;
      const pay = j.left > 0 ? j.pay : Math.round(j.pay * 0.4);
      C.cash += pay + tip; j.done++; j.earned += pay + tip;
      api.sfx.big(); api.toast(j.left > 0 ? `Доставлено, +${pay}${tip ? `, чаевые ${tip}` : ""}` : `Остыло. Заплатили ${pay}`, 1800);
      onEvent("job"); X.rep?.(2); api.persist();
      nextFood();
    } });
  }
  // охрана концерта: в толпе четыре карманника в оранжевом
  function startGuard() {
    const c = X.crowd?.concert;
    if (!c || Math.hypot(c.x - P.x, c.z - P.z) > 250) { api.toast("Охрана нужна на концерте. Сейчас концерта рядом нет", 1600); return; }
    if (jobS) { api.toast("Ты уже на работе", 1200); return; }
    const pool = c.ppl.filter((p) => !p.dead).sort(() => Math.random() - 0.5).slice(0, 4);
    for (const p of pool) { p.top0 = p.top; p.top = 0xff7a1a; p.cthief = true; p.mode = "walk"; K()?.paint?.(p); }
    jobS = { kind: "guard", thieves: pool, left: 150, caught: 0, earned: 0, c };
    api.toast("Ты в охране. Карманники в оранжевом, на карте оранжевые точки", 2400);
  }
  function updGuardJob(dt, near) {
    const j = jobS;
    j.left -= dt;
    if (j.left <= 0 || !X.crowd?.concert) { endJob(`Смена охраны: поймал ${j.caught}, заработал ${fmt(j.earned)}`); return; }
    for (const p of j.thieves) {
      if (!p.cthief || p.dead) continue;
      // бродят по толпе
      p.wt = (p.wt || 0) - dt;
      if (p.wt <= 0) { p.wt = rnd(2, 5); p.wa = rnd(0, TAU); }
      const nx = p.x + Math.sin(p.wa) * dt * 1.1, nz = p.z + Math.cos(p.wa) * dt * 1.1;
      if (Math.hypot(nx - j.c.x, nz - j.c.z) < 60) { p.x = nx; p.z = nz; }
      p.dir = p.wa + Math.PI; p.ph += dt * 4; p.mode = "walk";
      const d = dist(p);
      if (d < 1.6 && !P.car) near(d - 0.3, { label: "Скрутить карманника", fn: () => {
        p.cthief = false; p.top = p.top0; K()?.paint?.(p); p.mode = "stand";
        j.caught++; const v = 350 + (j.caught === 4 ? 600 : 0); C.cash += v; j.earned += v;
        api.sfx.big(); api.toast(j.caught === 4 ? `Всех четверых! +${v} с премией` : `Скрутил, +350. Осталось ${4 - j.caught}`, 1800);
        onEvent("job"); X.rep?.(4);
        if (j.caught === 4) endJob(`Смена охраны: +${fmt(j.earned)}`);
      } });
    }
  }
  // перекуп билетов: берёшь пачку днём, продаёшь у входа на концерт
  function setupTickets() {
    const k = K(); if (!k) return;
    if (!k.TRAY.tickets) k.TRAY.tickets = {
      name: "пачка билетов", n: 10, cost: 3000, price: [900, 1800], sell: "Продать билет", item: "билет", heat: 0.25,
      only: () => { const c = X.crowd?.concert, V = X.crowd?.afisha?.()[1]; const tx = c ? c.x : V?.x, tz = c ? c.z : V?.z; return tx != null && Math.hypot(tx - P.x, tz - P.z) < 170; },
      onlyMsg: "Билеты берут только у площадки концерта",
    };
  }
  function buyTickets() {
    setupTickets();
    const k = K(), cr = X.crowd;
    if (cr.tray?.left) { api.toast("Сначала распродай то, что есть", 1400); return false; }
    if (C.cash < 3000) { api.toast("Нужно 3 000 налом", 1400); return false; }
    C.cash -= 3000; cr.tray = { kind: "tickets", left: 10 }; api.persist(); api.sfx.coin();
    api.toast("10 билетов по 300. Продавай у площадки концерта по 900–1 800. Копы не любят перекупов", 2600);
    return true;
  }

  // ═════════ стрим ═════════
  let stream = null; // { viewers, earned, t, don }
  function startStream() {
    if (stream) return;
    stream = { viewers: 15 + Math.round((C.stream.best || 0) * 0.05), earned: 0, t: 0, don: rnd(5, 9), peak: 0 };
    api.toast("Стрим пошёл. Зрители любят погони, гонки, концерты и движ", 2200);
  }
  function stopStream() {
    if (!stream) return 0;
    const e = stream.earned;
    C.stream.best = Math.max(C.stream.best || 0, stream.peak); C.stream.total = (C.stream.total || 0) + e;
    stream = null; api.persist();
    return e;
  }
  const HYPE = { pickpocket: 25, chop: 40, fight: 60, perform: 150, photo: 40, job: 10, story: 120, race: 200, heist: 400, mansion: 80, metro: 5 };
  function onEvent(ev) {
    if (stream && HYPE[ev]) stream.viewers += HYPE[ev] * rnd(0.7, 1.3);
  }
  const NICKS = ["kotik228", "Ваня_Тверь", "moskva_vibe", "Лёха", "dasha.pink", "drift_king", "Батя", "anon", "Сосед", "крипто_вася", "Марго", "Толик"];
  function updStream(dt) {
    if (!stream) return;
    const s = stream;
    s.t += dt;
    let hype = 0;
    if (X.heat() >= 2) hype += 4;
    if (life()?.race) hype += 5;
    const c = X.crowd?.concert, pr = X.crowd?.parade;
    if (c && Math.hypot(c.x - P.x, c.z - P.z) < 90) hype += 2.5;
    if (pr && pr.near < 60) hype += 1.5;
    if (star && dist(star) < 30) hype += 3;
    if (P.car && (P.speed || 0) > 15) hype += 1;
    const base = 15 + Math.min(300, (C.stream.best || 0) * 0.05);
    s.viewers += hype * dt * 3 + (base - s.viewers) * dt * 0.02;
    s.viewers = Math.max(3, s.viewers);
    s.peak = Math.max(s.peak, s.viewers);
    s.don -= dt;
    if (s.don <= 0) {
      s.don = rnd(6, 12);
      if (Math.random() < Math.min(0.92, s.viewers / 220)) {
        const v = Math.round(rnd(30, 200) * Math.max(0.5, s.viewers / 120));
        C.cash += v; s.earned += v;
        api.sfx.coin(); api.toast(`Донат от ${pickR(NICKS)}: +${fmt(v)}`, 1300);
      }
    }
  }

  // ═════════ кадр ═════════
  function update(dt, near, now) {
    updWeather(dt, now);
    updNY(dt, now);
    updFans(dt, now);
    updStar(dt, near);
    updCelebs(dt, near);
    updStream(dt);
    leanBike(dt);
    if (jobS?.kind === "tow") updTow(dt, near);
    else if (jobS?.kind === "food") updFood(dt, near);
    else if (jobS?.kind === "guard") updGuardJob(dt, near);
    // самокат у метро
    if (!P.car && !jobS) {
      const m = X.nearest((mk) => mk.kind === "metro");
      if (m && dist(m) < 7) near(dist(m) + 0.5, { label: "Самокат за 30", fn: () => rideBike("scooter") });
    }
    // ряженые деды: сорвать бороду
    if (ny && !P.car) for (const p of ny.deds) if (p.state === "run" && dist(p) < 1.6) near(dist(p) - 0.3, { label: "Сорвать бороду", fn: () => {
      const back = p.robbed + 500; C.cash += back; p.state = null; p.robbed = 0; p.thief = false;
      api.sfx.big(); api.toast(`Сорвал бороду, а под ней пацан с Таганки. Вернул своё и ещё 500: +${fmt(back)}`, 2200); placeWalker(p, 60, 110);
    } });
    else if (ny && !P.car) for (const p of ny.deds) if (!p.thief && !p.gave && dist(p) < 1.8) near(dist(p), { label: "Взять подарок у Деда Мороза", fn: () => {
      p.gave = true;
      if (Math.random() < 0.5) { const it = pickR(["energy", "cap", "smoke"]); X.addItem?.(it); api.toast("В мешке нашлось кое-что для тебя. Смотри в сумке", 1800); }
      else { const v = rndi(100, 400); C.cash += v; api.toast(`Дед Мороз дал конверт: +${v}`, 1600); }
      api.sfx.coin();
    } });
  }
  function drawMap(c, mx, mz, S, now) {
    if (fans) { const k = K(); const h = k.along(fans.R, Math.max(0, fans.head - fans.len / 2)); c.fillStyle = "#ff4140"; c.beginPath(); c.arc(mx(h.x), mz(h.z), 6, 0, TAU); c.fill(); }
    if (star) { c.fillStyle = "#ffd23f"; c.save(); c.translate(mx(star.x), mz(star.z)); c.rotate(now / 600); c.fillRect(-6, -6, 12, 12); c.restore(); }
    c.fillStyle = "#ffd23f"; for (const cb of celebs) c.fillRect(mx(cb.p.x) - 3, mz(cb.p.z) - 3, 6, 6);
    if (ny) { c.fillStyle = "#3fd66a"; c.beginPath(); c.arc(mx(ny.tree.g.position.x), mz(ny.tree.g.position.z), 6, 0, TAU); c.fill(); for (const p of ny.deds) if (p.state === "run") { c.fillStyle = "#ffcc00"; c.fillRect(mx(p.x) - 4, mz(p.z) - 4, 8, 8); } }
    if (jobS?.kind === "guard") { c.fillStyle = "#ff7a1a"; for (const p of jobS.thieves) if (p.cthief) c.fillRect(mx(p.x) - 3, mz(p.z) - 3, 6, 6); }
  }
  function target() {
    const j = jobS;
    if (!j) return null;
    if (j.kind === "tow") return j.load ? j.to : j.target;
    if (j.kind === "food") return j.stage === "pick" ? j.from : j.to;
    return null;
  }
  function hud() {
    const j = jobS;
    if (j?.kind === "tow") return [j.load ? "Эвакуатор: вези на штрафстоянку" : "Эвакуатор: погрузи нарушителя", `Сдано ${j.done}, заработал ${fmt(j.earned)}. Выйдешь из машины — смена закончится`];
    if (j?.kind === "food") return [j.stage === "pick" ? `Курьер: забери в «${j.from.ref?.name || "кафе"}»` : `Курьер: вези, ${j.to.name}`, j.stage === "pick" ? `Доставлено ${j.done}, заработал ${fmt(j.earned)}` : `Осталось ${Math.max(0, Math.ceil(j.left))} с, заплатят ${fmt(j.pay)}`];
    if (j?.kind === "guard") return ["Охрана концерта", `Карманников осталось ${4 - j.caught}. Смена ${Math.ceil(j.left)} с`];
    if (ny) for (const p of ny.deds) if (p.state === "run") return ["Ряженый Дед Мороз с твоими деньгами", `Догони и сорви бороду, ${Math.ceil(p.t)} с`];
    if (star && dist(star) < 120) return [`У ЦУМа ${star.who.name}`, "Сфоткай звезду для жёлтой прессы или рискни вырвать сумку"];
    if (stream) return [`Стрим: ${Math.round(stream.viewers)} зрителей`, `Донатов ${fmt(stream.earned)}. Движ поднимает зрителей`];
    return null;
  }

  return {
    update, applyLight, drawMap, hud, target, onEvent, grip, trafficWant, trafficMul, rush, newYear,
    get weather() { return { key: wk, ...W }; }, WEATHER,
    rideBike, buyMoto, BIKE,
    startTow, startFood, startGuard, buyTickets, endJob, jobBusy, get job() { return jobS; },
    startStream, stopStream, get stream() { return stream; },
    photoPrice, sellPhotos, matchInfo, betMatch,
    get star() { return star; }, get fans() { return fans; }, get ny() { return ny; }, celebs,
    _dbg: { startStar, startFans, settleMatch, startNY, takePhoto, setWeather: (k) => { C.settings.weather = k; }, endStar, endFans },
  };
}
