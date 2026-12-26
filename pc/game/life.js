// Жизнь города поверх карты и сюжета:
// уровни от шныря до хозяина Москвы, навыки, ежедневные задания и серия дней,
// живые события на карте (инкассатор, вор из ювелирки, гонки, облава, кейс, брошенная тачка),
// большие дела с подготовкой, заботы бизнесов, ночь, вертолёт и перекрытые мосты на 5 звёздах,
// тайники и граффити в настоящих местах Москвы.
// city.js отдаёт сюда свои функции через X и зовёт update, render, drawMap и onEvent.

export const RANKS = [
  [0, "Шнырь"], [400, "Бегунок"], [1200, "Фраер"], [2800, "Барыга"], [5500, "Делец"],
  [9500, "Бригадир"], [15000, "Смотрящий"], [23000, "Авторитет"], [34000, "Вор в законе"], [50000, "Хозяин Москвы"],
];
export const SKILLS = {
  drive: { name: "Вождение", text: "тачки едут быстрее, до +20%" },
  lock: { name: "Взлом", text: "замки поддаются легче" },
  fight: { name: "Драка", text: "бьёшь сильнее" },
  stealth: { name: "Скрытность", text: "розыск растёт медленнее, карманы чище" },
};
export const SKILL_XP = [0, 60, 150, 300, 500, 800, 1200, 1700, 2300, 3000];

// что даёт опыт: события города (city.js зовёт onEvent)
const XP_FOR = [
  [/^pickpocket$/, 12], [/^fence$/, 10], [/^chop$/, 40], [/^courier$/, 25], [/^rob:/, 45], [/^robshop:/, 50], [/^buy:/, 30],
  [/^fight$/, 25], [/^promo$/, 20], [/^guard$/, 40], [/^takegang$/, 80], [/^mission$/, 80], [/^taxi$/, 10], [/^thief$/, 20],
  [/^post$/, 30], [/^story$/, 15],
];
// что считается для захвата района бандой игроков
export const TURF_FOR = [[/^pickpocket$/, 1], [/^chop$/, 4], [/^rob:/, 5], [/^robshop:/, 5], [/^fight$/, 3], [/^takegang$/, 10], [/^lifeev$/, 6], [/^heist$/, 30], [/^race$/, 4]];

const DAILY = [
  { id: "pickpocket", n: 5, text: "Вытащи 5 кошельков", pay: 1500 },
  { id: "robshop", n: 1, text: "Сделай налёт на магазин", pay: 2000 },
  { id: "chop", n: 1, text: "Сдай тачку на разборку", pay: 2500 },
  { id: "courier", n: 2, text: "Отвези 2 посылки", pay: 1500 },
  { id: "fight", n: 2, text: "Победи в 2 драках", pay: 2000 },
  { id: "event", n: 2, text: "Поучаствуй в 2 событиях на карте", pay: 4000 },
  { id: "race", n: 1, text: "Выиграй уличную гонку", pay: 5000 },
  { id: "earn", n: 20000, text: "Заработай 20 000", pay: 5000 },
  { id: "drive", n: 5000, text: "Проедь 5 км за рулём", pay: 2000 },
  { id: "taxi", n: 3, text: "Сделай 3 поездки на такси", pay: 2000 },
  { id: "stash", n: 1, text: "Найди тайник или набей граффити", pay: 3000 },
  { id: "thief", n: 2, text: "Поймай 2 воров в патруле", pay: 2500 },
];
const STREAK = [1000, 2000, 3000, 5000, 7500, 10000, 25000];

export const HEISTS = [
  { id: "jewel", name: "Ювелирный дом на Петровке", lvl: 3, at: [55.7618, 37.6197], loot: [120000, 180000], kit: 12000, guards: 2, locks: 2, tag: "витрины с бриллиантами, двое охранников" },
  { id: "bank", name: "Банк «Столица» на Тверской", lvl: 5, at: [55.7627, 37.6087], loot: [250000, 350000], kit: 25000, guards: 3, locks: 3, tag: "хранилище в подвале, три замка" },
  { id: "mall", name: "Универмаг на Новом Арбате", lvl: 6, at: [55.7524, 37.5886], loot: [300000, 420000], kit: 35000, guards: 3, locks: 3, tag: "кассы всех этажей и сейф управляющего" },
  { id: "vault", name: "Хранилище в Москва-Сити", lvl: 8, at: [55.7484, 37.5386], loot: [450000, 600000], kit: 60000, guards: 4, locks: 4, tag: "крипта и налик олигархов, лучшая охрана в городе" },
];
export const CREW = [
  { id: "driver", name: "Водитель Гоша", cut: 0.1, lvl: 3, text: "после дела розыск на 2 звезды ниже" },
  { id: "muscle", name: "Громила Тимур", cut: 0.1, lvl: 4, text: "охрану берёт на себя" },
  { id: "hacker", name: "Хакер Шифр", cut: 0.15, lvl: 5, text: "замки проще, тревога позже" },
];

// тайники (чёт) и места под граффити (нечет) у настоящих мест Москвы
export const SPOTS = [
  ["Красная площадь", 55.7539, 37.6208], ["Большой театр", 55.7601, 37.6186], ["Патриаршие пруды", 55.7636, 37.5928],
  ["Арбат, театр Вахтангова", 55.7494, 37.5913], ["Храм Христа Спасителя", 55.7448, 37.6058], ["Парк Горького", 55.7312, 37.6035],
  ["Москва-Сити", 55.7490, 37.5395], ["Чистые пруды", 55.7617, 37.6413], ["Лубянка", 55.7597, 37.6264],
  ["Пушкинская площадь", 55.7655, 37.6050], ["Никольская", 55.7573, 37.6230], ["Зарядье", 55.7510, 37.6290],
  ["Третьяковская галерея", 55.7414, 37.6208], ["Таганская площадь", 55.7413, 37.6537], ["Пушкинский музей", 55.7472, 37.6054],
  ["Белорусский вокзал", 55.7766, 37.5816], ["Курский вокзал", 55.7577, 37.6600], ["Площадь трёх вокзалов", 55.7760, 37.6556],
  ["Цирк на Цветном", 55.7707, 37.6200], ["Музеон", 55.7357, 37.6060], ["Остоженка", 55.7400, 37.5960],
  ["Хамовники, Льва Толстого", 55.7334, 37.5876], ["Зоопарк", 55.7612, 37.5780], ["Маяковская", 55.7697, 37.5958],
  ["Покровка", 55.7590, 37.6462], ["Пятницкая", 55.7430, 37.6286], ["Октябрьская", 55.7290, 37.6130],
  ["Кремлёвская набережная", 55.7480, 37.6145], ["Сретенка", 55.7672, 37.6315], ["Рублёвка", 0, 0],
];
const SPOT_PRIZE = 100000;

const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(rnd(a, b + 1));
const pickR = (a) => a[Math.floor(Math.random() * a.length)];
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// число из строки: одно и то же для одного дня
const seedOf = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export function createLife(X) {
  const { THREE, scene, G, P, C, save, api, fmt } = X;

  // ───────── сохранение ─────────
  C.xp = C.xp ?? Math.round((C.stats.robs || 0) * 50 + (C.stats.pockets || 0) * 12 + (C.stats.cars || 0) * 40 + (C.stats.thieves || 0) * 20 + Math.min(C.quest || 0, 40) * 80 + Object.keys(C.biz).length * 30);
  C.skills = Object.assign({ drive: 0, lock: 0, fight: 0, stealth: 0 }, C.skills || {});
  C.heists = C.heists || {};
  C.found = C.found || {};
  C.titles = C.titles || [];
  C.daily = C.daily || null;
  C.lifeStats = Object.assign({ events: 0, races: 0, heists: 0 }, C.lifeStats || {});

  // ───────── уровень ─────────
  const level = () => { let l = 1; for (let i = 0; i < RANKS.length; i++) if (C.xp >= RANKS[i][0]) l = i + 1; return l; };
  const rank = (l = level()) => RANKS[l - 1][1];
  const levelProgress = () => {
    const l = level();
    if (l >= RANKS.length) return 1;
    return (C.xp - RANKS[l - 1][0]) / (RANKS[l][0] - RANKS[l - 1][0]);
  };
  function gainXp(v, why, season = v) {
    if (!v) return;
    const before = level();
    C.xp += Math.round(v);
    X.onXp?.(season);
    const after = level();
    if (after > before) {
      api.sfx.big();
      const opens = UNLOCKS.filter((u) => u.lvl > before && u.lvl <= after).map((u) => u.text);
      setTimeout(() => X.say(`Уровень ${after}: ${rank(after)}`, `Тебя в Москве знают лучше.${opens.length ? " Открылось: " + opens.join(", ") + "." : ""}`), 600);
      X.news(`На районе говорят: появился новый ${rank(after).toLowerCase()}`);
    }
    if (why) api.toast(`+${Math.round(v)} опыта: ${why}`, 1300);
    api.persist();
  }
  // крупный налёт сразу поднимает до уровня floor, дальше опыт по добыче: чем больше вынес, тем больше дали
  function bigJob(floor, loot, name) {
    const up = Math.max(0, RANKS[Math.min(floor, RANKS.length) - 1][0] - C.xp), v = Math.round(Math.min(2500, loot / 40));
    gainXp(up + v, name, v);
  }
  const UNLOCKS = [
    { lvl: 2, text: "грабить кассы и дома других игроков" },
    { lvl: 3, text: "дело «Ювелирный дом», водитель в команду" },
    { lvl: 4, text: "своя банда игроков, громила в команду" },
    { lvl: 5, text: "дело «Банк», хакер, тачки дороже 150 000" },
    { lvl: 6, text: "дело «Универмаг», особняки на Рублёвке" },
    { lvl: 7, text: "тачки дороже 300 000" },
    { lvl: 8, text: "дело «Хранилище в Сити»" },
  ];
  // проверки уровня для покупок
  const carLevel = (price) => (price >= 300000 ? 7 : price >= 150000 ? 5 : 1);
  const houseLevel = (h) => (h.big ? 6 : 1);

  // ───────── навыки ─────────
  const skillLvl = (k) => { let l = 0; for (let i = 0; i < SKILL_XP.length; i++) if (C.skills[k] >= SKILL_XP[i]) l = i; return l; };
  function skillXp(k, v) {
    const b = skillLvl(k);
    C.skills[k] += v;
    if (skillLvl(k) > b) api.toast(`${SKILLS[k].name}: уровень ${skillLvl(k)}`, 1800);
  }
  const carMul = () => 1 + skillLvl("drive") * 0.02;
  const lockTol = () => skillLvl("lock") * 1.2;
  const fightPow = () => skillLvl("fight") * 0.007;
  const heatMul = () => 1 - skillLvl("stealth") * 0.04;

  // ───────── ежедневки и серия ─────────
  function ensureDaily() {
    const today = dayKey();
    if (C.daily?.day === today) return false;
    const yesterday = dayKey(Date.now() - 86400000);
    const streak = C.daily?.day === yesterday ? (C.daily.streak || 0) + 1 : 1;
    let s = seedOf(today), ids = [];
    while (ids.length < 3) { s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0; const t = DAILY[s % DAILY.length]; if (!ids.includes(t.id)) ids.push(t.id); }
    C.daily = { day: today, streak, tasks: ids.map((id) => ({ id, have: 0, done: false })), bonus: false, earned: 0 };
    const pay = STREAK[Math.min(STREAK.length - 1, streak - 1)];
    save.coins += pay;
    api.persist();
    setTimeout(() => X.say(`День ${streak} подряд`, `Награда за вход: ${fmt(pay)} в сейф.${streak < 7 ? ` Заходи завтра, будет ${fmt(STREAK[Math.min(6, streak)])}. На седьмой день ${fmt(STREAK[6])}.` : " Серия на максимуме, держи её."} Задания на сегодня в телефоне, в «Карьере».`), 400);
    return true;
  }
  function dailyTick(id, v = 1) {
    if (!C.daily) return;
    for (const t of C.daily.tasks) {
      if (t.id !== id || t.done) continue;
      const D = DAILY.find((d) => d.id === id);
      t.have = Math.min(D.n, t.have + v);
      if (t.have >= D.n) {
        t.done = true; C.cash += D.pay; api.sfx.big();
        api.toast(`Задание дня: ${D.text}. +${fmt(D.pay)}`, 2200);
        gainXp(60);
        if (!C.daily.bonus && C.daily.tasks.every((q) => q.done)) {
          C.daily.bonus = true; save.coins += 5000;
          setTimeout(() => api.toast("Все задания дня закрыты: +5 000 в сейф", 2400), 2300);
        }
      }
    }
  }
  const dailyList = () => (C.daily?.tasks || []).map((t) => ({ ...DAILY.find((d) => d.id === t.id), have: t.have, done: t.done }));

  // события города: опыт, навыки, ежедневки
  function onEvent(ev) {
    const hit = XP_FOR.find(([re]) => re.test(ev));
    if (hit) gainXp(hit[1]);
    if (ev === "pickpocket") { skillXp("stealth", 15); dailyTick("pickpocket"); }
    else if (ev.startsWith("robshop:")) dailyTick("robshop");
    else if (ev === "chop") { dailyTick("chop"); if (ev2?.type === "lux" && ev2.car && P.car === null && ev2.stage === "drive") finishEvent(true, "Тачку сдали"); }
    else if (ev === "courier") dailyTick("courier");
    else if (ev === "fight") dailyTick("fight");
    else if (ev === "taxi") dailyTick("taxi");
    else if (ev === "thief") dailyTick("thief");
    X.online?.turf(ev);
  }

  // ───────── ночь ─────────
  const night = () => { const h = X.gameHour(); return h >= 22 || h < 6; };
  const day = () => { const h = X.gameHour(); return h >= 7 && h < 21; };

  // ───────── общие куски 3D ─────────
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  function beaconMesh(color) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  }
  const evBeacon = beaconMesh("#ff5a3c"), heistBeacon = beaconMesh("#4cc178"), raceBeacon = beaconMesh("#3fd6ff");
  function crate(color = "#ffd23f") {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.5), std({ color, emissive: color, emissiveIntensity: 0.5 }));
    m.position.y = 0.35;
    scene.add(m);
    return m;
  }
  const lane = (e) => X.carRoad(e) && e.cl <= 6;
  // машина, которая едет сама по большим улицам
  function roadCar(color, shape, x, z, speed, r0 = 200, r1 = 500) {
    const { g } = X.buildCar(color, false, shape);
    const c = { g, x, z, dir: 0, speed, legs: 0 };
    const sp = X.spotNear(x, z, r0, r1, lane);
    if (!sp) { scene.remove(g); return null; }
    X.putOn(c, sp, 1);
    const [ax, az, hx, hz] = X.aim(c, X.laneOff(c.e));
    c.x = ax; c.z = az; c.dir = Math.atan2(-hx, -hz);
    g.position.set(c.x, 0, c.z); g.rotation.y = c.dir; X.crash?.extra.add(c);
    return c;
  }
  function driveCar(c, dt) {
    if (X.crash?.traffic(c, dt)) return; // после удара водитель приходит в себя и возвращается на полосу
    X.stepAgent(c, c.speed * dt, lane, true);
    const [x, z] = X.aim(c, X.laneOff(c.e));
    X.follow(c, x, z, c.speed * 1.4, dt, 6);
  }
  const gone = (c) => { X.crash?.extra.delete(c); X.crash?.drop(c); };
  const dist = (a, b = P) => Math.hypot(a.x - b.x, a.z - b.z);

  // ───────── события на карте ─────────
  let ev2 = null;   // текущее событие
  let evT = 45;     // до следующего
  const EV_NAMES = { van: "Инкассатор", thief: "Грабят ювелирку", race: "Уличная гонка", raid: "Облава на банду", case: "Потерянный кейс", lux: "Брошенная тачка" };
  function spawnEvent(kind) {
    if (ev2) return false;
    const wealth = X.districtAt(P.x, P.z).wealth || 1;
    const pool = kind ? [kind] : [
      ...(day() ? ["van", "van", "wedding"] : []), "thief", "thief", "case", "lux", "raid",
      ...(night() ? ["race", "race", "race"] : ["race"]),
    ];
    const type = pickR(pool);
    if (type === "race") return offerRace(true);
    const e = { type, t: 120, stage: "go", wealth };
    if (type === "van") {
      const c = roadCar("#c9ccd1", "kruzak", P.x, P.z, 8.5, 220, 520);
      if (!c) return false;
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 0.5), std({ map: X.labelTex("Инкассация", "#2f5f3a"), emissive: "#2f5f3a", emissiveIntensity: 0.2 }));
      sign.position.set(0, 2.1, 0.2); c.g.add(sign);
      e.car = c; e.t = 150; e.stage = "drive";
      e.title = "Инкассатор"; e.cash = Math.round(rnd(8000, 15000) * Math.max(1, wealth * 0.8));
    } else if (type === "wedding") {
      // белый Мерин с кольцами и лентами, в багажнике подарки
      const c = roadCar("#f4f4f4", "merin", P.x, P.z, 7.5, 220, 520);
      if (!c) return false;
      const gold = std({ color: "#d9b341", metalness: 0.8, roughness: 0.25 });
      for (const sx of [-0.18, 0.18]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 20), gold); r.position.set(sx, 1.75, 0.3); c.g.add(r); }
      for (const sx of [-0.5, 0.5]) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 4.6), std({ color: "#e8609a" })); rib.position.set(sx, 1.2, 0); rib.rotation.z = sx * 0.6; c.g.add(rib); }
      const bal = ["#f4f4f4", "#e8609a", "#f2c230"];
      for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), std({ color: bal[k % 3], roughness: 0.3 })); b.position.set(rnd(-0.7, 0.7), rnd(1.9, 2.5), -2.2); c.g.add(b); }
      e.car = c; e.t = 150; e.stage = "drive";
      e.title = "Свадебный кортеж"; e.cash = Math.round(rnd(6000, 14000) * Math.max(1, wealth * 0.8));
    } else if (type === "thief") {
      const sp = X.spotNear(P.x, P.z, 160, 420, X.walkRoad);
      if (!sp) return false;
      const p = G.along(sp.e, sp.s);
      const n = X.people({ top: "#1b1b1f", pants: "#1b1b1f", look: "hoodie", hood: true, hat: "beanie", hatColor: "#111", female: false });
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.2), std({ color: "#c9a227", emissive: "#c9a227", emissiveIntensity: 0.4 }));
      bag.position.set(0.36, 0.2, 0.05); n.torso.add(bag);
      scene.add(n.root);
      e.npc = { rig: n, x: p.x, z: p.z, dir: 0, phase: 0 };
      e.t = 100; e.stage = "run"; e.title = "Грабят ювелирку";
    } else if (type === "case" || type === "raid") {
      let at;
      if (type === "raid") {
        const g = pickR(X.GANGS), h = X.turfCenter(g);
        at = X.spotNear(h.x, h.z, 0, 60, X.walkRoad); e.gang = g;
      } else at = X.spotNear(P.x, P.z, 180, 480, X.walkRoad);
      if (!at) return false;
      const p = G.along(at.e, at.s);
      e.box = crate(type === "raid" ? "#c4572a" : "#d9d3c4"); e.box.position.set(p.x, 0.35, p.z); e.x = p.x; e.z = p.z;
      e.t = type === "raid" ? 90 : 75;
      e.title = type === "raid" ? `Облава на ${X.OWNERS[e.gang].gang}` : "Потерянный кейс";
      e.cash = type === "raid" ? rndi(4000, 8000) : rndi(1500, 5000);
    } else if (type === "lux") {
      const sp = X.spotNear(P.x, P.z, 200, 450, X.curbRoad);
      if (!sp) return false;
      const rs = Math.random() < 0.5 ? 1 : -1, p = G.along(sp.e, sp.s), off = sp.e.w / 2 - 1.1;
      const shape = pickR(["lambo", "ferrari", "porsche", "urus", "merin"]);
      const spec = X.RIDES.find((r) => r.id === shape);
      const { g } = X.buildCar(spec.color, false, shape);
      const c = { g, lux: true, open: true, x: p.x - p.dz * off * rs, z: p.z + p.dx * off * rs, dir: Math.atan2(-p.dx * rs, -p.dz * rs), value: rndi(8000, 15000), speed: Math.min(20, spec.speed) };
      g.position.set(c.x, 0, c.z); g.rotation.y = c.dir;
      X.crash?.extra.add(c); e.car = c; e.t = 110; e.stage = "go"; e.title = "Брошенная тачка: " + spec.name;
    }
    ev2 = e;
    api.sfx.coin();
    const hint = eventHint();
    api.toast(`${e.title}! ${hint}`, 3200);
    X.news(`Сводка: ${e.title.toLowerCase()}, ${X.districtAt(e.car?.x ?? e.npc?.x ?? e.x, e.car?.z ?? e.npc?.z ?? e.z).name}`);
    return true;
  }
  function eventSpot() {
    const e = ev2;
    if (!e) return null;
    if (e.type === "race") return race?.stage === "race" ? null : race?.start;
    if (e.car) return e.car;
    if (e.npc) return e.npc;
    return e;
  }
  function eventHint() {
    const e = ev2;
    if (!e) return "";
    if (e.type === "van") return e.stage === "drive" ? "Догони на тачке и протарань, потом вскрывай" : "Инкассатор встал. Выходи и вскрывай";
    if (e.type === "wedding") return e.stage === "drive" ? "Подарки в багажнике лимузина. Догони и подрежь" : "Кортеж встал. Хватай подарки, пока свидетели не набежали";
    if (e.type === "thief") return "Догони вора, он бежит с золотом";
    if (e.type === "raid") return "Пока копы трясут банду, утащи их общак";
    if (e.type === "case") return "Кто-то обронил кейс с наликом. Успей первым";
    if (e.type === "lux") return e.stage === "go" ? "Ключи в замке. Садись и гони на разборку" : "Гони на разборку Бульдога";
    return "";
  }
  function finishEvent(win, msg) {
    const e = ev2;
    if (!e) return;
    ev2 = null; evT = rnd(100, 160);
    if (e.car) X.crash?.extra.delete(e.car); if (e.car && !(e.type === "lux" && win)) { gone(e.car); if (P.car === e.car) X.exitCar(true); scene.remove(e.car.g); }
    if (e.npc) scene.remove(e.npc.rig.root);
    if (e.box) scene.remove(e.box);
    if (win) {
      C.lifeStats.events++;
      dailyTick("event");
      X.online?.turf("lifeev");
    }
    if (msg) api.toast(msg, 2400);
    api.persist();
  }
  function updateEvent(dt, near) {
    const e = ev2;
    e.t -= dt;
    if (e.type === "race") return;
    if (e.t <= 0 && !(e.type === "lux" && e.stage === "drive")) {
      finishEvent(false, e.type === "van" ? "Инкассатор уехал" : e.type === "wedding" ? "Кортеж уехал в ЗАГС" : e.type === "thief" ? "Вор ушёл дворами" : e.type === "lux" ? "Хозяин вернулся за тачкой" : "Опоздал, забрали без тебя");
      return;
    }
    if (e.type === "wedding") {
      const c = e.car;
      if (e.stage === "drive") {
        driveCar(c, dt);
        if (P.car && (c.body ? dist(c) < 8 : dist(c) < 4.6)) { e.stage = "stopped"; e.t = Math.max(e.t, 40); c.v = 0; api.toast("Подрезал кортеж! Хватай подарки", 2000); X.addHeat(0.8); }
      } else if (!P.car && dist(c) < 3.6) {
        near(dist(c) - 0.5, { label: "Схватить подарки", fn: () => X.mash({
          title: "Свадьба", text: "Дружки держат багажник. Долби «Бей».", quit: "Отойти",
          onWin: () => {
            const goods = rndi(300, 900);
            C.cash += e.cash; C.goods += goods;
            X.addHeat(2); X.alertCops(40);
            api.sfx.big(); gainXp(120, "свадьба");
            X.news("Происшествие: на свадьбе в центре увели все подарки");
            finishEvent(true, `Подарки твои: +${fmt(e.cash)} конвертами и хабар на ${fmt(goods)}`);
          },
          onFail: () => api.toast("Дружки отбили. Ещё раз!", 1400),
        }) });
      }
    } else if (e.type === "van") {
      const c = e.car;
      if (e.stage === "drive") {
        driveCar(c, dt);
        if (P.car && c.body && dist(c) < 9) {
          e.stage = "stopped"; e.t = Math.max(e.t, 45); c.v = 0;
          api.toast("Протаранил! Инкассатор встал. Выходи и вскрывай", 2200);
          X.addHeat(1);
        }
      } else if (!P.car && dist(c) < 3.6) {
        near(dist(c) - 0.5, { label: "Вскрыть инкассатор", fn: () => X.mash({
          title: "Инкассатор", text: "Охранник держит дверь. Долби «Бей».", quit: "Отойти",
          onWin: () => {
            C.cash += e.cash;
            X.setHeat(Math.max(X.heat(), 3.5)); X.alertCops(60); X.sendCars(3);
            api.sfx.big(); gainXp(150, "инкассатор");
            X.news("Срочно: в центре обнесли инкассаторскую машину");
            finishEvent(true, `Инкассатор вскрыт: +${fmt(e.cash)}. Копы уже едут`);
          },
          onFail: () => { api.toast("Охранник отбился. Ещё раз!", 1500); },
        }) });
      }
    } else if (e.type === "thief") {
      const n = e.npc, dp = dist(n);
      const a = Math.atan2(n.x - P.x, n.z - P.z) + Math.sin(n.phase * 0.13) * 0.6;
      const sp = dp < 25 ? 5.9 : 3.2;
      n.dir = Math.atan2(-Math.sin(a), -Math.cos(a));
      [n.x, n.z] = X.collide(n.x + Math.sin(a) * sp * dt, n.z + Math.cos(a) * sp * dt, 0.4, n);
      n.phase += dt * 12;
      if (dp < 60) e.seen = true;
      if (e.seen && dp > 220) { finishEvent(false, "Вор оторвался"); return; }
      if (dp < (P.car ? 3 : 1.4)) {
        e.t = 999;
        X.dialog({
          title: "Вор пойман", text: "В сумке золото из ювелирки и пачка налика. Что делаешь?",
          options: [
            { label: "Забрать себе", main: true, sub: "налик и золото твои, розыск вырастет", fn: () => {
              const v = rndi(3000, 6000); C.cash += v; C.goods += 1500; X.addHeat(1.5);
              gainXp(80, "отобрал у вора"); finishEvent(true, `+${fmt(v)} и золото на 1 500 в хабар`);
            } },
            { label: "Сдать полиции", sub: "награда 2 500, розыск ниже", fn: () => {
              C.cash += 2500; X.setHeat(Math.max(0, X.heat() - 1));
              gainXp(100, "сдал вора"); finishEvent(true, "Копы пожали руку: +2 500");
            } },
          ],
        });
      }
    } else if (e.type === "case" || e.type === "raid") {
      e.box.rotation.y += dt * 1.5;
      const d = dist(e);
      if (d < (P.car ? 4 : 2)) {
        if (P.car) { if (!e.asked) { e.asked = true; api.toast("Выйди из тачки и подбери", 1500); } }
        else {
          C.cash += e.cash; api.sfx.big();
          if (e.type === "raid") { X.addHeat(2); X.alertCops(30); X.angerGang(e.gang, 1); gainXp(100, "общак банды"); }
          else gainXp(50, "кейс");
          finishEvent(true, `+${fmt(e.cash)} налом`);
        }
      } else e.asked = false;
    } else if (e.type === "lux") {
      const c = e.car;
      if (P.car === c) { e.stage = "drive"; }
      else if (!P.car && dist(c) < 2.8) near(dist(c), { label: "Сесть в тачку", fn: () => { X.enterCar(c); X.addHeat(0.5); e.stage = "drive"; api.toast("Ключи на месте. Гони на разборку", 1800); } });
    }
  }

  // ───────── гонки ─────────
  let race = null;
  // big: подпольная гонка по Садовому и большим проспектам, 3–4,5 км, ставки до 200 000
  function offerRace(isEvent, big) {
    if (race) return false;
    if (ev2 && !isEvent) { api.toast(`Сначала разберись: ${ev2.title}`, 1600); return false; }
    if (big && level() < 5) { api.toast("Подпольные гонки с 5 уровня", 1600); return false; }
    const sp = X.spotNear(P.x, P.z, isEvent ? 160 : 20, isEvent ? 420 : big ? 900 : 300, (e) => lane(e) && e.cl <= (big ? 2 : 5) && e.len > 60);
    if (!sp) { if (!isEvent) api.toast(big ? "Рядом нет кольца или проспекта" : "Рядом нет большой улицы для гонки", 1600); return false; }
    const p = G.along(sp.e, sp.s);
    race = { stage: "go", big: !!big, start: { x: p.x, z: p.z, ref: { name: big ? "Старт на Садовом" : "Старт гонки" } }, t: big ? 240 : 120, e: sp.e, s: sp.s };
    if (big) api.toast("Подпольная гонка: старт отмечен, приезжай на тачке", 2600);
    if (isEvent) { ev2 = { type: "race", t: 120, title: "Уличная гонка" }; api.toast("Сходка: уличная гонка! Приезжай на старт на тачке", 3000); X.news("Ночью на Садовом опять гоняют"); }
    return true;
  }
  function buildRoute() {
    // финиш в 1,2–1,8 км по дороге
    const big = race.big;
    for (let k = 0; k < 12; k++) {
      const end = X.spotNear(race.start.x, race.start.z, big ? 3000 : 1100, big ? 4500 : 1800, (e) => lane(e) && e.cl <= (big ? 3 : 5));
      if (!end) continue;
      const q = G.along(end.e, end.s);
      const path = G.path(race.start.x, race.start.z, q.x, q.z, lane, 9000);
      if (!path || path.length < 4) continue;
      const pts = [[race.start.x, race.start.z], ...path];
      const acc = [0];
      for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const L = acc[acc.length - 1];
      if (L < (big ? 2500 : 700)) continue;
      const cps = [];
      const stepCp = big ? 380 : 220;
      for (let s = stepCp; s < L - 60; s += stepCp) cps.push(at(pts, acc, s));
      cps.push(at(pts, acc, L));
      return { pts, acc, L, cps };
    }
    return null;
  }
  function at(pts, acc, s) {
    let i = 1;
    while (i < acc.length - 1 && acc[i] < s) i++;
    const t = (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
    const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
    return { x, z, dir: Math.atan2(-(pts[i][0] - pts[i - 1][0]), -(pts[i][1] - pts[i - 1][1])) };
  }
  function startRace(bet) {
    const R = buildRoute();
    if (!R) { api.toast("Тут негде гонять, отъедь на большую улицу", 1800); endRace(); return; }
    if (bet && !X.pay(bet)) return;
    const top = (P.car.speed || 15) * carMul();
    race.route = R; race.bet = bet; race.stage = "count"; race.t = 3; race.cp = 0; race.time = 0;
    race.ai = (race.big ? [["#f2c230", "lambo"], ["#d42a2a", "ferrari"]] : [["#d42a2a", "bmw"], ["#f2c230", "porsche"]]).map(([col, shape], i) => {
      const { g } = X.buildCar(col, false, shape);
      const v = top * (race.big ? rnd(0.9, 0.99) : rnd(0.86, 0.97)), a = { g, s: 0, off: i ? -3.4 : 3.4, v, sp: v, speed: v + 1, x: 0, z: 0, dir: 0, done: false, name: { lambo: "Ламба", ferrari: "Феррари", bmw: "Бэха", porsche: "Порше" }[shape] };
      X.crash?.extra.add(a); return a;
    });
    race.ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.35, 8, 32), new THREE.MeshBasicMaterial({ color: "#3fd6ff" }));
    scene.add(race.ring);
    api.toast("3… 2… 1…", 2600);
  }
  function endRace() {
    if (!race) return;
    for (const a of race.ai || []) { gone(a); scene.remove(a.g); }
    if (race.ring) scene.remove(race.ring);
    race = null;
    if (ev2?.type === "race") { ev2 = null; evT = rnd(100, 160); }
  }
  function updateRace(dt, near) {
    const r = race;
    if (r.stage === "go") {
      r.t -= dt;
      if (r.t <= 0) { api.toast("Гонщики разъехались", 1800); endRace(); return; }
      const d = dist(r.start);
      if (d < 12) {
        if (!P.car) { if (!r.asked) { r.asked = true; api.toast("Гонки только на тачке. Подъезжай за рулём", 1800); } return; }
        if (r.asked === "bet") return;
        r.asked = "bet";
        const m = X.money();
        const bet = (v) => ({ label: v ? `Ставка ${fmt(v)}` : "Без ставки", sub: v ? `выиграешь ${fmt(v * 2)}` : "приз 1 500", disabled: m < v, fn: () => startRace(v) });
        if (r.big) X.dialog({ title: "Подпольная гонка", text: `Ламба и Феррари, 3–4 км по кольцу и проспектам. Контрольные точки — голубые кольца. Банк забирает первый.`, options: [bet(20000), bet(50000), bet(100000), bet(200000), { label: "Не сейчас", fn: () => { endRace(); } }] });
        else X.dialog({ title: "Уличная гонка", text: `Двое на Бэхе и Порше. Маршрут по настоящим улицам, контрольные точки — голубые кольца. Пришёл первым — забираешь банк.`, options: [bet(0), bet(1000), bet(5000), bet(20000), bet(50000), { label: "Не сейчас", fn: () => { endRace(); } }] });
      } else r.asked = false;
      return;
    }
    r.time += dt;
    const R = r.route;
    if (r.stage === "count") { r.t -= dt; if (r.t <= 0) { r.stage = "race"; api.toast("Погнали!", 1200); } }
    // соперники едут по маршруту, в поворотах тормозят
    for (const a of r.ai) {
      if (a.out) continue;
      // рядом с тобой едут по-настоящему: их можно подрезать, вытолкнуть и разбить. Далеко — ровно по линии
      if (X.crash && (a.body || (r.stage === "race" && !a.done && dist(a) < 60))) {
        if (a.hp <= 0 || a.fire) { a.out = true; X.crash.halt(a); api.toast(`${a.name} сошла с трассы`, 1800); continue; }
        if (r.stage !== "race" || a.done) { X.crash.halt(a); continue; }
        const vf = Math.max(0, a.body?.vf ?? a.sp), q = at(R.pts, R.acc, Math.min(R.L, a.s + 7 + vf * 0.55)), far1 = at(R.pts, R.acc, Math.min(R.L, a.s + 10 + vf * 1.5)), far2 = at(R.pts, R.acc, Math.min(R.L, a.s + 12 + vf * 1.1)), o2 = a.off * 0.45; a.o ??= o2;
        let pick = o2, cost = 1e9; for (const o of [o2, -o2, 0, o2 * 2.3, -o2 * 2.3]) { const x = far2.x + Math.cos(far2.dir) * o, z = far2.z - Math.sin(far2.dir) * o, w = Math.abs(o - a.o) * 0.3 + Math.abs(o) * 0.1 + (X.crash.open(a, x, z) ? 0 : 6) + (G.tileAt(x, z)?.onRoad(x, z, -0.8) ? 0 : 4); if (w < cost) { cost = w; pick = o; } }
        a.o += Math.max(-dt * 5, Math.min(dt * 5, pick - a.o));
        let turn = Math.abs(far1.dir - a.dir); if (turn > Math.PI) turn = Math.PI * 2 - turn;
        X.crash.chase(a, q.x + Math.cos(q.dir) * a.o, q.z - Math.sin(q.dir) * a.o, a.sp * (1 - Math.min(0.55, turn * 0.42)) * (cost > 5.5 ? 0.5 : 1), dt);
        let best = 1e9, bs = a.s; for (let s = Math.max(0, a.s - 6); s < Math.min(R.L, a.s + 26); s += 2) { const w = at(R.pts, R.acc, s), D = Math.hypot(w.x - a.x, w.z - a.z) + Math.abs(s - a.s) * 0.02; if (D < best) { best = D; bs = s; } }
        a.s = bs; if (bs >= R.L - 6) { a.done = true; a.t = r.time; }
        if (bs > (a.far || 0) + 2) { a.far = bs; a.lost = 0; } else a.lost = (a.lost || 0) + dt; // застрял: как отвернёшься, вернётся на трассу
        if (dist(a) > 85 || (a.lost > 4 && dist(a) > 24 && (a.lost > 9 || !X.shown?.(a.x, a.z, 3, 3)))) { gone(a); X.crash.extra.add(a); a.lost = 0; } else continue;
      }
      if (r.stage === "race" && !a.done) {
        const ahead = at(R.pts, R.acc, Math.min(R.L, Math.max(0, a.s) + 14)), here = at(R.pts, R.acc, Math.max(0, a.s));
        let dd = Math.abs(ahead.dir - here.dir); if (dd > Math.PI) dd = Math.PI * 2 - dd;
        a.s += a.sp * (1 - Math.min(0.45, dd * 0.5)) * dt;
        if (a.s >= R.L) { a.done = true; a.t = r.time; }
      }
      const p = at(R.pts, R.acc, Math.max(0, a.s));
      // в начале стоят по бокам от тебя, потом съезжаются на свою полосу
      const off = a.off * Math.max(0.35, 1 - a.s / 120);
      a.x = p.x + Math.cos(p.dir) * off; a.z = p.z - Math.sin(p.dir) * off; a.dir = p.dir;
    }
    const cp = R.cps[r.cp];
    r.ring.position.set(cp.x, 3, cp.z); r.ring.rotation.y = cp.dir;
    if (!P.car) { if (r.stage === "race") { api.toast("Вылез из тачки — гонка проиграна", 2000); loseRace(); } return; }
    if (dist(cp) < 11) {
      r.cp++;
      api.sfx.coin();
      if (r.cp >= R.cps.length) {
        const place = 1 + r.ai.filter((a) => a.done).length;
        if (place === 1) {
          const win = r.bet ? r.bet * 2 : 1500;
          C.cash += win; C.lifeStats.races++;
          gainXp(120, "гонка"); dailyTick("race"); dailyTick("event"); X.event?.("race");
          X.online?.turf("race");
          api.sfx.big();
          X.say("Первый!", `Время ${r.time.toFixed(1)} с. Банк твой: +${fmt(win)}.`);
        } else { X.say(`${place}-е место`, r.bet ? `Ставка ${fmt(r.bet)} сгорела. Тачка побыстрее или навык вождения решат.` : "Без ставки, ничего не потерял."); }
        endRace(); api.persist();
      } else api.toast(`Точка ${r.cp} из ${R.cps.length}`, 900);
    }
    if (r.time > 260) { api.toast("Слишком долго, гонка кончилась", 1800); loseRace(); }
  }
  function loseRace() { endRace(); }

  // ───────── большие дела ─────────
  const heistSpots = HEISTS.map((h) => {
    const [x, z] = G.fromLatLon(h.at[0], h.at[1]);
    const ne = G.nearestEdge(x, z, X.walkRoad, 200);
    const p = ne ? G.along(ne.e, ne.s) : { x, z };
    return { ...h, x: p.x, z: p.z, ref: { name: h.name } };
  });
  const HS = (id) => (C.heists[id] = Object.assign({ scout: 0, kit: false, crew: {}, approach: "quiet", cd: 0 }, C.heists[id] || {}));
  let run = null; // идущее дело: { h, stage, loot }
  const heistSel = () => (C.heistSel ? heistSpots.find((h) => h.id === C.heistSel) : null);
  function selectHeist(id) {
    const h = heistSpots.find((q) => q.id === id);
    if (level() < h.lvl) { api.toast(`Дело откроется на уровне ${h.lvl}`, 1800); return false; }
    C.heistSel = id; api.persist();
    return true;
  }
  const crewCut = (st) => CREW.reduce((a, c) => a + (st.crew[c.id] ? c.cut : 0), 0);
  function heistReady(h) { const st = HS(h.id); return st.scout >= 1 && st.kit && Date.now() > st.cd; }
  function startHeist(h) {
    const st = HS(h.id);
    if (X.busy()) { api.toast("Сначала закончи другое дело", 1600); return; }
    run = { h, st, stage: "inside", loud: st.approach === "loud", alarm: false };
    X.dutyCrime?.();
    guards();
  }
  function guards() {
    const { h, st } = run;
    if (st.crew.muscle) { api.toast("Тимур уложил охрану", 1600); setTimeout(locks, 600); return; }
    let left = h.guards;
    const one = () => X.mash({
      title: `Охрана (${h.guards - left + 1} из ${h.guards})`, text: "Уложи охранника, пока он не нажал тревогу.", quit: "Валить",
      onWin: () => { skillXp("fight", 20); left--; if (left > 0) setTimeout(one, 300); else setTimeout(locks, 300); },
      onFail: () => abortHeist("Охрана отбилась и нажала тревогу. Валите!"),
    });
    one();
  }
  function locks() {
    const { h, st } = run;
    if (run.loud) {
      X.mash({ title: "Дрель", text: "Сверли дверь хранилища. Громко, зато быстро.", quit: "Бросить",
        onWin: () => { run.alarm = true; X.setHeat(5); X.alertCops(80); X.sendCars(4); setTimeout(loot, 300); },
        onFail: () => abortHeist("Сверло сломалось. Валите, пока не приехали"),
      });
      return;
    }
    let left = h.locks;
    const one = () => X.lockpick({
      title: `Замок ${h.locks - left + 1} из ${h.locks}`, tol: 7 + (st.crew.hacker ? 5 : 0) + lockTol(), quit: "Бросить",
      onWin: () => {
        skillXp("lock", 25);
        left--;
        if (!run.alarm && Math.random() < (st.crew.hacker ? 0.05 : 0.12)) { run.alarm = true; api.sfx.hit(); api.toast("Сработала тревога! Копы едут", 2000); X.addHeat(3); X.alertCops(60); X.sendCars(3); }
        if (left > 0) setTimeout(one, 300); else setTimeout(loot, 300);
      },
    });
    one();
  }
  function loot() {
    const { h, st } = run;
    const T = (run.alarm ? 7 : 12) + (st.crew.hacker ? 3 : 0);
    const top = rndi(h.loot[0], h.loot[1]);
    const wrap = document.createElement("div");
    wrap.className = "loot";
    wrap.innerHTML = '<div class="loot-bar"><div class="loot-fill"></div></div><p class="crack-count"></p>';
    const fill = wrap.querySelector(".loot-fill"), count = wrap.querySelector(".crack-count");
    let t = 0, raf = 0, last = performance.now(), done = false;
    const take = () => Math.floor(top * Math.min(1, t / T));
    const finish = (late) => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      X.closeDialog();
      run.loot = take();
      if (late) { run.alarm = true; X.setHeat(5); X.sendCars(4); }
      const heat = (run.alarm ? 5 : 2) - (st.crew.driver ? 2 : 0);
      X.setHeat(Math.max(X.heat(), heat)); X.alertCops(run.alarm ? 80 : 30);
      if (!run.alarm) skillXp("stealth", 40);
      run.stage = "escape";
      C.hot = run.loot; C.hotId = h.id; api.persist();
      api.sfx.big();
      X.news(`Срочно: ограблен ${h.name}. Полиция перекрывает центр`);
      api.toast(`В сумках ${fmt(run.loot)}. Довези до дома или своего дома — там посчитаем`, 3200);
    };
    const tick = (now) => {
      t += (now - last) / 1000; last = now;
      fill.style.width = Math.min(100, (t / T) * 100) + "%";
      wrap.classList.toggle("warn", t > T - 2.5);
      count.textContent = t > T - 2.5 ? "Сирены уже близко!" : `В сумках ${fmt(take())}`;
      if (t >= T) { finish(true); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    X.dialog({ title: "Грузим: " + h.name, body: wrap, cleanup: () => { cancelAnimationFrame(raf); }, options: [{ label: "Уходим", main: true, fn: () => finish(false) }] });
  }
  function abortHeist(msg) {
    if (!run) return;
    X.addHeat(2.5); X.alertCops(50); X.sendCars(2);
    run.st.cd = Date.now() + 10 * 60000;
    run = null; api.persist(); api.sfx.hit();
    X.say("Дело сорвалось", msg + " Попробовать снова можно через 10 минут.");
  }
  // убежище: дом или любой свой дом
  const safehouses = () => [X.homeMarker, ...X.markers.filter((m) => m.kind === "house" && C.houses[m.ref.id])];
  function updateHeist(dt) {
    if (!run && C.hot) {
      // игру закрыли посреди отхода: добыча при тебе
      const h = heistSpots.find((q) => q.id === C.hotId) || heistSpots[0];
      run = { h, st: HS(h.id), stage: "escape", loot: C.hot, alarm: false };
    }
    if (run?.stage === "escape") {
      const s = safehouses().sort((a, b) => dist(a) - dist(b))[0];
      if (s && dist(s) < 4.5 && X.heat() < 0.05) payHeist();
      else if (s && dist(s) < 4.5 && !run.told) { run.told = true; api.toast("С хвостом домой нельзя. Оторвись от копов", 1800); }
      else if (s && dist(s) > 6) run.told = false;
      return;
    }
    const h = heistSel();
    if (!h || run) return;
    const st = HS(h.id);
    if (st.scout < 1 && dist(h) < 40) {
      st.scout = Math.min(1, st.scout + dt / 20);
      if (st.scout >= 1) { api.sfx.big(); gainXp(40, "разведка"); X.say("Разведка готова", `${h.name}: охранников ${h.guards}, замков ${h.locks}. Купи снаряжение и собери команду в телефоне, в «Делах».`); api.persist(); }
    }
  }
  function payHeist() {
    const { h, st, loot } = run;
    const cut = crewCut(st);
    const mine = Math.round(loot * (1 - cut));
    save.coins += mine;
    C.hot = 0; C.hotId = null;
    st.scout = 0; st.kit = false; st.crew = {}; st.cd = Date.now() + 40 * 60000;
    C.lifeStats.heists++;
    run = null;
    X.event?.("heist");
    bigJob({ jewel: 5, bank: 6, mall: 7, vault: 9 }[h.id] || 1, h.lvl * 7200, h.name);
    X.online?.turf("heist");
    api.persist(); api.sfx.big();
    X.say("Дело сделано", `${h.name}: добыча ${fmt(loot)}${cut ? `, команде ${Math.round(cut * 100)}%` : ""}. Тебе ${fmt(mine)} в сейф. Следующее дело можно готовить через 40 минут.`);
  }
  // забрали в отделение: горячие деньги пропали
  function onJail() {
    if (C.hot) { const lost = C.hot; C.hot = 0; C.hotId = null; run = null; api.persist(); setTimeout(() => api.toast(`Добычу с дела (${fmt(lost)}) забрали как улику`, 2600), 800); }
    if (race) endRace();
  }

  // ───────── заботы бизнесов ─────────
  const ISSUES = {
    tax: { name: "Налоговая", text: "Пришла проверка из налоговой. Пока не решишь, выручка стоит." },
    check: { name: "Проверка", text: "Пожарные нашли нарушения. Касса закрыта до штрафа." },
    raiders: { name: "Рейдеры", text: "Рейдеры пытаются отжать точку. Приезжай сам, иначе через 2 суток бизнес уйдёт им." },
  };
  function issueTick() {
    const now = Date.now();
    for (const b of X.ALLBIZ) {
      const st = C.biz[b.id];
      if (!st) continue;
      if (st.issue) {
        if (st.issue.kind === "raiders" && now - st.issue.at > 48 * 3600000) {
          delete C.biz[b.id]; X.news(`Рейдеры забрали «${b.name}»`); api.toast(`Рейдеры отжали «${b.name}»: ты не приехал`, 3000);
          X.online?.release("biz", b.id); X.refreshMarkers();
        }
        continue;
      }
      if (!st.nextIssue) { st.nextIssue = now + rnd(25, 70) * 60000; continue; }
      if (now < st.nextIssue) continue;
      const kind = pickR(["tax", "tax", "check", "raiders"]);
      st.frozen = X.register(b);
      st.issue = { kind, at: now };
      X.news(`${ISSUES[kind].name}: «${b.name}»`);
      if (X.active()) api.toast(`${ISSUES[kind].name} в «${b.name}». Выручка стоит, загляни в телефон`, 2800);
    }
    api.persist();
  }
  function resolveIssue(b) {
    const st = C.biz[b.id];
    if (!st?.issue) return;
    st.last = Date.now() - ((st.frozen || 0) / X.bizRate(b, st)) * 60000;
    delete st.issue; delete st.frozen;
    st.nextIssue = Date.now() + rnd(40, 90) * 60000;
    api.persist(); X.refreshMarkers?.();
  }
  // кнопки для заботы: в диалоге бизнеса и в телефоне (там без рейдеров)
  function issueOptions(b, remote) {
    const st = C.biz[b.id], is = st?.issue;
    if (!is) return [];
    const price = (k) => Math.round(b.price * k);
    if (is.kind === "tax") return [
      { label: `Заплатить налог ${fmt(price(0.1))}`, main: true, disabled: X.money() < price(0.1), fn: () => { if (X.pay(price(0.1))) { resolveIssue(b); api.toast("Налоговая довольна"); } } },
      { label: `Договориться за ${fmt(price(0.04))}`, sub: "шанс 60%, иначе штраф ×2", disabled: X.money() < price(0.04), fn: () => {
        if (!X.pay(price(0.04))) return;
        if (Math.random() < 0.6) { resolveIssue(b); api.toast("Договорились"); }
        else { api.toast(`Не прокатило. Ещё ${fmt(price(0.2))} штрафа`, 2200); if (X.pay(Math.min(X.money(), price(0.2)))) resolveIssue(b); }
      } },
    ];
    if (is.kind === "check") return [{ label: `Заплатить штраф ${fmt(price(0.05))}`, main: true, disabled: X.money() < price(0.05), fn: () => { if (X.pay(price(0.05))) { resolveIssue(b); api.toast("Касса снова работает"); } } }];
    if (remote) return [{ label: "Рейдеров решают только лично", disabled: true, sub: "приезжай на точку" }];
    return [
      { label: "Выгнать рейдеров", main: true, sub: "драка", fn: () => X.mash({ title: "Рейдеры", text: "Выкинь их с точки.", quit: "Отойти", onWin: () => { skillXp("fight", 30); gainXp(60, "рейдеры"); resolveIssue(b); api.toast("Рейдеры ушли. Точка твоя"); }, onFail: () => api.toast("Не вышло. Попробуй ещё", 1600) }) },
      { label: `Откупиться ${fmt(price(0.25))}`, disabled: X.money() < price(0.25), fn: () => { if (X.pay(price(0.25))) { resolveIssue(b); api.toast("Откупился"); } } },
    ];
  }

  // ───────── 5 звёзд: вертолёт и мосты ─────────
  const heli = new THREE.Group();
  {
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), std({ color: "#24335e", metalness: 0.5, roughness: 0.4 }));
    body.scale.set(1, 0.8, 1.8);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 3.4), std({ color: "#24335e" }));
    tail.position.set(0, 0.2, 2.8);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.06, 0.3), std({ color: "#111" }));
    rotor.position.y = 1.15;
    const rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5, 34, 20, 1, true), new THREE.MeshBasicMaterial({ color: "#fff6c8", transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.y = -17;
    const glow = new THREE.Mesh(new THREE.CircleGeometry(5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#fff6c8", transparent: true, opacity: 0.12, depthWrite: false }));
    heli.add(body, tail, rotor, rotor2, cone);
    heli.userData = { rotor, rotor2, glow, cone };
    scene.add(glow);
    glow.visible = false;
  }
  heli.visible = false;
  scene.add(heli);
  const hp = { x: 0, z: 0 };
  let blocks = [];   // перекрытые мосты
  let blockT = 0;
  function placeBlocks() {
    clearBlocks();
    // мосты берём из загруженных кусков карты: у дорог на мосту стоит флаг
    const bridges = [];
    const ti = Math.floor(P.x / G.T), tj = Math.floor(P.z / G.T);
    for (let i = ti - 4; i <= ti + 4; i++) for (let j = tj - 4; j <= tj + 4; j++) {
      const t = G.tile(i, j);
      if (!t) continue;
      for (const r of t.r) {
        if (!(r.flags & 2) || r.cl > 6 || r.pts.length < 4) continue;
        const q = Math.floor(r.pts.length / 4) * 2;
        const x = r.pts[q], z = r.pts[q + 1], dx = r.pts[q + 2] - r.pts[q], dz = r.pts[q + 3] - r.pts[q + 1], L = Math.hypot(dx, dz) || 1;
        bridges.push({ m: { x, z, dx: dx / L, dz: dz / L }, w: r.w, d: Math.hypot(x - P.x, z - P.z) });
      }
    }
    bridges.sort((a, b) => a.d - b.d);
    const used = [];
    for (const b of bridges) {
      if (b.d > 850 || used.some((u) => Math.hypot(u.x - b.m.x, u.z - b.m.z) < 120)) continue;
      used.push(b.m);
      // две машины поперёк моста и лента между ними; ставим прямо в сцену
      const a = Math.atan2(-b.m.dx, -b.m.dz) + Math.PI / 2, px = -b.m.dz, pz = b.m.dx;
      const parts = [];
      for (const s of [-1, 1]) {
        const { g: car } = X.buildCar(null, true);
        car.position.set(b.m.x + px * s * 2.6, 0, b.m.z + pz * s * 2.6); car.rotation.y = a;
        parts.push(car);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(b.w + 2, 0.5, 0.25), std({ map: X.stripeTex("#ff4140", "#f4f1ea") }));
      bar.position.set(b.m.x - b.m.dx * 2.6, 0.8, b.m.z - b.m.dz * 2.6); bar.rotation.y = a;
      scene.add(bar); parts.push(bar);
      blocks.push({ parts, x: b.m.x, z: b.m.z, r: Math.max(6, b.w / 2 + 2.5) });
      if (blocks.length >= 4) break;
    }
    if (blocks.length) api.toast(`Перекрыли ${blocks.length > 1 ? "мосты" : "мост"} через реку`, 2000);
  }
  function clearBlocks() { for (const b of blocks) for (const o of b.parts) scene.remove(o); blocks = []; }
  function updateWanted(dt) {
    const hot = X.heat() >= 4.5;
    if (hot && !heli.visible) { heli.visible = true; hp.x = P.x + 120; hp.z = P.z + 120; api.toast("Вертолёт в небе. Прячься под мостами и во дворах", 2400); }
    if (!hot && X.heat() < 3 && heli.visible) { heli.visible = false; heli.userData.glow.visible = false; }
    if (heli.visible) {
      // потерял из виду — кружит над тем местом, где видел
      const k = Math.min(1, dt * 0.6), T = X.hunt?.trail, lost = T && T.t > 2.5 && T.t < 90; hp.a = (hp.a || 0) + dt * 0.4; const tx = lost ? T.x + Math.cos(hp.a) * 48 : P.x, tz = lost ? T.z + Math.sin(hp.a) * 48 : P.z;
      hp.x += (tx - hp.x) * k; hp.z += (tz - hp.z) * k;
      heli.position.set(hp.x, 34, hp.z);
      heli.rotation.y = Math.atan2(-(tx - hp.x), -(tz - hp.z));
      heli.userData.rotor.rotation.y += dt * 30; heli.userData.rotor2.rotation.y += dt * 30;
      heli.userData.glow.visible = heli.userData.cone.visible = night(); heli.userData.glow.position.set(hp.x, 0.08, hp.z); // днём прожектор выключен: иначе весь экран в жёлтой плёнке
    }
    blockT -= dt;
    if (hot && blockT <= 0) { blockT = 25; if (!blocks.length || blocks.every((b) => dist(b) > 900)) placeBlocks(); }
    if (X.heat() < 2 && blocks.length) clearBlocks();
    // в перекрытие не проехать
    for (const b of blocks) {
      const d = dist(b);
      if (d < b.r) {
        const k = b.r / Math.max(d, 0.01);
        P.x = b.x + (P.x - b.x) * k; P.z = b.z + (P.z - b.z) * k;
        if (P.car && (P.cv || 0) > 3) { P.cv = 0; api.sfx.hit(); api.toast("Мост перекрыт", 900); }
      }
    }
  }
  const heliOn = () => heli.visible;

  // ───────── тайники и граффити ─────────
  const spots = [];
  {
    const rub = X.HOUSES.find((h) => X.districtAt(h.x ?? 0, h.z ?? 0)?.id === "rublevka") || X.markers.find((m) => m.kind === "house" && m.ref.big);
    SPOTS.forEach(([name, lat, lon], i) => {
      let x, z;
      if (!lat) { const m = X.markers.find((q) => q.kind === "house" && q.ref.big); if (!m) return; x = m.x + 20; z = m.z; }
      else [x, z] = G.fromLatLon(lat, lon);
      const ne = G.nearestEdge(x, z, X.walkRoad, 160);
      if (!ne) return;
      const p = G.along(ne.e, ne.s);
      // граффити на стене: от дороги в сторону дома
      const side = ((x - p.x) * -p.dz + (z - p.z) * p.dx) >= 0 ? 1 : -1;
      const off = ne.e.w / 2 + 2.6;
      spots.push({ id: "s" + i, name, kind: i % 2 ? "graffiti" : "stash", x: p.x - p.dz * off * side, z: p.z + p.dx * off * side, nx: -p.dz * side, nz: p.dx * side, cash: 1000 + ((i * 7919) % 2000), mesh: null });
    });
    void rub;
  }
  const TAGS = ["ХАПУГА", "МСК", "ЦАРЬ", "ДВИЖ", "777", "БРАТВА"];
  function graffitiTex(i) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    const hue = (i * 47) % 360;
    g.font = 'bold 64px "Russo One", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 10; g.strokeStyle = "#111"; g.strokeText(TAGS[i % TAGS.length], 128, 66);
    const gr = g.createLinearGradient(0, 30, 0, 100); gr.addColorStop(0, `hsl(${hue},90%,60%)`); gr.addColorStop(1, `hsl(${(hue + 60) % 360},90%,50%)`);
    g.fillStyle = gr; g.fillText(TAGS[i % TAGS.length], 128, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function spotMesh(s, i) {
    if (s.kind === "stash") {
      const m = crate("#8a6430"); m.scale.set(0.7, 0.7, 0.7); m.position.set(s.x, 0.25, s.z);
      return m;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ map: graffitiTex(i), transparent: true }));
    m.position.set(s.x + s.nx * 0.6, 1.8, s.z + s.nz * 0.6);
    m.rotation.y = Math.atan2(-s.nx, -s.nz);
    return m;
  }
  function updateSpots(near) {
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i], d = dist(s), got = C.found[s.id];
      const show = d < 160 && (s.kind === "graffiti" ? got : !got);
      if (show && !s.mesh) { s.mesh = spotMesh(s, i); scene.add(s.mesh); }
      else if (!show && s.mesh) { scene.remove(s.mesh); s.mesh = null; }
      if (s.mesh && s.kind === "stash") s.mesh.rotation.y += 0.02;
      if (got || P.car || d > 2.4) continue;
      near(d + 0.2, { label: s.kind === "stash" ? "Забрать тайник" : "Набить граффити", fn: () => takeSpot(s) });
    }
  }
  function takeSpot(s) {
    const done = () => {
      C.found[s.id] = true; C.cash += s.cash;
      gainXp(30); dailyTick("stash"); api.sfx.big();
      const n = Object.keys(C.found).length;
      api.toast(`${s.kind === "stash" ? "Тайник" : "Граффити"}: ${s.name}. +${fmt(s.cash)}. Найдено ${n} из ${spots.length}`, 2400);
      if (n >= spots.length && !C.titles.includes("Знаток Москвы")) {
        C.titles.push("Знаток Москвы"); save.coins += SPOT_PRIZE;
        X.say("Вся Москва твоя", `Все ${spots.length} тайников и граффити. Приз ${fmt(SPOT_PRIZE)} в сейф и титул «Знаток Москвы».`);
      }
      if (s.mesh) { scene.remove(s.mesh); s.mesh = null; }
      api.persist();
    };
    if (s.kind === "stash") { done(); return; }
    // граффити: пара секунд с баллончиком
    const wrap = document.createElement("div");
    wrap.className = "loot";
    wrap.innerHTML = '<div class="loot-bar"><div class="loot-fill"></div></div><p class="crack-count">Красишь стену. Смотри, чтобы не спалили.</p>';
    const fill = wrap.querySelector(".loot-fill");
    let t = 0, raf = 0, last = performance.now();
    const tick = (now) => {
      t += (now - last) / 1000; last = now;
      fill.style.width = Math.min(100, (t / 2.5) * 100) + "%";
      if (t >= 2.5) { X.closeDialog(); done(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    X.dialog({ title: "Граффити: " + s.name, body: wrap, cleanup: () => cancelAnimationFrame(raf), options: [{ label: "Бросить" }] });
  }

  // ───────── кадр ─────────
  let issueT = 2, drove = 0, lastMoney = null;
  function update(dt, near) {
    if (!X.active()) return;
    // сколько заработал сегодня: рост денег целиком
    const m = X.money();
    if (lastMoney != null && m > lastMoney && C.daily) { const v = m - lastMoney; C.daily.earned = (C.daily.earned || 0) + v; dailyTick("earn", v); }
    lastMoney = m;
    if (P.car && P.speed > 1) {
      const step = P.speed * dt;
      drove += step;
      if (drove > 50) { skillXp("drive", 1); dailyTick("drive", drove); drove = 0; }
    }
    issueT -= dt;
    if (issueT <= 0) { issueT = 60; issueTick(); }
    // события: не мешают сюжету на время и чужим сменам
    if (ev2) updateEvent(dt, near);
    else if (!race && !run) {
      evT -= dt;
      if (evT <= 0) { evT = rnd(100, 160); if (!X.busy() && !X.missionRisky()) spawnEvent(); }
    }
    if (race) updateRace(dt, near);
    updateHeist(dt);
    const h = heistSel();
    if (h && !run && heistReady(h) && !P.car && dist(h) < 3) near(0.1, { label: "Начать дело", fn: () => startHeist(h) });
    updateWanted(dt);
    updateSpots(near);
  }
  // что показать в плашке задания, если сейчас идёт своё дело
  function hud(hasMission) {
    if (race && race.stage !== "go") return [`Гонка: точка ${race.cp + 1} из ${race.route.cps.length}`, `Время ${race.time.toFixed(0)} с${race.bet ? `, на кону ${fmt(race.bet * 2)}` : ""}. Голубые кольца — маршрут.`];
    if (race) return ["Уличная гонка", `Приезжай на старт за рулём. Осталось ${Math.ceil(race.t)} с`];
    if (run?.stage === "escape") return [`Отход: ${fmt(run.loot)} в сумках`, X.heat() >= 0.05 ? "Оторвись от копов и вези домой" : "Вези добычу домой или в свой дом"];
    if (ev2) return [ev2.title, `${eventHint()}. Осталось ${Math.max(0, Math.ceil(ev2.t))} с`];
    const h = heistSel();
    if (h && !run && !hasMission) {
      const st = HS(h.id);
      if (Date.now() < st.cd) return null;
      if (st.scout < 1) return [`Дело: ${h.name}`, dist(h) < 40 ? `Разведка ${Math.round(st.scout * 100)}%. Стой рядом` : "Сначала разведка: съезди и постой рядом 20 секунд"];
      if (!st.kit) return [`Дело: ${h.name}`, "Купи снаряжение в телефоне, в «Делах»"];
      return [`Дело: ${h.name}`, "Всё готово. Приходи на место и жми «Начать дело»"];
    }
    return null;
  }
  // цели: столбы света и отметки на карте
  function lifeTargets() {
    const out = [];
    const es = eventSpot();
    if (es) out.push({ x: es.x, z: es.z, color: "#ff5a3c", beacon: evBeacon });
    if (race && race.stage !== "go") { const cp = race.route.cps[race.cp]; out.push({ x: cp.x, z: cp.z, color: "#3fd6ff", beacon: raceBeacon }); }
    if (run?.stage === "escape") { const s = safehouses().sort((a, b) => dist(a) - dist(b))[0]; if (s) out.push({ x: s.x, z: s.z, color: "#4cc178", beacon: heistBeacon }); }
    else { const h = heistSel(); if (h && !run && Date.now() > HS(h.id).cd) out.push({ x: h.x, z: h.z, color: "#4cc178", beacon: heistBeacon }); }
    return out;
  }
  function render() {
    for (const b of [evBeacon, heistBeacon, raceBeacon]) b.visible = false;
    for (const t of lifeTargets()) { t.beacon.visible = true; t.beacon.position.set(t.x, 30, t.z); }
    if (ev2?.npc) {
      const n = ev2.npc;
      n.rig.root.position.set(n.x, 0, n.z); n.rig.root.rotation.y = n.dir;
      X.pose(n.rig, n.phase, false, false, 0, 1);
    }
  }
  function drawMap(c, mx, mz, S, now) {
    for (const t of lifeTargets()) {
      const x = mx(t.x), z = mz(t.z);
      c.fillStyle = t.color; c.strokeStyle = "#000"; c.lineWidth = 2;
      if (x > 6 && x < S - 6 && z > 6 && z < S - 6) { c.beginPath(); c.arc(x, z, 7, 0, Math.PI * 2); c.fill(); c.stroke(); }
      else {
        const a = Math.atan2(z - S / 2, x - S / 2), R = S / 2 - 26;
        c.save(); c.translate(S / 2 + Math.cos(a) * R, S / 2 + Math.sin(a) * R); c.rotate(a);
        c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -7); c.lineTo(-6, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
      }
    }
    for (const b of blocks) { c.fillStyle = Math.floor(now / 250) % 2 ? "#ff4140" : "#5b8cff"; c.fillRect(mx(b.x) - 6, mz(b.z) - 3, 12, 6); }
    if (heli.visible) { c.strokeStyle = "#fff6c8"; c.lineWidth = 2; c.beginPath(); c.arc(mx(hp.x), mz(hp.z), 9, 0, Math.PI * 2); c.stroke(); }
  }

  function onEnter() {
    ensureDaily();
    issueTick();
  }

  return {
    update, render, drawMap, hud, onEvent, onJail, onEnter,
    level, rank, levelProgress, gainXp, bigJob, carLevel, houseLevel, carMul, lockTol, fightPow, heatMul, skillLvl, skillXp,
    night, heliOn, heliAt: hp, issueOptions, resolveIssue, ISSUES,
    dailyList, get daily() { return C.daily; }, ensureDaily, STREAK,
    heists: heistSpots, HS, selectHeist, heistSel, crewCut, get run() { return run; },
    buyKit: (id) => { const h = heistSpots.find((q) => q.id === id), st = HS(id); if (st.kit || !X.pay(h.kit)) return false; st.kit = true; api.persist(); return true; },
    hire: (id, cid, on) => { const st = HS(id); const c = CREW.find((q) => q.id === cid); if (on && level() < c.lvl) return false; st.crew[cid] = on; api.persist(); return true; },
    setApproach: (id, a) => { HS(id).approach = a; api.persist(); },
    spots, offerRace: () => { if (!P.car) { api.toast("Гонки только на тачке", 1500); return false; } return offerRace(false); },
    spawnEvent, get ev() { return ev2; }, get race() { return race; }, UNLOCKS,
    _dbg: { get blocks() { return blocks; }, placeBlocks, takeSpot, startRace, finishEvent, payHeist },
  };
}
