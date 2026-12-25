// Большие памятники, которых нет в карте как форм: квадрига Большого театра, Триумфальная арка, часовня героям Плевны и Пётр I на стрелке.
// Фигуры отлиты tools/people/statues.py, остальное собрано из простых тел. Строятся, когда герой подошёл на расстояние видимости.
import { shaper } from "./street.js";
import { inPoly } from "./geo.js";
import { litMat } from "./landmarks.js";

export function createMonuments(THREE, G, TX, scene, street, envMap, chores) {
  const root = new THREE.Group(); scene.add(root);
  const V2 = THREE.Vector2, PI = Math.PI, TAU = PI * 2;
  const white = TX.mat("plaster", { size: 2.6, nk: 0.7, rough: 0.9, macro: 0.55, snow: 0.8, base: { vertexColors: true, envMap, envMapIntensity: 0.6, emissive: "#8a6440", emissiveIntensity: 0 } }), iron = litMat(THREE, TX, { roughness: 0.46, metalness: 0.5, envMap, envMapIntensity: 0.9 }, 0.5), gold = litMat(THREE, TX, { roughness: 0.26, metalness: 0.85, envMap, envMapIntensity: 1.1 }, 0.42);
  // чугун фигур: почти чёрный, гладкий
  const black = litMat(THREE, TX, { vertexColors: false, color: "#1f2225", roughness: 0.42, metalness: 0.5, envMap, envMapIntensity: 0.9 }, 0.5);
  const cast = street.bronze, S = () => shaper(THREE);
  const solid = (g, m, o = {}) => { const q = g.geo(); if (m === cast) q.setAttribute("aAO", new THREE.BufferAttribute(new Float32Array(g.p.length / 3).fill(o.ao ?? 0.9), 1)); const e = new THREE.Mesh(q, m); e.castShadow = !o.ns; e.receiveShadow = true; return e; };
  // готовая форма three.js внутрь лепки: цвет один
  const into = (g, geo, c) => { c = g.col(c); const q = geo.index ? geo.toNonIndexed() : geo, p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) { const [x, y, z] = g.W(p.getX(i), p.getY(i), p.getZ(i)), o = g.W(0, 0, 0), t = g.W(n.getX(i), n.getY(i), n.getZ(i)); g.p.push(x, y, z); g.n.push(t[0] - o[0], t[1] - o[1], t[2] - o[2]); g.c.push(...c); } geo.dispose(); if (q !== geo) q.dispose(); };
  // литая фигура в осях памятника: смотрит в +z, рост в метрах; у коня ry = +90°
  function put(grp, id, k, x, y, z, ry = 0, rx = 0, mat = cast) {
    const L = street.figure(id); if (!L) return; const lod = new THREE.LOD(), H = 1.9 * k; L.forEach((g, i) => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; lod.addLevel(m, [0, 9, 34][i] * H); }); const sh = new THREE.Mesh(L[1], mat); sh.castShadow = true; sh.layers.set(3);
    const w = new THREE.Group(); w.add(lod, sh); w.position.set(x, y - L[0].boundingBox.min.y * k, z); w.rotation.set(rx, ry, 0, "YXZ"); w.scale.setScalar(k); grp.add(w); return w;
  }
  const man = (grp, id, h, x, y, z, ry = 0, mat = cast) => put(grp, id, h / 1.86, x, y, z, PI + ry, 0, mat), horse = (grp, h, x, y, z, ry = 0, mat = cast) => put(grp, "horse4", h / 2.8, x, y, z, PI / 2 + ry, 0, mat);
  // кольцо тора-профиля: база и пояса колонн
  const torus = (r, y, t) => [[r - t * 0.2, y], [r + t * 0.55, y + t * 0.1], [r + t, y + t * 0.5], [r + t * 0.55, y + t * 0.9], [r - t * 0.2, y + t]];
  // колонна с желобками и коринфской капителью: h вместе с базой и капителью
  function column(g, x, y, z, r, h, c, cap = c) {
    const N = 20, hb = r * 0.9, hc = r * 2.5, y0 = y + hb, y1 = y + h - hc; g.box(x, y, z, r * 2.9, r * 0.32, r * 2.9, c); g.lathe(x, y + r * 0.32, z, [...torus(r * 1.12, 0, r * 0.24), ...torus(r * 1.02, r * 0.3, r * 0.2)], c, 24);
    const col = g.col(c), R = (t) => r * (t < 0.33 ? 1 : 1 - 0.16 * ((t - 0.33) / 0.67) ** 1.6), P = (k, u, t) => { const a = ((k + u) / N) * TAU, q = R(t) * (u === 0.5 ? 0.90 : 1); return [x + Math.cos(a) * q, y0 + (y1 - y0) * t, z + Math.sin(a) * q]; }, T = [0, 0.33, 0.66, 1];
    for (let k = 0; k < N; k++) for (let i = 0; i < 3; i++) for (const [u, v] of [[0.08, 0.5], [0.5, 0.92], [0.92, 1.08]]) g.quad(g.W(...P(k, u, T[i])), g.W(...P(k, u, T[i + 1])), g.W(...P(k, v, T[i + 1])), g.W(...P(k, v, T[i])), col);
    const rt = R(1); g.lathe(x, y1, z, [...torus(rt, 0, rt * 0.16), [rt * 0.98, rt * 0.25], [rt * 1.02, hc * 0.45], [rt * 1.22, hc * 0.72], [rt * 1.52, hc * 0.88]], cap, 20); g.box(x, y1 + hc * 0.88, z, rt * 2.95, hc * 0.12, rt * 2.95, cap);
    const cc = g.col(cap); for (const [n, h0, h1, o, off] of [[8, 0.10, 0.44, 0.34, 0], [8, 0.36, 0.70, 0.46, 0.5], [4, 0.62, 0.90, 0.80, 0.5]]) for (let k = 0; k < n; k++) { const a = ((k + off) / n) * TAU, w = n === 4 ? 0.10 : 0.30, Q = (s, r0, h) => g.W(x + Math.cos(a) * r0 - Math.sin(a) * s, y1 + h * hc, z + Math.sin(a) * r0 + Math.cos(a) * s), b = rt * 1.04; for (const f of [1, -1]) { const L = [Q(-w * rt * f, b, h0), Q(w * rt * f, b, h0), Q(w * rt * f * 0.9, b + rt * o * 0.35, (h0 + h1) * 0.55), Q(-w * rt * f * 0.9, b + rt * o * 0.35, (h0 + h1) * 0.55), Q(0, b + rt * o, h1), Q(0, b + rt * o * 1.1, h1 - 0.07)]; g.quad(L[0], L[1], L[2], L[3], cc); g.tri(L[3], L[2], L[4], cc); if (f > 0) g.tri(L[4], L[2], L[5], cc); } }
  }
  // колесница: выгнутый борт, дышло, два колеса со спицами; смотрит в +z
  function chariot(g, k, y, z, c) {
    const col = g.col(c), n = 12, A = (i) => PI * 0.06 + (PI * 0.88 * i) / n, P = (i, h, o = 0) => { const a = A(i), up = 0.55 + 0.5 * Math.sin(a) ** 2; return g.W(Math.cos(a) * (0.62 + o) * k, y + (0.62 + h * up) * k, z + (Math.sin(a) * (0.66 + o) - 0.25) * k); };
    for (let i = 0; i < n; i++) { g.quad(P(i + 1, 0), P(i, 0), P(i, 1), P(i + 1, 1), col); g.quad(P(i, 0, -0.05), P(i + 1, 0, -0.05), P(i + 1, 1, -0.05), P(i, 1, -0.05), col); g.quad(P(i, 1, 0.05), P(i, 1, -0.08), P(i + 1, 1, -0.08), P(i + 1, 1, 0.05), col); }
    g.box(0, y + 0.55 * k, z - 0.05 * k, 1.24 * k, 0.09 * k, 1.1 * k, c); g.box(0, y + 0.52 * k, z + 1.4 * k, 0.09 * k, 0.09 * k, 2.0 * k, c);
    for (const s of [-1, 1]) { into(g, new THREE.TorusGeometry(0.52 * k, 0.055 * k, 6, 24).rotateY(PI / 2).translate(s * 0.80 * k, y + 0.57 * k, z), c); for (let q = 0; q < 8; q++) { const a = (q / 8) * PI; into(g, new THREE.BoxGeometry(0.05 * k, 1.0 * k, 0.05 * k).rotateX(a).translate(s * 0.80 * k, y + 0.57 * k, z), c); } into(g, new THREE.CylinderGeometry(0.1 * k, 0.1 * k, 0.24 * k, 10).rotateZ(PI / 2).translate(s * 0.80 * k, y + 0.57 * k, z), c); }
  }
  // крылья: два веера перьев за плечами
  const wings = (g, x, y, z, k, c) => { const col = g.col(c); for (const s of [-1, 1]) for (let q = 0; q < 9; q++) { const t = q / 8, a = 1.25 - t * 2.0, L = (0.95 - t * 0.35) * k, w = 0.10 * k, dx = Math.cos(a) * s, dy = Math.sin(a), rx = s * (0.12 + t * 0.03) * k, ry = (0.05 - t * 0.28) * k, A = [x + rx, y + ry, z], B = [x + rx + dx * L, y + ry + dy * L, z - 0.22 * k * (1 - t * 0.5)], n = [-dy * w, dx * s * w * s]; for (const f of [1, -1]) g.quad(g.W(A[0] - n[0] * 0.5 * f, A[1] - n[1] * 0.5 * f, A[2]), g.W(A[0] + n[0] * 0.5 * f, A[1] + n[1] * 0.5 * f, A[2]), g.W(B[0] + n[0] * 0.7 * f, B[1] + n[1] * 0.7 * f, B[2]), g.W(B[0] - n[0] * 0.7 * f, B[1] - n[1] * 0.7 * f, B[2]), col); } };
  // надпись: буквы на прозрачном холсте
  function text(lines, w, h, color, own, px = 56) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = Math.max(64, Math.round((1024 * h) / w)); const g = c.getContext("2d"); g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; let s = px; do g.font = `700 ${s}px "Times New Roman", Georgia, serif`; while (lines.some((l) => g.measureText(l).width > 990) && (s -= 2) > 14); g.strokeStyle = color; g.lineWidth = 2.5; g.lineJoin = "round"; lines.forEach((l, i) => { const y = (c.height * (i + 0.5)) / lines.length; g.strokeText(l, 512, y); g.fillText(l, 512, y); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.4, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); own.push(t, m); return q;
  }
  // верх самого высокого куска дома в этой точке
  const topAt = (x, z) => { let h = 0; for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) for (const b of G.tileAt(x + dx, z + dz)?.b || []) if (!(b.flags & 1) && b.h > h && inPoly(b.rings, x + dx, z + dz)) h = b.h; return h; };

  // ───────── квадрига Большого театра: четыре коня и Аполлон с лирой ─────────
  function* quadriga(grp) {
    const y = topAt(82.9, -863.4); if (!y) return false; const g = S(); g.box(0, -0.6, 0, 9.6, 0.95, 7.2, "#7c7b74"); chariot(g, 1.75, 0.35, -2.2, "#4a3420"); yield; grp.add(solid(g, cast)); yield; grp.position.set(82.9, y - 0.05, -863.4); grp.rotation.y = PI - 163 * PI / 180; grp.scale.setScalar(1.3);
    [-3.0, -1.0, 1.0, 3.0].forEach((x, i) => horse(grp, 3.9, x, 0.35, 1.5 + (i === 1 || i === 2 ? 0.35 : 0), [-0.16, -0.04, 0.04, 0.16][i])); man(grp, "apollo", 3.5, 0, 1.55, -2.35); return true;
  }

  // ───────── Триумфальная арка на Кутузовском ─────────
  function* arch(grp, own) {
    const g = S(), k = S(), W = "#b4aea0", W2 = "#a7a193", B = "#1b1d20", D = 7.1, w = 19.1; grp.position.set(-6102.1, 0, 1692.35); grp.rotation.y = -1.224;
    // тело с проёмом
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-3.45, 0); s.lineTo(-3.45, 8.3); s.absarc(0, 8.3, 3.45, PI, 0, true); s.lineTo(3.45, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, 14.9); s.lineTo(-w / 2, 14.9); s.closePath(); into(g, new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -D / 2), W);
    for (const q of [-1, 1]) { g.box(q * 6.5, 0, 0, 6.35, 0.9, D + 0.25, W2); g.box(q * 6.5, 7.85, 0, 6.2, 0.42, D + 0.2, W2); for (const f of [-1, 1]) { const N = 15; for (let i = 0; i < N; i++) { const a0 = (i / N) * PI, a1 = ((i + 1) / N) * PI, P = (a, r, z) => g.W(Math.cos(a) * r, 8.3 + Math.sin(a) * r, f * z), c = g.col(i % 2 ? W2 : W), o = f > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]; if (q < 0) { const A = [P(a0, 3.45, D / 2 + 0.14), P(a0, 4.25, D / 2 + 0.14), P(a1, 4.25, D / 2 + 0.14), P(a1, 3.45, D / 2 + 0.14)]; g.quad(...o.map((e) => A[e]), c); const E = [P(a0, 4.25, D / 2), P(a1, 4.25, D / 2), P(a1, 4.25, D / 2 + 0.14), P(a0, 4.25, D / 2 + 0.14)]; g.quad(...o.map((e) => E[e]), c); } } } }
    for (const f of [-1, 1]) g.box(0, 11.55, f * (D / 2 + 0.12), 0.95, 1.5, 0.45, W2, 1.15); // замковый камень
    // пары колонн: по две на пилон с каждой стороны и по паре на торцах, между ними воин
    const pair = (x, z, a) => {
      for (const G1 of [g, k]) G1.at(x, 0, z, a); g.box(0, 0, 0.75, 5.7, 0.5, 1.75, W2); g.box(0, 0.5, 0.75, 5.5, 2.75, 1.55, W); g.box(0, 3.25, 0.75, 5.75, 0.35, 1.8, W2); k.box(0, 0.95, 1.5, 4.4, 1.75, 0.12, B); for (const q of [-1.35, 0, 1.35]) into(k, new THREE.TorusGeometry(0.52, 0.13, 6, 18).translate(q, 1.83, 1.6), B);
      for (const q of [-1.95, 1.95]) column(k, q, 3.6, 0.8, 0.56, 11.3, B); g.box(0, 3.6, 0.35, 1.7, 0.9, 0.75, W2); for (const q of [-1.95, 1.95]) g.box(q, 3.6, 0.08, 1.25, 11.3, 0.22, W2);
      // раскрепованный антаблемент над парой и постамент фигуры на аттике
      g.box(0, 14.9, 0.75, 5.5, 0.85, 1.75, W); g.box(0, 15.75, 0.75, 5.35, 1.05, 1.65, W2); for (let q = 0; q < 14; q++) g.box(-2.6 + q * 0.4, 16.62, 1.68, 0.2, 0.2, 0.2, W); g.box(0, 16.8, 0.75, 6.1, 0.3, 2.3, W); g.box(0, 17.1, 0.75, 6.35, 0.4, 2.55, W2); for (const q of [-1.8, -0.6, 0.6, 1.8]) into(k, new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18).rotateX(PI / 2).translate(q, 16.25, 1.6), B);
      const dir = new THREE.Group(); dir.position.set(x, 0, z); dir.rotation.y = a; grp.add(dir); man(dir, "prince", 4.1, 0, 4.5, 0.75, 0, black); k.box(0.62, 4.6, 1.35, 0.09, 5.4, 0.09, B); k.lathe(0.62, 10.0, 1.35, [[0.14, 0], [0.1, 0.25], [0, 0.65]], B, 8); k.lathe(-0.42, 5.0, 1.45, [[0.02, 0], [0.36, 0.45], [0.46, 1.1], [0.38, 1.65], [0.02, 1.8]], B, 14, 1, 0.3);
      for (const q of [-1.95, 1.95]) { g.box(q, 17.5, 0.7, 1.5, 0.75, 1.5, W); man(dir, "lady", 3.5, q, 18.25, 0.7, 0, black); wings(k, q, 18.25 + 2.55, 0.35, 1.7, B); }
    };
    yield; for (const q of [-1, 1]) { yield pair(q * 6.5, D / 2, 0); yield pair(q * 6.5, -D / 2, PI); yield pair(q * w / 2, 0, (q * PI) / 2); } for (const G1 of [g, k]) G1.at(0, 0, 0, 0);
    g.box(0, 14.9, 0, w, 0.85, D + 0.2, W); g.box(0, 15.75, 0, w - 0.1, 1.05, D + 0.1, W2); g.box(0, 16.8, 0, w + 0.6, 0.3, D + 0.9, W); g.box(0, 17.1, 0, w + 0.9, 0.4, D + 1.2, W2); for (const f of [-1, 1]) for (let q = 0; q < 17; q++) g.box(-3.3 + q * 0.41, 16.62, f * (D / 2 + 0.2), 0.2, 0.2, 0.2, W); for (const f of [-1, 1]) for (const q of [-2.4, -1.2, 0, 1.2, 2.4]) into(k, new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18).rotateX(PI / 2).translate(q, 16.25, f * (D / 2 + 0.1)), B);
    yield; // аттик с надписью
    g.box(0, 17.5, 0, w - 0.5, 0.5, D - 0.2, W2); g.box(0, 18.0, 0, w - 0.8, 3.9, D - 0.5, W); g.box(0, 21.9, 0, w - 0.3, 0.35, D, W2); g.box(0, 22.25, 0, w - 0.9, 0.3, D - 0.5, W); g.box(0, 22.55, 0.2, 9.4, 0.55, 5.6, W2);
    const L = ["Сии Триумфальные ворота заложены", "в знак воспоминания торжества", "российских воинов", "в 1814 году"].map((e) => e.toUpperCase()); for (const f of [0, PI]) { const m = text(L, 8.4, 3.3, "#17181a", own, 84); m.position.set(Math.sin(f) * (D / 2 - 0.24), 19.95, Math.cos(f) * (D / 2 - 0.24)); m.rotation.y = f; grp.add(m); }
    yield; // колесница Славы: шестёрка коней
    chariot(k, 1.5, 23.1, -1.4, B); for (let i = 0; i < 6; i++) horse(grp, 3.0, (i - 2.5) * 1.38, 23.1, 1.35 + (i === 2 || i === 3 ? 0.3 : 0), (i - 2.5) * 0.07, black); man(grp, "lady", 3.1, 0, 24.05, -1.5, 0, black); wings(k, 0, 24.05 + 2.3, -1.85, 1.75, B); into(k, new THREE.TorusGeometry(0.42, 0.09, 6, 18).translate(0.75, 27.3, -1.2), B); k.box(0.72, 25.6, -1.25, 0.12, 1.35, 0.12, B);
    yield; grp.add(solid(g, white)); yield; grp.add(solid(k, iron)); return true;
  }

  // ───────── часовня героям Плевны: чугунный восьмигранный шатёр ─────────
  function* plevna(grp, own) {
    const g = S(), au = S(), I = "#232628", I2 = "#2f3336"; grp.position.set(857.4, 0, -520.8); grp.rotation.y = 0.35;
    const P = (k, r, y) => { const a = ((k + 0.5) / 8) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, ring = (r0, y0, r1, y1, c) => { c = g.col(c); for (let k = 0; k < 8; k++) g.quad(P(k, r0, y0), P(k, r1, y1), P(k + 1, r1, y1), P(k + 1, r0, y0), c); }, band = (L, c) => { for (let i = 0; i + 1 < L.length; i++) ring(...L[i], ...L[i + 1], c); };
    const st = S(), save = g.quad; { const c0 = st.col("#8d8a86"), c1 = st.col("#7b7874"); for (const [r, y0, y1, c] of [[5.0, 0, 0.22, c1], [4.5, 0.22, 0.44, c0], [4.0, 0.44, 0.66, c1]]) for (let k = 0; k < 8; k++) { st.quad(P(k, r, y0), P(k, r, y1), P(k + 1, r, y1), P(k + 1, r, y0), c); st.tri([0, y1, 0], P(k + 1, r, y1), P(k, r, y1), c); } }
    band([[3.15, 0.66], [3.15, 1.25], [2.95, 1.4], [2.72, 1.5]], I2); band([[2.72, 1.5], [2.72, 5.3]], I); band([[2.72, 5.3], [2.95, 5.42], [2.95, 5.62], [3.12, 5.72], [3.12, 5.98], [2.6, 6.1]], I2); band([[2.42, 6.1], [0.62, 11.0]], I); band([[0.62, 11.0], [0.86, 11.1], [0.86, 11.35], [0.6, 11.45], [0.5, 11.75]], I2);
    for (let k = 0; k < 8; k++) { yield; // граница граней: витые столбики и валики по рёбрам шатра
      const [x, , z] = P(k, 2.74, 0); g.lathe(x, 1.5, z, [[0.24, 0], [0.24, 0.2], [0.15, 0.28], [0.15, 1.7], [0.2, 1.8], [0.15, 1.9], [0.15, 3.5], [0.24, 3.62], [0.24, 3.85]], I2, 10); const n = 9, c = g.col(I2); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.86) / n, r = (t) => 2.46 + (0.64 - 2.46) * t, y = (t) => 6.1 + 4.9 * t, a = P(k, r(t0), y(t0)), b = P(k, r(t1), y(t1)), w = 0.13 * (1 - t0 * 0.5), A = ((k + 0.5) / 8) * TAU, tx = -Math.sin(A) * w, tz = Math.cos(A) * w, ox = Math.cos(A) * w * 1.1, oz = Math.sin(A) * w * 1.1, T = [a[0] + ox, a[1] + 0.05, a[2] + oz], U = [b[0] + ox, b[1] + 0.05, b[2] + oz]; g.quad([a[0] - tx, a[1], a[2] - tz], [b[0] - tx, b[1], b[2] - tz], U, T, c); g.quad(T, U, [b[0] + tx, b[1], b[2] + tz], [a[0] + tx, a[1], a[2] + tz], c); }
      // грань: килевидный кокошник над карнизом, рамка и рельеф или дверь
      const am = ((k + 1) / 8) * TAU, ap = 2.72 * Math.cos(PI / 8), X = Math.cos(am), Z = Math.sin(am), F = (s, y, d) => [X * (ap + d) - Z * s, y, Z * (ap + d) + X * s], kc = g.col(I2), kd = g.col("#1b1d1f"), kb = g.col("#3b3f42"), ogee = (r, y, d0, d1, c1) => { const N = 14, q = (i) => { const t = (i / N) * 2 - 1, u = Math.abs(t); return [t * r, y + r * (Math.sqrt(Math.max(0, 1 - u * u)) * 0.86 + Math.max(0, 0.22 - u) * 1.9)]; }; for (let i = 0; i < N; i++) { const [s0, y0] = q(i), [s1, y1] = q(i + 1); g.quad(F(s0, y, d1), F(s0, y0, d1), F(s1, y1, d1), F(s1, y, d1), c1); g.quad(F(s0, y0, d0), F(s1, y1, d0), F(s1, y1, d1), F(s0, y0, d1), c1); } };
      ogee(0.98, 5.98, -0.1, 0.36, kc); ogee(0.76, 6.0, 0.3, 0.40, kd); ogee(0.62, 9.0 - 1.2, -1.3, -0.62, kc); const door = k === 1, r = 0.78; const fr = (s0, s1, y0, y1, d, c1) => { g.quad(F(s0, y0, d), F(s0, y1, d), F(s1, y1, d), F(s1, y0, d), c1); g.quad(F(s0, y1, 0), F(s1, y1, 0), F(s1, y1, d), F(s0, y1, d), c1); g.quad(F(s0, y0, 0), F(s0, y1, 0), F(s0, y1, d), F(s0, y0, d), c1); g.quad(F(s1, y0, d), F(s1, y1, d), F(s1, y1, 0), F(s1, y0, 0), c1); };
      fr(-r - 0.12, -r, 1.62, 4.1, 0.12, kb); fr(r, r + 0.12, 1.62, 4.1, 0.12, kb); ogee(r + 0.12, 4.1, 0, 0.12, kb); ogee(r - 0.06, 4.12, 0.1, 0.13, kd); if (door) { fr(-r + 0.04, -0.02, 1.62, 4.05, 0.07, kc); fr(0.02, r - 0.04, 1.62, 4.05, 0.07, kc); for (const q of [-0.4, 0.4]) for (const h of [1.9, 2.7, 3.5]) fr(q - 0.24, q + 0.24, h - 0.02, h + 0.5, 0.11, kb); } else if (k % 2) for (let q = 0; q < 5; q++) fr(-r + 0.08, r - 0.08, 1.75 + q * 0.47, 2.1 + q * 0.47, 0.08, q % 2 ? kc : kb); else { const w = new THREE.Group(); w.position.set(X * (ap + 0.16), 0, Z * (ap + 0.16)); w.rotation.y = Math.atan2(X, Z); grp.add(w); man(w, k % 4 ? "soldier" : "prince", 2.15, -0.24, 1.72, 0.05, 0.3, black); man(w, "lady", 1.95, 0.34, 1.72, 0.0, -0.35, black); }
      if (k === 1) { const m = text(["Гренадеры своим товарищам,", "павшим в славном бою под Плевной"], 1.9, 0.36, "#e2b34a", own, 60), [mx, , mz] = F(0, 0, 0.46); m.position.set(mx, 5.8, mz); m.rotation.y = Math.atan2(X, Z); grp.add(m); }
    }
    g.lathe(0, 11.7, 0, [[0.42, 0], [0.62, 0.16], [0.70, 0.42], [0.62, 0.68], [0.36, 0.94], [0.14, 1.12], [0.05, 1.28]], I2, 16);
    { const y = 12.9; au.lathe(0, y, 0, [[0.05, 0], [0.13, 0.08], [0.13, 0.18], [0.04, 0.26]], "#e2b34a", 10); for (const [w, h, t] of [[0.07, 1.35, 0], [0.62, 0.07, 0.72], [0.32, 0.07, 1.02], [0.36, 0.07, 0.36]]) au.box(0, y + 0.2 + t, 0, w, h, 0.07, "#e2b34a"); }
    // чугунные тумбы с кружками для сбора в пользу увечных
    for (const [x, z] of [[-3.3, 3.3], [3.3, 3.3], [-3.3, -3.3], [3.3, -3.3]]) g.lathe(x, 0.66, z, [[0.3, -0.5], [0.3, -0.3], [0.2, -0.2], [0.2, 0.75], [0.3, 0.85], [0.3, 1.05], [0.12, 1.25], [0, 1.3]], I2, 8);
    yield; grp.add(solid(g, iron)); yield; grp.add(solid(st, street.stone), solid(au, gold)); return true;
  }

  // ───────── Пётр I на стрелке: колонна из ростров, корабль и мачта, всего 98 м ─────────
  function* peter(grp) {
    const g = S(), au = S(), st = S(), C = "#ffffff"; grp.position.set(-575, 0, 1488.2); grp.rotation.y = PI + 0.25;
    // нос корабля: шпангоуты от корня к форштевню; вытянут по +z от точки, развёрнут на a
    const prow = (x, y, z, a, len, w, h, rise, both = 0) => { const c = g.col(C), N = 10, cs = Math.cos(a), sn = Math.sin(a), R = (q) => [x + q[0] * cs + q[2] * sn, y + q[1], z - q[0] * sn + q[2] * cs], sec = (s) => { const u = Math.abs(s), hw = (w / 2) * Math.sqrt(Math.max(0.0004, 1 - u ** 2.4)) * (both && s < 0 ? Math.max(0.55, 1) : 1), top = rise * u * u, bot = -h + (h + top) * 0.72 * u ** 3; return [[hw, top], [hw * 1.05, top - (top - bot) * 0.3], [hw * 0.72, top - (top - bot) * 0.72], [0, bot], [-hw * 0.72, top - (top - bot) * 0.72], [-hw * 1.05, top - (top - bot) * 0.3], [-hw, top]].map(([p, q]) => [p, q, s * len]); }; for (let i = both ? -N : 0; i < N; i++) { const A = sec(i / N), B = sec((i + 1) / N); for (let k = 0; k < 6; k++) g.quad(R(A[k]), R(A[k + 1]), R(B[k + 1]), R(B[k]), c); g.quad(R([A[0][0], A[0][1] - 0.02, A[0][2]]), R([B[0][0], B[0][1] - 0.02, B[0][2]]), R([B[6][0], B[6][1] - 0.02, B[6][2]]), R([A[6][0], A[6][1] - 0.02, A[6][2]]), c); } };
    const rod = (a, b, r0, r1 = r0, t = g, n = 6) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map((e) => e / l), v = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], p = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], pl = Math.hypot(...p), e1 = p.map((e) => e / pl), e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]], c = t.col(t === au ? "#e2b34a" : C), Q = (o, r, k) => { const q = (k / n) * TAU; return [0, 1, 2].map((i) => o[i] + (e1[i] * Math.cos(q) + e2[i] * Math.sin(q)) * r); }; for (let k = 0; k < n; k++) t.quad(Q(a, r0, k), Q(a, r0, k + 1), Q(b, r1, k + 1), Q(b, r1, k), c); };
    // остров, барабан, ствол
    st.lathe(0, -1.5, 0, [[13, 0], [12.4, 2.6], [11.6, 2.8], [11.6, 3.3], [0, 3.3]], "#8d8a86", 40); g.lathe(0, 1.8, 0, [[7.6, 0], [7.6, 1.0], [6.6, 1.4], [6.2, 3.2], [6.8, 3.7], [6.8, 4.4], [5.2, 4.8]], C, 32, 1, 1); g.lathe(0, 6.4, 0, [[4.7, 0], [4.2, 14], [3.8, 27], [3.6, 38], [4.6, 40.2], [5.4, 41.2]], C, 20);
    const flag = (x, y, z, a, k = 1) => { rod([x, y, z], [x, y + 3.4 * k, z], 0.09 * k, 0.05 * k); const c = au.col("#e2b34a"), n = 6; for (let i = 0; i < n; i++) for (const f of [1, -1]) { const P = (t, h) => { const s = t * 2.4 * k, b = Math.sin(t * 5) * 0.16 * k; return [x + Math.sin(a) * s + Math.cos(a) * b, y + (3.3 - h * 1.4) * k, z + Math.cos(a) * s - Math.sin(a) * b]; }, q = [P(i / n, 0), P(i / n, 1), P((i + 1) / n, 1), P((i + 1) / n, 0)]; au.quad(...(f > 0 ? q : q.reverse()), c); } };
    yield; for (const [i, [y, L, o]] of [[13, 7.6, 0], [20.5, 7.0, 1], [27.5, 6.4, 0], [34, 5.9, 1], [40, 5.4, 0]].entries()) { for (let k = 0; k < 4; k++) { yield; const a = (k / 4) * TAU + (o ? PI / 4 : 0) + 0.2, r = 2.6; prow(Math.sin(a) * r, y, Math.cos(a) * r, a, L, 4.2 - i * 0.25, 4.6 - i * 0.2, 1.7); flag(Math.sin(a) * (r + L * 0.72), y + 0.7, Math.cos(a) * (r + L * 0.72), a + PI, 0.95 - i * 0.05); } g.lathe(0, y - 4.4, 0, [[4.5 - i * 0.18, 0], [5.0 - i * 0.18, 0.3], [5.0 - i * 0.18, 0.8], [4.4 - i * 0.18, 1.1]], C, 20); }
    yield;
    // корабль
    const Y = 54.2; prow(0, Y, 0, 0, 14.5, 9.4, 7.2, 2.6, 1); g.box(0, Y - 0.35, 0, 7.4, 0.35, 21, C); g.box(0, Y, -9.8, 7.0, 3.0, 6.2, C, 0.92, 0.9); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) rod([s * 4.4 * Math.sqrt(1 - ((i - 4) / 6.4) ** 2), Y + 0.1, (i - 4) * 2.3], [s * 4.4 * Math.sqrt(1 - ((i - 4) / 6.4) ** 2), Y + 1.3, (i - 4) * 2.3], 0.12); rod([0, Y + 2.0, 12.5], [0, Y + 6.2, 23], 0.42, 0.16);
    yield; const M = -3.4, top = 95.5; rod([0, Y, M], [0, 75, M], 0.72, 0.5, g, 12); rod([0, 75, M], [0, top, M], 0.46, 0.14, g, 10); g.lathe(0, 73.4, M, [[0.6, 0], [1.9, 0.8], [2.0, 1.7], [1.8, 1.7], [1.7, 0.9]], C, 16); flag(0, top - 2.6, M, 1.0, 1.5);
    for (const [y, w, r] of [[69, 21, 0.95], [79.5, 16.5, 0.8], [88, 11, 0.6]]) { yield; rod([-w / 2, y, M + 0.7], [w / 2, y, M + 0.7], 0.24, 0.24, g, 8); const n = 11; for (let i = 0; i < n; i++) { const x0 = -w * 0.46 + (w * 0.92 * i) / n, x1 = -w * 0.46 + (w * 0.92 * (i + 1)) / n, m = (x0 + x1) / 2; rod([x0, y - r * 0.8, M + 0.8], [m, y - r * 0.95, M + 0.8], r * 0.62, r, g, 9); rod([m, y - r * 0.95, M + 0.8], [x1, y - r * 0.8, M + 0.8], r, r * 0.62, g, 9); } }
    for (const s of [-1, 1]) { yield; const A = []; for (let i = 0; i < 5; i++) { const a = [s * 4.4, Y + 0.6, M - 3.6 + i * 1.8], b = [s * 1.2, 73.6, M]; rod(a, b, 0.07, 0.05, g, 4); A.push([a, b]); } for (let q = 1; q < 11; q++) { const t = q / 11, L = (e) => e[0].map((v, i) => v + (e[1][i] - v) * t); rod(L(A[0]), L(A[4]), 0.05, 0.05, g, 3); } rod([s * 1.6, 75.2, M], [0, 91, M], 0.05, 0.04, g, 4); } rod([0, 74, M], [0, Y + 5.6, 21.5], 0.07, 0.07, g, 4); rod([0, 74, M], [0, Y + 3.4, -13], 0.07, 0.07, g, 4);
    yield; // сам Пётр у штурвала, в руке золотой свиток
    man(grp, "peter2", 18, 0.4, Y, 2.4); into(g, new THREE.TorusGeometry(2.3, 0.2, 8, 28).translate(-3.3, Y + 6.4, 5.0), C); for (let q = 0; q < 4; q++) into(g, new THREE.BoxGeometry(0.2, 5.6, 0.2).rotateZ((q / 4) * PI).translate(-3.3, Y + 6.4, 5.0), C); g.box(-3.3, Y, 4.6, 0.7, 6.4, 0.7, C, 0.7); into(au, new THREE.CylinderGeometry(0.42, 0.42, 3.4, 14).rotateZ(0.9).translate(3.4, Y + 11.4, 5.4), "#e2b34a");
    yield; grp.add(solid(g, cast, { ao: 0.88 })); yield; grp.add(solid(au, gold), solid(st, street.stone)); return true;
  }

  // что, где и с какого расстояния видно
  const list = [{ x: 82.9, z: -863.4, far: 620, make: quadriga, key: "памятник quadriga" }, { x: -6102.1, z: 1692.35, far: 1500, make: arch, key: "памятник arch" }, { x: 857.4, z: -520.8, far: 420, make: plevna, key: "памятник plevna" }, { x: -575, z: 1488.2, far: 2600, make: peter, key: "памятник peter" }];
  function update(P) {
    white.emissiveIntensity = TX.U.uNight.value * 0.5;
    for (const m of list) {
      const d = Math.hypot(P.x - m.x, P.z - m.z);
      if (!m.grp && d < m.far && street.figs && !chores.has(m.key)) { // строится по кусочкам (chores.js): Пётр целиком занимал почти двадцать миллисекунд
        const grp = new THREE.Group(), own = []; chores.add(m.key, 0.8, m.make(grp, own), (ok) => { if (!ok) return; m.grp = grp; m.own = own; root.add(grp); grp.updateMatrixWorld(true); grp.traverse((o) => { if (!o.isLOD) o.matrixAutoUpdate = false; }); scene.userData.pre = true; });
      }
      else if (m.grp && d > m.far * 1.25) { root.remove(m.grp); m.grp.traverse((o) => { if (o.isMesh && o.geometry.attributes.color) o.geometry.dispose(); }); for (const q of m.own) q.dispose(); m.grp = null; }
    }
  }
  return { update, list, root };
}
