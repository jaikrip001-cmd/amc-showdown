"""Read a FAMAT answer key (letters A-E per problem number) from solution / answer pages.

FAMAT keys come in many shapes: a grid ("1. A   7. B   13. B ..."), a list ("1.  c"), worked solutions where each
starts "N. B ..." or ends "The correct answer is B", or "N." on its own line with the letter on a later line ("b. -2").
Two readers run and the one that covers more of 1..n wins:
  grid    every "N. L" pair on a line (first occurrence of each N)
  stream  walk the lines; a line starting "N." opens problem N, then the first letter found for it is kept
"""
import re

PAIR = re.compile(r'(?<![\w.])(\d{1,2})\s*[.):]+\s*\(?([A-E])\)?(?=$|[\s.,;)—–-])')
PAIR_LOWER_LINE = re.compile(r'^\s*(\d{1,2})\s*[.):]+\s*\(?([a-e])\)?\s*[.)]?(\s*$|\s{2,})')
OPEN = re.compile(r'^\s*\(?(\d{1,2})\s*[.):]')
SAID = re.compile(r'(?:answer\s*(?:is|:|=)?|ans\s*[:.=]?|choice)\s*\(?\s*([A-Ea-e])\b(?!\w)', re.I)
LEAD = re.compile(r'^\s*\(?(\d{1,2})\s*[.):]+\s*\(?([A-E])\)?(?=$|[\s.,;:)—–-])|^\s*\(?(\d{1,2})\s*[.):]+\s*\(?([a-e])\)?(?:\s*$|\s{2,}|\s*[—–]|\s-\s)')
TAIL = re.compile(r'[\s.,]\(?([A-E])\)?\.?\s*$')
LONE = re.compile(r'^\s*\(?([A-Ea-e])\s*[).]?\s*(?:$|[-−\d(]|NOTA|none)', re.I)


# more key shapes: "C 1. 2.9 x 10" (letter before the number), "Question 1 [A]", "1.  b—Since ..." (lower case + dash)
LETTER_FIRST = re.compile(r'^\s*\(?([A-E])\)?\.?\s+(\d{1,2})\s*[.)]\s')
BRACKETED = re.compile(r'(?:question|problem|#)\s*(\d{1,2})\s*[:.]?\s*[\[(]\s*([A-Ea-e])\s*[\])]', re.I)
LOWER_DASH = re.compile(r'^\s*(\d{1,2})\s*[.)]\s*\(?([a-e])\)?\s*[—–:]|^\s*(\d{1,2})\s*[.)]\s*\(?([a-e])\)?\s*-\s')


def grid(lines, n_max=40):
    key = {}
    for l in lines:
        t = l[4] if isinstance(l, tuple) else l
        for m in [LETTER_FIRST.match(t), LOWER_DASH.match(t)] + list(BRACKETED.finditer(t)):
            if not m: continue
            g = [x for x in m.groups() if x]
            a, b = (g[1], g[0]) if g[0].isalpha() else (g[0], g[1])
            if 1 <= int(a) <= n_max: key.setdefault(int(a), b.upper())
        m = PAIR_LOWER_LINE.match(t)
        if m:
            n = int(m.group(1))
            if 1 <= n <= n_max: key.setdefault(n, m.group(2).upper())
            continue
        for n, L in PAIR.findall(t):
            n = int(n)
            if 1 <= n <= n_max: key.setdefault(n, L)
    return key


def stream(lines, n_max=40):
    key, cur, expected = {}, None, 1
    lone = {}       # letters found on lines of their own, per problem; several means those were the answer choices
    for l in lines:
        t = l[4] if isinstance(l, tuple) else l
        m = OPEN.match(t)
        if m and int(m.group(1)) in (expected, expected + 1):
            cur = int(m.group(1)); expected = cur + 1
            lm = LEAD.match(t)
            if lm: key.setdefault(cur, (lm.group(2) or lm.group(4)).upper()); continue
            rest = t[m.end():]
            s = SAID.search(rest) or TAIL.search(rest)
            if s: key.setdefault(cur, s.group(1).upper())
            continue
        if cur is None or cur in key: continue
        s = SAID.search(t)
        if s:
            key[cur] = s.group(1).upper(); continue
        lo = LONE.match(t)
        if lo:
            lone.setdefault(cur, []).append(lo.group(1).upper()); continue
        ta = TAIL.search(t)
        if ta:
            key[cur] = ta.group(1).upper()
    for n, ls in lone.items():
        if n not in key and len(ls) == 1: key[n] = ls[0]
    return key


DIV_WORDS = [('Algebra I', r'alg\w*\s*(1|i|l)(?![i\w])'), ('Algebra II', r'alg\w*\s*(2|ii|il|ll)\b'),
             ('Geometry', r'ge\w*m\w*'), ('Precalculus', r'pre[- ]?calc\w*'), ('Calculus', r'(?<!pre-)(?<!pre)\bcalc\w*'),
             ('Statistics', r'stat\w*')]
LETTERISH = {'a': 'A', 'b': 'B', 'c': 'C', 'cc': 'C', 'd': 'D', 'e': 'E', 'ie}': 'C', 'kel': 'C'}


def master_table(lines, division, n_max=40):
    """A "master key": one row per question number, one column per division, under a header naming the divisions."""
    order = None
    key = {}
    for l in lines:
        t = l[4] if isinstance(l, tuple) else l
        if order is None:
            found = []
            for name, rx in DIV_WORDS:
                m = re.search(rx, t, re.I)
                if m: found.append((m.start(), name))
            if len(found) >= 3 and any(name == division for _, name in found):
                found.sort()
                order = [name for _, name in found]
            continue
        m = re.match(r'^\W*(\d{1,2})\s+(.*)$', t)
        if not m: continue
        num = int(m.group(1))
        toks = [LETTERISH.get(x.strip('.,-_').lower(), x.strip('.,-_') if re.fullmatch(r'[A-E]', x.strip('.,-_')) else None)
                for x in m.group(2).split()]
        if len(toks) != len(order) or any(x is None for x in toks): continue
        if 1 <= num <= n_max: key.setdefault(num, toks[order.index(division)])
    return key


def read_key(lines, n, division=None, min_cover=0.6):
    """-> ({num: letter}, method). n = number of problems in the test. A reading that covers less than min_cover of
    the problems is treated as noise and returns nothing."""
    if division:
        mt = master_table(lines, division)
        if sum(1 for i in range(1, n + 1) if i in mt) >= min_cover * n:
            return {i: mt[i] for i in range(1, n + 1) if i in mt}, 'master'
    g = grid(lines)
    if sum(1 for i in range(1, n + 1) if i in g) >= 0.9 * n:
        # explicit "N. L" pairs for nearly every problem: a key table, the most trustworthy shape
        return {i: g[i] for i in range(1, n + 1) if i in g}, 'grid'
    k, method = _read_key(lines, n)
    agree, both = agreement(lines, n)
    if both >= 0.8 * n and agree < 0.7 * both:      # two near-complete readings that disagree: one is shifted
        return {}, method + ' (grid and stream readings disagree)'
    return (k, method) if len(k) >= min_cover * n else ({}, method + ' (too sparse)')


def _read_key(lines, n):
    g, s = grid(lines), stream(lines)
    cov = lambda k: sum(1 for i in range(1, n + 1) if i in k)
    if cov(g) >= cov(s):
        # when both are nearly complete and disagree a lot, the grid probably caught numbers inside solutions
        return {i: g[i] for i in range(1, n + 1) if i in g}, 'grid'
    return {i: s[i] for i in range(1, n + 1) if i in s}, 'stream'


def agreement(lines, n):
    g, s = grid(lines), stream(lines)
    both = [i for i in range(1, n + 1) if i in g and i in s]
    return sum(g[i] == s[i] for i in both), len(both)


def reading_order(page_lines_list, page_width=612):
    """Flatten pages of lines into reading order: on a two-column page, the left column, then the right one."""
    out = []
    for lines in page_lines_list:
        if not lines: continue
        mid = [l for l in lines if 0.40 * page_width < l[0] < 0.62 * page_width and OPEN.match(l[4])]
        if len(mid) >= 2:
            cx = min(l[0] for l in mid) - 8
            left = [l for l in lines if l[0] < cx]; right = [l for l in lines if l[0] >= cx]
            out += sorted(left, key=lambda l: l[1]) + sorted(right, key=lambda l: l[1])
        else:
            out += lines
    return out


def merge_keys(keys):
    """Combine keys from several documents for one test; a number with conflicting letters is dropped."""
    out, bad = {}, set()
    for k in keys:
        for n, L in k.items():
            if n in out and out[n] != L: bad.add(n)
            out.setdefault(n, L)
    return {n: L for n, L in out.items() if n not in bad}, bad
