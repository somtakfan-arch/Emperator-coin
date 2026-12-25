# Новогодние улицы: где висят гирлянды, где в огнях деревья и фонари. Стены по обе стороны ищем по домам из OpenStreetMap.
# python3 -I festive.py central.pkl out.json
import json, math, pickle, sys
from collections import Counter
from shapely.geometry import LineString, Polygon, Point
from shapely.strtree import STRtree

src, out = sys.argv[1:3]
K = 111195.0; C = math.cos(math.radians(55.752))
XZ = lambda la, lo: ((lo - 37.6175) * K * C, -(la - 55.7520) * K)
CANOPY = {"Никольская улица"}
CROSS = {"улица Кузнецкий Мост", "Столешников переулок", "Камергерский переулок", "улица Большая Дмитровка", "улица Рождественка", "улица Арбат", "Ветошный переулок", "Климентовский переулок", "улица Маросейка", "улица Покровка", "Мясницкая улица",
         "Пятницкая улица", "улица Ильинка", "Большая Никитская улица", "улица Петровка", "Неглинная улица", "Лаврушинский переулок", "улица Варварка", "Третьяковский проезд", "Богоявленский переулок", "улица Малая Бронная", "Малая Бронная улица", "Большой Патриарший переулок", "Спиридоновка", "улица Спиридоновка", "Козихинский переулок", "Большой Козихинский переулок", "улица Солянка"}
LAMP = {"Тверская улица", "1-я Тверская-Ямская улица", "улица Новый Арбат", "Театральный проезд", "улица Охотный Ряд", "Моховая улица", "Кутузовский проспект", "Большая Пироговская улица", "Малая Пироговская улица", "Комсомольский проспект", "улица Пречистенка", "улица Остоженка", "улица Воздвиженка", "Большая Садовая улица", "Кремлёвская набережная", "улица Большая Якиманка", "улица Льва Толстого", "Усачёва улица", "улица Усачёва"}
TREE = {b + " бульвар" for b in ("Тверской", "Страстной", "Петровский", "Рождественский", "Сретенский", "Чистопрудный", "Покровский", "Гоголевский", "Никитский", "Цветной", "Яузский")}

# ёлки на площадях: x, z, высота. Место проверено по карте: не на дорожке, не в дереве, не у стены
FIR = [[-748.3, -1505.8, 14], [-140.1, -367.4, 15], [-478.1, -1086.6, 12], [-849.1, -1423.3, 11], [421.6, -796.5, 12], [1343.2, -1399.7, 11], [-1566.7, -1256.5, 10], [-1654, 279.7, 9], [116.6, -785.7, 13], [-6933.7, 2274.5, 20], [656.9, 48.9, 12],
       [-1338.8, -1962, 11], [72.7, 711.6, 12], [-864.2, 2313.9, 17], [2375.5, -2643.2, 12], [269.7, -1753.3, 10], [-307.4, 2535.2, 12], [-4936.8, 483, 15], [-2436.7, 1900.3, 10], [-2767, 2228.8, 11]]

d = pickle.load(open(src, "rb")); seen = Counter(); lines = []
for t, pts, *_ in d["r"]:
    n = t.get("name")
    if n in CANOPY | CROSS | LAMP | TREE and t.get("highway") not in ("footway", "path", "steps", "cycleway", "construction", "proposed") and t.get("tunnel") in (None, "", "no"):
        L = LineString([XZ(*p) for p in pts]); lines.append((n, L, t)); seen[n] += L.length
for n in sorted(CANOPY | CROSS | LAMP | TREE): print(f"{n}: {seen[n]:.0f} м")
near = STRtree([L for _, L, _ in lines]); B, H = [], []
for t, rings, *_ in d["b"]:
    if t.get("building") in (None, "no", "roof") or not rings: continue
    a = rings[0][0]; x, z = XZ(*a[0])
    if not len(near.query(Point(x, z).buffer(90))): continue
    try: P = Polygon([XZ(*p) for p in a]).buffer(0)
    except Exception: continue
    if P.is_empty: continue
    h = t.get("height"); lv = t.get("building:levels")
    try: h = float(str(h).split()[0]) if h else float(str(lv).split(";")[0]) * 3.6 + 1 if lv else 12
    except ValueError: h = 12
    B.append(P); H.append(h)
T = STRtree(B); print("домов рядом", len(B))
def wall(x, z, dx, dz, m=17.0):
    r = LineString([(x, z), (x + dx * m, z + dz * m)]); best = None
    for i in T.query(r):
        q = r.intersection(B[i].exterior if B[i].geom_type == "Polygon" else B[i].boundary)
        if q.is_empty: continue
        k = r.project(q) if q.geom_type == "Point" else min(r.project(g if g.geom_type == "Point" else Point(g.coords[0])) for g in q.geoms)
        if best is None or k < best[0]: best = (k, H[i])
    return best
res = {"cross": [], "canopy": [], "lamp": [], "tree": [], "fir": FIR}; lens = Counter(); R = lambda v: round(v, 1); used = []
for n, L, t in sorted(lines, key=lambda q: -q[1].length):
    if n in LAMP or n in TREE: res["lamp" if n in LAMP else "tree"].append([R(v) for p in L.simplify(0.6).coords for v in p]); continue
    kind = "canopy" if n in CANOPY else "cross"; step = 2.4 if kind == "canopy" else 15.0; s = step * 0.5
    while s < L.length:
        p, q = L.interpolate(max(0, s - 1)), L.interpolate(min(L.length, s + 1)); dx, dz = q.x - p.x, q.y - p.y; l = math.hypot(dx, dz) or 1; dx, dz = dx / l, dz / l; c = L.interpolate(s); s += step
        if any(Point(c.x, c.y).within(b) for b in (B[i] for i in T.query(c))): continue
        a, b = wall(c.x, c.y, -dz, dx), wall(c.x, c.y, dz, -dx)
        if not a or not b or a[0] + b[0] > 27 or a[0] + b[0] < 4: continue
        y = min(8.6 if kind == "canopy" else 9.0, a[1] - 0.8, b[1] - 0.8)
        if y < 5.2: continue
        x0, z0, x1, z1 = c.x - dz * a[0], c.y + dx * a[0], c.x + dz * b[0], c.y - dx * b[0]; m = ((x0 + x1) / 2, (z0 + z1) / 2)
        if any(math.hypot(m[0] - u[0], m[1] - u[1]) < step * 0.6 for u in used): continue # две полосы одной улицы
        used.append(m); res[kind].append([R(x0), R(z0), R(x1), R(z1), R(y)] + ([sum(map(ord, n)) % 3] if kind == "cross" else [])); lens[n] += 1
json.dump(res, open(out, "w"), separators=(",", ":"), ensure_ascii=False)
print("гирлянд", dict(lens)); print({k: len(v) for k, v in res.items()})
