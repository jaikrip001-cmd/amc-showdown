"""Text lines of a PDF page, with positions, from the PDF text layer or (for scanned pages) from Tesseract OCR.

A line is (x0, y0, x1, y1, text) in PDF points, top-left origin, like pymupdf's own coordinates.
"""
import csv, io, os, re, subprocess, hashlib, json
import pymupdf

OCR_DPI = 200
CACHE = os.environ.get('FAMAT_OCR_CACHE', os.path.expanduser('~/.cache/famat-ocr'))
# How scanned pages are read. 'auto' (psm 3) lets Tesseract find text blocks; it reads prose well but drops lone
# question numbers ("7." in the margin) and reads an answer list ("1. C" / "2. C" ...) down its columns as nonsense.
# 'rows' (psm 6) reads the page as rows of words, which keeps both; its rows are split at wide gaps so two columns stay
# apart. Callers try both and keep the reading that gives more (see crop_test / build_famat).
OCR_MODES = ('rows', 'auto')
OCR_MODE = 'auto'


NUMBERED = re.compile(r'^\s*[(\[]?\d{1,2}\s*[.):]\s')


def text_lines(page):
    out = []
    for blk in page.get_text('dict')['blocks']:
        for l in blk.get('lines', []):
            t = ''.join(s['text'] for s in l['spans'])
            if t.strip():
                x0, y0, x1, y1 = l['bbox']
                out.append((x0, y0, x1, y1, t))
    return merge_rows(out)


def merge_rows(lines):
    """pymupdf splits a visual line into many pieces around math. Join pieces whose vertical centres are close,
    keeping separate columns apart (a gap wider than ~60pt starts a new piece). Rows come out top to bottom and,
    within a row, left to right (a key letter set a point higher than its "10." must still come after it)."""
    lines = sorted(lines, key=lambda l: l[0])
    rows = []
    for l in lines:
        cy = (l[1] + l[3]) / 2
        for r in rows:
            rcy = (r[1] + r[3]) / 2
            # never glue on a piece that starts like a question number: that is the next column's problem
            if abs(rcy - cy) < 4 and -2 < l[0] - r[2] < 30 and not NUMBERED.match(l[4]):
                r[0] = min(r[0], l[0]); r[1] = min(r[1], l[1]); r[2] = max(r[2], l[2]); r[3] = max(r[3], l[3])
                r[4] = r[4] + ' ' + l[4]
                break
        else:
            rows.append(list(l))
    return reading_rows([tuple(r) for r in rows])


def reading_rows(rows, tol=4):
    """Sort lines top to bottom, treating lines whose vertical centres are within tol as one row (left to right)."""
    rows = sorted(rows, key=lambda r: (r[1] + r[3]) / 2)
    out, group, gy = [], [], None
    for r in rows:
        cy = (r[1] + r[3]) / 2
        if group and cy - gy > tol:
            out += sorted(group, key=lambda g: g[0]); group = []
        if not group: gy = cy
        group.append(r)
    out += sorted(group, key=lambda g: g[0])
    return out


def has_text_layer(page, min_chars=60):
    return len(page.get_text().strip()) >= min_chars


def ocr_lines(page, key=None, mode=None):
    """OCR the page with Tesseract (TSV), cached on disk by (key or page hash) and mode."""
    mode = mode or OCR_MODE
    if mode == 'rows':
        return ocr_rows(page, key)
    os.makedirs(CACHE, exist_ok=True)
    # cap the bitmap at ~2400px on its long side: some scans have oversized pages, and OCR time grows with area
    dpi = min(OCR_DPI, int(2400 * 72 / max(page.rect.width, page.rect.height)))
    pix = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
    png = pix.tobytes('png')
    h = key or hashlib.sha1(png).hexdigest()
    cp = os.path.join(CACHE, h + '.json')
    if os.path.exists(cp):
        return [tuple(x) for x in json.load(open(cp))]
    env = dict(os.environ, OMP_THREAD_LIMIT='1')        # the importer already runs one test per core
    r = subprocess.run(['tesseract', 'stdin', 'stdout', '--psm', '3', 'tsv'], input=png, capture_output=True, env=env, timeout=300)
    sc = 72.0 / dpi
    groups = {}
    for row in csv.DictReader(io.StringIO(r.stdout.decode('utf-8', 'replace')), delimiter='\t', quoting=csv.QUOTE_NONE):
        if row.get('level') != '5' or not (row.get('text') or '').strip():
            continue
        try:
            if float(row['conf']) < 10: continue
        except ValueError:
            continue
        k = (row['block_num'], row['par_num'], row['line_num'])
        x, y, w, hh = (int(row[c]) for c in ('left', 'top', 'width', 'height'))
        g = groups.setdefault(k, [1e9, 1e9, 0, 0, []])
        g[0] = min(g[0], x); g[1] = min(g[1], y); g[2] = max(g[2], x + w); g[3] = max(g[3], y + hh)
        g[4].append(row['text'])
    out = [(g[0] * sc, g[1] * sc, g[2] * sc, g[3] * sc, ' '.join(g[4])) for g in groups.values()]
    out.sort(key=lambda r: (r[1], r[0]))
    json.dump(out, open(cp, 'w'))
    return out


def page_image(page, dpi=OCR_DPI):
    # cap the bitmap at ~2400px on its long side: some scans have oversized pages, and OCR time grows with area
    dpi = min(dpi, int(2400 * 72 / max(page.rect.width, page.rect.height)))
    pix = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
    return pix.tobytes('png'), dpi


def tsv_words(png, psm):
    env = dict(os.environ, OMP_THREAD_LIMIT='1')
    r = subprocess.run(['tesseract', 'stdin', 'stdout', '--psm', str(psm), 'tsv'], input=png, capture_output=True,
                       env=env, timeout=300)
    out = []
    for row in csv.DictReader(io.StringIO(r.stdout.decode('utf-8', 'replace')), delimiter='\t', quoting=csv.QUOTE_NONE):
        if row.get('level') != '5' or not (row.get('text') or '').strip():
            continue
        try:
            conf = float(row['conf'])
        except ValueError:
            continue
        x, y, w, hh = (int(row[c]) for c in ('left', 'top', 'width', 'height'))
        out.append({'k': (int(row['block_num']), int(row['par_num']), int(row['line_num'])), 'x0': x, 'y0': y,
                    'x1': x + w, 'y1': y + hh, 't': row['text'], 'conf': conf})
    return out


BARE_NUM = re.compile(r'^[(\[]?([0-9lIoOS|]{1,2})[.),:;]?$')
WORDISH = re.compile(r'[A-Za-z]{2,}')
GAP_PT = 45          # a gap this wide inside a row of words is a column gutter


def ocr_rows(page, key=None):
    """psm 6 reading: Tesseract rows of words, split where words are more than GAP_PT apart. A row piece that starts
    with a bare number followed by words ("8 Evaluate", "12 A spherical ...") gets its dot back ("8. Evaluate"), since
    scans often lose it; the cropper still accepts only numbers in sequence near a column's left edge."""
    os.makedirs(CACHE, exist_ok=True)
    png, dpi = page_image(page)
    h = (key or hashlib.sha1(png).hexdigest()) + '-rows'
    cp = os.path.join(CACHE, h + '.json')
    if os.path.exists(cp):
        return [tuple(x) for x in json.load(open(cp))]
    sc = 72.0 / dpi
    groups = {}
    for w in tsv_words(png, 6):
        if w['conf'] < 5: continue
        groups.setdefault(w['k'], []).append(w)
    out = []
    for ws in groups.values():
        ws.sort(key=lambda w: w['x0'])
        pieces = [[ws[0]]]
        for j, w in enumerate(ws[1:], 1):
            gap = (w['x0'] - pieces[-1][-1]['x1']) * sc
            nxt = ws[j + 1]['t'] if j + 1 < len(ws) else ''
            # a gutter, or the next column's question number ("16. Find ...") after a shorter gap
            num = re.fullmatch(r'\d{1,2}[.)]', w['t'])
            mid = 0.38 * page.rect.width < w['x0'] * sc < 0.65 * page.rect.width
            if gap > GAP_PT or (gap > 12 and num and (WORDISH.search(nxt) or mid)):
                pieces.append([w])
            else:
                pieces[-1].append(w)
        for i, p in enumerate(pieces):
            words = [w['t'] for w in p]
            m = BARE_NUM.match(words[0])
            if m and not re.search(r'[.):]$', words[0]):
                # what follows the number: the rest of this piece, or a piece just to its right (hanging indent)
                after = ' '.join(words[1:3]) if len(words) > 1 else \
                    (' '.join(w['t'] for w in pieces[i + 1][:2]) if i + 1 < len(pieces) and
                     (pieces[i + 1][0]['x0'] - p[-1]['x1']) * sc < 60 else '')
                if WORDISH.search(after):
                    words[0] = m.group(1) + '.'
            out.append((min(w['x0'] for w in p) * sc, min(w['y0'] for w in p) * sc, max(w['x1'] for w in p) * sc,
                        max(w['y1'] for w in p) * sc, ' '.join(words)))
    out.sort(key=lambda r: (r[1], r[0]))
    json.dump(out, open(cp, 'w'))
    return out


def page_lines(doc, pno, ocr=True, doc_key='', mode=None):
    """-> (lines, scanned?) for 0-based page pno. mode: the OCR reading for scanned pages (default OCR_MODE)."""
    page = doc[pno]
    if has_text_layer(page):
        return text_lines(page), False
    if not ocr:
        return [], True
    return ocr_lines(page, key=f'{doc_key}-{pno}' if doc_key else None, mode=mode), True
