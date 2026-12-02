"""One-off helper: turn a reference page template (unpacked in /tmp/ref) into
static HTML fragments. Usage: python3 convert.py /tmp/ref OUT_DIR
Writes OUT_DIR/<page>.main.html, plus header/footer of each page for comparison.
Colour literals become CSS variables from public/css/tokens.css."""
import json, pathlib, re, sys

REF, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
VARS = {
 "#F7F6FD":"--bg","#14123A":"--text","#3D3B63":"--body","#55537A":"--muted",
 "#6D3CE0":"--primary","#5B2FD1":"--deep","#3F1FA3":"--dark","#4F46E5":"--indigo",
 "#E4E0F7":"--border","#F3EFFE":"--tile","#E9E2FD":"--band","#16143A":"--navy",
 "#C9B8FF":"--accent","#3B6FE0":"--blue","#1F9D57":"--green","#8B4FE8":"--violet",
 "#E8890C":"--amber","#FFFFFF":"--white",
}
def tokenise(s):
    for hexv, v in VARS.items():
        s = re.sub(re.escape(hexv), f"var({v})", s, flags=re.I)
    return s
def clean(s):
    s = re.sub(r'\s+sc-camel-view-box=', ' viewBox=', s)
    s = re.sub(r'\s+hint-placeholder-\w+="[^"]*"', '', s)
    s = s.replace("<br/>", "<br>")
    return tokenise(s)
IMG = {"ff08c872-ff50-4146-94bb-9f401da42a87":"avatar-tablet-drill","25e6d8e1-4e69-4aa2-97d7-0ae923147885":"avatar-3d-printer","f09fbd53-3e4c-42e3-9eb6-c47d3359d86a":"avatar-coding","5be29b47-ae78-4c9e-bd29-50d1b056d7da":"subjects-hero"}
LINKS = {"Main.dc.html":"/","About.dc.html":"/about","Subjects.dc.html":"/subjects","Projects.dc.html":"/projects","Contact.dc.html":"/contact"}
CAT = {"showKerf":"dt","showDino":"web","showMarking":"ai","showPopin":"web","showMisbah":"web"}
BTN = [("all","All"),("dt","Design &amp; Technology"),("web","Web Apps"),("ai","AI Tools")]
def static(s):
    for u,n in IMG.items(): s = s.replace(f'src="{u}"', f'src="/images/{n}.webp"')
    for a,b in LINKS.items(): s = s.replace(f'href="{a}"', f'href="{b}"')
    s = s.replace('href="#home"','href="/"')
    # filter buttons
    btns = "\n".join(f'        <button type="button" class="pill" data-filter="{k}" aria-pressed="{"true" if k=="all" else "false"}">{l}</button>' for k,l in BTN)
    s = re.sub(r'<sc-for list="\{\{ filters \}\}".*?</sc-for>', btns.strip(), s, flags=re.S)
    # cards
    for flag,cat in CAT.items():
        s = re.sub(r'<sc-if value="\{\{ %s \}\}">\s*<article' % flag, f'<article data-category="{cat}"', s)
    s = re.sub(r'</article>\s*</sc-if>', '</article>', s)
    s = s.replace('role="group" aria-label="Filter projects"','role="group" aria-label="Filter projects" data-filter-group')
    return s
for name in ["home","about","subjects","projects","contact"]:
    t = (REF/f"{name}.html").read_text()
    tpl = json.loads(re.search(r'<script type="__bundler/template">(.*?)</script>', t, re.S).group(1))
    tpl = re.sub(r'data:[a-z]+/[a-z+.-]+;base64,[A-Za-z0-9+/=]{100,}', 'DATAURI', tpl)
    body = tpl[tpl.index("<x-dc>")+6 : tpl.index("</x-dc>")]
    body = re.sub(r'<helmet>.*?</helmet>', '', body, flags=re.S)
    body = clean(body)
    hdr = re.search(r'<header.*?</header>', body, re.S).group(0)
    ftr = re.search(r'<footer.*?</footer>', body, re.S).group(0)
    body = static(body)
    main = body.replace(hdr, '<!--@header-->').replace(ftr, '<!--@footer-->')
    (OUT/f"{name}.main.html").write_text(main)
    (OUT/f"{name}.header.html").write_text(hdr)
    (OUT/f"{name}.footer.html").write_text(ftr)
    print(name, len(main))
