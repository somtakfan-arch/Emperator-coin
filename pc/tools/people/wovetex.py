# Ткань вещей из wear.py: рисуем прямо по выкройке, она в метрах. Переплетение, швы со сборкой, строчки по ниткам, пуговицы, молнии, карманы.
# Пишет cloth/ (цвет и доля краски) и clothn/ (рельеф, гладкость, тень). Зовётся из wearpack.py.
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sew import st, poly, curve
from hoodtex import line, dash
from puffertex import gather, noise1, smooth1
from scipy import ndimage
from scipy.spatial import cKDTree
from PIL import Image
OUT, SS = 1024, 3; n = OUT * SS

class Cloth2D:
    """холст 1024×1024 с тройным запасом. Координаты в точках картинки, y вверх; H в миллиметрах"""
    def __init__(s, k, seed=1):
        s.k = k; s.mm = 1000 / k; s.r = np.random.default_rng(seed); z = lambda v: np.full((n, n), v, np.float32); s.H, s.col, s.ao, s.tint, s.base, s.rough = z(0), z(1), z(1), z(1), z(0), z(0.9); s.seed = seed; s.hues = []; s.paint = []  # paint: нашивки со своим цветом (участок, rgb, прозрачность)
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); s.X, s.Y = (xx + 0.5) / SS, OUT - (yy + 0.5) / SS
    def grain(s, size, asp=1.0):
        """ровный шум с зерном size мм, asp — вытянут по вертикали"""
        q = size / s.mm * SS * 0.5; a = ndimage.gaussian_filter(s.r.normal(size=(n, n)).astype(np.float32), (q * asp, q), mode='wrap') if q * asp < 14 else ndimage.zoom(ndimage.gaussian_filter(s.r.normal(size=(n // 8, n // 8)).astype(np.float32), (q * asp / 8, q / 8), mode='wrap'), 8, order=1); return a / a.std()
    def win(s, x0, y0, x1, y1): return np.s_[max(0, int((OUT - y1) * SS)):min(n, int(np.ceil((OUT - y0) * SS))), max(0, int(x0 * SS)):min(n, int(np.ceil(x1 * SS)))]
    def near(s, path, reach):
        """окно вокруг линии: расстояние со знаком (слева от хода +) и путь вдоль неё, всё в мм"""
        P = np.asarray(path, float); l = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); Q = poly(P, max(3, int(l * 3))); T = np.gradient(Q, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; m = reach / s.mm + 2; lo, hi = Q.min(0) - m, Q.max(0) + m; w = s.win(lo[0], lo[1], hi[0], hi[1]); q = np.stack([s.X[w], s.Y[w]], -1); d, i = cKDTree(Q).query(q.reshape(-1, 2), workers=4, distance_upper_bound=m); ok = np.isfinite(d); i = np.where(ok, i, 0); v = q.reshape(-1, 2) - Q[i]; sg = np.sign(T[i, 0] * v[:, 1] - T[i, 1] * v[:, 0]); d = np.where(ok, d, 1e3); f = (v * T[i]).sum(1); a = np.arange(len(Q)) * (l / (len(Q) - 1)); end = ((i == 0) & (f < -0.4)) | ((i == len(Q) - 1) & (f > 0.4)); d = np.where(end, 1e3, d); sh = q.shape[:2]; return w, (d * sg * s.mm).reshape(sh).astype(np.float32), ((a[i] + f) * s.mm).reshape(sh).astype(np.float32)
    # ── швы и строчки ──
    def seam(s, path, deep=0.7, wide=1.0, pucker=0.0, dark=0.20, seed=0, raise_=0.0):
        """шов: канавка, тень, по бокам сборка"""
        w, d, a = s.near(path, 40 if pucker else 9); 
        if pucker: s.H[w] += gather(a, d, 300 + seed, pucker) * st(40, 24, np.abs(d))
        s.H[w] -= deep * line(d, wide); s.H[w] += raise_ * line(np.abs(d) - 2.6 * wide, 1.5 * wide); s.col[w] *= 1 - dark * line(d, wide * 0.9); s.ao[w] *= 1 - 0.34 * line(d, wide * 2.4); return s
    def stitch(s, path, off=0.0, pitch=3.4, w=0.55, tone=0.0, deep=0.35, puck=0.0, seed=0, pale=None):
        """строчка на расстоянии off мм от линии: нитки утоплены, ткань вокруг чуть собрана"""
        q, d, a = s.near(path, abs(off) + (26 if puck else 6)); e = d - off
        if puck: s.H[q] += gather(a, e, 500 + seed, puck) * st(26, 14, np.abs(e))
        t = line(e, w) * dash(a, pitch, 0.72); g = line(e, w * 2.2); s.H[q] += -deep * g + deep * 0.9 * t; s.col[q] *= 1 + tone * t - 0.13 * g * (1 - t); s.ao[q] *= 1 - 0.16 * g
        if pale is not None: s.tint[q] = s.tint[q] * (1 - t * 0.9); s.base[q] = np.where(t > 0.02, s.base[q] * (1 - t) + pale * t, s.base[q])
        s.rough[q] = np.where(t > 0.5, 0.62, s.rough[q]); return s
    def shadow(s, path, reach=6.0, k=0.45, side=0):
        """тень от того, что нашито сверху: side 1 слева от хода, −1 справа, 0 с обеих"""
        w, d, _ = s.near(path, reach * 3); f = np.exp(-np.abs(d) / reach) * (1 if not side else (d * side > -0.8)); s.ao[w] *= 1 - k * f; s.col[w] *= 1 - 0.25 * k * f; return s
    def box(s, x0, y0, x1, y1, soft=0.6):
        """мягкая рамка и расстояние до её края внутрь, мм"""
        w = s.win(x0 - 3, y0 - 3, x1 + 3, y1 + 3); e = np.minimum(np.minimum(s.X[w] - x0, x1 - s.X[w]), np.minimum(s.Y[w] - y0, y1 - s.Y[w])) * s.mm; return w, e
    def put(s, w, m, h=None, tint=None, base=None, rough=None, ao=None):
        """заменяем участок: m — маска 0…1"""
        for a, v in ((s.H, h), (s.tint, tint), (s.base, base), (s.rough, rough), (s.ao, ao)):
            if v is not None: a[w] = a[w] * (1 - m) + v * m
    def button(s, x, y, r, tone=0.05, rough=0.34, holes=4, thread=None, h=1.6, scale=None):
        """пуговица, r в точках картинки"""
        w = s.win(x - r - 3, y - r - 3, x + r + 3, y + r + 3); dx, dy = (s.X[w] - x) / r, (s.Y[w] - y) / r; q = np.hypot(dx, dy); m = st(1.03, 0.97, q); a = np.arctan2(dy, dx); sw = 0.5 + 0.5 * np.sin(5.5 * dx + 3 * np.sin(4 * dy + 1) + 7 * dy); H = h * (0.72 + 0.28 * st(0.60, 0.74, q) - 0.55 * st(0.88, 1.0, q)); T = tone * (0.75 + 0.75 * sw) * (1 + 0.25 * st(0.6, 0.74, q)); hol = np.zeros_like(q)
        if holes:
            for i in range(holes): b = (i + 0.5) / holes * 2 * np.pi; hol = np.maximum(hol, st(0.105, 0.07, np.hypot(dx - 0.23 * np.cos(b), dy - 0.23 * np.sin(b))))
            H = H - 0.7 * hol; T = T * (1 - 0.8 * hol)
        s.put(w, m, H, 0.0, T, rough); o = st(1.35, 1.0, q) * (q > 1); s.ao[w] *= 1 - 0.55 * o
        if thread is not None and holes == 4:
            for i in (0, 1): b = (i + 0.5) / 4 * 2 * np.pi; u = dx * np.cos(b) + dy * np.sin(b); v = -dx * np.sin(b) + dy * np.cos(b); t = st(0.075, 0.045, np.abs(v)) * st(0.27, 0.22, np.abs(u)); s.put(w, t, h * 0.95, 0.0, thread * (0.8 + 0.3 * np.sin(u * 60 + v * 90)), 0.8)
        return s
    def snap(s, x, y, r, tone=0.42, h=1.8):
        """кнопка-металл"""
        w = s.win(x - r - 3, y - r - 3, x + r + 3, y + r + 3); q = np.hypot(s.X[w] - x, s.Y[w] - y) / r; m = st(1.03, 0.97, q); s.put(w, m, h * (1 - 0.35 * line(q - 0.62, 0.09) - 0.5 * st(0.8, 1, q) - 0.1 * q), 0.0, tone * (0.9 + 0.1 * line(q - 0.8, 0.1)), 0.30); s.ao[w] *= 1 - 0.5 * st(1.4, 1.0, q) * (q > 1); return s
    def zipper(s, path, w=6.0, tooth=2.6, tone=0.09, metal=0.36, pitch=2.8, step=0.0):
        """молния: лента и зубья. w — половина ширины ленты, мм"""
        q, d, a = s.near(path, w + 5); e = np.abs(d); m = st(w + 0.4, w - 0.4, e); t = (((a / pitch + (d > 0) * 0.5) % 1) < 0.58) * st(tooth + 0.3, tooth - 0.3, e); s.put(q, m, 0.2 + 1.1 * t, 0.0, tone + (metal - tone) * t, 0.86 - 0.52 * t); s.ao[q] *= 1 - 0.45 * line(e - w, 1.6) - 0.25 * m * (1 - t) * st(tooth + 1.5, tooth, e); return s
    # ── ткани ──
    def wool(s, twill=0.5, nap=1.0):
        """сукно: ворс, лёгкая диагональ, крапинки"""
        a, b, c = s.grain(1.5), s.grain(4.5, 1.4), s.grain(26); d = np.sin((s.X * 0.80 + s.Y) * s.mm / 2.7 * 2 * np.pi + 0.7 * b); s.H += nap * (0.055 * a + 0.075 * b) + 0.030 * twill * d; f = s.grain(1.1, 2.6); s.col *= 1 + 0.050 * a + 0.018 * b + 0.007 * c + 0.022 * twill * d + 0.10 * st(1.9, 3.0, f) - 0.05 * st(-2.0, -3.0, f); s.rough += 0.02 * b; return s
    def canvas(s, crush=1.0, rough=0.78):
        """плотный хлопок с пропиткой: мелкое переплетение и заломы"""
        a, b, c = s.grain(1.3), s.grain(9), s.grain(40); r = 1 - np.abs(s.grain(13, 0.8)) ** 0.75 * 0.9; r2 = 1 - np.abs(s.grain(30, 1.2)) ** 0.8 * 0.9; x, y = s.X * s.mm, s.Y * s.mm; w = np.sin(x / 1.9 * 2 * np.pi) * np.sin(y / 1.9 * 2 * np.pi); s.H += 0.018 * w + 0.018 * a + crush * (0.10 * np.clip(r, -0.6, 1) + 0.16 * np.clip(r2, -0.6, 1) + 0.05 * b); s.col *= 1 + 0.024 * a + 0.016 * w + 0.010 * c + 0.008 * b + 0.030 * crush * st(0.75, 1.0, r); s.rough[:] = rough + 0.02 * b; return s
    def nylon(s, crush=1.0, rough=0.50):
        """гладкий нейлон или атлас: мягкие заломы, блеск"""
        a, c = s.grain(1.2), s.grain(34); r = 1 - np.abs(s.grain(9, 0.9)) ** 0.7 * 0.9; r2 = 1 - np.abs(s.grain(24, 1.3)) ** 0.75 * 0.9; s.H += 0.010 * a + crush * (0.12 * np.clip(r, -0.6, 1) + 0.24 * np.clip(r2, -0.6, 1)); s.col *= 1 + 0.012 * a + 0.025 * c + 0.02 * crush * st(0.8, 1, r); s.rough[:] = rough + 0.035 * c + 0.02 * a; return s
    def leather(s, rough=0.40):
        """кожа: зерно, морщинки, потёртости"""
        g = s.r.random((s.r.integers(1, 2) and 90000, 2)) * n; t = cKDTree(g, boxsize=n); yy, xx = np.mgrid[0:n:2, 0:n:2]; d, _ = t.query(np.stack([xx.ravel(), yy.ravel()], 1), k=2, workers=4); e = ndimage.zoom((d[:, 1] - d[:, 0]).reshape(n // 2, n // 2).astype(np.float32), 2, order=1) / SS * s.mm; b, c = s.grain(12), s.grain(48); r = 1 - np.abs(s.grain(16, 0.7)) ** 0.7 * 0.9; s.H += 0.10 * st(0.0, 0.75, e) + 0.16 * np.clip(r, -0.6, 1) + 0.06 * b; s.col *= 1 - 0.10 * st(0.35, 0.0, e) + 0.045 * c + 0.03 * b + 0.06 * st(0.8, 1, r); s.rough[:] = rough + 0.05 * b + 0.12 * st(0.35, 0, e) - 0.03 * c; return s
    def jersey(s, crush=1.0):
        """трикотаж футболки: петельки столбиками"""
        x, y = s.X * s.mm, s.Y * s.mm; a, c, b = s.grain(1.2), s.grain(36), s.grain(7); w = np.cos(x / 1.6 * 2 * np.pi); s.H += 0.014 * w + 0.022 * a + 0.05 * crush * b; s.col *= 1 + 0.020 * a + 0.010 * w + 0.020 * c; s.rough[:] = 0.93; return s
    def tricot(s, crush=0.8):
        """гладкий плотный трикотаж олимпийки: тонкие столбики, мягкий блеск"""
        x, y = s.X * s.mm, s.Y * s.mm; a, c, b = s.grain(1.1), s.grain(36), s.grain(10); w = np.cos(x / 1.5 * 2 * np.pi) * (0.7 + 0.3 * np.cos(y / 1.3 * 2 * np.pi)); s.H += 0.030 * w + 0.014 * a + 0.07 * crush * b; s.col *= 1 + 0.014 * a + 0.020 * w + 0.016 * c; s.rough[:] = 0.66 + 0.03 * b; return s
    def pile(s):
        """флис: короткий пушистый ворс комочками"""
        a, b, d, e = s.grain(2.0), s.grain(4.6), s.grain(11), s.grain(40); s.H += 0.24 * a + 0.30 * b + 0.12 * d; s.col *= 1 + 0.075 * np.clip(a, -2, 2) + 0.065 * np.clip(b, -2, 2) + 0.012 * e; s.ao *= np.clip(0.90 + 0.08 * b, 0.6, 1); s.rough[:] = 0.97; return s
    def poplin(s, crush=1.0):
        """рубашечный хлопок: тонкий, мнётся чёткими заломами"""
        a, c = s.grain(1.0), s.grain(30); r = 1 - np.abs(s.grain(11, 0.8)) ** 0.7 * 0.9; r2 = 1 - np.abs(s.grain(26, 1.3)) ** 0.7 * 0.9; s.H += 0.012 * a + crush * (0.11 * np.clip(r, -0.6, 1) + 0.20 * np.clip(r2, -0.6, 1)); s.col *= 1 + 0.014 * a + 0.014 * c; s.rough[:] = 0.82; return s
    def pique(s):
        """пике поло: мелкая сотка"""
        x, y = s.X * s.mm / 2.1, s.Y * s.mm / 1.8; w = np.cos((x + 0.5 * (np.floor(y) % 2)) * 2 * np.pi) * np.cos(y * np.pi * 2); s.H += 0.09 * np.clip(w, -0.4, 1) + 0.02 * s.grain(1.2); s.col *= 1 + 0.045 * w + 0.018 * s.grain(30); s.rough[:] = 0.92; return s
    def knit(s, w=None, pu=4.2, pv=3.2, amp=0.55, sel=None):
        """вязка косичкой: столбики из петель-галочек"""
        q = np.s_[:, :] if sel is None else sel; x, y = s.X[q] * s.mm, s.Y[q] * s.mm; c = np.floor(x / pu); fx = (x / pu - c) - 0.5; jit = 0.10 * np.sin(c * 12.9898) ; ty = (y / pv + np.abs(fx) * 1.55 + jit + 0.10 * s.grain(20)[q]) % 1; yarn = np.sqrt(np.clip(1 - ((ty - 0.5) / 0.5) ** 2, 0, 1)); prof = np.sqrt(np.clip(1 - (np.abs(np.abs(fx) - 0.25) / 0.27) ** 2, 0, 1)); h = yarn ** 0.8 * prof ** 0.7; s.H[q] += amp * h + 0.05 * s.grain(1.1)[q]; s.col[q] *= 0.80 + 0.24 * h + 0.03 * s.grain(1.1)[q] + 0.018 * s.grain(30)[q]; s.ao[q] *= 0.70 + 0.30 * h; s.rough[q] = 0.95; return s
    def rib(s, w, m, pitch=3.6, amp=0.8, axis=0):
        """резинка в рубчик: участок w, маска m. axis 0 — рубчик вертикальный"""
        x = (s.X if axis == 0 else s.Y)[w] * s.mm; f = (x / pitch) % 1; h = np.sqrt(np.clip(1 - ((f - 0.5) / 0.40) ** 2, 0, 1)); y = (s.Y if axis == 0 else s.X)[w] * s.mm; t = np.cos(y / 1.9 * 2 * np.pi) * 0.5 + 0.5; s.H[w] = s.H[w] * (1 - m) + (amp * h + 0.07 * t * h) * m; s.col[w] *= 1 - m + m * (0.76 + 0.26 * h + 0.04 * t * h); s.ao[w] *= 1 - m * 0.42 * (1 - h); s.rough[w] = s.rough[w] * (1 - m) + 0.94 * m; return s
    # ── готово ──
    def save(s, d, name, cav=1.0):
        H = s.H; c = ndimage.gaussian_filter(H, 4.0 * SS) - H; ao = np.clip(s.ao * (1 - np.clip(c * 0.16 * cav, -0.05, 0.42)), 0.15, 1); col = s.col * (1 - np.clip(c * 0.05 * cav, -0.04, 0.13)); px = s.mm / SS; nx, ny = -np.gradient(H, axis=1) / px, np.gradient(H, axis=0) / px; l = np.hypot(nx, ny); g = np.minimum(1, 0.95 / (l + 1e-6)); nx, ny = nx * g, ny * g; nz = 1 / np.sqrt(1 + nx * nx + ny * ny); nx, ny = nx * nz, ny * nz; down = lambda q: q.reshape(OUT, SS, OUT, SS, -1).mean((1, 3)); NM = down(np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.clip(s.rough, 0.2, 1), ao], 2)); t = np.clip(s.tint, 0, 1); C = down(np.stack([0.455 * col * t + s.base * (1 - t)] * 3 + [t], 2)); 
        for (a, b), rgb, al in s.paint: q = rgb * (al * np.clip(col[a, b], 0, 1.3))[..., None]; C[a.start // SS:a.stop // SS, b.start // SS:b.stop // SS, :3] += q.reshape(q.shape[0] // SS, SS, q.shape[1] // SS, SS, 3).mean((1, 3))
        for (a, b), rgb in s.hues: a, b = slice(a.start // SS, -(-a.stop // SS)), slice(b.start // SS, -(-b.stop // SS)); C[a, b, :3] *= rgb
        C[..., :3] = np.clip(C[..., :3], 0.003, 1)
        [os.makedirs(f'{d}/{x}', exist_ok=True) for x in ('cloth', 'clothn')]; w = lambda a, f, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=5, exact=True); w(C, f'{d}/cloth/{name}.webp', 90); w(NM, f'{d}/clothn/{name}.webp', 92); print(' ', name, os.path.getsize(f'{d}/cloth/{name}.webp') // 1024, 'КБ,', os.path.getsize(f'{d}/clothn/{name}.webp') // 1024, 'КБ')

def frame(A, c, seam):
    """швы по краям выкройки: бока, проймы, плечи, середина спинки, рукав. seam(линия) рисует один шов"""
    B = A.B; f, b, r = B.pan['front'], B.pan['back'], B.pan['slv']; P = lambda w, G: A.px(w, G[:, 0], G[:, 1])
    out = dict(sideF=P('F', f[:B.ns + 1, -1]), sideB=P('B', b[:B.ns + 1, -1]), holeF=P('F', f[B.ns:, -1]), holeB=P('B', b[B.ns:, -1]), shF=P('F', f[-1, B.nf:]), shB=P('B', b[-1, B.nb:]), mid=P('B', b[:, 0]), cap=P('S', r[0]), s0=P('S', r[:, 0]), s1=P('S', r[:, -1]))
    for k, q in out.items(): seam(q) if k != 'mid' else None
    return out

def coat(d, A, name):
    c = Cloth2D(A.k, 5).wool(); B = A.B; q = B.q; yb, yn, hem = q['vee'], q['neck'], q['hem']; F = lambda *p: A.px('F', *np.array(p, float).T); K = lambda *p: A.px('B', *np.array(p, float).T); S = lambda *p: A.px('S', *np.array(p, float).T)
    frame(A, c, lambda p: c.seam(p, 0.55, 1.1, 0.10, 0.16, seed=int(p[0, 0]))); c.seam(K((0, yn), (0, hem)), 0.55, 1.1, 0.08, 0.16)
    # вытачка, кант под клапаном, тень под лацканом, клапаном, листочкой и хлястиком
    c.seam(F((0.128, 1.215), (0.133, 1.10), (0.140, 0.956)), 0.35, 1.2, 0.10, 0.10); py = 0.945; c.seam(F((0.086, py + 0.001), (0.246, py + 0.007)), 0.8, 1.2, 0, 0.3); c.shadow(F((0.092, py - 0.060), (0.244, py - 0.053)), 5, 0.42); c.shadow(F((0.090, py - 0.058), (0.086, py)), 3.5, 0.3); c.shadow(F((0.098, 1.236), (0.196, 1.246)), 3, 0.25)
    R = curve([(-0.02, yb), (0.030, yb + 0.062), (0.086, yb + 0.142), (0.130, yn - 0.128)]); c.shadow(A.px('F', np.maximum(R[:, 0], 0), R[:, 1]), 7, 0.45, -1); c.shadow(K((0, yn - 0.060), (0.045, yn - 0.060), (0.092, yn - 0.052), (0.140, yn - 0.022)), 6, 0.45, 0)
    c.stitch(F((0.024, hem), (0.024, yb)), 0, 6.5, 0.6, 0.03, 0.16); c.stitch(K((0.0, 0.80), (0.030, 0.83)), 0, 4, 0.6, 0.03, 0.2)
    # рукав: шлица и три пуговицы
    lo = q['cap'] - q['slv']; X = 0.040; c.seam(S((X - 0.012, lo), (X - 0.012, lo + 0.105)), 0.7, 1.1, 0, 0.24)
    for i in range(3): p = S((X + 0.004, lo + 0.022 + 0.019 * i))[0]; c.button(p[0], p[1], 7.6, 0.055, thread=0.10)
    # верхний ряд: лацканы, воротник, клапан, листочка, пояс, пуговица, подкладка
    LX, LY = A.sx + 6, 660; b = (LX + 118, 800, LX + 350, 880); w, e = c.box(*b); yy = c.Y[w]; c.H[w] += 0.5 * line((yy - 800) * c.mm - 6.0, 0.8) * -0.5; c.stitch(np.array([(b[0], 800), (b[2], 800)]), 6.0, 6.5, 0.6, 0.03, 0.18)
    for x0, y0, x1, y1, off in ((LX + 118, 740, LX + 276, 792, 5.5), (LX + 290, 762, LX + 384, 786, 3.5)): c.stitch(np.array([(x0 + 1, y1), (x0 + 1, y0 + 1), (x1 - 1, y0 + 1), (x1 - 1, y1)]), off, 4.6, 0.55, 0.03, 0.22); w, e = c.box(x0, y0, x1, y1); c.ao[w] *= 1 - 0.22 * line(np.clip(e, 0, 99), 2.2)
    for y, o in ((690, 4.0), (730, -4.0)): c.stitch(np.array([(LX + 118, y), (LX + 290, y)]), o, 4.2, 0.55, 0.03, 0.25)
    c.button(LX + 330, 706, 27.4, 0.050, 0.30, thread=0.075, h=2.6); w = c.win(990, 990, 1024, 1024); c.put(w, 1.0, 0.0, 1.0, None, 0.42, 1.0); c.col[w] = 0.42
    c.save(d, name)

def quilt(c, w, m, soft=1.0):
    """флис или искусственный мех подкладки: пушистая, без рисунка"""
    a, b = c.grain(2.2)[w], c.grain(6)[w]; c.H[w] = c.H[w] * (1 - m) + m * (0.22 * a + 0.20 * b) * soft; c.col[w] *= 1 + m * (0.10 * a + 0.06 * b); c.rough[w] = c.rough[w] * (1 - m) + 0.96 * m
def furry(c, x0, y0, x1, y1, tone=(0.17, 0.40), rgb=(1.0, 0.86, 0.70), tips=False):
    """мех опушки: тонкие волоски поперёк. tips — картинка для отдельных прядей: корень тёмный, кончик светлый"""
    w = c.win(x0 - 6, y0 - 1.4, x1 + 6, y1 + 1.4); x, y = c.X[w], c.Y[w]; r = np.random.default_rng(12 if tips else 11); g = lambda sx, sy: (lambda q: q / q.std())(ndimage.gaussian_filter(r.normal(size=x.shape).astype(np.float32), (sy * SS, sx * SS))); hair, lock = g(0.42, 9), g(2.2, 9); s = np.clip(0.5 + 0.17 * hair + 0.10 * lock, 0, 1); t = np.clip((y - y0) / (y1 - y0), 0, 1); s = np.clip(s * 0.8 + 0.42 * t - 0.10, 0, 1) if tips else s; c.put(w, 1.0, 0.30 * s, 0.0, tone[0] + (tone[1] - tone[0]) * s ** 1.2, 0.97, (0.42 + 0.58 * t) if tips else 0.60 + 0.30 * s); c.hues.append((w, rgb))

def parka(d, A, name):
    c = Cloth2D(A.k, 8).canvas(1.0, 0.76); B = A.B; q = B.q; yn, hem = q['neck'], q['hem']; F = lambda *p: A.px('F', *np.array(p, float).T); K = lambda *p: A.px('B', *np.array(p, float).T); S = lambda *p: A.px('S', *np.array(p, float).T); X0 = A.sx + 8
    two = lambda p, side=1: (c.seam(p, 0.8, 1.0, 0.22, 0.22, seed=int(p[0, 0])), c.stitch(p, 2.2 * side, 3.4, 0.5, 0.05, 0.4), c.stitch(p, 8.0 * side, 3.4, 0.5, 0.05, 0.4, 0.10, seed=int(p[0, 1])))
    e = frame(A, c, lambda p: c.seam(p, 0.8, 1.0, 0.25, 0.22, seed=int(p[0, 0])))
    for k, sd in (('sideB', 1), ('holeF', 1), ('holeB', 1), ('shB', -1)): c.stitch(e[k], 2.2 * sd, 3.4, 0.5, 0.05, 0.4); c.stitch(e[k], 8.0 * sd, 3.4, 0.5, 0.05, 0.4, 0.10, seed=3)
    # кокетки, кулиса, подгиб подола
    wy = 1.050; two(F((0, yn - 0.175), (0.22, yn - 0.160)), -1); two(K((0, yn - 0.150), (0.24, yn - 0.140)), -1)
    for G in (F, K):
        c.stitch(G((0, wy + 0.012), (0.30, wy + 0.012)), 0, 3.4, 0.5, 0.05, 0.4, 0.42, seed=7); c.stitch(G((0, wy - 0.012), (0.30, wy - 0.012)), 0, 3.4, 0.5, 0.05, 0.4, 0.42, seed=8); c.stitch(G((0, hem + 0.026), (0.32, hem + 0.026)), 0, 3.4, 0.5, 0.05, 0.4, 0.12, seed=9)
    # планка: строчка по краю и кнопки
    c.stitch(F((0.0255, hem), (0.0255, yn + 0.03)), 0, 3.4, 0.5, 0.05, 0.4, 0.08, seed=10); c.seam(F((0.0335, hem), (0.0335, yn)), 0.4, 1.2, 0, 0.3)
    for i in range(6): p = F((0, hem + 0.055 + i * 0.128))[0]; c.snap(A.fx, p[1], 7.6, 0.36)
    c.shadow(F((0.034, hem), (0.034, yn)), 4, 0.35, -1)
    # тени под карманами, строчка вокруг рукава
    x0, x1, y0, y1 = 0.072, 0.232, 0.755, 0.935; c.shadow(F((x0, y1), (x0, y0), (x1, y0 + 0.004)), 5, 0.40)
    lo = q['cap'] - q['slv']; c.stitch(S((-0.3, lo + 0.026), (0.3, lo + 0.026)), 0, 3.4, 0.5, 0.05, 0.4, 0.14, seed=11); c.seam(S((-0.13, lo + 0.26), (0.13, lo + 0.26)), 0.6, 1, 0.3, 0.2, 12); c.stitch(S((-0.13, lo + 0.26), (0.13, lo + 0.26)), 3, 3.4, 0.5, 0.05, 0.4); c.shadow(S((0.018, lo + 0.022), (0.082, lo + 0.022)), 3, 0.35)
    # ворот: снаружи строчка по краям, внутри флис
    c.stitch(np.array([(6, 874.5), (214, 874.5)]), 0, 3.4, 0.5, 0.05, 0.4, 0.1); c.stitch(np.array([(6, 822), (214, 822)]), 0, 3.4, 0.5, 0.05, 0.4, 0.2); w = c.win(2, 881, 218, 954); quilt(c, w, 1.0); c.col[w] *= 0.80
    # карман, клапан, хлястик
    P = [(222, 980), (222, 812), (380, 812), (380, 980)]; c.stitch(np.array(P, float), 3.0, 3.4, 0.5, 0.05, 0.4, 0.12, seed=13); c.stitch(np.array(P, float), 9.0, 3.4, 0.5, 0.05, 0.4); c.shadow(np.array([(222, 924.), (380, 924.)]), 6, 0.5)
    P = [(388, 872), (388, 812), (552, 812), (552, 872)]; c.stitch(np.array(P, float), 3.0, 3.4, 0.5, 0.05, 0.4, 0.1, seed=14); c.stitch(np.array(P, float), 9.0, 3.4, 0.5, 0.05, 0.4); [c.snap(x, 824, 7.2, 0.36) for x in (412, 528)]
    c.stitch(np.array([(388, 916.), (388, 884), (452, 884), (452, 916), (388, 916)]), 2.6, 3.0, 0.5, 0.05, 0.4); c.snap(440, 900, 6.6, 0.36)
    # капюшон: средний шов, шов клина, край под опушкой; внутри флис; мех; подкладка
    c.seam(np.array([(X0, 640.), (X0, 890)]), 0.8, 1, 0.3, 0.25, 15); c.stitch(np.array([(X0, 640.), (X0, 890)]), -3, 3.4, 0.5, 0.05, 0.4); g = curve([(X0 + 88, 890), (X0 + 96, 800), (X0 + 84, 700), (X0 + 60, 640)]); two(g, 1); c.stitch(np.array([(X0, 664.), (X0 + 372, 664)]), 0, 3.4, 0.5, 0.05, 0.4, 0.35, seed=16); c.shadow(np.array([(X0, 640.), (X0 + 372, 640)]), 10, 0.55)
    w = c.win(X0 - 4, 897, 1000, 950); quilt(c, w, 1.0); c.col[w] *= 0.74; furry(c, X0, 957, 1023, 983, (0.11, 0.30)); furry(c, X0, 986, 1023, 1012, (0.15, 0.56), tips=True); w = c.win(998, 890, 1016, 920); c.put(w, 1.0, 0.0, 1.0, None, 0.5, 1.0); c.col[w] = 0.42; c.save(d, name)

def zipped(d, A, name, kind):
    """куртки на молнии: ткань, резинки, молния, карманы"""
    c = Cloth2D(A.k, 21); B = A.B; q = B.q; yn, hem = q['neck'], q['hem']; F = lambda *p: A.px('F', *np.array(p, float).T); K = lambda *p: A.px('B', *np.array(p, float).T); S = lambda *p: A.px('S', *np.array(p, float).T); lo = q['cap'] - q['slv']; L = lambda *p: np.array(p, float)
    rib, cuff = {'bomber': (0.062, 0.062), 'tracktop': (0.042, 0.045), 'leather': (0, 0), 'fleece': (0, 0)}[kind]; dark = {'bomber': 0.05, 'tracktop': 0.10, 'leather': 0.03, 'fleece': 0.05}[kind]
    {'bomber': lambda: c.nylon(1.15, 0.68), 'tracktop': lambda: c.tricot(), 'leather': lambda: c.leather(0.40), 'fleece': lambda: c.pile()}[kind]()
    if kind == 'bomber':
        e = frame(A, c, lambda p: c.seam(p, 0.7, 1.0, 0.34, 0.20, seed=int(p[0, 0]))); [c.stitch(e[k], 2.0 * sd, 3.2, 0.5, 0.05, 0.35, 0.10, seed=3) for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1))]
    elif kind == 'tracktop':
        e = frame(A, c, lambda p: c.seam(p, 0.5, 0.9, 0.16, 0.18, seed=int(p[0, 0])))
        # светлый кант: кокетка на груди и на спине, вдоль рукава
        def pipe(p, w=2.4): z, dd, a = c.near(p, 14); m = st(w + 0.35, w - 0.35, np.abs(dd)); c.put(z, m, 0.9 * np.sqrt(np.clip(1 - (dd / w) ** 2, 0, 1)), 0.0, 0.62 * (1 - 0.06 * np.cos(a / 1.4 * 2 * np.pi)), 0.80); c.ao[z] *= 1 - 0.35 * line(np.abs(dd) - w, 1.6) * (1 - m)
        pipe(F((0.0, yn - 0.150), (0.10, yn - 0.148), (0.215, yn - 0.128))); pipe(K((0.0, yn - 0.130), (0.10, yn - 0.128), (0.225, yn - 0.112))); pipe(S((-0.004, q['cap'] + 0.01), (-0.004, lo + cuff)), 2.6)
    elif kind == 'fleece':
        e = frame(A, c, lambda p: c.seam(p, 1.6, 2.4, 0.10, 0.16, seed=int(p[0, 0])))
        for G in (F, K, S): z = c.win(A.fx - 4 if G is F else A.bx - 6 if G is K else A.sx - 4, 0, {F: A.bx - 4, K: A.sx - 4, S: 1024}[G], G((0, (lo if G is S else hem) + 0.012))[0][1]); m = st(0, 1.5, c.Y[z].max() - c.Y[z]); c.put(z, m, 0.35, 0.0, 0.035, 0.62, 0.9)  # тёмный кант по низу и рукавам
    else:
        e = frame(A, c, lambda p: c.seam(p, 1.0, 1.3, 0.30, 0.34, seed=int(p[0, 0]))); two = lambda p, sd=1, pk=0.14: (c.seam(p, 1.0, 1.2, 0.26, 0.32, seed=int(p[0, 1])), c.stitch(p, 2.4 * sd, 3.8, 0.6, 0.06, 0.45, pk, seed=int(p[0, 0])))
        [c.stitch(e[k], 2.4 * sd, 3.8, 0.6, 0.06, 0.45, 0.14, seed=5) for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1), ('sideB', 1))]
        two(F((0.0, yn - 0.150), (0.22, yn - 0.140)), -1); two(K((0.0, yn - 0.135), (0.24, yn - 0.125)), -1); two(K((0.095, yn - 0.133), (0.088, 1.10), (0.10, hem)), 1); two(F((0.075, yn - 0.150), (0.070, 1.12), (0.082, hem)), 1); c.stitch(F((0, hem + 0.022), (0.32, hem + 0.022)), 0, 3.8, 0.6, 0.06, 0.45, 0.2, seed=8); c.stitch(K((0, hem + 0.022), (0.32, hem + 0.022)), 0, 3.8, 0.6, 0.06, 0.45, 0.2, seed=9)
        for i in range(6): y = q['cap'] * 0.30 - 0.014 * i - 0.02; c.stitch(S((-0.105, y), (0.105, y)), 0, 3.8, 0.6, 0.06, 0.5, 0.42, seed=20 + i)  # стёганое плечо
        two(S((-0.105, q['cap'] * 0.30 - 0.112), (0.105, q['cap'] * 0.30 - 0.112)), 1); two(S((0.062, lo), (0.070, lo + 0.30), (0.085, q['cap'] * 0.2)), 1); c.stitch(S((-0.3, lo + 0.020), (0.3, lo + 0.020)), 0, 3.8, 0.6, 0.06, 0.45, 0.16, seed=31)
        z, m = c.win(0, 0, 1024, 640), None; w = np.clip(c.grain(30, 1.2)[z] * 0.5 + 0.2, 0, 1); c.col[z] *= 1 + 0.05 * w
    # резинки
    if rib:
        for G, y0, h in ((F, hem, rib), (K, hem, rib), (S, lo, cuff)):
            a, b = G((0 if G is not S else -0.24, y0), (0.33 if G is not S else 0.24, y0 + h)); w = c.win(A.fx - 4 if G is F else A.bx - 6 if G is K else A.sx - 4, a[1] - 6, {F: A.bx - 4, K: A.sx - 4, S: 1024}[G], b[1]); m = st(b[1] + 0.2, b[1] - 0.8, c.Y[w]); c.rib(w, m, 4.3, 0.85); c.rough[w] = 0.93
            if kind == 'tracktop':
                for v in (0.40, 0.68): yy = a[1] + (b[1] - a[1]) * v; k = st(1.15, 0.75, np.abs(c.Y[w] - yy) / (0.075 * (b[1] - a[1]))) * m; c.tint[w] *= 1 - k; c.base[w] = np.where(k > 0.01, 0.60 * (0.74 + 0.30 * np.sqrt(np.clip(1 - (((c.X[w] * c.mm / 4.3) % 1 - 0.5) / 0.40) ** 2, 0, 1))), c.base[w])
            c.seam(L((a[0] - 40, b[1]), (b[0] + 40, b[1])), 0.9, 1.1, 0.62 if kind == 'bomber' else 0.3, 0.28, seed=40)
    # ворот
    if kind == 'fleece': w = c.win(2, 696, 236, 702); c.put(w, 1.0, 0.35, 0.0, 0.035, 0.62, 0.9); w = c.win(308, 764, 426, 908); c.H[w] = 0.10 * c.grain(8)[w]; c.col[w] = 1; c.tint[w] = 0.0; c.base[w] = 0.040; c.rough[w] = 0.55; c.ao[w] = 1; c.stitch(L((312, 768), (422, 768), (422, 858), (312, 858), (312, 768)), 2.6, 3.2, 0.5, 0.25, 0.4); c.stitch(L((312, 870), (422, 870), (422, 904), (312, 904), (312, 870)), 2.6, 3.2, 0.5, 0.25, 0.4); c.snap(367, 878, 7.0, 0.40)
    elif kind == 'leather': c.stitch(L((4, 696), (236, 696)), 0, 3.8, 0.6, 0.06, 0.45, 0.1); c.stitch(L((4, 645), (236, 645)), 0, 3.8, 0.6, 0.06, 0.45, 0.2, seed=41); w = c.win(2, 704, 236, 764); c.H[w] *= 0.4
    else:
        w = c.win(2, 634, 236, 766); c.H[w] = 0; c.rib(w, np.ones_like(c.X[w]), 4.3 * 1.1 * c.mm / 1.0 if False else 4.6, 0.85); c.rough[w] = 0.93
        if kind == 'tracktop':
            for v in (0.62, 0.84): yy = 640 + 60 * v; z = c.win(2, yy - 4, 236, yy + 4); k = st(2.6, 1.9, np.abs(c.Y[z] - yy)); c.tint[z] *= 1 - k; c.base[z] = np.where(k > 0.01, 0.60 * (0.74 + 0.30 * np.sqrt(np.clip(1 - (((c.X[z] * c.mm / 4.6) % 1 - 0.5) / 0.40) ** 2, 0, 1))), c.base[z])
    # молния спереди: 23 точки поперёк на 11.8 мм, 118 вдоль на восемь рядов сетки
    w = c.win(268, 634, 300, 764); x, y = (c.X[w] - 272) / 23 * 11.8, (c.Y[w] - 640) / 118 * 93; t = (((y / 3.6) % 1) < 0.56) * st(3.3, 2.9, np.abs(x)); lip = st(5.6, 6.4, np.abs(x)); tape = (1 - lip) * (1 - t); tone = {'bomber': 0.40, 'leather': 0.44, 'tracktop': 0.30, 'fleece': 0.16}[kind]; c.H[w] = 0.9 * t + lip * (1.7 - 0.5 * st(9.5, 11.8, np.abs(x))) + 0.05 * np.sin(y / 0.9 * 2 * np.pi) * tape; c.tint[w] = lip; c.base[w] = tone * t + dark * (1 - t); c.rough[w] = 0.34 * t + 0.86 * (1 - t); c.ao[w] = np.where(t > 0.3, 0.86, 1 - 0.55 * st(7.0, 3.4, np.abs(x))) ; c.rough[w] = c.rough[w] * (1 - lip) + lip * {'bomber': 0.68, 'tracktop': 0.70, 'leather': 0.42, 'fleece': 0.62}[kind]; c.stitch(L((272 + 23 * 8.6 / 11.8, 634), (272 + 23 * 8.6 / 11.8, 764)), 0, 3.4, 0.5, 0.05, 0.35)
    c.seam(F((0.0125, hem), (0.0125, yn)), 0.6, 1.2, 0.16, 0.30, seed=50); c.stitch(F((0.0185, hem + rib), (0.0185, yn)), 0, 3.4, 0.5, 0.05, 0.35, 0.10, seed=51)
    # бегунок, листочка, длинная молния, хлястик, карман на рукаве
    w = c.win(464, 636, 492, 698); c.put(w, 1.0, 0.0, 0.0, 0.33, 0.30, 1.0); c.H[w] += 0.15 * np.sin(c.Y[w] / 7 * 2 * np.pi)
    c.stitch(L((313, 664.5), (313, 644), (451, 644), (451, 664.5)), 2.2, 3.2, 0.5, 0.05, 0.35); w, ed = c.box(312, 642, 452, 668); c.ao[w] *= 1 - 0.25 * line(np.clip(ed, 0, 99), 1.6)
    if kind == 'bomber': c.stitch(L((312, 664), (452, 664)), 0, 3.2, 0.5, 0.05, 0.35)
    w = c.win(308, 684, 456, 710); y, x = (c.Y[w] - 697) / 9 * 7.5, (c.X[w] - 312) / 140 * 138; t = (((x / 3.2) % 1) < 0.56) * st(2.5, 2.1, np.abs(y)); lip = st(4.2, 5.0, np.abs(y)); c.H[w] = 0.9 * t + 1.5 * lip; c.tint[w] = lip; c.base[w] = tone * t + dark * (1 - t); c.rough[w] = (0.34 * t + 0.86 * (1 - t)) * (1 - lip) + lip * 0.42; c.ao[w] = np.where(t > 0.3, 0.86, 1 - 0.5 * st(5.4, 2.6, np.abs(y)))
    c.stitch(L((312, 754), (376, 754), (376, 724), (312, 724), (312, 754)), 2.4, 3.6, 0.6, 0.06, 0.4); c.snap(364, 739, 7.0, 0.42)
    if kind == 'bomber': P = L((312, 768), (422, 768), (422, 904), (312, 904), (312, 768)); c.stitch(P, 2.6, 3.2, 0.5, 0.05, 0.35, 0.12, seed=60); y0 = 768 + 136 * 0.80; w = c.win(320, y0 - 9, 414, y0 + 9); y, x = (c.Y[w] - y0) * 0.9, c.X[w] * 0.9; t = (((x / 3.2) % 1) < 0.56) * st(2.3, 1.9, np.abs(y)); lip = st(3.8, 4.6, np.abs(y)); c.H[w] = 0.9 * t + 1.3 * lip * st(8, 5, np.abs(y)); c.tint[w] = lip; c.base[w] = tone * t + dark * (1 - t); c.rough[w] = (0.34 * t + 0.86 * (1 - t)) * (1 - lip) + lip * 0.68; c.ao[w] = np.where(t > 0.3, 0.86, 1 - 0.5 * st(5, 2.4, np.abs(y))); [c.stitch(L((330, 772), (330, 850)), 14 * i, 3.2, 0.5, 0.05, 0.3) for i in ()]
    # тени от нашитого, подкладка
    w = c.win(998, 890, 1016, 920); c.put(w, 1.0, 0.0, 1.0, None, 0.5, 1.0); c.col[w] = 0.42; c.save(d, name)
def bomber(d, A, name): zipped(d, A, name, 'bomber')
def tracktop(d, A, name): zipped(d, A, name, 'tracktop')
def leather(d, A, name): zipped(d, A, name, 'leather')

def soft(d, A, name, kind):
    """футболка, поло, рубашка, свитер"""
    c = Cloth2D(A.k, 33); B = A.B; q = B.q; yn, hem = q['neck'], q['hem']; F = lambda *p: A.px('F', *np.array(p, float).T); K = lambda *p: A.px('B', *np.array(p, float).T); S = lambda *p: A.px('S', *np.array(p, float).T); lo = q['cap'] - q['slv']; L = lambda *p: np.array(p, float); f, b = B.pan['front'], B.pan['back']; nF, nB = A.px('F', f[-1, :B.nf + 1, 0], f[-1, :B.nf + 1, 1]), A.px('B', b[-1, :B.nb + 1, 0], b[-1, :B.nb + 1, 1]); every = c.win(0, 0, 1024, 1024)
    if kind == 'tee':
        c.jersey(1.0); e = frame(A, c, lambda p: c.seam(p, 0.40, 0.9, 0.12, 0.13, seed=int(p[0, 0])))
        for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1)): c.stitch(e[k], 2.6 * sd, 2.6, 0.45, 0.03, 0.22)
        for P, sd in ((nF, 1), (nB, 1)): c.seam(P, 0.5, 1.0, 0.10, 0.20, seed=4); c.stitch(P, -4.5 * sd, 2.6, 0.45, 0.03, 0.22); c.stitch(P, 4.5 * sd, 2.6, 0.45, 0.03, 0.22)
        for y in (0.021, 0.027): [c.stitch(G((-0.3 if G is S else 0, (lo if G is S else hem) + y), (0.32, (lo if G is S else hem) + y)), 0, 2.6, 0.45, 0.03, 0.26, 0.16 if y < 0.025 else 0, seed=int(y * 1e4)) for G in (F, K, S)]
        for y0 in (700, 740): w = c.win(2, y0 - 4, 250, y0 + 24); c.H[w] = 0; c.rib(w, np.ones_like(c.X[w]), 3.6, 0.55)
    elif kind == 'polo':
        c.pique(); e = frame(A, c, lambda p: c.seam(p, 0.45, 0.9, 0.12, 0.14, seed=int(p[0, 0])))
        for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1)): c.stitch(e[k], 2.6 * sd, 2.8, 0.45, 0.03, 0.24)
        for y in (0.022, 0.028): [c.stitch(G((0, hem + y), (0.32, hem + y)), 0, 2.8, 0.45, 0.03, 0.26, 0.14 if y < 0.025 else 0, seed=int(y * 1e4)) for G in (F, K)]
        w = c.win(A.sx - 4, 0, 1024, S((0, lo + 0.024))[0][1]); c.rib(w, np.ones_like(c.X[w]), 3.4, 0.55); c.seam(S((-0.3, lo + 0.024), (0.3, lo + 0.024)), 0.6, 1.0, 0.24, 0.2, seed=6); c.shadow(np.r_[nB[::-1]], 7, 0.4); c.shadow(nF, 5, 0.3)
        w = c.win(2, 758, 250, 900); c.H[w] = 0; c.rib(w, np.ones_like(c.X[w]), 2.6, 0.30); c.col[w] *= 1.06
        for y, t in ((772, 0.30), (779, 0.30)): z = c.win(2, y - 3, 250, y + 3); m = st(2.0, 1.3, np.abs(c.Y[z] - y)); c.tint[z] *= 1 - 0.0 * m; c.col[z] *= 1 - t * m  # две тёмные полоски по краю воротника
        c.stitch(L((277, 1004), (277, 698)), 0, 3.0, 0.5, 0.04, 0.3); c.shadow(F((0.0160, yn - q['fn'] - 0.152), (0.0160, yn - q['fn'])), 3, 0.35, -1); c.stitch(F((0, yn - q['fn'] - 0.152), (0.0150, yn - q['fn'] - 0.152)), 0, 3.0, 0.5, 0.04, 0.3)
    elif kind == 'shirt':
        c.poplin(1.0); e = frame(A, c, lambda p: c.seam(p, 0.45, 0.8, 0.18, 0.16, seed=int(p[0, 0])))
        for k, sd in (('sideB', 1), ('holeF', 1), ('holeB', 1), ('shB', -1)): c.stitch(e[k], 5.6 * sd, 2.6, 0.42, 0.04, 0.26, 0.10, seed=3); c.stitch(e[k], 1.4 * sd, 2.6, 0.42, 0.04, 0.22)
        for G in (F, K): c.stitch(G((0, hem + 0.008), (0.32, hem + 0.008)), 0, 2.6, 0.42, 0.04, 0.28, 0.20, seed=9)
        c.seam(K((0, yn - 0.105), (0.24, yn - 0.098)), 0.5, 0.9, 0.12, 0.18, seed=5); c.stitch(K((0, yn - 0.105), (0.24, yn - 0.098)), 2.0, 2.6, 0.42, 0.04, 0.26); P = K((0.018, yn - 0.106), (0.020, 1.16), (0.026, hem)); c.seam(P, 0.7, 1.2, 0.0, 0.07); z, dd, a = c.near(P, 16); c.H[z] += 0.5 * st(9, 0, np.abs(dd)) * (dd > 0) * st(260, 40, a); c.shadow(P, 5, 0.12, -1)  # складка от кокетки
        cy = lo + q.get('cuff_', 0.066); c.seam(S((-0.3, cy), (0.3, cy)), 0.8, 1.0, 0.75, 0.26, seed=11); c.stitch(S((-0.3, cy), (0.3, cy)), -2.4, 2.6, 0.42, 0.04, 0.3); c.stitch(S((-0.3, lo + 0.006), (0.3, lo + 0.006)), 0, 2.6, 0.42, 0.04, 0.3); X = 0.062; c.seam(S((X, lo), (X, lo + 0.066)), 0.6, 1.0, 0, 0.3); c.seam(S((X, lo + 0.066), (X + 0.004, lo + 0.19)), 0.5, 1.0, 0, 0.22); c.stitch(S((X - 0.012, lo + 0.07), (X - 0.010, lo + 0.19)), 0, 2.6, 0.42, 0.04, 0.26)
        c.shadow(nB, 8, 0.45); c.shadow(nF, 6, 0.35); c.shadow(F((0.0178, hem), (0.0178, yn)), 3.0, 0.40, -1); c.H[c.win(258, 694, 284, 1006)] *= 0.5; c.stitch(L((275.5, 1004), (275.5, 698)), 0, 5.0, 0.6, 0.04, 0.3)
        w = c.win(2, 758, 250, 900); c.H[w] *= 0.35; c.stitch(L((16, 842), (13.5, 769.5), (244, 769.5)), 0, 2.6, 0.42, 0.04, 0.28, 0.06, seed=12)
        P = L((330, 828), (330, 700), (430, 700), (430, 828)); c.stitch(P, 1.8, 2.6, 0.42, 0.04, 0.28, 0.08, seed=13); c.stitch(L((330, 806), (430, 806)), 0, 2.6, 0.42, 0.04, 0.28)
    else:
        c.knit(pu=6.2, pv=4.8, amp=0.85); e = frame(A, c, lambda p: c.seam(p, 0.9, 1.6, 0.20, 0.20, seed=int(p[0, 0])))
        for G, y0, h in ((F, hem, 0.058), (K, hem, 0.058), (S, lo, 0.060)):
            a = G((0, y0), (0, y0 + h)); w = c.win(A.fx - 4 if G is F else A.bx - 6 if G is K else A.sx - 4, a[0][1] - 6, {F: A.bx - 4, K: A.sx - 4, S: 1024}[G], a[1][1]); c.H[w] = 0; c.col[w] = 1; c.ao[w] = 1; c.rib(w, np.ones_like(c.X[w]), 6.0, 1.1); c.seam(L((w[1].start / SS - 2, a[1][1]), (w[1].stop / SS + 2, a[1][1])), 0.8, 1.4, 0.35, 0.22, seed=17)
        for P in (nF, nB): c.seam(P, 0.8, 1.4, 0.14, 0.24, seed=14)
        for y0 in (700, 740): w = c.win(2, y0 - 5, 250, y0 + 35); c.H[w] = 0; c.col[w] = 1; c.ao[w] = 1; c.rib(w, np.ones_like(c.X[w]), 5.6, 1.0)
    if kind in ('polo', 'shirt'): w = c.win(284, 700, 316, 732); c.put(w, 1.0, 0.0, 0.0, 0.62, 0.30, 1.0); c.button(300, 716, 13.2, 0.62, 0.28, thread=0.50, h=1.2)
    c.save(d, name)
def tee(d, A, name): soft(d, A, name, 'tee')
def polo(d, A, name): soft(d, A, name, 'polo')
def shirt(d, A, name): soft(d, A, name, 'shirt')
def sweater(d, A, name): soft(d, A, name, 'sweater')
def fleece(d, A, name): zipped(d, A, name, 'fleece')
