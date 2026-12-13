"""Add worked-solution images to an existing FAMAT dataset, without cropping the problems again.

Usage:  FAMAT_DIR=/path/to/FAMAT_Merged python3 build_solutions.py OUTDIR data/famat/problems.idx
Then:   cp -r OUTDIR/solutions data/famat/
Writes OUTDIR/solutions/<problem id>.png for every problem whose test has readable worked solutions, and
OUTDIR/solutions-log.txt. The problem ids (famat-<division>-t<test>-<num>) say which test to look up.
"""
import json, os, re, sys
from collections import defaultdict
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_famat as B


def jobs(idx):
    by_test = defaultdict(dict)
    for p in json.load(open(idx, encoding='utf-8'))['problems']:
        m = re.match(r'^famat-[a-z0-9]+-(t\d+)-\d+$', p['id'])
        if m: by_test[(p['division'], m.group(1).upper())][p['num']] = p
    tests = {}
    import glob
    for path in sorted(glob.glob(os.path.join(B.SRC, '*_Individual_Test.map.csv')) + glob.glob(os.path.join(B.SRC, '*_Individual_Combined.map.csv'))):
        base = os.path.basename(path)[:-len('.map.csv')]
        prefix = base.rsplit('_Individual_', 1)[0]
        div = B.division_name(prefix)
        sols = defaultdict(list)
        for s in B.read_map(prefix + '_Individual_Solutions'):
            if s['kind'] in ('Solutions', 'Answers'): sols[s['tid']].append(s)
        for t in B.read_map(base):
            if t['kind'] in ('Solutions', 'Answers'): continue
            probs = by_test.get((div, t['tid']))
            if not probs or (div, t['tid']) in tests: continue
            tests[(div, t['tid'])] = (t, sols.get(t['tid'], []), probs)
    return list(tests.values())


def do(job):
    t, sols, probs = job
    n = max(p['of'] for p in probs.values())
    key = {num: p['ans'] for num, p in probs.items()}
    try:
        c, note = B.save_solutions(t, sols, key, n, {num: p['id'] for num, p in probs.items()})
    except Exception as e:
        c, note = 0, f'failed: {e!r}'
    return c, f"{t['tid']} {t['year']} {t['round']} ({t['host']}): {c}/{len(probs)} solutions ({note})"


if __name__ == '__main__':
    js = jobs(sys.argv[2])
    total, log = 0, []
    with Pool(int(os.environ.get('FAMAT_JOBS', os.cpu_count() or 2))) as pool:
        for i, (c, line) in enumerate(pool.imap_unordered(do, js)):
            total += c; log.append(line)
            if i % 20 == 0: print(f'{i + 1}/{len(js)} tests, {total} solutions', flush=True)
    open(os.path.join(B.OUT, 'solutions-log.txt'), 'w').write('\n'.join(sorted(log)))
    print('TOTAL', total, 'solutions for', sum(1 for l in log if not re.search(r': 0/', l)), 'of', len(js), 'tests')
