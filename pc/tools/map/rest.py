# Недостающие куски домов. В карте у дома бывает контур и отдельные части: по правилам рисуются части, а контур нет.
# Но у 160 домов нарисована только башенка или одно крыло, и остального дома в игре не было. Здесь остаток: контур минус части.
# node restdump.mjs all.json && python3 -I rest.py all.json ../../assets/rest.json
# Данные: OpenStreetMap, © участники OpenStreetMap, ODbL.
# Файл: { rest: [[x, z (центр контура, см), высота (дм), оставить ли крышу, [кольца по см от центра]]…], hide: [[x, z, низ (дм)]…], lift: [[x, z, низ, новый низ]…],
#   far: [[номер в rest, стиль, стены, крыша, этаж (дм)]…] — высокие остатки для дальнего вида }
import json, sys
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
B = json.load(open(sys.argv[1]))
pr = lambda r: list(zip(r[0::2], r[1::2]))
def poly(b):
    try: p = Polygon(pr(b["r"][0]), [pr(r) for r in b["r"][1:] if len(r) >= 8])
    except Exception: return None
    return p if p.is_valid else p.buffer(0)
P = [poly(b) for b in B]; ok = [i for i, p in enumerate(P) if p is not None and p.area > 1]; T = STRtree([P[i] for i in ok])
SPECIAL = {22, 24, 25, 26}  # Кремль, Василий Блаженный, Исторический музей и ГУМ собраны отдельно
# кого проверил глазами: центр контура → высота остатка, None — ничего не достраивать
HAND = {(533, -177): 14.4}  # Гостиный Двор: крытый двор чуть ниже своих крыльев
rest, hide, lift, far, area = [], [], [], [], 0
for i in ok:
    b = B[i]
    if (b["f"] & 3) != 1 or b["k"] == 6 or b["st"] in SPECIAL or b["icon"] or b["mini"]: continue
    o = P[i]; near = [ok[j] for j in T.query(o) if ok[j] != i]; parts, own = [], []
    for j in near:
        q = B[j]; s = P[j].intersection(o).area
        if s < 1.5 or q["mini"]: continue
        if q["f"] & 1: continue
        if q["f"] & 2: parts.append((j, s))
        elif q["k"] != 1 and q["mh"] < 2.5 and s > 0.5 * P[j].area: own.append(j)
    whole = unary_union([P[j] for j in near if B[j]["f"] & 2] + [P[j] for j in own]).intersection(o).area / o.area
    if whole > 0.97 or o.area * (1 - whole) < 25: continue  # дом нарисован весь, просто нижний ярус местами на столбах
    ground = [j for j, s in parts if B[j]["mh"] < 2.5]; kg = unary_union([P[j] for j in ground]).intersection(o).area / o.area if ground else 0
    # часть висит над землёй, а остальной дом расписан подробно: под ней правда пусто
    if kg >= 0.5: ground += [j for j, s in parts if 2.5 <= B[j]["mh"] < b["h0"] - 1.5]
    cover = unary_union([P[j] for j in ground + own]) if ground or own else Polygon()
    r = o.difference(cover.buffer(0.04, join_style=2)); r = r.buffer(-0.45, join_style=2).buffer(0.45, join_style=2).intersection(o).simplify(0.08)
    G = [g for g in (r.geoms if hasattr(r, "geoms") else [r]) if g.geom_type == "Polygon" and g.area > 14]
    a = sum(g.area for g in G); k = 1 - a / o.area
    if a < 25 or (k > 0.9 and a < 150): continue
    tops = [B[j]["h"] for j in ground if B[j]["mh"] < 2.5]; h = b["h0"]; keep = 0
    # контур держит высоту самого высокого места: если такая часть уже есть, остаток — нижний ярус
    if tops and max(tops) >= h - 2 and (k > 0.45 or h > 70 and k > 0.3): h = max(6.8 if h > 20 else 3.3, min(min(tops), h))
    hand = HAND.get((round(b["c"][0]), round(b["c"][1])), h)
    if hand is None: continue
    h = hand
    if k < 0.04 and len(G) == 1 and b["rs"] in (1, 2, 8): h, keep = b["h"], 1  # дом целиком: оставляем и скатную крышу
    cx, cz = b["c"]; L = []
    for g in G: L.append([[round((v - (cz if q else cx)) * 100) for xy in list(c.coords)[:-1] for q, v in enumerate(xy)] for c in [g.exterior, *[c for c in g.interiors if Polygon(c).area > 4]]])
    rest.append([round(cx * 100), round(cz * 100), round(h * 10), keep, L]); area += a
    if h > 50: far.append([len(rest) - 1, b["st"], b["w"], b["o"], round(b["fh"] * 10)])
    U = unary_union(G)
    for j, s in parts:  # части, которые начинаются выше земли: внутри остатка не видны, а если торчат, начинаются с его крыши
        q = B[j]
        if q["mh"] < 2.5 or P[j].intersection(U).area < 0.6 * P[j].area: continue
        c = [round(q["c"][0] * 100), round(q["c"][1] * 100), round(q["mh"] * 10)]
        if q["h"] <= h + 0.6: hide.append(c)
        elif q["mh"] < h: lift.append([*c, round(h * 10)])
json.dump({"rest": rest, "hide": hide, "lift": lift, "far": far}, open(sys.argv[2], "w"), separators=(",", ":"))
print("домов", len(rest), "м²", round(area), "убрать", len(hide), "поднять", len(lift))
for r in sorted(rest, key=lambda r: -sum(len(c) for c in r[4]))[:3]: print(r[0] / 100, r[1] / 100, r[2] / 10, [len(c) for c in r[4]])
