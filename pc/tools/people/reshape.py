# Посадка одежды после сборки: вещи ближе к телу, капюшон лежит на плечах, а не торчит крыльями, рукава тоньше, пояс не протыкают штаны.
# Меняет только места и нормали точек (и кости капюшона), порядок и развёртка те же. Запуск: python reshape.py <папка с people.bin и people.json> [куда]
import sys, os, json, numpy as np, bpy
from scipy.spatial import cKDTree
from scipy import ndimage

class Bin:
    def __init__(s, d): s.M = json.load(open(f'{d}/people.json')); s.B = bytearray(open(f'{d}/people.bin', 'rb').read()); s.N = s.M['bones']; s.P = s.M['parts']; s.c = {}
    def get(s, pid, lod=0):
        k = (pid, lod)
        if k in s.c: return s.c[k]
        o, n, m, big = s.P[pid]['lods'][lod]; q = lambda t, off, c: np.frombuffer(s.B, t, c, off).copy()
        r = dict(o=o, n=n, p=q(np.int16, o, n * 4).reshape(-1, 4)[:, :3] / 16000.0, nr=q(np.int8, o + n * 8, n * 4).reshape(-1, 4), uv=q(np.uint16, o + n * 12, n * 2).reshape(-1, 2) / 65535.0, si=q(np.uint8, o + n * 16, n * 4).reshape(-1, 4), sw=q(np.uint8, o + n * 20, n * 4).reshape(-1, 4), ix=q(np.uint32 if big else np.uint16, o + n * 24, m).reshape(-1, 3).astype(int))
        s.c[k] = r; return r
    def put(s, r):
        o, n = r['o'], r['n']; w = lambda off, a: s.B.__setitem__(slice(off, off + a.nbytes), a.tobytes())
        w(o, np.concatenate([np.round(r['p'] * 16000), np.zeros((n, 1))], 1).astype(np.int16)); w(o + n * 8, r['nr'].astype(np.int8)); w(o + n * 12, np.round(r['uv'] * 65535).astype(np.uint16)); w(o + n * 16, r['si'].astype(np.uint8)); w(o + n * 20, r['sw'].astype(np.uint8))
    def cut(s, pid, lod, ix): L = s.P[pid]['lods'][lod]; a = ix.reshape(-1).astype(np.uint32 if L[3] else np.uint16); o = L[0] + L[1] * 24; s.B[o:o + a.nbytes] = a.tobytes(); print(f'{pid} уровень {lod}: точек рисунка {L[2]} → {len(a)}'); L[2] = len(a)
    def weights(s, r): W = np.zeros((r['n'], len(s.N))); [np.add.at(W, (np.arange(r['n']), r['si'][:, j]), r['sw'][:, j] / 255.0) for j in range(4)]; return W
    def joints(s, sx): out = {}; [out.__setitem__(k, -np.array(a[:9]).reshape(3, 3) @ np.array(a[9:])) for k, a in zip(s.N, s.M['skel'][sx]['M'])]; return out  # место сустава на слепленном теле

def weld(p): _, i = np.unique(np.round(p * 8000).astype(np.int64), axis=0, return_inverse=True); return i.reshape(-1)
def normals(p, ix):
    w = weld(p); N = np.zeros((w.max() + 1, 3)); a, b, c = p[ix[:, 0]], p[ix[:, 1]], p[ix[:, 2]]
    for i, (x, y, z) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        u, v = y - x, z - x; n = np.cross(u, v); l = np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; g = np.arccos(np.clip((u * v).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-12), -1, 1))[:, None]; np.add.at(N, w[ix[:, i]], n / l * g)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; return N[w]
def cloud(parts, step=0.006):
    """частые точки на поверхности с нормалями"""
    P, N = [], []
    for p, n, ix in parts:
        a, b, c = p[ix[:, 0]], p[ix[:, 1]], p[ix[:, 2]]; na, nb, nc = n[ix[:, 0]], n[ix[:, 1]], n[ix[:, 2]]; L = np.maximum.reduce([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)]); K = np.clip(np.ceil(L / step).astype(int), 1, 9)
        for k in np.unique(K):
            m = K == k
            for i in range(k + 1):
                for j in range(k + 1 - i): u, v = i / k, j / k; w = 1 - u - v; P.append(a[m] * w + b[m] * u + c[m] * v); N.append(na[m] * w + nb[m] * u + nc[m] * v)
    P, N = np.concatenate(P), np.concatenate(N); return cKDTree(P), P, N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
def smooth(r, D, it=4, keep=0.4):
    """сглаживаем сдвиг по соседям, чтобы вещь не мялась"""
    w = weld(r['p']); n = w.max() + 1; e = np.unique(np.sort(np.concatenate([w[r['ix'][:, [0, 1]]], w[r['ix'][:, [1, 2]]], w[r['ix'][:, [2, 0]]]]), 1), axis=0); V = np.zeros((n, D.shape[1])); c = np.zeros(n); np.add.at(V, w, D); np.add.at(c, w, 1); V /= c[:, None]; deg = np.bincount(e.reshape(-1), minlength=n)[:, None] + 1e-9
    for _ in range(it): S = np.zeros_like(V); np.add.at(S, e[:, 0], V[e[:, 1]]); np.add.at(S, e[:, 1], V[e[:, 0]]); V = V * keep + S / deg * (1 - keep)
    return V[w]
def relax(r, p, m, it=30):
    """разглаживаем смятые места; m — сила от 0 до 1 на точку. Кромка едет только вдоль кромки, иначе подол бы поджался"""
    w = weld(r['p']); n = w.max() + 1; e, k = np.unique(np.sort(np.concatenate([w[r['ix'][:, [0, 1]]], w[r['ix'][:, [1, 2]]], w[r['ix'][:, [2, 0]]]]), 1), axis=0, return_counts=True); e, k = e[e[:, 0] != e[:, 1]], k[e[:, 0] != e[:, 1]]
    V, M, c = np.zeros((n, 3)), np.zeros((n, 1)), np.zeros((n, 1)); np.add.at(V, w, p); np.add.at(M, w, m[:, None]); np.add.at(c, w, 1); V /= c; M /= c; rim = np.zeros(n, bool); rim[e[k == 1]] = True; d = np.concatenate([np.c_[e, k], np.c_[e[:, ::-1], k]]); d = d[~rim[d[:, 0]] | (d[:, 2] == 1)]; g = np.bincount(d[:, 0], minlength=n)[:, None] + 1e-9
    for _ in range(it): S = np.zeros_like(V); np.add.at(S, d[:, 0], V[d[:, 1]]); V += (S / g - V) * M * 0.7
    return V[w]
def folds(r, p, lim=0.6):
    """где ткань смята: треугольник смотрит не туда, куда соседи"""
    ix = r['ix']; n = smooth(r, normals(p, ix), 10); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; t = np.cross(p[ix[:, 1]] - p[ix[:, 0]], p[ix[:, 2]] - p[ix[:, 0]]); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
    bad = (t * n[ix].mean(1)).sum(1) < lim; f = np.zeros(len(p)); f[ix[bad].reshape(-1)] = 1; return np.clip(smooth(r, f[:, None], 5)[:, 0] * 5, 0, 1)
def hem(q, p, lo, hi, sel):
    """низ ровный: по кругу ищем нижнюю кромку, сглаживаем её и сдвигаем полосу под ней"""
    n = 72; k = ((np.arctan2(q[:, 0], q[:, 2] + 0.03) / (2 * np.pi) + 0.5) * n); m = sel & (p[:, 1] < hi); Y = np.full(n, 9.0); np.minimum.at(Y, k[m].astype(int) % n, q[m, 1]); ok = Y < 8; Y = np.interp(np.arange(n), np.arange(n)[ok], Y[ok], period=n); T = ndimage.gaussian_filter1d(ndimage.median_filter(Y, 9, mode='wrap'), 3, mode='wrap')
    d = np.interp(k - 0.5, np.arange(n), T - Y, period=n); q = q.copy(); q[:, 1] += d * st(hi, lo, q[:, 1]) * sel; return q
def edge(y, hit, up):
    """сверху вниз по шее: где кожа ушла под ткань и дальше уже не выходит хотя бы сантиметр"""
    if not len(y): return up
    for t in np.arange(y.max(), y.min(), -0.003):
        m = (y <= t) & (y > t - 0.012)
        if m.sum() > 2 and hit[m].mean() > 0.93: return t
    return y.min()
def belt(p, lim=None, n=60, m=14, y0=0.965, y1=1.09):
    """шлёвки и бирки на поясе не торчат дальше 3 мм от самих штанов"""
    A = (np.arctan2(p[:, 0], p[:, 2] + 0.03) / (2 * np.pi) + 0.5) * n; H = (p[:, 1] - y0) / (y1 - y0) * m; r = np.hypot(p[:, 0], p[:, 2] + 0.03); on = (H >= 0) & (H < m)
    if lim is None:
        G = np.full((n, m), 9.0); np.minimum.at(G, (A[on].astype(int) % n, H[on].astype(int)), r[on]); G = ndimage.median_filter(G, (7, 1), mode='wrap')
        for _ in range(m): G = np.where(G > 8, ndimage.minimum_filter(G, 3, mode=('wrap', 'nearest')), G)
        lim = ndimage.gaussian_filter(G, (1.2, 0.8), mode=('wrap', 'nearest')) + 0.003
    L = ndimage.map_coordinates(np.pad(lim, ((2, 2), (0, 0)), mode='wrap'), [A - 0.5 + 2, np.clip(H - 0.5, 0, m - 1)], order=1, mode='nearest'); k = 1 - np.maximum(r - L, 0) / (r + 1e-6) * st(y0, 1.0, p[:, 1]); q = p.copy(); q[:, 0] *= k; q[:, 2] = (p[:, 2] + 0.03) * k - 0.03; return q, lim
def slits(r, q, sel):
    """прорези карманов стягиваем в линию, в них было видно насквозь"""
    w = weld(r['p']); e, k = np.unique(np.sort(np.concatenate([w[r['ix'][:, [0, 1]]], w[r['ix'][:, [1, 2]]], w[r['ix'][:, [2, 0]]]]), 1), axis=0, return_counts=True); e = e[(k == 1) & (e[:, 0] != e[:, 1])]; L = np.arange(w.max() + 1)
    while True:
        N = L.copy(); mn = L[e].min(1); np.minimum.at(N, e[:, 0], mn); np.minimum.at(N, e[:, 1], mn)
        if (N == L).all(): break
        L = N
    rim = np.zeros(len(L), bool); rim[e] = True; D = np.zeros_like(q)
    for i in np.unique(L[rim]):
        m = rim[w] & (L[w] == i); c = q[m].mean(0); s = np.linalg.svd(q[m] - c, full_matrices=False)
        if sel[m].min() and np.ptp((q[m] - c) @ s[2][0]) < 0.3: D[m] = c + ((q[m] - c) @ s[2][0])[:, None] * s[2][0] - q[m]; print('  прорезь', c.round(2))
    return q + np.where(np.abs(D).sum(1, keepdims=True) > 0, D, smooth(r, D, 3))
def hang(q, sel, solid, y0=0.36, y1=1.32):
    """пальто свисает ровно от плеч и бёдер: крупную форму задаёт тело, мелкие складки остаются"""
    na, ny = 48, 34; A = lambda v: (np.arctan2(v[:, 0], v[:, 2] + 0.03) / (2 * np.pi) + 0.5) * na; H = lambda v: (v[:, 1] - y0) / (y1 - y0) * (ny - 1); R = lambda v: np.hypot(v[:, 0], v[:, 2] + 0.03)
    def grid(v, f, base): G = np.full((na, ny), base); h = np.round(H(v)).astype(int); m = (h >= 0) & (h < ny); f.at(G, (A(v)[m].astype(int) % na, h[m]), R(v)[m]); return G
    B = grid(solid, np.maximum, 0.0); B = ndimage.maximum_filter(B, (3, 1), mode=('wrap', 'nearest')); Y = np.arange(ny); E = np.zeros_like(B)
    for a in range(na):  # натянутая нить сверху вниз
        hull = []
        for y in Y:
            while len(hull) > 1 and (hull[-1][1] - hull[-2][1]) * (y - hull[-2][0]) <= (B[a, y] - hull[-2][1]) * (hull[-1][0] - hull[-2][0]): hull.pop()
            hull.append((y, B[a, y]))
        E[a] = np.interp(Y, [t[0] for t in hull], [t[1] for t in hull])
        top = int(E[a].argmax()); E[a, :top] = np.maximum(E[a, :top], E[a].max())  # ниже бёдер прямо вниз
    E = ndimage.gaussian_filter(E, (1.5, 1.5), mode=('wrap', 'nearest')) + 0.024; v = q[sel]; S = np.zeros((na, ny)); C = np.zeros((na, ny)); h = np.clip(np.round(H(v)).astype(int), 0, ny - 1); np.add.at(S, (A(v).astype(int) % na, h), R(v)); np.add.at(C, (A(v).astype(int) % na, h), 1); g = lambda x: ndimage.gaussian_filter(x, (1.0, 1.0), mode=('wrap', 'nearest')); S = g(S) / (g(C) + 1e-6)
    at = lambda G, u: ndimage.map_coordinates(np.pad(G, ((2, 2), (0, 0)), mode='wrap'), [A(u) - 0.5 + 2, np.clip(H(u), 0, ny - 1)], order=1, mode='nearest'); out = q.copy(); f = sel * st(y1, y1 - 0.14, q[:, 1]); r = R(q); k = 1 + f * np.clip((at(E, q) - at(S, q)) / (r + 1e-6), -0.5, 0.5); out[:, 0] *= k; out[:, 2] = (q[:, 2] + 0.03) * k - 0.03; return out
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))  # плавно от 0 к 1; при a > b наоборот

# вещь: [рукав, плечо рукава (доля толщины)], насколько близко к телу (зазор, доля остатка), подол поверх штанов
HOW = {
    'hoodie': dict(arm=(0.88, 0.80), near=(0.016, 0.42), hem=1, hood=1, flat=1), 'puffer': dict(arm=(0.86, 0.78), near=(0.034, 0.7), hem=1), 'tee': dict(arm=(0.95, 0.9), hem=1), 'polo': dict(arm=(0.95, 0.9), hem=1), 'stripe': dict(arm=(0.93, 0.88), hem=1), 'shirt': dict(arm=(0.93, 0.87), hem=1),
    'jacket': dict(arm=(0.93, 0.86), hem=1), 'denim': dict(arm=(0.93, 0.86), hem=1), 'sweater': dict(arm=(0.95, 0.9), hem=1), 'knit': dict(arm=(0.94, 0.88), hem=1), 'suit': dict(arm=(0.94, 0.88)), 'suit2': dict(arm=(0.94, 0.88)), 'work': dict(arm=(0.95, 0.9)), 'coat': dict(arm=(0.93, 0.87), near=(0.03, 0.4), flat=1, hang='m'), 'copshirt': dict(arm=(0.95, 0.9)),
    'under': dict(arm=(0.93, 0.87)), 'arms': dict(arm=(0.93, 0.84)), 'blouse': dict(arm=(0.96, 0.92), hem=1), 'lace': dict(arm=(0.96, 0.92), hem=1),
}
def bands(b, orig, tex):
    """полосы на рукавах героя: меряем по выпрямленной руке, иначе на сгибе локтя они рвались"""
    from PIL import Image
    J, M = b.M['skel']['m']['J'], b.M['skel']['m']['M']; I = {n: i for i, n in enumerate(b.N)}; W = b.weights(orig); P0 = np.zeros_like(orig['p'])
    for i in range(len(b.N)): A = np.array(M[i][:9]).reshape(3, 3).T; P0 += W[:, i:i + 1] * (orig['p'] @ A.T + np.array(M[i][9:]) + np.array(J[i]))
    im = np.asarray(Image.open(f'{tex}/elvs_hooded_sweat_jacket1.webp').convert('RGBA'), np.float32) / 255; n = im.shape[0]; T = np.full((n, n), -1.0); arm = W[:, I['armL']] + W[:, I['armR']]; fore = W[:, I['foreL']] + W[:, I['foreR']]; t = J[I['armL']][1] - P0[:, 1]; on = arm + fore
    for f in orig['ix']:
        if on[f].min() < 0.35: continue
        q = np.stack([orig['uv'][f, 0] * n - 0.5, (1 - orig['uv'][f, 1]) * n - 0.5], 1); x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 1, n - 1); d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((q[1, 1] - q[2, 1]) * (X - q[2, 0]) + (q[2, 0] - q[1, 0]) * (Y - q[2, 1])) / d; v = ((q[2, 1] - q[0, 1]) * (X - q[2, 0]) + (q[0, 0] - q[2, 0]) * (Y - q[2, 1])) / d; w = 1 - u - v; k = (u >= -0.25) & (v >= -0.25) & (w >= -0.25)
        T[Y[k], X[k]] = (u * t[f[0]] + v * t[f[1]] + w * t[f[2]])[k]
    for a, c, col in ((0.085, 0.185, (0.36, 0.37, 0.4)), (0.197, 0.205, (0.5, 0.51, 0.54)), (0.215, 0.223, (0.5, 0.51, 0.54))): e = 0.0012; k = np.clip(np.minimum(T - a, c - T) / e + 0.5, 0, 1)[..., None]; im[..., :3] = im[..., :3] * (1 - k) + np.array(col) * k; im[..., 3:] *= 1 - k
    Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{tex}/hoodie_band.webp', quality=92, method=5, exact=True)
def hand(b, sx, S):
    """расслабленная кисть: пальцы вместе, большой прижат. У слепка они растопырены"""
    I = {n: i for i, n in enumerate(b.N)}
    for lod in range(3):
        g = b.get(f'{sx}_hands', lod); W = b.weights(g); p = g['p']
        for x in 'LR':
            H, T, K, F = S['hand' + x], S['tip' + x], S['thumb' + x], S['fing' + x]; L = np.linalg.norm(T - H); d = (T - H) / L; k = L / 0.1375; me = np.sign(p[:, 0]) == np.sign(H[0]); f = W[:, I['fing' + x]] + W[:, I['tip' + x]]; q = p - H; Q = q[me & (f > 0.5)]
            n = np.linalg.svd(Q - Q.mean(0), full_matrices=False)[2][2]; lat = np.cross(n, d); lat /= np.linalg.norm(lat); lat *= -np.sign((K - H) @ lat); a, y = q @ d / k, q @ lat / k  # y: от большого пальца к мизинцу
            C, V, Z, M = np.array([-0.045, -0.0115, 0.0155, 0.0425]), np.array([-0.18, 0.0, 0.17, 0.23]), np.array([-0.03, 0.0, 0.03, 0.06]), np.array([0.005, 0.0, -0.003, -0.008]); i = np.abs(y[:, None] - (C + V * (a[:, None] - 0.132))).argmin(1)
            t = st(0.1, 0.135, a) * np.clip(f * 1.4, 0, 1) * me; p += ((M[i] - (V[i] - Z[i]) * np.maximum(a - 0.11, 0)) * t * k)[:, None] * lat
            w = W[:, I['thumb' + x]] * me; ang = 0.3; ax = n * np.sign(np.cross(n, d) @ lat); u = p - K; c, s = np.cos(ang), np.sin(ang); r = u * c + np.cross(ax, u) * s + (u @ ax)[:, None] * ax * (1 - c); r2 = u * c - np.cross(ax, u) * s + (u @ ax)[:, None] * ax * (1 - c); far = w > 0.8
            if far.any(): r = r if (r[far] @ lat).mean() > (r2[far] @ lat).mean() else r2
            p += (r - u) * (w * w)[:, None]
        nn = normals(p, g['ix']); m = W[:, [I[k + x] for k in ('fing', 'tip', 'thumb') for x in 'LR']].sum(1) > 0.05; g['nr'][m, :3] = np.round(nn[m] * 127); b.put(g)
def knot(b):
    """пучок: круглый узел с мягкими витками. Раньше щели между витками были чёрными, и он был похож на бургер"""
    for lod in range(3):
        g = b.get('m_h_knot', lod); p = g['p']; c = (p.min(0) + p.max(0)) / 2; up = np.array([0, 0.86, 0.5]); up /= np.linalg.norm(up); q = p - c; h = q @ up; r = q - h[:, None] * up; R = np.linalg.norm(r, axis=1); e = np.sqrt((R / 0.031) ** 2 + (h / 0.0265) ** 2) + 1e-6
        ball = q / e[:, None]; g['p'] = c + q * 0.38 + ball * 0.62; n = normals(g['p'], g['ix']); s = ball / (np.linalg.norm(ball, axis=1, keepdims=True) + 1e-9); n = n * np.sign((n * s).sum(1, keepdims=True) + 1e-9); n = n * 0.55 + s * 0.45; g['nr'][:, :3] = np.round(n / np.linalg.norm(n, axis=1, keepdims=True) * 127); g['nr'][:, 3] = np.maximum(g['nr'][:, 3], 100); g['uv'] = np.stack([g['uv'][:, 0] + 0.384, 0.56 + (g['uv'][:, 1] - 0.08) * 0.71], 1); b.put(g)  # и пряди светлые, без провалов
def apply(src, dst=None):
    b, b0 = Bin(src), Bin(src); assert not b.M.get('shape'), 'уже пересажено, нужен файл сразу после сборки'; I = {n: i for i, n in enumerate(b.N)}
    for sx in 'mf':
        S = b.joints(sx); up = S['armL'][1]; body = [b.get(f'{sx}_{k}') for k in ('tee', 'arms', 'head0', 'hands')]; tr, bp, bn = cloud([(r['p'] - normals(r['p'], r['ix']) * (0.005 if i == 0 else 0), normals(r['p'], r['ix']), r['ix']) for i, r in enumerate(body)])
        r = body[3]; ht, hp, hn = cloud([(r['p'], normals(r['p'], r['ix']), r['ix'])])
        legs = [cloud([(r['p'], normals(r['p'], r['ix']), r['ix'])]) for r in (b.get(k) for k in b.P if k.startswith(sx + '_') and b.P[k]['slot'] == 'legs' and 'shorts' not in k)]
        # пояс штанов с биркой и шлёвками прижат к телу, иначе протыкает свитер
        for k in [k for k in b.P if k.startswith(sx + '_') and b.P[k]['slot'] == 'legs']:
            lim = None
            for lod in range(3): g = b.get(k, lod); g['p'], lim = belt(g['p'], lim); b.put(g)
        for name, h in HOW.items():
            pid = f'{sx}_{name}'
            if pid not in b.P: continue
            r = b.get(pid); p = r['p'].copy(); W = b.weights(r); q = p.copy()
            # ближе к телу
            hood = np.zeros(len(p))
            if h.get('near') or h.get('hood'):
                d, i = tr.query(p); u = p - bp[i]; l = np.linalg.norm(u, axis=1, keepdims=True); d0, k = h['near']
                if h.get('hood'): hood = st(up - 0.03, up + 0.025, p[:, 1]) * st(0.02, 0.04, d) * st(0.05, 0.09, np.abs(p[:, 0])); hood = smooth(r, hood[:, None], 6)[:, 0]
                kk = k * (1 - hood) + 0.30 * hood; kk = kk * (1 - 0.45 * st(1.10, 1.18, p[:, 1]) * st(1.42, 1.34, p[:, 1]) * st(-0.06, -0.12, p[:, 2]) * (sx == 'm') * bool(h.get('hood'))); want = np.where(d > d0, d0 + (d - d0) * kk, d)[:, None]; low = st(0.93, 1.02, p[:, 1])[:, None] if name != 'puffer' else 1; q = q + smooth(r, (u / (l + 1e-9)) * (want - l) * (l > d0) * low, 5)
                # края капюшона собираем к шее
                q[:, 0] -= np.sign(p[:, 0]) * hood * 0.028 * st(0.08, 0.19, np.abs(p[:, 0]))
            # руки тоньше: точки идут к оси кости, у плеча сильнее
            D = np.zeros_like(p); f1, f0 = h['arm']
            for x in 'LR':
                for a, e, w, F in ((S['arm' + x], S['fore' + x], W[:, I['arm' + x]], lambda t: f0 + (f1 - f0) * st(0.1, 0.65, t)), (S['fore' + x], S['hand' + x], W[:, I['fore' + x]], lambda t: f1 + (1 - f1) * st(0.35, 0.72, t))):
                    v = e - a; t = ((q - a) @ v) / (v @ v); c = a + np.clip(t, 0, 1)[:, None] * v; D += (q - c) * ((F(t) - 1) * w * (1 - hood))[:, None]
            q = q + (smooth(r, D, 3) if name != 'arms' else D)
            # кисть с запястьем не протыкает рукав
            sl = W[:, [I[k + x] for k in ('fore', 'hand') for x in 'LR']].sum(1)
            for _ in range(2): d, i = ht.query(q); s = ((q - hp[i]) * hn[i]).sum(1); q = q + smooth(r, (np.where((d < 0.03) & (sl > 0.5), np.clip(0.006 - s, 0, 0.012), 0))[:, None] * hn[i], 1)
            # мятые места на спине и боках разглаживаем
            if h.get('flat'):
                keep = st(0.45, 0.2, W[:, [I[k + x] for k in ('fore', 'hand') for x in 'LR']].sum(1)) * st(up - 0.02, up - 0.06, p[:, 1])
                if h.get('hood'): keep *= np.maximum(st(0.985, 1.02, p[:, 1]), st(0.07, 0.04, np.abs(p[:, 0])) * (p[:, 2] > 0))  # у резинки трогаем только защип сзади
                for _ in range(3): q = relax(r, q, folds(r, q) * keep, 24)
                if h.get('hood'): q = hem(q, p, 0.985, 1.05, W[:, [I[k + x] for k in ('arm', 'fore', 'hand') for x in 'LR']].sum(1) < 0.3)
            if h.get('hang') == sx:
                tor = W[:, [I[k + x] for k in ('arm', 'fore', 'hand') for x in 'LR']].sum(1) < 0.3; q = hang(q, tor, np.concatenate([bp[np.abs(bp[:, 0]) < 0.2]] + [l[1] for l in legs])); q = relax(r, q, 0.8 * tor * st(1.3, 1.2, q[:, 1]), 6); q = slits(r, q, tor)
            # подол не даёт штанам вылезти наружу
            if h.get('hem'):
                m = q[:, 1] < 1.12
                for _ in range(2):
                    for t2, lp, ln in legs:
                        d, i = t2.query(q[m]); s = ((q[m] - lp[i]) * ln[i]).sum(1); add = np.where((d < 0.05) & (lp[i][:, 1] < 1.09), np.clip(0.009 - s, 0, 0.035), 0)[:, None] * ln[i]; Z = np.zeros_like(q); Z[m] = add; q = q + np.where(np.abs(Z).sum(1, keepdims=True) > 0, np.maximum(np.abs(Z), np.abs(smooth(r, Z, 2))) * np.sign(Z + 1e-12), smooth(r, Z, 2))
            move = q - p; t0 = cKDTree(p)
            for lod in range(3):
                g = b.get(pid, lod)
                if lod: d, i = t0.query(g['p'], k=3); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); mv = (move[i] * w[..., None]).sum(1); hd = (hood[i] * w).sum(1)
                else: mv, hd = move, hood
                g['p'] = g['p'] + mv; nn = normals(g['p'], g['ix']); ch = np.linalg.norm(mv, axis=1) > 0.0015; g['nr'][ch, :3] = np.round(nn[ch] * 127)
                # затенение считалось, когда подол сидел под штанами: на свету от него остались чёрные пятна
                if h.get('hem'): a = g['nr'][:, 3].astype(int); lo = np.round(127 * 0.9 * (1 - st(1.04, 1.16, g['p'][:, 1]))); g['nr'][:, 3] = np.maximum(a, lo)
                if h.get('hood'):  # капюшон едет за ключицами и спиной, а не за руками
                    WW = b.weights(g); mw = st(0.15, 0.6, hd)
                    for x in 'LR': z = WW[:, I['arm' + x]] * mw; WW[:, I['arm' + x]] -= z; WW[:, I['clav' + x]] += z * 0.75; WW[:, I['chest']] += z * 0.25
                    i4 = np.argsort(-WW, 1)[:, :4]; w4 = np.take_along_axis(WW, i4, 1); w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255).astype(int); w4[:, 0] += 255 - w4.sum(1); g['si'], g['sw'] = i4, w4
                b.put(g)
            print(f'{pid:12s} сдвиг до {np.linalg.norm(move, axis=1).max() * 100:.1f} см, капюшон {int((hood > 0.5).sum())} точек')
    # грудь и плечи, которые приходят вместе с головой, прячем под одежду: сквозь рубашку проступала кожа
    for sx in 'mf':
        S = b.joints(sx); up = S['armL'][1]; hand(b, sx, S)
        for pid in [k for k in b.P if k.startswith(f'{sx}_head')]:
            for lod in range(3):
                g = b.get(pid, lod); p = g['p']; n = normals(p, g['ix']); side = st(0.07, 0.12, np.abs(p[:, 0])); low = st(up + 0.075, up + 0.03, p[:, 1]); p = p - n * (low * (0.003 + 0.013 * side + 0.012 * st(0.105, 0.14, np.abs(p[:, 0]))))[:, None]
                cap = st(0.115, 0.145, np.abs(p[:, 0])) * st(up + 0.07, up + 0.04, p[:, 1]); p[:, 0] -= np.sign(p[:, 0]) * cap * (np.abs(p[:, 0]) - 0.117); p[:, 1] -= cap * 0.016  # край плеча
                pit = st(up - 0.005, up - 0.03, p[:, 1]) * st(0.1, 0.13, np.abs(p[:, 0])); p[:, 0] -= np.sign(p[:, 0]) * pit * np.maximum(np.abs(p[:, 0]) - 0.105, 0); p[:, 2] += pit * (-0.03 - p[:, 2]) * 0.4  # подмышки: на бегу кожа торчала сквозь рукав
                w = weld(g['p']); far = np.zeros(w.max() + 1, bool); far[w[(np.abs(g['p'][:, 0]) > 0.2) | (g['p'][:, 1] < up - 0.17)]] = True  # обрывки кожи с рук и ног, попавшие в голову: прячем в шею
                while True:
                    was = far.sum(); far[w[g['ix'][far[w[g['ix']]].any(1)]]] = True
                    if far.sum() == was: break
                k = far[w]; p[k] = [0, up + 0.07, -0.01]; g['si'][k] = [b.N.index('neck'), 0, 0, 0]; g['sw'][k] = [255, 0, 0, 0]; assert k.mean() < 0.3, (pid, lod, k.mean()); g['p'] = p; b.put(g)
    # ворот: для каждой вещи по кругу шеи записываем, ниже какой высоты кожа спрятана под тканью. Игра эти треугольники не рисует
    from mathutils.bvhtree import BVHTree; from mathutils import Vector
    for sx in 'mf':
        S = b.joints(sx); up = S['armL'][1]; r = b0.get(f'{sx}_head0'); (tr, sp, sn) = cloud([(r['p'], normals(r['p'], r['ix']), r['ix'][(r['p'][r['ix']][:, :, 1] < up + 0.12).all(1)])], 0.004); m = (sp[:, 1] < up + 0.11) & (sp[:, 1] > up - 0.17) & (np.abs(sp[:, 0]) < 0.2); sp, sn = sp[m], sn[m]; k = ((np.arctan2(sp[:, 0], -(sp[:, 2] + 0.02)) / (2 * np.pi) + 0.5) * 48).astype(int) % 48
        for pid in [k2 for k2 in b.P if k2.startswith(sx + '_') and b.P[k2]['slot'] in ('top', 'full')]:
            g = b.get(pid); T = BVHTree.FromPolygons(g['p'].tolist(), g['ix'].tolist(), all_triangles=True); hit = np.array([T.ray_cast(Vector(p - n * 0.012), Vector(n), 0.075)[0] is not None for p, n in zip(sp, sn)]); L = np.array([edge(sp[k == q, 1], hit[k == q], up) for q in range(48)]); b.P[pid]['neck'] = [int(round(v * 1000)) for v in ndimage.minimum_filter1d(L, 3, mode='wrap')]
    # мужскому пальто бант ни к чему: оставляем только само пальто
    for lod in range(3):
        g = b.get('m_coat', lod); w = weld(b0.get('m_coat', lod)['p']); L = np.arange(w.max() + 1)
        while True:
            t = L[w[g['ix']]]; mn = t.min(1); N = L.copy(); [np.minimum.at(N, w[g['ix'][:, j]], mn) for j in range(3)]
            if (N == L).all(): break
            L = N
        c = L[w]; big = max(np.unique(c), key=lambda i: np.ptp(g['p'][c == i][:, 1])); b.cut('m_coat', lod, g['ix'][(c[g['ix']] == big).all(1)])
    # юбка и полы пальто тянутся за обеими ногами сразу: раньше по середине их рвало на шаге
    for pid, it in (('f_skirt', 14), ('f_coat', 8), ('m_coat', 8)):
        for lod in range(3):
            g = b.get(pid, lod); r = dict(g, p=b0.get(pid, lod)['p'], ix=b0.get(pid, lod)['ix']); W = b.weights(g); k = st(1.0, 0.86, g['p'][:, 1])[:, None]; W = W * (1 - k) + smooth(r, W, it if lod == 0 else it // 2) * k
            i4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, i4, 1); w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255).astype(int); w4[:, 0] += 255 - w4.sum(1); g['si'], g['sw'] = i4, w4; b.put(g)
    knot(b)
    # чёрные пятна на ткани: там, где тело при сборке чуть проступало сквозь вещь, затенение вышло полным. Сглаживаем и не даём уйти в черноту
    for pid, m in b.P.items():
        if m['mat'] != 'cloth' or m['slot'] not in ('top', 'full', 'over', 'legs', 'vest'): continue
        for lod in range(3): g = b.get(pid, lod); a = np.clip(g['nr'][:, 3:4] / 127.0, 0, 1); g['nr'][:, 3] = np.round(127 * np.maximum(0.62 + 0.38 * smooth(g, a, 2)[:, 0], a[:, 0])); b.put(g)
    b.M['shape'] = 1; dst = dst or src; bands(Bin(src), Bin(src).get('m_hoodie'), f'{dst}/cloth'); open(f'{dst}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{dst}/people.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__': apply(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
