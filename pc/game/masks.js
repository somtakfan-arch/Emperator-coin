// Маски героя: какие есть, какая надета, как она прячет от розыска и где на ней заработать.
//
// createMasks(X, Q) → { on, look, wear, quick, step, off, shop }
//   Q: { hero: () => пересобрать героя, moto: () => герой в шлеме, unseen: () => копы потеряли из виду, calmDown: () => сменил приметы }
import { MASKS } from "./items.js";

const HEADS = new Set(["bear", "coon", "matr", "snowy", "ded"]);
const WORDS = {
  ded: ["«С Новым годом!» — «И вас, Дедушка!»", "«Дедушка, а подарок?» — «Подарок будет в январе»", "«А где Снегурочка?» — «На корпоративе»", "«Вы настоящий?» — «Паспорт дома забыл»"],
  any: ["«Можно с вами фотку?»", "«Мам, смотри, какой большой!»", "«Обними жену, я сниму»", "«Для сторис пойдёт»", "«Это вы вчера на Арбате стояли?»"],
};

export function createMasks(X, Q) {
  const { C, P, G, api, fmt } = X, own = () => (C.masks ||= []), cur = () => C.maskKind || "bandana";
  const has = (k) => (k === "bandana" ? X.bag.count("mask") > 0 : own().includes(k));
  const all = () => ["bandana", ...own()], name = (k) => (k === "ded" && C.wardrobe.body.female ? "Костюм Снегурочки" : MASKS[k].n);
  // в чём героя видят прохожие: под шлемом и на службе маски нет
  const look = () => (C.maskOn && !Q.moto() && X.shiftKind() !== "cop" ? cur() : null);
  function wear(on, k = cur()) {
    if (on && !has(k)) return false; const lost = !!C.maskOn !== !!on && Q.unseen(); C.maskOn = !!on; if (on) C.maskKind = k; eye = 0; Q.hero(); api.persist();
    if (lost) Q.calmDown(); return true;
  }
  // кнопка X: надеть последнюю, снять надетую
  function quick() {
    if (P.doll || P.knocked || P.handsUp) return; if (X.shiftKind() === "cop") { api.toast("На службе без масок", 1100); return; }
    if (C.maskOn) { wear(false); api.toast("Маску снял", 900); return; } const k = has(cur()) ? cur() : all().find(has);
    if (!k) { api.toast("Маски нет. Бандана и балаклава лежат на чёрном рынке", 1900); return; } wear(true, k); api.toast(name(k), 900);
  }
  const off = () => { if (C.maskOn) { C.maskOn = false; Q.hero(); } };
  // во сколько раз медленнее растёт розыск
  const hide = () => (C.maskOn ? MASKS[cur()].hide : 1);

  // мент рядом замечает закрытое лицо. Ростовая голова на улице никого не удивляет, вязаная маска и Дед Мороз зимой тоже
  let eye = 0, tick = 0, wait = 0, T = 0; const seen = new WeakMap(); // кто уже дал денег: снова подойдёт через пару минут
  const odd = (k) => (k === "bandana" || k === "balaclava" ? true : k === "nordic" || k === "ded" ? !X.winter() : false);
  function notice() {
    if (!C.maskOn || X.heat() >= 1 || X.inside() || P.car || X.shift() || !odd(cur())) { eye = 0; return; }
    const n = X.npcs.find((n) => n.cop && n.state !== "down" && Math.hypot(n.x - P.x, n.z - P.z) < 13 && G.sees(n.x, n.z, P.x, P.z)); eye = n ? eye + 0.5 : Math.max(0, eye - 0.5);
    if (eye === 1.5) api.toast("Мент косится на маску", 1200); if (eye >= 4) { eye = 0; X.addHeat(1.15 / hide(), true); X.alertCops?.(24); api.toast("Мент велел снять маску. Беги или снимай", 1800); }
  }
  // в ростовой кукле и костюме прохожие сами дают деньги
  function offer(near) {
    if (!C.maskOn || !HEADS.has(cur()) || wait > 0 || P.car || X.inside() || X.heat() >= 1 || X.shift() || X.guns?.armed?.()) return; let best = null, bd = 2.6;
    for (const p of X.crowd?.people || []) { if (p.dead || p.doll || T - (seen.get(p) ?? -999) < 150 || ["flee", "run", "sit", "skate", "drum", "march"].includes(p.mode)) continue; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = p; } }
    if (best) near(bd, { label: cur() === "ded" ? "Поздравить с Новым годом" : "Сфоткаться за деньги", fn: () => pose(best) });
  }
  function pose(p) {
    seen.set(p, T); wait = 7; p.dir = Math.atan2(P.x - p.x, P.z - p.z); if (p.mode === "walk" || p.mode === "stand" || p.mode === "phone") { p.mode = cur() === "ded" ? "cheer" : "phone"; p.t = 4; } P.dir = Math.atan2(p.x - P.x, p.z - P.z);
    const w = Math.max(0.8, Math.min(2.4, X.districtAt(P.x, P.z).wealth || 1)), v = Math.round(((cur() === "ded" ? 260 : 180) * (0.6 + Math.random() * 0.9) * w) / 10) * 10, L = cur() === "ded" ? WORDS.ded : WORDS.any;
    X.emote?.("wave"); C.cash += v; C.stats.photos = (C.stats.photos || 0) + 1; api.sfx.coin(); api.toast(`${L[Math.floor(Math.random() * L.length)]} +${fmt(v)}`, 2000); X.onXp?.(2); api.persist();
  }
  function step(dt, near) { T += dt; wait -= dt; if ((tick -= dt) <= 0) { tick = 0.5; notice(); } offer(near); }

  // покупка: барыга и ларёк на ярмарке показывают один и тот же список
  function shop(title, kinds, text) {
    X.dialog({ title, text: text || "Лицо под маской не запомнят. Надеваешь кнопкой X или в сумке.", options: [
      ...kinds.map((k) => { const M = MASKS[k], h = has(k); return { label: h ? `${name(k)}: есть` : `${name(k)}, ${fmt(M.v)}`, sub: M.desc, pic: `./tex/masks/${k}.webp`, keep: true, disabled: h || X.money() < M.v, fn: () => { if (!X.pay(M.v)) return; if (k === "bandana") { if (!X.bag.add("mask", 1)) { X.pay(-M.v); api.toast("В сумке нет места", 1200); return; } } else own().push(k); C.maskKind = k; api.sfx.big(); api.persist(); shop(title, kinds, text); } }; }),
      { label: "Уйти" } ] });
  }
  return { wear, quick, off, hide, look, step, shop, all, has, name, cur };
}
