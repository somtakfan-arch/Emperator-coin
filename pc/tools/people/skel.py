# Скелет игры поверх тела MakeHuman. Нулевая поза игры: стоит прямо, руки вдоль тела. Тело слеплено с разведёнными руками,
# поэтому у каждой кости своя обратная матрица: сначала довернуть кусок тела до нулевой позы, потом двигать костью.
import numpy as np
from mhfit import HumanService, to_game
NAMES = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'fingL', 'tipL', 'fingR', 'tipR', 'clavL', 'clavR', 'toeL', 'toeR', 'thumbL', 'thumbR']
PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 7, 17, 10, 19, 2, 2, 13, 16, 7, 10]
BI = {n: i for i, n in enumerate(NAMES)}
def bone_of(g):
    s = 'L' if g.endswith('_l') else 'R'; k = g[:-2] if g[-2:] in ('_l', '_r') else g
    if k in ('Root', 'pelvis'): return 'hips'
    if k in ('spine_01', 'spine_02'): return 'spine'
    if k == 'spine_03': return 'chest'
    if k == 'neck_01': return 'neck'
    if k == 'head': return 'head'
    if k.startswith('thumb'): return 'thumb' + s
    if k[-3:] == '_01': return 'fing' + s
    if k[-3:] in ('_02', '_03'): return 'tip' + s
    return {'clavicle': 'clav', 'upperarm': 'arm', 'lowerarm': 'fore', 'hand': 'hand', 'thigh': 'leg', 'calf': 'shin', 'foot': 'foot', 'ball': 'toe'}[k] + s

def rot(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

def joints(b):
    r = HumanService.add_builtin_rig(b, 'game_engine'); H = {q.name: to_game(np.array([q.head_local[:]]))[0] for q in r.data.bones}; T = {q.name: to_game(np.array([q.tail_local[:]]))[0] for q in r.data.bones}; S = {}
    S['hips'], S['spine'], S['chest'], S['neck'], S['head'] = H['pelvis'], (H['spine_01'] + H['spine_02']) / 2, H['spine_03'] * 0.55 + T['spine_03'] * 0.45, H['neck_01'], H['head'] * 0.7 + H['neck_01'] * 0.3
    for s, q in (('L', '_l'), ('R', '_r')):
        S['clav' + s], S['arm' + s], S['fore' + s], S['hand' + s] = H['clavicle' + q], H['upperarm' + q], H['lowerarm' + q], H['hand' + q]
        S['leg' + s], S['shin' + s], S['foot' + s], S['toe' + s] = H['thigh' + q], H['calf' + q], H['foot' + q], H['ball' + q]
        S['fing' + s] = np.mean([H[f'{f}_01{q}'] for f in ('index', 'middle', 'ring', 'pinky')], 0); S['tip' + s] = np.mean([H[f'{f}_02{q}'] for f in ('index', 'middle', 'ring', 'pinky')], 0); S['thumb' + s] = H['thumb_01' + q]
    return S

def zero(S):
    """суставы нулевой позы J и повороты R кусков тела к ней"""
    D = np.array([0, -1.0, 0]); R = {n: np.eye(3) for n in NAMES}; J = {n: S[n].copy() for n in ('hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'clavR')}
    for s in 'LR':
        a = R['arm' + s] = rot(S['fore' + s] - S['arm' + s], D); f = R['fore' + s] = rot(a @ (S['hand' + s] - S['fore' + s]), D) @ a; h = R['hand' + s] = rot(f @ (S['fing' + s] - S['hand' + s]), D) @ f
        for n in ('fing', 'tip', 'thumb'): R[n + s] = h
        l = R['leg' + s] = rot(S['shin' + s] - S['leg' + s], D); R['shin' + s] = rot(l @ (S['foot' + s] - S['shin' + s]), D) @ l
        J['arm' + s], J['leg' + s] = S['arm' + s].copy(), S['leg' + s].copy()
        for c, p in (('fore', 'arm'), ('hand', 'fore'), ('fing', 'hand'), ('tip', 'hand'), ('thumb', 'hand'), ('shin', 'leg'), ('foot', 'shin'), ('toe', 'foot')): J[c + s] = J[p + s] + R[p + s] @ (S[c + s] - S[p + s])
        J['foot' + s][1] = S['foot' + s][1]; J['toe' + s] = J['foot' + s] + S['toe' + s] - S['foot' + s]
    # ноги стали прямыми и чуть длиннее: опускаем на землю
    d = {s: (J['shin' + s][1] - np.linalg.norm(S['foot' + s] - S['shin' + s])) - S['foot' + s][1] for s in 'LR'}; up = -min(d.values())
    for n in NAMES:
        if n[:4] not in ('foot',) and n[:3] not in ('toe',): J[n] = J[n] + np.array([0, up, 0])
    return J, R, up

def matrices(S, J, R): return {n: (R[n], -R[n] @ S[n]) for n in NAMES}  # точка тела → координаты кости

def collapse(names, W):
    out = np.zeros((len(W), len(NAMES)))
    for j, g in enumerate(names): out[:, BI[bone_of(g)]] += W[:, j]
    return out
def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); return i, w / w.sum(1, keepdims=True)

def pose(P, W, S, J, R, rots=None):
    """проверка: кожа в позе rots={кость: матрица поворота}"""
    G = {}; out = np.zeros_like(P)
    for i, n in enumerate(NAMES):
        r = (rots or {}).get(n, np.eye(3)); p = PAR[i]
        if p < 0: G[n] = (r, J[n])
        else: Rp, Tp = G[NAMES[p]]; G[n] = (Rp @ r, Tp + Rp @ (J[n] - J[NAMES[p]]))
        A, t = R[n], -R[n] @ S[n]; out += W[:, i:i + 1] * ((P @ A.T + t) @ G[n][0].T + G[n][1])
    return out
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
