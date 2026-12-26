# Прыжки: CMU Graphics Lab Motion Capture Database, актёры 16 (с места) и 127 (перепрыгивает на бегу). Дописывает движения jump… в готовые anim.bin и anim.json, остальные не трогает.
#   python build_jump.py <папка с 16_03.bvh и 127_25.bvh> <../../assets/people>
# Высоту в игре считает физика, поэтому из записи берутся только повороты. a и b — доли клипа, где ноги отрываются от земли и касаются её снова. …M — то же с другой ноги
import sys, os, json, importlib.util, numpy as np
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); SRC, OUT = sys.argv[1], sys.argv[2]
sys.argv = ['x', SRC, OUT]; sp = importlib.util.spec_from_file_location('ba', f'{HERE}/build_anim.py'); ba = importlib.util.module_from_spec(sp); sp.loader.exec_module(ba)
TAKES = (('jumpUp', '16_03', 0.30, 0.62, False), ('jumpRun', '127_25', 0.22, 0.40, True))  # имя, запись, секунд до отрыва и после касания, на бегу
meta = json.load(open(f'{OUT}/anim.json')); blob = bytearray(open(f'{OUT}/anim.bin', 'rb').read()); old = [k for k in meta['clips'] if k.startswith('jump')]
if old: blob = blob[:min(meta['clips'][k]['o'] for k in old)]; [meta['clips'].pop(k) for k in old]
flip = [ba.J.index(k[:-1] + {'L': 'R', 'R': 'L'}[k[-1]]) if k[-1] in 'LR' and k not in ('hips',) else i for i, k in enumerate(ba.J)]
def put(name, q, **o): blob.extend(np.round(q * 32000).astype(np.int16).tobytes()); blob.extend(np.zeros((len(q), 3), np.int16).tobytes()); meta['clips'][name] = dict(o=len(blob) - len(q) * (len(ba.J) * 8 + 6), n=len(q), kind='jump', **o)
for name, f, pre, post, run in TAKES:
    G, P, dt = ba.glob(f'{SRC}/{f}.bvh'); toe = np.minimum(P['toeL'][:, 1], P['toeR'][:, 1]); gr = np.percentile(toe, 8); air = toe > gr + 0.055; d = np.diff(np.r_[0, air.astype(int), 0]); A, B = np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]; k = np.argmax(B - A); t0, t1 = A[k], B[k]
    st = max(1, round(1 / 30 / dt)); i0, i1 = max(0, t0 - round(pre / dt)), min(len(toe) - 1, t1 + round(post / dt)); ix = np.arange(i0, i1 + 1, st)
    v = P['hips'][t1] - P['hips'][t0] if run else -(G['hips'][t0:t1, :, 2] + G['chest'][t0:t1, :, 2]).mean(0); R = ba.rot('Y', np.array([-np.arctan2(-v[0], -v[2])]))
    G = {k: ndimage.gaussian_filter1d(v, 1.4, axis=0)[ix] for k, v in G.items()}; G = {k: np.linalg.svd(v) for k, v in G.items()}; G = {k: u @ vt for k, (u, s, vt) in G.items()}; g = {k: R @ G[k] for k in ba.J}
    q = ba.cont(np.stack([ba.quat(g[k] if k == 'hips' else np.swapaxes(g[ba.PAR[k]], -1, -2) @ g[k]) for k in ba.J], 1)); n = len(ix); o = dict(sec=round((ix[-1] - ix[0]) * dt, 3), a=round((t0 - i0) / st / n, 4), b=round((t1 - i0) / st / n, 4)); put(name, q, **o)
    if run: put(name + 'M', ba.cont(q[:, flip] * [1, -1, -1, 1]), **o)  # зеркально: другая нога впереди
    fL, fR = P['toeL'][t1, 1], P['toeR'][t1, 1]; print(f'{name:8s} {n} кадров, {o["sec"]} с, полёт {(t1 - t0) * dt:.2f} с, доли {o["a"]}–{o["b"]}, касается первой', 'левая' if fL < fR else 'правая')
open(f'{OUT}/anim.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/anim.json', 'w'), separators=(',', ':')); print('итого', len(meta['clips']), 'движений', round(len(blob) / 1e6, 2), 'МБ')
