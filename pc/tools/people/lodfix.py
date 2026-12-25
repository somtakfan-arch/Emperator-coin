# Проверяет упрощённые модели вещей против полной и заново делает те, что развалились (у спортивных штанов вдали пропадала нога).
# Запуск: python lodfix.py <папка>. Можно повторять: целые модели не трогает.
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, normals, weld
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import meshops
rng = np.random.default_rng(0)
def dots(g, n=900):
    t = g['p'][g['ix']]; a = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1); k = rng.choice(len(t), n, p=a / a.sum()); w = rng.random((n, 2)); s = w.sum(1) > 1; w[s] = 1 - w[s]; return t[k, 0] + (t[k, 1] - t[k, 0]) * w[:, :1] + (t[k, 2] - t[k, 0]) * w[:, 1:]
def off(a, b):
    """95 % точек a не дальше этого от поверхности b"""
    T = BVHTree.FromPolygons(b['p'].tolist(), b['ix'].tolist(), all_triangles=True); return float(np.percentile([T.find_nearest(Vector(q))[3] for q in dots(a)], 95))
def simpler(g, tris):
    """упрощаем вместе с развёрткой; веса, тени и нормали берём с полной модели"""
    w = weld(g['p']); P = np.zeros((w.max() + 1, 3)); P[w] = g['p']; F = w[g['ix']]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); _, f = np.unique(np.sort(F, 1), axis=0, return_index=True); k = np.zeros(len(F), bool); k[f] = True; ok &= k; F, U = F[ok], g['uv'][g['ix']][ok]; a, f, u = meshops.decimate(P, F, U, min(1, tris / len(F))); a, f, u, _, _ = meshops.split(a, f, u); i = cKDTree(g['p']).query(a)[1]; return dict(p=a, uv=u, ix=f, si=g['si'][i], sw=g['sw'][i], nr=np.c_[np.round(normals(a, f) * 127), g['nr'][i, 3]])
def main(d, limit=0.03):
    b = Bin(d); new = {}
    for k in b.P:
        if '_h_' in k: continue  # волосы вдали нарочно другие
        g = b.get(k, 0)
        for l in (1, 2):
            q = b.get(k, l); m = off(g, q)
            if m < limit or k.endswith('_inner'): continue
            for tris in (max(len(q['ix']), 420), 700, 1100, 1800):
                r = simpler(g, tris); e = max(off(g, r), off(r, g))
                if e < 0.012: break
            print(k, 'уровень', l, 'расходился на', round(m * 1000), 'мм, стало', round(e * 1000, 1), 'мм, треугольников', len(r['ix'])); new.setdefault(k, {})[l] = r
    if not new: print('все модели целые'); return
    from hoodie import compact
    compact(b, {k: [v.get(l) or b.get(k, l) for l in range(3)] for k, v in new.items()}); open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('файл', len(b.B))
if __name__ == '__main__': main(sys.argv[1])
