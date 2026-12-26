# Брюки карго на женское тело: берём мужские, каждая точка едет вместе с телом под ней (точки обоих тел совпадают по номерам). python cargo.py <папка>
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, normals
from hoodie import compact
from sew import Body, st
from scipy.spatial import cKDTree

def main(d):
    b = Bin(d); M, F = Body('m'), Body('f'); low = (M.p[:, 1] < 1.25) & (M.arm < 0.2); D = (F.p - M.p)[low]; t = cKDTree(M.p[low]); src = b.P['m_cargo']; out = []
    for l in range(3):
        g = b.get('m_cargo', l); P = g['p']; q, i = t.query(P, k=60); s = np.maximum(q[:, :1] * 1.2, 0.022); w = np.exp(-(q / s) ** 2); w /= w.sum(1, keepdims=True); Q = P + (D[i] * w[..., None]).sum(1); n = normals(Q, g['ix']); a = g['nr'][:, 3:4]; old = g['nr'][:, :3]; n *= np.where((n * old).sum(1, keepdims=True) < -20, -1, 1)
        out.append(dict(p=Q, uv=g['uv'], ix=g['ix'], si=g['si'], sw=g['sw'], nr=np.c_[np.round(n * 127), a])); print('  уровень', l, 'точек', len(Q), 'y %.3f–%.3f' % (Q[:, 1].min(), Q[:, 1].max()))
    P = b.P.setdefault('f_cargo', {k: v for k, v in src.items() if k != 'lods'}); P.update(sex='f', lods=[[0, 0, 0, 0] for _ in range(3)]); k = float(np.ptp(F.p[:, 1]) / np.ptp(M.p[:, 1]))
    for x in ('hem', 'brk'):
        if isinstance(src.get(x), (int, float)): P[x] = round(src[x] * k, 4)
    compact(b, {'f_cargo': out}); open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('m_cargo', {k: v for k, v in src.items() if k != 'lods'}, '→', {k: v for k, v in P.items() if k != 'lods'}, 'файл', len(b.B))
if __name__ == '__main__': main(sys.argv[1])
