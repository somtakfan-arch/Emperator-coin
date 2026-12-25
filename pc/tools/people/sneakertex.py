"""Картинка кроссовок по их форме: накладки, строчка, дырочки, сетка, протектор. Зовётся из sneakers.py"""
import os, numpy as np
from scipy import ndimage
from PIL import Image
from reshape import st
from hoodtex import line, dash, noise
OUT, SS = 1024, 2
def bake(s, kind, d, name):
    from sneakers import AT
    n = OUT * SS; col = np.zeros((n, n, 3), np.float32) + 0.445; tint = np.ones((n, n), np.float32); H = np.zeros((n, n), np.float32); rough = np.full((n, n), 0.62, np.float32); ao = np.ones((n, n), np.float32); PX = np.ones((n, n), np.float32); PY = np.ones((n, n), np.float32); kl, kw = s.kl, s.kw; W = s.names and None
    def box(r): return slice(int(round((1 - r[3]) * n)), int(round((1 - r[2]) * n))), slice(int(round(r[0] * n)), int(round(r[1] * n)))
    def chart(r, G, us=None, vs=None):
        """сетка точек → поле мест на каждый пиксель"""
        ys, xs = box(r); h, w = ys.stop - ys.start, xs.stop - xs.start; a, b = G.shape[:2]; u = (np.arange(w) + 0.5) / w; v = 1 - (np.arange(h) + 0.5) / h; iu = np.interp(u, np.linspace(0, 1, a) if us is None else us, np.arange(a)); iv = np.interp(v, np.linspace(0, 1, b) if vs is None else vs, np.arange(b)); I, J = np.meshgrid(iu, iv); Q = np.stack([ndimage.map_coordinates(G[..., k], [I, J], order=1, mode='nearest') for k in range(G.shape[2])], 2); P = Q[..., :3]; PX[ys, xs] = np.maximum(np.linalg.norm(np.gradient(P, axis=1), axis=2), 1e-5) * 1000; PY[ys, xs] = np.maximum(np.linalg.norm(np.gradient(P, axis=0), axis=2), 1e-5) * 1000; return ys, xs, Q
    edge = lambda f, e=0.0004: np.clip(f / e + 0.5, 0, 1)
    WHITE, OFF, DARK, GUM = np.array([0.86, 0.85, 0.83]), np.array([0.80, 0.79, 0.755]), np.array([0.115, 0.118, 0.13]), np.array([0.50, 0.36, 0.23])
    # ── верх ──
    X = s.X; L = np.concatenate([np.zeros((s.n, 1)), np.cumsum(np.linalg.norm(np.diff(X, axis=1), axis=2), 1)], 1); A = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X[:, 0], axis=0), axis=1))]; half = np.where(np.arange(s.n) <= s.nC + s.nT, 1.0, -1.0); G = np.concatenate([X, L[..., None], (L[:, -1:] - L)[..., None], np.broadcast_to(half[:, None, None], (*X.shape[:2], 1)), np.broadcast_to(np.arange(s.n)[:, None, None] * 1.0, (*X.shape[:2], 1)), np.broadcast_to(A[:, None, None], (*X.shape[:2], 1))], 2)
    ys, xs, Q = chart(AT['upper'], G, us=s.us); P, lo, hi, sd, ph, arc = Q[..., :3], Q[..., 3], Q[..., 4], np.sign(Q[..., 5]), Q[..., 6], Q[..., 7]; a, t, y = P[..., 0] / kl, P[..., 1] / kw, P[..., 2]; h = np.zeros(a.shape, np.float32); c = np.ones(a.shape, np.float32) * 0.445; own = np.zeros(a.shape + (3,), np.float32); al = np.ones(a.shape, np.float32); ro = np.full(a.shape, 0.60, np.float32); oc = np.ones(a.shape, np.float32)
    throat = (ph < s.nC + 0.0) | (ph > s.n - 1 - s.nC); slit = throat & (a > 0.095)
    def over(f, up=0.8, shade=1.0, st1=0.0022, along=None):
        """накладка там, где f > 0: ступенька и строчка вдоль края"""
        nonlocal h, c, oc
        k = edge(f, 0.0006); h += up * k; oc *= 1 - 0.38 * line(f + 0.0007, 0.0009); c = c * (1 - k) + c * shade * k; g = arc if along is None else along
        for q in (st1, st1 + 0.0022): x = line(f - q, 0.00045) * dash(g, 0.0032, 0.6); h += 0.30 * x; c *= 1 + 0.10 * x; h -= 0.25 * line(f - q, 0.0010)
        return k
    def holes(u, v, m, step=0.0062, r=0.0011):
        nonlocal h, c, oc
        x = (u / step + 0.5 * (np.floor(v / (step * 0.86)) % 2)) % 1 - 0.5; z = (v / (step * 0.86)) % 1 - 0.5; q = np.hypot(x * step, z * step * 0.86); k = edge(r - q, 0.0004) * m; h -= 0.9 * k; c *= 1 - 0.55 * k; oc *= 1 - 0.5 * k
    if kind == 'court':
        h += 0.06 * noise(P, 0.0016, 1) + 0.05 * noise(P, 0.004, 2); c *= 1 + 0.02 * noise(P, 0.02, 3)
        holes(P[..., 0], P[..., 1], (a > 0.206) & (a < 0.246) & (np.abs(t + 0.009) < 0.024 - (a - 0.206) * 0.25))
        holes(arc, lo, (a > 0.115) & (a < 0.165) & (lo > 0.014) & (lo < 0.030) & (hi > 0.034) & (sd > 0), 0.0070, 0.0012)
        rand = 0.0115 + 0.010 * st(0.165, 0.245, a) + 0.004 * np.sin(np.clip((a - 0.10) / 0.12, 0, 1) * np.pi) - lo; over(np.where(a > 0.120, rand, np.minimum(rand, (a - 0.112))), 0.8)
        over(np.where(throat | (a > 0.18), 0.0225 - np.where(slit | (a > 0.18), hi, 9), -1) * (a > 0.092) * (a < 0.202), 0.9)
        heel = np.minimum(0.058 - a + 0.10 * (0.045 - np.minimum(lo, 0.045)), hi - 0.0135); k = over(heel, 0.9); tab = np.minimum(0.020 - a, 0.016 - hi) if True else 0; k2 = edge(np.where(a < 0.05, tab, -1), 0.0006); h += 0.7 * k2; own[:] = DARK; al *= 1 - k2 * 0.92; ro = ro * (1 - k2) + 0.72 * k2
    elif kind == 'run':
        u, v = arc / 0.0030, lo / 0.0026; w1 = np.sin(np.pi * (u + v)) * np.sin(np.pi * (u - v)); h += 0.34 * w1; c *= 1 + 0.10 * w1; oc *= 1 - 0.16 * (w1 < -0.2); ro[:] = 0.84
        rand = 0.0085 + 0.0125 * st(0.185, 0.262, a) - lo; k = over(np.where(a > 0.10, rand, -1), 0.7, 1.0, 99); ro = ro * (1 - k) + 0.50 * k
        for q in range(4):
            x0, x1 = 0.118 + 0.0165 * q, 0.086 + 0.032 * q; f = np.clip(lo / (lo + hi + 1e-6), 0, 1); m = x1 + (x0 - x1) * f ** 0.8; g = edge(0.0021 - np.abs(a - m) * 1.0, 0.0006) * (hi > 0.012) * (np.abs(a - 0.13) < 0.07); h += 0.6 * g; ro = ro * (1 - g) + 0.42 * g; c *= 1 + 0.16 * g
        k = over(np.where(slit | (a > 0.18), 0.0170 - hi, -1) * (a > 0.092) * (a < 0.198), 0.8); ro = ro * (1 - k) + 0.55 * k
        clip = np.minimum(0.040 - a + 0.35 * (0.020 - lo), 0.034 - lo); k = edge(np.where(a < 0.09, clip, -1), 0.0008); h += 1.0 * k; own[:] = DARK; al *= 1 - k; ro = ro * (1 - k) + 0.34 * k; oc *= 1 - 0.4 * line(np.where(a < 0.09, clip, 1) + 0.0008, 0.001)
    elif kind == 'boot':
        h += 0.10 * noise(P, 0.0018, 1) + 0.10 * noise(P, 0.006, 2); c *= 1 + 0.05 * noise(P, 0.012, 3) + 0.03 * noise(P, 0.0025, 4); ro[:] = 0.74
        rand = 0.0075 - lo; over(rand, 0.6, 0.94, 99); cap = a - 0.232 + 0.10 * np.abs(t + 0.010) * 1.0; over(cap, 0.8, 1.0)
        over(np.where(slit | (a > 0.18), 0.0230 - hi, -1) * (a > 0.080) * (a < 0.205), 0.9, 0.97); over(np.minimum(0.062 - a + 0.25 * (0.040 - np.minimum(lo, 0.040)), 0.066 - lo), 0.9, 0.95)
        band = np.where(throat & (a < 0.098), hi, 9); over(0.0290 - band, 0.7, 1.05)
        fur = edge(0.0105 - band, 0.0015); f = noise(P, 0.0022, 7) * 0.6 + noise(P, 0.0045, 8) * 0.5; h = h * (1 - fur) + fur * (1.6 + 1.1 * f); own[:] = np.array([0.66, 0.59, 0.49]) * (1 + 0.16 * f)[..., None]; al *= 1 - fur; ro = ro * (1 - fur) + 0.97 * fur
        pull = edge(np.where(a < 0.03, 0.0065 - np.abs(P[..., 1]), -1), 0.0006) * (hi > 0.010) * (hi < 0.050); h += 0.8 * pull; c *= 1 - 0.25 * pull
    else:
        rib = 0.5 + 0.5 * np.cos(2 * np.pi * arc / 0.0034); row = 0.5 + 0.5 * np.cos(2 * np.pi * (lo / 0.0024 + 0.5 * (np.floor(arc / 0.0034) % 2))); w1 = rib * (0.55 + 0.45 * row); h += 0.40 * w1; c *= 0.90 + 0.14 * w1; ro[:] = 0.90; cuff = edge(0.017 - np.where(throat, hi, 9), 0.0008); r2 = 0.5 + 0.5 * np.cos(2 * np.pi * arc / 0.0042); h = h * (1 - cuff) + cuff * 0.55 * r2; c = c * (1 - cuff) + cuff * 0.445 * (0.80 + 0.16 * r2); rand = 0.007 + 0.009 * st(0.19, 0.262, a) - lo; k = over(np.where(a > 0.13, rand, -1), 0.6, 1.0, 99); ro = ro * (1 - k) + 0.55 * k; heel = np.minimum(0.032 - a, 0.030 - lo); k = edge(np.where(a < 0.08, heel, -1), 0.0008); h += 0.7 * k; own[:] = DARK; al *= 1 - k; ro = ro * (1 - k) + 0.4 * k
    # дырочки под шнурки
    for e_, dist in s.eye: q = np.hypot((ph - e_) * np.interp(e_, np.arange(s.n), np.gradient(np.r_[0, np.cumsum(np.linalg.norm(np.diff(X[:, -1], axis=0), axis=1))])), hi - dist); g = edge(0.0024 - q, 0.0005); h -= 1.0 * g; c *= 1 - 0.75 * g; oc *= 1 - 0.6 * g; ring = line(q - 0.0034, 0.0008); h += (0.9 if kind == 'boot' else 0.4) * ring; kind == 'boot' and (own.__setitem__(ring > 0.35, (0.52, 0.47, 0.36)), al.__imul__(1 - (ring > 0.35)), ro.__setitem__(ring > 0.35, 0.34))
    oc *= 1 - 0.40 * line(lo, 0.0022); col[ys, xs] = c[..., None] * al[..., None] + own * (1 - al[..., None]); tint[ys, xs] = al; H[ys, xs] = h; rough[ys, xs] = ro; ao[ys, xs] = oc
    # ── межподошва ──
    e = s.e; vs = np.array([0.0, 0.04, 0.16, 0.42, 0.70, 0.90, 0.97, 1.0]); h0, h1 = s.gnd(e[:, 0]), s.mid(e[:, 0]); G = np.stack([np.c_[e, h0 + (h1 - h0) * v] for v in vs], 1); ys, xs, Q = chart(AT['wall'], G, us=s.us, vs=vs); hh, ww = Q.shape[:2]; v = np.broadcast_to((1 - (np.arange(hh) + 0.5) / hh)[:, None], (hh, ww)); a = Q[..., 0] / kl; arc = np.broadcast_to(np.interp((np.arange(ww) + 0.5) / ww, s.us, s.ph)[None], (hh, ww)); th = np.interp((np.arange(ww) + 0.5) / ww, s.us, h1 - h0)[None]; y = v * th; h = np.zeros((hh, ww), np.float32); C = np.broadcast_to(OFF, (hh, ww, 3)).copy(); oc = np.ones((hh, ww), np.float32); ro = np.full((hh, ww), 0.62, np.float32)
    if kind == 'boot':
        q = y - th + 0.0045; x = line(q, 0.0007) * dash(arc, 0.0058, 0.62); C[:] = np.array([0.105, 0.098, 0.092]); C += (np.array([0.62, 0.50, 0.30]) - C) * np.clip(x * 1.2, 0, 1)[..., None]; h += 0.5 * x - 0.6 * line(q, 0.0014); h -= 0.9 * line(y - th + 0.0095, 0.0009); lug = (0.5 + 0.5 * np.cos(2 * np.pi * arc / 0.0125)) > 0.80; lug = ndimage.gaussian_filter(lug.astype(np.float32), 0.8) * st(th * 0.50, th * 0.46, y); h -= 1.6 * lug; oc *= (1 - 0.55 * lug) * (1 - 0.4 * line(y - th + 0.0095, 0.0011)); ro[:] = 0.80
    elif kind == 'court':
        q = y - th * 0.80; x = line(q, 0.0006) * dash(arc, 0.0052, 0.62); h -= 0.6 * line(q, 0.0013); h += 0.5 * x; oc *= 1 - 0.3 * line(q, 0.0014); h -= 0.6 * line(y - 0.0052, 0.0007); oc *= 1 - 0.4 * line(y - 0.0052, 0.0009); tb = st(0.232, 0.240, a) * (y > 0.0075) * (y < th * 0.70); h += 0.45 * tb * (0.5 + 0.5 * np.cos(2 * np.pi * arc / 0.0026)); k = (y < 0.0048)[..., None]; C = np.where(k, GUM * 0.98, C); ro = np.where(y < 0.0048, 0.75, ro)
    else:
        w = th * (0.46 + 0.16 * np.sin(np.clip(a / 0.283, 0, 1) * 7.2 + (0.6 if kind == 'run' else 2.0))); h += 0.9 * st(-0.0012, 0.0012, y - w); oc *= 1 - 0.45 * line(y - w + 0.0010, 0.0011); lowk = (y > 0.0055) & (y < w - 0.002) & (a < 0.115)
        if kind == 'run': g = 0.5 + 0.5 * np.cos(2 * np.pi * (y - a * 0.035) / 0.0046); h -= 0.55 * lowk * (g > 0.62); oc *= 1 - 0.22 * lowk * (g > 0.62)
        else: g = 0.5 + 0.5 * np.cos(2 * np.pi * arc / 0.0058); h -= 0.4 * (y > 0.0055) * (y < w - 0.002) * (g > 0.7)
        h -= 0.7 * line(y - 0.0050, 0.0008); k = (y < 0.0046)[..., None]; C = np.where(k, DARK, C); ro = np.where(y < 0.0046, 0.80, ro)
    h += 0.03 * noise(Q[..., :3], 0.002, 5); C = C * (1 + 0.02 * noise(Q[..., :3], 0.02, 6))[..., None]; C *= (1 - 0.10 * line(y, 0.006))[..., None]; col[ys, xs] = C; tint[ys, xs] = 0; H[ys, xs] = h; rough[ys, xs] = ro; ao[ys, xs] = oc
    # ── низ ──
    ys, xs = box(AT['sole']); hh, ww = ys.stop - ys.start, xs.stop - xs.start; a = (np.arange(ww) + 0.5)[None] / ww * s.L; t = (0.5 - (np.arange(hh) + 0.5)[:, None] / hh) * 0.11 * kw; PX[ys, xs] = s.L / ww * 1000; PY[ys, xs] = 0.11 * kw / hh * 1000; z = np.abs(((t / 0.012) % 1) - 0.5) * 0.012; g = ((a + z * 1.6) / 0.0070) % 1; tr = st(0.10, 0.18, g) * st(0.72, 0.64, g); arch = np.exp(-((a / kl - 0.112) / 0.030) ** 2); tr = tr * (1 - st(0.3, 0.6, arch)) if kind != 'boot' else st(0.16, 0.24, ((a / 0.014) % 1) * (1 - ((a / 0.014) % 1)) * 4 * 0.9) * st(0.10, 0.16, np.abs((t / 0.018) % 1 - 0.5) * 2 * (1 - np.abs((t / 0.018) % 1 - 0.5))); h = (2.2 if kind == 'boot' else 1.3) * tr; base = GUM if kind == 'court' else DARK; C = np.broadcast_to(base * 0.92, (hh, ww, 3)) * (0.72 + 0.28 * tr)[..., None]; k = st(0.45, 0.65, arch)[..., None]; C = C * (1 - k) + OFF * k if kind != 'boot' else C; col[ys, xs] = C; tint[ys, xs] = 0; H[ys, xs] = h; rough[ys, xs] = 0.82; ao[ys, xs] = 0.75 + 0.25 * tr
    # ── язычок ──
    if hasattr(s, 'tg'):
        ys, xs, Q = chart(AT['tongue'], s.tg[0]); P = Q[..., :3]; hh, ww = Q.shape[:2]; u = (np.arange(ww) + 0.5)[None] / ww; v = np.abs(1 - 2 * (np.arange(hh) + 0.5)[:, None] / hh); mesh = np.sin(np.pi * (P[..., 0] / 0.0026 + P[..., 1] / 0.0026)) * np.sin(np.pi * (P[..., 0] / 0.0026 - P[..., 1] / 0.0026)); h = 0.28 * mesh; c = 0.42 * (1 + 0.09 * mesh); f = np.minimum((1 - v) * 0.028, (1 - u) * 0.11); h += 0.9 * st(0.0055, 0.0035, f); q = np.maximum(np.abs(u - 0.88) * 0.11 / 0.0085, v * 0.028 / 0.0125); lab = np.clip((1 - q) * 12, 0, 1); h += 0.6 * lab; C = np.broadcast_to(c[..., None], (hh, ww, 3)).copy(); C = C * (1 - lab[..., None]) + DARK * lab[..., None]; col[ys, xs] = C; tint[ys, xs] = 1 - lab; H[ys, xs] = h; rough[ys, xs] = 0.85 - 0.25 * lab
    # ── шнурки, подкладка, носок ──
    ys, xs = box(AT['lace']); hh, ww = ys.stop - ys.start, xs.stop - xs.start; u, v = np.meshgrid((np.arange(ww) + 0.5) / ww, (np.arange(hh) + 0.5) / hh); br = np.sin(u * ww / SS * 0.9 + v * 40) * np.sin(u * ww / SS * 0.9 - v * 40); PX[ys, xs] = 160 / ww; PY[ys, xs] = 16 / hh; H[ys, xs] = 0.22 * br; white = kind in ('court', 'boot'); col[ys, xs] = (WHITE if kind == 'court' else np.array([0.36, 0.27, 0.17]) if white else np.array([0.60] * 3)) * (0.92 + 0.08 * br)[..., None]; tint[ys, xs] = 0 if white else 1; rough[ys, xs] = 0.9
    ys, xs = box(AT['rim']); hh, ww = ys.stop - ys.start, xs.stop - xs.start; u, v = np.meshgrid((np.arange(ww) + 0.5) / ww, 1 - (np.arange(hh) + 0.5) / hh); m = np.sin(u * 420) * np.sin(v * 60); PX[ys, xs] = 400 / ww; PY[ys, xs] = 36 / hh; H[ys, xs] = 0.15 * m; col[ys, xs] = (0.40 * (1 + 0.05 * m))[..., None]; rough[ys, xs] = 0.92
    if kind == 'boot': f = ndimage.gaussian_filter(np.random.default_rng(4).normal(size=(hh, ww)), 2.2); f /= f.std(); H[ys, xs] = 0.8 * f; col[ys, xs] = np.array([0.66, 0.59, 0.49]) * (1 + 0.09 * np.clip(f, -2, 2))[..., None]; tint[ys, xs] = 0
    ao[ys, xs] = 1 - 0.55 * st(0.45, 1.0, v)
    ys, xs = box(AT['sock']); hh, ww = ys.stop - ys.start, xs.stop - xs.start; u, v = np.meshgrid((np.arange(ww) + 0.5) / ww, 1 - (np.arange(hh) + 0.5) / hh); r = 0.5 + 0.5 * np.cos(2 * np.pi * u * 62); kn = np.sin(v * hh / SS * 1.35) * 0.5 + 0.5; PX[ys, xs] = 235 / ww; PY[ys, xs] = 86 / hh; H[ys, xs] = 0.62 * r + 0.10 * kn; tone = np.array([0.83, 0.825, 0.81]); C = tone * (0.86 + 0.14 * r)[..., None] * (0.97 + 0.03 * kn)[..., None]; k = (np.abs(v - 0.80) < 0.022) | (np.abs(v - 0.88) < 0.022) if kind == 'court' else np.zeros_like(v, bool); C = np.where(k[..., None], np.array([0.17, 0.175, 0.20]) * (0.86 + 0.14 * r)[..., None], C); col[ys, xs] = C; tint[ys, xs] = 0; rough[ys, xs] = 0.95; ao[ys, xs] = (0.80 + 0.20 * r) * (0.55 + 0.45 * st(0.0, 0.42, v))
    nx, ny = -np.gradient(H, axis=1) / PX, np.gradient(H, axis=0) / PY; l = np.hypot(nx, ny); g = np.minimum(1, 0.8 / (l + 1e-6)); down = lambda q: q.reshape(OUT, SS, OUT, SS, -1).mean((1, 3)); save = lambda a, f, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=5, exact=True)
    save(down(np.concatenate([col, tint[..., None]], 2)), f'{d}/cloth/{name}.webp', 90); save(down(np.stack([nx * g * 0.5 + 0.5, ny * g * 0.5 + 0.5, rough, np.clip(ao, 0.1, 1)], 2)), f'{d}/clothn/{name}.webp', 92); print(name, os.path.getsize(f'{d}/cloth/{name}.webp') // 1024, 'КБ,', os.path.getsize(f'{d}/clothn/{name}.webp') // 1024, 'КБ')
