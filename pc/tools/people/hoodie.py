# Худи заново. Было: ткань прижата к телу, подол юбкой, рукава у плеч пузырём, капюшон двумя погонами лежит на плечах, развёртка из сотен клочков.
# Стало: корпус и рукава повторяют хорошо сидящую вещь (рубашка, у женщин свитер) плюс толщина флиса, корпус падает от груди прямо, резинка собрана на бёдрах,
# капюшон лежит вокруг шеи мешком на спине, у ворота вырез под молнию, шнурки и бегунок. Под вырезом футболка: отдельная часть «inner», вырезанная из футболки.
# Мужская сетка шьётся заново: толщина ткани, ровная сетка, выкройка из десятка деталей (pattern.py), три уровня. Женская та же сетка с той же развёрткой, сдвинутая на разницу посадок.
# Запуск один раз, после forearm.py и lodfix.py: python hoodie.py <папка>. Ткань печёт hoodtex.py, ключ --notex её пропускает
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, normals, cloud, smooth, relax, folds, weld, st, edge
from scipy.spatial import cKDTree
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import splu
import bpy, meshops, pattern
from mathutils.bvhtree import BVHTree
from mathutils import Vector
LIKE = {'m': 'denim', 'f': 'sweater'}
ARMS = [k + x for k in ('arm', 'fore', 'hand') for x in 'LR']

def bvh(p, ix): return BVHTree.FromPolygons(p.tolist(), ix.tolist(), all_triangles=True)

def layers(r, tee, up):
    """что лежит поверх собственной ткани худи: капюшон (вместе с подкладкой до ворота) и шнурки. Для шнурка помним точку ткани под ним"""
    p, ix = r['p'], r['ix']; w = weld(p); n = w.max() + 1; P = np.zeros((n, 3)); P[w] = p; T = bvh(p, ix); tr, tp, tn = tee; hood, cord, base = np.zeros(n, bool), np.zeros(n, bool), np.zeros((n, 3)); d, i = tr.query(P); hi = P[:, 1] > up - 0.09; s = ((P - tp[i]) * tn[i]).sum(1)
    front = (P[:, 2] < -0.085) & (np.abs(P[:, 0]) < 0.06) & (P[:, 1] < up + 0.014) & (P[:, 1] > up - 0.13)
    for k in np.nonzero((hi & (np.abs(P[:, 0]) < 0.26)) | front)[0]:
        a = -tn[i[k]]; h = T.ray_cast(Vector(P[k] + a * 0.004), Vector(a), 0.075)
        if h[0] is None or s[k] < -0.02: continue
        if front[k]: cord[k] = True; base[k] = h[0]
        else: hood[k] = True
    nv = np.zeros((n, 3)); nv[w] = normals(p, ix); hood |= ((nv * tn[i]).sum(1) < -0.1) & hi & (np.abs(P[:, 0]) < 0.26) & ~cord & (s > -0.02)  # изнанка капюшона смотрит на тело
    e = np.concatenate([w[ix[:, [0, 1]]], w[ix[:, [1, 2]]], w[ix[:, [2, 0]]]])
    for _ in range(3):  # дырки в пометке закрываем по соседям
        c = np.zeros(n); m = np.zeros(n); [np.add.at(c, e[:, j], hood[e[:, 1 - j]]) for j in (0, 1)]; [np.add.at(m, e[:, j], 1) for j in (0, 1)]; f = c / np.maximum(m, 1); hood = (hood & (f > 0.25)) | ((f > 0.6) & hi & ~cord)
    keep = ~hood[e].any(1); _, lab = connected_components(coo_matrix((np.ones(keep.sum()), (e[keep, 0], e[keep, 1])), (n, n)), False); main = np.bincount(lab[~hood]).argmax(); hood |= (lab != main) & hi & ~cord
    hood |= (s < -0.004) & hi & (np.abs(P[:, 0]) < 0.15) & (P[:, 1] > up - 0.03)  # подкладка внутри ворота
    return hood[w].astype(float), cord[w], base[w]

class Sphere:
    """поверхность тела вокруг шеи и плеч: расстояние от точки внутри груди по направлению"""
    def __init__(s, C, P, na=144, ne=72):
        s.C, s.na, s.ne = C, na, ne; a, e, r = s.dir(P); k = np.clip((e / np.pi + 0.5) * ne, 0, ne - 1).astype(int) * na + ((a / (2 * np.pi) + 0.5) * na).astype(int) % na; m, c = np.zeros(na * ne), np.zeros(na * ne); np.add.at(m, k, r); np.add.at(c, k, 1); ok = (c > 0).reshape(ne, na); G = np.where(ok, (m / np.maximum(c, 1)).reshape(ne, na), 0); W = ok.astype(float)
        F = G.copy(); f = lambda x: ndimage.gaussian_filter(x, 1.6, mode=('nearest', 'wrap'))
        for _ in range(60): F = np.where(ok, G, f(F * np.maximum(W, 1e-3)) / f(np.maximum(W, 1e-3))); W = np.where(ok, 1, np.minimum(1, f(W) * 1.2))
        s.R = f(F)
    def dir(s, P): q = P - s.C; r = np.linalg.norm(q, axis=1); return np.arctan2(q[:, 0], q[:, 2]), np.arcsin(np.clip(q[:, 1] / r, -1, 1)), r
    def at(s, a, e): return ndimage.map_coordinates(np.concatenate([s.R] * 3, 1), [(e / np.pi + 0.5) * s.ne - 0.5, (a / (2 * np.pi) + 0.5) * s.na - 0.5 + s.na], order=1, mode='nearest')

class Torso:
    """корпус по кругу: полярный радиус на каждой высоте"""
    def __init__(s, y0, y1, P, na=72, dy=0.01): s.y0, s.dy, s.na = y0, dy, na; s.ny = int(round((y1 - y0) / dy)) + 1; s.R = s.grid(P)
    def polar(s, P): x, z = P[:, 0], P[:, 2] + 0.03; return np.arctan2(x, z), np.hypot(x, z)
    def grid(s, P):
        a, r = s.polar(P); i = np.round((P[:, 1] - s.y0) / s.dy).astype(int); j = ((a / (2 * np.pi) + 0.5) * s.na).astype(int) % s.na; m = (i >= 0) & (i < s.ny); G = np.zeros((s.ny, s.na)); np.maximum.at(G, (i[m], j[m]), r[m]); ok = G > 0; W = ok.astype(float); f = lambda x: ndimage.gaussian_filter(x, 1.2, mode=('nearest', 'wrap'))
        for _ in range(40): G = np.where(ok, G, f(G * np.maximum(W, 1e-4)) / f(np.maximum(W, 1e-4))); W = np.where(ok, 1, np.minimum(1, f(W) * 1.3))
        return G
    def at(s, P, G): a, r = s.polar(P); return ndimage.map_coordinates(np.concatenate([G] * 3, 1), [(P[:, 1] - s.y0) / s.dy, (a / (2 * np.pi) + 0.5) * s.na - 0.5 + s.na], order=1, mode='nearest'), a, r

def fair(r, q, sel, rings=2):
    """место, где что-то было налеплено, затягиваем гладко: кривизна продолжается с краёв"""
    w = weld(r['p']); n = w.max() + 1; Q = np.zeros((n, 3)); Q[w] = q; S = np.zeros(n, bool); S[w[sel]] = True; F = w[r['ix']]; e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); e = e[e[:, 0] != e[:, 1]]
    for _ in range(rings): t = S[e].any(1); S[e[t]] = True
    A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); g = np.maximum(np.asarray(A.sum(1)).ravel(), 1); L = (coo_matrix((np.ones(n), (np.arange(n),) * 2)) - coo_matrix((1 / g, (np.arange(n),) * 2)) @ A).tocsc(); R, K = np.nonzero(S)[0], np.nonzero(~S)[0]; M = L[:, R]; H = (M.T @ M).tocsc() + coo_matrix((np.full(len(R), 1e-5), (np.arange(len(R)),) * 2)).tocsc(); Q[R] = splu(H).solve(-(M.T @ (L[:, K] @ Q[K])) + 1e-5 * Q[R]); return Q[w]

def clip(P, F, f):
    """режем сетку по линии f = 0, оставляем f > 0. Отдаём точки, треугольники и номера точек на разрезе"""
    s = f > 0; k = s[F].sum(1); out = F[k == 3].tolist(); P = P.tolist(); mid = {}
    def cut(a, b):
        key = (min(a, b), max(a, b))
        if key not in mid: t = f[a] / (f[a] - f[b]); mid[key] = len(P); P.append([P[a][i] + (P[b][i] - P[a][i]) * t for i in range(3)])
        return mid[key]
    for t in F[(k == 1) | (k == 2)].tolist():
        one = k_ = sum(bool(s[v]) for v in t) == 1; j = next(i for i in range(3) if bool(s[t[i]]) == one); a, b, c = t[j], t[(j + 1) % 3], t[(j + 2) % 3]; x, y = cut(a, b), cut(a, c); out += [[a, x, y]] if one else [[x, b, c], [x, c, y]]
    return np.array(P), np.array(out), np.array(sorted(mid.values()), int)

def neckline(P, y0, y1, xc=0.0025):
    """V-вырез от бегунка до шеи: положительно там, где ткань остаётся"""
    x, y, z = P.T; t = np.clip((y - y0) / (y1 - y0), 0, 1.2); ax = np.abs(x - xc); return np.where(z > 0.034, 1.0, np.where(y > y0, ax - 0.088 * t ** 0.78 * (1 - st(-0.03, 0.034, z)), ax + (y0 - y) * 0.6))

def fit(b, sx, orig):
    I = {n: i for i, n in enumerate(b.N)}; S = b.joints(sx); up = S['armL'][1]; pid = f'{sx}_hoodie'; r = b.get(pid); p = r['p'].copy(); W = b.weights(r); arm = W[:, [I[k] for k in ARMS]].sum(1); H = up / 1.399  # рост относительно мужского
    N = lambda g: normals(g['p'], g['ix']); L = b.get(f'{sx}_{LIKE[sx]}'); T = b.get(f'{sx}_tee'); WL = b.weights(L); armL = WL[:, [I[k] for k in ARMS]].sum(1); tee = cloud([(T['p'], N(T), T['ix'])])
    # у рубашки стоячий воротник, капюшон на нём задирался: возле шеи образец берём с футболки
    lc0 = cloud([(L['p'], N(L), L['ix'])], 0.005); ring = lambda P: (np.abs(P[:, 0]) < 0.118) & (P[:, 1] > up - 0.13 + 0.10 * st(-0.05, 0.02, P[:, 2])); tp = tee[1] + tee[2] * 0.004; a = ~ring(lc0[1]); c = ring(tp); lp, ln = np.concatenate([lc0[1][a], tp[c]]), np.concatenate([lc0[2][a], tee[2][c]]); like = (cKDTree(lp), lp, ln)
    hood0, cord, under = layers(r, tee, up); hood = np.clip(smooth(r, hood0[:, None], 8)[:, 0], 0, 1); hood = np.maximum(hood, hood0 * 0.9)
    # ── рукава и плечи: на поверхность образца плюс толщина флиса, свои складки остаются мелкими ──
    tr, lp, ln = like; d, i = tr.query(p, k=6); n = ln[i].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; s = ((p[:, None] - lp[i]) * ln[i]).sum(2).mean(1); s0 = smooth(r, s[:, None], 40)[:, 0]
    cuff = np.zeros(len(p)); thick = np.full(len(p), 0.0075)
    for x in 'LR':
        A, E = S['fore' + x], S['hand' + x]; v = E - A; t = ((p - A) @ v) / (v @ v); m = (np.sign(p[:, 0]) == np.sign(A[0])) & (W[:, I['fore' + x]] + W[:, I['hand' + x]] > 0.5); thick[m] = 0.0075 + 0.004 * st(0.0, 0.5, t[m]) * st(0.86, 0.74, t[m]) - 0.001 * st(0.8, 0.9, t[m])
    D = n * ((thick + (s - s0) * 0.55) - s)[:, None] * st(0.05, 0.03, d.min(1))[:, None]
    # сверху на плечах ткань лежит на футболке своим весом, а не стоит над ней
    d2, i2 = tee[0].query(p, k=6); n2 = tee[2][i2].mean(1); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-9; s2 = ((p[:, None] - tee[1][i2]) * tee[2][i2]).sum(2).mean(1); s3 = smooth(r, s2[:, None], 40)[:, 0]
    wt = (st(0.25, 0.75, n2[:, 1]) * st(up - 0.11, up - 0.04, p[:, 1]))[:, None]; D = D * (1 - wt) + n2 * ((0.0065 + (s2 - s3) * 0.55) - s2)[:, None] * wt
    # ── корпус: ткань падает от груди и лопаток прямо, внизу собрана резинкой ──
    yb, y1 = 0.985 * H, 1.34 * H; legs = [b.get(k) for k in b.P if k.startswith(sx + '_') and b.P[k]['slot'] == 'legs' and 'short' not in k and 'skirt' not in k]
    To = Torso(0.90 * H, 1.40 * H, lc0[1][cloud([(L['p'], np.repeat(armL[:, None], 3, 1), L['ix'])], 0.005)[2][:, 0] < 0.25]); lc = [cloud([(g['p'], N(g), g['ix'])])[1] for g in legs]; Y = To.y0 + np.arange(To.ny) * To.dy; Rl = np.sort(np.stack([To.grid(c[c[:, 1] > 0.9 * H]) * (Y < min(1.06 * H, c[:, 1].max()))[:, None] for c in lc]), 0)[-2]; has = Rl.max(1) > 0.05; body = To.R.copy()
    low = Y < 1.07 * H; body[low] = body[np.argmax(~low)]; Rl = np.where(has[:, None], Rl, 0); Rl[~has] = Rl[has][-1] * st(1.14 * H, 1.06 * H, Y[~has])[:, None]; body = np.maximum(body, Rl)
    for k in range(To.ny - 2, -1, -1):  # вниз сужается не быстрее, чем на 7 мм каждые 10 см
        if Y[k] < 1.30 * H: body[k] = np.maximum(body[k], body[k + 1] - 0.07 * To.dy)
    body = ndimage.gaussian_filter(body, (2.0, 1.5), mode=('nearest', 'wrap')) + 0.010; band = np.maximum(Rl, 0) + 0.011; k0 = int(round((0.995 * H - To.y0) / To.dy)); ring = ndimage.gaussian_filter1d(band[k0 - 1:k0 + 2].mean(0), 2.0, mode='wrap')
    # от груди до резинки прямо, над резинкой ткань чуть нависает
    fall = ring[None] + (0.004 + 0.007 * np.exp(-((Y - 1.075 * H) / 0.03) ** 2))[:, None]; w = st(1.31 * H, 1.13 * H, Y)[:, None]; full = np.maximum(body, body * (1 - w) + fall * w); hug = st(1.066 * H, 1.036 * H, Y)[:, None]
    G = full * (1 - hug) + np.maximum(band, ring[None] - 0.006) * hug; G = ndimage.gaussian_filter(G, (0.8, 1.0), mode=('nearest', 'wrap'))
    want, a, rad = To.at(p, G); rs = smooth(r, rad[:, None], 40)[:, 0]; rn = want + (rad - rs) * 0.45; c, sn = np.sin(a), np.cos(a); Dt = np.stack([c * (rn - rad), np.zeros(len(p)), sn * (rn - rad)], 1)
    tor = st(0.35, 0.1, arm) * st(1.345 * H, 1.25 * H, p[:, 1]); inside = np.zeros(len(p)); bt = bvh(p, r['ix'])
    D = D * (1 - tor)[:, None] + Dt * tor[:, None]
    # ── капюшон: те же высоты над телом, но ближе к шее ──
    C = np.array([0, up - 0.14, -0.02]); near = lambda P: P[(P[:, 1] > up - 0.16) & (np.abs(P[:, 0]) < 0.3)]; q1 = p + smooth(r, D, 6); own = (hood0 < 0.5) & ~cord & (p[:, 1] > up - 0.17) & (np.abs(p[:, 0]) < 0.3)
    # высоту считаем от собственной ткани худи, старой и новой; в вороте, где её нет, от футболки
    gap = tee[1] + tee[2] * 0.004; gap = gap[cKDTree(p[own]).query(gap)[0] > 0.02]; f = own[r['ix']].all(1); cl = lambda P: cloud([(P, N(dict(p=P, ix=r['ix'])), r['ix'][f])], 0.006)[1]; s0_ = Sphere(C, near(np.concatenate([cl(p), gap]))); s1_ = Sphere(C, near(np.concatenate([cl(q1), gap])))
    q = p - C; x0 = np.abs(q[:, 0]); k = 1 - 0.17 * st(0.03, 0.10, x0) - 0.17 * st(0.09, 0.17, x0); q2 = q.copy(); q2[:, 0] *= k; a0, e0, r0 = s0_.dir(p); a1, e1, _ = s0_.dir(C + q2); h = r0 - s0_.at(a0, e0); back = st(0.0, 0.07, p[:, 2]) * st(up - 0.12, up - 0.02, p[:, 1])
    lie = 1 - 0.55 * st(0.085, 0.145, x0) * st(0.075, 0.02, p[:, 2]); h = np.where(h > 0, h * (1 + 0.75 * back) * lie + 0.0015, h * 0.6); r2 = s1_.at(a1, e1) + h; ph = C + np.stack([np.sin(a1) * np.cos(e1), np.sin(e1), np.cos(a1) * np.cos(e1)], 1) * r2[:, None]
    ph[:, 1] += 0.010 * st(0.12, 0.08, np.abs(ph[:, 0])) * st(up + 0.01, up + 0.06, ph[:, 1])  # у шеи стоит чуть выше
    ph[:, 1] -= 0.034 * np.exp(-(ph[:, 0] / 0.085) ** 2) * st(0.03, 0.09, p[:, 2]) * st(up + 0.05, up - 0.03, p[:, 1])  # мешок на спине круглый и чуть провисает
    D = D * (1 - hood)[:, None] + (ph - p) * hood[:, None]; D = smooth(r, D, 5)
    # шнурки едут вместе с тканью под ними и лежат на ней
    if cord.any(): free = ~cord & (hood0 < 0.5); t2 = cKDTree(p[free]); dd, j = t2.query(under[cord], k=4); w = 1 / (dd + 1e-4); w /= w.sum(1, keepdims=True); D[cord] = under[cord] - p[cord] + (D[free][j] * w[..., None]).sum(1)
    q = p + D
    if cord.any(): q = fair(r, q, cord & (np.abs(q[:, 0]) < 0.075), 3)
    ax = np.abs(q[:, 0])
    # два острых края капюшона у плеча сливаем в один мягкий валик, мелкие зубцы ворота разглаживаем
    q = relax(r, q, hood0 * np.maximum(0.9 * st(0.05, 0.08, ax) * st(0.075, 0.035, q[:, 2]), 0.22), 22); q = relax(r, q, folds(r, q) * (hood0 > 0.5) * 0.8, 12)
    # ткань не проваливается в футболку и в пояс любых штанов
    for _ in range(4):
        dd, i = tee[0].query(q, k=4); nn = tee[2][i].mean(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; s = ((q[:, None] - tee[1][i]) * tee[2][i]).sum(2).mean(1); m = (arm < 0.3) & (q[:, 1] > up - 0.22) & (dd[:, 0] < 0.03); q = q + smooth(r, nn * np.where(m, np.clip(0.0095 - s, 0, 0.02), 0)[:, None], 2)
    TL = [bvh(g['p'], g['ix']) for g in (b.get(k) for k in b.P if k.startswith(sx + '_') and b.P[k]['slot'] == 'legs') if g['p'][:, 1].max() > 0.93 * H]; low = np.nonzero((arm < 0.3) & (q[:, 1] < 1.09 * H) & (q[:, 1] > 0.925 * H))[0]
    for _ in range(2):
        need = np.zeros(len(q))
        for k in low:
            o = np.array([q[k, 0], 0, q[k, 2] + 0.03]); R0 = np.linalg.norm(o); o /= R0 + 1e-9; h = [c[3] for c in (t.ray_cast(Vector(q[k] + o * 0.05), Vector(-o), 0.09) for t in TL) if c[0] is not None]
            if h: need[k] = min(0.014, max(0.0, 0.0085 - (min(h) - 0.05)))
        a = np.arctan2(q[:, 0], q[:, 2] + 0.03); q = q + smooth(r, np.stack([np.sin(a), np.zeros(len(a)), np.cos(a)], 1) * need[:, None], 2)
    return r, p, q, hood, dict(up=up, H=H, like=like, L=L, WL=WL, I=I, S=S, tee=tee, T=T)

def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); return i, w / w.sum(1, keepdims=True)

def ring(r, tee_r, up):
    """ворот: по кругу шеи записываем, ниже какой высоты кожа спрятана под вещью (как в reshape.py)"""
    sp, sn, k = tee_r; T = bvh(r['p'], r['ix']); hit = np.array([T.ray_cast(Vector(p - n * 0.012), Vector(n), 0.075)[0] is not None for p, n in zip(sp, sn)]); L = np.array([edge(sp[k == q, 1], hit[k == q], up) for q in range(48)]); return [int(round(v * 1000)) for v in ndimage.minimum_filter1d(L, 3, mode='wrap')]

def shade(r, occ, reach=0.11, rays=72, K=0.8):
    """мягкие тени в складках: лучи от каждой точки, чем ближе ткань, тем темнее"""
    p, n = r['p'], normals(r['p'], r['ix']); w = weld(p); _, f = np.unique(w, return_index=True); T = bvh(occ[0], occ[1]); g = np.random.default_rng(3); u = g.random((rays, 2)); t, h = 2 * np.pi * u[:, 0], np.sqrt(u[:, 1]); L = np.stack([h * np.cos(t), h * np.sin(t), np.sqrt(1 - h * h)], 1); out = np.zeros(len(f))
    for j, i in enumerate(f):
        z = n[i]; x = np.cross(z, [0, 1, 0.01] if abs(z[1]) < 0.9 else [1, 0, 0]); x /= np.linalg.norm(x) + 1e-9; y = np.cross(z, x); D = L[:, :1] * x + L[:, 1:2] * y + L[:, 2:] * z; o = Vector(p[i] + z * 0.0025); s = 0.0
        for v in D:
            c = T.ray_cast(o, Vector(v), reach)
            if c[0] is not None: s += 1 - c[3] / reach * 0.6
        out[j] = s / rays
    a = smooth(r, np.clip(1 - K * out, 0.2, 1)[w][:, None], 2)[:, 0]; return a

def grid(P, F, *mods):
    """прогоняем сетку через модификаторы Blender"""
    me = bpy.data.meshes.new('h'); me.from_pydata(P.tolist(), [], F.tolist()); me.update(); o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o)
    for kind, q in mods:
        k = o.modifiers.new(kind, kind); [setattr(k, a, v) for a, v in q.items()]
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles(); V = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', V); T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T); e.to_mesh_clear(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return V.reshape(-1, 3), T.reshape(-1, 3).astype(int)

def lap(P, F, it, k=0.5, tau=True):
    """сглаживание без усадки: шаг внутрь, шаг наружу. k можно задать каждой точке"""
    n = len(P); e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); g = np.asarray(A.sum(1)) + 1e-9; P = P.copy()
    for _ in range(it):
        P += (A @ P / g - P) * k
        if tau: P -= (A @ P / g - P) * (k * 1.04)
    return P

def tidy(P, F, big=0.0012):
    """только крупные куски, без лишних точек"""
    use, inv = np.unique(F, return_inverse=True); P, F = P[use], inv.reshape(-1, 3); _, lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (len(P), len(P))), False); A = np.bincount(lab[F[:, 0]], np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) / 2, lab.max() + 1); F = F[A[lab[F[:, 0]]] > big]; use, inv = np.unique(F, return_inverse=True); return P[use], inv.reshape(-1, 3)

def pits(P, F, it=3):
    """после упрощения попадаются точки-вмятины: соседи смотрят в одну сторону, а она в другую. Ставим такую посередине"""
    n = len(P); e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); g = np.asarray(A.sum(1)); P = P.copy(); k = 0
    for _ in range(it):
        N = normals(P, F); m = A @ N / g; l = np.linalg.norm(m, axis=1); bad = (l > 0.9) & ((N * m).sum(1) / (l + 1e-9) < 0.88); k += int(bad.sum()); P[bad] = (A @ P / g)[bad]
    print('   вмятин убрано', k); return P

def seen(P, F, occ, rays=150):
    """какие треугольники видно хоть откуда-то (у краёв остаётся полоска подкладки), без дыр и крошек"""
    V = [P] + [o[0] for o in occ]; off = np.cumsum([0] + [len(v) for v in V]); T = bvh(np.concatenate(V), np.concatenate([F] + [o[1] + off[i + 1] for i, o in enumerate(occ)])); g = np.random.default_rng(1); D = g.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); t = P[F]; C = t.mean(1); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; ok = np.zeros(len(F), bool); DV = [Vector(d) for d in D]; S = n @ D.T > 0.08
    for k in range(len(F)):
        o = Vector(C[k] + n[k] * 0.0008); c = 0
        for j in np.nonzero(S[k])[0]:
            if T.ray_cast(o, DV[j], 2.0)[0] is None:
                c += 1
                if c > 1: ok[k] = True; break
    for _ in range(2): v = np.zeros(len(P), bool); v[F[ok]] = True; ok = v[F].any(1)
    a, b, _ = pattern.neigh(F); A = pattern.area3(P, F)
    for what, small in ((False, 0.0016), (True, 0.004), (False, 0.0016)): m = ok == what; l = pattern.graph(len(F), a, b, m[a] & m[b]); ok[m & (np.bincount(l, A)[l] < small)] = not what
    return ok

def sew(P, F, occ, rim):
    """ткань заново: тонкую мятую поверхность утолщаем, собираем в ровную сетку, внутренность, которой не видно, выбрасываем"""
    V, T = grid(P, F, ('SOLIDIFY', dict(thickness=0.0048, offset=-1.0, use_rim=True, use_even_offset=False)), ('REMESH', dict(mode='VOXEL', voxel_size=0.0025, adaptivity=0.0))); print('   ровная сетка', len(T)); V = lap(V, T, 6); d = cKDTree(rim).query(V)[0]; V = lap(V, T, 70, 0.6 * (st(0.004, 0.011, d) * st(0.075, 0.05, d) * st(1.395, 1.42, V[:, 1]) * st(1.525, 1.505, V[:, 1]) * st(-0.008, -0.03, V[:, 2]))[:, None], False); x = np.abs(V[:, 0]); V = lap(V, T, 45, 0.6 * (st(0.086, 0.100, x) * st(0.140, 0.124, x) * st(1.484, 1.494, V[:, 1]) * st(0.055, 0.035, np.abs(V[:, 2])))[:, None], False)  # уступ на плече, где кончается край капюшона
    V, T = grid(V, T, ('DECIMATE', dict(ratio=min(1, 46000 / len(T)), use_collapse_triangulate=True))); V, T = tidy(V, T); ok = seen(V, T, occ); print('   видно', int(ok.sum()), 'из', len(T)); V, T = tidy(V, T[ok]); V = lap(V, T, 3); V, T = grid(V, T, ('DECIMATE', dict(ratio=min(1, 13000 / len(T)), use_collapse_triangulate=True))); V, T = tidy(V, T); return pits(V, T), T

STRIP = 30  # снизу картинки полоса под шнурки и металл, точек
def panels(P, F, hood, arm, J):
    """детали худи: перед 1, спинка 2, рукава 3 и 4 (разрез снизу), капюшон снаружи 5..7 и изнутри 8..10 по три полотна, изнанка у выреза 11.
    Режем на сантиметр в стороне от нарисованных швов: тогда строчка целиком лежит внутри детали и не рвётся на упрощённых моделях"""
    t = P[F]; C = t.mean(1); n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; x, y, z = C.T; ax = np.abs(x); h = hood[F].mean(1) > 0.5; jx, jy = abs(J['armL'][0]), J['armL'][1]; a = ((ax - jx - 0.022) * 0.95 - (y - jy) * 0.30 > -0.011) & ~h & (arm[F].mean(1) > 0.3); L = np.where(z < np.where(y > jy, -0.030, -0.041), 1, 2); L[a] = np.where(x[a] < 0, 3, 4); out = ((C - [0, jy + 0.06, -0.02]) * n).sum(1) > 0; L[h] = (5 + np.where(ax < 0.058, 0, np.where(x < 0, 1, 2)) + np.where(out, 0, 3))[h]; L[(L == 1) & (n[:, 2] > 0.1) & (ax < 0.13) & (y > jy - 0.17)] = 11
    a, b, ed = pattern.neigh(F); L = pattern.calm(F, L, a, b); cut = L[a] != L[b]
    for q, S in ((3, 'L'), (4, 'R')):
        j = [J[k + S] for k in ('arm', 'fore', 'hand')]; d = [j[1] - j[0], j[2] - j[1]]; d = [v / np.linalg.norm(v) for v in d]; mid = d[0] + d[1]; m = L == q; lo = (C - j[1]) @ mid > 0; th = np.zeros(len(F))
        for w, i in ((m & ~lo, 0), (m & lo, 1)): u = np.array([-np.sign(j[0][0]), -0.35, 0]); u = u - d[i] * (u @ d[i]); u /= np.linalg.norm(u); o = C[w] - j[i]; th[w] = np.arctan2(o @ np.cross(d[i], u), o @ u)
        cut |= (L[a] == q) & (L[b] == q) & (np.sign(th[a]) != np.sign(th[b])) & (np.abs(th[a]) < 1.2) & (np.abs(th[b]) < 1.2)
    return a, b, ed, pattern.whole(F, L, a, b, cut)

def tube(C, R, sides, u0, u1, v0, v1, cap=True):
    """шнурок: трубка по точкам, развёртка в прямоугольник"""
    C = np.asarray(C); n = len(C); t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); P, N, U, F = [], [], [], []; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; s /= s[-1]; x = np.cross(t[0], [0, 0, 1.0]); x /= np.linalg.norm(x)
    for i in range(n):
        x = x - t[i] * (x @ t[i]); x /= np.linalg.norm(x); y = np.cross(t[i], x)
        for j in range(sides + 1): a = 2 * np.pi * j / sides; d = x * np.cos(a) + y * np.sin(a); P.append(C[i] + d * R[i]); N.append(d); U.append([u0 + (u1 - u0) * s[i], v0 + (v1 - v0) * j / sides])
    for i in range(n - 1):
        for j in range(sides): a = i * (sides + 1) + j; b = a + sides + 1; F += [[a, a + 1, b], [a + 1, b + 1, b]]
    if cap: k = len(P); P.append(C[-1] + t[-1] * R[-1] * 0.4); N.append(t[-1]); U.append([u1, (v0 + v1) / 2]); a = (n - 1) * (sides + 1); F += [[a + j, a + j + 1, k] for j in range(sides)]
    P, N, F = np.array(P), np.array(N), np.array(F); w = np.cross(P[F[0, 1]] - P[F[0, 0]], P[F[0, 2]] - P[F[0, 0]])
    if w @ N[F[0, 0]] < 0: F = F[:, ::-1]
    return P, N, np.array(U), F

def box(c, h, px):
    """металлическая коробочка: 6 граней со своими нормалями"""
    P, N, U, F = [], [], [], []
    for a in range(3):
        for s in (-1, 1):
            n = np.zeros(3); n[a] = s; u = np.zeros(3); u[(a + 1) % 3] = 1; v = np.cross(n, u); k = len(P)
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)): P.append(np.array(c) + (n + u * i + v * j) * h); N.append(n * 0.8 + u * i * 0.42 + v * j * 0.42); U.append([(300 + i * 30) * px, (12 + j * 6) * px])
            F += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    N = np.array(N); return np.array(P), N / np.linalg.norm(N, axis=1, keepdims=True), np.array(U), np.array(F)

def cords(P, F, tops, sides, seg, low):
    """шнурки от люверсов у ворота вниз по груди и бегунок молнии: висят отвесно, лежат на самом выпуклом месте"""
    T = bvh(P, F); front = lambda x, y: (lambda h: h[0].z if h[0] is not None else None)(T.ray_cast(Vector((x, y, -0.6)), Vector((0, 0, 1)), 0.7)); L = []; px = 1 / 1024
    for sg, long in ((-1, 0.176), (1, 0.158)):
        x0, y0 = tops[sg]; Y = np.linspace(y0, y0 - long, seg); X = x0 + sg * 0.004 * np.sin(np.linspace(0, 2.4, seg)) - sg * 0.006 * np.linspace(0, 1, seg); Z = np.array([front(x, y) if front(x, y) is not None else np.nan for x, y in zip(X, Y)]); Z = np.interp(np.arange(seg), np.nonzero(~np.isnan(Z))[0], Z[~np.isnan(Z)]); Z = np.minimum.accumulate(Z) - 0.0024; Z[0] += 0.006; Z[1] += 0.0015; Z[1:] = np.convolve(np.r_[Z[1], Z[1:], Z[-1]], [0.25, 0.5, 0.25], 'valid'); C = np.stack([X, Y, Z], 1); k = seg - 3; R = np.full(seg, 0.0023)
        L.append(tube(C[:k + 1], R[:k + 1], sides, 6 * px, 150 * px, 5 * px, 19 * px, False)); L.append(tube(C[k:], np.full(seg - k, 0.0029), sides, 170 * px, 200 * px, 5 * px, 19 * px))
    # бегунок молнии: корпус и язычок
    x, y = low[0], low[1]; z = np.nanmin([q for q in (front(x + a, y - 0.008) for a in (-0.004, 0, 0.004)) if q is not None] or [low[2]]); z1 = np.nanmin([q for q in (front(x + a, y - 0.022) for a in (-0.003, 0, 0.003)) if q is not None] or [z])
    L.append(box((x, y - 0.006, z - 0.0012), (0.0042, 0.0062, 0.0026), px)); L.append(box((x, y - 0.0215, min(z, z1) - 0.0026), (0.0027, 0.0105, 0.0009), px)); return L

def border(rim, s, xc=0.0025, k=27):
    """край выреза с одной стороны ровной линией снизу вверх"""
    q = rim[(rim[:, 0] - xc) * s > -0.0005]; t = np.linspace(q[:, 1].min(), q[:, 1].max(), k); w = np.exp(-((q[:, 1][None] - t[:, None]) / 0.005) ** 2) + 1e-12; return w @ q / w.sum(1, keepdims=True)

def facing(lines, P, F, U, tee):
    """планка за молнией: от края ткани внутрь до футболки. Без неё сбоку между бортом и футболкой просвет"""
    nv = normals(P, F); isl = pattern.graph(len(P), np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]]); front = isl[cKDTree(P).query([0.075, lines[0][0, 1], -0.14])[1]]; j = np.nonzero((isl == front) & (nv[:, 2] < 0))[0]; tr = cKDTree(P[j]); out = []
    for L in lines:
        s = np.sign(L[-1, 0]); t = np.gradient(L, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); i = tr.query(L, k=24)[1]; n = nv[j[i]].mean(1); n -= t * (n * t).sum(1, keepdims=True); n /= np.linalg.norm(n, axis=1, keepdims=True); o = np.cross(t, n); o *= np.sign(o[:, :1] * s)
        d = [tee.ray_cast(Vector(a + b * 0.004), Vector(-b), 0.06)[3] for a, b in zip(L, n)]; d = ndimage.gaussian_filter1d(np.clip([0.012 if x is None else x for x in d], 0.012, 0.045), 1.0); A, B = L + o * 0.003 - n * 0.003, L + o * 0.014 - n * d[:, None]; u = lambda k: U[j[tr.query(L + o * k)[1]]]; K = len(L); f = np.array([[[a, a + 1, K + a], [a + 1, K + a + 1, K + a]] for a in range(K - 1)]).reshape(-1, 3); cp = np.r_[A, B]; w = np.cross(cp[f[0, 1]] - cp[f[0, 0]], cp[f[0, 2]] - cp[f[0, 0]])
        if w @ o[0] > 0: f = f[:, ::-1]
        cn = -o * d[:, None] - n * 0.011; cn /= np.linalg.norm(cn, axis=1, keepdims=True); out.append((cp, np.r_[cn, cn], np.r_[u(0.012), u(0.026)], f))
    return out

def behind(P, F, U, up):
    """изнанка у шеи: под край капюшона видно ткань с внутренней стороны. Кладём только там, где подкладки нет"""
    n = normals(P, F); C = P[F].mean(1); q = C - [0, up - 0.06, -0.02]; m = n[F].mean(1); m /= np.linalg.norm(m, axis=1, keepdims=True); k = (np.hypot(q[:, 0], q[:, 2]) < 0.21) & (C[:, 1] > up - 0.03) & ((m * q).sum(1) > 0.0); T = bvh(P, F); k[k] = [T.ray_cast(Vector(c - v * 0.0006), Vector(-v), 0.016)[0] is None for c, v in zip(C[k], m[k])]; u, i = np.unique(F[k], return_inverse=True); return (P[u] - n[u] * 0.003, -n[u], U[u], i.reshape(-1, 3)[:, ::-1]), u, 52

def split(r, moves):
    """переносим треугольники в развёртке, точки на границе раздваиваем"""
    g = {k: r[k].copy() for k in ('p', 'nr', 'uv', 'si', 'sw', 'ix')}
    for T, duv in moves:
        if not len(T): continue
        o, inv = np.unique(g['ix'][T], return_inverse=True); n = len(g['p']); g['ix'][T] = inv.reshape(-1, 3) + n
        for k in ('p', 'nr', 'uv', 'si', 'sw'): g[k] = np.concatenate([g[k], g[k][o]])
        g['uv'][n:] += duv
    use, inv = np.unique(g['ix'], return_inverse=True); g['ix'] = inv.reshape(-1, 3)
    for k in ('p', 'nr', 'uv', 'si', 'sw'): g[k] = g[k][use]
    return g

def inner(b, sx, lod, h):
    """футболка под худи: только то, что видно в вороте, и пара рядов под край. Под тканью прячем глубже, чтобы не вылезала"""
    I = {n: i for i, n in enumerate(b.N)}; up = b.joints(sx)['armL'][1]; r = b.get(f'{sx}_tee', lod); arm = b.weights(r)[:, [I[k] for k in ARMS]].sum(1); p, ix = r['p'], r['ix']; n = normals(p, ix); T = bvh(h['p'], h['ix']); w = weld(p); m = w.max() + 1; near = (p[:, 1] > up - 0.22) & (np.abs(p[:, 0]) < 0.16) & (arm < 0.25) & ((np.abs(p[:, 0]) < 0.115) | (p[:, 1] > up - 0.05)); push = np.full(len(p), 0.001 + 0.001 * lod); open_ = np.zeros(len(p), bool)
    for k in np.nonzero(near)[0]:
        c = T.ray_cast(Vector(p[k] - n[k] * 0.02), Vector(n[k]), 0.075)
        if c[0] is None: open_[k] = True
        else: push[k] = np.clip(0.0075 - (c[3] - 0.02), push[k], 0.022)
    v = np.zeros(m, bool); v[w[open_]] = True; F = w[ix]; ok = near[ix].all(1)
    for _ in range((5, 3, 2)[lod]): t = v[F].any(1) & ok; v[F[t]] = True
    # горловину под кожу не утягиваем, иначе кожа торчит сквозь неё зубцами
    E = np.sort(np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1); u, c = np.unique(E, axis=0, return_counts=True); e = np.unique(u[c == 1]); Q = np.zeros((m, 3)); Q[w] = p; e = e[(Q[e, 1] > up - 0.14) & (np.abs(Q[e, 0]) < 0.13)]; free = st(0.006, 0.034, cKDTree(Q[e]).query(p)[0]) if len(e) else 1
    keep = v[F].all(1) & ok; push = 0.0005 + np.maximum(push, smooth(r, push[:, None], 2)[:, 0]) * np.where(open_, 0.5, 1) * free; g = {k: r[k].copy() for k in ('p', 'nr', 'uv', 'si', 'sw')}; g['ix'] = ix[keep]; g['p'] = p - n * push[:, None]; return split(g, [])

def compact(b, new):
    """файл собираем заново: новые вещи вместо старых, без пустот"""
    B, out = bytes(b.B), bytearray()
    def add(raw):
        while len(out) % 4: out.append(0)
        at = len(out); out.extend(raw); return at
    for pid, P in b.P.items():
        for i, L in enumerate(P['lods']):
            if pid in new:
                g = new[pid][i]; n = len(g['p']); big = int(n > 65535); I_ = g['ix'].reshape(-1); raw = np.concatenate([np.round(g['p'] * 16000), np.zeros((n, 1))], 1).astype(np.int16).tobytes() + g['nr'].astype(np.int8).tobytes() + np.round(np.clip(g['uv'], 0, 1) * 65535).astype(np.uint16).tobytes() + g['si'].astype(np.uint8).tobytes() + g['sw'].astype(np.uint8).tobytes() + I_.astype(np.uint32 if big else np.uint16).tobytes(); P['lods'][i] = [add(raw), n, len(I_), big]
            else: L[0] = add(B[L[0]:L[0] + L[1] * 24 + L[2] * (4 if L[3] else 2)])
    for F in b.M['fine'].values():
        for L in F['lods']: L[0] = add(B[L[0]:L[0] + L[1] * 8])
    while len(out) % 4: out.append(0)
    b.B = out

def main(d, tex=True):
    b = Bin(d); assert not b.M.get('hood'), 'уже сделано'; new = {}; N_ = lambda g: normals(g['p'], g['ix']); fits = {}
    for sx in 'mf': r, p, q, hood, X = fits[sx] = fit(b, sx, None); mv = np.linalg.norm(q - p, axis=1); print(sx, 'капюшон', int((hood > 0.5).sum()), 'точек, сдвиг до', round(mv.max() * 100, 1), 'см, в среднем', round(mv.mean() * 1000, 1), 'мм')
    # ── мужская: шьём заново. Бегунок и двойники из исходной сетки не берём ──
    r, p, q, hood, X = fits['m']; w = weld(p); n = w.max() + 1; P = np.zeros((n, 3)); P[w] = q; F = w[r['ix']]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; _, f = np.unique(np.sort(F, 1), axis=0, return_index=True); F = F[np.sort(f)]; _, lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (n, n)), False); F = F[lab[F[:, 0]] == np.bincount(lab[F[:, 0]]).argmax()]; use, inv = np.unique(F, return_inverse=True); P, F = P[use], inv.reshape(-1, 3)
    P, F, rim_ = clip(P, F, neckline(P, 1.335, 1.505)); rim_ = P[rim_]; use, inv = np.unique(F, return_inverse=True); P, F = P[use], inv.reshape(-1, 3); print('   вырез:', len(rim_), 'точек, низ', np.round(rim_[rim_[:, 1].argmin()], 3), 'верх', np.round(rim_[rim_[:, 1].argmax()], 3))
    occ = [(g['p'] + N_(g) * k, g['ix']) for g, k in ((b.get(q), k) for q, k in (('m_head0', 0), ('m_tee', 0.003), ('m_jeans', -0.012), ('m_arms', 0.004), ('m_hands', 0)))]
    g = occ[1]; occ[1] = (g[0], g[1][(g[0][g[1]][:, :, 1] > 1.2).all(1)]); V, T = sew(P, F, occ, rim_)  # футболка ниже груди шире худи, там она не заслон
    qn = N_(dict(p=q, ix=r['ix'])); t6 = cKDTree(np.c_[q, qn * 0.02]); near = lambda V, T, k=6: (lambda dd, i: (i, (1 / (dd + 1e-3)) / (1 / (dd + 1e-3)).sum(1, keepdims=True)))(*t6.query(np.c_[V, normals(V, T) * 0.02], k=k)); Wm = b.weights(r); masks = None
    i, k = near(V, T); old, T, U, _ = pattern.unwrap(V, T, *panels(V, T, (hood[i] * k).sum(1), (Wm[:, [b.N.index(z) for z in ARMS]].sum(1)[i] * k).sum(1), b.joints('m')), strip=STRIP); V = V[old]
    lines = [q[q[:, 1] < X['up'] + 0.082] for q in (border(rim_, s) for s in (-1, 1))]  # выше молнии планка не нужна
    # кромка выреза: гуще точек, чтобы мерить расстояние
    d0 = cKDTree(rim_); pr = d0.query_pairs(0.022, output_type='ndarray'); rim_ = np.concatenate([rim_] + [rim_[pr[:, 0]] * (1 - t) + rim_[pr[:, 1]] * t for t in (0.25, 0.5, 0.75)]); rd = cKDTree(rim_).query(V)[0]; fr = np.nonzero((np.abs(V[:, 0] - 0.0025) < 0.004) & (V[:, 2] < -0.08) & (V[:, 1] > 1.29) & (V[:, 1] < 1.36))[0]; lowv = fr[V[fr, 1].argmax()]; print('   бегунок у точки', np.round(V[lowv], 3))
    # уровни попроще: из той же сетки вместе с развёрткой
    lods = [(V, T, U)]; wl = weld(V); G = np.zeros((wl.max() + 1, 3)); G[wl] = V; GF = wl[T]; GU = U[T]
    for k in (0.36, 0.048): a, f, u = meshops.decimate(G, GF, GU, k); a, f, u, _, _ = meshops.split(a, f, u); lods.append((a, f, u))
    for sx in 'mf':
        pid = f'{sx}_hoodie'; r2, _, q2, _, X2 = fits[sx]; W0 = Wm if sx == 'm' else b.weights(r2); up = X2['up']; out = []; hd = b.get(f'{sx}_head0'); a0 = None
        for lod, (V, T, U) in enumerate(lods):
            i, k = near(V, T); g0 = dict(p=V, ix=T); mv = smooth(g0, ((q2 - q)[i] * k[..., None]).sum(1), (22, 12, 6)[lod]) if sx == 'f' else 0; P2 = V + mv; W = smooth(g0, (W0[i] * k[..., None]).sum(1), 4)
            # у капюшона две стороны: обе ведут одни и те же кости, иначе изнанка вылезает, когда опускают руки
            if lod == 0: o = (P2[:, 1] > up - 0.14) & (np.abs(P2[:, 0]) < 0.26) & (((P2 - [0, up - 0.06, -0.02]) * normals(P2, T)).sum(1) > 0); Wo = cKDTree(P2[o]), W[o]
            dd, j = Wo[0].query(P2, k=14); e = np.exp(-(dd / 0.011) ** 2) + 1e-9; e /= e.sum(1, keepdims=True); z = (st(up - 0.10, up - 0.05, P2[:, 1]) * st(0.235, 0.19, np.abs(P2[:, 0])))[:, None]; W = W * (1 - z) + (Wo[1][j] * e[..., None]).sum(1) * z
            si, sw = top4(W); sw = np.round(sw * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); hm = np.clip((hood[i] * k).sum(1), 0, 1); am = W[:, [b.N.index(z) for z in ARMS]].sum(1)
            if lod == 0: low = P2[lowv].copy(); low[0] += 0.0025 - V[lowv, 0]; tops = {}; ups = fits['m'][4]['up']
            if lod == 0:
                for sg in (-1, 1): c = np.array([sg * 0.056, ups - 0.0125]); w0 = V[:, 2] < -0.05; e = np.where(w0, np.hypot(*(V[:, :2] - c).T), 9); j = np.argsort(e)[:4]; tops[sg] = c + (P2[j] - V[j])[:, :2].mean(0)
                a0 = shade(dict(p=P2, ix=T), (np.concatenate([P2, hd['p']]), np.concatenate([T, hd['ix'] + len(P2)]))); A = a0; at = cKDTree(P2)
            else: A = a0[at.query(P2)[1]]
            g = dict(p=P2, nr=np.c_[np.round(normals(P2, T) * 127), np.round(A * 127)], uv=U, si=si, sw=sw, ix=T)
            if lod < 2:
                tq = cKDTree(P2); more = [(c, None, 118) for c in cords(P2, T, tops, 8 - 3 * lod, 13 - 4 * lod, low)]
                for c in facing([l[::1 + lod] + (0 if sx == 'm' else mv[cKDTree(V).query(l[::1 + lod])[1]]) for l in lines], P2, T, U, bvh(X2['T']['p'], X2['T']['ix'])): more.append((c, np.tile(tq.query(c[0][:len(c[0]) // 2])[1], 2), 60))
                more.append(behind(P2, T, U, up))
                for (cp, cn, cu, cf), e, ao in more: e = np.full(len(cp), tq.query(cp)[1][len(cp) // 2]) if e is None else e; m0 = len(g['p']); g = dict(p=np.r_[g['p'], cp], nr=np.r_[g['nr'], np.c_[np.round(cn * 127), np.full(len(cp), ao)]], uv=np.r_[g['uv'], cu], si=np.r_[g['si'], si[e]], sw=np.r_[g['sw'], sw[e]], ix=np.r_[g['ix'], cf + m0]); hm = np.r_[hm, np.zeros(len(cp))]
            if lod == 0 and sx == 'm': masks = np.stack([hm, np.r_[rd, np.full(len(hm) - len(rd), 9.0)]], 1)
            out.append(g)
        new[pid] = out; h = hd; _, sp, sn = cloud([(h['p'], N_(h), h['ix'][(h['p'][h['ix']][:, :, 1] < up + 0.12).all(1)])], 0.004); m = (sp[:, 1] < up + 0.11) & (sp[:, 1] > up - 0.17) & (np.abs(sp[:, 0]) < 0.2); sp, sn = sp[m], sn[m]; k = ((np.arctan2(sp[:, 0], -(sp[:, 2] + 0.02)) / (2 * np.pi) + 0.5) * 48).astype(int) % 48; b.P[pid]['neck'] = [min(x, y) for x, y in zip(ring(out[0], (sp, sn, k), up), b.P[f'{sx}_tee']['neck'])]; print('   ворот', b.P[pid]['neck'][::6])  # в капюшоне шею видно до самой футболки
        T = b.P[f'{sx}_tee']; b.P[f'{sx}_inner'] = {**{k: T[k] for k in ('sex', 'slot', 'mat', 'layer', 'fab', 'tint')}, 'bare': 0, 'bareleg': 0, 'neck': T['neck'], 'lods': [None] * 3}; new[f'{sx}_inner'] = [inner(b, sx, l, out[0]) for l in range(3)]
    compact(b, new); b.M['hood'] = 1; open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); np.save(f'{d}/hood.npy', masks); print('файл', len(b.B), {k: [l[1:3] for l in b.P[k]['lods']] for k in new})
    if tex: import hoodtex; hoodtex.bake(d); os.remove(f'{d}/hood.npy')
if __name__ == '__main__': main(sys.argv[1], '--notex' not in sys.argv)
