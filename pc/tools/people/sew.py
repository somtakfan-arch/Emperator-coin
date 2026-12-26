# Пошив: выкройка в метрах → примерка расчётом ткани на стоящем человеке (cloth.py) → сетка для игры.
# Складки настоящие: ткань висит под своим весом, у проймы и локтя мнётся сама. Все вещи этого файла описаны в wear.py, рисунок ткани в wovetex.py.
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cloth import Field, Cloth
from scipy.spatial import cKDTree
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'fingL', 'tipL', 'fingR', 'tipR', 'clavL', 'clavR', 'toeL', 'toeR', 'thumbL', 'thumbR']; BI = {n: i for i, n in enumerate(NAMES)}
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def vnormals(P, F):
    N = np.zeros_like(P); n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(N, F[:, i], n) for i in range(3)]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def dense(P, N, F, step=0.005):
    """частые точки на поверхности с нормалями"""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; L = np.maximum.reduce([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)]); K = np.clip(np.ceil(L / step).astype(int), 1, 6); X, M = [P], [N]
    for k in np.unique(K[K > 1]):
        m = K == k; f = F[m]
        for i in range(k + 1):
            for j in range(k + 1 - i):
                u, v = i / k, j / k; w = 1 - u - v
                if max(u, v, w) < 0.999: X.append(P[f[:, 0]] * w + P[f[:, 1]] * u + P[f[:, 2]] * v); M.append(N[f[:, 0]] * w + N[f[:, 1]] * u + N[f[:, 2]] * v)
    X, M = np.concatenate(X), np.concatenate(M); return X, M / (np.linalg.norm(M, axis=1, keepdims=True) + 1e-9)

class Body:
    """человек, на котором примеряем: p в позе лепки, q стоит, руки опущены"""
    def __init__(s, sx):
        Z = np.load(f'{HERE}/body.npz'); s.sx = sx; s.p = Z[f'{sx}_p'] / 16000.0; s.F = Z[f'{sx}_ix'].astype(int); s.W = np.zeros((len(s.p), 27)); [np.add.at(s.W, (np.arange(len(s.p)), Z[f'{sx}_i'][:, j]), Z[f'{sx}_w'][:, j] / 255) for j in range(6)]; s.W /= s.W.sum(1, keepdims=True)
        s.G = np.array(json.load(open(f'{HERE}/stand.json'))[sx]).reshape(27, 3, 4); s.q = s.skin(s.p, s.W); s.N = vnormals(s.q, s.F); a = s.W[:, [BI[k + x] for k in ('arm', 'fore', 'hand', 'fing', 'tip', 'thumb') for x in 'LR']].sum(1); s.arm = a; h = s.W[:, [BI[k + x] for k in ('hand', 'fing', 'tip', 'thumb') for x in 'LR']].sum(1)
        M = json.load(open(f'{HERE}/../../assets/people/people.json'))['skel'][sx]['M']; s.S = {k: s.skin((-np.array(m[:9]).reshape(3, 3) @ np.array(m[9:]))[None], np.eye(27)[[i]])[0] for i, (k, m) in enumerate(zip(NAMES, M))}  # суставы стоящего
        near = np.minimum(np.linalg.norm(s.q - s.S['armL'], axis=1), np.linalg.norm(s.q - s.S['armR'], axis=1)) < 0.075
        s.sel = {'torso': (a < 0.5) | (near & (s.q[:, 1] > s.S['armL'][1] - 0.02)), 'arms': a > 0.25, 'hands': h > 0.3, 'limb': (a > 0.25) & (h < 0.5), 'all': a > -1}; s.fl = {}
    def skin(s, P, W): A = np.einsum('nb,bij->nij', W, s.G); return np.einsum('nij,nj->ni', A[:, :, :3], P) + A[:, :, 3]
    def unskin(s, X, W, N=None):
        A = np.einsum('nb,bij->nij', W, s.G); I = np.linalg.inv(A[:, :, :3]); P = np.einsum('nij,nj->ni', I, X - A[:, :, 3])
        if N is None: return P
        M = np.einsum('nij,nj->ni', I, N); return P, M / (np.linalg.norm(M, axis=1, keepdims=True) + 1e-9)
    def field(s, k, h=0.006, reach=0.05):
        if k not in s.fl: m = s.sel[k]; F = s.F[m[s.F].all(1)]; i = np.unique(F); at = np.full(len(s.q), -1); at[i] = np.arange(len(i)); s.fl[k] = Field([dense(s.q[i], s.N[i], at[F])], h, reach)
        return s.fl[k]
    def mixed(s, base, fn):
        """поле из других полей на решётке base: fn получает точки"""
        f = s.field(base); g = Field.__new__(Field); g.h, g.lo = f.h, f.lo; g.D = fn(np.stack(np.meshgrid(*[np.arange(n) for n in f.D.shape], indexing='ij'), -1).reshape(-1, 3) * f.h + f.lo).reshape(f.D.shape).astype(np.float32); return g
    def around(s, k, y, d, zc=-0.026, n=360, hi=0.34):
        """радиус вокруг оси тела на высотах y, где до тела ровно d: [высоты, n]"""
        f = s.field(k); a = np.arange(n) / n * 2 * np.pi; r = np.arange(0.03, hi, 0.003); Y, A, R = np.meshgrid(y, a, r, indexing='ij'); D = f.at(np.stack([np.sin(A) * R, Y, zc - np.cos(A) * R], -1).reshape(-1, 3)).reshape(Y.shape); on = D < d; i = len(r) - 1 - np.argmax(on[..., ::-1], -1); ok = on.any(-1); j = np.minimum(i + 1, len(r) - 1); a0, a1 = np.take_along_axis(D, i[..., None], -1)[..., 0], np.take_along_axis(D, j[..., None], -1)[..., 0]; return np.where(ok, r[i] + 0.003 * np.clip((d - a0) / np.maximum(a1 - a0, 1e-6), 0, 1), 0)

# ───────── выкройка ─────────
def poly(P, n, w=None):
    """n точек по ломаной через равные длины. w: доли длины"""
    P = np.asarray(P, float); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = (np.linspace(0, 1, n) if w is None else np.asarray(w)) * l[-1]; return np.stack([np.interp(u, l, P[:, k]) for k in range(P.shape[1])], 1)
def curve(P, k=40):
    """гладкая кривая через опорные точки (Катмулл — Ром по длине)"""
    P = np.asarray(P, float); Q = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; t0, t1, t2, t3 = np.cumsum(np.r_[0, [max(1e-6, np.linalg.norm(v)) ** 0.5 for v in (b - a, c - b, d - c)]]); t = np.linspace(t1, t2, k, endpoint=i == len(Q) - 3)[:, None]; A1, A2, A3 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b, (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c, (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d; B1, B2 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2, (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    return np.concatenate(out)
def coons(B, R, T, L, it=60):
    """сетка внутри четырёх краёв: низ B, право R (снизу вверх), верх T, лево L"""
    nr, nc = len(R), len(B); u, v = np.linspace(0, 1, nc)[None, :, None], np.linspace(0, 1, nr)[:, None, None]; G = (1 - v) * B[None] + v * T[None] + (1 - u) * L[:, None] + u * R[:, None] - ((1 - u) * (1 - v) * B[0] + u * (1 - v) * B[-1] + (1 - u) * v * T[0] + u * v * T[-1])
    for _ in range(it): G[1:-1, 1:-1] = G[1:-1, 1:-1] * 0.5 + 0.125 * (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:])
    return G

FLIP = ('FR', 'BL', 'SL')  # у каких кусков порядок обхода обратный, чтобы лицо смотрело наружу
class Block:
    """основа вещи: полочки, спинка, рукава. Размеры в метрах, высоты от земли; половины зеркальны, x от середины"""
    D = dict(hem=0.58, neck=1.505, nw=0.080, fn=0.085, bn=0.020, sw=0.212, ss=0.045, ad=0.255, chest=0.285, waist=None, hip=None, hemw=0.32, inset=(0.022, 0.012), front=0.012, slv=0.625, bicep=None, wrist=0.150, cap=0.135, ease=1.03, step=0.0085, side=0.004, lift=0.0, vee=None, corner=0.0)
    def __init__(s, body, **k):
        s.b = body; q = s.q = {**s.D, **k}; h = q['step']; y1, yn = q['hem'], q['neck']; ya = yn - q['ad']; ys = yn - q['ss']; s.ya, s.ys = ya, ys; s.ns = max(4, round((ya - y1) / h)); s.nsh = round(np.hypot(q['sw'] - q['nw'], q['ss']) / h); s.pan = {}
        def side(): pts = [(q['hemw'], y1)] + [(q[k], y) for k, y in (('hip', 0.93), ('waist', 1.10)) if q[k] and y1 + 0.03 < y] + [(q['chest'], ya)]; return curve(pts) if len(pts) > 2 else np.array(pts)
        def hole(i): sw = q['sw']; return curve([(q['chest'], ya), (q['chest'] - 0.030, ya + 0.010), (sw - i + 0.012, ya + 0.052), (sw - i, ya + 0.105), (sw - i * 0.45, ya + (ys - ya) * 0.72), (sw, ys)])
        s.na = round((np.linalg.norm(np.diff(hole(q['inset'][0]), axis=0), axis=1).sum() + np.linalg.norm(np.diff(hole(q['inset'][1]), axis=0), axis=1).sum()) / 2 / h)
        for w, i, nd in (('front', q['inset'][0], q['fn']), ('back', q['inset'][1], q['bn'])):
            R = np.r_[poly(side(), s.ns + 1), poly(hole(i), s.na + 1)[1:]]; sh = np.array([(q['nw'], yn), (q['sw'], ys)])
            if w == 'front' and q['vee']:  # вырез по линии перегиба лацкана: от верхней пуговицы к шее
                line = curve([(0, q['vee']), (0.012, q['vee'] + 0.05), (q['nw'] * 0.62, yn - (yn - q['vee']) * 0.36), (q['nw'], yn)]); l = poly(line, 101); c = int(100 * q['corner']); nk = l[c:]; low = np.r_[[(0, y1)], l[:c + 1]]
            else: nk = curve([(0, yn - nd), (q['nw'] * 0.55, yn - nd * (0.86 if w == 'front' else 0.90)), (q['nw'] * 0.94, yn - nd * (0.42 if w == 'front' else 0.5)), (q['nw'], yn)]); low = np.array([(0, y1), (0, yn - nd)])
            nn = max(6, round(np.linalg.norm(np.diff(nk, axis=0), axis=1).sum() / h)); T = np.r_[poly(nk, nn + 1), poly(sh, s.nsh + 1)[1:]]; l0 = np.linalg.norm(np.diff(low, axis=0), axis=1).sum(); k0 = (ya - y1 + q['side']) / l0; L = poly(low, 0, np.r_[np.linspace(0, k0, s.ns + 1), np.linspace(k0, 1, s.na + 1)[1:]]); B = poly([(0, y1), (q['hemw'], y1)], nn + s.nsh + 1); s.pan[w] = coons(B, R, T, L); setattr(s, 'n' + w[0], nn)
        s.hole = np.linalg.norm(np.diff(s.pan['front'][s.ns:, -1], axis=0), axis=1), np.linalg.norm(np.diff(s.pan['back'][s.ns:, -1], axis=0), axis=1); s.sleeve()
    def sleeve(s):
        """рукав: окат по длине проймы с посадкой, ширина подбирается сама"""
        q = s.q; l = np.r_[0, np.cumsum(np.r_[s.hole[0], s.hole[1][::-1]])]; need = l[-1] * q['ease']; f = lambda b: curve([(-b, 0), (-b * 0.80, q['cap'] * 0.10), (-b * 0.52, q['cap'] * 0.44), (-b * 0.25, q['cap'] * 0.86), (0, q['cap']), (b * 0.27, q['cap'] * 0.88), (b * 0.55, q['cap'] * 0.50), (b * 0.82, q['cap'] * 0.12), (b, 0)]); lo, hi = 0.10, 0.36
        for _ in range(40): m = (lo + hi) / 2; lo, hi = (m, hi) if np.linalg.norm(np.diff(f(m), axis=0), axis=1).sum() < need else (lo, m)
        s.bic = m; C = poly(f(m), 0, l / l[-1]); s.nl = round((q['slv'] - q['cap'] * 0.4) / q['step']); t = np.linspace(0, 1, s.nl + 1)[:, None]; low = q['cap'] - q['slv']; el = 0.45; w = np.interp(t, [0, el, 1], [1, (0.52 + 0.48 * q['wrist'] / m), q['wrist'] / m]); s.pan['slv'] = np.stack([C[None, :, 0] * w, C[None, :, 1] * (1 - t) + low * t], -1); print(f'  пройма {l[-1]:.3f} рукав вверху {2 * m:.3f} рядов {s.nl} столбцов {len(l) - 1}')

    # ── надеваем: где каждая точка выкройки стоит до расчёта ──
    def wear(s, off=0.016, tor='torso'):
        b, q = s.b, s.q; zc = s.zc = -0.026; Y = s.Y = np.arange(q['hem'] - 0.06, q['neck'] + 0.05, 0.006); G = b.around(tor, Y, off); top = np.argmin(np.abs(Y - (s.ya + 0.06)))
        for k in range(top - 1, -1, -1): G[k] = np.maximum(G[k], G[k + 1] - 0.25 * 0.006)
        s.R = ndimage.gaussian_filter(G, (1.5, 6), mode=('nearest', 'wrap')); A = np.arange(361) / 360 * 2 * np.pi; X = np.sin(A) * np.c_[s.R, s.R[:, :1]]; Z = zc - np.cos(A) * np.c_[s.R, s.R[:, :1]]; s.arc = np.c_[np.zeros(len(Y)), np.cumsum(np.hypot(np.diff(X, axis=1), np.diff(Z, axis=1)), 1)]; zs = b.S['armR'][2]; ym, hh = (s.ya + s.ys) / 2, (s.ys - s.ya) / 2; g = 0.072 * np.sqrt(np.clip(1 - ((Y - ym) / hh) ** 2, 0, 1)); s.side = {}
        for w, sg in (('front', -1), ('back', 1)):
            m = (A > 0.35 * np.pi) & (A < 0.75 * np.pi); a = np.array([np.interp((zs + sg * gg) if sg < 0 else (zs + sg * gg), z[m], A[m]) for gg, z in zip(g, Z)]); out = np.abs(Y - ym) > hh; a[out] = np.pi * 0.52; s.side[w] = a
        xs = np.arange(0.05, 0.26, 0.005); f = b.field(tor); yy = np.arange(q['neck'] - 0.20, q['neck'] + 0.06, 0.002); D = np.min([f.at(np.stack([np.repeat(xs, len(yy)), np.tile(yy, len(xs)), np.full(len(xs) * len(yy), zs + dz)], 1)).reshape(len(xs), -1) for dz in (-0.02, 0, 0.02)], 0); top = np.array([yy[np.nonzero(r < off)[0].max()] if (r < off).any() else np.nan for r in D]); ok = ~np.isnan(top); top = ndimage.gaussian_filter1d(np.interp(xs, xs[ok], top[ok]), 1.5); s.line = xs, top; slope = q['ss'] / (q['sw'] - q['nw']); xx = np.linspace(q['nw'], q['sw'], 60); s.up = xx, np.interp(xx, xs, top) - (q['neck'] - (xx - q['nw']) * slope)
        P = {}
        for w in ('front', 'back'):
            g = s.pan[w]; x, y = g[..., 0], g[..., 1]; seam = q['neck'] - np.clip(x - q['nw'], 0, None) * slope; y3 = y + np.interp(x, *s.up) * np.clip((y - s.ya) / np.maximum(seam - s.ya, 0.05), 0, 1.2); o = g[:, -1]; T = g[-1]; k = T[:, 0] >= q['nw'] - 1e-6; ey = np.r_[o[:, 1], T[k][::-1][1:, 1]]; ex = np.r_[o[:, 0], T[k][::-1][1:, 0]]; Xo = np.interp(y, ey, ex); f = np.clip(x / Xo, 0, 1); i = np.clip((y3 - Y[0]) / 0.006, 0, len(Y) - 1.001); i0 = i.astype(int); t = i - i0; ang = lambda r, ii: 0
            aa = np.zeros_like(f)
            for r in range(f.shape[0]):
                for c in range(f.shape[1]):
                    j = i0[r, c]; e = s.side[w][j] * (1 - t[r, c]) + s.side[w][j + 1] * t[r, c]; L = s.arc[j]; le = np.interp(e, A, L); aa[r, c] = np.interp(le * f[r, c], L, A) if w == 'front' else np.interp(L[180] - (L[180] - le) * f[r, c], L, A)
            rr = ndimage.map_coordinates(np.c_[s.R, s.R[:, :1]], [i, aa / (2 * np.pi) * 360], order=1, mode='nearest'); P[w] = np.stack([np.sin(aa) * rr, y3, zc - np.cos(aa) * rr], -1)
        P['front'][-1, s.nf:] = P['back'][-1, s.nb:] = (P['front'][-1, s.nf:] + P['back'][-1, s.nb:]) / 2; xs3 = s.pan['front'][-1, s.nf:, 0]; ys3 = np.interp(xs3, *s.line); P['front'][-1, s.nf:] = P['back'][-1, s.nb:] = np.stack([xs3, ys3, np.full(len(xs3), zs + 0.004)], 1); P['front'][:s.ns + 1, -1] = P['back'][:s.ns + 1, -1] = (P['front'][:s.ns + 1, -1] + P['back'][:s.ns + 1, -1]) / 2; s.P = P; s.arms = {x: s.armtube(x, off) for x in 'LR'}; return s
    def armtube(s, x, off):
        """рукав вокруг опущенной руки: от проймы к манжете"""
        b, q = s.b, s.q; sg = -1 if x == 'L' else 1; A, E, H = (b.S[k + x] for k in ('arm', 'fore', 'hand')); l1, l2 = np.linalg.norm(E - A), np.linalg.norm(H - E); f = b.field('arms'); hole = np.concatenate([s.P['front'][s.ns:, -1], s.P['back'][s.ns + 1:-1, -1][::-1]]) * [sg, 1, 1]; C = s.pan['slv']; nc = C.shape[1] - 1; ph = (C[0, :-1, 0] / s.bic + 1) * np.pi
        Zz = np.linspace(-0.04, l1 + l2 + 0.05, 90); d1, d2 = (E - A) / l1, (H - E) / l2; t = st(l1 - 0.05, l1 + 0.05, Zz)[:, None]; ax = np.where(Zz[:, None] < l1, A + d1 * Zz[:, None], E + d2 * (Zz[:, None] - l1)); ax = ndimage.gaussian_filter1d(ax, 3, axis=0); D = np.gradient(ax, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True); e1 = np.array([-sg, 0.0, 0.0]) - D * (D @ np.array([-sg, 0.0, 0.0]))[:, None]; e1 /= np.linalg.norm(e1, axis=1, keepdims=True); e2 = np.cross(D, e1) * sg; e2 *= np.sign(-e2[5, 2]); K = 48; phi = np.arange(K) / K * 2 * np.pi; r = np.arange(0.02, 0.10, 0.002); V = e1[:, None] * np.cos(phi)[None, :, None] + e2[:, None] * np.sin(phi)[None, :, None]; Q = ax[:, None, None] + V[:, :, None] * r[None, None, :, None]; on = f.at(Q.reshape(-1, 3)).reshape(Q.shape[:3]) < off; R = np.where(on.any(-1), r[np.where(on.any(-1), len(r) - 1 - np.argmax(on[..., ::-1], -1), 0)], 0.05); R = ndimage.gaussian_filter(np.clip(R, 0.03, 0.085), (3, 3), mode=('nearest', 'wrap'))
        z0 = ((hole - A) @ d1); z1 = l1 + l2 - 0.004 + q['lift']; T = np.linspace(0, 1, C.shape[0])[:, None]; z = z0[None] * (1 - T) + z1 * T; i = np.clip((z - Zz[0]) / (Zz[1] - Zz[0]), 0, 88.999); at = lambda M: np.stack([ndimage.map_coordinates(M[:, k], [i], order=1) for k in range(3)], -1); rr = ndimage.map_coordinates(np.c_[R, R[:, :1]], [i, np.broadcast_to(ph / (2 * np.pi) * K, z.shape)], order=1, mode='nearest'); P = at(ax) + (at(e1) * np.cos(ph)[None, :, None] + at(e2) * np.sin(ph)[None, :, None]) * rr[..., None]; k = st(0.0, 0.17, T)[..., None]; return hole[None] * (1 - k) + P * k

    # ── сшиваем в одну сетку ──
    def cloth(s, body=dict(), slv=dict(), th=0.012, thA=0.011, join=True, pad=0.0, hold=0.3, wide=None):
        """join: полочки спереди сшиты (застёгнуто). pad: подплечник"""
        c = s.c = Cloth(); q = s.q; ns, na = s.ns, s.na; s.I = {}; X, n = [], 0
        def new(P): nonlocal n; I = np.arange(np.prod(P.shape[:-1])).reshape(P.shape[:-1]) + n; X.append(P.reshape(-1, 3)); n += I.size; return I
        used = []
        for x, sg in (('R', 1), ('L', -1)):
            m = np.array([sg, 1, 1.0]); F = new(s.P['front'] * m); B = new(s.P['back'] * m); B[:ns + 1, -1] = F[:ns + 1, -1]; B[-1, s.nb:] = F[-1, s.nf:]; s.I['F' + x], s.I['B' + x] = F, B
            if x == 'L':
                B[:, 0] = s.I['BR'][:, 0]
                if join: k = np.abs(s.pan['front'][:, 0, 0]) < 1e-6; F[k, 0] = s.I['FR'][k, 0]
            S = new(s.arms[x]); S = np.c_[S, S[:, :1]]; S[0] = np.r_[F[ns:, -1], B[ns:-1, -1][::-1]]; S[:, -1] = S[:, 0]; s.I['S' + x] = S
        c.X = [np.concatenate(X)]; c.n = n; mass = np.zeros(n); fid = np.full((n, 2), -1); H = np.zeros((n, 2))
        for k, I in s.I.items(): mass[I] = 1
        for x in 'RL': fid[s.I['S' + x]] = (1, 4); H[s.I['S' + x]] = (thA, 0.006)
        for x in 'RL':
            for k in 'FB': fid[s.I[k + x]] = (0, 3); y = s.pan['front' if k == 'F' else 'back'][..., 1]; xx = s.pan['front' if k == 'F' else 'back'][..., 0]; H[s.I[k + x], 0] = th + pad * st(0.10, 0.19, xx) * st(s.ys - 0.09, s.ys - 0.02, y); H[s.I[k + x], 1] = -0.05 * st(s.ya - 0.11, s.ya - 0.05, y)
        for x in 'RL':
            I = s.I['S' + x]; ph = (s.pan['slv'][0, :, 0] / s.bic + 1) * np.pi; inner = np.clip(np.cos(ph), 0, 1) ** 0.7; T = np.linspace(0, 1, I.shape[0])[:, None]; k = inner[None] * (0.55 + 0.45 * st(0.55, 0.12, T)); H[I, 0] = thA * (1 - 0.75 * k); H[I, 1] = -0.03 * st(0.34, 0.20, T)
            for w in 'FB': I = s.I[w + x]; g = s.pan['front' if w == 'F' else 'back']; k = st(0.09, 0.0, np.hypot(g[..., 0] - q['chest'], np.minimum(0, g[..., 1] - s.ya))) * (g[..., 0] > q['chest'] - 0.09); H[I, 0] = np.minimum(H[I, 0], th * (1 - 0.7 * k))
        c.M, c.F, c.H = [mass], [fid], [H]; R3 = lambda g, sg=1: np.dstack([g[..., 0] * sg, g[..., 1], g[..., 0] * 0])
        gum = lambda w: {} if wide is None else {'wide': wide(w, s.pan[w][..., 0], s.pan[w][..., 1])}  # где собрано резинкой или поясом
        for x in 'RL': c.net(s.I['F' + x], R3(s.pan['front']), **body, **gum('front')); c.net(s.I['B' + x], R3(s.pan['back']), **body, **gum('back')); c.net(s.I['S' + x], R3(s.pan['slv']), **{**body, **slv}, **gum('slv'))
        # перегиб через швы: бока, плечи, середины, пройма
        bend = body.get('bend', 6e-6)
        for x in 'RL':
            F, B, S = s.I['F' + x], s.I['B' + x], s.I['S' + x]; c.over(F[:ns + 1, -2], F[:ns + 1, -1], B[:ns + 1, -2], s.pan['front'][:ns + 1, -2:], s.pan['back'][:ns + 1, -2:], bend); g, h = s.pan['front'], s.pan['back']; c.link(F[-2, s.nf:], B[-2, s.nb:], np.linalg.norm(g[-1, s.nf:] - g[-2, s.nf:], axis=1) + np.linalg.norm(h[-1, s.nb:] - h[-2, s.nb:], axis=1), bend); w = s.pan['slv']; c.link(S[:, 1], S[:, -2], np.linalg.norm(w[:, 1] - w[:, 0], axis=1) + np.linalg.norm(w[:, -1] - w[:, -2], axis=1), bend)
        F, B = s.I['FR'], s.I['BR']; c.link(s.I['BR'][:, 1], s.I['BL'][:, 1], 2 * s.pan['back'][:, 1, 0], bend)
        if join: k = np.abs(s.pan['front'][:, 0, 0]) < 1e-6; c.link(s.I['FR'][k, 1], s.I['FL'][k, 1], 2 * s.pan['front'][k, 1, 0], bend)
        if hold:  # горловина держится у шеи: её держит ворот
            for x in 'RL': c.pin(s.I['F' + x][-1, :s.nf + 1], c.X[0][s.I['F' + x][-1, :s.nf + 1]], hold); c.pin(s.I['B' + x][-1, :s.nb + 1], c.X[0][s.I['B' + x][-1, :s.nb + 1]], hold)
        f = {k: s.b.field(k).at for k in ('torso', 'arms', 'hands', 'limb')}
        # рука прижимает полу к бедру, рукав ложится поверх полы. Где места между ними нет, ткань просто прилегает: иначе её выворачивало бы
        s.fields = [s.b.field('torso'), s.b.field('arms'), s.b.field('hands'), s.b.mixed('arms', lambda P: np.maximum(np.minimum(f['limb'](P) - thA - 0.0045, f['hands'](P) - 0.006), th + 0.002 - f['torso'](P))), s.b.mixed('arms', lambda P: np.maximum(f['torso'](P) - th - 0.0045, thA * 0.60 + 0.002 - f['arms'](P)))]; return c
    def tris(s):
        """треугольники всей вещи: лицом наружу, лесенка меняет наклон"""
        out = {}
        for k, I in s.I.items():
            a, b, c, d = I[:-1, :-1].ravel(), I[:-1, 1:].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(); i, j = np.meshgrid(np.arange(I.shape[0] - 1), np.arange(I.shape[1] - 1), indexing='ij'); e = ((i + j) % 2 == 0).ravel()[:, None]; F = np.concatenate([np.where(e, np.stack([a, b, d], 1), np.stack([a, b, c], 1)), np.where(e, np.stack([a, d, c], 1), np.stack([b, d, c], 1))]); out[k] = F[:, ::-1] if k in FLIP else F
        return out
