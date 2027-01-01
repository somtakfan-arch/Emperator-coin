// Телефон: недвижимость, бизнесы, такси, шмотки, тачки, банк, связи, новости и настройки.
// Все действия с миром делает city.js, телефон только показывает и зовёт их через x.

import { WEAPONS, AMMO, GEAR, CATS } from "./items.js";
import { BRANDS, ITEM_BY_ID, SLOTS, TIERS, brandLine, styleScore } from "./fashion.js";
import { keyOf } from "./keys.js";

const ICONS = {
  estate: "M12 3 2 11h3v9h5v-6h4v6h5v-9h3z",
  biz: "M9 4h6a2 2 0 0 1 2 2v1h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3V6a2 2 0 0 1 2-2zm0 3h6V6H9z",
  taxi: "M7 4h10l1 3h1.5A1.5 1.5 0 0 1 21 8.5V16h-1.5a2.5 2.5 0 0 1-5 0h-5a2.5 2.5 0 0 1-5 0H3V8.5A1.5 1.5 0 0 1 4.5 7H6zm.7 3h8.6l-.5-1.5H8.2z",
  shop: "M12 3a3 3 0 0 1 3 3h-2a1 1 0 0 0-2 0c0 .6.4 1 1 1.4l9 6.1a1.5 1.5 0 0 1-.8 2.7H3.8a1.5 1.5 0 0 1-.8-2.7L11 8.3V7.6A3 3 0 0 1 12 3z",
  wardrobe: "M8 3 3 6l2 4 2-1v11h10V9l2 1 2-4-5-3a3 3 0 0 1-8 0z",
  cars: "M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11h.5A1.5 1.5 0 0 1 21 12.5V16h-1.5a2 2 0 0 1-4 0h-7a2 2 0 0 1-4 0H3v-3.5A1.5 1.5 0 0 1 4.5 11z",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zm0 2.2 6 2v11.6l-6-2z",
  addr: "M10.5 3a7.5 7.5 0 0 1 6 12l4.7 4.7-1.5 1.5-4.7-4.7A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z",
  bank: "M12 2 2 7v2h20V7zM4 11h3v7H4zm6.5 0h3v7h-3zM17 11h3v7h-3zM2 20h20v2H2z",
  story: "M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  contacts: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 8a8 8 0 0 1 16 0z",
  news: "M4 4h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zm3 3v3h7V7zm0 5v1.5h7V12zm0 3.5V17h7v-1.5zM18 8h2v10a1 1 0 0 1-2 0z",
  camera: "M9 4h6l1.5 2H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5zm3 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 5v-2l-2.2-.6-.6-1.4 1.1-2-1.4-1.4-2 1.1-1.4-.6L14 4h-2l-.6 2.2-1.4.6-2-1.1-1.4 1.4 1.1 2-.6 1.4L5 11v2l2.2.6.6 1.4-1.1 2 1.4 1.4 2-1.1 1.4.6L12 20h2l.6-2.2 1.4-.6 2 1.1 1.4-1.4-1.1-2 .6-1.4z",
  bag: "M9 6V5a3 3 0 0 1 6 0v1h3.2a1 1 0 0 1 1 .9l1.1 12a2 2 0 0 1-2 2.1H5.7a2 2 0 0 1-2-2.1l1.1-12a1 1 0 0 1 1-.9zm2 0h2V5a1 1 0 0 0-2 0z",
  tune: "M20.6 6.2l-3.4 3.4-2.8-.6-.6-2.8 3.4-3.4a5.6 5.6 0 0 0-7.2 7.3L3 17.1a2.7 2.7 0 0 0 3.8 3.8l7-7a5.6 5.6 0 0 0 6.8-7.7zM5 19.8a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8z",
  arms: "M2.5 7.2h17.8l1.2 1.4v2.6h-6.3l-.9 2.6h-3.9L8.6 19.5H4.4L6 12.4 2.5 10.8zM11 11.2l-.7 1.8h2.6l.6-1.8z",
  shadow: "M12 3a7 7 0 0 0-7 7v3.5L3.5 16v2h5v2.5h7V18h5v-2L19 13.5V10a7 7 0 0 0-7-7zm-3 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z",
  market: "M3 4h2.5l2.3 10.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L21 8H7M10 21a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm8 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  profile: "M4 20V10h3v10zm6.5 0V4h3v16zM17 20v-7h3v7z",
  work: "M8 6V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1h4a2 2 0 0 1 2 2v4H2V8a2 2 0 0 1 2-2zm2 0h4V5h-4zM2 14h8v2h4v-2h8v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z",
  own: "M3 21V9l9-6 9 6v12h-6v-7H9v7zm8-10h2V9h-2z",
  stocks: "M3 20h18v2H3zM4 17l5-6 4 3 6-8 1.6 1.2-7.2 9.6-4-3-3.8 4.5z",
  season: "M6 3h12v3a6 6 0 0 1-5 5.9V15h3v2H8v-2h3v-3.1A6 6 0 0 1 6 6zm-4 1h3v2a3 3 0 0 1-3-2zm17 0h3a3 3 0 0 1-3 2zM7 19h10v2H7z",
  afisha: "M4 5h16v4a2 2 0 0 0 0 4v6H4v-6a2 2 0 0 0 0-4zm6 3v2h4V8zm0 4v2h4v-2zm0 4v1h4v-1z",
  career: "M12 2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 16.8 6.1 20l1.3-6.5L2.5 8.9l6.6-.8z",
  heists: "M5 9h14l1 11H4zm3-2a4 4 0 0 1 8 0v2h-2V7a2 2 0 0 0-4 0v2H8zm2.5 6v3h3v-3z",
  online: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15 15 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.1 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.9 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.4a16 16 0 0 0 0 4zm.8 2h2.9c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zM8 8H5.1a8 8 0 0 1 4.3-3.6C8.8 5.5 8.3 6.7 8 8zm4 12c-.8-1.1-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.9-1.9 4zm2.3-6H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.9a8 8 0 0 1-4.3 3.6zm1.7-5.6a16 16 0 0 0 0-4h3.4a8 8 0 0 1 0 4z",
};
const APPS = [
  ["afisha", "Афиша", "#7b4dff"], ["work", "Работа", "#ff7a2f"], ["own", "Своё", "#9b3fd6"], ["stocks", "Биржа", "#1f9e6a"], ["season", "Сезон", "#d9a21b"], ["career", "Карьера", "#c9a227"], ["heists", "Дела", "#2f8f4a"], ["online", "Онлайн", "#ff3fa4"],
  ["estate", "Жильё", "#4cc178"], ["biz", "Бизнес", "#ffb23f"], ["taxi", "Такси", "#f2c230"], ["shop", "Шмотки", "#e8609a"],
  ["wardrobe", "Гардероб", "#b98cff"], ["cars", "Тачки", "#3f74ff"], ["map", "Карта", "#2a9d9a"], ["addr", "Адреса", "#1f7fd1"], ["bank", "Банк", "#2f8f4a"],
  ["story", "Задания", "#ff7a2f"], ["contacts", "Связи", "#5bc0be"], ["news", "Новости", "#c8352e"], ["camera", "Камера", "#6b6e78"],
  ["arms", "Арсенал", "#c8352e"], ["tune", "Тюнинг", "#2a6fd6"], ["shadow", "Тень", "#5b2a86"], ["market", "Маркет", "#d9a21b"], ["bag", "Сумка", "#8a6430"], ["profile", "Профиль", "#3f9e4a"], ["settings", "Настройки", "#4a4f6b"],
];
const svg = (d, size = 26) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${d}"/></svg>`;

export function createPhone(x) {
  const $ = (s) => document.querySelector(s);
  const root = $("#phone"), body = $("#ph-body"), head = $("#ph-head"), title = $("#ph-title"), timeEl = $("#ph-time"), moneyEl = $("#ph-money");
  const fmt = x.fmt;
  let app = null, stack = [];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, fn, opts = {}) => {
    const b = el("button", "ph-btn" + (opts.main ? " main" : "") + (opts.small ? " small" : ""), label);
    b.disabled = !!opts.disabled;
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
    return b;
  };
  const card = (t, sub, extra) => {
    const c = el("div", "ph-card");
    const tt = el("b", null, t);
    c.append(tt);
    if (sub) c.append(el("span", "ph-sub", sub));
    if (extra) c.append(extra);
    return c;
  };
  const row = (...items) => { const r = el("div", "ph-row"); r.append(...items.filter(Boolean)); return r; };
  const chips = (list, cur, onPick) => {
    const r = el("div", "ph-chips");
    for (const [id, label] of list) { const b = btn(label, () => onPick(id), { small: true }); if (id === cur) b.classList.add("on"); r.append(b); }
    return r;
  };
  const note = (text) => el("p", "ph-note", text);

  function status() {
    timeEl.textContent = x.clockText();
    moneyEl.textContent = `${fmt(x.C.cash)} налом · ${fmt(x.save.coins)} в сейфе`;
  }
  function open(to) {
    x.setPaused(true);
    root.hidden = false;
    stack = [];
    if (to) go(to); else home();
  }
  function close() {
    root.hidden = true;
    app = null;
    x.setPaused(false);
    x.api.resetClock();
  }
  function home() {
    app = null; stack = [];
    head.hidden = true;
    body.innerHTML = "";
    status();
    const grid = el("div", "ph-grid");
    for (const [id, name, color] of APPS) {
      const b = el("button", "ph-app");
      b.innerHTML = `<i style="background:${color}">${svg(ICONS[id])}</i><span>${name}</span>`;
      b.addEventListener("click", () => go(id));
      grid.append(b);
    }
    body.append(grid);
  }
  function go(id, arg, push = true) {
    if (push && app) stack.push([app.id, app.arg]);
    app = { id, arg };
    head.hidden = false;
    body.innerHTML = "";
    body.scrollTop = 0;
    status();
    VIEWS[id](arg);
  }
  const refresh = () => { const s = body.scrollTop; go(app.id, app.arg, false); body.scrollTop = s; };
  function back() { const prev = stack.pop(); if (prev) go(prev[0], prev[1], false); else home(); }
  $("#ph-back").addEventListener("click", back);
  $("#ph-close").addEventListener("click", close);
  $("#ph-home").addEventListener("click", home);
  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  // Esc и Backspace: на шаг назад, с главного экрана телефон убирается; T (чем и достал) убирает сразу
  window.addEventListener("keydown", (e) => {
    if (root.hidden) return; const k = keyOf(e), typing = e.target instanceof HTMLInputElement && e.target.type !== "range" || e.target instanceof HTMLTextAreaElement;
    if (typing && k !== "escape") return; const dlg = document.querySelector("#dlg"); if (dlg && !dlg.hidden) return;
    if (typing) { e.preventDefault(); e.stopImmediatePropagation(); e.target.blur(); return; }
    if (k === "escape" || k === "backspace") { e.preventDefault(); e.stopImmediatePropagation(); if (app) back(); else close(); } else if (k === "t" && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
  }, true);
  const leaveTo = (fn) => { close(); fn(); };

  const VIEWS = {

    // ───────── афиша: парад, концерт, кружки на улицах ─────────
    afisha() {
      title.textContent = "Афиша";
      const K = x.crowd;
      if (!K) { body.append(note("Афиша появится, когда зайдёшь в город.")); return; }
      body.append(note("Каждый день в Москве движ: днём парад на Тверской, вечером концерт. На улицах собираются кружки вокруг музыкантов, брейкеров и уличных боёв."));
      for (const a of K.afisha()) {
        const c = card(`${a.on ? "Идёт сейчас: " : ""}${a.name}`, `${a.where}. ${a.on ? "Беги, пока не кончилось." : `Начало в ${a.when}, через ${a.mins} мин.`} ${a.text}.`);
        c.append(row(btn("Метка", () => leaveTo(() => x.markXZ(a.x, a.z, a.name)), { small: true, main: a.on })));
        body.append(c);
      }
      const g = K.gathers;
      body.append(el("h4", "ph-h", "Рядом на улице"));
      if (!g.length) body.append(note("Сейчас рядом никто не собрался. В людных районах кружки появляются каждую минуту-другую."));
      for (const q of g) body.append(card(q.def.name, `${q.ppl.length} зрителей`, row(btn("Метка", () => leaveTo(() => x.markXZ(q.x, q.z, q.def.name)), { small: true }))));
      body.append(note("В толпе карманы щипать проще, а с розыском в плотной толпе копы теряют тебя быстрее."));
      const E = x.extras;
      if (E) {
        const m = E.matchInfo();
        body.append(el("h4", "ph-h", "Футбол"));
        if (!m.on) body.append(note("Матч через день. Сегодня футбола нет."));
        else {
          const c = card(`${m.home} против ${m.away}`, `Марш фанатов в 15:00 по Комсомольскому, матч в 17:00, итог в 19:00. ${m.open ? "Ставки открыты." : "Ставки закрыты."}`);
          if (m.open) {
            const amt = app.betAmt || 5000;
            c.append(chips([[1000, "1 000"], [5000, "5 000"], [20000, "20 000"], [50000, "50 000"]], amt, (v) => { app.betAmt = v; refresh(); }));
            c.append(row(
              btn(`Хозяева ×${m.odds.home}`, () => { if (E.betMatch("home", amt)) refresh(); }, { small: true }),
              btn(`Ничья ×${m.odds.draw}`, () => { if (E.betMatch("draw", amt)) refresh(); }, { small: true }),
              btn(`Гости ×${m.odds.away}`, () => { if (E.betMatch("away", amt)) refresh(); }, { small: true }),
            ));
          }
          for (const b of m.mine) c.append(el("span", "ph-sub", `Твоя ставка: ${fmt(b.amt)} на ${{ home: "хозяев", draw: "ничью", away: "гостей" }[b.pick]} ×${b.odds}`));
          c.append(row(btn("Метка на марш", () => leaveTo(() => x.markXZ(m.x, m.z, "Марш фанатов")), { small: true })));
          body.append(c);
        }
        if (E.star) body.append(card("Звезда у ЦУМа", "Сейчас у входа толпа фанатов и охрана. Можно сфоткать или вырвать сумку.", row(btn("Метка", () => leaveTo(() => x.markXZ(E.star.x, E.star.z, "Звезда у ЦУМа")), { small: true, main: true }))));
        else body.append(note("Каждый день в 14:30 к ЦУМу приезжает звезда."));
        if (E.ny) body.append(note("Новый год: ёлка и каток на Красной площади, в полночь салют. Осторожно с Дедами Морозами, половина из них щиплет карманы."));
      }
    },

    // ───────── работа: эвакуатор, еда, охрана, билеты, папарацци, стрим ─────────
    work() {
      title.textContent = "Работа";
      const E = x.extras;
      if (!E) { body.append(note("Работа появится в городе.")); return; }
      const j = E.job;
      if (j) body.append(card("Ты на смене", { tow: "Эвакуатор", food: "Курьер еды", guard: "Охрана концерта", tickets: "Перекуп билетов" }[j.kind] || "Работа", row(btn("Закончить смену", () => { E.endJob("Смена закончена"); refresh(); }, { main: true }))));
      const jobs = [
        ["Эвакуатор", "Грузишь неправильно припаркованные тачки и везёшь на штрафстоянку. 450 за машину, иногда в салоне что-то лежит.", () => E.startTow()],
        ["Курьер еды", "Самокат, кафе, адрес. Чем быстрее, тем больше чаевых.", () => E.startFood()],
        ["Охрана концерта", "Только во время концерта. Ловишь карманников в толпе: 350 за каждого, за всех премия.", () => E.startGuard()],
        ["Перекуп билетов", "10 билетов за 3 000 налом, у входа на концерт продаёшь по 900–1 800. Копы не любят.", () => E.buyTickets()],
      ];
      for (const [t, sub, fn] of jobs) body.append(card(t, sub, row(btn("Начать", () => leaveTo(fn), { main: true, disabled: !!j }))));
      body.append(el("h4", "ph-h", "Папарацци"));
      const ph = x.C.photos || [];
      const sum = ph.reduce((a, p) => a + E.photoPrice(p), 0);
      body.append(card(`Снимков: ${ph.length}`, ph.length ? `Жёлтая пресса даст ${fmt(sum)}. Свежие дороже, через 5 минут дешевеют.` : "Звёзды гуляют по Патрикам, Арбату, Сити, Тверской и Якиманке. Подойди и жми «Сфоткать».", row(btn("Продать снимки", () => { E.sellPhotos(); refresh(); }, { main: true, disabled: !ph.length }))));
      for (const c of E.celebs || []) body.append(card(`Рядом звезда: ${c.who.name}`, "Подойди поближе и жми «Сфоткать».", row(btn("Метка", () => leaveTo(() => x.markXZ(c.p.x, c.p.z, c.who.name)), { small: true }))));
      body.append(el("h4", "ph-h", "Стрим"));
      const st = E.stream;
      body.append(card(st ? `В эфире: ${fmt(Math.round(st.viewers))} зрителей` : "Стрим выключен", st ? `Задонатили ${fmt(Math.round(st.earned))}. Погони, гонки и концерты поднимают зрителей.` : "Зрители донатят за движ. Розыск на стриме растёт чуть быстрее.", row(st ? btn("Закончить стрим", () => { E.stopStream(); refresh(); }, { main: true }) : btn("Начать стрим", () => leaveTo(() => E.startStream()), { main: true }))));
    },

    // ───────── своё: клуб, бренд, хаты, аукцион, пацаны, районы ─────────
    own(tab = "club") {
      title.textContent = "Своё";
      const N = x.econ;
      if (!N) { body.append(note("Появится в городе.")); return; }
      body.append(chips([["club", "Клуб"], ["brand", "Бренд"], ["flips", "Хаты"], ["auc", "Аукцион"], ["boys", "Пацаны"], ["rep", "Районы"]], tab, (t) => go("own", t, false)));
      const C = x.C, lvl = x.life.level();
      if (tab === "club") {
        const c = C.club;
        if (!c.owned) body.append(card(N.CLUB.name, `Подвал в Китай-городе, ночью с 22 до 6 приносит деньги. ${fmt(N.CLUB.price)}, с ${N.CLUB.lvl} уровня. Купить можно у входа.`, row(btn("Метка", () => leaveTo(() => x.markXZ(N.CLUB.x, N.CLUB.z, N.CLUB.name)), { main: true }))));
        else {
          body.append(card("Твой клуб «Подвал»", `Диджей ${c.dj} из 5, слава ${c.fame}, фейсконтроль ${c.strict ? "жёсткий" : "мягкий"}. Ночью ${fmt(N.clubRate())} в минуту. ${N.nightNow() ? "Сейчас работает." : "Сейчас закрыто, откроется в 22:00."}`,
            row(btn(`Забрать ${fmt(c.till)}`, () => { C.cash += Math.floor(c.till); c.till = 0; x.api.persist(); refresh(); }, { main: true, disabled: c.till < 1 }), btn("Метка", () => leaveTo(() => x.markXZ(N.CLUB.x, N.CLUB.z, "Клуб")), { small: true }))));
          body.append(note("Диджея, фейсконтроль и вечеринки меняешь у входа в клуб."));
        }
        return;
      }
      if (tab === "brand") {
        const b = C.brand;
        if (!b) {
          const col = app.brandCol ?? N.BRAND_COLORS[0];
          const inp = el("input", "ph-search"); inp.placeholder = "Название бренда"; inp.value = app.brandName || "HAPUGA"; inp.maxLength = 16;
          inp.setAttribute("aria-label", "Название бренда");
          inp.addEventListener("keydown", (e) => e.stopPropagation());
          inp.addEventListener("input", () => { app.brandName = inp.value; });
          body.append(note(`Свой шоурум одежды. ${fmt(N.BRAND_PRICE)}, с 5 уровня. Чем больше продашь, тем чаще прохожие носят твой цвет.`), inp);
          const sw = el("div", "ph-chips");
          for (const cc of N.BRAND_COLORS) { const k = btn("", () => { app.brandCol = cc; refresh(); }, { small: true }); k.style.background = "#" + cc.toString(16).padStart(6, "0"); k.style.minWidth = "34px"; k.setAttribute("aria-label", "Цвет"); if (cc === col) k.classList.add("on"); sw.append(k); }
          body.append(sw, row(btn("Открыть бренд", () => { if (N.openBrand((app.brandName || "HAPUGA").trim().slice(0, 16), col)) refresh(); }, { main: true, disabled: lvl < 5 || x.money() < N.BRAND_PRICE })));
          return;
        }
        body.append(card(b.name, `Продано ${fmt(Math.floor(b.sold))} вещей, на складе ${fmt(Math.floor(b.stock))}. Носят ${Math.round(N.brandShare() * 100)}% прохожих.`,
          row(btn(`Забрать ${fmt(Math.floor(b.till))}`, () => { N.collectBrand(); refresh(); }, { main: true, disabled: b.till < 1 }), btn("Партия 250 шт. за 10 000", () => { if (N.batch()) refresh(); }, { small: true }))));
        body.append(note("Каждая вещь приносит 70. Продаётся само, даже когда тебя нет в игре."));
        return;
      }
      if (tab === "flips") {
        N.refreshFlips();
        const F = C.flips;
        body.append(note("Берёшь убитую хату, делаешь ремонт за 30% цены (6 минут) и продаёшь в 1,4–1,65 раза дороже. Без ремонта отдашь дешевле, чем купил."));
        if (F.own.length) body.append(el("h4", "ph-h", "Твои хаты"));
        for (const f of F.own) {
          const left = Math.max(0, Math.ceil((f.readyAt - Date.now()) / 60000));
          const c = card(f.name, `${x.districtName(f.did)} · куплена за ${fmt(f.price)} · ${f.reno === 2 ? "ремонт готов" : f.reno === 1 ? `ремонт ещё ${left} мин` : f.state}`);
          c.append(row(
            f.reno === 0 ? btn(`Ремонт ${fmt(Math.round(f.price * 0.3))}`, () => { if (N.renoFlip(f.id)) refresh(); }, { small: true }) : null,
            btn(`Продать ${fmt(N.flipValue(f))}`, () => { N.sellFlip(f.id); refresh(); }, { main: f.reno === 2, small: true, disabled: f.reno === 1 }),
          ));
          body.append(c);
        }
        body.append(el("h4", "ph-h", "Предложения"));
        for (const o of F.offers) body.append(card(o.name, `${x.districtName(o.did)} · ${o.state} · ${fmt(o.price)}`, row(btn("Купить", () => { if (N.buyFlip(o.id)) refresh(); }, { main: true, small: true, disabled: x.money() < o.price }))));
        body.append(note("Новые предложения каждые 20 минут. Деньги с продажи идут в сейф."));
        return;
      }
      if (tab === "auc") {
        N.refreshAuc();
        body.append(note("Конфискат полиции. Ставки растут на 6%. Если перебили в последние полминуты, торги продлеваются. Выигрыш оплачиваешь в конце, тачка встаёт в гараж."));
        for (const l of C.auc.lots) {
          const left = Math.max(0, Math.ceil((l.endAt - Date.now()) / 1000));
          const st = l.done ? (l.me ? "твоя" : "ушла другому") : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} до конца`;
          body.append(card(`${l.name} · ${fmt(l.bid)}`, `В салоне ${fmt(l.price)} · ${st}${l.me && !l.done ? " · ставка твоя" : ""}`,
            l.done ? null : row(btn(`Ставка ${fmt(Math.round(l.bid * 1.06 / 100) * 100)}`, () => { if (N.bidLot(l.id)) refresh(); }, { main: !l.me, small: true }))));
        }
        return;
      }
      if (tab === "boys") {
        const opts = x.DISTRICTS.filter((d) => d.id !== "rublevka").map((d) => [d.id, d.name]);
        body.append(note(`Пацан щиплет на районе и копит долю. ${fmt(N.BOY_PRICE)} за найм, с 4 уровня, до пяти человек. Иногда попадаются и сидят 10 минут. В богатых районах и там, где тебя уважают, денег больше.`));
        const total = C.boys.reduce((a, b) => a + Math.floor(b.bag), 0);
        if (C.boys.length) body.append(row(btn(`Собрать долю ${fmt(total)}`, () => { N.collectBoys(); refresh(); }, { main: true, disabled: total < 1 })));
        C.boys.forEach((b, i) => {
          const jail = b.jailUntil > Date.now();
          const c = card(b.name, `${x.districtName(b.did)} · ${jail ? `сидит ещё ${Math.ceil((b.jailUntil - Date.now()) / 60000)} мин` : `${fmt(Math.round(N.boyRate(b)))} в минуту`} · в кармане ${fmt(Math.floor(b.bag))}`);
          if (app.moveBoy === i) c.append(chips(opts, b.did, (d) => { N.moveBoy(i, d); app.moveBoy = null; refresh(); }));
          else c.append(row(btn("Другой район", () => { app.moveBoy = i; refresh(); }, { small: true }), btn("Выгнать", () => { N.fireBoy(i); refresh(); }, { small: true })));
          body.append(c);
        });
        if (C.boys.length < 5) body.append(row(btn(`Нанять на этот район: ${fmt(N.BOY_PRICE)}`, () => { if (N.hireBoy()) refresh(); }, { main: true, disabled: lvl < 4 || x.money() < N.BOY_PRICE })));
        return;
      }
      if (tab === "rep") {
        body.append(note("Делаешь дела на районе — местные начинают тебя бояться и сдавать. Помогаешь людям и работаешь честно — уважают. Свои реже звонят в 112 и платят больше."));
        for (const d of x.DISTRICTS) {
          const r = Math.round(N.repOf(d.id));
          const line = el("div", "ph-line"); line.append(el("span", null, d.name), el("b", null, `${r > 0 ? "+" : ""}${r}${N.repTag(d.id) ? " · " + N.repTag(d.id) : ""}`));
          body.append(line);
        }
      }
    },

    // ───────── биржа ─────────
    stocks() {
      title.textContent = "Биржа";
      const N = x.econ;
      if (!N) { body.append(note("Биржа откроется в городе.")); return; }
      const S = N.stocks;
      body.append(note(`Покупаешь из сейфа, комиссия 0,5%. Цены меняются каждые 10 секунд, а события в городе их двигают. В портфеле на ${fmt(Math.round(N.portfolio()))}.`));
      const n = app.lot || 10;
      body.append(chips([[1, "1"], [10, "10"], [100, "100"], [1000, "1000"]], n, (v) => { app.lot = v; refresh(); }));
      for (const T of N.TICKERS) {
        const p = S.p[T.id], h = S.h[T.id], first = h[0] || p, ch = (p / first - 1) * 100;
        const cv = el("canvas", "ph-car"); cv.width = 300; cv.height = 60;
        const g = cv.getContext("2d"), mn = Math.min(...h), mx = Math.max(...h);
        g.strokeStyle = ch >= 0 ? "#2fbf71" : "#e0473a"; g.lineWidth = 3; g.beginPath();
        h.forEach((v, i) => { const X0 = (i / Math.max(1, h.length - 1)) * 296 + 2, Y0 = 56 - ((v - mn) / Math.max(0.01, mx - mn)) * 52; i ? g.lineTo(X0, Y0) : g.moveTo(X0, Y0); });
        g.stroke();
        const own = S.own[T.id];
        const c = card(`${T.id} · ${T.name} · ${p.toFixed(2)}`, `${ch >= 0 ? "+" : ""}${ch.toFixed(1)}% · ${T.text}${own ? ` · у тебя ${own} шт., средняя ${S.avg[T.id].toFixed(2)}` : ""}`, cv);
        c.append(row(btn(`Купить ${n}`, () => { if (N.trade(T.id, n)) refresh(); }, { small: true, main: true, disabled: x.save.coins < p * n * 1.005 }), btn(`Продать ${Math.min(n, own)}`, () => { if (N.trade(T.id, -n)) refresh(); }, { small: true, disabled: !own })));
        body.append(c);
      }
    },

    // ───────── сезон ─────────
    season() {
      title.textContent = "Сезон";
      const N = x.econ;
      if (!N) { body.append(note("Появится в городе.")); return; }
      const lv = N.seasonLevel(), xp = x.C.season.xp;
      const c = card(`${N.seasonName()}: уровень ${lv} из ${N.SEASON_LVLS}`, lv >= N.SEASON_LVLS ? "Сезон закрыт полностью." : `До следующего ${fmt(N.SEASON_XP - (xp % N.SEASON_XP))} опыта. Каждый месяц новый сезон.`);
      const bar = el("div", "ph-speed"); bar.style.setProperty("--v", lv >= N.SEASON_LVLS ? 1 : (xp % N.SEASON_XP) / N.SEASON_XP); c.append(bar);
      body.append(c);
      for (let i = 1; i <= N.SEASON_LVLS; i++) {
        const r = N.seasonReward(i), got = x.C.season.claimed.includes(i);
        const line = el("div", "ph-line"); line.append(el("span", null, `${i}. ${r.text}`));
        if (got) line.append(el("b", null, "забрано"));
        else if (i <= lv) line.append(btn("Забрать", () => { if (N.claimSeason(i)) refresh(); }, { small: true, main: true }));
        else line.append(el("b", null, "—"));
        body.append(line);
      }
    },

    // ───────── карьера: уровень, навыки, задания дня, тайники ─────────
    career(tab = "lvl") {
      title.textContent = "Карьера";
      const L = x.life;
      body.append(chips([["lvl", "Уровень"], ["skills", "Навыки"], ["daily", "Задания дня"], ["spots", "Тайники"]], tab, (t) => go("career", t, false)));
      if (tab === "lvl") {
        const l = L.level();
        const c = card(`${l} уровень: ${L.rank()}`, l >= 10 ? `Опыт ${fmt(x.C.xp)}. Выше уже некуда.` : `Опыт ${fmt(x.C.xp)}. До «${L.rank(l + 1)}» ещё ${fmt(x.RANKS[l][0] - x.C.xp)}.`);
        const bar = el("div", "ph-speed"); bar.style.setProperty("--v", L.levelProgress()); c.append(bar);
        body.append(c);
        if (x.C.titles?.length) body.append(note("Титулы: " + x.C.titles.join(", ")));
        body.append(el("h4", "ph-h", "Что открывает уровень"));
        for (const u of L.UNLOCKS) { const r = el("div", "ph-line"); r.append(el("span", null, u.text), el("b", null, l >= u.lvl ? "есть" : `${u.lvl} ур.`)); body.append(r); }
        body.append(note("Быстрее всего растёшь на крупных налётах: ювелирка сразу поднимает до 4 уровня, банк до 5. Чем больше вынес, тем больше опыта. Ещё его дают карманы, угоны, задания, события на карте и гонки."));
        return;
      }
      if (tab === "skills") {
        for (const [k, S] of Object.entries(x.SKILLS)) {
          const lv = L.skillLvl(k), xp = x.C.skills[k], next = x.SKILL_XP[lv + 1];
          const c = card(`${S.name}: ${lv} из 9`, S.text + (next ? ` · до следующего ${fmt(next - xp)}` : " · максимум"));
          const bar = el("div", "ph-speed"); bar.style.setProperty("--v", lv / 9); c.append(bar);
          body.append(c);
        }
        body.append(note("Вождение растёт за рулём, взлом — на замках, драка — в драках, скрытность — на карманах и тихих делах."));
        return;
      }
      if (tab === "daily") {
        const d = L.daily;
        if (!d) { body.append(note("Задания появятся, когда зайдёшь в город.")); return; }
        body.append(card(`Серия: ${d.streak} ${d.streak === 1 ? "день" : d.streak < 5 ? "дня" : "дней"} подряд`, `Завтра за вход ${fmt(L.STREAK[Math.min(6, d.streak)])}, на седьмой день ${fmt(L.STREAK[6])}. Пропустишь день — серия с начала.`));
        for (const t of L.dailyList()) {
          const c = card(`${t.done ? "Готово: " : ""}${t.text}`, `${fmt(Math.min(t.have, t.n))} из ${fmt(t.n)} · награда ${fmt(t.pay)}`);
          const bar = el("div", "ph-speed"); bar.style.setProperty("--v", Math.min(1, t.have / t.n)); c.append(bar);
          body.append(c);
        }
        body.append(note(d.bonus ? "Все три закрыты, бонус 5 000 получен." : "Закроешь все три — ещё 5 000 в сейф."));
        return;
      }
      const found = x.C.found || {};
      const n = Object.keys(found).length;
      body.append(card(`Найдено ${n} из ${L.spots.length}`, "Тайники с наликом и стены под граффити у настоящих мест Москвы. Соберёшь всё — 100 000 и титул «Знаток Москвы»."));
      for (const sp of L.spots) {
        const got = found[sp.id];
        body.append(card(`${sp.kind === "stash" ? "Тайник" : "Граффити"}: ${sp.name}`, got ? "найдено" : `+${fmt(sp.cash)}`, got ? null : row(btn("Метка", () => leaveTo(() => x.markXZ(sp.x, sp.z, sp.name)), { small: true }))));
      }
    },

    // ───────── большие дела и гонки ─────────
    heists() {
      title.textContent = "Дела";
      const L = x.life, sel = L.heistSel();
      const run = L.run;
      if (run?.stage === "escape") body.append(card("Идёт отход", `В сумках ${fmt(run.loot)}. Оторвись от копов и довези до дома.`));
      body.append(note("Дело готовится так: разведка на месте, снаряжение, команда по желанию, потом идёшь сам. Добычу надо довезти до дома без хвоста."));
      for (const h of L.heists) {
        const st = L.HS(h.id), locked = L.level() < h.lvl, cd = st.cd > Date.now();
        const c = card(`${h.name}${sel?.id === h.id ? " · готовишь" : ""}`, `${h.tag}. Добыча ${fmt(h.loot[0])}–${fmt(h.loot[1])}.` + (locked ? ` Откроется на ${h.lvl} уровне.` : cd ? ` Следующий раз через ${Math.ceil((st.cd - Date.now()) / 60000)} мин.` : ""));
        if (!locked && !cd) {
          if (sel?.id !== h.id) c.append(row(btn("Готовить это дело", () => { L.selectHeist(h.id); refresh(); }, { main: true, small: true })));
          else {
            const lines = [
              ["Разведка", st.scout >= 1 ? "готова" : `${Math.round(st.scout * 100)}%`],
              ["Снаряжение", st.kit ? "есть" : fmt(h.kit)],
              ["Команде", `${Math.round(L.crewCut(st) * 100)}% добычи`],
            ];
            for (const [k, v] of lines) { const r = el("div", "ph-line"); r.append(el("span", null, k), el("b", null, v)); c.append(r); }
            c.append(row(
              btn(st.kit ? "Снаряжение куплено" : `Снаряжение ${fmt(h.kit)}`, () => { L.buyKit(h.id); refresh(); }, { small: true, disabled: st.kit || x.money() < h.kit }),
              btn("Поехать на место", () => leaveTo(() => x.markXZ(h.x, h.z, h.name)), { small: true }),
            ));
            c.append(chips([["quiet", "Тихо"], ["loud", "Громко"]], st.approach, (a) => { L.setApproach(h.id, a); refresh(); }));
            c.append(note(st.approach === "loud" ? "Громко: дрель вместо замков, быстро, но сразу 5 звёзд." : "Тихо: замки отмычкой, меньше розыска. Может сработать тревога."));
            for (const m of x.CREW) {
              const on = !!st.crew[m.id], lockedM = L.level() < m.lvl;
              c.append(row(btn(`${on ? "В команде: " : ""}${m.name}, ${Math.round(m.cut * 100)}%`, () => { L.hire(h.id, m.id, !on); refresh(); }, { small: true, main: on, disabled: !on && lockedM }), el("span", "ph-sub", lockedM ? `с ${m.lvl} уровня` : m.text)));
            }
          }
        }
        body.append(c);
      }
      body.append(el("h4", "ph-h", "Гонки"));
      body.append(note("Ночью гонки собираются сами, они будут на карте. Можно устроить и сейчас: нужна тачка и большая улица рядом."));
      body.append(row(btn("Устроить гонку тут", () => leaveTo(() => x.life.offerRace()), { main: true }), btn("Подпольная по Садовому", () => leaveTo(() => x.life.offerRace(false, true)), { small: true })));
      const ev = L.ev;
      if (ev) body.append(card(`Сейчас на карте: ${ev.title}`, "Красный столб света и красная точка на карте."));
    },

    // ───────── онлайн ─────────
    online(tab = "crew") {
      title.textContent = "Онлайн";
      const O = x.online;
      if (O.status !== "on") {
        body.append(card(O.status === "connecting" ? "Подключаюсь…" : "Онлайн выключен", O.status === "fail" ? (O.failWhy === "Error: нужен вход" ? "Онлайн работает только с аккаунтом. Выйди в меню и нажми «Войти». Без аккаунта всё остальное работает." : "Сервер не пустил. Попробуй позже, остальное работает.") : "Подожди пару секунд и открой ещё раз."));
        return;
      }
      body.append(chips([["crew", "Банда"], ["turf", "Районы"], ["top", "Богачи"], ["near", "Рядом"]], tab, (t) => go("online", t, false)));
      if (tab === "crew") {
        const c = O.crew;
        if (!c) {
          body.append(note("Банда игроков держит районы: с каждого бизнеса в своём районе ей идёт 10%, а свои бизнесы там приносят на 10% больше. Районы берут делами: налёты, угоны, драки, события, гонки."));
          const name = el("input", "ph-search"); name.placeholder = "Название банды"; name.maxLength = 24;
          const tag = el("input", "ph-search"); tag.placeholder = "Тег, 2–4 буквы"; tag.maxLength = 4;
          for (const i of [name, tag]) i.addEventListener("keydown", (e) => e.stopPropagation());
          const msg = note("");
          body.append(el("h4", "ph-h", "Собрать свою"), name, tag, row(btn("Собрать за 25 000", async () => { const err = await O.createCrew(name.value, tag.value); if (err) msg.textContent = err; else refresh(); }, { main: true, disabled: x.life.level() < 4 })), x.life.level() < 4 ? note("С 4 уровня.") : msg);
          const code = el("input", "ph-search"); code.placeholder = "Код банды, 6 знаков"; code.maxLength = 6;
          code.addEventListener("keydown", (e) => e.stopPropagation());
          const msg2 = note("");
          body.append(el("h4", "ph-h", "Вступить по коду"), code, row(btn("Вступить", async () => { const err = await O.joinCrew(code.value); if (err) msg2.textContent = err; else refresh(); })), msg2);
          return;
        }
        const ids = Object.entries(c.members || {});
        body.append(card(`${c.name} [${c.tag}]`, `Код для друзей: ${c.id} · в банде ${ids.length} из 12 · общак ${fmt(c.bank || 0)}`));
        for (const [uid, nk] of ids) { const r = el("div", "ph-line"); r.append(el("span", null, nk), el("b", null, uid === c.owner ? "главный" : uid === O.uid ? "ты" : "")); body.append(r); }
        const msg = note("");
        body.append(row(
          c.owner === O.uid ? btn("Раздать общак поровну", async () => { const err = await O.shareBank(); msg.textContent = err || "Раздал. Каждый заберёт долю при входе."; }, { main: true, disabled: !(c.bank > 0) }) : null,
          btn("Выйти из банды", async () => { await O.leaveCrew(); refresh(); }),
        ), msg);
        body.append(el("h4", "ph-h", "Рация"));
        const rmsg = note("");
        body.append(row(btn(O.recording ? "Отправить голосовое" : "Записать голосовое", async () => { const err = await O.radioRec(); rmsg.textContent = err; setTimeout(refresh, 300); }, { main: true })));
        const t = el("input", "ph-search"); t.placeholder = "Написать своим"; t.maxLength = 140; t.setAttribute("aria-label", "Сообщение банде");
        t.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") send(); });
        const send = async () => { const err = await O.radioSend(t.value); rmsg.textContent = err; if (!err) { t.value = ""; setTimeout(refresh, 300); } };
        body.append(t, row(btn("Отправить", send, { small: true })), rmsg);
        for (const m of [...O.radio].reverse()) {
          const r = el("div", "ph-line");
          r.append(el("span", null, `${m.nick}: ${m.audio ? "голосовое" : m.text}`));
          if (m.audio) r.append(btn("Слушать", () => O.radioPlay(m), { small: true })); else r.append(el("b", null, new Date(m.at).toTimeString().slice(0, 5)));
          body.append(r);
        }
        if (!O.radio.length) body.append(note("Тут пока тихо. Голосовые доходят всем из банды, кто сейчас в игре."));
        return;
      }
      if (tab === "turf") {
        body.append(note("Район держит банда с самым большим весом в нём. Вес растёт от дел, которые её люди делают в этом районе."));
        for (const d of x.DISTRICTS) {
          const c = O.controller(d.id);
          const r = el("div", "ph-line");
          r.append(el("span", null, d.name), el("b", null, c ? `[${c.tag}] ${fmt(c.points)}` : "ничей"));
          body.append(r);
        }
        return;
      }
      if (tab === "near") {
        const l = O.players();
        if (!l.length) body.append(note("Рядом никого. Игроков видно в паре километров вокруг."));
        for (const p of l) { const r = el("div", "ph-line"); r.append(el("span", null, (p.tag ? `[${p.tag}] ` : "") + p.nick), el("b", null, `${p.lvl || 1} ур. · ${p.car ? "за рулём" : "пешком"}`)); body.append(r); }
        return;
      }
      body.append(note(`Неделя ${O.weekId()}. Топ-10 в понедельник получат приз: первый 300 000, второй 200 000, третий 150 000, остальные по 75 000, и титул.`));
      const list = el("div", "ph-list"); list.append(note("Загружаю…"));
      body.append(list);
      O.topWeek().then((top) => {
        list.innerHTML = "";
        if (!top?.length) { list.append(note("Пока пусто. Состояние отправляется раз в пару минут.")); return; }
        top.forEach((p, i) => { const r = el("div", "ph-line"); r.append(el("span", null, `${i + 1}. ${p.tag ? `[${p.tag}] ` : ""}${p.nick}${p.id === O.uid ? " (ты)" : ""}`), el("b", null, fmt(p.worth))); list.append(r); });
      }).catch(() => { list.innerHTML = ""; list.append(note("Не загрузилось.")); });
    },
    // ───────── жильё ─────────
    estate(tab = "mine") {
      title.textContent = "Жильё";
      body.append(chips([["mine", "Мои"], ["buy", "Купить"]], tab, (t) => go("estate", t, false)));
      const homeL = x.homeLevel();
      if (tab === "mine") {
        body.append(card(`Дом: ${homeL.name}`, `Сейф ${fmt(x.save.coins)} из ${fmt(x.safeCap())}`, row(btn("Поехать домой", () => leaveTo(() => x.goTo(x.homeMarker, "домой"))))));
        const mine = x.HOUSES.filter((h) => x.C.houses[h.id]);
        if (!mine.length) body.append(note("Своих домов пока нет. Загляни во вкладку «Купить»: дома есть на Рублёвке, Остоженке, в Замоскворечье, Хамовниках, на Патриках и Пресне."));
        if (mine.length > 1) {
          const total = mine.reduce((a, h) => a + x.rent(h), 0);
          body.append(row(btn(`Собрать аренду со всех: ${fmt(total)}`, () => { for (const h of mine) x.collectRent(h); refresh(); }, { main: true, disabled: total < 1 })));
        }
        for (const h of mine) {
          const r = x.rent(h);
          body.append(card(h.name, `${x.districtName(h.district)} · аренда ${fmt(h.rate)} в минуту · сейф +${fmt(h.safe)}`, row(
            btn(`Забрать ${fmt(r)}`, () => { x.collectRent(h); refresh(); }, { main: true, disabled: r < 1 }),
            btn("Поехать", () => leaveTo(() => x.goTo(x.markerOf(h.id), h.name))),
            btn(`Продать за ${fmt(h.price * 0.7)}`, () => { x.sellHouse(h); refresh(); }),
          )));
        }
        return;
      }
      const ds = [...new Set(x.HOUSES.map((h) => h.district))];
      const filter = app.filter || "all";
      body.append(chips([["all", "Все"], ...ds.map((d) => [d, x.districtName(d).split(" ")[0]])], filter, (d) => { app.filter = d; refresh(); }));
      const list = x.HOUSES.filter((h) => !x.C.houses[h.id] && (filter === "all" || h.district === filter)).sort((a, b) => a.price - b.price);
      for (const h of list) {
        const floors = Math.max(1, Math.round((h.h || 7) / 3.2));
        const desc = [x.districtName(h.district), h.addr && !h.name.includes(h.addr) ? h.addr : "", `${floors} эт.`, h.big ? "особняк" : "дом", `аренда ${fmt(h.rate)}/мин`].filter(Boolean).join(" · ");
        const owner = x.online.ownerOf("house", h.id), need = x.life.houseLevel(h);
        body.append(card(`${h.name} · ${fmt(h.price)}`, desc + (owner ? ` · владелец ${owner.nick}` : ""), row(
          btn(owner ? "Занят игроком" : x.life.level() < need ? `С ${need} уровня` : "Купить", () => { if (x.buyHouse(h)) refresh(); }, { main: true, disabled: !!owner || x.life.level() < need || x.money() < h.price }),
          btn("Посмотреть", () => leaveTo(() => x.goTo(x.markerOf(h.id), h.name))),
        )));
      }
    },
    // ───────── бизнес ─────────
    biz(tab = "mine") {
      title.textContent = "Бизнес";
      body.append(chips([["mine", "Мои"], ["buy", "Продаются"]], tab, (t) => go("biz", t, false)));
      if (tab === "mine") {
        const mine = x.ALLBIZ.filter((b) => x.C.biz[b.id]);
        if (!mine.length) { body.append(note("Своих точек нет. Купи первую во вкладке «Продаются» или отожми у банды на месте.")); return; }
        const total = mine.reduce((a, b) => a + x.register(b), 0);
        body.append(note("Удалённо выручку забирает инкассатор, он берёт 10%. Приедешь сам, заберёшь всё."));
        body.append(row(btn(`Инкассация всех касс: ${fmt(total * 0.9)}`, () => { for (const b of mine) x.collectBiz(b, 0.9); refresh(); }, { main: true, disabled: total < 1 })));
        for (const b of mine) {
          const st = x.C.biz[b.id], reg = x.register(b);
          const up = Math.round(b.price * 0.6 * st.lvl);
          if (st.issue) {
            const I = x.life.ISSUES[st.issue.kind];
            const r = row(...x.life.issueOptions(b, true).map((o) => btn(o.label, () => { o.fn?.(); refresh(); }, { small: true, main: o.main, disabled: o.disabled })), btn("Поехать", () => leaveTo(() => x.goTo(x.markerOf(b.id), b.name)), { small: true }));
            body.append(card(`${b.name}: ${I.name}`, I.text, r));
            continue;
          }
          body.append(card(b.name, `${x.districtName(b.district || "taganka")} · уровень ${st.lvl} · охрана ${st.guard}/3 · ${fmt(x.bizRate(b, st))}/мин`, row(
            btn(`Забрать ${fmt(reg * 0.9)}`, () => { x.collectBiz(b, 0.9); refresh(); }, { disabled: reg < 1 }),
            btn(`Расширить ${fmt(up)}`, () => { x.upgradeBiz(b); refresh(); }, { disabled: st.lvl >= 5 || x.money() < up }),
            btn("Поехать", () => leaveTo(() => x.goTo(x.markerOf(b.id), b.name))),
          )));
        }
        return;
      }
      const list = x.ALLBIZ.filter((b) => !x.C.biz[b.id] && !x.foreign(b) && !x.online.ownerOf("biz", b.id)).sort((a, b) => a.price - b.price);
      body.append(note("Тут то, что продаётся честно. Точки банд и олигарха отжимают только на месте."));
      for (const b of list) body.append(card(`${b.name} · ${fmt(b.price)}`, `${x.districtName(b.district || "taganka")} · ${fmt(b.rate)}/мин, касса до ${fmt(b.cap)}`, row(
        btn("Купить", () => { if (x.buyBiz(b)) refresh(); }, { main: true, disabled: x.money() < b.price }),
        btn("Поехать", () => leaveTo(() => x.goTo(x.markerOf(b.id), b.name))),
      )));
    },
    // ───────── такси ─────────
    taxi() {
      title.textContent = "Такси";
      const why = x.taxiBlocked();
      if (why) { body.append(note(why)); return; }
      body.append(note("Водитель подъедет за пару секунд. Цена зависит от расстояния."));
      const dest = [];
      const tg = x.currentTarget();
      if (tg) dest.push(["Цель на карте", tg.x, tg.z]);
      dest.push(["Домой", x.homeMarker.x, x.homeMarker.z]);
      const ab = btn("Найти адрес и поехать туда", () => go("addr"), { main: true });
      ab.classList.add("ph-wide");
      body.append(ab);
      for (const h of x.HOUSES.filter((h) => x.C.houses[h.id])) { const m = x.markerOf(h.id); dest.push([h.name, m.x, m.z]); }
      for (const b of x.ALLBIZ.filter((b) => x.C.biz[b.id])) { const m = x.markerOf(b.id); dest.push([b.name, m.x, m.z]); }
      for (const m of x.markers.filter((m) => m.kind === "metro")) dest.push([x.districtName(m.ref.district), m.x, m.z]);
      for (const [name, tx, tz] of dest) {
        const price = x.taxiPrice(tx, tz);
        const b = btn(`${name} · ${fmt(price)}`, () => leaveTo(() => x.taxiRide(tx, tz, name, price)), { disabled: x.money() < price });
        b.classList.add("wide");
        body.append(b);
      }
    },
    // ───────── шмотки ─────────
    shop(arg) {
      if (arg != null && arg !== "") return brandPage(arg);
      title.textContent = "Шмотки";
      const fit = btn("Собрать образ в примерочной", () => { close?.(); x.openFitting("shop"); }, { main: true });
      fit.classList.add("ph-wide");
      body.append(fit);
      const tier = app.tier ?? -1;
      const q = el("input", "ph-search");
      q.placeholder = "Найти бренд";
      q.value = app.q || "";
      q.addEventListener("input", () => { app.q = q.value; drawList(); });
      body.append(q, chips([[-1, "Все"], ...TIERS.map((t, k) => [k, t])], tier, (t) => { app.tier = t; refresh(); }));
      const box = el("div", "ph-list");
      body.append(box);
      function drawList() {
        box.innerHTML = "";
        const s = (app.q || "").toLowerCase();
        for (const b of BRANDS) {
          if (tier >= 0 && b.tier !== tier) continue;
          if (s && !b.name.toLowerCase().includes(s)) continue;
          const min = Math.min(...b.items.map((i) => i.price));
          const owned = b.items.filter((i) => x.C.wardrobe.owned.includes(i.id)).length;
          const c = card(b.name, `${brandLine(b)}, ${b.items.length} вещей от ${fmt(min)}${owned ? ` · у тебя ${owned}` : ""}`);
          c.classList.add("tap", "ph-brand"); c.prepend(x.brands.logo(b.id));
          c.addEventListener("click", () => go("shop", b.id));
          box.append(c);
        }
      }
      drawList();
    },
    wardrobe() {
      title.textContent = "Гардероб";
      const W = x.C.wardrobe;
      const sc = styleScore(W.wear);
      body.append(card(`Стиль ${sc} из 100`, `С каждой единицей стиля уличные заработки растут: сейчас +${Math.round(sc / 2)}% к сторис, флаерам, парковке, такси и часам. Переоделся при розыске, и копы теряют приметы (раз в 3 минуты).`));
      for (const [slot, name] of SLOTS) {
        const cur = ITEM_BY_ID.get(W.wear[slot]);
        const own = W.owned.map((id) => ITEM_BY_ID.get(id)).filter((i) => i && i.slot === slot);
        const box = card(`${name}: ${cur ? cur.name : "своё"}`, cur ? BRANDS[cur.brand].name : own.length ? "выбери, что надеть" : "купи в «Шмотках»");
        const r = el("div", "ph-swatches");
        for (const it of own) {
          const b = el("button", "ph-sw" + (W.wear[slot] === it.id ? " on" : ""));
          b.classList.add("pic"); b.append(x.wearPic(it), x.brands.logo(it.brand));
          b.title = `${BRANDS[it.brand].name}: ${it.name}`;
          b.setAttribute("aria-label", b.title);
          b.addEventListener("click", () => { x.wear(it.id); refresh(); });
          r.append(b);
        }
        if (cur) r.append(btn("Снять", () => { x.unwear(slot); refresh(); }, { small: true }));
        if (own.length || cur) box.append(r);
        body.append(box);
      }
    },
    // ───────── тачки ─────────
    cars(tab = "shop") {
      title.textContent = "Тачки";
      body.append(chips([["shop", "Автосалон"], ["garage", `Гараж (${x.C.garage.length})`]], tab, (t) => go("cars", t, false)));
      body.append(note("Полиция разгоняется до 14,5. Всё, что быстрее, от неё уходит. Купленную тачку пригонят к тебе."));
      const E = x.extras;
      if (E) {
        const has = x.C.bikes?.includes("moto");
        const c = card(`Мотоцикл · ${has ? "твой" : fmt(E.BIKE.moto.price)}`, `скорость ${E.BIKE.moto.speed} · проезжает сквозь пробки · со ${E.BIKE.moto.lvl} уровня`);
        c.append(row(has ? btn("Подать сюда", () => leaveTo(() => E.rideBike("moto")), { main: true }) : btn("Купить", () => { if (E.buyMoto()) refresh(); }, { main: true, disabled: x.life.level() < E.BIKE.moto.lvl || x.money() < E.BIKE.moto.price }),
          btn("Самокат за 30", () => leaveTo(() => E.rideBike("scooter")), { small: true })));
        body.append(c);
      }
      const list = tab === "garage" ? x.RIDES.filter((r) => x.C.garage.includes(r.id)) : x.RIDES;
      for (const r of list) {
        const own = x.C.garage.includes(r.id);
        const cv = el("img", "ph-car"); cv.alt = "";
        x.carPic(cv, r, x.rideColor(r));
        const c = card(`${r.name} · ${own ? "твоя" : fmt(r.price)}`, `скорость ${r.speed} · ${own ? `понты ${x.swag(r.id)}` : r.tag}`, cv);
        const bar = el("div", "ph-speed"); bar.style.setProperty("--v", Math.min(1, r.speed / 36)); c.append(bar);
        if (own) c.append(row(
          btn(x.C.ride === r.id ? "Ездишь на ней" : "Выбрать", () => { x.C.ride = r.id; x.api.persist(); refresh(); }, { disabled: x.C.ride === r.id }),
          btn("Подать сюда", () => leaveTo(() => { x.C.ride = r.id; x.callCar(); })),
          btn("Стайлинг", () => leaveTo(() => x.openSalon("style", r.id))), btn("Тюнинг", () => leaveTo(() => x.openSalon("tune", r.id))),
        ));
        else { const need = x.life.carLevel(r.price); c.append(row(btn(x.life.level() < need ? `С ${need} уровня` : "Купить", () => { if (x.buyCar(r)) refresh(); }, { main: true, disabled: x.life.level() < need || x.money() < r.price }))); }
        body.append(c);
      }
    },
    map() { leaveTo(() => x.openBigMap(true)); },
    // ───────── поиск адреса: метка или такси прямо к дому ─────────
    addr(q = "") {
      title.textContent = "Адреса";
      const here = x.addrHere();
      if (here) body.append(note(`Ты сейчас у дома: ${here}`));
      const inp = el("input", "ph-search");
      inp.type = "search"; inp.placeholder = "Улица и дом, например Тверская 7"; inp.value = q;
      inp.setAttribute("aria-label", "Улица и номер дома");
      inp.addEventListener("keydown", (e) => e.stopPropagation());
      const list = el("div", "ph-list");
      const draw = () => {
        list.innerHTML = "";
        app.arg = inp.value;
        const v = inp.value.trim();
        if (v.length < 2) { list.append(note("Напиши хотя бы пару букв улицы. Номер дома можно добавить в конце.")); return; }
        const found = x.searchAddr(v);
        if (!found.length) { list.append(note("Такого адреса в игре нет. Карта покрывает центр Москвы в пределах ТТК и чуть дальше, плюс Рублёвку.")); return; }
        for (const a of found) {
          const sp = x.addrSpot(a), price = x.taxiPrice(sp.x, sp.z), why = x.taxiBlocked();
          const name = `${a.street}, ${a.house}`;
          list.append(card(name, null, row(
            btn("Метка", () => leaveTo(() => x.setWaypoint(a)), { small: true }),
            btn(why ? "Такси нельзя" : `Такси ${fmt(price)}`, () => leaveTo(() => x.taxiRide(sp.x, sp.z, name, price)), { small: true, main: true, disabled: !!why || x.money() < price }),
          )));
        }
      };
      let t = 0;
      inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(draw, 180); });
      body.append(inp);
      if (x.waypoint) body.append(row(btn(`Убрать метку: ${x.waypoint.name}`, () => { x.clearWaypoint(); refresh(); }, { small: true })));
      body.append(list);
      draw();
      setTimeout(() => inp.focus(), 50);
    },
    bag() { leaveTo(() => x.openInventory()); },
    camera() { leaveTo(() => x.photoMode()); },
    // ───────── банк ─────────
    bank() {
      title.textContent = "Банк";
      const C = x.C, cap = x.safeCap();
      const room = Math.max(0, cap - x.save.coins);
      const income = x.ALLBIZ.reduce((a, b) => a + (C.biz[b.id] ? x.bizRate(b, C.biz[b.id]) : 0), 0) + x.HOUSES.reduce((a, h) => a + (C.houses[h.id] ? h.rate : 0), 0);
      body.append(card(`Всего ${fmt(x.money())}`, `Налом ${fmt(C.cash)} · в сейфе ${fmt(x.save.coins)} из ${fmt(cap)} · пассивный доход ${fmt(income)} в минуту`));
      body.append(note(`Налик можно потерять: его отбирают копы и банды. Класть можно только нал, который пролежал у тебя 3 минуты. Отсюда комиссия 3%, в банкомате её нет. ${x.atm.note()}`));
      const put = Math.min(x.atm.clean(), Math.floor(room / 0.97)), bm = x.atm.nearest();
      body.append(row(btn(`Положить в сейф ${fmt(put * 0.97)}`, () => { x.bank(put, 0.03, "в сейф"); refresh(); }, { main: true, disabled: put < 1 })));
      body.append(row(
        btn("Снять 1 000", () => { x.bank(-1000, 0, "из сейфа"); refresh(); }, { disabled: x.save.coins < 1000 }),
        btn("Снять 10 000", () => { x.bank(-10000, 0, "из сейфа"); refresh(); }, { disabled: x.save.coins < 10000 }),
      ));
      body.append(row(
        btn("Показать банкомат", () => leaveTo(() => x.markXZ(bm.x, bm.z, "Банкомат")), { disabled: !bm }),
        btn("Перевести игроку", () => leaveTo(() => x.atm.send(() => {})), { disabled: !x.lanOn() || x.save.coins < 1 }),
      ));
      const log = (C.bankLog || []).slice(-12).reverse();
      if (log.length) { body.append(el("h4", "ph-h", "Операции")); for (const l of log) body.append(el("div", "ph-line", l)); }
    },
    // ───────── задания и переписка ─────────
    story() {
      title.textContent = "Задания";
      if (x.isFree()) {
        body.append(card("Ты играешь без сюжета", "Взял деньги сразу. Сюжет «Флешка» можно начать в любой момент: задания платят как обычно, но премий за главы не будет."));
        body.append(row(btn("Начать сюжет", () => leaveTo(() => x.startStoryLater()), { main: true })));
        return;
      }
      const m = x.mission();
      const n = x.STORY.length, q = Math.min(x.C.quest, n);
      body.append(card(m ? m.title : "Сюжет пройден", m ? m.hint : "Флешка у Орловой, Князь за решёткой. Москва твоя."));
      const bar = el("div", "ph-speed"); bar.style.setProperty("--v", q / n); body.append(bar);
      body.append(note(`Пройдено ${q} из ${n}`));
      body.append(el("h4", "ph-h", "Переписка"));
      const msgs = [];
      for (let k = 0; k < q; k++) { const s = x.STORY[k]; if (s.msg) msgs.push(s.msg); if (s.talk) msgs.push(s.talk); }
      if (!msgs.length) body.append(note("Пока тихо."));
      for (const [who, text] of msgs.slice(-14).reverse()) { const b = el("div", "ph-msg"); b.append(el("b", null, who), el("span", null, text)); body.append(b); }
    },
    // ───────── связи ─────────
    contacts() {
      title.textContent = "Связи";
      const heat = x.heat();
      const lawyer = Math.round(400 * Math.max(1, heat));
      body.append(card("Лиса", "Хакерша. Подскажет, что делать дальше.", row(btn("Спросить", () => { const m = x.mission(); x.api.toast(m ? `Лиса: ${m.hint}` : "Лиса: всё сделали, отдыхай", 3200); }))));
      body.append(card("Адвокат Гольдман", heat >= 0.5 ? `Снимет одну звезду розыска за ${fmt(lawyer)}` : "Розыска нет, адвокат пока не нужен", row(btn(`Звонить, ${fmt(lawyer)}`, () => { if (x.pay(lawyer)) { x.setHeat(Math.max(0, heat - 1)); x.api.toast("Гольдман: «Вопрос решён»", 1800); refresh(); } }, { disabled: heat < 0.5 || x.money() < lawyer }))));
      const goods = x.C.goods;
      body.append(card("Барыга Толик", goods ? `Заберёт хабар через курьера за полцены: ${fmt(goods * 0.5)}` : "Хабара нет", row(btn("Сдать курьеру", () => { x.C.cash += Math.floor(goods * 0.5); x.C.goods = 0; x.api.persist(); x.api.toast(`+${fmt(goods * 0.5)} налом`); refresh(); }, { disabled: goods < 1 }))));
      const r = x.RIDES.find((v) => v.id === x.C.ride);
      const paints = ["#1b1b1f", "#f4f4f4", "#c8352e", "#2a6fd6", "#f2c230", "#2f8f4a", "#e8609a", "#7a35b0", "#ff7a2f", "#8a8f9a"];
      const box = card("Покраска в гараже «Мотор»", r ? `Перекрасить «${r.name}» за 800` : "Сначала купи тачку");
      if (r) {
        const sw = el("div", "ph-swatches");
        for (const p of paints) { const b = el("button", "ph-sw" + (x.rideColor(r) === p ? " on" : "")); b.style.background = p; b.setAttribute("aria-label", "Цвет " + p); b.disabled = x.money() < 800; b.addEventListener("click", () => { if (x.pay(800)) { x.C.paint[r.id] = p; x.api.persist(); x.api.toast("Покрасили", 1200); refresh(); } }); sw.append(b); }
        box.append(sw);
      }
      body.append(box);
      for (const g of x.GANGS) {
        const O = x.OWNERS[g], st = x.C.gang[g], price = 1500 + st.anger * 1000;
        body.append(card(`${O.boss} (${O.gang})`, st.anger > 0 ? `Злы на тебя. Замириться за ${fmt(price)}` : "Претензий нет", row(btn(`Замириться, ${fmt(price)}`, () => { if (x.pay(price)) { st.anger = 0; st.paid = Date.now() + 10 * 60000; x.api.persist(); x.api.toast(`${O.boss}: «Живи пока»`, 1800); refresh(); } }, { disabled: st.anger <= 0 || x.money() < price }))));
      }
    },
    news() {
      title.textContent = "Новости";
      const list = (x.C.news || []).slice().reverse();
      if (!list.length) body.append(note("Пока ничего не случилось."));
      for (const [t, text] of list) { const b = el("div", "ph-msg"); b.append(el("b", null, t), el("span", null, text)); body.append(b); }
    },
    // чёрный рынок: точки, спрос дня и заказ закладкой
    arms() { leaveTo(() => x.armory.open()); },
    tune() { leaveTo(() => x.openSalon("tune")); },
    shadow(tab = "sell") {
      title.textContent = "Тень";
      const M = x.market, C = x.C, wait = x.armory.count();
      body.append(card(wait ? `Заказ ждёт у барыги, вещей: ${wait}` : "Онлайн-магазин «Арсенал»", wait ? x.armory.lines().join(", ") : "стволы, броня, сумки и маски: заказал здесь, забрал у барыги", row(btn("Открыть магазин", () => leaveTo(() => x.armory.open(wait ? "order" : undefined)), { main: true }))));
      body.append(chips([["sell", "Точки"], ["guns", "Стволы"], ["ammo", "Патроны"], ["gear", "Снаряга"]], tab, (t) => go("shadow", t, false)));
      if (C.drop) body.append(card("Закладка ждёт", "подойди к метке и забери", row(btn("Показать путь", () => leaveTo(() => x.markXZ(C.drop.x, C.drop.z, "Закладка")), { main: true }))));
      if (tab === "sell") {
        body.append(note(`Сегодня в цене ${CATS[M.hot()]}. В сумке товара на ${fmt(x.bag.lootValue())}.`));
        for (const { m, d } of M.points()) body.append(card(m.name, `${m.addr ? m.addr + " · " : ""}${d < 1000 ? Math.round(d) + " м" : (d / 1000).toFixed(1) + " км"}`, row(btn("Проложить путь", () => leaveTo(() => x.markXZ(m.x, m.z, m.name)), { main: true }))));
        return;
      }
      body.append(note("Положат в тайник неподалёку. Наценка 15%, забирать самому."));
      const line = (kind, id, name, sub, price, lvl = 1) => {
        const p = Math.round(price * 1.15), lock = M.level() < lvl, c = card(name, lock ? `с ${lvl} уровня · ${sub}` : sub, row(btn(`Заказать за ${fmt(p)}`, () => { if (M.order(kind, id)) refresh(); }, { main: true, disabled: lock || !!C.drop || x.money() < p })));
        const im = el("img", "ph-ic"); im.alt = ""; im.src = kind === "ammo" ? "" : x.items.icon(id); if (kind !== "ammo") c.prepend(im); body.append(c);
      };
      if (tab === "guns") for (const id of M.STOCK) line("gun", id, WEAPONS[id].n, M.spec(WEAPONS[id]), WEAPONS[id].price, WEAPONS[id].lvl || 1);
      if (tab === "ammo") for (const [id, a] of Object.entries(AMMO)) line("ammo", id, `${a.n}, ${a.pack} шт.`, `у тебя ${C.ammo[id] || 0}`, a.price);
      if (tab === "gear") for (const id of M.GEARS) line("gear", id, GEAR[id].n, GEAR[id].desc, GEAR[id].v);
    },
    market() {
      title.textContent = "Маркет";
      body.append(note("Курьер привезёт за минуту, наценка 25%."));
      const pk = Math.round(150 * 1.25);
      body.append(card("Отмычки, 3 штуки", `у тебя ${x.C.picks}`, row(btn(`Купить за ${fmt(pk)}`, () => { if (x.pay(pk)) { x.C.picks += 3; x.api.persist(); refresh(); } }, { main: true, disabled: x.money() < pk }))));
      for (const [id, it] of Object.entries(x.ITEMS)) {
        if (!it.price) continue;
        const p = Math.round(it.price * 1.25);
        body.append(card(it.name, `${it.desc} · у тебя ${x.C.inv[id] || 0}`, row(btn(`Купить за ${fmt(p)}`, () => { if (x.pay(p)) { x.addItem(id); refresh(); } }, { main: true, disabled: x.money() < p }))));
      }
    },
    profile() {
      title.textContent = "Профиль";
      const C = x.C, s = C.stats || {};
      const lines = [
        ["Стиль", `${styleScore(C.wardrobe.wear)} из 100`],
        ["Деньги", fmt(x.money())],
        ["Дома", `${Object.keys(C.houses).length} из ${x.HOUSES.length}`],
        ["Бизнесы", `${Object.keys(C.biz).length} из ${x.ALLBIZ.length}`],
        ["Тачки", `${C.garage.length} из ${x.RIDES.length}`],
        ["Шмотки", `${C.wardrobe.owned.length} вещей`],
        ["Сюжет", `${Math.min(C.quest, x.STORY.length)} из ${x.STORY.length}`],
        ["Налётов", s.robs || 0], ["Карманов", s.pockets || 0], ["Угнано тачек", s.cars || 0], ["Поймано воров", s.thieves || 0], ["Поездок на такси", s.taxi || 0],
      ];
      for (const [k, v] of lines) { const r = el("div", "ph-line"); r.append(el("span", null, k), el("b", null, String(v))); body.append(r); }
    },
    settings() {
      title.textContent = "Настройки";
      const S = x.C.settings;
      body.append(el("h4", "ph-h", "Картинка, мышь, громкость"));
      const pcs = el("button", "ph-btn", "Открыть настройки игры"); pcs.addEventListener("click", () => x.api.openSettings()); body.append(pcs);
      body.append(el("h4", "ph-h", "Дома"));
      if (x.hasReal3d) {
        body.append(chips([[false, "Свои"], [true, "Настоящие (Google 3D)"]], !!S.real3d, (v) => { S.real3d = v; x.api.persist(); x.setReal3d(v); refresh(); }));
        body.append(note("Настоящие дома — фото Москвы из Google. Нужен интернет, вблизи дома выглядят размыто."));
      } else body.append(note("Настоящие дома из Google пока не подключены."));
      body.append(el("h4", "ph-h", "Время суток"));
      body.append(chips([["auto", "Как в городе"], ["day", "День"], ["evening", "Вечер"], ["night", "Ночь"]], S.time, (v) => { S.time = v; x.api.persist(); refresh(); }));
      body.append(note("В городе сутки идут 24 минуты: минута равна часу."));
      body.append(el("h4", "ph-h", "Погода"));
      body.append(chips([["auto", "Как в Москве"], ["clear", "Ясно"], ["rain", "Дождь"], ["snow", "Снег"], ["hot", "Жара"]], S.weather || "auto", (v) => { S.weather = v; x.api.persist(); x.syncSeason(); refresh(); }));
      body.append(el("h4", "ph-h", "Время года"));
      body.append(chips([["auto", "По календарю"], ["winter", "Зима"], ["summer", "Лето"]], S.season || "auto", (v) => { S.season = v; x.api.persist(); x.syncSeason(); refresh(); }));
      body.append(el("h4", "ph-h", "Звук"));
      body.append(chips([[false, "Включён"], [true, "Выключен"]], !!x.save.muted, (v) => { x.save.muted = v; x.api.persist(); refresh(); }));
    },
  };

  function brandPage(id) {
    const b = BRANDS[id], hd = el("div", "ph-bhead"), word = x.brands.logo(id, "word");
    title.textContent = b.name; word.alt = b.name;
    hd.style.background = x.brands.pal(id).bg; hd.append(x.brands.logo(id), word);
    body.append(hd, note(`${brandLine(b)}, ${b.items.length} вещей`));
    const slot = app.slot || "all";
    const has = SLOTS.filter(([s]) => b.items.some((i) => i.slot === s));
    body.append(chips([["all", "Всё"], ...has], slot, (s) => { app.slot = s; refresh(); }));
    const W = x.C.wardrobe;
    const grid = el("div", "ph-items");
    for (const it of b.items) {
      if (slot !== "all" && it.slot !== slot) continue;
      const own = W.owned.includes(it.id), on = W.wear[it.slot] === it.id;
      const c = el("div", "ph-item");
      c.append(x.wearPic(it, it.slot === "top" && !/Рубашка|Пиджак|Пальто|Свитер/.test(it.name)), el("b", null, it.name), el("span", "ph-sub", own ? (on ? "надето" : "твоё") : fmt(it.price)));
      c.append(own
        ? btn(on ? "Надето" : "Надеть", () => { x.wear(it.id); refresh(); }, { small: true, disabled: on })
        : btn("Купить", () => { if (x.buyItem(it)) refresh(); }, { small: true, main: true, disabled: x.money() < it.price }));
      grid.append(c);
    }
    body.append(grid);
  }

  // профиль машины сбоку: кузов, кабина, колёса по описанию модели
  function drawCar(cv, r, color) {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const s = 50, ox = W / 2, gy = H - 12;
    const L = r.L * s, bh = r.H * s, gc = r.gc * s, wr = r.wr * s;
    const by = gy - gc - bh;
    const [cl, ch, cz, tf, tb] = r.cab;
    g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(ox, gy + 2, L / 2, 5, 0, 0, 7); g.fill();
    // кабина: трапеция
    const c0 = ox + (cz - cl / 2) * s, c1 = ox + (cz + cl / 2) * s, cy = by - ch * s;
    g.fillStyle = "#26303c";
    g.beginPath(); g.moveTo(c0, by); g.lineTo(c0 + tf * cl * s, cy); g.lineTo(c1 - tb * cl * s, cy); g.lineTo(c1, by); g.closePath(); g.fill();
    g.fillStyle = r.roof || color; g.fillRect(c0 + tf * cl * s, cy - 3, (c1 - tb * cl * s) - (c0 + tf * cl * s), 4);
    // кузов, клин капота
    g.fillStyle = color;
    g.beginPath(); g.moveTo(ox - L / 2, by + (r.wedge || 0) * bh * 1.4); g.lineTo(ox + L / 2, by); g.lineTo(ox + L / 2, by + bh); g.lineTo(ox - L / 2, by + bh); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 1; g.stroke();
    if (r.bed) { g.fillStyle = "#1b1b1f"; g.fillRect(c1 + 4, by - 6, ox + L / 2 - c1 - 6, 6); }
    if (r.spoiler === "wing") { g.fillStyle = "#141518"; g.fillRect(ox + L / 2 - 22, by - 14, 20, 4); g.fillRect(ox + L / 2 - 14, by - 10, 3, 10); }
    if (r.spare) { g.fillStyle = "#18181b"; g.fillRect(ox + L / 2, by + 4, 6, bh - 6); }
    g.fillStyle = "#fff3c4"; g.fillRect(ox - L / 2, by + bh * 0.25, 5, 5);
    g.fillStyle = "#ff3a2a"; g.fillRect(ox + L / 2 - 4, by + bh * 0.25, 4, 5);
    const wz = L / 2 - wr - 0.45 * s;
    for (const wx of [ox - wz, ox + wz]) {
      g.fillStyle = "#16171a"; g.beginPath(); g.arc(wx, gy - wr, wr, 0, 7); g.fill();
      g.fillStyle = r.chrome ? "#d9dde2" : "#8a9098"; g.beginPath(); g.arc(wx, gy - wr, wr * 0.55, 0, 7); g.fill();
    }
  }

  return { open, close, get isOpen() { return !root.hidden; }, tick: () => { if (!root.hidden) status(); } };
}
