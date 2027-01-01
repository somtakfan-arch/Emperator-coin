// Нокаут вместо мгновенной смерти: ползёшь на четвереньках, пока идёт счёт. Можно вколоть аптечку, дождаться ареста или сдаться.
// Дальше экран «Провал»: выбираешь, где очнуться.
import { keyOf } from "./keys.js";
const TIME = 28, REVIVE = 2.6, CUFF = 3.2;

export function createKnock(X, o) {
  const { P, C, api, fmt } = X, $ = (s) => document.querySelector(s);
  const el = { box: $("#c-knock"), t: $("#knock-t"), give: $("#knock-give"), heal: $("#knock-heal"), healP: $("#knock-heal-p"), arr: $("#c-arrest"), arrT: $("#arrest-t"), arrP: $("#arrest-p"), fail: $("#fail"), why: $("#fail-why"), list: $("#fail-list"), auto: $("#fail-auto"), go: $("#fail-go") };
  let on = false, t = 0, done = null, by = "", healOn = false, healT = 0, cuff = 0, cop = null, failT = 0, place = null, grab = 0;

  const kit = () => (X.bag.count("medkit") ? "medkit" : X.bag.count("bandage") ? "bandage" : null);
  function down(who, cb) {
    if (on) return; on = true; t = TIME; done = cb; by = who || ""; healT = cuff = 0; healOn = false; cop = null;
    if (P.car) o.exitCar(); P.knocked = true; P.handsUp = false; o.stopRun(); X.guns.select(-1); X.hud?.stop();
    document.body.classList.add("knocked"); el.box.hidden = false; draw(); api.sfx.tone?.(90, 0.8, "sine", 0.14, -40);
    api.toast(kit() ? "Тебя вырубили. Вколи аптечку, пока не добили" : "Тебя вырубили. Отползай, пока не повязали", 2400);
  }
  // подписи кнопок: клавиши можно переназначить
  const cap = (b, t) => { const k = b.querySelector("kbd"); if (k && k.textContent !== t) k.textContent = t; };
  function draw() { const B = X.binds; if (B) { cap(el.give, B.label(B.at("f"))); cap(el.heal, B.label((X.bag.count("medkit") && B.key("g:medkit")) || (X.bag.count("bandage") && B.key("g:bandage")) || B.at("h"))); } el.t.textContent = Math.ceil(t); const k = kit(); el.heal.hidden = !k; if (k) el.heal.firstChild.textContent = k === "medkit" ? "Вколоть аптечку" : "Замотаться бинтом"; }
  function clear() { on = false; P.knocked = false; document.body.classList.remove("knocked"); el.box.hidden = true; el.arr.hidden = true; }
  function up(hp) { const cb = done; done = null; clear(); cb?.(); C.hp = hp; api.persist(); }
  function revive() { const k = kit(); if (!k) return; X.bag.take(k, 1); up(k === "medkit" ? 70 : 35); api.sfx.coin?.(); api.toast("Поднялся. Уходи отсюда", 1500); }

  function update(dt) {
    if (el.arr.hidden === !!arrestK) el.arr.hidden = !arrestK; arrestK && (el.arrP.style.width = Math.min(100, arrestK * 100) + "%"); if ((arrestHold -= dt) < 0) arrestK = 0;
    if (!on) return;
    t -= dt; if (Math.ceil(t) !== +el.t.textContent) draw(); C.hp = 0;
    // держишь кнопку — перевязываешься, пополз — сбилось
    if (healOn && !P.moving) { healT += dt; if (healT >= REVIVE) { revive(); return; } } else healT = Math.max(0, healT - dt * 3);
    el.healP.style.width = (healT / REVIVE) * 100 + "%";
    // мент рядом надевает браслеты
    let near = null, nd = 2.1; if (!X.inside()) for (const n of X.npcs) if (n.cop && n.state !== "down" && X.heat() >= 0.5) { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < nd) { nd = d; near = n; } }
    if (near) { hold(near, dt); cop = near; cuff += dt; progress(cuff / CUFF, "Арест…"); if (cuff >= CUFF) { const c = cop; up(30); X.stopped(c); return; } } else cuff = Math.max(0, cuff - dt * 0.7);
    if (t <= 0) lose();
  }
  // мент встаёт за спину и застёгивает наручники, герой в это время на коленях
  function hold(n, dt) {
    const k = Math.min(1, dt * 5), tx = P.x + Math.sin(P.dir) * 0.6, tz = P.z + Math.cos(P.dir) * 0.6; n.cuffT = 0.3; n.phase = 0;
    n.x += (tx - n.x) * k; n.z += (tz - n.z) * k; n.dir += Math.atan2(Math.sin(P.dir - n.dir), Math.cos(P.dir - n.dir)) * k;
  }
  const tv = new X.THREE.Vector3(), pv = new X.THREE.Vector3();
  function poseCop(n) {
    const h = n.rig, w = Math.sin(performance.now() / 160) * 0.02; h.inner.position.y = -0.1; h.hips.rotation.set(-0.16, 0, 0); h.torso.rotation.set(-0.34, 0, 0); h.chest.rotation.set(-0.22, 0, 0); h.head.rotation.set(-0.25, 0, 0);
    for (const i of [0, 1]) { h.legs[i].rotation.set(i ? 0.72 : 0.1, 0, (i ? 1 : -1) * 0.09); h.knees[i].rotation.set(i ? -0.72 : -0.5, 0, 0); h.feet[i].rotation.set(i ? 0.1 : 0.35, 0, 0); }
    h.root.updateWorldMatrix(true, true);
    for (const s of [-1, 1]) X.reach(h, s, tv.set(P.x + Math.sin(P.dir) * 0.2 + Math.cos(P.dir) * s * 0.09, 0.63 + w * s, P.z + Math.cos(P.dir) * 0.2 - Math.sin(P.dir) * s * 0.09), pv.set(Math.cos(P.dir) * s * 0.6, -0.5, -Math.sin(P.dir) * s * 0.6));
  }
  let arrestK = 0, arrestHold = 0;
  function progress(k, text) { arrestK = Math.max(0.01, k); arrestHold = 0.25; if (el.arrT.textContent !== text) el.arrT.textContent = text; }

  // ───────── провал ─────────
  function lose() {
    if (!on) return; const cash = C.cash, loot = X.bag.lootValue(); const left = X.lan?.lost() || false; clear(); X.pause(true); document.exitPointerLock?.(); document.body.classList.add("failed"); el.fail.hidden = false; failT = 10; api.sfx.tone?.(60, 1.4, "sine", 0.16, -20);
    el.why.textContent = `${by ? "Тебя уложил " + by + ". " : "Ты не встал. "}` + (cash > 0 || loot > 0 ? `Пропало ${[cash > 0 ? fmt(cash) + " налом" : "", loot ? "товара на " + fmt(loot) : ""].filter(Boolean).join(" и ")}. ` : "Терять при себе было нечего. ") + (left ? "Рюкзак со всем, что внутри, остался лежать на улице. Стволы в руках," : "Стволы,")+ " багажник, схрон и сейф целы.";
    const L = o.places(); place = L[0];
    el.list.replaceChildren(...L.map((p) => { const b = document.createElement("button"); b.className = "fail-p" + (p === place ? " on" : ""); b.append(p.name); const s = document.createElement("small"); s.textContent = p.sub; b.append(s); b.addEventListener("click", () => { place = p; failT = 99; el.auto.textContent = "Время не ограничено"; [...el.list.children].forEach((q) => q.classList.toggle("on", q === b)); }); return b; }));
    tick();
  }
  let timer = 0;
  function tick() { clearTimeout(timer); if (el.fail.hidden) return; if (failT < 90) { el.auto.textContent = `Сам очнёшься через 00:${String(Math.max(0, failT)).padStart(2, "0")}`; if (failT-- <= 0) { rise(); return; } } timer = setTimeout(tick, 1000); }
  function rise() { if (el.fail.hidden) return; el.fail.hidden = true; clearTimeout(timer); document.body.classList.remove("failed"); const cb = done; done = null; o.respawn(place, () => { cb?.(); }); }
  el.go.addEventListener("click", rise);
  el.give.addEventListener("click", () => { if (on && !X.paused()) lose(); });
  const hs = (v) => (e) => { e.preventDefault(); healOn = v; };
  el.heal.addEventListener("pointerdown", hs(true)); for (const q of ["pointerup", "pointercancel", "pointerleave"]) el.heal.addEventListener(q, hs(false));
  addEventListener("keydown", (e) => { const k = keyOf(e); if (!el.fail.hidden) { if (k === "enter") rise(); return; } if (!on || X.paused()) return; if ((k === "f" || k === "а") && !e.repeat) lose(); else if (k === "h" || k === "р") healOn = true; });
  addEventListener("keyup", (e) => { const k = keyOf(e); if (k === "h" || k === "р") healOn = false; });

  // поза: на четвереньках, руки и колени по очереди
  // other — ползёт не герой, а другой игрок с сервера
  function pose(h, phase, moving, other) {
    if (!on && !other) return;
    if (cuff > 0 && !other) {
      const w = Math.sin(performance.now() / 300) * 0.03, k = Math.min(1, cuff * 3); h.inner.position.y = -0.42; h.hips.rotation.set(-0.1, 0, 0); h.torso.rotation.set(-0.1 + w, 0, 0); h.chest.rotation.set(-0.08, 0, 0); h.head.rotation.set(-0.5 + w, 0, 0);
      for (const i of [0, 1]) { const s = i ? 1 : -1; h.legs[i].rotation.set(0.1, 0, s * 0.1); h.knees[i].rotation.set(-1.62, 0, 0); h.feet[i].rotation.set(-0.9, 0, 0); h.arms[i].rotation.set(-0.72 * k, 0, -s * 0.2 * k); h.elbows[i].rotation.set(0.5 * k, -s * 0.9 * k, 0); }
      return;
    }
    const a = moving ? Math.sin(phase * 0.55) * 0.42 : 0, br = Math.sin(performance.now() / 420) * 0.03, heal = healT > 0 && !other;
    h.inner.position.y = -0.44 + Math.abs(a) * 0.03; h.hips.rotation.set(-1.32 + br, a * 0.08, a * 0.06); h.torso.rotation.set(0.05, 0, 0); h.chest.rotation.set(0, a * 0.12, 0); h.head.rotation.set(heal ? -0.2 : 0.55 + br, 0, 0);
    for (const i of [0, 1]) { const s = i ? -a : a; h.legs[i].rotation.set(1.32 + s, 0, (i ? 1 : -1) * 0.05); h.knees[i].rotation.set(-1.5 - s * 0.6, 0, 0); h.feet[i].rotation.set(-0.9, 0, 0); h.arms[i].rotation.set(1.42 - s, 0, (i ? 1 : -1) * 0.1); h.elbows[i].rotation.set(0.16 + Math.max(0, -s) * 0.5, 0, 0); }
    if (heal) { h.arms[1].rotation.set(0.7, 0, -0.5); h.elbows[1].rotation.set(1.9, 0, 0); }
  }
  // руки в наручниках за спиной, ноги идут как обычно
  function tied(h) { for (const i of [0, 1]) { const s = i ? 1 : -1; h.arms[i].rotation.set(-0.66, 0, -s * 0.2); h.elbows[i].rotation.set(0.5, -s * 0.9, 0); } h.head.rotation.x -= 0.2; }
  return { tied, raise: up, heal: (v) => { healOn = v; }, down, update, pose, poseCop, progress, lose, get on() { return on; }, get failing() { return !el.fail.hidden; }, get left() { return t; }, rise };
}
