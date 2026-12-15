// Город: свободная ходьба, сюжет, копы пешком и на машинах, банды, дом, 15 бизнесов,
// магазины для налёта, угон, доставка и скупка хабара.
// 3D берётся из render3d.js (kit), погоня — это забег из game.js (api.startChase).

const $ = (s) => document.querySelector(s);

// ───────── карта ─────────
const N = 5;            // кварталов в ряд
const PITCH = 48;       // шаг кварталов
const BLOCK = 36;       // квартал вместе с тротуаром
const WALKW = 3;        // тротуар
const HALF = (N * PITCH) / 2;
const blockCenter = (i, j) => [(i - (N - 1) / 2) * PITCH, (j - (N - 1) / 2) * PITCH];
const nodePos = (k) => -HALF + k * PITCH; // перекрёстки

const HOME_BLOCK = [0, 0];
const HOME_LEVELS = [
  { name: "Подвал", safe: 500, price: 0, h: 3.5, w: 10, color: "#6b625a" },
  { name: "Комната в общаге", safe: 2000, price: 400, h: 13, w: 12, color: "#b5a58c" },
  { name: "Квартира", safe: 8000, price: 3000, h: 19, w: 13, color: "#e0915a" },
  { name: "Дом", safe: 30000, price: 12000, h: 8, w: 15, color: "#f2cc8f" },
  { name: "Особняк", safe: 150000, price: 50000, h: 11, w: 16, color: "#f4f1ea" },
];

// хозяева чужих точек
const OWNERS = {
  tolik: { boss: "Барыга Толик" },
  sport: { boss: "Бульдог", bossTo: "Бульдогу", gang: "Спортики", top: "#d42a2a", pants: "#d42a2a", turf: [[3, 0], [4, 0], [3, 1], [4, 1], [4, 2]], dot: "#ff5a4f" },
  jackal: { boss: "Жека Шакал", bossTo: "Жеке Шакалу", gang: "Шакалы", top: "#7a35b0", pants: "#1b1b1f", turf: [[3, 3], [4, 3], [3, 4], [4, 4], [2, 4]], dot: "#c084ff" },
};
const GANGS = ["sport", "jackal"];

// rate: выручка в минуту на 1 уровне, cap: сколько максимум копится в кассе
const BUSINESSES = [
  { id: "flowers", name: "Цветы 24", price: 300, rate: 2, cap: 400, block: [0, 1], color: "#e8609a" },
  { id: "shawa", name: "Шаурма у вокзала", price: 600, rate: 3, cap: 600, block: [1, 0], color: "#c8352e" },
  { id: "kiosk", name: "Табачка", price: 900, rate: 4, cap: 800, block: [3, 0], color: "#d9a21b" },
  { id: "barber", name: "Барбершоп", price: 1800, rate: 7, cap: 1500, block: [3, 1], color: "#2f8f9d", owner: "sport" },
  { id: "wash", name: "Автомойка", price: 2500, rate: 10, cap: 2400, block: [1, 1], color: "#3f7ec2" },
  { id: "coffee", name: "Кофейня", price: 3500, rate: 13, cap: 3000, block: [1, 2], color: "#9a6440" },
  { id: "bakery", name: "Пекарня", price: 4500, rate: 16, cap: 3800, block: [0, 3], color: "#e39b4b", owner: "sport" },
  { id: "laundry", name: "Прачечная", price: 5000, rate: 18, cap: 4200, block: [3, 3], color: "#5aa0e0" },
  { id: "pawn", name: "Ломбард Толика", price: 6000, rate: 22, cap: 5000, block: [3, 2], color: "#8a6430", owner: "tolik" },
  { id: "pizza", name: "Пиццерия", price: 8000, rate: 28, cap: 7000, block: [0, 4], color: "#e2543b" },
  { id: "tattoo", name: "Тату-салон", price: 10000, rate: 34, cap: 8500, block: [1, 4], color: "#3b3355", owner: "jackal" },
  { id: "club", name: "Клуб «Подвал»", price: 15000, rate: 50, cap: 12000, block: [1, 3], color: "#6a2a7a", owner: "tolik" },
  { id: "hotel", name: "Гостиница", price: 25000, rate: 80, cap: 20000, block: [3, 4], color: "#2e8a73" },
  { id: "auto", name: "Автосалон", price: 40000, rate: 120, cap: 30000, block: [4, 0], color: "#2f7a4a" },
  { id: "casino", name: "Казино «Шакал»", price: 60000, rate: 170, cap: 45000, block: [4, 3], color: "#8a2d9e", owner: "jackal" },
];

// магазины для налёта: base + rate в секунду, сигнализация срабатывает между aMin и aMax секундами
const SHOPS = [
  { id: "grocery", name: "Продукты 24", block: [2, 1], color: "#3f9e4a", base: 40, rate: 45, goods: 0, aMin: 3, aMax: 7 },
  { id: "pharmacy", name: "Аптека", block: [2, 3], color: "#1fa38a", base: 60, rate: 75, goods: 0, aMin: 2.5, aMax: 6 },
  { id: "jewelry", name: "Ювелирка", block: [4, 2], color: "#c9a227", base: 0, rate: 25, goods: 300, aMin: 2, aMax: 5 },
  { id: "exchange", name: "Обменник", block: [2, 4], color: "#2b5fa8", base: 100, rate: 380, goods: 0, aMin: 1.6, aMax: 4.2 },
];
const SHOP_REOPEN = 150; // секунд

const PLACES = [
  { id: "station", kind: "station", name: "Полиция", block: [2, 0], color: "#2f5fd0" },
  { id: "chop", kind: "chop", name: "Разборка Бульдога", block: [4, 1], color: "#c4572a" },
  { id: "depot", kind: "depot", name: "Доставка", block: [4, 4], color: "#2a9d9a" },
];
const PARKS = [[0, 2], [2, 2]];

const QUESTS = [
  { ev: "pickpocket", title: "Стащи сумку у прохожего", hint: "Подойди к прохожему со спины и жми «Тянуть сумку».", reward: 50,
    msg: "Гриша: Неплохо для первого раза. Налик в кармане копы могут отжать. Неси домой, в сейф." },
  { ev: "deposit", target: "home", title: "Положи налик в сейф", hint: "Зелёный круг у твоего подвала.", reward: 0,
    msg: "Гриша: Подвал так себе, сейф маленький. Сними комнату." },
  { ev: "home1", target: "home", title: "Сними комнату в общаге", hint: "Дом → улучшить до комнаты, 400.", reward: 100,
    msg: "Гриша: Теперь думай про своё дело. Шаурма у вокзала продаётся." },
  { ev: "buy:shawa", target: "shawa", title: "Купи шаурму у вокзала", hint: "Белый круг у ларька, 600.", reward: 150,
    msg: "Гриша: Касса капает сама. А ломбард Толика давно просится, чтобы его обнесли." },
  { ev: "rob:pawn", target: "pawn", title: "Обнеси кассу ломбарда Толика", hint: "Красный круг у ломбарда. Потом не попадись.", reward: 300,
    msg: "Гриша: Толик в бешенстве. И майор Кравец теперь знает твоё лицо." },
  { ev: "stopfree", title: "Выкрутись, когда стопнут", hint: "Взятка, сказка про курьера или погоня. Только не отдавай всё.", reward: 200,
    msg: "Гриша: Живой и не в отделении. Пора на квартиру." },
  { ev: "home2", target: "home", title: "Купи квартиру", hint: "Дом → улучшить до квартиры, 3000.", reward: 500,
    msg: "Гриша: Первая глава закрыта. На востоке Спортики Бульдога и Шакалы Жеки делят улицы. Тебе нужны деньги и имя. Начни с продуктового." },
  { ev: "robshop:grocery", target: "grocery", title: "Глава 2. Ограбь «Продукты 24»", hint: "Розовый круг. Вали, пока кассир не нажал кнопку.", reward: 300,
    msg: "Гриша: Быстро учишься. Есть работа почище: на «Доставке» платят за посылки." },
  { ev: "courier", target: "depot", title: "Отвези посылку", hint: "Бирюзовый круг на юго-востоке. Успей до таймера.", reward: 200,
    msg: "Гриша: Бульдог на разборке берёт угнанные тачки. Машины стоят вдоль дорог." },
  { ev: "chop", target: "chop", title: "Угони тачку и сдай на разборку", hint: "Подойди к машине у обочины, вскрой и гони на оранжевый круг.", reward: 300,
    msg: "Гриша: Спортики теперь знают тебя в лицо. Они трясут всех на своей земле. Покажи, что ты не терпила." },
  { ev: "fight", title: "Отбейся от гопников", hint: "Красные спортивки и фиолетовые куртки на востоке. Подойди и наезжай.", reward: 300,
    msg: "Гриша: Уважаю. Ювелирка на востоке, золото потом сдашь Толику." },
  { ev: "robshop:jewelry", target: "jewelry", title: "Обнеси ювелирку", hint: "Розовый круг рядом с землёй Спортиков.", reward: 400,
    msg: "Гриша: Золото налом не платят. Неси Толику в ломбард." },
  { ev: "fence", target: "pawn", title: "Сдай хабар в ломбард", hint: "Ломбард Толика скупает всё краденое.", reward: 200,
    msg: "Гриша: Последнее. Отожми у банды бизнес, и восток будет знать твоё имя." },
  { ev: "takegang", title: "Отожми бизнес у банды", hint: "Барбершоп, пекарня, тату-салон или казино. Красный круг.", reward: 1000,
    msg: "Гриша: Глава 2 закрыта. Город твой, пока Кравец не поймал." },
];

const INTRO = [
  "Ты приехал в город с одной сумкой и чужими долгами.",
  "Дядя Гриша, старый друг отца, пустил тебя в подвал и сказал: «Город кормит шустрых. Начни с малого и не попадайся Кравцу».",
  "Майор Кравец держит этот район. Барыга Толик держит ломбард и клуб. На востоке банды. А у тебя пока только подвал.",
];

const RING = {
  home: "#4cc178", mine: "#ffb23f", sale: "#f3eee6", npc: "#ff4140", shop: "#ff6fc8", closed: "#6b6e78",
  station: "#3f74ff", chop: "#ff8a3d", depot: "#3fd6cf", taxi: "#ffd23f", house: "#c9f27a",
};
const THIEF_PAY = 180;

// частный сектор: улица южнее города, по 6 домов с каждой стороны
const SECTOR = { z0: HALF + 6, street: HALF + 32, z1: HALF + 64, rowA: HALF + 17, rowB: HALF + 48 };
const PRIVATE = [];
for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) {
  const idx = row * 6 + k;
  const price = 8000 + idx * 4500;
  PRIVATE.push({
    id: "p" + idx,
    name: `${row ? "Вишнёвая" : "Садовая"}, ${k * 2 + 1}`,
    x: -90 + k * 36,
    z: row ? SECTOR.rowB : SECTOR.rowA,
    front: row ? -1 : 1, // куда смотрит калитка: к улице
    price,
    rate: Math.round(price / 1300),
    safe: Math.round(price / 2),
    color: ["#f2cc8f", "#e8a0bf", "#81b29a", "#f7d794", "#9fc5e8", "#e07a5f"][(k + row * 3) % 6],
    roof: ["#b0413a", "#4a4f6b", "#7a4a2a"][(k + row) % 3],
  });
}

// свои тачки из автосалона: speed в метрах в секунду (угнанная едет 15, полиция до 14.5)
const RIDES = [
  { id: "diga", name: "Дига", price: 1500, speed: 12.5, color: "#d8d2c2" },
  { id: "sedan", name: "Седан", price: 6000, speed: 15, color: "#2a6fd6" },
  { id: "bmw", name: "Бэха", price: 18000, speed: 17, color: "#1f1f24" },
  { id: "gelik", name: "Гелик", price: 45000, speed: 18, color: "#2f3a2f", shape: "suv" },
  { id: "lambo", name: "Ламба", price: 150000, speed: 23, color: "#f2c230", shape: "super" },
  { id: "bugatti", name: "Бугатти", price: 400000, speed: 27, color: "#1d3f9e", shape: "super" },
];

export function createCity(kit, api) {
  const { THREE, renderer, makeHuman, pose, facadeMat, colorMat, M, boxUV, CELLS } = kit;
  const save = api.save;
  save.city = Object.assign({ cash: 0, goods: 0, home: 0, biz: {}, npc: {}, shops: {}, gang: {}, quest: 0, intro: false, lastSeen: Date.now() }, save.city || {});
  const C = save.city;
  C.goods = C.goods || 0;
  if (C.picks == null) C.picks = 3;
  C.houses = C.houses || {};
  C.garage = C.garage || [];
  C.shops = C.shops || {};
  C.gang = C.gang || {};
  for (const g of GANGS) C.gang[g] = Object.assign({ anger: 0, paid: 0, beaten: 0 }, C.gang[g] || {});

  // ───────── сцена ─────────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f0a27a");
  scene.fog = new THREE.Fog("#f0a27a", 70, 190);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 400);
  scene.add(new THREE.HemisphereLight("#ffe6cc", "#4a4038", 1.35));
  const sun = new THREE.DirectionalLight("#ffd6a8", 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
  // много одинаковых мелочей одним мешем
  function inst(geo, mat, list, colors) {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach((p, k) => {
      o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0); o.scale.setScalar(p[4] || 1); o.updateMatrix();
      im.setMatrixAt(k, o.matrix);
      if (colors) im.setColorAt(k, new THREE.Color(colors[k]));
    });
    scene.add(im);
    return im;
  }

  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 90, HALF * 2 + 90), std({ color: "#3d3d44" }));
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  scene.add(asphalt);

  // разметка: пунктир по осям дорог и зебры у перекрёстков
  {
    const lineMat = std({ color: "#f1e7c8" });
    const dz = [], dx = [];
    for (let k = 0; k <= N; k++) {
      const c = nodePos(k);
      for (let t = -HALF + 3; t < HALF; t += 6) {
        const u = (t + HALF) % PITCH;
        if (u < 10 || u > PITCH - 10) continue;
        dz.push([c, 0.01, t]); dx.push([t, 0.01, c]);
      }
    }
    inst(new THREE.BoxGeometry(0.18, 0.02, 2.6), lineMat, dz);
    inst(new THREE.BoxGeometry(2.6, 0.02, 0.18), lineMat, dx);
    const zA = [], zB = [];
    for (let k = 0; k <= N; k++) for (let l = 0; l <= N; l++) {
      const X = nodePos(k), Z = nodePos(l);
      for (let s = -4.5; s <= 4.5; s += 1.5) {
        if (l > 0) zA.push([X + s, 0.012, Z - 7.6]);
        if (l < N) zA.push([X + s, 0.012, Z + 7.6]);
        if (k > 0) zB.push([X - 7.6, 0.012, Z + s]);
        if (k < N) zB.push([X + 7.6, 0.012, Z + s]);
      }
    }
    const zebra = std({ color: "#f4f1ea" });
    inst(new THREE.BoxGeometry(0.75, 0.02, 2.4), zebra, zA);
    inst(new THREE.BoxGeometry(2.4, 0.02, 0.75), zebra, zB);
  }

  const solids = []; // { x0, x1, z0, z1 }
  const walkMat = std({ color: "#b3a996" });
  const labelTex = (text, bg, fg = "#fff") => {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.fillStyle = fg;
    g.font = '58px "Russo One", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 256, 68, 490);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const stripeTex = (a, b) => {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 4;
    const g = c.getContext("2d");
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? b : a; g.fillRect(k * 8, 0, 8, 4); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const floatLabel = (text, color) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(text, color), depthWrite: false }));
    s.scale.set(7, 1.75, 1);
    return s;
  };

  function building(x, z, w, d, h, hex) {
    const g = new THREE.BoxGeometry(w, h, d);
    boxUV(g, w, h, d, 3 * CELLS);
    const m = new THREE.Mesh(g, facadeMat(hex));
    m.position.set(x, h / 2, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return m;
  }

  // фасад точки: вывеска, полосатый козырёк и светлая витрина
  const windowMat = std({ color: "#ffe2a8", emissive: "#ffc56b", emissiveIntensity: 0.7 });
  function storefront(x, z, name, color, awning = true) {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(9, 1.6, 0.3), std({ map: labelTex(name, color), emissive: "#ffffff", emissiveMap: null, emissiveIntensity: 0.12 }));
    sign.position.set(x, 5.6, z + 5.7);
    scene.add(sign);
    scene.add(box(7.5, 2.2, 0.12, windowMat, x, 1.5, z + 5.56));
    if (awning) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 2.2), std({ map: stripeTex(color, "#f4f1ea") }));
      a.position.set(x, 3.4, z + 6.5);
      a.rotation.x = 0.28;
      a.castShadow = true;
      scene.add(a);
    }
  }

  const palette = ["#e07a5f", "#f2cc8f", "#81b29a", "#5b8fd9", "#e8a0bf", "#f4a259", "#5bc0be", "#c44569", "#f7d794", "#9a8fd9", "#d9d3c4", "#b5654a"];

  // что стоит в каждом квартале
  const special = new Map(); // "i,j" → { kind, id, name, color, ref }
  special.set(HOME_BLOCK.join(), { kind: "home", id: "home" });
  for (const b of BUSINESSES) special.set(b.block.join(), { kind: "biz", id: b.id, ref: b });
  for (const s of SHOPS) special.set(s.block.join(), { kind: "shop", id: s.id, ref: s });
  for (const p of PLACES) special.set(p.block.join(), { kind: p.kind, id: p.id, ref: p });
  for (const p of PARKS) special.set(p.join(), { kind: "park" });

  const markers = []; // { kind, id, x, z, ring, bx, bz, ref }
  const ringGeo = new THREE.RingGeometry(1.1, 1.5, 32);
  const ringMats = {};
  for (const k in RING) ringMats[k] = new THREE.MeshBasicMaterial({ color: RING[k], transparent: true, opacity: 0.85 });

  let rnd = 1234567;
  const rand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  let homeMesh = null, homeLabel = null;
  const trees = [], treeCols = [];
  const greens = ["#4f9a45", "#6bb04a", "#3d8a5a", "#8cbf3f", "#e0a33a", "#d86a8a"];
  const addTree = (x, z) => { trees.push([x, 0, z, rand() * 3, 0.8 + rand() * 0.45]); treeCols.push(greens[Math.floor(rand() * greens.length)]); };
  const grassMat = std({ color: "#5f9e4f" });

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const [cx, cz] = blockCenter(i, j);
    const curb = box(BLOCK, 0.18, BLOCK, walkMat, cx, 0.09, cz);
    curb.receiveShadow = true;
    scene.add(curb);
    const inner = BLOCK - WALKW * 2;
    const sp = special.get(i + "," + j);

    if (sp?.kind === "park") {
      const g = box(inner, 0.08, inner, grassMat, cx, 0.2, cz);
      g.receiveShadow = true;
      scene.add(g);
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.7, 24), std({ color: "#c9c1b0" }));
      pool.position.set(cx, 0.35, cz);
      const water = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.1, 24), std({ color: "#4fb3d9", emissive: "#1d6f8f", emissiveIntensity: 0.4, roughness: 0.2 }));
      water.position.set(cx, 0.68, cz);
      scene.add(pool, water);
      solids.push({ x0: cx - 3.2, x1: cx + 3.2, z0: cz - 3.2, z1: cz + 3.2 });
      for (let k = 0; k < 14; k++) {
        const a = rand() * Math.PI * 2, r = 6 + rand() * (inner / 2 - 7);
        addTree(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
      }
      const benchMat = std({ color: "#8a5a3c" });
      for (const [bx, bz, ry] of [[cx, cz + 5.5, 0], [cx, cz - 5.5, 0], [cx + 5.5, cz, Math.PI / 2], [cx - 5.5, cz, Math.PI / 2]]) {
        const b = box(2.2, 0.5, 0.6, benchMat, bx, 0.45, bz);
        b.rotation.y = ry; b.castShadow = true;
        scene.add(b);
      }
      continue;
    }

    // особое здание стоит в юго-западном углу квартала (к камере), остальные обычные
    const parts = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [px, pz] of parts) {
      const bx = cx + px * inner / 4, bz = cz + pz * inner / 4;
      if (sp && px === -1 && pz === 1) continue;
      const h = 7 + Math.floor(rand() * 5) * 3;
      building(bx, bz, inner / 2 - 1.5, inner / 2 - 1.5, h, palette[Math.floor(rand() * palette.length)]);
    }
    // деревья по краю тротуара
    const e = BLOCK / 2 - 0.7;
    for (let t = -e + 4; t < e - 2; t += 7.5) {
      addTree(cx + t, cz - e);
      if (!sp || t > -inner / 4 + 6) addTree(cx + t, cz + e);
      addTree(cx - e, cz + t); addTree(cx + e, cz + t);
    }
    if (sp) {
      const bx = cx - inner / 4, bz = cz + inner / 4;
      const mx = bx, mz = cz + BLOCK / 2 - 1.4;
      const ring = new THREE.Mesh(ringGeo, ringMats.sale);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(mx, 0.21, mz);
      scene.add(ring);
      markers.push({ kind: sp.kind, id: sp.id, ref: sp.ref, x: mx, z: mz, ring, bx, bz });
    }
  }

  // стоянка такси у центрального парка
  {
    const [cx, cz] = blockCenter(2, 2);
    const mx = cx + 6, mz = cz + BLOCK / 2 - 1.4;
    const ring = new THREE.Mesh(ringGeo, ringMats.taxi);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(mx, 0.21, mz);
    scene.add(ring);
    markers.push({ kind: "taxi", id: "taxi", ref: { name: "Стоянка такси" }, x: mx, z: mz, ring, bx: mx, bz: mz });
    const lbl = floatLabel("Такси", "#c99a00");
    lbl.position.set(mx, 3.2, mz - 1.2);
    scene.add(lbl);
  }

  // частный сектор
  {
    const W = HALF + 10;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, SECTOR.z1 - SECTOR.z0 + 8), std({ color: "#6aa84f" }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, 0.01, (SECTOR.z0 + SECTOR.z1) / 2 + 2);
    grass.receiveShadow = true;
    scene.add(grass);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 9), std({ color: "#4a4a50" }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.02, SECTOR.street);
    road.receiveShadow = true;
    scene.add(road);
    // переулки из города к улице
    for (const x of [-108, -72, -36, 0, 36, 72, 108]) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(5, SECTOR.street - SECTOR.z0), std({ color: "#b3a996" }));
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(x, 0.03, (SECTOR.z0 + SECTOR.street) / 2);
      scene.add(lane);
    }
    const fenceMat = std({ color: "#8a5a3c" });
    const doorMat = std({ color: "#5a3a26" });
    for (const h of PRIVATE) {
      const body = building(h.x, h.z, 9, 8, 4.4, h.color);
      body.userData.house = h.id;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.2, 4), std({ color: h.roof }));
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, 0.92);
      roof.position.set(h.x, 4.4 + 1.6, h.z);
      roof.castShadow = true;
      scene.add(roof);
      scene.add(box(1.4, 2.4, 0.15, doorMat, h.x, 1.2, h.z + h.front * 4.05));
      // забор вокруг двора с калиткой к улице
      const yw = 26, yd = 22, fz = h.z + h.front * yd / 2, bz = h.z - h.front * yd / 2;
      scene.add(box(yw, 0.8, 0.12, fenceMat, h.x, 0.4, bz));
      scene.add(box(0.12, 0.8, yd, fenceMat, h.x - yw / 2, 0.4, h.z));
      scene.add(box(0.12, 0.8, yd, fenceMat, h.x + yw / 2, 0.4, h.z));
      scene.add(box(yw / 2 - 2, 0.8, 0.12, fenceMat, h.x - yw / 4 - 1, 0.4, fz));
      scene.add(box(yw / 2 - 2, 0.8, 0.12, fenceMat, h.x + yw / 4 + 1, 0.4, fz));
      addTree(h.x - 9, h.z - h.front * 6); addTree(h.x + 9, h.z + h.front * 3);
      const mx = h.x, mz = fz + h.front * 1.6;
      const ring = new THREE.Mesh(ringGeo, ringMats.house);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(mx, 0.21, mz);
      scene.add(ring);
      markers.push({ kind: "house", id: h.id, ref: h, x: mx, z: mz, ring, bx: h.x, bz: h.z });
    }
  }

  // стволы и кроны
  inst(new THREE.CylinderGeometry(0.14, 0.2, 1.9, 6), std({ color: "#5a4030" }), trees.map((p) => [p[0], 0.95, p[2]]));
  const crowns = inst(new THREE.IcosahedronGeometry(1.25, 0), std({ color: "#ffffff", flatShading: true }), trees.map((p) => [p[0], 2.6 * p[4], p[2], p[3], p[4]]), treeCols);
  crowns.castShadow = true;

  const markerOf = (id) => markers.find((m) => m.id === id);
  const homeMarker = markerOf("home");

  function rebuildHome() {
    const mk = homeMarker;
    if (homeMesh) { scene.remove(homeMesh); solids.splice(solids.indexOf(homeMesh.userData.solid), 1); }
    const L = HOME_LEVELS[C.home];
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(L.w, L.h, L.w);
    boxUV(geo, L.w, L.h, L.w, 3 * CELLS);
    const body = new THREE.Mesh(geo, facadeMat(L.color));
    body.position.y = L.h / 2;
    body.castShadow = true;
    g.add(body);
    if (C.home >= 3) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(L.w * 0.78, 4, 4), std({ color: "#b0413a" }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = L.h + 2;
      roof.castShadow = true;
      g.add(roof);
    }
    g.position.set(mk.bx, 0, mk.bz);
    scene.add(g);
    const solid = { x0: mk.bx - L.w / 2, x1: mk.bx + L.w / 2, z0: mk.bz - L.w / 2, z1: mk.bz + L.w / 2 };
    solids.push(solid);
    g.userData.solid = solid;
    homeMesh = g;
    if (homeLabel) scene.remove(homeLabel);
    homeLabel = floatLabel("Дом: " + L.name, "#2f7d4d");
    homeLabel.position.set(mk.bx, L.h + (C.home >= 3 ? 5.5 : 2), mk.bz);
    scene.add(homeLabel);
  }

  // ───────── машины ─────────
  const carGeo = {
    body: new THREE.BoxGeometry(1.9, 0.75, 4.2),
    cabin: new THREE.BoxGeometry(1.6, 0.6, 2.2),
    wheel: new THREE.CylinderGeometry(0.36, 0.36, 0.3, 12),
    light: new THREE.BoxGeometry(0.4, 0.16, 0.06),
    stripe: new THREE.BoxGeometry(1.94, 0.2, 4.24),
    bar: new THREE.BoxGeometry(0.6, 0.18, 0.36),
  };
  const headMat = std({ color: "#fff6d8", emissive: "#fff0b0", emissiveIntensity: 1.2 });
  function buildCar(color, cop, shape) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carGeo.body, cop ? M.copWhite : colorMat(color, { roughness: 0.35, metalness: 0.4 }));
    body.position.y = 0.66; body.castShadow = true;
    const cab = new THREE.Mesh(carGeo.cabin, M.glass);
    cab.position.set(0, 1.31, 0.2); cab.castShadow = true;
    g.add(body, cab);
    if (shape === "super") {
      body.scale.set(1.05, 0.68, 1.12); body.position.y = 0.5;
      cab.scale.set(0.92, 0.66, 0.85); cab.position.set(0, 0.97, 0.3);
    } else if (shape === "suv") {
      body.scale.set(1.05, 1.3, 1.05); body.position.y = 0.82;
      cab.scale.set(1.08, 1.25, 1.3); cab.position.set(0, 1.68, 0.3);
    }
    for (const sx of [-0.92, 0.92]) for (const sz of [-1.35, 1.35]) {
      const w = new THREE.Mesh(carGeo.wheel, M.tire);
      w.position.set(sx, 0.36, sz); w.rotation.z = Math.PI / 2;
      g.add(w);
    }
    for (const sx of [-0.65, 0.65]) {
      const h = new THREE.Mesh(carGeo.light, headMat); h.position.set(sx, 0.8, -2.11); g.add(h);
      const t = new THREE.Mesh(carGeo.light, M.tail); t.position.set(sx, 0.8, 2.11); g.add(t);
    }
    let lights = null;
    if (cop) {
      const s = new THREE.Mesh(carGeo.stripe, M.copBlue); s.position.y = 0.7; g.add(s);
      const red = std({ color: "#400000", emissive: "#ff2020", emissiveIntensity: 0 });
      const blue = std({ color: "#000a40", emissive: "#2a5bff", emissiveIntensity: 0 });
      const a = new THREE.Mesh(carGeo.bar, red); a.position.set(-0.33, 1.7, 0.2);
      const b = new THREE.Mesh(carGeo.bar, blue); b.position.set(0.33, 1.7, 0.2);
      g.add(a, b);
      lights = [red, blue];
    }
    scene.add(g);
    return { g, lights };
  }

  // припаркованные тачки: вдоль бордюров
  const CAR_LOOKS = [
    { color: "#c8352e", value: 900 }, { color: "#2a6fd6", value: 600 }, { color: "#f2c230", value: 450 },
    { color: "#e7e3da", value: 500 }, { color: "#1f1f24", value: 1300 }, { color: "#3fae6a", value: 700 }, { color: "#ff7a2f", value: 1100 },
  ];
  const parkSpots = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const [cx, cz] = blockCenter(i, j);
    for (const s of [-1, 1]) for (const off of [-8, 8]) parkSpots.push({ x: cx + off, z: cz + s * (BLOCK / 2 + 1.7), dir: Math.PI / 2 });
  }
  const cars = [];
  const usedSpots = new Set();
  function placeCar(c) {
    let k;
    do { k = Math.floor(Math.random() * parkSpots.length); } while (usedSpots.has(k) || Math.hypot(parkSpots[k].x - P.x, parkSpots[k].z - P.z) < 30);
    if (c.spot != null) usedSpots.delete(c.spot);
    usedSpots.add(k);
    const s = parkSpots[k];
    c.spot = k; c.x = s.x; c.z = s.z; c.dir = s.dir; c.open = false;
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.dir; c.g.visible = true;
  }

  // полицейские машины ездят по сетке дорог
  const pcars = [];
  function spawnPcar(k, l) {
    const { g, lights } = buildCar(null, true);
    const pc = { g, lights, car: true, cop: true, a: [k, l], b: [k, l], t: 1, x: nodePos(k), z: nodePos(l), dir: 0, state: "patrol", cool: 0 };
    pcars.push(pc);
    return pc;
  }

  // ───────── здания точек ─────────
  for (const mk of markers) {
    if (mk.kind === "home") continue;
    if (mk.kind === "biz" || mk.kind === "shop") {
      building(mk.bx, mk.bz, 11, 11, 7, mk.ref.color);
      storefront(mk.bx, mk.bz, mk.ref.name, mk.ref.color);
    } else if (mk.kind === "station") {
      building(mk.bx, mk.bz, 11, 11, 9, "#dfe4ee");
      storefront(mk.bx, mk.bz, "Полиция", "#2f5fd0", false);
      for (const dx of [-2.6, 2.6]) { const c = buildCar(null, true); c.g.position.set(mk.bx + dx, 0, mk.bz + 9.6); c.lights[dx < 0 ? 0 : 1].emissiveIntensity = 1.2; }
    } else if (mk.kind === "chop") {
      building(mk.bx, mk.bz, 11, 11, 6, "#55555c");
      storefront(mk.bx, mk.bz, "Разборка", "#c4572a");
      scene.add(box(6, 3.6, 0.15, M.darkMetal, mk.bx, 1.8, mk.bz + 5.6));
    } else if (mk.kind === "taxi") {
      const t = buildCar("#ffd23f", false);
      t.g.position.set(mk.x - 4, 0, mk.z + 3.2); t.g.rotation.y = Math.PI / 2;
    } else if (mk.kind === "depot") {
      building(mk.bx, mk.bz, 11, 11, 6, "#e9e4d8");
      storefront(mk.bx, mk.bz, "Доставка", "#2a9d9a");
      for (const [dx, dy] of [[3.6, 0.5], [4.6, 0.5], [4.1, 1.5]]) scene.add(box(0.95, 0.95, 0.95, M.wood, mk.bx + dx, dy, mk.bz + 6.6));
    }
  }

  function refreshMarkers() {
    for (const m of markers) {
      let k = m.kind;
      if (k === "biz") {
        const b = m.ref;
        k = C.biz[b.id] ? "mine" : b.owner && !C.npc[b.id + ":taken"] ? "npc" : "sale";
      } else if (k === "shop") k = shopClosed(m.ref) ? "closed" : "shop";
      else if (k === "house") k = C.houses[m.id] ? "mine" : houseClosed(m.ref) ? "closed" : "house";
      m.color = RING[k];
      m.ring.material = ringMats[k];
    }
  }

  // ───────── игрок ─────────
  const P = { x: homeMarker.x + 3, z: homeMarker.z + 2, dir: 0, phase: 0, moving: false, car: null };
  let hero = makeHuman({ top: api.skinColor(), pants: "#2b2e36", skin: "#3a2a20", bag: true });
  scene.add(hero.root);
  function refreshHero() {
    scene.remove(hero.root);
    hero = shift?.kind === "cop"
      ? makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#3a2a20", cop: true })
      : makeHuman({ top: api.skinColor(), pants: "#2b2e36", skin: "#3a2a20", bag: true });
    hero.root.visible = !P.car;
    scene.add(hero.root);
  }

  for (let k = 0; k < 14; k++) {
    const look = CAR_LOOKS[k % CAR_LOOKS.length];
    const { g } = buildCar(look.color, false);
    const c = { g, value: look.value, color: look.color, spot: null };
    cars.push(c);
    placeCar(c);
  }
  spawnPcar(2, 1); spawnPcar(4, 3); spawnPcar(1, 4); spawnPcar(3, 2);

  // ───────── прохожие, копы и банды ─────────
  // ходят вокруг кварталов по тротуару
  const perim = (i, j) => {
    const [cx, cz] = blockCenter(i, j);
    const e = BLOCK / 2 - 1.3;
    return [[cx - e, cz - e], [cx + e, cz - e], [cx + e, cz + e], [cx - e, cz + e]];
  };
  const LOOKS = [
    { top: "#d0567e", pants: "#2a2d3a", bag: "#f2b43a" },
    { top: "#3f8ad0", pants: "#3a3a3a", bag: "#b0413a" },
    { top: "#f2cc8f", pants: "#4a3a2a", bag: "#222326" },
    { top: "#6bb04a", pants: "#25272c", bag: "#e8e1cd" },
    { top: "#f4a259", pants: "#33363c", bag: "#7a35b0" },
    { top: "#5bc0be", pants: "#2b2e36", bag: "#e07a5f" },
    { top: "#f7d794", pants: "#3d4a6b", bag: "#2a6fd6" },
  ];
  const handbagGeo = new THREE.BoxGeometry(0.34, 0.28, 0.14);
  const npcs = [];
  const stationBlock = PLACES[0].block;
  function spawnNpc(type, block, path) {
    let i, j;
    if (block) [i, j] = block;
    else do { i = Math.floor(rand() * N); j = Math.floor(rand() * N); } while (special.get(i + "," + j)?.kind === "park");
    const pts = path || perim(i, j);
    const k = Math.floor(rand() * 4);
    const look = LOOKS[Math.floor(rand() * LOOKS.length)];
    const G = OWNERS[type];
    const rig = type === "cop"
      ? makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#2a2018", cop: true })
      : type === "thief" ? makeHuman({ top: "#ff7a1a", pants: "#2a2d3a", skin: "#3a2a20" })
      : G ? makeHuman({ top: G.top, pants: G.pants, skin: "#3a2a20" })
      : makeHuman({ top: look.top, pants: look.pants, skin: "#3a2a20" });
    let bag = null;
    if (type === "walk") {
      bag = new THREE.Mesh(handbagGeo, colorMat(look.bag));
      bag.position.set(0.36, 0.25, 0.05);
      rig.torso.add(bag);
    }
    scene.add(rig.root);
    const n = { rig, bag, cop: type === "cop", thief: type === "thief", gang: G ? type : null, pts, k, cw: rand() < 0.5 ? 1 : -1, x: pts[k][0], z: pts[k][1], dir: 0, phase: rand() * 6,
      speed: type === "cop" ? 1.6 : G ? 1.3 : 1.1 + rand() * 0.5, state: "walk", t: 0, hasBag: type === "walk", cool: 0 };
    npcs.push(n);
    return n;
  }
  for (let i = 0; i < 26; i++) spawnNpc("walk");
  for (let i = 0; i < 6; i++) spawnNpc("cop");
  spawnNpc("cop", stationBlock); spawnNpc("cop", stationBlock);
  for (const g of GANGS) for (let i = 0; i < 5; i++) spawnNpc(g, OWNERS[g].turf[i % OWNERS[g].turf.length]);
  const streetPath = [[-112, SECTOR.street - 5.5], [112, SECTOR.street - 5.5], [112, SECTOR.street + 5.5], [-112, SECTOR.street + 5.5]];
  for (let i = 0; i < 5; i++) spawnNpc("walk", null, streetPath);
  spawnNpc("cop", null, streetPath);

  // ───────── состояние ─────────
  let heat = 0;
  let paused = false;
  let action = null; // { label, fn }
  let job = null;    // доставка: { to, pay, gray, left }
  let shift = null;  // работа: мент, почтальон или таксист
  let raidT = 200 + Math.random() * 150;
  let camX = P.x, camZ = P.z;

  // ───────── интерфейс ─────────
  const ui = {
    hud: $("#city-hud"), cash: $("#c-cash"), safe: $("#c-safe"), goods: $("#c-goods"), goodsBox: $("#c-goods-box"),
    stars: [...document.querySelectorAll("#c-heat i")], map: $("#c-map"),
    quest: $("#c-quest"), hint: $("#c-hint"), act: $("#act-btn"), joy: $("#joy"), knob: $("#joy-knob"),
    carBtn: $("#c-car-btn"),
    dlg: $("#dlg"), dlgTitle: $("#dlg-title"), dlgText: $("#dlg-text"), dlgBody: $("#dlg-body"), dlgOpts: $("#dlg-opts"),
  };
  const mapCtx = ui.map.getContext("2d");
  const fmt = (n) => Math.floor(n).toLocaleString("ru-RU");

  let dlgCleanup = null;
  function dialog({ title, text, body, options, cleanup }) {
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    paused = true;
    dlgCleanup = cleanup || null;
    ui.dlgTitle.textContent = title;
    ui.dlgText.textContent = text || "";
    ui.dlgBody.innerHTML = "";
    if (body) ui.dlgBody.append(body);
    ui.dlgOpts.innerHTML = "";
    for (const o of options) {
      const b = document.createElement("button");
      b.className = "btn" + (o.main ? " btn-main" : "");
      b.textContent = o.label;
      if (o.sub) { const s = document.createElement("small"); s.textContent = o.sub; b.append(s); }
      b.disabled = !!o.disabled;
      b.addEventListener("click", () => { if (!o.keep) closeDialog(); o.fn?.(); });
      ui.dlgOpts.append(b);
    }
    ui.dlg.hidden = false;
  }
  function closeDialog() {
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    ui.dlg.hidden = true; paused = false; api.resetClock();
  }
  const say = (title, text) => dialog({ title, text, options: [{ label: "Понял", main: true }] });

  function updateHud() {
    ui.cash.textContent = fmt(C.cash);
    ui.safe.textContent = fmt(save.coins);
    ui.goodsBox.hidden = C.goods < 1;
    ui.goods.textContent = fmt(C.goods);
    ui.stars.forEach((el, i) => { el.style.opacity = 0.18 + Math.max(0, Math.min(1, heat - i)) * 0.82; });
    if (shift) {
      const left = `Осталось ${Math.max(0, Math.ceil(shift.left))} с`;
      if (shift.kind === "cop") { ui.quest.textContent = `Патруль: поймано ${shift.caught} из 3`; ui.hint.textContent = `Воры в оранжевом, на карте оранжевые точки. ${left}`; }
      else if (shift.kind === "post") { ui.quest.textContent = `Почта: адрес ${shift.i + 1} из ${shift.stops.length}, ${shift.stops[shift.i].ref.name}`; ui.hint.textContent = `${left}. Успеешь, и сверху 200.`; }
      else { ui.quest.textContent = shift.stage === "pickup" ? `Такси: забери клиента, ${shift.from.ref.name}` : `Такси: вези в ${shift.to.ref.name}`; ui.hint.textContent = `За смену ${fmt(shift.earned)}.` + (shift.stage === "ride" ? ` ${left} до конца чаевых` : ""); }
    } else if (job) {
      ui.quest.textContent = (job.gray ? "Серая посылка: " : "Посылка: ") + job.to.ref.name;
      ui.hint.textContent = `Осталось ${Math.ceil(job.left)} с, заплатят ${fmt(job.pay)}`;
    } else {
      const q = QUESTS[C.quest];
      ui.quest.textContent = q ? q.title : "Глава 2 пройдена. Копи на особняк и забирай город";
      ui.hint.textContent = q ? q.hint : "";
    }
    ui.act.hidden = !action;
    ui.carBtn.hidden = !C.garage.length;
    ui.carBtn.classList.toggle("on", !!P.car?.own);
    if (action) ui.act.textContent = action.label;
  }

  function event(ev) {
    const q = QUESTS[C.quest];
    if (!q || q.ev !== ev) return;
    C.quest++;
    if (q.reward) { C.cash += q.reward; }
    api.persist();
    api.toast("Задание выполнено" + (q.reward ? ` +${q.reward}` : ""), 1800);
    setTimeout(() => { if (active) say("Сообщение", q.msg); }, 700);
  }

  function addHeat(v) { heat = Math.max(0, Math.min(5, heat + v)); }

  // ───────── деньги ─────────
  const safeCap = () => HOME_LEVELS[C.home].safe + PRIVATE.reduce((a, h) => a + (C.houses[h.id] ? h.safe : 0), 0);
  const money = () => C.cash + save.coins;
  function pay(price) {
    // сначала из кармана, остальное из сейфа
    if (money() < price) return false;
    const fromCash = Math.min(C.cash, price);
    C.cash -= fromCash;
    save.coins -= price - fromCash;
    api.persist();
    return true;
  }
  const bizRate = (b, st) => b.rate * Math.pow(1.5, (st?.lvl || 1) - 1);
  const foreign = (b) => b.owner && !C.biz[b.id] && !C.npc[b.id + ":taken"];
  function register(b) {
    if (foreign(b)) {
      const last = C.npc[b.id] || Date.now() - 40 * 60000;
      return Math.min(b.cap, b.rate * 1.2 * ((Date.now() - last) / 60000));
    }
    const st = C.biz[b.id];
    if (!st) return 0;
    return Math.min(b.cap * st.lvl, bizRate(b, st) * ((Date.now() - st.last) / 60000));
  }
  const shopClosed = (s) => (Date.now() - (C.shops[s.id] || 0)) / 1000 < SHOP_REOPEN;

  // ───────── дом ─────────
  function openHome() {
    const L = HOME_LEVELS[C.home], next = HOME_LEVELS[C.home + 1];
    const room = Math.max(0, safeCap() - save.coins);
    dialog({
      title: L.name,
      text: `В сейфе ${fmt(save.coins)} из ${fmt(safeCap())}. В кармане ${fmt(C.cash)}. Деньги в сейфе копы не заберут.`,
      options: [
        { label: "Положить налик в сейф", sub: room < C.cash ? `влезет ${fmt(room)}` : "", disabled: C.cash < 1 || room < 1, main: true, fn: () => {
          const v = Math.min(C.cash, room); C.cash -= v; save.coins += v; api.persist(); api.toast(`В сейфе +${fmt(v)}`); event("deposit");
        } },
        { label: "Взять 500 из сейфа", disabled: save.coins < 1, fn: () => { const v = Math.min(500, save.coins); save.coins -= v; C.cash += v; api.persist(); } },
        next ? { label: `Переехать: ${next.name}`, sub: `${fmt(next.price)}, сейф до ${fmt(next.safe)}`, disabled: money() < next.price, fn: () => {
          if (!pay(next.price)) return;
          C.home++; api.persist(); rebuildHome(); api.toast("Новый дом: " + next.name, 1800); event("home" + C.home);
        } } : { label: "Лучше дома не бывает", disabled: true },
        { label: "Отлежаться", sub: "розыск в ноль", disabled: heat < 0.05, fn: () => { heat = 0; calmAll(); api.toast("Отлежался, про тебя забыли"); } },
        { label: "Снаряжение для погони", fn: () => api.openShop() },
        { label: "Выйти на улицу" },
      ],
    });
  }

  // ───────── бизнесы ─────────
  function fenceOption(rate) {
    const v = Math.floor(C.goods * rate);
    return { label: `Сдать хабар за ${fmt(v)}`, sub: rate < 1 ? "Толик берёт 70% цены" : "твой ломбард, полная цена", disabled: C.goods < 1, fn: () => {
      C.cash += v; C.goods = 0; api.persist(); api.sfx.big(); api.toast(`Хабар сдан, +${fmt(v)} налом`); event("fence");
    } };
  }
  function gambleOptions() {
    const bet = (v) => ({ label: `Поставить ${fmt(v)}`, sub: "47% удвоить", disabled: C.cash < v, fn: () => {
      if (Math.random() < 0.47) { C.cash += v; api.sfx.big(); api.toast(`Выиграл +${fmt(v)}`); }
      else { C.cash -= v; api.sfx.hit(); api.toast(`Проиграл ${fmt(v)}`); }
      api.persist();
      openBiz(BUSINESSES.find((b) => b.id === "casino"));
    } });
    return [bet(100), bet(1000)];
  }

  function openBiz(b) {
    const st = C.biz[b.id];
    const reg = register(b);
    if (st) {
      const upPrice = Math.round(b.price * 0.6 * st.lvl);
      const guardPrice = Math.round(b.price * 0.4 * (st.guard + 1));
      dialog({
        title: b.name,
        text: `Уровень ${st.lvl}, охрана ${st.guard} из 3. Касса ${fmt(reg)}, капает ${fmt(bizRate(b, st))} в минуту, даже когда тебя нет в игре.`,
        options: [
          { label: `Забрать выручку ${fmt(reg)}`, main: true, disabled: reg < 1, fn: () => { C.cash += Math.floor(reg); st.last = Date.now(); api.persist(); api.toast(`+${fmt(reg)} налом`); } },
          ...(b.id === "pawn" ? [fenceOption(1), picksOption()] : []),
          ...(b.id === "kiosk" ? [picksOption()] : []),
          ...(b.id === "auto" ? [{ label: "Каталог тачек", fn: openDealer }] : []),
          { label: "Расширить бизнес", sub: `${fmt(upPrice)}, выручка ×1.5`, disabled: st.lvl >= 5 || money() < upPrice, fn: () => {
            st.last = Date.now() - (reg / bizRate(b, { lvl: st.lvl + 1 })) * 60000;
            if (pay(upPrice)) { st.lvl++; api.persist(); api.toast("Бизнес расширен"); }
          } },
          { label: "Нанять охрану", sub: `${fmt(guardPrice)}, реже обносят`, disabled: st.guard >= 3 || money() < guardPrice, fn: () => { if (pay(guardPrice)) { st.guard++; api.persist(); api.toast("Охрана на месте"); } } },
          { label: "Уйти" },
        ],
      });
      return;
    }
    if (foreign(b)) {
      const O = OWNERS[b.owner];
      const beaten = O.gang ? Math.min(5, C.gang[b.owner].beaten) : 0;
      const buyout = Math.round(b.price * (1.5 - beaten * 0.1));
      dialog({
        title: b.name,
        text: O.gang
          ? `Точка банды «${O.gang}», держит ${O.boss}. В кассе примерно ${fmt(reg)}. Обнесёшь, и вся банда выйдет тебя искать.${beaten ? " Тебя тут уже побаиваются, отжать дешевле." : ""}`
          : `Хозяин: ${O.boss}. В кассе примерно ${fmt(reg)}. Обнесёшь, поднимется розыск, копы будут рядом.`,
        options: [
          ...(b.id === "pawn" ? [fenceOption(0.7), picksOption()] : []),
          ...(b.id === "casino" ? gambleOptions() : []),
          { label: "Вскрыть кассу", main: true, disabled: reg < 20, sub: reg < 20 ? "касса пустая, зайди позже" : `нужна отмычка, у тебя ${C.picks}`, fn: () => crack(b) },
          { label: `Отжать у ${O.gang ? "банды" : "Толика"}`, sub: `${fmt(buyout)}`, disabled: money() < buyout, fn: () => {
            if (!pay(buyout)) return;
            C.npc[b.id + ":taken"] = true; C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() };
            if (O.gang) C.gang[b.owner].anger += 1;
            api.persist(); refreshMarkers();
            api.toast("Теперь это твоё", 1800); event("buy:" + b.id); if (O.gang) event("takegang");
          } },
          { label: "Не сейчас" },
        ],
      });
      return;
    }
    dialog({
      title: b.name,
      text: `Продаётся. Выручка ${fmt(b.rate)} в минуту, касса держит до ${fmt(b.cap)}.`,
      options: [
        { label: `Купить за ${fmt(b.price)}`, main: true, disabled: money() < b.price, fn: () => {
          if (!pay(b.price)) return;
          C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; api.persist(); refreshMarkers();
          api.toast("Бизнес твой", 1800); event("buy:" + b.id);
        } },
        ...(b.id === "kiosk" ? [picksOption()] : []),
        ...(b.id === "auto" ? [{ label: "Каталог тачек", fn: openDealer }] : []),
        { label: "Не сейчас" },
      ],
    });
  }

  // отмычки: продаются у Толика и в Табачке
  const PICKS_PRICE = 150;
  function picksOption() {
    return { label: `Купить 3 отмычки за ${PICKS_PRICE}`, sub: `сейчас у тебя ${C.picks}`, disabled: money() < PICKS_PRICE, fn: () => {
      if (pay(PICKS_PRICE)) { C.picks += 3; api.persist(); api.sfx.coin(); api.toast(`Отмычек теперь ${C.picks}`); }
    } };
  }
  const noPicks = () => say("Нет отмычек", "Без отмычки замок не открыть. Купи их в ломбарде Толика или в Табачке, по 3 штуки за 150.");

  // взлом: двигаешь отмычку ползунком и пробуешь повернуть замок.
  // Чем ближе к нужному месту, тем сильнее замок поддаётся. Мимо — отмычка изнашивается и ломается.
  function lockpick({ title, tol = 10, onWin, quit = "Бросить" }) {
    if (C.picks < 1) { noPicks(); return; }
    const sweet = 15 + Math.random() * 150;
    let wear = 0, busyTurn = false, over = false;
    const wrap = document.createElement("div");
    wrap.className = "lock";
    wrap.innerHTML = `
      <div class="lock-face">
        <div class="lock-core"><div class="lock-hole"></div></div>
        <div class="lock-pick"></div>
      </div>
      <input class="lock-slider" type="range" min="0" max="180" step="1" value="90" aria-label="Положение отмычки">
      <div class="lock-wear"><div class="lock-wear-fill"></div></div>
      <p class="crack-count"></p>`;
    const core = wrap.querySelector(".lock-core"), pick = wrap.querySelector(".lock-pick"), slider = wrap.querySelector(".lock-slider");
    const wearFill = wrap.querySelector(".lock-wear-fill"), count = wrap.querySelector(".crack-count");
    const angle = () => +slider.value;
    const setPick = () => { pick.style.transform = `rotate(${angle() - 90}deg)`; };
    const info = (msg) => { count.textContent = `${msg} Отмычек: ${C.picks}.`; wearFill.style.width = wear * 100 + "%"; };
    slider.addEventListener("input", setPick);
    setPick();
    info("Двигай отмычку и жми «Повернуть». Чем сильнее замок поддаётся, тем ты ближе.");
    const turn = () => {
      if (busyTurn || over) return;
      const d = Math.abs(angle() - sweet);
      const amount = d <= tol ? 1 : Math.max(0, 1 - (d - tol) / 55);
      busyTurn = true;
      core.style.transform = `rotate(${Math.round(amount * 90)}deg)`;
      if (amount >= 1) {
        api.sfx.big(); over = true;
        setTimeout(() => { closeDialog(); onWin(); }, 450);
        return;
      }
      wear += 0.28 + (1 - amount) * 0.1;
      setTimeout(() => {
        core.style.transform = "";
        busyTurn = false;
        const hint = amount > 0.75 ? `Почти! Замок поддался на ${Math.round(amount * 100)}%.` : amount > 0.35 ? `Теплее, поддался на ${Math.round(amount * 100)}%.` : "Не туда, замок стоит мёртво.";
        if (wear >= 1) {
          C.picks--; wear = 0; api.sfx.hit(); api.persist();
          wrap.classList.add("snap"); setTimeout(() => wrap.classList.remove("snap"), 300);
          if (C.picks < 1) { over = true; closeDialog(); say("Отмычки кончились", "Последняя сломалась. Купи ещё в ломбарде или в Табачке."); return; }
          info(hint + " Хрусь, отмычка сломалась, достал новую.");
        } else {
          api.sfx.coin();
          info(hint);
        }
      }, 420);
    };
    dialog({ title, body: wrap, options: [
      { label: "Повернуть", main: true, keep: true, fn: turn },
      { label: quit },
    ] });
  }

  // драка: долби кнопку, пока шкала не дойдёт до конца, противник её отжимает
  function mash({ title, text, onWin, onFail, quit }) {
    const wrap = document.createElement("div");
    wrap.className = "mash";
    wrap.innerHTML = '<div class="loot-bar"><div class="loot-fill"></div></div><p class="crack-count"></p>';
    const fill = wrap.querySelector(".loot-fill"), count = wrap.querySelector(".crack-count");
    let power = 0.35, left = 7, raf = 0, last = performance.now(), over = false;
    const end = (win) => { if (over) return; over = true; closeDialog(); (win ? onWin : onFail)(); };
    count.textContent = text;
    const tick = (now) => {
      const dt = (now - last) / 1000; last = now;
      left -= dt; power = Math.max(0, power - dt * 0.1);
      fill.style.width = power * 100 + "%";
      count.textContent = `${text} Осталось ${Math.max(0, Math.ceil(left))} с.`;
      if (power <= 0 || left <= 0) { end(false); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    dialog({ title, body: wrap, cleanup: () => { over = true; cancelAnimationFrame(raf); }, options: [
      { label: "Бей", main: true, keep: true, fn: () => {
        if (over) return;
        power += 0.09; api.sfx.coin();
        if (power >= 1) end(true);
      } },
      { label: quit },
    ] });
  }

  function crack(b) {
    dutyCrime();
    lockpick({ title: "Касса: " + b.name, tol: 9, onWin: () => robbed(b) });
  }

  function robbed(b) {
    const v = Math.floor(register(b));
    C.cash += v;
    C.npc[b.id] = Date.now();
    const gang = OWNERS[b.owner]?.gang;
    if (gang) { addHeat(1.5); angerGang(b.owner, 2); alertCops(25); api.toast(`Касса пустая, +${fmt(v)}. ${gang} вышли на охоту`, 2400); }
    else { addHeat(3); alertCops(55); api.toast(`Касса пустая, у тебя +${fmt(v)}. Копы едут`, 2200); }
    api.persist();
    api.sfx.big();
    event("rob:" + b.id);
  }

  // ───────── налёт на магазин ─────────
  function openShop(s) {
    if (shopClosed(s)) {
      const left = Math.ceil((SHOP_REOPEN - (Date.now() - C.shops[s.id]) / 1000) / 60);
      say(s.name, `Закрыто после налёта, внутри копы. Приходи минут через ${left}.`);
      return;
    }
    const top = Math.round(s.base + s.rate * s.aMax);
    dialog({
      title: s.name,
      text: `Кассир скучает у прилавка. Чем дольше гребёшь, тем больше унесёшь, но кнопка тревоги у него под рукой. ${s.goods ? "Тут золото: налом его не возьмёшь, неси в ломбард." : `Обычно уносят до ${fmt(top)}.`}`,
      options: [
        { label: "Ограбить", main: true, fn: () => { dutyCrime(); holdup(s); } },
        { label: "Уйти" },
      ],
    });
  }

  function holdup(s) {
    const wrap = document.createElement("div");
    wrap.className = "loot";
    wrap.innerHTML = '<div class="loot-bar"><div class="loot-fill"></div></div><p class="crack-count"></p>';
    const fill = wrap.querySelector(".loot-fill"), count = wrap.querySelector(".crack-count");
    const alarmAt = s.aMin + Math.random() * (s.aMax - s.aMin);
    let t = 0, raf = 0, last = performance.now(), done = false;
    const cash = () => Math.floor(s.base + s.rate * t), goods = () => Math.floor(s.goods * t);
    const finish = (alarmed) => {
      if (done) return;
      done = true;
      C.cash += cash(); C.goods += goods();
      C.shops[s.id] = Date.now();
      if (alarmed) { addHeat(3.2); alertCops(70); sendCars(2); api.sfx.hit(); }
      else { addHeat(1.4); alertCops(18); api.sfx.big(); }
      api.toast((alarmed ? "Сигнализация! " : "Чисто ушёл. ") + `+${fmt(cash())}` + (goods() ? `, хабар +${fmt(goods())}` : ""), 2200);
      api.persist(); refreshMarkers();
      event("robshop:" + s.id);
    };
    const tick = (now) => {
      t += (now - last) / 1000; last = now;
      fill.style.width = Math.min(100, (t / s.aMax) * 100) + "%";
      const warn = t > alarmAt - 0.8;
      wrap.classList.toggle("warn", warn);
      count.textContent = warn ? (s.warn || "Кассир тянется под прилавок") : `В сумке ${fmt(cash())}` + (s.goods ? `, ${s.goodsWord || "золота на"} ${fmt(goods())}` : "");
      if (t >= alarmAt) { closeDialog(); finish(true); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    dialog({ title: "Налёт: " + s.name, body: wrap, cleanup: () => cancelAnimationFrame(raf), options: [
      { label: "Валить", main: true, fn: () => finish(false) },
    ] });
  }

  // ───────── отделение, доставка, разборка ─────────
  function openStation() {
    const price = Math.round(150 + heat * 350);
    dialog({
      title: "Отделение",
      text: "Дежурный косится на тебя. Тут можно решить вопрос с розыском, если есть чем.",
      options: [
        { label: `Откупиться от розыска за ${fmt(price)}`, main: heat >= 0.05, disabled: heat < 0.05 || money() < price, fn: () => { if (pay(price)) { heat = 0; calmAll(); api.toast("Тебя тут не было"); } } },
        { label: "Выйти в патруль", main: heat < 0.05, sub: heat >= 0.05 ? "с розыском в форму не пустят" : `поймай трёх воров за 150 с, ${THIEF_PAY} за каждого`, disabled: heat >= 0.05 || busy(), fn: startCop },
        { label: "Уйти" },
      ],
    });
  }

  function openDepot() {
    if (shift) { say("Доставка", "Сначала закончи смену."); return; }
    if (job) { say("Доставка", `У тебя уже есть заказ: ${job.to.ref.name}.`); return; }
    const pool = markers.filter((m) => m.ref && m.kind !== "depot" && m.kind !== "station" && Math.hypot(m.x - P.x, m.z - P.z) > 60);
    const to = pool[Math.floor(Math.random() * pool.length)];
    const dist = Math.hypot(to.x - P.x, to.z - P.z);
    const reward = Math.round(120 + dist * 2.2), time = Math.round(dist / 5 + 18);
    const name = to.ref.name;
    dialog({
      title: "Доставка",
      text: `Заказ в «${name}». Время ${time} с. Серую посылку копам лучше не показывать: если стопнут, отберут и добавят розыск.`,
      options: [
        { label: `Обычная, ${fmt(reward)}`, main: true, fn: () => { job = { to, pay: reward, gray: false, left: time }; api.toast("Беги, время пошло"); } },
        { label: "Смена почтальона", sub: "4 адреса, 70 за каждый и 200 сверху за скорость", fn: startPost },
        { label: `Серая, ${fmt(reward * 2.5)}`, sub: "розыск +1", fn: () => { job = { to, pay: Math.round(reward * 2.5), gray: true, left: time }; addHeat(1); api.toast("Не попадись"); } },
        { label: "Не сейчас" },
      ],
    });
  }

  // ───────── частные дома ─────────
  const HOUSE_REOPEN = 240;
  const houseClosed = (h) => (Date.now() - (C.shops["h:" + h.id] || 0)) / 1000 < HOUSE_REOPEN;
  const rent = (h) => { const st = C.houses[h.id]; return st ? Math.min(h.rate * 60, h.rate * ((Date.now() - st.last) / 60000)) : 0; };
  function openPrivate(h) {
    if (C.houses[h.id]) {
      const r = rent(h);
      dialog({
        title: h.name,
        text: `Твой дом. Сейф тут добавляет ${fmt(h.safe)} к общему. Жильцы платят ${fmt(h.rate)} в минуту, накопилось ${fmt(r)}.`,
        options: [
          { label: `Забрать аренду ${fmt(r)}`, main: true, disabled: r < 1, fn: () => { C.cash += Math.floor(r); C.houses[h.id].last = Date.now(); api.persist(); api.toast(`+${fmt(r)} налом`); } },
          { label: "Уйти" },
        ],
      });
      return;
    }
    const closed = houseClosed(h);
    dialog({
      title: h.name,
      text: closed
        ? "После налёта хозяева сменили замки и сидят дома. Приходи позже."
        : `Частный дом. Хозяева на работе, во дворе тихо. Купишь, и он станет твоим: больше места в сейфе и аренда ${fmt(h.rate)} в минуту.`,
      options: [
        { label: `Купить за ${fmt(h.price)}`, main: closed, disabled: money() < h.price, fn: () => {
          if (!pay(h.price)) return;
          C.houses[h.id] = { last: Date.now() }; api.persist(); refreshMarkers(); api.sfx.big();
          api.toast(`${h.name} теперь твой`, 2000);
        } },
        ...(closed ? [] : [{ label: "Обнести", main: true, sub: `нужна отмычка, у тебя ${C.picks}`, fn: () => {
          dutyCrime();
          lockpick({ title: "Дверь: " + h.name, tol: 11, onWin: () => holdup({
            id: "h:" + h.id, name: h.name, base: 30, rate: 40 + h.rate * 2, goods: 60 + h.rate * 4, aMin: 2.5, aMax: 6,
            warn: "Наверху скрипнула кровать, хозяин дома", goodsWord: "вещей на",
          }) });
        } }]),
        { label: "Уйти" },
      ],
    });
  }

  // ───────── свои тачки ─────────
  function openDealer() {
    dialog({
      title: "Автосалон",
      text: "Своя тачка законная: на разборку её не сдашь, зато копы её не отберут. Чем дороже, тем быстрее. Полиция разгоняется до 14, всё что быстрее, от неё уйдёт.",
      options: [
        ...RIDES.map((r) => {
          const own = C.garage.includes(r.id);
          if (own) return { label: r.name, sub: C.ride === r.id ? "ездишь на ней" : `твоя, скорость ${r.speed}, выбрать`, disabled: C.ride === r.id, fn: () => { C.ride = r.id; api.persist(); api.toast(`Теперь ездишь на «${r.name}»`); openDealer(); } };
          return { label: `${r.name} за ${fmt(r.price)}`, sub: `скорость ${r.speed}`, disabled: money() < r.price, fn: () => {
            if (!pay(r.price)) return;
            C.garage.push(r.id); C.ride = r.id; api.persist(); api.sfx.big();
            api.toast(`«${r.name}» твоя. Кнопка с машинкой вверху вызывает её`, 2600);
            openDealer();
          } };
        }),
        { label: "Уйти" },
      ],
    });
  }
  function ownCarToggle() {
    if (paused) return;
    if (P.car?.own) { exitCar(false); return; }
    if (P.car) { api.toast("Ты уже за рулём", 1200); return; }
    if (shift && shift.kind !== "post") { api.toast("Ты на смене", 1200); return; }
    const r = RIDES.find((x) => x.id === C.ride) || RIDES.find((x) => x.id === C.garage[0]);
    if (!r) return;
    const { g } = buildCar(r.color, false, r.shape);
    enterCar({ g, own: true, speed: r.speed, open: true, x: P.x, z: P.z, dir: P.dir });
    api.toast(`«${r.name}» подана`, 1200);
  }
  ui.carBtn.addEventListener("click", ownCarToggle);

  // ───────── работа ─────────
  const busy = () => !!(shift || job || P.car);
  const farMarkers = (from, d) => markers.filter((m) => m.ref && m !== from && m.kind !== "taxi" && Math.hypot(m.x - from.x, m.z - from.z) > d);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function startCop() {
    shift = { kind: "cop", left: 150, caught: 0, thieves: [] };
    for (let k = 0; k < 3; k++) {
      const n = spawnNpc("thief");
      for (let tries = 0; tries < 20 && Math.hypot(n.x - P.x, n.z - P.z) < 30; tries++) {
        const pts = perim(Math.floor(Math.random() * N), Math.floor(Math.random() * N));
        n.pts = pts; n.x = pts[0][0]; n.z = pts[0][1];
      }
      n.state = "rob"; n.speed = 3.2;
      shift.thieves.push(n);
    }
    heat = 0; calmAll(); refreshHero();
    api.toast("Форма твоя. Лови воров", 1800);
  }

  function startPost() {
    const stops = [];
    let at = { x: P.x, z: P.z }, path = 0;
    const pool = markers.filter((m) => m.ref && m.kind !== "depot" && m.kind !== "taxi");
    for (let k = 0; k < 4; k++) {
      const cand = pool.filter((m) => !stops.includes(m)).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).slice(1, 5);
      const m = pick(cand);
      path += Math.hypot(m.x - at.x, m.z - at.z);
      stops.push(m); at = m;
    }
    shift = { kind: "post", stops, i: 0, left: Math.round(path / 5.5 + 25), earned: 0 };
    api.toast("Сумка с письмами твоя. Первый адрес на карте", 1800);
  }

  function startTaxi() {
    const { g } = buildCar("#ffd23f", false);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.4), std({ map: labelTex("Такси", "#1b1b1f", "#ffd23f"), emissive: "#ffd23f", emissiveIntensity: 0.3 }));
    top.position.set(0, 1.78, 0.2);
    g.add(top);
    const car = { g, taxi: true, open: true, x: P.x, z: P.z, dir: 0 };
    const pass = makeHuman({ top: pick(LOOKS).top, pants: "#33363c", skin: "#3a2a20" });
    scene.add(pass.root);
    shift = { kind: "taxi", car, pass, earned: 0, left: 0 };
    [P.x, P.z] = [P.x, P.z + 3.5];
    enterCar(car);
    nextFare();
    api.toast("Смена началась. Клиент ждёт", 1800);
  }
  function nextFare() {
    shift.stage = "pickup";
    shift.from = pick(farMarkers({ x: P.x, z: P.z }, 35));
    shift.pass.root.visible = true;
    shift.pass.root.position.set(shift.from.x + 1.2, 0, shift.from.z + 0.6);
  }

  function endShift(msg, fired) {
    const sh = shift;
    if (!sh) return;
    shift = null;
    if (sh.kind === "cop") {
      for (const n of npcs) if (n.thief) { n.dead = true; scene.remove(n.rig.root); }
      refreshHero();
    }
    if (sh.kind === "taxi") {
      if (P.car === sh.car) { P.car = null; hero.root.visible = true; }
      scene.remove(sh.car.g); scene.remove(sh.pass.root);
    }
    if (fired) addHeat(2);
    api.persist();
    api.toast(msg, 2400);
  }
  // преступление на смене: увольняют на месте
  function dutyCrime() {
    if (shift?.kind === "cop") endShift("Спалился в форме. Уволили, розыск вырос", true);
  }

  function openTaxi() {
    dialog({
      title: "Стоянка такси",
      text: "Диспетчер: «Машина заправлена. Вози клиентов, плачу за каждую поездку. Довёз быстро — клиент оставит чаевые»",
      options: [
        { label: "Сесть за руль", main: true, disabled: busy(), sub: busy() ? "сначала закончи другое дело" : "", fn: startTaxi },
        { label: "Не сейчас" },
      ],
    });
  }

  function updateShift(dt) {
    const sh = shift;
    sh.left -= dt;
    if (sh.kind === "cop") {
      if (sh.left <= 0) endShift(`Смена кончилась. Поймал ${sh.caught} из 3`);
    } else if (sh.kind === "post") {
      const m = sh.stops[sh.i];
      if (Math.hypot(P.x - m.x, P.z - m.z) < 2.6) {
        C.cash += 70; sh.earned += 70; sh.i++; api.sfx.coin();
        if (sh.i >= sh.stops.length) {
          const bonus = sh.left > 0 ? 200 : 0;
          C.cash += bonus;
          endShift(`Почта разнесена: +${fmt(sh.earned + bonus)}` + (bonus ? ", с бонусом за скорость" : ""));
        } else api.toast(`Письмо вручено, +70. Дальше: ${sh.stops[sh.i].ref.name}`, 1600);
      }
    } else if (sh.kind === "taxi") {
      if (sh.stage === "pickup") {
        if (Math.hypot(P.x - sh.from.x, P.z - sh.from.z) < 4.5) {
          sh.pass.root.visible = false;
          sh.to = pick(farMarkers(sh.from, 50));
          const d = Math.hypot(sh.to.x - sh.from.x, sh.to.z - sh.from.z);
          sh.fare = Math.round(60 + d * 1.4); sh.left = Math.round(d / 9 + 12); sh.stage = "ride";
          api.toast(`Клиент сел. Вези в «${sh.to.ref.name}»`, 1800);
        }
      } else if (Math.hypot(P.x - sh.to.x, P.z - sh.to.z) < 4.5) {
        const tip = sh.left > 0 ? Math.round(sh.fare * 0.4) : 0;
        const v = sh.fare + tip;
        C.cash += v; sh.earned += v; api.sfx.big(); api.persist();
        api.toast(`Поездка +${fmt(sh.fare)}` + (tip ? `, чаевые +${fmt(tip)}` : ", без чаевых, долго ехал"), 1800);
        nextFare();
      }
    }
  }

  function catchThief(n) {
    n.dead = true; scene.remove(n.rig.root);
    const v = THIEF_PAY;
    C.cash += v; shift.caught++; api.sfx.big(); api.persist();
    if (shift.caught >= 3) { C.cash += 150; endShift(`Все трое пойманы. +${fmt(v)} и премия 150`); }
    else api.toast(`Задержан, +${v}`, 1500);
  }

  function openChop() {
    say("Разборка Бульдога", "Бульдог: «Пригони тачку, заплачу налом. Красные дороже, чёрные ещё дороже. Только без хвоста».");
  }

  function chopCar() {
    const c = P.car;
    const angry = C.gang.sport.anger > 0.5;
    const v = Math.round(c.value * (angry ? 0.6 : 1));
    exitCar(true);
    C.cash += v; api.persist(); api.sfx.big();
    api.toast(angry ? `Бульдог зол на тебя и платит меньше: +${fmt(v)}` : `Тачка сдана, +${fmt(v)}`, 2200);
    event("chop");
  }

  function enterCar(c) {
    P.car = c; c.open = true;
    hero.root.visible = false;
  }
  function exitCar(remove) {
    const c = P.car;
    if (!c) return;
    P.car = null;
    hero.root.visible = true;
    if (c.own) { scene.remove(c.g); return; }
    if (remove) placeCar(c);
    else { c.x = P.x; c.z = P.z; c.dir = P.dir; [P.x, P.z] = collide(P.x + Math.cos(P.dir) * 1.8, P.z - Math.sin(P.dir) * 1.8, 0.4); }
  }
  function stealCar(c) {
    if (shift) { api.toast("Ты на смене, не до этого", 1400); return; }
    if (c.open) { enterCar(c); return; }
    lockpick({ title: "Угон", tol: 12, quit: "Отойти",
      onWin: () => { enterCar(c); addHeat(0.8); api.sfx.big(); api.toast("Заводится. Гони на разборку", 1800); },
    });
  }

  // ───────── банды ─────────
  function angerGang(g, v) {
    C.gang[g].anger = Math.min(5, C.gang[g].anger + v);
    for (const n of npcs) if (n.gang === g && n.state !== "down") { n.state = "hunt"; n.cool = 0; }
  }

  function gangStop(n) {
    const g = n.gang, O = OWNERS[g], st = C.gang[g];
    const angry = st.anger > 0.5;
    const toll = Math.max(50, Math.round(C.cash * 0.3 + (angry ? st.anger * 250 : 0)));
    n.state = "walk"; n.cool = 12;
    dialog({
      title: O.gang,
      text: angry
        ? `${O.boss} передаёт привет. «Ты обнёс нашу точку. Гони ${fmt(toll)}, или ляжешь прямо тут».`
        : `«Опа, ты на нашей земле. Тут платят ${O.bossTo}. Гони ${fmt(toll)} и гуляй».`,
      options: [
        { label: `Отдать ${fmt(toll)}`, disabled: C.cash < toll, fn: () => { C.cash -= toll; st.paid = Date.now() + 180000; st.anger = 0; api.persist(); api.toast("Заплатил. Три минуты не тронут"); } },
        { label: "Драться", main: true, sub: "долби кнопку", fn: () => fight(n) },
        { label: "Свалить", sub: "побежит за тобой", fn: () => { n.cool = 1.5; n.state = "hunt"; } },
      ],
    });
  }

  function fight(n) {
    const g = n.gang, O = OWNERS[g];
    mash({ title: "Драка: " + O.gang, text: "Долби «Бей», пока шкала не дойдёт до конца.", quit: "Убежать",
      onWin: () => {
        const v = 80 + Math.floor(Math.random() * 180);
        C.cash += v; C.gang[g].beaten++; C.gang[g].anger = Math.min(5, C.gang[g].anger + 0.5);
        n.state = "down"; n.t = 40;
        addHeat(0.6); api.persist(); api.sfx.big();
        api.toast(`Уложил. Карманы его: +${fmt(v)}`, 1800);
        event("fight");
      },
      onFail: () => {
        const lost = Math.floor(C.cash * 0.5);
        C.cash -= lost; n.state = "walk"; n.cool = 20; api.persist(); api.sfx.hit();
        api.toast(`Отпинали и вытрясли ${fmt(lost)}`, 2000);
      },
    });
  }

  function alertCops(radius) {
    for (const n of npcs) if (n.cop && Math.hypot(n.x - P.x, n.z - P.z) < radius) { n.state = "chase"; n.cool = 0; }
  }
  function sendCars(k) {
    [...pcars].sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, k).forEach((pc) => { pc.state = "chase"; pc.cool = 0; });
  }

  // ───────── остановка копом ─────────
  function calm(cop) { cop.cool = 25; cop.state = cop.car ? "back" : "walk"; }
  function calmAll() {
    for (const n of npcs) if (n.cop && n.state === "chase") { n.state = "walk"; n.cool = 12; }
    for (const pc of pcars) if (pc.state === "chase") { pc.state = "back"; pc.cool = 12; }
  }
  function stopped(cop) {
    const notes = [];
    if (P.car?.taxi) { endShift("Смену сорвали"); notes.push("Смену таксиста сорвали."); }
    if (P.car?.own) exitCar(false);
    if (P.car) { exitCar(true); notes.push("Тачку забрали на штрафстоянку."); addHeat(0.5); }
    if (job?.gray) { job = null; notes.push("Серую посылку нашли и отобрали."); addHeat(1); }
    const checkOnly = heat < 0.5;
    const cash = C.cash;
    const bribe = Math.round(60 + heat * 90 + cash * 0.1);
    const lieChance = Math.max(0.1, 0.65 - heat * 0.12 + (cash < 100 ? 0.15 : 0));
    const bribeChance = Math.max(0.15, 0.9 - heat * 0.12);
    const jail = () => {
      const fine = Math.max(50, Math.round(save.coins * 0.1));
      const lost = C.cash, goods = C.goods;
      C.cash = 0; C.goods = 0; save.coins = Math.max(0, save.coins - fine); heat = 0; job = null; calmAll(); api.persist();
      say("Отделение", `Кравец забрал ${fmt(lost)} налика${goods ? " и весь хабар" : ""}, выписал штраф ${fmt(fine)} из сейфа. Отпустили утром.`);
      const st = markerOf("station");
      P.x = st.x + 2; P.z = st.z + 3;
    };
    const free = (msg) => { heat = 0; calm(cop); calmAll(); api.persist(); api.toast(msg, 1800); event("stopfree"); };
    dialog({
      title: checkOnly ? "Проверка документов" : "Стоять, полиция",
      text: (checkOnly
        ? `Патрульный: «Документы. Что в карманах?» В кармане ${fmt(cash)}.`
        : `Майор Кравец: «Попался, шустрый. Сам всё отдашь или поедем в отделение?» В кармане ${fmt(cash)}.`) + (notes.length ? " " + notes.join(" ") : ""),
      options: [
        { label: `Отдать налик (${fmt(cash)})`, disabled: cash < 1, fn: () => { C.cash = 0; heat = 0; calm(cop); calmAll(); api.persist(); api.toast("Отдал всё, отпустили"); } },
        { label: `Сунуть взятку ${fmt(bribe)}`, sub: `шанс ${Math.round(bribeChance * 100)}%`, disabled: cash < bribe, fn: () => {
          C.cash -= bribe;
          if (Math.random() < bribeChance) free("Взял и отвернулся");
          else { api.toast("Взятку взял, а тебя всё равно забрал", 1800); jail(); }
        } },
        { label: "Наплести, что ты курьер", sub: `шанс ${Math.round(lieChance * 100)}%`, fn: () => {
          if (Math.random() < lieChance) free("Поверил. Иди, курьер");
          else jail();
        } },
        { label: "Рвануть", main: true, sub: "погоня: добеги до тайника с наликом", fn: () => {
          calm(cop);
          api.startChase(C.cash, (escaped, kept) => {
            if (escaped) { C.cash = kept; free("Ушёл от погони"); }
            else jail();
          });
        } },
      ],
    });
  }

  // ───────── пока тебя не было и пока ты тут ─────────
  function raid(b, st, share) {
    const reg = register(b);
    const lost = Math.floor(reg * share);
    if (lost > 0) st.last += (lost / bizRate(b, st)) * 60000;
    return lost;
  }
  function offlineEvents() {
    const away = (Date.now() - (C.lastSeen || Date.now())) / 3600000;
    const lines = [];
    for (const b of BUSINESSES) {
      const st = C.biz[b.id];
      if (!st) continue;
      const chance = Math.min(0.8, away * 0.12) * (1 - st.guard * 0.3);
      if (Math.random() < chance) {
        const lost = raid(b, st, 0.5);
        const who = OWNERS[GANGS[Math.floor(Math.random() * 2)]].gang;
        if (lost > 0) lines.push(`${b.name}: ${who} обнесли на ${fmt(lost)}`);
      }
    }
    C.lastSeen = Date.now();
    api.persist();
    if (lines.length) say("Пока тебя не было", "Гриша: " + lines.join(". ") + ". Найми охрану.");
  }

  // ───────── управление ─────────
  const joy = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
  ui.joy.addEventListener("pointerdown", (e) => {
    joy.id = e.pointerId; ui.joy.setPointerCapture(e.pointerId);
    const r = ui.joy.getBoundingClientRect();
    joy.x = r.left + r.width / 2; joy.y = r.top + r.height / 2;
    moveJoy(e);
  });
  const moveJoy = (e) => {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.x, dy = e.clientY - joy.y;
    const m = Math.hypot(dx, dy), max = 46;
    if (m > max) { dx *= max / m; dy *= max / m; }
    joy.dx = dx / max; joy.dy = dy / max;
    ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  ui.joy.addEventListener("pointermove", moveJoy);
  const endJoy = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.dx = joy.dy = 0; ui.knob.style.transform = ""; };
  ui.joy.addEventListener("pointerup", endJoy);
  ui.joy.addEventListener("pointercancel", endJoy);
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    if (!active || e.target instanceof HTMLInputElement) return;
    keys.add(e.key.toLowerCase());
    if ((e.key === "e" || e.key === "у" || e.key === "Enter") && action && !paused) action.fn();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  ui.act.addEventListener("click", () => { if (action && !paused) action.fn(); });

  // ───────── кадр ─────────
  let active = false;
  function enter() {
    active = true;
    ui.hud.hidden = false;
    refreshHero(); refreshMarkers(); updateHud();
    if (P.car) hero.root.visible = false;
    if (!C.intro) {
      C.intro = true; api.persist();
      let k = 0;
      const step = () => dialog({ title: k === 0 ? "Хапуга. Глава 1" : "Хапуга", text: INTRO[k], options: [{ label: k < INTRO.length - 1 ? "Дальше" : "Погнали", main: true, fn: () => { k++; if (k < INTRO.length) step(); } }] });
      step();
    } else offlineEvents();
  }
  function leave() {
    active = false; ui.hud.hidden = true;
    if (dlgCleanup) { dlgCleanup(); dlgCleanup = null; }
    ui.dlg.hidden = true; paused = false;
    C.lastSeen = Date.now(); api.persist();
  }

  function collide(x, z, r) {
    for (const s of solids) {
      const cx = Math.max(s.x0, Math.min(x, s.x1)), cz = Math.max(s.z0, Math.min(z, s.z1));
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 0.0001) { x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
        else { const l = x - s.x0, rr = s.x1 - x, t = z - s.z0, b = s.z1 - z; const m = Math.min(l, rr, t, b); if (m === l) x = s.x0 - r; else if (m === rr) x = s.x1 + r; else if (m === t) z = s.z0 - r; else z = s.z1 + r; }
      }
    }
    const lim = HALF + 8;
    return [Math.max(-lim, Math.min(lim, x)), Math.max(-lim, Math.min(SECTOR.z1 + 4, z))];
  }
  const turn = (from, to, k) => { let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return from + d * k; };

  function updatePcar(pc, dt) {
    pc.cool = Math.max(0, pc.cool - dt);
    const dp = Math.hypot(P.x - pc.x, P.z - pc.z);
    const sees = shift?.kind !== "cop" && pc.cool <= 0 && ((heat >= 2 && dp < 16 + heat * 3) || (P.car && heat >= 1 && dp < 22));
    if (pc.state !== "chase" && sees) { pc.state = "chase"; api.toast("Мигалки за спиной", 1000); }
    if (pc.state === "chase") {
      if (dp > 45) { pc.state = "back"; return false; }
      const sp = Math.min(14.5, (P.car ? 11.5 : 8.6) + heat * 0.5);
      pc.dir = turn(pc.dir, Math.atan2(-(P.x - pc.x), -(P.z - pc.z)), Math.min(1, dt * 5));
      [pc.x, pc.z] = collide(pc.x - Math.sin(pc.dir) * sp * dt, pc.z - Math.cos(pc.dir) * sp * dt, 1.2);
      if (dp < 2.6) { stopped(pc); return true; }
      return false;
    }
    if (pc.state === "back") {
      // к ближайшему перекрёстку, потом снова патруль
      const k = Math.max(0, Math.min(N, Math.round((pc.x + HALF) / PITCH))), l = Math.max(0, Math.min(N, Math.round((pc.z + HALF) / PITCH)));
      const tx = nodePos(k), tz = nodePos(l), d = Math.hypot(tx - pc.x, tz - pc.z);
      if (d < 1) { pc.state = "patrol"; pc.a = pc.b = [k, l]; pc.t = 1; return false; }
      pc.dir = turn(pc.dir, Math.atan2(-(tx - pc.x), -(tz - pc.z)), Math.min(1, dt * 5));
      [pc.x, pc.z] = collide(pc.x - Math.sin(pc.dir) * 8 * dt, pc.z - Math.cos(pc.dir) * 8 * dt, 1.2);
      return false;
    }
    // патруль от перекрёстка к перекрёстку, по правой полосе
    if (pc.t >= 1) {
      const [k, l] = pc.b;
      const opts = [[k + 1, l], [k - 1, l], [k, l + 1], [k, l - 1]].filter(([a, b]) => a >= 0 && a <= N && b >= 0 && b <= N && !(a === pc.a[0] && b === pc.a[1]));
      pc.a = pc.b; pc.b = opts[Math.floor(Math.random() * opts.length)]; pc.t = 0;
    }
    pc.t += (8 / PITCH) * dt;
    const ax = nodePos(pc.a[0]), az = nodePos(pc.a[1]), bx = nodePos(pc.b[0]), bz = nodePos(pc.b[1]);
    const ux = Math.sign(bx - ax), uz = Math.sign(bz - az);
    const t = Math.min(1, pc.t);
    pc.x = ax + (bx - ax) * t - uz * 2.6;
    pc.z = az + (bz - az) * t + ux * 2.6;
    pc.dir = turn(pc.dir, Math.atan2(-ux, -uz), Math.min(1, dt * 6));
    return false;
  }

  function update(dt) {
    if (paused) return;
    // ход: пешком или на угнанной тачке
    let mx = joy.dx, mz = joy.dy;
    if (keys.has("a") || keys.has("arrowleft") || keys.has("ф")) mx -= 1;
    if (keys.has("d") || keys.has("arrowright") || keys.has("в")) mx += 1;
    if (keys.has("w") || keys.has("arrowup") || keys.has("ц")) mz -= 1;
    if (keys.has("s") || keys.has("arrowdown") || keys.has("ы")) mz += 1;
    const m = Math.min(1, Math.hypot(mx, mz));
    P.moving = m > 0.08;
    if (P.moving) {
      const sp = P.car ? (P.car.speed || 15) * m : 3 + 4.6 * m;
      const n = Math.hypot(mx, mz);
      [P.x, P.z] = collide(P.x + (mx / n) * sp * (P.car ? 1 : m) * dt, P.z + (mz / n) * sp * (P.car ? 1 : m) * dt, P.car ? 1.2 : 0.4);
      P.dir = turn(P.dir, Math.atan2(-mx, -mz), Math.min(1, dt * (P.car ? 7 : 12)));
      P.phase += dt * (4 + sp * 1.4);
    }

    if (shift) { updateShift(dt); if (paused) return; }
    // доставка
    if (job) {
      job.left -= dt;
      if (Math.hypot(P.x - job.to.x, P.z - job.to.z) < 2.6) {
        C.cash += job.pay; api.sfx.big(); api.toast(`Доставлено, +${fmt(job.pay)}`); job = null; api.persist(); event("courier");
      } else if (job.left <= 0) { api.toast("Опоздал, клиент отказался", 1800); job = null; }
    }

    // налёты банд на твои точки, пока ты в городе
    raidT -= dt;
    if (raidT <= 0) {
      raidT = 180 + Math.random() * 160;
      const mine = BUSINESSES.filter((b) => C.biz[b.id] && C.biz[b.id].guard < 3);
      if (mine.length) {
        const b = mine[Math.floor(Math.random() * mine.length)], st = C.biz[b.id];
        if (Math.random() > st.guard * 0.3) {
          const lost = raid(b, st, 0.4);
          if (lost > 0) { api.toast(`${OWNERS[GANGS[Math.floor(Math.random() * 2)]].gang} тряхнули «${b.name}» на ${fmt(lost)}. Найми охрану`, 2600); api.persist(); }
        }
      }
    }
    for (const g of GANGS) C.gang[g].anger = Math.max(0, C.gang[g].anger - dt / 150);

    let chased = false;
    action = null;
    let best = 99;
    const near = (d, a) => { if (d < best) { best = d; action = a; } };

    for (const pc of pcars) {
      if (updatePcar(pc, dt)) return;
      if (pc.state === "chase") chased = true;
    }

    // прохожие, копы и банды
    for (const n of npcs) {
      n.cool = Math.max(0, n.cool - dt);
      const dp = Math.hypot(P.x - n.x, P.z - n.z);
      if (n.state === "down") { n.t -= dt; if (n.t <= 0) { n.state = "walk"; n.cool = 15; } continue; }
      if (n.cop && shift?.kind === "cop") { /* свой */ }
      else if (n.cop) {
        const sees = heat >= 1 && dp < 6 + heat * 3;
        if (n.state !== "chase" && sees && n.cool <= 0) { n.state = "chase"; api.toast("Стоять", 900); }
        if (n.state === "chase") {
          chased = true;
          if (dp > 26) { n.state = "walk"; }
          else {
            const sp = 6.4 + heat * 0.25;
            n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z));
            [n.x, n.z] = collide(n.x + ((P.x - n.x) / dp) * sp * dt, n.z + ((P.z - n.z) / dp) * sp * dt, 0.4);
            n.phase += dt * 14;
            if (dp < (P.car ? 2.2 : 1.3)) { n.state = "walk"; stopped(n); return; }
            continue;
          }
        }
        // случайная проверка документов, если ты рядом и при деньгах
        if (heat < 1 && !P.car && dp < 2.2 && n.cool <= 0 && C.cash > 150) {
          n.cool = 40;
          if (Math.random() < 0.35) { stopped(n); return; }
        }
      } else if (n.thief) {
        if (n.dead) continue;
        if (n.state === "rob") {
          let w = n.target;
          if (!w || !w.hasBag || w.state !== "walk") {
            w = null; let bd = 1e9;
            for (const o of npcs) if (o.bag && o.hasBag && o.state === "walk") { const d = Math.hypot(o.x - n.x, o.z - n.z); if (d < bd) { bd = d; w = o; } }
            n.target = w;
          }
          if (w) {
            const d = Math.hypot(w.x - n.x, w.z - n.z);
            if (d < 1) {
              w.hasBag = false; w.bag.visible = false; w.state = "flee"; w.t = 3; w.dir = n.dir;
              n.state = "run";
              if (dp < 40) api.toast("Вор вырвал сумку", 1200);
            } else {
              n.dir = Math.atan2(-(w.x - n.x), -(w.z - n.z));
              [n.x, n.z] = collide(n.x + ((w.x - n.x) / d) * 3.2 * dt, n.z + ((w.z - n.z) / d) * 3.2 * dt, 0.4);
            }
          }
          if (dp < 9) n.state = "run";
        } else {
          // убегает от игрока, немного петляя
          const a = Math.atan2(n.x - P.x, n.z - P.z) + Math.sin(n.phase * 0.15) * 0.6;
          const sp = dp < 20 ? 6.3 : 3;
          n.dir = Math.atan2(-Math.sin(a), -Math.cos(a));
          [n.x, n.z] = collide(n.x + Math.sin(a) * sp * dt, n.z + Math.cos(a) * sp * dt, 0.4);
        }
        n.phase += dt * 12;
        if (dp < 1.3) catchThief(n);
        continue;
      } else if (n.gang) {
        const st = C.gang[n.gang];
        const wants = !P.car && shift?.kind !== "cop" && n.cool <= 0 && ((st.anger > 0.5 && dp < 14) || (dp < 7 && C.cash >= 100 && Date.now() > st.paid));
        if (n.state === "walk" && wants) n.state = "hunt";
        if (n.state === "hunt") {
          if (dp > 22 || P.car) { n.state = "walk"; }
          else if (n.cool <= 0) {
            const sp = st.anger > 0.5 ? 6 : 4.6;
            n.dir = Math.atan2(-(P.x - n.x), -(P.z - n.z));
            [n.x, n.z] = collide(n.x + ((P.x - n.x) / dp) * sp * dt, n.z + ((P.z - n.z) / dp) * sp * dt, 0.4);
            n.phase += dt * 12;
            if (dp < 1.4) { gangStop(n); return; }
            continue;
          } else continue;
        }
        if (!P.car && dp < 1.9) near(dp, { label: "Наехать", fn: () => fight(n) });
      } else if (n.state === "flee") {
        n.t -= dt;
        n.x += -Math.sin(n.dir) * 5 * dt; // бежит туда, куда смотрит
        n.z += -Math.cos(n.dir) * 5 * dt;
        [n.x, n.z] = collide(n.x, n.z, 0.4);
        n.phase += dt * 14;
        if (n.t <= 0) { n.state = "walk"; }
        continue;
      }
      // ходьба вокруг квартала
      const nk = (n.k + n.cw + 4) % 4;
      const [tx, tz] = n.pts[nk];
      const dx = tx - n.x, dz = tz - n.z, dd = Math.hypot(dx, dz);
      if (dd < 0.3) n.k = nk;
      else {
        n.x += (dx / dd) * n.speed * dt; n.z += (dz / dd) * n.speed * dt;
        n.dir = Math.atan2(-dx, -dz);
      }
      n.phase += dt * n.speed * 4.5;
      if (n.bag && !n.hasBag) { n.t += dt; if (n.t > 60) { n.hasBag = true; n.bag.visible = true; n.t = 0; } }

      // карманка: со спины, близко
      if (n.bag && n.hasBag && !P.car && dp < 1.9) {
        const fx = -Math.sin(n.dir), fz = -Math.cos(n.dir);
        const behind = ((P.x - n.x) * fx + (P.z - n.z) * fz) / dp < -0.2;
        near(dp, { label: "Тянуть сумку", fn: () => pickpocket(n, behind) });
      }
    }
    for (let k = npcs.length - 1; k >= 0; k--) if (npcs[k].dead) npcs.splice(k, 1);
    if (!chased) heat = Math.max(0, heat - dt * 0.05);

    // тачки
    if (P.car?.taxi) near(50, { label: "Закончить смену", fn: () => endShift(`Смена такси закрыта, заработал ${fmt(shift.earned)}`) });
    else if (P.car) {
      const ch = markerOf("chop");
      if (!P.car.own && Math.hypot(P.x - ch.x, P.z - ch.z) < 5) near(0, { label: "Сдать тачку", fn: chopCar });
      else near(50, { label: "Выйти из тачки", fn: () => exitCar(false) });
    } else {
      for (const c of cars) {
        const d = Math.hypot(P.x - c.x, P.z - c.z);
        if (d < 2.8) near(d + 0.5, { label: c.open ? "Сесть в тачку" : `Угнать тачку (отмычек ${C.picks})`, fn: () => stealCar(c) });
      }
    }

    // круги
    for (const mk of markers) {
      mk.ring.rotation.z += dt;
      if (P.car) continue;
      const d = Math.hypot(P.x - mk.x, P.z - mk.z);
      if (d >= 1.8) continue;
      if (mk.kind === "home") near(d, { label: "Зайти домой", fn: openHome });
      else if (mk.kind === "biz") near(d, { label: mk.ref.name, fn: () => openBiz(mk.ref) });
      else if (mk.kind === "shop") near(d, { label: mk.ref.name, fn: () => openShop(mk.ref) });
      else if (mk.kind === "station") near(d, { label: "Отделение", fn: openStation });
      else if (mk.kind === "depot") near(d, { label: "Доставка", fn: openDepot });
      else if (mk.kind === "chop") near(d, { label: "Разборка", fn: openChop });
      else if (mk.kind === "taxi") near(d, { label: "Такси", fn: openTaxi });
      else if (mk.kind === "house") near(d, { label: mk.ref.name, fn: () => openPrivate(mk.ref) });
    }
    if (Math.random() < dt) refreshMarkers(); // магазины открываются сами
    updateHud();
  }

  function pickpocket(n, behind) {
    dutyCrime();
    if (behind && Math.random() < 0.9) {
      const v = 15 + Math.floor(Math.random() * 45) + Math.floor(heat * 10);
      C.cash += v; n.hasBag = false; n.bag.visible = false; n.t = 0;
      const phone = Math.random() < 0.3 ? 60 + Math.floor(Math.random() * 90) : 0;
      C.goods += phone;
      addHeat(0.8);
      api.sfx.big(); api.toast(`Чистая работа +${v}` + (phone ? `, телефон в хабар +${phone}` : ""));
      api.persist();
      event("pickpocket");
    } else {
      addHeat(1.4);
      api.sfx.hit(); api.toast("Спалился, орёт на всю улицу", 1600);
      alertCops(30);
    }
    n.state = "flee"; n.t = 3; n.dir = Math.atan2(-(n.x - P.x), -(n.z - P.z));
  }

  // ───────── цель: столб света и кружок на карте ─────────
  function currentTarget() {
    if (shift?.kind === "post") return shift.stops[shift.i];
    if (shift?.kind === "taxi") return shift.stage === "pickup" ? shift.from : shift.to;
    if (shift) return null;
    if (job) return job.to;
    const q = QUESTS[C.quest];
    return q?.target ? markerOf(q.target) : null;
  }
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#ffd23f", transparent: true, opacity: 0.28, depthWrite: false }));
  scene.add(beacon);

  // ───────── мини-карта ─────────
  function drawMap(now) {
    const c = mapCtx, S = ui.map.width, span = SECTOR.z1 + 6 + HALF + 8, k = S / span;
    const ox = (S - (HALF * 2 + 16) * k) / 2;
    const mx = (x) => (x + HALF + 8) * k + ox;
    const mz = (z) => (z + HALF + 8) * k;
    c.clearRect(0, 0, S, S);
    c.fillStyle = "rgba(23, 24, 28, 0.82)";
    c.fillRect(0, 0, S, S);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const [cx, cz] = blockCenter(i, j);
      c.fillStyle = special.get(i + "," + j)?.kind === "park" ? "#4d8a3f" : "#3e414b";
      c.fillRect(mx(cx - BLOCK / 2), mz(cz - BLOCK / 2), BLOCK * k, BLOCK * k);
    }
    c.fillStyle = "#3f6b34";
    c.fillRect(mx(-HALF), mz(SECTOR.z0), HALF * 2 * k, (SECTOR.z1 - SECTOR.z0) * k);
    c.fillStyle = "#55555c";
    for (const h of PRIVATE) c.fillRect(mx(h.x - 4.5), mz(h.z - 4), 9 * k, 8 * k);
    const target = currentTarget();
    for (const m of markers) { c.fillStyle = m.color || "#fff"; c.fillRect(mx(m.x) - 4, mz(m.z) - 4, 8, 8); }
    if (target && Math.floor(now / 350) % 2) {
      c.strokeStyle = "#ffb23f"; c.lineWidth = 3;
      c.beginPath(); c.arc(mx(target.x), mz(target.z), 11, 0, Math.PI * 2); c.stroke();
    }
    for (const n of npcs) {
      if (!n.cop && !n.gang && !n.thief) continue;
      c.fillStyle = n.cop ? "#5b8cff" : n.thief ? "#ff9a2f" : OWNERS[n.gang].dot;
      c.fillRect(mx(n.x) - 2.5, mz(n.z) - 2.5, 5, 5);
    }
    for (const pc of pcars) {
      c.fillStyle = Math.floor(now / 200) % 2 && pc.state === "chase" ? "#ff4140" : "#5b8cff";
      c.fillRect(mx(pc.x) - 5, mz(pc.z) - 5, 10, 10);
    }
    c.save();
    c.translate(mx(P.x), mz(P.z));
    c.rotate(-P.dir);
    c.fillStyle = "#ffffff";
    c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(-6, 7); c.closePath(); c.fill();
    c.restore();
  }

  function render(now) {
    camX += (P.x - camX) * 0.12; camZ += (P.z - camZ) * 0.12;
    const hgt = P.car ? 27 + Math.max(0, (P.car.speed || 15) - 15) * 0.7 : 21;
    camera.position.set(camX, hgt, camZ + hgt * 0.58);
    camera.lookAt(camX, 0, camZ - 1.5);
    sun.position.set(camX - 14, 30, camZ + 10);
    sun.target.position.set(camX, 0, camZ);

    hero.root.position.set(P.x, 0, P.z);
    hero.root.rotation.y = P.dir;
    pose(hero, P.phase, false, false, Math.min(1.4, C.cash / 1500));
    if (!P.moving) { hero.legs.forEach((l) => (l.rotation.x = 0)); hero.arms.forEach((a) => (a.rotation.x = 0)); }
    if (P.car) { P.car.x = P.x; P.car.z = P.z; P.car.dir = P.dir; P.car.g.position.set(P.x, 0, P.z); P.car.g.rotation.y = P.dir; }
    for (const c of cars) { c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.dir; }
    const blink = Math.floor(now / 160) % 2;
    for (const pc of pcars) {
      pc.g.position.set(pc.x, 0, pc.z);
      pc.g.rotation.y = pc.dir;
      const on = pc.state === "chase";
      pc.lights[0].emissiveIntensity = on ? (blink ? 3 : 0.2) : 0.5;
      pc.lights[1].emissiveIntensity = on ? (blink ? 0.2 : 3) : 0.5;
    }
    for (const n of npcs) {
      n.rig.root.position.set(n.x, n.state === "down" ? 0.25 : 0, n.z);
      n.rig.root.rotation.set(n.state === "down" ? -Math.PI / 2 : 0, n.dir, 0);
      pose(n.rig, n.phase, false, false, 0);
      if ((n.cop && n.state === "chase") || (n.gang && n.state === "hunt") || (n.thief && n.state === "run")) n.rig.arms[0].rotation.x = 1.5;
    }
    const tg = currentTarget();
    beacon.visible = !!tg;
    if (tg) beacon.position.set(tg.x, 20, tg.z);
    renderer.render(scene, camera);
    drawMap(now);
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.fov = w < h ? 62 : 45;
    camera.updateProjectionMatrix();
  }

  rebuildHome();
  refreshMarkers();

  return {
    enter, leave, update, render, resize,
    get active() { return active; },
    resetHero: refreshHero,
    _dbg: { P, npcs, PRIVATE, openDealer, ownCarToggle, get shift() { return shift; }, startCop, startPost, startTaxi, pcars, cars, markers, enterCar, winFight: (n) => { n.state = "down"; n.t = 40; C.gang[n.gang].beaten++; event("fight"); }, setHeat: (v) => { heat = v; }, get heat() { return heat; }, C, get job() { return job; }, get action() { return action; } },
  };
}
