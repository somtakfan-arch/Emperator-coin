# Зимняя ушанка полиции: суконный колпак, меховой налобник с кокардой, поднятые уши. Сидит на черепе первого лица, на остальные её пересаживает people.js.
import numpy as np, json
from uniform import *

class Loose(Piece):
    """вещь без кроя: только добавленные детали, поза лепки"""
    def __init__(s, sx='m'):
        s.b = type('B', (), {})(); b = Body(sx); s.b.p, s.b.F, s.b.unskin = b.p, b.F, lambda P, W, N=None: (P, N); s.sx = sx; s.out = []; s.head = np.eye(27)[json.load(open(f'{HERE}/../../assets/people/people.json'))['bones'].index('head')]
        h = json.load(open(f'{HERE}/../../assets/people/people.json'))['parts'][f'{sx}_head0']; s.o = np.array(h['o']); s.sk = np.array(h['skull'], float).reshape(17, 32) / 10000
    def rad(s, t, a):
        """радиус черепа: t — угол от макушки, a — по кругу, 0 спереди"""
        u = np.clip(np.asarray(t) / 2.4 * 16, 0, 15.999); v = ((np.asarray(a) / (2 * np.pi) + 0.5) * 32) % 32; i, j = np.floor(u).astype(int), np.floor(v).astype(int) % 32; f, h = u - i, v - np.floor(v); q = (j + 1) % 32; return (s.sk[i, j] * (1 - h) + s.sk[i, q] * h) * (1 - f) + (s.sk[i + 1, j] * (1 - h) + s.sk[i + 1, q] * h) * f
    def wide(s, y, a):
        """на какой ширине от оси проходит череп на высоте y"""
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); T = np.linspace(0.02, 2.38, 220); R = s.rad(T[:, None], a.ravel()[None]); H = s.o[1] + R * np.cos(T)[:, None]; i = np.abs(H - y.ravel()[None]).argmin(0); return (R[i, np.arange(a.size)] * np.sin(T[i])).reshape(a.shape)
    def at_(s, r, y, a): return np.stack([s.o[0] + r * np.sin(a), y, s.o[2] - r * np.cos(a)], -1)

def ushanka(sx='m', at=None):
    s = Loose(sx); H = lambda P: np.tile(s.head, (*P.shape[:-1], 1)); bump = lambda a, c, w: np.exp(-((np.abs(a) - c) / w) ** 2); wrap = lambda q, k: ndimage.gaussian_filter1d(q, k, mode='wrap')
    A = np.linspace(-np.pi, np.pi, 97); c = 0.78  # c — где налобник встречается с ухом
    fr = st(c + 0.05, c - 0.05, np.abs(A)); low = np.interp(np.abs(A), [0, 0.5, 0.80, 1.25, 1.65, 2.3, np.pi], [1.671, 1.669, 1.656, 1.632, 1.622, 1.596, 1.588]); low = np.r_[low[:-1], low[0]]; low = ndimage.gaussian_filter1d(low, 2, mode='nearest')
    top = np.interp(np.abs(A), [0, 0.45, 0.72, 0.84, 1.2, 1.7, 2.4, np.pi], [1.747, 1.744, 1.728, 1.730, 1.748, 1.752, 1.742, 1.736]); top = ndimage.gaussian_filter1d(top, 1.2, mode='nearest'); gap = 1 - 0.55 * bump(A, c, 0.045)
    th = (0.021 * fr + 0.029 * (1 - fr)) * gap; h = (top - low) * (1 - 0.10 * bump(A, c, 0.05)); base = np.maximum(s.wide(low + 0.004, A), s.wide(low + h * 0.5, A)); base = ndimage.gaussian_filter1d(np.r_[base[-13:-1], base, base[1:13]], 2.2)[12:-12] + 0.003
    # мех: замкнутый валик, книзу у лба чуть наружу
    ph = np.linspace(-np.pi / 2, np.pi * 1.5, 17); x, y = np.sign(np.cos(ph)) * np.abs(np.cos(ph)) ** 0.62, np.sign(np.sin(ph)) * np.abs(np.sin(ph)) ** 0.62; yy = low + h / 2 + y[:, None] * h / 2; r = base + th / 2 * (1 + x[:, None]) + (yy - low) * 0.05 + 0.004 * fr * (y[:, None] + 1) / 2; P = s.at_(r, yy, A[None]); u = np.abs((A / np.pi * 3.2) % 2 - 1); v = np.r_[np.linspace(0.02, 0.98, 9), np.linspace(0.98, 0.02, 9)[1:]]
    C = s.at_(base + th / 2, low + h / 2, A)[None]; N = unit(P - C); s.sheet(P, N, rect(KIT['fur'], u[None], v[:, None]), H(P), edges='', k=4); o = np.s_[1:9]; tufts(s, P[o], unit(N[o] + (0, 0.25, 0)), H(P[o]), 5200, 0.0085, seed=5, lean=(0, 0.35, 0), root=-0.0012)
    # колпак: четыре клина, сверху приплюснут
    t = np.linspace(0, 1, 11)[:, None]; r1 = base + 0.010; y0 = 1.712; hi = 1.7785; r = r1 * np.cos(t * np.pi / 2) ** 0.62; r = np.maximum(r, 0.0005) - 0.0016 * (bump(A % (np.pi / 2), 0, 0.05) + bump(A % (np.pi / 2), np.pi / 2, 0.05)) * st(0.85, 0.5, t); P = s.at_(r, y0 + (hi - y0) * np.sin(t * np.pi / 2) ** 0.80 - 0.006 * (1 - np.cos(A)) / 2 * t, A[None]); C = np.array([0, 1.69, s.o[2]]); s.sheet(P, unit(P - C), px(896 + 108 * np.abs((A / np.pi * 2) % 2 - 1)[None], 694 + 134 * t), H(P), edges='', k=0)
    # изнанка, чтобы снизу не просвечивало
    P = np.stack([s.at_(base + 0.004, low + 0.010, A), s.at_(base * 0.96, low + 0.035, A)]); s.sheet(P, unit(np.array([0, 1.66, s.o[2]]) - P) , np.tile(np.array([1010, 1004]) / 1024, (2, len(A), 1)), H(P), edges='', k=3)
    # кокарда на налобнике
    i = 48; n = unit(np.array([0, 0.05, -1.0])); Cn = s.at_(base[i] + th[i] + 0.0055, 1.711, 0.0); a = np.linspace(0, 2 * np.pi, 25); L = []; K = KIT['cockade']; m = ((K[0] + K[2]) / 2, (K[1] + K[3]) / 2, (K[2] - K[0]) / 2 - 1.5); G = []
    for q, z in ((0.0, 0.0034), (0.35, 0.0033), (0.62, 0.0028), (0.86, 0.0018), (1.0, 0.0), (0.98, -0.004)): L.append(Cn + n * z + np.stack([-np.cos(a) * 0.0165 * q, np.sin(a) * 0.0205 * q, 0 * a], 1)); G.append(px(m[0] + np.cos(a) * m[2] * q, m[1] + np.sin(a) * m[2] * q))
    P = np.stack(L); s.sheet(P, np.broadcast_to(n, P.shape), np.stack(G), H(P), edges='', k=2); return s

def helmet(sx='m', at=None, up=0.0):
    """шлем тяжёлого наряда: чёрный колпак, резиновый кант, тёмное забрало на двух шарнирах. up — насколько забрало поднято, радианы"""
    from uniform import OMON as K
    s = Loose(sx); H = lambda P: np.tile(s.head, (*P.shape[:-1], 1)); A = np.linspace(-np.pi, np.pi, 81); a = np.abs(A); low = ndimage.gaussian_filter1d(np.interp(a, [0, 0.62, 0.95, 1.22, 1.9, np.pi], [1.682, 1.678, 1.652, 1.596, 1.578, 1.576]), 1.6, mode='nearest'); T = np.linspace(0.02, 2.2, 160); ear = np.exp(-((a - 1.55) / 0.55) ** 4) * 0.009; R = np.stack([s.rad(T, q) for q in A], 1) + 0.0235 + ear[None] * st(0.7, 1.4, T)[:, None]; R = np.concatenate([R[:, -13:-1], R, R[:, 1:13]], 1); R = ndimage.gaussian_filter(R, (9, 3), mode='nearest')[:, 12:-12]; Yt = s.o[1] + R * np.cos(T)[:, None]; end = np.array([np.interp(-low[i], -Yt[:, i], T) for i in range(81)]); t = np.linspace(0, 1, 17)[:, None] ** 0.9 * end[None]; r = np.array([[np.interp(t[k, i], T, R[:, i]) for i in range(81)] for k in range(17)]); P = np.stack([s.o[0] + r * np.sin(t) * np.sin(A), s.o[1] + r * np.cos(t), s.o[2] - r * np.sin(t) * np.cos(A)], -1); C = s.o; u = np.abs((A / np.pi * 2) % 2 - 1)
    s.sheet(P, unit(P - C), rect(K['shell'], 0.03 + 0.94 * u[None], np.linspace(0.90, 0.10, 17)[:, None]), H(P), edges='', k=0); o = unit((P[-1] - C) * [1, 0, 1]); e = P[-1]; L = [e + [0, 0.006, 0] + o * 0.0004, e + [0, 0.005, 0] + o * 0.0042, e + [0, -0.004, 0] + o * 0.0046, e + [0, -0.0065, 0] + o * 0.0006, e + [0, -0.004, 0] - o * 0.0075, e + [0, 0.022, 0] - o * 0.0080]; Q = np.stack(L); n = np.stack([o + [0, 0.5, 0], o, o - [0, 0.3, 0], o * 0 - [0, 1.0, 0], -o, -o]); s.sheet(Q, unit(n), rect(K['plastic'], 0.05 + 0.9 * u[None], np.linspace(0.08, 0.92, 6)[:, None]), H(Q), edges='', k=1)
    # забрало: гнутое стекло от виска до виска, верхний край в резине
    b = np.linspace(-1.34, 1.34, 33); v = np.linspace(0, 1, 9)[:, None]; hy, hz = 1.664, s.o[2] - np.cos(1.30) * 0.121; y1 = 1.706; y0 = 1.545 + 0.056 * np.abs(b / 1.34) ** 5; X = 0.1225 * np.sin(b) / np.sin(1.34); Z = s.o[2] + 0.030 - np.sqrt(np.maximum(1 - (X / 0.1240) ** 2, 0)) * 0.180; Y = y0 + (y1 - y0) * v; Z = Z[None] + 0.010 * (v - 0.5) ** 2 + 0.006 * (1 - v); V = np.stack([np.broadcast_to(X, Y.shape), Y, np.broadcast_to(Z, Y.shape)], -1)
    def turn(q): c, d = np.cos(up), np.sin(up); y, z = q[..., 1] - hy, q[..., 2] - hz; return np.stack([q[..., 0], hy + y * c - z * d, hz + y * d + z * c], -1)
    ax = np.array([0, 1.63, s.o[2] + 0.02]); g = lambda q: unit((turn(q) - turn(ax[None])[0]) * 1.0); W = turn(V); N = g(V * [1, 0, 1] + [0, 1.63, 0]); s.sheet(W, N, rect(K['visor'], 0.04 + 0.92 * (b[None] + 1.34) / 2.68, 0.06 + 0.88 * v), H(W), thick=0.0032, edges='lrbt', k=0); w = np.stack([V[-1] + [0, d, 0] for d in (-0.008, 0.0, 0.007)]); n = np.repeat((V[-1:] - ax) * [1, 0, 1], 3, 0); n = unit(n); w = w + n * np.array([0.0026, 0.0040, 0.0022])[:, None, None]; q = turn(w); s.sheet(q, turn(w + n) - q, rect(K['plastic'], 0.05 + 0.9 * np.abs((b * 1.5) % 2 - 1)[None], np.linspace(0.1, 0.9, 3)[:, None]), H(q), thick=0.0070, edges='lrbt', k=1)
    for sg in (1, -1): c = np.array([sg * 0.1235, hy, hz]); s.disc(c - [sg * 0.004, 0, 0], np.array([sg, 0, 0.0]), (0, 1, 0), 0.0185, 0.0110, mid(K['plastic']), s.head, k=1, m=16); s.disc(c + [sg * 0.0062, 0, 0], np.array([sg, 0, 0.0]), (0, 1, 0), 0.0070, 0.0030, mid(K['metal']), s.head, k=2, m=10)
    return s
def helmet2(sx='m', at=None): return helmet(sx, at, up=1.12)
