// «Левые моторы» во дворе бара: ангар из профлиста, неон, сцена с тачками на эстакадах, канат и лампы.
// Своя система координат: x вдоль сцены (вправо от зрителя), z от ангара к зрителю.
import { batcher, canvasTex } from "./props.js";

export const MOTORS = { x: -27.35, z: 12.3, ry: 1.336 }; // место во дворе бара

export function buildMotors({ X, M, neon, std, wash, light, glow }) {
  const { THREE, TX, cars3d, CAR_SPECS } = X;
  const g = new THREE.Group(); g.position.set(MOTORS.x, 0, MOTORS.z); g.rotation.y = MOTORS.ry;
  // точка сцены в координатах двора и обратно
  const ca = Math.cos(MOTORS.ry), sa = Math.sin(MOTORS.ry);
  function at(x, z) { return [MOTORS.x + x * ca + z * sa, MOTORS.z - x * sa + z * ca]; }
  const back = (hx, hz) => { const dx = hx - MOTORS.x, dz = hz - MOTORS.z; return [dx * ca - dz * sa, dx * sa + dz * ca]; };
  const B = batcher(THREE), S = neon.strings(), { box, cyl, beam } = B, { warm, white } = neon.COL;
  const T = {
    wall: TX.mat("seam", { uv: true, color: "#54568c" }), red: TX.mat("seam", { uv: true, color: "#96382a" }), deck: TX.mat("bitumen", { uv: true, color: "#74493f" }), roof: TX.mat("seam", { uv: true, color: "#3c3f4c" }),
    velvet: std({ color: "#8d1c20", roughness: 0.75 }), pipe: std({ color: "#b9bcc0", roughness: 0.35, metalness: 0.75 }), rail: std({ color: "#33363b", roughness: 0.6, metalness: 0.5 }), board: std({ color: "#1a1822", roughness: 0.7 }),
  };
  const bulb = std({ color: "#fff0c8", emissive: "#ffcf78", roughness: 0.3 }); bulb.userData.em = 1.9; glow.push(bulb);

  // ───────── ангар: односкатный, слева выше ─────────
  const HW = 7.5, H0 = 6.7, H1 = 5.6, D = 5.2, roofY = (x) => H0 + ((x + HW) / (HW * 2)) * (H1 - H0), tilt = -Math.atan((H0 - H1) / (HW * 2));
  B.shape(T.wall, [[-HW, 0], [HW, 0], [HW, H1], [-HW, H0]], 0, 0, 0);
  B.shape(T.wall, [[-HW, 0], [HW, 0], [HW, H0], [-HW, H1]], 0, 0, -D, 0, Math.PI, 0);
  B.shape(T.wall, [[0, 0], [D, 0], [D, H0], [0, H0]], -HW, 0, -D, 0, -Math.PI / 2, 0); B.shape(T.wall, [[0, 0], [D, 0], [D, H1], [0, H1]], HW, 0, 0, 0, Math.PI / 2, 0);
  box(T.roof, HW * 2 + 1.5, 0.12, D + 1.9, 0, (H0 + H1) / 2 + 0.12, -D / 2 + 0.35, 0, 0, tilt); box(T.rail, HW * 2 + 1.54, 0.26, 0.09, 0, (H0 + H1) / 2 + 0.1, 1.27, 0, 0, tilt);
  for (const s of [-1, 1]) box(T.rail, 0.2, roofY(s * HW), 0.2, s * HW, roofY(s * HW) / 2, 0.02);
  for (let x = -6; x <= 6; x += 2) beam(T.rail, [x, roofY(x) - 0.55, 0.03], [x, roofY(x) + 0.02, 1.15], 0.035);
  // щиток и провода от него
  box(M.white, 0.42, 0.5, 0.18, -5.95, 5.15, 0.1); box(M.steel, 0.3, 0.05, 0.02, -5.95, 5.2, 0.2);
  for (const [a, b, c] of [[-5.8, -4.9, 0.55], [-5.75, -4.1, 0.9], [-5.7, -3.4, 1.2]]) B.rope(M.black, [[a, 5.05, 0.16], [(a + b) / 2, 5.0 - c * 0.5, 0.3], [b, 5.5, 0.45], [b, 6.3, 0.9]], 0.014, 14, 5);

  // прожекторы по краю крыши
  for (const x of [-5.9, -4.7, -3.5, 3.6, 4.8, 6.0]) { const y = roofY(x) + 0.2; beam(M.black, [x, y, 0.95], [x, y + 0.3, 0.95], 0.03); box(M.black, 0.4, 0.04, 0.05, x, y + 0.32, 0.95); for (const s of [-1, 1]) box(M.black, 0.03, 0.34, 0.05, x + s * 0.19, y + 0.47, 0.95); B.at(x, y + 0.55, 0.98, 0.85); cyl(M.black, 0.17, 0.13, 0.46, 0, 0, 0, Math.PI / 2, 0, 0, 14); cyl(bulb, 0.14, 0.14, 0.02, 0, 0, 0.235, Math.PI / 2, 0, 0, 14); for (const a of [0.9, 2.2, 4.0, 5.4]) box(M.black, 0.12, 0.2, 0.01, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.3, 0, 0, a + Math.PI / 2); S.dot(...B.pt(0, 0, 0.27), white, 0.5, -1); B.at(); }

  // ───────── растяжка: копейка в пыли ─────────
  const ban = canvasTex(THREE, 1280, 600, (c, w, h) => {
    const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#1f5a58"); s.addColorStop(0.62, "#3f8076"); s.addColorStop(0.63, "#c9a878"); s.addColorStop(1, "#8b6a48"); c.fillStyle = s; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(20,52,56,0.55)"; let q = 7; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    for (let x = 0; x < w; x += 54) { const b = 60 + r() * 130; c.fillRect(x, h * 0.62 - b, 50, b); } // город вдали
    c.fillRect(w * 0.79, h * 0.12, 26, h * 0.5); c.fillRect(w * 0.775, h * 0.26, 64, h * 0.36); c.fillRect(w * 0.755, h * 0.4, 116, h * 0.22);
    for (let i = 0; i < 130; i++) { c.fillStyle = `rgba(226,200,160,${0.05 + r() * 0.12})`; c.beginPath(); c.arc(w * (0.66 + r() * 0.36), h * (0.66 + r() * 0.24), 22 + r() * 74, 0, 7); c.fill(); }
    // кузов в три четверти
    const P = (pts, f, st) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = f; c.fill(); if (st) { c.strokeStyle = st; c.lineWidth = 5; c.stroke(); } };
    P([[250, 330], [520, 300], [640, 170], [900, 160], [1040, 292], [1130, 310], [1140, 420], [1060, 470], [330, 500], [236, 456]], "#e9dfc8", "#2a2320");
    P([[560, 292], [654, 190], [762, 186], [770, 288]], "#26383c", "#2a2320"); P([[794, 186], [888, 180], [986, 290], [800, 290]], "#26383c", "#2a2320");
    P([[250, 330], [520, 300], [540, 392], [268, 408]], "#f6efdd"); P([[236, 408], [540, 392], [548, 470], [330, 500], [238, 456]], "#3a3230", "#2a2320");
    for (const [x, y] of [[292, 432], [478, 424]]) { c.fillStyle = "#f2e6b8"; c.beginPath(); c.arc(x, y, 31, 0, 7); c.fill(); c.strokeStyle = "#8a8f92"; c.lineWidth = 7; c.stroke(); }
    c.strokeStyle = "#8a8f92"; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(338 + i * 12, 404); c.lineTo(338 + i * 12, 458); c.stroke(); }
    c.fillStyle = "#c9ccd0"; c.fillRect(244, 470, 306, 16); c.strokeStyle = "rgba(42,35,32,0.6)"; c.lineWidth = 4; for (const x of [782, 968]) { c.beginPath(); c.moveTo(x, 292); c.lineTo(x + 6, 470); c.stroke(); } c.beginPath(); c.moveTo(552, 352); c.lineTo(1132, 344); c.stroke();
    for (const [x, y, k] of [[600, 480, 1], [1010, 462, 0.95]]) { c.fillStyle = "#17150f"; c.beginPath(); c.ellipse(x, y, 62 * k, 66 * k, 0, 0, 7); c.fill(); c.fillStyle = "#b9bcc0"; c.beginPath(); c.ellipse(x, y, 34 * k, 37 * k, 0, 0, 7); c.fill(); c.fillStyle = "#3a3230"; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(236,214,178,${0.06 + r() * 0.16})`; c.beginPath(); c.arc(w * (0.5 + r() * 0.5), h * (0.82 + r() * 0.16), 16 + r() * 60, 0, 7); c.fill(); }
    c.save(); c.translate(212, 128); c.rotate(-0.09); c.font = 'italic 92px "Russo One", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 26; c.strokeStyle = "#7a1c18"; c.strokeText("ЖМИ!", 0, 0); c.lineWidth = 12; c.strokeStyle = "#f4d27a"; c.strokeText("ЖМИ!", 0, 0); c.fillStyle = "#d8402c"; c.fillText("ЖМИ!", 0, 0); c.restore();
    c.fillStyle = "rgba(20,16,12,0.09)"; for (let i = 0; i < 26; i++) c.fillRect(r() * w, 0, 3 + r() * 16, h); c.strokeStyle = "rgba(240,232,214,0.75)"; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#6b6257"; for (let i = 0; i <= 14; i++) for (const y of [12, h - 12]) { c.beginPath(); c.arc(16 + (i * (w - 32)) / 14, y, 6, 0, 7); c.fill(); }
  });
  const BW = 8.6, BH = 4.03, by = 3.15, bz = 0.5;
  { const q = new THREE.PlaneGeometry(BW, BH, 28, 8), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), e = 1 - Math.pow(Math.abs(y) / (BH / 2), 2); a.setZ(i, Math.sin(x * 2.1) * 0.035 + e * 0.07); a.setY(i, y - Math.cos((x / BW) * Math.PI * 14) * 0.035 * Math.sign(y)); } q.computeVertexNormals(); const m = new THREE.Mesh(q, std({ map: ban, roughness: 0.9, side: THREE.DoubleSide })); m.position.set(0, by, bz); m.castShadow = m.receiveShadow = true; g.add(m); }
  const fx = BW / 2 + 0.42, fy0 = by - BH / 2 - 0.34, fy1 = by + BH / 2 + 0.34;
  for (const s of [-1, 1]) { beam(T.pipe, [s * fx, 0.6, bz], [s * fx, fy1 + 0.16, bz], 0.045, 8); beam(T.pipe, [s * (fx + 0.42), 0.6, bz], [s * (fx + 0.42), fy1 + 0.16, bz], 0.035, 8); for (let k = 0; k < 7; k++) { const y = 0.9 + k * 0.68; beam(T.pipe, [s * fx, y, bz], [s * (fx + 0.42), y + (k % 2 ? 0.5 : -0.05), bz], 0.018, 5); } }
  for (const y of [fy0, fy1, fy1 + 0.36]) beam(T.pipe, [-fx - 0.42, y, bz], [fx + 0.42, y, bz], 0.04, 8); for (let k = 0; k < 15; k++) beam(T.pipe, [-fx - 0.2 + k * 0.66, fy1 + (k % 2) * 0.36, bz], [-fx + 0.46 + k * 0.66, fy1 + ((k + 1) % 2) * 0.36, bz], 0.016, 5);
  for (let i = 0; i <= 14; i++) { const x = -BW / 2 + 0.1 + (i * (BW - 0.2)) / 14; beam(M.white, [x, by + BH / 2 - 0.05, bz + 0.02], [x, fy1, bz], 0.009, 4); beam(M.white, [x, by - BH / 2 + 0.05, bz + 0.02], [x, fy0, bz], 0.009, 4); }

  // ───────── вывеска ─────────
  const trap = (k) => [[-3.0 * k, 1.05 * k], [-1.6 * k, 1.27 * k], [0, 1.34 * k], [1.6 * k, 1.27 * k], [3.0 * k, 1.05 * k], [2.42 * k, -1.2 * k], [1.2 * k, -0.98 * k], [0, -0.92 * k], [-1.2 * k, -0.98 * k], [-2.42 * k, -1.2 * k]];
  B.shape(T.board, trap(1.08), 0, 7.35, 0.82, 0, 0, 0, 0.22); B.shape(T.rail, trap(1.13), 0, 7.35, 0.78, 0, 0, 0, 0.1);
  const sign = neon.sign(6.4, 2.9, (c, w, h, tube) => {
    const K = w / 6.4, U = trap(0.97).map(([x, y]) => [w / 2 + x * K, h / 2 - y * K]), F = '"Russo One", sans-serif';
    tube((q) => { q.beginPath(); U.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.closePath(); q.stroke(); }, "pink", 9);
    c.font = `italic ${h * 0.5}px ${F}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "rgba(20,120,150,0.18)"; c.fillText("ЛЕВЫЕ", w / 2, h * 0.5); tube((q) => { q.font = `italic ${h * 0.5}px ${F}`; q.strokeText("ЛЕВЫЕ", w / 2, h * 0.5); }, "cyan", 6);
  }, { k: 4.2 }); sign.position.set(0, 7.35, 1.07); g.add(sign);
  B.shape(T.board, [[-2.1, 0.36], [-1, 0.52], [1, 0.52], [2.1, 0.36], [2.0, -0.44], [0, -0.6], [-2.0, -0.44]], 0, 5.72, 1.0, 0, 0, 0, 0.12);
  const s2 = neon.word("МОТОРЫ", 3.9, 1.05, "warm", { it: true, fill: true, k: 4, lw: 0.07 }); s2.position.set(0, 5.72, 1.15); g.add(s2);
  for (const s of [-1, 1]) { // фермы под вывеской и диски на них
    const a = [s * 1.75, 0.6, 0.95], b = [s * 2.5, 6.4, 0.95], a2 = [s * 2.3, 0.6, 0.95], b2 = [s * 3.0, 6.3, 0.95]; beam(T.rail, a, b, 0.055, 8); beam(T.rail, a2, b2, 0.055, 8);
    for (let k = 0; k < 8; k++) { const t = k / 8, t2 = (k + 1) / 8, p = (A, C, q) => [A[0] + (C[0] - A[0]) * q, A[1] + (C[1] - A[1]) * q, 0.95]; beam(T.rail, p(a, b, k % 2 ? t : t2), p(a2, b2, k % 2 ? t2 : t), 0.022, 5); }
  }
  const wheel = (x, y, z, r, c, n) => { B.at(x, y, z); B.put(M.tyre, new THREE.TorusGeometry(r, r * 0.36, 8, 22)); cyl(T.pipe, r * 0.82, r * 0.82, 0.16, 0, 0, 0, Math.PI / 2, 0, 0, 22); cyl(M.black, r * 0.72, r * 0.72, 0.02, 0, 0, 0.085, Math.PI / 2, 0, 0, 22); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; box(c, 0.055, r * 0.74, 0.05, -Math.sin(a) * r * 0.38, Math.cos(a) * r * 0.38, 0.1, 0, 0, a); } cyl(c, 0.055, 0.055, 0.07, 0, 0, 0.11, Math.PI / 2, 0, 0, 12); B.at(); };
  wheel(-2.55, 5.0, 1.12, 0.31, T.pipe, 5); wheel(-2.62, 3.15, 1.1, 0.3, M.white, 8); wheel(2.75, 4.45, 1.12, 0.33, M.steel, 10); wheel(2.5, 2.75, 1.1, 0.29, T.pipe, 6);
  // светильники на гнутых трубах по бокам
  for (const s of [-1, 1]) { const x = s * 6.0; beam(T.pipe, [x, 0.6, 0.95], [x, 3.9, 0.95], 0.035, 8); beam(T.pipe, [x, 3.9, 0.95], [x + s * -0.55, 4.75, 0.95], 0.035, 8); for (const [y, k] of [[1.6, 0], [2.6, 0], [3.6, 0], [4.55, -0.42]]) { B.at(x + s * k, y, 1.02, 0.5, s * -0.6); cyl(T.pipe, 0.065, 0.05, 0.26, 0, 0, 0.08, Math.PI / 2, 0, 0, 10); cyl(bulb, 0.055, 0.055, 0.02, 0, 0, 0.215, Math.PI / 2, 0, 0, 10); S.dot(...B.pt(0, 0, 0.24), white, 0.22, -1); B.at(); } }

  // ───────── сцена ─────────
  const SW = 7.4, SZ = 6.4, SY = 0.62;
  box(T.deck, SW * 2, 0.06, SZ - 0.1, 0, SY - 0.03, SZ / 2 + 0.05); box(T.red, SW * 2, SY - 0.08, 0.05, 0, (SY - 0.08) / 2, SZ - 0.03); for (const s of [-1, 1]) box(T.red, 0.05, SY - 0.08, SZ - 0.1, s * (SW - 0.03), (SY - 0.08) / 2, SZ / 2);
  box(T.rail, SW * 2 + 0.16, 0.13, 0.1, 0, SY - 0.05, SZ + 0.02); box(T.rail, SW * 2 + 0.16, 0.08, 0.1, 0, 0.05, SZ + 0.02); for (const s of [-1, 1]) box(T.rail, 0.1, 0.13, SZ, s * (SW + 0.03), SY - 0.05, SZ / 2);
  const lamp = new THREE.IcosahedronGeometry(0.062, 1);
  const row = (x0, x1, y, z, n, dx = 0) => { for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, dead = (i * 7 + 3) % 13 === 0; cyl(M.black, 0.035, 0.035, 0.07, x, y, z + 0.03, Math.PI / 2, 0, 0, 8); B.put(dead ? M.white : bulb, lamp, x + dx, y - 0.02, z + 0.1); if (!dead) S.dot(x + dx, y - 0.02, z + 0.13, warm, 0.2, -1); } };
  row(-SW + 0.25, SW - 0.25, 0.42, SZ + 0.05, 28);
  // помост под средней тачкой
  const PY = 1.42; box(T.deck, 3.7, 0.06, 3.9, 0, PY - 0.03, 2.75); box(T.red, 3.7, PY - SY - 0.08, 0.05, 0, (PY + SY) / 2 - 0.02, 4.68); for (const s of [-1, 1]) box(T.red, 0.05, PY - SY - 0.08, 3.9, s * 1.83, (PY + SY) / 2 - 0.02, 2.75); box(T.rail, 3.84, 0.12, 0.1, 0, PY - 0.05, 4.71); row(-1.65, 1.65, PY - 0.2, 4.7, 6);

  // тачки на эстакадах: нос ниже кормы
  const cars = [], solid = [];
  function show(id, col, x, z, ry, y, deck, pitch, h) {
    const sp = CAR_SPECS[id], c = cars3d.build(sp, col, { still: true, lodDist: 60 }), tr = sp.Wd / 2 - 0.17, L = sp.L * 0.96, k = Math.sin(pitch);
    c.g.rotation.order = "YXZ"; c.g.position.set(x, y, z); c.g.rotation.set(-pitch, ry, 0); g.add(c.g); cars.push(c); solid.push([x, z, ry, sp.Wd / 2, sp.L / 2, h]);
    B.at(x, deck, z, 0, ry); const y0 = y - deck;
    for (const s of [-1, 1]) {
      box(T.rail, 0.42, 0.06, L, s * tr, y0 - 0.035, 0, -pitch); for (const e of [-0.21, 0.21]) box(T.rail, 0.03, 0.12, L, s * tr + e, y0, 0, -pitch);
      for (let j = 0; j < 9; j++) { const q = -L / 2 + 0.3 + (j * (L - 0.6)) / 8; box(T.pipe, 0.36, 0.012, 0.06, s * tr, y0 + q * k + 0.0, q, -pitch); }
      const hs = [-0.42, -0.1, 0.22, 0.46].map((f) => [f * L, y0 + f * L * k - 0.06]); hs.forEach(([q, hh], j) => { if (hh < 0.05) return; box(T.rail, 0.07, hh, 0.07, s * tr, hh / 2, q); if (j) beam(T.rail, [s * tr, 0.04, hs[j - 1][0]], [s * tr, hh - 0.04, q], 0.022, 5); });
    }
    for (const f of [-0.1, 0.22, 0.46]) { const hh = y0 + f * L * k - 0.12; if (hh > 0.12) box(T.rail, tr * 2, 0.05, 0.05, 0, hh, f * L); } B.at();
  }
  show("lambo", "#e2b51d", -4.55, 3.55, Math.PI - 0.55, 1.12, SY, 0.14, 2.2);
  show("pickup", "#1d2026", 0, 2.6, Math.PI, 1.98, PY, 0.1, 3.9);
  show("ferrari", "#7d1a22", 4.55, 3.55, Math.PI + 0.55, 1.12, SY, 0.14, 2.2);

  // канат на стойках
  const RZ = SZ + 1.15, xs = []; for (let i = 0; i < 7; i++) xs.push(-6.9 + i * 2.3);
  for (const x of xs) { cyl(T.pipe, 0.17, 0.2, 0.04, x, 0.02, RZ, 0, 0, 0, 22); cyl(T.pipe, 0.027, 0.027, 0.96, x, 0.5, RZ, 0, 0, 0, 10); cyl(T.pipe, 0.045, 0.045, 0.1, x, 0.93, RZ, 0, 0, 0, 12); cyl(T.pipe, 0.03, 0.05, 0.05, x, 1.0, RZ, 0, 0, 0, 12); }
  for (let i = 1; i < xs.length; i++) { const a = xs[i - 1] + 0.05, b = xs[i] - 0.05, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([a + (b - a) * t, 0.92 - Math.sin(t * Math.PI) * 0.17, RZ]); } B.rope(T.velvet, pts, 0.026, 14, 7); }
  // покрышки и бочка сбоку
  for (const [x, z, n] of [[8.35, 1.2, 4], [9.0, 2.0, 3], [8.45, 2.5, 5]]) for (let i = 0; i < n; i++) B.put(M.tyre, new THREE.TorusGeometry(0.28, 0.1, 8, 18), x + ((i * 7) % 3) * 0.02, 0.1 + i * 0.19, z, Math.PI / 2, 0, 0);
  cyl(M.rust, 0.3, 0.3, 0.9, 8.2, 0.45, 0.3, 0, 0, 0, 18); for (const y of [0.3, 0.6]) cyl(M.rust, 0.315, 0.315, 0.03, 8.2, y, 0.3, 0, 0, 0, 18);

  // ───────── свет ─────────
  for (const [x, y, w, h, c, k] of [[-5.3, 3.4, 5, 8, "warm", 9], [5.3, 3, 5, 7, "warm", 9], [0, 6.4, 11, 3.6, "pink", 9]]) wash(x, y, 0.06, w, h, c, k, false, g);
  wash(0, 4.6, bz + 0.16, 10, 4.6, "warm", 3.2, false, g);
  for (const x of [-4.6, 4.6]) wash(x, SY + 0.03, 4, 7, 6, "white", 3.4, true, g); wash(0, PY + 0.03, 3, 5, 5, "white", 3, true, g); wash(0, 0.05, SZ + 1.2, 19, 4.6, "warm", 2.6, true, g);
  const L = (x, z, y, c, k, d) => { const p = at(x, z); light(p[0], p[1], y, c, k, d); };
  L(-3.8, 6.4, 4.2, [1, 0.8, 0.56], 13, 12); L(3.8, 6.4, 4.2, [1, 0.8, 0.56], 13, 12); L(0, 5.2, 5.4, [1, 0.42, 0.6], 10, 11);

  B.flush(g); const bl = S.build(); if (bl) g.add(bl);
  // стены: ангар, сцена, тачки, канат
  const walls = [[[-HW, -D], [HW, -D], [HW, 0], [-HW, 0], 6], [[-SW, 0], [SW, 0], [SW, SZ], [-SW, SZ], 0.7], [[-7, RZ], [7, RZ], 1.05], [[7.9, 0], [9.4, 0], [9.4, 2.9], [7.9, 2.9], 1]];
  for (const [x, z, ry, w, l, h] of solid) { const c = Math.cos(ry), s = Math.sin(ry), q = (a, b) => [x + a * c + b * s, z - a * s + b * c]; walls.push([q(-w, -l), q(w, -l), q(w, l), q(-w, l), h]); }
  return { g, at, back, walls, cars, RZ };
}
