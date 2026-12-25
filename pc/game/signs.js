// Вывески магазинов и синие адресные таблички на домах. Данные из OpenStreetMap: map/g_I_J.txt.
// Для каждого тайла 200×200 м рядом с игроком рисуем одну текстуру со всеми надписями и один меш.
import { fetchGz } from "./geo.js";

const GROUP = 1600, TILE = 200;
const PXM = 38; // пикселей на метр вывески
const SIGN_H = 0.85, PLATE_W = 0.66, PLATE_H = 0.4;
const ROW = Math.round(SIGN_H * PXM);
const ATLAS_W = 1024;
const PLATE_PX = 3; // таблички мелкие, рисуем их крупнее, чтобы буквы читались

// фирменные цвета сетей: [похоже на название, фон, текст]
const BRANDS = [
  [/пят[её]рочк/i, "#e31e24", "#fff"], [/вкусвилл/i, "#3aa935", "#fff"], [/^ozon/i, "#005bff", "#fff"],
  [/wildberries/i, "#a73afd", "#fff"], [/горздрав/i, "#009a4e", "#fff"], [/^36,6/, "#e3001b", "#fff"],
  [/красное\s*&\s*белое/i, "#7a1020", "#fff"], [/ароматный мир/i, "#1d1d1b", "#e8c46a"], [/магноли/i, "#009640", "#fff"],
  [/винлаб/i, "#6d1730", "#fff"], [/авито/i, "#00aaff", "#fff"], [/почта росси/i, "#0055a6", "#fff"],
  [/сбер/i, "#21a038", "#fff"], [/сдэк|cdek/i, "#1ab248", "#fff"], [/ригла/i, "#e30613", "#fff"], [/^втб/i, "#002882", "#fff"],
  [/cofix/i, "#5b2d8e", "#fff"], [/дикси/i, "#f28c00", "#fff"], [/surf coffee/i, "#111", "#fff"], [/магнит/i, "#e1251b", "#fff"],
  [/^мтс/i, "#e30611", "#fff"], [/яндекс/i, "#fc3f1d", "#fff"], [/шоколадниц/i, "#4a2617", "#f0c66b"], [/boxberry/i, "#ed1651", "#fff"],
  [/rostic/i, "#c8102e", "#fff"], [/бургер кинг|burger king/i, "#f5ebdc", "#d62300"], [/перекр[её]сток/i, "#0b7a3e", "#fff"],
  [/вкусно.*точка/i, "#1e3c2e", "#ffbc0d"], [/азбука/i, "#14361f", "#fff"], [/правда кофе/i, "#111", "#fff"], [/дринкит/i, "#ff6900", "#fff"],
  [/даблби/i, "#111", "#fff"], [/билайн/i, "#ffd200", "#000"], [/теремок/i, "#a11d21", "#ffe6a8"], [/альфа/i, "#ef3124", "#fff"],
  [/додо/i, "#ff6900", "#fff"], [/subway/i, "#008c15", "#ffc600"], [/кофемани/i, "#fff", "#111"], [/^мегафон/i, "#00b956", "#fff"],
  [/^т2|^tele2/i, "#1f2229", "#fff"], [/^т-банк|тинькофф/i, "#ffdd2d", "#333"], [/газпромбанк/i, "#003e7e", "#fff"],
  [/kfc/i, "#a3080c", "#fff"], [/макдоналдс|mcdonald/i, "#da291c", "#ffc72c"], [/starbucks/i, "#00704a", "#fff"],
  [/zara/i, "#000", "#fff"], [/ашан/i, "#e30613", "#fff"], [/лента/i, "#003c96", "#ffd400"], [/ленинградская/i, "#1d3a6b", "#fff"],
];
const KIND = {
  pharmacy: ["#08924c", "#fff"], bank: ["#11336b", "#fff"], cafe: ["#3b2a20", "#f5dcb4"], restaurant: ["#1d1a17", "#e7c77d"],
  bar: ["#121212", "#ff5f9e"], pub: ["#2a1a10", "#f0c060"], nightclub: ["#14001f", "#d870ff"], fast_food: ["#c4281c", "#fff"],
  hotel: ["#10223f", "#e4c77d"], hostel: ["#2b5a7a", "#fff"], museum: ["#5a1d22", "#f1dfb0"], theatre: ["#5a1d22", "#f1dfb0"],
  cinema: ["#1b1b2e", "#ffcc33"], clinic: ["#ffffff", "#0077c8"], dentist: ["#ffffff", "#0aa0b5"], post_office: ["#0055a6", "#fff"],
  fitness: ["#111", "#c6ff00"], bureau_de_change: ["#0d3b2e", "#ffd45c"], "shop:beauty": ["#f6d7e2", "#7a2448"],
  "shop:hairdresser": ["#f6d7e2", "#7a2448"], "shop:clothes": ["#f4f1ec", "#111"], "shop:shoes": ["#f4f1ec", "#111"],
  "shop:convenience": ["#1f6e3a", "#fff"], "shop:supermarket": ["#1f6e3a", "#fff"], "shop:alcohol": ["#5a1424", "#fff"],
  "shop:florist": ["#e9f3e4", "#2f6b2a"], "shop:bakery": ["#f3e2c4", "#6b3a1a"], "shop:jewelry": ["#111", "#e6c76f"],
  "shop:books": ["#28406a", "#fff"], "shop:mobile_phone": ["#1b1f2a", "#fff"], "shop:optician": ["#fff", "#1c4f9c"],
};
export function look(kind, name) {
  for (const [re, bg, fg] of BRANDS) if (re.test(name)) return [bg, fg];
  return KIND[kind] || (kind.startsWith("shop:") ? ["#26323a", "#fff"] : ["#2a2a2e", "#fff"]);
}

// неон по роду заведения; у остальных — не у каждого и попроще
const NEON = { bar: "pink", pub: "orange", nightclub: "violet", cafe: "warm", restaurant: "warm", fast_food: "red", cinema: "blue", hotel: "warm", "shop:alcohol": "red", "shop:beauty": "pink", "shop:hairdresser": "pink", pharmacy: "green", fitness: "green", "shop:mobile_phone": "blue", "shop:electronics": "blue", "shop:florist": "green", "shop:jewelry": "white", theatre: "red" };
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
export const neonOf = (r) => { const h = hash(r.x, r.z); if (NEON[r.kind]) return h < 0.8 ? NEON[r.kind] : "white"; return h < 0.3 ? ["cyan", "pink", "warm", "red", "blue", "violet"][Math.floor(h * 20)] : null; };

export function createSigns(THREE, scene, neon) {
  const hooks = { ready: () => true, place() {}, gone() {}, extra: () => [] }, came = new Set(); // city.js: витрины под вывесками ставит stucco.js
  const tubeM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  // ночью светлые щиты светят слабее тёмных: иначе белое поле слепит и буквы на нём сереют
  const U = { uLit: { value: 0 } }, lum = new THREE.Color(), light = (bg) => { lum.set(bg); return lum.r * 0.3 + lum.g * 0.59 + lum.b * 0.11; };
  const groups = new Map(); // "i,j" → Promise | массив записей по тайлам
  const byTile = new Map(); // "ti,tj" → записи
  const built = new Map(); // "ti,tj" → { mesh, tex }

  const EDGE = new Set(["4,2", "4,3"]), have = (i, j) => (i >= -5 && i <= 3 && j >= -4 && j <= 3 && !(i > 3)) || EDGE.has(i + "," + j); // дальше вывесок на карте нет, файл не просим
  function loadGroup(gi, gj) {
    const k = gi + "," + gj;
    if (groups.has(k) || !have(gi, gj)) return;
    groups.set(k, fetchGz(`map/g_${gi}_${gj}.txt`).then((buf) => {
      const text = new TextDecoder().decode(buf);
      for (const l of text.split("\n")) {
        const f = l.split("|");
        if (f.length < 6) continue;
        const x = +f[1], z = +f[2], tk = Math.floor(x / TILE) + "," + Math.floor(z / TILE);
        const rec = f[0] === "S" ? { s: 1, x, z, a: +f[3], w: +f[4], kind: f[5], name: f.slice(6).join("|") } : { s: 0, x, z, a: +f[3], street: f[4], num: f[5] };
        if (!byTile.has(tk)) byTile.set(tk, []);
        byTile.get(tk).push(rec);
      }
    }).catch(() => {}).finally(() => came.add(k)));
  }

  function fit(g, text, maxW, size, weight = 800) {
    let s = size;
    g.font = `${weight} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    while (s > 9 && g.measureText(text).width > maxW) { s -= 1; g.font = `${weight} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; }
  }

  function build(tk) {
    const all = [...hooks.extra(tk), ...(byTile.get(tk) || [])];
    if (!all.length) return null;
    hooks.place(tk, all, look); const recs = all.filter((r) => !r.hide && !r.d);
    // раскладываем прямоугольники полками
    const slots = [];
    let x = 0, y = 0, rowH = 0;
    for (const r of recs) {
      const w = Math.min(ATLAS_W, Math.round(r.s ? r.w * PXM : PLATE_W * PXM * PLATE_PX)), h = r.s ? ROW : Math.round(PLATE_H * PXM * PLATE_PX);
      if (x + w > ATLAS_W) { x = 0; y += rowH + 2; rowH = 0; }
      slots.push([x, y, w, h]);
      x += w + 2; rowH = Math.max(rowH, h);
    }
    const H = Math.min(2048, 1 << Math.ceil(Math.log2(Math.max(64, y + rowH))));
    const cv = document.createElement("canvas");
    cv.width = ATLAS_W; cv.height = H;
    const g = cv.getContext("2d");
    g.textAlign = "center"; g.textBaseline = "middle";
    const pos = [], uv = [], idx = [], kn = [];
    let q = 0;
    const S = neon.strings(), tp = [], tc = [], ti = [];
    // трубка вокруг вывески: четыре тонких бруска лицом наружу
    const tube = (r, w, h, yc, c) => {
      const nx = Math.sin(r.a), nz = Math.cos(r.a), ux = Math.cos(r.a), uz = -Math.sin(r.a), o = 0.19, t = 0.035;
      const P = (u, y) => [r.x + ux * u + nx * o, y, r.z + uz * u + nz * o];
      const bar = (u0, y0, u1, y1) => { const k = tp.length / 3; tp.push(...P(u0, y0), ...P(u1, y0), ...P(u1, y1), ...P(u0, y1)); for (let i = 0; i < 4; i++) tc.push(...c); ti.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      const a = w / 2 + 0.06, b = h / 2 + 0.06;
      bar(-a, yc + b - t, a, yc + b + t); bar(-a, yc - b - t, a, yc - b + t); bar(-a - t, yc - b, -a + t, yc + b); bar(a - t, yc - b, a + t, yc + b);
    };
    recs.forEach((r, i) => {
      const [sx, sy, sw, sh] = slots[i];
      if (sy + sh > H) return;
      if (r.s) {
        const [bg, fg] = r.col || look(r.kind, r.name);
        g.fillStyle = bg; g.fillRect(sx, sy, sw, sh);
        g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(sx, sy + sh - 2, sw, 2);
        g.fillStyle = fg; fit(g, r.name, sw - 8, Math.round(sh * 0.62));
        g.fillText(r.name, sx + sw / 2, sy + sh / 2 + 1);
      } else {
        // московская табличка: синяя, белая рамка, сверху улица, ниже крупный номер
        g.fillStyle = "#1f4ea3"; g.fillRect(sx, sy, sw, sh);
        g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.strokeRect(sx + 1.5, sy + 1.5, sw - 3, sh - 3);
        g.fillStyle = "#fff";
        fit(g, r.street, sw - 8, 13, 600); g.fillText(r.street, sx + sw / 2, sy + sh * 0.3);
        fit(g, r.num, sw - 8, 22, 800); g.fillText(r.num, sx + sw / 2, sy + sh * 0.68);
      }
      const nk = r.s ? 1 - 0.6 * Math.max(0, Math.min(1, (light((r.col || look(r.kind, r.name))[0]) - 0.3) / 0.35)) : 0.7; kn.push(nk, nk, nk, nk);
      const w = r.s ? Math.min(r.w, ATLAS_W / PXM) : PLATE_W, h = r.s ? SIGN_H : PLATE_H, yc = r.s ? r.y || 3.45 : 2.6, dy = yc - 3.45;
      // стена смотрит по углу a: нормаль (sin a, cos a), вдоль стены (cos a, -sin a)
      const nx = Math.sin(r.a), nz = Math.cos(r.a), ux = Math.cos(r.a), uz = -Math.sin(r.a);
      if (r.s) {
        const c = neonOf(r), hh = hash(r.z, r.x), ex = (u, y, o) => [r.x + ux * u + nx * o, y, r.z + uz * u + nz * o];
        if (c && hh < 0.75) tube(r, w, h, yc, neon.COL[c]);
        if (hh > 0.45) S.fringe(ex(-w / 2 - 0.5, 4.35 + dy, 0.24), ex(w / 2 + 0.5, 4.35 + dy, 0.24), { c: hh > 0.8 ? "cyan" : hh > 0.62 ? "warm" : "white", step: 0.26 });
        else if (hh > 0.2) S.line(ex(-w / 2 - 0.8, 4.25 + dy, 0.26), ex(w / 2 + 0.8, 4.25 + dy, 0.26), { c: "warm", step: 0.3, sag: 0.12, s: 0.07 });
      }
      const hx = ux * w / 2, hz = uz * w / 2, off = r.s ? 0.15 : 0.03, ox = r.x + nx * off, oz = r.z + nz * off;
      pos.push(ox - hx, yc - h / 2, oz - hz, ox + hx, yc - h / 2, oz + hz, ox + hx, yc + h / 2, oz + hz, ox - hx, yc + h / 2, oz - hz);
      const u0 = sx / ATLAS_W, u1 = (sx + sw) / ATLAS_W, v0 = 1 - (sy + sh) / H, v1 = 1 - sy / H;
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      idx.push(q, q + 1, q + 2, q, q + 2, q + 3); q += 4;
    });
    if (!q) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("aN", new THREE.Float32BufferAttribute(kn, 1));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mat.onBeforeCompile = (sh) => { sh.uniforms.uLit = U.uLit; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aN; varying float vN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvN = aN;"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vN; uniform float uLit;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= mix(1.0, vN, uLit);"); }; mat.customProgramCacheKey = () => "sign";
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 1;
    scene.add(mesh);
    const extra = []; const pts = S.build(); if (pts) extra.push(pts);
    if (ti.length) { const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute("color", new THREE.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeBoundingSphere(); extra.push(new THREE.Mesh(tg, tubeM)); }
    for (const e of extra) scene.add(e);
    return { mesh, tex, mat, extra };
  }

  function drop(tk) {
    const b = built.get(tk);
    built.delete(tk); hooks.gone(tk);
    if (!b) return;
    for (const e of b.extra) { scene.remove(e); e.geometry.dispose(); }
    scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mat.dispose(); b.tex.dispose();
  }

  let tick = 0, night = 0;
  // раз в полсекунды: подгружаем данные и строим надписи в радиусе одного тайла от игрока
  function update(px, pz, nightK = 0) {
    night = nightK;
    for (const b of built.values()) if (b) b.mat.color.setScalar(0.5 + neon.lit * 0.95);
    tubeM.color.setScalar(0.18 + neon.lit * 2.4); U.uLit.value = Math.min(1, neon.lit);
    if (--tick > 0) return;
    tick = 15;
    const gi = Math.floor(px / GROUP), gj = Math.floor(pz / GROUP);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const cx = (gi + a) * GROUP, cz = (gj + b) * GROUP;
      if (Math.abs(px - Math.max(cx, Math.min(cx + GROUP, px))) < 400 && Math.abs(pz - Math.max(cz, Math.min(cz + GROUP, pz))) < 400) loadGroup(gi + a, gj + b);
    }
    const ti = Math.floor(px / TILE), tj = Math.floor(pz / TILE);
    // свой тайл первым, потом соседние
    const want = new Set();
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) want.add((ti + a) + "," + (tj + b));
    for (const tk of [...built.keys()]) if (!want.has(tk)) {
      const [i, j] = tk.split(",").map(Number);
      if (Math.abs(i - ti) > 2 || Math.abs(j - tj) > 2) drop(tk);
    }
    let budget = 2;
    for (const tk of want) {
      if (built.has(tk) || budget <= 0 || !hooks.ready(tk)) continue; const [gx, gz] = tk.split(",").map((q) => Math.floor((+q * TILE) / GROUP)); if (have(gx, gz) && !came.has(gx + "," + gz)) { loadGroup(gx, gz); continue; } if (!byTile.has(tk) && !hooks.extra(tk).length) continue;
      const nb = build(tk); if (nb) { nb.mesh.visible = shown; for (const e of nb.extra) e.visible = shown; }
      built.set(tk, nb); budget--;
    }
  }
  function clear() { for (const tk of [...built.keys()]) drop(tk); }
  let shown = true;
  function setOn(v) { shown = v; for (const b of built.values()) if (b) { b.mesh.visible = v; for (const e of b.extra) e.visible = v; } }
  // вывески магазинов рядом с точкой
  function nearby(x, z, r) {
    const out = [];
    for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++) for (let j = Math.floor((z - r) / TILE); j <= Math.floor((z + r) / TILE); j++)
      for (const q of byTile.get(i + "," + j) || []) if (q.s && !q.hide && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r) out.push(q);
    return out;
  }
  return { hooks, nearby, update, clear, setOn, get count() { return built.size; }, get meshes() { return [...built.values()].filter(Boolean).map((b) => b.mesh); } };
}
