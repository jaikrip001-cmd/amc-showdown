"""Add worked-solution images to the FAMAT Team dataset (Team Raid), without cropping the questions again.

Usage:  FAMAT_DIR=/path/to/FAMAT_Merged python3 build_team_solutions.py OUTDIR data/famat/team.idx
Then:   cp -r OUTDIR/solutions data/famat/
Writes OUTDIR/solutions/<question id>.png for every Team question whose test has readable worked solutions (from
<Division>_Team_Solutions.pdf, or the solutions half of <Division>_Team_Combined.pdf), and OUTDIR/team-solutions-log.txt.
The question ids (famatteam-<division>-t<test>-<num>) say which test to look up.
"""
import csv, glob, json, os, re, sys
from collections import defaultdict
from multiprocessing import Pool
import pymupdf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from solutions import crop_team_solutions

SRC = os.environ.get('FAMAT_DIR', '.')
OCR = os.environ.get('FAMAT_OCR', '1') != '0'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'team-sol-out'
TITLE = re.compile(r'^(T\d+) (D\d+) (\d{4}) (.+?) - (.+?) - (.+) - (Test|Condensed Test|Solutions|Answers|Combined Test\+Solutions)\.pdf$')


def save_png(im, path):
    from PIL import Image
    g = im.convert('L')
    if g.width > 1000: g = g.resize((1000, round(g.height * 1000 / g.width)), Image.LANCZOS)
    g.quantize(16, dither=Image.NONE).save(path, optimize=True)


def sources():
    """T#### -> [(file, p0, p1, combined)] from every Team Solutions / Combined map."""
    out = defaultdict(list)
    for path in sorted(glob.glob(os.path.join(SRC, '*_Team_Solutions.map.csv')) + glob.glob(os.path.join(SRC, '*_Team_Combined.map.csv'))):
        name = os.path.basename(path)[:-len('.map.csv')]
        if not os.path.exists(os.path.join(SRC, name + '.pdf')): continue
        for r in csv.reader(open(path, encoding='utf-8-sig')):
            if len(r) < 4: continue
            m = TITLE.match(r[1].strip())
            if not m or m.group(7) not in ('Solutions', 'Combined Test+Solutions'): continue
            out[m.group(1)].append((name, int(r[2]), int(r[3]), m.group(7).startswith('Combined')))
    return out


def jobs(idx):
    tests = defaultdict(dict)
    for q in json.load(open(idx, encoding='utf-8'))['problems']:
        m = re.match(r'^famatteam-[a-z0-9]+-(t\d+)-\d+$', q['id'])
        if m: tests[m.group(1).upper()][q['num']] = q
    src = sources()
    return [(tid, qs, src.get(tid, [])) for tid, qs in sorted(tests.items())]


def do(job):
    tid, qs, srcs = job
    n = max(q.get('of') or q['num'] for q in qs.values())
    answers = {num: [a for a in [q.get('ans', '')] + list((q.get('parts') or {}).values()) if a] for num, q in qs.items()}
    notes = []
    for file, p0, p1, combined in srcs:
        try:
            doc = pymupdf.open(os.path.join(SRC, file + '.pdf'))
            ims, note = crop_team_solutions(doc, p0, p1, answers, n, doc_key=file, ocr=OCR, combined=combined)
        except Exception as e:
            ims, note = {}, f'failed: {e!r}'
        if ims:
            c = 0
            for num, q in qs.items():
                if num in ims:
                    save_png(ims[num], os.path.join(OUT, 'solutions', q['id'] + '.png')); c += 1
            return c, f'{tid}: {c}/{len(qs)} solutions ({note})'
        notes.append(note)
    return 0, f"{tid}: 0/{len(qs)} solutions ({'; '.join(notes) or 'no Solutions document'})"


if __name__ == '__main__':
    os.makedirs(os.path.join(OUT, 'solutions'), exist_ok=True)
    js = jobs(sys.argv[2])
    total, log = 0, []
    with Pool(int(os.environ.get('FAMAT_JOBS', os.cpu_count() or 2))) as pool:
        for i, (c, line) in enumerate(pool.imap_unordered(do, js)):
            total += c; log.append(line)
            if i % 20 == 0: print(f'{i + 1}/{len(js)} tests, {total} solutions', flush=True)
    open(os.path.join(OUT, 'team-solutions-log.txt'), 'w').write('\n'.join(sorted(log)))
    print('TOTAL', total, 'solutions for', sum(1 for l in log if not re.search(r': 0/', l)), 'of', len(js), 'tests')
