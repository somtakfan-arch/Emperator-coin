# Тело MakeHuman и посадка одежды (.mhclo) на него. Всё в координатах игры: метры, вверх +y, лицом в −z, левая рука в −x.
import bpy, os, json, glob, importlib, numpy as np

EXT = 'bl_ext.user_default.mpfb'
def ensure():
    if EXT not in bpy.context.preferences.addons.keys(): bpy.ops.preferences.addon_enable(module=EXT)
ensure()
S = lambda n, k: getattr(importlib.import_module(f'{EXT}.services.{n}'), k)
HumanService, TargetService, LocationService = S('humanservice', 'HumanService'), S('targetservice', 'TargetService'), S('locationservice', 'LocationService')
DATA, CORE = LocationService.get_user_data(), LocationService.get_mpfb_data()

def clean():
    bpy.ops.wm.read_homefile(use_empty=True, use_factory_startup=False); ensure()

def to_game(co): return np.stack([-co[:, 0], co[:, 2], co[:, 1]], 1)

def base(macro, targets=()):
    """вершины базовой сетки (с вспомогательными) после параметров тела и лица"""
    info = TargetService.get_default_macro_info_dict(); info['race'] = {'asian': 0.0, 'caucasian': 1.0, 'african': 0.0}
    for k, v in macro.items(): info[k] = {**info['race'], **v} if k == 'race' else v
    b = HumanService.create_human(macro_detail_dict=info, scale=0.1)
    for name, w in targets:
        p = TargetService.target_full_path(name); assert p, name
        TargetService.load_target(b, p, weight=w, name=name)
    for m in list(b.modifiers): b.modifiers.remove(m)
    e = b.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); co = np.empty(len(me.vertices) * 3, np.float64); me.vertices.foreach_get('co', co); co = to_game(co.reshape(-1, 3)); e.to_mesh_clear()
    return b, co

def topo(b):
    """грани и развёртка тела без вспомогательной геометрии"""
    me = b.data; uv = me.uv_layers.active.data; F, U = [], []
    for p in me.polygons:
        vs = list(p.vertices)
        if max(vs) >= 13380: continue
        us = [tuple(uv[i].uv) for i in p.loop_indices]
        for k in range(1, len(vs) - 1): F.append((vs[0], vs[k], vs[k + 1])); U.append((us[0], us[k], us[k + 1]))
    return np.array(F), np.array(U)

def rig_weights(n, rig='game_engine'):
    w = json.load(open(f'{CORE}/rigs/standard/weights.{rig}.json'))['weights']; names = list(w); W = np.zeros((n, len(names)))
    for j, k in enumerate(names):
        for vi, x in w[k]:
            if vi < n: W[vi, j] = x
    return names, W / np.maximum(W.sum(1, keepdims=True), 1e-9)

def parse_obj(path):
    V, T, F, U = [], [], [], []
    for l in open(path, errors='ignore'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('f '):
            c = [q.split('/') for q in l.split()[1:]]; vi = [int(q[0]) - 1 for q in c]; ti = [int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in c]
            for k in range(1, len(vi) - 1): F.append((vi[0], vi[k], vi[k + 1])); U.append((ti[0], ti[k], ti[k + 1]))
    T = np.array(T) if T else np.zeros((1, 2)); return np.array(V), np.array(F), T[np.array(U)]

def garment(kind, name):
    d = f'{DATA}/{kind}/{name}'; m = sorted(glob.glob(d + '/*.mhclo'))[0]; g = dict(name=name, dir=d, delete=set()); idx, wt, of = [], [], []; mode = None
    for l in open(m, errors='ignore'):
        q = l.split()
        if not q or q[0].startswith('#'): continue
        if q[0] in ('obj_file', 'material'): g[q[0]] = l.split(None, 1)[1].strip()
        elif q[0] in ('x_scale', 'y_scale', 'z_scale'): g[q[0]] = (int(q[1]), int(q[2]), float(q[3]))
        elif q[0] in ('verts', 'delete_verts', 'weights'): mode = q[0]
        elif mode == 'delete_verts':
            k = 0
            while k < len(q):
                if k + 2 < len(q) and q[k + 1] == '-': g['delete'].update(range(int(q[k]), int(q[k + 2]) + 1)); k += 3
                else: g['delete'].add(int(q[k])); k += 1
        elif mode == 'verts' and (q[0].isdigit()):
            if len(q) == 1: idx.append((int(q[0]),) * 3); wt.append((1, 0, 0)); of.append((0, 0, 0))
            elif len(q) >= 9: idx.append(tuple(int(x) for x in q[:3])); wt.append(tuple(float(x) for x in q[3:6])); of.append(tuple(float(x) for x in q[6:9]))
        elif not q[0].isdigit(): mode = None if mode != 'verts' else mode
    g['idx'], g['wt'], g['of'] = np.array(idx), np.array(wt), np.array(of); _, g['F'], g['U'] = parse_obj(os.path.join(d, g['obj_file'])); g['tex'] = {}
    mp = os.path.join(d, g.get('material', ''))
    if os.path.isfile(mp):
        for l in open(mp, errors='ignore'):
            q = l.split(None, 1)
            if len(q) == 2 and q[0].lower().endswith('texture'):
                f = os.path.join(d, q[1].strip())
                if os.path.exists(f): g['tex'][q[0].lower().replace('texture', '').replace('map', '')] = f
    return g

def fit(g, V):
    """V: вершины тела в координатах игры. MakeHuman меряет в дециметрах, оси x и z у игры развёрнуты"""
    M = V * np.array([-10, 10, -10]); sc = np.ones(3)
    for a, k in enumerate(('x_scale', 'y_scale', 'z_scale')):
        if k in g: p, q, den = g[k]; sc[a] = abs(M[p, a] - M[q, a]) / den
    P = (M[g['idx']] * g['wt'][..., None]).sum(1) + g['of'] * sc
    return P * np.array([-0.1, 0.1, -0.1])

def fit_weights(g, W): return (W[g['idx']] * g['wt'][..., None]).sum(1)
