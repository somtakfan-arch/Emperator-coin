// Вещи на клавишах: навёл на вещь в сумке, нажал клавишу, и дальше она срабатывает с этой клавиши прямо на бегу.
// C.binds: клавиша → вещь. Вещь: g: снаряжение, i: расходники, m: маска, w: оружие (g:medkit, i:energy, m:balaclava, w:pm).
//
// createBinds(X, { heal(on) }) → { id(kind, k), key(id), at(built), list(), set(key, id), ask(id), nth(i), update(dt) }
import { keyOf } from "./keys.js";
import { GEAR, WEAPONS, MASKS } from "./items.js";
import { ITEMS } from "./story.js";

const LABEL = { backquote: "Ё", minus: "−", equal: "=", bracketleft: "Х", bracketright: "Ъ", semicolon: "Ж", quote: "Э", comma: "Б", period: "Ю", slash: "/", backslash: "\\", intlbackslash: "\\", capslock: "Caps", insert: "Ins", home: "Home", end: "End", pageup: "PgUp", pagedown: "PgDn", numpadadd: "Num +", numpadsubtract: "Num −", numpadmultiply: "Num *", numpaddivide: "Num /", numpaddecimal: "Num .", mouse4: "М4", mouse5: "М5" };
// на эти клавиши вешать нельзя: на них держится игра
const TAKEN = new Set(["w", "a", "s", "d", "e", "i", "arrowup", "arrowdown", "arrowleft", "arrowright", "enter", "numpadenter", "escape", "space", "tab", "shiftleft", "shiftright", "controlleft", "controlright", "altleft", "altright", "metaleft", "metaright", "contextmenu", "f11", "f12", "numlock", "printscreen", "scrolllock", "pause"]);
// что было на клавише раньше: переезжает на свободную, чтобы ничего не потерять
const BUILT = [["y", "Чат на сервере"], ["r", "Перезарядка"], ["q", "Смена оружия"], ["x", "Маска"], ["v", "Вид от первого лица"], ["m", "Карта"], ["t", "Телефон"], ["g", "Жесты"], ["c", "Осмотреться"], ["b", "Гудок"], ["h", "Помощь в нокауте"], ["f", "«Сдаться» в нокауте"], ["1", "Первый слот"], ["2", "Второй слот"], ["3", "Третий слот"], ["4", "Кулаки"]];
const SPARE = ["z", "n", "j", "k", "l", "u", "o", "p"];
const NONE = { medkit: "Аптечки кончились", bandage: "Бинты кончились", vest1: "Запасного броника нет", vest2: "Запасного броника нет", smoke: "Шашки кончились", energy: "Энергетики кончились", turbo: "«Турбина» кончилась", cap: "Кепки с очками больше нет" };
const codeOf = (e) => { const k = keyOf(e); return /^[a-z0-9]$/.test(k) || /^f\d+$/.test(k) ? k : (e.code || "").toLowerCase() || k; };
export const keyLabel = (k) => LABEL[k] || k.toUpperCase();

export function createBinds(X, o) {
  const { C, P, api } = X, $ = (s) => document.querySelector(s), B = () => (C.binds ||= { h: "g:medkit" });
  const name = (id) => { const k = id.slice(2); return { g: GEAR[k]?.n, i: ITEMS[k]?.name, m: MASKS[k] && X.masks.name(k), w: WEAPONS[k]?.n }[id[0]] || ""; };
  // можно ли повесить вещь на клавишу; id сумки → id бинда
  const id = (kind, k) => (kind === "m" ? (MASKS[k] ? "m:" + k : null) : kind === "i" ? (ITEMS[k]?.use ? "i:" + k : null) : k === "mask" ? "m:bandana" : GEAR[k]?.use ? "g:" + k : WEAPONS[k] ? "w:" + k : null);
  const key = (id) => Object.keys(B()).find((k) => B()[k] === id) || null, heals = (id) => id === "g:medkit" || id === "g:bandage";
  // куда переехало то, что было на клавише
  function moves() { const b = B(), free = SPARE.filter((k) => !b[k]), M = {}; for (const [k] of BUILT) if (b[k]) M[k] = free.shift(); return M; }
  const at = (k) => moves()[k] || k, icon = (id) => (id[0] === "m" ? `./tex/masks/${id.slice(2)}.webp` : X.items.icon(id.slice(2)));
  const left = (id) => { const k = id.slice(2); return id[0] === "g" ? X.bag.count(k) : id[0] === "i" ? C.inv[k] || 0 : id[0] === "m" ? +X.masks.has(k) : +X.bag.hasWeapon(k); };

  function set(k, id) {
    const b = B(), old = k && b[k]; for (const q of Object.keys(b)) if (b[q] === id) delete b[q]; if (k) b[k] = id; hk = ""; api.persist(); if (!k) { api.toast(`${name(id)}: клавишу убрал`, 1300); return; }
    const m = BUILT.find((q) => q[0] === k), to = m && moves()[k]; api.sfx.tone?.(700, 0.06, "sine", 0.06, 240);
    api.toast(`${name(id)} на клавише ${keyLabel(k)}` + (to ? `. ${m[1]} теперь на ${keyLabel(to)}` : old && old !== id ? `. ${name(old)} без клавиши` : ""), to ? 2800 : 1600);
  }

  // ───────── сработать ─────────
  function fire(id) {
    const t = id[0], k = id.slice(2); if (P.doll) return;
    if (t === "g") {
      let q = k; if (!X.bag.count(q) && k === "medkit" && C.hp < 100 && X.bag.count("bandage")) q = "bandage"; // аптечек нет, но есть бинт
      if (!X.bag.count(q)) { api.toast(NONE[k] || "Кончилось", 1200); return; } if (X.bag.useGear(q)) o.used?.("g:" + q);
    } else if (t === "i") { if (!C.inv[k]) { api.toast(NONE[k] || "Кончилось", 1200); return; } X.useItem(k); o.used?.(id); }
    else if (t === "m") {
      if (X.shiftKind() === "cop") { api.toast("На службе без масок", 1100); return; } const on = C.maskOn && X.masks.cur() === k;
      if (!X.masks.wear(!on, k)) { api.toast(`${name(id)}: нет с собой`, 1300); return; } api.toast(on ? "Маску снял" : name(id), 900);
    } else {
      const i = C.hands.findIndex((h) => h?.id === k); if (i >= 0) { X.guns.select(X.guns.cur === i ? -1 : i); return; }
      const S = X.bag.bagSlots(), j = S.findIndex((s) => s?.id === k); if (j < 0) { api.toast(`${name(id)}: нет с собой`, 1300); return; }
      let h = C.hands.findIndex((q) => !q); if (h < 0) h = X.guns.cur >= 0 && X.guns.cur < 3 ? X.guns.cur : 0; const was = C.hands[h]; C.hands[h] = { id: k, mag: S[j].mag || 0 }; S[j] = was ? { ...was, n: 1 } : null; X.guns.select(h);
    }
    hk = ""; api.persist(); X.onBag?.();
  }

  // ───────── клавиши ─────────
  let fake = false, want = null; // want: вещь ждёт клавишу
  function relay(type, k, repeat) { fake = true; try { dispatchEvent(new KeyboardEvent(type, { key: k, code: (k > "9" ? "Key" : "Digit") + k.toUpperCase(), repeat, bubbles: true })); } finally { fake = false; } }
  const origin = (k) => { const M = moves(); return Object.keys(M).find((q) => M[q] === k); };
  const typing = (e) => (e.target instanceof HTMLInputElement && e.target.type !== "range") || e.target instanceof HTMLTextAreaElement;
  function press(e, k) {
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (X.bag.opened) {
      if (["escape", "tab", "i"].includes(k)) { if (want) { stop(); want = null; X.bag.redraw(); } return; }
      const h = $("#inv .slot:hover:not(.empty)"), id = want || h?.dataset.bind || (h ? null : X.bag.picked()); stop(); if (e.repeat) return;
      if (!id) { if (h) api.toast("Эту вещь на клавишу не повесить", 1200); return; }
      if (k === "delete" || k === "backspace") { if (key(id)) set(null, id); } else if (TAKEN.has(k)) { api.toast(`${keyLabel(k)} занята, выбери другую`, 1300); return; } else set(k, id);
      want = null; X.bag.redraw(); return;
    }
    if (!X.active() || X.paused()) return;
    const id = B()[k];
    if (id) { stop(); if (P.knocked) { if (heals(id)) o.heal(true); } else if (!e.repeat) fire(id); return; } // в нокауте работают только аптечка и бинт
    const was = origin(k); if (was) { stop(); relay("keydown", was, e.repeat); }
  }
  function release(e, k) { if (B()[k] && heals(B()[k])) o.heal(false); const was = origin(k); if (was) relay("keyup", was, false); }
  addEventListener("keydown", (e) => { if (!fake && !typing(e)) press(e, codeOf(e)); }, true);
  addEventListener("keyup", (e) => { if (!fake && !typing(e)) release(e, codeOf(e)); }, true);
  // боковые кнопки мыши тоже считаются клавишами
  addEventListener("mousedown", (e) => { if (e.button === 3 || e.button === 4) press(e, "mouse" + (e.button + 1)); }, true);
  addEventListener("mouseup", (e) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); release(e, "mouse" + (e.button + 1)); } }, true);

  // ───────── значки на экране ─────────
  const row = document.createElement("div"); row.className = "wbinds"; $("#c-slots").prepend(row); let hk = "", ht = 0;
  function update(dt) {
    if ((ht -= dt) > 0 && hk) return; ht = 0.2; const L = list(), k = L.map((q) => q.k + q.id + q.n + q.on).join(); if (k === hk) return; hk = k || "-";
    row.replaceChildren(...L.map((q) => { const b = document.createElement("button"); b.className = "wslot" + (q.on ? " on" : "") + (q.n ? "" : " none"); b.title = q.name; b.setAttribute("aria-label", `${q.name}, клавиша ${q.label}`); const s = document.createElement("small"), im = document.createElement("img"); s.textContent = q.label; im.src = icon(q.id); im.alt = ""; b.append(s, im); if (q.id[0] === "g" || q.id[0] === "i") { const n = document.createElement("i"); n.textContent = q.n; b.append(n); } b.addEventListener("click", () => { if (X.active() && !X.paused() && !P.knocked) fire(q.id); }); return b; }));
  }
  // прячем то, чего никогда не было: по умолчанию на H висит аптечка, но пустой значок новичку ни к чему
  const list = () => Object.entries(B()).filter(([, id]) => name(id)).map(([k, id]) => ({ k, id, label: keyLabel(k), name: name(id), n: left(id), on: id[0] === "m" ? !!C.maskOn && X.masks.cur() === id.slice(2) : id[0] === "w" && X.guns.cur >= 0 && C.hands[X.guns.cur]?.id === id.slice(2) })).filter((q) => q.n || q.k !== "h" || q.id !== "g:medkit");
  return { id, key, at, list, set, name, label: keyLabel, update, nth: (i) => { const q = list()[i]; if (q && !P.knocked) fire(q.id); }, ask: (id) => { want = id; }, get want() { return want; }, drop: () => { want = null; }, moved: () => { const M = moves(); return BUILT.filter(([k]) => M[k]).map(([k, n]) => [k, M[k], n]); }, _fire: fire };
}
