# Маски на лицо. Платок складывается треугольником, ложится на нос и щёки расчётом ткани и завязан на затылке; балаклава — вязаный чулок с прорезью для глаз.
# Лица разные, поэтому и платок, и балаклава сшиты на каждое. Рисует masktex.py, в файл кладёт wearpack.py.
import numpy as np
from hats import *
from cloth import Cloth, Field
from reshape import Bin, cloud
from scipy import ndimage
from scipy.spatial import ConvexHull

# где что на картинке gear: углы в точках, y сверху вниз
LAY = dict(band=(3, 2, 510, 318), tail=(6, 328, 98, 506), knot=(106, 328, 250, 420), rib=(258, 328, 506, 380), inside=(258, 388, 506, 440), strap=(258, 448, 506, 506), knit=(513, 2, 767, 510), nordic=(769, 2, 1023, 510))
def spot(a, u, v): u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); return np.stack([(a[0] + (a[2] - a[0]) * u) / 1024, 1 - (a[1] + (a[3] - a[1]) * v) / 1024], -1)
wave = lambda x: 1 - np.abs(np.asarray(x) % 2 - 1)  # рисунок повторяется зеркально, шва не видно
HEADS = {'m': 9, 'f': 6}; _bin = []

class Face(Loose):
    """лицо, на которое садится маска"""
    def __init__(s, sx, h):
        super().__init__(sx); _bin or _bin.append(Bin(f'{HERE}/../../assets/people')); b = _bin[0]; g = b.get(f'{sx}_head{h}', 0); s.hp, s.hf = g['p'], g['ix']; n = unit(g['nr'][:, :3].astype(float)); s.b.p, s.b.F = s.hp, s.hf; _, s.P, s.N = cloud([(s.hp, n, s.hf)], 0.0028); s.top = s.hp[:, 1].max(); s.neck = np.eye(27)[b.N.index('neck')]; s.nb = b.N
        f = s.hp[(np.abs(s.hp[:, 0]) < 0.007) & (s.hp[:, 2] < -0.06) & (s.hp[:, 1] > s.top - 0.19)]; s.nose = f[f[:, 2].argmin()]; J = b.M['skel'][sx]['J']; s.eye = J[b.N.index('head')][1] + (0.061 if sx == 'm' else 0.057); s.zc = -0.045
    def around(s, ys, na, zc):
        """самое дальнее от оси место на каждой высоте и под каждым углом"""
        dy = ys[1] - ys[0]; a = np.arctan2(s.P[:, 0], -(s.P[:, 2] - np.interp(s.P[:, 1], np.sort(ys), zc[np.argsort(ys)] if np.ndim(zc) else np.full(len(ys), zc)))); z0 = np.interp(s.P[:, 1], np.sort(ys), zc[np.argsort(ys)] if np.ndim(zc) else np.full(len(ys), zc)); r = np.hypot(s.P[:, 0], s.P[:, 2] - z0); i = np.round((s.P[:, 1] - ys[0]) / dy).astype(int); j = np.round((a + np.pi) / (2 * np.pi) * na).astype(int) % na; ok = (i >= 0) & (i < len(ys)); R = np.zeros((len(ys), na)); np.maximum.at(R, (i[ok], j[ok]), r[ok]); return fill(R)
def fill(R):
    """пустые клетки берём у соседей"""
    for _ in range(40):
        z = R == 0
        if not z.any(): break
        q = np.concatenate([R[:, -2:], R, R[:, :2]], 1); m = ndimage.maximum_filter(q, 3)[:, 2:-2]; R = np.where(z, m, R)
    return R
def head_w(s, P, y0, y1, k=1.0):
    """низ маски понемногу идёт за шеей"""
    n = np.clip((y0 - P[..., 1]) / (y0 - y1), 0, 1)[..., None] * k; return s.head * (1 - n) + s.neck * n
def normals_(P, out):
    n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); n = unit(n); return n * np.sign((n * out).sum(-1).mean() or 1)

def hull(A, r):
    """натянутая кромка идёт по прямой от носа к скуле, впадины не обходит"""
    p = np.stack([np.sin(A[:-1]) * r[:-1], np.cos(A[:-1]) * r[:-1]], 1); q = p[ConvexHull(p).vertices]; d = np.stack([np.sin(A), np.cos(A)], 1); e = np.roll(q, -1, 0) - q; o = np.full(len(A), 1e9)
    for a, b in zip(q, e): k = d[:, 0] * b[1] - d[:, 1] * b[0]; t = (a[0] * b[1] - a[1] * b[0]) / np.where(np.abs(k) < 1e-12, 1e-12, k); o = np.where((t > 0) & (t < o), t, o)
    return ndimage.gaussian_filter1d(o, 1.5, mode='wrap')

def bandana(sx, h):
    s = Face(sx, h); zc = s.zc; NA = 180; ys = np.arange(s.nose[1] - 0.13, s.nose[1] + 0.05, 0.004); R = s.around(ys, NA, zc); A = np.linspace(-np.pi, np.pi, 361); fr = np.maximum(0, np.cos(A)); y0 = s.nose[1] + 0.0185 * fr ** 2.2 + 0.004 * (1 - fr) - 0.006 * np.maximum(0, -np.cos(A))
    at = lambda Y: ndimage.map_coordinates(np.concatenate([R, R[:, :1]], 1), [(Y - ys[0]) / 0.004, (A + np.pi) / (2 * np.pi) * NA], order=1, mode='nearest')
    r0 = np.max([at(y0 - d) for d in (0, 0.006, 0.012)], 0); r0 = ndimage.gaussian_filter1d(r0, 2, mode='wrap'); r0 = hull(A, r0) + 0.0032; Q = np.stack([np.sin(A) * r0, y0, zc - np.cos(A) * r0], 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; U = L[-1] / 2; nc, nr = 141, 37; u = np.linspace(-U, U, nc) * 0.995; k = np.linspace(0, 1, nr)[:, None]
    H = 0.160 if sx == 'm' else 0.150; hh = H * np.clip(1 - np.abs(u) / (U * 1.04), 0, 1) ** 0.94 + 0.014; a = np.interp(u + U, L, A); r = np.interp(u + U, L, r0); y = np.interp(u + U, L, y0); low = np.max([at(y0 - d) for d in np.linspace(0, 0.03, 6)], 0); low = np.interp(u + U, L, ndimage.gaussian_filter1d(low, 5, mode='wrap')) + 0.006
    rest = np.stack([u * (1 + 0.012 * k), np.broadcast_to(-k * hh, (nr, nc)), np.zeros((nr, nc))], -1); rg = np.random.default_rng(11 + h); nz = ndimage.gaussian_filter(rg.normal(size=(nr, nc)), (9, 7), mode='nearest'); nz = nz / nz.std() * 0.0045 * np.clip(k * 1.6, 0, 1); g = np.clip((np.abs(u) / U - 0.80) / 0.2, 0, 1) ** 1.5; rr = r + (np.maximum(low, r) - r) * k + nz; yy = y - k * hh * (1 - 0.82 * g); P = np.stack([np.sin(a) * rr, yy, zc - np.cos(a) * rr], -1)
    c = Cloth(); I = c.sheet('t', P, rest, stretch=2e-7, shear=3e-6, bend=7e-6, flat=0.8, thick=0.0024); kc = Q[0] + (0, -0.006, 0.004); e = np.linspace(1, -1, nr)
    for q in (0, 1, -1, -2): c.pin(I[:, q], np.stack([np.full(nr, np.sin(a[q]) * 0.10), kc[1] + e * 0.0085, np.full(nr, kc[2]) + 0.0016 * np.cos(np.arange(nr) * 1.9)], 1), 0.9)
    e0 = np.abs(u) < U * 0.93; tp = np.stack([np.sin(a) * (r - 0.0015), y, zc - np.cos(a) * (r - 0.0015)], 1); c.pin(I[0][e0], tp[e0], np.where(np.abs(a[e0]) < 0.30, 0.5, 0.10))  # верхний край натянут по переносице и скулам, сам не сползает
    # хвосты узла: два уголка платка
    tn, tm = 23, 9; T = []
    for sg in (-1, 1):
        v = np.linspace(0, 1, tn)[:, None]; w = np.linspace(-1, 1, tm); wide = 0.023 * np.clip(1.06 - v ** 1.5, 0.05, 1); ln = 0.105; b = np.stack([np.broadcast_to(w * wide, (tn, tm)), np.broadcast_to(-v * ln, (tn, tm)), np.zeros((tn, tm))], -1); g2 = np.clip(v * 4, 0.28, 1); d = unit(np.array([sg * 0.42, -0.86, 0.34])); x = unit(np.cross(d, (0, 0, 1.0))); p0 = kc + (sg * 0.006, -0.004, 0.010); P2 = p0 + d * (v * ln)[..., None] + x * (w * wide * g2)[..., None] + np.array([0, 0, 1.0]) * (0.0028 * np.sin(w * 6 + sg) * (1 - v * 0.6))[..., None]; J = c.sheet(f'x{sg}', P2, b, stretch=3e-7, shear=5e-6, bend=2.6e-5, flat=0.55, thick=0.0026); c.pin(J[:2], P2[:2].reshape(-1, 3), 1.0); T.append((f'x{sg}', sg))
    c.start([Field([(s.P, s.N)], h=0.0035, reach=0.028)], seed=3 + h).go(1500, damp=0.993, mu=0.55).calm(200, 4, damp=0.985, mu=0.6); X = c.get('t'); X = X * 0.5 + ndimage.gaussian_filter(X, (0.8, 0.8, 0), mode='nearest') * 0.5; C = np.array([0, s.nose[1], zc]); N = normals_(X, X - np.array([0, 0, zc]) * [1, 0, 1] - X * [0, 1, 0])
    uv = spot(LAY['band'], np.abs(u) / U, k * hh / (H + 0.014)); W = head_w(s, X, s.nose[1] - 0.075, s.nose[1] - 0.16, 0.55); X = X + N * 0.0006; s.sheet(X, N, uv, W, thick=0.0013, edges='bt', k=0)
    m = np.s_[8:, 18:-18]; s.sheet(X[m] - N[m] * 0.0015, -N[m], spot(LAY['inside'], wave(u[18:-18] * 9), np.broadcast_to(k[8:], X[m].shape[:2])), W[m], edges='', k=3)
    for nm, sg in T:
        P = c.get(nm); n = normals_(P, np.broadcast_to(np.array([0, 0.25, 1.0]), P.shape)); w = head_w(s, P, kc[1] - 0.02, kc[1] - 0.11, 0.5); q = spot(LAY['tail'], np.linspace(0.04, 0.96, tm)[None], np.linspace(0.02, 0.98, tn)[:, None]); s.sheet(P, n, q, w, thick=0.0012, edges='lrb', k=1); s.sheet(P - n * 0.0014, -n, q, w, edges='', k=1)
    # сам узел: виток поперёк и мятые бока
    t, z = np.meshgrid(np.linspace(0, 2 * np.pi, 19), np.linspace(-1, 1, 9), indexing='ij'); b = np.sqrt(np.clip(1 - np.abs(z) ** 2.6, 0, 1)) * (1 + 0.10 * np.sin(t * 3 + z * 2.2) + 0.05 * np.sin(z * 9 + t)); K = kc + np.stack([z * 0.0125 + 0.002 * np.sin(t), 0.0125 * b * np.cos(t), 0.0105 * b * np.sin(t) + 0.0045], -1); n = unit(K - (kc + (0, 0, 0.0045)) - np.stack([z * 0.009, 0 * z, 0 * z], -1)); s.sheet(K, n, spot(LAY['knot'], (z + 1) / 2, wave(t / np.pi * 1.0)), head_w(s, K, kc[1] - 0.05, kc[1] - 0.2), edges='', k=1); return s

class Sock:
    """чулок по форме головы: вязка тянется и перекрывает впадины. Точки по углу и по пути от макушки"""
    def __init__(s, f, off=0.0030, low=0.165):
        s.c = np.array([0, f.eye, f.zc]); s.NA = 120; s.n1, s.n2 = 24, 46; s.bot = f.eye - low; q = f.P[np.abs(f.P[:, 1] - s.bot) < 0.008]; zb = (q[:, 2].min() + q[:, 2].max()) / 2 if len(q) else f.zc; s.ys = np.linspace(f.eye, s.bot, s.n2); s.z = f.zc + (zb - f.zc) * st(0.25, 0.9, (f.eye - s.ys) / low); s.T = np.linspace(0, np.pi / 2, s.n1)
        d = f.P - s.c; r = np.linalg.norm(d, axis=1); t = np.arccos(np.clip(d[:, 1] / r, -1, 1)); a = np.arctan2(d[:, 0], -d[:, 2]); i = np.round(t / (np.pi / 2) * (s.n1 - 1)).astype(int); j = np.round((a + np.pi) / (2 * np.pi) * s.NA).astype(int) % s.NA; ok = i < s.n1; R1 = np.zeros((s.n1, s.NA)); np.maximum.at(R1, (i[ok], j[ok]), r[ok]); R1[0] = max(R1[0].max(), f.top - f.eye); R1 = fill(R1); R2 = fill(f.around(s.ys, s.NA, s.z)); h = np.concatenate([R1[:-1], R2]) + off; r = h.copy(); g = lambda q: np.concatenate([q[:, -3:], q, q[:, :3]], 1)
        for k in range(260): q = g(r); m = (ndimage.uniform_filter1d(q, 3, axis=1)[:, 3:-3] * 0.55 + ndimage.uniform_filter1d(q, 3, axis=0, mode='nearest')[:, 3:-3] * 0.45); m[0] = m[1].mean(); r = np.maximum(h, m)
        s.r = ndimage.gaussian_filter(g(r), (0.7, 0.8), mode='nearest')[:, 3:-3]; s.r[0] = s.r[1].mean()
    def at(s, a, q):
        """q: 0…1 от макушки до глаз, 1…2 от глаз до шеи"""
        a, q = np.broadcast_arrays(np.asarray(a, float), np.asarray(q, float)); i = np.where(q < 1, q * (s.n1 - 1), s.n1 - 1 + (q - 1) * (s.n2 - 1)); j = (a + np.pi) / (2 * np.pi) * s.NA; r = ndimage.map_coordinates(np.concatenate([s.r, s.r[:, :2]], 1), [i, j % s.NA], order=1, mode='nearest'); t = np.minimum(q, 1) * np.pi / 2; y = np.interp(q, [1, 2], [s.ys[0], s.ys[-1]]); z = np.interp(-y, -s.ys, s.z)
        return np.where((q < 1)[..., None], s.c + np.stack([r * np.sin(t) * np.sin(a), r * np.cos(t), -r * np.sin(t) * np.cos(a)], -1), np.stack([r * np.sin(a), y, z - r * np.cos(a)], -1))
    def norm(s, a, q, e=0.02): u = s.at(np.asarray(a) + e, q) - s.at(np.asarray(a) - e, q); v = s.at(a, np.minimum(2, np.asarray(q) + e)) - s.at(a, np.maximum(0.001, np.asarray(q) - e)); n = unit(np.cross(u, v)); o = s.at(a, q) - np.array([0, s.c[1] - 0.02, s.c[2]]); return n * np.sign((n * o * [1, 0.4, 1]).sum(-1, keepdims=True))

def balaclava(sx, h, tex='knit'):
    f = Face(sx, h); k = Sock(f, low=0.158 if sx == 'm' else 0.150); low = f.eye - k.bot; a0, up, dn = 0.63, 0.0195, 0.0175; bow = lambda a, b: b * np.clip(1 - (np.abs(a) / a0) ** 2.7, 0, 1) ** (1 / 2.7); A = np.r_[np.linspace(-np.pi, -0.80, 22)[:-1], np.linspace(-0.80, 0.80, 45), np.linspace(0.80, np.pi, 22)[1:]]
    r1 = np.linalg.norm(k.at(A, 1.0) - k.c, axis=1); q1 = 1 - np.arctan2(bow(A, up), r1) / (np.pi / 2); q2 = 1 + bow(A, dn) / low; t = np.linspace(0, 1, 19)[:, None]; Q1 = 0.012 + (q1 - 0.012) * t ** 0.92; t2 = np.linspace(0, 1, 27)[:, None]; end = 2 - 0.21 * np.sin(A) ** 2 - 0.05 * np.maximum(0, -np.cos(A)); Q2 = q2 + (end - q2) * t2; tile = lambda a: wave(a / (2 * np.pi) * 8)
    for Q, v in ((Q1, Q1), (Q2, Q2 - 1)):
        P, N = k.at(A, Q), k.norm(A, Q); cr = st(1.30, 1.75, Q) * st(1.99, 1.90, Q); P = P + N * (cr * (0.0018 * np.sin(Q * 62 + 1.6 * np.sin(A * 2 + 0.6) + h) * (0.6 + 0.4 * np.cos(A * 3 + h))))[..., None]; f.sheet(P, N, spot(LAY[tex], tile(A)[None], np.clip(v, 0, 1)), head_w(f, P, f.eye - 0.085, f.eye - 0.155), thick=0.0025, edges='', k=0)
    # край прорези: вязаная резинка, загнута внутрь
    b = np.linspace(0, 2 * np.pi, 81); ca, sa = np.cos(b), np.sin(b); ea = a0 * np.sign(ca) * np.abs(ca) ** (2 / 2.7); h_ = np.sign(sa) * np.abs(sa) ** (2 / 2.7); y = np.where(sa > 0, up, dn) * h_; g = unit(np.stack([np.sign(ca) * np.abs(ca) ** 1.25, np.sign(sa) * np.abs(sa) ** 1.25], 1)); L = []; NN = []
    for d, lift, tw in ((0.0112, 0.0004, 0.2), (0.0106, 0.0019, 0.55), (0.0070, 0.0026, 1.0), (0.0030, 0.0025, 1.0), (0.0002, 0.0014, 0.5), (-0.0006, -0.0012, -0.2), (0.0016, -0.0032, -0.8)):
        aa = ea + g[:, 0] * d / 0.105; yy = y + g[:, 1] * d; q = np.where(yy > 0, 1 - np.arctan2(np.maximum(yy, 0), np.interp(aa, A, r1)) / (np.pi / 2), 1 - np.minimum(yy, 0) / low); p = k.at(aa, q); n = k.norm(aa, q); L.append(p + n * lift); T = unit(np.roll(p[:-1], -1, 0) - np.roll(p[:-1], 1, 0)); T = np.r_[T, T[:1]]; o = unit(np.cross(T, n)); o = o * np.sign((o * (p - p[:-1].mean(0))).sum(1, keepdims=True)); NN.append(unit(n * max(tw, 0.05) + o * (1 - abs(tw)) * (1 if d > 0.009 else -1)))
    P = np.stack(L); f.sheet(P, np.stack(NN), spot(LAY['rib'], wave(b / (2 * np.pi) * 6)[None], np.linspace(0.04, 0.96, len(L))[:, None]), head_w(f, P, 0, -1), edges='', k=1); return f
def nordic(sx, h): return balaclava(sx, h, 'nordic')

# ───────── маски-головы: надеваются целиком, видны и сзади. Одна на пол, просторная, поэтому сидит на любом лице ─────────
# картинка masks: у каждой головы половина лица и половина затылка, по 256×512; слева середина, справа ухо
TOYS = ['matr', 'bear', 'coon', 'snowy']; HALF = lambda i, back: ((i * 2 + back) % 4 * 256, (i * 2 + back) // 4 * 512)
class Toy(Face):
    """голова-маска. Точки по углу a (0 спереди) и высоте t: 0 макушка, 1 нижний край"""
    def __init__(s, sx, i, grow, low, ctr=0.004):
        super().__init__(sx, 0); s.i = i; b = _bin[0]; J = s.b; allp = [cloud([(b.get(f'{sx}_head{h}', 0)['p'], unit(b.get(f'{sx}_head{h}', 0)['nr'][:, :3].astype(float)), b.get(f'{sx}_head{h}', 0)['ix'])], 0.005)[1] for h in range(HEADS[sx])]; P = np.concatenate(allp); s.c = np.array([0, s.eye + ctr, -0.040]); s.low = low; s.grow = grow; P = P[P[:, 1] > s.eye - low - 0.004]
        d = P - s.c; r = np.linalg.norm(d, axis=1); th = np.arccos(np.clip(d[:, 1] / r, -1, 1)); a = np.arctan2(d[:, 0], -d[:, 2]); s.NT, s.NA = 60, 90; I = np.clip(np.round(th / np.pi * s.NT).astype(int), 0, s.NT); j = np.round((a + np.pi) / (2 * np.pi) * s.NA).astype(int) % s.NA; H = np.zeros((s.NT + 1, s.NA)); np.maximum.at(H, (I, j), r); H[0] = H[:2].max(); s.need = fill(H)
    def body(s, R):
        """форма R(угол от макушки, по кругу) не должна задеть голову: где тесно, раздаём"""
        T, A = np.meshgrid(np.linspace(0, np.pi, s.NT + 1), np.arange(s.NA) / s.NA * 2 * np.pi - np.pi, indexing='ij'); r = np.maximum(R(T, A), s.need + s.grow); q = np.concatenate([r[:, -6:], r, r[:, :6]], 1); q = ndimage.gaussian_filter(q, (1.6, 1.6), mode='nearest')[:, 6:-6]; q[0] = q[1].mean(); s.R = q; return s
    def at(s, T, A, up=0.0):
        T, A = np.broadcast_arrays(np.asarray(T, float), np.asarray(A, float)); r = ndimage.map_coordinates(np.concatenate([s.R, s.R[:, :2]], 1), [np.atleast_1d(T / np.pi * s.NT), np.atleast_1d(((A + np.pi) / (2 * np.pi) * s.NA) % s.NA)], order=1, mode='nearest').reshape(T.shape) + up; return s.c + np.stack([r * np.sin(T) * np.sin(A), r * np.cos(T), -r * np.sin(T) * np.cos(A)], -1)
    def uv(s, P, back=None):
        """лицо и затылок рисуются прямо: x — от середины вбок, y — высота. 0.135 м на 256 точек, 0.30 м на 508"""
        x0, y0 = HALF(s.i, 0); x1, y1 = HALF(s.i, 1); b = (P[..., 2] > s.c[2]) if back is None else np.broadcast_to(back, P.shape[:-1]); u = np.clip(np.abs(P[..., 0]) / 0.135, 0, 1) * 250 + 3; v = np.clip((s.eye + 0.150 - P[..., 1]) / 0.30, 0, 1) * 504 + 4; return np.stack([np.where(b, x1, x0) + u, 1024 - (np.where(b, y1, y0) + v)], -1) / 1024
    def rim(s, ys):
        """нижний край: на какой высоте кончается маска спереди, у щеки, под ухом, за ухом и сзади (метры ниже глаз)"""
        a = np.array([0, 0.8, 1.6, 2.4, np.pi]); T = np.full(5, 2.2)
        for _ in range(30): y = s.eye - s.at(T, a)[:, 1]; T = np.clip(T + (np.array(ys) - y) / 0.10 * 0.7, 1.7, 2.85)
        s.edge = T; return s
    def shell(s, rows=44, cols=92, thick=0.003, wild=0.0, k=0, seed=0):
        s.wild = lambda P: noise(P, 0.024, seed) * wild
        for back in (0, 1):
            A = np.linspace(-np.pi / 2, np.pi / 2, cols // 2 + 1) + np.pi * back; T = 0.02 + (s.ending(A)[None] - 0.02) * np.linspace(0, 1, rows)[:, None]; P = s.at(T, A[None]); N = s.norm(T, A[None]); P = P + N * s.wild(P)[..., None]; s.sheet(P, N, s.uv(P, back), np.tile(s.head, (*P.shape[:-1], 1)), edges='', k=k)
        A = np.linspace(-np.pi, np.pi, cols + 1); e = s.ending(A); n0 = s.norm(e, A); P0 = s.at(e, A); P0 = P0 + n0 * s.wild(P0)[..., None]; P = np.stack([P0, P0 - n0 * thick * 0.5 + (0, -thick * 0.5, 0), P0 - n0 * thick, s.at(e - 0.25, A, -thick)]); n = np.stack([n0, np.tile([0, -1.0, 0], (len(A), 1)), -n0, -n0]); s.sheet(P, unit(n), np.stack([s.uv(P0)] * 4), np.tile(s.head, (*P.shape[:-1], 1)), edges='', k=3); return s
    def ending(s, A): return np.interp(np.abs(((np.asarray(A) + np.pi) % (2 * np.pi)) - np.pi), [0, 0.8, 1.6, 2.4, np.pi], s.edge)
    def norm(s, T, A, e=0.02): T, A = np.broadcast_arrays(np.asarray(T, float), np.asarray(A, float)); u = s.at(T, A + e) - s.at(T, A - e); v = s.at(np.minimum(np.pi, T + e), A) - s.at(np.maximum(0.004, T - e), A); n = unit(np.cross(u, v)); return n * np.sign((n * (s.at(T, A) - s.c)).sum(-1, keepdims=True))
def noise(P, size, seed=0):
    """плавный шум в пространстве: мех и папье-маше не бывают ровными"""
    r = np.random.default_rng(seed); g = r.normal(size=(24, 24, 24)); g = ndimage.gaussian_filter(g, 0.8, mode='wrap'); g /= g.std(); return ndimage.map_coordinates(g, [(P[..., i] / size) % 24 for i in range(3)], order=1, mode='grid-wrap')
def lift(s, e):
    """глубина маски в точке лица (x, y) и куда она там смотрит"""
    A = np.zeros(len(e)); T = np.full(len(e), np.pi / 2)
    for _ in range(40): p = s.at(T, A); A += (e[:, 0] - p[:, 0]) / 0.12 * 0.8; T -= (e[:, 1] - p[:, 1]) / 0.12 * 0.8
    return s.at(T, A)[:, 2], s.norm(T, A)
def spot2(s, a, u, v, back=0): x, y = HALF(s.i, back); return np.stack(np.broadcast_arrays((x + a[0] + (a[2] - a[0]) * np.asarray(u, float)) / 1024, 1 - (y + a[1] + (a[3] - a[1]) * np.asarray(v, float)) / 1024), -1)
EYE, EAR = (222, 474, 250, 504), (176, 6, 250, 62)  # чёрное стекло глаз и носа, ухо: место на половинке картинки
def ball(s, C, rad, ax=(0, 0, -1), up=(0, 1, 0), cap=1.9, uv=None, rows=13, cols=25, k=0, fold=None, w=None):
    """выпуклость: нос, глаз, морда. ax — куда смотрит, cap — докуда продолжается"""
    z = unit(np.array(ax, float)); x = unit(np.cross(up, z)); y = np.cross(z, x); t, f = np.meshgrid(np.linspace(0.02, cap, rows), np.linspace(0, 2 * np.pi, cols), indexing='ij'); d = np.stack([np.sin(t) * np.cos(f), np.sin(t) * np.sin(f), np.cos(t)], -1); r = np.array(rad, float); q = d * r; n = unit(d / r)
    if fold is not None: q = fold(q, t, f)
    P = np.array(C) + q[..., :1] * x + q[..., 1:2] * y + q[..., 2:] * z; N = n[..., :1] * x + n[..., 1:2] * y + n[..., 2:] * z; s.sheet(P, N, s.uv(P, 0) if uv is None else uv(t / cap, f), np.tile(s.head if w is None else w, (*P.shape[:-1], 1)), edges='', k=k); return P, N
def fluff(s, P, N, uv, n, length, seed=3, lean=(0, -0.35, 0), wide=1.0, dens=None, W=None):
    """шерстинки цвета того места, где растут: по треугольнику на прядь"""
    r = np.random.default_rng(seed); R, C = P.shape[:2]; a = np.linalg.norm(np.cross(P[1:, :-1] - P[:-1, :-1], P[:-1, 1:] - P[:-1, :-1]), axis=-1); a = a * (1 if dens is None else dens(P[:-1, :-1])); c = np.searchsorted(np.cumsum(a.ravel()) / a.sum(), r.random(n)); i, j = c // (C - 1) + r.random(n), c % (C - 1) + r.random(n); g = lambda A: np.stack([ndimage.map_coordinates(A[..., k], [i, j], order=1, mode='nearest') for k in range(A.shape[-1])], -1); p, o, u = g(P), unit(g(N)), g(uv); ln = lean(p) if callable(lean) else np.asarray(lean, float); d = unit(o * 0.75 + ln + r.normal(size=(n, 3)) * 0.28); L = (length * (0.55 + 0.9 * r.random(n)))[:, None]; sd = unit(np.cross(d, o) + r.normal(size=(n, 3)) * 0.2); h = (0.0013 + 0.0013 * r.random(n))[:, None] * wide; b = p - o * 0.001; V = np.stack([b - sd * h, b + sd * h, b + d * L], 1); F = np.arange(3 * n).reshape(-1, 3); f = (np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]) * o).sum(1) < 0; F[f] = F[f][:, ::-1]; w = np.tile(s.head, (n, 1)) if W is None else W(p); s.add(V, np.repeat(u[:, None], 3, 1) + r.normal(size=(n, 3, 2)) * 0.0006, F, np.repeat(w[:, None], 3, 1), N=np.repeat(unit(o + d * 0.35)[:, None], 3, 1), k=6)
def egg(rx, top, low, front, back, p=2.0):
    """яйцо с разными полуосями: вверх и вниз, вперёд и назад"""
    def R(T, A): sx, y, z = np.sin(T) * np.sin(A), np.cos(T), np.sin(T) * np.cos(A); return (np.abs(sx / rx) ** p + np.abs(y / np.where(y > 0, top, low)) ** p + np.abs(z / np.where(z > 0, front, back)) ** p) ** (-1 / p)
    return R
def wool(s, n, length, lean, seed=1, wide=1.0, dens=None):
    """шерсть по всей голове"""
    for back in (0, 1): A = np.linspace(-np.pi / 2, np.pi / 2, 40) + np.pi * back; T = 0.05 + (s.ending(A)[None] - 0.05) * np.linspace(0, 1, 34)[:, None]; P = s.at(T, A[None]); N = s.norm(T, A[None]); P = P + N * s.wild(P)[..., None]; fluff(s, P, N, s.uv(P, back), n // 2, length, seed + back, lean, wide, dens)
def ears(s, x, y, z, w, h, d, point=0.0, turn=0.35, tilt=0.22, n=700, length=0.010):
    """круглые или острые уши: спереди светлая впадина, сзади мех"""
    for sg in (-1, 1):
        ax = unit(np.array([sg * np.sin(turn), 0.10, -np.cos(turn)])); up = unit(np.array([sg * tilt, 1.0, 0.0])); up = unit(up - ax * (up @ ax)); X = np.cross(up, ax); C = np.array([sg * x, s.eye + y, z]); u, v = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-np.pi / 2 - 0.55, np.pi * 1.5 - np.pi + 0.55, 25), indexing='ij'); f = np.linspace(-0.62, np.pi + 0.62, 25)[None]; q = np.linspace(0, 1, 9)[:, None]; out = lambda q: (np.cos(f) * w * q * (1 - point * np.clip(np.sin(f), 0, 1) ** 2 * 0.35), np.sin(f) * h * q * (1 + point * np.clip(np.sin(f), 0, 1) ** 6 * 0.35))
        for face in (1, -1):
            a, b = out(q); bump = d * (np.sqrt(np.clip(1 - q ** 2.6, 0, 1))) if face < 0 else d * (0.55 * np.exp(-((q - 0.86) / 0.13) ** 2) - 0.35 * np.clip(1 - q, 0, 1)); P = C + a[..., None] * X + b[..., None] * up + (ax * face) * np.broadcast_to(bump, a.shape)[..., None]; N = normals_(P, np.broadcast_to(ax * face, P.shape)); uv = spot2(s, EAR, np.clip(np.abs(np.cos(f)) * q, 0, 1), np.clip(0.90 - np.sin(f) * q * 0.88, 0, 1), 0 if face > 0 else 1); s.sheet(P, N, uv, np.tile(s.head, (*P.shape[:-1], 1)), edges='', k=0); o = np.s_[5:] if face > 0 else np.s_[:]; fluff(s, P[o], N[o], uv[o], n if face < 0 else n // 2, length, 9 + face + sg, lean=up * 0.5)

def bear(sx='m', at=None):
    s = Toy(sx, 1, 0.012, 0.118); k = 1.0 if sx == 'm' else 0.97; s.body(egg(0.132 * k, 0.150 * k, 0.142 * k, 0.142 * k, 0.130 * k, 2.02)).rim([0.112, 0.116, 0.112, 0.112, 0.114]); s.shell(wild=0.0012, thick=0.006); z = s.at(np.pi / 2 + 0.30, 0.0)[2]
    C = np.array([0, s.eye - 0.046, z + 0.012]); P, N = ball(s, C, (0.056, 0.043, 0.060), (0, -0.10, -1), rows=17, cols=37, cap=1.7, fold=lambda q, t, f: q * np.stack([1 - 0.10 * np.clip(q[..., 1] / 0.043, 0, 1), np.ones_like(t), np.ones_like(t)], -1)); fluff(s, P[4:], N[4:], s.uv(P[4:], 0), 1100, 0.0075, 4, lean=lambda p: unit((p - C) * [1, 1, 0]) * 0.7 + (0, 0, 0.5))
    ball(s, C + (0, 0.022, -0.052), (0.0215, 0.0145, 0.0150), (0, 0.25, -1), cap=2.4, uv=lambda t, f: spot2(s, EYE, 0.5 + 0.45 * t * np.cos(f), 0.5 + 0.45 * t * np.sin(f)), k=1)
    for sg in (-1, 1): e = np.array([sg * 0.040, s.eye + 0.004, 0]); q = lift(s, e[None, :2]); e[2] = q[0][0]; ball(s, e - q[1][0] * 0.0035, (0.0125, 0.0135, 0.0105), q[1][0], cap=1.75, uv=lambda t, f: spot2(s, EYE, 0.5 + 0.45 * t * np.cos(f), 0.5 + 0.45 * t * np.sin(f)), k=1, rows=9, cols=19)
    ears(s, 0.099 * k, 0.106 * k, -0.030, 0.045, 0.045, 0.014); wool(s, 5200, 0.0125, lambda p: unit((p - (0, s.eye - 0.03, -0.18)) * [1, 1, 0.6]) * 0.75 + (0, -0.25, 0)); return s
def coon(sx='m', at=None):
    s = Toy(sx, 2, 0.011, 0.116); k = 1.0 if sx == 'm' else 0.97; e0 = egg(0.120 * k, 0.130 * k, 0.142 * k, 0.140 * k, 0.126 * k, 2.1); s.body(lambda T, A: e0(T, A) + 0.022 * np.exp(-((np.abs(A) - 1.25) / 0.42) ** 2 - ((T - 1.85) / 0.36) ** 2)).rim([0.106, 0.114, 0.112, 0.112, 0.114]); s.shell(wild=0.0012, thick=0.006); z = s.at(np.pi / 2 + 0.32, 0.0)[2]
    C = np.array([0, s.eye - 0.044, z + 0.020]); P, N = ball(s, C, (0.042, 0.034, 0.074), (0, -0.14, -1), rows=19, cols=33, cap=1.6, fold=lambda q, t, f: q * np.stack([0.62 + 0.38 * st(0.0, 1.2, t), 0.70 + 0.30 * st(0.0, 1.2, t), np.ones_like(t)], -1)); fluff(s, P[5:], N[5:], s.uv(P[5:], 0), 900, 0.0065, 4, lean=lambda p: unit((p - C) * [1, 1, 0]) * 0.5 + (0, 0, 0.8))
    ball(s, C + (0, 0.004, -0.070), (0.0155, 0.0120, 0.0125), (0, 0.15, -1), cap=2.4, uv=lambda t, f: spot2(s, EYE, 0.5 + 0.45 * t * np.cos(f), 0.5 + 0.45 * t * np.sin(f)), k=1)
    for sg in (-1, 1): e = np.array([sg * 0.038, s.eye + 0.002, 0]); q = lift(s, e[None, :2]); e[2] = q[0][0]; ball(s, e - q[1][0] * 0.0035, (0.0115, 0.0125, 0.0100), q[1][0], cap=1.75, uv=lambda t, f: spot2(s, EYE, 0.5 + 0.45 * t * np.cos(f), 0.5 + 0.45 * t * np.sin(f)), k=1, rows=9, cols=19)
    ears(s, 0.086 * k, 0.108 * k, -0.028, 0.036, 0.047, 0.011, point=0.6, tilt=0.30, length=0.009); wool(s, 5600, 0.0135, lambda p: unit((p - (0, s.eye - 0.02, -0.19)) * [1.4, 0.9, 0.6]) * 0.8 + (0, -0.25, 0), seed=4, dens=lambda P: 1 + 1.2 * np.exp(-((np.abs(P[..., 0]) - 0.13) / 0.03) ** 2)); return s
def tube(s, X, r, uv, k=1, n=8, closed=True, W=None):
    """жгут вдоль линии X; uv — цвет одной точкой на каждое место вдоль линии"""
    X = np.asarray(X, float); T = unit(np.roll(X, -1, 0) - np.roll(X, 1, 0)) if closed else unit(np.gradient(X, axis=0)); up = unit(X - s.c); B = unit(np.cross(T, up)); U = np.cross(B, T); f = np.linspace(0, 2 * np.pi, n + 1)[:, None, None]; rr = np.broadcast_to(np.asarray(r, float), (len(X),))[None, :, None]; N = np.cos(f) * U[None] + np.sin(f) * B[None]; P = X[None] + N * rr
    if closed: P, N, uv = np.concatenate([P, P[:, :1]], 1), np.concatenate([N, N[:, :1]], 1), np.concatenate([uv, uv[:1]])
    s.sheet(P, N, np.broadcast_to(uv[None], (*P.shape[:2], 2)), np.tile(s.head, (*P.shape[:-1], 1)), edges='', k=k)
SKIN, RED = (4, 470, 60, 500), (66, 470, 120, 500)  # запас ровного цвета внизу картинки матрёшки
def matr(sx='m', at=None):
    """матрёшка: лаковое яйцо, лицо чуть утоплено, по краю платка валик, под подбородком узел"""
    s = Toy(sx, 0, 0.007, 0.125); k = 1.0 if sx == 'm' else 0.97; e0 = egg(0.117 * k, 0.152 * k, 0.142 * k, 0.144 * k, 0.124 * k, 2.0); c = (-0.010, 0.074, 0.084)
    def R(T, A): r = e0(T, A); x, y, f = r * np.sin(T) * np.sin(A), r * np.cos(T) + 0.004, np.cos(A) > 0; o = (np.abs(x) / c[1]) ** 2.3 + (np.abs(y - c[0]) / c[2]) ** 2.3; return r + 0.0045 * np.where(f, st(0.86, 1.10, o), 1)
    s.body(R).rim([0.120, 0.126, 0.128, 0.130, 0.132]); s.shell(rows=54, cols=112, thick=0.004)
    t = np.linspace(0, 2 * np.pi, 72, endpoint=False); q = lambda v, e: np.sign(v) * np.abs(v) ** e; o = np.stack([c[1] * 1.0 * q(np.cos(t), 2 / 2.3), s.eye + c[0] + c[2] * 1.0 * q(np.sin(t), 2 / 2.3)], 1); z, n = lift(s, o); X = np.c_[o, z] + n * 0.0008; tube(s, X, 0.0036, s.uv(X, 0), k=1)
    # узел и концы платка
    K0 = np.array([0, s.eye - 0.108, lift(s, np.array([[0, s.eye - 0.108]]))[0][0] - 0.006]); ball(s, K0, (0.017, 0.013, 0.012), (0, -0.25, -1), cap=2.6, uv=lambda t, f: spot2(s, RED, 0.5 + 0.4 * t * np.cos(f), 0.5 + 0.4 * t * np.sin(f)), k=1, rows=9, cols=19)
    for sg in (-1, 1):
        u, v = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(0, 1, 11), indexing='ij'); w = 0.006 + 0.026 * np.sin(np.pi * np.clip(v, 0, 1) ** 0.7 * 0.86); d = unit(np.array([sg * 0.72, -0.72, -0.10])); sd = np.cross(d, (0, 0, -1.0)); P = K0 + d * (v[..., None] * 0.085) + sd * (u * w)[..., None] + np.array([0, 0, -1.0]) * (0.006 + 0.010 * np.sin(np.pi * v) + 0.004 * np.cos(u * 3.2) * v)[..., None]; N = normals_(P, np.broadcast_to([0, 0, -1.0], P.shape)); g = spot2(s, RED, 0.5 + 0.45 * u, 0.1 + 0.8 * v)
        for a, m in ((0, N), (-0.003, -N)): s.sheet(P + N * a, m, g, np.tile(s.head, (*P.shape[:-1], 1)), edges='', k=1)
    return s
ZINC, CARROT, COAL = (4, 470, 60, 500), (66, 440, 110, 500), EYE
def snowy(sx='m', at=None):
    """снеговик: снежный ком, морковка, угольки и ведро набекрень"""
    s = Toy(sx, 3, 0.010, 0.118); k = 1.0 if sx == 'm' else 0.97; s.body(egg(0.134 * k, 0.136 * k, 0.142 * k, 0.142 * k, 0.132 * k, 2.0)).rim([0.114, 0.118, 0.114, 0.114, 0.116]); s.shell(wild=0.0016, thick=0.008, rows=50, cols=104, seed=5)
    def put(x, y, rad, up=0.0): e = np.array([[x, s.eye + y]]); z, n = lift(s, e); return np.array([x, s.eye + y, z[0]]) + n[0] * up, n[0]
    for sg in (-1, 1): C, n = put(sg * 0.043, 0.012, 0); ball(s, C, (0.0150, 0.0160, 0.0110), n, cap=1.8, uv=lambda t, f: spot2(s, COAL, 0.5 + 0.45 * t * np.cos(f), 0.5 + 0.45 * t * np.sin(f)), k=1, rows=8, cols=13)
    for x, y in ((-0.056, -0.050), (-0.034, -0.064), (-0.011, -0.070), (0.012, -0.0705), (0.035, -0.063), (0.056, -0.049)): C, n = put(x, y, 0); ball(s, C, (0.0085, 0.0080, 0.0070), n, cap=1.8, uv=lambda t, f: spot2(s, COAL, 0.5 + 0.45 * t * np.cos(f), 0.5 + 0.45 * t * np.sin(f)), k=1, rows=6, cols=10)
    # морковка: кольца, чуть кривая
    C, n = put(0, -0.022, 0, -0.006); v, f = np.meshgrid(np.linspace(0, 1, 18), np.linspace(0, 2 * np.pi, 17), indexing='ij'); rad = 0.0190 * (1 - v) ** 0.72 * (1 + 0.05 * np.sin(v * 46)) + 0.0006; ax = np.array([0.10, -0.06, -1.0]); ax /= np.linalg.norm(ax); X = unit(np.cross((0, 1.0, 0), ax)); Y = np.cross(ax, X); P = C + ax * (v[..., None] * 0.088) + X * (rad * np.cos(f))[..., None] + Y * (rad * np.sin(f) - 0.010 * v ** 2)[..., None]; N = unit(X * np.cos(f)[..., None] + Y * np.sin(f)[..., None] + ax * 0.25); s.sheet(P, N, spot2(s, CARROT, 0.1 + 0.8 * np.abs(f / np.pi - 1), 0.05 + 0.9 * v), np.tile(s.head, (*P.shape[:-1], 1)), edges='', k=1)
    # ведро: дно вверху, ободок внизу, дужка
    tl = np.array([[np.cos(0.20), -np.sin(0.20), 0], [np.sin(0.20), np.cos(0.20), 0], [0, 0, 1]]); O = np.array([-0.022, s.eye + 0.096, -0.034]); f = np.linspace(0, 2 * np.pi, 41); L = [(0.098, 0.0), (0.1015, 0.002), (0.0985, 0.006), (0.095, 0.010), (0.0905, 0.045), (0.0925, 0.049), (0.0905, 0.053), (0.086, 0.088), (0.082, 0.091), (0.076, 0.089), (0.0, 0.0885)]; Q = np.stack([np.stack([r * np.sin(f), np.full_like(f, y), -r * np.cos(f)], -1) for r, y in L]); N = np.stack([np.stack([np.sin(f) * a, np.full_like(f, b), -np.cos(f) * a], -1) for a, b in ((0.9, -0.5), (1, 0), (0.8, 0.5), (1, 0.12), (1, 0.12), (1, 0), (1, 0.12), (0.9, 0.4), (0.3, 1), (0, 1), (0, 1))]); g = spot2(s, ZINC, 0.5 + 0.45 * np.sin(f)[None], np.linspace(0.95, 0.05, len(L))[:, None]); s.sheet(O + Q @ tl.T, unit(N) @ tl.T, np.broadcast_to(g, (*Q.shape[:2], 2)), np.tile(s.head, (*Q.shape[:-1], 1)), edges='', k=1); In = np.stack([np.stack([r * np.sin(f), np.full_like(f, y), -r * np.cos(f)], -1) for r, y in ((0.098, 0.0), (0.094, 0.001), (0.090, 0.03))]); s.sheet(O + In @ tl.T, np.tile(np.array([0, -1.0, 0]) @ tl.T, (*In.shape[:2], 1)), np.broadcast_to(spot2(s, ZINC, 0.5, 0.5), (*In.shape[:2], 2)), np.tile(s.head, (*In.shape[:-1], 1)), edges='', k=1)
    a = np.linspace(0.05, np.pi - 0.05, 26); H = np.stack([0.099 * np.cos(a), 0.012 - 0.052 * np.sin(a), -0.055 * np.sin(a)], 1) @ tl.T + O; w = s.head; X = H; T = unit(np.gradient(X, axis=0)); U = unit(np.cross(T, (0.3, 0.8, -0.5))); B = np.cross(T, U); ff = np.linspace(0, 2 * np.pi, 7)[:, None, None]; N = np.cos(ff) * U[None] + np.sin(ff) * B[None]; P = X[None] + N * 0.0022; s.sheet(P, N, np.broadcast_to(spot2(s, ZINC, 0.5, 0.3), (*P.shape[:2], 2)), np.tile(w, (*P.shape[:-1], 1)), edges='', k=1); return s
