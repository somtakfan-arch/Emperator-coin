# Волосы прядями. Из кожи головы растут ленты с нарисованными волосками и ложатся по причёске: назад, набок, вперёд, по спине.
# Вблизи это сотни лент, дальше реже и шире, совсем вдали гладкая форма той же причёски.
# Запуск после reshape.py: python hair.py <папка с people.bin и people.json> [куда]. Старые причёски из файла уходят.
import sys, os, json, math, numpy as np, bpy
from scipy import ndimage
from PIL import Image
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from reshape import Bin, normals, cloud, st, weld

unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
dot = lambda a, b: (a * b).sum(-1, keepdims=True)
STRIPS = 8

# ───────── картинка: восемь полос, в каждой пучок волосков от корня (верх) к кончику (низ) ─────────
SPEC = [  # волосков, толщина, где начинают кончаться, стягиваются ли к середине, волнистость
    (120, 0.015, 0.80, 0.94, 0.010), (120, 0.015, 0.74, 0.90, 0.012), (110, 0.015, 0.72, 0.55, 0.012),
    (54, 0.014, 0.55, 0.85, 0.016), (48, 0.014, 0.55, 0.35, 0.016), (20, 0.012, 0.45, 0.8, 0.03), (7, 0.010, 0.4, 0.9, 0.06), (150, 0.016, 2.0, 1.0, 0.008)]
def atlas(path, n=1024, seed=5):
    rng = np.random.default_rng(seed); ss = 3; W, H = n // STRIPS * ss, n; out = np.zeros((n, n, 4), np.float32); X = (np.arange(W) + 0.5)[None] / W; V = ((np.arange(H) + 0.5) / H)[:, None]
    for s, (cnt, w0, tip, pull, wob) in enumerate(SPEC):
        L, G, A = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
        if s == 7: L += 0.55; G += 0.5; A += 1
        for i in range(cnt):
            x0 = (i + rng.uniform(0, 1)) / cnt if s < 5 or s == 7 else rng.uniform(0.1, 0.9); x0 = 0.05 + 0.9 * x0 if s != 7 else x0
            e = 1.5 if s == 7 else rng.uniform(tip, 1.0); w = w0 * rng.uniform(0.6, 1.25); f = rng.uniform(0.6, 2.2); ph = rng.uniform(0, 6.28); a = wob * rng.normal()
            x = x0 + a * np.sin(V * 6.28 * f + ph) + wob * 0.35 * np.sin(V * 25 + ph * 3) * rng.normal(); x = np.clip(0.5 + (x - 0.5) * (1 - (1 - pull) * V ** 1.5), 0.02, 0.98) if s != 7 else x
            r = w * (1 - 0.8 * st(e - 0.4, e, V)); d = np.abs(X - x); d = np.minimum(d, 1 - d) if s == 7 else d
            b0 = -1 if s == 7 else rng.uniform(0, 0.055) ** 1.0; c = np.clip((r - d) * W / 2.2 + 0.5, 0, 1) * (V < e) * np.clip((V - b0) / 0.02, 0, 1); lum = rng.uniform(0.62, 1.3) * (0.55 + 0.45 * np.sqrt(np.clip(1 - (d / np.maximum(r, 1e-5)) ** 2, 0, 1)))
            L *= 1 - 0.34 * np.clip(1 - d / (r * 2.6 + 1e-5), 0, 1) * (1 - c) * (V < e); L = L * (1 - c) + lum * c; G = G * (1 - c) + rng.uniform(0, 1) * c; A = A + c * (1 - A)
        q = lambda a: a.reshape(H, W // ss, ss).mean(2); P = q(A); LL, GG = q(L * A) / (P + 1e-4), q(G * A) / (P + 1e-4)
        k = P > 0.05; idx = ndimage.distance_transform_edt(~k, return_distances=False, return_indices=True); LL, GG = LL[idx[0], idx[1]], GG[idx[0], idx[1]]
        x = s * (n // STRIPS); srgb = lambda v: np.clip(v, 0, 1) ** (1 / 2.2); out[:, x:x + n // STRIPS] = np.stack([srgb(LL * 0.214), srgb(GG), srgb(np.full_like(LL, 0.214)), P], 2)
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=93, method=5, exact=True)

# ───────── голова ─────────
class Skull:
    def __init__(s, b, sx, h=0, body=True):
        g = b.get(f'{sx}_head{h}'); s.sx = sx; s.c = np.array(b.P[f'{sx}_head{h}']['c']); s.top = g['p'][:, 1].max(); s.o = np.array([0, s.top - 0.115, -0.045]); T = BVHTree.FromPolygons(g['p'].tolist(), g['ix'].tolist(), all_triangles=True)
        s.na, s.nt, s.tm = 120, 60, 2.7; R = np.zeros((s.nt, s.na))
        for i in range(s.nt):
            for j in range(s.na):
                t, a = max(0.01, i / (s.nt - 1) * s.tm), (j / s.na) * 2 * math.pi - math.pi; d = np.array([math.sin(t) * math.sin(a), math.cos(t), -math.sin(t) * math.cos(a)]); h = T.ray_cast(Vector(s.o + d * 0.4), Vector(-d), 0.4); R[i, j] = 0.4 - h[3] if h[0] is not None else np.nan
        k = np.isnan(R); idx = ndimage.distance_transform_edt(k, return_distances=False, return_indices=True); R = np.minimum(R[idx[0], idx[1]], 0.15); M = ndimage.median_filter(np.pad(R, ((0, 0), (20, 20)), mode='wrap'), (3, 25), mode='nearest')[:, 20:-20]; a = np.arange(s.na) / s.na * 2 * math.pi - math.pi; ear = (np.abs(np.abs(a) - 1.75) < 0.6)[None] & (np.arange(s.nt)[:, None] / (s.nt - 1) * s.tm > 1.2)
        R = np.where(ear, np.minimum(R, M + 0.002), R); s.R = ndimage.gaussian_filter(R, (1.0, 1.6), mode=('nearest', 'wrap')); s.R = np.maximum(s.R, np.where(ear, 0, R) - 0.0015)
        if not body: return
        B = [b.get(f'{sx}_{k}') for k in ('tee', 'arms', 'head0')]; s.tr, s.bp, s.bn = cloud([(r['p'], normals(r['p'], r['ix']), r['ix']) for r in B], 0.008)
    def grid(s, na=32, nt=17, tm=2.4):
        """форма черепа для игры: по ней волосы и шапки садятся на каждое лицо, десятые доли миллиметра"""
        t, a = np.meshgrid(np.linspace(0, tm, nt), np.arange(na) / na * 2 * math.pi - math.pi, indexing='ij'); q = np.pad(s.R, ((0, 0), (2, 2)), mode='wrap'); return [int(v) for v in np.round(ndimage.map_coordinates(q, [t / s.tm * (s.nt - 1), (a + math.pi) / (2 * math.pi) * s.na + 2], order=1, mode='nearest') * 10000).reshape(-1)]
    def ta(s, p): d = p - s.o; r = np.linalg.norm(d, axis=-1); return r, np.arccos(np.clip(d[..., 1] / (r + 1e-9), -1, 1)), np.arctan2(d[..., 0], -d[..., 2])
    def h(s, p): r, t, a = s.ta(p); q = np.pad(s.R, ((0, 0), (2, 2)), mode='wrap'); return r - ndimage.map_coordinates(q, [t / s.tm * (s.nt - 1), (a + math.pi) / (2 * math.pi) * s.na + 2], order=1, mode='nearest')
    def n(s, p, e=0.004): return unit(np.stack([s.h(p + np.eye(3)[i] * e) - s.h(p - np.eye(3)[i] * e) for i in range(3)], -1))
    def line(s, p):
        """насколько точка выше границы волос, м"""
        z = p[..., 2] - s.c[2]; y = p[..., 1] - s.c[1]; ln = np.where(z < -0.07, 0.05 + (-0.07 - z) * 0.45, np.where(z < -0.02, 0.012 + (-0.02 - z) * 0.76, np.where(z < 0.04, 0.012 - (z + 0.02) * 1.05, -0.051))); return y - ln
    def roots(s, gap, rng, keep=lambda p: np.ones(len(p), bool), front=1, crown=None):
        n = int(4 * math.pi * 0.094 ** 2 / gap ** 2); i = np.arange(n) + 0.5; y = 1 - 2 * i / n; a = i * 2.399963; r = np.sqrt(1 - y * y); d = np.stack([r * np.cos(a), y, r * np.sin(a)], 1) + rng.normal(size=(n, 3)) * gap * 3.2; d = unit(d); p = s.o + d * 0.09; p = p - s.n(p) * s.h(p)[:, None]; p = p - s.n(p) * s.h(p)[:, None]
        p = p[(s.line(p) > 0) & keep(p)]
        if front:  # у линии лба и висков гуще, корешки мельче
            q = s.roots(gap * 0.62, rng, keep, 0); e = s.line(q); k = (e < 0.014) & (q[:, 2] - s.c[2] < 0.0); q2 = s.roots(gap * 0.42, rng, keep, 0); e2 = s.line(q2); k2 = (e2 < 0.0065) & (q2[:, 2] - s.c[2] < 0.01); p = np.concatenate([p, q[k], q2[k2]])
        if crown is not None: q = s.roots(gap * 0.75, rng, keep, 0); p = np.concatenate([p, q[np.linalg.norm(q - crown, axis=1) < 0.042]])  # от макушки пряди расходятся, там нужна добавка
        return p
    def out(s, p):
        """нормаль для света: у головы от кожи, ниже от тела наружу"""
        n = s.n(p); q = p - np.array([0, 0, -0.03]); q = unit(q * np.array([1, 0, 1])); k = st(s.c[1] - 0.05, s.c[1] - 0.13, p[..., 1])[..., None]; return unit(n * (1 - k) + q * k)

def grow(S, r0, L, seg, go, lay, stiff=0.35, body=None, hug=None, bend=1.0, fine=3):
    """прядь растёт мелкими шагами: go(p, N, t) — куда, lay(t) — на какой высоте над кожей лежит (м), hug — насколько может отойти. Потом из шагов берём seg точек, чаще у корня"""
    out = seg; seg = seg * fine; stiff = stiff ** (1 / fine); P = np.zeros((len(r0), seg + 1, 3)); p = r0.copy(); P[:, 0] = p; prev = None
    for k in range(seg):
        t = (k + 0.5) / seg; N = S.n(p); v = unit(go(p, N, t)); v = v if prev is None else unit(prev * stiff + v * (1 - stiff)); q = p + v * (L / seg)[:, None]
        for _ in range(2): h = S.h(q); need = lay((k + 1) / seg); up = q[:, 1] > S.c[1] - 0.085; q = q + S.n(q) * (np.maximum(need - h, 0) * up)[:, None]
        if hug is not None: q = q - S.n(q) * (np.maximum(S.h(q) - need - hug, 0) * st(S.c[1] - 0.05, S.c[1] + 0.02, q[:, 1]) * 0.8)[:, None]
        if body is not None: low = q[:, 1] < S.c[1] - 0.03; d, i = S.tr.query(q); sd = ((q - S.bp[i]) * S.bn[i]).sum(1); q = q + S.bn[i] * (np.clip(body - sd, 0, 0.03) * low * (d < 0.08))[:, None]
        P[:, k + 1] = q; prev = unit(q - p); p = q
    return P[:, np.round(np.linspace(0, 1, out + 1) ** bend * seg).astype(int)]
def cut(P, bad, low=0.25):
    """обрезать прядь там, где условие впервые выполнено, и пересчитать точки"""
    n, m = P.shape[:2]; B = bad(P.reshape(-1, 3)).reshape(n, m); e = np.where(B.any(1), B.argmax(1), m - 1).astype(float); k = np.maximum(e, 1) / (m - 1); ok = e / (m - 1) > low; t = np.linspace(0, 1, m)[None] * k[:, None] * (m - 1); i = np.minimum(t.astype(int), m - 2); f = (t - i)[..., None]; a = np.arange(n)[:, None]; return (P[a, i] * (1 - f) + P[a, i + 1] * f)[ok], ok
def trim(P, k):
    """укоротить прядь до доли k"""
    n, m = P.shape[:2]; t = np.linspace(0, 1, m)[None] * k[:, None] * (m - 1); i = np.minimum(t.astype(int), m - 2); f = (t - i)[..., None]; a = np.arange(n)[:, None]; return P[a, i] * (1 - f) + P[a, i + 1] * f

def cards(S, P, w, strip, rng, ao=None, roll=0.25, prof=lambda t: 0.75 + 0.35 * np.sin(np.minimum(t * 1.4, 1) * 1.57), N=None, flat=0.45, wt=None, bulge=0.42):
    """ленты по прядям: точки, нормали с затенением, развёртка, веса"""
    n, m = P.shape[:2]; T = unit(np.gradient(P, axis=1)); N = S.out(P.reshape(-1, 3)).reshape(P.shape) if N is None else N; sd = unit(np.cross(T, N)); cn = np.cross(sd, T); cn = cn * np.sign(dot(cn, N) + 1e-9); r = (rng.normal(size=(n, 1, 1)) * roll); sd2 = sd * np.cos(r) + cn * np.sin(r); cn = cn * np.cos(r) - sd * np.sin(r)
    t = np.linspace(0, 1, m); w = np.broadcast_to(np.asarray(w, float), (n,)); hw = (w[:, None] * prof(t)[None])[..., None] / 2; L, R = P - sd2 * hw, P + sd2 * hw; nl, nr = unit(N * (1 - flat) + cn * flat - sd2 * bulge), unit(N * (1 - flat) + cn * flat + sd2 * bulge)
    strip = np.broadcast_to(np.asarray(strip), (n,)); fl = rng.random(n) < 0.5; u0, u1 = (strip + 0.03) / STRIPS, (strip + 0.97) / STRIPS; ul, ur = np.where(fl, u1, u0), np.where(fl, u0, u1); v = 1 - (0.004 + 0.992 * t); ao = np.ones((n, m)) if ao is None else ao
    V = np.stack([L, R], 2).reshape(-1, 3); NN = np.stack([nl, nr], 2).reshape(-1, 3); UV = np.stack([np.stack([np.broadcast_to(ul[:, None], (n, m)), np.broadcast_to(ur[:, None], (n, m))], 2), np.broadcast_to(v[None, :, None], (n, m, 2))], 3).reshape(-1, 2); A = np.repeat(ao[..., None], 2, 2).reshape(-1)
    a = (np.arange(n)[:, None] * m + np.arange(m - 1)[None]).reshape(-1) * 2; ix = np.concatenate([np.stack([a, a + 2, a + 1], 1), np.stack([a + 1, a + 2, a + 3], 1)]); return dict(p=V, n=NN, uv=UV, ao=A, ix=ix, wt=wt(V) if wt else None)
def join(L):
    o = 0; ix = []
    for g in L: ix.append(g['ix'] + o); o += len(g['p'])
    J = lambda k: np.concatenate([g[k] for g in L]); return dict(p=J('p'), n=J('n'), uv=J('uv'), ao=J('ao'), ix=np.concatenate(ix), wt=J('wt'))

# ───────── гладкая форма для дали ─────────
def nets(F, iso, org, h):
    s = F > iso; I = np.full(tuple(np.array(F.shape) - 1), -1); C = sum(s[i:s.shape[0] - 1 + i, j:s.shape[1] - 1 + j, k:s.shape[2] - 1 + k].astype(int) for i in (0, 1) for j in (0, 1) for k in (0, 1)); act = (C > 0) & (C < 8); I[act] = np.arange(act.sum()); q = np.argwhere(act); acc = np.zeros((len(q), 3)); cnt = np.zeros((len(q), 1)); cr = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    for a in cr:
        for ax in range(3):
            if a[ax]: continue
            b = list(a); b[ax] = 1; pa, pb = q + a, q + b; fa, fb = F[tuple(pa.T)], F[tuple(pb.T)]; m = (fa > iso) != (fb > iso); t = np.where(m, (iso - fa) / np.where(m, fb - fa, 1), 0)[:, None]; acc += (pa + (pb - pa) * t) * m[:, None]; cnt += m[:, None]
    V = org + acc / cnt * h; Q = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; A = np.moveaxis(s, ax, 0); d = np.argwhere(A[1:] != A[:-1]); o = np.zeros((len(d), 3), int); o[:, ax], o[:, [i for i in range(3) if i != ax][0]], o[:, [i for i in range(3) if i != ax][1]] = d[:, 0], d[:, 1], d[:, 2]; ok = (o[:, u] > 0) & (o[:, v] > 0) & (o[:, u] < s.shape[u] - 1) & (o[:, v] < s.shape[v] - 1); o = o[ok]; e = np.eye(3, dtype=int); f = s[tuple(o.T)]
        c = [I[tuple((o - e[u] * a - e[v] * b).T)] for a, b in ((1, 1), (0, 1), (0, 0), (1, 0))]; c = np.stack(c, 1); Q.append(np.where(f[:, None], c, c[:, ::-1]))
    Q = np.concatenate(Q); Q = Q[(Q >= 0).all(1)]; return V, np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
def shell(S, g, tris, wt, h=0.0075, solid=lambda p: np.zeros(len(p), bool)):
    P, ix = g['p'], g['ix']; a, b, c = P[ix[:, 0]], P[ix[:, 1]], P[ix[:, 2]]; pts = np.concatenate([a, b, c, (a + b) / 2, (b + c) / 2, (a + c) / 2, (a + b + c) / 3]); lo = pts.min(0) - h * 5; n = np.ceil((pts.max(0) + h * 5 - lo) / h).astype(int) + 1; F = np.zeros(n, np.float32); np.add.at(F, tuple(np.round((pts - lo) / h).astype(int).T), 1); F = np.minimum(F / 3, 1)
    G = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) * h + lo; hh = S.h(G); ins = ((hh < 0.004) & (hh > -0.03) & (S.line(G) > 0.004) & (G[:, 1] > S.c[1] - 0.06)).reshape(n); F = np.maximum(F, ins); F = np.maximum(F, ndimage.binary_closing(F > 0.3, iterations=2)); F = ndimage.gaussian_filter(F, 0.9); V, T = nets(F, 0.42, lo, h)
    import meshops as mo; q = tris / len(T); u = np.zeros((len(T), 3, 2)); V2, T2, _ = mo.decimate(V, T, u, q); N = normals(V2, T2); V2 = V2 - N * 0.0045; r, t, az = S.ta(V2); e = np.maximum(S.ta(P)[0].max(), 0.2); y = np.clip((V2[:, 1] - P[:, 1].min()) / (np.ptp(P[:, 1]) + 1e-6), 0, 1)
    k = np.abs(((az / (2 * math.pi) + 0.5) * 7) % 2 - 1); uv = np.stack([(7.04 + 0.92 * k) / STRIPS, 0.03 + 0.94 * y], 1); return dict(p=V2, n=N, uv=uv, ao=0.72 + 0.28 * st(0.1, 0.8, y), ix=T2, wt=wt(V2))

# ───────── запись ─────────
def pack(g):
    n = len(g['p']); W = g['wt']; i4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, i4, 1); w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255).astype(int); w4[:, 0] += 255 - w4.sum(1); big = n > 65535
    nr = np.concatenate([np.round(unit(g['n']) * 127), np.round(np.clip(g['ao'], 0, 1) * 127)[:, None]], 1).astype(np.int8); q = b''.join([np.concatenate([np.round(g['p'] * 16000), np.zeros((n, 1))], 1).astype(np.int16).tobytes(), nr.tobytes(), np.round(np.clip(g['uv'], 0, 1) * 65535).astype(np.uint16).tobytes(), i4.astype(np.uint8).tobytes(), w4.astype(np.uint8).tobytes(), g['ix'].reshape(-1).astype(np.uint32 if big else np.uint16).tobytes()]); return q, n, g['ix'].size, int(big)
def rebuild(b, drop, new):
    B = bytearray(); P = {}
    for k, m in b.P.items():
        if k in drop: continue
        L = []
        for o, n, c, big in m['lods']: d = b.B[o:o + n * 24 + c * (4 if big else 2)]; L.append([len(B), n, c, big]); B += d; B += b'\0' * (-len(B) % 4)
        P[k] = {**m, 'lods': L}
    for k, (meta, lods) in new.items():
        L = []
        for g in lods: d, n, c, big = pack(g); L.append([len(B), n, c, big]); B += d; B += b'\0' * (-len(B) % 4)
        P[k] = {**meta, 'lods': L}
    b.B, b.M['parts'], b.P = B, P, P

# ───────── причёски ─────────
class Cut:
    """общее для всех причёсок одной головы"""
    def __init__(s, b, sx, seed=1):
        s.b, s.S, s.sx, s.rng = b, Skull(b, sx), sx, np.random.default_rng(seed); s.I = {n: i for i, n in enumerate(b.N)}; s.c = s.S.c
    def z(s, p): return p[:, 2] - s.c[2]
    def y(s, p): return p[:, 1] - s.c[1]
    def tan(s, v, N): v = np.broadcast_to(np.asarray(v, float), N.shape); return unit(v - N * dot(v, N))
    def back(s, N): return s.tan((0, 0, 1), N)
    def down(s, N): return s.tan((0, -1, 0), N)
    def side(s, N): return s.tan((1, 0, 0), N)
    def head(s, p): W = np.zeros((len(p), len(s.b.N))); W[:, s.I['head']] = 1; return W
    def fall(s, p):
        """длинные волосы: сверху едут за головой, ниже плеч за спиной"""
        W = np.zeros((len(p), len(s.b.N))); k = st(s.c[1] - 0.10, s.c[1] - 0.24, p[:, 1]); n = 0.35 * st(s.c[1] - 0.04, s.c[1] - 0.12, p[:, 1]) * (1 - k); W[:, s.I['head']] = 1 - k - n; W[:, s.I['neck']] = n; W[:, s.I['chest']] = k; return W
    def yaw(s, v, N, a): return v * np.cos(a)[:, None] + np.cross(N, v) * np.sin(a)[:, None]
    def ao(s, P, lay, root=0.5):
        """в глубине темнее, у корня темнее, прядь на прядь не похожа"""
        n, m = P.shape[:2]; t = np.linspace(0, 1, m)[None]; return np.clip((0.5 + 0.5 * np.clip(lay, 0, 1))[:, None] * (root + (1 - root) * st(0.0, 0.35, t)) * s.rng.uniform(0.82, 1.12, (n, 1)), 0.12, 1)
    def rim(s, r, lay, e=None):
        """у самой границы волосы редкие и тонкие: их ленты уже и лежат ниже"""
        k = (s.S.line(r) if e is None else e) < 0.0072 * s.rng.uniform(0.7, 1.3, len(r)); return np.where(k, lay * 0.3, lay), k
    def strips(s, lay, wild=0.03, edge=None):
        q = s._strips(lay, wild); return q if edge is None else np.where(edge, s.rng.choice([3, 4, 5, 5, 6], len(lay)), q)
    def _strips(s, lay, wild=0.03): r = s.rng.random(len(lay)); k = np.where(lay < 0.45, s.rng.integers(0, 2, len(lay)), np.where(r < 0.5, s.rng.integers(0, 3, len(lay)), s.rng.integers(3, 5, len(lay)))); return np.where(s.rng.random(len(lay)) < wild, 6, np.where((lay > 0.9) & (r > 0.6), 5, k))

    # каждая причёска: метод, который для густоты gap и ширины kw отдаёт список лент
    def slick(s, gap, kw, seg):
        """зачёс назад"""
        S, g = s.S, s.rng; r = S.roots(gap, g); n = len(r); lay, ed = s.rim(r, g.random(n)); f = st(-0.03, -0.085, s.z(r)); e = S.line(r); L = 0.052 + 0.03 * f + 0.012 * g.random(n) - 0.02 * st(0.03, 0.08, s.z(r)); L = L * (0.35 + 0.65 * np.maximum(st(0.0, 0.03, e), f)); a = g.normal(size=n) * 0.10; hi = 0.002 + 0.0065 * lay + 0.007 * f * lay
        go = lambda p, N, t: s.yaw(unit(s.back(N) * (1 - 0.95 * st(-0.005, 0.055, s.z(p)))[:, None] + s.down(N) * (0.12 + 0.55 * st(0.045, 0.07, np.abs(p[:, 0])) + st(-0.005, 0.05, s.z(p)))[:, None]), N, a) + N * (0.55 * f * (1 - t) ** 2 * lay)[:, None]
        P = grow(S, r, L, seg, go, lambda t: 0.0012 + hi * st(0, 0.3, t) * (1 - 0.35 * t)); return [cards(S, P, kw * (0.8 + 0.4 * g.random(n)) * np.where(ed, 0.6, 1), s.strips(lay, 0.03, ed), g, s.ao(P, np.where(ed, 0.8, lay)), 0.18, wt=s.head)]
    def crop(s, gap, kw, seg):
        """коротко, верх с текстурой вперёд, виски сходят на нет"""
        S, g = s.S, s.rng; r = S.roots(gap, g, crown=np.array([0, S.top, s.c[2] + 0.02])); n = len(r); lay = g.random(n); e = S.line(r); top = st(0.028, 0.055, s.y(r)); L = (0.007 + 0.010 * st(0.0, 0.045, e)) * (1 - top) + top * (0.030 + 0.012 * g.random(n)); a = g.normal(size=n) * (0.22 + 0.4 * top)
        go = lambda p, N, t: s.yaw(unit(-s.back(N) * (top * (1.15 - 0.9 * st(0.0, 0.05, s.z(p))))[:, None] + s.down(N) * (1.05 - 0.95 * top)[:, None] + s.back(N) * (0.35 * (1 - top))[:, None] + s.down(N) * (top * st(0.0, 0.05, s.z(p)))[:, None]), N, a) + N * ((0.35 + 0.75 * top * lay) * (1 - t))[:, None]
        P = grow(S, r, L, seg, go, lambda t: 0.001 + (0.0015 + top * 0.011 * lay) * st(0, 0.4, t)); return [cards(S, P, kw * (0.62 + 0.38 * top) * (0.8 + 0.4 * g.random(n)), s.strips(lay), g, s.ao(P, 0.3 + 0.7 * lay), 0.35, wt=s.head)]
    def part(s, gap, kw, seg, x0=0.028, long=1.0):
        """косой пробор"""
        S, g = s.S, s.rng; r = S.roots(gap, g, lambda p: np.abs(p[:, 0] - x0) + 0.02 * (p[:, 2] - s.c[2] > 0.03) > 0.0022); n = len(r); lay, ed = s.rim(r, g.random(n)); e = S.line(r); big = r[:, 0] < x0; f = st(-0.02, -0.085, s.z(r)); hi = st(0.02, 0.055, s.y(r))
        L = np.where(big, 0.062 + 0.018 * f, 0.040) * (0.42 + 0.58 * hi) * (0.4 + 0.6 * st(0, 0.03, e)) * g.uniform(0.85, 1.15, n) * long; a = g.normal(size=n) * 0.12; sg = np.where(big, -1.0, 1.0); w = st(0.015, 0.05, s.z(r))
        go = lambda p, N, t: s.yaw(unit(s.side(N) * (sg * (1 - w) * (0.95 - 0.55 * st(0.045, 0.075, np.abs(p[:, 0]))))[:, None] + s.back(N) * ((0.55 + 0.35 * f) * (1 - w))[:, None] + s.down(N) * (0.15 + 0.9 * w + 0.6 * st(0.05, 0.075, np.abs(p[:, 0])))[:, None]), N, a) + N * ((0.25 + 0.8 * f * big * lay) * (1 - t) ** 2)[:, None]
        P = grow(S, r, L, seg, go, lambda t: 0.0012 + (0.002 + (0.006 + 0.009 * f * big) * lay * (0.35 + 0.65 * hi)) * st(0, 0.3, t) * (1 - 0.3 * t)); return [cards(S, P, kw * (0.7 + 0.3 * hi) * (0.8 + 0.4 * g.random(n)) * np.where(ed, 0.6, 1), s.strips(lay, 0.03, ed), g, s.ao(P, np.where(ed, 0.8, lay)), 0.2, wt=s.head)]
    def messy(s, gap, kw, seg, L0=0.062):
        """средняя длина, растрёпанные, чёлка набок и не лезет в глаза"""
        S, g = s.S, s.rng; cw = np.array([0.012, S.top - 0.004, s.c[2] + 0.05]); r = S.roots(gap, g, crown=cw); n = len(r); lay = g.random(n); e = S.line(r); L = (L0 + 0.014 * g.random(n)) * (0.5 + 0.5 * st(0, 0.035, e)) * (0.62 + 0.38 * st(0.01, 0.06, s.y(r))); a = g.normal(size=n) * 0.30; ph = g.uniform(0, 6.28, n)
        def go(p, N, t): w = s.tan(p - cw, N); fr = st(-0.03, -0.08, s.z(p)) * st(0.01, 0.05, s.y(p)); return s.yaw(unit(w + s.side(N) * (-1.1 * fr)[:, None] + s.down(N) * 0.35), N, a + 0.35 * np.sin(ph + t * 4)) + N * (0.5 * (1 - t) * lay)[:, None]
        P = grow(S, r, L, seg, go, lambda t: 0.0015 + (0.003 + 0.013 * lay) * st(0, 0.35, t) * (1 - 0.25 * t)); k = lambda p: (s.z(p) < -0.055) & (s.y(p) < 0.030); P, ok = cut(P, k); lay = lay[ok]; n = len(P); return [cards(S, P, kw * (0.75 + 0.45 * g.random(n)), s.strips(lay, 0.04), g, s.ao(P, lay), 0.35, wt=s.head)]
    def curly(s, gap, kw, seg, L0=0.045):
        """кудри: прядь закручена"""
        S, g = s.S, s.rng; seg = max(6, seg * 2); r = S.roots(gap * 1.05, g, crown=np.array([0, S.top, s.c[2] + 0.02])); n = len(r); lay = g.random(n); e = S.line(r); top = st(0.0, 0.05, s.y(r)); L = (0.016 + L0 * top * (0.7 + 0.5 * g.random(n))) * (0.5 + 0.5 * st(0, 0.03, e)); cw = np.array([0, S.top, s.c[2] + 0.03]); a = g.normal(size=n) * 0.5
        go = lambda p, N, t: s.yaw(unit(s.tan(p - cw, N) + s.down(N) * 0.3), N, a) * (0.5 + 0.5 * t) + N * (0.9 * (1 - t) ** 1.2 * (0.3 + 0.7 * lay))[:, None]
        P = grow(S, r, L, seg, go, lambda t: 0.002 + (0.004 + 0.020 * lay * top) * st(0, 0.4, t)); T = unit(np.gradient(P, axis=1)); N = S.n(P.reshape(-1, 3)).reshape(P.shape); B = unit(np.cross(T, N)); q = np.linspace(0, 1, P.shape[1])[None] * (L / 0.0155)[:, None] * 6.28 + g.uniform(0, 6.28, (n, 1)); R = (0.0034 * st(0, 0.25, np.linspace(0, 1, P.shape[1])))[None, :, None]; P = P + (B * np.cos(q)[..., None] + N * np.sin(q)[..., None]) * R
        return [cards(S, P, kw * 0.72 * (0.8 + 0.4 * g.random(n)), s.strips(lay), g, s.ao(P, lay, 0.4), 0.7, wt=s.head)]
    def tie(s, r, T, lay, gap, kw, seg, wild=0.02, ed=None):
        """волосы собраны к одной точке"""
        S, g = s.S, s.rng; n = len(r); d = np.linalg.norm(r - T, axis=1); a = g.normal(size=n) * 0.05; go = lambda p, N, t: s.yaw(s.tan(T - p, N), N, a * (1 - t)); near = lambda t: 0.0012 + (0.0014 + 0.0055 * lay) * st(0, 0.3, t) + 0.004 * t * lay
        P = grow(S, r, d * 1.32 + 0.004, seg * 3, go, near, 0.2, fine=1); P, ok = cut(P, lambda p: np.linalg.norm(p - T, axis=1) < 0.0135, 0.02); ed = np.zeros(n, bool) if ed is None else ed; lay, ed = lay[ok], ed[ok]; i = np.linspace(0, P.shape[1] - 1, seg + 2).round().astype(int); P = P[:, i]; n = len(P); return cards(S, P, kw * (0.8 + 0.4 * g.random(n)) * np.where(ed, 0.6, 1), s.strips(lay, wild, ed), g, s.ao(P, 0.35 + 0.65 * np.where(ed, 0.8, lay), 0.75), 0.12, prof=lambda t: 1.05 - 0.45 * t, wt=s.head)
    def ball(s, T, up, R, kw, seg, num, tails=5):
        """пучок: пряди намотаны на узел, кончики торчат"""
        S, g = s.S, s.rng; up = unit(np.asarray(up, float)); e1 = unit(np.cross(up, (1, 0, 0.01))); e2 = np.cross(up, e1); C = T + up * R * 0.62; n = num; lay = g.random(n); m = seg + 4; t = np.linspace(0, 1, m); tilt = g.normal(size=n) * 0.42; az = g.uniform(0, 6.28, n); ax = unit(up * np.cos(tilt)[:, None] + (e1 * np.cos(az)[:, None] + e2 * np.sin(az)[:, None]) * np.sin(tilt)[:, None]); u = unit(np.cross(ax, up + e1 * 0.01 + g.normal(size=(n, 3)) * 0.2)); v = np.cross(ax, u); off = g.uniform(-0.78, 0.78, n); sp = g.uniform(2.6, 4.4, n) * np.where(g.random(n) < 0.85, 1, -1); th = az[:, None] + sp[:, None] * t[None]; o = off[:, None] + 0.25 * np.sin(t * 3)[None] * g.normal(size=(n, 1)); o = np.clip(o, -0.92, 0.92); rr = R * (0.90 + 0.12 * lay)[:, None]; P = C + (ax[:, None] * (o * 0.88)[..., None] + (u[:, None] * np.cos(th)[..., None] + v[:, None] * np.sin(th)[..., None]) * np.sqrt(1 - o ** 2)[..., None]) * rr[..., None]
        N = unit(P - C); A = np.clip((0.55 + 0.45 * lay)[:, None] * (0.55 + 0.45 * st(-0.9, 0.2, (N * up).sum(-1))) * g.uniform(0.8, 1.15, (n, 1)), 0, 1); L = [cards(S, P, kw * (0.75 + 0.4 * g.random(n)), g.integers(0, 3, n), g, A, 0.15, prof=lambda t: 0.6 + 0.5 * np.sin(t * 3.14), N=N, wt=s.head)]
        if tails: k = tails; d = unit(g.normal(size=(k, 3)) + up * 0.7); q = C + d * R * 0.9; m2 = 5; tt = np.linspace(0, 1, m2)[None, :, None]; w = unit(np.cross(d, g.normal(size=(k, 3)))); P = q[:, None] + d[:, None] * tt * g.uniform(0.006, 0.014, (k, 1, 1)) + w[:, None] * tt ** 1.5 * g.uniform(0.010, 0.024, (k, 1, 1)); L.append(cards(S, P, kw * 0.8, g.integers(5, 7, k), g, np.full(P.shape[:2], 0.9), 0.5, N=unit(P - C), wt=s.head))
        return L
    def knot(s, gap, kw, seg):
        """герой: бока выбриты, верх стянут в пучок на макушке"""
        S, g = s.S, s.rng; T = np.array([0, S.top + 0.001, s.c[2] + 0.062]); T = T - S.n(T[None])[0] * (S.h(T[None])[0] - 0.006); f = lambda p: (s.y(p) > 0.047 + 0.004 * np.sin(p[:, 2] * 60)) | ((np.abs(p[:, 0]) < 0.050) & (s.z(p) < -0.05)); r = S.roots(gap * 0.92, g, f); lay, ed = s.rim(r, g.random(len(r)), np.where((np.abs(r[:, 0]) < 0.050) & (s.z(r) < -0.05), S.line(r), s.y(r) - 0.047)); up = unit(np.array([0, 0.9, 0.42])); return [s.tie(r, T, lay, gap, kw, seg, 0.03, ed)] + s.ball(T, up, 0.0285, kw * 1.05, seg, int(130 * (0.0072 / gap) ** 2) + 26)

    def beard(s, gap, kw, seg):
        """борода с усами: корни прямо на коже лица, губы свободны"""
        g = s.rng; q = s.b.get('m_head0'); p, ix = q['p'], q['ix']; T = BVHTree.FromPolygons(p.tolist(), ix.tolist(), all_triangles=True); a, b, c = p[ix[:, 0]], p[ix[:, 1]], p[ix[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1) / 2; near = np.abs((a + b + c)[:, 1] / 3 - s.c[1] + 0.05) < 0.075; ar = ar * near; k = int(ar.sum() / gap ** 2); i = g.choice(len(ix), k, p=ar / ar.sum()); u, v = g.random(k), g.random(k); f = u + v > 1; u, v = np.where(f, 1 - u, u), np.where(f, 1 - v, v); r = a[i] * (1 - u - v)[:, None] + b[i] * u[:, None] + c[i] * v[:, None]
        x, y, z = np.abs(r[:, 0]), s.y(r), s.z(r); jaw = (y < np.interp(z, [-0.095, -0.08, -0.065, -0.045, -0.02], [-0.0525, -0.052, -0.047, -0.030, 0.012])) & (y > np.interp(z, [-0.09, -0.05, -0.03, 0.0], [-0.110, -0.114, -0.110, -0.072])) & (z < -0.016 + 0.004 * np.sin(y * 300)) & (n[i][:, 1] / (np.linalg.norm(n[i], axis=1) + 1e-12) < 0.75)
        lips = (x < 0.0275) & (y > -0.0755 + 0.004 * (x < 0.007)) & (y < -0.0540); stash = (x < 0.033) & (y < -0.0462 - 0.10 * np.maximum(x - 0.018, 0)) & (y > -0.0545) & (z < -0.070); m = (jaw & ~lips & ~((x < 0.03) & (y > -0.0545))) | stash; r = r[m]; x, y, z = x[m], y[m], z[m]; st1 = stash[m]; n = len(r); lay = g.random(n)
        chin = st(-0.05, -0.08, z) * st(-0.06, -0.09, y); L = np.where(st1, 0.0085, 0.0095 + 0.007 * chin) * g.uniform(0.75, 1.2, n); A = g.normal(size=n) * 0.22; sgn = np.sign(r[:, 0]); P = np.zeros((n, seg + 1, 3)); P[:, 0] = r; pos = r.copy(); NN = np.zeros((n, seg + 1, 3))
        for j in range(seg + 1):
            N = np.array([list(T.find_nearest(Vector(w))[1]) for w in pos]); N = np.where(dot(N, pos - (s.c + [0, -0.03, 0.03])) < 0, -N, N); NN[:, j] = N
            if j == seg: break
            d = np.where(st1[:, None], s.tan(np.stack([sgn * 0.8, np.full(n, -1.0), np.zeros(n)], 1), N), s.tan(np.stack([np.zeros(n), np.full(n, -1.0), np.full(n, -0.25)], 1), N)); t = j / seg; pos = pos + unit(s.yaw(d, N, A) + N * (0.42 * (1 - 0.6 * t) * (0.5 + 0.8 * lay))[:, None]) * (L / seg)[:, None]; P[:, j + 1] = pos
        return [cards(s.S, P, kw * (0.8 + 0.4 * g.random(n)), g.choice([3, 5, 5, 5, 6] if seg > 1 else [0, 1, 3], n), g, s.ao(P, 0.45 + 0.55 * lay, 0.7), 0.4, N=NN, wt=s.head)]

    # женские
    def hangs(s, gap, kw, seg, L0, x0=0.0, wave=0.0, vol=1.0, tip=None, front=0.10, chin=None):
        """распущенные: от пробора по бокам и вниз, у лица расходятся, на плечах лежат поверх одежды"""
        S, g = s.S, s.rng; r = np.concatenate([S.roots(gap, g, lambda p: np.abs(p[:, 0] - x0) + 0.03 * (p[:, 2] - s.c[2] > 0.035) > 0.0012), s.seam(x0, gap)]); n = len(r); lay, ed = s.rim(r, g.random(n)); sg = np.where(r[:, 0] < x0, -1.0, 1.0); a = g.normal(size=n) * 0.07; az = np.arctan2(r[:, 0], r[:, 2] - s.c[2]); ph = np.round(az * 3.2) * 1.7 + g.normal(size=n) * 0.5
        fr = st(-0.02, -0.075, s.z(r)); lead = (fr > 0.40) & (g.random(n) < front * 7); L = L0 * (0.90 + 0.2 * g.random(n)) * np.where(ed, 0.8, 1); flat = 1 - 0.55 * st(0.05, 0.10, s.y(r)); need = lambda t: 0.002 + (0.003 + 0.011 * lay * vol * (flat + (1 - flat) * st(0.2, 0.4, t))) * st(0, 0.16, t)
        def go(p, N, t):
            top = st(-0.005, 0.045, s.y(p)); w = st(0.03, 0.075, s.z(p)); v = s.side(N) * (sg * top * (1.0 - 0.8 * w))[:, None] + s.back(N) * (0.55 * top * (0.4 + 0.6 * fr))[:, None] + s.down(N) * (0.22 * top + 0.5 * w)[:, None] + np.array([0, -1.0, 0]) * (1 - top)[:, None]
            face = st(0.03, 0.0, s.y(p)) * st(-0.045, -0.075, s.z(p)); v = v + np.stack([sg * 1.2, 0 * sg, 0.9 + 0 * sg], 1) * (face * st(0.088, 0.066, np.abs(p[:, 0])))[:, None]  # не на лицо
            low = st(0.03, -0.04, s.y(p)); fw = np.where(lead, 1.0, 0.0); xt = 0.060 + 0.026 * lay + 0.032 * st(-0.15, -0.28, s.y(p)) * (1 - fw); zt = np.where(lead, -0.130, 0.085)  # мимо плеч: передние пряди на грудь, остальные за спину
            v = v + np.stack([-np.sign(p[:, 0]) * np.clip((np.abs(p[:, 0]) - xt) / 0.025, 0, 1.0), 0 * sg, np.clip((zt - p[:, 2]) / 0.05, -1.0, 0.85)], 1) * low[:, None]
            if wave: v = v + np.stack([np.sin(ph + t * L0 * 62), 0 * ph, np.cos(ph + t * L0 * 62)], 1) * (wave * st(0.15, 0.5, t))
            if tip is not None: v = v - N * (tip * st(0.72, 1.0, t))
            return s.yaw(v, N, a * top)
        P = grow(S, r, L, seg, go, need, 0.45, 0.020 + 0.010 * vol, 0.003 + 0.003 * vol, 1.3)
        if chin is not None: P, ok = cut(P, lambda p: s.y(p) < chin, 0.05); lay, ed = lay[ok], ed[ok]; n = len(P); r = r[ok]
        w = kw * (0.95 + 0.5 * g.random(n)) * np.where(ed, 0.55, 1); return [cards(S, P, w, s.strips(lay, 0.03, ed), g, s.ao(P, lay, 0.6), 0.14, prof=lambda t: 0.75 + 0.75 * st(0.05, 0.5, t) - 0.25 * st(0.8, 1, t), wt=s.fall)]
    def seam(s, x0, gap):
        """ряд корней вдоль пробора, чтобы он был тонким"""
        g = s.rng; k = int(0.115 / (gap * 0.42)); z = np.linspace(-0.088, 0.035, k) + g.normal(size=k) * 0.001; p = np.stack([np.full(k, x0) + np.where(np.arange(k) % 2, 0.0022, -0.0022), np.full(k, s.c[1] + 0.10), s.c[2] + z], 1); [p.__isub__(s.S.n(p) * s.S.h(p)[:, None]) for _ in range(3)]; return p[s.S.line(p) > 0]
    def long(s, gap, kw, seg): return s.hangs(gap * 1.5, kw * 1.75, seg * 2 + 2, 0.42)
    def wave(s, gap, kw, seg): return s.hangs(gap * 1.5, kw * 1.65, seg * 3, 0.42, 0.024, 0.55, 1.5)
    def bob(s, gap, kw, seg): return s.hangs(gap * 1.25, kw * 1.4, seg * 2, 0.23, 0.022, 0.0, 1.35, 0.55, 0.0, -0.105)
    def low(s, gap, kw, seg): return s.hangs(gap * 1.6, kw * 1.75, seg * 2 + 2, 0.40, 0.0, 0.0, 0.12)
    def under(s, gap, kw, seg):
        """виски и затылок из-под кепки или фуражки"""
        S, g = s.S, s.rng; r = S.roots(gap * 0.85, g, lambda p: s.y(p) < 0.064); n = len(r); lay, ed = s.rim(r, g.random(n)); L = 0.012 + 0.008 * st(0, 0.03, S.line(r)); a = g.normal(size=n) * 0.2; go = lambda p, N, t: s.yaw(unit(s.down(N) + s.back(N) * 0.45), N, a) + N * 0.3 * (1 - t)
        P = grow(S, r, L, seg - 1, go, lambda t: 0.001 + 0.0022 * lay * st(0, 0.4, t)); return [cards(S, P, kw * 0.62 * (0.8 + 0.4 * g.random(n)) * np.where(ed, 0.7, 1), s.strips(lay, 0.02, ed), g, s.ao(P, 0.4 + 0.6 * lay), 0.3, wt=s.head)]
    def tail(s, gap, kw, seg, T, R=0.0145, L0=0.30):
        """хвост: от резинки назад и вниз"""
        S, g = s.S, s.rng; n = int(95 * (0.0072 / gap) ** 1.4) + 14; lay = g.random(n); a = g.uniform(0, 6.28, n); q = np.sqrt(g.random(n)); r = T + np.stack([np.cos(a) * q * R, np.sin(a) * q * R * 0.7, np.zeros(n) + 0.004], 1); d = np.stack([np.cos(a) * q * 0.32, np.sin(a) * q * 0.25, np.ones(n)], 1); m = seg * 3 + 1; P = np.zeros((n, m, 3)); P[:, 0] = r; p = r; L = L0 * g.uniform(0.82, 1.08, n)
        for k in range(1, m): t = k / (m - 1); v = unit(d * (1 - st(0.0, 0.30, t)) + np.array([0, -1.0, 0.10]) + np.stack([np.cos(a), 0 * a, np.sin(a)], 1) * (q * 0.10 * (1 - 1.6 * t))[:, None]); p = p + v * (L / (m - 1))[:, None]; e, i = S.tr.query(p); sd = ((p - S.bp[i]) * S.bn[i]).sum(1); p = p + S.bn[i] * (np.clip(0.030 - sd, 0, 0.03) * (e < 0.08))[:, None]; P[:, k] = p
        ctr = P.mean(0, keepdims=True); N = unit(P - ctr + np.array([0, 0, 0.012])); return cards(S, P, kw * 1.5 * (0.8 + 0.4 * g.random(n)), s.strips(lay, 0.05), g, np.clip(s.ao(P, 0.3 + 0.7 * q, 0.8), 0, 1), 0.3, prof=lambda t: 0.7 + 0.6 * st(0, 0.4, t) - 0.3 * st(0.75, 1, t), N=N, wt=s.fall)
    def gather(s, gap, kw, seg, T, wild=0.02): S, g = s.S, s.rng; r = S.roots(gap * 0.95, g); lay, ed = s.rim(r, g.random(len(r))); return s.tie(r, T, lay, gap, kw, seg, wild, ed)
    def pony(s, gap, kw, seg): S = s.S; T = np.array([0, s.c[1] + 0.052, s.c[2] + 0.12]); T = T - S.n(T[None])[0] * (S.h(T[None])[0] - 0.010); return [s.gather(gap, kw, seg, T), s.tail(gap, kw, seg, T)]
    def bun(s, gap, kw, seg): S = s.S; T = np.array([0, s.c[1] + 0.085, s.c[2] + 0.085]); T = T - S.n(T[None])[0] * (S.h(T[None])[0] - 0.006); return [s.gather(gap, kw, seg, T, 0.04)] + s.ball(T, S.n(T[None])[0], 0.033, kw * 1.1, seg, int(150 * (0.0072 / gap) ** 2) + 30, 7)
    def pixie(s, gap, kw, seg): return s.messy(gap, kw, seg, 0.052)

STYLES = {'m': ('slick', 'crop', 'part', 'messy', 'curly', 'knot', 'under', 'beard'), 'f': ('long', 'wave', 'bob', 'pony', 'bun', 'pixie', 'curly', 'low')}
LOD = ((0.0072, 0.0105, 4), (0.0125, 0.0185, 3))  # густота, ширина ленты, шагов
def style(b, sx, name, seed=3, only=None):
    if name == 'beard': L = [join(Cut(b, sx, seed).beard(*q)) for q in ((0.0031, 0.0085, 2), (0.0056, 0.0115, 2), (0.0085, 0.0125, 1))]; print(name, [len(g['ix']) for g in L], 'треугольников', flush=True); return L
    L = []; full = None
    for i, (gap, kw, seg) in enumerate(LOD): c = Cut(b, sx, seed); g = join(getattr(c, name)(gap, kw, seg)); full = g if i == 0 else full; L.append(g)
    L.append(shell(c.S, full, 460 if name in ('long', 'wave', 'low') else 300, c.fall if sx == 'f' else c.head)); print(name, [len(g['ix']) for g in L], 'треугольников', flush=True); return L
def apply(src, dst=None, only=None):
    b = Bin(src); dst = dst or src; old = [k for k in b.P if '_h_' in k]; b.M['layers']['hair'] = ['brows', 'cards']; k = b.M['layers']['hair'].index('cards'); new = {}
    if not os.path.exists(f'{dst}/hair/cards.webp'): atlas(f'{dst}/hair/cards.webp')
    for sx in 'mf':
        for n in STYLES[sx]:
            if not only or n in only: new[f'{sx}_h_{n}'] = (dict(sex=sx, slot='beard' if n == 'beard' else 'hair', mat='hair', layer=k), style(b, sx, n))
    for k, m in b.P.items():
        if '_head' in k: q = Skull(b, k[0], int(k[6:]), False); m['o'] = [round(float(v), 5) for v in q.o]; m['skull'] = q.grid()
    rebuild(b, set(new) | set(old), new); open(f'{dst}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{dst}/people.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__': apply(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None, sys.argv[3].split(',') if len(sys.argv) > 3 else None)
