"""Build the AIME dataset (problems.idx + images/<id>.png) from the Toomates AIME compendium PDF (AoPS Wiki printouts).

Usage:  python3 build_aime.py CompendiumAIME.pdf OUTDIR        Needs: pip install pymupdf pillow

Problems are cropped with aops_crop.py, like the AMC 8 and 12 ones. Answers come from the key tables on the PDF's last two
pages. IDs: aime-1983-05, and from 2000, when there were two tests a year, aime1-2020-05 and aime2-2020-05.
It stops with an error unless every test has problems 1 to 15 and an answer from 0 to 999 for each.
"""
import json, os, re, sys
import pymupdf
from PIL import Image
import aops_crop as A

EXAM = re.compile(r'(\d{4}) AIME(?: (I|II))?')
# other answers the MAA accepted
ALSO_ACCEPTED = {('2022 AIME II', 8): ['81']}
TITLE = re.compile(r'AIME(?: (I|II))? \((\d{4})\s*-\s*(\d{4})?\s*\)')


def parse_keys(doc):
    """{exam: {num: answer}} from the tables: a title line, a row of years, then rows of problem number + answers."""
    keys, test = {}, ''
    columns = []                                      # [(x of the column's middle, exam)] of the current table
    for page in list(doc)[-2:]:
        rows = {}
        for x0, y0, x1, y1, word, *_ in page.get_text('words'):
            rows.setdefault(round((y0 + y1) / 2), []).append((x0, x1, word))
        for y in sorted(rows):
            row = sorted(rows[y])
            m = TITLE.search(' '.join(w for *_, w in row))
            if m:
                test = m.group(1) or ''
                continue
            if not all(w.isdigit() for *_, w in row):
                continue
            if all(re.fullmatch(r'(19|20)\d\d', w) for *_, w in row):
                columns = [((a + b) / 2, f'{w} AIME {test}'.strip()) for a, b, w in row]
                continue
            num = int(row[0][2])
            for a, b, w in row[1:]:
                x, exam = min(columns, key=lambda c: abs(c[0] - (a + b) / 2))
                assert abs(x - (a + b) / 2) < 10 and num not in keys.setdefault(exam, {}), f'answer key: {exam} #{num}'
                keys[exam][num] = int(w)
    return keys


def question_id(exam, num):
    year, test = EXAM.fullmatch(exam).groups()
    return f"aime{ {None: '', 'I': '1', 'II': '2'}[test]}-{year}-{num:02d}"


def solution_url(exam, num):
    return f"https://artofproblemsolving.com/wiki/index.php/{exam.replace(' ', '_')}_Problems/Problem_{num}"


def save_png(im, path):
    g = im.convert('L')
    if g.width > 1000:
        g = g.resize((1000, round(g.height * 1000 / g.width)), Image.LANCZOS)
    g.quantize(16, dither=Image.NONE).save(path, optimize=True)


def main(pdf, out):
    os.makedirs(f'{out}/images', exist_ok=True)
    keys = parse_keys(pymupdf.open(pdf))
    problems, seen = [], {}
    for r in A.extract(pdf, log=lambda *a: None):
        exam, num = r['exam'], r['num']
        year, test = EXAM.fullmatch(exam).groups()
        seen.setdefault(exam, []).append(num)
        pid = question_id(exam, num)
        save_png(r['image'], f'{out}/images/{pid}.png')
        problems.append({'id': pid, 'contest': 'aime', 'exam': exam, 'year': int(year), 'test': test or '', 'num': num,
                         'ans': str(keys[exam][num]), 'sol': solution_url(exam, num)})
        if (exam, num) in ALSO_ACCEPTED:
            problems[-1]['accept'] = ALSO_ACCEPTED[exam, num]
    want = list(range(1, 16))
    assert set(seen) == set(keys), sorted(set(seen) ^ set(keys))
    for exam in keys:
        assert seen[exam] == want and sorted(keys[exam]) == want, exam
    assert all(0 <= int(p['ans']) <= 999 for p in problems)
    problems.sort(key=lambda p: (p['year'], p['test'], p['num']))
    json.dump({'source': 'Toomates Coleccion vol. 45, Compendium AIME (G. Romo Garrido), CC BY-NC 4.0; problems (c) MAA. '
                         'Solutions: AoPS Wiki.', 'problems': problems}, open(f'{out}/problems.idx', 'w'), indent=0)
    print(len(keys), 'tests,', len(problems), 'problems')


if __name__ == '__main__':
    main(*sys.argv[1:3])
