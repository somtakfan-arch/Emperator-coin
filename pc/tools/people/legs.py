"""Спортивные штаны и обувь вблизи: python legs.py ПАПКА_people

Штаны: раньше это были джинсы, перекрашенные в чёрный, с колючими складками у щиколотки, поэтому лампасы шли зигзагом. Теперь складки мягкие,
сетка гуще, ткань своя (ровный трикотаж, лампасы по прямой, стрелка спереди, карманы на молнии, подгиб внизу).
Ботинки и туфли: тень на них считалась вместе с ногой внутри, отсюда чёрные пятна. Считаем заново, стопа и пальцы гнутся где надо.
Меняет people.bin, people.json и картинки, запускать один раз после skirt.py."""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, weld, normals, st
from hoodie import compact
from skirt import finer
from lodfix import simpler, off
from hoodtex import raster, spread, blur, noise, line, dash
from scipy import ndimage
from scipy.spatial import cKDTree
from PIL import Image
import meshops
OUT, SS = 1024, 2
SHOES = ('m_oxford', 'f_flat')  # кроссовки и ботинки свои, их делает sneakers.py

def lap(p, ix, it, k=0.5, pin=None, keep=False):
    """сглаживание по соседям. Край вещи едет только вдоль края. keep: через шаг раздуваем обратно, чтобы штанина не худела"""
    w = weld(p); n = w.max() + 1; V = np.zeros((n, 3)); V[w] = p; e, c = np.unique(np.sort(np.concatenate([w[ix[:, [0, 1]]], w[ix[:, [1, 2]]], w[ix[:, [2, 0]]]]), 1), axis=0, return_counts=True); s = e[:, 0] != e[:, 1]; e, c = e[s], c[s]
    rim = np.zeros(n, bool); rim[e[c == 1]] = True; d = np.r_[np.c_[e, c], np.c_[e[:, ::-1], c]]; d = d[~rim[d[:, 0]] | (d[:, 2] == 1)]; g = np.bincount(d[:, 0], minlength=n)[:, None] + 1e-9; m = np.ones((n, 1)) * k
    if pin is not None: q = np.zeros(n); q[w] = pin; m = m * (1 - q[:, None])
    for j in range(it * (2 if keep else 1)): S = np.zeros_like(V); np.add.at(S, d[:, 0], V[d[:, 1]]); V += (S / g - V) * m * (-1.06 if keep and j % 2 else 1)
    return V[w], rim[w]

def track(b, d):
    I = {n: i for i, n in enumerate(b.N)}; S = b.joints('m'); g = b.get('m_track', 0); p, ix = g['p'], g['ix']; y = p[:, 1]
    up = st(0.93, 0.99, y); soft, rim = lap(p, ix, 45, 0.5, up, True); mid, _ = lap(p, ix, 3, 0.5, up)
    k = (0.42 + 0.58 * st(0.34, 0.62, y))[:, None]; q = soft + (mid - soft) * k; print('сгладил складки, мм: в среднем', round(float(np.linalg.norm(q - p, axis=1).mean() * 1000), 1), 'край', round(float(y[rim & (y < 0.3)].min()), 3), round(float(y[rim & (y < 0.3)].max()), 3))
    # внизу штанина снаружи носка и ноги
    solid = np.concatenate([b.get(x, 0)['p'][(b.get(x, 0)['p'][:, 1] > 0.02)] for x in ('m_legs', 'm_tennis', 'm_run', 'm_oxford')]); solid = solid[solid[:, 1] < 0.36]
    for s, x in ((-1, 'L'), (1, 'R')):
        A, B = S['shin' + x], S['foot' + x]; ax = lambda v: A + (B - A) * ((v[:, 1:2] - A[1]) / (B[1] - A[1])); m = (np.sign(q[:, 0]) == s) & (q[:, 1] < 0.34); o = solid[np.sign(solid[:, 0]) == s]; a = lambda v: np.arctan2(v[:, 0] - ax(v)[:, 0], v[:, 2] - ax(v)[:, 2]); r = lambda v: np.hypot(v[:, 0] - ax(v)[:, 0], v[:, 2] - ax(v)[:, 2])
        keep = r(o) < 0.095; o = o[keep]; T = cKDTree(np.c_[np.cos(a(o)) * 0.06, np.sin(a(o)) * 0.06, o[:, 1]]); v = q[m]; dist, i = T.query(np.c_[np.cos(a(v)) * 0.06, np.sin(a(v)) * 0.06, v[:, 1]], k=6); lim = np.where(dist < 0.03, r(o)[i], 0).max(1) + 0.007; f = np.maximum(1, lim / (r(v) + 1e-6)); c = ax(v); v2 = v.copy(); v2[:, [0, 2]] = c[:, [0, 2]] + (v[:, [0, 2]] - c[:, [0, 2]]) * f[:, None]; q[m] = v2; print('  раздвинул', x, int((f > 1.001).sum()), 'точек')
    q2, _ = lap(q, ix, 2, 0.4, up); r = dict(g, p=q2, nr=np.c_[np.round(normals(q2, ix) * 127), g['nr'][:, 3]]); W = b.weights(g); w0 = np.r_[W]
    # гуще: веса новых точек с рёбер
    f = finer(r); e = np.sort(np.concatenate([ix[:, [0, 1]], ix[:, [1, 2]], ix[:, [2, 0]]]), 1); u = np.unique(e, axis=0); W = np.r_[w0, (w0[u[:, 0]] + w0[u[:, 1]]) / 2]; i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); f['si'], f['sw'] = i, w
    sf, _ = lap(p, ix, 45, 0.5, up, True); SF = np.r_[sf, (sf[u[:, 0]] + sf[u[:, 1]]) / 2]; f['p'], _ = lap(f['p'], f['ix'], 2, 0.4, np.r_[up, (up[u[:, 0]] + up[u[:, 1]]) / 2]); occ = f; N = normals(f['p'], f['ix']); f['nr'] = np.c_[np.round(N * 127), np.clip(np.round((0.62 + 0.38 * meshops.ao(f['p'], N, [(f['p'], f['ix'])], 0.12, 40)) * 127), 0, 127)]
    out = [f]
    for tris in (1500, 520):
        r = simpler(f, tris); i = cKDTree(f['p']).query(r['p'])[1]; r['nr'][:, 3] = f['nr'][i, 3]; print('  упрощённая', len(r['ix']), 'расходится на', round(max(off(f, r), off(r, f)) * 1000, 1), 'мм'); out.append(r)
    cloth(b, d, f, SF, S); return out

def cloth(b, d, r, SF, S):
    n = OUT * SS; L = b.M['layers']['cloth']; m = b.P['m_track']; base, band = L[m['layer']], L[m['alt']]; A, on = raster(r, n, [SF]); P, N, Q, Tu, Tv = A[..., :3], A[..., 3:6], A[..., 6:9], A[..., 9:12], A[..., 12:15]; up = lambda a: np.asarray(Image.fromarray(a).resize((n, n), Image.BICUBIC), np.float32) / 255
    old = np.asarray(Image.open(f'{d}/clothn/{base}.webp').convert('RGBA')); nx = up(old[..., 0]) * 2 - 1; ny = up(old[..., 1]) * 2 - 1; mm = lambda q: q * SS  # точка картинки около миллиметра
    s = np.sign(P[..., 0]); y = Q[..., 1]; H, K, F = S['legL'], S['shinL'], S['footL']; mu, mv = np.linalg.norm(Tu, axis=2) + 1e-9, np.linalg.norm(Tv, axis=2) + 1e-9
    # середина штанины на каждой высоте, по сглаженной форме
    yy = np.linspace(0.03, 1.05, 60); V = SF; cz, cx = [], []
    for v in yy: k = (np.abs(V[:, 1] - v) < 0.03) & (V[:, 0] < -0.02); q = V[k] if k.sum() > 6 else V[(V[:, 0] < -0.02)]; cz.append((q[:, 2].min() + q[:, 2].max()) / 2); cx.append((q[:, 0].min() + q[:, 0].max()) / 2)
    cz, cx = ndimage.gaussian_filter1d(cz, 5), ndimage.gaussian_filter1d(cx, 5); zc = np.interp(y, yy, cz); xc = np.interp(y, yy, cx); z = Q[..., 2] - zc; out = N[..., 0] * s; side = st(0.25, 0.45, out)
    # складки прежние, но мягче, без швов и карманов
    n0 = blur(np.stack([nx, ny], 2), on, mm(3.2)); wide = blur(n0, on, mm(60)); keep = 0.62 * (0.35 + 0.65 * st(0.86, 0.72, y)); n0 = (n0 - wide) * keep[..., None]; ln = np.linalg.norm(n0, axis=2, keepdims=True); n0 = n0 / np.sqrt(1 + (ln / 0.30) ** 2)
    h = np.zeros((n, n), np.float32); col = np.ones((n, n), np.float32); ao = np.ones((n, n), np.float32); rough = np.full((n, n), 0.80, np.float32)
    def seam(f, k, deep=0.8, w=0.0011, st1=0.0, along=None):
        nonlocal h, col, ao
        g = line(f, w) * k; h -= deep * g; col *= 1 - 0.22 * g; ao *= 1 - 0.4 * g
        if st1: q = line(f - st1, 0.0007) * k * dash(along); h += 0.35 * q; col *= 1 + 0.10 * q; h -= 0.3 * line(f - st1, 0.0018) * k
    # стрелка спереди: тонкий застроченный кант
    fx = np.abs(P[..., 0]) + xc; front = st(-0.35, -0.6, N[..., 2]); h += 0.7 * line(fx, 0.0011) * front * st(0.93, 0.90, y); ao *= 1 - 0.18 * line(np.abs(fx) - 0.0026, 0.0012) * front * st(0.93, 0.90, y)
    seam(P[..., 0], st(0.80, 0.84, y))                                                        # средний шов
    # низ: подгиб со строчкой
    v = r['p']; k = (v[:, 1] < 0.30); hem = np.full((n, n), 9.0, np.float32)
    for sx in (-1, 1):
        q = v[k & (np.sign(v[:, 0]) == sx)]; c = q.mean(0); an = np.arctan2(q[:, 0] - c[0], q[:, 2] - c[2]); G = np.full(48, 9.0); np.minimum.at(G, ((an / (2 * np.pi) + 0.5) * 48).astype(int) % 48, q[:, 1]); G = ndimage.gaussian_filter1d(np.where(G > 8, np.median(G[G < 8]), G), 2.6, mode='wrap'); t = np.arctan2(P[..., 0] - c[0], P[..., 2] - c[2]); e = P[..., 1] - ndimage.map_coordinates(np.concatenate([G] * 3), [(t.reshape(-1) / (2 * np.pi) + 0.5) * 48 - 0.5 + 48], order=1).reshape(n, n); hem = np.where((s == sx) & (P[..., 1] < 0.32), e, hem)
    seam(hem - 0.021, np.ones((n, n)), 0.45, 0.0010, 0.0016, z * 1.0); h += 0.5 * st(0.022, 0.020, hem)
    # карманы на молнии: косой разрез перед лампасом
    a0, a1 = np.array([-0.020, 0.965]), np.array([-0.052, 0.815]); dv = a1 - a0; T = np.clip(((z - a0[0]) * dv[0] + (y - a0[1]) * dv[1]) / (dv @ dv), 0, 1); q = np.hypot(z - a0[0] - T * dv[0], y - a0[1] - T * dv[1]); k = st(0.0, 0.2, out); zm = st(0.0030, 0.0022, q) * k; lip = st(0.0085, 0.0070, q) * k; tooth = ndimage.gaussian_filter((((y / 0.0036) % 1) < 0.55).astype(np.float32), 0.7); h += 0.7 * lip * (1 - zm) - 0.6 * zm + 0.5 * tooth * zm; ao *= 1 - 0.35 * line(q - 0.0036, 0.0013) * k; col *= 1 - 0.30 * zm; rough = rough * (1 - zm) + 0.42 * zm
    # ткань: мелкий рубчик вдоль ноги, еле видный
    f = noise(P, 0.0021, 1) * 0.6 + noise(P, 0.006, 2) * 0.4; h += 0.05 * f; col *= 1 + 0.030 * noise(P, 0.0016, 3) + 0.02 * noise(P, 0.05, 5)
    # лампасы: две ровные полосы по внешней стороне, от пояса до низа
    band_ = np.zeros((n, n), np.float32); e = 0.0006
    for c in (-0.0125, 0.0125): band_ = np.maximum(band_, np.clip((0.0066 - np.abs(z - c)) / e + 0.5, 0, 1) * side * st(1.03, 1.02, y))
    H1 = h + 0.45 * band_
    def pack(H, C, k):
        H = spread(H, on); px, py = spread(mu, on) / n * 1000, spread(mv, on) / n * 1000; gx, gy = -np.gradient(H, axis=1) / px + n0[..., 0], np.gradient(H, axis=0) / py + n0[..., 1]; l = np.hypot(gx, gy); g = np.minimum(1, 0.8 / (l + 1e-6)); down = lambda q: q.reshape(OUT, SS, OUT, SS, -1).mean((1, 3)); pad = lambda q: spread(q, on)
        NM = down(np.stack([pad(gx * g) * 0.5 + 0.5, pad(gy * g) * 0.5 + 0.5, pad(rough + 0.10 * k), pad(np.clip(ao, 0.15, 1))], 2)); rgb = 0.445 * C; w = np.array([0.86, 0.86, 0.84]); a = pad(k)[..., None]; C3 = pad(np.stack([rgb] * 3, 2)) * (1 - a) + w * pad(C)[..., None] * a; return down(np.concatenate([C3, 1 - a], 2)), NM
    save = lambda a, f, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=5, exact=True)
    # чистая ткань идёт в свой слой штанов, полосатая в запасной. Имена слоёв прежние
    for nm, C, NM in ((base, *pack(h, col, np.zeros((n, n), np.float32))), (band, *pack(H1, col, band_))): save(C, f'{d}/cloth/{nm}.webp', 90); save(NM, f'{d}/clothn/{nm}.webp', 92); print(nm, os.path.getsize(f'{d}/cloth/{nm}.webp') // 1024, 'КБ,', os.path.getsize(f'{d}/clothn/{nm}.webp') // 1024, 'КБ')

def shoes(b, d):
    I = {n: i for i, n in enumerate(b.N)}
    for pid in SHOES:
        S = b.joints(pid[0]); g0 = b.get(pid, 0); p0 = g0['p'].copy(); n0 = normals(p0, g0['ix'])
        for lod in range(3):
            g = b.get(pid, lod); p = g['p']
            y, z = p[:, 1], p[:, 2]; W = np.zeros((g['n'], len(b.N)))
            for x, s in (('L', -1), ('R', 1)):
                m = np.sign(p[:, 0]) == s; J = S['toe' + x]; F = S['foot' + x]; shin = st(F[1] + 0.012, F[1] + 0.052, y); toe = st(J[2] + 0.016, J[2] - 0.030, z) * (1 - shin); W[m, I['shin' + x]] = shin[m]; W[m, I['toe' + x]] = toe[m]; W[m, I['foot' + x]] = (1 - shin - toe)[m]
            i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); g['si'], g['sw'] = i, w
            N = normals(p, g['ix'])
            if lod == 0: a = np.clip(meshops.ao(p, N, [(p, g['ix'])], 0.05, 48), 0, 1); a = 0.42 + 0.58 * a; ref = (cKDTree(np.c_[p, N * 0.02]), a)
            else: _, i = ref[0].query(np.c_[p, N * 0.02], k=3); a = ref[1][i].mean(1)
            g['nr'] = np.c_[np.round(N * 127), np.clip(np.round(a * 127), 0, 127)]; b.put(g)
        print(pid, 'тени и сгибы пересчитаны')

def main(d):
    b = Bin(d); assert not b.M.get('legs'), 'уже сделано'; new = {'m_track': track(b, d)}; shoes(b, d); compact(b, new); b.M['legs'] = 1
    # где кончается штанина: носок выше этого места не рисуем
    for k, m in b.P.items():
        if m['slot'] == 'legs' and not k.endswith(('skirt', 'shorts')):
            v = b.get(k, 0)['p']; v = v[(v[:, 0] < 0) & (v[:, 1] < 0.30)]; c = v[v[:, 1] < 0.16].mean(0); a = ((np.arctan2(v[:, 0] - c[0], v[:, 2] - c[2]) / (2 * np.pi) + 0.5) * 16).astype(int) % 16; m['hem'] = round(float(np.percentile([v[a == j, 1].min() for j in range(16) if (a == j).any()], 85)), 3); print(k, 'низ штанины', m['hem'])
    open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('штаны', [l[1:3] for l in b.P['m_track']['lods']], 'файл', len(b.B))
if __name__ == '__main__': main(sys.argv[1])
