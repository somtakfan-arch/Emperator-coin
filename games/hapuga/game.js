import * as net from "./net.js";

const $ = (s) => document.querySelector(s);
const canvas = $("#game");
const ctx = canvas.getContext("2d");

// ───────── сохранение ─────────
const SAVE_KEY = "hapuga.v1";
const save = Object.assign(
  { nick: "", coins: 0, shoes: 0, bag: 0, smoke: 1, bribe: 0, skin: "gray", owned: ["gray"], best: null, muted: false, runs: 0 },
  (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"); } catch { return {}; } })()
);
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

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
  { name: "Рынок", from: 0, sky: ["#e98b5a", "#f6d3a2"], ground: "#6b5a48", road: "#3d3b3e", walk: "#9a8670", bld: ["#a65a3a", "#c98a4b", "#7e6a55", "#b3433a", "#d6b17a"], win: "#ffe2a0", loot: 1, cop: 0 },
  { name: "Стройка", from: 800, sky: ["#7fa6c2", "#dfe7e8"], ground: "#7a6f5f", road: "#47453f", walk: "#a39a88", bld: ["#d9a62e", "#8d8a84", "#5e5a55", "#c7c1b5", "#e07b2f"], win: "#33363c", loot: 1.6, cop: 0.006 },
  { name: "Метро", from: 1800, sky: ["#14161b", "#3a3a3c"], ground: "#2a2b2e", road: "#38393d", walk: "#c9c3b2", bld: ["#c8c2b0", "#9fa8a3", "#b7ae95", "#7c8d86", "#d0c7ad"], win: "#fff1b8", loot: 2.4, cop: 0.012 },
  { name: "Крыши", from: 3000, sky: ["#2a3a66", "#f0886a"], ground: "#553f3f", road: "#4b4045", walk: "#8a6e66", bld: ["#5b4a5e", "#7a5163", "#3e3c55", "#8c6a5a", "#a0574d"], win: "#ffd27a", loot: 3.4, cop: 0.018 },
  { name: "Банковский квартал", from: 4500, sky: ["#0d1222", "#27324c"], ground: "#1d2230", road: "#2b2f3a", walk: "#4a5163", bld: ["#2d3545", "#3b4558", "#1f2633", "#4b5670", "#353d50"], win: "#ffcf5a", loot: 5, cop: 0.024 },
];
const districtIndex = (d) => { let i = 0; while (i + 1 < DISTRICTS.length && d >= DISTRICTS[i + 1].from) i++; return i; };
const districtAt = (d) => DISTRICTS[districtIndex(d)];

const LOOT = {
  coin: { v: 2, w: 1 },
  wallet: { v: 12, w: 1 },
  phone: { v: 28, w: 1 },
  gold: { v: 70, w: 2 },
};

const SKINS = [
  { id: "gray", name: "Серое худи", color: "#7d8088", price: 0 },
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
      if (r() < 0.12 + 0.1 * diff) {
        const roll = r();
        const t = roll < 0.55 ? "wallet" : roll < 0.87 ? "phone" : "gold";
        items.push({ t, lane: free, d: d + 1, y: 0 });
      }
    }
    d += 13 - diff * 4 + r() * 9;
  }
  // убираем монеты, которые попали внутрь препятствий
  const obstacles = items.filter((it) => it.len);
  return items.filter((it) => it.len || !obstacles.some((o) => o.lane === it.lane && it.d > o.d - 1 && it.d < o.d + o.len + 1 && !(o.t === "low" && it.y > 0)));
}

function chunk(ci) {
  let c = chunks.get(ci);
  if (!c) { c = genChunk(ci); chunks.set(ci, c); }
  return c;
}

// ───────── экран и проекция ─────────
let W = 0, H = 0, DPR = 1, F = 1, HY = 0, CH = 1, camX = 0;
const ZP = 5.5;
const FAR = 150;
let FOG = [0, 0, 0];

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  const base = Math.min(W * 0.95, H * 0.56);
  F = (base * ZP) / 7.6;
  HY = H * 0.3;
  CH = ((H * 0.83 - HY) * ZP) / F;
}
window.addEventListener("resize", resize);
resize();

function P(x, y, z) { const s = F / z; return [W / 2 + (x - camX) * s, HY + (CH - y) * s, s]; }

const rgbCache = new Map();
function rgb(h) {
  let v = rgbCache.get(h);
  if (!v) { const n = parseInt(h.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(h, v); }
  return v;
}
const fogT = (z) => Math.min(1, Math.max(0, (z - 20) / (FAR - 20))) ** 1.1 * 0.92;
function col(hex, z, dark = 0) {
  const A = rgb(hex), t = fogT(z), k = 1 - dark;
  const c = (i) => Math.min(255, A[i] * k) * (1 - t) + FOG[i] * t;
  return `rgb(${c(0) | 0},${c(1) | 0},${c(2) | 0})`;
}
function mixHex(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return [0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t);
}
const arrCss = (a) => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;

function quad(a, b, c, d, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
  ctx.closePath(); ctx.fill();
}

function box(x0, x1, y0, y1, z0, z1, front, opt = {}) {
  if (z1 <= 0.4) return null;
  if (z0 < 0.4) z0 = 0.4;
  const f00 = P(x0, y0, z0), f10 = P(x1, y0, z0), f11 = P(x1, y1, z0), f01 = P(x0, y1, z0);
  const b00 = P(x0, y0, z1), b10 = P(x1, y0, z1), b11 = P(x1, y1, z1), b01 = P(x0, y1, z1);
  const side = opt.side || front;
  if (x1 - camX < 0) quad(f10, b10, b11, f11, col(side, z0, 0.3));
  if (x0 - camX > 0) quad(f00, b00, b01, f01, col(side, z0, 0.3));
  if (y1 < CH) quad(f01, f11, b11, b01, col(opt.top || front, z0, -0.12));
  quad(f00, f10, f11, f01, col(front, z0));
  return { f00, f10, f11, f01 };
}

function ellipse(x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fill();
}

// ───────── звук ─────────
let actx = null;
function audio() {
  if (save.muted) return null;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state === "suspended") actx.resume();
  return actx;
}
function beep(freq, dur, type = "square", vol = 0.06, slide = 0, delay = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  coin: () => beep(1046, 0.06, "square", 0.035, 300),
  big: () => { beep(784, 0.08, "square", 0.05); beep(1175, 0.12, "square", 0.05, 0, 0.07); },
  hit: () => beep(140, 0.25, "sawtooth", 0.12, -80),
  jump: () => beep(420, 0.12, "triangle", 0.05, 260),
  slide: () => beep(300, 0.15, "triangle", 0.04, -150),
  drop: () => beep(500, 0.25, "triangle", 0.08, -350),
  stash: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.14, "square", 0.05, 0, i * 0.07)),
  caught: () => [392, 330, 262, 196].forEach((f, i) => beep(f, 0.2, "sawtooth", 0.07, 0, i * 0.13)),
  smoke: () => beep(200, 0.5, "sawtooth", 0.05, -150),
  siren: (hi) => beep(hi ? 880 : 680, 0.22, "triangle", 0.03),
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
  if (touch && !touch.done) {
    const now = performance.now();
    if (now - lastTap < 320) { act("drop"); lastTap = 0; } else lastTap = now;
  }
  touch = null;
});
canvas.addEventListener("pointercancel", () => { touch = null; });

window.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const k = e.key.toLowerCase();
  if (mode === "run") {
    if (k === "arrowleft" || k === "a" || k === "ф") act("left");
    else if (k === "arrowright" || k === "d" || k === "в") act("right");
    else if (k === "arrowup" || k === "w" || k === "ц") act("up");
    else if (k === "arrowdown" || k === "s" || k === "ы") act("down");
    else if (k === " " || k === "q" || k === "й") act("drop");
    else if (k === "e" || k === "у") act("smoke");
    else if (k === "escape" || k === "p" || k === "з") pause();
    else return;
    e.preventDefault();
  } else if (mode === "paused" && (k === "escape" || k === "p")) resume();
  else if ((mode === "menu" || mode === "over") && k === "enter") startRun();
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
function burstParticles(n, color, x, y, z, spread = 4) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y, z, color,
      vx: (Math.random() - 0.5) * spread, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.3) * spread,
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
  burstParticles(Math.min(24, 6 + n), "#ffc83d", r.x, 1.4, ZP - 0.5, 6);
  floatText(`Сбросил ${v}`, "#ff8a5a");
  sfx.drop();
}

function useSmoke() {
  if (save.smoke < 1) { toast("Шашек нет, купи в магазине", 1200); return; }
  save.smoke--; persist();
  run.gap = Math.min(45, run.gap + 20); run.smokeT = 1.6;
  for (let i = 0; i < 30; i++) particles.push({ x: run.x + (Math.random() - 0.5) * 6, y: 0.5 + Math.random(), z: ZP - 2 - Math.random() * 2, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vz: -2, life: 1.4, color: "#c9c9c9", smoke: true });
  floatText("Дым", "#dddddd");
  sfx.smoke();
}

function hit(it) {
  const r = run;
  it.hit = true;
  if (r.inv > 0) return;
  r.inv = 1; r.stumble = 0.6; shake = 0.35;
  r.gap -= it.t === "car" ? 22 : 13;
  sfx.hit();
  if (navigator.vibrate) navigator.vibrate(60);
  const msg = { car: "Врезался в машину", low: "Споткнулся", high: "Приложился лбом", narrow: "Мешок застрял" }[it.t];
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
  const cop = base * (0.95 + D.cop);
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
      const inLane = Math.abs(r.x - laneX(it.lane)) < 1.05;
      if (!inLane) continue;
      if (it.len) {
        if (r.dist + 0.3 < it.d || r.dist - 0.3 > it.d + it.len) continue;
        let clear = false;
        if (it.t === "low") clear = r.y > 0.7;
        else if (it.t === "high") clear = r.slide > 0;
        else if (it.t === "narrow") clear = fill < 0.5;
        if (!clear) hit(it);
      } else {
        if (Math.abs(it.d - r.dist) > 0.9) continue;
        if (it.y > 0.5 && r.y < it.y - 0.9) continue;
        it.taken = true;
        const L = LOOT[it.t];
        const v = Math.max(1, Math.round(L.v * D.loot));
        r.bagCount += L.w; r.bagValue += v;
        if (it.t === "coin") sfx.coin();
        else { sfx.big(); floatText(`+${v}`, "#ffd76a"); }
      }
    }
  }
  for (const k of chunks.keys()) if (k < c0 - 1) chunks.delete(k);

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

function bankBag() {
  const r = run;
  if (r.bagValue > 0) {
    r.bank += r.bagValue;
    floatText(`В тайник +${r.bagValue}`, "#4cc178");
    burstParticles(16, "#4cc178", r.x, 1.5, ZP + 1, 5);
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
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (!p.smoke) p.vy -= 14 * dt;
    if (p.y < 0) { p.y = 0; p.vy *= -0.3; }
  }
  particles = particles.filter((p) => p.life > 0 && p.z > 0.5);
  for (const f of floaters) { f.life -= dt * 0.8; f.y -= dt * 60; }
  floaters = floaters.filter((f) => f.life > 0);
}

// ───────── отрисовка ─────────
function drawScene(dist, player) {
  const di = districtIndex(dist);
  const D = DISTRICTS[di];
  const P0 = DISTRICTS[Math.max(0, di - 1)];
  const blend = di > 0 ? Math.min(1, (dist - D.from) / 80) : 1;
  const skyTop = mixHex(P0.sky[0], D.sky[0], blend);
  const skyBot = mixHex(P0.sky[1], D.sky[1], blend);
  FOG = skyBot;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 10 * shake, (Math.random() - 0.5) * 10 * shake);

  let g = ctx.createLinearGradient(0, 0, 0, HY);
  g.addColorStop(0, arrCss(skyTop)); g.addColorStop(1, arrCss(skyBot));
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, HY + 21);

  g = ctx.createLinearGradient(0, HY, 0, H);
  g.addColorStop(0, arrCss(skyBot)); g.addColorStop(0.35, D.ground); g.addColorStop(1, D.ground);
  ctx.fillStyle = g; ctx.fillRect(-20, HY, W + 40, H - HY + 20);

  const RH = LANE * 1.5 + 0.2, WALK = 2.6;
  const zn = 0.5;
  const road = ctx.createLinearGradient(0, HY, 0, H);
  road.addColorStop(0, arrCss(skyBot)); road.addColorStop(0.3, D.road); road.addColorStop(1, D.road);
  quad(P(-RH - WALK, 0, FAR), P(RH + WALK, 0, FAR), P(RH + WALK, 0, zn), P(-RH - WALK, 0, zn), (() => {
    const w = ctx.createLinearGradient(0, HY, 0, H);
    w.addColorStop(0, arrCss(skyBot)); w.addColorStop(0.3, D.walk); w.addColorStop(1, D.walk);
    return w;
  })());
  quad(P(-RH, 0, FAR), P(RH, 0, FAR), P(RH, 0, zn), P(-RH, 0, zn), road);

  // бордюры и разметка
  for (const side of [-1, 1]) {
    quad(P(side * RH, 0, FAR), P(side * (RH + 0.25), 0, FAR), P(side * (RH + 0.25), 0, zn), P(side * RH, 0, zn), "rgba(255,255,255,0.25)");
  }
  const dash0 = Math.floor(dist / 6) * 6;
  for (let i = 0; i < 26; i++) {
    const dd = dash0 + i * 6;
    const z0 = dd - dist + ZP, z1 = z0 + 2.6;
    if (z1 < zn || z0 > FAR) continue;
    for (const lx of [-LANE / 2, LANE / 2]) {
      quad(P(lx - 0.07, 0, Math.max(zn, z0)), P(lx + 0.07, 0, Math.max(zn, z0)), P(lx + 0.07, 0, z1), P(lx - 0.07, 0, z1), col("#e8e2d2", z0, 0.15));
    }
  }

  // список отрисовки
  const dl = [];
  const SLOT = 14;
  const j0 = Math.floor((dist - ZP - 14) / SLOT), j1 = Math.floor((dist + FAR) / SLOT);
  for (let j = j1; j >= j0; j--) {
    for (const side of [-1, 1]) {
      const h1 = ihash(j * 2 + (side > 0 ? 1 : 0) + 7919);
      const h2 = ihash(j * 7 + (side > 0 ? 3 : 0) + 104729);
      const gapM = 0.6 + h2 * 2.2;
      const d0 = j * SLOT, d1 = d0 + SLOT - gapM;
      const z0 = d0 - dist + ZP, z1 = d1 - dist + ZP;
      if (z1 < 0.5 || z0 > FAR) continue;
      const Db = districtAt(d0);
      dl.push({ z: z0, fn: () => drawBuilding(side, z0, z1, 5 + h1 * 19, Db, h2, j) });
    }
  }

  if (player) {
    const c0 = Math.floor((dist - 8) / CHUNK), c1 = Math.floor((dist + FAR) / CHUNK);
    for (let ci = Math.max(0, c0); ci <= c1; ci++) {
      for (const it of chunk(ci)) {
        if (it.taken) continue;
        const z = it.d - dist + ZP;
        if (z + (it.len || 0) < 0.6 || z > FAR) continue;
        dl.push({ z, fn: () => drawItem(it, z) });
      }
    }
    for (const gh of ghosts) {
      const i = Math.floor(player.t / SAMPLE);
      const a = gh.data;
      if (i + 1 >= a.d.length) continue;
      const f = player.t / SAMPLE - i;
      const gd = a.d[i] + (a.d[i + 1] - a.d[i]) * f;
      const gx = a.x[i] + (a.x[i + 1] - a.x[i]) * f;
      const z = gd - dist + ZP;
      if (z < 2 || z > 90) continue;
      const st = a.st[i];
      dl.push({ z, fn: () => drawGhost(gh, gx, st, z, player.t) });
    }
    for (const p of particles) dl.push({ z: p.z, fn: () => drawParticle(p) });
    dl.push({ z: ZP, fn: () => drawPlayer(player) });
    if (player.gap < 26) {
      const v = Math.max(0, Math.min(1, 1 - player.gap / 26));
      const cz = 4.25 + 1.0 * v;
      dl.push({ z: cz, fn: () => drawCop(player, cz, v) });
    }
  } else {
    dl.push({ z: ZP, fn: () => drawRunner(0, 0, ZP, { hoodie: skinColor(save.skin), phase: demoPhase, fill: 0.3 }) });
  }

  dl.sort((a, b) => b.z - a.z);
  for (const o of dl) o.fn();

  if (player) drawOverlays(player);
}

function drawBuilding(side, z0, z1, h, D, hv, j) {
  const xi = side * (LANE * 1.5 + 0.2 + 2.6 + 0.3);
  const xo = xi + side * 9;
  const c = D.bld[Math.floor(hv * D.bld.length * 0.999)];
  const x0 = Math.min(xi, xo), x1 = Math.max(xi, xo);
  box(x0, x1, 0, h, z0, z1, c, { side: c });
  if (z0 > 95) return;
  // окна на стороне, обращённой к дороге
  const zA = Math.max(0.6, z0);
  const rows = Math.floor((h - 1.5) / 3);
  const cols = Math.floor((z1 - z0) / 2.6);
  for (let rI = 0; rI < rows; rI++) {
    for (let cI = 0; cI < cols; cI++) {
      const wz0 = z0 + 0.8 + cI * 2.6, wz1 = wz0 + 1.3;
      if (wz0 < zA) continue;
      const wy0 = 1.6 + rI * 3, wy1 = wy0 + 1.5;
      const lit = ihash(j * 131 + rI * 17 + cI * 7 + (side > 0 ? 5 : 0)) > 0.45;
      quad(P(xi, wy0, wz0), P(xi, wy1, wz0), P(xi, wy1, wz1), P(xi, wy0, wz1), lit ? col(D.win, wz0, 0) : col(c, wz0, 0.45));
    }
  }
  // вывеска на первом этаже у некоторых домов
  if (hv > 0.55 && z1 - z0 > 6) {
    const sz0 = z0 + 1.5, sz1 = Math.min(z1 - 1, sz0 + 5);
    if (sz0 > 0.6) quad(P(xi, 3.4, sz0), P(xi, 4.2, sz0), P(xi, 4.2, sz1), P(xi, 3.4, sz1), col(hv > 0.8 ? "#2f6b4a" : "#7a2f2a", sz0));
  }
}

function drawItem(it, z) {
  const x = laneX(it.lane);
  if (it.t === "low") {
    const f = box(x - 1.0, x + 1.0, 0, 0.9, z, z + 0.35, "#e8e2d8", { top: "#c9c2b5" });
    if (f) {
      for (let k = 0; k < 5; k += 2) {
        const a = k / 5, b = (k + 1) / 5;
        const lx = (t) => f.f00[0] + (f.f10[0] - f.f00[0]) * t;
        quad([lx(a), f.f00[1]], [lx(b), f.f00[1]], [lx(b), f.f01[1]], [lx(a), f.f01[1]], col("#d23b2f", z));
      }
    }
  } else if (it.t === "high") {
    box(x - 1.1, x - 0.95, 0, 2.2, z, z + 0.15, "#5a5d66");
    box(x + 0.95, x + 1.1, 0, 2.2, z, z + 0.15, "#5a5d66");
    const f = box(x - 1.1, x + 1.1, 1.25, 2.05, z, z + 0.12, "#f0c02f");
    if (f) {
      for (let k = 0; k < 6; k += 2) {
        const a = k / 6, b = (k + 1) / 6;
        const lx = (t) => f.f00[0] + (f.f10[0] - f.f00[0]) * t;
        quad([lx(a), f.f00[1]], [lx(b), f.f00[1]], [lx(b), f.f01[1]], [lx(a), f.f01[1]], col("#24252a", z));
      }
    }
  } else if (it.t === "car") {
    const c = it.color || "#3a6ea5";
    const sh = P(x, 0, z), s = sh[2];
    ellipse(sh[0], sh[1], 1.15 * s, 0.18 * s, "rgba(0,0,0,0.25)");
    box(x - 1.0, x + 1.0, 0.25, 1.0, z, z + 4.2, c, { top: c });
    box(x - 0.82, x + 0.82, 1.0, 1.55, z + 1.0, z + 3.1, "#2a2f38", { top: c, side: "#2a2f38" });
    const a = P(x - 0.85, 0.6, z), b = P(x + 0.55, 0.6, z);
    const sz = 0.25 * a[2];
    ctx.fillStyle = col("#ff3b30", z);
    ctx.fillRect(a[0], a[1] - sz / 2, sz * 1.2, sz);
    ctx.fillRect(b[0], b[1] - sz / 2, sz * 1.2, sz);
    const pl = P(x - 0.3, 0.55, z);
    ctx.fillStyle = col("#f2f0e8", z);
    ctx.fillRect(pl[0], pl[1] - sz * 0.4, 0.6 * pl[2], sz * 0.8);
  } else if (it.t === "narrow") {
    box(x - 1.15, x - 0.45, 0, 2.0, z, z + 0.6, "#8a6a45", { top: "#a8875e" });
    box(x + 0.45, x + 1.15, 0, 2.0, z, z + 0.6, "#8a6a45", { top: "#a8875e" });
    const ok = run && fillOf(run) < 0.5;
    const f = box(x - 0.6, x + 0.6, 2.05, 2.6, z, z + 0.08, ok ? "#3f9e5a" : "#c8352e");
    if (f && f.f10[0] - f.f00[0] > 24) {
      ctx.fillStyle = col("#ffffff", z);
      ctx.font = `600 ${Math.round((f.f00[1] - f.f01[1]) * 0.6)}px Golos Text, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(ok ? "пролезешь" : "узко", (f.f00[0] + f.f10[0]) / 2, (f.f00[1] + f.f01[1]) / 2);
    }
  } else if (it.t === "stash") {
    const RH = LANE * 1.5 + 0.2;
    quad(P(-RH, 0.01, z - 0.6), P(RH, 0.01, z - 0.6), P(RH, 0.01, z + 0.6), P(-RH, 0.01, z + 0.6), "rgba(76,193,120,0.45)");
    box(-RH - 0.4, -RH, 0, 4.4, z, z + 0.4, "#3c3f46");
    box(RH, RH + 0.4, 0, 4.4, z, z + 0.4, "#3c3f46");
    const f = box(-RH, RH, 3.4, 4.4, z, z + 0.15, "#2f7d4d");
    if (f) {
      ctx.fillStyle = col("#f3eee6", z);
      ctx.font = `${Math.round((f.f00[1] - f.f01[1]) * 0.62)}px Russo One, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Тайник", (f.f00[0] + f.f10[0]) / 2, (f.f00[1] + f.f01[1]) / 2 + 1);
    }
  } else {
    drawLoot(it, x, z);
  }
}

function drawLoot(it, x, z) {
  const t = performance.now() / 1000;
  const y = 0.6 + (it.y || 0) + Math.sin(t * 3 + it.d) * 0.08;
  const sh = P(x, 0, z), p = P(x, y, z), s = p[2];
  ellipse(sh[0], sh[1], 0.28 * s, 0.07 * s, "rgba(0,0,0,0.22)");
  if (it.t === "coin") {
    const w = Math.abs(Math.cos(t * 4 + it.d)) * 0.3 + 0.04;
    ellipse(p[0], p[1], w * s, 0.3 * s, col("#d99a1a", z));
    ellipse(p[0], p[1], w * 0.75 * s, 0.24 * s, col("#ffcf3d", z));
  } else if (it.t === "wallet") {
    ctx.fillStyle = col("#6b3e22", z); ctx.fillRect(p[0] - 0.3 * s, p[1] - 0.2 * s, 0.6 * s, 0.4 * s);
    ctx.fillStyle = col("#8c5a34", z); ctx.fillRect(p[0] - 0.3 * s, p[1] - 0.2 * s, 0.6 * s, 0.14 * s);
    ctx.fillStyle = col("#4cc178", z); ctx.fillRect(p[0] - 0.22 * s, p[1] - 0.27 * s, 0.32 * s, 0.1 * s);
  } else if (it.t === "phone") {
    ctx.fillStyle = col("#1b1c20", z); ctx.fillRect(p[0] - 0.17 * s, p[1] - 0.3 * s, 0.34 * s, 0.6 * s);
    ctx.fillStyle = col("#5aa8ff", z); ctx.fillRect(p[0] - 0.13 * s, p[1] - 0.25 * s, 0.26 * s, 0.48 * s);
  } else if (it.t === "gold") {
    quad([p[0] - 0.36 * s, p[1] + 0.15 * s], [p[0] + 0.36 * s, p[1] + 0.15 * s], [p[0] + 0.24 * s, p[1] - 0.15 * s], [p[0] - 0.24 * s, p[1] - 0.15 * s], col("#f4c430", z));
    quad([p[0] - 0.24 * s, p[1] - 0.15 * s], [p[0] + 0.24 * s, p[1] - 0.15 * s], [p[0] + 0.16 * s, p[1] - 0.05 * s], [p[0] - 0.16 * s, p[1] - 0.05 * s], col("#fff0a0", z));
  }
}

function drawParticle(p) {
  const q = P(p.x, p.y, p.z), s = q[2];
  ctx.globalAlpha = Math.min(1, p.life * 1.5);
  if (p.smoke) ellipse(q[0], q[1], 0.6 * s * (2 - p.life), 0.5 * s * (2 - p.life), p.color);
  else ellipse(q[0], q[1], 0.1 * s, 0.1 * s, p.color);
  ctx.globalAlpha = 1;
}

function drawRunner(x, y, z, o) {
  const g = P(x, 0, z), p = P(x, y, z), s = p[2];
  const X = p[0], Y = p[1];
  const m = (v) => v * s;
  ctx.save();
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ellipse(g[0], g[1], m(0.45), m(0.12), "rgba(0,0,0,0.3)");
  const sw = Math.sin(o.phase || 0);
  const air = y > 0.05;
  const slide = o.slide;
  const hip = slide ? 0.3 : 0.88;
  const pants = o.pants || "#2b2e36";

  if (!slide) {
    const l1 = air ? 0.3 : Math.max(0, sw) * 0.3;
    const l2 = air ? 0.15 : Math.max(0, -sw) * 0.3;
    ctx.fillStyle = pants;
    ctx.fillRect(X - m(0.2), Y - m(hip), m(0.16), m(hip - l1));
    ctx.fillRect(X + m(0.04), Y - m(hip), m(0.16), m(hip - l2));
    ctx.fillStyle = "#111";
    ctx.fillRect(X - m(0.22), Y - m(l1 + 0.08), m(0.2), m(0.1));
    ctx.fillRect(X + m(0.02), Y - m(l2 + 0.08), m(0.2), m(0.1));
  } else {
    ctx.fillStyle = pants;
    ctx.fillRect(X - m(0.3), Y - m(0.22), m(0.6), m(0.2));
  }
  const top = slide ? 0.85 : 1.5;
  const tw = 0.56;
  ctx.fillStyle = o.hoodie;
  ctx.beginPath(); ctx.roundRect(X - m(tw / 2), Y - m(top), m(tw), m(top - hip + 0.05), m(0.1)); ctx.fill();
  // руки
  const arm = slide ? 0 : sw * 0.12;
  ctx.fillRect(X - m(tw / 2 + 0.11), Y - m(top - 0.08 + arm), m(0.12), m(0.48));
  ctx.fillRect(X + m(tw / 2 - 0.01), Y - m(top - 0.08 - arm), m(0.12), m(0.48));
  if (o.cop) {
    ctx.fillStyle = "#2a2018";
    ctx.beginPath(); ctx.arc(X, Y - m(top + 0.16), m(0.15), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b2a52";
    ctx.fillRect(X - m(0.19), Y - m(top + 0.36), m(0.38), m(0.16));
    ctx.fillStyle = "#11182f";
    ctx.fillRect(X - m(0.24), Y - m(top + 0.22), m(0.48), m(0.05));
  } else {
    ctx.fillStyle = "#3a2a20";
    ctx.beginPath(); ctx.arc(X, Y - m(top + 0.15), m(0.15), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d1e22";
    ctx.beginPath(); ctx.arc(X, Y - m(top + 0.18), m(0.155), Math.PI, 0); ctx.fill();
    ctx.fillRect(X - m(0.155), Y - m(top + 0.2), m(0.31), m(0.06));
  }
  // мешок
  if (o.fill != null && !o.cop) {
    const f = Math.min(o.fill, 1.6);
    const br = 0.2 + 0.42 * Math.pow(f, 0.8);
    const by = (slide ? 0.75 : 1.2) + br * 0.35;
    const bx = X + m(0.06);
    const cy = Y - m(by);
    ctx.fillStyle = "#a98450";
    ctx.beginPath(); ctx.ellipse(bx, cy, m(br * 1.05), m(br), 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#6f5430"; ctx.lineWidth = Math.max(1, m(0.04)); ctx.stroke();
    ctx.fillStyle = "#8b6a3c";
    ctx.beginPath();
    ctx.moveTo(bx - m(0.1), cy - m(br * 0.95)); ctx.lineTo(bx + m(0.1), cy - m(br * 0.95));
    ctx.lineTo(bx + m(0.16), cy - m(br + 0.16)); ctx.lineTo(bx - m(0.16), cy - m(br + 0.16));
    ctx.fill();
    ctx.fillStyle = "#e0b43a";
    ctx.beginPath(); ctx.arc(bx + m(br * 0.25), cy + m(br * 0.15), m(Math.max(0.07, br * 0.28)), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a98450";
    ctx.beginPath(); ctx.arc(bx + m(br * 0.25), cy + m(br * 0.15), m(Math.max(0.04, br * 0.17)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(r) {
  camX = r.x * 0.3;
  const blink = r.inv > 0 && Math.floor(r.inv * 12) % 2 === 0;
  drawRunner(r.x, r.y, ZP, {
    hoodie: skinColor(save.skin),
    phase: r.phase, slide: r.slide > 0, fill: fillOf(r),
    alpha: blink ? 0.45 : 1,
  });
}

function drawGhost(gh, x, st, z, t) {
  drawRunner(x, st === 1 ? 0.8 : 0, z, { hoodie: skinColor(gh.skin), pants: "#555", phase: t * 14, slide: st === 2, alpha: 0.38, fill: 0.3 });
  const p = P(x, 2.4, z);
  ctx.globalAlpha = 0.85;
  ctx.font = "600 12px Golos Text, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.fillStyle = "#000"; ctx.fillText(gh.nick, p[0] + 1, p[1] + 1);
  ctx.fillStyle = "#fff"; ctx.fillText(gh.nick, p[0], p[1]);
  ctx.globalAlpha = 1;
}

function drawCop(r, z, v) {
  const t = performance.now() / 1000;
  const cx = r.x + (r.x > 0.5 ? -1.25 : 1.25);
  drawRunner(cx, 0, z, { hoodie: "#24335e", pants: "#1a2444", phase: t * 16, cop: true });
  // мигалка над копом
  const p = P(cx, 2.3, z);
  const on = Math.floor(t * 6) % 2;
  ellipse(p[0], p[1], 5 + 4 * v, 5 + 4 * v, on ? "rgba(255,65,64,0.7)" : "rgba(63,116,255,0.7)");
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
  if (r.smokeT > 0) {
    ctx.fillStyle = `rgba(200,200,200,${Math.min(0.35, r.smokeT * 0.25)})`;
    ctx.fillRect(0, H * 0.7, W, H * 0.3);
  }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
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
const screens = ["menu", "shop", "board", "help", "pause", "over"];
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
}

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
    const tips = ["Свайпай влево и вправо", "Вверх прыжок, вниз подкат", "Неси мешок в тайник", "Двойной тап сбросит часть мешка"];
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
    if (mode === "over") $("#o-note").textContent = ok ? "Новый рекорд недели, он уже в общей таблице." : "Новый рекорд недели. Общая таблица сейчас недоступна, рекорд сохранён на телефоне.";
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
    note.textContent = "Общая таблица сейчас недоступна. Ниже твой рекорд с этого телефона.";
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
$("#mute-btn").addEventListener("click", () => { save.muted = !save.muted; persist(); refreshMenu(); });
document.querySelectorAll(".back-btn").forEach((b) => b.addEventListener("click", () => { refreshMenu(); show("menu"); }));
$("#pause-btn").addEventListener("click", pause);
$("#resume-btn").addEventListener("click", resume);
$("#quit-btn").addEventListener("click", () => { mode = "run"; run.lost += run.bagValue; endRun("Сдался"); });
$("#smoke-btn").addEventListener("click", () => act("smoke"));
$("#nick").addEventListener("change", cleanNick);

// ───────── цикл ─────────
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (mode === "run") {
    update(dt);
    if (mode === "run") updateHud(run);
    drawScene(run.dist, run);
  } else if (mode === "paused" || mode === "over") {
    if (mode === "over") updateEffects(dt);
    drawScene(run.dist, run);
  } else {
    demoDist += dt * 9; demoPhase += dt * 7; camX = 0;
    drawScene(demoDist, null);
  }
  requestAnimationFrame(frame);
}

refreshMenu();
show("menu");
requestAnimationFrame(frame);
loadBoard();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// для отладки из консоли
window.__hapuga = { save, get run() { return run; }, act, WEEK, chunk, CHUNK, fillOf };
