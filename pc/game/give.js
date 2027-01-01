// Хозяин своего сервера выдаёт себе что хочет: деньги, тачки, имущество, стволы, уровень.
// Чужое, что уже занято другим игроком в общем городе, не трогаем, и выданное в общий город не записываем.
import { WEAPONS, AMMO, GEAR, BAGS, AMMO_MAX } from "./items.js";
import { RANKS } from "./life.js";
import { moneyRoom } from "./account.js";
const TOP = 2e9, ru = (v) => Math.round(v).toLocaleString("ru-RU");

export function createGive(X) {
  const { C, save, api } = X, pc = (save.pc ||= {}), gift = (pc.gift ||= { biz: {}, house: {} }), sum = () => (save.coins || 0) + (C.cash || 0);
  const done = (t) => { api.persist(); api.sfx.big?.(); X.updateHud?.(); return t; };
  // аккаунт принимает деньги не быстрее своего предела: остаток докапывает сам
  function drip() { if (!(pc.owed > 0)) return 0; pc.owed = Math.min(pc.owed, Math.max(0, TOP - sum())); const v = Math.floor(Math.min(pc.owed, moneyRoom(sum()))); if (v < 1) return 0; pc.owed -= v; save.coins += v; api.persist(); return v; }
  setInterval(drip, 4000);
  function money(v) { v = Math.floor(Math.min(TOP - sum() - (pc.owed || 0), Math.max(0, +v || 0))); if (v < 1) return "Больше двух миллиардов сейф не держит."; pc.owed = (pc.owed || 0) + v; const got = drip(); return done(`В сейф +${ru(got)}.` + (pc.owed > 0 ? ` Ещё ${ru(pc.owed)} капает само, примерно 90 000 в минуту: быстрее аккаунт не принимает. Не хочешь ждать, включи «Всё бесплатно».` : "")); }
  const taken = (kind, r) => !!X.online?.ownerOf(kind, r.id);
  const LISTS = {
    cars: { all: () => X.RIDES, has: (r) => C.garage.includes(r.id), put: (r) => { C.garage.push(r.id); C.ride = r.id; } },
    houses: { all: () => X.HOUSES, has: (h) => !!C.houses[h.id], busy: (h) => taken("house", h), put: (h) => { gift.house[h.id] = 1; C.houses[h.id] = { last: Date.now() }; } },
    biz: { all: () => X.ALLBIZ, has: (b) => !!C.biz[b.id], busy: (b) => taken("biz", b), put: (b) => { gift.biz[b.id] = 1; if (b.owner) C.npc[b.id + ":taken"] = true; C.biz[b.id] = { lvl: 1, guard: 0, last: Date.now() }; } },
  };
  function take(kind, r) { const L = LISTS[kind]; if (L.has(r)) return "Это уже твоё."; if (L.busy?.(r)) return "Это занял другой игрок."; L.put(r); if (kind !== "cars") X.refreshMarkers(); return done(`${r.name}: теперь твоё.` + (kind === "cars" ? " Подать тачку можно кнопкой с машинкой." : "")); }
  function takeAll(kind) { const L = LISTS[kind]; let n = 0; for (const r of L.all()) if (!L.has(r) && !L.busy?.(r)) { L.put(r); n++; } if (kind !== "cars") X.refreshMarkers(); return n ? done(`Выдано: ${n}.`) : "Всё свободное уже твоё."; }
  function home() { C.home = 4; X.refreshMarkers(); return done("Твой дом теперь особняк."); }
  const THINGS = [...Object.entries(WEAPONS).map(([id, w]) => ({ id, name: w.n, k: "w" })), ...Object.entries(GEAR).filter(([id]) => id !== "mask").map(([id, w]) => ({ id, name: w.n, k: "g" })), ...Object.entries(BAGS).filter(([id]) => id !== "pockets").map(([id, w]) => ({ id, name: w.n, k: "b" }))];
  function thing(t) {
    if (t.k === "b") { if (BAGS[t.id].slots < X.bag.bagSlots().length) return "Твоя сумка и так больше."; X.bag.setBag(t.id); return done(`${t.name} у тебя.`); }
    if (t.k === "w") { if (!X.bag.giveWeapon(t.id)) return "Руки и сумка заняты. Возьми сумку побольше."; const a = WEAPONS[t.id].ammo; if (a) X.bag.addAmmo(a, 300); return done(`${t.name} у тебя.`); }
    return X.bag.add(t.id, GEAR[t.id].st === Infinity ? 10 : 1) ? done(`${t.name} в сумке.`) : "Сумка забита. Возьми побольше.";
  }
  function ammo() { for (const a of Object.keys(AMMO)) X.bag.addAmmo(a, AMMO_MAX); return done("Патроны всех калибров полные."); }
  function level(l) { l = Math.max(1, Math.min(RANKS.length, Math.floor(+l || 1))); C.xp = RANKS[l - 1][0]; return done(`Уровень ${l}: ${RANKS[l - 1][1]}.`); }
  function heal() { if (X.P.knocked) return "Сначала встань."; C.hp = 100; C.armor = 100; return done("Здоровье и броня полные."); }
  function stars(v) { if (v && X.shiftKind() === "cop") return "Ты на службе, розыска быть не может."; X.setHeat(v); return done(v ? `Розыск: ${v}.` : "Розыск снят."); }
  return { money, take, takeAll, home, thing, ammo, level, heal, stars, LISTS, THINGS, levels: RANKS.length, drip, gifted: (kind, id) => !!gift[kind]?.[id], get owed() { return pc.owed || 0; } };
}
