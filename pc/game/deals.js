// Что игроки на сервере делают друг с другом: рюкзак убитого, наручники, участок и взятка, деньги из рук в руки и на карту.
// Рюкзак на земле один на всех: кто открыл первым, решает хозяин сервера, поэтому вещи не раздваиваются.
import { itemOf, BAG_ORDER, bagKind, STUFF } from "./items.js";
const hyp = Math.hypot, now = () => performance.now(), HOLD = 240;
const int = (v, m = 1e9) => { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, m) : 0; };
export const KINDS = ["jail", "ask", "paid", "no", "free", "tied", "cash", "card"];

// L: { to(id, m), send(m), all(m), host(), me(), players, F, tell, word, on() }
export function createDeals(X, L) {
  const { P, C, api, fmt, save } = X, { to, players, F, tell } = L, drops = new Map(), shown = new Map(); let seq = 0, held = null;
  const nick = (p) => p.who.nick, known = (id) => typeof id === "string" && id.length < 25 && (id === "cash" || !!STUFF[id] || !!itemOf(id));

  // ───────── рюкзак убитого ─────────
  function cleanDrop(d) {
    if (!d || typeof d !== "object" || !/^[\w-]{3,40}$/.test(d.id)) return null; const S = (Array.isArray(d.slots) ? d.slots.slice(0, 200) : []).filter((s) => s && known(s.id)).map((s) => ({ id: s.id, n: int(s.n) || 1, ...(s.mag != null ? { mag: int(s.mag, 500) } : {}) }));
    const x = Number(d.x), z = Number(d.z); return S.length && Math.abs(x) < 1e5 && Math.abs(z) < 1e5 ? { id: d.id, x, z, who: L.word(d.who, 16) || "Игрок", kind: BAG_ORDER.includes(d.kind) ? d.kind : "pockets", slots: S, t: now() } : null;
  }
  function emit(d) { d.id = `${L.me()}-${Date.now().toString(36)}${seq++}`; if (L.host()) lay(d, true); else L.send({ k: "drop", d }); }
  function lay(d, tell1) { d = cleanDrop(d); if (!d || drops.has(d.id)) return; for (const [k, q] of drops) if (now() - q.t > 6e5) { drops.delete(k); hide(k); } drops.set(d.id, d); show(d); if (tell1) L.all({ k: "drop", d }); }
  function show(d) { const k = d.kind === "pockets" ? BAG_ORDER[1] : d.kind, r = X.spoils.lay({ who: d.who, kind: k, slots: d.slots, x: d.x, z: d.z, claim: () => claim(d.id) }); shown.set(d.id, r); }
  function hide(id) { const r = shown.get(id); shown.delete(id); if (r) X.spoils.gone(r); }
  function claim(id) { if (!drops.has(id)) return; if (L.host()) grant(0, id); else L.send({ k: "claim", id }); }
  function grant(by, id) { if (!drops.has(id)) return; L.all({ k: "took", id, by }); took(id, by); }
  function took(id, by) {
    const d = drops.get(id); if (!d) return; drops.delete(id); hide(id); if (by !== L.me()) return; const size = Math.ceil(d.slots.length / 6) * 6, S = [...d.slots, ...Array(size - d.slots.length).fill(null)], back = () => { const rest = S.filter(Boolean); if (rest.length && L.on()) emit({ x: P.x, z: P.z, who: d.who, kind: d.kind, slots: rest }); };
    if (P.knocked || X.paused() || X.inside()) { back(); return; } api.snd?.play("zip", { v: 0.5 }); X.bag.open({ title: `Рюкзак: ${d.who}`, sub: "Что не заберёшь, останется лежать", slots: () => S, takeOnly: true, onClose: back });
  }
  // меня убили: всё из рюкзака и нал остаются на земле
  function die() {
    if (!L.on() || X.inside()) return false; const B = X.bag.bagSlots(), S = B.filter(Boolean).map((s) => ({ ...s })); if (C.cash >= 1) S.unshift({ id: "cash", n: int(C.cash) }); B.fill(null); C.cash = 0; X.onBag(); api.persist(); if (!S.length) return false;
    emit({ x: P.x, z: P.z, who: save.nick || "Игрок", kind: bagKind(C), slots: S }); return true;
  }

  // ───────── мент ведёт задержанного ─────────
  const canCuff = (p, s) => X.patrol() && !(s.fl & (F.cop | F.tied | F.away | F.room)) && (s.heat >= 0.5 || !!(s.fl & F.down));
  function prisoner(p, s, d, near) {
    const q = p.lead; if (!q) return false; if (s.fl & F.tied) q.seen = now(); else if (now() - q.seen > 2500) { p.lead = null; return false; }
    if (d < 3.2 && !P.car && !X.inside()) near(Math.min(d, 0.5), { title: `${nick(p)} в наручниках`, label: "Решить, что с ним", fn: () => menu(p) }); return true;
  }
  function menu(p) {
    const q = p.lead; if (!q) return; const pay = Math.round(600 * Math.min(5, q.h)), done = (k) => { to(p.id, { k }); p.lead = null; };
    X.dialog({ title: nick(p), text: q.h >= 0.5 ? `В розыске, звёзд: ${Math.ceil(q.h)}. В наручниках идёт за тобой, в тачку садится сам.` : "Звёзд на нём нет, за такого в участке не заплатят.", options: [
      { label: "Отправить в участок", sub: q.h >= 0.5 ? `заплатят ${fmt(pay)}` : "не за что", disabled: q.h < 0.5, main: q.h >= 0.5, fn: () => { p.nabT = now(); done("jail"); } },
      { label: "Потребовать взятку", keep: true, fn: () => X.atm.ask({ title: "Сколько просить", text: `${nick(p)} решит сам: заплатить или ехать в участок.`, quick: [1000, 5000, 20000, 100000], go: [["Потребовать", (v) => { q.ask = v; to(p.id, { k: "ask", v }); api.toast(`Ждёшь, что ответит ${nick(p)}`, 1500); }]], back: () => menu(p) }) },
      { label: "Отпустить", fn: () => { done("free"); api.toast(`${nick(p)} свободен`, 1200); } }, { label: "Вести дальше" }] });
  }
  // ───────── меня взяли ─────────
  function tie(q) {
    if (held || !L.on()) return; const h = X.heat(); if (P.car) X.exitCar(false, true); if (P.knocked) X.knock.raise(40); P.handsUp = false; held = { q, h, t: 0, far: 0 }; P.cuffed = true; X.setHeat(0); X.guns.select(-1); to(q.id, { k: "tied", h: Math.round(h * 10) / 10 }); tell(`${nick(q)} надел на тебя наручники`, "bad"); api.toast("Ты в наручниках, идёшь за ментом", 2000);
  }
  function loose(back) { if (!held) return; const h = held.h; held = null; P.cuffed = false; if (back) X.setHeat(h); }
  function follow(dt) {
    if (!held) return; const { q } = held, s = q.s; held.t += dt;
    if (P.knocked || held.t > HOLD || players.get(q.id) !== q || !s || !(s.fl & F.cop) || s.fl & (F.away | F.down) || s.old > 6000) { loose(true); if (!P.knocked) api.toast("Мент тебя упустил. Беги!", 1800); return; }
    if (P.doll) return; if (s.fl & F.drive) { if (!P.car && q.car && !q.car.bike && hyp(q.car.x - P.x, q.car.z - P.z) < 9) { X.enterCar(q.car); return; } if (P.car) return; } else if (P.car && !P.car.net) X.exitCar(false);
    if (P.car) return; const dx = s.x - P.x, dz = s.z - P.z, d = hyp(dx, dz); P.moving = P.running = false; held.far = d > 6 ? held.far + dt : 0;
    if (d > 40 || held.far > 1.5) { [P.x, P.z] = X.collide(s.x + Math.sin(s.dir) * 1.2, s.z + Math.cos(s.dir) * 1.2, 0.4, P); held.far = 0; return; }
    if (d < 1.5) return; const v = Math.min(8.4, (d - 1.1) * 3.4); [P.x, P.z] = X.collide(P.x + (dx / d) * v * dt, P.z + (dz / d) * v * dt, 0.4, P); const a = Math.atan2(-dx, -dz) - P.dir; P.dir += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8); P.moving = true; P.running = v > 4.4; P.phase += dt * (4 + v * 1.4);
  }
  function asked(q, v) {
    if (!held || held.q !== q || !v) return; const poor = X.money() < v; if (X.bag.opened) X.bag.close();
    X.dialog({ title: `${nick(q)} просит ${fmt(v)}`, text: `Заплатишь, и он тебя отпустит без розыска. Нет, поедешь в участок. Налом ${fmt(C.cash)}, на счёте ${fmt(save.coins)}.`, options: [
      { label: `Заплатить ${fmt(v)}`, main: !poor, disabled: poor, fn: () => { if (!held || held.q !== q) return; if (!X.lan.free) { const c = Math.min(C.cash, v); C.cash -= c; save.coins -= v - c; } api.persist(); to(q.id, { k: "paid", v }); loose(false); api.toast("Договорились. Ты свободен, розыска нет", 1800); } },
      { label: "Не буду платить", fn: () => to(q.id, { k: "no" }) }] });
  }

  // ───────── деньги игроку ─────────
  function cash(p, v) { v = int(Math.min(v, C.cash)); if (!v) return; const s = p.s; if (!s || hyp(s.x - P.x, s.z - P.z) > 6) { api.toast(`${nick(p)} уже ушёл`, 1300); return; } C.cash -= v; api.persist(); to(p.id, { k: "cash", v }); api.sfx.coin?.(); api.toast(`${nick(p)}: отдал ${fmt(v)} налом`, 1500); }
  function card(p, v) { v = int(Math.min(v, save.coins)); if (!v) return; if (players.get(p.id) !== p) { api.toast("Он вышел с сервера", 1300); return; } save.coins -= v; X.bankLog(`перевод ${nick(p)}: −${fmt(v)}`); api.persist(); to(p.id, { k: "card", v }); api.sfx.coin?.(); api.toast(`${nick(p)}: перевёл ${fmt(v)} на карту`, 1600); }
  const give = (p) => X.atm.ask({ title: `Деньги: ${nick(p)}`, text: `Налом ${fmt(C.cash)}, на счёте ${fmt(save.coins)}.`, quick: [100, 1000, 10000, 100000].filter((v) => v <= Math.max(C.cash, save.coins)), go: [["Отдать нал", (v) => cash(p, v), C.cash], ["Перевести на карту", (v) => card(p, v), save.coins]] });

  // ───────── сообщения ─────────
  function got(q, m) {
    if (m.k === "tied") { if (X.patrol()) { q.lead = { h: Math.min(5, Math.max(0, Number(m.h) || 0)), seen: now() }; api.sfx.big?.(); api.toast(`${nick(q)} в наручниках. Подойди и нажми E`, 2200); } }
    else if (m.k === "jail") { if (held?.q !== q) return; const h = held.h; loose(true); if (h >= 0.5) { to(q.id, { k: "bust", h: Math.round(h * 10) / 10 }); tell(`${nick(q)} отправил тебя в участок`, "bad"); X.arrest(); } }
    else if (m.k === "free") { if (held?.q === q) { loose(true); api.toast(`${nick(q)} тебя отпустил`, 1600); } }
    else if (m.k === "ask") asked(q, int(m.v));
    else if (m.k === "paid") { const a = q.lead?.ask; if (!a) return; const v = Math.min(a, int(m.v)); q.lead = null; C.cash += v; api.persist(); api.sfx.big?.(); tell(`${nick(q)} заплатил ${fmt(v)}`, "good"); api.toast(`Взятка +${fmt(v)}`, 1700); }
    else if (m.k === "no") { if (q.lead) { q.lead.ask = 0; api.toast(`${nick(q)} платить не стал`, 1800); } }
    else if (m.k === "cash") { const v = int(m.v); if (!v) return; C.cash += v; api.persist(); api.sfx.coin?.(); tell(`${nick(q)} дал тебе ${fmt(v)} налом`, "good"); api.toast(`+${fmt(v)} налом`, 1500); }
    else if (m.k === "card") { const v = int(m.v); if (!v) return; save.coins += v; X.bankLog(`от ${nick(q)}: +${fmt(v)}`); api.persist(); api.sfx.coin?.(); tell(`${nick(q)} перевёл тебе ${fmt(v)} на карту`, "good"); api.toast(`+${fmt(v)} на карту`, 1500); }
    else if (m.k === "drop") lay(m.d, L.host()); else if (m.k === "claim") { if (L.host()) grant(q.id, String(m.id)); } else if (m.k === "took") { if (!L.host()) took(String(m.id), m.by | 0); }
  }
  function clear() { loose(true); for (const k of [...shown.keys()]) hide(k); drops.clear(); }
  return { die, canCuff, prisoner, tie, follow, got, give, cash, card, clear, lay, list: () => [...drops.values()], heat: () => (held ? held.h : X.heat()), get held() { return held; }, drops };
}
