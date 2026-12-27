// Связь между компами игроков. Сервер — это комп того, кто его создал: остальные подключаются к нему напрямую, посредника нет.
// База игры нужна только для знакомства: хозяин оставляет там отметку «сервер открыт», гость — записку «пусти».
// Отметка ищется по названию и паролю вместе, записки зашифрованы ключом из них же, сам пароль никуда не уходит.
//
// createLink(on) → { host, join, stop, kick, safe, fast, peers, role, … }
// on: { open(p), gone(p, why), safe(p, m), fast(p, view), end(why), state(text) }
const COL = "hapuga_live", PROTO = 1, FRESH = 150000, BEAT = 55000;
const STUN = ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478", "stun:stun.sipnet.ru:3478"];
const te = new TextEncoder(), td = new TextDecoder(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const hex = (b) => [...b].map((v) => v.toString(16).padStart(2, "0")).join(""), b64 = (b) => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rid = () => hex(crypto.getRandomValues(new Uint8Array(8)));

// понятные игроку причины
export const WHY = {
  login: "Для игры по сети нужен аккаунт. Войди в «Аккаунт» и вернись сюда.",
  net: "Нет связи с интернетом. Проверь сеть и попробуй ещё раз.",
  taken: "Сервер с таким названием уже открыт. Придумай другое.",
  none: "Такого сервера сейчас нет. Проверь название: хозяин должен быть в игре и держать сервер открытым.",
  pass: "Сервер есть, но пароль не подошёл.",
  silent: "Хозяин не отвечает. Похоже, он только что закрыл игру.",
  full: "На сервере нет мест.",
  kick: "Хозяин тебя выгнал с этого сервера.",
  ver: "Версии игры разные. Поставьте одну и ту же, самую новую.",
  wall: "Сервер нашёлся, но напрямую соединиться не вышло: мешают роутеры. Пусть сервер создаст кто-то другой из вас, или попробуй с другого интернета.",
  lost: "Связь с сервером пропала.",
  closed: "Хозяин закрыл сервер.",
  self: "Это твой же сервер.",
  bad: "Не получилось. Попробуй ещё раз.",
};
export class NetError extends Error { constructor(code) { super(WHY[code] || code); this.code = code; } }
const fail = (c) => { throw new NetError(c); };

// ───────── ключи из названия и пароля ─────────
export const plain = (s) => String(s || "").normalize("NFC").trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
async function keysOf(name, pass) {
  const base = await crypto.subtle.importKey("raw", te.encode(String(pass).normalize("NFC").trim()), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode("hapuga|" + plain(name)), iterations: 150000 }, base, 384));
  return { room: hex(bits.slice(0, 16)), key: await crypto.subtle.importKey("raw", bits.slice(16), "AES-GCM", false, ["encrypt", "decrypt"]), nameId: hex(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("hapuga-name|" + plain(name)))).slice(0, 12)) };
}
async function seal(key, tag, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(tag) }, key, te.encode(JSON.stringify(o)))), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return b64(out); }
async function unseal(key, tag, s) { const b = un64(String(s).slice(0, 60000)); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12), additionalData: te.encode(tag) }, key, b.slice(12)))); }

// ───────── доска знакомств: база игры, для проверок — вкладки одного браузера ─────────
async function cloudBoard() {
  const { fb } = await import("./account.js"); let k; try { k = await fb(); } catch { fail("net"); } const { fs, db, auth } = k; await Promise.race([auth.authStateReady?.(), wait(6000)]); const u = auth.currentUser; if (!u) fail("login");
  const mine = fs.doc(db, COL, u.uid), col = fs.collection(db, COL), ms = (d) => d.srvA?.toMillis?.() || 0, one = (s) => ({ ...s.data(), id: s.id, at: ms(s.data()) }), slow = (p) => Promise.race([p, wait(12000).then(() => fail("net"))]), F = (o) => { const r = {}; for (const q in o) r[q] = o[q] === null ? fs.deleteField() : o[q] && typeof o[q] === "object" ? F(o[q]) : o[q]; return r; };
  return {
    uid: u.uid,
    // null стирает поле; время ставит сама база, часы игроков могут врать
    put: (o) => slow(fs.setDoc(mine, { ...F(o), srvA: fs.serverTimestamp() }, { merge: true })),
    now: async () => ms((await slow(fs.getDocFromServer(mine))).data() || {}),
    find: async (f, v) => (await slow(fs.getDocsFromServer(fs.query(col, fs.where(f, "==", v), fs.limit(8))))).docs.map(one),
    watch: (f, v, cb) => fs.onSnapshot(fs.query(col, fs.where(f, "==", v)), (s) => cb(s.docs.map(one)), () => {}),
    watchOne: (id, cb) => fs.onSnapshot(fs.doc(db, COL, id), (s) => cb(s.exists() ? one(s) : null), () => {}),
  };
}
function tabBoard() {
  const uid = sessionStorage.getItem("mp-uid") || "u" + rid(); sessionStorage.setItem("mp-uid", uid); const K = "mp:" + COL + "|", subs = new Set(), all = () => { const L = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(K)) { const d = JSON.parse(localStorage.getItem(k)); L.push({ ...d, id: k.slice(K.length), at: d.srvA || 0 }); } } return L; }, fire = () => { for (const f of [...subs]) f(); };
  addEventListener("storage", (e) => { if (e.key?.startsWith(K)) fire(); }); const mix = (a, o) => { const r = { ...a }; for (const q in o) { if (o[q] === null) delete r[q]; else r[q] = o[q] && typeof o[q] === "object" ? mix(r[q] || {}, o[q]) : o[q]; } return r; }, on = (f) => { subs.add(f); f(); return () => subs.delete(f); };
  return { uid, put: async (o) => { localStorage.setItem(K + uid, JSON.stringify({ ...mix(JSON.parse(localStorage.getItem(K + uid) || "{}"), o), srvA: Date.now() })); setTimeout(fire, 0); }, now: async () => Date.now(), find: async (f, v) => all().filter((d) => d[f] === v), watch: (f, v, cb) => on(() => cb(all().filter((d) => d[f] === v))), watchOne: (id, cb) => on(() => cb(all().find((d) => d.id === id) || null)) };
}
export const local = () => new URLSearchParams(location.search).get("mp") === "local";

export function createLink(on) {
  const peers = new Map(), banned = new Set(), note = (t) => window.pc?.note?.("сеть: " + t); // peers: номер игрока → { id, uid, pc, fast, safe, rtt… }
  let board = null, keys = null, role = "", info = {}, offs = [], timers = [], gen = 0, busy = new Map(), hostUid = "", again = 0;
  const every = (ms, f) => timers.push(setInterval(f, ms)), alive = (g) => g === gen, say = (t) => on.state?.(t);

  // ───────── одна связь ─────────
  function wire(o) {
    const pc = new RTCPeerConnection({ iceServers: local() ? [] : STUN.map((urls) => ({ urls })), bundlePolicy: "max-bundle" }), p = { ...o, pc, rtt: 0, seen: performance.now(), up: false, dead: false };
    // быстрый канал: положение игроков, потерялось — и ладно; надёжный: выстрелы в цель, чат, одежда
    p.fast = pc.createDataChannel("f", { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); p.safe = pc.createDataChannel("s", { negotiated: true, id: 2 }); p.fast.binaryType = "arraybuffer";
    p.fast.onmessage = (e) => { if (!(e.data instanceof ArrayBuffer) || e.data.byteLength < 1 || e.data.byteLength > 16000) return; p.seen = performance.now(); const v = new DataView(e.data), k = v.getUint8(0); if (k === 2) { if (p.fast.readyState === "open") { const b = e.data.slice(0); new DataView(b).setUint8(0, 3); p.fast.send(b); } } else if (k === 3 && e.data.byteLength >= 9) { const r = performance.now() - v.getFloat64(1); if (r >= 0 && r < 5000) p.rtt = p.rtt ? p.rtt * 0.7 + r * 0.3 : r; } else { try { on.fast?.(p, v); } catch (x) { console.warn("[сеть]", x); } } };
    p.safe.onmessage = (e) => { if (typeof e.data !== "string" || e.data.length > 40000) return; p.seen = performance.now(); let m = null; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== "object") return; try { if (m.k === "bye") cut(p, m.why || "closed"); else on.safe?.(p, m); } catch (x) { console.warn("[сеть]", x); } };
    p.ready = new Promise((ok, no) => { let n = 0; const up = () => { if (++n === 2) { p.up = true; p.seen = performance.now(); ok(p); } }; p.fast.onopen = p.safe.onopen = up; p.no = no; }); p.ready.catch(() => {});
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" || pc.connectionState === "closed") cut(p, p.up ? "lost" : "wall"); }; p.safe.onclose = () => cut(p, p.up ? "lost" : "wall"); return p;
  }
  function cut(p, why) { if (p.dead) return; p.dead = true; p.no?.(new NetError(why)); try { p.pc.close(); } catch { /* уже закрыта */ } if (p.id != null && peers.get(p.id) === p) peers.delete(p.id); if (p.up) { note(`${p.id ?? "?"} отключился: ${why}`); on.gone?.(p, why); } }
  // собрать все свои адреса в одно письмо. Если роутер умеет, просим его открыть порт: тогда пустит и тех, кому иначе мешает их сеть
  async function letter(pc) {
    const done = new Promise((ok) => { if (pc.iceGatheringState === "complete") ok(); else pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") ok(); }); }); await Promise.race([done, wait(2600)]);
    let sdp = pc.localDescription.sdp; const lan = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\d+\.\d+\.\d+\.\d+) (\d+) typ host/gim)].filter((m) => !m[1].startsWith("127."));
    for (const [, ip, port] of window.pc?.openPort ? lan.slice(0, 2) : []) { const q = await Promise.race([window.pc.openPort(+port, ip).catch(() => null), wait(2800)]); if (q?.ip && !sdp.includes(`${q.ip} ${q.port} `)) { sdp = sdp.replace(/(a=end-of-candidates\r\n)?$/, `a=candidate:77 1 udp 1677720000 ${q.ip} ${q.port} typ srflx raddr ${ip} rport ${port}\r\n`); note("роутер открыл порт"); break; } }
    return sdp;
  }
  function beat() { const t = performance.now(); for (const p of [...peers.values()]) { if (t - p.seen > 9000) { cut(p, "lost"); continue; } if (p.fast.readyState === "open") { const b = new DataView(new ArrayBuffer(9)); b.setUint8(0, 2); b.setFloat64(1, t); p.fast.send(b.buffer); } } }

  async function open(name, pass) { board ||= local() ? tabBoard() : await cloudBoard(); keys = await keysOf(name, pass); return board; }

  // ───────── хозяин ─────────
  async function host({ name, pass, max = 8 }) {
    stop(); const g = ++gen; say("Открываю сервер"); board = null; const B = await open(name, pass); await B.put({ knock: null, kid: null, kd: null, ans: null, cell: "srv" }); const now = await B.now();
    if ((await B.find("srvN", keys.nameId)).some((d) => d.id !== B.uid && d.srv && now - d.at < FRESH)) fail("taken"); if (!alive(g)) fail("closed");
    role = "host"; info = { name, max }; banned.clear(); busy.clear(); window.pc?.openPort?.(0).catch(() => {}); // заранее ищем роутер
    const post = () => B.put({ srv: keys.room, srvN: keys.nameId, srvC: peers.size + 1, srvM: max }); await post(); every(BEAT, () => post().catch(() => {})); every(2000, beat);
    offs.push(B.watch("knock", B.uid, (L) => { for (const d of L) if (alive(g) && d.kid && busy.get(d.id) !== d.kid) { busy.set(d.id, d.kid); answer(d, g).catch((e) => note("не пустил гостя: " + (e?.message || e))); } })); note("сервер открыт"); return { uid: B.uid };
  }
  async function answer(d, g) {
    const B = board, tag = `${d.id}|${B.uid}|${d.kid}`; let q; try { q = await unseal(keys.key, "k|" + tag, d.kd); } catch { return; } // чужая записка: ключ не подошёл
    const reply = async (o) => { await B.put({ ans: { [d.id]: { k: d.kid, d: await seal(keys.key, "a|" + tag, o) } } }); setTimeout(() => { if (alive(g) && busy.get(d.id) === d.kid) B.put({ ans: { [d.id]: null } }).catch(() => {}); }, 45000); };
    if (q.v !== PROTO) return reply({ err: "ver" }); if (banned.has(d.id)) return reply({ err: "kick" }); const old = [...peers.values()].find((p) => p.uid === d.id); if (!old && peers.size + 1 >= info.max) return reply({ err: "full" });
    let id = old?.id; if (id == null) { id = 1; while (peers.has(id)) id++; } const p = wire({ id, uid: d.id }); await p.pc.setRemoteDescription({ type: "offer", sdp: String(q.sdp) }); await p.pc.setLocalDescription(await p.pc.createAnswer()); const sdp = await letter(p.pc); if (!alive(g)) { cut(p, "closed"); return; } await reply({ sdp });
    const late = setTimeout(() => cut(p, "wall"), 25000); try { await p.ready; } catch { return; } finally { clearTimeout(late); } if (!alive(g) || p.dead) return cut(p, "closed"); if (old && !old.dead) { old.up = false; cut(old, "lost"); } // тот же игрок зашёл заново
    peers.set(id, p); note(`игрок ${id} на связи`); on.open?.(p);
  }

  // ───────── гость ─────────
  async function join({ name, pass }) {
    stop(); const g = ++gen; say("Ищу сервер"); board = null; const B = await open(name, pass); window.pc?.openPort?.(0).catch(() => {}); await B.put({ srv: null, srvN: null, ans: null, knock: null, kid: null, kd: null, cell: "srv" });
    const L = (await B.find("srv", keys.room)).sort((a, b) => b.at - a.at); if (L.length && L[0].id === B.uid) fail("self"); if (!L.length) { const now = await B.now(), near = (await B.find("srvN", keys.nameId)).some((d) => d.srv && now - d.at < FRESH); fail(near ? "pass" : "none"); }
    role = "guest"; info = { name }; let err = null; for (const h of L.slice(0, 2)) for (let i = 0; i < 2; i++) { if (!alive(g)) fail("closed"); say(i ? "Пробую соединиться ещё раз" : "Стучусь к хозяину"); try { const p = await knock(h.id, g); hostUid = h.id; every(2000, beat); return p; } catch (e) { err = e; if (e.code !== "wall") break; } } role = ""; throw err || new NetError("bad");
  }
  async function knock(to, g) {
    const B = board, kid = rid(), tag = `${B.uid}|${to}|${kid}`, p = wire({ id: 0, uid: to }); await p.pc.setLocalDescription(await p.pc.createOffer()); const sdp = await letter(p.pc); if (!alive(g)) { cut(p, "closed"); fail("closed"); }
    let off = null; const ans = new Promise((ok, no) => { off = B.watchOne(to, (d) => { const a = d?.ans?.[B.uid]; if (a?.k === kid) unseal(keys.key, "a|" + tag, a.d).then(ok, no); }); setTimeout(() => no(new NetError("silent")), 14000); });
    try {
      await B.put({ knock: to, kid, kd: await seal(keys.key, "k|" + tag, { v: PROTO, sdp }) }); const a = await ans; if (a.err) fail(a.err); say("Соединяюсь"); await p.pc.setRemoteDescription({ type: "answer", sdp: String(a.sdp) });
      await Promise.race([p.ready, wait(16000).then(() => fail("wall"))]); if (!alive(g)) fail("closed"); peers.set(0, p); note("вошёл на сервер"); on.open?.(p); return p;
    } catch (e) { p.up = false; cut(p, "bad"); throw e instanceof NetError ? e : new NetError("bad"); } finally { off?.(); B.put({ knock: null, kid: null, kd: null }).catch(() => {}); }
  }
  // связь моргнула: гость сам стучится снова
  async function back() { if (role !== "guest" || !hostUid) return false; const g = gen; for (let i = 0; i < 3 && alive(g); i++) { say("Связь пропала, возвращаюсь на сервер"); try { await knock(hostUid, g); again++; return true; } catch (e) { if (["kick", "full", "ver"].includes(e.code)) return false; await wait(1500); } } return false; }

  function stop(why = "closed") {
    gen++; for (const f of offs) f(); offs = []; for (const t of timers) clearInterval(t); timers = []; const was = role; role = ""; for (const p of [...peers.values()]) { try { if (p.safe.readyState === "open") p.safe.send(JSON.stringify({ k: "bye", why })); } catch { /* и так закрыт */ } p.up = false; setTimeout(() => cut(p, why), 120); } peers.clear(); hostUid = "";
    if (was && board) { board.put({ srv: null, srvN: null, srvC: null, srvM: null, ans: null, knock: null, kid: null, kd: null }).catch(() => {}); window.pc?.closePorts?.(); }
  }
  const safe = (p, m) => { if (p?.safe.readyState === "open") p.safe.send(typeof m === "string" ? m : JSON.stringify(m)); };
  const fast = (p, b) => { if (p?.fast.readyState === "open" && p.fast.bufferedAmount < 60000) p.fast.send(b); }; // не успевает — лучше пропустить, чем копить старое
  function kick(id) { const p = peers.get(id); if (!p || role !== "host") return; banned.add(p.uid); safe(p, { k: "bye", why: "kick" }); setTimeout(() => cut(p, "kick"), 150); }
  addEventListener("pagehide", () => stop("closed"));
  return { host, join, back, stop, kick, safe, fast, peers, get role() { return role; }, get uid() { return board?.uid; }, get info() { return info; }, get again() { return again; } };
}
