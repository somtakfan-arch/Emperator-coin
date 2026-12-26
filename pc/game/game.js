import { createPcMenu } from "./pcmenu.js";
import { createTuner } from "./tune.js";
import { createSound } from "./sound.js";
import * as net from "./net.js";
import * as acc from "./account.js";
import { createRenderer } from "./render3d.js";
import { createCity } from "./city.js";
import { keyOf } from "./keys.js";
import { RANKS } from "./life.js";

const $ = (s) => document.querySelector(s);
const canvas = $("#game");
const fx = $("#fx");
const ctx = fx.getContext("2d");

// ───────── сохранение ─────────
const SAVE_KEY = "hapuga.v1";
const save = Object.assign(
  { nick: "", coins: 0, shoes: 0, bag: 0, smoke: 1, bribe: 0, skin: "gray", owned: ["gray"], best: null, muted: false, runs: 0 },
  (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"); } catch { return {}; } })()
);
const openedAt = save.savedAt || 0; // когда играли в прошлый раз: меню сохраняет настройки сразу при запуске, и savedAt уже не годится
let me = null; // вошедший игрок
let cloudTimer = 0;
const persist = () => {
  save.savedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  // в облако не чаще раза в 15 секунд
  if (me && !cloudTimer) cloudTimer = setTimeout(() => { cloudTimer = 0; if (me) acc.saveCloud(me.uid, save); }, 15000);
};
const cloudNow = () => { if (!me) return; clearTimeout(cloudTimer); cloudTimer = 0; acc.saveCloud(me.uid, save); };
document.addEventListener("visibilitychange", () => { if (document.hidden) cloudNow(); });
addEventListener("pagehide", cloudNow);
const FRESH = { nick: "", coins: 0, shoes: 0, bag: 0, smoke: 1, bribe: 0, skin: "gray", owned: ["gray"], best: null, muted: false, runs: 0 };
// настройки компа (save.pc) принадлежат компу, а не игроку: переживают вход, выход и загрузку из облака
const resetSave = (data) => { const { pc } = save; for (const k of Object.keys(save)) delete save[k]; Object.assign(save, structuredClone(FRESH), data || {}); if (pc) save.pc = pc; else delete save.pc; };

// Вход: подтягиваем сохранение аккаунта до того, как строится город.
const SLOW = Symbol("не дождались");
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(SLOW), ms))]);
let cloudNote = "";
// Связи нет или она слишком медленная: играем с тем, что лежит на устройстве, и облако не трогаем.
// Иначе старый прогресс лёг бы поверх нового. Сверим при следующем запуске, там победит более свежий.
const noCloud = () => { me = null; cloudNote = "Аккаунт не ответил, проверь интернет. Пока играешь с сохранением на этом устройстве, с аккаунтом сверимся при следующем запуске."; };
async function bootAccount() {
  const u = await withTimeout(acc.user(), 10000);
  if (u === SLOW || u === undefined) { if (save.uid) noCloud(); return; }
  me = u;
  if (!me) {
    // вышли из аккаунта на этом телефоне: чужой прогресс не показываем
    if (save.uid) { resetSave(); persist(); }
    return;
  }
  let cloud = SLOW;
  try { cloud = await withTimeout(acc.loadCloud(me.uid), 15000); } catch (e) { console.warn(e); }
  if (cloud === SLOW) { noCloud(); return; }
  const mine = save.uid === me.uid;
  if (cloud && !(mine && openedAt > (cloud.savedAt || 0))) {
    resetSave(cloud);
  } else if (!cloud) {
    // новый аккаунт: переносим прогресс с этого телефона, деньги не больше стартового потолка
    if (!mine && (save.coins || 0) + (save.city?.cash || 0) > acc.START_CAP) {
      save.coins = acc.START_CAP;
      if (save.city) save.city.cash = 0;
      cloudNote = `Прогресс перенесён в аккаунт. Деньги в сейфе урезаны до ${acc.START_CAP.toLocaleString("ru-RU")}.`;
    }
  }
  save.uid = me.uid;
  if (!save.nick && me.displayName) save.nick = me.displayName.slice(0, 16);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  acc.saveCloud(me.uid, save);
}

function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
const WEEK = isoWeek();
const weekBest = () => (save.best && save.best.week === WEEK ? save.best : null);

// ───────── случайность с зерном: трасса одна на всех за неделю ─────────
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function ihash(n) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
const SEED = "hapuga:" + WEEK;

// ───────── районы ─────────
const DISTRICTS = [
  { name: "Рынок", from: 0, sky: ["#e98b5a", "#f6d3a2"], ground: "#6b5a48", road: "#3d3b3e", walk: "#9a8670", bld: ["#a65a3a", "#c98a4b", "#7e6a55", "#b3433a", "#d6b17a"], win: "#ffe2a0", loot: 1, cop: 0 , sun: 2.6, sunColor: "#ffd2a0", night: 0 },
  { name: "Стройка", from: 800, sky: ["#7fa6c2", "#dfe7e8"], ground: "#7a6f5f", road: "#47453f", walk: "#a39a88", bld: ["#d9a62e", "#8d8a84", "#5e5a55", "#c7c1b5", "#e07b2f"], win: "#33363c", loot: 1.6, cop: 0.006 , sun: 2.9, sunColor: "#fffaf0", night: 0 },
  { name: "Метро", from: 1800, sky: ["#14161b", "#3a3a3c"], ground: "#2a2b2e", road: "#38393d", walk: "#c9c3b2", bld: ["#c8c2b0", "#9fa8a3", "#b7ae95", "#7c8d86", "#d0c7ad"], win: "#fff1b8", loot: 2.4, cop: 0.012 , sun: 0.6, sunColor: "#b8c4ff", night: 0.8 },
  { name: "Крыши", from: 3000, sky: ["#2a3a66", "#f0886a"], ground: "#553f3f", road: "#4b4045", walk: "#8a6e66", bld: ["#5b4a5e", "#7a5163", "#3e3c55", "#8c6a5a", "#a0574d"], win: "#ffd27a", loot: 3.4, cop: 0.018 , sun: 1.9, sunColor: "#ff9a6a", night: 0.35 },
  { name: "Банковский квартал", from: 4500, sky: ["#0d1222", "#27324c"], ground: "#1d2230", road: "#2b2f3a", walk: "#4a5163", bld: ["#2d3545", "#3b4558", "#1f2633", "#4b5670", "#353d50"], win: "#ffcf5a", loot: 5, cop: 0.024 , sun: 0.35, sunColor: "#8fa6ff", night: 1 },
];
const districtIndex = (d) => { let i = 0; while (i + 1 < DISTRICTS.length && d >= DISTRICTS[i + 1].from) i++; return i; };
const districtAt = (d) => DISTRICTS[districtIndex(d)];

const LOOT = {
  coin: { v: 2, w: 1 },
  wallet: { v: 12, w: 1 },
  phone: { v: 28, w: 1 },
  gold: { v: 70, w: 2 },
};

// как выглядят прохожие с сумками
const MARK_LOOKS = [
  { top: "#8a3b5c", pants: "#2a2d3a", bag: "#c98a2e" },
  { top: "#3f6c8a", pants: "#3a3a3a", bag: "#7a2f2a" },
  { top: "#c7b48a", pants: "#4a3a2a", bag: "#222326" },
  { top: "#5b7a4a", pants: "#25272c", bag: "#d0c7ad" },
];
// чем выше розыск, тем больше добыча с карманки
const HEAT_MAX = 5;

const SKINS = [
  { id: "gray", name: "Чёрное худи", color: "#2a2b31", price: 0 },
  { id: "red", name: "Красное худи", color: "#c8352e", price: 400 },
  { id: "yellow", name: "Жёлтое худи", color: "#e9b227", price: 800 },
  { id: "green", name: "Болотное худи", color: "#4e6b3a", price: 1500 },
  { id: "white", name: "Белое худи", color: "#e7e3da", price: 3000 },
];
const skinColor = (id) => (SKINS.find((s) => s.id === id) || SKINS[0]).color;

// ───────── трасса ─────────
const CHUNK = 50;
const LANE = 2.4;
const laneX = (l) => (l - 1) * LANE;
let chunks = new Map();

function genChunk(ci) {
  const r = rng(hash(SEED + ":" + ci));
  const start = ci * CHUNK;
  const items = [];
  const D = districtAt(start);
  const coinLine = (lane, from, n, step = 2.2) => {
    for (let k = 0; k < n; k++) items.push({ t: "coin", lane, d: from + k * step, y: 0 });
  };

  if (ci % 8 === 7) {
    items.push({ t: "stash", lane: 1, d: start + 25, len: 1 });
    coinLine(Math.floor(r() * 3), start + 4, 6);
    return items;
  }
  if (ci < 2) {
    if (ci === 1) { coinLine(1, start + 5, 6); coinLine(Math.floor(r() * 3), start + 30, 6); }
    return items;
  }

  const diff = Math.min(1, start / 4500);
  let d = start + 4 + r() * 4;
  while (d < start + CHUNK - 6) {
    const lanes = [0, 1, 2].sort(() => r() - 0.5);
    const full = r() < 0.06 + 0.12 * diff;
    if (full) {
      const t = r() < 0.5 ? "low" : "high";
      for (const l of lanes) items.push({ t, lane: l, d, len: 0.5 });
      if (t === "low") for (let k = 0; k < 3; k++) items.push({ t: "coin", lane: lanes[0], d: d - 1.6 + k * 1.6, y: k === 1 ? 1.6 : 1.1 });
    } else {
      const k = r() < 0.3 + 0.35 * diff ? 2 : 1;
      for (let i = 0; i < k; i++) {
        const roll = r();
        let t = roll < 0.3 ? "low" : roll < 0.55 ? "high" : roll < 0.85 ? "car" : "narrow";
        if (t === "narrow" && start < 400) t = "car";
        items.push({ t, lane: lanes[i], d, len: t === "car" ? 4.2 : 0.5, color: D.bld[Math.floor(r() * D.bld.length)] });
      }
      const free = lanes[k];
      coinLine(free, d - 9, 4 + Math.floor(r() * 3));
      const extra = r();
      if (start >= 150 && extra < 0.22) {
        const sk = MARK_LOOKS[Math.floor(r() * MARK_LOOKS.length)];
        items.push({ t: "mark", lane: free, d: d + 2, look: sk, v: 0.6 + r() * 0.9 });
      } else if (start >= 300 && extra < 0.3) {
        items.push({ t: "rack", lane: free, d: d + 3, len: 0.4 });
      } else if (extra < 0.42 + 0.1 * diff) {
        const roll = r();
        const t = roll < 0.55 ? "wallet" : roll < 0.87 ? "phone" : "gold";
        items.push({ t, lane: free, d: d + 1, y: 0 });
      }
    }
    d += 13 - diff * 4 + r() * 9;
  }
  // убираем монеты, которые попали внутрь препятствий
  const obstacles = items.filter((it) => it.len && it.t !== "rack");
  return items.filter((it) => it.len || !obstacles.some((o) => o.lane === it.lane && it.d > o.d - 1 && it.d < o.d + o.len + 1 && !(o.t === "low" && it.y > 0)));
}

function chunk(ci) {
  let c = chunks.get(ci);
  if (!c) { c = genChunk(ci); chunks.set(ci, c); }
  return c;
}

// ───────── экран ─────────
let W = 0, H = 0, DPR = 1;
let city = null;
const R = createRenderer(canvas, { chunk, CHUNK, districtIndex, districtAt, DISTRICTS, laneX, ihash });

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  fx.width = Math.round(W * DPR); fx.height = Math.round(H * DPR);
  R.resize(W, H);
  if (city) city.resize(W, H);
}
window.addEventListener("resize", resize);
resize();
// страницу не приближает ничего: айфон не слушает user-scalable=no, поэтому щипок гасим сами
for (const t of ["gesturestart", "gesturechange", "gestureend", "dblclick"]) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
window.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

// ───────── звук ─────────
let actx = null;
function audio() {
  if (save.muted) return null;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state === "suspended") actx.resume();
  return actx;
}
let master = null, volume = 0.8;
function outNode(a) { if (!master) { master = a.createGain(); master.gain.value = volume; master.connect(a.destination); } return master; }
function beep(freq, dur, type = "square", vol = 0.06, slide = 0, delay = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(outNode(a)); o.start(t0); o.stop(t0 + dur + 0.02);
}
const snd = createSound({ audio, out: outNode });
for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => snd.start(), { capture: true });
const sfx = {
  coin: () => (snd.ready ? snd.play("coin", { v: 0.4 }) : beep(1046, 0.06, "square", 0.035, 300)),
  big: () => (snd.ready ? snd.play("cash", { v: 0.45 }) : beep(784, 0.08, "square", 0.05)),
  hit: () => (snd.ready ? snd.play(snd.any("punch", 4), { v: 0.7 }) : beep(140, 0.25, "sawtooth", 0.12, -80)),
  jump: () => beep(420, 0.12, "triangle", 0.05, 260),
  slide: () => beep(300, 0.15, "triangle", 0.04, -150),
  drop: () => beep(500, 0.25, "triangle", 0.08, -350),
  stash: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.14, "square", 0.05, 0, i * 0.07)),
  caught: () => [392, 330, 262, 196].forEach((f, i) => beep(f, 0.2, "sawtooth", 0.07, 0, i * 0.13)),
  smoke: () => beep(200, 0.5, "sawtooth", 0.05, -150),
  siren: (hi) => beep(hi ? 880 : 680, 0.22, "triangle", 0.03),
  tone: (f, dur, type, vol, slide, delay) => beep(f, dur, type, vol, slide, delay),
};

// ───────── призраки ─────────
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const SAMPLE = 0.25;
function decodeGhost(str) {
  const d = [0], x = [0], st = [0];
  let acc = 0;
  for (let i = 0; i + 2 < str.length; i += 3) {
    acc += (B64.indexOf(str[i]) * 64 + B64.indexOf(str[i + 1])) / 10;
    const c = B64.indexOf(str[i + 2]);
    d.push(acc); x.push(((Math.floor(c / 3) / 10) - 1) * LANE); st.push(c % 3);
  }
  return { d, x, st };
}
let ghosts = []; // { nick, skin, data }

function pickGhosts(entries) {
  const list = [];
  const mine = weekBest();
  if (entries) {
    for (const e of entries) {
      if (e.me || !e.ghost) continue;
      list.push({ nick: e.nick, skin: e.skin, data: decodeGhost(e.ghost) });
      if (list.length >= 3) break;
    }
  }
  if (mine?.ghost) list.push({ nick: "Твой рекорд", skin: save.skin, data: decodeGhost(mine.ghost) });
  ghosts = list;
  R.setGhosts(list.map((g) => ({ nick: g.nick, color: skinColor(g.skin) })));
}

// ───────── состояние ─────────
let mode = "menu"; // menu | run | paused | over
let run = null;
let demoDist = 0, demoPhase = 0;
let particles = [];
let floaters = [];
let shake = 0;
let boardCache = null;

function newRun() {
  chunks = new Map();
  return {
    t: 0, dist: 0, lane: 1, x: 0, y: 0, vy: 0, slide: 0,
    bagCount: 0, bagValue: 0, bank: 0, lost: 0,
    gap: 40, stumble: 0, burst: 0, inv: 0, speed: 0, phase: 0,
    rec: "", recT: 0, recDist: 0,
    district: 0, sirenT: 0, sirenHi: false, smokeT: 0,
    heat: 0, heatShown: 0, dyn: [], nextBlock: 220, droneX: 0, beamT: 0, mark: null,
    disguiseT: 0, disguise: null,
  };
}

const capacity = () => 24 + 10 * save.bag;
const fillOf = (r) => r.bagCount / capacity();

// ───────── управление ─────────
function act(a) {
  if (mode !== "run") return;
  const r = run;
  if (a === "left" && r.lane > 0) r.lane--;
  else if (a === "right" && r.lane < 2) r.lane++;
  else if (a === "up") {
    if (r.y <= 0.001) { r.vy = 10.5; r.slide = 0; sfx.jump(); }
  } else if (a === "down") {
    if (r.y > 0.05) r.vy = -18;
    r.slide = 0.75; sfx.slide();
  } else if (a === "drop") dropBag();
  else if (a === "smoke") useSmoke();
  else if (a === "steal") steal();
}

let touch = null, lastTap = 0;
canvas.addEventListener("pointerdown", (e) => {
  touch = { x: e.clientX, y: e.clientY, done: false };
  audio();
});
canvas.addEventListener("pointermove", (e) => {
  if (!touch || touch.done) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.hypot(dx, dy) < 26) return;
  touch.done = true;
  if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? "left" : "right");
  else act(dy < 0 ? "up" : "down");
});
canvas.addEventListener("pointerup", () => {
  if (touch && !touch.done && mode === "run" && run.mark) { act("steal"); touch = null; lastTap = 0; return; }
  if (touch && !touch.done) {
    const now = performance.now();
    if (now - lastTap < 320) { act("drop"); lastTap = 0; } else lastTap = now;
  }
  touch = null;
});
canvas.addEventListener("pointercancel", () => { touch = null; });

window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const k = keyOf(e);
  if (mode === "run") {
    if (k === "arrowleft" || k === "a" || k === "ф") act("left");
    else if (k === "arrowright" || k === "d" || k === "в") act("right");
    else if (k === "arrowup" || k === "w" || k === "ц") act("up");
    else if (k === "arrowdown" || k === "s" || k === "ы") act("down");
    else if (k === " " || k === "q" || k === "й") act("drop");
    else if (k === "e" || k === "у") act("smoke");
    else if (k === "f" || k === "а" || k === "enter") act("steal");
    else if (k === "escape" || k === "p" || k === "з") pause();
    else return;
    e.preventDefault();
  } else if (mode === "paused" && (k === "escape" || k === "p")) resume();
  else if (mode === "over" && k === "enter") startRun();
});

document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "run") pause(); });

// ───────── действия ─────────
function toast(text, ms = 1400) {
  const el = $("#toast");
  el.textContent = text; el.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), ms);
}
function floatText(text, color = "#ffb23f") {
  floaters.push({ text, color, life: 1, y: H * 0.5 });
}
function burstParticles(n, color, x, y, d, spread = 4) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y, d, color,
      vx: (Math.random() - 0.5) * spread, vy: 2 + Math.random() * 5, vd: (Math.random() - 0.3) * spread,
      life: 0.8 + Math.random() * 0.5,
    });
  }
}

function dropBag() {
  const r = run;
  if (r.bagCount < 1) { toast("Мешок пустой", 900); return; }
  const n = Math.ceil(r.bagCount * 0.45);
  const v = Math.round(r.bagValue * (n / r.bagCount));
  r.bagCount -= n; r.bagValue -= v; r.lost += v;
  r.burst = 1.3; r.gap = Math.min(45, r.gap + 6);
  burstParticles(Math.min(24, 6 + n), "#ffc83d", r.x, 1.4, r.dist + 0.6, 6);
  floatText(`Сбросил ${v}`, "#ff8a5a");
  sfx.drop();
}

function disguise() {
  const r = run;
  const others = SKINS.filter((k) => k.id !== save.skin);
  r.disguise = others[Math.floor(Math.random() * others.length)].color;
  r.disguiseT = 8;
  r.heat = Math.max(0, r.heat - 2);
  r.gap = Math.min(45, r.gap + 8);
  floatText("Переоделся", "#9fe0b0");
  sfx.stash();
}

function useSmoke() {
  if (save.smoke < 1) { toast("Шашек нет, купи в магазине", 1200); return; }
  save.smoke--; persist();
  run.gap = Math.min(45, run.gap + 20); run.smokeT = 1.6;
  for (let i = 0; i < 30; i++) particles.push({ x: run.x + (Math.random() - 0.5) * 6, y: 0.5 + Math.random(), d: run.dist - 2 - Math.random() * 3, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vd: run.speed * 0.6, life: 1.4, color: "#c9c9c9", smoke: true });
  floatText("Дым", "#dddddd");
  sfx.smoke();
}

function hit(it) {
  const r = run;
  it.hit = true;
  if (r.inv > 0) return;
  r.inv = 1; r.stumble = 0.6; shake = 0.35;
  r.gap -= it.t === "car" || it.t === "cop" ? 22 : 13;
  sfx.hit();
  if (navigator.vibrate) navigator.vibrate(60);
  const msg = { car: "Врезался в машину", cop: "Влетел в перекрытие", low: "Споткнулся", high: "Приложился лбом", narrow: "Мешок застрял", person: "Толкнул прохожего" }[it.t];
  floatText(msg, "#ff4140");
}

function caught() {
  const r = run;
  if (save.bribe > 0) {
    save.bribe--; persist();
    r.gap = 24; r.inv = 1.5;
    floatText("Откупился", "#4cc178");
    sfx.big();
    return;
  }
  r.lost += r.bagValue;
  if (r.chase) { endChase(false); return; }
  endRun("Повязали");
}

// ───────── логика кадра ─────────
function update(dt) {
  const r = run;
  r.t += dt;
  const base = Math.min(27, 12.5 + r.dist / 220);
  const di = districtIndex(r.dist);
  const D = DISTRICTS[di];
  const fill = fillOf(r);
  const pen = 0.2 * Math.min(fill, 1.6);
  let sp = base * (1 + 0.025 * save.shoes) * (1 - pen);
  if (r.stumble > 0) { r.stumble -= dt; sp *= 0.55; }
  if (r.burst > 0) { r.burst -= dt; sp *= 1.28; }
  const cop = base * (0.95 + D.cop + r.heat * 0.012);
  r.gap = Math.min(45, r.gap + (sp - cop) * dt);
  r.speed = sp;
  const prev = r.dist;
  r.dist += sp * dt;

  r.x += (laneX(r.lane) - r.x) * Math.min(1, dt * 16);
  if (r.y > 0 || r.vy > 0) {
    r.vy -= 30 * dt; r.y += r.vy * dt;
    if (r.y <= 0) { r.y = 0; r.vy = 0; }
  }
  if (r.slide > 0) r.slide -= dt;
  r.inv = Math.max(0, r.inv - dt);
  r.smokeT = Math.max(0, r.smokeT - dt);
  r.phase += dt * sp * 0.75;

  // розыск остывает сам, быстрее после переодевания
  r.heat = Math.max(0, r.heat - dt * (r.disguiseT > 0 ? 0.25 : 0.045));
  if (r.disguiseT > 0) { r.disguiseT -= dt; if (r.disguiseT <= 0) r.disguise = null; }

  // перекрытия впереди
  if (r.dist >= r.nextBlock) {
    r.nextBlock = r.dist + 75 - r.heat * 8;
    // патрульные машины стоят и без розыска, с розыском их больше
    if (Math.random() < 0.14 + r.heat * 0.15) spawnRoadblock();
  }
  r.dyn = r.dyn.filter((it) => it.d + it.len > r.dist - 10);

  // дрон с прожектором
  if (r.heat >= 4) {
    r.droneX = Math.sin(r.t * 0.9) * LANE * 1.25;
    if (Math.abs(r.x - r.droneX) < 1.15 && r.y < 1) {
      r.gap -= 6 * dt;
      r.beamT -= dt;
      if (r.beamT <= 0) { floatText("Ты в луче", "#9fd0ff"); r.beamT = 1.5; }
    }
  }

  // ближайший прохожий в твоей дорожке
  r.mark = null;

  if (di !== r.district) { r.district = di; toast(D.name, 1800); }

  // столкновения и подбор
  const c0 = Math.floor((r.dist - 6) / CHUNK), c1 = Math.floor((r.dist + 2) / CHUNK);
  for (let ci = c0; ci <= c1; ci++) {
    if (ci < 0) continue;
    for (const it of chunk(ci)) {
      if (it.taken || it.hit) continue;
      if (it.t === "stash") {
        if (prev < it.d && r.dist >= it.d) bankBag(it);
        continue;
      }
      if (it.t === "rack") {
        if (Math.abs(r.x - laneX(it.lane)) < 1.05 && prev < it.d && r.dist >= it.d) disguise(it);
        continue;
      }
      if (it.t === "mark") continue;
      const inLane = Math.abs(r.x - laneX(it.lane)) < 1.05;
      if (!inLane) continue;
      if (it.len) {
        if (r.dist + 0.3 < it.d || r.dist - 0.3 > it.d + it.len) continue;
        let clear = false;
        if (it.t === "low") clear = r.y > 0.7;
        else if (it.t === "high") clear = r.slide > 0;
        else if (it.t === "narrow") clear = fill < 0.5;
        if (!clear) { hit(it); addHeat(0.35); }
      } else {
        if (Math.abs(it.d - r.dist) > 0.9) continue;
        if (it.y > 0.5 && r.y < it.y - 0.9) continue;
        it.taken = true;
        const L = LOOT[it.t];
        const v = Math.max(1, Math.round(L.v * D.loot));
        r.bagCount += L.w; r.bagValue += v;
        if (it.t === "coin") sfx.coin();
        else { sfx.big(); floatText(`+${v}`, "#ffd76a"); addHeat(it.t === "gold" ? 0.8 : it.t === "phone" ? 0.5 : 0.3); }
      }
    }
  }
  for (const k of chunks.keys()) if (k < c0 - 1) chunks.delete(k);

  for (let ci = Math.max(0, c0); ci <= Math.floor((r.dist + MARK_SEE + 2) / CHUNK); ci++) {
    for (const it of chunk(ci)) {
      if (it.t !== "mark" || it.taken) continue;
      it.d += it.v * dt;
      if (it.fled) { it.d += 9 * dt; it.side = (it.side || 0) + dt * 3; if (it.side > 4) it.taken = true; continue; }
      if (it.done) continue;
      const a = it.d - r.dist;
      const inLane = Math.abs(r.x - laneX(it.lane)) < 1.05;
      if (inLane && a > 0 && a < markLead(r) && (!r.mark || a < r.mark.d - r.dist)) r.mark = it;
      if (inLane && Math.abs(a) < 0.5 && r.y < 1.2) {
        it.done = true; it.fled = true;
        hit({ t: "person" });
        addHeat(0.8);
      }
    }
  }

  for (const it of r.dyn) {
    if (it.hit) continue;
    if (Math.abs(r.x - laneX(it.lane)) >= 1.05) continue;
    if (r.dist + 0.3 < it.d || r.dist - 0.3 > it.d + it.len) continue;
    hit(it);
    addHeat(0.5);
  }

  // сирена
  if (r.gap < 16) {
    r.sirenT -= dt;
    if (r.sirenT <= 0) { r.sirenHi = !r.sirenHi; sfx.siren(r.sirenHi); r.sirenT = 0.3; }
  }
  if (r.gap <= 0) caught();

  // запись призрака
  r.recT += dt;
  while (r.recT >= SAMPLE && r.rec.length < 3 * 2400) {
    r.recT -= SAMPLE;
    const dd = Math.max(0, Math.min(4095, Math.round((r.dist - r.recDist) * 10)));
    r.recDist += dd / 10;
    const xq = Math.max(0, Math.min(20, Math.round((r.x / LANE + 1) * 10)));
    const st = r.slide > 0 ? 2 : r.y > 0.1 ? 1 : 0;
    r.rec += B64[dd >> 6] + B64[dd & 63] + B64[xq * 3 + st];
  }

  updateEffects(dt);
  if (shake > 0) shake = Math.max(0, shake - dt);
}

function addHeat(v) {
  const r = run;
  const before = Math.floor(r.heat);
  r.heat = Math.max(0, Math.min(HEAT_MAX, r.heat + v));
  const after = Math.floor(r.heat);
  if (after > before) {
    toast(after >= 4 ? "Розыск " + after + ": дрон в небе" : after >= 2 ? "Розыск " + after + ": перекрывают улицы" : "Розыск " + after, 1500);
    sfx.siren(true);
  }
}

// окно карманки по времени: от 0.45 до 0.05 с до прохожего
const STEAL_NEAR = 0.5, MARK_SEE = 34;
const stealFar = (r) => 1 + r.speed * 0.45;
const markLead = (r) => 1.4 * Math.max(10, r.speed);
function steal() {
  const r = run, it = r.mark;
  if (!it) return;
  const a = it.d - r.dist;
  it.done = true;
  r.mark = null;
  if (a <= stealFar(r) && a >= STEAL_NEAR) {
    const D = districtAt(r.dist);
    const v = Math.round(LOOT.wallet.v * 2.5 * D.loot * (1 + r.heat * 0.15));
    r.bagCount += 1; r.bagValue += v;
    it.robbed = true;
    addHeat(0.35);
    floatText(`Чистая работа +${v}`, "#ffd76a");
    burstParticles(10, "#ffc83d", laneX(it.lane), 1.2, it.d, 3);
    sfx.big();
  } else {
    it.fled = true;
    addHeat(1.2);
    floatText("Спалился", "#ff4140");
    sfx.hit();
  }
}

function spawnRoadblock() {
  const r = run;
  const d = r.dist + 135;
  const blockedAt = (lane) => {
    for (let ci = Math.floor((d - 10) / CHUNK); ci <= Math.floor((d + 14) / CHUNK); ci++)
      for (const it of chunk(ci)) if (it.len && it.t !== "rack" && it.t !== "stash" && it.lane === lane && it.d + it.len > d - 8 && it.d < d + 12) return true;
    return false;
  };
  const lanes = [0, 1, 2].filter((l) => !blockedAt(l));
  if (lanes.length < 2) return;
  const lane = lanes[Math.floor(Math.random() * lanes.length)];
  r.dyn.push({ t: "cop", lane, d, len: 4.4 });
}

function bankBag() {
  const r = run;
  if (r.chase) { endChase(true); return; }
  if (r.bagValue > 0) {
    r.bank += r.bagValue;
    floatText(`В тайник +${r.bagValue}`, "#4cc178");
    burstParticles(16, "#4cc178", r.x, 1.5, r.dist - 1, 5);
    sfx.stash();
  } else {
    floatText("Тайник, а мешок пустой", "#a8a39a");
  }
  r.bagValue = 0; r.bagCount = 0;
  r.gap = Math.min(45, r.gap + 5);
}

function updateEffects(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.d += p.vd * dt;
    if (!p.smoke) p.vy -= 14 * dt;
    if (p.y < 0) { p.y = 0; p.vy *= -0.3; }
  }
  particles = particles.filter((p) => p.life > 0);
  for (const f of floaters) { f.life -= dt * 0.8; f.y -= dt * 60; }
  floaters = floaters.filter((f) => f.life > 0);
}

// ───────── отрисовка ─────────
function ghostView(t) {
  return ghosts.map((gh) => {
    const a = gh.data, i = Math.floor(t / SAMPLE);
    if (i + 1 >= a.d.length) return null;
    const f = t / SAMPLE - i;
    return { d: a.d[i] + (a.d[i + 1] - a.d[i]) * f, x: a.x[i] + (a.x[i + 1] - a.x[i]) * f, st: a.st[i] };
  });
}

function draw(now) {
  R.render({
    dist: run && mode !== "menu" ? run.dist : demoDist,
    player: mode === "menu" ? null : run,
    fill: run ? fillOf(run) : 0,
    ghosts: mode === "menu" || !run ? [] : ghostView(run.t),
    particles,
    skinColor: (mode !== "menu" && run?.disguise) || skinColor(save.skin),
    dyn: mode === "menu" || !run ? [] : run.dyn,
    drone: run && mode !== "menu" && run.heat >= 4 ? run.droneX : null,
    heat: run && mode !== "menu" ? run.heat : 0,
    demoPhase,
    now,
  });
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (mode !== "menu" && run) drawOverlays(run);
}

function drawOverlays(r) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (r.gap < 18) {
    const a = (1 - r.gap / 18) * 0.5;
    const on = Math.floor(performance.now() / 160) % 2;
    const g = ctx.createLinearGradient(0, 0, W * 0.25, 0);
    g.addColorStop(0, on ? `rgba(255,65,64,${a})` : `rgba(63,116,255,${a})`); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W * 0.25, H);
    const g2 = ctx.createLinearGradient(W, 0, W * 0.75, 0);
    g2.addColorStop(0, on ? `rgba(63,116,255,${a})` : `rgba(255,65,64,${a})`); g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2; ctx.fillRect(W * 0.75, 0, W * 0.25, H);
  }
  if (shake > 0) {
    ctx.fillStyle = `rgba(255,40,30,${shake * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (r.smokeT > 0) {
    ctx.fillStyle = `rgba(200,200,200,${Math.min(0.35, r.smokeT * 0.25)})`;
    ctx.fillRect(0, H * 0.7, W, H * 0.3);
  }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (r.mark && mode === "run") {
    const a = r.mark.d - r.dist;
    const p = R.project(laneX(r.mark.lane), 1.25, -r.mark.d);
    const far = stealFar(r);
    const inWin = a <= far && a >= STEAL_NEAR;
    const target = 30;
    const outer = target + (Math.max(0, a - far) / Math.max(10, r.speed)) * 90;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.arc(p.x, p.y, target, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = inWin ? 6 : 4;
    ctx.strokeStyle = inWin ? "#4cc178" : "#ffb23f";
    ctx.beginPath(); ctx.arc(p.x, p.y, outer, 0, Math.PI * 2); ctx.stroke();
    ctx.font = "18px Russo One, sans-serif";
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillText(inWin ? "Жми F" : "Сумка", p.x + 1, p.y - outer - 13);
    ctx.fillStyle = inWin ? "#4cc178" : "#fff"; ctx.fillText(inWin ? "Жми F" : "Сумка", p.x, p.y - outer - 14);
  }
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.font = "26px Russo One, sans-serif";
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillText(f.text, W / 2 + 2, f.y + 2);
    ctx.fillStyle = f.color; ctx.fillText(f.text, W / 2, f.y);
  }
  ctx.globalAlpha = 1;
}

// ───────── HUD ─────────
const hud = {
  bank: $("#h-bank"), bag: $("#h-bag"), bagWrap: $("#h-bag-wrap"), dist: $("#h-dist"),
  stars: [...document.querySelectorAll("#h-heat i")],
  chase: $("#h-chase"), chaseLabel: $("#h-chase-label"), weight: $("#h-weight"), smoke: $("#h-smoke"), smokeBtn: $("#smoke-btn"),
};
const last = {};
function setText(el, key, v) { if (last[key] !== v) { last[key] = v; el.textContent = v; } }
function updateHud(r) {
  setText(hud.bank, "bank", String(r.bank));
  setText(hud.bag, "bag", String(r.bagValue));
  setText(hud.dist, "dist", String(Math.floor(r.dist)));
  setText(hud.smoke, "smoke", String(save.smoke));
  hud.smokeBtn.disabled = save.smoke < 1;
  hud.stars.forEach((el, i) => { const on = Math.max(0, Math.min(1, r.heat - i)); el.style.opacity = 0.18 + on * 0.82; });
  const danger = Math.max(0, Math.min(1, 1 - r.gap / 45));
  hud.chase.style.width = (danger * 100).toFixed(1) + "%";
  hud.chase.classList.toggle("close", r.gap < 16);
  setText(hud.chaseLabel, "chl", r.gap < 10 ? "Копы вплотную" : r.gap < 22 ? "Копы рядом" : "Копы далеко");
  const f = fillOf(r);
  hud.weight.style.width = Math.min(100, (f / 1.6) * 100).toFixed(1) + "%";
  hud.weight.classList.toggle("heavy", f >= 1);
  hud.bagWrap.classList.toggle("heavy", f >= 1);
}

// ───────── экраны ─────────
const screens = ["account", "menu", "shop", "board", "help", "pause", "over", "code"];
function show(id) {
  for (const s of screens) $("#" + s).hidden = s !== id;
  $("#hud").hidden = !(mode === "run" || mode === "paused");
}

function refreshMenu() {
  $("#nick").value = save.nick;
  $("#m-coins").textContent = save.coins;
  $("#m-best").textContent = weekBest()?.score || 0;
  $("#m-week").textContent = WEEK;
  $("#mute-btn").textContent = save.muted ? "Звук: выкл" : "Звук: вкл";
  $("#m-acc").textContent = me ? `Сохранение в аккаунте ${me.email || me.displayName || ""}` : "Сохранение только на этом устройстве. Войди, чтобы не потерять прогресс.";
  $("#acc-open-btn").textContent = me ? "Аккаунт" : "Войти";
  $("#code-open-btn").hidden = !!me;
}

// ───────── экран аккаунта ─────────
function refreshAcc(msg = "") {
  $("#acc-in").hidden = !!me;
  $("#acc-out").hidden = !me;
  $("#acc-who").textContent = me ? (me.email || me.displayName || "Аккаунт") : "";
  $("#acc-note").textContent = msg;
}
async function accDo(fn, okMsg) {
  const note = $("#acc-note");
  note.textContent = "Секунду…";
  document.querySelectorAll("#account button").forEach((b) => (b.disabled = true));
  try {
    const r = await fn();
    if (okMsg) note.textContent = okMsg;
    return r;
  } catch (e) {
    console.warn(e);
    note.textContent = acc.errText(e);
  } finally {
    document.querySelectorAll("#account button").forEach((b) => (b.disabled = false));
  }
}
// после входа или выхода перезагружаемся: город строится уже с нужным сохранением
const relog = () => { note2("Загружаю твой прогресс…"); setTimeout(() => location.reload(), 300); };
const note2 = (t) => { $("#acc-note").textContent = t; };
if (window.pc) $("#acc-google").hidden = true; // окно Google в приложении не откроется, вход по почте
$("#acc-open-btn").addEventListener("click", () => { refreshAcc(cloudNote); show("account"); });
$("#acc-login").addEventListener("click", async () => {
  if (await accDo(() => acc.signIn($("#acc-email").value, $("#acc-pass").value))) relog();
});
$("#acc-new").addEventListener("click", async () => {
  if ($("#acc-pass").value.length < 6) { note2("Пароль минимум 6 символов."); return; }
  if (await accDo(() => acc.signUp($("#acc-email").value, $("#acc-pass").value))) relog();
});
$("#acc-google").addEventListener("click", async () => {
  if (await accDo(() => acc.google())) relog();
});
$("#acc-reset").addEventListener("click", async () => {
  if (!$("#acc-email").value.trim()) { note2("Сначала впиши почту."); return; }
  await accDo(() => acc.resetPass($("#acc-email").value), "Письмо для смены пароля отправлено на почту.");
});
$("#acc-logout").addEventListener("click", async () => {
  cloudNow();
  await new Promise((r) => setTimeout(r, 800));
  await accDo(() => acc.signOut());
  relog();
});

function cleanNick() {
  let n = ($("#nick").value || "").trim().replace(/\s+/g, " ").slice(0, 16);
  if (n.length < 2) n = "Хапуга" + String(Math.floor(Math.random() * 900) + 100);
  save.nick = n; persist();
  return n;
}

function startRun() {
  cleanNick();
  audio();
  pickGhosts(boardCache);
  run = newRun();
  particles = []; floaters = [];
  mode = "run";
  show(null);
  save.runs++; persist();
  if (save.runs <= 2) {
    const tips = ["Стрелки влево и вправо меняют дорожку", "Вверх прыжок, вниз подкат", "Неси мешок в тайник", "Пробел сбрасывает половину мешка"];
    tips.forEach((t, i) => setTimeout(() => mode === "run" && toast(t, 2200), 400 + i * 2600));
  } else {
    toast(DISTRICTS[0].name, 1500);
  }
}

function pause() { if (mode !== "run") return; mode = "paused"; show("pause"); }
function resume() { if (mode !== "paused") return; mode = "run"; show(null); lastT = performance.now(); }

async function endRun(title) {
  const r = run;
  mode = "over";
  sfx.caught();
  if (navigator.vibrate) navigator.vibrate([80, 60, 120]);
  save.coins += r.bank;
  const prevBest = weekBest();
  const record = r.bank > 0 && (!prevBest || r.bank > prevBest.score);
  if (record) save.best = { week: WEEK, score: r.bank, dist: Math.floor(r.dist), ghost: r.rec };
  persist();

  $("#o-title").textContent = title;
  $("#o-bank").textContent = r.bank;
  $("#o-lost").textContent = r.lost;
  $("#o-dist").textContent = Math.floor(r.dist) + " м";
  $("#o-best").textContent = weekBest()?.score || 0;
  $("#o-note").textContent = record ? "Новый рекорд недели. Отправляю в общую таблицу…" : r.bank === 0 ? "Ни одной монеты до тайника. Тайник каждые 400 метров." : "";
  show("over");

  if (record) {
    const ok = await net.submit(WEEK, { nick: save.nick, score: r.bank, dist: Math.floor(r.dist), skin: save.skin, ghost: r.rec });
    if (mode === "over") $("#o-note").textContent = ok ? "Новый рекорд недели, он уже в общей таблице." : "Новый рекорд недели. Общая таблица сейчас недоступна, рекорд сохранён на компьютере.";
    loadBoard();
  }
}

async function loadBoard() {
  const list = await net.top(WEEK);
  if (list) boardCache = list;
  return list;
}

function renderBoard(list) {
  const ol = $("#board-list");
  ol.innerHTML = "";
  $("#b-week").textContent = WEEK;
  const note = $("#board-note");
  if (!list) {
    note.textContent = "Общая таблица сейчас недоступна. Ниже твой рекорд с этого компьютера.";
    const b = weekBest();
    if (b) list = [{ nick: save.nick || "Ты", score: b.score, dist: b.dist, me: true }];
    else list = [];
  } else note.textContent = list.length ? "Призраки трёх лучших бегут с тобой по трассе." : "Пока никто не добежал до тайника. Будь первым в таблице.";
  for (const e of list) {
    const li = document.createElement("li");
    if (e.me) li.className = "me";
    const name = document.createElement("span"); name.textContent = e.nick;
    const right = document.createElement("span");
    right.innerHTML = `<b></b> <span class="meters"></span>`;
    right.querySelector("b").textContent = e.score;
    right.querySelector(".meters").textContent = (e.dist || 0) + " м";
    li.append(name, right);
    ol.append(li);
  }
}

// магазин
const UPGRADES = [
  { id: "shoes", name: "Кроссовки", desc: "Бежишь чуть быстрее, копы отстают сильнее.", max: 5, price: (l) => Math.round(150 * Math.pow(l + 1, 1.7)) },
  { id: "bag", name: "Крепкий мешок", desc: "Влезает больше добычи, пока мешок не начнёт тормозить.", max: 5, price: (l) => Math.round(200 * Math.pow(l + 1, 1.7)) },
];
const CONSUMABLES = [
  { id: "smoke", name: "Дымовая шашка", desc: "Кнопка в забеге. Копы теряют тебя на пару секунд.", price: 120, max: 9 },
  { id: "bribe", name: "Конверт для копа", desc: "Срабатывает сам, когда догнали. Один раз отпускают.", price: 350, max: 3 },
];

function renderShop() {
  $("#s-coins").textContent = save.coins;
  const ul = $("#shop-list");
  ul.innerHTML = "";
  const item = (title, desc, label, can, onBuy, extra = "") => {
    const li = document.createElement("li");
    li.className = "shop-item";
    li.innerHTML = `<h3></h3><p></p><button class="btn"></button>`;
    li.querySelector("h3").innerHTML = extra;
    li.querySelector("h3").append(title);
    li.querySelector("p").textContent = desc;
    const b = li.querySelector("button");
    b.textContent = label; b.disabled = !can;
    b.addEventListener("click", () => { onBuy(); persist(); renderShop(); refreshMenu(); beep(880, 0.08, "square", 0.05); });
    ul.append(li);
  };
  for (const u of UPGRADES) {
    const lvl = save[u.id];
    const pips = `<span class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? "on" : ""}"></i>`).join("")}</span>`;
    const li0 = ul.children.length;
    if (lvl >= u.max) item(u.name, u.desc, "Максимум", false, () => {});
    else {
      const p = u.price(lvl);
      item(u.name, u.desc, `Купить за ${p}`, save.coins >= p, () => { save.coins -= p; save[u.id]++; });
    }
    ul.children[li0].querySelector("h3").insertAdjacentHTML("beforeend", pips);
  }
  for (const c of CONSUMABLES) {
    const have = save[c.id];
    item(`${c.name} (есть ${have})`, c.desc, have >= c.max ? "Хватит" : `Купить за ${c.price}`, have < c.max && save.coins >= c.price, () => { save.coins -= c.price; save[c.id]++; });
  }
  for (const s of SKINS) {
    const owned = save.owned.includes(s.id);
    const on = save.skin === s.id;
    const sw = `<span class="swatch" style="background:${s.color}"></span>`;
    if (owned) item(s.name, on ? "Надето" : "Уже твоё", on ? "Надето" : "Надеть", !on, () => { save.skin = s.id; }, sw);
    else item(s.name, "Только внешний вид, на скорость не влияет.", `Купить за ${s.price}`, save.coins >= s.price, () => { save.coins -= s.price; save.owned.push(s.id); save.skin = s.id; }, sw);
  }
}

// кнопки
$("#play-btn").addEventListener("click", startRun);
$("#city-btn").addEventListener("click", enterCity);
const toMenu = () => { city.leave(); snd.hush(); mode = "menu"; refreshMenu(); show("menu"); city.menuView(true); };
$("#city-menu-btn").addEventListener("click", () => pcm.openPause());
$("#again-btn").addEventListener("click", startRun);
$("#menu-btn").addEventListener("click", () => { mode = "menu"; refreshMenu(); show("menu"); });
$("#shop-btn").addEventListener("click", () => { cleanNick(); renderShop(); show("shop"); });
$("#board-btn").addEventListener("click", async () => {
  cleanNick();
  renderBoard(boardCache);
  show("board");
  $("#board-note").textContent = "Загружаю…";
  renderBoard(await loadBoard());
});
$("#help-btn").addEventListener("click", () => show("help"));
// код на деньги: кладёт сумму в сейф
const MONEY_CODE = "EMP67";
function openCode() { $("#code-note").textContent = me ? "Деньги лягут на твой аккаунт." : ""; $("#code-in").value = save.codeOk ? MONEY_CODE : ""; show("code"); }
$("#code-open-btn").addEventListener("click", openCode);
$("#code-btn").addEventListener("click", () => {
  const note = $("#code-note"), ru = (v) => v.toLocaleString("ru-RU");
  if ($("#code-in").value.trim().toUpperCase() !== MONEY_CODE) { note.textContent = "Неверный код."; sfx.hit(); return; }
  save.codeOk = true;
  const want = Math.max(1, Math.min(1000000, Math.floor(+$("#code-sum").value || 0)));
  // на аккаунт база пускает деньги не быстрее своего предела, лишнее она бы отклонила вместе со всем сохранением
  const sum = me ? Math.min(want, acc.moneyRoom((save.coins || 0) + (save.city?.cash || 0))) : want;
  if (sum < 1) { note.textContent = "Аккаунт пока больше не примет. Подожди секунд десять и нажми ещё раз."; sfx.hit(); return; }
  save.coins += sum;
  persist();
  sfx.stash();
  const text = `В сейф +${ru(sum)}. Теперь там ${ru(save.coins)}.` + (sum < want ? " За раз на аккаунт больше нельзя: подожди секунд десять и нажми ещё раз." : "");
  note.textContent = text;
  if (me) { clearTimeout(cloudTimer); cloudTimer = 0; acc.saveCloud(me.uid, save).then((ok) => { if (!ok) setTimeout(cloudNow, 6000); note.textContent = text + (ok ? " Аккаунт сохранён." : " В аккаунт запишется через несколько секунд."); }); }
});
// уровень по тому же коду: ставим опыт на начало выбранного уровня
$("#lvl-btn").addEventListener("click", () => {
  const note = $("#code-note"), C = save.city;
  if ($("#code-in").value.trim().toUpperCase() !== MONEY_CODE) { note.textContent = "Неверный код."; sfx.hit(); return; }
  if (!C || C.xp === undefined) { note.textContent = "Город ещё грузится. Подожди пару секунд и нажми ещё раз."; sfx.hit(); return; }
  save.codeOk = true; const l = Math.max(1, Math.min(RANKS.length, Math.floor(+$("#code-lvl").value || 1))), next = RANKS[l]?.[0] ?? Infinity;
  if (C.xp < RANKS[l - 1][0] || C.xp >= next) C.xp = RANKS[l - 1][0];
  $("#code-lvl").value = l; persist(); refreshMenu(); sfx.stash(); const text = `Уровень ${l}: ${RANKS[l - 1][1]}.`; note.textContent = text;
  if (me) { clearTimeout(cloudTimer); cloudTimer = 0; acc.saveCloud(me.uid, save).then((ok) => { if (!ok) setTimeout(cloudNow, 6000); note.textContent = text + (ok ? " Аккаунт сохранён." : " В аккаунт запишется через несколько секунд."); }); }
});
// пять быстрых нажатий на «Звук» открывают код, в том числе с аккаунтом. Сам звук остаётся как был
let taps = [];
$("#mute-btn").addEventListener("click", (e) => {
  const now = e.timeStamp; taps = taps.filter((t) => now - t < 3000); taps.push(now);
  save.muted = !save.muted;
  if (taps.length >= 5) { taps = []; save.muted = !save.muted; persist(); refreshMenu(); openCode(); return; }
  persist(); refreshMenu();
});
document.querySelectorAll(".back-btn").forEach((b) => b.addEventListener("click", () => {
  if (mode === "city") { show(null); return; }
  refreshMenu(); show("menu");
}));
$("#pause-btn").addEventListener("click", pause);
$("#resume-btn").addEventListener("click", resume);
$("#quit-btn").addEventListener("click", () => { mode = "run"; run.lost += run.bagValue; if (run.chase) { show(null); endChase(false); return; } endRun("Сдался"); });
$("#smoke-btn").addEventListener("click", () => act("smoke"));
$("#nick").addEventListener("change", cleanNick);

// ───────── город и погоня ─────────
// город грузит карту Москвы в фоне; пока не готов, кнопка показывает загрузку
let cityErr = null;
const booted = bootAccount().catch((e) => console.warn("[hapuga] аккаунт:", e));
const cityReady = booted.then(() => createCity(R.kit, {
  save, persist, toast, sfx, audio, snd,
  skinColor: () => skinColor(save.skin),
  resetClock: () => { lastT = performance.now(); },
  openShop: () => { renderShop(); show("shop"); },
  openSettings: () => pcm.openSet(),
  startChase,
  load: (k, t) => pcm.setLoad(k, t),
})).then((c) => { city = c; city.resize(W, H); pcm.apply(); if (mode === "menu") city.menuView(true); else city.prepare(); return c; }).catch((e) => { cityErr = e; console.error(e); });

async function enterCity() {
  cleanNick();
  audio();
  const btn = $("#city-btn"), was = btn.textContent;
  if (btn.disabled) return;
  btn.disabled = true; btn.textContent = "Загружаю Москву…"; pcm.entering(true);
  await cityReady;
  // входим, когда улицы рядом уже скачались; при совсем плохой сети ждём не дольше 12 секунд
  if (city) await Promise.race([city.prepare(), new Promise((r) => setTimeout(r, 12000))]);
  btn.disabled = false; btn.textContent = was; pcm.entering(false);
  if (!city) { toast(cityErr && /DecompressionStream/.test(String(cityErr)) ? "Браузер слишком старый для карты Москвы" : "Не загрузилась карта, проверь интернет", 2600); return; }
  city.menuView(false); mode = "city";
  show(null);
  city.enter(); pcm.apply();
}

function startChase(cash, cb) {
  city.leave();
  ghosts = []; R.setGhosts([]);
  run = newRun();
  run.chase = { cb };
  run.bagValue = cash;
  run.bagCount = Math.min(Math.round(capacity() * 1.1), Math.ceil(cash / 30));
  run.gap = 28;
  particles = []; floaters = [];
  mode = "run";
  show(null);
  toast("Добеги до тайника, там не найдут", 2200);
}

function endChase(ok) {
  const r = run, cb = r.chase.cb;
  const kept = r.bagValue;
  sfx[ok ? "stash" : "caught"]();
  mode = "city";
  show(null);
  city.enter();
  cb(ok, kept);
}

// ───────── цикл ─────────
let lastT = performance.now();
const still = $("#map-wait");
// одна ошибка в кадре не должна останавливать игру: пишем её в журнал и рисуем дальше
let bad = 0, badAll = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const t0 = performance.now(); try { step(now); bad = 0; pcm.spent(performance.now() - t0); } catch (e) {
    bad++; if (badAll++ < 12) { console.error("[hapuga] кадр:", e); window.pc?.note("кадр: " + (e?.stack || e)); }
    // не рисуется совсем: ставим графику проще, пока есть куда
    if (bad === 30 && city) { bad = 0; if (pcm.lower()) { pcm.apply(); toast("Поставил графику попроще", 2400); } }
  }
}
const shoot = (now) => { let ok; tuner.begin(); try { ok = city.render(now); } finally { tuner.end(); if (ok === false) tuner.reset(); } }; // пока собираются шейдеры, кадр пустой и не в счёт
function step(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (mode === "run") {
    update(dt);
    if (mode === "run") updateHud(run);
  } else if (mode === "over") {
    updateEffects(dt);
    if (shake > 0) shake = Math.max(0, shake - dt);
  } else if (mode === "menu") {
    demoDist += dt * 9; demoPhase += dt * 9;
  }
  pcm.frame(now);
  if (mode === "menu" && city?.menuOn && city.menuTick(dt, now)) { shoot(now); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); }
  else if (mode === "city" && city) {
    if ($("#shop").hidden) city.update(dt);
    shoot(now);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
  } else if (mode !== "menu" || cityErr) { if (cityErr && !still.hidden) { still.hidden = true; pcm.setLoad(1); } draw(now); } // в меню до готовности двора стоит его снимок
}
// видеокарта сбросила картинку (драйвер завис или упал): перезапускаем игру с графикой попроще, но не по кругу
canvas.addEventListener("webglcontextlost", () => {
  const n = +(sessionStorage.lost || 0) + 1; sessionStorage.lost = n; const low = pcm.lower(); window.pc?.note(`видеокарта сбросилась, раз ${n}, графика теперь ${save.pc?.gfx}`); persist();
  if (n <= 4) { toast(low ? "Видеокарта не вытянула, ставлю графику попроще" : "Видеокарта сбросилась, перезапускаю", 3000); setTimeout(() => location.reload(), 1600); }
});
addEventListener("error", (e) => window.pc?.note(`исключение: ${e.message} ${(e.error?.stack || "").slice(0, 400)}`));
addEventListener("unhandledrejection", (e) => window.pc?.note(`обещание: ${(e.reason?.stack || e.reason || "").toString().slice(0, 400)}`));
// двор долго не оживает: раз в 15 секунд пишем в журнал, на чём стоим
if (window.pc) { let k = 0; const t = setInterval(() => { const c = city, D = c?._dbg; if (mode !== "menu" || still.hidden || ++k > 12) { if (still.hidden) clearInterval(t); return; } window.pc.note("двор ещё не готов: " + JSON.stringify({ с: Math.round(performance.now() / 1000), город: !!c, ошибка: cityErr ? String(cityErr).slice(0, 200) : 0, меню: !!c?.menuOn, ждёт: D?.post.waiting, сборок: D?.post.stat, шейдеров: D?.renderer.info.programs?.length, тайлов: D?.chunks?.size, сбой: D?.renderer.getContext().isContextLost(), кадровСОшибкой: badAll })); }, 15000); }

const tuner = createTuner(R.kit.renderer.getContext());
const pcm = createPcMenu({ tuner, toast, save, persist, city: () => city, toMenu, beep: () => (snd.ready ? snd.play("ui", { v: 0.5 }) : beep(520, 0.03, "triangle", 0.03)), setVolume: (v) => { volume = v; if (master) master.gain.value = v; } });
refreshMenu();
show("menu");
booted.then(() => { refreshMenu(); if (cloudNote) toast(cloudNote); });
requestAnimationFrame(frame);
loadBoard();


// для отладки из консоли
window.__hapuga = { snd, save, get run() { return run; }, act, WEEK, chunk, CHUNK, fillOf, get city() { return city; } };
