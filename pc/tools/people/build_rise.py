# Встаёт с земли: CMU Graphics Lab Motion Capture Database, актёр 140. Дописывает движения rise… в готовые anim.bin и anim.json, остальные не трогает.
#   python build_rise.py <папка с 140_*.bvh> <../../assets/people>
# Поворот таза хранится целиком относительно того, куда человек смотрит, когда уже встал, а место таза — относительно того, где он встал (вдвое сжато: ps = 2)
import sys, os, json, importlib.util, numpy as np
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); SRC, OUT = sys.argv[1], sys.argv[2]
sys.argv = ['x', SRC, OUT]; sp = importlib.util.spec_from_file_location('ba', f'{HERE}/build_anim.py'); ba = importlib.util.module_from_spec(sp); sp.loader.exec_module(ba)
TAKES = (('riseFront', '140_01', 1.0, 4.6, 0), ('riseFront2', '140_02', 2.0, 5.25, 0), ('riseBack', '140_08', 1.0, 5.5, 1), ('riseBack2', '140_09', 0.5, 4.75, 1))
meta = json.load(open(f'{OUT}/anim.json')); blob = bytearray(open(f'{OUT}/anim.bin', 'rb').read()); old = [k for k in meta['clips'] if k.startswith('rise')]
if old: blob = blob[:min(meta['clips'][k]['o'] for k in old)]; [meta['clips'].pop(k) for k in old]
for name, f, a, b, back in TAKES:
    G, P, dt = ba.glob(f'{SRC}/{f}.bvh'); n3 = lambda a, b: float(np.linalg.norm(P[a][0] - P[b][0])); leg = n3('legL', 'shinL') + n3('shinL', 'footL') + 0.075 + float(np.max(np.median(P['hips'][-60:] - P['legL'][-60:], axis=0)[1])); st = max(1, round(1 / 30 / dt)); i0, i1 = int(a / dt), min(len(P['hips']) - 1, int(b / dt)); ix = np.arange(i0, i1, st)
    tail = slice(max(i0, i1 - 24), i1); fw = -(G['hips'][tail][:, :, 2] + G['chest'][tail][:, :, 2]).mean(0); yaw = np.arctan2(-fw[0], -fw[2]); R = ba.rot('Y', np.array([-yaw]))
    G = {k: ndimage.gaussian_filter1d(v, 1.2, axis=0)[ix] for k, v in G.items()}; G = {k: np.linalg.svd(v) for k, v in G.items()}; G = {k: u @ vt for k, (u, s, vt) in G.items()}; root = ndimage.gaussian_filter1d(P['hips'], 1.2, axis=0)[ix]; end = P['hips'][tail].mean(0)
    g = {k: R @ G[k] for k in ba.J}; q = ba.cont(np.stack([ba.quat(g[k] if k == 'hips' else np.swapaxes(g[ba.PAR[k]], -1, -2) @ g[k]) for k in ba.J], 1)); o = (R @ (root - end)[..., None])[..., 0]; o[:, 1] = root[:, 1] - leg; o /= leg * 2
    at = len(blob); blob.extend(np.round(q * 32000).astype(np.int16).tobytes()); blob.extend(np.round(np.clip(o, -1, 1) * 32000).astype(np.int16).tobytes()); meta['clips'][name] = dict(o=at, n=len(ix), sec=round(b - a, 3), kind='rise', ps=2, back=back)
    print(f'{name:11s} {len(ix)} кадров, {b - a:.2f} с, нога {leg:.2f}, таз {root[0][1]:.2f} → {root[-1][1]:.2f}, сдвиг {np.hypot(*(o[0] * leg * 2)[[0, 2]]):.2f} м')
open(f'{OUT}/anim.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/anim.json', 'w'), separators=(',', ':')); print('итого', len(meta['clips']), 'движений', round(len(blob) / 1e6, 2), 'МБ')
