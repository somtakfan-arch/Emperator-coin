# У одного готового лица (mindfront_aksel) на картинке кожи подбит глаз: чёрное пятно было видно издалека. Закрываем здоровой половиной.
# Запуск: python skinfix.py <исходная картинка> <куда>
import sys, numpy as np
from PIL import Image
from scipy import ndimage
im = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(im).astype(float); S = []
for c in range(1380, 1440): x = c - np.arange(560, 700); S.append((np.abs(a[100:240, 560:700] - a[100:240][:, x]).mean(), c))  # ищем ось лица
c = min(S)[1]; y, x = np.mgrid[0:1024, 0:2048]; m = np.clip(1 - np.maximum(np.abs(x - 592) / 128.0, np.abs(y - 318) / 92.0), 0, 1); m = ndimage.gaussian_filter(np.clip(m * 5, 0, 1), 6)[..., None]; o = a * (1 - m) + a[:, np.clip(c - np.arange(2048), 0, 2047)] * m
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(sys.argv[2], quality=92, method=5)
