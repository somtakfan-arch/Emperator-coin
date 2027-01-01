// Оружие от третьего лица: ствол в руках, прицел из-за плеча, отдача, перезарядка, здоровье и броня.
// Стреляют все: ты, менты при высоком розыске и злые банды. Работает и на улице, и внутри магазинов.
import { WEAPONS, AMMO } from "./items.js";
import { keyOf } from "./keys.js";
import { createHold, FISTS } from "./hold.js";
const grab = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* мышь уже захвачена игрой */ } };


export function createGuns(X) {
  const { THREE, C, P, G, api, items, look } = X;
  const V3 = THREE.Vector3, R2D = 180 / Math.PI, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const $ = (s) => document.querySelector(s);
  const ui = { box: $("#c-gun"), sw: $("#gun-sw"), ic: $("#gun-ic"), am: $("#gun-am"), aim: $("#gun-aim"), fire: $("#gun-fire"), rel: $("#gun-rel"), cross: $("#c-aimx"), hp: $("#c-hp"), arm: $("#c-arm"), hurt: $("#hurt"), nm: $("#gun-nm") };

  // ───────── что в руках ─────────
  let cur = -1; // −1 руки пустые, 0…2 слот, 3 кулаки
  let aimT = false, aimHold = false, fireDown = false, fired = false, cool = 0, reload = 0, spread = 0, kick = 0, swing = 0, swingHit = false, aimK = 0, lastShot = 9, noise = 0;
  const slot = () => (cur >= 0 && cur < 3 ? C.hands[cur] : null);
  const W = () => (cur === 3 ? FISTS : slot() ? WEAPONS[slot().id] : null);
  const armed = () => !!W() && !P.car;
  const isGun = () => { const w = W(); return !!w && w.cls !== "melee"; };
  const aiming = () => isGun() && !P.car && !X.paused() && (aimT || aimHold || fireDown || lastShot < 0.7);
  function select(i) {
    if (P.cuffed) i = -1;
    if (i >= 0 && i < 3 && !C.hands[i]) i = -1;
    cur = i; reload = 0; swing = 0; aimT = false; spread = 0;
    setHold(hero, i >= 0 && i < 3 ? C.hands[i].id : i === 3 ? "fists" : null);
    if (i >= 0) api.sfx.tone?.(260, 0.05, "triangle", 0.05, 120);
    hudKey = "";
  }
  function cycle() {
    let i = cur;
    for (let k = 0; k < 5; k++) { i = i + 1 > 3 ? -1 : i + 1; if (i === -1 || i === 3 || C.hands[i]) break; }
    select(i);
  }

  // ───────── держать оружие (hold.js) ─────────
  const hero = { rig: null, id: null, g: null, k: 0 };
  const { setHold, holdPose, holdFirst, handsUp, sink } = createHold({ THREE, items, look, reach: (...a) => X.reach(...a), grip: (...a) => X.grip(...a), gripMix: (...a) => X.gripMix(...a), knuckle: (...a) => X.knuckle(...a) }), T = new V3(), a1 = new V3(), a2 = new V3(), a3 = new V3();
  // герой: после обычной позы шага
  // стена или машина прямо перед глазами: ствол надо убрать
  const wO = new V3(), wD = new V3(); function ahead(cam) { if (!isGun()) return 9; wO.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(wD); wD.y *= 0.3; const h = cast(wO, wD.normalize(), 1.4, 0); return h.kind === "body" ? 9 : h.s; }
  let own = false; // вид от первого лица: целятся по мушке, крестик нужен только от бедра
  function poseHero(rig, mv, run, ph, cam) {
    own = !!cam;
    if (hero.rig !== rig) { hero.rig = rig; const id = hero.id; hero.id = null; setHold(hero, id); }
    if (hero.g) hero.g.visible = !P.car; if (!cam || !armed()) sink(rig, 0);
    if (!armed()) return;
    if (cam) { cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); holdFirst(rig, hero, { cam, aim: aimK, kick, run: run && aimK < 0.3, mv, ph, dt: X.dt?.(), mag: slot()?.mag, wall: ahead(cam), rel: reload > 0 ? 1 - reload / (W().load || 1) : 0, sw: swing > 0 ? 1 - swing : 0 }); return; }
    if (aimK > 0.3) { rig.chest.rotation.x += Math.max(-0.35, Math.min(0.35, look.pitch * 0.35)); rig.head.rotation.x += look.pitch * 0.4; }
    const rl = reload > 0 ? 1 - reload / (W().load || 1) : 0;
    holdPose(rig, hero, { aim: aimK, pitch: look.pitch, kick, run: run && aimK < 0.3, mv, ph, mag: slot()?.mag, rel: rl, sw: swing > 0 ? 1 - swing : 0 });
  }

  // ───────── эффекты: вспышка, трассер, пыль ─────────
  const fx = [], fxG = new THREE.Group();
  const flashTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.translate(32, 32); const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, "rgba(255,250,220,1)"); r.addColorStop(0.3, "rgba(255,200,90,0.9)"); r.addColorStop(1, "rgba(255,120,20,0)"); g.fillStyle = r; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? 12 : 31 - (i % 3) * 5; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fill(); return new THREE.CanvasTexture(c); })();
  const puffTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.5, "rgba(255,255,255,0.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const spriteM = (map, add, color) => new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !add });
  const pool = { flash: [], puff: [], line: [], spark: [] };
  const lineGeo = new THREE.BoxGeometry(1, 1, 1);
  function get(kind) {
    let o = pool[kind].find((q) => !q.visible);
    if (!o) {
      if (pool[kind].length > 40) o = pool[kind][0];
      else { o = kind === "line" ? new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color: "#ffe2a0", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })) : new THREE.Sprite(kind === "flash" ? spriteM(flashTex, true, "#ffffff") : kind === "spark" ? spriteM(puffTex, true, "#ffc860") : spriteM(puffTex, false, "#cfc8bb")); pool[kind].push(o); fxG.add(o); }
    }
    o.visible = true; return o;
  }
  const emit = (o, life, f) => { const i = fx.findIndex((q) => q.o === o); if (i >= 0) fx.splice(i, 1); fx.push({ o, life, t: 0, f }); };
  function flash(p, k = 1, dir = null, far = 0) { if (dir && X.fx && !X.inside()) { X.fx.shot(p, dir, far === 0 && X.fpv?.() ? k * 0.5 : k, far); return; } const o = get("flash"); o.position.copy(p); o.material.rotation = Math.random() * TAU; o.scale.setScalar(0.34 * k); emit(o, 0.05, (u) => { o.material.opacity = 1 - u * 0.5; o.scale.setScalar(0.34 * k * (1 + u)); }); }
  function tracer(a, b, w = 0.012) { const L = a.distanceTo(b); if (L < 1.5) return; const o = get("line"); o.material.color.set("#ffe2a0"); a1.copy(b).sub(a).normalize(); const s = Math.min(L, 9), run = L - s; const st = a.clone(), d = a1.clone(); o.lookAt(0, 0, 0); emit(o, Math.min(0.12, 0.03 + L / 900), (u) => { o.position.copy(st).addScaledVector(d, s / 2 + run * u); o.scale.set(w, w, s); a2.copy(o.position).add(d); o.parent.localToWorld(a2); o.lookAt(a2); o.material.opacity = 0.75 * (1 - u * 0.6); }); fx[fx.length - 1].f(0); }
  // нити разряда: каждый кадр рисуются заново, сколько попросили, столько и видно. Яркость выше единицы, чтобы светились и на снегу
  const bolts = [], BLUE = new THREE.Color().setRGB(0.5, 1.7, 6.5), WHITE = new THREE.Color().setRGB(3, 4.2, 7); let boltN = 0;
  function arc(a, b, w) {
    let o = bolts[boltN]; const L = a.distanceTo(b); if (L < 0.01) return; if (!o) { if (bolts.length > 80) return; o = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false })); bolts.push(o); fxG.add(o); }
    boltN++; o.visible = true; o.material.color.copy(Math.random() < 0.3 ? WHITE : BLUE); o.material.opacity = rnd(0.7, 1); o.position.copy(a).add(b).multiplyScalar(0.5); a2.copy(b); o.parent.localToWorld(a2); o.lookAt(a2); o.scale.set(w, w, L);
  }
  for (const k in pool) get(k).visible = false; // по одному каждого вида сразу: краски соберутся до первой перестрелки, а не посреди неё
  const arcEnd = () => { for (let i = boltN; i < bolts.length; i++) bolts[i].visible = false; boltN = 0; };
  // куда попало: со стены летит пыль и крошка, с железа искры. d — откуда прилетело, пыль отбрасывает назад
  function puff(p, kind = "wall", d = null) {
    if (X.fx && !X.inside()) {
      const q = X.fx, bx = d ? -d.x : 0, by = d ? -d.y * 0.5 : 0, bz = d ? -d.z : 0, x = p.x + bx * 0.05, y = p.y + by * 0.05, z = p.z + bz * 0.05;
      if (kind === "wall") { for (let i = 0; i < 3; i++) { const v = rnd(0.5, 2), g = rnd(0.48, 0.62); q.add(q.SMOKE, x, y, z, bx * v + rnd(-0.5, 0.5), by * v + rnd(0, 0.7), bz * v + rnd(-0.5, 0.5), rnd(0.5, 1.2), 0.03, rnd(0.2, 0.42), 0.42, g, g * 0.95, g * 0.87); } for (let i = 0; i < 4; i++) q.add(q.BIT, x, y, z, bx * rnd(0.6, 3) + rnd(-1, 1), rnd(0.4, 2.6), bz * rnd(0.6, 3) + rnd(-1, 1), rnd(0.4, 0.8), rnd(0.006, 0.016), 0, 1, 0.42, 0.4, 0.36); }
      else if (kind === "metal") { for (let i = 0; i < 6; i++) q.add(q.SPARK, x, y, z, bx * rnd(1, 5) + rnd(-2.4, 2.4), rnd(0.2, 3.4), bz * rnd(1, 5) + rnd(-2.4, 2.4), rnd(0.12, 0.34), 0.003, 0, 1); q.add(q.SMOKE, x, y, z, bx, 0.3, bz, 0.4, 0.02, 0.14, 0.2, 0.6); }
      else q.add(q.SMOKE, x, y, z, bx * 0.8, 0.25, bz * 0.8, 0.45, 0.03, 0.2, 0.35, 0.5, 0.48, 0.47);
      return;
    }
    const n = kind === "body" ? 1 : 2;
    for (let i = 0; i < n; i++) { const o = get("puff"), v = new V3(rnd(-0.4, 0.4), rnd(0.2, 0.8), rnd(-0.4, 0.4)), s0 = p.clone(), k = kind === "body" ? 0.16 : 0.3; o.material.color.set(kind === "body" ? "#8d8a88" : "#cfc8bb"); emit(o, 0.5, (u) => { o.position.copy(s0).addScaledVector(v, u * 0.5); o.scale.setScalar(k * (0.4 + u)); o.material.opacity = 0.6 * (1 - u); }); fx[fx.length - 1].f(0); }
    if (kind === "metal" || kind === "wall") for (let i = 0; i < 3; i++) { const o = get("spark"), v = new V3(rnd(-2, 2), rnd(0.5, 2.5), rnd(-2, 2)), s0 = p.clone(); emit(o, 0.22, (u) => { o.position.copy(s0).addScaledVector(v, u * 0.22); o.position.y -= u * u * 0.2; o.scale.setScalar(0.05 * (1 - u)); o.material.opacity = 1 - u; }); fx[fx.length - 1].f(0); }
  }

  // ───────── звук: хлопок из шума, у каждого класса свой ─────────
  let nbuf = null;
  function sound(cls, vol = 1, far = 0) {
    const a = api.audio?.(); if (!a) return; if (api.snd?.gun(cls, vol, far)) return;
    if (!nbuf) { nbuf = a.createBuffer(1, a.sampleRate * 0.9, a.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const S = { pistol: [2600, 0.16, 180, 0.5], shot: [1500, 0.34, 90, 0.8], auto: [3200, 0.13, 150, 0.45], taser: [5200, 0.25, 0, 0.18] }[cls] || [2600, 0.16, 180, 0.5];
    const t = a.currentTime, n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), v = vol * S[3] * 0.5 * Math.max(0.05, 1 - far / 90);
    n.buffer = nbuf; n.playbackRate.value = rnd(0.92, 1.08); f.type = "lowpass"; f.frequency.setValueAtTime(S[0] * (1 - far / 140), t); f.frequency.exponentialRampToValueAtTime(220, t + S[1] * 2);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(v * 0.18, t + S[1]); g.gain.exponentialRampToValueAtTime(0.0001, t + S[1] * 3.4);
    n.connect(f).connect(g).connect(a.destination); n.start(t, Math.random() * 0.2); n.stop(t + S[1] * 3.5);
    if (S[2]) { const o = a.createOscillator(), q = a.createGain(); o.frequency.setValueAtTime(S[2], t); o.frequency.exponentialRampToValueAtTime(38, t + 0.13); q.gain.setValueAtTime(v * 1.1, t); q.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(q).connect(a.destination); o.start(t); o.stop(t + 0.18); }
  }
  const click = (f = 900, v = 0.05) => api.sfx.tone?.(f, 0.03, "square", v, -200);

  // ───────── во что можно попасть ─────────
  function targets(r = 130) {
    const I = X.inside(), L = [];
    if (I) { for (const p of I.shop?.people || []) if (!p.gone && p.state !== "down") L.push({ o: p, kind: "shop", x: p.x, z: p.z, h: p.state === "down" ? 0.4 : p.kneel && p.state === "scared" ? 1.35 : 1.8 }); return L; }
    for (const n of X.npcs) if (!n.dead && n.state !== "down" && n.rig.root.visible && Math.abs(n.x - P.x) < r && Math.abs(n.z - P.z) < r) L.push({ o: n, kind: "npc", x: n.x, z: n.z, h: n.net?.low ? 0.8 : 1.8 });
    for (const p of X.crowd?.list?.(P.x, P.z, 60) || []) L.push({ o: p, kind: "crowd", x: p.x, z: p.z, h: 1.75 });
    return L;
  }
  // луч с цилиндром: ближайшая точка t или null
  function rayCyl(o, d, t, r) {
    const ox = o.x - t.x, oz = o.z - t.z, A = d.x * d.x + d.z * d.z, B = ox * d.x + oz * d.z, Cc = ox * ox + oz * oz - r * r, D = B * B - A * Cc;
    if (D < 0 || A < 1e-6) return null;
    const s = (-B - Math.sqrt(D)) / A, y = o.y + d.y * s; if (s < 0 || y < 0 || y > t.h) return null;
    return { s, y };
  }
  function rayCar(o, d, c, pad = 0) {
    const S = X.CAR_SPECS[c.g.userData.shape] || X.CAR_SPECS.sedan, cs = Math.cos(c.dir), sn = Math.sin(c.dir), px = o.x - c.x, pz = o.z - c.z;
    const lx = px * cs - pz * sn, lz = px * sn + pz * cs, dx = d.x * cs - d.z * sn, dz = d.x * sn + d.z * cs;
    let a = 0, b = 1e9; const top = (S.gc || 0.2) + (S.H || 0.7) + 0.55;
    for (const [q, v, lo, hi] of [[lx, dx, -S.Wd / 2 - pad, S.Wd / 2 + pad], [lz, dz, -S.L / 2 - pad, S.L / 2 + pad], [o.y, d.y, 0.15 - pad, top + pad]]) { if (Math.abs(v) < 1e-6) { if (q < lo || q > hi) return null; continue; } let m = (lo - q) / v, n = (hi - q) / v; if (m > n) [m, n] = [n, m]; a = Math.max(a, m); b = Math.min(b, n); }
    return a > 0.01 && a <= b ? a : null;
  }
  // выстрел лучом: что задели первым. from, dir — в мире текущей сцены
  // pad — насколько шире кузова ловим попадание по машине: у шокера провода летят не в точку
  function cast(from, dir, max, magnet = 0, pad = 0) {
    const to = a3.copy(from).addScaledVector(dir, max), I = X.inside();
    let best = max, hit = { kind: "none" };
    const w = I ? X.roomShot(I.R, from.x, from.y, from.z, to.x, to.y, to.z) : Math.min(G.hit(from.x, from.z, to.x, to.z, from.y, to.y), dir.y < 0 ? -from.y / (dir.y * max) : 2);
    if (w < 1) { best = w * max; hit = { kind: "wall" }; }
    if (!I) for (const L of [X.traffic, X.cars, X.pcars, X.lan?.cars || []]) for (const c of L) { if (c.off || !c.g.visible || c === P.car || Math.abs(c.x - from.x) > max + 6 || Math.abs(c.z - from.z) > max + 6) continue; const s = rayCar(from, dir, c, pad); if (s !== null && s < best) { best = s; hit = { kind: "car", o: c }; } }
    let mt = null, ms = 1e9;
    for (const t of targets()) {
      const q = rayCyl(from, dir, t, 0.3);
      if (q && q.s < best) { best = q.s; hit = { kind: "body", t, head: q.y > t.h - 0.3 && t.h > 1.5 }; }
      else if (magnet) { const m = rayCyl(from, dir, t, 0.3 + magnet); if (m && m.s < best && m.s < ms) { ms = m.s; mt = t; } }
    }
    if (hit.kind !== "body" && mt && ms < best) { best = ms + 0.3; hit = { kind: "body", t: mt, head: false }; }
    return { ...hit, s: best, p: new V3().copy(from).addScaledVector(dir, best) };
  }

  // ───────── урон ─────────
  // чем выше уровень героя, тем крепче те, кто против него: с автомата их уже не положить двумя пулями
  const lvl = () => Math.min(12, X.life?.level?.() || 1), maxHp = (n) => (n.heavy ? 260 + lvl() * 26 : n.cop ? 130 + lvl() * 13 : n.gang || n.goon ? 105 + lvl() * 13 : 55);
  function hurtTarget(t, dmg, o = {}) {
    if (t.kind === "shop") { X.inside().shop.hurt(t.o, dmg, o); return; }
    if (t.kind === "crowd") { X.falls.shot(t.o, dmg, o); return; }
    hurtNpc(t.o, dmg, o);
  }
  function hurtNpc(n, dmg, o) {
    if (n.state === "down" || n.dead) return; if (n.net) { X.lan.hit(n, dmg, o); return; } if (n.bot) { X.bots.hurt(n, dmg, o); return; }
    n.hp = (n.hp ?? maxHp(n)) - dmg; n.hurtT = 0.25;
    if (o.by) { // не герой стрелял: ему ни розыска, ни мести
      if (n.hp > 0) { if (n.cop || n.gang) { n.prey = o.by; n.preyL = 0; } return; } n.hp = null; n.looted = false; n.armed = false; n.prey = null; if (n.goon || n.thief) { n.hp = 20; return; }
      if (!X.falls.down(n, X.falls.blow(o, { lie: rnd(24, 40), hard: 2, loot: true }))) { n.state = "down"; n.t = 30; } return;
    }
    if (n.hp > 0 && !o.stun) {
      if (n.cop) { if (n.state !== "chase") { n.state = "chase"; n.cool = 0; } X.addHeat(0.5, true); n.armed = true; }
      else if (n.gang) { C.gang[n.gang].anger = Math.min(5, C.gang[n.gang].anger + 0.6); n.state = "hunt"; n.cool = 0; n.armed = true; }
      else if (n.goon) { n.cool = 0; n.armed = true; }
      else if (!n.thief) { n.state = "flee"; n.t = 5; n.dir = Math.atan2(-(n.x - P.x), -(n.z - P.z)); }
      return;
    }
    n.hp = null;
    if (n.thief) { X.catchThief(n); return; }
    n.looted = false; n.armed = false; const e = X.falls.down(n, X.falls.blow(o, { lie: n.goon || n.runner ? 1e9 : o.stun || rnd(42, 60), hard: 2, loot: true })); if (!e) { n.state = "down"; n.t = o.stun || 45; } else if (o.stun) X.zap?.man(e, true);
    if (n.goon) { X.beatGoon(n); return; }
    if (n.runner) return;
    if (n.gang) { C.gang[n.gang].beaten++; C.gang[n.gang].anger = Math.min(5, C.gang[n.gang].anger + 0.8); X.addHeat(o.stun ? 0.3 : 0.7); X.event("fight"); }
    else X.addHeat(n.cop ? 1.3 : 1.1);
    api.persist();
  }

  // ───────── игрок получает ─────────
  let hurtAt = 99, dead = false;
  function hurtPlayer(dmg, fx0, fz0, who) {
    if (dead || P.knocked || P.cuffed || X.paused()) return;
    if (P.car) dmg *= 0.5;
    const ar = Math.min(C.armor || 0, dmg * 0.7); C.armor = Math.max(0, (C.armor || 0) - ar); dmg -= ar;
    C.hp = Math.max(0, C.hp - dmg); hurtAt = 0; X.shake(0.25);
    ui.hurt.classList.remove("on"); void ui.hurt.offsetWidth; ui.hurt.classList.add("on");
    if (fx0 !== undefined) { const a = Math.atan2(fx0 - P.x, fz0 - P.z) - look.yaw + Math.PI; ui.hurt.style.setProperty("--a", (-a * R2D).toFixed(0) + "deg"); }
    api.sfx.tone?.(120, 0.12, "sawtooth", 0.1, -50);
    if (C.hp <= 0) { dead = true; aimT = aimHold = fireDown = false; X.die(() => { dead = false; C.hp = 60; hurtAt = 99; }, who); }
  }

  // ───────── твой выстрел ─────────
  const cp = new V3(), cd = new V3(), up = new V3(0, 1, 0);
  const touch = () => X.lastTouch();
  function shoot() {
    const w = W(), s = slot(); if (!w) return;
    if (w.cls === "melee") { swing = 1; swingHit = false; if (cur === 3) hero.side = !hero.side; cool = 60 / w.rpm; api.sfx.tone?.(300, 0.08, "triangle", 0.04, -160); return; }
    if (reload > 0) return;
    if (!(s.mag > 0)) { click(); cool = 0.25; if ((C.ammo[w.ammo] || 0) > 0) startReload(); else if (!fired) api.toast(`Нет патронов: ${AMMO[w.ammo].n.toLowerCase()}`, 1200); fired = true; return; }
    s.mag--; cool = 60 / w.rpm; lastShot = 0;
    const cam = X.cam(); cam.updateWorldMatrix(true, false); cp.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(cd);
    // точка вылета луча — от героя вперёд, чтобы не цеплять то, что между камерой и спиной
    const me = X.me(), skip = Math.max(0, (me.x - cp.x) * cd.x + (me.z - cp.z) * cd.z + 0.35); cp.addScaledVector(cd, skip);
    const mz = muzzle(new V3()), n = w.pel || 1, base = (w.spr[0] + (w.spr[1] - w.spr[0]) * aimK) + spread;
    let anyBody = false, down = false; const ends = [];
    for (let i = 0; i < n; i++) {
      const sp = (base / R2D) * Math.sqrt(Math.random()), a = Math.random() * TAU, d = cd.clone();
      a1.crossVectors(cd, up).normalize(); a2.crossVectors(a1, cd); d.addScaledVector(a1, Math.cos(a) * sp).addScaledVector(a2, Math.sin(a) * sp).normalize();
      const h = cast(cp, d, w.rng * 1.25, touch() && i === 0 ? 0.28 : 0, w.stun ? 0.45 : 0);
      ends.push([h.p, h.kind === "body" ? 1 : h.kind === "car" ? 2 : h.kind === "wall" ? 3 : 0]); if (i < 4) tracer(mz, h.p, w.cls === "taser" ? 0.006 : 0.012);
      const fall = clamp(1.25 - h.s / w.rng, 0.25, 1);
      if (h.kind === "body") { anyBody = true; const was = h.t.o.state; hurtTarget(h.t, w.dmg * fall * (h.head ? (h.t.o.bot || h.t.o.cop || h.t.o.gang || h.t.o.goon ? 1.6 : 1.9) : 1) * rnd(0.9, 1.1), { stun: w.stun, head: h.head, at: h.p, dir: d, k: w.cls === "shot" ? 4.6 : w.cls === "pistol" ? 2.4 : 3.2 }); puff(h.p, "body"); if (h.t.o.state === "down" && was !== "down") down = true; }
      else if (h.kind === "car") { puff(h.p, "metal", d); if (!w.stun) hitCar(h.o, w.dmg); else if (X.zap.car(h.o, h.p)) anyBody = down = true; }
      else if (h.kind === "wall") { puff(h.p, "wall", d); if (X.inside()) X.inside().shop?.shotAt?.(h.p, w); }
    }
    if (anyBody) { ui.cross.classList.toggle("plate", plated > 0); plated = 0; ui.cross.classList.remove("hit", "kill"); void ui.cross.offsetWidth; ui.cross.classList.add(down ? "kill" : "hit"); api.sfx.tone?.(down ? 520 : 900, 0.05, "square", 0.05, 0, 0.03); }
    if (!w.quiet) flash(mz, w.cls === "shot" ? 1.5 : w.cls === "auto" ? 1.05 : 0.85, cd);
    sound(w.stun ? "taser" : w.cls, 1); X.lan?.shot(s.id, ends);
    kick = Math.min(1.6, kick + w.kick * 0.7); spread = Math.min(6, spread + w.kick * 0.55);
    look.pitch = Math.min(0.75, look.pitch + w.kick * 0.0085 * rnd(0.8, 1.2)); look.yaw += w.kick * 0.004 * rnd(-1, 1); X.shake(Math.min(0.3, w.kick * 0.07));
    if (!w.quiet) shotNoise(me);
    if (!s.mag && (C.ammo[w.ammo] || 0) > 0) setTimeout(() => { if (slot() === s && !s.mag) startReload(); }, 250);
    hudKey = "";
  }
  // пуля увязла в броне: метка синяя и звук глухой, раскололась — слышно
  let plated = 0; const plate = (broke) => { plated = broke ? 0 : 1; api.snd?.play(broke ? "clank1" : "clank0", { v: broke ? 0.5 : 0.16, rate: broke ? 1.25 : 1.9 }); };
  // шум выстрела: народ бежит, менты слышат
  function shotNoise(me) {
    const I = X.inside();
    if (I) { I.shop?.shot?.(); return; }
    X.crowd?.scare?.(me.x, me.z, 42);
    for (const n of X.npcs) if (!n.cop && !n.gang && !n.goon && !n.thief && n.state !== "down" && Math.hypot(n.x - me.x, n.z - me.z) < 40) { n.state = "flee"; n.t = 5; n.dir = Math.atan2(-(n.x - me.x), -(n.z - me.z)); }
    if (noise <= 0 && X.shiftKind() !== "cop") { X.addHeat(0.55); noise = 1.4; }
    X.alertCops(60);
  }
  function hitCar(c, dmg) {
    if (c.net) { X.lan.hitCar(c, dmg); return; }
    if (c.zap) return; c.dmg = (c.dmg || 0) + dmg;
    if (X.pcars.includes(c)) { if (X.heat() < 3) X.addHeat(0.4, true); if (c.dmg > 260 && !c.dead) { c.dead = 25; api.toast("Патрулька встала", 1100); c.state = "patrol"; } }
    else if (c.speed && !c.panic && X.traffic.includes(c)) { c.panic = true; c.speed *= 1.6; setTimeout(() => { if (!c.panic) return; c.panic = false; c.speed /= 1.6; }, 9000); }
  }
  function startReload() {
    const w = W(), s = slot(); if (!w?.mag || !s || reload > 0 || s.mag >= w.mag) return;
    if (!(C.ammo[w.ammo] > 0)) { api.toast(`Нет патронов: ${AMMO[w.ammo].n.toLowerCase()}. Купи на чёрном рынке`, 1500); return; }
    reload = w.load; if (api.snd?.ready) api.snd.play(w.cls === "pistol" ? "reload" : w.cls === "shot" ? "cock" : "reload2", { v: 0.5, rate: 1.55 / Math.max(0.9, w.load) }); else { click(500, 0.06); setTimeout(() => click(700, 0.06), w.load * 550); }
  }
  function doneReload() { const w = W(), s = slot(); if (!w?.mag || !s) return; const k = Math.min(w.mag - s.mag, C.ammo[w.ammo] || 0); s.mag += k; C.ammo[w.ammo] -= k; click(1100, 0.06); api.persist(); hudKey = ""; }
  function muzzle(out) {
    if (hero.g && hero.w && hero.g.parent) { hero.g.updateWorldMatrix(true, false); out.fromArray(hero.w.muzzle).applyMatrix4(hero.g.matrixWorld); if (hero.rig.root.visible) return out; }
    const c = X.cam(); return out.set(0.14, -0.14, -0.6).applyMatrix4(c.matrixWorld);
  }
  function meleeHit() {
    const w = W(), me = X.me(), dir = look.yaw; let best = null, bd = w.rng + 0.3;
    for (const t of targets(6)) { const dx = t.x - me.x, dz = t.z - me.z, d = Math.hypot(dx, dz); if (d > bd) continue; const a = Math.atan2(-dx, -dz), da = Math.abs(Math.atan2(Math.sin(a - me.dir), Math.cos(a - me.dir))); if (da < 0.95 || d < 0.7) { bd = d; best = t; } }
    if (best) { const dm = w.dmg * (1 + (X.life?.skillLvl?.("fight") || 0) * 0.08); const fd = new V3(-Math.sin(me.dir), 0.12, -Math.cos(me.dir)); hurtTarget(best, dm, { at: new V3(best.x, 1.38, best.z), dir: fd, k: 2.6 }); X.life?.skillXp?.("fight", 4); puff(new V3(best.x, 1.35, best.z), "body"); api.sfx.hit(); X.shake(0.15); ui.cross.classList.remove("hit", "kill"); void ui.cross.offsetWidth; ui.cross.classList.add("hit"); }
    else X.inside()?.shop?.smash?.(me, dir, w);
  }

  // ───────── чужая стрельба ─────────
  const foes = new Map(); // npc → { hold, fireT }
  const COPGUN = ["pm", "pm", "pm", "aksu"], GANGGUN = ["pm", "tt", "nagan", "sawn"];
  function foe(n) { let f = foes.get(n); if (!f) { f = { rig: null, id: null, g: null, k: 0, fireT: rnd(0.5, 1.4), burst: 0 }; foes.set(n, f); } return f; }
  function armNpc(n, on) {
    const f = foe(n); if (!on) { if (f.id) setHold(f, null); return f; }
    if (!f.id) { const L = n.cop ? COPGUN : GANGGUN; setHold(f, n.gunId || (n.gunId = n.heavy ? (Math.random() < 0.5 ? "ak" : "aksu") : L[Math.floor(Math.random() * (n.cop && X.heat() < 4 ? 3 : 4))])); }
    return f;
  }
  // стоит и стреляет: возвращает true, если занял позицию
  function npcShoot(n, dt, d, sees) {
    if (P.knocked || (P.handsUp && n.cop)) { armNpc(n, true); return P.knocked && !n.cop; }
    const f = armNpc(n, true), w = WEAPONS[f.id], max = Math.min(w.rng * 0.75, 34);
    f.k += ((sees && d < max ? 1 : 0) - f.k) * Math.min(1, dt * 6);
    if (!sees || d > max) return false;
    n.dir = Math.atan2(-(X.me().x - n.x), -(X.me().z - n.z));
    f.fireT -= dt;
    if (f.fireT <= 0 && f.k > 0.7) {
      f.burst = f.burst > 0 ? f.burst - 1 : w.auto ? 3 : 0;
      f.fireT = f.burst > 0 ? 0.11 : rnd(0.9, 1.9);
      enemyShot(n, f, w, d);
    }
    return d < Math.max(5, max * 0.55);
  }
  function enemyShot(n, f, w, d) {
    const me = X.me(), y1 = P.car ? 1 : 1.25; f.kick = 1;
    const mz = new V3(n.x, 1.4, n.z); if (f.g?.parent && f.w) { f.g.updateWorldMatrix(true, false); mz.fromArray(f.w.muzzle).applyMatrix4(f.g.matrixWorld); }
    const fast = P.running || (P.car && Math.abs(P.cv) > 6) ? 0.5 : P.moving ? 0.78 : 1, chance = clamp(0.62 - d / 60, 0.08, 0.6) * fast;
    const hit = Math.random() < chance, to = new V3(me.x + (hit ? 0 : rnd(-1.1, 1.1)), y1 + (hit ? rnd(-0.2, 0.3) : rnd(-0.6, 0.9)), me.z + (hit ? 0 : rnd(-1.1, 1.1)));
    if (!hit) to.addScaledVector(a1.copy(to).sub(mz).normalize(), 6);
    flash(mz, 0.9, a1.copy(to).sub(mz).normalize(), d); tracer(mz, to); sound(w.cls, 0.8, d);
    if (hit) hurtPlayer(w.pel ? rnd(14, 24) : clamp(w.dmg * 0.42, 6, 14) * (w.auto ? 0.42 : 1) * rnd(0.8, 1.2), n.x, n.z, n.cop ? "мент" : n.gang ? "боец из банды «" + (X.OWNERS[n.gang]?.gang || "") + "»" : n.guard ? "охранник" : "стрелок");
  }
  // ───────── стреляют те, кто играет как живой (bots.js) ─────────
  // Луч летит туда, куда человек навёл мышь, а не по монетке. Прохожих пули не трогают: ребята разбираются между собой
  const solid = (n) => (n.bot || n.cop || n.gang || n.goon) && !n.dead && n.state !== "down" && !(n.b?.gone > 0) && !n.b?.car && !n.b?.pass, bF = new V3(), bD = new V3(), bT = new V3(), bO = new V3(), at0 = { x: 0, z: 0, h: 1.8 };
  const nameBy = (n) => n.b?.r?.nick || (n.cop ? "мент" : n.gang ? "боец из банды «" + (X.OWNERS[n.gang]?.gang || "") + "»" : n.guard ? "охранник" : "стрелок");
  function shotBy(n, w, yaw, pitch) {
    const f = foe(n), far = Math.hypot(n.x - P.x, n.z - P.z), I = X.inside(), rays = w.pel ? 5 : 1; f.kick = 1; bF.set(n.x, (n.b?.y || 0) + 1.42, n.z);
    const mz = bF.clone(); if (f.g?.parent && f.w && n.rig.root.visible) { f.g.updateWorldMatrix(true, false); mz.fromArray(f.w.muzzle).applyMatrix4(f.g.matrixWorld); }
    for (let i = 0; i < rays; i++) {
      const r = ((w.spr?.[1] || 1) / R2D) * Math.sqrt(Math.random()), q = Math.random() * TAU, a = yaw + Math.cos(q) * r, p = pitch + Math.sin(q) * r, c = Math.cos(p), max = w.rng; bD.set(-Math.sin(a) * c, Math.sin(p), -Math.cos(a) * c); bT.copy(bF).addScaledVector(bD, max);
      let best = max, hit = null, kind = "none"; const wl = Math.min(G.hit(bF.x, bF.z, bT.x, bT.z, bF.y, bT.y), bD.y < 0 ? -bF.y / (bD.y * max) : 2); if (wl < 1) { best = wl * max; kind = "wall"; }
      for (const L of [X.traffic, X.cars, X.pcars, X.lan?.cars || []]) for (const c2 of L) { if (c2.off || !c2.g.visible || c2 === P.car || Math.abs(c2.x - bF.x) > max + 6 || Math.abs(c2.z - bF.z) > max + 6) continue; const s = rayCar(bF, bD, c2); if (s !== null && s < best) { best = s; kind = "car"; hit = c2; } }
      const body = (o, x, z, y) => { at0.x = x; at0.z = z; bO.copy(bF); bO.y -= y; const s = rayCyl(bO, bD, at0, 0.31); if (s && s.s < best) { best = s.s; kind = "body"; hit = o; head = s.y > 1.5; } }; let head = false;
      for (const t of X.npcs) if (t !== n && solid(t) && Math.abs(t.x - n.x) < max && Math.abs(t.z - n.z) < max) body(t, t.x, t.z, t.b?.y || 0);
      if (!I && !P.doll && !P.knocked) { if (P.car) { const s = rayCar(bF, bD, P.car); if (s !== null && s < best) { best = s; kind = "ride"; hit = P; } } else body(P, P.x, P.z, P.y || 0); }
      const to = bF.clone().addScaledVector(bD, best), fall = clamp(1.15 - best / (w.rng * 1.3), 0.35, 1);
      if (kind === "body" && hit === P) hurtPlayer((w.pel ? rnd(3, 5.4) : clamp(w.dmg * 0.42, 6, 14) * (w.auto ? 0.42 : 1)) * (head ? 1.4 : 1) * rnd(0.85, 1.15), n.x, n.z, nameBy(n));
      else if (kind === "body") hurtNpc(hit, (w.pel ? w.dmg * 1.6 : w.dmg * 0.95) * fall * (head ? 1.5 : 1) * rnd(0.9, 1.1), { by: n, at: to, dir: bD.clone(), k: w.pel ? 4.2 : 2.6, head });
      else if (kind === "ride" && Math.random() < 0.35) hurtPlayer((w.pel ? 3 : 6) * rnd(0.8, 1.2), n.x, n.z, nameBy(n));
      if (far < 130) { if (i < 3) tracer(mz, to); if (kind !== "none") puff(to, kind === "body" ? "body" : kind === "wall" ? "wall" : "metal", bD); }
    }
    if (far < 150) flash(mz, w.pel ? 1.4 : w.cls === "auto" ? 1.05 : 0.9, bD, far); sound(w.cls, 0.8, far);
  }
  // выстрелил другой игрок с сервера: рисуем и слышим, урон считает тот, в кого попали
  function ghost(n, id, ends) {
    const f = foe(n), w = WEAPONS[id], me = X.me(), far = Math.hypot(n.x - me.x, n.z - me.z); f.kick = 1; if (X.inside()) { sound(w.stun ? "taser" : w.cls, 0.25, far); return; } const mz = new V3(n.x, (n.b.y || 0) + 1.42, n.z); if (f.g?.parent && f.w && n.rig.root.visible) { f.g.updateWorldMatrix(true, false); mz.fromArray(f.w.muzzle).applyMatrix4(f.g.matrixWorld); }
    ends.forEach(([p, k], i) => { bD.copy(p).sub(mz).normalize(); if (far > 150) return; if (i < 4) tracer(mz, p, w.cls === "taser" ? 0.006 : 0.012); if (k) puff(p, k === 1 ? "body" : k === 2 ? "metal" : "wall", bD); }); if (far < 150 && !w.quiet) flash(mz, w.pel ? 1.4 : w.cls === "auto" ? 1.05 : 0.9, bD, far); sound(w.stun ? "taser" : w.cls, 0.9, far); if (!w.quiet) X.crowd?.scare?.(n.x, n.z, 36);
  }
  // удар вблизи: нож, бита, кулак
  function blowBy(n, t, w) {
    const dir = new V3(t.x - n.x, 0.15, t.z - n.z).normalize(), at = new V3(t.x, 1.35, t.z); if (t === P) { if (!P.car && !P.knocked) { hurtPlayer(clamp(w.dmg * 0.4, 7, 17), n.x, n.z, nameBy(n)); api.sfx.hit(); } } else { hurtNpc(t, w.dmg * 0.75, { by: n, at, dir, k: 2.6 }); if (Math.hypot(n.x - P.x, n.z - P.z) < 30) puff(at, "body"); }
  }
  // что у него в руках: null — убрал
  function setHoldOf(n, id) { const f = foe(n); if (f.id !== id || f.rig !== n.rig) { f.rig = n.rig; if (f.id) setHold(f, null); if (id) setHold(f, id); } return f; }
  function poseBot(n, id) {
    const b = n.b, f = setHoldOf(n, id); if (!id) return; const w = WEAPONS[id]; f.k = b.aim; f.kick = Math.max(0, (f.kick || 0) - 0.12); if (b.aim > 0.3) n.rig.chest.rotation.x += clamp(b.pit * 0.35, -0.35, 0.35);
    holdPose(n.rig, f, { aim: b.aim, pitch: b.pit, kick: f.kick, mv: b.go, ph: n.phase, run: b.run && b.aim < 0.3, rel: b.rel > 0 ? 1 - b.rel / (w.load || 1) : 0, sw: b.swing > 0 ? 1 - b.swing : 0 });
  }
  function poseNpc(n, mv) {
    const f = foes.get(n); if (n.hands) { handsUp(n.rig); return; }
    if (!f?.id) return;
    if (f.rig !== n.rig) { f.rig = n.rig; }
    f.kick = Math.max(0, (f.kick || 0) - 0.12);
    const me = X.me(), d = Math.max(1, Math.hypot(me.x - n.x, me.z - n.z));
    holdPose(n.rig, f, { aim: f.k, pitch: Math.atan2(-0.1, d), kick: f.kick, mv, ph: n.phase, run: mv && f.k < 0.3 });
  }

  // ───────── на мушке: руки вверх ─────────
  let held = null;
  function holdUp(dt) {
    held = null;
    if (!aiming() || X.inside()) return;
    const cam = X.cam(); cam.getWorldDirection(cd); const me = X.me(); let bd = 9;
    for (const n of X.npcs) {
      if (n.cop || n.bot || n.gang || n.goon || n.thief || n.state === "down" || n.dead) continue;
      const dx = n.x - me.x, dz = n.z - me.z, d = Math.hypot(dx, dz); if (d > bd || d < 0.3) continue;
      if ((dx * cd.x + dz * cd.z) / (d * Math.hypot(cd.x, cd.z)) < 0.965 || !G.sees(me.x, me.z, n.x, n.z)) continue;
      bd = d; held = n;
    }
    if (held) { if (held.state !== "scared") { held.state = "scared"; held.robbed = held.robbed || 0; if (noise <= 0) { X.addHeat(0.35); noise = 1; } } held.fear = 3.5; held.hands = true; held.dir = Math.atan2(-(me.x - held.x), -(me.z - held.z)); }
  }

  // ───────── каждый кадр ─────────
  const assist = { t: null };
  function update(dt) {
    if (P.doll) fireDown = aimHold = false; const w = W(); cool = Math.max(0, cool - dt); noise = Math.max(0, noise - dt); lastShot += dt; hurtAt += dt;
    if (hurtAt > 7 && C.hp < 100 && !dead) C.hp = Math.min(100, C.hp + dt * 3.5);
    kick = Math.max(0, kick - dt * 7); spread = Math.max(P.moving ? 0.8 : 0, spread - dt * 7);
    if (P.running && !aiming()) spread = Math.max(spread, 2);
    aimK += ((aiming() ? 1 : 0) - aimK) * Math.min(1, dt * 11);
    if (reload > 0) { reload -= dt; if (reload <= 0) { reload = 0; doneReload(); } }
    if (swing > 0) { swing -= dt / Math.min(0.5, 60 / (w?.rpm || 90)); if (!swingHit && swing < 0.55) { swingHit = true; meleeHit(); } if (swing < 0) swing = 0; }
    if (armed() && fireDown && cool <= 0 && !dead && (w.auto || !fired || w.cls === "melee") && (w.cls === "melee" ? swing <= 0 : aimK > 0.55)) { shoot(); if (!w.auto) fired = true; }
    if (cur >= 0 && cur < 3 && !C.hands[cur]) select(-1);
    // помощь прицелу на телефоне: мягко ведёт к цели рядом с перекрестием
    if (aiming() && touch()) {
      const cam = X.cam(); cp.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(cd); let best = null, ba = 0.13;
      for (const t of targets(45)) { if (t.kind === "crowd" || t.o.state === "scared") continue; if (t.kind === "npc" && !(t.o.cop || t.o.gang || t.o.goon)) continue; a1.set(t.x - cp.x, t.h * 0.72 - cp.y, t.z - cp.z); const d = a1.length(); if (d > w.rng || d < 1.5) continue; const an = a1.angleTo(cd); if (an < ba && (X.inside() || G.sees(P.x, P.z, t.x, t.z))) { ba = an; best = a1.clone(); } }
      if (best) { const yaw = Math.atan2(-best.x, -best.z), pit = Math.atan2(best.y, Math.hypot(best.x, best.z)), k = Math.min(1, dt * 5); look.yaw += Math.atan2(Math.sin(yaw - look.yaw), Math.cos(yaw - look.yaw)) * k; look.pitch += (pit - look.pitch) * k; }
    }
    holdUp(dt);
    for (const [n, f] of foes) if (n.dead || (n.state === "down" && f.id)) { setHold(f, null); if (n.dead) foes.delete(n); }
  }
  let scn = null;
  function render(dt) {
    const s = X.sceneNow(); if (scn !== s) { s.add(fxG); scn = s; for (const q of fx) q.o.visible = false; fx.length = 0; }
    for (let i = fx.length - 1; i >= 0; i--) { const q = fx[i]; q.t += dt; const u = q.t / q.life; if (u >= 1) { q.o.visible = false; fx.splice(i, 1); } else q.f(u); }
    hud();
  }
  let hudKey = "";
  function hud() {
    const w = W(), s = slot(), show = !P.car, aim = aiming(), sight = own && isGun() && aim && aimK > 0.45;
    const key = [cur, s?.id, s?.mag, w && C.ammo[w.ammo], aim, show, Math.ceil(reload * 10), Math.round(C.hp), Math.round(C.armor), held ? 1 : 0, own, sight].join();
    if (aim || armed()) { const cam = X.cam(), sp = w && w.spr ? w.spr[0] + (w.spr[1] - w.spr[0]) * aimK + spread : 1.5; ui.cross.style.setProperty("--g", (4 + (Math.tan(sp / R2D) / Math.tan((cam.fov / 2) / R2D)) * (innerHeight / 2)).toFixed(1) + "px"); }
    if (key === hudKey) return; hudKey = key;
    ui.box.hidden = !show; ui.box.classList.toggle("armed", !!w); ui.box.classList.toggle("melee", !!w && w.cls === "melee"); document.body.classList.toggle("has-gun", !!w && show);
    ui.cross.hidden = !(show && w && (aim || own || w.cls === "melee")) || sight; ui.cross.classList.toggle("on-man", !!held);
    ui.aim.classList.toggle("on", aimT);
    ui.am.textContent = w ? (s && w.mag ? (reload > 0 ? "перезарядка" : `${s.mag} из ${C.ammo[w.ammo] || 0}`) : w.n) : "Оружие";
    ui.nm.textContent = w && w.mag ? w.n : "";
    const src = s ? items.icon(s.id) : ""; if (ui.ic.dataset.id !== (s?.id || "")) { ui.ic.dataset.id = s?.id || ""; ui.ic.hidden = !s; if (s) ui.ic.src = src; }
    ui.hp.style.width = C.hp + "%"; ui.arm.style.width = Math.min(100, C.armor) + "%"; ui.arm.parentElement.hidden = !(C.armor > 0); ui.hp.parentElement.classList.toggle("low", C.hp < 35);
  }

  // ───────── кнопки, мышь, клавиши ─────────
  ui.sw.addEventListener("click", () => { if (!X.paused()) cycle(); });
  ui.aim.addEventListener("click", () => { if (!X.paused() && isGun()) { aimT = !aimT; hudKey = ""; } });
  ui.rel.addEventListener("click", () => { if (!X.paused()) startReload(); });
  let fp = null;
  ui.fire.addEventListener("pointerdown", (e) => { e.preventDefault(); if (X.paused()) return; fireDown = true; fired = false; fp = { id: e.pointerId, x: e.clientX, y: e.clientY }; grab(ui.fire, e); });
  ui.fire.addEventListener("pointermove", (e) => { if (!fp || e.pointerId !== fp.id) return; X.turnLook(e.clientX - fp.x, e.clientY - fp.y, 0.0052); fp.x = e.clientX; fp.y = e.clientY; });
  const upF = (e) => { if (fp && e.pointerId === fp.id) { fp = null; fireDown = false; } };
  ui.fire.addEventListener("pointerup", upF); ui.fire.addEventListener("pointercancel", upF);
  window.addEventListener("mousedown", (e) => { if (!X.active() || X.paused() || !armed()) return; if (!(document.pointerLockElement || e.target instanceof HTMLCanvasElement)) return; if (e.button === 0 && document.pointerLockElement) { fireDown = true; fired = false; } if (e.button === 2) { aimHold = true; e.preventDefault(); } });
  window.addEventListener("mouseup", (e) => { if (e.button === 0 && !fp) fireDown = false; if (e.button === 2) aimHold = false; });
  window.addEventListener("contextmenu", (e) => { if (X.active() && e.target instanceof HTMLCanvasElement) e.preventDefault(); });
  window.addEventListener("keydown", (e) => {
    if (!X.active() || X.paused() || e.target instanceof HTMLInputElement || e.repeat) return;
    const k = keyOf(e); if (k === "r") startReload(); else if (k >= "1" && k <= "3") select(cur === +k - 1 ? -1 : +k - 1); else if (k === "4") select(cur === 3 ? -1 : 3); else if (k === "q") cycle();
  });
  window.addEventListener("blur", () => { fireDown = aimHold = false; });

  return { arc, arcEnd, muzzle, ghost, get now() { return { id: slot()?.id || "", aim: aiming(), load: reload > 0, swing: swing > 0 }; },
    update, render, plate, poseHero, poseNpc, poseBot, setHoldOf, shotBy, blowBy, npcShoot, armNpc, holdPose, handsUp, setHold, enemyShot, hurtPlayer, hurtNpc, hurtTarget, select, cycle, aiming, armed, isGun, startReload, puff, flash, tracer, sound, cast,
    get cur() { return cur; }, W, slot, get aimK() { return aimK; }, get kick() { return kick; }, get held() { return held; }, get dead() { return dead; },
    stopFire: () => { fireDown = aimHold = aimT = false; }, stopAim: () => { aimT = false; }, scoped: () => aimT || aimHold, press: (v) => { fireDown = v; fired = false; }, setAim: (v) => { aimT = v; },
    guardPose: (p) => { const f = foe(p); if (!f.id) setHold(f, p.gunId); holdPose(p.rig, f, { aim: 0, pitch: 0, kick: 0, mv: false, ph: performance.now() / 900, run: false }); },
    inHand: (p) => foes.get(p)?.id || null, // что сейчас держит
    setHoldOff: (p) => { const f = foes.get(p); if (f) { setHold(f, null); foes.delete(p); } },
    reset: () => { for (const [, f] of foes) setHold(f, null); foes.clear(); },
  };
}
