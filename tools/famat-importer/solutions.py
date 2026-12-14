"""Crop the worked solutions of one FAMAT Individual test into one image per problem.

The solutions come from the test's "Solutions" document (an "Answers" one is only a key) or, for a combined
test+solutions file, from the same pages as the test. They are cut with the problem cropper in solutions mode
(see crop.py), then checked against the answer key, because a solutions file that is only a grid of letters, or that
is handwritten and unreadable to OCR, gives crops that are not worth showing.
"""
import re
from crop import crop_test, CHOICE_E

MAX_H = 2400          # px at 1000px wide: taller than this, the crop has swallowed the rest of the file
MIN_COVER = 0.5       # keep a test's solutions only if at least this share of its problems got one
# a row of an answer grid: "1. B  7. D  13. A"
GRID = re.compile(r'\b\d{1,2}\s*[.)]\s*\(?[A-E]\)?\s+\d{1,2}\s*[.)]\s*\(?[A-E]\b')
# the letter given at the start of a solution: "4. D: arcsin", "12) B.", "3. C —", "1. E" (alone on its line)
LEAD = re.compile(r'^\s*[(\[]?\d{1,2}\s*[.):,]\s*\(?([A-E])\)?(?:\s*$|\s*[.:)\-–—,=]|\s{2,})')


def lead_letter(text):
    m = LEAD.match(text.split('\n', 1)[0])
    return m.group(1) if m else None


def body_chars(text):
    """Characters of a solution after its number and letter (to tell "1. B" from an actual explanation)."""
    t = re.sub(r'(^|\n)\s*[(\[]?\d{1,2}\s*[.):,]\s*(\(?[A-E]\)?(?![A-Za-z]))?', '\n', text)
    t = re.sub(r'\b(answer|choice)\b\s*(is)?\s*\(?[A-E]?\)?\b', '', t, flags=re.I)
    return len(re.sub(r'\s+', '', t))


def squash(s):
    return re.sub(r'\s+', '', s).lower()


def crop_team_solutions(doc, p0, p1, answers, n, doc_key='', ocr=True, combined=False):
    """FAMAT Team solutions. answers: {num: [answer texts of the question's parts and final answer]}; n: questions
    on the test. A crop is kept if it is more than a bare list of answers; the test is kept if most of its crops that
    can be checked (an answer of 2+ characters) show one of their own answers, so the numbering lines up."""
    sols, info = crop_test(doc, p0, p1, doc_key=doc_key, ocr=ocr, stop_on_restart=False, solutions=True)
    texts = info['texts']
    if combined and not info['restarts']:
        return {}, 'no solutions after the test'
    keep, checked, hits = {}, 0, 0
    for num, im in sols.items():
        if num > n or num in info['dubious']: continue
        if im.height * 1000 / max(im.width, 1000) > MAX_H: continue
        t = texts.get(num, '')
        if body_chars(t) < 12 and num not in info['graphics'] and not info['scanned']: continue
        vals = [squash(v) for a in answers.get(num, []) for v in a.split('|') if len(squash(v)) >= 2]
        if vals:
            checked += 1
            hits += any(v in squash(t) for v in vals)
        keep[num] = im
    if checked >= 3 and hits < 0.5 * checked:
        return {}, f'only {hits}/{checked} solutions show their answer'
    if len(keep) < MIN_COVER * min(n, max(answers) if answers else n):
        return {}, f'only {len(keep)}/{n} solutions found'
    return keep, f'{len(keep)}/{n} solutions ({hits}/{checked} show their answer)'


def crop_solutions(doc, p0, p1, key, n, doc_key='', ocr=True, combined=False):
    """key: {num: accepted letters}; n: problems on the test. Returns ({num: PIL image}, log note)."""
    sols, info = crop_test(doc, p0, p1, doc_key=doc_key, ocr=ocr, stop_on_restart=False, solutions=True)
    texts = info['texts']
    if combined and not info['restarts']:
        return {}, 'no solutions after the test'
    if sols and sum(1 for k in sols if CHOICE_E.search(texts.get(k, ''))) > 0.6 * len(sols):
        # these are the test's problems (choices A-E), not solutions
        return {}, 'only the test itself'
    keep, mism, checked = {}, 0, 0
    for num, im in sols.items():
        if num > n or num in info['dubious']: continue
        t = texts.get(num, '')
        if GRID.search(t): continue
        if body_chars(t) < 6 and num not in info['graphics'] and not info['scanned']: continue
        if im.height * 1000 / max(im.width, 1000) > MAX_H: continue
        letter = lead_letter(t)
        if letter and num in key:
            checked += 1
            if letter not in key[num]:
                mism += 1
                continue
        keep[num] = im
    if checked >= 5 and mism > 0.2 * checked:
        return {}, f'solution letters disagree with the key on {mism}/{checked}'
    if len(keep) < MIN_COVER * n:
        return {}, f'only {len(keep)}/{n} solutions found'
    return keep, f'{len(keep)}/{n} solutions'
