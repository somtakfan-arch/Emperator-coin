# Настоящие пальцы для героя: у каждого свои три сустава. Остальным людям хватает двух костей на всю ладонь, поэтому обычный скелет не меняем,
# а подробные веса кисти кладём рядом: people.json → fine. Запуск последним: python hands.py <папка с people.bin и people.json>
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhfit import *; from skel import *; import reshape
from scipy.spatial import cKDTree
BODY = {'m': {'gender': 1.0, 'age': 0.5, 'muscle': 0.6, 'weight': 0.47, 'height': 0.51}, 'f': {'gender': 0.0, 'age': 0.5, 'muscle': 0.45, 'weight': 0.45, 'height': 0.56, 'cupsize': 0.45, 'firmness': 0.6}}
FIN = ('thumb', 'index', 'middle', 'ring', 'pinky')

class Mini:
    """кисть точками тела: ей можно дать ту же расслабленную позу, что и готовой"""
    def __init__(s, names, P, W): s.N = names; i, w = top4(W); s.g = [dict(o=0, n=len(P), p=P.copy(), nr=np.zeros((len(P), 4)), uv=None, si=i, sw=np.round(w * 255), ix=np.zeros((1, 3), int)) for _ in range(3)]
    def get(s, pid, lod=0): return s.g[lod]
    def weights(s, r): W = np.zeros((r['n'], len(s.N))); [np.add.at(W, (np.arange(r['n']), r['si'][:, j]), r['sw'][:, j] / 255.0) for j in range(4)]; return W
    def put(s, r): pass

def main(d):
    b = reshape.Bin(d); out = {}
    while len(b.B) % 4: b.B.append(0)
    for sx in 'mf':
        clean(); o, V = base(BODY[sx]); names, W = rig_weights(len(V)); S = joints(o); C = collapse(names, W); r = HumanService.add_builtin_rig(o, 'game_engine'); H = {q.name: to_game(np.array([q.head_local[:]]))[0] for q in r.data.bones}; T = {q.name: to_game(np.array([q.tail_local[:]]))[0] for q in r.data.bones}
        fine = [(f, i, q) for q in 'lr' for f in FIN for i in (1, 2, 3)]; P = V[:13380]; near = np.abs(P[:, 0]) > abs(S['handL'][0]) - 0.05
        # суставы едут вместе с кожей: добавляем их к точкам с весом своей кости
        J = np.array([H[f'{f}_0{i}_{q}'] for f, i, q in fine] + [T[f'{f}_03_{q}'] for q in 'lr' for f in FIN]); CJ = np.zeros((len(J), C.shape[1])); nm = [f'{f}_0{i}_{q}' for f, i, q in fine] + [f'{f}_03_{q}' for q in 'lr' for f in FIN]
        for k, n in enumerate(nm): CJ[k, BI[bone_of(n)]] = 1
        m = Mini(b.N, np.concatenate([P[near], J]), np.concatenate([C[:13380][near], CJ])); 
        try: reshape.hand(m, sx, b.joints(sx))
        except Exception as e: raise SystemExit(f'поза кисти: {e}')
        q = m.g[0]['p']; P2, J2 = q[:len(q) - len(J)], q[len(q) - len(J):]; tr = cKDTree(P2); idx = np.nonzero(near)[0]; K = [names.index(n) for n in nm[:30]]; hand = {x: [j for j, n in enumerate(names) if bone_of(n) == 'hand' + x.upper() or bone_of(n) == 'fore' + x.upper()] for x in 'lr'}
        M = {n: (np.array(a[:9]).reshape(3, 3).T, np.array(a[9:])) for n, a in zip(b.N, b.M['skel'][sx]['M'])}; JJ = b.M['skel'][sx]['J']; res = dict(J=[], lods=[])
        for k, p in enumerate(J2):  # место сустава относительно кисти в нулевой позе
            s = 'L' if (k // 15 == 0 if k < 30 else k < 35) else 'R'; A, t = M['hand' + s]; res['J'].append((A @ p + t).round(5).tolist())
        for lod in range(3):
            g = b.get(f'{sx}_hands', lod); dist, i = tr.query(g['p'], k=3); w = 1 / (dist + 1e-4); w /= w.sum(1, keepdims=True); F = np.zeros((g['n'], 16)); right = g['p'][:, 0] > 0
            for c in range(3):
                X = W[idx[i[:, c]]]
                for side, off in (('l', 0), ('r', 15)):
                    me = right == (side == 'r'); F[me, 1:] += (X[me][:, K[off:off + 15]]) * w[me, c:c + 1]; F[me, 0] += X[me][:, hand[side]].sum(1) * w[me, c]
            old = b.weights(g); I = {n: j for j, n in enumerate(b.N)}; on = old[:, [I[k + x] for k in ('fing', 'tip', 'thumb') for x in 'LR']].sum(1) > 0.02
            si, sw = top4(F); sw = np.round(sw * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); sw[~on] = 0  # запястье остаётся на обычных костях
            while len(b.B) % 4: b.B.append(0)
            at = len(b.B); b.B += si.astype(np.uint8).tobytes() + sw.astype(np.uint8).tobytes(); res['lods'].append([at, g['n']]); print(sx, 'уровень', lod, 'точек', g['n'], 'на пальцах', int(on.sum()), 'дальше всего от исходной сетки, мм', round(float(dist[on, 0].max() * 1000), 2))
        out[sx] = res
    b.M['fine'] = out; b.M['fineBones'] = [f'{f}{i}' for f in FIN for i in (1, 2, 3)]
    open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('пальцы готовы', len(b.B))
if __name__ == '__main__': main(sys.argv[1])
