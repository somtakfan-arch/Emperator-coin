// Лепные картинки для известных домов: рисуем силуэт на холсте, потом «лепим» из него рельеф светом сверху слева.
// Всё нарисовано здесь же, чужих картинок нет.
const PI = Math.PI, C = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

// из белого силуэта делаем камень: высота = размытая маска, свет слева сверху
function emboss(mask, col, deep = 1) {
  const w = mask.width, h = mask.height, B = (r) => { const c = C(w, h), g = c.getContext("2d", { willReadFrequently: true }); g.filter = `blur(${r}px)`; g.drawImage(mask, 0, 0); return g.getImageData(0, 0, w, h).data; };
  const m = mask.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h), a = B(w / 160), b = B(w / 46), out = C(w, h), g = out.getContext("2d"), I = g.createImageData(w, h), base = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  // высота: полутон в самом рисунке (серым отмечены складки) и скругление к краям
  const H = (D, x, y) => { x = x < 0 ? 0 : x >= w ? w - 1 : x; y = y < 0 ? 0 : y >= h ? h - 1 : y; const i = (y * w + x) * 4; return (D[i + 3] / 255) * (0.35 + (0.65 * D[i]) / 255); };
  const s = Math.max(1, Math.round(w / 300)), t = Math.max(2, Math.round(w / 110));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, d = (H(a, x + s, y + s) - H(a, x - s, y - s)) * 0.9 + (H(b, x + t, y + t) - H(b, x - t, y - t)) * 1.5, k = Math.max(0.34, Math.min(1.32, 0.94 + d * deep)); for (let j = 0; j < 3; j++) I.data[i + j] = Math.min(255, base[j] * k); I.data[i + 3] = m.data[i + 3]; }
  g.putImageData(I, 0, 0); return out;
}

// кисть: линии с круглыми концами и переменной толщиной, координаты 0…100
function brush(g, w) {
  const u = w / 100, set = (v) => { const q = Math.round(255 * v); g.fillStyle = g.strokeStyle = `rgb(${q},${q},${q})`; };
  g.lineCap = "round"; g.lineJoin = "round"; set(1);
  // толстая живая линия через точки [x, y, толщина]
  const limb = (P, v = 1) => { set(v); for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k <= 14; k++) { const t = k / 14, f = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); g.beginPath(); g.arc(f(0) * u, f(1) * u, Math.max(0.1, f(2) / 2) * u, 0, 7); g.fill(); } } };
  const poly = (P, v = 1) => { set(v); g.beginPath(); P.forEach((p, i) => (p.length === 2 ? (i ? g.lineTo(p[0] * u, p[1] * u) : g.moveTo(p[0] * u, p[1] * u)) : g.bezierCurveTo(p[0] * u, p[1] * u, p[2] * u, p[3] * u, p[4] * u, p[5] * u))); g.closePath(); g.fill(); };
  const oval = (x, y, rx, ry, a = 0, v = 1) => { set(v); g.beginPath(); g.ellipse(x * u, y * u, rx * u, ry * u, a, 0, 7); g.fill(); };
  const line = (P, t, v = 0.3) => { set(v); g.lineWidth = t * u; g.beginPath(); P.forEach((p, i) => (p.length === 2 ? (i ? g.lineTo(p[0] * u, p[1] * u) : g.moveTo(p[0] * u, p[1] * u)) : g.quadraticCurveTo(p[0] * u, p[1] * u, p[2] * u, p[3] * u))); g.stroke(); };
  return { limb, poly, oval, line, set, u };
}

const ART = {
  // лев на задних лапах, смотрит вправо
  lion(g, w) {
    const { limb, poly, oval, line } = brush(g, w);
    limb([[27, 66, 4], [16, 62, 3.4], [10, 50, 3], [15, 38, 3], [10, 26, 2.6], [15, 16, 3]]); for (const [x, y, a] of [[15, 13, -0.5], [19, 16, 0.5], [11, 17, -1.2]]) oval(x, y, 2.6, 6, a);
    limb([[33, 70, 17], [30, 80, 11], [38, 86, 7], [34, 94, 6], [42, 96, 5]], 0.8); limb([[52, 40, 12], [66, 44, 8], [74, 37, 6.4], [80, 38, 6]], 0.8);
    limb([[35, 72, 22], [38, 60, 20], [47, 46, 23], [54, 36, 22]]); limb([[37, 72, 20], [48, 80, 11], [46, 89, 7], [54, 95, 6], [61, 95, 5]]); limb([[53, 42, 13], [66, 54, 8.6], [76, 52, 6.6], [83, 55, 6]]);
    for (const [x, y] of [[61, 95], [42, 96], [83, 55], [80, 38]]) for (let i = 0; i < 3; i++) limb([[x, y, 3.6], [x + 5, y - 2.2 + i * 2.2, 1.6]]);
    // грива: крупные волнистые пряди в два ряда, от темени до груди
    for (const [n, r, v] of [[13, 19, 0.7], [11, 14, 0.86]]) for (let i = 0; i < n; i++) { const a = -1.75 - (i * 3.7) / (n - 1), x = 57 + Math.cos(a) * 6, y = 27 + Math.sin(a) * 7; limb([[x, y, 9], [57 + Math.cos(a) * r * 0.72, 28 + Math.sin(a) * r * 0.84, 7.4], [57 + Math.cos(a - 0.2) * r, 29 + Math.sin(a - 0.2) * r * 1.16, 2.4]], v); }
    oval(62, 22, 9, 9); limb([[64, 24, 11], [71, 25.6, 8.6], [74, 26, 7]]); limb([[63, 31, 6], [68, 33.4, 5], [71, 33, 3.4]], 0.9); oval(77, 23.8, 2.2, 1.7, 0.2, 0.4); line([[76.6, 29.2], [70, 30.4], [65, 29.6]], 1.2, 0.12); oval(67.4, 19.6, 1.6, 1.1, 0.2, 0.08); line([[64.6, 17.4], [68, 16.2, 71, 18]], 0.9, 0.35); limb([[57, 14.6, 5.6], [55.4, 11.6, 3.2]]); oval(56.6, 13.8, 1.3, 1.7, -0.3, 0.4); for (const [x, y] of [[45, 40], [49, 46], [43, 50]]) line([[x, y], [x + 4, y + 3, x + 3, y + 8]], 0.9, 0.45); line([[37, 63], [44, 66, 47, 74]], 0.9, 0.45);
  },
  // единорог на задних ногах, смотрит влево
  unicorn(g, w) {
    const { limb, poly, oval, line } = brush(g, w);
    limb([[70, 66, 4], [82, 60, 5], [90, 68, 6], [87, 80, 5], [93, 90, 2]]); limb([[72, 66, 3], [84, 66, 4], [84, 78, 4], [82, 88, 1.6]], 0.8);
    limb([[66, 70, 15], [71, 80, 8], [64, 87, 5], [68, 95, 5]], 0.8); limb([[47, 40, 10], [34, 40, 6.4], [28, 32, 4.4], [21, 34, 4.4]], 0.8);
    limb([[65, 71, 20], [61, 59, 18], [53, 47, 20], [48, 38, 17]]); limb([[63, 72, 17], [54, 80, 8.4], [57, 89, 5.2], [49, 95, 5]]); limb([[49, 42, 12], [36, 52, 7], [27, 48, 4.8], [20, 54, 4.6]]);
    for (const [x, y, a] of [[67, 97, 0], [47.6, 97, 0], [19, 56, 0.5], [19.4, 35.4, 0.5]]) oval(x, y, 3.6, 2.2, a, 0.7);
    limb([[49, 38, 16], [47, 27, 12], [44, 19, 10]]); limb([[44, 18, 11], [36, 23, 8], [30, 28, 5.6]]); poly([[40, 13.5], [17.5, 1.5], [36.4, 17]]); line([[36, 12.6], [34.4, 14.4]], 0.9, 0.25); line([[31.6, 10.2], [30.2, 11.8]], 0.9, 0.25); line([[27.2, 7.8], [26, 9.2]], 0.9, 0.25); limb([[47, 14, 4], [49, 8.4, 1.4]]);
    for (let i = 0; i < 8; i++) { const t = i / 7, x = 48.5 + t * 5.5, y = 13 + t * 26; limb([[x, y, 5], [x + 7, y + 1.5, 4], [x + 11, y + 6.5, 1.2]], 0.84); } oval(38.6, 19.6, 1.5, 1.1, 0.4, 0.1); oval(29.4, 27.4, 1, 0.8, 0, 0.2); line([[29.6, 30.6], [33.4, 29.4]], 0.8, 0.2); line([[64, 62], [58, 66, 57, 74]], 0.9, 0.45);
  },
  // всадник с копьём и змей под копытами, смотрит вправо
  george(g, w) {
    const { limb, poly, oval, line } = brush(g, w);
    // змей
    limb([[12, 88, 1.6], [22, 92, 5], [34, 86, 7], [46, 91, 8], [58, 88, 8], [68, 91, 7], [76, 85, 6], [80, 78, 5]], 0.86); limb([[80, 78, 5], [87, 77, 4.4], [92, 79, 2]], 0.86); limb([[84, 80, 3], [90, 83, 1.4]], 0.8); poly([[50, 87], [44, 74, 34, 72, 28, 74], [36, 78, 38, 84, 40, 88]], 0.62); line([[48, 86], [40, 79, 31, 75]], 0.8, 0.95);
    // конь на дыбах
    limb([[20, 54, 5], [11, 60, 6], [9, 72, 5], [13, 80, 1.6]], 0.86); limb([[29, 60, 13], [33, 70, 8], [27, 76, 5], [30, 84, 4.6]], 0.76); limb([[60, 50, 10], [72, 54, 6.6], [78, 62, 4.6], [74, 68, 4.4]], 0.76);
    limb([[28, 58, 21], [40, 55, 19], [53, 49, 20], [61, 43, 17]]); limb([[27, 61, 15], [22, 71, 8], [17, 77, 5], [21, 85, 4.8]]); limb([[60, 46, 12], [73, 45, 7], [81, 51, 4.8], [79, 58, 4.6]]); limb([[62, 42, 15], [69, 32, 12], [73, 25, 10]]); limb([[73, 25, 10], [80, 30, 7.4], [85, 34, 5.6]]); limb([[71, 20, 4], [71, 15, 1.4]]); for (let i = 0; i < 6; i++) { const t = i / 5, x = 69 - t * 9, y = 22 + t * 16; limb([[x, y, 4.6], [x - 6, y - 1, 3.6], [x - 9, y + 3.6, 1.2]], 0.84); } oval(77, 26, 1.2, 1, 0, 0.1); line([[62, 48], [70, 40, 77, 33]], 0.9, 0.4);
    // всадник, плащ, щит, копьё
    poly([[42, 24], [30, 26, 20, 30, 10, 26], [16, 36, 24, 44, 36, 46], [42, 42, 44, 34, 42, 24]], 0.74); line([[40, 28], [28, 33, 16, 31]], 0.8, 0.98); line([[40, 34], [30, 39, 22, 38]], 0.8, 0.98); limb([[44, 28, 12], [45, 40, 11]]); limb([[45, 43, 9], [53, 55, 7], [51, 66, 5], [57, 70, 4]]); oval(47, 17, 5.4, 6); limb([[42, 12.6, 3], [47, 9.6, 3.4], [52.4, 12.6, 3]], 0.8); limb([[46, 10, 2.4], [42, 5, 3], [36, 6, 1.4]], 0.9); limb([[47, 27, 6.6], [57, 31, 5.4], [62, 26, 4.8]]); set2(g, w, [[36, 4], [88, 82]], 1.9);
    function set2(q, W, L, t) { const u = W / 100; q.strokeStyle = "#ffffff"; q.lineWidth = t * u; q.beginPath(); q.moveTo(L[0][0] * u, L[0][1] * u); q.lineTo(L[1][0] * u, L[1][1] * u); q.stroke(); }
  },
};
ART.horseman = ART.george;

// солнечные часы над воротами Печатного двора: голубой круг, римские цифры, лучи
function sun(w) { const c = C(w, w), g = c.getContext("2d"); g.translate(w / 2, w / 2); const r = w * 0.49; g.fillStyle = "#f1ece0"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.fillStyle = "#3f6fa3"; g.beginPath(); g.arc(0, 0, r * 0.92, 0, 7); g.fill(); g.fillStyle = "#e7c15c"; for (let i = 0; i < 24; i++) { g.save(); g.rotate((i * PI) / 12); g.beginPath(); g.moveTo(-r * 0.05, -r * 0.2); g.lineTo(0, -r * (i % 2 ? 0.42 : 0.56)); g.lineTo(r * 0.05, -r * 0.2); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, r * 0.26, 0, 7); g.fill(); g.fillStyle = "#f4ead0"; g.font = `700 ${w * 0.085}px Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle"; ["VI", "VII", "VIII", "IX", "X", "XI", "XII", "I", "II", "III", "IV", "V", "VI"].forEach((t, i) => { const a = PI - (i * PI) / 12; g.fillText(t, Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74); }); g.strokeStyle = "#8a5a1e"; g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.1, r * 0.6); g.stroke(); return c; }

// глобус: очертания материков грубыми многоугольниками, долгота и широта
const LAND = [
  [-168, 66, -156, 71, -125, 70, -95, 73, -82, 68, -64, 60, -56, 52, -66, 45, -75, 38, -81, 26, -90, 30, -97, 26, -95, 17, -83, 9, -92, 15, -105, 20, -115, 30, -124, 40, -125, 50, -140, 60, -160, 57],
  [-78, 8, -60, 10, -50, 0, -35, -7, -40, -22, -55, -35, -65, -42, -68, -55, -74, -50, -71, -30, -70, -18, -81, -5],
  [-16, 15, -17, 28, -6, 35, 10, 37, 32, 31, 43, 12, 51, 11, 40, -4, 40, -16, 33, -27, 19, -35, 12, -17, 9, 4, -8, 5],
  [-9, 38, -9, 43, 0, 47, 5, 53, 9, 58, 6, 62, 24, 71, 40, 66, 60, 69, 78, 73, 105, 77, 140, 73, 178, 68, 162, 60, 156, 52, 142, 59, 135, 45, 127, 36, 121, 30, 109, 20, 103, 9, 98, 16, 90, 22, 80, 9, 72, 20, 60, 25, 57, 18, 44, 13, 35, 30, 36, 37, 26, 38, 15, 40, 3, 42],
  [114, -22, 122, -17, 131, -12, 142, -11, 153, -27, 148, -38, 138, -35, 116, -34], [-52, 60, -42, 60, -20, 70, -20, 82, -55, 82, -58, 74], [-180, -78, -90, -73, -60, -66, 0, -70, 90, -66, 180, -74, 180, -90, -180, -90], [130, 32, 141, 36, 143, 44, 139, 38], [44, -15, 50, -16, 46, -25], [96, 5, 106, -6, 115, -8, 118, 4, 108, 1], [-8, 51, -1, 51, -3, 58, -6, 57],
];
function globe(w, h) { const c = C(w, h), g = c.getContext("2d"); const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#9fd0e8"); q.addColorStop(0.5, "#4f9fd0"); q.addColorStop(1, "#8cc3e0"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = w / 520; for (let i = 0; i <= 24; i++) { g.beginPath(); g.moveTo((w * i) / 24, 0); g.lineTo((w * i) / 24, h); g.stroke(); } for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(0, (h * i) / 12); g.lineTo(w, (h * i) / 12); g.stroke(); } g.lineJoin = "round"; for (const L of LAND) { g.beginPath(); for (let i = 0; i < L.length; i += 2) { const x = ((L[i] + 180) / 360) * w, y = ((90 - L[i + 1]) / 180) * h; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fillStyle = "#e9c56a"; g.fill(); g.strokeStyle = "#a9752e"; g.lineWidth = w / 260; g.stroke(); } return c; }

// витраж небольшого купола: голубые стёкла секторами, к вершине светлее
function cup(w, h) { const c = C(w, h), g = c.getContext("2d"), n = 24, T = ["#6fa9b8", "#86bcc4", "#5f97ae", "#94c4c0", "#77b0bd"]; for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { g.fillStyle = T[(i * 7 + j * 3 + ((i * j) % 4)) % 5]; g.fillRect((w * i) / n, (h * j) / 7, w / n + 1, h / 7 + 1); } const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "rgba(235,248,245,.55)"); q.addColorStop(0.6, "rgba(235,248,245,.05)"); q.addColorStop(1, "rgba(20,50,66,.35)"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(236,240,238,.85)"; g.lineWidth = w / 420; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo((w * i) / n, 0); g.lineTo((w * i) / n, h); g.stroke(); } for (let j = 1; j < 7; j++) { g.beginPath(); g.moveTo(0, (h * j) / 7); g.lineTo(w, (h * j) / 7); g.stroke(); } return c; }

export function draw(kind, w, h = w, col = "#f2eee4", deep = 1) {
  if (kind === "sun") return sun(w); if (kind === "globe") return globe(w, h); if (kind === "cup") return cup(w, h);
  const m = C(w, h); ART[kind](m.getContext("2d"), w, h); return emboss(m, col, deep);
}
