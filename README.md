# AMC Showdown

**Pokémon Showdown, but every move has to be earned by solving a real AMC problem.**

Pick a move and a problem from the AMC 8, 10 or 12 appears. Get it right and your move goes through. Get it wrong and
a random move is used instead, and your opponent gets a stat boost. It started as a dumb idea and turned into a
surprisingly good way to practice contest math.

> Unofficial fan project. Not affiliated with Nintendo, The Pokémon Company, Smogon, the MAA, or AoPS.

**Current version: 1.2.10** (see [Updates](#updates))

## Play it

The server is hosted at **amc-showdown.tech**. Open
[`https://play.pokemonshowdown.com/~~amc-showdown.tech:443`](https://play.pokemonshowdown.com/~~amc-showdown.tech:443),
pick a name, and challenge a friend. Nothing to install: the normal Showdown client works.

## How a turn works

| You...                                          | What happens                                                                              |
|-------------------------------------------------|-------------------------------------------------------------------------------------------|
| Answer right (`/answer C`)                      | Your move goes through                                                                    |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets +1 to a random Atk / Def / SpA / SpD |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                               |

Switching Pokémon is never gated, only moves. The time you get depends on the exam and the problem number: harder
problems get more time (see [Timer](#timer)). A countdown bar under each problem shows what is left.

## Features
- **Real contest problems**: about 3,100 from AMC 8 (1985-2026), AMC 10 (2000-2025, with gaps) and AMC 12 (2008-2025),
  shown as images so the math and diagrams look exactly as published.
- **Click to answer**: each problem card has A-E buttons, a Skip button and a difficulty dropdown (typing `/answer C` still works). Once answered, the card collapses into a one-line result.
- **Scaled timer with a live countdown**: more time for later, harder problems, and a bar that goes green, yellow, then red.
- **Fullscreen questions**: a **Fullscreen** button on each card opens a wide tab with a much bigger problem and large answer buttons.
- **Pick your difficulty**: `/quizlevel 8|10|12|mix`, per player, so a friend on AMC 8 can battle you on AMC 12.
- **FAMAT mode (beta)**: `/quizlevel famat` swaps in FAMAT Individual test problems instead, narrowed by division
  (`/famatdivision`) and test (`/famattest`). Every battle opens with a card to pick these before your first move.
- **Study mode built in**: no repeats within a battle, and when it ends you get a review of every problem, your answer,
  the right answer, and a link to the worked solutions on the AoPS Wiki (`/quizreview` also works mid-battle).
- **Server-side only**: nothing to install for players. The normal Showdown client works, and the official client
  supplies all the sprites.
- **Fails safe**: if the problem data is missing, the server logs an error and lets moves through.

## Timer

Each problem gets a time limit that rises steadily from problem 1 to problem 25 of its exam, rounded to 5 seconds.

| Exam   | Problem #1 | Problem #25 |
|--------|-----------:|------------:|
| AMC 8  | 30s        | 75s         |
| AMC 10 | 45s        | 120s        |
| AMC 12 | 60s        | 150s        |
| FAMAT  | 45s        | 150s (#30)  |

FAMAT tests have 30 problems, so their range is spread over 30 instead of 25. In `mix` mode each problem uses its own exam's range. The AMC 12 maximum matches Showdown's 150-second cap on a ladder
turn. Hosts can change this in `config/config.js`:

- `quizseconds`: leave it out for the scaled timer, or set a number for one flat limit on every problem.
- `quiztimescale`: a multiplier for the scaled timer (for example, `1.5` gives 50% more time).

## Quick start
    git clone <this repo> && cd <repo>
    npm install
    cp config/config-example.js config/config.js      # PowerShell: Copy-Item config\config-example.js config\config.js
    # add the problem data (next section), then:
    node pokemon-showdown start --no-security          # --no-security is for local play only
Open `https://play.pokemonshowdown.com/~~localhost:8000`, challenge a second window, and pick a move.
Needs Node.js 22.18 or newer.

Settings in `config/config-example.js`:

| Setting         | What it does                                                                  |
|-----------------|-------------------------------------------------------------------------------|
| `quizgate`      | Set to `false` to turn the whole mod off                                       |
| `quizlevel`     | Default difficulty: `'8'`, `'10'`, `'12'`, `'mix'` or `'famat'`                |
| `quizseconds`   | Optional flat time limit per problem (omit it for the scaled timer)            |
| `quiztimescale` | Optional multiplier for the scaled timer                                       |
| `quizdata`      | Optional path to the problem data folder (defaults to `data/amc`)              |
| `famatdivision` | Optional default FAMAT division, for example `'Algebra II'`                    |
| `famattest`     | Optional default FAMAT test, for example `'February Regional'`                 |
| `famatdata`     | Optional path to the FAMAT data folder (defaults to `data/famat`)              |

Never use `--no-security` on a server other people can reach, because it gives everyone admin rights.

## About the problem data
The AMC problems are © the Mathematical Association of America, so **the images are not in this repo**. They are
generated from the Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`) by the scripts in
[`tools/amc-importer/`](tools/amc-importer). Setup steps are in [AMC-QUIZ.md](AMC-QUIZ.md).

FAMAT problems work the same way: they are not in the repo either, and are built into `data/famat/` from the merged
FAMAT PDFs by [`tools/famat-importer/`](tools/famat-importer) (see [AMC-QUIZ.md](AMC-QUIZ.md#famat-mode)).

## How the PDF cropper works
The PDFs are web printouts and old booklets where the math is embedded as pictures, so plain text extraction loses
every number and answer choice. Instead the importer crops each problem out as an image, so there is no transcription
and diagrams survive. The short version:

1. Find each problem's top (its "Problem N" heading) and bottom (its "Solution" link) from the PDF's text and link
   positions, and stitch the pieces together when a problem spans a page break.
2. Split the stream of problems into exams wherever the numbering restarts at 1, then name each exam by majority vote
   of its page footers and links. Every exam must come out as exactly 25 problems in order.
3. For typeset booklets, find problems by their numbers (1., 2., 3., ...) accepted strictly in sequence.
4. Read the answer keys by position and by order, never by trusting the printed digits.

## Updates

Newest first.

### 1.2.10: Every missed raid question gets its solution
- **Fix**: the Team Raid recap stopped showing solutions after the fourth missed question. Now every missed question
  shows its worked solution (the question's own picture is still shown only for the first four), and the recap is
  split over several chat messages so none of them gets too big.

### 1.2.7: Solutions in the Team Raid recap
- **Team Raid solutions**: the recap at the end of a raid now shows the worked solution under each FAMAT Team question
  you missed, like the regular FAMAT review, and the others get a **Solution** button. A question that came up twice
  (parts A-C, then Team Meteor's part D) is shown once.
- About 820 of the 1,100 Team questions have one (153 of 191 tests). Tests that only have an answer key still show just
  the answers.

### 1.2.5: Pick your division at battle start
- **Setup card at the start of every battle**: before your first move, each player gets a card with dropdowns for the
  level (AMC 8 / 10 / 12 / Mix / FAMAT), the FAMAT division and the FAMAT test. Picking a division or test switches you
  to FAMAT. The card updates after each pick, and folds into one line ("Problems this battle: ...") when your first
  problem shows up. The dropdowns on the problem card still work for changing it mid-battle.

### 1.2.2: Dropdown menus
- **Dropdown pickers**: the problem card now picks the level (AMC 8 / 10 / 12 / Mix / FAMAT), the FAMAT division and
  the FAMAT test from dropdown menus with a **Go** button, instead of long rows of buttons. The test menu only lists the
  tests your division has.
- **Typed commands still work**: `/quizlevel`, `/famatdivision` and `/famattest` are unchanged, and the reply now shows
  up in the battle chat.
- **FAMAT solutions at the end of the battle**: the end-of-battle review now shows the worked solution under every
  FAMAT problem you missed, and the others get a **Solution** button (`/quizsolution`, only for problems you've already
  answered). The solutions are cropped from the FAMAT solution PDFs: about 13,700 problems from roughly 500 tests have
  one. Tests whose key is just a letter grid, or a handwritten scan OCR can't read, still show only the answer.

### 1.2.1--beta (Famat): FAMAT mode
- **FAMAT Individual problems**: `/quizlevel famat` replaces the AMC problems with FAMAT (Florida Mu Alpha Theta)
  Individual test problems, A-E with E as NOTA, from the Regionals, Invitationals, State and Nationals. About 17,900
  problems from roughly 640 tests (1989-2022) across Algebra I, Geometry, Algebra II, Theta, Precalculus, Calculus and
  Statistics.
- **Pick your division and test**: `/famatdivision Algebra II` (or `alg 2`, `calc`, `geo`, `all`) and
  `/famattest February Regional` (or `feb reg`, `mar inv`, `state`, `any`). Both switch you into FAMAT mode, and the
  problem card has buttons for them.
- **FAMAT timer**: 45 seconds for problem 1, rising to 150 seconds for problem 30.
- **FAMAT importer**: [`tools/famat-importer/`](tools/famat-importer) crops problems out of the merged FAMAT PDFs,
  using the text layer or Tesseract OCR for scanned tests, and reads their A-E answer keys. Hosts build `data/famat/`
  themselves, just like `data/amc/`.
- **Beta**: older scanned tests are spottier (many 1990s scans are skipped), and FAMAT problems have no AoPS solution
  links in the review. Only Individual tests are used in the quiz gate.

### 1.1.1: Timer, countdown, fullscreen, and a real address
- **Scaled timer**: time per problem now depends on the exam and the problem number instead of a flat 45 seconds
  (see [Timer](#timer)). Late AMC problems finally get a fair amount of time.
- **Timer view**: a live countdown bar under every problem shows the seconds left and shifts from green to yellow to red
  as time runs out.
- **Fullscreen questions**: each problem card has a **Fullscreen** button that opens a wide tab with a much bigger
  problem and large answer buttons. It refreshes every few seconds; the exact live bar stays in the battle chat.
- **A real domain**: the server now lives at `amc-showdown.tech` instead of a throwaway tunnel address.
- **New settings**: `quizseconds` is now optional, and `quiztimescale` multiplies the scaled timer.

### Before 1.1.1
- Click-to-answer problem cards with A-E, Skip and difficulty buttons.
- Per-player difficulty (`/quizlevel 8|10|12|mix`), no repeats within a battle, and an end-of-battle review with AoPS
  solution links.
- About 3,100 problems from AMC 8, 10 and 12, cropped from the source PDFs.

## Future Updates
Updates that may come, organized from most to least likely
1. Last Second Warning, allows you to toggle a warning before your timer runs out.
2. Custom Time Settings, pick your own time limit or multiplier before a match instead of relying on the host's settings.
3. Different Competitions, contrary to the namesake, the plan is to expand to MATHCOUNTS and maybe AIME (FAMAT arrived
   in 1.2.1--beta).
4. Game Modes, to change the way the engine handles questions, like priority based on answer speed for MathCounts or
   FAMAT team.
5. Feedback System, feedback for bad crops, since it was largely automated, and maybe as a way to recommend updates.
6. CHOICE ITEMS REWORK, the most annoying for me, maybe removing random move rolls on Choice specs or providing an override
   on the random while the first move but giving a larger stat boost to opponent on incorrect, TBD I guess.
7. Importing Competitions, maybe, but likely not soon since it shouldn't be cumbersome but it also shouldn't be too complex
   currently not a priority.
8. UI Overhaul, although favorable, insanely annoying to pull off since it would require me to fully separate from the client
   so don't be surprised if it never comes. It would also allow a true click-the-question-to-fill-the-screen mode, since
   the current Fullscreen tab is a workaround within the official client.

## Known gaps
Some years are missing, and it's not because they're cursed. Parts of the AMC 10 source PDF are scanned images with no
text underneath, so my cropper had nothing to grab onto: **AMC 10 for 2015, 2016 and 2019 is absent**, and 2014A, 2017A and
2017B are only partly there. That's roughly 170 problems. Fixing them by hand, one screenshot at a time, was not gonna happen.

A few other things you might notice:
- There is no AMC 8 for 2021 in the source, and the AMC 12 set starts at 2008 because that's where the source does.
- One AMC 12 problem (2025A #25) is left out, because the official key says none of its answer choices was correct.
- Everything else was checked: every complete exam has exactly 25 problems in order, and I solved 20 samples by hand
  against their answer keys. If you do spot a wrong key, that is a bug worth reporting to me directly, not a feature.

## What the mod changes
| File | Change |
|---|---|
| `server/quiz-gate.ts` | New: problem bank, levels, picking, answer parsing, random-legal-move builder, rendering, scaled timer, countdown and fullscreen page rendering |
| `server/room-battle.ts` | The gate in `choose()`, `/answer`, per-player history, timeout, countdown ticker, review, turn-timer hook |
| `server/chat-plugins/amc-quiz.ts` | New: the Fullscreen problem tab (`/join view-amcquiz`) |
| `sim/battle-stream.ts` | `>quizresult` command: public battle-log message and the stat boost (replay-safe) |
| `server/chat-commands/core.ts` | `/answer`, `/skip`, `/quizlevel`, `/quizreview`, `/famatdivision`, `/famattest` |
| `tools/famat-importer/` | New: crops FAMAT Individual tests (text PDFs, and scans through Tesseract OCR) and reads their keys |

Showdown's original README is kept as [README-showdown.md](README-showdown.md).
