# AMC Showdown

**Pokémon Showdown, but every move has to be earned by solving a real AMC problem.**

Pick a move and a problem from the AMC 8, 10 or 12 appears. Get it right and your move goes through. Get it wrong and
a random move is used instead, and your opponent gets a stat boost. It started as a dumb idea and turned into a
surprisingly good way to practice contest math. 

> Unofficial fan project. Not affiliated with Nintendo, The Pokémon Company, Smogon, the MAA, or AoPS.

## How a turn works

| You...                                          | What happens                                                                              |
|-------------------------------------------------|-------------------------------------------------------------------------------------------|
| Answer right (`/answer C`)                      | Your move goes through                                                                    |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets +1 to a random Atk / Def / SpA / SpD |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                               |

Switching Pokémon is never gated, only moves. You get 45 seconds per problem (configurable).

## Features
- **Real contest problems**: about 3,100 from AMC 8 (1985-2026), AMC 10 (2000-2025, with gaps) and AMC 12 (2008-2025),
  shown as images so the math and diagrams look exactly as published.
- **Click to answer**: each problem card has A-E buttons, a Skip button and difficulty buttons (typing `/answer C` still works). Once answered, the card collapses into a one-line result.
- **Pick your difficulty**: `/quizlevel 8|10|12|mix`, per player, so a friend on AMC 8 can battle you on AMC 12.
- **Study mode built in**: no repeats within a battle, and when it ends you get a review of every problem, your answer,
  the right answer, and a link to the worked solutions on the AoPS Wiki (`/quizreview` also works mid-battle).
- **Server-side only**: nothing to install for players. The normal Showdown client works, and the official client
  supplies all the sprites.
- **Fails safe**: if the problem data is missing, the server logs an error and lets moves through.

## Quick start
    git clone <this repo> && cd <repo>
    npm install
    cp config/config-example.js config/config.js      # PowerShell: Copy-Item config\config-example.js config\config.js
    # add the problem data (next section), then:
    node pokemon-showdown start --no-security          # --no-security is for local play only
Open `https://play.pokemonshowdown.com/~~localhost:8000`, challenge a second window, and pick a move.
Needs Node.js 22.18 or newer. Settings (`quizgate`, `quizseconds`, `quizlevel`) are in `config/config-example.js`.

## About the problem data
The AMC problems are © the Mathematical Association of America, so **the images are not in this repo**. They are
generated from the Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`) by the scripts in
[`tools/amc-importer/`](tools/amc-importer). Setup steps are in [AMC-QUIZ.md](AMC-QUIZ.md).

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

## Future Updates
Updates that may come, organized from most to least likely
1. Timer Changer, 45 seconds for an #25 AMC question from 2003 is way too little, either time scaling based of 
   difficulty or custom time settings pre-match. (Update 1.1.1)
2. An Actual Domain, my GitHub education account just went through, so expect a set domain soon. (Update 1.1.1)
3. Timer View, currently you can't see how much time is left, so to be added as a slider. (Update 1.1.1)
4. Last Second Warning, allows you to toggle a warning before your timer runs out. 
5. Full-Screen Questions, very self-explanatory, click the question (while in game), fills the screen .
6. Different Competitions, contrary to the namesake, the plan is to expand to FAMAT, MATHCOUNTS and maybe AIME.
7. Game Modes, to change the way the engine handles questions, like priority based on answer speed for MathCounts or
   FAMAT team.
8. Feedback System, feedback for bad crops, since it was largely automated, and maybe as a way to recommend updates.
9. CHOICE ITEMS REWORK, the most annoying for me, maybe removing random move rolls on Choice specs or providing an override
   on the random while the first move but giving a larger stat boost to opponent on incorrect, TBD I guess.
10. Importing Competitions, maybe, but likely not soon since it shouldn't be cumbersome but it also shouldn't be too complex
   currently not a priority.
11. UI Overhaul, although favorable, insanely annoying to pull off since it would require me to fully seperate from the client
   don't be suprised if it never comes.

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
| `server/quiz-gate.ts` | New: problem bank, levels, picking, answer parsing, random-legal-move builder, rendering |
| `server/room-battle.ts` | The gate in `choose()`, `/answer`, per-player history, timeout, review, turn-timer hook |
| `sim/battle-stream.ts` | `>quizresult` command: public battle-log message and the stat boost (replay-safe) |
| `server/chat-commands/core.ts` | `/answer`, `/skip`, `/quizlevel`, `/quizreview` |

Showdown's original README is kept as [README-showdown.md](README-showdown.md).

## Credits and license
Code: MIT, same as Pokémon Showdown (see `LICENSE`). Problems: © MAA (AMC contests); solutions are on the AoPS Wiki;
the source compendiums are by Gerard Romo Garrido (Toomates Colección, CC BY-NC 4.0). Keep this project
**non-commercial**.

> THIS IS IN HEAVY ALPHA, EVERYTHING IS SUBJECT TO CHANGE
