# Вещи, сшитые через sew.py: пальто, парка, куртка на молнии. Каждая — выкройка, примерка и детали поверх осевшей ткани: ворот, лацканы, карманы, пуговицы.
# Детали кладём на готовые складки: место задаётся в метрах выкройки, как портной мелом.
import sys, os, json, time, hashlib, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sew import *
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix

def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def grid_tris(r, c, flip=False):
    i, j = np.meshgrid(np.arange(r - 1), np.arange(c - 1), indexing='ij'); a = (i * c + j).ravel(); b, d, e = a + 1, a + c, a + c + 1; k = ((i + j) % 2 == 0).ravel()[:, None]; F = np.concatenate([np.where(k, np.stack([a, b, e], 1), np.stack([a, b, d], 1)), np.where(k, np.stack([a, e, d], 1), np.stack([b, e, d], 1))]); return F[:, ::-1] if flip else F

class Piece:
    """одна вещь: ткань после расчёта и всё, что на неё нашито. Точки стоящего человека, веса костей, развёртка"""
    def __init__(s, sx, spec, body=dict(), slv=dict(), steps=2400, mu=0.4, extra=None, soft=2, **k):
        T = time.time(); s.b = Body(sx); s.sx = sx; B = s.B = Block(s.b, **spec); B.wear(k.pop('off', 0.016)); rise = k.pop('rise', None)
        if rise:  # низ сидит выше, чем выкроен: лишняя длина нависает над резинкой
            for w in ('front', 'back'): B.P[w][..., 1] += rise[0] * (1 - st(rise[1], rise[2], B.pan[w][..., 1]))
        c = s.c = B.cloth(body=body, slv=slv, **k)
        if extra: extra(s, c)
        keep = os.environ.get('SEWN'); key = keep and f"{keep}/{hashlib.md5((repr((sx, spec, body, slv, steps, mu, rise, {q: v for q, v in k.items() if not callable(v)}, k.get('wide') and [k['wide'](w, B.pan[w][..., 0], B.pan[w][..., 1]).sum() for w in ('front', 'back', 'slv')])) + open(f'{HERE}/sew.py').read() + open(f'{HERE}/cloth.py').read() + (repr(extra.key) if extra else '')).encode()).hexdigest()}.npy"; s.T = B.tris(); s.F = np.concatenate(list(s.T.values()))
        if key and os.path.exists(key): c.x = np.load(key)
        else:
            c.start(B.fields); c.go(300, damp=0.95, grav=2.0, mu=0.1); c.go(steps, damp=0.994, mu=mu); c.go(400, damp=0.97, mu=0.8); c.calm(200, damp=0.96, mu=0.8); d = np.linalg.norm(c.x[c.e[:, 0]] - c.x[c.e[:, 1]], axis=1) / c.l; m = c.a < 3e-7; print(f'  {sx}: точек {c.n}, растяжение 99% {np.percentile(d[m], 99):.2f}, скорость {np.linalg.norm(c.v, axis=1).max():.2f}, {time.time() - T:.0f} с')
            if key: np.save(key, c.x)
        s.X = s.calm(s.smooth(s.comb(c.x), soft)); s.lip(); s.N = vnormals(s.X, s.F); s.base(); s.tri = {w: Delaunay(B.pan[p].reshape(-1, 2)) for w, p in (('F', 'front'), ('B', 'back'), ('S', 'slv'))}; s.W = s.weigh(); s.out = []
    def comb(s, X):
        """снимаем дрожь в один ряд сетки: вдоль рядов и столбцов каждой детали, поэтому швы остаются ровными линиями"""
        for ax in (0, 1):
            Y, n = np.zeros_like(X), np.zeros(len(X))
            for I in s.B.I.values():
                Q = np.moveaxis(X[I], ax, 0).copy(); q = Q.copy(); q[1:-1] = 0.25 * Q[:-2] + 0.5 * Q[1:-1] + 0.25 * Q[2:]; q = np.moveaxis(q, 0, ax); edge = np.zeros(I.shape); np.moveaxis(edge, ax, 0)[[0, -1]] = 1; w = np.where(edge > 0, 1e-6, 1.0); np.add.at(Y, I.ravel(), (q * w[..., None]).reshape(-1, 3)); np.add.at(n, I.ravel(), w.ravel())
            X = np.where(n[:, None] > 0, Y / np.maximum(n, 1e-12)[:, None], X)
        C = np.c_[s.B.I['BL'][:, 7:0:-1], s.B.I['BR'][:, :8]]; Q = X[C]; w = st(1, 0, np.abs(np.arange(15) - 7) / 7)[None, :, None]  # середина спинки: половинки сходятся без излома
        for _ in range(14): q = Q.copy(); q[:, 1:-1] = 0.25 * Q[:, :-2] + 0.5 * Q[:, 1:-1] + 0.25 * Q[:, 2:]; Q = Q * (1 - w) + q * w
        X = X.copy(); X[C] = Q; return X
    def calm(s, X, lim=0.0016, it=14):
        """зубцы и колючки, где ткань зажало между рукой и бедром: разглаживаем только их"""
        A, d = s.graph(); A2 = A.tocoo(); q = np.linalg.norm((A @ X) / d[:, None] - X, axis=1); rim = np.zeros(len(X), bool); e = np.sort(np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]), 1); u, n = np.unique(e, axis=0, return_counts=True); rim[u[n == 1].ravel()] = True; q[rim] = 0; m = st(lim, lim * 2.2, q)
        for _ in range(3): g = m.copy(); np.maximum.at(g, A2.row, m[A2.col] * 0.85); m = g
        Y = X.copy(); m[rim] = 0
        for _ in range(it): Y += ((A @ Y) / d[:, None] - Y) * (0.6 * m)[:, None]
        return Y
    def lip(s, sigma=0.030, reach=0.050):
        """край выреза от верхней пуговицы до шеи: ровная линия, ткань рядом подтягиваем за ней"""
        if not s.B.q['vee']: return
        g = s.B.pan['front']; r0 = np.nonzero(g[:, 0, 0] < 1e-6)[0].max(); E = np.r_[g[r0:, 0], g[-1, 1:s.B.nf + 1]]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(E, axis=0), axis=1))]; u = np.linspace(0, l[-1], 160); t = cKDTree(poly(E, 160))
        for x in 'RL':
            I = s.B.I['F' + x]; e = np.r_[I[r0:, 0], I[-1, 1:s.B.nf + 1]]; Q = np.stack([np.interp(u, l, s.X[e, k]) for k in range(3)], 1); a, b = Q[0], Q[-1]; w = (u / l[-1])[:, None]; base = a * (1 - w) + b * w; f = ndimage.gaussian_filter1d(Q - base, sigma / (l[-1] / 159), axis=0, mode='mirror'); f = f - (f[0] * (1 - w) + f[-1] * w); d = base + f - Q; q, j = t.query(g.reshape(-1, 2)); s.X[I.ravel()] += d[j] * st(reach, 0.004, q)[:, None]
    def graph(s):
        # соседи только по сетке, без диагоналей: диагонали тянули бы шов через ряд то вперёд, то назад
        e = np.concatenate([np.stack([a.ravel(), b.ravel()], 1) for I in s.B.I.values() for a, b in ((I[:-1], I[1:]), (I[:, :-1], I[:, 1:]))]); e = e[e[:, 0] != e[:, 1]]; e = np.unique(np.sort(e, 1), axis=0); n = s.c.n; A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); return A, np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    def smooth(s, V, it, k=0.5):
        """сглаживание по соседям; края едут только вдоль края"""
        A, d = s.graph(); e = np.sort(np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]), 1); u, n = np.unique(e, axis=0, return_counts=True); r = u[n == 1]; m = len(V); R = coo_matrix((np.ones(2 * len(r)), (np.r_[r[:, 0], r[:, 1]], np.r_[r[:, 1], r[:, 0]])), (m, m)).tocsr(); dr = np.asarray(R.sum(1)).ravel(); rim = dr > 0; V = V.copy(); f = V.ndim > 1
        for i in range(it):
            a = (A @ V) / (d[:, None] if f else d); b = (R @ V) / (np.maximum(dr, 1)[:, None] if f else np.maximum(dr, 1)); q = np.where(rim[:, None] if f else rim, b, a); V += (q - V) * k; 
            if i % 2 and it > 3 and it < 9: V += (V - q) * 0.0
        return V
    def base(s):
        """ровная подложка под нашитое: мелкие складки сглажены, но она нигде не уходит под ткань"""
        V = s.X.copy()
        for _ in range(26): V = s.smooth(V, 1, 0.5); V = s.smooth(V, 1, -0.52)  # без усадки
        N = vnormals(V, s.F); d = ((s.X - V) * N).sum(1); A, _ = s.graph(); A = A.tocoo()
        for _ in range(2): q = d.copy(); np.maximum.at(q, A.row, d[A.col]); d = q
        s.soft = V + N * np.maximum(0, s.smooth(d, 5))[:, None]; s.Ns = vnormals(s.soft, s.F)
    def weigh(s, it=26):
        """кости: корпус берёт с тела, рукав с руки, у проймы переходит плавно"""
        b, B = s.b, s.B; W = np.zeros((s.c.n, 27)); arm = b.arm; hand = b.W[:, [BI[k + x] for k in ('hand', 'fing', 'tip', 'thumb') for x in 'LR']].sum(1)
        for w, sel in (('torso', (arm < 0.6) & (b.q[:, 1] < b.S['neck'][1] + 0.03)), ('arms', (arm > 0.45) & (hand < 0.6))):
            ids = np.unique(np.concatenate([B.I[k + x].ravel() for k in ('FB' if w == 'torso' else 'S') for x in 'LR'])); t = cKDTree(np.c_[b.q[sel], b.N[sel] * 0.04]); d, i = t.query(np.c_[s.X[ids], s.N[ids] * 0.04], k=12); g = np.exp(-((d - d[:, :1]) / 0.02) ** 2); g /= g.sum(1, keepdims=True); W[ids] = (b.W[sel][i] * g[..., None]).sum(1)
        for x in 'LR':  # кисть ткань не тянет: манжета ходит за предплечьем
            h = [BI[k + x] for k in ('hand', 'fing', 'tip', 'thumb')]; W[:, BI['fore' + x]] += W[:, h].sum(1); W[:, h] = 0
        for x in 'LR': W[:, BI['spine']] += 0; W[:, BI['neck']] += W[:, BI['head']]; W[:, BI['head']] = 0
        A, d = s.graph(); [W.__setitem__(slice(None), W * 0.4 + (A @ W) / d[:, None] * 0.6) for _ in range(it)]; s.legs(W, s.X); return W / W.sum(1, keepdims=True)
    def legs(s, W, P):
        """полы: каждая половина за своей ногой, переход в просвете между ногами (как в skirt.py)"""
        S = s.b.S; k = S['legL'][1] / 0.858; y = P[:, 1] / k; z = P[:, 2]; arm = W[:, [BI[a + x] for a in ('arm', 'fore', 'clav') for x in 'LR']].sum(1); on = (arm < 0.05) & (y < 0.93)
        front = 0.034 + 0.040 * st(0.74, 0.56, y) + 0.06 * st(0.54, 0.32, y); back = st(-0.07, 0.035, z); w = front * (1 - back) + 0.165 * back; q = st(-w, w, -P[:, 0] + (S['legL'][0] + S['legR'][0]) / 2); leg = st(0.915, 0.76, y); knee = st(0.44, 0.345, y); R = W.copy(); L = [BI[a + x] for a in ('leg', 'shin', 'foot', 'toe') for x in 'LR']; R[:, L] = 0; R = R / (R.sum(1, keepdims=True) + 1e-9) * (1 - leg)[:, None]
        for x, v in (('L', q), ('R', 1 - q)): R[:, BI['leg' + x]] = leg * (1 - knee) * v; R[:, BI['shin' + x]] = leg * knee * v
        W[on] = R[on]
    # ── места на ткани ──
    def at(s, w, x, y, soft=False, side=None):
        """точка выкройки → место, нормаль, веса. x со знаком: + справа, − слева. Для рукава side='R'/'L'"""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); sh = x.shape; x, y = x.ravel(), y.ravel(); q = np.stack([np.abs(x) if side is None else x, y], 1); D = s.tri[w]; t = D.find_simplex(q); flat = np.isnan(D.transform).any((1, 2)); bad = (t < 0) | flat[t]  # вытянутые в нитку треугольники по краю не годятся
        if bad.any(): j = cKDTree(D.points).query(q[bad])[1]; c = D.points[D.simplices].mean(1); t[bad] = [np.argmin(np.where((D.simplices == i).any(1) & ~flat, ((c - p) ** 2).sum(1), 9)) for i, p in zip(j, q[bad])]
        M = D.transform[t]; u = np.einsum('nij,nj->ni', M[:, :2], q - M[:, 2]); B = np.c_[u, 1 - u.sum(1)]
        if bad.any(): B = np.where(bad[:, None], np.clip(B, -0.6, 1.6), B); B /= B.sum(1, keepdims=True)
        V = D.simplices[t]; X, N = (s.soft, s.Ns) if soft else (s.X, s.N); I = {k: s.B.I[w + k].ravel() for k in 'RL'}; r = (x >= 0) if side is None else np.full(len(x), side == 'R'); J = np.where(r[:, None], I['R'][V], I['L'][V]); g = lambda A: (A[J] * B[..., None]).sum(1); return g(X).reshape(*sh, 3), unit(g(N)).reshape(*sh, 3), g(s.W).reshape(*sh, 27)
    def add(s, P, UV, F, W, N=None, k=0, lock=None): s.out.append(dict(P=P.reshape(-1, 3), uv=UV.reshape(-1, 2), F=F, W=W.reshape(-1, 27), N=None if N is None else N.reshape(-1, 3), k=k, lock=np.zeros(P.size // 3, bool) if lock is None else lock.ravel()))
    def sheet(s, P, N, uv, W, thick=0.003, edges='lrtb', k=1, lock=None):
        """кусок ткани с толщиной: лицо и боковины вниз по нормали. edges: какие края закрыть, l r — столбцы, b t — ряды"""
        r, c = P.shape[:2]; F = grid_tris(r, c); n = np.cross(P[F[:, 1] // c, F[:, 1] % c] - P[F[:, 0] // c, F[:, 0] % c], P[F[:, 2] // c, F[:, 2] % c] - P[F[:, 0] // c, F[:, 0] % c]); flip = (n * N[F[:, 0] // c, F[:, 0] % c]).sum() < 0; s.add(P, uv, F[:, ::-1] if flip else F, W, k=k, lock=lock)
        for e in edges:
            sl = {'l': np.s_[:, 0], 'r': np.s_[:, -1], 'b': np.s_[0], 't': np.s_[-1]}[e]; into = {'l': np.s_[:, 1], 'r': np.s_[:, -2], 'b': np.s_[1], 't': np.s_[-2]}[e]; a, m, w, u = P[sl], N[sl], W[sl], uv[sl]; o = unit(a - P[into]); q = np.stack([a, a + o * 0.0008 - m * thick * 0.45, a - m * thick]); G = grid_tris(3, len(a)); g = np.cross(q.reshape(-1, 3)[G[:, 1]] - q.reshape(-1, 3)[G[:, 0]], q.reshape(-1, 3)[G[:, 2]] - q.reshape(-1, 3)[G[:, 0]]); G = G[:, ::-1] if (g * np.tile(o, (3, 1))[G[:, 0]]).sum() < 0 else G; ui = uv[into]; s.add(q, np.stack([u, u * 0.75 + ui * 0.25, u * 0.5 + ui * 0.5]), G, np.stack([w] * 3), k=k)
    def disc(s, C, n, up, r, h, uv, W, k=2, m=14):
        """пуговица: круг с бортиком. uv: центр и радиус в картинке"""
        n = unit(n); x = unit(np.cross(up, n)); y = np.cross(n, x); a = np.arange(m) / m * 2 * np.pi; d = np.outer(np.cos(a), x) + np.outer(np.sin(a), y); P = np.concatenate([[C + n * h * 0.82], C + d * r * 0.72 + n * h * 0.80, C + d * r * 0.86 + n * h, C + d * r + n * h * 0.72, C + d * r * 0.97]); U = np.concatenate([[[0, 0]]] + [np.stack([np.cos(a), np.sin(a)], 1) * q for q in (0.72, 0.86, 0.97, 1.0)]) * uv[2] + uv[:2]; F = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)]
        for q in range(3): b0, b1 = 1 + q * m, 1 + (q + 1) * m; F += [t for i in range(m) for t in ((b0 + i, b1 + i, b1 + (i + 1) % m), (b0 + i, b1 + (i + 1) % m, b0 + (i + 1) % m))]
        F = np.array(F); g = np.cross(P[F[:m, 1]] - P[F[:m, 0]], P[F[:m, 2]] - P[F[:m, 0]]); s.add(P, U, F[:, ::-1] if (g @ n).sum() < 0 else F, np.tile(W, (len(P), 1)), k=k)
    def cloth_parts(s, uv, lining=None, hem=0.03, cuff=0.03, skip=None):
        """корпус и рукава с развёрткой uv(кусок, сетка выкройки) и подгибы подола и манжет"""
        for k, I in s.B.I.items():
            U = uv(k); F = grid_tris(*I.shape, flip=k in FLIP); s.add(s.X[I], U, F, s.W[I], k=0, lock=np.broadcast_to(np.arange(I.shape[1]) == 0, I.shape) if k[0] in 'FB' and s.back else None)
            row, up, d = (0, 1, hem) if k[0] != 'S' else (-1, -2, cuff)
            if d: a, m, w = s.X[I[row]], s.N[I[row]], s.W[I[row]]; t = unit(s.X[I[up]] - a); far = s.X[I[min(I.shape[0] - 1, 4) if row == 0 else -5]]; t = unit(far - a); q = np.stack([a, a - m * 0.0022 - t * 0.0008, a - m * 0.0048 + t * 0.002, a - m * 0.006 + t * d]); G = grid_tris(4, len(a)); Q = q.reshape(-1, 3); g = np.cross(Q[G[:, 1]] - Q[G[:, 0]], Q[G[:, 2]] - Q[G[:, 0]]); fc = np.concatenate([-t, -t, -m, -m])[G[:, 0]]; G = G[:, ::-1] if (g * fc).sum() < 0 else G; u = U[row]; L = lining if lining is not None else u; s.add(q, np.stack([u, u, np.broadcast_to(L, u.shape), np.broadcast_to(L, u.shape)]), G, np.stack([w] * 4), k=3)
    back = True  # середину спинки и переда не прореживаем: рисунок на ней зеркальный
    def neck(s):
        """по кругу шеи: ниже какой высоты кожа спрятана под вещью, 48 чисел в миллиметрах (поза лепки)"""
        P = np.concatenate([o['P'] for o in s.out if o['k'] == s.nk]); W = np.concatenate([o['W'] for o in s.out if o['k'] == s.nk]); p = s.b.unskin(P, W); j = np.array(s.b.S['neck']); k = np.hypot(p[:, 0], p[:, 2] + 0.02) < 0.16; p = p[k]; a = ((np.arctan2(p[:, 0], -(p[:, 2] + 0.02)) / (2 * np.pi) + 0.5) * 48).astype(int) % 48; T = np.array([p[a == i, 1].max() if (a == i).any() else np.nan for i in range(48)]); T = np.interp(np.arange(48), np.nonzero(~np.isnan(T))[0], T[~np.isnan(T)], period=48); f = np.abs((np.arange(48) - 24.0) / 48 * 2 * np.pi); T = ndimage.minimum_filter1d(T, 3, mode='wrap') - s.nd - s.nf * st(0.7, 0.1, f); return [int(round(v * 1000)) for v in T]
    nk, nd, nf = 5, 0.034, 0.010  # у чего меряем ворот, насколько глубже прячем, запас спереди
    def mesh(s):
        P, U, F, W, K = [], [], [], [], []; at = 0
        for o in s.out: P.append(o['P']); U.append(o['uv']); W.append(o['W']); F.append(o['F'] + at); K.append(np.full(len(o['P']), o['k'])); at += len(o['P'])
        g = dict(P=np.concatenate(P), uv=np.concatenate(U), F=np.concatenate(F), W=np.concatenate(W), K=np.concatenate(K), L=np.concatenate([o['lock'] for o in s.out])); w = np.unique(np.round(g['P'] * 40000).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); N = np.zeros((w.max() + 1, 3)); n = np.cross(g['P'][g['F'][:, 1]] - g['P'][g['F'][:, 0]], g['P'][g['F'][:, 2]] - g['P'][g['F'][:, 0]]); [np.add.at(N, w[g['F'][:, i]], n) for i in range(3)]; g['N'] = unit(N)[w]; own = np.concatenate([np.zeros((len(o['P']), 3)) if o['N'] is None else o['N'] for o in s.out]); q = np.abs(own).sum(1) > 0; g['N'][q] = own[q]; return g


# ───────── детали, общие для верхней одежды ─────────
def chest(s, y0, y1, h=0.004):
    """ровная грудь поверх обеих полочек, вырез затянут: глубина z от места (X, Y). На неё ложатся лацканы и планка"""
    x, y = np.arange(-0.26, 0.2601, h), np.arange(y0, y1, h); I = np.concatenate([s.B.I['FR'].ravel(), s.B.I['FL'].ravel()]); P = s.soft[I]; m = (P[:, 1] > y0 - 0.02) & (P[:, 1] < y1 + 0.02) & (s.Ns[I][:, 2] < 0.15); P = P[m]; d, j = cKDTree(P[:, :2]).query(np.stack(np.meshgrid(x, y), -1).reshape(-1, 2), k=5); w = 1 / (d + 0.0008); Z = ((P[j, 2] * w).sum(1) / w.sum(1)).reshape(len(y), len(x)); on = (d[:, 0] < 0.0085).reshape(Z.shape); V = Z.copy()
    for k in range(900):
        V = np.where(on, Z, (np.pad(V, 1, mode='edge')[:-2, 1:-1] + np.pad(V, 1, mode='edge')[2:, 1:-1] + np.pad(V, 1, mode='edge')[1:-1, :-2] + np.pad(V, 1, mode='edge')[1:-1, 2:]) / 4)
    V = ndimage.gaussian_filter(V, 1.6, mode='nearest'); gy, gx = np.gradient(V, h)
    def f(X, Y): q = [(np.asarray(Y) - y[0]) / h, (np.asarray(X) - x[0]) / h]; g = lambda A: ndimage.map_coordinates(A, q, order=1, mode='nearest'); return g(V), unit(np.stack([g(gx), g(gy), -np.ones(np.shape(X))], -1))
    return f

def rim(B):
    """край выреза на выкройке: от верхней пуговицы до шеи"""
    g = B.pan['front']; r0 = np.nonzero(g[:, 0, 0] < 1e-6)[0].max(); return np.r_[g[r0:, 0], g[-1, 1:B.nf + 1]]

def lapel(s, sg, top, tip, gorge, belly, f, e=0.0, rows=26, cols=9, lift=0.0, uv=None, thick=0.0050):
    """лацкан: перегнут по краю выреза, лежит на полочке. top: где кончается линия перегиба, gorge: раскеп, tip: угол, belly: опорные точки внешнего края снизу вверх, e: заход за середину"""
    E = rim(s.B); yb = E[0, 1]; ex = lambda y: np.interp(y, E[:, 1], E[:, 0]); y = np.linspace(yb - 0.002, top[1], 60); x = ex(y); k = (ex(yb + 0.07) + e) / 0.07; x = np.maximum(x, -e + k * (y - yb)) if e == 0 else np.where(y < yb + 0.07, -e + k * (y - yb), x); L = poly(ndimage.gaussian_filter1d(np.stack([x, y], 1), 2.0, axis=0, mode='nearest'), rows); A = L[0]; R = poly(curve(np.r_[[A], belly, [tip]]), rows); T = np.r_[[L[-1]], [gorge], [tip]]; u = np.linspace(0, 1, cols) ** 1.2; T = poly(T, 0, u); v = u[None]; t = np.linspace(0, 1, rows)[:, None]
    G = L[:, None] * (1 - u[None, :, None]) + R[:, None] * u[None, :, None] + (T[None] - (L[-1] * (1 - u[:, None]) + R[-1] * u[:, None])[None]) * st(0.66, 1, t)[..., None]; X, Y = G[..., 0], G[..., 1]; xe = ex(Y) * (Y > yb) + 0.002; P, N, W = s.at('F', sg * np.maximum(X, xe), Y, soft=True); P = P.copy(); P[..., 0] += sg * np.minimum(X - xe, 0); z, N = f(P[..., 0], P[..., 1]); P[..., 2] = z
    h = 0.0026 + 0.0040 * st(0, 0.14, v) + 0.0046 * np.sin(np.pi * np.clip(v * 1.2, 0, 1)) * (1 - 0.6 * t) + lift; P = P + N * h[..., None]; s.sheet(P, N, uv(X, Y), W, thick=thick, edges='lrt', k=1); return L

def collar(s, side, fold, edge, rise, uv, rows=8, thick=0.0045, off=0.0068, lean=0.35, k=1):
    """отложной воротник одной стороны. fold и edge: точки выкройки (кусок, x, y) вдоль шеи, rise: высота стойки в каждой"""
    n = len(fold); t = np.linspace(0, 1, rows)[:, None]; P, N, W = (np.zeros((rows, n, z)) for z in (3, 3, 27)); up = np.array([0, 1.0, 0]); U = np.zeros((rows, n, 2)); Q = []
    for i in range(n):
        w, x0, y0 = fold[i]; _, x1, y1 = edge[i]; X, Y = x0 + (x1 - x0) * t[:, 0], y0 + (y1 - y0) * t[:, 0]; p, m, q = s.at(w, side * X, Y, soft=True); r = rise[i]; f = (1 - t) ** 1.5; inn = np.array([-p[0, 0], 0, -(p[0, 2] + 0.012)]); inn = inn / (np.linalg.norm(inn) + 1e-9); P[:, i] = p + m * (off + 0.0022 * np.sin(np.pi * t)) * (0.35 + 0.65 * st(0, 0.25, t)) + up * r * f + inn * r * lean * f; N[:, i], W[:, i] = m, q; Q.append((p[0] + m[0] * 0.0012, m[0], q[0]))
    N = np.stack([np.gradient(P, axis=0), np.gradient(P, axis=1)], 0); N = unit(np.cross(N[1], N[0])); o = P[-1] - P[0]; N *= np.sign((N * unit(np.stack([P[..., 0], np.full(P.shape[:2], 0.10), P[..., 2] + 0.012], -1))).sum(-1).mean()); s.sheet(P, N, uv(n, rows, False), W, thick=thick, edges='b' + 't', k=k); s.sheet(P[:, :1].repeat(1, 1), N[:, :1], uv(n, rows, False)[:, :1], W[:, :1], edges='', k=k) if False else None
    if fold[-1][1] == 0: P[:, -1, 0] = 0; N[:, -1, 0] = 0; N[:, -1] = unit(N[:, -1])  # середина сзади: половинки сходятся точно
    # стойка изнутри
    a = P[0]; b = np.array([q[0] for q in Q]); z = np.linspace(0, 1, 4)[:, None, None]; S = a[None] * (1 - z) + b[None] * z; S = S + 0.0006 * 0; w = np.stack([W[0]] * 4); m = unit(np.stack([-S[..., 0], np.full(S.shape[:2], 0.03), -(S[..., 2] + 0.012)], -1)); s.sheet(S, m, uv(n, 4, True), w, edges='', k=k); return P, N, W

def flap(s, w, sg, pts, uv, rows=5, cols=11, h=(0.0016, 0.0036), thick=0.0032, edges='lrb', soft=False, k=1):
    """клапан, листочка, хлястик. pts: углы на выкройке — низ слева, низ справа, верх справа, верх слева; h: насколько отстоит верх и низ"""
    a, b, c, d = np.array(pts, float); t, u = np.linspace(0, 1, rows)[:, None, None], np.linspace(0, 1, cols)[None, :, None]; G = (a * (1 - u) + b * u) * (1 - t) + (d * (1 - u) + c * u) * t; P, N, W = s.at(w, sg * G[..., 0], G[..., 1], soft=soft); P = P + N * (h[1] + (h[0] - h[1]) * t); U = np.stack(np.broadcast_arrays(uv[0] + (uv[2] - uv[0]) * u[..., 0], uv[1] + (uv[3] - uv[1]) * t[..., 0]), -1); s.sheet(P, N, U, W, thick=thick, edges=edges, k=k); return P, N, W

# ───────── раскладка картинки ─────────
class Atlas:
    """где лежит каждый кусок на картинке 1024×1024. Половины зеркальны, поэтому рисуем одну"""
    def __init__(s, B, sleeve=None, scale=930, gap=8):
        f, b, r = B.pan['front'], B.pan['back'], B.pan['slv']; s.k = scale; s.y0 = B.q['hem']; s.B = B; s.fx = 6 + 0.0; s.bx = s.fx + f[..., 0].max() * scale + gap; w = r[..., 0].max() - r[..., 0].min(); s.sx = s.bx + b[..., 0].max() * scale + gap; s.sw = w; s.x0 = r[..., 0].min(); s.r0 = r[..., 1].min(); s.base = 34; s.end = s.sx + w * scale; print(f'  картинка: перед {s.fx:.0f}, спинка {s.bx:.0f}, рукав {s.sx:.0f}–{s.end:.0f}, верх {s.base + (B.q["neck"] - s.y0) * scale:.0f}, рукав до {s.base + (r[..., 1].max() - s.r0) * scale:.0f}')
    def px(s, w, x, y): o = {'F': s.fx, 'B': s.bx}.get(w); return np.stack([(s.sx + (x - s.x0) * s.k) if w == 'S' else o + np.abs(x) * s.k, s.base + (y - (s.r0 if w == 'S' else s.y0)) * s.k], -1)
    def uv(s, w, x, y): return s.px(w, x, y) / 1024

WOOL = dict(bend=5e-7, far=2e-6, stretch=5e-8, shear=1e-6)
def coat(sx, at=None):
    """пальто: мужское прямое на трёх пуговицах, со шлицей и хлястиком; женское с поясом"""
    m = sx == 'm'; yn, nw, yb, hem = (1.505, 0.080, 1.165, 0.56) if m else (1.425, 0.074, 1.115, 0.52); wy = 1.055 if m else 1.035
    spec = dict(hem=hem, neck=yn, nw=nw, sw=0.198, ss=0.045, ad=0.248, chest=0.276, hemw=0.300, slv=0.612, wrist=0.137, cap=0.140, vee=yb, corner=0.55, bn=0.020) if m else dict(hem=hem, neck=yn, nw=nw, sw=0.174, ss=0.040, ad=0.228, chest=0.250, hip=0.285, hemw=0.330, slv=0.575, wrist=0.128, cap=0.130, vee=yb, corner=0.55, bn=0.018, inset=(0.022, 0.010))
    belt = None if m else (lambda w, x, y: 1 - (0.235 * np.exp(-((y - wy) / 0.030) ** 4) if w != 'slv' else 0 * x))
    s = Piece(sx, spec, body=WOOL, th=0.0135, thA=0.0115, pad=0.006 if m else 0.004, wide=belt); A = at or Atlas(s.B); s.atlas = A
    ref = A.B.pan; name = {'F': 'front', 'B': 'back', 'S': 'slv'}; same = lambda w: ref[name[w]] if ref[name[w]].shape == s.B.pan[name[w]].shape else remap(s.B, A.B, name[w])
    s.cloth_parts(lambda k: A.uv(k[0], *np.moveaxis(same(k[0]), -1, 0)), lining=np.array([0.985, 0.985]), hem=0.035, cuff=0.035); q = s.B.q; mis = A.sx / 1024; top = lambda y: y / 1024  # свободное место над рукавом
    LX, LY = A.sx + 6, 660; lap = lambda x, y: np.stack([(LX + (x + 0.03) * 700) / 1024, (LY + (y - yb) * 930 * (0.34 / (yn - yb))) / 1024], -1)
    # лацканы: у мужчин сверху левый, у женщин правый
    over = -1 if m else 1; e = 0.030; d = 0.0 if m else -0.006; f = chest(s, yb - 0.06, yn + 0.03); E = rim(s.B); C0 = np.array([np.interp(yn - 0.048, E[:, 1], E[:, 0]), yn - 0.048])
    for sg in (-over, over): lapel(s, sg, C0, (0.130 + d, yn - 0.128), (0.098 + d, yn - 0.108), [(0.030, yb + 0.062), (0.086 + d, yb + 0.142)] if m else [(0.028, yb + 0.050), (0.078 + d, yb + 0.120)], f, e=e if sg == over else 0.0, lift=0.0022 if sg == over else 0.0, uv=lap)
    # воротник: спереди начинается у раскепа, сзади закрывает шов горловины
    K = (0.132 + d, yn - 0.092); fr = poly(np.r_[[C0], E[E[:, 1] > C0[1] + 0.002]], 8); bk = s.B.pan['back'][-1, :s.B.nb + 1][::-1]; bk = poly(bk, 9)[1:]; er = poly(curve([K, (nw + 0.066, yn - 0.050), (nw + 0.060, yn - 0.022)]), 8); eb = poly(curve([(nw + 0.060, yn - 0.022), (0.092, yn - 0.050), (0.045, yn - 0.058), (0, yn - 0.058)]), 9)[1:]; fold = [('F', *p) for p in fr] + [('B', *p) for p in bk]; edge = [('F', *p) for p in er] + [('B', *p) for p in eb]; l = np.linspace(0, 1, len(fold)); rise = 0.030 * st(0.02, 0.55, l) * (1.0 if m else 0.95)
    cu = lambda n, r, inn: np.stack(np.meshgrid((LX + 118 + np.linspace(0, 1, n) * 232) / 1024, (np.linspace(888, 948, r) if inn else np.linspace(880, 800, r)) / 1024, indexing='xy'), -1)
    for sg in (1, -1):
        P, N, W = collar(s, sg, fold, edge, rise, cu)  # торец воротника у раскепа
        a, b = P[:, 0], P[:, 1]; o = unit(a - b); z = np.stack([a, a + o * 0.0008 - N[:, 0] * 0.002, a - N[:, 0] * 0.0045]); F = grid_tris(3, len(a)); g = np.cross(z.reshape(-1, 3)[F[:, 1]] - z.reshape(-1, 3)[F[:, 0]], z.reshape(-1, 3)[F[:, 2]] - z.reshape(-1, 3)[F[:, 0]]); F = F[:, ::-1] if (g * np.tile(o, (3, 1))[F[:, 0]]).sum() < 0 else F; s.add(z, np.stack([cu(len(fold), 8, False)[:, 0]] * 3), F, np.stack([W[:, 0]] * 3), k=1)
    # край борта: верхняя пола лежит на нижней, выше пуговицы уходит под лацкан
    ex = lambda y: np.interp(y, E[:, 1], E[:, 0]) * (y > yb); k7 = (ex(np.array(yb + 0.07)) + e) / 0.07; ys = np.r_[np.linspace(hem + 0.0005, yb, 44), np.linspace(yb, yb + 0.066, 9)[1:]][:, None]; lb = np.where(ys < yb, -e, -e + k7 * (ys - yb)); rb = np.where(ys < yb, 0.024, np.maximum(0.024, ex(ys) + 0.012)); xs = lb + (rb - lb) * np.array([1.0, 0.86, 0.62, 0.30, 0.0])[None]; X, Y = np.broadcast_arrays(xs, ys); xe = ex(Y) + 0.0015 * (Y > yb); P, N, W = s.at('F', np.where(Y > yb, over * np.maximum(X, xe), over * X), Y); P = P.copy(); P[..., 0] += np.where(Y > yb, over * np.minimum(X - xe, 0), 0); z, M = f(P[..., 0], P[..., 1]); up = Y > yb - 0.02; q = st(yb - 0.05, yb - 0.005, Y); P[..., 2] = P[..., 2] * (1 - q) + z * q; N = unit(N * (1 - q[..., None]) + M * q[..., None]); P = P + N * np.array([-0.0030, 0.0012, 0.0030, 0.0036, 0.0036])[None, :, None]; s.sheet(P, N, A.uv('F', np.abs(X), Y), W, thick=0.0036, edges='rb', k=1)
    # клапаны карманов и листочка
    fu = ((LX + 118) / 1024, 740 / 1024, (LX + 118 + 158) / 1024, 792 / 1024); py = 0.945 if m else 0.905; x0, x1 = (0.086, 0.246) if m else (0.082, 0.226)
    for sg in (1, -1): flap(s, 'F', sg, [(x0 + 0.004, py - 0.060), (x1 - 0.002, py - 0.053), (x1, py + 0.006), (x0, py)], fu, rows=5, cols=11)
    if m: flap(s, 'F', -1, [(0.098, 1.236), (0.196, 1.246), (0.196, 1.270), (0.098, 1.260)], ((LX + 290) / 1024, 762 / 1024, (LX + 384) / 1024, 786 / 1024), rows=3, cols=8, h=(0.0026, 0.0016), edges='lrt')
    # шлица и пояс
    btn = ((LX + 330) / 1024, 706 / 1024, 26 / 1024)
    if m:
        ys = np.linspace(hem + 0.0005, 0.80, 22)[:, None]; xs = np.array([0.020, 0.008, -0.004, -0.014])[None]; P, N, W = s.at('B', *np.broadcast_arrays(xs, ys)); P = P + N * np.array([0, 0.0018, 0.0028, 0.0028])[None, :, None]; X, Y = np.broadcast_arrays(np.abs(xs), ys); s.sheet(P, N, A.uv('B', X, Y), W, thick=0.0028, edges='rb', k=1)
        P, N, W = flap(s, 'B', 1, [(-0.125, wy - 0.021), (0.125, wy - 0.021), (0.125, wy + 0.021), (-0.125, wy + 0.021)], ((LX + 118) / 1024, 690 / 1024, (LX + 350 - 60) / 1024, 730 / 1024), rows=4, cols=20, h=(0.0040, 0.0040), edges='lrbt', soft=True)
        for i in (2, 17): c = (P[1, i] + P[2, i]) / 2; s.disc(c + N[1, i] * 0.0002, N[1, i], (0, 1, 0), 0.0102, 0.0034, btn, W[1, i])
    for y in ((yb - 0.016, yb - 0.121, yb - 0.226) if m else (yb - 0.016, yb - 0.215)): p, n, w = s.at('F', np.array([0.0]), np.array([y]), soft=True); r, _, _ = s.at('F', np.array([0.0]), np.array([y])); s.disc(r[0] + n[0] * 0.0032, n[0], (0, 1, 0), 0.0135, 0.0040, btn, w[0])
    if not m: sash(s, wy, ((LX + 118) / 1024, 690 / 1024, (LX + 350 - 60) / 1024, 730 / 1024))
    return s

def remap(B, R, w):
    """та же сетка на чужой выкройке: ряды и столбцы по долям, чтобы шов лёг на шов"""
    g = R.pan[w]; nr, nc = B.pan[w].shape[:2]
    if w == 'slv': r = np.linspace(0, 1, nr) * (g.shape[0] - 1); c = np.linspace(0, 1, nc) * (g.shape[1] - 1)
    else: n = 'n' + w[0]; a, b = getattr(B, n), getattr(R, n); r = np.r_[np.linspace(0, R.ns, B.ns + 1), R.ns + np.linspace(0, R.na, B.na + 1)[1:]]; c = np.r_[np.linspace(0, b, a + 1), b + np.linspace(0, R.nsh, B.nsh + 1)[1:]]
    r, c = np.meshgrid(r, c, indexing='ij'); return np.stack([ndimage.map_coordinates(g[..., k], [r, c], order=1) for k in range(2)], -1)

def sash(s, wy, uv, half=0.022, lay=0.0045):
    """пояс, завязанный узлом: лента по талии и два конца"""
    B = s.B; n = 72; th = np.arange(n + 1) / n * 2 * np.pi; ring = []
    for t in th:  # по кругу: доля от середины переда до бока и от бока до середины спинки
        a = t if t <= np.pi else 2 * np.pi - t; sg = 1 if t <= np.pi else -1; w = 'F' if a <= np.pi / 2 else 'B'; g = B.pan['front' if w == 'F' else 'back']; e = np.interp(wy, g[:B.ns + 1, -1, 1], g[:B.ns + 1, -1, 0]); f = a / (np.pi / 2) if w == 'F' else (np.pi - a) / (np.pi / 2); ring.append((w, sg * max(f * e, 1e-6), sg))
    P, N, W = (np.zeros((5, n + 1, z)) for z in (3, 3, 27))
    for i, (w, x, sg) in enumerate(ring):
        for j, dy in enumerate(np.linspace(-half, half, 5)): p, m, q = s.at(w, np.array([x]), np.array([wy + dy]), soft=True); P[j, i], N[j, i], W[j, i] = p[0], m[0], q[0]
    C = np.array([0, 0, P[..., 2].mean()]); r = np.hypot(P[..., 0], P[..., 2] - C[2]); a = np.arctan2(P[..., 0], -(P[..., 2] - C[2])); top = ndimage.maximum_filter1d(r[:, :-1], 3, axis=1, mode='wrap'); top = ndimage.gaussian_filter1d(top, 1.5, axis=1, mode='wrap'); top = np.c_[top, top[:, :1]]; top = top * 0.75 + top.max(0) * 0.25; am = a[2]; y0 = np.r_[ndimage.gaussian_filter1d(P[2, :-1, 1], 3, mode='wrap')]; y0 = np.r_[y0, y0[:1]]; v = np.linspace(-half, half, 5)[:, None]; R = top + lay + 0.0012 * np.cos(v / half * 1.3); Q = np.stack([np.sin(am)[None] * R, y0[None] + v, C[2] - np.cos(am)[None] * R], -1); M = np.stack([np.broadcast_to(np.sin(am), R.shape), 0 * R, np.broadcast_to(-np.cos(am), R.shape)], -1); W = np.broadcast_to(W.mean(0), W.shape); k = 6 * th / (2 * np.pi); f = np.abs((k % 2) - 1); U = np.stack(np.broadcast_arrays(uv[0] + (uv[2] - uv[0]) * f[None], uv[1] + (uv[3] - uv[1]) * (v + half) / (2 * half)), -1); s.sheet(Q, M, U, W, thick=0.0045, edges='bt', k=1)
    # концы: от узла вниз, ложатся на полу
    c = Q[2, 0]; w0 = W[2, 0]
    for sg, L, lean in ((1, 0.30, 0.050), (-1, 0.25, 0.034)):
        t = np.linspace(0, 1, 16)[:, None]; v = np.linspace(-1, 1, 5)[None]; x = 0.012 * sg + lean * sg * t ** 0.8 + v * (0.017 + 0.006 * t); y = wy - 0.006 - L * t - 0.10 * (x - 0.012 * sg) * sg * t; p, m, q = s.at('F', x, y, soft=True); m2 = unit(m); p = p + m2 * (0.0065 + 0.010 * np.exp(-(t / 0.10) ** 2) + 0.0035 * np.sin(v * 2.2 + sg) * (0.3 + t))[..., None]; s.sheet(p, m2, np.stack(np.broadcast_arrays(uv[0] + (uv[2] - uv[0]) * t, uv[1] + (uv[3] - uv[1]) * (v + 1) / 2), -1), q, thick=0.003, edges='lrt', k=1)
    # узел
    a, b = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(-1, 1, 9), indexing='xy'); d = np.sqrt(np.clip(1 - np.maximum(np.abs(a), np.abs(b)) ** 4, 0, 1)); p = c + np.stack([a * 0.021 + b * 0.004, b * 0.025, -0.002 - 0.017 * d + 0.0022 * np.cos(a * 5 + b * 2)], -1); s.sheet(p, np.broadcast_to(np.array([0, 0, -1.0]), p.shape), np.stack([uv[0] + (uv[2] - uv[0]) * (0.3 + 0.12 * a), uv[1] + (uv[3] - uv[1]) * (0.5 + 0.45 * b)], -1), np.broadcast_to(w0, (9, 9, 27)), edges='', k=1)

# ───────── стойка, капюшон, мех ─────────
def neckpath(s, nf=10, nb=9):
    """шов горловины одной стороны: от середины переда через плечо до середины спинки"""
    f = s.B.pan['front'][-1, :s.B.nf + 1]; b = s.B.pan['back'][-1, :s.B.nb + 1][::-1]; return [('F', *p) for p in poly(f, nf)] + [('B', *p) for p in poly(b, nb)[1:]]
def lay(s, side, path, soft=True):
    q = [s.at(w, np.array([side * max(x, 1e-6)]), np.array([y]), soft=soft) for w, x, y in path]; return tuple(np.concatenate([a[k] for a in q]) for k in range(3))
def clear(s, P, gap, zc=-0.012, field='torso'):
    """не ближе gap к шее: лишнее отодвигаем от оси"""
    f = s.b.field(field); Q = P.reshape(-1, 3).copy()
    for _ in range(4): d = f.at(Q); o = unit(np.stack([Q[:, 0], 0 * d, Q[:, 2] - zc], 1)); Q += o * np.maximum(0, gap - d)[:, None] * 0.8
    return Q.reshape(P.shape)
def stand(s, height, uvo, uvi, rows=7, thick=0.006, lean=0.12, gap=0.012, path=None, neck=0.55, k=1):
    """воротник-стойка обеих сторон. height(доля от переда к спинке) — высота, lean — наклон к шее"""
    path = path or neckpath(s); n = len(path); l = np.linspace(0, 1, n); H = height(l); t = np.linspace(0, 1, rows)[:, None]; out = {}
    for sg in (1, -1):
        p, m, w = lay(s, sg, path); inn = unit(np.stack([-p[:, 0], 0 * l, -(p[:, 2] + 0.012)], 1)); d = unit(np.array([0, 1.0, 0]) + inn * lean); P = p[None] + d[None] * (H * t)[..., None] - inn[None] * (0.004 * np.sin(np.pi * t))[..., None]; P = P + m[None] * (0.003 * (1 - t) ** 2)[..., None]; P = clear(s, P, gap + thick); P[0] = p + m * 0.0012 - np.array([0, 0.004, 0]); N = unit(np.stack([P[..., 0], np.full(P.shape[:2], 0.02), P[..., 2] + 0.012], -1)); g = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); g = unit(g * np.sign((g * N).sum(-1, keepdims=True).mean())); q = np.zeros(27); q[BI['neck']] = 1; W = w[None] * (1 - neck * t[..., None]) + q * (neck * t[..., None]); I = P - g * thick; top = P[-1] - g[-1] * thick * 0.5 + d * thick * 0.35; U, V = uvo(l[None], t), uvi(l[None], t)
        s.sheet(P, g, U, W, edges='', k=k); s.sheet(np.stack([P[-1], top, I[-1]]), np.broadcast_to(np.array([0, 1.0, 0]), (3, n, 3)), np.stack([U[-1], U[-1], V[-1]]), np.stack([W[-1]] * 3), edges='', k=k); s.sheet(I[::-1], -g[::-1], V[::-1], W[::-1], edges='', k=k); out[sg] = (P, g, W, I)
    return out

class Dome:
    """верх вещи вокруг шеи: расстояние от точки внутри груди по направлению. На него кладём капюшон"""
    def __init__(s, C, P, na=180, ne=90):
        s.C, s.na, s.ne = C, na, ne; q = P - C; r = np.linalg.norm(q, axis=1); a, e = np.arctan2(q[:, 0], q[:, 2]), np.arcsin(q[:, 1] / r); u = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], 1); A, E = np.meshgrid((np.arange(na) + 0.5) / na * 2 * np.pi - np.pi, (np.arange(ne) + 0.5) / ne * np.pi - np.pi / 2); Q = np.stack([np.sin(A) * np.cos(E), np.sin(E), np.cos(A) * np.cos(E)], -1).reshape(-1, 3); d, i = cKDTree(u).query(Q, k=6); w = np.exp(-(d / 0.03) ** 2) + 1e-12; s.R = ndimage.gaussian_filter(((r[i] * w).sum(1) / w.sum(1)).reshape(ne, na), 1.0, mode=('nearest', 'wrap'))
    def at(s, a, e, d=0.0): a, e = np.broadcast_arrays(a, e); r = ndimage.map_coordinates(np.concatenate([s.R] * 3, 1), [(e / np.pi + 0.5) * s.ne - 0.5, (a / (2 * np.pi) + 0.5) * s.na - 0.5 + s.na], order=1, mode='nearest') + d; return s.C + np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1) * r[..., None]
    def dir(s, P): q = P - s.C; return np.arctan2(q[..., 0], q[..., 2]), np.arcsin(q[..., 1] / np.linalg.norm(q, axis=-1))

def hood(s, uvo, uvi, uvf, size=1.0, fur=0.021, cols=49, rows=13, wrinkle=1.0):
    """капюшон, откинутый на спину: мешок за шеей, край лежит на плечах. fur — радиус меховой опушки, 0 — без меха"""
    B = s.B; yn = B.q['neck']; C = np.array([0, yn - 0.150, -0.020]); X = np.concatenate([s.soft[B.I[k + x].ravel()] for k in 'FB' for x in 'RL']); D = Dome(C, X[X[:, 1] > yn - 0.36]); lim = 2.62; a = np.linspace(-lim, lim, cols); f = np.abs(a) / lim; nk = np.concatenate([lay(s, sg, neckpath(s))[0] for sg in (1, -1)]); na, ne = D.dir(nk); o = np.argsort(na); en = np.interp(a, np.r_[na[o] - 2 * np.pi, na[o], na[o] + 2 * np.pi], np.tile(ne[o], 3)); g = lambda y: np.interp(np.abs(a), np.array([0, 0.45, 0.9, 1.35, 1.8, 2.25, lim]), y)
    sm = lambda y: ndimage.gaussian_filter1d(g(y), cols / 24, mode='nearest'); er = sm([0.80, 0.80, 0.83, 0.90, 0.93, 0.88, 0.82]); eb = sm([-0.60 * size - 0.02, -0.47 * size - 0.02, 0.04, 0.50, 0.66, 0.62, 0.62]); dr = sm([0.060, 0.057, 0.044, 0.027, 0.019, 0.016, 0.012]) * size; er = np.minimum(er, en - 0.10)
    v = np.linspace(0, 1, rows)[:, None]; w = v ** 0.9; E = er[None] * (1 - w) + eb[None] * w; bulge = dr[None] * ((1 - v ** 2.2) ** 0.75) + sm([0.022, 0.020, 0.011, 0.003, 0.001, 0.001, 0.001])[None] * np.sin(np.pi * v ** 0.8) * size + 0.003; rng = np.random.default_rng(4); ph = rng.random(6) * 6.28; fold = sum((0.0030 / (i + 1) ** 0.4) * np.sin((3 + 2.3 * i) * a[None] + ph[i] + (1.2 + 0.5 * i) * v * np.sign(a)[None] * (1 if i % 2 else -1)) for i in range(4)) * np.sin(np.pi * np.clip(v * 1.1, 0, 1)) * wrinkle * (1 - f[None] ** 3); P = D.at(a[None], E, bulge + fold); t2, wt = cKDTree(X), np.concatenate([s.W[B.I[k + x].ravel()] for k in 'FB' for x in 'RL'])
    def bones(Q): d, i = t2.query(Q.reshape(-1, 3), k=12); q = np.exp(-(d / 0.045) ** 2) + 1e-9; q /= q.sum(1, keepdims=True); W = (wt[i] * q[..., None]).sum(1); arm = [BI[k + x] for k in ('arm', 'fore') for x in 'LR']; W[:, BI['chest']] += W[:, arm].sum(1); W[:, arm] = 0; return (W / W.sum(1, keepdims=True)).reshape(*Q.shape[:-1], 27)
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N = unit(N * np.sign((N * (P - C)).sum(-1).mean())); W = bones(P); s.sheet(P, N, uvo(f[None], v), W, edges='', k=1)
    # изнанка: от края вниз к вороту
    z = np.linspace(0, 1, 7)[:, None]; e2 = er[None] * (1 - z) + (en - 0.02)[None] * z; d2 = (dr[None] - 0.010) * (1 - z) ** 1.6 + 0.004; e2 = e2 - 0.10 * np.sin(np.pi * z) * (1 - f[None]); Q = D.at(a[None], e2, d2); M = np.cross(np.gradient(Q, axis=1), np.gradient(Q, axis=0)); M = unit(M * np.sign(M[..., 1].mean())); s.sheet(Q, M, uvi(f[None], z), bones(Q), edges='', k=1)
    R = (P[0] + Q[0]) / 2; T = unit(np.gradient(R, axis=0)); up = unit(R - C); up = unit(up - T * (up * T).sum(1, keepdims=True)); sd = np.cross(T, up)
    m = 11 if fur else 7; th = np.arange(m + 1) / m * 2 * np.pi; u = np.linspace(0, len(R) - 1, cols * 2 if fur else cols); it = lambda A: np.stack([np.interp(u, np.arange(len(R)), A[:, k]) for k in range(A.shape[1])], 1); R2, U2, S2 = it(R), unit(it(up)), unit(it(sd)); fu = np.abs(np.linspace(-1, 1, len(u))); rad = (fur * (1 - 0.30 * fu ** 2) if fur else 0.0065) * np.sqrt(np.clip((1.002 - fu) / 0.045, 0.0, 1)); fz = np.zeros((len(u), m + 1))
    if fur: fz[:, :m] = ndimage.gaussian_filter(rng.normal(size=(len(u), m)), (1.1, 0.8), mode=('nearest', 'wrap')); fz[:, m] = fz[:, 0]; fz /= fz.std()
    ring = lambda t: U2[:, None] * np.sin(t)[..., None] * 0.92 + S2[:, None] * np.cos(t)[..., None] * 1.05; rr = rad[:, None] * (1 + 0.09 * np.clip(fz, -1.6, 1.8)); G = R2[:, None] + ring(np.broadcast_to(th, rr.shape)) * rr[..., None] + U2[:, None] * (fur * 0.25); GN = U2[:, None] * np.sin(th)[None, :, None] + S2[:, None] * np.cos(th)[None, :, None]; s.sheet(G, GN, (uvf(np.broadcast_to(fu[:, None], rr.shape), np.broadcast_to(np.abs(th / np.pi - 1)[None], rr.shape), 0) if fur else uvo(np.broadcast_to(fu[:, None], rr.shape), np.broadcast_to(th[None] / (2 * np.pi), rr.shape) * 0.04)), bones(G), edges='', k=4 if fur else 1)
    if fur:  # пряди поверх валика: по треугольнику на прядь, корень тёмный, кончик светлый
        n = 2700; j = rng.random(n) * (len(u) - 1); t = np.arcsin(rng.uniform(-0.55, 1, n)); t = np.where(rng.random(n) < 0.5, t, np.pi - t); i0 = j.astype(int); f0 = (j - i0)[:, None]; lp = lambda A: A[i0] * (1 - f0) + A[np.minimum(i0 + 1, len(u) - 1)] * f0; c, a1, a2, r0 = lp(R2) + lp(U2) * fur * 0.25, unit(lp(U2)), unit(lp(S2)), lp(rad[:, None]); o = a1 * np.sin(t)[:, None] + a2 * np.cos(t)[:, None]; tg = np.cross(a1, a2); round_ = -a1 * np.cos(t)[:, None] * 1.0 + a2 * np.sin(t)[:, None]; root = c + o * r0 * 0.80; w = unit(tg * 0.9 + rng.normal(size=(n, 3)) * 0.30); L = (0.014 + 0.012 * rng.random(n))[:, None] * np.clip(r0 / fur, 0.25, 1); tip = root + L * unit(o * 1.0 + a2 * np.sign(np.cos(t))[:, None] * 0.35 - a1 * 0.12 + rng.normal(size=(n, 3)) * 0.20); half = (0.0019 + 0.0017 * rng.random(n))[:, None]; V = np.stack([root - w * half, root + w * half, tip], 1); U = rng.random(n) * 0.97; Q = uvf(np.stack([U, U + 0.010, U + 0.005], 1), np.stack([0 * U, 0 * U, 0 * U + 1], 1), 1); F = np.arange(3 * n).reshape(-1, 3); g = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]); bad = (g * (a1 * 0.7 + o)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; s.add(V, Q, F, bones(V), N=unit(np.stack([o, o, o + a1 * 0.4], 1)), k=6)
    return P

def pocket(s, sg, x0, x1, y0, y1, uvp, uvf, flapH=0.062, over=0.005, lift=0.007, slant=0.004, body=True):
    """накладной карман с клапаном"""
    if body: flap(s, 'F', sg, [(x0, y0), (x1, y0 + slant), (x1, y1 + slant), (x0, y1)], uvp, rows=9, cols=9, h=(0.0012, lift), thick=lift, edges='lrb')
    flap(s, 'F', sg, [(x0 - over, y1 - flapH + 0.012), (x1 + over, y1 - flapH + 0.012 + slant), (x1 + over, y1 + 0.012 + slant), (x0 - over, y1 + 0.012)], uvf, rows=5, cols=9, h=(0.0022, lift + 0.0042), thick=0.0040, edges='lrb')

def placket(s, half, y0, st_, uv, side=1, h=0.0045, thick=0.0042, cols=7, rows=46, fold=0, k=1):
    """планка или молния: полоса по середине переда. st_ — что вернула stand(): тогда полоса заходит на ворот. uv(|x|, доля длины 0…1, ряд)"""
    yf = s.B.pan['front'][-1, 0, 1]; ys = np.linspace(y0, yf - 0.004, rows)[:, None]; xs = np.linspace(-half, half, cols)[None]; mid = cols // 2; X, Y = np.broadcast_arrays(xs, ys); P, N, W = s.at('F', np.where(np.abs(X) < 1e-6, 1e-6, X), Y, soft=True); P[:, mid] = (P[:, mid - 1] + P[:, mid + 1]) / 2; N[:, mid] = unit(N[:, mid - 1] + N[:, mid + 1]); P = P + N * h; G = P
    if st_ is not None:
        A, B = st_[1], st_[-1]; m = unit(A[1][:, 0] + B[1][:, 0]); w = (A[2][:, 0] + B[2][:, 0]) / 2; R = np.zeros((len(m), cols, 3))
        for j, x in enumerate(xs[0]): S_ = A if x > 0 else B; L = np.linalg.norm(np.diff(S_[0], axis=1), axis=-1); L = np.c_[np.zeros(len(m)), np.cumsum(L, 1)]; R[:, j] = [[np.interp(abs(x), L[i], S_[0][i, :, q]) for q in range(3)] for i in range(len(m))]
        R = (R + m[:, None] * (h + 0.0008))[1:]; G = np.concatenate([P, R]); W = np.concatenate([W, np.broadcast_to(w[1:, None], (*R.shape[:2], 27))])
    G = ndimage.gaussian_filter1d(G, 0.8, axis=0, mode='nearest'); g = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)); g = unit(g * np.sign(-g[..., 2].mean())); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[:, mid], axis=0), axis=1))]; T = l / l[-1]; I = np.arange(len(G)); s.sheet(G, g, uv(np.abs(np.broadcast_to(xs, G.shape[:2])), np.broadcast_to(T[:, None], G.shape[:2]), np.broadcast_to(I[:, None], G.shape[:2])), W, thick=thick, edges='lrbt', k=k, lock=(np.arange(cols)[None] == mid) | ((I[:, None] % fold == 0) & (np.arange(cols)[None] % mid == 0) if fold else np.zeros((len(G), 1), bool)))  # середину не прореживаем: рисунок на ней зеркальный
    return G, g, W

CANVAS = dict(bend=9e-7, far=3.5e-6, stretch=5e-8, shear=8e-7)
def parka(sx, at=None):
    """парка до середины бедра: планка на кнопках, стойка, капюшон с мехом, накладные карманы, кулиса на талии"""
    m = sx == 'm'; yn, nw, hem = (1.500, 0.086, 0.690) if m else (1.420, 0.079, 0.660); wy = 1.050 if m else 1.020; spec = dict(hem=hem, neck=yn, nw=nw, fn=0.062, bn=0.016, sw=0.200, ss=0.044, ad=0.262, chest=0.290, hemw=0.305, slv=0.625, wrist=0.128, cap=0.138) if m else dict(hem=hem, neck=yn, nw=nw, fn=0.058, bn=0.014, sw=0.178, ss=0.039, ad=0.242, chest=0.264, hip=0.282, hemw=0.300, slv=0.590, wrist=0.120, cap=0.130)
    d = 0.10 if m else 0.17; cord = lambda w, x, y: 1 - (d * np.exp(-((y - wy) / 0.013) ** 2) if w != 'slv' else 0 * x); s = Piece(sx, spec, body=CANVAS, th=0.0185, thA=0.0150, pad=0.006, wide=cord, off=0.020); A = at or Atlas(s.B, scale=900); s.atlas = A; q = s.B.q; R = A.B.pan; name = {'F': 'front', 'B': 'back', 'S': 'slv'}; same = lambda w: R[name[w]] if R[name[w]].shape == s.B.pan[name[w]].shape else remap(s.B, A.B, name[w]); X0 = A.sx + 8; px = lambda x, y: np.stack(np.broadcast_arrays(x, y), -1) / 1024; ref = A.B.q
    s.cloth_parts(lambda k: A.uv(k[0], *np.moveaxis(same(k[0]), -1, 0)), lining=np.array([1006, 905]) / 1024, hem=0.030, cuff=0.030)
    c = stand(s, lambda l: 0.044 + 0.016 * st(0.0, 0.7, l), lambda l, t: px(8 + l * 205, 812 + t * 66), lambda l, t: px(8 + l * 205, 886 + t * 62), thick=0.0075, lean=0.10, gap=0.010, k=5)
    placket(s, 0.032, hem + 0.012, c, lambda x, t, i: A.uv('F', x, ref['hem'] + 0.012 + t * (ref['neck'] - ref['hem'])))
    for sg in (1, -1):
        x0, x1 = (0.072, 0.232) if m else (0.070, 0.212); y1 = 0.935 if m else 0.905; pocket(s, sg, x0, x1, y1 - 0.180, y1, (222 / 1024, 812 / 1024, 380 / 1024, 980 / 1024), (388 / 1024, 812 / 1024, 552 / 1024, 872 / 1024))
        P = s.B.pan['slv']; lo = P[-1, 0, 1]; xc = 0.030; G = [(xc - 0.012, lo + 0.022), (xc + 0.052, lo + 0.022), (xc + 0.052, lo + 0.056), (xc - 0.012, lo + 0.056)]; tab(s, sg, G, (388 / 1024, 884 / 1024, 452 / 1024, 916 / 1024))
    hood(s, lambda f, v: px(X0 + f * 372, 640 + v * 250), lambda f, z: px(X0 + f * 372, 900 + z * 46), lambda f, t, kind: px(X0 + f * 415, (986 if kind else 957) + t * 26)); return s

def tab(s, sg, pts, uv, h=(0.0030, 0.0030), thick=0.0032):
    """хлястик на рукаве"""
    a, b, c, d = np.array(pts, float); t, u = np.linspace(0, 1, 4)[:, None, None], np.linspace(0, 1, 9)[None, :, None]; G = (a * (1 - u) + b * u) * (1 - t) + (d * (1 - u) + c * u) * t; P, N, W = s.at('S', G[..., 0], G[..., 1], soft=True, side='R' if sg > 0 else 'L'); P = P + N * h[0]; s.sheet(P, N, np.stack(np.broadcast_arrays(uv[0] + (uv[2] - uv[0]) * u[..., 0], uv[1] + (uv[3] - uv[1]) * t[..., 0]), -1), W, thick=thick, edges='lrbt', k=1)

def bar(s, C, n, up, w, h, t, uv, W, k=2):
    """брусок: бегунок молнии, язычок. C — середина основания на ткани, w и h — половины сторон, t — толщина. uv: угол и размер в картинке"""
    n = unit(n); x = unit(np.cross(up, n)); y = np.cross(n, x); f = lambda a, b, z: C + x * a * w + y * b * h + n * z; q = 0.82; P = np.array([f(a, b, 0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [f(a * q, b * (1 - (1 - q) * w / h), t) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); F = [(4, 5, 6), (4, 6, 7)] + [z for i in range(4) for z in ((i, (i + 1) % 4, 4 + (i + 1) % 4), (i, 4 + (i + 1) % 4, 4 + i))]; F = np.array(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); c = P[F].mean(1) - (C + n * t * 0.4); F = np.where(((g * c).sum(1) < 0)[:, None], F[:, ::-1], F); U = np.array([(a * 0.5 + 0.5, b * 0.5 + 0.5) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] * 2) * np.array(uv[2:]) + np.array(uv[:2]); s.add(P, U, F, np.tile(W, (8, 1)), k=k)
def slider(s, P, N, W, uv, up=(0, 1, 0), hang=0.013):
    """бегунок: корпус и язычок, который висит вниз"""
    n = unit(N); u = np.array(up, float); bar(s, P + n * 0.0006, n, u, 0.0046, 0.0062, 0.0040, uv, W); bar(s, P - u * (hang + 0.003) + n * 0.0026, n, u, 0.0030, hang, 0.0020, uv, W)
def strip(A, B, half):
    """углы косой полоски от A до B шириной 2·half: длина идёт по u"""
    A, B = np.array(A, float), np.array(B, float); d = (B - A) / np.linalg.norm(B - A); n = np.array([-d[1], d[0]]) * half; return [A - n, B - n, B + n, A + n]

NYLON = dict(bend=1.1e-6, far=4e-6, stretch=5e-8, shear=8e-7); TRICOT = dict(bend=2.2e-6, far=7e-6, stretch=9e-8, shear=2e-6); HIDE = dict(bend=3.2e-7, far=1.3e-6, stretch=4e-8, shear=5e-7)
ZIPS = dict(
    bomber=dict(cloth=NYLON, th=0.0165, thA=0.0125, rib=0.062, pull=0.20, cuff=0.062, cpull=0.26, hem=(0.880, 0.818), rise=0.034, chest=(0.292, 0.264), wrist=(0.126, 0.116), slv=(0.648, 0.606), fn=(0.068, 0.062), nw=(0.083, 0.076), scale=900),
    tracktop=dict(cloth=TRICOT, th=0.0125, thA=0.0100, rib=0.042, pull=0.12, cuff=0.045, cpull=0.20, hem=(0.872, 0.822), rise=0.014, chest=(0.280, 0.250), wrist=(0.118, 0.106), slv=(0.632, 0.592), fn=(0.060, 0.055), nw=(0.080, 0.073), scale=930),
    fleece=dict(cloth=dict(bend=4e-6, far=1.3e-5, stretch=1.2e-7, shear=2.5e-6), th=0.0135, thA=0.0112, rib=0, pull=0, cuff=0, cpull=0, hem=(0.862, 0.812), rise=0, chest=(0.284, 0.252), wrist=(0.120, 0.110), slv=(0.632, 0.592), fn=(0.060, 0.055), nw=(0.080, 0.073), scale=930),
    leather=dict(cloth=HIDE, th=0.0130, thA=0.0105, rib=0, pull=0, cuff=0, cpull=0, hem=(0.888, 0.826), rise=0, chest=(0.276, 0.246), wrist=(0.122, 0.112), slv=(0.622, 0.584), fn=(0.062, 0.056), nw=(0.080, 0.073), scale=930))
def zipped(kind, sx, at=None):
    """куртка на молнии: бомбер на резинках, олимпийка, кожанка"""
    m = sx == 'm'; i = 0 if m else 1; Z = ZIPS[kind]; hem, rib, cuff = Z['hem'][i], Z['rib'], Z['cuff']; yn = (1.500, 1.420)[i]; slv, cap = Z['slv'][i], (0.138, 0.130)[i]; lo = cap - slv; ch = Z['chest'][i]
    spec = dict(hem=hem, neck=yn, nw=Z['nw'][i], fn=Z['fn'][i], bn=(0.016, 0.014)[i], sw=(0.198, 0.176)[i], ss=(0.044, 0.039)[i], ad=(0.256, 0.236)[i], chest=ch, hip=ch + (0.002 if m else 0.010), waist=None if m or kind != 'leather' else ch - 0.018, hemw=ch - (0.004 if m else -0.004), slv=slv, wrist=Z['wrist'][i], cap=cap)
    wide = (lambda w, x, y: 1 - (Z['cpull'] * (1 - st(lo + cuff - 0.004, lo + cuff + 0.012, y)) if w == 'slv' else Z['pull'] * (1 - st(hem + rib - 0.004, hem + rib + 0.012, y)))) if rib else None
    s = Piece(sx, spec, body=Z['cloth'], th=Z['th'], thA=Z['thA'], pad=0.004, wide=wide, off=0.019, rise=(Z['rise'], hem + rib + 0.02, hem + rib + 0.20) if Z['rise'] else None); A = at or Atlas(s.B, scale=Z['scale']); s.atlas = A; s.kind = kind; R = A.B.pan; name = {'F': 'front', 'B': 'back', 'S': 'slv'}; same = lambda w: R[name[w]] if R[name[w]].shape == s.B.pan[name[w]].shape else remap(s.B, A.B, name[w]); px = lambda x, y: np.stack(np.broadcast_arrays(x, y), -1) / 1024
    s.cloth_parts(lambda k: A.uv(k[0], *np.moveaxis(same(k[0]), -1, 0)), lining=np.array([1006, 905]) / 1024, hem=0.026, cuff=0.026)
    # ворот
    H = {'bomber': lambda l: 0.036 + 0.010 * st(0.0, 0.5, l), 'tracktop': lambda l: 0.056 + 0.004 * st(0, 0.6, l), 'leather': lambda l: 0.034 + 0.006 * st(0, 0.5, l), 'fleece': lambda l: 0.058 + 0.006 * st(0, 0.6, l)}[kind]
    c = stand(s, H, lambda l, t: px(8 + l * 222, 640 + t * 60), lambda l, t: px(8 + l * 222, 708 + t * 52), thick=0.0062 if kind == 'bomber' else 0.0045, lean=0.16 if kind == 'bomber' else 0.12, gap=0.007, k=5)
    # молния: рисунок повторяется каждые восемь рядов, туда и обратно
    n = 8; G, g, W = placket(s, 0.0118, hem + 0.004, c if kind in ('tracktop', 'fleece') else None, lambda x, t, i: px(272 + x / 0.0118 * 23, 640 + np.abs((i / n) % 2 - 1) * 118), h=0.0016, thick=0.0022, cols=5, rows=49, fold=n); j = len(G) - (3 if kind in ('tracktop', 'fleece') else 1); metal = (470 / 1024, 642 / 1024, 16 / 1024, 50 / 1024); slider(s, G[j, 2] + g[j, 2] * 0.001, g[j, 2], W[j, 2], metal, up=unit(G[j, 2] - G[j - 3, 2]))
    welt, long_zip = (312 / 1024, 642 / 1024, 452 / 1024, 668 / 1024), (312 / 1024, 688 / 1024, 452 / 1024, 706 / 1024); d = 0 if m else -0.012; y0 = hem + rib
    if kind == 'leather':
        for sg in (1, -1): P, N, w = flap(s, 'F', sg, strip((0.112 + d, y0 + 0.065), (0.158 + d, y0 + 0.195), 0.0075), long_zip, rows=3, cols=9, h=(0.0014, 0.0014), thick=0.002, edges='lrbt'); slider(s, P[1, 7] + N[1, 7] * 0.001, N[1, 7], w[1, 7], metal, up=unit(P[1, 8] - P[1, 0]), hang=0.012)
        P, N, w = flap(s, 'F', 1, strip((0.075, yn - 0.196), (0.165 + d, yn - 0.176), 0.0075), long_zip, rows=3, cols=9, h=(0.0014, 0.0014), thick=0.002, edges='lrbt'); slider(s, P[1, 7] + N[1, 7] * 0.001, N[1, 7], w[1, 7], metal, hang=0.012)
        # хлястик ворота на кнопке
        a = c[1][0][4, 0] * 0.5 + c[-1][0][4, 0] * 0.5; nn = unit(c[1][1][4, 0] + c[-1][1][4, 0]); wn = (c[1][2][4, 0] + c[-1][2][4, 0]) / 2; q = 6; T = np.linspace(-0.020, 0.030, 9); row = []
        for x in T: S_ = c[1] if x > 0 else c[-1]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S_[0][3], axis=0), axis=1))]; row.append([[np.interp(abs(x), L, S_[0][r, :, e] + S_[1][r, :, e] * 0.0030) for e in range(3)] for r in (1, 3, 5)])
        G2 = np.array(row).transpose(1, 0, 2); g2 = np.broadcast_to(nn, G2.shape); s.sheet(G2, g2, np.stack(np.broadcast_arrays((312 + np.linspace(0, 64, 9)[None]) / 1024, (724 + np.linspace(0, 30, 3)[:, None]) / 1024), -1), np.broadcast_to(wn, (*G2.shape[:2], 27)), thick=0.003, edges='lrbt', k=1)
    else:
        a, b = ((0.108 + d, y0 + 0.030), (0.158 + d, y0 + 0.170)) if kind == 'bomber' else ((0.128 + d, y0 + 0.012), (0.160 + d, y0 + 0.160))
        for sg in (1, -1): flap(s, 'F', sg, strip(a, b, 0.0125 if kind == 'bomber' else 0.0075), welt, rows=3, cols=12, h=(0.0026, 0.0026) if kind == 'bomber' else (0.0014, 0.0014), thick=0.0036 if kind == 'bomber' else 0.002, edges='lrbt')
    if kind == 'fleece':  # нагрудный карман из нейлона с клапаном
        x0, x1, y1, d = (0.074, 0.176, yn - 0.190, 0.118) if m else (0.066, 0.154, yn - 0.194, 0.104); t, u = np.linspace(0, 1, 7)[:, None], np.linspace(0, 1, 8)[None]; X, Y = np.broadcast_arrays(-(x0 + (x1 - x0) * u), y1 - d * (1 - t)); P, N, w = s.at('F', X, Y, soft=True); s.sheet(P + N * 0.0030, N, px(312 + 110 * u, 768 + 90 * t), w, thick=0.0034, edges='lrbt', k=1); t = np.linspace(0, 1, 4)[:, None]; X, Y = np.broadcast_arrays(-(x0 - 0.002 + (x1 - x0 + 0.004) * u), y1 + 0.006 - 0.040 * (1 - t)); P, N, w = s.at('F', X, Y, soft=True); s.sheet(P + N * (0.0064 - 0.0016 * t)[..., None], N, px(312 + 110 * u, 870 + 34 * t), w, thick=0.0030, edges='lrbt', k=1)
    if kind == 'bomber':  # карман с молнией на левом рукаве
        t, u = np.linspace(0, 1, 8)[:, None], np.linspace(0, 1, 8)[None]; X, Y = np.broadcast_arrays(-0.010 + 0.098 * u, cap - 0.215 - 0.004 + 0.122 * t); P, N, w = s.at('S', X, Y, soft=True, side='L'); P = P + N * (0.0024 + 0.0022 * np.sin(np.pi * u) * np.sin(np.pi * t))[..., None]; s.sheet(P, N, px(312 + 110 * u, 768 + 136 * t), w, thick=0.004, edges='lrbt', k=1); q = lambda a, b: (P[a, b] * 0.5 + P[a, b + 1] * 0.5, N[a, b], w[a, b]); C_, n_, w_ = q(6, 5); slider(s, C_ + n_ * 0.0008, n_, w_, metal, hang=0.011)
    return s
def bomber(sx, at=None): return zipped('bomber', sx, at)
def tracktop(sx, at=None): return zipped('tracktop', sx, at)
def leather(sx, at=None): return zipped('leather', sx, at)

# ───────── футболка, поло, рубашка, свитер ─────────
JERSEY = dict(bend=7e-7, far=2.4e-6, stretch=1.4e-7, shear=2.4e-6); POPLIN = dict(bend=6e-7, far=2.2e-6, stretch=4e-8, shear=5e-7); KNIT = dict(bend=3.2e-6, far=1.0e-5, stretch=1.6e-7, shear=3e-6)
SOFT = dict(
    tee=dict(cloth=JERSEY, th=0.0050, thA=0.0052, scale=930, m=dict(hem=0.842, neck=1.492, nw=0.084, fn=0.082, bn=0.020, sw=0.212, ss=0.044, ad=0.270, chest=0.284, hip=0.282, hemw=0.282, slv=0.272, wrist=0.196, cap=0.118, lift=-0.330), f=dict(hem=0.806, neck=1.412, nw=0.080, fn=0.092, bn=0.018, sw=0.180, ss=0.040, ad=0.236, chest=0.240, waist=0.226, hip=0.240, hemw=0.242, slv=0.214, wrist=0.160, cap=0.110, lift=-0.352)),
    polo=dict(cloth=JERSEY, th=0.0060, thA=0.0056, scale=930, m=dict(hem=0.846, neck=1.494, nw=0.078, fn=0.070, bn=0.018, sw=0.206, ss=0.044, ad=0.262, chest=0.276, hip=0.274, hemw=0.274, slv=0.262, wrist=0.176, cap=0.120, lift=-0.340), f=dict(hem=0.808, neck=1.414, nw=0.073, fn=0.072, bn=0.016, sw=0.176, ss=0.040, ad=0.232, chest=0.236, waist=0.224, hip=0.238, hemw=0.240, slv=0.206, wrist=0.150, cap=0.112, lift=-0.358)),
    shirt=dict(cloth=POPLIN, th=0.0075, thA=0.0066, scale=930, cuff=0.066, cpull=0.20, m=dict(hem=0.828, neck=1.500, nw=0.078, fn=0.074, bn=0.018, sw=0.206, ss=0.043, ad=0.262, chest=0.280, hip=0.280, hemw=0.282, slv=0.634, wrist=0.124, cap=0.128), f=dict(hem=0.794, neck=1.418, nw=0.072, fn=0.078, bn=0.016, sw=0.178, ss=0.040, ad=0.236, chest=0.246, waist=0.238, hip=0.260, hemw=0.264, slv=0.594, wrist=0.112, cap=0.122)),
    sweater=dict(cloth=KNIT, th=0.0095, thA=0.0085, scale=930, rib=0.058, pull=0.15, cuff=0.060, cpull=0.24, rise=0.022, m=dict(hem=0.862, neck=1.496, nw=0.080, fn=0.066, bn=0.017, sw=0.208, ss=0.044, ad=0.266, chest=0.282, hip=0.282, hemw=0.280, slv=0.642, wrist=0.128, cap=0.128), f=dict(hem=0.812, neck=1.416, nw=0.075, fn=0.064, bn=0.015, sw=0.182, ss=0.040, ad=0.240, chest=0.252, hip=0.260, hemw=0.262, slv=0.602, wrist=0.116, cap=0.122)))
def over_trousers(s, c):
    """под поясом брюки и ремень: ткань проходит поверх них"""
    y0 = 0.985 if s.sx == 'm' else 0.930
    for x in 'RL':
        for k, w in (('F', 'front'), ('B', 'back')): I = s.B.I[k + x]; c.H[0][I, 0] += 0.0100 * st(y0 + 0.03, y0 - 0.03, s.B.pan[w][..., 1])
over_trousers.key = 'over trousers 1'
def turndown(s, back, point, uv, thick=0.0032, off=0.0052, k=5):
    """отложной воротник: стойка, перегиб и крылья с уголками. back — насколько ниже шва горловины край сзади, point — (x, y) уголка от середины горловины, uv(доля, доля, изнанка)"""
    q = s.B.q; yn, nw, fn, bn = q['neck'], q['nw'], q['fn'], q['bn']; fold = neckpath(s, 10, 9); K = (point[0], yn - fn - point[1]); er = poly(curve([K, (nw + 0.010, yn - fn * 0.80), (nw + back * 1.45, yn - 0.012)]), 10); eb = poly(curve([(nw + back * 1.45, yn - 0.012), (nw * 0.90, yn - bn - back * 0.72), (nw * 0.45, yn - bn - back), (0, yn - bn - back)]), 9)[1:]; edge = [('F', *p) for p in er] + [('B', *p) for p in eb]; l = np.linspace(0, 1, len(fold)); rise = 0.004 + 0.030 * st(0.0, 0.42, l); out = {}
    f = lambda n, r, inn: np.stack(np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, r), indexing='xy'), -1)
    for sg in (1, -1): out[sg] = collar(s, sg, fold, edge, rise, lambda n, r, inn: uv(*np.moveaxis(f(n, r, inn), -1, 0), inn), rows=7, thick=thick, off=off, lean=0.42, k=k); P, N, W = out[sg]; a = P[:, :1]; F = grid_tris(len(a), 2); Q = np.concatenate([P[:, :1], P[:, :1] - N[:, :1] * thick], 1); g = np.cross(Q.reshape(-1, 3)[F[:, 1]] - Q.reshape(-1, 3)[F[:, 0]], Q.reshape(-1, 3)[F[:, 2]] - Q.reshape(-1, 3)[F[:, 0]]); o = unit(P[:, 0] - P[:, 1]); F = F[:, ::-1] if (g * np.repeat(o, 2, 0)[F[:, 0]]).sum() < 0 else F; u = uv(*np.moveaxis(f(len(fold), 7, False)[:, :1], -1, 0), False); s.add(Q, np.concatenate([u, u], 1), F, np.concatenate([W[:, :1]] * 2, 1), k=k)
    return out
def soft(kind, sx, at=None):
    Z = SOFT[kind]; q = Z[sx]; hem, yn = q['hem'], q['neck']; lo = q['cap'] - q['slv']; rib, cuff = Z.get('rib', 0), Z.get('cuff', 0); m = sx == 'm'
    wide = (lambda w, x, y: 1 - (Z['cpull'] * (1 - st(lo + cuff - 0.004, lo + cuff + 0.012, y)) if w == 'slv' else Z.get('pull', 0) * (1 - st(hem + rib - 0.004, hem + rib + 0.012, y)))) if cuff else None
    s = Piece(sx, q, body=Z['cloth'], th=Z['th'], thA=Z['thA'], wide=wide, off=0.013 if kind != 'sweater' else 0.017, extra=over_trousers, rise=(Z['rise'], hem + rib + 0.02, hem + rib + 0.20) if 'rise' in Z else None); A = at or Atlas(s.B, scale=Z['scale']); s.atlas = A; R = A.B.pan; name = {'F': 'front', 'B': 'back', 'S': 'slv'}; same = lambda w: R[name[w]] if R[name[w]].shape == s.B.pan[name[w]].shape else remap(s.B, A.B, name[w]); px = lambda x, y: np.stack(np.broadcast_arrays(x, y), -1) / 1024
    s.cloth_parts(lambda k: A.uv(k[0], *np.moveaxis(same(k[0]), -1, 0)), lining=None, hem=0.018, cuff=0.018)
    if kind in ('tee', 'sweater'): h = 0.019 if kind == 'tee' else 0.030; stand(s, lambda l: h + 0 * l, lambda l, t: px(8 + l * 232, 700 + t * h * 1000), lambda l, t: px(8 + l * 232, 740 + t * h * 1000), rows=5, thick=0.0034 if kind == 'tee' else 0.0055, lean=0.95 if kind == 'tee' else 0.55, gap=0.0025, neck=0.35, k=5)
    else:
        turndown(s, 0.019 if kind == 'shirt' else 0.016, (0.047, 0.044) if kind == 'shirt' else (0.043, 0.036), lambda u, v, inn: px(8 + u * 232, (842 - v * 78) if not inn else (852 + v * 40)))
        half, y0, n = (0.0170, hem + 0.003, 7) if kind == 'shirt' else (0.0150, yn - q['fn'] - 0.150, 3); G, g, W = placket(s, half, y0, None, lambda x, t, i: px(262 + x / half * 17, 700 + t * 300), h=0.0020, thick=0.0026, cols=5, rows=52 if kind == 'shirt' else 16)
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G[:, 2], axis=0), axis=1))]; at_ = [L[-1] - 0.040 - 0.088 * i for i in range(n)] if kind == 'shirt' else [L[-1] - 0.036 - 0.046 * i for i in range(n)]
        for a in at_:
            if a > 0.02: C, N_, w = [np.array([np.interp(a, L, Q[:, 2, j]) for j in range(Q.shape[-1])]) for Q in (G, g, W)]; s.disc(C + N_ * 0.0004, N_, (0, 1, 0), 0.0058, 0.0023, (300 / 1024, 716 / 1024, 13 / 1024), w, m=12)
        if kind == 'shirt':  # нагрудный карман и пуговица на манжете
            x0, x1, y1 = (0.078, 0.186, yn - 0.196) if m else (0.070, 0.162, yn - 0.200); d = 0.128 if m else 0.110; t, u = np.linspace(0, 1, 8)[:, None], np.linspace(0, 1, 8)[None]; X, Y = np.broadcast_arrays(x0 + (x1 - x0) * u, y1 - d * (1 - t)); Y = Y - 0.012 * (1 - np.abs(2 * u - 1)) * (1 - t); P, N, w = s.at('F', -X, Y, soft=False); P = P + N * 0.0022; s.sheet(P, N, px(330 + 100 * u, 700 + 128 * t), w, thick=0.0022, edges='lrbt', k=1)
            for x in 'LR': C, N_, w = s.at('S', np.array([0.052 if m else 0.046]), np.array([lo + 0.032]), side=x); s.disc(C[0] + N_[0] * 0.0008, N_[0], (0, 1, 0), 0.0056, 0.0022, (300 / 1024, 716 / 1024, 13 / 1024), w[0], m=12)
    return s
def tee(sx, at=None): return soft('tee', sx, at)
def polo(sx, at=None): return soft('polo', sx, at)
def shirt(sx, at=None): return soft('shirt', sx, at)
def sweater(sx, at=None): return soft('sweater', sx, at)
def fleece(sx, at=None): return zipped('fleece', sx, at)
