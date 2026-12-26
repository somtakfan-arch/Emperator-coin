# Расчёт ткани: сетка с пружинами ложится на тело под своим весом. Тело задано полем расстояний, поэтому пятнадцать тысяч точек оседают за несколько секунд.
# Способ: XPBD с мелкими шагами, один проход связей на шаг. Считает numba, один поток.
import numpy as np, numba as nb
from scipy.spatial import cKDTree
from scipy import ndimage

class Field:
    """расстояние до тела со знаком на решётке. parts: [(точки, нормали)], берётся ближайшая поверхность из всех кусков"""
    def __init__(s, parts, h=0.006, reach=0.045):
        A = np.concatenate([p for p, _ in parts]); s.h, s.lo = h, A.min(0) - reach - h; n = np.ceil((A.max(0) + reach + h - s.lo) / h).astype(int) + 1; D = np.full(n, reach, np.float32)
        occ = np.zeros(n, bool); i = np.round((A - s.lo) / h).astype(int); occ[tuple(i.T)] = True; near = ndimage.binary_dilation(occ, iterations=int(reach / h) + 1); I = np.argwhere(near); Q = I * h + s.lo
        for P, N in parts:
            d, j = cKDTree(P).query(Q, k=6, workers=-1, distance_upper_bound=reach * 1.4); ok = np.isfinite(d[:, 0]); d, j = d[ok], np.where(np.isfinite(d[ok]), j[ok], j[ok][:, :1]); w = np.exp(-((np.where(np.isfinite(d), d, 9) - d[:, :1]) / 0.004) ** 2); w /= w.sum(1, keepdims=True); v = Q[ok][:, None] - P[j]; e = ((v * N[j]).sum(2) * w).sum(1); r = d[:, 0]; e = np.sign(e) * np.maximum(np.abs(e), np.where(np.abs(e) > 0.6 * r, 0, r)); k = tuple(I[ok].T); D[k] = np.minimum(D[k], np.clip(e, -reach, reach).astype(np.float32))
        s.D = ndimage.gaussian_filter(D, 0.8)
    def at(s, P): return ndimage.map_coordinates(s.D, ((P - s.lo) / s.h).T, order=1, mode='nearest')

def pack(fields):
    """все поля одним куском для numba"""
    off, data, a = [], [], 0
    for f in fields: off.append([a, *f.D.shape]); data.append(f.D.ravel()); a += f.D.size
    return np.concatenate(data), np.array(off, np.int64), np.array([f.lo for f in fields], np.float64), np.array([f.h for f in fields], np.float64)

@nb.njit(fastmath=True, cache=True)
def sample(D, off, lo, h, k, x, y, z):
    """расстояние и наклон поля k в точке"""
    a, nx, ny, nz = off[k]; g = 1.0 / h[k]; u = min(max((x - lo[k, 0]) * g, 0.0), nx - 1.001); v = min(max((y - lo[k, 1]) * g, 0.0), ny - 1.001); w = min(max((z - lo[k, 2]) * g, 0.0), nz - 1.001)
    i, j, m = int(u), int(v), int(w); u -= i; v -= j; w -= m; b = a + (i * ny + j) * nz + m; X, Y = ny * nz, nz
    c000, c001, c010, c011, c100, c101, c110, c111 = D[b], D[b + 1], D[b + Y], D[b + Y + 1], D[b + X], D[b + X + 1], D[b + X + Y], D[b + X + Y + 1]
    c00, c01, c10, c11 = c000 + (c100 - c000) * u, c001 + (c101 - c001) * u, c010 + (c110 - c010) * u, c011 + (c111 - c011) * u; c0, c1 = c00 + (c10 - c00) * v, c01 + (c11 - c01) * v; d = c0 + (c1 - c0) * w
    dx = ((c100 - c000) * (1 - v) + (c110 - c010) * v) * (1 - w) + ((c101 - c001) * (1 - v) + (c111 - c011) * v) * w; dy = (c10 - c00) * (1 - w) + (c11 - c01) * w; dz = c1 - c0; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
    return d, dx / l, dy / l, dz / l

@nb.njit(fastmath=True, cache=True)
def settle(X, w, E, L, A, K, S, B, SK, P, T, PK, fid, th, D, off, lo, h, steps, dt, damp, mu, grav, V):
    """E, L: связи и их длина, A податливость на растяжение, K во сколько раз слабее на сжатие. S, B: точка S[:,0] пришита к четырём точкам S[:,1:5] с весами B. P, T: точки на булавках"""
    n = len(X); Q = X.copy(); i2 = 1.0 / (dt * dt)
    for s in range(steps):
        for i in range(n):
            if w[i] == 0: continue
            for c in range(3): V[i, c] *= damp
            V[i, 1] -= grav * dt
            for c in range(3): Q[i, c] = X[i, c] + V[i, c] * dt
        for q in range(len(P)):
            i = P[q]
            for c in range(3): Q[i, c] += (T[q, c] - Q[i, c]) * PK[q]
        rev = 0
        for r in range(len(E)):
            e = len(E) - 1 - r if rev else r; i, j = E[e, 0], E[e, 1]; wi, wj = w[i], w[j]; ws = wi + wj
            if ws == 0: continue
            dx, dy, dz = Q[i, 0] - Q[j, 0], Q[i, 1] - Q[j, 1], Q[i, 2] - Q[j, 2]; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; C = l - L[e]; a = A[e] * (K[e] if C < 0 else 1.0); m = -C / (ws + a * i2) / l
            Q[i, 0] += wi * m * dx; Q[i, 1] += wi * m * dy; Q[i, 2] += wi * m * dz; Q[j, 0] -= wj * m * dx; Q[j, 1] -= wj * m * dy; Q[j, 2] -= wj * m * dz
        for q in range(len(S)):
            i = S[q, 0]; ws = w[i]
            for k in range(4): ws += w[S[q, 1 + k]] * B[q, k] * B[q, k]
            if ws == 0: continue
            for c in range(3):
                t = Q[i, c]
                for k in range(4): t -= B[q, k] * Q[S[q, 1 + k], c]
                t = -t / ws * SK[q]; Q[i, c] += w[i] * t
                for k in range(4): j = S[q, 1 + k]; Q[j, c] -= w[j] * B[q, k] * t
        for i in range(n):
            if w[i] == 0: continue
            for f in range(fid.shape[1]):
                k = fid[i, f]
                if k < 0: continue
                d, gx, gy, gz = sample(D, off, lo, h, k, Q[i, 0], Q[i, 1], Q[i, 2]); d -= th[i, f]
                if d < 0:
                    Q[i, 0] -= d * gx; Q[i, 1] -= d * gy; Q[i, 2] -= d * gz; dx, dy, dz = Q[i, 0] - X[i, 0], Q[i, 1] - X[i, 1], Q[i, 2] - X[i, 2]; t = dx * gx + dy * gy + dz * gz; dx -= t * gx; dy -= t * gy; dz -= t * gz; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12; r = min(1.0, mu * -d / l); Q[i, 0] -= r * dx; Q[i, 1] -= r * dy; Q[i, 2] -= r * dz
        for i in range(n):
            if w[i] == 0: continue
            for c in range(3): V[i, c] = (Q[i, c] - X[i, c]) / dt; X[i, c] = Q[i, c]
    return X

@nb.njit(cache=True)
def _paint(e, n):
    used = np.zeros(n, np.uint64); c = np.zeros(len(e), np.int64)
    for q in range(len(e)):
        a = used[e[q, 0]] | used[e[q, 1]]; k = 0
        while (a >> np.uint64(k)) & np.uint64(1): k += 1
        c[q] = k; b = np.uint64(1) << np.uint64(k); used[e[q, 0]] |= b; used[e[q, 1]] |= b
    return c
def colour(e, n, r):
    """порядок связей: группами, где связи не задевают друг друга. Тогда ошибка ровная и ткань не покрывается буграми"""
    return np.argsort(_paint(e, n), kind='stable')

class Cloth:
    """собирает куски ткани в одну сетку: решётки, швы, булавки — и отдаёт их на расчёт"""
    def __init__(s): s.X, s.G, s.E, s.L, s.A, s.K, s.S, s.B, s.SK, s.P, s.T, s.PK, s.F, s.H, s.M, s.n = [], {}, [], [], [], [], [], [], [], [], [], [], [], [], [], 0
    def sheet(s, name, P, R=None, wrap=False, on=None, stretch=1e-7, shear=2e-6, bend=6e-6, squash=1.0, flat=0.7, field=(0, -1), thick=0.004, mass=1.0):
        """решётка [ряды, столбцы, 3] в нынешнем положении P, длины нитей берём с выкройки R. on — какие точки есть. bend: чем меньше, тем жёстче; flat: насколько ткань хочет быть плоской"""
        R = P if R is None else R; nr, nc = P.shape[:2]; I = np.arange(nr * nc).reshape(nr, nc) + s.n; on = np.ones((nr, nc), bool) if on is None else on; s.G[name] = I; s.X.append(P.reshape(-1, 3)); s.n += nr * nc; s.M.append((on * mass).ravel()); s.F.append(np.tile(np.array(field), (nr * nc, 1))); s.H.append(np.broadcast_to(np.asarray(thick, float).reshape(-1, 1) if np.ndim(thick) == 0 else np.asarray(thick, float).reshape(nr * nc, -1), (nr * nc, 2)).copy()); at = lambda a, dr, dc: np.roll(a, -dc, 1)[dr:] if wrap else a[dr:, dc:] if dc >= 0 else a[dr:, :dc]
        def link(dr, dc, soft, mid=False):
            if wrap: a, b = np.arange(nr - dr), slice(None); i0 = (slice(0, nr - dr), slice(None)); sh = lambda q: np.roll(q, -dc, 1)[dr:]
            else: i0 = (slice(0, nr - dr), slice(0, nc - dc) if dc >= 0 else slice(-dc, nc)); sh = lambda q: q[dr:, dc:] if dc >= 0 else q[dr:, :dc]
            i, j = I[i0], sh(I); ok = on[i0] & sh(on); l = np.linalg.norm(R[i0] - sh(R), axis=-1)
            if mid:  # связь через точку: на изгиб
                dr2, dc2 = dr // 2, dc // 2
                if wrap: m = np.roll(R, -dc2, 1)[dr2:nr - dr + dr2 if dr else None]; om = np.roll(on, -dc2, 1)[dr2:nr - dr + dr2 if dr else None]
                else: m = R[dr2:nr - dr + dr2, dc2:nc - dc + dc2]; om = on[dr2:nr - dr + dr2, dc2:nc - dc + dc2]
                f = np.linalg.norm(R[i0] - m, axis=-1) + np.linalg.norm(sh(R) - m, axis=-1); l = l * (1 - flat) + f * flat; ok &= om
            A = np.broadcast_to(np.asarray(soft, float), (nr, nc))[i0]; s.E.append(np.stack([i[ok], j[ok]], 1)); s.L.append(l[ok]); s.A.append(A[ok]); s.K.append(np.full(ok.sum(), 1.0 if mid else squash))
        link(0, 1, stretch); link(1, 0, stretch); link(1, 1, shear); link(1, -1, shear); link(0, 2, bend, True); link(2, 0, bend, True); return I
    def net(s, I, R, on=None, stretch=1e-7, shear=2e-6, bend=6e-6, far=None, squash=1.0, flat=1.0, wide=1.0):
        """связи решётки, где номера точек уже есть (швы общие). R — выкройка, wide — во сколько раз нить поперёк короче (резинка), bend — на перегиб через точку, far — через три"""
        nr, nc = I.shape; on = np.ones((nr, nc), bool) if on is None else on; wide = np.broadcast_to(np.asarray(wide, float), (nr, nc))
        def link(dr, dc, soft, mid=False):
            i0 = (slice(0, nr - dr), slice(0, nc - dc) if dc >= 0 else slice(-dc, nc)); j0 = (slice(dr, nr), slice(dc, nc) if dc >= 0 else slice(0, nc + dc)); v = R[i0] - R[j0]; w = (wide[i0] + wide[j0]) / 2; v = v * np.stack([w, np.ones_like(w), np.ones_like(w)], -1); l = np.linalg.norm(v, axis=-1); ok = on[i0] & on[j0] & (I[i0] != I[j0]) & (l > 1e-5); A = np.broadcast_to(np.asarray(soft, float), (nr, nc))[i0]
            s.E.append(np.stack([I[i0][ok], I[j0][ok]], 1)); s.L.append(l[ok]); s.A.append(A[ok]); s.K.append(np.full(ok.sum(), 1.0 if mid else squash))
        link(0, 1, stretch); link(1, 0, stretch); link(1, 1, shear); link(1, -1, shear); link(0, 2, bend, True); link(2, 0, bend, True)
        if far is not None: link(0, 4, far, True); link(4, 0, far, True)
    def over(s, a, m, b, Ra, Rb, soft): s.link(a, b, np.linalg.norm(Ra[:, 0] - Ra[:, 1], axis=1) + np.linalg.norm(Rb[:, 0] - Rb[:, 1], axis=1), soft)
    def sew(s, i, J, B, k=1.0): i = np.asarray(i).ravel(); s.S.append(np.c_[i, np.asarray(J).reshape(len(i), 4)]); s.B.append(np.asarray(B, float).reshape(len(i), 4)); s.SK.append(np.full(len(i), float(k)))
    def pin(s, i, T, k=1.0): i = np.asarray(i).ravel(); s.P.append(i); s.T.append(np.asarray(T, float).reshape(-1, 3)); s.PK.append(np.broadcast_to(np.asarray(k, float), len(i)).copy())
    def link(s, i, j, L, a=1e-7, k=1.0): i, j = np.asarray(i).ravel(), np.asarray(j).ravel(); s.E.append(np.stack([i, j], 1)); s.L.append(np.broadcast_to(np.asarray(L, float), len(i)).copy()); s.A.append(np.full(len(i), a)); s.K.append(np.full(len(i), k))
    def start(s, fields, seed=1):
        c = lambda L, sh, t: np.concatenate(L).astype(t) if L else np.zeros(sh, t); s.x = np.concatenate(s.X).astype(np.float64).copy(); s.w = np.concatenate(s.M).astype(np.float64); s.v = np.zeros_like(s.x); s.e, s.l, s.a, s.k = c(s.E, (0, 2), np.int64), c(s.L, 0, np.float64), c(s.A, 0, np.float64), c(s.K, 0, np.float64); s.s, s.b, s.sk = c(s.S, (0, 5), np.int64), c(s.B, (0, 4), np.float64), c(s.SK, 0, np.float64); s.p, s.t, s.pk = c(s.P, 0, np.int64), c(s.T, (0, 3), np.float64), c(s.PK, 0, np.float64); s.f, s.h = np.concatenate(s.F).astype(np.int64), np.concatenate(s.H).astype(np.float64); s.D = pack(fields)
        r = np.random.default_rng(seed); s.x += r.normal(size=s.x.shape) * 2e-4 * (s.w > 0)[:, None]; o = colour(s.e, len(s.x), r); s.e, s.l, s.a, s.k = s.e[o], s.l[o], s.a[o], s.k[o]; return s
    def go(s, steps, dt=1 / 900, damp=0.995, mu=0.5, grav=9.8): settle(s.x, s.w, s.e, s.l, s.a, s.k, s.s, s.b, s.sk, s.p, s.t, s.pk, s.f, s.h, *s.D, steps, dt, damp, mu, grav, s.v); return s
    def calm(s, steps=240, every=4, **k):
        """среднее за последние шаги: дрожь пропадает, складки остаются"""
        S = np.zeros_like(s.x); n = 0
        for _ in range(steps // every): s.go(every, **k); S += s.x; n += 1
        s.x = S / n; return s
    def get(s, name): return s.x[s.G[name]]
