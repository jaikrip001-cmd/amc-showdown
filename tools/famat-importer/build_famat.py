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
from crop import crop_test, render, trim, CHOICE_E, EMPTY_CHOICES, DPI
from keys import read_key, reading_order, merge_keys
import lines
from lines import page_lines, has_text_layer
from solutions import crop_solutions

SRC = os.environ.get('FAMAT_DIR', '.')
OCR = os.environ.get('FAMAT_OCR', '1') != '0'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'famat-out'
ONLY = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else None
SOLS = os.environ.get('FAMAT_SOLUTIONS', '1') != '0'
MAX_H = 1500          # px at 150 dpi: a taller crop almost certainly swallowed more than one problem

# tilted scans cut by hand: {test: {page of the merged file: (degrees to turn it straight, {question: (top, bottom) in
# points on the straightened page})}}. The row cuts of crop.py run through the text of a tilted page.
KNOWN_SCAN = {'T1078': {
    210: (0, {4: (418, 490)}),
    211: (-1.2, {8: (167, 211), 9: (248, 307), 11: (457, 531), 12: (569, 657)}),
    213: (-1.4, {18: (73, 125), 19: (161, 233), 20: (273, 348), 21: (386, 431), 22: (469, 513), 23: (550, 595)}),
    215: (-1.2, {28: (76, 168), 29: (206, 253), 30: (290, 348)})}}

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


def straight_crops(doc, tid):
    """{num: image} for the questions of a tilted scan listed in KNOWN_SCAN."""
    out, k = {}, DPI / 72
    for pg, (tilt, boxes) in KNOWN_SCAN.get(tid, {}).items():
        page = doc[pg - 1]
        im = render(page, page.rect, True).rotate(tilt, Image.BICUBIC, fillcolor=255)
        for num, (y0, y1) in boxes.items():
            out[num] = trim(im.crop((round(0.08 * im.width), round((y0 - 6) * k), round(0.93 * im.width), round((y1 + 6) * k))))
    return out


KEY_LETTER_OCR = re.compile(r'^(\s*[(\[]?\d{1,2}\s*[.):]+\s*\(?)([A-E])(?:(?<=A)[aA]|(?<=B)[bB]|(?<=C)[cC]|(?<=D)[dD]|(?<=E)[eE])?[oO]?(?=[\s.,;)]|$)')


def key_lines(file, p0, p1):
    doc = pymupdf.open(os.path.join(SRC, file + '.pdf'))
    pages = []
    for p in range(p0 - 1, p1):
        ls, sc = page_lines(doc, p, ocr=OCR, doc_key=file)
        if sc:
            # OCR reads a key letter with a speck after it: "1. Cc", "15. BO"
            ls = [l[:4] + (KEY_LETTER_OCR.sub(r'\1\2', l[4]),) for l in ls]
        pages.append(ls)
    return reading_order(pages, doc[0].rect.width)


def best_key(file, p0, p1, n, div):
    """The key read from a document; for a scan, both OCR readings are tried and joined."""
    mode0 = lines.OCR_MODE
    lines.OCR_MODE = 'auto'
    key = read_key(key_lines(file, p0, p1), n, div)[0]
    if is_scan(file, p0, p1):
        # the block reading stays first (it is what earlier builds used); the row reading only fills numbers it missed
        lines.OCR_MODE = 'rows'
        for num, L in read_key(key_lines(file, p0, p1), n, div)[0].items():
            key.setdefault(num, L)
    lines.OCR_MODE = mode0
    return key


def is_scan(file, p0, p1):
    doc = pymupdf.open(os.path.join(SRC, file + '.pdf'))
    return any(not has_text_layer(doc[p]) for p in range(p0 - 1, min(p1, len(doc))))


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
    """job: (division, test entry, [solution entries]) -> (problems, log lines). A scanned test is read with each OCR
    reading (lines.OCR_MODES) and the one that keeps more problems wins."""
    div, t, sols = job
    best = None
    for mode in lines.OCR_MODES:
        lines.OCR_MODE = mode
        out, log, scanned = attempt(div, t, sols)
        if best is None or len(out) > len(best[0]): best = (out, log, mode)
        if not scanned: break
    lines.OCR_MODE = 'auto'
    out, log, mode = best
    if scanned and out: log[-1] += f' [OCR {mode}]'
    # images are saved under a per-document name: a T# listed twice (two scans of one test) must not overwrite
    # the other copy's images; the build keeps one copy per test and renames its files (see finish())
    for p in out:
        p['_doc'] = t['did']
        save_png(p.pop('_im'), os.path.join(OUT, 'images', f"{p['id']}~{t['did']}.png"))
    sol_note = ''
    if SOLS and out:
        lines.OCR_MODE = mode
        c, note = save_solutions(t, sols, p_key(out), max(p['of'] for p in out),
                                 {p['num']: f"{p['id']}~{t['did']}" for p in out})
        lines.OCR_MODE = 'auto'
        log[-1] += f', solutions {c} ({note})'
    return out, log


def boxes_broken(doc, p0, p1):
    """True when the text layer's line boxes are several times taller than their font (one Statistics test, made
    with a broken converter): every line then reaches far above its ink, problems start a whole line early and each
    crop holds the previous problem's choices with its own question but not its own choices."""
    hs = []
    for p in range(p0 - 1, p1):
        if not has_text_layer(doc[p]): continue
        for b in doc[p].get_text('dict')['blocks']:
            for l in b.get('lines', []):
                hs += [(s['bbox'][3] - s['bbox'][1]) / max(s['size'], 1) for s in l['spans'] if s['text'].strip()]
    return bool(hs) and sorted(hs)[len(hs) // 2] > 3


def p_key(out):
    return {p['num']: p['ans'] for p in out}


def attempt(div, t, sols):
    """One reading of a test -> (problems with their images under '_im', log lines, scanned?)"""
    log = []
    name = f"{t['year']} {t['round']} ({t['host']}) {div} Individual"
    doc = pymupdf.open(os.path.join(SRC, t['file'] + '.pdf'))
    combined = t['kind'].startswith('Combined')
    if boxes_broken(doc, t['p0'], t['p1']):
        return [], [f'{t["tid"]} {name}: text boxes far taller than the text, crops would be shifted, skipped'], False
    try:
        probs, info = crop_test(doc, t['p0'], t['p1'], doc_key=t['file'], ocr=OCR, stop_on_restart=True)
    except Exception as e:
        return [], [f'{t["tid"]} {name}: crop failed: {e!r}'], False
    n = max(probs) if probs else 0
    sc = info['scanned']
    if n < 10:
        return [], [f'{t["tid"]} {name}: only {len(probs)} problems found ({"scan" if sc else "text"}), skipped'], sc
    mc = sum(1 for k in probs if CHOICE_E.search(info['texts'].get(k, '')))
    if mc < 0.4 * len(probs):
        return [], [f'{t["tid"]} {name}: does not look multiple choice ({mc}/{len(probs)}), skipped'], sc
    keys = []
    if combined:
        keys.append(best_key(t['file'], info['end_page'] + 1 if info['end_page'] < t['p1'] else t['p0'], t['p1'], n, div))
    # an "Answers" doc is the most reliable, so read it first
    for s in sorted(sols, key=lambda s: s['kind'] != 'Answers'):
        keys.append(best_key(s['file'], s['p0'], s['p1'], n, div))
    # a key that runs well past the last problem found means the crop and the key are not the same test
    # (a mislabeled scan, or a cropper that lost the second half); trust neither
    for s in sols[:1]:
        full = read_key(key_lines(s['file'], s['p0'], s['p1']), 40, div)[0]
        if full and max(full) > n + 3:
            return [], log + [f'{t["tid"]} {name}: key has {max(full)} answers but only {n} problems were found, skipped'], sc
    key, conflicts = merge_keys(keys)
    if conflicts: log.append(f'{t["tid"]} {name}: keys disagree on {sorted(conflicts)}, dropped')
    out = []
    by_hand = straight_crops(doc, t['tid'])
    for num, im in sorted(probs.items()):
        if num in info['dubious']: continue
        im = by_hand.get(num, im)
        ans = key.get(num)
        if not ans: continue
        if num not in info['graphics'] and EMPTY_CHOICES.search(info['texts'].get(num, '')):
            log.append(f'{t["tid"]} #{num}: answer choices are blank in the PDF, dropped'); continue
        if im.height * 1000 / max(im.width, 1000) > MAX_H: log.append(f'{t["tid"]} #{num}: crop too tall, dropped'); continue
        pid = f"famat-{slug(div)}-{t['tid'].lower()}-{num:02d}"
        out.append({'id': pid, 'contest': 'famat', 'level': 0, 'division': div, 'round': t['round'], 'host': t['host'],
                    'exam': name, 'year': t['year'], 'num': num, 'of': n, 'ans': ans, 'sol': '',
                    'scan': bool(sc), '_im': im})
    log.append(f'{t["tid"]} {name}: {len(out)}/{n} kept ({"scan" if sc else "text"}, key {len(key)})')
    return out, log, sc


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


def finish(best):
    """Rename the kept copy's files to <id>.png and delete the other copies'. -> the kept problems."""
    keep = {f"{p['id']}~{p['_doc']}" for ps in best.values() for p in ps}
    for sub in ('images', 'solutions'):
        d = os.path.join(OUT, sub)
        if not os.path.isdir(d): continue
        for f in os.listdir(d):
            if '~' not in f: continue
            stem = f[:-4]
            if stem in keep: os.replace(os.path.join(d, f), os.path.join(d, stem.split('~')[0] + '.png'))
            else: os.remove(os.path.join(d, f))
    out = [p for ps in best.values() for p in ps]
    for p in out: p.pop('_doc', None)
    return out


if __name__ == '__main__':
    os.makedirs(os.path.join(OUT, 'images'), exist_ok=True)
    js, log = [], []
    for j in jobs():
        if j[0] == 'nokey': log.append(f"{j[2]['tid']} {j[2]['year']} {j[2]['round']} {j[1]}: no answer key in the folder, skipped")
        else: js.append(j)
    # a test listed twice (two scans of the same T#) keeps only the copy that yields more problems
    best, n_found = {}, 0
    with Pool(int(os.environ.get('FAMAT_JOBS', os.cpu_count() or 2))) as pool:
        for i, (ps, lg) in enumerate(pool.imap_unordered(do_test, js)):
            log += lg
            if ps:
                k = (ps[0]['division'], ps[0]['id'].rsplit('-', 1)[0])
                if k not in best or len(ps) > len(best[k]): best[k] = ps
            if i % 20 == 0: print(f'{i + 1}/{len(js)} tests, {sum(len(v) for v in best.values())} problems', flush=True)
    probs = finish(best)
    probs.sort(key=lambda p: (p['division'], p['year'], p['round'], p['id']))
    tag = 'all' if not ONLY else '-'.join(sorted(slug(x) for x in ONLY))
    json.dump({'source': 'FAMAT (Florida Association of Mu Alpha Theta) past tests; problems (c) their writers and FAMAT.',
               'problems': probs}, open(os.path.join(OUT, f'part-{tag}.json'), 'w'))
    open(os.path.join(OUT, f'build-log-{tag}.txt'), 'w').write('\n'.join(sorted(log)))
    print('TOTAL', len(probs), dict(Counter(p['division'] for p in probs)), '| scans:', sum(p['scan'] for p in probs))
