// Что видно из глаз. Дома непрозрачные и растут прямо из земли, поэтому для каждого направления вокруг камеры хватает двух чисел:
// с какого расстояния начинается стена и до какой высоты она закрывает вид. Всё, что целиком ниже этой линии, видеокарте не отдаём
// совсем: ни в кадр, ни в карты теней, ни в отражения. В центре Москвы за домами прячется от половины до девяти десятых кадра.
const N = 4096, MASK = N - 1, PI = Math.PI, S = N / (PI * 2), LOW = 117 * 4, BANDS = 44; // направления; полосы расстояний: четыре на каждое удвоение
const COS = new Float32Array(N), SIN = new Float32Array(N), F = new Float32Array(1), I = new Int32Array(F.buffer);
for (let i = 0; i < N; i++) { const a = (i + 0.5) / S - PI; COS[i] = Math.cos(a); SIN[i] = Math.sin(a); }

// одна точка зрения: камера или кубик отражений
export function createView(reach = 640) {
  const H = new Float32Array(N * BANDS), V = { x: 1e9, y: 0, z: 0, gap: 0, stamp: 0, walls: 0 }; let seen = null, ver = -1;
  // tiles: квартал → { wx0, wz0, wx1, wz1, w: [ax, az, bx, bz, верх, …] }. Снаружи от A к B угол растёт
  // gap: стена ближе этого обрезается передним краем камеры, сквозь неё видно, поэтому она никого не прячет
  V.at = (tiles, version, x, y, z, gap = 0.7) => {
    if (seen === tiles && ver === version && gap <= V.gap && Math.abs(x - V.x) + Math.abs(y - V.y) + Math.abs(z - V.z) < 1e-3) return false;
    seen = tiles; ver = version; V.x = x; V.y = y; V.z = z; V.gap = gap += 0.05; V.stamp++; V.walls = 0; H.fill(-1e9); if (y < 0.15) return true; let top = 0; // из-под земли дома ничего не прячут
    for (const t of tiles.values()) {
      if (!t.w.length) continue; const tx = Math.max(t.wx0 - x, 0, x - t.wx1), tz = Math.max(t.wz0 - z, 0, z - t.wz1); if (tx * tx + tz * tz > reach * reach) continue;
      const w = t.w; for (let k = 0; k < w.length; k += 5) {
        const ax = w[k] - x, az = w[k + 1] - z, bx = w[k + 2] - x, bz = w[k + 3] - z, c = ax * bz - az * bx; if (c < 0.02 || c * c < ((bx - ax) * (bx - ax) + (bz - az) * (bz - az)) * gap * gap) continue; // повёрнута спиной или вплотную
        const i0 = Math.ceil((Math.atan2(az, ax) + PI) * S - 0.5); let i1 = Math.floor((Math.atan2(bz, bx) + PI) * S - 0.5); if (i1 < i0 - 1) i1 += N; if (i1 < i0) continue;
        const h = w[k + 4] - y, p = (bz - az) / c, r = (ax - bx) / c; V.walls++; // p·cos + r·sin — единица, делённая на расстояние до стены
        for (let i = i0; i <= i1; i++) { const j = i & MASK, q = p * COS[j] + r * SIN[j]; F[0] = q; let b = (I[0] >> 21) - LOW; if (b < 0) continue; if (b >= BANDS) b = BANDS - 1; if (b > top) top = b; const m = b * N + j, s = h * q; if (s > H[m]) H[m] = s; }
      }
    }
    for (let b = top - 1; b > 0; b--) { const o = b * N, n = o + N; for (let j = 0; j < N; j++) if (H[n + j] > H[o + j]) H[o + j] = H[n + j]; }
    return true;
  };
  // закрыто ли всё от i0 до i1 для верха с уклоном s, считая только стены ближе near
  const clear = (i0, i1, near, s) => {
    F[0] = 1 / near; let b = (I[0] >> 21) - LOW + 1; if (b < 1) b = 1; if (b >= BANDS) return true; const o = b * N, n = i1 - i0; s += 0.0015;
    if (n > 96) for (let i = i0 + 48; i < i1; i += 48) if (H[o + ((i + N) & MASK)] < s) return true;
    for (let i = i0; i <= i1; i++) if (H[o + ((i + N) & MASK)] < s) return true;
    return false;
  };
  // true — видно, false — точно закрыто домами
  V.box = (x0, z0, x1, z1, y1) => {
    const ax = x0 - V.x, bx = x1 - V.x, az = z0 - V.z, bz = z1 - V.z, nx = ax > 0 ? ax : bx < 0 ? -bx : 0, nz = az > 0 ? az : bz < 0 ? -bz : 0, near = Math.sqrt(nx * nx + nz * nz); if (near < 0.7) return true;
    const t0 = Math.atan2(ax > 0 ? az : bx < 0 ? bz : az > 0 ? az : bz, az > 0 ? bx : bz < 0 ? ax : ax > 0 ? ax : bx); let t1 = Math.atan2(ax > 0 ? bz : bx < 0 ? az : az > 0 ? az : bz, az > 0 ? ax : bz < 0 ? bx : ax > 0 ? ax : bx); if (t1 < t0) t1 += PI * 2;
    const up = y1 - V.y, fx = Math.max(-ax, bx), fz = Math.max(-az, bz); return clear(Math.floor((t0 + PI) * S - 0.5), Math.ceil((t1 + PI) * S - 0.5), near, up > 0 ? up / near : up / Math.sqrt(fx * fx + fz * fz));
  };
  V.disc = (x, z, r, y1) => {
    const dx = x - V.x, dz = z - V.z, d = Math.sqrt(dx * dx + dz * dz), near = d - r; if (near < 0.7) return true;
    const w = Math.asin(r / d) * S, c = (Math.atan2(dz, dx) + PI) * S - 0.5, up = y1 - V.y; return clear(Math.floor(c - w), Math.ceil(c + w), near, up > 0 ? up / near : up / (d + r));
  };
  return V;
}

export function createSight(THREE, renderer) {
  const eye = createView(), side = createView(420), tiles = new Map(), box = new THREE.Box3(), b2 = new THREE.Box3(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(), vp = new THREE.Matrix4(), fr = new THREE.Frustum();
  const A = { eye, side, tiles, on: true, raw: false, pass: 0, stat: { all: 0, out: 0, hid: 0, seen: 0, homes: 0, homesSeen: 0 } }; let version = 0, frame = 1, probeAt = 1, ox = 0, oz = 0, low = false;
  // ───────── что умеет прятаться ─────────
  // предмет квартала неподвижен: его место в мире считаем один раз
  function boundsOf(o) {
    const g = o.geometry; if (!g || g.isInstancedBufferGeometry || o.isSkinnedMesh) return null; if (!g.boundingBox) g.computeBoundingBox(); const gb = g.boundingBox; if (!gb || !(gb.max.x >= gb.min.x)) return null;
    if (!o.isInstancedMesh) return box.copy(gb).applyMatrix4(o.matrixWorld);
    box.makeEmpty(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const e = m4.elements; if (!e[0] && !e[5] && !e[2]) continue; box.union(b2.copy(gb).applyMatrix4(m4)); } return box.isEmpty() ? null : box.applyMatrix4(o.matrixWorld);
  }
  const wide = (T, x0, y0, z0, x1, y1, z1) => { if (x0 < T.x0) T.x0 = x0; if (y0 < T.y0) T.y0 = y0; if (z0 < T.z0) T.z0 = z0; if (x1 > T.x1) T.x1 = x1; if (y1 > T.y1) T.y1 = y1; if (z1 > T.z1) T.z1 = z1; }, none = () => ({ x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9 });
  // стены и крыши квартала лежат одной сеткой, дом за домом (citymesh.js). Рисуем только куски видимых домов
  // C: [начало, сколько, чьё] в точках, а если у сетки есть список треугольников, то в его номерах. «Чьё» — дом или клетка земли, off у него выключает кусок
  function cutsOf(o, homes) {
    const C = o.userData.cuts; if (!C?.length) return null; const P = o.geometry.attributes.position.array, X = o.geometry.index?.array, n = C.length, total = X ? X.length : P.length / 3, run = () => ({ total, first: new Int32Array(n), count: new Int32Array(n), n: 0 }), L = { H: [], at: new Int32Array(n), k: new Int32Array(n), eye: run(), pass: run() }; // свой список у кадра и свой у теней с отражениями
    C.forEach(([at, k, b], i) => { let h = homes.get(b); if (!h) homes.set(b, (h = Object.assign(none(), { own: b, v: 0, s: 0, sv: false, pv: 0 }))); for (let j = at; j < at + k; j++) { const q = (X ? X[j] : j) * 3; wide(h, P[q], P[q + 1], P[q + 2], P[q], P[q + 1], P[q + 2]); } L.H.push(h); L.at[i] = at; L.k[i] = k; }); o.userData.cuts = null; return L;
  }
  const gather = (L, R, ok) => { let n = 0, end = -1; for (let i = 0; i < L.H.length; i++) { if (!ok(L.H[i])) continue; if (L.at[i] === end) R.count[n - 1] += L.k[i]; else { R.first[n] = L.at[i]; R.count[n++] = L.k[i]; } end = L.at[i] + L.k[i]; } return (R.n = n); };
  // куски уходят видеокарте одной командой
  const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_multi_draw"), draw = gl.drawArrays, drawX = gl.drawElements; let pend = null;
  gl.drawArrays = function (mode, first, count) { const L = pend; pend = null; if (!L || count !== L.total) return draw.call(gl, mode, first, count); if (!L.n) return; if (ext) ext.multiDrawArraysWEBGL(mode, L.first, 0, L.count, 0, L.n); else for (let i = 0; i < L.n; i++) draw.call(gl, mode, L.first[i], L.count[i]); };
  gl.drawElements = function (mode, count, type, at) {
    const L = pend; pend = null; if (!L || count !== L.total) return drawX.call(gl, mode, count, type, at); if (!L.n) return; const w = type === gl.UNSIGNED_INT ? 4 : 2, O = (L.bytes ||= new Int32Array(L.first.length)); for (let i = 0; i < L.n; i++) O[i] = L.first[i] * w;
    if (ext) ext.multiDrawElementsWEBGL(mode, L.count, 0, type, O, 0, L.n); else for (let i = 0; i < L.n; i++) drawX.call(gl, mode, L.count[i], type, O[i]);
  };
  // walls — стены квартала, что стоят на земле: [ax, az, bx, bz, верх, …]
  function tile(key, grp, walls) {
    const T = Object.assign(none(), { key, grp, w: walls?.length ? Float32Array.from(walls) : new Float32Array(0), L: [], homes: [], wx0: 1e9, wz0: 1e9, wx1: -1e9, wz1: -1e9, top: 0 }), homes = new Map();
    for (let k = 0; k < T.w.length; k += 5) { T.top = Math.max(T.top, T.w[k + 4]); for (const q of [0, 2]) { const x = T.w[k + q], z = T.w[k + q + 1]; if (x < T.wx0) T.wx0 = x; if (x > T.wx1) T.wx1 = x; if (z < T.wz0) T.wz0 = z; if (z > T.wz1) T.wz1 = z; } }
    grp?.traverse((o) => {
      if (!(o.isMesh || o.isLine || o.isPoints)) return; const b = boundsOf(o); if (!b) return; let x0 = b.min.x, y0 = b.min.y, z0 = b.min.z, x1 = b.max.x, y1 = b.max.y, z1 = b.max.z;
      if (y1 < -0.3) { x0 -= 8; z0 -= 8; x1 += 8; z1 += 8; y1 = 1; } // под землёй: видно через проём, а он может быть в стороне
      const l = (o.sight = { x0, y0, z0, x1, y1, z1, v: 0, h: 0, s: 0, sv: false, pv: 0, cut: cutsOf(o, homes) }); o.frustumCulled = true; T.L.push(l); wide(T, x0, y0, z0, x1, y1, z1);
      if (l.cut) o.onBeforeRender = o.onBeforeShadow = () => { pend = !A.pass || A.raw ? null : A.pass === 1 ? l.cut.eye : l.cut.pass; };
    });
    T.homes = [...homes.values()]; tiles.set(key, T); version++;
  }
  function drop(key) { if (tiles.delete(key)) version++; }

  // ───────── каждый кадр ─────────
  const inFr = (F, l) => { const P = F.planes; for (let i = 0; i < 6; i++) { const p = P[i], n = p.normal; if (n.x * (n.x > 0 ? l.x1 : l.x0) + n.y * (n.y > 0 ? l.y1 : l.y0) + n.z * (n.z > 0 ? l.z1 : l.z0) + p.constant < -0.05) return false; } return true; };
  // тень тянется от предмета до земли в сторону от солнца. Рисуем её, если хоть кусок этого пути виден
  const casts = (x0, z0, x1, z1, y1) => {
    if (low) return true; const n = y1 < 4 ? 1 : y1 < 12 ? 2 : 4, d = y1 / n;
    for (let i = 0; i < n; i++) { const a = ox * d * i, b = ox * d * (i + 1), c = oz * d * i, e = oz * d * (i + 1); if (eye.box(x0 + (a < b ? a : b), z0 + (c < e ? c : e), x1 + (a > b ? a : b), z1 + (c > e ? c : e), y1 - d * i)) return true; } return false;
  };
  const shade = (l) => { if (l.s !== frame) { l.s = frame; l.sv = l.v === frame || casts(l.x0, l.z0, l.x1, l.z1, l.y1); } return l.sv; };
  // камера на месте, sun — куда светит солнце. Сначала смотрим квартал целиком, потом каждую вещь и каждый дом в нём
  const seenHome = (h) => h.v === frame, st = A.stat;
  function look(cam, sun) {
    frame++; cam.updateMatrixWorld(); const p = cam.position, t = Math.tan((cam.fov * PI) / 360) / (cam.zoom || 1); eye.at(A.on ? tiles : EMPTY, A.on ? version : -9, p.x, p.y, p.z, cam.near * Math.sqrt(1 + t * t * (1 + cam.aspect * cam.aspect))); low = !A.on || !(sun?.y > 0.03); if (!low) { ox = -sun.x / sun.y; oz = -sun.z / sun.y; }
    fr.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); st.all = st.out = st.hid = st.seen = st.homes = st.homesSeen = 0;
    for (const T of tiles.values()) {
      if (!T.L.length) continue; st.all += T.L.length; if (!inFr(fr, T)) { st.out += T.L.length; continue; } if (!eye.box(T.x0, T.z0, T.x1, T.z1, T.y1)) { st.hid += T.L.length; continue; }
      st.homes += T.homes.length; for (const h of T.homes) if (!h.own.off && inFr(fr, h) && eye.box(h.x0, h.z0, h.x1, h.z1, h.y1)) { h.v = frame; st.homesSeen++; }
      for (const l of T.L) { if (!inFr(fr, l)) st.out++; else if (l.cut ? gather(l.cut, l.cut.eye, seenHome) : eye.box(l.x0, l.z0, l.x1, l.z1, l.y1)) { l.v = frame; st.seen++; } else st.hid++; }
    }
  }
  // ───────── сборные списки: детали стен, предметы, ближние деревья, машины у тротуара ─────────
  // Такой список рисуется одним махом, поэтому кладём в него только видимое, с запасом на поворот головы и пару шагов вперёд. Пока всё,
  // что видно, уже лежит в списке, ничего не пересобираем. Группа: x0…z1 и on — взята ли. shade: до скольких метров важна тень от того,
  // чего самого не видно. step: через сколько метров пути список в любом случае пора освежить
  const wf = new THREE.Frustum(), pm = new THREE.Matrix4(), ahead = new THREE.Vector3(), HALF = PI; let yaw = 0, px = 0, pz = 0, wideAt = -1;
  const by = (l, d) => { const x = Math.max(l.x0 - px, 0, px - l.x1), z = Math.max(l.z0 - pz, 0, pz - l.z1); return x * x + z * z < d * d; };
  function spread(cam) { const t = Math.tan((cam.fov * PI) / 360) / (cam.zoom || 1), up = Math.tan(Math.min(1.4, Math.atan(t) + 0.3)), lr = Math.tan(Math.min(1.45, Math.atan(t * cam.aspect) + 0.5)), n = 0.05; wf.setFromProjectionMatrix(pm.makePerspective(-n * lr, n * lr, n * up, -n * up, n, cam.far).multiply(cam.matrixWorldInverse)); cam.getWorldDirection(ahead); yaw = Math.atan2(ahead.x, ahead.z); px = cam.position.x; pz = cam.position.z; wideAt = frame; }
  // true — список поменялся, on у групп расставлены заново
  function sift(L, cam, fresh, shade = 0, step = 9) {
    if (wideAt !== frame) spread(cam); const M = (L.mem ||= { yaw: 9, x: 1e9, z: 1e9, raw: false }); let turn = Math.abs(yaw - M.yaw); if (turn > HALF) turn = Math.abs(turn - PI * 2); let go = fresh || M.raw !== A.raw || turn > 0.8 || Math.abs(px - M.x) + Math.abs(pz - M.z) > step;
    if (!go) { if (A.raw) return false; for (let i = 0; i < L.length; i++) { const l = L[i]; if (!l.on && ((inFr(fr, l) && eye.box(l.x0, l.z0, l.x1, l.z1, l.y1)) || (shade && by(l, shade) && casts(l.x0, l.z0, l.x1, l.z1, l.y1)))) { go = true; break; } } if (!go) return false; }
    M.yaw = yaw; M.x = px; M.z = pz; M.raw = A.raw; for (const l of L) l.on = A.raw || (inFr(wf, l) && eye.box(l.x0 - 1.5, l.z0 - 1.5, l.x1 + 1.5, l.z1 + 1.5, l.y1 + 0.6)) || (shade > 0 && by(l, shade + 3) && casts(l.x0, l.z0, l.x1, l.z1, l.y1)); return true;
  }

  // отражения снимаются с другого места, у них свой обзор
  function reflect(p) {
    if (!side.at(A.on ? tiles : EMPTY, A.on ? version : -9, p.x, p.y, p.z, 1.05)) return; probeAt++;
    for (const T of tiles.values()) { if (!T.L.length || !side.box(T.x0, T.z0, T.x1, T.z1, T.y1)) continue; for (const h of T.homes) if (side.box(h.x0, h.z0, h.x1, h.z1, h.y1)) h.pv = probeAt; for (const l of T.L) if (Math.max(l.x1 - l.x0, l.z1 - l.z0, l.y1 - l.y0) > 0.05 * Math.hypot(Math.max(l.x0 - p.x, 0, p.x - l.x1), Math.max(l.z0 - p.z, 0, p.z - l.z1)) && (l.cut || side.box(l.x0, l.z0, l.x1, l.z1, l.y1))) l.pv = probeAt; }
  }

  // three.js спрашивает «попадает ли предмет в кадр» у каждого. Отвечаем заодно и про дома
  const P0 = THREE.Frustum.prototype, was = P0.intersectsObject; let F = null; const shadeHome = (h) => shade(h) && inFr(F, h), sideHome = (h) => h.pv === probeAt && inFr(F, h);
  P0.intersectsObject = function (o) {
    const p = A.pass; if (!p || A.raw) return was.call(this, o); const l = o.sight;
    if (l) { if (p === 1) return l.v === frame; if (!inFr(this, l)) return false; F = this; if (p === 2) return l.cut ? gather(l.cut, l.cut.pass, shadeHome) > 0 : shade(l); return l.pv === probeAt && (!l.cut || gather(l.cut, l.cut.pass, sideHome) > 0); }
    if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); ball.copy(o.boundingSphere); } else { const g = o.geometry; if (g.boundingSphere === null) g.computeBoundingSphere(); ball.copy(g.boundingSphere); }
    ball.applyMatrix4(o.matrixWorld); if (!this.intersectsSphere(ball)) return false; const c = ball.center, r = ball.radius, v = p === 3 ? side : eye, far = Math.hypot(c.x - v.x, c.z - v.z) + 1; if (r < far * (p === 3 ? 0.02 : p === 1 ? 0.0011 : 0.0016)) return false; return p === 2 ? casts(c.x - r, c.z - r, c.x + r, c.z + r, Math.max(0, c.y + r)) : v.disc(c.x, c.z, r, c.y + r);
  };
  Object.defineProperties(A, { frame: { get: () => frame }, version: { get: () => version } }); return Object.assign(A, { tile, drop, look, reflect, casts, inFr, sift });
}
const EMPTY = new Map();
