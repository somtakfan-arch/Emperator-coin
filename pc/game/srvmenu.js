// Экран «Серверы»: создать свой или войти к другу, а когда сервер открыт — кто на нём, пинг, «К нему», «Выгнать».
import { WHY, plain } from "./link.js";
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };

export function createServerMenu({ S, persist, beep, city, play, account, resume, busy }) {
  const box = el("section", "pcs srv"); box.hidden = true; document.body.append(box); let tab = "join", err = "", wait = "", live = 0, tied = false, run = 0;
  const M = (S.srv ||= { host: { name: "", pass: "", max: 8, pvp: true }, join: { name: "", pass: "" } }), lan = () => city()?.lan;
  function tie() { const L = lan(); if (!L || tied) return; tied = true; L.sub(() => { if (!box.hidden) draw(); }); L.onEnd = (t) => { err = t; if (!city()?.active) open(); }; }
  const field = (label, o, k, hint, type = "text") => { const l = el("label", "srv-f"), i = el("input"); i.type = type; i.maxLength = k === "name" ? 32 : 40; i.value = o[k]; i.autocomplete = "off"; i.spellcheck = false; i.dataset.k = k; i.addEventListener("input", () => { o[k] = i.value; }); i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }); l.append(el("b", "", label), i); if (hint) l.append(el("small", "", hint)); return l; };
  const pick = (label, opts, get, put) => { const r = el("div", "srv-f"), c = el("div", "pcs-c"); for (const [v, t] of opts) { const b = el("button", v === get() ? "on" : "", t); b.type = "button"; b.addEventListener("click", () => { beep(); put(v); draw(); }); c.append(b); } r.append(el("b", "", label), c); return r; };
  const btn = (t, fn, cls = "") => { const b = el("button", "srv-b " + cls, t); b.type = "button"; b.addEventListener("click", () => { beep(); fn(); }); return b; };

  async function go() {
    if (wait) return; const L = lan(), q = tab === "host" ? M.host : M.join; err = ""; if (plain(q.name).length < 3) { err = "Название от трёх букв."; return draw(); } if (q.pass.trim().length < 3) { err = "Пароль от трёх знаков."; return draw(); }
    if (!L) { err = "Город ещё загружается, подожди немного."; return draw(); } tie(); persist(); const my = ++run; wait = tab === "host" ? "Открываю сервер" : "Ищу сервер"; draw();
    try { await (tab === "host" ? L.open({ ...q }) : L.join({ ...q })); if (my !== run) { L.leave(); return; } wait = ""; hide(); if (city().active) resume(); else play(); }
    catch (e) { if (my !== run) return; wait = ""; err = WHY[e.code] || (navigator.onLine === false ? WHY.net : WHY.bad); window.pc?.note(`сервер: ${e.code || ""} ${e.message}`); draw(); if (e.code === "login") box.querySelector(".srv-acc")?.focus(); }
  }
  // ───────── хозяин выдаёт себе что хочет ─────────
  const X = () => city()?._dbg?.X, gv = { open: false, tab: "money", find: "", sum: "1000000", lvl: "10", note: "" };
  function gifts(L) {
    const g = X().give, w = el("div", "srv-g"), say = (t) => { gv.note = t; draw(); }, line = (...a) => { const r = el("div", "srv-r"); r.append(...a); return r; };
    const inp = (k, label, mode) => { const i = el("input"); i.value = gv[k]; i.dataset.k = "g-" + k; i.setAttribute("aria-label", label); i.placeholder = label; if (mode) i.inputMode = mode; i.addEventListener("keydown", (e) => e.stopPropagation()); return i; };
    w.append(btn(gv.open ? "Свернуть выдачу" : "Выдать себе", () => { gv.open = !gv.open; gv.note = ""; draw(); }, gv.open ? "" : "main")); if (!gv.open) return w;
    w.append(pick("Всё бесплатно", [[false, "Нет"], [true, "Да"]], () => L.free, (v) => { L.free = v; gv.note = v ? "Покупки на твоём сервере ничего не стоят." : ""; }));
    w.append(pick("Что выдать", [["money", "Деньги"], ["cars", "Тачки"], ["houses", "Дома"], ["biz", "Бизнесы"], ["things", "Оружие и вещи"], ["me", "Персонаж"]], () => gv.tab, (v) => { gv.tab = v; gv.find = ""; gv.note = ""; }));
    if (gv.tab === "money") { const i = inp("sum", "Сколько денег", "numeric"); i.addEventListener("input", () => { gv.sum = i.value; }); w.append(line(i, btn("Выдать", () => say(g.money(gv.sum.replace(/\D/g, ""))), "main"))); }
    else if (gv.tab === "me") { const i = inp("lvl", `Уровень от 1 до ${g.levels}`, "numeric"); i.addEventListener("input", () => { gv.lvl = i.value; }); w.append(line(i, btn("Поставить уровень", () => say(g.level(gv.lvl)))), line(btn("Здоровье и броня", () => say(g.heal())), btn("Снять розыск", () => say(g.stars(0))), btn("Пять звёзд", () => say(g.stars(5))))); }
    else {
      const T = gv.tab === "things" ? null : g.LISTS[gv.tab], all = T ? T.all() : g.THINGS, i = inp("find", "Найти по названию"), ul = el("ul", "srv-l"), fill = () => { const q = gv.find.trim().toLowerCase(), F = all.filter((r) => !q || r.name.toLowerCase().includes(q)); ul.replaceChildren(...F.slice(0, 60).map((r) => { const li = el("li"), has = T?.has(r), no = !has && T?.busy?.(r); li.append(el("b", "", r.name), el("span", "", has ? "твоё" : no ? "занято игроком" : "")); if (!has && !no) li.append(btn("Взять", () => { gv.note = T ? g.take(gv.tab, r) : g.thing(r); note.textContent = gv.note; fill(); }, "sm")); return li; })); if (F.length > 60) ul.append(el("li", "", `Ещё ${F.length - 60}, ищи по названию`)); if (!F.length) ul.append(el("li", "", "Ничего не нашлось")); };
      i.addEventListener("input", () => { gv.find = i.value; fill(); }); const r = line(i); if (T) r.append(btn("Забрать все", () => say(g.takeAll(gv.tab)))); else r.append(btn("Все патроны", () => say(g.ammo()))); if (gv.tab === "houses") r.append(btn("Свой дом до особняка", () => say(g.home()))); w.append(r, ul); queueMicrotask(fill);
    }
    const note = el("p", "srv-e", gv.note); note.setAttribute("role", "status"); w.append(note); return w;
  }
  function draw() {
    const L = lan(), at = document.activeElement?.dataset?.k, win = el("div", "pcs-box"), head = el("div", "pcs-h"), body = el("div", "pcs-b srv-in"), x = el("button", "pcs-x", "Готово"); x.addEventListener("click", hide); clearInterval(live);
    if (L?.on) {
      head.append(el("b", "srv-t", L.info.name), x); const how = L.host ? `Скажи друзьям название «${L.info.name}» и пароль «${L.info.pass}». Пока ты в игре, сервер работает на твоём компе.` : "Ты на сервере друга. Он работает, пока хозяин в игре."; body.append(el("p", "srv-p", how));
      const list = el("ul", "srv-l"); body.append(list); const rows = () => { list.replaceChildren(); const L2 = lan(); if (!L2?.on) return draw(); const me = el("li"); me.append(el("b", "", "Ты"), el("span", "", L2.host ? "хозяин" : `пинг ${L2.ping(0)}`)); list.append(me); for (const p of L2.players.values()) { const r = el("li"); r.append(el("b", "", p.who.nick), el("span", "", `${p.who.lvl} уровень${p.id === 0 ? ", хозяин" : L2.host ? `, пинг ${L2.ping(p.id)}` : ""}`)); if (city()?.active) r.append(btn("К нему", () => { const w = L2.go(p.id); if (w) { err = w; draw(); } else { hide(); resume(); } }, "sm")); if (L2.host) r.append(btn("Выгнать", () => L2.kick(p.id), "sm")); list.append(r); } }; rows(); live = setInterval(() => { if (!list.contains(document.activeElement)) rows(); }, 1500);
      if (L.host && X()?.give) body.append(gifts(L)); const f = el("div", "srv-go"); if (!city()?.active) f.append(btn("В город", () => { hide(); play(); }, "main")); f.append(btn(L.host ? "Закрыть сервер" : "Выйти с сервера", () => { L.leave(); draw(); })); body.append(f);
    } else {
      for (const [k, t] of [["join", "Войти к другу"], ["host", "Создать свой"]]) { const b = el("button", "pcs-t" + (tab === k ? " on" : ""), t); b.addEventListener("click", () => { if (wait) return; tab = k; err = ""; beep(); draw(); }); head.append(b); } head.append(x);
      if (tab === "join") body.append(field("Название сервера", M.join, "name", "Спроси у того, кто его создал"), field("Пароль", M.join, "pass"));
      else body.append(field("Название сервера", M.host, "name", "По нему тебя найдут друзья"), field("Пароль", M.host, "pass", "Без него никто не войдёт"), pick("Сколько игроков", [[4, "4"], [8, "8"], [16, "16"]], () => M.host.max, (v) => { M.host.max = v; }), pick("Стрелять друг в друга", [[true, "Можно"], [false, "Нельзя"]], () => M.host.pvp, (v) => { M.host.pvp = v; }), el("p", "srv-p", "Сервер работает на твоём компе, пока ты в игре. Закроешь игру — друзья выйдут."));
      const f = el("div", "srv-go"), b = btn(wait || (tab === "host" ? "Создать и играть" : "Войти"), go, "main"); b.disabled = !!wait; f.append(b); if (wait) f.append(btn("Отмена", () => { run++; wait = ""; lan()?.leave(); draw(); })); if (err === WHY.login) { const a = btn("Аккаунт", () => { hide(); account(); }); a.classList.add("srv-acc"); f.append(a); } body.append(f);
    }
    const n = el("p", "srv-e", err || (wait && L?.state) || ""); n.setAttribute("role", "status"); body.append(n); win.append(head, body); box.replaceChildren(win); if (at) box.querySelector(`[data-k="${at}"]`)?.focus();
  }
  function open() { tie(); if (!wait) err = lan()?.on ? "" : err; box.hidden = false; draw(); if (!lan()?.on) box.querySelector("input")?.focus(); }
  function hide() { box.hidden = true; clearInterval(live); if (!wait) err = ""; persist(); busy?.(); }
  return { open, hide, get hidden() { return box.hidden; }, _go: (t, q) => { tab = t; Object.assign(M[t], q); return go(); } };
}
