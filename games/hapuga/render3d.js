// 3D-рендер Хапуги на Three.js. Логика игры живёт в game.js, сюда приходит только состояние кадра.
import * as THREE from "three";
import { createHumans } from "./human.js";
import { createTextures } from "./textures.js";
import { createSky } from "./cityart.js";
import { createCars } from "./carmesh.js";
import { CAR_SPECS } from "./city.js";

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

  const TX = createTextures(THREE, renderer);
  const cars3d = createCars(THREE, renderer, TX);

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

  // разметка поверх асфальта: 7.6 м в ширину, 8 м в длину на один повтор
  const roadTex = tex(512, 512, (g, w, h) => {
    const px = (m) => ((m + RH) / (RH * 2)) * w;
    g.fillStyle = "#e9e4d6";
    for (const lx of [-1.2, 1.2]) g.fillRect(px(lx) - 4, 0, 8, h * 0.4);
    g.fillRect(px(-RH + 0.25) - 4, 0, 8, h);
    g.fillRect(px(RH - 0.25) - 4, 0, 8, h);
    // краска стёрта: выгрызаем пятна
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; const r = 1 + Math.random() * 3; g.fillRect(Math.random() * w, Math.random() * h, r, r * 2); }
  });
  roadTex.repeat.set(1, VIEW / 8);

  // фасад: 4×4 окна, одна ячейка = 3 м
  const CELLS = 4;
  // окно в своей ячейке: наличник, подоконник, рама, стекло с отражением неба и шторы
  const win = [0.24, 0.2, 0.52, 0.62];
  const facadeTex = tex(1024, 1024, (g, w, h) => {
    const c = w / CELLS;
    g.fillStyle = "#e6e2da"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < CELLS; y++) {
      // поясок между этажами
      g.fillStyle = "rgba(255,255,255,0.45)"; g.fillRect(0, y * c + 2, w, 7);
      g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, y * c + 9, w, 5);
      const gr = g.createLinearGradient(0, y * c + 14, 0, y * c + 40); gr.addColorStop(0, "rgba(0,0,0,0.16)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, y * c + 14, w, 26);
      for (let x = 0; x < CELLS; x++) {
        const X = (x + win[0]) * c, Y = (y + win[1]) * c, W = win[2] * c, H = win[3] * c, r = (x * 7 + y * 13) % 5;
        g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(X - 12, Y - 8, W + 30, H + 26);
        g.fillStyle = "#f4f1ea"; g.fillRect(X - 14, Y - 14, W + 28, H + 24); // наличник
        g.fillStyle = "#fffdf8"; g.fillRect(X - 20, Y - 24, W + 40, 12); g.fillRect(X - 20, Y + H + 6, W + 40, 10);
        g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(X - 18, Y + H + 16, W + 36, 5); g.fillRect(X - 16, Y - 12, W + 32, 4);
        g.fillStyle = "#3a3f46"; g.fillRect(X - 3, Y - 3, W + 6, H + 6);
        const gl = g.createLinearGradient(X, Y, X + W * 0.4, Y + H);
        gl.addColorStop(0, "#8fa6bc"); gl.addColorStop(0.35, "#56687c"); gl.addColorStop(0.6, "#2b333e"); gl.addColorStop(1, "#1a1f27");
        g.fillStyle = gl; g.fillRect(X, Y, W, H);
        if (r < 3) { g.fillStyle = r ? "rgba(222,216,202,0.42)" : "rgba(190,160,120,0.4)"; g.fillRect(X, Y, W * 0.24, H); g.fillRect(X + W * 0.76, Y, W * 0.24, H); g.fillStyle = "rgba(0,0,0,0.12)"; for (let k = 0; k < 4; k++) { g.fillRect(X + k * W * 0.06 + 3, Y, 3, H); g.fillRect(X + W * 0.77 + k * W * 0.06, Y, 3, H); } }
        g.fillStyle = "#e9e5dc"; const f = 7;
        g.fillRect(X, Y, f, H); g.fillRect(X + W - f, Y, f, H); g.fillRect(X, Y, W, f); g.fillRect(X, Y + H - f, W, f); g.fillRect(X + W / 2 - 4, Y, 8, H); g.fillRect(X, Y + H * 0.3, W, 7);
        g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(X, Y, W, 9);
        if (r === 4) { g.fillStyle = "#e4e2dc"; g.fillRect(X + W + 22, Y + H * 0.55, 44, 34); g.fillStyle = "#8b8d90"; g.beginPath(); g.arc(X + W + 38, Y + H * 0.55 + 17, 12, 0, 7); g.fill(); g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(X + W + 22, Y + H * 0.55 + 34, 44, 5); }
      }
    }
  });
  const litTex = tex(512, 512, (g, w, h) => {
    const c = w / CELLS;
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) {
      if (Math.random() < 0.45) continue;
      const X = (x + win[0]) * c, Y = (y + win[1]) * c, W = win[2] * c, H = win[3] * c;
      const gr = g.createRadialGradient(X + W / 2, Y + H * 0.2, 4, X + W / 2, Y + H * 0.4, H);
      const warm = Math.random() < 0.75; gr.addColorStop(0, warm ? "#ffe2ae" : "#e4efff"); gr.addColorStop(1, warm ? "#b8783a" : "#7f97b8");
      g.fillStyle = gr; g.fillRect(X, Y, W, H);
      g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(X, Y, W * 0.2, H); g.fillRect(X + W * 0.8, Y, W * 0.2, H);
      g.fillStyle = "#1a1510"; g.fillRect(X + W / 2 - 2, Y, 4, H); g.fillRect(X, Y + H * 0.3, W, 4);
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
    road: TX.mat("asphalt", { color: "#dde3ea", gain: 1.45, stoch: true, two: "asphalt2" }),
    lines: std({ map: roadTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    walk: TX.mat("slab", { cells: [5, 5], macro: 0.5, plax: 0.02 }),
    curb: TX.mat("granite", { color: "#8f8b86" }), plinth: TX.mat("granite", { color: "#6f6a66" }), cornice: TX.mat("stucco", { color: "#e4dfd4" }),
    ground: TX.mat("asphalt2", { stoch: true, gain: 1.4 }),
    redWhite: TX.mat("plaster", { uv: true, size: 0.4, nk: 0.35, rough: 0.7, base: { map: redWhite } }),
    yellowBlack: TX.mat("plaster", { uv: true, size: 0.4, nk: 0.35, rough: 0.7, base: { map: yellowBlack } }),
    metal: std({ color: 0x5d616b, metalness: 0.5, roughness: 0.5 }),
    darkMetal: std({ color: 0x2b2d33, metalness: 0.4, roughness: 0.5 }),
    wood: TX.mat("deck", { gain: 1.7, color: "#ffe6c4", size: 1.1, nk: 1.2 }),
    glass: std({ color: 0x1d2530, metalness: 0.3, roughness: 0.15 }),
    tire: std({ color: 0x18181b, roughness: 0.95 }),
    tail: std({ color: 0x550000, emissive: 0xff2a1a, emissiveIntensity: 1.6 }),
    plate: std({ color: 0xf2efe6 }),
    gold: std({ color: 0xffc935, metalness: 0.25, roughness: 0.3, emissive: 0x8a5a00, emissiveIntensity: 0.55 }),
    leather: std({ color: 0x6b3e22, roughness: 0.6 }),
    phone: std({ color: 0x15161a, roughness: 0.3 }),
    screen: std({ color: 0x0b1d33, emissive: 0x4aa3ff, emissiveIntensity: 1.2 }),
    cash: std({ color: 0x4cc178 }),
    burlap: TX.mat("wool", { uv: true, size: 0.14, color: "#b08b57", nk: 1.5, macro: 0 }),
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
      const hs = {}; new THREE.Color(hex).getHSL(hs); // краска на домах бледнее, чем на плакате
      m = TX.mat(facadeMats.size % 3 === 2 ? "brick" : "stucco", { color: "#" + new THREE.Color().setHSL(hs.h, hs.s * 0.55, hs.l * 0.75 + 0.2).getHexString(), nk: 0.7, macro: 0.55, detail: 0.8, base: { map: facadeTex, emissive: 0xffffff, emissiveMap: litTex, emissiveIntensity: 0.2 } });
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
  const lines = new THREE.Mesh(road.geometry, M.lines);
  lines.rotation.x = -Math.PI / 2; lines.position.y = 0.012; lines.receiveShadow = true;
  scene.add(lines);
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
  const sky = createSky(THREE, TX);
  scene.add(sky.dome);
  scene.background = new THREE.Color("#bcd6ee");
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
    for (const [y, hh, k] of [[h + 0.1, 0.4, 0.5], [0.45, 0.9, 0.12]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(depth + k, hh, len + k), y > 1 ? M.cornice : M.plinth);
      b.position.set(mesh.position.x, y, mesh.position.z); b.castShadow = y > 1; grp.add(b);
    }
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
  const clothMats = [];
  const blobShadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });

  const cast = (m) => { m.castShadow = true; return m; };
  function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }

  function car(S, color, cop = false) {
    const c = cars3d.build(S, color, { cop, still: true, lodDist: 26 });
    c.g.traverse((o) => { if (o.isMesh) shared.add(o.geometry); });
    return c.g;
  }
  function buildItem(it) {
    const g = new THREE.Group();
    if (it.t === "low") {
      g.add(cast(mesh(GE.barrier, M.redWhite, 0, 0.55, 0)));
      g.add(mesh(GE.foot, M.darkMetal, -0.8, 0.075, 0), mesh(GE.foot, M.darkMetal, 0.8, 0.075, 0));
    } else if (it.t === "high") {
      g.add(cast(mesh(GE.post, M.metal, -1.1, 1.15, 0)), cast(mesh(GE.post, M.metal, 1.1, 1.15, 0)));
      g.add(cast(mesh(GE.bar, M.yellowBlack, 0, 1.68, 0)));
    } else if (it.t === "car") {
      const kinds = ["solaris", "sedan", "bmw", "camry", "mini", "kruzak", "niva", "gelik"], id = kinds[Math.abs(Math.round((it.d || it.z || 0) * 7 + (it.x || 0) * 3)) % kinds.length];
      g.add(car(CAR_SPECS[id], it.color || "#3a6ea5"));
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
        const c = mesh(GE.cloth, clothMats[i] || (clothMats[i] = TX.mat("jersey", { color: cols[i], nk: 1.2 })), -0.8 + i * 0.32, 1.55, 0);
        c.rotation.z = (i % 2 ? 1 : -1) * 0.05;
        c.castShadow = true;
        g.add(c);
      }
    } else if (it.t === "cop") {
      g.add(car(CAR_SPECS.police, null, true));
      g.add(mesh(GE.lightbar, M.flashRed, -0.35, 1.62, 0.1), mesh(GE.lightbar, M.flashBlue, 0.35, 1.62, 0.1));
      g.rotation.y = 0.35;
    } else if (it.t === "mark") {
      const h = makeHuman({ top: it.look.top, pants: it.look.pants, skin: ["#e8c4a8", "#d9a882", "#c08a64", "#8a5a3c"][humanSeed % 4], look: ["tee", "jacket", "hoodie", "coat"][humanSeed % 4] });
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

  // люди — скелетные меши из human.js; мешок для героя берётся отсюда
  const HUM = createHumans(THREE, TX);
  const bagMats = { geo: humanGeo, burlap: M.burlap, rope: M.rope, gold: M.gold };
  let humanSeed = 0;
  function makeHuman(o) {
    return HUM.make({ seed: humanSeed++, ...o, bagMats: o.bag ? (o.ghost ? { geo: humanGeo, burlap: colorMat("#b08b57"), rope: colorMat("#6f5430"), gold: colorMat("#e0b43a") } : bagMats) : null });
  }
  const pose = HUM.pose;

  let hero = null, heroSkin = null;
  function ensureHero(top) {
    if (hero && heroSkin === top) return hero;
    if (hero) scene.remove(hero.root);
    hero = makeHuman({ top, pants: "#2b2e36", skin: "#e2b48f", hair: "#3a2516", hairStyle: "short", look: "hoodie", bag: true, lodDist: 90 });
    heroSkin = top;
    scene.add(hero.root);
    return hero;
  }
  const cop = makeHuman({ top: "#24335e", pants: "#1a2444", skin: "#d9a882", cop: true, look: "uniform", shoeLook: "shoes", shoes: "#111" });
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
      const h = makeHuman({ top: gh.color, pants: "#555b66", skin: "#c9c9c9", look: "hoodie", bag: true, ghost: true });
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

  // дорога, стены и ткани грузятся сразу, городские материалы — когда откроется город
  TX.start(["asphalt", "asphalt2", "slab", "stucco"]);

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
    scene.background.copy(tc(skyBot));
    TX.U.uHor.value.copy(tc(skyBot)); TX.U.uZen.value.copy(tc(skyTop));
    scene.fog.color.copy(tc(skyBot));
    hemi.color.copy(tc(mix(skyTop, [200, 210, 255], 0.55)));
    hemi.groundColor.copy(tc(rgb(D.ground)));
    const sunI = P0.sun + (D.sun - P0.sun) * k;
    const night = P0.night + (D.night - P0.night) * k;
    sun.intensity = sunI;
    sun.color.copy(tc(mix(rgb(P0.sunColor), rgb(D.sunColor), k)));
    hemi.intensity = 1.05 + sunI * 0.28 + night * 1.1;
    for (const m of facadeMats.values()) m.emissiveIntensity = 0.1 + night * 0.75;
    M.bulb.emissiveIntensity = 0.4 + night * 2.5;
    // плитка с фотографии темнее ровной заливки: подтягиваем до цвета района
    M.walk.color.copy(tc(rgb(D.walk))).multiplyScalar(2.1);
    M.ground.color.copy(tc(rgb(D.ground))).multiplyScalar(5);
    TX.U.uTime.value = performance.now() / 1000; TX.U.uNight.value = night; TX.U.uWet.value = 0; TX.U.uSnow.value = 0;
    TX.U.uSun.value.set(-7, 20, 12).normalize(); sky.skyU.uDay.value = 1 - night; sky.skyU.uMoon.value.set(-0.3, 0.55, -0.78).normalize(); sky.skyU.uSunC.value.copy(sun.color);
    cars3d.setEnv(1 - night * 0.85, night);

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
    lines.position.z = mid;
    roadTex.offset.y = (dist / 8) % 1;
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

  return { render, resize, setGhosts, project, kit: { THREE, renderer, makeHuman, pose, facadeMat, colorMat, M, boxUV, CELLS, TX, cars3d, crowdKit: HUM.crowdKit, makeArm: HUM.arm } };
}
