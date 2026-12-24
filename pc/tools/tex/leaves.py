# Густая веточка для крон ПК-версии: из одной готовой ветки каждой породы складываем пучок. Дальние листья темнее, ближние светлее.
# Запуск: python leaves.py <leaves.webp телефонной версии> <куда>
import sys, math, numpy as np
from PIL import Image
src = Image.open(sys.argv[1]).convert('RGBA'); N = 512; out = Image.new('RGBA', (N * 2, N * 2)); rng = np.random.default_rng(11)
def grade(im, k, sat, warm):
    a = np.asarray(im).astype(np.float32) / 255; c = (a[..., :3] ** 2.2); l = c @ np.array([0.3, 0.6, 0.1]); c = l[..., None] + (c - l[..., None]) * sat; c = c * k * np.array([1 + warm, 1, 1 - warm]); a[..., :3] = np.clip(c, 0, 1) ** (1 / 2.2); return Image.fromarray((a * 255 + 0.5).astype(np.uint8), 'RGBA')
#        порода: место в картинке, сколько веток в пучке, размах, размер, насыщенность
for (cx, cy), n, spread, size, sat, up in (((0, 0), 9, 62, 0.62, 0.72, 1), ((1, 0), 5, 26, 0.86, 0.75, 1), ((0, 1), 10, 58, 0.66, 0.74, 1), ((1, 1), 8, 60, 0.60, 0.72, 1)):
    b = src.crop((cx * N, cy * N, cx * N + N, cy * N + N)); C = Image.new('RGBA', (N, N))
    for i in range(n):
        t = i / (n - 1); k = 0.42 + 0.68 * t; s = size * rng.uniform(0.85, 1.12); w = int(N * s); q = grade(b, k * rng.uniform(0.92, 1.08), sat, rng.uniform(-0.04, 0.09)).resize((w, w), Image.LANCZOS); a = (rng.uniform(-1, 1) if i else 0) * spread
        P = Image.new('RGBA', (N * 2, N * 2)); P.paste(q, (N - w // 2, N - int(w * 0.98))); P = P.rotate(a, Image.BICUBIC, center=(N, N)); r = rng.uniform(0, 0.16) * N; dx, dy = rng.uniform(-0.12, 0.12) * N, -r + 0.02 * N; L = P.crop((int(N * 0.5 - dx), int(N * 0.03 - dy), int(N * 1.5 - dx), int(N * 1.03 - dy))); C.alpha_composite(L)
    a = np.asarray(C).astype(np.float32); y, x = np.mgrid[0:N, 0:N]; e = np.minimum.reduce([x, y, N - 1 - x, N - 1 - y]) / 10.0; a[..., 3] *= np.clip(e, 0, 1)
    # цвет под прозрачным: иначе в уменьшенных копиях лезет тёмная кайма
    from scipy import ndimage
    m = a[..., 3] > 40; idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); a[..., :3] = a[idx[0], idx[1]][..., :3]; out.paste(Image.fromarray(a.astype(np.uint8), 'RGBA'), (cx * N, cy * N))
out.save(sys.argv[2], quality=90, method=5, exact=True)
