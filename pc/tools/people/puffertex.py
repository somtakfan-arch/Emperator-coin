# Ткань пуховика: рисуем прямо по развёртке из puffer.py, она в метрах, строчки идут ровными линиями.
# У строчек нейлон собран в мелкие складки, к середине ряда они сливаются в крупные. Плюс молния, карманы на молнии, резинка на подоле и манжетах, флис внутри ворота.
# Зовётся из puffer.py, отдельно: python puffertex.py <папка>
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reshape import st
from hoodtex import line, dash
from puffer import POCK, NAME, STRIP, BODY, PITCH, BAND, SLV, SP, CUFF, CX, HALF, V0, SV0, SW, SX, CC, CV
from scipy import ndimage
from PIL import Image
SS, OUT, MM = 3, 1024, 1.14  # запас точек, размер, миллиметров в точке картинки
n = OUT * SS

def noise1(seed, m=4096):
    g = np.random.default_rng(seed).normal(size=m).astype(np.float32); return g / 1.0
def smooth1(g, x):
    """гладкий одномерный шум: x в узлах"""
    return ndimage.map_coordinates(g, [np.mod(x, len(g))], order=3, mode='grid-wrap', prefilter=False)
def noise2(x, y, seed):
    G = np.random.default_rng(seed).normal(size=(256, 256)).astype(np.float32); return ndimage.map_coordinates(G, [np.mod(y, 256), np.mod(x, 256)], order=3, mode='grid-wrap', prefilter=False) * 1.9

def gather(x, d, seed, k=1.0):
    """складки, которые расходятся от строчки. x вдоль неё, d от неё, мм. У шва частые и глубокие, дальше реже: мелкие сливаются в крупные"""
    out = np.zeros_like(x); a = np.abs(d); s = np.sign(d)
    for j, (lam, amp, reach) in enumerate(((4.6, 0.55, 7.0), (8.5, 1.45, 14.0), (16.0, 2.30, 25.0), (34.0, 2.10, 42.0))):
        up = noise1(seed * 97 + j * 7 + 1); dn = noise1(seed * 97 + j * 7 + 4); lean = 0.22 * smooth1(noise1(seed * 97 + j * 7 + 9), x / (lam * 5)) ; q = (x + lean * d) / (lam * 0.62); v = np.where(s >= 0, smooth1(up, q), smooth1(dn, q)); v = v / 0.62; f = 1 - np.exp(-np.abs(v) * 1.35)  # острые впадины, круглые гребни
        env = np.exp(-(a / reach) ** 1.5) * (0.35 + 0.65 * st(0.0, 0.25 * reach, a)); out += amp * (f - 0.5) * env
    return out * k

def bake(d):
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); X, Y = (xx + 0.5) / SS, OUT - (yy + 0.5) / SS; del xx, yy
    H = np.zeros((n, n), np.float32); col, ao, tint = np.ones((n, n), np.float32), np.ones((n, n), np.float32), np.ones((n, n), np.float32); base = np.zeros((n, n), np.float32); rough = np.full((n, n), 0.57, np.float32)
    warp = lambda x, y, s: (x + 3.2 * noise2(x / 34, y / 30, s) + 1.0 * noise2(x / 11, y / 11, s + 1), y + 1.6 * noise2(x / 28, y / 34, s + 2))
    def put(m, h=None, c=None, a=None, r=None):
        if h is not None: H[m] += h
        if c is not None: col[m] *= c
        if a is not None: ao[m] *= a
        if r is not None: rough[m] = r
    def rows(sl, x0, y0, pitch, count, ku, seed, calm=None, vert=False):
        """стёжка: строчки через pitch точек, ku — миллиметров в точке вдоль строчки"""
        x, y = (Y[sl], X[sl]) if vert else (X[sl], Y[sl]); xm = (x - x0) * ku; v = (y - y0) / pitch; k = np.clip(np.round(v), 0, count).astype(int); dm = (v - k) * pitch * MM; h = np.zeros_like(x); keep = 1 if calm is None else calm; wx, wy = warp(xm, v * pitch * MM, seed)
        for i in range(count + 1):  # складки обеих строчек ряда складываются и гаснут, не доходя до соседней
            e = (v - i) * pitch * MM; q = abs(pitch) * MM; m = np.abs(e) < q
            if m.any(): h[m] += gather(wx[m] + 977 * i, e[m], seed * 31 + i) * st(q, q * 0.55, np.abs(e[m]))
        soft = noise2(wx / 26, (v * pitch * MM) / 20, seed + 40) * 0.80 + noise2(wx / 9, (v * pitch * MM) / 9, seed + 41) * 0.12; g = line(dm, 1.5); s = line(dm, 0.62) * dash(xm / 1000, 0.0036, 0.66)
        H[sl] += (h + soft * st(2, 14, np.abs(dm))) * keep - 1.15 * g * keep + 0.35 * s * keep; col[sl] *= 1 - (0.30 * g - 0.10 * s) * keep; ao[sl] *= 1 - (0.38 * line(dm, 5.0) + 0.25 * g) * keep; rough[sl] = np.where(g * keep > 0.4, 0.62, rough[sl]); return xm, v, dm
    def seam(sl, e, along, seed, k=1.0, deep=1.3):
        """шов поперёк строчек: канавка и короткие складки от неё. e — расстояние до шва, мм"""
        H[sl] += gather(along, e, seed, 0.55 * k) * st(16, 4, np.abs(e)) - deep * line(e, 1.7); col[sl] *= 1 - 0.28 * line(e, 1.3); ao[sl] *= 1 - 0.40 * line(e, 3.2)

    # ── корпус: перед и спинка ──
    yb, yt = V0 + BAND, V0 + BAND + BODY * PITCH
    for side in (0, 1):
        sl = np.s_[int((OUT - yt - 4) * SS):int((OUT - V0 + 3) * SS), int((CX[side] - HALF - 6) * SS):int((CX[side] + HALF + 6) * SS)]; x, y = X[sl], Y[sl]; xm = np.abs(x - CX[side]) * MM; sx = np.sign(x - CX[side]); calm = np.ones_like(x); v = (y - yb) / PITCH
        if side == 0:  # планка молнии и карманы
            a, b = map(np.array, POCK); q = np.stack([xm, v * PITCH * MM], -1); A, B = a * [1, PITCH * MM], b * [1, PITCH * MM]; w = B - A; ln = np.linalg.norm(w); t = ((q - A) @ w) / ln ** 2; tc = np.clip(t, 0, 1); pd = np.linalg.norm(q - A - tc[..., None] * w, axis=-1); calm = st(13.5, 17.0, xm) * st(6.5, 10.5, pd)
        calm = calm * st(-0.02, 0.02, v); rows(sl, CX[side], yb, PITCH, BODY, MM, 3 + side * 5, calm)
        seam(sl, (HALF * SS - np.abs(x - CX[side]) * SS) / SS * MM, y * MM, 71 + side)
        if side == 0:
            # планка: ткань сходится к молнии короткими складками, край прострочен, лента и зубья
            H[sl] += gather(y * MM, xm - 15.2, 55, 0.7) * st(13.4, 15.0, xm) * st(40, 24, xm) - 1.2 * line(xm - 15.2, 1.5); ao[sl] *= 1 - 0.35 * line(xm - 15.2, 2.6); s = line(xm - 11.6, 0.6) * dash(y * MM / 1000, 0.0036, 0.66); H[sl] += 0.9 * st(15.0, 13.8, xm) * st(5.6, 6.6, xm) + 0.3 * s; col[sl] *= 1 + 0.10 * s
            z = st(6.2, 5.4, xm) * (v > -BAND / PITCH - 0.1); tooth = ((y * MM / 3.0 + (sx > 0) * 0.5) % 1 < 0.56) * st(3.3, 2.7, xm); H[sl] = H[sl] * (1 - z) + (0.9 * tooth - 0.4) * z; tint[sl] *= 1 - z; base[sl] = np.where(z > 0.02, 0.085 + 0.27 * tooth, base[sl]); rough[sl] = rough[sl] * (1 - z) + (0.86 - 0.46 * tooth) * z; ao[sl] *= 1 - 0.30 * line(xm - 6.2, 1.6)
            # карманы: молния наискось, по краям валик
            on = (t > -0.02) & (t < 1.02); u = t * ln; lip = line(pd - 4.6, 1.7) * st(-0.02, 0.02, t) * st(1.02, 0.98, t); H[sl] += 1.25 * lip; z = st(2.9, 2.2, pd) * on; tooth = ((u / 3.0 + (((q[..., 0] - A[0]) * w[1] - (q[..., 1] - A[1]) * w[0]) > 0) * 0.5) % 1 < 0.56) * st(2.0, 1.4, pd); H[sl] = H[sl] * (1 - z) + (0.5 * tooth - 1.0) * z; tint[sl] *= 1 - z; base[sl] = np.where(z > 0.02, 0.075 + 0.24 * tooth, base[sl]); rough[sl] = rough[sl] * (1 - z) + 0.6 * z; ao[sl] *= 1 - 0.45 * line(pd - 3.2, 1.6) * on; mid = st(-0.03, 0.01, t) * st(1.03, 0.99, t); s = line(pd - 8.0, 0.6) * dash(u / 1000, 0.0036, 0.66) * mid; H[sl] += 0.3 * s; col[sl] *= 1 + 0.10 * s - 0.18 * line(pd - 8.0, 1.3) * mid
            pu = np.maximum(np.abs(((q - A) @ np.array([-w[1], w[0]])) / ln) - 2.2, np.abs(u - 9.0) - 8.0); z = st(0.5, -0.3, pu); H[sl] = H[sl] * (1 - z) + 1.6 * z; tint[sl] *= 1 - z; base[sl] = base[sl] * (1 - z) + 0.46 * z; rough[sl] = rough[sl] * (1 - z) + 0.34 * z; ao[sl] *= 1 - 0.35 * line(pu, 1.4) * (pu > 0)
        # кромка подола: резинка в мелкую сборку
        z = st(0.02, -0.02, v) * (y > V0 - 2); f = gather(np.abs(x - CX[side]) * sx * MM * 1.9, (v * PITCH + BAND / 2) * MM * 0.5, 90 + side, 0.75); cut = np.ones_like(x) if side else st(5.6, 7.0, xm); H[sl] += f * z * cut; rough[sl] = np.where((z > 0.5) & (cut > 0.5), 0.60, rough[sl]); col[sl] *= 1 - 0.06 * z * cut
    # ── рукава ──
    for i in (0, 1):
        y0, y1 = SV0 + CUFF, SV0 + CUFF + SLV * SP; sl = np.s_[max(0, int((OUT - y1 - 4) * SS)):int((OUT - SV0 + 3) * SS), int(max(0, SX[i] - 3) * SS):int((SX[i] + SW + 3) * SS)]; x, y = X[sl], Y[sl]; v = (y - y0) / SP; rows(sl, SX[i], y0, SP, SLV, 1.10, 21 + i * 4, st(-0.02, 0.02, v)); e = np.minimum(np.abs(x - SX[i]), np.abs(SX[i] + SW - x)) * MM; seam(sl, e, y * MM, 81 + i, 0.8)
        z = st(0.02, -0.02, v); H[sl] += gather(x * MM * 1.5, (v * SP + CUFF / 2) * MM * 0.5, 95 + i, 0.8) * z; rough[sl] = np.where(z > 0.5, 0.60, rough[sl]); col[sl] *= 1 - 0.06 * z
    # ── ворот: снаружи две строчки, внутри флис ──
    sl = np.s_[max(0, int((OUT - CV - 444) * SS)):int((OUT - CV + 4) * SS), int((CC[0] - 4) * SS):int((CC[1] + 6) * SS)]; x, y = X[sl], Y[sl]; o = (CC[1] - x); out = st(83, 79, o); rows(sl, CV, CC[1], -33, 1, 1.12, 33, out * st(62, 50, o), True); inn = 1 - out; fz = noise2(x / 1.5, y / 1.5, 61) * 0.55 + noise2(x / 4.2, y / 4.2, 62) * 0.8; H[sl] = H[sl] * out + fz * 0.42 * inn; rough[sl] = np.where(inn > 0.5, 0.95, rough[sl]); col[sl] *= 1 - inn * (0.20 - 0.10 * fz)
    e = np.minimum(np.abs(y - CV), np.abs(CV + 440 - y)) * MM; z = st(6.0, 5.2, e) * out; tooth = (((x * MM) / 3.0) % 1 < 0.56) * st(3.2, 2.6, e); H[sl] = H[sl] * (1 - z) + (0.9 * tooth - 0.4) * z; tint[sl] *= 1 - z; base[sl] = np.where(z > 0.02, 0.085 + 0.27 * tooth, base[sl]); rough[sl] = rough[sl] * (1 - z) + (0.86 - 0.46 * tooth) * z; H[sl] -= 1.0 * line(e - 9.0, 1.4) * out; ao[sl] *= 1 - 0.3 * line(e - 9.0, 2.4) * out
    # ── мелкая мятость нейлона, пятна цвета ──
    r = 1 - np.abs(noise2(X / 6.0 + noise2(X / 13, Y / 13, 72) * 0.5, Y / 6.0, 70)) ** 0.7; H += 0.16 * r * tint * (rough < 0.7); col *= 1 + 0.025 * noise2(X / 30, Y / 30, 73) + 0.012 * noise2(X / 3, Y / 3, 74); rough += 0.05 * noise2(X / 22, Y / 22, 75) * (tint > 0.5)
    cav = ndimage.gaussian_filter(H, 4.0 * SS) - H; ao *= 1 - np.clip(cav * 0.16, -0.06, 0.45); ao = np.clip(ao, 0.15, 1); col *= 1 - np.clip(cav * 0.05, -0.05, 0.14)
    px = MM / SS; nx, ny = -np.gradient(H, axis=1) / px, np.gradient(H, axis=0) / px; l = np.hypot(nx, ny); g = np.minimum(1, 0.95 / (l + 1e-6)); nx, ny = nx * g, ny * g; nz = 1 / np.sqrt(1 + nx * nx + ny * ny); nx, ny = nx * nz, ny * nz; down = lambda q: q.reshape(OUT, SS, OUT, SS, -1).mean((1, 3))
    NM = down(np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.clip(rough, 0.2, 1), ao], 2)); rgb = np.where(tint > 0.5, 0.455 * col, base); C1 = down(np.stack([rgb] * 3 + [tint], 2))
    # полоса внизу: металл бегунка
    k = OUT - 30; C1[k:, 240:360, :3] = 0.52; C1[k:, 240:360, 3] = 0; NM[k:, 240:360, :2] = 0.5; NM[k:, 240:360, 2] = 0.34; NM[k:, 240:360, 3] = 1
    save = lambda a, f, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=5, exact=True); [os.makedirs(f'{d}/{x}', exist_ok=True) for x in ('cloth', 'clothn')]; save(C1, f'{d}/cloth/{NAME}.webp', 90); save(NM, f'{d}/clothn/{NAME}.webp', 92); print(NAME, os.path.getsize(f'{d}/cloth/{NAME}.webp') // 1024, 'КБ,', os.path.getsize(f'{d}/clothn/{NAME}.webp') // 1024, 'КБ')
if __name__ == '__main__': bake(sys.argv[1])
