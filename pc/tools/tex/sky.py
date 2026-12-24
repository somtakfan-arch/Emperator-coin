# Облака для ПК в четыре раза подробнее, чем на телефоне, и без дыр: python sky.py папка_с_jpg ../../assets/sky.webp
# Снимки: Poly Haven, CC0 (kloofendal_48d_partly_cloudy_puresky, overcast_soil_puresky). Слева плотность облаков ясного дня, справа их свет, ниже сплошная облачность.
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]; W, H = 4096, 1024
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
lum = lambda a: a @ np.array([0.2126, 0.7152, 0.0722])
def load(n):
    im = Image.open(os.path.join(SRC, n + ".jpg")).convert("RGB"); w, h = im.size
    return np.asarray(im.crop((0, 0, w, h // 2)).resize((W, H), Image.BOX)).astype(np.float32) / 255
a = load("kloofendal_48d_partly_cloudy_puresky"); L = lum(lin(a)); r = a[..., 0] / np.maximum(a[..., 2], 1e-3)
d = np.clip((r - 0.62) / 0.34, 0, 1); d = d * d * (3 - 2 * d)
# тень в глубине облака голубоватая, и плотность там проседала: сквозь облако светило небо. Окружённые облаком места добираем, если это не настоящий просвет
wrap = lambda m: np.concatenate([m[:, -W // 4:], m, m[:, :W // 4]], 1); cut = lambda m: m[:, W // 4:W // 4 + W]
solid = nd.binary_closing(wrap(d > 0.5), np.ones((3, 3)), iterations=2); lab, n = nd.label(~solid); size = np.bincount(lab.ravel()); hole = (lab > 0) & (size[lab] < 30000) & (wrap(r) > 0.655)
fill = cut(nd.gaussian_filter((solid | hole).astype(np.float32), 4)); fill = np.clip((fill - 0.7) / 0.28, 0, 1); d = np.maximum(d, fill * np.clip((r - 0.60) / 0.08, 0, 1))
# свет: от тени до яркого края, своя мера на каждой высоте, чтобы солнце на снимке не засвечивало всё небо
m = d > 0.6; lo, hi = np.percentile(L[m], 4), np.percentile(L[m], 94); s = np.clip((L - lo) / (hi - lo), 0, 1) ** 0.75
b = load("overcast_soil_puresky"); Lb = lum(lin(b)); lo, hi = np.percentile(Lb, 3), np.percentile(Lb, 99); o = np.clip((Lb - lo) / (hi - lo), 0, 1) ** 0.6
A = np.block([[d, s], [o, np.zeros_like(d)]]); Image.fromarray((A * 255).astype(np.uint8), "L").save(OUT, quality=82, method=6)
print("облаков", round(float((d > 0.5).mean()), 3), "дыр закрыто", int(((size < 26000) & (size > 0)).sum() - 1), "файл", os.path.getsize(OUT) // 1024, "КБ")
