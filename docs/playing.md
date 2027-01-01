# Playing

[Back to the README](../README.md)

- [How a turn works](#how-a-turn-works)
- [Problem sets](#problem-sets)
- [Your setup card](#your-setup-card)
- [Timer](#timer)
- [If you miss](#if-you-miss)
- [Restarts](#restarts)
- [Feedback](#feedback)
- [Commands](#commands)

## How a turn works

| You...                                          | What happens                                                                              |
|-------------------------------------------------|-------------------------------------------------------------------------------------------|
| Answer right (`/answer C`, or `/answer 3/4` when you type it) | Your move goes through                                                                    |
| Answer wrong                                    | A random legal move is used, and **your opponent** gets +1 to a random Atk / Def / SpA / SpD |
| `/skip`, an empty `/answer`, or time runs out   | Random legal move, no boost                                                               |

To keep the move you picked after a miss, at half damage, set **If you miss** behind the ⚙️ on your setup card (see [If you miss](#if-you-miss)).

These are the 1v1 rules. [Skills](modes.md#skills) and [Team Raid](modes.md#team-raid) change what a right or wrong answer does.

Switching (outside Team Raid) takes an **easy problem**, one of the easiest fifth of your level or FAMAT setting. Get it
right and you switch; miss it, skip it or run out of time and you stay in and use a random move, with no boost for your
opponent. Replacing a fainted Pokémon and switches from moves like U-turn are free. The time you get depends on the exam and the problem number: harder
problems get more time (see [Timer](#timer)). A countdown bar under each problem shows what is left.

### Answering
- Each problem card has buttons for **A** to **E**, or a box to type in for MATHCOUNTS and AIME, and a **Skip** button. Typing `/answer C` works too.
  Once you've answered, the card folds into one line.
- The **⚙️** on the card changes where your next problems come from.
- **Fullscreen** opens the problem in a wide tab, much bigger and with large answer buttons.
- The countdown bar goes green, yellow, then red.
- No problem comes up twice in a battle.

### After the battle
You get a review of every problem: your answer, the right one, and a link to the worked solutions on the AoPS Wiki for AMC and AIME problems.
FAMAT ones you missed show their worked solution right there if the test has one, with a **Solution** button for the rest. `/quizreview` shows the review in the middle of
a battle too. Then [My stats](stats.md#my-stats) opens.

## Problem sets
Each player picks their own, with the **Problems** button on the card or `/quizlevel`.

| Set | What's in it | You answer |
|---|---|---|
| AMC 8, 10, 12 or a mix | About 3,100 problems: AMC 8 (1985-2026), AMC 10 (2000-2025, with gaps) and AMC 12 (2008-2025) | A to E |
| FAMAT (beta) | About 20,300 Individual problems. Pick a division and a test, on the card or before your first move | A to E |
| MATHCOUNTS Target | 688 problems, 2000 to 2025 | Typed |
| AIME | #1 to #5 of every AIME, 1983 to 2026. [Study mode](stats.md#my-stats) has all 15 | Typed |

[Blitz](modes.md#blitz) and [Team Raid](modes.md#team-raid) have their own problems. What's missing or might be wrong is in
[Known gaps](hosting.md#known-gaps).

## Your setup card

Everything starts from one card in the lobby, which everyone who joins gets. `/amchome` (or `/amc`) brings it back, and clicks redraw it instead of posting chat lines.
From top to bottom:

1. **Pick a mode:** **1v1 Battle**, **[Skills](modes.md#skills)**, **[Blitz](modes.md#blitz)** or **[Team Raid](modes.md#team-raid)**. The `?` next to them has the rules.
2. **Pick your problems:** on 1v1 Battle and Skills, the blue **Problems** button opens the list: AMC 8, 10, 12 or a mix, FAMAT, MATHCOUNTS or
   AIME. FAMAT adds **Division** and **Test** menus. On Team Raid the same button has FAMAT Team and MATHCOUNTS Team, for the whole party. Blitz always uses its own problems.
   The **⚙️** in the card's top right corner opens your settings: **Time** and **Time warning** (see [Timer](#timer)), and on 1v1 Battle and
   Blitz [**If you miss**](#if-you-miss).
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
- **My stats**, **Study**, **Quests** and **Ranks** are at the top, and **Tutorial**, **Commands**, **Feedback** and the server's version at the bottom.
- **New here?** The card shows these 3 steps with numbers until your first battle. They change with the mode you pick. **Tutorial** brings them back.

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
**Time**, behind the **⚙️** on the `/amchome` card, changes how long you get for each problem: a multiplier of the normal time from 0.5x to 3x, or one
limit for every problem, from 10 seconds to 5 minutes. `/quiztime 1.25x`, `/quiztime 75` and `/quiztime normal` do the same with any number.

- It counts from your next battle, and only changes your own clock. Your opponent doesn't have to agree, but the battle log says what you
  picked. Mr. Commuting takes as long as he always does.
- **Ranked battles** and tournaments always have the normal time.
- **Blitz** is always 45 seconds, since it's a race. Team Meteor is always 30.
- In a **Team Raid**, the host's time is for the whole party. The limits for 2x and 1x damage stretch or shrink with it.
- Problems you had extra time for don't change your math rating, like in Study mode. They're still in **My stats**.

### Time warning
The clock flashes red and says that time is almost up when 10 seconds are left, in every mode and on the **Fullscreen** tab. The
**Time warning** setting, behind the **⚙️** on the `/amchome` card, sets it to 5, 10, 20, 30 or 60 seconds, or off. `/quizwarning 20` and `/quizwarning off` do too, even
during a battle. On a very short problem it waits until half of the time is gone.

Both settings go back to normal when the server restarts, like your problem setting.

## If you miss
**If you miss**, behind the **⚙️** on the `/amchome` card, picks what a wrong answer, a skip or running out of time does to your move:

- **Random move, 1x** (how it starts): a random one of your moves, at full damage.
- **Your move, 0.5x:** the move you picked, at half damage. Half damage doesn't hurt a status move, so those still become a random move. So do
  one-hit KOs, Bide and moves that hit on a later turn, like Future Sight.

Either way you don't Mega Evolve, Terastallize, Dynamax or use a Z-Move that turn, and a wrong answer still gives your opponent the boost. Missing the
problem for a switch always means a random move. Each player picks their own, and it counts from the next problem. `/quizmiss picked` and
`/quizmiss random` do the same, even during a battle. It goes back to random when the server restarts.

It's for 1v1 battles and Blitz. [Skills](modes.md#skills) and [Team Raid](modes.md#team-raid) have their own rules. Mr. Commuting always gets a random move.
To change the damage, edit `MISS_DAMAGE` at the top of `server/quiz-miss.ts` and rebuild.

## Restarts
When the server restarts (`sudo systemctl restart amc-showdown`, or an admin's `/kill`), battles are saved and come back when it starts.
Click **Reconnect** or refresh the page, and the battle is where you left it: same Pokémon, same open question, same chat.

- The battle is paused until everyone who was there is back, or for 2 minutes at most. No clocks run until then. After that the usual rules for
  players who left apply.
- A question that was open gets at least 15 seconds, and doesn't change your math rating.
- Mr. Commuting starts over with a new problem.

Some battles can't come back. Their players get a message, and it doesn't count as a win or a loss:
- Best-of sets and tournament battles.
- Battles where the update changed something that already happened, such as the damage of a move they used.
- All of them, if the server was down for more than 30 minutes.

A crash or a power cut saves nothing, so those battles are gone without a message. A Team Raid party that hasn't started yet isn't saved either.

The lobby's last 100 or so chat messages are still there after a restart too.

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

## Commands

The card and its buttons do almost all of this too. **Commands** at the bottom of the `/amchome` card has the ones for the mode you're in.

| Command | What it does |
|---|---|
| `/amchome`, `/amc` | Your setup card |
| `/tutorial` | The 3 steps for new players. In a battle, the tip |
| `/answer C`, `/answer 3/4` | Answers the problem |
| `/skip` | Skips it: a random move (or yours at 0.5x, see [If you miss](#if-you-miss)), and no boost for your opponent |
| `/quizlevel 8`, `10`, `12`, `mix`, `famat`, `target` or `aime` | Where your problems come from |
| `/famatdivision alg 2`, `/famattest feb reg` | Which FAMAT problems you get. `all` and `any` go back to everything |
| `/quizyear 2015`, `/quizyear 2010-2015`, `/quizyear any` | Only problems from those competition years, in any set and in Blitz. On its own, it lists the years your set has |
| `/quiztime 1.5x`, `/quiztime 90`, `/quiztime normal` | [Your own time](#your-own-time) |
| `/quizwarning 20`, `/quizwarning off` | [Time warning](#time-warning) |
| `/quizmiss picked`, `/quizmiss random` | [If you miss](#if-you-miss) |
| `/quizbot hard` | A Random Battle against [Mr. Commuting](bots/mr-commuting.md) on Hard (or `auto`, `easy`, `normal`) |
| `/quizbot hard, gen8randombattle` | The same in another format with random teams |
| `/quizreview` | Every problem of this battle so far, even in the middle of it |
| `/mystats`, `/missed`, `/study`, `/study aime`, `/study geometry` | [My stats](stats.md#my-stats), only the ones you missed, or Study mode |
| `/rating`, `/rating name` | Your [ratings](stats.md#ratings), or someone else's |
| `/leaderboard`, `/leaderboard battle` | Everyone by math rating or battle rating |
| `/feedback` | Sends a bug or an idea |
| `/amcversion` | Which update the server is running |

For [Team Raid](modes.md#team-raid):

| Command | What it does |
|---|---|
| `/raid new` | Opens a raid lobby. `/raid cancel` closes it |
| `/raid with name, name` | Opens one and invites both |
| `/raid solo` | A raid with Jim Bot and Crackers |
| `/raid addbot Crackers`, `/raid removebot` | Adds or takes out one bot |
| `/raid invite name`, `/raid join host`, `/raid leave` | Invites someone, joins a lobby, or leaves yours |
| `/raid active` | Who's online, and if they're free |
| `/raid card` | Shows your raid's card again |
| `/raid teams chosen`, `/raid teams random` | Your own teams or random ones. `/raid team` changes yours |
| `/raid mode speed`, `/raid mode standard` | The game mode |
| `/raid division`, `/raid test`, `/raid year` | Which test you get. `/raid divisions`, `/raid tests` and `/raid years` list them |
| `/raid again` | The same party again, after a raid |
