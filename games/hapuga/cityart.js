// Картинка города: свет и время суток, текстуры земли, процедурные фасады, деревья, фонари.
// Фасады рисует шейдер: окна, кирпич, карнизы и витрины считаются по метрам стены,
// поэтому дом любого размера выглядит правильно и всё здание рисуется одним мешем на кусок.

const FACADE_GLSL = /* glsl */ `
float fh1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// u — метры вдоль стены, v — высота над землёй, Wd — длина стены, Hs — верх здания, base — низ, fhO — высота этажа (0 — по стилю)
void facade(inout vec3 col, inout vec3 em, inout float gl, vec3 n, float u, float vabs, float Wd, float Hs, vec2 rp, float re, float base, float fhO, bool poly) {
  int st = int(vFac.x + 0.5);
  float gfl = vFac.y, sd = vFac.z;
  vec3 wall = col;
  if (n.y > 0.5) {
    if (poly) { col = col * (0.82 + 0.3 * fh1(floor(rp * 1.1) + sd)); return; }
    col = mix(vec3(0.29, 0.29, 0.3), vec3(0.38, 0.37, 0.35), fh1(floor(rp * 1.3) + sd));
    if (re < 0.45) col = wall * 0.85;
    return;
  }
  if (n.y < -0.5) { col *= 0.4; return; }
  float H = Hs - base;
  float v = vabs - base;
  float vv = vabs;
  float fh = 3.0, bay = 2.8, wx = 0.26, wy0 = 0.28, wy1 = 0.8;
  if (st == 0) { fh = 2.8; bay = 2.6; wx = 0.24; wy0 = 0.32; wy1 = 0.78; }
  else if (st == 2) { fh = 3.6; bay = 3.1; wx = 0.27; wy0 = 0.22; wy1 = 0.8; }
  else if (st == 3) { fh = 3.3; bay = 3.6; wx = 0.06; wy0 = 0.18; wy1 = 0.86; }
  else if (st == 4) { fh = 3.8; bay = 1.6; wx = 0.02; wy0 = 0.0; wy1 = 1.0; }
  else if (st == 5) { fh = 4.2; bay = 3.3; wx = 0.3; wy0 = 0.2; wy1 = 0.84; }
  else if (st == 6) { fh = 4.0; bay = 3.6; wx = 0.1; wy0 = 0.14; wy1 = 0.86; }
  else if (st == 7) { fh = 3.8; bay = 2.0; wx = 0.18; wy0 = 0.04; wy1 = 0.97; }
  else if (st == 8) { fh = 3.2; bay = 3.2; wx = 0.3; wy0 = 0.18; wy1 = 0.84; }
  else if (st == 9) { fh = 3.2; bay = 3.0; wx = 0.3; wy0 = 0.26; wy1 = 0.76; }
  if (fhO > 0.5) fh = fhO;
  float nb = max(1.0, floor(Wd / bay + 0.3));
  float bw = Wd / nb;
  float bi = floor(u / bw), fu = fract(u / bw);
  float fi = floor(vv / fh), fv = fract(vv / fh);
  float topBand = H - (st == 4 ? 0.3 : (st == 2 || st == 5) ? 1.2 : 0.8);
  bool edge = st != 4 && st != 7 && (u < 0.45 || u > Wd - 0.45);
  // стена
  if (st == 1 || st == 6 || (st == 9 && fi < 0.5)) {
    float by = vv / (st == 9 ? 0.5 : 0.26);
    float bx = u / (st == 9 ? 0.9 : 0.55) + 0.5 * mod(floor(by), 2.0);
    float mortar = (fract(by) < 0.1 || fract(bx) < 0.05) ? 1.0 : 0.0;
    col = wall * (0.86 + 0.2 * fh1(vec2(floor(bx), floor(by)) + sd));
    col = mix(col, vec3(0.78, 0.75, 0.7), mortar * 0.5);
    if (st == 9) col = mix(col, vec3(0.55, 0.54, 0.52), 0.5);
  } else if (st == 9) {
    col = vec3(0.42, 0.28, 0.17) * (0.85 + 0.25 * fh1(vec2(floor(vv / 0.28), floor(u / 4.0)) + sd));
    if (fract(vv / 0.28) < 0.08) col *= 0.7;
  } else if (st == 0) {
    col = wall * (0.97 + 0.06 * fh1(vec2(floor(u / (bw * 2.0)), fi) + sd));
    if (fv < 0.03 || fract(u / (bw * 2.0)) < 0.012) col = wall * 0.8;
  } else if (st == 2 || st == 5) {
    if (fi < 0.5 && fract(vv / 0.6) < 0.08) col = wall * 0.75;
    if (fv < 0.07 && mod(fi, 3.0) < 0.5) col = wall * 1.15;
    if (st == 5 && (fu < 0.07 || fu > 0.93)) col = wall * 1.12;
  } else if (st == 3) {
    if (fv < wy0 || fv > wy1) col = mix(wall, vec3(0.2, 0.21, 0.23), 0.3);
  } else if (st == 7) {
    if (fu < 0.18 || fu > 0.82) col = wall * 1.1;
  }
  if (v > topBand) { col = wall * ((st == 2 || st == 5) ? 1.18 : 0.9); edge = true; }
  else if (edge) col = (st == 1 || st == 6) ? col * 0.92 : wall * 1.06;
  // первый этаж: витрины или тёмный цоколь
  bool shop = gfl > 0.5 && gfl < 1.5 && fi < 0.5 && base < 0.1;
  bool dark = gfl > 1.5 && fi < 0.5 && base < 0.1;
  if (dark) col = wall * 0.55 * (0.9 + 0.1 * fh1(floor(vec2(u, vv) * 2.0)));
  float a0 = wx, a1 = 1.0 - wx, b0 = wy0, b1 = wy1;
  if (shop) { a0 = 0.05; a1 = 0.95; b0 = 0.06; b1 = 0.74; }
  if (dark) { b0 = 0.45; b1 = 0.8; }
  bool inW = !edge && fu > a0 && fu < a1 && fv > b0 && fv < b1 && v < topBand;
  if (st == 4) inW = v < topBand && v > 0.3;
  if (inW && (st == 5 || st == 8) && !shop) {
    float dx = (fu - 0.5) / (0.5 - a0), dy = (fv - (b1 - 0.1)) / 0.1;
    if (fv > b1 - 0.1 && dx * dx + dy * dy > 1.0) inW = false;
  }
  if (shop && fv > 0.78 && fv < 0.95 && !edge) {
    vec3 sc = vec3(fh1(vec2(bi, sd)), fh1(vec2(sd, bi + 3.0)), fh1(vec2(bi + 7.0, sd + 1.0)));
    col = mix(vec3(0.15), sc, 0.8);
    em = col * (0.1 + uNight * 0.5);
    return;
  }
  if (st == 8 && !inW && fv > b0 && fv < b1 && ((fu > a0 - 0.12 && fu < a0) || (fu < a1 + 0.12 && fu > a1))) col = vec3(0.18, 0.32, 0.26);
  // московская отделка: наличники, сандрики над окнами, подоконники, межэтажные карнизы, руст, водостоки
  bool classic = (st == 2 || st == 5 || st == 1 || st == 0) && !shop && !dark;
  if (!inW && classic && v < topBand && !edge) {
    float tw = (st == 0 || st == 1) ? 0.0 : 0.1 / bw;   // ширина наличника в долях пролёта
    float th = 0.1 / fh;
    bool sideTrim = fv > b0 && fv < b1 && ((fu > a0 - tw && fu < a0) || (fu < a1 + tw && fu > a1));
    bool topTrim = fu > a0 - tw && fu < a1 + tw && fv > b1 && fv < b1 + th;
    bool sandrik = st != 0 && st != 1 && fu > a0 - tw - 0.06 / bw && fu < a1 + tw + 0.06 / bw && fv > b1 + th && fv < b1 + th + 0.12 / fh;
    bool sandShadow = st != 0 && st != 1 && fu > a0 - tw && fu < a1 + tw && fv > b1 + th + 0.12 / fh && fv < b1 + th + 0.2 / fh;
    bool sill = fu > a0 - tw - 0.04 / bw && fu < a1 + tw + 0.04 / bw && fv < b0 && fv > b0 - 0.07 / fh;
    bool sillShadow = fu > a0 - tw && fu < a1 + tw && fv < b0 - 0.07 / fh && fv > b0 - 0.2 / fh;
    vec3 trim = mix(wall, vec3(0.93, 0.91, 0.86), st == 5 || st == 2 ? 0.75 : 0.25);
    if (sideTrim || topTrim) col = trim;
    if (sandrik) col = trim * 1.04;
    if (sill) col = (st == 0 || st == 1) ? vec3(0.62, 0.62, 0.6) : trim;
    if (sandShadow || sillShadow) col *= 0.72;
    // карниз между этажами и тень под ним
    if ((st == 2 || st == 5) && fi > 0.5) {
      if (fv < 0.05) col = mix(col, trim, 0.8);
      else if (fv < 0.09) col *= 0.8;
    }
    // руст первого этажа
    if ((st == 2 || st == 5) && fi < 0.5 && vv > 0.35) {
      float ry = fract(vv / 0.42), rx = fract(u / 1.1 + 0.5 * mod(floor(vv / 0.42), 2.0));
      if (ry < 0.07) col *= 0.7; else if (rx < 0.02) col *= 0.78;
    }
    // цоколь
    if (vv < 0.55 && base < 0.1) col = mix(col, vec3(0.42, 0.41, 0.4), 0.75);
  }
  // водосточные трубы у углов
  if ((st == 2 || st == 5 || st == 1 || st == 8) && base < 0.1 && Wd > 8.0 && v < topBand) {
    float pu = min(abs(u - 0.75), abs(u - (Wd - 0.75)));
    if (pu < 0.07) col = mix(vec3(0.5, 0.52, 0.54), vec3(0.3, 0.32, 0.34), smoothstep(0.0, 0.07, pu));
    else if (pu < 0.11) col *= 0.82;
  }
  // карниз под крышей: светлая полка, ниже сухарики и тень
  if ((st == 2 || st == 5) && v > topBand - 0.5 && v <= topBand) {
    col = mix(wall, vec3(0.92, 0.9, 0.85), 0.6) * (fract(u / 0.32) < 0.5 ? 1.0 : 0.82);
    if (v < topBand - 0.36) col *= 0.7;
  }
  if (inW) {
    float frame = min(min(fu - a0, a1 - fu) * bw, min(fv - b0, b1 - fv) * fh);
    bool curtain = st == 4 || st == 7;
    float tran = b0 + (b1 - b0) * 0.7;
    bool mull = st == 4 ? (fract(u / 1.6) < 0.035 || fract(vv / fh) < 0.05) : (!shop && (abs(fu - 0.5) * bw < 0.035 || abs(fv - tran) * fh < 0.035));
    float h = fh1(vec2(bi + sd * 3.1, fi + sd));
    vec3 sky = mix(uSkyLo, uSkyHi, clamp(v / max(H, 1.0), 0.0, 1.0) * 0.6 + h * 0.25);
    col = curtain ? mix(sky, wall * 0.55, 0.35) : sky * 0.8;
    gl = curtain ? 1.0 : 0.6;
    float litP = mix(0.05, 0.42, uNight);
    if (shop) { col = vec3(0.35, 0.3, 0.22); em = vec3(1.0, 0.82, 0.55) * (0.18 + uNight * 0.6); gl = 0.3; }
    else if (h < litP) {
      vec3 warm = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), step(0.8, fh1(vec2(fi, bi + sd))));
      em = warm * (0.04 + uNight * 0.55) * (0.5 + 0.5 * h);
      col = mix(col, warm * 0.35, 0.5 * uNight);
    }
    // откос: стекло утоплено в стену, сверху и слева на нём тень
    if (!curtain && !shop && frame >= 0.07) {
      float rv = (b1 - fv) * fh, ru = (fu - a0) * bw;
      if (rv < 0.16 || ru < 0.1) { col *= 0.55; em *= 0.6; }
    }
    if (frame < 0.07 || mull) { col = curtain ? vec3(0.25, 0.27, 0.3) : (st == 0 || st == 3 || st == 7 ? vec3(0.88, 0.89, 0.9) : vec3(0.95, 0.93, 0.88)); em = vec3(0.0); gl = 0.0; }
  } else if (fv < b0 && fv > b0 - 0.05 && fu > a0 && fu < a1 && !edge && !shop && st != 4 && st != 3) {
    col *= 0.7;
  }
  if (st == 0 && !shop && fi > 0.5 && mod(bi, 2.0) < 0.5 && fu > a0 - 0.08 && fu < a1 + 0.08 && fv < b0 + 0.02 && v < topBand) col = wall * 1.12;
  col *= 0.72 + 0.28 * smoothstep(0.0, 1.5, vabs);
}
`;

export function createArt(THREE, renderer, scene) {
  const SRGB = THREE.SRGBColorSpace;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function tex(w, h, draw, rep = 1) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = SRGB;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    t.repeat.set(rep, rep);
    return t;
  }
  // детерминированный шум для текстур
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const speckle = (g, w, h, n, a, light = 0.5) => {
    for (let i = 0; i < n; i++) {
      const v = rnd() < light ? 255 : 0;
      g.fillStyle = `rgba(${v},${v},${v},${rnd() * a})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  };

  // ───────── земля ─────────
  const asphalt = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#3c3d42"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 50, 10 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); }
    speckle(g, w, h, 9000, 0.22);
    g.strokeStyle = "rgba(15,15,18,0.55)"; g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
  }, 1);
  const tiles = tex(256, 256, (g, w, h) => {
    const n = 8, c = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 150 + Math.floor(rnd() * 26);
      g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(x * c, y * c, c, c);
    }
    speckle(g, w, h, 5000, 0.14);
    g.strokeStyle = "rgba(50,50,52,0.45)"; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * c); g.lineTo(w, i * c); g.stroke(); g.beginPath(); g.moveTo(i * c, 0); g.lineTo(i * c, h); g.stroke(); }
  }, 12);
  const grass = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#587f40"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${40 + rnd() * 60},${90 + rnd() * 60},${30 + rnd() * 30},0.25)`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 8 + rnd() * 30, 0, 7); g.fill(); }
    for (let i = 0; i < 7000; i++) { g.fillStyle = `rgba(${50 + rnd() * 70},${100 + rnd() * 90},${30 + rnd() * 40},0.6)`; g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3); }
  }, 8);
  const cobble = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#2f3033"; g.fillRect(0, 0, w, h);
    const r = 16;
    for (let y = 0; y < h + r; y += r) for (let x = (y / r) % 2 ? r / 2 : 0; x < w + r; x += r) {
      const v = 88 + rnd() * 46;
      g.fillStyle = `rgb(${v},${v},${v + 4})`;
      g.beginPath(); g.roundRect(x + 1.5, y + 1.5, r - 3, r - 3, 4); g.fill();
    }
    speckle(g, w, h, 3000, 0.15);
  }, 10);
  const gravel = tex(256, 256, (g, w, h) => {
    g.fillStyle = "#c9b892"; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 12000, 0.25, 0.4);
  }, 4);
  const water = tex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, "#3d5658"); gr.addColorStop(1, "#4b6766");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(210,225,225,0.16)"; g.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h, l = 6 + rnd() * 18; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2, x + l, y); g.stroke(); }
  }, 6);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });

  const MAT = {
    asphalt: std({ map: asphalt, roughness: 0.95 }),
    walk: std({ map: tiles, roughness: 0.92 }),
    grass: std({ map: grass, roughness: 1 }),
    forest: std({ map: grass, color: "#c8dcc0", roughness: 1 }),
    dryGrass: std({ map: grass, color: "#e6dca8", roughness: 1 }),
    darkGrass: std({ map: grass, color: "#a8c49a", roughness: 1 }),
    plaza: std({ map: cobble, roughness: 0.85 }),
    path: std({ map: gravel, roughness: 1 }),
    water: std({ map: water, roughness: 0.15, metalness: 0.1, emissive: "#0c1c1e", emissiveIntensity: 0.3 }),
    rail: std({ color: "#c7c1b5" }), line: std({ color: "#f1e7c8", roughness: 0.7 }), zebra: std({ color: "#f4f1ea", roughness: 0.7 }),
    stone: std({ color: "#c9c1b0" }), granite: std({ color: "#8d8a86", roughness: 0.6 }), wall: std({ color: "#b3433a" }),
    spire: std({ color: "#2f6b4a" }), gold: std({ color: "#e8b93a", metalness: 0.8, roughness: 0.3 }),
    bronze: std({ color: "#6b5a3a", metalness: 0.7, roughness: 0.45 }),
    white: std({ color: "#f1ece2" }), bench: std({ color: "#8a5a3c" }), fence: std({ color: "#7a5236" }),
    iron: std({ color: "#25272c", metalness: 0.6, roughness: 0.5 }), hedge: std({ color: "#3f7a38", roughness: 1 }),
    door: std({ color: "#4a2f1f" }), trunk: std({ color: "#5a4030" }), birch: std({ color: "#e8e4dc" }),
    crown: std({ color: "#ffffff", flatShading: true }), booth: std({ color: "#2a2d34" }),
    fountain: std({ color: "#5ab8de", emissive: "#1d6f8f", emissiveIntensity: 0.35, roughness: 0.1 }),
    pool: std({ color: "#3fc1e0", emissive: "#13708a", emissiveIntensity: 0.4, roughness: 0.08 }),
    paving: std({ color: "#b8aea0", roughness: 0.9 }), rubber: std({ color: "#c0504d", roughness: 1 }), court: std({ color: "#3f7fbf", roughness: 0.9 }),
    red: std({ color: "#c8352e" }), yellow: std({ color: "#f2c230" }), blue: std({ color: "#2f6fd6" }),
    glass: std({ color: "#28333f", roughness: 0.1, metalness: 0.6 }),
    pole: std({ color: "#2e3036", metalness: 0.6, roughness: 0.45 }),
    lamp: std({ color: "#fff3d6", emissive: "#ffd08a", emissiveIntensity: 0.2 }),
    pool2: new THREE.MeshBasicMaterial({ color: "#ffb860", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, map: tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }),
    flower: [std({ color: "#e0456a" }), std({ color: "#f2c230" }), std({ color: "#f4f1ea" }), std({ color: "#9a5ad9" }), std({ color: "#ff7a2f" })],
  };

  // ───────── свет и время суток ─────────
  const hemi = new THREE.HemisphereLight("#cfe3ff", "#5a4e40", 0.9);
  const sun = new THREE.DirectionalLight("#fff1dc", 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  scene.background = new THREE.Color("#bcd6ee");
  scene.fog = new THREE.Fog("#bcd6ee", 80, 210);

  const uNight = { value: 0 }, uSkyLo = { value: new THREE.Color("#22303e") }, uSkyHi = { value: new THREE.Color("#7f9fbf") };
  const C3 = (h) => new THREE.Color(h);
  const lerpC = (a, b, t) => a.clone().lerp(b, t);
  const KEYS = [
    // час, небо, туман, солнце, его сила, полусвет сверху, снизу, сила, отражение в окнах
    [0, "#16203a", "#b4c2ff", 0.85, "#7486c0", "#3c3a44", 1.3, "#0b1018"],
    [5, "#1c2540", "#b4c2ff", 0.8, "#7486c0", "#3c3a44", 1.3, "#141c28"],
    [6.5, "#f0a27a", "#ffb37a", 1.4, "#ffd2b0", "#4a4038", 0.9, "#6a5a5a"],
    [9, "#bcd6ee", "#fff1dc", 2.5, "#d6e6ff", "#5a4e40", 0.95, "#7f9fbf"],
    [16, "#c3d9ee", "#fff1dc", 2.5, "#d6e6ff", "#5a4e40", 0.95, "#7f9fbf"],
    [19, "#f0a27a", "#ffb07a", 1.5, "#ffd0b0", "#4a4038", 0.85, "#6a5a5a"],
    [20.5, "#2c2c48", "#b4c2ff", 0.85, "#7480b4", "#3c3a44", 1.25, "#1a2030"],
    [24, "#16203a", "#b4c2ff", 0.85, "#7486c0", "#3c3a44", 1.3, "#0b1018"],
  ];
  let hour = 12, night = 0;
  function setTime(hr, cx, cz) {
    hour = ((hr % 24) + 24) % 24;
    let k = 0;
    while (k < KEYS.length - 2 && KEYS[k + 1][0] <= hour) k++;
    const a = KEYS[k], b = KEYS[k + 1], t = (hour - a[0]) / (b[0] - a[0]);
    const sky = lerpC(C3(a[1]), C3(b[1]), t);
    scene.background.copy(sky); scene.fog.color.copy(sky);
    sun.color.copy(lerpC(C3(a[2]), C3(b[2]), t));
    sun.intensity = a[3] + (b[3] - a[3]) * t;
    hemi.color.copy(lerpC(C3(a[4]), C3(b[4]), t));
    hemi.groundColor.copy(lerpC(C3(a[5]), C3(b[5]), t));
    hemi.intensity = a[6] + (b[6] - a[6]) * t;
    uSkyHi.value.copy(lerpC(C3(a[7]), C3(b[7]), t)).lerp(sky, 0.3);
    uSkyLo.value.copy(uSkyHi.value).multiplyScalar(0.35);
    // солнце идёт с востока на запад, ночью светит луна с другой стороны
    const day = hour >= 6 && hour < 20.5;
    const ang = day ? ((hour - 6) / 14.5) * Math.PI : ((hour < 6 ? hour + 24 : hour) - 20.5) / 9.5 * Math.PI;
    const el = Math.max(0.35, Math.sin(ang));
    sun.position.set(cx - Math.cos(ang) * 40, 22 + el * 38, cz + 16);
    sun.target.position.set(cx, 0, cz);
    const dayF = hour < 5 || hour > 21 ? 0 : hour < 7 ? (hour - 5) / 2 : hour > 19 ? (21 - hour) / 2 : 1;
    night = 1 - Math.max(0, Math.min(1, dayF));
    uNight.value = night;
    renderer.toneMappingExposure = 1 + night * 0.3;
    MAT.lamp.emissiveIntensity = 0.2 + night * 5;
    MAT.pool2.opacity = night * 0.55;
  }

  // ───────── фасады ─────────
  function facadeMaterial(cutU) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 });
    m.customProgramCacheKey = () => "facade-v3";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cutU; sh.uniforms.uNight = uNight; sh.uniforms.uSkyLo = uSkyLo; sh.uniforms.uSkyHi = uSkyHi;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>
attribute vec4 aFac;
varying vec4 vFac; varying vec3 vFP; varying vec3 vFN; varying vec3 vFS; varying vec3 vCutP;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
vFac = aFac; vFP = position; vFN = normal;
#ifdef USE_INSTANCING
vFS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
#else
vFS = vec3(1.0);
#endif`)
        .replace("#include <project_vertex>", `#include <project_vertex>
vec4 cutP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cutP = instanceMatrix * cutP;
#endif
vCutP = (modelMatrix * cutP).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform vec3 uCut; uniform float uNight; uniform vec3 uSkyLo; uniform vec3 uSkyHi;
varying vec4 vFac; varying vec3 vFP; varying vec3 vFN; varying vec3 vFS; varying vec3 vCutP;
${FACADE_GLSL}`)
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;
vec3 facEm = vec3(0.0); float facGlass = 0.0;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
{
  vec3 n = vFN;
  bool sx = abs(n.x) > 0.5;
  float Wd = sx ? vFS.z : vFS.x;
  float u = (sx ? -vFP.z * sign(n.x) : vFP.x * sign(n.z)) * Wd + Wd * 0.5;
  float base = vFac.w;
  float vabs = (vFP.y + 0.5) * vFS.y + base;
  vec2 rp = vFP.xz * vFS.xz;
  float e = min(vFS.x * 0.5 - abs(rp.x), vFS.z * 0.5 - abs(rp.y));
  facade(diffuseColor.rgb, facEm, facGlass, n, u, vabs, Wd, base + vFS.y, rp, e, base, 0.0, false);
}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.12, facGlass);`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.35, facGlass);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += facEm;`);
    };
    return m;
  }
  // фасады настоящих зданий: стены из многоугольников, у каждой вершины метры вдоль стены и высота
  function facadePolyMaterial(cutU) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, vertexColors: true });
    m.customProgramCacheKey = () => "facade-poly-v2";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cutU; sh.uniforms.uNight = uNight; sh.uniforms.uSkyLo = uSkyLo; sh.uniforms.uSkyHi = uSkyHi;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>
attribute vec4 aFac; attribute vec4 aW;
varying vec4 vFac; varying vec4 vW; varying vec3 vFN; varying vec3 vCutP;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
vFac = aFac; vW = aW; vFN = normal;`)
        .replace("#include <project_vertex>", `#include <project_vertex>
vCutP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform vec3 uCut; uniform float uNight; uniform vec3 uSkyLo; uniform vec3 uSkyHi;
varying vec4 vFac; varying vec4 vW; varying vec3 vFN; varying vec3 vCutP;
${FACADE_GLSL}`)
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (uCut.z > -9e8 && cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;
vec3 facEm = vec3(0.0); float facGlass = 0.0;`)
        .replace("#include <color_fragment>", `#include <color_fragment>
facade(diffuseColor.rgb, facEm, facGlass, normalize(vFN), vW.x, vW.y, vW.z, vW.w, vCutP.xz, 99.0, 0.0, vFac.w, true);`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.12, facGlass);`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.35, facGlass);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += facEm;`);
    };
    return m;
  }
  // всё, что срезается у камеры (крыши, купола), но без окон
  function cutMaterial(base, cutU) {
    const m = base.clone();
    m.customProgramCacheKey = () => "cut-" + base.uuid;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCut = cutU;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCutP;")
        .replace("#include <project_vertex>", `#include <project_vertex>
vec4 cutP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cutP = instanceMatrix * cutP;
#endif
vCutP = (modelMatrix * cutP).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCutP;\nuniform vec3 uCut;")
        .replace("void main() {", `void main() {
vec3 cutD = vCutP - uCut;
if (cutD.z > 1.5 && abs(cutD.x) < 13.0 && vCutP.y > cutD.z * uCut.y + 0.8) discard;`);
    };
    return m;
  }

  // ───────── деревья: липа, ель, берёза, тополь ─────────
  function merge(list) {
    const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
    const out = new THREE.BufferGeometry();
    for (const name of ["position", "normal"]) {
      const arrs = parts.map((g) => g.attributes[name].array);
      const total = arrs.reduce((a, b) => a + b.length, 0);
      const buf = new Float32Array(total);
      let o = 0;
      for (const a of arrs) { buf.set(a, o); o += a.length; }
      out.setAttribute(name, new THREE.BufferAttribute(buf, 3));
    }
    return out;
  }
  const at = (g, x, y, z, s = 1, sy = s) => g.scale(s, sy, s).translate(x, y, z);
  const TREES = [
    { trunk: new THREE.CylinderGeometry(0.13, 0.2, 2.2, 5, 1, true).translate(0, 1.1, 0), tm: MAT.trunk,
      crown: merge([at(new THREE.IcosahedronGeometry(1.35, 0), 0, 3.1, 0), at(new THREE.IcosahedronGeometry(1, 0), 0.7, 3.9, 0.3), at(new THREE.IcosahedronGeometry(0.95, 0), -0.6, 3.6, -0.4)]),
      greens: ["#4f8f3f", "#5f9e45", "#447f3a", "#6aa84a", "#3f7a35"] },
    { trunk: new THREE.CylinderGeometry(0.12, 0.18, 1.2, 5, 1, true).translate(0, 0.6, 0), tm: MAT.trunk,
      crown: merge([at(new THREE.ConeGeometry(1.6, 2.6, 7), 0, 2.2, 0), at(new THREE.ConeGeometry(1.25, 2.2, 7), 0, 3.6, 0), at(new THREE.ConeGeometry(0.85, 1.8, 6), 0, 4.8, 0)]),
      greens: ["#2f5a35", "#2a4f30", "#365f3a", "#294a2e"] },
    { trunk: new THREE.CylinderGeometry(0.1, 0.14, 3.2, 5, 1, true).translate(0, 1.6, 0), tm: MAT.birch,
      crown: merge([at(new THREE.IcosahedronGeometry(1, 0), 0, 3.6, 0, 1, 1.4), at(new THREE.IcosahedronGeometry(0.7, 0), 0.5, 4.6, 0.2)]),
      greens: ["#8cbf3f", "#7fb04a", "#9ccf55", "#e0b33a"] },
    { trunk: new THREE.CylinderGeometry(0.12, 0.18, 1.6, 5, 1, true).translate(0, 0.8, 0), tm: MAT.trunk,
      crown: merge([at(new THREE.IcosahedronGeometry(1, 0), 0, 4.2, 0, 1, 3)]),
      greens: ["#4f8a3f", "#5a9445", "#3d7a3a"] },
  ];
  for (const t of TREES) t.crown.computeVertexNormals();

  return { MAT, setTime, facadeMaterial, facadePolyMaterial, cutMaterial, TREES, get night() { return night; }, get hour() { return hour; }, sun, hemi, uNight };
}
