// Город: свободная ходьба, сюжет, копы с остановками, дом, бизнесы и чужие кассы.
// 3D берётся из render3d.js (kit), погоня — это забег из game.js (api.startChase).

const $ = (s) => document.querySelector(s);

// ───────── карта ─────────
const N = 4;            // кварталов в ряд
const PITCH = 48;       // шаг кварталов
const BLOCK = 36;       // квартал вместе с тротуаром
const WALKW = 3;        // тротуар
const HALF = (N * PITCH) / 2;
const blockCenter = (i, j) => [(i - (N - 1) / 2) * PITCH, (j - (N - 1) / 2) * PITCH];

const HOME_BLOCK = [0, 0];
const HOME_LEVELS = [
  { name: "Подвал", safe: 500, price: 0, h: 3.5, w: 10, color: "#6b625a" },
  { name: "Комната в общаге", safe: 2000, price: 400, h: 13, w: 12, color: "#b5a58c" },
  { name: "Квартира", safe: 8000, price: 3000, h: 19, w: 13, color: "#c98a4b" },
  { name: "Дом", safe: 30000, price: 12000, h: 8, w: 15, color: "#d6b17a" },
  { name: "Особняк", safe: 150000, price: 50000, h: 11, w: 16, color: "#e7e3da" },
];

// rate: выручка в минуту на 1 уровне, cap: сколько максимум копится в кассе
const BUSINESSES = [
  { id: "shawa", name: "Шаурма у вокзала", price: 600, rate: 3, cap: 600, block: [1, 0], color: "#c8352e" },
  { id: "wash", name: "Автомойка", price: 2500, rate: 10, cap: 2400, block: [2, 1], color: "#3f6c8a" },
  { id: "pawn", name: "Ломбард Толика", price: 6000, rate: 22, cap: 5000, block: [3, 2], color: "#7a5a2a", npc: "Барыга Толик" },
  { id: "club", name: "Клуб «Подвал»", price: 15000, rate: 50, cap: 12000, block: [1, 3], color: "#5b2a6a", npc: "Барыга Толик" },
  { id: "auto", name: "Автосалон", price: 40000, rate: 120, cap: 30000, block: [3, 0], color: "#2f6b4a" },
];

const QUESTS = [
  { ev: "pickpocket", title: "Стащи сумку у прохожего", hint: "Подойди к прохожему со спины и жми «Тянуть сумку».", reward: 50,
    msg: "Гриша: Неплохо для первого раза. Налик в кармане копы могут отжать. Неси домой, в сейф." },
  { ev: "deposit", title: "Положи налик в сейф", hint: "Зелёный круг у твоего подвала.", reward: 0,
    msg: "Гриша: Подвал так себе, сейф маленький. Сними комнату." },
  { ev: "home1", title: "Сними комнату в общаге", hint: "Дом → улучшить до комнаты, 400.", reward: 100,
    msg: "Гриша: Теперь думай про своё дело. Шаурма у вокзала продаётся." },
  { ev: "buy:shawa", title: "Купи шаурму у вокзала", hint: "Жёлтый круг у ларька, 600.", reward: 150,
    msg: "Гриша: Касса капает сама. А ломбард Толика давно просится, чтобы его обнесли." },
  { ev: "rob:pawn", title: "Обнеси кассу ломбарда Толика", hint: "Красный круг у ломбарда. Потом не попадись.", reward: 300,
    msg: "Гриша: Толик в бешенстве. И майор Кравец теперь знает твоё лицо." },
  { ev: "stopfree", title: "Выкрутись, когда стопнут", hint: "Взятка, сказка про курьера или погоня. Только не отдавай всё.", reward: 200,
    msg: "Гриша: Живой и не в отделении. Пора на квартиру." },
  { ev: "home2", title: "Купи квартиру", hint: "Дом → улучшить до квартиры, 3000.", reward: 500,
    msg: "Гриша: Первая глава закрыта. Дальше клуб Толика и сам Кравец. Город твой, пока не поймали." },
];

const INTRO = [
  "Ты приехал в город с одной сумкой и чужими долгами.",
  "Дядя Гриша, старый друг отца, пустил тебя в подвал и сказал: «Город кормит шустрых. Начни с малого и не попадайся Кравцу».",
  "Майор Кравец держит этот район. Барыга Толик держит ломбард и клуб. А у тебя пока только подвал.",
];

export function createCity(kit, api) {
  const { THREE, renderer, makeHuman, pose, facadeMat, colorMat, M, boxUV, CELLS } = kit;
  const save = api.save;
  save.city = Object.assign({ cash: 0, home: 0, biz: {}, npc: {}, quest: 0, intro: false, lastSeen: Date.now() }, save.city || {});
  const C = save.city;

  // ───────── сцена ─────────
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e9a173");
  scene.fog = new THREE.Fog("#e9a173", 60, 170);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 400);
  scene.add(new THREE.HemisphereLight("#ffe2c4", "#4a4038", 1.3));
  const sun = new THREE.DirectionalLight("#ffd2a0", 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 80, HALF * 2 + 80), std({ color: "#3b3b3f" }));
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  scene.add(asphalt);

  // разметка улиц
  const lineMat = std({ color: "#d9d3c4" });
  for (let k = 0; k <= N; k++) {
    const c = -HALF + k * PITCH;
    for (let t = -HALF; t < HALF; t += 6) {
      const a = box(0.18, 0.02, 2.6, lineMat, c, 0.01, t);
      const b = box(2.6, 0.02, 0.18, lineMat, t, 0.01, c);
      scene.add(a, b);
    }
  }

  const solids = []; // { x0, x1, z0, z1 }
  const walkMat = std({ color: "#a39a88" });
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

  const palette = ["#a65a3a", "#c98a4b", "#7e6a55", "#b3433a", "#d6b17a", "#8d8a84", "#5e5a55", "#c7c1b5"];
  const special = new Map();
  special.set(HOME_BLOCK.join(), "home");
  for (const b of BUSINESSES) special.set(b.block.join(), b.id);

  const markers = []; // { kind, id, x, z, ring }
  const ringGeo = new THREE.RingGeometry(1.1, 1.5, 32);
  const ringMats = {
    home: new THREE.MeshBasicMaterial({ color: "#4cc178", transparent: true, opacity: 0.8 }),
    mine: new THREE.MeshBasicMaterial({ color: "#ffb23f", transparent: true, opacity: 0.8 }),
    sale: new THREE.MeshBasicMaterial({ color: "#f3eee6", transparent: true, opacity: 0.8 }),
    npc: new THREE.MeshBasicMaterial({ color: "#ff4140", transparent: true, opacity: 0.8 }),
  };

  let rnd = 1234567;
  const rand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  let homeMesh = null, homeLabel = null;
  const bizLabels = {};

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const [cx, cz] = blockCenter(i, j);
    const curb = box(BLOCK, 0.18, BLOCK, walkMat, cx, 0.09, cz);
    curb.receiveShadow = true;
    scene.add(curb);
    const inner = BLOCK - WALKW * 2;
    const sp = special.get(i + "," + j);
    // особое здание стоит у южного края квартала (к камере), остальные — обычные
    const parts = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [px, pz] of parts) {
      const bx = cx + px * inner / 4, bz = cz + pz * inner / 4;
      if (sp && px === -1 && pz === 1) continue;
      const h = 8 + Math.floor(rand() * 6) * 3;
      building(bx, bz, inner / 2 - 1.5, inner / 2 - 1.5, h, palette[Math.floor(rand() * palette.length)]);
    }
    if (sp) {
      const bx = cx - inner / 4, bz = cz + inner / 4;
      const mx = bx, mz = cz + BLOCK / 2 - 1.4;
      const ring = new THREE.Mesh(ringGeo, ringMats.sale);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(mx, 0.21, mz);
      scene.add(ring);
      markers.push({ kind: sp === "home" ? "home" : "biz", id: sp, x: mx, z: mz, ring, bx, bz });
    }
  }

  function rebuildHome() {
    const mk = markers.find((m) => m.kind === "home");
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
      const roof = new THREE.Mesh(new THREE.ConeGeometry(L.w * 0.78, 4, 4), std({ color: "#7a2f2a" }));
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

  for (const b of BUSINESSES) {
    const mk = markers.find((m) => m.id === b.id);
    building(mk.bx, mk.bz, 11, 11, 7, b.color);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(9, 1.6, 0.3), std({ map: labelTex(b.name, b.color), emissive: "#ffffff", emissiveIntensity: 0.15 }));
    sign.position.set(mk.bx, 5.6, mk.bz + 5.7);
    scene.add(sign);
  }

  function refreshMarkers() {
    for (const m of markers) {
      if (m.kind === "home") m.ring.material = ringMats.home;
      else {
        const b = BUSINESSES.find((x) => x.id === m.id);
        m.ring.material = C.biz[b.id] ? ringMats.mine : b.npc && !C.npc[b.id + ":taken"] ? ringMats.npc : ringMats.sale;
      }
    }
  }

  // ───────── игрок ─────────
  const P = { x: 0, z: 0, dir: 0, phase: 0, moving: false };
  {
    const mk = markers.find((m) => m.kind === "home");
    P.x = mk.x + 3; P.z = mk.z + 2;
  }
  let hero = makeHuman({ top: api.skinColor(), pants: "#2b2e36", skin: "#3a2a20", bag: true });
  scene.add(hero.root);
  function refreshHero() {
    scene.remove(hero.root);
    hero = makeHuman({ top: api.skinColor(), pants: "#2b2e36", skin: "#3a2a20", bag: true });
    scene.add(hero.root);
  }

  // ───────── прохожие и копы ─────────
  // ходят вокруг кварталов по тротуару
  const perim = (i, j) => {
    const [cx, cz] = blockCenter(i, j);
    const e = BLOCK / 2 - 1.3;
    return [[cx - e, cz - e], [cx + e, cz - e], [cx + e, cz + e], [cx - e, cz + e]];
  };
  const LOOKS = [
    { top: "#8a3b5c", pants: "#2a2d3a", bag: "#c98a2e" },
    { top: "#3f6c8a", pants: "#3a3a3a", bag: "#7a2f2a" },
    { top: "#c7b48a", pants: "#4a3a2a", bag: "#222326" },
    { top: "#5b7a4a", pants: "#25272c", bag: "#d0c7ad" },
    { top: "#d0c7ad", pants: "#33363c", bag: "#8a3b5c" },
  ];
  const handbagGeo = new THREE.BoxGeometry(0.34, 0.28, 0.14);
  const npcs = [];
  function spawnWalker(cop) {
    const i = Math.floor(rand() * N), j = Math.floor(rand() * N);
    const pts = perim(i, j);
    const k = Math.floor(rand() * 4);
    const look = LOOKS[Math.floor(rand() * LOOKS.length)];
    const rig = cop
      ? makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#2a2018", cop: true })
      : makeHuman({ top: look.top, pants: look.pants, skin: "#3a2a20" });
    let bag = null;
    if (!cop) {
      bag = new THREE.Mesh(handbagGeo, colorMat(look.bag));
      bag.position.set(0.36, 0.25, 0.05);
      rig.torso.add(bag);
    }
    scene.add(rig.root);
    const n = { rig, bag, cop, pts, k, cw: rand() < 0.5 ? 1 : -1, x: pts[k][0], z: pts[k][1], dir: 0, phase: rand() * 6,
      speed: cop ? 1.6 : 1.1 + rand() * 0.5, state: "walk", t: 0, hasBag: !cop, cool: 0 };
    npcs.push(n);
    return n;
  }
  for (let i = 0; i < 18; i++) spawnWalker(false);
  for (let i = 0; i < 4; i++) spawnWalker(true);

  // ───────── состояние ─────────
  let heat = 0;
  let paused = false;
  let action = null; // { label, fn }
  let W = 1, H = 1;
  let camX = P.x, camZ = P.z;

  // ───────── интерфейс ─────────
  const ui = {
    hud: $("#city-hud"), cash: $("#c-cash"), safe: $("#c-safe"), stars: [...document.querySelectorAll("#c-heat i")],
    quest: $("#c-quest"), hint: $("#c-hint"), act: $("#act-btn"), joy: $("#joy"), knob: $("#joy-knob"),
    dlg: $("#dlg"), dlgTitle: $("#dlg-title"), dlgText: $("#dlg-text"), dlgBody: $("#dlg-body"), dlgOpts: $("#dlg-opts"),
  };
  const fmt = (n) => Math.floor(n).toLocaleString("ru-RU");

  function dialog({ title, text, body, options }) {
    paused = true;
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
      b.addEventListener("click", () => { closeDialog(); o.fn?.(); });
      ui.dlgOpts.append(b);
    }
    ui.dlg.hidden = false;
  }
  function closeDialog() { ui.dlg.hidden = true; paused = false; api.resetClock(); }

  function updateHud() {
    ui.cash.textContent = fmt(C.cash);
    ui.safe.textContent = fmt(save.coins) + " / " + fmt(HOME_LEVELS[C.home].safe);
    ui.stars.forEach((el, i) => { el.style.opacity = 0.18 + Math.max(0, Math.min(1, heat - i)) * 0.82; });
    const q = QUESTS[C.quest];
    ui.quest.textContent = q ? q.title : "Глава 1 пройдена. Копи на особняк и отжимай бизнесы Толика";
    ui.hint.textContent = q ? q.hint : "";
    ui.act.hidden = !action;
    if (action) ui.act.textContent = action.label;
  }

  function event(ev) {
    const q = QUESTS[C.quest];
    if (!q || q.ev !== ev) return;
    C.quest++;
    if (q.reward) { C.cash += q.reward; }
    api.persist();
    api.toast("Задание выполнено" + (q.reward ? ` +${q.reward}` : ""), 1800);
    setTimeout(() => dialog({ title: "Сообщение", text: q.msg, options: [{ label: "Понял", main: true }] }), 700);
  }

  function addHeat(v) { heat = Math.max(0, Math.min(5, heat + v)); }

  // ───────── деньги ─────────
  const safeCap = () => HOME_LEVELS[C.home].safe;
  function pay(price) {
    // сначала из кармана, остальное из сейфа
    if (C.cash + save.coins < price) return false;
    const fromCash = Math.min(C.cash, price);
    C.cash -= fromCash;
    save.coins -= price - fromCash;
    api.persist();
    return true;
  }
  const bizRate = (b, st) => b.rate * Math.pow(1.5, (st?.lvl || 1) - 1);
  function register(b) {
    if (b.npc && !C.biz[b.id]) {
      const last = C.npc[b.id] || Date.now() - 40 * 60000;
      return Math.min(b.cap, b.rate * 1.2 * ((Date.now() - last) / 60000));
    }
    const st = C.biz[b.id];
    if (!st) return 0;
    return Math.min(b.cap * st.lvl, bizRate(b, st) * ((Date.now() - st.last) / 60000));
  }

  // ───────── окна дома и бизнеса ─────────
  function openHome() {
    const L = HOME_LEVELS[C.home], next = HOME_LEVELS[C.home + 1];
    const room = Math.max(0, safeCap() - save.coins);
    dialog({
      title: L.name,
      text: `В сейфе ${fmt(save.coins)} из ${fmt(L.safe)}. В кармане ${fmt(C.cash)}. Деньги в сейфе копы не заберут.`,
      options: [
        { label: "Положить налик в сейф", sub: room < C.cash ? `влезет ${fmt(room)}` : "", disabled: C.cash < 1 || room < 1, main: true, fn: () => {
          const v = Math.min(C.cash, room); C.cash -= v; save.coins += v; api.persist(); api.toast(`В сейфе +${fmt(v)}`); event("deposit");
        } },
        { label: "Взять 500 из сейфа", disabled: save.coins < 1, fn: () => { const v = Math.min(500, save.coins); save.coins -= v; C.cash += v; api.persist(); } },
        next ? { label: `Переехать: ${next.name}`, sub: `${fmt(next.price)}, сейф до ${fmt(next.safe)}`, disabled: C.cash + save.coins < next.price, fn: () => {
          if (!pay(next.price)) return;
          C.home++; api.persist(); rebuildHome(); api.toast("Новый дом: " + next.name, 1800); event("home" + C.home);
        } } : { label: "Лучше дома не бывает", disabled: true },
        { label: "Отлежаться", sub: "розыск в ноль", disabled: heat < 0.05, fn: () => { heat = 0; api.toast("Отлежался, про тебя забыли"); } },
        { label: "Снаряжение для погони", fn: () => api.openShop() },
        { label: "Выйти на улицу" },
      ],
    });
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
          { label: "Расширить бизнес", sub: `${fmt(upPrice)}, выручка ×1.5`, disabled: st.lvl >= 5 || C.cash + save.coins < upPrice, fn: () => {
            st.last = Date.now() - (reg / bizRate(b, { lvl: st.lvl + 1 })) * 60000;
            if (pay(upPrice)) { st.lvl++; api.persist(); api.toast("Бизнес расширен"); }
          } },
          { label: "Нанять охрану", sub: `${fmt(guardPrice)}, реже обносят`, disabled: st.guard >= 3 || C.cash + save.coins < guardPrice, fn: () => { if (pay(guardPrice)) { st.guard++; api.persist(); api.toast("Охрана на месте"); } } },
          { label: "Уйти" },
        ],
      });
      return;
    }
    if (b.npc && !C.npc[b.id + ":taken"]) {
      const buyout = Math.round(b.price * 1.5);
      dialog({
        title: b.name,
        text: `Хозяин: ${b.npc}. В кассе примерно ${fmt(reg)}. Обнесёшь — поднимется розыск, копы будут рядом.`,
        options: [
          { label: "Вскрыть кассу", main: true, disabled: reg < 20, sub: reg < 20 ? "касса пустая, зайди позже" : "", fn: () => crack(b) },
          { label: `Отжать бизнес у Толика`, sub: `${fmt(buyout)}`, disabled: C.cash + save.coins < buyout, fn: () => {
            if (!pay(buyout)) return;
            C.npc[b.id + ":taken"] = true; C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; api.persist(); refreshMarkers();
            api.toast("Теперь это твоё", 1800); event("buy:" + b.id);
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
        { label: `Купить за ${fmt(b.price)}`, main: true, disabled: C.cash + save.coins < b.price, fn: () => {
          if (!pay(b.price)) return;
          C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; api.persist(); refreshMarkers();
          api.toast("Бизнес твой", 1800); event("buy:" + b.id);
        } },
        { label: "Не сейчас" },
      ],
    });
  }

  // взлом кассы: три раза попасть стрелкой в зелёную зону
  function crack(b) {
    const wrap = document.createElement("div");
    wrap.className = "crack";
    wrap.innerHTML = '<div class="crack-bar"><div class="crack-zone"></div><div class="crack-needle"></div></div><p class="crack-count"></p>';
    const zone = wrap.querySelector(".crack-zone"), needle = wrap.querySelector(".crack-needle"), count = wrap.querySelector(".crack-count");
    let hits = 0, t = 0, raf = 0, last = performance.now(), z0 = 0.4;
    const placeZone = () => { z0 = 0.1 + Math.random() * 0.62; zone.style.left = z0 * 100 + "%"; zone.style.width = (0.2 - hits * 0.03) * 100 + "%"; };
    placeZone();
    count.textContent = "Попади три раза. Промах включит сигнализацию.";
    const tick = (now) => {
      t += ((now - last) / 1000) * (1.1 + hits * 0.45); last = now;
      const p = (Math.sin(t * 2.2) + 1) / 2;
      needle.style.left = p * 100 + "%"; needle.dataset.p = p;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const tryHit = () => {
      const p = +needle.dataset.p, w = 0.2 - hits * 0.03;
      if (p >= z0 && p <= z0 + w) {
        hits++; api.sfx.coin();
        if (hits >= 3) { cancelAnimationFrame(raf); closeDialog(); robbed(b); return; }
        count.textContent = `Есть ${hits} из 3`;
        placeZone();
      } else {
        cancelAnimationFrame(raf); closeDialog();
        api.sfx.hit(); addHeat(2.5); alertCops(40);
        api.toast("Сигнализация, валим", 1800);
      }
    };
    dialog({ title: "Касса: " + b.name, text: "", body: wrap, options: [
      { label: "Щёлк", main: true, keep: true },
      { label: "Бросить", fn: () => cancelAnimationFrame(raf) },
    ] });
    // первая кнопка не закрывает окно
    const first = ui.dlgOpts.firstChild;
    const clone = first.cloneNode(true);
    first.replaceWith(clone);
    clone.addEventListener("click", tryHit);
  }

  function robbed(b) {
    const v = Math.floor(register(b));
    C.cash += v;
    C.npc[b.id] = Date.now();
    api.persist();
    addHeat(3);
    alertCops(55);
    api.sfx.big();
    api.toast(`Касса пустая, у тебя +${fmt(v)}. Копы едут`, 2200);
    event("rob:" + b.id);
  }

  function alertCops(radius) {
    for (const n of npcs) if (n.cop && Math.hypot(n.x - P.x, n.z - P.z) < radius) { n.state = "chase"; n.cool = 0; }
  }

  // ───────── остановка копом ─────────
  function stopped(cop) {
    const checkOnly = heat < 0.5;
    const cash = C.cash;
    const bribe = Math.round(60 + heat * 90 + cash * 0.1);
    const lieChance = Math.max(0.1, 0.65 - heat * 0.12 + (cash < 100 ? 0.15 : 0));
    const bribeChance = Math.max(0.15, 0.9 - heat * 0.12);
    const jail = () => {
      const fine = Math.max(50, Math.round(save.coins * 0.1));
      const lost = C.cash;
      C.cash = 0; save.coins = Math.max(0, save.coins - fine); heat = 0; api.persist();
      dialog({ title: "Отделение", text: `Кравец забрал ${fmt(lost)} налика и выписал штраф ${fmt(fine)} из сейфа. Отпустили утром.`, options: [{ label: "Ладно", main: true }] });
      P.x = homeMarker.x + 3; P.z = homeMarker.z + 2;
    };
    const free = (msg) => { heat = 0; cop.cool = 25; cop.state = "walk"; api.persist(); api.toast(msg, 1800); event("stopfree"); };
    dialog({
      title: checkOnly ? "Проверка документов" : "Стоять, полиция",
      text: checkOnly
        ? `Патрульный: «Документы. Что в карманах?» В кармане ${fmt(cash)}.`
        : `Майор Кравец: «Попался, шустрый. Сам всё отдашь или поедем в отделение?» В кармане ${fmt(cash)}.`,
      options: [
        { label: `Отдать налик (${fmt(cash)})`, disabled: cash < 1, fn: () => { C.cash = 0; heat = 0; cop.cool = 25; cop.state = "walk"; api.persist(); api.toast("Отдал всё, отпустили"); } },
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
          cop.cool = 25; cop.state = "walk";
          api.startChase(C.cash, (escaped, kept) => {
            if (escaped) { C.cash = kept; free("Ушёл от погони"); }
            else jail();
          });
        } },
      ],
    });
  }
  let homeMarker = markers.find((m) => m.kind === "home");

  // ───────── пока тебя не было ─────────
  function offlineEvents() {
    const away = (Date.now() - (C.lastSeen || Date.now())) / 3600000;
    const lines = [];
    for (const b of BUSINESSES) {
      const st = C.biz[b.id];
      if (!st) continue;
      const chance = Math.min(0.8, away * 0.12) * (1 - st.guard * 0.3);
      if (Math.random() < chance) {
        const reg = register(b);
        const lost = Math.floor(reg * 0.5);
        if (lost > 0) { st.last += (lost / bizRate(b, st)) * 60000; lines.push(`${b.name}: обнесли на ${fmt(lost)}`); }
      }
    }
    C.lastSeen = Date.now();
    api.persist();
    if (lines.length) dialog({ title: "Пока тебя не было", text: "Гриша: " + lines.join(". ") + ". Найми охрану.", options: [{ label: "Понял", main: true }] });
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
    if (!C.intro) {
      C.intro = true; api.persist();
      let k = 0;
      const step = () => dialog({ title: k === 0 ? "Хапуга. Глава 1" : "Хапуга", text: INTRO[k], options: [{ label: k < INTRO.length - 1 ? "Дальше" : "Погнали", main: true, fn: () => { k++; if (k < INTRO.length) step(); } }] });
      step();
    } else offlineEvents();
  }
  function leave() {
    active = false; ui.hud.hidden = true; ui.dlg.hidden = true; paused = false;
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
    return [Math.max(-lim, Math.min(lim, x)), Math.max(-lim, Math.min(lim, z))];
  }

  function update(dt) {
    if (paused) return;
    // ход
    let mx = joy.dx, mz = joy.dy;
    if (keys.has("a") || keys.has("arrowleft") || keys.has("ф")) mx -= 1;
    if (keys.has("d") || keys.has("arrowright") || keys.has("в")) mx += 1;
    if (keys.has("w") || keys.has("arrowup") || keys.has("ц")) mz -= 1;
    if (keys.has("s") || keys.has("arrowdown") || keys.has("ы")) mz += 1;
    const m = Math.min(1, Math.hypot(mx, mz));
    P.moving = m > 0.08;
    if (P.moving) {
      const sp = 3 + 4.6 * m;
      const n = Math.hypot(mx, mz);
      [P.x, P.z] = collide(P.x + (mx / n) * sp * m * dt, P.z + (mz / n) * sp * m * dt, 0.4);
      const want = Math.atan2(-mx, -mz);
      let d = want - P.dir; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      P.dir += d * Math.min(1, dt * 12);
      P.phase += dt * (4 + sp * 1.4);
    }

    // прохожие и копы
    let chased = false;
    action = null;
    let best = 99;
    for (const n of npcs) {
      n.cool = Math.max(0, n.cool - dt);
      const dp = Math.hypot(P.x - n.x, P.z - n.z);
      if (n.cop) {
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
            if (dp < 1.3) { n.state = "walk"; stopped(n); return; }
            continue;
          }
        }
        // случайная проверка документов, если ты рядом и при деньгах
        if (heat < 1 && dp < 2.2 && n.cool <= 0 && C.cash > 150) {
          n.cool = 40;
          if (Math.random() < 0.35) { stopped(n); return; }
        }
      } else if (n.state === "flee") {
        n.t -= dt;
        const sp = 5;
        n.x += -Math.sin(n.dir) * sp * dt; // бежит туда, куда смотрит
        n.z += -Math.cos(n.dir) * sp * dt;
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
      if (!n.hasBag) { n.t += dt; if (n.t > 60) { n.hasBag = true; n.bag.visible = true; n.t = 0; } }

      // карманка: со спины, близко
      if (!n.cop && n.hasBag && dp < 1.9 && dp < best) {
        const fx = -Math.sin(n.dir), fz = -Math.cos(n.dir);
        const behind = ((P.x - n.x) * fx + (P.z - n.z) * fz) / dp < -0.2;
        best = dp;
        action = { label: "Тянуть сумку", fn: () => pickpocket(n, behind) };
      }
    }
    if (!chased) heat = Math.max(0, heat - dt * 0.05);

    // круги
    for (const mk of markers) {
      mk.ring.rotation.z += dt;
      const d = Math.hypot(P.x - mk.x, P.z - mk.z);
      if (d < 1.8 && d < best) {
        best = d;
        if (mk.kind === "home") action = { label: "Зайти домой", fn: openHome };
        else { const b = BUSINESSES.find((x) => x.id === mk.id); action = { label: b.name, fn: () => openBiz(b) }; }
      }
    }
    updateHud();
  }

  function pickpocket(n, behind) {
    if (behind && Math.random() < 0.9) {
      const v = 15 + Math.floor(Math.random() * 45) + Math.floor(heat * 10);
      C.cash += v; n.hasBag = false; n.bag.visible = false; n.t = 0;
      addHeat(0.8);
      api.sfx.big(); api.toast(`Чистая работа +${v}`);
      api.persist();
      event("pickpocket");
    } else {
      addHeat(1.4);
      api.sfx.hit(); api.toast("Спалился, орёт на всю улицу", 1600);
      alertCops(30);
    }
    n.state = "flee"; n.t = 3; n.dir = Math.atan2(-(n.x - P.x), -(n.z - P.z));
  }

  function render(now) {
    camX += (P.x - camX) * 0.12; camZ += (P.z - camZ) * 0.12;
    camera.position.set(camX, 21, camZ + 15);
    camera.lookAt(camX, 0, camZ - 1.5);
    sun.position.set(camX - 14, 30, camZ + 10);
    sun.target.position.set(camX, 0, camZ);

    hero.root.position.set(P.x, 0, P.z);
    hero.root.rotation.y = P.dir;
    pose(hero, P.phase, false, false, Math.min(1.4, C.cash / 1500));
    if (!P.moving) { hero.legs.forEach((l) => (l.rotation.x = 0)); hero.arms.forEach((a) => (a.rotation.x = 0)); }
    for (const n of npcs) {
      n.rig.root.position.set(n.x, 0, n.z);
      n.rig.root.rotation.y = n.dir;
      pose(n.rig, n.phase, false, false, 0);
      if (n.cop && n.state === "chase") n.rig.arms[0].rotation.x = 1.5;
    }
    renderer.render(scene, camera);
  }

  function resize(w, h) {
    W = w; H = h;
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
    _dbg: { P, npcs, markers, setHeat: (v) => { heat = v; }, get heat() { return heat; }, C },
  };
}
