"""Hirubideko .docx probak → aplikazioaren JSON formatua (irakurmena + entzumena, proba bakoitzeko)."""
import json, os, re, sys, glob, hashlib
import docx
from docx.oxml.ns import qn

SRC = sys.argv[1] if len(sys.argv) > 1 else "probak/docx"
OUT = "src/data/probak"
IMGDIR = "public/probak/hirubide"
os.makedirs(OUT, exist_ok=True); os.makedirs(IMGDIR, exist_ok=True)

DIM_KEYS = [("hautat", "LITERALA"), ("selecc", "LITERALA"), ("osotasun", "GLOBALA"), ("global", "GLOBALA"),
            ("ondorioz", "INFERENTZIALA"), ("infer", "INFERENTZIALA"), ("kritik", "KRITIKOA"), ("crític", "KRITIKOA"), ("critic", "KRITIKOA")]
def dim_of(s):
    s = s.lower()
    for k, v in DIM_KEYS:
        if k in s: return v
    return None

def blocks(path, tag):
    d = docx.Document(path)
    rels = d.part.rels
    n = 0
    for el in d.element.body.iterchildren():
        if el.tag == qn("w:p"):
            p = docx.text.paragraph.Paragraph(el, d)
            imgs = []
            for blip in el.findall(".//" + qn("a:blip")):
                rid = blip.get(qn("r:embed"))
                if rid and rid in rels:
                    data = rels[rid].target_part.blob
                    n += 1
                    name = f"{tag}-{n}.jpg"
                    from PIL import Image; import io
                    im = Image.open(io.BytesIO(data))
                    if im.mode in ("RGBA", "LA", "P"):
                        im = im.convert("RGBA"); bg = Image.new("RGB", im.size, "white"); bg.paste(im, mask=im.split()[-1]); im = bg
                    else:
                        im = im.convert("RGB")
                    if im.width > 1600: im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
                    im.save(os.path.join(IMGDIR, name), quality=85)
                    imgs.append(name)
            yield ("p", p.style.name if p.style is not None else "", p.text.strip(), imgs)
        elif el.tag == qn("w:tbl"):
            t = docx.table.Table(el, d)
            rows = []
            for r in t.rows:
                cells = []
                prev = None
                for c in r.cells:
                    if c._tc is prev: continue
                    prev = c._tc
                    cells.append(c.text.strip())
                rows.append(cells)
            yield ("t", rows)

def is_heading(style): return style.startswith("Heading") or style == "Title"

Q_RE = re.compile(r"^\*{0,2}([IE])(\d+)\*{0,2}\.?\s+(.*)$", re.S)
OPT_RE = re.compile(r"^([A-D])\)\s*(.*)$", re.S)

def parse(path):
    base = os.path.basename(path)
    m = re.match(r"DBH(\d)_(EUS|CAS)", base)
    grade, lang = int(m.group(1)), {"EUS": "eu", "CAS": "es"}[m.group(2)]
    tag = f"dbh{grade}-{lang}"
    sec = None  # R, L, W, G
    R = {"passages": [], "questions": []}
    L = {"audios": [], "questions": []}
    cur_passage = None; in_questions = False
    cur_q = None
    guide_tables = []; transcripts = {}; cur_tr = None; guide_h = None
    notes = []
    for b in blocks(path, tag):
        if b[0] == "p":
            _, style, text, imgs = b
            up = text.upper()
            if style == "Title" and ("GIDA" in up or "GUÍA" in up):
                sec = "G"; cur_tr = None; continue
            if sec != "G" and is_heading(style) and up in ("IRAKURMENA", "COMPRENSIÓN LECTORA"):
                sec = "R"; continue
            if sec != "G" and is_heading(style) and up in ("ENTZUMENA", "COMPRENSIÓN ORAL"):
                sec = "L"; cur_q = None; continue
            if sec != "G" and is_heading(style) and up in ("IDAZMENA", "EXPRESIÓN ESCRITA"):
                sec = "W"; cur_q = None; continue
            if sec in ("R", "L"):
                qm = Q_RE.match(text)
                om = OPT_RE.match(text)
                if qm and not is_heading(style):
                    cur_q = {"id": qm.group(1) + qm.group(2), "prompt": qm.group(3).strip(), "options": [],
                             "passage": (len(R["passages"]) - 1) if sec == "R" else (len(L["audios"]) - 1)}
                    (R if sec == "R" else L)["questions"].append(cur_q)
                    if sec == "R": in_questions = True
                    continue
                if om and cur_q is not None:
                    cur_q["options"].append({"id": om.group(1).lower(), "text": om.group(2).strip()})
                    continue
                if is_heading(style):
                    if not text: continue
                    if re.match(r"^(galderak|preguntas)", text, re.I):
                        in_questions = True; cur_q = None; continue
                    if sec == "L":
                        L["audios"].append({"title": text}); cur_q = None; continue
                    # irakurmena: testu berria ala azpititulua?
                    if cur_passage is None or in_questions:
                        cur_passage = {"title": text, "lines": []}; R["passages"].append(cur_passage); in_questions = False; cur_q = None
                    else:
                        cur_passage["lines"].append("## " + text)
                    continue
                if re.fullmatch(r"[_\s]*", text) and not imgs:
                    continue
                if sec == "R" and cur_passage is not None and not in_questions:
                    if text: cur_passage["lines"].append(text)
                    for im in imgs: cur_passage["lines"].append(f"[[irudia:/probak/hirubide/{im}|{cur_passage['title']}]]")
                    continue
                if cur_q is not None and text and not cur_q["options"]:
                    # galderaren jarraipena (adib. aipu bat)
                    cur_q["prompt"] += "\n" + text
                    continue
                if imgs: notes.append(f"{sec}: irudia testutik kanpo: {imgs}")
                continue
            if sec == "G":
                if is_heading(style) and text:
                    guide_h = text
                    tm = re.match(r"^(transkripzioa|transcripción)\s*·\s*(.*)$", text, re.I)
                    if tm:
                        cur_tr = tm.group(2).strip(); transcripts[cur_tr] = []; continue
                    if cur_tr is not None and style.startswith("Heading 2"):
                        transcripts[cur_tr].append("## " + text); continue
                    cur_tr = None
                    continue
                if cur_tr is not None and text:
                    transcripts[cur_tr].append(text)
        else:
            rows = b[1]
            if sec == "R" and cur_passage is not None and not in_questions:
                for r in rows: cur_passage["lines"].append(" | ".join(r))
            elif sec == "G":
                guide_tables.append((guide_h, rows))
    return grade, lang, tag, R, L, guide_tables, transcripts, notes

def key_from_tables(tables):
    key = {}; dims = {}; pts = {}
    for h, rows in tables:
        head = " ".join(rows[0]).lower()
        if re.search(r"\b(itema|ítem)\b", head):
            hdr = [c.lower() for c in rows[0]]
            ci_dim = next((i for i, c in enumerate(hdr) if "helburu" in c or "objetivo" in c), None)
            ci_pts = next((i for i, c in enumerate(hdr) if "puntu" in c or "punto" in c), None)
            for r in rows[1:]:
                if not r or not re.match(r"^[IE]\d+$", r[0].strip()): continue
                it = r[0].strip(); key[it] = r[1].strip() if len(r) > 1 else ""
                if ci_dim is not None and ci_dim < len(r) and dim_of(r[ci_dim]): dims[it] = dim_of(r[ci_dim])
                if ci_pts is not None and ci_pts < len(r): pts[it] = r[ci_pts]
        elif re.search(r"(ulermen[- ]helburu|objetivo de comprensión|objetivo)", head) and re.search(r"(item|ítem)", head):
            for r in rows[1:]:
                d = dim_of(r[0]) if r else None
                if not d: continue
                for cell in r[1:]:
                    for a, b2, c in re.findall(r"([IE])(\d+)(?:\s*[–-]\s*[IE]?(\d+))?", cell):
                        if c:
                            for k in range(int(b2), int(c) + 1): dims.setdefault(f"{a}{k}", d)
                        else:
                            dims.setdefault(f"{a}{b2}", d)
    return key, dims, pts

def letter(ans):
    m = re.match(r"^\s*([A-D])\s*(?:[.)·:]|\s·|\s|$)", ans)
    return m.group(1).lower() if m else None

def open_rubric(ans, lang):
    t = re.sub(r"\s+", " ", ans).strip()
    t = re.sub(r"\((Berria|Berrerabilia|EDtik egokitua|EDko itemetik egokitua|HABEko itemetik egokitua|PISAko itemetik egokitua|Nuevo|Reutilizado)[^)]*\)\s*$", "", t).strip()
    t = re.sub(r"\s*\((Berria|Berrerabilia|Egokitua|[^)]*egokitua|Nuevo|Reutilizado|Adaptado[^)]*)\)", "", t).strip()
    zero = None
    m0 = re.search(r"(?:^|\s)0\s*(?:puntu)?\s*[:.]\s*(.*)$", t)
    if m0: zero = m0.group(1).strip(); t = t[: m0.start()].strip()
    t = re.sub(r"^1\s*(puntu\.?|punto\.?|:)?\s*", "", t).strip()
    t = re.sub(r"^si\s+", "", t)
    t = t[:1].upper() + t[1:]
    model = None
    mm = re.search(r"(Adibidea|Adibideak|Ejemplos?|Ejemplo de hecho)\s*[:.]\s*(.*)$", t)
    if mm: model = re.sub(r"[«»“”]", "", mm.group(2)).strip().strip('"')
    one = t[: mm.start()].strip() if mm and mm.start() > 20 else t
    if not zero:
        zero = "Ez du irizpidea betetzen, ez dago lotuta edo hutsik dago." if lang == "eu" else "No cumple el criterio, no se relaciona o está en blanco."
    return {"1": one, "0": zero}, ({"1": model} if model else None)

# Gidetan DBH3 eta DBH4 euskarazko lehen testuen gakoak trukatuta daude (Graffitiak ↔ Gris): I1–I6 beste gidatik hartu
SWAP = {"dbh3-eu": "DBH4_EUS", "dbh4-eu": "DBH3_EUS"}

def build(path):
    grade, lang, tag, R, L, tables, transcripts, notes = parse(path)
    key, dims, pts = key_from_tables(tables)
    problems = list(notes)
    if tag in SWAP:
        other = glob.glob(f"{SRC}/{SWAP[tag]}*.docx")[0]
        okey, odims, _ = key_from_tables(parse(other)[5])
        for k in [f"I{i}" for i in range(1, 7)]:
            key[k] = okey[k]
            if k in odims: dims[k] = odims[k]
        problems.append("I1–I6: gakoa beste gidatik hartuta (gidetan trukatuta zeuden)")
    def mkq(q, passage_index):
        it = q["id"]
        d = dims.get(it)
        if not d: problems.append(f"{it}: ulermen-helbururik ez"); d = "LITERALA"
        ans = key.get(it, "")
        base = {"dimension": d, "prompt": q["prompt"]}
        if passage_index is not None and passage_index >= 0: base["passage"] = passage_index
        if q["options"]:
            l = letter(ans)
            if not l: problems.append(f"{it}: gakoa ez da aurkitu ({ans[:40]!r})"); l = "a"
            if l not in [o["id"] for o in q["options"]]: problems.append(f"{it}: gakoa {l} ez dago aukeretan")
            return {"type": "SINGLE_CHOICE", **base, "options": q["options"], "correctOptionId": l}
        if not ans: problems.append(f"{it}: irekiaren irizpiderik ez")
        rub, model = open_rubric(ans, lang)
        out = {"type": "OPEN", **base, "maxScore": 1, "rubric": rub}
        if model: out["modelAnswers"] = model
        return out
    tests = []
    # Irakurmena
    passages = [{"title": p["title"], "body": "\n".join(p["lines"]).strip()} for p in R["passages"]]
    rq = [mkq(q, q["passage"]) for q in R["questions"]]
    if len(passages) <= 1:
        for q in rq: q.pop("passage", None)
    titles = " · ".join(p["title"] for p in passages)
    rtitle = f"Hirubide · {titles}"
    tests.append({"title": rtitle, "description": ("Hirubide BHIko barne-proba diagnostikoa (2026-27). Galdera irekiak 0/1." if lang == "eu" else "Prueba diagnóstica interna de Hirubide BHI (2026-27). Preguntas abiertas 0/1."),
                  "stage": "DBH", "grade": grade, "language": lang, "skill": "IRAKURMENA",
                  "forms": {"A": {"passages": passages, "questions": rq}}})
    # Entzumena
    lp = []
    for a in L["audios"]:
        tr = None
        for k, v in transcripts.items():
            if k.lower().replace("-", "").replace(" ", "")[:12] == a["title"].lower().replace("-", "").replace(" ", "")[:12] or k.lower() in a["title"].lower() or a["title"].lower() in k.lower():
                tr = v
        if tr is None: problems.append(f"entzungaia '{a['title']}': transkripziorik ez")
        lp.append({"title": a["title"], "body": "\n".join(tr or ["Gidak ez du entzungai honen transkripziorik."]).strip()})
    lq = [mkq(q, q["passage"]) for q in L["questions"]]
    if len(lp) <= 1:
        for q in lq: q.pop("passage", None)
    ltitles = " · ".join(a["title"] for a in L["audios"])
    ltitle = f"Hirubide · {ltitles}"
    tests.append({"title": ltitle, "description": ("Hirubide BHIko barne-proba diagnostikoa (2026-27). Irakasleak audioa gelan jartzen du (bi aldiz)." if lang == "eu" else "Prueba diagnóstica interna de Hirubide BHI (2026-27). El profesorado reproduce el audio en clase (dos veces)."),
                  "stage": "DBH", "grade": grade, "language": lang, "skill": "ENTZUMENA",
                  "forms": {"A": {"passages": lp, "questions": lq}}})
    # Txostena
    used = set(q["id"] for q in R["questions"] + L["questions"])
    for it in key:
        if it not in used: problems.append(f"{it}: gakoan dago baina galdera ez da aurkitu")
    return tag, tests, problems, R, L

if __name__ == "__main__":
    report = []
    for path in sorted(glob.glob(SRC + "/*.docx")):
        tag, tests, problems, R, L = build(path)
        for t in tests:
            fn = f"{OUT}/hirubide-{tag}-{'irakurmena' if t['skill']=='IRAKURMENA' else 'entzumena'}.json"
            json.dump(t, open(fn, "w"), ensure_ascii=False, indent=1)
        report.append(f"== {tag}: irakurmena {len(R['passages'])} testu / {len(R['questions'])} galdera; entzumena {len(L['audios'])} audio / {len(L['questions'])} galdera")
        report += ["   ! " + p for p in problems]
    print("\n".join(report))
