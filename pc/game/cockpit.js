// Салон своей машины для вида из-за руля: торпедо с приборами, экран с живой картой, руль, стойки, потолок, двери, сиденья, дворники и капли
// на стекле. У старых, спортивных и дорогих машин он разный. За рулём сидит сам герой, руки лежат на ободе.
// Всё в координатах от глаз водителя: x вправо, y вверх, z назад. Машина смотрит в −z.
//
// createCockpit(THREE, { TX, map, reach, grip }) → { build(spec, id, paint) → группа, update(g, { v, top, steer, gas, night, rain, now, dt, clock, place }), sit(g, man) }
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const WHEEL = { y: -0.345, z: -0.445, r: 0.183, tilt: -0.42 };
// глаза водителя в координатах машины: крыша у низких машин ближе, кабина пикапа сдвинута вперёд
export const eyeOf = (S) => ({ x: -0.36, y: S.gc + S.H + Math.min(0.42, S.cab[1] - 0.13), z: S.cab[2] - 0.1 });

const OLD = new Set(["kopeyka", "diga", "niva"]), SPORT = new Set(["bmw", "porsche", "lambo", "ferrari", "bugatti", "urus"]), LUX = new Set(["merin", "rolls", "maybach", "gelik", "kruzak", "camry"]);
const kindOf = (id) => (OLD.has(id) ? "old" : SPORT.has(id) ? "sport" : LUX.has(id) ? "lux" : id === "tesla" ? "tesla" : "plain");

export function createCockpit(THREE, { TX, map, reach, grip }) {
  const V3 = THREE.Vector3, std = (o) => new THREE.MeshStandardMaterial(o), skin = new Map();
  const cloth = (c, f = "leather", k = 1) => { const key = c + f + k; let m = skin.get(key); if (!m) { m = TX.mat(f, { color: c, uv: true, size: 0.22, nk: k, rough: 1, macro: 0.05 }); m.side = THREE.DoubleSide; skin.set(key, m); } return m; };
  const M = {
    gloss: std({ color: "#0a0b0d", roughness: 0.12, metalness: 0.3 }), chrome: std({ color: "#c9ccd2", roughness: 0.18, metalness: 1 }), rubber: std({ color: "#101113", roughness: 0.9 }), mat: std({ color: "#1b1a1a", roughness: 1, side: THREE.DoubleSide }),
    roof: std({ color: "#8f8b84", roughness: 1, side: THREE.DoubleSide }), dark: std({ color: "#26262a", roughness: 1, side: THREE.DoubleSide }), mirror: std({ color: "#ffffff", roughness: 0.04, metalness: 1 }), wood: std({ color: "#4b2a14", roughness: 0.22 }), plastic: std({ color: "#17181a", roughness: 0.62, side: THREE.DoubleSide }),
    lit: new THREE.MeshBasicMaterial({ color: "#c6ff2e", toneMapped: false }), amber: new THREE.MeshBasicMaterial({ color: "#ff9a2e", toneMapped: false }),
  };
  const lines = new Map(), lineM = (c) => { let m = lines.get(c); if (!m) lines.set(c, (m = std({ color: c, roughness: 0.7 }))); return m; };
  // кожа сидений и низа, кожа торпедо, цвет строчки, потолок
  const STYLE = {
    old: () => ({ a: cloth("#4a4038", "wool"), b: M.plastic, line: M.chrome, roof: M.roof, trim: M.plastic, wheel: M.plastic }),
    plain: () => ({ a: cloth("#2a2b30"), b: cloth("#1b1c20", "leather", 1.3), line: lineM("#5c5f68"), roof: M.roof, trim: M.gloss, wheel: cloth("#1b1c20", "leather", 1.3) }),
    sport: (c) => ({ a: cloth("#1c1c1f"), a2: cloth(c), b: cloth("#161618", "leather", 1.4), line: lineM(c), roof: M.dark, trim: M.gloss, wheel: cloth("#141416", "leather", 1.5), mark: lineM(c) }),
    lux: () => ({ a: cloth("#7a5537"), b: cloth("#1f1a17", "leather", 1.3), line: lineM("#c79a5b"), roof: M.roof, trim: M.wood, wheel: cloth("#201b18", "leather", 1.3) }),
    tesla: () => ({ a: cloth("#d9d6cf"), b: cloth("#232428", "leather", 1.2), line: M.chrome, roof: M.dark, trim: M.wood, wheel: cloth("#1b1c20", "leather", 1.3) }),
  };

  // ───────── формы ─────────
  // мягкая коробка: рёбра скруглены сферой радиуса r
  function soft(w, h, d, r = 0.02, n = 4) {
    const g = new THREE.BoxGeometry(w, h, d, n + 2, n + 2, n + 2), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, v = new V3(), c = new V3();
    for (let i = 0; i < P.count; i++) {
      v.set(P.getX(i), P.getY(i), P.getZ(i)); const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i));
      c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); U.setXY(i, nx > 0.5 ? v.z : v.x, ny > 0.5 ? v.z : v.y);
      v.sub(c); const l = v.length(); if (l > 1e-6) { v.divideScalar(l); P.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); N.setXYZ(i, v.x, v.y, v.z); }
    }
    return g;
  }
  // поверхность по профилю [z, y], протянутая по ширине; bow(u) отодвигает края
  function loft(prof, x0, x1, bow = () => [0, 0], nx = 18) {
    const C = new THREE.CatmullRomCurve3(prof.map(([z, y]) => new V3(0, y, z)), false, "centripetal"), n = prof.length * 5, L = C.getLength(), P = [], U = [], I = [];
    for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, [bz, by] = bow((x - (x0 + x1) / 2) / ((x1 - x0) / 2)); for (let k = 0; k <= n; k++) { const p = C.getPointAt(k / n); P.push(x, p.y + by, p.z + bz); U.push(x, (k / n) * L); if (i && k) { const a = (i - 1) * (n + 1) + k - 1, b = i * (n + 1) + k - 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const tube = (pts, r, seg = 8, n = 24, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed, "centripetal"), n, r, seg, closed);

  // ───────── руль ─────────
  function steering(L, kind) {
    const g = new THREE.Group(), R = kind === "old" ? 0.196 : WHEEL.r, add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.receiveShadow = true; g.add(q); return q; };
    if (kind === "old") { // тонкий обод, две спицы, большая кнопка гудка
      add(new THREE.TorusGeometry(R, 0.0118, 12, 72), L.wheel); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; add(soft(0.007, 0.012, 0.006, 0.002, 2), L.wheel, Math.cos(a) * (R - 0.010), Math.sin(a) * (R - 0.010), -0.008, 0, 0, a); }
      for (const s of [-1, 1]) { add(soft(0.150, 0.026, 0.010, 0.0045), M.chrome, s * 0.112, -0.012, -0.012, 0, 0, s * 0.10); } add(new THREE.CylinderGeometry(0.052, 0.060, 0.03, 32).rotateX(Math.PI / 2), M.plastic, 0, 0, -0.004); add(new THREE.TorusGeometry(0.050, 0.0030, 8, 40), M.chrome, 0, 0, 0.012);
      add(new THREE.CylinderGeometry(0.030, 0.040, 0.16, 18).rotateX(Math.PI / 2), M.plastic, 0, -0.004, -0.085); return g;
    }
    const flat = kind === "sport" || kind === "tesla" ? 0.72 : 0.88, rim = new THREE.TorusGeometry(R, 0.0155, 14, 80), p = rim.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -R * flat) p.setY(i, y + (-R * flat - y) * 0.72); } rim.computeVertexNormals(); add(rim, L.wheel);
    for (const a of [0.17, Math.PI - 0.17]) add(new THREE.TorusGeometry(R, 0.0174, 12, 14, 0.62), L.wheel, 0, 0, 0, 0, 0, a - 0.31); // утолщения под руки
    if (L.mark) add(new THREE.TorusGeometry(R, 0.0162, 12, 6, 0.10), L.mark, 0, 0, 0, 0, 0, Math.PI / 2 - 0.05);
    add(soft(0.130, 0.100, 0.05, 0.024), L.wheel, 0, -0.004, 0.012); add(new THREE.TorusGeometry(0.021, 0.0026, 8, 28), M.chrome, 0, 0.002, 0.038);
    for (const s of [-1, 1]) { add(soft(0.085, 0.036, 0.018, 0.008), M.gloss, s * 0.104, 0.004, 0.012); add(soft(0.062, 0.020, 0.006, 0.0025), M.rubber, s * 0.098, 0.006, 0.022); for (const k of [-1, 0, 1]) add(soft(0.010, 0.004, 0.002, 0.0008, 2), M.lit, s * 0.098 + k * 0.018, 0.006, 0.0252); }
    add(soft(0.042, 0.092, 0.018, 0.008), kind === "lux" ? M.wood : M.gloss, 0, -0.092, 0.006); add(new THREE.CylinderGeometry(0.036, 0.046, 0.14, 18).rotateX(Math.PI / 2), L.b, 0, -0.004, -0.075);
    return g;
  }

  // ───────── приборы: один холст на все машины, рисуется, пока сидишь внутри ─────────
  const dial = document.createElement("canvas"); dial.width = 768; dial.height = 256; const dc = dial.getContext("2d"), dialT = new THREE.CanvasTexture(dial); dialT.colorSpace = THREE.SRGBColorSpace; dialT.anisotropy = 4;
  const navi = document.createElement("canvas"); navi.width = 512; navi.height = 300; const nc = navi.getContext("2d"), naviT = new THREE.CanvasTexture(navi); naviT.colorSpace = THREE.SRGBColorSpace; naviT.anisotropy = 4;
  const dialM = new THREE.MeshBasicMaterial({ map: dialT, toneMapped: false }), naviM = new THREE.MeshBasicMaterial({ map: naviT, toneMapped: false }); let drawn = 0;
  const FONT = '"Oswald", "Bebas Neue", "Arial Narrow", sans-serif', TAU = Math.PI * 2;
  const state = (o) => { const kmh = Math.abs(Math.round(o.v * 3.6 * 1.9)), sp = Math.min(1, Math.abs(o.v) / Math.max(8, o.top)); return { kmh, gear: o.v < -0.3 ? "R" : sp < 0.02 ? "P" : "D" + Math.min(6, 1 + Math.floor(sp * 6)), rpm: o.v < -0.3 ? 0.35 : 0.13 + 0.75 * ((sp * 6) % 1) * (0.5 + 0.5 * o.gas) + 0.1 * o.gas }; };
  function gauges(o, kind) {
    const c = dc, W = 768, H = 256, { kmh, gear, rpm } = state(o), night = o.night > 0.5; c.globalAlpha = 1; c.lineCap = "round"; c.textAlign = "center";
    if (kind === "old") {
      // стрелочные: чёрное поле, кремовые цифры, рыжая стрелка
      c.fillStyle = night ? "#1a1208" : "#0d0d0c"; c.fillRect(0, 0, W, H); const ink = night ? "#ffb765" : "#cfc6ae";
      const one = (x, r, max, step, k, lab, small) => {
        const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; c.strokeStyle = "#8a867c"; c.lineWidth = 5; c.beginPath(); c.arc(x, 132, r, 0, TAU); c.stroke(); c.strokeStyle = ink; c.fillStyle = ink; const n = max / step;
        for (let i = 0; i <= n * 2; i++) { const a = a0 + ((a1 - a0) * i) / (n * 2), big = i % 2 === 0; c.lineWidth = big ? 4 : 2; c.beginPath(); c.moveTo(x + Math.cos(a) * (r - 8), 132 + Math.sin(a) * (r - 8)); c.lineTo(x + Math.cos(a) * (r - (big ? 22 : 15)), 132 + Math.sin(a) * (r - (big ? 22 : 15))); c.stroke(); if (big && !small) { c.font = "500 17px " + FONT; c.fillText(String((i / 2) * step), x + Math.cos(a) * (r - 38), 138 + Math.sin(a) * (r - 38)); } }
        c.font = "500 16px " + FONT; c.fillText(lab, x, 132 + r * 0.62); const a = a0 + (a1 - a0) * Math.max(0, Math.min(1, k)); c.strokeStyle = "#ff6a1f"; c.lineWidth = 5; c.beginPath(); c.moveTo(x - Math.cos(a) * 14, 132 - Math.sin(a) * 14); c.lineTo(x + Math.cos(a) * (r - 18), 132 + Math.sin(a) * (r - 18)); c.stroke(); c.fillStyle = "#26241f"; c.beginPath(); c.arc(x, 132, 10, 0, TAU); c.fill();
      };
      one(250, 116, 160, 20, kmh / 160, "км/ч"); one(520, 116, 8, 1, rpm, "×1000"); one(70, 62, 4, 1, 0.62, "бак", true); one(702, 62, 4, 1, 0.5, "°C", true); c.fillStyle = "#111"; c.fillRect(214, 150, 72, 22); c.fillStyle = ink; c.font = "500 18px " + FONT; c.fillText("67 303", 250, 167); dialT.needsUpdate = true; return;
    }
    c.fillStyle = "#05070a"; c.fillRect(0, 0, W, H); c.globalAlpha = night ? 0.62 : 1; const acc = kind === "sport" ? "#ff4a2e" : kind === "lux" ? "#e6b566" : "#c6ff2e";
    const arc = (x, r, k, col, lab) => { const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22; c.lineWidth = 12; c.strokeStyle = "#1c222b"; c.beginPath(); c.arc(x, 138, r, a0, a1); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(x, 138, r, a0, a0 + (a1 - a0) * Math.max(0.012, Math.min(1, k))); c.stroke(); c.lineWidth = 2; c.strokeStyle = "#5b6675"; for (let i = 0; i <= 8; i++) { const a = a0 + ((a1 - a0) * i) / 8; c.beginPath(); c.moveTo(x + Math.cos(a) * (r - 18), 138 + Math.sin(a) * (r - 18)); c.lineTo(x + Math.cos(a) * (r - 26), 138 + Math.sin(a) * (r - 26)); c.stroke(); } c.fillStyle = "#8b97a6"; c.font = "500 19px " + FONT; c.fillText(lab, x, 226); };
    if (kind === "sport") { // посередине тахометр, в нём передача
      arc(384, 104, rpm, rpm > 0.8 ? "#ffffff" : acc, "об/мин × 1000"); c.fillStyle = "#ffffff"; c.font = "600 104px " + FONT; c.fillText(gear.replace("D", ""), 384, 172); c.font = "600 78px " + FONT; c.fillText(String(kmh), 130, 160); c.font = "500 20px " + FONT; c.fillStyle = "#8b97a6"; c.fillText("км/ч", 130, 194); c.font = "500 30px " + FONT; c.fillStyle = "#aeb8c4"; c.fillText(o.clock || "", 640, 120); c.fillStyle = "#1c222b"; c.fillRect(570, 150, 140, 10); c.fillStyle = acc; c.fillRect(570, 150, 92, 10); c.font = "500 18px " + FONT; c.fillStyle = "#8b97a6"; c.fillText("бензин", 640, 190);
    } else {
      arc(150, 92, kmh / 240, "#e9eef5", "км/ч"); arc(618, 92, rpm, rpm > 0.8 ? "#ff4a3a" : acc, "об/мин × 1000"); c.fillStyle = "#ffffff"; c.font = "600 74px " + FONT; c.fillText(String(kmh), 150, 162); c.font = "600 54px " + FONT; c.fillText((rpm * 8).toFixed(1), 618, 158);
      c.font = "600 88px " + FONT; c.fillStyle = acc; c.fillText(gear, 384, 140); c.font = "500 24px " + FONT; c.fillStyle = "#aeb8c4"; c.fillText(o.clock || "", 384, 60); c.fillStyle = "#1c222b"; c.fillRect(304, 186, 160, 10); c.fillStyle = "#e9eef5"; c.fillRect(304, 186, 112, 10); c.font = "500 18px " + FONT; c.fillStyle = "#8b97a6"; c.fillText("бензин", 384, 222);
    }
    c.globalAlpha = 1; dialT.needsUpdate = true;
  }
  function screen(o, kind) {
    const c = nc, W = 512, H = 300; c.fillStyle = "#0b0e13"; c.fillRect(0, 0, W, H); if (map?.width) { const s = map.width, k = Math.max(W / s, (H - 46) / s); c.save(); c.beginPath(); c.rect(0, 0, W, H - 46); c.clip(); c.globalAlpha = o.night > 0.5 ? 0.7 : 1; c.drawImage(map, (W - s * k) / 2, (H - 46 - s * k) / 2, s * k, s * k); c.restore(); }
    if (kind === "tesla") { const { kmh, gear } = state(o); c.fillStyle = "rgba(11,14,19,.86)"; c.fillRect(0, 0, 150, H - 46); c.fillStyle = "#ffffff"; c.textAlign = "center"; c.font = "600 66px " + FONT; c.fillText(String(kmh), 75, 84); c.font = "500 20px " + FONT; c.fillStyle = "#8b97a6"; c.fillText("км/ч", 75, 114); c.font = "600 46px " + FONT; c.fillStyle = "#c6ff2e"; c.fillText(gear[0], 75, 186); }
    c.fillStyle = "#0b0e13"; c.fillRect(0, H - 46, W, 46); c.fillStyle = "#e9eef5"; c.font = "500 24px " + FONT; c.textAlign = "left"; c.fillText(o.place || "Москва", 18, H - 14); c.textAlign = "right"; c.fillStyle = "#c6ff2e"; c.fillText(o.clock || "", W - 18, H - 14); naviT.needsUpdate = true;
  }

  // ───────── капли на лобовом: копятся там, где дворник давно не проходил ─────────
  const G = { uT: { value: 0 }, uRain: { value: 0 }, uPh: { value: 0 }, uLit: { value: 1 } };
  const glassM = new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vU; uniform float uT; uniform float uRain; uniform float uPh; uniform float uLit;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float age(vec2 d, float L){ float r = length(d); if (r > L || r < 0.07) return 9.0; float a = atan(d.y, d.x), k = (a - 0.06) / 1.45; if (k < 0.0 || k > 1.0) return 9.0; float c = acos(1.0 - 2.0 * k) * 0.5, u = mod(uPh, 3.14159265); return min(mod(u - c, 3.14159265), mod(u - 3.14159265 + c, 3.14159265)); }
vec4 drops(vec2 p, float s, float A, float seed){ vec2 q = p * s, c = floor(q), f = fract(q); float r = h1(c + seed); vec2 o = vec2(h1(c + seed + 3.1), h1(c + seed + 7.7)) * 0.6 + 0.2; float born = h1(c + seed + 1.7); float on = smoothstep(born * 2.2, born * 2.2 + 0.25, A) * step(r, 0.62 * uRain), R = (0.10 + 0.16 * h1(c + seed + 5.3)) * on; vec2 v = f - o; float d = length(v * vec2(1.0, 0.86)); if (R < 0.01 || d > R) return vec4(0.0); float e = d / R, l = -v.y / R; return vec4(vec3(0.55 + 0.45 * l + 0.5 * smoothstep(0.55, 1.0, e) * max(l, 0.0)), (0.22 + 0.5 * e * e) * smoothstep(1.0, 0.86, e)); }
void main(){ if (uRain < 0.02) discard; float A = min(age(vU - vec2(-0.10, -0.03), 0.52), age(vU - vec2(0.62, -0.03), 0.52)); if (A > 8.0) A = 1.6 + 0.8 * sin(uT * 0.05); vec4 a = drops(vU, 26.0, A, 0.0), b = drops(vU + 3.7, 58.0, A, 11.0); vec4 k = a.a > b.a ? a : b; if (k.a < 0.01) discard; gl_FragColor = vec4(k.rgb * uLit, k.a); }` });

  // ───────── сборка ─────────
  function build(S, id = "sedan", paint = "#c8352e") {
    const kind = kindOf(id), L = STYLE[kind](kind === "sport" ? paint : 0), g = new THREE.Group(), e = eyeOf(S), hw = S.Wd * 0.43, l = -hw - e.x, r = hw - e.x, mid = -e.x, up = 0.42 - (e.y - S.gc - S.H), belt = -0.37 + up, top = S.gc + S.H + S.cab[1] - 0.015 - e.y, zf = S.cab[2] - S.cab[0] / 2 - e.z, rake = Math.min(0.62, S.cab[3]), old = kind === "old";
    const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, P = g) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz, "YXZ"); q.receiveShadow = true; P.add(q); return q; }, D = new THREE.Group(); D.position.y = Math.min(0.03, up); g.add(D);
    const put = (geo, m, x, y, z, rx, ry, rz) => add(geo, m, x, y, z, rx, ry, rz, D), wrap = (u) => (old ? [0.02 * u * u, 0] : [0.10 * u * u, -0.012 * u * u]), z0 = Math.min(-0.86, zf - 0.12);
    put(loft([[z0, -0.40], [z0 + (-0.92 - z0) * 0.5, -0.335], [-0.90, -0.300], [-0.74, -0.298], [-0.655, -0.308], [-0.635, -0.338], [-0.655, -0.38]], l + 0.01, r - 0.01, wrap, 26), L.b); // верх торпедо
    put(loft([[-0.655, -0.38], [-0.665, -0.40], [-0.675, -0.47], [-0.72, -0.58], [-0.80, -0.70]], l + 0.01, r - 0.01, wrap, 26), old ? L.b : L.a); // лицевая сторона
    put(tube(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [mid + u * (hw - 0.02), -0.388 - (old ? 0 : 0.012) * u * u, -0.650 + (old ? 0.02 : 0.10) * u * u]; }), 0.0045, 6, 40), M.chrome);
    if (kind === "lux" || kind === "tesla") put(loft([[-0.650, -0.392], [-0.662, -0.412], [-0.668, -0.452]], l + 0.03, r - 0.03, (u) => [0.10 * u * u + 0.004, -0.012 * u * u], 26), M.wood);
    // козырёк и приборы перед глазами
    if (kind !== "tesla") {
      put(loft([[-0.80, -0.290], [-0.76, -0.240], [-0.69, -0.204], [-0.612, -0.194], [-0.598, -0.202], [-0.63, -0.210]], -0.190, 0.190, (u) => [0.022 * u * u, -0.075 * u ** 4], 16), L.b);
      put(soft(0.345, 0.125, 0.07, 0.014), M.gloss, 0, -0.270, -0.684, -0.30); put(new THREE.PlaneGeometry(0.318, 0.106), dialM, 0, -0.2685, -0.646, -0.30);
    }
    // экран: у новых машин на торпедо и повёрнут к водителю, у старых радио с часами
    if (old) { put(soft(0.19, 0.062, 0.03, 0.006), M.gloss, mid, -0.440, -0.662, 0.08); put(new THREE.PlaneGeometry(0.080, 0.022), M.amber, mid, -0.436, -0.6455, 0.08); for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.012, 0.013, 0.022, 20).rotateX(Math.PI / 2), M.chrome, mid + s * 0.076, -0.440, -0.640); }
    else { const k = kind === "tesla" ? 1.32 : 1, s = new THREE.Group(); s.position.set(mid + 0.02, -0.196 + (k - 1) * 0.02, -0.735 + (k - 1) * 0.2); s.rotation.set(-0.16, -0.24, 0, "YXZ"); s.scale.setScalar(k); D.add(s); add(soft(0.292, 0.186, 0.016, 0.0075), M.gloss, 0, 0, 0, 0, 0, 0, s); add(new THREE.PlaneGeometry(0.272, 0.159), naviM, 0, 0.004, 0.0085, 0, 0, 0, s); add(soft(0.10, 0.09, 0.03, 0.012), M.gloss, 0, -0.11, -0.02, 0.2, 0, 0, s); }
    // дефлекторы
    for (const [x, w] of [[l + 0.13, 0.13], [mid - 0.075, 0.12], [mid + 0.075, 0.12], [r - 0.13, 0.13]]) { const u = (x - mid) / hw, z = -0.652 + (old ? 0.02 : 0.10) * u * u, y = old && Math.abs(x - mid) < 0.1 ? -0.515 : -0.432; put(soft(w, 0.052, 0.012, 0.005), M.gloss, x, y, z + 0.004, 0.1); for (let i = -1; i <= 1; i++) put(soft(w * 0.88, 0.005, 0.012, 0.002, 2), old ? M.rubber : M.chrome, x, y + i * 0.014, z + 0.010, 0.1); }
    if (kind === "lux") { put(new THREE.CylinderGeometry(0.030, 0.030, 0.012, 32).rotateX(Math.PI / 2), M.chrome, mid, -0.372, -0.640, -0.1); put(new THREE.CircleGeometry(0.026, 32), M.mirror, mid, -0.372, -0.6335, -0.1); }
    // центральная консоль, рычаг, подлокотник, подстаканники
    add(loft([[-0.70, -0.46], [-0.60, -0.52], [-0.46, -0.575], [-0.28, -0.60], [0.02, -0.60], [0.06, -0.60]], mid - 0.125, mid + 0.125, (u) => [0, -0.02 * u ** 4], 10), L.trim); for (const s of [-1, 1]) add(soft(0.03, 0.22, 0.86, 0.012), L.b, mid + s * 0.135, -0.69, -0.22); add(soft(0.23, 0.09, 0.36, 0.03), L.a, mid, -0.565, 0.22);
    if (old) { add(new THREE.ConeGeometry(0.055, 0.09, 20, 1, true), M.rubber, mid, -0.56, -0.30); add(tube([[mid, -0.58, -0.30], [mid - 0.01, -0.47, -0.27], [mid - 0.02, -0.39, -0.24]], 0.0065, 8, 12), M.chrome); add(new THREE.SphereGeometry(0.026, 20, 14), M.plastic, mid - 0.021, -0.375, -0.235); }
    else { add(soft(0.05, 0.075, 0.05, 0.02), L.b, mid, -0.53, -0.30); add(new THREE.CylinderGeometry(0.02, 0.026, 0.07, 14), M.chrome, mid, -0.575, -0.30); for (const s of [0, 1]) add(new THREE.CylinderGeometry(0.038, 0.034, 0.03, 20, 1, true), M.chrome, mid + 0.045, -0.592, -0.14 + s * 0.09); }
    // руль с колонкой, подрулевые рычаги
    const wh = steering(L, kind), hold = new THREE.Group(); hold.position.set(0, WHEEL.y + D.position.y, WHEEL.z); hold.rotation.x = WHEEL.tilt; hold.add(wh); g.add(hold); for (const s of [-1, 1]) add(soft(0.10, 0.013, 0.018, 0.006), M.rubber, s * 0.085, 0.012, -0.055, 0, 0, s * 0.10, hold); add(soft(0.10, 0.085, 0.20, 0.03), L.b, 0, -0.012, -0.17, 0, 0, 0, hold);
    // двери: карта, подлокотник, ручка, верх с кожей
    for (const [x, s] of [[l, 1], [r, -1]]) {
      add(soft(0.055, 0.62, 1.95, 0.022), L.a, x - s * 0.012, belt - 0.32, -0.08); add(soft(0.085, 0.045, 1.92, 0.018), L.b, x, belt + 0.004, -0.08); add(soft(0.085, 0.05, 0.42, 0.022), L.b, x + s * 0.035, belt - 0.20, 0.02); add(soft(0.014, 0.022, 0.12, 0.006), M.chrome, x + s * 0.03, belt - 0.085, -0.30);
      add(tube([[x + s * 0.018, belt - 0.05, -0.85], [x + s * 0.020, belt - 0.07, -0.2], [x + s * 0.018, belt - 0.06, 0.7]], 0.003, 5, 20), L.line); add(new THREE.CircleGeometry(0.075, 32).rotateY(s * Math.PI / 2), M.gloss, x + s * 0.0175, belt - 0.42, -0.42); add(new THREE.TorusGeometry(0.075, 0.004, 8, 40).rotateY(Math.PI / 2), M.chrome, x + s * 0.018, belt - 0.42, -0.42);
    }
    // стойки и потолок: форма берётся из кабины этой машины
    const zt = zf + rake + 0.10; for (const [x, s] of [[l, 1], [r, -1]]) { { const lo = [x + s * 0.01, belt + 0.02, zf - 0.10], hi = [x + s * 0.082, top + 0.002, zt], at = (k) => lo.map((v, i) => v + (hi[i] - v) * k); add(tube([at(-0.05), at(0.25), at(0.5), at(0.75), at(1), at(1.08)], old ? 0.020 : 0.030, 10, 14), L.roof); } add(soft(0.05, top - belt + 0.05, 0.10, 0.02), L.roof, x + s * 0.05, (top + belt) / 2, 0.42, -0.1, 0, s * -0.12); add(tube([[x + s * 0.08, top - 0.02, zt - 0.04], [x + s * 0.085, top, 0.2], [x + s * 0.085, top - 0.02, 1.0]], 0.028, 8, 16), L.roof); }
    add(loft([[zt - 0.06, top - 0.012], [zt + 0.06, top + 0.022], [zt + 0.45, top + 0.045], [0.6, top + 0.04], [1.15, top - 0.02]], l + 0.06, r - 0.06, (u) => [0, -0.035 * u * u], 12), L.roof);
    if (zt < -0.12) { for (const x of [0.02, mid * 2 - 0.02]) add(soft(0.30, 0.013, 0.105, 0.006), L.roof, x, top - 0.004, zt + 0.055, 0.16); add(soft(0.10, 0.016, 0.06, 0.007), L.roof, mid, top + 0.014, zt + 0.12); }
    // зеркало
    { const s = new THREE.Group(); s.position.set(mid - 0.01, top - 0.052, zt - 0.01); s.rotation.set(0.10, 0.34, 0, "YXZ"); g.add(s); add(soft(0.225, 0.062, 0.022, 0.0105), M.gloss, 0, 0, 0, 0, 0, 0, s); add(new THREE.PlaneGeometry(0.208, 0.048), M.mirror, 0, 0, 0.0115, 0, 0, 0, s); add(new THREE.CylinderGeometry(0.008, 0.012, 0.07, 10), M.rubber, 0, 0.055, -0.01, 0, 0, 0, s); }
    // сиденья: своё, соседнее и диван сзади
    const seat = (x, z, w) => { add(soft(w, 0.15, 0.52, 0.055, 6), L.a, x, -0.80, z - 0.18, 0.08); add(soft(w, 0.66, 0.15, 0.06, 6), L.a, x, -0.46, z + 0.19, -0.24); if (L.a2) { add(soft(w * 0.5, 0.60, 0.15, 0.05, 5), L.a2, x, -0.46, z + 0.183, -0.24); add(soft(w * 0.5, 0.152, 0.46, 0.05, 5), L.a2, x, -0.799, z - 0.18, 0.08); } for (const s of [-1, 1]) add(soft(0.075, 0.54, 0.19, 0.035), L.b, x + s * (w / 2 - 0.02), -0.49, z + 0.15, -0.24); };
    seat(0, 0.16, 0.48); seat(mid * 2, 0.16, 0.48); for (const x of [0, mid * 2]) { add(soft(0.26, 0.17, 0.09, 0.04), L.a, x, -0.05, 0.43, -0.16); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 8), M.chrome, x + s * 0.06, -0.155, 0.41); } if (S.cab[0] > 1.95 && !S.bed) seat(mid, 1.02, hw * 1.7);
    // пол, щиток под торпедо, педали
    add(new THREE.PlaneGeometry(hw * 2, 2.5).rotateX(-Math.PI / 2), M.mat, mid, -0.95, -0.05); add(new THREE.PlaneGeometry(hw * 2, 0.42), M.mat, mid, -0.74, -0.96, -0.32); for (const [x, w] of [[-0.02, 0.10], [0.13, 0.055]]) { add(soft(w, 0.13, 0.012, 0.005), M.chrome, x, -0.80, -0.83, -0.7); for (let i = -1; i <= 1; i++) add(soft(w * 0.8, 0.010, 0.008, 0.003, 2), M.rubber, x, -0.80 + i * 0.034, -0.8225 - i * 0.028, -0.7); }
    // лобовое с каплями и дворники: лежат у низа стекла, в дождь ходят
    const lean = Math.atan2(rake + 0.06, top - belt), slope = Math.hypot(rake + 0.06, top - belt); { const q = new THREE.PlaneGeometry(hw * 2 - 0.05, slope), U = q.attributes.uv, X = q.attributes.position; for (let i = 0; i < X.count; i++) U.setXY(i, X.getX(i) + mid, X.getY(i) + slope / 2); const m = add(q, glassM, mid, (top + belt) / 2 + 0.01, zf - 0.08 + rake / 2, lean); m.renderOrder = 5; m.receiveShadow = false; m.rotation.x = lean; }
    const wip = []; for (const x of [-0.10, 0.62]) { const p = new THREE.Group(); p.position.set(x, belt + 0.005, zf - 0.11); p.rotation.x = lean; const arm = new THREE.Group(); p.add(arm); add(soft(0.46, 0.010, 0.010, 0.004, 2), M.rubber, 0.28, 0.012, -0.012, 0, 0, 0, arm); add(soft(0.30, 0.012, 0.008, 0.003, 2), M.gloss, 0.15, 0.012, -0.022, 0, 0, 0.03, arm); g.add(p); wip.push(arm); }
    g.position.set(e.x, e.y, e.z); g.userData = { wheel: wh, hold, wip, kind, R: old ? 0.196 : WHEEL.r, spin: 0, t: 0, eye: e, id };
    bake(wh); bake(g, new Set([hold, ...wip.map((w) => w.parent)])); g.traverse((o) => { if (o.isMesh) o.castShadow = o.material === L.roof || o.parent === wh; }); return g;
  }
  // детали с одним материалом склеиваются в одну: вместо шестидесяти рисований выходит десяток
  function bake(root, skip = new Set()) {
    root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map(), gone = [];
    const walk = (o) => { if (skip.has(o)) return; if (o.isMesh && !o.renderOrder) { let L = by.get(o.material); if (!L) by.set(o.material, (L = [])); const q = o.geometry; if (!q.index) q.setIndex([...Array(q.attributes.position.count).keys()]); for (const k in q.attributes) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k); L.push(q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); gone.push(o); } for (const c of o.children) walk(c); };
    for (const c of root.children) walk(c); for (const o of gone) o.parent.remove(o);
    for (const [m, L] of by) { const q = mergeGeometries(L); L.forEach((x) => x.dispose()); const k = new THREE.Mesh(q, m); k.receiveShadow = true; root.add(k); }
  }
  function update(g, o) {
    const U = g.userData; U.spin += ((o.steer || 0) * -1.9 - U.spin) * Math.min(1, o.dt * 10); U.wheel.rotation.z = U.spin; U.t = o.rain > 0.1 ? U.t + o.dt * (1.1 + o.rain) : U.t % Math.PI < 0.05 ? 0 : U.t + o.dt * 2; const a = 0.06 + 1.45 * (0.5 - 0.5 * Math.cos(U.t * 2)); U.wip.forEach((w) => (w.rotation.z = a));
    G.uT.value = o.now / 1000; G.uPh.value = U.t; G.uRain.value += (Math.min(1, o.rain || 0) - G.uRain.value) * Math.min(1, o.dt * 0.8); G.uLit.value = 1 - 0.72 * (o.night || 0);
    if (o.now - drawn > 55 || o.now < drawn) { drawn = o.now; gauges(o, U.kind); if (U.kind !== "old" && (((o.now / 55) | 0) % 5 === 0 || !U.seen)) { U.seen = true; screen(o, U.kind); } } const k = o.night > 0.5 ? 0.75 : 1; dialM.color.setScalar(k); naviM.color.setScalar(k * 0.95);
  }

  // ───────── водитель ─────────
  const T = new V3(), pole = new V3(), n = new V3(), rr = new V3(), up = new V3(), d = new V3(), pm = new V3(), X = new V3(), hv = new V3(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const LEAN = 0.34, NECK = [-0.10, -0.08]; // спина откинута, грудь и шея возвращают голову ровно
  function seated(man, A, foot) {
    man.inner.position.set(0, 0, 0); man.inner.rotation.set(0, 0, 0); man.hips.position.copy(man.base); man.hips.rotation.set(LEAN, 0, 0); man.torso.rotation.set(NECK[0], 0, 0); man.chest.rotation.set(NECK[1], 0, 0); man.neck.rotation.set(-0.06, 0, 0); man.head.rotation.set(-0.10, 0, 0); man.clav.forEach((c) => c.rotation.set(0, 0, 0));
    man.root.position.set(0, 0, 0); man.root.rotation.set(0, 0, 0); man.root.updateWorldMatrix(true, true); man.head.getWorldPosition(hv); A.worldToLocal(hv); man.root.position.set(-hv.x, -hv.y - man.eye[1], -hv.z - man.eye[2] + 0.03);
    // ноги к педалям: колено находим по длине бедра и голени
    for (const i of [0, 1]) { const s = i ? 1 : -1, hip = man.legs[i].position, c = Math.cos(LEAN), sn = Math.sin(LEAN), y = man.root.position.y + man.base.y + hip.y * c - hip.z * sn, z = man.root.position.z + man.base.z + hip.y * sn + hip.z * c, A0 = Math.abs(man.knees[i].position.y), B0 = Math.abs(man.feet[i].position.y); const [ty, tz] = foot(i), dy = ty - y, dz = tz - z, D = Math.min(A0 + B0 - 0.01, Math.hypot(dy, dz)), al = Math.atan2(-dz, -dy), be = Math.acos(Math.max(-1, Math.min(1, (A0 * A0 + D * D - B0 * B0) / (2 * A0 * D)))), ga = Math.acos(Math.max(-1, Math.min(1, (A0 * A0 + B0 * B0 - D * D) / (2 * A0 * B0)))); const th = al + be, sh = th - (Math.PI - ga); man.legs[i].rotation.set(th - LEAN, 0, s * 0.10); man.knees[i].rotation.set(sh - th, 0, 0); man.feet[i].rotation.set(-sh + 0.55, 0, 0); }
  }
  function sit(g, man) {
    if (man.root.parent !== g) g.add(man.root); const U = g.userData; seated(man, g, (i) => (i ? [-0.86, -0.70] : [-0.87, -0.62])); man.root.updateWorldMatrix(true, true); U.hold.updateWorldMatrix(true, false);
    const W = U.hold.matrixWorld, turned = 0.6 * Math.tanh(U.spin / 0.6), R = U.R; n.set(0, 0, 1).transformDirection(W);
    for (const s of [-1, 1]) {
      const a = (s > 0 ? 0.20 : Math.PI - 0.20) + turned; T.set(Math.cos(a) * R, Math.sin(a) * R, 0).applyMatrix4(W); rr.set(Math.cos(a), Math.sin(a), 0).transformDirection(W); up.set(-Math.sin(a) * s, Math.cos(a) * s, 0).transformDirection(W); // вдоль обода, вверх для этой руки
      d.copy(n).multiplyScalar(-0.965).addScaledVector(rr, -0.26).normalize(); // куда смотрят пальцы: вперёд и за обод
      Y.copy(d).negate(); Z.copy(up).negate(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); q1.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); pm.copy(X).multiplyScalar(-s); // ладонь
      T.addScaledVector(d, -0.083).addScaledVector(pm, -0.027); pole.set(s * 0.62, -0.78, 0.25).transformDirection(g.matrixWorld); reach(man, s, T, pole, q1); grip(man, s, 1, "rim");
    }
  }
  const Y = new V3(), Z = new V3();
  const setEnv = (e) => { for (const m of [M.gloss, M.chrome, M.mirror, M.wood]) { m.envMap = e; m.needsUpdate = true; } };
  const dispose = (g) => { g.parent?.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); };
  return { build, update, sit, setEnv, dispose, seated };
}
