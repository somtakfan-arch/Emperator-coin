# Подземные переходы и входы в метро из сырой карты: python3 metro.py Moscow.osm.pbf under_raw.json 55.70,37.49,55.80,37.70
# Данные: OpenStreetMap, © участники OpenStreetMap, ODbL.
# p: лестницы вниз [x, z, куда спускается (градусы, atan2(dx, dz)), длина, ширина, станция или -1, куда можно выйти]
# Потом места подгоняет под карту игры underfit.mjs.
# d: входы в домах [x, z, наружу nx, nz, станция]; st: [название, цвет линии]
import osmium, json, sys, math, collections
S, W, N, E = [float(v) for v in sys.argv[3].split(",")]; K = math.cos(math.radians(55.752))
X = lambda b: (b - 37.6175) * 111195 * K
Z = lambda a: -(a - 55.7520) * 111195
box = lambda a, b: S <= a <= N and W <= b <= E
ent, stn, ways, ends, houses = {}, [], {}, collections.defaultdict(list), []
for o in osmium.FileProcessor(sys.argv[1]).with_locations():
    t = {k: v for k, v in o.tags}
    if o.is_node():
        if not t or not o.location.valid() or not box(o.location.lat, o.location.lon): continue
        la, lo = o.location.lat, o.location.lon
        if t.get("railway") == "subway_entrance": ent[o.id] = [X(lo), Z(la), t]
        elif t.get("railway") == "station" and (t.get("station") == "subway" or t.get("subway") == "yes"): stn.append([X(lo), Z(la), t.get("name", ""), t.get("colour", "")])
    elif o.is_way() and t:
        P = [(n.ref, X(n.lon), Z(n.lat)) for n in o.nodes if n.location.valid()]
        if len(P) < 2 or not (X(W) <= P[0][1] <= X(E) and Z(N) <= P[0][2] <= Z(S)): continue
        if t.get("highway") in ("steps", "footway", "corridor", "path", "pedestrian"):
            ways[o.id] = (t, P)
            for q in P: ends[q[0]].append(o.id)
        if t.get("building") and t["building"] != "roof" and P[0][0] == P[-1][0]: houses.append((t, P, (min(p[1] for p in P), min(p[2] for p in P), max(p[1] for p in P), max(p[2] for p in P))))
def lay(t):
    try: return float(t.get("layer", "0").split(";")[0])
    except ValueError: return 0
def lev(t):
    try: return float(t.get("level", "0").split(";")[0])
    except ValueError: return 0
low = lambda t: t.get("tunnel") == "yes" or lay(t) < 0 or t.get("location") == "underground" or lev(t) < 0 or t.get("indoor") in ("yes", "corridor")
def inside(P, x, z):
    c, j = False, len(P) - 1
    for i in range(len(P)):
        if (P[i][2] > z) != (P[j][2] > z) and x < (P[j][1] - P[i][1]) * (z - P[i][2]) / (P[j][2] - P[i][2]) + P[i][1]: c = not c
        j = i
    return c
grid = collections.defaultdict(list)
for h in houses:
    for i in range(int(h[2][0] // 100), int(h[2][2] // 100) + 1):
        for j in range(int(h[2][1] // 100), int(h[2][3] // 100) + 1): grid[i, j].append(h)
house = lambda x, z: next((h for h in grid[int(x // 100), int(z // 100)] if h[2][0] <= x <= h[2][2] and h[2][1] <= z <= h[2][3] and inside(h[1], x, z)), None)
# станция: от лестницы под землёй до ближайшего входа в метро не дальше 90 метров пути
def station(start):
    seen, todo = {start: 0}, [(0, start)]
    while todo:
        todo.sort(); d, n = todo.pop(0)
        if n in ent: return n
        for w in ends[n]:
            t, P = ways[w]
            if not (low(t) or t["highway"] == "steps"): continue
            i = [p[0] for p in P].index(n)
            for m in (i - 1, i + 1):
                if 0 <= m < len(P):
                    e = d + math.hypot(P[m][1] - P[i][1], P[m][2] - P[i][2])
                    if e < 90 and e < seen.get(P[m][0], 1e9): seen[P[m][0]] = e; todo.append((e, P[m][0]))
    return None
names, ids = [], {}
LINE = dict(red="#d8262c", blue="#0b66b0", lightblue="#25b0e6", darkgreen="#2f9e47", green="#2f9e47", orange="#ee7a23", violet="#8d4699", purple="#8d4699", yellow="#f4c60d", gray="#9aa0a4", grey="#9aa0a4", lime="#a9cf3f", brown="#8a4f2f", teal="#5fb8b0", turquoise="#5fb8b0", pink="#e36fa5")
def sid(n):
    x, z, t = ent[n]; near = min(stn, key=lambda s: math.hypot(s[0] - x, s[1] - z)); nm = [q.strip() for q in (t.get("note", "") if ";" in t.get("note", "") and len(t.get("note", "")) < 70 else near[2]).split(";") if q.strip()][:3]
    c = t.get("colour") or near[3]; c = c if c.startswith("#") else LINE.get(c.split(";")[0], "#d8262c"); k = "/".join(nm)
    if k not in ids: ids[k] = len(names); names.append([nm, c])
    return ids[k]
pits, why = [], collections.Counter()
for i, (t, P) in ways.items():
    if t["highway"] != "steps" or lay(t) < -1 or lev(t) < -1 or t.get("conveying"): continue
    nb = lambda n: [ways[j][0] for j in ends[n] if j != i]; a, b = nb(P[0][0]), nb(P[-1][0]); inc = t.get("incline", "")
    if not (low(t) or any(low(w) for w in a + b)): continue
    top = 1 if inc in ("up",) or inc[:1].isdigit() else 0 if inc == "down" or inc[:1] == "-" else (1 if any(low(w) for w in a) and not any(low(w) for w in b) else 0 if any(low(w) for w in b) and not any(low(w) for w in a) else None)
    if top is None: why["без верха"] += 1; continue
    up, dn = (b, a) if top else (a, b); Q = P[::-1] if top else P
    # верхний конец должен выходить на улицу
    if not any(not low(w) and w["highway"] != "steps" for w in up): why["верх под землёй"] += 1; continue
    if not (low(t) or any(low(w) for w in dn)): why["вниз не ведёт"] += 1; continue
    L = sum(math.hypot(Q[k][1] - Q[k - 1][1], Q[k][2] - Q[k - 1][2]) for k in range(1, len(Q))); r, x1, z1 = min(L, 6), Q[-1][1], Q[-1][2]; d = 0
    for k in range(1, len(Q)):
        l = math.hypot(Q[k][1] - Q[k - 1][1], Q[k][2] - Q[k - 1][2])
        if d + l >= r: f = (r - d) / (l or 1); x1 = Q[k - 1][1] + (Q[k][1] - Q[k - 1][1]) * f; z1 = Q[k - 1][2] + (Q[k][2] - Q[k - 1][2]) * f; break
        d += l
    x, z = Q[0][1], Q[0][2]; v = math.hypot(x1 - x, z1 - z)
    if v < 1.2: why["короткая"] += 1; continue
    ux, uz = (x1 - x) / v, (z1 - z) / v
    if any(house(x + ux * s, z + uz * s) for s in (0, 2, 4, 6)): why["в доме"] += 1; continue
    try: w = float(t.get("width", "0").split(";")[0].replace(",", ".").replace(" m", ""))
    except ValueError: w = 0
    n = station(Q[-1][0]) or next((q[0] for q in Q if q[0] in ent), None)
    pits.append([x, z, math.degrees(math.atan2(ux, uz)), L, w, sid(n) if n else -1, ux, uz, Q[-1][0]])
# две лестницы рядом в одну сторону: это одна широкая
pits.sort(key=lambda p: -(p[5] >= 0)); out = []
for p in pits:
    q = next((q for q in out if math.hypot(q[0] - p[0], q[1] - p[1]) < 7 and q[6] * p[6] + q[7] * p[7] > 0.94 and abs((p[0] - q[0]) * q[6] + (p[1] - q[1]) * q[7]) < 2.5), None)
    if q: s = (p[0] - q[0]) * q[7] - (p[1] - q[1]) * q[6]; q[4] = max(q[4] or 3, 3) / 2 + abs(s) + max(p[4] or 3, 3) / 2; q[0] += q[7] * s / 2; q[1] -= q[6] * s / 2; q[3] = max(q[3], p[3]); why["слито"] += 1; continue
    if any(math.hypot(q[0] - p[0], q[1] - p[1]) < 5 for q in out): why["рядом"] += 1; continue
    out.append(p)
def reach(start):
    seen, todo = {start: 0}, [(0, start)]
    while todo:
        todo.sort(); d, n = todo.pop(0)
        for w in ends[n]:
            t, P = ways[w]
            if not (low(t) or t["highway"] == "steps") or lay(t) < -2 or lev(t) < -2: continue
            i = [p[0] for p in P].index(n)
            for m in (i - 1, i + 1):
                if 0 <= m < len(P):
                    e = d + math.hypot(P[m][1] - P[i][1], P[m][2] - P[i][2])
                    if e < 230 and e < seen.get(P[m][0], 1e9): seen[P[m][0]] = e; todo.append((e, P[m][0]))
    return seen
for p in out: f = reach(p[8]); p.append([k for d, k in sorted((f[q[8]], k) for k, q in enumerate(out) if q is not p and q[8] in f)][:6])
doors = []
for n, (x, z, t) in ent.items():
    h = next((h for h in grid[int(x // 100), int(z // 100)] if any(q[0] == n for q in h[1])), None) or house(x, z)
    if not h or any(math.hypot(p[0] - x, p[1] - z) < 14 and p[5] >= 0 for p in out): continue
    P, best = h[1], None
    for k in range(1, len(P)):
        ax, az, bx, bz = P[k - 1][1], P[k - 1][2], P[k][1], P[k][2]; L2 = (bx - ax) ** 2 + (bz - az) ** 2 or 1; u = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2)); d = math.hypot(ax + (bx - ax) * u - x, az + (bz - az) * u - z)
        if best is None or d < best[0] - 0.02 or (abs(d - best[0]) < 0.02 and L2 > best[5]): nx, nz = -(bz - az) / math.sqrt(L2), (bx - ax) / math.sqrt(L2); best = [d, ax + (bx - ax) * u, az + (bz - az) * u, nx, nz, L2, (ax, az, bx, bz)]
    d, px, pz, nx, nz, L2, e = best; l = math.sqrt(L2)
    if inside(P, px + nx * 0.4, pz + nz * 0.4): nx, nz = -nx, -nz
    if d > 9: continue
    # не в самом углу
    u = (px - e[0]) * (e[2] - e[0]) / l + (pz - e[1]) * (e[3] - e[1]) / l; m = min(2.2, l / 2); u = max(m, min(l - m, u)); px, pz = e[0] + (e[2] - e[0]) / l * u, e[1] + (e[3] - e[1]) / l * u
    if any(math.hypot(q[0] - px, q[1] - pz) < 6 for q in doors): continue
    doors.append([px, pz, nx, nz, sid(n)])
R = lambda v, k=1: round(v, k)
json.dump({"st": names, "p": [[R(p[0]), R(p[1]), round(p[2]), R(min(p[3], 14)), R(min(p[4], 9)), p[5], p[9]] for p in out], "d": [[R(d[0]), R(d[1]), R(d[2], 3), R(d[3], 3), d[4]] for d in doors]}, open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
print("лестниц", len(out), "из них метро", sum(p[5] >= 0 for p in out), "входов в домах", len(doors), "станций", len(names), dict(why))
