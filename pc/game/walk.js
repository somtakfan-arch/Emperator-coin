// Пешеходы. Для каждой стороны улицы помним полосу, по которой можно идти: не по проезжей части, не сквозь дом, забор, остановку или памятник.
// На углу человек поворачивает по тротуару, через дорогу ждёт зелёный, встречных обходит справа, друзья идут рядом.
//
// createWalk(G, { walkRoad, green }) → { begin(ms), side(e, q), aim(p), place(p), step(p, dt, v), beside(p, dt), apart(list, dt) }
// Человек: x, z, dir, e (улица), s (место вдоль неё), fwd (по ходу улицы), rs (с какой стороны), lane (0 у дороги … 1 у стены).
const STEP = 4, OUT = 6.5, BODY = 0.42, TAU = Math.PI * 2;

export function createWalk(G, { walkRoad, green }) {
  let t0 = 0, quota = 1.5; // сколько миллисекунд за кадр можно тратить на разметку новых улиц
  const begin = (ms = 1.5) => { t0 = performance.now(); quota = ms; };

  // ───────── полоса тротуара ─────────
  const bad = [];
  function build(e, q) {
    const n = Math.max(2, Math.round(e.len / STEP) + 1), gap = e.len / (n - 1), lo = new Float32Array(n), hi = new Float32Array(n), ok = new Uint8Array(n), hard = new Uint8Array(n), foot = e.cl === 10, inB = new Uint8Array(n), half = e.w / 2;
    const a0 = foot ? -Math.max(0.5, half - 0.4) : half + 0.5, a1 = foot ? Math.max(0.5, half - 0.4) : half + OUT, m = (a0 + a1) / 2; let full = true;
    for (let k = 0; k < n; k++) {
      const p = G.along(e, gap * k), nx = -p.dz * q, nz = p.dx * q, t = G.tileAt(p.x + nx * m, p.z + nz * m);
      if (!t) { full = false; ok[k] = 1; lo[k] = foot ? a0 : a0 + 0.6; hi[k] = foot ? a1 : a0 + 2.2; continue; }
      // что мешает: стены, ограды, остановки, лавки; переводим в «вдоль — поперёк» и запоминаем занятые промежутки поперёк
      bad.length = 0; const U = STEP / 2 + 0.3;
      for (const s of G.segsNear(p.x + nx * m, p.z + nz * m, Math.hypot((a1 - a0) / 2, U) + 0.4)) {
        const ax = s[0] - p.x, az = s[1] - p.z, bx = s[2] - p.x, bz = s[3] - p.z, u0 = ax * p.dx + az * p.dz, u1 = bx * p.dx + bz * p.dz; let v0 = ax * nx + az * nz, v1 = bx * nx + bz * nz; if (Math.max(u0, u1) < -U || Math.min(u0, u1) > U) continue;
        const du = u1 - u0; if (Math.abs(du) > 1e-6) { const at = (u) => v0 + ((u - u0) / du) * (v1 - v0), a = at(Math.max(-U, Math.min(u0, u1))), b = at(Math.min(U, Math.max(u0, u1))); v0 = a; v1 = b; }
        bad.push(Math.min(v0, v1) - BODY, Math.max(v0, v1) + BODY);
      }
      let best = 0, b0 = 0, run = 0, s0 = 0; const end = () => { if (run > best && best < 3) { best = run; b0 = s0; } run = 0; };
      for (let d = a0; d <= a1 + 0.01 && best < 3; d += 0.5) {
        const x = p.x + nx * d, z = p.z + nz * d; let free = true; for (let i = 0; i < bad.length; i += 2) if (d > bad[i] && d < bad[i + 1]) { free = false; break; }
        if (free) { const tt = Math.floor(x / G.T) === t.i && Math.floor(z / G.T) === t.j ? t : G.tileAt(x, z) || t; if (tt.onRoad(x, z, 0.1) || G.wet(x, z) || G.shut?.(x, z) || G.pitAt?.(x, z, 0.25) || (!run && G.buildingAt(x, z))) free = false; }
        if (free) { if (!run) s0 = d; if (++run >= 8) end(); } else end();
      }
      if (G.shut?.(p.x + nx * m, p.z + nz * m)) hard[k] = 1; // каток, ёлка: напрямик не пройти
      if (e.cl >= 8 && G.buildingAt(p.x, p.z)) inB[k] = 1; // проход сквозь дом: арки у нас нет
      end(); if (best >= 2 || (foot && best)) { ok[k] = 1; lo[k] = b0; hi[k] = b0 + (best - 1) * 0.5; }
    }
    // полоса перескочила за стену или забор: дальний кусок не наш, держимся того, что ближе к дороге
    const mid = (k) => { const p = G.along(e, gap * k), v = (lo[k] + hi[k]) / 2; return [p.x - p.dz * q * v, p.z + p.dx * q * v, v]; };
    for (let k = 1, last = ok[0] ? 0 : -1; k < n; k++) {
      if (!ok[k]) continue;
      while (last >= 0 && k - last < 7 && (lo[k] > hi[last] + 0.4 || hi[k] < lo[last] - 0.4)) { const A = mid(last), B = mid(k); if (G.hit(A[0], A[1], B[0], B[1]) > 1) break; if (B[2] > A[2]) { ok[k] = 0; break; } ok[last] = 0; while (last >= 0 && !ok[last]) last--; }
      if (ok[k]) last = k;
    }
    // короткие разрывы — перекрёсток, арка, въезд во двор — проходим напрямик; длинные значат, что тротуара тут нет
    let i0 = 0, i1 = n - 1, miss = 0; while (i0 < n && !ok[i0]) i0++; while (i1 >= 0 && !ok[i1]) i1--;
    const was = ok.slice(); if (i0 > i1) return { ok: false, skip: e.len < 30 && !inB.includes(1), full, n, lo, hi, s0: 0, s1: e.len };
    for (let k = i0; k <= i1; k++) if (!ok[k]) { let j = k; while (!ok[j]) j++; const L = j - k; if ((L + 1) * gap > 24) miss += L; for (let c = k; c < j; c++) { const f = (c - k + 1) / (L + 1); lo[c] = lo[k - 1] * (1 - f) + lo[j] * f; hi[c] = hi[k - 1] * (1 - f) + hi[j] * f; } k = j; }
    for (let k = 0; k < i0; k++) { lo[k] = lo[i0]; hi[k] = hi[i0]; } for (let k = i1 + 1; k < n; k++) { lo[k] = lo[i1]; hi[k] = hi[i1]; }
    for (let k = 1; k < n; k++) if (inB[k] && inB[k - 1]) miss = n;
    // там, где идём напрямик, на пути может стоять угол дома: прижимаемся к дороге, а не выходит — с этой стороны прохода нет
    const clear = (k, v) => { for (let u = -1.6; u < 2; u += 1.6) { const p = G.along(e, Math.max(0, Math.min(e.len, gap * k + u))); if (G.buildingAt(p.x - p.dz * q * v, p.z + p.dx * q * v, 0)) return false; } return true; };
    for (let k = i0; k <= i1 && miss < n; k++) if (!was[k]) { if (clear(k, lo[k]) && clear(k, hi[k])) continue; let v = hi[k]; while (v >= -half && !clear(k, v)) v -= 0.5; if (v < -half) { miss = n; break; } hi[k] = v; if (lo[k] > v || !clear(k, lo[k])) lo[k] = v; }
    for (let k = i0 + 1; k <= i1 && miss < n; k++) if (lo[k] > hi[k - 1] + 0.4 || hi[k] < lo[k - 1] - 0.4) { const A = mid(k - 1), B = mid(k); if (G.hit(A[0], A[1], B[0], B[1]) <= 1) miss = n; }
    for (let k = i0; k <= i1; k++) if (hard[k] && !was[k]) miss = n;
    if (i0 * gap > 28) miss += i0; if ((n - 1 - i1) * gap > 28) miss += n - 1 - i1;
    return { ok: miss < n * 0.3, skip: false, full, n, lo, hi, s0: i0 * gap, s1: i1 * gap };
  }
  function side(e, q) {
    const K = q > 0 ? "wkR" : "wkL"; if (e[K]) return e[K]; if (performance.now() - t0 > quota) return null;
    const W = build(e, q); if (W.full) { e[K] = W; const V = e[q > 0 ? "wkL" : "wkR"]; if (V && !W.skip && !V.skip && !W.ok && !V.ok) e.noWalk = true; } return W;
  }
  const lerpAt = (A, W, e, s) => { const f = Math.max(0, Math.min(W.n - 1.001, (s / (e.len || 1)) * (W.n - 1))), i = Math.floor(f), k = f - i; return A[i] * (1 - k) + A[i + 1] * k; };
  // место на улице: где сейчас должен быть человек. add — на сколько метров вбок от своей полосы (для того, кто идёт рядом)
  const AIM = [0, 0, 0, 0], a = { x: 0, z: 0, dx: 0, dz: 0 };
  // то же, что G.along, но в один и тот же объект: сотни людей по два раза за кадр
  function on(e, s) {
    const L = e.lens, P = e.pts, n = L.length - 1; s = Math.max(0, Math.min(e.len, s)); let q = 1; while (q < n && L[q] < s) q++;
    const l = L[q] - L[q - 1] || 1, t = (s - L[q - 1]) / l, X = P[q * 2 - 2], Z = P[q * 2 - 1], dx = P[q * 2] - X, dz = P[q * 2 + 1] - Z; a.x = X + dx * t; a.z = Z + dz * t; a.dx = dx / l; a.dz = dz / l;
  }
  function aim(p, add = 0) {
    const e = p.e, sg = p.fwd ? 1 : -1, q = sg * p.rs, W = side(e, q), l = (p.lane ??= Math.random()); let off; on(e, p.s);
    if (W && !W.skip) { const lo = lerpAt(W.lo, W, e, p.s), hi = lerpAt(W.hi, W, e, p.s); off = lo + (hi - lo) * l; if (add) off += off + add <= hi + 0.3 ? add : -add; } else off = (e.cl === 10 ? (l - 0.5) * Math.min(5, e.w * 0.7) : e.w / 2 + 0.9 + l * 1.6) + add;
    AIM[0] = a.x - a.dz * off * q; AIM[1] = a.z + a.dx * off * q; AIM[2] = a.dx * sg; AIM[3] = a.dz * sg; return AIM; // один массив на всех: читают сразу
  }
  // навстречу друг другу расходятся по-русски, справа: у стены идут одни, у дороги другие
  const keepRight = (p) => { p.lane = p.e.cl === 10 ? 0.5 + Math.random() * 0.48 : p.rs > 0 ? 0.42 + Math.random() * 0.56 : Math.random() * 0.56; };
  // поставить на улицу; false — тротуара здесь нет
  function place(p) {
    const q = (p.fwd ? 1 : -1) * p.rs, W = side(p.e, q); if (W && (W.skip || !W.ok)) { const V = side(p.e, -q); if (!V || V.skip || !V.ok) return false; p.rs = -p.rs; }
    const w = side(p.e, (p.fwd ? 1 : -1) * p.rs); if (w) p.s = Math.max(w.s0, Math.min(w.s1, p.s)); if (p.lane == null) keepRight(p);
    const [x, z, hx, hz] = aim(p); p.x = x; p.z = z; p.dir = Math.atan2(-hx, -hz); p.cross = 0; return true;
  }

  // ───────── угол: следующая улица и её ближняя сторона ─────────
  const WALL = 200;
  const onRoad = (x, z) => { const t = G.tileAt(x, z); return !!t && t.onRoad(x, z, 0); };
  function corner(p) {
    const lane = p.lane, e0 = p.e, f0 = p.fwd, r0 = p.rs, s0 = p.s; let shut = false;
    for (let g = 0; g < 5; g++) {
      const e = p.e, n = p.fwd ? e.b : e.a, L = G.adj[n].filter((f) => f !== e && walkRoad(f) && !f.noWalk);
      if (!L.length) { p.fwd = !p.fwd; p.rs = -p.rs; keepRight(p); return; } // тупик: назад по той же стороне
      const a = G.along(e, p.fwd ? e.len : 0), hx = p.fwd ? a.dx : -a.dx, hz = p.fwd ? a.dz : -a.dz; let f = L[0], tot = 0;
      if (L.length > 1) { const w = L.map((o) => { const c = G.along(o, o.a === n ? 0 : o.len), k = o.a === n ? 1 : -1, v = Math.max(0.12, 1.2 + (hx * c.dx + hz * c.dz) * k); tot += v; return v; }); let r = Math.random() * tot; for (let k = 0; k < L.length; k++) if ((r -= w[k]) <= 0) { f = L[k]; break; } }
      p.e = f; p.fwd = f.a === n; p.lane = lane; const r1 = p.rs; let near = null, nd = 1e9;
      for (const rs of [p.rs, -p.rs]) { p.rs = rs; const W = side(f, (p.fwd ? 1 : -1) * rs); if (W && !W.skip && !W.ok) continue; p.s = W ? (p.fwd ? W.s0 : W.s1) : p.fwd ? 0 : f.len; const [x, z] = aim(p), d = Math.hypot(x - p.x, z - p.z) * (rs === r1 ? 1 : 1.15) + (G.hit(p.x, p.z, x, z) <= 1 ? WALL : 0); if (d < nd) { nd = d; near = [rs, p.s, W?.skip]; } }
      if (!near) { f.noWalk = true; p.e = e; p.fwd = e.b === n; p.rs = r1; continue; }
      shut = nd >= WALL; if (shut) { p.e = e0; p.fwd = f0; p.rs = r0; p.s = s0; continue; } // за углом стена: пробуем другую улицу
      p.rs = near[0]; p.s = near[1]; if (!near[2]) break;
    }
    if (shut) { p.fwd = !f0; p.rs = -r0; keepRight(p); return; } // свернуть некуда: назад по той же стороне
    keepRight(p); const [x, z] = aim(p), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); let wet = 0; for (let k = 1; k * 1.5 < d; k++) if (onRoad(p.x + (dx / d) * k * 1.5, p.z + (dz / d) * k * 1.5)) wet++;
    p.cross = wet > 1 ? 1 : 0; if (p.cross) { p.hx = dx / d; p.hz = dz / d; p.ask = 0; }
  }
  const turn = (p, want, k) => { let d = want - p.dir; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; p.dir += d * Math.min(1, k); };

  // ───────── шаг ─────────
  // true — человек идёт, false — ждёт зелёный
  function step(p, dt, v) {
    if (!p.e) return false;
    if (p.cross === 1) { // у края дороги: ждём, пока поток встанет
      turn(p, Math.atan2(-p.hx, -p.hz), dt * 5); if ((p.ask -= dt) > 0) return false; p.ask = 0.4 + Math.random() * 0.5; if (!green(p.x, p.z, p.hx, p.hz)) return false; p.cross = 2;
    }
    let [tx, tz, hx, hz] = aim(p), dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); if (p.cross === 2) v *= 1.25;
    if (d < 1.1) {
      p.cross = 0; const sg = p.fwd ? 1 : -1, W = side(p.e, sg * p.rs), a = W && !W.skip ? (sg > 0 ? W.s1 : W.s0) : sg > 0 ? p.e.len : 0; if (W && W.full && !W.ok && !W.skip) { const V = side(p.e, -sg * p.rs); if (V && V.ok) p.rs = -p.rs; else p.s = a; }
      p.s += sg * v * dt; if (sg > 0 ? p.s >= a : p.s <= a) { p.s = a; corner(p); }
      [tx, tz, hx, hz] = aim(p); dx = tx - p.x; dz = tz - p.z; d = Math.hypot(dx, dz); if (p.cross === 1) return false;
    }
    const st = Math.min(d, v * dt * 1.12); if (d > 1e-3) { p.x += (dx / d) * st; p.z += (dz / d) * st; }
    turn(p, d > 0.4 ? Math.atan2(-dx, -dz) : Math.atan2(-hx, -hz), dt * 7); return true;
  }
  // друг: держится сбоку от того, с кем идёт
  function beside(p, dt) {
    const l = p.lead, [tx, tz, hx, hz] = aim(l, 0.68), lag = (p.lag ??= Math.random() * 0.3 - 0.15), X = tx + hx * lag, Z = tz + hz * lag, dx = X - p.x, dz = Z - p.z, d = Math.hypot(dx, dz); if (d > 9) { p.x = X; p.z = Z; return; }
    if (l.cross === 1) { turn(p, l.dir, dt * 5); if (d < 1.2) return; }
    const st = Math.min(d, l.spd * dt * 1.35); if (d > 1e-3) { p.x += (dx / d) * st; p.z += (dz / d) * st; } turn(p, d > 0.5 ? Math.atan2(-dx, -dz) : Math.atan2(-hx, -hz), dt * 7);
  }

  // ───────── не толкаться ─────────
  // list: { p, mov } рядом с игроком. Идущие расходятся, стоящих обходят
  const H = new Map(), CELL = 1.6, cell = (x, z) => Math.floor(x / CELL) * 4099 + Math.floor(z / CELL);
  function apart(list, dt) {
    H.clear(); for (const o of list) { const k = cell(o.x, o.z), a = H.get(k); if (a) a.push(o); else H.set(k, [o]); }
    for (const p of list) {
      if (!p.mov) continue; const fx = -Math.sin(p.dir), fz = -Math.cos(p.dir); let px = 0, pz = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of H.get(cell(p.x + i * CELL, p.z + j * CELL)) || []) {
        if (o === p || o.lead === p || p.lead === o || (p.lead && p.lead === o.lead)) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 0.01;
        if (d < 0.64) { const k = (0.64 - d) * 4.2; px += (dx / d) * k; pz += (dz / d) * k; }
        else if (d < 1.6) { const ahead = -(dx * fx + dz * fz), lat = dx * -fz + dz * fx; if (ahead > 0.2 && Math.abs(lat) < 0.6) { const s = Math.abs(lat) > 0.12 ? Math.sign(lat) : 1, k = 0.75 * (1.6 - d); px += -fz * s * k; pz += fx * s * k; } } // впереди кто-то есть: забираем вправо или туда, куда уже отошли
      }
      const l = Math.hypot(px, pz); if (l > 1e-4) { const k = (Math.min(l, 1.3) / l) * dt; p.x += px * k; p.z += pz * k; }
    }
  }
  return { begin, side, aim, place, step, beside, apart, turn };
}
