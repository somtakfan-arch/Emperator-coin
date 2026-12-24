# Голые ветки для зимы. Раскладка ячеек та же, что у tex/leaves.webp: липа слева сверху, ель справа сверху, берёза слева снизу, клён справа снизу.
# python3 -I twigs.py leaves.webp куда/ → twigs.webp (чистые ветки) и twigsnow.webp (на ветках лежит снег)
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np

S, N = 4, 512  # рисуем вчетверо крупнее, ячейка 512
src, out = Image.open(sys.argv[1]).convert("RGBA"), sys.argv[2]


def fan(kind, seed):
    R = random.Random(seed); segs = []  # (x0, y0, x1, y1, толщина0, толщина1)
    if kind == "lime": stems, spread, side, sub, width, step, zig = 7, 56, (38, 58), 0.42, 4.6, 0.062, 5
    elif kind == "birch": stems, spread, side, sub, width, step, zig = 9, 60, (22, 38), 0.36, 3.2, 0.050, 3
    else: stems, spread, side, sub, width, step, zig = 6, 56, (40, 54), 0.44, 5.4, 0.125, 3

    def grow(x, y, a, L, w, lvl):
        # ветка ломаная: чуть изгибается вверх (у берёзы вниз), от неё в стороны веточки
        n = max(3, int(L / 0.022)); d = L / n; t = 0; nxt = 0.10 + 0.1 * R.random(); sd = R.choice((-1, 1)); curl = (0.9 if kind != "birch" else -0.5) * (-a / 60) * 10
        for i in range(n):
            a += curl / n + (R.random() - 0.5) * zig; x1, y1 = x + math.sin(math.radians(a)) * d, y + math.cos(math.radians(a)) * d
            k = i / n; w0, w1 = w * (1 - 0.68 * k), w * (1 - 0.68 * (i + 1) / n)
            if not (0.012 < x1 < 0.988 and 0.0 <= y1 < 0.985): return
            segs.append((x, y, x1, y1, w0, w1, lvl)); x, y = x1, y1; t += d
            if lvl < 3 and t / L > nxt:
                nxt = t / L + step * (1.1 if lvl == 0 else 2.1 if lvl == 1 else 3.4) / max(L, 0.2) * (0.7 + 0.6 * R.random()) * 0.62
                for q in ((-1, 1) if kind == "maple" else (sd,)): grow(x, y, a + q * (side[0] + (side[1] - side[0]) * R.random()), L * sub * (1.08 - 0.72 * t / L) * (0.65 + 0.6 * R.random()), max(1.35, w1 * 0.62), lvl + 1)
                sd = -sd
    for i in range(stems):
        q = (i + 0.5) / stems * 2 - 1; grow(0.5 + q * 0.006, 0.02, q * spread + (R.random() - 0.5) * 9, (0.95 - 0.24 * abs(q)) * (0.80 + 0.2 * R.random()), width, 0)
    return segs


BARK = {"lime": ((98, 86, 78), (62, 53, 50)), "birch": ((88, 73, 72), (56, 45, 47)), "maple": ((110, 101, 92), (72, 65, 60))}


def draw(kind, seed, snowy):
    M = N * S; im = Image.new("RGBA", (M, M), BARK[kind][0] + (0,)); d = ImageDraw.Draw(im); hi, lo = BARK[kind]; R = random.Random(seed + 5); segs = fan(kind, seed)
    P = lambda x, y: (x * M, M - y * M)
    for x0, y0, x1, y1, w0, w1, lvl in sorted(segs, key=lambda s: -s[6]):
        q = R.random() * 0.35 + 0.2 * lvl; c = tuple(int(a + (b - a) * min(1, q)) for a, b in zip(hi, lo)); w = (w0 + w1) / 2 * S; a, b = P(x0, y0), P(x1, y1)
        d.line([a, b], fill=c + (255,), width=max(3, round(w))); r = w / 2; d.ellipse([b[0] - r, b[1] - r, b[0] + r, b[1] + r], fill=c + (255,))
        if w > 2.4 * S: d.line([(a[0] - r * 0.45, a[1]), (b[0] - r * 0.45, b[1])], fill=tuple(min(255, int(v * 1.35)) for v in c) + (255,), width=max(1, round(w * 0.24)))
    # почки
    for x0, y0, x1, y1, w0, w1, lvl in segs:
        if R.random() < (0.10 if lvl else 0.04): p = P(x1, y1); r = (2.0 if kind != "birch" else 1.4) * S * 0.62; c = (112, 70, 58) if kind == "lime" else (92, 74, 58); d.ellipse([p[0] - r, p[1] - r * 1.4, p[0] + r, p[1] + r * 1.1], fill=c + (255,))
    if snowy:  # снег лежит сверху на пологих ветках, рвётся и сыплется
        run = 0
        for x0, y0, x1, y1, w0, w1, lvl in segs:
            fl = abs(x1 - x0) / (math.hypot(x1 - x0, y1 - y0) or 1); run = run - 1 if run > 0 else (R.randint(5, 16) if R.random() < 0.13 + 0.5 * fl * fl else 0)
            if run <= 0 or fl < 0.28: continue
            w = (w0 + w1) / 2; h = (1.1 + w * 0.42 + 1.2 * R.random()) * fl; a, b = P(x0, y0), P(x1, y1); up = (w * 0.34 + h * 0.5) * S; v = 236 + R.randint(-8, 10)
            d.line([(a[0], a[1] - up), (b[0], b[1] - up)], fill=(v, v + 2 if v < 253 else 255, 255, 255), width=max(3, round(h * S))); r = h * S / 2; d.ellipse([b[0] - r, b[1] - up - r, b[0] + r, b[1] - up + r], fill=(v, v, min(255, v + 6), 255))
    # уменьшаем с учётом прозрачности, чтобы края не темнели
    a = np.asarray(im, np.float32) / 255; al = a[..., 3:4]; pm = np.concatenate([a[..., :3] * al, al], 2).reshape(N, S, N, S, 4).mean((1, 3)); rgb = np.where(pm[..., 3:4] > 1e-4, pm[..., :3] / np.maximum(pm[..., 3:4], 1e-4), np.array(BARK[kind][0]) / 255)
    return Image.fromarray((np.concatenate([rgb, pm[..., 3:4]], 2) * 255 + 0.5).clip(0, 255).astype(np.uint8), "RGBA")


def spruce(snowy):
    im = src.crop((N, 0, 2 * N, N)); a = np.asarray(im, np.float32) / 255; rgb, al = a[..., :3] * np.array([0.92, 0.98, 1.02]), a[..., 3]
    if snowy:  # шапки снега: там, где лапа густая, с рваным краем, сверху светлее
        blur = lambda q, r: np.asarray(Image.fromarray((q * 255).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
        rs = np.random.RandomState(4); n1, n2 = blur(rs.rand(N, N), 7), blur(rs.rand(N, N), 2.2); n1 = (n1 - n1.mean()) / n1.std(); n2 = (n2 - n2.mean()) / n2.std()
        dens = blur(al, 5); k = ((dens - 0.62) * 6 + n1 * 0.55 + n2 * 0.35 - 0.15).clip(0, 1) * (al > 0.1); up = np.roll(k, 3, 0); shade = (0.90 + 0.10 * (k - up).clip(-1, 1)) [..., None]
        k = k[..., None]; rgb = rgb * (1 - k) + np.array([0.93, 0.95, 0.99]) * shade * k
    return Image.fromarray((np.concatenate([rgb, al[..., None]], 2) * 255 + 0.5).clip(0, 255).astype(np.uint8), "RGBA")


for name, snowy in (("twigs", 0), ("twigsnow", 1)):
    A = Image.new("RGBA", (2 * N, 2 * N)); A.paste(draw("lime", 11, snowy), (0, 0)); A.paste(spruce(snowy), (N, 0)); A.paste(draw("birch", 23, snowy), (0, N)); A.paste(draw("maple", 31, snowy), (N, N))
    A.save(f"{out}/{name}.webp", quality=88, method=6, exact=True); al = np.asarray(A)[..., 3] / 255
    print(name, "покрытие:", [round(float((al[y:y + N, x:x + N] > 0.38).mean()), 3) for y in (0, N) for x in (0, N)])
