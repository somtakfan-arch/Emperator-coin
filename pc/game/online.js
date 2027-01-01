// Онлайн в городе: другие игроки на улицах, чужие бизнесы и дома, налёты на игроков,
// банды игроков и их районы, рейтинг самых богатых за неделю.
// Хранилище — Firestore проекта игры, нужен вход в аккаунт. Без входа играешь один.
// Для теста без сервера: ?mp=local — вкладки одного браузера видят друг друга через localStorage.

import { ITEM_BY_ID, modelOf } from "./fashion.js";
import { cleanLook } from "./carlook.js";

const V = "12.19.0";
const CDN = `https://www.gstatic.com/firebasejs/${V}`;
const CELL = 500;           // метров: игроков ищем в 3×3 клетки вокруг
const LIVE_MS = 45000;      // столько живёт отметка игрока без обновлений
const RAID_MS = 40000;      // столько надо простоять у кассы игрока
const TAX = 0.1;            // налог банде, которая держит район

export const weekId = (t = Date.now()) => {
  const d = new Date(t);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const y = d.getUTCFullYear(), jan4 = new Date(Date.UTC(y, 0, 4));
  const w = 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
};
const cellOf = (x, z) => `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`;
const near9 = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(`${i + a}:${j + b}`); return out; };
const code6 = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

// ───────── хранилища ─────────
async function firestoreStore() {
  const { fb } = await import("./account.js");
  const { fs, db, auth } = await fb();
  const user = auth.currentUser;
  if (!user) throw new Error("нужен вход");
  const ref = (col, id) => fs.doc(db, col, id);
  const q = (col, where) => (where ? fs.query(fs.collection(db, col), fs.where(...where)) : fs.collection(db, col));
  // {__inc: n} — прибавить, {__del: true} — стереть поле; вложенные объекты сливаются
  const fix = (o) => { const r = {}; for (const k in o) { const v = o[k]; r[k] = v && typeof v === "object" && !Array.isArray(v) ? ("__inc" in v ? fs.increment(v.__inc) : v.__del ? fs.deleteField() : fix(v)) : v; } return r; };
  return {
    uid: user.uid, kind: "firestore",
    get: async (col, id) => { const s = await fs.getDoc(ref(col, id)); return s.exists() ? s.data() : null; },
    create: async (col, id, data) => {
      try {
        return await fs.runTransaction(db, async (tx) => { const s = await tx.get(ref(col, id)); if (s.exists()) return false; tx.set(ref(col, id), data); return true; });
      } catch { return false; }
    },
    set: (col, id, data) => fs.setDoc(ref(col, id), fix(data), { merge: true }),
    update: (col, id, patch) => fs.updateDoc(ref(col, id), fix(patch)),
    del: (col, id) => fs.deleteDoc(ref(col, id)),
    add: async (col, data) => (await fs.addDoc(fs.collection(db, col), data)).id,
    list: async (col, where, order, limit) => {
      let qq = q(col, where);
      if (order) qq = fs.query(qq, fs.orderBy(order, "desc"), ...(limit ? [fs.limit(limit)] : []));
      const s = await fs.getDocs(qq);
      return s.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    watch: (col, where, cb) => fs.onSnapshot(q(col, where), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
    watchDoc: (col, id, cb) => fs.onSnapshot(ref(col, id), (s) => cb(s.exists() ? s.data() : null), () => {}),
  };
}
// тест без сервера: localStorage + событие storage из других вкладок
function localStore() {
  const uid = sessionStorage.getItem("mp-uid") || "u" + Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem("mp-uid", uid);
  const P = "mp:";
  const key = (col, id) => `${P}${col}|${id}`;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const subs = new Set();
  const fire = () => { for (const s of subs) s(); };
  window.addEventListener("storage", (e) => { if (e.key?.startsWith(P)) fire(); });
  const write = (k, v) => { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); setTimeout(fire, 0); };
  const all = (col) => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(`${P}${col}|`)) out.push({ id: k.slice(`${P}${col}|`.length), ...read(k) }); } return out; };
  const match = (d, w) => { if (!w) return true; const [f, op, v] = w; return op === "in" ? v.includes(d[f]) : d[f] === v; };
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const put = (r, k, v) => {
    if (isObj(v) && "__inc" in v) r[k] = (r[k] || 0) + v.__inc;
    else if (isObj(v) && v.__del) delete r[k];
    else if (isObj(v)) { r[k] = isObj(r[k]) ? { ...r[k] } : {}; for (const q in v) put(r[k], q, v[q]); }
    else r[k] = v;
  };
  const apply = (old, patch) => {
    const r = { ...(old || {}) };
    for (const k in patch) {
      if (k.includes(".")) { const [a, b] = k.split("."); r[a] = isObj(r[a]) ? { ...r[a] } : {}; put(r[a], b, patch[k]); }
      else put(r, k, patch[k]);
    }
    return r;
  };
  return {
    uid, kind: "local",
    get: async (col, id) => read(key(col, id)),
    create: async (col, id, data) => { if (read(key(col, id))) return false; write(key(col, id), data); return true; },
    set: async (col, id, data) => write(key(col, id), apply(read(key(col, id)), data)),
    update: async (col, id, patch) => write(key(col, id), apply(read(key(col, id)), patch)),
    del: async (col, id) => write(key(col, id), null),
    add: async (col, data) => { const id = Math.random().toString(36).slice(2, 12); write(key(col, id), data); return id; },
    list: async (col, where, order, limit) => { let l = all(col).filter((d) => match(d, where)); if (order) l.sort((a, b) => (b[order] || 0) - (a[order] || 0)); return limit ? l.slice(0, limit) : l; },
    watch: (col, where, cb) => { const s = () => cb(all(col).filter((d) => match(d, where))); subs.add(s); s(); return () => subs.delete(s); },
    watchDoc: (col, id, cb) => { const s = () => cb(read(key(col, id))); subs.add(s); s(); return () => subs.delete(s); },
  };
}

export function createOnline(X) {
  const { THREE, scene, P, C, save, api, fmt } = X;
  let S = null;            // хранилище
  let status = "off";      // off | connecting | on | fail
  let failWhy = "";
  const others = new Map(); // uid → { data, rig, car, label, x, z, dir }
  let props = new Map();    // "biz:id" → { owner, nick }
  let turf = new Map();     // district → { inf: {crewId: n}, names: {crewId: tag} }
  let crew = null;          // документ своей банды
  let unsub = [];
  let liveUnsub = null, liveCells = "";
  let raidsMine = new Map(); // налёты на меня, которые идут сейчас
  let myRaid = null;         // мой налёт на чужую кассу
  const pendingTurf = new Map();
  let lastSent = { x: 1e9, z: 1e9, t: 0, car: "" };
  // сетевые таймеры по настоящим часам: на слабом телефоне кадры редкие, а игроку важна связь
  let richAt = Date.now() + 5000, turfAt = Date.now() + 30000, liveAt = 0;

  const nick = () => (save.nick || "Игрок").slice(0, 16);
  const me = () => S?.uid;

  async function start() {
    if (status !== "off") return;
    status = "connecting";
    try {
      S = new URLSearchParams(location.search).get("mp") === "local" ? localStore() : await firestoreStore();
      status = "on";
    } catch (e) {
      status = "fail"; failWhy = e?.code || String(e);
      console.warn("[hapuga] онлайн недоступен:", failWhy);
      return;
    }
    try {
      for (const d of await S.list("hapuga_props")) props.set(d.id, d);
      unsub.push(S.watch("hapuga_props", null, (l) => { props = new Map(l.map((d) => [d.id, d])); X.refreshMarkers(); }));
      unsub.push(S.watch("hapuga_turf", null, (l) => { turf = new Map(l.map((d) => [d.id, d])); }));
      unsub.push(S.watch("hapuga_raids", ["to", "==", me()], onRaidsOnMe));
      await claimMine();
      await loadCrew();
      await collectPay();
      await weeklyPrize();
    } catch (e) { console.warn("[hapuga] онлайн:", e?.code || e); }
    window.addEventListener("pagehide", () => { if (S) S.del("hapuga_live", me()).catch(() => {}); });
  }

  // ───────── игроки на улицах ─────────
  function look() {
    const o = X.outfit();
    const w = {}; for (const [k, it] of Object.entries(o.wear || {})) if (it && ITEM_BY_ID.has(it.id)) w[k] = it.id;
    return { top: o.top, pants: o.pants, skin: o.skin, hair: o.hair, look: o.look, female: !!o.female, hat: o.hat, hatColor: o.hatColor, shoes: o.shoes, shoeLook: o.shoeLook, hairStyle: o.hairStyle || "short", beard: !!o.beard, w };
  }
  // одежда другого игрока: чужим номерам вещей не верим на слово
  function person(q, id) { const w = {}, f = !!q.female; for (const k of ["top", "pants", "shoes", "hat"]) { const it = ITEM_BY_ID.get(q.w?.[k]); if (it?.slot === k) w[k] = it; } return { ...q, w: undefined, wear: w, uid: "p" + id, ids: { top: modelOf(w.top, f), legs: modelOf(w.pants, f), feet: modelOf(w.shoes, f) }, lodDist: 90 }; }
  function sendLive(force) {
    const car = P.car ? (P.car.g?.userData?.shape || "sedan") : "";
    const moved = Math.hypot(P.x - lastSent.x, P.z - lastSent.z);
    const now = Date.now();
    if (!force && moved < 2 && car === lastSent.car && now - lastSent.t < 15000) return;
    lastSent = { x: P.x, z: P.z, t: now, car };
    S.set("hapuga_live", me(), {
      nick: nick(), x: Math.round(P.x * 10) / 10, z: Math.round(P.z * 10) / 10, dir: Math.round(P.dir * 100) / 100,
      car, carColor: P.car?.color || P.car?.g?.userData?.color || "#888", cell: cellOf(P.x, P.z), t: now,
      tag: crew?.tag || "", lvl: X.life.level(), look: look(), lk: P.car?.own && P.car.look ? JSON.stringify(P.car.look) : "",
    }).catch(() => {});
  }
  function watchLive() {
    const cells = near9(P.x, P.z);
    const k = cells.join(",");
    if (k === liveCells) return;
    liveCells = k;
    liveUnsub?.();
    liveUnsub = S.watch("hapuga_live", ["cell", "in", cells], (list) => {
      const now = Date.now(), seen = new Set();
      for (const d of list) {
        if (d.id === me() || now - (d.t || 0) > LIVE_MS) continue;
        seen.add(d.id);
        let o = others.get(d.id);
        if (!o) { o = { x: d.x, z: d.z, dir: d.dir || 0, phase: 0 }; others.set(d.id, o); }
        o.data = d;
      }
      for (const [id, o] of others) if (!seen.has(id)) { drop(o); others.delete(id); }
    });
  }
  // чужой стайлинг приходит строкой: берём из неё только то, что есть в магазине и подходит к кузову
  function styleOf(d) { if (!d.lk || typeof d.lk !== "string" || d.lk.length > 900) return null; try { const r = X.RIDES.find((q) => q.id === d.car); return r ? cleanLook(JSON.parse(d.lk), r) : null; } catch { return null; } }
  function drop(o) {
    if (o.rig) { scene.remove(o.rig.root); o.rig.dispose?.(); o.rig = null; }
    if (o.car) { scene.remove(o.car); o.car = null; }
    if (o.label) { scene.remove(o.label); o.label = null; }
  }
  function nameTag(text, color) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const g = c.getContext("2d");
    g.font = '30px "Russo One", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,0.85)"; g.strokeText(text, 128, 34);
    g.fillStyle = color; g.fillText(text, 128, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    s.scale.set(3.2, 0.8, 1); s.renderOrder = 10;
    return s;
  }
  function renderOthers(dt) {
    for (const [, o] of others) {
      const d = o.data;
      if (!d) continue;
      // плавно к последней точке
      const k = Math.min(1, dt * 4);
      const mv = Math.hypot(d.x - o.x, d.z - o.z);
      if (mv > 60) { o.x = d.x; o.z = d.z; } else { o.x += (d.x - o.x) * k; o.z += (d.z - o.z) * k; }
      let dd = (d.dir || 0) - o.dir; while (dd > Math.PI) dd -= Math.PI * 2; while (dd < -Math.PI) dd += Math.PI * 2; o.dir += dd * k;
      const lk = JSON.stringify(d.look) + d.car + d.carColor + (d.lk || "");
      if (lk !== o.lk) {
        drop(o); o.lk = lk;
        if (d.car) { const { g } = X.buildCar(d.carColor || "#888", false, d.car, undefined, false, undefined, styleOf(d)); o.car = g; }
        else {
          o.rig = X.makeHuman(person(d.look || {}, d.id)); scene.add(o.rig.root);
        }
        o.label = nameTag((d.tag ? `[${d.tag}] ` : "") + d.nick, crew && d.tag === crew.tag ? "#7dffa8" : "#ffd23f");
        scene.add(o.label);
      }
      const moving = mv > 0.3;
      if (o.rig) {
        o.phase += dt * (moving ? 9 : 0);
        o.rig.root.position.set(o.x, 0, o.z); o.rig.root.rotation.y = o.dir;
        X.pose(o.rig, o.phase, false, false, 0, moving ? 0.6 : 0);
      }
      if (o.car) { o.car.position.set(o.x, 0, o.z); o.car.rotation.y = o.dir; }
      o.label.position.set(o.x, d.car ? 2.6 : 2.3, o.z);
    }
  }

  // ───────── имущество игроков ─────────
  const pid = (kind, id) => `${kind}:${id}`;
  const ownerOf = (kind, id) => { const p = props.get(pid(kind, id)); return p && p.owner !== me() ? p : null; };
  async function claim(kind, id, name) {
    if (status !== "on") return true;
    const ok = await S.create("hapuga_props", pid(kind, id), { owner: me(), nick: nick(), kind, name: name || "", at: Date.now() });
    if (ok) props.set(pid(kind, id), { owner: me(), nick: nick(), kind });
    else { const p = await S.get("hapuga_props", pid(kind, id)); if (p?.owner === me()) return true; }
    return ok;
  }
  function release(kind, id) { if (status === "on" && props.get(pid(kind, id))?.owner === me()) { props.delete(pid(kind, id)); S.del("hapuga_props", pid(kind, id)).catch(() => {}); } }
  async function claimMine() {
    for (const b of X.ALLBIZ) if (C.biz[b.id] && !X.give?.gifted("biz", b.id) && !props.get(pid("biz", b.id))) await claim("biz", b.id, b.name);
    for (const h of X.HOUSES) if (C.houses[h.id] && !X.give?.gifted("house", h.id) && !props.get(pid("house", h.id))) await claim("house", h.id, h.name);
  }

  // ───────── налёт на кассу или дом игрока ─────────
  function raidAmount(kind, ref) { return Math.round(kind === "biz" ? Math.min(ref.cap, ref.rate * 45) * 0.6 : (ref.rate || 50) * 30); }
  async function startRaid(kind, ref, x, z) {
    const p = ownerOf(kind, ref.id);
    if (!p) return;
    if (X.life.level() < 2) { api.toast("Грабить игроков можно со 2 уровня", 1800); return; }
    if (myRaid) { api.toast("Ты уже на деле", 1400); return; }
    const amount = raidAmount(kind, ref);
    const doc = { from: me(), fromNick: nick(), to: p.owner, toNick: p.nick, prop: pid(kind, ref.id), propName: ref.name, amount, status: "going", at: Date.now(), ends: Date.now() + RAID_MS, x, z };
    const id = await S.add("hapuga_raids", doc);
    myRaid = { id, ...doc, left: RAID_MS / 1000, x, z, ref };
    X.addHeat(1);
    const u = S.watchDoc("hapuga_raids", id, (d) => {
      if (!myRaid || myRaid.id !== id || !d) return;
      if (d.status === "caught") { u(); myRaid = null; X.addHeat(2); X.alertCops(40); api.sfx.hit(); X.say("Хозяин на месте", `${d.toNick} примчался на точку. Уходи, пока цел.`); }
    });
    myRaid.unsub = u;
    api.toast(`Грабишь ${p.nick}: стой у кассы ${RAID_MS / 1000} с. Хозяину уже пришло уведомление`, 3000);
  }
  function updateMyRaid(dt) {
    const r = myRaid;
    if (!r) return null;
    r.left = (r.ends - Date.now()) / 1000;
    if (Math.hypot(P.x - r.x, P.z - r.z) > 8 || P.car) {
      S.update("hapuga_raids", r.id, { status: "cancel" }).catch(() => {});
      r.unsub?.(); myRaid = null; api.toast("Отошёл от кассы — налёт сорван", 1800); return null;
    }
    if (r.left <= 0) {
      S.update("hapuga_raids", r.id, { status: "done" }).catch(() => {});
      r.unsub?.(); myRaid = null;
      C.cash += r.amount; X.addHeat(1.5); api.sfx.big(); X.life.gainXp(90, "налёт на игрока");
      X.news(`Обнесли «${r.propName}» игрока ${r.toNick}`);
      api.toast(`Касса игрока ${r.toNick} пустая: +${fmt(r.amount)}`, 2400);
      api.persist();
    }
    return r;
  }
  function onRaidsOnMe(list) {
    for (const d of list) {
      if (d.status === "going" && Date.now() < d.ends && !raidsMine.has(d.id)) {
        raidsMine.set(d.id, d);
        api.sfx.hit();
        api.toast(`${d.fromNick} грабит твою «${d.propName}»! Успей приехать`, 4000);
        X.news(`${d.fromNick} лезет в «${d.propName}»`);
      }
      if (d.status === "done" && !d.seen) {
        raidsMine.delete(d.id);
        const [kind, id] = d.prop.split(":");
        let lost = d.amount;
        if (kind === "biz") { const b = X.ALLBIZ.find((q) => q.id === id), st = C.biz[id]; if (b && st) lost = X.raid(b, st, 1, d.amount); }
        else { const h = X.HOUSES.find((q) => q.id === id); if (h) lost = X.robHouseRent(h, d.amount); }
        S.update("hapuga_raids", d.id, { seen: true }).catch(() => {});
        if (X.active()) api.toast(`${d.fromNick} обнёс «${d.propName}» на ${fmt(lost)}. Найми охрану`, 3200);
        X.news(`${d.fromNick} обнёс «${d.propName}» на ${fmt(lost)}`);
        api.persist();
      }
      if (d.status !== "going") raidsMine.delete(d.id);
    }
  }
  function defendTick() {
    for (const [id, d] of raidsMine) {
      if (Date.now() > d.ends + 5000) { raidsMine.delete(id); continue; }
      if (Math.hypot(P.x - d.x, P.z - d.z) < 10) {
        raidsMine.delete(id);
        S.update("hapuga_raids", id, { status: "caught" }).catch(() => {});
        const v = Math.round(d.amount * 0.5);
        C.cash += v; api.sfx.big(); X.life.gainXp(80, "отбил точку");
        api.toast(`Успел! ${d.fromNick} сбежал, а ты нашёл у него ${fmt(v)}`, 2600);
      }
    }
  }

  // ───────── банды игроков ─────────
  async function loadCrew() {
    if (!C.crewId) { crew = null; return; }
    const d = await S.get("hapuga_crews", C.crewId);
    if (!d || !d.members?.[me()]) { C.crewId = null; crew = null; api.persist(); return; }
    crew = { id: C.crewId, ...d };
    unsub.push(S.watchDoc("hapuga_crews", C.crewId, (d2) => { if (d2) crew = { id: C.crewId, ...d2 }; }));
    watchRadio();
  }

  // ───────── рация банды: голосовые до 12 секунд и короткие сообщения ─────────
  let radioUnsub = null, radio = [], radioSeen = new Set(), radioT0 = Date.now(), rec = null;
  function watchRadio() {
    radioUnsub?.(); radio = []; radioSeen = new Set();
    if (!crew) return;
    radioUnsub = S.watch("hapuga_radio", ["crew", "==", crew.id], (list) => {
      list.sort((a, b) => a.at - b.at);
      radio = list.slice(-25);
      for (const m of list) {
        if (radioSeen.has(m.id)) continue;
        radioSeen.add(m.id);
        if (m.from === me() || m.at < radioT0) continue;
        api.toast(`Рация · ${m.nick}: ${m.audio ? "голосовое" : m.text}`, 2400);
        if (m.audio && !save.muted) { try { new Audio(m.audio).play().catch(() => {}); } catch {} }
      }
    });
  }
  async function radioSend(text) {
    if (!crew || status !== "on") return "Рация работает, когда ты в банде и есть связь";
    text = String(text || "").trim().slice(0, 140);
    if (!text) return "Пусто";
    await S.add("hapuga_radio", { crew: crew.id, from: me(), nick: nick(), text, at: Date.now() });
    return "";
  }
  async function radioRec() {
    if (!crew || status !== "on") return "Рация работает, когда ты в банде и есть связь";
    if (rec) { rec.stop(); return ""; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return "Телефон не даёт записать звук";
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return "Нет доступа к микрофону"; }
    const chunks = [];
    const r = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
    rec = r;
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      clearTimeout(r.cap); rec = null;
      const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" });
      if (blob.size > 700000) { api.toast("Слишком длинное", 1400); return; }
      const audio = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
      await S.add("hapuga_radio", { crew: crew.id, from: me(), nick: nick(), audio, at: Date.now() }).catch(() => api.toast("Не отправилось", 1400));
      api.toast("Голосовое ушло банде", 1400);
    };
    r.start();
    r.cap = setTimeout(() => { if (r.state === "recording") r.stop(); }, 12000);
    api.toast("Запись пошла, жми ещё раз, чтобы отправить (до 12 секунд)", 2000);
    return "";
  }
  const radioPlay = (m) => { if (m.audio) new Audio(m.audio).play().catch(() => {}); };
  async function createCrew(name, tag) {
    if (status !== "on") return "Нет связи с сервером";
    if (X.life.level() < 4) return "Банду можно собрать с 4 уровня";
    name = name.trim().slice(0, 24); tag = tag.trim().toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, "").slice(0, 4);
    if (name.length < 3 || tag.length < 2) return "Название от 3 букв, тег 2–4 буквы";
    if (!X.pay(25000)) return "Нужно 25 000";
    const id = code6();
    const ok = await S.create("hapuga_crews", id, { name, tag, owner: me(), ownerNick: nick(), members: { [me()]: nick() }, bank: 0, at: Date.now() });
    if (!ok) { save.coins += 25000; api.persist(); return "Не вышло, попробуй ещё раз"; }
    C.crewId = id; api.persist();
    await loadCrew();
    return null;
  }
  async function joinCrew(code) {
    if (status !== "on") return "Нет связи с сервером";
    code = code.trim().toUpperCase();
    const d = await S.get("hapuga_crews", code);
    if (!d) return "Нет банды с таким кодом";
    if (Object.keys(d.members || {}).length >= 12) return "В банде уже 12 человек";
    await S.update("hapuga_crews", code, { [`members.${me()}`]: nick() });
    C.crewId = code; api.persist();
    await loadCrew();
    return null;
  }
  async function leaveCrew() {
    if (!crew) return;
    await S.update("hapuga_crews", crew.id, { [`members.${me()}`]: { __del: true } }).catch(() => {});
    C.crewId = null; crew = null; radioUnsub?.(); radioUnsub = null; radio = []; api.persist();
  }
  // общак делится поровну между всеми: каждый забирает свою долю при входе
  async function shareBank() {
    if (!crew || crew.owner !== me() || !(crew.bank > 0)) return "Общак пустой";
    const ids = Object.keys(crew.members), part = Math.floor(crew.bank / ids.length);
    if (part < 1) return "Слишком мало, чтобы делить";
    await S.update("hapuga_crews", crew.id, { bank: { __inc: -part * ids.length } });
    for (const uid of ids) await S.add("hapuga_pay", { to: uid, amount: part, crew: crew.id, from: me(), at: Date.now() });
    return null;
  }
  async function collectPay() {
    const l = await S.list("hapuga_pay", ["to", "==", me()]);
    let sum = 0;
    for (const d of l) { sum += d.amount || 0; await S.del("hapuga_pay", d.id).catch(() => {}); }
    if (sum > 0) { save.coins += sum; api.persist(); setTimeout(() => api.toast(`Доля из общака банды: +${fmt(sum)} в сейф`, 2600), 1500); }
  }

  // ───────── районы ─────────
  function controller(did) {
    const t = turf.get(did);
    if (!t?.inf) return null;
    let best = null, bv = 99;
    for (const [cid, v] of Object.entries(t.inf)) if (v > bv) { bv = v; best = cid; }
    return best ? { id: best, tag: t.names?.[best] || "?", points: bv } : null;
  }
  function turfEvent(ev) {
    if (!crew) return;
    const pts = X.TURF_FOR.find(([re]) => re.test(ev))?.[1];
    if (!pts) return;
    const did = X.districtAt(P.x, P.z).id;
    pendingTurf.set(did, (pendingTurf.get(did) || 0) + pts);
  }
  function flushTurf() {
    if (!crew || !pendingTurf.size) return;
    for (const [did, pts] of pendingTurf) S.set("hapuga_turf", did, { inf: { [crew.id]: { __inc: pts } }, names: { [crew.id]: crew.tag } }).catch(() => {});
    pendingTurf.clear();
  }
  // выручка бизнеса в районе: налог чужой банде или бонус своей
  function income(did, v) {
    const c = controller(did);
    if (!c || status !== "on") return { v, note: "" };
    if (crew && c.id === crew.id) return { v: Math.round(v * (1 + TAX)), note: `район твоей банды: +${Math.round(TAX * 100)}%` };
    const tax = Math.round(v * TAX);
    if (tax > 0) S.update("hapuga_crews", c.id, { bank: { __inc: tax } }).catch(() => {});
    return { v: v - tax, note: `банде [${c.tag}] ушло ${fmt(tax)}` };
  }

  // ───────── рейтинг недели ─────────
  async function sendRich() {
    const worth = Math.round(X.worth());
    await S.set(`hapuga_rich/${weekId()}/players`, me(), { nick: nick(), worth, lvl: X.life.level(), tag: crew?.tag || "", title: C.titles?.[C.titles.length - 1] || "", t: Date.now() }).catch(() => {});
  }
  const topWeek = (w = weekId(), n = 20) => S.list(`hapuga_rich/${w}/players`, null, "worth", n);
  async function weeklyPrize() {
    const prev = weekId(Date.now() - 7 * 86400000);
    if (C.prizeWeek === prev) return;
    const top = await topWeek(prev, 10).catch(() => []);
    const place = top.findIndex((d) => d.id === me()) + 1;
    C.prizeWeek = prev;
    if (place > 0) {
      const v = place === 1 ? 300000 : place === 2 ? 200000 : place === 3 ? 150000 : 75000;
      save.coins += v;
      const title = `Топ-${place} Москвы`;
      if (!C.titles.includes(title)) C.titles.push(title);
      setTimeout(() => X.say("Рейтинг недели", `Прошлую неделю ты закрыл ${place}-м в Москве. Приз ${fmt(v)} в сейф и титул «${title}».`), 1200);
    }
    api.persist();
  }

  // ───────── кадр ─────────
  function update(dt, near) {
    if (status !== "on") return;
    const now = Date.now();
    if (X.lan?.on) { if (liveCells) hideLive(); } // на чужом или своём сервере видно только тех, кто на нём
    else { if (now >= liveAt) { liveAt = now + 2500; sendLive(false); watchLive(); } renderOthers(dt); }
    const r = updateMyRaid(dt);
    defendTick();
    if (now >= turfAt) { turfAt = now + 30000; flushTurf(); }
    if (now >= richAt) { richAt = now + 120000; sendRich(); }
    void r; void near;
  }
  function drawMap(c, mx, mz) {
    for (const [, o] of others) { if (!o.data) continue; c.fillStyle = crew && o.data.tag === crew.tag ? "#7dffa8" : "#ff3fa4"; c.strokeStyle = "#000"; c.lineWidth = 2; c.beginPath(); c.arc(mx(o.x), mz(o.z), 5, 0, Math.PI * 2); c.fill(); c.stroke(); }
    for (const [, d] of raidsMine) { c.strokeStyle = "#ff4140"; c.lineWidth = 3; c.beginPath(); c.arc(mx(d.x), mz(d.z), 11, 0, Math.PI * 2); c.stroke(); }
  }
  function hud() {
    if (myRaid) return [`Налёт на игрока ${myRaid.toNick}`, `Стой у кассы ещё ${Math.max(0, Math.ceil(myRaid.left))} с. Хозяин может приехать`];
    const d = [...raidsMine.values()][0];
    if (d) return [`Тебя грабят: ${d.propName}`, `${d.fromNick} у кассы. Успей за ${Math.max(0, Math.ceil((d.ends - Date.now()) / 1000))} с`];
    return null;
  }
  function target() {
    const d = [...raidsMine.values()][0];
    return d ? { x: d.x, z: d.z } : null;
  }
  // ушёл из города в меню: пропасть с улиц, подписки на чужие точки оставить
  function hideLive() { liveUnsub?.(); liveUnsub = null; liveCells = ""; for (const [, o] of others) drop(o); others.clear(); lastSent.t = 0; }
  function pause() { liveUnsub?.(); liveUnsub = null; liveCells = ""; for (const [, o] of others) drop(o); others.clear(); if (!X.lan?.on && S && status === "on") S.del("hapuga_live", me()).catch(() => {}); }
  function stop() { for (const u of unsub) u?.(); unsub = []; liveUnsub?.(); liveUnsub = null; liveCells = ""; for (const [, o] of others) drop(o); others.clear(); if (!X.lan?.on && S && status === "on") S.del("hapuga_live", me()).catch(() => {}); }

  return {
    start, stop, pause, update, drawMap, hud, target, look, person, styleOf,
    get status() { return status; },
    get failWhy() { return failWhy; }, get kind() { return S?.kind; },
    ownerOf, claim, release, startRaid, raidAmount, get myRaid() { return myRaid; },
    get radio() { return radio; }, get recording() { return !!rec; }, radioSend, radioRec, radioPlay,
    get crew() { return crew; }, createCrew, joinCrew, leaveCrew, shareBank, controller, turf: turfEvent, income,
    get turfMap() { return turf; }, topWeek, weekId, players: () => [...others.values()].map((o) => o.data).filter(Boolean),
    get uid() { return me(); }, flushTurf, sendRich,
  };
}
