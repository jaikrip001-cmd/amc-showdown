# AMC Showdown

**Pokémon Showdown, but every move has to be earned by solving a real contest math problem.**

Pick a move and a real problem appears: AMC 8, 10 or 12, or FAMAT, MATHCOUNTS or AIME if you pick those. Get it right and
your move goes through. Get it wrong and a random move is used instead, and your opponent gets a stat
boost. It started as a dumb idea and turned into a surprisingly good way to practice contest math.

> Unofficial fan project. Not affiliated with Nintendo, The Pokémon Company, Smogon, the MAA, or AoPS.

**Current version: 2.13.1** (Team Raid is still in beta; see [Updates](#updates))

## Contents
- [Play it](#play-it)
- [How a turn works](#how-a-turn-works)
- [Features](#features)
- [Your setup card](#your-setup-card)
- [Skills](#skills)
- [Blitz](#blitz)
- [Mr. Commuting](#mr-commuting)
- [Dunce Cap](#dunce-cap)
- [Team Raid](#team-raid)
- [My stats](#my-stats)
- [Ratings](#ratings)
- [Ranks](#ranks)
- [Timer](#timer)
- [Feedback](#feedback)
- [Quick start](#quick-start)
- [About the problem data](#about-the-problem-data)
- [How the PDF cropper works](#how-the-pdf-cropper-works)
- [Updates](#updates)
- [Future Updates](#future-updates)
- [Known gaps](#known-gaps)
- [What the mod changes](#what-the-mod-changes)

## Play it

The server is hosted at **amc-showdown.tech**. Open
[`https://play.pokemonshowdown.com/~~amc-showdown.tech:443`](https://play.pokemonshowdown.com/~~amc-showdown.tech:443),
pick a name, and your setup card opens in the lobby. Press its green button to play other people, or the purple one to play the bot,
Mr. Commuting, right away (see [Your setup card](#your-setup-card)). Nothing to install: the normal Showdown client works.

## How a turn works

| You...                                          | What happens                                                                              |
|-------------------------------------------------|-------------------------------------------------------------------------------------------|
| Answer right (`/answer C`, or `/answer 3/4` when you type it) | Your move goes through                                                                    |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets +1 to a random Atk / Def / SpA / SpD |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                               |

These are the 1v1 rules. [Skills](#skills) and [Team Raid](#team-raid) change what a right or wrong answer does.

Switching (outside Team Raid) takes an **easy problem**, one of the easiest fifth of your level or FAMAT setting. Get it
right and you switch; miss it, skip it or run out of time and you stay in and use a random move, with no boost for your
opponent. Replacing a fainted Pokémon and switches from moves like U-turn are free. The time you get depends on the exam and the problem number: harder
problems get more time (see [Timer](#timer)). A countdown bar under each problem shows what is left.

## Features
- **Real contest problems**: about 3,100 from AMC 8 (1985-2026), AMC 10 (2000-2025, with gaps) and AMC 12 (2008-2025),
  shown as images so the math and diagrams look exactly as published.
- **Your setup card**: `/amchome` (or `/amc`) opens one card with every mode, every setting as a click-to-pick menu, and big
  buttons that start a battle. Everyone who joins the lobby gets it automatically (see [Your setup card](#your-setup-card)).
- **A welcome for new players**: a name the server hasn't seen gets 3 numbered steps on its card, and one tip in its first battle.
  `/tutorial` (or **Tutorial** at the bottom of the card) shows them again.
- **Click to answer**: each problem card has A-E buttons (or a box to type in, for MATHCOUNTS and AIME), a Skip button and a
  ⚙️ gear that opens the difficulty menus (typing `/answer C` still works). Once answered, the card collapses into a one-line result.
- **Scaled timer with a live countdown**: more time for later, harder problems, and a bar that goes green, yellow, then red.
- **Your own time**: pick a multiplier or a time limit for your problems before a battle, and when the clock warns you that time is
  running out (see [Timer](#timer)).
- **Fullscreen questions**: a **Fullscreen** button on each card opens a wide tab with a much bigger problem and large answer buttons.
- **Pick your difficulty**: `/quizlevel 8|10|12|mix|famat|target|aime`, per player, so a friend on AMC 8 can battle you on AMC 12.
- **FAMAT mode (beta)**: `/quizlevel famat` swaps in FAMAT Individual test problems instead, narrowed by division
  (`/famatdivision`) and test (`/famattest`). Every battle opens with a card to pick these before your first move.
- **FAMAT solutions**: in FAMAT mode the end-of-battle review shows the worked solution under every problem you missed,
  cropped from the FAMAT solution PDFs, and a **Solution** button for the rest.
- **Play vs. Mr. Commuting**: no one online? `/quizbot easy|normal|hard` starts a Random Battle against a server-run
  bot that plays by the same rules: it answers a problem from your own setting before each move, and its misses give
  you the boost. Any singles or doubles format works, with your own team too (see [Mr. Commuting](#mr-commuting)).
- **MATHCOUNTS Target**: `/quizlevel target` uses MATHCOUNTS Target problems (2000 to 2025) in any battle. You type the answer.
- **AIME**: `/quizlevel aime` uses #1 to #5 of every AIME (1983 to 2026) in any battle, with 3 to 4 minutes each. Study mode has all 15.
- **MATHCOUNTS Blitz**: a fast 1v1 format with random teams or your own, using MATHCOUNTS Sprint and Countdown problems. You type the
  answer, with 45 seconds for each one. Play a friend or Mr. Commuting (see [Blitz](#blitz)).
- **Skills**: a 1v1 format where the question matters more than the move. The harder it is for your math rating, the more
  damage a right answer does and the less a miss costs (see [Skills](#skills)).
- **Team Raid (beta)**: 3 players against a server-run raid boss that attacks back, answering the parts of FAMAT Team
  questions together (or MATHCOUNTS Team questions), with **Team Meteor** damage boosts for the final answer (see [Team Raid](#team-raid)).
- **My stats**: `/mystats` opens a tab with your ratings, how often you're right, and every question you got right or wrong with
  its solution. It opens by itself after a battle (see [My stats](#my-stats)).
- **Your own team or a random one**: 1v1 Battle, Skills, Blitz and Team Raid all have a menu for it on the `/amchome` card,
  under the start buttons.
- **Ratings**: you get a math rating and a battle rating, every AMC, FAMAT Individual, MATHCOUNTS (not Team) and AIME question
  has its own rating, and your questions are picked near your math rating (see [Ratings](#ratings)).
- **Ranks and a leaderboard**: every rating has a rank, from Sunkern up to Incineroar. `/leaderboard` has everyone (see [Ranks](#ranks)).
- **Study mode**: `/study` goes over the questions you missed, by set, with no clock. It also has every AIME problem.
- **Review after every battle**: no repeats within a battle, and when it ends you get a review of every problem, your answer,
  the right answer, and a link to the worked solutions on the AoPS Wiki (`/quizreview` also works mid-battle).
- **Lobby chat survives restarts**: the last 100 or so messages are still there after the server restarts.
- **Server-side only**: nothing to install for players. The normal Showdown client works, and the official client
  supplies all the sprites.
- **See which update is running**: the bottom of the `/amchome` card shows the server's update and commit, like
  `Update 1.4.3 · abc1234`. Click it (or type `/amcversion`) for when the server started and whether it still needs a
  restart to load newer code. Click it again to close the box.
- **Report a broken problem**: every problem card, result line, review row and Fullscreen tab has a **🚩 Report**
  button: one click for "answer choices missing", "answer key looks wrong", "cut off" and so on, or type a note.
  `/feedback` (or **Feedback** at the bottom of the `/amchome` card) sends a bug report or an idea. Admins read it all on
  `/feedbacklist` (see [Feedback](#feedback)).
- **Fails safe**: if the problem data is missing, the server logs an error and lets moves through.

## Your setup card

Everything starts from one card in the lobby. `/amchome` (or `/amc`) brings it back, and clicks redraw it instead of posting chat lines.
From top to bottom:

1. **Pick a mode:** **1v1 Battle**, **[Skills](#skills)**, **[Blitz](#blitz)** or **[Team Raid](#team-raid)**. The `?` next to them has the rules.
2. **Pick your problems:** on 1v1 Battle and Skills, the blue **Problems** button opens the list: AMC 8, 10, 12 or a mix, FAMAT, MATHCOUNTS or
   AIME. FAMAT adds **Division** and **Test** menus. On Team Raid the same button has FAMAT Team and MATHCOUNTS Team, for the whole party. Blitz always uses its own problems.
   The row under it has your **Time** and **Time warning** (see [Timer](#timer)).
3. **Press a start button:**
   - **Green, to play people:** **Find an opponent** searches for one, and **Start Raid** opens a raid lobby.
     While you're searching, the green button is **Cancel search**.
   - **Purple, to play bots right away:** **Battle Mr. Commuting**, or **Raid with Jim Bot & Crackers**.

Next to the problems is a menu for a random team or your own, which both start buttons use. On 1v1 Battle, Skills and Blitz it's
**Format & team**: Random Battle, or **Your own team**, where the start buttons open Showdown's window to pick any format and one of your
teams. That includes Skills and Blitz: Skills in Ubers, or Blitz in VGC.

- **Invite from active**, under the green button, lists everyone online, labeled Free, In a battle, Away and so on. **Invite** challenges
  them to what your card is set to, or invites them to your raid.
- **Showdown's own Battle! button** brings up this card first. Press it again within 2 minutes to search anyway.
- **My stats**, **Study** and **Ranks** are at the top, and **Tutorial**, **Commands**, **Feedback** and the server's version at the bottom.
- **New here?** The card shows these 3 steps with numbers until your first battle. **Tutorial** brings them back.

## Skills

A 1v1 format where the question matters more than the move. Every question is Easy, Medium, Hard or Very hard **for you**: how
likely you are to get it right, from your math rating and the question's own rating. The card shows which one it is, and
what it's worth, before you answer.

| For you (chance you're right) | Right | Wrong: your random move | Wrong: your opponent's Pokémon |
|---|---|---|---|
| Easy (75% or more)     | 1.25x damage | 0.5x damage  | heals 25% of its HP and gets +2 in a random stat |
| Medium (50% to 75%)    | 1.5x damage  | 0.5x damage  | heals 12.5% |
| Hard (25% to 50%)      | 2x damage    | 0.75x damage | nothing |
| Very hard (under 25%)  | 2.5x damage  | 1x damage    | nothing |

- Skip or timeout: the same random move, and nothing for your opponent.
- Switching takes an easy question, as in every 1v1 battle. Miss or skip it and you stay in with a random move at 0.5x damage.
- Questions come from your usual setting (AMC, FAMAT or MATHCOUNTS Target), and your answers count toward your math rating.
- A **multiplier counter** under every hit shows what multiplied it, question included. Your opponent's items and abilities stay hidden.
- The number next to the answers shows what your picked move would hit for if you're right.
- Moves that always do the same damage, like Seismic Toss, aren't multiplied, and status moves work as usual.
- **Start:** the **Skills** tab of the `/amchome` card, or Find a battle: **[Gen 9] AMC Random Skills** (random teams) or
  **[Gen 9] AMC Skills** (your own team, OU rules). Mr. Commuting plays both. For any other format, pick **Your own team** on the card,
  or challenge someone with the rule added: `/challenge name, gen9doublesou@@@Skills Mod`.

All the numbers are at the top of `server/quiz-skills.ts`; change them there and rebuild.

## Blitz

A fast 1v1 format with only MATHCOUNTS Sprint and Countdown problems, about 6,350 of them from 2000 to 2025.

- You have 45 seconds for every problem, whatever your level setting is, and about 30 to pick a move.
- You type the answer. Any finished form of the exact value counts: `3/4` or `0.75`, `1 1/4`, `2sqrt3`, `3pi`. Units are optional.
- An answer that isn't finished (`6/8`, `17*23`) or can't be read is sent back so you can fix it, while the clock keeps running.
- Right and wrong answers do the same as in any 1v1 battle, and switching takes an easier problem.
- **Speed matters:** if you're both right and both use a move, whoever answered faster gets **+1 priority** that turn. Your time starts
  when your problem shows up, so picking a move quickly doesn't help. If you cancel and pick again, both problems' times add up.
- When the turn starts, you see your **priority number**: your move's own priority plus any boost from a faster answer, an
  ability or Grassy Terrain. The higher number goes first, and Speed breaks ties. Only you see yours.
- Nobody else can see that you answered, or how it went, until both moves are locked in.
- Your answers count toward your math rating.
- **Start:** the **Blitz** tab of the `/amchome` card, or Find a battle: **[Gen 9] MATHCOUNTS Blitz** (random teams) or
  **[Gen 9] MATHCOUNTS Blitz (Chosen Teams)** (your own team, OU rules). Mr. Commuting plays both. For any other format, pick
  **Your own team** on the card, or challenge someone with the rule added: `/challenge name, gen9ubers@@@MATHCOUNTS Blitz Mod`.

## Mr. Commuting

Practice alone, any time, against **Mr. Commuting**, a bot run by the server. Pick Easy / Normal / Hard on the
`/amchome` card (or `/quizbot easy|normal|hard`), then:

- **Random Battle**: the purple **Battle Mr. Commuting** button (or `/quizbot`) starts a [Gen 9] Random Battle at once. On the
  Skills and Blitz tabs the same button starts those modes.
- **Your own team**: pick **Your own team** in the menu next to the problems, and the button opens the challenge window, where you pick
  your format and team.
- **Any format**: **More formats** under the button opens Showdown's usual challenge window for him: the normal
  format menu, grouped by section, and your team picker. Pick both and click Challenge; he accepts at once. Random
  formats need no team; for the others he brings a legal team of his own. Typing `/challenge Mr. Commuting` (or
  `/challenge Mr. Commuting, gen9ou`) or clicking his name and **Challenge** does the same.

How he plays:
- He looks like Larry, the tired salaryman from Scarlet and Violet. His full name is Tired O. Commuting.
- He talks during the battle, mostly about his commute, at most 2 lines a turn, plus lines of their own for his signature Pokémon.
- You play exactly as in a normal quiz battle: a problem before every move, from your level or FAMAT setting.
- Before each of his moves he "answers" a problem from **your** setting too, after a few seconds of thinking.
  Right: the battle log says which problem he got, and he uses the move the raid boss AI picks (damage estimates,
  type matchups, KO chances, setup and recovery). Wrong: a random move, and your Pokémon gets the +1 boost.
- How often he is right: about 45% on Easy, 65% on Normal and 85% on Hard for an average problem. Early problems on a
  test are easier for him and late ones harder, AMC 8 is easier than AMC 12, and in FAMAT mode Algebra I and Geometry
  are easier than Calculus. Easy also picks moves more loosely; Hard plays sharply.
- **His signature Pokémon**: every battle he brings one of three at random, in any format from Gen 4 on (the rest
  of his team is built around it from its partner list, then random):
  - **Tera Rabsca**, nicknamed **Daily Grind**: 120 base Sp. Atk and 150 base Speed, Psychic Surge, Twisted Spoon, Tera Psychic, Expanding Force /
    Bug Buzz / Protect / Earth Power. It Terastallizes on its first move; the rest of his team saves Tera for it.
  - **G-Max Orbeetle**, nicknamed **Heavy Burden**: 90 / 45 / 115 / 145 / 125 / 120, and the new ability **Orbital Command** (Gravity on switch-in,
    Psychic and Ground moves 1.3x while Gravity is up). Life Orb, Timid, Psychic / Earth Power / Focus Blast / Bug Buzz.
    It Gigantamaxes on its first attack; its G-Max Gravitas hits at 150 power and lowers every foe's Sp. Def and evasion.
  - **Mega Heracross**, nicknamed **Rush Hour** (Ubers spread): 80 / 185 / 100 / 40 / 95 / 125 and Speed Boost once it Mega Evolves. Jolly,
    252 Atk / 4 Def / 252 Spe, Close Combat / Megahorn / First Impression / Stone Edge (Pin Missile in Gen 6).
  - The signature skips the format's rules, and Tera, Gigantamax and Mega Evolution work for it in any gen. Each has
    15 singles and 15 doubles partners; the ones the format or gen allows come first.
- On about 1 in 3 of his teams he has a Contrary Serperior, **Peter Principal**, holding [Dunce Cap](#dunce-cap): his wrong answers raise its stats
  instead of yours.
- **Bring 6, pick 4 (or 3)**: at team preview (VGC, Doubles, 1v1, BSS...) he always brings his signature and fills
  the rest with his best matchups against your team, leading with the best one.
- In doubles he picks a move and target for both Pokémon (Helping Hand and the like go to his partner). He sends in
  his hardest hitters when Pokémon faint. At the end the battle says how many problems he got right.
- Not for Free-For-All or 2v2 Multi formats, which need more players.

## Dunce Cap

A held item for players: **Dunce Cap**. When its holder's player gets a problem wrong, the opponent doesn't get the
usual +1. The holder loses one stage of a random stat instead: *"Garchomp's Dunce Cap activated! Its Sp. Atk fell!"*
A **Contrary** holder gets the stat raised instead: *"Serperior's Dunce Cap activated! Wait—Contrary turned its
confusion into confidence!"* It does nothing else, and it's legal in every format with items. Showdown's teambuilder has its own item list, which
a server can't add to, so Dunce Cap won't show up when you search the item box. Add it by importing instead: in the
teambuilder, open the team's **Import/Export**, put `@ Dunce Cap` (or `@ Dunce Hat`) after the Pokémon's name, for
example `Garchomp @ Dunce Cap`, and save. The item box then shows Dunce Cap with no picture, and the server accepts it.

## Team Raid

> **Beta** since 1.3.0. Team Raid works end to end, but expect balance changes and the odd rough crop.

Three players team up against one raid boss run by the server. Two formats, both under **Find a battle**:
**[Gen 9] AMC Team Raid** (your own team: Doubles Ubers rules with at most 2 restricted legendaries; bring
up to 6 Pokémon and pick 3 before the raid starts) and **[Gen 9] AMC Random Team Raid**.

- **The boss**: a random level 100 set: a legendary, a Terastallizing Pokémon, a Mega, a "Dynamax" Pokémon (double HP)
  or Eternamax Eternatus. It has 5x HP (plus 10% for each restricted legendary the
  party brings in) and +1 in every stat, picks its moves with a real damage estimate (it goes for
  KOs, uses Protect when it's low, sets up and heals when it makes sense).
  Status conditions and percentage moves (Super Fang, Ruination, Endeavor, Pain Split, Leech Seed, Curse, Salt Cure, ...) don't work on it.
- **Your moves**: attacks always go to the boss, support moves (Helping Hand, Heal Pulse, Coaching, ...) only work on
  teammates, and side moves (Reflect, Tailwind, Life Dew, Heal Bell, ...) cover the whole party and never the boss.
- **Each turn is one FAMAT Team question**: every player answers their own part (A, B or C, rotating each round) by
  typing it. Pick your move first: then your part shows up, with your own 75-second clock. A question with no
  per-part answers is played whole, and all three get the same one.
- **Your own 75-second clock**, from when you pick: the faster a right answer, the harder your move hits the boss: within
  25s 2x, within 50s 1x, after that 0.5x. Skip or run out of time: random move at 0.5x. Wrong: random move that does no
  damage to the boss. A live round bar shows who has answered and who has picked a move. Anyone who hasn't picked a
  move after 2 minutes gets a random one at 0.5x, so one away player can't stall the raid.
- **MATHCOUNTS Team questions** (**MATHCOUNTS Team** in the **Problems** menu of the `/amchome` card's Team Raid tab, or MATHCOUNTS as the division) are played whole, with 120 seconds: within 40s 2x, within
  80s 1x, after that 0.5x. An unfinished answer like `6/8` is sent back to fix. No Team Meteor.
- **Game mode**, the host's pick for the party:
  - **Standard** (default): a faster right answer means more damage, as above.
  - **Speed Priority**: a right answer in time for 2x also gives your move **+1 priority** that turn, so it goes before the boss's usual moves
    however fast the boss is. Everyone who's fast enough gets it, bots included. Moves with the same priority still go by Speed, so
    a boss using a +1 move like Quick Attack can tie you.
- **Team Meteor**: all three get 30 seconds to answer the question's final answer (the parts put together, like
  "DC/AB"), or part D when the key only has the parts. 1 right gives the party 1.25x
  damage that turn, 2 right 1.5x, all 3 right 3x, on top of each player's speed bonus. No part D, no Team Meteor.
- **Answers are free response**: `11`, `-3/4`, `2sqrt3`, `2√3`, `3pi` and equivalent forms like `0.75` all work.
- **Teammate bots**: **Jim Bot** (robot Pokémon that shred the boss's stats) and **Crackers** (food and garden Pokémon) take
  seats for missing players, one or both. Each raid they bring a random one of their own teams (11 for Jim Bot, 14 for
  Crackers), in both formats. They answer their own part of each question, and how often they're right follows the
  average math rating of the people in the raid (a new player counts as 1500) and how hard the question is. They never
  keep you waiting: once every person is done, so are they within 1.5 seconds.
- **Multiplier counter**: under every hit on the boss, the battle log shows everything that multiplied it: answer speed, Team Meteor,
  Helping Hand, stat boosts, items, abilities, weather, STAB, type matchups and critical hits. It keeps the raid's best hit, from 2x up. Just for fun.
  Before you answer, the number next to the answer box shows what your picked move would hit for if you're right.
- **Recap**: when the raid ends you get every question, the answers, and the worked solution under each one you missed.

Starting one:

| How                    | What to do                                                                                     |
|------------------------|------------------------------------------------------------------------------------------------|
| Setup card             | **Start Raid** on the Team Raid tab opens a lobby for 2 more players: they click **Join**, or you use **Invite from active** |
| Find a battle          | Pick a raid format and click **Battle!** The first press brings up your setup card, so press it again to search. It starts once 3 players are searching it. |
| With friends           | `/raid with name, name`: both get a PM with a **Join** button, and the raid starts when they've both clicked |
| With teammate bots     | **Raid with Jim Bot & Crackers** on the `/amchome` card, or `/raid solo`. For one bot, click **Add** on your lobby card or `/raid addbot Jim Bot` |
| Again                  | After a raid, everyone clicks **Raid again** for a new one with the same party                  |
| Lobby                  | `/raid new [division]` in a chat room; others click **Join**, or you `/raid invite name` them   |
| Random or chosen teams | The **Teams** menu on the `/amchome` card or the buttons on your lobby card (or `/raid teams chosen`). Chosen: each player picks one of their own teams in the window that opens, and the raid starts once all 3 have |
| Game mode              | The **Game mode** menu on the `/amchome` card, the buttons on your lobby card or in the battle (or `/raid mode speed`, `/raid mode standard`). A change during a raid starts with the next round |
| Invite from active     | The dropdown on the Team Raid tab or on your raid's card: everyone online, labeled Free, In a battle, Away...; click **Invite** |

**The question set is the host's pick for the whole party** (the lobby host, the challenger, or in Find a battle the
first player matched), so everyone works the same test. Division + competition + year is one exact paper, for example
Algebra I, January Regional, 2015:

- `/raid division Algebra II` (`/raid divisions` lists them)
- `/raid test feb reg` (any Regional, Invitational, State, National, `regional`, `invitational` or `any`;
  `/raid tests` lists them)
- `/raid year 2015` (or `any`; `/raid years` lists them)
- `/raid division mathcounts`, then `/raid test school`, `chapter`, `state` or `national`, for MATHCOUNTS. Any division means any
  FAMAT one, so MATHCOUNTS only comes up when it's picked.

All three are also click-to-pick menus on the `/amchome` card, the lobby card and the card in the raid battle: open
one, click a choice, and it's set. In a raid battle only the host gets the menus and teammates see what's set (if the
host leaves, anyone can change it). A change before anyone has answered swaps the current question; otherwise it
applies from the next round. If a pick has no Team questions, it stays set and rounds fall back to the same
competition, then to the whole division.

## My stats

`/mystats`, or the **📊 My stats** button on the `/amchome` card, opens a tab with how you've been doing and every question
you've answered in a battle or a Team Raid, right or wrong. Only you can see yours.

- **Stats** comes first: your math and battle ratings, how often you're right, how many you still have missed, and a chart of your
  math rating over your last 200 rated questions. Below that is how often you're right and your usual time, for each set (AMC split
  into 8, 10 and 12, and FAMAT into its divisions) and for the last 7 days, the last 30 days and all time. Skips and timeouts
  count as not right. Study mode is counted on its own, since it's repeats and practice.
- **After a battle** the tab opens by itself a few seconds later, with that battle's questions, and the first few you missed
  already showing their solutions. It stays away if you've already started another battle or left this one. Turn it off at
  the bottom of the tab (or `/mystats auto off`); the battle chat always has a button for it too.
- **All questions** lists everything, 25 at a time, newest first. Narrow it to **Missed** or **Right**, and to one set: AMC, FAMAT,
  MATHCOUNTS Target, AIME, MATHCOUNTS Blitz or Team Raid. **Show** opens the picture and the worked solution.
- **Missed** (`/missed` goes straight there) means wrong, skipped or out of time. A question leaves it once you get it right.
- **Study** (`/study`, or **📖 Study** on the card) asks the questions you missed again, one at a time and in random order. Pick one
  set or everything. There's no clock, and it doesn't change your ratings. You see the solution after each answer; get one right and
  it's off your Missed list. **Study these** on the Missed list starts with the set you're looking at.
- **Practice the AIME**, also under **Study** (or `/study aime`), has all 1,065 AIME problems from 1983 to 2026, whether you've seen them or
  not: all of them, #1-5, #6-10 or #11-15. You type a whole number from 0 to 999, and each answer links to its AoPS solution. A
  problem stops coming up once you get it right.
- It goes back to your first saved answer (Update 1.4.15). Guests don't have one, since guest names are reused.

## Ratings

`/rating` (or `/elo`) shows your two ratings, and `/rating name` shows someone else's. Both start at 1500 and run on Glicko-2, so
each one comes with a ± for how sure it is, and a `?` while it's still settling in.

- **Math rating**: goes up for right answers and down for misses, by how hard the question was for you. Skips, timeouts and answers
  too fast to have read the question count as misses, except that skipping or running out of time on a switch question doesn't.
  A right answer that beats the question's expected time adds a small bonus. The end of a battle shows how far yours moved.
- **Battle rating**: from ranked wins and losses only. Being good at Pokémon won't get you harder questions.
- **Your questions are picked near your math rating**, so you should get about 3 in 5 right, and more of the ones for switching.
- **Every question has its own rating** too. If a strong player misses it, it goes up. If a weaker player gets it, it goes down.
  Speed never changes it, and guesses, too-fast answers, repeats and answers from players with fewer than 30 don't count.
- Team Raid and Study mode don't change any rating, and guests don't get one, since guest names are reused.

To pick questions at random instead, set `quizmatching` to `false` (see [Quick start](#quick-start)). The details are in
[AMC-QUIZ.md](AMC-QUIZ.md#ratings).

## Ranks

Your math rating and your battle rating (see [Ratings](#ratings)) each have a rank. Everyone starts at 1500.

| Rank | Rating |
|---|---|
| Incineroar | 2500 and up |
| Arceus | 2300 |
| Mewtwo | 2100 |
| Dragonite | 1900 |
| Gyarados | 1700 |
| Porygon | 1500 |
| Slowpoke | 1300 |
| Psyduck | 1100 |
| Magikarp | 500 |
| Luvdisc | 10 |
| Sunkern | under 10 |
| Unown (?) | not enough played yet |

- **Unown** is everyone's rank until they've played 30 rated questions (math) or 10 ranked battles (battle), since the first few
  move a rating a lot.
- **Leaderboard:** `/leaderboard`, or **🏆 Ranks** on the `/amchome` card, lists everyone by math or battle rating, with
  their rank. Unlike the rest of My stats, everyone can see it.
- The end of a battle says when you rank up or down.
- **Setting a rating (admins only):** `/setrating sunkern` drops both of your ratings to 0. Any rank or number works, and
  `/setrating math, sunkern` or `/setrating battle, 1200` sets just one. It moves with your answers and battles from there, and your
  questions are picked near it. `/setrating off` brings your real rating back, with everything you played in between counted.
  Question ratings, your opponents' ratings, Skills and the raid bots go by the real one the whole time.

To swap a Pokémon or move a cutoff, change `RANKS` (or `PLACEMENT`, for how long you're Unown) at the top of `server/quiz-ranks.ts` and rebuild.

## Timer

Each problem gets a time limit that rises steadily from problem 1 to problem 25 of its exam, rounded to 5 seconds.

| Exam   | Problem #1 | Problem #25 |
|--------|-----------:|------------:|
| AMC 8  | 30s        | 75s         |
| AMC 10 | 45s        | 120s        |
| AMC 12 | 60s        | 150s        |
| FAMAT  | 45s        | 150s (#30)  |
| MATHCOUNTS Target | 90s | 150s (#8)  |
| AIME   | 180s       | 240s (#5)   |
| MATHCOUNTS Blitz | 45s | 45s       |

FAMAT tests have 30 problems, so their range is spread over 30 instead of 25, and Target rounds have 8. Battles only use the first 5 of the AIME's 15. In `mix` mode each problem uses its own exam's range. The AMC 12 maximum matches Showdown's 150-second cap on a ladder
turn. Hosts can change this in `config/config.js`:

- `quizseconds`: leave it out for the scaled timer, or set a number for one flat limit on every problem.
- `quiztimescale`: a multiplier for the scaled timer (for example, `1.5` gives 50% more time).

### Your own time
The **Time** menu on the `/amchome` card changes how long you get for each problem: a multiplier of the normal time from 0.5x to 3x, or one
limit for every problem, from 10 seconds to 5 minutes. `/quiztime 1.25x`, `/quiztime 75` and `/quiztime normal` do the same with any number.

- It counts from your next battle, and only changes your own clock. Your opponent doesn't have to agree, but the battle log says what you
  picked. Mr. Commuting takes as long as he always does.
- **Ranked battles** and tournaments always have the normal time.
- **Blitz** is always 45 seconds, since it's a race. Team Meteor is always 30.
- In a **Team Raid**, the host's time is for the whole party. The limits for 2x and 1x damage stretch or shrink with it.
- Problems you had extra time for don't change your math rating, like in Study mode. They're still in **My stats**.

### Time warning
The clock flashes red and says that time is almost up when 10 seconds are left, in every mode and on the **Fullscreen** tab. The
**Time warning** menu on the `/amchome` card sets it to 5, 10, 20, 30 or 60 seconds, or off. `/quizwarning 20` and `/quizwarning off` do too, even
during a battle. On a very short problem it waits until half of the time is gone.

Both settings go back to normal when the server restarts, like your problem setting.

## Feedback

Players can tell you when something is wrong without leaving the game:

- **🚩 Report** on any problem (the problem card, the one-line result, the review, the Fullscreen tab, Team Raid
  parts and Team Meteor too) opens a small box with one-click reasons: *Answer choices missing*, *Answer key looks
  wrong*, *Cut off or hard to read*, *Wrong picture / not a full problem*, or a line to type what's wrong. The battle
  carries on while they do it.
- **Feedback** at the bottom of the `/amchome` card, or `/feedback`, opens a short form for a bug, an idea or anything else
  (`/feedback idea, let us pick the year` works typed too).

Admins (`~`) get each new item as a private message from the server (and in the staff room, if there is one), and
see everything on **`/feedbacklist`**: reported problems grouped by problem with how many reports, the reasons, notes,
the answer key and a **Show problem** button for the picture and solution, then general feedback newest first. **Mark
done** hides an item (`/feedbacklist done` or `all` shows it again, with **Reopen**). Players need a name, locked
users can't send, and each player can send 8 items per 10 minutes.

Everything is also saved on the server, one JSON line per item, in `logs/feedback.jsonl`, so it survives restarts.
On the Pi: `tail -n 20 ~/amc-showdown/logs/feedback.jsonl`.

## Quick start
    git clone <this repo> && cd <repo>
    npm install
    cp config/config-example.js config/config.js      # PowerShell: Copy-Item config\config-example.js config\config.js
    # add the problem data (next section), then:
    node pokemon-showdown start --no-security          # --no-security is for local play only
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

## About the problem data
The AMC problems are © the Mathematical Association of America, so **the images are not in this repo**. They are
generated from the Toomates Colección compendium PDFs (`ALLAMC8.pdf`, `ALLAMC10.pdf`, `ALLAMC12.pdf`) by the scripts in
[`tools/amc-importer/`](tools/amc-importer). Setup steps are in [AMC-QUIZ.md](AMC-QUIZ.md).

FAMAT problems work the same way: they are not in the repo either, and are built into `data/famat/` from the merged
FAMAT PDFs by [`tools/famat-importer/`](tools/famat-importer) (see [AMC-QUIZ.md](AMC-QUIZ.md#famat-mode)).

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

### What the numbers mean
If an update is x.y.z:
- **x**: I learned a ton, it took forever, and everything broke.
- **y**: I learned a good amount, it took some time, and a few things broke.
- **z**: I knew how to do it, it took about 20 minutes, and nothing broke.

### Update list
Newest first.

### 2.13.1: Fast answers go first in Team Raid
- Team Raid has a **Game mode** menu for the host, on the `/amchome` card, the lobby card and the card in the battle. **Standard** is how raids
  worked until now, and stays the default.
- **Speed Priority**: a right answer in time for 2x damage (25 seconds, or 40 on MATHCOUNTS) also gives your move **+1 priority** that turn, so
  you can go before a faster boss. All three of you can get it in the same turn, bots included. The damage is the same as in Standard.
- If the host sets their own time for the raid, the limit scales with it, like the damage limits do.
- The question card reminds you of the time limit, and the battle log says who got the priority. `/raid mode speed` works too.
- Game Modes is off the [Future Updates](#future-updates) list.

### 2.13.0: Time warning, and your own time
- **Time warning**: the clock under a problem flashes red when 10 seconds are left. The new **Time warning** menu on the `/amchome` card
  changes that to 5 to 60 seconds, or turns it off, and so does `/quizwarning`.
- **Your own time**: the new **Time** menu, or `/quiztime`, sets a multiplier or a limit for your problems from your next battle. Your
  opponent sees it. In a Team Raid the host's is for the whole party. Ranked battles, tournaments and Blitz keep the normal time.
- Problems you had extra time for don't change your math rating.
- The **Fullscreen** tab's clock is live, and it has one on typed problems too.

### 2.12.54: Your multiplier in Skills, and tidier A to E cards
- In **Skills**, the question card shows what your picked move hits for if you're right, next to the answers, like in Team Raid. It counts how
  hard the question is, but not crits, or items and abilities your opponent hasn't shown yet. Singles only.
- On **A** to **E** problems in every mode, **Skip** is next to **Report** instead of on a row of its own, the buttons fill the row, and the
  rules under them are gone. They're in the `?` next to each mode on the `/amchome` card.

### 2.12.53: Skills questions in their difficulty's color
- In a **Skills** battle, each question for a move has the color of its difficulty, the same as in the table: green for Easy, blue for
  Medium, pink for Hard and purple for Very hard. So do its result line and the **Fullscreen** tab.

### 2.12.52: Colors in the Skills table
- In the table at the start of a **Skills** battle, each difficulty has its own color, with a shade for each column.
- The table is narrower, so it fits a narrow chat without a scrollbar.

### 2.12.51: Simpler answer card
- On typed problems (**Team Raid**, **Team Meteor**, AIME, MATHCOUNTS and Blitz), **Submit** is as wide as the answer box, and **Skip** is in
  the row below with **Fullscreen** and **Report**.
- In Team Raid, your multiplier is as tall as the answer box and Submit together, and stays next to them in a narrow chat.
- Those cards don't repeat the rules under the buttons anymore. They're in the `?` next to each mode on the `/amchome` card, which has the
  raid's answer-speed limits now too.

### 2.12.50: Clearer raid log and a steadier Fullscreen tab
- In **Team Raid**, a move that covers the whole party (Stealth Rock, Spikes, Reflect, Tailwind, ...) is announced once, for "the whole
  raid party", instead of once per player. If it's only on some of you, it says whose team.
- The **Fullscreen** tab no longer clears your answer every 3 seconds while you type it, in raid rounds and **Team Meteor**. Its clock now
  ticks every second.
- Refreshing the page during **Team Meteor** brings its card back.
- A Team Meteor answer that comes after the 30 seconds says so, instead of "Answer the current one!". You can always answer
  Team Meteor, even with all your Pokémon fainted.
- Pressing **Submit** with an empty box asks for an answer instead of counting as a wrong one.
- The raid log says a player **skipped** when they pressed Skip. Before, it said they didn't answer in time.

### 2.12.49: Your multiplier next to the answer box
- In **Team Raid**, the question card shows your picked move's multiplier next to the answer box: what it hits for if you're right. It drops
  by itself at the answer-speed limits, and never clears what you're typing. The line under the buttons says what's in it.
- Crits, Team Meteor and what your teammates do that turn aren't in it, and neither are items and abilities the boss hasn't shown yet.
- Status moves and moves with fixed damage have no number.

### 2.12.48: Raid bests worth bragging about
- **Team Raid** only says **New raid best!** for hits of **2x** or more. Before, a 0.75x hit got it for beating an even weaker one.
  The best hit named at the end needs 2x too.
- The small text in the multiplier counter and the Blitz priority number is darker, so it's easier to read.

### 2.12.47: Answer box and buttons line up
- On typed problems (Team Raid, Team Meteor, AIME, MATHCOUNTS and Blitz), there's a gap between the answer box and **Submit** when they don't fit
  on one row, and **Skip** ends exactly where the answer box does.

### 2.12.46: Cleaner problem pictures
- Fixed 165 **Team Raid** pictures that were cut off, showed a cover sheet or held pieces of another question, and
  added 19 questions that were missed before.
- Took out 58 Team Raid questions nobody could answer, mostly because their equations are missing in the original
  test file. There are 2,172 now.
- **2005 AMC 10A #25** is one short picture instead of two giant pages.
- The new pictures come in `problem-pictures-2.12.46.zip`, which goes into `data/`.

### 2.12.45: Readable report notices
- The message admins get for each problem report or feedback is a plain white box now, like the player's "Thanks!"
  box, with who reported what on one line, their note on the next and **Open the feedback list** below. The old blue
  box was hard to read in PM windows, and its button covered part of the text.

### 2.12.44: Faster answers go first in Blitz
- In **Blitz**, if you both answer right and both use a move, whoever answered faster gets **+1 priority** that turn. The battle log shows both
  times once the turn starts, and your priority number counts it.
- Your time starts when your problem shows up. Switching doesn't race, and one right answer against a miss gets no bonus.
- Mr. Commuting races too: about 25 to 43 seconds on Easy, 16 to 34 on Normal and 9 to 25 on Hard.

### 2.12.43: Nicknames for Mr. Commuting's aces
- His signature Pokémon have new nicknames: Rabsca is **Daily Grind**, Orbeetle is **Heavy Burden** (it was EventHorizon) and
  Heracross is **Rush Hour**. His Serperior is **Peter Principal**. His lines about them use the new names.

### 2.12.42: Priority number in Blitz
- In **Blitz**, you see your move's priority number when the turn starts, like **+1**, and what it's made of: the move, an ability like
  Prankster, or Grassy Terrain. It also says who goes first on a tie, with Trick Room and Quick Claw counted. Your opponent can't see it.

### 2.12.41: Multiplier counter
- In **Team Raid** and **Skills**, the battle log shows a multiplier under every hit, like **13.5x**, and what it's made of: the question,
  Team Meteor, Helping Hand, stat boosts, items, abilities, weather, STAB, type matchups and critical hits. It doesn't change any damage.
- Team Raid keeps the raid's best hit and names it at the end.
- In Skills, you don't see your opponent's items and abilities in it, and they don't see yours.

### 2.12.40: Blitz keeps answers secret
- In **Blitz**, a wrong or skipped answer and the boost it gives show up when the turn starts, not while your opponent is still picking.
  Before, they could see it and change their move. You still see your own result right away.
- Mr. Commuting's answers wait too, and only you see your own countdown.

### 2.12.39: Bigger Team Meteor
- **Team Meteor** lasts 30 seconds instead of 15.
- Its card has a purple outline and a big purple **TEAM METEOR!** banner, on the Fullscreen tab too. The damage for 1, 2 or 3 right
  is on its own line.

### 2.12.38: Team Raid card matches the AIME card
- Raid questions and **Team Meteor** have the same big answer box and **Submit**, small **Skip** and thin line as AIME and MATHCOUNTS
  problems, on the card and on the Fullscreen tab.
- What you type in the answer box is centered, on all of them.

### 2.12.37: One bar for All, Missed and Right
- On **All questions** in **My stats**, **All**, **Missed** and **Right** are joined into one bar, so they don't look like the sets below.

### 2.12.36: Teal and coral Study page
- On the **Study** page, **Study missed** is teal and **Practice the AIME** is coral, instead of red and yellow.

### 2.12.35: Red and yellow Study page
- On the **Study** page of **My stats**, **Study missed** is red and **Practice the AIME** is yellow.

### 2.12.34: Smaller Skip
- **Skip** is much smaller than **A** to **E** and **Submit** on the problem card and the Fullscreen tab, and just as far from them.

### 2.12.33: Clearer Study page
- **Study** in **My stats** has two boxes: **Study missed**, with one big button for all of them and the sets below it, and **Practice the
  AIME**, with its four buttons on one row.
- **Open this tab after every battle** is a checkbox.

### 2.12.32: Matching boxes in My stats
- The four boxes at the top of **My stats** are built the same way: a number, a detail, and a Pokémon with a name. **Right** shows the
  set you're best at (of those with 5 or more answers), and **Still missed** shows the set you have the most missed in.
- The button to study the ones you missed is under the boxes.
- **Last battle** shows your latest battle even after the server restarts. It used to be empty until you finished another one.

### 2.12.31: Tidier card header
- **My stats**, **Study** and **Ranks** on the `/amchome` card stay on one row. The title is shorter to make room.
- There's a bit more space between **Difficulty** and **Battle Mr. Commuting**.
- On **Team Raid**, **Problems** and **Teams** are the same width, so their `?` buttons line up when a narrow chat puts one under the other.

### 2.12.30: Thinner lines on the card
- The lines above and below the problems on the `/amchome` card are half as thick. They're still thicker than the ones inside each part.

### 2.12.29: Skip is harder to hit by accident
- **A** to **E** stay on one row, even in a narrow chat. **Skip** is at the far right, or on its own row below with a gap.
- **Skip** is further from **Submit** on typed problems, and from the answers on the Fullscreen tab.
- The **⚙️** is now small, in the top right corner of the card, and its menus open under the title. The line is thinner.
- The **Pick your problems** card at the start of a battle shows **Division** and **Test** only when **Problems from** is FAMAT, and its "Now: ..."
  line is gone.

### 2.12.28: Fullscreen and Report match
- **Fullscreen** and **Report** are the same height on every problem card, Team Raid and Blitz included. So are **Back to battle** and
  **Report** on the Fullscreen tabs.

### 2.12.27: Bigger answer buttons
- **A** to **E** and **Skip** are much bigger on the problem card, and so are the answer box, **Submit** and **Skip** on typed problems.
- A line separates them from **Fullscreen** and **Report** below.
- **Next problems from**, **Division** and **Test** are behind a **⚙️** button on the right. Opening it doesn't move the answer buttons.

### 2.12.26: Clearer part callout in raids
- **"Only part A counts for you"** on a raid question is now a green callout right above the answer box, with your letter in
  a badge, so you see it after the question and before you type.

### 2.12.25: Steadier raid test
- Nothing changes in the game. The automated MATHCOUNTS Team Raid test failed about half the time, because it used random teams and the
  boss often knocked someone out on turn 1. It uses fixed teams now.

### 2.12.24: Show problem works in the feedback list
- **Show problem**, the Open / Done / All tabs, Refresh and **Back to the list** on `/feedbacklist` did nothing in the
  classic Showdown client: its page tabs ignore buttons that open another tab. They're links now, which both clients
  open. The same fix covers **Back to battle** on the Fullscreen tabs and the "this battle" answers page.

### 2.12.23: Space above the slider
- The lists on the card and in battles open a little lower, so their scrollbar doesn't touch the button above it.

### 2.12.22: Skills and Blitz in any format
- **Skills** and **Blitz** have the same **Format & team** menu as 1v1 Battle. Random Battle is still the default. With **Your own team**, you
  pick any format in Showdown's window, so you can play Skills in Ubers or Blitz in Doubles OU, against people, friends or Mr. Commuting.
- Searches in the new combinations aren't ranked. Your answers still count toward your math rating.
- **More formats** for Mr. Commuting is on the Skills and Blitz tabs too.

### 2.12.21: Simpler lists on the card
- The **Problems** list has one choice per line, with a scrollbar, instead of rows of buttons.
- **Format & team** has 2 choices: **Random Battle** and **Your own team**. With your own team, **Find an opponent** and **Battle Mr. Commuting**
  both open Showdown's window with its Format and Team menus, so every format you can search for works, not just 9.

### 2.12.20: Problems menu on Team Raid
- On the **Team Raid** tab, **FAMAT Team** and **MATHCOUNTS Team** are now in one blue **Problems** menu, like on the other tabs, with **Teams**
  next to it. Both stay in the same place while your raid is open.

### 2.12.19: One Format & team menu
- **Format & team** is on the setup card once, at the top next to **Problems**, instead of under both start buttons. It still sets both.
  **Teams** on Skills, Blitz and Team Raid moved the same way.

### 2.12.18: Setup guide catch-up
- [AMC-QUIZ.md](AMC-QUIZ.md), the guide to running and changing the server, has the settings, commands and files it was missing.

### 2.12.17: README catch-up
- New [Your setup card](#your-setup-card) section: every mode, menu and start button on the card in one place.
- [Play it](#play-it) and [Team Raid](#team-raid) say how to start from the card, and that the first press of **Battle!** brings the card up.
- Filled in what was missing: 2 settings in [Quick start](#quick-start), and 6 files in [What the mod changes](#what-the-mod-changes).

### 2.12.16: Cancel a search from the card
- While you're searching for an opponent, the green button on the `/amchome` card turns into **Cancel search** and says what you're
  searching in. It turns back when you cancel or a battle starts.
- It works on 1v1 Battle, Skills and Blitz, and for a search started with Showdown's own **Battle!** button too.

### 2.12.15: Sharp text on blue buttons
- Fixed: the white text on blue buttons looked smeared, because Showdown puts a light shadow under button text. This covers the `/amchome`
  card, Team Raid's cards, and the My stats and Study pages.

### 2.12.14: One Problems button
- On 1v1 Battle and Skills, the Problems label and its menu are now one blue dropdown button, like `Problems (1133): AMC 10`.
- Open menus on the card show the current pick in the menu's color.

### 2.12.13: Clearer lines on the card
- Thick lines on the `/amchome` card now separate its three parts: the modes, the problems and the start buttons. Thin lines separate what's
  inside them: the title from the modes, the problem sets from their menus, and playing people from playing bots.

### 2.12.12: Problems is a dropdown
- On 1v1 Battle and Skills, the row of problem sets (AMC 8, AMC 10, FAMAT and the rest) is now one dropdown menu. Team Raid's row is
  unchanged. FAMAT's Division and Test menus still show up under it.
- The `?` next to the **Format & team** and **Teams** menus is centered with them.

### 2.12.11: The format and team menu is in one spot
- The format and team choice is now right under the big button in both boxes, instead of a row at the top for one and a button at the
  bottom for the other. On 1v1 Battle it's one menu, **Format & team**: Random Battle, or OU, Ubers, VGC and more with your own team.
  Picking in one box changes both.
- Mr. Commuting's **Pick format & team** button is now **More formats**, next to that menu.
- The small buttons in each box have its color, so they stand out, and a line separates playing people from playing bots.

### 2.12.10: Invite from active on every tab
- **Invite from active** is now under the green button on every tab of the `/amchome` card, not only on a raid's card. It lists everyone
  online, labeled Free, In a battle, Away and so on.
- On 1v1 Battle, Skills and Blitz, **Invite** challenges them to what your card is set to. With chosen teams, it opens the challenge
  window so you can pick your team. On Team Raid, it opens your raid and invites them to it.

### 2.12.9: Moves work with Showdown's new client
- Showdown's client can now add a code after the turn number when you pick a move. The server refused those moves with "Sorry, too
  late to make a different move". It now ignores the code. A pick for an earlier turn is still refused.

### 2.12.8: A welcome for new players
- When you pick a name the server hasn't seen, your `/amchome` card gets an orange border and 3 numbered steps: pick a mode, pick your
  problems, press a start button. The same numbers are next to those parts of the card. It goes back to normal at your first battle.
- The first problem of that battle comes with one tip: get it right and your move goes through, and what Skip, Fullscreen, Report and
  the other buttons do.
- **Skip** ends all of it. **Tutorial** at the bottom of the card, or `/tutorial`, brings it back. In a battle, `/tutorial` shows the tip.
- Names that have already answered a problem here don't get it.

### 2.12.7: Clear start buttons
- Every tab of the `/amchome` card has two big start buttons in separate boxes: a green one to play other people, and a purple one
  with a robot to play Mr. Commuting, or to raid with Jim Bot and Crackers.
- Mr. Commuting's difficulty is now a dropdown, so it no longer looks like the way to start a battle.
- Showdown's own red **Battle!** button now brings up your setup card first, so you pick your mode, problems and teams before a
  battle. Pressing it again within 2 minutes searches as before.
- Fixed: the lobby's "battle started between" line left out the name of Mr. Commuting, or of the raid boss when you raid alone with the bots.

### 2.12.6: Serperior is a regular teammate
- Serperior, with its Dunce Cap, is now on about 1 in 3 of Mr. Commuting's teams, next to any of his signature Pokémon, where the
  format allows it. Before, it almost never showed up.

### 2.12.5: Mr. Commuting's Serperior wears the Dunce Cap
- When Mr. Commuting has a **Contrary** Serperior, it holds **Dunce Cap**, so his wrong answers raise its stats while it's in. It
  shows up as often as before, and keeps its usual item in formats that don't allow the cap.

### 2.12.4: Lobby chat survives restarts
- The lobby's recent chat (up to about 100 messages) is still there after the server restarts. Before, it was only kept in memory.
- Boxes with buttons, such as raid invites, are not brought back, because their buttons wouldn't work anymore.

### 2.12.3: Mr. Commuting's full name
- His full name is Tired O. Commuting (the O stands for "Of"). It comes up in two of his lines, one at the start of a battle and one
  when it's quiet.

### 2.12.2: Mr. Commuting looks like Larry
- Mr. Commuting now has the sprite of Larry, the tired salaryman from Scarlet and Violet, in battle and on his user card.

### 2.12.1: Mr. Commuting introduces his signature Pokémon
- Tera Rabsca, EventHorizon and Mega Heracross each have their own lines, for when they first come out and when they Terastallize,
  Gigantamax or Mega Evolve. He always says these, even when it leads the battle or the turn already has 2 lines.

### 2.12.0: Mr. Commuting talks
- Mr. Commuting now comments on the battle. He's a tired man in a midlife crisis who's just trying to commute: "I had dreams once.
  Now I have a 7:42 train."
- He talks about right and wrong answers (his and yours), switching, fainting, big hits, missed moves, his signature Pokémon, rain,
  long battles, and winning or losing. When it's quiet for a few turns, he talks about his life.
- He says at most 2 lines a turn. The lines are in `server/quiz-bot-chat.ts`, so new ones are easy to add.

### 2.11.1: README catch-up
- New [Ratings](#ratings) and [Blitz](#blitz) sections, and the update list has 2.0.0 and 2.0.1, which were missing.
- Everything planned for 2.0.0 is in the game, so those plans are gone from [Future Updates](#future-updates).

### 2.11.0: Your own team in every mode
- **1v1 Battle**, **Skills** and **Blitz** on the `/amchome` card have the same **Teams** toggle as Team Raid: Random teams (default)
  or Chosen teams. With chosen teams, **Find an opponent** opens a window to pick one of your saved teams, then searches.
- With chosen teams, 1v1 Battle also has a **Format** menu: OU, Ubers, Doubles OU, VGC and more. Skills and Blitz use OU rules.
- New format **[Gen 9] MATHCOUNTS Blitz (Chosen Teams)**, also in Find a battle and in challenges.
- **Pick format & team** opens on OU instead of a random format, where the team menu is locked.
- Fixed: after a battle with your own team, **Find an opponent** in a random-teams format could be rejected.

### 2.10.3: Tank your rating
- Admins can really set a rating: `/setrating sunkern`, or any rank or number. `/setrating off` brings the real one back.
- It doesn't throw off question difficulty, other players' ratings, Skills or the raid bots, which all go by the real rating.

### 2.10.2: Random Helping Hand works in raids
- When a wrong answer, a skip or a timeout picked **Helping Hand**, **Coaching** or **Aromatic Mist** as the random move in a
  Team Raid, it always failed. Now it goes to a random teammate.

### 2.10.1: Same layout on every tab
- **Start** has a button on every tab of the `/amchome` card. On **1v1 Battle**, **Find an opponent** searches for a Random Battle.
  The formats for playing a friend moved into the `?` after the mode buttons.
- **Problems** looks the same on every tab, with the count in the label, like `Problems (1133):`. Team Raid has it at the top too.
- MATHCOUNTS Target is just **MATHCOUNTS** on the card, and AIME #1-5 is **AIME**, so the problem buttons stay on one line.
- **Solo vs. Mr. Commuting** has the difficulty on one row and the buttons that start a battle on the next.
- The room intro no longer shows above the card in rooms that open it when you join.

### 2.10.0: Ranks and a leaderboard
- **Ranks:** your math rating and your battle rating each have a rank: Sunkern, Luvdisc, Magikarp, Psyduck, Slowpoke, Porygon,
  Gyarados, Dragonite, Mewtwo, Arceus, and Incineroar at 2500. You're Unown until you've played 30 rated questions, or 10 ranked battles.
- **Leaderboard:** `/leaderboard`, or the **🏆 Ranks** button on the setup card, has everyone in order, by math or battle rating.
- The end of a battle says when you rank up or down. Ranks are also in **My stats** and `/rating`.

### 2.9.1: My stats looks like Showdown
- The **My stats** tab uses Showdown's own look: your trainer and name color at the top, ladder tables, HP bars for how often
  you're right, tags like the status ones, and a Pokémon for each question set. It follows light and dark mode.

### 2.9.0: AIME
- **Study** now has every AIME problem from 1983 to 2026, 1,065 of them, with no clock. Practice all of them, or only #1-5, #6-10 or
  #11-15. Each one links to its AoPS solution.
- **AIME** is also a question set for battles, off unless you pick it: `/quizlevel aime`, or **AIME #1-5** on any difficulty menu. It
  only uses #1 to #5, with 3 minutes for #1 up to 4 minutes for #5.
- You type the answer, a whole number from 0 to 999.
- New download: `aime-data.zip`, which goes in `data/aime/` (see [Installing the data zips](#installing-the-data-zips)).

### 2.8.0: Player stats
- **Stats** is a new first page in the **My stats** tab: your ratings, a chart of your math rating, how often you're right and your
  usual time for each set, and how the last 7 and 30 days compare. It already includes every answer saved so far.
- After a battle the tab still opens on that battle's questions. See [My stats](#my-stats).

### 2.7.0: Study mode
- **Study** practices only the questions you missed: AMC, FAMAT, MATHCOUNTS Target, MATHCOUNTS Blitz, Team Raid, or everything. Start it
  with the **📖 Study** button on the `/amchome` card, `/study`, or **Study these** on your Missed list.
- One question at a time, no clock, and your ratings don't change. After each answer you see the solution, and a right one takes
  the question off your Missed list.

### 2.6.0: Every question you got right or wrong
- New **My stats** tab: every question you've answered, with your answer, the right one, the picture and the worked solution. Open
  it with the **📊 My stats** button on the `/amchome` card or `/mystats`. `/missed` shows only the ones you got wrong.
- After a battle it opens by itself with that battle's questions. You can turn that off in the tab.
- It already has your answers from before this update, back to 1.4.15.

### 2.5.0: Jim Bot and Crackers talk during raids
- The teammate bots now comment on the battle, Jim Bot like a robot ("Beep Boop Bop. Damage doubled!") and Crackers like a
  baker ("Rising like dough. Damage doubled!").
- They talk about boosts, wearing down the boss, helping, healing, Terastallizing, big hits, fainting, wrong answers, a perfect
  Team Meteor, the boss getting low, and the end of the raid.
- Each bot says at most 2 lines a turn. The lines are in `server/raid-bot-chat.ts`, so new ones are easy to add.

### 2.4.6: No Spikes or Pain Split on the teammate bots
- Spikes and Pain Split don't help against the raid boss, so they're gone from the bots' teams: Chesnaught has Drain Punch,
  Toedscruel has Giga Drain, and Gourgeist has Synthesis.

### 2.4.5: Bigger part label in raids
- **"Only part A counts for you."** on a raid question is now big and next to the answer box, instead of in the small print.

### 2.4.4: No status moves on the teammate bots
- **Jim Bot** and **Crackers** no longer carry moves like Spore, Toxic, Will-O-Wisp, Leech Seed, Taunt and Encore, which do
  nothing to the raid boss. Attacks, Helping Hand and Swords Dance took their places.

### 2.4.3: No Destiny Bond in raids
- **Destiny Bond** fails in a raid. It used to knock out the boss from any HP when the boss knocked out the Pokémon that used it.

### 2.4.2: More percentage moves off the raid boss
- **Curse** from a Ghost type, **Salt Cure**'s salt and the damage each turn from trapping moves (Magma Storm, Whirlpool,
  Infestation, ...) no longer work on the raid boss. The hit from Salt Cure or a trapping move still does its normal damage.
- **Perish Song** fails in a raid. It used to knock the boss out by itself after a few turns.
- Sandstorm and Hail still hurt the boss.

### 2.4.1: No Leech Seed on the raid boss
- **Leech Seed** no longer works on the raid boss. It drained 1/8 of the boss's HP every turn, like the other percentage moves
  that were already blocked. The boss can still use it on the party.

### 2.4.0: Teammate bots Jim Bot and Crackers
- **Team Raid without 3 people**: teammate bots can take the empty seats. **Jim Bot** brings robot Pokémon that shred the
  boss's stats, and **Crackers** brings food and garden Pokémon. You pick which ones join.
- **Raid with Jim Bot & Crackers** on the Team Raid tab of the `/amchome` card (or `/raid solo`) starts right away. With one
  friend, the host adds a single bot with the buttons on the lobby card, or `/raid addbot` and `/raid removebot`.
- Each raid, a bot brings a random one of its own teams (11 for Jim Bot, 14 for Crackers), in both raid formats.
- How often they're right follows the average math rating of the people in the raid, and how hard the question is. A new
  player counts as 1500. When everyone is average, the bots get about 60% of the parts right.
- They pick moves that help the party: lowering the boss's defenses, Decorate and Helping Hand on the strongest teammate,
  healing, and switching in their sweeper.

### 2.3.4: Version link closes its box
- Clicking the version at the bottom of the `/amchome` card opens the details as before, and clicking it again now closes them.
  `/amcversion hide` does the same.

### 2.3.3: MATHCOUNTS Team button
- The **Team Raid** tab of the `/amchome` card has **FAMAT Team** and **MATHCOUNTS Team** buttons. MATHCOUNTS Team used to be
  the last choice in the Division menu, where it was easy to miss.
- With MATHCOUNTS Team picked, the menus are Level (School, Chapter, State, National) and Year.

### 2.3.2: Cleaner setup card
- Thin lines now separate the steps on the `/amchome` card: the mode, the problems, starting a battle, and Mr. Commuting.
- The blue **Current** bar is gone, since the highlighted buttons already show your picks. The problem count is next to
  **Problems**, and the `?` with the rules is after the mode buttons.
- **Commands**, **Feedback** and the version are small text links at the bottom of the card.

### 2.3.1: Tidier setup card
- **Commands** and **💬 Feedback** moved to the top right corner of the `/amchome` card, on the title line. They no longer
  overlap the blue **Current** bar on narrower screens.
- The `?` is back at the far right end of the **Current** bar.

### 2.3.0: Skills
- New formats **[Gen 9] AMC Random Skills** and **[Gen 9] AMC Skills**, and a **Skills** tab on the `/amchome` card: the harder a
  question is for your math rating, the more damage a right answer does (1.25x to 2.5x) and the less a miss costs.
- Missing an easier one gives you a weaker random move and heals your opponent. See [Skills](#skills) for the numbers.
- Every other format plays as before.

### 2.2.0: MATHCOUNTS Target and Team
- **Target** is a question set for normal battles, next to AMC and FAMAT: `/quizlevel target`, or **MATHCOUNTS Target** on any
  problem menu. 688 problems from 2000 to 2025, with typed answers and 90 to 150 seconds. They count toward ratings.
- **Team Raid** can use MATHCOUNTS Team questions: 830 of them. Pick **MATHCOUNTS** as the division, then a level (School, Chapter,
  State, National) and a year. All three players answer the same question, with 120 seconds each.
- The Fullscreen tab no longer clears what you're typing in these when another player's question changes.
- No new download: they were already in the MATHCOUNTS zip from 2.1.1.

### 2.1.1: Every MATHCOUNTS year in Blitz
- Ready for the 2000 to 2025 problems: about 6,350 for Blitz.
- Answers can also be expressions (`4k`, `x+2`), times, dates and words, not only numbers.
- The review shows the worked solution under each problem you missed, where MATHCOUNTS published one.

### 2.1.0: MATHCOUNTS Blitz
- New format **[Gen 9] MATHCOUNTS Blitz**: 1v1 with random teams, using only MATHCOUNTS Sprint and Countdown problems, with 45
  seconds for each. Start it from Find a battle or the new **Blitz** tab on the `/amchome` card, against a player or Mr. Commuting.
- You type the answer. Any finished form of the exact value counts (`3/4` or `0.75`). Unfinished ones like `6/8` or `17*23` are
  sent back to fix.
- Blitz answers count toward your math rating, and its questions get ratings too.

### 2.0.1: Build fix
- The server builds again with `difficulty.json` in `data/famat`. The problem data is no longer copied into `dist/`.

### 2.0.0: Math and battle ratings
- Everyone gets a **math rating**, from right and wrong answers, and a separate **battle rating**, from ranked wins and losses. Both
  use Glicko-2 and start at 1500. `/elo` shows them.
- Every AMC and FAMAT Individual question has a rating too, and your questions are picked near your math rating.
- The end of a battle shows how far your math rating moved. See [Ratings](#ratings).

### 1.4.27: An easy problem before switching
- Outside Team Raid, switching takes an easy problem first, from the easiest fifth of your level or FAMAT setting. Right:
  you switch. Wrong, skip or timeout: you stay in and use a random move, with no boost for your opponent.
- Replacing a fainted Pokémon and switches from moves like U-turn stay free.
- Picking a switch while a move's problem is open no longer gets you out of it.

### 1.4.26: Easier to read README
- A table of contents near the top, and updates older than 1.4.0 are folded away under **Older updates**.

### 1.4.25: README catch-up
- The update list covers everything since 1.4.12, and the 2.0.0 plans explain Skills and ratings.
- New: [what the numbers mean](#what-the-numbers-mean) in x.y.z.

### 1.4.24: Start Raid row stays on the card
- With a raid open, the Start row on the Team Raid card shows how many players are in, with **Show raid card** and
  **Close raid**. It used to disappear.
- The card redraws itself when your raid opens, fills, starts or closes.
- New `/raid card` puts your raid's card back at the bottom of the chat.
- The `?` with the rules is now at the right end of the blue Current bar.

### 1.4.23: Random or chosen raid teams
- A **Teams** toggle on the Team Raid card and the host's lobby card: Random teams (default) or Chosen teams, where each
  player picks one of their own when they join. The raid starts once all 3 have picked, and Raid again keeps the teams.
- **[Gen 9] AMC Team Raid** is now double restricted: bring up to 6 Pokémon with at most 2 restricted legendaries, then
  pick the 3 to bring in.
- The boss gets 10% more HP for each restricted legendary the party brings in, random teams included.

### 1.4.22: Invite list only after you start a raid
- The Invite from active list now shows on the raid's own card after Start Raid, and in a raid battle waiting for its
  third player, instead of on the setup card.

### 1.4.21: Invite from active players
- **Invite from active** in Team Raid: everyone online with an **Invite** button, labeled Free, In a battle, In a raid,
  In a raid lobby, Busy, Away, Invited or Not taking invites. Free players come first.

### 1.4.20: Each ? opens only its own rules
- The `?` next to Your AMC Showdown setup shows how a battle works (or the Team Raid rules), and the one next to
  Mr. Commuting shows only his part.

### 1.4.19: Rules move into ? tooltips
- `?` icons on the `/amchome` card replace the Rules button. Hover to read, or tap on a phone.

### 1.4.18: Tidy the Mr. Commuting row
- The explanation under Solo vs. Mr. Commuting is now a small `?` next to his name.

### 1.4.17: 2.0.0 plans in the README
- A 2.0.0 section under [Future Updates](#future-updates).

### 1.4.16: Nightly backup to Google Drive
- `tools/backup.py` saves settings, databases, saved answers, reports, the modlog and the last 60 days of chat to Google
  Drive every night at 04:00, and keeps 30 days of backups. Setup is in [AMC-QUIZ.md](AMC-QUIZ.md#backups).

### 1.4.15: Save answers, spot guessing
- Every problem shown in 1v1, Mr. Commuting and Team Raid battles is saved in `logs/answers.jsonl`: player, question,
  answer, result, how long it took and the mode. Guests aren't saved.
- Answers too fast to have read the question, and players who are guessing, are left out when the answers get used.
  Nothing in a battle changes. `tools/answers.js` lists it all.

### 1.4.14: Difficulty lives next to question IDs
- One system for AMC and FAMAT: the ID never changes, the difficulty beside it can. AMC IDs lose the number in front
  (`d14-amc10a-2020-05` is now `amc10a-2020-05`), and older IDs still work in reports.

### 1.4.13: Permanent question IDs
- Every AMC question gets a permanent ID and a starting difficulty from its place on the test. `tools/question-ids.js`
  lists them all, easiest first.

### 1.4.12: Report a problem, send feedback
- A **🚩 Report** button on every problem card, result line, review row and Fullscreen tab (1v1 and Team Raid) flags a
  broken problem in one click: answer choices missing, wrong answer key, cut off, wrong picture, or a typed note.
- `/feedback` and a **💬 Feedback** button on the `/amchome` card send a bug report or an idea.
- Admins get a message for each one and see them all on `/feedbacklist`, grouped by problem with the picture and
  answer key, with **Mark done**. Saved in `logs/feedback.jsonl`. See [Feedback](#feedback).

### 1.4.11: FAMAT questions keep their answer choices
- About 1,850 FAMAT problem images are fixed. Many questions showed no choices at all (like 2017 January Regional
  Algebra I #24, whose choices sit at the top of the next page, and 2019 January Regional Algebra I #21), and many
  others had the previous question's choices stuck on top. Two cropper bugs: a row of choices at the top of a page
  that ends in "NOTA" was taken for a page header, and the cut between two problems could go up past the choices
  of the one above.
- A 2012 Statistics Individual test (Tampa Bay Tech Invitational) is gone: every crop of it was a question early, so
  its answers were wrong.
- Server data: unzip `famat-data-1.4.11-fixes.zip` over the repo folder (it holds `data/famat/problems.idx` and the
  fixed images) and restart.

### 1.4.10: EventHorizon
- Mr. Commuting's G-Max Orbeetle is nicknamed **EventHorizon**.

### 1.4.9: Mr. Commuting plays Champions VGC
- Mr. Commuting can now build a team for **[Gen 9 Champions] VGC 2026 Reg M-D** (and its Bo3 and BSS versions).
  Those formats make you bring all 6, and his team check used to count only the five Pokémon besides his signature,
  so it always failed with "couldn't build a legal team".

### 1.4.8: The normal format menu for Mr. Commuting
- **Pick format & team** on the `/amchome` card replaces the format text box. It opens Showdown's usual challenge
  window for Mr. Commuting, with the normal format menu and your team picker, so any format works with a click. He now
  shows as online on his user card, so **Challenge** from his name works too.
- **Dunce Cap** fix: the teambuilder's item search can't list custom items, so add it with Import (`Garchomp @ Dunce
  Cap`); `Dunce Hat` works as another name for it (see [Dunce Cap](#dunce-cap)).
- Mr. Commuting now has the Bug Catcher trainer avatar, in battle and on his user card.
- Easter egg: a Pokémon with **Contrary** holding Dunce Cap gets the stat *raised* instead, with "Serperior's Dunce Cap
  activated! Wait—Contrary turned its confusion into confidence!"
- Server only: no new data, no config changes.

### 1.4.7: Mr. Commuting plays any format
- The bot is now called **Mr. Commuting**, and he plays **any two-player format**, singles or doubles:
  `/quizbot gen9randomdoublesbattle`, a format box on the `/amchome` card, or `/challenge Mr. Commuting, gen9ou` with
  your own team. For bring-your-own-team formats he builds a legal team (see [Mr. Commuting](#mr-commuting)).
- **Signature Pokémon**, one at random every battle, in any format: Tera Rabsca, G-Max Orbeetle (new ability Orbital
  Command, buffed G-Max Gravitas) or Ubers Mega Heracross, with custom stats, and the rest of his team built from each
  one's partner list.
- **Pick-4 / pick-3 formats**: at team preview he always brings his signature and picks the rest by matchup.
- In doubles he moves and targets with both Pokémon, and picks switch-ins for every fainted slot.
- New player item **Dunce Cap**: a wrong answer lowers your own Pokémon instead of boosting the opponent's (see
  [Dunce Cap](#dunce-cap)).
- Server only: no new data, no config changes.

### 1.4.6: Cleaner Team solutions
- **Team Raid solution images tidied.** 272 of them lost stray lines from the solution before or after, page headers
  and footers, or a cut-through sliver of the next line. 34 bad ones are gone: answer-key grids, a handwritten page,
  crops with text cut off at the side, and a few whose equations were missing. 1,709 Team questions have a solution.
- New `tools/famat-importer/tidy_team_solutions.py` does this after `build_team_solutions.py`.
- Get `famat-team-solutions-1.4.6.zip` (all Team solution images, replaces the old ones) and delete the 34 removed
  files listed in `team-solutions-removed-1.4.6.txt`.

### 1.4.5: Team Raid questions wait for your move
- Your raid question and its clock now only show up **after you pick your move**. The clock starts when you pick, so
  no one runs out of time (and gets a random move) while still choosing. Each player has their own 75-second clock;
  speed bonuses (2x / 1x / 0.5x) count from your pick.
- Anyone who hasn't picked a move 2 minutes into the turn gets a random one at 0.5x, so an away player can't stall the
  raid.
- Server only: no new data, no config changes.

### 1.4.4: One version box at a time
- Clicking the version line on the `/amchome` card, or typing `/amcversion`, again now redraws the one version box
  instead of adding another copy each time. It ends with the time it was checked, so you can see it refresh.
- `!amcversion` (staff) still posts it to the room once.
- Server only: no new data, no config changes.

### 1.4.3: See which update is running
- The bottom of the `/amchome` card shows the update and commit the server is running, like `Update 1.4.3 · abc1234`.
  A `(+2)` after it means 2 commits on top of that update that aren't named as one yet.
- Click it, or type `/amcversion` (also `/serverversion`; `!amcversion` shows the room), for the update's title, how
  long ago the commit was made, when the server started, and **Restart needed** if the code on disk is newer than what's
  running.
- Server only: no new data, no config changes. Needs `git` on the server.

### 1.4.2: Team Raid playtest fixes
- **Intimidate** (and other abilities that lower "all foes") from a party member now only hits the boss, not
  teammates. The boss's Intimidate still hits the whole party.
- **Everyone gets the same question.** A teammate whose turn loaded a moment after the round started used to be left
  out of the round, with no question and a random move at the end. They now join the round with the same question
  and the part nobody has yet.
- **No random move before you pick.** If you answered right but haven't picked a move when the clock runs out, you
  get 15 more seconds to pick before a random move is used.
- **The host's question-set menus work in the battle.** They were sent before the players were in the battle room,
  so the host never got them. They now show up when the host joins, and again after a refresh or reconnect (so does
  your open raid question).

### 1.4.1: Play vs. AMC Bot
- **AMC Bot**, a 1v1 opponent run by the server, so you can play a quiz battle with no one else online:
  `/quizbot easy|normal|hard`, or **Play vs. AMC Bot** on the `/amchome` card (renamed Mr. Commuting in 1.4.7, see [Mr. Commuting](#mr-commuting)).
- The bot answers a problem from your own setting before each move: right, it picks a smart move with the raid boss AI
  from 1.2.8; wrong, it uses a random move and you get the boost. Easy is right about 45% of the time, Normal 65%,
  Hard 85%, less on late or harder problems.
- Server only: no new data, no config changes.

### 1.4.0: Full cropper rebuild
- **20,311 FAMAT Individual problems** (up from 17,598) and **2,211 Team questions** (up from 2,045; 329 with parts
  A-D, up from 255). Most of the new ones come from scanned tests.
- Scans are now read twice by OCR, once by page layout and once row by row. The row reading keeps question numbers that
  sit alone in the margin and answer lists like "1. C / 2. C", which the old reading lost. Each test keeps whichever
  reading gives more problems.
- More answer-key shapes are read: "C 1." (letter first), "Question 1 [A]", "1. b—", Team answer tables
  (Question / A / B / C / D), "Final = 23", "A+B+C = 261" lines, and "Team N" headings on Tallahassee tests. A Team key
  read from a single scan now counts when both OCR readings agree on it.
- Text-PDF crops no longer cut off the top of a fraction, exponent or piecewise function on a problem's first line.
- Fixes: a test scanned twice under one number no longer mixes images and answers between the two copies (this fixed
  a wrong key), problems whose answer choices are missing from the PDF are left out, and "A + B + C = 0" in a key is no
  longer read as C = 0.
- Get the new `famat-data-*.zip` (all 7), `famat-team-data.zip`, and the two `*-solutions-1.4.0.zip` add-ons. The
  earlier solution zips still apply.

<details>
<summary>Older updates (1.1.1 – 1.3.14)</summary>

### 1.3.14: Fullscreen for Team questions
- Raid questions and Team Meteor now have a **Fullscreen** button, like the AMC and FAMAT Individual problem cards. It
  opens a wide tab with a big question, a big answer box and Skip, the round clock, and who the party is waiting on.
- The tab follows the round by itself: your part, then Team Meteor, then "waiting for your teammates", then the next
  round's part. Pick your move in the battle as usual.

### 1.3.13: Team Meteor asks for the final answer
- On a multi-part question that combines its parts at the end ("Find DC/AB"), **Team Meteor now asks everyone for that
  final answer** instead of part D, so putting the parts together is the team step. Questions whose key only has the
  parts still use part D.
- Questions with a final answer but no part D now get a Team Meteor too.

### 1.3.12: Easy raid invites
- **`/raid with name, name`**: one command opens the raid and invites both friends. Each gets a PM with **Join** and
  **Can't now** buttons, and the raid starts the moment the second one joins. `/raid new name, name` does the same.
- **`/raid invite` takes several names** and opens a lobby for you if you don't have one. The lobby's invite box takes
  comma-separated names too, and the card shows who's been invited but hasn't joined.
- Clicking **Join** from the PM takes you to the lobby, and the host gets a popup when someone joins or can't come.
- **Raid again**: at the end of a raid, everyone gets a button. Once the whole party has clicked it, a new raid starts
  with the same players and question set. No inviting at all.

### 1.3.11: Click-to-pick menus everywhere
- **No more Go and Apply buttons**: the FAMAT Division and Test menus and the Team Raid Division, Competition and Year
  menus on the `/amchome` card, and the level, division and test menus on the battle setup card and every problem
  card, now work like the raid menus from 1.3.10. Open one, click a choice, and it applies at once; the card redraws
  showing your pick.
- No more "Submitted!" box replacing a card after you pick something.

### 1.3.10: Team Raid fixes from playtesting
- **One question for the whole team**: when a Team question has no per-part answers, all three players now get the
  same question instead of three different ones.
- **Running out of time isn't 0x anymore**: right answers deal 2x (within 25s), 1x (within 50s) or 0.5x (after that),
  and running out of time or skipping uses a random move at 0.5x. Only a wrong answer does no damage to the boss.
- **Click-to-pick menus**: the raid's Division, Competition and Year menus apply the moment you click an option, with no
  Set button and no "Submitted!" box. In a raid battle only the host sees them; teammates see what's set.
- **Tailwind**: it only ever sped up the party, but the client showed some teammates' Tailwind as the "opposing"
  side's. The battle now says plainly that it covers the whole party and not the boss.

### 1.3.9: Smoother Team Raid turns
- **Your question shows up as soon as the turn starts**, so you can read it while you pick your move, and answer and
  pick in any order.
- **One clock for the whole party**: every part shares the same 75 seconds from the start of the turn, so a turn can't
  drag on while one player hasn't picked yet. When it runs out, unanswered parts are skipped and anyone without a move
  gets a random one.
- **Who are we waiting on?** A live round bar shows each teammate's part, whether they've answered, and whether they've
  picked a move.
- Changing the question set before anyone has answered now swaps the current question too, not just the next one.

### 1.3.8: Cards keep what you picked
- **Menus don't vanish anymore**: the client replaces a submitted form with "Submitted!", which wiped out the
  `/amchome` and raid cards' menus. The cards now always redraw after a pick, errors included (shown in red on the card).
- **Your pick sticks**: the menus set exactly what you chose and always show it, even a competition or year your
  division has no Team questions for. The reply says what rounds will fall back to instead, and Start Raid keeps the
  set. The FAMAT Division and Test menus in a battle keep the picked test too.
- **`/amchome` from anywhere**: typed in a PM or the console, it opens the card in the lobby (joining it if needed)
  instead of giving an error.
- The card starts with one small title line; the big header and tagline moved to the room intro.

### 1.3.7: The raid competition picker works
- The Division, Competition and Year menus each had their own Go button, so a competition you picked was dropped
  unless you pressed the Go right next to it. They became one form with one **Set** button (`/raid set`), replaced by
  click-to-pick menus in 1.3.10.
- The Year menu lists every year in the division, and when a pick doesn't fit the Team data the reply says which years
  do have it.

### 1.3.6: Almost twice the Team Raid questions
- **2,045 FAMAT Team questions** (up from 1,104): the answer-key reader now finds final answers written on a question's
  line of a worked solution ("2. 76--- ..."), answers with roots and pi (`5√2`, `3025π`), answers given two ways
  (`2.25 or 9/4`, both accepted), "A. 72" style parts and "The answer is ..." lines.
- When two key documents for a test disagree on an answer, the question is still left out rather than risk a wrong key.
- A crop that held a second copy of its question is now cut at the copy instead of being dropped.
- Get the new `famat-team-data.zip`.

### 1.3.5: Menus on the welcome card
- The FAMAT Division and Test on the `/amchome` card became menus instead of two rows of buttons.
- The Team Raid view got a **Question set for the whole party** section with Division, Competition and Year. Hosting a
  lobby, it applies to the lobby at once; in someone else's lobby the card shows the host's set and a Leave button.

### 1.3.4: Random Team Raid teams from Doubles Ubers
- Random party teams in **[Gen 9] AMC Random Team Raid** now come from the Gen 9 Random Doubles sets, limited to
  Doubles Ubers legal Pokémon, with no repeated species and at most one Restricted Legendary per team.

### 1.3.3: Speed decides raid damage
- **75-second countdown** for every Team Raid question, in every division, instead of a time that depended on the
  division and question number.
- **Answer fast, hit hard**: a right answer within 25 seconds deals 2x damage to the boss, within 50 seconds 1x, within
  75 seconds 0.5x. Wrong, skip or timeout still uses a random move, and it does no damage to the boss. Team Meteor
  stacks on top. The battle log shows each player's multiplier every turn.
- **No more snowballing boss**: wrong answers no longer give the boss +1. It still starts with +1 in every stat.
- `raidseconds` and `raidtimescale` are gone from the config.

### 1.3.2: The host picks one question set for everyone
- The raid host (the lobby host, the challenger, or the first player matched in Find a battle) sets the division,
  competition and year for the whole party, so everyone works the same test. Teammates can't change it mid-raid; if
  the host leaves the battle, anyone can.
- New `/raid year` and `/raid years`, and a Year menu next to Division and Competition.

### 1.3.1: A new welcome card
- **`/amchome`** (or `/amc`): one card, sent to everyone who joins the lobby, with a 1v1 Battle / Team Raid toggle, the
  level and FAMAT pickers (only shown in FAMAT), clickable raid commands (Start Raid, Invite, Join, Leave), and Rules
  and Commands views with a Back button. Clicks redraw the same card instead of posting chat lines, and a status bar
  shows what's in effect.

### 1.3.0--beta (Team Famat): Team Raid
- **Team FAMAT is out in beta**: Team Raid, 3 players against a raid boss that attacks back, played with FAMAT Team
  questions. Each player answers their own part (A, B or C) to land their move, and part D is **Team Meteor**: all three
  get 15 seconds, and 1/2/3 right answers give the party 1.25x/1.5x/3x damage that turn. See [Team Raid](#team-raid).
- **Two formats** under Find a battle: **[Gen 9] AMC Team Raid** (your own 3 Pokémon, Doubles Ubers rules) and
  **[Gen 9] AMC Random Team Raid**. Start one with Find a battle, a challenge plus `/raid invite`, or a `/raid new` lobby.
- **What's in it**: everything from 1.2.3 to 1.2.11: a boss that plays smart, party-wide and teammate-only support
  moves, division and competition pickers, worked solutions in the recap, and 1,104 cleanly cropped Team questions.
- **Beta**: some Team tests have no per-part key, so their questions are played whole (no Team Meteor), and balance
  (boss HP, timers) may still change. Report bad crops or wrong keys to me directly.

### 1.2.11: New Team cropper
- **Cleaner Team Raid questions**: the FAMAT Team questions were re-cropped with a new cropper that cuts at blank space
  on the page instead of between lines of text, so matrices, integral limits, fractions and drawings stay whole.
- Running headers ("2014 FAMAT State Convention"), separator lines and second copies of a question are gone from the
  crops, and numbered lists inside a question are no longer mistaken for questions (that scrambled a few tests).
- 1,104 Team questions, 194 with parts A-D. Get the new `famat-team-data.zip`; the Team solutions still match.

### 1.2.10: Every missed raid question gets its solution
- **Fix**: the Team Raid recap stopped showing solutions after the fourth missed question. Now every missed question
  shows its worked solution (the question's own picture is still shown only for the first four), and the recap is
  split over several chat messages so none of them gets too big.

### 1.2.9: Pick the competition for Team Raid
- **Competition filter**: `/raid test feb reg` (or March Invitational, State, National, `regional`, `invitational`,
  `any`) narrows raid questions to one competition, on top of the division. `/raid tests` lists the ones your
  division has Team questions for. If a pick has nothing left, the raid falls back to the whole division.
- **Dropdowns**: the lobby card and a new card in the raid battle have division and competition menus. Any player can
  change them mid-raid, and the change applies from the next round.

### 1.2.8: A smarter boss
- **The boss actually thinks now**: instead of picking moves at random, it estimates the damage of every move against
  every player (stats, boosts, STAB, Tera, type matchups, abilities like Levitate, screens) and goes for KOs and the
  biggest threats. It uses Protect when it's low (never twice in a row), heals, sets up and lays hazards when that's
  worth more than attacking, and Terastallizes or Mega Evolves when it can.
- Its choices go through the battle log, so replays play out exactly the same.

### 1.2.7: Solutions in the Team Raid recap
- **Team Raid solutions**: the recap at the end of a raid now shows the worked solution under each FAMAT Team question
  you missed, like the regular FAMAT review, and the others get a **Solution** button. A question that came up twice
  (parts A-C, then Team Meteor's part D) is shown once.
- About 820 of the 1,100 Team questions have one (153 of 191 tests). Tests that only have an answer key still show just
  the answers.

### 1.2.6: Team Raid in Find a battle, plus invites
- **Find a battle**: both raid formats are in the format list. Click **Battle!** and the raid starts as soon as 3 players
  are searching the same format (the boss is the 4th).
- **Invites**: `/raid invite name` adds a friend to a raid challenge that's waiting for its third player, or PMs them a
  **Join** button for your `/raid new` lobby, which also gets an **Invite** box.

### 1.2.5: Pick your division at battle start
- **Setup card at the start of every battle**: before your first move, each player gets a card with dropdowns for the
  level (AMC 8 / 10 / 12 / Mix / FAMAT), the FAMAT division and the FAMAT test. Picking a division or test switches you
  to FAMAT. The card updates after each pick, and folds into one line ("Problems this battle: ...") when your first
  problem shows up. The dropdowns on the problem card still work for changing it mid-battle.
- **Fix: no Cancel after a miss**: after a wrong answer, a skip or a timeout you could press Cancel, pick again and get a
  fresh problem, undoing the random move. Now the random move is locked in until the next turn. A right answer can
  still be cancelled.

### 1.2.4: Party-wide moves in Team Raid
- Moves for your side or your allies (Reflect, Light Screen, Tailwind, Life Dew, Howl, Heal Bell, ...) now cover the
  whole 3-player party instead of just you.

### 1.2.3: Support moves only on teammates
- Helping Hand, Heal Pulse, Coaching and other support moves now only work on your teammates, never on the boss, and
  the party's attacks always go to the boss.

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

</details>

## Future Updates

Updates that may come, organized from most to least likely
1. CHOICE ITEMS REWORK, the most annoying for me, maybe removing random move rolls on Choice specs or locking
   in the first move after a random roll but giving a larger stat boost to opponent on incorrect, TBD I guess.
2. Importing Competitions, maybe, but likely not soon since it shouldn't be cumbersome but it also shouldn't be too complex
   currently not a priority.
3. UI Overhaul, although favorable, insanely annoying to pull off since it would require me to fully separate from the client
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
| `server/chat-plugins/amc-home.ts` | New: the `/amchome` card (modes, click-to-pick menus, start buttons, `?` rules tooltips and a Commands view), and what Showdown's own Battle! button does |
| `sim/battle-stream.ts` | `>quizresult` command: public battle-log message and the stat boost (replay-safe). `>quizskill`: the same for Skills |
| `sim/battle-counters.ts` | The multiplier counter of Team Raid and Skills, and the priority number of Blitz |
| `sim/hit-preview.ts` | New: the multiplier of each move you could pick in Team Raid and Skills, for the number next to the answer box |
| `server/quiz-time.ts` | New: each player's own time for problems, and the warning before it runs out |
| `server/hit-badge.ts` | New: draws that number on the problem card and the Fullscreen tab |
| `sim/raid-log.ts` | New: Team Raid's log says things that cover the whole party once |
| `sim/quiz-results.ts`  | What `>quizresult` does. In Blitz: holding it back until the turn starts, and +1 priority for the faster answer (`>quizspeed`). In Team Raid's Speed Priority: +1 priority for every fast answer |
| `server/chat-commands/core.ts` | `/answer`, `/skip`, `/quizlevel`, `/quizreview`, `/famatdivision`, `/famattest`, `/elo` |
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
| `server/chat-plugins/amc-stats.ts` | New: the My stats tab with Study mode and the leaderboard (`/mystats`, `/missed`, `/study`, `/leaderboard`, `/setrating`) |
| `server/roomlogs.ts` | Keeps the lobby's recent chat through a restart |
| `server/rooms.ts` | No room intro above the setup card, and bots named in the lobby's "battle started" line |
| `server/ladders.ts`, `server/ladders-challenges.ts` | A Team Raid search starts with 3 players, and the card updates when a search or a challenge does |
| `sim/side.ts` | Lets Mr. Commuting's signature Pokémon Terastallize or Dynamax in any gen |
| `tools/ratings.js` | New: lists every player's or question's rating as a CSV |
| `tools/backup.py` | New: nightly backup to Google Drive |
| `sim/raid-boss-ai.ts` | New: how the raid boss picks its moves |
| `server/raid-bots.ts` | New: the teammate bots Jim Bot and Crackers, how often they're right and how long they think |
| `server/raid-bot-teams.ts` | New: the teams they pick from |
| `server/raid-bot-chat.ts` | New: what they say during the battle |
| `sim/raid-teammate-ai.ts` | New: how the teammate bots pick their moves |
| `config/formats.ts` | The two Team Raid formats and their rules, the two MATHCOUNTS Blitz formats and the two Skills formats |

Showdown's original README is kept as [README-showdown.md](README-showdown.md).
