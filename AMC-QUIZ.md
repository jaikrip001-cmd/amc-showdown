# Pokémon Showdown: answer an AMC problem to move

This fork of the Pokémon Showdown **server** adds a "quiz gate": every time a player picks a move, they first get a
real AMC 8 / 10 / 12 problem (shown as an image). Players use the normal Showdown client.

| You...                                          | What happens                                                                                     |
|-------------------------------------------------|--------------------------------------------------------------------------------------------------|
| Answer right (`/answer C`)                      | Your move goes through                                                                           |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets a random +1 Atk / Def / SpA / SpD        |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                                      |

Switching Pokémon is never gated. Re-picking a move while a problem is open keeps the same problem.

## Commands
Every problem card has clickable buttons for these (A-E, Skip, and AMC 8 / 10 / 12 / Mix); typing works too.
- `/answer A-E`, `/skip`
- `/quizlevel 8|10|12|mix` sets your difficulty (AMC 8 easiest, AMC 12 hardest)
- `/quizreview` lists every problem you were asked, your answers, and links to the AoPS worked solutions.
  It also appears automatically when a battle ends.

## Team Raid (3 players vs. a raid boss, FAMAT Team questions)
Two formats: **[Gen 9] AMC Random Team Raid** (random teams) and **[Gen 9] AMC Team Raid** (your own teams:
Doubles Ubers rules, exactly 3 Pokémon). Players p1-p3 are the party; p4 is always a server-run boss with a random
set at level 100: a legendary, a Terastallizing Pokémon, a Mega, a "Dynamax" Pokémon (double HP; Gen 9 has no Max
Moves) or Eternamax Eternatus. The boss has 5x HP and +1 in every stat, attacks back, and gets a +1 boost whenever a
player answers wrong. Status conditions (and confusion, Taunt, Encore, etc.) and percentage-based moves (Super Fang,
Ruination, Nature's Madness, Endeavor, Pain Split, Final Gambit) don't work on it. The party's attacks always go to
the boss, never to a teammate. The party wins by knocking the boss out.

Each turn is a round built from one FAMAT Team question:
- Each player who picks a move answers their own lettered part (A, B or C; the letters rotate every round) by typing
  the answer. Time depends on the division (Algebra I 45s ... Calculus 90s) and grows for later questions in the test.
  Right: the move goes through. Wrong: random move and the boss gets +1. Skip or timeout: random move.
- If the question has a part D, all three players then get 15 seconds for **Team Meteor**: 1 right gives the party
  1.25x damage against the boss that turn, 2 right 1.5x, all 3 right 3x. No part D: no Team Meteor.
- Questions with no per-part answers are used whole: each player gets their own Team question, graded on its final answer.
- Answers are free response: `11`, `-3/4`, `2sqrt3`, `2√3`, `3pi` and equivalent forms (like `0.75` for `3/4`) are accepted.

Starting one:
- Random teams: `/raid new [division]` in a chat room, two others click **Join**; the battle starts at 3.
- Your own teams: challenge a player in [Gen 9] AMC Team Raid, then `/addplayer name, p3` (the boss fills p4).
- `/raid division Algebra II` (or `any`) picks the division for raids you start; `/raid divisions` lists them.

Data: `data/famat/team.idx` (JSON `{problems: [{id, division, exam, year, num, of, ans, parts: {A, B, C, D}, sol}]}`;
`ans` and each part are free-response text, `|` separates accepted alternatives) plus `data/famat/images/<id>.png`.
Settings: `exports.raidseconds` (flat seconds per part), `exports.raidtimescale` (multiplies the scaled time),
`exports.raidnometeor` (true turns Team Meteor off), `exports.famatdata` (another data folder).

## Install
    git clone <this repo> && cd <repo>
    npm install
    cp config/config-example.js config/config.js     # Windows PowerShell: Copy-Item config\config-example.js config\config.js
    # add the problem data (see below) so that data/amc/problems.idx and data/amc/images/ exist
    node pokemon-showdown start --no-security        # --no-security is for local play only
Open `https://play.pokemonshowdown.com/~~localhost:8000` (the official client supplies all sprites).
If `data/amc/` is missing, the server logs an error and simply lets moves through.

## Settings (config/config.js, all optional)
    exports.quizgate = true;     // false turns the mod off
    exports.quizseconds = 45;    // seconds per problem
    exports.quizlevel = '10';    // default difficulty ('8' | '10' | '12' | 'mix')

## The problem data is NOT in this repo
The AMC problems are © the Mathematical Association of America, so the images are not committed here.
Build them yourself from the three Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`;
Gerard Romo Garrido, CC BY-NC 4.0):

    pip install -r tools/amc-importer/requirements.txt
    AMC_PDF_DIR=/folder/with/pdfs python3 tools/amc-importer/build_dataset.py out 8     # then 10, then 12 (~1.5 min each)
    python3 tools/amc-importer/merge.py out
    mkdir -p data/amc && cp out/problems.idx data/amc/ && cp -r out/images data/amc/
Or copy an existing `data/amc/` folder from another install. Results: about 3,100 problems (AMC 8 1985-2026, AMC 10
2000-2025 with some gaps, AMC 12 2008-2025).

## What the mod changes
- `server/quiz-gate.ts` (new): problem bank, levels, picking, answer parsing, random-legal-move builder, rendering
- `server/room-battle.ts`: the gate in `choose()`, `/answer`, per-player history, timeout, review, turn-timer hook
- `sim/battle-stream.ts`: `>quizresult` command (public battle-log message + the boost; replay-safe)
- `server/chat-commands/core.ts`: `/answer`, `/skip`, `/quizlevel`, `/quizreview`
- `server/team-raid.ts` (new), `server/chat-plugins/team-raid.ts` (new), the two Team Raid formats in
  `config/formats.ts`, `>raidmult` in `sim/battle-stream.ts`, and raid hooks in `server/room-battle.ts`
- `tools/amc-importer/`: scripts that crop the PDFs into problem images and parse the answer keys

## License and credits
Showdown's code is MIT-licensed (see LICENSE). Keep this project **non-commercial**: the AMC problems belong to the
MAA, and the source compendiums are CC BY-NC. Solutions are linked from the AoPS Wiki.
