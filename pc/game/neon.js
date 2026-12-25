// Неон и гирлянды: трубки рисуются на холсте, лампочки — точками. Днём всё погашено, к закату разгорается.
export function createNeon(THREE, TX) {
  const U = { uLit: { value: 0 }, uPx: { value: 700 }, uTime: TX.U.uTime };
  const bulbM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, toneMapped: false,
    vertexShader: `attribute vec4 aCol; attribute float aPh; varying vec3 vC; uniform float uLit; uniform float uPx; uniform float uTime;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float px = aCol.w * uPx / max(0.2, -mv.z), tw = aPh < 0.0 ? 1.0 : 0.72 + 0.28 * sin(uTime * 2.2 + aPh * 6.2831);
  gl_PointSize = clamp(px, 1.5, 48.0);
  float k = min(1.0, px / 1.5); vC = aCol.rgb * tw * mix(0.05, 3.4, uLit) * k * k * exp(mv.z * 0.004);
}`,
    fragmentShader: `varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vC * (1.0 - d * d * 0.85), 1.0); }`,
  });
  const COL = { warm: [1.25, 0.66, 0.2], cyan: [0.02, 0.5, 1], white: [1.5, 1.15, 0.75], pink: [1, 0.05, 0.3], red: [1, 0.035, 0.03], green: [0.08, 0.9, 0.2], blue: [0.04, 0.2, 1], violet: [0.42, 0.08, 1], orange: [1.1, 0.26, 0.02] };
  // набор лампочек; координаты — как у того, к чему он приделан
  function strings() {
    const p = [], c = [], ph = [], spans = [];
    const dot = (x, y, z, col, s = 0.055, f = Math.random()) => { p.push(x, y, z); c.push(col[0], col[1], col[2], s); ph.push(f); };
    return {
      dot,
      // провод между точками с провисом
      line(a, b, o = {}) { const i0 = ph.length, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / (o.step || 0.22))), col = COL[o.c || "warm"]; for (let i = 0; i <= n; i++) { const t = i / n; dot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * (o.sag || 0), a[2] + (b[2] - a[2]) * t, o.mix && i % 2 ? COL[o.mix] : col, o.s, o.still ? -1 : undefined); } spans.push({ a, b, i: i0, n: n + 1 }); },
      // бахрома: вниз свисают нитки разной длины
      fringe(a, b, o = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / (o.step || 0.24))), col = COL[o.c || "cyan"]; for (let i = 0; i <= n; i++) { const t = i / n, m = 1 + ((i * 7 + 3) % 5) + (i % 3 === 0 ? 2 : 0); for (let k = 0; k <= m; k++) dot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - k * (o.dy || 0.13), a[2] + (b[2] - a[2]) * t, col, o.s || 0.05); } },
      // обмотка столба
      wrap(x, z, y0, y1, r, o = {}) { const col = COL[o.c || "warm"], n = Math.round((y1 - y0) / (o.dy || 0.055)); for (let i = 0; i <= n; i++) { const a = i * 1.15; dot(x + Math.cos(a) * r, y0 + (y1 - y0) * (i / n), z + Math.sin(a) * r, col, o.s); } },
      get n() { return ph.length; },
      build() {
        if (!ph.length) return null;
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aCol", new THREE.Float32BufferAttribute(c, 4)); g.setAttribute("aPh", new THREE.Float32BufferAttribute(ph, 1)); g.computeBoundingSphere();
        const m = new THREE.Points(g, bulbM); m.renderOrder = 1001; m.userData.bulbs = true; m.userData.spans = spans; return m;
      },
    };
  }

  // ───────── вывеска из трубок ─────────
  const tubes = []; // материалы, которым крутим яркость
  const rgba = (c, a) => `rgba(${c.map((v) => Math.round(Math.min(1, Math.pow(v, 0.6)) * 255)).join(",")},${a})`;
  // draw(g, w, h, stroke): stroke(path, цвет, толщина) проводит трубку с ореолом
  function sign(w, h, draw, o = {}) {
    const PX = o.px || Math.min(150, 1024 / w), cv = document.createElement("canvas"); cv.width = Math.round(w * PX); cv.height = Math.round(h * PX);
    const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height); g.lineJoin = g.lineCap = "round";
    const tube = (run, col, lw = 5) => {
      const c = COL[col] || col;
      g.save(); g.shadowColor = rgba(c, 1); g.shadowBlur = lw * 5; g.strokeStyle = rgba(c, 0.55); g.lineWidth = lw * 1.3; run(g); g.restore();
      g.strokeStyle = rgba(c, 1); g.lineWidth = lw; run(g);
      g.strokeStyle = rgba(c.map((v) => v * 0.62 + 0.3), 0.85); g.lineWidth = lw * 0.3; run(g);
    };
    draw(g, cv.width, cv.height, tube);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: o.two ? THREE.DoubleSide : THREE.FrontSide, fog: false });
    m.userData = { k: o.k || 3.4, flick: o.flick || 0, ph: Math.random() * 10 }; tubes.push(m);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.renderOrder = 1001; return q;
  }
  const FONT = '"Russo One", "Arial Black", sans-serif';
  // слово трубками, с рамкой по желанию
  function word(text, w, h, col, o = {}) {
    return sign(w, h, (g, W, H, tube) => {
      const lines = Array.isArray(text) ? text : [text]; g.textAlign = "center"; g.textBaseline = "middle";
      const box = o.frame ? 0.16 : 0.06, lh = (H * (1 - box * 1.6)) / lines.length;
      lines.forEach((s, i) => { let fs = lh * (o.fs || 0.86); const f = (v) => `${o.it ? "italic " : ""}${v}px ${o.font || FONT}`; g.font = f(fs); const mw = W * (1 - box * 1.1); const tw = g.measureText(s).width; if (tw > mw) { fs *= mw / tw; g.font = f(fs); }
        const y = H * box * 0.8 + lh * (i + 0.53); if (o.fill) { g.fillStyle = rgba(COL[col], 0.25); g.fillText(s, W / 2, y); } tube((q) => q.strokeText(s, W / 2, y), (o.cols && o.cols[i]) || col, Math.max(2, fs * (o.lw || 0.055))); });
      if (o.frame) { const p = H * 0.07, lw = Math.max(2, H * 0.03); tube((q) => { q.beginPath(); q.roundRect(p, p, W - p * 2, H - p * 2, H * (o.round || 0.12)); q.stroke(); }, o.frame, lw); }
    }, o);
  }

  function update(lit, cam, h) {
    U.uLit.value = lit; U.uPx.value = h / (2 * Math.tan(cam.fov * Math.PI / 360));
    const t = TX.U.uTime.value;
    for (const m of tubes) { const d = m.userData; let k = 0.1 + lit * d.k * 0.62; if (d.flick && Math.sin(t * 1.7 + d.ph) > 0.93 && Math.sin(t * 43 + d.ph) > 0) k *= 0.25; m.color.setScalar(k); }
  }

  // ───────── гирлянды над улицей: между соседними фонарями ─────────
  function street(lamps, seed = 0) {
    const S = strings(), used = new Set(), kinds = [["warm"], ["warm"], ["white"], ["cyan"], ["warm", "red"]];
    for (let i = 0; i < lamps.length; i++) {
      if (used.has(i)) continue;
      const a = lamps[i]; let b = -1, bd = 26;
      for (let j = i + 1; j < lamps.length; j++) { if (used.has(j)) continue; const d = Math.hypot(lamps[j][0] - a[0], lamps[j][1] - a[1]); if (d > 8 && d < bd) { bd = d; b = j; } }
      const r = Math.abs(Math.sin(a[0] * 12.9898 + a[1] * 78.233 + seed) * 43758.5453) % 1;
      if (b < 0 || r > 0.45) continue;
      used.add(i); used.add(b); const q = kinds[Math.floor(r * 97) % kinds.length], y = 6.3;
      S.line([a[0], y, a[1]], [lamps[b][0], y, lamps[b][1]], { c: q[0], mix: q[1], sag: 0.9 + bd * 0.03, step: 0.55, s: 0.085 });
      if (S.n > 2600) break;
    }
    return S.build();
  }
  return { U, COL, strings, sign, word, update, street, bulbM, get lit() { return U.uLit.value; } };
}
