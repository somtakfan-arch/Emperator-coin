"""Юбка и полы пальто на ходу: python skirt.py ПАПКА_people

Было: ткань по всей ширине тянулась за обеими ногами сразу, и бедро на каждом шаге выходило сквозь юбку.
Стало: каждая половина идёт за своей ногой, как ткань, которую ведёт бедро, а переход уложен в просвет между ногами.
Сетка юбки гуще, чтобы переход был мягким. Полы пальто выше колена привязаны так же, поэтому вещи не протыкают друг друга.
Меняет people.bin и people.json, запускать один раз после hoodie.py."""
import sys, json, numpy as np
from reshape import Bin, weld, normals, st
from hoodie import compact

def halves(p, S, h, loose=0.0):
    """доля левой ноги. Спереди переход узкий, в просвете между бёдрами, иначе бедро выйдет наружу. Сзади ткань далеко от ноги и натянута между половинами, там переход широкий"""
    y, z = p[:, 1], p[:, 2]; front = 0.034 + 0.040 * st(0.74 * h, 0.56 * h, y) + loose * st(0.54 * h, 0.32 * h, y); back = st(-0.07, 0.035, z); w = front * (1 - back) + 0.165 * back; return st(-w, w, -p[:, 0] + (S['legL'][0] + S['legR'][0]) / 2)

def pack(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1); return i, w

def finer(g):
    """каждый треугольник на четыре. Новые точки не на ребре, а на выпуклой дуге по нормалям, чтобы край был круглым"""
    p, n, F = g['p'], g['nr'][:, :3] / 127.0, g['ix']; n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9); e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(-1); a, b = u.T; m = len(p); k = len(F); v = p[b] - p[a]
    q = (p[a] + p[b]) / 2 + (n[a] * -(v * n[a]).sum(1, keepdims=True) + n[b] * (v * n[b]).sum(1, keepdims=True)) * -0.125; out = {'p': np.r_[p, q], 'uv': np.r_[g['uv'], (g['uv'][a] + g['uv'][b]) / 2], 'nr': np.r_[g['nr'], np.c_[np.zeros((len(q), 3)), (g['nr'][a, 3:] + g['nr'][b, 3:]) / 2]]}
    x, y, z = m + inv[:k], m + inv[k:2 * k], m + inv[2 * k:]; A, B, C = F.T; out['ix'] = np.concatenate([np.stack(t, 1) for t in ((A, x, z), (x, B, y), (z, y, C), (x, y, z))]); out['nr'] = np.c_[np.round(normals(out['p'], out['ix']) * 127), np.round(out['nr'][:, 3:])]; return out

def main(d):
    b = Bin(d); assert not b.M.get('skirt'), 'уже сделано'; I = {n: i for i, n in enumerate(b.N)}; S = b.joints('f'); H = S['legL'][1] / 0.858
    # ── юбка ──
    old = [b.get('f_skirt', l) for l in range(3)]; W0 = b.weights(old[0]); t0 = old[0]['p']; new = []
    for g in (finer(old[0]), old[0], old[1]):
        p = g['p']; d2 = ((p[:, None] - t0[None]) ** 2).sum(2); i = np.argsort(d2, 1)[:, :3]; k = 1 / (np.take_along_axis(d2, i, 1) + 1e-7); k /= k.sum(1, keepdims=True); top = (W0[i] * k[..., None]).sum(1); top[:, [I[x] for x in ('legL', 'legR', 'shinL', 'shinR')]] = 0; top /= top.sum(1, keepdims=True) + 1e-9
        leg = st(0.915 * H, 0.745 * H, p[:, 1]); s = halves(p, S, H); W = top * (1 - leg)[:, None]; W[:, I['legL']] += leg * s; W[:, I['legR']] += leg * (1 - s); si, sw = pack(W); new.append(dict(p=p, nr=g['nr'], uv=g['uv'], ix=g['ix'], si=si, sw=sw))
    # ── полы пальто: над коленом как юбка, к низу переход шире, там ткань висит свободно ──
    for pid in ('f_coat', 'm_coat'):
        S = b.joints(pid[0]); h = S['legL'][1] / 0.858
        for lod in range(3):
            g = b.get(pid, lod); p = g['p']; W = b.weights(g); arm = W[:, [I[k] for k in b.N if k[:3] in ('arm', 'for', 'han', 'fin', 'tip', 'thu', 'cla')]].sum(1); s = halves(p, S, h, 0.06); front = st(0.0, -0.06, p[:, 2]); on = (arm < 0.05) & (p[:, 1] < 0.93 * h)
            th, sh = W[:, I['legL']] + W[:, I['legR']], W[:, I['shinL']] + W[:, I['shinR']]; leg = np.maximum(th + sh, st(0.915 * h, 0.76 * h, p[:, 1])); knee = st(0.44 * h, 0.345 * h, p[:, 1]) * front + (sh / (th + sh + 1e-9)) * (1 - front)  # спереди полу толкает колено, поэтому голень ведёт ткань только ниже него
            R = W.copy(); R[:, [I[x] for x in ('legL', 'legR', 'shinL', 'shinR')]] = 0; R = R / (R.sum(1, keepdims=True) + 1e-9) * (1 - leg)[:, None]
            for x, q in (('L', s), ('R', 1 - s)): R[:, I['leg' + x]] = leg * (1 - knee) * q; R[:, I['shin' + x]] = leg * knee * q
            W[on] = R[on]; g['si'], g['sw'] = pack(W); b.put(g)
    compact(b, {'f_skirt': new}); b.M['skirt'] = 1; open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('юбка', [l[1:3] for l in b.P['f_skirt']['lods']], 'файл', len(b.B))
if __name__ == '__main__': main(sys.argv[1])
