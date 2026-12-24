// Мотоцикл и прокатный самокат: рама, мотор, вилка, колёса, приборы, и посадка: герой сам держится за руль и стоит на подножках.
// Свои оси: x вправо, y вверх, z назад, смотрят в −z, земля y = 0.
//
// createBikes(THREE, { reach, grip }) → { build(kind, paint) → { g, sit(man, o) }, setEnv(env), dispose(g) }
import { createForms } from "./forms.js";

export function createBikes(THREE, { reach, grip }) {
  const { soft, tube, rod, spin, hull, set, V3, clamp, TAU } = createForms(THREE), std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    rub: std({ color: "#17181a", roughness: 0.92 }), satin: std({ color: "#1b1c1f", roughness: 0.48, metalness: 0.35 }), gloss: std({ color: "#0b0c0e", roughness: 0.14, metalness: 0.2 }), steel: std({ color: "#c9ccd1", roughness: 0.22, metalness: 1 }), alu: std({ color: "#8f949b", roughness: 0.42, metalness: 0.9 }),
    engine: std({ color: "#565b62", roughness: 0.46, metalness: 0.8 }), gold: std({ color: "#c39a4a", roughness: 0.26, metalness: 1 }), seat: std({ color: "#131315", roughness: 0.78 }), spring: std({ color: "#e8b21c", roughness: 0.4, metalness: 0.2 }), red: std({ color: "#b3231c", roughness: 0.35, metalness: 0.3 }),
    lamp: std({ color: "#ffffff", emissive: "#fff4d8", emissiveIntensity: 2.6 }), tail: std({ color: "#5a0a08", emissive: "#ff2616", emissiveIntensity: 1.1 }), mirror: std({ color: "#aab4be", roughness: 0.05, metalness: 1 }), mat: std({ color: "#222326", roughness: 0.95 }), lime: std({ color: "#8fd43a", roughness: 0.42 }), white: std({ color: "#eceeec", roughness: 0.5 }), amber: std({ color: "#7a3c00", emissive: "#ff8a1c", emissiveIntensity: 0.5 }),
  };
  let env = null; const paints = new Map();
  const paint = (c) => { let m = paints.get(c); if (!m) { m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env }); paints.set(c, m); } return m; };
  const SHINY = [M.steel, M.gloss, M.alu, M.gold, M.mirror, M.satin, M.engine];
  function setEnv(e) { env = e; for (const m of [...SHINY, ...paints.values()]) { m.envMap = e; m.needsUpdate = true; } }

  // дуга крыла над колесом
function fender(R, w, a0, a1, y, z, t = 0.004) {
    const P = [], U = [], I = [], n = 28, m = 8; for (const k0 of [t, 0]) { const base = P.length / 3; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, W = w * (0.78 + 0.22 * Math.sin((i / n) * Math.PI) ** 0.35); for (let j = 0; j <= m; j++) { const u = (j / m) * 2 - 1, r = R + k0 - 0.030 * Math.abs(u) ** 3; P.push(u * W / 2, y + Math.cos(a) * r, z - Math.sin(a) * r); U.push(j / m, i / n); if (i && j) { const q = base + (i - 1) * (m + 1) + j - 1, s = base + i * (m + 1) + j - 1; k0 ? I.push(q, q + 1, s, s, q + 1, s + 1) : I.push(q, s, q + 1, s, s + 1, q + 1); } } } }
    const k = (n + 1) * (m + 1), rim = (a, b) => I.push(a, b, a + k, b, b + k, a + k); for (let i = 0; i < n; i++) { rim(i * (m + 1), (i + 1) * (m + 1)); rim((i + 1) * (m + 1) + m, i * (m + 1) + m); } for (let j = 0; j < m; j++) { rim(j + 1, j); rim(n * (m + 1) + j, n * (m + 1) + j + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }

  // ───────── колёса ─────────
  function motoWheel(R, W, front) {
    const g = new THREE.Group(), a = set(), rr = 0.216, tire = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * 2 - 1, u = Math.abs(t); tire.push([R - 0.52 * W * (1 - Math.sqrt(Math.max(0, 1 - u * u * 0.93))), t * W * 0.5]); }
    a(spin([[rr, -W * 0.36], [rr + 0.012, -W * 0.43], [R - 0.05, -W * 0.51], ...tire, [R - 0.05, W * 0.51], [rr + 0.012, W * 0.43], [rr, W * 0.36]], 64), M.rub);
    for (const x of [-0.27, -0.09, 0.09, 0.27]) a(spin([[R - 0.52 * W * (1 - Math.sqrt(1 - 4 * x * x * 0.93)) + 0.0006, x * W - 0.0018], [R - 0.52 * W * (1 - Math.sqrt(1 - 4 * x * x * 0.93)) + 0.0006, x * W + 0.0018]], 64), M.gloss); // канавки
    a(spin([[rr + 0.004, -W * 0.40], [rr - 0.004, -W * 0.41], [rr - 0.018, -W * 0.33], [rr - 0.022, -W * 0.10], [rr - 0.022, W * 0.10], [rr - 0.018, W * 0.33], [rr - 0.004, W * 0.41], [rr + 0.004, W * 0.40]], 64), M.gloss); a(spin([[rr + 0.001, W * 0.415], [rr - 0.005, W * 0.418]], 64), M.red); a(spin([[rr - 0.005, -W * 0.418], [rr + 0.001, -W * 0.415]], 64), M.red);
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const t = (k / 5) * TAU + s * 0.10, t2 = t + s * 0.17; a(rod([0, Math.cos(t) * 0.034, Math.sin(t) * 0.034], [0, Math.cos(t2) * (rr - 0.02), Math.sin(t2) * (rr - 0.02)], 0.0125, 0.0095, 10), M.gloss); }
    a(spin([[0.0, -0.052], [0.030, -0.052], [0.040, -0.040], [0.034, 0], [0.040, 0.040], [0.030, 0.052], [0.0, 0.052]], 28), M.satin);
    for (const x of front ? [-0.062, 0.062] : [0.066]) { const D = front ? 0.155 : 0.115; a(spin([[D - 0.036, x - 0.0025], [D, x - 0.0025], [D, x + 0.0025], [D - 0.036, x + 0.0025], [D - 0.036, x - 0.0025]], 56), M.steel); for (let k = 0; k < 7; k++) { const t = (k / 7) * TAU, t2 = t + 0.22; a(rod([x - Math.sign(x) * 0.008, Math.cos(t) * 0.040, Math.sin(t) * 0.040], [x, Math.cos(t2) * (D - 0.034), Math.sin(t2) * (D - 0.034)], 0.0062, 0.0050, 8), M.gold); } a(spin([[0.052, x - 0.006], [0.054, x], [0.052, x + 0.006], [0.040, x + 0.006], [0.040, x - 0.006], [0.052, x - 0.006]], 28), M.gold); for (let k = 0; k < 30; k++) { const t = k * 2.399, r = D - 0.008 - ((k * 7) % 5) * 0.0052; a(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0056, 6).rotateZ(Math.PI / 2), M.gloss, x, Math.cos(t) * r, Math.sin(t) * r); } }
    if (!front) { a(spin([[0.02, -0.082], [0.096, -0.082], [0.100, -0.080], [0.096, -0.078], [0.02, -0.078]], 44), M.gold); }
    a.done(g); return g;
  }
  function smallWheel(R, W) {
    const g = new THREE.Group(), a = set(), T = []; for (let i = 0; i <= 8; i++) { const t = (i / 8) * 2 - 1; T.push([R - 0.4 * W * (1 - Math.sqrt(Math.max(0, 1 - t * t * 0.9))), t * W * 0.5]); }
    a(spin([[R * 0.62, -W * 0.44], ...T, [R * 0.62, W * 0.44]], 40), M.rub); a(spin([[R * 0.64, -W * 0.40], [R * 0.60, -W * 0.46], [R * 0.52, -W * 0.40], [R * 0.2, -W * 0.52], [0, -W * 0.52]], 36), M.satin); a(spin([[0, W * 0.52], [R * 0.2, W * 0.52], [R * 0.52, W * 0.40], [R * 0.60, W * 0.46], [R * 0.64, W * 0.40]], 36), M.satin);
    for (let k = 0; k < 6; k++) { const t = (k / 6) * TAU; for (const s of [-1, 1]) a(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 6).rotateZ(Math.PI / 2), M.steel, s * W * 0.5, Math.cos(t) * R * 0.33, Math.sin(t) * R * 0.33); } a.done(g); return g;
  }

  // ───────── приборка: скорость, передача, заряд ─────────
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 144; const cc = cv.getContext("2d"), cvT = new THREE.CanvasTexture(cv); cvT.colorSpace = THREE.SRGBColorSpace; const scr = new THREE.MeshBasicMaterial({ map: cvT, toneMapped: false }); let drawn = "";
  function dial(v, small) {
    const kmh = Math.abs(Math.round(v * 3.6 * (small ? 0.9 : 1.9))), gr = v < -0.3 ? "R" : Math.abs(v) < 0.4 ? "N" : String(Math.min(6, 1 + Math.floor(Math.abs(v) / 3.6))), key = kmh + gr + small; if (key === drawn) return; drawn = key; const c = cc; c.fillStyle = "#06080b"; c.fillRect(0, 0, 256, 144); const F = '"Oswald", "Arial Narrow", sans-serif';
    const k = clamp(small ? kmh / 30 : ((Math.abs(v) / 3.6) % 1) * 0.7 + 0.2, 0.04, 1); for (let i = 0; i < 24; i++) { c.fillStyle = i / 24 < k ? (i > 19 ? "#ff4a2e" : "#c6ff2e") : "#1b222b"; c.fillRect(12 + i * 9.8, 12, 7.4, 14); }
    c.fillStyle = "#ffffff"; c.textAlign = "center"; c.font = "600 78px " + F; c.fillText(String(kmh), small ? 128 : 100, 108); c.font = "500 17px " + F; c.fillStyle = "#8b97a6"; c.fillText("км/ч", small ? 128 : 100, 132); if (!small) { c.fillStyle = "#c6ff2e"; c.font = "600 66px " + F; c.fillText(gr, 212, 104); } cvT.needsUpdate = true;
  }

  // ───────── мотоцикл ─────────
  const HEAD = [0, 0.905, -0.435], RAKE = Math.atan2(0.285, 0.62); // ось руля: от передней оси вверх и назад
  function moto(color) {
    const g = new THREE.Group(), body = new THREE.Group(), a = set(), pnt = paint(color); g.add(body);
    // рама: трубы от рулевой колонки к маятнику
    a(rod([0, 0.80, -0.482], [0, 0.965, -0.408], 0.030), M.satin);
    for (const s of [-1, 1]) {
      a(tube([[s * 0.024, 0.90, -0.42], [s * 0.115, 0.815, -0.24], [s * 0.130, 0.70, 0.02], [s * 0.112, 0.50, 0.20]], 0.0165, 26), M.satin); a(tube([[s * 0.024, 0.83, -0.45], [s * 0.120, 0.68, -0.26], [s * 0.128, 0.58, -0.04]], 0.0135, 18), M.satin); a(rod([s * 0.123, 0.775, -0.16], [s * 0.124, 0.64, -0.17], 0.0105), M.satin); a(rod([s * 0.124, 0.64, -0.17], [s * 0.130, 0.735, -0.02], 0.0105), M.satin);
      a(tube([[s * 0.100, 0.70, 0.06], [s * 0.090, 0.80, 0.36], [s * 0.060, 0.90, 0.70]], 0.0115, 18), M.satin); a(tube([[s * 0.108, 0.54, 0.19], [s * 0.088, 0.68, 0.36], [s * 0.070, 0.85, 0.56]], 0.0105, 16), M.satin);
      // маятник, подножки, рычаги
      a(hull([[0.16, 0.455, 0.018, 0.030, 4, s * 0.100], [0.34, 0.445, 0.019, 0.040, 4, s * 0.108], [0.56, 0.375, 0.016, 0.030, 4, s * 0.118], [0.74, 0.315, 0.013, 0.026, 4, s * 0.120], [0.79, 0.312, 0.008, 0.016, 4, s * 0.120]], 30, 18), M.alu); a(new THREE.CylinderGeometry(0.020, 0.020, 0.012, 6).rotateZ(Math.PI / 2), M.steel, s * 0.138, 0.315, 0.72);
      a(soft(0.010, 0.125, 0.075, 0.004), M.alu, s * 0.128, 0.42, 0.245, -0.35); a(rod([s * 0.13, 0.372, 0.235], [s * 0.225, 0.372, 0.235], 0.0125), M.steel); a(rod([s * 0.150, 0.385, 0.235], [s * 0.224, 0.385, 0.235], 0.0115), M.rub); a(tube([[s * 0.145, 0.365, 0.235], [s * 0.150, 0.350, 0.13], [s * 0.155, 0.362, 0.06]], 0.006, 12, 8), M.steel); a(rod([s * 0.150, 0.362, 0.06], [s * 0.195, 0.362, 0.055], 0.0085), M.rub);
      a(tube([[s * 0.085, 0.60, 0.44], [s * 0.120, 0.52, 0.47], [s * 0.128, 0.50, 0.50]], 0.008, 10, 8), M.satin); a(rod([s * 0.125, 0.50, 0.50], [s * 0.200, 0.505, 0.50], 0.0105), M.rub);
      // боковины у радиатора крашеные, внутри чёрная сетка
      a(hull([[-0.545, 0.822, 0.003, 0.008, 3, s * 0.158], [-0.490, 0.800, 0.011, 0.042, 3, s * 0.170], [-0.400, 0.775, 0.017, 0.074, 3, s * 0.180], [-0.280, 0.772, 0.018, 0.084, 3, s * 0.180], [-0.150, 0.806, 0.015, 0.062, 3, s * 0.166], [-0.030, 0.836, 0.005, 0.022, 3, s * 0.138]], 40, 22), pnt); a(hull([[-0.500, 0.700, 0.004, 0.010, 3, s * 0.146], [-0.430, 0.672, 0.012, 0.044, 3, s * 0.160], [-0.330, 0.645, 0.014, 0.060, 3, s * 0.164], [-0.230, 0.655, 0.008, 0.030, 3, s * 0.152]], 24, 16), M.satin); a(hull([[-0.47, 0.60, 0.006, 0.030, 3, s * 0.142], [-0.36, 0.62, 0.012, 0.055, 3, s * 0.156], [-0.20, 0.70, 0.010, 0.045, 3, s * 0.158]], 22, 14), M.gloss);
      a(new THREE.SphereGeometry(0.016, 12, 8).scale(0.6, 0.7, 1.9), M.amber, s * 0.176, 0.80, -0.475);
    }
    a(rod([-0.14, 0.455, 0.20], [0.14, 0.455, 0.20], 0.018), M.steel); a(rod([-0.135, 0.315, 0.72], [0.135, 0.315, 0.72], 0.012), M.steel);
    // мотор: картер, цилиндры с рёбрами, крышки, поддон
    a(soft(0.290, 0.215, 0.360, 0.045, 5), M.engine, 0, 0.415, 0.015); a(soft(0.245, 0.120, 0.200, 0.025, 4), M.engine, 0, 0.545, 0.060); a(soft(0.265, 0.205, 0.165, 0.018, 4), M.engine, 0, 0.590, -0.160, 0.42); for (let i = 0; i < 8; i++) { const t = i / 7; a(soft(0.292, 0.0052, 0.190, 0.002, 2), M.alu, 0, 0.525 + t * 0.125, -0.132 - t * 0.056, 0.42); } a(soft(0.270, 0.070, 0.180, 0.024, 4), M.satin, 0, 0.705, -0.212, 0.42);
    for (const s of [-1, 1]) { a(spin([[0.0, 0.026], [0.060, 0.026], [0.078, 0.018], [0.086, 0], [0.086, -0.02]].map(([r, x]) => [r, x]), 40), s > 0 ? M.alu : M.satin, s * 0.146, 0.420, 0.055, 0, s > 0 ? 0 : Math.PI); a(spin([[0.0, 0.020], [0.040, 0.020], [0.052, 0.010], [0.056, -0.02]], 32), M.satin, s * 0.146, 0.405, -0.095, 0, s > 0 ? 0 : Math.PI); a(spin([[0, 0.029], [0.022, 0.029], [0.024, 0.024]], 24), M.gold, s * 0.146, 0.420, 0.055, 0, s > 0 ? 0 : Math.PI); for (let k = 0; k < 7; k++) { const t = (k / 7) * TAU; a(new THREE.CylinderGeometry(0.0048, 0.0048, 0.008, 6).rotateZ(Math.PI / 2), M.steel, s * 0.166, 0.420 + Math.cos(t) * 0.074, 0.055 + Math.sin(t) * 0.074); } }
    a(soft(0.200, 0.075, 0.250, 0.03, 4), M.satin, 0, 0.292, 0.02); a(hull([[-0.27, 0.330, 0.045, 0.016, 3], [-0.17, 0.285, 0.105, 0.036, 3], [0.03, 0.262, 0.112, 0.038, 3], [0.20, 0.290, 0.075, 0.024, 3]], 26, 20), pnt);
    // радиатор
    a(soft(0.265, 0.250, 0.030, 0.008, 3), M.satin, 0, 0.640, -0.352, 0.26); for (let i = 0; i < 26; i++) a(soft(0.228, 0.0026, 0.004, 0.001, 1), M.alu, 0, 0.540 + i * 0.0079, -0.3965 + i * 0.0021, 0.26); for (const x of [-0.055, 0, 0.055]) a(tube([[x, 0.56, -0.262], [x * 1.15, 0.50, -0.330], [x * 1.1, 0.39, -0.318], [x * 0.7 + 0.02, 0.298, -0.20], [0.055, 0.262, -0.04], [0.095, 0.262, 0.10]], 0.0165, 34, 12), M.gold);
    // глушитель справа
    a(tube([[0.090, 0.262, 0.08], [0.135, 0.300, 0.24], [0.170, 0.400, 0.38]], 0.023, 16, 14), M.steel); a(hull([[0.36, 0.392, 0.030, 0.030, 2.6, 0.172], [0.42, 0.430, 0.046, 0.054, 3, 0.180], [0.62, 0.520, 0.048, 0.060, 3, 0.186], [0.735, 0.572, 0.040, 0.052, 3, 0.186], [0.765, 0.586, 0.030, 0.040, 3, 0.186]], 34, 26), M.satin); a(rod([0.186, 0.578, 0.752], [0.186, 0.590, 0.782], 0.022, 0.021, 20), M.steel); a(rod([0.186, 0.5795, 0.757], [0.186, 0.5915, 0.7835], 0.0165, 0.0165, 18), M.gloss); a(soft(0.004, 0.022, 0.12, 0.0015, 2), M.steel, 0.2335, 0.490, 0.545, -0.42);
    // амортизатор и цепь
    a(rod([0, 0.735, 0.335], [0, 0.470, 0.260], 0.0145), M.steel); { const L = []; for (let i = 0; i <= 90; i++) { const t = i / 90, q = t * TAU * 6.5; L.push([Math.cos(q) * 0.031, 0.700 - t * 0.185, 0.325 - t * 0.052 + Math.sin(q) * 0.031]); } a(tube(L, 0.0062, 190, 7), M.spring); } for (const [y0, y1] of [[0.500, 0.408], [0.412, 0.222]]) a(rod([-0.080, y0, 0.170], [-0.080, y1 - 0.002, 0.715], 0.0058, 0.0058, 6), M.alu); a(soft(0.030, 0.040, 0.24, 0.010), M.satin, -0.088, 0.485, 0.345, 0.20);
    // бак, сиденье, хвост
    a(hull([[-0.400, 0.870, 0.030, 0.022, 2.4], [-0.360, 0.895, 0.092, 0.058, 2.6], [-0.270, 0.925, 0.142, 0.098, 2.7], [-0.150, 0.935, 0.148, 0.112, 2.7], [-0.030, 0.905, 0.118, 0.092, 2.6], [0.055, 0.862, 0.078, 0.056, 2.5], [0.105, 0.842, 0.052, 0.026, 2.4]], 56, 40), pnt); a(spin([[0, 0.006], [0.030, 0.006], [0.034, 0.002], [0.034, -0.012]], 32), M.steel, 0, 1.0445, -0.180, 0.03, 0, Math.PI / 2);
    for (const s of [-1, 1]) a(hull([[-0.24, 0.905, 0.003, 0.012, 3, s * 0.137], [-0.13, 0.900, 0.005, 0.040, 3, s * 0.1455], [0.00, 0.875, 0.004, 0.030, 3, s * 0.108]], 18, 12), M.seat);
    a(hull([[0.040, 0.846, 0.052, 0.022, 2.6], [0.110, 0.842, 0.082, 0.034, 3], [0.250, 0.842, 0.136, 0.040, 3.4], [0.380, 0.866, 0.140, 0.040, 3.4], [0.445, 0.905, 0.120, 0.034, 3], [0.462, 0.918, 0.090, 0.018, 3]], 44, 34), M.seat); a(hull([[0.440, 0.920, 0.070, 0.016, 3], [0.500, 0.937, 0.104, 0.026, 3.2], [0.640, 0.962, 0.092, 0.026, 3.2], [0.735, 0.982, 0.055, 0.016, 3]], 30, 28), M.seat);
    a(hull([[0.180, 0.795, 0.070, 0.020, 3], [0.330, 0.818, 0.124, 0.042, 3.2], [0.500, 0.880, 0.118, 0.046, 3.2], [0.680, 0.940, 0.088, 0.036, 3], [0.835, 0.988, 0.046, 0.015, 3], [0.858, 0.994, 0.030, 0.007, 3]], 44, 30), pnt); a(soft(0.090, 0.016, 0.014, 0.005), M.tail, 0, 0.978, 0.848, -0.3); for (const s of [-1, 1]) { a(soft(0.012, 0.040, 0.012, 0.004), M.tail, s * 0.046, 0.965, 0.835, -0.3); a(rod([s * 0.050, 0.885, 0.800], [s * 0.115, 0.885, 0.815], 0.0055, 0.0055, 8), M.satin); a(new THREE.SphereGeometry(0.014, 12, 8).scale(1.5, 0.7, 0.7), M.amber, s * 0.128, 0.885, 0.817); }
    // подкрылок и номер
    a(fender(0.345, 0.150, -1.15, 0.35, 0.315, 0.72), M.satin); a(tube([[0, 0.90, 0.78], [0, 0.80, 0.86], [0, 0.72, 0.90]], 0.010, 10, 8), M.satin); a(soft(0.200, 0.150, 0.006, 0.0025), M.gloss, 0, 0.690, 0.912, -0.22); a(soft(0.190, 0.140, 0.004, 0.0015), M.white, 0, 0.690, 0.9165, -0.22);
    a.done(body);
    // вилка, руль, фара, крыло: поворачиваются вместе
    const steer = new THREE.Group(), f = new THREE.Group(), b = set(); steer.position.set(...HEAD); steer.rotation.x = RAKE; g.add(steer); steer.add(f); const F = new THREE.Group(); F.rotation.x = -RAKE; F.position.set(0, 0, 0); f.add(F); const o = ([x, y, z]) => [x - HEAD[0], y - HEAD[1], z - HEAD[2]];
    for (const s of [-1, 1]) {
      b(rod(o([s * 0.100, 0.970, -0.4400]), o([s * 0.100, 0.560, -0.6285]), 0.0265, 0.0265, 22), M.gold); b(rod(o([s * 0.100, 0.565, -0.6265]), o([s * 0.100, 0.320, -0.7390]), 0.0205, 0.0205, 18), M.steel); b(soft(0.044, 0.110, 0.060, 0.014), M.satin, ...o([s * 0.100, 0.345, -0.722]), RAKE); b(rod(o([s * 0.118, 0.300, -0.72]), o([s * 0.128, 0.300, -0.72]), 0.016, 0.016, 6), M.steel);
      b(soft(0.026, 0.092, 0.056, 0.012), M.red, ...o([s * 0.066, 0.392, -0.600]), 0.35); for (const k of [-1, 1]) b(new THREE.CylinderGeometry(0.0095, 0.0095, 0.030, 12).rotateZ(Math.PI / 2), M.steel, ...o([s * 0.068, 0.392 + k * 0.022, -0.600 - k * 0.009])); b(tube([o([s * 0.080, 0.43, -0.60]), o([s * 0.130, 0.56, -0.56]), o([s * 0.105, 0.78, -0.46])], 0.0042, 16, 6), M.rub);
      // руль с изгибом, ручки, рычаги, зеркала
      b(tube([o([s * 0.0, 1.002, -0.405]), o([s * 0.085, 1.004, -0.405]), o([s * 0.150, 1.042, -0.400]), o([s * 0.240, 1.056, -0.378]), o([s * 0.392, 1.050, -0.332])], 0.0125, 26, 12), M.satin); b(rod(o([s * 0.262, 1.0555, -0.3715]), o([s * 0.390, 1.050, -0.3325]), 0.0175, 0.0165, 18), M.rub); b(spin([[0, 0.006], [0.0245, 0.006], [0.0245, -0.006], [0, -0.006]], 20), M.rub, ...o([s * 0.260, 1.0555, -0.372]), 0, -s * 0.28); b(rod(o([s * 0.390, 1.050, -0.3325]), o([s * 0.412, 1.049, -0.326]), 0.0165, 0.0135, 16), M.steel);
      b(soft(0.050, 0.040, 0.036, 0.009), M.satin, ...o([s * 0.226, 1.054, -0.382]), 0, -s * 0.25); b(tube([o([s * 0.214, 1.056, -0.405]), o([s * 0.262, 1.052, -0.424]), o([s * 0.330, 1.044, -0.412]), o([s * 0.386, 1.040, -0.392])], 0.0060, 18, 8), M.satin); b(soft(0.030, 0.026, 0.040, 0.008), M.satin, ...o([s * 0.198, 1.062, -0.404]));
      b(tube([o([s * 0.215, 1.070, -0.385]), o([s * 0.262, 1.130, -0.405]), o([s * 0.318, 1.172, -0.400])], 0.0058, 14, 8), M.satin); b(hull([[-0.010, 0, 0.010, 0.006, 3], [0.000, 0, 0.060, 0.034, 3], [0.016, 0, 0.064, 0.037, 3], [0.020, 0, 0.062, 0.035, 3]], 14, 26), M.gloss, ...o([s * 0.352, 1.180, -0.405]), 0, -s * 0.22); { const pl = new THREE.CircleGeometry(1, 28).scale(0.057, 0.031, 1); b(pl, M.mirror, ...o([s * 0.3565, 1.180, -0.3835]), 0, -s * 0.22); }
    }
    b(soft(0.250, 0.030, 0.070, 0.012), M.satin, ...o([0, 0.965, -0.442]), RAKE); b(soft(0.246, 0.040, 0.066, 0.014), M.satin, ...o([0, 0.790, -0.523]), RAKE); for (const s of [-1, 1]) b(soft(0.030, 0.040, 0.034, 0.008), M.alu, ...o([s * 0.045, 0.992, -0.410]));
    // фара: чёрный корпус, две полосы света и линза, сверху козырёк
    b(hull([[-0.690, 0.838, 0.060, 0.040, 3], [-0.672, 0.842, 0.100, 0.070, 3], [-0.600, 0.856, 0.118, 0.088, 3], [-0.510, 0.880, 0.086, 0.062, 3]], 30, 34), M.gloss, ...o([0, 0, 0])); for (const s of [-1, 1]) b(soft(0.074, 0.0095, 0.012, 0.004), M.lamp, ...o([s * 0.052, 0.874, -0.680]), 0, -s * 0.30, s * 0.42); b(new THREE.SphereGeometry(0.030, 24, 16).scale(1, 1, 0.45), M.lamp, ...o([0, 0.822, -0.684])); b(new THREE.TorusGeometry(0.034, 0.004, 8, 32), M.steel, ...o([0, 0.822, -0.686])); b(hull([[-0.655, 0.935, 0.030, 0.004, 3], [-0.615, 0.960, 0.082, 0.007, 3], [-0.540, 1.005, 0.092, 0.007, 3], [-0.505, 1.030, 0.070, 0.004, 3]], 20, 18), pnt, ...o([0, 0, 0]));
    b(soft(0.142, 0.084, 0.018, 0.008), M.gloss, ...o([0, 1.045, -0.500]), -0.62); b(tube([o([0, 0.985, -0.46]), o([0, 1.02, -0.49])], 0.012, 6, 8), M.satin); b(fender(0.322, 0.128, -0.55, 0.95, 0.300, -0.720), pnt, ...o([0, 0, 0])); for (const s of [-1, 1]) b(tube([o([s * 0.062, 0.560, -0.640]), o([s * 0.082, 0.470, -0.660]), o([s * 0.085, 0.400, -0.690])], 0.0065, 8, 8), M.satin);
    b.done(F); { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.122, 0.0686), scr); m.position.set(...o([0, 1.0525, -0.4915])); m.rotation.x = -0.62; F.add(m); }
    const w0 = motoWheel(0.300, 0.120, true), w1 = motoWheel(0.315, 0.180, false); w0.position.set(...o([0, 0.300, -0.72])); F.add(w0); w1.position.set(0, 0.315, 0.72); g.add(w1);
    return { g, steer: f, wheels: [[w0, 0.300], [w1, 0.315]], grips: (s) => [F, o([s * 0.326, 1.053, -0.352])], axis: (s) => new V3(s * 0.955, -0.04, 0.294), pegs: (s) => [s * 0.176, 0.386, 0.235], hips: [0, 0.905, 0.205], lean: 1 };
  }

  // ───────── прокатный самокат ─────────
  const SH = [0, 0.245, -0.395], SR = 0.205;
  function scooter() {
    const g = new THREE.Group(), a = set(), body = new THREE.Group(); g.add(body);
    a(hull([[-0.300, 0.152, 0.048, 0.026, 4], [-0.250, 0.150, 0.082, 0.030, 5], [0.000, 0.148, 0.088, 0.030, 6], [0.250, 0.150, 0.082, 0.030, 5], [0.330, 0.156, 0.046, 0.026, 4]], 40, 30), M.lime); a(soft(0.150, 0.006, 0.500, 0.0028, 3), M.mat, 0, 0.1795, -0.005); for (let i = 0; i < 17; i++) a(soft(0.134, 0.004, 0.010, 0.0015, 1), M.rub, 0, 0.1835, -0.22 + i * 0.0268); for (const s of [-1, 1]) { a(soft(0.004, 0.016, 0.30, 0.0015, 2), M.white, s * 0.0875, 0.148, 0); a(rod([s * 0.036, 0.140, 0.310], [s * 0.040, 0.115, 0.450], 0.0125), M.satin); }
    // рулевая: дуга от деки к колонке
    a(hull([[-0.420, 0.258, 0.030, 0.046, 4], [-0.370, 0.222, 0.036, 0.048, 4], [-0.310, 0.168, 0.044, 0.034, 4], [-0.250, 0.152, 0.040, 0.022, 4]], 24, 22), M.lime); a(fender(0.128, 0.064, -1.25, 0.95, 0.115, 0.450), M.satin); a(soft(0.044, 0.014, 0.010, 0.004), M.tail, 0, 0.226, 0.518, -0.7); a(tube([[-0.05, 0.128, 0.02], [-0.095, 0.10, 0.05], [-0.150, 0.118, 0.10]], 0.006, 10, 8), M.steel); a.done(body);
    const steer = new THREE.Group(), f = new THREE.Group(), F = new THREE.Group(), b = set(), o = ([x, y, z]) => [x - SH[0], y - SH[1], z - SH[2]]; steer.position.set(...SH); steer.rotation.x = SR; g.add(steer); steer.add(f); F.rotation.x = -SR; f.add(F); const top = [0, 1.130, -0.212];
    b(rod(o([0, 0.200, -0.405]), o([0, 1.085, -0.221]), 0.0285, 0.0215, 24), M.satin); b(rod(o([0, 0.42, -0.359]), o([0, 0.80, -0.280]), 0.0288, 0.0265, 24), M.lime); b(rod(o([0, 0.195, -0.406]), o([0, 0.300, -0.384]), 0.034, 0.034, 24), M.gloss); b(soft(0.060, 0.050, 0.070, 0.016), M.satin, ...o(top), SR); b(soft(0.062, 0.012, 0.074, 0.004), M.gloss, ...o([0, 1.1585, -0.206]), SR);
    for (const s of [-1, 1]) { b(tube([o([0, 1.130, -0.214]), o([s * 0.10, 1.134, -0.212]), o([s * 0.262, 1.128, -0.186])], 0.0125, 18, 12), M.satin); b(rod(o([s * 0.150, 1.1335, -0.2045]), o([s * 0.262, 1.128, -0.186]), 0.0168, 0.0160, 16), M.rub); b(tube([o([s * 0.120, 1.136, -0.226]), o([s * 0.160, 1.128, -0.248]), o([s * 0.238, 1.118, -0.226])], 0.0050, 12, 8), M.steel); b(soft(0.030, 0.030, 0.030, 0.007), M.satin, ...o([s * 0.124, 1.133, -0.212])); b(rod(o([s * 0.034, 0.215, -0.402]), o([s * 0.040, 0.115, -0.450]), 0.0125, 0.012, 12), M.satin); }
    b(soft(0.030, 0.012, 0.012, 0.004), M.red, ...o([0.142, 1.152, -0.202])); b(hull([[-0.310, 0.985, 0.014, 0.014, 3], [-0.300, 0.985, 0.024, 0.022, 3], [-0.262, 0.985, 0.022, 0.020, 3]], 12, 20), M.gloss, ...o([0, 0, 0.005])); b(new THREE.SphereGeometry(0.016, 16, 10).scale(1, 1, 0.4), M.lamp, ...o([0, 0.985, -0.306])); b(fender(0.128, 0.064, -0.95, 1.05, 0.115, -0.450), M.satin, ...o([0, 0, 0])); b(tube([o([0.03, 1.12, -0.23]), o([0.05, 1.02, -0.29]), o([0.028, 0.86, -0.285])], 0.0038, 14, 6), M.rub); b.done(F);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.058), scr); m.position.set(...o([0, 1.1655, -0.2065])); m.rotation.x = -Math.PI / 2 + SR; F.add(m); }
    const w0 = smallWheel(0.115, 0.052), w1 = smallWheel(0.115, 0.052); w0.position.set(...o([0, 0.115, -0.450])); F.add(w0); w1.position.set(0, 0.115, 0.450); g.add(w1);
    return { g, steer: f, wheels: [[w0, 0.115], [w1, 0.115]], grips: (s) => [F, o([s * 0.208, 1.131, -0.195])], axis: (s) => new V3(s * 0.985, -0.03, 0.165), stand: true, small: true };
  }

  // ───────── шлем: скорлупа с подбородком, тёмный визор, кромка снизу ─────────
  function helmet(color) {
    const g = new THREE.Group(), a = set(), pnt = paint(color), at = (th, ph, k = 1) => { // th от лица вбок, ph вверх
      const c = Math.cos(ph), dx = Math.sin(th) * c, dy = Math.sin(ph), dz = -Math.cos(th) * c, chin = Math.max(0, -dz) ** 2 * Math.max(0, -dy + 0.15) * 0.042, back = Math.max(0, dz) * 0.010; return [dx * 0.121 * k, dy * 0.148 * k, dz * (0.140 + chin + back) * k - 0.004]; };
    const patchOf = (t0, t1, p0, p1, n, m, k, skip) => { const P = [], U = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const th = t0 + ((t1 - t0) * i) / n, ph = p0 + (((typeof p1 === "function" ? p1(th) : p1) - p0) * j) / m; P.push(...at(th, ph, typeof k === "function" ? k(th, ph) : k)); U.push(i / n, j / m); if (i && j && !(skip && skip(th - (t1 - t0) / n / 2, ph - (p1 - p0) / m / 2))) { const q = (i - 1) * (m + 1) + j - 1, r = i * (m + 1) + j - 1; I.push(q, q + 1, r, r, q + 1, r + 1); } } const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); return G; };
    const win = (th, ph) => Math.abs(th) < 1.30 && ph > -0.20 && ph < 0.50 - Math.abs(th) * 0.06, y = 0.074;
    a(patchOf(-Math.PI, Math.PI, -0.86, 1.5, 96, 60, 1, win), pnt, 0, y, -0.012); a(patchOf(-1.42, 1.42, -0.265, (th) => 0.575 - Math.abs(th) * 0.075, 44, 20, 1.013), M.gloss, 0, y, -0.012); // визор
    { const L = []; for (let i = 0; i < 48; i++) { const p = at((i / 48) * TAU, -0.86, 1); L.push(new V3(p[0], p[1], p[2])); } a(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, true), 96, 0.0085, 8, true), M.rub, 0, y, -0.012); }
    for (const s of [-1, 1]) { a(spin([[0, 0.006], [0.020, 0.006], [0.024, 0], [0.024, -0.01]], 24), M.satin, s * 0.119, y + 0.028, 0.006, 0, s > 0 ? 0 : Math.PI); a(hull([[-0.05, 0, 0.004, 0.004, 3], [-0.02, 0, 0.010, 0.008, 3], [0.05, -0.002, 0.012, 0.008, 3], [0.07, -0.004, 0.006, 0.004, 3]], 14, 12), M.gloss, s * 0.055, y + 0.140, -0.02, -0.12); }
    a(patchOf(-0.30, 0.30, -0.60, -0.44, 10, 5, 1.008), M.satin, 0, y, -0.012); a.done(g); return g; // воздухозаборник на подбородке
  }

  // ───────── посадка ─────────
  const T = new V3(), H = new V3(), d = new V3(), up = new V3(), n = new V3(), pm = new V3(), X = new V3(), Y = new V3(), Z = new V3(), pole = new V3(), u = new V3(), w = new V3(), fr = new V3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), eu = new THREE.Euler(0, 0, 0, "YXZ");
  // нога: бедро и голень до точки щиколотки, колено смотрит в сторону pole, ступня по q (всё в осях мира)
  function leg(man, i, ankle, pl, q) {
    const L = man.legs[i], K = man.knees[i], par = L.parent, A = Math.abs(K.position.y), B = Math.abs(man.feet[i].position.y); par.updateWorldMatrix(true, false); H.copy(L.position); T.copy(ankle); par.worldToLocal(T); par.getWorldQuaternion(q0); pole.copy(pl).applyQuaternion(q1.copy(q0).invert());
    d.copy(T).sub(H); const D = clamp(d.length(), Math.abs(A - B) + 0.01, A + B - 0.004); d.normalize(); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1), sa = Math.sqrt(1 - ca * ca);
    u.copy(d).multiplyScalar(ca).addScaledVector(pole, sa); w.copy(d).multiplyScalar(D).addScaledVector(u, -A).normalize(); fr.copy(pole).addScaledVector(u, -pole.dot(u)).normalize(); Y.copy(u).negate(); Z.copy(fr).negate(); X.crossVectors(Y, Z); L.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); K.rotation.set(-Math.acos(clamp(u.dot(w), -1, 1)), 0, 0);
    K.updateWorldMatrix(true, false); K.getWorldQuaternion(q0); man.feet[i].quaternion.copy(q0.invert().multiply(q)); man.toes?.[i]?.rotation.set(0, 0, 0);
  }
  function hands(man, S, g) {
    for (const s of [-1, 1]) {
      const [F, p] = S.grips(s); F.updateWorldMatrix(true, false); T.set(...p).applyMatrix4(F.matrixWorld); up.copy(S.axis(s)).transformDirection(F.matrixWorld); // ось ручки наружу
      d.set(0, S.stand ? -0.36 : -0.16, -1).transformDirection(g.matrixWorld); d.addScaledVector(up, -d.dot(up)).normalize(); // пальцы вперёд поверх ручки
      Y.copy(d).negate(); Z.copy(up); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); q1.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); pm.copy(X).multiplyScalar(-s);
      T.addScaledVector(d, -0.084).addScaledVector(pm, -0.028); pole.set(s * 0.95, S.stand ? -0.75 : -0.30, 0.30).transformDirection(g.matrixWorld); reach(man, s, T, pole, q1); grip(man, s, 1, "bar");
    }
  }
  // o: { steer, v, now }
  function sitOn(S, man, o) {
    const g = S.g, v = o.v || 0, sp = Math.abs(v), st = clamp((o.steer || 0) * -1, -1, 1) * (S.small ? 0.30 : 0.26) * (1 - 0.72 * Math.min(1, sp / 9)), t = (o.now || 0) / 1000; S.turn = (S.turn || 0) + (st - (S.turn || 0)) * 0.25; S.steer.rotation.y = S.turn;
    const dt = clamp(t - (S.t || t), 0, 0.1); S.t = t; for (const [m, r] of S.wheels) m.rotation.x -= (v * dt) / r; dial(v, !!S.small); if (man.root.parent !== g) g.add(man.root);
    const hum = Math.sin(t * 27) * 0.0012 * Math.min(1, sp / 6), br = Math.sin(t * 1.7) * 0.006; man.root.position.set(0, 0, 0); man.root.rotation.set(0, 0, 0); man.root.scale.setScalar(1); man.inner.position.set(0, 0, 0); man.inner.rotation.set(0, 0, 0); man.clav.forEach((c) => c.rotation.set(0, 0, 0));
    if (S.stand) { // стоит боком: левая впереди, правая позади и развёрнута
      const yaw = -0.26, H0 = man.base.y + 0.150; man.hips.position.set(0.020, H0 + hum, 0.055); man.hips.rotation.set(-0.10, yaw, 0, "YXZ"); man.torso.rotation.set(-0.05 + br, -yaw * 0.45, 0); man.chest.rotation.set(-0.04, -yaw * 0.5, 0); man.neck.rotation.set(0.04, 0, 0); man.head.rotation.set(0.10, clamp(st, -0.4, 0.4), 0);
      man.root.updateWorldMatrix(true, true); g.getWorldQuaternion(q2); const ft = (i, x, z, ry) => { u.set(x, 0.186 + Math.abs(man.sole?.[1] ?? 0.082), z).applyMatrix4(g.matrixWorld); fr.set(-Math.sin(ry), 0, -Math.cos(ry)).transformDirection(g.matrixWorld); const P0 = fr.clone(), Q0 = q2.clone().multiply(new THREE.Quaternion().setFromEuler(eu.set(0, ry, 0))); leg(man, i, u.clone(), P0, Q0); }; ft(0, -0.018, -0.125, 0.10); ft(1, 0.022, 0.175, -0.62);
    } else {
      const [, hy, hz] = S.hips, lean = 0.34 + Math.min(0.16, sp * 0.008); man.hips.position.set(0, hy + 0.055 + hum, hz); man.hips.rotation.set(-lean * 0.72, 0, 0); man.torso.rotation.set(-lean * 0.45 + br, 0, 0); man.chest.rotation.set(-lean * 0.20, 0, 0); man.neck.rotation.set(lean * 0.42, 0, 0); man.head.rotation.set(lean * 0.70, clamp(st * 0.8, -0.3, 0.3), 0);
      man.root.updateWorldMatrix(true, true); g.getWorldQuaternion(q2); for (const i of [0, 1]) { const s = i ? 1 : -1, [x, y, z] = S.pegs(s); u.set(x, y + 0.082, z + 0.060).applyMatrix4(g.matrixWorld); fr.set(s * 0.20, 0.35, -1).transformDirection(g.matrixWorld); leg(man, i, u.clone(), fr.clone(), q2.clone().multiply(new THREE.Quaternion().setFromEuler(eu.set(-0.16, -s * 0.10, 0)))); }
    }
    man.root.updateWorldMatrix(true, true); hands(man, S, g); man.root.visible = true;
  }
  function build(kind, color = "#c8352e") { const S = kind === "moto" ? moto(color) : scooter(); return { g: S.g, S, sit: (man, o) => sitOn(S, man, o) }; }
  const dispose = (g) => g.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); });
  return { build, setEnv, dispose, leg, helmet };
}
