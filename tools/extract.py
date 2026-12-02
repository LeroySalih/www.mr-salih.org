import base64, gzip, json, pathlib, re, sys

SRC = pathlib.Path(sys.argv[1])   # the export file
OUT = pathlib.Path(sys.argv[2])   # a folder OUTSIDE the repo
NAMES = ["home", "about", "subjects", "projects", "contact"]
EXT = {"image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/svg+xml": "svg"}

def block(text, name):
    m = re.search(r'<script type="__bundler/%s">(.*?)</script>' % name, text, re.S)
    return json.loads(m.group(1))

def unpack(entry):
    raw = base64.b64decode(entry["data"])
    return gzip.decompress(raw) if entry.get("compressed") else raw

outer = SRC.read_text(encoding="utf-8")
pages, order = block(outer, "manifest"), block(outer, "page_order")
(OUT / "images").mkdir(parents=True, exist_ok=True)

for name, key in zip(NAMES, order):
    html = unpack(pages[key]).decode("utf-8")
    (OUT / f"{name}.html").write_text(html, encoding="utf-8")
    for uid, entry in block(html, "manifest").items():
        ext = EXT.get(entry["mime"])
        if ext:
            (OUT / "images" / f"{uid}.{ext}").write_bytes(unpack(entry))
    print(name, "ok")
