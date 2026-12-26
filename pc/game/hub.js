// Место сбора у Таганки: кирпичный бар «Хапуга» в неоне, двор с бочками, вертолёт и тачки на подиуме.
// Местные координаты: x вдоль фасада, z от стены во двор. Стоит под углом, спиной к Садовому.
import { buildMotors } from "./motors.js";

export const HUB = { x: 2059, z: 1484, a: 0.9, r: 95 };

export function createHub(X) {
  const { THREE, scene, G, P, neon, TX, cars3d, CAR_SPECS, api, fmt } = X;
  const root = new THREE.Group(); root.position.set(HUB.x, 0, HUB.z); root.rotation.y = HUB.a;
  const ca = Math.cos(HUB.a), sa = Math.sin(HUB.a);
  const W = (x, z) => [HUB.x + x * ca + z * sa, HUB.z - x * sa + z * ca];

  // ───────── сборка: по одному мешу на материал ─────────
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const M = {
    brick: TX.mat("brick", { uv: true, color: "#9a5b43", macro: 0.6 }), brick2: TX.mat("brickold", { uv: true, color: "#8a4a38", macro: 0.7 }), stone: TX.mat("concrete", { uv: true, color: "#a8a096" }),
    wood: TX.mat("plank", { uv: true, color: "#7a5232", snow: 0.8 }), dark: TX.mat("plank", { uv: true, color: "#3b2a20" }), roof: TX.mat("bitumen", { uv: true, color: "#3a3a3e", snow: 1 }), rust: TX.mat("rust", { uv: true, base: { roughness: 0.9 } }),
    metal: std({ color: "#2a2c30", roughness: 0.55, metalness: 0.6 }), steel: std({ color: "#9aa0a6", roughness: 0.45, metalness: 0.7 }), green: std({ color: "#1f5a45", side: THREE.DoubleSide }), white: std({ color: "#d9dbd8", roughness: 0.5 }),
    blue: std({ color: "#1d4fa0", roughness: 0.4, metalness: 0.5 }), black: std({ color: "#141416", roughness: 0.6 }), red: std({ color: "#6d1f22", side: THREE.DoubleSide }), ply: TX.mat("ply", { uv: true, color: "#c9a778" }), tyre: std({ color: "#17181a", roughness: 0.95 }),
  };
  const bat = new Map(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3();
  function put(mat, geo, x, y, z, rx = 0, ry = 0, rz = 0) {
    let b = bat.get(mat); if (!b) bat.set(mat, (b = { p: [], n: [], u: [] }));
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    m4.compose(new THREE.Vector3(x, y, z), q4.setFromEuler(e4.set(rx, ry, rz)), one); nm.getNormalMatrix(m4);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); n3.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); b.p.push(v.x, v.y, v.z); b.n.push(n3.x, n3.y, n3.z); b.u.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
  }
  // короб с развёрткой в метрах
  const boxG = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) u.setXY(f * 4 + i, u.getX(f * 4 + i) * s[f][0], u.getY(f * 4 + i) * s[f][1]); return g; };
  const box = (mat, w, h, d, x, y, z, rx, ry, rz) => put(mat, boxG(w, h, d), x, y, z, rx, ry, rz);
  const cyl = (mat, r0, r1, h, x, y, z, rx, ry, rz, seg = 10) => put(mat, new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, rx, ry, rz);
  // балка между двумя точками
  const beam = (mat, a, b, t = 0.06) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); const g = new THREE.CylinderGeometry(t, t, L, 6); q4.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.set(dx / L, dy / L, dz / L).clone()); e4.setFromQuaternion(q4); put(mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, e4.x, e4.y, e4.z); };
  const plane = (w, h, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };
  const add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o; };
  const cv = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);

  // ───────── здание: четыре объёма, как у старого склада ─────────
  const S = neon.strings(), PARTS = [[-13, -4.6, 6.9, 0], [-4.6, 4.6, 8.7, 0.5], [4.6, 9.6, 7.5, 0], [9.6, 14, 10.3, 0.45]];
  for (const [x0, x1, h, f] of PARTS) {
    const w = x1 - x0, xc = (x0 + x1) / 2, mt = f ? M.brick : M.brick2;
    box(mt, w, h, 9 + f, xc, h / 2, -4.5 + f / 2);
    box(M.stone, w + 0.16, 0.5, 9.16 + f, xc, 0.25, -4.5 + f / 2);
    box(M.stone, w + 0.36, 0.22, 9.36 + f, xc, h - 0.75, -4.5 + f / 2); box(M.stone, w + 0.24, 0.16, 9.24 + f, xc, h + 0.04, -4.5 + f / 2);
    box(M.stone, w + 0.12, 0.16, 9.12 + f, xc, 3.72, -4.5 + f / 2);
    for (const x of [x0 + 0.28, x1 - 0.28]) box(mt, 0.56, h - 0.9, 0.22, x, (h - 0.9) / 2, f + 0.1);
    for (let k = 0; k < w / 0.42 - 1; k++) box(mt, 0.2, 0.3, 0.16, x0 + 0.42 + k * 0.42, h - 1.02, f + 0.08); // сухарики под карнизом
  }
  // ограждение крыши, трубы, вентиляция
  for (const [x0, x1, y, z] of [[-13, -4.6, 7, 0], [4.6, 9.6, 7.6, 0]]) { for (let x = x0 + 0.1; x <= x1; x += 1.05) beam(M.metal, [x, y, z - 0.1], [x, y + 0.75, z - 0.1], 0.02); for (const q of [0.4, 0.75]) beam(M.metal, [x0, y + q, z - 0.1], [x1, y + q, z - 0.1], 0.02); }
  for (const [x, y, z] of [[-9, 7.4, -4], [7.4, 8, -5]]) { box(M.steel, 1.5, 0.9, 1.2, x, y, z); cyl(M.metal, 0.35, 0.35, 0.1, x, y + 0.5, z, 0, 0, 0, 14); }
  cyl(M.rust, 0.22, 0.22, 2.2, -11.4, 7.9, -3); cyl(M.metal, 0.05, 0.05, 6, -4.75, 3.4, 0.12); cyl(M.metal, 0.05, 0.05, 6.6, 9.45, 3.6, 0.12);

  // окна: рама, подоконник, за стеклом комната
  const glassTex = (k) => cv(192, 224, (g, w, h) => {
    const bar = k === "bar" || k === "pink";
    const gr = g.createLinearGradient(0, 0, 0, h); if (k === "pink") { gr.addColorStop(0, "#ff3a86"); gr.addColorStop(1, "#6a1140"); } else if (k === "bar") { gr.addColorStop(0, "#ffb46a"); gr.addColorStop(1, "#5e2814"); } else if (k === "warm") { gr.addColorStop(0, "#ffcf8a"); gr.addColorStop(1, "#a05a28"); } else { gr.addColorStop(0, "#28313c"); gr.addColorStop(1, "#10141a"); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (bar) { g.fillStyle = "rgba(20,6,10,0.75)"; for (let i = 0; i < 7; i++) { const x = 14 + i * 26 + rnd() * 8, b = 60 + rnd() * 24; g.fillRect(x, h * 0.55 - b * 0.5, 9, b * 0.6); g.fillRect(x + 2.5, h * 0.55 - b * 0.75, 4, b * 0.3); } g.fillRect(0, h * 0.57, w, 6); g.beginPath(); g.arc(w * 0.3, h * 0.74, 15, 0, 7); g.arc(w * 0.72, h * 0.76, 14, 0, 7); g.fill(); g.fillRect(w * 0.18, h * 0.8, 46, 60); g.fillRect(w * 0.6, h * 0.82, 46, 60); }
    else if (k === "warm") { g.fillStyle = "rgba(120,50,20,0.55)"; for (let x = 0; x < 46; x += 9) { g.fillRect(x, 0, 5, h); g.fillRect(w - x - 5, 0, 5, h); } }
    else { g.fillStyle = "rgba(150,160,175,0.35)"; for (let y = 0; y < h * 0.62; y += 9) g.fillRect(0, y, w, 5); }
  });
  const glass = {}; for (const [k, em] of [["bar", 1.05], ["pink", 0.95], ["warm", 0.8], ["dark", 0]]) { const t = glassTex(k); glass[k] = std({ map: t, emissiveMap: em ? t : null, emissive: em ? "#ffffff" : "#000000", roughness: 0.15, envMap: cars3d.envMap, envMapIntensity: 0.5 }); glass[k].userData.em = em; }
  const tubeRect = (w, h, c, x, y, z) => { const lw = 0.045; const mat = tubeM[c] || (tubeM[c] = new THREE.MeshBasicMaterial({ color: "#fff" })); for (const [bw, bh, bx, by] of [[w, lw, 0, h / 2], [w, lw, 0, -h / 2], [lw, h, -w / 2, 0], [lw, h, w / 2, 0]]) box(mat, bw, bh, lw, x + bx, y + by, z); };
  const tubeM = {};
  function win(x, y, z, w, h, k, o = {}) {
    plane(w, h, glass[k], x, y, z + 0.03);
    const t = 0.07, fm = o.fm || M.dark; box(fm, w + 0.2, 0.12, 0.16, x, y + h / 2 + 0.05, z + 0.06); box(M.stone, w + 0.34, 0.1, 0.26, x, y - h / 2 - 0.06, z + 0.1);
    for (const s of [-1, 1]) box(fm, t, h, 0.12, x + s * (w / 2 + 0.02), y, z + 0.05); for (let i = 1; i < (o.nx || 2); i++) box(fm, 0.05, h, 0.07, x - w / 2 + (w * i) / (o.nx || 2), y, z + 0.05); box(fm, w, 0.05, 0.07, x, y + h * (o.tr ?? 0.2), z + 0.05);
    if (o.neon) tubeRect(w + 0.3, h + 0.3, o.neon, x, y, z + 0.17);
    if (o.awn) { const g = new THREE.BufferGeometry(), a = w / 2 + 0.25, y1 = y + h / 2 + 0.35, y0 = y1 - 0.95, d = 0.95; const P4 = [[-a, y1, 0.04], [a, y1, 0.04], [a, y0, d], [-a, y0, d], [a, y0 - 0.22, d], [-a, y0 - 0.22, d]]; const F = [[3, 2, 1], [3, 1, 0], [5, 4, 2], [5, 2, 3]], p = []; for (const f of F) for (const i of f) p.push(...P4[i]); p.push(-a, y1, 0.04, -a, y0, 0.04, -a, y0, d, a, y1, 0.04, a, y0, d, a, y0, 0.04); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); put(M.green, g, x, 0, z); }
  }
  for (const x of [-11.2, -8.8, -6.4]) win(x, 5.05, 0, 1.25, 1.7, x === -8.8 ? "warm" : "dark", { awn: true });
  win(-10.9, 1.95, 0, 2.0, 1.7, "pink", { neon: "pink", nx: 3 }); win(-7.4, 1.95, 0, 2.0, 1.7, "bar", { neon: "orange", nx: 3 });
  for (const x of [-2.9, 0, 2.9]) win(x, 5.7, 0.5, 1.2, 1.9, x ? "dark" : "warm", { awn: true });
  win(6.9, 5.2, 0, 1.6, 1.7, "pink", { awn: true }); win(7.1, 1.9, 0, 3.6, 2.0, "pink", { neon: "pink", nx: 4 });
  win(11.8, 5.4, 0.45, 1.3, 1.8, "dark"); 

  // вход: распахнутые двери, внутри тёплый свет
  const inT = cv(256, 320, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h * 0.35, 10, w / 2, h * 0.45, h * 0.75); r.addColorStop(0, "#ffd08a"); r.addColorStop(0.5, "#b8662c"); r.addColorStop(1, "#2a120a"); g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a1c10"; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.24, h * 0.7); g.lineTo(w * 0.76, h * 0.7); g.lineTo(w, h); g.fill();
    g.fillStyle = "#4a2412"; g.fillRect(w * 0.24, h * 0.55, w * 0.52, h * 0.15); g.fillStyle = "#220e07"; for (let i = 0; i < 4; i++) { g.fillRect(w * (0.28 + i * 0.13), h * 0.61, 12, 34); } 
    for (let i = 0; i < 16; i++) { g.fillStyle = ["#7dbb5a", "#c9812e", "#d8d0b0", "#a33"][i % 4]; g.fillRect(w * 0.25 + i * 8.2, h * 0.4 + (i % 2) * 22, 4.5, 17); } g.fillStyle = "#3a1c10"; g.fillRect(w * 0.24, h * 0.455, w * 0.52, 3); g.fillRect(w * 0.24, h * 0.525, w * 0.52, 3);
    for (const x of [0.3, 0.5, 0.7]) { const q = g.createRadialGradient(w * x, h * 0.2, 1, w * x, h * 0.2, 30); q.addColorStop(0, "#fff3c8"); q.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = q; g.fillRect(0, 0, w, h * 0.5); }
  });
  const inM = new THREE.MeshStandardMaterial({ map: inT, emissiveMap: inT, emissive: "#ffffff", roughness: 0.9 }); inM.userData.em = 1.15; glass.door = inM;
  plane(2.3, 2.7, inM, 0, 1.4, 0.53); box(M.dark, 0.16, 2.9, 0.3, -1.23, 1.45, 0.6); box(M.dark, 0.16, 2.9, 0.3, 1.23, 1.45, 0.6); box(M.dark, 2.6, 0.18, 0.3, 0, 2.85, 0.6); box(M.stone, 3.2, 0.12, 1.5, 0, 0.06, 1.2);
  for (const s of [-1, 1]) { box(M.wood, 1.05, 2.55, 0.07, s * 1.7, 1.38, 1.05, 0, s * -0.95); box(M.metal, 0.05, 0.4, 0.06, s * 2.0, 1.4, 1.5, 0, s * -0.95); }

  // балкон на столбах, перила, лестница
  const BY = 3.62, BD = 2.5, bx0 = -9.4, bx1 = 9.4;
  box(M.wood, bx1 - bx0, 0.14, BD, 0, BY, BD / 2 + 0.3); box(M.dark, bx1 - bx0, 0.3, 0.12, 0, BY - 0.14, BD + 0.26);
  const posts = [-9.2, -6.1, -2.9, 2.9, 6.1, 9.2];
  for (const x of posts) { box(M.dark, 0.17, BY, 0.17, x, BY / 2, BD + 0.2); S.wrap(x, BD + 0.2, 0.15, BY - 0.3, 0.14, { c: "white", dy: 0.05 }); beam(M.dark, [x, BY - 0.6, BD + 0.2], [x + (x > 0 ? -0.55 : 0.55), BY - 0.1, BD + 0.2], 0.05); }
  const rail = (a, b, c = "warm") => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L / 0.42); for (const y of [0.98, 0.12]) beam(M.dark, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.04); for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; beam(M.dark, [x, y, z], [x, y + 0.98, z], 0.024); for (let k = 0; k < 8; k++) S.dot(x, y + 0.14 + k * 0.115, z + 0.05, neon.COL[c], 0.05); } S.line([a[0], a[1] + 1.02, a[2] + 0.05], [b[0], b[1] + 1.02, b[2] + 0.05], { c, step: 0.12 }); };
  rail([bx0, BY + 0.07, BD + 0.25], [bx1 - 0.1, BY + 0.07, BD + 0.25]); rail([bx0, BY + 0.07, 0.4], [bx0, BY + 0.07, BD + 0.25]);
  const sx0 = 15.2, SN = 15; for (let i = 0; i < SN; i++) { const t = i / SN, x = sx0 - (sx0 - bx1) * t; box(M.wood, 0.46, 0.07, 1.3, x, BY * ((i + 1) / SN), 1.95); }
  for (const z of [1.32, 2.6]) { beam(M.dark, [sx0 + 0.2, 0.05, z], [bx1, BY - 0.05, z], 0.09); } for (const x of [11.2, 13.1]) box(M.dark, 0.14, BY * (1 - (x - bx1) / (sx0 - bx1)), 0.14, x, BY * (1 - (x - bx1) / (sx0 - bx1)) / 2, 2.55);
  rail([sx0 + 0.1, 0.1, 2.62], [bx1, BY + 0.07, 2.62]);
  // дверь наверху, флаги
  box(M.dark, 1.1, 2.1, 0.08, 9.0 - 4.1, BY + 1.12, 0.05);

  // синяя ферма над входом, гирлянды по карнизам
  for (const y of [BY - 0.1, BY + 0.72]) beam(M.blue, [-2.8, y, BD + 0.42], [2.8, y, BD + 0.42], 0.05);
  for (let i = 0; i < 8; i++) { const a = -2.8 + i * 0.7, up = i % 2; beam(M.blue, [a, up ? BY + 0.72 : BY - 0.1, BD + 0.42], [a + 0.7, up ? BY - 0.1 : BY + 0.72, BD + 0.42], 0.03); S.line([a, up ? BY + 0.72 : BY - 0.1, BD + 0.5], [a + 0.7, up ? BY - 0.1 : BY + 0.72, BD + 0.5], { c: "cyan", step: 0.1, s: 0.045 }); }
  for (const y of [BY - 0.1, BY + 0.72]) S.line([-2.8, y, BD + 0.5], [2.8, y, BD + 0.5], { c: "cyan", step: 0.1, s: 0.045 });
  for (const [x0, x1, h, f] of PARTS) S.fringe([x0, h - 0.62, f + 0.24], [x1, h - 0.62, f + 0.24], { c: "cyan", step: 0.21, dy: 0.12 });
  S.fringe([14.1, 9.7, 0.4], [14.1, 9.7, -8.8], { c: "cyan", step: 0.25 }); S.fringe([-13.1, 6.3, 0], [-13.1, 6.3, -8.8], { c: "cyan", step: 0.25 });

  // ───────── вывески ─────────
  // щит на крыше
  for (const x of [-3, -1, 1, 3]) { beam(M.metal, [x, 8.7, 0], [x, 11.3, 0], 0.05); beam(M.metal, [x, 8.7, -1.6], [x, 10.6, -0.05], 0.04); }
  box(M.black, 8.6, 2.1, 0.14, 0, 10.2, 0.08); tubeRect(8.5, 2.0, "red", 0, 10.2, 0.2);
  add(neon.word("ХАПУГА", 8.4, 1.9, "red", { fill: true, k: 4.2, lw: 0.06 }), 0, 10.2, 0.18);
  box(M.black, 4.5, 1.15, 0.12, 6.2, 3.05, BD + 0.42); add(neon.word("ШАШЛЫЧНАЯ", 4.5, 1.15, "pink", { frame: "red", fill: true, k: 3.6 }), 6.2, 3.05, BD + 0.5);
  box(M.black, 2.6, 0.72, 0.1, -4.6, 3.1, BD + 0.42); add(neon.word("ПИВО И РАКИ", 2.6, 0.72, "warm", { fill: true, k: 3 }), -4.6, 3.1, BD + 0.49);
  add(neon.word("КАРАОКЕ", 3.5, 1.35, "orange", { frame: "orange", round: 0.45, k: 3.8 }), 11.8, 8.35, 0.62);
  add(neon.sign(2.2, 1.7, (g, w, h, tube) => { // бокал с зонтиком
    tube((q) => { q.beginPath(); q.moveTo(w * 0.2, h * 0.2); q.lineTo(w * 0.8, h * 0.2); q.lineTo(w * 0.5, h * 0.58); q.closePath(); q.moveTo(w * 0.5, h * 0.58); q.lineTo(w * 0.5, h * 0.88); q.moveTo(w * 0.3, h * 0.9); q.lineTo(w * 0.7, h * 0.9); q.stroke(); }, "pink", 6);
    tube((q) => { q.beginPath(); q.moveTo(w * 0.3, h * 0.3); q.lineTo(w * 0.7, h * 0.3); q.stroke(); }, "cyan", 5); tube((q) => { q.beginPath(); q.moveTo(w * 0.52, h * 0.5); q.lineTo(w * 0.76, h * 0.05); q.stroke(); }, "green", 4); tube((q) => { q.beginPath(); q.arc(w * 0.27, h * 0.2, h * 0.1, 0, 7); q.stroke(); }, "orange", 4);
  }, { k: 4, flick: 1 }), 11.8, 6.95 + 0.05, 0.6);
  // вертикальная вывеска сбоку, крашеная
  const vt = cv(96, 768, (g, w, h) => { g.fillStyle = "#26343a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#d9c79a"; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = "#e6d6ac"; g.font = '58px "Russo One", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; [..."ШИНОМОНТАЖ"].forEach((c, i) => g.fillText(c, w / 2, 48 + i * 74)); g.fillStyle = "rgba(30,20,10,0.25)"; for (let i = 0; i < 240; i++) g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 9); });
  box(M.metal, 0.16, 5.4, 0.72, -13.2, 3.9, 0.75); { const m = std({ map: vt }); plane(0.66, 5.3, m, -13.29, 3.9, 0.75, -Math.PI / 2); plane(0.66, 5.3, m, -13.11, 3.9, 0.75, Math.PI / 2); } for (const s of [-1, 1]) S.line([-13.2 , 1.2, 0.75 + s * 0.38], [-13.2, 6.6, 0.75 + s * 0.38], { c: "warm", step: 0.24, s: 0.06 });

  // свет от неона на стенах и земле: умножает то, что под ним, поэтому кирпич остаётся кирпичом
  const washM = [], wt = cv(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "#8a8a8a"); r.addColorStop(0.7, "#222"); r.addColorStop(1, "#000"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const wash = (x, y, z, w, h, c, k, flat = false, to = root) => { const m = new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }); m.userData = { c: neon.COL[c], k }; washM.push(m); const q = new THREE.Mesh(flat ? new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2) : new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.renderOrder = flat ? 3 : 900; to.add(q); };
  for (const [x, w, z, c, k] of [[-10.9, 6, 0.24, "pink", 9], [-7.2, 6, 0.24, "warm", 9], [-1.8, 5, 0.74, "warm", 10], [1.9, 5, 0.74, "warm", 10], [7.1, 7, 0.24, "pink", 9]]) wash(x, 1.9, z, w, 5.4, c, k);
  for (const [x, z] of [[-8.8, 0.25], [0, 0.75], [7, 0.25]]) { wash(x, 4.6, z, 12, 4.6, "warm", 8); wash(x, 7, z + 0.02, 12, 4, "cyan", 7); }
  wash(11.8, 8.2, 0.7, 7, 5.5, "orange", 10); wash(11.8, 2.4, 0.66, 6, 5, "warm", 5); wash(21.5, 2.6, -1.3, 12, 5, "warm", 7);
  for (const [x, z, w, h, c, k] of [[0, 4.6, 10, 9, "warm", 7], [7, 4.4, 10, 8, "pink", 6], [-10.5, 3.2, 8, 7, "pink", 5], [-6.4, 4, 8, 7, "warm", 5], [12.4, 5, 9, 9, "orange", 4], [-5.2, 6.6, 9, 9, "orange", 6], [6.6, 7.6, 9, 9, "orange", 6], [0, 14, 34, 18, "warm", 2.2]]) wash(x, 0.05, z, w, h, c, k, true);

  // ───────── двор ─────────
  // пыльная площадка с рваным краем
  const yT = cv(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const a = rnd() * 6.28, r = Math.pow(rnd(), 0.55) * w * 0.4, s = 12 + rnd() * 42 * (1 - r / w); g.fillStyle = `rgba(${108 + rnd() * 22 | 0},${99 + rnd() * 20 | 0},${90 + rnd() * 18 | 0},0.15)`; g.beginPath(); g.arc(w / 2 + Math.cos(a) * r * 1.12, h / 2 + Math.sin(a) * r, s, 0, 7); g.fill(); } g.globalCompositeOperation = "source-atop"; g.strokeStyle = "rgba(58,46,36,0.35)"; for (let k = 0; k < 9; k++) { g.lineWidth = 5; const y = 90 + rnd() * 330; for (const o of [0, 26]) { g.beginPath(); g.moveTo(0, y + o); g.bezierCurveTo(160, y + o + rnd() * 90 - 45, 330, y + o - 60 + rnd() * 90, 512, y + o + rnd() * 60 - 30); g.stroke(); } } for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "40,30,22" : "190,170,140"},${rnd() * 0.22})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } });
  // настоящий битый асфальт с лужами, в них горит неон. Край площадки рваный: точки редеют к краю
  const yA = cv(512, 512, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const a = rnd() * 6.28, r = Math.pow(rnd(), 0.5) * w * 0.42, s = 10 + rnd() * 40 * (1 - r / w); g.fillStyle = "rgba(255,255,255,0.32)"; g.beginPath(); g.arc(w / 2 + Math.cos(a) * r * 1.12, h / 2 + Math.sin(a) * r, s, 0, 7); g.fill(); } });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(50, 34).rotateX(-Math.PI / 2), TX.mat("asphalt2", { two: "asphalt", wet: true, snow: 0.6, pud: 0.66, macro: 0.75, nk: 1.25, color: "#b9b2a8", base: { alphaMap: yA, alphaHash: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 } })); m.position.set(0, 0.03, 12); m.renderOrder = 2; m.receiveShadow = true; root.add(m); }
  // бочки с огнём
  const fireM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, uniforms: { uTime: TX.U.uTime, uLit: neon.U.uLit },
    vertexShader: "varying vec2 vU; varying float vS; void main() { vU = uv; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vS = c.x; vec4 p = viewMatrix * c; vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; p.xyz += vec3(1.0, 0.0, 0.0) * position.x + up * position.y; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec2 vU; varying float vS; uniform float uTime; uniform float uLit;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { vec2 u = vU; float t = uTime + vS; float w = n(vec2(u.x * 5.0, u.y * 4.0 - t * 3.4)) * 0.6 + n(vec2(u.x * 11.0, u.y * 9.0 - t * 5.2)) * 0.4;
  float d = abs(u.x - 0.5 + (w - 0.5) * 0.3 * u.y) * 2.0, f = smoothstep(0.62 * (1.0 - u.y * 0.8), 0.0, d) * smoothstep(1.0, 0.25, u.y + (w - 0.5) * 0.7) * smoothstep(0.0, 0.08, u.y);
  gl_FragColor = vec4(mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.24), f * f) * f * (2.2 + 4.0 * uLit), 1.0); }` });
  const lights = [], L = (x, z, y, c, k, d, fire) => { const [wx, wz] = W(x, z); lights.push([wx, wz, y, c, k, d, fire ? 1 : 0]); };
  const solid = []; // [x, z, полуширина, полуглубина, высота]
  for (const [x, z] of [[-5.2, 6.6], [6.6, 7.6]]) {
    cyl(M.rust, 0.31, 0.29, 0.92, x, 0.46, z, 0, 0, 0, 28); for (const y of [0.3, 0.62, 0.9]) cyl(M.rust, 0.325, 0.325, 0.03, x, y, z, 0, 0, 0, 28); cyl(M.black, 0.27, 0.27, 0.02, x, 0.9, z, 0, 0, 0, 18);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.25).translate(0, 0.5, 0), fireM); f.renderOrder = 1002; add(f, x, 0.86, z); L(x, z, 1.7, [1, 0.5, 0.16], 15, 14, true); solid.push([x, z, 0.3, 0.3, 0.95]);
  }
  L(0, 3.4, 2.6, [1, 0.62, 0.3], 14, 13); L(6.4, 4.2, 2.6, [1, 0.16, 0.36], 13, 12); L(-9.2, 2.4, 2.4, [1, 0.3, 0.3], 10, 10); L(12, 3.2, 6.4, [1, 0.34, 0.2], 12, 14);
  // обжитой двор: отсканированные вещи у стен и по углам
  X.things.place(root, [
    ["trashbag", -3.3, 0, 1.5, 0.4], ["trashbag", 10.4, 0, 1.35, 2.2, 1.1], ["cardboard_box_01", 9.2, 0, 1.4, 0.3], ["cardboard_box_01", 9.0, 0.36, 1.35, 1.1, 0.85], ["metal_trash_can", -8.7, 0, 1.3, 0.6, 1, 0, 0, 1], ["plastic_crate_01", 3.5, 0, 1.5, 0.2], ["plastic_crate_02", 3.5, 0.3, 1.5, 0.5], ["plastic_crate_02", 4.9, 0, 1.6, 1.2],
    ["propane_tank", 8.5, 0, 1.2, 0], ["propane_tank", 8.1, 0, 1.35, 1.4], ["hand_truck", 5.5, 0, 1.15, 0.15], ["old_military_crate", -15.2, 0, 5.4, 0.5], ["wooden_crate_01", -15.0, 0, 6.8, 1.2], ["wooden_crate_02", -14.1, 0, 6.2, 0.2], ["covered_car", -18.5, 0, 13.5, 0.35], ["cement_bag", -14.4, 0, 3.4, 0.4], ["cement_bag", -14.3, 0.16, 3.5, 1.3],
    ["exterior_aircon_unit", -4.6, 5.3, 0.55, 0, 1, 0, 0, 0], ["exterior_aircon_unit", 5.0, 5.2, 1.0, 0, 1, 0, 0, 1], ["exterior_aircon_unit", 10.6, 5.4, 0.55, 0, 1, 0, 0, 0], ["security_camera_01", -2.7, 3.1, 0.75, 0], ["utility_box_01", 15.0, 0, 0.1, 0], ["power_box_01", 13.9, 1.2, 0.05, 0],
    ["barrel_03", 14.4, 0, 3.6, 0.4], ["Barrel_01", 15.1, 0, 3.9, 1.7], ["barrel_03", 14.7, 0.3, 4.9, 0.3, 1, 0, Math.PI / 2], ["old_tyre", -12.9, 0, 4.4, 0.3], ["old_tyre", -13.4, 0, 5.1, 1.3], ["rusted_wheel_rim_01", -12.6, 0.02, 5.5, 0.9], ["metal_jerrycan", -11.0, 0, 3.6, 0.7], ["metal_toolbox", -10.6, 0, 3.1, 0.2],
    ["concrete_road_barrier_02", -9.5, 0, 25.5, 0.06], ["concrete_road_barrier_02", -5.6, 0, 25.9, -0.05], ["concrete_road_barrier_02", 13.4, 0, 25.6, 0.1], ["wine_bottles_01", 9.6, 0.82, 6.5, 0.5, 1], ["boombox", 9.0, 0.82, 6.2, 0.6], ["can_rusted", 8.9, 0, 5.3, 0.2], ["russian_food_cans_01", 10.4, 0.82, 6.7, 1.1], ["can_rusted", -4.4, 0, 7.6, 2.2], ["street_rat", 11.3, 0, 1.7, 1.2],
  ]);
  // лёд, фанера, покрышки, ящики
  box(M.white, 1.7, 1.75, 0.85, 17.4, 0.9, -0.9); box(M.steel, 1.72, 0.06, 0.87, 17.4, 1.3, -0.9); for (const s of [-0.42, 0.42]) box(M.steel, 0.05, 0.3, 0.06, 17.4 + s * 0.3, 1.55, -0.45);
  { const t = cv(256, 96, (g, w, h) => { g.fillStyle = "#d9dbd8"; g.fillRect(0, 0, w, h); g.fillStyle = "#b8483f"; g.font = '70px "Russo One", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ЛЁД", w / 2, h / 2 + 4); }); plane(1.5, 0.56, std({ map: t }), 17.4, 0.72, -0.465); }
  solid.push([17.4, -0.9, 0.9, 0.5, 1.75]);
  box(M.ply, 1.2, 2.3, 0.04, 19.2, 1.1, -0.78, -0.14); box(M.ply, 1.2, 2.0, 0.04, 19.7, 0.98, -0.62, -0.2, 0, 0.04);
  for (const [x, z, n] of [[-11.6, 2.0, 4], [-12.5, 2.3, 2], [-11.9, 2.9, 3]]) for (let i = 0; i < n; i++) put(M.tyre, new THREE.TorusGeometry(0.27, 0.1, 8, 18), x + rnd() * 0.05, 0.1 + i * 0.19, z + rnd() * 0.05, Math.PI / 2, 0, 0);
  solid.push([-12, 2.4, 0.9, 0.8, 0.8]);
  for (const [x, z, s, r] of [[4.2, 1.4, 0.6, 0.2], [4.3, 1.4, 0.45, 0.6], [-3.4, 1.4, 0.55, 0.1]]) box(M.wood, s, s * 0.8, s, x, s === 0.45 ? 0.66 : s * 0.4, z, 0, r);
  // стол и лавки у бочки
  box(M.wood, 2.0, 0.08, 0.8, 9.6, 0.78, 6.4, 0, 0.3); for (const s of [-1, 1]) { box(M.wood, 2.0, 0.07, 0.3, 9.6 + s * 0.22, 0.45, 6.4 + s * 0.72, 0, 0.3); box(M.dark, 0.09, 0.78, 1.5, 9.6 + s * 0.75, 0.39, 6.4 - s * 0.24, 0, 0.3); } solid.push([9.6, 6.4, 1.1, 1.0, 0.9]);
  // стена с росписью: закат над Москвой
  const muT = cv(1024, 400, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, "#2b6f78"); s.addColorStop(0.45, "#e8a24a"); s.addColorStop(0.75, "#d9573a"); s.addColorStop(1, "#7a2a34"); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = "#f6d98a"; g.beginPath(); g.arc(w * 0.62, h * 0.52, 74, 0, 7); g.fill(); g.strokeStyle = "rgba(246,217,138,0.6)"; g.lineWidth = 9; for (let i = 1; i < 5; i++) { g.beginPath(); g.arc(w * 0.62, h * 0.52, 74 + i * 26, 0, 7); g.stroke(); }
    g.fillStyle = "#1f3f49"; const T = (x, b, H2) => { g.fillRect(x, h - H2, b, H2); }; for (let x = 0; x < w; x += 46) T(x, 42, 60 + rnd() * 70); // башни
    const seven = (x, k) => { g.fillRect(x - 60 * k, h - 120 * k, 120 * k, 120 * k); g.fillRect(x - 34 * k, h - 190 * k, 68 * k, 190 * k); g.fillRect(x - 17 * k, h - 240 * k, 34 * k, 240 * k); g.beginPath(); g.moveTo(x - 10 * k, h - 238 * k); g.lineTo(x, h - 320 * k); g.lineTo(x + 10 * k, h - 238 * k); g.fill(); }; seven(190, 1); seven(880, 0.8);
    for (const [x, r, c] of [[450, 34, "#c94f3a"], [520, 44, "#3f8f86"], [590, 32, "#e0b04a"]]) { g.fillStyle = "#f0e2c0"; g.fillRect(x - r * 0.6, h - 170, r * 1.2, 170); g.fillStyle = c; g.beginPath(); g.moveTo(x, h - 170 - r * 2.5); g.bezierCurveTo(x + r * 0.5, h - 170 - r * 1.7, x + r * 1.5, h - 170 - r * 1.1, x + r * 0.7, h - 168); g.lineTo(x - r * 0.7, h - 168); g.bezierCurveTo(x - r * 1.5, h - 170 - r * 1.1, x - r * 0.5, h - 170 - r * 1.7, x, h - 170 - r * 2.5); g.fill(); }
    g.fillStyle = "rgba(20,14,12,0.10)"; for (let y = 0; y < h; y += 14) g.fillRect(0, y, w, 2); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(90,70,55,${rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 12, 1 + rnd() * 5); }
  });
  box(M.brick2, 11, 3.7, 0.3, 21.5, 1.85, -1.5); box(M.stone, 11.2, 0.14, 0.44, 21.5, 3.76, -1.5); plane(10.8, 3.5, std({ map: muT, roughness: 0.95 }), 21.5, 1.85, -1.34); S.line([16, 4.2, -1.1], [21.5, 4.2, -1.1], { c: "white", step: 0.55, sag: 0.35, s: 0.1 }); S.line([21.5, 4.2, -1.1], [27, 4.2, -1.1], { c: "white", step: 0.55, sag: 0.35, s: 0.1 });
  for (const x of [16, 21.5, 27]) beam(M.metal, [x, 3.7, -1.4], [x, 4.3, -1.15], 0.025);
  // столбы с проводами и гирляндой над двором
  const pole = (x, z) => { cyl(M.dark, 0.11, 0.15, 8.4, x, 4.2, z); box(M.dark, 1.9, 0.12, 0.12, x, 7.7, z, 0, 0.4); for (const s of [-0.8, -0.3, 0.3, 0.8]) cyl(M.white, 0.035, 0.05, 0.14, x + s * 0.92, 7.83, z - s * 0.39); solid.push([x, z, 0.16, 0.16, 8]); };
  pole(-18.9, 3.6); pole(-16, 20); pole(16.5, 18);
  const wire = (a, b, sag) => { let q = a; for (let i = 1; i <= 8; i++) { const t = i / 8, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; beam(M.black, q, c, 0.012); q = c; } };
  for (const s of [-0.7, 0.7]) { wire([-18.9 + s, 7.85, 3.6], [-16 + s, 7.85, 20], 0.9); wire([-18.9 + s, 7.85, 3.6], [-12.8, 6.6, -1 + s], 0.5); }
  for (const [a, b] of [[[-9.2, 4.7, 2.8], [-16, 6.6, 20]], [[9.2, 4.7, 2.8], [16.5, 6.6, 18]], [[-16, 6.6, 20], [16.5, 6.6, 18]], [[0, 4.6, 3.1], [0.2, 5.6, 19]]]) { S.line(a, b, { c: "warm", step: 0.5, sag: 1.3, s: 0.095 }); wire([a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 1.3); }
  // флаги
  const flags = []; for (const x of [-6.1, 9.2]) { beam(M.steel, [x, BY + 0.2, BD + 0.3], [x, BY + 3.2, BD + 1.1], 0.03); const g = new THREE.PlaneGeometry(1.0, 1.7, 5, 8).translate(0.5, -0.85, 0), f = new THREE.Mesh(g, M.red); add(f, x, BY + 3.1, BD + 1.08); f.rotation.y = -0.2; f.userData.p0 = g.attributes.position.array.slice(); flags.push(f); }

  // ───────── вертолёт ─────────
  function loft(secs, n = 20) { // [z, полуширина, низ, верх, скругление]
    const p = [], ix = [], uv = []; secs.forEach(([z, w, y0, y1, e = 0.8], k) => { for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sg = (t) => Math.sign(t) * Math.pow(Math.abs(t), e); p.push(sg(c) * w, (y0 + y1) / 2 + sg(s) * (y1 - y0) / 2, z); uv.push(i / n, k); } });
    for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const heli = new THREE.Group(), HM = { body: std({ color: "#0f3a78", roughness: 0.38, metalness: 0.15, envMap: cars3d.envMap, envMapIntensity: 0.9, side: THREE.DoubleSide }), glass: std({ color: "#10181f", roughness: 0.12, metalness: 0.2, envMap: cars3d.envMap, envMapIntensity: 0.7, side: THREE.DoubleSide }), stripe: std({ color: "#c9ccd0", roughness: 0.4 }) };
  { const h = (g, m, x = 0, y = 0, z = 0, r = [0, 0, 0]) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(...r); q.castShadow = true; heli.add(q); return q; };
    h(loft([[-3.0, 0.05, 1.02, 1.12], [-2.85, 0.42, 0.78, 1.36], [-2.45, 0.72, 0.62, 1.72], [-1.8, 0.9, 0.55, 2.12], [-0.9, 0.98, 0.52, 2.34], [0.3, 0.98, 0.52, 2.38], [1.2, 0.86, 0.66, 2.32], [2.0, 0.5, 1.1, 2.16], [2.7, 0.26, 1.5, 2.04], [6.6, 0.12, 1.78, 2.02], [6.7, 0.02, 1.88, 1.92]]), HM.body);
    h(loft([[-2.72, 0.3, 1.18, 1.5], [-2.4, 0.66, 1.2, 1.78], [-1.8, 0.86, 1.3, 2.16], [-1.05, 0.95, 1.42, 2.36], [-0.95, 0.5, 1.6, 2.3]]), HM.glass); for (const s of [-1, 1]) { h(new THREE.BoxGeometry(0.03, 0.62, 0.92), HM.glass, s * 0.985, 1.78, -0.25); h(new THREE.BoxGeometry(0.03, 0.56, 0.7), HM.glass, s * 0.965, 1.78, 0.68); h(new THREE.BoxGeometry(0.02, 0.07, 2.6), HM.stripe, s * 0.99, 1.22, -0.3); }
    h(loft([[-0.8, 0.12, 2.36, 2.44], [-0.5, 0.42, 2.3, 2.72], [0.6, 0.46, 2.3, 2.78], [1.5, 0.2, 2.24, 2.5], [1.7, 0.05, 2.3, 2.36]]), HM.body); cylMesh(0.07, 0.75, HM.stripe, 0, 3.0, 0.05); cylMesh(0.2, 0.1, M.metal, 0, 3.32, 0.05);
    const rot = new THREE.Group(); rot.position.set(0, 3.36, 0.05); for (const a of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.035, 0.26), M.black); b.position.x = Math.cos(a) * 2.6; b.rotation.z = -0.025 * Math.cos(a); b.castShadow = true; rot.add(b); } rot.rotation.y = 0.7; heli.add(rot); heli.userData.rot = rot;
    h(new THREE.BoxGeometry(0.07, 1.5, 0.62), HM.body, 0, 2.5, 6.55, [-0.42, 0, 0]); h(new THREE.BoxGeometry(1.7, 0.05, 0.4), HM.body, 0, 1.95, 5.1); h(new THREE.BoxGeometry(0.04, 1.4, 0.12), M.black, 0.14, 2.2, 6.6, [0.5, 0, 0]);
    for (const s of [-1, 1]) { h(new THREE.CylinderGeometry(0.045, 0.045, 3.6, 8), M.metal, s * 0.98, 0.07, -0.4, [Math.PI / 2, 0, 0]); for (const z of [-1.4, 0.6]) h(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6), M.metal, s * 0.82, 0.36, z, [0, 0, s * 0.5]); }
    function cylMesh(r, l, m, x, y, z) { h(new THREE.CylinderGeometry(r, r, l, 10), m, x, y, z); }
    add(heli, -7.6, 0, 19.4, -1.12); solid.push([-7.4, 19.3, 2.5, 1.9, 2.6]);
  }

  // ───────── тачки ─────────
  const carsHere = [];
  function car(shape, col, x, z, ry, y = 0) { const S0 = CAR_SPECS[shape]; if (!S0) return; const c = cars3d.build(S0, col, { still: true, lodDist: 60 }); add(c.g, x, y, z, ry); carsHere.push(c); const s = Math.abs(Math.sin(ry)), k = Math.abs(Math.cos(ry)); solid.push([x, z, (S0.Wd * k + S0.L * s) / 2, (S0.L * k + S0.Wd * s) / 2, 1.4 + y]); }
  // ангар «Левые моторы» и сцена с тачками
  const glowM = [], motors = buildMotors({ X, M, neon, std, wash, glow: glowM, light: (x, z, y, c, k, d) => L(x, z, y, c, k, d) }); root.add(motors.g); carsHere.push(...motors.cars);

  for (const [m, b] of bat) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(b.u, 2)); g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.castShadow = !m.isMeshBasicMaterial; q.receiveShadow = true; root.add(q); }
  root.add(S.build());
  car("solaris", "#4c504a", 4.6, 15.5, 1.25); car("diga", "#6b6256", -14.2, 4.6, 1.75); car("niva", "#3c4a3a", 13.6, 11.4, -0.5);

  // ───────── стены для ног, пуль и камеры ─────────
  const wall = (x0, z0, x1, z1, h) => { const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((p) => W(...p)), o = { h, hub: true }; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; G.addSeg(a[0], a[1], b[0], b[1], o); } };
  wall(-13.1, -9, 14.1, 0.45, 9); wall(16, -1.7, 27, -1.3, 3.7); wall(10.4, 1.3, 15.5, 2.65, 1.6);
  for (const w of motors.walls) { const h = w[w.length - 1], q = w.slice(0, -1).map((p) => W(...motors.at(...p))), n = q.length > 2 ? q.length : 1, o = { h, hub: true, basin: n < 2 }; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % q.length]; G.addSeg(a[0], a[1], b[0], b[1], o); } }
  // то же для sight.js: за баром, стеной с росписью и ангаром ничего не видно, значит, и рисовать не надо
  const occ = [], shut = (a, b, h) => occ.push(...a, ...b, h, ...b, ...a, h); for (const [x0, x1, h] of PARTS) { const c = [[x0 + 0.05, -8.9], [x1 - 0.05, -8.9], [x1 - 0.05, -0.2], [x0 + 0.05, -0.2]].map((p) => W(...p)); for (let i = 0; i < 4; i++) shut(c[i], c[(i + 1) % 4], h - 0.1); }
  shut(W(16.05, -1.5), W(26.95, -1.5), 3.6); { const [a, b] = motors.walls[0]; shut(W(...motors.at(...a)), W(...motors.at(...b)), 5.4); }
  for (const x of posts) wall(x - 0.09, BD + 0.11, x + 0.09, BD + 0.29, 1.2);
  for (const [x, z, a, b, h] of solid) if (x > -16) wall(x - a, z - b, x + a, z + b, h);

  root.visible = false; scene.add(root);
  root.traverse((o) => { if (!o.isPoints && !carsHere.some((c) => c.g === o)) { o.updateMatrix(); } });

  // ───────── кто тут стоит и что можно ─────────
  let near70 = false, t0 = 0, here = false, now0 = 1;
  const [dx, dz] = W(0, 2.2), [hx, hz] = W(-6.4, 16.6), fires = [[-5.2, 6.6], [6.6, 7.6]].map((p) => W(...p));
  function update(dt, near) {
    const d = Math.hypot(P.x - HUB.x, P.z - HUB.z); near70 = d < 90; if (d > 48) here = false; else if (d < 24 && !here) { here = true; if (now0++) X.hud?.zone("Бар «Хапуга»", "Тут свои"); } if (d > 40 || P.car) return;
    const at = (x, z, r, a) => { const q = Math.hypot(P.x - x, P.z - z); X.dot(x, 1.2, z, q, 24); if (q < r) near(q, a); };
    at(dx, dz, 2.6, { title: "Бар «Хапуга»", label: "Зайти", fn: bar });
    at(hx, hz, 3.0, { title: "Вертолёт", label: "Полететь", fn: fly });
    { const ex = P.x - HUB.x, ez = P.z - HUB.z, [u, v] = motors.back(ex * ca - ez * sa, ex * sa + ez * ca); if (Math.abs(u) < 7 && v > motors.RZ - 0.4 && v < motors.RZ + 2.4) near(1.1, { title: "Левые моторы", label: "Открыть", fn: () => X.salon.open("cars") }); }
    for (const f of fires) at(f[0], f[1], 1.5, { title: "Костёр", label: "Погреться", hold: 0.8, again: true, key: "fire", fn: () => { X.C.hp = Math.min(100, X.C.hp + 8); X.api.sfx.tone?.(300, 0.08, "sine", 0.04, 60); } });
  }
  function bar() {
    const m = X.market;
    X.dialog({ title: "Бар «Хапуга»", text: "Тут свои. За стойкой берут товар, в подвале лежит железо.", options: [
      { label: "Сдать товар", main: true, fn: () => m.sell(0.62, "Бармен", false) },
      { label: "Спуститься к барыге", sub: "оружие, броня, сумки", fn: () => m.enter(X.markers.find((k) => k.kind === "market" && k.district === "taganka")) },
      { label: `Шашлык и чай за ${fmt(120)}`, sub: "лечит полностью", disabled: X.money() < 120, fn: () => { if (X.pay(120)) { X.C.hp = 100; P.stamina = 100; api.toast("Наелся. Здоровье полное", 1300); } } },
      { label: "Выйти" }] });
  }
  function fly() {
    const list = X.markers.filter((k) => k.kind === "metro"), seen = new Set(), opts = [];
    for (const k of list) { const n = X.DISTRICTS[k.d]?.name; if (!n || seen.has(n)) continue; seen.add(n); opts.push({ label: n, disabled: X.money() < 900 || X.heat() >= 1, fn: () => { if (X.pay(900)) { X.teleport(k.x, k.z); api.toast(`${n}. Пилот помахал рукой`, 1500); } } }); }
    X.dialog({ title: "Вертолёт", text: X.heat() >= 1 ? "Пилот не полетит, пока за тобой хвост." : `Куда угодно за ${fmt(900)}. Быстрее метро и без копов.`, options: [...opts, { label: "Остаться" }] });
  }
  const M2 = [...Object.values(glass), ...glowM];
  function render(now, cam) {
    const vis = near70 || Math.hypot(cam.position.x - HUB.x, cam.position.z - HUB.z) < 260; root.visible = vis; if (!vis) return;
    const lit = neon.lit, t = now / 1000;
    for (const m of M2) m.emissiveIntensity = (m.userData.em || 0) * (0.12 + lit * 0.88);
    for (const [c, m] of Object.entries(tubeM)) m.color.setRGB(...neon.COL[c]).multiplyScalar(0.25 + lit * 2.4);
    for (const m of washM) m.color.setRGB(...m.userData.c).multiplyScalar(m.userData.k * lit);
    if (near70 && now - t0 > 33) { t0 = now; for (const f of flags) { const a = f.geometry.attributes.position, p = f.userData.p0; for (let i = 0; i < a.count; i++) a.array[i * 3 + 2] = Math.sin(t * 2.6 + p[i * 3 + 1] * 2.2 + p[i * 3] * 2) * 0.09 * p[i * 3]; a.needsUpdate = true; } }
  }
  const mp = W(...motors.at(8.15, 5.7)); // тут паркомат
  return { update, render, lights, root, occ, W, HUB, meter: [mp[0], mp[1], HUB.a + 1.336], door: { x: W(0, 5)[0], z: W(0, 5)[1] } };
}
