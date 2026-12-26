# Готовая вещь из wear.py → в people.bin: три уровня подробности, веса костей, мягкие тени. python wearpack.py <папка> [вещь…]
import sys, os, json, time, ctypes, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wear, uniform, hats
from sew import *
from reshape import Bin, normals, weld
from hoodie import compact, shade, top4
from meshoptimizer._loader import lib
_z, _p = ctypes.c_size_t, ctypes.c_void_p; lib.meshopt_simplifyWithAttributes.argtypes = [_p, _p, _z, _p, _z, _z, _p, _z, _p, _z, _p, _z, ctypes.c_float, ctypes.c_uint, _p]; lib.meshopt_simplifyWithAttributes.restype = _z  # в обёртке типы не заданы, размеры портились

def join(g, keep=None):
    """одинаковые точки склеиваем, лишние куски убираем"""
    F = g['F'] if keep is None else g['F'][np.isin(g['K'][g['F'][:, 0]], keep)]; k = np.c_[np.round(g['P'] * 32000), np.round(g['uv'] * 8192)].astype(np.int64); _, a, b = np.unique(k, axis=0, return_index=True, return_inverse=True); b = b.ravel(); F = b[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; use, inv = np.unique(F, return_inverse=True); i = a[use]; return dict(P=g['P'][i], uv=g['uv'][i], W=g['W'][i], N=g['N'][i], K=g['K'][i], L=g['L'][i], F=inv.reshape(-1, 3))
def thin(g, tris, err=0.02, wn=0.35, wu=0.25, lock=True):
    """меньше треугольников: складки, швы развёртки и края держатся"""
    P = np.ascontiguousarray(g['P'], np.float32); A = np.ascontiguousarray(np.c_[g['N'], g['uv']], np.float32); I = np.ascontiguousarray(g['F'].ravel(), np.uint32); out = np.zeros_like(I); w = np.array([wn] * 3 + [wu] * 2, np.float32); q = lambda x: x.ctypes.data; L = np.ascontiguousarray(g['L'], np.uint8); n = lib.meshopt_simplifyWithAttributes(q(out), q(I), len(I), q(P), len(P), 12, q(A), 20, q(w), 5, q(L) if lock else None, int(tris * 3), err, 0, None); F = out[:n].reshape(-1, 3).astype(int); use, inv = np.unique(F, return_inverse=True); return {k: (g[k][use] if k != 'F' else inv.reshape(-1, 3)) for k in ('P', 'uv', 'W', 'N', 'K', 'L', 'F')}

def pack(s, tris=(18000, 5600, 850), skip=((), (), (2, 3))):
    """s: сшитая вещь (Piece). Возвращает три уровня для compact()"""
    g = s.mesh(); out = []; a0 = None; cur = g; hd = None
    for lod in range(3):
        c = join(cur, [k for k in range(9) if k not in skip[lod]]); c = thin(c, tris[lod], (0.004, 0.012, 0.05)[lod], wu=(1.2, 0.8, 0.3)[lod], lock=lod < 2); cur = c; si, w = top4(c['W']); sw = np.round(w * 255).astype(int); sw[:, 0] += 255 - sw.sum(1); W = np.zeros((len(si), 27)); [np.add.at(W, (np.arange(len(si)), si[:, j]), sw[:, j] / 255) for j in range(4)]; p, n = s.b.unskin(c['P'], W, c['N']); o = dict(p=p, uv=c['uv'], ix=c['F'], si=si, sw=sw)
        if lod == 0: o['nr'] = None; a0 = shade(o, (np.concatenate([p, s.b.p]), np.concatenate([c['F'], s.b.F + len(p)])), 0.08, 48, 0.75); a0 = np.where(c['K'] == 6, 0.66 + 0.34 * a0, np.where(c['K'] == 4, 0.45 + 0.55 * a0, a0)); at = cKDTree(p); A = a0
        else: A = a0[at.query(p)[1]] if lod == 1 else np.minimum(1, a0[at.query(p, k=10)[1]].mean(1))
        o['nr'] = np.c_[np.round(n * 127), np.round(A * 127)]; out.append(o); print('  уровень', lod, 'точек', len(p), 'треугольников', len(c['F']))
    return out

WEAR = {  # вещь: (часть, картинка, слот, ткань)
    'coat': dict(id='coat', tex='coat_wool', old='mindfront_cardigan_long_open_front', slot='over', fab='wool'),
    'parka': dict(id='parka', tex='parka', slot='top', fab='canvas', neck=1, pack=dict(tris=(21000, 6000, 950), skip=((), (6,), (2, 3, 6)))),
    'bomber': dict(id='bomber', tex='bomber', old='male_casualsuit05', drop=('m_jacket',), slot='top', fab='nylon', neck=1, pack=dict(tris=(17500, 5600, 850))),
    'tracktop': dict(id='tracktop', tex='tracktop', old='janexx_old_female_sweater', drop=('f_sweater',), slot='top', fab='jersey', neck=1, pack=dict(tris=(16500, 5400, 850))),
    'shirt': dict(id='shirt', tex='shirt', old='elvs_male_shirt_untucked_bd1', drop=('m_stripe',), slot='top', fab='cotton', neck=1, pack=dict(tris=(16500, 5400, 850))),
    'tee': dict(id='tee', tex='tee', old='male_casualsuit03_own', slot='top', fab='jersey', bare=1, neck=1, pack=dict(tris=(11000, 3600, 620))),
    'polo': dict(id='polo', tex='polo', old='namuhekam_male_polo_shirt', slot='top', fab='jersey', bare=1, neck=1, pack=dict(tris=(12500, 4000, 680))),
    'sweater': dict(id='sweater', tex='sweater', old='mindfront_knitted_sweater_02', drop=('m_knit',), slot='top', fab='knit', neck=1, pack=dict(tris=(13500, 4600, 750))),
    'fleece': dict(id='fleece', tex='fleece', slot='top', fab='fleece', neck=1, pack=dict(tris=(16500, 5400, 850))),
    # форма полиции: на ремне кобура и дубинка, поэтому мелочь (k 2) видна и издалека
    'copcoat': dict(id='copcoat', tex='copcoat', slot='top', fab='canvas', neck=1, pack=dict(tris=(24000, 7600, 1150), skip=((), (6,), (3, 6)))),
    'copshirt': dict(id='copshirt', tex='copshirt', old='elvs_male_shirt_tie_tucked1', slot='top', fab='cotton', bare=1, neck=1, pack=dict(tris=(19000, 6200, 1000), skip=((), (), (3,)))),
    'ushanka': dict(id='ushanka', tex='copcoat', slot='hat', fab='wool', sx='m', pack=dict(tris=(9000, 1900, 380), skip=((), (6,), (3, 6)))),
    'omon': dict(id='omon', tex='omon', slot='top', fab='canvas', sx='m', neck=1, pack=dict(tris=(21000, 6800, 1300), skip=((), (), (3,)))),
    'helmet': dict(id='helmet', tex='omon', slot='hat', fab='nylon', sx='m', pack=dict(tris=(5200, 1700, 420), skip=((), (), (3,)))),
    'helmet2': dict(id='helmet2', tex='omon', slot='hat', fab='nylon', sx='m', pack=dict(tris=(5200, 1700, 420), skip=((), (), (3,)))),
    'leather': dict(id='leather', tex='leather', old='punkduck_lace_up_blouse', drop=('f_lace',), slot='top', fab='leather', neck=1, pack=dict(tris=(16500, 5400, 850))),
}
def main(d, names):
    b = Bin(d); L = b.M['layers']['cloth']; new = {}; T = time.time()
    for w in names:
        q = WEAR[w]; at = None
        if q['tex'] not in L:
            if q.get('old') in L: L[L.index(q['old'])] = q['tex']; [b.P.pop(k, None) for k in q.get('drop', ())]  # старые вещи, вместо которых сшита эта
            else: L.append(q['tex'])
        for sx in q.get('sx', 'mf'):
            print(w, sx); s = getattr(next(k for k in (wear, uniform, hats) if hasattr(k, w)), w)(sx, at); at = at or getattr(s, 'atlas', None); pid = f"{sx}_{q['id']}"; new[pid] = pack(s, **q.get('pack', {})); P = b.P.setdefault(pid, {'sex': sx, 'lods': [[0, 0, 0, 0] for _ in range(3)]}); P.update(slot=q['slot'], mat='cloth', layer=L.index(q['tex']), fab=q['fab'], tint=1, bare=q.get('bare', 0), bareleg=0, neck=s.neck() if q.get('neck') else None)
        if '--notex' not in sys.argv and at: import wovetex, uniformtex; getattr(wovetex if hasattr(wovetex, w) else uniformtex, w)(d, at, q['tex'])
    compact(b, new); b.M['wear'] = sorted(set(b.M.get('wear', [])) | set(names)); open(f'{d}/people.bin', 'wb').write(b.B); json.dump(b.M, open(f'{d}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('файл', len(b.B), 'за', round(time.time() - T), 'с')
if __name__ == '__main__': main(sys.argv[1], [a for a in sys.argv[2:] if a[:2] != '--'] or list(WEAR))
