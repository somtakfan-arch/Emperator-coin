// Воры и гангстеры, которые играют как живые люди. У каждого свои «руки»: те же W A S D, Shift, пробел, Q, R и мышь, что у игрока,
// та же скорость, та же дыхалка и тот же прыжок. Что жать в драке, взято из записей настоящей игры: короткие тычки A и D, длинные заходы
// вбок, шаг назад, перезарядка на бегу. Голова решает, куда и зачем: обнести магазин, поймать прохожего, поделить район, уйти от копов.
//
// createBots(X, Q) → { step, police, duel, run, evade, hurt, pose, labels, recycle, … }. За рулём ими правит botcars.js
import { WEAPONS, nameOf } from "./items.js";
import { modelOf } from "./fashion.js";
import { createRides } from "./botcars.js";

const hyp = Math.hypot, abs = Math.abs, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), yawTo = (dx, dz) => Math.atan2(-dx, -dz), pick = (L) => L[Math.floor(Math.random() * L.length)], bell = () => Math.random() + Math.random() + Math.random() - 1.5;

// ───────── клавиши ─────────
const W = 1, S = 2, A = 4, D = 8, RUN = 16, SIDE = A | D;
const flip = (k) => (k & ~SIDE) | (k & A ? D : 0) | (k & D ? A : 0);
// что жмут в драке: клавиши и сколько секунд держат. q — другой ствол, r — перезарядить, j — прыжок
const FIGHT = [
  [[W, 1.0], [A, 0.16], [S | D, 0.2], [W, 0.3], [A, 1.1], [A | S, 0.22], [W, 0.5], "q", [W | D, 0.3], "r", [D, 0.4]],
  [[D | S, 0.2], [W, 0.62], [S, 0.12], [A, 0.14], [W, 0.16], [D, 0.2], [A, 0.55], [D, 0.24], [W, 0.35]],
  [[W, 0.4], [S, 0.13], [A, 0.12], [W, 0.15], [S, 0.12], [D, 0.16], [A, 0.13], [W, 0.14], [A, 1.0], [S, 0.2], [D, 0.5], [W, 0.5], [S, 0.14], [A, 0.3]],
  [[D, 0.9], "j", [D | W, 0.35], [A, 0.7], [S | A, 0.4], "r", [W, 0.25], [D, 0.3]],
  [[A, 0.24], [D, 0.22], [A, 0.2], [D, 0.75], [W | D, 0.3], [A, 0.6], "j", [A | W, 0.3]],
];
// просто бежит по делам: Shift зажат, раз в пару секунд прыжок
const TRAVEL = [
  [[W, 0.9], "j", [W, 1.4], [W | D, 0.16], [W, 1.1], "j", [W, 1.5], [W | A, 0.22], [W, 1.2]],
  [[W, 0.5], "j", [W, 1.5], [W | A, 0.14], [W | D, 0.18], [W, 1.0], "j", [W, 2.0]],
  [[W, 1.6], [W | D, 0.3], "j", [W, 1.4], [W | A, 0.12], [W, 0.6], "j", [W, 1.2]],
];
// Драка живого игрока снята с видео по нажатиям, это круг секунд на пять. Рывок с прыжками: мимо врага, за спину, вбок или на капот,
// на бегу перезарядка, аптечка и другой ствол. Резкий разворот мышкой. Длинная очередь под прицелом, отходя назад и вбок. И снова рывок
const DASH = [
  [[W, 0.2], "j", [W, 0.55], [W | A, 0.22], [W, 0.35], "j", [W, 1.0]],
  ["j", [W, 0.6], [W | D, 0.2], [W, 0.45], "j", [W | A, 0.25], [W, 0.8]],
  [[W | D, 0.25], "j", [W, 1.0], "j", [W, 0.5], [W | A, 0.2], [W, 0.6]],
  [[W, 0.7], "j", [W | A, 0.3], [W, 0.7], "j", [W, 0.6]],
];
const SPRAY = [
  [[S, 0.95], [D, 0.5], [S | D, 0.3]],
  [[S, 0.4], [D, 0.55], [S, 0.35], [A, 0.3]],
  [[0, 0.2], [S, 0.6], [S | A, 0.3], [A, 0.5]],
  [[D, 0.7], [S | D, 0.35], [S, 0.5]],
  [[W | D, 0.25], [D, 0.5], [S, 0.6]],
];
const JUMP = 4.7, DROP = 12.6;

// ───────── команды и ники ─────────
// top, legs, shoes, hat: какой одеждой и какого цвета собирать лук; like: что им больше по душе
const BLACK = "#17181b", GOLD = "#e2ad3e";
export const CREWS = {
  six: { n: "Банда 67", tag: "67", c: "#c6ff2e", dot: "#8fd400", like: { fight: 1.6, shop: 1.1, mug: 1.2, hang: 1 }, top: [["hoodie", "#9fd63a"], ["hoodie", BLACK], ["bomber", BLACK], ["puffer", BLACK]], legs: [["cargo", BLACK], ["jeans", "#3a3d44"]], shoes: [["tennis", "#f2efe8"], ["run", BLACK]], hat: [["beanie", "#9fd63a"], ["cap", BLACK], null], mask: [["bandana", "#8fbf2a"], null, null] },
  podval: { n: "Подвал", tag: "ПДВ", c: "#d7dbe2", dot: "#3b3e46", like: { fight: 0.8, shop: 2.4, mug: 1.4, hang: 0.6 }, top: [["hoodie", BLACK], ["bomber", BLACK], ["leather", BLACK], ["hoodie", "#3a3d44"]], legs: [["cargo", BLACK], ["track", BLACK]], shoes: [["boots", BLACK], ["run", BLACK]], hat: [["beanie", BLACK], null], mask: [["balaclava"], ["balaclava"], ["bandana", BLACK]], gloves: 1 },
  ring: { n: "Третье кольцо", tag: "3К", c: "#ffa14a", dot: "#ff8a1f", like: { fight: 1.1, shop: 1.2, mug: 0.9, hang: 1.2, car: 2.5 }, top: [["bomber", "#ff7a2f"], ["leather", BLACK], ["tracktop", "#ff7a2f"], ["hoodie", "#8a8f9a"]], legs: [["jeans", BLACK], ["track", BLACK]], shoes: [["run", "#c8352e"], ["tennis", BLACK]], hat: [["cap", "#ff7a2f"], ["cap", BLACK], null], mask: [null], glasses: "sport" },
  mazh: { n: "Патрики", tag: "ПТР", c: "#ffd76a", dot: "#e0a92a", like: { fight: 0.7, shop: 0.7, mug: 0.5, hang: 2.4, car: 1.6 }, top: [["coat", "#d9c39a"], ["suit", "#1d2a4a"], ["coat", BLACK], ["puffer", "#f2efe8"]], legs: [["trousers", BLACK], ["jeans5", "#3a3d44"]], shoes: [["oxford", BLACK], ["tennis", "#f2efe8"]], hat: [null], mask: [null], glasses: "aviator", chain: 1.75 },
  sport: { n: "Спортики", tag: "СПТ", c: "#ff8f86", dot: "#ff5a4f", like: { fight: 2, shop: 0.8, mug: 1.2, hang: 0.9 }, gang: "sport", top: [["tracktop", "#7c1f22"], ["puffer", "#7c1f22"], ["tracktop", BLACK]], legs: [["track", "#7c1f22"], ["track", BLACK]], shoes: [["run", "#f2efe8"], ["run", BLACK]], hat: [["cap", "#7c1f22"], ["beanie", BLACK], null], mask: [null], chain: 1 },
  jackal: { n: "Шакалы", tag: "ШКЛ", c: "#d9b3ff", dot: "#c084ff", like: { fight: 1.8, shop: 1, mug: 1.6, hang: 0.8 }, gang: "jackal", top: [["bomber", "#46265f"], ["hoodie", "#46265f"], ["leather", BLACK]], legs: [["jeans", BLACK], ["cargo", BLACK]], shoes: [["boots", BLACK], ["tennis", BLACK]], hat: [["beanie", "#46265f"], null], mask: [["bandana", "#5a3478"], null], glasses: "shades" },
  solo: { n: "Сам по себе", tag: "", c: "#ffffff", dot: "#8b8f98", like: { fight: 0.8, shop: 1.4, mug: 1.4, hang: 1 }, top: [["hoodie"], ["puffer"], ["bomber"], ["parka"], ["tracktop"], ["fleece"], ["leather"]], legs: [["jeans"], ["cargo"], ["track"]], shoes: [["run"], ["tennis"], ["boots"]], hat: [["beanie"], ["cap"], null], mask: [null, null, null, ["bandana", "#6b1f2a"]] },
};
// звёздочка — играет за девушку, после двоеточия — голова-маска
const NICKS = {
  six: "six_seven|Кефир|Пельмень_67|*Чебупеля|turbo_gus|Сырок|Лёха с района|Барсук|kompot|Вован Газель",
  podval: "Тихий|Отмычка|Ночной_Дворник|Крот|Без_Лица|Сосед Снизу|Шорох|*kisa_v_maske|Пакет|Молчун",
  ring: "Третий Ряд|Педаль_в_Пол|Юзом|*drift_babushka|Кольцо_3|Лысая Резина|Жорик Турбо|*apex_anya|Поребрик",
  mazh: "Папа_Купил|*Матча на Миндальном|Арсений|Золотой|*Круассан|Вип Вип|*Соня Бронная|Столик_у_Окна|kashemir",
  sport: "Бицуха|Тренер|Семки|Три Подхода|Гантеля|Турник|*Планка|Кросс|Разминка",
  jackal: "Клык|Рыжий|Хвост|Сумрак|Лапа|*Лисица|Вой|Жекин Брат",
  solo: "НеТрогайМешок|МамаЯвМоскве|*Соседка|Дед_на_Деле|Полоскун:coon|xX_shaurma_Xx|Гном с Арбата|ping_999|Лагаю|Медведь_Гриша:bear|*Матрёна:matr|Снег_Идёт:snowy|Курьер Без Заказа|Случайный Прохожий|*Бабушка_PRO|НеБот_Честно",
};
const ROSTER = []; for (const [crew, s] of Object.entries(NICKS)) for (const q of s.split("|")) { const [nm, head] = q.split(":"); ROSTER.push({ i: ROSTER.length, crew, nick: nm.replace("*", ""), f: nm[0] === "*", head }); }
const SKINS = ["#e2b48f", "#d9a882", "#e8c3a0", "#c98f68", "#f0cfb0", "#a9714c"], HAIR = ["#1b1410", "#2a1a10", "#3a2516", "#5a3a20", "#8a5a2c", "#c9a468"];
const GUNS = [["pm", "osa", "tt", "pm"], ["tt", "nagan", "glock", "sawn"], ["glock", "uzi", "sawn", "pump", "uzi"], ["aksu", "uzi", "deagle", "pump", "aksu"], ["ak", "ak", "aksu", "deagle", "pump"]]; // по уровню: у опытных автоматы
const RANGE = { melee: 1.2, shot: 7, pistol: 12, auto: 17 };
const LOOT = ["phone", "ears", "watch", "swiss", "ring", "chain", "tablet", "camera", "perfume", "sneakers", "jacket"];
// что пишут в чат: коротко и по делу
const TALK = {
  hi: ["здарова", "ку", "го вместе?", "у кого тачка есть", "ты новенький?", "привет соседям", "чё как", "кто в центре?", "дай сотку до завтра", "классный мешок", "тут менты ходят, осторожно"],
  hero: ["мешок сюда", "о, жертва", "не беги, устанешь", "делиться надо", "стой, поговорим", "сам отдашь или помочь?"], beef: ["это наш район", "слышь, стоять", "ща будет жарко", "ты попал", "давай один на один", "вали отсюда"],
  kill: ["изи", "гг", "сиди отдыхай", "следующий", "учись, пока живой", "минус один", "спасибо за мешок"], dead: ["да ну нафиг", "у меня пинг", "читер", "ещё увидимся", "со спины нечестно", "я чай пил", "аптечку дайте"],
  shop: ["я за покупками", "касса зовёт", "кто на шухере?", "две минуты и валим"], loot: ["валим валим", "полный мешок", "скидка сто процентов", "я богат"], cops: ["менты!", "атас", "это не моё", "я просто мимо шёл"], cuff: ["звоните адвокату", "за что??", "я выйду и найду", "ну всё, приехали"], mug: ["телефон гони", "карманы выверни", "спокойно, просто грабёж"], heal: ["дайте подышать", "лечусь, не стреляйте"], back: ["я вернулся", "где он?", "реванш"],
};
// свои ребята у каждого: сколько ботов рядом и как часто лезут к игроку, секунды
const MOOD = { calm: [1e9, 1e9], norm: [230, 380], bold: [80, 140] }, CROWD = { low: 12, mid: 15, high: 18, ultra: 20 };

export function createBots(X, Q) {
  const { THREE, P, C, G, api, npcs, scene, fmt } = X, list = [], tags = [], used = new Set(), V = new THREE.Vector3();
  let budget = 1, sewing = 0, T = 0, fillT = 3, feedT = 0, heroT = rnd(150, 260), fightT = rnd(12, 24), shopT = rnd(16, 34), mugT = rnd(8, 16), carT = rnd(14, 30), leaps = 0, tagT = 0, noiseT = 0;
  const mood = () => MOOD[Q.mood?.()] || MOOD.norm, alive = (n) => !!n && !n.dead && n.state !== "down" && !(n.b?.gone > 0) && (!n.bot || list.includes(n));
  const out = (n) => alive(n) && !n.b.car && !n.b.pass; // на улице, не в машине
  const heroOk = () => !P.knocked && !X.inside() && !X.guns.dead && !P.doll;
  const busy = (t) => (t === P ? heroOk() : alive(t) && !t.b?.car && !t.b?.pass);
  const nick = (n) => (n === P ? "ты" : n?.b?.r ? (CREWS[n.b.r.crew].tag ? `[${CREWS[n.b.r.crew].tag}] ` : "") + n.b.r.nick : n?.heavy ? "ОМОН" : n?.cop ? "Полиция" : n?.gang ? X.OWNERS[n.gang].gang : "Прохожий");
  // лента внизу: не чаще раза в две с половиной секунды, чтобы не мелькала
  function tell(text, kind = "", must) { if (!must && T < feedT) return; feedT = T + 2.5; X.hud?.feed(text, kind); }
  const by = (n, m, f) => (n?.cop && !n.bot ? f : n?.b?.r?.f ? f : m); // вырубил или вырубила
  function say(n, key, p = 1) { const b = n.b; if (b.sayT > 0 || b.d > 45 || Math.random() > p || T < (b.mute || 0)) return; b.say = pick(TALK[key]); b.sayT = 2.6 + b.say.length * 0.05; b.mute = T + 5; }
  const ear = (n) => clamp(1.1 - hyp(n.x - P.x, n.z - P.z) / 70, 0, 1);
  const snd = (n, k, v = 0.5, rate = 1) => { const e = ear(n); if (e > 0.05) api.snd?.play(k, { v: v * e, rate, x: n.x, z: n.z, ref: 7 }); };

  const Q2 = (n) => (n?.b?.r?.f ? "вырубила" : n?.cop && !n.heavy ? "вырубила" : "вырубил");

  // ───────── руки ─────────
  // У любого человека на улице (бот, боец банды, вор, мент) по требованию появляются «руки» n.b
  const hands = (n) => (n.b ||= { live: 0, yaw: n.dir, pit: 0, yv: 0, st: rnd(40, 100), rest: rnd(35, 70), y: 0, vx: 0, vz: 0, air: null, leap: null, aim: 0, key: 0, tape: null, ti: 0, tt: 0, tk: 1, mir: false, hop: 0, off: 0, offT: 0, eyeT: 0, losT: 0, stuck: 0, side: Math.random() < 0.5 ? 1 : -1, skill: rnd(0.3, 0.7), react: rnd(0.2, 0.4), seeT: 0, lx: n.x, lz: n.z, guns: null, cur: 0, rel: 0, cool: 0, swap: 0, swing: 0, errT: 0, ex: 0, ey: 0, ex0: 0, ey0: 0, burst: 0, kick: 0, hp: null, d: 0, ph: null, phT: 0, to: null, fit: rnd(0.35, 0.65), med: 1, left: 0, wait: 0 });
  // проигрывает запись клавиш: какую держать прямо сейчас
  function play(b, dt, L) {
    if (b.L !== L) { b.L = L; b.tape = null; b.tt = 0; b.tap = null; }
    b.tt -= dt; for (let i = 0; i < 4 && b.tt <= 0; i++) {
      if (!b.tape || b.ti >= b.tape.length) { b.tape = pick(L); b.ti = L === FIGHT ? Math.floor(Math.random() * 3) : 0; b.mir = Math.random() < 0.5; b.tk = rnd(0.82, 1.25); }
      const q = b.tape[b.ti++]; if (typeof q === "string") { b.tap = q; continue; } b.key = b.mir ? flip(q[0]) : q[0]; b.tt += q[1] * b.tk; b.long = q[1] > 0.45;
    }
    return b.key;
  }
  // мышь: рывок к цели, чуть перелетает и доводит
  function mouse(b, dt, yaw, pit = 0, w = 12) {
    const h = Math.min(dt, 0.05) / 2; for (let i = 0; i < 2; i++) { b.yv = clamp(b.yv + (wrap(yaw - b.yaw) * w * w - 1.45 * w * b.yv) * h, -16, 16); b.yaw = wrap(b.yaw + b.yv * h); } b.pit += (pit - b.pit) * Math.min(1, dt * w);
  }
  const turn = (a, b, k) => a + wrap(b - a) * k;
  // ноги: ровно те же правила, что у героя (city.js, stride и facing)
  function legs(n, dt, k, o = {}) {
    const b = n.b, close = b.d < 75, mx = (k & D ? 1 : 0) - (k & A ? 1 : 0), mz = (k & S ? 1 : 0) - (k & W ? 1 : 0), go = !!(mx || mz); b.live = 0.3;
    b.run = go && !!(k & RUN) && !b.tired; if (b.run) { b.st -= dt * 11 * b.fit; if (b.st <= 0) { b.st = 0; b.tired = true; b.rest = rnd(30, 70); } } else { b.st = Math.min(100, b.st + dt * (go ? 7 : 14) * 1.3); if (b.st > b.rest) b.tired = false; }
    let vx = 0, vz = 0, face = b.yaw, sp = 0; if (go) {
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw), l = hyp(mx, mz); let q = Math.atan2(-mx, -mz); const a = abs(q); sp = (b.run ? 8.4 : 4.4) * (b.aim > 0.5 ? 0.55 : 1) * (a < 0.9 ? 1 : a < 1.75 ? 0.9 : b.run ? 0.55 : 0.74) * (o.sp || 1);
      vx = ((mx * c + mz * s) / l) * sp; vz = ((-mx * s + mz * c) / l) * sp; if (a > 1.65) q -= Math.sign(q) * Math.PI; if (b.aim < 0.5) face += q * 0.42; if (!b.air) n.phase += dt * (4 + sp * 1.4);
    }
    if (b.air) { const q = Math.min(1, dt * (go ? 3.2 : 0.8)); b.vx += (vx - b.vx) * q; b.vz += (vz - b.vz) * q; } else { b.vx = vx; b.vz = vz; }
    const x0 = n.x, z0 = n.z; if (abs(b.vx) + abs(b.vz) > 0.02) { let x = n.x + b.vx * dt, z = n.z + b.vz * dt; if (close) [x, z] = Q.block(x, z, 0.34, null, b.y); [n.x, n.z] = Q.collide(x, z, b.air ? 0.3 : 0.4, n, b.y); }
    b.go = go; b.sp = hyp(n.x - x0, n.z - z0) / Math.max(dt, 1e-3); if (go && !b.air && b.sp < sp * 0.35) b.stuck += dt; else b.stuck = Math.max(0, b.stuck - dt * 2);
    n.dir = wrap(turn(n.dir, face, 1 - Math.exp(-dt * 22)));
    // прыжок
    b.hop = Math.max(0, b.hop - dt); if (!b.air && !b.y && !(b.hop > 0)) return; const top = Math.max(close ? Q.deck(n.x, n.z, b.y).y : 0, b.y > 0.15 ? G.deck(n.x, n.z, b.y) : 0);
    if (!b.air) {
      if (top < b.y - 0.12) { b.air = { v: 0 }; b.leap = { on: true, n: ++leaps, s: 0.55, run: b.sp > 2.2 ? 1 : 0 }; } else { b.y += (top - b.y) * Math.min(1, dt * 16); if (b.y < 0.01) b.y = 0; }
      if (b.hop > 0 && !b.air && b.st > 6) { b.hop = 0; b.st -= 6 * b.fit; b.air = { v: JUMP, v0: JUMP }; b.leap = { on: true, n: ++leaps, s: 0, run: clamp((hyp(b.vx, b.vz) - 1.6) / 2, 0, 1) }; snd(n, "step" + (leaps % 6), 0.35, 0.86); }
    }
    const a = b.air; if (!a) return; if (a.v0 && close) { const h = G.crest(n.x, n.z, b.y) - 0.1; if (h > b.y) a.v = Math.max(a.v, Math.sqrt(2 * DROP * (h - b.y))); }
    const v1 = a.v - DROP * dt; b.y += ((a.v + v1) / 2) * dt; a.v = v1; b.leap.s = Math.max(b.leap.s, Math.min(0.97, a.v0 ? (a.v0 - a.v) / (2 * a.v0) : 0.55 - a.v * 0.06)); if (a.v <= 0 && b.y <= top) { b.y = top < 0.02 ? 0 : top; b.air = null; b.leap.on = false; snd(n, "step" + (leaps % 6), 0.5, 0.82); }
  }
  // что впереди: 0 чисто, 1 оградка по пояс, 2 стена
  function ahead(n, a, L) { const x = n.x - Math.sin(a) * L, z = n.z - Math.cos(a) * L; if (G.hit(n.x, n.z, x, z, 0.4, 0.4) > 1) return G.wet?.(x, z) ? 2 : 0; return G.hit(n.x, n.z, x, z, 1.25, 1.25) > 1 ? 1 : 2; }

  // ───────── бег к точке ─────────
  // Путь по улицам идёт по оси дороги, а люди бегут по тротуару: каждую точку сдвигаем вбок, за бордюр
  function route(n, tx, tz) {
    const L = G.path(n.x, n.z, tx, tz, Q.walkRoad, 600); if (!L) return null; const out = [], sd = n.b.side;
    for (let i = 0; i < L.length - 1; i++) { const [x, z] = L[i], [x2, z2] = L[i + 1], l = hyp(x2 - x, z2 - z) || 1, ux = (z - z2) / l, uz = (x2 - x) / l; let put = null; for (const w of [2, 3.5, 5, 6.5, 8.5, 11]) { const q = x + ux * w * sd, r = z + uz * w * sd, t = G.tileAt(q, r); if (!t || G.buildingAt(q, r, 0.5)) break; if (!t.onRoad(q, r, 0.4)) { put = [q, r]; break; } } out.push(put || [x, z]); }
    out.push([tx, tz]); let k = 0; while (k < out.length - 1 && k < 6 && hyp(out[k][0] - n.x, out[k][1] - n.z) > hyp(out[k + 1][0] - n.x, out[k + 1][1] - n.z)) k++; return k ? out.slice(k) : out;
  }
  // бежит к точке; true — на месте. o: { sp, near, walk, look }
  function run(n, dt, tx, tz, o = {}) {
    const b = n.b, d = hyp(tx - n.x, tz - n.z); if (d < (o.near || 1.4)) { b.way = null; stand(n, dt); return true; } let gx = tx, gz = tz;
    b.losT -= dt; const look = b.losT <= 0; if (look) { b.losT = rnd(0.28, 0.46); b.direct = d < 60 && G.sees(n.x, n.z, tx, tz); }
    if (!b.direct) {
      b.wayT = (b.wayT || 0) - dt; if ((!b.way && b.wayT <= 0) || (b.way && (hyp(b.wx - tx, b.wz - tz) > 8 || b.wayT <= 0))) if (budget > 0) { budget--; b.way = route(n, tx, tz); b.wi = 0; b.wx = tx; b.wz = tz; b.wayT = b.way ? rnd(9, 14) : 2.5; }
      const L = b.way; if (L) { while (b.wi < L.length - 1 && hyp(L[b.wi][0] - n.x, L[b.wi][1] - n.z) < 2.6) b.wi++; if (look && b.wi < L.length - 1 && G.sees(n.x, n.z, L[b.wi + 1][0], L[b.wi + 1][1])) b.wi++; /* срезает угол */ [gx, gz] = L[b.wi]; }
    } else b.way = null;
    const L0 = o.tape || TRAVEL; let k = play(b, dt, L0); if (!o.walk) k |= RUN; const yaw = yawTo(gx - n.x, gz - n.z); if (b.tap === "j" && !o.walk && b.st > 14 && Math.random() < (L0 === DASH ? 0.95 : 0.35 + b.fit)) b.hop = 0.2; b.tap = null;
    // забор перепрыгивает, стену обходит
    if ((b.eyeT -= dt) <= 0) {
      b.eyeT = 0.12; const L = b.run ? 1.8 : 1.1, a = yaw + b.off, h = ahead(n, a, L); if (h === 1 && !b.air) b.hop = 0.2;
      if (h === 2) { let ok = false; for (const q of [0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2]) if (ahead(n, yaw + q * b.side, L) < 2) { b.off = q * b.side; b.offT = 0.5; ok = true; break; } if (!ok) { b.off = Math.PI * 0.9; b.offT = 0.4; } } else if ((b.offT -= 0.12) <= 0) b.off *= 0.55;
    }
    if (b.stuck > 0.35 && !b.air && b.hop <= 0) { b.hop = 0.2; if (b.stuck > 0.8) { b.off = rnd(0.9, 1.9) * (Math.random() < 0.5 ? 1 : -1); b.offT = 0.6; b.way = null; } if (b.stuck > 2.4) { b.lost = true; b.stuck = 0; } }
    b.wob = (b.wob || 0) + dt; mouse(b, dt, yaw + b.off + Math.sin(b.wob * 1.7 + n.phase * 0.01) * 0.05, -0.05, L0 === DASH ? 16 : 10); b.aim += (0 - b.aim) * Math.min(1, dt * 11); legs(n, dt, k, o); return false;
  }
  // стоит на месте: крутит мышкой, оглядывается
  function stand(n, dt, yaw) { const b = n.b; if (yaw === undefined) { b.gl = (b.gl || 0) - dt; if (b.gl <= 0) { b.gl = rnd(0.5, 1.8); b.gy = b.yaw + rnd(-1.5, 1.5); } yaw = b.gy ?? b.yaw; } mouse(b, dt, yaw, 0, 9); b.aim += (0 - b.aim) * Math.min(1, dt * 11); b.L = null; legs(n, dt, 0); }
  // убегает от точки: выбирает улицу подальше
  function evade(n, dt, fx, fz, o = {}) {
    const b = n.b; b.awT = (b.awT || 0) - dt; if (!b.away || b.awT <= 0 || b.lost || hyp(b.away.x - n.x, b.away.z - n.z) < 5) {
      b.lost = false; b.awT = rnd(5, 8); let best = null, m = -1e9; for (let i = 0; i < 5; i++) { const s = X.spotNear(n.x, n.z, 25, 75, Q.walkRoad); if (!s) continue; const p = G.along(s.e, s.s), v = hyp(p.x - fx, p.z - fz) - hyp(p.x - n.x, p.z - n.z) * 0.45; if (v > m) { m = v; best = { x: p.x, z: p.z }; } } b.away = best || { x: n.x + (n.x - fx) * 3, z: n.z + (n.z - fz) * 3 }; b.way = null; b.wayT = 0; b.losT = 0;
    }
    run(n, dt, b.away.x, b.away.z, b.d < 45 ? { ...o, tape: DASH } : o);
  }

  // ───────── драка ─────────
  const gunOf = (n) => { const b = n.b; if (!b.guns?.length) { const id = b.r ? "knife" : n.gunId || pick(n.cop ? ["pm", "pm", "aksu"] : GUNS[1]); n.gunId = id; b.guns = [{ id, mag: WEAPONS[id].mag || 0 }]; b.cur = 0; } return b.guns[b.cur] || b.guns[(b.cur = 0)]; }; // ствол мог вылететь из рук: тогда остаётся нож
  function reload(n, g, w) { const b = n.b; if (b.rel > 0 || !w.mag || g.mag >= w.mag) return; b.rel = w.load * rnd(1, 1.25); b.burst = 0; snd(n, w.cls === "shot" ? "cock" : "reload", 0.5, 1.5 / w.load); }
  function change(n) { const b = n.b; if (b.guns.length < 2 || b.swap > 0) return; b.cur = (b.cur + 1) % b.guns.length; b.rel = 0; b.burst = 0; b.swap = 0.35; }
  // куда рвануть: мимо врага за спину, вбок, назад лечиться, а если рядом стоит тачка, на капот и на крышу
  function dash(n, t, d, want) {
    const b = n.b, ux = (t.x - n.x) / d, uz = (t.z - n.z) / d, weak = b.hp < b.max * 0.45 && b.med > 0; b.ph = "dash"; b.phT = rnd(1.0, 2.2); b.way = null; b.wayT = 0; b.losT = 0; b.off = 0; b.perch = b.to = null; b.left = 0; b.bare = Math.random() < 0.35;
    if (n.bot && !weak && d < 24 && Math.random() < 0.3) { const c = roof(n, t); if (c) { b.perch = c; b.onT = 0; b.phT = 4.5; b.pst = 0; return; } }
    const far = d > want * 1.6, r = Math.random(), way = far ? "come" : weak ? "back" : r < 0.46 ? "past" : r < 0.84 ? "side" : "back"; if (far) b.phT = Math.max(b.phT, Math.min(4, (d - want) / 7));
    for (let i = 0; i < 7; i++) {
      const s = (Math.random() < 0.5 ? 1 : -1) * (way === "side" ? rnd(6, 11) : way === "past" ? rnd(1.8, 4.2) : rnd(0, 6)), f = way === "come" ? d - want * rnd(0.55, 0.95) : way === "past" ? d + rnd(3.5, 8) : way === "side" ? rnd(-2, 3.5) : -rnd(8, 13), x = n.x + ux * f + uz * s, z = n.z + uz * f - ux * s;
      b.to = [x, z]; if (!G.buildingAt(x, z, 0.5) && G.sees(n.x, n.z, x, z) && (way !== "back" || i > 4 || !G.sees(t.x, t.z, x, z))) return; // лечиться бежит туда, где не видно
    }
  }
  // стоящая тачка, с крыши которой видно врага
  function roof(n, t) { let m = null, bd = 13; for (const L of [X.cars, X.pcars, X.traffic]) for (const c of L) { if (c.off || c.bike || c.bot || c === P.car || !c.g.visible || abs(c.body?.vf ?? c.v ?? 0) > 0.6 || c.fire || (c.body && c.body.up < 0.8)) continue; const d = hyp(c.x - n.x, c.z - n.z), q = hyp(c.x - t.x, c.z - t.z); if (d < bd && d > 2.4 && q > 4 && q < 24 && !list.some((e) => e !== n && e.b.perch === c)) { bd = d; m = c; } } return m; }
  // забегает с носа или с багажника, прыжок на капот, второй на крышу; true — стоит наверху
  function climb(n, dt, o) {
    const b = n.b, c = b.perch, fx = -Math.sin(c.dir), fz = -Math.cos(c.dir), L = (c.L || 4.5) / 2, v = (n.x - c.x) * fx + (n.z - c.z) * fz, u = (n.x - c.x) * -fz + (n.z - c.z) * fx;
    if (!b.pst) { const e = v >= 0 ? 1 : -1; if (abs(u) < 0.8 && abs(v) > L + 0.6 && abs(v) < L + 4.5) b.pst = 1; else { if (run(n, dt, c.x + fx * e * (L + 2.4), c.z + fz * e * (L + 2.4), { near: 0.7, sp: o.sp })) b.pst = 1; return false; } }
    if (b.y > 1.05 && !b.air && abs(v) < 1.3) return true; if (b.y > 0.45 && !b.air && (b.onT = (b.onT || 0) + dt) > 0.7) return true; const yaw = yawTo(c.x - n.x, c.z - n.z); // на крышу не вышло — дерётся с капота
    mouse(b, dt, yaw, 0, 16); b.aim += (0 - b.aim) * Math.min(1, dt * 11); b.L = null;
    if (!b.air && (b.y > 0.45 ? abs(v) < L : abs(v) < L + 1.75)) b.hop = 0.2; legs(n, dt, W | (b.y > 0.45 ? 0 : RUN), o); return false;
  }
  function flick(n) { const b = n.b; b.ph = "flick"; b.phT = 0.5; b.fk = pick([W, W | A, W | D, D, A]); b.way = null; if (b.y < 0.3 && b.st > 10 && Math.random() < 0.62) b.hop = 0.2; }
  function spray(n, w, more) { const b = n.b, fast = w.auto; b.ph = "spray"; b.phT = fast ? rnd(1.2, 2) : rnd(1.1, 2); b.left = fast ? 8 + Math.floor(Math.random() * 6) : w.cls === "shot" ? 1 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3); b.shots = 0; b.wait = more ? 0.05 : b.react * rnd(0.35, 0.9); b.L = null; }
  // дерётся с целью t (P — герой). o.calm — без акробатики, так держатся менты: ходят по старой записи и держат дистанцию
  function duel(n, dt, t, o = {}) {
    const b = n.b, me = t === P, tx = t.x, tz = t.z, d = Math.max(0.05, hyp(tx - n.x, tz - n.z)), g = gunOf(n), w = WEAPONS[g.id], melee = w.cls === "melee"; b.fight = 0.4; if (b.foe0 !== t) { b.foe0 = t; b.ph = null; }
    if ((b.seeL = (b.seeL || 0) - dt) <= 0) { b.seeL = 0.17; b.see = d < 80 && (d < 2 || G.sees(n.x, n.z, tx, tz)); } if (b.see) { b.seeT += dt; b.unseen = 0; b.lx = tx; b.lz = tz; } else { b.seeT = 0; b.unseen = (b.unseen || 0) + dt; }
    b.rel = Math.max(0, b.rel - dt); if (b.rel <= 0 && b.reling) g.mag = w.mag; b.reling = b.rel > 0; b.swap = Math.max(0, b.swap - dt); b.cool -= dt; b.kick = Math.max(0, b.kick - dt * 7);
    const load = (k) => { if (w.mag && g.mag < w.mag * k) { reload(n, g, w); b.reling = b.rel > 0; } };
    if (w.mag && g.mag <= 0 && b.rel <= 0) { if (b.guns.length > 1 && d < 16 && Math.random() < 0.6 && (b.guns[1 - b.cur].mag > 0 || (WEAPONS[b.guns[1 - b.cur].id].cls === "melee" && d < 5))) change(n); else load(1); }
    if (b.healT > 0 && (b.healT -= dt) <= 0) { b.med--; b.hp = Math.min(b.max, (b.hp ?? b.max) + b.max * 0.65); b.hurtT = 1.4; snd(n, "zip", 0.6, 1.2); if (Math.random() < 0.4) say(n, "heal"); }
    if (!b.see && b.unseen > 0.7 && !(b.ph === "dash" && b.phT > 0)) { b.wantAim = false; b.ph = null; load(0.5); run(n, dt, b.lx, b.lz, { near: 1.2, sp: o.sp, tape: o.calm ? TRAVEL : DASH }); return; } // скрылся: бежит туда, где видел
    const want = (RANGE[w.cls] || 10) * (b.reach ||= rnd(0.8, 1.25)), live = !o.calm && !melee && !o.rush, yaw0 = yawTo(tx - n.x, tz - n.z); let k = 0;
    // рывок: мышка смотрит вперёд, руки заняты перезарядкой и аптечкой
    if (live) {
      if (!b.ph) { if (d > want * 1.4 || Math.random() < 0.35) dash(n, t, d, want); else flick(n); }
      if (b.ph === "dash") {
        b.wantAim = false; b.phT -= dt; if (b.med > 0 && b.hp < b.max * 0.5 && !(b.healT > 0)) b.healT = rnd(0.5, 0.9); load(0.55); if (!b.once && b.rel <= 0 && b.guns.length > 1 && Math.random() < dt * 0.35) { const q = b.guns[1 - b.cur]; if (q.mag > 1) change(n); } b.once = b.rel > 0;
        const c = b.perch, up = c && abs(c.body?.vf ?? c.v ?? 0) < 1.5 && b.phT > 0 ? climb(n, dt, o) : null; if (c && up === null) b.perch = null;
        const there = up ?? run(n, dt, b.to?.[0] ?? b.lx, b.to?.[1] ?? b.lz, { near: 1.3, sp: o.sp, tape: DASH }), close = d < want * 0.8 && b.phT < 0.4;
        if (up && b.rel > 0.2) { b.phT = Math.max(b.phT, 0.4); mouse(b, dt, yaw0, 0, 12); legs(n, dt, 0, o); return; } // наверху сначала дозаряжает
        if (up) { flick(n); b.hop = 0; b.fk = 0; b.top = 2 + (Math.random() < 0.4 ? 1 : 0); } else if (!c && (there || b.phT <= 0 || close) && (b.rel < 0.2 || b.phT < -1.4)) { if (b.see) flick(n); else b.ph = null; } return;
      }
    }
    const high = live && b.perch && b.y > 0.6; if (live && b.perch && !high && !b.air) b.perch = null; // спихнули с крыши
    if (melee || (o.rush && d > 2)) { k = play(b, dt, d > 4 ? (o.calm ? TRAVEL : DASH) : FIGHT); if (d > w.rng * 0.8) k = W | (k & SIDE && d > 3 ? k & SIDE : 0); }
    else if (live) { if (b.ph === "flick") k = b.fk; else { k = play(b, dt, SPRAY); if (d > want * 1.5 && k & S) k = (k & ~S) | W; if (d < 2.5 && !(k & S)) k = (k & ~W) | S; } if (high) k = 0; }
    else { k = play(b, dt, FIGHT); if (d > want * 1.35 && k & S) k = (k & ~S) | W; if (d > want * 2 && !(k & W)) k |= W; if (d < want * 0.55 && k & W) k = (k & ~W) | S; if (d > want * 0.75 && d < want * 1.2 && k === W) k = b.mir ? A : D; } // на своей дистанции не лезет вперёд, а ходит вбок
    if (b.tap) { const q = b.tap; b.tap = null; if (q === "j" && b.st > 14) b.hop = 0.2; else if (q === "r" && !(b.burst > 0)) load(0.7); else if (q === "q" && b.guns.length > 1 && Math.random() < 0.45 && (melee ? d > 5 : d < 6 || g.mag < 3)) change(n); }
    // прицел: рука дрожит тем сильнее, чем быстрее бежит цель и чем слабее игрок, в длинной очереди ствол уводит
    const tv = me ? P : t.b || t, vx = tv.vx || 0, vz = tv.vz || 0, tsp = me && P.car ? abs(P.cv) : hyp(vx, vz), y1 = me ? (P.car ? 1 : 1.2 + (P.y || 0)) : 1.2 + (t.b?.y || 0);
    if ((b.errT -= dt) <= 0) { b.errT = rnd(0.1, 0.32); const m = (0.012 + 0.036 * (1 - b.skill)) * (1 + tsp * 0.13 + (b.go ? 0.3 : 0) + (live ? Math.min(12, b.shots || 0) * 0.05 : 0)) * (me ? 1.5 : 1); b.ex0 = bell() * 1.6 * m; b.ey0 = bell() * m; } b.ex += (b.ex0 - b.ex) * Math.min(1, dt * 10); b.ey += (b.ey0 - b.ey) * Math.min(1, dt * 10);
    const yaw = yawTo(tx + vx * 0.1 - n.x, tz + vz * 0.1 - n.z), pit = Math.atan2(y1 - 1.42 - b.y, d), snap = b.ph === "flick"; mouse(b, dt, yaw + b.ex, pit + b.ey, snap ? 21 : b.seeT < b.react ? 8 : 15);
    if (live) { b.phT -= dt; if (snap) { if (abs(wrap(yaw0 - b.yaw)) < 0.17 || b.phT <= 0) spray(n, w); } else { b.wait -= dt; if (b.left <= 0 || b.phT <= 0 || g.mag <= 0 || b.rel > 0.25 || (!b.see && b.unseen > 0.35)) { const low = (me ? C.hp : t.b?.hp ?? 100) < 26; if (g.mag > 2 && b.rel <= 0 && b.see && ((high && --b.top > 0) || (low && Math.random() < 0.5))) spray(n, w, true); else { b.perch = null; dash(n, t, d, want); } } } }
    const ready = b.see && b.rel <= 0 && b.swap <= 0 && !(t.cuffT > 0) && (live ? b.ph === "spray" && b.wait <= 0 : b.seeT > b.react);
    // стена или забор сбоку: в другую сторону, оградку перепрыгивает
    if (!high && (b.eyeT -= dt) <= 0) { b.eyeT = 0.13; const mx = (k & D ? 1 : 0) - (k & A ? 1 : 0), mz = (k & S ? 1 : 0) - (k & W ? 1 : 0); if (mx || mz) { const h = ahead(n, b.yaw + Math.atan2(-mx, -mz), 1.3); if (h === 1 && !b.air) b.hop = 0.2; else if (h === 2) { if (k & SIDE) { b.key = flip(b.key); b.mir = !b.mir; k = (k & ~SIDE) | (flip(k) & SIDE); } else k = pick([A, D]) | (k & W ? 0 : W); } } }
    if (melee) {
      b.wantAim = false; if (b.swing > 0) { const was = b.swing; b.swing = Math.max(0, b.swing - dt / 0.5); if (was > 0.55 && b.swing <= 0.55 && d < w.rng + 0.35) X.guns.blowBy(n, t, w); } else if (ready && d < w.rng && b.cool <= 0) { b.swing = 1; b.cool = 60 / w.rpm + rnd(0.05, 0.35); }
    } else {
      b.wantAim = b.see && b.rel <= 0 && g.mag > 0 && d < w.rng * 0.85 && (live ? b.ph === "spray" : ready && (b.long || b.burst > 0 || w.cls === "shot"));
      if (ready && b.wantAim && b.aim > 0.6 && b.cool <= 0 && abs(wrap(b.yaw - yaw0)) < (live ? 0.1 + 1.3 / d : 0.045 + 0.8 / d)) {
        X.guns.shotBy(n, w, b.yaw, b.pit + (w.cls === "shot" ? 0 : b.kick * 0.01)); g.mag--; b.kick = Math.min(2, b.kick + w.kick * 0.6); b.ey += w.kick * 0.006; b.ex += w.kick * rnd(-0.006, 0.006); shout(n);
        if (live) { b.left--; b.shots = (b.shots || 0) + 1; b.cool = Math.max(60 / w.rpm, w.auto ? 0 : rnd(0.17, 0.3)); }
        else { if (b.burst <= 0) b.burst = w.auto ? 3 + Math.floor(Math.random() * 5) : 2 + Math.floor(Math.random() * 4); b.burst--; b.cool = b.burst > 0 ? Math.max(60 / w.rpm, w.auto ? 0 : rnd(0.17, 0.34)) : rnd(0.35, 0.95) * (me ? 1.35 : 1); }
      }
    }
    b.aim += ((b.wantAim ? 1 : 0) - b.aim) * Math.min(1, dt * 11); legs(n, dt, live && b.aim > 0.5 ? k : k | RUN, o);
  }
  // стрельба: народ разбегается, на стрелявшего идут менты
  function shout(n) { const b = n.b; b.heat = Math.min(5, (b.heat || 0) + 0.22); if (T < noiseT) return; noiseT = T + 1.3; X.crowd?.scare?.(n.x, n.z, 24); for (const q of npcs) if (q.type === "walk" && q.state === "walk" && hyp(q.x - n.x, q.z - n.z) < 24) { q.state = "flee"; q.t = 5; q.dir = yawTo(q.x - n.x, q.z - n.z); } }

  // ───────── одежда ─────────
  function dice(i) { let q = (i * 7919 + 101) % 2147483647; return () => (q = (q * 16807) % 2147483647) / 2147483647; }
  function dressed(r, skin) {
    const q = dice(r.i + skin * 97); for (let i = 0; i < 4; i++) q(); const cr = CREWS[r.crew], f = r.f ? 1 : 0, one = (L) => L[Math.floor(q() * L.length)], B = Q.brands(), item = (e) => { if (!e || !B) return null; const [part, col] = e; return (col && B.near(part, f, col, 0.2)) || (col ? null : B.any(part, f, q())); };
    const FEM = { jeans: "jeans1", jeans5: "ripped", cargo: "tight", track: "tight", trousers: "tight", run: "comfy", oxford: "flat", suit: "suit" }, sex = (e) => (e && f && FEM[e[0]] ? [FEM[e[0]], e[1]] : e);
    const t = one(cr.top), l = sex(one(cr.legs)), s = sex(one(cr.shoes)), h = r.head ? null : one(cr.hat), m = r.head ? [r.head] : one(cr.mask), T0 = item(t), L0 = item(l), S0 = item(s), H0 = item(h), gl = cr.glasses && q() < 0.55 && !m ? cr.glasses : null;
    const look = { hoodie: "hoodie", bomber: "jacket", leather: "jacket", tracktop: "jacket", puffer: "puffer", coat: "coat", suit: "suit", parka: "parka", fleece: "jacket" }[t[0]] || "hoodie", ids = { top: ["bomber", "leather", "tracktop", "fleece", "suit"].includes(t[0]) ? t[0] : modelOf(T0?.it, f), legs: l[0], feet: s[0] };
    return { uid: "bot" + r.i + "." + skin, female: !!r.f, skin: one(SKINS), hair: one(HAIR), hairStyle: r.f ? one(["long", "pony", "bun", "bob"]) : one(["buzz", "short", "side", "buzz", "knot"]), beard: !r.f && !m && q() < 0.3,
      look, ids, wear: { top: T0?.it, pants: L0?.it, shoes: S0?.it, hat: H0?.it }, top: T0?.it.color || t[1] || BLACK, pants: L0?.it.color || l[1] || BLACK, shoes: S0?.it.color || s[1] || BLACK, boots: s[0] === "boots", shoeLook: s[0] === "boots" ? "boots" : s[0] === "oxford" || s[0] === "flat" ? "shoes" : "sneakers",
      hat: h ? h[0] : "none", hatColor: H0?.it.color || h?.[1] || BLACK, mask: m ? m[0] : null, maskColor: m?.[1], gloves: cr.gloves || (X.winter() && q() < 0.4) ? 1 : 0, glasses: gl, chain: cr.chain && q() < 0.7 ? GOLD : null, chainK: cr.chain || 1, bag: q() < 0.85 ? one(["sling", "pack", "pack", "sport"]) : null };
  }

  // ───────── появление ─────────
  function spot(r0, r1) { for (let i = 0; i < 6; i++) { const s = X.spotNear(P.x, P.z, r0, r1, Q.walkRoad); if (!s) continue; const p = G.along(s.e, s.s), k = (Math.random() < 0.5 ? 1 : -1) * (s.e.w / 2 + 2), x = p.x - p.dz * k, z = p.z + p.dx * k; if (G.buildingAt(x, z, 0.6) || Q.shown(x, z, 1.5, 2.6)) continue; return [x, z]; } return null; }
  function* sew(r, skin) {
    const rig = yield* Q.sew(dressed(r, skin)); sewing--; const at = spot(42, 100); if (!at) { rig.dispose?.(); used.delete(r.i); return; }
    const lvl = Math.max(1, Math.min(30, Math.round((X.life?.level?.() || 1) * rnd(0.6, 1.5) + rnd(0, 5)))), n = { type: "bot", bot: true, cop: false, thief: false, goon: false, gang: null, dir: rnd(-3, 3), phase: Math.random() * 6, speed: 1.4, state: "bot", t: 0, cool: 0, x: at[0], z: at[1], rig };
    const b = hands(n); Object.assign(b, { r, lvl, skill: clamp(0.3 + lvl * 0.02 + rnd(-0.12, 0.16), 0.2, 0.88), react: rnd(0.16, 0.42), max: 170 + lvl * 5, vest: armour(lvl), heat: 0, cash: Math.round(rnd(80, 420) * (1 + lvl * 0.12) / 10) * 10, loot: [], goal: null, foe: null, foeT: 0, frags: 0, bag: dressed(r, skin).bag }); b.hp = b.max; b.arm = b.vest; arm(n);
    scene.add(rig.root); npcs.push(n); list.push(n); team(n);
  }
  function arm(n) { const b = n.b, L = GUNS[clamp(Math.floor(b.lvl / 4) + (Math.random() < 0.2 ? 1 : 0), 0, 4)], one = pick(L); if (b.lvl > 13 && b.bag && Math.random() < 0.4 && b.bag !== "heist") { b.bag = "heist"; X.setBag(n.rig, "heist"); } let two = pick(b.lvl > 8 ? GUNS[1] : ["knife", "bat", "pm"]); if (two === one) two = "knife"; b.guns = [one, two].map((id) => ({ id, mag: WEAPONS[id].mag || 0 })); b.cur = 0; n.gunId = one; b.med = 1 + (Math.random() < b.lvl * 0.04 ? 1 : 0); X.spoils.stock(n); }
  // бегают по двое и по трое: вожак решает, остальные за ним
  function team(n) { const b = n.b; if (b.r.crew === "solo" || Math.random() < 0.3) return; const L = list.filter((q) => q !== n && q.b.r.crew === b.r.crew && !q.b.lead && list.filter((p) => p.b.lead === q).length < 2); if (L.length) { b.lead = pick(L); if (hyp(b.lead.x - P.x, b.lead.z - P.z) > 45 && !Q.shown(b.lead.x, b.lead.z, 4, 3)) { n.x = b.lead.x + rnd(-2, 2); n.z = b.lead.z + rnd(-2, 2); [n.x, n.z] = Q.collide(n.x, n.z, 0.45, b.lead); } } }
  function drop(n) { const i = list.indexOf(n); if (i < 0) return; quit(n); list.splice(i, 1); used.delete(n.b.r.i); if (n.doll) X.falls.drop(n); X.guns.setHoldOff(n); n.dead = true; scene.remove(n.rig.root); n.rig.dispose?.(); for (const q of list) { if (q.b.lead === n) q.b.lead = null; if (q.b.foe === n) q.b.foe = null; } for (const q of npcs) if (q.prey === n) q.prey = null; }
  function quit(n) { if (n.b.car) rides.leave(n); n.b.pass = null; }
  // убежал далеко или убит: появляется снова за углом, иногда вместо него другой игрок
  function recycle(n) {
    const b = n.b; quit(n); if (n.doll) X.falls.drop(n); n.state = "bot"; n.t = 0; n.fallT = undefined; if (Math.random() < 0.3) { drop(n); return; } const at = spot(45, 105); if (!at) { b.gone = 2; n.x = P.x + 150; n.z = P.z; return; }
    n.x = at[0]; n.z = at[1]; Object.assign(b, { y: 0, air: null, way: null, goal: null, foe: null, gone: 0, hp: b.max, arm: b.vest, heat: 0, tired: false, st: 100, cuff: 0, stuck: 0, away: null, live: 0 }); if (n.rig.an) n.rig.an.x = null; b.ph = b.perch = null; b.med = Math.max(b.med, 1); X.spoils.forget(n); if (b.dead || b.poor || !(b.guns?.length > 1)) { b.dead = b.poor = false; b.cash = Math.round(rnd(60, 300) * (1 + b.lvl * 0.1) / 10) * 10; b.guns = null; arm(n); X.setBag(n.rig, b.bag); if (b.killer && busy(b.killer) && Math.random() < 0.5) { b.grudge = b.killer; b.grudgeT = T + 90; } b.back = 1; }
  }
  function fill(dt) {
    if ((fillT -= dt) > 0) return; fillT = 0.8; const want = Math.round((CROWD[Q.mode()] || 13) * (Q.mood?.() === "calm" ? 0.7 : 1)); if (list.length > want + 2) { const far = list.filter((n) => hyp(n.x - P.x, n.z - P.z) > 60 && !n.rig.root.visible).pop(); if (far) drop(far); return; }
    if (list.length + sewing >= want || sewing > 1) return; const L = ROSTER.filter((r) => !used.has(r.i)); if (!L.length) return; const have = {}; for (const n of list) have[n.b.r.crew] = (have[n.b.r.crew] || 0) + 1; L.sort((a, b) => (have[a.crew] || 0) * (a.crew === "solo" ? 0.5 : 1) + Math.random() * 1.6 - (have[b.crew] || 0) * (b.crew === "solo" ? 0.5 : 1) - Math.random() * 1.6); const r = L[0]; used.add(r.i); sewing++; X.chores.add("бот " + r.i, 0.75, sew(r, Math.floor(Math.random() * 4)));
  }

  // ───────── что случилось ─────────
  const mates = (n, r = 45) => list.filter((q) => q !== n && q.b.r.crew === n.b.r.crew && n.b.r.crew !== "solo" && out(q) && hyp(q.x - n.x, q.z - n.z) < r);
  function anger(n, by, sec = 14) { const b = n.b; if (!by || by === n || b.cuff > 0 || (by.bot && by.b.r.crew === b.r.crew && b.r.crew !== "solo")) return; b.foe = by; b.foeT = sec; b.unseen = 0; b.lx = by.x; b.lz = by.z; b.goal = null; b.way = null; }
  // попали по боту. o.by — кто стрелял; пусто — герой
  // броня берёт на себя две трети удара в тело, пока не разлетится; в голову она не спасает
  const armour = (lvl) => (lvl < 3 && Math.random() < 0.6 ? 0 : Math.round(clamp(25 + lvl * 7 + rnd(-15, 25), 25, 150) / 25) * 25);
  function hurt(n, dmg, o = {}) {
    const b = n.b, by = o.by || P, me = by === P; if (b.gone > 0 || n.state === "down") return; if (b.arm > 0 && !o.head && !o.stun) { const v = Math.min(b.arm, dmg * 0.66); b.arm -= v; dmg -= v; if (b.arm <= 0) { b.arm = 0; snd(n, "glass", 0.45, 1.5); if (me) X.guns.plate(true); } else if (me) X.guns.plate(false); } b.hp = (b.hp ?? b.max) - dmg; b.hurtT = 4; n.hurtT = 0.25; if (me) b.seen = 6;
    if (b.hp > 0 && !o.stun) { if (b.foe !== by && (!b.foe || me || Math.random() < 0.5)) anger(n, by); for (const q of mates(n)) if (!q.b.foe && Math.random() < 0.6) anger(q, by, 11); return; }
    const first = b.foe === P && b.mad; b.hp = null; b.dead = true; b.killer = by; say(n, "dead", 0.8); n.looted = false; n.after = "bot"; b.foe = null; b.goal = null; b.aim = 0; stat.kill++; const e = X.falls.down(n, X.falls.blow(o, { lie: o.stun || rnd(20, 32), hard: 2, loot: true })); if (!e) { n.state = "down"; n.t = o.stun || 24; } else if (o.stun) X.zap?.man(e, true);
    if (o.by?.b) { o.by.b.frags++; if (o.by.bot) say(o.by, "kill", 0.6); if (o.by.b.foe === n) o.by.b.foe = null; }
    if (me) {
      const duty = X.shiftKind() === "cop", wanted = b.heat >= 1; C.stats.bots = (C.stats.bots || 0) + 1; tell(`Ты вырубил ${nick(n)}`, "good", true); X.onXp?.(6);
      if (duty && wanted) { const v = Math.round((180 + b.heat * 90) / 10) * 10; C.cash += v; api.toast(`Взял ${b.r.nick}: премия ${fmt(v)}`, 1700); } else if (!duty) X.addHeat(first ? 0.25 : wanted ? 0.45 : 0.8); const g = CREWS[b.r.crew].gang; if (g) { C.gang[g].beaten++; C.gang[g].anger = Math.min(5, C.gang[g].anger + 0.4); X.event("fight"); } api.persist();
    } else tell(`${nick(by)} ${Q2(by)} ${nick(n)}`);
    for (const q of mates(n)) if (Math.random() < 0.5) anger(q, by, 12);
  }

  // ───────── голова ─────────
  const near = (n, L, r, ok) => { let m = null, bd = r; for (const q of L) { if (q === n || !ok(q)) continue; const d = hyp(q.x - n.x, q.z - n.z); if (d < bd) { bd = d; m = q; } } return m; };
  const place = () => { const s = X.spotNear(P.x, P.z, 8, Math.random() < 0.75 ? 52 : 110, Q.walkRoad); if (!s) return null; const p = G.along(s.e, s.s), k = (Math.random() < 0.5 ? 1 : -1) * (s.e.w / 2 + 1.8); return { x: p.x - p.dz * k, z: p.z + p.dx * k }; };
  function choose(n) {
    const b = n.b, like = CREWS[b.r.crew].like, L = [["roam", 3], ["hang", 1.1 * like.hang]]; if (b.lead && out(b.lead)) return { k: "pack", t: rnd(12, 26), a: rnd(0, TAU), r: rnd(1.8, 3.6) };
    if (b.grudge && T < b.grudgeT && busy(b.grudge) && hyp(b.grudge.x - n.x, b.grudge.z - n.z) < 90 && b.grudge !== P) { anger(n, b.grudge, 12); b.grudge = null; }
    if (T > mugT && b.heat < 2) L.push(["mug", 2.2 * like.mug]); if (T > shopT && b.heat < 1.5) L.push(["shop", 2.2 * like.shop]); if (T > fightT) L.push(["beef", 2.4 * like.fight]); if (T > carT && T > (b.rideOff || 0) && rides.count < (Q.mode() === "low" ? 2 : 3)) L.push(["jack", 1.7 * (like.car || 0.9)]);
    let r = Math.random() * L.reduce((a, q) => a + q[1], 0), k = "roam"; for (const q of L) if ((r -= q[1]) <= 0) { k = q[0]; break; } if (k in stat) stat[k]++;
    if (k === "mug") { const v = near(n, npcs, 55, (q) => q.type === "walk" && q.state === "walk" && !q.robbed && !q.doll); if (v) { mugT = T + rnd(14, 30); return { k, v, t: 16, st: 0 }; } const p = near(n, X.crowd?.list?.(n.x, n.z, 45) || [], 45, (q) => q.mode === "walk" && q.kind === "amb"); if (p) { mugT = T + rnd(14, 30); return { k, v: p, amb: true, t: 16, st: 0 }; } k = "roam"; }
    if (k === "shop") { const D0 = X.signs.nearby(P.x, P.z, 85).filter((s) => Q.shopCat(s.kind) && !s.vit && hyp(s.x - n.x, s.z - n.z) < 120 && T > (shut.get(s) || 0)); if (D0.length) { const s = pick(D0); shopT = T + rnd(35, 70); shut.set(s, T + 240); return { k, s, x: s.x + Math.sin(s.a) * 1.2, z: s.z + Math.cos(s.a) * 1.2, t: 40 }; } k = "roam"; }
    if (k === "jack") { const c = rides.pick(n); if (c) { carT = T + rnd(16, 34); return { k, c, t: 22 }; } k = "roam"; }
    if (k === "beef") { const e = near(n, list, 60, (q) => out(q) && q.b.r.crew !== b.r.crew && !q.b.foe && G.sees(n.x, n.z, q.x, q.z)); if (e) { fightT = T + rnd(24, 55); anger(n, e, 16); for (const m of mates(n, 30)) if (Math.random() < 0.7) anger(m, e, 13); say(n, "beef", 0.8); say(e, "beef", 0.4); if (ear(n) > 0.3) tell(`${nick(n)} ${by(n, "наехал", "наехала")} на ${nick(e)}`); return null; } fightT = T + 5; k = "roam"; }
    if (k === "hang") return { k, t: rnd(4, 11), em: pick([null, null, "dance", "squat", "wave", "point"]), j: Math.random() < 0.35 }; const p = place(); return p ? { k: "roam", ...p, t: 45 } : { k: "hang", t: 3 };
  }
  const shut = new Map(), stat = { mug: 0, rob: 0, shop: 0, loot: 0, jack: 0, beef: 0, hero: 0, kill: 0 }; // счётчики для проверок
  function rob(n, g) { // отобрал у прохожего
    stat.rob++; const b = n.b, v = Math.round((50 + Math.random() * 150) * (X.districtAt(n.x, n.z).wealth || 1) / 10) * 10; b.cash += v; if (Math.random() < 0.5 && b.loot.length < X.spoils.cap(n)) b.loot.push(pick(LOOT.slice(0, 4))); b.heat = Math.max(b.heat, 1.6); if (g.amb) { g.v.mode = "flee"; g.v.t = 6; g.v.dir = yawTo(g.v.x - n.x, g.v.z - n.z); } else { const p = g.v; p.robbed = 1; p.hands = false; p.state = "flee"; p.t = 6; p.dir = yawTo(p.x - n.x, p.z - n.z); if (p.bag) { p.hasBag = false; p.bag.visible = false; } }
    if (ear(n) > 0.25) tell(`${nick(n)} ${by(n, "обчистил", "обчистила")} прохожего на ${fmt(v)}`); b.goal = { k: "flee", x: n.x, z: n.z, t: rnd(7, 13) };
  }
  function goal(n, dt) {
    const b = n.b; b.goal ||= choose(n); const g = b.goal; if (!g || b.foe) return; if ((g.t -= dt) <= 0 || b.lost) { b.lost = false; if (g.k === "mug" && !g.amb && g.v?.by === n) { g.v.fear = 0; g.v.by = null; } b.goal = null; return; }
    if (g.k === "roam") { if (run(n, dt, g.x, g.z, { near: 2 })) b.goal = { k: "hang", t: rnd(0.6, 3.2), j: Math.random() < 0.25 }; }
    else if (g.k === "hang") { stand(n, dt); if (g.t > 3 && b.d < 16) { say(n, b.back ? "back" : "hi", dt * 0.12); if (b.sayT > 0) b.back = 0; } if (g.em && !b.emo && g.t > 2) { b.emo = g.em; b.emoT = 0; g.em = null; } if (g.j && Math.random() < dt * 1.6) b.hop = 0.2; }
    else if (g.k === "pack") { const l = b.lead; if (!l || !out(l)) { b.goal = null; return; } const x = l.x + Math.sin(g.a) * g.r, z = l.z + Math.cos(g.a) * g.r, d = hyp(x - n.x, z - n.z); if (d > (g.on ? 1.2 : 4)) { g.on = true; run(n, dt, x, z, { near: 1, walk: d < 6 && l.b.sp < 5 }); } else { g.on = false; stand(n, dt, l.b.sp > 1 ? l.b.yaw : undefined); } if (l.b.foe && !b.foe && Math.random() < dt * 3) anger(n, l.b.foe, 12); }
    else if (g.k === "mug") {
      const v = g.v, d = hyp(v.x - n.x, v.z - n.z); if (v.dead || v.doll || (g.amb ? v.kind !== "amb" || (v.mode !== "walk" && v.mode !== "stand" && v.mode !== "talk") : v.state !== "walk" && !(v.state === "scared" && v.by === n))) { b.goal = null; return; }
      if (!g.st) { const near2 = run(n, dt, v.x + Math.sin(v.dir) * 1, v.z + Math.cos(v.dir) * 1, { near: 1.5 }); if (near2 || d < 1.9) { g.st = 1.7; if (g.amb) { v.mode = "stand"; v.t = 6; } else { v.state = "scared"; v.fear = 4; v.by = n; v.hands = true; } b.emo = null; say(n, "mug", 0.8); } }
      else { v.dir = turn(v.dir, yawTo(n.x - v.x, n.z - v.z), Math.min(1, dt * 8)); gunOf(n); b.wantAim = true; b.fight = 0.4; mouse(b, dt, yawTo(v.x - n.x, v.z - n.z), 0.02, 12); b.aim += (1 - b.aim) * Math.min(1, dt * 9); b.L = null; legs(n, dt, 0); if ((g.st -= dt) <= 0) rob(n, g); }
    } else if (g.k === "shop") { if (run(n, dt, g.x, g.z, { near: 1.5 })) { b.gone = rnd(9, 17); b.shop = g; b.heat = Math.max(b.heat, 2.4); b.goal = null; n.rig.root.visible = false; if (ear(n) > 0.2) { snd(n, "glass", 0.8); say(n, "shop"); tell(`${nick(n)} выносит «${g.s.name}»`); } } }
    else if (g.k === "jack") { // вскрывает припаркованную, своих зовёт в машину
      const c = g.c; if (c.bot || c === P.car || c.hp < 60) { b.goal = null; return; } const [x, z] = rides.door(c); if (!g.st) { if (run(n, dt, x, z, { near: 1 })) { g.st = 1.3; b.emo = "point"; b.emoT = 0; } return; }
      stand(n, dt, yawTo(c.x - n.x, c.z - n.z)); if ((g.st -= dt) > 0) return; b.emo = null; snd(n, "glass", 0.7); siren(n); b.heat = Math.max(b.heat, 2); let i = 1; for (const q of list) if (i < 4 && q.b.lead === n && out(q) && !q.b.foe && hyp(q.x - c.x, q.z - c.z) < 28) q.b.goal = { k: "hop", c, i: i++, t: 7 };
      rides.board(n, c); b.goal = { k: "ride", t: 1e9 }; b.rideT = rnd(30, 75); b.wait = i > 1 ? 6 : 0; if (ear(n) > 0.25) tell(`${nick(n)} ${by(n, "угнал", "угнала")} тачку`);
    } else if (g.k === "hop") { const c = g.c; if (!c.bot || (c.body && abs(c.body.vf) > 4)) { b.goal = null; return; } const [x, z] = rides.door(c, g.i % 2 ? 1 : -1, 1.5); if (run(n, dt, x, z, { near: 1.1 })) { rides.hop(n, c, g.i); b.goal = { k: "ride", t: 1e9 }; } }
    else if (g.k === "ride") b.goal = null;
    else if (g.k === "flee") evade(n, dt, g.x, g.z);
    else if (g.k === "heal") { if (!g.st) { g.st = 2.6; b.emo = "squat"; b.emoT = 0; say(n, "heal", 0.6); } stand(n, dt, b.yaw); if ((g.st -= dt) <= 0) { b.hp = b.max; b.arm = b.vest; b.emo = null; b.goal = null; } }
    else if (g.k === "loot") {
      const v = g.v, d = hyp(v.x - n.x, v.z - n.z); if (v === P ? !P.knocked : v.state !== "down" || v.looted !== false) { b.goal = null; b.emo = null; return; }
      if (!g.st) { if (run(n, dt, v.x, v.z, { near: 1.1 }) || d < 1.3) { g.st = 1.5; b.emo = "squat"; b.emoT = 0; } } else { stand(n, dt, yawTo(v.x - n.x, v.z - n.z)); if ((g.st -= dt) <= 0) { b.emo = null; if (v === P) { const m = Math.round(C.cash * 0.2); if (m > 0) { C.cash -= m; b.cash += m; say(n, "kill"); api.toast(`${b.r.nick} ${by(n, "обшарил", "обшарила")} карманы: −${fmt(m)}. Догони и верни`, 2600); api.persist(); } b.seen = 60; } else { X.spoils.rob(n, v); snd(n, "zip", 0.6); } b.goal = { k: "flee", x: n.x, z: n.z, t: rnd(5, 9) }; } }
    }
  }
  // вышел из магазина с сумкой
  function leaveShop(n) {
    const b = n.b, g = b.shop; b.gone = 0; b.shop = null; n.x = g.x; n.z = g.z; b.d = hyp(n.x - P.x, n.z - P.z); b.yaw = n.dir = wrap(g.s.a + Math.PI); if (n.rig.an) n.rig.an.x = null; const v = Math.round(rnd(400, 1900) * (X.districtAt(n.x, n.z).wealth || 1) / 10) * 10; b.cash += v; if (!b.bag) { b.bag = "sport"; X.setBag(n.rig, "sport"); } for (let i = 0; i < 5 && b.loot.length < X.spoils.cap(n); i++) b.loot.push(pick(LOOT)); b.heat = Math.max(b.heat, 3); b.seen = 25; b.goal = { k: "flee", x: n.x, z: n.z, t: rnd(16, 28) };
    if (ear(n) > 0.15) { siren(n); say(n, "loot"); tell(`${nick(n)} ${by(n, "вышел", "вышла")} с добычей на ${fmt(v)}`, "", true); } X.crowd?.scare?.(n.x, n.z, 12);
  }

  // сигнализация магазина: воет несколько секунд, пока рядом слышно
  function siren(n) { const x = n.x, z = n.z; for (let i = 0; i < 9; i++) setTimeout(() => { const e = clamp(1.1 - hyp(x - P.x, z - P.z) / 80, 0, 1); if (e > 0.1 && X.active() && !X.paused()) api.sfx.tone?.(i % 2 ? 820 : 1080, 0.3, "square", 0.035 * e); }, i * 340); }

  // ───────── лезут к герою ─────────
  function hunters(dt) {
    if (T < heroT) return; const [a, b] = mood(); heroT = T + 6; if (a > 1e8) return; const hub = Q.hub(); if (!heroOk() || P.car || X.heat() >= 2 || X.shift() || X.missionRisky?.() || X.paused() || C.hp < 60 || hyp(P.x - hub.x, P.z - hub.z) < 45) return; if (!C.hands.some(Boolean) && Q.mood?.() !== "bold") return;
    const n = near(P, list, 60, (q) => out(q) && !q.b.foe && !q.b.lead && !(q.b.cuff > 0)); if (!n) return; stat.hero++; heroT = T + rnd(a, b); n.b.mad = 1; anger(n, P, 12); for (const m of mates(n, 26)) if (Math.random() < 0.55) { anger(m, P, 10); m.b.mad = 1; } say(n, "hero"); tell(`${nick(n)} идёт за твоим мешком`, "bad", true);
  }

  // ───────── кадр: один бот ─────────
  function step(n, dt, dp) {
    const b = n.b; b.d = dp; n.stand = false; if (b.hurtT > 0) b.hurtT -= dt; if (b.sayT > 0) b.sayT -= dt; if (b.seen > 0) b.seen -= dt; b.fight = Math.max(0, (b.fight || 0) - dt);
    if (b.gone > 0) { b.gone -= dt; n.rig.root.visible = false; if (b.gone <= 0) { if (b.shop) leaveShop(n); else recycle(n); } return; }
    if (b.car) { if (n.state === "down") { quit(n); return; } n.state = "bot"; rides.drive(n, dt); return; }
    if (b.pass) { const c = b.pass; n.x = c.x; n.z = c.z; n.dir = c.dir; b.sp = 0; n.rig.root.visible = false; if (!c.bot) { b.pass = null; b.goal = null; } return; }
    if (n.state !== "bot" || b.dead || b.hp == null || n.sp) { // встал после падения: своё подобрал или убегает пустой
      n.state = "bot"; b.live = 0; b.hp ??= b.max * 0.5; b.yaw = n.dir; const own = X.spoils.back(n); if (b.dead || !own) { b.dead = false; b.foe = null; b.goal = { k: "flee", x: n.x, z: n.z, t: own ? 7 : 25 }; }
    }
    if (dp > 185) { recycle(n); return; }
    if (b.cuff > 0) { b.cuff -= dt; n.hands = true; b.aim = 0; stand(n, dt, n.dir); if (b.cuff <= 0) { n.hands = false; if (ear(n) > 0.1) tell(`Полиция повязала ${nick(n)}`); recycle(n); } return; } n.hands = false;
    b.heat = Math.max(0, b.heat - dt * (b.fight > 0 ? 0 : 0.045)); if (b.fight <= 0) b.hp = Math.min(b.max, b.hp + dt * 2);
    // герой целится прямо в него: терпеть не будет
    if (X.guns.aiming() && dp < 30 && b.foe !== P && !P.car) { const a = abs(wrap(X.look.yaw - yawTo(n.x - P.x, n.z - P.z))); b.wary = a < 0.07 ? (b.wary || 0) + dt : 0; if (b.wary > 0.8 && G.sees(n.x, n.z, P.x, P.z)) { b.wary = 0; if (Math.random() < b.skill + 0.15) anger(n, P, 9); else b.goal = { k: "flee", x: P.x, z: P.z, t: 6 }; } }
    if (b.foe) {
      const f = b.foe; if (f === P && P.knocked && C.cash > 50 && dp < 40 && !list.some((q) => q.b.goal?.k === "loot" && q.b.goal.v === P)) { b.foe = null; b.mad = 0; b.goal = { k: "loot", v: P, t: 12 }; } else if (!busy(f) || (b.unseen > 1.5 && (b.foeT -= dt) <= 0) || hyp(f.x - n.x, f.z - n.z) > 95) {
        b.foe = null; b.mad = 0; b.aim = 0; b.goal = f !== P && f.state === "down" && f.looted === false && Math.random() < 0.8 ? { k: "loot", v: f, t: 12 } : null;
      } else {
        b.foeAge = (b.foeAge || 0) + dt; if (b.hp < b.max * 0.32 && !b.brave && !(b.med > 0)) { b.brave = Math.random() < 0.4 ? 1 : 0; if (!b.brave) { b.foe = null; b.mad = 0; b.goal = { k: "flee", x: f.x, z: f.z, t: rnd(6, 10), heal: 1 }; } } if (f === P && b.foeAge > 40) { b.foe = null; b.mad = 0; b.foeAge = 0; b.goal = { k: "flee", x: P.x, z: P.z, t: 9 }; }
        if (b.foe) { b.emo = null; duel(n, dt, f); return; }
      }
    } else { b.foeAge = 0; b.brave = 0; }
    if (!b.goal && b.hp < b.max * 0.4) b.goal = { k: "heal", t: 5 }; goal(n, dt);
  }
  // раз в кадр, до всех людей
  function tick(dt) { T += dt; budget = 1; fill(dt); hunters(dt); rides.tick(dt); }

  // ───────── тачки ─────────
  const rides = createRides(X, Q, { list, snd, say, recycle, turn: () => budget > 0 && !!budget--, get T() { return T; } });
  // герой вытаскивает водителя и садится сам
  function pull(c) {
    const S = X.CAR_SPECS[c.g.userData.shape] || X.CAR_SPECS.sedan, s = Math.sin(c.dir), k = Math.cos(c.dir), n = rides.unseat(c); if (!n) return; n.x = c.x - k * (S.Wd / 2 - 0.3); n.z = c.z + s * (S.Wd / 2 - 0.3); n.after = "bot"; n.looted = true;
    X.falls.down(n, { v: [-k * 2.6, 0.8, s * 2.6], up: S.gc * 0.5, lie: rnd(3, 5), hard: 1, skip: c }); say(n, "dead"); X.addHeat(0.4); Q.enter(c); if (Math.random() < 0.5 + n.b.skill * 0.4) setTimeout(() => { if (list.includes(n) && out(n)) anger(n, P, 10); }, 6500);
  }

  // ───────── менты ловят и ботов тоже ─────────
  function police(n, dt, dp) {
    n.preyT = (n.preyT ?? Math.random()) - dt; if (!n.prey) { if (n.preyT > 0) return false; n.preyT = 0.6; const q = near(n, list, 34, (q) => out(q) && q.b.heat >= 1.2 && !(q.b.cuff > 0) && G.sees(n.x, n.z, q.x, q.z)); if (!q) return false; n.prey = q; n.preyL = 0; }
    const q = n.prey, b = hands(n); b.d = dp; if (!alive(q) || q.b.car || q.b.pass || q.b.cuff > 0 || q.b.heat < 0.3) { let c = q?.b?.cuff > 0 && q.b.cop === n; if (c) { stand(n, dt, yawTo(q.x - n.x, q.z - n.z)); return true; } free(n); return false; }
    const d = hyp(q.x - n.x, q.z - n.z), see = b.see; n.preyL = see || d < 4 ? 0 : (n.preyL || 0) + dt; if (d > 75 || n.preyL > 9) { free(n); return false; }
    if (!q.b.foe && Math.random() < dt * 0.9 && d < 22) { if (q.b.skill > 0.55 && Math.random() < 0.5) anger(q, n, 10); else if (q.b.goal?.k !== "flee") { q.b.goal = { k: "flee", x: n.x, z: n.z, t: 9 }; say(q, "cops", 0.7); } }
    if (q.b.fight > 0 || q.b.heat >= 2.6 || (n.hp != null && n.hp < 100)) duel(n, dt, q, { sp: 0.9, calm: true }); else { b.losT -= 0; b.see = d < 40 && (Math.random() < 0.2 ? G.sees(n.x, n.z, q.x, q.z) : b.see); X.guns.armNpc(n, false); run(n, dt, q.x, q.z, { near: 0.8, sp: 0.92 }); }
    if (d < 1.5 && q.b.fight <= 0 && !q.b.air) { q.b.cuff = 3; q.b.cop = n; q.b.goal = q.b.foe = null; q.b.emo = null; q.dir = n.dir; q.b.mute = 0; say(q, "cuff"); } return true;
  }
  // боец банды, по которому стрелял бот
  function settle(n, dt, dp) { const q = n.prey, b = hands(n); b.d = dp; if (!busy(q) || hyp(q.x - n.x, q.z - n.z) > 60 || (b.unseen || 0) > 5) { free(n); return false; } duel(n, dt, q); return true; }
  function free(n) { n.prey = null; n.preyT = 3; n.e = null; X.guns.armNpc(n, false); if (n.b) n.b.live = 0; if (n.state === "walk") Q.snap(n); }

  // ───────── поза ─────────
  function pose(n, dt) {
    const b = n.b, h = n.rig; b.live -= dt; h.root.position.set(n.x, b.y, n.z); h.root.rotation.set(0, n.dir, 0); h.twist = true; h.air = b.leap; const a = wrap(b.yaw - n.dir), k = 1 - Math.exp(-dt * 10); h.gaze = (h.gaze || 0) + (clamp(abs(a) > 1.9 ? 0 : a, -1.1, 1.1) - (h.gaze || 0)) * k; h.nod = 0; if (n.net?.tied) { X.pose(h, n.phase, false, false, 0, b.go && b.sp > 0.3 ? (b.run ? 1 : 0.45) : 0); X.knock.tied(h); return; } if (n.net?.low) { X.pose(h, n.phase, false, false, 0, 0); X.knock.pose(h, n.phase, b.go, true); return; }
    X.pose(h, n.phase, false, false, 0, b.go && b.sp > 0.3 ? (b.run ? 1 : 0.45) : 0); if (n.hands) { X.guns.handsUp(h); return; }
    if (b.emo) { b.emoT += dt; const long = b.emo === "squat" || b.emo === "dance"; if (b.go || b.fight > 0 || b.emoT > (long ? 9 : 2.6)) b.emo = null; else { X.guns.setHoldOf(n, null); Q.gesture(h, b.emo, b.emoT); return; } }
    const g = b.guns?.[b.cur], out = b.fight > 0 || b.goal?.k === "mug" || (b.tense = Math.max(0, (b.fight > 0 ? 6 : b.tense || 0) - dt)) > 0; X.guns.poseBot(n, g && out && b.swap <= 0.17 && !(b.ph === "dash" && b.bare && b.fight > 0 && b.rel <= 0) ? g.id : null, dt);
  }

  // ───────── ники над головами ─────────
  const box = document.createElement("div"); box.id = "c-tags"; box.setAttribute("aria-hidden", "true"); document.querySelector("#c-feed")?.parentElement.append(box);
  const folk = () => (X.lan?.on ? [...list, ...npcs.filter((n) => n.net)] : list), crewOf = (r) => r.net || CREWS[r.crew]; // боты и живые игроки
  function labels(cam, dt) {
    const on = X.active() && !X.inside() && !X.paused(); box.hidden = !on; if (!on) return; const L = []; if ((tagT -= dt) <= 0) { tagT = 0.2; for (const n of folk()) n.b.clear = n.b.d < 42 && (n.rig.root.visible || n.b.car) && (n.b.d < 3 || G.sees(P.x, P.z, n.x, n.z)); }
    for (const n of folk()) if (n.b.clear && !(n.b.gone > 0) && !n.b.pass && (n.rig.root.visible || n.b.car) && n.state !== "down") L.push(n); L.sort((a, b) => a.b.d - b.b.d); const w = innerWidth, h = innerHeight, put = []; let k = 0;
    for (const n of L) {
      if (k >= 8) break; const b = n.b; V.set(n.x, b.car ? 1.85 : 1.98 + b.y, n.z).applyMatrix4(cam.matrixWorldInverse); if (V.z > -0.4) continue; V.applyMatrix4(cam.projectionMatrix); if (abs(V.x) > 1.05 || abs(V.y) > 1.05) continue;
      let t = tags[k]; if (!t) { t = tags[k] = document.createElement("div"); t.className = "btag"; t.append(document.createElement("b"), document.createElement("span"), document.createElement("i"), document.createElement("q"), document.createElement("em")); box.append(t); } k++; t.hidden = false;
      if (t.n !== n || t.tg !== crewOf(b.r).tag) { t.n = n; t.tg = crewOf(b.r).tag; const c = crewOf(b.r); t.children[0].textContent = c.tag ? `${c.tag}` : ""; t.children[0].hidden = !c.tag; t.children[1].textContent = b.r.nick; t.style.setProperty("--c", c.c); } const mad = b.foe === P; if (t.mad !== mad) { t.mad = mad; t.classList.toggle("mad", mad); } const hp = b.hurtT > 0 ? Math.round(clamp(b.hp / b.max, 0, 1) * 100) : -1; if (t.hp !== hp) { t.hp = hp; t.children[2].hidden = hp < 0; if (hp >= 0) t.children[2].style.setProperty("--p", hp + "%"); }
      const ar = hp >= 0 && b.arm > 0 ? Math.round((b.arm / 150) * 100) : -1; if (t.ar !== ar) { t.ar = ar; t.children[4].hidden = ar < 0; if (ar >= 0) t.children[4].style.setProperty("--p", ar + "%"); }
      const say = b.sayT > 0 && b.d < 32 ? b.say : ""; if (t.say !== say) { t.say = say; t.children[3].textContent = say; t.children[3].hidden = !say; }
      // кто дальше, того ник поднимается над ближним, чтобы не налезали
      const s = clamp(1.15 - b.d / 70, 0.6, 1), x = (V.x * 0.5 + 0.5) * w, W2 = ((b.r.nick.length + crewOf(b.r).tag.length + 1) * 8.6 * s) / 2, H2 = 19 * s + (say ? 31 * s : 0); let y = (-V.y * 0.5 + 0.5) * h; for (let i = 0; i < put.length; i++) { const q = put[i]; if (abs(x - q.x) < W2 + q.w + 4 && y > q.y - q.h - 2 && y - H2 < q.y) { y = q.y - q.h - 3; i = -1; } } put.push({ x, y, w: Math.max(W2, say ? say.length * 4.6 * s : 0), h: H2 });
      t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(2)})`; t.style.opacity = clamp(1.5 - b.d / 34, 0.35, 1).toFixed(2);
    }
    for (; k < tags.length; k++) if (!tags[k].hidden) { tags[k].hidden = true; tags[k].n = null; }
  }
  const dot = (n) => (n.b.gone > 0 || n.state === "down" ? null : n.b.foe === P ? "#ff2f2c" : crewOf(n.b.r).dot);
  return { list, stat, tick, step, police, settle, rides, pull, unseat: rides.unseat, patrol: rides.patrol, duel, run, evade, stand, hands, hurt, pose, labels, recycle, drop, dot, nick, anger, spawn: (i) => { const r = ROSTER[i]; if (r && !used.has(r.i)) { used.add(r.i); sewing++; X.chores.add("бот " + r.i, 0.1, sew(r, 0)); } }, CREWS, ROSTER, dressed, get T() { return T; }, set: (o) => { if ("hero" in o) heroT = T + o.hero; if ("fight" in o) fightT = T + o.fight; if ("shop" in o) shopT = T + o.shop; if ("mug" in o) mugT = T + o.mug; } };
}
