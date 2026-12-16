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
pages (about half the tests before ~2010) are run through Tesseract once and cached in `~/.cache/famat-ocr`.

## Cropping (`crop.py`)
- A problem starts at a line beginning `N.` / `N)` near a column's left edge. Anchors are accepted **only in
  sequence**, so stray numbers in problem text and answer choices are ignored. If one anchor is missed (bad OCR),
  the problems on both sides of the gap are marked dubious and dropped.
- Two-column pages (common in scans) are read left column, then right column.
- A problem that runs past the bottom of a page continues at the top of the next one, unless it already shows its
  E / NOTA choice. Header lines at the top of a page are skipped.
- Fractions set above the first line of a problem are pulled into that problem.
- In combined files the problems stop where numbering restarts (the solutions).
- A shared setup between problems ("The following information is needed for questions 9-10", with its table or
  figure) is cut off the problem above it and put on top of every problem it names.

## Keys (`keys.py`)
FAMAT keys come in every shape: a grid (`1. A   7. B ...`), a list (`1.) D`, `1. c`), worked solutions that start
`1. B—...` or end `The correct answer is B` / `Choice D`, or a letter on its own line. Two readers (grid and stream)
run on the pages in reading order and the one covering more problems wins. When a test has several key documents
(Answers and Solutions), they are merged and any problem where they disagree is dropped.
- Multi-division "master key" tables (one column per division) are read by the test's division column.
- A letter on its own line counts only if it is the only one under that problem (several are the answer choices).
- A reading covering under 60% of the problems is treated as noise. When both readers cover most problems but
  disagree, the key is dropped (one of them is shifted by a row).
- If the key runs well past the last problem found, the test and key do not match, and the test is skipped.

## Checks and drops
- A test with fewer than 10 problems found, or that does not look multiple choice, is skipped.
- Problems with no key letter, a crop taller than 1500px, or answer choices that are blank in the PDF (equations lost
  when the test was converted, detected as "A. B. C. D." with no text and no drawings) are dropped.
- `build-log-*.txt` lists every test kept or skipped and why.
- Spot checks: random crops from text and scanned tests were solved by hand against their stored keys.

## Known limitations
Many 1990s scans are typewritten with hand-numbered problems that OCR misses, so they are skipped. Some scanned crops
keep the thin column divider line at their edge.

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
- A question starts at `N.`, `#N`, `Question N` or a header ending in "Question N". On a page with "Question N"
  headings, plain `1.` ... `8.` lines are items of a list inside the question, not questions.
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
- A crop that still holds two copies of a question (a line of five or more words twice) or two questions with the
  same number is dropped.
- `team-build-log-*.txt` lists every test and every drop.
Keys: a question's final answer is the value on its numbered line (of an answer list, or of a worked solution when it
stands alone or is set off by "---" or a wide gap), or a "The answer is ..." line; parts are "A = 11", "A: 11" or a
line that is only "A. 72". Roots and pi are kept when the raid's grader can evaluate them (`5√2`, `3π`, `2π/3`), and
two documents must agree numerically ("2.25" and "9/4" do; both forms are then accepted).
About 2,050 of the roughly 16,000 Team questions in the source come out, 255 with parts. Most of the rest have keys
that can't be read as text: equations typed as pictures, handwritten 1990s scans, or answers only inside the working.

## Team solutions (`build_team_solutions.py`)
`build_team_solutions.py OUTDIR data/famat/team.idx` does the same for the Team Raid questions, from each test's
`*_Team_Solutions` document (or the solutions half of `*_Team_Combined`). Team solutions headed "Question 4" or
"Problem 4" are read as "4.". There is no letter to check, so a test keeps its solutions only if at least half of the
crops that can be checked show one of their own answers (any part or final answer of 2+ characters), which catches a
shifted numbering. About 820 of the 1,100 Team questions get one.
