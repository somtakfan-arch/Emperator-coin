// Малая Пироговская улица вручную, как в жизни: дома по серии и году постройки, главный корпус МПГУ
// с ротондой, колоннадой и куполом, машины у тротуаров, бордюры, подъезды с козырьками, шлагбаумы во дворы, знаки.
// Данные — pirdata.js, его делает tools/map/street.py из OpenStreetMap.
import { inPoly } from "./geo.js";
import { slim, solo } from "./slim.js";
import { STREET, BOX, ROT, LOOK, CARS, CURB, ENT, GATE, BENCH, BIN, BOLL, SIGN, SHOP, REAL } from "./pirdata.js";

// ширина проезжей части: в две стороны с парковкой у обоих тротуаров — 11 м, в одну сторону — 8,5 м
const roadW = (oneway, cl) => (oneway ? (cl === 5 ? 8 : 8.5) : 11);
// ротонда: подиум выступает из стены на 2,7 м, колонны стоят на нём в 1,6 м от стены
const POD = 2.7, COLR = 1.6, COL_Y = 5.6, COL_TOP = 15.0, DRUM_Y = 15.4, DRUM_H = 5.0, DOME_H = 6.2, DRUM_R = 7.0;
// машины: длина и ширина (седан, хэтчбек, кроссовер)
const CAR_DIM = [[4.6, 1.8], [4.1, 1.75], [4.7, 1.9]];
// металлические двери подъездов: коричневые, серые, тёмно-зелёные
const DOOR_C = ["#4a3f38", "#3d4247", "#5b4a3b", "#2f4a3c", "#4b5560", "#6b5a48"];
const PALETTE = ["#ececea", "#16171a", "#acb0b4", "#62666c", "#203052", "#28509a", "#961c1e", "#c4b496", "#503428", "#203e30", "#ecba1e", "#c85a1e", "#621420"];

function arcRing(cx, cz, r0, r1, a0, a1, n) {
  const pts = [];
  for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; pts.push(cx + Math.cos(a) * r1, cz + Math.sin(a) * r1); }
  for (let k = n; k >= 0; k--) { const a = a0 + ((a1 - a0) * k) / n; pts.push(cx + Math.cos(a) * r0, cz + Math.sin(a) * r0); }
  return new Float32Array(pts);
}
function circle(cx, cz, r, n) {
  const pts = [];
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pts.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r); }
  return new Float32Array(pts);
}
function record(t, rings, o) {
  const R = rings[0];
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, sx = 0, sz = 0;
  for (let q = 0; q < R.length; q += 2) { x0 = Math.min(x0, R[q]); x1 = Math.max(x1, R[q]); z0 = Math.min(z0, R[q + 1]); z1 = Math.max(z1, R[q + 1]); sx += R[q]; sz += R[q + 1]; }
  return Object.assign({ rings, mh: 0, flags: 0, rs: 0, rh: 0, fh: 3.2, lv: 0, street: 0, house: 0, name: 0, box: [x0, z0, x1, z1], cx: sx / (R.length / 2), cz: sz / (R.length / 2), tile: t, idx: t.b.length }, o);
}
// расстояние от точки до контура дома
function edgeDist(R, x, z) {
  let best = 1e9;
  for (let p = 0, q = R.length - 2; p < R.length; q = p, p += 2) {
    const ax = R[q], az = R[q + 1], dx = R[p] - ax, dz = R[p + 1] - az, l2 = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
  }
  return best;
}
// исторические фасады витрин не получают: МПГУ, красный кирпич, модерн, заколоченный дом, барабан купола
const NO_SHOP = new Set([10, 11, 12, 15, 18]);
// прямоугольник машины для столкновений: вперёд — (-sin a, -cos a)
function carRect(x, z, a, m) {
  const [L, W] = CAR_DIM[m] || CAR_DIM[0];
  const fx = -Math.sin(a) * L / 2, fz = -Math.cos(a) * L / 2, rx = Math.cos(a) * W / 2, rz = -Math.sin(a) * W / 2;
  return new Float32Array([x + fx + rx, z + fz + rz, x + fx - rx, z + fz - rz, x - fx - rx, z - fz - rz, x - fx + rx, z - fz + rz, x + fx + rx, z + fz + rz]);
}

// ───────── настоящие магазины и кафе улицы: игровые точки у своих дверей ─────────
// магазины считаются как в world.js (продукты, аптека), кафе — бизнесы, которые можно купить
const SHOP_V = [[40, 45, 0, 3, 7, "#3f9e4a"], [60, 75, 0, 2.5, 6, "#1fa38a"]];
const PLACE = { "Магнит": ["mp-magnit", "#d8252e"], "36,6": ["mp-366", "#1f8f5a"], "Кофемания": ["mp-kofemania", "#6b4429"], "Хинкальная": ["mp-hinkalnaya", "#b0452e"], "Линдфорс": ["mp-lindfors", "#d9a21b"], "Fave": ["mp-fave", "#2f8f9d"] };
export function addRealPlaces(markers, D, d) {
  const W = D.wealth || 1;
  for (const [kind, name, val, x, z, fx, fz, nx, nz, h, addr] of REAL) {
    if (markers.some((m) => Math.hypot(m.x - x, m.z - z) < 10)) continue; // не встаём на чужую точку
    const [id, color] = PLACE[name] || ["mp-" + markers.length, "#c8352e"];
    const at = { id, name, x, z, fx, fz, nx, nz, h, addr, d, district: D.id, color };
    if (kind === "shop") {
      const [b, r, g, a0, a1] = SHOP_V[val] || SHOP_V[0];
      markers.push({ kind, ...at, base: Math.round(b * W), rate: Math.round(r * W), goods: Math.round(g * W), aMin: a0, aMax: a1 });
    } else markers.push({ kind, ...at, price: val, rate: Math.max(2, Math.round(val / 300)), cap: Math.round(val * 0.7), fence: false, picks: false, cars: false, gamble: false });
    const m = markers[markers.length - 1];
    m.ref = m; // как у остальных точек: buildMarkers делает так же
  }
}

// ───────── данные карты: правим дома и улицу, пока тайл ещё не пошёл в дело ─────────
export function patchGeo(G) {
  const si = G.STR.indexOf(STREET);
  if (si < 0) return;
  // в одну сторону едут посередине: по бокам стоят машины
  for (const e of G.edges) if (e.name === si) { e.w = roadW(e.oneway, e.cl); if (e.oneway) e.lane = 0; }
  const T = G.T;
  const apply = (b, o) => {
    if (o.st != null) b.st = o.st;
    if (o.wall) b.wall = o.wall;
    if (o.roof) b.roof = o.roof;
    if (o.fh) b.fh = o.fh;
    if (o.lv) b.lv = o.lv;
    if (o.rs != null) b.rs = o.rs;
    if (o.rh != null) b.rh = o.rh;
    if (o.gfl != null) b.gfl = o.gfl;
    const top = o.h ?? (o.lv && o.fh ? o.lv * o.fh + 0.6 : null);
    if (top != null) b.h = b.mh + top + (b.rs && b.rh ? b.rh : 0);
  };
  G.patch = (t) => {
    const x0 = t.i * T, z0 = t.j * T;
    if (x0 > BOX[2] || x0 + T < BOX[0] || z0 > BOX[3] || z0 + T < BOX[1]) return;
    for (const r of t.r) if (r.name === si && !(r.flags & 4)) r.w = roadW(r.flags & 1, r.cl);
    let mpgu = null;
    LOOK.forEach((o, k) => {
      const [px, pz] = o.p;
      for (const b of t.b) {
        if (b.flags & 1 || px < b.box[0] || px > b.box[2] || pz < b.box[1] || pz > b.box[3] || !inPoly(b.rings, px, pz)) continue;
        apply(b, o);
        if (k === 0) mpgu = b;
      }
    });
    // первый этаж: витрины там, где по карте магазин, кафе или аптека, у остальных домов — без витрин
    const shops = [];
    for (let k = 0; k < SHOP.length; k += 2) {
      const x = SHOP[k], z = SHOP[k + 1];
      if (x >= x0 - 3 && x <= x0 + T + 3 && z >= z0 - 3 && z <= z0 + T + 3) shops.push(x, z);
    }
    for (const b of t.b) {
      if (b.flags & 1 || b.mh > 0.1 || NO_SHOP.has(b.st)) continue;
      let has = false;
      for (let k = 0; k < shops.length && !has; k += 2) {
        const x = shops[k], z = shops[k + 1];
        if (x < b.box[0] - 2 || x > b.box[2] + 2 || z < b.box[1] - 2 || z > b.box[3] + 2) continue;
        has = inPoly(b.rings, x, z) || edgeDist(b.rings[0], x, z) < 2;
      }
      if (has) b.gfl = 1;
      else if (b.gfl == null && (b.st === 2 || b.st === 3 || b.st === 5 || b.st === 7)) b.gfl = 0;
    }
    // светофоры стоят на оси улицы — переносим на углы, к бордюрам
    const sig = [];
    for (const p of t.sig) {
      let best = null, bd = 2;
      for (const r of t.r) {
        if (r.name !== si || r.flags & 4) continue;
        const P = r.pts;
        for (let q = 2; q < P.length; q += 2) {
          const ax = P[q - 2], az = P[q - 1], dx = P[q] - ax, dz = P[q + 1] - az, l2 = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l2));
          const d = Math.hypot(p[0] - ax - dx * u, p[1] - az - dz * u);
          if (d < bd) { bd = d; const l = Math.sqrt(l2); best = [-dz / l, dx / l, r.w / 2 + 0.7]; }
        }
      }
      if (best) { sig.push([p[0] + best[0] * best[2], p[1] + best[1] * best[2]], [p[0] - best[0] * best[2], p[1] - best[1] * best[2]]); }
      else sig.push(p);
    }
    t.sig = sig;
    // ротонда МПГУ: подиум с арками и террасой, барабан с фризом и купол
    if (Math.floor(ROT.cx / T) === t.i && Math.floor(ROT.cz / T) === t.j) {
      const st = mpgu || { wall: [221, 214, 196], street: 0, house: 0 };
      t.b.push(record(t, [arcRing(ROT.cx, ROT.cz, ROT.r - 0.8, ROT.r + POD, ROT.a0 - 0.05, ROT.a1 + 0.05, 20)], { h: COL_Y, st: 10, fh: 5.0, lv: 1, wall: st.wall, roof: st.wall, street: st.street, house: st.house, gfl: 0 }));
      t.b.push(record(t, [circle(ROT.cx, ROT.cz, DRUM_R, 28)], { mh: DRUM_Y, h: DRUM_Y + DRUM_H + DOME_H, st: 18, rs: 4, rh: DOME_H, wall: st.wall, roof: [178, 183, 186], fh: DRUM_H, gfl: 0 }));
    }
    // машины у тротуара — в них упираешься, как в стену
    for (let k = 0; k < CARS.length; k += 5) {
      const x = CARS[k], z = CARS[k + 1];
      if (Math.floor(x / T) !== t.i || Math.floor(z / T) !== t.j) continue;
      t.bar.push({ k: 0, h: 1.5, car: k, pts: carRect(x, z, CARS[k + 2], CARS[k + 3]) });
    }
  };
}

// ───────── что стоит на улице ─────────
export function createPirogovka(THREE, art, G, cutAt, cars3d, SPECS) {
  const MAT = art.MAT;
  const T = G.T;
  const o3 = new THREE.Object3D();
  const G1 = new THREE.BoxGeometry(1, 1, 1);
  const plane = new THREE.PlaneGeometry(1, 1);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const canvasTex = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const M = {
    curb: std({ color: "#a29e97", roughness: 0.85 }),
    door: std({ color: "#ffffff", roughness: 0.5, metalness: 0.3 }),
    frame: std({ color: "#8e8981", roughness: 0.75 }),
    intercom: std({ color: "#b9bcbf", roughness: 0.35, metalness: 0.7 }),
    canopy: std({ color: "#c6c1b7", roughness: 0.9 }),
    step: std({ color: "#aaa59c", roughness: 0.95 }),
    gateBox: std({ color: "#2c2f34", roughness: 0.5, metalness: 0.4 }),
    arm: std({ map: canvasTex(256, 8, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "#f2efe8" : "#d42c26"; g.fillRect((k * w) / 8, 0, w / 8 + 1, h); } }), roughness: 0.6 }),
    back: std({ color: "#8d9197", roughness: 0.5, metalness: 0.5 }),
    bin: std({ color: "#3d4a44", roughness: 0.6, metalness: 0.3 }),
    trim: art.cutMaterial(std({ color: "#ebe6da", roughness: 0.78 }), cutAt),
    metal: art.cutMaterial(std({ color: "#a7adb1", roughness: 0.32, metalness: 0.75 }), cutAt),
  };
  // знаки: одностороннее, въезд запрещён, платная парковка, пешеходный переход
  const blueSq = (g, w, h) => { g.fillStyle = "#f4f4f2"; g.fillRect(0, 0, w, w); g.fillStyle = "#1f5fbf"; g.fillRect(6, 6, w - 12, w - 12); };
  const SIGN_TEX = [
    canvasTex(128, 128, (g, w) => { blueSq(g, w); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(64, 18); g.lineTo(96, 56); g.lineTo(74, 56); g.lineTo(74, 110); g.lineTo(54, 110); g.lineTo(54, 56); g.lineTo(32, 56); g.closePath(); g.fill(); }),
    canvasTex(128, 128, (g) => { g.fillStyle = "#f4f4f2"; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = "#d62a24"; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(22, 54, 84, 20); }),
    canvasTex(128, 192, (g, w) => {
      blueSq(g, w); g.fillStyle = "#fff"; g.font = "bold 92px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("P", 64, 68);
      g.fillStyle = "#f4f4f2"; g.fillRect(0, 134, 128, 58); g.strokeStyle = "#222"; g.lineWidth = 4; g.strokeRect(6, 140, 116, 46);
      g.fillStyle = "#222"; g.font = "bold 40px sans-serif"; g.fillText("₽", 64, 164);
    }),
    canvasTex(128, 128, (g, w) => {
      blueSq(g, w); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(64, 14); g.lineTo(114, 108); g.lineTo(14, 108); g.closePath(); g.fill();
      g.fillStyle = "#111"; for (let k = 0; k < 4; k++) g.fillRect(30 + k * 18, 92, 9, 12);
      g.beginPath(); g.arc(66, 44, 7, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = "#111"; g.lineCap = "round";
      g.beginPath(); g.moveTo(64, 52); g.lineTo(60, 72); g.lineTo(52, 86); g.moveTo(60, 72); g.lineTo(70, 86); g.moveTo(63, 58); g.lineTo(52, 66); g.moveTo(63, 58); g.lineTo(74, 64); g.stroke();
    }),
  ];
  const SIGN_M = SIGN_TEX.map((map, k) => std({ map, roughness: 0.5, alphaTest: k === 1 ? 0.5 : 0, transparent: false }));

  // ───────── сборка геометрии ─────────
  const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  function merge(parts) {
    const pos = [], nor = [], col = [];
    for (const [g0, c] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
      if (c) for (let i = 0; i < p.length / 3; i++) col.push(c[0], c[1], c[2]);
      if (g !== g0) g.dispose();
      g0.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    if (col.length) geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.rotateY(Math.PI / 2); // перед машины смотрит в −z, как у всех машин в игре
    geo.computeBoundingSphere();
    return geo;
  }
  // те же модели, что ездят по городу, только проще
  // масса, скорость, с которой не держит, половины размеров
  const LOOSE = {
    bench: { m: 62, give: 3.4, h: 0.9, s: "wood3", bits: ["#a86f48", "#8a5a38"], n: 10, box: [0.9, 0.46, 0.24] }, bin: { m: 15, give: 1.2, h: 0.8, s: "clank1", bits: ["#d8d6cf", "#9a2a22", "#3a6a4a", "#d9c25a"], n: 13, box: [0.21, 0.4, 0.21] }, tank: { m: 130, give: 4.6, h: 1.3, s: "clank0", bits: ["#d8d6cf", "#8c1f1a", "#2f5f9a", "#c9b27a", "#30343a"], n: 22, box: [0.7, 0.65, 0.5] },
    boll: { m: 34, give: 4.2, h: 0.9, s: "clank1", box: [0.08, 0.45, 0.08] }, arm: { m: 16, give: 0.9, h: 1.05, s: "clank1", bits: ["#d2282b", "#eeeeea"], n: 9, box: [2.05, 0.05, 0.05] }, box: { m: 70, give: 5.4, h: 1.1, s: "clank0", zap: 1, box: [0.21, 0.55, 0.18] }, sign: { m: 22, give: 2.8, h: 3, s: "clank1", tall: 1, box: [0.05, 1.5, 0.05] },
  };
  const CAR_ID = ["camry", "solaris", "kruzak"], CAR_GEO = CAR_ID.map((id) => cars3d.parked(SPECS[id])), STAND = CAR_ID.map((id) => ({ userData: { shape: id }, visible: true, parent: true }));
  const bodyM = cars3d.paint("#ffffff");

  // ───────── машины у тротуаров ─────────
  // Триста машин. Вблизи рисуем целиком, дальше проще, а тех, что за домами, не рисуем вовсе
  const root = new THREE.Group(), FAR = [24, 62], cand = [], mc = new THREE.Color(), dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); let sets = null, stale = false; root.userData.still = true;
  const many = (geo, mat, n, col, layer) => { const m = new THREE.InstancedMesh(solo(THREE, geo), mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (col) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); if (layer) { m.layers.set(3); m.castShadow = true; m.customDepthMaterial = dark; } else m.receiveShadow = true; root.add(m); return m; };
  function carSets() {
    sets = CAR_GEO.map((g, k) => {
      let n = 0; for (let i = 3; i < CARS.length; i += 5) if (CARS[i] === k) n++; const slims = [[1, 0], [0.4, 0.03], [0.12, 0.09]].map(([q, e]) => [g.body, g.rest].map((a) => (q === 1 ? a : slim(THREE, a, q, e))));
      return { far: slims[2], lod: slims.map(([b, r]) => [many(b, bodyM, n, true), many(r, cars3d.MAT.roll, n)]), dark: many(g.dark, cars3d.MAT.roll, n, false, true) };
    });
  }
  function showCars(S, cam) {
    if (!sets || !S.sift(cand, cam, stale, 70, 5)) return; stale = false; for (const s of sets) { for (const L of s.lod) L[0].count = L[1].count = 0; s.dark.count = 0; }
    for (const v of cand) { if (!v.on || v.body) continue; const s = sets[v.k], d = Math.hypot(v.x - cam.position.x, v.z - cam.position.z), L = s.lod[d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2]; L[0].setMatrixAt(L[0].count, v.m); L[0].setColorAt(L[0].count++, v.c); L[1].setMatrixAt(L[1].count++, v.m); if (d < 150) s.dark.setMatrixAt(s.dark.count++, v.m); }
    for (const s of sets) for (const m of [...s.lod.flat(), s.dark]) { m.visible = m.count > 0; if (m.count) for (const [a, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * w); a.needsUpdate = true; } }
  }
  const free = (t, k) => { const b = t.bar.find((b) => b.car === k); if (b) b.off = false; return b; }; // стенка вокруг машины: пропадает, когда машину сдвинули
  function dropCars(key) { let n = 0; for (const v of cand) if (v.key !== key) cand[n++] = v; if (n < cand.length) { cand.length = n; stale = true; } }

  // ───────── колоннада ротонды ─────────
  function colGeo() {
    const H = COL_TOP - COL_Y, parts = [];
    const add = (g, y) => { g.translate(0, y, 0); parts.push([g, null]); };
    add(new THREE.BoxGeometry(1.3, 0.26, 1.3), 0.13);
    add(new THREE.CylinderGeometry(0.6, 0.64, 0.22, 16), 0.37);
    add(new THREE.CylinderGeometry(0.44, 0.5, H - 1.06, 16), 0.48 + (H - 1.06) / 2);
    add(new THREE.CylinderGeometry(0.47, 0.44, 0.08, 16), H - 0.62);
    add(new THREE.CylinderGeometry(0.68, 0.47, 0.3, 16), H - 0.43);
    add(new THREE.BoxGeometry(1.44, 0.26, 1.44), H - 0.13);
    const g = merge(parts);
    g.rotateY(-Math.PI / 2);
    return g;
  }
  // кольцевой сектор: внешняя дуга, низ, верх, торцы
  function sector(r0, r1, y0, y1, a0, a1, n) {
    const pos = [], nor = [];
    const P = (r, a, y) => [ROT.cx + Math.cos(a) * r, y, ROT.cz + Math.sin(a) * r];
    const quad = (A, B, C, D, nx, ny, nz) => { for (const p of [A, B, C, A, C, D]) { pos.push(...p); nor.push(nx, ny, nz); } };
    for (let k = 0; k < n; k++) {
      const a = a0 + ((a1 - a0) * k) / n, b = a0 + ((a1 - a0) * (k + 1)) / n, m = (a + b) / 2;
      quad(P(r1, a, y0), P(r1, a, y1), P(r1, b, y1), P(r1, b, y0), Math.cos(m), 0, Math.sin(m));
      quad(P(r0, a, y1), P(r0, b, y1), P(r1, b, y1), P(r1, a, y1), 0, 1, 0);
      quad(P(r0, a, y0), P(r1, a, y0), P(r1, b, y0), P(r0, b, y0), 0, -1, 0);
    }
    for (const [a, s] of [[a0, -1], [a1, 1]]) quad(P(r0, a, y0), P(r0, a, y1), P(r1, a, y1), P(r1, a, y0), -Math.sin(a) * s, 0, Math.cos(a) * s);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    return geo;
  }
  function rotunda(grp, own) {
    const { cx, cz, r, a0, a1 } = ROT;
    // колонны
    const N = 8, cols = new THREE.InstancedMesh(colGeo(), M.trim, N);
    own.push(cols.geometry);
    for (let k = 0; k < N; k++) {
      const a = a0 + 0.07 + ((a1 - a0 - 0.14) * k) / (N - 1), R = r + COLR;
      o3.position.set(cx + Math.cos(a) * R, COL_Y, cz + Math.sin(a) * R); o3.rotation.set(0, -a, 0); o3.scale.set(1, 1, 1); o3.updateMatrix();
      cols.setMatrixAt(k, o3.matrix);
    }
    cols.castShadow = true; cols.receiveShadow = true; cols.computeBoundingSphere(); grp.add(cols);
    // антаблемент и карниз над колоннами
    for (const g of [sector(r - 0.3, r + COLR + 0.78, COL_TOP, COL_TOP + 1.3, a0 - 0.03, a1 + 0.03, 24), sector(r - 0.3, r + COLR + 1.08, COL_TOP + 1.3, COL_TOP + 1.8, a0 - 0.05, a1 + 0.05, 24)]) {
      const m = new THREE.Mesh(g, M.trim); m.castShadow = true; m.receiveShadow = true; grp.add(m); own.push(g);
    }
    // балюстрада по краю террасы на подиуме
    const rb = r + POD - 0.28, list = [];
    const colA = [];
    for (let k = 0; k < N; k++) colA.push(a0 + 0.07 + ((a1 - a0 - 0.14) * k) / (N - 1));
    for (let a = a0 - 0.04; a <= a1 + 0.04; a += 0.3 / rb) if (!colA.some((c) => Math.abs(c - a) * (r + COLR) < 0.9)) list.push(a);
    const bal = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 0.72, 8), M.trim, list.length);
    own.push(bal.geometry);
    list.forEach((a, k) => { o3.position.set(cx + Math.cos(a) * rb, COL_Y + 0.48, cz + Math.sin(a) * rb); o3.rotation.set(0, 0, 0); o3.updateMatrix(); bal.setMatrixAt(k, o3.matrix); });
    bal.computeBoundingSphere(); grp.add(bal);
    for (const g of [sector(rb - 0.18, rb + 0.18, COL_Y + 0.84, COL_Y + 0.98, a0 - 0.05, a1 + 0.05, 24), sector(rb - 0.2, rb + 0.2, COL_Y, COL_Y + 0.12, a0 - 0.05, a1 + 0.05, 24)]) {
      const m = new THREE.Mesh(g, M.trim); grp.add(m); own.push(g);
    }
    // фонарик на куполе
    const topY = DRUM_Y + DRUM_H + DOME_H;
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 1.7, 16), M.trim); lan.position.set(cx, topY + 0.55, cz);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.metal); cap.position.set(cx, topY + 1.4, cz);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 1.6, 8), M.metal); spire.position.set(cx, topY + 3.1, cz);
    for (const m of [lan, cap, spire]) { m.castShadow = true; grp.add(m); own.push(m.geometry); }
  }

  // ───────── раскладка по тайлам ─────────
  const byTile = new Map();
  const put = (kind, x, z, k) => {
    const key = Math.floor(x / T) + "," + Math.floor(z / T);
    let b = byTile.get(key); if (!b) byTile.set(key, (b = { cars: [], curb: [], ent: [], gate: [], bench: [], bin: [], boll: [], sign: [] }));
    b[kind].push(k);
  };
  for (let k = 0; k < CARS.length; k += 5) put("cars", CARS[k], CARS[k + 1], k);
  CURB.forEach((P, ci) => { for (let q = 2; q < P.length; q += 2) put("curb", (P[q - 2] + P[q]) / 2, (P[q - 1] + P[q + 1]) / 2, [ci, q]); });
  for (let k = 0; k < ENT.length; k += 3) put("ent", ENT[k], ENT[k + 1], k);
  for (let k = 0; k < GATE.length; k += 3) put("gate", GATE[k], GATE[k + 1], k);
  for (let k = 0; k < BENCH.length; k += 3) put("bench", BENCH[k], BENCH[k + 1], k);
  for (let k = 0; k < BIN.length; k += 3) put("bin", BIN[k], BIN[k + 1], k);
  for (let k = 0; k < BOLL.length; k += 2) put("boll", BOLL[k], BOLL[k + 1], k);
  for (let k = 0; k < SIGN.length; k += 4) put("sign", SIGN[k], SIGN[k + 1], k);

  // стена дома под точкой входа: ближайшее ребро и наружная нормаль
  function wallAt(t, x, z) {
    let best = null, bd = 3.5;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const tt = a || c ? G.tile(t.i + a, t.j + c) : t;
      if (!tt) continue;
      for (const b of tt.b) {
        if (b.flags & 1 || b.mh > 0.5 || x < b.box[0] - 4 || x > b.box[2] + 4 || z < b.box[1] - 4 || z > b.box[3] + 4) continue;
        const R = b.rings[0];
        for (let p = 0, q = R.length - 2; p < R.length; q = p, p += 2) {
          const ax = R[q], az = R[q + 1], dx = R[p] - ax, dz = R[p + 1] - az, l2 = dx * dx + dz * dz;
          if (l2 < 1) continue;
          const u = Math.max(0.08, Math.min(0.92, ((x - ax) * dx + (z - az) * dz) / l2));
          const px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz);
          if (d < bd) { bd = d; const l = Math.sqrt(l2); best = { b, x: px, z: pz, nx: -dz / l, nz: dx / l }; }
        }
      }
    }
    if (!best) return null;
    if (inPoly(best.b.rings, best.x + best.nx * 0.4, best.z + best.nz * 0.4)) { best.nx = -best.nx; best.nz = -best.nz; }
    return best;
  }
  const inst = (geo, mat, list, set, shadow = false) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, k) => { set(it, k); o3.updateMatrix(); m.setMatrixAt(k, o3.matrix); });
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere();
    return m;
  };

  function decorate(t, grp, own) {
    const B = byTile.get(t.i + "," + t.j);
    if (Math.floor(ROT.cx / T) === t.i && Math.floor(ROT.cz / T) === t.j) rotunda(grp, own);
    if (!B) return;
    const add = (m) => (m && grp.add(m), m), posts = (grp.userData.posts ||= []); // что можно снести: smash.js
    // машины у тротуаров
    for (let model = 0; model < 3; model++) {
      const list = B.cars.filter((k) => CARS[k + 3] === model);
      if (!list.length) continue;
      const set = (k) => { o3.position.set(CARS[k], 0, CARS[k + 1]); o3.rotation.set(0, CARS[k + 2], 0); o3.scale.set(1, 1, 1); };
      if (!sets) carSets(); const key = t.i + "," + t.j, paint = (m) => { list.forEach((k, i) => m.setColorAt(i, mc.set(PALETTE[CARS[k + 4]] || "#888"))); return m; };
      for (const k of list) { set(k); o3.updateMatrix(); const x = CARS[k], z = CARS[k + 1]; cand.push({ key, k: model, x, z, m: o3.matrix.clone(), c: new THREE.Color(PALETTE[CARS[k + 4]] || "#888"), on: false, still: true, body: null, dir: CARS[k + 2], L: SPECS[CAR_ID[model]].L, W: SPECS[CAR_ID[model]].Wd, g: STAND[model], shape: CAR_ID[model], paint: PALETTE[CARS[k + 4]] || "#888", bar: free(t, k), x0: x - 2.9, z0: z - 2.9, x1: x + 2.9, z1: z + 2.9, y0: 0, y1: 2.1 }); } stale = true;
      for (const m of [paint(inst(sets[model].far[0], bodyM, list, set)), inst(sets[model].far[1], cars3d.MAT.roll, list, set)]) { m.userData.direct = true; m.layers.set(1); add(m); } // в отражениях хватает самых простых
    }
    // бордюры
    add(inst(G1, M.curb, B.curb, ([ci, q]) => {
      const P = CURB[ci], ax = P[q - 2], az = P[q - 1], bx = P[q], bz = P[q + 1];
      o3.position.set((ax + bx) / 2, 0.1, (az + bz) / 2); o3.rotation.set(0, -Math.atan2(bz - az, bx - ax), 0); o3.scale.set(Math.hypot(bx - ax, bz - az) + 0.03, 0.2, 0.2);
    }));
    // подъезды: дверь, крыльцо, козырёк и лампа над дверью
    const ents = [];
    for (const k of B.ent) { const w = wallAt(t, ENT[k], ENT[k + 1]); if (w) ents.push({ ...w, kind: ENT[k + 2] }); }
    const SZ = [{ dw: 1.2, dh: 2.1, cw: 2.2, cd: 1.5, cy: 2.75, sw: 2.0, sd: 1.4 }, { dw: 1.9, dh: 2.7, cw: 3.2, cd: 1.8, cy: 3.3, sw: 3.4, sd: 1.8 }, { dw: 1.0, dh: 2.0, cw: 0, cd: 0, cy: 2.5, sw: 0, sd: 0 }];
    // side — сдвиг вдоль стены
    const at = (e, out, y, sx, sy, sz, side = 0) => { o3.position.set(e.x + e.nx * out - e.nz * side, y, e.z + e.nz * out + e.nx * side); o3.rotation.set(0, Math.atan2(e.nx, e.nz), 0); o3.scale.set(sx, sy, sz); };
    add(inst(G1, M.frame, ents, (e) => { const s = SZ[e.kind]; at(e, 0.03, 0.22 + (s.dh + 0.12) / 2, s.dw + 0.2, s.dh + 0.12, 0.1); }));
    const doors = inst(G1, M.door, ents, (e) => { const s = SZ[e.kind]; at(e, 0.07, 0.22 + s.dh / 2, s.dw, s.dh, 0.08); });
    if (doors) { const c = new THREE.Color(); ents.forEach((e, i) => doors.setColorAt(i, c.set(DOOR_C[Math.floor(Math.abs(e.x * 7.3 + e.z * 3.1)) % DOOR_C.length]))); add(doors); }
    add(inst(G1, M.intercom, ents.filter((e) => e.kind !== 2), (e) => { const s = SZ[e.kind]; at(e, 0.06, 1.4, 0.16, 0.26, 0.05, s.dw / 2 + 0.28); }));
    const withC = ents.filter((e) => SZ[e.kind].cw);
    add(inst(G1, M.step, withC, (e) => { const s = SZ[e.kind]; at(e, s.sd / 2, 0.11, s.sw, 0.22, s.sd); }));
    add(inst(G1, M.canopy, withC, (e) => { const s = SZ[e.kind]; at(e, s.cd / 2, s.cy, s.cw, 0.14, s.cd); }, true));
    add(inst(G1, MAT.lamp, ents, (e) => { const s = SZ[e.kind]; at(e, 0.12, s.cy - 0.2, 0.3, 0.12, 0.14); }));
    // шлагбаумы во дворы
    const gates = B.gate.map((k) => { const a = GATE[k + 2], ax = -Math.sin(a), az = Math.cos(a); return { x: GATE[k], z: GATE[k + 1], ax, az }; });
    const boxes = add(inst(G1, M.gateBox, gates, (g) => { o3.position.set(g.x - g.ax * 2.15, 0.55, g.z - g.az * 2.15); o3.rotation.set(0, -Math.atan2(g.az, g.ax), 0); o3.scale.set(0.42, 1.1, 0.36); }, true));
    const arms = add(inst(G1, M.arm, gates, (g) => { o3.position.set(g.x, 0.98, g.z); o3.rotation.set(0, -Math.atan2(g.az, g.ax), 0); o3.scale.set(4.1, 0.08, 0.08); }));
    // скамейки, урны, столбики
    const benches = B.bench.map((k) => [BENCH[k], BENCH[k + 1], BENCH[k + 2]]);
    const seat = add(inst(G1, MAT.bench, benches, ([x, z, a]) => { o3.position.set(x, 0.45, z); o3.rotation.set(0, a, 0); o3.scale.set(1.8, 0.06, 0.45); }));
    const back = add(inst(G1, MAT.bench, benches, ([x, z, a]) => { o3.position.set(x - Math.sin(a) * 0.22, 0.75, z - Math.cos(a) * 0.22); o3.rotation.set(0, a, 0); o3.scale.set(1.8, 0.4, 0.05); }));
    const legs = add(inst(G1, MAT.iron, benches, ([x, z, a]) => { o3.position.set(x, 0.22, z); o3.rotation.set(0, a, 0); o3.scale.set(1.6, 0.44, 0.38); }));
    const bins = add(inst(G1, M.bin, B.bin.map((k) => [BIN[k], BIN[k + 1], BIN[k + 2]]), ([x, z, big]) => { o3.position.set(x, big ? 0.65 : 0.4, z); o3.rotation.set(0, 0, 0); o3.scale.set(big ? 1.4 : 0.42, big ? 1.3 : 0.8, big ? 1.0 : 0.42); }));
    const bolls = add(inst(G1, M.gateBox, B.boll.map((k) => [BOLL[k], BOLL[k + 1]]), ([x, z]) => { o3.position.set(x, 0.45, z); o3.rotation.set(0, 0, 0); o3.scale.set(0.16, 0.9, 0.16); }));
    // знаки
    const signs = B.sign.map((k) => ({ x: SIGN[k], z: SIGN[k + 1], a: SIGN[k + 2], kind: SIGN[k + 3] }));
    benches.forEach(([x, z, dir], i) => { for (const s of [-0.55, 0, 0.55]) posts.push({ x: x + Math.cos(dir) * s, z: z - Math.sin(dir) * s, r: 0.27, h: 0.92, give: LOOSE.bench.give, K: LOOSE.bench, dir, c: [x, 0.47, z], n: i, inst: [[seat, i], [back, i], [legs, i]] }); });
    B.bin.forEach((k, i) => { const big = BIN[k + 2], K = big ? LOOSE.tank : LOOSE.bin; for (const s of big ? [-0.4, 0.4] : [0]) posts.push({ x: BIN[k] + s, z: BIN[k + 1], r: big ? 0.5 : 0.24, h: big ? 1.3 : 0.8, give: K.give, K, c: [BIN[k], big ? 0.65 : 0.4, BIN[k + 1]], inst: [[bins, i]] }); });
    B.boll.forEach((k, i) => posts.push({ x: BOLL[k], z: BOLL[k + 1], r: 0.1, h: 0.9, give: LOOSE.boll.give, K: LOOSE.boll, inst: [[bolls, i]] }));
    gates.forEach((g, i) => { for (const s of [-1.5, -0.5, 0.5, 1.5]) posts.push({ x: g.x + g.ax * s, z: g.z + g.az * s, r: 0.12, h: 1.05, give: LOOSE.arm.give, K: LOOSE.arm, dir: -Math.atan2(g.az, g.ax), c: [g.x, 0.98, g.z], inst: [[arms, i]] }); posts.push({ x: g.x - g.ax * 2.15, z: g.z - g.az * 2.15, r: 0.22, h: 1.1, give: LOOSE.box.give, K: LOOSE.box, dir: -Math.atan2(g.az, g.ax), inst: [[boxes, i]] }); });
    const face = signs.map(() => []), poles = add(inst(G1, MAT.pole, signs, (s) => { o3.position.set(s.x, 1.5, s.z); o3.rotation.set(0, 0, 0); o3.scale.set(0.07, 3.0, 0.07); }));
    for (let kind = 0; kind < 4; kind++) {
      const list = signs.filter((s) => s.kind === kind), h = kind === 2 ? 1.05 : 0.7;
      const plate = add(inst(plane, SIGN_M[kind], list, (s) => { o3.position.set(s.x + Math.sin(s.a) * 0.05, 2.5 - (h - 0.7) / 2, s.z + Math.cos(s.a) * 0.05); o3.rotation.set(0, s.a, 0); o3.scale.set(0.7, h, 1); }));
      const rear = add(inst(G1, M.back, list, (s) => { o3.position.set(s.x + Math.sin(s.a) * 0.03, 2.5 - (h - 0.7) / 2, s.z + Math.cos(s.a) * 0.03); o3.rotation.set(0, s.a, 0); o3.scale.set(0.7, h, 0.03); }));
      list.forEach((q, i) => face[signs.indexOf(q)].push([plate, i], [rear, i]));
    }
    signs.forEach((q, i) => posts.push({ x: q.x, z: q.z, r: 0.06, h: 3, give: LOOSE.sign.give, K: LOOSE.sign, dir: q.a, inst: [[poles, i], ...face[i]] }));
    // одна вещь может стоять на нескольких кругах: снесли один, пропали все
    for (const p of posts) if (p.c) p.all = posts.filter((q) => q.c && q.inst[0][0] === p.inst[0][0] && q.inst[0][1] === p.inst[0][1]);
  }
  // есть ли рядом машина у тротуара (чтобы угоняемые не вставали в неё)
  function parkedNear(x, z, r) {
    const B = byTile.get(Math.floor(x / T) + "," + Math.floor(z / T));
    if (!B) return false;
    return B.cars.some((k) => Math.hypot(CARS[k] - x, CARS[k + 1] - z) < r);
  }
  return { decorate, parkedNear, root, show: showCars, drop: dropCars, cars: cand, touch: () => { stale = true; } };
}
