# Бронзовые фигуры из тех же людей: ставим в позу, одеваем в плащ, спекаем одежду, волосы и тело в один отлитый кусок.
# python statues.py ../../assets/people ../../assets/statues.bin [имя ...]  (с именами только картинка для проверки в папку OUT)
# После него: node statlod.mjs ../../assets/statues.bin (упрощённые копии для дальних планов)
import sys, os, json, struct, numpy as np
from concurrent.futures import ProcessPoolExecutor
from scipy import ndimage as nd, fft
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import reshape as RS
from hair import nets
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-9)
def rot(ax, deg): a = np.radians(deg); x, y, z = unit(ax); c, s = np.cos(a), np.sin(a); C = 1 - c; return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def aim(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); n = np.linalg.norm(v); return np.eye(3) if n < 1e-7 else rot(v, np.degrees(np.arctan2(n, a @ b)))
eul = lambda e: rot((0, 1, 0), e[1]) @ rot((1, 0, 0), e[0]) @ rot((0, 0, 1), e[2])
NEXT = dict(armL="foreL", foreL="handL", handL="fingL", fingL="tipL", armR="foreR", foreR="handR", handR="fingR", fingR="tipR", legL="shinL", shinL="footL", legR="shinR", shinR="footR", footL="toeL", footR="toeR", clavL="armL", clavR="armR")
class Rig:
    def __init__(s, b, sx, pose):
        s.b, s.sx, J, M = b, sx, b.joints(sx), b.M; s.N = M["bones"]; s.J = np.array([J[n] for n in s.N]); s.R, s.T = [], []
        for i, n in enumerate(s.N):
            p = M["par"][i]; Rp = s.R[p] if p >= 0 else np.eye(3); s.T.append(s.J[i] + np.array(pose.get("move", (0, 0, 0))) if p < 0 else s.T[p] + Rp @ (s.J[i] - s.J[p])); v = pose.get(n)
            if v is None: R = Rp
            elif n in NEXT and len(v) >= 3 and n[:4] != "clav": # куда смотрит кость; четвёртое число — поворот вокруг неё
                d = Rp @ (s.J[s.N.index(NEXT[n])] - s.J[i]); R = aim(d, v[:3]) @ Rp
                if len(v) > 3: R = rot(v[:3], v[3]) @ R
            else: R = Rp @ eul(v)
            s.R.append(R)
        s.R, s.T = np.array(s.R), np.array(s.T)
    def at(s, n, off=(0, 0, 0)): i = s.N.index(n); return s.T[i] + s.R[i] @ np.asarray(off, float)
    def skin(s, pid, grow=0.0):
        r = s.b.get(pid); W = s.b.weights(r); W /= W.sum(1, keepdims=True) + 1e-9; p = r["p"] + (RS.normals(r["p"], r["ix"]) * grow if grow else 0); q = np.zeros_like(p)
        for i in range(len(s.N)):
            m = W[:, i] > 1e-4
            if m.any(): q[m] += W[m, i:i + 1] * ((p[m] - s.J[i]) @ s.R[i].T + s.T[i])
        return q, r["ix"]
# ───────── простые тела ─────────
def tube(P, r, n=12, flat=1.0, side=(1, 0, 0)):
    P = np.asarray(P, float); r = np.broadcast_to(r, len(P)).astype(float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.unique(np.r_[L, np.linspace(0, L[-1], int(L[-1] / .03) + 2)]); P, r = np.stack([np.interp(t, L, P[:, i]) for i in range(3)], 1), np.interp(t, L, r); V, F = [], []
    for i, c in enumerate(P):
        d = unit(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); u = unit(np.cross(d, side) if abs(d @ unit(side)) < 0.95 else np.cross(d, (0, 0, 1))); w = np.cross(d, u)
        for k in range(n): a = 2 * np.pi * k / n; V.append(c + (u * np.cos(a) + w * np.sin(a) * flat) * r[i])
    for i in range(len(P) - 1):
        for k in range(n): a, b, c, d = i * n + k, i * n + (k + 1) % n, (i + 1) * n + k, (i + 1) * n + (k + 1) % n; F += [(a, b, d), (a, d, c)]
    o = len(V); V += [P[0], P[-1]]; e = (len(P) - 1) * n
    for k in range(n): F += [(o, (k + 1) % n, k), (o + 1, e + k, e + (k + 1) % n)]
    return np.array(V), np.array(F)
def split(V, F, e=.05):
    while np.linalg.norm(V[F] - V[F[:, [1, 2, 0]]], axis=2).max() > e: n = len(V); M = np.concatenate([(V[F[:, i]] + V[F[:, (i + 1) % 3]]) / 2 for i in range(3)]); m = len(F); a, b, c = n + np.arange(m), n + m + np.arange(m), n + 2 * m + np.arange(m); V = np.concatenate([V, M]); F = np.concatenate([np.c_[F[:, 0], a, c], np.c_[F[:, 1], b, a], np.c_[F[:, 2], c, b], np.c_[a, b, c]])
    return V, F
def box(c, size, R=np.eye(3)):
    s = np.array(size) / 2; V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s @ R.T + np.array(c); return split(V, np.array([(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)]))
def ball(c, r, n=14):
    V = [[np.cos(a) * np.sin(t), np.cos(t), np.sin(a) * np.sin(t)] for t in np.linspace(0, np.pi, n) for a in np.linspace(0, 2 * np.pi, 2 * n, endpoint=False)]; m = 2 * n; F = []
    for i in range(n - 1):
        for k in range(m): a, b, c2, d = i * m + k, i * m + (k + 1) % m, (i + 1) * m + k, (i + 1) * m + (k + 1) % m; F += [(a, b, d), (a, d, c2)]
    return np.array(V) * r + np.array(c), np.array(F)
# ───────── накидка: висит с самого широкого места, вниз складки глубже ─────────
def cloak(pts, y0, y1, a0=-180, a1=180, flare=0.05, fold=0.02, n=9, seed=1, c=None, gap=0.02, k0=1.0):
    g = np.random.default_rng(seed); A = np.radians(np.arange(a0, a1 + 0.1, 3.0)); Y = np.arange(y0, y1 - 1e-6, -0.02); c = np.array([pts[:, 0].mean(), pts[:, 2].mean()]) if c is None else np.array(c); d = pts[:, [0, 2]] - c; an, rr = np.arctan2(d[:, 0], d[:, 1]), np.linalg.norm(d, axis=1); H = np.zeros((len(Y), len(A)))
    for i, y in enumerate(Y):
        m = np.abs(pts[:, 1] - y) < 0.03
        for j, a in enumerate(A):
            e = np.abs((an[m] - a + np.pi) % (2 * np.pi) - np.pi); k = e < 0.16; H[i, j] = (rr[m][k] * np.cos(e[k])).max() if k.any() else 0
    H = np.maximum.accumulate(H, 0); H = nd.gaussian_filter(H, (1.5, 2.2)); t = (y0 - Y)[:, None] / max(0.2, y0 - y1); ph = g.uniform(0, 6.3, 4)
    if y0 > 1.42 * k0: H = np.minimum(H, .075 + (y0 - Y)[:, None] * 2.7)
    pipe = lambda x: 1 - 2 * np.abs(np.sin(x / 2)) ** .75; w = pipe(A * n + ph[0] + .5 * np.sin(A * 2 + ph[3])) * .85 + pipe(A * n * 1.63 + ph[1]) * .35 + np.sin(A * 2 + ph[2]) * .3
    H = H + gap + flare * t ** 1.2 + fold * np.minimum(1, t * 1.6 + 0.12) * w[None] * (1 + 0.25 * np.sin(t * 5 + A[None] * 2)); V = np.stack([c[0] + np.sin(A)[None] * H, np.broadcast_to(Y[:, None], H.shape), c[1] + np.cos(A)[None] * H], -1); m = len(A); V = V.reshape(-1, 3); F = []
    for i in range(len(Y) - 1):
        for j in range(m - 1): a = i * m + j; F += [(a, a + 1, a + m + 1), (a, a + m + 1, a + m)]
    return V, np.array(F)
# ───────── отливка: облако точек → поле расстояний → одна гладкая оболочка ─────────
# тела (внутри металл, сторону говорят нормали) и листы: плащ, полы пальто, волосы (получают толщину)
def wrapped(solid, lo, h, S):
    G = np.zeros((3, *S), np.float32)
    for p, ix in solid:
        a, b, c = p[ix[:, 0]], p[ix[:, 1]], p[ix[:, 2]]; n = np.cross(b - a, c - a) / 2; L = np.maximum.reduce([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)]); K = np.clip(np.ceil(L / h), 1, 60).astype(int)
        for k in np.unique(K):
            m = K == k; e = n[m] / k ** 2
            for i in range(k):
                for j in range(k - i):
                    for t in ((1, 1), (2, 2))[:1 if i + j == k - 1 else 2]:
                        u, v = (i + t[0] / 3) / k, (j + t[1] / 3) / k; q = (a[m] * (1 - u - v) + b[m] * u + c[m] * v - lo) / h; f = np.floor(q).astype(int); d = q - f
                        for o in range(8): x = np.array([o & 1, o >> 1 & 1, o >> 2 & 1]); w = np.prod(np.where(x, d, 1 - d), 1); g = f + x; [np.add.at(G[z], (g[:, 0], g[:, 1], g[:, 2]), w * e[:, z]) for z in range(3)]
    k = [np.fft.fftfreq(n) * 2 * np.pi for n in S[:2]] + [np.fft.rfftfreq(S[2]) * 2 * np.pi]; X, Y, Z = np.meshgrid(*k, indexing="ij"); Q = X * X + Y * Y + Z * Z; Q[0, 0, 0] = 1; F = [fft.rfftn(g, workers=1) for g in G]; W = fft.irfftn(1j * (X * F[0] + Y * F[1] + Z * F[2]) / Q, S, workers=1) / h ** 2; return W - W[0, 0, 0]
def cast(solid, sheet, h, thick, soft=0.55, close=2):
    A = lambda L: RS.cloud([(p, RS.normals(p, ix), ix) for p, ix in L if len(ix)], h * 0.75)[1:] if any(len(ix) for _, ix in L) else (np.zeros((0, 3)), np.zeros((0, 3)))
    (C, N), (B, _) = A(solid), A(sheet); Z = np.concatenate([C, B]); pad = h * 5 + thick; lo, hi = Z.min(0) - pad, Z.max(0) + pad; S = np.ceil((hi - lo) / h).astype(int) + 1; ball3 = nd.generate_binary_structure(3, 2); six = nd.generate_binary_structure(3, 1)
    def grid(P): G = np.zeros(S, bool); G[tuple(((P - lo) / h).round().astype(int).T)] = True; return G
    outer = lambda M: (lambda l: l == l[0, 0, 0])(nd.label(M)[0]); F = np.full(S, 4 * h)
    if len(C):
        W = wrapped([q for q in solid if len(q[1])], lo, h, tuple(S)) > .5; F[W] = -4 * h; q = np.argwhere(nd.binary_dilation(grid(C), ball3, 4)); x = lo + q * h; d, i = cKDTree(C).query(x, k=4); g = (np.einsum("nkj,nkj->nk", x[:, None] - C[i], N[i]) / (d + 1e-6) / (d + h * .2)).sum(1); g *= d[:, 0] + h * .2; near = (np.abs(g) > 2.2) & (d[:, 0] < 1.6 * h); F[tuple(q.T)] = np.minimum(d[:, 0], 4 * h) * np.where(np.where(near, g < 0, W[tuple(q.T)]), -1, 1)
    if len(B): q = np.argwhere(nd.binary_dilation(grid(B), ball3, 3 + int(thick / h))); d = cKDTree(B).query(lo + q * h)[0]; F[tuple(q.T)] = np.minimum(F[tuple(q.T)], d - thick)
    gap = nd.binary_closing(F < 0, six, 1) & (F >= 0); F[gap] = -h * .3; hole = (F > 0) & ~outer(F > 0); F[hole] = -h; lab, n = nd.label(F < 0); size = np.bincount(lab.ravel()); size[0] = 0; F[(lab > 0) & (size[lab] < max(60, size.max() * .002))] = h; F = nd.gaussian_filter(F, soft); inside = F < 0
    V, I = nets(-F, 0.0, lo, h); return V, I, (nd.gaussian_filter(inside.astype(np.float32), 5.0 * 0.009 / h), lo, h)
def thin(V, I, n):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); m = bpy.data.meshes.new("s"); m.from_pydata(V.tolist(), [], I.tolist()); m.validate(); o = bpy.data.objects.new("s", m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    k = o.modifiers.new("d", "DECIMATE"); k.ratio = min(1.0, n / len(I)); k.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co[:] for v in e.vertices]); T = np.array([p.vertices[:] for p in e.polygons]); return P, T
def finish(V, I, fld, n):
    P, T = thin(V, I, n); N = np.zeros_like(P); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(N, T[:, i], f) for i in range(3)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; w, lo, h = fld
    if (np.sum(N * (P - P.mean(0))) < 0): N, T = -N, T[:, ::-1]
    q = (P + N * 0.03 - lo) / h; a = nd.map_coordinates(w, q.T, order=1, mode="nearest"); return P, N, np.clip(1.25 - 1.5 * a, 0.2, 1), T
# ───────── фигуры. Человек смотрит в −z, правая рука со стороны +x ─────────
DOWN = dict(armL=(-.20, -.97, .04), foreL=(-.10, -.98, -.16), handL=(-.02, -.98, -.16), armR=(.20, -.97, .04), foreR=(.10, -.98, -.16), handR=(.02, -.98, -.16), legL=(-.05, -1, .01), shinL=(-.03, -1, .04), legR=(.05, -1, .01), shinR=(.03, -1, .04), footL=(-.12, -.42, -.9), footR=(.12, -.42, -.9))
SIT = dict(move=(0, -.44, 0), legL=(-.20, -.10, -.97), shinL=(-.02, -.99, -.04), legR=(.18, -.06, -.98), shinR=(.04, -.97, .22), armL=(-.36, -.86, -.32), foreL=(-.06, -.22, -.97), handL=(0, -.35, -.93), armR=(.36, -.86, -.32), foreR=(.06, -.22, -.97), handR=(0, -.35, -.93))
RIDE = dict(legL=(-.62, -.58, -.52), shinL=(-.10, -.96, .26), footL=(-.25, -.30, -.92), legR=(.62, -.58, -.52), shinR=(.10, -.96, .26), footR=(.25, -.30, -.92))
SUIT, COAT, TROU = ["m_suit", "m_oxford"], ["m_under", "m_coat", "m_trousers", "m_oxford"], ["m_trousers", "m_oxford"]
def skull(g, t, a, na=32, nt=17, tm=2.4): # радиус черепа в эту сторону
    g = np.asarray(g, float).reshape(nt, na) / 1e4; u = np.minimum(nt - 1.001, t / tm * (nt - 1)); v = ((a / (2 * np.pi) + .5) * na + na) % na; i, j = u.astype(int), v.astype(int); f, h = u - i, v - j; j %= na; q = (j + 1) % na; return (g[i, j] * (1 - h) + g[i, q] * h) * (1 - f) + (g[i + 1, j] * (1 - h) + g[i + 1, q] * h) * f
class Fig:
    def __init__(s, b, parts, pose, head=1, hair=None, beard=None, sx="m", base=DOWN):
        s.b = b; s.face = f"{sx}_head{head}"; s.r = Rig(b, sx, {**base, **pose}); s.H = [s.r.skin(p) for p in (f"{sx}_head{head}", f"{sx}_eyes{head}")]; s.P = [s.r.skin(p) for p in [f"{sx}_hands", *[q for q in parts if "cap" not in q and "coat" not in q]]]; s.S = [s.r.skin(q) for q in parts if "coat" in q]; s.HS = [s.r.skin(q) for q in parts if "cap" in q]; s.body = np.concatenate([s.trunk(p) for p in parts if "cap" not in p]); s.all = np.concatenate([p for p, _ in s.P + s.S])
        if hair: s.hair(hair)
        if beard: s.hair("m_h_beard", flat=.9); s.long(beard)
    def hair(s, id, k=1.0, off=(0, 0, 0), flat=.58):
        r = s.b.get(id); i = s.r.N.index("head"); f, b = s.b.P[s.face], s.b.P[id[0] + "_head0"]; D = r["p"] - b["o"]; l = np.linalg.norm(D, axis=1) + 1e-6; t, a = np.arccos(np.clip(D[:, 1] / l, -1, 1)), np.arctan2(D[:, 0], -D[:, 2]); R = skull(b["skull"], t, a); w = np.clip((R + .075 - l) / .045, 0, 1) * np.clip((2.25 - t) / .35, 0, 1); l2 = l + (skull(f["skull"], t, a) - R) * w - np.maximum(l - R, 0) * (1 - flat) * np.clip((2.0 - t) / .5, 0, 1); q = np.array(f["o"]) + D * (l2 / l)[:, None]
        s.HS.append((((q - f["c"]) * k + f["c"] - s.r.J[i] + off) @ s.r.R[i].T + s.r.T[i], r["ix"]))
    def long(s, L):  # борода: прядями от подбородка вниз
        if L < 0.04: return
        i = s.r.N.index("head"); R = s.r.R[i]; o = s.r.at("head", (0, -.036, -.103)); g = np.random.default_rng(int(L * 1000))
        for k in range(11): x = (k - 5) / 5; a = o + R @ np.array([x * .056, abs(x) ** 1.6 * .032, abs(x) ** 1.5 * .05]); l = L * (1 - .5 * abs(x)) * g.uniform(.85, 1.1); P = [a + np.array([x * .010 * t + np.sin(t * 5 + k) * .005, -l * t, -.010 * np.sin(t * 2.5)]) for t in np.linspace(0, 1, 7)]; s.H.append(tube(P, np.array([.012, .017, .018, .017, .014, .010, .004]) * (1 + L * 1.5), 8))
    # детали одежды рисуются на груди в исходной позе (x, y), потом едут вместе с тканью
    def wear(s, pid):
        r = s.b.get(pid); p = r["p"]; k = p[:, 2] < .02; f = p[k]; T = cKDTree(f[:, :2]); W = s.b.weights(r); W /= W.sum(1, keepdims=True) + 1e-9; A = cKDTree(p)
        def put(xy, up):
            xy = np.asarray(xy, float); d, i = T.query(xy, k=12); z = np.array([f[a, 2][np.argsort(f[a, 2])[:4]].mean() for a in i]); q = np.c_[xy, z - up]; d, i = A.query(q, k=4); w = 1 / (d + .004); w /= w.sum(1, keepdims=True); M = (W[i] * w[..., None]).sum(1); o = np.zeros_like(q)
            for b in range(len(s.r.N)):
                if (M[:, b] > 1e-4).any(): o += M[:, b:b + 1] * ((q - s.r.J[b]) @ s.r.R[b].T + s.r.T[b])
            return o
        return put
    def strip(s, put, A, B, up=.010, n=14, m=4): # полоса ткани между двумя линиями
        line = lambda L: np.stack([np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(L)), np.array(L)[:, k]) for k in (0, 1)], 1); a, b = line(A), line(B); t = np.linspace(0, 1, m)[:, None, None]; V = put((a[None] * (1 - t) + b[None] * t).reshape(-1, 2), up); F = [t for i in range(m - 1) for j in range(n - 1) for t in ((i * n + j, i * n + j + 1, (i + 1) * n + j), (i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j))]; s.S.append((V, np.array(F)))
    def tailor(s, pid="m_suit", vee=1.13, low=.80, neck="tie", split=.05, over=False):
        put = s.wear(pid)
        for q in (-1, 1):
            s.strip(put, [(q * .055, 1.455), (q * .040, 1.36), (q * .022, 1.24), (q * .004, vee)], [(q * .082, 1.462), (q * .112, 1.37), (q * .086, 1.26), (q * .010, vee)], .013); s.strip(put, [(q * .052, 1.465), (q * .064, 1.40)], [(q * .098, 1.455), (q * .116, 1.385)], .019, 6, 4)
            s.P.append(tube(put([(q * .008 + q * split * t ** 1.6, vee + (low - vee) * t) for t in np.linspace(0, 1, 9)], .007), .0065, 6)); s.P.append(tube(put([(q * .11, 1.00), (q * .17, 1.005)], .006), .0065, 6))
        for y in (vee - .02, vee - .12): V, F = ball((0, 0, 0), .011, 7); s.P.append((V + put([(.012, y)], .010)[0], F))
        if neck == "tie": s.strip(put, [(-.013, 1.435), (-.018, 1.30), (-.022, vee)], [(.013, 1.435), (.018, 1.30), (.022, vee)], .010)
        if neck == "bow":
            for x in (-.026, .026): V, F = ball((0, 0, 0), (.026, .017, .014), 8); s.P.append((V + put([(x, 1.452)], .016)[0], F))
        return s
    def add(s, *m): s.P += list(m); return s
    def trunk(s, pid): # без рук: по ним ряса висеть не должна
        r = s.b.get(pid); W = s.b.weights(r); arm = [i for i, n in enumerate(s.r.N) if n[:3] in ("arm", "for", "han", "fin", "tip", "thu")]; return s.r.skin(pid)[0][W[:, arm].sum(1) < .5]
    def cloak(s, *a, n=None, **k): s.S.append(cloak(s.body if n else s.all, *a, **k)); return s
    def sleeves(s, r=.105):
        for q in "LR": a, e, h = (s.at(j + q) for j in ("arm", "fore", "hand")); s.P.append(tube([a, e, e + (h - e) * .45, e + (h - e) * .92], [.088, .088, .09, r], 14))
        return s
    def at(s, *a): return s.r.at(*a)
    def palm(s, q, off=(0, 0, 0)): h, f = s.r.N.index("hand" + q), s.r.N.index("fing" + q); return s.r.T[h] + s.r.R[h] @ ((s.r.J[f] - s.r.J[h]) * .75) + np.asarray(off, float)
def hatball(f, r=(.122, .112, .142), up=.10): c = f.at("head", (0, up, -.02)); V, F = ball((0, 0, 0), np.array(r)); V[:, 1] = np.maximum(V[:, 1], -.02); return V @ f.r.R[f.r.N.index("head")].T + c, F
def crown(f): c = f.at("head", (0, .085, -.02)); U = np.array([0, 1, 0]); return [tube([c, c + U * .05], [.112, .112], 20), tube([c + U * .05, c + U * .10, c + U * .15, c + U * .175], [.105, .088, .045, .008], 20), tube([c + U * .17, c + U * .245], .008, 6), tube([c + U * .215 - [.025, 0, 0], c + U * .215 + [.025, 0, 0]], .007, 6)]
def chair(y=.50, w=.62, d=.56, back=1.02, z=.02): return [box((0, y - .05, z), (w, .10, d)), box((0, (y + back) / 2, z + d / 2 + .02), (w, back - y + .1, .09)), *[box((x * (w / 2 + .03), y + .13, z), (.09, .07, d)) for x in (-1, 1)], *[box((x * (w / 2 + .03), y / 2 + .05, z + q * d * .43), (.09, y + .1, .09)) for x in (-1, 1) for q in (-1, 1)], box((0, y / 2 - .04, z + .02), (w, y - .1, d - .06))]
def book(p, s=(.17, .23, .035), e=(0, 0, 0)): return box(p, s, eul(e))
def sword(a, d, l=.95): d = unit(d); a = np.asarray(a, float); x = unit(np.cross(d, (0, 0, 1))); return [tube([a - d * .13, a], .014, 8), tube([a - x * .10, a + x * .10], .013, 8), tube([a, a + d * l * .9, a + d * l], [.022, .018, .004], 8, .45)]
def cross(p, h=2.5, r=.021): p = np.asarray(p, float); U = np.array([0, 1, 0]); X = np.array([1, 0, 0]); return [tube([p - U * h * .42, p + U * h * .58], r, 10), tube([p + U * h * .36 - X * h * .13, p + U * h * .36 + X * h * .13], r, 10), tube([p + U * h * .47 - X * h * .06, p + U * h * .47 + X * h * .06], r, 10), tube([p + U * h * .18 - X * h * .08 + U * h * .025, p + U * h * .18 + X * h * .08 - U * h * .025], r, 10)]
def figs(b):
    D = {}
    def pushkin(): # склонил голову, правая рука за бортом, за спиной шляпа
        f = Fig(b, SUIT, dict(head=(-17, 6, 0), neck=(-6, 0, 0), chest=(-3, 0, 0), armR=(.34, -.90, .12), foreR=(-.80, .28, -.50), handR=(-.80, .10, -.55), armL=(-.32, -.86, .34), foreL=(.52, -.50, .66), handL=(.5, -.7, .5), legL=(-.10, -.96, -.20), shinL=(-.05, -.98, .14), legR=(.05, -1, .06)), 2, "m_h_curly"); f.tailor(neck="bow", vee=1.20); h = f.at("handL", (0, -.1, .03)); f.cloak(1.54, .40, -122, 122, .09, .036, 9, 3); f.add(tube([h + [0, -.02, .10], h + [0, -.03, .12]], .16, 22), tube([h + [0, -.02, .02], h + [0, -.02, .12]], .092, 20)); return f
    def mayak(): # широкий шаг, пиджак откинут рукой в кармане
        f = Fig(b, SUIT, dict(head=(5, 12, 0), chest=(4, 0, 0), legL=(-.19, -.97, -.10), shinL=(-.10, -.99, .04), legR=(.17, -.96, .16), shinR=(.10, -.98, .12), armL=(-.62, -.74, .24), foreL=(.38, -.86, -.32), handL=(.3, -.9, -.3), armR=(.30, -.93, .14), foreR=(.10, -.98, -.10)), 1, "m_h_crop"); f.tailor(vee=1.10); f.add(book(f.at("handR", (0.02, -.09, -.02)), (.03, .17, .12))); return f
    def minin():
        f = Fig(b, ["m_sweater", "m_trousers", "m_boots"], dict(head=(2, 24, 0), chest=(2, 8, 0), armR=(.42, .72, -.50), foreR=(.10, .95, -.28), handR=(.05, .93, -.36), armL=(-.66, -.62, -.40), foreL=(-.62, -.40, -.66), legL=(-.12, -.95, -.28), shinL=(-.04, -.99, .10)), 3, "m_h_slick", .10); f.cloak(1.50, .52, -180, 180, .07, .022, 8, 5, n=6); f.sleeves(.09); f.cloak(1.54, .30, -84, 84, .16, .045, 6, 6, n=6, gap=.05); return f
    def pozhar():
        f = Fig(b, ["m_sweater", "m_trousers", "m_boots"], dict(SIT, head=(8, 30, 0), chest=(-4, 6, 0), armR=(.38, -.78, .32), foreR=(.10, -.98, -.12), armL=(-.46, -.72, -.50), foreL=(-.10, .12, -.98), legL=(-.30, -.16, -.94), legR=(.24, -.38, -.88), shinR=(.08, -.88, .46)), 6, "m_h_part", .05); f.add(box((0, .24, .12), (.72, .62, .60))); V, F = ball((0, 0, 0), (.34, .44, .07)); f.add((V @ eul((-12, -62, 0)).T + [-.46, .62, -.14], F)); f.cloak(1.10, .30, -92, 92, .16, .05, 7, 7, n=6, gap=.04, k0=.7); f.add(*sword(f.at("handL", (0, -.05, -.06)), (-.12, -.95, -.25), .9)); return f
    def dolg(): # князь: шлем-шишак, плащ, рука «здесь быть городу»
        f = Fig(b, ["m_knit", "m_trousers", "m_boots"], dict(RIDE, head=(-4, -14, 0), chest=(2, -6, 0), armR=(.40, -.24, -.88), foreR=(.22, -.34, -.91), handR=(.1, -.3, -.95), armL=(-.30, -.88, -.18), foreL=(.16, -.08, -.98)), 3, "m_h_part", .07); c = f.at("head", (0, .09, -.02)); f.H.append(tube([c - [0, .02, 0], c + [0, .05, 0], c + [0, .12, 0], c + [0, .17, 0], c + [0, .27, 0]], [.122, .118, .075, .022, .006], 20)); f.cloak(1.54, .62, -78, 78, .36, .055, 6, 8, n=4, gap=.04); f.cloak(1.0, .66, -180, 180, .03, .012, 9, 9, n=4); V, F = ball((0, 0, 0), (.23, .36, .05)); f.add((V @ eul((0, 72, 0)).T + [-.40, .98, -.12], F)); return f
    def zhukov(): # привстал в стременах, ладонь опущена
        f = Fig(b, ["m_suit2", "m_boots", "m_copcap"], dict(RIDE, legL=(-.52, -.78, -.35), legR=(.52, -.78, -.35), head=(-3, 0, 0), chest=(5, 0, 0), armR=(.52, -.62, -.58), foreR=(.24, -.12, -.96), handR=(.1, -.3, -.95), armL=(-.34, -.90, -.12), foreL=(.20, -.02, -.98)), 5); return f
    def kutuz():
        f = Fig(b, ["m_suit2", "m_boots"], dict(RIDE, head=(-2, 16, 0), chest=(-3, 0, 0), armR=(.36, -.90, -.10), foreR=(.16, -.42, -.90), armL=(-.32, -.90, -.14), foreL=(.12, -.10, -.98)), 4); V, F = ball((0, 0, 0), (.125, .052, .132)); c = f.at("head", (0, .135, -.02)); f.H += [(V + c, F), tube([c - [0, .05, 0], c + [0, .01, 0]], [.106, .110], 20)]; f.cloak(1.54, .55, -100, 100, .34, .055, 7, 31, gap=.04); return f
    def bagrat():
        f = Fig(b, ["m_suit2", "m_boots"], dict(RIDE, head=(4, 0, 0), chest=(-6, 0, 0), armR=(.40, .30, -.86), foreR=(.10, .34, -.94), handR=(.05, .4, -.9), armL=(-.34, -.86, -.22), foreL=(.16, -.10, -.98)), 5, "m_h_crop"); c = f.at("head", (0, .125, -.02)); V, F = ball((0, 0, 0), (.225, .095, .062)); V[:, 1] = np.maximum(V[:, 1], -.02) - .25 * np.abs(V[:, 0]) ** 1.5; f.H.append((V + c, F)); f.add(*sword(f.palm("R"), (.02, .30, -.95), 1.0)); f.cloak(1.54, .62, -70, 70, .42, .06, 6, 32, gap=.04); return f
    def marx():
        f = Fig(b, COAT, dict(spine=(-10, 0, 0), chest=(-8, 0, 0), head=(10, -8, 0), armR=(.42, -.86, -.20), foreR=(-.62, .10, -.78), armL=(-.42, -.88, .06), foreL=(-.05, -.90, -.42)), 4, "m_h_messy", .17); f.tailor("m_coat", vee=1.16); f.hair("m_h_messy", 1.12, (0, -.010, .010), .9); f.hair("f_h_curly", 1.0, (0, .01, .01), .8); f.cut = 1.02; return f
    def ostrov(): # в халате в кресле, книжка и карандаш
        f = Fig(b, ["m_sweater", *TROU], dict(SIT, chest=(-7, 0, 0), head=(-12, 5, 0), foreR=(-.35, -.05, -.93), armR=(.34, -.90, -.26)), 4, None, .09); f.add(*chair()); f.cloak(1.075, .12, -180, 180, .02, .024, 8, 11, n=6, k0=.7); f.sleeves(.10); f.add(book(f.palm("R", (0, .025, 0)), (.16, .03, .22), (10, 20, 0))); return f
    def chaik(): # слушает музыку: левая рука поднята, правая отмеряет такт
        f = Fig(b, ["m_suit2", "m_oxford"], dict(SIT, chest=(6, 0, 0), head=(8, -10, 4), armL=(-.55, -.45, -.70), foreL=(-.20, .62, -.76), handL=(-.05, .40, -.90), armR=(.40, -.82, -.38), foreR=(.05, .10, -.99), legR=(.10, .02, -.99), shinR=(-.18, -.92, -.30)), 4, "m_h_slick", .035); f.tailor("m_suit2", neck="bow", vee=1.2); f.add(*chair(back=1.12)); return f
    def vladimir():
        f = Fig(b, ["m_sweater", "m_trousers", "m_boots"], dict(head=(0, 10, 0), chest=(3, 0, 0), armR=(.62, -.42, -.66), foreR=(.22, .86, -.44), handR=(.1, .8, -.55), armL=(-.36, -.90, .06), foreL=(-.12, -.72, -.68)), 3, "m_h_slick", .11); f.hair("f_h_low", 1.0, (0, 0, .005)); f.H += crown(f); f.cloak(1.50, .07, -180, 180, .09, .022, 8, 12, n=6); f.sleeves(.12); f.cloak(1.54, .03, -100, 100, .24, .05, 7, 13, n=6, gap=.05); h = f.palm("R", (-.01, -.02, -.03)); f.add(*cross(h, 2.55)); f.add(*sword(f.at("handL", (0, -.03, -.06)), (-.10, -.97, .22), .8)); return f
    def lenin(): # пальто нараспашку, рука у лацкана, в другой кепка
        f = Fig(b, ["m_suit", "m_oxford", "m_coat"], dict(head=(6, 8, 0), chest=(3, 0, 0), armR=(.42, -.88, .18), foreR=(-.40, .58, -.66), handR=(-.6, .3, -.6), armL=(-.30, -.93, .18), foreL=(-.12, -.98, -.10), legL=(-.07, -.94, -.30), shinL=(-.03, -.99, .02), legR=(.07, -.98, .17), shinR=(.04, -.95, .30)), 4, None, .03); f.tailor(vee=1.16); f.cloak(1.0, .30, -112, 112, .16, .03, 5, 14, n=6); h = f.at("handL", (0, -.12, 0)); f.add(tube([h, h + [0, -.05, -.02], h + [0, -.09, -.03]], [.055, .085, .03], 14, .6)); return f
    def back(): # руки за спиной, стоит вольно
        f = Fig(b, SUIT, dict(head=(4, -16, 0), chest=(4, -4, 0), armL=(-.34, -.87, .32), foreL=(.62, -.44, .62), armR=(.34, -.87, .32), foreR=(-.62, -.40, .64), legR=(.09, -.97, -.18), shinR=(.05, -.99, .08)), 8, "m_h_messy"); f.tailor(); return f
    def coat(): # длинное пальто, книга в руке
        f = Fig(b, COAT, dict(head=(-3, 14, 0), armR=(.26, -.95, -.02), foreR=(-.30, -.05, -.95), armL=(-.22, -.96, .08), foreL=(-.08, -.99, -.06), legL=(-.07, -.96, -.22), shinL=(-.03, -.99, .10)), 7, "m_h_part", .04); f.tailor("m_coat", vee=1.18, low=.62, neck="bow"); f.add(book(f.at("handR", (-.03, .05, -.08)), (.17, .04, .23), (0, 25, 0))); return f
    def cape(): # крылатка и портфель стихов: Гоголь, Грибоедов
        f = Fig(b, SUIT, dict(head=(-2, 8, 0), armR=(.28, -.94, -.06), foreR=(-.52, .02, -.85), armL=(-.26, -.95, .12), foreL=(-.12, -.98, -.10), legL=(-.07, -.97, -.16)), 2); f.tailor(neck="bow", vee=1.2); f.hair("f_h_bob", 1.0, (0, -.005, 0)); f.cloak(1.54, .14, -118, 118, .14, .042, 8, 15); f.cloak(1.545, 1.02, -150, 150, .06, .022, 9, 16, gap=.04); f.add(book(f.at("handR", (-.03, .05, -.07)), (.17, .04, .23), (0, 25, 0))); return f
    def vysotsky(): # руки в стороны, гитара за спиной
        f = Fig(b, ["m_tee", "m_arms", "m_jeans", "m_boots"], dict(head=(12, 0, 0), chest=(6, 0, 0), armL=(-.93, -.28, -.18), foreL=(-.88, -.10, -.45), handL=(-.8, .1, -.55), armR=(.93, -.28, -.18), foreR=(.88, -.10, -.45), handR=(.8, .1, -.55), legL=(-.07, -.98, -.10)), 8, "m_h_part"); R = eul((0, 0, 32)); c = np.array([.06, 1.10, .22])
        for y, r in ((-.13, .175), (.12, .13), (0, .115)): V, F = ball((0, 0, 0), (r, r * .95, .05)); f.add(((V + [0, y, 0]) @ R.T + c, F))
        f.add(tube([c + R @ [0, .2, 0], c + R @ [0, .72, 0]], .022, 8), box(c + R @ [0, .78, 0], (.07, .16, .03), R)); return f
    def soldier():
        f = Fig(b, ["m_under", "m_coat", "m_cargo", "m_boots"], dict(head=(0, 12, 0), armR=(.34, -.90, .02), foreR=(-.36, -.02, -.93), handR=(-.6, .1, -.8), armL=(-.34, -.80, -.46), foreL=(.42, .20, -.88), handL=(.6, .2, -.7), legL=(-.08, -.97, -.18)), 5); f.H.append(hatball(f)); f.cloak(1.54, .42, -96, 96, .12, .04, 7, 17); a, z = np.array([.24, 1.02, -.36]), np.array([-.34, 1.30, -.40]); d = unit(z - a); f.add(tube([a - d * .20, a], [.05, .035], 8, .5), tube([a, z], .026, 10), tube([z, z + d * .16], .014, 8)); m = a + d * .26; f.add(tube([m - [0, .02, .03], m - [0, .02, -.03]], .085, 18), tube([m, m - [0, .09, 0]], .03, 8)); return f
    def saint(long=.17, scroll=False):
        f = Fig(b, ["m_sweater", "m_trousers", "m_boots"], dict(head=(-2, -10 if scroll else 10, 0), armR=(.30, -.92, -.10), foreR=(-.32, .30, -.90), armL=(-.30, -.92, -.10), foreL=(.26, -.10, -.96)), 6, "m_h_part", long); f.hair("f_h_low", 1.0, (0, 0, .005)); f.cloak(1.50, .05, -180, 180, .10, .024, 7, 18 + scroll, n=6); f.sleeves(.12); f.cloak(1.54, .06, -112, 112, .18, .042, 7, 20 + scroll, n=6, gap=.05); h = f.palm("L", (0, .05, -.02)); f.add(tube([h - [.03, .15, 0], h + [.03, .20, 0]], .032, 12) if scroll else book(h, (.20, .27, .05), (-18, 0, 0))); return f
    def peter():
        f = Fig(b, ["m_suit2", "m_boots"], dict(head=(4, 14, 0), chest=(4, 0, 0), armR=(.58, .14, -.80), foreR=(.30, .72, -.62), handR=(.22, .85, -.48), armL=(-.52, -.72, -.46), foreL=(-.30, -.36, -.88), legL=(-.12, -.94, -.30), shinL=(-.05, -.99, .05), legR=(.12, -.97, .18)), 1); f.hair("f_h_bob", 1.04, (0, -.03, .01)); f.cloak(1.0, .52, -180, 180, .10, .02, 8, 22, n=5); f.cloak(1.54, .28, -88, 88, .26, .055, 6, 23, n=5, gap=.04); h = f.palm("R", (0, 0, -.035)); f.add(tube([h + [-.07, -.03, .02], h + [.32, .10, -.06]], .040, 12)); return f
    def timir(): # мантия, руки сложены
        f = Fig(b, SUIT, dict(head=(2, 0, 0), chest=(2, 0, 0), armL=(-.32, -.93, -.04), foreL=(.56, -.46, -.68), armR=(.32, -.93, -.04), foreR=(-.56, -.40, -.72)), 4, "m_h_slick", .06); f.tailor(vee=1.16); f.cloak(1.54, .08, -138, 138, .10, .034, 9, 24); return f
    def tolst(): # сидит на камне, борода до груди, рубаха с поясом
        f = Fig(b, ["m_sweater", "m_trousers", "m_boots"], dict(SIT, chest=(-6, 0, 0), head=(-6, 0, 0), armL=(-.30, -.90, -.30), foreL=(.22, -.30, -.93), armR=(.30, -.90, -.30), foreR=(-.20, -.26, -.94)), 4, "m_h_part", .24); f.cloak(1.075, .40, -180, 180, .05, .024, 8, 25, n=6, k0=.7); f.sleeves(.075); f.add(box((0, .20, .08), (.80, .56, .62))); return f
    def dost(): # сполз с сиденья, сутулится, руки на коленях
        f = Fig(b, COAT, dict(SIT, spine=(-10, 0, 0), chest=(-12, 0, 6), head=(6, 0, -5), armL=(-.30, -.93, -.20), foreL=(.10, -.60, -.80), armR=(.30, -.94, -.14), foreR=(-.02, -.80, -.60), legL=(-.16, -.22, -.96), shinL=(-.02, -.97, -.22), legR=(.24, -.30, -.92), shinR=(.06, -.99, .02)), 3, "m_h_slick", .09); f.tailor("m_coat", vee=1.16, neck="bow"); f.add(box((0, .21, .08), (.60, .58, .50))); return f
    def cello(): # виолончелист
        f = Fig(b, SUIT, dict(SIT, head=(-6, 14, 0), legL=(-.42, -.10, -.90), legR=(.42, -.10, -.90), armL=(-.42, -.40, -.80), foreL=(.46, .74, -.48), armR=(.52, -.66, -.55), foreR=(.06, -.20, -.98)), 4); f.tailor(neck="bow"); f.add(*chair(back=.9)); R = eul((14, 0, -8)); c = np.array([0, .62, -.42]); f.S += [];
        for y, r in ((-.21, .20), (.15, .155), (-.03, .125)): V, F = ball((0, 0, 0), (r, r * 1.05, .075)); f.add(((V + [0, y, 0]) @ R.T + c, F))
        f.add(tube([c + R @ [0, .3, 0], c + R @ [0, .85, 0]], .024, 8), tube([c + R @ [0, -.4, 0], c + R @ [0, -.62, 0]], .008, 6), tube([c + [-.30, .02, -.16], c + [.42, .10, -.12]], .007, 6)); return f
    def gun(): # конструктор с автоматом
        f = Fig(b, ["m_jacket", "m_trousers", "m_boots"], dict(head=(3, 10, 0), armR=(.32, -.92, -.06), foreR=(-.40, -.12, -.90), handR=(-.6, 0, -.8), armL=(-.34, -.86, -.36), foreL=(.30, .10, -.95), handL=(.6, .1, -.7), legL=(-.10, -.97, -.16)), 5, "m_h_slick"); a, z = np.array([.26, 1.06, -.32]), np.array([-.30, 1.24, -.40]); d = unit(z - a); f.add(tube([a - d * .22, a], [.045, .03], 8, .45), tube([a, a + d * .28], .032, 8, .7), tube([a + d * .28, z + d * .2], .013, 8), tube([a + d * .2 - [0, .02, 0], a + d * .27 - [0, .12, .01], a + d * .36 - [0, .20, .02]], [.03, .028, .024], 8, .6)); return f
    def palette():
        f = Fig(b, ["m_suit2", "m_oxford"], dict(head=(3, -18, 0), chest=(3, -6, 0), armL=(-.34, -.88, -.20), foreL=(-.06, .02, -.99), armR=(.36, -.92, .06), foreR=(.02, -.72, -.68), legL=(-.10, -.96, -.22), shinL=(-.04, -.99, .08)), 4, "m_h_messy", .06); f.tailor("m_suit2", vee=1.16, neck="bow"); h = f.at("handL", (0, .05, -.10)); V, F = ball((0, 0, 0), (.20, .012, .15)); f.add((V @ eul((10, 0, 12)).T + h, F)); return f
    def bust(head, hair, beard, parts, pose={}, neck="tie", cut=1.235):
        f = Fig(b, parts, dict(head=(0, 0, 0), **pose), head, hair, beard); ("m_suit" in parts or "m_suit2" in parts) and f.tailor(parts[0], vee=1.10, neck=neck); f.cut = cut; return f
    def lady():
        f = Fig(b, ["f_under", "f_coat", "f_legs", "f_flat"], dict(head=(-2, 14, 0), armR=(.26, -.94, -.12), foreR=(-.62, .06, -.78), armL=(-.28, -.95, -.02), foreL=(.50, -.30, -.81), legL=(-.05, -.98, -.14), shinL=(-.02, -.99, .10)), 1, "f_h_bun", None, "f"); f.cloak(1.08, .20, -180, 180, .10, .030, 9, 41, n=6, gap=.014, k0=.9); f.cloak(1.44, .98, -140, 140, .06, .020, 9, 42, k0=.9); return f
    def prince(): # князь: храм на ладони, меч опущен
        f = Fig(b, ["m_sweater", "m_trousers", "m_boots"], dict(head=(0, 8, 0), armR=(.40, -.78, -.48), foreR=(.10, .30, -.95), armL=(-.32, -.94, -.02), foreL=(-.10, -.74, -.66)), 6, "m_h_part", .12); f.hair("f_h_low", 1.0, (0, 0, .005)); f.cloak(1.50, .30, -180, 180, .08, .022, 8, 42, n=6); f.sleeves(.10); f.cloak(1.54, .10, -96, 96, .22, .05, 7, 43, n=6, gap=.05); h = f.palm("R", (0, .03, -.02)); f.add(box(h + [0, .08, 0], (.13, .16, .13)), tube([h + [0, .15, 0], h + [0, .21, 0], h + [0, .235, 0], h + [0, .27, 0], h + [0, .30, 0], h + [0, .36, 0]], [.036, .036, .052, .040, .012, .008], 12)); f.add(*sword(f.palm("L", (0, 0, 0)), (-.08, -.98, .14), .85)); return f
    def striker(): # шаг вперёд, рука с молотом вверх
        f = Fig(b, ["m_tee", "m_arms", "m_cargo", "m_boots"], dict(chest=(4, 0, 0), head=(4, 0, 0), armL=(-.34, .78, -.52), foreL=(-.08, .93, -.36), handL=(0, .95, -.3), armR=(.50, -.70, .52), foreR=(.30, -.88, .36), legL=(-.08, -.82, -.57), shinL=(-.02, -.96, .28), legR=(.08, -.90, .43), shinR=(.04, -.84, .54), footR=(.05, -.8, -.6)), 5, "m_h_part"); h = f.palm("L"); f.add(tube([h - [0, .16, 0], h + [0, .24, 0]], .020, 8), box(h + [0, .27, 0], (.10, .10, .26))); return f
    def spear(): # Георгий: копьё вниз
        f = Fig(b, ["m_knit", "m_trousers", "m_boots"], dict(RIDE, head=(-14, 0, 0), chest=(-8, 0, 0), armR=(.46, .52, -.72), foreR=(-.10, -.10, -.99), handR=(-.1, -.4, -.9), armL=(-.34, -.86, -.22), foreL=(.16, -.10, -.98)), 1, "m_h_slick"); f.cloak(1.54, .70, -76, 76, .44, .06, 6, 45, n=4, gap=.04); h = f.palm("R"); d = unit((-.10, -.80, -.60)); f.add(tube([h - d * .55, h + d * 1.65], .017, 8), tube([h + d * 1.6, h + d * 1.8], [.030, .003], 8, .4)); return f
    def soldier2(): # маршал: китель, фуражка, рука за ремнём
        f = Fig(b, ["m_suit2", "m_boots", "m_copcap"], dict(head=(3, 10, 0), chest=(4, 0, 0), armR=(.42, -.86, .06), foreR=(-.60, -.20, -.77), armL=(-.24, -.96, .06), foreL=(-.08, -.99, -.04), legL=(-.09, -.97, -.18), shinL=(-.04, -.99, .06)), 5); f.tailor("m_suit2", vee=1.30, neck="tie"); f.cloak(1.04, .72, -180, 180, .035, .010, 7, 51, n=6, gap=.012); return f
    def peter2(): # государь в мантии
        f = Fig(b, ["m_suit2", "m_boots"], dict(head=(2, 10, 0), chest=(3, 0, 0), armR=(.36, -.90, -.18), foreR=(.02, -.34, -.94), armL=(-.30, -.94, .02), foreL=(-.22, -.92, -.30), legL=(-.09, -.96, -.24), shinL=(-.03, -.99, .06)), 6, "m_h_slick", .035); f.tailor("m_suit2", vee=1.30, neck="bow"); f.cloak(1.54, .04, -104, 104, .30, .06, 7, 52, n=5, gap=.05); h = f.palm("R"); f.add(tube([h - [0, .03, .06], h + [0, .05, .10]], .026, 10), *sword(f.palm("L"), (-.10, -.95, .28), .7)); return f
    def ostrov2(): # сидит, книга на колене
        f = Fig(b, COAT, dict(SIT, chest=(-5, 0, 0), head=(-8, 6, 0), armL=(-.36, -.88, -.22), foreL=(.02, -.30, -.95), armR=(.34, -.90, -.24), foreR=(-.30, -.12, -.94)), 1, "f_h_low"); f.tailor("m_coat", vee=1.18, neck="bow"); f.add(*chair(back=.98)); h = f.palm("R", (0, .025, 0)); f.add(book(h, (.20, .035, .27), (12, 20, 0))); return f
    def gun0(): # спортсмен: куртка, мяч у ноги
        f = Fig(b, ["m_jacket", "m_trousers", "m_boots"], dict(head=(2, -8, 0), chest=(4, 0, 0), armR=(.40, -.90, .10), foreR=(.22, -.90, -.36), armL=(-.42, -.88, .12), foreL=(-.24, -.90, -.34), legR=(.12, -.90, -.40), shinR=(.06, -.98, -.02), legL=(-.09, -.98, .14)), 8, "m_h_part"); q = f.at("footR", (.03, 0, -.26)); V, F = ball((0, 0, 0), .115, 12); f.add((V + [q[0], .07, q[2]], F)); return f
    def apollo(): # на колеснице: лира в руке, накидка летит
        f = Fig(b, ["m_tee", "m_arms", "m_trousers", "m_boots"], dict(head=(4, 0, 0), chest=(6, 0, 0), armR=(.44, -.40, -.80), foreR=(.10, -.10, -.99), armL=(-.62, -.10, -.78), foreL=(-.20, .60, -.77), legL=(-.09, -.97, -.18)), 2, "m_h_curly"); f.cloak(1.04, .30, -180, 180, .10, .03, 9, 53, n=4); f.cloak(1.54, .30, -80, 80, .42, .07, 6, 54, n=4, gap=.04); h = f.palm("L", (0, .10, -.04)); f.add(*[tube([h + [z * .03, -.10, 0], h + [z * .13, .02, 0], h + [z * .12, .14, 0], h + [z * .15, .24, 0]], .016, 8) for z in (-1, 1)], tube([h + [-.14, .18, 0], h + [.14, .18, 0]], .012, 8)); return f
    D.update(soldier2=soldier2, peter2=peter2, ostrov2=ostrov2, gun0=gun0, apollo=apollo, lady=lady, prince=prince, striker=striker, spear=spear, kutuz=kutuz, bagrat=bagrat, pushkin=pushkin, mayak=mayak, minin=minin, pozhar=pozhar, dolg=dolg, zhukov=zhukov, marx=marx, ostrov=ostrov, chaik=chaik, vladimir=vladimir, lenin=lenin, back=back, coat=coat, cape=cape, vysotsky=vysotsky, soldier=soldier, cyril=saint, method=lambda: saint(.24, True), peter=peter, timir=timir, tolst=tolst, dost=dost, cello=cello, gun=gun, palette=palette)
    U = ["m_suit"]; D.update(bust1=lambda: bust(1, "m_h_slick", None, U), bust2=lambda: bust(3, "m_h_part", .05, U, neck="bow"), bust3=lambda: bust(5, None, None, ["m_suit2", "m_copcap"]), bust4=lambda: bust(4, None, .04, U), bust5=lambda: bust(8, "m_h_curly", None, ["m_shirt"])); return D
RIDERS = {"dolg", "zhukov", "kutuz", "bagrat", "spear"}
# ───────── конь: скульптура horse_statue_01 (Poly Haven, CC0). Снимаем с подставки, ставим кости и ноги как надо ─────────
HB = dict(trunk=(None, (.0471, .0907), (-.0126, .1454), .030), neck=("trunk", (-.0126, .1454), (-.0251, .1927), .017), head=("neck", (-.0251, .1927), (-.0562, .1716), .012),
    faN=("trunk", (-.0313, .1268), (-.0562, .1392), .009), fkN=("faN", (-.0562, .1392), (-.0674, .1168), .005), fhN=("fkN", (-.0674, .1168), (-.0667, .1019), .006), faF=("trunk", (-.0400, .1380), (-.0555, .1504), .009), fkF=("faF", (-.0555, .1504), (-.0786, .1355), .005), fhF=("fkF", (-.0786, .1355), (-.0811, .1255), .006),
    thN=("trunk", (.0471, .0907), (.0247, .0732), .020), gaN=("thN", (.0247, .0732), (.0372, .0483), .011), cnN=("gaN", (.0372, .0483), (.0172, .0309), .006), hhN=("cnN", (.0172, .0309), (.0073, .0234), .007), thF=("trunk", (.0471, .0907), (.0160, .0782), .020), gaF=("thF", (.0160, .0782), (.0235, .0483), .011), cnF=("gaF", (.0235, .0483), (-.0002, .0371), .006), hhF=("cnF", (-.0002, .0371), (-.0077, .0247), .007),
    t1=("trunk", (.0645, .0857), (.0770, .0608), .007), t2=("t1", (.0770, .0608), (.0680, .0330), .009), t3=("t2", (.0680, .0330), (.0150, .0235), .009))
HK = 14.5; STAND = dict(faN=(-.05, -1), fkN=(.03, -1), fhN=(-.45, -.9), faF=(-.05, -1), fkF=(.03, -1), fhF=(-.45, -.9), thN=(-.55, -.84), gaN=(.58, -.81), cnN=(.04, -1), hhN=(-.45, -.9), thF=(-.50, -.87), gaF=(.62, -.78), cnF=(.10, -1), hhF=(-.4, -.92))
def horse_src(d):
    g = json.load(open(d + "/h.gltf")); b = open(d + "/horse_statue_01.bin", "rb").read(); a = g["meshes"][0]["primitives"][0]
    def acc(i): a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; o = v.get("byteOffset", 0) + a.get("byteOffset", 0); t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}[a["componentType"]]; n = {"SCALAR": 1, "VEC3": 3}[a["type"]]; return np.frombuffer(b, t, a["count"] * n, o).reshape(-1, n).copy()
    p, ix = acc(a["attributes"]["POSITION"]).astype(float), acc(a["indices"]).reshape(-1, 3).astype(int); w = np.unique(np.round(p * 2e5).astype(int), axis=0, return_inverse=True)[1].reshape(-1); q = np.zeros((w.max() + 1, 3)); q[w] = p; ix = w[ix]; return q, ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]
def horse(d, pose, mane=.35, tail=True, cloth=True, reins=True):
    p, ix = horse_src(d); N = list(HB); A, B, R0 = (np.array([HB[n][k] for n in N], float) for k in (1, 2, 3)); D = np.zeros((len(p), len(N)))
    for i, n in enumerate(N):
        ab = B[i] - A[i]; t = np.clip(((p[:, :2] - A[i]) @ ab) / (ab @ ab), 0, 1); c = A[i] + t[:, None] * ab; z = {"N": (.0165 if n[0] in "f" else .0175), "F": (-.0125 if n[0] == "f" else -.0135)}.get(n[-1], .012 * (n == "t2") + .02 * (n == "t3")); e = np.linalg.norm(np.c_[p[:, :2] - c, (p[:, 2] - z * (n not in ("thN", "thF"))) * (.75 if n in ("trunk", "neck", "head") else 1)], axis=1); D[:, i] = e / R0[i]
        if n[-1] == "N": D[p[:, 2] < 0, i] = 1e3
        if n[-1] == "F": D[p[:, 2] > 0, i] = 1e3
    D[p[:, 1] > .158, 0] = 1e3; own = D.argmin(1); low = (p[:, 1] < .0232) | ((p[:, 0] > .044) & (p[:, 1] < .068)) | ((p[:, 0] > .024) & (p[:, 1] < .062) & (np.abs(p[:, 2] - .008) > .024)); bad = low | np.isin(own, [N.index(t) for t in ("t1", "t2", "t3")]) | (np.isin(own, [N.index(t) for t in N if t[:2] in ("cn", "hh", "ga")]) & (D.min(1) > 1.75)); W = np.eye(len(N))[own]; e = np.unique(np.sort(np.concatenate([ix[:, [0, 1]], ix[:, [1, 2]], ix[:, [2, 0]]]), 1), axis=0); deg = np.bincount(e.ravel(), minlength=len(p))[:, None] + 1e-9
    for _ in range(14): S = np.zeros_like(W); np.add.at(S, e[:, 0], W[e[:, 1]]); np.add.at(S, e[:, 1], W[e[:, 0]]); W = W * .4 + S / deg * .6
    ix = ix[~bad[ix].any(1)]; lab = np.arange(len(p))
    for _ in range(400): # куски хвоста, оставшиеся сами по себе
        m = lab[ix].min(1); new = lab.copy(); [np.minimum.at(new, ix[:, k], m) for k in range(3)]
        if (new == lab).all(): break
        lab = new
    c = np.bincount(lab[ix[:, 0]], minlength=len(p)); ix = ix[c[lab[ix[:, 0]]] > 260]
    if mane < 1: # гриву прижимаем к шее
        for n, m0, m1 in (("neck", .0225, .0125), ("head", .0125, .0085)): i = N.index(n); ab = B[i] - A[i]; t = np.clip(((p[:, :2] - A[i]) @ ab) / (ab @ ab), -.1, 1.1); m = m0 + (m1 - m0) * np.clip(t, 0, 1); c = np.c_[A[i] + t[:, None] * ab, np.zeros(len(p))]; v = p - c; l = np.linalg.norm(v, axis=1); u = np.array([ab[1], -ab[0]]) / np.linalg.norm(ab); back = ((v[:, :2] @ (u * np.sign(u[0] if n == "neck" else u[1]))) > .001) | ((n == "neck") & (((p[:, :2] - A[i]) @ ab) / (ab @ ab) > 1.04)); k = (own == i) & (l > m) & back; p[k] = c[k] + v[k] * ((m[k] + (l[k] - m[k]) * mane) / l[k])[:, None]
    R, T, KL = {}, {}, {n: 1.0 for n in N}; up = pose.get("up", ()); M = lambda t: np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
    for turn in range(2):
        for i, n in enumerate(N):
            q = HB[n][0]; a0 = np.arctan2(*(B[i] - A[i])[::-1]); v = pose.get(n); R[n] = (np.arctan2(v[1], v[0]) - a0) if v else (R[q] if q else 0); T[n] = A[i] if not q else T[q] + M(R[q]) @ (A[i] - A[N.index(q)]) * (KL[q] if q[:2] in ("fa", "fk", "th", "ga", "cn") else 1)
        if turn or "even" not in pose: continue
        legs = {l: [n for n in N if n[-1] == l[1] and n[:2] in (("fa", "fk", "fh") if l[0] == "f" else ("th", "ga", "cn", "hh"))] for l in ("fN", "fF", "hN", "hF")}; end = {l: T[L[-1]] + M(R[L[-1]]) @ (B[N.index(L[-1])] - A[N.index(L[-1])]) for l, L in legs.items()}; flat = np.mean([end[l][1] for l in legs if l not in up]) # копыта на одной земле
        for l, L in legs.items():
            if l not in up: KL.update({n: (flat - T[L[0]][1]) / (end[l][1] - T[L[0]][1]) for n in L})
    o = np.zeros_like(p); o[:, 2] = p[:, 2]
    for i, n in enumerate(N): ab = unit(B[i] - A[i]); q = p[:, :2] - A[i]; q = q + ((q @ ab) * (KL[n] - 1))[:, None] * ab; o[:, :2] += W[:, i:i + 1] * (q @ M(R[n]).T + T[n])
    J = lambda n, end=False: np.r_[T[n] + (M(R[n]) @ (B[N.index(n)] - A[N.index(n)]) if end else 0), 0] * HK
    o *= HK; P, S = [(o, ix)], []; g = np.random.default_rng(3); ground = min(o[np.unique(ix)][:, 1])
    if tail: # хвост прядями
        a = J("t1"); ln = .95 if tail is True else tail
        for k in range(16): x = g.uniform(-1, 1, 3); L = [a + [.0, -.01, 0], a + [.09 + .02 * x[0], .02, .02 * x[1]], a + [.17 + .04 * x[0], -.14 * ln, .045 * x[1]], a + [.20 + .06 * x[0], -.45 * ln, .07 * x[1]], a + [.17 + .08 * x[0] + .02, -.75 * ln, .085 * x[1]], a + [.12 + .09 * x[0], (-1.0 + .12 * x[2]) * ln, .07 * x[1] + .02]]; t = np.linspace(0, 1, 6); f = np.linspace(0, 1, 16); P.append(tube(np.stack([np.interp(f, t, np.array(L)[:, c]) for c in range(3)], 1), np.interp(f, [0, .15, .55, .9, 1], [.030, .034, .036, .020, .006]), 8))
    if cloth: # потник и седло
        a, b = J("trunk"), J("trunk", True); u = unit(b - a); v = np.array([-u[1], u[0], 0]) * (1 if -u[0] > 0 else -1); v = v if v[1] > 0 else -v; Q = o - a; s0, s1 = Q @ u, Q @ v; L = np.linalg.norm(b - a); n = RS.normals(o, ix); K = (s0 > L * .34) & (s0 < L * .80) & (s1 > -.20); S.append((o + n * .022, ix[K[ix].all(1)])); K = (s0 > L * .44) & (s0 < L * .70) & (s1 > .10); S.append((o + n * .045, ix[K[ix].all(1)]))
        top = lambda t: (lambda m: a + u * L * t + v * (s1[m].max() + .045))((np.abs(s0 - L * t) < .04) & (np.abs(o[:, 2]) < .08)); c0, c1 = top(.42), top(.72); P += [tube([c0 + [0, 0, z] - v * abs(z) * .5 for z in np.linspace(-.17, .17, 9)], .034, 8), tube([c1 + [0, 0, z] - v * abs(z) * .7 for z in np.linspace(-.12, .12, 7)], .030, 8)]
    if mane < .5: # уши и чёлка заново
        a, b = J("head"), J("head", True); u = unit(b - a); v = np.array([-u[1], u[0], 0]); v = v if v[1] > 0 else -v
        for z in (-1, 1): c = a + v * .125 + [0, 0, .055 * z] + u * .03; P.append(tube([c - v * .05, c + v * .04 + [0, 0, .012 * z], c + v * .13 + u * .02 + [0, 0, .02 * z]], [.034, .032, .006], 10))
    if reins:
        m = J("head", True); w = J("neck") + [.10, .30, 0]; m = m + unit(J("head") - m) * .14
        for z in (-1, 1): P.append(tube([m + [0, 0, .075 * z], (m + w) / 2 + [0, -.04, .16 * z], w + [.02, .04, .07 * z]], .020, 8))
        f = J("head"); d = m - f
        for t, q in ((.45, .100), (1.0, .080)): c = f + d * t; nn = unit(np.cross(d, [0, 0, 1])); P.append(tube([c + (nn * np.cos(k) * q * 1.12 + np.array([0, 0, 1]) * np.sin(k) * q * .86) for k in np.linspace(0, 2 * np.pi, 17)], .018, 8))
    return P, S, ground, dict(seat=J("trunk") * .42 + J("trunk", True) * .58)
WALK = {**STAND, "trunk": (-1, .06), "neck": (-.62, .78), "head": (-.50, -.86), "faN": (-.86, -.50), "fkN": (.30, -.95), "fhN": (.62, -.78), "thF": (-.30, -.95), "gaF": (.74, -.67), "cnF": (.30, -.95), "thN": (-.70, -.71), "gaN": (.42, -.90), "even": 1, "up": ("fN",)}
HORSES = dict(horse1=dict(pose=WALK, mane=.10), horse2=dict(pose={**STAND, "even": 1, "trunk": (-1, .04), "neck": (-.66, .75), "head": (-.56, -.83)}, mane=.08), horse3=dict(pose={"trunk": (-.90, .44), "neck": (-.50, .87), "head": (-.72, -.70), "thN": (-.62, -.78), "gaN": (.62, -.78), "cnN": (.05, -1), "hhN": (-.4, -.9), "thF": (-.40, -.92), "gaF": (.70, -.71), "cnF": (.15, -1), "hhF": (-.4, -.9), "even": 1, "up": ("fN", "fF")}, mane=.6), horse4=dict(pose={"trunk": (-.80, .60)}, mane=1, tail=.7, cloth=False, reins=False),
    horse5=dict(pose={"trunk": (-1, .09), "neck": (-.62, .78), "head": (-.66, -.75), "faN": (-.90, -.44), "fkN": (.50, -.87), "fhN": (.86, -.50), "faF": (-.97, -.22), "fkF": (.12, -.99), "fhF": (.60, -.80), "thN": (-.18, -.98), "gaN": (.90, -.44), "cnN": (.62, -.78), "hhN": (.80, -.60), "thF": (-.34, -.94), "gaF": (.80, -.60), "cnF": (.40, -.92), "hhF": (.62, -.78)}, mane=1, tail=.8, cloth=False, reins=False)) # карусельный, в прыжке
FINE = {"bust1", "bust2", "bust3", "bust4", "bust5", "marx"}; TRIS = dict(bust1=3600, bust2=3600, bust3=3600, bust4=3600, bust5=3600, vladimir=9000, minin=7000)
def one(a):
    src, name, out = a
    if name in HORSES:
        P, S, y, at = horse(os.environ["HORSE"], **HORSES[name]); h = .0125; V, I, fld = cast(P, S, h, h * .9); d = finish(V, I, fld, 8000 if name not in ("horse4", "horse5") else 5200); d = (d[0] - [0, y, 0], *d[1:]); print(name, "седло", np.round(at["seat"] - [0, y, 0], 3), flush=True); out and picture(out, name, d, side=True); return name, d
    b = RS.Bin(src); f = figs(b)[name](); h = .0066 if name in FINE else .0078; cut = getattr(f, "cut", None); i = f.r.N.index("head"); up, o = f.r.R[i] @ [0, 1, 0], f.r.T[i]; P, S = f.P + [f.H[0]], f.S
    if cut:
        K = lambda L: [(p, ix[(p[ix][:, :, 1] > cut - .03).all(1)]) for p, ix in L]; P, S = K(P), K(S); q = np.concatenate([p[np.unique(ix)] for p, ix in P + S if len(ix)]); m = q[(np.abs(q[:, 1] - cut) < .04) & (np.abs(q[:, 0]) < .30)]; c = m.mean(0); an = np.arctan2(m[:, 0] - c[0], m[:, 2] - c[2]); T = np.linspace(-np.pi, np.pi, 49)[:-1]; R = np.array([max([.05] + list(np.hypot(m[k, 0] - c[0], m[k, 2] - c[2]))) for t in T for k in [np.abs((an - t + np.pi) % (2 * np.pi) - np.pi) < .12]]); R = nd.gaussian_filter1d(R, 1.5, mode="wrap")
        V = np.array([[c[0] + np.sin(t) * r * s, cut - .03 + e, c[2] + np.cos(t) * r * s] for e, s in ((.05, .97), (.02, 1), (-.02, .93), (-.05, .7), (-.07, .35)) for t, r in zip(T, R)] + [[c[0], cut - .11, c[2]], [c[0], cut + .02, c[2]]]); X = [(i * 48 + k, i * 48 + (k + 1) % 48, (i + 1) * 48 + k) for i in range(4) for k in range(48)] + [(i * 48 + (k + 1) % 48, (i + 1) * 48 + (k + 1) % 48, (i + 1) * 48 + k) for i in range(4) for k in range(48)] + [(192 + k, 192 + (k + 1) % 48, 240) for k in range(48)] + [((k + 1) % 48, k, 241) for k in range(48)]; X = np.array(X); f0 = V[X[0]]; P.append((V, X if np.cross(f0[1] - f0[0], f0[2] - f0[0]) @ (f0[0] - c * [1, 0, 1] - [0, f0[0][1], 0]) > 0 else X[:, ::-1]))
    else:
        q = np.concatenate([p for p, _ in f.P]); y = q[:, 1].min(); m = q[q[:, 1] < y + .09]; lo, hi = m.min(0), m.max(0)
        if name not in RIDERS: P = P + [box(((lo[0] + hi[0]) / 2, y - .012, (lo[2] + hi[2]) / 2), (hi[0] - lo[0] + .10, .05, hi[2] - lo[2] + .10))]
    V, I, fld = cast(P, S, h, h * 1.1); a = finish(V, I, fld, TRIS.get(name, 5600)); a = (*a[:3], a[3][~(((a[0][a[3]] - o) @ up > .012) & (np.linalg.norm(a[0][a[3]] - o, axis=2) < .24)).all(1)])
    Q = lambda L: [(p, ix[((p[ix] - o) @ up > -.085).all(1)]) for p, ix in L]; V, I, fld = cast(Q(f.H), Q(f.HS), .0042, .0055, .5, 3); e = finish(V, I, fld, 3000 if name in FINE else 2300)
    n = len(a[0]); T = np.concatenate([a[3], e[3] + n]); u, T = np.unique(T, return_inverse=True); d = (*[np.concatenate([a[k], e[k]])[u] for k in range(3)], T.reshape(-1, 3)); out and picture(out, name, d); return name, d
def picture(out, name, d, W=300, H=440, side=False):
    from PIL import Image
    P, N, A, T = d; ims = []
    if side: W = 480
    for yaw in ((-90, -35) if side else (25, 205)):
        R = rot((0, 1, 0), yaw + 180); p, n = P @ R.T, N @ R.T; c = (p.max(0) + p.min(0)) / 2; k = min(H * .94 / np.ptp(p[:, 1]), W * .94 / np.ptp(p[:, 0])); g = np.random.default_rng(1); a = np.linalg.norm(np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]), axis=1); t = g.choice(len(T), 700000, p=a / a.sum()); u = g.random((700000, 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u); w = np.c_[1 - u.sum(1), u]; q = (p[T[t]] * w[..., None]).sum(1); m = (n[T[t]] * w[..., None]).sum(1); o = (A[T[t]] * w).sum(1)
        x, y = ((q[:, 0] - c[0]) * k + W / 2).astype(int), (H / 2 - (q[:, 1] - c[1]) * k).astype(int); s = np.argsort(q[:, 2]); im = np.full((H, W), .55); ok = (x[s] >= 0) & (x[s] < W) & (y[s] >= 0) & (y[s] < H); s = s[ok]; L = unit((-.5, .7, .6)); im[y[s], x[s]] = (np.clip(m[s] @ L, 0, 1) * .8 + .16 + .1 * m[s, 1]) * o[s]; ims.append(im)
    Image.fromarray((np.clip(np.concatenate(ims, 1), 0, 1) ** .6 * 255).astype(np.uint8)).save(f"{out}/{name}.png")
if __name__ == "__main__":
    src, dst = sys.argv[1:3]; pick = sys.argv[3:]; names = pick or [*figs(RS.Bin(src)), *HORSES]; out = os.environ.get("OUT"); R = {}
    with ProcessPoolExecutor(int(os.environ.get("JOBS", 3))) as ex:
        for n, d in ex.map(one, [(src, n, out) for n in names]): R[n] = d; print(n, len(d[0]), len(d[3]), flush=True)
    if not pick or os.environ.get("ADD"): # ADD=1: дописать выбранные фигуры в готовый файл, не отливая всё заново
        idx, B = {}, bytearray()
        if pick: old = open(dst, "rb").read(); m = struct.unpack("<I", old[:4])[0]; idx = {k: v for k, v in json.loads(old[4:4 + m]).items() if k not in pick}; B = bytearray(old[4 + m:])
        for n, (P, N, A, T) in R.items(): lo, hi = P.min(0), P.max(0); k = 65535 / (hi - lo).max(); idx[n] = [len(B), len(P), len(T), *[round(float(v), 5) for v in lo], round(float(1 / k), 9)]; B += np.round((P - lo) * k).astype("<u2").tobytes(); B += np.c_[np.round(N * 127), np.round(A * 127)].astype("i1").tobytes(); B += T.astype("<u2").tobytes(); B += b"\0" * (-len(B) % 4)
        j = json.dumps(idx, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); open(dst, "wb").write(struct.pack("<I", len(j)) + j + bytes(B)); print("файл", (len(B) + len(j)) // 1024, "КБ")
