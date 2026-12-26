# Краска полицейской формы из uniform.py: ткань, швы, шевроны, погоны, жетон, ремень с кобурой. Знаки свои: щит, звезда и башня. Зовётся из wearpack.py.
import numpy as np
from wovetex import *
from uniform import KIT
from PIL import ImageDraw, ImageFont, ImageFilter
SANS = '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf'
NAVY, SILVER, GOLD, RED = (22, 29, 52), (206, 210, 214), (214, 172, 84), (138, 28, 34)

def star(cx, cy, r, k=0.42, n=5, a0=-90):
    return [(cx + np.cos(np.radians(a0 + i * 180 / n)) * r * (1 if i % 2 == 0 else k), cy + np.sin(np.radians(a0 + i * 180 / n)) * r * (1 if i % 2 == 0 else k)) for i in range(2 * n)]
def canvas_(a, fill=NAVY): return Image.new('RGBA', (int((a[2] - a[0]) * SS), int((a[3] - a[1]) * SS)), (*fill, 255))
def text(d, xy, t, size, fill, track=0, width=None):
    """надпись по центру xy; width — растянуть или сжать до этой ширины"""
    f = ImageFont.truetype(SANS, size); L = [f.getlength(c) for c in t]; w = int(sum(L) + track * (len(t) - 1)) + 4; h = int(size * 1.3); m = Image.new('L', (w, h)); q = ImageDraw.Draw(m); x = 2
    for c, l in zip(t, L): q.text((x, h / 2), c, 255, font=f, anchor='lm'); x += l + track
    b = m.getbbox(); m = m.crop((b[0], b[1], b[2], b[3])); m = m.resize((int(width), m.height), Image.LANCZOS) if width else m; d.im_.paste(Image.new('RGBA', m.size, (*fill, 255)), (int(xy[0] - m.width / 2), int(xy[1] - m.height / 2)), m)
def draw(im): d = ImageDraw.Draw(im); d.im_ = im; return d
def shield(cx, cy, w, h, n=14):
    """щит: прямой верх с выемками, книзу сходится в точку"""
    t = np.linspace(0, 1, n); R = [(cx + w * (1 - 0.06 * np.sin(q * np.pi)) * (1 if q < 0.45 else np.cos((q - 0.45) / 0.55 * np.pi / 2) ** 0.8), cy - h + 2 * h * q) for q in t]; return [(cx, cy - h * 1.10)] + R + [(2 * cx - x, y) for x, y in R[::-1]]
def emblem(d, cx, cy, r):
    """щит с башней и звездой"""
    d.polygon(shield(cx, cy, r * 0.86, r), fill=(*SILVER, 255)); d.polygon(shield(cx, cy, r * 0.76, r * 0.90), fill=(*RED, 255)); T = lambda *p: d.polygon([(cx + x * r, cy + y * r) for x, y in p], fill=(*SILVER, 255))
    T((-0.17, 0.52), (-0.17, 0.02), (0.17, 0.02), (0.17, 0.52)); T((-0.12, 0.02), (-0.12, -0.16), (0.12, -0.16), (0.12, 0.02)); T((-0.11, -0.16), (0, -0.50), (0.11, -0.16)); T((-0.44, 0.52), (-0.44, 0.24), (0.44, 0.24), (0.44, 0.52))
    for x in (-0.38, -0.27, 0.27, 0.38): T((x - 0.035, 0.24), (x - 0.035, 0.16), (x + 0.035, 0.16), (x + 0.035, 0.24))
    d.rectangle([cx - r * 0.055, cy + r * 0.30, cx + r * 0.055, cy + r * 0.52], fill=(*RED, 255)); d.polygon(star(cx, cy - r * 0.60, r * 0.17), fill=(*GOLD, 255))

def decal(c, a, im, rough=0.80, h=0.35, weave=0.03, edge=0.6):
    """нашивка: свой цвет вместо краски, светлое вышито выше тёмного, по краю обмётано"""
    w = c.win(*a); A = np.asarray(im, np.float32) / 255; rgb, al = A[..., :3], A[..., 3]; lum = ndimage.gaussian_filter(rgb.mean(-1), 1.2); x, y = c.X[w] * c.mm, c.Y[w] * c.mm; c.tint[w] *= 1 - al; c.base[w] *= 1 - al; c.paint.append((w, rgb, al))
    c.H[w] += al * (h * st(0.12, 0.5, lum) + weave * np.sin((x + y) / 0.9 * 2 * np.pi) * (1 - st(0.12, 0.5, lum)) + 0.05 * np.sin(x / 0.55 * 2 * np.pi) * st(0.12, 0.5, lum)); c.rough[w] = c.rough[w] * (1 - al) + rough * al
    e = np.minimum(np.minimum(c.X[w] - a[0], a[2] - c.X[w]), np.minimum(c.Y[w] - a[1], a[3] - c.Y[w])) * c.mm; c.ao[w] *= 1 - 0.30 * np.exp(-np.maximum(e, 0) / 1.2) * edge; c.col[w] *= 1 + 0.05 * np.sin((x - y) / 1.1 * 2 * np.pi) * al

def metal(c, a, tone=0.60, rgb=(1, 1, 1), rough=0.30, h=None, brush=0.03):
    w = c.win(*a); g = c.grain(1.4, 6)[w]; c.put(w, 1.0, 0.0 if h is None else h, 0.0, tone * (1 + brush * g), rough + 0.03 * g, 0.95); c.hues.append((w, rgb))
def hide(c, a, tone=0.050, rough=0.42):
    """чёрная кожа с зерном"""
    w = c.win(*a); g, b = c.grain(0.9)[w], c.grain(3.0)[w]; c.put(w, 1.0, 0.05 * g + 0.05 * b, 0.0, tone * (1 + 0.10 * g + 0.10 * b), rough + 0.04 * g, 0.94)
def plastic(c, a):
    w = c.win(*a); y = c.Y[w] * c.mm; r = 0.5 + 0.5 * np.cos(y / 4.2 * 2 * np.pi); c.put(w, 1.0, 0.5 * st(0.45, 0.6, r), 0.0, 0.055 + 0.02 * r, 0.52, 0.80 + 0.2 * r)

def kit(c, winter):
    """всё нашитое и навешенное; winter — меховой воротник, спина с надписью"""
    c.paint = []; K = KIT; L = lambda *p: np.array(p, float); z = lambda a, i=0: (a[0] - i, a[1] - i, a[2] + i, a[3] + i)
    # карманы, клапаны, листочки: своя ткань, двойная строчка
    for k in ('pocket', 'flap') + (('hand',) if winter else ()):
        x0, y0, x1, y1 = K[k]; P = L((x0 + 1, y1), (x0 + 1, y0 + 1), (x1 - 1, y0 + 1), (x1 - 1, y1)); w = c.win(x0 - 3, y0 - 3, x1 + 3, y1 + 3); c.H[w] *= 0.6; c.stitch(P, 2.4, 3.0, 0.5, 0.05, 0.35, 0.08, seed=int(x0 + y0)); c.stitch(P, 8.0, 3.0, 0.5, 0.05, 0.35)
        if k == 'pocket': c.shadow(L((x0, y1 - 26), (x1, y1 - 26)), 6, 0.45); xm = (x0 + x1) / 2; [c.seam(L((xm + s * 12, y0), (xm + s * 12, y1)), 0.5, 1.0, 0.0, 0.16) for s in (-1, 1)]
    # воротник
    if winter: furry(c, *K['fur'], (0.040, 0.135), (1.0, 0.98, 0.97)); furry(c, *K['furin'], (0.035, 0.110), (1.0, 0.98, 0.97)); furry(c, *K['tips'], (0.030, 0.190), (1.0, 0.98, 0.97), tips=True)
    else:
        for k in ('fur', 'furin'): x0, y0, x1, y1 = K[k]; w = c.win(x0 - 3, y0 - 3, x1 + 3, y1 + 3); c.H[w] *= 0.5; [c.stitch(L((x0 - 2, y), (x1 + 2, y)), o, 2.6, 0.45, 0.04, 0.30, 0.06, seed=int(y)) for y, o in ((y0, 5.0), (y1, -5.0))]
        w = c.win(243, 880, 282, 1018); c.H[w] *= 0.5; [c.stitch(L((x, 882), (x, 1016)), 0, 2.6, 0.45, 0.04, 0.30, 0.05, seed=int(x)) for x in (249, 275)]
    # спина и грудь: надпись из светоотражающей плёнки
    for k in (('back', 'name') if winter else ('name',)):
        a = K[k]; im = canvas_(a); d = draw(im); W, H = im.size; b = int(H * (0.045 if k == 'back' else 0.07)); d.rectangle([b, b, W - b - 1, H - b - 1], outline=(*SILVER, 255), width=max(2, int(H * 0.028))); text(d, (W / 2, H / 2), 'ПОЛИЦИЯ', int(H * 0.86), SILVER, track=int(H * 0.05), width=W * 0.88); decal(c, a, im, 0.42, 0.25)
    # шеврон
    a = K['arm']; im = canvas_(a); d = draw(im); W, H = im.size; d.rounded_rectangle([7, 7, W - 8, H - 8], 34, outline=(*GOLD, 255), width=9); d.rounded_rectangle([24, 24, W - 25, H - 25], 24, outline=(*SILVER, 255), width=3); text(d, (W / 2, H * 0.135), 'ПОЛИЦИЯ', 62, SILVER, width=W * 0.76); emblem(d, W / 2, H * 0.53, H * 0.285); text(d, (W / 2, H * 0.895), 'МОСКВА', 40, GOLD, track=5, width=W * 0.52); decal(c, a, im, 0.78, 0.45)
    # погон: просвет, звёзды, кант
    a = K['strap']; im = canvas_(a, (26, 33, 58)); d = draw(im); W, H = im.size; d.rectangle([0, 0, W, 9], fill=(*RED, 255)); d.rectangle([0, H - 10, W, H], fill=(*RED, 255)); d.rectangle([0, 0, 9, H], fill=(*RED, 255)); d.rectangle([0, H / 2 - 7, W, H / 2 + 6], fill=(*RED, 255)); [d.polygon(star(W * x, H * y, 33, a0=0), fill=(*GOLD, 255)) for x, y in ((0.24, 0.27), (0.24, 0.73), (0.44, 0.5))]; decal(c, a, im, 0.70, 0.55)
    # жетон
    a = K['badge']; w = c.win(*a); im = canvas_(a, (0, 0, 0)); d = draw(im); W, H = im.size; m = Image.new('L', (W, H)); q = ImageDraw.Draw(m); q.ellipse([4, 4, W - 5, H - 5], fill=150); q.ellipse([20, 22, W - 21, H - 23], fill=60); q.polygon(star(W / 2, H * 0.47, W * 0.30, 0.5, 8), fill=150); q.polygon(shield(W / 2, H * 0.47, W * 0.17, W * 0.20), fill=255); q.polygon(star(W / 2, H * 0.47, W * 0.11), fill=90); q.rounded_rectangle([W * 0.24, H * 0.77, W * 0.76, H * 0.90], 8, fill=230); q.text((W / 2, H * 0.835), '041-677', 0, font=ImageFont.truetype(SANS, 36), anchor='mm'); h = ndimage.gaussian_filter(np.asarray(m, np.float32) / 255, 1.6); metal(c, a, 0.62, (1.0, 0.97, 0.90), 0.28, 1.6 * h); c.ao[w] *= 0.62 + 0.38 * st(0.15, 0.6, h); c.base[w] *= 0.62 + 0.45 * h
    # кокарда: лучи, венок, щит со звездой
    a = K['cockade']; w = c.win(*a); W, H = (int((a[2] - a[0]) * SS), int((a[3] - a[1]) * SS)); m = Image.new('L', (W, H)); q = ImageDraw.Draw(m); q.ellipse([1, 1, W - 2, H - 2], fill=110); q.polygon(star(W / 2, H / 2, W * 0.49, 0.80, 24), fill=190); q.ellipse([W * 0.17, H * 0.17, W * 0.83, H * 0.83], fill=90); q.ellipse([W * 0.21, H * 0.21, W * 0.79, H * 0.79], fill=150); q.polygon(star(W / 2, H * 0.51, W * 0.27), fill=255); h = ndimage.gaussian_filter(np.asarray(m, np.float32) / 255, 1.3); metal(c, a, 0.62, (1.0, 0.80, 0.42), 0.26, 1.5 * h); c.ao[w] *= 0.55 + 0.45 * st(0.25, 0.7, h); c.base[w] *= 0.55 + 0.5 * h
    # ремень, пряжка, кожа, рация, металл
    hide(c, z(K['belt'], 2)); x0, y0, x1, y1 = K['belt']; [c.stitch(L((x0 - 2, y), (x1 + 2, y)), o, 3.6, 0.6, 0.0, 0.3, pale=0.20) for y, o in ((y0, 3.6), (y1, -3.6))]
    a = K['buckle']; w = c.win(*a); u, v = (c.X[w] - a[0]) / (a[2] - a[0]) * 2 - 1, (c.Y[w] - a[1]) / (a[3] - a[1]) * 2 - 1; m = Image.new('L', (w[1].stop - w[1].start, w[0].stop - w[0].start)); ImageDraw.Draw(m).polygon(star(m.width / 2, m.height / 2, m.height * 0.30), fill=255); e = np.maximum(np.abs(u), np.abs(v)); h = ndimage.gaussian_filter(np.asarray(m, np.float32) / 255, 1.5) + 0.8 * line(e - 0.80, 0.05); metal(c, z(a, 1), 0.50, (1.0, 0.95, 0.84), 0.34); c.H[w] = 1.1 * h; c.ao[w] = 0.72 + 0.28 * st(0, 0.5, h)
    hide(c, z(K['hide'], 1), 0.048, 0.46); a = K['hide']; P = L((a[0] + 1, a[3]), (a[0] + 1, a[1] + 1), (a[2] - 1, a[1] + 1), (a[2] - 1, a[3])); c.stitch(P, 5.0, 3.6, 0.6, 0.0, 0.3, pale=0.17); plastic(c, z(K['plastic'], 1)); metal(c, z(K['metal'], 1), 0.64, (1, 0.98, 0.94)); w = c.win(998, 985, 1024, 1024); c.put(w, 1.0, 0.0, 0.0, 0.045, 0.9, 1.0)

def bands(c, path, half=12.5):
    """светоотражающая полоса: две кромки, мелкая сетка"""
    w, d, a = c.near(path, half + 6); m = st(half + 0.4, half - 0.4, np.abs(d)); g = 0.5 + 0.25 * (np.cos(a / 1.7 * 2 * np.pi) + np.cos(d / 1.7 * 2 * np.pi)); c.put(w, m, 0.35 + 0.05 * g, 0.0, 0.60 + 0.10 * g, 0.36, 1.0); c.ao[w] *= 1 - 0.28 * line(np.abs(d) - half, 1.4)
    for o in (half - 2.0, 2.0 - half): c.stitch(path, o, 3.0, 0.5, 0.0, 0.2, pale=0.30)

def axes(A): f = lambda w: lambda *p: A.px(w, *np.array(p, float).T); return f('F'), f('B'), f('S')
def copcoat(d, A, name):
    c = Cloth2D(A.k, 31).canvas(0.8, 0.66); q = A.B.q; yn, hem, lo = q['neck'], q['hem'], q['cap'] - q['slv']; F, K, S = axes(A); wy = 1.030
    e = frame(A, c, lambda p: c.seam(p, 0.7, 1.0, 0.28, 0.20, seed=int(p[0, 0]))); [c.stitch(e[k], 2.4 * sd, 3.2, 0.5, 0.05, 0.35, 0.08, seed=3) for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1), ('sideB', 1))]
    # кокетка, подол и манжеты: строчки; под ремнём ткань собрана
    for G, y in ((F, yn - 0.165), (K, yn - 0.150)): c.seam(G((0, y), (0.24, y + 0.012)), 0.7, 1.0, 0.18, 0.2, seed=4); c.stitch(G((0, y), (0.24, y + 0.012)), -2.4, 3.2, 0.5, 0.05, 0.35)
    for G in (F, K): c.stitch(G((0, hem + 0.024), (0.33, hem + 0.024)), 0, 3.2, 0.5, 0.05, 0.35, 0.14, seed=5); [c.stitch(G((0, wy + o), (0.33, wy + o)), 0, 3.2, 0.5, 0.05, 0.35, 0.55, seed=6) for o in (0.030, -0.030)]; c.shadow(G((0, wy - 0.022), (0.33, wy - 0.022)), 9, 0.40, 0); bands(c, G((0, hem + 0.058), (0.292 if G is K else 0.30, hem + 0.058)))
    c.stitch(S((-0.3, lo + 0.026), (0.3, lo + 0.026)), 0, 3.2, 0.5, 0.05, 0.35, 0.20, seed=8); bands(c, S((A.x0 + 0.004, lo + 0.150), (A.x0 + A.sw - 0.004, lo + 0.150)))
    c.stitch(F((0.0265, hem), (0.0265, yn)), 0, 3.2, 0.5, 0.05, 0.35, 0.08, seed=9); c.shadow(F((0.032, hem), (0.032, yn)), 4, 0.35, -1)
    for i in range(6): p = F((0, hem + 0.050 + i * 0.106))[0]; c.snap(A.fx, p[1], 6.4, 0.34)
    kit(c, True); c.save(d, name)
def copshirt(d, A, name):
    c = Cloth2D(A.k, 32).poplin(0.85); q = A.B.q; yn, hem, lo = q['neck'], q['hem'], q['cap'] - q['slv']; F, K, S = axes(A)
    e = frame(A, c, lambda p: c.seam(p, 0.4, 0.8, 0.14, 0.16, seed=int(p[0, 0]))); [c.stitch(e[k], 2.0 * sd, 2.6, 0.45, 0.04, 0.28, 0.05, seed=3) for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1), ('sideB', 1))]
    # кокетка со складкой, пояс на резинке, подгиб рукава
    c.seam(K((0, yn - 0.120), (0.24, yn - 0.110)), 0.5, 0.9, 0.10, 0.18, seed=4); c.stitch(K((0, yn - 0.120), (0.24, yn - 0.110)), -2.0, 2.6, 0.45, 0.04, 0.28); c.seam(K((0.028, yn - 0.12), (0.028, yn - 0.32)), 0.4, 1.4, 0.0, 0.10)
    for G in (F, K): [c.stitch(G((0, hem + o), (0.33, hem + o)), 0, 2.6, 0.45, 0.04, 0.3, 0.60, seed=5) for o in (0.044, 0.024, 0.008)]
    c.stitch(S((-0.3, lo + 0.022), (0.3, lo + 0.022)), 0, 2.6, 0.45, 0.04, 0.28, 0.06, seed=8); c.shadow(F((0.018, hem), (0.018, yn)), 3, 0.30, -1); kit(c, False); c.save(d, name)

def cordura(c, a, tone=0.076, rough=0.80, edge=True, seed=1):
    """чёрная кордура: крупное переплетение, по краю тесьма и строчка"""
    w = c.win(a[0] - 1, a[1] - 1, a[2] + 1, a[3] + 1); x, y = c.X[w] * c.mm, c.Y[w] * c.mm; g = c.grain(1.2)[w]; q = np.sin(x / 1.15 * 2 * np.pi) * np.sin(y / 1.15 * 2 * np.pi); c.put(w, 1.0, 0.07 * q + 0.05 * g, 0.0, tone * (1 + 0.16 * q + 0.10 * g), rough, 0.92)
    if edge: L = np.array([(a[0], a[1]), (a[2], a[1]), (a[2], a[3]), (a[0], a[3]), (a[0], a[1])], float); w, d, _ = c.near(L, 12); m = st(9.4, 8.6, np.abs(d)); c.put(w, m, 0.45, 0.0, tone * 0.82, 0.70, 0.95); c.stitch(L, 6.6, 3.0, 0.6, 0.0, 0.25, pale=0.13); c.stitch(L, -6.6, 3.0, 0.6, 0.0, 0.25, pale=0.13); c.shadow(L, 11, 0.18)
def webbing(c, a, y0, n, step, h, tone=0.090, bar=38.0):
    """стропы жилета рядами: лента, закрепки через равные промежутки"""
    for i in range(n):
        y = y0 - i * step; w, d, s = c.near(np.array([(a[0] + 9, y), (a[2] - 9, y)], float), h / 2 + 4); m = st(h / 2 + 0.3, h / 2 - 0.3, np.abs(d)); r = np.cos(s / 1.6 * 2 * np.pi); k = np.abs((s / bar + 0.5) % 1 - 0.5) * bar; b = st(1.6, 1.0, k); c.put(w, m, 1.15 - 0.55 * b + 0.05 * r + 0.25 * np.sin(np.clip(k / (bar / 2), 0, 1) * np.pi) ** 0.6, 0.0, tone * (1 + 0.12 * r - 0.25 * b) + 0.045 * b * (np.cos(d / 0.9 * 2 * np.pi) > 0.2), 0.74, 1.0); c.ao[w] *= 1 - 0.40 * line(np.abs(d) - h / 2 - 1.2, 1.6) * (1 - m)
def omon(d, A, name):
    from uniform import OMON as K
    c = Cloth2D(A.k, 34).canvas(0.9, 0.74); q = A.B.q; yn, hem, lo = q['neck'], q['hem'], q['cap'] - q['slv']; F, G, S = axes(A); c.paint = []; L = lambda *p: np.array(p, float); r = lambda v: line((v + 3.1) % 6.2 - 3.1, 0.30); c.H += 0.045 * np.maximum(r(c.X * c.mm), r(c.Y * c.mm))  # рипстоп
    e = frame(A, c, lambda p: c.seam(p, 0.7, 1.0, 0.26, 0.20, seed=int(p[0, 0]))); [c.stitch(e[k], o * sd, 3.2, 0.5, 0.05, 0.35, 0.08, seed=3) for k, sd in (('holeF', 1), ('holeB', 1), ('shB', -1), ('sideB', 1)) for o in (2.4, 7.0)]
    for P in (F((0, hem + 0.020), (0.33, hem + 0.020)), G((0, hem + 0.020), (0.33, hem + 0.020)), S((-0.3, lo + 0.022), (0.3, lo + 0.022))): c.stitch(P, 0, 3.2, 0.5, 0.05, 0.35, 0.2, seed=5)
    # налокотник: второй слой ткани
    P = S((-0.052, lo + 0.215), (0.060, lo + 0.215), (0.060, lo + 0.390), (-0.052, lo + 0.390), (-0.052, lo + 0.215)); c.seam(P, 0.8, 1.0, 0.12, 0.2, seed=6); c.stitch(P, 2.6, 3.2, 0.5, 0.05, 0.35); c.stitch(P, -2.6, 3.2, 0.5, 0.05, 0.35)
    a = (898, 698, 1012, 772); w = c.win(*a); c.H[w] *= 0.6; [c.stitch(L((a[0], y), (a[2], y)), 0, 3.0, 0.5, 0.05, 0.3, 0.1, seed=int(y)) for y in (706, 764)]
    for k in ('panel', 'pad', 'pouch', 'belt'): cordura(c, K[k])
    a = K['panel']; webbing(c, a, a[3] - 118, 5, 37 * c.k / 1000 * 1.0, 25)
    a = K['pouch']; webbing(c, a, a[1] + 20, 1, 1, 20); hide(c, K['hide'], 0.050, 0.50); c.stitch(L((K['hide'][0] + 5, K['hide'][1] + 5), (K['hide'][2] - 5, K['hide'][1] + 5)), 0, 3.6, 0.6, 0.0, 0.3, pale=0.12)
    # пластик: шлем, наколенники, рация; стекло забрала
    for k, tone, rough in (('shell', 0.050, 0.40), ('plastic', 0.062, 0.46), ('knee', 0.066, 0.60), ('buckle', 0.060, 0.40)): z = K[k]; w = c.win(z[0] - 1, z[1] - 1, z[2] + 1, z[3] + 1); g, b = c.grain(1.0)[w], c.grain(14)[w]; f = np.clip(c.grain(0.8, 16)[w] - 2.3, 0, 1); c.put(w, 1.0, 0.035 * g, 0.0, tone * (1 + 0.10 * g + 0.08 * b) + 0.05 * f, np.clip(rough + 0.05 * b + 0.15 * f, 0, 1), 0.96)
    z = K['visor']; w = c.win(z[0] - 1, z[1] - 1, z[2] + 1, z[3] + 1); v = (c.Y[w] - z[1]) / (z[3] - z[1]); c.put(w, 1.0, 0.0, 0.0, 0.012 + 0.020 * (1 - v), 0.07, 1.0); c.hues.append((w, (0.92, 0.98, 1.06))); z = K['metal']; metal(c, (z[0] - 1, z[1] - 1, z[2] + 1, z[3] + 1), 0.42, (1, 0.98, 0.94), 0.36)
    # надписи на липучке и шеврон
    for k in ('big', 'name'): a = K[k]; im = canvas_(a, (16, 17, 19)); t = draw(im); W, H = im.size; b = int(H * 0.05); t.rectangle([b, b, W - b - 1, H - b - 1], outline=(*SILVER, 255), width=max(2, int(H * 0.025))); text(t, (W / 2, H / 2), 'ОМОН', int(H * 0.90), SILVER, track=int(H * 0.08), width=W * (0.80 if k == 'big' else 0.62)); decal(c, a, im, 0.45, 0.25)
    a = K['arm']; im = canvas_(a, (16, 17, 19)); t = draw(im); W, H = im.size; t.rounded_rectangle([7, 7, W - 8, H - 8], 34, outline=(120, 124, 128, 255), width=8); text(t, (W / 2, H * 0.14), 'ОМОН', 62, SILVER, width=W * 0.60); emblem(t, W / 2, H * 0.53, H * 0.285); text(t, (W / 2, H * 0.89), 'МОСКВА', 38, SILVER, track=5, width=W * 0.52); decal(c, a, im, 0.78, 0.45)
    w = c.win(998, 985, 1024, 1024); c.put(w, 1.0, 0.0, 0.0, 0.020, 0.9, 1.0); c.save(d, name)
