# Операции с сетками: упрощение, нормали, затенение, развёртка по позиции
import bpy, numpy as np, math
from scipy.spatial import cKDTree
from mathutils.bvhtree import BVHTree
from mathutils import Vector

def normals(P, F):
    N = np.zeros_like(P); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    for i, (p, q, r) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        u, v = q - p, r - p; n = np.cross(u, v); l = np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        ang = np.arccos(np.clip((u * v).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) + 1e-12), -1, 1))[:, None]; np.add.at(N, F[:, i], n / l * ang)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

def split(P, F, U, *per):
    """одна вершина на пару (точка, развёртка); per: данные по вершинам, копируются"""
    k = np.concatenate([F.reshape(-1, 1), np.round(U.reshape(-1, 2) * 65535).astype(np.int64)], 1); u, inv = np.unique(k, axis=0, return_inverse=True); i = u[:, 0]
    return P[i], inv.reshape(-1, 3), np.clip(u[:, 1:] / 65535.0, 0, 1), i, [x[i] for x in per]

def compact(P, F, *per):
    used = np.unique(F); m = np.full(len(P), -1); m[used] = np.arange(len(used)); return (P[used], m[F], *[x[used] for x in per])

def _obj(P, F, U):
    me = bpy.data.meshes.new('t'); me.from_pydata(P.tolist(), [], F.tolist()); uv = me.uv_layers.new(); uv.data.foreach_set('uv', U.reshape(-1).astype(np.float32)); me.update()
    o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); return o
def _read(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); t = len(me.loop_triangles); L = np.empty(t * 3, np.int32); me.loop_triangles.foreach_get('loops', L); V = np.empty(t * 3, np.int32); me.loop_triangles.foreach_get('vertices', V)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); r = P.reshape(-1, 3), V.reshape(-1, 3), uv.reshape(-1, 2)[L].reshape(-1, 3, 2); e.to_mesh_clear(); return r
def _drop(o): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def decimate(P, F, U, ratio):
    if ratio >= 1: return P, F, U
    o = _obj(P, F, U); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; r = _read(o); _drop(o); return r
def subdivide(P, F, U, n=1):
    o = _obj(P, F, U); m = o.modifiers.new('s', 'SUBSURF'); m.levels = n; m.render_levels = n; r = _read(o); _drop(o); return r

def nearest(P, Q, *per):
    i = cKDTree(P).query(Q)[1]; return [x[i] for x in per]

def dirs(n=36):
    g = math.pi * (3 - math.sqrt(5)); out = []
    for i in range(n): z = math.sqrt((i + 0.5) / n); r = math.sqrt(1 - z * z); out.append((r * math.cos(g * i), r * math.sin(g * i), z))
    return out
def ao(P, N, occ, reach=0.3, n=30, lift=0.004):
    """доля открытого неба над каждой вершиной; occ: [(точки, грани)]"""
    off, VV, FF = 0, [], []
    for p, f in occ: VV.append(p); FF.append(f + off); off += len(p)
    T = BVHTree.FromPolygons(np.concatenate(VV).tolist(), np.concatenate(FF).tolist(), all_triangles=True); D = dirs(n); out = np.ones(len(P))
    for i in range(len(P)):
        nn = N[i]; a = np.array([0, 1.0, 0]) if abs(nn[1]) < 0.9 else np.array([1.0, 0, 0]); t = np.cross(a, nn); t /= np.linalg.norm(t) + 1e-9; b = np.cross(nn, t); o = Vector(P[i] + nn * lift); s = 0.0
        for x, y, z in D:
            h = T.ray_cast(o, Vector(t * x + b * y + nn * z), reach)
            if h[0] is not None: s += 1 - h[3] / reach
        out[i] = 1 - s / n
    return out

def loose(P, F):
    """куски сетки, не связанные между собой: номер куска для каждой грани"""
    par = np.arange(len(P)); _, w = np.unique(np.round(P * 20000).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(-1)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]]); e = w[e]; n = w.max() + 1; _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); return l[w][F[:, 0]]

def raster(F, U, size, *per):
    """данные вершин, разложенные по развёртке: картинка size×size и маска"""
    out = [np.zeros((size, size, x.shape[1] if x.ndim > 1 else 1)) for x in per]; M = np.zeros((size, size), bool)
    for f, u in zip(F, U):
        p = np.stack([u[:, 0] * size - 0.5, (1 - u[:, 1]) * size - 0.5], 1); x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int); x0, y0, x1, y1 = max(0, x0), max(0, y0), min(size - 1, x1), min(size - 1, y1)
        if x1 < x0 or y1 < y0 or (x1 - x0) * (y1 - y0) > size * size * 0.25: continue
        d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); a = ((p[1, 1] - p[2, 1]) * (X - p[2, 0]) + (p[2, 0] - p[1, 0]) * (Y - p[2, 1])) / d; b = ((p[2, 1] - p[0, 1]) * (X - p[2, 0]) + (p[0, 0] - p[2, 0]) * (Y - p[2, 1])) / d; c = 1 - a - b
        k = (a >= -0.02) & (b >= -0.02) & (c >= -0.02)
        if not k.any(): continue
        yy, xx = Y[k], X[k]; M[yy, xx] = True
        for o, q in zip(out, per): q = q if q.ndim > 1 else q[:, None]; o[yy, xx] = a[k][:, None] * q[f[0]] + b[k][:, None] * q[f[1]] + c[k][:, None] * q[f[2]]
    return out, M
