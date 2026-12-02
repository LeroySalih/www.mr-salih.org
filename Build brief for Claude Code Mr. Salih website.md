# Build brief for Claude Code: Mr. Salih website

Dec 2, 2026 · @Leroy

## Goal

Build the Mr. Salih personal website as a real, working site. It has five pages: Home, About, Subjects, Projects and Contact. The design is final. Match it closely. The HTML export in the `web-site` folder is the reference.

Do not change the design without asking. If a detail is not clear, read the extracted reference page first.

## Reference files

The file `Mr. Salih — Teacher of Technology.html` is the design reference. It is one bundled file. It holds five pages, in this order: Home, About, Subjects, Projects, Contact. Each page also holds its own images.

The pages and images are packed (gzip and base64). Unpack them first. Write the result to a folder outside the repo, for example `/tmp/ref`. Run:

`python3 extract.py "Mr. Salih — Teacher of Technology.html" /tmp/ref`

```python
# extract.py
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
```

The result is five page files (`home.html` to `contact.html`) and four images. Each page file is a bundle too. Its `__bundler/template` block holds the real page markup. Read that block for the exact layout, text and styles.

Rules for the reference:

- Use it to read layout, text, colours, sizes and spacing.
- Do not copy the runtime tags `x-dc`, `sc-for`, `sc-if` and `dc-import`. Rebuild them as normal code.
- Do not edit the export file. Do not save the extracted files in the repo.

## Pages and sections

All five pages share one header and one footer. Build each as one component. The header has the logo (letter S), the name, the nav and a "Download CV" button. The footer has three columns and a handwritten note: "Let's make something!".

| Page | Sections, top to bottom | Page-specific content |
| --- | --- | --- |
| Home | Hero; About Me card; Selected Projects; What I Teach; Quote band | Hero has the name, role, intro, two buttons, three round links, avatar, a handwritten note and a rotating "Design, Code, Make" badge. About Me has four stat tiles. Selected Projects shows 3 cards. What I Teach has 5 items. |
| About | Hero; My Journey; How I Teach; Skills & Tools | Hero has the coding avatar. Journey has 4 steps. How I Teach has 4 items. Skills has 11 pills. |
| Subjects | Hero; five subject blocks; Contact band | Hero has the subjects image and jump links. Blocks, in order: Maths, Design & Technology, Computer Science, ICT, Workshop & Making (dark block). Each block has 4 topic cards. |
| Projects | Hero; filter buttons; project cards | 5 cards: Kerf, DINO, AI Marking, Pop-in Observation Tool, MISBAH. Each card has a picture, a label, a title, a description and tags. |
| Contact | Hero; contact form; details card; "I can help with" card | Form fields: name, email, "I am a…" (select), message. |

Use the exact text from the reference pages. Do not rewrite it.

## Design tokens

Put these values in one place (CSS variables or a theme file). Do not repeat them in each component.

| Token | Value | Use |
| --- | --- | --- |
| Page background | #F7F6FD | Behind all pages |
| Text | #14123A | Headings and main text |
| Body text | #3D3B63 | Paragraphs |
| Muted text | #55537A | Small labels and card text |
| Primary purple | #6D3CE0 | Accent words, active filter, icons |
| Deep purple | #5B2FD1 | Links, active nav, outline buttons |
| Dark purple | #3F1FA3 | Link hover, quote band numbers |
| Button indigo | #4F46E5 | Main buttons |
| Card border | #E4E0F7 | White cards |
| Light purple | #F3EFFE | Tiles inside cards |
| Purple band | #E9E2FD | Quote band, skills band, CTA band |
| Footer navy | #16143A | Footer and dark subject block |
| Footer accent | #C9B8FF | Footer links, handwritten note |
| Subject colours | Blue #3B6FE0, green #1F9D57, violet #8B4FE8, amber #E8890C | Icon squares for subjects |

**Fonts** (Google Fonts):

- Fraunces 600 and 700: headings, large numbers.
- Inter 400, 500, 600 and 700: body text, buttons, nav.
- Caveat 500 and 600: handwritten notes.

**Size and shape:**

- Page content width: 1200px maximum, 32px side padding.
- Page title (h1): 84px on Home, 68px on other pages. Section title (h2): 40px to 44px. Body text: 15px to 18px.
- Corner radius: cards 20px to 28px, bands 32px, footer top 48px, buttons and pills fully round.
- Touch targets: 44px minimum.

**Responsive:** the design is fluid. Rows wrap and stack on a phone. Grids use auto-fit columns. Test at 390px, 768px and 1440px width.

## Behaviours

| Item | What it does | Build note |
| --- | --- | --- |
| Nav | Links to the five pages. The current page has a purple underline. | Set `aria-current="page"` on the current link. |
| Project filter (Home and Projects) | Buttons: All, Design & Technology, Web Apps, AI Tools. One is active. The cards change when you click. | Kerf is Design & Technology. DINO, Pop-in Observation Tool and MISBAH are Web Apps. AI Marking is AI Tools. "All" shows every card. Use `aria-pressed` on the buttons. |
| Subjects jump links | Buttons at the top of Subjects scroll to a block. | Ids: `maths`, `dt`, `cs`, `ict`, `workshop`. |
| Contact form | Today it only shows a "Thank you!" message and a "Send another message" button. It sends nothing. | Make it real. Add server-side checks, spam protection and an email service. Show clear error messages. |
| Rotating badge (Home) | The "Design, Code, Make" ring turns once in 24 seconds. | Stop it when `prefers-reduced-motion` is on. |
| Avatar edges | Avatars on Home and About fade softly at the edges (radial mask). | The Subjects image has no fade. It has 32px round corners and a soft shadow. |

These buttons and links have no target yet: Download CV, LinkedIn, GitHub and the project card arrows. Keep them as placeholders. Do not invent URLs.

## Assets

The extract script writes four images to `/tmp/ref/images`. Copy them into the site's public assets folder. Give them clear names. Keep the format (WebP).

| Extracted file | Suggested name | Used on | Alt text |
| --- | --- | --- | --- |
| `ff08c872-ff50-4146-94bb-9f401da42a87.webp` | `avatar-tablet-drill.webp` | Home hero; Home quote band (small round photo, no alt text) | Illustrated avatar of Mr. Salih holding a tablet with a technical drawing and a cordless drill |
| `25e6d8e1-4e69-4aa2-97d7-0ae923147885.webp` | `avatar-3d-printer.webp` | Home, What I Teach | Illustrated avatar of Mr. Salih using a 3D printer at a workbench |
| `f09fbd53-3e4c-42e3-9eb6-c47d3359d86a.webp` | `avatar-coding.webp` | About hero | Illustrated avatar of Mr. Salih writing Python code at his desk |
| `5be29b47-ae78-4c9e-bd29-50d1b056d7da.webp` | `subjects-hero.webp` | Subjects hero | Illustration of Maths, Design and Technology, and Computing: a blackboard with equations, a 3D printer and tools, and a computer with Python code |

The project card pictures (Kerf, DINO, AI Marking, Pop-in, MISBAH) are inline SVG drawings in the reference. Copy them as inline SVG. Do not use image files for them.

Fonts load from Google Fonts. For privacy and speed, you may self-host them. Keep the same weights.

## Placeholders and open questions

The owner must give these facts. Keep the placeholder text in the build until then. Do not guess.

- [ ] `[YOUR EMAIL]`: Contact page, footer on every page.
- [ ] `[YOUR LOCATION]`: Contact page, footer on every page.
- [ ] `[YEARS]`: About page, journey steps 1 (management consulting) and 3 (teaching).
- [ ] `[KEY STAGES]` and `[EXAM BOARD]`: Subjects page, Maths block. Also `[EXAM BOARD]` for Computer Science.
- [ ] URLs for: Download CV (file), LinkedIn, GitHub, and the link on each project card.
- [ ] Check the text of the topic cards and project descriptions. The designer wrote them. The owner did not review them.
- [ ] Decide if the Pop-in Observation Tool and MISBAH may be public. They are internal school systems.
- [ ] Check the title "Head of Technology" on Home and About.

**Questions for the build (ask the owner before you start):**

1. Which stack? The folder is a Node.js project. Options: plain HTML with a Node server, or a framework such as Next.js.
2. Where is the site hosted? The owner runs the domain mr-salih.org.
3. Which service sends the contact form email?

## Build steps and acceptance checks

1. Ask the owner the three build questions. Wait for the answers.
2. Run `extract.py`. Write the output outside the repo.
3. Set up the project, the design tokens and the fonts.
4. Build the shared header and footer.
5. Build the pages in this order: Home, About, Subjects, Projects, Contact.
6. Add the project filter and the Subjects jump links.
7. Make the contact form work on the server.
8. Compare each page with its reference page at 390px, 768px and 1440px width.

**The build is done when:**

- All five pages match the reference in layout, text, colours and fonts.
- The nav, filter buttons and jump links work.
- The contact form sends a real email and shows errors for wrong input.
- Every image has alt text. Every button is a real `button` or `a` element and works with the keyboard.
- Text contrast is at least 4.5:1.
- The badge stops turning when reduced motion is on.
- No placeholder text is hidden or changed without the owner's answer.
