// Экран города: компас, лента событий, метка цели с расстоянием, название района, слоты оружия, круговое меню жестов.
import { LIME } from "./mapview.js";
import { keyOf } from "./keys.js";

const R2D = 180 / Math.PI;
// Подписи обновляются каждый кадр, но почти всегда теми же словами, а браузер после каждой записи заново раскладывает и рисует экран.
// Поэтому пишем, только когда и правда что-то сменилось
const RAW = [["textContent", Node.prototype, String], ["hidden", HTMLElement.prototype, Boolean]].map(([k, p, to]) => [k, Object.getOwnPropertyDescriptor(p, k), to]);
export function calm(list) { for (const e of Object.values(list)) if (e instanceof HTMLElement) for (const [k, d, to] of RAW) Object.defineProperty(e, k, { configurable: true, get() { return d.get.call(this); }, set(v) { v = to(v ?? ""); if (d.get.call(this) !== v || (k === "textContent" && this.firstElementChild)) d.set.call(this, v); } }); return list; } // внутри картинка или кнопка без слов: текст тот же, а очистить надо
const NAMES = [[0, "С"], [45, "СВ"], [90, "В"], [135, "ЮВ"], [180, "Ю"], [225, "ЮЗ"], [270, "З"], [315, "СЗ"]];
// жесты: значок, подпись, поза
const EMOTES = [
  { id: "up", n: "Руки вверх", d: "M4 2.5a1.5 1.5 0 0 1 3 0V9l3 1.5h4L17 9V2.5a1.5 1.5 0 0 1 3 0V10l-4.5 3V22h-7v-9L4 10zM12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" },
  { id: "wave", n: "Помахать", d: "M11 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM7 11h6.5l3.3-3.2 1.5-5 2 .6-1.5 5.8L15 13v9H7z M20 2l2-1M21 5h2" },
  { id: "dance", n: "Станцевать", d: "M13 2a2.8 2.8 0 1 1 0 5.6A2.8 2.8 0 0 1 13 2zM9 8.5l7 .5 4 4-1.5 1.5-3.3-2.7-.7 3.2 3.5 2.5L16.5 23h-2.3l.8-4.6-4-2.4L8 22.5l-2-1L9.3 14l.5-2.8-2.8 1.3-1.5 3.3-1.9-.9 2-4.4z" },
  { id: "squat", n: "Присесть", d: "M11 4a2.8 2.8 0 1 1 0 5.6A2.8 2.8 0 0 1 11 4zM8 10.5h5l4.5 3.3v2.2h-5l3 3.5V22h-2.3l-5.7-4.5L5 22H2.5L6 15z" },
  { id: "point", n: "Показать", d: "M10 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 10.5h7L22 8.7v2.4l-8.5 2.4V22H6z" },
  { id: "whistle", n: "Свистнуть", d: "M2 9h12.5a6 6 0 1 1-5.7 7.8L2 15zm12.5 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM13 6.5V2h2v4.5zM17.5 7l2.5-4 1.7 1-2.5 4z" },
];

// жест: рука, танец, корточки. Одинаковый у героя и у ботов
export function gesture(h, id, t) {
  const u = Math.min(1, t * 5), s = Math.sin, L = 0, R = 1, A = h.arms, E = h.elbows;
  if (id === "up") { for (const i of [0, 1]) { A[i].rotation.set(2.75 * u, 0, (i ? 1 : -1) * 0.32 * u); E[i].rotation.x = 0.5 * u; } }
  else if (id === "wave") { A[R].rotation.set(2.7 * u, 0, 0.35 * u); E[R].rotation.x = 0.35; E[R].rotation.z = s(t * 11) * 0.45 * u; }
  else if (id === "point") { A[R].rotation.set(1.5 * u, 0, 0); E[R].rotation.x = 0.05; h.chest.rotation.y = 0.12 * u; }
  else if (id === "whistle") { A[R].rotation.set(1.25 * u, 0, -0.35 * u); E[R].rotation.x = 1.75 * u; h.head.rotation.x = -0.08; }
  else if (id === "squat") { h.inner.position.y = -0.5 * u; for (const i of [0, 1]) { h.legs[i].rotation.set(1.95 * u, 0, (i ? 1 : -1) * 0.22 * u); h.knees[i].rotation.x = -2.35 * u; h.feet[i].rotation.x = 0.4 * u; A[i].rotation.set(0.95 * u, 0, 0); E[i].rotation.x = 0.35 * u; } h.torso.rotation.x = -0.35 * u; h.head.rotation.x = 0.25 * u; }
  else if (id === "dance") { const b = t * 7.6; h.inner.position.y = -0.05 + Math.abs(s(b)) * 0.05; h.hips.rotation.y = s(b * 0.5) * 0.3; h.hips.rotation.z = s(b) * 0.08; h.chest.rotation.y = -s(b * 0.5) * 0.35; for (const i of [0, 1]) { const k = i ? 1 : -1; A[i].rotation.set(1.3 + s(b * 0.5 + i * 3.14) * 0.9, 0, k * (0.25 + 0.2 * s(b))); E[i].rotation.x = 1.3 + s(b + i * 1.6) * 0.4; h.legs[i].rotation.x = Math.max(0, s(b * 0.5 + i * 3.14)) * 0.55; h.knees[i].rotation.x = -Math.max(0, s(b * 0.5 + i * 3.14)) * 0.95 - 0.1; } h.head.rotation.x = s(b) * 0.1; }
}

export function createHud(X, o) {
  const { P, C, api, save, fmt, THREE } = X, $ = (s) => document.querySelector(s);
  const el = { comp: $("#c-comp"), feed: $("#c-feed"), goal: $("#c-goal"), goalT: $("#c-goal-t"), zone: $("#c-zone"), zoneT: $("#c-zone-t"), zoneS: $("#c-zone-s"), slots: $("#c-slots"), nick: $("#c-nick"), hpN: $("#c-hp-n"), bagF: $("#c-bag-f"), heat: $("#c-heat"), radial: $("#radial"), wheel: $("#radial-w"), emo: $("#c-emo-btn") }; calm(el);
  const cg = el.comp.getContext("2d");
  const icon = (d, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true"><path d="${d}" fill="currentColor" fill-rule="evenodd"/></svg>`;

  // ───────── компас ─────────
  let ck = "", tape = null, tk = "";
  document.fonts?.addEventListener?.("loadingdone", () => { tk = ck = ""; });
  // лента делений на весь круг рисуется один раз, дальше только едет
  function band(w, h, dpr, px) {
    const k = w + "|" + h + "|" + dpr; if (tk === k) return tape; tk = k; tape ||= document.createElement("canvas"); tape.width = Math.round(360 * px * dpr); tape.height = Math.round(h * dpr);
    const g = tape.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,0.75)"; g.shadowBlur = 3;
    for (let a = -10; a <= 370; a += 5) {
      const x = a * px, q = ((a % 360) + 360) % 360, nm = NAMES.find((n) => n[0] === q); g.globalAlpha = nm ? 1 : 0.8;
      if (nm) { g.font = `800 ${nm[1].length > 1 ? 16 : 20}px "Sofia Sans Extra Condensed", sans-serif`; g.fillStyle = "#fff"; g.fillText(nm[1], x, 12); }
      else if (q % 15 === 0) { g.font = '600 12px "Sofia Sans Extra Condensed", sans-serif'; g.fillStyle = "#dcdcdf"; g.fillText(q, x, 13); }
      g.fillStyle = "#fff"; g.fillRect(x - 0.75, 24, 1.5, nm ? 8 : q % 15 === 0 ? 6 : 3);
    }
    return tape;
  }
  let half = 0; // компас и карта в углу живут вдвое реже кадра: на глаз это не видно
  function compass(yaw) {
    if ((half ^= 1)) return;
    const head = ((-yaw * R2D) % 360 + 360) % 360, t = o.currentTarget(), tb = t ? ((Math.atan2(t.x - P.x, -(t.z - P.z)) * R2D) % 360 + 360) % 360 : -1;
    const dpr = Math.min(2, devicePixelRatio || 1), w = el.comp.clientWidth, h = el.comp.clientHeight; if (!w) return;
    const key = Math.round(head * 4) + "|" + tb.toFixed(0) + "|" + w; if (key === ck) return; ck = key;
    if (el.comp.width !== Math.round(w * dpr) || el.comp.height !== Math.round(h * dpr)) { el.comp.width = Math.round(w * dpr); el.comp.height = Math.round(h * dpr); }
    const g = cg, span = Math.max(100, Math.min(170, w / 2.7)), px = w / span, T = band(w, h, dpr, px), full = T.width / dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, w, h);
    const x0 = w / 2 - head * px; for (const x of [x0 - full, x0, x0 + full]) if (x < w && x + full > 0) { const a = Math.max(0, -x), b = Math.min(full, w - x); g.drawImage(T, a * dpr, 0, (b - a) * dpr, T.height, x + a, 0, b - a, h); }
    const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, "transparent"); f.addColorStop(0.2, "#000"); f.addColorStop(0.8, "#000"); f.addColorStop(1, "transparent"); g.globalCompositeOperation = "destination-in"; g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; // к краям тает
    if (tb >= 0) { let d = ((tb - head + 540) % 360) - 180; d = Math.max(-span / 2 + 3, Math.min(span / 2 - 3, d)); const x = w / 2 + d * px; g.fillStyle = "#ffd23f"; g.beginPath(); g.moveTo(x, 33); g.lineTo(x - 6, 24); g.lineTo(x + 6, 24); g.fill(); }
    g.fillStyle = LIME; g.beginPath(); g.moveTo(w / 2, 24); g.lineTo(w / 2 - 4, 33); g.lineTo(w / 2 + 4, 33); g.fill();
  }

  // ───────── лента событий ─────────
  let last = "", lastT = 0;
  function feed(text, kind = "") {
    if (!text || (text === last && performance.now() - lastT < 3000)) return; last = text; lastT = performance.now();
    const p = document.createElement("p"), t = document.createElement("time"); t.textContent = o.clock(); p.className = kind; p.append(t, " " + text);
    el.feed.append(p); while (el.feed.children.length > 5) el.feed.firstChild.remove();
    setTimeout(() => p.classList.add("old"), 9000); setTimeout(() => p.remove(), 10200);
  }
  // налик пришёл или ушёл — строкой в ленту, мелочь складывается
  let cash = C.cash, sum = 0, sumT = 0;
  function money(dt) { if (C.cash !== cash) { sum += C.cash - cash; cash = C.cash; sumT = 0.7; } if (sumT > 0 && (sumT -= dt) <= 0) { if (Math.abs(sum) >= 1) feed(sum > 0 ? `Ты получил ${fmt(sum)} налом` : `Ты отдал ${fmt(-sum)}`, sum > 0 ? "good" : "bad"); sum = 0; } }

  // ───────── название района крупно ─────────
  let zt = 0;
  let hold = 0;
  function zone(name, sub = "", keep = 0) { if (!keep && performance.now() < hold) return; if (keep) hold = performance.now() + keep; el.zoneT.textContent = name; el.zoneS.textContent = sub; el.zone.classList.remove("on"); void el.zone.offsetWidth; el.zone.classList.add("on"); clearTimeout(zt); zt = setTimeout(() => el.zone.classList.remove("on"), 3600); }

  // ───────── метка цели в кадре ─────────
  const v = new THREE.Vector3();
  function goal(cam) {
    const t = X.inside() ? null : o.currentTarget(); if (!t) { el.goal.hidden = true; return; }
    const d = Math.hypot(t.x - P.x, t.z - P.z), W = innerWidth, H = innerHeight; el.goal.hidden = d < 3; if (d < 3) return;
    v.set(t.x, 2.4 + Math.min(3, d * 0.01), t.z).applyMatrix4(cam.matrixWorldInverse); const back = v.z > -0.1; v.applyMatrix4(cam.projectionMatrix);
    let x = v.x * (back ? -1 : 1), y = v.y * (back ? -1 : 1); if (back) { y = -0.35; x = x >= 0 ? 2 : -2; }
    const mx = 1 - 76 / W, my0 = -1 + 340 / H, my1 = 1 - 230 / H; const edge = back || Math.abs(x) > mx; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(Math.min(my0, 0), Math.min(Math.max(my1, 0.05), y));
    el.goal.style.transform = `translate(${((x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-y * 0.5 + 0.5) * H).toFixed(1)}px)`; el.goal.classList.toggle("edge", edge);
    const s = d > 950 ? (d / 1000).toFixed(1).replace(".", ",") + " км" : Math.round(d) + " м"; if (el.goalT.textContent !== s) el.goalT.textContent = s;
  }

  // ───────── слоты оружия и сумка ─────────
  let sk = "";
  const cells = [0, 1, 2].map((i) => { const b = document.createElement("button"); b.className = "wslot"; b.addEventListener("click", () => { if (X.active() && !X.paused()) X.guns.select(X.guns.cur === i ? -1 : i); }); el.slots.insertBefore(b, el.slots.children[i]); return b; });
  function slots() {
    const cur = X.guns.cur, key = C.hands.map((h) => h?.id || "-").join() + cur + X.bag.used() + "/" + X.bag.size(); if (key === sk) return; sk = key;
    cells.forEach((b, i) => {
      const h = C.hands[i]; b.className = "wslot" + (cur === i ? " on" : "") + (h ? "" : " none"); b.setAttribute("aria-label", h ? `Слот ${i + 1}: ${o.nameOf(h.id)}` : `Слот ${i + 1} пустой`); b.replaceChildren();
      const n = document.createElement("small"); n.textContent = i + 1; b.append(n);
      if (h) { const im = document.createElement("img"); im.src = X.items.icon(h.id); im.alt = ""; b.append(im); } else b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>');
    });
    el.bagF.style.height = Math.round(X.bag.fill() * 100) + "%"; el.bagF.parentElement.classList.toggle("full", X.bag.fill() >= 1);
  }

  // ───────── круговое меню ─────────
  let emo = null, emoT = 0, opened = false;
  {
    const N = EMOTES.length, gap = 0.035, r0 = 58, r1 = 146; let svg = '<svg viewBox="-150 -150 300 300" aria-hidden="true">';
    EMOTES.forEach((e, i) => { const a0 = -Math.PI / 2 + ((i - 0.5) / N) * 6.2832 + gap, a1 = -Math.PI / 2 + ((i + 0.5) / N) * 6.2832 - gap, p = (r, a) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; svg += `<path class="rad-s" data-i="${i}" d="M${p(r0, a0 + 0.03)} L${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1 - 0.03)} A${r0} ${r0} 0 0 0 ${p(r0, a0 + 0.03)}z"/>`; });
    el.wheel.innerHTML = svg + "</svg>";
    EMOTES.forEach((e, i) => { const a = -Math.PI / 2 + (i / N) * 6.2832, b = document.createElement("button"); b.className = "rad-b"; b.style.left = 50 + Math.cos(a) * 34 + "%"; b.style.top = 50 + Math.sin(a) * 34 + "%"; b.innerHTML = icon(e.d, 30); b.append(e.n);
      b.addEventListener("pointerenter", () => mark(i)); b.addEventListener("focus", () => mark(i)); b.addEventListener("click", () => { radial(false); play(e.id); }); el.wheel.append(b); });
    const c = document.createElement("button"); c.className = "rad-c"; c.textContent = "Закрыть"; c.addEventListener("click", () => radial(false)); el.wheel.append(c);
  }
  function mark(i) { el.wheel.querySelectorAll(".rad-s").forEach((s, k) => s.classList.toggle("on", k === i)); }
  function radial(on) { if (on === opened) return; if (on && (!X.active() || X.paused() || P.car)) return; opened = on; el.radial.hidden = !on; mark(-1); X.pause(on); if (on) document.exitPointerLock?.(); else api.resetClock?.(); }
  el.emo.addEventListener("click", () => radial(true)); el.radial.addEventListener("click", (e) => { if (e.target === el.radial) radial(false); });
  addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.repeat) return; const k = keyOf(e);
    if (opened) { if (k === "escape" || k === "g" || k === "п") radial(false); else if (k >= "1" && k <= "6") { radial(false); play(EMOTES[+k - 1].id); } e.stopImmediatePropagation(); return; }
    if (!X.active() || X.paused()) return;
    const go = { g: () => radial(true), m: () => o.openMap(), tab: () => X.bag.open(), i: () => X.bag.open(), t: () => X.openPhone() }[k];
    // дальше нажатие не идёт: иначе карта и сумка этой же клавишей тут же закроются
    if (go) { e.preventDefault(); e.stopImmediatePropagation(); go(); }
  }, true);
  function play(id) {
    if (id === "whistle") { api.sfx.tone?.(1900, 0.16, "sine", 0.12, 500); setTimeout(() => api.sfx.tone?.(2300, 0.28, "sine", 0.12, -700), 170); o.whistle?.(); }
    emo = id; emoT = 0; X.guns.select(-1); P.handsUp = id === "up"; if (id === "up") api.toast("Стоишь с поднятыми руками. Менты стрелять не будут", 1800);
  }
  const stop = () => { emo = null; P.handsUp = false; };
  // поза жеста поверх обычной
  function pose(h, now, moving) {
    if (!emo) return; const id = emo; emoT += o.dt(); const t = emoT;
    if ((moving && id !== "up") || P.car || X.guns.armed() || (["wave", "point", "whistle"].includes(id) && t > 2.6) || (id === "dance" && t > 14)) { stop(); return; }
    gesture(h, id, t);
  }

  function update(dt, yaw, cam) {
    compass(yaw); money(dt); slots(); goal(cam);
    const nk = save.nick || "Хапуга"; if (el.nick.textContent !== nk) el.nick.textContent = nk; const hp = String(Math.ceil(C.hp)); if (el.hpN.textContent !== hp) el.hpN.textContent = hp;
    const h = X.heat() > 0.05; if (el.heat.hidden === h) el.heat.hidden = !h; const ls = h && X.hunt.lost(); if (ls !== el.lost) { el.lost = ls; el.heat.classList.toggle("lost", ls); } // ушёл из виду: звёзды мигают
  }
  return { update, feed, zone, radial, play, pose, stop, get emo() { return emo; }, get opened() { return opened; }, icon };
}
