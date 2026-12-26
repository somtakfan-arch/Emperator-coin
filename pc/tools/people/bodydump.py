# Голое тело MakeHuman для примерки: точки в позе лепки, треугольники, веса костей. Нужно sew.py, чтобы ткань было на что надевать.
# BLENDER_USER_RESOURCES=<папка с MPFB> python bodydump.py [куда], по умолчанию body.npz рядом
import sys, os, re, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhfit import *; from skel import *
here = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(here, 'build_people.py'), encoding='utf-8').read(); BODY = eval(re.search(r'^BODY = (.*)$', src, re.M).group(1)); out = {}
for sx in 'mf':
    clean(); b, V = base(BODY[sx]); F, U = topo(b); names, W = rig_weights(len(V)); C = collapse(names, W)[:13380]; i = np.argsort(-C, 1)[:, :6]; w = np.take_along_axis(C, i, 1); w /= w.sum(1, keepdims=True)
    use = np.unique(F); at = np.full(13380, -1); at[use] = np.arange(len(use)); out |= {f'{sx}_p': np.round(V[use] * 16000).astype(np.int16), f'{sx}_ix': at[F].astype(np.uint16), f'{sx}_i': i[use].astype(np.uint8), f'{sx}_w': np.round(w[use] * 255).astype(np.uint8)}; print(sx, 'точек', len(use), 'треугольников', len(F), 'рост', V[use, 1].max().round(3))
f = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'body.npz'); np.savez_compressed(f, **out); print(f, os.path.getsize(f) // 1024, 'КБ')
