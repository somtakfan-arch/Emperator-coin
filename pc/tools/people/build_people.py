# Люди для ПК-версии: MakeHuman (CC0) и вещи сообщества (CC0, CC-BY, авторы в LICENSES.md) → pc/assets/people
# Запуск: BLENDER_USER_RESOURCES=<папка с MPFB> python build_people.py <куда>
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhfit import *; from skel import *; from meshops import *
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
OUT = os.path.abspath(sys.argv[1]); [os.makedirs(f'{OUT}/{d}', exist_ok=True) for d in ('cloth', 'clothn', 'skin', 'hair')]
T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:5.1f}]', *a, flush=True)
Image.MAX_IMAGE_PIXELS = None

# ───────── тела ─────────
BODY = {'m': {'gender': 1.0, 'age': 0.5, 'muscle': 0.6, 'weight': 0.47, 'height': 0.51}, 'f': {'gender': 0.0, 'age': 0.5, 'muscle': 0.45, 'weight': 0.45, 'height': 0.56, 'cupsize': 0.45, 'firmness': 0.6}}
A = lambda **k: k
HEADS = {
    'm': [
        ('hero', 'young_caucasian_male', A(age=0.48, muscle=0.62, weight=0.42), ['nose-hump-incr:0.35', 'chin-jaw-drop-incr:0.2', 'cheek-bones:0']),
        ('petr', 'young_caucasian_male2', A(age=0.45, muscle=0.5, weight=0.55), ['nose-scale-horiz-incr:0.4']),
        ('kolya', 'middleage_caucasian_male', A(age=0.68, muscle=0.5, weight=0.6), ['nose-hump-incr:0.5']),
        ('boroda', 'jartur69_middleage_slavic_male_with_genitals_and_beard', A(age=0.62, muscle=0.6, weight=0.6), []),
        ('ded', 'old_caucasian_male', A(age=0.9, muscle=0.4, weight=0.5), []),
        ('aziz', 'young_asian_male', A(age=0.5, muscle=0.5, weight=0.5, race=A(asian=1.0, caucasian=0.0)), []),
        ('ruslan', 'toigo_light_skin_male_bronze', A(age=0.55, muscle=0.65, weight=0.55, race=A(asian=0.25, caucasian=0.75)), ['nose-hump-incr:0.8', 'nose-scale-vert-incr:0.3']),
        ('sam', 'young_african_male', A(age=0.5, muscle=0.6, weight=0.5, race=A(african=1.0, caucasian=0.0)), []),
        ('aksel', 'mindfront_aksel_skin', A(age=0.52, muscle=0.7, weight=0.65), []),
    ],
    'f': [
        ('lisa', 'young_caucasian_female', A(age=0.45), []),
        ('margo', 'young_caucasian_female2', A(age=0.5, weight=0.42), ['nose-scale-horiz-decr:0.4', 'mouth-lowerlip-volume-incr:0.6', 'mouth-upperlip-volume-incr:0.6']),
        ('orlova', 'middleage_caucasian_female', A(age=0.68, weight=0.5), []),
        ('babka', 'old_caucasian_female', A(age=0.9, weight=0.6), []),
        ('aigul', 'young_asian_female', A(age=0.48, race=A(asian=1.0, caucasian=0.0)), []),
        ('zara', 'young_african_female', A(age=0.48, race=A(african=1.0, caucasian=0.0)), []),
    ],
}
# ───────── вещи: откуда, слой текстуры, из чего, чем красить ─────────
# pick: какие куски брать из составной вещи (y — выше или ниже пояса), tint: красить ли
G = lambda src, slot, fab, **k: dict(src=src, slot=slot, fab=fab, **k)
WEAR = {
    'm': {
        'hoodie': G('elvs_hooded_sweat_jacket1', 'top', 'fleece'), 'tee': G('male_casualsuit06', 'top', 'jersey', pick='up', bare=1, flat=1), 'shirt': G('elvs_male_shirt_untucked_bd1', 'top', 'cotton'), 'stripe': G('male_casualsuit03', 'top', 'cotton', pick='up', keep=1, lines=1),
        'jacket': G('male_casualsuit05', 'top', 'canvas', pick='up'), 'denim': G('male_casualsuit01', 'top', 'denim', pick='up', isl=1), 'sweater': G('toigo_fisherman_sweater', 'top', 'knit'), 'knit': G('mindfront_knitted_sweater_02', 'top', 'knit'), 'polo': G('namuhekam_male_polo_shirt', 'top', 'jersey', bare=1),
        'suit': G('toigo_male_suit_3', 'full', 'wool', accent=1), 'suit2': G('male_elegantsuit01', 'full', 'wool', accent=1), 'work': G('male_worksuit01', 'full', 'canvas', keep=1, bare=1), 'coat': G('mindfront_cardigan_long_open_front', 'over', 'wool'), 'copshirt': G('elvs_male_shirt_tie_tucked1', 'top', 'cotton', paint='cop', notie=1), 'under': G('toigo_fisherman_sweater', 'top', 'knit', core=1),
        'jeans': G('punkduck_male_classic_jeans', 'legs', 'denim'), 'track': G('mindfront_male_trousers_1', 'legs', 'nylon', flat=0.75), 'trousers': G('elvs_male_trouser', 'legs', 'wool'), 'cargo': G('mindfront_male_trousers_2', 'legs', 'canvas'), 'jeans5': G('male_casualsuit05', 'legs', 'denim', pick='down', keep=1),
        'run': G('punkduck_running_shoes_01', 'feet', 'leather', shoe='run'), 'tennis': G('punkduck_tennis_shoes', 'feet', 'leather', shoe='tennis'), 'boots': G('shoes03', 'feet', 'leather', shoe='leather'), 'oxford': G('shoes04', 'feet', 'leather', shoe='leather'),
    },
    'f': {
        'hoodie': G('elvs_hooded_sweat_jacket1', 'top', 'fleece'), 'tee': G('female_casualsuit01', 'top', 'jersey', pick='up', bare=1, flat=1), 'blouse': G('female_elegantsuit01', 'top', 'cotton', pick='up'), 'skirt': G('female_elegantsuit01', 'legs', 'wool', pick='down', bareleg=1), 'sweater': G('janexx_old_female_sweater', 'top', 'knit'),
        'knit': G('mindfront_knitted_sweater_01', 'top', 'knit'), 'under': G('mindfront_knitted_sweater_01', 'top', 'knit', core=1), 'coat': G('mindfront_cardigan_long_open_front', 'over', 'wool'), 'suit': G('toigo_female_double-breasted_suit', 'full', 'wool', accent=1), 'lace': G('punkduck_lace_up_blouse', 'top', 'cotton'),
        'tight': G('punkduck_female_tight_jeans', 'legs', 'denim'), 'ripped': G('mindfront_female_trousers_1', 'legs', 'denim', keep=1), 'jeans1': G('female_casualsuit01', 'legs', 'denim', pick='down', keep=1),
        'tennis': G('punkduck_tennis_shoes', 'feet', 'leather', shoe='tennis'), 'flat': G('dressupdoc_balletflat1', 'feet', 'leather'), 'boots': G('shoes03', 'feet', 'leather', shoe='leather'), 'comfy': G('punkduck_comfortable_sneakers', 'feet', 'leather', shoe='comfy'),
    },
}
HAIR = {'m': ['short01', 'short02', 'short03', 'short04', 'afro01'], 'f': ['long01', 'ponytail01', 'bob01', 'bob02', 'braid01', 'elvs_adrienne_hair', 'elvs_ashley_may_hair', 'elvs_hazel_hair', 'elvs_short_daisy_hair', 'afro01']}
ROUGH = {'fleece': 0.95, 'jersey': 0.9, 'cotton': 0.85, 'canvas': 0.88, 'denim': 0.85, 'knit': 0.95, 'wool': 0.92, 'nylon': 0.5, 'leather': 0.45}

LAY = {'cloth': [], 'skin': [], 'hair': []}; PARTS = {}; BLOB = bytearray()
def layer(kind, name):
    if name not in LAY[kind]: LAY[kind].append(name)
    return LAY[kind].index(name)

# ───────── картинки ─────────
def fill(img, M):
    """пустоту между кусками развёртки закрашиваем соседним цветом: иначе вдали лезет фон"""
    i = ndimage.distance_transform_edt(~M, return_distances=False, return_indices=True); return img[tuple(i)]
def load(f, size): return np.asarray(Image.open(f).convert('RGBA').resize((size, size), Image.LANCZOS), np.float32) / 255
def save(a, f, q=90, exact=False): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=5, exact=exact)
def uvmask(F, U, size):
    im = Image.new('1', (size, size)); d = ImageDraw.Draw(im)
    for u in U: d.polygon([(float(x) * size, (1 - float(y)) * size) for x, y in u], fill=1, outline=1)
    return ndimage.binary_dilation(np.asarray(im), iterations=1)
FONT = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(f)), None)

def cloth_tex(name, g, F, U, spec, paint=None, size=1024):
    """цвет приводим к серому с яркостью 0.5: красит уже игра; рельеф, шероховатость, затенение в щелях — вторая картинка"""
    if name in LAY['cloth']: return layer('cloth', name)
    M = uvmask(F, U, size); D = fill(load(g['tex']['diffuse'], size), M) if 'diffuse' in g['tex'] else np.full((size, size, 4), 0.5, np.float32); rgb = D[..., :3] ** 2.2; lum = rgb @ np.array([0.3, 0.6, 0.1]); med = max(0.004, float(np.median(lum[M])))
    if spec.get('keep'): out = np.concatenate([D[..., :3], np.zeros((size, size, 1))], 2)
    if spec.get('lines'):  # полоски рубашки берут цвет вещи, тёмная ткань остаётся
        t = np.clip((D[..., :3].max(2) - 0.3) / 0.22, 0, 1)[..., None]; k = np.clip(lum / max(0.004, float(np.median(lum[M & (t[..., 0] > 0.9)]))), 0.3, 2); d = np.clip(k * 0.214, 0, 1) ** (1 / 2.2); out = np.concatenate([np.stack([d] * 3, 2) * t + D[..., :3] * (1 - t), t], 2)
    if spec.get('shoe'):  # у обуви красится верх, подошва, шнурки и рисунок остаются своими
        y, x = np.mgrid[0:size, 0:size] / size; sat = D[..., :3].max(2) - D[..., :3].min(2); kind = spec['shoe']
        if kind in ('tennis', 'run'): t = ~(((y < 0.14) & (x > 0.24)) | ((np.abs(x - 0.485) < 0.27) & (y > 0.12) & (y < 0.73)) | ((x < 0.25) & (y < 0.16))) & ((sat < 0.2) if kind == 'tennis' else (lum < 0.16) & (sat < 0.25))
        elif kind == 'comfy': t = (lum < 0.12) & ~((x > 0.43) & (y > 0.41))
        else: t = np.ones((size, size), bool)
        md = max(0.004, float(np.median(lum[t & M]))); k = 1 + (np.clip(lum / md, 0.2, 2.6) - 1) * (0.4 if md < 0.03 else 0.9); d = np.clip(k * 0.214, 0, 1) ** (1 / 2.2); a1 = ndimage.gaussian_filter(t.astype(np.float32), 0.7)[..., None]; out = np.concatenate([np.stack([d] * 3, 2) * a1 + D[..., :3] * (1 - a1), a1], 2)
    elif not spec.get('keep'):
        k = np.clip(lum / med, 0.15, 3.2); k = 1 + (k - 1) * (1 - spec.get('flat', 0)) * (0.35 if med < 0.012 else 1); d = np.clip(k * 0.214, 0, 1) ** (1 / 2.2); out = np.stack([d, d, d, np.ones_like(d)], 2)
        if spec.get('accent'):  # рубашка и галстук костюма остаются своего цвета, красится только сам костюм
            far = np.abs(D[..., :3] - np.median(D[..., :3][M], 0)).max(2) > 0.2; far = ndimage.gaussian_filter(ndimage.binary_closing(far, iterations=5).astype(np.float32), 0.8)[..., None]; out = np.concatenate([out[..., :3] * (1 - far) + D[..., :3] * far, 1 - far], 2)
    N = np.zeros((size, size, 4), np.float32); N[..., :2] = 0.5; N[..., 2] = ROUGH[spec['fab']]; N[..., 3] = 1
    if 'normal' in g['tex']: n = fill(load(g['tex']['normal'], size), M); N[..., :2] = n[..., :2]
    elif 'bump' in g['tex'] or True:
        h = fill(load(g['tex'].get('bump', g['tex'].get('diffuse')), size), M)[..., :3].mean(2); h = ndimage.gaussian_filter(h, 0.7); s = 5.0 if 'bump' in g['tex'] else 1.6 / max(0.15, float(h[M].mean()) * 2); N[..., 0] = np.clip(0.5 - ndimage.sobel(h, 1) * s * 0.12, 0, 1); N[..., 1] = np.clip(0.5 + ndimage.sobel(h, 0) * s * 0.12, 0, 1)
    if 'ao' in g['tex']: N[..., 3] = fill(load(g['tex']['ao'], size), M)[..., 0]
    if paint: out, N = paint(out, N, M)
    save(out, f'{OUT}/cloth/{name}.webp', 90, True); save(N, f'{OUT}/clothn/{name}.webp', 92, True); return layer('cloth', name)

# кожа: из развёртки MakeHuman берём голову, кисти, предплечья, ноги, грудь. Куски: откуда (x0 y0 x1 y1 сверху), куда на 2048×1024, повёрнут ли
REG = {'head': ((0.632, 0.172, 1.0, 0.860), (0, 0, 1408, 752), True), 'hands': ((0.355, 0.795, 0.775, 1.0), (1416, 0, 632, 308), False), 'armL': ((0.0, 0.09, 0.17, 0.25), (1416, 316, 312, 292), False), 'armR': ((0.59, 0.09, 0.76, 0.25), (1736, 316, 312, 292), False),
       'legs': ((0.10, 0.44, 0.66, 0.875), (1416, 616, 632, 400), False), 'torso': ((0.13, 0.0, 0.63, 0.50), (0, 760, 700, 256), False), 'feet': ((0.0, 0.815, 0.36, 1.0), (708, 760, 700, 256), False)}
def region(u):
    c = u.mean(0); x, y = c[0], 1 - c[1]
    if x > 0.775 and y > 0.86: return None  # рот изнутри
    for k in ('head', 'hands', 'feet', 'armL', 'armR', 'legs', 'torso'):
        a = REG[k][0]
        if a[0] <= x <= a[2] and a[1] <= y <= a[3]: return k
    return None
def skin_uv(u, k):
    (x0, y0, x1, y1), (px, py, w, h), r = REG[k]; s = (u[:, 0] - x0) / (x1 - x0); t = ((1 - u[:, 1]) - y0) / (y1 - y0)
    if r: s, t = t, 1 - s
    return np.stack([(px + np.clip(s, 0, 1) * w) / 2048, 1 - (py + np.clip(t, 0, 1) * h) / 1024], 1)
def skin_tex(name):
    d = f'{DATA}/skins/{name}'; f = [x for x in glob.glob(d + '/*') if x.lower().endswith(('.png', '.jpg')) and not re.search(r'NRM|SPEC', x)][0]; S = Image.open(f).convert('RGB'); W, H = S.size; out = Image.new('RGB', (2048, 1024), S.getpixel((W // 3, H // 3)))
    for (x0, y0, x1, y1), (px, py, w, h), r in REG.values():
        c = S.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
        if r: c = c.transpose(Image.ROTATE_90)
        out.paste(c.resize((w, h), Image.LANCZOS), (px, py))
    out.save(f'{OUT}/skin/{name}.webp', quality=93, method=5); return layer('skin', name)
import re

# ───────── запись частей ─────────
def pack(a, t): return np.ascontiguousarray(a.astype(t)).tobytes()
def put(pid, meta, P, F, U, W, N=None, occ=None, lods=(1, 0.32, 0.09), reach=0.25, aoK=1.0):
    P, F, U = P.copy(), F.copy(), U.copy(); N0 = normals(P, F) if N is None else N; a0 = np.ones(len(P)) if occ is None else ao(P, N0, occ, reach); L = []
    for r in lods:
        if r >= 1: p, f, u = P, F, U; w, a, n = W, a0, N0
        else:
            p, f, u = decimate(P, F, U, max(r, min(1, 60 / max(1, len(F))))); w, a = nearest(P, p, W, a0); n = normals(p, f)
        p2, f2, u2, i, (w2, a2, n2) = split(p, f, u, w, a, n); si, sw = top4(w2); sw = np.round(sw * 255).astype(int); sw[:, 0] += 255 - sw.sum(1)
        while len(BLOB) % 4: BLOB.append(0)
        o = len(BLOB); nv = len(p2); big = nv > 65535
        BLOB.extend(pack(np.concatenate([np.round(p2 * 16000), np.zeros((nv, 1))], 1), np.int16)); BLOB.extend(pack(np.concatenate([np.round(n2 * 127), np.round((1 - (1 - a2) * aoK)[:, None] * 127)], 1), np.int8)); BLOB.extend(pack(np.round(u2 * 65535), np.uint16)); BLOB.extend(pack(si, np.uint8)); BLOB.extend(pack(sw, np.uint8)); BLOB.extend(pack(f2, np.uint32 if big else np.uint16))
        L.append([o, nv, len(f2) * 3, int(big)])
    PARTS[pid] = dict(meta, lods=L); return a0

# ───────── сборка ─────────
def garment_mesh(spec, V, C):
    g = garment('clothes', spec['src']); P = fit(g, V); W = fit_weights(g, C); F, U = g['F'], g['U']
    if spec.get('pick'):
        l = loose(P, F); keep = np.zeros(len(F), bool); y = P[F].mean(1)[:, 1]
        if spec.get('isl'):  # вещь сшита в один кусок: режем по кускам выкройки
            uv, inv = np.unique(np.round(U.reshape(-1, 2), 4), axis=0, return_inverse=True); l = loose(np.c_[uv, np.zeros(len(uv))], inv.reshape(len(F), 3))
        for c in np.unique(l): k = l == c; up = np.average(y[k]) > 1.03; keep[k] = up == (spec['pick'] == 'up')
        F, U = F[keep], U[keep]
    if spec.get('core'): k = np.abs(P[F][..., 0]).max(1) < 0.19; F, U = F[k], U[k]
    if spec.get('notie'):
        l = loose(P, F); bad = np.zeros(len(F), bool)
        for c in np.unique(l): k = l == c; q = P[F[k]].reshape(-1, 3); bad[k] = np.abs(q[:, 0]).max() < 0.075 and np.ptp(q[:, 1]) > 0.12 and q[:, 2].mean() < 0
        F, U = F[~bad], U[~bad]
    if len(F) < 50: raise SystemExit(f'пустая вещь: {spec["src"]}')
    P, F, W = compact(P, F, W); return g, P, F, U, W

def main():
    J_ALL = {}; heads = {}
    for sx in 'mf':
        clean(); b, V = base(BODY[sx]); F, U = topo(b); names, W = rig_weights(len(V)); S = joints(b); J, R, up = zero(S); C = collapse(names, W); reg = np.array([region(u) or '' for u in U])
        J_ALL[sx] = dict(J=[J[n].round(5).tolist() for n in NAMES], M=[[*R[n].T.reshape(-1).round(6).tolist(), *(-R[n] @ S[n]).round(6).tolist()] for n in NAMES], up=round(up, 5)); body = (V[:13380], F); log(sx, 'тело', V[:13380, 1].max().round(3))
        yN = S['neck'][1]; hw = np.clip((V[:, 1] - (yN - 0.055)) / 0.07, 0, 1); hw = (hw * hw * (3 - 2 * hw))[:, None]; hw[np.abs(V[:, 0]) > 0.15] = 0
        # вещи
        built = {}
        for k, spec in WEAR[sx].items():
            g, P, f, u, w = garment_mesh(spec, V, C); built[k] = (g, P, f, u, w, spec)
        body2 = [(body[0], F)]
        for k, (g, P, f, u, w, spec) in built.items():
            comp = [built[x][1:3] for x in ({'top': ['jeans' if sx == 'm' else 'tight'], 'legs': ['tee', 'run' if sx == 'm' else 'tennis'], 'feet': ['jeans' if sx == 'm' else 'tight']}.get(spec['slot'], []))]
            lay = cloth_tex(spec['src'] + ('_own' if spec.get('keep') and spec.get('pick') else ''), g, g['F'], g['U'], spec, PAINT.get(spec.get('paint')) and PAINT[spec['paint']](P, f, u)); put(f'{sx}_{k}', dict(sex=sx, slot=spec['slot'], mat='cloth', layer=lay, fab=spec['fab'], tint=0 if spec.get('keep') else 1, bare=spec.get('bare', 0), bareleg=spec.get('bareleg', 0)), P, f, u, w, occ=[(P, f)] + body2 + comp)
        log('вещи', len(built)); extra(sx, V, F, C, S, built, body2)
        # кожа: кисти, руки, ноги, грудь
        def skinpart(pid, sel, **m):
            f, u, r = F[sel], U[sel], reg[sel]; u2 = np.stack([skin_uv(x, k) for x, k in zip(u, r)]); p, f, w = compact(V[:13380], f, C[:13380]); put(pid, dict(sex=sx, slot='body', mat='skin', layer=-1, **m), p, f, u2, w, occ=body2, aoK=0.7)
        ctr = V[F].mean(1); hand = C[:, [BI['handL'], BI['handR'], BI['fingL'], BI['fingR'], BI['tipL'], BI['tipR'], BI['thumbL'], BI['thumbR']]].sum(1); ax = np.abs(V[F][..., 0]).max(1); wr = abs(S['handL'][0])
        skinpart(f'{sx}_hands', (ax > wr - 0.045) & (reg != '') & (hand[F].mean(1) + (ax > wr - 0.045) > 0.5)); skinpart(f'{sx}_arms', (ax > 0.19) & (ax <= wr - 0.02) & (ctr[:, 1] > 1.0) & (reg != '')); skinpart(f'{sx}_legs', (ctr[:, 1] < 0.72) & (reg != '') & (ax < 0.4))
        # головы
        sel = (reg == 'head') | ((ctr[:, 1] > yN - (0.20 if sx == 'm' else 0.115)) & (ax < 0.19) & (reg != '') & (ctr[:, 1] < yN + 0.4)); f0, u0 = F[sel], np.stack([skin_uv(x, k) for x, k in zip(U[sel], reg[sel])])
        ref = None
        for h, (name, skin, mac, tg) in enumerate(HEADS[sx]):
            tg = [(t.split(':')[0], float(t.split(':')[1])) for t in tg if float(t.split(':')[1]) > 0]; ok = [(t, x) for t, x in tg if TargetService.target_full_path(t)]
            b2, V2 = base({**BODY[sx], **mac}, ok); S2 = joints(b2); d = (S['neck'] + S['head'] - S2['neck'] - S2['head']) / 2; V2 = V2 + d; B = V * (1 - hw) + V2 * hw; lay = skin_tex(skin)
            sh = np.clip((yN - 0.035 - B[:13380, 1]) / 0.03, 0, 1)[:, None]; B1 = B.copy(); B1[:13380] -= normals(B[:13380], F) * 0.005 * sh; p, f, w = compact(B1, f0, C); hv = B[(hw[:, 0] > 0.99) & (np.arange(len(B)) < 13380)]; box = np.stack([hv.min(0), hv.max(0)]); c = box.mean(0); e = box[1] - box[0]; ref = ref if ref is not None else (c, e); hp = [garment_hair(sx, x, B, C) for x in HAIR[sx][-1:]]
            put(f'{sx}_head{h}', dict(sex=sx, slot='head', mat='skin', layer=lay, name=name, c=c.round(5).tolist(), s=(e / ref[1]).round(5).tolist()), p, f, u0, w, occ=[(B[:13380], F)], aoK=0.8, lods=(1, 0.35, 0.1)); heads[(sx, h)] = B
            for kind, nm in (('eyes', 'low-poly'), ('eyebrows', ['eyebrow001', 'eyebrow006', 'eyebrow009', 'eyebrow003', 'eyebrow010', 'eyebrow008', 'eyebrow002', 'eyebrow011', 'eyebrow007'][h] if sx == 'm' else ['eyebrow004', 'eyebrow005', 'eyebrow012', 'eyebrow011', 'eyebrow005', 'eyebrow004'][h]), ('eyelashes', 'eyelashes02' if sx == 'm' else 'eyelashes01')):
                g = garment(kind, nm); q = fit(g, B); w = fit_weights(g, C); u = g['U'].copy()
                if kind == 'eyes': put(f'{sx}_eyes{h}', dict(sex=sx, slot='eyes', mat='eye', layer=0), q, g['F'], u * 0.5, w, lods=(1, 1, 0.3))
                else: k = small(nm, g); u = np.clip(u, 0.002, 0.998); u = np.stack([(u[..., 0] + k % 4) / 4, 1 - ((1 - u[..., 1]) + k // 4) / 4], -1); put(f'{sx}_{kind[3:]}{h}', dict(sex=sx, slot=kind[3:], mat='hair', layer=0), q, g['F'], u, w, lods=(1, 1, 0.3))
            shells(sx, h, B, F, U, C, reg, S)
        for x in HAIR[sx]:
            g, q, w = garment_hair(sx, x, heads[(sx, 0)], C); lay = hair_tex(x, g); put(f'{sx}_h_{x}', dict(sex=sx, slot='hair', mat='hair', layer=lay), q, g['F'], g['U'], w, occ=[(q, g['F']), (heads[(sx, 0)][:13380], F)], reach=0.06, lods=(1, 0.5, 0.2), aoK=0.9)
        if sx == 'm': bun(heads[('m', 0)], F, U, C, reg, S)
        log(sx, 'головы и волосы', len(PARTS))
    finish(J_ALL)

def garment_hair(sx, x, B, C): g = garment('hair', x); return g, fit(g, B), fit_weights(g, C)
SMALL = []
def small(nm, g):
    if nm not in SMALL: SMALL.append(nm); SMALLTEX.append(g['tex']['diffuse'])
    return SMALL.index(nm)
SMALLTEX = []; layer('hair', 'brows'); layer('cloth', 'eyes')
def hair_tex(name, g):
    if name in LAY['hair']: return layer('hair', name)
    a = load(g['tex']['diffuse'], 1024); al = a[..., 3]; lum = (a[..., :3] ** 2.2) @ np.array([0.3, 0.6, 0.1]); M = al > 0.4; k = np.clip(lum / max(1e-3, np.median(lum[M])), 0.1, 3.4) * 0.214; k = fill(k, M) ** (1 / 2.2); save(np.stack([k, k, k, al], 2), f'{OUT}/hair/{name}.webp', 90, True); return layer('hair', name)

from people_extra import PAINT, extra, shells, bun, bind
bind(globals())
def finish(J_ALL):
    im = np.zeros((1024, 1024, 4), np.float32)
    for i, f in enumerate(SMALLTEX): a = load(f, 256); k = a[..., 3] > 0.05; l = np.where(k, 0.35, 0.3); im[(i // 4) * 256:(i // 4) * 256 + 256, (i % 4) * 256:(i % 4) * 256 + 256] = np.stack([l, l, l, a[..., 3]], 2)
    save(im, f'{OUT}/hair/brows.webp', 92, True); e = np.zeros((1024, 1024, 4), np.float32)
    for i, n in enumerate(('brown', 'blue', 'brownlight', 'grey')): a = load(f'{DATA}/eyes/materials/{n}_eye.png', 512); e[(1 - i // 2) * 512:(1 - i // 2) * 512 + 512, (i % 2) * 512:(i % 2) * 512 + 512] = np.concatenate([a[..., :3], np.zeros((512, 512, 1))], 2)
    save(e, f'{OUT}/cloth/eyes.webp', 93, True); n = np.zeros((1024, 1024, 4), np.float32); n[..., :2] = 0.5; n[..., 2] = 0.12; n[..., 3] = 1; save(n, f'{OUT}/clothn/eyes.webp', 80, True)
    ns, sp = [load(f'{DATA}/skins/mindfront_aksel_skin/Aksel_Skin_{x}.png', 2048) for x in ('NRM', 'SPEC')]; out = np.zeros((1024, 2048, 4), np.float32); out[..., :2] = 0.5; out[..., 2] = 0.3; out[..., 3] = 1
    for (x0, y0, x1, y1), (px, py, w, h), r in REG.values():
        for src, ch in ((ns, (0, 1)), (sp, (0,))):
            c = Image.fromarray((src[int(y0 * 2048):int(y1 * 2048), int(x0 * 2048):int(x1 * 2048), :3] * 255).astype(np.uint8)); c = c.transpose(Image.ROTATE_90) if r else c; a = np.asarray(c.resize((w, h), Image.LANCZOS), np.float32) / 255
            if src is ns: out[py:py + h, px:px + w, 0] = 1 - a[..., 1] if r else a[..., 0]; out[py:py + h, px:px + w, 1] = a[..., 0] if r else a[..., 1]
            else: out[py:py + h, px:px + w, 2] = a[..., 0]
    save(out, f'{OUT}/skinn.webp', 93, True)
    open(f'{OUT}/people.bin', 'wb').write(BLOB); json.dump(dict(bones=NAMES, par=PAR, skel=J_ALL, layers=LAY, parts=PARTS), open(f'{OUT}/people.json', 'w'), ensure_ascii=False, separators=(',', ':')); import reshape, hair; reshape.apply(OUT); hair.apply(OUT)  # посадка: плечи, капюшон, рукава, подолы; потом волосы прядями
    log('готово', len(PARTS), 'частей', round(len(BLOB) / 1e6, 1), 'МБ', {k: len(v) for k, v in LAY.items()})
if __name__ == '__main__': main()
