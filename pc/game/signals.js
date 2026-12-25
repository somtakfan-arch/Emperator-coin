// Рабочие светофоры. В карте только точки на оси улиц: находим дорогу, ставим столб справа у бордюра лицом к потоку, на широких улицах
// ещё и вылет над полосами. Цикл общий, поперечные улицы в противофазе. Машины потока спрашивают red() и на красный стоят.
//
// createSignals(THREE, G, U, MAT) → { tile(t) → [сетки для квартала], red(c), lights }
const CYCLE = 44, GREEN = 18, YELLOW = 20.5;

export function createSignals(THREE, G, U, MAT) {
  // ───────── столб и головы одной сеткой; aL: 0 корпус, 1 красный, 2 жёлтый, 3 зелёный, 4 столб ─────────
  function make(parts) {
    const P = [], N = [], L = [], I = []; for (const [g, l] of parts) { const q = g.index ? g : g.toNonIndexed(), b = P.length / 3; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) L.push(l); if (q.index) for (const i of q.index.array) I.push(i + b); else for (let i = 0; i < q.attributes.position.count; i++) I.push(i + b); }
    return { position: new THREE.Float32BufferAttribute(P, 3), normal: new THREE.Float32BufferAttribute(N, 3), aL: new THREE.Float32BufferAttribute(L, 1), index: I };
  }
  const cyl = (r, h, x, y, z, s = 10) => new THREE.CylinderGeometry(r, r, h, s, 1, true).translate(x, y, z), box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  function head(x, y, z) {
    const L = [[box(0.36, 1.06, 0.18, x, y, z), 0], [box(0.52, 1.24, 0.025, x, y, z - 0.03), 0]];
    [0.33, 0, -0.33].forEach((d, k) => { L.push([new THREE.CircleGeometry(0.115, 18).translate(x, y + d, z + 0.095), k + 1]); L.push([new THREE.CylinderGeometry(0.135, 0.125, 0.17, 12, 1, true, -Math.PI * 0.62, Math.PI * 1.24).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(x, y + d, z + 0.17), 0]); }); return L;
  }
  const low = make([[cyl(0.06, 3.5, 0, 1.75, 0), 4], [cyl(0.10, 0.5, 0, 0.25, 0), 4], ...head(0, 3.0, 0.17)]), arm = 4.9;
  const mast = make([[cyl(0.085, 6.1, 0, 3.05, 0), 4], [cyl(0.15, 0.7, 0, 0.35, 0), 4], [new THREE.CylinderGeometry(0.045, 0.07, arm, 8, 1, true).rotateZ(Math.PI / 2).translate(-arm / 2, 5.95, 0), 4], ...head(0, 3.0, 0.20), ...head(-arm + 0.3, 5.55, 0.12)]);
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide }); m.customProgramCacheKey = () => "signal2";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uNight: U.uNight });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aL; attribute float aPh; flat varying float vL; flat varying float vPh;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = aL; vPh = aPh;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nflat varying float vL; flat varying float vPh; uniform float uTime; uniform float uNight; vec3 sgE = vec3(0.0);").replace("#include <color_fragment>", `
{ float p = mod(uTime + vPh, ${CYCLE.toFixed(1)}), on = vL < 0.5 || vL > 3.5 ? 0.0 : vL < 1.5 ? step(${YELLOW.toFixed(1)}, p) : vL < 2.5 ? step(${GREEN.toFixed(1)}, p) * step(p, ${YELLOW.toFixed(1)}) + step(${(CYCLE - 1.5).toFixed(1)}, p) : step(p, ${GREEN.toFixed(1)}) * (p > ${(GREEN - 3).toFixed(1)} ? step(0.45, fract(p * 1.4)) : 1.0);
on *= step(vPh, 900.0); // сбитый не горит
vec3 c = vL < 1.5 ? vec3(1.0, 0.045, 0.02) : vL < 2.5 ? vec3(1.0, 0.42, 0.02) : vec3(0.03, 1.0, 0.36);
diffuseColor.rgb = vL < 0.5 ? vec3(0.018, 0.019, 0.021) : vL > 3.5 ? vec3(0.055, 0.058, 0.062) : c * 0.05 + 0.01; sgE = c * on * mix(5.0, 3.2, uNight); }`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += sgE;");
  };
  // ───────── где стоят ─────────
  const ctl = new Map(), H = 40, key = (x, z) => Math.floor(x / H) + "," + Math.floor(z / H), car = (e) => e.cl <= 6, done = new Set();
  function tile(t) {
    const out = [[], []], id = t.i + "," + t.j, fresh = !done.has(id); done.add(id);
    const seen = []; for (const [sx, sz] of t.sig) {
      let e = null, p = null; for (const q of G.edgesNear(sx, sz, 14, car)) { const r = G.project(q, sx, sz); if (r.d < 13 && (!p || r.d < p.d)) { p = r; e = q; } } if (!e) continue;
      const a = G.along(e, p.s), side = p.d > 2.2 ? Math.sign((sx - a.x) * -a.dz + (sz - a.z) * a.dx) : 0; // точка уже у бордюра: светофор только для этой стороны
      for (const s of e.oneway ? [1] : [1, -1]) {
        if (side && side !== s) continue; const ux = a.dx * s, uz = a.dz * s; if (seen.some((q) => Math.hypot(q[0] - a.x, q[1] - a.z) < 14 && q[2] * ux + q[3] * uz > 0.7)) continue; seen.push([a.x, a.z, ux, uz]);
        const g = Math.abs(ux) > Math.abs(uz) ? 0 : 1, cell = Math.abs(Math.sin(Math.round(a.x / 110) * 12.99 + Math.round(a.z / 110) * 78.23) * 4375.85) % 1, ph = cell * CYCLE + g * (CYCLE / 2), w = e.w / 2 + 0.75;
        out[e.w >= 13 ? 1 : 0].push([a.x - uz * w - ux * 0.6, a.z + ux * w - uz * 0.6, Math.atan2(-ux, -uz), ph]); if (fresh) { const k = key(a.x, a.z); let l = ctl.get(k); if (!l) ctl.set(k, (l = [])); l.push({ x: a.x, z: a.z, ux, uz, ph, w: e.w / 2 + 1.5 }); }
      }
    }
    const o = new THREE.Object3D(); return out.map((L, k) => {
      if (!L.length) return null; const S = k ? mast : low, g = new THREE.BufferGeometry(); g.setAttribute("position", S.position); g.setAttribute("normal", S.normal); g.setAttribute("aL", S.aL); g.setIndex(S.index); g.setAttribute("aPh", new THREE.InstancedBufferAttribute(new Float32Array(L.map((q) => q[3])), 1));
      const q = new THREE.InstancedMesh(g, m, L.length); L.forEach(([x, z, r], i) => { o.position.set(x, 0, z); o.rotation.set(0, r, 0); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); q.castShadow = q.receiveShadow = true; q.computeBoundingSphere(); q.userData.sig = L; q.userData.mast = k === 1; return q;
    }).filter(Boolean);
  }
  // красный ли впереди: машина смотрит туда же, куда едет эта сторона, и до линии от двух до четырнадцати метров
  function red(c) {
    const fx = -Math.sin(c.dir), fz = -Math.cos(c.dir), i = Math.floor(c.x / H), j = Math.floor(c.z / H), t = U.uTime.value;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const s of ctl.get(a + "," + b) || []) {
      const dx = s.x - c.x, dz = s.z - c.z, f = dx * fx + dz * fz; if (f < 2 || f > 14 || Math.abs(dx * fz - dz * fx) > s.w || fx * s.ux + fz * s.uz < 0.75) continue; const p = (t + s.ph) % CYCLE; if (p > GREEN + 0.8 && p < CYCLE - 1) return true;
    }
    return false;
  }
  // можно ли пешеходу через дорогу: ищем рядом светофор, который держит поток поперёк пути. Нет светофора — обычная зебра, можно
  function walk(x, z, hx, hz) {
    let best = null, bd = 26; const i = Math.floor(x / H), j = Math.floor(z / H); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const s of ctl.get(a + "," + b) || []) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd && Math.abs(s.ux * hx + s.uz * hz) < 0.6) { bd = d; best = s; } }
    if (!best) return true; const p = (U.uTime.value + best.ph) % CYCLE; return p > YELLOW + 1.2 && p < CYCLE - 6;
  }
  return { tile, red, walk, lights: ctl, material: m };
}
