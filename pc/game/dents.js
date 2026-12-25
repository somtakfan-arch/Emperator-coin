// Вмятины. У побитой машины своя копия кузова: точки вдавлены туда, куда пришёлся удар, капот встаёт домиком, краска содрана.
// Исходное место каждой точки хранится рядом (aRest), поэтому окна, щели и фары не ползут. aRest.w: 0…−1 насколько ободрано, −3 — сгорела.
// У целых машин этого атрибута нет вовсе, и шейдер видит единицу: программа на всех одна.
//
// createDents(THREE) → { attach(g, seats, hard, dims), run(ms) }: добавляет g.userData.dent(p, n, dv, o), fix(), burnt()
export function createDents(THREE) {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rest = new WeakMap();
  // нормали по треугольникам с весом площади. dirty — у каких точек пересчитать, без него у всех
  function normals(P, ix, out, dirty) {
    if (!dirty) out.fill(0); else for (let i = 0; i < dirty.length; i++) if (dirty[i]) { const j = i * 3; out[j] = out[j + 1] = out[j + 2] = 0; }
    for (let k = 0; k < ix.length; k += 3) {
      const i0 = ix[k], i1 = ix[k + 1], i2 = ix[k + 2]; if (dirty && !dirty[i0] && !dirty[i1] && !dirty[i2]) continue; const a = i0 * 3, b = i1 * 3, c = i2 * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (!dirty || dirty[i0]) { out[a] += x; out[a + 1] += y; out[a + 2] += z; } if (!dirty || dirty[i1]) { out[b] += x; out[b + 1] += y; out[b + 2] += z; } if (!dirty || dirty[i2]) { out[c] += x; out[c + 1] += y; out[c + 2] += z; }
    }
    for (let i = 0, j = 0; j < out.length; i++, j += 3) { if (dirty && !dirty[i]) continue; const l = Math.sqrt(out[j] * out[j] + out[j + 1] * out[j + 1] + out[j + 2] * out[j + 2]) || 1; out[j] /= l; out[j + 1] /= l; out[j + 2] /= l; } return out;
  }
  const whole = (g) => { let r = rest.get(g); if (!r) rest.set(g, (r = normals(g.attributes.position.array, g.index.array, new Float32Array(g.attributes.position.array.length)))); return r; };
  const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
  // мягкий шум: складки размером с ладонь
  function fold(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), L = (p, q, t) => p + (q - p) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c) - 0.5; }

  const jobs = [], step = () => { const [C, c, f, h, U] = jobs.shift(); if (U.dents === C) f(c, h); }; // починили раньше, чем домяли: работа уже не нужна
  // раз в кадр: домять, что успеваем
  function run(ms = 1.5) { if (!jobs.length) return; const t = performance.now(); do step(); while (jobs.length && performance.now() - t < ms); }

  // seats: [[сетка, { body, withDriver }]…], hard: сетки железа и номера, D: размеры кузова
  function attach(g, seats, hard, D) {
    let C = null, n0 = 0; const U = g.userData, dyn = (a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); return b; };
    function make() {
      C = U.dents = { S: [], H: [] };
      for (const s of seats) {
        const [mesh, m] = s, src = m.body, P = src.attributes.position.array.slice(), N = src.attributes.normal.array.slice(), n = P.length / 3, R = new Float32Array(n * 4); for (let i = 0; i < n; i++) { R[i * 4] = P[i * 3]; R[i * 4 + 1] = P[i * 3 + 1]; R[i * 4 + 2] = P[i * 3 + 2]; }
        const at = { position: dyn(P, 3), normal: dyn(N, 3), aRest: dyn(R, 4) }, mk = (from) => { const q = new THREE.BufferGeometry(); for (const k in at) q.setAttribute(k, at[k]); q.setAttribute("aQ", from.attributes.aQ); q.setAttribute("aT", from.attributes.aT); q.setIndex(from.index); q.boundingSphere = src.boundingSphere; return q; };
        const bad = { body: mk(m.body), withDriver: mk(m.withDriver) }, inside = mesh.geometry === m.withDriver; s[1] = bad; mesh.geometry = inside ? bad.withDriver : bad.body; C.S.push({ s, m, bad, at, P, N, R, src, n, T: new Float32Array(P.length) });
      }
      for (const mesh of hard) { const from = mesh.geometry, P = from.attributes.position.array.slice(), q = new THREE.BufferGeometry(); q.setAttribute("position", dyn(P, 3)); for (const k in from.attributes) if (k !== "position") q.setAttribute(k, from.attributes[k]); if (from.index) q.setIndex(from.index); q.boundingSphere = from.boundingSphere; mesh.geometry = q; C.H.push({ mesh, from, q, P, R: from.attributes.position.array }); }
    }
    // p — место удара, n — куда вдавило (обе в осях машины), dv — на сколько метров в секунду сбило скорость, o: { post, wide, k }.
    // Удар ложится в очередь: за кадр мнём по одному куску, сначала тот, что сейчас виден
    U.dent = (p, n, dv, o = {}) => {
      if (!C) make(); const post = !!o.post, h = { p, n, dv, post, wide: o.wide ? 0.42 : 1, depth: clamp(dv * 0.0225, 0.015, 0.4) * (post ? 1.25 : 1), Rt: post ? 0.42 + dv * 0.012 : Math.min(1.25, 0.5 + dv * 0.055), end: Math.abs(n[2]) > 0.6, id: ++n0 }; h.Rn = 0.3 + h.depth * 2.7;
      // удар считается от ближайшей точки кузова, а не от угла воображаемой коробки
      const F = C.S[C.S.length - 1]; let b = -1, best = 1e9; for (let i = 0, j = 0; i < F.n; i++, j += 3) { const x = F.P[j] - p[0], y = F.P[j + 1] - p[1], z = F.P[j + 2] - p[2], d = x * x + y * y * 1.6 + z * z; if (d < best) { best = d; b = i; } } h.b = [F.R[b * 4], F.R[b * 4 + 1], F.R[b * 4 + 2]];
      const near = C.S[0].s[0].parent?.visible !== false, L = [...C.S.map((c, i) => [c, body, i ? !near : near]), ...C.H.map((c) => [c, iron, c.mesh.parent?.visible !== false])].sort((x, y) => y[2] - x[2]); for (const [c, f] of L) jobs.push([C, c, f, h, U]); while (jobs.length > 90) step();
    };
    // насколько вдавить точку: спадает и вширь, и вглубь
    const push = (h, dx, dy, dz) => { const n = h.n, a = dx * n[0] + dy * n[1] + dz * n[2]; if (a > h.Rn) return 0; const t = (dx * dx + dy * dy + dz * dz - a * a - (1 - h.wide) * dx * dx * Math.abs(n[2])) / (h.Rt * h.Rt); if (t > 1) return 0; const u = 1 - t, w = a <= 0 ? 1 : 1 - a / h.Rn; return h.depth * u * u * w * Math.sqrt(w); };
    function body(c, h) {
      const { P, R, src, n: count } = c, N0 = src.attributes.normal.array, ix = src.index.array, { n, depth, Rn, dv, end, id } = h, [bx, by, bz] = h.b, far = (h.Rt / Math.sqrt(h.wide)) ** 2 + Math.max(Rn, 0.6) ** 2; let any = false; const M = (c.M ||= new Uint8Array(count)), Z = (c.Z ||= new Uint8Array(count)); M.fill(0); Z.fill(0);
      for (let i = 0, j = 0, q = 0; i < count; i++, j += 3, q += 4) {
        const x = R[q], y = R[q + 1], z = R[q + 2], dx = x - bx, dy = y - by, dz = z - bz; if (dx * dx + dy * dy + dz * dz > far) continue; let k = push(h, dx, dy, dz); if (k < 0.0015) continue; const up = N0[j + 1], f = k / depth, a = dx * n[0] + dy * n[1] + dz * n[2]; k *= 0.86 + 0.5 * fold(x * 4.3 + id, y * 5.1, z * 4.3);
        const cab = z > D.zb0 - 0.05 && z < D.zb1 + 0.05 && y > D.belt - 0.02, lim = cab ? 0.13 : 0.44, cr = fold(x * 7.1, y * 8.3 + id, z * 7.1) * k * (cab ? 0.35 : 1.15), hump = end && up > 0.65 && !cab ? k * 1.5 * Math.sin(Math.PI * clamp(a / Rn, 0, 1)) * (1 - Math.min(1, Math.abs(x) / (D.W * 0.62)) * 0.5) : 0;
        let qx = P[j] + n[0] * k + N0[j] * cr - x, qy = P[j + 1] + n[1] * k + up * cr + hump - y, qz = P[j + 2] + n[2] * k + N0[j + 2] * cr - z; const l = Math.sqrt(qx * qx + qy * qy + qz * qz); if (l > lim) { qx *= lim / l; qy *= lim / l; qz *= lim / l; }
        P[j] = x + qx; P[j + 1] = Math.max(0.11, y + qy); P[j + 2] = z + qz; const old = R[q + 3] < -2 ? R[q + 3] + 3 : R[q + 3]; R[q + 3] = Math.max(-1, old - f * clamp(0.1 + dv * 0.075, 0, 0.9)) - (R[q + 3] < -2 ? 3 : 0); M[i] = 1; any = true;
      }
      if (!any) return; for (let k = 0; k < ix.length; k += 3) { const a = ix[k], b = ix[k + 1], d = ix[k + 2]; if (M[a] || M[b] || M[d]) Z[a] = Z[b] = Z[d] = 1; }
      const T = normals(P, ix, c.T, Z), W = whole(src), O = c.N; for (let i = 0, j = 0; i < count; i++, j += 3) { if (!Z[i]) continue; const x = N0[j] + T[j] - W[j], y = N0[j + 1] + T[j + 1] - W[j + 1], z = N0[j + 2] + T[j + 2] - W[j + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; O[j] = x / l; O[j + 1] = y / l; O[j + 2] = z / l; }
      for (const k in c.at) c.at[k].needsUpdate = true;
    }
    function iron(c, h) {
      const { P, R } = c, [bx, by, bz] = h.b, n = h.n, far = (h.Rt / Math.sqrt(h.wide)) ** 2 + Math.max(h.Rn, 0.6) ** 2; let any = false;
      for (let i = 0; i < P.length; i += 3) { const dx = R[i] - bx, dy = R[i + 1] - by, dz = R[i + 2] - bz; if (dx * dx + dy * dy + dz * dz > far) continue; const k = push(h, dx, dy, dz); if (k < 0.002) continue; any = true; const x = P[i] + n[0] * k - R[i], y = P[i + 1] + n[1] * k - R[i + 1], z = P[i + 2] + n[2] * k - R[i + 2], l = Math.sqrt(x * x + y * y + z * z), q = l > 0.42 ? 0.42 / l : 1; P[i] = R[i] + x * q; P[i + 1] = R[i + 1] + y * q; P[i + 2] = R[i + 2] + z * q; } if (any) c.q.attributes.position.needsUpdate = true;
    }
    // сгорела: кузов чёрный, стёкол нет
    U.burnt = () => { if (!C) make(); if (U.isBurnt) return; U.isBurnt = true; for (const c of C.S) { for (let i = 3; i < c.R.length; i += 4) c.R[i] = c.R[i] - 3; c.at.aRest.needsUpdate = true; } for (const c of C.H) if (c.from.attributes.color) { const a = c.from.attributes.color.array.slice(); for (let i = 0; i < a.length; i++) a[i] = a[i] * 0.07 + 0.006; c.q.setAttribute("color", new THREE.BufferAttribute(a, c.from.attributes.color.itemSize)); } };
    // починили: копии выбрасываем, а общие с другими машинами буферы трогать нельзя
    U.fix = () => {
      if (!C) return; n0 = 0; U.isBurnt = false;
      for (const c of C.S) { const mesh = c.s[0], inside = mesh.geometry === c.bad.withDriver; c.s[1] = c.m; mesh.geometry = inside ? c.m.withDriver : c.m.body; for (const q of [c.bad.body, c.bad.withDriver]) { q.deleteAttribute("aQ"); q.deleteAttribute("aT"); q.setIndex(null); q.dispose(); } }
      for (const c of C.H) { c.mesh.geometry = c.from; for (const k in c.from.attributes) if (k !== "position" && c.q.attributes[k] === c.from.attributes[k]) c.q.deleteAttribute(k); c.q.setIndex(null); c.q.dispose(); } C = U.dents = null;
    };
  }
  return { attach, run, get left() { return jobs.length; } };
}
