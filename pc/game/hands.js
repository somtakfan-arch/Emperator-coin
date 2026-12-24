// Пальцы: у героя у каждого свои три сустава (данные готовит tools/people/hands.py), у остальных вся ладонь на двух костях и большой палец.
// Поза — углы сгиба в градусах [основание, середина, кончик, в сторону большого] для указательного, среднего, безымянного и мизинца
// и направления трёх костей большого пальца правой руки: x −1 к ладони, y −1 к кончикам пальцев, z −1 в сторону большого.
export function createHands(THREE, FINE) {
  const V3 = THREE.Vector3, Quat = THREE.Quaternion, D = Math.PI / 180;
  const flat = (p) => Float32Array.from([...p.a.flat(), ...p.t.flat()]);
  const POSE = Object.fromEntries(Object.entries({
    open: { a: [[-6, 2, 0, 4], [-6, 2, 0, 0], [-6, 3, 1, -3], [-6, 4, 1, -7]], t: [[-0.42, -0.36, -0.83], [-0.30, -0.66, -0.69], [-0.24, -0.80, -0.55]] },
    relax: { a: [[8, 18, 9, 0], [14, 24, 12, 0], [18, 28, 14, 0], [22, 28, 14, -1]], t: [[-0.60, -0.50, -0.62], [-0.48, -0.80, -0.36], [-0.40, -0.90, -0.16]] },
    fist: { a: [[68, 88, 58, 0], [72, 90, 60, 0], [74, 90, 58, 0], [76, 86, 52, 0]], t: [[-0.70, -0.58, -0.40], [-0.59, -0.74, 0.32], [0.0, -0.37, 0.93]] },
    // кулак вокруг ручки: бита, руль мотоцикла
    bar: { a: [[50, 78, 46, 0], [54, 78, 46, 0], [58, 78, 44, 0], [64, 74, 40, 0]], t: [[-0.72, -0.58, -0.38], [-0.62, -0.77, 0.12], [0.02, -0.72, 0.69]] },
    // рукоятка оружия: указательный отдельно, большой вдоль рамки
    gun: { a: [[-2, 46, 40, 2], [4, 72, 46, 0], [8, 74, 46, 0], [14, 70, 44, 0]], t: [[-0.72, -0.68, 0.0], [-0.22, -0.97, 0.05], [0.04, -0.98, 0.16]] },
    guard: { a: [[-9, 2, 2, 5], [4, 72, 46, 0], [8, 74, 46, 0], [14, 70, 44, 0]], t: [[-0.72, -0.68, 0.0], [-0.22, -0.97, 0.05], [0.04, -0.98, 0.16]] },
    // вторая рука поверх первой на пистолете
    cup: { a: [[2, 44, 20, 0], [2, 46, 22, 0], [4, 48, 24, 0], [8, 46, 24, 0]], t: [[-0.55, -0.80, -0.24], [-0.16, -0.98, 0.05], [0.0, -0.99, 0.12]] },
    // цевьё лежит на ладони, пальцы обнимают его сбоку, большой с другой стороны
    fore: { a: [[42, 38, 24, 0], [46, 40, 26, 0], [50, 42, 26, 0], [54, 42, 26, 0]], t: [[-0.55, -0.73, -0.49], [-0.35, -0.78, -0.56], [-0.15, -0.73, -0.68]] },
    // руль машины: пальцы вокруг тонкого обода, большой лежит вдоль него
    rim: { a: [[46, 70, 44, 2], [52, 72, 46, 0], [56, 72, 46, 0], [60, 68, 42, -2]], t: [[-0.62, -0.46, -0.64], [-0.46, -0.52, -0.72], [-0.22, -0.52, -0.82]] },
    // магазин в щепоти, телефон, деньги
    pinch: { a: [[26, 34, 18, 0], [30, 36, 18, 0], [34, 38, 20, 0], [40, 38, 20, 0]], t: [[-0.86, -0.46, -0.22], [-0.70, -0.70, -0.05], [-0.42, -0.90, 0.10]] },
    // взять, нажать: указательный впереди остальных
    point: { a: [[4, 8, 6, 0], [44, 60, 34, 0], [52, 66, 36, 0], [58, 64, 34, 0]], t: [[-0.74, -0.60, -0.30], [-0.62, -0.76, 0.18], [-0.40, -0.84, 0.36]] },
  }).map(([k, p]) => [k, flat(p)]));

  const REST = {}; for (const s of "mf") REST[s] = [0, 1].map((r) => { const J = FINE[s].J.map((p) => new V3(...p)), o = r * 15, tip = 30 + r * 5, d = (a, b) => b.clone().sub(a).normalize(); return { J, o, tip, d: [d(J[o], J[o + 1]), d(J[o + 1], J[o + 2]), d(J[o + 2], J[tip])], all: d(J[o], J[tip]) }; });
  // кости пальцев: добавляются к скелету после обычных
  function bones(hand, s, r) {
    const q = REST[s][r], out = []; for (let f = 0; f < 5; f++) { let p = hand, at = new V3(); for (let i = 0; i < 3; i++) { const b = new THREE.Bone(), j = q.J[q.o + f * 3 + i]; b.name = "f" + r + f + i; b.position.copy(j).sub(at); p.add(b); p = b; at = j; out.push(b); } } return out;
  }
  // обратные матрицы: точка тела → ось кисти → сустав
  const inverse = (invHand, s, r) => REST[s][r].J.slice(r * 15, r * 15 + 15).map((j) => new THREE.Matrix4().makeTranslation(-j.x, -j.y, -j.z).multiply(invHand));

  const t = new V3(), u = new V3(), q0 = new Quat(), q1 = new Quat(), q2 = new Quat(), goal = new Float32Array(25), ID = new Quat();
  function put(h, r, P) {
    const s = r ? 1 : -1, F = h.fingers[r], R = REST[h.female ? "f" : "m"][r], B = h.fine?.[r].b; let a = 0, b = 0; for (let i = 0; i < 4; i++) { a += P[i * 4]; b += P[i * 4 + 1] + P[i * 4 + 2] * 0.45; }
    F[0].rotation.z = -s * (a / 4) * D; F[1].rotation.z = -s * (b / 4) * D; // по этим двум костям гнутся тень и дальние уровни
    if (h.thumbs) { t.set(0, 0, 0); for (let i = 0; i < 3; i++) t.x += P[16 + i * 3], t.y += P[17 + i * 3], t.z += P[18 + i * 3]; t.x *= s; h.thumbs[r].quaternion.setFromUnitVectors(R.all, t.normalize()); h.thumbs[r].userData.off = true; }
    if (!B) return;
    for (let f = 1; f < 5; f++) { const k = (f - 1) * 4, b0 = f * 3; B[b0].rotation.set(P[k + 3] * D, 0, -s * P[k] * D); B[b0 + 1].rotation.z = -s * P[k + 1] * D; B[b0 + 2].rotation.z = -s * P[k + 2] * D; }
    q0.identity(); for (let i = 0; i < 3; i++) { t.set(P[16 + i * 3] * s, P[17 + i * 3], P[18 + i * 3]).normalize(); u.copy(R.d[i]).applyQuaternion(q0); q1.setFromUnitVectors(u, t).multiply(q0); B[i].quaternion.copy(q2.copy(q0).invert().multiply(q1)); q0.copy(q1); }
  }
  // плавно к новой позе: пальцы перехватывают, а не щёлкают
  function step(h, r, P) {
    const st = (h.hold ||= [{ P: null, t: 0 }, { P: null, t: 0 }])[r], now = performance.now(), dt = now - st.t; st.t = now; if (!st.P || dt > 250) st.P = Float32Array.from(P); else { const e = 1 - Math.exp(-dt / 42); for (let i = 0; i < 25; i++) st.P[i] += (P[i] - st.P[i]) * e; } put(h, r, st.P);
  }
  // сжать пальцы: 0 — ладонь, 1 — кулак. Или готовая поза: grip(h, s, 1, "gun"), k смешивает её с раскрытой ладонью
  function grip(h, s, k, name) {
    const r = s < 0 ? 0 : 1, B = POSE[name] || POSE.fist, A = POSE.open; for (let i = 0; i < 25; i++) goal[i] = A[i] + (B[i] - A[i]) * k; step(h, r, goal); h.hold[r].on = true;
  }
  // две позы вперемешку: рука переходит от рукоятки к магазину
  function mix(h, s, a, b, k) { const r = s < 0 ? 0 : 1, A = POSE[a], B = POSE[b]; for (let i = 0; i < 25; i++) goal[i] = A[i] + (B[i] - A[i]) * k; step(h, r, goal); h.hold[r].on = true; }
  // руки свободны: пальцы чуть согнуты. Зовётся каждый кадр после движения тела
  function rest(h) {
    for (let r = 0; r < 2; r++) {
      const st = h.hold?.[r]; if (st?.on) { st.on = false; continue; }
      if (h.fine) step(h, r, POSE.relax); else if (h.thumbs?.[r].userData.off) { h.thumbs[r].quaternion.copy(ID); h.thumbs[r].userData.off = false; if (st) st.P = null; }
    }
  }
  return { POSE, bones, inverse, grip, mix, rest, knuckle: (h, s, f) => REST[h.female ? "f" : "m"][s < 0 ? 0 : 1].J[(s < 0 ? 0 : 15) + f * 3] };
}
