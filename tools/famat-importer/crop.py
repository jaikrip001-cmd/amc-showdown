"""Crop the numbered problems of one FAMAT test (a page range of a merged PDF) into images.

Works the same way on text PDFs and on scans (lines come from OCR there): a problem starts at a line beginning
"N." / "N)" near a column's left edge and runs to the next accepted anchor in reading order. Anchors are accepted
only in sequence (1, 2, 3, ...), which throws out stray numbers in the problem text and the answer choices.
Two-column pages are handled: the left column is read first, then the right one.
"""
import re
import pymupdf
from PIL import Image
from lines import page_lines

DPI = 150
ANCHOR = re.compile(r'^\s*[(\[]?(\d{1,2})\s*[.):,]\s*(?!\d)')
OCR_FIX = str.maketrans({'l': '1', 'I': '1', '|': '1', 'O': '0', 'o': '0', 'S': '5'})
# choices with nothing after the letters: the equations were lost when the test was converted to PDF
EMPTY_CHOICES = re.compile(r'(^|\n)\s*\(?A[.)]\s*\(?B[.)]\s*\(?C[.)]\s*\(?D[.)]', re.I)
CHOICE_E = re.compile(r'(\(E\)|\bE[.):]|\bNOTA\b|None of (the|these))', re.I)
HEADER_WORDS = re.compile(r'famat|individual|regional|invitational|state|algebra|geometry|precalc|calculus|statistics|'
                          r'theta|alpha|\bmu\b|test|january|february|march|april|november|page|nota|none of|answer|'
                          r'calculator|good luck|directions|select', re.I)


PAGE_NO = re.compile(r'^\s*(page\s*:?\s*\d+(\s*of\s*\d+)?|-?\s*\d{1,2}\s*-?)\s*$', re.I)


SOL_HEAD = re.compile(r'^\s*(solutions?|answers?|answer key|key)\s*[:.]?\s*$', re.I)
PREFACE = re.compile(r'(following|this|the)\s+(information|data|table|graph|figure|diagram|passage|situation|scenario)'
                     r'.{0,60}?\b(questions?|problems?|#)\s*\d+|\b(use|for)\s+(the\s+)?(following|this).{0,40}?\b(questions?|problems?)\s*\d+'
                     r'|\bquestions?\s*\d+\s*(-|–|—|and|&|through|to)\s*\d+', re.I)


def preface_range(text, after):
    """Numbers of the problems a shared setup is for: "questions 9-10", "9 and 10", "9 through 12" (> after)."""
    m = re.search(r'(\d{1,2})\s*(?:-|–|—|and|&|through|to)\s*(\d{1,2})', text)
    if not m: return []
    a, b = int(m.group(1)), int(m.group(2))
    if not (after < a <= b <= a + 8): return []
    return list(range(a, b + 1))


def norm_num(text, scanned):
    t = text.lstrip()
    if scanned:
        m = re.match(r'^[(\[]?([0-9lIoOS|]{1,2})\s*[.):,]', t)
        if m:
            return re.sub(r'^[(\[]?[0-9lIoOS|]{1,2}', m.group(1).translate(OCR_FIX), t, count=1)
    return t


# in worked solutions, math like "(8, 0)." or a centred "2." step starts lines mid-page, so a second column there
# needs at least three lines that start like a numbered solution: "7. D", "12) The ..."
SOL_COL_ANCHOR = re.compile(r'^\s*\d{1,2}\s*[.)]\s+\S')


def columns(lines, W, solutions=False):
    """Left edges of text columns: 1 or 2. A second column needs several lines starting near mid-page."""
    if not lines: return [0.0]
    left = min(l[0] for l in lines)
    pat = SOL_COL_ANCHOR if solutions else ANCHOR
    mid = [l for l in lines if 0.40 * W < l[0] < 0.62 * W and pat.match(l[4])]
    if len(mid) >= (3 if solutions else 2):
        return [left, min(l[0] for l in mid)]
    return [left]


SOL_HEADING = re.compile(r'^\s*(?:question|problem|#)\s*(\d{1,2})\b\s*[.:)]?\s*', re.I)


def page_info(doc, pno, scanned_ok=True, doc_key='', solutions=False):
    page = doc[pno]
    W, H = page.rect.width, page.rect.height
    lines, scanned = page_lines(doc, pno, ocr=scanned_ok, doc_key=doc_key)
    lines = [(x0, y0, x1, y1, norm_num(t, scanned)) for x0, y0, x1, y1, t in lines]
    if solutions:
        # Team solutions often head each one "Question 4" / "Problem 4:" / "#4": read those as "4."
        lines = [(x0, y0, x1, y1, SOL_HEADING.sub(r'\1. ', t, count=1)) for x0, y0, x1, y1, t in lines]
    # footer: short lines in the bottom 7% of the page
    body = [l for l in lines if not (l[1] > 0.93 * H and len(l[4].strip()) < 50)
            and not (l[1] > 0.80 * H and PAGE_NO.match(l[4]))]
    cols = columns(body, W, solutions)
    return page, W, H, body, cols, scanned


def col_of(x, cols):
    c = 0
    for i, cx in enumerate(cols):
        if x >= cx - 8: c = i
    return c


def candidates(body, cols, W):
    out = []
    for l in body:
        m = ANCHOR.match(l[4])
        if not m: continue
        c = col_of(l[0], cols)
        if l[0] - cols[c] > 0.10 * W: continue
        out.append((c, l[1], int(m.group(1)), l))
    out.sort(key=lambda a: (a[0], a[1]))
    return out


def render(page, rect, scanned):
    pix = page.get_pixmap(clip=rect, dpi=DPI, colorspace=pymupdf.csGRAY)
    im = Image.frombytes('L', (pix.width, pix.height), pix.samples)
    return im


def trim(im, pad=8):
    g = im.convert('L')
    # treat light grey (scan noise, shading) as background
    mask = g.point(lambda v: 255 if v < 170 else 0)
    box = mask.getbbox()
    if not box: return None
    x0, y0, x1, y1 = box
    return g.crop((max(0, x0 - pad), max(0, y0 - pad), min(g.width, x1 + pad), min(g.height, y1 + pad)))


def stitch(parts):
    w = max(p.width for p in parts); h = sum(p.height for p in parts)
    out = Image.new('L', (w, h), 255); y = 0
    for p in parts:
        out.paste(p, (0, y)); y += p.height
    return out


def crop_test(doc, p0, p1, doc_key='', ocr=True, stop_on_restart=True, solutions=False):
    """Crop problems from 1-based pages p0..p1 (inclusive).
    solutions=True crops worked solutions instead: entries run on across pages whatever letters they mention, there
    are no shared setups, and when the numbering starts over at 1 (a solutions file that first repeats the test, or
    an answer grid above the worked solutions) everything before is thrown away, so the last numbered run wins.
    Returns (probs, info): probs {num: PIL image}; info has 'scanned', 'dubious' (nums whose crop may hold two
    problems) and 'end_page' (1-based page where the problems stopped, for combined test+solutions files)."""
    probs, texts, parts, ptxt = {}, {}, [], []
    graphics = set()
    prefaces = {}         # problem number -> image of the shared setup it depends on      # problems whose region holds vector drawings or embedded images (math that is not text)
    cur, expected, dubious, scanned_any = None, 1, set(), False
    end_page = p1
    restarts = 0

    def flush():
        nonlocal parts, ptxt
        if cur is not None:
            ims = [t for t in (trim(x) for x in parts) if t]
            if ims and cur in prefaces: ims.insert(0, prefaces[cur])
            if ims:
                probs[cur] = stitch(ims); texts[cur] = '\n'.join(ptxt)
        parts, ptxt = [], []

    for pno in range(p0 - 1, p1):
        page, W, H, body, cols, scanned = page_info(doc, pno, ocr, doc_key, solutions)
        scanned_any |= scanned
        if not body: continue
        cands = candidates(body, cols, W)
        # sequence filter (allow one missed anchor: the crop before it then holds two problems, so mark it dubious)
        acc = []
        for i, (c, y, n, l) in enumerate(cands):
            if solutions and n == 1 and expected > 3 and any(m == 2 for _, _, m, _ in cands[i + 1:]):
                # numbering starts over: drop the run so far (the test itself, or a bare answer grid)
                probs.clear(); texts.clear(); dubious.clear(); graphics.clear(); acc = []
                parts, ptxt, cur, expected = [], [], None, 1
                restarts += 1
            if n == expected:
                acc.append((c, y, n)); expected += 1
            elif n == expected + 1 and expected > 1:
                dubious.add(expected - 1); dubious.add(expected)
                acc.append((c, y, n)); expected += 2
        if stop_on_restart and expected > 6 and not acc and cur is not None and CHOICE_E.search(texts.get(cur, '') + ' '.join(ptxt)):
            # a page with no new problems after a finished last problem: the test is over (solutions follow)
            end_page = pno; break
        if stop_on_restart and expected > 6 and acc == [] and any(n == 1 for _, _, n, _ in cands):
            end_page = pno; break
        right = max(l[2] for l in body) + 6
        top_band = min(l[1] for l in body)

        def col_bounds(ci):
            x0 = cols[ci] - 6
            x1 = (cols[ci + 1] - 6) if ci + 1 < len(cols) else right
            return x0, x1

        def lines_in(x0, x1, y0, y1):
            return [l for l in body if x0 - 2 <= l[0] < x1 and y0 - 1 <= l[1] < y1]

        def region(ci, y0, y1):
            x0, x1 = col_bounds(ci)
            ls = lines_in(x0, x1, y0, y1)
            if scanned:
                if not ls: return None, ''
                y1 = min(y1, max(l[3] for l in ls) + 6)
            return pymupdf.Rect(x0, max(0, y0), x1, min(H, y1)), '\n'.join(l[4] for l in ls)

        bottom = max(l[3] for l in body) + 8
        if not scanned:
            gfx = [pymupdf.Rect(d['rect']) for d in page.get_drawings()] + \
                [pymupdf.Rect(i['bbox']) for i in page.get_image_info()]
        else:
            gfx = []

        def note_gfx(r):
            if r is not None and any(r.intersects(g) for g in gfx): graphics.add(cur)
        for ci in range(len(cols)):
            col_acc = [a for a in acc if a[0] == ci]
            first_y = col_acc[0][1] if col_acc else bottom
            # continuation of the open problem at the top of this column (skip header lines)
            if cur is not None and (solutions or not CHOICE_E.search('\n'.join(ptxt))) and not (pno == p0 - 1):
                x0, x1 = col_bounds(ci)
                pre = [l for l in lines_in(x0, x1, 0, first_y - 2)
                       if not (l[1] < top_band + 0.10 * H and HEADER_WORDS.search(l[4]))]
                if pre:
                    y0 = min(l[1] for l in pre) - 3
                    r, t = region(ci, y0, first_y - 3)
                    if r: parts.append(render(page, r, scanned)); ptxt.append(t); note_gfx(r)
            x0c, x1c = col_bounds(ci)

            def top_of(y):
                # math set above the anchor's baseline (a fraction's numerator, the top rows of a matrix) belongs to the
                # problem that starts at y: take lines right of the number that sit just above, chaining upward
                # (in solutions, lines sit closer together: only take a piece that overlaps the number's own row,
                # or the previous solution's last line gets pulled in)
                top = y
                for _ in range(1 if solutions else 4):
                    above = [l[1] for l in lines_in(x0c, x1c, top - 40, top)
                             if l[3] > top - (-2 if solutions else 6) and l[0] > x0c + 30 and not ANCHOR.match(l[4]) and not CHOICE_E.search(l[4])]
                    if not above or min(above) >= top or min(above) < y - 45: break
                    top = min(above)
                return top

            for i, (c, y, n) in enumerate(col_acc):
                flush()
                cur = n
                y_end = top_of(col_acc[i + 1][1]) - 3 if i + 1 < len(col_acc) else bottom
                y0 = top_of(y) - 3
                # in combined files the last problem is followed by the solutions heading: stop there
                heads = [l[1] for l in lines_in(x0c, x1c, y + 4, y_end) if SOL_HEAD.match(l[4])]
                if heads: y_end = heads[0] - 3
                # shared setup for a group of questions ("The following information is needed for questions 9-10")
                # sits between two problems: cut it off this one and give it to every problem it names
                pre = [l for l in lines_in(x0c, x1c, y + 4, y_end) if PREFACE.search(l[4])]
                rng = preface_range(pre[0][4], n) if pre and not solutions else []
                if rng:
                    yp = pre[0][1] - 3
                    r, t = region(ci, y0, yp)
                    if r: parts.append(render(page, r, scanned)); ptxt.append(t); note_gfx(r)
                    rp, tp = region(ci, yp, y_end)
                    if rp:
                        im = trim(render(page, rp, scanned))
                        if im:
                            for k in rng: prefaces[k] = im
                    continue
                r, t = region(ci, y0, y_end)
                if r: parts.append(render(page, r, scanned)); ptxt.append(t); note_gfx(r)
    flush()
    return probs, {'scanned': scanned_any, 'dubious': dubious, 'end_page': end_page, 'texts': texts,
                   'graphics': graphics, 'restarts': restarts}
