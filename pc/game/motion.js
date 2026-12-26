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

// ───────── сидя ─────────
// Тело, голова и занятая рука остаются от записей стоя, ноги согнуты под сиденье, свободная кисть лежит на бедре
const SEAT = { m: 0.555, f: 0.53 }; // высота тазобедренного сустава над землёй, когда сидишь на лавке 45 см
function makeSeated(THREE, J, BI) {
  const Q = () => new THREE.Quaternion(), V = (a) => new THREE.Vector3(...a), X = new THREE.Vector3(1, 0, 0), jo = (n) => JOINTS.indexOf(n) * 4, rx = (a) => Q().setFromAxisAngle(X, a), m4 = new THREE.Matrix4(), at = (n) => V(J[BI[n]]), LEAN = 0.17;
  const basis = (x, y) => { const X1 = x.clone().normalize(), Y1 = y.clone().normalize(), Z1 = new THREE.Vector3().crossVectors(X1, Y1).normalize(); X1.crossVectors(Y1, Z1); return Q().setFromRotationMatrix(m4.makeBasis(X1, Y1, Z1)); };
  for (const [n, from] of Object.entries({ sit: "idle", sitPhone: "idlePhone", sitTalk: "argue", sitLaugh: "laugh", sitFold: "idleFold", sitSmoke: "smoke", sitEat: "eat" })) {
    const b = CLIPS[from]; if (!b || CLIPS[n]) continue; const q = b.q.slice(), get = (f, j) => { const k = f * NJ * 4 + jo(j); return Q().set(b.q[k], b.q[k + 1], b.q[k + 2], b.q[k + 3]).normalize(); }, set = (f, j, v) => { const k = f * NJ * 4 + jo(j); q[k] = v.x * 32000; q[k + 1] = v.y * 32000; q[k + 2] = v.z * 32000; q[k + 3] = v.w * 32000; };
    for (let f = 0; f < b.n; f++) {
      const w = (f / b.n) * Math.PI * 2, hips = rx(LEAN + Math.sin(w) * 0.008), chest = hips.clone().multiply(rx(-0.09)).multiply(rx(-0.05)); set(f, "hips", hips); set(f, "spine", rx(-0.09)); set(f, "chest", rx(-0.05)); set(f, "neck", get(f, "neck")); set(f, "head", get(f, "head"));
      for (const s of [-1, 1]) {
        const S = s < 0 ? "L" : "R", th = Q().setFromEuler(new THREE.Euler(1.47, -s * 0.13, 0, "YXZ")), sh = Q().setFromEuler(new THREE.Euler(0.12, -s * 0.05, 0, "YXZ")); set(f, "leg" + S, hips.clone().invert().multiply(th)); set(f, "shin" + S, th.clone().invert().multiply(sh)); set(f, "foot" + S, sh.clone().invert().multiply(Q().setFromEuler(new THREE.Euler(0, -s * 0.16, 0, "YXZ")))); set(f, "toe" + S, Q());
        // рука: где была кисть в записи; если висела вдоль тела, кладём её на бедро
        const H0 = at("hips"), sp = at("spine").sub(H0), ch = at("chest").sub(at("spine")), P = H0.clone().add(sp.applyQuaternion(hips)).add(ch.applyQuaternion(hips.clone().multiply(rx(-0.09)))), sho = P.clone().add(at("arm" + S).sub(at("chest")).applyQuaternion(chest)), l1 = at("fore" + S).distanceTo(at("arm" + S)), l2 = at("hand" + S).distanceTo(at("fore" + S));
        const A = chest.clone().multiply(get(f, "arm" + S)), F = A.clone().multiply(get(f, "fore" + S)), hn = sho.clone().add(new THREE.Vector3(0, -l1, 0).applyQuaternion(A)).add(new THREE.Vector3(0, -l2, 0).applyQuaternion(F)), busy = sm(0.02, 0.2, hn.y - H0.y);
        const T = new THREE.Vector3(s * 0.135, H0.y + 0.085, -0.235), d = T.clone().sub(sho), D = Math.min(l1 + l2 - 0.005, d.length()); d.normalize(); const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), pole = new THREE.Vector3(s * 0.75, -0.35, 0.55); pole.addScaledVector(d, -pole.dot(d)).normalize(); const E = sho.clone().addScaledVector(d, l1 * ca).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - ca * ca))), u = E.clone().sub(sho).normalize(), v = sho.clone().addScaledVector(d, D).sub(E).normalize(), hx = new THREE.Vector3().crossVectors(u, v).normalize();
        const a1 = basis(hx, u.clone().negate()), f1 = basis(hx, v.clone().negate()), pal = basis(new THREE.Vector3(-s * 0.12, s * 1, 0), new THREE.Vector3(s * 0.18, 0.12, 1)), tw = f1.clone().slerp(pal, 0.5), ax = v.clone().negate(), f2 = basis(new THREE.Vector3(1, 0, 0).applyQuaternion(tw).addScaledVector(ax, -new THREE.Vector3(1, 0, 0).applyQuaternion(tw).dot(ax)), ax);
        const a2 = a1.slerp(A, busy), f3 = f2.slerp(F, busy), h3 = pal.slerp(F.clone().multiply(get(f, "hand" + S)), busy); set(f, "arm" + S, chest.clone().invert().multiply(a2)); set(f, "fore" + S, a2.clone().invert().multiply(f3)); set(f, "hand" + S, f3.clone().invert().multiply(h3));
      }
    }
    CLIPS[n] = { ...b, q, p: new Int16Array(b.n * 3), sit: 1, stride: 0 };
  }
}

// ───────── на коньках ─────────
// Записей катания нет, поэтому шаг собран по точкам: скользим на согнутой ноге, другой толкаемся вбок и назад, корпус ложится на опорную.
// loop: гладкая замкнутая кривая по точкам [доля шага, значение]
const loop = (K) => (u) => { u -= Math.floor(u); const n = K.length; let i = n - 1; while (i >= 0 && K[i][0] > u) i--; const at = (k) => { const w = Math.floor(k / n); return [K[k - w * n][0] + w, K[k - w * n][1]]; }, a = at(i), b = at(i + 1), p = at(i - 1), q = at(i + 2), h = b[0] - a[0], t = (u - a[0]) / h, m0 = ((b[1] - p[1]) / (b[0] - p[0])) * h, m1 = ((q[1] - a[1]) / (q[0] - a[0])) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * m1; };
function makeSkate(THREE, J, BI) {
  const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ")), V = (a) => new THREE.Vector3(...a), m4 = new THREE.Matrix4(), jo = (n) => JOINTS.indexOf(n) * 4, TAU = Math.PI * 2;
  const frame = (hx, up) => { const Y = up.clone().normalize(), X = hx.clone().addScaledVector(Y, -hx.dot(Y)).normalize(), Z = new THREE.Vector3().crossVectors(X, Y); return new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, Z)); };
  // стопа относительно таза: вбок от середины, назад, вверх; разворот носка и подъём пятки
  const X = loop([[0, 0.065], [0.2, 0.075], [0.36, 0.17], [0.52, 0.355], [0.62, 0.335], [0.8, 0.15], [0.93, 0.07]]), Z = loop([[0, -0.045], [0.2, -0.01], [0.36, 0.07], [0.52, 0.225], [0.64, 0.32], [0.8, 0.22], [0.93, 0.0]]), Y = loop([[0, 0], [0.2, 0], [0.36, 0], [0.5, 0.004], [0.6, 0.085], [0.74, 0.135], [0.88, 0.07], [0.96, 0.012]]);
  const YAW = loop([[0, 0.10], [0.25, 0.14], [0.5, 0.52], [0.68, 0.30], [0.88, 0.10]]), HEEL = loop([[0, 0], [0.34, 0], [0.5, 0.16], [0.64, 0.62], [0.8, 0.42], [0.95, 0.04]]);
  for (const [name, o] of Object.entries({ skate: { k: 1, lean: 0.20, low: 0.905, arm: 1, out: 0.16, elbow: 0.55, sec: 1.5, stride: 4.6 }, skateNew: { k: 0.42, lean: 0.10, low: 0.955, arm: 0.22, out: 0.78, elbow: 0.42, sec: 1.7, stride: 2.2 } })) {
    const N = 48, q = new Int16Array(N * NJ * 4), p = new Int16Array(N * 3), leg = J[0][1], set = (f, j, v) => { const k = f * NJ * 4 + jo(j); q[k] = v.x * 32000; q[k + 1] = v.y * 32000; q[k + 2] = v.z * 32000; q[k + 3] = v.w * 32000; };
    for (let i = 0; i < N; i++) for (let j = 0; j < NJ; j++) q[(i * NJ + j) * 4 + 3] = 32000;
    for (let f = 0; f < N; f++) {
      const u = f / N, sw = Math.sin(TAU * (u + 0.04)), bob = Math.cos(TAU * 2 * (u + 0.02)), dx = -0.062 * o.k * sw, hips = E(-o.lean + 0.02 * bob * o.k, -0.10 * o.k * Math.cos(TAU * u), 0.075 * o.k * sw), L = [];
      p[f * 3] = (dx / leg) * 32000; set(f, "hips", hips);
      const sp = E(-0.10 - o.lean * 0.4, 0.09 * o.k * Math.cos(TAU * u), -0.03 * o.k * sw), ch = E(-0.05, 0.13 * o.k * Math.cos(TAU * u), -0.02 * o.k * sw); set(f, "spine", sp); set(f, "chest", ch);
      const up = hips.clone().multiply(sp).multiply(ch), look = E(-0.05, 0, 0); set(f, "neck", up.clone().invert().slerp(new THREE.Quaternion(), 0.45)); set(f, "head", up.clone().multiply(up.clone().invert().slerp(new THREE.Quaternion(), 0.45)).invert().multiply(look));
      for (const s of [-1, 1]) {
        const S = s < 0 ? "L" : "R", v = s < 0 ? u : u + 0.5, H = V(J[BI["leg" + S]]), kn = V(J[BI["shin" + S]]), an = V(J[BI["foot" + S]]), l1 = H.distanceTo(kn), l2 = kn.distanceTo(an), hj = H.clone().sub(V(J[0])).applyQuaternion(hips); hj.x += dx;
        const h = (l1 + l2) * (o.low + 0.012 * bob * o.k), T = new THREE.Vector3(s * (0.065 + (X(v) - 0.065) * o.k + (1 - o.k) * 0.05), -h + Y(v) * (0.35 + 0.65 * o.k), Z(v) * o.k - 0.02), d = T.clone().sub(new THREE.Vector3(hj.x, 0, hj.z)), D = Math.min((l1 + l2) * 0.992, d.length()); d.normalize();
        const yaw = -s * (0.08 + YAW(v) * o.k), pole = new THREE.Vector3(Math.sin(-yaw) * 0.9, 0.12, -Math.cos(yaw)); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), K = d.clone().multiplyScalar(l1 * ca).addScaledVector(pole, l1 * Math.sqrt(Math.max(0, 1 - ca * ca))), A = d.clone().multiplyScalar(D), hx = new THREE.Vector3().crossVectors(d, pole);
        const th = frame(hx, K.clone().negate()), sh = frame(hx, K.clone().sub(A)), ft = E(-HEEL(v) * o.k, yaw, -s * 0.10 * o.k * Math.max(0, X(v) - 0.1) * 6); set(f, "leg" + S, hips.clone().invert().multiply(th)); set(f, "shin" + S, th.clone().invert().multiply(sh)); set(f, "foot" + S, sh.clone().invert().multiply(ft));
        const w = Math.sin(TAU * (v - 0.29)); set(f, "arm" + S, E(0.24 + o.lean + 0.52 * o.arm * w, -s * 0.18 * w * o.arm, s * (o.out + 0.05 * Math.sin(TAU * u * 2) * (1 - o.k)))); set(f, "fore" + S, E(o.elbow + 0.22 * o.arm * w, 0, -s * 0.12 * o.arm)); set(f, "hand" + S, E(0.1, 0, 0));
      }
    }
    CLIPS[name] = { n: N, sec: o.sec, cyc: 1, stride: o.stride, q, p, up: 0.073 };
  }
}

export function createMotion(THREE, SKEL, NAMES) {
  makeSeated(THREE, SKEL.m.J, Object.fromEntries(NAMES.map((n, i) => [n, i]))); makeSkate(THREE, SKEL.m.J, Object.fromEntries(NAMES.map((n, i) => [n, i])));
  const BI = Object.fromEntries(NAMES.map((n, i) => [n, i])), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), v = new THREE.Vector3(), IDX = JOINTS.map((n) => BI[n]), id = new THREE.Quaternion();
  // поправка по высоте: нижняя точка подошвы каждого кадра должна стоять на земле
  const LIFT = {};
  function lifts(sx) {
    const J = SKEL[sx].J, leg = J[0][1], L = {}, G = {}, P = {}; const FKL = ["hips", "legL", "shinL", "footL", "legR", "shinR", "footR"];
    for (const [n, c] of Object.entries(CLIPS)) {
      const a = new Float32Array(c.n); if (c.kind === "rise") { L[n] = a; continue; } const air = c.kind === "jump" ? [Math.floor(c.a * c.n), Math.min(c.n - 1, Math.ceil(c.b * c.n))] : null; if (c.sit) { L[n] = a.fill(SEAT[sx] / leg - 1); continue; }
      for (let i = 0; i < c.n; i++) {
        let low = 9;
        for (const b of FKL) { const k = JOINTS.indexOf(b) * 4 + i * NJ * 4, p = b === "hips" ? null : b.startsWith("leg") ? "hips" : (b.startsWith("shin") ? "leg" : "shin") + b.slice(-1); qA.set(c.q[k], c.q[k + 1], c.q[k + 2], c.q[k + 3]).normalize(); const g = (G[b] ||= new THREE.Quaternion()), o = (P[b] ||= new THREE.Vector3()), A = J[BI[b]]; if (!p) { g.copy(qA); o.set(0, A[1] + c.p[i * 3 + 1] / 32000 * leg, 0); } else { const B = J[BI[p]]; v.set(A[0] - B[0], A[1] - B[1], A[2] - B[2]).applyQuaternion(G[p]); o.copy(P[p]).add(v); g.copy(G[p]).multiply(qA); } }
        for (const s of "LR") { const A = J[BI["foot" + s]], T = J[BI["toe" + s]]; for (const [dx, dy, dz] of [[0, -A[1], 0.05], [T[0] - A[0], -A[1], T[2] - A[2]], [T[0] - A[0], -A[1], (T[2] - A[2]) * 1.45]]) low = Math.min(low, v.set(dx, dy, dz).applyQuaternion(G["foot" + s]).add(P["foot" + s]).y); }
        a[i] = -low;
      }
      const run = /jog|sprint|run/.test(n); if (air) { for (let i = air[0] + 1; i < air[1]; i++) a[i] = a[air[0]] + ((a[air[1]] - a[air[0]]) * (i - air[0])) / (air[1] - air[0]); } else if (run) { const b = [...a].sort((x, y) => x - y)[Math.floor(c.n * 0.93)]; a.fill(b); } else { const b = a.slice(); for (let i = 0; i < c.n; i++) { let s = 0; for (let k = -2; k <= 2; k++) s += b[(i + k + c.n) % c.n]; a[i] = s / 5; } }
      for (let i = 0; i < c.n; i++) a[i] = (a[i] + (c.up || 0)) / leg; L[n] = a; // up: на коньках человек выше на лезвие
    }
    return L;
  }
  const liftOf = (sx) => (LIFT[sx] ||= lifts(sx));
  // Осанка. В записях позвоночник и шея в покое вертикальны, а у нашего тела они уже наклонены, как у живого человека. Раньше наклон
  // складывался дважды: голова торчала вперёд, спина горбилась. Здесь каждая кость доворачивается ровно на свой наклон, а голова и руки остаются как в записи
  const HOWMUCH = { spine: 0.2, chest: 0.3, neck: 0.95 }, LOOK = 0.1;
  const FIX = {}, UP = new THREE.Vector3(0, 1, 0), NEXT = { spine: "chest", chest: "neck", neck: "head" }, PARENT = { spine: null, chest: "spine", neck: "chest", head: "neck", armL: "chest", armR: "chest" };
  function fixOf(sx) {
    if (FIX[sx]) return FIX[sx]; const J = SKEL[sx].J, A = {}; for (const [n, c] of Object.entries(NEXT)) A[n] = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...J[BI[c]].map((x, i) => x - J[BI[n]][i])).normalize(), UP), HOWMUCH[n]);
    A.head = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), LOOK); // смотрят вперёд, а не под ноги
    return (FIX[sx] = JOINTS.map((n) => (n in PARENT ? [PARENT[n] ? A[PARENT[n]].clone().invert() : null, A[n] || null] : null)));
  }
  const turn = (q, f) => { if (f) { if (f[0]) q.premultiply(f[0]); if (f[1]) q.multiply(f[1]); } return q; };

  function setup(h) {
    const o = h.look, f = h.female, r = h.rnd >>> 3; let w = (f ? WALK_F : WALK_M)[r % (f ? WALK_F : WALK_M).length], i = (f ? IDLE_F : IDLE_M)[(r >>> 5) % (f ? IDLE_F : IDLE_M).length];
    if (o.hero) { w = "walkFast"; i = "idle"; } else if (o.cop) { w = r % 3 ? "walkFast" : "walkProud"; i = r % 2 ? "idleProud" : "idleCop"; } else if (o.old) { w = "walkSad"; i = "idleOld"; }
    return { sx: f ? "f" : "m", walk: w, idle: i, ph: (r % 97) / 97, it: (r % 31) / 3, sp: 0, x: null, z: 0, t: 0, act: null, actK: 0, leg: SKEL[f ? "f" : "m"].J[0][1] };
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), qY = new THREE.Quaternion(), qP = new THREE.Quaternion(), qI = new THREE.Quaternion();
  // Ноги отдельно от взгляда (h.twist): тело смотрит за мышкой, таз и ступни повёрнуты туда, куда идём. Пятится — ноги идут назад.
  // Стоит — ступни остаются на месте, пока тело не довернётся заметно, потом переступают
  function feet(h, a, dt, dx, dz, s) {
    const yaw = h.root.rotation.y; if (a.fy === undefined || a.lost) { a.fy = yaw; a.back = a.turn = a.rest = 0; } a.lost = false;
    if (s > 0.3 && dx * dx + dz * dz > 1e-7) {
      let o = wrap(Math.atan2(-dx, -dz) - yaw); const back = Math.abs(o) > (a.back ? 1.5 : 1.8) ? 1 : 0; if (back) o = wrap(o + Math.PI); if (back !== a.back) { a.back = back; a.flip = 0; } a.fy += wrap(yaw + o - a.fy) * (1 - Math.exp(-dt * 13)); a.turn = a.rest = 0;
    } else {
      const e = wrap(yaw - a.fy); a.rest = Math.abs(e) > 0.1 ? a.rest + dt : 0; if (Math.abs(e) > 0.72 || a.rest > 0.8) a.turn = 1; if (a.turn) { a.fy += Math.sign(e) * Math.min(Math.abs(e), dt * (3.2 + Math.abs(e) * 5)); if (Math.abs(e) < 0.03) a.turn = 0; }
    }
    const tw = Math.max(-1.15, Math.min(1.15, wrap(a.fy - yaw))); a.fy = yaw + tw; a.stepK = (a.stepK || 0) + ((a.turn ? 1 : 0) - (a.stepK || 0)) * Math.min(1, dt * 9); return tw;
  }
  // таз повернуть на tw, а поясница и грудь возвращают верх обратно
  function split(h, tw) {
    if (Math.abs(tw) < 0.004) return; const B = h.bones, H = B[BI.hips].quaternion; H.premultiply(qY.setFromAxisAngle(UP, tw)); qP.copy(H);
    for (const [n, k] of [["spine", 0.45], ["chest", 0.55]]) { const q = B[BI[n]].quaternion; q.premultiply(qP).premultiply(qY.setFromAxisAngle(UP, -tw * k)).premultiply(qI.copy(qP).invert()); qP.multiply(q); }
  }
  // голова смотрит туда же, куда игрок
  function gaze(h, yaw, nod) { const B = h.bones; for (const [n, k] of [["neck", 0.4], ["head", 0.6]]) { const q = B[BI[n]].quaternion; q.premultiply(qY.setFromAxisAngle(UP, yaw * k)); q.multiply(qI.setFromAxisAngle(qX, nod * k)); } }
  const qX = new THREE.Vector3(1, 0, 0);
  // Прыжок (h.air = { on, s, run }): s — где мы в полёте, 0 отрыв, 1 касание, считает физика. После касания доигрывается приземление. Возвращает вес прыжка
  const LEGS = ["legL", "shinL", "legR", "shinR"].map((n) => JOINTS.indexOf(n) * 4), JW = { in: 24 };
  const alike = (q, i, r, j) => { let s = 0; for (const k of LEGS) { const x = i * NJ * 4 + k, y = j * NJ * 4 + k; s += Math.abs(q[x] * r[y] + q[x + 1] * r[y + 1] + q[x + 2] * r[y + 2] + q[x + 3] * r[y + 3]) / 1.024e9; } return s; };
  const SYNC = {}; // с какого шага бежать дальше, когда приземлился
  function syncOf(name) { if (SYNC[name] !== undefined) return SYNC[name]; const c = CLIPS[name], g = CLIPS.sprint; let best = -1, at = 0; for (let j = 0; j < g.n; j++) { const v = alike(c.q, c.n - 1, g.q, j); if (v > best) { best = v; at = j; } } return (SYNC[name] = at / g.n); }
  function leap(h, a, dt, s) {
    const J = h.air; if (!J || (!J.on && !a.jp)) { a.jw = 0; return 0; } const U = CLIPS.jumpUp, N = CLIPS.jumpRun; if (!U || !N) return 0;
    if (J.on) {
      if (!a.jp || a.jn !== J.n) { a.jp = 1; a.jn = J.n; a.jr = J.run; a.jl = 0; const g = CLIPS.sprint, j = Math.floor((a.ph - Math.floor(a.ph)) * g.n), i = Math.floor(N.a * N.n); a.jm = J.run > 0.2 && alike(CLIPS.jumpRunM.q, i, g.q, j) > alike(N.q, i, g.q, j) ? "jumpRunM" : "jumpRun"; }
      a.js = J.s; a.jw += (1 - a.jw) * (1 - Math.exp(-dt * JW.in));
    } else {
      if (!a.jl) { a.jT = s > 1 ? 0.34 : 0.52; if (a.jr > 0.3) a.ph = syncOf(a.jm) - (a.jT * s) / Math.max(0.3, CLIPS.sprint.stride * a.leg); a.jw = Math.max(a.jw, 0.6); a.j0 = a.jw; } a.jl += dt; const u = a.jl / a.jT; if (u >= 1) { a.jp = 0; a.jw = 0; return 0; } a.js = 1 + u; a.jw = a.j0 * (1 - sm(s > 1 ? 0.15 : 0.35, 1, u));
    }
    return a.jw;
  }
  const jumpT = (c, s) => Math.min(1 - 1.01 / c.n, s <= 1 ? c.a + (c.b - c.a) * s : c.b + (1 - c.b) * (s - 1));
  // поставить человека в кадр: gait 0 стоит, иначе идёт; скорость берём из настоящего перемещения
  function pose(h, gait) {
    if (h.skate > 0.01) return glide(h, gait);
    const a = (h.an ||= setup(h)), now = performance.now(), dt = a.t ? Math.min(0.1, Math.max(0.001, (now - a.t) / 1000)) : 0.016, R = h.root.position; a.t = now; let d = 0, mx = 0, mz = 0; if (a.x !== null) { mx = R.x - a.x; mz = R.z - a.z; d = Math.hypot(mx, mz); if (d > 2.5) { d = 0; a.lost = true; } } a.x = R.x; a.z = R.z;
    const want = gait < 0.02 ? 0 : h.speed ?? Math.min(9, d / dt); a.sp += (want - a.sp) * Math.min(1, dt * (want < a.sp ? 9 : 7)); const s = a.sp, L = liftOf(a.sx);
    const tw = h.twist ? feet(h, a, dt, mx, mz, s) : 0, wk = CLIPS[a.back ? "back" : a.walk], jg = CLIPS.jog, sp = CLIPS.sprint, run = sm(1.9, 3.1, s), fast = sm(3.4, 5.2, s) * (1 - (a.back || 0)), still = (1 - sm(0.04, 0.4, s)) * (1 - 0.5 * (a.stepK || 0));
    const natural = ((wk.stride * (1 - run) + jg.stride * run) * (1 - fast) + sp.stride * fast) * a.leg, amp = a.back ? 0.62 : Math.max(1, Math.min(1.42, s / (natural * 1.55))), stride = natural * amp * (run > 0.5 ? 1 : Math.max(0.72, Math.min(1.25, 0.6 + s * 0.33)));
    if (s > 0.02) a.ph += ((h.speed != null ? s * dt : Math.max(d, s * dt * 0.5)) / Math.max(0.3, stride)) * (a.back ? -1 : 1); if (a.stepK > 0.02 && s < 0.4) a.ph += dt * 1.7 * a.stepK; a.it += dt; begin();
    const jw = h.air ? leap(h, a, dt, s) : 0, G = 1 - jw; if (jw > 0) { add(CLIPS.jumpUp, jumpT(CLIPS.jumpUp, a.js), jw * (1 - a.jr), L.jumpUp); add(CLIPS[a.jm], jumpT(CLIPS[a.jm], a.js), jw * a.jr, L[a.jm]); }
    const id = CLIPS[a.act || a.idle]; if (still > 0) add(id, a.it / id.sec, still * G, L[a.act || a.idle]);
    if (still < 1) { const m = (1 - still) * G; add(wk, (a.back ? -a.ph : a.ph) / wk.cyc, m * (1 - run), L[a.back ? "back" : a.walk]); add(jg, a.ph / jg.cyc, m * run * (1 - fast), L.jog); add(sp, a.ph / sp.cyc, m * fast, L.sprint); }
    apply(h, a, 1 + (amp - 1) * run * G); if (tw) split(h, tw); if (h.gaze || h.nod) gaze(h, h.gaze || 0, h.nod || 0);
  }
  // герой на коньках: толкается, пока жмёшь, иначе катится, ноги почти вместе
  function glide(h, gait) {
    const a = (h.an ||= setup(h)), now = performance.now(), dt = a.t ? Math.min(0.1, Math.max(0.001, (now - a.t) / 1000)) : 0.016, c = CLIPS.skate, R = h.root.position; a.t = now; a.x = R.x; a.z = R.z; a.sp = h.iceSpeed || 0; a.it += dt; a.sk ??= 0.25; const v = a.sp;
    if (h.push) a.sk += (Math.max(0.35, Math.min(1.1, v / (c.stride * a.leg)))) * dt; else { const to = Math.round((a.sk - 0.25) * 2) / 2 + 0.25; a.sk += (to - a.sk) * Math.min(1, dt * 4); }
    begin(); const k = h.skate, m = 0.35 + 0.65 * Math.min(1, v / 2.5), L = liftOf(a.sx), id = CLIPS[a.act || a.idle]; add(c, a.sk, k * m, L.skate); if (k * m < 0.999) { add(id, a.it / id.sec, 1 - k * m, L[a.act || a.idle]); if (k > 0.5) off[1] += c.up * k / a.leg * (1 - k * m); } apply(h, a, 1); // стоит на коньках: выше на лезвие
  }
  function apply(h, a, amp) {
    const B = h.bones, F = fixOf(a.sx); for (let n = 0; n < NJ; n++) { const k = n * 4; qA.set(out[k], out[k + 1], out[k + 2], out[k + 3]).normalize(); const nm = JOINTS[n]; if ((amp > 1.01 || amp < 0.99) && (nm.startsWith("leg") || nm.startsWith("arm"))) { qB.copy(qA); qA.copy(id).slerp(qB, 1 + (amp - 1) * (nm[0] === "l" ? 1 : 0.6)); } B[IDX[n]].quaternion.copy(turn(qA, F[n])); }
    const o = h.base, l = a.leg / Math.max(0.5, sum); h.hips.position.set(o.x + off[0] * l, o.y + off[1] * l, o.z + off[2] * l); h.inner.position.set(0, 0, 0); h.inner.rotation.set(0, 0, 0);
    for (const s of [0, 1]) { const q = s ? 1 : -1; h.fingers[s][0].rotation.set(0, 0, -q * 0.3); h.fingers[s][1].rotation.set(0, 0, -q * 0.46); }
  }
  // одно движение целиком, по времени
  function clip(h, name, t, k = 1) { const a = (h.an ||= setup(h)), c = CLIPS[name]; if (!c) return; if (k >= 0.999) { begin(); add(c, t, 1, liftOf(a.sx)[name]); apply(h, a, 1); } }
  return { pose, clip, setup, liftOf, fixOf, turn, CLIPS, JOINTS };
}
