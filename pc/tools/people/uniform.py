# Форма полиции: зимняя куртка с меховым воротником, летняя рубашка, бронежилет. Кроится и надевается теми же средствами, что вещи из wear.py; рисует uniformtex.py.
import numpy as np
from wear import *

# где на картинке лежит нашитое: углы в точках, y вверх. Общее для куртки и рубашки
KIT = dict(fur=(8, 690, 240, 772), furin=(8, 782, 240, 832), tips=(8, 838, 240, 864), pocket=(250, 690, 360, 816), flap=(250, 824, 360, 872), hand=(250, 880, 360, 912), back=(370, 690, 882, 835), name=(370, 845, 560, 890), arm=(570, 845, 690, 990), strap=(700, 845, 900, 915),
           badge=(904, 845, 996, 965), belt=(370, 900, 560, 936), buckle=(370, 944, 440, 1008), hide=(448, 944, 560, 1016), plastic=(700, 925, 790, 1016), metal=(800, 975, 860, 1016), cockade=(872, 970, 922, 1020))
px = lambda x, y: np.stack(np.broadcast_arrays(x, y), -1) / 1024
def rect(a, u, v): return px(a[0] + (a[2] - a[0]) * np.asarray(u, float), a[1] + (a[3] - a[1]) * np.asarray(v, float))
def mid(a): return ((a[0] + a[2]) / 2048, (a[1] + a[3]) / 2048, min(a[2] - a[0], a[3] - a[1]) / 2048 * 0.9)
def tile(cx, cy, w, h, rows, cols): return np.meshgrid(np.linspace(cx - w / 2, cx + w / 2, cols), np.linspace(cy - h / 2, cy + h / 2, rows))

def patch(s, w, X, Y, a, side=None, lift=0.0012, thick=0.0016, stiff=1.5, edges='lrbt', k=1, cut=None):
    """нашивка: X, Y — сетка места на выкройке, a — где рисунок. Сама разворачивается так, чтобы надпись читалась. stiff — насколько ровнее ткани под ней, cut(u, v) — фигурный край"""
    P, N, W = s.at(w, np.where(np.abs(X) < 1e-6, 1e-6, X) if side is None else X, Y, soft=True, side=side); g = lambda A, q: ndimage.gaussian_filter(A, (q, q, 0), mode='nearest'); N = unit(g(N, stiff)); Q = g(P, stiff); e = np.r_[0, -1]; Q[e] += P[e] - Q[e]; Q[:, e] += P[:, e] - Q[:, e]; h = ((P - Q) * N).sum(-1); P = Q + N * (np.maximum(0, ndimage.maximum_filter(h, 3)) + lift)[..., None]
    r, c = X.shape; n = N[r // 2, c // 2]; right = np.cross(-n, (0, 1, 0)); u, v = np.linspace(0, 1, c), np.linspace(0, 1, r); u = u[::-1] if (P[r // 2, -1] - P[r // 2, 0]) @ right < 0 else u; v = v[::-1] if P[-1, c // 2, 1] < P[0, c // 2, 1] else v; s.sheet(P, N, rect(a, u[None], v[:, None]), W, thick=thick, edges=edges, k=k); return P, N, W

def slab(s, C, n, up, pts, t, a, W, bevel=0.006, k=2, tilt=0.0, hollow=0.0):
    """выпуклая фигура с фаской: кобура, подсумок, рация. pts — контур (x вправо, если смотреть на вещь, y вверх), t — толщина"""
    n = unit(np.asarray(n, float)); x = unit(np.cross(up, n)); y = np.cross(n, x); pts = np.asarray(pts, float); q = pts.mean(0); m = len(pts); R = lambda f, z: C + np.outer((q + (pts - q) * f)[:, 0], x) + np.outer((q + (pts - q) * f)[:, 1], y) + n * (z + tilt * (pts[:, 1:2] - q[1]))
    size = np.abs(pts - q).max(); f = 1 - bevel / size; P = np.concatenate([R(1, -hollow), R(1, t - bevel), R(1 - (1 - f) * 0.35, t - bevel * 0.30), R(f, t), [C + x * q[0] + y * q[1] + n * t]]); lo, hi = pts.min(0), pts.max(0); U = lambda f: (q + (pts - q) * f - lo) / (hi - lo + 1e-9); u = np.concatenate([U(1), U(0.985), U(0.95), U(f), [(q - lo) / (hi - lo)]]) * 0.96 + 0.02; F = []
    for r in range(3):
        for i in range(m): b, c = r * m + i, r * m + (i + 1) % m; F += [(b, c, c + m), (b, c + m, b + m)]
    F += [(3 * m + i, 3 * m + (i + 1) % m, 4 * m) for i in range(m)]; F = np.array(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); o = P[F].mean(1) - (C + x * q[0] + y * q[1] + n * t * 0.4); F = np.where(((g * o).sum(1) < 0)[:, None], F[:, ::-1], F); s.add(P, rect(a, u[:, 0], u[:, 1]), F, np.tile(W, (len(P), 1)), k=k); return lambda a_, b_, z=0.0: C + x * a_ + y * b_ + n * (t + z)
def rounded(w, h, r, n=3):
    """прямоугольник со скруглёнными углами: половины сторон и радиус"""
    return np.array([(sx * (w - r) + r * np.cos(b), sy * (h - r) + r * np.sin(b)) for sx, sy, b0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for b in np.radians(b0 + np.linspace(0, 90, n))])
def tube(s, A, B, r, a, W, m=9, k=2, r2=None):
    """антенна, дубинка: круглая палка с донышками"""
    A, B = np.asarray(A, float), np.asarray(B, float); d = unit(B - A); x = unit(np.cross(d, (0.3, 0.2, 1.0))); y = np.cross(d, x); t = np.arange(m) / m * 2 * np.pi; o = np.outer(np.cos(t), x) + np.outer(np.sin(t), y); r2 = r2 or r; P = np.concatenate([[A], A + o * r * 0.75, A + o * r + d * r * 0.3, B + o * r2 - d * r2 * 0.3, B + o * r2 * 0.75, [B]]); u = np.concatenate([[0.5], np.tile(np.abs(t / np.pi - 1), 4), [0.5]]); v = np.concatenate([[0.02], np.repeat([0.03, 0.08, 0.92, 0.97], m), [0.98]]); F = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [(1 + 4 * m, 1 + 3 * m + (i + 1) % m, 1 + 3 * m + i) for i in range(m)]
    for r_ in range(3): b = 1 + r_ * m; F += [q for i in range(m) for q in ((b + i, b + m + i, b + m + (i + 1) % m), (b + i, b + m + (i + 1) % m, b + (i + 1) % m))]
    F = np.array(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); F = np.where(((g * (P[F].mean(1) - (A + B) / 2)).sum(1) < 0)[:, None], F[:, ::-1], F); s.add(P, rect(a, u, v), F, np.tile(W, (len(P), 1)), k=k)

def torso(s): return np.unique(np.concatenate([s.B.I[k + x].ravel() for k in 'FB' for x in 'RL']))
class Girdle:
    """ремень поверх одежды: ровное кольцо на высоте y. at(угол, dy) даёт место, нормаль и кости для того, что на нём висит. Угол 0 спереди, + к правому боку"""
    def __init__(s, g, y, half, lay=0.0030, extra=None, n=96):
        ids = torso(g); Q, W = g.X[ids], g.W[ids]; b = np.abs(Q[:, 1] - y) < 0.05; s.t, s.W0 = cKDTree(Q[b]), W[b]; Q = Q if extra is None else np.r_[Q, extra]; b = np.abs(Q[:, 1] - y) < half + 0.012; s.zc = (Q[b, 2].max() + Q[b, 2].min()) / 2; a, r = np.arctan2(Q[:, 0], -(Q[:, 2] - s.zc)), np.hypot(Q[:, 0], Q[:, 2] - s.zc); s.th = np.arange(n) / n * 2 * np.pi; s.dy = np.linspace(-half, half, 5); R = np.full((5, n), np.nan)
        for j, d in enumerate(s.dy):
            m = np.abs(Q[:, 1] - y - d) < 0.0095
            for i, t in enumerate(s.th): w = m & (np.abs((a - t + np.pi) % (2 * np.pi) - np.pi) < 0.055); R[j, i] = r[w].max() if w.any() else np.nan
        for j in range(5): o = ~np.isnan(R[j]); R[j] = np.interp(np.arange(n), np.nonzero(o)[0], R[j][o], period=n)
        R = ndimage.gaussian_filter(ndimage.maximum_filter(R, (1, 3), mode=('nearest', 'wrap')), (0.6, 1.6), mode=('nearest', 'wrap')); s.R = 0.55 * R + 0.45 * R.max(0) + lay; s.y, s.half, s.n = y, half, n; g.girdle = s
    def at(s, th, dy=0.0, out=0.0):
        r = lambda t: np.interp((t / (2 * np.pi) * s.n) % s.n, np.arange(s.n + 1), np.r_[s.R[2], s.R[2][:1]]); o = lambda t: np.array([np.sin(t), 0, -np.cos(t)]); e = 0.05; p = o(th) * (r(th) + out) + np.array([0, s.y + dy, s.zc]); n = unit(np.cross((0, 1.0, 0), o(th + e) * r(th + e) - o(th - e) * r(th - e))); return p, n * np.sign(n @ o(th)), s.W(p)
    def W(s, p): d, i = s.t.query(p, k=14); w = np.exp(-(d / 0.02) ** 2) + 1e-9; return (s.W0[i] * (w / w.sum())[:, None]).sum(0)
    def sew(s, g, a, thick=0.0040, reps=7):
        th = np.r_[s.th, 2 * np.pi]; R = np.c_[s.R, s.R[:, :1]]; P = np.stack([np.sin(th)[None] * R, s.y + np.broadcast_to(s.dy[:, None], R.shape), s.zc - np.cos(th)[None] * R], -1); T = np.gradient(P, axis=1); T[:, 0] = T[:, -1] = (T[:, 0] + T[:, -1]) / 2; N = unit(np.cross(T, (0, -1.0, 0))); N *= np.sign((N * np.stack([np.sin(th), 0 * th, -np.cos(th)], -1)[None]).sum(-1).mean()); W = np.array([s.W(p) for p in P[2]]); W = ndimage.gaussian_filter1d(np.r_[W[-9:-1], W, W[1:9]], 2, axis=0)[8:-8]; f = np.abs((th / (2 * np.pi) * reps * 2) % 2 - 1); g.sheet(P, N, rect(a, f[None], ((s.dy + s.half) / (2 * s.half))[:, None]), np.broadcast_to(W[None], (5, len(th), 27)), thick=thick, edges='bt', k=1)

def duty(s, g):
    """что висит на ремне: пряжка, кобура справа, наручники сзади слева, чехол с дубинкой слева"""
    g.sew(s, KIT['belt']); up = np.array([0, 1.0, 0]); deg = np.radians; low = lambda th, dy: (lambda p, n, w: (p, n, 0.45 * w + 0.55 * near(s, p + np.array([0, dy, 0]))))(*g.at(th))
    p, n, w = g.at(0.0); f = slab(s, p - n * 0.001, n, up, rounded(0.030, g.half + 0.0035, 0.006), 0.0058, KIT['buckle'], w, bevel=0.0022)
    p, n, w = low(deg(97), -0.07); H = [(-0.028, 0.030), (0.030, 0.030), (0.034, -0.012), (0.026, -0.088), (0.016, -0.116), (-0.006, -0.120), (-0.022, -0.110), (-0.032, -0.012)]; slab(s, p, n, up, H, 0.036, KIT['hide'], w, bevel=0.010, hollow=0.006); slab(s, p + n * 0.004, n, up, [(-0.031, 0.036), (0.033, 0.036), (0.038, -0.006), (0.034, -0.030), (0.004, -0.050), (-0.030, -0.030), (-0.035, -0.006)], 0.037, KIT['hide'], w, bevel=0.008, hollow=0.004); s.disc(p + n * 0.0415 + up * -0.036, n, (0, 1, 0), 0.0052, 0.0020, mid(KIT['metal']), w, m=10)
    p, n, w = low(deg(-140), -0.03); slab(s, p, n, up, rounded(0.036, 0.034, 0.010), 0.028, KIT['hide'], w, bevel=0.007, hollow=0.004); slab(s, p + up * 0.012, n, up, rounded(0.037, 0.024, 0.008), 0.031, KIT['hide'], w, bevel=0.006); s.disc(p + n * 0.0312 - up * 0.004, n, (0, 1, 0), 0.0050, 0.0020, mid(KIT['metal']), w, m=10)
    p, n, w = low(deg(-92), -0.05); slab(s, p + up * -0.010, n, up, rounded(0.019, 0.036, 0.007), 0.032, KIT['hide'], w, bevel=0.007, hollow=0.004); tube(s, p + n * 0.016 - up * 0.112, p + n * 0.016 + up * 0.046, 0.0125, KIT['plastic'], w, m=10)
def near(s, p, k=14):
    """кости ткани возле точки"""
    ids = torso(s); d, i = cKDTree(s.X[ids]).query(p, k=k); w = np.exp(-(d / 0.03) ** 2) + 1e-9; return (s.W[ids][i] * (w / w.sum())[:, None]).sum(0)

def strap(s, sg, half=0.0215, neck=0.016):
    """погон: вдоль плечевого шва, половина на полочке, половина на спинке"""
    q = s.B.q; A, B = np.array([q['nw'], q['neck']]), np.array([q['sw'], q['neck'] - q['ss']]); L = np.linalg.norm(B - A); d = (B - A) / L; m = np.array([d[1], -d[0]]); u, v = np.linspace(0, 1, 13), np.linspace(-1, 1, 7); w = half * np.minimum(1, (1.10 - u) / 0.22); t = L + 0.004 - u * (L - neck); P, N, W = (np.zeros((7, 13, z)) for z in (3, 3, 27))
    for r, b in enumerate(v): G = A + d * t[:, None] + m * (np.abs(b) * w)[:, None]; P[r], N[r], W[r] = s.at('F' if b >= 0 else 'B', sg * np.maximum(G[:, 0], 1e-6), G[:, 1], soft=True)
    g = lambda M: ndimage.gaussian_filter(M, (1.2, 1.5, 0), mode='nearest'); Q = g(P); N = unit(g(N)); h = ((P - Q) * N).sum(-1).max(); P = Q + N * (max(0, h) + 0.0034 + 0.0012 * (1 - v[:, None] ** 2))[..., None]; n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N = unit(n * np.sign((n * N).sum(-1).mean())); s.sheet(P, N, rect(KIT['strap'], u[None], ((v if sg > 0 else -v)[:, None] + 1) / 2), W, thick=0.0034, edges='lrbt', k=1)
    c = P[3, 11]; s.disc(c + N[3, 11] * 0.0004, N[3, 11], unit(P[3, 12] - P[3, 0]), 0.0062, 0.0030, mid(KIT['metal']), W[3, 11], m=12)

def tufts(s, P, N, W, n, length, seed=3, lean=(0, -0.5, 0), root=0.0):
    """ворсинки поверх меха: по треугольнику на прядь"""
    r = np.random.default_rng(seed); R, C = P.shape[:2]; i, j = r.random(n) * (R - 1), r.random(n) * (C - 1); g = lambda A: np.stack([ndimage.map_coordinates(A[..., k], [i, j], order=1, mode='nearest') for k in range(A.shape[-1])], -1); p, o, w = g(P), unit(g(N)), g(W); d = unit(o * 0.8 + np.asarray(lean, float) + r.normal(size=(n, 3)) * 0.35); L = (length * (0.6 + 0.8 * r.random(n)))[:, None]; sd = unit(np.cross(d, o) + r.normal(size=(n, 3)) * 0.2); h = (0.0014 + 0.0014 * r.random(n))[:, None]; a = p + o * root; V = np.stack([a - sd * h, a + sd * h, a + d * L], 1); U = r.random(n) * 0.96; Q = rect(KIT['tips'], np.stack([U, U + 0.012, U + 0.006], 1), np.stack([0 * U, 0 * U, 0 * U + 1], 1)); F = np.arange(3 * n).reshape(-1, 3); f = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); b = (f * o).sum(1) < 0; F[b] = F[b][:, ::-1]; s.add(V, Q, F, np.repeat(w[:, None], 3, 1), N=np.repeat(unit(o + d * 0.3)[:, None], 3, 1), k=6)

def insignia(s, sg_badge=-1, chestY=None, armY=None):
    """шевроны на рукавах, жетон, надпись, погоны"""
    m = s.sx == 'm'; q = s.B.q; f = 1.0 if m else 0.90
    for x in 'LR': patch(s, 'S', *tile(0.004, armY, 0.076 * f, 0.092 * f, 9, 8), KIT['arm'], side=x, stiff=2.2, lift=0.0014, thick=0.0018)
    for sg in (1, -1): strap(s, sg, half=0.0215 if m else 0.0195)
    patch(s, 'F', *tile(0.118 if m else 0.104, chestY, 0.104 * f, 0.0245 * f, 3, 9), KIT['name'], stiff=1.0)
    p, n, w = s.at('F', np.array([-0.116 if m else -0.102]), np.array([chestY + 0.010]), soft=True); slab(s, p[0] + n[0] * 0.0005, n[0], (0, 1, 0), np.array([(np.sin(t) * 0.0215 * (1 if np.cos(t) > 0 else 0.94), np.cos(t) * 0.0285) for t in np.linspace(0, 2 * np.pi, 17)[:-1]]) * f, 0.0036, KIT['badge'], w[0], bevel=0.0022)
def radio(s, x, y, sg=-1):
    """рация на груди: корпус, ручка, антенна"""
    p, n, w = s.at('F', np.array([sg * x]), np.array([y]), soft=True); p, n, w = p[0], unit(n[0] * [0.6, 0.2, 1]), w[0]; up = unit(np.array([0, 1.0, 0]) - n * n[1]); f = slab(s, p, n, up, rounded(0.0275, 0.050, 0.006), 0.030, KIT['plastic'], w, bevel=0.005, hollow=0.010); a = p + n * 0.016 + up * 0.049 - np.cross(up, n) * 0.014; tube(s, a, a + up * 0.012, 0.0085, KIT['plastic'], w, m=9); tube(s, a + up * 0.010, a + up * 0.110, 0.0052, KIT['plastic'], w, m=8, r2=0.0040); b = a + np.cross(up, n) * 0.026; tube(s, b, b + up * 0.010, 0.0065, KIT['plastic'], w, m=8)

def frontpockets(s, x0, x1, y1, d, a, b, slope=0.0, k=0.040, lift=0.006, puff=0.004):
    """накладные карманы с клапанами на обеих полочках"""
    for sg in (1, -1):
        t, u = np.linspace(0, 1, 9)[:, None], np.linspace(0, 1, 9)[None]; X, Y = np.broadcast_arrays(x0 + (x1 - x0) * u, y1 - d * (1 - t) + slope * u); P, N, W = s.at('F', sg * X, Y, soft=True); P = P + N * (0.0016 + puff * np.sin(np.pi * u) ** 0.7 * np.sin(np.pi * np.clip(t * 0.8 + 0.1, 0, 1)) ** 0.7)[..., None]; s.sheet(P, N, rect(a, u if sg < 0 else 1 - u, t), W, thick=0.0040, edges='lrb', k=1)
        t = np.linspace(0, 1, 5)[:, None]; X, Y = np.broadcast_arrays(x0 - 0.004 + (x1 - x0 + 0.008) * u, y1 + 0.010 - k * (1 - t) + slope * u); Y = Y - 0.010 * (1 - np.abs(2 * u - 1)) * (1 - t); P, N, W = s.at('F', sg * X, Y, soft=True); P = P + N * (0.0030 + (lift - 0.0010) * (1 - t))[..., None]; s.sheet(P, N, rect(b, u if sg < 0 else 1 - u, t), W, thick=0.0034, edges='lrb', k=1); s.disc(P[1, 4] + N[1, 4] * 0.0004, N[1, 4], (0, 1, 0), 0.0066, 0.0026, mid(KIT['metal']), W[1, 4], m=12)

def dress(s, A): R = A.B.pan; name = {'F': 'front', 'B': 'back', 'S': 'slv'}; return lambda k: A.uv(k[0], *np.moveaxis(R[name[k[0]]] if R[name[k[0]]].shape == s.B.pan[name[k[0]]].shape else remap(s.B, A.B, name[k[0]]), -1, 0))
def trousers(sx):
    """поверх чего сидит ремень: верх форменных брюк на стоящем человеке"""
    from reshape import Bin
    b = Bin(f'{HERE}/../../assets/people'); g = b.get('m_cargo' if sx == 'm' or 'f_cargo' not in b.P else 'f_cargo'); return Body(sx).skin(g['p'], b.weights(g)[:, :27])

def copcoat(sx, at=None):
    """зимняя куртка: планка на кнопках, меховой воротник, погоны, шевроны, светоотражающие полосы, ремень с кобурой"""
    m = sx == 'm'; yn, wy = (1.500, 1.030) if m else (1.420, 0.995); hem = 0.800 if m else 0.755; d = 0.155 if m else 0.165
    spec = dict(hem=hem, neck=yn, nw=0.084, fn=0.064, bn=0.016, sw=0.200, ss=0.044, ad=0.260, chest=0.288, hemw=0.298, slv=0.628, wrist=0.130, cap=0.138) if m else dict(hem=hem, neck=yn, nw=0.077, fn=0.060, bn=0.014, sw=0.178, ss=0.039, ad=0.240, chest=0.260, hip=0.278, hemw=0.292, slv=0.590, wrist=0.121, cap=0.130)
    s = Piece(sx, spec, body=CANVAS, th=0.0180, thA=0.0145, pad=0.006, wide=lambda w, x, y: 1 - (d * np.exp(-((y - wy) / 0.028) ** 4) if w != 'slv' else 0 * x), off=0.020); A = at or Atlas(s.B, scale=900); s.atlas = A; q = s.B.q; ref = A.B.q
    s.cloth_parts(dress(s, A), lining=np.array([1006, 1000]) / 1024, hem=0.030, cuff=0.030)
    c = turndown(s, 0.052, (0.088, 0.070), lambda u, v, inn: rect(KIT['furin' if inn else 'fur'], u, v), thick=0.0105, off=0.0085)
    for sg in (1, -1): P, N, W = c[sg]; tufts(s, P, N, W, 1500, 0.0085, seed=5 + sg)
    placket(s, 0.031, hem + 0.012, None, lambda x, t, i: A.uv('F', x, ref['hem'] + 0.012 + t * (ref['neck'] - ref['fn'] - ref['hem'] - 0.016)), h=0.0040, thick=0.0048)
    frontpockets(s, *((0.064, 0.176, yn - 0.196, 0.128) if m else (0.058, 0.154, yn - 0.200, 0.108)), KIT['pocket'], KIT['flap'], slope=0.004)
    for sg in (1, -1): y1 = wy - 0.052; flap(s, 'F', sg, strip((0.105 if m else 0.095, y1 - 0.118), (0.158 if m else 0.142, y1), 0.0130), tuple(v / 1024 for v in KIT['hand']), rows=3, cols=10, h=(0.0040, 0.0040), thick=0.0040, edges='lrbt', soft=True)
    patch(s, 'B', *tile(0.0, yn - 0.196, 0.300 if m else 0.262, 0.085 if m else 0.074, 7, 27), KIT['back'], stiff=1.6, lift=0.0014, thick=0.0018); insignia(s, chestY=yn - 0.160, armY=q['cap'] - 0.122); g = Girdle(s, wy, 0.0235 if m else 0.0220); duty(s, g); radio(s, 0.118 if m else 0.104, yn - 0.286); return s

COPSHIRT = dict(m=dict(hem=0.968, neck=1.498, nw=0.078, fn=0.074, bn=0.018, sw=0.206, ss=0.044, ad=0.262, chest=0.282, hemw=0.276, slv=0.270, wrist=0.172, cap=0.122, lift=-0.334), f=dict(hem=0.918, neck=1.416, nw=0.072, fn=0.076, bn=0.016, sw=0.177, ss=0.040, ad=0.234, chest=0.243, hip=0.250, hemw=0.250, slv=0.214, wrist=0.148, cap=0.114, lift=-0.352))
def copshirt(sx, at=None):
    """летняя рубашка с коротким рукавом: пояс на резинке под ремнём, погоны, шевроны, карманы, жетон"""
    m = sx == 'm'; q = COPSHIRT[sx]; hem, yn, rib = q['hem'], q['neck'], 0.046; pull = 0.165 if m else 0.130; wide = lambda w, x, y: 1 - (pull * (1 - st(hem + rib - 0.004, hem + rib + 0.012, y)) if w != 'slv' else 0 * x)
    s = Piece(sx, q, body=POPLIN, th=0.0078, thA=0.0068, wide=wide, off=0.013, extra=over_trousers, rise=(0.026, hem + rib + 0.02, hem + rib + 0.18)); A = at or Atlas(s.B, scale=930); s.atlas = A
    s.cloth_parts(dress(s, A), lining=None, hem=0.016, cuff=0.018)
    turndown(s, 0.019, (0.047, 0.044), lambda u, v, inn: rect(KIT['furin' if inn else 'fur'], u, v)); half = 0.0170; G, g, W = placket(s, half, hem + 0.003, None, lambda x, t, i: px(262 + x / half * 17, 884 + t * 130), h=0.0020, thick=0.0026, cols=5, rows=46); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[:, 2], axis=0), axis=1))]
    for a in [L[-1] - 0.040 - 0.086 * i for i in range(5)]: C, N_, w = [np.array([np.interp(a, L, Q[:, 2, j]) for j in range(Q.shape[-1])]) for Q in (G, g, W)]; s.disc(C + N_ * 0.0004, N_, (0, 1, 0), 0.0058, 0.0023, mid(KIT['metal']), w, m=12)
    frontpockets(s, *((0.066, 0.172, yn - 0.196, 0.118) if m else (0.060, 0.148, yn - 0.200, 0.100)), KIT['pocket'], KIT['flap'], lift=0.003, puff=0.0015); insignia(s, chestY=yn - 0.166, armY=q['cap'] - 0.088); h = 0.0225 if m else 0.0210; low = np.concatenate([s.X[s.B.I[k + x][0]][:, 1] for k in 'FB' for x in 'RL']); print('  низ рубашки', low.min().round(3), low.max().round(3)); s.girdle = Girdle(s, low.max() + 0.007 - h, h, extra=trousers(sx)); duty(s, s.girdle); return s  # ремень закрывает низ рубашки

# ───────── тяжёлый наряд: чёрная куртка, бронежилет с подсумками, наколенники. Шлем в hats.py ─────────
OMON = dict(panel=(8, 690, 258, 990), shell=(268, 690, 668, 770), visor=(678, 690, 868, 790), hide=(268, 780, 380, 892), pouch=(390, 780, 500, 892), pad=(510, 780, 668, 850), belt=(510, 858, 668, 892), big=(268, 900, 668, 1016), arm=(678, 800, 788, 935), plastic=(798, 800, 888, 870), buckle=(798, 880, 862, 934), name=(678, 950, 868, 1000), metal=(878, 950, 938, 1000), knee=(898, 800, 1010, 934))
class using:
    """на время меняем раскладку картинки: детали общие, а рисунок свой"""
    def __init__(s, k): s.k = k
    def __enter__(s): s.old = dict(KIT); KIT.update(s.k)
    def __exit__(s, *_): KIT.clear(); KIT.update(s.old)
def on(G, u0, u1, v0, v1, r=5, c=13, lift=0.0014):
    """кусок поверх уже нашитой панели G = (P, N, W): u слева направо, v снизу вверх, 0…1"""
    P, N, W = G; q = np.meshgrid(np.linspace(u0, u1, c) * (P.shape[1] - 1), np.linspace(v0, v1, r) * (P.shape[0] - 1)); g = lambda A: np.stack([ndimage.map_coordinates(A[..., k], [q[1], q[0]], order=1, mode='nearest') for k in range(A.shape[-1])], -1); n = unit(g(N)); return g(P) + n * lift, n, g(W)
def panel(s, w, y0, y1, wide, thick, lift, a, stiff=3.6, rows=17, cols=17):
    """плита жилета: почти плоская, края мягкие. Возвращает лицо панели"""
    v = np.linspace(0, 1, rows)[:, None]; u = np.linspace(-1, 1, cols)[None]; hw = np.interp(v, np.linspace(0, 1, len(wide)), wide); hw = ndimage.gaussian_filter1d(hw, 1.2, axis=0, mode='nearest'); X = u * hw; Y = np.broadcast_to(y0 + (y1 - y0) * v, X.shape) - 0.010 * np.abs(u) ** 6 * (v > 0.9) + 0.012 * np.abs(u) ** 8 * (v < 0.1); P, N, W = s.at(w, np.where(np.abs(X) < 1e-6, 1e-6, X), Y, soft=True); g = lambda A, q: ndimage.gaussian_filter(A, (q, q, 0), mode='nearest')
    N = unit(g(N, stiff)); Q = g(P, stiff); e = np.r_[0, -1]; Q[e] += (P[e] - Q[e]) * 0.9; Q[:, e] += (P[:, e] - Q[:, e]) * 0.9; h = ((P - Q) * N).sum(-1); h = np.maximum(0, ndimage.gaussian_filter(ndimage.maximum_filter(h, 5), 1.2)); b = np.minimum(np.minimum(np.arange(rows), np.arange(rows)[::-1])[:, None], np.minimum(np.arange(cols), np.arange(cols)[::-1])[None]); P = Q + N * (h + lift + thick - 0.55 * thick * np.exp(-b / 0.75))[..., None]; W = g(W, 1.5)
    n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); n = unit(n * np.sign((n * N).sum(-1).mean())); x = np.linspace(0, 1, cols)[None]; right = np.cross(-n[rows // 2, cols // 2], (0, 1, 0)); x = x[:, ::-1] if (P[rows // 2, -1] - P[rows // 2, 0]) @ right < 0 else x; s.sheet(P, n, rect(a, x, v), W, thick=thick * 0.62 + lift + 0.008, edges='lrbt', k=1); return (P, n, W) if x[0, 0] == 0 else (P[:, ::-1], n[:, ::-1], W[:, ::-1])

def omon(sx='m', at=None):
    hem, yn, wy = 0.905, 1.500, 1.022; s = Piece(sx, dict(hem=hem, neck=yn, nw=0.083, fn=0.064, bn=0.018, sw=0.203, ss=0.044, ad=0.258, chest=0.286, hemw=0.292, slv=0.632, wrist=0.121, cap=0.138), body=CANVAS, th=0.0150, thA=0.0128, pad=0.004, wide=lambda w, x, y: 1 - (0.150 * np.exp(-((y - wy) / 0.028) ** 4) if w != 'slv' else 0 * x), off=0.017); A = at or Atlas(s.B, scale=900); s.atlas = A; up = np.array([0, 1.0, 0])
    with using(OMON):
        s.cloth_parts(dress(s, A), lining=np.array([1006, 1000]) / 1024, hem=0.026, cuff=0.026); st_ = stand(s, lambda l: 0.052 + 0 * l, lambda l, t: rect((900, 700, 1010, 770), l, t), lambda l, t: rect((900, 700, 1010, 770), l, t), rows=6, thick=0.0050, lean=0.10, gap=0.012, k=5)
        placket(s, 0.020, hem + 0.008, st_, lambda x, t, i: rect((900, 700, 1010, 770), x / 0.020, t), h=0.0028, thick=0.0034)
        # жилет: плиты, боковины, наплечники
        F = panel(s, 'F', 1.062, 1.400, (0.146, 0.150, 0.150, 0.140, 0.112), 0.021, 0.004, KIT['panel']); B = panel(s, 'B', 1.070, 1.415, (0.146, 0.150, 0.150, 0.144, 0.118), 0.021, 0.004, KIT['panel'])
        Girdle(s, 1.150, 0.062, lay=0.0060).sew(s, KIT['pad'], thick=0.0070, reps=3); Y = lambda w, x: s.B.q['neck'] - s.B.q['ss'] * (x - s.B.q['nw']) / (s.B.q['sw'] - s.B.q['nw'])
        for sg in (1, -1):
            R = []
            for x in np.linspace(0.066, 0.122, 6): x1 = max(x, s.B.q['nw'] + 0.003); top = Y('F', x1) - 0.002; R.append(lay(s, sg, [('F', x + (x1 - x) * t, 1.350 + (top - 1.350) * t) for t in np.linspace(0, 1, 9)] + [('B', x1 + (x - x1) * t, top + (1.365 - top) * t) for t in np.linspace(0, 1, 8)[1:]]))
            P, N, W = (np.stack([q[k] for q in R]) for k in range(3)); g = lambda Z, a, b: ndimage.gaussian_filter(Z, (a, b, 0), mode='nearest'); N = unit(g(N, 1.5, 1.6)); Q = g(P, 1.2, 1.6); h = np.maximum(0, ((P - Q) * N).sum(-1)).max(0); f = np.minimum(np.arange(16), np.arange(16)[::-1]); P = Q + N * (h + 0.012 + 0.010 * np.exp(-f / 1.2))[..., None]; n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); n = unit(n * np.sign((n * N).sum(-1).mean())); s.sheet(P, n, rect(KIT['pad'], np.linspace(0, 1, 16)[None], np.linspace(0, 1, 6)[:, None]), W, thick=0.0110, edges='lrbt', k=1)
        # надписи и шевроны
        for G, u, v, a in ((F, (0.20, 0.80), (0.800, 0.905), 'name'), (B, (0.10, 0.90), (0.640, 0.900), 'big')): P, N, W = on(G, *u, *v, r=7, c=17, lift=0.0034); s.sheet(P, N, rect(KIT[a], np.linspace(0, 1, 17)[None], np.linspace(0, 1, 7)[:, None]), W, thick=0.0038, edges='lrbt', k=1)
        for x in 'LR': patch(s, 'S', *tile(0.004, s.B.q['cap'] - 0.128, 0.074, 0.090, 9, 8), KIT['arm'], side=x, stiff=2.2, lift=0.0014, thick=0.0018)
        # подсумки в ряд, рация, аптечка сбоку
        def place(G, u, v): P, N, W = on(G, u, u, v, v, 1, 1, -0.002); return P[0, 0], unit(N[0, 0]), W[0, 0]
        for u in (0.17, 0.39, 0.61): p, n, w = place(F, u, 0.27); slab(s, p, n, up, rounded(0.0315, 0.062, 0.007), 0.033, KIT['pouch'], w, bevel=0.007, hollow=0.012); slab(s, p + up * 0.036, n, up, rounded(0.0325, 0.027, 0.007), 0.037, KIT['pouch'], w, bevel=0.006, hollow=0.006); slab(s, p - up * 0.004 + n * 0.034, n, up, rounded(0.0085, 0.017, 0.003), 0.0040, KIT['pad'], w, bevel=0.0012)
        p, n, w = place(F, 0.86, 0.25); slab(s, p, n, up, rounded(0.036, 0.050, 0.010), 0.042, KIT['pouch'], w, bevel=0.010, hollow=0.012); slab(s, p + up * 0.024, n, up, rounded(0.037, 0.029, 0.010), 0.045, KIT['pouch'], w, bevel=0.008, hollow=0.010)
        p, n, w = place(F, 0.86, 0.62); slab(s, p, n, up, rounded(0.027, 0.047, 0.006), 0.029, KIT['plastic'], w, bevel=0.005, hollow=0.010); a = p + n * 0.016 + up * 0.046 + np.cross(up, n) * 0.012; tube(s, a, a + up * 0.012, 0.0085, KIT['plastic'], w, m=9); tube(s, a + up * 0.010, a + up * 0.120, 0.0052, KIT['plastic'], w, m=8, r2=0.0040)
        p, n, w = place(F, 0.16, 0.60); slab(s, p, n, up, rounded(0.030, 0.026, 0.006), 0.020, KIT['pouch'], w, bevel=0.006, hollow=0.010)
        p, n, w = place(B, 0.5, 0.30); slab(s, p, n, up, rounded(0.088, 0.066, 0.014), 0.044, KIT['pouch'], w, bevel=0.012, hollow=0.010); slab(s, p + up * 0.040, n, up, rounded(0.089, 0.030, 0.012), 0.048, KIT['pouch'], w, bevel=0.009, hollow=0.008)
        g = Girdle(s, wy, 0.0240); duty(s, g)
        # наколенники
        from reshape import Bin
        b = Bin(f'{HERE}/../../assets/people'); c = b.get('m_cargo'); wt = b.weights(c)[:, :27]; T = s.b.skin(c['p'], wt)
        for sg in (1, -1):
            m = (T[:, 0] * sg > 0) & (np.abs(T[:, 1] - 0.505) < 0.045); x = (T[m, 0].min() + T[m, 0].max()) / 2 - sg * 0.004; m &= np.abs(T[:, 0] - x) < 0.03; C = np.array([x, 0.505, T[m, 2].min() + 0.010]); w = 0.5 * np.eye(27)[BI['leg' + ('R' if sg > 0 else 'L')]] + 0.5 * np.eye(27)[BI['shin' + ('R' if sg > 0 else 'L')]]; o = [(np.sin(t) * 0.062 * (1 - 0.10 * (np.cos(t) < 0)), np.cos(t) * 0.090) for t in np.linspace(0, 2 * np.pi, 21)[:-1]]; o = [(np.sign(x) * abs(x / 0.062) ** 0.75 * 0.062, np.sign(y) * abs(y / 0.09) ** 0.80 * 0.09) for x, y in o]
            slab(s, C, (0, 0.02, -1), up, o, 0.022, KIT['knee'], w, bevel=0.012, hollow=0.045); slab(s, C + (0, 0.006, -0.018), (0, 0.02, -1), up, np.array(o) * (0.70, 0.62), 0.014, KIT['plastic'], w, bevel=0.008, hollow=0.004)
    return s
