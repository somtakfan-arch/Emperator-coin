# Извлекаем из PBF всё нужное для игры в промежуточный pickle (WGS84 координаты)
import osmium, pickle, sys, time
src, out = sys.argv[1], sys.argv[2]
S, W, N, E = [float(v) for v in sys.argv[3].split(",")]
inb = lambda lat, lon: S <= lat <= N and W <= lon <= E
BT = ["height","min_height","building:levels","building:min_level","roof:shape","roof:height","roof:levels","building:colour","roof:colour","building:material","name","addr:street","addr:housenumber","amenity","shop","building","building:part","tourism","historic","office","denomination","religion","layer","location"]
RT = ["highway","name","lanes","oneway","bridge","tunnel","layer","width","footway","service","area","junction","surface","covered"]
AT = ["natural","waterway","landuse","leisure","amenity","highway","area:highway","place","name","water","layer","tunnel","bridge","man_made","surface","sport"]
feats = {"b": [], "r": [], "a": [], "rail": [], "bar": [], "node": []}
def tg(t, keys): return {k: t[k] for k in keys if k in t}
def ring(nl):
    pts = []
    for n in nl:
        if not n.location.valid(): return None
        pts.append((n.lat, n.lon))
    return pts
t0 = time.time(); cnt = 0
fp = osmium.FileProcessor(src).with_locations().with_areas()
for o in fp:
    cnt += 1
    if cnt % 2000000 == 0: print(cnt, time.time() - t0, flush=True)
    t = o.tags
    if o.is_node():
        if not o.location.valid(): continue
        lat, lon = o.location.lat, o.location.lon
        if not inb(lat, lon): continue
        if t.get("station") == "subway" or (t.get("railway") == "station" and t.get("station") in ("subway", None)):
            feats["node"].append(("station", lat, lon, t.get("name", ""), t.get("station", ""), t.get("railway","")))
        elif t.get("natural") == "tree":
            feats["node"].append(("tree", lat, lon, "", "", ""))
        elif t.get("railway") == "subway_entrance":
            feats["node"].append(("entrance", lat, lon, t.get("name", ""), "", ""))
        elif t.get("highway") == "street_lamp":
            feats["node"].append(("lamp", lat, lon, "", "", ""))
        elif t.get("highway") == "traffic_signals":
            feats["node"].append(("signal", lat, lon, "", "", ""))
        continue
    if o.is_way():
        hw = t.get("highway"); rl = t.get("railway"); br = t.get("barrier"); nat = t.get("natural")
        if not (hw or rl in ("rail", "tram", "light_rail") or br in ("wall", "fence", "retaining_wall") or nat == "tree_row"): continue
        if t.get("area") == "yes" and hw in ("pedestrian", "footway", "service", "platform"): continue
        pts = ring(o.nodes)
        if not pts or len(pts) < 2: continue
        if not any(inb(a, b) for a, b in pts): continue
        if hw: feats["r"].append((tg(t, RT), pts, [n.ref for n in o.nodes]))
        elif rl: feats["rail"].append(({"railway": rl, "tunnel": t.get("tunnel", ""), "bridge": t.get("bridge", ""), "layer": t.get("layer", "")}, pts))
        elif nat == "tree_row": feats["bar"].append(({"tree_row": "1"}, pts))
        else: feats["bar"].append(({"barrier": br, "height": t.get("height", "")}, pts))
        continue
    if o.is_area():
        isb = "building" in t or "building:part" in t
        isa = any(k in t for k in ("natural", "waterway", "landuse", "leisure", "area:highway", "place")) or (t.get("highway") in ("pedestrian", "footway", "service") and t.get("area") == "yes") or t.get("amenity") == "parking"
        if not (isb or isa): continue
        try:
            polys = []
            for outer in o.outer_rings():
                op = ring(outer)
                if not op: continue
                holes = []
                for inner in o.inner_rings(outer):
                    ip = ring(inner)
                    if ip: holes.append(ip)
                polys.append((op, holes))
        except Exception as ex:
            continue
        if not polys: continue
        if not any(inb(a, b) for p in polys for a, b in p[0][:: max(1, len(p[0]) // 8)]): continue
        oid = o.orig_id(); ow = o.from_way()
        if isb: feats["b"].append((tg(t, BT), polys, ("w" if ow else "r") + str(oid)))
        else: feats["a"].append((tg(t, AT), polys))
print({k: len(v) for k, v in feats.items()}, time.time() - t0)
pickle.dump(feats, open(out, "wb"))
