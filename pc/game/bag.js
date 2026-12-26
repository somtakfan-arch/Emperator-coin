// Инвентарь слотами: сумка на спине, оружие в руках, багажник тачки и схрон дома. Вещи таскаются пальцем или тапом.
import { LOOT, WEAPONS, AMMO, AMMO_MAX, GEAR, BAGS, CATS, itemOf, nameOf, valueOf, stackOf, endless, MASKS, bagKind, STUFF } from "./items.js";
import { ITEMS } from "./story.js";
import { keyOf } from "./keys.js";

// сколько влезает в багажник по кузову
const TRUNK = { kopeyka: 10, diga: 10, niva: 14, solaris: 12, sedan: 12, mini: 8, camry: 14, bmw: 12, pickup: 26, tesla: 14, gelik: 22, kruzak: 26, merin: 14, porsche: 6, lambo: 4, urus: 20, ferrari: 4, rolls: 16, maybach: 16, bugatti: 3, moto: 2, scooter: 1 };
const HANDS = 3;
const STORY_ICON = { smoke: "smoke", energy: "energy", turbo: "turbo", cap: "cap", envelope: "envelope", parcel: "envelope", disk: "disk", video: "envelope", folder: "book", laptop: "laptop", book: "book" };

export function createBag(X) {
  const { C, api, fmt } = X;
  C.bag = Object.assign({ kind: "pockets", slots: [] }, C.bag || {});
  if (!BAGS[C.bag.kind]) C.bag.kind = "pockets";
  C.hands = Array.isArray(C.hands) ? C.hands.slice(0, HANDS) : [];
  while (C.hands.length < HANDS) C.hands.push(null);
  C.ammo = C.ammo || {};
  C.trunk = C.trunk || {};
  C.stash = Array.isArray(C.stash) ? C.stash : [];
  if (!(C.hp > 0)) C.hp = 100;
  C.armor = C.armor || 0;
  // убрать незнакомое и сложить в одну кучу то, что копится без лимита
  const clean = (a, n) => { let one = null; for (let i = 0; i < a.length; i++) { const s = a[i]; if (!s) continue; if (!itemOf(s.id)) a[i] = null; else if (endless(s.id)) { const q = (one ||= {})[s.id]; if (q) { q.n += s.n || 1; a[i] = null; } else one[s.id] = s; } } while (a.length < n) a.push(null); return a; };
  for (let i = 0; i < HANDS; i++) if (C.hands[i] && !WEAPONS[C.hands[i].id]) C.hands[i] = null;

  // ───────── вместилища ─────────
  const bagSlots = () => clean(C.bag.slots, BAGS[bagKind(C)].slots);
  const stashSize = () => 24 + (C.home || 0) * 12;
  const stashSlots = () => clean(C.stash, stashSize());
  const trunkSize = (id) => (TRUNK[id] ?? 12) + (C.carLook?.[id]?.top === "box" ? 4 : 0); // бокс на крыше: ещё четыре места
  // снимают бокс: вещи из него перекладываем в багажник. Не влезли — бокс остаётся
  function shrinkTrunk(id) { const S = C.trunk[id], n = TRUNK[id] ?? 12; if (!S || S.length <= n) return true; const extra = S.slice(n).filter(Boolean), free = S.slice(0, n).filter((q) => !q).length; if (extra.length > free) return false; S.length = n; for (const q of extra) S[S.indexOf(null)] = q; return true; }
  const trunkSlots = (id) => clean(C.trunk[id] = C.trunk[id] || [], trunkSize(id));

  // деньги, патроны и отмычки места в сумке не занимают
  function gain(id, n) { if (id === "cash") C.cash += n; else if (id === "picks") C.picks = (C.picks || 0) + n; else if (id.startsWith("am_")) return addAmmo(id.slice(3), n); else C.inv[id] = (C.inv[id] || 0) + n; return n; }
  function put(slots, id, n = 1, extra) {
    if (STUFF[id]) return slots === C.bag.slots ? gain(id, n) : 0;
    const st = stackOf(id);
    let left = n;
    if (!WEAPONS[id]) for (const s of slots) if (s && s.id === id && s.n < st && left > 0) { const k = Math.min(left, st - s.n); s.n += k; left -= k; }
    for (let i = 0; i < slots.length && left > 0; i++) if (!slots[i]) { const k = Math.min(left, st); slots[i] = { id, n: k, ...extra }; left -= k; }
    return n - left;
  }
  // сколько ещё влезет
  function room(slots, id) { const st = stackOf(id); let r = 0; for (const s of slots) r += !s ? st : s.id === id && !WEAPONS[id] ? st - s.n : 0; return r; }
  const add = (id, n = 1, extra) => { const k = put(bagSlots(), id, n, extra); if (k) { api.persist(); look(); } return k; };
  const count = (id) => bagSlots().reduce((a, s) => a + (s?.id === id ? s.n : 0), 0);
  function take(id, n = 1) {
    const S = bagSlots(); let left = n;
    for (let i = S.length - 1; i >= 0 && left > 0; i--) if (S[i]?.id === id) { const k = Math.min(left, S[i].n); S[i].n -= k; left -= k; if (!S[i].n) S[i] = null; }
    api.persist(); look();
    return n - left;
  }
  const used = () => bagSlots().filter(Boolean).length;
  const size = () => BAGS[bagKind(C)].slots;
  const fill = () => used() / size();
  const isLoot = (s) => !!(s && LOOT[s.id]);
  const lootValue = (S = bagSlots()) => S.reduce((a, s) => a + (isLoot(s) ? LOOT[s.id].v * s.n : 0), 0);
  function dropLoot() { const S = bagSlots(); let v = 0; for (let i = 0; i < S.length; i++) if (isLoot(S[i])) { v += LOOT[S[i].id].v * S[i].n; S[i] = null; } api.persist(); look(); return v; }
  // при аресте забирают всё незаконное: товар, стволы, патроны
  function confiscate() {
    const v = dropLoot(), S = bagSlots(); let guns = 0;
    for (let i = 0; i < S.length; i++) if (S[i] && (WEAPONS[S[i].id] || S[i].id === "charge" || S[i].id === "jammer" || S[i].id === "mask")) { if (WEAPONS[S[i].id]) guns++; S[i] = null; }
    for (let i = 0; i < HANDS; i++) if (C.hands[i]) { guns++; C.hands[i] = null; }
    C.ammo = {}; C.armor = 0; X.guns?.select(-1); api.persist(); look();
    return { v, guns };
  }
  function giveWeapon(id, mag = WEAPONS[id].mag || 0) {
    const i = C.hands.findIndex((h) => !h);
    if (i >= 0) { C.hands[i] = { id, mag }; api.persist(); X.guns?.select(i); return true; }
    return add(id, 1, { mag }) > 0;
  }
  // забрать находку: новый ствол в свободную руку, остальное в сумку. Вернёт, сколько взял
  function grab(s) { if (WEAPONS[s.id] && !hasWeapon(s.id)) { const i = C.hands.indexOf(null); if (i >= 0) { C.hands[i] = { id: s.id, mag: s.mag || 0 }; return 1; } } return put(bagSlots(), s.id, s.n || 1, s.mag !== undefined ? { mag: s.mag } : undefined); }
  const hasWeapon = (id) => C.hands.some((h) => h?.id === id) || count(id) > 0;
  const ammoRoom = (t) => Math.max(0, AMMO_MAX - (C.ammo[t] || 0)); // сколько ещё унесём
  const addAmmo = (t, n) => { const k = Math.min(n, ammoRoom(t)); C.ammo[t] = (C.ammo[t] || 0) + k; api.persist(); return k; };
  function setBag(kind) {
    const old = bagSlots().filter(Boolean);
    if (kind === "huge") { C.bag.big = true; C.bag.kind = "heist"; } else { C.bag.big = false; C.bag.kind = kind; } C.bag.slots = []; const S = bagSlots();
    old.forEach((s, i) => { if (i < S.length) S[i] = s; });
    api.persist(); look();
  }
  const look = () => X.onBag?.();

  // ───────── окно ─────────
  const $ = (s) => document.querySelector(s);
  const ui = { wrap: $("#inv"), title: $("#inv-title"), sub: $("#inv-sub"), hands: $("#inv-hands"), bag: $("#inv-bag"), other: $("#inv-other"), otherBox: $("#inv-other-box"), otherTitle: $("#inv-other-title"), pocket: $("#inv-pocket"), info: $("#inv-info"), wear: $("#inv-wear"), pocketT: $("#inv-pocket-t"), all: $("#inv-all"), back: $("#inv-back"), oSub: $("#inv-other-sub"), oPic: $("#inv-other-pic"), oBag: $("#inv-other-bag") };
  let opened = false, other = null, sel = null; // sel: {box:"bag"|"hands"|"other"|"pocket", i}
  const boxOf = (b) => (b === "bag" ? bagSlots() : b === "hands" ? C.hands : b === "other" ? other?.slots() : null);
  // цвет ячейки по цене: сразу видно, что тащить первым
  const rar = (id) => { if (STUFF[id]) return id === "cash" ? 1 : 0; const v = LOOT[id]?.v ?? GEAR[id]?.v ?? (WEAPONS[id] ? WEAPONS[id].price / 6 : 0); return v < 100 ? 0 : v < 320 ? 1 : v < 800 ? 2 : v < 2000 ? 3 : 4; };
  const FULL = 30, XS = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const tile = (id, icon, label, count) => { const b = document.createElement("button"); b.className = "slot" + (sel?.box === "pocket" && sel.i === id ? " on" : ""); b.setAttribute("aria-label", label); b.title = label; const im = document.createElement("img"); im.src = icon.includes("/") ? icon : X.items.icon(icon); im.alt = ""; im.draggable = false; b.append(im); if (count !== undefined) { const n = document.createElement("i"); n.textContent = count; b.append(n); } return b; };
  function cell(box, i, s) {
    const b = document.createElement("button");
    b.className = "slot" + (sel && sel.box === box && sel.i === i ? " on" : "") + (box === "hands" ? " slot-gun" : "") + (s ? " r" + rar(s.id) : " empty");
    b.dataset.box = box; b.dataset.i = i;
    if (s) {
      b.setAttribute("aria-label", nameOf(s.id) + (s.n > 1 ? ", " + s.n : "")); b.title = nameOf(s.id);
      const im = document.createElement("img"); im.src = X.items.icon(s.id); im.alt = ""; im.draggable = false; b.append(im);
      const W = WEAPONS[s.id];
      if (s.n > 1 || (W && W.mag)) { const n = document.createElement("i"); n.textContent = W ? `${s.mag ?? 0}/${C.ammo[W.ammo] || 0}` : s.n.toLocaleString("ru"); b.append(n); }
    } else b.setAttribute("aria-label", "Пустой слот");
    if (box === "hands") { const k = document.createElement("small"); k.textContent = i + 1; b.append(k); }
    if (s && box !== "other") bound(b, X.binds?.id("bag", s.id));
    return b;
  }
  // клавиша, на которой висит вещь, видна в углу ячейки
  function bound(b, id) { if (!id) return; b.dataset.bind = id; const k = X.binds.key(id); if (k) { const t = document.createElement("u"); t.textContent = X.binds.label(k); b.append(t); } }
  function draw() {
    const S = bagSlots(), v = lootValue();
    ui.wrap.classList.toggle("big", S.length > 60); ui.title.textContent = BAGS[bagKind(C)].n;
    ui.sub.textContent = `Занято ${used()} из ${size()}. ${v ? `Товара на ${fmt(v)}` : "Товара пока нет"}`;
    ui.hands.replaceChildren(...C.hands.map((h, i) => cell("hands", i, h)));
    const closed = []; for (let i = S.length; i < FULL; i++) { const x = document.createElement("div"); x.className = "slot-x"; x.innerHTML = XS; x.title = "Откроется с сумкой побольше"; closed.push(x); }
    ui.bag.replaceChildren(...S.map((s, i) => cell("bag", i, s)), ...closed);
    // броня, сумка на спине и маска
    const wr = (id, icon, label, count, on, desc, use, act) => { const b = tile(id, icon, label, count); if (!on) b.classList.add("ghost"); b.addEventListener("click", () => { sel = { box: "pocket", i: id, name: label, desc, use, act }; draw(); }); return b; };
    ui.wear.replaceChildren(
      wr("w-arm", C.armor > 50 ? "vest2" : "vest1", "Броня", C.armor > 0 ? Math.round(C.armor) : undefined, C.armor > 0, C.armor > 0 ? `Осталось ${Math.round(C.armor)}. Пули сначала снимают её.` : "Брони нет. Жилеты лежат на чёрном рынке."),
      wr("w-bag", "bagIcon", BAGS[bagKind(C)].n, undefined, bagKind(C) !== "pockets", `${BAGS[bagKind(C)].slots} слотов. Сумку побольше продаёт барыга.`),
      ...X.masks.all().map((k) => { const on = C.maskOn && X.masks.cur() === k, b = wr("w-" + k, `./tex/masks/${k}.webp`, X.masks.name(k), undefined, X.masks.has(k), `${MASKS[k].desc[0].toUpperCase()}${MASKS[k].desc.slice(1)}. Быстро надеть или снять: клавиша X.`, () => { if (!X.masks.wear(!on, k)) api.toast("Банданы нет, она лежит на чёрном рынке", 1500); }, on ? "Снять" : "Надеть"); if (on) b.classList.add("r3"); if (X.masks.has(k)) bound(b, X.binds?.id("m", k)); return b; }));
    ui.otherBox.hidden = !other; ui.wrap.classList.toggle("two", !!other);
    if (other) {
      const O = other.slots();
      const pk = other.pack, sum = pk ? O.reduce((a, s) => a + (s ? (s.id === "cash" ? s.n : STUFF[s.id] ? 0 : valueOf(s.id) * s.n) : 0), 0) : 0;
      ui.otherTitle.textContent = pk ? other.title : `${other.title}, ${O.filter(Boolean).length} из ${O.length}`;
      ui.oSub.hidden = !pk; if (pk) ui.oSub.textContent = [other.sub, sum ? `внутри на ${fmt(sum)}` : "пусто"].filter(Boolean).join(". ").replace(/\. (.)/, (m, c) => ". " + c.toUpperCase());
      ui.oPic.hidden = !pk?.kind; if (pk?.kind) ui.oPic.src = X.items.icon(pk.kind, 256);
      ui.oBag.hidden = !pk?.kind; if (pk?.kind) ui.oBag.textContent = pk.up() ? `Надеть, ${BAGS[pk.kind].slots} слотов` : "Рюкзак на продажу";
      ui.wrap.classList.toggle("pack", !!pk);
      ui.other.replaceChildren(...O.map((s, i) => cell("other", i, s)));
      if (pk) { const k = document.createElement("kbd"); k.textContent = "E"; ui.all.replaceChildren(k, "Забрать всё"); } else ui.all.textContent = other.takeOnly ? "Забрать всё" : "Сложить товар"; ui.back.hidden = !!other.takeOnly;
    }
    // мелочь: отмычки, снаряжение, сюжетные вещи
    const P = [];
    const pk = (id, name, n, desc, use, icon) => { const b = tile(id, icon, name, n > 1 ? n : undefined); if (id.startsWith("it-")) bound(b, X.binds?.id("i", id.slice(3))); b.addEventListener("click", () => { sel = { box: "pocket", i: id, name, desc, use }; draw(); }); P.push(b); };
    if (C.picks) pk("picks", "Отмычки", C.picks, "Вскрывают двери, витрины, багажники и сейфы. Ломаются.", null, "picks");
    for (const [k, n] of Object.entries(C.spare || {})) if (n > 0 && BAGS[k]) pk("sp-" + k, BAGS[k].n, n, "Снял с кого-то, лежит сложенный. Барыга возьмёт.", null, k);
    if (C.watches) pk("watches", "Поддельные часы", C.watches, "Впарить туристу с фотоаппаратом.", null, "swiss");
    if (C.goods) pk("goods", "Хабар", 1, `Мелочь с карманки на ${fmt(C.goods)}. Сдаёшь в ломбард или на чёрный рынок.`, null, "chain");
    for (const [t, n] of Object.entries(C.ammo)) if (n > 0 && AMMO[t]) pk("am-" + t, AMMO[t].n, n, "Патроны на поясе, слоты не занимают.", null, "am_" + t);
    for (const [id, n] of Object.entries(C.inv)) { const it = ITEMS[id]; if (it && n > 0) pk("it-" + id, it.name, n, it.desc + ".", it.use ? () => { X.useItem(id); sel = null; } : null, STORY_ICON[id] || "envelope"); }
    ui.pocket.replaceChildren(...P); ui.pocket.hidden = ui.pocketT.hidden = !P.length;
    drawInfo();
  }
  function drawInfo() {
    ui.info.replaceChildren();
    const btn = (label, fn, main) => { const b = document.createElement("button"); b.className = "btn" + (main ? " btn-main" : ""); b.textContent = label; b.addEventListener("click", () => { fn(); api.persist(); look(); draw(); }); return b; };
    const p = document.createElement("p"), row = document.createElement("div"); row.className = "inv-acts";
    const name = document.createElement("b");
    const s = sel && sel.box !== "pocket" ? boxOf(sel.box)?.[sel.i] : null;
    if (sel?.box === "pocket") { name.textContent = sel.name; p.append(name, " " + sel.desc); if (sel.use) row.append(btn(sel.act || "Использовать", sel.use, true)); }
    else if (s) {
      const L = LOOT[s.id], W = WEAPONS[s.id], Q = GEAR[s.id], S = boxOf(sel.box), i = sel.i;
      name.textContent = nameOf(s.id); p.append(name, " ");
      if (L) p.append(`${CATS[L.cat]}, новая стоит ${fmt(L.v)}${s.n > 1 ? " за штуку" : ""}. Продаётся на чёрном рынке, дешевле в ломбарде.`);
      if (W) p.append(W.cls === "melee" ? `Урон ${W.dmg}. ${W.note ? W.note[0].toUpperCase() + W.note.slice(1) + "." : ""}` : `Урон ${W.pel ? W.dmg + "×" + W.pel : W.dmg || "нет, только валит"}, магазин ${W.mag}, ${AMMO[W.ammo].n.toLowerCase()}: ${C.ammo[W.ammo] || 0}.`);
      if (Q) p.append(Q.desc[0].toUpperCase() + Q.desc.slice(1) + "."); if (STUFF[s.id]) p.append(STUFF[s.id].desc);
      if (other && sel.box !== "hands") { const to = sel.box === "bag" ? other.slots() : bagSlots(); if (!(other.takeOnly && sel.box === "bag")) row.append(btn(sel.box === "bag" ? "Положить" : "Забрать", () => shift(S, i, to), true)); }
      if (W && sel.box === "bag") row.append(btn("В руки", () => { let k = C.hands.findIndex((h) => !h); if (k < 0) k = 0; const old = C.hands[k]; C.hands[k] = { id: s.id, mag: s.mag || 0 }; S[i] = old ? { ...old, n: 1 } : null; sel = { box: "hands", i: k }; X.guns?.select(k); }, !other));
      if (W && sel.box === "hands") { row.append(btn("Достать", () => { X.guns?.select(i); close(); }, true)); row.append(btn("Убрать в сумку", () => { if (put(bagSlots(), s.id, 1, { mag: s.mag })) { C.hands[i] = null; X.guns?.select(-1); sel = null; } else api.toast("В сумке нет места", 1200); })); }
      if (Q?.use && sel.box === "bag") row.append(btn(Q.armor ? "Надеть" : "Использовать", () => { if (useGear(s.id)) sel = null; }, !other));
      // большую кучу одним нажатием не выкидываем: сначала спросим
      if (sel.box !== "other") { const many = s.n > 5; if (many) row.append(btn("Выбросить 1 шт.", () => { s.n--; })); row.append(btn(!many ? "Выбросить" : sel.sure ? `Точно все ${s.n}?` : `Выбросить все ${s.n}`, () => { if (many && !sel.sure) { sel.sure = true; return; } S[i] = null; if (sel.box === "hands") X.guns?.select(-1); sel = null; })); }
    } else p.textContent = other ? "Нажми на вещь, чтобы переложить, или перетащи её мышкой." : used() ? "Нажми на вещь, чтобы посмотреть цену, использовать или выбросить. Наведи на неё и нажми клавишу, например R, и она будет срабатывать с этой клавиши." : "Пока пусто. Вещи забираешь с полок в магазинах, из чужих домов и багажников.";
    const id = picked(), at = id && X.binds.key(id); if (id) { const w = X.binds.want === id, b = btn(w ? "Жду клавишу…" : at ? `Клавиша ${X.binds.label(at)}` : "На клавишу", () => X.binds.ask(w ? null : id)); if (w) { b.classList.add("wait"); p.replaceChildren(name, " Нажми любую клавишу, и вещь будет срабатывать с неё." + (at ? " Delete — убрать." : "")); } row.append(b); }
    ui.info.append(p); if (row.children.length) ui.info.append(row);
  }
  // что выбрано из того, что вешается на клавишу
  const picked = () => { if (!sel || !X.binds) return null; if (sel.box === "pocket") return sel.i.startsWith("it-") ? X.binds.id("i", sel.i.slice(3)) : /^w-(?!arm|bag)/.test(sel.i) && X.masks.has(sel.i.slice(2)) ? X.binds.id("m", sel.i.slice(2)) : null; const s = sel.box !== "other" && boxOf(sel.box)?.[sel.i]; return s ? X.binds.id("bag", s.id) : null; };
  // переложить слот целиком
  function shift(A, i, B) {
    const s = A[i]; if (!s) return 0;
    const k = put(B, s.id, s.n, s.mag !== undefined ? { mag: s.mag } : undefined);
    s.n -= k; if (s.n < 1) { A[i] = null; sel = null; }
    if (!k) api.toast("Нет места", 900); else api.sfx.tone?.(520, 0.05, "sine", 0.05);
    return k;
  }
  // перетащили из слота в слот
  function swap(a, i, b, j) {
    const A = boxOf(a), B = boxOf(b); if (!A || !B || (a === b && i === j)) return;
    const s = A[i], t = B[j]; if (!s) return;
    if (b === "hands" && !WEAPONS[s.id]) { api.toast("В руки берут только оружие", 1100); return; }
    if (a === "hands" && t && !WEAPONS[t.id]) return;
    if (other?.takeOnly && b === "other") return;
    if (a === "other" && (STUFF[s.id] || (t && b === "bag" && other?.takeOnly))) { shift(A, i, bagSlots()); api.persist(); look(); draw(); return; } // чужое поверх своего не кладёт
    if (t && t.id === s.id && !WEAPONS[s.id]) { const k = Math.min(s.n, stackOf(s.id) - t.n); t.n += k; s.n -= k; if (!s.n) A[i] = null; }
    else { A[i] = t || null; B[j] = b === "hands" ? { id: s.id, mag: s.mag || 0 } : { ...s, n: s.n || 1 }; }
    if (a === "hands" || b === "hands") X.guns?.select(b === "hands" ? j : -1);
    sel = { box: b, i: j };
    api.sfx.tone?.(520, 0.05, "sine", 0.05); api.persist(); look(); draw();
  }
  ui.wrap.addEventListener("contextmenu", (e) => {
    const b = e.target.closest?.(".slot"); if (!b) return; e.preventDefault(); const box = b.dataset.box, i = +b.dataset.i, s = boxOf(box)?.[i]; if (!s) return;
    if (other && box !== "hands") { if (!(other.takeOnly && box === "bag")) shift(boxOf(box), i, box === "bag" ? other.slots() : bagSlots()); }
    else if (box === "bag" && WEAPONS[s.id]) { const k = Math.max(0, C.hands.findIndex((h) => !h)); swap("bag", i, "hands", k); return; }
    else if (box === "bag" && GEAR[s.id]?.use) useGear(s.id);
    api.persist(); look(); draw();
  });
  let drag = null;
  ui.wrap.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.(".slot"); if (!b?.dataset.box) return; // маски и карманы не таскают: там работает обычный клик
    drag = { box: b.dataset.box, i: +b.dataset.i, x: e.clientX, y: e.clientY, el: b, ghost: null, id: e.pointerId };
  });
  window.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 10 && boxOf(drag.box)?.[drag.i]) { const im = drag.el.querySelector("img"); if (im) { drag.ghost = im.cloneNode(); drag.ghost.className = "slot-ghost"; document.body.append(drag.ghost); } }
    if (drag.ghost) drag.ghost.style.transform = `translate(${e.clientX - 34}px, ${e.clientY - 34}px)`;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (d.ghost) {
      d.ghost.remove();
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".slot");
      if (t && e.type === "pointerup") swap(d.box, d.i, t.dataset.box, +t.dataset.i);
      return;
    }
    if (e.type !== "pointerup" || !boxOf(d.box)?.[d.i]) { if (e.type === "pointerup" && sel) { sel = null; draw(); } return; }
    const again = sel && sel.box === d.box && sel.i === d.i;
    sel = { box: d.box, i: d.i };
    // открыт багажник: второй тап по вещи перекладывает
    if (again && other && d.box !== "hands" && !(other.takeOnly && d.box === "bag")) { shift(boxOf(d.box), d.i, d.box === "bag" ? other.slots() : bagSlots()); api.persist(); look(); }
    draw();
  };
  window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);
  // из чужого рюкзака одним нажатием: сначала сам рюкзак, если он больше своего, потом всё, что влезет
  function grabAll() {
    const A = other.slots(), L = []; let cash = 0, n = 0, left = 0; const w = other.pack.kind ? other.pack.wear() : ""; if (w) L.push(w);
    for (let i = 0; i < A.length; i++) { const s = A[i]; if (!s) continue; const k = grab(s); if (!k) { left++; continue; } if (s.id === "cash") cash += k; else if (WEAPONS[s.id]) L.unshift(WEAPONS[s.id].n); else if (!s.id.startsWith("am_")) n += k; s.n -= k; if (s.n < 1) A[i] = null; else left++; }
    if (cash) L.unshift(`+${fmt(cash)}`); if (n) L.push(`${n} шт. добычи`); sel = null; if (L.length) api.sfx.big?.(); api.persist(); look();
    api.toast(left ? `Не влезло: ${left}. Освободи место или возьми сумку побольше` : L.length ? L.join(", ") : "Тут уже пусто", left ? 2200 : 2400); if (left) draw(); else close();
  }
  addEventListener("keydown", (e) => { if (!opened || !other?.pack || X.binds?.want || keyOf(e) !== "e") return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) grabAll(); }, true);
  ui.oBag.addEventListener("click", () => { if (!other?.pack?.kind) return; const t = other.pack.wear(); api.toast(t[0].toUpperCase() + t.slice(1), 1500); look(); draw(); });
  ui.all.addEventListener("click", () => {
    if (!other) return; if (other.pack) { grabAll(); return; }
    const A = other.takeOnly ? other.slots() : bagSlots(), B = other.takeOnly ? bagSlots() : other.slots(); let k = 0;
    for (let i = 0; i < A.length; i++) if (A[i] && (other.takeOnly || isLoot(A[i]))) { const s = A[i], n = put(B, s.id, s.n, s.mag !== undefined ? { mag: s.mag } : undefined); s.n -= n; k += n; if (s.n < 1) A[i] = null; }
    sel = null; api.toast(k ? `Переложено вещей: ${k}` : "Нечего или некуда класть", 1200); api.persist(); look(); draw();
  });
  ui.back.addEventListener("click", () => {
    if (!other) return; const A = other.slots(), B = bagSlots(); let k = 0;
    for (let i = 0; i < A.length; i++) if (A[i]) { const s = A[i], n = put(B, s.id, s.n, s.mag !== undefined ? { mag: s.mag } : undefined); s.n -= n; k += n; if (s.n < 1) A[i] = null; }
    sel = null; api.toast(k ? `Забрал вещей: ${k}` : "В сумке нет места", 1200); api.persist(); look(); draw();
  });
  function open(o = null) { other = o; sel = null; opened = true; X.binds?.drop(); X.pause(true); ui.wrap.hidden = false; draw(); }
  function close() { if (!opened) return; opened = false; const o = other; other = null; ui.wrap.hidden = true; X.pause(false); api.persist(); o?.onClose?.(); }
  $("#inv-close").addEventListener("click", close);
  ui.wrap.addEventListener("click", (e) => { if (e.target === ui.wrap) close(); });
  window.addEventListener("keydown", (e) => { if (opened && (["escape", "tab", "i"].includes(keyOf(e)))) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);

  function useGear(id) {
    const g = GEAR[id]; if (!g?.use) return false;
    if (g.armor) { if (C.armor >= g.armor) { api.toast("Броня и так целая", 1100); return false; } C.armor = g.armor; api.toast(`${g.n}: броня ${g.armor}`, 1300); }
    else { if (C.hp >= 100) { api.toast("Ты и так цел", 1000); return false; } C.hp = id === "medkit" ? 100 : Math.min(100, C.hp + 40); api.toast(`Подлатался, здоровье ${Math.round(C.hp)}`, 1300); }
    api.sfx.coin?.(); take(id, 1); return true;
  }
  return {
    add, take, grab, count, put, room, bagSlots, stashSlots, trunkSlots, trunkSize, shrinkTrunk, used, size, fill, lootValue, dropLoot, confiscate, giveWeapon, hasWeapon, addAmmo, ammoRoom, setBag, useGear, isLoot,
    open, close, get opened() { return opened; }, redraw: () => { if (opened) draw(); }, picked,
    openStash: () => open({ title: "Схрон", slots: stashSlots }),
    openTrunk: (id, name) => open({ title: "Багажник «" + name + "»", slots: () => trunkSlots(id) }),
  };
}
