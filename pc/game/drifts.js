// Сугробы: зимой вдоль дорог лежит сгребённый снег, у проезжей части серый, сверху белый. В парках он обрамляет дорожки.
// На переходах, выездах и у подъездов сугроба нет. Строим только кварталы рядом с героем, понемногу за кадр.
//
// createDrifts(THREE, scene, G, TX) → { update(P, on), root }
const h2 = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), p = h2(i, j), q = h2(i + 1, j), r = h2(i, j + 1), s = h2(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const U = [0, 0.13, 0.36, 0.6, 0.82, 1], H = [0, 0.66, 1, 0.8, 0.36, 0], NU = U.length, STEP = 0.72;
// вид дороги → высота, ширина, какая доля края под снегом, грязь
const KIND = (cl) => (cl <= 2 ? [0.17, 0.62, 0.42, 1] : cl <= 4 ? [0.24, 0.7, 0.58, 1] : cl <= 8 ? [0.36, 0.84, 0.8, 0.85] : cl === 9 ? [0.27, 0.72, 0.6, 0.7] : cl === 10 || cl === 14 ? null : [0.13, 0.62, 0.92, 0]);

import { Buf, smoothNormals } from "./buf.js";
export function createDrifts(THREE, scene, G, TX, sight) {
  const T = 200, CELL = 25, tiles = new Map(), root = new THREE.Group(); root.name = "drifts"; scene.add(root); let job = null, live = false; const P = new Buf(), C = new Buf(), I = new Buf(Uint32Array);
  const mat = TX.mat("snow", { size: 1.7, nk: 2.2, rough: 1, macro: 0.15, base: { vertexColors: true } });

  function* make(t) {
    const cuts = [], at = []; let n = 0; P.reset(); C.reset(); I.reset();
    for (const r of t.r) if (r.flags & 4 || r.cl >= 10) for (let q = 2, p = r.pts; q < p.length; q += 2) cuts.push([p[q - 2], p[q - 1], p[q], p[q + 1], r.flags & 4 ? Math.max(2.5, r.w) / 2 + 0.7 : r.w / 2 + 0.35, r]);
    const open = (x, z, own) => { for (const [ax, az, bx, bz, w, r] of cuts) { if (r === own) continue; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-6, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), ex = r.flags & 4 ? 1.6 / Math.sqrt(l) : 0, k2 = ex ? Math.max(-ex, Math.min(1 + ex, ((x - ax) * dx + (z - az) * dz) / l)) : k; if ((x - ax - dx * k2) ** 2 + (z - az - dz * k2) ** 2 < w * w) return true; } return false; };
    for (const r of t.r) {
      const K = r.flags & 6 || r.w < 1.2 ? null : KIND(r.cl); if (!K) continue; const [h0, w0, share, dirt] = K, p = r.pts, hw = r.w / 2 + 0.14, L = [0]; for (let q = 2; q < p.length; q += 2) L.push(L[L.length - 1] + Math.hypot(p[q] - p[q - 2], p[q + 1] - p[q - 1])); const len = L[L.length - 1]; if (len < 3) continue;
      for (const sd of [-1, 1]) {
        let q = 1, rows = [], prev = -1; const m = Math.max(2, Math.ceil(len / STEP));
        for (let k = 0; k <= m; k++) {
          const s = (k / m) * len; while (q < L.length - 1 && L[q] < s) q++; const l = L[q] - L[q - 1] || 1, f = (s - L[q - 1]) / l, dx = (p[q * 2] - p[q * 2 - 2]) / l, dz = (p[q * 2 + 1] - p[q * 2 - 1]) / l, x = p[q * 2 - 2] + dx * l * f, z = p[q * 2 - 1] + dz * l * f, nx = -dz * sd, nz = dx * sd;
          const ex = x + nx * (hw + 0.1), ez = z + nz * (hw + 0.1), big = sm(0.70, 0.92, noise(ex / 31 + 7, ez / 31)), w = w0 * (0.8 + 0.5 * noise(ex / 3.1, ez / 3.1)) * (1 + 0.55 * big), mx = x + nx * (hw + w * 0.5), mz = z + nz * (hw + w * 0.5), ox = x + nx * (hw + w), oz = z + nz * (hw + w);
          let a = sm(1 - share, 1 - share + 0.28, noise(ex / 11 + 3, ez / 11 + 9) * 0.8 + noise(ex / 2.7, ez / 2.7) * 0.2);
          if (a > 0.02 && (t.onRoad(ex, ez, 0.02) || t.onRoad(ox, oz, 0.1) || open(mx, mz, r) || G.pitAt?.(mx, mz, 0.9) || G.buildingAt(ox, oz, 0.3) || G.wet?.(ox, oz))) a = 0;
          const row = { x, z, nx, nz, w, h: a * h0 * (0.7 + 0.6 * noise(ex / 1.9 + 5, ez / 1.9)) * (1 + 0.4 * big), a }; rows.push(row); prev = a;
        }
        // концы сугроба сходят на нет плавно
        for (let k = 1; k < rows.length; k++) rows[k].h = Math.min(rows[k].h, rows[k - 1].h + 0.16); for (let k = rows.length - 2; k >= 0; k--) rows[k].h = Math.min(rows[k].h, rows[k + 1].h + 0.16);
        let run = false;
        for (let k = 0; k < rows.length; k++) {
          const R = rows[k], near = R.h > 0.012 || rows[k - 1]?.h > 0.012 || rows[k + 1]?.h > 0.012; if (!near) { run = false; continue; }
          for (let u = 0; u < NU; u++) {
            const o = hw + R.w * U[u], X = R.x + R.nx * o, Z = R.z + R.nz * o, g = R.h * H[u] * (u && u < NU - 1 ? 0.6 + 0.8 * noise(X / 0.52, Z / 0.52) : 1), c = dirt ? 1 - dirt * 0.62 * (1 - sm(0.02, 0.75, H[u] * (u < 2 ? 0.45 : 1) + 0.25 * noise(X / 0.4, Z / 0.4) - 0.12)) * sm(1.05, 0.3, U[u]) : 1; P.push3(X, 0.045 + g, Z); C.push3(c * 0.98, c * 0.985, c);
          }
          if (run) at.push(Math.floor(R.x / CELL) * 4096 + Math.floor(R.z / CELL)); if (run) for (let u = 0; u < NU - 1; u++) { const b = n - NU + u, d = n + u; if (sd > 0) { I.push3(b, d, b + 1); I.push3(b + 1, d, d + 1); } else { I.push3(b, b + 1, d); I.push3(b + 1, d + 1, d); } }
          n += NU; run = true;
        }
      }
      yield;
    }
    if (!I.n) return null; const g = new THREE.BufferGeometry();
    // отрезки одной клетки лежат подряд: за домом и за спиной клетки не рисуются (sight.js)
    yield; const W = (NU - 1) * 6, old = I.take(), ix = new (n > 65535 ? Uint32Array : Uint16Array)(old.length), pile = new Map(); at.forEach((c, k) => { const l = pile.get(c); if (l) l.push(k); else pile.set(c, [k]); }); const ord = [...pile.values()].flat(), cells = []; yield; for (let k = 0; k < ord.length; k++) { for (let q = 0, a = ord[k] * W, b = k * W; q < W; q++) ix[b + q] = old[a + q]; if (!k || at[ord[k]] !== at[ord[k - 1]]) cells.push([k * W, 0, {}]); cells[cells.length - 1][1] += W; } const PA = P.take(); g.setAttribute("position", new THREE.BufferAttribute(PA, 3)); g.setAttribute("color", new THREE.BufferAttribute(C.take(), 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); yield; g.setAttribute("normal", new THREE.BufferAttribute(yield* smoothNormals(PA, ix), 3)); yield;
    // внешняя кромка лежит на земле: смотрит вверх, чтобы не было тёмной нитки
    const A = g.attributes.normal; for (let i = 0; i < n; i++) { const e = i % NU; if (e === 0 || e === NU - 1) { const x = A.getX(i) * 0.4, y = 1, z = A.getZ(i) * 0.4, l = Math.hypot(x, y, z); A.setXYZ(i, x / l, y / l, z / l); } }
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.cuts = cells; return m;
  }

  const off = (k, m) => { root.remove(m); m.geometry.dispose(); sight?.drop("снег" + k); };
  function update(p, on, far = 150) {
    if (!on) { if (live) { for (const [k, m] of tiles) if (m) off(k, m); tiles.clear(); job = null; live = false; } return; } live = true;
    const pi = Math.floor(p.x / T), pj = Math.floor(p.z / T), away = (i, j) => Math.hypot(Math.max(i * T - p.x, 0, p.x - (i + 1) * T), Math.max(j * T - p.z, 0, p.z - (j + 1) * T));
    if (!job) { let best = null, bd = far; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = pi + a, j = pj + b, d = away(i, j); if (d < bd && !tiles.has(i + "," + j) && G.loaded(i * T + 1, j * T + 1)) { bd = d; best = [i, j]; } } if (best) { const t = G.tile(best[0], best[1]); if (t) job = { key: best.join(","), g: make(t) }; else tiles.set(best.join(","), null); } }
    if (job) { const t0 = performance.now(); while (performance.now() - t0 < 1.3) { const r = job.g.next(); if (r.done) { tiles.set(job.key, r.value || null); if (r.value) { root.add(r.value); sight?.tile("снег" + job.key, r.value); } job = null; break; } } }
    for (const [k, m] of tiles) { const [i, j] = k.split(",").map(Number), d = away(i, j); if (d > far + 90) { if (m) off(k, m); tiles.delete(k); } else if (m) m.visible = d < far + 20; }
  }
  return { update, root, get busy() { return !!job; }, get tris() { let s = 0; for (const m of tiles.values()) if (m) s += m.geometry.index.count / 3; return s; } };
}
