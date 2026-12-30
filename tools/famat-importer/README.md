# How the FAMAT PDFs become problem images

Input: the merged FAMAT folder. Each `<Division>_<Kind>.pdf` is many original tests glued together, and its
`.map.csv` says which pages hold which test:

    Algebra_II_Individual_Test.pdf,T3372 D9599 2019 January Regional - FAMAT - Algebra II Individual - Test.pdf,653,658

`T3372` is the test; its key is the `Algebra_II_Individual_Solutions.pdf` entry (or entries) with the same `T` number.
`*_Individual_Combined.pdf` holds test and solutions in one file. Team files are read by `build_team.py` (below);
"Other" (Hustle, Ciphering, Nationals topic tests) files are not used.

Output: `problems.idx` entries like the AMC ones plus `contest: 'famat'`, `division`, `round` (the test type, e.g.
"February Regional"), `host`, `of` (questions on the test) and `scan`, and one PNG per problem.

## Lines (`lines.py`)
Pages with a text layer give their lines straight from the PDF (pieces split around math are joined by row). Scanned
pages (about half the tests before ~2010) are run through Tesseract and cached in `~/.cache/famat-ocr`, in two
readings (since Update 1.4.0):
- `auto` (Tesseract's page layout, `--psm 3`) reads prose well, but drops a question number standing alone in the
  margin ("7." with the question indented after it) and reads a one-column answer list ("1. C", "2. C", ...) down
  the column as nonsense.
- `rows` (`--psm 6`) reads the page as rows of words, which keeps both. Rows are split where words are more than 45pt
  apart (a column gutter) or where a question number follows a gap, and a bare number in front of words ("8 Evaluate",
  the dot lost in the scan) gets its dot back.
A scanned test is cropped with each reading and the one that keeps more problems wins (the log says which). A scanned
key is read with `auto` first, as before, and `rows` only fills in numbers that reading missed.

## Cropping (`crop.py`)
- A problem starts at a line beginning `N.` / `N)` near a column's left edge. Anchors are accepted **only in
  sequence**, so stray numbers in problem text and answer choices are ignored. If one anchor is missed (bad OCR),
  the problems on both sides of the gap are marked dubious and dropped.
- Two-column pages (common in scans) are read left column, then right column. On a scan, the right column's numbers
  must be larger than the left one's, so "1." and "5." read off math or the column rule don't split the page; OCR
  specks (lines with under two letters or digits) are ignored when finding a column's left edge.
- A problem that runs past the bottom of a page continues at the top of the next one, unless it already shows its
  E / NOTA choice. Header lines at the top of a page are skipped; a row of answer choices there ("a. 4x - 5y = 30 ...
  e. NOTA") is never taken for a header, even with "NOTA" in it (Update 1.4.11).
- Fractions set above the first line of a problem are pulled into that problem. On text PDFs the top of a problem
  then moves up to the first blank pixel gap (the text layer's boxes can sit below the ink of a numerator, an exponent
  or the top row of a piecewise function), never past a line that starts at the column's left edge, and never past
  a row of answer choices (an indented "a. 16 liters   b. 30 liters ..." row, or a wrapped "NOTA") in the same
  column: before Update 1.4.11 the cut could go up through the gap above the previous problem's choices, so that
  problem lost them and this one got them on top. A choice row touching the number's line stays with the problem
  before it.
- In combined files the problems stop where numbering restarts (the solutions).
- A shared setup between problems ("The following information is needed for questions 9-10", with its table or
  figure) is cut off the problem above it and put on top of every problem it names.

- `KNOWN_SCAN` in `build_famat.py` lists questions of a tilted scan that are cut by hand from the straightened page (T1078): the
  straight row cuts went through their answer choices and pulled in the row above.

## Keys (`keys.py`)
FAMAT keys come in every shape: a grid (`1. A   7. B ...`), a list (`1.) D`, `1. c`), worked solutions that start
`1. B—...` or end `The correct answer is B` / `Choice D`, or a letter on its own line. Two readers (grid and stream)
run on the pages in reading order and the one covering more problems wins. When a test has several key documents
(Answers and Solutions), they are merged and any problem where they disagree is dropped.
- Also read: the letter before the number (`C 1. 2.9 x 10`, `B. 12. The max point ...`), `Question 1 [A]`, and a
  lower-case letter with a dash (`1.  b—Since ...`). On scans, a letter with a speck after it (`1. Cc`) is read as
  the letter.
- Multi-division "master key" tables (one column per division) are read by the test's division column.
- A letter on its own line counts only if it is the only one under that problem (several are the answer choices).
- A reading covering under 60% of the problems is treated as noise. When both readers cover most problems but
  disagree, the key is dropped (one of them is shifted by a row).
- If the key runs well past the last problem found, the test and key do not match, and the test is skipped.

## Checks and drops
- A test with fewer than 10 problems found, or that does not look multiple choice, is skipped.
- Problems with no key letter, a crop taller than 1500px, or answer choices that are blank in the PDF (equations lost
  when the test was converted, detected as "A. B. C. D." with no text and no drawings) are dropped.
- A test whose text layer has line boxes several times taller than the text (one 2012 Statistics test) is skipped:
  every crop came out a question early.
- A T# listed twice (two scans of one test) keeps only the copy that gives more problems: each copy's images are
  written under their own name first, so the two never mix images and answers.
- `build-log-*.txt` lists every test kept or skipped and why.
- Spot checks: random crops from text and scanned tests were solved by hand against their stored keys.

## Known limitations
Many 1990s scans are typewritten with hand-numbered problems that OCR misses, or have handwritten keys, so they are
skipped. Some scanned crops keep the thin column divider line at their edge. Update 1.4.0: 20,311 problems (17,598
before), 4,059 of them from scans.

## Worked solutions (`solutions.py`, `build_solutions.py`)
Each kept test's "Solutions" document (or, for a combined file, its own pages) is cut with the same cropper in
solutions mode: a solution runs on across page breaks whatever letters it mentions, there are no shared setups, a
second column needs three numbered lines mid-page, and when the numbering starts over at 1 (a file that repeats the
test first, or an answer grid above the worked solutions) the last numbered run wins. Then:
- crops that are a row of an answer grid, or only "N. B" with no working, are dropped;
- a crop whose leading letter ("12. B:") disagrees with the key is dropped, and if over 20% of them disagree the
  whole test's solutions are (the crop is shifted);
- crops taller than 2400px are dropped, and a test keeps its solutions only if at least half its problems got one.
Output: `solutions/<problem id>.png`, served from `data/famat/solutions/`. `build_famat.py` writes them as it goes
(`FAMAT_SOLUTIONS=0` skips them); `build_solutions.py OUTDIR data/famat/problems.idx` adds them to an existing
dataset. About 13,700 of the 17,600 problems get one; handwritten keys and letter-only keys don't.

## Team rounds (`build_team.py`)
`FAMAT_DIR=<merged folder> python3 build_team.py OUTDIR [divisions]` writes `OUTDIR/team.idx` and
`OUTDIR/images/famatteam-*.png` for Team Raid. Entries carry `round` (the competition), `division`, `ans` and, when
the key gives them, `parts` (A-D values that combine into the answer, checked against `ans`).

Team questions are free response and laid out loosely (one per page, boxed, with running headers, often printed
twice per page), so the cropper runs in `pixel_bounds` mode:
- A question starts at `N.`, `#N`, `Question N`, a header ending in "Question N", or a line that is only `Team N`
  (Tallahassee tests). On a page with such headings, plain `1.` ... `8.` lines are items of a list inside the
  question, not questions.
- A scanned test is cropped with both OCR readings (see Lines) and the one giving more questions wins.
- Cuts go through blank pixel rows of the rendered page, not between text lines, so matrices, integral limits,
  fractions and drawings that the text layer doesn't report stay whole. The cut never goes above a line of prose
  that belongs to the question before.
- The last question on a page runs down to the footer (a page number), not to the last text line.
- Running headers ("2014 FAMAT State Convention", "March Regional  Algebra II Team Question 11", "Round 6") are left
  out at the top of a crop, and one after the question's text ends the crop (a second copy follows).
- A heading line that is only "Question N" is left out; "Question 7: Isosceles trapezoid ..." is kept.
- Separator rules and stray specks at the top and bottom of a crop are trimmed.
- A test that has both a condensed document and a one-question-per-page one is cropped from both and the one giving
  more questions is kept, so the two never overwrite each other's images.
- A crop that still holds two copies of a question (its first line, or two lines in a row, repeated) or two questions
  with the same number is dropped. One repeated line is not enough: parts A and B often share their wording.
- Cover sheets ("Statistics Bowl Question #7" with clip art) are skipped, so the question comes from its own page.
- A page with question headings is always read as one column. Otherwise a gap in the middle (a figure beside the text)
  split the page and cut off its right half.
- A box drawn around the whole page is removed. Tables and other closed boxes stay.
- `SKIP_TESTS` and `KNOWN_BAD` list tests and questions dropped after a check by eye: their equations or figures are
  missing in the PDF itself ("A.  B.  C." with nothing after them), or the key belongs to another question.
  `KNOWN_CUT` and `KNOWN_BOX` list the few crops cut by hand.
- `team-build-log-*.txt` lists every test and every drop.
Keys: a question's final answer is the value on its numbered line (of an answer list, or of a worked solution when it
stands alone or is set off by "---" or a wide gap), or a "The answer is ..." line; parts are "A = 11", "A: 11" or a
line that is only "A. 72". Roots and pi are kept when the raid's grader can evaluate them (`5√2`, `3π`, `2π/3`), and
two documents must agree numerically ("2.25" and "9/4" do; both forms are then accepted).
Since Update 1.4.0 the key reader also takes:
- answer tables: a header row `Question  A  B  C  D  (Final)` and one row per question, each value under its column;
- `Final = 23` / `Final: 23`, and the key's own formula line (`A+B+C = 261`, `(ABC)/D = 70`) as the final answer;
- answers in a drawn box (a box's top and bottom edges are not fraction bars; neither is a table rule or underline
  running far past the value);
- `1.) 282.596` numbering.
Since Update 2.14.30 the text of a key page is read with its lost marks put back (`marked_text` in `lines.py`): a slanted
fraction whose bar is a drawn line or a slash of its own (`256/3` came out as `2563`), an exponent (`3^17`, not `317`; such a
value isn't read as a plain number) and a degree sign typed as a raised 0 (`1480`, not `14800`). `KNOWN_KEY` holds answers the
key gives only as powers.
A value with a run of spaces before a slash (`12  /5`, a root sign missing from the text) is not read as a fraction.
OCR values need confirming: a value read from a scanned key counts like a text value when both OCR readings of that
document give it; otherwise a second key document must agree, as before. Parts count as named in the question when
it says "A is ...", or has one "Let ... be" line per part (the letters were typed as equations and are missing from
the text layer). A true/false list ("3. 1 — False ...") is not read as the answer 1.
About 2,170 of the roughly 16,000 Team questions in the source come out (Update 2.12.46; 2,211 before), 319 with parts.
Most of the rest have keys that can't be read as text: equations typed as pictures, handwritten 1990s scans, or
answers only inside the working.

## Team solutions (`build_team_solutions.py`)
`build_team_solutions.py OUTDIR data/famat/team.idx` does the same for the Team Raid questions, from each test's
`*_Team_Solutions` document (or the solutions half of `*_Team_Combined`). Team solutions headed "Question 4" or
"Problem 4" are read as "4.". There is no letter to check, so a test keeps its solutions only if at least half of the
crops that can be checked show one of their own answers (any part or final answer of 2+ characters), which catches a
shifted numbering. About 1,710 of the 2,211 Team questions get one (Update 1.4.6).

Then run `tidy_team_solutions.py OUTDIR/solutions` (in place; needs Tesseract). The cropper cuts between question
numbers, so a crop can pick up pieces of its neighbours. The tidy pass reads the question number at the start of each
band of text and cuts off lines of the previous solution above the crop's own number, and the next solution when its
number turns up inside the crop. It removes page headers and footers ("Precalculus Team Solutions March Regional",
"Page 1 of 2") and slivers of a neighbouring line cut through at the top or bottom edge, and it drops crops whose text
runs off the left or right edge (a single-column page wrongly split into columns). `KNOWN_BAD` lists crops dropped
after a check by eye (answer-key grids, a handwritten page, equations that did not render), and `KNOWN_CUT` two cuts
where OCR misreads the number. It writes `tidy-log.txt`, one line per image changed or removed. In 1.4.6 it trimmed
272 of the 1,749 images and removed 34.
