// Как держат оружие: поза плеч и рук от третьего лица и свои руки перед глазами. Одинаково для героя, ментов и банд.
// Руки садятся на рукоятку сами: размеры хвата лежат у модели (arms3d.js), длина ладони — у человека. Затвор, магазин и цевьё двигаются вместе с руками.
import { WEAPONS } from "./items.js";

export const FISTS = { n: "Кулаки", cls: "melee", dmg: 15, rpm: 135, rng: 1.6 };

export function createHold({ THREE, items, look, reach, grip, gripMix, knuckle }) {
  const V3 = THREE.Vector3, Quat = THREE.Quaternion, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), st = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, cm = 0.01;
  function setHold(h, id) {
    if (h.rig) h.rig.held = h;
    if (h.id === id && h.g?.parent) return;
    h.g?.parent?.remove(h.g); h.g = null; h.id = id; h.an = null;
    if (id && id !== "fists") { const w = items.weapon(id); h.g = new THREE.Group(); h.g.add(w.g); h.w = w; }
  }
  const e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), q1 = new Quat(), q2 = new Quat(), q3 = new Quat(), T = new V3(), T2 = new V3(), pole = new V3(), a1 = new V3();
  const HAND = new Quat().setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2); // кисть: пальцы вперёд, большой палец вверх
  const turn = (p, y, r = 0) => new Quat().setFromEuler(new THREE.Euler(p, y, r, "YXZ"));

  // ───────── где лежат ладони в осях оружия ─────────
  const fits = new Map();
  function fit(rig, id, w) {
    const key = id + (rig.female ? "f" : "m"); let f = fits.get(key); if (f) return f; f = {}; const J = (s, k) => knuckle(rig, s, k).clone(), size = Math.abs(J(1, 2).y) / 0.113, down = new V3(0, 1, 0);
    // кисть, у которой пальцы смотрят в dir, а ладонь — в palm
    const facing = (s, dir, palm) => { const d = new V3(...dir).normalize(), n = new V3(...palm); n.addScaledVector(d, -n.dot(d)).normalize(); const X = n.multiplyScalar(-s), Y = d.negate(); return new Quat().setFromRotationMatrix(m1.makeBasis(X, Y, new V3().crossVectors(X, Y))); };
    if (w.bar) {
      const [r, tilt, second] = w.bar, c = (s) => new V3(-s * (0.0125 + r * cm), -0.094 * size, 0); f.qr = turn(tilt, 0); f.wr = c(1).applyQuaternion(f.qr).negate(); f.pr = "bar";
      if (second) { f.ql = turn(tilt, 0); f.wl = c(-1).applyQuaternion(f.ql).negate(); f.wl.z += second * cm; f.pl = "bar"; }
    } else {
      const [gw, zf, , ty] = w.grip.map((v) => v * cm); f.qr = turn(w.grip[4] ?? -(0.08 + w.grip[2] * 0.4), -0.15).multiply(HAND); const vm = J(1, 2).applyQuaternion(f.qr), vi = J(1, 1).applyQuaternion(f.qr); f.wr = new V3(gw + 0.0125 - vm.x, ty - vi.y, zf + 0.026 * size - vm.z); f.pr = "gun";
      if (w.two) {
        const fw = (w.fw || 2) * cm, d = [0.72, 0.10, -0.69]; f.ql = facing(-1, d, [0, 1, 0]); const dir = new V3(...d).normalize(), n = new V3(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); f.wl = new V3(...w.fore).addScaledVector(n, -0.0135).addScaledVector(dir, (fw + 0.0085) / 0.72 - Math.abs(J(-1, 2).y)); f.pl = "fore";
      } else { f.ql = turn(-0.26, -0.25).multiply(HAND); const lm = J(-1, 2).applyQuaternion(f.ql), li = J(-1, 1).applyQuaternion(f.ql); f.wl = new V3(-(gw + 0.0235) - lm.x, f.wr.y + vm.y - 0.003 - li.y, zf + 0.008 - lm.z); f.pl = "cup"; }
      // левая у магазина: пальцы вверх вдоль него, ладонь к нему
      const m = new V3(...w.mag0).multiplyScalar(cm), dn = new V3(...(w.magDir || [0, -1, 0])).normalize(); f.dn = dn; f.shot = !!w.shot; const front = dn.z < -0.5;
      if (w.breaks || w.load || w.drum) { f.qm = facing(-1, [0.45, 0.30, -0.84], [0.6, 0.7, 0.2]); f.wm = m.clone().add(new V3(-0.022, -0.012, 0.03)).sub(new V3(0, -0.135 * size, 0).applyQuaternion(f.qm)); f.pm = "pinch"; }
      else { f.qm = front ? facing(-1, [0.25, 0.15, -0.95], [1, -0.1, 0.2]) : facing(-1, dn.clone().negate().add(new V3(0.10, 0, 0.10)).toArray(), [1, 0.1, 0]); f.wm = m.clone().add(new V3(-(w.two ? 0.030 : 0.024), 0, 0)).sub(new V3(0, -(w.two ? 0.095 : 0.125) * size, 0).applyQuaternion(f.qm)); f.pm = "pinch"; }
      // передёрнуть: снизу за рукоятку справа
      f.qk = facing(-1, [0.72, 0.66, -0.2], [-0.35, 0.4, 0.85]); f.wk = new V3(0.028, 0.066, -0.052).sub(new V3(0, -0.125 * size, 0).applyQuaternion(f.qk));
    }
    fits.set(key, f); return f;
  }

  // ───────── подвижные части. rl — ход перезарядки 0…1. Возвращает, где в это время левая рука ─────────
  const R = { hand: 0, d: 0, rack: 0, fore: 0, belt: 0, step: 0 };
  function moving(h, w, o, dt) {
    const p = h.w.parts, m = h.w, a = (h.an ||= { t: 9, k: 0, n: 0, ang: 0, cock: 0, rl: 0, dry: false }), rl = o.rel || 0; a.t += dt; R.hand = R.d = R.rack = R.fore = R.belt = 0;
    if ((o.kick || 0) > a.k + 0.04) { a.t = 0; a.n++; a.cock = 1; } a.k = o.kick || 0; if (rl > 0 && a.rl === 0) a.dry = o.mag === 0; if (rl === 0 && a.rl > 0) a.cock = 1; a.rl = rl;
    const t = a.t, back = t < 0.028 ? t / 0.028 : t < 0.105 ? 1 - (t - 0.028) / 0.077 : 0; let s = back;
    // магазин: вынули, бросили, достали новый, вставили
    if (rl > 0) {
      if (m.breaks) { R.hand = st(0.22, 0.36, rl) * (1 - st(0.72, 0.84, rl)); R.d = rl < 0.42 ? st(0.2, 0.32, rl) * 0.1 : 0.1 * (1 - st(0.56, 0.68, rl)); R.belt = st(0.3, 0.42, rl) * (1 - st(0.46, 0.58, rl)); }
      else if (m.load || m.drum) { const n = m.drum ? 5 : 4, u = clamp((rl - 0.1) / 0.74, 0, 0.9999) * n, q = u % 1; R.hand = st(0.02, 0.1, rl) * (1 - st(0.84, 0.94, rl)); R.d = 0.24 * (0.5 + 0.5 * Math.cos(q * Math.PI * 2)) * (rl < 0.84 ? 1 : 0); R.step = Math.floor(u); }
      else { R.hand = st(0.02, 0.12, rl) * (1 - st(0.72, 0.8, rl)); R.d = rl < 0.34 ? 0.34 * st(0.13, 0.33, rl) ** 1.6 : 0.34 * (1 - st(0.46, 0.66, rl)); if (m.boltZ) { R.rack = st(0.72, 0.8, rl) * (1 - st(0.9, 0.97, rl)); s = rl > 0.78 && rl < 0.88 ? st(0.79, 0.85, rl) : s; } }
    }
    if (p.slide) { if (rl > 0 ? a.dry && rl < 0.8 : o.mag === 0) s = 1; p.slide.position.z = p.slide.userData.at[2] + s * m.slide * cm; }
    if (p.bolt) p.bolt.position.z = p.bolt.userData.at[2] + (m.load ? pumpAt(t) : s) * (m.boltZ || m.slideZ || 6) * cm;
    if (p.pump) { const q = pumpAt(t); p.pump.position.z = p.pump.userData.at[2] + q * m.slideZ * cm; R.fore = q * m.slideZ * cm; }
    if (p.hammer) { const c = m.drum ? (t < 0.05 ? 1 - t / 0.05 : 0) : m.breaks ? (t < 9 ? 0 : 1) : a.cock; p.hammer.rotation.x += (c * (m.ham || 0.6) - p.hammer.rotation.x) * Math.min(1, dt * 30); }
    if (p.cyl) { a.ang += ((a.n + (rl > 0 ? R.step : 0)) * m.turn - a.ang) * Math.min(1, dt * 26); p.cyl.rotation.z = a.ang; }
    if (p.brk) { const q = rl > 0 ? st(0.05, 0.18, rl) * (1 - st(0.76, 0.86, rl)) : 0; p.brk.rotation.x = -q * m.breaks; if (p.mag) { p.mag.rotation.x = -q * m.breaks; T2.set(0, 0, R.d).applyQuaternion(p.mag.quaternion); p.mag.position.fromArray(p.mag.userData.at).add(T2); p.mag.visible = R.belt < 0.5; } }
    else if (p.mag) { a1.fromArray(m.magDir || [0, -1, 0]).normalize(); p.mag.position.fromArray(p.mag.userData.at).addScaledVector(a1, R.d); p.mag.visible = !(rl > 0.33 && rl < 0.47); }
  }
  const pumpAt = (t) => (t > 0.16 && t < 0.56 ? (t < 0.33 ? st(0.16, 0.33, t) : 1 - st(0.37, 0.56, t)) : 0);

  // o: aim 0…1, pitch, kick, run, ph (фаза шага), rel 0…1 (перезарядка), sw 0…1 (удар), mag — сколько осталось
  function holdPose(rig, h, o) {
    if (!h.id) return; rig.held = h;
    const w = WEAPONS[h.id] || FISTS, root = rig.root, melee = w.cls === "melee", two = !!w.two;
    const sway = Math.sin(o.ph || 0) * (o.run ? 0.05 : 0.02) * (o.mv ? 1 : 0.15), k = o.aim * o.aim * (3 - 2 * o.aim);
    let x, y, z, p, ya, ro = 0;
    const mix = (a, b) => a + (b - a) * k;
    if (melee) {
      const s = o.sw || 0;
      if (h.id === "fists") {
        // стойка и прямой удар: бьют по очереди
        const t = Math.sin(s * Math.PI), rgt = h.side ? 1 : -1;
        root.updateWorldMatrix(true, false);
        for (const sd of [-1, 1]) {
          const hit = sd === rgt ? t : 0;
          T.set(sd * (0.13 - hit * 0.08), 1.36 + sway * sd * 0.5 + hit * 0.08, -0.3 - hit * 0.26).applyMatrix4(root.matrixWorld);
          pole.set(sd * 0.7, -0.8, 0.2).transformDirection(root.matrixWorld);
          e1.set(0.5, sd * 0.25, 0); q1.setFromEuler(e1).multiply(HAND); root.getWorldQuaternion(q2);
          reach(rig, sd, T, pole, q2.multiply(q1)); grip(rig, sd, 1, "fist");
        }
        return;
      }
      if (s > 0) {
        const t = s < 0.3 ? s / 0.3 : (s - 0.3) / 0.7, A = [0.24, 1.44, -0.02, 1.35, -0.55, 0], B = [-0.02, 1.24, -0.46, -0.05, 0.55, 0.5], Cc = two ? [0.2, 1.1, -0.22, 0.95, -0.1, 0] : [0.24, 1.02, -0.2, 0.45, 0.1, 0];
        const [F, Q, u] = s < 0.3 ? [Cc, A, t] : s < 0.62 ? [A, B, Math.min(1, (s - 0.3) / 0.22)] : [B, Cc, (s - 0.62) / 0.38], uu = u * u * (3 - 2 * u);
        [x, y, z, p, ya, ro] = F.map((v, i) => v + (Q[i] - v) * uu);
      } else if (two) { x = 0.2; y = 1.1 + sway; z = -0.22; p = 0.95; ya = -0.1; }
      else { x = 0.24; y = 1.0 + sway; z = -0.24; p = 0.45; ya = 0.1; }
    } else if (two) {
      const len = h.id === "uzi" ? -0.35 : -0.31, cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), az = len * cp, ay = len * -sp;
      x = mix(0.13, 0.105); y = mix(1.1 + sway, 1.375 + ay); z = mix(-0.26, -0.02 + az); p = mix(o.run ? 0.35 : -0.38, o.pitch); ya = mix(o.run ? 0.95 : 0.72, 0.03);
    } else {
      const cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
      x = mix(0.2, 0.045); y = mix(1.0 + sway, 1.42 + sp * 0.52); z = mix(-0.24 + sway, -0.03 - cp * 0.52); p = mix(-0.85, o.pitch); ya = mix(0.25, 0);
    }
    p += (o.kick || 0) * 0.09 * (two ? 0.6 : 1); z += (o.kick || 0) * 0.025;
    const rl = o.rel > 0 ? st(0, 0.12, o.rel) * (1 - st(0.86, 1, o.rel)) : 0;
    p += rl * 0.35; ya += rl * 0.25; ro -= rl * 0.4; y -= rl * 0.03;
    const g = h.g; if (g.parent !== root) root.add(g);
    g.position.set(x, y, z); g.rotation.set(p, ya, ro, "YXZ"); g.updateWorldMatrix(true, false); wield(rig, h, w, k, o);
  }
  let clock = 0;
  function wield(rig, h, w, k, o, eyes = false) {
    const g = h.g, root = rig.root, melee = w.cls === "melee", two = !!w.two, M = g.matrixWorld, F = fit(rig, h.id, h.w), now = performance.now(), dt = o.dt || clamp((now - (h.at || now)) / 1000, 0, 0.1); h.at = now; clock = now; g.getWorldQuaternion(q2);
    if (!melee) moving(h, w, o, dt); else R.hand = R.d = R.rack = R.fore = 0;
    // правая
    T.copy(F.wr).applyMatrix4(M); eyes ? pole.set(0.42, -1, 0.25) : pole.set(0.75, -0.75, 0.35); pole.transformDirection(root.matrixWorld); reach(rig, 1, T, pole, q1.copy(q2).multiply(F.qr));
    if (melee) grip(rig, 1, 1, "bar"); else { h.trig = clamp((h.trig || 0) + ((k > 0.3 || (h.an?.t ?? 9) < 0.7) && !(o.rel > 0) ? dt : -dt) * 9, 0, 1); gripMix(rig, 1, "guard", "gun", h.trig); }
    if (!F.wl || !(two || eyes || k > 0.02 || R.hand > 0)) return;
    // левая: на оружии, у магазина, у рукоятки затвора
    eyes ? pole.set(-0.5, -1, 0.2) : pole.set(-0.7, -0.8, 0.3); pole.transformDirection(root.matrixWorld); T2.copy(F.wl); T2.z += R.fore; q3.copy(F.ql);
    if (R.hand > 0) { a1.copy(F.wm).addScaledVector(F.dn, R.d); if (R.d > 0.12) a1.x -= (R.d - 0.12) * 0.3; if (R.belt > 0) { a1.x -= R.belt * 0.12; a1.y -= R.belt * 0.32; a1.z += R.belt * 0.04; } T2.lerp(a1, R.hand); q3.slerp(F.qm, R.hand); }
    if (R.rack > 0) { a1.copy(F.wk); a1.z += Math.max(0, h.w.parts.bolt ? h.w.parts.bolt.position.z - h.w.parts.bolt.userData.at[2] : 0); T2.lerp(a1, R.rack); q3.slerp(F.qk, R.rack); }
    T.copy(T2).applyMatrix4(M); q1.copy(q2).multiply(q3);
    // пистолет держат одной, на прицеле подхватывают второй: рука подходит, а не прыгает
    const on = two || eyes || melee ? 1 : Math.max(st(0.08, 0.7, k), R.hand); if (on < 1) { rig.hands[0].updateWorldMatrix(true, false); a1.setFromMatrixPosition(rig.hands[0].matrixWorld); T.lerp(a1, 1 - on); rig.hands[0].getWorldQuaternion(q3); q1.slerp(q3, 1 - on); }
    reach(rig, -1, T, pole, q1); if (R.hand > 0 || R.rack > 0) gripMix(rig, -1, F.pl, F.pm, Math.max(R.hand, R.rack)); else grip(rig, -1, on, F.pl);
  }
  // на прицеле от первого лица плечи опускаются: руки идут снизу, а не застят мушку
  function sink(rig, d) { const c = rig.chest, u = c.userData; u.y0 ??= c.position.y; c.position.y = u.y0 - d; }
  // от первого лица оружие живёт в осях взгляда: у бедра справа внизу, при прицеле мушка по центру кадра. Чуть отстаёт от поворота головы
  const fv = { M: new THREE.Matrix4(), L: new THREE.Matrix4(), p: new V3(), q: new Quat(), s: new V3(), yaw: 0, pit: 0, lx: 0, ly: 0, one: new V3(1, 1, 1), sh: new V3(), wall: 0 };
  const SW = { // удар: замах, удар, возврат — место и наклон в осях взгляда
    one: [[0.21, -0.21, -0.42, 0.92, -0.30, -0.18], [0.27, 0.05, -0.27, 1.75, -0.65, -0.2], [-0.12, -0.16, -0.47, 0.02, 0.75, 0.55]],
    two: [[0.16, -0.27, -0.40, 1.02, -0.62, -0.42], [0.24, 0.02, -0.28, 1.8, -0.85, -0.2], [-0.10, -0.18, -0.42, 0.10, 0.85, 0.6]] };
  // o.wall: сколько метров до стены перед глазами
  function holdFirst(rig, h, o) {
    if (!h.id) return; const w = WEAPONS[h.id] || FISTS, root = rig.root, melee = w.cls === "melee", two = !!w.two, k = o.aim * o.aim * (3 - 2 * o.aim), mix = (a, b) => a + (b - a) * k; sink(rig, melee ? 0 : k * (two ? 0.05 : 0.10)); const dt = Math.min(0.05, o.dt || 0.016);
    const dy = Math.atan2(Math.sin(look.yaw - fv.yaw), Math.cos(look.yaw - fv.yaw)), dp = look.pitch - fv.pit; fv.yaw = look.yaw; fv.pit = look.pitch; const e = Math.min(1, dt * 11); fv.lx += (clamp(dy / dt, -5, 5) * 0.012 - fv.lx) * e; fv.ly += (clamp(dp / dt, -5, 5) * 0.010 - fv.ly) * e;
    const am = (o.mv ? (o.run ? 1 : 0.42) : 0.09) * (1 - k * 0.82), ph = o.mv ? o.ph : performance.now() / 900, bx = Math.sin(ph) * 0.017 * am, by = -Math.abs(Math.cos(ph)) * 0.020 * am, cam = o.cam.matrixWorld;
    // двуручное держат вполоборота: левое плечо вперёд, иначе до цевья не достать
    if (two && !melee) { rig.chest.rotation.y -= 0.38; rig.clav[1].rotation.y += 0.12; rig.clav[0].rotation.y -= 0.42; } else { rig.clav[1].rotation.y += 0.34; rig.clav[0].rotation.y -= two || !melee || h.id === "fists" ? 0.34 : 0.1; } root.updateWorldMatrix(true, true);
    if (h.id === "fists") {
      const t = Math.sin((o.sw || 0) * Math.PI), rgt = h.side ? 1 : -1;
      for (const sd of [-1, 1]) {
        const hit = sd === rgt ? t : 0, back = sd === rgt ? 0 : t; T.set(sd * (0.155 - hit * 0.125) + bx + fv.lx, -0.185 + by * 1.5 + hit * 0.115 + fv.ly - back * 0.03, -0.33 - hit * 0.24 + back * 0.05).applyMatrix4(cam);
        pole.set(sd * (0.8 - hit * 0.3), -0.75, 0.25).transformDirection(cam); e1.set(0.55 - hit * 0.5, sd * (0.42 - hit * 0.35), sd * (0.25 + hit * 0.9)); q1.setFromEuler(e1).multiply(HAND); reach(rig, sd, T, pole, q2.setFromRotationMatrix(cam).multiply(q1)); grip(rig, sd, 1, "fist");
      }
      return;
    }
    let x, y, z, p, ya, ro = 0; const sight = h.w.sight || 0.08;
    if (melee) {
      const [Cc, A, B] = two ? SW.two : SW.one, s = o.sw || 0; let F = Cc, Q = Cc, u = 0;
      if (s > 0) [F, Q, u] = s < 0.3 ? [Cc, A, s / 0.3] : s < 0.62 ? [A, B, Math.min(1, (s - 0.3) / 0.2)] : [B, Cc, (s - 0.62) / 0.38]; const uu = u * u * (3 - 2 * u); [x, y, z, p, ya, ro] = F.map((v, i) => v + (Q[i] - v) * uu);
    } else if (two) { x = mix(0.115, 0); y = mix(-0.195, -sight); z = mix(-0.33, -(h.w.eye || 24) * cm); p = mix(o.run ? -0.35 : 0.035, 0); ya = mix(o.run ? 0.75 : 0.075, 0); ro = mix(o.run ? 0.25 : 0, 0); }
    else { x = mix(0.085, 0); y = mix(-0.170, -sight); z = mix(-0.43, -0.46); p = mix(o.run ? 0.55 : 0.045, 0); ya = mix(o.run ? 0.3 : 0.07, 0); }
    x += bx + fv.lx; y += by + fv.ly; p += (o.kick || 0) * 0.085 * (two ? 0.55 : 1) + fv.ly * 1.4; ya -= fv.lx * 1.6; z += (o.kick || 0) * 0.030; ro += bx * 1.5;
    // перезарядка: ствол вверх, окно магазина к левой руке
    const rl = o.rel > 0 ? st(0, 0.12, o.rel) * (1 - st(0.86, 1, o.rel)) : 0; p += rl * (two ? 0.26 : 0.34); ya += rl * 0.20; ro -= rl * 0.42; y += rl * (two ? 0.03 : 0.045); x -= rl * 0.02; if (rl && h.w.load) { ro -= rl * 0.5; y += rl * 0.04; } if (rl && two && h.w.mag0?.[1] < -8) { y += rl * 0.075; p += rl * 0.1; }
    // у стены ствол уходит вверх и к плечу, а не сквозь неё
    const need = -z + Math.abs(h.w.muzzle?.[2] || 0.2) + 0.05, near = melee ? 0 : clamp((need - (o.wall ?? 9)) / 0.45, 0, 1); fv.wall += (near - fv.wall) * Math.min(1, dt * 12); if (fv.wall > 0.002) { p += fv.wall * 0.95; y -= fv.wall * 0.035; z += fv.wall * 0.09; x += fv.wall * 0.02; }
    // дальше длины руки оружие не улетает: подтягиваем к плечу
    fv.p.set(x, y, z); T.copy(fit(rig, h.id, h.w).wr).add(fv.p).applyMatrix4(cam); fv.sh.setFromMatrixPosition(rig.arms[1].matrixWorld); const L = (rig.len[0] + rig.len[1]) * 0.975, D = T.distanceTo(fv.sh); if (D > L) fv.p.addScaledVector(fv.s.copy(fv.sh).sub(T).normalize().transformDirection(o.cam.matrixWorldInverse), D - L);
    const g = h.g; if (g.parent !== root) root.add(g); e1.set(p, ya, ro, "YXZ"); fv.M.copy(root.matrixWorld).invert().multiply(cam).multiply(fv.L.compose(fv.p, q1.setFromEuler(e1), fv.one)); e1.order = "XYZ"; fv.M.decompose(g.position, g.quaternion, fv.s); g.scale.setScalar(1); g.updateWorldMatrix(true, false);
    wield(rig, h, w, k, o, true);
  }
  // руки вверх
  function handsUp(rig, shakeK = 1) {
    rig.root.updateWorldMatrix(true, false); const M = rig.root.matrixWorld, t = performance.now() / 90;
    for (const s of [-1, 1]) {
      T.set(s * 0.3, 1.78 + Math.sin(t + s) * 0.008 * shakeK, -0.1).applyMatrix4(M); pole.set(s * 0.9, -0.3, -0.2).transformDirection(M);
      e1.set(Math.PI, s > 0 ? -0.5 : 0.5, 0); reach(rig, s, T, pole, q2.setFromRotationMatrix(M).multiply(q1.setFromEuler(e1))); grip(rig, s, 0);
    }
  }
  return { setHold, holdPose, holdFirst, handsUp, sink };
}
