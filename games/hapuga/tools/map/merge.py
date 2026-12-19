# Склеивает несколько .osm-файлов из папки в один .osm.pbf
# python3 merge.py папка_с_osm итог.osm.pbf
import osmium, glob, os, sys
src, out = sys.argv[1], sys.argv[2]
if os.path.exists(out): os.remove(out)
mr = osmium.MergeInputReader()
for f in sorted(glob.glob(os.path.join(src, "*.osm"))): mr.add_file(f)
w = osmium.SimpleWriter(out)
class H(osmium.SimpleHandler):
    def node(self, n): w.add_node(n)
    def way(self, x): w.add_way(x)
    def relation(self, r): w.add_relation(r)
mr.apply(H())
w.close()
print("ok", os.path.getsize(out))
