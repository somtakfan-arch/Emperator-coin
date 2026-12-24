# Памятники, фонтаны и мелочи улиц → один файл для игры.
# python3 streetpack.py street.json ways.pkl center.pkl <папка карты игры> ../../assets/street.bin
# street.json делает street.py, ways.pkl — список дорожек и дорог из той же карты. Данные: OpenStreetMap, © участники OpenStreetMap, ODbL.
# Файл: u32 длина заголовка, заголовок JSON { tiles: { "i,j": [первая, сколько] }, names: [...], mon: { "i,j": [...] }, fount: { "i,j": [...] } },
# потом записи по 8 байт: u8 вид, u8 угол (256 = круг), i16 x, i16 z (дм от центра клетки 200 м), u16 номер имени (65535 — нет).
import json, math, sys, struct, pickle, re, glob, gzip, base64, collections
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree
LAT0, LON0, KZ, TILE = 55.7520, 37.6175, 111195.0, 200.0; KX = KZ * math.cos(math.radians(LAT0)); proj = lambda la, lo: ((lo - LON0) * KX, -(la - LAT0) * KZ)
tiles = set()
for f in glob.glob(sys.argv[4] + "/s_*.txt"):
    D = gzip.decompress(base64.b64decode(open(f).read().strip())); n = struct.unpack_from("<I", D)[0]; [tiles.add(struct.unpack_from("<ii", D, 4 + k * 12)) for k in range(n)]
key = lambda x, z: (math.floor(x / TILE), math.floor(z / TILE)); src = [dict(a, p=proj(a["la"], a["lo"])) for a in json.load(open(sys.argv[1]))]; src = [a for a in src if key(*a["p"]) in tiles]
walk, road = [], []
for k, area, w, l, hw, P in pickle.load(open(sys.argv[2], "rb")):
    if len(P) > 1: (walk if k == 0 else road).append(LineString([proj(b, a) for a, b in P]))
TW, TR = STRtree(walk), STRtree(road); B = [b for b in pickle.load(open(sys.argv[3], "rb"))["b"]]
polys = []
for b in B:
    try: r = b[1][0]; polys.append(Polygon([proj(la, lo) if la > 50 else proj(lo, la) for la, lo in r]))
    except Exception: pass
TB = STRtree(polys)
def near(T, L, p, r): # ближайшая точка линии и её направление
    q = Point(p); i = T.query_nearest(q, max_distance=r)
    if not len(i): return None
    g = L[i[0]]; s = g.project(q); a, b = g.interpolate(max(0, s - .5)), g.interpolate(s + .5); c = g.interpolate(s); return (c.x, c.y), math.atan2(b.x - a.x, b.y - a.y), q.distance(g)
yaw = lambda dx, dz: math.atan2(dx, dz)  # угол: 0 смотрит на юг (+z), как в игре
comp = lambda deg: math.atan2(math.sin(math.radians(deg)), -math.cos(math.radians(deg)))  # компас → угол
def tag(a):
    d = a.get("direction"); W = dict(N=0, NNE=22, NE=45, ENE=67, E=90, ESE=112, SE=135, SSE=157, S=180, SSW=202, SW=225, WSW=247, W=270, WNW=292, NW=315, NNW=337)
    if d is None: return None
    if d in W: return comp(W[d])
    m = re.match(r"\d+(\.\d+)?$", d); return comp(float(d)) if m else None
rec = collections.defaultdict(list); names, nid = [], {}
def nm(s):
    if not s: return 65535
    if s not in nid: nid[s] = len(names); names.append(s)
    return nid[s]
KIND = dict(bench=0, bin=1, stop=2, bollard=3, post_box=4, flagpole=5, lift_gate=6, telephone=7, clock=8); C = collections.Counter(); seen = collections.defaultdict(list)
for a in src:
    k = KIND.get(a["k"])
    if k is None: continue
    x, z = a["p"]; an = tag(a)
    if any(math.hypot(x - u, z - v) < (.8 if k in (0, 1, 3) else 6 if k == 2 else 2) for u, v in seen[k, key(x, z)]): continue
    if k == 0 and an is None: h = near(TW, walk, (x, z), 9) or near(TR, road, (x, z), 25); an = yaw(h[0][0] - x, h[0][1] - z) if h and h[2] > .25 else (h[1] + math.pi / 2 if h else 0)
    if k in (2, 4, 7, 8): h = near(TR, road, (x, z), 30); an = yaw(h[0][0] - x, h[0][1] - z) if h and h[2] > .05 else (h[1] + math.pi / 2 if h else 0)
    if k == 2 and h and h[2] < 3.0: x -= math.sin(an) * (4.6 - h[2]); z -= math.cos(an) * (4.6 - h[2])
    if k == 6:
        h = near(TR, road, (x, z), 4)
        if not h: continue
        an = h[1]
    seen[k, key(x, z)].append((x, z)); C[a["k"]] += 1; i, j = key(x, z); rec[i, j].append(struct.pack("<BBhhH", k, round((an or 0) / (2 * math.pi) * 256) % 256, round((x - (i + .5) * TILE) * 10), round((z - (j + .5) * TILE) * 10), nm(a.get("name") if k == 2 else None)))
# ───────── памятники ─────────
# (что в имени, фигуры, рост фигуры, высота постамента, постамент, камень)
GREY, RED, DARK, PALE, BLACK = "#8d8a86", "#7a463d", "#4c4a4b", "#b7b1a6", "#2b2a2d"
def one(f, h, p, t="block", c=GREY, **k): return dict(f=f, h=h, p=p, t=t, c=c, **k)
KNOWN = [ # точка, радиус, описание, компас
 (55.765335, 37.605486, one("pushkin", 4.4, 5.6, c=DARK), 225), (55.769621, 37.595649, one("mayak", 6.0, 4.2, c=RED), 46), (55.752801, 37.622624, one("minin+pozhar", 4.5, 4.2, c="#a57a68", w=1.75), 312), (55.76181, 37.610161, one("dolg@horse1", 7.6, 6.4, "long", PALE), 240), (55.7558, 37.616876, one("zhukov@horse2", 5.0, 4.0, "long", DARK), 315),
 (55.758372, 37.61958, one("marx", 5.2, 3.4, "rock", GREY), 342), (55.759616, 37.620298, one("ostrov", 2.7, 1.9, c=RED), 250), (55.754199, 37.611298, one("ostrov2", 3.1, 2.8, c=GREY), 107), (55.749619, 37.6102, one("vladimir", 16.0, 1.4, "round", GREY), 270), (55.750441, 37.61277, one("peter2", 4.4, 4.2, c=PALE), 292), (55.745752, 37.606857, one("peter2", 4.6, 3.0, c=GREY), 216),
 (55.752002, 37.609878, one("dost", 3.0, 1.7, c=GREY), 120), (55.750688, 37.600445, one("cape", 4.5, 4.0, c=GREY), 205), (55.764461, 37.639259, one("cape", 4.2, 3.6, "round", GREY), 320), (55.757903, 37.598588, one("timir", 4.2, 3.4, c=BLACK), 215), (55.75657, 37.604442, one("chaik", 3.0, 2.6, c=RED), 35), (55.754611, 37.633933, one("cyril+method", 4.4, 2.6, c=GREY, w=1.5), 190),
 (55.729432, 37.613225, one("lenin", 8.6, 12.4, "round", "#7d4238"), 90), (55.76817, 37.61292, one("vysotsky", 3.6, 1.0, "low", GREY), 90), (55.736879, 37.581364, one("tolst", 3.6, 1.3, "low", GREY), 200), (55.764537, 37.591405, one("ostrov2", 2.6, 1.2, "low", GREY), 200), (55.772745, 37.604723, one("gun", 5.0, 4.0, c=RED), 200), (55.738567, 37.524267, one("kutuz@horse2", 5.6, 5.0, "long", RED), 154), (55.745254, 37.547634, one("bagrat@horse3", 5.8, 4.4, "long", GREY), 145), (55.776116, 37.583846, one("coat", 5.0, 4.0, c=RED), 45)]
RULES = [(r"Минину", one("minin+pozhar", 3, 2.4)), (r"Долгорук|Донско|Платов|Боливар|Скобелев", one("dolg@horse1", 4.6, 3.6, "long")), (r"Георгий Побед", one("spear@horse3", 4.0, 3.0, "long")), (r"Кутузов", one("kutuz@horse2", 4.6, 3.4, "long")), (r"Багратион", one("bagrat@horse3", 4.6, 3.4, "long")), (r"Маяковск", one("mayak", 3.2, 2.2)), (r"Ленин|Димитров|Свердлов|Калинин", one("lenin", 3.4, 2.6, c=RED)), (r"Жуков[ау]?$|Г\. К\. Жук", one("soldier2", 3.4, 2.4, c=DARK)),
 (r"Пушкин|Гогол|Грибоед|Лермонт|Андерсен|Гюго|Щепкин", one("cape", 3.0, 2.2)), (r"Кирилл", one("cyril+method", 3.4, 2.2, w=1.5)), (r"Патриарх|Святител|митрополит|Лихуд|Рублёв|Радонеж|апостол|Иоанн|Фёдоров|пастыр|Лук[еа]|Гермоген|Тихон", one("cyril", 3.2, 1.8, c=PALE)), (r"Владимир[уа] Велик|равноапостольн", one("vladimir", 7.0, 1.2, "round")), (r"кн(яз|\.)|Ермак|Низами|Навои|Руставели|Ярослав|избрания", one("prince", 3.3, 2.2)), (r"Петр[у ]|Пётр|Лефорт|Александр[уа]? I|Царю|Екатерин", one("peter2", 3.4, 2.6)),
 (r"Калашник|Шухов|Токарев|Туполев|Королёв|спутник", one("gun" , 3.4, 2.4)), (r"Ростропович|Гнесин[^а]|Рахманин|Хачатур|Шостакович|Прокофьев", one("cello", 2.6, 1.0, "low")), (r"Чайковск", one("chaik", 2.8, 2.0)), (r"Достоевск|Шаляпин|Толстом|Шолохов|Бродск|Бунин|Чернышевск", one("dost", 2.6, 1.4)), (r"Островск|Крылов|Ломоносов|Пирогов|Абай|Кунанбаев|Тукаю", one("ostrov2", 2.7, 1.7)), (r"Репин|Суриков|Третьяков|Корбюзье|Щусев|Шехтел", one("palette", 3.0, 2.2)), (r"Высоцк|Окуджав|Тальков|Магомаев|Кобзон", one("vysotsky", 2.8, .8, "low")), (r"Тимирязев|Филатов|Склифосов|Сеченов", one("timir", 3.0, 2.2)),
 (r"Цветаев|Ахматов|Украинк|Крупск|Плисецк|Терез|Индир|Мухин|Вишневск|Романов|Гнесиной|Гризодуб|Рюмин|Синилк|Качуевск|Ахмадулин", one("lady", 2.7, 1.2)), (r"Воинам|Солдат|солдат|Павшим|Защитник|ополчен|десант|партизан|Маргелов|Героям|Победивш|победивш|фашизм|Василевск|Толбухин|Талалихин|Нормандии|Зорге|Реквием|мировой|прокурор|Фитин", one("soldier", 3.4, 1.8)), (r"Рабочий|1905|пролетар|студотряд|комсомольц|Метростроител|дружинник", one("striker", 3.2, 1.6)), (r"Есенин|Твардовск|Энгельс|Герцен|Огарёв|Маршак|Айтматов|Гамзатов|Вахтангов|Солженицын|Никулин|Гиляровск", one("back", 3.0, 1.8)), (r"Яшин|Харламов|Старостин|Стрельцов", one("gun0", 2.8, 1.4))]
SKIPN = re.compile(r"Путин|Курьеру|курьеру|Булыжник|Холмс|Будда|собак|Мазай|Кристалл|Альпинист|Машина|Самолёт|ДЗОТ|Менора|Стена|Чаша|огонь|Фрагмент|Белокамен|Могил|могил|UEFA|мост|Беседка|Закладка|Бульдозер|дирижабл|Плевны|Блювштейн|Благословенна|Воссоединение|терроризма|300-летия|захоронения|Монумент Победы|Просветл", re.I)
mon = collections.defaultdict(list); used = []; lost = []
def face(p):
    q = Point(p); i = TB.query_nearest(q, max_distance=28)
    if len(i) and polys[i[0]].distance(q) > .3: g = polys[i[0]].exterior; c = g.interpolate(g.project(q)); return yaw(p[0] - c.x, p[1] - c.y)
    h = near(TR, road, p, 80) or near(TW, walk, p, 40); return yaw(h[0][0] - p[0], h[0][1] - p[1]) if h and h[2] > .3 else 0
def put(p, d, an, text): i, j = key(*p); mon[f"{i},{j}"].append([round(p[0], 1), round(p[1], 1), round(an, 3), d["f"], d["h"], d["p"], d["t"], d["c"], d.get("w", 1), text]); C[d["f"]] += 1; used.append(p)
def plate(n): n = re.sub(r"^Памятник\s+", "", n).strip(); return n[:46]
def known(a): return next((K for K in KNOWN if math.hypot(a["p"][0] - proj(K[0], K[1])[0], a["p"][1] - proj(K[0], K[1])[1]) < 14), None)
order = sorted((a for a in src if a["k"] == "mon"), key=lambda a: known(a) is None)
for a in order:
    n = a.get("name") or ""; p = a["p"]; K = known(a); m = a.get("memorial"); inside = any(polys[i].contains(Point(p)) for i in TB.query(Point(p)))
    if not n or SKIPN.search(n) or any(math.hypot(p[0] - u, p[1] - v) < 2.0 for u, v in used): continue
    if K: put(p, K[2], comp(K[3]), plate(n)); continue
    if inside: lost.append(n); continue
    h = near(TR, road, p, 6); an = tag(a); an = face(p) if an is None else an
    if h and h[2] < 2.2: continue
    if m == "bust": k = sum(map(ord, n)); g = "bust3" if re.search(r"Жуков[уа]?$|Черняховск|Фрунзе|Брусилов|Нахимов|Комаров|Суворов|Милютин|Скобел", n) else "bust5" if "Пушкин" in n or "Лермонт" in n else ("bust1", "bust2", "bust4")[k % 3]; put(p, one(g, 1.05, 1.75, "bust", (GREY, RED, DARK, PALE)[k % 4]), an, plate(n)); continue
    r = next((d for q, d in RULES if re.search(q, n)), None)
    if m == "statue" or (r and m in ("sculpture", None) and a.get("historic") == "monument"):
        k = sum(map(ord, n)); r = r or one(("coat", "back", "palette", "timir")[k % 4], 2.9, 1.8, c=(GREY, RED, DARK, PALE)[k // 4 % 4])
        if n in ("Г. К. Жукову",) : r = one("soldier2", 3.2, 2.2)
        hh = re.match(r"\d+(\.\d+)?", a.get("height", "")); q = dict(r)
        if hh and 2 < float(hh.group()) < 30: s = float(hh.group()) / (r["h"] + r["p"]); q["h"], q["p"] = round(r["h"] * s, 2), round(r["p"] * s, 2)
        put(p, q, an, plate(n)); continue
    if m in (None, "war_memorial", "stone", "stele", "obelisk") and len(n) < 60: put(p, one("", 0, 2.6 if m == "obelisk" else 1.7, "obelisk" if m == "obelisk" else "stele", (GREY, BLACK, RED, DARK)[sum(map(ord, n)) % 4]), an, plate(n))
# ───────── фонтаны ─────────
fount = collections.defaultdict(list); FP = []
for a in src:
    if a["k"] != "fountain": continue
    p = a["p"]
    if any(math.hypot(p[0] - u, p[1] - v) < 3 for u, v in FP) or any(polys[i].contains(Point(p)) for i in TB.query(Point(p))): continue
    R = None
    if a.get("ring") and len(a["ring"]) > 3: g = Polygon([proj(*q) for q in a["ring"]]).buffer(0).simplify(.15); g = max(g.geoms, key=lambda s: s.area) if g.geom_type == "MultiPolygon" else g; R = [[round(x, 1), round(z, 1)] for x, z in list(g.exterior.coords)[:-1]] if 3 < g.area < 6000 else None; p = (g.representative_point().x, g.representative_point().y) if R else p
    i, j = key(*p); FP.append(p); fount[f"{i},{j}"].append([round(p[0], 1), round(p[1], 1), R or 1.7]); C["fountain"] += 1
idx, body, n = {}, b"", 0
for k in sorted(rec): idx[f"{k[0]},{k[1]}"] = [n, len(rec[k])]; body += b"".join(rec[k]); n += len(rec[k])
head = json.dumps(dict(tiles=idx, names=names, mon=mon, fount=fount), ensure_ascii=False, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4); open(sys.argv[5], "wb").write(struct.pack("<I", len(head)) + head + body); print(dict(C)); print("записей", n, "имён", len(names), "файл", (len(head) + len(body)) // 1024, "КБ; внутри домов", len(lost), lost[:30])
