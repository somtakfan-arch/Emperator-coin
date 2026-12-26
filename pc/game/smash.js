// Что сносит: фонари, светофоры, урны, лавки, столбики, шлагбаумы, остановки, знаки, коробки и мешки.
// Пока вещь стоит, она рисуется вместе со всем кварталом. От удара она получает тело в physics.js, а её же копию в общем списке мы
// каждый кадр переставляем туда, куда это тело упало. Новых сеток и шейдеров не появляется, поэтому и кадр не дёргается.
//
// createSmash(THREE, { G, crash, things, fx, play, relight }) → { tile, drop, snap, step, kick, blast }
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// m масса, give скорость удара, с которой не держит, r и h столбик для столкновений, s звук, bits цвет обломков, tall падает как дерево
export const KINDS = {
  trashbag: { m: 7, give: 0.5, r: 0.34, h: 0.5, s: "thud", bits: ["#d8d6cf", "#8c1f1a", "#2f5f9a", "#c9b27a"], n: 7 }, cardboard_box_01: { m: 3, give: 0.3, r: 0.3, h: 0.4, s: "soft" }, metal_trash_can: { m: 13, give: 0.8, r: 0.28, h: 0.75, s: "clank1", bits: ["#d8d6cf", "#9a2a22", "#3a6a4a"], n: 9 },
  utility_box_01: { m: 85, give: 6.4, r: 0.36, h: 1.2, s: "clank0", zap: 1 }, utility_box_02: { m: 85, give: 6.4, r: 0.36, h: 1.2, s: "clank0", zap: 1 }, plastic_crate_02: { m: 3, give: 0.3, r: 0.3, h: 0.3, s: "soft" }, wooden_crate_02: { m: 24, give: 1.3, r: 0.42, h: 0.7, s: "wood3", bits: ["#8a6a42", "#6d5232"], n: 10 }, old_tyre: { m: 9, give: 0.4, r: 0.34, h: 0.24, s: "thud", e: 0.5 },
  planter_box_01: { m: 130, give: 5.2, r: 0.5, h: 0.6, s: "wood3", bits: ["#3c2a1c", "#5a4630", "#4d6b35"], n: 14 },
  sbench: { m: 75, give: 4, s: "wood3", bits: ["#8a6a42", "#a88656"], n: 9 }, sbench2: { m: 80, give: 4, s: "wood3", bits: ["#a88656", "#8a6a42"], n: 9 }, sbench3: { m: 420, give: 7.5, s: "wood3", bits: ["#9a9691", "#a88656"], n: 14 }, sbin: { m: 26, give: 2.6, s: "clank1", bits: ["#d8d6cf", "#9a2a22", "#3a6a4a", "#d9c25a"], n: 12, r: 0.24, h: 0.84 }, sboll: { m: 42, give: 5.4, s: "clank0", r: 0.1, h: 0.92 },
  spost: { m: 26, give: 2.8, s: "clank1", bits: ["#f0efe8", "#e9e4d2", "#dfe6ee"], n: 16 }, sflag: { m: 55, give: 5.6, s: "clank0", tall: 1 }, ssign: { m: 24, give: 3, s: "clank1", tall: 1 }, sclock: { m: 120, give: 5.8, s: "clank0", tall: 1, glass: 1 }, sbar: { m: 62, give: 4.6, s: "clank1", bits: ["#d2282b", "#eeeeea"], n: 8 }, sstop: { m: 460, give: 7.2, s: "clank0", glass: 3 },
};
const LAMP = { m: 125, give: 5.2, r: 0.12, h: 7.2, s: "clank0", tall: 1, glass: 1, zap: 1, box: [0.12, 3.6, 0.12] }, BALL = [{ m: 95, give: 4.6, r: 0.11, h: 4.6, s: "clank0", tall: 1, glass: 2, zap: 1, box: [0.13, 2.3, 0.13] }, { m: 60, give: 4.2, r: 0.09, h: 3.7, s: "clank0", tall: 1, glass: 1, zap: 1, box: [0.1, 1.85, 0.1] }], SIG = [{ m: 70, give: 4.8, r: 0.12, h: 3.5, s: "clank0", tall: 1, zap: 1, box: [0.16, 1.75, 0.16] }, { m: 190, give: 6.6, r: 0.16, h: 6.1, s: "clank0", tall: 1, zap: 1, box: [0.2, 3.05, 0.2] }];

export function createSmash(THREE, { G, crash, things, fx, play, relight }) {
  const phys = crash.phys, V = THREE.Vector3, M4 = THREE.Matrix4, live = [], tiles = new Map(), B = new M4(), IB = new M4(), Q = new THREE.Quaternion(), ONE = new V(1, 1, 1), p0 = new V(), m0 = new M4(), MAX = 40; let T = 0;

  // ───────── квартал построен: запоминаем, что в нём стоит ─────────
  function tile(key, t, ch) {
    const L = [], g = ch.grp, U = g.userData; for (const it of t.st?.items || []) if (it.own) it.own.off = false;
    for (const rec of things.records(key)) { const K = KINDS[rec.id]; if (!K || rec.own) continue; L.push({ x: rec.x, z: rec.z, r: K.r || 0.3, h: K.h || 1, give: K.give, K, rec, key }); }
    const S = U.lampSet; if (S) S.list.forEach(([x, z], i) => L.push({ x, z, r: LAMP.r, h: LAMP.h, give: LAMP.give, K: LAMP, key, g, light: U.lamps[i], inst: S.set.map((m) => [m, i]), pool: S.set[3] }));
    for (const b of U.ballSets || []) b.list.forEach((q, i) => { const K = BALL[b.k - 1]; L.push({ x: q[0], z: q[1], r: K.r, h: K.h, give: K.give, K, key, g, light: q.light, inst: [[b.mesh, i]] }); });
    for (const o of g.children) if (o.userData.sig) o.userData.sig.forEach((q, i) => { const K = SIG[o.userData.mast ? 1 : 0]; L.push({ x: q[0], z: q[1], r: K.r, h: K.h, give: K.give, K, key, g, dir: q[2], inst: [[o, i]], phase: o.geometry.attributes.aPh }); });
    for (const q of U.posts || []) L.push({ key, g, ...q }); // дома сами добавляют свои столбики: pirogovka.js
    tiles.set(key, L); crash.posts(t, L);
  }
  function drop(key) { tiles.delete(key); for (let i = live.length - 1; i >= 0; i--) if (live[i].key === key) { phys.remove(live[i].b); live.splice(i, 1); } }

  // ───────── снесло ─────────
  // o — столбик из списка или стена вещи (owner из street.js), b — кто врезался, v — скорость вдоль удара
  function snap(o, b, v) {
    if (!b.car) return false; if (o.off) return true; const it = o.item, rec = o.rec || it?.rec, K = o.K || (rec && KINDS[rec.id]); if (!K) return false;
    const sp = hyp(b.vx, b.vz), ux = b.vx / (sp || 1), uz = b.vz / (sp || 1), x = o.x ?? rec.x, z = o.z ?? rec.z, side = Math.sign((x - b.x) * -uz + (z - b.z) * ux) || 1, left = Math.sqrt(Math.max(0, v * v - 0.5 * K.give * K.give)), k = K.m / (K.m + b.m), dv = v - left + v * k * 0.8;
    const q = launch(o, { x: ux * sp, z: uz * sp }, side, b); if (q === null) return false; const s = clamp(1 - dv / Math.max(1, sp), 0.4, 1); b.vx *= s; b.vz *= s; b.wy += side * dv * 0.05 * (Math.random() - 0.2);
    if (K.give > 2) b.hits.set(o, { who: o, kind: "post", dv: dv * 1.5, v, vt: 0, x: x - ux * 0.1, y: 0.55, z: z - uz * 0.1, nx: -ux, ny: 0, nz: -uz, w: 1, soft: true }); return true;
  }
  // вещь получает тело. v — скорость того, что ударило
  function launch(o, v, side = 1, by = null) {
    const rec = o.rec || o.item?.rec, K = o.K || KINDS[rec.id], sp = hyp(v.x, v.z), ux = v.x / (sp || 1), uz = v.z / (sp || 1); let H, C, dir = 0, base = null, R = null;
    if (rec) { R = things.model(rec.id); if (!R) { o.off = true; return undefined; } base = new M4().copy(rec.m); if (!rec.free) base.elements[13] -= R.y0; const e = base.elements, s = hyp(e[0], e[1], e[2]); C = R.box.getCenter(new V()).applyMatrix4(base); H = R.box.getSize(new V()).multiplyScalar(0.5 * s).toArray(); dir = Math.atan2(e[8], e[10]); } else { H = K.box; C = o.c ? new V(...o.c) : new V(o.x, H[1], o.z); dir = o.dir || 0; }
    o.off = true; for (const p of o.all || []) p.off = true; if (o.item) o.item.own.off = true; const y = Math.max(C.y, H[1] + 0.02), b = phys.box({ hx: Math.max(0.05, H[0]), hy: Math.max(0.05, H[1]), hz: Math.max(0.05, H[2]), mass: K.m, x: C.x, y, z: C.z, dir, mu: 0.6, e: K.e || 0.22 }); B.compose(p0.set(C.x, C.y, C.z), Q.set(b.qx, b.qy, b.qz, b.qw), ONE); IB.copy(B).invert();
    if (K.tall) { // низ уносит вместе с бампером, верх отстаёт и валится через капот и вбок
      const hy = H[1], f = 0.62, w = Math.min(3.2, ((1.12 - f) * sp) / hy + 0.25), sw = side * rnd(0.35, 1.1); b.vx = v.x * f - uz * side * rnd(0.6, 2.2); b.vz = v.z * f + ux * side * rnd(0.6, 2.2); b.vy = 1 + Math.min(2.6, sp * 0.11); const dx = -ux * w - uz * sw, dz = -uz * w + ux * sw; b.wx = dz; b.wz = -dx; b.wy = rnd(-0.6, 0.6);
    } else { const f = rnd(0.85, 1.12) * (K.m > 100 ? 0.72 : 1), lat = side * rnd(0.05, 0.3) * sp, t = Math.min(9, 1.5 + sp * 0.5) / Math.max(0.5, H[1] * 1.6); b.vx = v.x * f - uz * lat; b.vz = v.z * f + ux * lat; b.vy = rnd(0.6, 1.2) + Math.min(4.5, sp * rnd(0.14, 0.26)) * (K.m > 100 ? 0.5 : 1); b.wx = uz * t * rnd(0.5, 1.2) + rnd(-1, 1); b.wz = -ux * t * rnd(0.5, 1.2) + rnd(-1, 1); b.wy = rnd(-3, 3); }
    b.pass = by; const q = { b, K, key: o.key ?? rec?.key, o, rec, R, t: 0, snd: T, parts: [], fall: null }; if (rec) { rec.free = true; q.K0 = new M4().multiplyMatrices(IB, base); q.rad = hyp(H[0], H[1], H[2]); } else dress(q, o);
    if (live.length >= MAX) { let i = live.findIndex((l) => l.b.asleep); if (i < 0) i = 0; phys.remove(live[i].b); live.splice(i, 1); } live.push(q); show(q); noise(K, C, sp, o); if (o.light) { const L = o.g.userData; L.lamps = L.lamps.filter((l) => l !== o.light); relight?.(); } return q;
  }
  // всё, что держалось на столбе: труба, вылет, плафон, снежинка, огоньки обмотки; гирлянда до соседнего столба падает на землю
  function dress(q, o) {
    for (const [m, i] of o.inst) { const a = m.instanceMatrix; m0.fromArray(a.array, i * 16); if (m === o.pool) { hide(a, i); continue; } if (o.K === LAMP && m === o.inst[2][0]) { hide(a, i); continue; } q.parts.push({ a, i, K: new M4().multiplyMatrices(IB, m0) }); m.boundingSphere && (m.boundingSphere.radius = Math.max(m.boundingSphere.radius, 1) + 0.5); }
    if (o.phase) { o.phase.setX(o.inst[0][1], 5000); o.phase.needsUpdate = true; } const U = o.g.userData, near = (p, i, r) => (p[i] - o.x) ** 2 + (p[i + 2] - o.z) ** 2 < r * r;
    for (const c of o.g.children) {
      if (c.userData.hung) for (let i = 0; i < c.count; i++) { const a = c.instanceMatrix.array, j = i * 16 + 12; if (near(a, j, 1.1) && a[j + 1] < 6) { m0.fromArray(a, i * 16); q.parts.push({ a: c.instanceMatrix, i, K: new M4().multiplyMatrices(IB, m0) }); } }
      if (c.userData.bulbs || c.userData.wires) {
        const P = c.geometry.attributes.position, a = P.array, ids = []; for (let i = 0; i < P.count; i++) if (a[i * 3 + 1] < 5.9 && near(a, i * 3, c.userData.wires ? 0.9 : 0.4)) ids.push(i); if (ids.length) q.parts.push({ p: P, ids, loc: ids.map((i) => p0.fromArray(a, i * 3).applyMatrix4(IB).toArray()) });
        for (const s of c.userData.spans || []) if (near([s.a[0], 0, s.a[2]], 0, 0.3) || near([s.b[0], 0, s.b[2]], 0, 0.3)) (q.fall ||= []).push({ p: P, i0: s.i, n: s.n, v: 0 });
      }
    }
  }
  const hide = (a, i) => { const e = a.array, k = i * 16; e[k] = e[k + 5] = e[k + 10] = 0; for (const j of [1, 2, 4, 6, 8, 9]) e[k + j] = 0; a.addUpdateRange(k, 16); a.needsUpdate = true; };
  const dust = ["#c9c4ba", "#8f8a80"].map((c) => new THREE.Color(c)), tint = new Map(), colors = (K) => { let c = tint.get(K); if (!c) tint.set(K, (c = (K.bits || []).map((h) => new THREE.Color(h)))); return c; };
  function noise(K, C, sp, o) {
    const x = C.x, z = C.z, v = clamp(0.25 + sp * 0.05, 0.2, 1); if (K.s === "soft") play("thud" + Math.floor(Math.random() * 3), { v: v * 0.35, x, z, ref: 6, rate: rnd(1.3, 1.7) }); else if (K.s === "thud") play("thud" + Math.floor(Math.random() * 3), { v: v * 0.7, x, z, ref: 7, rate: rnd(0.9, 1.1) }); else play(K.s, { v, x, z, ref: 12, rate: rnd(0.9, 1.12) + (K.m < 60 ? 0.15 : 0), echo: 0.3 }); if (K.glass) play("glass", { v: v * 0.6, x, z, ref: 9, at: 0.06, rate: rnd(0.85, 1.05) });
    if (!fx) return; const vx = C.x - (o.x ?? x), n = Math.round((K.n || 0) * clamp(sp / 9, 0.4, 1.2)); if (n) fx.debris(x, 0.6, z, 0, 1.5, 0, n, colors(K), K.m > 100 ? 0.09 : 0.06, 1.4 + sp * 0.22); if (K.glass) fx.debris(x, K.tall ? Math.min(6.6, (K.h || 3.8) - 0.4) : 1.4, z, 0, 1, 0, 10 * K.glass, [fx.cols.GLASS, fx.cols.CLEAR], 0.035, 2.2);
    if (K.zap) for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), s = rnd(1, 6); fx.add(fx.SPARK, x, i % 3 ? 0.35 : K.tall ? (K.h || 4) - 0.5 : 0.8, z, Math.cos(a) * s, rnd(1, 6), Math.sin(a) * s, rnd(0.3, 1.1), rnd(0.004, 0.009), 0, 1, 0.9, 1, 1.35); }
    if (K.give > 3) for (let i = 0; i < 5; i++) fx.add(fx.SMOKE, x + rnd(-0.3, 0.3), 0.2, z + rnd(-0.3, 0.3), rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1), rnd(0.8, 1.6), 0.2, rnd(0.8, 1.5), 0.34, 0.6, 0.58, 0.55);
  }

  // ───────── кадр ─────────
  function show(q) {
    const b = q.b; B.compose(p0.set(b.x, b.y, b.z), Q.set(b.qx, b.qy, b.qz, b.qw), ONE);
    if (q.rec) { q.rec.m.multiplyMatrices(B, q.K0); q.rec.x = b.x; q.rec.z = b.z; things.moved(q.rec, b.x, b.y, b.z, q.rad); return; }
    for (const s of q.parts) { if (s.a) { m0.multiplyMatrices(B, s.K).toArray(s.a.array, s.i * 16); s.a.addUpdateRange(s.i * 16, 16); s.a.needsUpdate = true; } else { s.ids.forEach((i, k) => p0.fromArray(s.loc[k]).applyMatrix4(B).toArray(s.p.array, i * 3)); s.p.addUpdateRange(s.ids[0] * 3, (s.ids[s.ids.length - 1] - s.ids[0] + 1) * 3); s.p.needsUpdate = true; } }
  }
  function step(dt) {
    T += dt; for (let i = live.length - 1; i >= 0; i--) {
      const q = live[i], b = q.b; q.t += dt; if (b.pass && (q.t > 1.6 || (q.t > 0.5 && b.asleep))) b.pass = null;
      if (q.fall) { q.fall = q.fall.filter((f) => { f.v += 9 * dt; const a = f.p.array; let up = false; for (let k = 0; k < f.n; k++) { const j = (f.i0 + k) * 3 + 1; if (a[j] > 0.1) { a[j] = Math.max(0.1, a[j] - f.v * dt); up = true; } } f.p.addUpdateRange(f.i0 * 3, f.n * 3); f.p.needsUpdate = true; return up; }); if (!q.fall.length) q.fall = null; }
      if (b.asleep) { if (!q.calm) { q.calm = true; show(q); } if (!q.fall && q.t > 25) { phys.remove(b); live.splice(i, 1); } continue; } q.calm = false; show(q);
      const h = b.hits.get("ground") || b.hits.get("wall"); let hard = 0; for (const e of b.hits.values()) hard = Math.max(hard, e.dv); if (h && hard > 1.2 && T - q.snd > 0.14) { q.snd = T; const v = clamp(hard / 9, 0.05, 0.8), K = q.K; if (K.s === "soft" || K.s === "thud") play("thud" + Math.floor(Math.random() * 3), { v: v * 0.4, x: b.x, z: b.z, ref: 6, rate: K.s === "soft" ? 1.5 : 1 }); else play(K.tall && hard > 2.4 ? "clank0" : K.s === "wood3" ? "wood3" : "clank1", { v: v * 0.8, x: b.x, z: b.z, ref: 10, rate: rnd(0.85, 1.1), echo: 0.25 }); if (fx && K.s.startsWith("clank") && hard > 2) for (let n = 0; n < 6; n++) fx.add(fx.SPARK, h.x, 0.12, h.z, rnd(-3, 3), rnd(0.5, 3), rnd(-3, 3), rnd(0.2, 0.6), 0.005, 0, 1); }
      if (b.y < -3 || !Number.isFinite(b.x)) { phys.remove(b); live.splice(i, 1); }
    }
  }
  // ногой: лёгкое отлетает от бегущего героя
  function kick(x, z, dx, dz, sp) {
    if (sp < 1) return; for (const q of live) { const b = q.b; if (q.K.m > 30 || hyp(b.x - x, b.z - z) > 0.62 || b.y > 1 || q.t < 0.3 || T - (q.kt || -9) < 0.35) continue; q.kt = T; const k = Math.min(3.4, 0.7 + sp * 0.55); phys.kick(b, (dx * k + rnd(-0.4, 0.4)) * b.m, rnd(0.5, 1.4) * b.m, (dz * k + rnd(-0.4, 0.4)) * b.m, b.x - dx * 0.1, b.y + 0.05, b.z - dz * 0.1); noise({ ...q.K, n: 0, glass: 0, give: 0 }, b, 2, q.o); }
    for (const o of crash.round(x, z, 0.7) || []) { if (o.off || !(o.give < 1.5) || !o.K || hyp(o.x - x, o.z - z) > o.r + 0.3) continue; const k = Math.min(3.2, 0.6 + sp * 0.5); launch(o, { x: dx * k, z: dz * k }, Math.random() < 0.5 ? 1 : -1); }
  }
  // взрыв рядом
  function blast(x, z, r) {
    for (const o of crash.round(x, z, r) || []) { if (o.off || !o.K) continue; const dx = o.x - x, dz = o.z - z, d = hyp(dx, dz) || 1; if (d > r) continue; const k = (1 - d / r) * 15; if (k > o.give) launch(o, { x: (dx / d) * k, z: (dz / d) * k }, 1); }
    const seen = new Set(); for (const s of G.segsNear(x, z, r)) { const o = s[4]; if (!o?.item?.rec || seen.has(o) || o.off) continue; seen.add(o); const w = o.item.rec, dx = w.x - x, dz = w.z - z, d = hyp(dx, dz) || 1, k = (1 - d / r) * 15; if (d < r && k > (KINDS[w.id]?.give || 99)) launch(o, { x: (dx / d) * k, z: (dz / d) * k }, 1); }
    for (const q of live) { const b = q.b, dx = b.x - x, dz = b.z - z, d = hyp(dx, dz) || 1; if (d < r) { const k = (1 - d / r) * 11 * b.m; phys.kick(b, (dx / d) * k, k * 0.6, (dz / d) * k, b.x + rnd(-0.2, 0.2), b.y - 0.1, b.z + rnd(-0.2, 0.2)); } }
  }
  return { tile, drop, snap, step, kick, blast, launch, get live() { return live; }, tiles };
}
