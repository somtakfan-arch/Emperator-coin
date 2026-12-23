# Текстуры ПК-версии: те же материалы, что в телефонной, вдвое крупнее. python3 pack.py <исходники 2K> - ../../game/tex
#   python3 -I pack.py <папка с исходниками> <папка с панорамами> <куда класть, обычно ../../tex>
# На каждый материал два файла WebP:
#   имя.webp   — цвет. У слоёв с настройкой gray это множитель к цвету из игры (0.5 = без изменений)
#   имя_n.webp — серый лист 2×2: наклон по x, наклон по y, шероховатость, высота
import sys, os, json, math, importlib.util
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "games", "hapuga", "tools", "tex")
sp = importlib.util.spec_from_file_location("manifest", os.path.join(here, "manifest.py")); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
RAW, HDR, OUT = sys.argv[1:4]
ONLY = set(sys.argv[4:])
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def lin(a): return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
def lum(a): return a @ np.array([0.2126, 0.7152, 0.0722])
def load(p, mode, n):
    im = Image.open(p).convert(mode)
    if im.width == im.height * 2:  # ячейка 2:1 — повторяем по высоте
        t = Image.new(mode, (im.width, im.width)); t.paste(im, (0, 0)); t.paste(im, (0, im.height)); im = t
    if im.size != (n, n): im = im.resize((n, n), Image.BOX if im.width % n == 0 else Image.LANCZOS)
    return np.asarray(im, dtype=np.float64) / 255
def blur(a, sig):  # размытие по кругу, чтобы края сходились
    n, m = a.shape[:2]
    fy = np.fft.fftfreq(n)[:, None]; fx = np.fft.fftfreq(m)[None, :]
    k = np.exp(-2 * (math.pi * sig) ** 2 * (fx ** 2 + fy ** 2))
    if a.ndim == 2: return np.real(np.fft.ifft2(np.fft.fft2(a) * k))
    return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[..., c]) * k)) for c in range(a.shape[2])], -1)
def fit(im, path, q, cap):  # качество снижаем, пока файл не влезет в предел: игра идёт по мобильной сети
    while True:
        im.save(path, quality=q, method=6)
        if os.path.getsize(path) <= cap or q <= 40: return
        q -= 6
def save_rgb(a, name, q=78):
    cap = 1_100_000 if a.shape[0] > 1024 else 420_000; q += 4
    fit(Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB"), os.path.join(OUT, name + ".webp"), q, cap)
def save_quad(nx, ny, r, h, name, q=76):
    A = np.block([[nx, ny], [r, h]])
    fit(Image.fromarray((np.clip(A, 0, 1) * 255 + 0.5).astype(np.uint8), "L"), os.path.join(OUT, name + "_n.webp"), q + 4, 800_000)

meta = {}
def material(group, name, src, aid, metres, px, o):
    px *= 2; d = os.path.join(RAW, src + "_" + aid)
    c = lin(load(os.path.join(d, "c.jpg"), "RGB", px))
    ao = load(os.path.join(d, "ao.jpg"), "L", px) if os.path.exists(os.path.join(d, "ao.jpg")) else np.ones((px, px))
    c = c * (0.45 + 0.55 * ao[..., None])
    # крупные пятна убираем: по ним глаз ловит повтор
    fl = o.get("flat", 0.75)
    if fl:
        b = blur(c, px / 7); m = c.mean((0, 1))
        c = c * ((1 - fl) + fl * m / np.maximum(b, m * 0.25))
    m = c.mean((0, 1))
    if "gray" in o:
        g = o["gray"]
        ratio = c / m
        L = lum(c) / lum(m)
        ratio = ratio * (1 - g) + L[..., None] * g
        ratio = ratio / lum(ratio).mean()
        save_rgb(ratio * 0.5, name, 76 if px > 256 else 82)
    else:
        L = lum(c)[..., None]
        c = (L + (c - L) * o.get("sat", 1)) * np.array(o.get("hue", (1, 1, 1)))
        if "tone" in o: c = c * (lin(np.array(o["tone"])) / lum(c).mean())
        save_rgb(srgb(c), name, 74 if px > 512 else 77)
    n = min(px, 1024)
    N = load(os.path.join(d, "n.jpg"), "RGB", n)
    R = load(os.path.join(d, "r.jpg"), "L", n)
    H = load(os.path.join(d, "h.jpg"), "L", n) if os.path.exists(os.path.join(d, "h.jpg")) else np.full((n, n), 0.5)
    lo, hi = np.percentile(H, 1), np.percentile(H, 99)
    H = np.clip((H - lo) / max(hi - lo, 1e-3), 0, 1)
    save_quad(N[..., 0], N[..., 1], R, H, name)
    meta[name] = dict(m=metres)

def fbm(n, beta, seed, stretch=(1, 1)):  # бесшовный шум: случайные фазы, спад по частоте
    g = np.random.default_rng(seed)
    fy = np.fft.fftfreq(n)[:, None] * n * stretch[1]; fx = np.fft.fftfreq(n)[None, :] * n * stretch[0]
    k = np.sqrt(fx ** 2 + fy ** 2); k[0, 0] = 1
    A = k ** (-beta / 2); A[0, 0] = 0
    f = np.real(np.fft.ifft2(np.fft.fft2(g.standard_normal((n, n))) * A))
    r = np.argsort(np.argsort(f.ravel())).reshape(f.shape) / f.size  # ровное распределение 0..1
    return r

def noise():
    n = 512
    big = fbm(n, 3.2, 1)
    # подтёки: полосы вниз, разной ширины
    st = fbm(n, 1.6, 2, (1, 9)); st = np.clip((st - 0.35) / 0.65, 0, 1) ** 1.5
    blot = fbm(n, 2.4, 3); blot = np.clip((blot - 0.62) / 0.25, 0, 1)
    fine = fbm(n, 1.2, 4)
    save_quad(big, st, blot, fine, "noise", 80)

def water():
    n = 512; g = np.random.default_rng(5)
    H = np.zeros((n, n)); y, x = np.mgrid[0:n, 0:n] / n * 2 * math.pi
    for i in range(170):
        k = int(2 + 46 * g.random() ** 1.7); a = g.normal(0.35, 0.75)
        kx, ky = round(k * math.cos(a)), round(k * math.sin(a))
        kk = math.hypot(kx, ky) or 1
        p = np.sin(kx * x + ky * y + g.random() * 6.3)
        H += (1 - np.abs(p)) ** 1.6 / kk ** 1.15 if i % 3 == 0 else p * 0.5 / kk ** 1.15
    H = (H - H.mean()) / H.std()
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)); gy = (np.roll(H, 1, 0) - np.roll(H, -1, 0))
    s = 0.33 / np.percentile(np.abs(gx), 95)
    save_quad(0.5 - gx * s * 0.5 * 1.4, 0.5 - gy * s * 0.5 * 1.4, np.zeros((n, n)), np.clip(H * 0.16 + 0.5, 0, 1), "water", 80)

def skin_hair():
    n = 256
    # кожа: поры, складочки, лёгкий румянец пятнами
    f = fbm(n, 0.4, 11); m = fbm(n, 2.6, 12)
    H = blur((f > 0.86).astype(float), 1.1); H = H / H.max()
    cells = blur(fbm(n, 0.1, 13), 2.0); cells = (cells - cells.min()) / np.ptp(cells)
    h = 0.6 * (1 - H) + 0.4 * cells
    col = np.stack([1 + 0.10 * (m - 0.5), 1 - 0.06 * (m - 0.5), 1 - 0.08 * (m - 0.5)], -1) * (0.93 + 0.11 * h)[..., None]
    save_rgb(col / lum(col).mean() * 0.5, "skin", 84)
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, 1, 0) - np.roll(h, -1, 0)
    save_quad(0.5 - gx * 1.1, 0.5 - gy * 1.1, 0.5 + 0.14 * (cells - 0.5), h, "skin", 82)
    # волосы: пряди сверху вниз
    s = fbm(n, 1.3, 14, (1, 14)); t = fbm(n, 2.0, 15, (1, 5)); h = 0.6 * s + 0.4 * t
    save_rgb(np.repeat((0.24 + 0.52 * h)[..., None], 3, -1), "hair", 82)
    gx = np.roll(h, -1, 1) - np.roll(h, 1, 1)
    save_quad(0.5 - gx * 1.6, np.full((n, n), 0.5), 0.42 + 0.3 * (1 - h), h, "hair", 82)

# ───────── листва: ветки, собранные из фотографий листьев ─────────
def leaves(aid, thr=0.5):
    d = os.path.join(RAW, "acg_" + aid)
    c = Image.open(os.path.join(d, "c.jpg")).convert("RGB"); o = np.asarray(Image.open(os.path.join(d, "o.jpg")).convert("L"))
    m = o > 128; lab = np.zeros(m.shape, int); out = []; cur = 0
    small = m[::4, ::4]; L = np.zeros(small.shape, int)
    for y in range(small.shape[0]):
        for x in range(small.shape[1]):
            if small[y, x] and not L[y, x]:
                cur += 1; st = [(y, x)]; L[y, x] = cur; bb = [y, y, x, x]; cnt = 0
                while st:
                    a, b = st.pop(); cnt += 1
                    bb = [min(bb[0], a), max(bb[1], a), min(bb[2], b), max(bb[3], b)]
                    for q, w in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= q < small.shape[0] and 0 <= w < small.shape[1] and small[q, w] and not L[q, w]: L[q, w] = cur; st.append((q, w))
                if cnt < 250: continue
                box = (max(0, bb[2] * 4 - 4), max(0, bb[0] * 4 - 4), bb[3] * 4 + 8, bb[1] * 4 + 8)
                im = c.crop(box).convert("RGBA"); im.putalpha(Image.fromarray(o).crop(box)); out.append(im)
    return out
def upright(im, side):  # черешок вниз
    return {"down": im, "right": im.rotate(90, expand=True), "left": im.rotate(-90, expand=True), "up": im.rotate(180, expand=True)}[side]
def paint(im, k, tint=(1, 1, 1)):
    a = np.asarray(im).astype(float); a[..., :3] = np.clip(a[..., :3] * k * np.array(tint), 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")
def branch(ls, size, seed, leaf, nTw, per, tint):
    S = 2 * size; g = np.random.default_rng(seed)
    C = Image.new("RGBA", (S, S), (0, 0, 0, 0)); root = (S / 2, S * 0.98)
    tw = []
    for i in range(nTw):
        t = (i + 0.5) / nTw; a = math.pi * (0.10 + 0.80 * t) + g.normal(0, 0.09); ln = S * (0.52 + 0.40 * math.sin(math.pi * t)) * g.uniform(0.85, 1.05)
        tw.append((a, ln))
    items = []; lines = []
    for a, ln in tw:
        bend = g.normal(0, 0.25); line = [root]
        for j in range(1, 9):
            q = j / 8 * 0.97; aa = a + bend * q; line.append((root[0] + math.cos(aa) * ln * q, root[1] - math.sin(aa) * ln * q))
        lines.append(line)
        for j in range(per):
            q = 0.16 + 0.84 * (j + g.random()) / per; aa = a + bend * q
            x = root[0] + math.cos(aa) * ln * q; y = root[1] - math.sin(aa) * ln * q
            sd = 1 if j % 2 else -1
            items.append((x + g.normal(0, S * 0.012), y, math.degrees(aa) - 90 + sd * g.uniform(18, 75), g.uniform(0.72, 1.12) * (1.05 - 0.3 * abs(q - 0.55)), g.random()))
    g.shuffle(items)
    dr = ImageDraw.Draw(C)
    for line in lines: dr.line(line, fill=(70, 56, 40, 255), width=int(S / 170), joint="curve")
    n = len(items)
    for i, (x, y, rot, sc, r) in enumerate(items):
        k = 0.42 + 0.62 * (i / n) + 0.12 * (r - 0.5)  # нижние слои темнее: лежат в тени верхних
        im = ls[int(r * 997) % len(ls)]; h = int(leaf * S * sc); w = max(4, int(im.width * h / im.height))
        im = paint(im.resize((w, h), Image.LANCZOS), k, tint)
        pad = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0)); pad.paste(im, (w // 2, 0)); pad = pad.rotate(rot, Image.BICUBIC, expand=True)
        C.alpha_composite(pad, (max(0, min(S - pad.width, int(x - pad.width / 2))), max(0, min(S - pad.height, int(y - pad.height / 2)))))
    return C.resize((size, size), Image.LANCZOS)
def spruce(size, seed):
    S = 2 * size; g = np.random.default_rng(seed); C = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(C)
    def twig(x, y, a, ln, w, dep):
        n = int(ln / (S * 0.0042))
        ex, ey = x + math.cos(a) * ln, y - math.sin(a) * ln
        d.line([(x, y), (ex, ey)], fill=(84, 62, 44, 255), width=max(2, int(w)))
        if dep:
            for i in range(9):
                t = 0.12 + 0.82 * i / 9
                for s in (-1, 1): twig(x + math.cos(a) * ln * t, y - math.sin(a) * ln * t, a + s * g.uniform(0.62, 0.86), ln * (0.44 - 0.30 * t) * g.uniform(0.85, 1.1), w * 0.5, dep - 1)
        for i in range(n):
            t = i / n; px, py = x + math.cos(a) * ln * t, y - math.sin(a) * ln * t
            for s in (-1, 1):
                b = a + s * g.uniform(0.45, 1.0); l = S * g.uniform(0.018, 0.030); k = g.uniform(0.55, 1.15)
                d.line([(px, py), (px + math.cos(b) * l, py - math.sin(b) * l)], fill=(int(58 * k), int(96 * k), int(58 * k), 255), width=3)
    for a in (0.62, 1.1, 1.57, 2.04, 2.52): twig(S / 2, S * 0.98, a, S * (0.6 + 0.32 * math.sin(a)), S / 110, 1)
    return C.resize((size, size), Image.LANCZOS)
def bleed(im):  # цвет под прозрачным — как у ближних листьев, иначе по краю светлая кайма
    a = np.asarray(im).astype(float) / 255; al = a[..., 3:]; acc = a[..., :3] * al; w = al.copy(); out = a[..., :3].copy(); done = al[..., 0] > 0.6
    for s in (2, 4, 8, 16, 40):
        b = blur(np.concatenate([acc, w], -1), s); ok = (~done) & (b[..., 3] > 1e-3)
        out[ok] = (b[..., :3] / np.maximum(b[..., 3:], 1e-6))[ok]; done |= ok
    return np.concatenate([np.clip(out, 0, 1), al], -1)
def foliage():
    lime = [upright(i, "down") for i in leaves("LeafSet024")]
    heart = [i.rotate(90, expand=True) for i in leaves("LeafSet023")]
    maple = leaves("LeafSet010"); n = 512
    A = Image.new("RGBA", (n * 2, n * 2), (0, 0, 0, 0))
    A.paste(branch(heart, n, 1, 0.082, 11, 30, (0.66, 0.84, 0.60)), (0, 0))           # липа
    A.paste(spruce(n, 2), (n, 0))                                                      # ель
    A.paste(branch(lime, n, 3, 0.056, 13, 36, (1.12, 1.10, 0.72)), (0, n))             # берёза
    A.paste(branch(maple, n, 4, 0.108, 11, 20, (0.80, 0.92, 0.74)), (n, n))             # клён и тополь
    B = bleed(A)
    Image.fromarray((B * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, "leaves.webp"), quality=80, method=6, alpha_quality=80, exact=True)
def grassblades():
    ls = [i for i in leaves("Foliage001")]; S = 1024; g = np.random.default_rng(9); C = Image.new("RGBA", (S, S // 2), (0, 0, 0, 0))
    for i in range(150):
        im = ls[g.integers(len(ls))]; h = int(S // 2 * g.uniform(0.35, 0.95)); w = int(g.uniform(9, 20))
        im = paint(im.resize((w, h), Image.LANCZOS), 0.55 + 0.75 * i / 150, (1.0, 1.12, 0.8)); im = im.rotate(g.normal(0, 13), Image.BICUBIC, expand=True)
        C.alpha_composite(im, (int(g.uniform(0, S - im.width)), max(0, S // 2 - im.height + 4)))
    B = bleed(C.resize((512, 256), Image.LANCZOS))
    Image.fromarray((B * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, "blades.webp"), quality=78, method=6, alpha_quality=75, exact=True)
def birch():
    n = 256; g = np.random.default_rng(21); base = 0.80 + 0.12 * fbm(n, 1.4, 22, (6, 1)); c = np.stack([base, base * 0.985, base * 0.95], -1)
    im = Image.fromarray((c * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for i in range(46):
        x, y, w = g.uniform(0, n), g.uniform(0, n), g.uniform(10, 60) * g.random() + 6; h = g.uniform(1, 5)
        for ox in (-n, 0, n): d.ellipse([x + ox - w / 2, y - h / 2, x + ox + w / 2, y + h / 2], fill=(46, 42, 40))
    save_rgb(np.asarray(im.filter(ImageFilter.GaussianBlur(0.5))) / 255, "birch", 80)

# ───────── панорамы: отражения и облака ─────────
def rgbe(p):
    b = open(p, "rb").read(); i = b.index(b"\n\n") + 2; j = b.index(b"\n", i); _, h, _, w = b[i:j].split(); h, w = int(h), int(w); q = j + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert b[q] == 2 and b[q + 1] == 2; q += 4
        for c in range(4):
            x = 0
            while x < w:
                k = b[q]; q += 1
                if k > 128: out[y, x:x + k - 128, c] = b[q]; q += 1; x += k - 128
                else: out[y, x:x + k, c] = np.frombuffer(b, np.uint8, k, q); q += k; x += k
    e = out[..., 3].astype(np.int32)
    return out[..., :3] * np.where(e > 0, np.ldexp(1.0, e - 136), 0)[..., None]
def shrink(a, h, w):
    H, W = a.shape[:2]; return a[:H - H % h, :W - W % w].reshape(h, H // h, w, W // w, 3).mean((1, 3))
def envs():
    for name, src, gain in (("env_day", "urban_street_04", 0.9), ("env_night", "cobblestone_street_night", 0.55)):
        a = shrink(rgbe(os.path.join(HDR, src + ".hdr")), 256, 512); a = a * gain / np.median(lum(a[:128]) if name == "env_day" else np.maximum(lum(a), 0.02))
        if name == "env_night": a *= 0.12
        save_rgb(np.sqrt(np.clip(a / 16, 0, 1)), name, 84)  # в игре: цвет = x·x·16
def sky():
    # слева облака ясного дня, справа сплошная облачность; красный — плотность, зелёный — освещённость
    P = []
    for src, mode in (("kloofendal_48d_partly_cloudy_puresky", 0), ("overcast_soil_puresky", 1)):
        im = Image.open(os.path.join(HDR, src + ".jpg")).convert("RGB"); im = im.resize((2048, 1024), Image.BOX, reducing_gap=3).crop((0, 0, 2048, 512))
        a = np.asarray(im).astype(float) / 255; L = lum(lin(a))
        if mode == 0:
            r = a[..., 0] / np.maximum(a[..., 2], 1e-3); d = np.clip((r - 0.62) / 0.34, 0, 1); d = d * d * (3 - 2 * d)
        else: d = np.ones(L.shape)
        lo, hi = np.percentile(L, 3), np.percentile(L, 99); s = np.clip((L - lo) / (hi - lo), 0, 1) ** 0.6
        P.append((d, s))
    A = np.block([[P[0][0], P[0][1]], [P[1][1], np.zeros_like(P[0][0])]])
    Image.fromarray((A * 255).astype(np.uint8), "L").resize((2048, 512), Image.LANCZOS).save(os.path.join(OUT, "sky.webp"), quality=80, method=6)

jobs = {}
for gname, S in M.SETS.items():
    for name, t in S.items(): jobs[name] = (lambda gname=gname, name=name, t=t: material(gname, name, *t))
jobs.update(noise=noise, water=water, skin=skin_hair, leaves=foliage, blades=grassblades, birch=birch, env=envs, sky=sky)
import concurrent.futures as cf
def run(k): jobs[k](); return k
if __name__ == "__main__":
    ks = [k for k in jobs if not ONLY or k in ONLY]
    import multiprocessing as mp
    with mp.get_context("fork").Pool(min(8, os.cpu_count() or 2)) as p:
        for k in p.imap_unordered(run, ks): print("+", k, flush=True)
