// Звук ПК-версии: шаги, моторы, выстрелы, улица, дождь, бар, сирены. Записи лежат в assets/sound, громкость зависит от расстояния и стороны.
const DIR = "/assets/sound/";
const NAMES = ["step0", "step1", "step2", "step3", "step4", "step5", "grass0", "grass1", "grass2", "grass3", "wet0", "wet1", "wet2", "wood0", "wood1", "wood2", "pistol", "rifle", "sniper", "shotgun", "reload", "reload2", "cock", "punch0", "punch1", "punch2", "punch3", "glass", "carOpen", "carShut", "start", "doorIn", "doorOut", "cash", "coin", "ui", "lock", "item", "zip", "crash", "crash1", "crash2", "bump0", "bump1", "bump2", "thud0", "thud1", "thud2", "boom", "horn0", "horn1", "skid", "scrape", "scream0", "scream1", "scream2", "scream3", "yell0", "yell1", "yell2", "ouch0", "ouch1", "ouch2", "ouch3", "mat0", "mat1", "mat2", "mat3", "mat4", "mat5", "clank0", "clank1", "wood3", "splash", "thunder", "city", "road", "crowd", "rain", "crickets", "fire", "bar", "eng0", "eng2", "eng5"];
const TONE = { eng0: 43, eng2: 65, eng5: 76 };

export function createSound({ audio, out }) {
  const buf = {}, loops = {}; let ctx = null, wet = null, dry = null, inside = null, started = false, ear = { x: 0, z: 0, yaw: 0 };
  async function start() {
    if (started) return; const a = audio(); if (!a) return; started = true; ctx = a; dry = a.createGain(); dry.connect(out(a));
    // эхо улицы: шум, который затухает за полторы секунды
    const L = Math.floor(a.sampleRate * 1.5), ir = a.createBuffer(2, L, a.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let s = 0; for (let i = 0; i < L; i++) { s += (Math.random() * 2 - 1 - s) * 0.35; d[i] = s * Math.pow(1 - i / L, 3.2) * (i < 900 ? i / 900 : 1); } } const cv = a.createConvolver(); cv.buffer = ir; wet = a.createGain(); wet.gain.value = 0.5; wet.connect(cv).connect(out(a));
    inside = a.createBiquadFilter(); inside.type = "lowpass"; inside.frequency.value = 20000; inside.connect(out(a)); // улица слышна сквозь стены глухо
    synth(a);
    await Promise.all(NAMES.map(async (n) => { try { buf[n] = await a.decodeAudioData(await (await fetch(DIR + n + ".ogg")).arrayBuffer()); } catch (e) { console.warn("[hapuga] звук", n, e.message || e); } }));
  }
  // закись и хлопки в выхлопе собираем из шума, записей таких нет
  function synth(a) {
    const sr = a.sampleRate, R = () => Math.random() * 2 - 1, mk = (n, sec, f) => { const N = Math.floor(sr * sec), b = a.createBuffer(1, N, sr); f(b.getChannelData(0), N); buf[n] = b; };
    mk("whoosh", 1.3, (d, N) => { let l = 0, h = 0; for (let i = 0; i < N; i++) { const t = i / N; l += (R() - l) * (0.03 + 0.34 * Math.sin(Math.min(1, t * 2.4) * 1.57)); h += (l - h) * 0.014; d[i] = (l - h) * 1.5 * Math.min(1, t * 16) * Math.pow(1 - t, 1.5); } });
    mk("hiss", 1.6, (d, N) => { const M = 3000, x = new Float32Array(N + M); let l = 0, h = 0; for (let i = 0; i < N + M; i++) { l += (R() - l) * 0.46; h += (l - h) * 0.07; x[i] = (l - h) * 0.8; } for (let i = 0; i < N; i++) d[i] = i < M ? x[i] * (i / M) + x[N + i] * (1 - i / M) : x[i]; }); // конец перетекает в начало
    // винт: четыре лопасти рубят воздух, поверх тонко воет турбина. Ровно 26 ударов за круг, поэтому склейки не слышно
    mk("rotor", 2, (d, N) => { let l = 0, h = 0; for (let i = 0; i < N; i++) { const t = i / N, q = (t * 52) % 1, e = Math.exp(-q * 5.5), g = 0.8 + 0.2 * Math.cos(6.283 * t * 13); l += (R() - l) * 0.16; h += (l - h) * 0.02; d[i] = ((l - h) * 3.4 * e + Math.sin(6.283 * 52 * 3 * t) * 0.3 * e) * g + (l - h) * 0.35 + Math.sin(6.283 * 1130 * 2 * t) * 0.012; } });
    for (let k = 0; k < 3; k++) mk("pop" + k, 0.24, (d, N) => { let l = 0; for (let i = 0; i < N; i++) { const t = i / sr; l += (R() - l) * 0.38; d[i] = Math.min(1, t * 900) * (Math.sin(6.283 * (62 + k * 11 + 150 * Math.exp(-t * 60)) * t) * Math.exp(-t * 26) * 0.75 + l * Math.exp(-t * 44) * 1.5); } });
  }
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // громкость и сторона для точки в городе
  function place(x, z, ref = 6) { const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz), rx = Math.cos(ear.yaw) * dx - Math.sin(ear.yaw) * dz; return { v: ref / (ref + Math.max(0, d - ref * 0.4)) * clamp(1.2 - d / 180, 0, 1), pan: d < 0.5 ? 0 : clamp((rx / d) * 0.85, -1, 1), d }; }
  // o: v громкость, rate, x/z место в мире, ref на каком расстоянии ещё громко, echo
  function play(n, o = {}) {
    const b = buf[n]; if (!b || !ctx || ctx.state !== "running") return; let v = o.v ?? 1, pan = o.pan || 0; if (o.x != null) { const p = place(o.x, o.z, o.ref); v *= p.v; pan = p.pan; } if (v < 0.004) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * rnd(0.96, 1.04); g.gain.value = v; p.pan.value = pan; s.connect(g).connect(p).connect(o.out || dry); if (o.echo) { const e = ctx.createGain(); e.gain.value = o.echo; p.connect(e).connect(wet); } s.start(ctx.currentTime + (o.at || 0)); return s;
  }
  function loop(key, n, to) { let l = loops[key]; if (!l) { if (!buf[n] || !ctx) return null; const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); f.type = "lowpass"; f.frequency.value = 20000; s.buffer = buf[n]; s.loop = true; g.gain.value = 0; s.connect(f).connect(g).connect(p).connect(to || dry); s.start(0, Math.random() * buf[n].duration); l = loops[key] = { s, g, f, p }; } return l; }
  function level(key, n, v, { rate, pan, cut, to, t = 0.12 } = {}) { if (v < 0.002 && !loops[key]) return; const l = loop(key, n, to); if (!l) return; const T = ctx.currentTime; l.g.gain.setTargetAtTime(v, T, t); if (rate) l.s.playbackRate.setTargetAtTime(rate, T, 0.06); if (pan != null) l.p.pan.setTargetAtTime(pan, T, 0.08); if (cut) l.f.frequency.setTargetAtTime(cut, T, 0.1); }

  // мотор: частота вспышек по скорости и передаче, три записи плавно сменяют друг друга
  function engine(key, sp, gas, v, pan, sport = 1) {
    const s = Math.abs(sp), G = [0, 5.5, 11, 17, 24, 33, 60]; let g = 1; while (g < 6 && s > G[g]) g++; const k = clamp((s - G[g - 1] * 0.62) / (G[g] - G[g - 1] * 0.62), 0, 1), hz = (30 + k * 62 + gas * 9) * sport;
    const w0 = clamp(1.5 - hz / 44, 0, 1), w2 = clamp((hz - 80) / 26, 0, 1), w1 = Math.max(0, 1 - w0 - w2); for (const [n, w] of [["eng0", w0], ["eng2", w1], ["eng5", w2]]) level(key + n, n, v * w * (0.55 + gas * 0.45), { rate: clamp(hz / TONE[n], 0.45, 2.4), pan, cut: 700 + hz * 26 + gas * 2600 });
  }
  // сирена: воет, пока за тобой едут
  let sir = null;
  function siren(p) {
    if (!p && !sir) return; if (!sir) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.createStereoPanner(), e = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); o.type = "sawtooth"; o2.type = "square"; o.frequency.value = 920; o2.frequency.value = 924; f.type = "bandpass"; f.frequency.value = 1250; f.Q.value = 1.1; g.gain.value = 0; e.gain.value = 0.55; l.type = "triangle"; l.frequency.value = 0.42; lg.gain.value = 370; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); o.connect(f); o2.connect(f); f.connect(g).connect(s).connect(dry); s.connect(e).connect(wet); o.start(); o2.start(); l.start(); sir = { g, s, l }; }
    const T = ctx.currentTime; sir.g.gain.setTargetAtTime(p ? 0.16 * p.v : 0, T, 0.2); if (p) { sir.s.pan.setTargetAtTime(p.pan, T, 0.1); sir.l.frequency.setTargetAtTime(p.d < 26 ? 3.1 : 0.42, T, 0.3); }
  }

  let stepN = 0, clapT = 20, scr = 0;
  // S — что вокруг, собирает city.js раз в кадр
  function update(dt, S) {
    if (!ctx || ctx.state !== "running") return; ear = S.ear; const I = S.inside, T = ctx.currentTime; inside.frequency.setTargetAtTime(I ? 520 : S.car ? 2600 : 20000, T, 0.15);
    const o = I ? 0.5 : S.car ? 0.55 : 1, nt = S.night; // фон улицы
    level("city", "city", S.on ? o * (0.7 - nt * 0.32) * S.dens : 0, { to: inside, t: 0.6 }); level("crowd", "crowd", S.on ? clamp(S.people / 46, 0, 1) * 0.6 * o : 0, { to: inside, t: 0.6 }); level("rain", "rain", S.on ? S.rain * 0.55 * (I ? 0.6 : 1) : 0, { to: inside, t: 0.8 }); level("crickets", "crickets", S.on && nt > 0.6 && !S.rain ? S.green * 0.35 * o : 0, { to: inside, t: 0.8 });
    const b = place(S.bar.x, S.bar.z, 9), f = S.fire.map((q) => place(q[0], q[1], 2.4)).sort((p, q) => q.v - p.v)[0]; level("bar", "bar", S.on && b.d < 75 ? 0.55 * b.v * (I ? 0.4 : 1) : 0, { pan: b.pan, cut: 260 + 3200 * clamp(1 - b.d / 16, 0, 1) ** 2, to: inside, t: 0.2 }); if (f) level("fire", "fire", S.on && f.d < 18 && !I ? 0.5 * f.v : 0, { pan: f.pan });
    if (S.rain > 0.8 && (clapT -= dt) < 0) { clapT = rnd(25, 70); play("thunder", { v: rnd(0.25, 0.6), rate: rnd(0.75, 1), pan: rnd(-0.7, 0.7), out: inside }); }
    // шаги: по фазе ног героя, поэтому попадают в касание
    if (S.on && !S.car && S.moving) { const n = Math.floor(S.phase * 2 + 0.04); if (n !== stepN) { stepN = n; const k = I ? "wood" + (n % 3 + 3) % 3 : S.wet > 0.35 ? "wet" + (n % 3 + 3) % 3 : S.grass ? "grass" + (n & 3) : "step" + ((n % 6) + 6) % 6; play(k, { v: S.run ? 0.55 : S.sneak ? 0.1 : 0.34, rate: S.run ? 1.04 : 0.94, pan: n & 1 ? 0.12 : -0.12 }); } }
    // своя тачка и те, что едут рядом
    const c = S.car; engine("me", c ? c.sp : 0, c ? c.gas : 0, c ? 0.5 * (c.loud || 1) : 0, 0, c ? c.sport : 1); level("nos", "hiss", c?.nos ? 0.34 : 0, { rate: 0.8 + Math.abs(c?.sp || 0) / 90, t: 0.07 }); level("road", "road", c ? clamp(Math.abs(c.sp) / 30, 0, 1) * 0.4 : 0, { rate: c ? 0.75 + Math.abs(c.sp) / 60 : 1 });
    for (let k = 0; k < 3; k++) { const q = S.cars[k], p = q && place(q.x, q.z, 4.5); engine("n" + k, q ? q.sp : 0, 0.15, p && !I ? 0.3 * p.v : 0, p ? p.pan : 0, 0.92 + k * 0.07); }
    // визг шин и скрежет железа
    level("skid", "skid", S.on ? clamp(S.skid || 0, 0, 1) * (S.winter > 0.35 ? 0.12 : 0.5) : 0, { rate: 0.86 + clamp(S.skid || 0, 0, 1) * 0.22, t: 0.05 }); scr = Math.max(S.scrape || 0, scr - dt * 5); level("scrape", "scrape", S.on ? scr * 0.5 : 0, { rate: 0.85 + scr * 0.4, t: 0.04 });
    siren(S.cop && S.on ? place(S.cop.x, S.cop.z, 14) : null); const w = S.heli && place(S.heli.x, S.heli.z, 40); level("rotor", "rotor", S.on && w ? 0.5 * w.v * (I ? 0.7 : S.car ? 0.8 : 1) : 0, { pan: w ? w.pan * 0.7 : 0, cut: w ? 700 + 3800 * clamp(1 - w.d / 130, 0, 1) : 700, to: inside, t: 0.3 });
  }
  const GUN = { pistol: ["pistol", 0.8, 1], auto: ["rifle", 0.85, 1.12], shot: ["shotgun", 1, 1] };
  function gun(cls, vol = 1, far = 0, x = null, z = null) { const g = GUN[cls]; if (!g || !buf[g[0]]) return false; play(g[0], { v: g[1] * vol, rate: g[2], ...(x != null ? { x, z, ref: 16 } : { pan: 0 }), echo: 0.55 }); return true; }
  function hush() { if (ctx) for (const k in loops) loops[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); siren(null); }
  return { start, play, update, gun, hush, get ready() { return !!buf.step0; }, get bus() { return ctx && ctx.state === "running" ? { ctx, out: dry } : null; }, get dbg() { return { ctx, buf, loops, dry, inside }; }, any: (n, k) => n + Math.floor(Math.random() * k) };
}
