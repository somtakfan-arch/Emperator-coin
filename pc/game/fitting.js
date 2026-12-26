// Примерочная для компа: та же серая студия, что и у тачек. Слева вещи 100 брендов с картинками, справа твой персонаж
// в выбранном образе. Мышкой крутишь, колесом приближаешь, покупаешь всё разом. Тут же внешность.
//
// openFitting({ THREE, makeHuman, pose, C, mode: "shop" | "closet", money, fmt, look(draft, body), kit, onDone(draft, body, toBuy), onClose, setRender })

import { BRANDS, ITEM_BY_ID, SLOTS, TIERS, brandLine, styleScore, hash } from "./fashion.js";

const SKINS = ["#f0d2b8", "#e2b48f", "#d9a882", "#c08a64", "#8a5a3c", "#5a3a28"];
const HAIRS = ["#1b1410", "#3a2516", "#5f3420", "#6b4426", "#b98a4a", "#d9c08a", "#8a8a8a", "#c8352e", "#2a5fb0", "#e8609a"];
const STYLES = { m: [["knot", "Пучок, бритые виски"], ["short", "Коротко"], ["slick", "Назад"], ["side", "Набок"], ["messy", "Растрёпанные"], ["curly", "Кудри"], ["buzz", "Ёжик"], ["bald", "Лысый"]], f: [["long", "Длинные"], ["wave", "Волнистые"], ["pony", "Хвост"], ["bun", "Пучок"], ["bob", "Каре"], ["short", "Короткие"], ["curly", "Кудри"], ["buzz", "Ёжик"], ["bald", "Лысая"]] };
// куда смотреть: высота, сколько метров в кадре по высоте. Первое для большого вида, второе для картинки вещи
const VIEW = { top: [[1.2, 1.15], [1.2, 0.82, -0.35]], pants: [[0.62, 1.45], [0.53, 1.12, -0.4]], shoes: [[0.2, 0.75], [0.075, 0.42, -0.95]], hat: [[1.62, 0.72], [1.66, 0.4, -0.5]], glasses: [[1.62, 0.56], [1.625, 0.3, -0.45]], chain: [[1.42, 0.72], [1.4, 0.4, -0.18]], body: [[1.55, 0.8], [1.62, 0.42, -0.45]] };
const FULL = [0.91, 2.2];

let S = null; // студия, создаётся один раз
const pics = new Map(), SZ = 264;
export function studio(THREE) {
  if (S) return S;
  const s = new THREE.Scene(), pts = [new THREE.Vector2(0.01, 0), new THREE.Vector2(5, 0)]; for (let i = 1; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * (Math.PI / 2); pts.push(new THREE.Vector2(5 + Math.cos(a) * 3, 3 + Math.sin(a) * 3)); } pts.push(new THREE.Vector2(8, 9));
  const wall = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), new THREE.MeshStandardMaterial({ color: "#9b9ea4", roughness: 0.92, side: THREE.DoubleSide })), disc = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.88, 0.04, 96), new THREE.MeshStandardMaterial({ color: "#74777d", roughness: 0.42, metalness: 0.25 })), rim = new THREE.Mesh(new THREE.TorusGeometry(0.872, 0.006, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#c6ff2e" }));
  wall.receiveShadow = disc.receiveShadow = true; disc.position.y = -0.02; wall.position.y = -0.04; const set = new THREE.Group(); set.add(wall, disc, rim); s.add(set, new THREE.HemisphereLight("#f2f5fa", "#7d7a75", 1.1));
  const key = new THREE.DirectionalLight("#fff4e4", 2.7); key.position.set(-2.4, 4.2, -3.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -1.3, right: 1.3, top: 1.6, bottom: -1.6, near: 0.5, far: 10 }); key.target.position.set(0, 0.9, 0); s.add(key, key.target);
  const a = new THREE.DirectionalLight("#bcd4ff", 1.5); a.position.set(3.4, 2.6, 3.2); s.add(a); const b = new THREE.DirectionalLight("#ffd9b0", 0.7); b.position.set(-3.4, 1.4, 2.4); s.add(b);
  S = { s, set, key, cam: new THREE.PerspectiveCamera(24, 1, 0.1, 40), pc: new THREE.PerspectiveCamera(16, 1, 0.1, 20), turn: new THREE.Group(), stand: new THREE.Group(), hero: null, rt: null, lut: null, hv: new THREE.Vector3() }; s.add(S.turn, S.stand); return S;
}
export const tall = (h) => { h.root.updateMatrixWorld(true); return (S.hv.setFromMatrixPosition(h.head.matrixWorld).y - h.root.position.y) / 1.56; }; // женская фигура ниже: сдвигаем камеру

// ───────── картинка вещи: надеваем её на манекен и снимаем крупно ─────────
// o: { THREE, makeHuman, pose, look(wear, body), kit: { renderer, TX } }. Нужна и примерочной, и магазину в телефоне. root — что прокручивается
export const half = (x) => { const e = (x >> 10) & 31, m = x & 1023; return x & 0x8000 ? 0 : e === 0 ? m * 2 ** -24 : e === 31 ? 65504 : (1 + m / 1024) * 2 ** (e - 15); };
export const tone = (v) => { v *= 0.88; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return Math.max(0, Math.min(255, Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255))); };
export function createShots(o, root) {
  const { THREE, makeHuman, pose } = o, { renderer, TX, HUM } = o.kit, B = HUM.brands, queue = []; let wait = 0; studio(THREE);
  function shoot(k, wear, b, view, cv) {
    const [y, h, a] = view, P = S.pc, D = h / 2 / Math.tan((P.fov * Math.PI) / 360) + 0.12, m = makeHuman({ ...o.look(wear, b), bag: null, lodDist: 1000, single: true }); if (!S.rt) { S.rt = new THREE.WebGLRenderTarget(SZ, SZ, { samples: 4, type: THREE.HalfFloatType }); S.lut = Uint8Array.from({ length: 65536 }, (_, i) => tone(half(i))); }
    m.root.rotation.y = a; S.stand.add(m.root); pose(m, 0, false, false, 0, 0); const Y = y * tall(m); P.position.set(0, Y + D * 0.05, -D); P.lookAt(0, Y, 0); P.updateMatrixWorld(); S.set.visible = S.turn.visible = false;
    const old = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), px = new Uint16Array(SZ * SZ * 4), wet = TX.U.uWet?.value, snow = TX.U.uSnow?.value; if (TX.U.uWet) TX.U.uWet.value = 0; if (TX.U.uSnow) TX.U.uSnow.value = 0; // в студии сухо
    renderer.setRenderTarget(S.rt); renderer.setClearAlpha(0); renderer.clear(); TX.flat(() => renderer.render(S.s, P)); renderer.readRenderTargetPixels(S.rt, 0, 0, SZ, SZ, px); renderer.setRenderTarget(old); renderer.setClearAlpha(ca); if (TX.U.uWet) TX.U.uWet.value = wet; if (TX.U.uSnow) TX.U.uSnow.value = snow;
    S.set.visible = S.turn.visible = true; S.stand.remove(m.root); m.dispose?.();
    const im = new ImageData(SZ, SZ), L = S.lut, d = im.data;
    for (let yy = 0; yy < SZ; yy++) for (let xx = 0; xx < SZ; xx++) { const i = ((SZ - 1 - yy) * SZ + xx) * 4, u = (yy * SZ + xx) * 4; const al = half(px[i + 3]); d[u + 3] = Math.min(255, Math.round(al * 255)); for (let c = 0; c < 3; c++) d[u + c] = al > 0.99 || al < 0.01 ? L[px[i + c]] : tone(half(px[i + c]) / al); }
    pics.set(k, im); if (pics.size > 700) pics.delete(pics.keys().next().value); cv.getContext("2d").putImageData(im, 0, 0);
  }
  const eye = new IntersectionObserver((L) => { for (const e of L) if (e.isIntersecting) { eye.unobserve(e.target); queue.push(e.target); } }, { root, rootMargin: "120px" });
  return {
    // slot — какую часть тела снять; wear и b — что надето на манекене. back: вещь со спины, там большой принт
    pic(slot, wear, b, back) {
      const cv = document.createElement("canvas"); cv.width = cv.height = SZ; const k = [slot, wear[slot], back ? "b" : "", b.female ? "f" : "m", b.skin, slot === "body" || slot === "hat" ? b.hair + b.hairStyle + b.beard : ""].join(), im = pics.get(k); if (im) { cv.getContext("2d").putImageData(im, 0, 0); return cv; }
      const v = VIEW[slot][1]; cv.job = [k, wear, b, back ? [v[0], v[1], Math.PI + 0.42] : v, cv]; cv.item = ITEM_BY_ID.get(wear[slot]); eye.observe(cv); return cv;
    },
    // одна картинка за кадр. Лист бренда ещё едет — вещь подождёт в начале очереди
    step() {
      while (queue.length && wait < 6) { const q = queue.shift(); if (!q.isConnected) continue; const p = q.item && B?.need(q.item.brand); if (p) { wait++; p.then(() => { wait--; queue.unshift(q); }); continue; } shoot(...q.job); return true; } return false;
    },
    clear() { eye.disconnect(); queue.length = 0; }, get left() { return queue.length + wait; },
  };
}

export function openFitting(o) {
  const { THREE, makeHuman, pose, C, fmt } = o, { post, TX, cars3d, HUM } = o.kit, B = HUM.brands, W = C.wardrobe, draft = { ...W.wear }, body = { ...W.body };
  // scope: brands — стена из ста логотипов, brand — вещи одного бренда, all — все вещи подряд, mine — своё
  let tab = "top", scope = o.mode === "shop" ? "brands" : "mine", brand = -1, tier = -1, limit = 48, alive = true, luck = 0;

  // ───────── разметка ─────────
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (label, fn, main) => { const b = el("button", "map-btn" + (main ? " on" : ""), label); b.addEventListener("click", fn); return b; };
  const root = el("section", "salon fitr cover"); root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "Примерочная");
  const head = el("div", "salon-head"), tabs = el("div", "salon-tabs"), filters = el("div", "fitr-f"); tabs.setAttribute("role", "tablist"); head.append(el("h2", "", o.mode === "shop" ? "Примерочная" : "Шкаф"), tabs, filters);
  const cash = el("span", "salon-cash", fmt(o.money())), list = el("div", "salon-list"), card = el("div", "salon-card"), foot = el("div", "salon-foot"), close = btn("Закрыть", () => shut()); close.prepend(el("kbd", "", "Esc")); foot.append(close, el("span", "fitr-hint", "Крути мышкой, колесо приближает")); root.append(head, cash, list, card, foot); document.body.append(root); document.body.classList.add("salon-on");

  // ───────── студия ─────────
  studio(THREE); const shots = createShots(o, list), pic = shots.pic;
  let spin = 0.35, vel = 0, drag = null, zoom = 1, cur = [...FULL];
  function rebuild() { if (S.hero) { S.turn.remove(S.hero.root); S.hero.dispose?.(); } S.hero = makeHuman({ ...o.look(draft, body), lodDist: 1000 }); S.turn.add(S.hero.root); B.hold("fit", Object.values(draft).map((id) => ITEM_BY_ID.get(id)?.brand).filter((b) => b != null)); }

  // ───────── кадр ─────────
  const LK = { exposure: 1.0, dusk: 0, night: 0, bloom: 0.15, thr: 1.2, sat: 1.05, ao: 0.9, sun: null, sunC: null };
  function render(now, dt) {
    if (!alive) return; const wet = TX.U.uWet?.value, snow = TX.U.uSnow?.value; if (TX.U.uWet) TX.U.uWet.value = 0; if (TX.U.uSnow) TX.U.uSnow.value = 0; cars3d.setEnv(1, 0);
    shots.step();
    if (!drag) { vel *= Math.exp(-dt * 3); spin += vel * dt; } S.turn.rotation.y = spin; if (S.hero) pose(S.hero, 0, false, false, 0, 0); const T = S.hero ? tall(S.hero) : 1;
    const V = VIEW[tab]?.[0] || FULL, want = [FULL[0] + (V[0] - FULL[0]) * (1 - zoom), FULL[1] + (V[1] - FULL[1]) * (1 - zoom)], k = 1 - Math.exp(-dt * 6); cur[0] += (want[0] - cur[0]) * k; cur[1] += (want[1] - cur[1]) * k;
    const w = innerWidth, h = innerHeight, cam = S.cam, x0 = list.getBoundingClientRect().right, y1 = h - 58, y0 = 40, fh = Math.max(160, y1 - y0), D = (cur[1] / 2 / Math.tan((cam.fov * Math.PI) / 360)) * (h / fh);
    cam.aspect = w / h; cam.setViewOffset(w, h, w / 2 - (x0 + (w - x0) * 0.42), h / 2 - (y0 + fh / 2), w, h); cam.position.set(0, cur[0] * T + D * 0.07, -D); cam.lookAt(0, cur[0] * T, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (post.render(S.s, cam, LK) !== false) root.classList.remove("cover");
    if (TX.U.uWet) TX.U.uWet.value = wet; if (TX.U.uSnow) TX.U.uSnow.value = snow;
  }
  root.addEventListener("pointerdown", (e) => { if (e.target !== root) return; drag = { x: e.clientX, id: e.pointerId }; try { root.setPointerCapture(e.pointerId); } catch { /* не страшно */ } });
  root.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; drag.x = e.clientX; spin += dx * 0.01; vel = Math.max(-4, Math.min(4, dx * 0.4)); });
  for (const t of ["pointerup", "pointercancel"]) root.addEventListener(t, (e) => { if (drag?.id === e.pointerId) drag = null; });
  root.addEventListener("wheel", (e) => { if (e.target.closest?.(".salon-list")) return; e.preventDefault(); zoom = Math.max(0, Math.min(1, zoom + Math.sign(e.deltaY) * 0.2)); }, { passive: false });

  // ───────── карточки ─────────
  const toBuy = () => Object.values(draft).map((id) => ITEM_BY_ID.get(id)).filter((it) => it && !W.owned.includes(it.id));
  function drawCard() {
    const need = toBuy(), cost = need.reduce((a, it) => a + it.price, 0), st = styleScore(draft), bar = el("div", "s-bar"), i = el("i"), k = el("i"); k.style.width = Math.max(3, Math.min(100, st)) + "%"; i.append(k); bar.append(el("span", "", "Стиль"), el("b", "", st), i);
    card.replaceChildren(el("h3", "", need.length ? "Новые вещи" : "Твой образ"), bar); if (need.length) { const l = el("div", "fitr-buy"); for (const it of need) { const p = el("p"), x = el("button", "", "Снять"); x.addEventListener("click", () => { if (W.wear[it.slot]) draft[it.slot] = W.wear[it.slot]; else delete draft[it.slot]; changed(); }); p.append(B.logo(it.brand), el("span", "", it.name), el("b", "", fmt(it.price)), x); l.append(p); } card.append(l); }
    const row = el("div", "map-row"), buy = btn(cost > o.money() ? `Нужно ${fmt(cost)}` : need.length ? `Купить и надеть за ${fmt(cost)}` : "Надеть", () => { if (o.onDone(draft, body, toBuy())) shut(); }, true); buy.disabled = cost > o.money(); row.append(btn("Сбросить", () => { for (const q in draft) delete draft[q]; Object.assign(draft, W.wear); for (const q in body) delete body[q]; Object.assign(body, W.body); changed(); }), buy); card.append(row);
  }
  function drawTabs() { tabs.replaceChildren(...[...SLOTS, ["body", "Внешность"]].map(([k, n]) => { const b = el("button", "s-tab" + (tab === k ? " on" : "")); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", tab === k); b.append(el("span", "", n)); b.addEventListener("click", () => { tab = k; limit = 48; zoom = k === "top" || k === "pants" ? 1 : 0.15; list.scrollTop = 0; drawTabs(); drawList(); }); return b; })); }
  const see = (k) => { if (tab === k) return; tab = k; zoom = k === "top" || k === "pants" ? 1 : 0.15; drawTabs(); }; // камера идёт к вещи, которую надели
  const chip = (t, on, fn) => { const b = el("button", on ? "on" : "", t); b.setAttribute("aria-pressed", !!on); b.addEventListener("click", fn); return b; };
  const grid = (name, L) => { if (name) list.append(el("h3", "", name)); const g = el("div", "s-grid"); g.append(...L); list.append(g); return g; };
  function tile(on, cv, name, sub, mine, fn, logo) { const b = el("button", "s-card" + (on ? " on" : "")); if (logo) b.append(logo); b.append(cv, el("b", "", name), el("span", mine ? "own" : "", sub)); b.addEventListener("click", fn); return b; }

  // ───────── бренды ─────────
  const back = (it) => it.slot === "top" && !/Рубашка|Пиджак|Пальто|Свитер/.test(it.name), many = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
  const goods = (it) => { const own = W.owned.includes(it.id); return tile(draft[it.slot] === it.id, pic(it.slot, { [it.slot]: it.id }, body, back(it)), it.name, scope === "brand" ? (own ? "твоё" : fmt(it.price)) : `${BRANDS[it.brand].name}, ${own ? "твоё" : fmt(it.price)}`, own, () => { if (scope === "brand") see(it.slot); draft[it.slot] = it.id; changed(); }, scope === "brand" ? null : B.logo(it.brand)); };
  const go = (sc, b = -1) => { scope = sc; brand = b; limit = 48; list.scrollTop = 0; drawList(); };
  // лук целиком: верх, низ, обувь и шапка одного бренда, цвета рядом не спорят
  function dressUp(b) {
    luck++; const hue = (it) => { const [r, g, u] = [1, 3, 5].map((i) => parseInt(it.color.slice(i, i + 2), 16) / 255), M = Math.max(r, g, u), m = Math.min(r, g, u); return M - m < 0.12 ? -1 : M === r ? ((g - u) / (M - m) + 6) % 6 : M === g ? (u - r) / (M - m) + 2 : (r - g) / (M - m) + 4; };
    const L = (slot) => b.items.filter((it) => it.slot === slot), pick = (A, k) => A[hash(b.id * 31 + luck * 7, k) * A.length | 0], top = pick(L("top"), 1); if (!top) return; draft.top = top.id; const h = hue(top);
    for (const [slot, k] of [["pants", 2], ["shoes", 3], ["hat", 4]]) { if (top.look === "suit" && slot !== "shoes") { delete draft[slot]; continue; } const A = L(slot), calm = A.filter((it) => { const q = hue(it); return q < 0 || h >= 0 && Math.min(Math.abs(q - h), 6 - Math.abs(q - h)) < 0.45; }), it = pick(calm.length ? calm : A, k); if (it) draft[slot] = it.id; } changed();
  }
  function wall() {
    const g = el("div", "b-wall"); for (const b of BRANDS) { if (tier >= 0 && b.tier !== tier) continue; const x = el("button", "b-tile"), n = b.items.filter((i) => W.owned.includes(i.id)).length; x.style.background = B.pal(b.id).bg; x.append(B.logo(b.id), el("b", "", b.name), el("span", "", n ? `${TIERS[b.tier]}, у тебя ${n}` : TIERS[b.tier])); x.setAttribute("aria-label", `${b.name}: ${brandLine(b)}`); x.addEventListener("click", () => go("brand", b.id)); g.append(x); } list.append(g);
  }
  function shelf() {
    const b = BRANDS[brand], P = B.pal(b.id), h = el("div", "b-head"); h.style.background = P.bg; const w = B.logo(b.id, "word"); w.alt = b.name; h.append(B.logo(b.id), w, B.logo(b.id, "big")); const r = el("div", "b-bar"); r.append(btn("Все бренды", () => go("brands")), btn("Собрать лук", () => dressUp(b), true), el("span", "", `${brandLine(b)}, ${many(b.items.length, "вещь", "вещи", "вещей")} от ${fmt(Math.min(...b.items.map((i) => i.price)))}`)); list.append(h, r);
    const order = [...SLOTS].sort((p, q) => (q[0] === tab) - (p[0] === tab)); for (const [k, n] of order) { const A = b.items.filter((it) => it.slot === k); if (A.length) grid(n, A.map(goods)); }
  }
  function drawList() {
    const keep = list.scrollTop; shots.clear(); filters.replaceChildren(); list.replaceChildren(); if (tab === "body") { drawBody(); list.scrollTop = keep; return; }
    if (o.mode === "shop") { const T = scope === "mine" || scope === "brand" ? [] : TIERS.map((t, k) => chip(t, tier === k, () => { tier = tier === k ? -1 : k; go(scope); })); filters.append(chip("Бренды", scope === "brands" || scope === "brand", () => go("brands")), chip("Все вещи", scope === "all", () => go("all")), chip("Моё", scope === "mine", () => go("mine")), ...(T.length ? [el("i")] : []), ...T); }
    if (scope === "brands") { wall(); list.scrollTop = keep; return; } if (scope === "brand") { shelf(); list.scrollTop = keep; return; }
    const items = (scope === "mine" ? W.owned.map((id) => ITEM_BY_ID.get(id)).filter((it) => it && it.slot === tab) : BRANDS.filter((b) => tier < 0 || b.tier === tier).flatMap((b) => b.items.filter((it) => it.slot === tab))).sort((a, b) => a.price - b.price);
    const L = [tile(!draft[tab], pic(tab, {}, body), "Как было", "без обновки", false, () => { delete draft[tab]; changed(); })];
    for (const it of items.slice(0, limit)) L.push(goods(it));
    grid("", L); if (!items.length) list.append(el("p", "s-note", scope === "mine" ? "Своих вещей тут нет. Загляни в магазин одежды." : "Ничего не нашлось.")); if (items.length > limit) list.append(btn(`Показать ещё ${items.length - limit}`, () => { limit += 60; drawList(); })); list.scrollTop = keep;
  }
  function drawBody() {
    const sw = (name, A, key) => { const g = grid(name, A.map((c) => { const b = el("button", "fitr-sw" + (body[key] === c ? " on" : "")); b.style.background = c; b.setAttribute("aria-label", `${name} ${c}`); b.addEventListener("click", () => { body[key] = c; changed(); }); return b; })); g.className = "fitr-sws"; };
    sw("Кожа", SKINS, "skin"); sw("Волосы", HAIRS, "hair"); grid("Причёска", STYLES[body.female ? "f" : "m"].map(([k, n]) => tile(body.hairStyle === k, pic("body", {}, { ...body, hairStyle: k }), n, "", false, () => { body.hairStyle = k; changed(); })));
    list.append(el("h3", "", "Ещё")); const r = el("div", "map-row"); r.append(btn("Мужская фигура", () => { body.female = false; changed(); }, !body.female), btn("Женская фигура", () => { body.female = true; changed(); }, !!body.female)); if (!body.female) r.append(btn(body.beard ? "Сбрить бороду" : "Отрастить бороду", () => { body.beard = !body.beard; changed(); })); list.append(r, el("p", "s-note", "Внешность меняется бесплатно."));
  }
  function changed() { rebuild(); drawCard(); drawList(); }

  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); shut(); } }; addEventListener("keydown", onKey, true);
  function shut() { if (!alive) return; alive = false; shots.clear(); B.hold("fit", []); removeEventListener("keydown", onKey, true); root.remove(); document.body.classList.remove("salon-on"); o.setRender(null); if (S.hero) { S.turn.remove(S.hero.root); S.hero.dispose?.(); S.hero = null; } if (S.key.shadow.map) { S.key.shadow.map.dispose(); S.key.shadow.map = null; } o.onClose?.(); }
  drawTabs(); drawList(); drawCard(); rebuild(); o.setRender(render); return { close: shut };
}
