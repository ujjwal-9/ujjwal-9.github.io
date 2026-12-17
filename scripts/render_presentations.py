# /// script
# requires-python = ">=3.11"
# dependencies = ["pymupdf>=1.26", "fonttools[woff]>=4.55", "pillow>=11"]
# ///
"""Build the five downloadable decks from the archived Google Slides PDFs and lesson notes."""
import io
import json
import re
import subprocess
from pathlib import Path

import pymupdf as pdf
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
NOTES = ROOT / "scripts/lessons"
W, H = 864, 486
Rect = pdf.Rect


def color(hex_value):
    return tuple(v / 255 for v in bytes.fromhex(hex_value))


PAPER, INK, RUST, MUTED, RULE = map(color, ("faf9f6", "282b26", "ac4524", "5f635c", "d8d6cc"))


def garamond(weight=450, style="normal"):
    path = ROOT / f"node_modules/@fontsource-variable/eb-garamond/files/eb-garamond-latin-wght-{style}.woff2"
    font = instantiateVariableFont(TTFont(path), {"wght": weight})
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    return pdf.Font(fontbuffer=data.getvalue())


BODY, DISPLAY, ITALIC = garamond(), garamond(510), garamond(450, "italic")
MARK = pdf.open("pdf", pdf.open("svg", (PUBLIC / "mark.svg").read_bytes()).convert_to_pdf())


def line(page, x, y, text, size, font=BODY, ink=INK, limit=772):
    width = font.text_length(text, fontsize=size)
    size *= min(1, limit / width)
    writer = pdf.TextWriter(page.rect)
    writer.append((x, y), text, font=font, fontsize=size)
    writer.write_text(page, color=ink)
    return Rect(x, y - size, x + min(width, limit), y + 4)


def flow(page, box, paragraphs, size, font=BODY, ink=INK, numbered=False, center=False):
    """Fit whole paragraphs together. Refuse overflow instead of discarding lines."""
    gap = 0.9
    while size >= 12:
        rows = []
        for paragraph in paragraphs:
            lines = []
            for word in paragraph.split():
                if lines and font.text_length(lines[-1] + ' ' + word, fontsize=size) <= box.width:
                    lines[-1] += " " + word
                else:
                    lines.append(word)
            rows.append(lines)
        height = (sum(map(len, rows)) * 1.21 + gap * (len(rows) - 1)) * size
        if height <= box.height:
            break
        size -= 0.5
    else:
        raise ValueError(f"Text would overflow on page {page.number+1}: {paragraphs}")
    y = box.y0 + size * .86 + ((box.height - height) / 2 if center else 0)
    for number, lines in enumerate(rows, 1):
        if numbered:
            line(page, box.x0 - 33, y, f"{number:02}", size * .87, ITALIC, RUST)
        for row in lines:
            line(page, box.x0, y, row, size, font, ink, box.width)
            y += size * 1.21
        y += size * gap


def frame(out, deck, total, reference, url=None):
    page = out.new_page(width=W, height=H)
    page.draw_rect(page.rect, fill=PAPER, color=None)
    page.draw_line((46, 439), (818, 439), color=RULE, width=.7)
    page.show_pdf_page(Rect(46, 452, 78, 471), MARK)
    line(page, 88, 466, "Ujjwal Upadhyay", 14, DISPLAY)
    label = "ujjwal9.com"
    link = line(page, 203, 466, label, 13, BODY, MUTED)
    page.insert_link(dict(kind=pdf.LINK_URI, **{"from": link}, uri="https://ujjwal9.com"))
    if deck == "ASPECTS":
        line(page, 314, 466, "For imaging education only. Do not use for treatment decisions.", 12, ITALIC, MUTED)
    if url:
        link = line(page, 674, 466, "Read source", 13, BODY, RUST)
        page.insert_link(dict(kind=pdf.LINK_URI, **{"from": link}, uri=url))
    line(page, 770, 466, f"{page.number + 1:02}  /  {total}", 14, DISPLAY)
    line(page, 46, 38, deck + "     /     " + reference, 15, ITALIC, RUST)
    return page


def figure_bounds(page, deck, n):
    # Preserve the native figure layer, including clipped scan panels and vector callouts.
    # These five exports all draw a solid background first, then images via XObjects.
    data = page.read_contents()
    if not re.search(rb'h\s+f\*', data):
        raise ValueError("Unexpected PDF background")
    data = data.replace(b'\nf*\n', b'\nn\n', 1)
    if deck == "byol" and n in (12, 13, 14):
        # Keep small labels tied to the diagram. Remove the old page title.
        data = re.sub(rb'BT\b.*?\bET\b', b'', data, count=1, flags=re.S)
    else:
        data = re.sub(rb'BT\b.*?\bET\b', b'', data, flags=re.S)
    xref = page.parent.get_new_xref()
    page.parent.update_object(xref, '<<>>')
    page.parent.update_stream(xref, data)
    page.set_contents(xref)
    # Find the visible bounds after the PDF's own clipping paths. The rendered
    # pixels are used only to measure the box, never as a replacement for the art.
    pix = page.get_pixmap(alpha=True)
    bounds = Image.frombytes("RGBA", (pix.width, pix.height), pix.samples).getbbox()
    if not bounds:
        raise ValueError(f"Missing figure {deck} {n}")
    clip = Rect(bounds)
    if deck == 'aspects' and n == 12:
        clip.y1 = 350  # original white boxes behind timing labels
    # URL underlines and separators in these exports are vector strokes.
    if (deck, n) in {("byol", 24), ("byol", 25), ("vmnet", 17), ("deep-meta-handles", 5)}:
        clip = Rect()
        for image in page.get_image_info():
            clip |= Rect(image["bbox"])
    return clip


FIGURES = json.loads((NOTES / "figures.json").read_text())


# Vector typesetting for equations that were embedded as small screenshots.
FORMULAS = pdf.open(ROOT / "scripts/figures/equations.pdf")
EQUATIONS = {
    ("simsiam", 7): 0, ("simsiam", 9): 1, ("simsiam", 10): 2, ("simsiam", 11): 3,
    ("byol", 24): 4, ("deep-meta-handles", 12): 5, ("deep-meta-handles", 17): 6,
    ("vmnet", 22): 7, ("vmnet", 40): 8,
}


def formula_index(slug, n):
    key = ("simsiam", n - 26) if slug == "byol" and n > 26 else (slug, n)
    return EQUATIONS.get(key)


def paper_figure(slug, n):
    # BYOL concludes with the same twelve SimSiam lessons.
    key = f"simsiam/{n - 26}" if slug == "byol" and n > 26 else f"{slug}/{n}"
    return FIGURES.get(key)


def edema_comparison(page, paragraphs):
    """A schematic with the same seven cells in each panel, drawn as vector paths."""
    from math import cos, sin, pi

    water = color("c2dedf")
    outline = color("485f5a")
    fluid_ink = color("30676d")
    flow(page, Rect(46, 96, 818, 163), paragraphs, 18)
    for divider in (302, 562):
        page.draw_line((divider, 176), (divider, 370), color=RULE, width=.7)

    def centered(x, y, text, size, font, ink):
        left = x - font.text_length(text, fontsize=size) / 2
        line(page, left, y, text, size, font, ink)

    # Radius and spacing are illustrative. The blue area marks excess water.
    panels = [
        (172, "Normal tissue", "Resting cell size and spacing", 14, 39),
        (432, "Cytotoxic edema", "Water enters the cells", 19, 39),
        (692, "Vasogenic edema", "Fluid collects between cells", 14, 49),
    ]
    for index, (x, title, caption, radius, spacing) in enumerate(panels):
        y = 248
        if index == 2:
            page.draw_oval(Rect(x - 79, y - 62, x + 79, y + 62), color=None, fill=water)
        centers = [(x, y)] + [(x + spacing * cos(a * pi / 3), y + spacing * sin(a * pi / 3))
                              for a in range(6)]
        for cx, cy in centers:
            page.draw_circle((cx, cy), radius, color=outline, width=1.2,
                             fill=water if index == 1 else PAPER)
            page.draw_circle((cx - 1, cy + 1), 4, color=None, fill=outline)
        centered(x, 340, title, 22, DISPLAY, INK)
        centered(x, 364, caption, 16, BODY, fluid_ink if index else MUTED)
    page.draw_circle((53, 401), 5, color=fluid_ink, fill=water, width=.6)
    line(page, 65, 405, "Blue marks excess fluid.", 14, ITALIC, fluid_ink)
    timing = line(page, 221, 405, "Timing review", 13, BODY, RUST)
    page.insert_link({"kind": pdf.LINK_URI, "from": timing,
                      "uri": "https://pmc.ncbi.nlm.nih.gov/articles/PMC10607145/"})
    line(page, 342, 405, "Adapted from Sorby-Adams et al. (2017), Fig. 1, Int. J. Mol. Sci.", 13, ITALIC, MUTED)
    license_box = line(page, 729, 405, "CC BY 4.0", 13, BODY, RUST)
    page.insert_link({"kind": pdf.LINK_URI, "from": license_box,
                      "uri": "https://creativecommons.org/licenses/by/4.0/"})


def original_figure(page, source, slug, n, paragraphs, paper):
    if slug == "aspects" and n == 9:
        edema_comparison(page, paragraphs)
        return
    index = formula_index(slug, n)
    if index is not None:
        flow(page, Rect(46, 100, 818, 231), paragraphs, 19)
        # Set a common scale for short expressions and protect the long ones.
        width = min(772, FORMULAS[index].rect.width * 2.55)
        page.show_pdf_page(Rect((W-width)/2, 240, (W+width)/2, 418), FORMULAS, index)
        return
    original = source[n - 1]
    if paper and "companion" in paper:
        main = str(ROOT / paper["file"])
        other = str(ROOT / paper["companion"])
        if slug == "byol":
            flow(page, Rect(46, 100, 818, 167), paragraphs, 18)
            page.insert_image(Rect(46, 171, 339, 416), filename=other)
            page.insert_image(Rect(366, 171, 818, 416), filename=main)
        else:
            page.insert_image(Rect(46, 109, 464, 252), filename=main)
            page.insert_image(Rect(46, 269, 464, 413), filename=other)
            flow(page, Rect(504, 100, 818, 417), paragraphs, 20, center=True)
        return
    if paper:
        asset = ROOT / paper["file"]
        with Image.open(asset) as image:
            clip = Rect(0, 0, *image.size)
        def draw(box):
            page.insert_image(box, filename=str(asset))
    else:
        clip = figure_bounds(original, slug, n)
        def draw(box):
            page.show_pdf_page(box, source, n - 1, clip=clip)

    if clip.width / clip.height < 1.53 or sum(map(len, paragraphs)) > 280:
        draw(Rect(46, 104, 464, 413))
        flow(page, Rect(504, 100, 818, 417), paragraphs, 20, center=True)
    else:
        flow(page, Rect(46, 100, 818, 167), paragraphs, 18)
        draw(Rect(46, 169, 818, 423))


def example(page, lesson):
    line(page, 46, 78, lesson["title"], 33, DISPLAY)
    flow(page, Rect(46, 100, 818, 161), [lesson["intro"]], 19)
    art = ROOT / lesson["figure"]
    if art.suffix == ".svg":
        # Render SVG markers and patterns with the same library as the website.
        js = "require('sharp')(process.argv[1],{density:216}).resize(1500).png().toBuffer().then(b=>process.stdout.write(b))"
        data = subprocess.check_output(["node", "-e", js, str(art)], cwd=ROOT)
    else:
        data = art.read_bytes()
    page.insert_image(Rect(46, 162, 447, 357), stream=data)
    flow(page, Rect(46, 368, 447, 427), [lesson["caption"]], 14, ITALIC, MUTED)
    flow(page, Rect(506, 155, 818, 424), lesson["steps"], 17.5, numbered=True, center=True)


# First original page of each topic. Example insertions never change this index.
SECTIONS = {
    "aspects": {1: "Stroke imaging", 4: "Anatomy", 9: "Early changes", 11: "Case studies",
                22: "Interpretation", 24: "Reading practice", 31: "Historical context", 32: "Review"},
    "byol": {1: "Self-supervised learning", 2: "Contrastive methods", 5: "Motivation", 7: "Related work",
             10: "Training", 18: "Evaluation", 24: "Appendix", 26: "Self-supervised learning"},
    "simsiam": {1: "Self-supervised learning", 3: "Related methods", 5: "Stop-gradient",
                9: "Alternating optimization", 12: "Evaluation"},
    "deep-meta-handles": {1: "Shape deformation", 3: "Coordinates", 9: "Learned controls",
                          14: "Training", 19: "Mesh smoothing", 26: "Training losses", 28: "Evaluation"},
    "vmnet": {1: "Scene segmentation", 4: "Representations", 10: "Architecture",
              16: "Projection and attention", 20: "Mesh simplification", 25: "Evaluation",
              28: "DCM-Net", 30: "Class imbalance", 33: "Pruning", 37: "Evaluation", 41: "Results"},
}


def build(path):
    source = pdf.open(path)
    slug = path.stem.lower()
    label = "DeepMetaHandles" if slug == "deep-meta-handles" else path.stem
    notes = (NOTES / f"{slug}.txt").read_text().splitlines()
    if slug == "byol":
        notes += (NOTES / "simsiam.txt").read_text().splitlines()
    lessons = json.loads((NOTES / f"{slug}.json").read_text())
    assert len(notes) == len(source)
    out = pdf.open()
    total = len(notes) + len(lessons)
    contents = []
    original_pages = []
    for n, row in enumerate(notes, 1):
        title, *paragraphs = row.split("|")
        url = paragraphs.pop() if paragraphs[-1].startswith("https:") else None
        if (slug, n) == ("byol", 26):
            label = "SimSiam"
        if (slug, n) == ("vmnet", 30):
            label = "Self-Damaging Contrastive Learning"
        chapters = SECTIONS["simsiam"] if slug == "byol" and n > 26 else SECTIONS[slug]
        index = n - 26 if slug == "byol" and n > 26 else n
        section = chapters[max(start for start in chapters if start <= index)]
        paper = paper_figure(slug, n)
        page = frame(out, label, total, section, paper["source"] if paper else url)
        original_pages.append(page.number)
        contents.append([1, title, page.number + 1])
        if source[n - 1].get_image_info():
            line(page, 46, 78, title, 33, DISPLAY)
            original_figure(page, source, slug, n, paragraphs, paper)
        elif slug == "deep-meta-handles" and n == 1:
            line(page, 46, 150, title, 53, DISPLAY)
            line(page, 46, 193, paragraphs[0], 26, ITALIC, RUST)
            flow(page, Rect(46, 255, 711, 414), paragraphs[1:], 21)
        elif len(paragraphs) == 1:
            line(page, 46, 228, title, 59, DISPLAY)
            line(page, 48, 274, paragraphs[0], 28, ITALIC, RUST)
        else:
            line(page, 46, 95, title, 38, DISPLAY)
            flow(page, Rect(97, 124, 775, 409), paragraphs, 23, numbered=True, center=True)
        for lesson in lessons:
            if lesson["after"] == n:
                page = frame(out, label, total, "Worked example")
                contents.append([2, lesson["title"], page.number + 1])
                example(page, lesson)
    assert len(out) == total
    out.set_toc(contents)
    out.set_metadata({"title": notes[0].split("|")[0], "author": "Ujjwal Upadhyay"})
    out.subset_fonts()
    output = PUBLIC / "downloads" / (slug + ".pdf")
    out.save(output, garbage=4, deflate=True)
    # Check every page after serialization, including all original figure objects.
    with pdf.open(output) as check:
        assert len(check) == total == len(check.get_toc())
        for idx, new_idx in enumerate(original_pages):
            eq = formula_index(slug, idx + 1)
            if eq is not None:
                assert check[new_idx].get_xobjects() and not check[new_idx].get_image_info()
                continue
            if slug == "aspects" and idx == 8:
                diagram = check[new_idx]
                for label in ("Normal tissue", "Cytotoxic edema", "Vasogenic edema"):
                    assert label in diagram.get_text()
                assert not diagram.get_image_info() and len(diagram.get_drawings()) >= 42
                continue
            paper = paper_figure(slug, idx + 1)
            if paper:
                before = {pdf.Pixmap(str(ROOT / paper[key])).digest
                          for key in ("file", "companion") if key in paper}
            else:
                before = {img["digest"] for img in source[idx].get_image_info(hashes=True)}
            after = {img["digest"] for img in check[new_idx].get_image_info(hashes=True)}
            assert before <= after, (slug, idx + 1)
        for page in check:
            assert not re.search(r"[\ufffd\u2014]", page.get_text()), (slug, page.number + 1)
    print(f"{slug}: {len(source)} original lessons + {len(lessons)} examples = {total} pages")


if __name__ == "__main__":
    (PUBLIC / "downloads").mkdir(exist_ok=True)
    for path in sorted((PUBLIC / "assets/pdf").glob("*.pdf")):
        build(path)
