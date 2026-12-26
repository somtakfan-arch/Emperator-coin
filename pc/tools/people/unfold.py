# Подкладка, что торчит сквозь ткань тёмным пятном: лежит в паре миллиметров под верхом, и на складке крупный треугольник её протыкает.
# Смотрим на вещь с 48 сторон. Если снаружи видна изнанка, а сразу за ней лицевая сторона, это такое место: схлопываем эти треугольники,
# только внутри заданной коробки. Без коробки ничего не правим, а только показываем: у ворота и под мышками изнанка бывает видна законно.
# unfold.py папка [вещи…] [--box=x0,x1,y0,y1,z0,z1]
import json, sys, numpy as np, numba as nb
OUT = sys.argv[1]; WHO = [a for a in sys.argv[2:] if not a.startswith('-')]; BOX = next((list(map(float, a[6:].split(','))) for a in sys.argv if a.startswith('--box=')), None)
@nb.njit(cache=True)
def cast(X, Y, Z, I, n, s):
    D = np.full((n, n), -1e9); E = np.full((n, n), -1e9); W = np.full((n, n), -1); F = np.zeros((n, n)); G = np.zeros((n, n))
    for t in range(len(I)):
        a, b, c = I[t]; x0, x1 = min(X[a], X[b], X[c]), max(X[a], X[b], X[c]); y0, y1 = min(Y[a], Y[b], Y[c]), max(Y[a], Y[b], Y[c]); d = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a])
        if abs(d) < 1e-14: continue
        for i in range(max(0, int(np.ceil(x0 / s))), min(n, int(x1 / s) + 1)):
            for j in range(max(0, int(np.ceil(y0 / s))), min(n, int(y1 / s) + 1)):
                u = ((i * s - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (j * s - Y[a])) / d; v = ((X[b] - X[a]) * (j * s - Y[a]) - (i * s - X[a]) * (Y[b] - Y[a])) / d
                if u < 0 or v < 0 or u + v > 1: continue
                z = Z[a] + u * (Z[b] - Z[a]) + v * (Z[c] - Z[a])
                if z > D[i, j]: E[i, j] = D[i, j]; G[i, j] = F[i, j]; D[i, j] = z; W[i, j] = t; F[i, j] = d
                elif z > E[i, j]: E[i, j] = z; G[i, j] = d
    return W, F, G, D - E
def seen(P, I, step=0.0035):
    """сколько клеток занимает торчащая изнанка, по треугольникам"""
    bad = {}; n = int(max(np.ptp(P[:, 1]), 2 * np.abs(P[:, [0, 2]]).max()) / step) + 2
    for tilt in (0.0, 0.5):
        for a in range(24):
            c, s = np.cos(a * np.pi / 12), np.sin(a * np.pi / 12); X = P[:, 0] * c - P[:, 2] * s; Z = P[:, 0] * s + P[:, 2] * c; ct, st = np.cos(tilt), np.sin(tilt); Y = P[:, 1] * ct - Z * st; Z = P[:, 1] * st + Z * ct
            W, F, G, d = cast(X - X.min(), Y - Y.min(), Z, I, n, step); m = (W >= 0) & (F < 0) & (G > 0) & (d < 0.016)
            for i, j in zip(*np.unique(W[m], return_counts=True)): bad[int(i)] = max(bad.get(int(i), 0), int(j))
    return bad
if __name__ == '__main__':
    M = json.load(open(OUT + '/people.json')); B = bytearray(open(OUT + '/people.bin', 'rb').read())
    for k in sorted(M['parts']):
        q = M['parts'][k]
        if (WHO and k not in WHO) or (not WHO and q['slot'] not in ('top', 'over', 'full')): continue
        res = []
        for l in range(3):
            o, n, i, big = q['lods'][l]; T = np.uint32 if big else np.uint16; P = np.frombuffer(B, np.int16, n * 4, o).reshape(n, 4)[:, :3] / 16000; I = np.frombuffer(B, T, i, o + n * 24).reshape(-1, 3).astype(np.int64).copy(); was = left = None; gone = 0
            for go in range(8):
                bad = seen(P, I); c = P[I].mean(1); b = [t for t in bad if not BOX or all(BOX[a * 2] <= c[t, a] <= BOX[a * 2 + 1] for a in range(3))]; left = sum(bad[t] for t in b); was = left if was is None else was
                if not b or not BOX: break
                gone += len(b); I[b] = I[b][:, :1]
            if BOX: B[o + n * 24:o + n * 24 + i * (4 if big else 2)] = I.astype(T).tobytes()
            res.append('%d→%d (−%d)' % (was, left, gone) if BOX else str(was))
        print(k, '  '.join(res))
    if BOX: open(OUT + '/people.bin', 'wb').write(B)
