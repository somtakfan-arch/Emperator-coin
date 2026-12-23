# Движения: 100STYLE (CC BY 4.0) и CMU Graphics Lab Motion Capture Database → кости игры. python build_anim.py <папка: style/, cmu/> <куда>
import sys, os, json, math, numpy as np
from scipy import ndimage
SRC, OUT = sys.argv[1], sys.argv[2]
J = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'toeL', 'toeR']
PAR = {'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'armL': 'chest', 'foreL': 'armL', 'handL': 'foreL', 'armR': 'chest', 'foreR': 'armR', 'handR': 'foreR', 'legL': 'hips', 'shinL': 'legL', 'footL': 'shinL', 'legR': 'hips', 'shinR': 'legR', 'footR': 'shinR', 'toeL': 'footL', 'toeR': 'footR'}
FROM = {'hips': 'Hips', 'spine': 'Chest2', 'chest': 'Chest4', 'neck': 'Neck', 'head': 'Head', 'armL': 'LeftShoulder', 'foreL': 'LeftElbow', 'handL': 'LeftWrist', 'armR': 'RightShoulder', 'foreR': 'RightElbow', 'handR': 'RightWrist', 'legL': 'LeftHip', 'shinL': 'LeftKnee', 'footL': 'LeftAnkle', 'legR': 'RightHip', 'shinR': 'RightKnee', 'footR': 'RightAnkle', 'toeL': 'LeftToe', 'toeR': 'RightToe'}

CMU = {'hips': 'Hips', 'spine': 'Spine', 'chest': 'Spine1', 'neck': 'Neck1', 'head': 'Head', 'armL': 'LeftArm', 'foreL': 'LeftForeArm', 'handL': 'LeftHand', 'armR': 'RightArm', 'foreR': 'RightForeArm', 'handR': 'RightHand', 'legL': 'LeftUpLeg', 'shinL': 'LeftLeg', 'footL': 'LeftFoot', 'legR': 'RightUpLeg', 'shinR': 'RightLeg', 'footR': 'RightFoot', 'toeL': 'LeftToeBase', 'toeR': 'RightToeBase'}

def rot(axis, a):
    c, s = np.cos(a), np.sin(a); o, l = np.zeros_like(a), np.ones_like(a); M = {'X': (l, o, o, o, c, -s, o, s, c), 'Y': (c, o, s, o, l, o, -s, o, c), 'Z': (c, -s, o, s, c, o, o, o, l)}[axis]; return np.stack(M, -1).reshape(*a.shape, 3, 3)
def read(path):
    names, par, off, ch, st = [], [], [], [], []; it = iter(open(path)); end = False
    for l in it:
        q = l.split()
        if not q: continue
        if q[0] in ('ROOT', 'JOINT'): names.append(q[1]); par.append(st[-1] if st else -1); cur = len(names) - 1; end = False
        elif q[0] == 'End': end = True
        elif q[0] == '{': st.append(-9 if end else cur)
        elif q[0] == '}': st.pop(); end = False
        elif q[0] == 'OFFSET' and not end: off.append([float(x) for x in q[1:4]])
        elif q[0] == 'CHANNELS': ch.append(q[2:])
        elif q[0] == 'Frames:': n = int(q[1])
        elif q[0] == 'Frame': dt = float(q[2]); break
    D = np.array([[float(x) for x in l.split()] for l in it if l.strip()]); return names, par, np.array(off), ch, D, dt
def glob(path):
    """мировые повороты и места суставов в осях игры, метры"""
    names, par, off, ch, D, dt = read(path); G, P, k = [], [], 0; n = len(D)
    for i in range(len(names)):
        R = np.tile(np.eye(3), (n, 1, 1)); T = np.tile(off[i], (n, 1))
        for c in ch[i]:
            v = D[:, k]; k += 1
            if c.endswith('rotation'): R = R @ rot(c[0], np.radians(v))
            else: T = T.copy(); T[:, 'XYZ'.index(c[0])] = v + (0 if par[i] < 0 else off[i]['XYZ'.index(c[0])])
        if par[i] < 0: G.append(R); P.append(T)
        else: G.append(G[par[i]] @ R); P.append(P[par[i]] + (G[par[i]] @ T[..., None])[..., 0])
    Q = np.diag([-1.0, 1, -1]); I = {a: i for i, a in enumerate(names)}; F = CMU if 'LowerBack' in I else FROM; A = {}
    # поза покоя у каждого набора своя: доворачиваем наши кости до неё
    for k in J:
        if k[:-1] in ('arm', 'fore', 'leg', 'shin', 'foot'): c = {'arm': 'fore', 'fore': 'hand', 'leg': 'shin', 'shin': 'foot', 'foot': 'toe'}[k[:-1]] + k[-1]; A[k] = mrot(np.array([0, -0.447, -0.894]) if k[:-1] == 'foot' else np.array([0, -1.0, 0]), off[I[F[c]]] @ Q)
    for x in 'LR': A['hand' + x] = A['fore' + x]
    return {j: Q @ G[I[F[j]]] @ Q @ A.get(j, np.eye(3)) for j in J}, {j: P[I[F[j]]] @ Q * (0.056444 if F is CMU else 0.01) for j in J}, dt
def mrot(a, b): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def quat(M):
    m = M; t = np.trace(m, axis1=-2, axis2=-1); q = np.zeros(m.shape[:-2] + (4,)); c = np.stack([1 + m[..., 0, 0] - m[..., 1, 1] - m[..., 2, 2], 1 - m[..., 0, 0] + m[..., 1, 1] - m[..., 2, 2], 1 - m[..., 0, 0] - m[..., 1, 1] + m[..., 2, 2], 1 + t], -1); i = c.argmax(-1)
    a = [np.stack([c[..., 0], m[..., 0, 1] + m[..., 1, 0], m[..., 0, 2] + m[..., 2, 0], m[..., 2, 1] - m[..., 1, 2]], -1), np.stack([m[..., 0, 1] + m[..., 1, 0], c[..., 1], m[..., 1, 2] + m[..., 2, 1], m[..., 0, 2] - m[..., 2, 0]], -1), np.stack([m[..., 0, 2] + m[..., 2, 0], m[..., 1, 2] + m[..., 2, 1], c[..., 2], m[..., 1, 0] - m[..., 0, 1]], -1), np.stack([m[..., 2, 1] - m[..., 1, 2], m[..., 0, 2] - m[..., 2, 0], m[..., 1, 0] - m[..., 0, 1], c[..., 3]], -1)]
    for k in range(4): q[i == k] = a[k][i == k]
    return q / np.linalg.norm(q, axis=-1, keepdims=True)
def cont(q):
    for i in range(1, len(q)): s = (q[i] * q[i - 1]).sum(-1) < 0; q[i][s] *= -1
    return q
def nl(a, b, k): b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); q = a * (1 - k) + b * k; return q / np.linalg.norm(q, axis=-1, keepdims=True)

def prep(path):
    G, P, dt = glob(path); st = max(1, round(1 / 60 / dt)); G = {k: v[::st] for k, v in G.items()}; P = {k: v[::st] for k, v in P.items()}
    f = -(G['hips'][..., 2] + G['chest'][..., 2]); yaw = np.unwrap(np.arctan2(-f[:, 0], -f[:, 2])); ys = ndimage.gaussian_filter1d(yaw, 18); R = rot('Y', -ys); root = P['hips'].copy(); rs = np.stack([ndimage.gaussian_filter1d(root[:, i], 18) for i in range(3)], 1)
    g = {k: R @ G[k] for k in J}; L = [quat(g[k] if k == 'hips' else np.swapaxes(g[PAR[k]], -1, -2) @ g[k]) for k in J]; q = cont(np.stack(L, 1)); off = (R @ (root - rs)[..., None])[..., 0]; off[:, 1] = root[:, 1]
    loc = {k: (R @ (P[k] - root)[..., None])[..., 0] for k in J}; v = np.gradient(rs, 1 / 60, axis=0); vl = (R @ v[..., None])[..., 0]; return dict(q=q, off=off, loc=loc, v=vl, w=np.gradient(ys, 1 / 60), leg=np.median(root[:, 1]), feat=np.concatenate([loc[k] for k in ('handL', 'handR', 'footL', 'footR', 'head', 'foreL', 'foreR', 'shinL', 'shinR')], 1))

path = lambda f: f'{SRC}/{"cmu" if f[0].isdigit() else "style"}/{f}.bvh'
def loop(d, a, b, K=10):
    """кусок [a, b) без шва: хвост плавно переходит в то, что было перед началом"""
    q, o = d['q'][a:b].copy(), d['off'][a:b].copy(); K = min(K, a, (b - a) // 3)
    for k in range(K): t = (k + 1) / (K + 1); i = b - a - K + k; q[i] = nl(q[i], d['q'][a - K + k], t); o[i] = o[i] * (1 - t) + d['off'][a - K + k] * t
    return cont(q), o
CLIPS, BLOB = {}, bytearray()
def put(name, q, o, leg, n, **m):
    """n кадров, равномерно; смещение таза — доля длины ноги"""
    t = np.arange(n) * len(q) / n; i = t.astype(int); f = (t - i)[:, None, None]; j = (i + 1) % len(q); Q = nl(q[i], q[j], f); O = (o[i] * (1 - f[:, :, 0]) + o[j] * f[:, :, 0]); O = O.copy(); O[:, 1] -= leg; O /= leg; O[:, 0] -= O[:, 0].mean(); O[:, 2] -= O[:, 2].mean()
    a = len(BLOB); BLOB.extend(np.round(cont(Q) * 32000).astype(np.int16).tobytes()); BLOB.extend(np.round(np.clip(O, -1, 1) * 32000).astype(np.int16).tobytes()); CLIPS[name] = dict(o=a, n=n, **m)

def gait(name, file, want=None, cyc=2, side=0):
    """ровный прямой ход: два полных шага, начиная с левой ноги спереди"""
    d = prep(path(file)); fz = -d['loc']['footL'][:, 2] * (1 if side == 0 else 0) + d['loc']['footL'][:, 0] * -side; fz = ndimage.gaussian_filter1d(fz, 2); pk = [i for i in range(4, len(fz) - 1) if fz[i] == fz[max(0, i - 11):i + 12].max() and fz[i] > np.percentile(fz, 70)]; sp = np.hypot(d['v'][:, 0], d['v'][:, 2]); med = np.median(sp[sp > np.percentile(sp, 50)]) if want is None else want; best = None
    for a in range(len(pk) - cyc):
        i, j = pk[a], pk[a + cyc]
        if i < 4 or not (20 if cyc == 1 else 24) * cyc < j - i < 90 * cyc: continue
        step = np.diff(pk[a:a + cyc + 1]); c = np.abs(d['feat'][i] - d['feat'][j]).mean() * 6 + np.abs(d['w'][i:j]).mean() * 0.7 + np.abs(sp[i:j].mean() - med) * 1.0 + sp[i:j].std() * 0.8 + step.std() / step.mean() * 0.8
        if best is None or c < best[0]: best = (c, i, j)
    c, i, j = best; q, o = loop(d, i, j, 12); v = sp[i:j].mean(); dist = v * (j - i) / 60; put(name, q, o, d['leg'], max(20, round((j - i) / 2)), cyc=cyc, stride=round(dist / cyc / d['leg'], 4), sec=round((j - i) / 60, 3), kind='gait'); print(f'{name:12s} цена {c:.3f} цикл {dist / cyc:.2f} м, {v:.2f} м/с, {(j - i) / 60:.2f} с, нога {d["leg"]:.2f}')
SWAP = [J.index(k[:-1] + {'L': 'R', 'R': 'L'}[k[-1]]) if k[-1] in 'LR' and k not in ('hips',) else i for i, k in enumerate(J)]
def mir(q, o): return q[:, SWAP] * np.array([1, -1, -1, 1]), o * np.array([-1, 1, 1])
def half(name, file):
    """короткая запись бега: полшага и его зеркало"""
    d = prep(path(file)); l, g = (ndimage.gaussian_filter1d(-d['loc'][k][:, 2], 1.5) for k in ('footL', 'footR')); n = len(l); pk = lambda f: [i for i in range(3, n - 1) if f[i] == f[max(0, i - 9):i + 10].max()]; mq, mo = mir(d['q'], d['off']); best = None; sp = np.hypot(d['v'][:, 0], d['v'][:, 2])
    for i in pk(l):
        for j in pk(g):
            if not 11 <= j - i <= 28: continue
            c = 1 - np.abs((d['q'][j] * mq[i]).sum(-1)).mean() + d['off'][i:j, 1].std() * 0
            if best is None or c < best[0]: best = (c, i, j)
    c, i, j = best; K = min(6, i); q, o = d['q'][i:j].copy(), d['off'][i:j].copy()
    for k in range(K): t = (k + 1) / (K + 1); a = j - i - K + k; q[a] = nl(q[a], mq[i - K + k], t); o[a] = o[a] * (1 - t) + mo[i - K + k] * t
    q2, o2 = mir(q, o); v = sp[i:j].mean(); dist = 2 * v * (j - i) / 60; put(name, cont(np.concatenate([q, q2])), np.concatenate([o, o2]), d['leg'], max(20, j - i), cyc=1, stride=round(dist / d['leg'], 4), sec=round((j - i) / 30, 3), kind='gait'); print(f'{name:12s} цена {c:.4f} цикл {dist:.2f} м, {v:.2f} м/с, {(j - i) / 30:.2f} с, нога {d["leg"]:.2f} зеркало')
def shot(name, file, a, b, fps=30):
    d = prep(path(file)); i, j = int(a * 60), min(len(d['q']), int(b * 60)); put(name, d['q'][i:j], d['off'][i:j], d['leg'], round((j - i) / 60 * fps), sec=round((j - i) / 60, 3), kind='shot'); print(f'{name:12s} {len(d["q"]) / 60:.1f} с всего, взято {(j - i) / 60:.1f}')
def idle(name, file, lo=5.0, hi=10.0):
    d = prep(path(file)); n = len(d['q']); F = d['feat']; V = np.gradient(F, axis=0) * 6; X = np.concatenate([F, V], 1)[::4]; m = len(X); best = None; sp = np.hypot(d['v'][:, 0], d['v'][:, 2])[::4]
    lo = min(lo, max(1.0, (m - 14) / 15 * 0.8))
    for a in range(8, m - int(lo * 15), 2):
        for b in range(a + int(lo * 15), min(m - 3, a + int(hi * 15)), 2):
            c = np.abs(X[a] - X[b]).mean() + sp[a:b].mean() * 0.4 - (b - a) * 0.00004
            if best is None or c < best[0]: best = (c, a * 4, b * 4)
    c, i, j = best; q, o = loop(d, i, j, 24); put(name, q, o, d['leg'], round((j - i) / 60 * 20), sec=round((j - i) / 60, 3), kind='idle'); print(f'{name:12s} цена {c:.3f}, {(j - i) / 60:.1f} с')

if __name__ == '__main__':
    for n, f, w in (('walk', 'Neutral_FW', None), ('jog', '35_22', None), ('walkFast', '07_01', None), ('back', 'Neutral_BW', None), ('walkPocket', 'HandsInPockets_FW', None), ('walkPhone', 'OnPhoneRight_FW', None), ('walkRush', 'Rushed_FW', None), ('walkStrut', 'Strutting_FW', None), ('walkProud', 'Proud_FW', None), ('walkOld', 'Old_FW', None), ('walkHeavy', 'Heavyset_FW', None), ('walkDrunk', 'Drunk_FW', None), ('walkSad', 'Depressed_FW', None), ('walkLady', 'GracefulArms_FW', None), ('walkHips', 'WiggleHips_FW', None), ('walkAngry', 'Angry_FW', None), ('walkCop', 'ArmsBehindBack_FW', None), ('walkFold', 'ArmsFolded_FW', None), ('walkSwing', 'SwingShoulders_FW', None), ('walkLook', 'Followed_FW', None), ('walkLimp', 'LimpLeft_FW', None), ('crouch', 'Crouched_FW', None), ('walkHappy', 'Elated_FW', None)): gait(n, f, w, 1 if f[0].isdigit() else 2)
    half('sprint', '16_45')
    for n, f in (('idle', 'Neutral_ID'), ('idlePocket', 'HandsInPockets_ID'), ('idlePhone', 'OnPhoneRight_ID'), ('idleFold', 'ArmsFolded_ID'), ('idleProud', 'Proud_ID'), ('idleOld', 'Old_ID'), ('idleHeavy', 'Heavyset_ID'), ('idleDrunk', 'Drunk_ID'), ('idleSad', 'Depressed_ID'), ('idleLook', 'Followed_ID'), ('idleAngry', 'Angry_ID'), ('idleHips', 'Akimbo_ID'), ('idleCop', 'ArmsBehindBack_ID'), ('idleCrouch', 'Crouched_ID'), ('idleWave', 'Waving_ID'), ('idleHappy', 'Elated_ID'), ('idleLady', 'GracefulArms_ID'), ('smoke', '80_28'), ('argue', '80_48'), ('cold', '80_41'), ('laugh', '80_44'), ('film', '79_78'), ('call', '79_36'), ('drink', '80_40'), ('eat', '80_24'), ('sweep', '79_55'), ('box', '80_10'), ('dance', '60_08'), ('dance2', '55_02'), ('cheer', '80_43'), ('traffic', '13_26'), ('search', '77_08')): idle(n, f)
    for n, f, a, b in (('punch', '02_05', 0, 99), ('pick', '80_08', 0, 99), ('getup', '77_17', 0, 99), ('give', '80_06', 0, 99)): shot(n, f, a, b)
    open(f'{OUT}/anim.bin', 'wb').write(BLOB); json.dump(dict(joints=J, clips=CLIPS), open(f'{OUT}/anim.json', 'w'), separators=(',', ':')); print('итого', len(CLIPS), 'движений', round(len(BLOB) / 1e6, 2), 'МБ')
