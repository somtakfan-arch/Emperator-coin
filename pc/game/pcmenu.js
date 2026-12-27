// Меню ПК-версии: главный экран поверх живого двора, пауза на Esc, настройки, геймпад.
// Старые кнопки меню остаются на странице и делают всю работу, здесь новый вид и новые возможности.
import { decide } from "./tune.js";
import { createServerMenu } from "./srvmenu.js";
const $ = (s) => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
export const DEF = { gfx: "high", res: 100, auto: true, fov: 52, sens: 100, invert: false, lock: true, helm: "norm", mood: "norm", vol: 80, fps: false, ui: 100, folk: 1 };
const RANK = ["low", "mid", "high", "ultra"], over = (a, b) => RANK.indexOf(a) > RANK.indexOf(b);

const KEYS = [["W A S D", "ходьба и руль"], ["Мышь", "куда смотришь, туда и вперёд"], ["Shift", "бег, за рулём закись, если стоит"], ["Пробел", "прыжок, в машине ручник"], ["B", "гудок"], ["C или колесо", "осмотреться на месте"], ["E", "действие"], ["ЛКМ", "выстрел, удар"], ["ПКМ", "прицел"], ["R", "перезарядка"], ["1 2 3 4", "оружие"], ["Q", "сменить оружие"], ["Tab", "сумка"], ["T", "телефон"], ["M", "карта"], ["X", "надеть или снять маску"], ["G", "жесты"], ["V", "вид от первого лица"], ["H", "аптечка в нокауте"], ["Y", "чат на сервере"], ["Esc", "пауза"], ["F11", "полный экран"]];
const PAD = [["Левый стик", "ходьба и руль"], ["Правый стик", "обзор"], ["Нажать левый стик", "бег"], ["A", "действие"], ["B", "прыжок, в машине ручник"], ["X", "перезарядка"], ["Y", "сменить оружие"], ["LT и RT", "прицел и выстрел, тормоз и газ"], ["LB", "сумка"], ["RB", "телефон"], ["Back", "карта"], ["Крестовина", "вещи с клавиш: вверх первая, вниз вторая"], ["Start", "пауза"]];

// первый запуск: смотрим, какая видеокарта, и ставим графику по ней. Дальше игрок решает сам
let cardName = "";
function guess() {
  let n = ""; try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); n = cardName = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; g.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* оставим среднюю */ }
  if (/SwiftShader|llvmpipe|Microsoft Basic/i.test(n)) return "low"; if (/RTX\s?(30[7-9]0|[45]0[6-9]0)|RX\s?(6[7-9]\d\d|7[7-9]\d\d|90\d\d)/i.test(n)) return "ultra";
  if (/Intel|UHD|Iris|Vega \d\b|Radeon\(TM\) Graphics|Radeon Graphics|GT\s?\d{3,4}M?\b|MX\s?\d{3}|GTX\s?([678]\d\d|950|960|1050)|RX\s?[45][56]0/i.test(n) && !/Arc/i.test(n)) return "mid"; return "high";
}
export function createPcMenu({ tuner, save, persist, city, setVolume, toMenu, beep, toast }) {
  const g0 = guess(); if (!save.pc) save.pc = { gfx: g0 }; window.pc?.note(`видеокарта: ${cardName}; графика по ней: ${g0}, стоит: ${save.pc.gfx}; экран ${screen.width}×${screen.height} x${devicePixelRatio}`);
  const S = (save.pc = Object.assign({}, DEF, save.pc)); document.body.classList.add("pc");
  // Графику игра опускает сама, если карта не тянет, но раньше назад не возвращала никогда. Один раз ставим ту, что по карте,
  // а дальше поднимаем со следующего запуска, если прошлый раз карта скучала
  let said = ""; const lift = (q) => { if (S.auto && !S.hand && over(q, S.gfx)) { S.gfx = q; S.folk = 1; said = `Поставил графику «${{ mid: "Средняя", high: "Высокая", ultra: "Ультра" }[q]}»: карта тянет. Поменять можно в настройках`; } };
  if (!S.up) { S.up = 1; lift(g0); } else if (S.next) lift(S.next); S.next = null; window.pc?.get?.().then((v) => { if (v?.version && S.ver !== v.version) { S.ver = v.version; S.bad = null; } });
  // Интерфейс свёрстан под экран высотой 1080: на экранах больше увеличиваем его целиком, иначе надписи мелкие
  let zk = window.pc?.zoom?.() || 1; const fit = () => { if (!window.pc?.zoom) return; const v = Math.round(Math.max(0.75, Math.min(3, Math.max(1, Math.min(2.6, (innerHeight * zk) / 1080)) * (S.ui / 100))) * 100) / 100; if (Math.abs(v - zk) > 0.015) { zk = v; window.pc.zoom(v); } }; addEventListener("resize", fit); fit();
  // ───────── главный экран ─────────
  const menu = $("#menu"), nav = el("nav", "pcm-nav"), item = (t, fn, cls = "") => { const b = el("button", "pcm-i " + cls, t); b.addEventListener("click", () => { beep(); fn(); }); b.addEventListener("pointerenter", () => mark(b)); return b; };
  const mark = (b) => { for (const x of b.parentElement.querySelectorAll(".pcm-i")) x.classList.toggle("sel", x === b); };
  const press = (id) => () => $(id).click();
  nav.append(item("В город", press("#city-btn"), "sel"), item("Серверы", () => srv.open()), item("Забег недели", press("#play-btn")), item("Магазин", press("#shop-btn")), item("Таблица недели", press("#board-btn")), item("Настройки", () => openSet()), item("Управление", () => openSet("keys")), item("Аккаунт", press("#acc-open-btn")), item("Код", press("#code-open-btn")));
  if (window.pc) nav.append(item("Выйти", () => window.pc.quit()));
  menu.querySelector(".panel").classList.add("pcm-side"); menu.append(nav);
  const note = el("p", "pcm-note"); menu.append(note);
  // загрузка города: полоса бежит на видеокарте и не замирает, даже когда игра занята
  const ld = el("div", "pcm-load"), ldT = el("b", "", "Загружаю город"), ldB = el("i"), ldK = el("i"); ldB.append(ldK); ld.append(ldT, ldB); ld.setAttribute("role", "status"); nav.after(ld); const go = nav.firstChild; let ldAt = performance.now();
  function setLoad(k, t) { if (k >= 1) { if (!ld.hidden) window.pc?.note(`город готов за ${((performance.now() - ldAt) / 1000).toFixed(1)} с`); ld.hidden = true; return; } if (ld.hidden) { ld.hidden = false; ldAt = performance.now(); } ldT.textContent = `${t} ${Math.round(k * 100)}%`; ldK.style.transform = `scaleX(${Math.max(0.03, k)})`; }
  const entering = (v) => { go.textContent = v ? "Уже захожу, ещё чуть-чуть" : "В город"; go.classList.toggle("busy", v); };

  // ───────── пауза ─────────
  const pause = el("section", "pcm-pause"); pause.hidden = true; const pn = el("nav", "pcm-nav"); pause.append(el("h2", "", "Пауза"), pn);
  pn.append(item("Дальше", () => resume(), "sel"), item("Серверы", () => srv.open()), item("Настройки", () => openSet()), item("Управление", () => openSet("keys")), item("В главное меню", () => { pause.hidden = true; city()?.setPause(false); toMenu(); })); if (window.pc) pn.append(item("Выйти из игры", () => window.pc.quit())); document.body.append(pause);
  let own = false;
  function openPause() { const c = city(); if (!c || !c.active || !pause.hidden || c.paused) return; own = true; c.setPause(true); pause.hidden = false; mark(pn.firstChild); document.exitPointerLock?.(); }
  function resume() { if (pause.hidden) return; pause.hidden = true; own = false; city()?.setPause(false); lock(); }

  // ───────── серверы ─────────
  const srv = createServerMenu({ S, persist, beep, city, play: press("#city-btn"), account: press("#acc-open-btn"), resume: () => resume() });

  // ───────── настройки ─────────
  const set = el("section", "pcs"); set.hidden = true; document.body.append(set); let tab = "gfx";
  const row = (name, ctl, hint) => { const r = el("div", "pcs-r"), l = el("div"); l.append(el("b", "", name)); if (hint) l.append(el("small", "", hint)); r.append(l, ctl); return r; };
  const choice = (opts, get, put) => { const b = el("div", "pcs-c"); const draw = () => { for (const x of b.children) x.classList.toggle("on", x.dataset.v === String(get())); }; for (const [v, t] of opts) { const q = el("button", "", t); q.dataset.v = v; q.addEventListener("click", () => { beep(); put(v); draw(); }); b.append(q); } draw(); return b; };
  const slide = (min, max, step, get, put, unit = "") => { const b = el("label", "pcs-s"), i = el("input"), o = el("output"); i.type = "range"; i.min = min; i.max = max; i.step = step; i.value = get(); const d = () => { o.textContent = i.value + unit; }; i.addEventListener("input", () => { put(+i.value); d(); }); d(); b.append(i, o); return b; };
  const yes = (get, put) => choice([["true", "Да"], ["false", "Нет"]], get, (v) => put(v === "true"));
  let win = { mode: "full", vsync: true };
  const put = (k) => (v) => { S[k] = v; apply(); };
  async function draw() {
    if (window.pc) win = await window.pc.get(); set.replaceChildren(); const box = el("div", "pcs-box"), head = el("div", "pcs-h"), body = el("div", "pcs-b");
    for (const [k, t] of [["gfx", "Картинка"], ["game", "Игра"], ["keys", "Управление"]]) { const b = el("button", "pcs-t" + (tab === k ? " on" : ""), t); b.addEventListener("click", () => { tab = k; beep(); draw(); }); head.append(b); }
    const x = el("button", "pcs-x", "Готово"); x.addEventListener("click", closeSet); head.append(x);
    if (tab === "gfx") {
      if (window.pc) body.append(row("Экран", choice([["full", "Весь экран"], ["window", "Окно"]], () => win.mode, (v) => { win.mode = v; window.pc.set({ mode: v }); })));
      body.append(row("Графика", choice([["low", "Низкая"], ["mid", "Средняя"], ["high", "Высокая"], ["ultra", "Ультра"]], () => S.gfx, (v) => { S.hand = true; S.next = null; S.folk = 1; put("gfx")(v); }), "Ультра для мощных видеокарт"), row("Держать плавность", yes(() => S.auto, put("auto")), "Если кадров мало, игра сама снижает чёткость"), row("Чёткость", slide(50, 100, 5, () => S.res, put("res"), "%")), row("Угол обзора", slide(45, 80, 1, () => S.fov, put("fov"), "°")));
      if (window.pc) body.append(row("Вертикальная синхронизация", yes(() => win.vsync, async (v) => { const r = await window.pc.set({ vsync: v }); if (r.restart) note2.textContent = "Заработает после перезапуска игры."; }))); body.append(row("Счётчик кадров", yes(() => S.fps, put("fps")))); if (window.pc) { const q = el("button", "pcs-log", "Показать"); q.addEventListener("click", () => window.pc.showLog()); body.append(row("Журнал ошибок", q, "Если игра барахлит, пришли этот файл")); }
    } else if (tab === "game") body.append(...(window.pc?.zoom ? [row("Размер надписей и карты", choice([["85", "Мелкий"], ["100", "Обычный"], ["115", "Крупный"], ["130", "Огромный"]], () => S.ui, (v) => put("ui")(+v)))] : []), row("Чувствительность мыши", slide(20, 250, 5, () => S.sens, put("sens"), "%")), row("Герой поворачивается за мышкой", yes(() => S.lock, put("lock")), "Нет: бежит лицом туда, куда жмёшь"), row("Перевернуть обзор", yes(() => S.invert, put("invert"))), row("Руль в тачке", choice([["soft", "Плавный"], ["norm", "Обычный"], ["sharp", "Резкий"]], () => S.helm, put("helm")), "Как быстро тачка слушается A и D"), row("Воры и гангстеры", choice([["calm", "Спокойные"], ["norm", "Обычные"], ["bold", "Дерзкие"]], () => S.mood, put("mood")), "Дерзкие чаще лезут к тебе, спокойные только друг к другу"), row("Громкость", slide(0, 100, 5, () => S.vol, put("vol"), "%")));
    else {
      const g = el("div", "pcs-k"), right = el("div"), B = city()?.binds, now = (k) => (B && /^[A-Z]$/.test(k) ? B.label(B.at(k.toLowerCase())) : k); for (const [n, L] of [["Клавиатура и мышь", KEYS], ["Геймпад", PAD]]) { const c = el("div"); c.append(el("h3", "", n)); for (const [k, t] of L) { const p = el("p"); p.append(el("kbd", "", now(k)), el("span", "", t)); c.append(p); } if (L === PAD) right.append(c); else g.append(c); }
      // вещи, которые игрок сам повесил на клавиши
      const c = el("div"), L = B?.list() || []; c.append(el("h3", "", "Вещи на клавишах")); for (const q of L) { const p = el("p"), x = el("button", "pcs-off", "Убрать"); x.setAttribute("aria-label", `Убрать клавишу: ${q.name}`); x.addEventListener("click", () => { B.set(null, q.id); beep(); draw(); }); p.append(el("kbd", "", q.label), el("span", "", q.name), x); c.append(p); }
      c.append(el("small", "", `${L.length ? "Добавить ещё" : "Пока пусто. Добавить"}: открой сумку, наведи мышку на вещь и нажми клавишу. Подойдут аптечка, бинт, броня, энергетики, маски и оружие.`)); right.prepend(c); g.append(right); body.append(g);
    }
    const note2 = el("p", "pcs-n"); box.append(head, body, note2); set.append(box);
  }
  // поставить графику на ступень ниже; false, если ниже некуда
  function lower() { const q = { ultra: "high", high: "mid", mid: "low" }[S.gfx]; if (!q) return false; S.bad = S.gfx; S.next = null; S.gfx = q; persist(); return true; }
  function openSet(t) { tab = t || "gfx"; set.hidden = false; draw(); }
  function closeSet() { set.hidden = true; persist(); }
  function apply() { persist(); setVolume(S.vol / 100); city()?.setOptions(S); fpsEl.hidden = !S.fps; fit(); }

  // ───────── кадры в секунду и разрешение под видеокарту ─────────
  const fpsEl = el("div", "pcm-fps"); fpsEl.hidden = true; document.body.append(fpsEl); let n = 0, t0 = performance.now(), last = t0, slow = 0, k = 1, noteN = 0, work = 0, wn = 0, heavy = 0, blind = 0, room = 0;
  const spent = (ms) => { work += ms; wn++; mine = ms; }; // сколько кадр занял у процессора
  // рывки: самые долгие кадры за последние полминуты. По ним в журнале видно, кто держал кадр: сама игра (и на каком деле) или видеокарта с Windows
  let mine = 0, jerks = [], jerkN = 0;
  function jerk(dt, c) { if (dt < 34 || document.hidden || !c?.active || c.busy || c.paused) return; jerkN++; jerks.push([dt, mine, c.doing?.() || ""]); if (jerks.length > 4) { jerks.sort((a, b) => b[0] - a[0]); jerks.length = 4; } }
  const jerkText = () => { const t = jerkN ? `, рывков ${jerkN}: ` + jerks.map(([d, m, w]) => `${Math.round(d)} мс (игра ${Math.round(m)}${w && m > 12 ? ", " + w : ""})`).join("; ") : ""; jerks = []; jerkN = 0; return t; };
  function frame(now) {
    n++; const dt = now - last; last = now; pad(Math.min(0.05, dt / 1000)); jerk(dt, city());
    if (now - t0 < 1000) return; const f = (n * 1000) / (now - t0); n = 0; t0 = now; if (S.fps) fpsEl.textContent = `${Math.round(f)} к/с${tuner?.ms ? `, карта ${tuner.ms.toFixed(1)} мс` : ""}`; const c = city(); if (said && c?.active) { toast?.(said, 4600); said = ""; } if (!c || document.hidden || !(c.active || c.menuOn)) return;
    const cpu = wn ? work / wn : 0; work = wn = 0; blind = tuner?.ok ? 0 : blind + 1;
    const easier = (q) => { if (S.gfx === "low" || !lower()) return; k = q; slow = heavy = -4; apply(); tuner?.reset(); toast?.("Поставил графику попроще, чтобы не дёргалось. Вернуть можно в настройках", 3600); };
    if (!S.auto) k = 1;
    else if (c.busy) slow = heavy = 0;
    else if (tuner?.ok) {
      // карта сама говорит, сколько занял кадр: одного-двух замеров хватает, чтобы попасть в чёткость с первого раза
      const g = decide(tuner.ms, k); if (g?.k) { k = Math.round(g.k * 20) / 20; tuner.reset(); slow = 0; } else if (g?.lower) { if (++slow >= 3) easier(0.85); } else slow = Math.min(slow + 1, 0);
      // карта успевает, а процессор нет: спасает не чёткость, а меньше людей и предметов
      if (!g && f < 48 && cpu > 15) { if (++heavy >= 5) { if (S.folk > 0.45) { S.folk = S.folk > 0.8 ? 0.7 : 0.4; heavy = -4; apply(); } else easier(k); } } else heavy = Math.min(heavy + 1, 0);
      // запас огромный: со следующего запуска графика на ступень выше. Прямо сейчас не меняем, шейдеры собирались бы посреди игры
      const up = RANK[RANK.indexOf(S.gfx) + 1]; if (up && up !== S.bad && !S.hand && !S.next && c.active) { room = k === 1 && tuner.ms < 14 * 0.42 && f > 55 && cpu < 9 ? room + 1 : Math.max(0, room - 2); if (room > 40) { S.next = up; persist(); } }
    } else if (!tuner?.has || blind > 4) {
      // таймера у карты нет: судим по кадрам
      if (f < 50 && f > 3) slow = Math.min(4, slow + 1); else if (f > 57) slow = Math.max(-12, slow - 1); if (slow >= 3 && k > 0.6) { k = Math.max(0.6, k - 0.1); slow = 0; } else if (slow >= 4) easier(1); else if (slow <= -12 && k < 1) { k = Math.min(1, k + 0.1); slow = 0; }
    }
    c.setScale(k * (S.res / 100)); if (window.pc && ++noteN % 30 === 5) window.pc.note(`кадров ${Math.round(f)}, карта ${tuner?.ms ? tuner.ms.toFixed(1) + " мс" : "?"}, процессор ${cpu.toFixed(1)} мс, графика ${S.gfx}, чёткость ${Math.round(k * S.res)}%, ${c.active ? "город" : "меню"}${jerkText()}`);
  }

  // ───────── мышь: в игре курсор спрятан, обзор без зажатой кнопки ─────────
  let esc = false; // игрок сам вышел из захвата: браузер отдаст мышь только после клика или клавиши
  const cursor = () => { const c = city(); return !c?.active || c.paused || !pause.hidden || !set.hidden || !srv.hidden || !!city()?.lan?.typing || !!document.querySelector(".screen:not([hidden])"); };
  function lock() { if (cursor() || document.pointerLockElement || !document.hasFocus() || !matchMedia("(pointer: fine)").matches) return; try { const p = $("#game").requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => { try { $("#game").requestPointerLock()?.catch?.(() => {}); } catch { /* нужен клик */ } }); } catch { /* нужен клик */ } }
  setInterval(() => { if (document.pointerLockElement) { if (cursor()) document.exitPointerLock(); } else if (!esc || navigator.userActivation?.isActive) lock(); }, 120);
  let had = false;
  document.addEventListener("pointerlockchange", () => { if (document.pointerLockElement) { had = true; esc = false; return; } if (!had) return; had = false; if (!cursor()) { esc = true; setTimeout(() => { if (!cursor() && !document.pointerLockElement) openPause(); }, 60); } });
  addEventListener("keydown", (e) => {
    if (!srv.hidden) { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); srv.hide(); } return; }
    if (e.key === "Escape" && set.hidden && !city()?.lan?.typing) { const b = [...document.querySelectorAll(".back-btn")].find((q) => q.offsetParent); if (b) { e.preventDefault(); e.stopImmediatePropagation(); b.click(); return; } } // магазин, рекорды, код, аккаунт: Esc возвращает в меню
    if (e.target instanceof HTMLInputElement && e.target.type !== "range") return; const k2 = e.key, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (!set.hidden) { if (k2 === "Escape") { stop(); closeSet(); } return; }
    const box = !pause.hidden ? pn : !menu.hidden ? nav : null;
    if (box) { const L = [...box.querySelectorAll(".pcm-i")], at = L.findIndex((b) => b.classList.contains("sel")); if (k2 === "ArrowDown" || k2 === "ArrowUp") { stop(); mark(L[(at + (k2 === "ArrowDown" ? 1 : -1) + L.length) % L.length]); beep(); } else if (k2 === "Enter" && !e.target.closest?.("input")) { stop(); L[at]?.click(); } else if (k2 === "Escape" && box === pn) { stop(); resume(); } return; }
    if (k2 === "Escape") { const c = city(); if (c?.active && !c.paused) { stop(); openPause(); } }
  }, true);

  // ───────── геймпад ─────────
  const was = {}; let axis = false;
  const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { key: code, bubbles: true }));
  function pad(dt) {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean), c = city(); if (!g) return; const B = (i) => (g.buttons[i]?.value || 0) > 0.4, edge = (i) => { const v = B(i), r = v && !was[i]; was["u" + i] = !v && was[i]; was[i] = v; return r; }, dz = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const E = {}; for (let i = 0; i < 17; i++) E[i] = edge(i); const menuOpen = !pause.hidden || !menu.hidden || !$("#dlg").hidden;
    if (menuOpen) { if (E[13] || E[12]) key(E[13] ? "ArrowDown" : "ArrowUp", true); if (E[0]) key("Enter", true); if (E[1] || E[9]) key("Escape", true); return; }
    if (!c?.active || c.paused) { if (E[1] || E[9]) key("Escape", true); return; }
    const x = dz(g.axes[0] || 0), y = dz(g.axes[1] || 0); if (x || y || axis) { c.padMove(x, y); axis = !!(x || y); } const rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0); if (rx || ry) c.padLook(rx * Math.abs(rx) * dt * 1000, ry * Math.abs(ry) * dt * 700);
    for (const [i, code] of [[0, "e"], [2, "r"], [3, "q"], [4, "Tab"], [5, "t"], [8, "m"]]) { if (E[i]) key(code, true); if (was["u" + i]) key(code, false); } for (const [i, n] of [[12, 0], [13, 1], [14, 2], [15, 3]]) if (E[i]) c.binds?.nth(n); if (E[1]) c.padJump?.(); if (E[10]) c.padRun(); if (E[9]) openPause(); c.padGun(B(7), B(6)); c.padDrive?.(g.buttons[7]?.value || 0, g.buttons[6]?.value || 0, B(1));
  }
  apply(); return { srv, setLoad, entering, lower, frame, spent, openPause, resume, openSet, apply, S, note: (t) => { note.textContent = t; }, get pauseOpen() { return !pause.hidden; } };
}
