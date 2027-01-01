# Problem data and code

[Back to the README](../README.md)

- [About the problem data](#about-the-problem-data)
- [Settings](#settings)
- [Known gaps](#known-gaps)
- [How the PDF cropper works](#how-the-pdf-cropper-works)
- [What the mod changes](#what-the-mod-changes)

## About the problem data
The AMC problems are © the Mathematical Association of America, so **the images are not in this repo**. They are
generated from the Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`) by the scripts in
[`tools/amc-importer/`](../tools/amc-importer). Setup steps are in [AMC-QUIZ.md](../AMC-QUIZ.md).

FAMAT problems work the same way: they are not in the repo either, and are built into `data/famat/` from the merged
FAMAT PDFs by [`tools/famat-importer/`](../tools/famat-importer) (see [AMC-QUIZ.md](../AMC-QUIZ.md#famat-mode)).

### Installing the data zips
If you were given the ready-made zips instead of building them, unzip each one into the repo's `data\` folder so the
files land where the server looks:

| Zip                                   | Goes to                                                        | Used by                  |
|---------------------------------------|----------------------------------------------------------------|--------------------------|
| `famat-data-<division>.zip` (all 7)  | `data/famat/images/` (the Algebra I zip also has `problems.idx`, for every division) | FAMAT mode |
| `famat-solutions.zip`                 | `data/famat/solutions/`                                        | FAMAT review solutions   |
| `famat-team-data.zip`                 | `data/famat/team.idx` and `data/famat/images/famatteam-*.png`  | Team Raid                |
| `famat-team-solutions.zip`            | `data/famat/solutions/famatteam-*.png`                         | Team Raid recap          |
| `mathcounts-<years>.zip`              | `data/mathcounts/` (make the folder; this one goes inside it)  | MATHCOUNTS Blitz, Target and Team Raid |
| `aime-data.zip`                       | `data/aime/` (make the folder; `problems.idx` and `images/` go inside it) | AIME in battles and Study mode |

PowerShell, from the repo folder: `Expand-Archive $HOME\Downloads\famat-team-data.zip -DestinationPath data -Force`
(same for the others). Then copy `data\famat` to the server and restart it. Missing data never breaks a battle: moves
just go through without a problem, and a missing solution just shows the answer.

## Settings
All optional, in `config/config.js`:

| Setting         | What it does                                                                  |
|-----------------|-------------------------------------------------------------------------------|
| `quizgate`      | Set to `false` to turn the whole mod off                                       |
| `quizlevel`     | Default difficulty: `'8'`, `'10'`, `'12'`, `'mix'`, `'famat'`, `'target'` or `'aime'` |
| `quizseconds`   | Optional flat time limit per problem (omit it for the scaled timer)            |
| `quiztimescale` | Optional multiplier for the scaled timer                                       |
| `quizmatching`  | Set to `false` to pick questions at random instead of near each player's math rating |
| `quizdata`      | Optional path to the problem data folder (defaults to `data/amc`)              |
| `famatdivision` | Optional default FAMAT division, for example `'Algebra II'`                    |
| `famattest`     | Optional default FAMAT test, for example `'February Regional'`                 |
| `famatdata`     | Optional path to the FAMAT data folder (defaults to `data/famat`)              |
| `mathcountsdata` | Optional path to the MATHCOUNTS data folder (defaults to `data/mathcounts`)   |
| `aimedata`      | Optional path to the AIME data folder (defaults to `data/aime`)                |
| `amchomerooms`  | Rooms where everyone who joins gets the setup card (defaults to `['lobby']`)   |
| `raidnometeor`  | Set to `true` to turn Team Meteor off in Team Raid                             |

After updating a server (`git am`, `git pull`), restart it and check `/amcversion`: it reads the update from git when
the server starts, so it names the code that's actually running, and says **Restart needed** if the checkout has moved on
since. It needs `git` on the server and a git checkout (not a zip download).

## Known gaps
Not every problem is right, and FAMAT is the shakiest. Scripts cut the problems and answer keys out of PDFs, and nobody has checked all of them
by eye. If a picture or an answer looks wrong, press **🚩 Report** on it.

**FAMAT Individual** (about 20,300 problems)
- Around 700 pictures look cut off or show part of the next question. That's an estimate from an automatic check and a look at 80 of them,
  and they aren't fixed yet.
- Many tests from the 1990s are left out, because the scans or handwritten keys can't be read. About half the tests before 2010 are scans, so
  mistakes are likelier there.

**FAMAT Team**, in Team Raid (about 2,170 questions)
- Some answers may still be wrong. 13 had lost a fraction line or an exponent, like 256/3 saved as 2563. Those are fixed, but only typed
  answer keys could be checked for it, not scanned ones.
- Most of the Team questions in the source, about 14,000 of 16,000, are left out, mainly because their answer keys can't be read.

**MATHCOUNTS** (about 7,870 problems)
- The pictures were only looked over at a small size, so a bad cut could have slipped through.
- 84 problems are left out, because they have no answer key or are missing a figure or formula.

**AMC**
- **AMC 10 for 2015, 2016 and 2019 is missing**, and 2014A, 2017A and 2017B are only partly there. Those pages are scans that my cropper
  can't read. That's roughly 170 problems.
- There's no AMC 8 for 2021, and AMC 12 starts at 2008, because that's what the source has.
- AMC 12 2025A #25 is left out, because the official key says none of its choices was correct.
- Every complete exam has exactly 25 problems in order, but I only solved 20 of them by hand to check the keys.

**AIME** has every problem from 1983 to 2026, and no known gaps.

**Topics** of MATHCOUNTS and AIME problems come from the words in them. Of 100 I checked, about 10 were in the wrong one. AMC and FAMAT Theta
problems aren't sorted by topic.

**Difficulty** starts as an estimate for many problems, so some feel easier or harder than they're rated until enough people have answered them.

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

## What the mod changes
| File | Change |
|---|---|
| `server/quiz-gate.ts` | New: problem bank, levels, picking, answer parsing, random-legal-move builder, rendering, scaled timer, countdown and fullscreen page rendering |
| `server/room-battle.ts` | The gate in `choose()`, `/answer`, per-player history, timeout, countdown ticker, review, turn-timer hook |
| `server/chat-plugins/amc-quiz.ts` | New: the Fullscreen problem tab (`/join view-amcquiz`) |
| `server/chat-plugins/amc-home.ts` | New: the `/amchome` card (modes, click-to-pick menus, start buttons, `?` rules tooltips and a Commands view), and what Showdown's own Battle! button does |
| `sim/battle-stream.ts` | `>quizresult` command: public battle-log message and the stat boost (replay-safe). `>quizskill`: the same for Skills |
| `sim/battle-counters.ts` | The multiplier counter of Team Raid and Skills, and the priority number of Blitz |
| `sim/hit-preview.ts` | New: the multiplier of each move you could pick in Team Raid and Skills, for the number next to the answer box |
| `server/quiz-miss.ts` | New: what a miss does to your move, and its damage: a random move, or the one you picked |
| `server/quiz-time.ts` | New: each player's own time for problems, and the warning before it runs out |
| `server/hit-badge.ts` | New: draws that number on the problem card and the Fullscreen tab |
| `sim/raid-log.ts` | New: Team Raid's log says things that cover the whole party once |
| `sim/quiz-results.ts`  | What `>quizresult` does. In Blitz: holding it back until the turn starts, and the priority for a right answer (`>quizpriority`). In Team Raid's Speed Priority: +1 priority for every fast answer |
| `sim/blitz-priority.ts` | New: Blitz: -5 priority from Dazzling, Queenly Majesty and Armor Tail, and each move's priority for the problem card |
| `server/blitz-priority.ts` | New: Blitz: how much priority a right answer gives |
| `server/chat-commands/core.ts` | `/answer`, `/skip`, `/quizlevel`, `/quizyear`, `/quizmiss`, `/quizreview`, `/famatdivision`, `/famattest`, `/elo` |
| `server/quiz-skills.ts` | New: Skills: the question tiers and every number for them |
| `data/rulesets.ts` | `Skills Mod`: the damage multipliers in battle. `MATHCOUNTS Blitz Mod`: Blitz in any format |
| `server/quiz-modes.ts` | New: Skills and Blitz in any format |
| `server/typed-answers.ts` | New: checks typed answers (MATHCOUNTS and AIME) |
| `server/quiz-bot.ts` | New: Mr. Commuting, his signature Pokémon and his teams |
| `server/quiz-bot-chat.ts` | New: what he says during the battle |
| `server/team-picker.ts` | New: the window for picking a saved team before a search |
| `server/chat-plugins/feedback.ts` | New: the Report buttons, `/feedback` and `/feedbacklist` |
| `server/amc-version.ts` | New: which update the server is running, for `/amcversion` |
| `data/items.ts`, `data/abilities.ts` | Dunce Cap, and Orbital Command for Mr. Commuting's Orbeetle |
| `server/glicko2.ts` | New: Glicko-2, one game at a time |
| `server/quiz-ranks.ts` | New: the ranks (Pokémon and cutoffs) and the leaderboard's order |
| `server/quiz-ratings.ts` | New: math, battle and question ratings, worked out from the saved answers and ranked results; rating-matched picking |
| `tools/amc-importer/` | New: crops the AMC and AIME problems and reads their keys |
| `tools/famat-importer/` | New: crops FAMAT Individual and Team tests (text PDFs, and scans through Tesseract OCR), their worked solutions, and reads their keys |
| `server/team-raid.ts` | New: Team Raid rounds, Team Meteor, the boss, the division and competition filters, the game mode, the recap |
| `server/chat-plugins/team-raid.ts` | New: `/raid new`, `/raid invite`, `/raid division`, `/raid test`, `/raid year`, `/raid set`, `/raid mode` and the lobby |
| `server/quiz-answers.ts` | New: saved answers, and the too-fast and guessing checks |
| `server/onboarding.ts` | New: who is a new player, and the tip in their first battle |
| `server/quiz-history.ts` | New: every question each player has answered, worked out from the saved answers |
| `server/quiz-goals.ts` | New: the daily and weekly challenges, and the streaks. Saves `logs/battle-results.jsonl` and `logs/challenges.jsonl` |
| `server/quiz-topics.ts`, `data/quiz-topics.json` | New: the topic of each problem |
| `tools/topics/` | New: sorts problems into topics by their words |
| `server/chat-plugins/amc-stats.ts` | New: the My stats tab with Study mode and the leaderboard (`/mystats`, `/missed`, `/study`, `/leaderboard`, `/setrating`) |
| `server/roomlogs.ts` | Keeps the lobby's recent chat through a restart |
| `server/battle-saves.ts`, `sim/battle-snapshot.ts` | New: saves the battles when the server stops, and brings them back when it starts |
| `server/rooms.ts` | No room intro above the setup card, and bots named in the lobby's "battle started" line |
| `server/ladders.ts`, `server/ladders-challenges.ts` | A Team Raid search starts with 3 players, and the card updates when a search or a challenge does |
| `sim/side.ts` | Lets Mr. Commuting's signature Pokémon Terastallize or Dynamax in any gen |
| `tools/ratings.js` | New: lists every player's or question's rating as a CSV |
| `tools/backup.py` | New: nightly backup to Google Drive |
| `sim/raid-boss-ai.ts` | New: how the raid boss picks its moves |
| `server/bot-names.ts`, `server/users.ts` | New: the bots' names, which players can't take |
| `server/raid-bots.ts` | New: the teammate bots Jim Bot and Crackers, how often they're right and how long they think |
| `server/raid-bot-teams.ts` | New: the teams they pick from |
| `server/raid-bot-chat.ts` | New: what they say during the battle |
| `server/raid-boss-chat.ts` | New: what Mewtwo, the raid boss's trainer, says during the battle |
| `sim/raid-teammate-ai.ts` | New: how the teammate bots pick their moves |
| `config/formats.ts` | The two Team Raid formats and their rules, the two MATHCOUNTS Blitz formats and the two Skills formats |
