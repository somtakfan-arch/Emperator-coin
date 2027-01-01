// Полиция: фасад с гербом и зал дежурной части. Тут выходят в патруль, получают зарплату,
// меняют жетоны на снаряжение и откупаются от розыска.
import { batcher, canvasTex as paint } from "./props.js";
import { GEAR, WEAPONS } from "./items.js";

const RANKS = [[0, "Стажёр"], [3, "Сержант"], [9, "Лейтенант"], [18, "Капитан"], [36, "Майор"], [60, "Полковник"]];
const SHOP = [["medkit", 1], ["vest1", 3], ["taser", 5], ["vest2", 7], ["glock", 10]]; // за сколько жетонов
const FONT = '"Sofia Sans Extra Condensed", "Russo One", sans-serif';

// ───────── герб: кольцо с надписью и гранёная звезда ─────────
function ringText(g, s, c, r, px, top) {
  g.font = `800 ${px}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
  const ws = [...s].map((q) => g.measureText(q).width + px * 0.1), L = ws.reduce((a, b) => a + b, 0); let a = -L / 2 / r;
  [...s].forEach((q, i) => { const m = a + ws[i] / 2 / r; a += ws[i] / r; g.save(); g.translate(c, c); g.rotate(top ? m : -m); g.translate(0, top ? -r : r); g.fillText(q, 0, 0); g.restore(); });
}
function drawEmblem(g, w, star) {
  const c = w / 2, R = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(c, c, r * c, 0, 7); g.fill(); }, L = (r, f, lw) => { g.strokeStyle = f; g.lineWidth = lw * w; g.beginPath(); g.arc(c, c, r * c, 0, 7); g.stroke(); };
  R(1, "#e8e6de"); R(0.95, "#1e3770"); R(0.655, "#e8e6de"); R(0.62, "#2c56a8"); L(0.56, "#e8e6de", 0.006); L(0.5, "#e8e6de", 0.004);
  g.fillStyle = "#f2efe4"; ringText(g, "ОТДЕЛ ПОЛИЦИИ", c, c * 0.8, w * 0.115, true); ringText(g, "ГОРОД МОСКВА", c, c * 0.8, w * 0.115, false);
  for (const s of [-1, 1]) { g.fillStyle = "#e0a63a"; g.beginPath(); g.arc(c + s * c * 0.8, c, w * 0.018, 0, 7); g.fill(); }
  if (star) for (let i = 0; i < 14; i++) { const q = (k) => { const a = (k * Math.PI) / 7, r = (k % 2 ? 0.25 : 0.46) * c; return [c + Math.sin(a) * r, c - Math.cos(a) * r]; }, [x0, y0] = q(i), [x1, y1] = q(i + 1); g.fillStyle = i % 2 ? "#b97c1f" : "#e9b04a"; g.beginPath(); g.moveTo(c, c); g.lineTo(x0, y0); g.lineTo(x1, y1); g.fill(); }
}
const starG = (THREE, R, r, h, n = 7) => { const p = []; for (let i = 0; i < n * 2; i++) { const v = (k) => { const a = (k * Math.PI) / n, q = k % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, 0]; }; p.push(0, 0, h, ...v(i + 1), ...v(i)); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 12), 2)); g.computeVertexNormals(); return g; };

// ───────── фасад у настоящего дома ─────────
// собирается по ширине ровной стены: где есть место, встаёт целый корпус с синим крылом, где нет — вход с козырьком
export function stationFacade({ THREE, TX, G, envMap }) {
  let M = null;
  const mats = () => { if (M) return M; const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...o });
    const txt = (w, h, f) => paint(THREE, w, h, f), mid = (g, px) => { g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${px}px ${FONT}`; };
    // стёкла: жалюзи и отражение неба сверху вниз; в дверях видно дежурку
    const pane = txt(128, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#0f3f52"); q.addColorStop(0.45, "#1f6f8c"); q.addColorStop(1, "#124457"); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = "rgba(4,22,32,0.4)"; g.fillRect(x, 0, 3, h); g.fillStyle = "rgba(160,225,240,0.09)"; g.fillRect(x + 4, 0, 5, h); } });
    const hall = txt(512, 380, (g, w, h) => {
      g.fillStyle = "#59616b"; g.fillRect(0, 0, w, h); g.fillStyle = "#8d8f8c"; g.fillRect(0, 0, w, h * 0.2); g.fillStyle = "#6d6a66"; g.beginPath(); g.moveTo(0, h); g.lineTo(w, h); g.lineTo(w * 0.86, h * 0.68); g.lineTo(w * 0.14, h * 0.68); g.fill();
      g.fillStyle = "#2f5fb0"; for (const s of [0.36, 0.5, 0.64]) { g.beginPath(); g.moveTo(w * (0.5 + (s - 0.5) * 1.9) - 22, h); g.lineTo(w * (0.5 + (s - 0.5) * 1.9) + 22, h); g.lineTo(w * s + 9, h * 0.68); g.lineTo(w * s - 9, h * 0.68); g.fill(); }
      g.fillStyle = "#1d3f86"; g.fillRect(w * 0.14, h * 0.5, w * 0.72, h * 0.19); g.fillStyle = "#c8ccd0"; g.fillRect(w * 0.13, h * 0.485, w * 0.74, 6); g.fillStyle = "#12275a"; g.fillRect(w * 0.14, h * 0.2, w * 0.72, 20); g.strokeStyle = "rgba(20,30,50,0.55)"; g.lineWidth = 1; for (let x = w * 0.15; x < w * 0.86; x += 7) { g.beginPath(); g.moveTo(x, h * 0.25); g.lineTo(x, h * 0.48); g.stroke(); }
      g.fillStyle = "#24499a"; for (const x of [0.14, 0.32, 0.5, 0.68, 0.85]) g.fillRect(w * x, h * 0.22, 7, h * 0.27); g.fillStyle = "#fff6e0"; for (const x of [0.24, 0.5, 0.76]) { g.beginPath(); g.ellipse(w * x, h * 0.09, 44, 7, 0, 0, 7); g.fill(); } g.fillStyle = "#2a3350"; g.beginPath(); g.ellipse(w * 0.58, h * 0.36, 9, 12, 0, 0, 7); g.fill(); g.fillRect(w * 0.545, h * 0.39, 36, 32);
      const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, "rgba(150,190,220,0.35)"); q.addColorStop(0.35, "rgba(150,190,220,0)"); q.addColorStop(0.6, "rgba(150,190,220,0.18)"); q.addColorStop(1, "rgba(20,30,40,0.35)"); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    M = { white: TX.mat("stucco", { uv: true, color: "#efece4", nk: 0.35 }), blue: TX.mat("seam", { uv: true, color: "#2f74cc" }), dark: std({ color: "#2b2927", roughness: 0.75 }), violet: std({ color: "#3a3345", roughness: 0.55 }), soffit: std({ color: "#c9c2c6", roughness: 0.8 }), alu: std({ color: "#d3d7da", roughness: 0.35, metalness: 0.55 }), gold: std({ color: "#d99a2b", roughness: 0.32, metalness: 0.75, envMap, envMapIntensity: 1, emissive: "#7a4a08", emissiveIntensity: 0.25 }), stone: TX.mat("granite", { uv: true, color: "#a7a49d" }), curb: TX.mat("concrete", { uv: true, color: "#b9b6ae" }), hedge: TX.mat("lawn", { uv: true, color: "#6f9a4a", nk: 1.6 }),
      glass: std({ map: pane, emissiveMap: pane, emissive: "#ffffff", emissiveIntensity: 0.16, roughness: 0.1, metalness: 0.25, envMap, envMapIntensity: 0.55 }), hall: std({ map: hall, emissiveMap: hall, emissive: "#ffffff", emissiveIntensity: 0.42, roughness: 0.12, envMap, envMapIntensity: 0.35 }), lamp: std({ color: "#fff4dc", emissive: "#ffe6b8", emissiveIntensity: 1.6 }), blueLamp: std({ color: "#3d7dff", emissive: "#2f6cff", emissiveIntensity: 1.4 }),
      emb: std({ map: txt(512, 512, (g, w) => drawEmblem(g, w, false)), roughness: 0.45, metalness: 0.1, emissive: "#ffffff", emissiveIntensity: 0.2 }), flag: std({ side: THREE.DoubleSide, roughness: 0.8, map: txt(64, 48, (g) => ["#f2f3f4", "#2450a4", "#c8322c"].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 16, 64, 16); })) }),
      side: std({ transparent: true, map: txt(128, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); mid(g, 150); [..."ПОЛИЦИЯ"].forEach((c, i) => { const y = 78 + i * 145; g.fillStyle = "rgba(6,20,50,0.55)"; g.fillText(c, w / 2 + 6, y + 7); g.fillStyle = "#8f979e"; g.fillText(c, w / 2 + 2, y + 2); g.fillStyle = "#e4e8ec"; g.fillText(c, w / 2, y); }); }), roughness: 0.35, metalness: 0.4 }),
      name: std({ transparent: true, map: txt(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); mid(g, 104); g.fillStyle = "rgba(60,54,44,0.6)"; g.fillText("ОТДЕЛ  ПОЛИЦИИ", w / 2 + 3, h / 2 + 5); g.fillStyle = "#cfcabc"; g.fillText("ОТДЕЛ  ПОЛИЦИИ", w / 2, h / 2); }), roughness: 0.5 }),
      band: std({ map: txt(1024, 104, (g, w, h) => { g.fillStyle = "#1e3770"; g.fillRect(0, 0, w, h); g.fillStyle = "#e9b04a"; g.fillRect(0, h - 8, w, 8); g.fillStyle = "#f4f2ea"; mid(g, 84); g.fillText("ПОЛИЦИЯ", w / 2, h / 2); }), emissive: "#ffffff", emissiveIntensity: 0.12, roughness: 0.5 }) };
    M.band.emissiveMap = M.band.map; M.emb.emissiveMap = M.emb.map; M.side.emissiveMap = M.side.map; M.side.emissive.set("#ffffff"); M.side.emissiveIntensity = 0.22; return M; };
  // сколько ровной стены есть в обе стороны от двери
  const reach = (mk, s, lim) => { let ok = 0; for (let d = 0.6; d <= lim; d += 0.45) { const x = mk.fx + mk.nz * d * s, z = mk.fz - mk.nx * d * s, t = G.hit(x + mk.nx * 1.4, z + mk.nz * 1.4, x - mk.nx * 0.8, z - mk.nz * 0.8, 1.5); if (!(t > 0.5 && t < 0.78)) break; ok = d; } return ok; };
  const solid = new Set();
  return (mk, to, own) => {
    const m = mats(), g = new THREE.Group(), B = batcher(THREE), { box, cyl } = B; g.position.set(mk.fx, 0, mk.fz); g.rotation.y = Math.atan2(mk.nx, mk.nz); to.add(g); G.touch(mk.fx, mk.fz);
    mk.wall ||= [reach(mk, -1, 8), reach(mk, 1, 10.6)]; const [l, r] = mk.wall, H = Math.min(10.3, (mk.h || 6) - 0.35), full = l + r > 5.4 && H > 3.3, big = l > 4.95 && r > 5.8 && H > 7.4;
    const flat = (mat, w, h, x, y, z) => B.put(mat, new THREE.PlaneGeometry(w, h), x, y, z), pane = (x, y, w, h, z) => { box(m.dark, w + 0.1, h + 0.62, 0.06, x, y - 0.05, z); flat(m.glass, w, h, x, y, z + 0.036); };
    const emblem = (y, R, z) => { box(m.blue, R * 1.7, R * 1.25, 0.1, 0, y - R * 1.0, z - 0.04); B.put(m.alu, new THREE.CylinderGeometry(R * 1.03, R * 1.03, 0.14, 44), 0, y, z, Math.PI / 2, 0, 0); B.put(m.emb, new THREE.CircleGeometry(R, 44), 0, y, z + 0.075); B.put(m.gold, starG(THREE, R * 0.47, R * 0.255, R * 0.17), 0, y, z + 0.08); };
    const walls = []; let cars = [[-3.9, 5.2, 1], [3.9, 5.2, 1]], front = 0.3;
    if (big) {
      // правое крыло: первый этаж утоплен за колоннами, выше ряды синих окон в глубоких белых рамах
      const cw = 2.95, x0 = cw, w = r - x0, c = (r + x0) / 2, fl = [3.55, 6.75].filter((y) => y + 2.6 < H), n = Math.max(1, Math.round(w / 1.95)), s = w / n;
      box(m.white, w, H, 0.12, c, H / 2, 0.06); box(m.dark, w, 2.75, 0.04, c, 1.55, 0.13); flat(m.glass, w - 0.3, 1.7, c, 1.75, 0.16); box(m.stone, w, 0.45, 0.3, c, 0.225, 0.2); box(m.white, w + 0.1, 0.3, 0.62, c, H, 0.35);
      for (const y of fl) { box(m.white, w, 0.42, 0.5, c, y - 0.42, 0.3); for (let i = 0; i < n; i++) pane(x0 + (i + 0.5) * s, y + 1.12, s - 0.42, 1.95, 0.15); } if (fl.length) box(m.white, w, Math.max(0.3, H - fl[fl.length - 1] - 2.55), 0.5, c, (H + fl[fl.length - 1] + 2.55) / 2, 0.3);
      for (let i = 0; i <= n; i++) { const x = x0 + i * s; box(m.white, 0.4, H - 3.1, 0.62, i ? (i === n ? x - 0.2 : x) : x + 0.1, (H + 3.1) / 2, 0.36); box(m.white, 0.34, 3.2, 0.42, i ? (i === n ? x - 0.18 : x) : x + 0.1, 1.6, 0.3); if (i && i < n) { box(m.alu, 0.16, 0.14, 0.18, x, 2.55, 0.58); box(m.lamp, 0.12, 0.05, 0.13, x, 2.46, 0.6); } }
      // средний корпус: белая глухая стена с гербом, выше крыши — плита
      box(m.white, cw + 2.5, H + 0.45, 0.62, (cw - 2.5) / 2, (H + 0.45) / 2 + 1.3, 0.31); for (const s1 of [-1, 1]) box(m.white, s1 < 0 ? 0.75 : 1.2, 3.2, 0.62, s1 < 0 ? -2.12 : 2.35, 1.6, 0.31); box(m.dark, 0.03, H - 3.2, 0.02, 2.62, (H + 3.2) / 2, 0.625); box(m.white, cw + 3.4, 0.26, 1.5, (cw - 3.0) / 2, H + 1.9, 0.5);
      const R = H > 8.6 ? 1.18 : 0.9, y = 3.75 + R + 0.35; emblem(y, R, 0.68); if (y + R + 0.75 < H + 1.4) flat(m.name, 4.6, 0.575, 0.15, Math.min(H + 1.1, y + R + 0.55), 0.628);
      // узкая полоса окон с белыми балконами и синее крыло
      const wx = -3.75, ww = l + wx; for (const y1 of [1.0, ...fl]) { pane(-3.1, y1 + 1.0, 1.1, 1.9, 0.3); box(m.white, 1.4, 0.2, 0.95, -3.05, y1 - 0.35, 0.47); } box(m.white, 1.4, 0.25, 1.0, -3.05, H + 0.1, 0.5); box(m.white, 1.3, H, 0.24, -3.1, H / 2, 0.12);
      const Hb = H + 1.1; box(m.blue, ww, Hb, 1.5, (wx - l) / 2, Hb / 2, 0.75); box(m.alu, ww + 0.06, 0.1, 1.56, (wx - l) / 2, Hb + 0.03, 0.75); box(m.stone, ww + 0.05, 0.4, 1.55, (wx - l) / 2, 0.2, 0.75); const h = Math.min(Hb - 2.6, 7.4); flat(m.side, h / 8, h, -l + Math.min(0.95, ww / 2), Hb - 0.8 - h / 2, 1.515);
      walls.push([-l, 0, -l, 1.5], [-l, 1.5, wx, 1.5], [wx, 1.5, wx, 0.3], [-2.5, 0.62, -1.7, 0.62], [1.75, 0.62, cw, 0.62]);
      // козырёк: тёмная плита вверх к улице и белые рёбра
      B.at(0, 2.98, 0.6, -0.17); box(m.violet, 6.3, 0.1, 2.3, 0, 0, 1.15); box(m.soffit, 6.2, 0.03, 2.2, 0, -0.07, 1.12); for (let i = 0; i < 10; i++) { box(m.alu, 0.07, 0.5, 2.62, -3.15 + i * 0.7, 0.1, 1.28); } B.at(); for (const x of [-1.8, 0, 1.8]) cyl(m.lamp, 0.12, 0.12, 0.02, x, 3.0, 1.6, -0.17, 0, 0, 16); for (const x of [-2.3, 2.3]) { box(m.dark, 0.26, 0.3, 0.2, x, 4.0, 0.75); box(m.lamp, 0.2, 0.03, 0.14, x, 4.16, 0.76); }
      // живая изгородь в бетоне и флагшток
      if (r > 7.5) { box(m.curb, r - 6.1, 0.5, 1.0, (r + 6.1) / 2, 0.25, 2.3); box(m.hedge, r - 6.3, 0.72, 0.8, (r + 6.1) / 2, 0.82, 2.3); for (let i = 0; i < 7; i++) box(m.hedge, 0.6, 0.12, 0.62, 6.5 + (i * (r - 7)) / 6, 1.2 + (i % 3) * 0.03, 2.3, 0, i); walls.push([6.1, 1.8, r, 1.8], [6.1, 2.8, r, 2.8], [6.1, 1.8, 6.1, 2.8]); }
      cyl(m.alu, 0.045, 0.06, 7.6, -l - 0.35, 3.8, 2.2, 0, 0, 0, 12); { const f = new THREE.PlaneGeometry(1.7, 1.15, 10, 1), p = f.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 4.2) * 0.1 * (p.getX(i) + 0.85)); f.computeVertexNormals(); B.put(m.flag, f, -l - 1.24, 6.9, 2.2, 0, Math.PI, 0); }
      front = 0.62; cars = [[-4.6, 5.4, 0], [4.4, 5.4, 0], [7.5, 5.4, 0]];
    } else if (full) {
      const wing = l > 4.2, x0 = wing ? -l + 2.2 : -Math.min(l, 6.2), r1 = Math.min(r, 6.2), w = r1 - x0, c = (r1 + x0) / 2, H1 = Math.min(H, 7.8);
      box(m.white, w, H1, 0.26, c, H1 / 2, 0.13); box(m.stone, w + 0.06, 0.55, 0.34, c, 0.275, 0.17); box(m.white, w + 0.2, 0.22, 0.42, c, H1, 0.2); box(m.dark, w, 0.05, 0.3, c, 3.25, 0.14);
      for (let x = 2.75; x < r1 - 0.55; x += 1.62) for (let y = 3.75; y + 1.75 < H1 - 0.2; y += 2.3) { pane(x, y + 0.96, 1.24, 1.5, 0.25); for (const s of [-1, 1]) box(m.white, 0.22, 2.1, 0.34, x + s * 0.81, y + 0.86, 0.32); }
      if (r1 > 3.4) { box(m.dark, r1 - 2.75, 1.5, 0.06, (r1 + 2.35) / 2, 1.75, 0.25); flat(m.glass, r1 - 2.9, 1.36, (r1 + 2.35) / 2, 1.75, 0.29); for (let x = 3.0; x < r1 - 0.3; x += 0.9) box(m.alu, 0.04, 1.36, 0.04, x, 1.75, 0.3); }
      if (wing) { box(m.blue, 2.25, H1 + 0.75, 0.75, -l + 1.1, (H1 + 0.75) / 2, 0.375); box(m.alu, 2.3, 0.08, 0.8, -l + 1.1, H1 + 0.76, 0.375); const h = Math.min(H1 - 0.7, 6.4); flat(m.side, h / 8, h, -l + 0.72, H1 - h / 2 + 0.25, 0.77); }
      const R = H1 > 5.7 ? 0.98 : H1 > 4.6 ? 0.58 : 0; if (R) { emblem(3.55 + R, R, 0.32); if (H1 > 6.7) flat(m.name, 4.2, 0.525, 0, Math.min(H1 - 0.55, 4.0 + R * 2), 0.268); }
    }
    // вход: стеклянные двери, ступень, синие фонари
    const f = front; flat(m.hall, 3.2, 2.42, 0, 1.31, f + 0.02); box(m.alu, 3.36, 0.12, 0.2, 0, 2.56, f + 0.06); for (const x of [-1.62, -0.98, 0.98, 1.62]) box(m.alu, 0.08, 2.52, 0.16, x, 1.27, f + 0.06); for (const s of [-1, 1]) { for (const x of [0.04, 0.95]) box(m.alu, 0.055, 2.38, 0.06, s * x, 1.3, f + 0.07); for (const y of [0.18, 1.0, 2.47]) box(m.alu, 0.94, y === 0.18 ? 0.16 : 0.07, 0.06, s * 0.49, y, f + 0.07); box(m.dark, 0.035, 0.6, 0.05, s * 0.14, 1.2, f + 0.13); }
    box(m.stone, 4.6, 0.12, 1.3, 0, 0.06, f + 0.6);
    if (!big) { box(m.white, 4.6, 0.14, 1.75, 0, 2.86, 1.0); for (let i = 0; i < 9; i++) box(m.alu, 0.05, 0.42, 1.85, -2.24 + i * 0.56, 3.0, 1.02, 0.1); flat(m.band, 4.5, 0.42, 0, 3.02, 1.965); for (const x of [-1.4, 0, 1.4]) cyl(m.lamp, 0.11, 0.11, 0.02, x, 2.78, 1.0, 0, 0, 0, 16); }
    for (const s of [-1, 1]) { box(m.dark, 0.16, 0.3, 0.12, s * 2.12, 2.1, f + 0.06); box(m.blueLamp, 0.13, 0.2, 0.1, s * 2.12, 2.1, f + 0.1); for (const x of big ? [1.5, 2.7] : [1.15, 2.3]) { cyl(m.dark, 0.075, 0.09, 0.85, s * x, 0.42, big ? 3.6 : 3.0, 0, 0, 0, 12); cyl(m.alu, 0.078, 0.078, 0.08, s * x, 0.72, big ? 3.6 : 3.0, 0, 0, 0, 12); } }
    B.flush(g, own);
    // стены, крыло и машины не проходятся насквозь; отрезки ставим один раз
    const W = (x, z) => [mk.fx + mk.nz * x + mk.nx * z, mk.fz - mk.nx * x + mk.nz * z];
    if (!solid.has(mk.id)) { solid.add(mk.id); for (const [x, z, ry] of cars) { const a = ry ? 2.45 : 0.95, b = ry ? 0.95 : 2.45; walls.push([x - a, z - b, x + a, z - b, 1.4], [x + a, z - b, x + a, z + b, 1.4], [x + a, z + b, x - a, z + b, 1.4], [x - a, z + b, x - a, z - b, 1.4]); } for (const [x0, z0, x1, z1, h = 8] of walls) G.addSeg(...W(x0, z0), ...W(x1, z1), { h, hub: true, basin: 1 }); }
    // куда поставить патрульные машины: [x, z, поворот]
    return cars.map(([x, z, side]) => [...W(x, z), side ? Math.atan2(mk.nz, -mk.nx) : Math.atan2(-mk.nx, -mk.nz)]);
  };
}

// ───────── дежурная часть ─────────
export function createStation(X) {
  const { THREE, C, P, G, api, bag, kit, fmt } = X;
  const K = X.interiors.kit, { Room, shell, lights, finish, tx, col, glow, std, G: GEO, canvasTex } = K, F = X.interiors.F;
  C.police = Object.assign({ badges: 0, due: 0 }, C.police || {});
  const got = () => C.stats.thieves || 0, rank = () => { let k = 0; RANKS.forEach((r, i) => { if (got() >= r[0]) k = i; }); return k; };
  // поймал вора: жетон и строчка в ведомости, деньги выдадут в отделе
  function caught() { const k = rank(); C.police.badges++; C.police.due += 60 + k * 45; if (RANKS.some((r) => r[0] && r[0] === got())) api.toast(`Новое звание: ${RANKS[k][1].toLowerCase()}`, 2000); }

  function onDuty() { return X.shiftKind() === "cop"; }
  function start() { X.leaveInterior(); X.startCop(); }
  function desk() {
    const heat = X.heat(), price = Math.round(150 + heat * 350), k = rank(), next = RANKS[k + 1];
    X.dialog({ title: "Дежурный Рамиль", text: heat >= 0.05 ? "Дежурный узнал тебя и молча кивнул на ящик стола." : `Ты у нас ${RANKS[k][1].toLowerCase()}, поймал ${got()}.${next ? ` До звания «${next[1]}» ещё ${next[0] - got()}.` : ""}`, options: [
      onDuty() ? { label: "Сдать форму", main: true, fn: quit } : { label: "Начать службу", main: heat < 0.05, sub: heat >= 0.05 ? "с розыском в форму не пустят" : X.lan?.on ? "задерживай игроков в розыске, смена без срока" : "поймай трёх воров за 150 с", disabled: heat >= 0.05 || X.busy(), fn: start },
      ...(heat >= 0.05 ? [{ label: `Откупиться от розыска за ${fmt(price)}`, main: true, disabled: X.money() < price, fn: () => { if (X.pay(price)) { X.setHeat(0); api.toast("Тебя тут не было", 1400); } } }] : []),
      { label: "Получить зарплату", sub: C.police.due ? `в ведомости ${fmt(C.police.due)}` : "пока ничего не начислили", disabled: !C.police.due, fn: () => { const v = C.police.due; C.police.due = 0; C.cash += v; api.persist(); api.sfx.big(); api.toast(`Расписался и забрал ${fmt(v)}`, 1500); } },
      { label: "Жетоны и снаряжение", sub: `у тебя ${C.police.badges}`, keep: true, fn: shop },
      ...(onDuty() ? [{ label: "Взять патрульную тачку", sub: "обычная, Ламба или Бугатти", keep: true, fn: garage }] : []),
      { label: "Поговорить", keep: true, fn: talk }, { label: "Уйти" }] });
  }
  function garage() { X.dialog({ title: "Гараж отделения", text: "Ключи на стойке. Сдашь вместе с формой.", options: [["sedan", "Патрулька", "обычный седан"], ["lambo", "Патрульная Ламба", "для погонь по кольцу"], ["bugatti", "Патрульная Бугатти", "быстрее в городе нет"]].map(([k, n, s]) => ({ label: n, sub: s, main: k === "bugatti", fn: () => X.patrolCar(k) })).concat({ label: "Назад", keep: true, fn: desk }) }); }
  const nameOf = (id) => (GEAR[id] || WEAPONS[id]).n;
  function shop() {
    X.dialog({ title: "Снаряжение за жетоны", text: `Один пойманный вор, один жетон. У тебя ${C.police.badges}.`, options: [...SHOP.map(([id, n]) => ({ label: nameOf(id), sub: `${n} ${n === 1 ? "жетон" : n < 5 ? "жетона" : "жетонов"}`, keep: true, disabled: C.police.badges < n, fn: () => {
      if (WEAPONS[id]) { if (!bag.giveWeapon(id)) { api.toast("Некуда положить: руки и сумка заняты", 1500); return; } if (WEAPONS[id].ammo) bag.addAmmo(WEAPONS[id].ammo, 20); } else { if (!bag.room(bag.bagSlots(), id)) { api.toast("Сумка забита", 1200); return; } if (GEAR[id].armor && !(C.armor > 0)) { C.armor = GEAR[id].armor; } else bag.add(id, 1); }
      C.police.badges -= n; api.persist(); api.sfx.coin?.(); shop(); } })), { label: "Назад", keep: true, fn: desk }] });
  }
  const LINES = ["Вчера трое на угнанной Бэхе ушли дворами. Красиво ушли, гады.", "На Рублёвке третий день тихо. Мне это не нравится.", "Воры сейчас ходят в оранжевом. Удобно, да?", "Чай есть, сахара нет. Так и живём.", "Если ночью в магазине темно, а дверь открыта, это наш клиент.", "Глушилку у барыги видел? Вот из-за неё мы и опаздываем."];
  let li = Math.floor(Math.random() * LINES.length);
  function talk() { X.dialog({ title: "Дежурный Рамиль", text: LINES[li++ % LINES.length], options: [{ label: "Ещё что-нибудь", keep: true, fn: talk }, { label: "Назад", keep: true, fn: desk }] }); }
  function quit() { X.endShift("Форму сдал. Ты снова Хапуга"); }
  let torn = -1e9;
  function tear() { torn = performance.now(); X.setHeat(Math.max(0, X.heat() - 0.6)); api.toast("Сорвал свою листовку. Розыск меньше", 1600); if (S?.mine) S.mine.visible = false; }

  // ───────── зал ─────────
  let S = null;
  const face = (g, x, y, w, h, o) => { // портрет с листовки
    g.fillStyle = "#c9c5ba"; g.fillRect(x, y, w, h); g.strokeStyle = "rgba(60,60,60,0.35)"; g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x, y + (h * i) / 6); g.lineTo(x + w, y + (h * i) / 6); g.stroke(); }
    const c = x + w / 2, m = y + h * 0.46; g.fillStyle = o.top; g.beginPath(); g.moveTo(x + w * 0.08, y + h); g.quadraticCurveTo(x + w * 0.14, y + h * 0.76, c, y + h * 0.74); g.quadraticCurveTo(x + w * 0.86, y + h * 0.76, x + w * 0.92, y + h); g.fill();
    g.fillStyle = o.skin; g.fillRect(c - w * 0.09, m + h * 0.12, w * 0.18, h * 0.2); g.beginPath(); g.ellipse(c, m, w * 0.2, h * 0.24, 0, 0, 7); g.fill();
    g.fillStyle = o.hair; if (o.bun) { g.beginPath(); g.arc(c, m - h * 0.3, w * 0.07, 0, 7); g.fill(); } if (!o.bald) { g.beginPath(); g.ellipse(c, m - h * 0.12, w * (o.long ? 0.24 : 0.205), h * 0.15, 0, Math.PI, 0); g.fill(); if (o.long) for (const s of [-1, 1]) g.fillRect(c + s * w * 0.2 - w * 0.04, m - h * 0.12, w * 0.08, h * 0.34); }
    if (o.beard) { g.beginPath(); g.ellipse(c, m + h * 0.13, w * 0.15, h * 0.12, 0, 0, Math.PI); g.fill(); } g.fillStyle = "#1a1a1a"; for (const s of [-1, 1]) g.fillRect(c + s * w * 0.085 - w * 0.03, m - h * 0.02, w * 0.06, h * 0.025); g.fillRect(c - w * 0.06, m + h * 0.13, w * 0.12, h * 0.018);
  };
  function card(g, x, y, w, h, o) { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(o.r || 0); g.translate(-w / 2, -h / 2); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(5, 6, w, h); g.fillStyle = "#f3efe2"; g.fillRect(0, 0, w, h); g.fillStyle = "#a8211c"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `800 ${h * 0.105}px ${FONT}`; g.fillText("РОЗЫСК", w / 2, h * 0.07); face(g, w * 0.13, h * 0.13, w * 0.74, h * 0.58, o); g.fillStyle = "#1b1b1b"; g.font = `800 ${h * 0.1}px ${FONT}`; g.fillText(o.n, w / 2, h * 0.79); g.font = `700 ${h * 0.085}px ${FONT}`; g.fillStyle = "#4a463c"; g.fillText(o.v, w / 2, h * 0.91); g.restore(); }

  function build(mk) {
    const W = 13, D = 9.8, H = 3.5, R = Room(W, D, H), CX = -1.55, CW = 9.7, CZ = -1.0; // стойка: середина, длина, где стоит
    shell(R, { floor: "slab", floorColor: "#a59c95", floorRough: 0.5, floorShine: 0.75, wall: "plaster", wallColor: "#e7e4da", wallN: 0.35, frame: "#d8dadb", ceil: "#eceae4", seed: 3, frontWins: [{ c: -4.05, w: 2.7, y0: 0.03, y1: 2.55 }, { c: 0.2, w: 3.0, y0: 1.05, y1: 2.6 }] });
    lights(R, { hemi: 0.72, sun: 0.9, sky: "#f4f2ea", ground: "#5a6070", points: [[-3.4, 3.1, -2.8, "#fff2dc", 9, 9], [2.0, 3.1, 1.9, "#fff2dc", 10, 10], [-3.6, 3.1, 1.9, "#fff2dc", 9, 10], [5.0, 3.0, -3.0, "#dfe9ff", 4, 6]] });
    const B = batcher(THREE), BB = batcher(THREE), BL = batcher(THREE), BR = batcher(THREE), BF = batcher(THREE), wallOf = (ax, s) => R.walls.find((w) => w.ax === ax && w.s === s);
    const blue = col("#24499a", 0.42, 0.1), navy = col("#16264f", 0.5, 0.1), steel = col("#b9bdc2", 0.28, 0.85), black = col("#17181b", 0.5, 0.2), yel = col("#e5b23a", 0.5), low = col("#3b66b4", 0.55), pale = col("#9fb4d6", 0.6), white = glow("#fff6e2", 1.5), tile = tx("ceramic", { color: "#3461ad", shine: 0.7 });
    // потолочные светильники и балки
    for (const [x, z] of [[-4.4, 1.9], [-0.6, 1.9], [3.4, 1.9], [-4.4, -2.9], [-0.6, -2.9], [5.0, -2.9]]) { B.box(white, 1.5, 0.03, 0.34, x, H - 0.02, z); B.box(steel, 1.6, 0.05, 0.42, x, H - 0.005, z); }
    // пол: синие дорожки от входа к стойке, жёлтая черта, герб
    for (const x of [3.35, 4.05, 4.75]) BB.box(tile, 0.42, 0.012, 4.2, x, 0.004, 2.75); BB.box(yel, W - 0.5, 0.012, 0.07, 0, 0.005, 0.32); BB.box(tile, CW, 0.012, 0.36, CX, 0.004, -0.02);
    const emT = canvasTex("mvdF", 768, 768, (g, w) => { g.clearRect(0, 0, w, w); drawEmblem(g, w, true); }), em = std("mvdFm", { map: emT, transparent: true, roughness: 0.3, envMapIntensity: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    { const m = R.mesh(new THREE.CircleGeometry(1.42, 56).rotateX(-Math.PI / 2), em, 0.1, 0.014, 2.35); m.castShadow = false; m.userData.keep = true; }
    // стены: низ синий, как в любом отделе
    for (const [b, w, x, z, ry] of [[BL, D, -W / 2 + 0.095, 0, Math.PI / 2], [BR, D, W / 2 - 0.095, 0, -Math.PI / 2], [B, W, 0, -D / 2 + 0.095, 0]]) { b.box(low, w, 1.25, 0.02, x, 0.625, z, 0, ry); b.box(navy, w, 0.04, 0.03, x, 1.27, z, 0, ry); b.box(black, w, 0.12, 0.035, x, 0.06, z, 0, ry); }
    BF.box(low, 7.5, 1.0, 0.02, -2.75, 0.5, D / 2 - 0.11); BF.box(navy, 7.5, 0.04, 0.03, -2.75, 1.0, D / 2 - 0.115); BF.box(black, 7.5, 0.12, 0.035, -2.75, 0.06, D / 2 - 0.115); for (const [w, x] of [[1.7, 1.85], [1.08, 5.94]]) { BF.box(low, w, 1.0, 0.02, x, 0.5, D / 2 - 0.11); BF.box(navy, w, 0.04, 0.03, x, 1.0, D / 2 - 0.115); BF.box(black, w, 0.12, 0.035, x, 0.06, D / 2 - 0.115); }
    // стойка: синие панели, чёрная лента с надписью, стальной верх, подсветка
    B.box(blue, CW, 1.02, 0.5, CX, 0.51, CZ); B.box(black, CW + 0.02, 0.27, 0.52, CX, 0.52, CZ); B.box(steel, CW + 0.12, 0.05, 0.78, CX, 1.06, CZ + 0.03); B.box(white, CW, 0.018, 0.02, CX, 1.018, CZ + 0.262); B.box(black, CW, 0.1, 0.54, CX, 0.05, CZ); for (let i = 1; i < 6; i++) B.box(navy, 0.014, 1.0, 0.504, CX - CW / 2 + (i * CW) / 6, 0.51, CZ);
    const bandT = canvasTex("mvdBand", 2048, 60, (g, w, h) => { g.clearRect(0, 0, w, h); g.textBaseline = "middle"; g.font = `800 54px ${FONT}`; for (const [s, x] of [["ДЕЖУРНАЯ ЧАСТЬ", 90], ["СПРАВКИ", 900], ["ПРИЁМ ЗАЯВЛЕНИЙ", 1500]]) { g.fillStyle = "#e5b23a"; g.fillRect(x - 26, 8, 12, 44); g.fillStyle = "#eef0f2"; g.fillText(s, x, h / 2 + 3); } });
    B.put(std("mvdBandm", { map: bandT, transparent: true, roughness: 0.5 }), new THREE.PlaneGeometry(CW, CW * 60 / 2048), CX, 0.52, CZ + 0.264);
    R.boxes.push([CX - CW / 2, CZ - 0.28, CX + CW / 2, CZ + 0.28, 1.1], [CX - CW / 2, CZ - 0.1, CX + CW / 2, CZ, 2.9]);
    // решётка над стойкой, балка с надписью
    const gt = canvasTex("mvdGrid", 64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "#101216"; g.lineWidth = 9; g.strokeRect(0, 0, w, h); }, [19, 19]), gm = std("mvdGridm", { map: gt, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 });
    const n = 6, gx = (i) => CX - CW / 2 + 0.05 + (i * (CW - 0.1)) / n; for (let i = 0; i <= n; i++) B.box(blue, 0.1, 1.85, 0.1, gx(i), 2.0, CZ - 0.05); for (let i = 0; i < n; i++) { const y0 = i === 3 ? 1.86 : 1.34; const m = R.mesh(new THREE.PlaneGeometry(1, 1), gm, (gx(i) + gx(i + 1)) / 2, (y0 + 2.85) / 2, CZ - 0.05); const q = m.geometry.attributes.uv, a = (CW - 0.1) / n, b = 2.85 - y0; m.scale.set(a, b, 1); for (let k = 0; k < 4; k++) q.setXY(k, q.getX(k) * a, q.getY(k) * b); m.castShadow = false; m.renderOrder = 4; B.box(blue, a, 0.07, 0.08, (gx(i) + gx(i + 1)) / 2, y0, CZ - 0.05); (R.trash ||= []).push(m.geometry); }
    B.box(blue, CW + 0.1, 0.62, 0.34, CX, 3.16, CZ - 0.05); B.box(navy, CW + 0.12, 0.05, 0.36, CX, 2.86, CZ - 0.05);
    const headT = canvasTex("mvdHead", 2048, 84, (g, w, h) => { g.clearRect(0, 0, w, h); g.textBaseline = "middle"; g.textAlign = "center"; g.font = `800 70px ${FONT}`; g.fillStyle = "#e9ecef"; g.fillText("ГОРОД  МОСКВА", w * 0.27, h / 2 + 4); g.fillText("ОТДЕЛ  ПОЛИЦИИ", w * 0.73, h / 2 + 4); g.fillStyle = "#e5b23a"; for (let i = -1; i <= 1; i++) { g.beginPath(); for (let k = 0; k < 14; k++) { const a = (k * Math.PI) / 7, r = k % 2 ? 11 : 23; g.lineTo(w / 2 + i * 66 + Math.sin(a) * r, h / 2 - Math.cos(a) * r); } g.fill(); } });
    B.put(std("mvdHeadm", { map: headT, transparent: true, roughness: 0.45 }), new THREE.PlaneGeometry(CW, (CW * 84) / 2048), CX, 3.16, CZ + 0.126);
    // за стойкой: синяя кладка, герб, картотека, стол
    let s0 = 11; const rnd = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647), zb = -D / 2 + 0.09;
    for (let i = 0; i < 34; i++) { const w = 0.3 + rnd() * 0.9; B.box(rnd() < 0.45 ? low : rnd() < 0.5 ? blue : pale, w, 0.13, 0.03, -6 + rnd() * 9, 1.5 + Math.floor(rnd() * 11) * 0.16, zb); }
    B.put(std("mvdWm", { map: canvasTex("mvdW", 512, 512, (g, w) => { g.clearRect(0, 0, w, w); drawEmblem(g, w, false); }), roughness: 0.45, transparent: true }), new THREE.CircleGeometry(0.78, 48), -0.55, 2.42, zb + 0.06); B.put(col("#d99a2b", 0.32, 0.75), starG(THREE, 0.36, 0.195, 0.12), -0.55, 2.42, zb + 0.065); B.cyl(steel, 0.81, 0.81, 0.05, -0.55, 2.42, zb + 0.03, Math.PI / 2, 0, 0, 48);
    const cab = std("mvdCab", { map: canvasTex("mvdCabT", 128, 80, (g, w, h) => { g.fillStyle = "#a9aeb3"; g.fillRect(0, 0, w, h); g.strokeStyle = "#5d6267"; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = "#e8e6dc"; g.fillRect(44, 18, 40, 17); g.fillStyle = "#4a4e53"; g.fillRect(40, 46, 48, 8); }, [2, 3.2]), roughness: 0.45, metalness: 0.45 });
    B.box(cab, 5.5, 1.25, 0.5, -3.65, 0.625, -D / 2 + 0.36); B.box(steel, 5.54, 0.03, 0.54, -3.65, 1.265, -D / 2 + 0.36); B.box(cab, 2.5, 1.25, 0.5, 1.4, 0.625, -D / 2 + 0.36); B.box(steel, 2.54, 0.03, 0.54, 1.4, 1.265, -D / 2 + 0.36); R.boxes.push([-W / 2, -D / 2, 2.7, -D / 2 + 0.62, 1.3]);
    for (let i = 0; i < 13; i++) B.box(col(["#7a4a34", "#31573f", "#8a7a4a", "#3a4a6a"][i % 4], 0.8), 0.07, 0.3, 0.24, -5.9 + i * 0.085 + (i > 6 ? 1.6 : 0), 1.43, -D / 2 + 0.36); B.box(black, 0.62, 0.4, 0.04, 1.0, 1.56, -D / 2 + 0.36); B.box(glow("#9fd0ff", 0.7), 0.56, 0.34, 0.01, 1.0, 1.56, -D / 2 + 0.385);
    F.chair(R, -2.4, -2.5, Math.PI, "#1b1c20"); F.chair(R, 1.3, -2.6, Math.PI * 0.9, "#1b1c20"); B.box(black, 0.4, 0.02, 0.28, 0.45, 1.095, CZ - 0.12, 0, 0.2); B.box(col("#f2f0e8", 0.9), 0.22, 0.012, 0.3, -1.4, 1.092, CZ + 0.05, 0, 0.3); B.box(col("#a8211c", 0.5), 0.2, 0.06, 0.17, 1.3, 1.115, CZ - 0.08, 0, -0.3);
    // камера в углу
    const cx0 = 3.55, cz1 = -1.05, bars = col("#4d545d", 0.4, 0.8); for (let x = cx0; x <= W / 2 - 0.1; x += 0.125) B.cyl(bars, 0.015, 0.015, H, x, H / 2, cz1, 0, 0, 0, 6); for (let z = -D / 2 + 0.1; z < cz1; z += 0.125) B.cyl(bars, 0.015, 0.015, H, cx0, H / 2, z, 0, 0, 0, 6); for (const y of [0.12, 1.05, 2.3]) { B.box(bars, W / 2 - cx0, 0.07, 0.05, (W / 2 + cx0) / 2, y, cz1); B.box(bars, 0.05, 0.07, D / 2 + cz1, cx0, y, (-D / 2 + cz1) / 2); } B.box(bars, 0.09, H, 0.09, cx0, H / 2, cz1); B.box(black, 0.16, 0.26, 0.1, 5.55, 1.1, cz1 + 0.03); B.box(bars, 0.08, 2.3, 0.08, 5.62, 1.15, cz1); B.box(bars, 0.08, 2.3, 0.08, 4.5, 1.15, cz1);
    B.box(tx("plank", { color: "#6b5138", nk: 0.6 }), 0.5, 0.07, 2.6, W / 2 - 0.42, 0.46, -3.2); for (const z of [-4.3, -2.1]) B.box(bars, 0.4, 0.44, 0.06, W / 2 - 0.42, 0.22, z); R.boxes.push([cx0 - 0.06, -D / 2, W / 2, cz1 + 0.06, 3.4]);
    // шкафчики и скамья слева, доска розыска
    const lk = std("mvdLock", { map: canvasTex("mvdLockT", 96, 384, (g, w, h) => { g.fillStyle = "#51688f"; g.fillRect(0, 0, w, h); g.strokeStyle = "#26334d"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = "#26334d"; for (let i = 0; i < 5; i++) { g.fillRect(24, 40 + i * 12, 48, 4); g.fillRect(24, h - 90 + i * 12, 48, 4); } g.fillRect(74, 180, 8, 34); g.fillStyle = "#e8e6dc"; g.fillRect(32, 120, 32, 18); }, [2.35, 0.525]), roughness: 0.5, metalness: 0.35 });
    BL.box(lk, 0.46, 1.9, 2.98, -W / 2 + 0.34, 0.96, 3.15); BL.box(navy, 0.5, 0.05, 3.02, -W / 2 + 0.34, 1.935, 3.15); R.boxes.push([-W / 2, 1.62, -W / 2 + 0.62, 4.7, 1.95]);
    const boT = canvasTex("mvdBoard", 1024, 560, (g, w, h) => { g.fillStyle = "#8d6b43"; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + (i % 60)},30,12,0.12)`; g.fillRect((i * 97) % w, (i * 53) % h, 3, 3); } g.fillStyle = "#a8211c"; g.fillRect(0, 0, w, 74); g.fillStyle = "#f4f1e6"; g.font = `800 62px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ИХ РАЗЫСКИВАЕТ ПОЛИЦИЯ", w / 2, 40);
      [{ n: "Боцман", v: "12 000", skin: "#d9a882", hair: "#3a2a1c", top: "#2f4a6a", beard: true }, { n: "Рита Касса", v: "8 500", skin: "#ecc7a4", hair: "#7a2f1c", top: "#6a2f4a", long: true }, { n: "Шпингалет", v: "3 000", skin: "#e2b48f", hair: "#c9a35a", top: "#5a6a3a" }, { n: "Лысый", v: "20 000", skin: "#cf9a72", hair: "#222", top: "#26282d", bald: true, beard: true }].forEach((o, i) => card(g, 34 + i * 188, 108 + (i % 2) * 22, 168, 400, { ...o, r: [-0.03, 0.025, -0.015, 0.03][i] })); });
    BL.put(std("mvdBoardm", { map: boT, roughness: 0.9 }), new THREE.PlaneGeometry(2.6, 1.42), -W / 2 + 0.135, 1.95, 0.05 + 0.1, 0, Math.PI / 2, 0); for (const [y, h] of [[2.68, 0.05], [1.22, 0.05]]) BL.box(steel, 0.04, h, 2.68, -W / 2 + 0.12, y, 0.15);
    // листовка с тобой висит, пока ты в розыске
    if (X.heat() >= 0.4 && performance.now() - torn > 240000) { const B0 = C.wardrobe.body, t = paint(THREE, 256, 460, (g, w, h) => { card(g, 0, 0, w, h, { n: api.save.nick || "Хапуга", v: fmt(Math.round(500 + X.heat() * 1500)), skin: B0.skin || "#e2b48f", hair: B0.hair || "#5a2f1c", top: "#1b1c20", bun: true }); }), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), q = R.mesh(new THREE.PlaneGeometry(0.44, 0.8), m, -W / 2 + 0.15, 1.88, -0.88, 1, 1, 1, Math.PI / 2); (R.trash ||= []).push(t, m); S0.mine = q; }
    // у входа: скамья, кулер, фикус
    BF.box(tx("plank", { color: "#7a5a3c", nk: 0.5 }), 3.0, 0.06, 0.42, -1.2, 0.46, D / 2 - 0.4); for (const x of [-2.5, 0.1]) BF.box(bars, 0.06, 0.44, 0.36, x, 0.22, D / 2 - 0.4); R.boxes.push([-2.7, D / 2 - 0.65, 0.3, D / 2, 0.5]);
    BF.box(col("#e9ebec", 0.4), 0.34, 1.0, 0.34, 1.9, 0.5, D / 2 - 0.36); BF.cyl(std("bottle", { color: "#6fb4e8", transparent: true, opacity: 0.55, roughness: 0.1 }), 0.13, 0.14, 0.36, 1.9, 1.2, D / 2 - 0.36, 0, 0, 0, 18); BF.box(col("#c8352e", 0.5), 0.04, 0.05, 0.05, 1.84, 0.82, D / 2 - 0.55); BF.box(col("#2a6fd6", 0.5), 0.04, 0.05, 0.05, 1.96, 0.82, D / 2 - 0.55); R.boxes.push([1.7, D / 2 - 0.6, 2.1, D / 2, 1.2]); F.plant(R, 6.0, 4.2, 1.1); F.plant(R, 2.6, 4.3, 0.9); F.plant(R, -5.9, -0.2 + 1.35, 0.8);
    // ручки дверей
    for (const x of [3.95, 4.15]) BF.box(steel, 0.03, 0.5, 0.05, x, 1.15, D / 2 - 0.2); BF.box(steel, 0.07, 2.5, 0.12, 4.05, 1.28, D / 2 - 0.12);

    B.flush(R.root); BB.flush(R.root); for (const [b, ax, s] of [[BL, "x", -1], [BR, "x", 1], [BF, "z", 1]]) { const g = new THREE.Group(); b.flush(g); R.root.add(g); wallOf(ax, s)?.g.push(g); }
    for (const o of R.root.children) if (o.isMesh && !o.position.lengthSq()) o.userData.keep = true;
    R.spawn = { x: 4.05, z: D / 2 - 1.3, dir: 0.45 }; R.spots.push({ id: "exit", x: 4.05, z: D / 2 - 0.75, r: 0.95, label: "На улицу" });
    return R;
  }
  let S0 = null;
  function make(mk) {
    S0 = { R: null, people: [], mk, t: 0, mine: null, out: false }; const R = (S0.R = build(mk));
    const man = (o, x, z, dir, act) => { const rig = kit.makeHuman(o); R.scene.add(rig.root); const p = { rig, x, z, dir, hdir: dir, phase: Math.random() * 6, state: "idle", act, seed: Math.random() * 9 }; S0.people.push(p); return p; };
    man({ top: "#24335e", pants: "#1a2444", skin: "#c99a74", hair: "#1c1410", cop: true, look: "uniform", shoeLook: "shoes", shoes: "#111", beard: true }, -0.72, -1.6, Math.PI, "desk");
    man({ top: "#24335e", pants: "#1a2444", skin: "#e2b48f", hair: "#6a4a2c", cop: true, look: "uniform", shoeLook: "shoes", shoes: "#111", female: true }, 1.35, -3.75, 0.2, "files");
    man({ top: "#c9b23a", pants: "#4a5a7a", skin: "#d9a882", hair: "#3a2a1c", look: "hoodie", hairStyle: "curly" }, 4.75, -1.42, Math.PI, "bars");
    man({ top: "#8a5a5a", pants: "#3a3a44", skin: "#ecc7a4", hair: "#b88a4a", look: "coat", female: true, hairStyle: "bob" }, -4.3, -0.25, 0, "wait");
    finish(R);
    return Object.assign(S0, { update, render, hurt, shot() {}, shotAt() {}, smash() {}, leave });
  }
  const T = new THREE.Vector3(), Q = new THREE.Vector3();
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function update(dt, near) {
    S.t += dt; if (S.out) { X.leaveInterior(); X.addHeat(3); X.alertCops(60); api.toast("Стрельба в отделе. Беги", 1800); return; }
    const me = X.me(), W = 13, at = (x, z, r, a) => { const d = Math.hypot(me.x - x, me.z - z); X.dot(x, 1.35, z, d, 9); if (d < r) near(d * 0.5, a); };
    at(-0.72, -0.2, 1.35, { title: "Дежурный Рамиль", label: onDuty() ? "Доложить" : "Обратиться", fn: desk });
    at(4.75, -0.45, 1.0, { title: "Задержанный", label: "Спросить", fn: cell });
    if (S.mine?.visible) at(-W / 2 + 0.9, -0.85, 1.0, { title: "Твоя листовка", label: "Сорвать", hold: 1.4, fn: tear }); else at(-W / 2 + 0.95, 0.3, 1.1, { title: "Доска розыска", label: "Почитать", fn: board });
    at(-W / 2 + 1.1, 3.1, 1.25, onDuty() ? { title: "Шкафчики", label: "Сдать форму", fn: quit } : { title: "Шкафчики", label: "Переодеться и в патруль", fn: () => { if (X.heat() >= 0.05) { api.toast("С розыском в форму не пустят", 1400); return; } if (X.busy()) { api.toast("Сначала закончи своё дело", 1400); return; } start(); } });
    for (const p of S.people) { const d = Math.hypot(p.x - me.x, p.z - me.z), a = d < 4.2 && p.act !== "files" ? Math.atan2(-(me.x - p.x), -(me.z - p.z)) : p.hdir, lim = p.act === "bars" || p.act === "desk" ? 0.4 : 1.1, q = Math.max(-lim, Math.min(lim, Math.atan2(Math.sin(a - p.hdir), Math.cos(a - p.hdir)))); p.dir = turn(p.dir, p.hdir + q, Math.min(1, dt * 3)); }
  }
  function render() {
    for (const p of S.people) {
      kit.pose(p.rig, p.phase, false, false, 0, 0); p.rig.root.position.set(p.x, 0, p.z); p.rig.root.rotation.set(0, p.dir, 0); const [l, r] = p.rig.arms;
      if (p.act === "desk") for (const s of [-1, 1]) { X.reach(p.rig, s, T.set(p.x - s * 0.24, 1.115 + (s > 0 ? Math.max(0, Math.sin(S.t * 3.1)) * 0.03 : 0), -1.2), Q.set(-s * 0.5, -0.7, -0.6)); }
      else if (p.act === "bars") for (const s of [-1, 1]) { X.reach(p.rig, s, T.set(p.x - s * 0.2, 1.22 + s * 0.04, -1.13), Q.set(-s * 0.45, -1, -0.3)); X.grip(p.rig, s, 0.85); }
      else if (p.act === "files") { l.rotation.x = 1.1; r.rotation.x = 1.0 + Math.sin(S.t * 2.6) * 0.18; } else r.rotation.x = 0.25 + Math.sin(S.t * 0.8) * 0.08;
    }
  }
  function cell() { const T = ["«Меня за сигнализацию взяли. Глушилку купи, дурак был, что пожалел».", "«Ночью в ювелирке пусто. Только сейф сам не откроется».", "«Скажешь Бульдогу, что я молчал?»", "«Менты теряются в толпе. Проверено, пока не взяли»."]; X.dialog({ title: "Задержанный", text: T[Math.floor(Math.random() * T.length)], options: [{ label: "Держись" }] }); }
  function board() { X.dialog({ title: "Доска розыска", text: `Боцман, Рита Касса, Шпингалет, Лысый. ${X.heat() >= 0.4 ? "Твоей листовки уже нет." : "Тебя тут нет. Пока."}`, options: [{ label: "Ясно" }] }); }
  function hurt() { S.out = true; }
  function leave() { if (!S) return; for (const p of S.people) p.rig.dispose?.(); S = null; }
  function enter(mk) {
    if (X.heat() >= 3) { const price = Math.round(150 + X.heat() * 350); X.dialog({ title: "Отдел полиции", text: "На входе двое с автоматами смотрят на твою листовку. Внутрь лучше не соваться.", options: [{ label: `Сунуть дежурному ${fmt(price)}`, disabled: X.money() < price, fn: () => { if (X.pay(price)) { X.setHeat(0); api.toast("Тебя тут не было", 1400); } } }, { label: "Уйти", main: true }] }); return; }
    S = make(mk); if (!X.enterRoom(S.R, "station", S)) { S = null; return; }
    X.hud?.zone("Отдел полиции", X.districtAt(mk.x, mk.z)?.name || "");
  }
  return { enter, caught, desk, quit, rank: () => RANKS[rank()][1], get S() { return S; } };
}
