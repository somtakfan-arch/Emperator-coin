"""Кроссовки и зимние ботинки с нуля, без чужих моделей: python sneakers.py ПАПКА_people

Форма строится по стопе: обвод подошвы, межподошва, верх, горловина с подкладкой, язычок, шнурки, носок по ноге. Картинка печётся по той же форме:
накладки, строчка, дырочки, вязаная сетка, протектор. Виды: court (низкие кожаные), run (беговые), knit (вязаные, для женщин), boot (ботинки на шнурках с мехом).
Заменяет вещи tennis, run, comfy, boots. Меняет people.bin, people.json, картинки. Запускать один раз после legs.py."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, weld, normals, st
from hoodie import compact
from lodfix import simpler, off
from skirt import finer
from scipy import ndimage
from scipy.interpolate import splprep, splev, PchipInterpolator
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from PIL import Image
import meshops
from legs import lap
OUT, SS = 1024, 2
# ── обвод подошвы: вдоль стопы от пятки, вбок от середины (наружу плюс), метры, мужской размер ──
OUTER = [(0.000, 0.000), (0.008, 0.0205), (0.035, 0.0350), (0.085, 0.0365), (0.130, 0.0420), (0.170, 0.0510), (0.205, 0.0530), (0.238, 0.0430), (0.262, 0.0245), (0.278, 0.0020)]
INNER = [(0.283, -0.0170), (0.277, -0.0340), (0.255, -0.0475), (0.215, -0.0515), (0.170, -0.0480), (0.130, -0.0385), (0.085, -0.0335), (0.035, -0.0340), (0.008, -0.0205)]
KIND = {'court': dict(mid=(0.031, 0.026), spring=0.009, flare=0.000, bevel=0.003, throat=1), 'run': dict(mid=(0.040, 0.028), spring=0.014, flare=0.0045, bevel=0.010, throat=1), 'knit': dict(mid=(0.035, 0.026), spring=0.012, flare=0.003, bevel=0.007, throat=0), 'boot': dict(mid=(0.037, 0.030), spring=0.010, flare=0.0015, bevel=0.004, throat=1, notch=0.010)}
LAYER = {'court': ('punkduck_tennis_shoes', 'shoe_court'), 'run': ('punkduck_running_shoes_01', 'shoe_run'), 'knit': ('punkduck_comfortable_sneakers', 'shoe_knit'), 'boot': ('shoes03', 'shoe_boot')}
PARTS = {'m_tennis': 'court', 'f_tennis': 'court', 'm_run': 'run', 'f_comfy': 'knit', 'm_boots': 'boot', 'f_boots': 'boot'}
# места картинки: u0, u1, v0, v1
AT = dict(upper=(0.0, 1.0, 0.62, 1.0), wall=(0.0, 1.0, 0.50, 0.61), sole=(0.005, 0.475, 0.30, 0.49), tongue=(0.50, 0.70, 0.28, 0.49), lace=(0.72, 0.99, 0.43, 0.48), rim=(0.72, 0.99, 0.28, 0.42), sock=(0.0, 1.0, 0.03, 0.27))

def curve(pts, per=False):
    pts = np.array(pts, float); q = pts.T; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[pts, pts[:1]] if per else pts, axis=0), axis=1))]
    if per: tck, _ = splprep(np.c_[q, q[:, :1]], u=t, s=0, per=1)
    else: tck, _ = splprep(q, u=t, s=0, k=min(3, len(pts) - 1))
    return lambda x: np.stack(splev(x, tck), -1), t[-1]
def key(rows): r = np.array(rows, float); f = PchipInterpolator(r[:, 0], r[:, 1:]); return lambda a: f(np.clip(a, r[0, 0], r[-1, 0]))
def lofts(P, rect, wrap=False, vs=None, us=None):
    """сетка точек [по кругу][поперёк] → точки, развёртка, треугольники"""
    a, b = P.shape[:2]; u = np.linspace(0, 1, a) if us is None else us; v = np.linspace(0, 1, b) if vs is None else vs; U = np.stack([rect[0] + (rect[1] - rect[0]) * np.broadcast_to(u[:, None], (a, b)), rect[2] + (rect[3] - rect[2]) * np.broadcast_to(v if np.ndim(v) == 2 else v[None], (a, b))], 2)
    i = np.arange(a * b).reshape(a, b); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], 2).reshape(-1, 4); return P.reshape(-1, 3), U.reshape(-1, 2), np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]

class Shoe:
    def __init__(s, kind, sx, b):
        s.k, s.K, s.sx = kind, KIND[kind], sx; r = b.get(sx + '_legs', 0); S = b.joints(sx); m = r['p'][:, 0] < 0; s.J = {k: S[k + 'L'] for k in ('foot', 'toe', 'shin')}; p = r['p']; low = m & (p[:, 1] < 0.045); z1, z0 = p[low, 2].max(), p[low, 2].min(); w = p[low, 0].max() - p[low, 0].min()
        s.z0 = z1 + 0.0065; s.L = (s.z0 - z0 + 0.015); s.kl = s.L / 0.283; s.kw = (w + 0.008) / 0.1055; s.kh = 0.5 + 0.5 * s.kl; s.x0 = -0.2005 if sx == 'm' else float((p[low & (p[:, 2] > z1 - 0.03), 0].min() + p[low & (p[:, 2] > z1 - 0.03), 0].max()) / 2); s.g = -0.0175 if sx == 'm' else -0.0150
        # кожа ноги в осях ботинка: вдоль, вбок, вверх
        F = r['ix'][m[r['ix']].all(1)]; s.skin = np.c_[s.z0 - p[:, 2], s.x0 - p[:, 0], p[:, 1] - s.g]; s.sf = F; s.tree = BVHTree.FromPolygons(s.skin.tolist(), F.tolist(), all_triangles=True); s.sw = b.weights(r); s.sm = m; N = normals(p, r['ix']); s.sn = np.c_[-N[:, 2], -N[:, 0], N[:, 1]]; s.parts = []; s.names = {n: i for i, n in enumerate(b.N)}; s.nb = len(b.N); s.jeans = None
        if kind == 'boot':
            q = b.get('f_tight' if sx == 'f' else 'm_legs', 0); v = q['p']; k = (v[:, 0] < 0) & (v[:, 1] < 0.24) & (v[:, 1] > b.P['f_tight']['hem'] - 0.02 if sx == 'f' else v[:, 1] > 0.06); nn = normals(v, q['ix']); s.jeans = (np.c_[s.z0 - v[k, 2], s.x0 - v[k, 0], v[k, 1] - s.g], np.c_[-nn[k, 2], -nn[k, 0], nn[k, 1]])
        s.build()
    def clear(s, P, d, it=2, low=None):
        """не ближе d к коже: иначе носок проткнёт ботинок. low: ниже этой высоты не трогаем, там стопа не рисуется"""
        q = P.reshape(-1, 3).copy(); d = np.broadcast_to(d, P.shape[:-1]).reshape(-1); ok = s.sm & (s.skin[:, 2] < 0.26); T = cKDTree(s.skin[ok]); V, N = s.skin[ok], s.sn[ok]
        for _ in range(it): dist, i = T.query(q, k=5); w = 1 / (dist + 1e-4) ** 2; w /= w.sum(1, keepdims=True); n = (N[i] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; h = ((q[:, None] - V[i]) * N[i]).sum(2); h = (h * w).sum(1); near = dist[:, 0] < 0.03; q += n * (np.where(near, np.clip(d - h, 0, 0.02), 0) * (1 if low is None else st(low, low + 0.022, q[:, 2])))[:, None]
        return q.reshape(P.shape)
    def outside(s, X, d):
        """голенище ботинка снаружи узких джинсов: они заправлены внутрь"""
        if s.jeans is None: return X
        T = cKDTree(s.jeans[0]); q = X.reshape(-1, 3).copy()
        for _ in range(3): dist, i = T.query(q, k=4); n = s.jeans[1][i].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; h = ((q[:, None] - s.jeans[0][i]) * n[:, None]).sum(2).mean(1); q += n * (np.where(dist[:, 0] < 0.03, np.clip(d - h, 0, 0.012), 0) * st(0.088, 0.108, q[:, 2]))[:, None]
        q = q.reshape(X.shape); D = ndimage.gaussian_filter(q - X, (1.2, 0.8, 0), mode=('wrap', 'nearest', 'nearest')); return X + np.where(np.linalg.norm(q - X, axis=2, keepdims=True) > np.linalg.norm(D, axis=2, keepdims=True), q - X, D)
    def top(s, a, t):
        h = s.tree.ray_cast(Vector((a, t, 0.25)), Vector((0, 0, -1)), 0.3); return h[0][2] if h[0] is not None and h[0][2] < 0.125 * s.kh else 0.0  # выше уже голень
    def build(s):
        kl, kw, kh, K = s.kl, s.kw, s.kh, s.K; sc = np.array([kl, kw]); f, T = curve(np.array(OUTER + INNER) * sc, True); d = np.linspace(0, T, 4001); q = f(d); tip = np.argmax(q[:, 0]); hang = K['throat']
        mid = lambda a: (K['mid'][0] + (K['mid'][1] - K['mid'][0]) * st(0.05 * kl, 0.17 * kl, a) + K['spring'] * np.clip((a - 0.200 * kl) / (0.083 * kl), 0, 1) ** 1.7) * kh
        gnd = lambda a: (K['spring'] * np.clip((a - 0.200 * kl) / (0.083 * kl), 0, 1) ** 1.9 + K['bevel'] * np.clip((0.030 * kl - a) / (0.030 * kl), 0, 1) ** 1.6 + K.get('notch', 0) * st(0.082 * kl, 0.088 * kl, a) * st(0.150 * kl, 0.110 * kl, a)) * kh; s.mid, s.gnd = mid, gnd
        # горловина и прорезь под шнурки: по длине обвода от пятки → вдоль, вбок, вверх
        hb = -0.003 if s.k == 'run' else 0.0065
        if hang: A = [(0, hb, 0, 0.096), (0.022, hb + 0.004, 0.0160, 0.0945), (0.045, 0.0240, 0.0290, 0.0860), (0.075, 0.0500, 0.0350, 0.0750), (0.100, 0.0750, 0.0350, 0.0745), (0.130, 0.1040, 0.0290, 0.0890), (0.155, 0.1280, 0.0215, 0.0860), (0.180, 0.1520, 0.0170, 0.0780), (0.205, 0.1740, 0.0120, 0.0690), (0.222, 0.1900, -0.0040, 0.0630)]; B = [(0, hb, 0, 0.096), (0.022, hb + 0.004, -0.0160, 0.0945), (0.045, 0.0240, -0.0285, 0.0870), (0.075, 0.0500, -0.0340, 0.0770), (0.100, 0.0750, -0.0350, 0.0770), (0.130, 0.1040, -0.0320, 0.0910), (0.155, 0.1280, -0.0275, 0.0890), (0.180, 0.1520, -0.0235, 0.0810), (0.205, 0.1740, -0.0180, 0.0710), (0.222, 0.1900, -0.0040, 0.0630)]; R = [(0, 0.1900, -0.0040, 0.0630), (0.35, 0.2130, -0.0070, 0.0590), (0.7, 0.2400, -0.0120, 0.0550), (1, 0.2640, -0.0160, 0.0480)]; end, nC, nT = 0.222, 22, 12
        if s.k == 'boot': A = [(0, 0.0055, 0, 0.170), (0.022, 0.0095, 0.0180, 0.170), (0.045, 0.0220, 0.0345, 0.168), (0.075, 0.0460, 0.0440, 0.165), (0.100, 0.0700, 0.0385, 0.166), (0.122, 0.0900, 0.0215, 0.168), (0.145, 0.0980, 0.0200, 0.140), (0.165, 0.1100, 0.0185, 0.113), (0.183, 0.1330, 0.0175, 0.092), (0.205, 0.1660, 0.0135, 0.0735), (0.222, 0.1880, -0.0040, 0.0640)]; B = [(a, x, -t * 1.03 - (0.0035 if a > 0.11 else 0) if a < 0.22 else t, y) for a, x, t, y in A]; R[0] = (0, 0.1880, -0.0040, 0.0640); nC = 26
        elif not hang: A = [(0, hb, 0, 0.104), (0.022, hb + 0.004, 0.0160, 0.103), (0.045, 0.0240, 0.0300, 0.0960), (0.075, 0.0480, 0.0360, 0.0880), (0.100, 0.0700, 0.0340, 0.0900), (0.122, 0.0900, 0.0200, 0.1060), (0.135, 0.0980, -0.0060, 0.1140)]; B = [(0, hb, 0, 0.104), (0.022, hb + 0.004, -0.0160, 0.103), (0.045, 0.0240, -0.0300, 0.0960), (0.075, 0.0480, -0.0360, 0.0890), (0.100, 0.0700, -0.0360, 0.0915), (0.122, 0.0900, -0.0270, 0.1070), (0.135, 0.0980, -0.0060, 0.1140)]; R = [(0, 0.0980, -0.0060, 0.1140), (0.2, 0.1220, -0.0070, 0.1000), (0.42, 0.1550, -0.0070, 0.0800), (0.62, 0.1900, -0.0065, 0.0650), (0.82, 0.2300, -0.0110, 0.0565), (1, 0.2640, -0.0160, 0.0480)]; end, nC, nT = 0.135, 14, 20
        end *= kl; sz = np.array([kl, kw, kh]); fa, fb, fr = key(A), key(B), key(R); dtip = d[tip]; back = T - dtip
        ao_ = np.linspace(0, end, nC + 1); at_ = np.linspace(0, 1, nT + 1); E1 = np.r_[ao_, end + (dtip - end) * at_[1:]]; E2 = np.r_[ao_, end + (back - end) * at_[1:]]; ph = np.r_[E1, T - E2[::-1][1:]]; n = len(ph); s.ph, s.T, s.n, s.nC, s.nT = ph, T, n, nC, nT; s.thr = int(np.searchsorted(ao_, (0.122 if s.k == 'boot' else 0.130) * kl - 1e-6))
        top = np.r_[fa(ao_ / kl), fr(at_[1:]), fr(at_[::-1][1:]), fb(ao_[::-1][1:] / kl)] * sz; e = f(ph % T); tn = f((ph + 1e-4) % T) - f((ph - 1e-4) % T); tn /= np.linalg.norm(tn, axis=1, keepdims=True); nrm = np.c_[tn[:, 1], -tn[:, 0]]; nrm *= np.sign(((e - np.array([0.14 * kl, 0])) * nrm).sum(1).mean()); s.e, s.nrm = e, nrm
        ridge = np.zeros(n, bool); ridge[nC:nC + 2 * nT + 1] = True; s.ridge = ridge; need = 0.0075
        for i in range(n):
            if ridge[i] or (0.115 * kl < top[i, 0]) or (s.k != 'boot' and 0.10 * kl < top[i, 0]): top[i, 2] = max(top[i, 2], s.top(top[i, 0], top[i, 1]) + need)
        for _ in range(3): t2 = (np.roll(top[:-1], 1, 0) + np.roll(top[:-1], -1, 0)) / 2; j = np.arange(n - 1); free = ~np.isin(j, (0, nC, nC + nT, nC + 2 * nT)); top[:-1][free] = top[:-1][free] * 0.6 + t2[free] * 0.4; top[-1] = top[0]
        for i in range(1, nT): top[nC + 2 * nT - i] = top[nC + i] = (top[nC + i] + top[nC + 2 * nT - i]) / 2
        top[nC + 2 * nT] = top[nC]
        # ── верх ──
        base = np.c_[e - nrm * 0.0055, mid(e[:, 0]) - 0.0015]; hz = top[:, :2] - base[:, :2]; lh = np.linalg.norm(hz, axis=1, keepdims=True); dz = (top[:, 2] - base[:, 2])[:, None]; w = np.maximum(st(0.085 * kl, 0.15 * kl, top[:, 0]), ridge)[:, None]; up = np.array([0, 0, 1.0]); o3 = np.c_[nrm, np.zeros(n)]
        P1 = base + up * dz * 0.62 + o3 * (0.0035 + 0.002 * w); P2 = top + np.c_[-hz / (lh + 1e-9), np.zeros(n)] * lh * 0.52 * w + (up * -dz * 0.30 + o3 * 0.0015) * (1 - w); t = np.linspace(0, 1, 200)[None, :, None]; Z = (1 - t) ** 3 * base[:, None] + 3 * t * (1 - t) ** 2 * P1[:, None] + 3 * t * t * (1 - t) * P2[:, None] + t ** 3 * top[:, None]
        L = np.r_['1', np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(Z, axis=1), axis=2), 1)]; m = 11; X = np.zeros((n, m, 3))
        for i in range(n):
            for c in range(3): X[i, :, c] = np.interp(np.linspace(0, L[i, -1], m), L[i], Z[i, :, c])
        X = s.clear(X, np.linspace(0.004, 0.0055, m)[None], 2, (0.118 if s.k == 'boot' else 0.050) * kh); X = s.outside(X, 0.0045); X[-1] = X[0]; tp = X[:, -1].copy()
        for i in range(nT + 1): a, b_ = nC + i, nC + 2 * nT - i; tp[a] = tp[b_] = (tp[a] + tp[b_]) / 2
        X[:, -1] = tp; s.X = X; s.us = ph / T; s.add('upper', X, AT['upper'], us=s.us, out=1)
        # ── край горловины: мягкий валик и подкладка вниз ──
        c0 = np.array([0.062 * kl, -0.001]); inn = np.c_[c0 - tp[:, :2], np.zeros(n)]; ln = np.linalg.norm(inn, axis=1, keepdims=True); thr = st(0.092 * kl, 0.118 * kl, tp[:, 0])[:, None]; side = np.c_[np.zeros(n), np.sign(-0.004 * kw - tp[:, 1]), np.zeros(n)]; inn = inn / (ln + 1e-9) * (1 - thr) + side * thr; inn /= np.linalg.norm(inn, axis=1, keepdims=True) + 1e-9; pad = 1 - 0.62 * thr
        rings = [tp, tp + inn * 0.0022 * pad + up * 0.0016 * pad, tp + inn * 0.0055 * pad + up * 0.0012 * pad, tp + inn * 0.0078 * pad - up * 0.0040, tp + inn * 0.0070 * pad - up * 0.024 * (1 - 0.6 * thr), tp + inn * (0.0070 * pad + (np.maximum(ln, 0.02) * 0.75) * (1 - thr) + 0.010 * thr) - up * 0.027 * (1 - 0.55 * thr)]; Rg = np.stack(rings, 1); cut = np.r_[np.arange(0, nC + 1), np.arange(nC + 2 * nT, n)]
        vr = np.array([0, 0.10, 0.22, 0.36, 0.85, 1.0]); s.add('rim', Rg[:nC + 1], AT['rim'], us=np.linspace(0, 0.5, nC + 1), vs=vr, out=0); s.add('rim', Rg[nC + 2 * nT:], AT['rim'], us=np.linspace(0.5, 1, nC + 1), vs=vr, out=0)
        # ── межподошва сбоку ──
        h0, h1 = gnd(e[:, 0]), mid(e[:, 0]); fl = K['flare'] * (0.45 + 0.75 * st(0.10 * kl, 0.02 * kl, e[:, 0])); prof = [(-0.0060, 0.00, 0), (-0.0018, 0.03, 0.4), (0.0, 0.16, 0.9), (0.0004, 0.42, 1.0), (0.0002, 0.70, 0.6), (-0.0006, 0.93, 0.2), (-0.0026, 1.02, 0), (-0.0068, 1.00, 0)]
        s.add('wall', np.stack([np.c_[e + nrm * (d_ + fl * g_)[:, None], h0 + (h1 - h0) * v_] for d_, v_, g_ in prof], 1), AT['wall'], us=s.us, vs=np.array([0.0, 0.04, 0.16, 0.42, 0.70, 0.90, 0.97, 1.0]), out=1)
        # ── низ ──
        g = 7; half = n // 2; a, c = np.arange(half + 1), n - 1 - np.arange(half + 1); ed = np.c_[e - nrm * 0.0060, h0]; w = np.linspace(0, 1, g)[None, :, None]; Bt = ed[a][:, None] * (1 - w) + ed[c][:, None] * w; arch = 0.004 * np.exp(-((Bt[..., 0] - 0.115 * kl) / (0.035 * kl)) ** 2) * (1 - (2 * w[..., 0] - 1) ** 2); Bt[..., 2] += arch; pb, _, fb_ = lofts(Bt, (0, 1, 0, 1)); r_ = AT['sole']; uv = np.c_[r_[0] + (r_[1] - r_[0]) * np.clip(pb[:, 0] / s.L, 0, 1), r_[2] + (r_[3] - r_[2]) * np.clip(pb[:, 1] / (0.11 * kw) + 0.5, 0, 1)]; s.parts.append(['sole', pb, uv, fb_, -1])
        if hang: s.tongue(); s.laces()
        else: s.bars()
        if s.k != 'boot': s.sock()
        else: s.shaft = float(X[:, -1, 2][~ridge].min() * 0 + 0.166 * kh + s.g - 0.012)
    def add(s, name, P, rect, us=None, vs=None, out=1): p, uv, f = lofts(P, rect, us=us, vs=vs); s.parts.append([name, p, uv, f, out])
    def tongue(s):
        kl, kw, kh = s.kl, s.kw, s.kh; bt = s.k == 'boot'; c, T = curve(np.array([(0.194, -0.004, 0.057), (0.165, -0.004, 0.0735), (0.135, -0.004, 0.093), (0.114, -0.004, 0.117), (0.103, -0.003, 0.148), (0.099, -0.002, 0.182)] if bt else [(0.196, -0.004, 0.056), (0.175, -0.004, 0.068), (0.150, -0.005, 0.080), (0.125, -0.005, 0.093), (0.107, -0.004, 0.108), (0.094, -0.003, 0.127)]) * [kl, kw, kh]); n, m = 16 if bt else 12, 9; a = np.linspace(0, T, n); q = c(a); w = np.interp(a / T, [0, 0.3, 0.8, 1], [0.014, 0.022, 0.030, 0.027]) * kw; x = np.linspace(-1, 1, m); P = np.zeros((n, m, 3)); P[..., 0] = q[:, 0:1]; P[..., 1] = q[:, 1:2] + w[:, None] * x; P[..., 2] = q[:, 2:3] - 0.011 * np.abs(x) ** 2.2
        P[-1, :, 2] -= 0.004 * np.abs(x) ** 3; P[..., 0] -= (0.010 * np.abs(x) ** 2.2 * st(0.45, 0.8, a / T)[:, None] if bt else 0); P = s.clear(P, 0.0062, 3); P = s.outside(P, 0.0040)
        # язычок не выше краёв прорези: он под ними
        g = np.gradient(P, axis=0); h = np.gradient(P, axis=1); N = np.cross(g, h); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9; N *= np.sign((N[..., 2] + N[..., 0]).mean()); th = 0.0036 * np.interp(a / T, [0, 0.6, 1], [0.4, 0.8, 1.15])[:, None, None]; s.tg = (P, N); s.add('tongue', P + N * th * 0.4, AT['tongue'], us=np.linspace(0, 1, n), out=1)
        bk = P[-4:] - N[-4:] * th[-4:]; s.add('tongue', np.concatenate([(P + N * th * 0.4)[-1:], (P + N * th * 0.2 + np.array([0, 0, 0.0015]))[-1:], bk[::-1]]), AT['tongue'], us=np.linspace(0.99, 0.80, 6), out=0)
    def tube(s, c, wid, thk, up, k=6, u=(0, 1)):
        """плоский шнурок вдоль линии c"""
        c = np.array(c); d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; b_ = np.cross(up, d); b_ /= np.linalg.norm(b_, axis=1, keepdims=True) + 1e-9; n_ = np.cross(d, b_); a = np.linspace(0, 2 * np.pi, k + 1); P = c[:, None] + b_[:, None] * np.cos(a)[None, :, None] * wid / 2 + n_[:, None] * np.sin(a)[None, :, None] * thk / 2; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; s.add('lace', P, AT['lace'], us=(u[0] + L / 0.16) % 1.0001, out=2)
    def edge(s, side, a):
        """точка на накладке у прорези: a от нижней дырочки к верхней, 8 мм от края"""
        i = np.arange(s.thr, s.nC + 1) if side > 0 else s.n - 1 - np.arange(s.thr, s.nC + 1); t = s.X[i, -1][::-1]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(t, axis=0), axis=1))]; j = len(i) - 1 - np.interp((0.09 + 0.86 * a) * L[-1], L, np.arange(len(i))); k = int(min(j, len(i) - 2)); f = j - k; col = s.X[i[k]] * (1 - f) + s.X[i[k + 1]] * f; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(col[::-1], axis=0), axis=1))]; p = np.array([np.interp(0.0075, L, col[::-1][:, c]) for c in range(3)]); u = i[k] + (i[k + 1] - i[k]) * f; s.eye.append((u, 0.0075)); return p, col[-1]
    def laces(s):
        s.eye = []; n = 8 if s.k == 'boot' else 6; P, N = s.tg; up = np.array([0.9 if s.k == 'boot' else 0.35, 0, 1.0]); up /= np.linalg.norm(up); A = np.linspace(0.02, 0.97, n); o = [s.edge(1, a) for a in A]; i_ = [s.edge(-1, a) for a in A]; c0 = np.array([0, 0, 1.0])
        tk = cKDTree(P.reshape(-1, 3)); tn = N.reshape(-1, 3); th_ = 0.0036
        def over(c, d):
            for _ in range(2): dist, i = tk.query(c, k=3); n_ = tn[i].mean(1); h = ((c[:, None] - tk.data[i]) * tn[i]).sum(2).mean(1); c = c + n_ * (np.where(dist[:, 0] < 0.02, np.clip(d + th_ * 0.4 - h, 0, 0.01), 0))[:, None]
            return c
        def path(p, q, lift, m=9):
            t = np.linspace(0, 1, m)[:, None]; c = p[0] * (1 - t) + q[0] * t; c = c + up * (0.0018 + lift * np.sin(np.pi * t) ** 0.6); return over(c, 0.0022 + 0.4 * lift * np.sin(np.pi * t[:, 0]) ** 0.6)
        s.tube(path(o[0], i_[0], 0.0035), 0.0065, 0.0022, up)
        for j in range(n - 1): s.tube(path(o[j], i_[j + 1], 0.0045), 0.0065, 0.0021, up, u=(0.1 * j, 1)); s.tube(path(i_[j], o[j + 1], 0.0068), 0.0065, 0.0021, up, u=(0.13 * j, 1))
        # бант
        k = (o[-1][0] + i_[-1][0]) / 2 + up * 0.0125; w = s.kw
        for sd in (-1, 1):
            loop = [k, k + np.array([0.004, sd * 0.012, 0.006]), k + np.array([0.012, sd * 0.030, 0.000]), k + np.array([0.021, sd * 0.039, -0.013]), k + np.array([0.027, sd * 0.030, -0.012]), k + np.array([0.018, sd * 0.014, -0.004]), k]; f, T = curve(loop); c = s.clear(f(np.linspace(0, T, 15)), 0.0125, 3); s.tube(c, 0.0060, 0.0021, up); end = [k, k + np.array([0.012, sd * 0.010, 0.001]), k + np.array([0.030, sd * 0.024, -0.010]), k + np.array([0.047, sd * 0.030, -0.024])]; f, T = curve(end); c = s.clear(f(np.linspace(0, T, 10)), 0.0135, 3); s.tube(c, 0.0056, 0.0021, up)
        t = np.linspace(-1, 1, 6)[:, None]; s.tube(k + np.array([0.002, 0, 0.0015]) + t * np.array([0.001, 0.0062, 0]), 0.0085, 0.0062, up)
    def bars(s):
        s.eye = []; i = s.nC; R = s.X
        for j in (4, 6, 8, 10):
            a, c = R[i + j], R[i + 2 * s.nT - j]; m = R.shape[1]; q = np.concatenate([a[m - 5:], c[m - 5:-1][::-1]]); f, T = curve(q); s.tube(f(np.linspace(0, T, 11)) + np.array([0.02, 0, 0.0026]) * [0.05, 1, 1], 0.0085, 0.0026, np.array([0.45, 0, 1.0]) / 1.097)
    def sock(s):
        """носок ровно по ноге"""
        ok = s.sm; V = s.skin[ok]; na, ys = 28, np.r_[np.linspace(0.052, 0.150, 7), 0.1545, 0.1535] * s.kh + 0.018; s.shaft = float(0.1500 * s.kh + 0.018 + s.g - 0.010); ax = lambda y: np.array([np.interp(y, [0.05, 0.09, 0.14, 0.2], [0.075, 0.066, 0.056, 0.054]) * s.kl, -0.002]); P = np.zeros((na + 1, len(ys), 3)); a = np.linspace(0, 2 * np.pi, na + 1)
        for j, y in enumerate(ys):
            c = ax(y); o = np.array([[c[0], c[1], y]] * na); ex = 0.0032 if j < 7 else 0.0030 if j == 7 else 0.0006
            for i in range(na + 1): d = np.array([-np.cos(a[i]), np.sin(a[i]), 0]); h = s.tree.ray_cast(Vector((*(c + d[:2] * 0.12), y)), Vector((-d[0], -d[1], 0)), 0.2); r = min(0.12 - h[3] if h[0] is not None else 0.036, np.interp(y, [0.065, 0.10], [0.046, 0.075])); P[i, j] = [c[0] + d[0] * (r + ex), c[1] + d[1] * (r + ex), y]
        P[:, :-1] = ndimage.gaussian_filter(P[:, :-1], (0.6, 0.5, 0), mode=('wrap', 'nearest', 'nearest')) * 0.5 + P[:, :-1] * 0.5; P[-1] = P[0]; s.add('sock', P, AT['sock'], us=np.linspace(0, 1, na + 1), vs=np.r_[np.linspace(0, 0.93, 7), 0.99, 1.0], out=1)
    def mesh(s, skip=()):
        """обе ноги, с весами и тенями"""
        P, U, F, W, kind = [], [], [], [], []; o = 0; I = s.names; J = s.J
        for nm, p, uv, f, out in s.parts:
            if nm in skip: continue
            n = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); mid = p[f].mean(1); c = np.array([0.13 * s.kl, 0, 0.03]) if nm in ('upper', 'wall') else np.array([0.064 * s.kl, 0, 0])
            if nm == 'sole': flip = n[:, 2].sum() > 0
            elif nm == 'rim': a = f[len(f) // 4]; flip = (n * (np.array([0.075 * s.kl, 0, 0.12]) - mid)).sum() < 0
            elif nm == 'lace': cc = p.reshape(-1, 7, 3).mean(1); q = np.repeat(cc, 7, 0)[f[:, 0]]; flip = (n * (mid - q)).sum() < 0
            elif nm == 'tongue': flip = (n @ np.array([1.0, 0, 1.0])).sum() < 0 if out else (n @ np.array([1.0, 0, 1.0])).sum() > 0
            elif nm == 'sock': q = mid - c; q[:, 2] = 0; flip = (n * q).sum() < 0
            else: q = mid - c; q[:, 2] *= 0.6; flip = (n * q).sum() < 0
            P.append(p); U.append(uv); F.append((f[:, ::-1] if flip else f) + o); o += len(p); kind += [nm] * len(p)
        p, uv, f, kind = np.concatenate(P), np.concatenate(U), np.concatenate(F), np.array(kind); a = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1); f = f[a > 1e-9]
        w = np.c_[s.x0 - p[:, 1], p[:, 2] + s.g, s.z0 - p[:, 0]]; W = np.zeros((len(p), s.nb)); y, z = w[:, 1], w[:, 2]; toe = st(J['toe'][2] + 0.020, J['toe'][2] - 0.032, z); sock = kind == 'sock'; shin = np.where(sock, st(J['foot'][1] - 0.012, J['foot'][1] + 0.040, y), st(J['foot'][1] - 0.004, J['foot'][1] + 0.055, y) if s.k == 'boot' else 0.35 * st(J['foot'][1] + 0.0, J['foot'][1] + 0.045, y)); W[:, I['toeL']] = toe * (1 - shin); W[:, I['shinL']] = shin; W[:, I['footL']] = (1 - toe) * (1 - shin); return p, w, uv, f, W, kind

def pack(W): i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); return i, w
def both(s, skip=(), shade=True):
    p, w, uv, f, W, kind = s.mesh(skip); N = normals(w, f); a = 0.36 + 0.64 * np.clip(meshops.ao(w, N, [(w, f)], 0.045, 56, 0.0012), 0, 1) if shade else np.ones(len(w)); a = np.where(kind == 'lace', np.maximum(a, 0.62), a); nr = np.c_[np.round(N * 127), np.clip(np.round(a * 127), 0, 127)]; I = s.names; R = W.copy()
    for k in ('foot', 'toe', 'shin'): R[:, I[k + 'R']] = W[:, I[k + 'L']]; R[:, I[k + 'L']] = 0
    m = np.array([-1.0, 1, 1]); si, sw = pack(np.r_[W, R]); return dict(p=np.r_[w, w * m], uv=np.r_[uv, uv], ix=np.r_[f, f[:, ::-1] + len(w)], nr=np.r_[nr, nr * np.array([-1, 1, 1, 1])], si=si, sw=sw)

def axis(S, x): A, B = S['shin' + x], S['foot' + x]; return lambda y: A + (B - A) * ((np.asarray(y).reshape(-1, 1) - A[1]) / (B[1] - A[1]))
def hemline(v):
    """где кончается штанина: по кругу и отдельно спереди"""
    v = v[(v[:, 0] < 0) & (v[:, 1] < 0.30)]; c = v[v[:, 1] < 0.16].mean(0); t = np.arctan2(v[:, 0] - c[0], v[:, 2] - c[2]); a = ((t / (2 * np.pi) + 0.5) * 16).astype(int) % 16; return round(float(np.percentile([v[a == j, 1].min() for j in range(16) if (a == j).any()], 85)), 3), round(float(v[np.abs(t) > 2.6, 1].min()), 3)
def dense(b, pid, soft=0):
    """сетка вчетверо гуще, край круглый. Веса новых точек с рёбер"""
    g = b.get(pid, 0); W = b.weights(g); ix = g['ix']; f = finer(g); u = np.unique(np.sort(np.concatenate([ix[:, [0, 1]], ix[:, [1, 2]], ix[:, [2, 0]]]), 1), axis=0); f['si'], f['sw'] = pack(np.r_[W, (W[u[:, 0]] + W[u[:, 1]]) / 2])
    if soft: f['p'], _ = lap(f['p'], f['ix'], soft, 0.4, st(0.90, 0.97, f['p'][:, 1]), True)
    return f
def taper(b, g, S, r1):
    """клёш от колена превращаем в прямую штанину: r1 — радиус внизу"""
    p = g['p']; yy = np.linspace(0.02, 0.50, 25)
    for x, sg in (('L', -1), ('R', 1)):
        m = (np.sign(p[:, 0]) == sg) & (p[:, 1] < 0.50); v = p[m]; ax = axis(S, x); C, R = [], []
        for y in yy: k = np.abs(v[:, 1] - y) < 0.03; q = v[k]; c = (q[:, [0, 2]].min(0) + q[:, [0, 2]].max(0)) / 2; C.append(c); R.append(np.hypot(*(q[:, [0, 2]] - c).T).mean())
        C, R = ndimage.gaussian_filter1d(np.array(C), 1.5, axis=0), ndimage.gaussian_filter1d(np.array(R), 1.5); i = np.argmin(np.abs(yy - 0.42)); goal = np.minimum(R, np.interp(yy, [0.06, 0.42], [r1, R[i]])); y = v[:, 1]; c = np.stack([np.interp(y, yy, C[:, k]) for k in (0, 1)], 1); k = np.interp(y, yy, goal / R)[:, None]; a = ax(y)[:, [0, 2]]; w = (1 - k) * 0.5; v[:, [0, 2]] = c * (1 - w) + a * w + (v[:, [0, 2]] - c) * k; p[m] = v
    return g
def lift(g, S, hem, to):
    """узкие джинсы короче: край над кроссовком, а не на язычке"""
    p = g['p']; top = 0.36
    for x, sg in (('L', -1), ('R', 1)): m = (np.sign(p[:, 0]) == sg) & (p[:, 1] < top); y = p[m, 1]; y2 = y + (to - hem) * np.clip((top - y) / (top - hem), 0, 1.1) ** 1.4; ax = axis(S, x); p[m] += ax(y2) - ax(y)
    return g

def single(g, hem):
    """подвёрнутый внутрь слой у низа штанины не нужен: снаружи его не видно, а поверх обуви он протыкал бы верхний"""
    p, f = g['p'], g['ix']; c = p[f].mean(1); n = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; drop = np.zeros(len(f), bool)
    for sg in (-1, 1): k = (np.sign(c[:, 0]) == sg) & (c[:, 1] < hem + 0.06); r = c[k][:, [0, 2]]; r = r - r.mean(0); r /= np.linalg.norm(r, axis=1, keepdims=True) + 1e-9; drop[np.flatnonzero(k)[(n[k][:, [0, 2]] * r).sum(1) < -0.12]] = True
    g['ix'] = f[~drop]; return g
def plain(g, S, hem):
    """отворот наружу убираем: низ продолжает штанину"""
    p = g['p']; h = hem + 0.050
    for x, sg in (('L', -1), ('R', 1)):
        m = (np.sign(p[:, 0]) == sg) & (p[:, 1] < h + 0.012); v = p[m]; c = v[:, [0, 2]].mean(0); d = v[:, [0, 2]] - c; r = np.hypot(*d.T); a = ((np.arctan2(d[:, 0], d[:, 1]) / (2 * np.pi) + 0.5) * 32); up = v[:, 1] > h - 0.012; R = np.zeros(32); np.maximum.at(R, a[up].astype(int) % 32, r[up]); i = np.flatnonzero(R > 0); R = np.interp(np.arange(32), np.r_[i - 32, i, i + 32], np.r_[R[i]] if len(i) == 0 else np.tile(R[i], 3)); R = ndimage.gaussian_filter1d(R, 0.8, mode='wrap'); lim = ndimage.map_coordinates(np.tile(R, 3), [a - 0.5 + 32], order=1); k = np.minimum(1, lim / (r + 1e-6)); k = 1 + (k - 1) * st(h, h - 0.012, v[:, 1]); v[:, [0, 2]] = c + d * k[:, None]; p[m] = v
    return g

def drape(gs, pid, S, hem, shoes_, most=0.010):
    """низ штанин ложится поверх язычка и пятки, а не проходит сквозь них. most: дальше этого край не оттопыриваем, а приподнимаем, как у настоящих брюк на подъёме стопы"""
    na, ny, y0, dy = 48, 24, hem - 0.03, 0.005; ang = lambda v, c: (np.arctan2(v[:, 0] - c[:, 0], v[:, 2] - c[:, 2]) / (2 * np.pi) + 0.5) * na; moved, rise = 0, {}
    for g in gs:
        p = g['p']
        for x, sg in (('L', -1), ('R', 1)):
            ax = axis(S, x); G = np.zeros((na, ny))
            for q in shoes_:
                q = q * np.array([1 if sg < 0 else -1, 1, 1]); c = ax(q[:, 1]); r = np.hypot(q[:, 0] - c[:, 0], q[:, 2] - c[:, 2]); k = (r < 0.085) & (q[:, 1] > y0) & (q[:, 1] < y0 + dy * ny); i = ang(q[k], c[k]).astype(int) % na; j = ((q[k, 1] - y0) / dy).astype(int); np.maximum.at(G, (i, j), r[k])
            G = ndimage.maximum_filter(G, (5, 3), mode=('wrap', 'nearest')); G = np.maximum(G, ndimage.gaussian_filter(G, (1.6, 1.0), mode=('wrap', 'nearest'))); m = (np.sign(p[:, 0]) == sg) & (p[:, 1] < y0 + dy * ny + 0.12); v = p[m]
            if g is gs[0] or len(gs) == 1:
                c = ax(v[:, 1]); r = np.hypot(v[:, 0] - c[:, 0], v[:, 2] - c[:, 2]); a = ang(v, c).astype(int) % na; up = np.zeros(na); yh = np.full(na, np.nan)
                for q in range(na):
                    k = np.minimum((a - q) % na, (q - a) % na) <= 1
                    if not k.any(): continue
                    yh[q] = v[k, 1].min(); low = k & (v[:, 1] < yh[q] + 0.03); r1 = r[low].mean(); jj = np.arange(ny); yy = y0 + (jj + 0.5) * dy; ok = (yy >= yh[q] - dy) & (G[q] + 0.0035 - r1 <= most); up[q] = min(0.034, max(0, yy[ok][0] - dy / 2 - yh[q])) if ok.any() else 0.034
                up = ndimage.gaussian_filter1d(ndimage.maximum_filter1d(up, 3, mode='wrap'), 2.2, mode='wrap'); rise[sg] = up
            c = ax(v[:, 1]); y = v[:, 1]; tt = hem + 0.17; u = ndimage.map_coordinates(np.tile(rise[sg], 3), [ang(v, c) - 0.5 + na], order=1) * np.clip((tt - y) / (tt - hem), 0, 1.1) ** 1.3; v = v + ax(y + u) - ax(y); p[m] = v; m = (np.sign(p[:, 0]) == sg) & (p[:, 1] < y0 + dy * ny); v = p[m]; c = ax(v[:, 1]); r = np.hypot(v[:, 0] - c[:, 0], v[:, 2] - c[:, 2]); need = ndimage.map_coordinates(np.concatenate([G] * 3), [ang(v, c) - 0.5 + na, np.clip((v[:, 1] - y0) / dy - 0.5, 0, ny - 1)], order=1, mode='nearest') + 0.0035; f = np.maximum(1, need / (r + 1e-6)); f = 1 + (f - 1) * st(y0 + dy * ny, hem + 0.045, v[:, 1]); v[:, [0, 2]] = c[:, [0, 2]] + (v[:, [0, 2]] - c[:, [0, 2]]) * f[:, None]; p[m] = v; moved = max(moved, float((r * (f - 1)).max()))
        g['nr'][:, :3] = np.round(normals(p, g['ix']) * 127)
    print(pid, 'низ поверх обуви, сдвиг до', round(moved * 1000, 1), 'мм, подъём спереди до', round(max(float(u.max()) for u in rise.values()) * 1000, 1), 'мм')

def trousers(b, new, solid):
    for k, m in list(b.P.items()):
        if 'hem' not in m: continue
        S = b.joints(k[0]); shoes_ = solid[k[0]]
        if k in ('m_trousers', 'm_jeans5', 'f_jeans1'): g = dense(b, k, 3); k == 'm_trousers' and plain(taper(b, g, S, 0.071), S, m['hem']); gs = [g]
        else: gs = [b.get(k, l) for l in range(3)]
        [single(g, m['hem']) for g in gs]
        if k in ('f_tight', 'f_ripped'): [lift(g, S, m['hem'], 0.104) for g in gs]; m['hem'] = 0.104
        drape(gs, k, S, m['hem'], shoes_); m['hem'], m['brk'] = hemline(gs[0]['p']); print('   край', m['hem'], 'спереди', m['brk'])
        if len(gs) == 1:
            for tris in (1500, 520): r = simpler(gs[0], tris); r['nr'][:, 3] = gs[0]['nr'][cKDTree(gs[0]['p']).query(r['p'])[1], 3]; gs.append(r); print('   упрощённая', len(r['ix']), 'расходится на', round(max(off(gs[0], r), off(r, gs[0])) * 1000, 1), 'мм')
            new[k] = gs
        else: [(b.put(g), len(g['ix']) * 3 < b.P[k]['lods'][l][2] and b.cut(k, l, g['ix'])) for l, g in enumerate(gs)]

def main(d):
    b = Bin(d); assert not b.M.get('sneakers'), 'уже сделано'; new, made, solid = {}, {}, {}
    for pid, kind in PARTS.items():
        s = Shoe(kind, pid[0], b); g = both(s); lite = both(s, ('lace', 'sock') if kind != 'knit' else ('sock',), True); out = [g]
        for src, tris in ((g, 1500), (lite, 420)): r = simpler(src, tris); i = cKDTree(src['p']).query(r['p'])[1]; r['nr'][:, 3] = src['nr'][i, 3]; out.append(r)
        new[pid] = out; print(pid, kind, 'длина', round(s.L * 1000), 'мм, точек', [len(x['p']) for x in out], 'треугольников', [len(x['ix']) for x in out]); made.setdefault(kind, s); q = np.concatenate([a[1] if a[0] in (('upper',) if kind == 'boot' else ('upper', 'tongue', 'rim')) else a[1][:0] for a in s.parts]); q = q[q[:, 2] < 0.100] if kind == 'boot' else q; pid != 'f_boots' and solid.setdefault(pid[0], []).append(np.c_[s.x0 - q[:, 1], q[:, 2] + s.g, s.z0 - q[:, 0]]); b.P[pid]['shaft'] = round(s.shaft, 3); kind != 'boot' and b.P[pid].__setitem__('sock', 0.275)  # ниже этой строки картинки только носок
    from sneakertex import bake
    L = b.M['layers']['cloth']
    for kind, s in made.items(): old, nm = LAYER[kind]; bake(s, kind, d, nm); L[L.index(old)] = nm; [os.remove(f'{d}/{x}/{old}.webp') for x in ('cloth', 'clothn') if os.path.exists(f'{d}/{x}/{old}.webp')]
    trousers(b, new, solid); compact(b, new); b.M['sneakers'] = 1; open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('файл', len(b.B))
if __name__ == '__main__': main(sys.argv[1])
