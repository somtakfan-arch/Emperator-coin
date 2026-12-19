// Люди: один скелетный меш на человека (тело, лицо, волосы и одежда склеены, цвета в вершинах).
// Скелет: таз → поясница → грудь → шея → голова; плечо → локоть → кисть; бедро → колено → стопа.
// Одежда задаётся тем же набором, что и раньше (top, look, pants, shoes, hat, glasses, chain),
// плюс внешность: skin, hair, hairStyle, female, beard. Модель смотрит в −z, ноги в нуле.

export function createHumans(THREE) {
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;

  // ───────── материалы: ткань с фактурой и кожа ─────────
  const fabricTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const img = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      // переплетение нитей + шум
      const weave = ((x >> 1) + (y >> 1)) % 2 ? 0.94 : 1;
      const n = 0.9 + Math.random() * 0.1;
      const v = Math.round(255 * weave * n);
      const k = (y * 128 + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const MATS = {
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, map: fabricTex, roughness: 0.92, metalness: 0 }),
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }),
    shiny: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.6 }),
  };
  const ghostMats = {};
  for (const k in MATS) { ghostMats[k] = MATS[k].clone(); Object.assign(ghostMats[k], { transparent: true, opacity: 0.35, depthWrite: false }); }

  // ───────── заготовки форм (единичные, растягиваются матрицей) ─────────
  const U_HI = {
    sphere: new THREE.SphereGeometry(1, 16, 12),
    sphereLo: new THREE.SphereGeometry(1, 10, 8),
    half: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 8, 1),
    box: new THREE.BoxGeometry(1, 1, 1),
    torus: new THREE.TorusGeometry(1, 0.12, 6, 20),
    thin: new THREE.TorusGeometry(1, 0.05, 5, 22),
    cone: new THREE.ConeGeometry(1, 1, 10),
    disc: new THREE.CircleGeometry(1, 12),
  };
  // дальняя версия: те же формы, но в 4–6 раз меньше треугольников
  const U_LO = {
    sphere: new THREE.SphereGeometry(1, 8, 6),
    sphereLo: new THREE.SphereGeometry(1, 6, 4),
    half: new THREE.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 7, 1),
    cylLo: new THREE.CylinderGeometry(1, 1, 1, 5, 1),
    box: U_HI.box,
    torus: new THREE.TorusGeometry(1, 0.12, 3, 10),
    thin: new THREE.TorusGeometry(1, 0.05, 3, 10),
    cone: new THREE.ConeGeometry(1, 1, 6),
    disc: new THREE.CircleGeometry(1, 6),
  };
  let U = U_HI, LO = false;
  // гладкая конечность: усечённый конус со скруглёнными торцами, длина 1 вниз от нуля
  const limbCache = new Map();
  function limb(r0, r1) {
    const k = r0.toFixed(3) + ":" + r1.toFixed(3) + (LO ? "lo" : "");
    let g = limbCache.get(k);
    if (g) return g;
    const pts = [];
    const N = LO ? 2 : 5, M = LO ? 3 : 6;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r0, Math.cos(a) * r0 * 0.6)); }
    for (let i = 1; i < M; i++) { const t = i / M; pts.push(new THREE.Vector2(r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * (r0 * 0.08), -t)); }
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -1 - Math.sin(a) * r1 * 0.6)); }
    pts.reverse();
    g = new THREE.LatheGeometry(pts, LO ? 7 : 14);
    limbCache.set(k, g);
    return g;
  }
  // туловище: профиль по высоте (сечение — эллипс)
  function torsoGeo(f, puff) {
    const P = f
      ? [[0.86, 0.0], [0.87, 0.13], [0.92, 0.17], [0.98, 0.165], [1.04, 0.135], [1.1, 0.13], [1.18, 0.145], [1.26, 0.16], [1.33, 0.158], [1.39, 0.16], [1.43, 0.145], [1.46, 0.1], [1.48, 0.062], [1.5, 0.05]]
      : [[0.86, 0.0], [0.87, 0.13], [0.92, 0.155], [0.98, 0.15], [1.04, 0.145], [1.1, 0.15], [1.18, 0.165], [1.26, 0.18], [1.34, 0.188], [1.4, 0.19], [1.44, 0.17], [1.47, 0.115], [1.49, 0.068], [1.51, 0.055]];
    const pts = P.map(([y, r]) => new THREE.Vector2(r * (puff ? 1.14 : 1), y));
    const g = new THREE.LatheGeometry(pts, LO ? 9 : 18);
    g.scale(1, 1, f ? 0.7 : 0.66);
    return g;
  }

  // ───────── сборщик ─────────
  // кости по порядку: имя, родитель, где сустав в позе покоя (sh — ширина плеч)
  const BONES = (sh) => [
    ["hips", -1, [0, 0.95, 0]], ["spine", 0, [0, 1.07, 0]], ["chest", 1, [0, 1.27, 0]], ["neck", 2, [0, 1.49, 0]], ["head", 3, [0, 1.58, 0]],
    ["armL", 2, [-sh, 1.42, 0]], ["foreL", 5, [-sh, 1.13, 0]], ["handL", 6, [-sh, 0.87, 0]],
    ["armR", 2, [sh, 1.42, 0]], ["foreR", 8, [sh, 1.13, 0]], ["handR", 9, [sh, 0.87, 0]],
    ["legL", 0, [-0.095, 0.91, 0]], ["shinL", 11, [-0.095, 0.5, 0]], ["footL", 12, [-0.095, 0.11, 0]],
    ["legR", 0, [0.095, 0.91, 0]], ["shinR", 14, [0.095, 0.5, 0]], ["footR", 15, [0.095, 0.11, 0]],
  ];
  const BI = Object.fromEntries(BONES(0.2).map((b, i) => [b[0], i]));

  function Builder() {
    const L = { cloth: newBuf(), skin: newBuf(), shiny: newBuf() };
    function newBuf() { return { pos: [], nor: [], uv: [], col: [], si: [], sw: [] }; }
    const m = new M4(), nm = new THREE.Matrix3(), v = new V3(), n = new V3(), c = new THREE.Color();
    // part(geo, матрица, цвет, слой, кость или функция (y) → [кость, кость2, вес2])
    function part(geo, mat, color, layer, bone, uvScale = 1) {
      const B = L[layer];
      c.set(color);
      nm.getNormalMatrix(mat);
      const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv, idx = geo.index;
      const count = idx ? idx.count : P.count;
      for (let k = 0; k < count; k++) {
        const i = idx ? idx.getX(k) : k;
        v.fromBufferAttribute(P, i).applyMatrix4(mat);
        n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        B.pos.push(v.x, v.y, v.z); B.nor.push(n.x, n.y, n.z);
        if (UV) B.uv.push(UV.getX(i) * uvScale * 3, UV.getY(i) * uvScale * 3); else B.uv.push(0, 0);
        B.col.push(c.r, c.g, c.b);
        if (typeof bone === "function") { const [b0, b1, w] = bone(v); B.si.push(b0, b1, 0, 0); B.sw.push(1 - w, w, 0, 0); }
        else { B.si.push(bone, 0, 0, 0); B.sw.push(1, 0, 0, 0); }
      }
    }
    function build(ghost) {
      const g = new THREE.BufferGeometry();
      const all = { pos: [], nor: [], uv: [], col: [], si: [], sw: [] };
      const groups = [];
      let start = 0;
      const mats = [];
      for (const k of ["cloth", "skin", "shiny"]) {
        const B = L[k], cnt = B.pos.length / 3;
        if (!cnt) continue;
        for (const a in all) all[a] = all[a].concat(B[a]);
        groups.push([start, cnt, mats.length]);
        mats.push((ghost ? ghostMats : MATS)[k]);
        start += cnt;
      }
      g.setAttribute("position", new THREE.Float32BufferAttribute(all.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(all.nor, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(all.uv, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(all.col, 3));
      g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(all.si, 4));
      g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(all.sw, 4));
      for (const [s, c2, mi] of groups) g.addGroup(s, c2, mi);
      g.computeBoundingSphere();
      return { geo: g, mats };
    }
    return { part, build };
  }
  const T = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
  const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; };
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

  // ───────── человек ─────────
  function make(o) {
    U = U_HI; LO = false;
    const hi = assemble(o);
    U = U_LO; LO = true;
    const lo = assemble(o);
    U = U_HI; LO = false;
    return rig(o, hi, lo);
  }
  function assemble(o) {
    const f = !!o.female;
    const skin = o.skin || "#d9a882";
    const top = o.top || "#5a5f6a", pants = o.pants || "#2b2e36", shoes = o.shoes || "#17181b";
    const look = o.look || (o.cop ? "uniform" : "hoodie");
    const hair = o.hair || "#2a1a10";
    const bld = Builder();
    // вдали мелочь (глаза, пуговицы, шнурки) не видна: не строим
    const sc3 = new V3();
    const p = LO ? (geo, mat, ...rest) => { sc3.setFromMatrixScale(mat); if (Math.max(sc3.x, sc3.y, sc3.z) < 0.03 && geo !== U.box) return; bld.part(geo, mat, ...rest); } : bld.part;
    const sh = f ? 0.17 : 0.2; // ширина плеч
    // ─ туловище: кости по высоте с плавным переходом
    const torsoBone = (vv) => {
      const y = vv.y;
      if (y < 1.0) return [BI.hips, BI.spine, Math.max(0, (y - 0.95) / 0.05)];
      if (y < 1.16) return [BI.spine, BI.chest, Math.max(0, (y - 1.1) / 0.06)];
      if (y < 1.47) return [BI.chest, BI.neck, Math.max(0, (y - 1.44) / 0.03)];
      return [BI.neck, BI.neck, 0];
    };
    const puff = look === "puffer";
    const tg = torsoGeo(f, puff);
    // верх тела цвета кофты, низ — брюк, у шеи кожа
    {
      const P2 = tg.attributes.position;
      const cols = [];
      for (let i = 0; i < P2.count; i++) {
        const y = P2.getY(i);
        cols.push(y > 1.475 ? "skin" : y < 0.99 && look !== "coat" ? "pants" : "top");
      }
      // делим лате на три цветовые части по треугольникам
      const idx = tg.index;
      const groupsC = { skin: [], pants: [], top: [] };
      for (let k = 0; k < idx.count; k += 3) {
        const a = idx.getX(k), b = idx.getX(k + 1), d = idx.getX(k + 2);
        // по полосе между кольцами, а не по вершинам: так граница ровная, без зубцов
        const ys = [P2.getY(a), P2.getY(b), P2.getY(d)];
        const ym = (Math.min(...ys) + Math.max(...ys)) / 2;
        const kind = ym > 1.475 ? "skin" : ym < 0.99 && look !== "coat" ? "pants" : "top";
        groupsC[kind].push(a, b, d);
      }
      for (const kind of ["top", "pants", "skin"]) {
        if (!groupsC[kind].length) continue;
        const g2 = tg.clone(); g2.setIndex(groupsC[kind]);
        p(g2, new M4(), kind === "top" ? top : kind === "pants" ? pants : skin, kind === "skin" ? "skin" : "cloth", torsoBone);
      }
    }
    // ─ шея и голова
    p(limb(0.05, 0.052), T(0, 1.55, 0, 1, 0.1, 1), skin, "skin", BI.neck);
    const hy = 1.665;
    p(U.sphere, T(0, hy, -0.005, 0.098, 0.122, 0.112), skin, "skin", BI.head);
    // челюсть и подбородок
    p(U.sphere, T(0, hy - 0.065, -0.03, 0.078, 0.06, 0.08), skin, "skin", BI.head);
    // уши
    for (const s of [-1, 1]) p(U.sphereLo, T(s * 0.097, hy - 0.005, 0.005, 0.018, 0.034, 0.024), shade(skin, 0.92), "skin", BI.head);
    // нос
    p(U.sphereLo, T(0, hy - 0.012, -0.108, 0.014, 0.028, 0.018), shade(skin, 0.95), "skin", BI.head);
    p(U.sphereLo, T(0, hy - 0.038, -0.104, 0.021, 0.011, 0.013), shade(skin, 0.9), "skin", BI.head);
    // глаза: белок, радужка, брови
    const iris = o.eyes || "#3a2818";
    for (const s of [-1, 1]) {
      p(U.sphereLo, T(s * 0.038, hy + 0.012, -0.093, 0.019, 0.013, 0.01), "#f4efe8", "skin", BI.head);
      p(U.sphereLo, T(s * 0.038, hy + 0.012, -0.101, 0.009, 0.009, 0.004), iris, "skin", BI.head);
      p(U.box, T(s * 0.04, hy + 0.04, -0.097, 0.038, 0.008, 0.012, 0, 0, s * (f ? -0.12 : -0.06)), shade(hair, 0.9), "skin", BI.head);
    }
    // губы
    p(U.sphereLo, T(0, hy - 0.062, -0.098, 0.03, 0.009, 0.012), f ? mix(skin, "#b04a5a", 0.5) : shade(skin, 0.82), "skin", BI.head);
    // волосы
    const style = o.hairStyle || (f ? ["long", "bun", "bob", "pony"][(o.seed || 0) % 4] : ["short", "buzz", "side", "curly", "bald"][(o.seed || 0) % 5]);
    const hat = o.cop ? "cop" : o.hat || "none";
    const hairCap = (sc = 1.06, cut = 0.0) => p(U.half, T(0, hy + 0.005 - cut, 0.012, 0.104 * sc, 0.122 * sc, 0.118 * sc, 0.42), hair, "cloth", BI.head, 0.5);
    if (style !== "bald") {
      if (style === "buzz") p(U.half, T(0, hy + 0.005, 0.01, 0.101, 0.118, 0.115, 0.42), shade(hair, 1.1), "cloth", BI.head, 0.4);
      else hairCap(style === "curly" ? 1.16 : 1.07);
      if (style === "side") p(U.sphereLo, T(0.03, hy + 0.08, -0.06, 0.08, 0.03, 0.06, 0.3, 0, -0.3), hair, "cloth", BI.head);
      if (style === "curly") for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; p(U.sphereLo, T(Math.cos(a) * 0.08, hy + 0.09, Math.sin(a) * 0.08, 0.04, 0.04, 0.04), hair, "cloth", BI.head); }
      // затылок
      p(U.sphere, T(0, hy - 0.01, 0.045, 0.1, 0.1, 0.075), hair, "cloth", BI.head, 0.5);
      if (style === "long" || style === "bob") {
        const len = style === "long" ? 0.26 : 0.13;
        p(U.box, T(0, hy - 0.02 - len / 2 + 0.06, 0.07, 0.2, len, 0.06), hair, "cloth", style === "long" ? (vv) => (vv.y < 1.52 ? [BI.chest, BI.chest, 0] : [BI.head, BI.head, 0]) : BI.head);
        for (const s of [-1, 1]) p(U.box, T(s * 0.095, hy - 0.03 - len / 4, 0.01, 0.03, len * 0.6 + 0.06, 0.12), hair, "cloth", BI.head);
      }
      if (style === "bun") p(U.sphereLo, T(0, hy + 0.1, 0.07, 0.05, 0.05, 0.05), hair, "cloth", BI.head);
      if (style === "pony") p(limb(0.03, 0.015), T(0, hy + 0.04, 0.12, 1, 0.22, 1, -0.5), hair, "cloth", BI.head);
    }
    if (o.beard) p(U.sphere, T(0, hy - 0.07, -0.045, 0.085, 0.06, 0.075), hair, "cloth", BI.head, 0.4);
    // ─ головные уборы
    if (hat === "cop") {
      p(U.cyl, T(0, hy + 0.1, 0, 0.11, 0.07, 0.12), "#16213f", "cloth", BI.head);
      p(U.cyl, T(0, hy + 0.15, -0.01, 0.135, 0.04, 0.15), "#16213f", "cloth", BI.head);
      p(U.box, T(0, hy + 0.07, -0.13, 0.2, 0.014, 0.08, -0.25), "#0c1226", "shiny", BI.head);
      p(U.disc, T(0, hy + 0.12, -0.122, 0.022, 0.022, 1), "#e8c25a", "shiny", BI.head);
    } else if (hat === "beanie") {
      p(U.half, T(0, hy + 0.02, 0.005, 0.112, 0.135, 0.124), o.hatColor || "#1c1d21", "cloth", BI.head, 1.5);
      p(U.torus, T(0, hy + 0.03, 0.005, 0.11, 0.12, 0.2, Math.PI / 2), shade(o.hatColor || "#1c1d21", 0.85), "cloth", BI.head);
    } else if (hat === "cap") {
      p(U.half, T(0, hy + 0.025, 0.005, 0.11, 0.1, 0.12), o.hatColor, "cloth", BI.head);
      p(U.box, T(0, hy + 0.03, -0.15, 0.17, 0.012, 0.11, -0.12), shade(o.hatColor, 0.9), "cloth", BI.head);
      p(U.sphereLo, T(0, hy + 0.125, 0.005, 0.012, 0.008, 0.012), shade(o.hatColor, 0.8), "cloth", BI.head);
    } else if (hat === "bucket") {
      p(U.cyl, T(0, hy + 0.08, 0, 0.11, 0.09, 0.12), o.hatColor, "cloth", BI.head);
      p(U.cyl, T(0, hy + 0.035, 0, 0.17, 0.012, 0.18), shade(o.hatColor, 0.92), "cloth", BI.head);
    }
    if (o.glasses || o.shades) {
      const gl = o.glasses === "specs" ? "#c9a227" : "#0b0c0e";
      for (const s of [-1, 1]) p(U.box, T(s * 0.04, hy + 0.012, -0.112, 0.05, 0.03, 0.006), o.glasses === "specs" ? "#9fc5e8" : "#0b0c0e", "shiny", BI.head);
      p(U.box, T(0, hy + 0.018, -0.112, 0.03, 0.006, 0.006), gl, "shiny", BI.head);
      for (const s of [-1, 1]) p(U.box, T(s * 0.1, hy + 0.015, -0.055, 0.005, 0.006, 0.11), gl, "shiny", BI.head);
    }
    // ─ одежда на туловище
    const chestZ = -(f ? 0.112 : 0.123);
    if (look === "hoodie") {
      // капюшон на спине, карман-кенгуру, шнурки
      p(U.torus, T(0, 1.47, 0.04, 0.105, 0.09, 0.5, Math.PI / 2 - 0.35), shade(top, 0.92), "cloth", BI.chest);
      p(U.sphere, T(0, 1.43, 0.1, 0.12, 0.07, 0.06), shade(top, 0.9), "cloth", BI.chest);
      p(U.box, T(0, 1.05, chestZ + 0.003, 0.2, 0.1, 0.02), shade(top, 0.93), "cloth", BI.spine);
      for (const s of [-1, 1]) p(U.cylLo, T(s * 0.03, 1.36, chestZ - 0.012, 0.005, 0.12, 0.005), "#e8e4dc", "cloth", BI.chest);
      p(U.torus, T(0, 0.93, 0, 0.152, 0.13, 0.25, Math.PI / 2), shade(top, 0.88), "cloth", BI.hips);
    } else if (look === "tee") {
      p(U.thin, T(0, 1.47, -0.005, 0.07, 0.05, 0.2, Math.PI / 2 + 0.25), shade(top, 0.85), "cloth", BI.chest);
    } else if (look === "jacket" || look === "uniform") {
      p(U.box, T(0, 1.18, chestZ - 0.004, 0.012, 0.42, 0.01), look === "uniform" ? "#c9a227" : "#c9c9cf", "shiny", (vv) => (vv.y < 1.1 ? [BI.spine, BI.spine, 0] : [BI.chest, BI.chest, 0]));
      p(U.torus, T(0, 1.475, 0, 0.085, 0.06, 0.45, Math.PI / 2), shade(top, 0.85), "cloth", BI.chest);
      for (const s of [-1, 1]) p(U.box, T(s * 0.085, 1.3, chestZ - 0.002, 0.07, 0.05, 0.012), shade(top, 0.88), "cloth", BI.chest);
      p(U.torus, T(0, 0.97, 0, 0.152, 0.13, 0.2, Math.PI / 2), shade(top, 0.8), "cloth", BI.hips);
      if (look === "uniform") {
        p(U.box, T(-0.085, 1.33, chestZ - 0.01, 0.04, 0.05, 0.008), "#e8c25a", "shiny", BI.chest); // жетон
        for (const s of [-1, 1]) p(U.box, T(s * sh * 0.85, 1.455, 0, 0.09, 0.012, 0.06), "#2a3a6e", "cloth", BI.chest); // погоны
        p(U.box, T(0.12, 1.32, chestZ - 0.01, 0.04, 0.08, 0.025), "#111", "cloth", BI.chest); // рация
      }
    } else if (look === "coat" || look === "puffer") {
      if (look === "coat") {
        // полы ниже колен, лацканы, пуговицы
        const skirt = new THREE.CylinderGeometry(0.17, 0.24, 0.5, 18, 1, true);
        p(skirt, T(0, 0.74, 0.0, 1, 1, f ? 0.72 : 0.68), top, "cloth", BI.hips);
        for (const s of [-1, 1]) p(U.box, T(s * 0.06, 1.36, chestZ - 0.008, 0.05, 0.16, 0.012, 0, 0, s * 0.35), shade(top, 0.85), "cloth", BI.chest);
        for (let k = 0; k < 3; k++) p(U.sphereLo, T(0.03, 1.22 - k * 0.12, chestZ - 0.01, 0.01, 0.01, 0.006), "#1b1b1f", "shiny", k ? BI.spine : BI.chest);
      } else {
        for (let k = 0; k < 5; k++) p(U.torus, T(0, 1.0 + k * 0.1, 0, 0.17, 0.17 * 0.68, 0.28, Math.PI / 2), shade(top, 0.86), "cloth", k < 1 ? BI.spine : BI.chest);
        p(U.torus, T(0, 1.48, 0, 0.09, 0.07, 0.9, Math.PI / 2), shade(top, 0.9), "cloth", BI.chest);
        p(U.box, T(0, 1.2, chestZ * 1.14 - 0.004, 0.012, 0.44, 0.01), "#c9c9cf", "shiny", BI.chest);
      }
    } else if (look === "suit") {
      // рубашка, галстук, лацканы
      p(U.box, T(0, 1.36, chestZ - 0.003, 0.08, 0.17, 0.01), "#f2efe8", "cloth", BI.chest);
      p(U.box, T(0, 1.33, chestZ - 0.009, 0.024, 0.18, 0.006), o.tie || "#1b1b1f", "cloth", BI.chest);
      for (const s of [-1, 1]) p(U.box, T(s * 0.055, 1.36, chestZ - 0.008, 0.045, 0.2, 0.008, 0, 0, s * 0.3), shade(top, 0.8), "cloth", BI.chest);
      p(U.sphereLo, T(0, 1.17, chestZ - 0.006, 0.01, 0.01, 0.006), "#1b1b1f", "shiny", BI.chest);
    }
    if (o.chain) p(U.thin, T(0, 1.43, -0.04, 0.1, 0.1, 0.8, Math.PI / 2 - 0.9), "#e8c25a", "shiny", BI.chest);
    // ремень с пряжкой (если не пальто)
    if (look !== "coat") {
      p(U.torus, T(0, 0.99, 0, 0.152, 0.152 * 0.67, 0.16, Math.PI / 2), "#1b1b1f", "cloth", BI.hips);
      p(U.box, T(0, 0.99, chestZ + 0.0, 0.04, 0.03, 0.01), "#b8b8bd", "shiny", BI.hips);
    }
    // ─ руки
    const longSleeve = look !== "tee";
    for (const s of [-1, 1]) {
      const A = s < 0 ? BI.armL : BI.armR, F = s < 0 ? BI.foreL : BI.foreR, H = s < 0 ? BI.handL : BI.handR;
      const ax = s * sh, ay = 1.42;
      const thick = puff ? 1.35 : look === "coat" ? 1.12 : 1;
      // плечо: приплюснутый дельтовидный бугор, утоплен в туловище
      p(U.sphere, T(ax * 0.93, ay - 0.005, 0, 0.062 * thick, 0.05 * thick, 0.06 * thick), top, "cloth", (vv) => (vv.x * s < sh * 0.8 ? [BI.chest, A, 0.5] : [A, A, 0]));
      if (longSleeve) p(limb(0.052 * thick, 0.044 * thick), T(ax, ay, 0, 1, 0.29, 1), top, "cloth", A);
      else {
        p(limb(0.056, 0.05), T(ax, ay, 0, 1, 0.13, 1), top, "cloth", A);
        p(limb(0.044, 0.04), T(ax, ay - 0.12, 0, 1, 0.17, 1), skin, "skin", A);
      }
      p(U.sphereLo, T(ax, ay - 0.29, 0, 0.042 * thick, 0.042 * thick, 0.042 * thick), longSleeve ? top : skin, longSleeve ? "cloth" : "skin", F);
      if (longSleeve) {
        p(limb(0.044 * thick, 0.036 * thick), T(ax, ay - 0.29, 0, 1, 0.23, 1), top, "cloth", F);
        p(U.cylLo, T(ax, ay - 0.53, 0, 0.034 * thick, 0.025, 0.034 * thick), shade(top, 0.85), "cloth", F); // манжет
      } else p(limb(0.038, 0.03), T(ax, ay - 0.29, 0, 1, 0.24, 1), skin, "skin", F);
      // кисть: ладонь, пальцы, большой палец
      const wy = ay - 0.55;
      p(U.sphereLo, T(ax, wy - 0.01, 0, 0.024, 0.02, 0.022), skin, "skin", H);
      p(U.box, T(ax, wy - 0.05, -0.004, 0.022, 0.07, 0.058), skin, "skin", H);
      p(U.box, T(ax, wy - 0.105, -0.002, 0.018, 0.05, 0.054), shade(skin, 0.97), "skin", H);
      p(U.box, T(ax - s * 0.012, wy - 0.045, -0.035, 0.016, 0.05, 0.018, 0.3, 0, s * 0.3), skin, "skin", H);
      if (o.watch && s < 0) p(U.cylLo, T(ax, wy + 0.012, 0, 0.032, 0.014, 0.032), "#c9a227", "shiny", F);
    }
    // ─ ноги
    const shorts = !!o.shorts;
    for (const s of [-1, 1]) {
      const Lg = s < 0 ? BI.legL : BI.legR, S = s < 0 ? BI.shinL : BI.shinR, Fo = s < 0 ? BI.footL : BI.footR;
      const lx = s * 0.095, ly = 0.91;
      const wide = look === "coat" ? 1 : 1;
      p(limb(0.088 * wide, 0.06), T(lx, ly, 0, 1, shorts ? 0.24 : 0.41, 1), pants, "cloth", Lg);
      if (shorts) p(limb(0.058, 0.054), T(lx, ly - 0.24, 0, 1, 0.17, 1), skin, "skin", Lg);
      p(U.sphereLo, T(lx, ly - 0.41, -0.005, 0.058, 0.06, 0.06), shorts ? skin : pants, shorts ? "skin" : "cloth", S);
      p(limb(0.056, 0.042), T(lx, ly - 0.41, 0, 1, 0.38, 1), shorts ? skin : pants, shorts ? "skin" : "cloth", S);
      if (!shorts && look !== "coat") p(U.cylLo, T(lx, ly - 0.77, 0, 0.05, 0.03, 0.052), shade(pants, 0.85), "cloth", S); // отворот
      // обувь
      const fy = 0.0, fz = -0.045;
      const st = o.boots ? "boots" : o.shoeLook || "sneakers";
      if (st === "boots") {
        p(U.cyl, T(lx, 0.12, 0, 0.055, 0.17, 0.065), shoes, "cloth", Fo);
        p(U.box, T(lx, 0.05, fz, 0.1, 0.09, 0.27), shoes, "cloth", Fo);
        p(U.box, T(lx, 0.012, fz, 0.105, 0.025, 0.28), "#1b1b1f", "cloth", Fo);
      } else if (st === "shoes") {
        p(U.sphere, T(lx, 0.045, fz - 0.03, 0.05, 0.04, 0.14), shoes, "shiny", Fo);
        p(U.box, T(lx, 0.01, fz, 0.09, 0.02, 0.26), "#111", "cloth", Fo);
      } else {
        // кроссовки: белая подошва, верх, носок, шнурки
        p(U.box, T(lx, 0.022, fz, 0.1, 0.044, 0.28), o.sole || "#f2efe8", "cloth", Fo);
        p(U.sphere, T(lx, 0.06, fz + 0.03, 0.05, 0.045, 0.12), shoes, "cloth", Fo);
        p(U.sphere, T(lx, 0.05, fz - 0.08, 0.047, 0.035, 0.06), shade(shoes, 0.9), "cloth", Fo);
        for (let k = 0; k < 3; k++) p(U.box, T(lx, 0.085 + k * 0.005, fz - 0.03 + k * 0.03, 0.05, 0.006, 0.008), "#f2efe8", "cloth", Fo);
      }
    }
    return { ...bld.build(!!o.ghost), sh };
  }
  function rig(o, hi, lo) {
    const { geo, mats, sh } = hi;
    const f = !!o.female;
    const BL = BONES(sh);
    const bones = BL.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; });
    BL.forEach(([, parent, w], i) => {
      const pw = parent >= 0 ? BL[parent][2] : [0, 0, 0];
      bones[i].position.set(w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]);
      if (parent >= 0) bones[parent].add(bones[i]);
    });
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    const mesh = new THREE.SkinnedMesh(geo, mats);
    const meshLo = new THREE.SkinnedMesh(lo.geo, lo.mats);
    mesh.add(bones[0]);
    // близко подробный, дальше простой: переключает сам рендер
    const lod = new THREE.LOD();
    lod.addLevel(mesh, 0);
    lod.addLevel(meshLo, o.lodDist || 26);
    inner.add(lod);
    inner.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones);
    mesh.bind(skel);
    meshLo.bind(skel);
    for (const m of [mesh, meshLo]) { m.castShadow = !o.ghost; m.frustumCulled = false; }
    const bone = (n) => bones[BI[n]];
    // мешок за спиной у героя
    let bag = null;
    if (o.bag && o.bagMats) {
      bag = new THREE.Group();
      const sack = new THREE.Mesh(o.bagMats.geo.bag, o.bagMats.burlap);
      const tie = new THREE.Mesh(o.bagMats.geo.tie, o.bagMats.rope); tie.position.y = 1.05; tie.scale.set(0.6, 0.5, 0.6); tie.rotation.x = Math.PI;
      const knot = new THREE.Mesh(o.bagMats.geo.knot, o.bagMats.rope); knot.position.y = 1.2; knot.scale.setScalar(0.35);
      const patch = new THREE.Mesh(o.bagMats.geo.patch, o.bagMats.gold); patch.position.set(0.3, -0.1, 0.92); patch.scale.setScalar(0.28);
      bag.add(sack, tie, knot, patch);
      for (const m2 of bag.children) m2.castShadow = true;
      bone("chest").add(bag);
    }
    const h = {
      root, inner, mesh, bones,
      torso: bone("spine"), chest: bone("chest"), head: bone("head"), neck: bone("neck"), hips: bone("hips"),
      legs: [bone("legL"), bone("legR")], knees: [bone("shinL"), bone("shinR")], feet: [bone("footL"), bone("footR")],
      arms: [bone("armL"), bone("armR")], elbows: [bone("foreL"), bone("foreR")], hands: [bone("handL"), bone("handR")],
      bag, female: f,
      dispose() { geo.dispose(); lo.geo.dispose(); },
    };
    return h;
  }

  // ───────── позы ─────────
  // gait: 0 стоит, ~0.45 идёт, 1 бежит. Старые вызовы без gait — бег (забег)
  function pose(h, phase, air, slide, fill, gait = 1) {
    const s = Math.sin(phase), c = Math.cos(phase);
    const run = Math.max(0, Math.min(1, (gait - 0.45) / 0.55)), walk = Math.min(1, gait / 0.45);
    for (const b of h.bones) { if (b !== h.hips) b.rotation.set(0, 0, 0); }
    h.hips.rotation.set(0, 0, 0);
    h.inner.position.y = 0;
    if (slide) {
      h.inner.position.y = -0.48;
      h.torso.rotation.x = 0.9;
      h.legs.forEach((l, i) => { l.rotation.x = i ? 1.0 : 1.4; });
      h.knees.forEach((k, i) => { k.rotation.x = i ? -1.1 : -0.15; });
      h.arms.forEach((a, i) => { a.rotation.x = -0.5 + (i ? 0.2 : -0.2); a.rotation.z = (i ? 1 : -1) * 0.3; });
    } else if (air) {
      h.torso.rotation.x = -0.15;
      h.legs[0].rotation.x = 0.9; h.legs[1].rotation.x = -0.5;
      h.knees[0].rotation.x = -1.2; h.knees[1].rotation.x = -0.5;
      h.arms[0].rotation.x = -0.7; h.arms[1].rotation.x = 1.4;
      h.elbows[0].rotation.x = 0.7; h.elbows[1].rotation.x = 0.5;
    } else if (gait < 0.02) {
      // стоит: дыхание, руки чуть в стороны
      const br = Math.sin(performance.now() / 900) * 0.015;
      h.chest.rotation.x = br;
      h.arms[0].rotation.z = -0.08; h.arms[1].rotation.z = 0.08;
      h.elbows[0].rotation.x = 0.12; h.elbows[1].rotation.x = 0.12;
      h.head.rotation.y = Math.sin(performance.now() / 2300) * 0.15;
    } else {
      // шаг: бедро, колено, стопа, противоход рук и плеч, наклон на бегу
      const swing = 0.45 * walk + 0.4 * run;
      h.legs[0].rotation.x = s * swing; h.legs[1].rotation.x = -s * swing;
      const kneeA = 0.25 * walk + 0.9 * run;
      h.knees[0].rotation.x = -(Math.max(0, -c) * kneeA + Math.max(0, -s) * 0.2 * walk + 0.06);
      h.knees[1].rotation.x = -(Math.max(0, c) * kneeA + Math.max(0, s) * 0.2 * walk + 0.06);
      h.feet[0].rotation.x = -Math.max(0, s) * 0.3; h.feet[1].rotation.x = -Math.max(0, -s) * 0.3;
      const arm = 0.35 * walk + 0.55 * run;
      h.arms[0].rotation.x = -s * arm; h.arms[1].rotation.x = s * arm;
      h.arms[0].rotation.z = -0.07; h.arms[1].rotation.z = 0.07;
      const elb = 0.18 * walk + 1.1 * run;
      h.elbows[0].rotation.x = elb + Math.max(0, s) * 0.25; h.elbows[1].rotation.x = elb + Math.max(0, -s) * 0.25;
      h.torso.rotation.x = -0.04 * walk - 0.16 * run;
      h.chest.rotation.y = s * (0.06 * walk + 0.1 * run);
      h.hips.rotation.y = -s * (0.05 * walk + 0.06 * run);
      h.inner.position.y = Math.abs(c) * (0.03 * walk + 0.06 * run) - 0.02 * run;
    }
    if (h.bag) {
      const f = Math.min(fill, 1.6);
      const r = 0.2 + 0.34 * Math.pow(f, 0.8);
      h.bag.scale.set(r * 1.05, r, r * 0.95);
      h.bag.position.set(0, 0.12 + r * 0.45, 0.2 + r * 0.8);
    }
  }

  return { make, pose, MATS };
}
