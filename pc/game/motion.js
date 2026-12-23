// Движения людей: записи с живых актёров (100STYLE, CMU), переложенные на кости игры (pc/tools/people/build_anim.py).
// Клип — повороты 19 костей и смещение таза. У ходьбы и бега фаза считается по пройденному пути, поэтому ноги не скользят.
const [META, BIN] = await Promise.all([fetch("/assets/people/anim.json").then((r) => r.json()), fetch("/assets/people/anim.bin").then((r) => r.arrayBuffer())]);
export const JOINTS = META.joints, CLIPS = META.clips;
const NJ = JOINTS.length;
for (const c of Object.values(CLIPS)) { c.q = new Int16Array(BIN, c.o, c.n * NJ * 4); c.p = new Int16Array(BIN, c.o + c.n * NJ * 8, c.n * 3); }

const out = new Float32Array(NJ * 4), off = new Float32Array(3); let sum = 0;
const begin = () => { out.fill(0); off.fill(0); sum = 0; };
// добавить клип с весом w; t — доля клипа 0..1
function add(c, t, w, lift, amp = 1) {
  if (w < 0.002) return; const f = (t - Math.floor(t)) * c.n, i = Math.floor(f) % c.n, j = (i + 1) % c.n, k = f - Math.floor(f), a = i * NJ * 4, b = j * NJ * 4, q = c.q;
  for (let n = 0; n < NJ; n++) {
    const x = a + n * 4, y = b + n * 4, z = n * 4; let x0 = q[x], x1 = q[x + 1], x2 = q[x + 2], x3 = q[x + 3]; const s0 = x0 * q[y] + x1 * q[y + 1] + x2 * q[y + 2] + x3 * q[y + 3] < 0 ? -k : k; x0 = x0 * (1 - k) + q[y] * s0; x1 = x1 * (1 - k) + q[y + 1] * s0; x2 = x2 * (1 - k) + q[y + 2] * s0; x3 = x3 * (1 - k) + q[y + 3] * s0;
    const s = out[z] * x0 + out[z + 1] * x1 + out[z + 2] * x2 + out[z + 3] * x3 < 0 ? -w / 32000 : w / 32000; out[z] += x0 * s; out[z + 1] += x1 * s; out[z + 2] += x2 * s; out[z + 3] += x3 * s;
  }
  for (let n = 0; n < 3; n++) off[n] += (c.p[i * 3 + n] * (1 - k) + c.p[j * 3 + n] * k) / 32000 * w; off[1] += lift ? (lift[i] * (1 - k) + lift[j] * k) * w : 0; sum += w;
}

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WALK_M = ["walkFast", "walkFast", "walk", "walkPocket", "walkHeavy", "walkSwing", "walkProud", "walkFast", "walkPhone", "walkLook"], WALK_F = ["walkHips", "walkFast", "walk", "walkHips", "walk", "walkPhone", "walkStrut", "walkPocket"];
const IDLE_M = ["idle", "idlePocket", "idleFold", "idlePhone", "idleHeavy", "idleProud", "smoke", "idleLook"], IDLE_F = ["idle", "idleHips", "idleFold", "idlePhone", "idlePocket", "idleLook"];

export function createMotion(THREE, SKEL, NAMES) {
  const BI = Object.fromEntries(NAMES.map((n, i) => [n, i])), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), v = new THREE.Vector3(), IDX = JOINTS.map((n) => BI[n]), id = new THREE.Quaternion();
  // поправка по высоте: нижняя точка подошвы каждого кадра должна стоять на земле
  const LIFT = {};
  function lifts(sx) {
    const J = SKEL[sx].J, leg = J[0][1], L = {}, G = {}, P = {}; const FKL = ["hips", "legL", "shinL", "footL", "legR", "shinR", "footR"];
    for (const [n, c] of Object.entries(CLIPS)) {
      const a = new Float32Array(c.n);
      for (let i = 0; i < c.n; i++) {
        let low = 9;
        for (const b of FKL) { const k = JOINTS.indexOf(b) * 4 + i * NJ * 4, p = b === "hips" ? null : b.startsWith("leg") ? "hips" : (b.startsWith("shin") ? "leg" : "shin") + b.slice(-1); qA.set(c.q[k], c.q[k + 1], c.q[k + 2], c.q[k + 3]).normalize(); const g = (G[b] ||= new THREE.Quaternion()), o = (P[b] ||= new THREE.Vector3()), A = J[BI[b]]; if (!p) { g.copy(qA); o.set(0, A[1] + c.p[i * 3 + 1] / 32000 * leg, 0); } else { const B = J[BI[p]]; v.set(A[0] - B[0], A[1] - B[1], A[2] - B[2]).applyQuaternion(G[p]); o.copy(P[p]).add(v); g.copy(G[p]).multiply(qA); } }
        for (const s of "LR") { const A = J[BI["foot" + s]], T = J[BI["toe" + s]]; for (const [dx, dy, dz] of [[0, -A[1], 0.05], [T[0] - A[0], -A[1], T[2] - A[2]], [T[0] - A[0], -A[1], (T[2] - A[2]) * 1.45]]) low = Math.min(low, v.set(dx, dy, dz).applyQuaternion(G["foot" + s]).add(P["foot" + s]).y); }
        a[i] = -low;
      }
      const run = /jog|sprint|run/.test(n); if (run) { const b = [...a].sort((x, y) => x - y)[Math.floor(c.n * 0.93)]; a.fill(b); } else { const b = a.slice(); for (let i = 0; i < c.n; i++) { let s = 0; for (let k = -2; k <= 2; k++) s += b[(i + k + c.n) % c.n]; a[i] = s / 5; } }
      for (let i = 0; i < c.n; i++) a[i] /= leg; L[n] = a;
    }
    return L;
  }
  const liftOf = (sx) => (LIFT[sx] ||= lifts(sx));

  function setup(h) {
    const o = h.look, f = h.female, r = h.rnd >>> 3; let w = (f ? WALK_F : WALK_M)[r % (f ? WALK_F : WALK_M).length], i = (f ? IDLE_F : IDLE_M)[(r >>> 5) % (f ? IDLE_F : IDLE_M).length];
    if (o.hero) { w = "walkFast"; i = "idle"; } else if (o.cop) { w = r % 3 ? "walkFast" : "walkProud"; i = r % 2 ? "idleProud" : "idleCop"; } else if (o.old) { w = "walkSad"; i = "idleOld"; }
    return { sx: f ? "f" : "m", walk: w, idle: i, ph: (r % 97) / 97, it: (r % 31) / 3, sp: 0, x: null, z: 0, t: 0, act: null, actK: 0, leg: SKEL[f ? "f" : "m"].J[0][1] };
  }
  // поставить человека в кадр: gait 0 стоит, иначе идёт; скорость берём из настоящего перемещения
  function pose(h, gait) {
    const a = (h.an ||= setup(h)), now = performance.now(), dt = a.t ? Math.min(0.1, Math.max(0.001, (now - a.t) / 1000)) : 0.016, R = h.root.position; a.t = now; let d = 0; if (a.x !== null) { d = Math.hypot(R.x - a.x, R.z - a.z); if (d > 2.5) d = 0; } a.x = R.x; a.z = R.z;
    const want = gait < 0.02 ? 0 : h.speed ?? Math.min(9, d / dt); a.sp += (want - a.sp) * Math.min(1, dt * (want < a.sp ? 9 : 7)); const s = a.sp, L = liftOf(a.sx);
    const wk = CLIPS[a.walk], jg = CLIPS.jog, sp = CLIPS.sprint, run = sm(1.9, 3.1, s), fast = sm(3.4, 5.2, s), still = 1 - sm(0.04, 0.4, s);
    const natural = ((wk.stride * (1 - run) + jg.stride * run) * (1 - fast) + sp.stride * fast) * a.leg, amp = Math.max(1, Math.min(1.42, s / (natural * 1.55))), stride = natural * amp * (run > 0.5 ? 1 : Math.max(0.72, Math.min(1.25, 0.6 + s * 0.33)));
    if (s > 0.02) a.ph += (h.speed != null ? s * dt : Math.max(d, s * dt * 0.5)) / Math.max(0.3, stride); a.it += dt; begin();
    const id = CLIPS[a.act || a.idle]; if (still > 0) add(id, a.it / id.sec, still, L[a.act || a.idle]);
    if (still < 1) { const m = 1 - still; add(wk, a.ph / wk.cyc, m * (1 - run), L[a.walk]); add(jg, a.ph / jg.cyc, m * run * (1 - fast), L.jog); add(sp, a.ph / sp.cyc, m * fast, L.sprint); }
    apply(h, a, 1 + (amp - 1) * run);
  }
  function apply(h, a, amp) {
    const B = h.bones; for (let n = 0; n < NJ; n++) { const k = n * 4; qA.set(out[k], out[k + 1], out[k + 2], out[k + 3]).normalize(); const nm = JOINTS[n]; if (amp > 1.01 && (nm.startsWith("leg") || nm.startsWith("arm"))) { qB.copy(qA); qA.copy(id).slerp(qB, 1 + (amp - 1) * (nm[0] === "l" ? 1 : 0.6)); } B[IDX[n]].quaternion.copy(qA); }
    const o = h.base, l = a.leg / Math.max(0.5, sum); h.hips.position.set(o.x + off[0] * l, o.y + off[1] * l, o.z + off[2] * l); h.inner.position.set(0, 0, 0); h.inner.rotation.set(0, 0, 0);
    for (const s of [0, 1]) { const q = s ? 1 : -1; h.fingers[s][0].rotation.set(0, 0, -q * 0.22); h.fingers[s][1].rotation.set(0, 0, -q * 0.3); }
  }
  // одно движение целиком, по времени
  function clip(h, name, t, k = 1) { const a = (h.an ||= setup(h)), c = CLIPS[name]; if (!c) return; if (k >= 0.999) { begin(); add(c, t, 1, liftOf(a.sx)[name]); apply(h, a, 1); } }
  return { pose, clip, setup, liftOf, CLIPS, JOINTS };
}
