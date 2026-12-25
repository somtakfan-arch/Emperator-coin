# Выкройка для вещи: режем сетку по настоящим швам, каждую деталь разглаживаем в плоскость почти без растяжения и плотно раскладываем на листе.
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.fft import rfft2, irfft2, next_fast_len
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.sparse.linalg import splu

def graph(n, a, b, m=None):
    if m is not None: a, b = a[m], b[m]
    return connected_components(coo_matrix((np.ones(len(a)), (a, b)), (n, n)), False)[1]
def neigh(F):
    """соседние треугольники: пары номеров и общее ребро"""
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); own = np.tile(np.arange(len(F)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, own = e[o], own[o]; s = (e[1:] == e[:-1]).all(1); return own[:-1][s], own[1:][s], e[:-1][s]
def area3(P, F): return np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) / 2
def area2(U): return ((U[:, 1, 0] - U[:, 0, 0]) * (U[:, 2, 1] - U[:, 0, 1]) - (U[:, 2, 0] - U[:, 0, 0]) * (U[:, 1, 1] - U[:, 0, 1])) / 2

def calm(F, L, a, b, rounds=14):
    """границы деталей ровнее: крошки и островки отдаём соседям"""
    n, K = len(F), L.max() + 1; A = coo_matrix((np.ones(len(a) * 2), (np.r_[a, b], np.r_[b, a])), (n, n)).tocsr(); one = lambda: np.eye(K)[L]
    for _ in range(rounds): o = one(); L = (A @ o + o * 1.2).argmax(1)
    for _ in range(3):
        isl = graph(n, a, b, L[a] == L[b]); main = np.zeros(isl.max() + 1, bool)
        for q in np.unique(L): main[np.bincount(isl[L == q], minlength=len(main)).argmax()] = True
        bad = ~main[isl]
        if not bad.any(): break
        for _ in range(60):
            o = one(); o[bad] = 0; v = A @ o; hit = bad & (v.sum(1) > 0)
            if not hit.any(): break
            L[hit] = v[hit].argmax(1); bad &= ~hit
    return L
def whole(F, L, a, b, cut, least=40):
    """разрез не должен отрезать крошки"""
    for _ in range(6):
        isl = graph(len(F), a, b, ~cut); tiny = np.bincount(isl)[isl] < least; fix = cut & (L[a] == L[b]) & (isl[a] != isl[b]) & (tiny[a] | tiny[b])
        if not fix.any(): break
        cut = cut & ~fix
    return cut

def open_up(P, F, a, b, ed, cut):
    """раздваиваем точки на швах. Отдаём: старый номер каждой новой точки, треугольники, номер детали"""
    m = ~cut; at = lambda t, v: 3 * t + (F[t] == v[:, None]).argmax(1); x = np.concatenate([at(a[m], ed[m][:, i]) for i in (0, 1)]); y = np.concatenate([at(b[m], ed[m][:, i]) for i in (0, 1)]); K = graph(3 * len(F), x, y); old = np.zeros(K.max() + 1, int); old[K] = F.reshape(-1); return old, K.reshape(-1, 3), graph(len(F), a, b, m)

def loops_of(F):
    """открытые края: списки точек"""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); _, i, c = np.unique(np.sort(e, 1), axis=0, return_index=True, return_counts=True); o = e[i[c == 1]]
    if not len(o): return []
    n = F.max() + 1; l = graph(n, o[:, 0], o[:, 1]); return [o[l[o[:, 0]] == k] for k in np.unique(l[o[:, 0]])]
def discs(P, F, a, b, ed, cut, big=0.10):
    """деталь с двумя большими краями (труба) в плоскость не ляжет: дорезаем её кратчайшим путём от края до края"""
    cut = cut.copy()
    for _ in range(24):
        old, T, isl = open_up(P, F, a, b, ed, cut); V = P[old]; done = True
        for k in np.unique(isl):
            f = T[isl == k]; L = [(np.linalg.norm(V[o[:, 0]] - V[o[:, 1]], axis=1).sum(), o) for o in loops_of(f)]; L.sort(key=lambda q: -q[0])
            if len(L) < 2 or L[1][0] < big: continue
            e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0); w = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1); G = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(V), len(V))).tocsr(); A, B = np.unique(L[0][1]), np.unique(L[1][1]); D, pr, src = dijkstra(G, indices=B, return_predecessors=True, min_only=True); v = A[D[A].argmin()]; path = [v]
            while pr[path[-1]] >= 0: path.append(pr[path[-1]])
            pp = {(min(x, y), max(x, y)) for x, y in zip(path[:-1], path[1:])}; at = lambda t, u: T[t, (F[t] == u[:, None]).argmax(1)]; m = np.nonzero(~cut & (isl[a] == k))[0]; x, y = at(a[m], ed[m, 0]), at(a[m], ed[m, 1]); hit = np.array([(min(p, q), max(p, q)) in pp for p, q in zip(x.tolist(), y.tolist())]); assert hit.any(), 'не нашёл, где дорезать'; cut[m[hit]] = True; done = False
        if done: break
    return cut

def flat(P, F, it=40):
    """деталь в плоскость, метры: сначала сохраняя углы, потом выравнивая длины (как ткань на столе)"""
    e1, e2 = P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]; l = np.linalg.norm(e1, axis=1) + 1e-12; h = np.linalg.norm(np.cross(e1, e2), axis=1); X = np.zeros((len(F), 3, 2)); X[:, 1, 0] = l; X[:, 2, 0] = (e1 * e2).sum(1) / l; X[:, 2, 1] = np.maximum(h / l, 1e-7); n = len(P); T = np.arange(len(F)); c = X[..., 0] + 1j * X[..., 1]; W = np.stack([c[:, 2] - c[:, 1], c[:, 0] - c[:, 2], c[:, 1] - c[:, 0]], 1) / np.sqrt(np.maximum(l * X[:, 2, 1], 1e-12))[:, None]
    M = coo_matrix((W.reshape(-1), (np.repeat(T, 3), F.reshape(-1))), (len(F), n)).tocsc(); i = np.argmax(np.linalg.norm(P - P.mean(0), axis=1)); j = np.argmax(np.linalg.norm(P - P[i], axis=1)); pin = np.array([i, j]); fr = np.setdiff1d(np.arange(n), pin); up = np.array([0, np.linalg.norm(P[i] - P[j])], complex); Mf = M[:, fr]; A = (Mf.conj().T @ Mf).tocsc(); A = A + coo_matrix((np.full(len(fr), 1e-9), (np.arange(len(fr)),) * 2)).tocsc(); u = np.zeros(n, complex); u[pin] = up; u[fr] = splu(A).solve(-(Mf.conj().T @ (M[:, pin] @ up))); U = np.stack([u.real, u.imag], 1)
    k = np.sqrt(area3(P, F).sum() / max(1e-12, abs(area2(U[F]).sum()))); U *= k
    if area2(U[F]).sum() < 0: U[:, 1] *= -1
    E = [(1, 2, 0), (2, 0, 1), (0, 1, 2)]; cot = []
    for p, q, o in E: d1, d2 = X[:, p] - X[:, o], X[:, q] - X[:, o]; cot.append(np.clip((d1 * d2).sum(1) / np.maximum(np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]), 1e-9), 0.05, 8))
    I, Jj, V = [], [], []
    for (p, q, _), w in zip(E, cot): a, b = F[:, p], F[:, q]; I += [a, b, a, b]; Jj += [b, a, a, b]; V += [-w, -w, w, w]
    S = splu((coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(Jj))), (n, n)) + coo_matrix(([1e-3], ([i], [i])), (n, n))).tocsc())
    for _ in range(it):
        s = [np.zeros(len(F)) for _ in range(4)]
        for (p, q, _), w in zip(E, cot): du, dx = U[F[:, p]] - U[F[:, q]], X[:, p] - X[:, q]; s[0] += w * du[:, 0] * dx[:, 0]; s[1] += w * du[:, 0] * dx[:, 1]; s[2] += w * du[:, 1] * dx[:, 0]; s[3] += w * du[:, 1] * dx[:, 1]
        ca, sa = s[0] + s[3], s[2] - s[1]; r = np.hypot(ca, sa) + 1e-12; ca, sa = ca / r, sa / r; B = np.zeros((n, 2))
        for (p, q, _), w in zip(E, cot): dx = X[:, p] - X[:, q]; g = np.stack([ca * dx[:, 0] - sa * dx[:, 1], sa * dx[:, 0] + ca * dx[:, 1]], 1) * w[:, None]; np.add.at(B, F[:, p], g); np.add.at(B, F[:, q], -g)
        B[i] += 1e-3 * U[i]; U = S.solve(B)
    return U

def rim(F, U):
    """внешний контур детали"""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = np.sort(e, 1); _, i, c = np.unique(key, axis=0, return_index=True, return_counts=True); nx = {}
    for p, q in e[i[c == 1]].tolist(): nx.setdefault(p, []).append(q)
    best, big = None, -1
    while nx:
        s = next(iter(nx)); loop = [s]; p = s
        while p in nx:
            q = nx[p].pop()
            if not nx[p]: del nx[p]
            if q == s: break
            loop.append(q); p = q
        z = U[loop]; a = abs(np.dot(z[:, 0], np.roll(z[:, 1], 1)) - np.dot(z[:, 1], np.roll(z[:, 0], 1)))
        if a > big: best, big = z, a
    return best

def lay(rims, W, H, pad=2, turns=36, start=0.80, tries=6):
    """раскладка: крупные первыми (плюс несколько похожих порядков), каждую крутим и кладём как можно ниже и левее. Отдаём масштаб (точек на метр), углы и сдвиги"""
    rng = np.random.default_rng(5)
    q = 4; w, h = W // q, H // q; ar = np.array([abs(np.dot(z[:, 0], np.roll(z[:, 1], 1)) - np.dot(z[:, 1], np.roll(z[:, 0], 1))) / 2 for z in rims]); order = np.argsort(-ar); fw, fh = next_fast_len(2 * w), next_fast_len(2 * h); s = np.sqrt(start * W * H / ar.sum()); ball = ndimage.generate_binary_structure(2, 2)
    n = 0
    while True:
        occ = np.zeros((h, w), bool); out = [None] * len(rims); ok = True; mix = order if n % tries == 0 else np.argsort(-ar * np.exp(rng.normal(size=len(ar)) * 0.35)); side = n % 3; n += 1
        for k in mix:
            best = None; Fo = rfft2(occ.astype(np.float32), (fh, fw))
            for t in range(turns):
                a = 2 * np.pi * t / turns; R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); z = rims[k] @ R.T * s / q; lo = z.min(0) - pad / q - 1; z = z - lo; mw, mh = np.ceil(z.max(0) + pad / q + 1).astype(int)
                if mw >= w or mh >= h: continue
                im = Image.new('1', (int(mw) * 3, int(mh) * 3)); ImageDraw.Draw(im).polygon([(float(c[0] * 3), float(c[1] * 3)) for c in z], fill=1, outline=1); m = np.asarray(im).reshape(mh, 3, mw, 3).any((1, 3)); m = ndimage.binary_dilation(m, ball, 1)
                c = irfft2(Fo * np.conj(rfft2(m.astype(np.float32), (fh, fw))), (fh, fw))[:h - mh + 1, :w - mw + 1]; yy, xx = np.nonzero(c < 0.5)
                if not len(yy): continue
                v = np.maximum(yy + mh, (xx + mw) * h / w) + (yy + xx) * 0.02 if side == 0 else yy + mh + xx * 0.05 if side == 1 else xx + mw + yy * 0.05; j = np.argmin(v)
                if best is None or v[j] < best[0]: best = (v[j], yy[j], xx[j], m, a, lo)
            if best is None: ok = False; break
            _, y, x, m, a, lo = best; occ[y:y + m.shape[0], x:x + m.shape[1]] |= m; out[k] = (a, (np.array([x, y]) - lo) * q)
        if ok: return s, out
        if n % tries == 0: s *= 0.985

def overlap(X, N):
    """сколько точек картинки накрыто двумя треугольниками: проверка раскладки. X: углы в точках картинки"""
    n = np.zeros((N, N), np.int16)
    for t in X:
        x0, y0 = np.maximum(np.floor(t.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int), N - 1); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.013, np.arange(y0, y1 + 1) + 0.017); u = ((t[1, 1] - t[2, 1]) * (gx - t[2, 0]) + (t[2, 0] - t[1, 0]) * (gy - t[2, 1])) / d; v = ((t[2, 1] - t[0, 1]) * (gx - t[2, 0]) + (t[0, 0] - t[2, 0]) * (gy - t[2, 1])) / d; n[y0:y1 + 1, x0:x1 + 1] += ((u > 0) & (v > 0) & (u + v < 1)).astype(np.int16)
    return n

def unwrap(P, F, a, b, ed, cut, N=1024, strip=30):
    """всё вместе: новые точки (старые номера), треугольники, развёртка 0..1, номера деталей"""
    cut = discs(P, F, a, b, ed, cut); old, T, isl = open_up(P, F, a, b, ed, cut); V = P[old]; U = np.zeros((len(V), 2)); R = []; use = []
    for k in np.unique(isl): f = T[isl == k]; v, i = np.unique(f, return_inverse=True); i = i.reshape(-1, 3); z = flat(V[v], i); U[v] = z; use.append(v); R.append(rim(i, z)); q = (z - z.min(0)) / 0.0015 + 2; o = int((overlap(q[i], int(q.max()) + 4) > 1).sum()); (o > 60) and print('     деталь', k, 'краёв', len(loops_of(i)), 'внахлёст', o, 'середина', np.round(V[v].mean(0), 2))
    s, put = lay(R, N, N - strip); X = np.zeros_like(U)
    for v, (ang, d) in zip(use, put): X[v] = U[v] @ np.array([[np.cos(ang), np.sin(ang)], [-np.sin(ang), np.cos(ang)]]) * s + d
    g = area2(X[T]) / (area3(V, T) * s * s + 1e-12); n = overlap(X[T], N); print('   выкройка: деталей', len(R), 'точка картинки', round(1000 / s, 2), 'мм, занято', round((n > 0).mean() * 100), '%, внахлёст', int((n > 1).sum()), 'точек, вывернутых', int((g < 0).sum()), 'растяжение площади', np.round(np.percentile(g, [1, 5, 50, 95, 99]), 2)); return old, T, np.stack([X[:, 0] / N, 1 - X[:, 1] / N], 1), isl
