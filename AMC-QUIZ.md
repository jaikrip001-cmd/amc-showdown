# Pokémon Showdown: answer an AMC problem to move

This fork of the Pokémon Showdown **server** adds a "quiz gate": every time a player picks a move, they first get a
real contest problem: AMC 8 / 10 / 12, FAMAT, MATHCOUNTS or AIME (shown as an image). Players use the normal Showdown client.
This page is the reference for running and changing it. The [README](README.md) and [`docs/`](docs) are the player's guide.

| You...                                          | What happens                                                                                     |
|-------------------------------------------------|--------------------------------------------------------------------------------------------------|
| Answer right (`/answer C`, or `/answer 3/4` when it's typed) | Your move goes through                                                                           |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets a random +1 Atk / Def / SpA / SpD        |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                                      |

Switching Pokémon (outside Team Raid) takes an easy problem: one of the easiest fifth of the player's level or FAMAT
setting by difficulty, at least 10 problems, with ties and unrated ones going by their place on the test. Right = the
switch goes through; wrong, skip or timeout = they stay in and a random legal move is used, with no boost. Replacing a
fainted Pokémon and switches from moves like U-turn are free. In doubles, one move plus one switch gets a normal problem.

Re-picking while a problem is open keeps the same problem, and an easy one for switching can't be used for a move.
After a wrong answer, a skip or a timeout, that move is locked in: Cancel is hidden and refused, so you
can't pick again and get a fresh problem. After a right answer, Cancel works as usual.

## Commands
- `/amchome` (or `/amc`) shows your AMC Showdown card: the mode (1v1 Battle, Skills, Blitz or Team Raid), the start buttons, and the level, FAMAT division and
  test (or raid division, competition and year) as click-to-pick menus, `?` tooltips with the rules, and a Commands view. Clicks redraw the same card instead
  of posting chat lines, and it shows how many problems your setting has. Everyone who joins the lobby gets it automatically.
  The FAMAT division and test, and the raid question set (division, competition, year), are click-to-pick menus: open one,
  click a choice, and it applies at once (no Go/Apply button). In Team Raid mode the set is the host's choice for the whole party: hosting a lobby, it applies to the lobby
  at once; in someone else's lobby the card shows their set instead.

Every problem card has clickable buttons for these (A-E and Skip, plus a click-to-pick menu behind the ⚙️ for AMC 8 / 10 / 12 / Mix / FAMAT / MATHCOUNTS Target / AIME); typing works too.
- `/answer A-E`, `/skip`
- `/quizlevel 8|10|12|mix` sets your difficulty (AMC 8 easiest, AMC 12 hardest); `famat`, `target` and `aime` switch to those contests
- `/quizyear 2015` or `/quizyear 2010-2015` keeps your problems to those competition years, on top of the level (and in Blitz); `any` turns it off.
  It has no button. A set with no problems from then uses any year, and so does a battle once you've seen all of them.
- `/quizmiss picked` keeps the move you picked after a miss, a skip or a timeout, at 0.5x damage; `random` (the default) is a random move at 1x. Same as
  **If you miss** behind the ⚙️ on the `/amchome` card. The numbers are `MISS_DAMAGE` in `server/quiz-miss.ts`. Status moves become a random move either way.
- `/quizreview` lists every problem you were asked, your answers, and links to the AoPS worked solutions.
  It also appears automatically when a battle ends.
- `/mystats` opens a tab with your ratings, how often you're right in each set, and every question you've answered.
  `/missed` shows only the ones you got wrong. It opens by itself after a battle (`/mystats auto off` stops that).
- `/study` goes over the questions you missed, by set, with no clock and no rating changes. `/study aime` practices every AIME problem.
- `/leaderboard` lists everyone by math or battle rating. `/rating [name]` shows one player's (see [Ratings](#ratings)).
- `/raid` starts and sets up a [Team Raid](#team-raid-3-players-vs-a-raid-boss-famat-team-questions), and `/quizbot` plays Mr. Commuting.
- `/tutorial` shows the 3 steps for new players again, and `/feedback` sends a bug report or an idea.
- `/amcversion` shows which update the server is running, and whether it needs a restart.

## Playing alone: Mr. Commuting
The `/amchome` card's **More formats** button opens the client's challenge window for him (`/challenge Mr.
Commuting` run client-side: `name="parseCommand"` for the old client, `data-cmd` for the new one); the server answers
`userdetails` for him as online so that window opens.
`/quizbot [auto|easy|normal|hard]` (or `/mrcommuting`, `/amcbot`, or the purple button on the `/amchome` card) starts a [Gen 9]
Random Battle against Mr. Commuting, a server-run player. `/quizbot hard, gen9randomdoublesbattle` plays another
random-team format. For any other two-player format, challenge him with your own team: `/challenge Mr. Commuting, gen9ou`
(the client's challenge window picks the team; `/quizbot gen9ou` shows the same tip). He accepts at once and brings a
legal team built from random-battle sets of the same mod or generation, at the format's level, each set and then the
team checked with the format's validator. Free-For-All and Multi formats are not supported.
The difficulty you pick is remembered until a restart (Auto at first) and also applies to challenges.
His team always has one signature Pokémon, picked at random each battle (Gen 4+; `SIGNATURES` in `server/quiz-bot.ts`):
Tera Rabsca, G-Max Orbeetle (ability Orbital Command, in `data/abilities.ts`) or Mega Heracross, with custom sets. It is
added without the format's checks; in random formats the rest is the format's own random team (sometimes with his
Serperior). In other formats it starts from the signature's partner list (random-battle sets, checked) and is filled with random ones, with at
most 2 Ubers or AG Pokémon (`MAX_UBERS`). `>quizbotsig` tells the battle about it (logged for replays): custom base stats per forme
through ModifySpecies (so Mega Evolution and Gigantamax keep them), Speed Boost after Mega Evolving, and its power
(Terastallize or Dynamax) even in gens without it. At team preview he ranks his Pokémon by damage dealt to your team
minus damage taken from it, always brings the signature (bring-6-pick-4/3 formats), and leads with the best.
- You get the usual problem before every move.
- The bot answers a problem from your level or FAMAT setting before each of its moves, after 3-15 seconds. Right
  (the log names the problem): it uses the raid boss AI's move (`sim/raid-boss-ai.ts`). Wrong: random legal move and
  your active Pokémon gets a random +1 Atk / Def / SpA / SpD.
- Chance of a right answer: Easy 45%, Normal 65%, Hard 85%, then +10% for a test's first problem down to -10% for its
  last, +10% AMC 8 / -10% AMC 12, and in FAMAT +5% Algebra I and Geometry, -5% Precalculus and Statistics, -10% Calculus.
- Easy shakes its move scores up a lot, Hard barely. It Terastallizes for a clearly better hit (or on its last
  Pokémon), and when one of its Pokémon faints it sends in the one whose best attack does the most to yours. In
  doubles it picks a move and target for each active Pokémon (one Tera per side; ally moves go to its partner).
- A player's first 4 battles against him are a warm-up (`WARM_UP` in `server/quiz-bot.ts`): he plays like Easy with no signature Pokémon, and
  each step has its own change to his chance of a right answer and to his team's levels. The first is easy on any difficulty; after it, Hard
  skips the rest. Battles are counted from the player's saved answers, so it needs no log of its own.
  `test/scripts/quiz-bot/warm-up-sim.js` measures how often a beginner wins each one.
- **Auto** (`autoPlan` in `server/quiz-bot.ts`) turns the player's two ratings into two strengths from 0 (Easy) to 2 (Hard), when the battle
  starts. The math rating sets his chance of a right answer and how long he thinks. The battle rating sets how loosely he picks moves, the levels of
  his team and whether he brings his aces. Bot battles never move the battle rating, so the math rating stands in for it: with `n` ranked battles
  it's `math + (battle - math) * n / 10`, and the battle rating alone from 10 (`RANKED_TO_COUNT`). Ratings set by an admin don't count. Answers with
  more than the normal time don't move the math rating, so that side doesn't change for someone who always has more.
  `warm-up-sim.js 100 1500,1500/1900` measures how often a player wins at those ratings (math/battle).
- At the end the battle says how many problems it got right.
- Chat: he comments on answers, faints, big hits and so on, at most 2 lines a turn, and on his life after 3 quiet turns. The
  lines and how often he says them are in `server/quiz-bot-chat.ts`. His signature Pokémon's first entrance and its power
  always get a line of their own (`SIGNATURE_LINES`).

**Dunce Cap** (held item, `data/items.ts`, alias Dunce Hat; add it in the client by importing `@ Dunce Cap`): when its holder's player answers wrong, `>quizresult` lowers the holder's
active Pokémon one stage in the random stat instead of boosting the foe ("X's Dunce Cap activated! Its Sp. Atk fell!").

## MATHCOUNTS Target
`/quizlevel target` (also `mathcounts`) uses MATHCOUNTS **Target** problems in any normal battle and against Mr. Commuting. The
rules are the usual ones, but answers are typed, exactly as in Blitz below. Time: 90s for #1 rising to 150s for #8 (the real
round gives 6 minutes for each pair; `TARGET_TIME_RANGE` in `server/quiz-gate.ts`), and `quizseconds` and `quiztimescale` apply. If
the battle timer is on, a Target problem still gets its full time. Answers move the math rating and the question's rating.

## AIME
`/quizlevel aime` uses #1 to #5 of every AIME from 1983 to 2026 (355 problems) in any normal battle and against Mr. Commuting. It's off
unless a player picks it. Later problems take too long for a turn, so only Study mode has them (all 1,065, with no clock).
- **Time:** 180s for #1 rising to 240s for #5 (`AIME_BATTLE_LAST` and `AIME_TIME_RANGE` in `server/quiz-gate.ts`). `quizseconds` and
  `quiztimescale` apply. If the battle timer is on, a problem still gets its full time.
- **Answers** are typed whole numbers from 0 to 999. `042` and `42` are the same.
- **Ratings:** battle answers move the math rating and the question's rating. Study mode ones don't.

Data: unzip `aime-data.zip` into `data/aime/`, so `data/aime/problems.idx` and `data/aime/images/` exist. `exports.aimedata` sets another
folder. To build it from the Toomates AIME compendium PDF (or to add a year), then copy the output there:
`python3 tools/amc-importer/build_aime.py CompendiumAIME.pdf OUTDIR`. `accept` in `problems.idx` lists other answers that count (2022
AIME II #8 takes 80 or 81).

## MATHCOUNTS Blitz
**[Gen 9] MATHCOUNTS Blitz** is a 1v1 format of its own: random teams, and every move takes a MATHCOUNTS Sprint or Countdown
problem. No other format uses those two rounds. The rules for right, wrong, skip and switching are the usual ones.
- **Start:** pick the format in Find a battle, or use the **Blitz** tab of the `/amchome` card. `/quizbot hard,
  gen9mathcountsblitz` plays it against Mr. Commuting.
- **Chosen teams:** **[Gen 9] MATHCOUNTS Blitz (Chosen Teams)** (`gen9mathcountsblitzchosenteams`) is the same with your own team, OU rules.
- **Time:** 45 seconds for every problem (`BLITZ_SECONDS` in `server/quiz-gate.ts`), whatever `quizseconds` says. The battle
  timer is always on, with about 30 seconds to pick a move, and a problem always gets its full 45. Running out of time to pick means a
  random move, not a loss.
- **Typed answers** (`server/typed-answers.ts`): any finished form of the exact value is right, whatever form the problem asks
  for: `3/4`, `0.75` and `75%`, or `5 1/4`, `21/4` and `5.25`. Also `2sqrt3`, `32pi`, `(2, 3)`, `1,440`. The problem's own unit
  is optional. Rounded values (`0.33` for 1/3) are wrong.
- **Answers that aren't numbers:** expressions in any equal form (`x+2`, `72/c`), times (`4:30`), days, names and letters.
- **Sent back, not marked wrong:** answers that aren't finished (`6/8`, `17*23`, `2^10`, `sqrt12`) or can't be read. The card says
  why without saying if it's right, and the clock keeps running. This also stops the answer box from doing the arithmetic.
- **Priority for a right answer** (`server/blitz-priority.ts`): the tier's worth (Easy 1 to Very hard 4) × (whole seconds left, rounded up)² ÷ 45,
  rounded, at least 1 and at most 180. The tiers are the Skills ones (`tierFor` in `server/quiz-skills.ts`), from the player's math rating. Time is
  counted from when a player's own problem shows up, summed over the turn if they cancel and pick again. The battle gets
  `>quizpriority p1 [priority] [ms] [tier]`, and `addAnswers` in `sim/quiz-results.ts` adds it when the turn starts. It only changes the order:
  Quick Guard and the like don't block a move for it. Mr. Commuting's times are `BLITZ_SHARE` in `server/quiz-bot.ts`; he locks in sooner.
  His problems count as hard as they are for the player he's up against.
- **Priority on the card:** `priorities` in each move request has every move's own priority (`sim/blitz-priority.ts`; the server takes it out
  before players get the request). `renderPriority` in `server/hit-badge.ts` draws it with what the answer adds, stepping down by itself.
  It leaves out an opponent's ability that hasn't been shown. Singles only: in doubles the card shows just what the answer adds.
- **Priority number:** at the start of the turn each player sees their own move's priority and its pieces (`showPriorities` in
  `sim/battle-counters.ts`).
- **Psychic Terrain Clause** (`data/rulesets.ts`): bans Psychic Terrain and Psychic Surge. Random teams with either are made again (`getGenerator`
  in `sim/teams.ts`), and Mr. Commuting never brings Tera Rabsca.
- **Blitz Priority Mod** (`data/rulesets.ts`): Dazzling, Queenly Majesty and Armor Tail give the opponent's moves -5 priority instead of
  blocking priority moves. Their usual effect in `data/abilities.ts` is off with this rule. Every Blitz format has both rules.
- **Secret until both moves are in:** what an answer does (`>quizresult`: the message and the boost) is held until the turn starts
  (`BLITZ_EVENTS` in `sim/quiz-results.ts`), because a player who answered right can still Cancel and pick again until the other one
  is done. Countdowns ("has 20 seconds left") only go to the player they're for.
- **Ratings:** Blitz answers move the math rating and the question's rating, and questions are matched to the math rating, like
  AMC and FAMAT ones.

Data: unzip each `mathcounts-*.zip` into `data/mathcounts/`. The server reads every `problems*.json` there (a list of `{id, year,
level, round, use, number, answer, unit, image}`; `image` is the picture's path from that folder; optional: `accept`, other answers that count, and `solution`, a
picture of the worked solution, shown in the review for problems you missed), so a new year is only one
more zip and a restart. `difficulty.json` is optional and takes the ids in those files; without it a problem gets an estimate from its level, round
and number. The same files hold the Target and Team problems. `exports.mathcountsdata` sets another folder.

## Random or chosen teams on the card
The menu next to the problems picks which teams both start buttons use: `/amchome teams random|chosen`. With your own team, the buttons run
`/challenge an opponent, [format]` or `/challenge Mr. Commuting, [format]` in the client, which opens its challenge window with every format
and your teams. "an opponent" isn't a user: the server answers `userdetails` for them, and `/challenge anopponent, [format]` searches
(`server/team-picker.ts`). If the team is rejected, the client's team window opens to pick another.

On Skills and Blitz the window is for "an opponent (Skills)" or "Mr. Commuting (Blitz)", because the client only sends a name and a format.
`server/quiz-modes.ts` reads the mode from the name and adds its rule: `gen9ubers@@@Skills Mod`, or `gen9ubers@@@MATHCOUNTS Blitz Mod`. OU and
Random Battle use the modes' own formats instead. These are the only custom rules `/search` takes, and those searches have no ladder.

Team Raid has its own toggle, because there the host picks for everyone.

**Invite from active** on those tabs sends Showdown's own challenge (`/amchome invite [name]`, or the client's challenge window with
chosen teams), so accepting and cancelling work as usual. On Team Raid it runs `/raid invite [name]`, which opens a lobby if needed.

The red **Battle!** button belongs to Showdown's client, so the server can't restyle it. It sends `/search` from no room, which is how
`sendToCard` in `amc-home.ts` tells it from the card's buttons: the first press shows the card and a note, the second searches.

While a player searches, the green button is **Cancel search** (`/cancelsearch`). `Ladders.onSearchUpdate` redraws the card when a search
starts, is cancelled or finds someone, so it covers searches from the **Battle!** button too.

## New players
A name with no line in `logs/onboarding.jsonl` and no saved answers is new (`server/onboarding.ts`). Picking one puts the welcome on its
`/amchome` card until its first battle starts, and the first problem in a battle, Team Raid included, comes with one tip. `/tutorial`
restarts it and `/tutorial skip` ends it. The last line for a name in the log is where that player is: `welcome`, `battle` or `done`.

## Skills
**[Gen 9] AMC Random Skills** and **[Gen 9] AMC Skills** (own team, OU rules) are normal quiz battles with the `Skills Mod` rule, which
works in any two-player format. The table of what each question is worth is in the [game modes page](docs/modes.md#skills).
- **Numbers:** `SKILL_TIERS` and `SWITCH_MISS_DAMAGE` in `server/quiz-skills.ts`, nowhere else. The rules on the cards come from them too.
- **Tier:** Glicko-2's expected score for the player's math rating against the question's rating, taken when the question comes up.
  For Mr. Commuting, who has no math rating, it is his own chance of getting the question right.
- **In battle:** the server sends `>quizskill p1 {"result":"right","tier":"Hard","damage":2}`, which is in the input log, so replays keep
  the numbers they were played with. A right answer is only announced once the turn starts. A Dunce Cap holder takes the stat
  drop instead of the opponent getting the boost; the opponent still heals.

## Team Raid (3 players vs. a raid boss, FAMAT Team questions)
Two formats: **[Gen 9] AMC Random Team Raid** (random teams) and **[Gen 9] AMC Team Raid** (your own teams:
Doubles Ubers rules with at most 2 restricted legendaries; bring 3 to 6 Pokémon and pick 3 at Team Preview). Players p1-p3 are the party; p4 is always a server-run boss with a random
set at level 100: a legendary, a Terastallizing Pokémon, a Mega, a "Dynamax" Pokémon (double HP; Gen 9 has no Max
Moves) or Eternamax Eternatus. The boss has 5x HP and +1 in every stat, and attacks back. It gets 10% more HP for each
restricted legendary among the 3 Pokémon each player brings in (`RAID_RESTRICTED_HP` in `config/formats.ts`), in both formats. Status conditions (and confusion, Taunt, Encore, etc.) and percentage-based moves (Super Fang,
Ruination, Nature's Madness, Endeavor, Pain Split, Final Gambit, Leech Seed, Ghost-type Curse, the salt from Salt Cure, the damage each turn from trapping moves) don't work on it, and Perish Song and Destiny Bond fail. Sandstorm and Hail do hurt it. The party's attacks always go to
the boss, never to a teammate, and support moves (Helping Hand, Coaching, Heal Pulse, etc.) only work on teammates,
never on the boss. Moves for your side or your allies (Reflect, Light Screen, Tailwind, Life Dew, Howl, Heal Bell,
etc.) cover the whole party. The party wins by knocking the boss out.

Each turn is a round built from one FAMAT Team question:
- Each player answers their own lettered part (A, B or C; the letters rotate every round) by typing the answer. The
  part shows up once the player picks a move, with that player's own 75-second clock from the pick, and a round bar
  shows who has answered and picked. A right answer's speed sets that player's damage against the boss that turn: within 25s 2x, within 50s 1x,
  after that 0.5x. Skip or timeout: random move at 0.5x (players with no move 2 minutes into the turn get a random
  one). Wrong: random move that does no damage to the boss (0x). The boss never gets boosts from wrong answers.
- **Multiplier counter:** after each hit on the boss, a line in the battle log with the product of everything that multiplied it, and its
  pieces (`sim/battle-counters.ts`). `Battle#traceHits` makes the battle engine note each modifier as it applies it; damage is unchanged.
  A multi-hit move shows its best hit. The raid's best hit is only mentioned from 2x up (`BEST_MIN`). Fixed damage (Seismic Toss) shows none. Skills has it too, with each player's items and
  abilities only in their own copy.
- **Number by the answer box:** `sim/hit-preview.ts` tries every move on a copy of the battle when the turn starts (about 2 ms) and adds
  `hitPreviews` to the party's requests; `RoomBattle` takes it out before players get them. The boss's item and ability are blank in the
  copy until the log or a counter has shown them. The number is an SVG picture that steps down by itself (`renderBadge` in
  `server/hit-badge.ts`), because the client can only redraw a whole card and that would clear the answer box. If a player picks another
  move with the card open, the new number goes under the clock. Skills (singles) has it too, with one copy per player: each only gets what
  they could know about the other's Pokémon, Illusion included.
- **Fullscreen tab:** while a player is answering, only its clock and status line change (`|selectorhtml|`). Redrawing the page would clear
  their answer box.
- If the question has a part D, all three players then get 30 seconds for **Team Meteor**: 1 right gives the party
  1.25x damage against the boss that turn, 2 right 1.5x, all 3 right 3x, on top of each player's speed multiplier.
  No part D: no Team Meteor.
- Questions with no per-part answers are used whole: all three players get the same Team question, graded on its final answer.
- MATHCOUNTS Team questions (from `data/mathcounts/`) are the **MATHCOUNTS** division: `/raid division mathcounts`, or **MATHCOUNTS Team** in the `/amchome` card's Problems menu, with the levels as
  competitions (`/raid test school|chapter|state|national`) and years. They are always used whole, with 120 seconds
  (`MATHCOUNTS_SECONDS` in `server/team-raid.ts`) and no Team Meteor: within 40s 2x, within 80s 1x, after that 0.5x. Answers are
  checked as in Blitz, so unfinished ones are sent back. "Any division" means any FAMAT one.
- Answers are free response: `11`, `-3/4`, `2sqrt3`, `2√3`, `3pi` and equivalent forms (like `0.75` for `3/4`) are accepted.

Starting one:
- Find a battle: pick [Gen 9] AMC Team Raid (your own teams) or [Gen 9] AMC Random Team Raid in the format list and
  click **Battle!** The raid starts as soon as 3 players are searching that format.
- Quickest with friends: `/raid with name, name` opens a raid and PMs both a Join button; it starts when both join.
  After a raid, **Raid again** starts the next one with the same party once everyone clicks it.
- With friends: challenge one of them in either raid format, then invite the third with `/raid invite name` or the
  **Add Player** box in the battle (the boss fills p4).
- **Teammate bots**: `/raid solo` (or **Raid with Jim Bot & Crackers** on the `/amchome` card) starts a raid with both bots.
  The host adds one with **Add** on the lobby card or `/raid addbot Jim Bot|Crackers`, and takes it out with
  `/raid removebot`. `/raid with name, Jim Bot` works too, and so does `/raid addbot` in a raid battle waiting for players.
  - Teams: a random one of the bot's own (`server/raid-bot-teams.ts`) every raid, in both formats.
  - Right answers: the chance is the Glicko-2 expected score of the people's mean math rating (1500 for a new player)
    against the question's rating, 100 points easier for a lettered part, always between 5% and 95%
    (`server/raid-bots.ts`). Bots' answers aren't saved in the answers log and don't change anyone's rating.
  - They think for 15% to 85% of the clock, longer on questions that are hard for them. Once every person is done they
    finish within 1.5 seconds, and keep the speed bonus of the time they had planned.
  - Chat: they comment on boosts, faints, the boss getting low and so on, at most 2 lines a turn each. The lines are in
    `server/raid-bot-chat.ts`.
  - Moves: `sim/raid-teammate-ai.ts`. If the last person forfeits, the raid ends.
- Lobby: `/raid new [division]` in a chat room. Others click **Join**, or you invite them with the
  lobby's **Invite** box or `/raid invite name`, which PMs them a Join button. The battle starts at 3.
- **Random or chosen teams**: the Teams buttons on the `/amchome` card and the host's lobby card, or `/raid teams
  random|chosen` (random is the default). With chosen teams, each player gets the client's team window when they join
  and picks one of their own; the raid starts once all 3 have picked. **Pick my team** /
  **Change my team** on the lobby card (`/raid team`) opens the window again. Raid again keeps the same teams.
- **Game mode**: the Game mode menu on the `/amchome` card, the buttons on the host's lobby card and battle card, or `/raid mode
  standard|speed` (standard is the default). In **Speed Priority**, everyone whose answer was right in time for 2x damage also gets +1
  priority that turn: the server adds `first=p1,p3` to `>raidmult`, and `raceRaid` in `sim/quiz-results.ts` moves them up when the turn
  starts. A change during a raid waits for the next round, and Raid again keeps the mode.
- While your raid is open, the `/amchome` card's Start row has **Show raid card** (`/raid card`, puts the lobby card back at
  the bottom of the chat) and **Close raid**. Start Raid comes back as soon as the raid starts or closes.
- **Invite from active** (once you're in a raid: on the lobby card, or in a raid battle waiting for
  players; `/raid active` toggles it) lists who's online with a label: Free, In a battle, In a raid, In a raid lobby,
  Busy, Away, Invited or Not taking invites. Click **Invite** next to a name. Free players come first; only you see your open list.
- `/raid division Algebra II` (or `any`) picks the division for raids you start; `/raid divisions` lists them.
- `/raid test feb reg` picks the competition (January/February/March Regional, the Invitationals, State, National, or
  `regional`/`invitational` for all of them, or `any`); `/raid tests` lists the ones with Team questions in your division.
- `/raid year 2015` picks the year (or `any`); `/raid years` lists them. Division + competition + year is one exact
  test, e.g. Algebra I, January Regional, 2015, so the whole party works the same paper.
- All three are click-to-pick menus (a click applies it, no Set button) on the `/amchome` card, the lobby card and a
  card in the raid battle; `/raid set division|competition|year` is what they send. The host sets the question set
  for everyone: the lobby host, the challenger, or in Find a battle the first player matched. In the battle only the
  host gets the menus; teammates see what's set (if the host leaves the battle, anyone can change it). A change before
  anyone has answered re-deals the current question; otherwise it applies from the next round. A pick with no Team
  questions stays set, and rounds fall back to the same competition, then the division.

The raid recap at the end shows the worked solution under each Team question you missed (where the test has one) and
a **Solution** button for the rest (`/quizsolution`).

Data: `data/famat/team.idx` (JSON `{problems: [{id, division, exam, year, num, of, ans, parts: {A, B, C, D}, sol}]}`;
`ans` and each part are free-response text, `|` separates accepted alternatives) plus `data/famat/images/<id>.png` and, optionally,
worked solutions in `data/famat/solutions/<id>.png` (`FAMAT_DIR=... python3 tools/famat-importer/build_team_solutions.py
out data/famat/team.idx`, then copy `out/solutions` into `data/famat/`).
Settings: `exports.raidnometeor` (true turns Team Meteor off), `exports.famatdata` (another data folder).

## Feedback and problem reports
`server/chat-plugins/feedback.ts`. Each problem card, result line, review row and Fullscreen tab has a Report button that
sends `/reportquestion <id>` (`team:<id>` for Team questions); that shows reason buttons, which send
`/reportquestion <id>, choices|key|cutoff|picture` or `<id>, other, <note>`. `/feedback [bug|idea|other], <message>`
(or the form at `/feedback`) sends general feedback. Admins (`lockdown` permission) get a PM from the server for each
item, plus a line in the staff room if it exists, and manage them on `/feedbacklist [open|done|all]` and
`/feedbackdone [undo] <ids>`. Storage: `logs/feedback.jsonl`, one JSON object per line; "done" marks are appended as
`{"done": id}` lines. 8 items per player per 10 minutes; guests and locked users can't send.

## Install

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

Add the [problem data](#the-problem-data-is-not-in-this-repo), so that `data/amc/problems.idx` and `data/amc/images/` exist, then start the server. `--no-security` is for local play only:

```bash
node pokemon-showdown start --no-security
```

Open `https://play.pokemonshowdown.com/~~localhost:8000` (the official client supplies all sprites).
If `data/amc/` is missing, the server logs an error and simply lets moves through.

## Settings (config/config.js, all optional)

```js
exports.quizgate = true;     // false turns the mod off
exports.quizlevel = '10';    // default difficulty ('8' | '10' | '12' | 'mix' | 'famat' | 'target' | 'aime')
// exports.quizseconds = 45;    // one flat limit for every problem (leave it out for the timer that scales with the problem)
// exports.quiztimescale = 1.5; // multiplies the scaled timer (1.5 = 50% more time)
// exports.quizmatching = false; // picks questions at random instead of near each player's math rating
// exports.raidnometeor = true; // turns Team Meteor off in Team Raid
// exports.famatdivision = 'Algebra II'; // default FAMAT division, and famattest is the default test ('February Regional')
exports.amchomerooms = ['lobby']; // rooms where joining players get the /amchome card, in place of the room intro ([] = only on /amchome)
// exports.quizdata = '/other/folder'; // another folder for the AMC data; also famatdata, mathcountsdata and aimedata
```

## The problem data is NOT in this repo
The AMC problems are © the Mathematical Association of America, so the images are not committed here.
Build them yourself from the three Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`;
Gerard Romo Garrido, CC BY-NC 4.0):

```bash
pip install -r tools/amc-importer/requirements.txt
AMC_PDF_DIR=/folder/with/pdfs python3 tools/amc-importer/build_dataset.py out 8     # then 10, then 12 (~1.5 min each)
python3 tools/amc-importer/merge.py out
mkdir -p data/amc && cp out/problems.idx data/amc/ && cp -r out/images data/amc/
```

Or copy an existing `data/amc/` folder from another install. Results: about 3,100 problems (AMC 8 1985-2026, AMC 10
2000-2025 with some gaps, AMC 12 2008-2025).

## Question IDs and difficulty
Every question has a permanent ID that says where it came from. Its difficulty can change over time, so it is stored next
to the ID, never inside it. AMC and FAMAT work the same way.

| Question | ID |
|---|---|
| 2020 AMC 10A #5 | `amc10a-2020-05` |
| 2021 Fall AMC 12B #17 | `amc12b-2021f-17` (`f` = the extra fall exam of 2021; the spring one is plain `2021`) |
| 2000 AMC 12 #3 | `amc12-2000-03` (no A/B version that year) |
| 1988 AJHSME #12 | `amc8-1988-12` (the AMC 8's old name) |
| FAMAT Individual | `famat-<division>-<test>-<number>`, e.g. `famat-algebrai-t163-01` |
| FAMAT Team | `famatteam-<division>-<test>-<number>` |
| MATHCOUNTS | `mathcounts-<year>-<level>-<round>-<number>`, e.g. `mathcounts-2024-state-sprint-18` |
| 2022 AIME II #8 | `aime2-2022-08` |
| 1983 AIME #5 | `aime-1983-05` (one AIME a year until 1999) |

**IDs**
- Save the ID, never a picture name or a position in `problems.idx`, for anything about a question (reports, stats,
  missed questions). Never reuse an ID, even if its question is removed.
- The server works AMC IDs out when it loads the data (`questionId` in `server/quiz-gate.ts`), so `data/amc/` needs no
  rebuild and picture files keep their names. `/reportquestion` still accepts older ids (`d14-amc10a-2020-05`,
  `10-2020AMC10A-05`).
- A problem that was on both the AMC 10 and the AMC 12 has two IDs, one per exam.

**Difficulty** is the `difficulty` of a loaded question; higher is harder.
- Saved values are in `difficulty.json` in the question's data folder (`data/amc/` or `data/famat/`, where one file covers
  Individual and Team): `{"amc10a-2020-05": 17, "famat-algebrai-t163-01": 12}`. The file is optional, is read when the
  server loads the questions, and survives a rebuild of the data.
- An AMC question that isn't in the file gets a starting estimate from its place on the test: 10 times the AoPS Wiki's
  competition rating. AIME ones work the same way. A FAMAT question that isn't in the file has no difficulty yet.

| Starting difficulty | #1 | #10 | #12 | #20 | #25 |
|---|---|---|---|---|---|
| AMC 8 | 10 | 14 | 15 | 21 | 25 |
| AMC 10 | 10 | 20 | 21 | 25 | 40 |
| AMC 12 | 10 | 20 | 23 | 35 | 50 |

The AIME goes 15 (#1), 25 (#3), 35 (#6), 45 (#9), 55 (#12), 65 (#15).

`node build && node tools/question-ids.js > question-ids.csv` lists every question with its ID and difficulty, easiest
first, and reports AMC questions that couldn't get an ID and exams with missing questions.

## Saved answers
Every problem a player is shown in a battle adds one line to `logs/answers.jsonl` when it's over, for 1v1, Mr. Commuting
and Team Raid (`server/quiz-answers.ts`). Answers from before Update 1.4.15 weren't saved. The ratings below are worked
out from them.

| Field | Meaning |
|---|---|
| `time`, `userid` | When, and which player (guests aren't saved, since guest names are reused) |
| `qid`, `part` | The question's permanent ID, and the part for Team questions |
| `picked`, `result` | The answer, and `right`, `wrong`, `skip`, `timeout` or `unanswered` (the turn or battle ended first) |
| `ms`, `readMs` | How long the question was up, and the shortest time it takes to read it |
| `mode` | `1v1`, `bot`, `blitz`, `raid`, `meteor` (Team Meteor) or `study` (Study mode, which no rating counts) |
| `forSwitch` | `true` for an easy question for switching out (missing otherwise) |
| `vsBot` | `true` for Blitz against Mr. Commuting (missing otherwise, and before Update 2.14.12) |
| `battle` | The battle it was asked in (missing before Update 2.6.0) |

Two checks decide which answers say something about a question. They are worked out from the saved lines, never saved
themselves, so changing a limit in `server/quiz-answers.ts` also applies to old answers.
- **Too fast:** right or wrong in less than `readMs`. That is 3 to 8 seconds, by the file size of the question's picture
  (more to read makes a bigger file): about 3s for one line, 5s for two full lines.
- **Guessing:** of a player's last 40 first-try A-E answers, the quick ones (under twice the reading time) are looked at
  once there are 12. If 25% or fewer are right, all of that player's answers are left out until 40% are right again or
  they slow down. Team Raid and MATHCOUNTS answers are typed in, so they aren't part of this check.

Seeing a question a second time doesn't count either.

`node build && node tools/answers.js > answers.csv` lists every answer with the reason it is left out, if any, and
prints a summary of each player.

## Ratings
Everything is Glicko-2 (`server/glicko2.ts`, `server/quiz-ratings.ts`): a rating, a deviation (± how sure it is) and a
volatility. Each answer or ranked battle is its own rating period, so ratings move right away.

| Rating | Who | Moved by |
|---|---|---|
| Math rating | each player, 1500 to start | 1v1, Blitz and Mr. Commuting answers: right is a win, and wrong, skip, timeout or too fast is a loss, against the question's rating. A right answer faster than the question's expected time adds up to 6 points. Switch questions count too, except a skip or timeout there, which is choosing to stay in. |
| Battle rating | each player, 1500 to start | ranked (rated) battles: wins and losses only. Kept apart, so Pokemon skill doesn't get anyone harder questions. |
| Question rating | each AMC, FAMAT Individual, Target, AIME and Blitz question | right or wrong answers only, never speed: a strong player missing it pushes it up, a weaker player getting it pulls it down |

- **Starting question ratings** come from `difficulty.json`: difficulty 30 = 1500, and each point is 25 rating points
  (10 = 1000, 50 = 2000). An entry can say where it came from, `{"difficulty": 24, "from": "results"}`, and that sets
  how far answers can move it at first: deviation 75 for `results` (real students' scores), 110 for `same test`, 150 for
  `estimate` (also any plain number) and for AMC questions rated by their number on the test. A question with no
  difficulty starts at 1500 ± 350.
- **Who moves question ratings:** only answers the checks above keep (not too fast, not guessing, not seen before), and
  only from players who already have 30 answers.
- **Expected time:** the median of a question's latest right answers once it has 5, before that half its time limit.
- **Away:** a player's deviation grows back a little for every day without answers or ranked battles.
- **Picking:** each question aims at a rating drawn near the player's math rating minus 70 (about 3 in 5 right), spread
  wider while their rating is unsure, then picks one of the 12 questions nearest it. A question for switching still
  comes from the easiest fifth of the setting, and aims 400 below instead (about 9 in 10 right). Turn it off with
  `Config.quizmatching = false`.

**Set ratings:** `/setrating [user], [math|battle], [rank or number]` (admins) adds a line to `logs/setratings.jsonl`. The rating
starts over from there with a deviation of 60 (`SET_RD`), and the one the player would have without it is kept next to it (`real`).
`off` goes back to that one. Question ratings, opponents' battle ratings, Skills and raid bots always use the real one.

Only the answers (`logs/answers.jsonl`), ranked results (`logs/ranked.jsonl`) and set ratings (`logs/setratings.jsonl`) are saved. The ratings are worked out
from them when the server first needs one, so changing a number in `server/quiz-ratings.ts` applies to everything after
a restart, and the nightly backup already covers all three files. `/elo [user]` shows a player's two ratings, and the end of
a battle shows how far it moved yours. `node build && node tools/ratings.js players > players.csv` (or `questions`)
lists them all.

**Ranks** (`server/quiz-ranks.ts`) are a name and Pokémon for a stretch of either rating, set in `RANKS`. A player has one from
`PLACEMENT` on: 30 rated answers for math (`MIN_ANSWERS` above), 10 ranked battles for battle. Before that it's Unown. `/leaderboard [math|battle]` lists everyone. Nothing
about ranks is saved, so changing them applies to everybody after a rebuild and restart.

## Battles through a restart
`sudo systemctl restart amc-showdown` (or Ctrl+C) pauses every battle and saves it in `logs/saved-battles.jsonl`. The next start plays each
one again from its log, checks that it ended up in the same place, and puts back the questions and clocks. What players see is in
[Restarts](docs/playing.md#restarts).

- The server's output says `Saved 3 battles for the next start.` and then `Brought back 3 of 3 battles`, with the reason for any that failed:
  `journalctl -u amc-showdown -n 50`.
- `/kill` saves battles too. `/lockdown` and then `/kill nosave` ends them instead.
- `/savebattles` saves right away and pauses every battle until the restart, so only use it just before one.
- The file is moved out of the way before it's read, so a broken one can't keep the server from starting. If the server stops while it's
  bringing battles back, it drops all of them the next time and keeps the file as `logs/saved-battles.failed.jsonl`.
- Nothing is saved with `exports.nofswriting = true`.

## Backups
`tools/backup.py` saves the server's own data to Google Drive every night at 04:00, so a dead SD card doesn't lose it.

| In the backup | Not in it |
|---|---|
| `config/` (settings, ranks, rooms, bans, ladders) | Files that come with the repo |
| `databases/*.db`, copied safely while the server runs | The question data (`data/amc`, `data/famat`, `data/mathcounts`, `data/aime`): keep the zips |
| `logs/*.jsonl` (saved answers, reports), `logs/modlog`, `logs/tickets` | Battle logs and the server's other logs, including `logs/lobby-chat.json` (the lobby's recent chat, kept for restarts) |
| `logs/chat` from the last 60 days, if `exports.logchat = true` | The Google sign-in |
| `difficulty.json` from `data/amc`, `data/famat`, `data/mathcounts` and `data/aime`, and the systemd service file | |

Drive keeps the last backup of each of the newest 30 days that have one. Older ones are deleted for good, but only after
the new one has arrived, so chat is gone from Drive after 90 days. Nothing is ever deleted on the server. Backups hold
passwords and players' IPs: don't share the Drive folder, and never put a backup in the repo.

### Connect Google Drive (once)
rclone's built-in Google sign-in is being shut down, so make your own. Use a personal Google account.
1. Google wants a home page and a privacy page. On GitHub, make a public repo named `<your GitHub name>.github.io` with
   two files: `index.md` (`Personal backup tool. [Privacy](privacy)`) and `privacy.md` (`This tool saves its owner's own
   files to their own Google Drive. It collects nothing from anyone else.`). In **Settings > Pages**, deploy from `main`,
   and check that `https://<your GitHub name>.github.io/privacy` opens.
2. On https://console.cloud.google.com make a project, search for **Google Drive API** and click **Enable**.
3. Search for **Google Auth Platform** and click **Get started**: any app name, your email, **External**.
4. **Branding**: fill in the home page, the privacy page, and `<your GitHub name>.github.io` as authorized domain. No logo.
5. **Data Access > Add or remove scopes**: tick only `.../auth/drive.file`, then **Update** and **Save**. The backup can
   then only reach files it made itself, not the rest of the Drive.
6. **Audience > Publish app**. Do this before step 8: a sign-in made while it says "Testing" stops working after 7 days.
   Google's verification isn't needed.
7. **Clients > Create client > Desktop app**. Save the client ID and secret in a password manager.
8. From your PC, open the server with `ssh -L 53682:localhost:53682 <user>@<server>`, then on the server:

   ```bash
   sudo apt update && sudo apt install -y rclone
   cd ~/amc-showdown && python3 tools/backup.py setup
   ```

   Paste the ID and secret, and open the link it prints in the browser on your PC. If Google says it hasn't verified the
   app, click **Advanced** and continue: it's your own. Setup then makes a first backup and turns on the nightly timer.

### Check, run, restore
- `python3 tools/backup.py status`: the newest backups on Drive, and when the next one runs. Look now and then: a
  backup that fails is tried again every 15 minutes, 4 times in all, and then only `journalctl -u amc-backup` says so.
- `python3 tools/backup.py run`: back up now.
- `python3 tools/backup.py restore`: unpack the newest backup into a new folder and print the commands that put it in
  place. It changes nothing on the server itself. Add a name from Drive for an older one.
- **New SD card:** install the server and the question data again, download the newest backup from Drive in a browser,
  copy it over with `scp`, and run `python3 tools/backup.py restore <file>`. Then run `setup` again with the same client
  ID and secret. The service file is in the `system` folder of the backup.

## FAMAT mode
`/quizlevel famat` swaps the AMC problems for FAMAT (Florida Mu Alpha Theta) **Individual** test problems: 30-question,
A-E (E = NOTA) tests from the January/February/March Regionals, the Invitationals, State and Nationals.
- `/famatdivision Algebra I | Geometry | Algebra II | Theta | Precalculus | Calculus | Statistics | all` (short forms: `alg 2`, `calc`, `geo`)
- `/famattest February Regional | March Invitational | State | regional | invitational | any` (short forms: `feb reg`, `mar inv`)
Both switch you into FAMAT mode, and the problem card has click-to-pick menus for them behind the ⚙️.
When a battle starts, each player also gets a setup card with the level menu (plus division and test on FAMAT), so you can pick
before your first move; it folds into one line once your first problem appears. (Not in Team Raids, which use `/raid division`.)
Timer: 45s for #1 rising to 150s for #30.
After the battle, the review shows the worked solution under each FAMAT problem you missed (where the test has one),
and a **Solution** button for the rest: `/quizsolution <problem id>` works for any problem you've already answered.
Server defaults (config/config.js, optional): `exports.quizlevel = 'famat'`, `exports.famatdivision = 'Algebra II'`,
`exports.famattest = 'February Regional'`, `exports.famatdata = '/other/folder'` (default `data/famat/`).

The FAMAT data is not committed either. Build it from the merged FAMAT PDFs (each `X.pdf` with its `X.map.csv`):

```bash
pip install -r tools/famat-importer/requirements.txt          # plus the tesseract program, for scanned tests
FAMAT_DIR=/folder/FAMAT_Merged python3 tools/famat-importer/build_famat.py famat-out
python3 tools/amc-importer/merge.py famat-out
mkdir -p data/famat && cp famat-out/problems.idx data/famat/ && cp -r famat-out/images famat-out/solutions data/famat/
```

Already have `data/famat/` and only want the solutions: `FAMAT_DIR=... python3 tools/famat-importer/build_solutions.py
sol-out data/famat/problems.idx`, then `cp -r sol-out/solutions data/famat/`.

PowerShell: `$env:FAMAT_DIR='C:\path\FAMAT_Merged'; python tools\famat-importer\build_famat.py famat-out` (and
`$env:FAMAT_OCR='0'` to skip scanned tests if tesseract is not installed). How it works: `tools/famat-importer/README.md`.

## What the mod changes
- `server/quiz-gate.ts` (new): problem bank, levels, picking, answer parsing, random-legal-move builder, rendering
- `server/quiz-time.ts` (new): each player's own time (`/quiztime`) and time warning (`/quizwarning`)
- `server/typed-answers.ts` (new): checks typed answers (MATHCOUNTS and AIME)
- `server/quiz-answers.ts` (new): saved answers, and the too-fast and guessing checks
- `server/quiz-history.ts`, `server/chat-plugins/amc-stats.ts` (new): the My stats tab and Study mode, worked out from the saved
  answers. What Study mode can ask is the `STUDY_SOURCES` list in `server/quiz-history.ts`
- `server/quiz-goals.ts` (new): daily and weekly challenges, and streaks, worked out from the saved answers and `logs/battle-results.jsonl`
- `server/quiz-topics.ts` and `data/quiz-topics.json` (new): the topic of each problem, one letter each (`tools/topics/sort_topics.py` makes them)
- `server/room-battle.ts`: the gate in `choose()`, `/answer`, per-player history, timeout, review, turn-timer hook
- `sim/battle-counters.ts` (new), with `traceHits` in `sim/battle.ts` and `sim/battle-actions.ts`: the multiplier counter, and the priority number in Blitz
- `sim/battle-stream.ts` and `sim/quiz-results.ts` (new): `>quizresult` command (public battle-log message + the boost; replay-safe)
- `server/quiz-skills.ts` (new), `Skills Mod` in `data/rulesets.ts` and `>quizskill` in `sim/battle-stream.ts`: Skills
- `server/chat-commands/core.ts`: `/answer`, `/skip`, `/quizlevel`, `/quizreview`, `/famatdivision`, `/famattest`, `/rating`
- `server/quiz-ratings.ts`, `server/glicko2.ts`, `server/quiz-ranks.ts` (new): the ratings, the ranks and the leaderboard's order. `tools/ratings.js`
  lists the ratings as a CSV
- `server/chat-plugins/amc-home.ts` (new): the `/amchome` card, and what Showdown's own Battle! button does
- `server/chat-plugins/amc-quiz.ts` (new): the Fullscreen problem tab
- `server/quiz-modes.ts` (new) and `MATHCOUNTS Blitz Mod` in `data/rulesets.ts`: Skills and Blitz in any format
- `server/team-picker.ts` (new): the window for picking a saved team before a search
- `server/chat-plugins/feedback.ts` (new): the Report buttons, `/feedback` and `/feedbacklist`
- `server/amc-version.ts` (new): which update is running, for `/amcversion`
- `server/roomlogs.ts`: keeps the lobby's recent chat through a restart, in `logs/lobby-chat.json`
- `server/battle-saves.ts`, `sim/battle-snapshot.ts` (new): battles that survive a restart, with `save` and `load` in `server/room-battle.ts`,
  `server/team-raid.ts` and `server/quiz-bot.ts`
- `server/onboarding.ts` (new): the welcome for new players and the tip in their first battle
- `server/quiz-bot.ts`, `server/quiz-bot-chat.ts` (new): Mr. Commuting and what he says (`/quizbot`, `/challenge Mr. Commuting`), `>quizbot` in `sim/battle-stream.ts`, and bot hooks in
  `server/room-battle.ts`
- `server/team-raid.ts` (new), `server/chat-plugins/team-raid.ts` (new), the two Team Raid formats in
  `config/formats.ts`, `>raidmult` in `sim/battle-stream.ts`, and raid hooks in `server/room-battle.ts`
- `server/raid-bots.ts`, `server/raid-bot-teams.ts`, `server/raid-bot-chat.ts`, `sim/raid-teammate-ai.ts` (new): the teammate bots, and `>raidteammate` in `sim/battle-stream.ts`
- `server/bot-names.ts` (new): the names players can't take (the bots', the raid boss's and the challenge windows'), checked in `server/users.ts`
- `tools/amc-importer/`: scripts that crop the PDFs into problem images and parse the answer keys
- `tools/famat-importer/`: the same for FAMAT Individual and Team tests (text PDFs, and scans through Tesseract OCR)
- `tools/backup.py` (new): nightly backup to Google Drive. See [Backups](#backups)

## License and credits
Showdown's code is MIT-licensed (see LICENSE). Keep this project **non-commercial**: the AMC problems belong to the
MAA, and the source compendiums are CC BY-NC. Solutions are linked from the AoPS Wiki.
