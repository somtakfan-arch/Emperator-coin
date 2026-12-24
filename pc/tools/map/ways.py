# Оси улиц и дорожек центра из выгрузки OpenStreetMap: по ним streetpack.py разворачивает лавки и остановки лицом к улице.
# python3 ways.py Moscow.osm.pbf ways.pkl
import osmium, pickle, sys, math
LA0,LO0,LA1,LO1=55.68,37.47,55.84,37.75
W={'footway':0,'pedestrian':0,'path':0,'steps':0,'cycleway':0,'track':1,'service':1,'living_street':1,'residential':2,'unclassified':2,'tertiary':2,'secondary':2,'primary':2,'trunk':2,'motorway':2,'tertiary_link':2,'secondary_link':2,'primary_link':2,'trunk_link':2}
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.w=[]
    def way(s,w):
        k=W.get(w.tags.get('highway'))
        if k is None: return
        try: P=[(n.lon,n.lat) for n in w.nodes if n.location.valid()]
        except Exception: return
        if len(P)<2 or not any(LO0<a<LO1 and LA0<b<LA1 for a,b in P): return
        s.w.append((k,w.tags.get('area')=='yes',w.tags.get('width'),w.tags.get('lanes'),w.tags.get('highway'),P))
h=H(); h.apply_file(sys.argv[1],locations=True); pickle.dump(h.w,open(sys.argv[2],'wb')); print(len(h.w))
