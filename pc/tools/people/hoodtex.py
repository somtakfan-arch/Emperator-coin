# Ткань худи: у исходной вещи картинка пустая, серая. Печём свою по развёртке: складки с рубашки, резинка на подоле и манжетах, молния, карманы, швы со строчкой.
# Пишет cloth/ и clothn/ для обычной худи и для худи с полосами (полосы на рукавах героя ровным кольцом вокруг руки).
# Зовётся из hoodie.py, отдельно: python hoodtex.py <папка>
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, normals, weld, st
from scipy.spatial import cKDTree
from scipy import ndimage
from PIL import Image
NAME, BAND, SS, OUT = 'elvs_hooded_sweat_jacket1', 'hoodie_band', 3, 1024
rng = np.random.default_rng(7)

def raster(r, n, extra):
    """карта развёртки: в каждой точке картинки место на вещи, нормаль, оси развёртки и всё из extra"""
    p, ix, nr, uv = r['p'], r['ix'], normals(r['p'], r['ix']), r['uv']; D = np.concatenate([p, nr] + [e if e.ndim > 1 else e[:, None] for e in extra], 1); C = D.shape[1]; A = np.zeros((n, n, C + 6), np.float32); on = np.zeros((n, n), bool)
    a, b, c = p[ix[:, 0]], p[ix[:, 1]], p[ix[:, 2]]; ua, ub, uc = uv[ix[:, 0]], uv[ix[:, 1]], uv[ix[:, 2]]; du, dv = ub - ua, uc - ua; det = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]; ok = np.abs(det) > 1e-12; det = np.where(ok, det, 1)
    Pu = ((b - a) * dv[:, 1:2] - (c - a) * du[:, 1:2]) / det[:, None]; Pv = ((c - a) * du[:, 0:1] - (b - a) * dv[:, 0:1]) / det[:, None]
    # оси сглаживаем по точкам, чтобы свет не ломался на гранях
    Tu, Tv = np.zeros_like(p), np.zeros_like(p); w = np.abs(det)[:, None] * ok[:, None]
    for j in range(3): np.add.at(Tu, ix[:, j], Pu * w); np.add.at(Tv, ix[:, j], Pv * w)
    s = np.zeros(len(p)); [np.add.at(s, ix[:, j], w[:, 0]) for j in range(3)]; Tu /= s[:, None] + 1e-20; Tv /= s[:, None] + 1e-20; D = np.concatenate([D, Tu, Tv], 1)
    X = np.stack([uv[:, 0] * n - 0.5, (1 - uv[:, 1]) * n - 0.5], 1)
    for f in ix[ok]:
        q = X[f]; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int), n - 1); d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((q[1, 1] - q[2, 1]) * (gx - q[2, 0]) + (q[2, 0] - q[1, 0]) * (gy - q[2, 1])) / d; v = ((q[2, 1] - q[0, 1]) * (gx - q[2, 0]) + (q[0, 0] - q[2, 0]) * (gy - q[2, 1])) / d; e = 1 - u - v; k = (u >= -1e-3) & (v >= -1e-3) & (e >= -1e-3)
        if k.any(): A[gy[k], gx[k]] = u[k][:, None] * D[f[0]] + v[k][:, None] * D[f[1]] + e[k][:, None] * D[f[2]]; on[gy[k], gx[k]] = True
    return A, on

def spread(a, on):
    """заливаем пустоту ближайшим цветом, чтобы на краях кусков не было каймы"""
    i = ndimage.distance_transform_edt(~on, return_distances=False, return_indices=True); return a[tuple(i)]
def blur(a, on, s):
    w = ndimage.gaussian_filter(on.astype(np.float32), s); g = lambda x: ndimage.gaussian_filter(np.where(on, x, 0).astype(np.float32), s) / np.maximum(w, 1e-4); return g(a) if a.ndim == 2 else np.stack([g(a[..., k]) for k in range(a.shape[2])], 2)
def noise(P, f, seed):
    """мягкий шум в пространстве, шаг f метров"""
    G = np.random.default_rng(seed).random((64, 64, 64)).astype(np.float32); return ndimage.map_coordinates(G, [(P[..., k] / f) % 64 for k in range(3)], order=1, mode='grid-wrap') * 2 - 1
def line(f, w): return np.exp(-(f / w) ** 2)
def dash(s, period=0.0045, duty=0.62): q = (s / period) % 1; return st(0, 0.12, q) * st(duty + 0.12, duty, q)

def bake(d):
    b = Bin(d); I = {n: i for i, n in enumerate(b.N)}; S = b.joints('m'); r = b.get('m_hoodie'); W = b.weights(r); up = S['armL'][1]; n = OUT * SS
    arm = W[:, [I[k + x] for k in ('arm', 'fore', 'hand') for x in 'LR']].sum(1); w_ = weld(r['p']); hood, rimd = np.load(f'{d}/hood.npy').T; r['ix'] = r['ix'][(rimd[r['ix']] < 8).all(1)]  # шнурки, планка и изнанка берут готовую картинку
    A, on = raster(r, n, [arm, hood, rimd]); P, N, aw, hd, rd, Tu, Tv = A[..., :3], A[..., 3:6], A[..., 6], A[..., 7], A[..., 8], A[..., 9:12], A[..., 12:15]; zc = 0.0025
    print('развёртка занята на', round(on.mean() * 100), '%'); mu, mv = np.linalg.norm(Tu, axis=2) + 1e-9, np.linalg.norm(Tv, axis=2) + 1e-9; print('точка картинки', round(float(np.median(mu[on])) / OUT * 1000, 2), 'x', round(float(np.median(mv[on])) / OUT * 1000, 2), 'мм')
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; H = np.zeros((n, n), np.float32); col = np.ones((n, n), np.float32); tint = np.ones((n, n), np.float32); base = np.zeros((n, n), np.float32); rough = np.full((n, n), 0.94, np.float32)  # высота в миллиметрах, множитель цвета, доля краски
    side = np.where(x < 0, 'L', 'R'); isarm = aw > 0.5
    # ── рукав: вдоль руки и вокруг неё ──
    tu, tf, an = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32), np.zeros((n, n), np.float32); ends = {}
    for s in 'LR':
        m = side == s; A0, E, F = S['arm' + s], S['fore' + s], S['hand' + s]; v1, v2 = E - A0, F - E; l1, l2 = np.linalg.norm(v1), np.linalg.norm(v2); a1, a2 = v1 / l1, v2 / l2; q = P[m]
        tu[m] = (q - A0) @ a1; tf[m] = (q - E) @ a2; e1 = np.cross(a2, [0, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(a2, e1); o = q - E; an[m] = np.arctan2(o @ e1, o @ e2)
        vv = (r['p'][:, 0] < 0) == (s == 'L'); w = W[:, I['fore' + s]] + W[:, I['hand' + s]] > 0.6; ends[s] = np.percentile(((r['p'] - E) @ a2)[vv & w], 99.7); print('рукав', s, 'плечо', round(l1, 3), 'предплечье', round(l2, 3), 'край манжеты', round(ends[s], 3))
    # ── складки: с хорошо сидящей рубашки, через ближайшее место на теле ──
    D = b.get('m_denim'); lay = b.M['layers']['cloth'][b.P['m_denim']['layer']]; dn = np.asarray(Image.open(f'{d}/clothn/{lay}.webp').convert('RGBA'), np.float32) / 255; dc = np.asarray(Image.open(f'{d}/cloth/{lay}.webp').convert('L'), np.float32) / 255; dn_ = normals(D['p'], D['ix']); ix = D['ix']
    a, bb, c = (D['p'][ix[:, k]] for k in range(3)); ua, ub, uc = (D['uv'][ix[:, k]] for k in range(3)); du, dv = ub - ua, uc - ua; det = du[:, 0] * dv[:, 1] - du[:, 1] * dv[:, 0]; ok = np.abs(det) > 1e-12; dt = np.where(ok, det, 1)[:, None]; Pu, Pv = ((bb - a) * dv[:, 1:2] - (c - a) * du[:, 1:2]) / dt, ((c - a) * du[:, 0:1] - (bb - a) * dv[:, 0:1]) / dt
    ar = np.linalg.norm(np.cross(bb - a, c - a), axis=1) / 2; k = np.repeat(np.arange(len(ix)), np.maximum(3, (ar / 0.0022 ** 2).astype(int))); w = rng.random((len(k), 3)) ** 1; w = -np.log(w + 1e-9); w /= w.sum(1, keepdims=True); mix = lambda q: (q[ix[k]] * w[..., None]).sum(1); pp, uu, nn = mix(D['p']), mix(D['uv']), mix(dn_); nn /= np.linalg.norm(nn, axis=1, keepdims=True); sx, sy = np.clip((uu[:, 0] * 1024).astype(int), 0, 1023), np.clip(((1 - uu[:, 1]) * 1024).astype(int), 0, 1023)
    t = dn[sy, sx]; T1 = Pu[k] - nn * (Pu[k] * nn).sum(1, keepdims=True); T1 /= np.linalg.norm(T1, axis=1, keepdims=True) + 1e-9; B1 = Pv[k] - nn * (Pv[k] * nn).sum(1, keepdims=True); B1 /= np.linalg.norm(B1, axis=1, keepdims=True) + 1e-9; dvec = T1 * (t[:, 0:1] * 2 - 1) + B1 * (t[:, 1:2] * 2 - 1); print('точек рубашки', len(pp))
    lo = 2; o2 = on[::lo, ::lo]; q = P[::lo, ::lo][o2]; dist, i = cKDTree(pp).query(q, k=4, workers=4); ww = 1 / (dist + 0.002); ww /= ww.sum(1, keepdims=True); F = np.zeros((*o2.shape, 5), np.float32); F[o2, :3] = (dvec[i] * ww[..., None]).sum(1); F[o2, 3] = (t[i, 3] * ww).sum(1); F[o2, 4] = (dc[sy[i], sx[i]] * ww).sum(1); hold = np.zeros(o2.shape, np.float32); hold[o2] = st(0.045, 0.02, dist[:, 0]); mm = float(np.median(mu[on])) / n * lo * 1000  # миллиметров в точке
    soft = blur(F, o2, 5.0 / mm); wide = blur(F, o2, 45.0 / mm); f3 = (soft[..., :3] - wide[..., :3]) * hold[..., None]; fa = np.clip((soft[..., 3] - wide[..., 3]) + 1, 0.6, 1.15); fc = np.clip((soft[..., 4] / (wide[..., 4] + 1e-3)), 0.75, 1.25); up2 = lambda q: ndimage.zoom(q, (lo, lo) + (1,) * (q.ndim - 2), order=1)[:n, :n]; f3, fa, fc = up2(f3), up2(fa), up2(fc)
    q = st(0.001, 0.016, ndimage.distance_transform_edt(on) * float(np.median(mu[on])) / n); f3 = f3 * q[..., None]; fa, fc = 1 + (fa - 1) * q, 1 + (fc - 1) * q  # к краю детали рисунок гаснет, на соседней он другой
    calm = 1 - 0.75 * st(0.03, 0.012, np.abs(x)) * (z < 0) * (1 - isarm)  # планка с пуговицами на молнию не нужна
    print('сила складок', round(float(np.abs(f3[on]).mean()), 3))
    m_ = np.linalg.norm(f3, axis=2); f3 = f3 / np.sqrt(1 + (m_ / 0.16) ** 2)[..., None]; fa = np.where(fa < 1, 1 - 0.14 * np.tanh((1 - fa) / 0.14), fa)
    n3 = lambda f, k: noise(P, f, k)
    # ── кромки: подол и манжеты по открытым краям ──
    vp = r['p']
    def far(ang, val, q, K=60):
        """самая дальняя точка по кругу, сглажено"""
        g = np.full(K, -9.0); np.maximum.at(g, ((ang / (2 * np.pi) + 0.5) * K).astype(int) % K, val); bad = g < -8; g[bad] = np.interp(np.nonzero(bad)[0], np.nonzero(~bad)[0], g[~bad]); g = ndimage.gaussian_filter1d(g, 1.2, mode='wrap'); return ndimage.map_coordinates(np.concatenate([g] * 3), [(q / (2 * np.pi) + 0.5) * K - 0.5 + K], order=1)
    m = (arm < 0.3) & (vp[:, 1] < 1.06); th = np.arctan2(x, z + 0.03); hem = y + far(np.arctan2(vp[m, 0], vp[m, 2] + 0.03), -vp[m, 1], th.reshape(-1)).reshape(n, n); cuff = np.full((n, n), 9.0, np.float32)
    for s in 'LR':
        E, a2 = S['fore' + s], S['hand' + s] - S['fore' + s]; a2 = a2 / np.linalg.norm(a2); e1 = np.cross(a2, [0, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(a2, e1); m = W[:, I['fore' + s]] + W[:, I['hand' + s]] > 0.6; o = vp[m] - E; k = isarm & (side == s); cuff[k] = far(np.arctan2(o @ e1, o @ e2), o @ a2, an[k]) - tf[k]
    body = 1 - isarm.astype(np.float32); HEM, CUFF = 0.062, 0.066
    # у кромок складки рубашки не к месту (там её подол): гасим, над резинкой своя мягкая сборка
    q = body * st(HEM + 0.02, HEM + 0.12, hem) + (1 - body) * st(CUFF - 0.01, CUFF + 0.05, cuff); f3 = f3 * q[..., None]; fa, fc = 1 + (fa - 1) * q, 1 + (fc - 1) * q
    g_ = np.random.default_rng(11).normal(size=96); g_ = ndimage.zoom(np.concatenate([g_] * 3), 8, order=3, mode='wrap'); wave = lambda u: ndimage.map_coordinates(g_, [(u % 1 + 1) * len(g_) / 3], order=1); H += body * (1.5 * wave(th / (2 * np.pi)) + 0.6 * wave(th / np.pi)) * st(HEM + 0.085, HEM + 0.004, hem) * st(HEM - 0.004, HEM + 0.003, hem) + (1 - body) * 1.1 * wave(an / (4 * np.pi)) * st(CUFF + 0.07, CUFF + 0.004, cuff) * st(CUFF - 0.004, CUFF + 0.003, cuff)
    # резинка: рубчик вдоль, сверху шов со строчкой
    ih, ic = body * st(HEM + 0.002, HEM - 0.002, hem), (1 - body) * st(CUFF + 0.002, CUFF - 0.002, cuff); rib = lambda q: 0.5 + 0.5 * np.cos(2 * np.pi * q); hr, cr = rib(th * 26.0), rib(an * 5.0); hr = rib(th / (2 * np.pi) * 158); cr = rib(an / (2 * np.pi) * 34); ribs = hr * ih + cr * ic; ink = ih + ic
    H += 1.0 * ribs * ink; col *= 1 - 0.17 * (1 - ribs) * ink; ao = np.ones((n, n), np.float32); ao *= 1 - 0.22 * (1 - ribs) * ink
    def seam(f, m, w=0.0011, deep=1.1, st1=0.0042, along=None):
        """шов: канавка, рядом строчка"""
        nonlocal H, col, ao
        g = line(f, w) * m; H -= deep * g; col *= 1 - 0.28 * g; ao *= 1 - 0.45 * g; H += 0.5 * line(f, 0.004) * m
        if st1: s1 = line(f - st1, 0.0007) * m * (dash(along) if along is not None else 1); H += 0.35 * s1; col *= 1 + 0.10 * s1; s2 = line(f - st1, 0.0018) * m; H -= 0.35 * s2; ao *= 1 - 0.12 * s2
    seam(hem - HEM, body, along=th * 0.19); seam(cuff - CUFF, 1 - body, along=an * 0.04)
    # ── пройма, бока, плечо ──
    J = S['armL']; f = (np.abs(x) - abs(J[0]) - 0.022) * 0.95 - (y - J[1]) * 0.30; own = 1 - hd; seam(-f, own * st(-0.115, -0.10, y - up), along=np.arctan2(y - up, z) * 0.075); seam(z + 0.028, body * own * st(0.5, 0.75, np.abs(N[..., 0])) * (hem > HEM) * st(-0.10, -0.12, y - up), st1=0, deep=0.8)
    seam(z + 0.018, own * st(0.35, 0.6, N[..., 1]) * (f < 0) * (y > up - 0.05), along=x)
    # ── капюшон: средняя полоса пришита двумя швами ──
    seam(np.abs(x) - 0.047, hd * st(0.035, 0.05, z), along=y + z)
    # ── молния и планка ──
    F0 = (N[..., 2] < 0) * body * own * (z < -0.03); zx = np.abs(x - zc); zm = F0 * st(0.0046, 0.0036, zx); lap = F0 * st(0.0165, 0.0145, zx); H += 0.9 * lap * (1 - zm) - 0.3 * zm; ao *= 1 - 0.35 * F0 * line(zx - 0.0056, 0.0016); s1 = line(zx - 0.0125, 0.0007) * F0 * dash(y); H += 0.35 * s1; col *= 1 + 0.10 * s1; H -= 0.3 * line(zx - 0.0125, 0.0018) * F0
    tooth = ((y / 0.0042 + (x > zc) * 0.5) % 1 < 0.55) * 1.0; tooth = ndimage.gaussian_filter(tooth.astype(np.float32), 0.8); H += 0.9 * tooth * zm; base = np.where(zm > 0, 0.10 + 0.34 * tooth, 0); tint *= 1 - zm; rough = rough * (1 - zm) + 0.38 * zm
    e0 = (z < -0.045) * (y > 1.325) * st(up + 0.066, up + 0.058, y); em = e0 * st(0.0052, 0.0042, rd); H -= 0.3 * em; tooth = ((y / 0.0042 + (x > zc) * 0.5) % 1 < 0.55) * 1.0; tooth = ndimage.gaussian_filter(tooth.astype(np.float32), 0.8); H += 0.9 * tooth * em; base = np.where(em > 0.5, 0.10 + 0.34 * tooth, base); tint *= 1 - em; rough = rough * (1 - em) + 0.38 * em
    e1 = (rd < 0.05) * (y > 1.325) * (1 - em); ao *= 1 - 0.35 * e0 * line(rd - 0.0062, 0.0016); s1 = line(rd - 0.0145, 0.0007) * e1 * dash(y + z); H += 0.35 * s1 - 0.35 * line(rd - 0.0145, 0.0018) * e1; col *= 1 + 0.10 * s1
    for s in (-1, 1): c = np.array([s * 0.056, up - 0.0125]); q = np.hypot(x - c[0], y - c[1]); f = (z < -0.05) * (N[..., 2] < -0.2); g = f * st(0.0050, 0.0042, q); H += 1.0 * f * line(q - 0.0036, 0.0011); tint *= 1 - g; base = np.where(g > 0.5, np.where(q < 0.0022, 0.04, 0.58), base); rough = rough * (1 - g) + 0.3 * g; ao *= 1 - 0.3 * f * line(q - 0.0056, 0.0013)
    # ── карманы-кенгуру по бокам молнии ──
    arc = np.arcsin(np.clip(np.abs(x) / 0.19, 0, 0.999)) * 0.19; yy = hem - HEM; q = np.stack([arc, yy], 2); poly = [(0.0185, -0.01), (0.158, -0.01), (0.158, 0.042), (0.098, 0.158), (0.0185, 0.158)]; sd = np.full((n, n), 9.0, np.float32); ins = np.zeros((n, n), bool); near = (F0 > 0) & (arc < 0.2) & (yy < 0.2) & (yy > -0.03); Q = q[near]; dd, inn = np.full(len(Q), 9.0), np.zeros(len(Q), bool); slit = None
    for k in range(5):
        A0, B0 = np.array(poly[k]), np.array(poly[(k + 1) % 5]); v = B0 - A0; tt = np.clip(((Q - A0) @ v) / (v @ v), 0, 1); dk = np.linalg.norm(Q - A0 - tt[:, None] * v, axis=1); dd = np.minimum(dd, dk); c0 = (A0[1] > Q[:, 1]) != (B0[1] > Q[:, 1]); inn ^= c0 & (Q[:, 0] < v[0] * (Q[:, 1] - A0[1]) / (v[1] + 1e-12) + A0[0])
        if k == 2: slit = dk
    sd[near] = np.where(inn, -dd, dd); sl = np.full((n, n), 9.0, np.float32); sl[near] = slit; pk = st(0.0009, -0.0012, sd) * F0 * (yy > 0); H += 1.5 * pk; open_ = line(sl, 0.0028) * st(-0.001, 0.0012, sd) * F0; ao *= 1 - 0.75 * open_; col *= 1 - 0.55 * open_; H -= 1.2 * open_
    for o_, w_1 in ((0.0045, 1.0),): s1 = line(sd + o_, 0.0007) * F0 * (yy > 0.002) * dash(q[..., 0] + q[..., 1]); H += 0.35 * s1; col *= 1 + 0.10 * s1; H -= 0.35 * line(sd + o_, 0.0018) * F0 * (yy > 0.002)
    s1 = line(sl - 0.017, 0.0007) * (sd < 0) * F0 * dash(q[..., 1]); H += 0.35 * s1; col *= 1 + 0.10 * s1; H -= 0.35 * line(sl - 0.017, 0.0018) * (sd < 0) * F0
    # ── ворс и меланж ──
    fz = n3(0.0019, 1) * 0.6 + n3(0.0045, 2); H += 0.16 * fz * (1 - ink) * (1 - zm); col *= 1 + (0.055 * n3(0.0016, 3) + 0.03 * n3(0.006, 4) + 0.025 * n3(0.05, 5)); calm = calm * (1 - 0.6 * ink); col *= 1 + (fc - 1) * 0.55 * calm; ao *= 1 + (fa - 1) * 0.9 * calm; ao = np.clip(ao, 0.12, 1)
    # ── высота в наклон ──
    H = spread(H, on); px, py = spread(mu, on) / n * 1000, spread(mv, on) / n * 1000; nx, ny = -np.gradient(H, axis=1) / px, np.gradient(H, axis=0) / py; T1 = Tu - N * (Tu * N).sum(2, keepdims=True); T1 /= np.linalg.norm(T1, axis=2, keepdims=True) + 1e-9; B1 = Tv - N * (Tv * N).sum(2, keepdims=True); B1 /= np.linalg.norm(B1, axis=2, keepdims=True) + 1e-9; nx += (f3 * T1).sum(2) * calm * 1.05; ny += (f3 * B1).sum(2) * calm * 1.05
    l = np.hypot(nx, ny); g = np.minimum(1, 0.85 / (l + 1e-6)); nx, ny = nx * g, ny * g; down = lambda q: q.reshape(OUT, SS, OUT, SS, -1).mean((1, 3)); pad = lambda q: spread(q, on)
    NM = down(np.stack([pad(nx) * 0.5 + 0.5, pad(ny) * 0.5 + 0.5, pad(rough), pad(ao)], 2)); g0 = 0.445 * col; rgb = np.where(tint > 0.5, g0, base); C1 = np.stack([pad(rgb)] * 3 + [pad(tint)], 2)
    save = lambda a, f, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=5, exact=True)
    # полоса внизу: оплётка шнурков и металл
    g2 = n - 30 * SS; yy_, xx_ = np.mgrid[0:30 * SS, 0:n] / SS; br = 0.5 + 0.5 * np.sin((xx_ + yy_ * 1.6) * 2.1) * np.sin((xx_ - yy_ * 1.6) * 2.1); C1[g2:, :, :3] = (0.80 * (0.86 + 0.14 * br))[..., None] * np.array([1, 0.985, 0.96]); C1[g2:, 160 * SS:, :3] = np.array([0.60, 0.60, 0.61]); C1[g2:, :, 3] = 0; k = g2 // SS; NM[k:, :, :2] = 0.5; NM[k:, :, 2] = 0.85; NM[k:, 160:, 2] = 0.32; NM[k:, :, 3] = 1
    C2 = C1.copy()  # полосы: ровный срез поперёк плеча, выше локтя
    for a0, a1, c in ((0.078, 0.172, (0.36, 0.37, 0.4)), (0.184, 0.192, (0.72, 0.72, 0.71)), (0.202, 0.210, (0.72, 0.72, 0.71))): e = 0.0005; k = (np.clip(np.minimum(tu - a0, a1 - tu) / e + 0.5, 0, 1) * isarm)[..., None]; k = pad(k); C2[..., :3] = C2[..., :3] * (1 - k) + np.array(c) * k * pad(col)[..., None]; C2[..., 3:] *= 1 - k
    for nm, c in ((NAME, C1), (BAND, C2)): save(down(c), f'{d}/cloth/{nm}.webp', 90); save(NM, f'{d}/clothn/{nm}.webp', 92)
    for nm in (NAME, BAND): print(nm, os.path.getsize(f'{d}/cloth/{nm}.webp') // 1024, 'КБ,', os.path.getsize(f'{d}/clothn/{nm}.webp') // 1024, 'КБ')
if __name__ == '__main__': bake(sys.argv[1])
