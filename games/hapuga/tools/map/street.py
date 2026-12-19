# Малая Пироговская улица вручную, как в жизни.
# Из .osm.pbf берёт всё вдоль улицы и пишет pirdata.js: какие дома как выглядят (по серии, году, цвету),
# где стоят машины у тротуаров, бордюры, подъезды с козырьками, шлагбаумы во дворы, скамейки, урны, знаки.
# python3 street.py moscow.osm.pbf ../../pirdata.js [кэш.json]
import math, sys, json, os, random

LAT0, LON0 = 55.7520, 37.6175
KZ = 111195.0
KX = KZ * math.cos(math.radians(LAT0))
proj = lambda la, lo: ((lo - LON0) * KX, -(la - LAT0) * KZ)
X0, X1, Z0, Z1 = -3650, -2450, 2000, 2980
STREET = "Малая Пироговская улица"

src, dst = sys.argv[1], sys.argv[2]
cache = sys.argv[3] if len(sys.argv) > 3 else None

# ───────── всё в коридоре улицы ─────────
if cache and os.path.exists(cache):
    D = json.load(open(cache))
else:
    import osmium
    inb = lambda x, z: X0 <= x <= X1 and Z0 <= z <= Z1
    D = {"b": [], "n": [], "w": []}
    class H(osmium.SimpleHandler):
        def node(self, n):
            if not n.location.valid() or not len(n.tags): return
            x, z = proj(n.location.lat, n.location.lon)
            if inb(x, z): D["n"].append({"id": n.id, "x": round(x, 2), "z": round(z, 2), "t": dict(n.tags)})
        def area(self, a):
            t = dict(a.tags)
            if "building" not in t and "building:part" not in t: return
            try: rings = [[proj(n.lat, n.lon) for n in outer] for outer in a.outer_rings()]
            except Exception: return
            if not rings or not any(inb(x, z) for x, z in rings[0]): return
            oid = ("w" if a.from_way() else "r") + str(a.orig_id())
            D["b"].append({"id": oid, "t": t, "rings": [[[round(x, 2), round(z, 2)] for x, z in r] for r in rings]})
        def way(self, w):
            t = dict(w.tags)
            if "highway" not in t: return
            try: pts = [proj(n.lat, n.lon) for n in w.nodes]
            except Exception: return
            if any(inb(x, z) for x, z in pts): D["w"].append({"id": w.id, "t": t, "p": [[round(x, 2), round(z, 2)] for x, z in pts]})
    H().apply_file(src, locations=True)
    if cache: json.dump(D, open(cache, "w"), ensure_ascii=False)

# ───────── ось улицы: куски цепочкой, у каждого ширина проезжей части ─────────
ways = [w for w in D["w"] if w["t"].get("name") == STREET and w["t"].get("highway")]
def width_of(t):
    if t.get("oneway") == "yes": return 8.0 if t["highway"] == "tertiary" else 8.5
    return 11.0
# начало — там, где улица переходит в Россолимо: конец, который не стыкуется с другим куском
ends = {}
for w in ways:
    for p in (tuple(w["p"][0]), tuple(w["p"][-1])): ends[p] = ends.get(p, 0) + 1
start = [p for p, c in ends.items() if c == 1]
start.sort(key=lambda p: (p[0], -p[1]), reverse=True)   # северо-восточный конец
chain, cur, left = [], start[0], ways[:]
while left:
    for w in left:
        P = [tuple(p) for p in w["p"]]
        if P[0] == cur: seg, fwd = P, True
        elif P[-1] == cur: seg, fwd = P[::-1], False
        else: continue
        chain.append({"p": seg, "w": width_of(w["t"]), "oneway": w["t"].get("oneway") == "yes", "fwd": fwd})
        cur = seg[-1]; left.remove(w); break
    else: break
# точки оси с длиной от начала
AX = []   # (x, z, s, w, ow) ow: 0 — двустороннее, 1 — по ходу s, -1 — против
s = 0.0
for c in chain:
    ow = 0 if not c["oneway"] else (1 if c["fwd"] else -1)
    for k in range(len(c["p"]) - 1):
        ax, az = c["p"][k]; bx, bz = c["p"][k + 1]
        L = math.hypot(bx - ax, bz - az)
        AX.append((ax, az, s, L, bx, bz, c["w"], ow))
        s += L
SLEN = s
print("ось", len(AX), "отрезков,", round(SLEN), "м")

def at(s):
    for ax, az, s0, L, bx, bz, w, ow in AX:
        if s <= s0 + L or (ax, az, s0, L, bx, bz, w, ow) == AX[-1]:
            t = max(0.0, min(1.0, (s - s0) / L)) if L > 0 else 0
            dx, dz = (bx - ax) / L, (bz - az) / L
            return ax + (bx - ax) * t, az + (bz - az) * t, dx, dz, w, ow
def near(x, z):
    best = (1e9, 0, 0)
    for ax, az, s0, L, bx, bz, w, ow in AX:
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (L * L)))
        d = math.hypot(x - ax - dx * t, z - az - dz * t)
        side = 1 if dx * (z - az) - dz * (x - ax) > 0 else -1
        if d < best[0]: best = (d, s0 + t * L, side)
    return best
# справа по ходу s: (-dz, dx); side = +1

# ───────── примыкания дорог, переходы, светофоры ─────────
DRIVE = {"primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "tertiary_link"}
junc = []   # (s, side or 0, полуширина)
for w in D["w"]:
    t = w["t"]
    if t.get("name") == STREET or t.get("highway") not in DRIVE: continue
    P = w["p"]
    hit = [near(x, z) for x, z in P]
    if min(h[0] for h in hit) > 2.5: continue
    sj = min(hit)[1]
    sides = {h[2] for h in hit if h[0] > 6}
    hw = 2.2 if t["highway"] == "service" else 4.5
    junc.append((sj, 0 if len(sides) != 1 else sides.pop(), hw, t.get("highway"), t.get("name", "")))
cross, sigs = [], []
for n in D["n"]:
    t = n["t"]
    if t.get("highway") in ("crossing", "traffic_signals"):
        d, sn, side = near(n["x"], n["z"])
        if d < 1.5: (cross if t["highway"] == "crossing" else sigs).append(sn)
junc.sort()
print("примыканий", len(junc), "переходов", len(cross), "светофоров", len(sigs))

def blocked(s, side, extra=0.0):
    for sj, js, hw, hwy, name in junc:
        if js and js != side: continue
        if abs(s - sj) < hw + 3.5 + extra: return True
    for sc in cross:
        if abs(s - sc) < 3.2 + extra: return True
    for sg in sigs:
        if abs(s - sg) < 8 + extra: return True
    return s < 14 or s > SLEN - 12

# ───────── бордюры по краям проезжей части ─────────
CURB = []
for side in (1, -1):
    run = []
    sv = 0.0
    while sv <= SLEN:
        x, z, dx, dz, w, ow = at(sv)
        hw = w / 2
        if blocked(sv, side, -2.5) or sv < 6 or sv > SLEN - 4:
            if len(run) > 1: CURB.append(run)
            run = []
        else:
            run.append((round(x - dz * hw * side, 2), round(z + dx * hw * side, 2)))
        sv += 2.0
    if len(run) > 1: CURB.append(run)
print("бордюров", len(CURB))

# ───────── машины у тротуаров ─────────
rnd = random.Random(1991)
MODELS = [(0, 4.6, 0.40), (1, 4.1, 0.25), (2, 4.7, 0.35)]   # седан, хэтчбек, кроссовер: длина, доля
COLORS = [(0, 22), (1, 18), (2, 14), (3, 14), (4, 7), (5, 3), (6, 5), (7, 3), (8, 4), (9, 3), (10, 2), (11, 1), (12, 4)]
def pick(lst):
    r = rnd.random() * sum(x[-1] for x in lst)
    for x in lst:
        r -= x[-1]
        if r <= 0: return x
    return lst[-1]
CARS = []
for side in (1, -1):
    sv = 10.0
    while sv < SLEN:
        m, L, _ = pick(MODELS)
        mid = sv + L / 2
        if blocked(sv, side) or blocked(sv + L, side):
            sv += 1.0; continue
        x, z, dx, dz, w, ow = at(mid)
        hw = w / 2
        if rnd.random() > 0.1:
            off = hw - 1.05
            cx, cz = x - dz * off * side, z + dx * off * side
            # куда смотрит: по ходу движения своей полосы
            dirs = ow if ow else side
            hx, hz = dx * dirs, dz * dirs
            a = math.atan2(-hx, -hz) + rnd.uniform(-0.03, 0.03)
            CARS.append((round(cx, 2), round(cz, 2), round(a, 3), m, pick(COLORS)[0]))
        sv += L + rnd.uniform(0.6, 1.7)
print("машин", len(CARS))

# ───────── подъезды, шлагбаумы, скамейки, урны, столбики ─────────
ENT, GATE, BENCH, BIN, BOLL = [], [], [], [], []
def nearest_way_dir(x, z, pred):
    best = (1e9, 1, 0, x, z)
    for w in D["w"]:
        if not pred(w["t"]): continue
        P = w["p"]
        for k in range(len(P) - 1):
            ax, az = P[k]; bx, bz = P[k + 1]
            dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1
            t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / L2))
            d = math.hypot(x - ax - dx * t, z - az - dz * t)
            if d < best[0]: L = math.sqrt(L2); best = (d, dx / L, dz / L, ax + dx * t, az + dz * t)
    return best
for n in D["n"]:
    t, x, z = n["t"], n["x"], n["z"]
    d, sn, side = near(x, z)
    if d > 75: continue
    e = t.get("entrance")
    if e in ("staircase", "main", "yes", "service", "home") and t.get("access") != "no":
        ENT.append((round(x, 2), round(z, 2), 1 if e == "main" else 2 if e == "service" else 0))
    elif t.get("barrier") == "lift_gate":
        wd, dx, dz, px, pz = nearest_way_dir(x, z, lambda t: t.get("highway") in DRIVE)
        GATE.append((round(x, 2), round(z, 2), round(math.atan2(dz, dx), 3)))
    elif t.get("amenity") == "bench" and d < 55:
        wd, dx, dz, px, pz = nearest_way_dir(x, z, lambda t: t.get("highway") in ("footway", "path", "pedestrian", "residential", "service"))
        # лицом к дорожке
        a = math.atan2(px - x, pz - z) if wd > 0.4 else math.atan2(-dz, dx)
        BENCH.append((round(x, 2), round(z, 2), round(a, 3)))
    elif t.get("amenity") in ("waste_basket", "waste_disposal") and d < 55:
        BIN.append((round(x, 2), round(z, 2), 1 if t["amenity"] == "waste_disposal" else 0))
    elif t.get("barrier") in ("bollard", "block") and d < 55:
        BOLL.append((round(x, 2), round(z, 2)))
print("подъездов", len(ENT), "шлагбаумов", len(GATE), "скамеек", len(BENCH), "урн", len(BIN), "столбиков", len(BOLL))

# ───────── дорожные знаки ─────────
# 0 одностороннее, 1 въезд запрещён, 2 платная парковка, 3 пешеходный переход
SIGN = []
def sign_at(s, side, kind, face):
    x, z, dx, dz, w, ow = at(s)
    off = w / 2 + 0.6
    px, pz = x - dz * off * side, z + dx * off * side
    # лицом к тем, кто едет в сторону face (по s: +1 / -1): нормаль знака смотрит навстречу
    SIGN.append((round(px, 2), round(pz, 2), round(math.atan2(-dx * face, -dz * face), 3), kind))
one = [c for c in chain if c["oneway"]]
s_one = next(s0 for ax, az, s0, L, bx, bz, w, ow in AX if ow != 0)
sign_at(s_one + 14, 1, 0, 1)
sign_at(s_one + 14, -1, 0, 1)
for sj, js, hw, hwy, name in junc:
    if hwy != "service" and sj > s_one + 30 and sj < SLEN - 30:
        sign_at(sj + hw + 6, 1, 0, 1)
sign_at(SLEN - 26, -1, 1, -1)
sign_at(SLEN - 26, 1, 1, -1)
sp = 40.0
while sp < SLEN - 40:
    for side in (1, -1):
        if not blocked(sp, side):
            x, z, dx, dz, w, ow = at(sp)
            sign_at(sp, side, 2, ow if ow else side)
    sp += 170.0
for sc in cross:
    if sc < 8 or sc > SLEN - 8: continue
    x, z, dx, dz, w, ow = at(sc)
    if ow:
        sign_at(sc - 1.5 * ow, 1, 3, ow); sign_at(sc - 1.5 * ow, -1, 3, ow)
    else:
        sign_at(sc - 1.5, 1, 3, 1); sign_at(sc + 1.5, -1, 3, -1)
print("знаков", len(SIGN))

# ───────── ротонда МПГУ: окружность по скруглённому углу главного корпуса ─────────
mpgu = next(b for b in D["b"] if b["id"] == "w45404861")
R = mpgu["rings"][0]
# скругление — вершины, где соседние рёбра короче 5 м и поворачивают на малый угол
arc = [p for p in R[16:23]]
mx = sum(p[0] for p in arc) / len(arc); mz = sum(p[1] for p in arc) / len(arc)
# центр: подбираем точку, от которой все вершины дуги на одном расстоянии
best = None
for k in range(-60, 61):
    for q in range(-60, 61):
        cx, cz = mx + k * 0.25, mz + q * 0.25
        ds = [math.hypot(p[0] - cx, p[1] - cz) for p in arc]
        av = sum(ds) / len(ds)
        err = sum((v - av) ** 2 for v in ds)
        if best is None or err < best[0]: best = (err, cx, cz, av)
_, rcx, rcz, rr = best
angs = [math.atan2(p[1] - rcz, p[0] - rcx) for p in arc]
ROT = {"cx": round(rcx, 2), "cz": round(rcz, 2), "r": round(rr, 2), "a0": round(min(angs), 3), "a1": round(max(angs), 3)}
print("ротонда", ROT)

# ───────── как выглядят дома ─────────
# st: 10 неоклассика с колоннадой, 11 красный кирпич с белым декором, 12 модерн из светлого глазурованного кирпича,
# 13 кирпичная хрущёвка или СМ-3 с балконами, 14 кирпичная башня с лоджиями, 15 заколоченный дом на реставрации,
# 16 новый дом в камне с большими окнами, 17 новый дом в клинкере, 19 крупноблочная пятиэтажка; 2, 5 — как в остальной Москве
LOOK = {
    "w45404861": dict(st=10, wall="#ddd6c4", roof="#6e7377", fh=5.0, lv=3, h=16.8, gfl=0),            # МПГУ, главный корпус, 1910–1913, Соловьёв
    "w51546923": dict(st=12, wall="#ecdca6", roof="#7c7f83", fh=4.3, lv=5, h=22.6, rs=0, gfl=0),     # МПГУ, корпус «А», модерн: светло-жёлтый кирпич, бордовые пояса
    "w51546908": dict(st=5, wall="#e2c15e", roof="#963a2c", fh=4.0, lv=5, rs=2, rh=4.0, gfl=0),       # корпус «Б»: жёлтая штукатурка, красная кровля
    "w45846587": dict(st=11, wall="#9c4a33", roof="#5e6266", fh=4.2, lv=4, gfl=0),                     # корпус 1 с3, красный кирпич
    "w51546921": dict(st=5, wall="#e4d6b4", roof="#6e7377", gfl=0),
    "w51546907": dict(st=5, wall="#e4d6b4", roof="#6e7377", gfl=0),
    "w51546922": dict(st=5, wall="#e4d6b4", roof="#6e7377", gfl=0),
    "w29001403": dict(st=14, wall="#e9e7e1", roof="#5f6266", fh=2.8, lv=14, h=40.4, gfl=0),           # 27 к1, И-209А, 1974
    "w29001404": dict(st=19, wall="#cfc4ad", roof="#5f6266", fh=2.8, lv=5, h=14.6, gfl=0),            # 25, 1-410-10, крупные блоки, 1960
    "w29001405": dict(st=13, wall="#dedad0", roof="#6a6c70", fh=2.8, lv=5, h=14.6, rs=1, rh=2.4, gfl=0),  # 23, 1-511-4/Ю, белый силикатный кирпич
    "w39851092": dict(st=13, wall="#a85a42", roof="#6a6c70", fh=2.8, lv=5, h=14.6, rs=1, rh=2.4, gfl=0),  # 27 к2, 1-511-4/Ю37, красный кирпич
    "w251078604": dict(st=13, wall="#dcd7cb", roof="#6a6c70", fh=2.8, lv=5, h=14.6, rs=1, rh=2.4, gfl=0), # 6/4 к1, 1-511-4/М
    "w30433422": dict(st=13, wall="#a5604a", roof="#6a6c70", fh=2.8, lv=6, h=17.4, rs=1, rh=2.4, gfl=0),  # 6/4 к2, 1-511-2/Ю
    "w29001408": dict(st=13, wall="#d6b98c", roof="#5f6266", fh=3.0, lv=8, h=24.8, gfl=0),            # 21, СМ-3, 1961, жёлтый кирпич
    "w51545026": dict(st=15, wall="#c9b08e", roof="#46494c", fh=3.6, lv=2, h=7.4, rs=1, rh=3.2, gfl=0),   # дом-музей Корина: закрыт на реставрацию, окна заколочены
    "w298747280": dict(st=17, wall="#7e4636", roof="#4c4f53", fh=3.4, lv=8, gfl=0),                   # Barrin House: Golitzin House, клинкер
    "w298747276": dict(st=16, wall="#d6c6a6", roof="#4c4f53", fh=3.4, lv=7, gfl=0),                   # Volkonsky House, светлый камень
    "w294550886": dict(st=16, wall="#b3aa9b", roof="#4c4f53", fh=3.4, lv=12, gfl=0),                  # Razumovsky House, серый камень
    "r14438873": dict(st=16, wall="#e0d3bd", roof="#4c4f53", fh=3.2, lv=9, gfl=0),                    # 12, новый дом 2022
    "r14438872": dict(st=16, wall="#e0d3bd", roof="#4c4f53", fh=3.2, lv=9, gfl=0),
    "r14438871": dict(st=16, wall="#cdbfa7", roof="#4c4f53", fh=3.2, lv=4, gfl=0),
    "w51544983": dict(st=5, wall="#d9b994", roof="#55665a", fh=3.4, lv=9, rs=2, rh=4.0, gfl=0),       # 16, общежитие, Клейн
    "w51545006": dict(st=11, wall="#a4513a", roof="#4d6a58", fh=4.2, lv=2, rs=2, rh=3.6, gfl=0),       # 20 с1, институт Марциновского
    "w51544982": dict(st=11, wall="#a4513a", roof="#4d6a58", fh=4.0, lv=2, rs=2, rh=3.4, gfl=0),       # 20 с6
    "w45100015": dict(st=2, wall="#dcc79f", roof="#596a5e", fh=3.2, lv=9, rs=2, rh=4.0, gfl=1),       # Б. Пироговская 53/55, сталинка
    "w45100014": dict(st=2, wall="#d8c39b", roof="#596a5e", fh=3.2, lv=12, rs=2, rh=4.5, gfl=0),      # Б. Пироговская 53, сталинка
    "w46277435": dict(st=11, wall="#b0644a", roof="#5e6266", fh=4.2, lv=3, gfl=0),                     # 29/7 с1, ИФТИС МПГУ
}
def hexc(h): return [int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)]
def inside_pt(ring):
    # точка внутри многоугольника: середина самой длинной горизонтали через центр масс по высоте
    zs = sorted(p[1] for p in ring)
    best = None
    for q in range(1, 20):
        z = zs[0] + (zs[-1] - zs[0]) * q / 20
        xs = []
        for k in range(len(ring) - 1):
            (ax, az), (bx, bz) = ring[k], ring[k + 1]
            if (az > z) != (bz > z): xs.append(ax + (z - az) * (bx - ax) / (bz - az))
        xs.sort()
        for k in range(0, len(xs) - 1, 2):
            if best is None or xs[k + 1] - xs[k] > best[0]: best = (xs[k + 1] - xs[k], (xs[k] + xs[k + 1]) / 2, z)
    return round(best[1], 2), round(best[2], 2)
OV = []
byid = {b["id"]: b for b in D["b"]}
for oid, lk in LOOK.items():
    b = byid.get(oid)
    if not b: print("нет дома", oid); continue
    x, z = inside_pt(b["rings"][0])
    o = {"p": [x, z]}
    for k, v in lk.items(): o[k] = hexc(v) if k in ("wall", "roof") else v
    OV.append(o)
print("домов вручную", len(OV))

# ───────── магазины, кафе, аптеки на первых этажах: по ним дома получают витрины ─────────
POI_AM = {"cafe", "restaurant", "fast_food", "bar", "pub", "pharmacy", "bank", "dentist", "clinic", "veterinary", "ice_cream", "post_office", "atm"}
def is_poi(t):
    if t.get("level", "0") not in ("0", "1", "-1", "0;1"): return False
    return ("shop" in t and t["shop"] != "vacant") or t.get("amenity") in POI_AM or t.get("leisure") == "fitness_centre"
SHOP = [(n["x"], n["z"]) for n in D["n"] if is_poi(n["t"])]
print("магазинов и кафе", len(SHOP))

# ───────── настоящие места улицы в игре: магазины и кафе у своих дверей ─────────
# вид: shop — магазин (тип как в world.js: 0 продукты, 1 аптека), biz — бизнес, который можно купить (цена)
PLACES = [("shop", "Магнит", 0), ("shop", "36,6", 1), ("biz", "Кофемания", 26000), ("biz", "Хинкальная", 12000), ("biz", "Линдфорс", 9000), ("biz", "Fave", 8000)]
def inside_r(R, x, z):
    c = False
    for k in range(len(R) - 1):
        (ax, az), (bx, bz) = R[k], R[k + 1]
        if (az > z) != (bz > z) and x < ax + (z - az) * (bx - ax) / (bz - az): c = not c
    return c
REAL = []
for kind, name, val in PLACES:
    best = None
    for n in D["n"]:
        if n["t"].get("name") != name: continue
        d = near(n["x"], n["z"])[0]
        if d < 40 and (best is None or d < best[0]): best = (d, n)
    if not best: print("нет места", name); continue
    n = best[1]
    # самый маленький настоящий дом вокруг места (в данных есть и кварталы — landuse)
    hb = [b for b in D["b"] if ("building" in b["t"] or "building:part" in b["t"]) and inside_r(b["rings"][0], n["x"], n["z"])]
    b = min(hb, key=lambda b: abs(sum(R0[k][0] * R0[k + 1][1] - R0[k + 1][0] * R0[k][1] for R0 in [b["rings"][0]] for k in range(len(R0) - 1))), default=None)
    if not b: print("нет дома у", name); continue
    R = b["rings"][0]
    # точка фасада ближе всего к улице, но не дальше 25 м от самого места
    fb = None
    for k in range(len(R) - 1):
        (ax, az), (bx, bz) = R[k], R[k + 1]
        L = math.hypot(bx - ax, bz - az)
        if L < 1: continue
        for q in range(0, int(L) + 1):
            px, pz = ax + (bx - ax) * q / L, az + (bz - az) * q / L
            if math.hypot(px - n["x"], pz - n["z"]) > 25: continue
            d = near(px, pz)[0]
            if fb is None or d < fb[0]:
                nx, nz = -(bz - az) / L, (bx - ax) / L
                if inside_r(R, px + nx * 0.5, pz + nz * 0.5): nx, nz = -nx, -nz
                fb = (d, px, pz, nx, nz)
    _, fx, fz, nx, nz = fb
    t = b["t"]
    lv = float(t.get("building:levels", "4").split(";")[0] or 4)
    addr = (t.get("addr:street", STREET) + ", " + t["addr:housenumber"]) if t.get("addr:housenumber") else ""
    REAL.append([kind, name, val, round(fx + nx * 2.2, 1), round(fz + nz * 2.2, 1), round(fx, 1), round(fz, 1), round(nx, 3), round(nz, 3), round(lv * 3.2 + 1, 1), addr])
    print("место", name, addr, round(best[0], 1), "м от оси")

# ───────── запись ─────────
def flat(rows): return [v for r in rows for v in r]
js = ["// Сделано tools/map/street.py из OpenStreetMap (© участники OpenStreetMap). Не править руками.",
      "export const STREET = " + json.dumps(STREET, ensure_ascii=False) + ";",
      "export const BOX = " + json.dumps([X0, Z0, X1, Z1]) + ";",
      "export const ROT = " + json.dumps(ROT) + ";",
      "export const LOOK = " + json.dumps(OV, ensure_ascii=False, separators=(",", ":")) + ";",
      "// машины: x, z, угол, модель, цвет",
      "export const CARS = " + json.dumps(flat(CARS), separators=(",", ":")) + ";",
      "export const CURB = " + json.dumps([flat(r) for r in CURB], separators=(",", ":")) + ";",
      "// подъезды: x, z, вид (0 подъезд, 1 главный вход, 2 служебный)",
      "export const ENT = " + json.dumps(flat(ENT), separators=(",", ":")) + ";",
      "export const GATE = " + json.dumps(flat(GATE), separators=(",", ":")) + ";",
      "export const BENCH = " + json.dumps(flat(BENCH), separators=(",", ":")) + ";",
      "export const BIN = " + json.dumps(flat(BIN), separators=(",", ":")) + ";",
      "export const BOLL = " + json.dumps(flat(BOLL), separators=(",", ":")) + ";",
      "// знаки: x, z, куда смотрят, вид (0 одностороннее, 1 въезд запрещён, 2 платная парковка, 3 переход)",
      "export const SIGN = " + json.dumps(flat(SIGN), separators=(",", ":")) + ";",
      "// магазины и кафе: x, z — в этих домах первый этаж с витринами",
      "export const SHOP = " + json.dumps(flat(SHOP), separators=(",", ":")) + ";",
      "// места в игре: вид, название, тип или цена, x, z у двери, фасад, нормаль, высота дома, адрес",
      "export const REAL = " + json.dumps(REAL, ensure_ascii=False, separators=(",", ":")) + ";",
      ""]
open(dst, "w").write("\n".join(js))
print("записано", dst, os.path.getsize(dst), "байт")
