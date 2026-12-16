// Интерьеры: своё жильё (5 уровней, у каждого свой дизайн) и гараж с твоими тачками.
// Комната строится как кукольный домик: передней стены нет, камера смотрит сверху-спереди.
// От первого лица передняя стена появляется.
//
// createInteriors(THREE, { envMap, buildCar, CAR_SPECS }) →
//   home(level, opts) / garage(rides, opts) → { scene, spawn, spots, boxes, size, update(t, night), dispose() }
// spots: { id, x, z, r, label } — места, где можно что-то сделать (сейф, шкаф, дверь…)

export function createInteriors(THREE, deps) {
  const V3 = THREE.Vector3;

  // ───────── текстуры, нарисованные на канвасе ─────────
  const texCache = new Map();
  function canvasTex(key, w, h, draw, rep = [1, 1]) {
    let t = texCache.get(key);
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 8;
    texCache.set(key, t);
    return t;
  }
  const rnd = (s) => { let x = s; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
  const TEX = {
    parquet: () => canvasTex("parquet", 512, 512, (g, w, h) => {
      const r = rnd(7);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) {
        const off = (y % 2) * 64;
        const l = 150 + r() * 40;
        g.fillStyle = `rgb(${l * 0.78 | 0},${l * 0.52 | 0},${l * 0.3 | 0})`;
        g.fillRect(x * 128 + off - 128, y * 32, 128, 32);
        g.fillRect(x * 128 + off, y * 32, 128, 32);
        g.strokeStyle = "rgba(40,22,10,0.5)"; g.lineWidth = 1.5;
        g.strokeRect(x * 128 + off, y * 32, 128, 32);
        for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(70,40,20,${0.08 + r() * 0.1})`; g.beginPath(); g.moveTo(x * 128 + off, y * 32 + 4 + r() * 24); g.lineTo(x * 128 + off + 128, y * 32 + 4 + r() * 24); g.stroke(); }
      }
    }),
    marble: () => canvasTex("marble", 512, 512, (g, w, h) => {
      g.fillStyle = "#ece8e2"; g.fillRect(0, 0, w, h);
      const r = rnd(3);
      for (let k = 0; k < 40; k++) {
        g.strokeStyle = `rgba(120,115,110,${0.05 + r() * 0.15})`; g.lineWidth = 0.5 + r() * 2;
        g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y);
        for (let s = 0; s < 8; s++) { x += (r() - 0.3) * 80; y += (r() - 0.5) * 60; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = "rgba(160,150,140,0.5)"; g.lineWidth = 2;
      g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }),
    concrete: () => canvasTex("concrete", 256, 256, (g, w, h) => {
      g.fillStyle = "#77736c"; g.fillRect(0, 0, w, h);
      const r = rnd(11);
      for (let k = 0; k < 3000; k++) { const l = 90 + r() * 60; g.fillStyle = `rgba(${l},${l - 3},${l - 8},0.25)`; g.fillRect(r() * w, r() * h, 2, 2); }
      for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(40,38,34,${0.05 + r() * 0.08})`; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 50, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
    }),
    linoleum: () => canvasTex("lino", 256, 256, (g, w, h) => {
      g.fillStyle = "#9b8466"; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#a08a6c" : "#8f795c"; g.fillRect(x * 32, y * 32, 32, 32); }
      g.strokeStyle = "rgba(60,45,30,0.3)"; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, h); g.moveTo(0, k * 32); g.lineTo(w, k * 32); g.stroke(); }
    }),
    tile: () => canvasTex("tile", 256, 256, (g, w, h) => {
      g.fillStyle = "#e8e6e0"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#b9b5ad"; g.lineWidth = 3;
      for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, h); g.moveTo(0, k * 64); g.lineTo(w, k * 64); g.stroke(); }
    }),
    wallpaper: (a, b) => canvasTex("wp" + a + b, 128, 256, (g, w, h) => {
      g.fillStyle = a; g.fillRect(0, 0, w, h);
      g.fillStyle = b;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.ellipse(x * 32 + (y % 2) * 16 + 8, y * 32 + 16, 4, 7, 0, 0, 7); g.fill(); }
      g.fillStyle = "rgba(0,0,0,0.04)"; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h);
    }),
    stripes: (a, b) => canvasTex("st" + a + b, 128, 64, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 14, h); }),
    plaster: (c) => canvasTex("pl" + c, 128, 128, (g, w, h) => {
      g.fillStyle = c; g.fillRect(0, 0, w, h);
      const r = rnd(5);
      for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.035})`; g.fillRect(r() * w, r() * h, 2, 2); g.fillStyle = `rgba(255,255,255,${r() * 0.04})`; g.fillRect(r() * w, r() * h, 2, 2); }
    }),
    brick: () => canvasTex("brick", 256, 256, (g, w, h) => {
      g.fillStyle = "#8a8078"; g.fillRect(0, 0, w, h);
      const r = rnd(9);
      for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) {
        const l = 0.8 + r() * 0.3;
        g.fillStyle = `rgb(${150 * l | 0},${70 * l | 0},${50 * l | 0})`;
        g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 16 + 2, 60, 12);
      }
    }),
    rug: (a, b, c) => canvasTex("rug" + a + b + c, 256, 256, (g, w, h) => {
      g.fillStyle = a; g.fillRect(0, 0, w, h);
      g.strokeStyle = b; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60);
      g.fillStyle = c;
      for (let k = 0; k < 4; k++) { g.save(); g.translate(w / 2, h / 2); g.rotate(k * Math.PI / 2); g.beginPath(); g.moveTo(0, -20); g.lineTo(40, -70); g.lineTo(0, -100); g.lineTo(-40, -70); g.closePath(); g.fill(); g.restore(); }
      g.beginPath(); g.arc(w / 2, h / 2, 22, 0, 7); g.fill();
    }),
    fabric: (c) => canvasTex("fb" + c, 64, 64, (g, w, h) => {
      g.fillStyle = c; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${y % 4 ? 0.06 : 0.02})`; g.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 2) { g.fillStyle = "rgba(255,255,255,0.03)"; g.fillRect(x, 0, 1, h); }
    }, [3, 3]),
    // вид из окна: небо, дома с окнами, днём и ночью разный (меняется яркостью и цветом)
    city: (seed, rich) => canvasTex("city" + seed + rich, 512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#8fb6e0"); gr.addColorStop(0.7, "#d8e6f0"); gr.addColorStop(1, "#e8e0d0");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = rnd(seed);
      for (let layer = 0; layer < 2; layer++) {
        let x = 0;
        while (x < w) {
          const bw = 30 + r() * 70, bh = (layer ? 60 : 110) + r() * (rich ? 140 : 80);
          const l = layer ? 150 + r() * 40 : 110 + r() * 50;
          g.fillStyle = `rgb(${l},${l * 0.97 | 0},${l * 0.92 | 0})`;
          g.fillRect(x, h - bh, bw, bh);
          g.fillStyle = "rgba(255,240,200,0.55)";
          for (let yy = h - bh + 8; yy < h - 8; yy += 12) for (let xx = x + 5; xx < x + bw - 6; xx += 10) if (r() < 0.35) g.fillRect(xx, yy, 5, 6);
          x += bw + 2;
        }
      }
      if (rich) { g.fillStyle = "#3d7a4a"; for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(r() * w, h - 10 - r() * 20, 20 + r() * 30, 0, 7); g.fill(); } }
    }),
  };

  // ───────── материалы ─────────
  const envMap = deps.envMap || null;
  const matCache = new Map();
  function M(key, make) { let m = matCache.get(key); if (!m) { m = make(); matCache.set(key, m); } return m; }
  const std = (key, o) => M(key, () => new THREE.MeshStandardMaterial({ envMap, envMapIntensity: 0.6, ...o }));
  const col = (c, r = 0.7, m = 0) => std("c" + c + r + m, { color: c, roughness: r, metalness: m });
  const glow = (c, k = 1) => M("g" + c + k, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k }));
  const fabric = (c) => std("f" + c, { map: TEX.fabric(c), roughness: 0.95 });

  // ───────── формы ─────────
  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    rbox: (() => {
      const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const c = new V3(Math.max(-0.42, Math.min(0.42, v.x)), Math.max(-0.42, Math.min(0.42, v.y)), Math.max(-0.42, Math.min(0.42, v.z)));
        const d = v.clone().sub(c); if (d.length() > 0) d.setLength(0.08);
        p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z);
      }
      g.computeVertexNormals();
      return g;
    })(),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
    cone: new THREE.CylinderGeometry(0.6, 1, 1, 20, 1, true),
    sph: new THREE.SphereGeometry(1, 20, 14),
    plane: new THREE.PlaneGeometry(1, 1),
    torus: new THREE.TorusGeometry(1, 0.06, 8, 32),
  };

  // ───────── сборка комнаты ─────────
  function Room(W, D, H) {
    const scene = new THREE.Scene();
    if (envMap) { scene.environment = envMap; }
    const root = new THREE.Group();
    scene.add(root);
    const boxes = []; // препятствия: [x0, z0, x1, z1]
    const spots = [];
    const frontWall = []; // скрывается, когда камера снаружи
    const lamps = []; // светящиеся материалы и источники для ночи
    const anim = []; // вращающиеся вентиляторы, мигающие экраны
    const mesh = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, parent = root) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    // препятствие по габаритам (поворот на 90° меняет оси)
    const block = (x, z, w, d, ry = 0) => {
      const q = Math.abs(Math.sin(ry)) > 0.5;
      const hw = (q ? d : w) / 2, hd = (q ? w : d) / 2;
      boxes.push([x - hw, z - hd, x + hw, z + hd]);
    };
    // группа мебели в точке с поворотом
    const at = (x, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); return g; };
    const part = (g, geo, mat, x, y, z, sx, sy, sz, ry = 0) => mesh(geo, mat, x, y, z, sx, sy, sz, ry, g);
    return { scene, root, boxes, spots, frontWall, lamps, anim, mesh, block, at, part, W, D, H };
  }

  // стены, пол, потолок, плинтус, окна
  function shell(R, o) {
    const { W, D, H, mesh } = R;
    const floorMat = std("floor" + (o.floorTex ? o.floorTex.uuid : "") + (o.floorRough ?? 0.5), { map: o.floorTex, roughness: o.floorRough ?? 0.5, metalness: 0, envMapIntensity: o.floorShine ?? 0.6 });
    if (o.floorTex) o.floorTex.repeat.set(W / (o.floorScale || 2), D / (o.floorScale || 2));
    mesh(G.box, floorMat, 0, -0.05, 0, W, 0.1, D);
    const wallMat = std("wall" + o.wallKey, { map: o.wallTex, color: o.wallColor || "#ffffff", roughness: 0.9 });
    if (o.wallTex) o.wallTex.repeat.set(W / (o.wallScale || 1.2), H / (o.wallScale || 1.2) / 2);
    // задняя и боковые стены; окна вырезаем, оставляя простенки
    const T = 0.15;
    const wall = (x, z, len, ry, wins = []) => {
      // wins: [{c, w, y0, y1}] вдоль стены
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; R.root.add(g);
      let cur = -len / 2;
      const segs = [...wins].sort((a, b) => a.c - b.c);
      for (const w of segs) {
        const a = w.c - w.w / 2, b = w.c + w.w / 2;
        if (a > cur) mesh(G.box, wallMat, (cur + a) / 2, H / 2, 0, a - cur, H, T, 0, g);
        mesh(G.box, wallMat, w.c, w.y0 / 2, 0, w.w, w.y0, T, 0, g);
        mesh(G.box, wallMat, w.c, (w.y1 + H) / 2, 0, w.w, H - w.y1, T, 0, g);
        // рама, стекло, вид
        const fr = col(o.frame || "#f2f0ea", 0.4);
        mesh(G.box, fr, w.c, w.y0, 0.05, w.w + 0.1, 0.08, T + 0.12, 0, g);
        mesh(G.box, fr, w.c, w.y1, 0, w.w + 0.1, 0.06, T + 0.02, 0, g);
        for (const s of [-1, 1]) mesh(G.box, fr, w.c + s * w.w / 2, (w.y0 + w.y1) / 2, 0, 0.06, w.y1 - w.y0, T + 0.02, 0, g);
        if (w.w > 1.4) mesh(G.box, fr, w.c, (w.y0 + w.y1) / 2, 0, 0.04, w.y1 - w.y0, 0.05, 0, g);
        const view = new THREE.MeshBasicMaterial({ map: TEX.city(o.seed || 1, !!o.rich), toneMapped: false });
        R.lamps.push({ view });
        const v = mesh(G.plane, view, w.c, (w.y0 + w.y1) / 2, -0.35, w.w * 1.6, (w.y1 - w.y0) * 1.4, 1, Math.PI, g);
        v.castShadow = false;
        const glass = std("glass", { color: "#cfe3f0", roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.18, envMapIntensity: 1.2 });
        const gl = mesh(G.box, glass, w.c, (w.y0 + w.y1) / 2, 0, w.w, w.y1 - w.y0, 0.02, 0, g);
        gl.castShadow = false;
        // шторы
        if (o.curtain) for (const s of [-1, 1]) mesh(G.box, fabric(o.curtain), w.c + s * (w.w / 2 + 0.2), H / 2 - 0.05, 0.18, 0.35, H - 0.2, 0.06, 0, g);
        cur = b;
      }
      if (cur < len / 2) mesh(G.box, wallMat, (cur + len / 2) / 2, H / 2, 0, len / 2 - cur, H, T, 0, g);
      // плинтус
      mesh(G.box, col(o.skirting || "#f4f2ec", 0.5), 0, 0.05, 0.09, len, 0.1, 0.03, 0, g);
      return g;
    };
    wall(0, -D / 2, W, 0, o.backWins || []);
    wall(-W / 2, 0, D, Math.PI / 2, o.leftWins || []);
    wall(W / 2, 0, D, -Math.PI / 2, o.rightWins || []);
    const fw = wall(0, D / 2, W, Math.PI, []);
    R.frontWall.push(fw);
    // потолок: виден только от первого лица
    const ceil = mesh(G.box, col(o.ceil || "#f4f2ee", 0.95), 0, H + 0.05, 0, W, 0.1, D);
    ceil.castShadow = false;
    R.frontWall.push(ceil);
    R.boxes.push([-W / 2 - 1, -D / 2 - 1, W / 2 + 1, -D / 2 + 0.25], [-W / 2 - 1, D / 2 - 0.25, W / 2 + 1, D / 2 + 1], [-W / 2 - 1, -D / 2, -W / 2 + 0.25, D / 2], [W / 2 - 0.25, -D / 2, W / 2 + 1, D / 2]);
  }

  // ───────── свет ─────────
  function lights(R, o) {
    const hemi = new THREE.HemisphereLight(o.sky || "#fff6ea", o.ground || "#6a5a4a", o.hemi ?? 0.9);
    R.scene.add(hemi);
    // «солнце» из окна: даёт тени от мебели
    const sun = new THREE.DirectionalLight(o.sunColor || "#fff0d8", o.sun ?? 1.6);
    sun.position.set(-R.W * 0.3, R.H * 2.2, -R.D * 1.2);
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = Math.max(R.W, R.D) * 0.7;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 60 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    R.scene.add(sun, sun.target);
    R.sunLight = sun; R.hemi = hemi;
    R.points = [];
    for (const [x, y, z, c, k, d] of o.points || []) {
      const p = new THREE.PointLight(c, k, d || 8, 1.6);
      p.position.set(x, y, z);
      R.scene.add(p);
      R.points.push(p);
    }
  }

  // ───────── мебель ─────────
  // все функции: R, x, z, поворот, параметры; ставят препятствия
  const F = {
    sofa(R, x, z, ry, c = "#5a6b7a", len = 2.2, L = false) {
      const g = R.at(x, z, ry), m = fabric(c), leg = col("#2a2522", 0.5);
      R.part(g, G.rbox, m, 0, 0.25, 0, len, 0.3, 0.95);
      R.part(g, G.rbox, m, 0, 0.6, 0.38, len, 0.6, 0.22);
      for (const s of [-1, 1]) R.part(g, G.rbox, m, s * (len / 2 - 0.1), 0.42, 0, 0.22, 0.5, 0.95);
      const n = Math.max(2, Math.round(len / 0.75));
      for (let k = 0; k < n; k++) {
        const cx = -len / 2 + 0.2 + (k + 0.5) * ((len - 0.4) / n);
        R.part(g, G.rbox, m, cx, 0.46, -0.04, (len - 0.4) / n - 0.03, 0.16, 0.72);
        R.part(g, G.rbox, m, cx, 0.72, 0.24, (len - 0.4) / n - 0.06, 0.42, 0.14);
      }
      R.part(g, G.rbox, fabric("#e8d8b8"), -len / 2 + 0.45, 0.7, 0.12, 0.38, 0.34, 0.12, 0.3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) R.part(g, G.cyl, leg, sx * (len / 2 - 0.1), 0.05, sz * 0.38, 0.03, 0.1, 0.03);
      R.block(x, z, len, 0.95, ry);
      if (L) {
        const g2 = R.at(x, z, ry);
        R.part(g2, G.rbox, m, -len / 2 + 0.48, 0.25, -0.95, 0.95, 0.3, 1.1);
        R.part(g2, G.rbox, m, -len / 2 + 0.48, 0.46, -0.95, 0.85, 0.16, 1.0);
        const q = Math.abs(Math.sin(ry)) > 0.5;
        R.block(x + (q ? -0.95 * Math.sin(ry) : -len / 2 + 0.48) * 1, z + (q ? 0 : -0.95), 0.95, 1.1, ry);
      }
    },
    armchair(R, x, z, ry, c = "#8a5a3a") {
      const g = R.at(x, z, ry), m = std("leather" + c, { color: c, roughness: 0.45, envMapIntensity: 0.8 });
      R.part(g, G.rbox, m, 0, 0.25, 0, 0.85, 0.3, 0.85);
      R.part(g, G.rbox, m, 0, 0.62, 0.34, 0.85, 0.65, 0.2);
      for (const s of [-1, 1]) R.part(g, G.rbox, m, s * 0.36, 0.45, 0, 0.16, 0.4, 0.85);
      R.part(g, G.rbox, m, 0, 0.45, -0.02, 0.56, 0.14, 0.66);
      R.block(x, z, 0.85, 0.85, ry);
    },
    table(R, x, z, ry, w = 1.2, d = 0.7, h = 0.45, top = "#6b4a32", legs = "#2a2522", glass = false) {
      const g = R.at(x, z, ry);
      const tm = glass ? std("tglass", { color: "#b8d0d8", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45, envMapIntensity: 1.4 }) : std("wood" + top, { color: top, roughness: 0.4, envMapIntensity: 0.7 });
      R.part(g, G.rbox, tm, 0, h, 0, w, 0.05, d);
      const lm = col(legs, 0.35, 0.4);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) R.part(g, G.cyl, lm, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08), 0.025, h, 0.025);
      R.block(x, z, w, d, ry);
      return g;
    },
    chair(R, x, z, ry, c = "#3a2a20") {
      const g = R.at(x, z, ry), m = std("wood" + c, { color: c, roughness: 0.45 });
      R.part(g, G.box, m, 0, 0.45, 0, 0.44, 0.04, 0.42);
      R.part(g, G.box, m, 0, 0.75, 0.19, 0.44, 0.55, 0.04);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) R.part(g, G.box, m, sx * 0.19, 0.22, sz * 0.18, 0.04, 0.45, 0.04);
    },
    bed(R, x, z, ry, w = 1.6, c = "#e8e4dc", frame = "#5a4030", blanket = "#3a5a7a") {
      const g = R.at(x, z, ry), fm = std("wood" + frame, { color: frame, roughness: 0.5 });
      R.part(g, G.box, fm, 0, 0.18, 0, w + 0.1, 0.3, 2.1);
      R.part(g, G.rbox, fm, 0, 0.6, -1.03, w + 0.14, 1.0, 0.1);
      R.part(g, G.rbox, fabric(c), 0, 0.42, 0.02, w, 0.22, 2.0);
      R.part(g, G.rbox, fabric(blanket), 0, 0.5, 0.35, w + 0.04, 0.1, 1.35);
      R.part(g, G.rbox, fabric(blanket), 0, 0.3, 1.0, w + 0.06, 0.32, 0.06);
      const pil = fabric("#f4f2ec");
      if (w > 1.2) for (const s of [-1, 1]) R.part(g, G.rbox, pil, s * w * 0.25, 0.6, -0.78, w * 0.42, 0.14, 0.38);
      else R.part(g, G.rbox, pil, 0, 0.6, -0.78, w * 0.7, 0.14, 0.38);
      R.block(x, z, w + 0.1, 2.15, ry);
    },
    mattress(R, x, z, ry) {
      const g = R.at(x, z, ry);
      R.part(g, G.rbox, fabric("#b8b0a0"), 0, 0.1, 0, 0.95, 0.2, 1.95);
      R.part(g, G.rbox, fabric("#6a7a5a"), 0.05, 0.22, 0.3, 1.0, 0.06, 1.2, 0.08);
      R.part(g, G.rbox, fabric("#d8d4c8"), 0, 0.25, -0.75, 0.6, 0.12, 0.32);
      R.block(x, z, 0.95, 1.95, ry);
    },
    tv(R, x, z, ry, size = 1.4, stand = true, old = false) {
      const g = R.at(x, z, ry);
      if (old) {
        R.part(g, G.rbox, col("#2a2a2c", 0.6), 0, 0.85, 0, 0.62, 0.5, 0.5);
        const scr = R.part(g, G.box, glow("#8ab0d0", 0.8), 0, 0.86, -0.26, 0.46, 0.34, 0.02);
        R.anim.push({ kind: "tv", m: scr.material });
        if (stand) { R.part(g, G.box, col("#5a4030"), 0, 0.3, 0, 0.8, 0.6, 0.5); R.block(x, z, 0.8, 0.5, ry); }
        return;
      }
      if (stand) {
        R.part(g, G.rbox, std("wood#2a2522", { color: "#2a2522", roughness: 0.35, envMapIntensity: 0.9 }), 0, 0.25, 0, size * 1.4, 0.5, 0.45);
        R.block(x, z, size * 1.4, 0.45, ry);
      }
      const y = stand ? 0.5 + size * 0.32 : 1.4;
      R.part(g, G.box, col("#0a0a0c", 0.2, 0.5), 0, y, stand ? 0.05 : 0.04, size, size * 0.58, 0.04);
      const scr = R.part(g, G.box, glow("#3a6aa0", 0.9), 0, y, stand ? 0.028 : 0.018, size * 0.96, size * 0.54, 0.01);
      R.anim.push({ kind: "tv", m: scr.material });
    },
    kitchen(R, x, z, ry, len = 3, c = "#f2f0ea", top = "#2a2a2c") {
      const g = R.at(x, z, ry), cm = std("kit" + c, { color: c, roughness: 0.35, envMapIntensity: 0.8 }), tm = std("ktop" + top, { color: top, roughness: 0.15, envMapIntensity: 1.2 });
      R.part(g, G.box, cm, 0, 0.42, 0, len, 0.84, 0.6);
      R.part(g, G.box, tm, 0, 0.87, -0.02, len + 0.04, 0.05, 0.66);
      R.part(g, G.box, cm, 0, 1.9, 0.12, len, 0.7, 0.36);
      const n = Math.round(len / 0.6);
      const hm = col("#c9cdd2", 0.2, 1);
      for (let k = 0; k < n; k++) {
        const cx = -len / 2 + (k + 0.5) * (len / n);
        R.part(g, G.box, col("#d8d6d0", 0.6), cx + len / n / 2, 0.42, -0.302, 0.006, 0.8, 0.01);
        R.part(g, G.box, hm, cx, 0.75, -0.315, 0.3, 0.02, 0.02);
        R.part(g, G.box, hm, cx, 1.6, -0.065, 0.02, 0.15, 0.02);
      }
      // плита и мойка
      R.part(g, G.box, col("#111", 0.1), -len * 0.22, 0.9, -0.02, 0.6, 0.012, 0.5);
      for (const s of [-1, 1]) for (const t of [-1, 1]) R.part(g, G.torus, col("#5a2020", 0.3), -len * 0.22 + s * 0.14, 0.91, t * 0.11, 0.08, 0.08, 0.08, 0).rotation.x = Math.PI / 2;
      R.part(g, G.box, col("#c9cdd2", 0.2, 1), len * 0.25, 0.88, 0, 0.55, 0.03, 0.42);
      R.part(g, G.cyl, col("#c9cdd2", 0.2, 1), len * 0.25, 1.05, 0.2, 0.02, 0.35, 0.02);
      // подсветка под шкафами
      R.part(g, G.box, glow("#fff2d0", 1.2), 0, 1.53, -0.02, len - 0.1, 0.015, 0.04);
      R.block(x, z, len, 0.66, ry);
    },
    fridge(R, x, z, ry, steel = true) {
      const g = R.at(x, z, ry), m = steel ? col("#c9cdd2", 0.25, 0.9) : col("#f2f0ea", 0.35);
      R.part(g, G.rbox, m, 0, 0.95, 0, 0.75, 1.9, 0.7);
      R.part(g, G.box, col("#9aa0a8", 0.3, 1), -0.3, 1.05, -0.36, 0.03, 0.6, 0.03);
      R.part(g, G.box, col("#555", 0.6), 0, 1.25, -0.352, 0.74, 0.01, 0.01);
      R.block(x, z, 0.75, 0.7, ry);
    },
    wardrobe(R, x, z, ry, w = 1.6, c = "#e8e0d0", mirror = true) {
      const g = R.at(x, z, ry), m = std("wd" + c, { color: c, roughness: 0.45 });
      R.part(g, G.box, m, 0, 1.1, 0, w, 2.2, 0.6);
      R.part(g, G.box, col("#8a8070"), 0, 1.1, -0.302, 0.01, 2.1, 0.01);
      if (mirror) R.part(g, G.box, std("mirror", { color: "#dfe8ee", roughness: 0.02, metalness: 1, envMapIntensity: 1.5 }), -w / 4, 1.2, -0.305, w / 2 - 0.12, 1.7, 0.01);
      for (const s of [-1, 1]) R.part(g, G.box, col("#c9a227", 0.3, 1), s * 0.06, 1.1, -0.32, 0.02, 0.3, 0.02);
      R.block(x, z, w, 0.6, ry);
    },
    desk(R, x, z, ry, laptop = true, c = "#efe8dc") {
      F.table(R, x, z, ry, 1.3, 0.65, 0.74, c, "#2a2a2c");
      const g = R.at(x, z, ry);
      if (laptop) {
        R.part(g, G.box, col("#9aa0a8", 0.3, 0.8), 0, 0.775, 0.05, 0.36, 0.015, 0.25);
        const s = R.part(g, G.box, col("#9aa0a8", 0.3, 0.8), 0, 0.89, 0.18, 0.36, 0.24, 0.012);
        s.rotation.x = -0.25;
        const scr = R.part(g, G.box, glow("#5aa0e0", 1.1), 0, 0.89, 0.172, 0.33, 0.2, 0.004);
        scr.rotation.x = -0.25;
        R.anim.push({ kind: "tv", m: scr.material });
      }
      R.part(g, G.cyl, col("#2a2a2c", 0.4, 0.5), -0.5, 0.95, 0.15, 0.02, 0.4, 0.02);
      R.part(g, G.cone, glow("#fff1d0", 0.6), -0.5, 1.15, 0.1, 0.1, 0.14, 0.1);
      F.chair(R, x + Math.sin(ry) * -0.55, z + Math.cos(ry) * -0.55, ry + Math.PI, "#2a2a2c");
    },
    safe(R, x, z, ry, big = false) {
      const g = R.at(x, z, ry), s = big ? 1.5 : 1;
      const m = col(big ? "#2a2c30" : "#4a4a4c", 0.35, 0.8);
      R.part(g, G.rbox, m, 0, 0.42 * s, 0, 0.62 * s, 0.84 * s, 0.6 * s);
      R.part(g, G.cyl, col("#c9a227", 0.25, 1), 0.08 * s, 0.5 * s, -0.31 * s, 0.07 * s, 0.03, 0.07 * s).rotation.x = Math.PI / 2;
      R.part(g, G.box, col("#c9cdd2", 0.2, 1), -0.16 * s, 0.42 * s, -0.31 * s, 0.03, 0.22 * s, 0.03);
      R.part(g, G.box, glow("#2aff6a", 1.4), 0.18 * s, 0.72 * s, -0.305 * s, 0.05, 0.02, 0.01);
      R.block(x, z, 0.62 * s, 0.6 * s, ry);
    },
    plant(R, x, z, s = 1) {
      const g = R.at(x, z, 0), leaf = col("#2f6a3a", 0.7);
      R.part(g, G.cyl, col("#e8e2d6", 0.5), 0, 0.22 * s, 0, 0.18 * s, 0.44 * s, 0.18 * s);
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4, h = 0.6 + (k % 3) * 0.25;
        const l = R.part(g, G.sph, leaf, Math.cos(a) * 0.15 * s, (0.45 + h * 0.6) * s, Math.sin(a) * 0.15 * s, 0.08 * s, 0.34 * s, 0.05 * s);
        l.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6);
      }
      R.block(x, z, 0.4 * s, 0.4 * s);
    },
    rug(R, x, z, w, d, a, b, c, ry = 0) {
      const m = std("rug" + a + b + c, { map: TEX.rug(a, b, c), roughness: 1 });
      const r = R.mesh(G.box, m, x, 0.006, z, w, 0.012, d, ry);
      r.castShadow = false;
    },
    lamp(R, x, z, c = "#fff0d0") {
      const g = R.at(x, z);
      R.part(g, G.cyl, col("#2a2a2c", 0.3, 0.8), 0, 0.02, 0, 0.18, 0.04, 0.18);
      R.part(g, G.cyl, col("#2a2a2c", 0.3, 0.8), 0, 0.8, 0, 0.015, 1.6, 0.015);
      const sh = R.part(g, G.cone, glow(c, 0.9), 0, 1.6, 0, 0.22, 0.3, 0.22);
      R.lamps.push({ glow: sh.material });
      R.block(x, z, 0.36, 0.36);
    },
    bulb(R, x, y, z) {
      R.mesh(G.cyl, col("#111", 0.5), x, y + 0.25, z, 0.005, 0.5, 0.005);
      const b = R.mesh(G.sph, glow("#fff2c8", 2.2), x, y, z, 0.06, 0.08, 0.06);
      b.castShadow = false;
    },
    chandelier(R, x, y, z) {
      R.mesh(G.cyl, col("#c9a227", 0.25, 1), x, y + 0.5, z, 0.02, 1, 0.02);
      R.mesh(G.torus, col("#c9a227", 0.25, 1), x, y, z, 0.6, 0.6, 0.6).rotation.x = Math.PI / 2;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const b = R.mesh(G.sph, glow("#fff2d0", 2), x + Math.cos(a) * 0.6, y + 0.08, z + Math.sin(a) * 0.6, 0.05, 0.07, 0.05);
        b.castShadow = false;
        const cr = R.mesh(G.sph, std("crystal", { color: "#ffffff", roughness: 0, metalness: 0.2, transparent: true, opacity: 0.55, envMapIntensity: 2 }), x + Math.cos(a) * 0.45, y - 0.25, z + Math.sin(a) * 0.45, 0.03, 0.12, 0.03);
        cr.castShadow = false;
      }
    },
    shelf(R, x, z, ry, w = 1.6, h = 2) {
      const g = R.at(x, z, ry), m = std("wood#6b4a32", { color: "#6b4a32", roughness: 0.5 });
      for (const s of [-1, 1]) R.part(g, G.box, m, s * w / 2, h / 2, 0, 0.04, h, 0.35);
      const r = rnd(Math.round(x * 100 + z * 7) + 99);
      for (let k = 0; k < 5; k++) {
        const y = 0.1 + k * (h - 0.1) / 4.2;
        R.part(g, G.box, m, 0, y, 0, w, 0.03, 0.35);
        if (k === 4) continue;
        let cx = -w / 2 + 0.06;
        while (cx < w / 2 - 0.1) {
          const bw = 0.03 + r() * 0.04, bh = 0.22 + r() * 0.12;
          R.part(g, G.box, col(["#8a2d2d", "#2a5fb0", "#2f6a3a", "#c9a227", "#e8e0d0", "#3a3355"][Math.floor(r() * 6)], 0.8), cx + bw / 2, y + bh / 2 + 0.015, 0.02, bw, bh, 0.24);
          cx += bw + 0.005;
          if (r() < 0.08) cx += 0.15;
        }
      }
      R.block(x, z, w, 0.35, ry);
    },
    fireplace(R, x, z, ry) {
      const g = R.at(x, z, ry), st = std("stone", { map: TEX.brick(), roughness: 0.9 });
      R.part(g, G.box, st, 0, 0.7, 0, 1.8, 1.4, 0.5);
      R.part(g, G.box, col("#111", 0.9), 0, 0.45, -0.2, 1.0, 0.7, 0.2);
      R.part(g, G.box, std("wood#3a2a20", { color: "#3a2a20" }), 0, 1.45, -0.05, 2.0, 0.1, 0.62);
      const fire = R.part(g, G.sph, glow("#ff7a20", 2.5), 0, 0.3, -0.18, 0.3, 0.18, 0.1);
      fire.castShadow = false;
      R.anim.push({ kind: "fire", m: fire });
      const p = new THREE.PointLight("#ff8a3a", 4, 6, 1.6);
      p.position.set(0, 0.5, -0.7); g.add(p);
      R.anim.push({ kind: "fireLight", l: p });
      R.block(x, z, 1.8, 0.5, ry);
    },
    piano(R, x, z, ry) {
      const g = R.at(x, z, ry), m = std("piano", { color: "#0b0b0c", roughness: 0.08, envMapIntensity: 1.4 });
      R.part(g, G.rbox, m, 0, 0.9, 0, 1.5, 0.35, 1.9);
      R.part(g, G.box, m, 0, 1.3, 0.2, 1.5, 0.5, 0.03).rotation.x = -0.6;
      R.part(g, G.box, col("#f4f2ec", 0.3), 0, 0.92, -0.98, 1.3, 0.04, 0.14);
      for (let k = 0; k < 20; k++) R.part(g, G.box, col("#111", 0.3), -0.6 + k * 0.064, 0.95, -0.95, 0.03, 0.02, 0.08);
      for (const p of [[-0.6, -0.8], [0.6, -0.8], [0, 0.8]]) R.part(g, G.cyl, m, p[0], 0.37, p[1], 0.05, 0.74, 0.05);
      R.block(x, z, 1.5, 1.9, ry);
    },
    poolTable(R, x, z, ry) {
      const g = R.at(x, z, ry);
      R.part(g, G.box, std("wood#4a2a1a", { color: "#4a2a1a", roughness: 0.35 }), 0, 0.72, 0, 1.4, 0.12, 2.6);
      R.part(g, G.box, std("felt", { color: "#1f6a3a", roughness: 1 }), 0, 0.79, 0, 1.24, 0.02, 2.44);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) R.part(g, G.box, col("#2a1a10"), sx * 0.58, 0.35, sz * 1.15, 0.14, 0.7, 0.14);
      const balls = ["#f2c230", "#2a5fb0", "#c8352e", "#6a3aa0", "#ff7a2f", "#2f8f4a", "#6b1f2a", "#111", "#f4f2ec"];
      balls.forEach((c2, k) => R.part(g, G.sph, col(c2, 0.15), -0.2 + (k % 3) * 0.06, 0.83, -0.5 + Math.floor(k / 3) * 0.055, 0.028, 0.028, 0.028));
      R.block(x, z, 1.4, 2.6, ry);
    },
    bar(R, x, z, ry, len = 3) {
      const g = R.at(x, z, ry);
      R.part(g, G.box, std("barwood", { color: "#2a1a12", roughness: 0.3, envMapIntensity: 0.9 }), 0, 0.55, 0, len, 1.1, 0.6);
      R.part(g, G.box, std("barTop", { map: TEX.marble(), roughness: 0.1, envMapIntensity: 1.1 }), 0, 1.12, 0, len + 0.1, 0.05, 0.7);
      R.part(g, G.box, glow("#ffb84a", 1.2), 0, 0.08, -0.31, len - 0.1, 0.02, 0.02);
      // бутылки на полке за стойкой
      const r = rnd(5);
      for (let k = 0; k < 18; k++) R.part(g, G.cyl, std("bottle" + (k % 5), { color: ["#2f6a3a", "#6b1f2a", "#c9a227", "#e8e2d6", "#3a2a20"][k % 5], roughness: 0.05, transparent: true, opacity: 0.85, envMapIntensity: 1.5 }), -len / 2 + 0.2 + k * (len - 0.4) / 17, 1.27, 0.15, 0.035, 0.24 + r() * 0.1, 0.035);
      for (let k = 0; k < 3; k++) { const st = R.at(x + Math.cos(ry) * (-len / 3 + k * len / 3) - Math.sin(ry) * 0.6, z - Math.sin(ry) * (-len / 3 + k * len / 3) - Math.cos(ry) * 0.6); R.part(st, G.cyl, col("#c9cdd2", 0.2, 1), 0, 0.4, 0, 0.03, 0.8, 0.03); R.part(st, G.cyl, std("leather#1b1b1f", { color: "#1b1b1f", roughness: 0.4 }), 0, 0.82, 0, 0.2, 0.08, 0.2); }
      R.block(x, z, len, 0.7, ry);
    },
    aquarium(R, x, z, ry) {
      const g = R.at(x, z, ry);
      R.part(g, G.box, col("#1b1b1f", 0.4), 0, 0.45, 0, 2, 0.9, 0.5);
      const w = R.part(g, G.box, M("aqua", () => new THREE.MeshStandardMaterial({ color: "#2a8ab0", emissive: "#1a5a8a", emissiveIntensity: 0.8, transparent: true, opacity: 0.7 })), 0, 1.25, 0, 1.9, 0.7, 0.42);
      w.castShadow = false;
      for (let k = 0; k < 6; k++) { const f = R.part(g, G.sph, glow(["#ff7a2f", "#f2c230", "#e8609a"][k % 3], 0.6), -0.7 + k * 0.28, 1.1 + (k % 2) * 0.2, 0, 0.05, 0.03, 0.015); R.anim.push({ kind: "fish", m: f, k }); }
      R.block(x, z, 2, 0.5, ry);
    },
    boxes(R, x, z, n = 4) {
      const r = rnd(Math.round(x * 31 + z * 17) + 5);
      for (let k = 0; k < n; k++) {
        const s = 0.35 + r() * 0.3;
        R.mesh(G.box, col("#a07850", 0.9), x + (r() - 0.5) * 0.8, s / 2 + (k > 2 ? 0.5 : 0), z + (r() - 0.5) * 0.6, s, s, s, r());
      }
      R.block(x, z, 1.1, 0.9);
    },
    pipes(R, W, D, H) {
      const m = col("#5a5550", 0.5, 0.6);
      for (const [z, y, r] of [[-D / 2 + 0.3, H - 0.3, 0.08], [-D / 2 + 0.5, H - 0.5, 0.05]]) R.mesh(G.cyl, m, 0, y, z, r, W, r).rotation.z = Math.PI / 2;
    },
    poster(R, x, y, z, ry, c1, c2, txt) {
      const t = canvasTex("poster" + txt, 128, 180, (g, w, h) => {
        g.fillStyle = c1; g.fillRect(0, 0, w, h);
        g.fillStyle = c2; g.beginPath(); g.arc(w / 2, h * 0.42, 38, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.font = "bold 22px sans-serif"; g.textAlign = "center"; g.fillText(txt, w / 2, h - 22);
      });
      const p = R.mesh(G.box, std("poster" + txt, { map: t, roughness: 0.6 }), x, y, z, 0.6, 0.84, 0.01, ry);
      p.castShadow = false;
    },
    painting(R, x, y, z, ry, seed) {
      const t = canvasTex("art" + seed, 256, 180, (g, w, h) => {
        const r = rnd(seed);
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `hsl(${r() * 360},50%,70%)`); gr.addColorStop(1, `hsl(${r() * 360},40%,35%)`);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 7; k++) { g.fillStyle = `hsla(${r() * 360},60%,${30 + r() * 40}%,0.7)`; g.beginPath(); g.arc(r() * w, r() * h, 10 + r() * 50, 0, 7); g.fill(); }
      });
      R.mesh(G.box, col("#c9a227", 0.3, 1), x, y, z, 1.24, 0.92, 0.04, ry);
      R.mesh(G.box, std("art" + seed, { map: t, roughness: 0.7 }), x + Math.sin(ry) * 0.025, y, z + Math.cos(ry) * 0.025, 1.1, 0.78, 0.01, ry).castShadow = false;
    },
    door(R, x, z, ry, label, c = "#6b4a32") {
      const g = R.at(x, z, ry);
      if (Math.abs(z - R.D / 2) < 0.3) R.frontWall.push(g); // дверь в передней стене прячется вместе со стеной
      R.part(g, G.box, std("door" + c, { color: c, roughness: 0.4 }), 0, 1.05, 0.02, 0.95, 2.1, 0.06);
      R.part(g, G.box, col("#c9a227", 0.25, 1), 0.36, 1.0, -0.03, 0.12, 0.03, 0.03);
      R.part(g, G.box, col("#f4f2ec", 0.5), 0, 2.15, 0.02, 1.1, 0.1, 0.08);
      if (label) {
        const t = canvasTex("lbl" + label, 256, 64, (q, w, h) => { q.fillStyle = "#1b1b1f"; q.fillRect(0, 0, w, h); q.fillStyle = "#ffb84a"; q.font = "bold 34px sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(label, w / 2, h / 2); });
        R.part(g, G.box, M("lblm" + label, () => new THREE.MeshBasicMaterial({ map: t, toneMapped: false })), 0, 2.4, 0.0, 0.7, 0.18, 0.02);
      }
    },
    garageDoor(R, x, z, ry) {
      const g = R.at(x, z, ry);
      for (let k = 0; k < 6; k++) R.part(g, G.box, col("#c9cdd2", 0.4, 0.6), 0, 0.2 + k * 0.38, 0.02, 2.6, 0.36, 0.06);
      R.part(g, G.box, col("#2a2a2c", 0.5), 0, 2.4, 0.02, 2.8, 0.1, 0.1);
    },
  };

  // ───────── жильё: пять уровней, каждый со своим дизайном ─────────
  // в каждом: сейф, шкаф, кровать, ноутбук, дверь на улицу; с квартиры — гараж
  function home(level, opts = {}) {
    const L = [basement, dorm, flat, house, mansion][Math.max(0, Math.min(4, level))];
    const R = L(opts);
    return finish(R);
  }

  function basement() {
    const R = Room(6, 5, 2.5);
    shell(R, { floorTex: TEX.concrete(), floorScale: 3, floorRough: 0.85, wallTex: TEX.brick(), wallKey: "brick", wallScale: 1.6, ceil: "#5a5650", skirting: "#4a4640", backWins: [{ c: 1.4, w: 0.9, y0: 1.75, y1: 2.25 }], seed: 3 });
    lights(R, { hemi: 0.35, sun: 0.5, sky: "#d8d0c0", ground: "#3a3530", points: [[0, 2.1, 0, "#ffd890", 6, 7]] });
    F.bulb(R, 0, 2.15, 0);
    F.pipes(R, 6, 5, 2.5);
    F.mattress(R, -1.9, -1.1, 0);
    F.boxes(R, 2.2, -1.8, 5);
    F.boxes(R, 2.4, 1.0, 3);
    F.tv(R, 0.4, -2.05, 0, 0.6, true, true);
    F.safe(R, -2.5, 1.6, Math.PI / 2);
    F.table(R, -0.6, 0.6, 0.2, 0.7, 0.5, 0.5, "#7a5a3a", "#5a4030");
    F.wardrobe(R, 2.65, 0.0, -Math.PI / 2, 1.0, "#7a6a58", false);
    F.rug(R, -0.4, 0.2, 1.6, 1.1, "#6b3a2a", "#c9a227", "#2a4a3a");
    F.poster(R, -1.5, 1.4, -2.42, 0, "#c8352e", "#1b1b1f", "ХАПУГА");
    F.door(R, 0, 2.47, Math.PI, "Выход");
    R.spawn = { x: 0, z: 1.6, dir: Math.PI };
    R.spots.push(
      { id: "exit", x: 0, z: 2.0, r: 0.9, label: "Выйти на улицу" },
      { id: "safe", x: -2.0, z: 1.6, r: 0.9, label: "Сейф" },
      { id: "bed", x: -1.2, z: -1.1, r: 1.0, label: "Поспать" },
      { id: "wardrobe", x: 2.1, z: 0, r: 0.9, label: "Шкаф: одеться" },
      { id: "tv", x: 0.4, z: -1.4, r: 0.9, label: "Телик" },
      { id: "laptop", x: -0.6, z: 0.6, r: 0.9, label: "Старый ноут" },
    );
    return R;
  }

  function dorm() {
    const R = Room(5, 6, 2.7);
    shell(R, { floorTex: TEX.linoleum(), floorScale: 2, floorRough: 0.6, wallTex: TEX.wallpaper("#d8cfb8", "#c2b598"), wallKey: "dorm", backWins: [{ c: 0.6, w: 1.4, y0: 0.9, y1: 2.3 }], curtain: "#b05a3a", seed: 5 });
    lights(R, { hemi: 0.7, sun: 1.6, points: [[0, 2.5, 0.5, "#fff2d8", 4, 8]] });
    F.bed(R, -1.65, -1.6, 0, 0.95, "#e8e4dc", "#6b5a48", "#3a5a7a");
    F.desk(R, 1.3, -2.55, 0, true, "#d8cfb8");
    F.wardrobe(R, 2.15, 0.6, -Math.PI / 2, 1.2, "#b5a58c");
    F.fridge(R, -2.05, 1.2, Math.PI / 2, false);
    F.safe(R, 2.1, 2.3, -Math.PI / 2);
    F.tv(R, -2.15, -0.1, Math.PI / 2, 0.8, false);
    F.rug(R, 0, 0, 1.8, 1.3, "#3a5a7a", "#e8e0d0", "#c9a227");
    F.poster(R, -0.5, 1.6, -2.92, 0, "#2a5fb0", "#f2c230", "ЦСКА");
    F.poster(R, 2.42, 1.6, -1.3, -Math.PI / 2, "#1b1b1f", "#c8352e", "ROCK");
    F.plant(R, 2.0, -1.7, 0.8);
    F.door(R, -0.9, 2.97, Math.PI, "Выход");
    R.spawn = { x: -0.9, z: 2.1, dir: Math.PI };
    R.spots.push(
      { id: "exit", x: -0.9, z: 2.5, r: 0.9, label: "Выйти на улицу" },
      { id: "safe", x: 1.55, z: 2.3, r: 0.9, label: "Сейф" },
      { id: "bed", x: -1.1, z: -1.1, r: 1.0, label: "Поспать" },
      { id: "wardrobe", x: 1.6, z: 0.6, r: 0.9, label: "Шкаф: одеться" },
      { id: "laptop", x: 1.3, z: -1.8, r: 0.9, label: "Ноутбук" },
      { id: "tv", x: -1.5, z: -0.1, r: 0.9, label: "Телик" },
      { id: "garage", x: 1.9, z: 2.9, r: 0, label: "" },
    );
    return R;
  }

  function flat() {
    const R = Room(10, 7.5, 2.9);
    shell(R, { floorTex: TEX.parquet(), floorScale: 2.5, floorRough: 0.35, floorShine: 0.8, wallTex: TEX.plaster("#e9e4da"), wallKey: "flat", backWins: [{ c: -2.2, w: 2.4, y0: 0.6, y1: 2.5 }, { c: 2.4, w: 1.6, y0: 0.9, y1: 2.5 }], leftWins: [{ c: -1.2, w: 1.4, y0: 0.9, y1: 2.5 }], curtain: "#c9b89a", seed: 8 });
    lights(R, { hemi: 0.85, sun: 2.0, points: [[-2, 2.7, 0, "#fff2d8", 4, 9], [3, 2.7, -1.5, "#fff2d8", 3, 8]] });
    // гостиная
    F.sofa(R, -2.4, 1.0, 0, "#3e5568", 2.6, false);
    F.table(R, -2.4, -0.2, 0, 1.1, 0.6, 0.4, "#2a2522", "#c9cdd2", true);
    F.tv(R, -2.4, -3.45, 0, 1.6);
    F.rug(R, -2.4, -0.5, 3.4, 2.4, "#d8cfb8", "#6b4a32", "#3e5568");
    F.armchair(R, -4.3, -0.6, -Math.PI / 2, "#8a5a3a");
    F.lamp(R, -4.4, 1.0);
    F.plant(R, -0.6, -3.3, 1.1);
    F.plant(R, -4.5, -3.3, 0.9);
    F.shelf(R, -4.75, 2.4, Math.PI / 2, 1.4, 2.1);
    // кухня
    F.kitchen(R, 2.8, -3.35, 0, 3.4, "#f2f0ea", "#2a2a2c");
    F.fridge(R, 4.6, -3.35, 0, true);
    F.table(R, 2.6, -1.3, 0, 1.4, 0.85, 0.76, "#e8e0d0", "#1b1b1f");
    for (const [cx, cz, r] of [[2.2, -0.65, Math.PI], [3.0, -0.65, Math.PI], [2.2, -1.95, 0], [3.0, -1.95, 0]]) F.chair(R, cx, cz, r, "#1b1b1f");
    // спальный угол
    F.bed(R, 3.6, 2.4, Math.PI, 1.6, "#f4f2ec", "#3a2a20", "#7a8a6a");
    F.wardrobe(R, 0.9, 3.4, Math.PI, 1.8, "#ece6dc");
    F.desk(R, 4.6, 0.3, -Math.PI / 2, true);
    F.safe(R, -0.2, 3.35, Math.PI);
    F.painting(R, -2.4, 1.85, 3.66, Math.PI, 21);
    F.painting(R, 4.92, 1.7, 2.4, -Math.PI / 2, 22);
    F.door(R, -4.9, 2.3, Math.PI / 2, "Выход");
    F.door(R, 4.9, -1.5, -Math.PI / 2, "Гараж");
    R.spawn = { x: -4.1, z: 2.3, dir: -Math.PI / 2 };
    R.spots.push(
      { id: "exit", x: -4.4, z: 2.3, r: 0.8, label: "Выйти на улицу" },
      { id: "garage", x: 4.4, z: -1.5, r: 0.8, label: "В гараж" },
      { id: "safe", x: -0.2, z: 2.7, r: 0.9, label: "Сейф" },
      { id: "bed", x: 3.6, z: 1.0, r: 1.0, label: "Поспать" },
      { id: "wardrobe", x: 0.9, z: 2.7, r: 0.9, label: "Шкаф: одеться" },
      { id: "laptop", x: 3.9, z: 0.3, r: 0.9, label: "Ноутбук" },
      { id: "tv", x: -2.4, z: 0.1, r: 1.0, label: "Телик" },
      { id: "fridge", x: 4.1, z: -2.6, r: 0.8, label: "Холодильник" },
    );
    return R;
  }

  function house() {
    const R = Room(13, 9, 3.2);
    shell(R, { floorTex: TEX.parquet(), floorScale: 3, floorRough: 0.3, floorShine: 0.9, wallTex: TEX.stripes("#e8e0d0", "#e0d6c4"), wallKey: "house", backWins: [{ c: -3.5, w: 2.2, y0: 0.5, y1: 2.8 }, { c: 0.5, w: 2.2, y0: 0.5, y1: 2.8 }, { c: 4.5, w: 1.6, y0: 0.9, y1: 2.8 }], rightWins: [{ c: 1.5, w: 1.8, y0: 0.9, y1: 2.8 }], curtain: "#7a2a2a", seed: 13, rich: true });
    lights(R, { hemi: 0.85, sun: 2.2, sunColor: "#ffe8c8", points: [[-3, 3, 0, "#fff0d0", 4, 10], [3.5, 3, 0, "#fff0d0", 4, 10]] });
    F.fireplace(R, -3.2, -4.15, 0);
    F.sofa(R, -3.2, -0.4, 0, "#6a4a3a", 2.8, true);
    F.armchair(R, -5.5, -2.4, -Math.PI / 2, "#3a2a20");
    F.armchair(R, -1.0, -2.4, Math.PI / 2, "#3a2a20");
    F.table(R, -3.2, -2.1, 0, 1.4, 0.8, 0.42, "#3a2a20", "#3a2a20");
    F.rug(R, -3.2, -2.0, 4.2, 3.0, "#7a2a2a", "#c9a227", "#e8d8b8");
    F.tv(R, -6.42, 1.3, Math.PI / 2, 1.8, false);
    F.shelf(R, -6.25, -1.3, Math.PI / 2, 1.8, 2.4);
    F.piano(R, 0.8, -3.0, Math.PI * 0.08);
    // столовая
    F.table(R, 3.8, -2.2, 0, 2.4, 1.1, 0.76, "#5a3a24", "#3a2a20");
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) F.chair(R, 3.0 + k * 0.8, -2.2 + s * 0.8, s > 0 ? Math.PI : 0, "#3a2a20");
    F.chandelier(R, 3.8, 2.6, -2.2);
    F.kitchen(R, 5.0, 4.1, Math.PI, 2.8, "#2a3a2a", "#e8e2d6");
    F.fridge(R, 6.1, 1.6, -Math.PI / 2, true);
    // спальня у задней стены справа
    F.bed(R, 3.2, 2.6, -Math.PI / 2, 1.8, "#f4f2ec", "#2a1a12", "#2a3a5a");
    F.wardrobe(R, 0.2, 4.15, Math.PI, 2.0, "#3a2a20");
    F.desk(R, -1.8, 4.0, Math.PI, true, "#5a3a24");
    F.safe(R, -4.0, 4.1, Math.PI, true);
    F.plant(R, -0.2, 1.4, 1.2);
    F.plant(R, 6.0, -4.0, 1.0);
    F.painting(R, -3.2, 2.2, -4.36, 0, 31);
    F.painting(R, 6.42, 2.0, -1.6, -Math.PI / 2, 32);
    F.door(R, -6.45, 3.0, Math.PI / 2, "Выход");
    F.door(R, 6.45, 3.4, -Math.PI / 2, "Гараж");
    R.spawn = { x: -5.6, z: 3.0, dir: -Math.PI / 2 };
    R.spots.push(
      { id: "exit", x: -5.9, z: 3.0, r: 0.8, label: "Выйти на улицу" },
      { id: "garage", x: 5.9, z: 3.4, r: 0.8, label: "В гараж" },
      { id: "safe", x: -4.0, z: 3.2, r: 1.0, label: "Сейф" },
      { id: "bed", x: 1.6, z: 2.6, r: 1.0, label: "Поспать" },
      { id: "wardrobe", x: 0.2, z: 3.4, r: 0.9, label: "Гардероб" },
      { id: "laptop", x: -1.8, z: 3.3, r: 0.9, label: "Ноутбук" },
      { id: "tv", x: -5.0, z: 1.3, r: 1.0, label: "Телик" },
      { id: "piano", x: 0.6, z: -1.7, r: 0.9, label: "Пианино" },
      { id: "fridge", x: 5.5, z: 1.6, r: 0.8, label: "Холодильник" },
    );
    return R;
  }

  function mansion() {
    const R = Room(18, 12, 4.6);
    shell(R, { floorTex: TEX.marble(), floorScale: 2, floorRough: 0.08, floorShine: 1.4, wallTex: TEX.plaster("#f2efe8"), wallKey: "mansion", frame: "#1b1b1f", backWins: [{ c: -5, w: 3.4, y0: 0.15, y1: 4.2 }, { c: 0, w: 3.4, y0: 0.15, y1: 4.2 }, { c: 5, w: 3.4, y0: 0.15, y1: 4.2 }], leftWins: [{ c: -2, w: 3, y0: 0.15, y1: 4.2 }], seed: 21, rich: true, curtain: "#e8e2d6" });
    lights(R, { hemi: 0.9, sun: 2.6, sunColor: "#ffefd6", points: [[-4, 4.2, 0, "#fff0d0", 6, 14], [4, 4.2, 0, "#fff0d0", 6, 14], [0, 4, 3, "#ffd8a0", 4, 10]] });
    F.chandelier(R, -4, 3.6, -1);
    F.chandelier(R, 4, 3.6, -1);
    // гостиная с огромным диваном
    F.sofa(R, -5.0, 0.8, 0, "#e8e2d6", 3.6, true);
    F.table(R, -5.0, -1.0, 0, 1.6, 1.0, 0.38, "#1b1b1f", "#c9a227", true);
    F.rug(R, -5.0, -1.2, 5.5, 4.0, "#e8e2d6", "#1b1b1f", "#c9a227");
    F.armchair(R, -7.8, -1.4, -Math.PI / 2, "#1b1b1f");
    F.armchair(R, -2.2, -1.4, Math.PI / 2, "#1b1b1f");
    F.tv(R, -5.0, -5.6, 0, 2.6, true);
    F.plant(R, -8.3, -5.4, 1.5);
    F.plant(R, -1.8, -5.4, 1.5);
    F.lamp(R, -8.3, 1.8, "#ffe8c0");
    // бар, бильярд, аквариум
    F.bar(R, 4.8, -5.3, 0, 4);
    F.poolTable(R, 4.8, -1.2, Math.PI / 2);
    F.aquarium(R, 8.7, 1.2, -Math.PI / 2);
    F.piano(R, 0.3, -3.2, 0.2);
    // спальня и гардеробная
    F.bed(R, 6.0, 4.0, Math.PI, 2.2, "#f4f2ec", "#1b1b1f", "#c9a227");
    F.wardrobe(R, 2.2, 5.6, Math.PI, 2.6, "#1b1b1f");
    F.wardrobe(R, -0.6, 5.6, Math.PI, 2.6, "#1b1b1f");
    F.desk(R, -4.0, 5.4, Math.PI, true, "#1b1b1f");
    F.safe(R, -7.6, 5.4, Math.PI, true);
    F.shelf(R, -8.75, 3.3, Math.PI / 2, 2.2, 3);
    F.painting(R, 8.92, 3.0, -3.6, -Math.PI / 2, 41);
    F.painting(R, -8.92, 2.6, -3.0, Math.PI / 2, 42);
    F.painting(R, 0, 2.6, 5.86, Math.PI, 43);
    // статуя
    R.mesh(G.cyl, std("stone2", { map: TEX.marble(), roughness: 0.2 }), 0.3, 0.5, 2.2, 0.35, 1, 0.35);
    R.mesh(G.sph, std("gold", { color: "#e8c25a", roughness: 0.15, metalness: 1, envMapIntensity: 1.6 }), 0.3, 1.45, 2.2, 0.3, 0.45, 0.3);
    R.block(0.3, 2.2, 0.7, 0.7);
    F.door(R, -8.95, 3.6 + 0.0, Math.PI / 2, "Выход", "#1b1b1f");
    F.garageDoor(R, 8.95, 4.6, -Math.PI / 2);
    R.spawn = { x: -8.0, z: 3.6, dir: -Math.PI / 2 };
    R.spots.push(
      { id: "exit", x: -8.3, z: 3.6, r: 0.9, label: "Выйти на улицу" },
      { id: "garage", x: 8.3, z: 4.6, r: 1.2, label: "В гараж" },
      { id: "safe", x: -7.6, z: 4.4, r: 1.1, label: "Сейф" },
      { id: "bed", x: 6.0, z: 2.4, r: 1.2, label: "Поспать" },
      { id: "wardrobe", x: 0.8, z: 4.8, r: 1.4, label: "Гардеробная" },
      { id: "laptop", x: -4.0, z: 4.6, r: 1.0, label: "Ноутбук" },
      { id: "tv", x: -5.0, z: 0.0, r: 1.2, label: "Телик" },
      { id: "bar", x: 4.8, z: -4.4, r: 1.2, label: "Бар" },
      { id: "pool", x: 4.8, z: 0.4, r: 1.2, label: "Бильярд" },
      { id: "piano", x: 0.3, z: -1.8, r: 1.0, label: "Рояль" },
    );
    return R;
  }

  // ───────── гараж ─────────
  // rides: [{ spec, color, name, id }]; places по уровню жилья
  function garage(rides, opts = {}) {
    const rich = (opts.level || 0) >= 4;
    const n = Math.max(2, rides.length);
    const cols = Math.min(n, rich ? 5 : 4), rows = Math.ceil(n / cols);
    const W = Math.max(9, cols * 3.6 + 2), D = Math.max(9, rows * 6.8 + 4);
    const R = Room(W, D, rich ? 4 : 3.2);
    shell(R, {
      floorTex: rich ? TEX.tile() : TEX.concrete(), floorScale: rich ? 1.6 : 3, floorRough: rich ? 0.12 : 0.7, floorShine: rich ? 1.3 : 0.5,
      wallTex: rich ? TEX.plaster("#f2f0ea") : TEX.brick(), wallKey: rich ? "gwall" : "gbrick", wallScale: rich ? 1.2 : 1.6, ceil: "#d8d6d0", seed: 2,
    });
    lights(R, { hemi: rich ? 1.0 : 0.6, sun: 0.4, points: [] });
    // светодиодные полосы на потолке
    for (let k = 0; k < Math.max(2, cols); k++) {
      const x = -W / 2 + (k + 0.5) * (W / Math.max(2, cols));
      const bar = R.mesh(G.box, glow("#ffffff", 2), x, R.H - 0.05, 0, 0.12, 0.04, D - 2);
      bar.castShadow = false;
      const p = new THREE.PointLight("#f4f8ff", rich ? 5 : 3.5, 12, 1.4); p.position.set(x, R.H - 0.4, 0); R.scene.add(p);
    }
    const cars = [];
    rides.forEach((r, i) => {
      const c = i % cols, row = Math.floor(i / cols);
      const x = -W / 2 + 1 + (c + 0.5) * ((W - 2) / cols), z = -D / 2 + 2 + row * 6.8 + 3;
      // разметка места
      for (const s of [-1, 1]) R.mesh(G.box, col("#f2c230", 0.6), x + s * 1.55, 0.006, z, 0.08, 0.012, 5.4).castShadow = false;
      const plate = canvasTex("gp" + r.name, 256, 64, (q, w, h) => { q.fillStyle = "#1b1b1f"; q.fillRect(0, 0, w, h); q.fillStyle = "#fff"; q.font = "bold 34px sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(r.name, w / 2, h / 2); });
      R.mesh(G.box, M("gpm" + r.name, () => new THREE.MeshBasicMaterial({ map: plate, toneMapped: false })), x, 2.2, -D / 2 + 0.09, 1.6, 0.4, 0.02).castShadow = false;
      if (row > 0) R.mesh(G.box, M("gpm" + r.name, () => new THREE.MeshBasicMaterial({ map: plate, toneMapped: false })), x, 0.02, z - 3.0, 1.4, 0.02, 0.35).castShadow = false;
      const built = deps.buildCar(r.color, false, r.id, R.root, true);
      built.g.position.set(x, 0, z);
      built.g.rotation.y = Math.PI; // мордой к камере
      built.g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
      const S = deps.CAR_SPECS[r.id] || deps.CAR_SPECS.sedan;
      R.block(x, z, S.Wd + 0.2, S.L + 0.1);
      cars.push({ ...r, x, z, g: built.g });
      R.spots.push({ id: "car:" + r.id, x: x + S.Wd / 2 + 0.6, z, r: 1.2, label: r.name });
    });
    // инструменты и стеллаж
    F.shelf(R, -W / 2 + 0.35, D / 2 - 1.6, Math.PI / 2, 1.8, 2.0);
    R.mesh(G.box, col("#c8352e", 0.4, 0.3), W / 2 - 0.5, 0.55, D / 2 - 1.2, 0.6, 1.1, 0.9);
    R.block(W / 2 - 0.5, D / 2 - 1.2, 0.6, 0.9);
    F.door(R, -W / 2 + 0.06, D / 2 - 3.4, Math.PI / 2, "Домой");
    F.garageDoor(R, 0, D / 2 - 0.08, Math.PI);
    R.spawn = { x: -W / 2 + 1.0, z: D / 2 - 3.4, dir: -Math.PI / 2 };
    R.spots.push({ id: "home", x: -W / 2 + 0.7, z: D / 2 - 3.4, r: 0.9, label: "Домой" });
    if (!rides.length) R.spots.push({ id: "empty", x: 0, z: 0, r: 2.5, label: "Гараж пустой: тачки в автосалоне" });
    R.cars = cars;
    return finish(R);
  }

  // ───────── общее ─────────
  function finish(R) {
    R.size = { W: R.W, D: R.D, H: R.H };
    // день и ночь: свет из окна и вид за окном, свечение ламп
    R.update = (t, night) => {
      if (R.sunLight) R.sunLight.intensity = (R.sunBase ??= R.sunLight.intensity) * (1 - night * 0.92);
      if (R.hemi) R.hemi.intensity = (R.hemiBase ??= R.hemi.intensity) * (1 - night * 0.45);
      for (const l of R.lamps) {
        if (l.view) l.view.color.setScalar(1 - night * 0.78);
        if (l.glow) l.glow.emissiveIntensity = 0.6 + night * 1.2;
      }
      for (const p of R.points) p.intensity = (p.userData.base ??= p.intensity) * (0.8 + night * 0.6);
      for (const a of R.anim) {
        if (a.kind === "tv") a.m.emissiveIntensity = 0.7 + Math.sin(t * 3.1) * 0.12 + Math.sin(t * 7.7) * 0.08;
        else if (a.kind === "fire") { a.m.scale.y = 0.18 + Math.sin(t * 11) * 0.03 + Math.sin(t * 17) * 0.02; }
        else if (a.kind === "fireLight") a.l.intensity = 3.5 + Math.sin(t * 13) * 0.6 + Math.sin(t * 7) * 0.4;
        else if (a.kind === "fish") { a.m.position.x = -0.7 + ((t * 0.12 + a.k * 0.28) % 1.6); a.m.position.y = 1.1 + Math.sin(t + a.k) * 0.12; }
      }
    };
    R.dispose = () => {
      R.scene.traverse((o) => { if (o.isMesh && o.geometry && !Object.values(G).includes(o.geometry) && !o.geometry.userData.shared) { /* геометрии машин общие — не трогаем */ } });
    };
    // столкновения: круг игрока против прямоугольников
    R.collide = (x, z, r = 0.3) => {
      for (const [x0, z0, x1, z1] of R.boxes) {
        const cx = Math.max(x0, Math.min(x1, x)), cz = Math.max(z0, Math.min(z1, z));
        const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
        if (d < r) {
          if (d > 1e-4) { x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
          else {
            // центр внутри: выталкиваем по ближайшей стороне
            const m = [x - x0, x1 - x, z - z0, z1 - z], k = m.indexOf(Math.min(...m));
            if (k === 0) x = x0 - r; else if (k === 1) x = x1 + r; else if (k === 2) z = z0 - r; else z = z1 + r;
          }
        }
      }
      return [x, z];
    };
    return R;
  }

  return { home, garage, F };
}
