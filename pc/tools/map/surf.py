# Покрытие дорог и дорожек для версии на ПК: брусчатка, плитка, гравий, асфальт. Карту сайта не трогаем, это отдельный файл.
# python3 surf.py center.pkl[,rublevka.pkl] ../../assets/surf.bin
# Данные: OpenStreetMap, © участники OpenStreetMap, ODbL. Файл: u32 число тайлов; на тайл i16 i, i16 j, u32 первый отрезок, u32 сколько;
# дальше отрезки по 5 чисел i16: x0 z0 x1 z1 (дециметры от угла тайла) и вид покрытия.
import pickle, math, sys, struct, collections
LAT0, LON0, KZ, T = 55.7520, 37.6175, 111195.0, 200.0
KX = KZ * math.cos(math.radians(LAT0))
proj = lambda a, o: ((o - LON0) * KX, -(a - LAT0) * KZ)
KIND = {"sett": 1, "cobblestone": 1, "unhewn_cobblestone": 1, "cobblestone:flattened": 1, "paving_stones": 2, "bricks": 2, "brick": 2, "concrete:plates": 2, "granite": 2, "tiles": 2,
  "compacted": 3, "fine_gravel": 3, "gravel": 3, "ground": 3, "dirt": 3, "earth": 3, "sand": 3, "unpaved": 3, "pebblestone": 3, "asphalt": 4, "concrete": 4, "paved": 4, "wood": 5}
tiles = collections.defaultdict(list)
for f in sys.argv[1].split(","):
    for t, pts, *_ in pickle.load(open(f, "rb"))["r"]:
        k, h = KIND.get(t.get("surface", "")), t.get("highway", "")
        if not k or t.get("tunnel") in ("yes", "building_passage", "culvert") or t.get("footway") in ("sidewalk", "crossing"): continue
        walk = h in ("footway", "path", "cycleway", "pedestrian", "steps", "bridleway", "track")
        if (k == 4 and not walk) or (k == 2 and walk and h != "pedestrian") or (h == "steps" and k != 5): continue  # асфальт на проезжей и плитка на дорожках и так по умолчанию
        P = [proj(a, b) for a, b in pts]
        for a, b in zip(P, P[1:]):
            for i in range(math.floor((min(a[0], b[0]) - 1) / T), math.floor((max(a[0], b[0]) + 1) / T) + 1):
                for j in range(math.floor((min(a[1], b[1]) - 1) / T), math.floor((max(a[1], b[1]) + 1) / T) + 1):
                    v = [round((p - o * T) * 10) for p, o in ((a[0], i), (a[1], j), (b[0], i), (b[1], j))]
                    if max(map(abs, v)) < 32700: tiles[i, j].append((*v, k))
keys = sorted(tiles); n = 0; head = struct.pack("<I", len(keys)); body = b""
for k in keys:
    head += struct.pack("<hhII", *k, n, len(tiles[k])); n += len(tiles[k]); body += b"".join(struct.pack("<5h", *s) for s in tiles[k])
open(sys.argv[2], "wb").write(head + body); print(len(keys), "тайлов,", n, "отрезков,", len(head + body) // 1024, "КБ", collections.Counter(s[4] for L in tiles.values() for s in L))
