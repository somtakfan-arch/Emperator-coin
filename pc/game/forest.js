// Деревья ПК-версии. Крона собрана из сотен мелких веток на настоящих сучьях, у каждой породы по два дерева и три степени подробности.
// Дальние деревья лежат в квартале, как и раньше; ближние квартал прячет, а здесь вместо них рисуются подробные.
//
// treeKit(THREE, winter) → породы с геометрией; createForest(THREE, scene, ...) → { tile(key, grp), drop(key), update(P, cam, gfx) }

import { solo } from "./slim.js";

const CELL = { lime: [0, 0.5], spruce: [0.5, 0.5], birch: [0, 0], maple: [0.5, 0] };
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ───────── листва: карточка с веткой, нормаль как у объёма, в глубине темнее ─────────
export function leafCards(THREE, cards, cell, take, grow, keep = 0) {
const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
  const [cu, cv] = CELL[cell], P = [], N = [], U = [], C = [], I = [], q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new V3();
  // keep: голая ветка издали крупнее, но дальше из кроны не торчит
  cards.forEach((c, i) => {
    if (!take(c, i)) return; const s = c.s * grow, b = P.length / 3, root = keep ? 1 - ((1 - c.root) * keep) / grow : c.root ?? 0.42; q.setFromUnitVectors(UP, c.u).multiply(q2.setFromAxisAngle(UP, c.a));
    for (const [x, y, uu, vv] of [[-0.5, 0, 0, 0], [0.5, 0, 1, 0], [0.5, 1, 1, 1], [-0.5, 1, 0, 1]]) {
      v.set(x * s * (c.w || 1), (y - root) * s * (c.l || 1), 0).applyQuaternion(q); P.push(c.p.x + v.x, c.p.y + v.y, c.p.z + v.z); const n = c.n.clone().addScaledVector(v, 0.35 / Math.max(0.3, s)).normalize(); N.push(n.x, n.y, n.z); U.push(cu + 0.003 + uu * 0.494, cv + 0.003 + vv * 0.494); C.push(c.ao, c.t);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("aC", new THREE.Float32BufferAttribute(C, 2)); g.setIndex(I); return g;
}

export function treeKit(THREE, winter = false) {
  const V3 = THREE.Vector3, UP = new V3(0, 1, 0);

  // ───────── сучья: труба по точкам, кора в метрах ─────────
  function tubes(list) {
    const P = [], N = [], U = [], I = [], a = new V3(), t = new V3(), u = new V3(), w = new V3();
    for (const { pts, r, seg } of list) {
      const n = pts.length, base = P.length / 3; let len = 0; u.set(1, 0, 0);
      for (let i = 0; i < n; i++) {
        t.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < 1e-4) u.set(0, 0, 1).addScaledVector(t, -t.z); u.normalize(); w.crossVectors(t, u); if (i) len += pts[i].distanceTo(pts[i - 1]);
        for (let k = 0; k <= seg; k++) { const q = (k / seg) * Math.PI * 2; a.copy(u).multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)); P.push(pts[i].x + a.x * r[i], pts[i].y + a.y * r[i], pts[i].z + a.z * r[i]); N.push(a.x, a.y, a.z); U.push((k / seg) * Math.max(0.4, r[0] * 6.28), len); }
        if (i) for (let k = 0; k < seg; k++) { const b = base + (i - 1) * (seg + 1) + k, c = b + seg + 1; I.push(b, c, b + 1, b + 1, c, c + 1); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const bend = (a, b, lift, n) => { const m = a.clone().lerp(b, 0.5); m.y += lift; return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t); }); };

  const leaves = (...a) => leafCards(THREE, ...a);

  // лиственное дерево: облачка веток на концах сучьев по неровной кроне
  function broad(o, seed) {
    const R = rng(seed), C = new V3(0, o.cy, 0), knots = [], cards = [], ph = [R() * 6, R() * 6, R() * 6], lump = (d) => 1 + 0.20 * Math.sin(d.x * 3.4 + ph[0]) * Math.sin(d.z * 3.1 + ph[1]) + 0.14 * Math.sin(d.y * 4.6 + ph[2] + d.x * 2.4);
    const shape = (d) => { const k = lump(d), low = d.y < 0 ? 1 - 0.22 * d.y * d.y : 1 - o.top * d.y; return new V3(d.x * o.R * low * k, d.y * (d.y < 0 ? o.H * 0.82 : o.H) * k, d.z * o.R * low * k); };
    for (let i = 0; i < o.knots; i++) { const y = 1 - ((i + 0.5) / o.knots) * 1.9, a = i * 2.39996 + R() * 0.7, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new V3(Math.cos(a) * r, y, Math.sin(a) * r), deep = i % 4 === 3 ? 0.30 + 0.3 * R() : 0.72 + 0.26 * R(); knots.push({ c: shape(d).multiplyScalar(deep).add(C), d, deep }); }
    for (const k of knots) {
      const n = Math.round(o.per * (0.75 + 0.5 * R())), rad = o.cr * (0.8 + 0.4 * R());
      for (let j = 0; j < n; j++) {
        const y = 1 - ((j + 0.5) / n) * 2, a = j * 2.39996 + R(), r = Math.sqrt(1 - y * y), d = new V3(Math.cos(a) * r, y, Math.sin(a) * r), p = k.c.clone().addScaledVector(d, rad * (0.3 + 0.7 * Math.sqrt(R()))), out = p.clone().sub(C); out.set(out.x / o.R, out.y / o.H, out.z / o.R); const rho = out.length(), od = out.clone().normalize();
        const u = od.clone().multiplyScalar(0.7).addScaledVector(d, 0.6).add(new V3((R() - 0.5) * 0.8, 0.35 - o.droop + (R() - 0.5) * 0.4, (R() - 0.5) * 0.8)).normalize();
        cards.push({ p, u, a: R() * 6.28, s: o.size * (0.75 + 0.5 * R()), n: od.multiplyScalar(0.8).addScaledVector(d, 0.5).add(new V3(0, 0.18, 0)).normalize(), ao: (0.42 + 0.58 * sm(0.30, 0.95, rho)) * (0.84 + 0.16 * sm(-1, 0.3, out.y)), t: R(), l: o.long || 1, w: 1.05 });
      }
    }
    // ствол чуть гнётся, от него сучья к облачкам
    const tip = o.cy + o.H * 0.55, lean = new V3((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5), at = (y) => { const t = y / tip; return new V3(lean.x * t * t + 0.05 * Math.sin(y * 1.1 + ph[0]), y, lean.z * t * t + 0.05 * Math.cos(y * 0.9 + ph[1])); }, rad = (y) => o.r0 * (1 - 0.82 * Math.pow(y / tip, 0.8)) * (y < 0.6 ? 1 + 0.55 * (1 - y / 0.6) ** 2 : 1);
    const trunk = (n, seg) => { const pts = [], r = []; for (let i = 0; i < n; i++) { const y = i < 3 ? [0, 0.22, 0.6][i] : 0.6 + ((tip - 0.6) * (i - 2)) / (n - 3); pts.push(at(y)); r.push(rad(y)); } return { pts, r, seg }; };
    const outer = knots.filter((k) => k.deep > 0.6).sort((a, b) => b.c.y - a.c.y), limb = (k, n, seg, w) => { const y = Math.max(o.clear, Math.min(tip * 0.93, k.c.y - Math.hypot(k.c.x, k.c.z) * o.rise)), a = at(y), r0 = Math.min(rad(y) * 0.62, 0.02 + 0.03 * a.distanceTo(k.c)) * w; const pts = bend(a, k.c, -0.12 * a.distanceTo(k.c) * (o.droop > 0.3 ? -1.4 : 1), n); return { pts, r: pts.map((_, i) => r0 * (1 - 0.8 * (i / (n - 1)))), seg }; };
    const T0 = [trunk(11, 10)], T1 = [trunk(6, 6)]; outer.forEach((k, i) => { T0.push(limb(k, 6, i % 2 ? 4 : 5, i % 2 ? 0.7 : 1)); if (i % 3 === 0) T1.push(limb(k, 3, 3, 1)); });
    knots.filter((k) => k.deep <= 0.6).forEach((k) => T0.push(limb(k, 4, 4, 0.7)));
    return { cell: o.cell, cards, wood: [T0, T1, [trunk(4, 5)]], steps: o.steps || [[1, 1], [3.6, 1.72], [13, 2.95]] };
  }
  // ель: мутовки лап, каждая лапа из двух веток накрест, концы вниз
  function spruce(o, seed) {
    const R = rng(seed), cards = [], W = 21;
    for (let t = 0; t < W; t++) {
      const f = t / (W - 1), y = o.y0 + (o.y1 - o.y0) * f, r = o.R * Math.pow(1 - f, 0.85) + 0.22, m = Math.max(4, Math.round(9 - f * 5));
      for (let k = 0; k < m; k++) {
        const a = (k / m) * 6.283 + t * 0.9 + R() * 0.4, dx = Math.cos(a), dz = Math.sin(a), len = r * (0.78 + 0.42 * R()), drop = 0.22 + 0.30 * (1 - f) + 0.1 * R(), u = new V3(dx, -drop, dz).normalize(), n = new V3(dx * 0.75, 0.7, dz * 0.75).normalize();
        for (const q of [0, 1]) cards.push({ p: new V3(dx * 0.05, y, dz * 0.05), u, a: q ? 0.75 : -0.55, s: len, w: 0.72, l: 1.05, root: 0.02, n: n.clone().add(new V3((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3)).normalize(), ao: 0.42 + 0.58 * sm(0, 0.8, f), t: R(), tier: t, spin: a });
      }
    }
    for (let k = 0; k < 3; k++) cards.push({ p: new V3(0, o.y1 - 0.35, 0), u: new V3(0, 1, 0), a: k * 1.05, s: 0.95, w: 0.34, l: 1, root: 0.25, n: new V3(0, 1, 0), ao: 1, t: R(), tier: 0 });
    const pts = (n) => Array.from({ length: n }, (_, i) => new V3(0, (o.y1 * i) / (n - 1), 0)), r = (n) => Array.from({ length: n }, (_, i) => 0.17 * (1 - 0.85 * (i / (n - 1))) * (i ? 1 : 1.4));
    return { cell: "spruce", cards, wood: [[{ pts: pts(5), r: r(5), seg: 8 }], [{ pts: pts(3), r: r(3), seg: 5 }], [{ pts: pts(2), r: r(2), seg: 4 }]], steps: null };
  }
  // подробность: берём каждую k-ю ветку и увеличиваем её, крона остаётся той же формы
  function build(T) {
    const pick = (k) => { let acc = 0; return () => { acc += 1; if (acc >= k) { acc -= k; return true; } return false; }; };
    // для голых деревьев ветки берём равномерно по всей кроне: каждая следующая дальше всех от уже взятых
    const even = (n) => { const L = T.cards, near = new Float32Array(L.length).fill(1e9), got = new Set(); let at = 0; while (got.size < n && got.size < L.length) { got.add(at); let far = -1, bi = 0; for (let i = 0; i < L.length; i++) { near[i] = Math.min(near[i], L[i].p.distanceToSquared(L[at].p)); if (!got.has(i) && near[i] > far) { far = near[i]; bi = i; } } at = bi; } return (c, i) => got.has(i); };
    if (T.bare) return { crown: [leaves(T.cards, T.cell, () => true, 1), leaves(T.cards, T.cell, even(Math.round(T.cards.length / 2.5)), 1.5, 1.12), leaves(T.cards, T.cell, even(58), 2.3, 1.2)], trunk: T.wood.map(tubes) };
    const crown = T.steps ? T.steps.map(([k, g]) => leaves(T.cards, T.cell, pick(k), g)) : [leaves(T.cards, T.cell, () => true, 1), leaves(T.cards, T.cell, (c, i) => i % 2 === 0 || c.tier > 16, 1.1), leaves(T.cards, T.cell, (c, i) => (c.tier % 2 === 0 && i % 2 === 0) || (c.tier > 13 && i % 3 === 0), 1.24)];
    return { crown, trunk: T.wood.map(tubes) };
  }
  // дерево зимой: листьев нет, поэтому видно, как сучья отходят от ствола и делятся. Каждая новая ветка растёт от ближайшего места на том, что уже выросло
  function bare(o, seed) {
    const R = rng(seed + 400), C = new V3(0, o.cy, 0), ph = [R() * 6, R() * 6, R() * 6], tip = o.cy + o.H * 0.62, lean = new V3((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5);
    const lump = (d) => 1 + 0.20 * Math.sin(d.x * 3.4 + ph[0]) * Math.sin(d.z * 3.1 + ph[1]) + 0.14 * Math.sin(d.y * 4.6 + ph[2] + d.x * 2.4), shape = (d) => { const k = lump(d), low = d.y < 0 ? 1 - 0.22 * d.y * d.y : 1 - o.top * d.y; return new V3(d.x * o.R * low * k, d.y * (d.y < 0 ? o.H * 0.82 : o.H) * k, d.z * o.R * low * k); };
    const at = (y) => { const t = y / tip; return new V3(lean.x * t * t + 0.07 * Math.sin(y * 1.1 + ph[0]), y, lean.z * t * t + 0.07 * Math.cos(y * 0.9 + ph[1])); }, nodes = [], paths = [], add = (p, up) => { const n = { p, up, n: 0, dir: up ? p.clone().sub(up.p).normalize() : new V3(0, 1, 0) }; nodes.push(n); return n; };
    { const ys = [0, 0.22, 0.6]; for (let y = 1.0; y < tip; y += 0.42) ys.push(y); let u = null; const L = ys.map((y) => (u = add(at(y), u))); paths.push({ L, main: true }); }
    const goals = []; for (let i = 0; i < o.tips; i++) { const y = 1 - ((i + 0.5) / o.tips) * 1.86, a = i * 2.39996 + R() * 0.8, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new V3(Math.cos(a) * r, y, Math.sin(a) * r); goals.push(shape(d).multiplyScalar((i % 3 === 2 ? 0.42 + 0.26 * R() : 0.80 + 0.17 * R()) * 0.9).add(C)); }
    goals.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); const v = new V3(), hang = o.droop > 0.3;
    for (const g of goals) {
      let best = null, bc = 1e9; for (const n of nodes) { if (n.p.y < o.clear) continue; v.copy(g).sub(n.p); const d = v.length() || 1e-3, back = -v.dot(n.dir) / d, rise = v.y / d, c = d * (1 + 0.9 * Math.max(0, back + 0.1) + (hang ? 0.9 * Math.max(0, 0.15 - rise) : 1.5 * Math.max(0, 0.42 - rise)) + (n.main ? 0 : 0.12)); if (c < bc) { bc = c; best = n; } }
      const d = best.p.distanceTo(g); if (d < 0.25) continue; const k = Math.max(2, Math.round(d / 0.36)), out = g.clone().sub(best.p).normalize(), m = best.p.clone().addScaledVector(best.dir, d * 0.22).addScaledVector(out, d * 0.34).add(new V3((R() - 0.5) * 0.16 * d, (hang ? 0.16 : -0.10) * d, (R() - 0.5) * 0.16 * d)); let u = best; const L = [best];
      for (let i = 1; i <= k; i++) { const t = i / k, p = best.p.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(g, t * t); if (i < k) p.add(new V3((R() - 0.5) * 0.07, (R() - 0.5) * 0.05, (R() - 0.5) * 0.07)); u = add(p, u); L.push(u); }
      paths.push({ L }); for (let q = u; q; q = q.up) q.n++;
    }
    // толщина: чем больше веток дальше по дереву, тем толще; к концу ветка сходит на нет
    const all = nodes[0].n || 1, base = (n) => 0.007 + (o.r0 - 0.007) * Math.pow(n.n / all, 0.52), tubesOf = (min, sides, skip = 1) => paths.filter((q) => q.main || q.L[1].n >= min).map((q) => { let L = q.L.filter((_, i, a) => i < 3 && q.main || i % skip === 0 || i === a.length - 1 || i === 1), e = L.length - 1; return { pts: L.map((n) => n.p), r: L.map((n, i) => { const w = q.main ? base(n) * (n.p.y < 0.6 ? 1 + 0.55 * (1 - n.p.y / 0.6) ** 2 : 1) : base(q.L[Math.max(1, q.L.indexOf(n))]); return Math.max(0.005, w * (1 - 0.72 * Math.pow(i / e, 2) * (q.main ? 0.8 : 1))); }), seg: q.main ? sides : base(q.L[1]) > 0.045 ? Math.max(4, sides - 3) : 3 }; });
    // веточки сидят на ветках корнем, смотрят по ходу ветки и к свету
    const cards = []; for (const q of paths) {
      const e = q.L.length - 1; for (let i = q.main ? Math.ceil(e * 0.72) : Math.max(1, Math.ceil(e * 0.22)); i <= e; i++) {
        const n = q.L[i], last = i === e, many = last ? 1 + (R() < 0.45) : R() < o.side ? 1 : 0; for (let k = 0; k < many; k++) {
          const od = n.p.clone().sub(C); od.set(od.x / o.R, od.y / o.H, od.z / o.R); const rho = od.length(); od.normalize(); const a = R() * 6.28, sd = new V3(Math.cos(a), 0.2, Math.sin(a)), u = n.dir.clone().multiplyScalar(last ? 1 : 0.62).addScaledVector(od, 0.40).addScaledVector(sd, last ? 0.35 + 0.4 * k : 0.85).add(new V3(0, 0.32 - o.droop, 0)).normalize();
          cards.push({ p: n.p.clone(), u, a: R() * 6.28, s: o.twig * (0.72 + 0.5 * R()) * (last ? 1 : 0.82), w: 1.05, l: o.long || 1, root: 0.02, n: od.clone().multiplyScalar(0.7).addScaledVector(u, 0.35).add(new V3(0, 0.35, 0)).normalize(), ao: 0.80 + 0.20 * sm(0.2, 0.9, rho), t: R() });
        }
      }
    }
    return { cell: o.cell, cards, wood: [tubesOf(0, 9), tubesOf(3, 6, 2), tubesOf(all * 0.09, 5, 4)], bare: true };
  }
  const S = {
    lime: { cell: "lime", cy: 5.7, H: 3.5, R: 2.55, top: 0.42, knots: 66, per: 11, cr: 0.60, size: 0.88, droop: 0, r0: 0.20, clear: 2.3, rise: 0.75, tips: 132, twig: 1.08, side: 0.62 },
    birch: { cell: "birch", cy: 6.1, H: 4.0, R: 1.85, top: 0.55, knots: 54, per: 10, cr: 0.52, size: 0.86, droop: 1.05, r0: 0.135, clear: 2.5, rise: 0.35, long: 1.25, tips: 112, twig: 1.0, side: 0.7 },
    maple: { cell: "maple", cy: 5.4, H: 3.1, R: 2.75, top: 0.30, knots: 62, per: 11, cr: 0.63, size: 0.92, droop: 0, r0: 0.21, clear: 2.1, rise: 0.6, tips: 118, twig: 1.06, side: 0.55 },
  };
  const leafy = winter ? bare : broad;
  return [[leafy(S.lime, 21), leafy({ ...S.lime, R: 2.3, H: 3.9, cy: 6.1 }, 77)], [spruce({ y0: 0.8, y1: 8.6, R: 2.05 }, 22), spruce({ y0: 1.1, y1: 9.2, R: 1.75 }, 83)], [leafy(S.birch, 23), leafy({ ...S.birch, R: 1.6, H: 4.3, cy: 6.4 }, 91)], [leafy(S.maple, 24), leafy({ ...S.maple, R: 2.45, H: 3.5, cy: 5.8 }, 65)]].map((v) => v.map(build));
}

// ближе near метров полная крона, до mid средняя, дальше — то, что лежит в квартале
const REACH = { low: [0, 26], mid: [15, 48], high: [26, 80], ultra: [42, 130] };
export function createForest(THREE, scene, TREES) {
  const tiles = new Map(), root = new THREE.Group(), zero = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), CAP = [90, 420]; root.name = "forest"; scene.add(root);
  const mk = (geo, mat, cap, col) => { const m = new THREE.InstancedMesh(solo(THREE, geo), mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (col) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); } m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; root.add(m); return m; };
  const packs = new Map(), pack = (sp, v, l) => { const k = sp * 8 + v * 4 + l; let p = packs.get(k); if (!p) { const T = TREES[sp], G = T.kinds[v]; p = { n: 0, crown: mk(G.crown[l], T.cm, CAP[l], true), wood: mk(G.trunk[l], T.tm, CAP[l], false), dark: null }; p.wood.castShadow = true; if (l) p.crown.castShadow = true; else { p.dark = mk(G.crown[1], T.cm, CAP[l], false); p.dark.castShadow = true; p.dark.layers.set(3); } packs.set(k, p); } return p; };
  let at = new THREE.Vector3(1e9, 0, 0), dirty = true, mode = "";
  // квартал отдаёт свои деревья: { sp, v, list: [{ m, c }], crown, trunk }
  function tile(key, grp) { const L = grp?.userData.trees; if (L?.length) { tiles.set(key, L); for (const s of L) { s.lod = new Uint8Array(s.list.length).fill(2); } dirty = true; } }
  function drop(key) { if (tiles.delete(key)) dirty = true; }
  function show(s, i, on) { for (const m of [s.crown, s.trunk]) { m.setMatrixAt(i, on ? s.list[i].m : zero); m.instanceMatrix.clearUpdateRanges?.(); m.instanceMatrix.needsUpdate = true; } }
  function update(P, gfx, force = false) {
    if (gfx !== mode) { mode = gfx; dirty = true; } if (!force && !dirty && Math.hypot(P.x - at.x, P.z - at.z) < 2.5) return; at.set(P.x, 0, P.z); dirty = false; const [near, mid] = REACH[mode] || REACH.high; for (const p of packs.values()) p.n = 0;
    const take = []; for (const L of tiles.values()) for (const s of L) { const b = s.box; if (P.x < b[0] - mid || P.x > b[2] + mid || P.z < b[1] - mid || P.z > b[3] + mid) { if (s.any) { s.list.forEach((t, i) => { if (s.lod[i] !== 2) { s.lod[i] = 2; show(s, i, true); } }); s.any = false; } continue; }
      s.list.forEach((t, i) => { const d = Math.hypot(t.x - P.x, t.z - P.z), was = s.lod[i], h = was === 0 ? 2 : was === 1 ? 3 : 0, l = d < near + (was === 0 ? h : 0) ? 0 : d < mid + (was < 2 ? 3 : 0) ? 1 : 2; if (l < 2) take.push([d, s, i, l]); else if (was !== 2) { s.lod[i] = 2; show(s, i, true); } }); }
    take.sort((a, b) => a[0] - b[0]); cand.length = 0; stale = true;
    for (const [, s, i, l0] of take) {
      let l = l0, p = pack(s.sp, s.v, l); if (l === 0 && p.n >= CAP[0]) { l = 1; p = pack(s.sp, s.v, 1); } if (p.n >= CAP[l]) { if (s.lod[i] !== 2) { s.lod[i] = 2; show(s, i, true); } continue; }
      if (s.lod[i] === 2) show(s, i, false); s.lod[i] = l; s.any = true; const t = s.list[i], e = t.m.elements, v = (t.see ||= ((w, h) => ({ m: t.m, c: t.c, p: null, on: false, x0: t.x - w, z0: t.z - w, x1: t.x + w, z1: t.z + w, y0: -0.2, y1: h }))(3.9 * Math.hypot(e[0], e[1], e[2]), 12.2 * Math.hypot(e[4], e[5], e[6]))); p.n++; v.p = p; cand.push(v);
    }
  }
  // каждый кадр: рисуем только те деревья, которые видно или чья тень видна
  const cand = []; let stale = true;
  function reveal(S, cam) {
    if (!S.sift(cand, cam, stale, 60)) return; stale = false; for (const p of packs.values()) p.n = 0;
    for (const v of cand) if (v.on) { const p = v.p, k = p.n++; p.crown.setMatrixAt(k, v.m); p.crown.setColorAt(k, v.c); p.wood.setMatrixAt(k, v.m); if (p.dark) p.dark.setMatrixAt(k, v.m); }
    for (const p of packs.values()) for (const m of [p.crown, p.wood, p.dark]) if (m) { m.count = p.n; m.visible = p.n > 0; if (!p.n) continue; for (const [a, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, p.n * w); a.needsUpdate = true; } }
  }
  function reset() { for (const p of packs.values()) for (const m of [p.crown, p.wood, p.dark]) if (m) { root.remove(m); m.geometry.free(); m.dispose(); } packs.clear(); cand.length = 0; dirty = true; }
  return { tile, drop, update, show: reveal, reset, root, stats: () => [...packs].map(([k, p]) => [k, p.n]) };
}
