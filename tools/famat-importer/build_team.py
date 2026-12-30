"""Build the FAMAT Team question bank (team.idx + images/<id>.png) for Team Raid, from the merged FAMAT PDFs.

Reuses the Individual importer's line reader and cropper (lines.py, crop.py) with a "Question N" anchor.
A FAMAT Team question usually defines parts A, B, C (and often D) and may combine them ("Find (A+C)B").
For each question this keeps:
  parts  {A, B, C, D}: per-part answers, read from the solutions / answer key where they are written "A = 11"
  ans    the final answer: the value on a question's numbered line of an answer list or worked solution
         ("1.  46"), or "The answer is 46" in a solution; forms that agree ("2.25 or 9/4") are all accepted
Only plain numbers, roots and pi are kept (integers, decimals, one-line fractions, 5√2, 3π, tuples), because a
wrong key would mark right answers wrong: a value with a fraction bar or root sign over it (half of a stacked fraction)
is dropped. Values read by OCR from scans are kept only when two key documents agree.
When the question text says "Find <formula in A-D>" and both the parts and the final answer are known, the parts
must reproduce the final answer, or they are dropped.

Usage:  FAMAT_DIR=/path/to/FAMAT_Merged python3 build_team.py OUTDIR [Division,Division...]
Then:   mkdir -p data/famat/images && cp OUTDIR/team.idx data/famat/ && cp OUTDIR/images/famatteam-* data/famat/images/
        (team.idx is written when every division is built; a run limited to some divisions writes team-<divs>.json)
Needs:  pip install pymupdf pillow, and tesseract for scanned pages (FAMAT_OCR=0 skips scans).
"""
import glob, json, os, re, sys
from collections import Counter, defaultdict
from fractions import Fraction
from multiprocessing import Pool
import pymupdf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crop
from build_famat import read_map, division_name, slug, save_png, SRC, OCR
from keys import reading_order
import lines
from lines import page_lines

OUT = sys.argv[1] if len(sys.argv) > 1 else 'famat-team-out'
ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
MAX_H = 2200          # px at 150 dpi; Team questions run longer than Individual ones
PARTS = 'ABCD'
# tests whose page layout the cropper gets wrong (pieces of other questions end up in the crops)
# (T1905: two tests are interleaved in the file and the key numbers neither of them)
SKIP_TESTS = {'T1791', 'T1905'}

# questions dropped after a check by eye: the equations or the figure are missing from the PDF itself ("Let A = ",
# "Find ."), only a heading is left, part of the text is cut off, or the page also shows the answers
KNOWN_BAD = {f'T{t}-{n:02d}' for t, ns in {
    2019: [5, 10], 2025: [13], 2318: [2, 12], 2501: [14], 2549: [11], 2552: [10], 2693: [7, 12], 2810: [14], 2912: [6], 2916: [2],
    2910: [1, 3, 4, 6, 9, 11], 2943: [9], 2951: [5], 3015: [1, 2, 5, 8], 3022: [4], 3078: [15], 3093: [2], 3149: [4, 5, 6, 7, 9, 11, 15],
    3180: [1, 2, 4, 5, 6, 7, 10, 12, 13, 14, 15], 3190: [9], 3268: [11], 3313: [5], 3562: [13], 3617: [10],
    1426: [4], 1650: [5], 1736: [12], 367: [1]}.items() for n in ns}
# crops that need one more cut, in pixel rows: T3700 #14 has the test's whole answer table under it ("ABCD ="), and
# T2318 #3 starts with the end of #2
KNOWN_CUT = {'T3700-14': (0, 128), 'T2318-03': (148, None)}
# questions cut from the page by hand: page of the merged test file and top and bottom in points. T3470 puts a picture
# cover above every question, and T3067 #10 has blank space between its text and its table
KNOWN_BOX = {f'T3470-{n:02d}': (1364 + 2 * n, 74, 412) for n in (1, 2, 3, 4, 9, 13, 14)}
KNOWN_BOX['T3067-10'] = (939, 80, 239)
# the figure of T3063 #4 starts beside #3 on the condensed test, so its top was cut off: use the question's own page
KNOWN_BOX['T3063-04'] = (956, 100, 300)
# answers the key leaves as powers ("A: 3^8 5", "B: 2^2 3^2 7", "C: 3^17"), worked out
KNOWN_KEY = {'T3691-12': {'ans': None, 'parts': {'A': '32805', 'B': '252', 'C': '129140163', 'D': '250'}}}


class TeamAnchor:
    """'QUESTION #3', 'Question 3', 'Question No. 3', '#3' or '3.' / '3)' at a line start. group(1) is the number."""
    RE = re.compile(r'^\s*(?:(?:ques(?:ti|\S)on|problem|prob\.?)\s*(?:#|no\.?|number)?\s*:?\s*(\d{1,2})\b|#\s*(\d{1,2})\b|'
                    r'team\s*(?:#|no\.?)?\s*(\d{1,2})\s*$|'
                    r'[(\[]?(\d{1,2})\s*[.):,]\s*(?!\d))', re.I)

    class M:
        def __init__(self, m, num=None): self.m, self.num = m, num
        def group(self, i=0):
            if i != 1: return self.m.group(i)
            return self.num or next(g for g in self.m.groups() if g)

    PREFIXED = re.compile(r'^(.{3,200}?)\s(?:ques(?:ti|\S)on|problem)\s*(?:#|no\.?|number)?\s*:?\s*(\d{1,2})\b', re.I)

    def match(self, s):
        m = self.RE.match(s)
        if m: return self.M(m)
        # a running header that ends with the heading: "January Regional   Algebra One Team   Question # 1"
        m = self.PREFIXED.match(s)
        if m and crop.HEADER_WORDS.search(m.group(1)) and len(m.group(1).split()) <= 10:
            return self.M(m, m.group(2))
        return None


ANCHOR = TeamAnchor()
crop.ANCHOR = ANCHOR      # the cropper and its column finder read this module global
_HEADING = re.compile(r'^\s*(?:ques(?:ti|\S)on|problem|prob\.?)\s*(?:#|no\.?|number)?\s*:?\s*\d{1,2}\b|^\s*#\s*\d{1,2}\b|'
                      r'^\s*team\s*(?:#|no\.?)?\s*\d{1,2}\s*$', re.I)      # "Team 3": a Tallahassee heading


class _Heading:
    """A 'Question N' heading, alone or at the end of a running header."""
    def match(self, s):
        return _HEADING.match(s) or (ANCHOR.PREFIXED.match(s) and ANCHOR.match(s))


HEADING = _Heading()


def heading_only(s):
    """A 'Question N' line with nothing of the question on it ("Question 7: Isosceles trapezoid CAMP ..." has)."""
    m = _HEADING.match(s)
    if m:
        rest = s[m.end():]
        return len(re.sub(r'\W+', '', rest)) <= 2 or crop.is_team_header(rest)
    return bool(ANCHOR.PREFIXED.match(s) and ANCHOR.match(s))
_columns, _candidates = crop.columns, crop.candidates


def team_columns(lines, W, solutions=False, scanned=False):
    # "QUESTION #3" headings are often centered: they are not a second column
    # (a page headed "Question N" holds one question across its whole width)
    if not scanned and not solutions and any(HEADING.match(l[4]) for l in lines):
        return [min(l[0] for l in lines)]
    return _columns([l for l in lines if not HEADING.match(l[4])], W, solutions, scanned, team=not solutions)


def team_candidates(body, cols, W):
    # a page with "Question N" headings numbers its questions that way: "1." ... "8." on it are items of a list
    heads = [l for l in body if HEADING.match(l[4])]
    out = [] if heads else _candidates([l for l in body if not HEADING.match(l[4])], cols, W)
    for l in heads:
        out.append((crop.col_of(l[0], cols) if l[0] < 0.4 * W else 0, l[1], int(ANCHOR.match(l[4]).group(1)), l))
    out.sort(key=lambda a: (a[0], a[1]))
    return out


crop.columns, crop.candidates = team_columns, team_candidates
_page_info = crop.page_info
_seen_pages = set()


COVER = re.compile(r'^\s*(?:(?:algebra|geometry|pre-?calculus|calculus|statistics|theta|alpha|mu|open|team|bowl|round|ii?|[12])\s*)+$', re.I)


def team_page_info(doc, pno, scanned_ok=True, doc_key='', solutions=False):
    # many Team tests repeat every page (one copy per team member): skip a page whose text was already seen
    page, W, H, body, cols, scanned = _page_info(doc, pno, scanned_ok, doc_key, solutions)
    # ... or prints two copies of a question on one page: drop the second copy
    heads, cut = {}, []
    for l in sorted(body, key=lambda l: l[1]):
        if HEADING.match(l[4]):
            n = ANCHOR.match(l[4]).group(1)
            if n in heads: cut.append((l[1], n))
            else: heads[n] = l[1]
    for y, n in cut:
        later = [heads[k] for k in heads if heads[k] > y]
        y_stop = min(later) if later else 1e9
        body = [l for l in body if not (y - 30 <= l[1] < y_stop)]
    # a cover sheet ("Statistics / Bowl / Question #7" and a picture): the question is on the next page
    if not scanned and any(HEADING.match(l[4]) for l in body) and sum(len(l[4].split()) for l in body) <= 14 and \
            all(HEADING.match(l[4]) or COVER.match(l[4]) for l in body):
        return page, W, H, [], cols, scanned
    sig = re.sub(r'\W+', '', ''.join(l[4] for l in body)).lower()
    if len(sig) > 40:
        if sig in _seen_pages: return page, W, H, [], cols, scanned
        _seen_pages.add(sig)
    return page, W, H, body, cols, scanned


crop.page_info = team_page_info

NUM = r'-?\d+(?:\.\d+)?(?:\s*/\s*-?\d+(?:\.\d+)?)?'
SIMPLE = re.compile(rf'^\s*(?:{NUM}|\(\s*{NUM}(?:\s*,\s*{NUM})+\s*\))\s*$')
# "A = 11", "A: 11", "A=10/3   6A+24=..." (the value must not run on into an expression: "A = 5 + 6 = 11" keeps 11)
ASSIGN = re.compile(r'(?<![A-Za-z0-9.\'\-−+*/^(])([A-D])\s*(?:=|:)\s*([^=]*?)(?=(?:\s{2,}|\s*[,;]\s*|\.\s+|\s+(?=[A-D]\s*[=:])|$))')
LAST_EQ = re.compile(r'=\s*(' + NUM + r')\s*\.?\s*$')
PARTLINE = re.compile(r'^\s*\(?([A-D])[.)]\s+(.+?)\s*$')
SAYS = re.compile(r'(?:final answer|the answer is|answer\s*[:=]|answer is|\bfinal\s*[:=])\s*:?\s*([^,;=]+?)\s*(?:\.\s|\.?$)', re.I)
NUMSTART = re.compile(r'^\s*[(\[]?(\d{1,2})\s*[.):]+(?!\d)\s*')      # not "9.10222" (a decimal)
BARESTART = re.compile(r'^\s*(\d{1,2})\s+(?=\S)')      # "1 24" in plain answer lists
QSTART = re.compile(r'^\s*(?:question|problem)\s*(?:#|no\.?)?\s*(\d{1,2})\b|^\s*#\s*(\d{1,2})\b', re.I)


UNITS = re.compile(r'(?<=\d)\s*(?:cents?|dollars?|(?:sq\.?|square|cubic|cu\.?)\s*(?:units?|feet|ft|inches|in|cm|meters|m)|'
                   r'units?(?:\s*squared)?|degrees?|feet|ft|inches|cm|meters|miles|mph|hours?|hrs?|minutes?|min|seconds?|sec|'
                   r'days?|years?|coins|tickets|people|students|ways|pounds|lbs?|gallons?|ounces|oz)\.?\s*$', re.I)


def value(s):
    """Canonical text of a plain numeric answer, or None."""
    s = s.strip().rstrip('.').replace('−', '-').replace('–', '-')
    s = UNITS.sub('', s).strip()
    if re.search(r'\d\s{2,}/', s): return None      # "12  /5": something (a root sign) is missing from the text
    if re.fullmatch(r'-?\d{1,3}(,\d{3})+', s): s = s.replace(',', '')
    if not SIMPLE.match(s):
        return None
    s = re.sub(r'\s+', '', s)
    if s.startswith('('):
        return s
    try:
        f = Fraction(s)
    except (ValueError, ZeroDivisionError):
        return None
    if '.' in s:
        return s          # keep decimals as written (they may be rounded)
    return str(f.numerator) if f.denominator == 1 else f'{f.numerator}/{f.denominator}'


# answers with roots and pi, as the raid's grader reads them: "3025π", "5√2", "147√3 − 49π", "2π/3", "(3, -4)"
_T = r'(?:\d+(?:\.\d+)?)?\s*(?:√\s*\d+)?\s*π?'
RADPI = re.compile(rf'^\s*[-−–]?\s*{_T}(?:\s*/\s*\d+)?(?:\s*[-+−–]\s*{_T}(?:\s*/\s*\d+)?)*\s*$')
ALT_SPLIT = re.compile(r'\s+or\s+|\s*;\s*|\s*\|\s*', re.I)


def numeric(v):
    """Float value of a stored answer ("9/4", "147√3-49π", "2.25"), or None (tuples, text)."""
    if v is None or v.startswith('('): return None
    e = v.replace('−', '-').replace('–', '-').replace(' ', '')
    e = re.sub(r'√(\d+)', r'sqrt(\1)', e).replace('π', 'pi')
    e = re.sub(r'(?<=[0-9)i])(?=[sp(])', '*', e)          # implied multiplication: 2sqrt(3), 3pi, 2(5)
    e = re.sub(r'(?<=\))(?=\d)', '*', e)
    if not re.fullmatch(r'[0-9.+\-*/()sqrtpi]+', e): return None
    try:
        import math
        x = eval(e, {'__builtins__': {}}, {'sqrt': math.sqrt, 'pi': math.pi})
        return float(x)
    except Exception:
        return None


def rich_value(s):
    """value(), plus answers with √ and π that the raid's grader can evaluate. A term with a √ needs a digit right
    after it ("5√2"): the text layer of a radical whose bar spans more than one number is ambiguous."""
    v = value(s)
    if v is not None: return v
    t = UNITS.sub('', s.strip().rstrip('.')).strip()
    if not re.search(r'[√π]', t) or not RADPI.match(t) or not re.search(r'\d|π', t): return None
    if re.search(r'√\s*\(', t): return None
    t = re.sub(r'\s+', '', t).replace('−', '-').replace('–', '-')
    return t if numeric(t) is not None else None


def answer_alts(s):
    """'2.25 or 9/4' -> '2.25|9/4' (each alternative must read as a value), else None."""
    alts = [a for a in ALT_SPLIT.split(s.strip()) if a.strip()]
    if not alts or len(alts) > 4: return None
    vals = [rich_value(a) for a in alts]
    if any(v is None for v in vals): return None
    nums = [numeric(v) for v in vals]
    if len(set(round(n, 6) for n in nums if n is not None)) > 1: return None      # "3 or 5": two different answers
    return '|'.join(dict.fromkeys(vals))


def lone_number(text):
    return re.fullmatch(r'\s*-?\d{1,4}\s*', text) is not None


def stacked(row, rows, raw, words):
    """Is this value probably part of a fraction (or under a root)? On text pages: a fraction bar (a thin horizontal
    rule) just above or below one of the value's words, or a root sign over it. On scans: a lone number row just
    above or below."""
    x0, y0, x1, y1 = row[:4]
    pg = row[5]
    if pg in words:
        ws, bars = words[pg]
        digits = re.findall(r'\d+', raw)
        mine = [w for w in ws if y0 - 2 <= (w[1] + w[3]) / 2 <= y1 + 2 and x0 - 2 <= w[0] <= x1 + 2 and
                any(d in w[4] for d in digits)]
        for m in mine:
            for b in bars:
                if b.x0 < m[2] - 1 and b.x1 > m[0] + 1 and m[1] - 5 < b.y0 < m[3] + 5:
                    return True
            for w in ws:
                if '\u221a' in w[4] and w[0] < m[2] and w[2] > m[0] - 12 and abs(w[1] - m[1]) < 12:
                    return True
        return False
    for r in rows:
        if r is row or r[5] != pg or not lone_number(r[4]): continue
        if r[0] > x1 + 4 or r[2] < x0 - 4: continue
        if 0 <= r[1] - y1 < 9 or 0 <= y0 - r[3] < 9:
            return True
    return False


def line_order(rows):
    """Sort pieces into visual lines (vertical centres within 4pt), each line left to right."""
    rows = sorted(rows, key=lambda r: (r[1] + r[3]) / 2)
    out, line, start = [], -1, -1e9
    for r in rows:
        c = (r[1] + r[3]) / 2
        if c - start > 4: line, start = line + 1, c
        out.append((line, r[0], r))
    return [r for _, _, r in sorted(out, key=lambda t: (t[0], t[1]))]


def doc_rows(file, p0, p1):
    """-> (rows in reading order as (x0, y0, x1, y1, text, page), {page: words} for text pages, scanned?)"""
    doc = pymupdf.open(os.path.join(SRC, file + '.pdf'))
    pages, words, scanned = [], {}, False
    for p in range(p0 - 1, min(p1, len(doc))):
        ls, sc = page_lines(doc, p, ocr=OCR, doc_key=file, marks=True)
        # some PDFs put "\t\r \xa0" between every word: make it one space (real double spaces stay)
        ls = [tuple(l[:4]) + (re.sub(r'(?:[\t\r\xa0] ?)+', ' ', l[4]),) + tuple(l[5:]) for l in ls]
        pages.append(line_order([tuple(l[:5]) + (p,) for l in team_column(ls)]))
        if not sc:
            bars = [pymupdf.Rect(d['rect']) for d in doc[p].get_drawings()]
            bars = [r for r in bars if r.height <= 2.5 and r.width >= 3]
            words[p] = (doc[p].get_text('words'), bars)
        scanned |= sc
    return reading_order(pages, doc[0].rect.width), words, scanned


def team_column(rows):
    """Answer sheets for the whole contest have an Individual column and a Team column: keep only the Team side."""
    heads = [r for r in rows if re.search(r'\bteam\b', r[4], re.I) and r[1] < 250]
    ind = [r for r in rows if re.search(r'\bindividual\b', r[4], re.I) and r[1] < 250]
    if heads and ind:
        h = heads[0]
        if re.search(r'individual.*team', h[4], re.I):
            # one merged header row: find where "Team" sits by its share of the text
            frac = h[4].lower().index('team') / max(len(h[4]), 1)
            cut = h[0] + (h[2] - h[0]) * frac - 10
        else:
            cut = h[0] - 10
        return [r for r in rows if r[0] >= cut]
    return rows


def blocks(rows, bare=False):
    """Split rows into question blocks by numbers in sequence. -> {num: [(row, text after the number or None)]}
    bare: also accept "1 24" (number, spaces, answer), as in plain answer lists."""
    out, cur, expected = defaultdict(list), None, 1
    for r in rows:
        m = QSTART.match(r[4]) or NUMSTART.match(r[4]) or (bare and BARESTART.match(r[4]))
        if m:
            n = int(next(g for g in m.groups() if g))
            if n == expected or (n == expected + 1 and expected > 1):
                if n != expected and cur is not None:
                    out.pop(cur, None)        # number expected was missed: its lines went into the block before
                cur, expected = n, n + 1
                out[cur].append((r, r[4][m.end():]))
                continue
        if cur is not None:
            out[cur].append((r, None))
    return out


KEY_FORMULA = re.compile(r'^\s*([A-D()][A-D0-9+\-*/^()\s.]*?)\s*=\s*(-?[\d.,/]+)\s*\.?\s*$')
TABLE_HEAD = re.compile(r'^\s*(?:part\s*)?([A-D]|final(?:\s*answer)?|answer|total|ans\.?)\s*:?\s*$', re.I)


def table_key(rows, words):
    """Answer keys set as a table: a header row "Question  A  B  C  D  (Final)" and one row per question number,
    each value under its column. -> {num: {'ans': v or None, 'parts': {L: v}}} like parse_key."""
    out = {}
    by_line = defaultdict(list)
    for r in rows:
        by_line[(r[5], round((r[1] + r[3]) / 2 / 3))].append(r)
    # rows of a visual line can straddle a rounding boundary: merge neighbours
    lines_ = []
    for k in sorted(by_line, key=lambda k: (k[0], k[1])):
        if lines_ and lines_[-1][0] == k[0] and k[1] - lines_[-1][1] <= 1:
            lines_[-1][2].extend(by_line[k]); lines_[-1][1] = k[1]
        else:
            lines_.append([k[0], k[1], list(by_line[k])])
    cols = None
    for pg, _, rs in lines_:
        rs = sorted(rs, key=lambda r: r[0])
        heads = [(TABLE_HEAD.match(r[4]), r) for r in rs]
        named = [(m.group(1), r) for m, r in heads if m]
        letters = [n for n, _ in named if len(n) == 1]
        if len(letters) >= 3 and len(named) >= len(rs) - 1:
            cols = (pg, [((r[0] + r[2]) / 2, 'ans' if len(n) > 1 else n.upper()) for n, r in named])
            continue
        if not cols or cols[0] != pg: continue
        m = re.match(r'^\s*(?:#|q(?:uestion)?\.?\s*)?(\d{1,2})[.):]?\s*$', rs[0][4], re.I)
        if not m: continue
        n = int(m.group(1))
        e = out.setdefault(n, {'ans': None, 'parts': {}})
        for r in rs[1:]:
            cx = (r[0] + r[2]) / 2
            dist, name = min((abs(cx - x), nm) for x, nm in cols[1])
            if dist > 40: continue
            raw = r[4].strip()
            v = answer_alts(raw) if name == 'ans' else rich_value(raw)
            if v is None or stacked(r, rows, raw, words): continue
            v = (v, r[5] not in words)
            if name == 'ans': e['ans'] = v
            else: e['parts'][name] = v
    return {n: e for n, e in out.items() if e['ans'] or e['parts']}


def parse_key(rows, words, answers_doc):
    out = _parse_key(rows, words, answers_doc)
    for n, e in table_key(rows, words).items():
        o = out.setdefault(n, {'ans': None, 'parts': {}})
        if o['ans'] is None: o['ans'] = e['ans']
        for L, v in e['parts'].items(): o['parts'].setdefault(L, v)
    return out


def _parse_key(rows, words, answers_doc):
    """-> {num: {'ans': v or None, 'parts': {L: v}}}, values as (text, read by OCR?).
    Final answers: the value right after the number ("1.  46", "2.  2.25 or 9/4") when the line holds only that or
    sets it off from the working with "---" or a wide gap, or a "The answer is 46" / "Answer: 46" line in a worked solution.
    Parts: "A = 11", "A: 11" anywhere in the block, or a line that is only "A.  72" / "A) 72"."""
    out = {}
    for n, brows in blocks(rows, bare=answers_doc).items():
        parts, bad = {}, set()

        def put(L, raw, row):
            v = rich_value(raw)
            if v is None:
                mm = LAST_EQ.search(raw)
                raw = mm.group(1) if mm else raw
                v = value(raw) if mm else None
            if v is None or stacked(row, rows, raw, words): return
            v = (v, row[5] not in words)          # (value, read by OCR?)
            if L in parts and parts[L][0] != v[0]: bad.add(L)
            parts.setdefault(L, v)
        for row, rest in brows:
            line = row[4] if rest is None else rest
            for m in ASSIGN.finditer(line):
                if re.match(r'\s*,\s*[-−]?\d', line[m.end():]): continue      # a list ("A = -2, 3, 4"): not one value
                # the end of a formula ("A + B + C = 0"): that is the final answer, not part C
                if re.search(r'[+\-−*/^(·×]\s*$', line[:m.start()]): continue
                put(m.group(1), m.group(2), row)
            pm = PARTLINE.match(line)
            if pm:
                put(pm.group(1), re.split(r'\s{2,}', pm.group(2))[0], row)
        for L in bad: del parts[L]
        ans = None
        first, rest = brows[0]
        if rest is not None and rest.strip():
            if answers_doc:
                text = re.split(r'\s{2,}|\s+(?=[A-D]\s*[=:])|\s+(?=[a-z]\s*=)', rest.strip())[0]
            else:
                # a worked solution: the answer alone, or set off from the working ("2. 76--- A = ...",
                # "1.  2.25 or 9/4   For part A, ...")
                text = re.split(r'\s*(?:-{2,}|—|–\s)\s*|\s{2,}(?!or\b)', rest.strip())[0]
            v = answer_alts(text)
            # "3. 1 — False (Rectangle Property)": the first item of a true/false list, not the answer
            if re.match(r'^\s*\S+\s*(?:-{1,}|—|–)\s*(?:true|false)\b', rest, re.I): v = None
            if v is not None and not stacked(first, rows, text, words):
                ans = (v, first[5] not in words)
        if ans is None and not answers_doc:
            for row, r in brows:
                m = SAYS.search(row[4] if r is None else r)
                if m:
                    v = answer_alts(m.group(1))
                    if v is not None and not stacked(row, rows, m.group(1), words):
                        ans = (v, row[5] not in words); break
        if ans is None:
            # the key's own formula line: "A+B+C = 261", "(ABC)/D = 70"
            for row, r in brows:
                m = KEY_FORMULA.match(row[4] if r is None else r)
                # the part letters stand alone ("2A+B", "(ABC)/D"); "A) 4C2*(-4)^2 = 96" is part A's working
                if m and (re.search(r'[A-D]\)|[A-D]\d|^\s*[A-D]\s*$', m.group(1)) or not re.search(r'[+\-*/^]|[A-D]{2}', m.group(1))):
                    m = None
                if m and len(set(re.findall(r'[A-D]', m.group(1)))) >= 2:
                    v = answer_alts(m.group(2))
                    if v is not None and not stacked(row, rows, m.group(2), words):
                        ans = (v, row[5] not in words); break
        if parts or ans:
            out[n] = {'ans': ans, 'parts': parts}
    return out


def same(a, b):
    """Two key values say the same answer ("9/4" and "2.25|9/4")."""
    if a == b: return True
    na, nb = numeric(a.split('|')[0]), numeric(b.split('|')[0])
    if na is None or nb is None: return False
    if ('.' in a) != ('.' in b) and '|' not in a + b:
        return abs(na - nb) <= 0.005 * max(1, abs(na))     # a rounded decimal against the exact value
    return abs(na - nb) <= 1e-6 * max(1, abs(na))


def merge(keys):
    """keys: parsed key documents, values as (value, read by OCR?). Text values win; OCR values need a second
    document agreeing. A value two text documents disagree on is dropped; when they agree, their written forms are
    all accepted ("2.25|9/4")."""
    final = {}
    nums = set().union(*[k.keys() for k in keys]) if keys else set()
    for n in nums:
        entry = {'ans': None, 'parts': {}}
        for field in ['ans'] + list(PARTS):
            text_vals, ocr_vals = [], []
            for k in keys:
                e = k.get(n)
                if not e: continue
                v = e['ans'] if field == 'ans' else e['parts'].get(field)
                if v is None: continue
                (ocr_vals if v[1] else text_vals).append(v[0])
            v = None
            if text_vals:
                if all(same(text_vals[0], x) for x in text_vals):
                    v = '|'.join(dict.fromkeys(a for x in text_vals for a in x.split('|')))
            elif len(ocr_vals) >= 2 and all(x == ocr_vals[0] for x in ocr_vals):
                v = ocr_vals[0]
            if v is None: continue
            if field == 'ans': entry['ans'] = v
            else: entry['parts'][field] = v
        final[n] = entry
    return final


FIND = re.compile(r'\b(?:find|compute|evaluate|calculate|what is|give)\s*:?\s*(?:the value of\s*)?([A-D0-9+\-*/^() .]{3,40}?)\s*(?:[.?]|$)', re.I)


def check_formula(text, parts, ans):
    """True / False if the question's 'Find <formula>' can be checked against the final answer, else None."""
    if not ans or ans.startswith('('): return None
    m = None
    for line in text.split('\n'):
        mm = FIND.search(line)
        if mm and re.search(r'[A-D]', mm.group(1)) and re.fullmatch(r'[A-D0-9+\-*/^() .]+', mm.group(1)):
            m = mm.group(1); break
    if not m: return None
    expr = m.replace(' ', '').replace('^', '**')
    if re.search(r'[A-D]\.', expr) or not all(L in parts for L in set(re.findall(r'[A-D]', expr))): return None
    # implied multiplication: 2A, AB, (A+C)B, A(B)
    expr = re.sub(r'(?<=[0-9A-D)])(?=[A-D(])', '*', expr)
    try:
        env = {L: numeric(parts[L].split('|')[0]) for L in parts if not parts[L].startswith('(')}
        if any(x is None for x in env.values()): return None
        got = eval(expr, {'__builtins__': {}}, env)
        want = [numeric(a) for a in ans.split('|')]
        if any(w is None for w in want): return None
        return any(abs(got - w) <= max(1e-6, 0.005 if '.' in a else 0) * max(1, abs(w)) for w, a in zip(want, ans.split('|')))
    except Exception:
        return None


def defines_parts(text, letters):
    """The question text names these parts (A = ..., A. ..., Let A be ..., A) ...). In tests typed with an equation
    editor the letters themselves are often missing from the text layer ("Let   be the perimeter ..."): one such
    "Let ... be" line per part counts too."""
    blank_lets = len(re.findall(r'(?:^|\n)\s*let\s+(?:\W{0,3}\s*)?(?:be|equal|denote|represent)\b', text, re.I))
    if blank_lets >= len(letters) and len(letters) >= 1:
        return True
    return all(re.search(rf'(?<![A-Za-z]){L}\s*[=.):,]|\b(?:let|find|and|values? of)\s+{L}\b|'
                         rf'(?:^|\n)\s*{L}\s+(?:is|be|equals|represents|denotes)\b', text) for L in letters)


def read_doc_key(file, p0, p1, answers_doc):
    """parse_key of one key document. A scanned one is read with both OCR readings: a value both readings give alike
    counts as confirmed, like a value from the text layer (marked not-OCR); one only a single reading gives stays an
    OCR value, which merge() keeps only when another key document agrees."""
    mode0 = lines.OCR_MODE
    rows, words, sc = doc_rows(file, p0, p1)
    k = parse_key(rows, words, answers_doc)
    if not sc: return k
    other = {}
    for mode in lines.OCR_MODES:
        if mode == mode0: continue
        lines.OCR_MODE = mode
        rows2, words2, _ = doc_rows(file, p0, p1)
        other = parse_key(rows2, words2, answers_doc)
    lines.OCR_MODE = mode0
    out = {}
    for n in set(k) | set(other):
        a, b = k.get(n, {'ans': None, 'parts': {}}), other.get(n, {'ans': None, 'parts': {}})
        e = {'ans': None, 'parts': {}}
        for field in ['ans'] + list(PARTS):
            va = a['ans'] if field == 'ans' else a['parts'].get(field)
            vb = b['ans'] if field == 'ans' else b['parts'].get(field)
            if va and vb and va[0] == vb[0]: v = (va[0], va[1] and vb[1] and False)
            elif va and vb: v = None                 # the readings disagree: neither is trusted
            else: v = va or vb
            if v is None: continue
            if field == 'ans': e['ans'] = v
            else: e['parts'][field] = v
        if e['ans'] or e['parts']: out[n] = e
    return out


def crop_doc(div, t, keydocs):
    """Crop one test document and match it to the keys. Returns (entries with their images, log lines)."""
    log = []
    name = f"{t['year']} {t['round']} ({t['host']}) {div} Team"
    doc = pymupdf.open(os.path.join(SRC, t['file'] + '.pdf'))
    combined = t['kind'].startswith('Combined')
    _seen_pages.clear()
    try:
        probs, info = crop.crop_test(doc, t['p0'], t['p1'], doc_key=t['file'], ocr=OCR, stop_on_restart=True,
                                     pixel_bounds=True, heading=heading_only)
    except Exception as e:
        return [], [f'{t["tid"]} {name} ({t["kind"]}): crop failed: {e!r}']
    n = max(probs) if probs else 0
    if n < 5:
        return [], [f'{t["tid"]} {name} ({t["kind"]}): only {len(probs)} questions found '
                    f'({"scan" if info["scanned"] else "text"}), skipped']
    sources = []
    if combined and info['end_page'] < t['p1']:
        sources.append(read_doc_key(t['file'], info['end_page'] + 1, t['p1'], False))
    for s in keydocs:
        sources.append(read_doc_key(s['file'], s['p0'], s['p1'], s['kind'] == 'Answers'))
    key = merge(sources)
    out = []
    for num, im in sorted(probs.items()):
        if num in info['dubious']: continue
        k = KNOWN_KEY.get(f"{t['tid']}-{num:02d}") or key.get(num, {'ans': None, 'parts': {}})
        text = info['texts'].get(num, '')
        if f"{t['tid']}-{num:02d}" in KNOWN_BAD:
            log.append(f'{t["tid"]} #{num}: known bad, dropped'); continue
        if sum(1 for l in text.split('\n') if (m := ANCHOR.match(l)) and m.group(1) == str(num)) > 1:
            log.append(f'{t["tid"]} #{num}: crop holds two questions numbered {num}, dropped'); continue
        # the same line of the question twice: a second copy of the question got into the crop
        long_lines = [re.sub(r'\W+', '', l).lower() for l in text.split('\n') if len(l.split()) >= 5]
        # (its first line again, or two lines in a row: parts A and B may share one line of wording)
        pairs = list(zip(long_lines, long_lines[1:]))
        if long_lines and (long_lines[0] in long_lines[1:] or len(pairs) != len(set(pairs))):
            log.append(f'{t["tid"]} #{num}: crop holds two copies of the question, dropped'); continue
        parts = {L: v for L, v in k['parts'].items()}
        # parts must be named in the question (catches A, B, C, D used as points or labels in a solution)
        if parts and text.strip() and not defines_parts(text, [L for L in 'ABC' if L in parts]):
            log.append(f'{t["tid"]} #{num}: parts {sorted(parts)} not named in the question, dropped'); parts = {}
        if not all(L in parts for L in 'ABC'):
            parts = {}
        elif 'D' in parts and text.strip() and not defines_parts(text, ['D']):
            del parts['D']
        if parts and k['ans']:
            ok = check_formula(text, parts, k['ans'])
            if ok is False:
                log.append(f'{t["tid"]} #{num}: parts {parts} do not give {k["ans"]}, dropped'); parts = {}
        if not parts and not k['ans']: continue
        if im.height * 1000 / max(im.width, 1000) > MAX_H:
            log.append(f'{t["tid"]} #{num}: crop too tall, dropped'); continue
        if f"{t['tid']}-{num:02d}" in KNOWN_BOX:
            pg, y0, y1 = KNOWN_BOX[f"{t['tid']}-{num:02d}"]
            im = crop.trim(crop.render(doc[pg - 1], pymupdf.Rect(0, y0, doc[pg - 1].rect.width, y1), False))
        if f"{t['tid']}-{num:02d}" in KNOWN_CUT:
            y0, y1 = KNOWN_CUT[f"{t['tid']}-{num:02d}"]
            if im.height > y0 + 20: im = crop.trim(im.crop((0, y0, im.width, y1 or im.height)))
        pid = f"famatteam-{slug(div)}-{t['tid'].lower()}-{num:02d}"
        e = {'id': pid, 'contest': 'famat', 'level': 0, 'division': div, 'round': t['round'], 'host': t['host'],
             'exam': name, 'year': t['year'], 'num': num, 'of': n, 'sol': '', 'scan': bool(info['scanned'])}
        if k['ans']: e['ans'] = k['ans']
        if parts: e['parts'] = parts
        out.append((e, im))
    np = sum(1 for e, _ in out if 'parts' in e)
    log.append(f'{t["tid"]} {name} ({t["kind"]}): {len(out)}/{n} kept, {np} with parts '
               f'({"scan" if info["scanned"] else "text"}, {len(sources)} key docs)')
    return out, log


def do_test(job):
    """One test: crop each of its documents (the condensed test first, then the one-question-per-page test), keep the
    one that gives the most questions, and save only its images, so two documents never overwrite each other's."""
    div, docs, keydocs = job
    best, logs = [], []
    for t in docs:
        # a scanned document is read with each OCR reading (lines.OCR_MODES); the one giving more questions wins
        for mode in lines.OCR_MODES:
            lines.OCR_MODE = mode
            out, log = crop_doc(div, t, keydocs)
            scanned = any('(scan' in l for l in log)
            if scanned and log: log[-1] += f' [OCR {mode}]'
            logs += log
            if len(out) > len(best): best = out
            if not scanned: break
        lines.OCR_MODE = 'auto'
    for e, im in best:
        save_png(im, os.path.join(OUT, 'images', e['id'] + '.png'))
    return [e for e, _ in best], logs


def jobs():
    for path in sorted(glob.glob(os.path.join(SRC, '*_Team_Test.map.csv')) + glob.glob(os.path.join(SRC, '*_Team_Combined.map.csv'))):
        base = os.path.basename(path)[:-len('.map.csv')]
        prefix = base.rsplit('_Team_', 1)[0]
        div = division_name(prefix)
        if ONLY and div not in ONLY and prefix not in ONLY: continue
        keyd = defaultdict(list)
        for s in read_map(prefix + '_Team_Solutions'):
            if s['kind'] in ('Solutions', 'Answers'): keyd[s['tid']].append(s)
        tests, seen = defaultdict(list), set()
        for t in read_map(base):
            if t['kind'] in ('Solutions', 'Answers') or (t['tid'], t['did']) in seen or t['tid'] in SKIP_TESTS: continue
            seen.add((t['tid'], t['did']))
            tests[t['tid']].append(t)
        for tid, docs in tests.items():
            # the condensed test (every question on a page or two) crops cleanest: try it first
            docs.sort(key=lambda t: (not t['kind'].startswith('Condensed'), t['kind']))
            if not any(t['kind'].startswith('Combined') for t in docs) and not keyd.get(tid):
                yield ('nokey', div, docs[0]); continue
            yield (div, docs, keyd.get(tid, []))


if __name__ == '__main__':
    os.makedirs(os.path.join(OUT, 'images'), exist_ok=True)
    js, log = [], []
    for j in jobs():
        if j[0] == 'nokey': log.append(f"{j[2]['tid']} {j[2]['year']} {j[2]['round']} {j[1]}: no answer key in the folder, skipped")
        else: js.append(j)
    problems = {}
    with Pool(int(os.environ.get('FAMAT_JOBS', os.cpu_count() or 2))) as pool:
        for i, (ps, lg) in enumerate(pool.imap_unordered(do_test, js)):
            log += lg
            for p in ps: problems.setdefault(p['id'], p)
            if i % 20 == 0: print(f'{i + 1}/{len(js)} tests, {len(problems)} questions', flush=True)
    probs = sorted(problems.values(), key=lambda p: (p['division'], p['year'], p['round'], p['id']))
    tag = 'all' if not ONLY else '-'.join(sorted(slug(x) for x in ONLY))
    json.dump({'source': 'FAMAT (Florida Association of Mu Alpha Theta) past Team rounds; questions (c) their writers and FAMAT.',
               'problems': probs}, open(os.path.join(OUT, f'team-{tag}.json'), 'w'))
    if not ONLY:
        json.dump({'source': 'FAMAT (Florida Association of Mu Alpha Theta) past Team rounds; questions (c) their writers and FAMAT.',
                   'problems': probs}, open(os.path.join(OUT, 'team.idx'), 'w'))
    open(os.path.join(OUT, f'team-build-log-{tag}.txt'), 'w').write('\n'.join(sorted(log)))
    print('TOTAL', len(probs), dict(Counter(p['division'] for p in probs)),
          '| with parts:', sum('parts' in p for p in probs), '| with D:', sum('D' in p.get('parts', {}) for p in probs),
          '| final answer:', sum('ans' in p for p in probs))
