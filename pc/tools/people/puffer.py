# Пуховик заново. Было: свитер, надутый по синусу, с рваным подолом, без ткани, молнии и карманов.
# Стало: корпус, рукава и ворот кроятся ровной сеткой вокруг тела: ряд точек лежит точно на строчке, между строчками ткань выпуклая и чуть провисает.
# Пройма, бока, молния и кромки простёганы, там объёма нет. Развёртка в метрах, поэтому картинка (puffertex.py) ложится стежок к стежку.
# Три уровня считаются из одной и той же поверхности с разной частотой. Запуск один раз, после hoodie.py: python puffer.py <папка> [--notex]
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, normals, weld, st, cloud, edge
from hoodie import bvh, compact, top4, shade, ring, box, ARMS
from scipy import ndimage
from scipy.spatial import cKDTree
from mathutils import Vector

NAME, PX, STRIP = 'puffer', 1 / 1024, 30
BODY, PITCH, BAND = 10, 51, 14           # корпус: рядов стёжки, точек картинки на ряд, кромка подола
SLV, SP, CUFF = 8, 51, 22                # рукав: рядов, точек на ряд, манжета
CX, HALF, V0 = (253, 759), 247, STRIP + 6 # середины переда и спинки, половина ширины, низ корпуса
SV0, SW, SX = V0 + BAND + BODY * PITCH + 10, 384, (4, 394)   # рукава: низ, ширина, левый край
CC, CV = (784, 906), SV0                 # ворот стоит на боку: от внутреннего края до низа снаружи
ROWS = ((0, .09, .25, .47, .70, .90), (0, .28, .72), (.5,))
SEAM = -0.012  # где на оси рукава шов проймы
POCK = ((104.0, 4.15), (136.0, 1.85))  # карман: мм от молнии и ряд, верх и низ
COLS, SCOLS, CCOLS = (84, 44, 18), (30, 16, 8), (56, 28, 12)
SEX = {  # подол, верх ворота спереди и сзади у шва, толщина стёжки, прямизна боков
    'm': dict(hem=0.885, front=1.462, side=1.505, back=1.508, puff=0.0145, drop=0.05, waist=0.0, tall=(0.052, 0.057)),
    'f': dict(hem=0.795, front=1.380, side=1.406, back=1.416, puff=0.0138, drop=0.16, waist=0.0, tall=(0.052, 0.057))}

def soft(seed, n, k):
    """гладкий замкнутый шум по кругу: n точек, k волн"""
    r = np.random.default_rng(seed); t = np.arange(n) / n * 2 * np.pi; o = np.zeros(n)
    for f in range(1, k + 1): o += (r.normal() * np.cos(f * t) + r.normal() * np.sin(f * t)) / np.sqrt(k)
    return o

def quilt(s):
    """выпуклость ряда между строчками, самое толстое место чуть ниже середины: пух оседает"""
    s = np.clip(s, 0, 1); return (4 * s * (1 - s)) ** 0.62 * (1 + 0.22 * (0.5 - s))

class Cut:
    """выкройка одного пуховика. torso(a, v), sleeve(side, f, w), neck(a, h) отдают точку поверхности для любой частоты сетки"""
    NA, DY = 360, 0.005
    def __init__(s, b, sx):
        s.b, s.sx, s.q, s.S, s.I = b, sx, SEX[sx], b.joints(sx), {n: i for i, n in enumerate(b.N)}; q = s.q
        base = b.get(f'{sx}_sweater'); W = b.weights(base); arm = W[:, [s.I[k] for k in ARMS]].sum(1); s.base, s.W = base, W
        und = b.get(f'{sx}_under'); legs = [b.get(k) for k in b.P if k.startswith(sx + '_') and b.P[k]['slot'] == 'legs' and 'skirt' not in k and 'short' not in k]
        body = [(und['p'], und['ix'])] + [(b.get(f'{sx}_tee')['p'], b.get(f'{sx}_tee')['ix'][(b.weights(b.get(f'{sx}_tee'))[:, [s.I[k] for k in ARMS]].sum(1)[b.get(f'{sx}_tee')['ix']] < 0.2).all(1)])]
        s.zc = -0.026; s.Y = np.arange(q['hem'] - 0.03, q['back'] + 0.02, s.DY); A = np.arange(s.NA) / s.NA * 2 * np.pi; s.D = np.stack([np.sin(A), np.zeros(s.NA), -np.cos(A)], 1)
        R = s.scan([bvh(*g) for g in body]); L = np.sort(np.stack([s.scan([bvh(g['p'], g['ix'])]) for g in legs]), 0)[-1]; hip = s.Y < q['hem'] + 0.16
        G = np.maximum(R, np.where(hip[:, None], L, 0)); s.G = s.fill(G); g = s.G.copy()
        # от груди ткань падает почти прямо: вниз сужается не быстрее, чем drop на метр
        top = np.argmin(np.abs(s.Y - (s.S['armL'][1] - 0.12)))
        for k in range(top - 1, -1, -1): g[k] = np.maximum(g[k], g[k + 1] - q['drop'] * s.DY)
        g = np.maximum(ndimage.gaussian_filter(g, (5, 9), mode=('nearest', 'wrap')), ndimage.gaussian_filter(s.G, (2, 4), mode=('nearest', 'wrap'))) + 0.0095; t = st(q['front'] - 0.005, q['front'] + 0.022, s.Y)[:, None]; g = g * (1 - t) + (ndimage.gaussian_filter(s.G, (1.5, 5), mode=('nearest', 'wrap')) + 0.0085) * t  # к шее ткань прилегает плотнее
        # подол собран резинкой на бёдрах
        hem = ndimage.gaussian_filter1d(s.G[np.abs(s.Y - q['hem'] - 0.01) < 0.012].max(0), 8, mode='wrap') + 0.011; t = st(q['hem'] + 0.055, q['hem'] + 0.004, s.Y)[:, None]; g = g * (1 - t) + np.maximum(hem, g * 0.0) * t
        s.g = ndimage.gaussian_filter(g, (1.5, 2), mode=('nearest', 'wrap')); s.arc(); s.arms(base, arm)

    def scan(s, T):
        """радиус вещи снаружи внутрь на каждой высоте"""
        G = np.zeros((len(s.Y), s.NA))
        for i, y in enumerate(s.Y):
            for j, d in enumerate(s.D):
                o = Vector((d[0] * 0.5, y, s.zc + d[2] * 0.5)); v = Vector((-d[0], 0, -d[2]))
                for t in T:
                    h = t.ray_cast(o, v, 0.47)
                    if h[0] is not None and h[1].dot(v) < 0: G[i, j] = max(G[i, j], 0.5 - h[3])
        return G
    def fill(s, G):
        ok = G > 0.02; F = np.where(ok, G, 0); W = ok.astype(float); f = lambda x: ndimage.gaussian_filter(x, (1, 3), mode=('nearest', 'wrap'))
        for _ in range(120): F = np.where(ok, G, f(F * np.maximum(W, 1e-4)) / f(np.maximum(W, 1e-4))); W = np.where(ok, 1, np.minimum(1, f(W) * 1.3))
        return F

    # ── корпус ──
    def top(s, a):
        """высота шва ворота по кругу"""
        c = np.cos(a); q = s.q; return q['side'] + (q['front'] - q['side']) * np.maximum(c, 0) ** 1.5 + (q['back'] - q['side']) * np.maximum(-c, 0) ** 1.2
    def level(s, a, v):
        """высота ряда v (в рядах стёжки) при угле a: внизу ровно, у ворота по его шву"""
        q = s.q; y0, y1 = q['hem'] + BAND * 0.00112, q['side']; t = v / BODY; w = np.sin(np.pi * np.clip(t, 0, 1)) * 0.0022 * (np.sin(3 * a + 2.1 * v) + np.sin(5 * a - 1.3 * v + 1) * 0.7 + np.sin(9 * a + 0.7 * v) * 0.4); return y0 + (y1 - y0) * t + (s.top(a) - y1) * st(0.72, 1, t) + w
    def rad(s, a, y): j = (a / (2 * np.pi)) % 1 * s.NA; return ndimage.map_coordinates(np.concatenate([s.g, s.g, s.g], 1), [(y - s.Y[0]) / s.DY, j + s.NA], order=1, mode='nearest')
    def raw(s, a, v): y = s.level(a, v); r = s.rad(a, y); return np.stack([np.sin(a) * r, y, s.zc - np.cos(a) * r], -1)
    def arc(s):
        """столбцы стоят через равное расстояние по ткани, перед и спинка отдельно; от молнии до бока одинаково на всех рядах"""
        K = 721; s.vv = np.linspace(-0.6, BODY, 97); a = np.linspace(0, 2 * np.pi, K); s.ang = np.zeros((97, 401)); s.len = np.zeros((97, 401)); uu = np.linspace(0, 1, 401)
        for i, v in enumerate(s.vv): P = s.raw(a, np.full(K, v)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s.ang[i] = np.interp(uu * l[-1], l, a); s.len[i] = uu * l[-1]
        s.half = s.len[:, -1].max() / 4  # четверть обхвата: столько картинке нужно от середины до бока
    def angle(s, u, v): c = [(v - s.vv[0]) / (s.vv[1] - s.vv[0]), u * 400]; return ndimage.map_coordinates(s.ang, c, order=1, mode='nearest'), ndimage.map_coordinates(s.len, c, order=1, mode='nearest')
    def torso(s, u, v, flat=False):
        """u — доля обхвата от молнии (0) через бок (.25), спину (.5) и второй бок (.75); v — ряды стёжки"""
        a, l = s.angle(u, v); e = 1e-3; P = s.raw(a, v); du = s.raw(a + 0.02, v) - s.raw(a - 0.02, v); dv = s.raw(a, np.minimum(v + 0.12, BODY)) - s.raw(a, v - 0.12); n = np.cross(dv, du); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12; n *= np.sign((n * np.stack([np.sin(a), a * 0, -np.cos(a)], -1)).sum(-1, keepdims=True) + 1e-9)
        k = np.floor(v + 1e-6); f = v - k; q = s.q; per = s.len[0, -1]; x = np.minimum(l, np.interp(v, s.vv, s.len[:, -1]) - l)  # расстояние до молнии по ткани
        z = st(0.012, 0.040, x); side = 1 - 0.30 * np.exp(-((np.abs(((u * 2) % 1) - 0.5)) / 0.012) ** 2); hug = 1 - 0.45 * np.exp(-((np.abs(np.sin(a)) - 1) / 0.12) ** 2) * st(1.02, 1.12, P[..., 1] / s.S['armL'][1] * 1.399) * st(8, 6.5, v)
        w = np.zeros_like(u); amp = np.ones_like(u)
        for i in range(-1, BODY + 1): m = k == i; r = soft(31 * i + 107 + (s.sx == 'f'), 256, 14); amp[m] += 0.10 * np.sin(i * 2.4 + 1) + 0.26 * r[(u[m] * 256).astype(int) % 256]
        sh = 1 - 0.25 * st(BODY - 1.6, BODY - 0.2, v); d = np.where(flat, 0.62, quilt(f)) * q['puff'] * amp * z * side * hug * sh
        (ax, av), (bx, bv) = POCK; row = PITCH * 1.14; qx, qy = x * 1000 - ax, (v - av) * row; wx, wy = bx - ax, (bv - av) * row; t = np.clip((qx * wx + qy * wy) / (wx * wx + wy * wy), 0, 1); pd = np.hypot(qx - t * wx, qy - t * wy) + 1e3 * ((u > 0.25) & (u < 0.75)); lie = st(26, 9, pd); d = d * (1 - lie) + 0.55 * q['puff'] * lie  # карман лежит ровно, поперёк рядов
        d = np.where(v < 0, 0.0, np.where(v > BODY, -0.006, d)); cr, low = s.crease(P); return P + n * (d * cr - 0.010 * low)[..., None], n, l
    def crease(s, P):
        """у проймы объёма нет, под рукавом ткань уходит внутрь"""
        o = np.minimum(s.out('L', P), s.out('R', P)); return st(-0.002, 0.024, o), st(-0.004, -0.02, o)

    # ── рукава ──
    def arms(s, base, arm):
        """ось рукава: от проймы, где кольца стоят почти вертикально, плавно заворачивает в руку, у локтя скругляется. Радиус меряем лучами по свитеру"""
        T = bvh(base['p'], base['ix']); s.ax = {}; h = 0.005; za = 0.085
        for x in 'LR':
            A, E, H = (s.S[k + x] for k in ('arm', 'fore', 'hand')); l1, l2 = np.linalg.norm(E - A), np.linalg.norm(H - E); d1, d2 = (E - A) / l1, (H - E) / l2; Z = np.arange(-0.05, l1 + l2 + 0.03, h); N = 48; F = np.arange(N) / N * 2 * np.pi; sd = np.sign(A[0]); n0 = np.array([sd * 0.994, 0.11, 0.0]); n0 /= np.linalg.norm(n0)
            t = st(l1 - 0.07, l1 + 0.07, Z)[:, None]; w = np.clip((Z - l1 + 0.07) / 0.14, 0, 1); q = 0.14 * (w ** 3 - w ** 4 / 2) + np.maximum(0, Z - l1 - 0.07); C = A + d1 * (Z - q)[:, None] + d2 * q[:, None]; D = d1 * (1 - t) + d2 * t
            k = st(za, -0.045, Z)[:, None]; D = D * (1 - k) + n0 * k; D /= np.linalg.norm(D, axis=1, keepdims=True); i0 = np.argmin(np.abs(Z - za))
            for i in range(i0 - 1, -1, -1): C[i] = C[i + 1] - (D[i] + D[i + 1]) / 2 * h
            u = np.array([-sd, -0.45, 0.0]); e1 = u - D * (D @ u)[:, None]; e1 /= np.linalg.norm(e1, axis=1, keepdims=True); e2 = np.cross(D, e1)
            for it in range(3):  # ось ставим в середину рукава
                R = np.full((len(Z), N), np.nan)
                for i in range(len(Z)):
                    for j, f in enumerate(F):
                        v = e1[i] * np.cos(f) + e2[i] * np.sin(f); c = T.ray_cast(Vector(C[i]), Vector(v), 0.14)
                        if c[0] is not None: R[i, j] = c[3]
                full = np.isnan(R).mean(1) < 0.25; last = np.nonzero(full & (Z > 0.1))[0].max(); R[last + 1:] = R[last - 1:last + 1].mean(0); big = np.where(Z < 0.06, 0.094, 0.085)[:, None]; R = np.where(np.isnan(R), big, np.minimum(R, big))
                off = (R * np.cos(F)).mean(1)[:, None] * e1 + (R * np.sin(F)).mean(1)[:, None] * e2; g = st(0.06, 0.11, Z); off = off * g[:, None] + (1 - g)[:, None] * off[np.argmin(np.abs(Z - 0.11))]; C = C + ndimage.gaussian_filter1d(off, 4, axis=0) * (0.9 if it < 2 else 0)
            R = ndimage.gaussian_filter(R, (4, 2.2), mode=('nearest', 'wrap')); wr = R[Z > l1 + l2 - 0.02].mean(); m = int(np.argmin(np.abs(Z - SEAM)))
            # край рукава пришит прямо к корпусу: в каждую сторону от оси ищем, где кончается его поверхность
            rr = np.arange(0.035, 0.125, 0.001); r0 = np.full(N, np.nan)
            for j, f in enumerate(F):
                P = C[m] + (e1[m] * np.cos(f) + e2[m] * np.sin(f)) * rr[:, None]; o = np.hypot(P[:, 0], P[:, 2] - s.zc) > s.rad(np.arctan2(P[:, 0], -(P[:, 2] - s.zc)), P[:, 1]); r0[j] = rr[np.argmax(o)] if o.any() else np.nan
            top = 0.090 if s.sx == 'm' else 0.084; r0 = np.minimum(np.where(np.isnan(r0), R[m] + 0.006, r0), top + 0.012 * st(0.2, 0.9, -np.cos(F))); r0 = ndimage.gaussian_filter1d(r0, 1.6, mode='wrap')
            W = ((Z - SEAM) / (l1 + l2 - 0.012 - SEAM) * SLV)[:, None]; end = st(SLV - 0.45, SLV - 0.02, W); k = st(1.15, 0.0, W); wall = R * 0.94 + 0.0030 + 0.0045 * st(1, 3, W) * st(SLV, 5, W); wall = wall * (1 - end) + np.minimum(R + 0.004, wr + 0.0035) * end; wall = wall * (1 - k) + r0 * k - 0.024 * st(0.0, -0.42, W)
            s.ax[x] = dict(Z=Z, C=C, D=D, e1=e1, e2=e2, R=wall, L=l1 + l2, l1=l1, A=A, O=C[m], n=D[m], wrist=wr)
            print('  рукав', x, 'пройма', np.round(C[m], 3), 'радиусы', np.round([r0.min(), r0.max(), wall[i0].mean(), wall[np.argmin(np.abs(Z - l1))].mean(), wr], 3), 'длина', round(l1 + l2, 3))
    def along(s, x, w):
        """место на оси для ряда w: пройма, ряды, манжета"""
        a = s.ax[x]; return SEAM + (a['L'] - 0.012 - SEAM) * w / SLV
    def tube(s, x, f, z):
        a = s.ax[x]; i = (z - a['Z'][0]) / 0.005; g = lambda q: np.stack([ndimage.map_coordinates(q[:, k], [i], order=1, mode='nearest') for k in range(3)], -1); R = np.concatenate([a['R']] * 3, 1); r = ndimage.map_coordinates(R, [i, (f / (2 * np.pi)) % 1 * 48 + 48], order=1, mode='nearest'); return g(a['C']), g(a['D']), g(a['e1']), g(a['e2']), r
    def sleeve(s, x, f, w, flat=False):
        a = s.ax[x]; z = s.along(x, np.maximum(w, -0.6)); C, D, e1, e2, r = s.tube(x, f, z); v = e1 * np.cos(f)[..., None] + e2 * np.sin(f)[..., None]
        k = np.floor(w + 1e-6); t = w - k
        amp = np.ones_like(w)
        for i in range(-1, SLV + 1): m = k == i; q = soft(17 * i + 105 + 3 * (x == 'R'), 128, 5); amp[m] += 0.12 * np.sin(i * 2.1 + (x == 'R')) + 0.26 * q[(f[m] / (2 * np.pi) * 128).astype(int) % 128]
        amp *= 1 - 0.55 * (0.5 - 0.5 * np.cos(f)) * st(1.3, 0.3, w); inner = 1 - 0.42 * np.exp(-((np.abs(((f + np.pi) % (2 * np.pi)) - np.pi)) / 0.9) ** 2) * st(6.5, 4, w); d = np.where(flat, 0.62 * st(0.0, 0.4, w), quilt(t)) * s.q['puff'] * 0.88 * amp * inner * np.where((w >= SLV) | (w < 0), 0, 1)
        P = C + v * r[..., None]; out = np.where(w < 0, w * 0.06, w * 0.06); return P + v * d[..., None], v, out
    def out(s, x, P):
        """насколько точка снаружи рукава (без стёжки), в метрах. Плоскость проймы тоже считается стенкой"""
        a = s.ax[x]; sh = P.shape[:-1]; Q = P.reshape(-1, 3); m = (np.abs(Q[:, 0]) > 0.05) & (np.sign(Q[:, 0]) == np.sign(a['A'][0])); o = np.full(len(Q), 0.2); q = Q[m]
        if len(q):
            i = cKDTree(a['C']).query(q)[1]; v = q - a['C'][i]; f = np.arctan2((v * a['e2'][i]).sum(1), (v * a['e1'][i]).sum(1)); r = ndimage.map_coordinates(np.concatenate([a['R']] * 3, 1), [i, (f / (2 * np.pi)) % 1 * 48 + 48], order=1, mode='nearest'); h = np.linalg.norm(v - a['D'][i] * (v * a['D'][i]).sum(1, keepdims=True), axis=1) - r; o[m] = np.maximum(h, -(q - a['O']) @ a['n'])
        return o.reshape(sh)
    def gap(s, P):
        """насколько точка рукава снаружи корпуса"""
        a = np.arctan2(P[..., 0], -(P[..., 2] - s.zc)); r = np.hypot(P[..., 0], P[..., 2] - s.zc); return r - s.rad(a, P[..., 1])

    # ── ворот ──
    def neck(s):
        """радиус шеи на высоте верхнего края ворота, по кругу. Край ворота стоит от неё на равном расстоянии"""
        hd = s.b.get(f'{s.sx}_head0'); T = bvh(hd['p'], hd['ix']); a = np.arange(96) / 96 * 2 * np.pi; y = s.rise(a) + s.raw(a, np.full(96, BODY - 0.04))[:, 1] - 0.006; o = s.zc + 0.006; r = np.full(96, np.nan)
        for i in range(96):
            d = np.array([np.sin(a[i]), 0, -np.cos(a[i])]); c = T.ray_cast(Vector(d * 0.2 + [0, y[i], o]), Vector(-d), 0.2)
            if c[0] is not None: r[i] = 0.2 - c[3]
        r = np.interp(np.arange(96), np.nonzero(~np.isnan(r))[0], r[~np.isnan(r)], period=96); s.nk = ndimage.gaussian_filter1d(r, 2.5, mode='wrap'); return s.nk
    def rise(s, a): c = np.cos(a); f0, f1 = s.q['tall']; return f1 + (f0 - f1) * np.maximum(c, 0) ** 1.3 - 0.003 * np.maximum(-c, 0)
    def collar(s, u, h):
        """h: 0 шов снаружи, 1 строчка, 2..2.6 верхний край, до 4 вниз изнутри. u от молнии по кругу"""
        a, _ = s.angle(u, np.full_like(u, BODY - 0.04)); B = s.raw(a, np.full_like(u, BODY - 0.04)); q = s.q; tall = s.rise(a); inn = st(2.0, 2.75, h); nk = s.nk if hasattr(s, 'nk') else s.neck()
        O = np.stack([B[..., 0] * 0, B[..., 1], np.full_like(a, s.zc + 0.006)], -1); d = B - O; r = np.linalg.norm(d, axis=-1); d /= r[..., None]; th = np.arctan2(d[..., 0], -d[..., 2]); e = np.interp((th / (2 * np.pi)) % 1 * 96, np.arange(97), np.r_[nk, nk[0]]) + 0.0215; e = np.minimum(e, r + 0.013)
        up = np.where(h <= 2.3, h / 2.3, 1 - np.maximum(0, h - 2.6) / 1.4 * 0.92); up = np.where((h > 2.3) & (h < 2.6), 1.0, up); puff = np.where(h < 1, quilt(h) * 0.0075, np.where(h < 2.7, quilt((h - 1) / 1.7) * 0.0080, 0)) * st(0.0, 0.05, np.minimum(u, 1 - u)); rr = r + (e - r) * st(-0.25, 1.1, up) + 0.003 + puff - inn * 0.0135
        P = O + d * rr[..., None]; P[..., 1] += tall * up + 0.0025 * np.sin(np.clip((h - 2) / 0.75, 0, 1) * np.pi)
        # спереди молния застёгнута не до конца: края чуть расходятся кверху
        e = np.minimum(u, 1 - u); sg = np.where(u < 0.5, 1, -1); P[..., 0] += sg * 0.011 * st(0.45, 1.0, up) * st(0.13, 0.0, e); P[..., 2] += 0.004 * st(0.45, 1.0, up) * st(0.10, 0.0, e); return P, a

def lattice(rows, cols, wrap=False):
    """треугольники сетки rows × cols; лесенка меняет наклон, чтобы свет не полосил"""
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols - 1), indexing='ij'); a = (i * cols + j).ravel(); b, c, d = a + 1, a + cols, a + cols + 1; e = ((i + j) % 2 == 0).ravel()[:, None]; return np.concatenate([np.where(e, np.stack([a, b, d], 1), np.stack([a, b, c], 1)), np.where(e, np.stack([a, d, c], 1), np.stack([b, d, c], 1))])

def facing(P, F, N):
    """лицом наружу"""
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); k = (n * N[F].mean(1)).sum(1) < 0; F = F.copy(); F[k] = F[k][:, ::-1]; return F

def build(cut, lod):
    """вся вещь на одном уровне: точки, развёртка, треугольники, номера кусков"""
    R, flat, s = np.array(ROWS[lod]), lod == 2, cut; P, U, F, K, N = [], [], [], [], []; at = 0
    def put(p, uv, f, n, k):
        nonlocal at; P.append(p); U.append(uv); N.append(n); F.append(facing(p, f, n) + at); K.append(np.full(len(p), k)); at += len(p)
    # корпус: перед и спинка, у каждой детали свои края на боках
    n = COLS[lod]; zip_ = (np.array([-0.026, -0.0125, -0.0045, 0.0045, 0.0125, 0.026]), np.array([-0.020, 0.020]), np.array([]))[lod]; vr = np.r_[-BAND / PITCH, (-0.05 if lod < 2 else []), np.concatenate([i + R for i in range(BODY)]), BODY, BODY + 0.3]
    if lod == 2: vr = np.r_[-BAND / PITCH, 0.4 + np.arange(BODY) * 1.0, BODY, BODY + 0.3]
    per = 4 * s.half
    for side in (0, 1):
        c0 = np.linspace(-0.25, 0.25, n // 2 + 1); V, C = np.meshgrid(vr, c0, indexing='ij')
        if side == 0 and len(zip_):  # у молнии столбцы стоят на постоянном расстоянии от неё
            L = np.interp(V, s.vv, s.len[:, -1]); z = zip_[None] / L[:, :1]; far = c0[np.abs(c0) > zip_.max() / per * 1.55]; C = np.concatenate([np.tile(far[far < 0], (len(vr), 1)), z, np.tile(far[far > 0], (len(vr), 1))], 1); V = np.tile(vr[:, None], (1, C.shape[1]))
        u = (C + 0.5 * side) % 1; p, nn, l = s.torso(u.ravel(), V.ravel(), flat); L = np.interp(V, s.vv, s.len[:, -1]); x = (C * L).ravel() / s.half * HALF; uv = np.stack([(CX[side] + x * (1 if side else 1)) * PX, (V0 + BAND + V.ravel() * PITCH) * PX], 1); f = lattice(*V.shape); cov = np.minimum(s.out('L', p), s.out('R', p)); f = f[~(cov[f] < -0.024).all(1)]; put(p, uv, f, nn, 0)
        # подгиб подола
        if lod < 2:
            m = V.shape[1]; e = p[:m]; w = nn[:m]; q = np.concatenate([e, e - w * 0.005 + [0, 0.002, 0], e - w * 0.008 + [0, 0.030, 0]]); put(q, np.stack([np.tile(uv[:m, 0], 3), np.repeat([V0 + 1, V0 + 2, V0 + 6], m) * PX], 1), lattice(3, m), np.concatenate([w - [0, 1, 0], -w - [0, 1, 0], -w]), 3)
    # рукава
    n = SCOLS[lod]; wr = np.r_[-0.45, -0.2, np.concatenate([i + R for i in range(SLV)]), SLV - 0.02, SLV + CUFF / SP] if lod < 2 else np.r_[-0.3, 0, 0.45 + np.arange(SLV - 1), SLV - 0.4, SLV + CUFF / SP]
    for i, x in enumerate('LR'):
        W, C = np.meshgrid(wr, np.linspace(0, 1, n + 1), indexing='ij'); f = (C * 2 * np.pi).ravel(); p, nn, out = s.sleeve(x, f, W.ravel(), flat); uv = np.stack([(SX[i] + (C.ravel() if x == 'L' else 1 - C.ravel()) * SW) * PX, (SV0 + CUFF + (SLV - np.maximum(W.ravel(), 0)) * SP) * PX], 1); t = lattice(*W.shape); t = t[~(out[t] < -0.03).all(1)]; put(p, uv, t, nn, 1 + i)
        if lod < 2:
            m = n + 1; e = p[-m:]; w = nn[-m:]; D = s.ax[x]['D'][-1]; q = np.concatenate([e, e - w * 0.0035 - D * 0.001, e - w * 0.006 - D * 0.028]); put(q, np.stack([np.tile(uv[-m:, 0], 3), np.repeat([SV0 + 1, SV0 + 2, SV0 + 6], m) * PX], 1), lattice(3, m), np.concatenate([w + D, D - w, -w]), 4)
    # ворот
    n = CCOLS[lod]; hr = (np.r_[0, .09, .27, .5, .75, .92, 1, 1.09, 1.27, 1.5, 1.75, 1.95, 2.15, 2.35, 2.55, 2.75, 3.2, 4], np.r_[0, .28, .72, 1, 1.28, 1.72, 2.1, 2.45, 2.75, 4], np.r_[0, 1.2, 2.35, 4])[lod]; H, C = np.meshgrid(hr, np.linspace(0.0006, 0.9994, n + 1), indexing='ij'); p, a = s.collar(C.ravel(), H.ravel()); o = np.stack([np.sin(a), a * 0, -np.cos(a)], 1); g = H.ravel(); nn = np.where(g[:, None] < 2.2, o, np.where(g[:, None] > 2.6, -o, [0, 1, 0])); uv = np.stack([(CC[1] - np.interp(g, [0, 2, 2.75, 4], [0, 66, 82, CC[1] - CC[0]])) * PX, (CV + C.ravel() * 440) * PX], 1); put(p, uv, lattice(*H.shape), nn, 5)
    return dict(p=np.concatenate(P), uv=np.concatenate(U), ix=np.concatenate(F), k=np.concatenate(K), n=np.concatenate(N))

def weigh(cut, g):
    """кости: корпус берёт с корпуса свитера, рукав с рукава, у проймы плавно переходит одно в другое"""
    b, base, W, I = cut.b, cut.base, cut.W, cut.I; n = normals(base['p'], base['ix']); arm = W[:, [I[k] for k in ARMS]].sum(1); p = g['p']; N = g['n'] / (np.linalg.norm(g['n'], axis=1, keepdims=True) + 1e-9)
    t = cKDTree(np.c_[base['p'], n * 0.05]); d, i = t.query(np.c_[p, N * 0.05], k=10); w = np.exp(-((d - d[:, :1]) / 0.022) ** 2); w /= w.sum(1, keepdims=True); out = (W[i] * w[..., None]).sum(1)
    c = g['k'] == 5
    if c.any(): h = st(cut.q['side'] - 0.005, cut.q['side'] + 0.06, p[c, 1])[:, None]; w = np.zeros((c.sum(), W.shape[1])); w[:, I['chest']] = 1 - 0.5 * h[:, 0]; w[:, I['neck']] = 0.5 * h[:, 0]; k = st(2, 46, CC[1] - g['uv'][c, 0] / PX)[:, None]; out[c] = out[c] * (1 - k) + w * k  # у шва ворот ходит вместе с плечом
    w_ = weld(p); m = w_.max() + 1; e = np.unique(np.sort(np.concatenate([w_[g['ix'][:, [0, 1]]], w_[g['ix'][:, [1, 2]]], w_[g['ix'][:, [2, 0]]]]), 1), axis=0); V = np.zeros((m, W.shape[1])); V[w_] = out; deg = np.bincount(e.ravel(), minlength=m)[:, None] + 1e-9
    for _ in range(5): S = np.zeros_like(V); np.add.at(S, e[:, 0], V[e[:, 1]]); np.add.at(S, e[:, 1], V[e[:, 0]]); V = V * 0.4 + S / deg * 0.6
    return V[w_]

def main(d, tex=True):
    b = Bin(d); assert not b.M.get('puffer'), 'уже сделано'; L = b.M['layers']['cloth']; new = {}
    if NAME not in L: L.append(NAME)
    for sx in 'mf':
        print(sx); c = Cut(b, sx); print('  обхват', round(c.half * 4, 3), 'точка картинки', round(c.half / HALF * 1000, 2), 'мм, ряд', round((c.q['side'] - c.q['hem']) / BODY * 1000), 'мм'); hd = b.get(f'{sx}_head0'); out = []; a0 = None
        for lod in range(3):
            g = build(c, lod); use, inv = np.unique(g['ix'], return_inverse=True); g = dict(p=g['p'][use], uv=g['uv'][use], k=g['k'][use], n=g['n'][use], ix=inv.reshape(-1, 3)); W = weigh(c, g); si, sw = top4(W); sw = np.round(sw * 255).astype(int); sw[:, 0] += 255 - sw.sum(1)
            if lod == 0: a0 = shade(g, (np.concatenate([g['p'], hd['p']]), np.concatenate([g['ix'], hd['ix'] + len(g['p'])])), 0.09, 56, 0.72); at = cKDTree(g['p']); A = a0
            else: A = a0[at.query(g['p'])[1]] if lod == 1 else np.minimum(1, a0[at.query(g['p'], k=12)[1]].mean(1))
            g['nr'] = np.c_[np.round(normals(g['p'], g['ix']) * 127), np.round(A * 127)]; g['si'], g['sw'] = si, sw
            if lod < 2:  # бегунок молнии
                e = c.collar(np.array([0.004]), np.array([1.15]))[0][0]; q = c.collar(np.array([0.004]), np.array([0.75]))[0][0]; j = cKDTree(g['p']).query(e)[1]
                for cp, cn, cu, cf in (box((0, e[1], e[2] - 0.0035), (0.0044, 0.0065, 0.0028), PX), box((0, q[1] - 0.004, q[2] - 0.0050), (0.0028, 0.0110, 0.0009), PX)): m0 = len(g['p']); g['p'] = np.r_[g['p'], cp]; g['nr'] = np.r_[g['nr'], np.c_[np.round(cn * 127), np.full(len(cp), 118)]]; g['uv'] = np.r_[g['uv'], cu]; g['si'] = np.r_[g['si'], np.tile(si[j], (len(cp), 1))]; g['sw'] = np.r_[g['sw'], np.tile(sw[j], (len(cp), 1))]; g['ix'] = np.r_[g['ix'], cf + m0]
            out.append(g); print('  уровень', lod, 'точек', len(g['p']), 'треугольников', len(g['ix']))
        pid = f'{sx}_puffer'; new[pid] = out; P = b.P[pid]; P['layer'] = L.index(NAME); P['bare'] = 0; P['bareleg'] = 0
        # кожа шеи уходит в ворот: спереди у молнии видно ниже
        u = np.linspace(0, 1, 193)[:-1]; p, a = c.collar(u, np.full(192, 2.35)); k = ((np.arctan2(p[:, 0], -(p[:, 2] + 0.02)) / (2 * np.pi) + 0.5) * 48).astype(int) % 48; T = np.array([p[k == i, 1].min() if (k == i).any() else np.nan for i in range(48)]); T = np.interp(np.arange(48), np.nonzero(~np.isnan(T))[0], T[~np.isnan(T)], period=48); f = np.abs((np.arange(48) - 24 + 0.0) / 48 * 2 * np.pi); T = T - 0.030 - 0.028 * st(0.6, 0.1, f); P['neck'] = [int(round(v * 1000)) for v in T]; print('  ворот', P['neck'][::6])
    compact(b, new); b.M['puffer'] = 1; open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('файл', len(b.B))
    if tex: import puffertex; puffertex.bake(d)
if __name__ == '__main__': main(sys.argv[1], '--notex' not in sys.argv)
