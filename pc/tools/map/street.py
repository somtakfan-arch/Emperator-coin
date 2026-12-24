# Памятники, фонтаны и мелочи улиц из сырой карты: python3 street.py Moscow.osm.pbf out.json 55.70,37.49,55.80,37.70
# Данные: OpenStreetMap, © участники OpenStreetMap, ODbL.
import osmium, json, sys, collections
S, W, N, E = [float(v) for v in sys.argv[3].split(",")]; out = []; C = collections.Counter()
KEEP = ("name", "historic", "memorial", "tourism", "artwork_type", "amenity", "man_made", "height", "direction", "material", "inscription", "subject:wikidata", "wikidata", "wikipedia", "natural", "barrier", "highway", "shelter", "leisure", "colour")
def kind(t):
    if t.get("historic") in ("monument", "memorial") and t.get("memorial") not in ("plaque", "blue_plaque", "stone", "stolperstein", "war_memorial_plaque", "stele"): return "mon"
    if t.get("tourism") == "artwork" and t.get("artwork_type") in ("statue", "sculpture", "bust", None): return "art"
    if t.get("amenity") == "fountain": return "fountain"
    if t.get("man_made") in ("obelisk", "flagpole", "column"): return t["man_made"]
    if t.get("amenity") == "bench": return "bench"
    if t.get("amenity") == "waste_basket": return "bin"
    if t.get("highway") == "bus_stop": return "stop"
    if t.get("advertising"): return "ad"
    if t.get("barrier") in ("bollard", "gate", "lift_gate"): return t["barrier"]
    if t.get("amenity") in ("post_box", "vending_machine", "telephone", "bicycle_rental", "clock", "toilets", "drinking_water"): return t["amenity"]
    return None
for o in osmium.FileProcessor(sys.argv[1]).with_locations():
    if not (o.is_node() or o.is_way()): continue
    t = {k: v for k, v in o.tags}
    if not t: continue
    k = kind(t)
    if not k: continue
    if o.is_node():
        if not o.location.valid(): continue
        P = [(o.location.lat, o.location.lon)]
    else:
        P = [(n.lat, n.lon) for n in o.nodes if n.location.valid()]
        if not P: continue
    la, lo = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    if not (S <= la <= N and W <= lo <= E): continue
    C[k] += 1; e = {"k": k, "la": round(la, 6), "lo": round(lo, 6), "id": ("n" if o.is_node() else "w") + str(o.id), **{q: t[q] for q in KEEP if q in t}}
    if len(P) > 1: e["ring"] = [(round(a, 6), round(b, 6)) for a, b in P]
    out.append(e)
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False); print(dict(C))
