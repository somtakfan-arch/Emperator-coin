# Чего нет в готовых вещах: полосы на спортивке героя, полицейская форма, пуховик, жилет, фуражка, шапка, балаклава, бандана, пучок
import numpy as np, math
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont
from mathutils.bvhtree import BVHTree
from mathutils import Vector
Gm = {}
def bind(g): Gm.update(g)
class _M:
    def __getattr__(s, k): return Gm[k]
m = _M()

def text(s, w, h, size=None, font=None):
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); size = size or int(h * 0.9); f = ImageFont.truetype(font or m.FONT, size)
    while d.textlength(s, font=f) > w * 0.96: size -= 1; f = ImageFont.truetype(font or m.FONT, size)
    b = d.textbbox((0, 0), s, font=f); d.text(((w - b[2] + b[0]) / 2 - b[0], (h - b[3] + b[1]) / 2 - b[1]), s, 255, font=f); return np.asarray(im, np.float32) / 255
def stamp(img, X, Y, cx, cy, w, h, flip=False):
    """картинка, приложенная к одежде плоско: X вправо для зрителя, Y вверх"""
    s = (X - cx) / w + 0.5; t = 0.5 - (Y - cy) / h; s = 1 - s if flip else s; k = (s >= 0) & (s < 1) & (t >= 0) & (t < 1); H, W = img.shape[:2]; o = np.zeros(X.shape + img.shape[2:], np.float32); o[k] = img[(t[k] * H).astype(int), (s[k] * W).astype(int)]; return o
def over(out, a, col): a = a[..., None]; out[..., :3] = out[..., :3] * (1 - a) + np.array(col) * a; out[..., 3:] *= 1 - a

def cop(P, F, U):
    def go(out, N, M):
        (Q, n), K = m.raster(F, U, out.shape[0], P, m.normals(P, F)); x, y, z = Q[..., 0], Q[..., 1], Q[..., 2]; f, b = K & (n[..., 2] < -0.25) & (np.abs(x) < 0.17), K & (n[..., 2] > 0.35) & (np.abs(x) < 0.17)
        over(out, stamp(text('ПОЛИЦИЯ', 640, 130), x, y, 0, 1.335, 0.24, 0.05) * b, (0.88, 0.9, 0.92))
        over(out, stamp(text('ПОЛИЦИЯ', 400, 90), x, y, -0.085, 1.325, 0.085, 0.018, True) * f, (0.88, 0.9, 0.92))
        r = np.hypot((x - 0.085) / 0.021, (y - 1.318) / 0.027); over(out, ((r < 1) & f) * 1.0, (0.78, 0.62, 0.25)); over(out, ((r < 0.62) & f) * 1.0, (0.16, 0.22, 0.5)); N[..., 2] = np.where((r < 1) & f, 0.3, N[..., 2])
        a = np.abs(x); arm = K & (a > 0.235) & (a < 0.33) & (n[..., 1] > -0.2); t = (a - 0.285) / 0.028; v = (z + 0.02) / 0.034; r2 = np.maximum(np.abs(t), np.abs(v)); over(out, ((r2 < 1) & arm) * 1.0, (0.75, 0.72, 0.6)); over(out, ((r2 < 0.86) & arm) * 1.0, (0.1, 0.17, 0.42)); over(out, ((np.hypot(t, v) < 0.45) & arm) * 1.0, (0.8, 0.65, 0.25)); return out, N
    return go
PAINT = {'cop': cop}

def bands(S):
    def make(P, F, U):
        def go(out, N, M):
            (Q,), K = m.raster(F, U, out.shape[0], P); t = np.zeros(K.shape); near = np.zeros(K.shape, bool)
            for s in 'LR': d = S['fore' + s] - S['arm' + s]; L = np.linalg.norm(d); d = d / L; q = Q - S['arm' + s]; a = q @ d; r = np.linalg.norm(q - a[..., None] * d, axis=-1); k = (np.sign(Q[..., 0]) == np.sign(S['arm' + s][0])) & (r < 0.13); t = np.where(k, a, t); near |= k
            k = K & near; over(out, (k & (t > 0.085) & (t < 0.185)) * 1.0, (0.36, 0.37, 0.4)); [over(out, (k & (t > a) & (t < a + 0.008)) * 1.0, (0.5, 0.51, 0.54)) for a in (0.197, 0.215)]; return out, N
        return go
    return make
def stripes(S):
    def make(P, F, U):
        def go(out, N, M):
            (Q, n), K = m.raster(F, U, out.shape[0], P, m.normals(P, F)); s = np.sign(Q[..., 0]); a, b, c = S['legL'], S['shinL'], S['footL']; y = Q[..., 1]; ax = np.where(y > b[1], a[2] + (b[2] - a[2]) * (a[1] - y) / (a[1] - b[1]), b[2] + (c[2] - b[2]) * (b[1] - y) / (b[1] - c[1])); z = Q[..., 2] - ax
            k = K & (n[..., 0] * s > 0.35) & (y < 1.02); [over(out, (k & (np.abs(z - q) < 0.0062)) * 1.0, (0.86, 0.86, 0.84)) for q in (-0.0125, 0.0125)]; return out, N
        return go
    return make

# ───────── снаряжение: один общий слой ─────────
def gear_layer():
    if 'gear' in m.LAY['cloth']: return m.layer('cloth', 'gear')
    n = 1024; o = np.zeros((n, n, 4), np.float32); N = np.zeros((n, n, 4), np.float32); N[..., :2] = 0.5; N[..., 3] = 1; y, x = np.mgrid[0:n, 0:n].astype(np.float32); rng = np.random.default_rng(3); no = ndimage.gaussian_filter(rng.normal(size=(n, n)), 0.8)
    # верх: жилет, перед и спина. (0..1, 0..0.5)
    v = slice(0, 512); weave = 0.5 + 0.03 * np.sin(x * 1.6) * np.sin(y * 1.6) + no * 0.03; o[v, :, :3] = weave[v, :, None]; o[v, :, 3] = 1; N[v, :, 2] = 0.9
    for yy in range(230, 470, 34): N[yy:yy + 3, :, 1] = 0.75; N[yy + 14:yy + 17, :, 1] = 0.25; o[yy:yy + 17, :, :3] *= 0.86
    for i, (cx, w, h) in enumerate(((256, 300, 62), (768, 380, 78))): t = np.zeros((n, n), np.float32); g = text('ПОЛИЦИЯ', w, h); t[150:150 + h, cx - w // 2:cx - w // 2 + w] = g; over(o, t, (0.9, 0.92, 0.94))
    # резинка-вязка: (0..0.5, 0.5..0.75), балаклава и бандана рядом
    k = (slice(512, 768), slice(0, 512)); rib = np.sin(x * 2 * math.pi / 16); o[k] = np.stack([0.5 + 0.13 * rib[k]] * 3 + [np.ones((256, 512))], 2); N[(*k, 0)] = 0.5 - 0.42 * np.cos(x[k] * 2 * math.pi / 16); N[(*k, 2)] = 0.95
    # бандана: огурцы на тёмном (0.5..1, 0.5..0.75)
    im = Image.new('L', (1024, 512)); d = ImageDraw.Draw(im)
    for r in range(6):
        for q in range(-1, 13):
            cx, cy = q * 84 + (r % 2) * 42 + 30, r * 88 + 40
            if (q + r) % 3: d.ellipse((cx - 15, cy - 9, cx + 17, cy + 23), outline=235, width=4); d.arc((cx - 20, cy - 34, cx + 16, cy + 12), 270, 80, 235, 4); d.ellipse((cx - 5, cy + 1, cx + 6, cy + 12), fill=235); [d.ellipse((cx + 26 * math.cos(a) - 2, cy + 7 + 26 * math.sin(a) - 2, cx + 26 * math.cos(a) + 2, cy + 7 + 26 * math.sin(a) + 2), fill=200) for a in np.arange(0, 6.2, 0.6)]
            else: [d.ellipse((cx + 13 * math.cos(a) - 5, cy + 13 * math.sin(a) - 5, cx + 13 * math.cos(a) + 5, cy + 13 * math.sin(a) + 5), fill=235) for a in np.arange(0, 6.2, 1.047)]
    d.rectangle((0, 6, 1024, 12), fill=235); d.rectangle((0, 498, 1024, 504), fill=235); b = np.asarray(im.resize((512, 256), Image.LANCZOS), np.float32) / 255; k = (slice(512, 768), slice(512, 1024)); o[k] = np.concatenate([0.095 + b[..., None] * np.array([0.72, 0.71, 0.68]), np.zeros((256, 512, 1))], 2); N[(*k, 2)] = 0.92
    # фуражка: сукно (0..0.5, 0.75..1), околыш красный, козырёк чёрный лак, кокарда
    k = (slice(768, 1024), slice(0, 512)); o[k] = np.concatenate([np.stack([0.5 + no[k] * 0.05] * 3, 2), np.ones((256, 512, 1))], 2); N[(*k, 2)] = 0.92
    for (a, b2), c, r in (((512, 640), (0.42, 0.05, 0.06), 0.85), ((640, 768), (0.02, 0.02, 0.025), 0.16), ((768, 896), (0.72, 0.55, 0.2), 0.3), ((896, 1024), (0.5, 0.5, 0.5), 0.45)): k = (slice(768, 1024), slice(a, b2)); o[k] = np.array([*c, 1.0 if a == 896 else 0.0]); N[(*k, 2)] = r
    m.save(o, f'{m.OUT}/cloth/gear.webp', 92, True); m.save(N, f'{m.OUT}/clothn/gear.webp', 92, True); return m.layer('cloth', 'gear')
RECT = {'vest': (0, 0.5, 1, 1), 'knit': (0.01, 0.26, 0.49, 0.49), 'band': (0.505, 0.255, 0.995, 0.495), 'wool': (0.01, 0.01, 0.49, 0.24), 'red': (0.51, 0.01, 0.62, 0.24), 'black': (0.635, 0.01, 0.745, 0.24), 'gold': (0.76, 0.01, 0.87, 0.24), 'nylon': (0.885, 0.01, 0.99, 0.24)}
def rect(u, k): a = RECT[k]; return np.stack([a[0] + np.clip(u[..., 0], 0, 1) * (a[2] - a[0]), a[1] + np.clip(u[..., 1], 0, 1) * (a[3] - a[1])], -1)

def grid(P, wrap=True):
    """сетка точек [строка][столбец] → грани и развёртка 0..1"""
    r, c, _ = P.shape; F, U = [], []
    for i in range(r - 1):
        for j in range(c - 1):
            a, b, d, e = i * c + j, i * c + j + 1, (i + 1) * c + j, (i + 1) * c + j + 1; q = lambda i, j: (j / (c - 1), 1 - i / (r - 1))
            F += [(a, d, b), (b, d, e)]; U += [(q(i, j), q(i + 1, j), q(i, j + 1)), (q(i, j + 1), q(i + 1, j), q(i + 1, j + 1))]
    return P.reshape(-1, 3), np.array(F), np.array(U, float)
def outward(P, F, U, c):
    """вывернуть грани наружу от середины"""
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); k = (n * (P[F].mean(1) - c)).sum(1).sum() < 0
    return (F[:, ::-1], U[:, ::-1]) if k else (F, U)
def cyl(P, F, U, name): return P, F, rect(U, name)
def join(*L):
    o, PP, FF, UU = 0, [], [], []
    for P, F, U in L: PP.append(P); FF.append(F + o); UU.append(U); o += len(P)
    return np.concatenate(PP), np.concatenate(FF), np.concatenate(UU)

class Head:
    """форма головы лучами из середины: по ней сидят шапки"""
    def __init__(s, B, F): s.T = BVHTree.FromPolygons(B[:13380].tolist(), F.tolist(), all_triangles=True); q = B[(B[:, 1] > 1.0) & (np.arange(len(B)) < 13380)]; s.top = q[:, 1].max(); s.c = np.array([0, s.top - 0.115, -0.045])
    def r(s, o, d):
        h = s.T.ray_cast(Vector(o + d * 0.4), Vector(-d), 0.4); return 0.4 - h[3] if h[0] is not None else 0.0
    def dome(s, na, nt, tmax, off, sm=(1.2, 1.5)):
        """купол: t=0 макушка, tmax(a) угол от вертикали. Возвращает точки [nt][na]"""
        A = np.linspace(-math.pi, math.pi, na); R = np.zeros((nt, na)); D = np.zeros((nt, na, 3))
        for i in range(nt):
            for j, a in enumerate(A): t = max(0.02, i / (nt - 1) * tmax(a)); D[i, j] = (math.sin(t) * math.sin(a), math.cos(t), -math.sin(t) * math.cos(a)); R[i, j] = s.r(s.c, D[i, j])
        q = np.concatenate([R[:, -8:-1], R, R[:, 1:8]], 1); q = np.maximum(q, ndimage.maximum_filter(q, (3, 5)) - 0.003); q = ndimage.gaussian_filter(q, sm, mode=('nearest', 'nearest'))[:, 7:-7]; o = off if np.isscalar(off) else np.array([[off(i / (nt - 1), a) for a in A] for i in range(nt)]); return s.c + D * (np.maximum(q, R) + o)[..., None]

def shells(sx, h, B, F, U, C, reg, S):
    H = Head(B, F); lay = gear_layer(); w0 = np.zeros(len(m.NAMES)); w0[m.BI['head']] = 1; W = lambda P: np.tile(w0, (len(P), 1)); meta = lambda slot, **k: dict(sex=sx, slot=slot, mat='cloth', layer=lay, fab='knit', tint=1, **k); occ = [(B[:13380], F)]
    # шапка с отворотом
    line = lambda a: 1.50 + 0.34 * max(0, -math.cos(a)) - 0.10 * max(0, math.cos(a)) ** 2; P, f, u = grid(H.dome(41, 15, line, lambda t, a: 0.010 + 0.006 * (t > 0.76) - 0.004 * (t > 0.985) + 0.012 * max(0, 0.25 - t) * 2)); f, u = outward(P, f, u, H.c); m.put(f'{sx}_beanie{h}', meta('hat'), P, f, rect(u, 'knit'), W(P), occ=occ, reach=0.05, lods=(1, 0.4, 0.15))
    if sx == 'f': return
    # балаклава: вся голова, прорезь для глаз
    A = np.linspace(-math.pi, math.pi, 49); G = H.dome(49, 25, lambda a: 2.42 + 0.12 * math.cos(a), 0.0035, (0.8, 0.8)); P, f, u = grid(G); ey = S['head'][1] + 0; q = P[f].mean(1); eye = (np.abs(q[:, 0]) < 0.052) & (q[:, 1] > H.top - 0.128) & (q[:, 1] < H.top - 0.094) & (q[:, 2] < -0.09); f, u = f[~eye], u[~eye]; f, u = outward(P, f, u, H.c)
    w = W(P); n = np.clip((H.top - 0.22 - P[:, 1]) / 0.05, 0, 1)[:, None]; w = w * (1 - n); w[:, m.BI['neck']] += n[:, 0]; m.put(f'{sx}_balaclava{h}', meta('mask'), P, f, rect(u, 'knit'), w, occ=occ, reach=0.05, lods=(1, 0.4, 0.15))
    # бандана: от переносицы вниз, спереди угол, сзади узел
    na, nt = 61, 15; A = np.linspace(-math.pi, math.pi, na); T = np.zeros((nt, na, 3)); R = np.zeros((nt, na)); Y = np.zeros((nt, na))
    for j, a in enumerate(A):
        fr = max(0, math.cos(a)); y0 = H.top - 0.128 + 0.012 * fr ** 3 - 0.006 * (1 - fr); y1 = H.top - 0.158 - 0.055 * max(0, math.cos(a) + 0.35) - 0.062 * fr ** 5
        for i in range(nt): Y[i, j] = y0 + (y1 - y0) * i / (nt - 1); R[i, j] = H.r(np.array([0, Y[i, j], H.c[2]]), np.array([math.sin(a), 0, -math.cos(a)]))
    for i in range(1, nt): R[i] = np.maximum(R[i], R[i - 1] * 0.975)
    q = np.concatenate([R[:, -8:-1], R, R[:, 1:8]], 1); q = np.maximum(ndimage.gaussian_filter(q, (0.6, 1.6), mode='nearest')[:, 7:-7], R) + 0.0045
    for j, a in enumerate(A): T[:, j] = np.stack([np.sin(a) * q[:, j], Y[:, j], H.c[2] - np.cos(a) * (q[:, j] + 0.0025 * np.sin(a * 13) * np.linspace(0, 1, nt))], 1)
    P, f, u = grid(T); f, u = outward(P, f, u, H.c); a, b, cu = grid(np.stack([np.stack([0.014 * math.cos(t) * math.sin(e), T[nt // 2, 0, 1] + 0.012 * math.cos(e), T[nt // 2, 0, 2] + 0.006 + 0.012 * math.sin(t) * math.sin(e)]) for e in np.linspace(0.01, 3.13, 7) for t in np.linspace(0, 6.283, 10)]).reshape(7, 10, 3)); b, cu = outward(a, b, cu, a.mean(0)); P, f, u = join((P, f, u), (a, b, cu * 0.15)); w = W(P); n = np.clip((H.top - 0.215 - P[:, 1]) / 0.08, 0, 0.5)[:, None]; w = w * (1 - n); w[:, m.BI['neck']] += n[:, 0]; m.put(f'{sx}_bandana{h}', meta('mask', keep=1), P, f, rect(u, 'band'), w, occ=occ, reach=0.05, lods=(1, 0.5, 0.2))
    if h == 0: caps(H, W, lay, occ)

def ring(H, y, off, na=49, tilt=0.0):
    A = np.linspace(-math.pi, math.pi, na); r = np.array([H.r(np.array([0, y + tilt * math.cos(a), H.c[2]]), np.array([math.sin(a), 0, -math.cos(a)])) for a in A]); r = ndimage.gaussian_filter(np.concatenate([r[-8:-1], r, r[1:8]]), 2)[7:-7] + off; return np.stack([np.sin(A) * r, y + tilt * np.cos(A), H.c[2] - np.cos(A) * r], 1), A
def caps(H, W, lay, occ):
    y = H.top - 0.058; b0, A = ring(H, y, 0.006, tilt=0.004); mid = b0 * [1, 0, 1]; ctr = np.array([0, 0, H.c[2]]); fr = np.cos(A)[:, None]
    lift = lambda k, dy, sl=0.0: (mid - ctr) * k + ctr + np.stack([np.zeros(len(A)), b0[:, 1] + dy + sl * fr[:, 0], np.zeros(len(A))], 1)
    band = grid(np.stack([lift(1.0, 0), lift(1.02, 0.018), lift(1.03, 0.036)])); crown = [lift(1.03, 0.036), lift(1.13, 0.05, 0.006), lift(1.27, 0.068, 0.014), lift(1.32, 0.079, 0.02), lift(1.27, 0.088, 0.024), lift(1.0, 0.093, 0.026), lift(0.6, 0.095, 0.022), lift(0.25, 0.096, 0.016), lift(0.01, 0.096, 0.012)]; top = grid(np.stack(crown))
    a = np.linspace(-1.12, 1.12, 25); r0 = np.array([np.interp(q, A, np.hypot(mid[:, 0], mid[:, 2] - H.c[2])) for q in a]); vis = []
    for i, k in enumerate(np.linspace(0, 1, 6)): e = 0.062 * np.cos(a / 1.12 * math.pi / 2) ** 0.55 * k; r = r0 + e; vis.append(np.stack([np.sin(a) * r, y + 0.006 - 0.028 * k ** 1.4 - 0.004 * np.cos(a) * 0, H.c[2] - np.cos(a) * r], 1))
    v1 = grid(np.stack(vis)); v2 = grid(np.stack(vis) - np.array([0, 0.003, 0])); cord = grid(np.stack([np.stack([np.sin(a) * (r0 + 0.004 + 0.004 * math.cos(t)), np.full(25, y + 0.012 + 0.004 * math.sin(t)), H.c[2] - np.cos(a) * (r0 + 0.004 + 0.004 * math.cos(t))], 1) for t in np.linspace(0, 6.283, 7)])); e = np.linspace(0, 6.283, 17); z = H.c[2] - r0[12] * 1.035
    bad = grid(np.stack([np.stack([k * 0.016 * np.cos(e), y + 0.046 + k * 0.021 * np.sin(e), np.full(17, z - 0.012 + 0.006 * k * k)], 1) for k in (0.01, 0.5, 0.85, 1.0)])); L = []
    for (P, f, u), nm in ((band, 'red'), (top, 'wool'), (v1, 'black'), (v2, 'black'), (cord, 'gold'), (bad, 'gold')): f, u = outward(P, f, u, np.array([0, y + (0.03 if nm != 'black' else 0), H.c[2]])); L.append((P, f, rect(u, nm)))
    L[3] = (L[2][0] - np.array([0, 0.002, 0]), L[2][1][:, ::-1], L[2][2][:, ::-1]); P, f, u = join(*L); m.put('m_copcap', dict(sex='m', slot='hat', mat='cloth', layer=lay, fab='wool', tint=1), P, f, u, W(P), occ=[(P, f)] + occ, reach=0.05, lods=(1, 0.5, 0.2))
    # бейсболка
    line = lambda a: 1.42 + 0.30 * max(0, -math.cos(a)); G = H.dome(41, 13, line, lambda t, a: 0.007 + 0.010 * max(0, math.cos(a)) * (0.35 < t < 1)); d = grid(G); ed = G[-1]; a = np.linspace(-0.98, 0.98, 21); AA = np.linspace(-math.pi, math.pi, 41); e0 = np.stack([np.interp(a, AA, ed[:, i]) for i in range(3)], 1); br = []
    for k in np.linspace(0, 1, 6): q = 0.072 * np.cos(a / 0.98 * math.pi / 2) ** 0.45 * k; br.append(e0 + np.stack([np.sin(a) * q * 0.55, -0.020 * k + 0.010 * k * np.cos(a * 1.5) - 0.012 * k * np.abs(a), -q], 1))
    br = np.stack(br); x1 = grid(br); P0, f0, u0 = d; f0, u0 = outward(P0, f0, u0, H.c); f1, u1 = x1[1], x1[2]; n = m.normals(x1[0], f1); (f1, u1) = (f1[:, ::-1], u1[:, ::-1]) if n[:, 1].mean() < 0 else (f1, u1); P, f, u = join((P0, f0, rect(u0, 'wool')), (x1[0], f1, rect(u1, 'nylon')), (x1[0] - np.array([0, 0.003, 0]), f1[:, ::-1], rect(u1[:, ::-1], 'nylon'))); m.put('m_cap', dict(sex='m', slot='hat', mat='cloth', layer=lay, fab='canvas', tint=1), P, f, u, W(P), occ=[(P, f)] + occ, reach=0.05, lods=(1, 0.5, 0.2))

def extra(sx, V, F, C, S, built, body2):
    lay = gear_layer()
    if sx == 'm':
        for part, src, spec, mk in (('hoodie', 'hoodie_band', built['hoodie'][5], bands(S)), ('track', 'track_stripe', built['track'][5], stripes(S))): g, P, f, u, w, sp = built[part]; m.PARTS[f'm_{part}']['alt'] = m.cloth_tex(src, g, g['F'], g['U'], sp, mk(P, f, u))
        g, P, f, u, w, sp = built['cargo']; k = P[f].mean(1)[:, 1] > 0.53; P2, f2, w2 = m.compact(P, f[k], w); m.put('m_shorts', dict(m.PARTS['m_cargo'], lods=None, bareleg=1), P2, f2, u[k], w2, occ=[(P2, f2)] + body2)
        # жилет поверх рубашки
        B = V[:13380]; ct = B[F].mean(1); k = (ct[:, 1] > 1.03) & (ct[:, 1] < 1.425 - 0.25 * np.maximum(0, np.abs(ct[:, 0]) - 0.1)) & (np.abs(B[F][..., 0]).max(1) < 0.178); P, f, w = m.compact(B, F[k], C[:13380]); n = m.normals(P, f)
        for _ in range(6): P = smooth(P, f, 0.5)
        P = P + n * 0.030; n = m.normals(P, f); front = n[f].mean(1)[:, 2] < 0; q = P[f]; X = np.where(front[:, None], -q[..., 0], q[..., 0]); u = np.stack([np.where(front[:, None], 0.25, 0.75) + X / 0.40 * 0.5, 0.5 + (q[..., 1] - 1.02) / 0.42 * 0.5], -1); f2, r = rim(P, f, n, 0.024); P2 = np.concatenate([P, r]); w2 = np.concatenate([w, w[rim.idx]]); u2 = np.concatenate([u, np.tile(np.array([[[0.02, 0.52], [0.04, 0.52], [0.02, 0.54]]]), (len(f2), 1, 1))]); m.put('m_vest', dict(sex='m', slot='vest', mat='cloth', layer=lay, fab='nylon', tint=1), P2, np.concatenate([f, f2]), u2, w2, occ=[(P2, np.concatenate([f, f2]))] + body2)
    # пуховик: свитер, надутый по строчкам
    g, P, f, u, w, sp = built['sweater']; P1, f1, u1 = m.subdivide(P, f, u, 1); w1, = m.nearest(P, P1, w); n = m.normals(P1, f1); y = P1[:, 1]; t = y.copy(); arm = np.zeros(len(P1), bool)
    for s in 'LR': d = S['hand' + s] - S['arm' + s]; L = np.linalg.norm(d); d = d / L; q = P1 - S['arm' + s]; a = q @ d; r = np.linalg.norm(q - a[:, None] * d, axis=1); k = (np.sign(P1[:, 0]) == np.sign(S['arm' + s][0])) & (a > 0.02) & (r < 0.14) & (np.abs(P1[:, 0]) > np.abs(S['arm' + s][0]) + 0.02); t[k] = a[k]; arm |= k
    per = 0.072; b = np.abs(np.sin(math.pi * t / per)) ** 0.62; low, hi = y.min(), y.max(); fade = np.clip((y - low) / 0.05, 0, 1) * np.clip((hi - y) / 0.03, 0.2, 1); off = 0.012 + (0.010 + 0.017 * b) * fade; P1 = P1 + n * off[:, None]; P1 = smooth(P1, f1, 0.35); cz = P1[(y > hi - 0.02)]; c = cz.mean(0); a = np.linspace(-math.pi, math.pi, 33); rr = (np.ptp(cz[:, 0]) / 2, np.ptp(cz[:, 2]) / 2); prof = [(1.02, -0.03), (1.10, 0.0), (1.12, 0.03), (1.05, 0.055), (0.97, 0.058), (0.93, 0.03), (0.93, -0.02)]
    col = grid(np.stack([np.stack([np.sin(a) * rr[0] * k, np.full(33, c[1] + h) + 0.008 * -np.cos(a), c[2] - np.cos(a) * rr[1] * k], 1) for k, h in prof])); cf, cu = outward(col[0], col[1], col[2], np.array([0, c[1], c[2]]) ); cw = np.zeros((len(col[0]), len(m.NAMES))); cw[:, m.BI['chest']] = 0.55; cw[:, m.BI['neck']] = 0.45
    PP, ff, uu = join((P1, f1, rect(u1 * 0.9 + 0.05, 'nylon')), (col[0], cf, rect(cu, 'nylon'))); m.put(f'{sx}_puffer', dict(sex=sx, slot='top', mat='cloth', layer=lay, fab='nylon', tint=1), PP, ff, uu, np.concatenate([w1, cw]), occ=[(PP, ff)] + body2, reach=0.08)

def smooth(P, F, k):
    S, n = np.zeros_like(P), np.zeros(len(P))
    for a, b in ((0, 1), (1, 2), (2, 0)): np.add.at(S, F[:, a], P[F[:, b]]); np.add.at(S, F[:, b], P[F[:, a]]); np.add.at(n, F[:, a], 1); np.add.at(n, F[:, b], 1)
    return P * (1 - k) + S / np.maximum(1, n)[:, None] * k
def rim(P, F, N, d):
    """край вещи с толщиной: крайние рёбра тянем внутрь"""
    e = {}
    for f in F:
        for a, b in ((0, 1), (1, 2), (2, 0)): k = (f[a], f[b]); e[k] = e.get(k, 0) + 1
    E = [k for k in e if (k[1], k[0]) not in e]; idx = sorted({x for k in E for x in k}); mp = {v: i + len(P) for i, v in enumerate(idx)}; rim.idx = np.array(idx); f2 = []
    for a, b in E: f2 += [(b, a, mp[a]), (b, mp[a], mp[b])]
    return np.array(f2), P[idx] - N[idx] * d

def bun(B, F, U, C, reg, S):
    """герой: виски и затылок выбриты, верх зачёсан назад в пучок"""
    g, q, w = m.garment_hair('m', 'short04', B, C); H = Head(B, F); c = q[g['F']].mean(1); line = H.top - 0.066 - 0.012 * np.clip((c[:, 2] + 0.05) / 0.1, -1, 1); k = c[:, 1] > line; lay = m.hair_tex('short04', g); P, f, w2 = m.compact(q, g['F'][k], w); ctr = np.array([0, H.top - 0.1, H.c[2]]); P = P + (P - ctr) * 0.02
    m.put('m_h_bun', dict(sex='m', slot='hair', mat='hair', layer=lay), P, f, g['U'][k], w2, occ=[(P, f), (B[:13380], F)], reach=0.05, lods=(1, 0.5, 0.25), aoK=0.8)
    g2 = m.garment('hair', 'ponytail01'); l2 = m.hair_tex('ponytail01', g2); w0 = np.zeros(len(m.NAMES)); w0[m.BI['head']] = 1; c0 = np.array([0, H.top + 0.012, H.c[2] + 0.052]); up = np.array([0, 0.86, 0.5]); up /= np.linalg.norm(up); sd = np.array([1.0, 0, 0]); fw = np.cross(sd, up); L = []
    # узел: три витка пряди вокруг оси и хвостик
    th = np.linspace(0, 2 * math.pi * 2.6, 60); path = np.stack([np.cos(th), np.sin(th)], 1); r = 0.019 - 0.004 * th / th[-1]; hgt = -0.010 + 0.028 * th / th[-1]; ph = np.linspace(0, 2 * math.pi, 11); G = np.zeros((11, 60, 3))
    for j in range(60):
        o = c0 + (sd * path[j, 0] + fw * path[j, 1]) * r[j] + up * hgt[j]; e = sd * path[j, 0] + fw * path[j, 1]; k = 0.0125 * (1 + 0.12 * math.sin(th[j] * 1.7)) * (0.35 + 0.65 * min(1, (59 - j) / 8, j / 4 + 0.3))
        for i, a in enumerate(ph): G[i, j] = o + (e * math.cos(a) + up * math.sin(a)) * k
    P, f, u = grid(G); f, u = f, u; n = m.normals(P, f); cc = P.reshape(11, 60, 3)[:-1].mean(0); out = ((P.reshape(11, 60, 3) - cc) * n.reshape(11, 60, 3)).sum(); (f, u) = (f, u) if out > 0 else (f[:, ::-1], u[:, ::-1]); a = (0.08, 0.02, 0.17, 0.98); uv = np.stack([0.46 + 0.06 * u[..., 1], 0.08 + 0.42 * u[..., 0]], -1); m.put('m_h_knot', dict(sex='m', slot='hair', mat='hair', layer=l2), P, f, uv, np.tile(w0, (len(P), 1)), occ=[(P, f)], reach=0.03, lods=(1, 0.4, 0.2), aoK=0.9)
