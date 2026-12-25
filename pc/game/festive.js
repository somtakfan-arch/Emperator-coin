// Новогодние улицы: гирлянды между домами, «звёздное небо» над Никольской, деревья бульваров в огнях, снежинки на фонарях, ёлки на площадях.
// Что и где висит, собрано заранее по настоящим улицам: pc/tools/map/festive.py → assets/festive.json.
//
// createFestive(THREE, { neon, G, art, TX, envMap, active }) → { ready, decorate(t, ch), update(P, lit), sync() }
import { canvasTex } from "./props.js";
import { leafCards } from "./forest.js";

const PI = Math.PI, TAU = PI * 2, hash = (x, z) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

// снежинка белым по прозрачному: на ёлки, растяжки и фонари
export const flakeTex = (THREE) => canvasTex(THREE, 256, 256, (c) => { c.translate(128, 128); c.strokeStyle = "#ffffff"; c.lineCap = "round"; for (let k = 0; k < 6; k++) { c.rotate(PI / 3); c.lineWidth = 11; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -114); c.stroke(); c.lineWidth = 9; for (const [y, l] of [[-42, 30], [-72, 38], [-98, 20]]) { c.beginPath(); c.moveTo(-l * 0.8, y - l * 0.62); c.lineTo(0, y); c.lineTo(l * 0.8, y - l * 0.62); c.stroke(); } } });
const starTex = (THREE) => canvasTex(THREE, 256, 256, (c) => { c.translate(128, 132); c.strokeStyle = "#ffffff"; c.lineJoin = "round"; for (const [R, w] of [[116, 12], [70, 9]]) { c.lineWidth = w; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5, r = i % 2 ? R * 0.42 : R; c[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.stroke(); } });

export function createFestive(THREE, { neon, G, art, TX, envMap, active }) {
  const T = G.T, COL = neon.COL, byTile = new Map(), V3 = THREE.Vector3; let D = null, firs = [], kit = null;
  const ready = fetch("/assets/festive.json").then((r) => r.json()).then((d) => {
    for (const k of ["cross", "canopy"]) for (const q of d[k]) { const id = Math.floor((q[0] + q[2]) / 2 / T) + "," + Math.floor((q[1] + q[3]) / 2 / T); let e = byTile.get(id); if (!e) byTile.set(id, (e = { cross: [], canopy: [] })); e[k].push(q); }
    for (const k of ["lamp", "tree"]) d[k] = d[k].map((p) => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); } return { p, b }; }); D = d;
  }).catch((e) => console.warn("[hapuga] гирлянды", e.message || e));

  // картинки и материалы одни на весь город
  const sheet = (map) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 });
  const M = { flake: sheet(flakeTex(THREE)), star: sheet(starTex(THREE)), ball: new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.55, envMap, envMapIntensity: 1.1 }) }, wireM = new THREE.LineBasicMaterial({ color: "#15171b", transparent: true, opacity: 0.6 }); M.star.emissive.set("#ffcf7a"); M.star.color.set("#ffe0a0");
  const quad = new THREE.PlaneGeometry(1, 1), orb = new THREE.SphereGeometry(0.5, 12, 8), bow = (f) => Math.sin(f * PI), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new V3(), S3 = new V3(), M4 = new THREE.Matrix4(), HUE = ["#b3161d", "#d99a2b", "#b3161d", "#c9ced6"];

  // ближе r к одной из ломаных: возвращает направление улицы и точку на ней
  function along(list, x, z, r) {
    let best = r * r, out = null; for (const { p, b } of list) { if (x < b[0] - r || x > b[2] + r || z < b[1] - r || z > b[3] + r) continue; for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * k, pz = az + dz * k, d = (x - px) ** 2 + (z - pz) ** 2; if (d < best) { best = d; const l = Math.sqrt(l2); out = [dx / l, dz / l, px, pz]; } } } return out;
  }

  // ───────── квартал ─────────
  const bark = new Map(); // точки на коре для огней: по виду дерева
  function barkOf(sp, v) { const k = sp * 4 + v; let b = bark.get(k); if (b) return b; const g = art.TREES[sp].kinds[v].trunk[0], p = g.attributes.position, n = g.attributes.normal, H = (g.computeBoundingBox(), g.boundingBox.max.y), out = []; for (let i = 0, t = 0; i < 120 && t < 4000; t++) { const j = Math.floor(hash(t, k + 3) * p.count), y = p.getY(j); if (y < 0.25 || y > H * 0.86) continue; out.push(p.getX(j) + n.getX(j) * 0.025, y, p.getZ(j) + n.getZ(j) * 0.025); i++; } bark.set(k, out); return out; }
  function decorate(t, ch) {
    if (!D || !active()) return; const S = neon.strings(), W = [], put = { flake: [], star: [], ball: [] }, L = [], e = byTile.get(t.i + "," + t.j), grp = ch.grp;
    const hang = (k, x, y, z, ry, s, c) => put[k].push([x, y, z, ry, s, c]), wire = (a, b, sag, n = 8) => { for (let i = 0; i < n; i++) for (const f of [i / n, (i + 1) / n]) W.push(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * bow(f), a[2] + (b[2] - a[2]) * f); };
    for (const [x0, z0, x1, z1, y, st] of e?.cross || []) {
      const l = Math.hypot(x1 - x0, z1 - z0), a = [x0, y, z0], b = [x1, y, z1], sag = 0.35 + l * 0.035, ry = Math.atan2(-(z1 - z0), x1 - x0), at = (f) => [x0 + (x1 - x0) * f, y - sag * bow(f), z0 + (z1 - z0) * f];
      wire(a, b, sag); S.line(a, b, { c: st === 1 ? "white" : "warm", sag, step: 0.3, s: 0.075 });
      for (const [f, s] of l > 11 ? [[0.25, 0.7], [0.5, 1], [0.75, 0.7]] : [[0.5, 1]]) { const p = at(f), d = 0.35 + s * 0.6; W.push(...p, p[0], p[1] - d + s * 0.5, p[2]); if (st === 2) { hang("ball", p[0], p[1] - d - 0.1, p[2], ry, s * 0.95, HUE[Math.floor(hash(p[0], p[2]) * 4)]); for (let i = 0; i < 26; i++) { const v = 1 - (2 * (i + 0.5)) / 26, q = Math.sqrt(1 - v * v), w = i * 2.39996, r = s * 0.5; S.dot(p[0] + Math.cos(w) * q * r, p[1] - d - 0.1 + v * r, p[2] + Math.sin(w) * q * r, i % 2 ? COL.warm : COL.white, 0.05); } } else hang(st === 1 ? "star" : "flake", p[0], p[1] - d - 0.2, p[2], ry, s * 1.55); }
      for (const f of l > 14 ? [0.25, 0.75] : [0.5]) { const m = at(f); L.push([m[0], m[2], 1.25, 0.88, 0.48, 6.5, 13]); }
    }
    // «звёздное небо»: сетка нитей и свисающие огоньки
    (e?.canopy || []).forEach(([x0, z0, x1, z1, y], i) => {
      const l = Math.hypot(x1 - x0, z1 - z0), a = [x0, y, z0], b = [x1, y, z1]; wire(a, b, 0.45, 6); S.line(a, b, { c: "white", sag: 0.45, step: 0.27, s: 0.06 });
      for (let k = 0, n = Math.floor(l / 1.05); k < n; k++) { const f = (k + 0.5) / n, h = hash(x0 + k, z0), len = 0.35 + h * 1.5, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, y1 = y - 0.45 * bow(f); W.push(x, y1, z, x, y1 - len, z); for (let q = 0.16; q <= len; q += 0.2) S.dot(x, y1 - q, z, h > 0.72 ? COL.warm : COL.white, q + 0.2 > len ? 0.085 : 0.05); }
      if (i % 2 === 0) for (const f of [0.2, 0.8]) L.push([x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, 1.45, 1.12, 0.70, 6.2, 12]); // светлее, чем под фонарём
    });
    // фонари больших улиц: снежинка на столбе и огни по спирали
    const own = (k) => D[k].filter(({ b }) => b[0] < (t.i + 1) * T + 18 && b[2] > t.i * T - 18 && b[1] < (t.j + 1) * T + 18 && b[3] > t.j * T - 18), PL = own("lamp"), PT = own("tree");
    if (PL.length) for (const [x, z, k] of grp.userData.lamps || []) { const q = k ? null : along(PL, x, z, 20); if (!q) continue; const dx = q[2] - x, dz = q[3] - z, l = Math.hypot(dx, dz) || 1; hang("flake", x + (dx / l) * 0.78, 4.7, z + (dz / l) * 0.78, Math.atan2(-dz, dx), 1.35); W.push(x, 5.1, z, x + (dx / l) * 0.78, 5.1, z + (dz / l) * 0.78); S.wrap(x, z, 0.5, 5.6, 0.12, { c: "white", dy: 0.10, s: 0.045 }); }
    // деревья бульваров: огни по стволу и веткам
    if (PT.length) { let n = 0; for (const s of grp.userData.trees || []) for (const tr of s.list) { if (n >= 130 || !along(PT, tr.x, tr.z, 28)) continue; n++; const B = barkOf(s.sp, s.v), c = hash(tr.x, tr.z) > 0.82 ? COL.cyan : COL.warm; for (let i = 0; i < B.length; i += 3) { P3.set(B[i], B[i + 1], B[i + 2]).applyMatrix4(tr.m); S.dot(P3.x, P3.y, P3.z, c, 0.05); } if (n % 2) L.push([tr.x, tr.z, c === COL.cyan ? 0.15 : 0.62, c === COL.cyan ? 0.42 : 0.42, c === COL.cyan ? 0.6 : 0.2, 3.2, 8]); } }
    const bulbs = S.build(), add = (m, g) => { m.userData.still = true; grp.add(m); if (g) ch.own.push(g); }; if (bulbs) add(bulbs, bulbs.geometry);
    if (W.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(W, 3)); g.computeBoundingSphere(); const w = new THREE.LineSegments(g, wireM); w.userData.wires = true; add(w, g); }
    for (const [k, list] of Object.entries(put)) if (list.length) { const m = new THREE.InstancedMesh(k === "ball" ? orb : quad, M[k], list.length), c = new THREE.Color(); list.forEach(([x, y, z, ry, s, hue], i) => { m.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S3.set(s, s, s))); if (hue) m.setColorAt(i, c.set(hue)); }); m.castShadow = k === "ball"; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.hung = k === "flake"; add(m); }
    if (L.length) grp.userData.festive = L;
  }

  // ───────── ёлки на площадях: одна модель на всех ─────────
  function firKit() {
    const H = 11.5, Y0 = 0.9, prof = (y) => 2.95 * Math.pow(Math.max(0, 1 - (y - Y0) / (H - Y0)), 0.92) + 0.06, cards = [], S = neon.strings(), own = []; let tier = 0;
    for (let y = Y0; y < H; y += 0.42, tier++) { const r = prof(y), m = Math.max(4, Math.ceil((TAU * r) / 0.6)); for (let k = 0; k < m; k++) { const h = hash(k, tier), h2 = hash(k + 40, tier), a = ((k + h * 0.5) / m) * TAU + tier * 0.41, dx = Math.cos(a), dz = Math.sin(a), len = Math.min(1.35, 0.5 + r * 0.85) * (0.85 + 0.35 * h2), q = Math.max(0.02, r - len * 0.86); cards.push({ p: new V3(dx * q, y, dz * q), u: new V3(dx, -0.36 - 0.16 * h, dz).normalize(), a: (h2 - 0.5) * 1.5, s: len, w: 0.62, l: 1, root: 0.02, n: new V3(dx * 0.8, 0.62, dz * 0.8).normalize(), ao: 0.7 + 0.3 * h, t: 0.66 + 0.34 * h2 }); if (k % 2 === 0 && r > 0.7) cards.push({ p: new V3(0, y + 0.1, 0), u: new V3(dx, -0.4, dz).normalize(), a: 0.3, s: len, w: 0.8, l: 1, root: 0.02, n: new V3(dx * 0.8, 0.62, dz * 0.8).normalize(), ao: 0.26, t: 1 }); } }
    for (let k = 0; k < 3; k++) cards.push({ p: new V3(0, H - 0.4, 0), u: new V3(0, 1, 0), a: k, s: 1, w: 0.36, l: 1, root: 0.1, n: new V3(0, 1, 0), ao: 1, t: 1 });
    const mat = art.leafM.clone(); mat.onBeforeCompile = (sh, r) => { art.leafM.onBeforeCompile(sh, r); sh.vertexShader = sh.vertexShader.replace("* 0.010 * position.y", "* 0.0"); }; mat.customProgramCacheKey = () => art.leafM.customProgramCacheKey() + "still";
    const crown = leafCards(THREE, cards, "spruce", () => true, 1), N = 84, balls = []; for (let i = 0; i < N; i++) { const t = 1 - Math.sqrt(1 - (i + 0.5) / N), y = Y0 + 0.3 + t * (H - Y0 - 1.2), a = i * 2.39996, r = prof(y) + 0.02, s = (0.2 + 0.16 * hash(i, 1)) * (1 - 0.3 * t); balls.push([Math.cos(a) * r, y - s * 0.5, Math.sin(a) * r, s, HUE[i % 4]]); }
    for (let i = 0; i < 560; i++) { const q = Math.sqrt((i + 0.5) / 560), y = H - 0.3 - q * (H - Y0 - 0.4), a = q * 15 * TAU, r = prof(y) + 0.1; S.dot(Math.cos(a) * r, y, Math.sin(a) * r, i % 5 ? COL.warm : COL.red, 0.055); }
    const sync = () => { const l = art.leafM, b = l.defines?.BARE || 0; if (mat.map === l.map && (mat.defines?.BARE || 0) === b) return; mat.map = l.map; mat.defines = { STANDARD: "", ...(b ? { BARE: 1 } : {}) }; mat.needsUpdate = true; }; sync();
    return { crown, mat, balls, bulbs: S.build(), sync, trunk: new THREE.CylinderGeometry(0.2, 0.3, 3, 8).translate(0, 1.5, 0), trunkM: new THREE.MeshStandardMaterial({ color: "#3a2a1e", roughness: 1 }), mound: new THREE.LatheGeometry([[3.2, 0], [3.0, 0.14], [2.2, 0.36], [0, 0.55]].map(([x, y]) => new THREE.Vector2(x, y)), 28), snow: TX.mat("snow", { size: 1.7, nk: 1.3, rough: 1, macro: 0.15 }), star: M.star };
  }
  function fir([x, z, h]) {
    kit ||= firKit(); const g = new THREE.Group(), k = h / 11.5, cr = new THREE.InstancedMesh(kit.crown, kit.mat, 1), bl = new THREE.InstancedMesh(orb, M.ball, kit.balls.length), c = new THREE.Color(); cr.setMatrixAt(0, new THREE.Matrix4()); cr.setColorAt(0, c.set("#dfe9da")); kit.balls.forEach(([a, y, b, s, hue], i) => { bl.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(a, y, b)); bl.setColorAt(i, c.set(hue)); });
    const tr = new THREE.Mesh(kit.trunk, kit.trunkM), mo = new THREE.Mesh(kit.mound, kit.snow), pts = new THREE.Points(kit.bulbs.geometry, kit.bulbs.material); pts.renderOrder = 1001; pts.userData.bulbs = true; for (const m of [cr, bl, tr, mo]) { m.castShadow = m !== mo; m.receiveShadow = true; g.add(m); } g.add(pts); for (const a of [0, PI / 2]) { const s = new THREE.Mesh(quad, M.star); s.scale.setScalar(1.25); s.position.y = 12; s.rotation.y = a; g.add(s); }
    g.position.set(x, 0, z); g.scale.setScalar(k); g.rotation.y = x; g.visible = false; g.updateMatrixWorld(true); g.userData.still = true; const off = { h: 3, mh: 0, off: false }; for (let i = 0; i < 8; i++) { const p = (q) => [x + Math.cos((q / 8) * TAU) * 2.3 * k, z + Math.sin((q / 8) * TAU) * 2.3 * k]; G.addSeg(...p(i), ...p(i + 1), off); } return { g, x, z, off };
  }
  let scene = null, on = false;
  // ёлки появляются и убираются вместе с праздником
  function sync(sc) { scene = sc || scene; const want = !!D && active(); if (want === on || !scene) return; on = want; if (on && !firs.length) firs = (D.fir || []).map(fir); for (const f of firs) { f.off.off = !on; on ? scene.add(f.g) : scene.remove(f.g); } }
  function update(P, lit) { M.flake.emissiveIntensity = 0.12 + 1.5 * lit; M.star.emissiveIntensity = 0.15 + 1.7 * lit; if (!on) return; kit?.sync(); for (const f of firs) f.g.visible = Math.hypot(f.x - P.x, f.z - P.z) < 420; }
  const lights = (P, R) => (on ? firs.filter((f) => Math.hypot(f.x - P.x, f.z - P.z) < R * 1.4).map((f) => [f.x, f.z, 2.2, 1.5, 0.8, 5, 14]) : []);
  return { ready, decorate, update, sync, lights, get firs() { return firs; }, get data() { return D; } };
}
