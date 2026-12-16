// 3D-рендер Хапуги на Three.js. Логика игры живёт в game.js, сюда приходит только состояние кадра.
import * as THREE from "three";

const RH = 3.8;          // половина ширины дороги
const WALK = 2.6;        // тротуар
const SLOT = 14;         // шаг домов
const LAMP = 22;         // шаг фонарей
const VIEW = 170;        // сколько метров вперёд строим

export function createRenderer(canvas, G) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 40, VIEW - 10);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, VIEW + 40);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 16, bottom: -16, near: 1, far: 70 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  const siren = new THREE.PointLight(0xff3030, 0, 14, 1.6);
  scene.add(siren);
  const glow = new THREE.PointLight(0xffd9a0, 0, 26, 1.4);
  scene.add(glow);

  // ───────── текстуры, нарисованные кодом ─────────
  function tex(w, h, draw, srgb = true) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  const noise = (g, w, h, n, a) => {
    for (let i = 0; i < n; i++) {
      const v = Math.random() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
  };

  // дорога: 7.6 м в ширину, 8 м в длину на один повтор
  const roadTex = tex(512, 512, (g, w, h) => {
    g.fillStyle = "#3b3b3f"; g.fillRect(0, 0, w, h);
    noise(g, w, h, 9000, 0.18);
    g.fillStyle = "rgba(0,0,0,0.25)";
    for (let i = 0; i < 6; i++) g.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 80, 2);
    const px = (m) => ((m + RH) / (RH * 2)) * w;
    g.fillStyle = "#e9e4d6";
    for (const lx of [-1.2, 1.2]) g.fillRect(px(lx) - 5, 0, 10, h * 0.4);
    g.fillRect(px(-RH + 0.15) - 4, 0, 8, h);
    g.fillRect(px(RH - 0.15) - 4, 0, 8, h);
  });
  roadTex.repeat.set(1, VIEW / 8);

  const walkTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#b9b2a6"; g.fillRect(0, 0, w, h);
    noise(g, w, h, 4000, 0.15);
    g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(0, (i * h) / 4); g.lineTo(w, (i * h) / 4); g.stroke();
      g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, h); g.stroke();
    }
  });
  walkTex.repeat.set(1, VIEW / 2.6);

  // фасад: 4×4 окна, одна ячейка = 3 м
  const CELLS = 4;
  const facadeTex = tex(256, 256, (g, w, h) => {
    const c = w / CELLS;
    g.fillStyle = "#e6e2da"; g.fillRect(0, 0, w, h);
    noise(g, w, h, 5000, 0.12);
    for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) {
      g.fillStyle = "#cfcac0"; g.fillRect(x * c + c * 0.16, y * c + c * 0.2, c * 0.68, c * 0.62);
      g.fillStyle = "#39414d"; g.fillRect(x * c + c * 0.2, y * c + c * 0.24, c * 0.6, c * 0.54);
      g.fillStyle = "#5a6474"; g.fillRect(x * c + c * 0.2, y * c + c * 0.24, c * 0.6, c * 0.08);
      g.fillStyle = "#cfcac0"; g.fillRect(x * c + c * 0.48, y * c + c * 0.24, c * 0.04, c * 0.54);
    }
  });
  const litTex = tex(256, 256, (g, w, h) => {
    const c = w / CELLS;
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) {
      if (Math.random() < 0.45) continue;
      g.fillStyle = Math.random() < 0.7 ? "#ffcf86" : "#cfe4ff";
      g.fillRect(x * c + c * 0.2, y * c + c * 0.24, c * 0.6, c * 0.54);
    }
  });

  const stripe = (a, b, n = 8) => tex(256, 64, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    for (let i = -2; i < n + 2; i++) {
      g.beginPath();
      g.moveTo((i * w) / n, h); g.lineTo(((i + 0.5) * w) / n, h); g.lineTo(((i + 1) * w) / n, 0); g.lineTo(((i + 0.5) * w) / n, 0);
      g.fill();
    }
    noise(g, w, h, 600, 0.15);
  });
  const redWhite = stripe("#f1ede4", "#cf3328", 6);
  const yellowBlack = stripe("#f0c02f", "#1f2024", 8);

  const woodTex = tex(128, 128, (g, w, h) => {
    g.fillStyle = "#9a7448"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? "#8a6640" : "#a57d50";
      g.fillRect(0, (i * h) / 6, w, h / 6 - 3);
    }
    g.fillStyle = "#5e4428"; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h);
    noise(g, w, h, 1500, 0.2);
  });

  const burlapTex = tex(128, 128, (g, w, h) => {
    g.fillStyle = "#b08b57"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(80,55,25,0.35)"; g.lineWidth = 1;
    for (let i = 0; i < w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    noise(g, w, h, 1500, 0.2);
  });

  const label = (text, bg, fg = "#fff", w = 512, h = 128, font = "Russo One") => tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = `${Math.round(h * 0.55)}px "${font}", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2 + 4);
  });

  // ───────── материалы ─────────
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const M = {
    road: std({ map: roadTex, roughness: 0.95 }),
    walk: std({ map: walkTex, roughness: 0.95 }),
    curb: std({ color: 0x9c968c }),
    ground: std({ color: 0x555555 }),
    redWhite: std({ map: redWhite }),
    yellowBlack: std({ map: yellowBlack }),
    metal: std({ color: 0x5d616b, metalness: 0.5, roughness: 0.5 }),
    darkMetal: std({ color: 0x2b2d33, metalness: 0.4, roughness: 0.5 }),
    wood: std({ map: woodTex }),
    glass: std({ color: 0x1d2530, metalness: 0.3, roughness: 0.15 }),
    tire: std({ color: 0x18181b, roughness: 0.95 }),
    tail: std({ color: 0x550000, emissive: 0xff2a1a, emissiveIntensity: 1.6 }),
    plate: std({ color: 0xf2efe6 }),
    gold: std({ color: 0xffc935, metalness: 0.25, roughness: 0.3, emissive: 0x8a5a00, emissiveIntensity: 0.55 }),
    leather: std({ color: 0x6b3e22, roughness: 0.6 }),
    phone: std({ color: 0x15161a, roughness: 0.3 }),
    screen: std({ color: 0x0b1d33, emissive: 0x4aa3ff, emissiveIntensity: 1.2 }),
    cash: std({ color: 0x4cc178 }),
    burlap: std({ map: burlapTex, roughness: 1 }),
    rope: std({ color: 0x6f5430 }),
    pole: std({ color: 0x3a3d44, metalness: 0.5, roughness: 0.5 }),
    bulb: std({ color: 0xfff1c9, emissive: 0xffd38a, emissiveIntensity: 2 }),
    copWhite: std({ color: 0xf2f2f2, roughness: 0.35, metalness: 0.3 }),
    copBlue: std({ color: 0x1d3f9e, roughness: 0.35, metalness: 0.3 }),
    flashRed: std({ color: 0x400000, emissive: 0xff2020, emissiveIntensity: 0 }),
    flashBlue: std({ color: 0x000040, emissive: 0x2050ff, emissiveIntensity: 0 }),
    beam: new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    beamSpot: new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.5, depthWrite: false }),
    stashGlow: new THREE.MeshBasicMaterial({ color: 0x4cc178, transparent: true, opacity: 0.45, depthWrite: false }),
    stashBanner: std({ map: label("Тайник", "#2f7d4d", "#f3eee6") }),
    signOk: std({ map: label("пролезешь", "#3f9e5a", "#fff", 512, 128, "Golos Text"), emissive: 0x153a20, emissiveIntensity: 0.6 }),
    signBad: std({ map: label("узко", "#c8352e", "#fff", 512, 128, "Golos Text"), emissive: 0x3a0f0c, emissiveIntensity: 0.6 }),
  };
  // надписи рисуются после загрузки шрифтов
  document.fonts?.ready.then(() => {
    M.stashBanner.map = label("Тайник", "#2f7d4d", "#f3eee6"); M.stashBanner.needsUpdate = true;
    M.signOk.map = label("пролезешь", "#3f9e5a", "#fff", 512, 128, "Golos Text"); M.signOk.needsUpdate = true;
    M.signBad.map = label("узко", "#c8352e", "#fff", 512, 128, "Golos Text"); M.signBad.needsUpdate = true;
  });

  const facadeMats = new Map();
  function facadeMat(hex) {
    let m = facadeMats.get(hex);
    if (!m) {
      m = std({ color: hex, map: facadeTex, emissive: 0xffffff, emissiveMap: litTex, emissiveIntensity: 0.2, roughness: 0.92 });
      facadeMats.set(hex, m);
    }
    return m;
  }
  const colorMats = new Map();
  function colorMat(hex, extra) {
    const k = hex + (extra ? ":" + JSON.stringify(extra) : "");
    let m = colorMats.get(k);
    if (!m) { m = std({ color: hex, ...extra }); colorMats.set(k, m); }
    return m;
  }

  // ───────── дорога и тротуары ─────────
  const road = new THREE.Mesh(new THREE.PlaneGeometry(RH * 2, VIEW), M.road);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  scene.add(road);
  const walks = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(WALK, VIEW), M.walk);
    m.rotation.x = -Math.PI / 2;
    m.position.set(s * (RH + WALK / 2), 0.15, 0);
    m.receiveShadow = true;
    scene.add(m);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, VIEW), M.curb);
    curb.position.set(s * (RH + 0.1), 0.08, 0);
    scene.add(curb);
    return [m, curb];
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(200, VIEW), M.ground);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.02;
  scene.add(groundPlane);

  // ───────── фон ─────────
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 2; skyCanvas.height = 256;
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  let skyKey = "";
  function paintSky(top, bot) {
    const key = top.map((v) => v | 0).join() + bot.map((v) => v | 0).join();
    if (key === skyKey) return;
    skyKey = key;
    const g = skyCanvas.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, css(top)); gr.addColorStop(0.62, css(bot)); gr.addColorStop(1, css(bot));
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    skyTex.needsUpdate = true;
  }
  const css = (a) => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const tc = (a) => new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace);

  // ───────── дома и фонари ─────────
  function boxUV(geo, w, h, d, cell) {
    const uv = geo.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * dims[f][0]) / cell, (uv.getY(k) * dims[f][1]) / cell);
    }
  }
  const buildings = new Map();
  const signGeo = new THREE.BoxGeometry(0.2, 0.9, 1);
  function makeBuilding(j, side) {
    const h1 = G.ihash(j * 2 + (side > 0 ? 1 : 0) + 7919);
    const h2 = G.ihash(j * 7 + (side > 0 ? 3 : 0) + 104729);
    const gap = 0.6 + h2 * 2.2;
    const len = SLOT - gap;
    const floors = 2 + Math.floor(h1 * 7);
    const h = floors * 3 + 1;
    const D = G.districtAt(j * SLOT);
    const hex = D.bld[Math.floor(h2 * D.bld.length * 0.999)];
    const depth = 9;
    const geo = new THREE.BoxGeometry(depth, h, len);
    boxUV(geo, depth, h, len, 3 * CELLS);
    const mesh = new THREE.Mesh(geo, facadeMat(hex));
    const xi = side * (RH + WALK + 0.2);
    mesh.position.set(xi + (side * depth) / 2, h / 2, -(j * SLOT + len / 2));
    const grp = new THREE.Group();
    grp.add(mesh);
    if (h2 > 0.5) {
      const col = [0x2f6b4a, 0x7a2f2a, 0x2a4f7a, 0xb8862b][Math.floor(h2 * 13) % 4];
      const sign = new THREE.Mesh(signGeo, colorMat(col, { emissive: col, emissiveIntensity: 0.5 }));
      sign.scale.z = Math.min(6, len - 2);
      sign.position.set(xi + side * -0.1, 3.6, -(j * SLOT + len / 2));
      grp.add(sign);
    }
    scene.add(grp);
    return grp;
  }
  const lamps = new Map();
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 5.2, 8);
  const armGeo = new THREE.BoxGeometry(1.2, 0.08, 0.08);
  const headGeo = new THREE.BoxGeometry(0.5, 0.14, 0.28);
  function makeLamp(k, side) {
    const g = new THREE.Group();
    const x = side * (RH + 0.6);
    const pole = new THREE.Mesh(poleGeo, M.pole);
    pole.position.set(x, 2.6, 0);
    const arm = new THREE.Mesh(armGeo, M.pole);
    arm.position.set(x - side * 0.55, 5.15, 0);
    const head = new THREE.Mesh(headGeo, M.bulb);
    head.position.set(x - side * 1.05, 5.05, 0);
    g.add(pole, arm, head);
    g.position.z = -(k * LAMP + (side > 0 ? LAMP / 2 : 0));
    scene.add(g);
    return g;
  }

  function disposeGroup(g) {
    scene.remove(g);
    g.traverse((o) => { if (o.isMesh && o.geometry !== signGeo && !shared.has(o.geometry)) o.geometry.dispose(); });
  }

  // ───────── препятствия и добыча ─────────
  const shared = new Set();
  const geo = (g) => (shared.add(g), g);
  const GE = {
    barrier: geo(new THREE.BoxGeometry(2.0, 0.75, 0.3)),
    foot: geo(new THREE.BoxGeometry(0.25, 0.15, 0.7)),
    post: geo(new THREE.BoxGeometry(0.15, 2.3, 0.15)),
    bar: geo(new THREE.BoxGeometry(2.3, 0.75, 0.12)),
    carBody: geo(new THREE.BoxGeometry(1.95, 0.72, 4.2)),
    carCabin: geo(new THREE.BoxGeometry(1.7, 0.62, 2.1)),
    wheel: geo(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14)),
    light: geo(new THREE.BoxGeometry(0.34, 0.16, 0.05)),
    plate: geo(new THREE.BoxGeometry(0.55, 0.15, 0.03)),
    crate: geo(new THREE.BoxGeometry(0.72, 1.0, 0.7)),
    sign: geo(new THREE.BoxGeometry(1.25, 0.42, 0.06)),
    gatePost: geo(new THREE.BoxGeometry(0.4, 4.6, 0.4)),
    banner: geo(new THREE.BoxGeometry(8.0, 1.05, 0.16)),
    strip: geo(new THREE.PlaneGeometry(RH * 2, 1.4)),
    coin: geo(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 22)),
    wallet: geo(new THREE.BoxGeometry(0.55, 0.38, 0.12)),
    cashStrip: geo(new THREE.BoxGeometry(0.4, 0.1, 0.13)),
    phone: geo(new THREE.BoxGeometry(0.32, 0.6, 0.05)),
    screen: geo(new THREE.PlaneGeometry(0.27, 0.52)),
    goldBar: geo(new THREE.CylinderGeometry(0.22, 0.34, 0.24, 4, 1)),
    shadow: geo(new THREE.CircleGeometry(0.32, 16)),
    rackPost: geo(new THREE.BoxGeometry(0.08, 2.2, 0.08)),
    rackBar: geo(new THREE.BoxGeometry(2.1, 0.06, 0.06)),
    cloth: geo(new THREE.BoxGeometry(0.28, 0.95, 0.12)),
    copStripe: geo(new THREE.BoxGeometry(1.97, 0.18, 4.22)),
    lightbar: geo(new THREE.BoxGeometry(0.6, 0.16, 0.3)),
    handbag: geo(new THREE.BoxGeometry(0.34, 0.28, 0.14)),
  };
  const blobShadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });

  const cast = (m) => { m.castShadow = true; return m; };
  function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }

  function buildItem(it) {
    const g = new THREE.Group();
    if (it.t === "low") {
      g.add(cast(mesh(GE.barrier, M.redWhite, 0, 0.55, 0)));
      g.add(mesh(GE.foot, M.darkMetal, -0.8, 0.075, 0), mesh(GE.foot, M.darkMetal, 0.8, 0.075, 0));
    } else if (it.t === "high") {
      g.add(cast(mesh(GE.post, M.metal, -1.1, 1.15, 0)), cast(mesh(GE.post, M.metal, 1.1, 1.15, 0)));
      g.add(cast(mesh(GE.bar, M.yellowBlack, 0, 1.68, 0)));
    } else if (it.t === "car") {
      const body = colorMat(it.color || "#3a6ea5", { roughness: 0.35, metalness: 0.4 });
      g.add(cast(mesh(GE.carBody, body, 0, 0.66, 0)));
      g.add(cast(mesh(GE.carCabin, M.glass, 0, 1.31, 0.1)));
      for (const sx of [-0.92, 0.92]) for (const sz of [-1.35, 1.35]) {
        const w = mesh(GE.wheel, M.tire, sx, 0.36, sz);
        w.rotation.z = Math.PI / 2; g.add(w);
      }
      g.add(mesh(GE.light, M.tail, -0.72, 0.82, 2.1), mesh(GE.light, M.tail, 0.72, 0.82, 2.1));
      g.add(mesh(GE.plate, M.plate, 0, 0.55, 2.11));
    } else if (it.t === "narrow") {
      for (const sx of [-0.8, 0.8]) {
        g.add(cast(mesh(GE.crate, M.wood, sx, 0.5, 0)));
        g.add(cast(mesh(GE.crate, M.wood, sx, 1.5, 0)));
      }
      const s = mesh(GE.sign, M.signBad, 0, 2.3, 0.2);
      s.userData.sign = true;
      g.add(s);
    } else if (it.t === "rack") {
      g.add(cast(mesh(GE.rackPost, M.pole, -1.0, 1.1, 0)), cast(mesh(GE.rackPost, M.pole, 1.0, 1.1, 0)));
      g.add(mesh(GE.rackBar, M.pole, 0, 2.15, 0));
      const cols = ["#c8352e", "#e9b227", "#3f6c8a", "#4e6b3a", "#e7e3da", "#8a3b5c"];
      for (let i = 0; i < 6; i++) {
        const c = mesh(GE.cloth, colorMat(cols[i]), -0.8 + i * 0.32, 1.55, 0);
        c.rotation.z = (i % 2 ? 1 : -1) * 0.05;
        c.castShadow = true;
        g.add(c);
      }
    } else if (it.t === "cop") {
      g.add(cast(mesh(GE.carBody, M.copWhite, 0, 0.66, 0)));
      g.add(mesh(GE.copStripe, M.copBlue, 0, 0.7, 0));
      g.add(cast(mesh(GE.carCabin, M.glass, 0, 1.31, 0.1)));
      g.add(mesh(GE.lightbar, M.flashRed, -0.35, 1.7, 0.1), mesh(GE.lightbar, M.flashBlue, 0.35, 1.7, 0.1));
      for (const sx of [-0.92, 0.92]) for (const sz of [-1.35, 1.35]) {
        const w = mesh(GE.wheel, M.tire, sx, 0.36, sz);
        w.rotation.z = Math.PI / 2; g.add(w);
      }
      g.add(mesh(GE.light, M.tail, -0.72, 0.82, 2.1), mesh(GE.light, M.tail, 0.72, 0.82, 2.1));
      g.rotation.y = 0.35;
    } else if (it.t === "mark") {
      const h = makeHuman({ top: it.look.top, pants: it.look.pants, skin: "#3a2a20" });
      const hb = mesh(GE.handbag, colorMat(it.look.bag), 0.36, 0.25, 0.05);
      hb.castShadow = true;
      h.torso.add(hb);
      g.add(h.root);
      g.userData.rig = h;
      g.userData.handbag = hb;
    } else if (it.t === "stash") {
      g.add(cast(mesh(GE.gatePost, M.pole, -RH - 0.1, 2.3, 0)), cast(mesh(GE.gatePost, M.pole, RH + 0.1, 2.3, 0)));
      g.add(cast(mesh(GE.banner, M.stashBanner, 0, 4.05, 0)));
      const strip = mesh(GE.strip, M.stashGlow, 0, 0.02, 0);
      strip.rotation.x = -Math.PI / 2;
      g.add(strip);
    } else {
      const sh = mesh(GE.shadow, blobShadow, 0, 0.02, 0);
      sh.rotation.x = -Math.PI / 2;
      g.add(sh);
      const spin = new THREE.Group();
      spin.userData.spin = true;
      if (it.t === "coin") {
        const c = mesh(GE.coin, M.gold); c.rotation.x = Math.PI / 2; spin.add(c);
      } else if (it.t === "wallet") {
        spin.add(mesh(GE.wallet, M.leather), mesh(GE.cashStrip, M.cash, 0, 0.2, 0));
      } else if (it.t === "phone") {
        spin.add(mesh(GE.phone, M.phone));
        spin.add(mesh(GE.screen, M.screen, 0, 0, 0.03));
      } else if (it.t === "gold") {
        const b = mesh(GE.goldBar, M.gold); b.rotation.y = Math.PI / 4; b.scale.set(1.3, 1, 0.7); spin.add(b);
      }
      spin.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.add(spin);
    }
    return g;
  }

  // ───────── персонажи ─────────
  const humanGeo = {
    leg: geo(new THREE.BoxGeometry(0.17, 0.86, 0.19)),
    shoe: geo(new THREE.BoxGeometry(0.2, 0.11, 0.32)),
    torso: geo(new THREE.CapsuleGeometry(0.24, 0.3, 4, 10)),
    head: geo(new THREE.SphereGeometry(0.15, 14, 10)),
    beanie: geo(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
    hood: geo(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
    arm: geo(new THREE.CapsuleGeometry(0.065, 0.42, 3, 8)),
    hand: geo(new THREE.SphereGeometry(0.07, 8, 6)),
    cap: geo(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14)),
    visor: geo(new THREE.BoxGeometry(0.3, 0.03, 0.16)),
    bag: geo(new THREE.SphereGeometry(1, 18, 14)),
    tie: geo(new THREE.ConeGeometry(0.5, 1, 10)),
    knot: geo(new THREE.TorusGeometry(0.5, 0.18, 6, 12)),
    patch: geo(new THREE.CircleGeometry(1, 16)),
    brim: geo(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 16)),
    bucket: geo(new THREE.CylinderGeometry(0.15, 0.19, 0.14, 14)),
    lens: geo(new THREE.BoxGeometry(0.11, 0.05, 0.02)),
    chain: geo(new THREE.TorusGeometry(0.15, 0.018, 6, 18)),
    coat: geo(new THREE.CylinderGeometry(0.27, 0.31, 0.5, 12)),
    collar: geo(new THREE.BoxGeometry(0.34, 0.1, 0.08)),
    tieG: geo(new THREE.BoxGeometry(0.06, 0.3, 0.02)),
  };

  function makeHuman(o) {
    const mat = (c) => (o.ghost ? new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.8 }) : colorMat(c));
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    const legs = [-0.12, 0.12].map((sx) => {
      const p = new THREE.Group();
      p.position.set(sx, 0.9, 0);
      const l = mesh(humanGeo.leg, mat(o.pants), 0, -0.43, 0);
      if (o.shorts) { l.scale.y = 0.5; l.position.y = -0.22; const k = mesh(humanGeo.leg, mat(o.skin), 0, -0.65, 0); k.scale.set(0.8, 0.5, 0.8); p.add(k); }
      const s = mesh(humanGeo.shoe, mat(o.shoes || "#17181b"), 0, -0.86, -0.05);
      if (o.boots) { s.scale.set(1.05, 2.2, 1); s.position.y = -0.8; }
      p.add(l, s);
      inner.add(p);
      return p;
    });
    const torso = new THREE.Group();
    torso.position.y = 0.9;
    inner.add(torso);
    const body = mesh(humanGeo.torso, mat(o.top), 0, 0.36, 0);
    body.scale.set(1.05, 1, 0.72);
    torso.add(body);
    const head = mesh(humanGeo.head, mat(o.skin), 0, 0.83, 0);
    torso.add(head);
    const hat = o.cop ? "cop" : o.hat || "beanie";
    if (hat === "cop") {
      torso.add(mesh(humanGeo.cap, mat("#16213f"), 0, 0.95, 0));
      torso.add(mesh(humanGeo.visor, mat("#0c1226"), 0, 0.9, -0.14));
    } else if (hat === "beanie") torso.add(mesh(humanGeo.beanie, mat(o.hatColor || "#1c1d21"), 0, 0.86, 0));
    else if (hat === "cap") { torso.add(mesh(humanGeo.beanie, mat(o.hatColor), 0, 0.87, 0)); torso.add(mesh(humanGeo.visor, mat(o.hatColor), 0, 0.89, -0.16)); }
    else if (hat === "bucket") { torso.add(mesh(humanGeo.bucket, mat(o.hatColor), 0, 0.97, 0)); torso.add(mesh(humanGeo.brim, mat(o.hatColor), 0, 0.91, 0)); }
    const look = o.look || (o.cop ? "jacket" : "hoodie");
    if (look === "hoodie" && !o.cop) {
      const hood = mesh(humanGeo.hood, mat(o.top), 0, 0.62, 0.06);
      hood.rotation.x = 0.5;
      torso.add(hood);
    }
    if (look === "coat" || look === "puffer") { const c = mesh(humanGeo.coat, mat(o.top), 0, 0.05, 0); if (look === "puffer") c.scale.set(1.12, 1, 1.05); torso.add(c); if (look === "puffer") body.scale.set(1.2, 1.05, 0.9); }
    if (look === "suit" || look === "jacket") torso.add(mesh(humanGeo.collar, mat(look === "suit" ? "#f2efe8" : o.top), 0, 0.66, -0.16));
    if (look === "suit") torso.add(mesh(humanGeo.tieG, mat("#1b1b1f"), 0, 0.46, -0.19));
    if (o.glasses) for (const sx of [-0.06, 0.06]) torso.add(mesh(humanGeo.lens, mat(o.glasses === "specs" ? "#c9a227" : "#0b0c0e"), sx, 0.85, -0.14));
    if (o.chain) { const ch = mesh(humanGeo.chain, mat("#e8c25a"), 0, 0.6, -0.05); ch.rotation.x = 1.25; torso.add(ch); }
    const arms = [-0.31, 0.31].map((sx) => {
      const p = new THREE.Group();
      p.position.set(sx, 0.6, 0);
      p.add(mesh(humanGeo.arm, mat(o.top), 0, -0.26, 0));
      p.add(mesh(humanGeo.hand, mat(o.skin), 0, -0.55, 0));
      torso.add(p);
      return p;
    });
    let bag = null;
    if (o.bag) {
      bag = new THREE.Group();
      const sack = mesh(humanGeo.bag, o.ghost ? mat("#b08b57") : M.burlap);
      const tie = mesh(humanGeo.tie, o.ghost ? mat("#6f5430") : M.rope, 0, 1.05, 0);
      tie.scale.set(0.6, 0.5, 0.6);
      tie.rotation.x = Math.PI;
      const knot = mesh(humanGeo.knot, o.ghost ? mat("#6f5430") : M.rope, 0, 1.2, 0);
      knot.scale.setScalar(0.35);
      const patch = mesh(humanGeo.patch, o.ghost ? mat("#e0b43a") : M.gold, 0.3, -0.1, 0.92);
      patch.scale.setScalar(0.28);
      bag.add(sack, tie, knot, patch);
      torso.add(bag);
    }
    if (!o.ghost) root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    return { root, inner, legs, torso, arms, bag };
  }

  function pose(h, phase, air, slide, fill) {
    const s = Math.sin(phase);
    if (slide) {
      h.inner.position.y = -0.5;
      h.torso.rotation.x = 0.95;
      h.legs.forEach((l) => { l.rotation.x = -1.35; });
      h.arms.forEach((a, i) => { a.rotation.x = -0.4 + (i ? 0.2 : -0.2); });
    } else if (air) {
      h.inner.position.y = 0;
      h.torso.rotation.x = -0.15;
      h.legs[0].rotation.x = -0.9; h.legs[1].rotation.x = 0.5;
      h.arms[0].rotation.x = 1.6; h.arms[1].rotation.x = -0.6;
    } else {
      h.inner.position.y = Math.abs(Math.cos(phase)) * 0.07;
      h.torso.rotation.x = -0.18;
      h.legs[0].rotation.x = s * 0.85; h.legs[1].rotation.x = -s * 0.85;
      h.arms[0].rotation.x = -s * 0.9; h.arms[1].rotation.x = s * 0.9;
    }
    if (h.bag) {
      const f = Math.min(fill, 1.6);
      const r = 0.2 + 0.34 * Math.pow(f, 0.8);
      h.bag.scale.set(r * 1.05, r, r * 0.95);
      h.bag.position.set(0, 0.5 + r * 0.45, 0.18 + r * 0.8);
    }
  }

  let hero = null, heroSkin = null;
  function ensureHero(top) {
    if (hero && heroSkin === top) return hero;
    if (hero) scene.remove(hero.root);
    hero = makeHuman({ top, pants: "#2b2e36", skin: "#3a2a20", bag: true });
    heroSkin = top;
    scene.add(hero.root);
    return hero;
  }
  const cop = makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#2a2018", cop: true });
  cop.root.visible = false;
  scene.add(cop.root);

  const ghostRigs = [];
  function nameSprite(text) {
    const t = tex(256, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.font = '600 30px "Golos Text", sans-serif';
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "rgba(0,0,0,0.55)"; g.fillText(text, w / 2 + 2, h / 2 + 2);
      g.fillStyle = "#fff"; g.fillText(text, w / 2, h / 2);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
    s.scale.set(2.2, 0.55, 1);
    s.position.y = 2.5;
    return s;
  }
  function setGhosts(list) {
    for (const g of ghostRigs) scene.remove(g.root);
    ghostRigs.length = 0;
    for (const gh of list) {
      const h = makeHuman({ top: gh.color, pants: "#555b66", skin: "#888", bag: true, ghost: true });
      h.root.add(nameSprite(gh.nick));
      h.root.visible = false;
      scene.add(h.root);
      ghostRigs.push(h);
    }
  }

  // частицы
  const partGeo = geo(new THREE.BoxGeometry(0.14, 0.14, 0.03));
  const smokeGeo = geo(new THREE.SphereGeometry(0.5, 8, 6));
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0xcfcfcf, transparent: true, opacity: 0.5, depthWrite: false });
  const partPool = [];
  function partMesh(i, smoke, color) {
    let p = partPool[i];
    if (!p) { p = new THREE.Mesh(partGeo, M.gold); scene.add(p); partPool[i] = p; }
    p.geometry = smoke ? smokeGeo : partGeo;
    p.material = smoke ? smokeMat : color === "#4cc178" ? M.cash : M.gold;
    p.visible = true;
    return p;
  }

  const drone = new THREE.Group();
  {
    const body = mesh(new THREE.BoxGeometry(0.7, 0.2, 0.7), M.darkMetal);
    drone.add(body);
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
      const arm = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 12), M.metal, x, 0.12, z);
      drone.add(arm);
    }
    drone.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), M.bulb, 0, -0.14, 0));
    const cone = mesh(new THREE.ConeGeometry(1.3, 8.6, 20, 1, true), M.beam, 0, -4.4, 0);
    drone.add(cone);
    const spot = mesh(new THREE.CircleGeometry(1.25, 24), M.beamSpot, 0, -8.65, 0);
    spot.rotation.x = -Math.PI / 2;
    drone.add(spot);
    drone.visible = false;
    scene.add(drone);
  }

  // ───────── кадр ─────────
  const live = new Map();
  let camX = 0;

  let SW = 1, SH = 1;
  const pv = new THREE.Vector3();
  function project(x, y, z) {
    pv.set(x, y, z).project(camera);
    return { x: (pv.x * 0.5 + 0.5) * SW, y: (-pv.y * 0.5 + 0.5) * SH };
  }

  function resize(w, h) {
    SW = w; SH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = THREE.MathUtils.degToRad(24);
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / camera.aspect)), 48, 82);
    camera.updateProjectionMatrix();
  }

  function render(v) {
    const dist = v.dist;
    const di = G.districtIndex(dist);
    const D = G.DISTRICTS[di];
    const P0 = G.DISTRICTS[Math.max(0, di - 1)];
    const k = di > 0 ? Math.min(1, (dist - D.from) / 80) : 1;
    const skyTop = mix(rgb(P0.sky[0]), rgb(D.sky[0]), k);
    const skyBot = mix(rgb(P0.sky[1]), rgb(D.sky[1]), k);
    paintSky(skyTop, skyBot);
    scene.fog.color.copy(tc(skyBot));
    hemi.color.copy(tc(mix(skyTop, [200, 210, 255], 0.55)));
    hemi.groundColor.copy(tc(rgb(D.ground)));
    const sunI = P0.sun + (D.sun - P0.sun) * k;
    const night = P0.night + (D.night - P0.night) * k;
    sun.intensity = sunI;
    sun.color.copy(tc(mix(rgb(P0.sunColor), rgb(D.sunColor), k)));
    hemi.intensity = 0.7 + sunI * 0.2 + night * 1.1;
    for (const m of facadeMats.values()) m.emissiveIntensity = 0.1 + night * 0.75;
    M.bulb.emissiveIntensity = 0.4 + night * 2.5;
    M.walk.color.copy(tc(rgb(D.walk)));
    M.ground.color.copy(tc(rgb(D.ground)));

    const pz = -dist;
    const px = v.player ? v.player.x : 0;
    camX += (px * 0.55 - camX) * 0.15;
    camera.position.set(camX, 4.1, pz + 6.6);
    camera.lookAt(camX * 0.8, 0.9, pz - 10);

    glow.intensity = night * 60;
    glow.position.set(camX, 6, pz - 3);
    sun.position.set(-7, 20, pz + 4);
    sun.target.position.set(0, 0, pz - 8);

    const mid = pz - VIEW / 2 + 12;
    road.position.z = mid;
    roadTex.offset.y = (dist / 8) % 1;
    walkTex.offset.y = (dist / 2.6) % 1;
    for (const [w, c] of walks) { w.position.z = mid; c.position.z = mid; }
    groundPlane.position.z = mid;

    // дома
    const j0 = Math.floor((dist - 12) / SLOT), j1 = Math.floor((dist + VIEW) / SLOT);
    const want = new Set();
    for (let j = j0; j <= j1; j++) for (const side of [-1, 1]) {
      const key = j * 2 + (side > 0 ? 1 : 0);
      want.add(key);
      if (!buildings.has(key)) buildings.set(key, makeBuilding(j, side));
    }
    for (const [key, g] of buildings) if (!want.has(key)) { disposeGroup(g); buildings.delete(key); }
    // фонари
    const k0 = Math.floor((dist - 12) / LAMP), k1 = Math.floor((dist + VIEW) / LAMP);
    const wantL = new Set();
    for (let q = k0; q <= k1; q++) for (const side of [-1, 1]) {
      const key = q * 2 + (side > 0 ? 1 : 0);
      wantL.add(key);
      if (!lamps.has(key)) lamps.set(key, makeLamp(q, side));
    }
    for (const [key, g] of lamps) if (!wantL.has(key)) { scene.remove(g); lamps.delete(key); }

    // предметы
    const seen = new Set();
    if (v.player) {
      const fill = v.fill;
      const t = v.now / 1000;
      const c0 = Math.floor((dist - 10) / G.CHUNK), c1 = Math.floor((dist + VIEW) / G.CHUNK);
      const flash = Math.floor(v.now / 140) % 2;
      M.flashRed.emissiveIntensity = flash ? 3 : 0.2;
      M.flashBlue.emissiveIntensity = flash ? 0.2 : 3;
      const lists = [];
      for (let ci = Math.max(0, c0); ci <= c1; ci++) lists.push(G.chunk(ci));
      lists.push(v.dyn || []);
      for (const list of lists) {
        for (const it of list) {
          if (it.taken) continue;
          const ahead = it.d - dist;
          if (ahead + (it.len || 0) < -9 || ahead > VIEW - 10) continue;
          let m = live.get(it);
          if (!m) { m = buildItem(it); scene.add(m); live.set(it, m); }
          seen.add(it);
          const x = it.t === "stash" ? 0 : G.laneX(it.lane);
          m.position.set(x, 0, -(it.d + (it.len ? it.len / 2 : 0)));
          if (it.t === "mark") {
            const rig = m.userData.rig;
            m.position.x += it.fled ? (it.lane === 0 ? -1 : 1) * Math.min(4, (it.side || 0) * 1.6) : 0;
            m.userData.handbag.visible = !it.robbed;
            pose(rig, t * (it.fled ? 14 : 6) + it.d, false, false, 0);
            if (!it.fled) { rig.legs[0].rotation.x *= 0.5; rig.legs[1].rotation.x *= 0.5; rig.arms[0].rotation.x *= 0.4; rig.arms[1].rotation.x = 0.1; rig.torso.rotation.x = 0; }
          } else if (!it.len) {
            const spin = m.children[1];
            spin.position.y = 0.6 + (it.y || 0) + Math.sin(t * 3 + it.d) * 0.08;
            spin.rotation.y = t * 3 + it.d;
          }
          if (it.t === "narrow") {
            const s = m.children.find((o) => o.userData.sign);
            s.material = fill < 0.5 ? M.signOk : M.signBad;
          }
        }
      }
    }
    for (const [it, m] of live) if (!seen.has(it)) { scene.remove(m); live.delete(it); }

    // герой
    const h = ensureHero(v.skinColor);
    if (v.player) {
      const r = v.player;
      h.root.position.set(r.x, r.y, pz);
      pose(h, r.phase, r.y > 0.05, r.slide > 0, v.fill);
      h.root.visible = !(r.inv > 0 && Math.floor(r.inv * 12) % 2 === 0);
    } else {
      h.root.position.set(0, 0, pz);
      h.root.visible = true;
      pose(h, v.demoPhase, false, false, 0.35);
    }

    // коп
    if (v.player && v.player.gap < 26) {
      const r = v.player;
      const q = Math.max(0, Math.min(1, 1 - r.gap / 26));
      const back = 6.5 - 5.2 * q;
      const cx = r.x + (r.x > 0.5 ? -1.3 : 1.3);
      cop.root.visible = true;
      cop.root.position.set(cx, 0, pz + back);
      pose(cop, v.now / 1000 * 16, false, false, 0);
      cop.arms[0].rotation.x = 1.3 + q * 0.4;
      const on = Math.floor(v.now / 160) % 2;
      siren.color.set(on ? 0xff2a2a : 0x2f5bff);
      siren.intensity = 6 + 14 * q;
      siren.position.set(cx, 2.6, pz + back);
    } else {
      cop.root.visible = false;
      siren.intensity = 0;
    }

    if (v.drone != null) {
      drone.visible = true;
      drone.position.set(v.drone, 8.7 + Math.sin(v.now / 300) * 0.15, pz);
      drone.rotation.y = v.now / 900;
    } else drone.visible = false;

    // призраки
    ghostRigs.forEach((g, i) => {
      const s = v.ghosts[i];
      if (!s) { g.root.visible = false; return; }
      const ahead = s.d - dist;
      g.root.visible = ahead > 1.5 && ahead < 90;
      if (!g.root.visible) return;
      g.root.position.set(s.x, s.st === 1 ? 0.8 : 0, -s.d);
      pose(g, v.now / 1000 * 14, s.st === 1, s.st === 2, 0.3);
    });

    // частицы
    let n = 0;
    for (const p of v.particles) {
      const m = partMesh(n++, p.smoke, p.color);
      m.position.set(p.x, p.y, -p.d);
      if (p.smoke) m.scale.setScalar(0.8 + (1.4 - p.life) * 1.5);
      else { m.scale.setScalar(1); m.rotation.set(p.life * 9, p.life * 7, 0); }
    }
    for (let i = n; i < partPool.length; i++) partPool[i].visible = false;

    renderer.render(scene, camera);
  }

  return { render, resize, setGhosts, project, kit: { THREE, renderer, makeHuman, pose, facadeMat, colorMat, M, boxUV, CELLS } };
}
