// «Арсенал»: онлайн-магазин стволов и экипировки. Экран как у гардероба: слева вещи с картинками, справа твой герой с выбранной вещью.
// Платишь сразу, забираешь у любого барыги. Оплаченное лежит в C.orders (это поле есть только на компе) и при аресте не пропадает.
//
// createArmory(X, { makeHuman, pose, look, kit: { post, TX, cars3d }, setRender, onOpen, onClose }) → { open, take, count, lines }
import { WEAPONS, AMMO, AMMO_MAX, GEAR, MASKS, BAGS, BAG_ORDER, bagKind, endless } from "./items.js";
import { ITEMS } from "./story.js";
import { studio, tall } from "./fitting.js";

const TABS = [
  ["guns", "Стволы", [["Пистолеты", ["w:pm", "w:nagan", "w:tt", "w:glock", "w:deagle"]], ["Автоматы", ["w:uzi", "w:aksu", "w:ak"]], ["Дробовики", ["w:sawn", "w:pump"]], ["Без крови", ["w:taser", "w:osa"]]]],
  ["cold", "Холодное", [["", ["w:knife", "w:bat", "w:crowbar"]]]],
  ["ammo", "Патроны", [["", Object.keys(AMMO).map((k) => "a:" + k)]]],
  ["gear", "Снаряга", [["Броня", ["g:vest1", "g:vest2"]], ["Аптечка и энергетики", ["g:bandage", "g:medkit", "i:energy", "i:turbo"]], ["Для дела", ["p:picks", "g:jammer", "g:charge", "i:smoke"]]]],
  ["bags", "Сумки", [["", BAG_ORDER.slice(1).map((k) => "b:" + k)]]],
  ["masks", "Маски", [["", Object.keys(MASKS).map((k) => "m:" + k)]]],
  ["order", "Заказ", []],
];
// куда смотрит камера: высота, метров в кадре, поворот героя
const VIEW = { w: [1.16, 1.42, 0.5], m: [1.6, 0.74, 0.35], b: [1.12, 1.5, Math.PI + 0.55], prop: [0.98, 1.15, 0.5], full: [0.91, 2.2, 0.35] };
const PICKS = 5, up = (s) => s[0].toUpperCase() + s.slice(1);

export function createArmory(X, o) {
  const { THREE, C, api, fmt, bag, items } = X, { post, TX, cars3d } = o.kit, orders = () => (C.orders ||= []);
  const cart = new Map(); let cur = "w:pm", tab = "guns"; // корзина и выбранная вещь помнятся, пока игра запущена
  const level = () => X.market.level(), waits = (k) => orders().find((q) => q.k === k)?.n || 0;

  // ───────── что за вещь ─────────
  function info(k) {
    const t = k[0], id = k.slice(2);
    if (t === "w") { const w = WEAPONS[id]; return { t, id, n: w.n, v: w.price, lvl: w.lvl || 1, max: 3, pic: id, have: bag.hasWeapon(id) ? "есть" : "", text: `${w.note ? up(w.note) + ". " : ""}${w.ammo ? `Патроны: ${AMMO[w.ammo].n.toLowerCase()}, у тебя ${C.ammo[w.ammo] || 0}. Полный магазин в комплекте.` : "Патронов не просит."}` }; }
    if (t === "a") { const a = AMMO[id]; const free = Math.floor(bag.ammoRoom(id) / a.pack) - waits(k); return { t, id, n: a.n, v: a.price, max: Math.max(0, Math.min(10, free)), done: free < 1 ? "больше не унести" : "", pic: "am_" + id, have: C.ammo[id] ? `у тебя ${C.ammo[id]}` : "", text: `В пачке ${a.pack} штук. Лежат на поясе, места в сумке не занимают.` }; }
    if (t === "b") { const b = BAGS[id], own = BAG_ORDER.indexOf(id) <= BAG_ORDER.indexOf(bagKind(C)); return { t, id, n: b.n, v: b.price, lvl: b.lvl || 1, max: 1, pic: id, done: own ? (bagKind(C) === id ? "на спине" : "есть лучше") : waits(k) ? "ждёт у барыги" : "", have: `${b.slots} слотов`, text: `${b.slots} слотов. Всё, что лежит в старой сумке, переложишь сразу.` }; }
    if (t === "m") { const m = MASKS[id], own = X.masks.has(id); return { t, id, n: X.masks.name(id), v: m.v, max: 1, img: `./tex/masks/${id}.webp`, done: own ? "есть" : waits(k) ? "ждёт у барыги" : "", have: "", text: `${up(m.desc)}. Надевается кнопкой X.` }; }
    if (t === "g") { const g = GEAR[id]; return { t, id, n: g.n, v: g.v, max: endless(id) ? 200 : 6, pic: id, have: bag.count(id) ? `в сумке ${bag.count(id)}` : "", text: up(g.desc) + "." }; }
    if (t === "p") return { t, id, n: "Отмычки", v: 350, max: 10, pic: "picks", have: `у тебя ${C.picks || 0}`, text: `${PICKS} штук в наборе. Вскрывают двери, витрины, багажники и сейфы.` };
    const it = ITEMS[id]; return { t, id, n: it.name, v: it.price, max: 10, pic: id === "smoke" ? "smoke" : id, have: C.inv[id] ? `у тебя ${C.inv[id]}` : "", text: up(it.desc) + "." };
  }
  const total = () => [...cart].reduce((a, [k, n]) => a + info(k).v * n, 0), count = () => orders().reduce((a, q) => a + q.n, 0), lines = () => orders().map((q) => info(q.k).n + (q.n > 1 ? ` × ${q.n}` : ""));

  // ───────── выдача у барыги: сначала сумка, в неё лягут остальные вещи ─────────
  function give(k) {
    const t = k[0], id = k.slice(2);
    if (t === "w") { if (!bag.giveWeapon(id)) return false; const w = WEAPONS[id]; if (w.ammo) bag.addAmmo(w.ammo, w.mag); return true; }
    if (t === "a") { if (bag.ammoRoom(id) < AMMO[id].pack) return false; bag.addAmmo(id, AMMO[id].pack); return true; }
    if (t === "b") { if (BAG_ORDER.indexOf(id) > BAG_ORDER.indexOf(bagKind(C))) bag.setBag(id); return true; }
    if (t === "m") { if (id === "bandana") return bag.add("mask", 1) > 0; const L = (C.masks ||= []); if (!L.includes(id)) L.push(id); return true; }
    if (t === "g") { if (GEAR[id].armor && !(C.armor > 0)) { C.armor = GEAR[id].armor; return true; } return bag.add(id, 1) > 0; }
    if (t === "p") { C.picks = (C.picks || 0) + PICKS; return true; }
    C.inv[id] = (C.inv[id] || 0) + 1; return true;
  }
  function take() {
    const L = orders().slice().sort((a, b) => (b.k[0] === "b") - (a.k[0] === "b")), left = [], got = []; if (!L.length) return;
    for (const q of L) { let n = q.n, id = q.k.slice(2); while (n > 0 && give(q.k)) { n--; if (n && q.k[0] === "g" && endless(id) && !(GEAR[id].armor && !(C.armor > 0))) n -= bag.add(id, n); } if (n < q.n) got.push(info(q.k).n + (q.n - n > 1 ? ` × ${q.n - n}` : "")); if (n) left.push({ k: q.k, n }); }
    C.orders = left; X.guns?.select(-1); X.onBag?.(); api.persist(); if (got.length) api.sfx.big(); else api.sfx.hit?.();
    // что осталось и почему: патроны упёрлись в пояс, остальное не влезло в сумку. Лишнее из сумки барыга может закинуть домой
    const name = (q) => info(q.k).n + (q.n > 1 ? ` × ${q.n}` : ""), belt = left.filter((q) => q.k[0] === "a"), full = left.filter((q) => q.k[0] !== "a"), S = bag.stashSlots(), home = full.some((q) => bag.room(S, slotId(q.k)) > 0), text = [];
    if (got.length) text.push(`Забрал: ${got.join(", ")}.`); if (belt.length) text.push(`${belt.map(name).join(", ")}: на поясе уже почти ${AMMO_MAX}, больше не унести. Отстреляешь и заберёшь.`); if (full.length) text.push(`В сумку не влезло: ${full.map(name).join(", ")}. Освободи место и возвращайся, полежит.`);
    X.dialog({ title: got.length ? "Заказ у тебя" : full.length ? "Сумка забита" : "Патронов под завязку", text: text.join(" "), options: [{ label: "Понял", main: true }, ...(home ? [{ label: "Закинь мне домой", sub: "положит в схрон", fn: () => { let k = 0; for (const q of full) { const id = slotId(q.k), n = bag.put(S, id, q.n, WEAPONS[id] ? { mag: WEAPONS[id].mag || 0 } : undefined); q.n -= n; k += n; } C.orders = left.filter((q) => q.n > 0); api.persist(); api.sfx.big(); api.toast(C.orders.some((q) => q.k[0] !== "a") ? "Что влезло, уже в схроне. Остальное ждёт тут" : "Всё в схроне дома", 1800); } }] : [])] });
  }
  const slotId = (k) => (k === "m:bandana" ? "mask" : k.slice(2)); // как вещь называется в слоте

  // ───────── экран ─────────
  function open(at) {
    const S = studio(THREE), renderer = X.kit.renderer, first = X.market.points()[0]; if (at) { tab = at; const g = TABS.find((t) => t[0] === at)?.[2][0]; if (g) cur = g[1][0]; } o.onOpen();
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const btn = (label, fn, main) => { const b = el("button", "map-btn" + (main ? " on" : ""), label); b.addEventListener("click", fn); return b; };
    const root = el("section", "salon fitr arms cover"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Арсенал, онлайн-магазин");
    const head = el("div", "salon-head"), tabs = el("div", "salon-tabs"); tabs.setAttribute("role", "tablist"); head.append(el("h2", "", "Арсенал"), tabs);
    const cash = el("span", "salon-cash"), list = el("div", "salon-list"), card = el("div", "salon-card"), foot = el("div", "salon-foot"), close = btn("Закрыть", () => shut()); close.prepend(el("kbd", "", "Esc")); foot.append(close, el("span", "fitr-hint", "Крути мышкой, колесо приближает. Заказ забираешь у любого барыги"));
    root.append(head, cash, list, card, foot); document.body.append(root); document.body.classList.add("salon-on");

    let alive = true, spin = 0.5, aimTo = 0.5, vel = 0, drag = null, zoom = 1, worn = null, prop = null, raise = 0, aim = 0, sw = 0; const view = [...VIEW.w], hold = { id: null, g: null };
    const bagNow = bagKind(C) === "pockets" ? null : bagKind(C);
    // герой в своей одежде: примеряет сумку, маску или берёт в руки ствол. Мелочь показываем саму, крупно
    function dress() {
      const i = info(cur), key = `${i.t === "b" ? i.id : bagNow}|${i.t === "m" ? i.id : ""}`;
      if (key !== worn) { worn = key; if (hold.g) hold.g.parent?.remove(hold.g); if (S.hero) { S.turn.remove(S.hero.root); S.hero.dispose?.(); } S.hero = o.makeHuman({ ...o.look(C.wardrobe.wear, C.wardrobe.body), bag: i.t === "b" ? i.id : bagNow, mask: i.t === "m" ? i.id : null, lodDist: 1000 }); S.turn.add(S.hero.root); }
      if (prop) { S.turn.remove(prop); prop = null; } const small = "agpi".includes(i.t); S.hero.root.visible = !small;
      if (small) { const m = items.model(i.pic), b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), k = 0.66 / Math.max(z.x, z.y, z.z); m.position.sub(c); prop = new THREE.Group(); const q = new THREE.Group(); q.add(m); q.scale.setScalar(k); q.position.y = 0.98; q.rotation.set(-0.16, Math.PI, 0); prop.add(q); m.traverse((e) => { if (e.isMesh) e.castShadow = true; }); S.turn.add(prop); }
      X.guns.setHold(hold, i.t === "w" ? i.id : null); raise = i.t === "w" ? 2.4 : 0; sw = 0;
      const V = VIEW[small ? "prop" : i.t] || VIEW.full; aimTo = V[2]; zoom = 1;
    }

    // ───────── кадр ─────────
    const LK = { exposure: 1.0, dusk: 0, night: 0, bloom: 0.15, thr: 1.2, sat: 1.05, ao: 0.9, sun: null, sunC: null };
    function render(now, dt) {
      if (!alive) return; const wet = TX.U.uWet?.value, snow = TX.U.uSnow?.value; if (TX.U.uWet) TX.U.uWet.value = 0; if (TX.U.uSnow) TX.U.uSnow.value = 0; cars3d.setEnv(1, 0); const i = info(cur), k = 1 - Math.exp(-dt * 6);
      if (aimTo != null) { const d = Math.atan2(Math.sin(aimTo - spin), Math.cos(aimTo - spin)); spin += d * k; if (Math.abs(d) < 0.01) aimTo = null; } else if (!drag) { vel *= Math.exp(-dt * 3); spin += (vel + (prop ? 0.45 : 0)) * dt; }
      S.turn.rotation.y = spin; if (S.hero) { o.pose(S.hero, 0, false, false, 0, 0); S.hero.root.updateMatrixWorld(true); } const T = S.hero && !prop ? tall(S.hero) : 1;
      if (hold.id && S.hero) { const w = WEAPONS[hold.id]; raise = Math.max(0, raise - dt); aim += ((raise > 0 && w.cls !== "melee" ? 1 : 0) - aim) * Math.min(1, dt * 7); if (sw > 0) { sw += dt * 1.9; if (sw >= 1) sw = 0; } if (aim > 0.3) S.hero.head.rotation.x *= 1 - aim; X.guns.holdPose(S.hero, hold, { aim, pitch: 0, kick: 0, mv: false, ph: now / 900, run: false, sw, rel: 0, dt }); }
      const V = VIEW[prop ? "prop" : i.t] || VIEW.full, F = VIEW.full; for (const q of [0, 1]) view[q] += (F[q] + (V[q] - F[q]) * zoom - view[q]) * k;
      const w = innerWidth, h = innerHeight, cam = S.cam, x0 = list.getBoundingClientRect().right, x1 = card.getBoundingClientRect().left, y1 = h - 58, y0 = innerWidth < 1700 ? 112 : 64, fh = Math.max(160, y1 - y0), D = (view[1] / 2 / Math.tan((cam.fov * Math.PI) / 360)) * (h / fh), mid = x1 > x0 + 160 ? (x0 + x1) / 2 : x0 + (w - x0) * 0.42;
      cam.aspect = w / h; cam.setViewOffset(w, h, w / 2 - mid, h / 2 - (y0 + fh / 2), w, h); cam.position.set(0, view[0] * T + D * 0.07, -D); cam.lookAt(0, view[0] * T, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (post.render(S.s, cam, LK) !== false) root.classList.remove("cover");
      if (TX.U.uWet) TX.U.uWet.value = wet; if (TX.U.uSnow) TX.U.uSnow.value = snow;
    }
    root.addEventListener("pointerdown", (e) => { if (e.target !== root) return; aimTo = null; drag = { x: e.clientX, id: e.pointerId }; try { root.setPointerCapture(e.pointerId); } catch { /* не страшно */ } });
    root.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; drag.x = e.clientX; spin += dx * 0.01; vel = Math.max(-4, Math.min(4, dx * 0.4)); });
    for (const t of ["pointerup", "pointercancel"]) root.addEventListener(t, (e) => { if (drag?.id === e.pointerId) drag = null; });
    root.addEventListener("wheel", (e) => { if (e.target.closest?.(".salon-list, .fitr-buy")) return; e.preventDefault(); zoom = Math.max(0, Math.min(1.35, zoom - Math.sign(e.deltaY) * 0.2)); }, { passive: false });

    // ───────── карточка выбранной вещи и корзина ─────────
    const bar = (n, v, t) => { const b = el("div", "s-bar"), i = el("i"), k = el("i"); k.style.width = Math.max(3, Math.min(100, v * 100)) + "%"; i.append(k); b.append(el("span", "", n), el("b", "", t), i); return b; };
    function put(k, n) { const i = info(k), v = Math.max(0, Math.min(i.max, (cart.get(k) || 0) + n)); if (v) cart.set(k, v); else cart.delete(k); draw(); }
    function drawCard() {
      const i = info(cur), n = cart.get(cur) || 0, lock = level() < (i.lvl || 1), parts = [];
      if (tab !== "order") {
        parts.push(el("h3", "", i.n)); if (i.t === "w") { const w = WEAPONS[i.id]; parts.push(bar("Урон", (w.dmg * (w.pel ? w.pel * 0.6 : 1)) / 95, w.stun ? "валит" : w.pel ? `${w.dmg} × ${w.pel}` : w.dmg)); if (w.cls !== "melee") parts.push(bar("Дальность", w.rng / 120, `${w.rng} м`), bar("Магазин", w.mag / 32, w.mag)); parts.push(bar(w.cls === "melee" ? "Скорость" : "Скорострельность", w.cls === "melee" ? w.rpm / 120 : w.rpm / 640, w.rpm)); }
        if (i.t === "b") parts.push(bar("Слоты", BAGS[i.id].slots / 180, BAGS[i.id].slots)); if (i.t === "m") parts.push(bar("Прячет от розыска", (1 - MASKS[i.id].hide) * 1.8, `на ${Math.round((1 - MASKS[i.id].hide) * 100)}%`)); parts.push(el("p", "", i.text));
        const r = el("div", "map-row"); if (i.t === "w") r.append(btn(WEAPONS[i.id].cls === "melee" ? "Ударить" : "Прицелиться", () => { if (WEAPONS[i.id].cls === "melee") sw = sw || 0.001; else raise = 2.6; }));
        const add = btn(i.done ? up(i.done) : lock ? `С ${i.lvl} уровня` : n >= i.max ? "Больше не дадут" : `В корзину за ${fmt(i.v)}`, () => put(cur, 1), !cart.size); add.disabled = !!i.done || lock || n >= i.max; r.append(add); if (i.t === "g" && endless(i.id)) { const ten = btn(`Сразу 10 за ${fmt(i.v * 10)}`, () => put(cur, 10)); ten.disabled = n >= i.max; r.append(ten); } parts.push(r);
      }
      if (cart.size) {
        const l = el("div", "fitr-buy"); for (const [k, q] of cart) { const g = info(k), p = el("p"), x = el("button", "", q > 10 ? "Минус 10" : q > 1 ? "Минус один" : "Убрать"); x.addEventListener("click", () => put(k, q > 10 ? -10 : -1)); p.append(el("span", "", g.n + (q > 1 ? ` × ${q}` : "")), el("b", "", fmt(g.v * q)), x); l.append(p); }
        const sum = total(), pay = btn(sum > X.money() ? `Не хватает ${fmt(sum - X.money())}` : `Заказать за ${fmt(sum)}`, buy, true); pay.disabled = sum > X.money(); const r = el("div", "map-row"); r.append(pay); parts.push(el("h3", "arms-cart", "Корзина"), l, r);
      } else if (tab === "order") parts.push(el("h3", "", "Корзина пустая"), el("p", "", "Выбери вещи в соседних разделах, заказать можно всё разом."));
      card.replaceChildren(...parts); cash.textContent = fmt(X.money());
    }
    function buy() {
      const sum = total(); if (!cart.size || !X.pay(sum)) return; const L = orders(); for (const [k, n] of cart) { const q = L.find((e) => e.k === k); if (q) q.n += n; else L.push({ k, n }); }
      cart.clear(); api.persist(); api.sfx.big(); X.event?.("buy:arms"); tab = "order"; draw();
    }

    // ───────── витрина ─────────
    function tile(k) {
      const i = info(k), n = cart.get(k) || 0, lock = level() < (i.lvl || 1), b = el("button", "s-card" + (cur === k ? " on" : "") + (lock ? " lock" : "")), im = el("img"); im.alt = ""; im.draggable = false; im.src = i.img || items.icon(i.pic, 256);
      b.append(im, el("b", "", i.n), el("span", i.done || i.have ? "own" : "", i.done || (lock ? `с ${i.lvl} уровня` : fmt(i.v)) + (i.have ? `, ${i.have}` : ""))); if (n) b.append(el("em", "", n)); b.addEventListener("click", () => { cur = k; dress(); draw(); }); return b;
    }
    function drawOrder() {
      const L = orders(); list.append(el("p", "s-note", L.length ? "Оплачено и ждёт у барыги. Зайди в любой чёрный рынок и подойди к столу." : "Оплаченных заказов нет.")); if (!L.length) return;
      const g = el("div", "s-grid"); for (const q of L) { const i = info(q.k), b = el("div", "s-card"), im = el("img"); im.alt = ""; im.src = i.img || items.icon(i.pic, 256); b.append(im, el("b", "", i.n), el("span", "own", `${q.n} шт., оплачено`)); g.append(b); } list.append(g, el("h3", "", "Где забрать"));
      for (const { m, d } of X.market.points().slice(0, 4)) { const r = el("div", "arms-go"); r.append(el("b", "", m.name), el("span", "", `${m.addr ? m.addr + ", " : ""}${d < 1000 ? Math.round(d) + " м" : (d / 1000).toFixed(1) + " км"}`), btn("Проложить путь", () => { shut(); X.markXZ(m.x, m.z, "Забрать заказ: " + m.name); })); list.append(r); }
    }
    function draw() {
      tabs.replaceChildren(...TABS.map(([k, n]) => { const c = k === "order" ? count() : 0, b = el("button", "s-tab" + (tab === k ? " on" : "")); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", tab === k); b.append(el("span", "", c ? `${n}: ${c}` : n)); b.addEventListener("click", () => { if (tab === k) return; tab = k; list.scrollTop = 0; const g = TABS.find((t) => t[0] === k)[2][0]; if (g) { cur = g[1][0]; dress(); } draw(); }); return b; }));
      const keep = list.scrollTop; list.replaceChildren(); if (tab === "order") drawOrder(); else for (const [n, L] of TABS.find((t) => t[0] === tab)[2]) { if (n) list.append(el("h3", "", n)); const g = el("div", "s-grid"); g.append(...L.map(tile)); list.append(g); } list.scrollTop = keep; drawCard();
    }
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); shut(); } }; addEventListener("keydown", onKey, true);
    function shut() {
      if (!alive) return; alive = false; removeEventListener("keydown", onKey, true); root.remove(); document.body.classList.remove("salon-on"); X.guns.setHold(hold, null); if (prop) S.turn.remove(prop); o.setRender(null);
      if (S.hero) { S.turn.remove(S.hero.root); S.hero.dispose?.(); S.hero = null; } if (S.key.shadow.map) { S.key.shadow.map.dispose(); S.key.shadow.map = null; } o.onClose();
      if (count() && first && !X.hasWay()) X.markXZ(first.m.x, first.m.z, "Забрать заказ: " + first.m.name);
    }
    dress(); draw(); o.setRender(render); return { close: shut, get hold() { return hold; }, pick: (k) => { cur = k; dress(); draw(); }, put, buy, tab: (t) => { tab = t; draw(); }, ready: () => renderer.info.render.calls };
  }
  return { open, take, count, lines, info, cart };
}
