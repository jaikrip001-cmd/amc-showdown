# AMC Showdown

**Pokémon Showdown, but every move has to be earned by solving a real contest math problem.**

[![Play now](docs/images/play-now.svg)](https://amc-showdown.tech)

Pick a move and a real problem appears: AMC 8, 10 or 12, or FAMAT, MATHCOUNTS or AIME if you pick those. Get it right and
your move goes through. Get it wrong and a random move is used instead, and your opponent gets a stat
boost. It started as a dumb idea and turned into a surprisingly good way to practice contest math.

> Unofficial fan project. Not affiliated with Nintendo, The Pokémon Company, Smogon, the MAA, or AoPS.

**Current version: 2.15.1** (Team Raid is still in beta; see [Updates](CHANGELOG.md))

## Contents
- [Battles](#battles)
- [Play it](#play-it)
- [Meet the bots](#meet-the-bots)
- [How a turn works](#how-a-turn-works)
- [Features](#features)
- [Quick start](#quick-start)
- [Future Updates](#future-updates)
- [Known gaps](#known-gaps)

Everything else has its own page:

| Page | What's in it |
|---|---|
| [Playing](docs/playing.md) | [Your setup card](docs/playing.md#your-setup-card), [Timer](docs/playing.md#timer), [Restarts](docs/playing.md#restarts), [Feedback](docs/playing.md#feedback), [Commands](docs/playing.md#commands) |
| [Game modes](docs/modes.md) | [Skills](docs/modes.md#skills), [Blitz](docs/modes.md#blitz), [Dunce Cap](docs/modes.md#dunce-cap), [Team Raid](docs/modes.md#team-raid) |
| [Stats, ratings and ranks](docs/stats.md) | [My stats](docs/stats.md#my-stats), [Challenges](docs/stats.md#challenges), [Streaks](docs/stats.md#streaks), [Ratings](docs/stats.md#ratings), [Ranks](docs/stats.md#ranks) |
| [Problem data and code](docs/hosting.md) | [About the problem data](docs/hosting.md#about-the-problem-data), [How the PDF cropper works](docs/hosting.md#how-the-pdf-cropper-works), [What the mod changes](docs/hosting.md#what-the-mod-changes) |
| Bots | [Mr. Commuting](docs/bots/mr-commuting.md), [Jim Bot](docs/bots/jim-bot.md), [Crackers](docs/bots/crackers.md) |
| [Updates](CHANGELOG.md) | [What the numbers mean](CHANGELOG.md#what-the-numbers-mean), and every update so far |
| [UX changes](docs/ux-changes.md) | Updates to how the game looks and works to use |
| [AMC-QUIZ.md](AMC-QUIZ.md) | The reference for running and changing the mod |

## Battles

Real battles on a test server, a little sped up. The teams are picked and the questions made up for the recordings.

**1v1 Battle:** two right answers, two knockouts, and a miss that helps the other side

![Pikachu knocks out Gyarados, then Terastallizes and knocks out Garchomp](docs/images/1v1.gif)

**[Skills](docs/modes.md#skills):** a very hard question for 2.5x damage, so Raichu knocks out Kyogre in one hit

![Raichu knocks out Kyogre with a 9.75x Thunderbolt](docs/images/skills.gif)

**[Blitz](docs/modes.md#blitz):** a harder problem and a faster answer give your move more priority, up to +180. Here Torkoal moves before Regieleki

![Torkoal moves first with +157 priority and knocks out Regieleki](docs/images/blitz.gif)

**[Team Raid](docs/modes.md#team-raid):** all three get Team Meteor right for 3x damage, and Crackers finishes Arceus

![A 48.1x Mach Punch finishes the raid boss Arceus](docs/images/team-raid.gif)

## Play it

The server is hosted at **amc-showdown.tech**. Open
[`https://play.pokemonshowdown.com/~~amc-showdown.tech:443`](https://play.pokemonshowdown.com/~~amc-showdown.tech:443),
pick a name, and your setup card opens in the lobby. Press its green button to play other people, or the purple one to play the bot,
Mr. Commuting, right away (see [Your setup card](docs/playing.md#your-setup-card)). Nothing to install: the normal Showdown client works.

## Meet the bots

Nobody online? These three always are, and they talk during the battle. Every line is on their pages.

- **[Mr. Commuting](docs/bots/mr-commuting.md#what-he-says)** plays 1v1 against you. He's just trying to get home.
  > I had dreams once. Now I have a 7:42 train.
  >
  > The name's Commuting. Tired O. Commuting. The O stands for "Of". My parents knew.
- **[Jim Bot](docs/bots/jim-bot.md#what-jim-bot-says)** joins your Team Raid with robot Pokémon.
  > Beep Boop Bop. Boss armor shredded!
  >
  > Syntax error. Pressing a random button.
- **[Crackers](docs/bots/crackers.md#what-crackers-says)** joins too, and brings food.
  > The boss is half baked!
  >
  > I counted that on my gingerbread fingers...

## How a turn works

| You...                                          | What happens                                                                              |
|-------------------------------------------------|-------------------------------------------------------------------------------------------|
| Answer right (`/answer C`, or `/answer 3/4` when you type it) | Your move goes through                                                                    |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets +1 to a random Atk / Def / SpA / SpD |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                               |

To keep the move you picked after a miss, at half damage, set **If you miss** behind the ⚙️ on your setup card (see [If you miss](docs/playing.md#if-you-miss)).

These are the 1v1 rules. [Skills](docs/modes.md#skills) and [Team Raid](docs/modes.md#team-raid) change what a right or wrong answer does.

Switching (outside Team Raid) takes an **easy problem**, one of the easiest fifth of your level or FAMAT setting. Get it
right and you switch; miss it, skip it or run out of time and you stay in and use a random move, with no boost for your
opponent. Replacing a fainted Pokémon and switches from moves like U-turn are free. The time you get depends on the exam and the problem number: harder
problems get more time (see [Timer](docs/playing.md#timer)). A countdown bar under each problem shows what is left.

## Features
- **Real contest problems**: about 3,100 from AMC 8 (1985-2026), AMC 10 (2000-2025, with gaps) and AMC 12 (2008-2025),
  shown as images so the math and diagrams look exactly as published.
- **Your setup card**: `/amchome` (or `/amc`) opens one card with every mode, every setting as a click-to-pick menu, and big
  buttons that start a battle. Everyone who joins the lobby gets it automatically (see [Your setup card](docs/playing.md#your-setup-card)).
- **A welcome for new players**: a name the server hasn't seen gets 3 numbered steps on its card, and one tip in its first battle.
  `/tutorial` (or **Tutorial** at the bottom of the card) shows them again.
- **Click to answer**: each problem card has A-E buttons (or a box to type in, for MATHCOUNTS and AIME), a Skip button and a
  ⚙️ gear that opens the difficulty menus (typing `/answer C` still works). Once answered, the card collapses into a one-line result.
- **Scaled timer with a live countdown**: more time for later, harder problems, and a bar that goes green, yellow, then red.
- **Your own time**: pick a multiplier or a time limit for your problems before a battle, and when the clock warns you that time is
  running out (see [Timer](docs/playing.md#timer)).
- **Fullscreen questions**: a **Fullscreen** button on each card opens a wide tab with a much bigger problem and large answer buttons.
- **Pick your difficulty**: `/quizlevel 8|10|12|mix|famat|target|aime`, per player, so a friend on AMC 8 can battle you on AMC 12.
- **FAMAT mode (beta)**: `/quizlevel famat` swaps in FAMAT Individual test problems instead, narrowed by division
  (`/famatdivision`) and test (`/famattest`). Every battle opens with a card to pick these before your first move.
- **FAMAT solutions**: in FAMAT mode the end-of-battle review shows the worked solution under every problem you missed,
  cropped from the FAMAT solution PDFs, and a **Solution** button for the rest.
- **Play vs. Mr. Commuting**: no one online? `/quizbot` starts a Random Battle against a server-run
  bot that plays by the same rules: it answers a problem from your own setting before each move, and its misses give
  you the boost. Any singles or doubles format works, with your own team too (see [Mr. Commuting](docs/bots/mr-commuting.md#mr-commuting)).
- **MATHCOUNTS Target**: `/quizlevel target` uses MATHCOUNTS Target problems (2000 to 2025) in any battle. You type the answer.
- **AIME**: `/quizlevel aime` uses #1 to #5 of every AIME (1983 to 2026) in any battle, with 3 to 4 minutes each. Study mode has all 15.
- **MATHCOUNTS Blitz**: a fast 1v1 format with random teams or your own, using MATHCOUNTS Sprint and Countdown problems. You type the
  answer, with 45 seconds for each one, and a right answer gives your move priority: the harder and the faster, the more. Play a friend or Mr. Commuting (see [Blitz](docs/modes.md#blitz)).
- **Skills**: a 1v1 format where the question matters more than the move. The harder it is for your math rating, the more
  damage a right answer does and the less a miss costs (see [Skills](docs/modes.md#skills)).
- **Team Raid (beta)**: 3 players against a server-run raid boss that attacks back, answering the parts of FAMAT Team
  questions together (or MATHCOUNTS Team questions), with **Team Meteor** damage boosts for the final answer (see [Team Raid](docs/modes.md#team-raid)).
- **My stats**: `/mystats` opens a tab with your ratings, how often you're right, and every question you got right or wrong with
  its solution. It opens by itself after a battle (see [My stats](docs/stats.md#my-stats)).
- **Quests and streaks**: `/quests` has a new challenge every day and every week, and streaks for days with a right answer and for wins (see
  [Challenges](docs/stats.md#challenges) and [Streaks](docs/stats.md#streaks)).
- **Your best and worst topics**: My stats shows how often you're right in Algebra, Geometry and so on, and Study mode can go over one topic.
- **Your own team or a random one**: 1v1 Battle, Skills, Blitz and Team Raid all have a menu for it on the `/amchome` card,
  under the start buttons.
- **Ratings**: you get a math rating and a battle rating, every AMC, FAMAT Individual, MATHCOUNTS (not Team) and AIME question
  has its own rating, and your questions are picked near your math rating (see [Ratings](docs/stats.md#ratings)).
- **Ranks and a leaderboard**: every rating has a rank, from Sunkern up to Incineroar. `/leaderboard` has everyone (see [Ranks](docs/stats.md#ranks)).
- **Study mode**: `/study` goes over the questions you missed, by set, with no clock. It also has every AIME problem.
- **Review after every battle**: no repeats within a battle, and when it ends you get a review of every problem, your answer,
  the right answer, and a link to the worked solutions on the AoPS Wiki (`/quizreview` also works mid-battle).
- **Battles survive restarts**: a battle carries on after the server restarts, with the same question and clocks (see [Restarts](docs/playing.md#restarts)).
- **Lobby chat survives restarts**: the last 100 or so messages are still there after the server restarts.
- **Server-side only**: nothing to install for players. The normal Showdown client works, and the official client
  supplies all the sprites.
- **See which update is running**: the bottom of the `/amchome` card shows the server's update and commit, like
  `Update 1.4.3 · abc1234`. Click it (or type `/amcversion`) for when the server started and whether it still needs a
  restart to load newer code. Click it again to close the box.
- **Report a broken problem**: every problem card, result line, review row and Fullscreen tab has a **🚩 Report**
  button: one click for "answer choices missing", "answer key looks wrong", "cut off" and so on, or type a note.
  `/feedback` (or **Feedback** at the bottom of the `/amchome` card) sends a bug report or an idea. Admins read it all on
  `/feedbacklist` (see [Feedback](docs/playing.md#feedback)).
- **Fails safe**: if the problem data is missing, the server logs an error and lets moves through.

## Quick start

On Mac or Linux:

```bash
git clone https://github.com/jaikrip001-cmd/amc-showdown.git
cd amc-showdown
npm install
cp config/config-example.js config/config.js
```

On Windows, in PowerShell:

```powershell
git clone https://github.com/jaikrip001-cmd/amc-showdown.git
cd amc-showdown
npm install
Copy-Item config\config-example.js config\config.js
```

Add the [problem data](docs/hosting.md#installing-the-data-zips), then start the server. `--no-security` is for local play only:

```bash
node pokemon-showdown start --no-security
```

Open `https://play.pokemonshowdown.com/~~localhost:8000`, challenge a second window, and pick a move.
Needs Node.js 22.18 or newer.

Settings, all optional, for `config/config.js`:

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

Never use `--no-security` on a server other people can reach, because it gives everyone admin rights.

## Future Updates

Updates that may come, organized from most to least likely
1. Importing Competitions, maybe, but likely not soon since it shouldn't be cumbersome but it also shouldn't be too complex
   currently not a priority.
2. UI Overhaul, although favorable, insanely annoying to pull off since it would require me to fully separate from the client
   so don't be surprised if it never comes. It would also allow a true click-the-question-to-fill-the-screen mode, since
   the current Fullscreen tab is a workaround within the official client.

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

Showdown's original README is kept as [README-showdown.md](README-showdown.md).
