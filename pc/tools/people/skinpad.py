"""Края кожи: python skinpad.py ПАПКА_people

За краем выкройки в текстурах кожи лежал чужой цвет, и на швах (щиколотка, запястье, шея) издали проступала светлая ниточка.
Всё, что за краем, закрашиваем цветом ближайшей кожи. Меняет только картинки skin/*.webp и skinn.webp, повторный запуск безвреден."""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import Bin
from PIL import Image, ImageDraw
from scipy import ndimage
W, H = 2048, 1024

def used(b, sx):
    m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
    for pid, p in b.P.items():
        if pid[0] != sx or p['mat'] != 'skin': continue
        g = b.get(pid, 0); q = np.c_[g['uv'][:, 0] * W - 0.5, (1 - g['uv'][:, 1]) * H - 0.5]
        for t in g['ix']: d.polygon([tuple(q[i]) for i in t], fill=255, outline=255)
    return np.asarray(m) > 0
def fill(a, on):
    # самый край выкройки (две точки) тоже подмешан чужим цветом: берём цвет чуть глубже. Тонкие островки не трогаем
    core = ndimage.binary_erosion(on, iterations=2); thin = on & (ndimage.distance_transform_edt(~core) > 4); lab, n = ndimage.label(thin); big = np.r_[False, np.bincount(lab.reshape(-1))[1:] > 80] if n else np.zeros(1, bool); on = core | big[lab]; d, i = ndimage.distance_transform_edt(~on, return_indices=True); near = a[i[0], i[1]].astype(np.float32); far = np.stack([ndimage.gaussian_filter(near[..., c], 9) for c in range(a.shape[2])], 2); k = np.clip((d - 6) / 18, 0, 1)[..., None]; return np.where(on[..., None], a, near * (1 - k) + far * k)
def main(d):
    b = Bin(d); M = {sx: used(b, sx) for sx in 'mf'}; L = b.M['layers']['skin']; sex = {L[p['layer']]: pid[0] for pid, p in b.P.items() if p['slot'] == 'head'}
    for nm in L:
        f = f'{d}/skin/{nm}.webp'; a = np.asarray(Image.open(f).convert('RGB'), np.float32); on = M[sex[nm]]; e = ndimage.binary_dilation(on, iterations=4) & ~on; q = fill(a, on); print(nm, 'чужой цвет у края, в среднем', round(float(np.abs(a - q)[e].mean()), 1), 'худшие', round(float(np.percentile(np.abs(a - q)[e].mean(1), 99)), 1)); Image.fromarray(np.clip(q + 0.5, 0, 255).astype(np.uint8)).save(f, quality=94, method=5)
    f = f'{d}/skinn.webp'; a = np.asarray(Image.open(f).convert('RGBA'), np.float32); q = fill(a, M['m'] | M['f']); Image.fromarray(np.clip(q + 0.5, 0, 255).astype(np.uint8)).save(f, quality=93, method=5, exact=True)
if __name__ == '__main__': main(sys.argv[1])
