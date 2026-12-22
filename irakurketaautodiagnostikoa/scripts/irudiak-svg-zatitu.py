"""public/probak/hirubide/*.jpg → SVG zati txikiak (<60 KB bakoitza), GitHub-era testu gisa igo ahal izateko.
JSON-etako [[irudia:/probak/hirubide/X.jpg|…]] → [[irudia:/probak/hirubide/X-1.svg,/…/X-2.svg|…]]"""
import base64, glob, io, json, os, re
from PIL import Image
DIR = "public/probak/hirubide"; DATA = "src/data/probak"; LIMIT = 60_000
def svg(img):
    buf = io.BytesIO(); img.save(buf, "JPEG", quality=72, optimize=True)
    b = base64.b64encode(buf.getvalue()).decode()
    w, h = img.size
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><image width="{w}" height="{h}" xlink:href="data:image/jpeg;base64,{b}"/></svg>'
mapping = {}
for path in sorted(glob.glob(f"{DIR}/*.jpg")):
    name = os.path.basename(path)[:-4]
    im = Image.open(path).convert("RGB")
    if im.width > 1200: im = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
    n = 1
    while True:  # zati-kopurua handitu zati guztiak mugaren azpitik egon arte
        hs = [round(im.height * i / n) for i in range(n + 1)]
        parts = [svg(im.crop((0, hs[i], im.width, hs[i + 1]))) for i in range(n)]
        if max(len(p) for p in parts) <= LIMIT: break
        n += 1
    files = []
    for i, p in enumerate(parts, 1):
        fn = f"{name}-{i}.svg"; open(f"{DIR}/{fn}", "w").write(p); files.append(f"/probak/hirubide/{fn}")
    mapping[f"/probak/hirubide/{name}.jpg"] = ",".join(files)
    os.remove(path)
    print(name, n, "zati")
for jf in glob.glob(f"{DATA}/*.json"):
    s = open(jf).read()
    for k, v in mapping.items(): s = s.replace(k, v)
    open(jf, "w").write(s)
