// Кастомизация: серая студия, слева карточки, справа тачка на круге. Витрина тачек, стайлинг (styling.js), тюнинг мотора и оружие.
// Рисует тем же рендером, что и город: пока студия открыта, город стоит на паузе.
import { WEAPONS, AMMO } from "./items.js";
import { armorPrice, PARTS, tuneOf, partPrice } from "./tuning.js";
import { score } from "./handling.js";
import { withLook, lookOf } from "./carlook.js";
import { createStyling } from "./styling.js";
import { half, tone } from "./fitting.js";

export function createSalon(X, o) {
  const { THREE, C, api, fmt, cars3d, TX, items } = X, { RIDES, CAR_SPECS, renderer, post } = o;
  C.paint = C.paint || {}; C.glow = C.glow || {}; C.plate = C.plate || {};
  const $ = (s) => document.querySelector(s), ui = { box: $("#salon"), tabs: $("#salon-tabs"), list: $("#salon-list"), card: $("#salon-card"), cash: $("#salon-cash"), chips: $("#salon-chips"), head: $("#salon .salon-head") };
  const TABS = [["cars", "Транспорт"], ["style", "Стайлинг"], ["tune", "Тюнинг"], ["guns", "Оружие"], ["me", "Персонаж"]];
  let opened = false, tab = "cars", id = null, show = null, spin = 0.7, vel = 0.25, drag = null, S = null, dirty = true, gun = null, pre = null, aim = null, dim = 0; // pre: деталь мотора на примерке, aim: куда довернуть круг, dim: свет в студии погашен
  const thumbs = new Map(), queue = [];
  const ride = (k = id) => RIDES.find((r) => r.id === k), own = (k) => C.garage.includes(k), colorOf = (r) => C.paint[r.id] || r.color;

  // ───────── студия ─────────
  function studio() {
    const s = new THREE.Scene(), pts = [new THREE.Vector2(0.01, 0), new THREE.Vector2(9, 0)];
    for (let i = 1; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * (Math.PI / 2); pts.push(new THREE.Vector2(9 + Math.cos(a) * 6, 6 + Math.sin(a) * 6)); } pts.push(new THREE.Vector2(15, 16));
    const wall = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), new THREE.MeshStandardMaterial({ color: "#9b9ea4", roughness: 0.92, side: THREE.DoubleSide })); wall.receiveShadow = true; const set = new THREE.Group(); set.add(wall); s.add(set);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.4, 0.05, 96), new THREE.MeshStandardMaterial({ color: "#74777d", roughness: 0.42, metalness: 0.25 })); disc.position.y = 0.025; disc.receiveShadow = true; set.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.014, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#c6ff2e" })); rim.position.y = 0.05; set.add(rim);
    const hemi = new THREE.HemisphereLight("#f2f5fa", "#7d7a75", 1.15); s.add(hemi);
    const key = new THREE.DirectionalLight("#fff6e8", 2.6); key.position.set(-4.5, 7.5, 4.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 18 }); s.add(key);
    const a = new THREE.DirectionalLight("#bcd4ff", 1.2); a.position.set(6, 4, -5); s.add(a);
    const b = new THREE.DirectionalLight("#ffd9b0", 0.6); b.position.set(-5, 2, -6); s.add(b);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60), turn = new THREE.Group(); turn.position.y = 0.05; s.add(turn);
    // пятно подсветки под днищем
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowMat("#ffffff").clone()); gl.position.y = 0.012; gl.visible = false; turn.add(gl);
    // свет фар на полу и дым из-под колёс: нужны стайлингу, стоят тут сразу, чтобы шейдеры собрались вместе со студией
    const beam = new THREE.Mesh(gl.geometry, glowMat("#ffffff").clone()); beam.position.y = 0.014; beam.visible = false; turn.add(beam);
    const fog = puffTex(), puffs = Array.from({ length: 34 }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: fog, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); p.visible = false; p.userData.t = 1; p.renderOrder = 4; turn.add(p); return p; });
    const stand = new THREE.Group(), pc = new THREE.PerspectiveCamera(22, 1.6, 0.1, 80); stand.position.y = 0.05; s.add(stand);
    return { s, set, cam, pc, turn, stand, gl, beam, puffs, key, lamps: [[hemi, 1.15, 0.2], [key, 2.6, 0.32], [a, 1.2, 0.3], [b, 0.6, 0.1]], car: null, skin: null, skin2: null };
  }
  const light = (d) => { for (const [L, a, b] of S.lamps) L.intensity = a + (b - a) * d; };
  function puffTex() { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); for (let k = 0; k < 26; k++) { const a = Math.random() * 6.3, d = Math.random() * 26, r = 16 + Math.random() * 24, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(255,255,255,0.2)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); }
  // мягкое пятно света: одно и то же в студии и в городе
  const glowTex = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const g = c.getContext("2d"), im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const u = Math.abs(x / 63.5 - 1), v = Math.abs(y / 127.5 - 1), e = Math.hypot(Math.max(0, u - 0.52) / 0.46, Math.max(0, v - 0.68) / 0.31), k = Math.pow(Math.max(0, 1 - e), 2) * 255; const i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const glowMats = new Map();
  function glowMat(c) { let m = glowMats.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); glowMats.set(c, m); } return m; }
  const glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // повесить подсветку на свою тачку в городе
  function dressCar(car) {
    const r = ride(car.id); if (!r) return; const c = C.glow[car.id], g = car.g; if (g.userData.glow) { g.remove(g.userData.glow); g.userData.glow = null; }
    if (!c) return; const m = new THREE.Mesh(glowGeo, glowMat(c)); m.scale.set((r.Wd || 1.8) * 1.75, 1, (r.L || 4.4) * 1.28); m.position.y = 0.045; m.renderOrder = 3; g.add(m); g.userData.glow = m;
  }
  function setShow() {
    if (!S) S = studio(); if (S.car) { S.turn.remove(S.car); S.car = null; } S.gl.visible = false; dirty = false;
    if (tab === "guns") {
      const w = gun && WEAPONS[gun]; if (!w) return; const g = new THREE.Group(), m = items.model(gun); g.add(m); m.rotation.y = 0;
      const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), k = 2.6 / Math.max(...bb.getSize(new THREE.Vector3()).toArray()); m.position.set(-c.x, -c.y, -c.z); g.scale.setScalar(k); g.position.y = 1.05; S.turn.add(g); S.car = g; show = { L: 2.7, H: 1.5, y: 1.05 }; return;
    }
    const r = ride(); if (!r) return; const st = tab === "style", spec = CAR_SPECS[r.id], L = st ? sty.look : lookOf(C, r) || {}, col = st ? sty.paint : colorOf(r);
    S.skin ||= cars3d.skin(spec, col, L, true); const c = cars3d.build(spec, col, { still: true, free: true, lodDist: 99, num: st ? sty.num : C.plate[r.id], look: L, skin: S.skin }); S.turn.add(c.g); S.car = c.g; under(r, st ? sty.glow : C.glow[r.id]);
    show = { L: r.L, H: r.gc + r.H + r.cab[1], y: (r.gc + r.H + r.cab[1]) * 0.46 };
  }
  function under(r, c) { S.gl.visible = !!c; if (c) { S.gl.material.color.set(c).multiplyScalar(1.5); S.gl.scale.set(r.Wd * 1.75, 1, r.L * 1.28); } }
  // цвет, лак и плёнка меняются без сборки кузова
  function recolor() { const r = ride(); if (!S?.car || dirty) { dirty = true; return; } cars3d.skin(CAR_SPECS[r.id], sty.paint, sty.look, S.skin); under(r, sty.glow); }

  // снимок тачки без фона: та же студия и те же материалы, что на большом виде, поэтому новых шейдеров он не просит.
  // V: { yaw, el, at: точка на тачке, w, h: сколько метров в кадре }
  let rt = null, lut = null; const at = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), dry = (f) => { const U = TX.U, k = ["uWet", "uSnow", "uNight"].filter((q) => U[q]), was = k.map((q) => U[q].value); for (const q of k) U[q].value = 0; try { f(); } finally { k.forEach((q, i) => { U[q].value = was[i]; }); } };
  function photo(r, col, look, V, w, h) {
    S ||= studio(); if (!rt) { rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType }); lut = Uint8Array.from({ length: 65536 }, (_, i) => tone(half(i))); } if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const spec = CAR_SPECS[r.id], P = S.pc, t = Math.tan((P.fov * Math.PI) / 360), D = Math.max(V.h / 2 / t, V.w / 2 / t / (w / h)); S.skin2 ||= cars3d.skin(spec, col, look, true); const c = cars3d.build(spec, col, { still: true, lodDist: 99, num: C.plate[r.id], look, skin: S.skin2 });
    S.stand.rotation.y = V.yaw; S.stand.add(c.g); at.set(...V.at).applyAxisAngle(UP, V.yaw); P.aspect = w / h; P.position.set(at.x, at.y + D * Math.sin(V.el), at.z + D * Math.cos(V.el)); P.lookAt(at); P.updateProjectionMatrix(); P.updateMatrixWorld(); const seen = S.turn.visible; S.set.visible = S.turn.visible = false; light(0);
    const old = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), tm = renderer.toneMapping, px = new Uint16Array(w * h * 4); renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); dry(() => TX.flat(() => renderer.render(S.s, P))); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(old); renderer.setClearAlpha(ca); renderer.toneMapping = tm;
    S.set.visible = true; S.turn.visible = seen; S.stand.remove(c.g); light(dim); const im = new ImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, u = (y * w + x) * 4, al = half(px[i + 3]); d[u + 3] = Math.min(255, Math.round(al * 255)); for (let k = 0; k < 3; k++) d[u + k] = al > 0.99 || al < 0.01 ? lut[px[i + k]] : tone(half(px[i + k]) / al); } return im;
  }
  const side = (r) => { const y = r.gc + r.H + r.cab[1]; return { yaw: 2.5, el: 0.18, at: [0, y * 0.46, 0], w: r.L * 1.04 + 0.5, h: y * 1.1 + 0.4 }; };
  const faceOf = (r) => (own(r.id) && lookOf(C, r)) || {}, keyOf = (r, c) => r.id + c + JSON.stringify(faceOf(r)), wrapOk = (r) => { const w = faceOf(r).wrap; return !w || cars3d.wrapOk(w); };
  function thumb(r, col) { const w = 340, h = 172, cv = Object.assign(document.createElement("canvas"), { width: w, height: h }); cv.getContext("2d").putImageData(photo(r, col, faceOf(r), side(r), w, h), 0, 0); const url = cv.toDataURL("image/png"); thumbs.set(keyOf(r, col), url); return url; }

  // ───────── кадр ─────────
  const LK = { exposure: 1.0, dusk: 0, night: 0, bloom: 0.2, thr: 1.15, sat: 1.04, ao: 0.9, sun: null, sunC: null };
  const eye = { el: 0.2, x: 0, y: 0.7, z: 0, w: 6, h: 3, cx: 0, cy: 0, fw: 0, fh: 0, on: false };
  function render(now, dt) {
    if (dirty) setShow(); const st = tab === "style"; if (post.waiting) dt = 0; cars3d.setEnv(1, 0);
    if (queue.length) { const i = queue.findIndex((q) => !q.im.isConnected || wrapOk(q.r)), q = i < 0 ? null : queue.splice(i, 1)[0]; if (q?.im.isConnected) q.im.src = thumbs.get(keyOf(q.r, q.c)) || thumb(q.r, q.c); } else if (st && !dirty) sty.step();
    dim += ((st && sty.dark ? 1 : 0) - dim) * (1 - Math.exp(-dt * 4)); if (dim < 0.004) dim = 0; light(dim); ui.box.classList.toggle("dark", dim > 0.45);
    if (aim !== null && !drag) { const d = Math.atan2(Math.sin(aim - spin), Math.cos(aim - spin)); spin += d * (1 - Math.exp(-dt * 6)); vel = 0; if (Math.abs(d) < 0.004) aim = null; } else if (!drag) { vel += ((st ? 0 : 0.25) - vel) * Math.min(1, dt * (st ? 3 : 1.5)); spin += vel * dt; } S.turn.rotation.y = spin; if (st) sty.tick(dt, S, dim); else { S.beam.visible = false; for (const p of S.puffs) p.visible = false; }
    const W = innerWidth, H = innerHeight, tall = W / H < 0.9, lr = ui.list.getBoundingClientRect(), cam = S.cam; cam.aspect = W / H;
    // свободное от карточек место: туда и встаёт тачка
    const x0 = tall ? 0 : lr.right, y0 = tall ? 96 : st ? 96 : 60, y1 = tall ? ui.card.getBoundingClientRect().top : H - 60, x1 = tall ? W : st ? W - ui.card.offsetWidth * 0.7 : H < 620 || ui.card.offsetHeight > H * 0.42 ? W - ui.card.offsetWidth * 0.92 : W, fw = Math.max(120, x1 - x0), fh = Math.max(120, y1 - y0), t = Math.tan(Math.PI / 12);
    const V = st ? sty.view() : { el: 0.2, at: [0, show.y, 0], w: show.L * 1.12 + 0.7, h: show.H * 1.24 + 0.7 }, k = eye.on ? 1 - Math.exp(-dt * 6) : 1, go = (q, v) => { eye[q] += (v - eye[q]) * k; }; eye.on = true; go("el", V.el); go("x", V.at[0]); go("y", V.at[1]); go("z", V.at[2]); go("w", V.w); go("h", V.h); go("cx", x0 + fw / 2); go("cy", y0 + fh / 2); go("fw", fw); go("fh", fh);
    let D = Math.max(eye.w / 2 / (t * (eye.fw / H)), eye.h / 2 / (t * (eye.fh / H)));
    // на узком экране отъезжать некуда, за спиной стена студии: шире угол
    const far = 10.5, wide = Math.max(1, D / far); D = Math.min(D, far); cam.fov = (Math.atan(t * wide) * 360) / Math.PI; at.set(eye.x, eye.y, eye.z).applyAxisAngle(UP, spin); at.y += 0.05;
    cam.setViewOffset(W, H, W / 2 - eye.cx, H / 2 - eye.cy, W, H); cam.position.set(at.x, Math.max(0.09, at.y + D * Math.sin(eye.el)), at.z + D * Math.cos(eye.el)); cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    LK.night = dim * 0.8; LK.bloom = 0.2 + dim * 0.4; cars3d.setEnv(1, 0, null, 1 - dim * 0.8); dry(() => { if (TX.U.uNight) TX.U.uNight.value = dim; if (post.render(S.s, cam, LK) !== false) ui.box.classList.remove("cover"); });
  }

  // ───────── карточки ─────────
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const btn = (label, fn, main, off) => { const b = el("button", "map-btn" + (main ? " on" : ""), label); b.disabled = !!off; b.addEventListener("click", fn); return b; };
  const bar = (n, v, txt, mark) => { const d = el("div", "s-bar"); d.append(el("span", "", n), el("b", "", txt)); const i = el("i"), k = el("i"); k.style.width = Math.round(Math.max(0.04, Math.min(1, v)) * 100) + "%"; i.append(k); if (mark) { const m = el("em"); m.style.left = Math.round(Math.min(0.99, mark) * 100) + "%"; i.append(m); } d.append(i); return d; };
  // имя тачки, а если их несколько, рядом стрелки: листать свои
  function who(r) {
    const G = C.garage, top = el("div", "s-who"), A = (t, d, n) => { const b = el("button", "", t); b.setAttribute("aria-label", n); b.addEventListener("click", () => pick(G[(G.indexOf(id) + d + G.length) % G.length])); return b; };
    top.append(el("h3", "", r.name)); if (G.length > 1 && own(r.id)) top.append(A("‹", -1, "Прошлая тачка"), A("›", 1, "Следующая тачка")); return top;
  }
  function pick(k) { id = k; pre = null; arm = null; dirty = true; if (tab === "style") sty.enter(ride()); draw(); }
  const sendCar = (k) => { C.ride = k; api.persist(); close(); o.callCar(); };
  const sty = createStyling(X, { ui, el, btn, CAR_SPECS, photo, who, dirty: () => { dirty = true; }, recolor, refreshOwn: (k) => { thumbs.clear(); o.refreshOwn(k); }, sendCar, aim: (y) => { aim = y; } });
  function draw() {
    ui.cash.textContent = fmt(X.money());
    ui.tabs.replaceChildren(...TABS.map(([k, n]) => { const b = el("button", "s-tab" + (k === tab ? " on" : "")); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", k === tab); b.append(el("span", "", n)); b.addEventListener("click", () => pickTab(k)); return b; }));
    ui.list.replaceChildren(); ui.card.replaceChildren(); queue.length = 0; const st = tab === "style"; ui.box.classList.toggle("fitr", st); ui.chips.hidden = !st; ui.list.style.top = "";
    const group = (name, L, make) => { if (!L.length) return; ui.list.append(el("h3", "", name)); const g = el("div", "s-grid"); g.append(...L.map(make)); ui.list.append(g); };
    if (tab === "guns") return drawGuns();
    const r = ride(), mine = own(id), carCard = (q) => {
      const b = el("button", "s-card" + (q.id === id ? " on" : "")), im = el("img"), c = own(q.id) ? colorOf(q) : q.color; im.alt = ""; b.append(im, el("b", "", q.name), el("span", own(q.id) ? "own" : "", own(q.id) ? (C.ride === q.id ? "Ездишь на ней" : "Твоя") : fmt(q.price)));
      const u = thumbs.get(keyOf(q, c)); if (u) im.src = u; else queue.push({ im, r: q, c }); b.addEventListener("click", () => { id = q.id; dirty = true; pre = null; draw(); }); return b;
    };
    if (tab === "cars") {
      const keep = ui.list.scrollTop, rest = RIDES.filter((q) => !own(q.id));
      group("Твои", RIDES.filter((q) => own(q.id)), carCard); group("Попроще", rest.filter((q) => q.price < 20000), carCard); group("Солидные", rest.filter((q) => q.price >= 20000 && q.price < 90000), carCard); group("Дорогие", rest.filter((q) => q.price >= 90000), carCard);
      ui.list.scrollTop = keep; const need = X.life.carLevel(r.price), lock = !mine && X.life.level() < need;
      ui.card.append(el("h3", "", r.name), el("p", "", r.tag[0].toUpperCase() + r.tag.slice(1)), bar("Максималка", (r.speed * full1(r, tuneOf(C, r.id)).top) / 36, `${Math.round(kmh(r.speed * full1(r, tuneOf(C, r.id)).top))} км/ч`, 14.5 / 36), bar("Управляемость", turns(r, tuneOf(C, r.id)) / 100, turns(r, tuneOf(C, r.id))), bar("Багажник", o.trunkSize(r.id) / 26, o.trunkSize(r.id) + " слотов"));
      const row = el("div", "map-row"); if (mine) row.append(btn("Подать сюда", () => sendCar(r.id), true), btn("Стайлинг", () => pickTab("style")), btn("Тюнинг", () => pickTab("tune")));
      else row.append(btn(lock ? `Откроется с ${need} уровня` : X.money() < r.price ? `Нужно ${fmt(r.price)}` : `Купить за ${fmt(r.price)}`, () => { if (o.buyCar(r)) { draw(); } }, true, lock || X.money() < r.price)); ui.card.append(row); return;
    }
    // дальше всё про купленную тачку
    if (!mine) { const L = RIDES.filter((q) => own(q.id)); if (!L.length) { ui.list.append(el("p", "s-note", "Сначала купи тачку. Дешёвая копейка стоит 900.")); ui.card.append(btn("К тачкам", () => pickTab("cars"), true)); return; } id = own(C.ride) ? C.ride : L[0].id; dirty = true; if (st) sty.enter(ride()); return draw(); }
    if (st) { sty.draw(); ui.list.style.top = Math.round(ui.head.getBoundingClientRect().bottom + 14) + "px"; return; }
    ui.card.append(who(r)); drawTune(r);
  }
  // ───────── тюнинг: детали карточками, справа видно, что станет с тачкой ─────────
  const kmh = (v) => v * 3.6 * 1.9; // столько же показывает спидометр
  const turns = (r, T) => score(r.id, T, own(r.id) ? lookOf(C, r) : null); // управляемость из ста
  let arm = null; // сколько процентов брони выбрано ползунком
  const full1 = (r, T) => withLook(T, own(r.id) ? lookOf(C, r) : null);
  function drawTune(r) {
    const group = (name, L, make) => { ui.list.append(el("h3", "", name)); const g = el("div", "s-grid"); g.append(...L.map(make)); ui.list.append(g); };
    const T = C.tune?.[id] || {}, keep = ui.list.scrollTop, cur = pre && pre.k ? pre : null, has0 = T.armor || 0, now = full1(r, tuneOf(C, id)); let full = true; for (const k in PARTS) if ((T[k] || 0) < PARTS[k].L.length) full = false;
    for (const [k, Q] of Object.entries(PARTS)) group(Q.n, Q.L.map((p, i) => [k, i + 1, p]), ([k, l, p]) => {
      const has = T[k] || 0, b = el("button", "s-card tune" + (cur?.k === k && cur.l === l ? " on" : "")), im = el("img"); im.alt = ""; im.src = items.icon(Q.pic, 256); b.append(im, el("em", "", l), el("b", "", p[0]), el("span", has >= l ? "own" : "", has === l ? "стоит" : has > l ? "есть лучше" : fmt(partPrice(k, l, r)))); b.addEventListener("click", () => { pre = has >= l ? null : { k, l }; arm = null; draw(); }); return b;
    });
    if (arm != null && arm <= has0) arm = null; const am = el("div", "s-mix s-arm"), al = el("label", "", ""), ar = el("input"), say = () => { al.firstChild.textContent = arm ? `Поставить ${arm}%` : has0 ? `Стоит ${has0}%` : "Брони нет"; };
    al.append("", ar); ar.type = "range"; ar.min = 0; ar.max = 100; ar.step = 1; ar.value = arm ?? has0; ar.setAttribute("aria-label", "Броня в процентах"); am.append(al); say();
    ar.addEventListener("input", () => { const v = Number(ar.value); if (v < has0) ar.value = has0; arm = v > has0 ? v : null; if (pre) { pre = null; for (const b of ui.list.querySelectorAll(".s-card.tune.on")) b.classList.remove("on"); } say(); ui.card.replaceChildren(who(r)); card(); });
    ui.list.prepend(el("h3", "", "Броня"), am, el("p", "s-note", "100% не сломать ничем: ни удары, ни взрывы. Каркас из «Стайлинга» добавляет сверху."));
    const card = () => { const cur = pre?.k ? pre : null, next = cur || arm ? full1(r, tuneOf(C, id, { ...cur, ...(arm ? { armor: arm } : {}) })) : now;
    const pc = (v) => (v > 1.001 ? `+${Math.round((v - 1) * 100)}%` : "сток"), two = (a, b, f) => (Math.abs(a - b) > 0.001 ? `${f(a)} → ${f(b)}` : f(a)), V = (t) => kmh(r.speed * t.top), sp = (v) => `${Math.round(v)} км/ч`;
    if (cur) ui.card.append(el("p", "", PARTS[cur.k].L[cur.l - 1][3])); else if (arm) ui.card.append(el("p", "", arm === 100 ? "Танк. Царапины не останется." : arm > 60 ? "Листы в дверях и в полу. В стену можно не тормозить." : "Усилит кузов: вмятин и дыма станет меньше.")); else ui.card.append(el("p", "", full ? "Собрана по максимуму. Быстрее в Москве не найти." : "Выбери деталь слева, и здесь будет видно, что она даст."));
    ui.card.append(bar("Максималка", V(now) / 400, two(V(now), V(next), sp), V(next) / 400), bar("Разгон", (now.acc - 0.6) / 1.5, two(now.acc, next.acc, pc), (next.acc - 0.6) / 1.5), bar("Сцепление", (now.grip - 0.6) / 0.7, two(now.grip, next.grip, pc), (next.grip - 0.6) / 0.7), bar("Управляемость", turns(r, now) / 100, two(turns(r, now), turns(r, next), (v) => v), turns(r, next) / 100), bar("Тормоза", (now.brk - 0.6) / 0.9, two(now.brk, next.brk, pc), (next.brk - 0.6) / 0.9), bar("Закись", now.nos / 8, two(now.nos, next.nos, (v) => (v ? `${v} с` : "нет")), next.nos / 8), bar("Броня", now.armor, two(now.armor, next.armor, (v) => (v ? `${Math.round(v * 100)}%` : "нет")), next.armor));
    const put = (L, sum) => { if (!X.pay(sum)) { api.toast("Не хватает денег", 1200); return; } const Q = ((C.tune ||= {})[id] ||= {}); for (const [k, l] of L) Q[k] = l; pre = null; arm = null; api.persist(); api.sfx.big(); draw(); }, row = el("div", "map-row");
    if (cur) { const p = partPrice(cur.k, cur.l, r); row.append(btn(X.money() < p ? `Нужно ${fmt(p)}` : `Поставить за ${fmt(p)}`, () => put([[cur.k, cur.l]], p), true, X.money() < p)); }
    if (arm) { const p = armorPrice(has0, arm, r), v = arm; row.append(btn(X.money() < p ? `Нужно ${fmt(p)}` : `Броня ${v}% за ${fmt(p)}`, () => put([["armor", v]], p), true, X.money() < p)); }
    if (!full) { const L = Object.keys(PARTS).filter((k) => (T[k] || 0) < PARTS[k].L.length).map((k) => [k, PARTS[k].L.length]), sum = L.reduce((a, [k, l]) => a + partPrice(k, l, r), 0); row.append(btn(`Всё лучшее за ${fmt(sum)}`, () => put(L, sum), !cur && !arm, X.money() < sum)); } else row.append(btn("Подать сюда", () => sendCar(id), !arm));
    ui.card.append(row); }; card(); ui.list.scrollTop = keep;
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
  function pickTab(k) { if (k === "me") { close(); o.openWardrobe(); return; } tab = k; pre = null; dirty = true; aim = null; ui.list.scrollTop = 0; if (k === "style" && own(id)) sty.enter(ride()); draw(); }

  // t: вкладка; paint, glow, plate и другие разделы стайлинга открывают сразу его
  function open(t = "cars", k, part) {
    if (opened) return; opened = true; if (!TABS.some((q) => q[0] === t)) { part = t; t = "style"; } id = k || C.ride || C.garage[0] || RIDES[0].id; if (!ride()) id = RIDES[0].id; tab = t; pre = null; dirty = true; spin = 2.45; aim = null; dim = 0; eye.on = false; X.pause(true); if (tab === "style") sty.enter(ride(), part); ui.box.classList.add("cover"); ui.box.hidden = false; document.body.classList.add("salon-on"); draw(); setShow();
  }
  function close() { if (!opened) return; opened = false; ui.box.hidden = true; ui.box.classList.remove("dark"); document.body.classList.remove("salon-on"); X.pause(false); api.resetClock?.(); if (S?.car) { S.turn.remove(S.car); S.car = null; } sty.leave(); light(0); if (S?.key.shadow.map) { S.key.shadow.map.dispose(); S.key.shadow.map = null; } }
  $("#salon-close").addEventListener("click", close);
  window.addEventListener("keydown", (e) => { if (opened && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
  // крутить тачку пальцем или мышью
  ui.box.addEventListener("pointerdown", (e) => { if (e.target !== ui.box) return; drag = { x: e.clientX, id: e.pointerId }; ui.box.setPointerCapture(e.pointerId); });
  ui.box.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; drag.x = e.clientX; spin += dx * 0.009; aim = null; vel = Math.max(-3, Math.min(3, dx * 0.35)); });
  for (const t of ["pointerup", "pointercancel"]) ui.box.addEventListener(t, (e) => { if (drag?.id === e.pointerId) drag = null; });
  ui.box.addEventListener("wheel", (e) => { if (tab !== "style" || e.target.closest?.(".salon-list, .salon-card")) return; e.preventDefault(); sty.wheel(Math.sign(e.deltaY) * 0.2); }, { passive: false });
  // картинки тачек для телефона: по одной за кадр, чтобы список не дёргался. Шейдеры студии собираются заранее и не держат кадр
  const wait = []; let busy = false;
  function pic(im, r, c) { const u = thumbs.get(keyOf(r, c)); if (u) { im.src = u; return; } wait.push([im, r, c]); if (!busy) { busy = true; pump(); } }
  const tick = () => new Promise(requestAnimationFrame);
  async function pump() {
    try {
      while (wait.length) {
        const [im, r, c] = wait.shift(); await tick(); if (!im.isConnected || opened) continue; for (let k = 0; k < 90 && !wrapOk(r); k++) await tick(); S ||= studio(); const u = thumbs.get(keyOf(r, c));
        if (!u && !S.warm) { S.skin2 ||= cars3d.skin(CAR_SPECS[r.id], c, {}, true); const g = cars3d.build(CAR_SPECS[r.id], c, { still: true, lodDist: 99, look: {}, skin: S.skin2 }).g, was = renderer.getRenderTarget(), tm = renderer.toneMapping; S.stand.add(g); const T = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); renderer.setRenderTarget(T); renderer.toneMapping = THREE.NoToneMapping; const p = renderer.compileAsync(S.s, S.pc); renderer.setRenderTarget(was); renderer.toneMapping = tm; await p; S.stand.remove(g); T.dispose(); S.warm = true; await tick(); }
        im.src = u || thumb(r, c);
      }
    } finally { busy = false; }
  }
    return { open, close, render, dressCar, pic, sty, get opened() { return opened; } };
}
