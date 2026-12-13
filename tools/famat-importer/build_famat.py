"""Build the FAMAT dataset (problems.idx + images/<id>.png) from the merged FAMAT PDFs.

Input: a folder (FAMAT_DIR) of merged PDFs, each with a <name>.map.csv listing the original tests inside it:
    <merged pdf>,<T#### D#### YEAR ROUND - HOST - DIVISION KIND - Test|Solutions|Answers|Combined Test+Solutions.pdf>,<first page>,<last page>
Only Individual tests are used: <Division>_Individual_Test.pdf with <Division>_Individual_Solutions.pdf, and
<Division>_Individual_Combined.pdf (test and solutions in one file). Tests and their keys are paired by the T#### id.

Usage:  FAMAT_DIR=/path/to/FAMAT_Merged python3 build_famat.py OUTDIR [Division,Division...]
Then:   mkdir -p data/famat && cp OUTDIR/problems.idx data/famat/ && cp -r OUTDIR/images OUTDIR/solutions data/famat/
Worked solutions, where the test has a readable "Solutions" document, go to OUTDIR/solutions/<id>.png (FAMAT_SOLUTIONS=0
skips them; build_solutions.py adds them to an existing dataset).
Needs:  pip install pymupdf pillow, and the tesseract binary for scanned pages (set FAMAT_OCR=0 to skip scans).
"""
import csv, glob, json, os, re, sys
from collections import Counter, defaultdict
from multiprocessing import Pool
import pymupdf
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crop import crop_test, CHOICE_E, EMPTY_CHOICES
from keys import read_key, reading_order, merge_keys
from lines import page_lines
from solutions import crop_solutions

SRC = os.environ.get('FAMAT_DIR', '.')
OCR = os.environ.get('FAMAT_OCR', '1') != '0'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'famat-out'
ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
SOLS = os.environ.get('FAMAT_SOLUTIONS', '1') != '0'
MAX_H = 1500          # px at 150 dpi: a taller crop almost certainly swallowed more than one problem

TITLE = re.compile(r'^(T\d+) (D\d+) (\d{4}) (.+?) - (.+?) - (.+) - (Test|Condensed Test|Solutions|Answers|Combined Test\+Solutions)\.pdf$')
ROUNDS = ['January Regional', 'February Regional', 'March Regional', 'January Invitational', 'February Invitational',
          'March Invitational', 'April Invitational', 'November Invitational', 'State', 'National']


def division_name(prefix):
    """'Algebra_II' -> 'Algebra II', 'Calculus_Mu' -> 'Calculus' (FAMAT's Mu division), 'Precalculus_Theta' -> 'Precalculus'."""
    words = prefix.split('_')
    if len(words) > 1 and words[-1] in ('Mu', 'Theta', 'Alpha', 'Open'):
        words = words[:-1]
    name = ' '.join(words)
    return {'Precalc': 'Precalculus', 'Pre Calculus': 'Precalculus', 'Calc': 'Calculus', 'Stats': 'Statistics'}.get(name, name)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '', s.lower())


def read_map(name):
    path = os.path.join(SRC, name + '.map.csv')
    if not os.path.exists(path) or not os.path.exists(os.path.join(SRC, name + '.pdf')):
        return []
    out = []
    for r in csv.reader(open(path, encoding='utf-8-sig')):
        if len(r) < 4: continue
        m = TITLE.match(r[1].strip())
        if not m: continue
        out.append({'tid': m.group(1), 'did': m.group(2), 'year': int(m.group(3)), 'round': m.group(4).strip(),
                    'host': m.group(5).strip(), 'kind': m.group(7), 'p0': int(r[2]), 'p1': int(r[3]), 'file': name})
    return out


def save_png(im, path):
    g = im.convert('L')
    if g.width > 1000: g = g.resize((1000, round(g.height * 1000 / g.width)), Image.LANCZOS)
    g.quantize(16, dither=Image.NONE).save(path, optimize=True)


def key_lines(file, p0, p1):
    doc = pymupdf.open(os.path.join(SRC, file + '.pdf'))
    pages = [page_lines(doc, p, ocr=OCR, doc_key=file)[0] for p in range(p0 - 1, p1)]
    return reading_order(pages, doc[0].rect.width)


def solution_images(t, sols, key, n):
    """Worked-solution crops for test t ({num: image}) and a log note. Tries the combined file itself, then each
    Solutions document (an Answers document is only a key)."""
    notes = []
    srcs = [(t, True)] if t['kind'].startswith('Combined') else []
    srcs += [(s, False) for s in sols if s['kind'] == 'Solutions']
    for s, combined in srcs:
        try:
            doc = pymupdf.open(os.path.join(SRC, s['file'] + '.pdf'))
            ims, note = crop_solutions(doc, s['p0'], s['p1'], key, n, doc_key=s['file'], ocr=OCR, combined=combined)
        except Exception as e:
            ims, note = {}, f'failed: {e!r}'
        if ims: return ims, note
        notes.append(note)
    return {}, '; '.join(notes) or 'no Solutions document'


def save_solutions(t, sols, key, n, pids):
    """pids: {num: problem id} of the problems kept. Writes OUT/solutions/<id>.png; returns (count, log note)."""
    ims, note = solution_images(t, sols, key, n)
    os.makedirs(os.path.join(OUT, 'solutions'), exist_ok=True)
    c = 0
    for num, pid in pids.items():
        if num in ims:
            save_png(ims[num], os.path.join(OUT, 'solutions', pid + '.png')); c += 1
    return c, note


def do_test(job):
    """job: (division, test entry, [solution entries]) -> (problems, log lines)"""
    div, t, sols = job
    log = []
    name = f"{t['year']} {t['round']} ({t['host']}) {div} Individual"
    doc = pymupdf.open(os.path.join(SRC, t['file'] + '.pdf'))
    combined = t['kind'].startswith('Combined')
    try:
        probs, info = crop_test(doc, t['p0'], t['p1'], doc_key=t['file'], ocr=OCR, stop_on_restart=True)
    except Exception as e:
        return [], [f'{t["tid"]} {name}: crop failed: {e!r}']
    n = max(probs) if probs else 0
    if n < 10:
        return [], [f'{t["tid"]} {name}: only {len(probs)} problems found ({"scan" if info["scanned"] else "text"}), skipped']
    mc = sum(1 for k in probs if CHOICE_E.search(info['texts'].get(k, '')))
    if mc < 0.4 * len(probs):
        return [], [f'{t["tid"]} {name}: does not look multiple choice ({mc}/{len(probs)}), skipped']
    keys = []
    if combined:
        keys.append(read_key(key_lines(t['file'], info['end_page'] + 1 if info['end_page'] < t['p1'] else t['p0'], t['p1']), n, div)[0])
    # an "Answers" doc is the most reliable, so read it first
    for s in sorted(sols, key=lambda s: s['kind'] != 'Answers'):
        keys.append(read_key(key_lines(s['file'], s['p0'], s['p1']), n, div)[0])
    # a key that runs well past the last problem found means the crop and the key are not the same test
    # (a mislabeled scan, or a cropper that lost the second half); trust neither
    for s in sols[:1]:
        full = read_key(key_lines(s['file'], s['p0'], s['p1']), 40, div)[0]
        if full and max(full) > n + 3:
            return [], log + [f'{t["tid"]} {name}: key has {max(full)} answers but only {n} problems were found, skipped']
    key, conflicts = merge_keys(keys)
    if conflicts: log.append(f'{t["tid"]} {name}: keys disagree on {sorted(conflicts)}, dropped')
    out = []
    for num, im in sorted(probs.items()):
        if num in info['dubious']: continue
        ans = key.get(num)
        if not ans: continue
        if num not in info['graphics'] and EMPTY_CHOICES.search(info['texts'].get(num, '')):
            log.append(f'{t["tid"]} #{num}: answer choices are blank in the PDF, dropped'); continue
        if im.height * 1000 / max(im.width, 1000) > MAX_H: log.append(f'{t["tid"]} #{num}: crop too tall, dropped'); continue
        pid = f"famat-{slug(div)}-{t['tid'].lower()}-{num:02d}"
        save_png(im, os.path.join(OUT, 'images', pid + '.png'))
        out.append({'id': pid, 'contest': 'famat', 'level': 0, 'division': div, 'round': t['round'], 'host': t['host'],
                    'exam': name, 'year': t['year'], 'num': num, 'of': n, 'ans': ans, 'sol': '',
                    'scan': bool(info['scanned'])})
    sol_note = ''
    if SOLS and out:
        c, note = save_solutions(t, sols, key, n, {p['num']: p['id'] for p in out})
        sol_note = f', solutions {c} ({note})'
    log.append(f'{t["tid"]} {name}: {len(out)}/{n} kept ({"scan" if info["scanned"] else "text"}, key {len(key)}){sol_note}')
    return out, log


def jobs():
    for path in sorted(glob.glob(os.path.join(SRC, '*_Individual_Test.map.csv')) + glob.glob(os.path.join(SRC, '*_Individual_Combined.map.csv'))):
        base = os.path.basename(path)[:-len('.map.csv')]
        prefix = base.rsplit('_Individual_', 1)[0]
        div = division_name(prefix)
        if ONLY and div not in ONLY and prefix not in ONLY: continue
        sols = defaultdict(list)
        for s in read_map(prefix + '_Individual_Solutions'):
            if s['kind'] in ('Solutions', 'Answers'): sols[s['tid']].append(s)
        seen = set()
        for t in read_map(base):
            if t['kind'] in ('Solutions', 'Answers') or (t['tid'], t['did']) in seen: continue
            seen.add((t['tid'], t['did']))
            if not t['kind'].startswith('Combined') and not sols.get(t['tid']):
                yield ('nokey', div, t); continue
            yield (div, t, sols.get(t['tid'], []))


if __name__ == '__main__':
    os.makedirs(os.path.join(OUT, 'images'), exist_ok=True)
    js, log = [], []
    for j in jobs():
        if j[0] == 'nokey': log.append(f"{j[2]['tid']} {j[2]['year']} {j[2]['round']} {j[1]}: no answer key in the folder, skipped")
        else: js.append(j)
    # a test listed twice (two scans of the same T#) keeps only the copy that yields more problems
    problems = {}
    with Pool(int(os.environ.get('FAMAT_JOBS', os.cpu_count() or 2))) as pool:
        for i, (ps, lg) in enumerate(pool.imap_unordered(do_test, js)):
            log += lg
            for p in ps: problems.setdefault(p['id'], p)
            if i % 20 == 0: print(f'{i + 1}/{len(js)} tests, {len(problems)} problems', flush=True)
    probs = sorted(problems.values(), key=lambda p: (p['division'], p['year'], p['round'], p['id']))
    tag = 'all' if not ONLY else '-'.join(sorted(slug(x) for x in ONLY))
    json.dump({'source': 'FAMAT (Florida Association of Mu Alpha Theta) past tests; problems (c) their writers and FAMAT.',
               'problems': probs}, open(os.path.join(OUT, f'part-{tag}.json'), 'w'))
    open(os.path.join(OUT, f'build-log-{tag}.txt'), 'w').write('\n'.join(sorted(log)))
    print('TOTAL', len(probs), dict(Counter(p['division'] for p in probs)), '| scans:', sum(p['scan'] for p in probs))
