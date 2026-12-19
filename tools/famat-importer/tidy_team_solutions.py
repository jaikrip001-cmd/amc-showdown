"""Tidy the FAMAT Team worked-solution images after build_team_solutions.py has cut them.

Usage:  python3 tidy_team_solutions.py SOLDIR [OUTDIR]
Reads every famatteam-*.png in SOLDIR, writes the tidied images to OUTDIR (default: SOLDIR, in place), deletes the
ones that are not worth showing, and writes OUTDIR/tidy-log.txt (one line per image changed or removed).

The solutions cropper cuts between question numbers, so a crop can pick up pieces of its neighbours. This pass:
  - cuts off lines of the previous solution above the crop's own number ("Answer: 12" over "9."),
  - cuts off the next solution when its number turns up inside the crop ("14." under the end of 13),
  - removes page headers and footers ("Precalculus Team  Solutions  March Regional", "Page 1 of 2"),
  - removes slivers of a neighbouring line cut through at the top or bottom edge,
  - removes crops whose text runs off the left or right edge (a page wrongly split into columns), and
  - removes the crops listed in KNOWN_BAD, checked by eye: answer-key tables, handwritten pages, crops whose
    equations did not render, and crops that hold a different question's work.
Needs Tesseract (the same one the importer uses for scans).
"""
import os, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image

INK = 160            # grey level below which a pixel is ink
GAP = 4              # blank pixel rows that separate two bands of ink
HDR = re.compile(r'team\s*(round\s*)?solutions|bowl\s*solutions|individual\s*solutions|regional|invitational|'
                 r'convention|page\s*\d+\s*(of|out\s*of)\s*\d+|famat\s*state|^\s*solutions\s*[-\u2013\d/ ]*$|'
                 r'team\s*questions', re.I)
# question number at the start of a band: "9.", "12)", "(3)", "Question 4", "#6"
LEAD = re.compile(r'^\s*(?:question|problem|#)\s*(\d{1,2})\b|^\s*[(\[]?(\d{1,2})\s*[.):](?:\s|$)', re.I)

# checked by eye on the 1.4.6 crops; ids without the "famatteam-" prefix
KNOWN_BAD = {
    'algebrai-t1261-15',      # the whole handwritten solutions page
    'algebrai-t3149-06',      # equations missing ("4 so . so .")
    'algebraii-t2383-08',     # page split into columns: text cut off on the right
    'algebraii-t3311-03',     # true/false items of another question, then a table
    'algebraii-t3530-01',
    'algebraii-t3560-02',     # one row of the answer table
    'algebraii-t3560-04',
    'calculus-t168-12',       # answer-key grid
    'calculus-t168-15',       # answer-key grid, then handwritten solutions 1-5
    'calculus-t2046-14',      # the end of 13 run into 14
    'calculus-t3015-05',      # equations missing
    'calculus-t3015-08',
    'geometry-t1564-02',      # cut off on the right
    'geometry-t171-02',       # answer-key grid
    'precalculus-t1070-01',   # Individual answer key with Team 1 under it
    'precalculus-t1719-10',   # stops at "the following layout:"
    'precalculus-t173-02',    # answer-key grid
    'precalculus-t173-12',
    'precalculus-t2619-10',   # cut off on the right and below
    'statistics-t2639-01',    # answer-key table
}
# manual cuts (top row, bottom row; None keeps the edge) where OCR misreads the number
KNOWN_CUT = {
    'algebrai-t2823-11': (110, None),      # starts with all of solution 10
    'precalculus-t2298-13': (None, 120),   # runs into "14."
}


def bands(a):
    rows = a.any(1); out = []; y = 0; H = len(rows)
    while y < H:
        if not rows[y]: y += 1; continue
        s = y; blank = 0
        while y < H and (rows[y] or blank < GAP):
            blank = 0 if rows[y] else blank + 1; y += 1
        e = y - blank
        cols = np.where(a[s:e].any(0))[0]
        out.append([s, e, int(cols[0]), int(cols[-1]) + 1])
    return out


def tesseract(im, psm, tsv=False):
    with tempfile.NamedTemporaryFile(suffix='.png') as f:
        im.save(f.name)
        cmd = ['tesseract', f.name, '-', '--psm', str(psm)] + (['tsv'] if tsv else [])
        r = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'})
    return r.stdout


def lead_number(im, band):
    """The question number that opens a band, read from its left end."""
    s, e, x0, x1 = band
    w = max(160, im.width // 6)
    strip = im.crop((x0, s, min(im.width, x0 + w), e))
    pad = Image.new('L', (strip.width + 20, strip.height + 20), 255); pad.paste(strip, (10, 10))
    if pad.height < 40: pad = pad.resize((pad.width * 2, pad.height * 2))
    t = tesseract(pad, 7).strip()
    m = LEAD.match(t)
    if not m: return None
    # "(2) = 6(2)^2 + ..." inside a solution is not a question number
    if t.startswith('(') and re.match(r'^\(\d{1,2}\)\s*[=+\-*/^]', t): return None
    return int(m.group(1) or m.group(2))


def header_rows(im):
    """Row ranges of lines that read as a page header or footer."""
    out = []
    for line in lines_tsv(tesseract(im, 4, tsv=True)):
        if HDR.search(line[2]): out.append((line[0], line[1]))
    return out


def lines_tsv(tsv):
    L = {}
    for r in tsv.splitlines()[1:]:
        c = r.split('\t')
        if len(c) < 12 or c[0] != '5' or not c[11].strip(): continue
        k = (c[2], c[3], c[4])
        y, h = int(c[7]), int(c[9])
        t = L.setdefault(k, [y, y + h, []]); t[0] = min(t[0], y); t[1] = max(t[1], y + h); t[2].append(c[11])
    return [(y0, y1, ' '.join(ws)) for y0, y1, ws in L.values()]


def clipped(a, bs):
    """Text running off the left or right edge in two or more bands (a vertical box rule does not count)."""
    W = a.shape[1]
    for sl in (slice(0, 3), slice(W - 3, W)):
        n = 0
        for s, e, _, _ in bs:
            col = a[s:e, sl].any(1)
            if col.any() and col.sum() < 0.9 * (e - s): n += 1
        if n >= 2: return True
    return False


def tidy(path):
    """Returns (new image or None to delete, note) for one solution image; note '' means unchanged."""
    name = os.path.basename(path)[:-4]
    short = name.replace('famatteam-', '')
    if short in KNOWN_BAD: return None, 'removed (checked by eye)'
    n = int(name.rsplit('-', 1)[1])
    im = Image.open(path).convert('L')
    a = np.asarray(im) < INK
    H = a.shape[0]
    bs = bands(a)
    if not bs: return None, 'removed (blank)'
    if clipped(a, bs): return None, 'removed (text cut off at the side)'
    keep = [True] * len(bs)
    notes = []
    if short in KNOWN_CUT:
        t, b = KNOWN_CUT[short]
        for k, (s, e, _, _) in enumerate(bs):
            if (t is not None and e <= t) or (b is not None and s >= b): keep[k] = False
        notes.append('cut by hand')
    else:
        margin = min(b[2] for b in bs)
        leads = {}
        def lead(k):
            if k not in leads:
                leads[k] = lead_number(im, bs[k]) if bs[k][2] < margin + 40 and bs[k][1] - bs[k][0] >= 6 else None
            return leads[k]
        anc = next((k for k in range(min(4, len(bs))) if lead(k) == n), None)
        if anc:
            for k in range(anc): keep[k] = False
            notes.append('previous solution cut off')
        ax = bs[anc][2] if anc is not None else margin
        for k in range((anc or 0) + 1, len(bs)):
            m = lead(k)
            if m is not None and n < m <= n + 8 and abs(bs[k][2] - ax) < 25:
                for j in range(k, len(bs)): keep[j] = False
                notes.append(f'next solution ({m}) cut off')
                break
    # page headers and footers: drop their band; one near the bottom takes the rest with it
    for y0, y1 in header_rows(im):
        hit = [k for k, (s, e, _, _) in enumerate(bs) if s < y1 and e > y0 and keep[k]]
        if not hit: continue
        k = hit[0]
        rest = sum(bs[j][1] - bs[j][0] for j in range(hit[-1] + 1, len(bs)) if keep[j])
        if rest < 60:
            for j in range(k, len(bs)): keep[j] = False
        else:
            for j in hit: keep[j] = False
        notes.append('page header removed')
    # slivers of a neighbouring line at the top or bottom edge
    hs = sorted(e - s for s, e, _, _ in bs)
    med = hs[len(hs) // 2]
    live = [k for k in range(len(bs)) if keep[k]]
    if len(live) > 1:
        f, l = live[0], live[-1]
        if bs[f][0] <= 2 and bs[f][1] - bs[f][0] < 0.45 * med: keep[f] = False; notes.append('top sliver removed')
        if bs[l][1] >= H - 2 and bs[l][1] - bs[l][0] < 0.45 * med: keep[l] = False; notes.append('bottom sliver removed')
    if all(keep): return im, ''
    if not any(keep): return None, 'removed (nothing left)'
    # rebuild the image from the kept bands: neighbours keep their spacing, a gap left by a removed band shrinks to 12px
    live = [k for k in range(len(bs)) if keep[k]]
    rows = [(max(0, bs[live[0]][0] - 4), bs[live[0]][0])]
    for i, k in enumerate(live):
        s, e = bs[k][0], bs[k][1]
        if i:
            p = live[i - 1]; pe = bs[p][1]
            rows.append((pe, s) if k == p + 1 else (pe, pe + min(12, s - pe)))
        rows.append((s, e))
    rows.append((bs[live[-1]][1], min(H, bs[live[-1]][1] + 4)))
    out = Image.new('L', (im.width, sum(e - s for s, e in rows)), 255)
    y = 0
    for s, e in rows:
        if e > s: out.paste(im.crop((0, s, im.width, e)), (0, y)); y += e - s
    if out.height < 14: return None, 'removed (nothing left)'
    return out, ', '.join(notes)


def work(args):
    path, outdir = args
    im, note = tidy(path)
    name = os.path.basename(path)
    dst = os.path.join(outdir, name)
    if im is None:
        if os.path.exists(dst): os.remove(dst)
    elif note or dst != path:
        im.quantize(16, dither=Image.NONE).save(dst, optimize=True)
    return name[:-4], note


if __name__ == '__main__':
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) > 2 else src
    os.makedirs(dst, exist_ok=True)
    files = sorted(os.path.join(src, f) for f in os.listdir(src) if f.startswith('famatteam-') and f.endswith('.png'))
    with ProcessPoolExecutor(int(os.environ.get('FAMAT_JOBS', os.cpu_count() or 2))) as ex:
        res = list(ex.map(work, [(f, dst) for f in files], chunksize=8))
    log = [f'{i}: {n}' for i, n in res if n]
    open(os.path.join(dst, 'tidy-log.txt'), 'w').write('\n'.join(log) + '\n')
    print(len(files), 'images,', sum(1 for _, n in res if n.startswith('removed')), 'removed,',
          sum(1 for _, n in res if n and not n.startswith('removed')), 'trimmed')
