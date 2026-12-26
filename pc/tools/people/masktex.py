# Рисунки масок: набивной платок с «огурцами», вязка балаклавы и вязка с оленями. Кладутся в верхнюю половину картинки gear, она освободилась от старого жилета.
import os, math, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from masks import LAY
SS = 3

def boteh(d, x, y, R, rot, flip=1, ink=(236, 232, 222), base=(118, 118, 118), core=True, dots=True):
    """огурец: круг, из которого завивается хвостик. Рисуем кругами вдоль хребта"""
    s = np.linspace(0, 1, 46); a = rot + flip * 2.1 * s ** 1.7; dx = np.cumsum(np.cos(a)) / 46 * R * 2.5; dy = np.cumsum(np.sin(a)) / 46 * R * 2.5; X, Y = x + dx, y + dy; rr = R * (1 - s) ** 0.82
    def body(grow, col):
        for i in range(46):
            q = rr[i] + grow * (1 if rr[i] > R * 0.25 else 0.6)
            if q > 0.4: d.ellipse((X[i] - q, Y[i] - q, X[i] + q, Y[i] + q), fill=col)
    if dots:
        n = np.stack([-np.sin(a), np.cos(a)], 1)
        for sd in (-1, 1):
            for i in range(2, 44, 5): q = rr[i] + R * 0.34; r = R * 0.075; cx, cy = X[i] + n[i, 0] * sd * q, Y[i] + n[i, 1] * sd * q; d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=ink)
        for t in np.linspace(rot + 2.0, rot + 2 * math.pi - 2.0, 6): r = R * 0.075; cx, cy = x + math.cos(t) * R * 1.34, y + math.sin(t) * R * 1.34; d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=ink)
    body(0, ink); body(-R * 0.13, base); body(-R * 0.27, ink); body(-R * 0.38, base)
    if core:
        for t in range(6): b = t * math.pi / 3 + rot; r = R * 0.115; cx, cy = x + math.cos(b) * R * 0.30, y + math.sin(b) * R * 0.30; d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=ink)
        r = R * 0.12; d.ellipse((x - r, y - r, x + r, y + r), fill=ink)
def bloom(d, x, y, R, n=6, ink=(236, 232, 222), base=(118, 118, 118)):
    for t in range(n): b = t * 2 * math.pi / n; r = R * 0.34; cx, cy = x + math.cos(b) * R * 0.6, y + math.sin(b) * R * 0.6; d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=ink)
    r = R * 0.42; d.ellipse((x - r, y - r, x + r, y + r), fill=base); r = R * 0.22; d.ellipse((x - r, y - r, x + r, y + r), fill=ink)

def border(d, path, w, inside, ink=(236, 232, 222), base=(118, 118, 118)):
    """кайма вдоль края: две линейки, между ними цветы и точки. path — ломаная, inside — с какой стороны от хода ткань (1 слева)"""
    P0 = np.array(path, float); q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P0, axis=0), axis=1))]; L = q[-1]; s = np.linspace(0, L, 200); X = np.stack([np.interp(s, q, P0[:, 0]), np.interp(s, q, P0[:, 1])], 1); T = np.gradient(X, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([T[:, 1], -T[:, 0]], 1) * inside; P = lambda z, h: tuple(np.array([np.interp(z, s, X[:, 0]) + np.interp(z, s, N[:, 0]) * h, np.interp(z, s, X[:, 1]) + np.interp(z, s, N[:, 1]) * h])); row = lambda h: [tuple(v) for v in X + N * h]
    d.polygon(row(-w) + row(w * 1.0)[::-1], fill=base)
    for h, k in ((0.10, 0.045), (0.92, 0.045), (1.04, 0.022)): d.line(row(h * w), fill=ink, width=max(1, int(k * w)), joint='curve')
    m = int(L / (w * 0.92)); st = L / m
    for i in range(m + 1):
        bloom(d, *P(i * st, w * 0.51), w * 0.27)
        if i < m:
            e = P((i + 0.5) * st, w * 0.51); r = w * 0.10; d.ellipse((e[0] - r, e[1] - r, e[0] + r, e[1] + r), fill=ink); [d.ellipse((g[0] - r * 0.5, g[1] - r * 0.5, g[0] + r * 0.5, g[1] + r * 0.5), fill=ink) for g in (P((i + 0.5) * st, w * 0.26), P((i + 0.5) * st, w * 0.76))]

def kerchief():
    """половина платка: слева середина, снизу по косой край"""
    a = LAY['band']; W, H = (a[2] - a[0]) * SS, (a[3] - a[1]) * SS; im = Image.new('RGB', (W, H), (118, 118, 118)); d = ImageDraw.Draw(im); u = W / 508
    # поле: крупные огурцы у середины, мелкие и цветы между ними
    for x, y, R, rot, fl in ((56, 86, 23, -1.0, 1), (128, 150, 19, 2.2, -1), (132, 52, 17, 0.5, 1), (204, 96, 20, -0.7, 1), (282, 54, 18, 2.4, -1), (278, 134, 15, 0.4, 1), (62, 196, 18, 0.7, -1), (352, 92, 16, -0.6, 1), (412, 46, 15, 2.3, -1), (150, 212, 13, -0.4, 1), (474, 60, 12, 0.3, 1), (20, 146, 11, 1.4, 1)): boteh(d, x * u, y * u, R * u, rot, fl)
    for x, y, R in ((0, 40, 17), (92, 28, 9), (172, 26, 8), (240, 30, 9), (330, 32, 8), (166, 116, 8), (94, 122, 9), (236, 154, 9), (318, 108, 9), (380, 60, 8), (446, 84, 9), (18, 100, 8), (108, 200, 8), (204, 176, 9), (30, 232, 9), (0, 196, 12), (376, 128, 8), (452, 20, 7), (500, 28, 8), (102, 90, 6), (188, 58, 6), (246, 70, 6), (322, 66, 6)): bloom(d, x * u, y * u, R * u)
    # край платка на картинке: от низа середины к узлу. Высота там h = H·(1−u)^0.94 + запас
    k = 0.160 / 0.174; pts = [((q * 508) * u, ((1 - q / 1.04) ** 0.94 * k + 0.014 / 0.174) * H) for q in np.linspace(0, 1, 9)]
    border(d, pts, 25 * u, 1)
    d.rectangle((0, 0, W, 9 * u), fill=(118, 118, 118)); d.line([(0, 10 * u), (W, 10 * u)], fill=(236, 232, 222), width=int(1.6 * u)); return im
def corner():
    a = LAY['tail']; W, H = (a[2] - a[0]) * SS, (a[3] - a[1]) * SS; im = Image.new('RGB', (W, H), (118, 118, 118)); d = ImageDraw.Draw(im); u = W / 92
    boteh(d, 46 * u, 40 * u, 15 * u, 1.2, 1); bloom(d, 24 * u, 78 * u, 7 * u); bloom(d, 68 * u, 84 * u, 7 * u); bloom(d, 46 * u, 104 * u, 9 * u)
    v = np.linspace(0, 1, 14); half = np.clip(1.06 - v ** 1.5, 0.05, 1) / 1.0
    for sd in (1, -1): border(d, [(W / 2 - sd * W / 2 * f, q * H) for q, f in zip(v, half)], 15 * u, sd)
    return im
def knot():
    a = LAY['knot']; W, H = (a[2] - a[0]) * SS, (a[3] - a[1]) * SS; im = Image.new('RGB', (W, H), (118, 118, 118)); d = ImageDraw.Draw(im); u = W / 144
    for x, y, R in ((28, 26, 9), (70, 60, 10), (112, 30, 9), (60, 16, 6), (116, 72, 7), (22, 70, 7)): bloom(d, x * u, y * u, R * u)
    return im

DEER = '''
..#.#..#..............
..#.#.##.#............
...###.##.............
.....##.#.............
......##..............
....#####.............
...##.####............
...########...........
......#####...........
.......####...........
.......#############..
........#############.
........###########.##
........###########...
........###########...
........###....####...
........##......###...
........##......##....
........#........#....
........#........#....
.......##.......##....
'''.strip().split('\n')
FLAKE = '''
.....#.....
...#.#.#...
....###....
.#...#...#.
..##.#.##..
#####.#####
..##.#.##..
.#...#...#.
....###....
...#.#.#...
.....#.....
'''.strip().split('\n')
def chart(nc=26, nr=74):
    """рисунок по петлям: 1 — белое, 2 — вторая краска. Справа и слева повторяется зеркально"""
    C = np.zeros((nr, nc), int); put = lambda S, r, c, v=1: [C.__setitem__((r + i, (c + j)), v) for i, q in enumerate(S) for j, z in enumerate(q) if z == '#' and 0 <= r + i < nr and 0 <= c + j < nc]
    for r0 in (1, 30, 60): 
        for c in range(nc): C[r0 + (c % 4 if c % 4 < 3 else 1), c] = 1; C[r0 + 5, c] = 1 if c % 2 else 0; C[r0 - 1, c] = 2
    put(FLAKE, 9, -5 + 0); put(FLAKE, 9, 8); put(FLAKE, 9, 21); put(DEER, 38, 2); [C.__setitem__((22 + abs(c % 8 - 4), c), 2) for c in range(nc)]; [C.__setitem__((24 + abs(c % 8 - 4), c), 1) for c in range(nc)]; C[68, :] = 1; C[70, ::2] = 1; C[72, :] = 2; return C
def knitted(a, C=None, nc=26, nr=74):
    """лицевая гладь: петли-галочки. Возвращает цвет, долю краски, высоту в мм и тень"""
    W, H = (a[2] - a[0]) * SS, (a[3] - a[1]) * SS; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); x, y = xx / W * nc, yy / H * nr; c = np.floor(x); fx = x - c - 0.5; r = np.random.default_rng(4); jit = ndimage.gaussian_filter(r.normal(size=(H, W)).astype(np.float32), 26); jit /= jit.std(); ty = y - np.abs(fx) * 1.45 + 0.06 * jit; row = np.floor(ty); f = ty - row; yarn = np.sqrt(np.clip(1 - ((f - 0.5) / 0.5) ** 2, 0, 1)); prof = np.sqrt(np.clip(1 - (np.abs(np.abs(fx) - 0.25) / 0.27) ** 2, 0, 1)); h = yarn ** 0.8 * prof ** 0.7
    g = ndimage.gaussian_filter(r.normal(size=(H, W)).astype(np.float32), 1.3); g /= g.std(); tw = 0.5 + 0.5 * np.sin((ty * 2 + np.abs(fx) * 3) * 2 * np.pi); shade = 0.62 + 0.42 * h + 0.045 * g + 0.05 * tw * h; k = np.zeros((H, W), int) if C is None else C[np.clip(row, 0, nr - 1).astype(int), np.clip(c, 0, nc - 1).astype(int)]; return shade, k, 0.42 * h + 0.03 * g, 0.62 + 0.38 * h

def gear(d, *_):
    C = np.asarray(Image.open(f'{d}/cloth/gear.webp').convert('RGBA'), np.float32) / 255; N = np.asarray(Image.open(f'{d}/clothn/gear.webp').convert('RGBA'), np.float32) / 255; C, N = C.copy(), N.copy(); C[:512] = (0.455, 0.455, 0.455, 1.0); N[:512] = (0.5, 0.5, 0.92, 1.0); down = lambda q: q.reshape(q.shape[0] // SS, SS, q.shape[1] // SS, SS, -1).mean((1, 3))
    def relief(h, mm): px = mm / SS; gx, gy = -np.gradient(h, axis=1) / px, np.gradient(h, axis=0) / px; l = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.stack([gx * l * 0.5 + 0.5, gy * l * 0.5 + 0.5], -1)
    # платок: белое своё, остальное красится. Краска чуть впитана, нить видна
    for k, im, mm in (('band', kerchief(), 0.61), ('tail', corner(), 0.58), ('knot', knot(), 0.40), ('inside', None, 0.6), ('strap', None, 0.6)):
        a = LAY[k]; W, H = (a[2] - a[0]) * SS, (a[3] - a[1]) * SS; p = np.zeros((H, W), np.float32) if im is None else np.clip((np.asarray(im, np.float32)[..., 0] / 255 - 0.4627) / 0.46, 0, 1); r = np.random.default_rng(7); g = ndimage.gaussian_filter(r.normal(size=(H, W)).astype(np.float32), 1.6); g /= g.std(); b = ndimage.gaussian_filter(r.normal(size=(H, W)).astype(np.float32), 40); b /= b.std(); yy, xx = np.mgrid[0:H, 0:W]; w = np.sin(xx * 2 * np.pi / 5.2) * 0.5 + np.sin(yy * 2 * np.pi / 5.2) * 0.5
        base = 0.455 * (1 + 0.05 * g + 0.045 * w + 0.03 * b) * (0.80 if k == 'inside' else 1); ink = np.stack([v * (0.93 + 0.04 * g + 0.04 * w + 0.03 * b) for v in (0.80, 0.78, 0.72)], -1); pp = np.clip(p * (0.94 + 0.05 * g), 0, 1)[..., None]; q = down(np.concatenate([base[..., None] * (1 - pp) + ink * pp, 1 - pp], -1)); s = np.s_[a[1]:a[3], a[0]:a[2]]; al = q[..., 3:]; C[s] = np.concatenate([q[..., :3], al], -1); H_ = 0.03 * w + 0.02 * g + 0.10 * b
        if k in ('band', 'tail'): hem = np.exp(-((yy / SS - 9) / 1.4) ** 2) if k == 'band' else 0; H_ = H_ - 0.35 * hem
        N[s] = np.concatenate([down(relief(H_, mm)), np.full((a[3] - a[1], a[2] - a[0], 1), 0.90), np.full((a[3] - a[1], a[2] - a[0], 1), 1.0)], -1)
    # вязка
    white, second = np.array([0.80, 0.79, 0.75]), np.array([0.115, 0.30, 0.17])
    for k, ch in (('knit', None), ('nordic', chart())):
        a = LAY[k]; sh, q, h, ao = knitted(a, ch); col = np.where((q == 1)[..., None], white * sh[..., None], np.where((q == 2)[..., None], second * sh[..., None], 0.455 * sh[..., None])); s = np.s_[a[1]:a[3], a[0]:a[2]]; C[s] = down(np.concatenate([col, (q == 0).astype(np.float32)[..., None]], -1)); N[s] = np.concatenate([down(relief(h, 0.31)), np.full((a[3] - a[1], a[2] - a[0], 1), 0.95), down(ao[..., None])], -1)
    a = LAY['rib']; W, H = (a[2] - a[0]) * SS, (a[3] - a[1]) * SS; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); f = (xx / W * 26) % 1; h = np.sqrt(np.clip(1 - ((f - 0.5) / 0.42) ** 2, 0, 1)); g = ndimage.gaussian_filter(np.random.default_rng(5).normal(size=(H, W)).astype(np.float32), 1.4); g /= g.std(); t = 0.5 + 0.5 * np.cos(yy / H * 2 * np.pi * 9); sh = 0.60 + 0.42 * h + 0.05 * t * h + 0.04 * g; s = np.s_[a[1]:a[3], a[0]:a[2]]; C[s] = np.concatenate([down(np.repeat((0.455 * sh)[..., None], 3, -1)), np.ones((a[3] - a[1], a[2] - a[0], 1))], -1); N[s] = np.concatenate([down(relief(0.55 * h + 0.06 * t * h, 0.35)), np.full((a[3] - a[1], a[2] - a[0], 1), 0.95), down((0.58 + 0.42 * h)[..., None])], -1)
    w = lambda q, f, z: Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=z, method=5, exact=True); w(C, f'{d}/cloth/gear.webp', 92); w(N, f'{d}/clothn/gear.webp', 93); print('  gear', os.path.getsize(f'{d}/cloth/gear.webp') // 1024, 'КБ', os.path.getsize(f'{d}/clothn/gear.webp') // 1024, 'КБ')

# ───────── головы-маски: у каждой половина лица и половина затылка, слева середина ─────────
from masks import TOYS, HALF, EYE as M_EYE, EAR as M_EAR, SKIN as M_SKIN, RED as M_RED, CARROT as M_CARROT
KX, KY = 250 / 0.135, 504 / 0.30
px_ = lambda x, y: ((x * KX + 3) * SS, ((0.150 - y) * KY + 4) * SS)  # метры от середины и от глаз → точка картинки
class Half:
    """половина головы: рисуем в три раза крупнее. c — цвет, r — шершавость, h — высота в мм"""
    def __init__(s, seed): s.W, s.H = 256 * SS, 512 * SS; yy, xx = np.mgrid[0:s.H, 0:s.W].astype(np.float32); s.x = (xx / SS - 3) / KX; s.y = 0.150 - (yy / SS - 4) / KY; s.c = np.zeros((s.H, s.W, 3), np.float32); s.r = np.full((s.H, s.W), 0.92, np.float32); s.h = np.zeros((s.H, s.W), np.float32); s.ao = np.ones((s.H, s.W), np.float32); s.rng = np.random.default_rng(seed)
    def noise(s, sig, seed=None): q = ndimage.gaussian_filter((np.random.default_rng(seed) if seed is not None else s.rng).normal(size=(s.H, s.W)).astype(np.float32), sig, mode='reflect'); return q / q.std()
    def mix(s, col, k): s.c += (np.array(col, np.float32) / 255 - s.c) * np.clip(k, 0, 1)[..., None]
    def win(s, box): return np.s_[box[1] * SS:box[3] * SS, box[0] * SS:box[2] * SS]
    def out(s):
        k = lambda q: q.reshape(512, SS, 256, SS, -1).mean((1, 3)); px = 0.54 / SS; gx, gy = -np.gradient(s.h, axis=1) / px, np.gradient(s.h, axis=0) / (px * KX / KY); l = 1 / np.sqrt(1 + gx * gx + gy * gy); n = np.stack([gx * l * 0.5 + 0.5, gy * l * 0.5 + 0.5, s.r, s.ao], -1); return k(np.clip(s.c, 0, 1)), k(n)
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
ell = lambda s, x, y, a, b: np.hypot((s.x - x) / a, (s.y - y) / b)
def fur(s, col, flow, n=15000, length=(13, 24), var=0.20, tip=0.35, seed=1):
    """шерсть: тысячи волосков, каждый цвета своего места, к кончику светлее, у корня тень"""
    r = np.random.default_rng(seed); base = col.copy(); im = Image.fromarray((np.clip(base * 0.56, 0, 1) * 255).astype(np.uint8)); hi = Image.new('L', (s.W, s.H), 40); d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi); X, Y = r.random(n) * s.W, r.random(n) * s.H; o = np.argsort(r.random(n)); fx, fy = flow(s.x, s.y); clump = s.noise(30, 9); ang = np.arctan2(-fy, fx) + 0.40 * clump
    for i in o:
        x, y = X[i], Y[i]; ix, iy = int(x), int(y); a = ang[iy, ix] + r.normal() * 0.16; L = (length[0] + (length[1] - length[0]) * r.random()) * SS * 0.8; b = r.normal() * 0.5; c = base[iy, ix]; m = 1 + var * r.normal(); lv = r.random()
        for k in range(4): x1, y1 = x + np.cos(a) * L / 4, y + np.sin(a) * L / 4; g = (0.74 + 0.36 * k / 3 * (1 + tip)) * m; d.line([(x, y), (x1, y1)], fill=tuple(int(max(0, min(255, v * 255 * g))) for v in c), width=3 if k < 2 else 2); dh.line([(x, y), (x1, y1)], fill=int(70 + 150 * lv * (0.5 + 0.5 * k / 3)), width=3 if k < 2 else 2); x, y = x1, y1; a += b / 4
    s.c = np.asarray(im, np.float32) / 255; h = np.asarray(hi, np.float32) / 255; s.h = h * 0.5; s.ao = 0.55 + 0.45 * np.clip(ndimage.gaussian_filter(h, 2) * 1.6, 0, 1); s.r[:] = 0.95
def glass(s, col=(12, 12, 14)): w = s.win(M_EYE); s.c[w] = np.array(col) / 255; s.r[w] = 0.12; s.h[w] = 0; s.ao[w] = 1
def ear(s, col, seed=3, inner=None):
    """впадина уха: короткий светлый пух"""
    w = s.win(M_EAR); H, W = s.c[w].shape[:2]; r = np.random.default_rng(seed); g = ndimage.gaussian_filter(r.normal(size=(H, W)).astype(np.float32), (4, 1.0)); g /= g.std(); y, x = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]; e = np.clip(np.hypot(x, (0.9 - y) / 0.88), 0, 1); c = np.array(col, np.float32) / 255
    if inner is not None: c = c + (np.array(inner, np.float32) / 255 - c) * st(0.86, 0.60, e)[..., None]
    s.c[w] = c * (0.72 + 0.10 * g + 0.22 * e)[..., None]; s.h[w] = 0.12 * g; s.r[w] = 0.95; s.ao[w] = 0.6 + 0.4 * e
def line(s, pts, w, col=None, r=None, k=1.0, soft=0.0006):
    """мазок кистью: ломаная в метрах, толщина по ходу"""
    P = np.array(pts, float); w = np.broadcast_to(np.asarray(w, float), (len(P),)); D = np.full((s.H, s.W), 9.0, np.float32)
    for (x0, y0), (x1, y1), a, b in zip(P[:-1], P[1:], w[:-1], w[1:]):
        dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy + 1e-12; t = np.clip(((s.x - x0) * dx + (s.y - y0) * dy) / L, 0, 1); D = np.minimum(D, np.hypot(s.x - x0 - dx * t, s.y - y0 - dy * t) - (a + (b - a) * t) / 2)
    m = st(soft, -soft, D) * k
    if col is not None: s.mix(col, m)
    if r is not None: s.r += (r - s.r) * m
    return m
def curve(p, n=16):
    """плавная линия через точки"""
    from scipy.interpolate import CubicSpline; p = np.array(p, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return CubicSpline(t, p)(np.linspace(0, t[-1], n))

def t_bear(F, B):
    for s, back in ((F, 0), (B, 1)):
        s.c[:] = np.array((124, 80, 46)) / 255; s.mix((98, 60, 34), st(0.03, 0.14, s.y)); s.mix((140, 94, 56), st(0.05, 0.11, s.x) * 0.5)
        if not back: s.mix((66, 38, 22), st(1.5, 0.75, ell(s, 0.040, 0.004, 0.021, 0.022)) * 0.8); s.mix((214, 178, 134), st(1.12, 0.94, ell(s, 0, -0.047, 0.058, 0.044)))
        fur(s, s.c.copy(), (lambda x, y: (x + 0.004, y + 0.03)) if not back else (lambda x, y: (x * 0.4 + 0.002, -np.ones_like(y) * 0.05)), seed=3 + back)
        if back: s.c[s.win(M_EAR)] = np.array((104, 64, 37)) / 255 * (0.8 + 0.2 * np.clip(s.noise(2)[s.win(M_EAR)][..., None], -1, 1))
    F.c = F.c; line(F, [(0, -0.040), (0, -0.056)], 0.0022, (44, 24, 16), 0.8); line(F, curve([(0, -0.056), (0.010, -0.064), (0.022, -0.061), (0.030, -0.053)]), [0.0024] * 15 + [0.001], (44, 24, 16), 0.8); ear(F, (120, 76, 44), inner=(222, 170, 140)); glass(F)
def t_coon(F, B):
    for s, back in ((F, 0), (B, 1)):
        s.c[:] = np.array((122, 118, 114)) / 255; s.mix((86, 82, 80), np.clip(0.5 + 0.35 * s.noise(26), 0, 1) * 0.6)
        if not back:
            s.mix((226, 222, 212), st(1.1, 0.85, ell(s, 0.052, 0.030, 0.044, 0.016)) * st(0.004, 0.014, s.x)); s.mix((62, 58, 56), st(0.013, 0.006, s.x) * st(-0.03, -0.01, s.y) * st(0.10, 0.05, s.y))
            m = np.minimum(ell(s, 0.036, 0.001, 0.028, 0.020), np.minimum(ell(s, 0.062, -0.012, 0.028, 0.018), ell(s, 0.086, -0.030, 0.022, 0.020))); s.mix((24, 22, 22), st(1.08, 0.86, m)); s.mix((228, 224, 214), st(1.15, 0.9, ell(s, 0.072, -0.052, 0.040, 0.016)) * st(0.03, 0.05, s.x)); s.mix((232, 228, 218), st(1.10, 0.88, ell(s, 0, -0.050, 0.043, 0.036))); s.mix((70, 66, 64), st(0.011, 0.005, s.x) * st(-0.045, -0.030, s.y) * st(0.03, 0.0, s.y))
        fur(s, s.c.copy(), (lambda x, y: (x * 1.3 + 0.004, y * 0.8 + 0.02)) if not back else (lambda x, y: (x * 0.5 + 0.002, -np.ones_like(y) * 0.05)), length=(15, 27), seed=5 + back)
        if back: s.c[s.win(M_EAR)] = np.array((52, 49, 48)) / 255 * (0.8 + 0.2 * np.clip(s.noise(2)[s.win(M_EAR)][..., None], -1, 1))
    line(F, [(0, -0.050), (0, -0.062)], 0.0018, (40, 34, 32), 0.8); line(F, curve([(0, -0.062), (0.008, -0.068), (0.018, -0.066)]), 0.0018, (40, 34, 32), 0.8); ear(F, (232, 228, 218), inner=(92, 82, 80)); glass(F)
def daisy(s, x, y, R, col, core=(250, 196, 40), n=9, rot=0.0, shade=None):
    """цветок мазками, как у росписи: лепестки каплями, у каждого светлая кромка"""
    for i in range(n): a = rot + i * 2 * np.pi / n; cx, cy = x + np.cos(a) * R * 0.62, y + np.sin(a) * R * 0.62; u = (s.x - cx) * np.cos(a) + (s.y - cy) * np.sin(a); v = -(s.x - cx) * np.sin(a) + (s.y - cy) * np.cos(a); m = st(1.06, 0.94, np.hypot(u / (R * 0.40), v / (R * (0.20 + 0.10 * np.clip(u / R, -0.4, 0.4))) )); c = np.array(col, float); s.mix(c * (0.84 + 0.16 * np.sin(i * 2.4)), m); s.mix(c * 0.35 + 165, m * st(0.25, 0.9, v / (R * 0.20)) * 0.5); s.h += m * 0.05
    s.mix(core, st(1.05, 0.9, ell(s, x, y, R * 0.24, R * 0.24))); s.mix(np.array(core) * 0.6, st(1.0, 0.7, ell(s, x - R * 0.05, y - R * 0.06, R * 0.13, R * 0.13)) * 0.6)
def rose(s, x, y, R, col, light=(255, 196, 176)):
    """роза «ягодкой»: круг и три завитка белилами"""
    s.mix(np.array(col) * 0.72, st(1.05, 0.95, ell(s, x, y, R, R * 0.94))); s.mix(col, st(1.0, 0.8, ell(s, x - R * 0.06, y + R * 0.08, R * 0.92, R * 0.84)))
    for k, (a0, a1, q) in enumerate(((0.3, 2.9, 0.80), (3.3, 5.9, 0.78), (0.8, 3.6, 0.50), (3.9, 6.6, 0.46), (0.2, 3.4, 0.20))): t = np.linspace(a0, a1, 14); line(s, np.stack([x + np.cos(t) * R * q, y + np.sin(t) * R * q * 0.94], 1), R * 0.16 * np.sin(np.linspace(0.05, np.pi - 0.05, 14)) + 0.0002, light if k % 2 == 0 else (120, 8, 20), k=0.85)
    s.h += st(1.05, 0.6, ell(s, x, y, R, R)) * 0.10
def leaf(s, x, y, a, L, col=(38, 116, 52)):
    u = (s.x - x) * np.cos(a) + (s.y - y) * np.sin(a); v = -(s.x - x) * np.sin(a) + (s.y - y) * np.cos(a); w = L * 0.24 * np.sin(np.pi * np.clip(u / L, 0, 1) ** 0.75) + 1e-6; m = st(1.08, 0.92, np.abs(v) / w) * ((u > 0) & (u < L)); s.mix(np.array(col) * (0.80), m); s.mix(np.array(col) * 1.25 + (20, 30, 0), m * st(0.0, 0.5, v / w)); line(s, [(x, y), (x + np.cos(a) * L * 0.9, y + np.sin(a) * L * 0.9)], [0.0011, 0.0003], (196, 214, 120), k=0.8)
def t_matr(F, B):
    red, gold = (184, 20, 30), (246, 196, 58)
    for s, back in ((F, 0), (B, 1)):
        s.c[:] = np.array(red) / 255; s.mix((150, 12, 24), np.clip(0.5 + 0.3 * s.noise(60), 0, 1) * 0.35); s.r[:] = 0.24 + 0.03 * np.clip(s.noise(14), -1, 1)
    s = F; c = (-0.010, 0.074, 0.084); o = lambda k=0: (np.abs(s.x) / (c[1] + k)) ** 2.3 + (np.abs(s.y - c[0]) / (c[2] + k)) ** 2.3
    for x, y, R, col in ((0.040, 0.108, 0.019, (250, 238, 214)), (0.096, 0.052, 0.018, (252, 206, 70)), (0.101, -0.026, 0.016, (250, 238, 214)), (0.072, -0.092, 0.013, (252, 206, 70))): [leaf(s, x, y, a, R * 1.75) for a in (0.6, 2.5, -0.7, -2.3)]; daisy(s, x, y, R, col, core=(206, 60, 20) if col[2] < 100 else (250, 180, 30), rot=x * 40)
    for i in range(46): t = 0.4 + i * 0.7; [s.mix(gold, st(1.1, 0.8, ell(s, q[0], q[1], 0.0014, 0.0014))) for q in [(0.012 + (i * 0.0377) % 0.118, 0.142 - (i * 0.0611) % 0.27)] if ((abs(q[0]) / 0.086) ** 2.3 + (abs(q[1] - c[0]) / 0.098) ** 2.3) > 1]
    m = st(1.30, 1.22, o()); s.mix(gold, m); s.mix((36, 108, 48), st(1.19, 1.15, o()) * st(1.05, 1.09, o()) * (0.5 + 0.5 * np.sin(np.arctan2(s.y - c[0], s.x) * 46) > 0.45))
    f = st(1.03, 0.98, o()); s.mix((242, 206, 172), f); s.mix((226, 172, 138), f * st(0.55, 1.05, o()) * 0.6)
    # волосы на пробор, завитки у щёк
    hair = f * st(0.0, 0.004, s.y - (0.052 - 0.34 * np.abs(s.x) - 5.4 * s.x ** 2)); hair = np.maximum(hair, f * st(1.05, 0.80, ell(s, 0.066, -0.004, 0.012, 0.030))); s.mix((44, 24, 14), hair); [line(s, curve([(0.002, 0.070 - i * 0.004), (0.024, 0.056 - i * 0.005), (0.046, 0.034 - i * 0.006), (0.063, 0.004 - i * 0.004)]), 0.0011, (110, 66, 34), k=0.55 * (i < 4)) for i in range(4)]; t = np.linspace(0, 9.0, 40); line(s, np.stack([0.0595 + 0.011 * np.exp(-t * 0.13) * np.cos(t + 1.2) * 0.8, -0.034 + 0.011 * np.exp(-t * 0.13) * np.sin(t + 1.2)], 1), np.linspace(0.0052, 0.0012, 40), (44, 24, 14))
    # румянец, глаза, нос, губы
    s.mix((226, 74, 70), st(1.0, 0.1, ell(s, 0.044, -0.034, 0.021, 0.019)) * 0.85 * f); E = ell(s, 0.030, 0.000, 0.0165, 0.0095 + 0.0 * s.x); s.mix((250, 250, 248), st(1.04, 0.94, E)); I = ell(s, 0.0295, 0.0003, 0.0092, 0.0092); inn = st(1.02, 0.92, E); s.mix((40, 116, 190), st(1.05, 0.93, I) * inn); s.mix((16, 52, 110), st(0.75, 1.0, I) * st(1.05, 0.97, I) * inn); s.mix((10, 10, 14), st(1.06, 0.92, ell(s, 0.0295, 0.0003, 0.0046, 0.0046)) * inn); s.mix((255, 255, 255), st(1.1, 0.7, ell(s, 0.0268, 0.0036, 0.0021, 0.0021))); a = np.linspace(3.05, 0.05, 16); line(s, np.stack([0.030 + 0.0170 * np.cos(a), 0.0100 * np.sin(a)], 1), np.linspace(0.0014, 0.0036, 16), (18, 12, 12)); a = np.linspace(3.3, 6.2, 14); line(s, np.stack([0.030 + 0.0168 * np.cos(a), 0.0098 * np.sin(a)], 1), 0.0010, (60, 34, 26))
    for t in (0.35, 0.72, 1.1, 1.5, 1.95): p = np.array([0.030 + 0.0170 * np.cos(t), 0.0100 * np.sin(t)]); line(s, [p, p + np.array([np.cos(t * 0.8) * 0.0085, np.sin(t * 0.7 + 0.35) * 0.0085])], [0.0020, 0.0004], (18, 12, 12))
    line(s, curve([(0.010, 0.0185), (0.026, 0.0262), (0.049, 0.0185)]), np.r_[np.linspace(0.0026, 0.0034, 8), np.linspace(0.0034, 0.0006, 8)], (54, 30, 18)); line(s, curve([(0.0035, -0.022), (0.0065, -0.0255), (0.0035, -0.028)]), 0.0011, (196, 104, 80)); up = st(0.0006, -0.0006, np.abs(s.y + 0.0445 - 0.0022 * np.cos(s.x / 0.0062 * 1.4)) - 0.0042 * np.clip(1 - (s.x / 0.0165) ** 2, 0, 1) ** 0.6); s.mix((206, 22, 36), up * (s.x < 0.0168)); low = st(1.04, 0.92, ell(s, 0, -0.0485, 0.0115, 0.0056)); s.mix((206, 22, 36), low); line(s, curve([(0, -0.0462), (0.007, -0.0458), (0.0155, -0.0434)]), [0.0012] * 15 + [0.0004], (112, 8, 20)); s.mix((255, 190, 180), st(1.0, 0.4, ell(s, 0.003, -0.0505, 0.0038, 0.0014)) * 0.7)
    # затылок: букет и кайма углом
    s = B
    for i in range(60): x, y = 0.010 + (i * 0.0377) % 0.120, 0.142 - (i * 0.0611) % 0.22; s.mix(gold, st(1.1, 0.8, ell(s, x, y, 0.0013, 0.0013)) * 0.9)
    [leaf(s, *q) for q in ((0.026, 0.046, 0.7, 0.046), (0.030, 0.020, -0.25, 0.050), (0.018, 0.000, -1.0, 0.046), (0.006, 0.062, 1.25, 0.040))]
    for x, y, R, col in ((0.052, 0.082, 0.020, (250, 238, 214)), (0.080, 0.022, 0.019, (252, 206, 70)), (0.052, -0.036, 0.019, (250, 238, 214)), (0.0, 0.108, 0.018, (252, 206, 70)), (0.0, -0.050, 0.017, (252, 206, 70)), (0.108, -0.034, 0.012, (250, 238, 214)), (0.112, 0.062, 0.012, (250, 238, 214))): daisy(s, x, y, R, col, core=(206, 60, 20) if col[2] < 100 else (250, 180, 30), rot=x * 30 + np.pi / 2)
    rose(s, 0, 0.028, 0.034, (214, 26, 40))
    k = s.y + 0.108 - 0.20 * s.x; [s.mix(col, st(0.0006, -0.0006, np.abs(k - q) - w)) for q, w, col in ((0, 0.0105, gold), (0, 0.0072, (36, 108, 48)))]; [daisy(s, x, -0.108 + 0.20 * x, 0.0068, (250, 238, 214), n=6) for x in (0.0, 0.022, 0.044, 0.066, 0.088)]
    for s in (F, B): w = s.win(M_SKIN); s.c[w] = np.array((242, 206, 172)) / 255; w = s.win(M_RED); s.c[w] = np.array(red) / 255; yy, xx = np.mgrid[0:s.c[w].shape[0], 0:s.c[w].shape[1]]; m = (np.abs(xx / s.c[w].shape[1] - 0.5) > 0.40) | (yy / s.c[w].shape[0] > 0.86); s.c[w][m] = np.array(gold) / 255; s.h[w] = 0; s.ao[w] = 1
def t_snowy(F, B):
    for s, back in ((F, 0), (B, 1)):
        n = s.noise(26); g = s.noise(1.2); s.c[:] = np.array((232, 237, 242)) / 255; s.mix((206, 219, 233), np.clip(0.4 - 0.4 * n, 0, 1) * 0.45); s.c *= (1 + 0.025 * g)[..., None]; s.mix((255, 255, 255), (s.noise(0.9) > 2.7) * 1.0); s.h = 0.9 * ndimage.gaussian_filter(n, 6) + 0.10 * g; s.r[:] = 0.72; s.ao = 0.8 + 0.2 * np.clip(0.5 + 0.4 * n, 0, 1)
        if not back: s.mix((238, 128, 120), st(1.0, 0.0, ell(s, 0.066, -0.030, 0.022, 0.019)) * 0.62)
        w = s.win(M_SKIN); H, W = s.c[w].shape[:2]; r = np.random.default_rng(8); q = ndimage.gaussian_filter(r.normal(size=(H, W)), (1, 9)); q /= q.std(); v = np.mgrid[0:H, 0:W][0] / H; sp = ndimage.gaussian_filter(r.normal(size=(H, W)), 5); sp /= sp.std(); s.c[w] = (np.array((186, 34, 30)) / 255) * (0.86 + 0.05 * q[..., None]) ; k = np.clip(sp - 1.5, 0, 1)[..., None] * 0.9; s.c[w] = s.c[w] * (1 - k) + np.array((150, 152, 156)) / 255 * k; b = (np.abs(v - 0.10) < 0.05)[..., None]; s.c[w] = np.where(b, np.array((206, 208, 212)) / 255 * (0.9 + 0.05 * q[..., None]), s.c[w]); s.r[w] = 0.34; s.h[w] = 0; s.ao[w] = 1
        w = s.win(M_CARROT); H, W = s.c[w].shape[:2]; v, u = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]; q = ndimage.gaussian_filter(np.random.default_rng(4).normal(size=(H, W)), (0.8, 6)); q /= q.std(); ring = np.clip(np.sin(v * 60 + 2 * np.sin(u * 5)), 0, 1) ** 6; s.c[w] = np.array((238, 112, 24)) / 255 * (0.96 + 0.05 * q - 0.30 * ring)[..., None]; s.r[w] = 0.55; s.h[w] = -0.3 * ring; s.ao[w] = 1
    glass(F, (20, 20, 22)); w = F.win(M_EYE); H, W = F.c[w].shape[:2]; q = ndimage.gaussian_filter(np.random.default_rng(6).normal(size=(H, W)), 2.5); q /= q.std(); F.r[w] = np.clip(0.42 + 0.12 * q, 0.2, 0.8); F.h[w] = 0.25 * q
def masks(d, *_):
    C, N = np.zeros((1024, 1024, 4), np.float32), np.zeros((1024, 1024, 4), np.float32); N[:] = (0.5, 0.5, 0.9, 1)
    for i, k in enumerate(TOYS):
        F, B = Half(i * 2 + 1), Half(i * 2 + 2); globals()['t_' + k](F, B)
        for q, back in ((F, 0), (B, 1)): x, y = HALF(i, back); c, n = q.out(); C[y:y + 512, x:x + 256, :3] = c; N[y:y + 512, x:x + 256] = n
    w = lambda q, f, z: Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=z, method=5, exact=True); w(C, f'{d}/cloth/masks.webp', 92); w(N, f'{d}/clothn/masks.webp', 92); print('  masks', os.path.getsize(f'{d}/cloth/masks.webp') // 1024, 'КБ', os.path.getsize(f'{d}/clothn/masks.webp') // 1024, 'КБ')
if __name__ == '__main__':
    import sys; [globals()[k](sys.argv[1]) for k in (sys.argv[2:] or ['gear', 'masks'])]
