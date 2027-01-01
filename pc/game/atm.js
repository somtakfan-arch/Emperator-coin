// Банкоматы по всей Москве, карта и «отмывка»: новый нал можно положить на счёт только через три минуты.
// Возраст денег считаем по игровому времени: пачки лежат в C.fresh как [сумма, сколько секунд осталось].
const CLEAN = 180, hyp = Math.hypot;
export const CARDS = [null, { n: "Обычная", p: 0, lim: 1e6 }, { n: "Золотая", p: 50000, lim: 2e7 }, { n: "Чёрная", p: 500000, lim: 2e9 }];

export function createAtm(THREE, X, o) {
  const { P, C, save, api, fmt } = X; let prev = C.cash, text = "";
  const L = (C.fresh = (Array.isArray(C.fresh) ? C.fresh : []).filter((q) => Array.isArray(q) && q[0] > 0 && q[1] > 0).map(([v, t]) => [+v, Math.min(CLEAN, +t)]));

  // ───────── сколько нала уже чистое ─────────
  function sync() {
    const d = C.cash - prev; prev = C.cash;
    if (d > 0) { const q = L[L.length - 1]; if (q && q[1] > CLEAN - 4) q[0] += d; else L.push([d, CLEAN]); }
    else if (d < 0) { let k = -d; while (k > 0 && L.length) { const q = L[L.length - 1], a = Math.min(k, q[0]); q[0] -= a; k -= a; if (q[0] <= 0) L.pop(); } } // тратится сначала свежее
  }
  const dirty = () => { sync(); return L.reduce((a, q) => a + q[0], 0); }, clean = () => { const d = dirty(); return Math.max(0, Math.floor(C.cash - d)); };
  const wait = () => { sync(); return L.length ? Math.ceil(L[0][1]) : 0; }, mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function tick(dt) { sync(); for (let i = L.length - 1; i >= 0; i--) if ((L[i][1] -= dt) <= 0) L.splice(i, 1); }
  // на счёт: только отлежавшееся. fee — комиссия
  const room = () => Math.max(0, X.safeCap() - save.coins);
  function put(v, fee = 0, label = "банкомат") {
    v = Math.floor(Math.min(v, clean(), room() / (1 - fee))); if (!(v > 0)) return 0; const got = Math.floor(v * (1 - fee));
    C.cash -= v; prev = C.cash; save.coins += got; o.log(`${label}: +${fmt(got)}${fee ? `, комиссия ${fmt(v - got)}` : ""}`); api.persist(); api.sfx.coin?.(); X.event("deposit"); return got;
  }
  // снятое со счёта уже чистое
  function out(v, label = "банкомат") { sync(); v = Math.floor(Math.min(v, save.coins)); if (!(v > 0)) return 0; save.coins -= v; C.cash += v; prev = C.cash; o.log(`${label}: −${fmt(v)}`); api.persist(); api.sfx.coin?.(); return v; }
  const note = () => { const d = dirty(); return d > 0 ? `Ещё не отлежалось ${fmt(d)}, ближайшее через ${mmss(wait())}.` : "Весь нал чистый."; };

  // ───────── спросить сумму ─────────
  // go: [[подпись, (сумма) => …, сколько можно], …]
  function ask({ title, text, quick = [], go, back }) {
    const body = document.createElement("div"), inp = document.createElement("input"), row = document.createElement("div"); body.className = "sum"; inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 13; inp.placeholder = "Сумма"; inp.autocomplete = "off"; inp.setAttribute("aria-label", "Сумма"); row.className = "sum-q"; body.append(inp, row);
    const val = () => Number(inp.value.replace(/\D/g, "")) || 0, set = (v) => { inp.value = v ? Math.floor(v).toLocaleString("ru-RU") : ""; }; inp.addEventListener("input", () => set(val()));
    for (const v of [...new Set(quick.map((q) => Math.floor(q)).filter((q) => q > 0))].sort((a, b) => a - b)) { const b = document.createElement("button"); b.className = "map-btn"; b.textContent = fmt(v); b.addEventListener("click", () => set(v)); row.append(b); }
    X.dialog({ title, text, body, options: [...go.map(([label, fn, max], i) => ({ label, main: !i, keep: true, disabled: max != null && max < 1, fn: () => { const v = Math.min(val(), max ?? 1e9); if (v < 1) { api.toast("Сначала впиши сумму", 1100); inp.focus(); return; } X.closeDialog(); fn(v); } })), { label: "Назад", fn: back }] }); setTimeout(() => inp.focus(), 60);
  }

  // ───────── меню банкомата ─────────
  function menu() {
    if (!C.card) { X.dialog({ title: "Ладья Банк", text: "Карты у тебя ещё нет. Оформление на месте, бесплатно. Деньги на счёте не отберёт ни мент, ни бандит.", options: [{ label: "Получить карту", main: true, fn: () => { C.card = 1; api.persist(); api.sfx.big?.(); api.toast("Карта твоя. На счёте можно держать до 1 000 000", 1800); menu(); } }, { label: "Уйти" }] }); return; }
    const c = clean(), r = room(), up = CARDS[C.card + 1];
    X.dialog({ title: `Карта «${CARDS[C.card].n}»`, text: `На счёте ${fmt(save.coins)}, при себе ${fmt(C.cash)}. ${note()}`, options: [
      { label: "Положить чистый нал", sub: r < 1 ? "на счёте больше не помещается" : fmt(Math.min(c, r)), main: c > 0 && r > 0, disabled: c < 1 || r < 1, fn: () => { const v = put(Infinity); api.toast(`На счёте +${fmt(v)}`, 1400); } },
      { label: "Положить часть", disabled: c < 1 || r < 1, keep: true, fn: () => ask({ title: "Сколько положить", text: note(), quick: [c / 4, c / 2, c], go: [["Положить", (v) => api.toast(`На счёте +${fmt(put(v))}`, 1400), Math.min(c, r)]], back: menu }) },
      { label: "Снять", disabled: save.coins < 1, keep: true, fn: () => ask({ title: "Сколько снять", text: `На счёте ${fmt(save.coins)}.`, quick: [1000, 10000, 100000].filter((v) => v <= save.coins), go: [["Снять", (v) => api.toast(`Снял ${fmt(out(v))}`, 1400), save.coins]], back: menu }) },
      ...(X.lan?.on && X.lan.players.size ? [{ label: "Перевести игроку", disabled: save.coins < 1, keep: true, fn: () => send() }] : []),
      ...(up ? [{ label: `Карта «${up.n}»`, sub: `${up.p ? fmt(up.p) + ", " : ""}${up.lim >= 2e9 ? "без предела" : "до " + fmt(up.lim)}`, disabled: X.money() < up.p, fn: () => { if (X.pay(up.p)) { C.card++; api.persist(); api.sfx.big?.(); api.toast(`Карта «${up.n}» твоя`, 1500); } } }] : []),
      { label: "Уйти" }] });
  }
  // перевод по имени: всем, кто сейчас на сервере
  function send(back = menu) {
    const all = X.lan?.on ? [...X.lan.players.values()] : []; if (!all.length) { api.toast("На сервере больше никого", 1400); return; }
    X.dialog({ title: "Кому перевести", text: `На счёте ${fmt(save.coins)}. Деньги придут сразу.`, options: [...all.map((p) => ({ label: p.who.nick, keep: true, fn: () => ask({ title: `Перевод: ${p.who.nick}`, text: `На счёте ${fmt(save.coins)}.`, quick: [1000, 10000, 100000].filter((v) => v <= save.coins), go: [["Перевести", (v) => X.lan.deals.card(p, v), save.coins]], back: () => send(back) }) })), { label: "Назад", fn: back }] });
  }

  // ───────── сам банкомат: вмурован в стену, экран и вывеска светятся ─────────
  (() => {
    const box = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), join = (A) => { const pos = [], nor = [], uv = [], ix = []; for (const g of A) { const b = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) ix.push(i + b); } const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); r.setIndex(ix); return r; };
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512; const g = cv.getContext("2d"), W = '"Roboto Condensed", "Arial Narrow", sans-serif';
    g.fillStyle = "#0f5a46"; g.fillRect(0, 0, 512, 150); g.fillStyle = "#f5f2e6"; g.font = `800 64px ${W}`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("Ладья Банк", 120, 58); g.font = `600 38px ${W}`; g.fillText("Банкомат", 120, 112);
    g.beginPath(); for (const [x, y] of [[34, 118], [34, 100], [44, 92], [44, 64], [34, 56], [34, 34], [48, 34], [48, 46], [60, 46], [60, 34], [74, 34], [74, 46], [86, 46], [86, 34], [100, 34], [100, 56], [90, 64], [90, 92], [100, 100], [100, 118]]) g.lineTo(x, y); g.fill();
    g.fillStyle = "#123b6b"; g.fillRect(0, 150, 512, 362); g.fillStyle = "#e9f1ff"; g.font = `700 52px ${W}`; g.textAlign = "center"; g.fillText("Вставьте карту", 256, 230); g.fillStyle = "#1d5596"; for (const [x, y] of [[30, 300], [270, 300], [30, 400], [270, 400]]) { g.beginPath(); g.roundRect(x, y, 212, 78, 12); g.fill(); } g.fillStyle = "#e9f1ff"; g.font = `600 34px ${W}`; for (const [t, x, y] of [["Снять", 136, 340], ["Внести", 376, 340], ["Перевод", 136, 440], ["Баланс", 376, 440]]) g.fillText(t, x, y);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const face = (w, h, x, y, z, v0, v1, rx = 0) => { const q = new THREE.PlaneGeometry(w, h), a = q.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, v0 + a.getY(i) * (v1 - v0)); return q.rotateX(rx).translate(x, y, z); };
    const S = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMap: o.envMap, envMapIntensity: 0.7 });
    o.things.define("atm", [
      { geo: join([box(0.86, 1.82, 0.4, 0, 0.91, 0.2), box(0.94, 0.34, 0.48, 0, 1.98, 0.24), box(0.8, 0.1, 0.22, 0, 0.98, 0.47, 0.12), box(0.92, 0.12, 0.44, 0, 0.06, 0.22)]), mat: S("#2f3a38", 0.5, 0.35) },
      { geo: join([box(0.58, 0.44, 0.03, 0, 1.42, 0.4), box(0.3, 0.16, 0.03, -0.14, 1.06, 0.49, 0.5), box(0.5, 0.035, 0.03, 0, 0.8, 0.405), box(0.12, 0.02, 0.04, 0.27, 1.13, 0.41)]), mat: S("#101315", 0.4, 0.2) },
      { geo: join([...Array.from({ length: 12 }, (_, i) => box(0.05, 0.015, 0.025, -0.22 + (i % 4) * 0.066, 1.1 - Math.floor(i / 4) * 0.022, 0.51 + Math.floor(i / 4) * 0.034)), box(0.1, 0.03, 0.02, 0.27, 1.16, 0.405)]), mat: S("#c9ced2", 0.35, 0.8) },
      { geo: join([face(0.5, 0.35, 0, 1.42, 0.424, 0, 0.706), face(0.9, 0.27, 0, 1.98, 0.49, 0.706, 1)]), mat: o.things.common({ map: tx, emissive: "#fff", emissiveMap: tx, emissiveIntensity: 0.9, roughness: 0.5 }), ns: true },
    ], { n: 14, d: 110 });
  })();

  // ───────── кто рядом ─────────
  const around = (r = 1) => { const T = o.T, i = Math.floor(P.x / T), j = Math.floor(P.z / T), A = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) A.push(...o.things.atms(i + a + "," + (j + b))); return A; };
  let near0 = [], seek = 0;
  function step(dt, near) {
    if ((seek -= dt) < 0) { seek = 0.5; near0 = around().filter((a) => hyp(a.x - P.x, a.z - P.z) < 40); } if (P.car || P.knocked || P.doll) return;
    for (const a of near0) { const e = a.m.elements, x = a.x + e[8] * 0.9, z = a.z + e[10] * 0.9, d = hyp(x - P.x, z - P.z); o.dots.add(x, 1.25, z, d, 18); if (d < 1.5) near(d + 0.1, { title: "Банкомат", label: C.cash > 0 ? "Положить или снять" : "К счёту", fn: menu }); }
  }
  // значки на карту: все, что в подгруженных кварталах
  let pins = [], pinT = 0; const map = () => { const t = performance.now(); if (t > pinT) { pinT = t + 1500; pins = around(3).map((a) => ({ kind: "bank", style: "ink", x: a.x, z: a.z, name: "Банкомат", sub: "Положить, снять, перевести" })); } return pins; };
  const nearest = () => around(3).sort((a, b) => hyp(a.x - P.x, a.z - P.z) - hyp(b.x - P.x, b.z - P.z))[0];
  return { tick, step, put, out, clean, dirty, wait, note, room, ask, menu, send, map, nearest, mmss, limit: () => CARDS[C.card || 0]?.lim || 0, around };
}
