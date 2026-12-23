# Исходники 2K для ПК-версии. Список материалов общий с версией для телефона: python3 -I fetch.py <папка>. Уже скачанное не трогает.
import sys, os, json, io, zipfile, urllib.request, concurrent.futures as cf, importlib.util
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "games", "hapuga", "tools", "tex")
sp = importlib.util.spec_from_file_location("manifest", os.path.join(here, "manifest.py")); M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)
out = sys.argv[1]
def get(url):
    r = urllib.request.Request(url, headers={"User-Agent": "texture-fetch/1.0"})
    return urllib.request.urlopen(r, timeout=90).read()
def save(p, b):
    with open(p, "wb") as f: f.write(b)
def one(it):
    name, (src, aid, *_ ) = it
    d = os.path.join(out, src + "_" + aid)
    if os.path.exists(os.path.join(d, "ok")): return name, "есть"
    os.makedirs(d, exist_ok=True)
    if src == "ph":
        fs = json.loads(get("https://api.polyhaven.com/files/" + aid))
        for k, fn in (("Diffuse", "c"), ("nor_gl", "n"), ("Rough", "r"), ("AO", "ao"), ("Displacement", "h")):
            if k in fs: save(os.path.join(d, fn + ".jpg"), get(fs[k]["2k"]["jpg"]["url"]))
    else:
        z = zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={aid}_2K-JPG.zip")))
        for n in z.namelist():
            for k, fn in (("_Color.", "c"), ("_NormalGL.", "n"), ("_Roughness.", "r"), ("_AmbientOcclusion.", "ao"), ("_Displacement.", "h"), ("_Opacity.", "o")):
                if k in n: save(os.path.join(d, fn + ".jpg"), z.read(n))
    save(os.path.join(d, "ok"), b"")
    return name, sorted(os.listdir(d))
items = [i for s in M.SETS.values() for i in s.items()]
items += [(a, ("acg", a)) for a in ("LeafSet023", "LeafSet024", "LeafSet016", "LeafSet010", "LeafSet027", "PineNeedles001", "Foliage001")]
with cf.ThreadPoolExecutor(5) as ex:
    for f in [ex.submit(one, i) for i in items]:
        try: print(*f.result())
        except Exception as e: print("ОШИБКА", e)
