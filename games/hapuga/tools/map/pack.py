# Упаковка карты Москвы для игры: тайлы 200 м, супертайлы 8×8 тайлов (1,6 км) в отдельных файлах,
# индекс с графом дорог, станциями метро, адресами и строками.
import gzip, base64, pickle, math, struct, json, collections, sys, os, random, re
from shapely.geometry import Polygon, LineString, box, Point, MultiPolygon, GeometryCollection, MultiLineString
from shapely import STRtree
from shapely.validation import make_valid

# каждый файл: gzip, потом base64 в .txt, чтобы его отдавал любой хостинг статики
def put(name, data):
    open(os.path.join(OUT, name + ".txt"), "w").write(base64.b64encode(gzip.compress(data, 9)).decode("ascii"))

src_list = sys.argv[1].split(",")
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
LAT0, LON0 = 55.7520, 37.6175
KZ = 111195.0
KX = KZ * math.cos(math.radians(LAT0))
def proj(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KZ)
TILE = 200.0
SUP = 8

F = {"b": [], "r": [], "a": [], "rail": [], "bar": [], "node": []}
for s in src_list:
    d = pickle.load(open(s, "rb"))
    for k in F: F[k] += d.get(k, [])
print({k: len(v) for k, v in F.items()}, flush=True)

# ───────── строки ─────────
strings = [""]
sidx = {"": 0}
def S(s):
    s = (s or "").strip()
    if s not in sidx: sidx[s] = len(strings); strings.append(s)
    return sidx[s]

# ───────── районы (как в игре) ─────────
DIST = [
  ("kremlin", 55.7520, 37.6175, 0.55), ("kitay", 55.7570, 37.6330, 0.8), ("tverskaya", 55.7635, 37.6060, 0.95),
  ("patriki", 55.7637, 37.5925, 0.85), ("presnya", 55.7610, 37.5640, 1.1), ("city", 55.7490, 37.5390, 0.9),
  ("arbat", 55.7505, 37.5930, 0.9), ("khamovniki", 55.7290, 37.5780, 1.25), ("yakimanka", 55.7385, 37.6050, 0.95),
  ("zamosk", 55.7370, 37.6300, 1.0), ("taganka", 55.7410, 37.6560, 1.05), ("basman", 55.7640, 37.6660, 1.15),
  ("chistye", 55.7640, 37.6405, 0.85), ("meshchansky", 55.7800, 37.6300, 1.3), ("rublevka", 55.7340, 37.2550, 3.0),
]
DP = [(n, *proj(la, lo), w) for n, la, lo, w in DIST]
def district(x, z):
    best, bd = 0, 1e18
    for k, (n, dx, dz, w) in enumerate(DP):
        d = math.hypot(x - dx, z - dz) / w
        if d < bd: bd, best = d, k
    return best
# ───────── настоящие цвета Москвы ─────────
# Для домов без тега цвета в OSM: цвет по типу и эпохе дома, как он реально выглядит в центре.
# Пары (цвет, вес). Охра и сливочный у старого центра, песочный у сталинок, серо-белый у панелек.
REAL = {
  "old":     [("#e0bf78", 22), ("#eadbb8", 18), ("#e8e2d4", 14), ("#d8a68b", 10), ("#c99f78", 8), ("#cdc6b6", 8), ("#e5cd9c", 8), ("#b5c2ad", 4), ("#bcc8d1", 4), ("#b4715a", 4)],
  "stalin":  [("#d7c09d", 30), ("#c8a983", 20), ("#cec5b6", 20), ("#b88e6b", 15), ("#e0d3ba", 15)],
  "panel":   [("#d5d2cb", 40), ("#c7c4bc", 25), ("#dfdcd5", 20), ("#b8bdc3", 15)],
  "modern":  [("#9aa0a6", 25), ("#c1bcb2", 25), ("#6f8ea6", 20), ("#d7d1c5", 15), ("#7c7e81", 15)],
  "glass":   [("#5d7d97", 40), ("#6e92ac", 30), ("#465f78", 30)],
  "villa":   [("#eee5d1", 30), ("#e2d2ae", 30), ("#c8af89", 20), ("#a6634a", 20)],
  "plant":   [("#a8a39a", 40), ("#9b5a44", 30), ("#c8c2b5", 30)],
  "brick":   [("#9e5a43", 50), ("#a8624a", 30), ("#8e4e3a", 20)],
  "silicate":[("#d3cec4", 60), ("#cbbf9f", 40)],
}
MATERIAL = {"concrete": "#b9b6ae", "cement_block": "#bdb9b0", "metal": "#8e949a", "metal_plates": "#8e949a", "porcelain_stoneware": "#c4beb2",
  "marble": "#e6e2d8", "granite": "#8c817a", "glass": "#6f8ea6", "wood": "#8a6a4a", "limestone": "#e3dccb", "vinyl": "#d9d4c8", "tiles": "#d0ccc4", "stone": "#bdb4a4"}
# крыши в центре: оцинковка, тёмно-зелёная и коричневая краска; плоские — битум
ROOF_PITCHED = [("#8b9096", 40), ("#4f6a55", 25), ("#6e4436", 20), ("#5f6166", 15)]
ROOF_FLAT = [("#4a4b4f", 70), ("#5b5c60", 30)]
def wpick(lst, r):
    tot = sum(w for _, w in lst); x = r * tot
    for c, w in lst:
        x -= w
        if x < 0: return c
    return lst[-1][0]
FACADES = {
  "kremlin": [2, 5], "kitay": [5, 1, 2, 6], "tverskaya": [2, 5, 3], "patriki": [5, 2, 3, 1], "presnya": [6, 1, 3, 0], "city": [4, 7],
  "arbat": [5, 2, 1], "khamovniki": [6, 3, 1, 0, 2], "yakimanka": [3, 2, 5], "zamosk": [5, 1, 2], "taganka": [0, 1, 2, 6],
  "basman": [6, 1, 5, 2], "chistye": [5, 2, 1], "meshchansky": [0, 1, 7, 6, 3], "rublevka": [8, 9, 3],
}
# ───────── цвета ─────────
NAMED = {"white": "#f1ede4", "beige": "#e3d3b0", "yellow": "#efd27a", "lightgrey": "#cfcfcc", "lightgray": "#cfcfcc", "grey": "#9c9c9a", "gray": "#9c9c9a",
  "red": "#a8463a", "lightyellow": "#f3e3a8", "orange": "#e08a4a", "brown": "#7a5236", "pink": "#e4b2a8", "lightblue": "#b8cfe0", "lightgreen": "#b9d3a6",
  "green": "#5a8a5a", "firebrick": "#9a3a2f", "blue": "#4a6fa8", "darkgrey": "#5e5e5e", "darkgray": "#5e5e5e", "black": "#2a2a2a", "maroon": "#6a2a2a",
  "silver": "#c4c7cc", "gold": "#d9b048", "tan": "#cfb48a", "cream": "#efe6cc", "ivory": "#f3eedc", "darkred": "#7a2a24", "salmon": "#e4907a",
  "khaki": "#d8c98a", "olive": "#7a7a3a", "navy": "#2a3a6a", "teal": "#3a7a7a", "purple": "#6a3a7a", "violet": "#9a7ac0", "turquoise": "#5ac0b8",
  "lightbrown": "#a98a6a", "darkgreen": "#2f5a3a", "sandybrown": "#e0a060", "peru": "#c08048", "wheat": "#efdcb0", "ochre": "#c99a3a", "terracotta": "#c0603a",
  "lightpink": "#f0c4c0", "darkblue": "#2a3a7a", "skyblue": "#8ac0e0", "lightcyan": "#d0eef0", "aqua": "#6ad0d0", "cyan": "#6ad0d0", "coral": "#ef7f60"}
def col(v, cap=0.55):
    if not v: return None
    v = v.split(";")[0].strip().lower()
    if v == "#ec8859": v = "#a9573f"  # так в OSM помечен кирпич Кремля и старых фабрик
    if v in NAMED: v = NAMED[v]
    if re.fullmatch(r"#[0-9a-f]{3}", v): v = "#" + "".join(c * 2 for c in v[1:])
    if not re.fullmatch(r"#[0-9a-f]{6}", v): return None
    return mute(v, cap)
# кислотные цвета из тегов приглушаем до реальной краски на фасаде
def mute(h, cap):
    import colorsys
    r, g, b = [x / 255 for x in rgb(h)]
    hh, l, ss = colorsys.rgb_to_hls(r, g, b)
    ss = min(ss, cap); l = max(0.22, min(0.9, l))
    r, g, b = colorsys.hls_to_rgb(hh, l, ss)
    return "#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255))
def rgb(h): n = int(h[1:], 16); return (n >> 16, (n >> 8) & 255, n & 255)
def num(v):
    if v is None: return None
    m = re.match(r"\s*(-?\d+(?:[.,]\d+)?)", str(v))
    if not m: return None
    return float(m.group(1).replace(",", "."))
def h01(*a):
    h = 2166136261
    for x in a:
        for ch in str(x):
            h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return h / 4294967296

# ───────── геометрия ─────────
def pring(pts): return [proj(a, b) for a, b in pts]
def mkpoly(op, holes):
    try:
        p = Polygon(pring(op), [pring(h) for h in holes])
        if not p.is_valid: p = make_valid(p)
        return p
    except Exception:
        return None
def polys_of(g):
    if g is None or g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, (MultiPolygon, GeometryCollection)): return [p for x in g.geoms for p in polys_of(x)]
    return []
def lines_of(g):
    if g is None or g.is_empty: return []
    if isinstance(g, LineString): return [g]
    if isinstance(g, (MultiLineString, GeometryCollection)): return [p for x in g.geoms for p in lines_of(x)]
    return []

tiles = collections.defaultdict(lambda: {"b": [], "r": [], "a": [], "rail": [], "bar": [], "tree": [], "lamp": [], "sig": []})
def tkey(x, z): return (math.floor(x / TILE), math.floor(z / TILE))
def tcenter(k): return ((k[0] + 0.5) * TILE, (k[1] + 0.5) * TILE)
def tbox(k): return box(k[0] * TILE, k[1] * TILE, (k[0] + 1) * TILE, (k[1] + 1) * TILE)
def keys_for(bounds):
    x0, z0, x1, z1 = bounds
    for i in range(math.floor(x0 / TILE), math.floor(x1 / TILE) + 1):
        for j in range(math.floor(z0 / TILE), math.floor(z1 / TILE) + 1):
            yield (i, j)

# ───────── здания ─────────
ROOF = {"flat": 0, "gabled": 1, "hipped": 2, "pyramidal": 3, "dome": 4, "onion": 5, "skillion": 6, "round": 7, "mansard": 8, "half-hipped": 2, "gambrel": 8, "quadruple_saltbox": 2, "saltbox": 1, "many": 2, "crosspitched": 2, "cone": 3, "side_hipped": 2}
CHURCH = {"church", "cathedral", "chapel", "temple", "monastery", "mosque", "synagogue"}
blds = []
for t, polys, oid in F["b"]:
    for op, holes in polys:
        p = mkpoly(op, holes)
        for q in polys_of(p):
            q = q.simplify(0.25, preserve_topology=True)
            if q.is_empty or q.area < 8: continue
            if not isinstance(q, Polygon): continue
            blds.append((t, q, oid))
print("buildings", len(blds), flush=True)
parts = [q for t, q, o in blds if "building:part" in t]
ptree = STRtree(parts)
out_b = []
for t, q, oid in blds:
    is_part = "building:part" in t
    btype = t.get("building") or t.get("building:part") or "yes"
    if btype in ("no", "roof") and not is_part:
        if btype == "no": continue
    has_parts = False
    if not is_part and parts:
        rp = q.representative_point()
        for idx in ptree.query(q):
            pp = parts[idx]
            if q.contains(pp.representative_point()) and pp.area > q.area * 0.05: has_parts = True; break
    lv = num(t.get("building:levels")); mlv = num(t.get("building:min_level"))
    hh = num(t.get("height")); mh = num(t.get("min_height"))
    rs = ROOF.get(t.get("roof:shape", "flat"), 0)
    rh = num(t.get("roof:height"))
    rl = num(t.get("roof:levels"))
    church = btype in CHURCH or t.get("amenity") == "place_of_worship"
    if hh is None:
        if lv is not None: hh = lv * 3.1 + (0.6 if lv > 1 else 0.2)
        elif btype in ("garage", "garages", "shed", "kiosk", "hut", "service", "carport", "toilets", "guardhouse"): hh = 3.0
        elif btype in ("house", "detached", "villa", "semidetached_house", "bungalow"): hh = 7.5
        elif church: hh = 14
        elif btype == "roof": hh = 4.5
        else: hh = 9.5 + (q.area > 900) * 5
    if rh is None:
        if rl: rh = rl * 2.8
        elif rs in (1, 2, 3, 8): rh = min(5, max(1.5, math.sqrt(q.area) * 0.3))
        elif rs in (4, 5): rh = min(14, max(2, math.sqrt(q.area / math.pi) * (1.6 if rs == 5 else 1)))
        elif rs == 6: rh = min(2.5, math.sqrt(q.area) * 0.12)
        elif rs == 7: rh = min(6, math.sqrt(q.area) * 0.3)
        else: rh = 0
    if mh is None: mh = mlv * 3.1 if mlv else 0
    if rs and rh >= hh - mh: rh = max(0.5, (hh - mh) * 0.6)
    c = q.centroid
    D = DIST[district(c.x, c.y)][0]
    rnd = h01(oid)
    levels = lv if lv else max(1, round((hh - mh) / 3.2))
    fh = max(2.6, min(6, (hh - mh - (rh if rs else 0)) / max(1, levels - (mlv or 0)))) if lv else (3.4 if hh > 4 else 3)
    # стиль фасада
    fac = FACADES[D]
    if church: st = 5
    elif btype in ("garage", "garages", "shed", "kiosk", "service", "carport", "roof", "toilets", "guardhouse", "hut"): st = 6
    elif btype in ("industrial", "warehouse", "manufacture", "factory"): st = 6
    elif hh >= 75 or (D == "city" and hh >= 30): st = 4 if rnd < 0.65 else 7
    elif btype in ("office", "commercial") or "office" in t:
        st = 7 if hh > 30 else (3 if rnd < 0.5 else fac[int(rnd * 31) % len(fac)])
    elif btype in ("house", "detached", "villa", "semidetached_house", "bungalow"): st = 8 if rnd < 0.6 else 9
    elif btype in ("apartments", "residential", "dormitory") and levels in (5, 9, 12, 14, 16, 17, 22, 24, 25) and D not in ("kremlin", "kitay", "arbat", "chistye", "patriki"):
        st = 0 if rnd < 0.75 else 1
    elif levels <= 3 and D not in ("city", "meshchansky"): st = 5 if rnd < 0.7 else 1
    elif 6 <= levels <= 10 and rnd < 0.45: st = 2
    else: st = fac[int(rnd * 61) % len(fac)]
    # цвет: тег OSM, потом материал, потом тип дома
    r2 = h01(oid, 7)
    wall = col(t.get("building:colour"))
    mat = (t.get("building:material") or "").split(";")[0].strip()
    if not wall and mat == "brick":
        wall = wpick(REAL["silicate" if st in (0, 1) else "brick"], r2)
    if not wall and mat in MATERIAL: wall = MATERIAL[mat]
    if not wall:
        kind = {0: "panel", 1: "panel", 2: "stalin", 3: "modern", 4: "glass", 5: "old", 6: "plant", 7: "modern", 8: "villa", 9: "villa"}.get(st, "old")
        if church: kind = "old"
        wall = wpick(REAL[kind], r2)
    roofc = col(t.get("roof:colour"), 0.45)
    if not roofc:
        if rs in (4, 5) and church: roofc = "#c9a23e" if r2 < 0.45 else ("#3f6a52" if r2 < 0.8 else "#3d5a86")
        elif rs: roofc = wpick(ROOF_PITCHED, h01(oid, 3))
        else: roofc = wpick(ROOF_FLAT, h01(oid, 3))
    gfl = 0
    if st in (2, 3, 5, 7) and (t.get("shop") or t.get("amenity") in ("restaurant", "cafe", "bank", "pharmacy", "bar", "pub", "fast_food") or rnd < 0.4) and not church: gfl = 1
    elif st == 0 and rnd < 0.5: gfl = 2
    flags = (1 if has_parts else 0) | (2 if is_part else 0) | (4 if church else 0)
    out_b.append({"q": q, "h": hh, "mh": mh, "st": st, "flags": flags, "rs": rs, "rh": rh, "wall": wall, "roof": roofc, "fh": fh,
        "street": S(t.get("addr:street")), "house": S(t.get("addr:housenumber")), "name": S(t.get("name") if (church or t.get("tourism") or t.get("historic") or t.get("office") or t.get("amenity")) else ""),
        "kind": btype, "c": (c.x, c.y), "lv": int(levels or 0)})
print("buildings packed", len(out_b), flush=True)
for b in out_b: tiles[tkey(*b["c"])]["b"].append(b)

# ───────── дороги ─────────
HW = {"motorway": 1, "trunk": 2, "primary": 3, "secondary": 4, "tertiary": 5, "unclassified": 6, "residential": 7, "living_street": 8,
  "service": 9, "pedestrian": 10, "footway": 11, "path": 12, "cycleway": 13, "steps": 14, "track": 15, "busway": 9, "bridleway": 12, "road": 7}
DEFW = {1: 3.6, 2: 3.5, 3: 3.4, 4: 3.3, 5: 3.2, 6: 3.0, 7: 3.0, 8: 2.8, 9: 3.4, 10: 6, 11: 2.4, 12: 1.8, 13: 2.0, 14: 2.6, 15: 3.0}
DEFL = {1: 3, 2: 3, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1}  # полос в одну сторону, если не указано
roads = []
for t, pts, refs in F["r"]:
    h = t.get("highway", "")
    base = h.replace("_link", "")
    if base not in HW: continue
    if t.get("tunnel") in ("yes", "building_passage", "culvert") or t.get("covered") == "yes": continue
    if num(t.get("layer")) is not None and num(t.get("layer")) < 0: continue
    cl = HW[base]
    fw = t.get("footway", "")
    ow = t.get("oneway") in ("yes", "1", "true") or t.get("junction") == "roundabout" or cl == 1
    lanes = num(t.get("lanes"))
    if cl <= 8 or cl == 9:
        if lanes is None: lanes = DEFL.get(cl, 1) * (1 if ow else 2)
        if h.endswith("_link"): lanes = 1 if ow else 2
        w = num(t.get("width")) or lanes * DEFW[cl]
        if cl == 9: w = num(t.get("width")) or (3.6 if t.get("service") in ("parking_aisle", "driveway") else 4.2)
    else:
        lanes = 0
        w = num(t.get("width")) or DEFW[cl]
    w = max(1.2, min(40, w))
    flags = (1 if ow else 0) | (2 if t.get("bridge") in ("yes", "viaduct") else 0) | (4 if fw == "crossing" else 0) | (8 if t.get("junction") == "roundabout" else 0) | (16 if fw == "sidewalk" else 0) | (32 if h.endswith("_link") else 0)
    P = [proj(a, b) for a, b in pts]
    roads.append({"aisle": t.get("service") in ("parking_aisle", "drive-through"), "cl": cl, "w": w, "flags": flags, "lanes": int(lanes), "name": S(t.get("name")), "P": P, "refs": refs})
print("roads", len(roads), flush=True)
for r in roads:
    if r["flags"] & 16: continue  # тротуары не рисуем, по ним ходят люди (граф)
    ls = LineString(r["P"]).simplify(0.4)
    for k in keys_for(ls.bounds):
        for part in lines_of(ls.intersection(tbox(k).buffer(0.5))):
            if part.length < 0.3: continue
            tiles[k]["r"].append({**r, "P": list(part.coords)})

# ───────── области ─────────
def akind(t):
    n, l, le, am, hw, ah, pl = t.get("natural"), t.get("landuse"), t.get("leisure"), t.get("amenity"), t.get("highway"), t.get("area:highway"), t.get("place")
    if n == "water" or t.get("waterway") in ("riverbank", "dock") or l in ("reservoir", "basin"): return 1
    if le in ("park",): return 2
    if l in ("grass", "village_green", "meadow", "recreation_ground", "cemetery") or n == "grassland" or le in ("dog_park", "common"): return 3
    if n in ("wood",) or l == "forest": return 4
    if le == "playground": return 5
    if le in ("pitch", "track", "sports_centre", "stadium"): return 6
    if am == "parking": return 7
    if l == "flowerbed": return 8
    if l in ("construction", "brownfield"): return 9
    if le == "garden": return 10
    if hw in ("pedestrian", "footway") or pl == "square" or ah in ("pedestrian", "footway"): return 11
    if n in ("scrub", "shrubbery") : return 12
    return 0
areas = []
for t, polys in F["a"]:
    k = akind(t)
    if not k: continue
    if t.get("tunnel") == "yes": continue
    for op, holes in polys:
        p = mkpoly(op, holes)
        for q in polys_of(p):
            q = q.simplify(0.4, preserve_topology=True)
            if q.is_empty or q.area < 6: continue
            areas.append((k, q, t))
print("areas", len(areas), flush=True)
for k, q, t in areas:
    for tk in keys_for(q.bounds):
        try: inter = q.intersection(tbox(tk))
        except Exception: continue
        for part in polys_of(inter):
            if part.area < 2: continue
            tiles[tk]["a"].append({"k": k, "q": part, "sport": t.get("sport", "")})

# ───────── рельсы, заборы, ряды деревьев ─────────
for t, pts in F["rail"]:
    if t.get("tunnel") == "yes" or (num(t.get("layer")) or 0) < 0: continue
    ls = LineString([proj(a, b) for a, b in pts]).simplify(0.3)
    kind = 2 if t["railway"] == "tram" else 1
    for k in keys_for(ls.bounds):
        for part in lines_of(ls.intersection(tbox(k).buffer(0.3))):
            if part.length > 0.3: tiles[k]["rail"].append({"k": kind, "P": list(part.coords)})
treeRows = []
# ворота и проезды в OSM — отдельные точки, их тут нет. Поэтому забор режем везде,
# где через него идёт дорога или дорожка: иначе он перегородит проезд, по которому ездят машины.
gaps = [LineString(r["P"]).buffer(r["w"] / 2 + (1.2 if r["cl"] <= 9 else 0.8), cap_style=2) for r in roads if len(r["P"]) > 1]
gtree = STRtree(gaps)
cut_n = 0
for t, pts in F["bar"]:
    ls = LineString([proj(a, b) for a, b in pts]).simplify(0.3)
    if "tree_row" in t: treeRows.append(ls); continue
    near = [gaps[i] for i in gtree.query(ls)]
    if near:
        hit = [g for g in near if g.intersects(ls)]
        if hit:
            from shapely.ops import unary_union
            ls = ls.difference(unary_union(hit)); cut_n += 1
            if ls.is_empty: continue
    kind = {"wall": 1, "fence": 2, "retaining_wall": 3}.get(t.get("barrier"), 2)
    hh = num(t.get("height")) or (2.2 if kind == 1 else 1.6 if kind == 2 else 1.0)
    for k in keys_for(ls.bounds):
        for part in lines_of(ls.intersection(tbox(k).buffer(0.3))):
            if part.length > 0.5: tiles[k]["bar"].append({"k": kind, "h": hh, "P": list(part.coords)})
print("barriers cut at roads", cut_n, flush=True)

# ───────── деревья: из OSM + посадка в парках, лесах и на газонах ─────────
trees = []
for n in F["node"]:
    if n[0] == "tree": x, z = proj(n[1], n[2]); trees.append((x, z, 0))
for ls in treeRows:
    L = ls.length; d = 0
    while d <= L: p = ls.interpolate(d); trees.append((p.x, p.y, 0)); d += 7
# пути, дороги и здания, на которых деревья не растут
blockers = [LineString(r["P"]).buffer(r["w"] / 2 + 0.8) for r in roads if len(r["P"]) > 1]
blockers += [b["q"] for b in out_b]
btree = STRtree(blockers)
rnd = random.Random(42)
DENS = {2: 1 / 170, 3: 1 / 420, 4: 1 / 85, 10: 1 / 130, 12: 1 / 110}
for k, q, t in areas:
    if k not in DENS: continue
    n = int(q.area * DENS[k])
    if n == 0 and rnd.random() < q.area * DENS[k]: n = 1
    n = min(n, 4000)
    x0, z0, x1, z1 = q.bounds
    got = 0
    for _ in range(n * 4):
        if got >= n: break
        x, z = x0 + rnd.random() * (x1 - x0), z0 + rnd.random() * (z1 - z0)
        pt = Point(x, z)
        if not q.contains(pt): continue
        if any(blockers[i].contains(pt) for i in btree.query(pt)): continue
        sp = (1 if rnd.random() < 0.6 else 2) if k == 4 else (3 if k == 12 else 0)
        trees.append((x, z, sp)); got += 1
for x, z, sp in trees:
    tiles[tkey(x, z)]["tree"].append((x, z, sp))
print("trees", len(trees), flush=True)
for n in F["node"]:
    if n[0] in ("lamp", "signal"):
        x, z = proj(n[1], n[2]); tiles[tkey(x, z)]["lamp" if n[0] == "lamp" else "sig"].append((x, z))

# ───────── граф дорог (для машин и людей) ─────────
cnt = collections.Counter()
for r in roads:
    for rf in set(r["refs"]): cnt[rf] += 1
    cnt[r["refs"][0]] += 1; cnt[r["refs"][-1]] += 1
nodes, nidx = [], {}
def node_of(ref, p):
    if ref not in nidx: nidx[ref] = len(nodes); nodes.append(p)
    return nidx[ref]
edges = []
for r in roads:
    if r["cl"] > 10 or r.get("aisle"): continue
    refs, P = r["refs"], r["P"]
    if len(refs) != len(P): continue
    start = 0
    for i in range(1, len(refs)):
        if cnt[refs[i]] >= 2 or i == len(refs) - 1:
            seg = P[start:i + 1]
            if len(seg) >= 2:
                ls = LineString(seg).simplify(0.6)
                pts = list(ls.coords)
                a = node_of(refs[start], seg[0]); b = node_of(refs[i], seg[-1])
                if a != b or len(pts) > 2:
                    edges.append((a, b, r["cl"], (r["flags"] & 1) | ((r["flags"] & 16) >> 3) | ((r["flags"] & 4) >> 0), r["w"], r["name"], pts))
            start = i
print("graph", len(nodes), "nodes", len(edges), "edges", flush=True)

# ───────── станции метро ─────────
stations = {}
for n in F["node"]:
    if n[0] == "station" and n[3] and (n[4] == "subway" or n[5] != "station"):
        x, z = proj(n[1], n[2])
        stations.setdefault(n[3], (x, z))
for n in F["node"]:
    if n[0] == "station" and n[3] and n[3] not in stations:
        x, z = proj(n[1], n[2]); stations[n[3]] = (x, z)

# ───────── места для точек (вход с улицы) ─────────
carRoads = [r for r in roads if 3 <= r["cl"] <= 9 and not r.get("aisle") and len(r["P"]) > 1]
rlines = [LineString(r["P"]) for r in carRoads]
rtree = STRtree(rlines)
KCODE = lambda k: 1 if k in ("house", "detached", "villa", "semidetached_house", "bungalow") else 2 if k in ("apartments", "residential", "dormitory") else 3 if k in ("commercial", "retail", "office", "hotel", "yes", "public") else 0
spots = []
for bi, b in enumerate(out_b):
    if b["flags"] & 2: continue
    q = b["q"]
    if not (60 <= q.area <= 6000) or b["kind"] in ("garage", "garages", "shed", "kiosk", "service", "roof", "construction", "industrial", "warehouse", "carport", "hut", "toilets"): continue
    if b["flags"] & 4: continue
    near = rtree.query(q.buffer(30))
    best = None
    for ri in near:
        ln = rlines[ri]; r = carRoads[ri]
        d = ln.distance(q)
        if d < r["w"] / 2 + 0.6 or d > r["w"] / 2 + 24: continue
        if best is None or d < best[0]: best = (d, ri)
    if not best: continue
    ln = rlines[best[1]]
    from shapely.ops import nearest_points
    fp, rp = nearest_points(q.exterior, ln)
    nx, nz = rp.x - fp.x, rp.y - fp.y
    L = math.hypot(nx, nz)
    if L < 0.5: continue
    nx, nz = nx / L, nz / L
    sx, sz = fp.x + nx * 2.2, fp.y + nz * 2.2
    if q.contains(Point(sx, sz)): continue
    spots.append((sx, sz, fp.x, fp.y, nx, nz, district(sx, sz), KCODE(b["kind"]), b["lv"], q.area, 1 if b["house"] else 0, b["street"], b["house"], b["h"]))
print("spots raw", len(spots), flush=True)
rs = random.Random(7)
byd = collections.defaultdict(list)
for sp in spots: byd[sp[6]].append(sp)
kept = []
for d, L in byd.items():
    rs.shuffle(L)
    acc = []
    grid = {}
    for sp in L:
        gx, gz = int(sp[0] // 18), int(sp[1] // 18)
        ok = True
        for a in (-1, 0, 1):
            for c in (-1, 0, 1):
                for o in grid.get((gx + a, gz + c), []):
                    if math.hypot(o[0] - sp[0], o[1] - sp[1]) < 18: ok = False
        if not ok: continue
        grid.setdefault((gx, gz), []).append(sp); acc.append(sp)
        if len(acc) >= 350: break
    kept += acc
print("spots kept", len(kept), flush=True)

# ───────── запись ─────────
class Buf:
    def __init__(s): s.b = bytearray()
    def u8(s, v): s.b += struct.pack("<B", max(0, min(255, int(round(v)))))
    def u16(s, v): s.b += struct.pack("<H", max(0, min(65535, int(round(v)))))
    def i16(s, v): s.b += struct.pack("<h", max(-32768, min(32767, int(round(v)))))
    def u32(s, v): s.b += struct.pack("<I", int(v))
    def i32(s, v): s.b += struct.pack("<i", int(round(v)))
    def f32(s, v): s.b += struct.pack("<f", float(v))
    def pad4(s):
        while len(s.b) % 4: s.b.append(0)
def wpts(B, pts, cx, cz):
    B.u16(len(pts))
    for x, z in pts: B.i16((x - cx) * 10); B.i16((z - cz) * 10)
def wring(B, ring, cx, cz):
    pts = list(ring.coords)[:-1]
    wpts(B, pts, cx, cz)
def wcol(B, h): r, g, b = rgb(h); B.u8(r); B.u8(g); B.u8(b)

def tile_bytes(k, T):
    cx, cz = tcenter(k)
    B = Buf()
    B.u16(len(T["b"]))
    for b in T["b"]:
        q = b["q"]
        rings = ([q.exterior] + list(q.interiors))[:255]
        B.u8(len(rings))
        for rg in rings: wring(B, rg, cx, cz)
        B.u16(b["h"] * 10); B.u16(b["mh"] * 10); B.u8(b["st"]); B.u8(b["flags"]); B.u8(b["rs"]); B.u16(b["rh"] * 10)
        wcol(B, b["wall"]); wcol(B, b["roof"]); B.u8(b["fh"] * 10); B.u8(b["lv"])
        B.u32(b["street"]); B.u32(b["house"]); B.u32(b["name"])
    B.u16(len(T["r"]))
    for r in T["r"]:
        B.u8(r["cl"]); B.u8(r["w"] * 4); B.u8(r["flags"]); B.u8(r["lanes"]); B.u32(r["name"]); wpts(B, r["P"], cx, cz)
    B.u16(len(T["a"]))
    for a in T["a"]:
        q = a["q"]; rings = ([q.exterior] + sorted(q.interiors, key=lambda r: -Polygon(r).area))[:255]  # счётчик колец 1 байт
        B.u8(a["k"]); B.u8(len(rings))
        for rg in rings: wring(B, rg, cx, cz)
    B.u16(len(T["rail"]))
    for r in T["rail"]: B.u8(r["k"]); wpts(B, r["P"], cx, cz)
    B.u16(len(T["bar"]))
    for r in T["bar"]: B.u8(r["k"]); B.u8(r["h"] * 10); wpts(B, r["P"], cx, cz)
    B.u16(len(T["tree"]))
    for x, z, sp in T["tree"]: B.i16((x - cx) * 10); B.i16((z - cz) * 10); B.u8(sp)
    B.u16(len(T["lamp"]))
    for x, z in T["lamp"]: B.i16((x - cx) * 10); B.i16((z - cz) * 10)
    B.u16(len(T["sig"]))
    for x, z in T["sig"]: B.i16((x - cx) * 10); B.i16((z - cz) * 10)
    return bytes(B.b)

sups = collections.defaultdict(list)
for k, T in tiles.items():
    sups[(math.floor(k[0] / SUP), math.floor(k[1] / SUP))].append(k)
supIndex = []
total = 0
for sk, ks in sups.items():
    B = Buf()
    B.u32(len(ks))
    blobs = [tile_bytes(k, tiles[k]) for k in ks]
    for k, bl in zip(ks, blobs): B.i32(k[0]); B.i32(k[1]); B.u32(len(bl))
    for bl in blobs: B.b += bl
    put(f"s_{sk[0]}_{sk[1]}", bytes(B.b))
    total += len(B.b)
    supIndex.append([sk[0], sk[1], len(B.b)])
print("tiles", len(tiles), "supertiles", len(sups), "bytes", total, flush=True)

# индекс: граф, адреса, станции, строки
G = Buf()
G.u32(len(nodes))
for x, z in nodes: G.i32(x * 10); G.i32(z * 10)
G.u32(len(edges))
for a, b, cl, fl, w, name, pts in edges:
    G.u32(a); G.u32(b); G.u8(cl); G.u8(fl); G.u8(w * 4); G.u8(0); G.u32(name)
    inner = pts[1:-1]
    G.u16(len(inner))
    px, pz = nodes[a]
    for x, z in inner: G.i16((x - px) * 10); G.i16((z - pz) * 10); px, pz = x, z
    G.pad4()
addr = [b for b in out_b if b["house"] and b["street"]]
A = Buf()
A.u32(len(addr))
for b in addr: A.u32(b["street"]); A.u32(b["house"]); A.i32(b["c"][0] * 10); A.i32(b["c"][1] * 10)
# общий план для большой карты: вода и крупная зелень, упрощённые до 6 м
from shapely.ops import unary_union
def outline(kinds, min_area, tol):
    ps = [q for k, q, t in areas if k in kinds and q.area >= min_area]
    if not ps: return []
    u = unary_union([q.buffer(0) for q in ps]).simplify(tol)
    out = []
    for q in polys_of(u):
        if q.area < min_area: continue
        out.append([[[round(x), round(z)] for x, z in list(q.exterior.coords)[:-1]]] + [[[round(x), round(z)] for x, z in list(h.coords)[:-1]] for h in q.interiors if Polygon(h).area > min_area])
    return out
plan = {"water": outline((1,), 1500, 6), "green": outline((2, 4, 10), 8000, 8)}
print("plan", len(plan["water"]), len(plan["green"]), flush=True)
idx = {"tile": TILE, "plan": plan, "sup": SUP, "origin": [LAT0, LON0], "kx": KX, "kz": KZ, "sups": supIndex,
  "stations": [[n, round(x, 1), round(z, 1)] for n, (x, z) in stations.items()],
  "districts": [[n, round(x, 1), round(z, 1), w] for n, x, z, w in DP], "strings": strings,
  "spots": [[round(a, 1), round(b, 1), round(c, 1), round(d, 1), round(e, 3), round(f, 3), g, h, i, round(j), k, l, m, round(n, 1)] for a, b, c, d, e, f, g, h, i, j, k, l, m, n in kept],
  "tall": [[round(b["c"][0], 1), round(b["c"][1], 1), round(b["h"], 1), [[round(x, 1), round(z, 1)] for x, z in list(b["q"].exterior.coords)[:-1]], b["wall"]] for b in out_b if b["h"] >= 55 and not (b["flags"] & 1)]}
put("index", json.dumps(idx, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
put("graph", bytes(G.b))
put("addr", bytes(A.b))
print("graph bytes", len(G.b), "addr bytes", len(A.b), "strings", len(strings), "stations", len(stations), flush=True)
