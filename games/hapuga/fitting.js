// Примерочная: собираешь образ из вещей 100 брендов и смотришь его на своём персонаже в 3D,
// крутишь пальцем, потом покупаешь всё разом. Тут же внешность: кожа, волосы, причёска, борода.
//
// openFitting({ THREE, makeHuman, pose, C, mode: "shop" | "closet", money, fmt, onDone(draftWear, body, toBuy) })

import { BRANDS, ITEM_BY_ID, SLOTS, TIERS, styleScore } from "./fashion.js";

const SKINS = ["#f0d2b8", "#e2b48f", "#d9a882", "#c08a64", "#8a5a3c", "#5a3a28"];
const HAIRS = ["#1b1410", "#3a2516", "#5f3420", "#6b4426", "#b98a4a", "#d9c08a", "#8a8a8a", "#c8352e", "#2a5fb0", "#e8609a"];
const STYLES = [["knot", "Пучок, бритые виски"], ["short", "Коротко"], ["buzz", "Ёжик"], ["side", "Набок"], ["curly", "Кудри"], ["bald", "Лысый"], ["long", "Длинные"], ["bun", "Пучок"], ["bob", "Каре"], ["pony", "Хвост"]];

let R3 = null; // свой маленький рендер для превью, создаётся один раз

export function openFitting(o) {
  const { THREE, makeHuman, pose, C, fmt } = o;
  const W = C.wardrobe;
  const draft = { ...W.wear };
  const body = { ...W.body };
  let tab = "top", scope = o.mode === "shop" ? "all" : "mine", tier = -1, limit = 60;

  // ── разметка
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const root = el("div", "fit");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Примерочная");
  const head = el("div", "fit-head");
  const title = el("h2", "fit-title", o.mode === "shop" ? "Примерочная" : "Шкаф");
  const close = el("button", "fit-close", "Закрыть");
  head.append(title, close);
  const stage = el("div", "fit-stage");
  const cv = el("canvas", "fit-canvas");
  const hint = el("p", "fit-hint", "Крути пальцем");
  stage.append(cv, hint);
  const sum = el("p", "fit-sum");
  const tabs = el("div", "fit-tabs");
  const filters = el("div", "fit-filters");
  const list = el("div", "fit-list");
  const foot = el("div", "fit-foot");
  const reset = el("button", "btn fit-reset", "Сбросить");
  const buy = el("button", "btn btn-main fit-buy");
  foot.append(reset, buy);
  root.append(head, stage, sum, tabs, filters, list, foot);
  document.body.append(root);

  // ── 3D
  if (!R3) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight("#f4f0ff", "#4a4038", 1.3));
    const key = new THREE.DirectionalLight("#fff4e4", 2.4); key.position.set(2, 4, -3); key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1 });
    key.shadow.mapSize.set(1024, 1024);
    const rim = new THREE.DirectionalLight("#9fc5ff", 1.4); rim.position.set(-3, 2.5, 3);
    sc.add(key, rim);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.06, 48), new THREE.MeshStandardMaterial({ color: "#2a2730", roughness: 0.35, metalness: 0.2 }));
    floor.position.y = -0.03; floor.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.012, 6, 64), new THREE.MeshBasicMaterial({ color: "#ffb84a" }));
    ring.rotation.x = Math.PI / 2;
    sc.add(floor, ring);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    R3 = { r, sc, cam, hero: null };
  }
  const { r, sc, cam } = R3;
  cv.replaceWith(r.domElement);
  r.domElement.className = "fit-canvas";
  let yaw = 0, spin = 0.4, dragging = null, alive = true, zoom = 0;

  function opts() {
    const g = (s) => ITEM_BY_ID.get(draft[s]);
    const top = g("top"), pants = g("pants"), shoes = g("shoes"), hat = g("hat"), gl = g("glasses"), ch = g("chain");
    return {
      ...body,
      top: top ? top.color : o.baseTop || "#2a2b31", look: top ? top.look : "hoodie",
      pants: pants ? pants.color : "#212228", stripes: pants ? null : "#dedbd2", pantsFab: pants ? undefined : "jersey", shorts: pants?.look === "shorts",
      shoes: shoes ? shoes.color : "#17181b", boots: shoes?.look === "boots", shoeLook: shoes?.look === "shoes" ? "shoes" : shoes?.look === "boots" ? "boots" : "sneakers",
      hat: hat ? hat.look : "none", hatColor: hat ? hat.color : "#1c1d21",
      glasses: gl ? gl.look : null, chain: !!ch, lodDist: 1000,
    };
  }
  function rebuild() {
    if (R3.hero) { sc.remove(R3.hero.root); R3.hero.dispose?.(); }
    R3.hero = makeHuman(opts());
    R3.hero.root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    sc.add(R3.hero.root);
  }
  function size() {
    const w = stage.clientWidth || 300, h = stage.clientHeight || 300;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.setSize(w, h, false);
    r.domElement.style.width = w + "px"; r.domElement.style.height = h + "px";
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  let last = performance.now();
  function loop(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging) yaw += spin * dt;
    const h = R3.hero;
    if (h) { h.root.rotation.y = yaw; pose(h, 0, false, false, 0, 0); }
    // крупно лицо и голова, если тянут вверх
    const ty = 0.95 + zoom * 0.62, dist = 4.6 - zoom * 3.2;
    cam.position.set(0, ty + 0.25 - zoom * 0.2, -dist);
    cam.lookAt(0, ty, 0);
    r.render(sc, cam);
    requestAnimationFrame(loop);
  }
  r.domElement.addEventListener("pointerdown", (e) => { dragging = { x: e.clientX, y: e.clientY, yaw, zoom }; r.domElement.setPointerCapture(e.pointerId); hint.hidden = true; });
  r.domElement.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    yaw = dragging.yaw + (e.clientX - dragging.x) * 0.012;
    zoom = Math.max(0, Math.min(1, dragging.zoom - (e.clientY - dragging.y) * 0.004));
  });
  const up = () => { dragging = null; spin = 0; };
  r.domElement.addEventListener("pointerup", up);
  r.domElement.addEventListener("pointercancel", up);

  // ── что покупаем
  const toBuy = () => Object.values(draft).map((id) => ITEM_BY_ID.get(id)).filter((it) => it && !W.owned.includes(it.id));
  function summary() {
    const need = toBuy(), cost = need.reduce((a, it) => a + it.price, 0);
    sum.textContent = `Стиль ${styleScore(draft)} из 100${need.length ? ` · новых вещей ${need.length} на ${fmt(cost)}` : ""}`;
    buy.textContent = need.length ? `Купить и надеть за ${fmt(cost)}` : "Надеть";
    buy.disabled = cost > o.money();
  }

  // ── вкладки
  const TABS = [...SLOTS, ["body", "Внешность"]];
  function drawTabs() {
    tabs.innerHTML = "";
    for (const [k, name] of TABS) {
      const b = el("button", "fit-tab" + (tab === k ? " on" : ""), name);
      b.setAttribute("aria-pressed", tab === k);
      b.addEventListener("click", () => { tab = k; limit = 60; drawTabs(); drawList(); });
      tabs.append(b);
    }
  }
  const chip = (txt, on, fn) => { const b = el("button", "fit-chip" + (on ? " on" : ""), txt); b.setAttribute("aria-pressed", !!on); b.addEventListener("click", fn); return b; };

  function drawList() {
    filters.innerHTML = ""; list.innerHTML = "";
    if (tab === "body") return drawBody();
    if (o.mode === "shop") {
      filters.append(chip("Все бренды", scope === "all", () => { scope = "all"; limit = 60; drawList(); }), chip("Моё", scope === "mine", () => { scope = "mine"; drawList(); }));
      if (scope === "all") for (let k = 0; k < TIERS.length; k++) filters.append(chip(TIERS[k], tier === k, () => { tier = tier === k ? -1 : k; limit = 60; drawList(); }));
    }
    const off = el("button", "fit-item" + (!draft[tab] ? " on" : ""));
    off.append(el("i", "fit-sw fit-none"), el("b", null, "Ничего"), el("span", null, "снять"));
    off.addEventListener("click", () => { delete draft[tab]; changed(); });
    list.append(off);
    let items;
    if (scope === "mine") items = W.owned.map((id) => ITEM_BY_ID.get(id)).filter((it) => it && it.slot === tab);
    else items = BRANDS.filter((b) => tier < 0 || b.tier === tier).flatMap((b) => b.items.filter((it) => it.slot === tab));
    items.sort((a, b) => a.price - b.price);
    if (!items.length) list.append(el("p", "fit-empty", scope === "mine" ? "Своих вещей тут нет. Загляни во «Все бренды» в магазине одежды" : "Ничего не нашлось"));
    for (const it of items.slice(0, limit)) {
      const own = W.owned.includes(it.id);
      const b = el("button", "fit-item" + (draft[tab] === it.id ? " on" : ""));
      const sw = el("i", "fit-sw"); sw.style.background = it.color;
      b.append(sw, el("b", null, it.name), el("span", null, `${BRANDS[it.brand].name} · ${own ? "твоё" : fmt(it.price)}`));
      b.addEventListener("click", () => { draft[tab] = it.id; changed(); });
      list.append(b);
    }
    if (items.length > limit) {
      const more = el("button", "btn fit-more", `Показать ещё (${items.length - limit})`);
      more.addEventListener("click", () => { limit += 90; drawList(); });
      list.append(more);
    }
  }
  function swatches(label, arr, cur, set) {
    const box = el("div", "fit-group");
    box.append(el("h3", "fit-h", label));
    const row = el("div", "fit-sws");
    for (const c of arr) {
      const b = el("button", "fit-sw-b" + (cur === c ? " on" : ""));
      b.style.background = c;
      b.setAttribute("aria-label", label + " " + c);
      b.addEventListener("click", () => { set(c); changed(); });
      row.append(b);
    }
    box.append(row);
    list.append(box);
  }
  function drawBody() {
    swatches("Кожа", SKINS, body.skin, (c) => { body.skin = c; });
    swatches("Волосы", HAIRS, body.hair, (c) => { body.hair = c; });
    const st = el("div", "fit-group");
    st.append(el("h3", "fit-h", "Причёска"));
    const row = el("div", "fit-chips");
    for (const [k, name] of STYLES) row.append(chip(name, body.hairStyle === k, () => { body.hairStyle = k; changed(); }));
    st.append(row);
    list.append(st);
    const more = el("div", "fit-group");
    more.append(el("h3", "fit-h", "Ещё"));
    const r2 = el("div", "fit-chips");
    r2.append(chip("Мужская фигура", !body.female, () => { body.female = false; changed(); }), chip("Женская фигура", !!body.female, () => { body.female = true; changed(); }));
    r2.append(chip(body.beard ? "Сбрить бороду" : "Отрастить бороду", !!body.beard, () => { body.beard = !body.beard; changed(); }));
    more.append(r2);
    list.append(more);
    list.append(el("p", "fit-empty", "Внешность меняется бесплатно"));
  }
  function changed() { rebuild(); summary(); drawList(); }

  // ── кнопки
  function shut() {
    alive = false;
    window.removeEventListener("resize", size);
    root.remove();
    o.onClose?.();
  }
  close.addEventListener("click", shut);
  reset.addEventListener("click", () => { for (const k in draft) delete draft[k]; Object.assign(draft, W.wear); Object.assign(body, W.body); changed(); });
  buy.addEventListener("click", () => { if (o.onDone(draft, body, toBuy())) shut(); });
  window.addEventListener("resize", size);

  drawTabs(); drawList(); summary(); rebuild();
  requestAnimationFrame(() => { size(); requestAnimationFrame(loop); });
  return { close: shut };
}
