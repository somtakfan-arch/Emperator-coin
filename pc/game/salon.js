// Кастомизация: серая студия, слева карточки, справа тачка на круге. Краска, подсветка днища, свой номер и оружие.
// Рисует тем же рендером, что и город: пока студия открыта, город стоит на паузе.
import { WEAPONS, AMMO } from "./items.js";
import { PARTS, tuneOf, partPrice } from "./tuning.js";

export const PAINTS = [
  ["#f4f4f4", "Белый"], ["#b9bdc4", "Серебро"], ["#6d727b", "Графит"], ["#1b1b1f", "Чёрный"], ["#c8352e", "Красный"], ["#7a1c22", "Вишня"], ["#ff7a2f", "Оранжевый"], ["#f2c230", "Жёлтый"],
  ["#c6ff2e", "Лайм"], ["#2f8f4a", "Зелёный"], ["#2f5f3a", "Хаки"], ["#1f8f94", "Бирюза"], ["#2a6fd6", "Синий"], ["#1d2f6b", "Ночь"], ["#6a3aa0", "Фиолет"], ["#e8609a", "Розовый"], ["#c9a227", "Золото"], ["#6b4a32", "Бронза"],
];
export const GLOWS = [["", "Без неё"], ["#c6ff2e", "Лайм"], ["#ff2f5a", "Малина"], ["#2fd8ff", "Лёд"], ["#ff8a1f", "Янтарь"], ["#2f6bff", "Синяя"], ["#ff2a1f", "Красная"], ["#ffffff", "Белая"]];
const PRICE = { paint: 800, glow: 2500, plate: 1500 };
// на русских номерах только буквы, у которых есть латинские близнецы
const LET = "АВЕКМНОРСТУХ";
export const cleanPlate = (s) => { const t = [...String(s || "").toUpperCase().replace(/[^0-9A-ZА-Я]/g, "")].map((c) => ("ABEKMHOPCTYX".includes(c) ? LET["ABEKMHOPCTYX".indexOf(c)] : c)).join(""); return /^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}$/.test(t) && !t.includes("000") ? t : ""; };

export function createSalon(X, o) {
  const { THREE, C, api, fmt, cars3d, TX, items } = X, { RIDES, CAR_SPECS, renderer, post } = o;
  C.paint = C.paint || {}; C.glow = C.glow || {}; C.plate = C.plate || {};
  const $ = (s) => document.querySelector(s), ui = { box: $("#salon"), tabs: $("#salon-tabs"), list: $("#salon-list"), card: $("#salon-card"), cash: $("#salon-cash") };
  const TABS = [["cars", "Транспорт"], ["tune", "Тюнинг"], ["paint", "Краска"], ["glow", "Подсветка"], ["plate", "Номер"], ["guns", "Оружие"], ["me", "Персонаж"]];
  let opened = false, tab = "cars", id = null, show = null, spin = 0.7, vel = 0.25, drag = null, S = null, dirty = true, gun = null, pre = null; // pre: примерка краски или подсветки до оплаты
  const thumbs = new Map(), queue = [];
  const ride = (k = id) => RIDES.find((r) => r.id === k), own = (k) => C.garage.includes(k), colorOf = (r) => C.paint[r.id] || r.color;

  // ───────── студия ─────────
  function studio() {
    const s = new THREE.Scene(), pts = [new THREE.Vector2(0.01, 0), new THREE.Vector2(9, 0)];
    for (let i = 1; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * (Math.PI / 2); pts.push(new THREE.Vector2(9 + Math.cos(a) * 6, 6 + Math.sin(a) * 6)); } pts.push(new THREE.Vector2(15, 16));
    const wall = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), new THREE.MeshStandardMaterial({ color: "#9b9ea4", roughness: 0.92, side: THREE.DoubleSide })); wall.receiveShadow = true; s.add(wall);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.4, 0.05, 96), new THREE.MeshStandardMaterial({ color: "#74777d", roughness: 0.42, metalness: 0.25 })); disc.position.y = 0.025; disc.receiveShadow = true; s.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.014, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#c6ff2e" })); rim.position.y = 0.05; s.add(rim);
    s.add(new THREE.HemisphereLight("#f2f5fa", "#7d7a75", 1.15));
    const key = new THREE.DirectionalLight("#fff6e8", 2.6); key.position.set(-4.5, 7.5, 4.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 18 }); s.add(key);
    const a = new THREE.DirectionalLight("#bcd4ff", 1.2); a.position.set(6, 4, -5); s.add(a);
    const b = new THREE.DirectionalLight("#ffd9b0", 0.6); b.position.set(-5, 2, -6); s.add(b);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60), turn = new THREE.Group(); turn.position.y = 0.05; s.add(turn);
    // пятно подсветки под днищем
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowMat("#ffffff").clone()); gl.position.y = 0.012; gl.visible = false; turn.add(gl);
    return { s, cam, turn, gl, key, car: null };
  }
  // мягкое пятно света: одно и то же в студии и в городе
  const glowTex = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const g = c.getContext("2d"), im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const u = Math.abs(x / 63.5 - 1), v = Math.abs(y / 127.5 - 1), e = Math.max(0, Math.hypot(Math.max(0, u - 0.52), Math.max(0, v - 0.7)) / 0.42), k = Math.pow(Math.max(0, 1 - e), 2) * 255; const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const glowMats = new Map();
  function glowMat(c) { let m = glowMats.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }); glowMats.set(c, m); } return m; }
  const glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // повесить подсветку на свою тачку в городе
  function dressCar(car) {
    const r = ride(car.id); if (!r) return; const c = C.glow[car.id], g = car.g; if (g.userData.glow) { g.remove(g.userData.glow); g.userData.glow = null; }
    if (!c) return; const m = new THREE.Mesh(glowGeo, glowMat(c)); m.scale.set((r.Wd || 1.8) * 1.75, 1, (r.L || 4.4) * 1.28); m.position.y = 0.07; m.renderOrder = 3; g.add(m); g.userData.glow = m;
  }
  function setShow() {
    if (!S) S = studio(); if (S.car) { S.turn.remove(S.car); S.car = null; } S.gl.visible = false; dirty = false;
    if (tab === "guns") {
      const w = gun && WEAPONS[gun]; if (!w) return; const g = new THREE.Group(), m = items.model(gun); g.add(m); m.rotation.y = 0;
      const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), k = 2.6 / Math.max(...bb.getSize(new THREE.Vector3()).toArray()); m.position.set(-c.x, -c.y, -c.z); g.scale.setScalar(k); g.position.y = 1.05; S.turn.add(g); S.car = g; show = { L: 2.7, H: 1.5, y: 1.05 }; return;
    }
    const r = ride(); if (!r) return; const col = tab === "paint" && pre ? pre : colorOf(r), c = cars3d.build(CAR_SPECS[r.id], col, { still: true, lodDist: 99, num: plateOf(r.id) }); S.turn.add(c.g); S.car = c.g;
    const gl = tab === "glow" && pre !== null ? pre : C.glow[r.id]; if (gl) { S.gl.visible = true; S.gl.material.color.set(gl).multiplyScalar(1.5); S.gl.scale.set(r.Wd * 1.75, 1, r.L * 1.28); }
    show = { L: r.L, H: r.gc + r.H + r.cab[1], y: (r.gc + r.H + r.cab[1]) * 0.46 };
  }
  const plateOf = (k) => (tab === "plate" && pre ? pre : C.plate[k]);

  // картинка для карточки: та же модель, та же студия, без фона
  let tr = null;
  function thumb(k, col) {
    const key = k + col, S0 = CAR_SPECS[k], w = 260, h = 132;
    if (!tr) { const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, w / h, 0.1, 40); s.add(new THREE.HemisphereLight("#ffffff", "#66625c", 1.5)); const d = new THREE.DirectionalLight("#fff4e0", 2.6); d.position.set(-3, 6, 4); s.add(d); tr = { s, cam, rt: new THREE.WebGLRenderTarget(w * 2, h * 2, { samples: 4 }), cv: Object.assign(document.createElement("canvas"), { width: w, height: h }) }; }
    const c = cars3d.build(S0, col, { still: true, lodDist: 99 }); c.g.rotation.y = -0.62; tr.s.add(c.g); const y = (S0.gc + S0.H + S0.cab[1]) * 0.42, D = 2.6 + S0.L * 1.28; tr.cam.position.set(0, y + D * 0.2, -D); tr.cam.lookAt(0, y, 0); tr.cam.updateMatrixWorld();
    const old = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled, tm = renderer.toneMapping; renderer.shadowMap.enabled = false; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(tr.rt); renderer.setClearAlpha(0); renderer.clear(); TX.flat(() => renderer.render(tr.s, tr.cam)); const N = w * 2, M = h * 2, px = new Uint8Array(N * M * 4); renderer.readRenderTargetPixels(tr.rt, 0, 0, N, M, px);
    renderer.setRenderTarget(old); renderer.setClearAlpha(ca); renderer.shadowMap.enabled = sh; renderer.toneMapping = tm; tr.s.remove(c.g);
    const g = tr.cv.getContext("2d"), im = g.createImageData(w, h), G1 = (v) => { const l = Math.min(1, v); return l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; };
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { let a = 0, R = 0, Q = 0, B = 0; for (let q = 0; q < 4; q++) { const i = ((M - 1 - (yy * 2 + (q >> 1))) * N + xx * 2 + (q & 1)) * 4; a += px[i + 3]; R += px[i]; Q += px[i + 1]; B += px[i + 2]; } const u = (yy * w + xx) * 4, al = Math.max(a / 4 / 255, 0.01); im.data[u] = 255 * G1(R / 1020 / al); im.data[u + 1] = 255 * G1(Q / 1020 / al); im.data[u + 2] = 255 * G1(B / 1020 / al); im.data[u + 3] = a / 4; }
    g.putImageData(im, 0, 0); const url = tr.cv.toDataURL("image/png"); thumbs.set(key, url); return url;
  }

  // ───────── кадр ─────────
  const LK = { exposure: 1.0, dusk: 0, night: 0, bloom: 0.2, thr: 1.15, sat: 1.04, ao: 0.9, sun: null, sunC: null };
  function render(now, dt) {
    if (dirty) setShow();
    if (queue.length) { const q = queue.shift(); if (q.im.isConnected) q.im.src = thumbs.get(q.k + q.c) || thumb(q.k, q.c); }
    if (!drag) { vel += (0.25 - vel) * Math.min(1, dt * 1.5); spin += vel * dt; } S.turn.rotation.y = spin;
    const W = innerWidth, H = innerHeight, tall = W / H < 0.9, lr = ui.list.getBoundingClientRect(), cam = S.cam; cam.aspect = W / H;
    // свободное от карточек место: туда и встаёт тачка
    const x0 = tall ? 0 : lr.right, y0 = tall ? 96 : 60, y1 = tall ? ui.card.getBoundingClientRect().top : H - 60, x1 = !tall && (H < 620 || ui.card.offsetHeight > H * 0.42) ? W - ui.card.offsetWidth * 0.92 : W, fw = Math.max(120, x1 - x0), fh = Math.max(120, y1 - y0), t = Math.tan(Math.PI / 12);
    let D = Math.max((show.L * 0.56 + 0.35) / (t * (fw / H)), (show.H * 0.62 + 0.35) / (t * (fh / H)));
    // на узком экране отъезжать некуда, за спиной стена студии: шире угол
    const far = 10.5, wide = Math.max(1, D / far); D = Math.min(D, far); cam.fov = (Math.atan(t * wide) * 360) / Math.PI;
    cam.setViewOffset(W, H, W / 2 - (x0 + fw / 2), H / 2 - (y0 + fh / 2), W, H); cam.position.set(0, show.y + D * 0.2, D * 0.98); cam.lookAt(0, show.y, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const wet = TX.U.uWet?.value, snow = TX.U.uSnow?.value; if (TX.U.uWet) TX.U.uWet.value = 0; if (TX.U.uSnow) TX.U.uSnow.value = 0; cars3d.setEnv(1, 0);
    if (post.render(S.s, cam, LK) !== false) ui.box.classList.remove("cover"); if (TX.U.uWet) TX.U.uWet.value = wet; if (TX.U.uSnow) TX.U.uSnow.value = snow;
  }

  // ───────── карточки ─────────
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const btn = (label, fn, main, off) => { const b = el("button", "map-btn" + (main ? " on" : ""), label); b.disabled = !!off; b.addEventListener("click", fn); return b; };
  const bar = (n, v, txt, mark) => { const d = el("div", "s-bar"); d.append(el("span", "", n), el("b", "", txt)); const i = el("i"), k = el("i"); k.style.width = Math.round(Math.max(0.04, Math.min(1, v)) * 100) + "%"; i.append(k); if (mark) { const m = el("em"); m.style.left = Math.round(mark * 100) + "%"; i.append(m); } d.append(i); return d; };
  function draw() {
    ui.cash.textContent = fmt(X.money());
    ui.tabs.replaceChildren(...TABS.map(([k, n]) => { const b = el("button", "s-tab" + (k === tab ? " on" : "")); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", k === tab); b.append(el("span", "", n)); b.addEventListener("click", () => pickTab(k)); return b; }));
    ui.list.replaceChildren(); ui.card.replaceChildren(); ui.list.classList.toggle("sw", tab === "paint" || tab === "glow"); queue.length = 0;
    const group = (name, L, make) => { if (!L.length) return; ui.list.append(el("h3", "", name)); const g = el("div", "s-grid"); g.append(...L.map(make)); ui.list.append(g); };
    if (tab === "guns") return drawGuns();
    const r = ride(), mine = own(id), carCard = (q) => {
      const b = el("button", "s-card" + (q.id === id ? " on" : "")), im = el("img"), c = colorOf(q); im.alt = ""; b.append(im, el("b", "", q.name), el("span", own(q.id) ? "own" : "", own(q.id) ? (C.ride === q.id ? "Ездишь на ней" : "Твоя") : fmt(q.price)));
      const u = thumbs.get(q.id + c); if (u) im.src = u; else queue.push({ im, k: q.id, c }); b.addEventListener("click", () => { id = q.id; dirty = true; pre = null; draw(); }); return b;
    };
    if (tab === "cars") {
      const keep = ui.list.scrollTop, rest = RIDES.filter((q) => !own(q.id));
      group("Твои", RIDES.filter((q) => own(q.id)), carCard); group("Попроще", rest.filter((q) => q.price < 20000), carCard); group("Солидные", rest.filter((q) => q.price >= 20000 && q.price < 90000), carCard); group("Дорогие", rest.filter((q) => q.price >= 90000), carCard);
      ui.list.scrollTop = keep; const need = X.life.carLevel(r.price), lock = !mine && X.life.level() < need;
      ui.card.append(el("h3", "", r.name), el("p", "", r.tag[0].toUpperCase() + r.tag.slice(1)), bar("Максималка", (r.speed * tuneOf(C, r.id).top) / 36, `${Math.round(kmh(r.speed * tuneOf(C, r.id).top))} км/ч`, 14.5 / 36), bar("Багажник", o.trunkSize(r.id) / 26, o.trunkSize(r.id) + " слотов"));
      const row = el("div", "map-row"); if (mine) row.append(btn("Подать сюда", () => { C.ride = r.id; api.persist(); close(); o.callCar(); }, true), btn("Тюнинг", () => pickTab("tune")), btn("Покрасить", () => pickTab("paint")));
      else row.append(btn(lock ? `Откроется с ${need} уровня` : X.money() < r.price ? `Нужно ${fmt(r.price)}` : `Купить за ${fmt(r.price)}`, () => { if (o.buyCar(r)) { draw(); } }, true, lock || X.money() < r.price)); ui.card.append(row); return;
    }
    // дальше всё про купленную тачку
    if (!mine) { const L = RIDES.filter((q) => own(q.id)); if (!L.length) { ui.list.append(el("p", "s-note", "Сначала купи тачку. Дешёвая копейка стоит 900.")); ui.card.append(btn("К тачкам", () => pickTab("cars"), true)); return; } id = own(C.ride) ? C.ride : L[0].id; dirty = true; return draw(); }
    const act = (label, price, ok, fn) => { const row = el("div", "map-row"); row.append(btn(ok ? `${label} за ${fmt(price)}` : label, () => { if (!X.pay(price)) { api.toast("Не хватает денег", 1200); return; } fn(); pre = null; dirty = true; api.persist(); api.sfx.big(); o.refreshOwn(id); draw(); }, true, !ok || X.money() < price)); ui.card.append(row); };
    const sw = (L, cur, on) => group(tab === "paint" ? "Цвет кузова" : "Свет под днищем", L, ([c, n]) => { const b = el("button", "s-sw" + (cur === c ? " on" : "")), i = el("i"); if (c) i.style.background = c; else i.className = "none"; b.append(i, el("span", "", n)); b.addEventListener("click", () => on(c)); return b; });
    ui.card.append(el("h3", "", r.name));
    if (tab === "tune") return drawTune(r);
    if (tab === "paint") { const cur = pre || colorOf(r); sw(PAINTS, cur, (c) => { pre = c; dirty = true; draw(); }); ui.card.append(el("p", "", pre && pre !== colorOf(r) ? "Нравится? Маляр сделает сразу." : "Выбери цвет, тачка перекрасится тут же для примерки.")); act("Покрасить", PRICE.paint, pre && pre !== colorOf(r), () => { C.paint[id] = pre; }); }
    else if (tab === "glow") { const cur = pre !== null ? pre : C.glow[id] || ""; sw(GLOWS, cur, (c) => { pre = c; dirty = true; draw(); }); const ch = pre !== null && pre !== (C.glow[id] || ""); ui.card.append(el("p", "", "Ленты под порогами. Ночью видно за квартал.")); act(pre === "" ? "Снять" : "Поставить", pre === "" ? 0 : PRICE.glow, ch, () => { if (pre) C.glow[id] = pre; else delete C.glow[id]; }); }
    else if (tab === "plate") {
      ui.list.append(el("h3", "", "Свой номер")); const box = el("div", "s-plate"), inp = el("input"); inp.type = "text"; inp.maxLength = 6; inp.placeholder = "А777АА"; inp.value = pre || C.plate[id] || ""; inp.setAttribute("aria-label", "Буква, три цифры, две буквы"); inp.autocomplete = "off"; box.append(inp, el("b", "", "777")); ui.list.append(box, el("p", "s-note", "Буква, три цифры, две буквы. Буквы только А, В, Е, К, М, Н, О, Р, С, Т, У, Х."));
      const quick = el("div", "s-quick"); for (const n of ["А777АА", "Х142ХА", "В001ОР", "М555ММ", "Е067КХ"]) quick.append(btn(n, () => { pre = n; dirty = true; draw(); })); ui.list.append(quick);
      inp.addEventListener("input", () => { const at = inp.selectionStart; inp.value = inp.value.toUpperCase(); inp.setSelectionRange(at, at); const p = cleanPlate(inp.value); if (p && p !== pre) { pre = p; dirty = true; ui.card.replaceChildren(el("h3", "", r.name)); foot(); } });
      const foot = () => { ui.card.append(el("p", "", "Блатной номер ставят спереди и сзади.")); act("Прикрутить", PRICE.plate, pre && pre !== C.plate[id], () => { C.plate[id] = pre; }); }; foot();
    }
  }
  // ───────── тюнинг: детали карточками, справа видно, что станет с тачкой ─────────
  const kmh = (v) => v * 3.6 * 1.9; // столько же показывает спидометр
  function drawTune(r) {
    const group = (name, L, make) => { ui.list.append(el("h3", "", name)); const g = el("div", "s-grid"); g.append(...L.map(make)); ui.list.append(g); };
    const T = C.tune?.[id] || {}, keep = ui.list.scrollTop, cur = pre && pre.k ? pre : null, now = tuneOf(C, id), next = cur ? tuneOf(C, id, cur) : now; let full = true; for (const k in PARTS) if ((T[k] || 0) < PARTS[k].L.length) full = false;
    for (const [k, Q] of Object.entries(PARTS)) group(Q.n, Q.L.map((p, i) => [k, i + 1, p]), ([k, l, p]) => {
      const has = T[k] || 0, b = el("button", "s-card tune" + (cur?.k === k && cur.l === l ? " on" : "")), im = el("img"); im.alt = ""; im.src = items.icon(Q.pic, 256); b.append(im, el("em", "", l), el("b", "", p[0]), el("span", has >= l ? "own" : "", has === l ? "стоит" : has > l ? "есть лучше" : fmt(partPrice(k, l, r)))); b.addEventListener("click", () => { pre = has >= l ? null : { k, l }; draw(); }); return b;
    });
    ui.list.scrollTop = keep; const pc = (v) => (v > 1.001 ? `+${Math.round((v - 1) * 100)}%` : "сток"), two = (a, b, f) => (Math.abs(a - b) > 0.001 ? `${f(a)} → ${f(b)}` : f(a)), V = (t) => kmh(r.speed * t.top), sp = (v) => `${Math.round(v)} км/ч`;
    if (cur) ui.card.append(el("p", "", PARTS[cur.k].L[cur.l - 1][3])); else ui.card.append(el("p", "", full ? "Собрана по максимуму. Быстрее в Москве не найти." : "Выбери деталь слева, и здесь будет видно, что она даст."));
    ui.card.append(bar("Максималка", V(now) / 400, two(V(now), V(next), sp), V(next) / 400), bar("Разгон", (now.acc - 0.6) / 1.5, two(now.acc, next.acc, pc), (next.acc - 0.6) / 1.5), bar("Сцепление", (now.grip - 0.6) / 0.7, two(now.grip, next.grip, pc), (next.grip - 0.6) / 0.7), bar("Тормоза", (now.brk - 0.6) / 0.9, two(now.brk, next.brk, pc), (next.brk - 0.6) / 0.9), bar("Закись", now.nos / 8, two(now.nos, next.nos, (v) => (v ? `${v} с` : "нет")), next.nos / 8));
    const put = (L, sum) => { if (!X.pay(sum)) { api.toast("Не хватает денег", 1200); return; } const Q = ((C.tune ||= {})[id] ||= {}); for (const [k, l] of L) Q[k] = l; pre = null; api.persist(); api.sfx.big(); draw(); }, row = el("div", "map-row");
    if (cur) { const p = partPrice(cur.k, cur.l, r); row.append(btn(X.money() < p ? `Нужно ${fmt(p)}` : `Поставить за ${fmt(p)}`, () => put([[cur.k, cur.l]], p), true, X.money() < p)); }
    if (!full) { const L = Object.keys(PARTS).filter((k) => (T[k] || 0) < PARTS[k].L.length).map((k) => [k, PARTS[k].L.length]), sum = L.reduce((a, [k, l]) => a + partPrice(k, l, r), 0); row.append(btn(`Всё лучшее за ${fmt(sum)}`, () => put(L, sum), !cur, X.money() < sum)); } else row.append(btn("Подать сюда", () => { C.ride = id; api.persist(); close(); o.callCar(); }, true));
    ui.card.append(row);
  }
  function drawGuns() {
    const L = [...new Set([...C.hands.filter(Boolean).map((h) => h.id), ...X.bag.bagSlots().filter((s) => s && WEAPONS[s.id]).map((s) => s.id)])];
    if (!L.length) { gun = null; dirty = true; ui.list.append(el("p", "s-note", "Стволов у тебя пока нет. Их продают на чёрном рынке.")); show = show || { L: 3, H: 1.5, y: 1 }; return; }
    if (!L.includes(gun)) { gun = L[0]; dirty = true; } ui.list.append(el("h3", "", "Твой арсенал")); const g = el("div", "s-grid");
    for (const k of L) { const b = el("button", "s-card" + (k === gun ? " on" : "")), im = el("img"); im.alt = ""; im.src = items.icon(k); const h = C.hands.findIndex((q) => q?.id === k); b.append(im, el("b", "", WEAPONS[k].n), el("span", h >= 0 ? "own" : "", h >= 0 ? `Слот ${h + 1}` : "В сумке")); b.addEventListener("click", () => { gun = k; dirty = true; ui.list.replaceChildren(); ui.card.replaceChildren(); drawGuns(); }); g.append(b); } ui.list.append(g);
    const w = WEAPONS[gun]; ui.card.append(el("h3", "", w.n)); if (w.note) ui.card.append(el("p", "", w.note[0].toUpperCase() + w.note.slice(1)));
    ui.card.append(bar("Урон", ((w.dmg || 0) * (w.pel || 1)) / 90, w.dmg ? w.dmg * (w.pel || 1) : "валит"), bar("Скорострельность", w.rpm / 800, w.rpm), bar("Дальность", w.rng / 60, Math.round(w.rng) + " м")); if (w.mag) ui.card.append(bar("Магазин", w.mag / 32, `${w.mag}, ${AMMO[w.ammo].n.toLowerCase()}`));
    const h = C.hands.findIndex((q) => q?.id === gun); if (h >= 0) { const row = el("div", "map-row"); row.append(btn("Взять в руки", () => { close(); X.guns.select(h); }, true)); ui.card.append(row); }
  }
  function pickTab(k) { if (k === "me") { close(); o.openWardrobe(); return; } tab = k; pre = null; dirty = true; ui.list.scrollTop = 0; draw(); }

  function open(t = "cars", k) {
    if (opened) return; opened = true; id = k || C.ride || C.garage[0] || RIDES[0].id; if (!ride()) id = RIDES[0].id; tab = t; pre = null; dirty = true; spin = 2.45; X.pause(true); ui.box.classList.add("cover"); ui.box.hidden = false; document.body.classList.add("salon-on"); draw(); setShow();
  }
  function close() { if (!opened) return; opened = false; ui.box.hidden = true; document.body.classList.remove("salon-on"); X.pause(false); api.resetClock?.(); if (S?.car) { S.turn.remove(S.car); S.car = null; } if (S?.key.shadow.map) { S.key.shadow.map.dispose(); S.key.shadow.map = null; } }
  $("#salon-close").addEventListener("click", close);
  window.addEventListener("keydown", (e) => { if (opened && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  // крутить тачку пальцем или мышью
  ui.box.addEventListener("pointerdown", (e) => { if (e.target !== ui.box) return; drag = { x: e.clientX, id: e.pointerId }; ui.box.setPointerCapture(e.pointerId); });
  ui.box.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; drag.x = e.clientX; spin += dx * 0.009; vel = Math.max(-3, Math.min(3, dx * 0.35)); });
  for (const t of ["pointerup", "pointercancel"]) ui.box.addEventListener(t, (e) => { if (drag?.id === e.pointerId) drag = null; });
  // картинки тачек для телефона: по одной за кадр, чтобы список не дёргался
  const wait = []; let busy = false;
  function pic(im, r, c) { const u = thumbs.get(r.id + c); if (u) { im.src = u; return; } wait.push([im, r.id, c]); if (!busy) { busy = true; requestAnimationFrame(pump); } }
  function pump() { let q; while ((q = wait.shift()) && !q[0].isConnected); if (q) q[0].src = thumbs.get(q[1] + q[2]) || thumb(q[1], q[2]); if (wait.length) requestAnimationFrame(pump); else busy = false; }
  return { open, close, render, dressCar, pic, get opened() { return opened; } };
}
