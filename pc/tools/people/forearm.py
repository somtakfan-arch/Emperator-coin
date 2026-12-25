# Голое предплечье без ступеньки. Рука собрана из двух кусков: «arms» от плеча до запястья и «hands» от предплечья до пальцев.
# Посадка рукавов (reshape.py) отодвигала первый кусок от второго на полсантиметра, и на руке был виден край, как от рукава.
# Край второго куска идёт наискосок, поэтому шов считаем отдельно для каждой стороны руки: до него первый кусок плавно сходится со вторым,
# после уходит под него, а сам край ныряет внутрь. Запуск один раз, после hands.py: python forearm.py <папка>
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin, normals, cloud, st, weld
from scipy.spatial import cKDTree
NB = 72

def rim(g):
    """точки на открытом краю куска"""
    w = weld(g['p']); e = np.sort(np.concatenate([w[g['ix'][:, k]] for k in ([0, 1], [1, 2], [2, 0])]), 1); e, k = np.unique(e, axis=0, return_counts=True); r = np.zeros(w.max() + 1, bool); r[e[(k == 1) & (e[:, 0] != e[:, 1])]] = True; return r[w]

class Fore:
    """предплечье в своих координатах: t вдоль кости, f по кругу, r от кости"""
    def __init__(s, A, E): s.A, s.L = A, np.linalg.norm(E - A); s.ax = (E - A) / s.L; u = np.cross(s.ax, [0, 0, 1.0]); s.u = u / np.linalg.norm(u); s.v = np.cross(s.ax, s.u); s.c = (A + E) / 2
    def __call__(s, P): r = P - s.A; t = r @ s.ax; q = r - t[:, None] * s.ax; return t / s.L, np.arctan2(q @ s.v, q @ s.u), np.linalg.norm(q, axis=1), q
    def near(s, P): return np.linalg.norm(P - s.c, axis=1) < s.L * 0.85

at = lambda T, f: np.interp((f / (2 * np.pi) + 0.5) * NB - 0.5, np.arange(NB), T, period=NB)
def ring(f, x, how=None):
    """значение по кругу: среднее или наибольшее в каждом секторе, пустые секторы по соседям"""
    k = ((f / (2 * np.pi) + 0.5) * NB).astype(int) % NB; y = np.full(NB, np.nan)
    for i in range(NB):
        m = k == i
        if m.any(): y[i] = x[m].max() if how == 'max' else x[m].mean()
    ok = ~np.isnan(y); return np.interp(np.arange(NB), np.arange(NB)[ok], y[ok], period=NB)
def soft(y, n=3):
    for _ in range(n): y = (np.roll(y, 1) + 2 * y + np.roll(y, -1)) / 4
    return y

def main(d):
    b = Bin(d); assert not b.M.get('forearm'), 'уже сделано'; I = {n: i for i, n in enumerate(b.N)}
    for sx in 'mf':
        S = b.joints(sx); T = {}
        for lod in range(3):
            a, h = b.get(f'{sx}_arms', lod), b.get(f'{sx}_hands', lod); WA = b.weights(a); p, ph = a['p'], h['p'].copy(); q, flat = p.copy(), p.copy(); hn0 = normals(ph, h['ix']); edge = rim(h)
            for x in 'LR':
                F = Fore(S['fore' + x], S['hand' + x]); on = F.near(ph) & (np.sign(ph[:, 0]) == np.sign(F.A[0])); hc, hcn = cloud([(ph, hn0, h['ix'])], 0.003)[1:]; hc_ok = F.near(hc) & (np.sign(hc[:, 0]) == np.sign(F.A[0])); hc, hcn = hc[hc_ok], hcn[hc_ok]
                # край: в каждом секторе самая дальняя его точка, чтобы под второй кусок уходить уже за ним
                th, fh, _, _ = F(ph); e = on & edge & (th < 0.9); R = soft(np.maximum.reduce([np.roll(ring(fh[e], th[e], 'max'), k) for k in (-2, -1, 0, 1, 2)]), 4)
                # во сколько раз второй кусок толще первого сразу за краем
                if lod == 0:
                    ac = cloud([(p, normals(p, a['ix']), a['ix'])], 0.003)[1]; ac = ac[F.near(ac) & (np.sign(ac[:, 0]) == np.sign(F.A[0]))]; rad = []
                    for C in (hc, ac): t, f, r, _ = F(C); m = (t > at(R, f)) & (t < at(R, f) + 0.12); rad.append(ring(f[m], r[m]))
                    T[x] = soft(rad[0] / rad[1], 6)
                t, f, r, perp = F(p); me = F.near(p) & (np.sign(p[:, 0]) == np.sign(F.A[0])) & (WA[:, [I['arm' + x], I['fore' + x], I['hand' + x]]].sum(1) > 0.4); e0 = at(R, f)
                grow = (perp * (at(T[x], f) - 1)[:, None]) * st(-0.05, 1.0, t / np.maximum(e0, 0.2))[:, None]; tr = cKDTree(hc); dist, i = tr.query(p); s = ((p - hc[i]) * hcn[i]).sum(1)
                over = (st(0.0, 0.05, t - e0) * (dist < 0.03))[:, None]; onto = hcn[i] * -s[:, None]  # точно на поверхность второго куска
                mv = (grow * (1 - over) + onto * over) * me[:, None]; flat += mv; q += mv - hcn[i] * (0.0030 * st(0.015, 0.11, t - e0) * (dist < 0.03) * me)[:, None]
                # плечо под рукавом тоньше: издалека, где точек мало, кожа проступала сквозь футболку. Самый короткий рукав закрывает половину плеча
                U, V = S['arm' + x], S['fore' + x]; v = V - U; tu = (p - U) @ v / (v @ v); side = (np.sign(p[:, 0]) == np.sign(U[0])) & (WA[:, [I['fore' + x], I['hand' + x]]].sum(1) < 0.5); q -= (p - (U + np.clip(tu, 0, 1)[:, None] * v)) * (0.30 * st(0.44, 0.26, tu) * side)[:, None]
            nf = normals(flat, a['ix']); ch = np.linalg.norm(q - p, axis=1) > 0.0003; ac, an = cloud([(q, nf, a['ix'])], 0.002)[1:]; tr = cKDTree(ac); nh = h['nr'][:, :3] / 127.0
            for x in 'LR':  # край второго куска ложится на первый и чуть ныряет под него, свет у шва общий
                F = Fore(S['fore' + x], S['hand' + x]); th, fh, _, _ = F(ph); on = F.near(ph) & (np.sign(ph[:, 0]) == np.sign(F.A[0])); e = on & edge & (th < 0.9); dist, i = tr.query(ph); m = e & (dist < 0.012); h['p'][m] = ac[i[m]] - an[i[m]] * 0.0005
                w = (on * st(0.16, 0.0, th - at(soft(ring(fh[e], th[e]), 2), fh)) * (dist < 0.012))[:, None]; nh = nh * (1 - w) + an[i] * w
            nh /= np.linalg.norm(nh, axis=1, keepdims=True) + 1e-9; h['nr'][:, :3] = np.round(nh * 127); a['p'] = q; a['nr'][ch, :3] = np.round(nf[ch] * 127); b.put(a); b.put(h)
            print(sx, 'уровень', lod, 'сдвинуто', int(ch.sum()), 'до', round(np.linalg.norm(q - p, axis=1).max() * 1000, 1), 'мм, толще в', T['L'].min().round(2), '…', T['L'].max().round(2))
    b.M['forearm'] = 1; open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':'))
if __name__ == '__main__': main(sys.argv[1])
