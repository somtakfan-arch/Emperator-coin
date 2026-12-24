# Уточнения к домам для версии на ПК. Карту сайта не трогаем, это отдельный файл поверх неё.
# python3 fix.py center.pkl[,rublevka.pkl] <папка map игры> ../../assets/fix.bin
# Данные: OpenStreetMap, © участники OpenStreetMap, ODbL.
# 1) правки: части дома берут стиль, краску и материал у своего дома, а не случайные; навесы без стен, трибуны, стройки, стены крепостей, церкви;
# 2) мелкие части меньше 8 м², которых в карте сайта нет: колонны, капители, маленькие купола, зубцы, ступени.
# Файл: u32 n; n раз по 27 байт: i32 x, i32 z (центр рамки, дм), u16 верх, u16 низ (дм), u8 ширина, u8 глубина (по 0,5 м), u8 вид, u8 куда поднимается скат (256 = круг, 0 — неизвестно),
#   u8 материал, u8 стиль, u8×3 стены, u8×3 крыша, u8 высота этажа (дм, 0 — как было), u16 высота крыши (дм, 65535 — как было).
# Потом u32 m; m частей: i32 x, i32 z (центр, дм), u16 верх, u16 низ (дм), u8 крыша, u16 её высота (дм), u8 вид, u8 скат, u8 материал, u8 стиль, u8×3 стены, u8×3 крыша,
#   u8 точек, u8 крупная ли; точки i8×2 (по 5 см от центра) или i16×2 (дм), если часть длинная.
# Потом u32 k; k высоких домов для дальнего вида: как часть, но после крыши ещё u8 этаж (дм), u8 флаги, u8 этажей, u8 точек и точки i16×2.
import pickle, math, sys, struct, collections, re, os, gzip, base64, glob
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
from PIL import ImageColor
LAT0, LON0, KZ, TILE = 55.7520, 37.6175, 111195.0, 200.0
KX = KZ * math.cos(math.radians(LAT0))
proj = lambda a, o: ((o - LON0) * KX, -(a - LAT0) * KZ)
NONE, CANOPY, STAND, PLAIN, SITE, GLASS, SKIP, WALL, DOMES = range(9)
S_PLAIN, S_SITE, S_KREML, S_CHURCH, S_RUS, S_MUSEUM, S_GUM, S_LIT = range(20, 28)  # S_LIT — как S_PLAIN, но ночью в подсветке
MAT = {n: i + 1 for i, n in enumerate(("plaster", "stucco", "peeling", "brick", "brickold", "panel", "ceramic", "lime", "granite", "plank", "bitumen", "rubble", "shutter", "concrete"))}
FROM = {"brick": "brick", "plaster": "plaster", "plsater": "plaster", "plastered": "plaster", "concrete": "concrete", "concrate": "concrete", "cement_block": "panel", "block": "panel", "porcelain_stoneware": "ceramic", "tiles": "ceramic", "marble": "granite", "granite": "granite", "limestone": "lime", "stone": "lime", "wood": "plank", "metal": "shutter", "metal_plates": "ceramic", "vinyl": "shutter"}
SOLID = re.compile(r"column|abacus|echinus|stylobate|stilobate|merlon|porch|pylon|wall|cornice|fries|frieze|architrav|entabl|steps|base$|dome|slide|spire|baraban|tholobate|fustis|parvise|battlement|machicolation|portico|door_block|window")
ROOF = {"flat": 0, "gabled": 1, "hipped": 2, "pyramidal": 3, "dome": 4, "onion": 5, "skillion": 6, "round": 7, "mansard": 8, "half-hipped": 2, "gambrel": 8, "quadruple_saltbox": 2, "saltbox": 1, "many": 2, "crosspitched": 2, "cone": 3, "side_hipped": 2, "half-dome": 4, "apse_gabled": 3}
CHURCH = {"church", "cathedral", "chapel", "temple", "monastery"}
NAMED = {"white": "#f1ede4", "beige": "#e3d3b0", "yellow": "#efd27a", "lightgrey": "#cfcfcc", "lightgray": "#cfcfcc", "grey": "#9c9c9a", "gray": "#9c9c9a", "red": "#a8463a", "lightyellow": "#f3e3a8", "orange": "#e08a4a", "brown": "#7a5236", "pink": "#e4b2a8", "lightblue": "#b8cfe0",
  "lightgreen": "#b9d3a6", "green": "#5a8a5a", "firebrick": "#9a3a2f", "blue": "#4a6fa8", "darkgrey": "#5e5e5e", "darkgray": "#5e5e5e", "black": "#2a2a2a", "maroon": "#6a2a2a", "silver": "#c4c7cc", "gold": "#d9b048", "tan": "#cfb48a", "darkred": "#7a2a24", "darkgreen": "#2f5a3a", "wheat": "#efdcb0", "#ffd700": "#d9b048", "darkgoldenrod": "#cf9f3a", "#ec8859": "#a9573f",
  "olive": "#7a7a3a", "navy": "#2a3a6a", "teal": "#3a7a7a", "purple": "#6a3a7a", "violet": "#9a7ac0", "turquoise": "#5ac0b8", "khaki": "#d8c98a", "cream": "#efe6cc", "ivory": "#f3eedc", "salmon": "#e4907a", "lightbrown": "#a98a6a", "sandybrown": "#e0a060", "peru": "#c08048", "ochre": "#c99a3a", "terracotta": "#c0603a", "lightpink": "#f0c4c0", "darkblue": "#2a3a7a", "skyblue": "#8ac0e0", "lightcyan": "#d0eef0", "aqua": "#6ad0d0", "cyan": "#6ad0d0", "coral": "#ef7f60"}
CSS = 0  # сколько красок знает только этот файл
def rgb(v):
    global CSS
    v = (v or "").split(";")[0].strip().lower()
    if v in NAMED: v = NAMED[v]
    elif re.fullmatch(r"[0-9a-f]{6}", v): v = "#" + v
    elif re.fullmatch(r"[a-z]+", v):
        try: v = "#%02x%02x%02x" % ImageColor.getrgb(v)[:3]; CSS += 1
        except ValueError: return None
    if re.fullmatch(r"#[0-9a-f]{3}", v): v = "#" + "".join(c * 2 for c in v[1:])
    return tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) if re.fullmatch(r"#[0-9a-f]{6}", v) else None
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
def num(v): m = re.match(r"\s*(-?\d+(?:[.,]\d+)?)", str(v)) if v is not None else None; return float(m.group(1).replace(",", ".")) if m else None
def h01(s, k=0): h = 2166136261; [h := ((h ^ c) * 16777619) & 0xffffffff for c in f"{s}/{k}".encode()]; h ^= h >> 13; h = (h * 0x5bd1e995) & 0xffffffff; return ((h ^ (h >> 15)) & 0xffffff) / 0x1000000
def pick(L, r): t = sum(w for _, w in L) * r; return next((hx(c) for c, w in L if (t := t - w) < 0), hx(L[-1][0]))

# ───────── что уже лежит в карте игры ─────────
packed = collections.defaultdict(list)
def cell(x, z): return (math.floor(x / 4), math.floor(z / 4))
for f in glob.glob(os.path.join(sys.argv[2], "s_*.txt")):
    D = gzip.decompress(base64.b64decode(open(f).read().strip())); n = struct.unpack_from("<I", D)[0]; o = 4 + n * 12
    for k in range(n):
        ti, tj, ln = struct.unpack_from("<iiI", D, 4 + k * 12); q = o; o += ln; cx, cz = (ti + 0.5) * TILE, (tj + 0.5) * TILE; nb = struct.unpack_from("<H", D, q)[0]; q += 2
        for _ in range(nb):
            nr = D[q]; q += 1; box = None
            for r in range(nr):
                m = struct.unpack_from("<H", D, q)[0]; q += 2; P = struct.unpack_from(f"<{m * 2}h", D, q); q += m * 4
                if r == 0: xs, zs = P[0::2], P[1::2]; box = (cx + min(xs) / 10, cz + min(zs) / 10, cx + max(xs) / 10, cz + max(zs) / 10)
            h, mh, st, fl, rs, rh = struct.unpack_from("<HHBBBH", D, q); q += 9; wall = tuple(D[q:q + 3]); roof = tuple(D[q + 3:q + 6]); fh, lv = D[q + 6], D[q + 7]; q += 8 + 12
            b = dict(box=box, h=h / 10, mh=mh / 10, st=st, fl=fl, rs=rs, rh=rh / 10, wall=wall, roof=roof, fh=fh, lv=lv); packed[cell((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)].append(b)
def find(g, h, mh):
    x0, z0, x1, z1 = g.bounds; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; i, j = cell(cx, cz); best = None
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for p in packed.get((i + a, j + b), ()):
                B = p["box"]; d = max(abs((B[0] + B[2]) / 2 - cx), abs((B[1] + B[3]) / 2 - cz)); e = max(abs(B[2] - B[0] - x1 + x0), abs(B[3] - B[1] - z1 + z0))
                if d < 0.6 and e < 1.0 and (h is None or abs(p["h"] - h) < 0.3 or p["h"] < 3.1) and (mh is None or abs(p["mh"] - mh) < 0.3):
                    s = d + e + (0 if h is None else min(3, abs(p["h"] - h)) * 0.5)
                    if best is None or s < best[0]: best = (s, p)
    return best and best[1]

# ───────── дома из OSM ─────────
B = []; pitch = []
for f in sys.argv[1].split(","):
    d = pickle.load(open(f, "rb"))
    for t, polys, oid in d["b"]:
        for op, holes in polys:
            if len(op) < 4: continue
            q = Polygon([proj(*p) for p in op], [[proj(*p) for p in h] for h in holes if len(h) > 3])
            if not q.is_valid: q = q.buffer(0)
            for g in getattr(q, "geoms", [q]):
                if g.geom_type == "Polygon" and g.area > 0.02: B.append((t, g, oid))
    for t, polys in d["a"]:
        if t.get("leisure") in ("pitch", "track", "stadium") or t.get("place") == "square":
            for op, _ in polys:
                if len(op) > 3: pitch.append(Polygon([proj(*p) for p in op]).centroid)
N = len(B); part = [t.get("building:part") not in (None, "no") for t, _, _ in B]; tree = STRtree([g for _, g, _ in B]); rep = [g.representative_point() for _, g, _ in B]
def top(t):
    h, l = num(t.get("height")), num(t.get("building:levels")); return h if h is not None else l * 3.1 + 0.6 if l is not None else 3.0 if t.get("building") in ("garage", "garages", "shed", "kiosk", "service", "guardhouse") else 9.5
parent = [None] * N; kids = collections.defaultdict(list)
for i in range(N):
    if not part[i]: continue
    c = [j for j in tree.query(rep[i]) if j != i and not part[j] and B[j][0].get("building") != "no" and B[j][1].contains(rep[i])]
    c = [j for j in c if B[j][1].area > B[i][1].area * 0.9] or c
    if c: parent[i] = min(c, key=lambda j: B[j][1].area); kids[parent[i]].append(i)
PK = [find(g, num(t.get("height")), num(t.get("min_height"))) if g.area >= 7.5 else None for t, g, _ in B]

# куда поднимается скат: к соседу, который выше
def uphill(t, g, i):
    r = g.minimum_rotated_rectangle
    if r.geom_type != "Polygon": return None
    P = list(r.exterior.coords)[:4]; c = g.centroid
    if t.get("building") == "grandstand":
        L = max(((P[k], P[(k + 1) % 4]) for k in range(4)), key=lambda s: math.dist(*s)); n = ((L[1][1] - L[0][1]), -(L[1][0] - L[0][0])); l = math.hypot(*n)
        if B[i][2] in ("r16265034", "r16265033"): a = proj(55.7535, 37.61946)  # трибуны у Мавзолея поднимаются к кремлёвской стене
        else: p = min(pitch, key=lambda q: q.distance(c)); a = (2 * c.x - p.x, 2 * c.y - p.y)
        s = 1 if (a[0] - c.x) * n[0] + (a[1] - c.y) * n[1] > 0 else -1; return math.atan2(n[1] * s, n[0] * s)
    best = None; h0 = top(t); W = [math.dist(P[k], P[(k + 1) % 4]) for k in range(4)]
    for k in range(4):
        a, b = P[k], P[(k + 1) % 4]; m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); n = (m[0] - c.x, m[1] - c.y); l = math.hypot(*n) or 1; n = (n[0] / l, n[1] / l); s = 0
        for u in (0.25, 0.5, 0.75):
            p = Point(a[0] + (b[0] - a[0]) * u + n[0] * 0.8, a[1] + (b[1] - a[1]) * u + n[1] * 0.8); s += max([min(12, top(B[j][0]) - h0) for j in tree.query(p) if j != i and B[j][1].contains(p)] + [0])
        s += (W[k] > min(W) + 0.3) * 0.5  # при прочих равных скат идёт поперёк длинной стороны
        if best is None or s > best[0] + 0.01: best = (s, n)
    return math.atan2(best[1][1], best[1][0])
ang = lambda a: 0 if a is None else (round(a / (2 * math.pi) * 256) % 256) or 256 - 1

# ───────── что это за место ─────────
near = lambda g, la, lo, r: math.hypot(g.centroid.x - proj(la, lo)[0], g.centroid.y - proj(la, lo)[1]) < r
KRB = (-420, -420, 420, 480)
def place(j):
    t, g, oid = B[j]; nm = (t.get("name") or ""); c = g.centroid; kr = KRB[0] < c.x < KRB[2] and KRB[1] < c.y < KRB[3]
    if oid == "r3030568": return "basil"
    if "Мавзолей" in nm: return "mauz"
    if kr and t.get("building") == "wall": return "wall"
    if kr and "башня" in nm.lower(): return "kreml"
    if t.get("building") == "wall" and top(t) >= 4: return "wall"
    if "Исторический музей" in nm and kr: return "museum"
    if "ГУМ" in nm and kr: return "gum"
    if "Триумфальн" in nm or "Арка" in nm and g.area < 900: return "arch"
    if t.get("building") in CHURCH or t.get("amenity") == "place_of_worship" and t.get("building") not in ("mosque", "synagogue"): return "church"
    if top(t) > 60 and any(k in nm for k in STALIN): return "stalin"
    return None
STALIN = ("Министерство иностранных", "Котельническ", "Ленинградская", "Украина", "Radisson", "Hilton", "Кудринск", "Красных Ворот", "Красные Ворота", "Московский государственный университет")
STALIN_AT = ((55.7461, 37.5844, 70), (55.7472, 37.6427, 90), (55.7741, 37.6518, 60), (55.7516, 37.5656, 90), (55.7592, 37.5810, 80), (55.7689, 37.6487, 70))
where = {}
for j in range(N):
    if part[j]: continue
    p = place(j)
    if not p and top(B[j][0]) > 55 and any(near(B[j][1], *s) for s in STALIN_AT): p = "stalin"
    if p: where[j] = p
def zone(i):
    t, g, oid = B[i]
    if (t.get("building") == "wall" or t.get("building:part") == "wall") and top(t) >= 4 and oid != "r3341863": return "wall"  # куски стены Кремля помечены и домом, и частью
    j = parent[i] if part[i] else i; return where.get(j) if j is not None else None

RED, TEAL = hx("#c4654c"), hx("#2b8f74")  # собор Василия Блаженного: кирпич и железо кокошников
BRICK, GREEN, SNOW, GOLD = hx("#b9654f"), hx("#2c6350"), hx("#ece6da"), hx("#d9b048")
BASE = proj(55.75252, 37.62312)
# купола Василия Блаженного рисует landmarks.js, ломтики из карты не нужны: ось башни и высота, с которой начинается глава
HEADS = ((-3.6, 3.8, 52.0), (-16.6, 10.8, 28.9), (9.3, -2.6, 26.9), (-9.3, -8.3, 26.9), (3.0, 16.3, 26.9), (-14.4, 1.2, 20.9), (0.7, -6.6, 20.9), (7.6, 6.6, 20.9), (-7.6, 14.3, 20.9), (7.6, -10.3, 1e9))
def paint_mauz(c): return {(0xd7, 0x86, 0x60): hx("#8a3d37"), (0xc1, 0x78, 0x6c): hx("#95463f"), (0x57, 0x57, 0x4f): hx("#2b282b"), (0xaf, 0xac, 0x9d): hx("#8d8884")}.get(c, c)
near0 = lambda c, d: c is not None and max(abs(a - b) for a, b in zip(c, d)) < 26
def church_look(j):
    t, g, oid = B[j]; r = h01(oid, 1); w = rgb(t.get("building:colour")) or pick([("#efeae0", 46), ("#e9d59a", 16), ("#a5523f", 14), ("#cfdfe6", 8), ("#cfe0c4", 7), ("#e6b9a8", 9)], r); q = h01(oid, 2)
    return w, rgb(t.get("roof:colour")), GOLD if q < 0.45 else hx("#3f7a5c") if q < 0.75 else hx("#3b5c92") if q < 0.9 else hx("#4a4d52")

C = collections.Counter(); fixes = []; extra = []; tall = []
# дальний вид: всё, что выше 50 м, со своей крышей и высотой низа. Высотки, башни Кремля и Сити видно издалека такими же, как вблизи
def far_away(g, h, mh, rs, rh, kind, up, mat, st, wall, roof, fh, fl, lv):
    q = g.simplify(0.5 if g.area > 40 else 0.15); P = list(q.exterior.coords)[:-1]
    if len(P) < 3 or len(P) > 120: P = list(g.minimum_rotated_rectangle.exterior.coords)[:-1]
    x0, z0, x1, z1 = min(x for x, _ in P), min(y for _, y in P), max(x for x, _ in P), max(y for _, y in P); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    tall.append(struct.pack("<iiHHBHBBBB3B3BBBBB", round(cx * 10), round(cz * 10), round(h * 10), round(mh * 10), rs, round(rh * 10), kind, ang(up), mat, st, *wall, *roof, min(255, int(fh)), fl, min(255, int(lv)), len(P)) + b"".join(struct.pack("<hh", round((x - cx) * 10), round((y - cz) * 10)) for x, y in P))
for i, (t, g, oid) in enumerate(B):
    b, p, k = t.get("building"), t.get("building:part"), PK[i]; j = parent[i]; pt = B[j][0] if j is not None else {}; pk = PK[j] if j is not None else None; z = zone(i); c = g.centroid
    m = (t.get("building:material") or (pt.get("building:material") if part[i] else "") or "").split(";")[0].strip(); own, ownr = rgb(t.get("building:colour")), rgb(t.get("roof:colour")); h, mh = num(t.get("height")), num(t.get("min_height")); lv, ml = num(t.get("building:levels")), num(t.get("building:min_level"))
    kind, mat, st, up = NONE, MAT.get(FROM.get(m, ""), 0), k["st"] if k else 5, None; wall, roof, fh = (k["wall"], k["roof"], 0) if k else (own, ownr, 0); rs = ROOF.get(t.get("roof:shape", "flat"), 0); thin = h is not None and h - (mh or 0) < 1.3; small = g.length < 7
    if own and (not k or not near0(k["wall"], own)) and not (k and (t.get("building:colour") or "").split(";")[0].strip().lower() in NAMED): wall = own
    if ownr and (not k or not near0(k["roof"], ownr)) and not (k and (t.get("roof:colour") or "").split(";")[0].strip().lower() in NAMED): roof = ownr
    if part[i] and pk:  # часть дома: стиль, краска и этажи как у всего дома
        if not own: wall = pk["wall"]
        if not ownr and not rs: roof = pk["roof"]
        st = pk["st"]; fh = pk["fh"] if not lv else 0
    # по высоте игра всех записывала в стеклянные небоскрёбы: жилые и сталинские дома так не выглядят
    bt = pt.get("building") if part[i] and pt else b; hh = top(pt if part[i] and pt else t)
    if st in (4, 7) and bt in ("apartments", "residential", "dormitory", "house"): st = 3 if h01(oid if not part[i] else B[j][2], 5) < 0.5 else 0 if hh > 45 else 1
    if st == 4 and mat and m not in ("metal_plates", "porcelain_stoneware", "metal"): st = 3
    if m in ("glass", "mirror") and st not in (4, 7) and not z and g.area > 60: st = 4
    rhx = num(t.get("roof:height")); rhx = None if rhx is None or not rs or not k else min(rhx, k["h"] if rs == 6 else k["h"] - k["mh"]); rhx = None if rhx is not None and abs(rhx - k["rh"]) < 0.15 else rhx
    # чем занят контур
    kin = [q for q in kids.get(i, ())]
    if not part[i] and p == "no" and kin or oid == "r1360663": kind = SKIP  # Царскую башню целиком строит landmarks.js
    elif b == "grandstand": kind = STAND; mat = MAT["granite"] if oid.startswith("r1626503") else MAT["concrete"]
    elif (b in ("roof", "carport") or p == "roof" and not rs) and not (mh or ml) and not z: kind = CANOPY
    elif (b == "construction" or p == "construction") and not kin: st = S_SITE; kind = SITE
    elif b == "greenhouse" or p == "greenhouse": st = 4
    elif part[i] and SOLID.search(p) or b in ("ruins", "bridge", "tank", "silo", "monument", "transformer_tower"): kind = PLAIN
    if z == "kreml" or z == "wall":
        kr = KRB[0] < c.x < KRB[2] and KRB[1] < c.y < KRB[3]; white = own and min(own) > 170; wall = SNOW if white else BRICK if kr or own is None or own[0] > own[2] * 1.4 else own; mat = MAT["plaster"] if white or not kr and not near0(wall, BRICK) else MAT["brick"]
        st = S_PLAIN if white or thin or small else S_KREML; kind = SKIP if kind == SKIP else WALL if z == "wall" and not thin else NONE; roof = ownr if ownr and not near0(ownr, own or (0, 0, 0)) else GREEN if rs or part[i] else hx("#6d5a50")
        if ownr and near0(ownr, SNOW): roof = SNOW
    elif z == "museum": st = S_PLAIN if thin or small else S_MUSEUM; wall = hx("#a94f43"); mat = MAT["brick"]; roof = ownr if ownr and not near0(ownr, wall) and ownr[0] < 220 else hx("#b9bec4")
    elif z == "gum": st = S_PLAIN if thin or small else S_GUM; wall = hx("#eee3cd"); mat = MAT["lime"]; roof = hx("#8fa3ad") if rs else hx("#7c8a86")
    elif z == "mauz": st = S_PLAIN; mat = MAT["granite"]; wall = paint_mauz(own) if own else hx("#8a3d37"); roof = paint_mauz(ownr) if ownr else wall
    elif z == "arch": st = S_PLAIN; mat = MAT["lime"]; wall = own or SNOW; roof = ownr or wall
    elif z == "stalin": st = S_PLAIN if thin or small and rs else 2; mat = MAT["ceramic"]; wall = own if own and max(own) - min(own) < 70 else hx("#d8c9ac"); roof = ownr or hx("#b8a988"); fh = 34
    elif z == "basil":
        x, y = c.x - BASE[0], c.y - BASE[1]; lo = mh or 0; up1 = h if h is not None else 0
        if any(math.hypot(x - a, y - e) < 1.3 and lo >= f - 0.05 for a, e, f in HEADS): kind = SKIP
        elif own == hx("#d9b048") or "metal" in m: st = S_PLAIN; wall = roof = GOLD; mat = 0
        elif rs == 7: st = S_PLAIN; wall = hx("#c96a4e"); roof = TEAL; mat = MAT["plaster"]
        elif rs == 3 and up1 - lo > 9: st = S_RUS; wall = RED; roof = hx("#b04a34") if math.hypot(x + 3.6, y - 3.8) < 2 else hx("#2f3f38"); mat = MAT["brick"]
        elif rs: st = S_PLAIN; wall = RED; roof = TEAL if lo > 12 else hx("#5d7a45"); mat = MAT["brick"]
        elif thin: st = S_PLAIN; wall = SNOW if h01(oid, 3) < 0.5 or up1 - lo < 0.5 else hx("#c96a4e"); roof = TEAL if lo > 11 else hx("#5d7a45"); mat = MAT["plaster"]
        else: st = S_PLAIN if small else S_RUS; wall = RED; roof = TEAL if lo > 11 else hx("#5d7a45"); mat = MAT["brick"]
        if not part[i] and kin: kind = SKIP
    elif z == "church":
        w, rt, dc = church_look(j if part[i] and j is not None else i); st = S_PLAIN if thin or small or kind == PLAIN else S_CHURCH; kind = NONE if kind == PLAIN else kind; wall = own or w; mat = mat or (MAT["brick"] if wall[0] > wall[2] * 1.6 and wall[0] < 190 else MAT["plaster"]); hall = rgb(pt.get("roof:colour")) if part[i] else None
        roof = ownr or (dc if rs in (4, 5) else GOLD if thin and small and mh and mh > 14 else hall or rt or hx("#5d7a68"))
        if not part[i] and not kin and rs not in (4, 5) and 25 < g.area < 2600 and bt != "monastery": kind = DOMES; roof = rt or hx("#5d7a68")
    elif kind == PLAIN: st = S_PLAIN
    elif part[i] and (thin or small) and st not in (4,): st = S_PLAIN
    if st == S_PLAIN and z: st = S_LIT
    if t.get("roof:shape") == "skillion" or kind == STAND: up = uphill(t, g, i)
    wall = wall or (0xe6, 0xe0, 0xd2); roof = roof or wall
    if g.area < 8 and not k:
        if not part[i] or kind == SKIP: continue
        mh = mh if mh is not None else ml * 3.1 if ml else 0
        if h is None: h = lv * 3.1 if lv else None
        if h is None or h - mh < 0.04: C["без высоты"] += 1; continue
        rh = num(t.get("roof:height")); r = math.sqrt(g.area / math.pi)
        if rh is None: rh = 0 if not rs else min(h - mh, r * (2.6 if rs == 5 else 1)) if rs in (4, 5) else min(h - mh, r * 1.2)
        rh = min(rh, h if rs == 6 else h - mh); q = g.simplify(0.04); P = list(q.exterior.coords)[:-1]
        if len(P) > 40: q = g.simplify(0.12); P = list(q.exterior.coords)[:-1]
        if len(P) < 3 or len(P) > 250: continue
        if st < 20 and (h - mh < 2.6 or g.length < 9): st = S_PLAIN
        if h > 50: far_away(g, h, mh, rs, rh, kind, up, mat, st, wall, roof, 32, 2 | 4 * (z == "church" or rs in (4, 5) and st == S_LIT), 0)
        x0, z0, x1, z1 = q.bounds; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; far = max(x1 - x0, z1 - z0) / 2 > 6.2
        extra.append(struct.pack("<iiHHBHBBBB3B3BBB", round(cx * 10), round(cz * 10), max(0, round(h * 10)), max(0, round(mh * 10)), rs, max(0, round(rh * 10)), kind, ang(up), mat, st, *wall, *roof, len(P), int(far)) + b"".join(struct.pack("<hh", round((x - cx) * 10), round((y - cz) * 10)) if far else struct.pack("<bb", round((x - cx) * 20), round((y - cz) * 20)) for x, y in P)); C["мелочь"] += 1; continue
    if not k: C["нет в карте"] += 1; continue
    if k["h"] > 50 and kind != SKIP and not k["fl"] & 1: far_away(g, k["h"], k["mh"], k["rs"], k["rh"] if rhx is None else rhx, kind, up, mat, st, wall, roof, fh or k["fh"], k["fl"] | (4 if st == S_CHURCH else 0), k["lv"])
    if kind == NONE and rhx is None and not mat and up is None and st == k["st"] and near0(k["wall"], wall) and near0(k["roof"], roof) and not (fh and abs(fh - k["fh"]) > 2): continue
    x0, z0, x1, z1 = k["box"]; C[("правка", "навес", "трибуна", "без окон", "стройка", "теплица", "лишний контур", "стена", "церковь без глав")[kind]] += 1; C["стиль %d" % st] += st >= 20
    fixes.append(struct.pack("<iiHHBBBBBB3B3BBH", round((x0 + x1) * 5), round((z0 + z1) * 5), round(k["h"] * 10), round(k["mh"] * 10), min(255, round((x1 - x0) * 2)), min(255, round((z1 - z0) * 2)), kind, ang(up), mat, st, *wall, *roof, min(255, int(fh)), 65535 if rhx is None else max(0, round(rhx * 10))))
open(sys.argv[3], "wb").write(struct.pack("<I", len(fixes)) + b"".join(fixes) + struct.pack("<I", len(extra)) + b"".join(extra) + struct.pack("<I", len(tall)) + b"".join(tall)); print(len(fixes), "правок,", len(extra), "частей,", len(tall), "высоких издалека,", os.path.getsize(sys.argv[3]) // 1024, "КБ, красок по имени", CSS, dict(C)); print(collections.Counter(where.values())); print("части без дома:", sum(1 for i in range(N) if part[i] and parent[i] is None), "совпало с картой:", sum(1 for q in PK if q), "из", sum(1 for _, g, _ in B if g.area >= 7.5))
