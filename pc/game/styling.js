// «Стайлинг»: внешний тюнинг в виде гардероба. Сверху разделы, слева карточки с фото твоей же тачки, справа корзина.
// Пока не заплатил, это примерка: в студии стоит то, что лежит в draft. Детали, цены и подходит ли к кузову — в carlook.js.
//
// createStyling(X, H) → { enter(ride, cat), draw(), view(), tick(dt, S), step(), look, paint, num, dark }
// H: { ui, el, btn, CAR_SPECS, photo, who(ride), dirty(), recolor(), refreshOwn(id), sendCar(id), aim(yaw) }
import { perkText, LOOK, CATS, KEYS, NAMES, WRAPS, LAMPS, PUFFS, PAINTS, GLOWS, FLAT, cleanPlate, fits, lookPrice, hasPart, cleanLook, lookOf, swag } from "./carlook.js";

const SW = new Set(["rimc", "line", "cal", "lamp", "puff"]); // это выбирают по цвету, остальное по фото
const PW = 360, PH = 226, MUTE = ["puff", "horn"]; // дым и гудок на фото не видно

export function createStyling(X, H) {
  const { THREE, C, api, fmt, cars3d } = X, { ui, el, btn } = H;
  let r = null, id = null, cat = "paint", draft = {}, zoom = 0, note = "", hsl = null;

  // ───────── что стоит сейчас и что примеряем ─────────
  const now = () => ({ ...(lookOf(C, r) || {}), paint: C.paint[id] || r.color, glow: C.glow[id] || "", plate: C.plate[id] || "" });
  const FREE = [...KEYS, "wrc", "paint", "glow", "plate"], changed = () => { const a = now(); return FREE.some((k) => (a[k] || "") !== (draft[k] || "")); };
  const look = () => cleanLook(draft, r) || {}, owned = (k, v) => hasPart(C, id, k, v) || (k === "rimc" && v === "silver");
  // поставить деталь на примерку: вместе с диском приходит его цвет, вместе с плёнкой расцветка
  function put(d, k, v) {
    const a = now(); if (v) d[k] = v; else delete d[k];
    if (k === "wrap") d.wrc = v ? (a.wrap === v && a.wrc) || Object.keys(WRAPS[v].pal)[0] : undefined;
    if (k === "rims") { if (!v) { delete d.rimc; delete d.line; } else d.rimc ||= a.rimc || "silver"; } return d;
  }
  const paintName = (c) => PAINTS.find((p) => p[0] === c)?.[1] || (c === r.color ? "Заводская" : "Свой цвет");
  function toBuy() {
    const a = now(), L = [], add = (k, n, p) => L.push({ k, v: draft[k], n, p });
    if (draft.paint !== a.paint && draft.paint !== r.color && !owned("paint", draft.paint)) add("paint", `Краска «${paintName(draft.paint)}»`, FLAT.paint);
    for (const k of KEYS) { const v = draft[k]; if (v && v !== a[k] && !owned(k, v)) add(k, k === "smoke" || (k === "wing" && v === "none") ? LOOK[k][v].n : `${NAMES[k]} «${LOOK[k][v].n}»`, lookPrice(k, v, r)); }
    if (draft.glow && draft.glow !== a.glow && !owned("glow", draft.glow)) add("glow", `Подсветка «${GLOWS.find((g) => g[0] === draft.glow)?.[1] || "Свой цвет"}»`, FLAT.glow);
    if (draft.plate && draft.plate !== a.plate && !owned("plate", draft.plate)) add("plate", `Номер ${draft.plate}`, FLAT.plate); return L;
  }

  // ───────── куда смотреть: поворот круга, наклон камеры, точка на тачке и метров в кадре по ширине и высоте ─────────
  // при повороте π тачка смотрит в камеру, при π/2 видно левый борт
  const dims = () => { const F = cars3d.shape(H.CAR_SPECS[id]), w = F.q.w.map(F.z); return { L: r.L, hw: F.hw, wr: F.wr, gc: F.gc, zf: F.z(F.q.a[0]), zr: F.z(F.q.a[1]), belt: F.belt((F.q.w[0] + F.q.w[3]) / 2), roof: F.q.h, w }; };
  const whole = (q) => ({ yaw: 2.4, el: 0.2, at: [0, q.roof * 0.46, 0], w: q.L * 1.12 + 0.7, h: q.roof * 1.24 + 0.7 });
  // для карточки тачка целиком, но впритык к краям
  const snug = (V, q) => { const s = Math.abs(Math.sin(V.yaw)), c = Math.abs(Math.cos(V.yaw)), W = q.hw * 2; return { ...V, w: (q.L * s + W * c) * 1.05, h: (q.roof * Math.cos(V.el) + (q.L * c + W * s) * Math.sin(V.el)) * 1.08 }; };
  const VIEW = {
    rims: (q) => ({ yaw: 1.92, el: 0.05, at: [-q.hw + 0.1, q.wr, q.zf], w: 1.7, h: 1.15 }),
    cal: (q) => ({ yaw: 1.86, el: 0.03, at: [-q.hw + 0.1, q.wr, q.zf], w: 1.5, h: 1.05 }),
    kit: () => ({ yaw: 2.36, el: 0.1 }),
    wing: (q, v) => (v === "visor" || v === "rally" ? { yaw: 0.72, el: 0.24, at: [0, q.roof, q.w[2]], w: 2.7, h: 1.6 } : { yaw: 0.72, el: 0.26, at: [0, q.belt + 0.14, q.L / 2 - 0.4], w: 3.1, h: 1.7 }),
    hood: (q) => ({ yaw: 2.62, el: 0.46, at: [0, q.belt - 0.04, (q.w[0] - q.L / 2) / 2], w: 2.9, h: 1.6 }),
    roof: (q) => ({ yaw: 2.3, el: 0.4, at: [0, q.roof * 0.86, (q.w[0] + q.w[3]) / 2], w: 3.7, h: 2.1 }),
    pipe: (q, v) => (v === "stack" ? { yaw: 0.8, el: 0.14 } : { yaw: 0.42, el: 0.05, at: [0, q.gc + 0.24, q.L / 2 - 0.1], w: 2.2, h: 1.15 }),
    top: (q) => ({ yaw: 2.3, el: 0.2, at: [0, q.roof * 0.98, (q.w[0] + q.w[3]) / 2], w: 4.0, h: 1.9 }),
    fin: (q) => ({ yaw: 2.46, el: 0.26, at: [-q.hw * 0.4, q.belt * 0.86, -q.L * 0.2], w: 3.1, h: 1.7 }),
    smoke: (q) => ({ yaw: 2.66, el: 0.09, at: [0, q.belt * 0.72, -q.L / 2 + 0.2], w: 2.3, h: 1.2 }),
    drop: () => ({ yaw: Math.PI / 2, el: 0.02 }),
    tint: (q) => ({ yaw: 2.36, el: 0.12, at: [-q.hw * 0.5, q.belt + 0.12, (q.w[0] + q.w[3]) / 2 - 0.1], w: 3.0, h: 1.5 }),
    lamp: (q) => ({ yaw: 2.66, el: 0.09, at: [0, q.belt * 0.72, -q.L / 2 + 0.2], w: 3.0, h: 1.6 }),
    glow: () => ({ yaw: 2.2, el: 0.16 }), puff: () => ({ yaw: 0.86, el: 0.1 }), horn: () => ({ yaw: 2.7, el: 0.1 }),
    plate: (q) => ({ yaw: 3.02, el: 0.05, at: [0, q.gc + 0.3, -q.L / 2], w: 1.9, h: 1.0 }),
  };
  const eyes = (k, v) => { const q = dims(), a = whole(q), b = VIEW[k]?.(q, v); if (k === "pipe" && v !== "stack") return { yaw: 0.5, el: 0.06, at: [v === "center" ? 0.06 : q.hw * 0.62, q.gc + 0.27, q.L / 2 - 0.05], w: 0.98, h: 0.6 }; return b?.w ? { ...a, ...b } : snug({ ...a, ...b }, q); };
  const look0 = () => { const q = dims(); return { ...whole(q), ...VIEW[cat]?.(q, draft[cat]) }.yaw; }; // каким боком к камере
  // колесо мышки уводит от детали к тачке целиком
  function view() { const q = dims(), a = whole(q), b = { ...a, ...VIEW[cat]?.(q, draft[cat]) }, m = (x, y) => x + (y - x) * zoom; return { el: m(b.el, a.el), at: b.at.map((x, i) => m(x, a.at[i])), w: m(b.w, a.w), h: m(b.h, a.h) }; }

  // ───────── фото деталей: твоя тачка с этой деталью, снято то место, куда её ставят ─────────
  const pics = new Map(), seen = new Map(), queue = [], eye = new IntersectionObserver((L) => { for (const e of L) if (e.isIntersecting) { eye.unobserve(e.target); queue.push(e.target); } }, { root: ui.list, rootMargin: "140px" });
  function pic(k, v) {
    const cv = el("canvas"); cv.width = PW; cv.height = PH; const d = put({ ...draft }, k, v), L = cleanLook(d, r) || {}; for (const q of MUTE) delete L[q];
    const key = JSON.stringify([id, d.paint, k, L]), tag = id + k + (v || ""), im = pics.get(key) || seen.get(tag); if (im) cv.getContext("2d").putImageData(im, 0, 0);
    if (!pics.has(key)) { cv.job = { key, tag, L, col: d.paint, V: eyes(k, v) }; eye.observe(cv); } return cv;
  }
  // по одному снимку за кадр. Картинка плёнки ещё едет с диска — карточка подождёт её
  function step() {
    while (queue.length) {
      const cv = queue.shift(), j = cv.job, w = j.L.wrap && WRAPS[j.L.wrap].tex; if (!cv.isConnected) continue;
      if (w) { const t = cars3d.wrapOf(w); if (!t.ready) { t.wait.push(() => queue.unshift(cv)); continue; } }
      const im = pics.get(j.key) || H.photo(r, j.col, j.L, j.V, PW, PH); pics.set(j.key, im); seen.set(j.tag, im); if (pics.size > 160) pics.delete(pics.keys().next().value); if (seen.size > 220) seen.delete(seen.keys().next().value);
      cv.getContext("2d").putImageData(im, 0, 0); return true;
    } return false;
  }

  // ───────── живое в студии: колёса, дым, свет фар на полу ─────────
  let rear = 0, blade = 0, turn = 0, born = 0;
  function tick(dt, S, dim) {
    const c = S.car, k = 1 - Math.exp(-dt * 5), burn = cat === "puff"; turn += ((cat === "rims" || cat === "cal" ? 0.34 : 0) - turn) * k; if (burn) rear = (rear + dt * 38) % (Math.PI * 2); if (cat === "rims" && draft.rims === "spin") blade = (blade + dt * 6) % (Math.PI * 2);
    c?.userData.roll?.(0, rear, -turn, blade); const q = dims(), P = S.puffs, col = PUFFS[draft.puff]?.c || "#c6c9ce"; born += dt;
    for (const p of P) {
      const u = p.userData; if (u.t >= 1) { if (!burn || born < 0.045) { p.visible = false; continue; } born = 0; u.t = 0; u.s = Math.random() < 0.5 ? -1 : 1; u.x = u.s * (q.hw - 0.12) + (Math.random() - 0.5) * 0.2; u.z = q.zr + 0.1; u.vx = u.s * (0.25 + Math.random() * 0.5); u.vz = 0.7 + Math.random() * 1.1; u.r = Math.random() * 6; }
      u.t = Math.min(1, u.t + dt / 1.5); const t = u.t; p.visible = true; p.position.set(u.x + u.vx * t, 0.16 + t * (0.5 + t * 0.5), u.z + u.vz * t); p.scale.setScalar(0.34 + t * 1.5); p.material.rotation = u.r + t * u.s; p.material.opacity = 0.62 * Math.min(1, t * 9) * (1 - t) * (1 - t * 0.4); p.material.color.set(col);
    }
    S.beam.visible = dim > 0.02 && cat === "lamp"; if (S.beam.visible) { S.beam.scale.set(q.hw * 3.1, 1, 4.4); S.beam.position.z = -r.L / 2 - 1.75; S.beam.material.color.set(LAMPS[draft.lamp]?.c || "#ffe9c4").multiplyScalar(0.75 * dim); }
  }

  // ───────── карточки ─────────
  const chip = (t, on, fn) => { const b = el("button", on ? "on" : "", t); b.setAttribute("aria-pressed", !!on); b.addEventListener("click", fn); return b; };
  const title = (t, small) => { const h = el("h3", "", t); if (small) h.append(el("small", "", small)); ui.list.append(h); };
  const swatch = (bg, n, on, fn) => { const b = el("button", "s-sw" + (on ? " on" : "")), i = el("i"); if (bg) i.style.background = bg; else i.className = "none"; b.append(i, el("span", "", n)); b.addEventListener("click", fn); return b; };
  const grid = (L, c = "s-grid") => { const g = el("div", c); g.append(...L); ui.list.append(g); return g; };
  function set(k, v) {
    put(draft, k, v); note = v ? [LOOK[k]?.[v]?.d || "", perkText(k, v)].filter(Boolean).join(" ") : ""; if (k === "horn") X.horn?.play(v); else if (k === "puff" && v) api.snd?.play("skid", { v: 0.16 }); else api.snd?.play("ui", { v: 0.3 }); H.dirty(); draw();
  }
  function section(k, t, stock) {
    if ((k === "rimc" || k === "line") && !draft.rims) return; const a = now(), L = Object.keys(LOOK[k]).filter((v) => fits(k, v, r)), on = draft[k] || "";
    if (SW.has(k)) { const p = fmt(lookPrice(k, L[0], r)); title(t || "Цвет", p); grid([...(stock ? [swatch("", stock, !on, () => set(k))] : []), ...L.map((v) => swatch(LOOK[k][v].c || "#888", LOOK[k][v].n, on === v, () => set(k, v)))]); return; }
    if (t) title(t); const state = (v) => (v === (a[k] || "") ? ["стоит", 1] : !v ? ["бесплатно", 0] : owned(k, v) ? ["куплено", 1] : [fmt(lookPrice(k, v, r)), 0]);
    const tile = (v, n) => { const b = el("button", "s-card" + (on === v ? " on" : "")), [s, own] = state(v); if (k !== "horn") b.append(pic(k, v)); b.append(el("b", "", n)); if (k === "horn") b.append(el("p", "", v ? LOOK.horn[v].d : "Держишь клавишу, он гудит.")); b.append(el("span", own ? "own" : "", s)); b.addEventListener("click", () => set(k, v)); return b; };
    grid([tile("", stock), ...L.map((v) => tile(v, LOOK[k][v].n))]);
  }
  // свой цвет: три ползунка, тачка перекрашивается на ходу
  const css = (h, s, l) => `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`, tmp = new THREE.Color();
  function mixer(key) {
    const c = tmp.set(draft[key] || "#c8352e"), q = {}; c.getHSL(q, THREE.SRGBColorSpace); if (!hsl || "#" + tmp.setHSL(hsl.h, hsl.s, hsl.l, THREE.SRGBColorSpace).getHexString() !== draft[key]) hsl = { ...q };
    const box = el("div", "s-mix"), R = [["h", "Оттенок"], ["s", "Сочность"], ["l", "Яркость"]].map(([k, n]) => { const w = el("label", "", n), i = el("input"); i.type = "range"; i.min = 0; i.max = 1; i.step = 0.004; i.value = hsl[k]; w.append(i); box.append(w); return [k, i]; });
    const tint = () => { const { h, s, l } = hsl; R[0][1].style.background = `linear-gradient(90deg, ${[0, 1, 2, 3, 4, 5, 6].map((k) => css(k / 6, Math.max(s, 0.35), Math.min(0.62, Math.max(0.38, l)))).join(", ")})`; R[1][1].style.background = `linear-gradient(90deg, ${css(h, 0, l)}, ${css(h, 1, l)})`; R[2][1].style.background = `linear-gradient(90deg, #000, ${css(h, s, 0.5)}, #fff)`; }; tint();
    for (const [k, i] of R) { i.addEventListener("input", () => { hsl[k] = Number(i.value); draft[key] = "#" + tmp.setHSL(hsl.h, hsl.s, Math.max(0.02, Math.min(0.97, hsl.l)), THREE.SRGBColorSpace).getHexString(); tint(); H.recolor(); card(); for (const b of ui.list.querySelectorAll(".s-sw.on")) b.classList.remove("on"); }); i.addEventListener("change", () => draw()); }
    title("Свой цвет"); ui.list.append(box);
  }
  function draw() {
    const keep = ui.list.scrollTop, C0 = CATS.find((c) => c[0] === cat) || CATS[0]; queue.length = 0; eye.disconnect(); ui.list.replaceChildren();
    ui.chips.replaceChildren(...CATS.map(([k, n]) => chip(n, k === cat, () => go(k))));
    if (cat === "paint") { const has = PAINTS.some((p) => p[0] === r.color), all = has ? PAINTS : [[r.color, "Заводская"], ...PAINTS]; title("Цвет кузова", fmt(FLAT.paint)); grid(all.map(([c, n]) => swatch(c, n, draft.paint === c, () => { draft.paint = c; note = ""; H.recolor(); draw(); }))); mixer("paint"); }
    else if (cat === "glow") { title("Свет под днищем", fmt(FLAT.glow)); grid([["", "Без неё"], ...GLOWS].map(([c, n]) => swatch(c, n, draft.glow === c, () => { draft.glow = c; H.recolor(); draw(); }))); mixer("glow"); }
    else if (cat === "plate") plate();
    else for (const [k, t, stock] of C0[2]) section(k, t, stock);
    if (cat === "rims" && !draft.rims) ui.list.append(el("p", "s-note", "Цвет и полосу на шине выберешь, когда поставишь новый диск."));
    ui.list.scrollTop = keep; card();
  }
  function plate() {
    title("Свой номер", fmt(FLAT.plate)); const box = el("div", "s-plate"), inp = el("input"); inp.type = "text"; inp.maxLength = 6; inp.placeholder = "А777АА"; inp.value = draft.plate || ""; inp.setAttribute("aria-label", "Буква, три цифры, две буквы"); inp.autocomplete = "off"; box.append(inp, el("b", "", "777"));
    const quick = el("div", "s-quick"), use = (n) => { draft.plate = n; H.dirty(); }; for (const n of ["А777АА", "Х142ХА", "В001ОР", "М555ММ", "Е067КХ", "О888ОО"]) quick.append(btn(n, () => { use(n); draw(); }, draft.plate === n)); if (now().plate || draft.plate) quick.append(btn("Обычный", () => { use(""); draw(); }, !draft.plate));
    ui.list.append(box, el("p", "s-note", "Буква, три цифры, две буквы. Буквы только А, В, Е, К, М, Н, О, Р, С, Т, У, Х."), quick);
    inp.addEventListener("input", () => { const at = inp.selectionStart; inp.value = inp.value.toUpperCase(); inp.setSelectionRange(at, at); const p = cleanPlate(inp.value); if (p && p !== draft.plate) { use(p); card(); } });
  }
  function card() {
    const L = toBuy(), sum = L.reduce((a, q) => a + q.p, 0), W = look(), sw = swag(r, W), ch = changed(), poor = X.money() < sum, box = ui.card; box.replaceChildren();
    const bar = el("div", "s-bar"), i = el("i"), k = el("i"); k.style.width = Math.max(3, sw) + "%"; i.append(k); bar.append(el("span", "", "Понты"), el("b", "", sw), i); box.append(H.who(r), bar); if (note) box.append(el("p", "", note));
    if (cat === "wrap" && draft.wrap) { const g = el("div", "fitr-sws"), P = WRAPS[draft.wrap].pal; for (const [q, v] of Object.entries(P)) { const b = el("button", "fitr-sw" + (draft.wrc === q ? " on" : "")), [a, c = a, e = c] = v.c; b.style.background = `linear-gradient(135deg, ${a} 42%, ${c} 42% 72%, ${e} 72%)`; b.title = v.n; b.setAttribute("aria-label", "Расцветка: " + v.n); b.addEventListener("click", () => { draft.wrc = q; H.recolor(); draw(); }); g.append(b); } box.append(el("p", "", "Расцветка: " + P[draft.wrc].n.toLowerCase() + "."), g); }
    if (L.length) { const l = el("div", "fitr-buy"); for (const q of L) { const p = el("p"), x = el("button", "", "Снять"); x.addEventListener("click", () => { const a = now(); if (q.k === "paint" || q.k === "glow" || q.k === "plate") draft[q.k] = a[q.k]; else { put(draft, q.k, a[q.k]); if (q.k === "rims") for (const z of ["rimc", "line"]) if (a[z]) draft[z] = a[z]; else delete draft[z]; } note = ""; H.dirty(); draw(); }); p.append(el("span", "", q.n), el("b", "", fmt(q.p)), x); l.append(p); } box.append(l); }
    const row = el("div", "map-row"); if (ch) row.append(btn("Сбросить", () => { draft = now(); note = ""; H.dirty(); draw(); }), btn(poor ? `Нужно ${fmt(sum)}` : sum ? `Поставить за ${fmt(sum)}` : "Поставить", buy, true, poor)); else { if (!note && !(cat === "wrap" && draft.wrap)) box.append(el("p", "", "Выбирай детали слева, тачка примеряет их сразу. Больше понтов, больше платят за сторис, такси и блог.")); row.append(btn("Подать сюда", () => H.sendCar(id), true)); } box.append(row);
  }
  function buy() {
    const L = toBuy(), sum = L.reduce((a, q) => a + q.p, 0), a = now(), W = cleanLook(draft, r); if (a.top === "box" && W?.top !== "box" && !X.bag.shrinkTrunk(id)) { api.toast("В боксе вещи. Сначала разгрузи багажник", 2200); return; } if (!X.pay(sum)) { api.toast("Не хватает денег", 1200); return; }
    const all = (C.carLook ||= {}), has = ((C.carHas ||= {})[id] ||= []); if (W) all[id] = W; else delete all[id]; for (const q of L) has.push(q.k + ":" + q.v); if (has.length > 400) has.splice(0, has.length - 400);
    if (draft.paint === r.color) delete C.paint[id]; else C.paint[id] = draft.paint; for (const k of ["glow", "plate"]) if (draft[k]) C[k][id] = draft[k]; else delete C[k][id];
    api.persist(); if (sum) api.sfx.big(); api.snd?.play("lock", { v: 0.5, at: 0.12 }); note = sum ? "Готово, всё стоит. Купленное можно снимать и ставить обратно бесплатно." : "Готово."; draft = now(); H.refreshOwn(id); H.dirty(); draw(); X.onStyle?.(id, sum);
  }
  function go(k) { cat = k; zoom = 0; note = ""; ui.list.scrollTop = 0; H.aim(look0()); draw(); }

  return {
    enter(ride, c) { r = ride; id = r.id; if (c && CATS.some((q) => q[0] === c)) cat = c; draft = now(); zoom = 0; note = ""; H.aim(look0()); },
    draw, view, tick, step, go, wheel(d) { zoom = Math.max(0, Math.min(1, zoom + d)); }, leave() { queue.length = 0; eye.disconnect(); pics.clear(); },
    get look() { return look(); }, get paint() { return draft.paint; }, get glow() { return draft.glow; }, get num() { return draft.plate || C.plate[id]; }, get dark() { return cat === "lamp" || cat === "glow"; }, get cat() { return cat; }, get draft() { return draft; }, get left() { return queue.length; },
  };
}
