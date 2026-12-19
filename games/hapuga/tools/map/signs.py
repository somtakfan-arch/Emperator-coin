# Вывески и адресные таблички для фасадов.
# Берёт из .osm.pbf магазины, кафе, банки и прочие места с названиями, вешает каждое на ближнюю стену дома,
# а на углы домов с адресом вешает синие таблички «улица, номер».
# python3 signs.py moscow.osm.pbf center.pkl ../../map
# Выход: map/g_I_J.txt — куски 1,6×1,6 км (gzip в base64), строки:
#   S|x|z|угол|ширина|вид|название   — вывеска
#   A|x|z|угол|улица|номер          — табличка
import osmium, pickle, sys, math, gzip, base64, os, collections
from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

src, pkl, out = sys.argv[1], sys.argv[2], sys.argv[3]
LAT0, LON0 = 55.7520, 37.6175
KZ = 111195.0
KX = KZ * math.cos(math.radians(LAT0))
def proj(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KZ)

d = pickle.load(open(pkl, "rb"))
# дома: только внешние контуры, без частей и подземных
polys, info = [], []
lat_min = lon_min = 999; lat_max = lon_max = -999
for t, rings, oid in d["b"]:
    if "building:part" in t and "building" not in t: continue
    if t.get("location") == "underground" or t.get("layer", "0").startswith("-"): continue
    for outer, holes in rings if isinstance(rings[0], tuple) and isinstance(rings[0][0], list) else [(r, []) for r in rings]:
        if len(outer) < 3: continue
        for la, lo in outer:
            lat_min = min(lat_min, la); lat_max = max(lat_max, la); lon_min = min(lon_min, lo); lon_max = max(lon_max, lo)
        pts = [proj(la, lo) for la, lo in outer]
        try:
            p = Polygon(pts)
            if not p.is_valid: p = p.buffer(0)
            if p.is_empty or p.area < 25 or p.geom_type != "Polygon": continue
        except Exception:
            continue
        polys.append(p); info.append(t)
print("домов", len(polys), flush=True)
tree = STRtree(polys)

# ───────── места с названиями ─────────
AMEN = {"cafe", "restaurant", "fast_food", "bar", "pub", "bank", "pharmacy", "cinema", "theatre", "nightclub",
        "ice_cream", "bureau_de_change", "clinic", "dentist", "post_office", "fuel", "car_wash", "library", "veterinary"}
def kind(t):
    a = t.get("amenity", "")
    if a in AMEN: return a
    if "shop" in t: return "shop:" + t["shop"]
    if t.get("tourism") in ("hotel", "hostel", "museum"): return t["tourism"]
    if t.get("leisure") == "fitness_centre": return "fitness"
    return ""
pois = []
class H(osmium.SimpleHandler):
    def node(self, n):
        t = n.tags
        if "name" not in t or not n.location.valid(): return
        la, lo = n.location.lat, n.location.lon
        if not (lat_min <= la <= lat_max and lon_min <= lo <= lon_max): return
        k = kind(t)
        if not k: return
        name = t.get("brand") if t.get("brand") and len(t.get("brand")) <= len(t["name"]) + 4 else t["name"]
        pois.append((proj(la, lo), k, name.strip()))
H().apply_file(src)
# дома, у которых магазин записан прямо на здании
for p, t in zip(polys, info):
    if "name" in t and kind(t):
        pois.append(((p.centroid.x, p.centroid.y), kind(t), t["name"].strip()))
print("мест", len(pois), flush=True)

def edges(p):
    c = list(p.exterior.coords)
    ccw = p.exterior.is_ccw
    for i in range(len(c) - 1):
        (ax, az), (bx, bz) = c[i], c[i + 1]
        L = math.hypot(bx - ax, bz - az)
        if L < 2.5: continue
        ux, uz = (bx - ax) / L, (bz - az) / L
        # наружная нормаль: для обхода против часовой (в координатах x восток, z юг) — вправо
        s = 1 if ccw else -1
        nx, nz = uz * s, -ux * s
        yield ax, az, ux, uz, L, nx, nz

used = collections.defaultdict(list)  # (id дома, ребро) → занятые отрезки вдоль стены
lines = []
def place(pi, x, z, want, k, name):
    p = polys[pi]
    best = None
    for ei, (ax, az, ux, uz, L, nx, nz) in enumerate(edges(p)):
        s = max(0.0, min(L, (x - ax) * ux + (z - az) * uz))
        qx, qz = ax + ux * s, az + uz * s
        dd = math.hypot(x - qx, z - qz)
        if best is None or dd < best[0]: best = (dd, ei, ax, az, ux, uz, L, nx, nz, s)
    if not best: return False
    _, ei, ax, az, ux, uz, L, nx, nz, s = best
    w = min(want, L * 0.85)
    if w < 1.6: return False
    s = max(w / 2 + 0.2, min(L - w / 2 - 0.2, s))
    for a, b in used[(pi, ei)]:
        if s + w / 2 + 0.6 > a and s - w / 2 - 0.6 < b: return False
    used[(pi, ei)].append((s - w / 2, s + w / 2))
    cx, cz = ax + ux * s + nx * 0.12, az + uz * s + nz * 0.12
    ang = math.atan2(nx, nz)
    lines.append(f"S|{cx:.1f}|{cz:.1f}|{ang:.3f}|{w:.1f}|{k}|{name.replace('|', ' ')}")
    return True

seen = set()
ok = 0
for (x, z), k, name in pois:
    key = (round(x / 3), round(z / 3), name)
    if key in seen or len(name) > 40: continue
    seen.add(key)
    pt = Point(x, z)
    near = tree.query(pt.buffer(25))
    if len(near) == 0: continue
    pi = min(near, key=lambda i: polys[i].distance(pt))
    if polys[pi].distance(pt) > 25: continue
    want = 1.4 + len(name) * 0.42
    if place(pi, x, z, min(want, 10), k, name): ok += 1
print("вывесок", ok, flush=True)

# ───────── адресные таблички ─────────
SHORT = [("улица", "ул."), ("проспект", "просп."), ("переулок", "пер."), ("бульвар", "б-р"), ("набережная", "наб."),
         ("площадь", "пл."), ("шоссе", "ш."), ("проезд", "пр."), ("Большой", "Б."), ("Малый", "М."), ("Большая", "Б."), ("Малая", "М."),
         ("Нижний", "Ниж."), ("Верхний", "Верх."), ("Средний", "Ср."), ("тупик", "туп.")]
def short(s):
    for a, b in SHORT: s = s.replace(a, b)
    return s.strip()
na = 0
for pi, (p, t) in enumerate(zip(polys, info)):
    st, hn = t.get("addr:street"), t.get("addr:housenumber")
    if not st or not hn or len(hn) > 12: continue
    E = sorted(edges(p), key=lambda e: -e[4])
    if not E: continue
    # на длинной стене, ближе к углу, как вешают в Москве
    for ax, az, ux, uz, L, nx, nz in E[:2]:
        if L < 5: continue
        s = min(1.6, L * 0.2)
        cx, cz = ax + ux * s + nx * 0.1, az + uz * s + nz * 0.1
        lines.append(f"A|{cx:.1f}|{cz:.1f}|{math.atan2(nx, nz):.3f}|{short(st)}|{hn.replace('|', ' ')}")
        na += 1
print("табличек", na, flush=True)

# раскладываем по кускам 1,6×1,6 км, как и сама карта: g_I_J.txt
os.makedirs(out, exist_ok=True)
groups = collections.defaultdict(list)
for l in lines:
    x, z = float(l.split("|")[1]), float(l.split("|")[2])
    groups[(math.floor(x / 1600), math.floor(z / 1600))].append(l)
total = 0
for (i, j), ls in groups.items():
    data = base64.b64encode(gzip.compress("\n".join(ls).encode("utf-8"), 9)).decode("ascii")
    open(os.path.join(out, f"g_{i}_{j}.txt"), "w").write(data)
    total += len(data)
print("готово:", len(groups), "кусков,", total // 1024, "КБ", flush=True)
