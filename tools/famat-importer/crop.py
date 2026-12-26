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
OCR_FIX = str.maketrans({'l': '1', 'I': '1', 'O': '0', 'o': '0', 'S': '5'})
# choices with nothing after the letters: the equations were lost when the test was converted to PDF
EMPTY_CHOICES = re.compile(r'(^|\n)\s*\(?A[.)]\s*\(?B[.)]\s*\(?C[.)]\s*\(?D[.)]', re.I)
CHOICE_E = re.compile(r'(\(E\)|\bE[.):]|\bNOTA\b|None of (the|these))', re.I)
HEADER_WORDS = re.compile(r'famat|individual|regional|invitational|state|algebra|geometry|precalc|calculus|statistics|'
                          r'theta|alpha|\bmu\b|test|january|february|march|april|november|page|nota|none of|answer|'
                          r'calculator|good luck|directions|select', re.I)


# a row of answer choices ("a. 4x - 5y = 30   b. ...   e. NOTA"): never a running header, even with NOTA in it
CHOICE_ROW = re.compile(r'^\s*\(?[A-Ea-e]\s*[.)]\s')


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
        m = re.match(r'^[(\[]?([0-9lIoOS]{1,2})\s*[.):,]', t)
        if m:
            return re.sub(r'^[(\[]?[0-9lIoOS|]{1,2}', m.group(1).translate(OCR_FIX), t, count=1)
    return t


# in worked solutions, math like "(8, 0)." or a centred "2." step starts lines mid-page, so a second column there
# needs at least three lines that start like a numbered solution: "7. D", "12) The ..."
SOL_COL_ANCHOR = re.compile(r'^\s*\d{1,2}\s*[.)]\s+\S')


def columns(lines, W, solutions=False, scanned=False, team=False):
    """Left edges of text columns: 1 or 2. A second column needs several lines starting near mid-page."""
    if not lines: return [0.0]
    left = min(l[0] for l in lines)
    pat = SOL_COL_ANCHOR if solutions else ANCHOR
    mid = [l for l in lines if 0.40 * W < l[0] < 0.62 * W and pat.match(l[4])]
    num = lambda l: int(re.match(r'\D*(\d+)', l[4]).group(1)) if re.match(r'\D*(\d+)', l[4]) else 0
    if len(mid) >= (3 if solutions else 2) and not scanned:
        if team:
            # a list set in two columns inside a one-column question ("(2) a + b > 0    (4) ab > 0", "3. Range
            # 4. Standard deviation"): the right column of a real two-column page goes on from the left one
            lnums = [num(l) for l in lines if l[0] < 0.40 * W and pat.match(l[4])]
            # (the same numbers on both sides, from 1: questions on the left, answers on the right)
            if lnums and min(lnums) < min(num(l) for l in mid) <= max(lnums): return [left]
        return [left, min(l[0] for l in mid)]
    if len(mid) >= (3 if solutions else 2):
        # on a scan, the right column continues the left one: its numbers are distinct and larger (OCR reads stray
        # "1." and "5." off math and the column rule of a one-column scan)
        lnums = [num(l) for l in lines if l[0] < 0.40 * W and pat.match(l[4])]
        if lnums: mid = [l for l in mid if num(l) > min(lnums)]
        mnums = [num(l) for l in mid]
        if len(mid) >= (3 if solutions else 2) and len(set(mnums)) >= 0.8 * len(mnums):
            return [left, min(l[0] for l in mid)]
    return [left]


SOL_HEADING = re.compile(r'^\s*(?:question|problem|#)\s*(\d{1,2})\b\s*[.:)]?\s*', re.I)


def page_info(doc, pno, scanned_ok=True, doc_key='', solutions=False):
    page = doc[pno]
    W, H = page.rect.width, page.rect.height
    lines, scanned = page_lines(doc, pno, ocr=scanned_ok, doc_key=doc_key)
    lines = [(x0, y0, x1, y1, norm_num(t, scanned)) for x0, y0, x1, y1, t in lines]
    if scanned:
        # OCR specks and the column rule read as ";", "|", "i": they would set a column's left edge
        lines = [l for l in lines if len(re.findall(r'[A-Za-z0-9]', l[4])) >= 2 or re.match(r'\s*\d\s*[.)]', l[4])]
    if solutions:
        # Team solutions often head each one "Question 4" / "Problem 4:" / "#4": read those as "4."
        lines = [(x0, y0, x1, y1, SOL_HEADING.sub(r'\1. ', t, count=1)) for x0, y0, x1, y1, t in lines]
    # footer: short lines in the bottom 7% of the page
    body = [l for l in lines if not (l[1] > 0.93 * H and len(l[4].strip()) < 50)
            and not (l[1] > 0.80 * H and PAGE_NO.match(l[4]))]
    cols = columns(body, W, solutions, scanned)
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


def blank_runs(im, thresh=170):
    """Runs of pixel rows with no ink, as (top, bottom) in image rows."""
    g = im.convert('L')
    w, h = g.size
    data = g.load()
    runs, start = [], None
    for y in range(h):
        ink = any(data[x, y] < thresh for x in range(0, w, 2))
        if not ink and start is None: start = y
        if ink and start is not None: runs.append((start, y)); start = None
    if start is not None: runs.append((start, h))
    return runs


PROSE = re.compile(r'[A-Za-z]{3,}')


def pixel_cut(page, x0, x1, floor, y, scanned, lines=(), gap_pt=2.4, barriers=(), fallback=None):
    """Where the problem whose first line starts at y begins, in page points: the first blank gap of at least gap_pt
    going up from that line. Math set above the first line (the top of a matrix, a fraction's numerator, an
    integral's upper limit) touches it or nearly does, so it stays with its problem, while lines of text, including
    the previous problem's last line, are further apart. A line of words above y (from the text layer) is never
    pulled in, even when math on it hangs down close to y."""
    top = max(floor, y - 70)
    if y - top < 3: return y
    prose = [l[3] for l in lines if top < l[3] <= y + 1 and l[1] < y - 2 and len(PROSE.findall(l[4])) >= 2]
    # (or a short last line at the left edge, "75, then X + Y = D.")
    left = min((l[0] for l in lines), default=0)
    prose += [l[3] for l in lines if top < l[3] <= y + 1 and l[1] < y - 2 and l[0] < left + 6 and
              len(l[4].split()) >= 4 and PROSE.search(l[4]) and l[4].rstrip().endswith('.')]
    prose += [b for b in barriers if top < b <= y + 1]
    if prose: top = max(top, max(prose) - 2)
    if y - top < 3: return y
    # look a few points into the first line too, so the gap right above its letters counts as a gap
    y_look = y + 5
    im = render(page, pymupdf.Rect(x0, top, x1, y_look), scanned)
    scale = (y_look - top) / max(im.height, 1)
    need = gap_pt / scale
    runs = [(a, b) for a, b in blank_runs(im) if b - a >= need and b < im.height - 1]
    if not runs and fallback is not None:
        return fallback          # no clean gap: keep the caller's own estimate rather than cut through a line
    if not runs:
        if not prose: return top
        # no clean gap under the line of words: take the lowest blank row there is
        runs = [(a, b) for a, b in blank_runs(im) if b < im.height - 1] or [(0, 0)]
    a, b = runs[-1]
    return min(y, top + (a + b) / 2 * scale)


def strip_rules(im, thresh=170):
    """Drop separator rules (thin, wide lines) and the specks around them at the top and bottom of a crop."""
    if im is None: return None
    g = im.convert('L')
    W, H = g.size
    px = g.load()
    rows = [sum(1 for x in range(0, W, 2) if px[x, y] < thresh) * 2 for y in range(H)]
    bands, y = [], 0
    while y < H:
        if rows[y]:
            y0 = y
            while y < H and rows[y]: y += 1
            bands.append((y0, y, max(rows[y0:y])))
        else:
            y += 1
    def junk(b):
        # a rule (a few rows wider than half the crop, maybe with a tick mark hanging off it), a speck,
        # or a sliver cut off something above/below
        h, rs = b[1] - b[0], rows[b[0]:b[1]]
        rule = h <= 16 and sum(1 for r in rs if r > 0.5 * W) <= 4 and all(r > 0.5 * W or r < 0.1 * W for r in rs) \
            and b[2] > 0.5 * W
        return rule or h <= 2

    def speck(b, nxt):
        # a small mark well apart from the text (the last word of a line, "cost?", sits close to the line above)
        return b[2] < 0.03 * W and b[1] - b[0] <= 20 and abs(nxt - (b[1] if nxt > b[0] else b[0])) >= 10
    while len(bands) > 1 and (junk(bands[0]) or speck(bands[0], bands[1][0])): bands.pop(0)
    while len(bands) > 1 and (junk(bands[-1]) or speck(bands[-1], bands[-2][1])): bands.pop()
    if not bands: return None
    return trim(g.crop((0, max(0, bands[0][0] - 2), W, min(H, bands[-1][1] + 2))))


def strip_frame(im, thresh=170):
    """Take off the box some Team tests draw around each question: its sides run down the left and right edge of the
    crop, and its bottom (and the top of the next copy's box) lies below the text."""
    if im is None: return None
    g = im.convert('L')
    W, H = g.size
    px = g.load()
    edge = max(8, int(0.045 * W))
    def side(xs):
        # columns that are almost all ink over a long stretch
        out = []
        for x in xs:
            run = best = 0
            for y in range(H):
                run = run + 1 if px[x, y] < thresh else 0
                best = max(best, run)
            if best >= max(150, 0.6 * H): out.append(x)
        return out
    left, right = side(range(0, min(edge, W))), side(range(max(0, W - edge), W))
    if not left or not right: return im
    # only the page's own box, which is open at the top (its heading was cut off): not a table, or a box in a figure
    if side(range(max(left) + 6, min(right) - 6)): return im
    if any(sum(px[x, y] < thresh for x in range(0, W, 2)) * 2 > 0.7 * W for y in range(min(H, 12))): return im
    g = g.crop((max(left) + 2, 0, min(right) - 1, H))
    return trim(g)


def stitch(parts):
    w = max(p.width for p in parts); h = sum(p.height for p in parts)
    out = Image.new('L', (w, h), 255); y = 0
    for p in parts:
        out.paste(p, (0, y)); y += p.height
    return out


TEAM_HEADER = re.compile(r'famat|regional|invitational|statewide|convention|theta bowl|\bbowl\b|\bround\s*\d|mu alpha theta|\bteam\b|'
                         r'question\s*(#|no\.?)?\s*\d|\b(january|february|march|april|november)\b', re.I)


# "Buchholz Invitational March 2014   Algebra I Team Round Question 10", "2014 Mu Alpha Theta March Invitational - ..."
RUNNING_HEADER = re.compile(r'\b(invitational|regional|convention)\b.*\b(team|bowl)\b|\b(team|bowl)\b.*\b(invitational|regional|convention)\b', re.I)


# a bare "Question #13" below a question's text: a second copy of it follows
COPY_HEAD = re.compile(r'^\s*(question|problem)\s*(#|no\.?|number)?\s*:?\s*\d{1,2}\s*$', re.I)


def is_team_header(text):
    """A short running-header line of a FAMAT Team test, not a line of a question."""
    t = text.strip()
    # (a header with the contest on the left and "Algebra I Team Round Question 10" on the right is read as one line)
    if not TEAM_HEADER.search(t) or t.endswith(('?', ':')): return False
    # "Bowl   950 ounces": a row of a table about soup, not "Statistics Bowl"
    if re.match(r'bowl\s+\d', t, re.I): return False
    if len(t.split()) > (14 if RUNNING_HEADER.search(t) else 9): return False
    # "Question 2 Theta Bowl" opens a problem's page but is a header; "2. Find the team's ..." is a question
    if not ANCHOR.match(t): return True
    rest = re.sub(r'^\W*(question\s*)?(#|no\.?)?\s*\d{1,2}\W*', '', t, flags=re.I)
    return bool(re.search(r'famat|regional|invitational|statewide|convention|bowl|\bteam\b', rest, re.I))


def first_words(text):
    return re.sub(r'\W+', '', text.lower())[:40]


def crop_test(doc, p0, p1, doc_key='', ocr=True, stop_on_restart=True, solutions=False, pixel_bounds=False,
              heading=None):
    """Crop problems from 1-based pages p0..p1 (inclusive).
    solutions=True crops worked solutions instead: entries run on across pages whatever letters they mention, there
    are no shared setups, and when the numbering starts over at 1 (a solutions file that first repeats the test, or
    an answer grid above the worked solutions) everything before is thrown away, so the last numbered run wins.
    Returns (probs, info): probs {num: PIL image}; info has 'scanned', 'dubious' (nums whose crop may hold two
    problems) and 'end_page' (1-based page where the problems stopped, for combined test+solutions files).
    pixel_bounds=True (FAMAT Team): a problem is the full band between pixel gaps, not a stack of text lines, so math
    and drawings the text layer doesn't report stay in; the last problem on a page runs to the footer.
    heading(text): anchor lines that are only a heading ("Algebra II Team: Question #5") are left out of the crop.
    On-page copies (the same number and first line again) end the problem instead of being glued onto it."""
    probs, texts, parts, ptxt = {}, {}, [], []
    graphics = set()
    prefaces = {}         # problem number -> image of the shared setup it depends on      # problems whose region holds vector drawings or embedded images (math that is not text)
    cur, expected, dubious, scanned_any = None, 1, set(), False
    end_page = p1
    restarts = 0
    mc_test = not solutions and not pixel_bounds      # an Individual test: its problems end with answer choices

    def head_line(t):
        # (a Team question's last line can be alone at the top of a page: "D = the probability that Lu places in all
        # 4 tests" is not a header, though it says "tests")
        return HEADER_WORDS.search(t) and (not pixel_bounds or len(t.split()) <= 9 or is_team_header(t))

    def flush():
        nonlocal parts, ptxt
        if cur is not None:
            ims = [t for t in (trim(x) for x in parts) if t]
            if pixel_bounds: ims = [t for t in (strip_rules(strip_frame(x)) for x in ims) if t]
            if ims and cur in prefaces: ims.insert(0, prefaces[cur])
            if ims:
                probs[cur] = stitch(ims); texts[cur] = '\n'.join(ptxt)
        parts, ptxt = [], []

    for pno in range(p0 - 1, p1):
        page, W, H, body, cols, scanned = page_info(doc, pno, ocr, doc_key, solutions)
        lines_all = page_lines(doc, pno, ocr=ocr, doc_key=doc_key)[0] if pixel_bounds and body else []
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
            elif pixel_bounds and n == expected - 1 and acc and acc[-1][2] == n and \
                    first_words(l[4]) == first_words(next(x[3][4] for x in cands if x[2] == n and x[1] == acc[-1][1])):
                acc.append((c, y, 0))     # a second copy of problem n: stop n here
        if stop_on_restart and expected > 6 and not acc and cur is not None and CHOICE_E.search(texts.get(cur, '') + ' '.join(ptxt)):
            # a page with no new problems after a finished last problem: the test is over (solutions follow)
            end_page = pno; break
        if stop_on_restart and expected > 6 and acc == [] and any(n == 1 for _, _, n, _ in cands):
            end_page = pno; break
        right = max(l[2] for l in body) + 6
        top_band = min(l[1] for l in body)

        def col_bounds(ci):
            if pixel_bounds and len(cols) == 1:
                return 18, W - 18     # full width: math and drawings sticking out of the text column stay in
            x0 = cols[ci] - 6
            x1 = (cols[ci + 1] - 6) if ci + 1 < len(cols) else right
            return x0, x1

        def lines_in(x0, x1, y0, y1):
            return [l for l in body if x0 - 2 <= l[0] < x1 and y0 - 1 <= l[1] < y1]

        def region(ci, y0, y1):
            x0, x1 = col_bounds(ci)
            ls = lines_in(x0, x1, y0, y1)
            if pixel_bounds:
                # running headers ("2014 FAMAT State Convention", "March Regional  Algebra II Team Question 11"):
                # skip them at the top, and stop at the first one after the problem's text (a copy follows)
                # (the page's own lines: running headers and repeated copies are not in body)
                started = False
                for l in sorted((l for l in lines_all if x0 - 2 <= l[0] < x1 and y0 - 1 <= l[1] < y1),
                                key=lambda l: l[1]):
                    if is_team_header(l[4]) or started and COPY_HEAD.match(l[4]):
                        if started:
                            y1 = l[1] - 2; break
                        y0 = max(y0, l[3] + 1)
                    else:
                        started = True
                # a second copy of the question with no header between: cut where the copy starts
                own = sorted((l for l in lines_all if x0 - 2 <= l[0] < x1 and y0 - 1 <= l[1] < y1), key=lambda l: l[1])
                # (two or more lines repeated at the same distance: parts A and B can share one line of wording)
                seen, again = {}, []
                for l in own:
                    k = re.sub(r'\W+', '', l[4]).lower()
                    if len(l[4].split()) < 5: continue
                    if k in seen: again.append((l[1] - seen[k][1], l[1] - (seen[k][1] - own[0][1]) - 2, k))
                    else: seen[k] = l
                first = next(iter(seen), None)
                for d, cut, k in again:
                    if cut > y0 + 10 and (k == first or sum(abs(d - e) < 3 for e, _, _ in again) > 1):
                        y1 = min(y1, cut); break
                ls = lines_in(x0, x1, y0, y1)
                if not ls: return None, ''
            if scanned and not pixel_bounds:
                if not ls: return None, ''
                y1 = min(y1, max(l[3] for l in ls) + 6)
            return pymupdf.Rect(x0, max(0, y0), x1, min(H, y1)), '\n'.join(l[4] for l in ls)

        bottom = max(l[3] for l in body) + 8
        if pixel_bounds:
            # down to the footer (drawings and math below the last text line stay in); trimming drops the blank space
            # (a page number or footer well below the text; a lone "2" or "0" of a limit is not one)
            foot = [l[1] for l in lines_all if l[1] > bottom + 4 and l[1] > 0.85 * H and l not in body]
            bottom = min(foot) - 2 if foot else 0.95 * H
        heads_top = [l[3] for l in body if l[1] < top_band + 0.10 * H and head_line(l[4]) and
                     not ANCHOR.match(l[4]) and not (mc_test and CHOICE_ROW.match(l[4]))]
        floor0 = max(heads_top) + 1 if heads_top else 0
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
                       if not (l[1] < top_band + 0.10 * H and head_line(l[4]) and
                               not (mc_test and CHOICE_ROW.match(l[4])))]
                if pre:
                    y0 = min(l[1] for l in pre) - 3
                    y1 = first_y - 3
                    if pixel_bounds:
                        y0 = max(floor0, y0 - 20)
                        if col_acc: y1 = pixel_cut(page, *col_bounds(ci), y0, first_y, scanned, body)
                    r, t = region(ci, y0, y1)
                    if r: parts.append(render(page, r, scanned)); ptxt.append(t); note_gfx(r)
            x0c, x1c = col_bounds(ci)

            def top_of(y):
                # math set above the anchor's baseline (a fraction's numerator, the top rows of a matrix) belongs to the
                # problem that starts at y: take lines right of the number that sit just above, chaining upward
                # (in solutions, lines sit closer together: only take a piece that overlaps the number's own row,
                # or the previous solution's last line gets pulled in)
                top = y
                # (on a test, not the pieces of the answer-choice row above: denominators hanging below it)
                rows = [(l[1], l[3]) for l in lines_in(x0c, x1c, y - 80, y) if mc_test and l[1] < y - 2 and
                        (CHOICE_ROW.match(l[4]) or CHOICE_E.search(l[4]))]
                for _ in range(1 if solutions else 4):
                    above = [l[1] for l in lines_in(x0c, x1c, top - 40, top)
                             if l[3] > top - (-2 if solutions else 6) and l[0] > x0c + 30 and not ANCHOR.match(l[4]) and not CHOICE_E.search(l[4])
                             and not any(l[1] < r1 and l[3] > r0 for r0, r1 in rows)]
                    if not above or min(above) >= top or min(above) < y - 45: break
                    top = min(above)
                return top

            def anchor_line(y):
                # the line of the anchor at y; of several pieces on one row ("January   Calculus   Question #1"), the heading
                row = [l for l in body if l[1] == y]
                return next((l for l in row if heading and heading(l[4])), row[0] if row else None)

            def start_of(i):
                """Top of problem i in this column, in points."""
                y = col_acc[i][1]
                if not pixel_bounds:
                    t = top_of(y) - 3
                    if scanned: return t
                    # text PDFs: the text layer's boxes can sit below the ink of a numerator, an exponent or the top
                    # row of a piecewise function, so go up from there to the first blank pixel gap; never past a
                    # line starting at the column's left edge (the previous problem's last line)
                    floor = floor0 if i == 0 else col_acc[i - 1][1] + 4
                    # a choice row right above the number (touching its line, so the gap search would pull it in)
                    # belongs to the problem before
                    ch = [l[3] for l in body if x0c - 2 <= l[0] < x1c and l[1] < y - 2 and l[3] <= y + 4 and
                          (CHOICE_ROW.match(l[4]) or CHOICE_E.search(l[4]))]
                    if mc_test and ch: floor = max(floor, max(ch)); t = max(t, min(floor, y))
                    # nor past a row of answer choices (indented "a. 16 liters   b. 30 liters ...", or the "NOTA" of a
                    # wrapped one): the problem above ends there
                    # (on a test, only lines of this column: the other column's lines are not the problem above)
                    bars = [l[3] for l in body if l[3] <= t + 1 and l[1] < t - 2 and
                            (l[0] < x0c + 25 and not mc_test or mc_test and x0c - 2 <= l[0] < x1c and
                             (l[0] < x0c + 25 or CHOICE_ROW.match(l[4]) or CHOICE_E.search(l[4])))]
                    return min(t, pixel_cut(page, x0c, x1c, max(floor, t - 25), t, False, barriers=bars, fallback=t))
                line = anchor_line(y)
                if heading and line and heading(line[4]):
                    return y        # a heading line: the cut is above it, the crop starts below it (see y0)
                floor = floor0 if i == 0 else col_acc[i - 1][1] + 4
                return pixel_cut(page, x0c, x1c, floor, y, scanned, body)

            for i, (c, y, n) in enumerate(col_acc):
                flush()
                if n == 0:
                    cur = None; continue
                cur = n
                y_end = start_of(i + 1) if i + 1 < len(col_acc) else bottom
                y0 = start_of(i)
                line = anchor_line(y)
                if pixel_bounds and heading and line and heading(line[4]):
                    y0 = line[3] + 1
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
