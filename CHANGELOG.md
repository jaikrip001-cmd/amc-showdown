# Updates

[Back to the README](README.md)

### What the numbers mean
If an update is x.y.z:
- **x**: I learned a ton, it took forever, and everything broke.
- **y**: I learned a good amount, it took some time, and a few things broke.
- **z**: I knew how to do it, it took about 20 minutes, and nothing broke.

### Update list
Newest first.

### 2.15.2: A shorter README
- The [README](README.md) starts with one battle, the link and how a turn goes. The list of 27 features is now a few paragraphs about what you
  get.
- Nothing was thrown out. [Playing](docs/playing.md) has the full rules of a turn and the problem sets, [Game modes](docs/modes.md) has the other three
  battle GIFs, and [Problem data and code](docs/hosting.md) has the settings and every known gap.
- Nothing in the game changed.

### 2.15.1: Quests tab, and streaks next to names
- New **Quests** tab (**🎯 Quests** on the setup card, or `/quests`): your streaks, and the challenges for today and this week with how far along you
  are. They're off the setup card, so it's shorter, and out of the **Stats** page.
- **Your solve streak is next to your name** in a chat room's user list, like 🔥𝟯, for everyone to see. It's there from day 1 and goes away when
  the streak ends.

### 2.15.0: Challenges, streaks and topics
- **A challenge every day and every week** on the setup card, like "Get 5 FAMAT Geometry problems right" or "Beat Mr. Commuting on Hard". Everyone
  gets the same one. **Set it up** picks the mode, problems and bot for it. See [Challenges](docs/stats.md#challenges).
- **Streaks:** days in a row with a right answer, and wins in a row, on the card and in **My stats**. Days go back to your first saved
  answer. Wins count from this update on, because they weren't saved before.
- **By topic** in **My stats**: how often you're right in Algebra, Geometry, Counting & probability, Number theory and so on, best first, with the one
  to work on. **Study** can go over the ones you missed in one topic, like `/study geometry`.
- FAMAT goes by its division. MATHCOUNTS and AIME problems were sorted by the words in them, so about 1 in 10 is in the wrong topic. AMC
  problems aren't sorted yet.

### 2.14.33: Settings, and keep your move when you miss
- The setup card has a **⚙️** in its top right corner for settings. **Time** and **Time warning** moved there, and the Time choices are in two rows:
  the multipliers, then the fixed times.
- New **If you miss** setting for 1v1 battles and Blitz: a random move at 1x damage (as before, and still
  the default), or the move you picked at 0.5x. Skips and timeouts count too. `/quizmiss picked` and `/quizmiss random` work during a battle.
- Each player picks their own. A status move still becomes a random move, since less damage wouldn't cost it anything, and a miss still skips
  your Mega Evolution that turn. Your opponent still gets a boost from a wrong answer.
- Skills and Team Raid keep their own rules.

### 2.14.32: Pick the competition year
- `/quizyear 2015` keeps your problems to one competition year, and `/quizyear 2010-2015` to a range. It works with every problem set and in
  Blitz, and stays on until `/quizyear any` or a server restart. There's no button for it.
- A set with no problems from those years uses any year. Once you've seen all of them in a battle, you get other years instead of repeats.
- `/quizyear` on its own shows your setting and the years your set has. Team Raid still has its own `/raid year`.

### 2.14.31: Known gaps, updated
- [Known gaps](README.md#known-gaps) says what might be wrong or missing in each problem set: FAMAT, MATHCOUNTS, AMC and AIME. It only covered
  the AMC before, and said everything else was checked.
- Nothing in the game changed.

### 2.14.30: Right answers and whole pictures
- Fixed 13 **Team Raid** questions that marked right answers wrong. The answer key's slanted fractions lost their line (256/3 was read as
  2563), and exponents and degree signs were read as digits (3^17 as 317).
- 2016 February Regional **Geometry Team #4** shows its whole figure.
- 14 questions of the 1996 January Regional **Algebra I Individual** test, #22 included, show all their answer choices. The scan is tilted, so
  they were cut through.
- The new pictures and answers come in `problem-pictures-2.14.30.zip`, which goes into `data/`. It includes the ones from 2.12.46.

### 2.14.29: Jim Bot smiles
- Jim Bot's trainer picture has a smiley face in the middle of the logo.

### 2.14.28: Banned names stay off the lists
- A name with a banned word in it (`/filter add namefilter, word`) doesn't show on the leaderboard, the Ladder tab, `/rating` or `/rank`. Its
  games and ratings are kept, and it comes back if you take the word off.
- The ban also finds the word with spaces, symbols or digits in it, or with digits for letters, like 0 for o.
- The bots' names don't show on the leaderboard anymore. Mr. Commuting was on it as an Unown.

### 2.14.27: The teammate bots Mega Evolve
- Jim Bot and Crackers Mega Evolve with the Pokémon's first move, even when they got the question wrong. A wrong answer's random move used to
  skip it.
- Chesnaught, Scovillain and Tatsugiri (Crackers) and Magearna and Golurk (Jim Bot) hold their Mega Stones now. They had other items, so they
  never could.

### 2.14.26: Only the boss is Mewtwo
- Jim Bot doesn't bring Mewtwo anymore, because it looked like the raid boss was on your team. Two of its teams changed: the Offensive Mitigation
  Squad has Necrozma instead, and the Legacy Defense-Crush Squad has Metagross.

### 2.14.25: The boss keeps its HP when it changes form
- Fixed: Terapagos as a raid boss changes its form as it comes in, and that took it back to normal HP instead of 5x.

### 2.14.24: Mewtwo and its Raid Boss
- The raid boss's trainer is called Mewtwo now, and the Pokémon it fights with is always named Raid Boss. Which Pokémon that is stays random, and
  the battle log still says it when the Pokémon comes in.
- Players can't log in as Mewtwo anymore, like with the other bots' names.

### 2.14.23: The raid boss talks
- The Raid Boss talks during the battle now, like Mewtwo: calm, and not trying to scare anyone. It has 57 lines, for 13 moments: right and wrong
  answers, Team Meteor, big hits, faints, running low on HP, winning, losing and more.
- At most 1 line a turn, apart from a few big moments, so the chat stays readable. Every line is on the
  [Team Raid](docs/modes.md#what-mewtwo-says) page.

### 2.14.22: The raid boss looks like Mewtwo
- The Raid Boss has a trainer picture now: Mewtwo. The Pokémon it fights with is still random.

### 2.14.20: Mr. Commuting is Larry again
- Mr. Commuting has his old look back. Jim Bot keeps the new picture.

### 2.14.19: Jim Bot's new picture
- Jim Bot's trainer picture is now the ChatGPT logo. Mr. Commuting's stays the same.

### 2.14.18: Mr. Commuting and Jim Bot get their own looks
- Mr. Commuting has his own trainer picture instead of Larry's: bags under his eyes, a coffee, a briefcase, and the train he's always on.
- Jim Bot is an actual robot now, instead of Colress.
- Both show in battles, and Mr. Commuting's shows on his user card too.

### 2.14.17: Mr. Commuting goes by your battle rating too
- On Auto, your **math rating** sets how often he's right and how fast he is, and your **battle rating** sets how well he picks moves, the
  levels of his team and how often his aces come along. So being good at math doesn't get you a team you can't beat.
- Only ranked battles move your battle rating, so until you play one he goes by your math rating for everything. After that your battle rating
  counts for more with each ranked battle, and in full from the 10th.
- The raid bots, and Easy, Normal and Hard, are the same as before.

### 2.14.16: Choosing a name
- On the [UX changes](docs/ux-changes.md#21416-choosing-a-name) page.

### 2.14.15: Mr. Commuting goes by your rating
- **Auto** is a new difficulty, and the one you start with: he goes by your math rating. He's at Easy up to 1500, Normal at 1900 and Hard from
  2200, and in between he's in between. Below 1400 his team's levels drop too.
- On Auto his aces stay home below 1600, show up more and more often after that, and are in every battle from 1900.
- Every answer in a battle with him moves your math rating, so he keeps up with you even if you never play anyone else.
- You can still pick Easy, Normal or Hard, and your first 4 battles are still the warm-up.

### 2.14.14: The bots' names are taken
- Players can't log in as Mr. Commuting, Jim Bot, Crackers or Raid Boss anymore. Someone who tries is asked to choose another name.

### 2.14.13: Mr. Commuting warms up
- He has far fewer Ubers, for everyone. In random formats he gets a normal random team like yours plus his aces, instead of teammates picked
  to go with them. In other formats he brings at most 2 Ubers or AG Pokémon besides his signature Pokémon.
- He now goes easy on you in your first 4 battles against him, a little less each time, instead of only the first. In simulated Random Battles
  a beginner wins about 85%, 75%, 50% and 40% of those 4. After them he plays on the difficulty you picked.
- Want him at full strength? After your first battle, Hard skips the rest of the warm-up.
- The end of each of those battles says what comes next.

### 2.14.12: An easier first battle
- Mr. Commuting goes easy on you in your first battle against him, on any difficulty: he gets fewer problems right, plays loosely, leaves his
  signature Pokémon at home, and his team is about 10 levels lower. After that he's his usual self.
- In simulated Random Battles, a beginner who gets 30 to 50% of their problems right wins 8 to 9 of 10 now, instead of about 1 of 10 on Normal.
- The end of that battle says so, and which difficulty comes next.

### 2.14.11: Tutorial catch-up
- On the [UX changes](docs/ux-changes.md#21411-tutorial-catch-up) page.

### 2.14.10: Everything the bots say
- The README has a **Meet the bots** part, and the pages for [Mr. Commuting](docs/bots/mr-commuting.md#what-he-says),
  [Jim Bot](docs/bots/jim-bot.md#what-jim-bot-says) and [Crackers](docs/bots/crackers.md#what-crackers-says) have every line they say.
- Also new in the docs: every [command](docs/playing.md#commands), the chance of each [raid boss](docs/modes.md#team-raid), who Mr. Commuting's
  [signature Pokémon plays with](docs/bots/mr-commuting.md#who-his-signature-pokémon-plays-with), and how fast he is in Blitz.
- Nothing in the game changed.

### 2.14.9: Solar Beam after a restart
- In double battles, a battle couldn't come back after a server restart if someone had used the second turn of a move like Solar Beam, Meteor
  Beam or Outrage. Now it can. 1v1 battles and Team Raid were fine.
- The tests for restarts sometimes failed when nothing was wrong. They don't anymore.

### 2.14.8: Raid teammates are on your side
- In Team Raid, abilities used to treat your teammates as opponents. Now they only see the boss:
  - Trace copies the boss's ability, and Download compares only the boss's defenses.
  - Shadow Tag, Arena Trap and Magnet Pull don't stop teammates from switching.
  - Unnerve doesn't stop teammates from eating their Berries.
  - Opportunist and Mirror Herb don't copy teammates' boosts.
  - Frisk, Forewarn and Anticipation don't report on teammates.
- Abilities that help allies now help your teammates, as in a double battle. These did nothing for them before:
  - Power Spot, Battery, Steely Spirit, Flower Gift, Plus and Minus boost their attacks.
  - Friend Guard, Queenly Majesty, Dazzling, Armor Tail, Sweet Veil, Pastel Veil, Aroma Veil and Flower Veil protect them.
  - Hospitality and Healer heal them, Costar copies their boosts, and Receiver and Symbiosis work with them.
- Imprison doesn't block teammates' moves, and Follow Me doesn't take the support moves they aim at each other.

### 2.14.7: Pressing Submit with nothing typed
- In Team Raid, pressing Submit on an empty box left the card on "Submitted!" with nowhere to type. Now the box comes right back with
  "Type an answer first, or press Skip." Same for Team Meteor and Fullscreen. The clock keeps running, and it doesn't count as an answer.

### 2.14.6: Units in typed answers
- Team Raid's FAMAT questions ignore a unit after your number: `4%`, `90°`, `$12` and `12 sq in` count as 4, 90, 12 and 12. Before, `4%` was
  marked wrong when the answer was 4. If the answer is 0.04, `4%` is right too.
- MATHCOUNTS and AIME answers ignore a stray `%`, `$` or `°` the same way.
- FAMAT Team answers over a million have to be exact. Being off by 1 could still count as right.

### 2.14.5: Ditto copies the raid boss
- In Team Raid, Ditto's Imposter always transforms into the boss's Pokémon. For two of the three players it used to copy a teammate's.

### 2.14.4: Better battles in the README
- New recordings for 1v1, Skills, Blitz and Team Raid, with knockouts, a Tera, Team Meteor and the new Blitz priority numbers.

### 2.14.3: Up to +180 priority in Blitz
- In Blitz, a right answer gives your move priority, from how hard the problem is for you and how fast you were: difficulty (Easy 1 to Very
  hard 4) × seconds left × seconds left ÷ 45. A Medium one in 20 seconds is **+28**. A Very hard one in under a second is **+180**, the most there is.
- Everyone who's right gets their own number, even if the opponent missed. It replaces the +1 for the faster of two right answers.
- The box next to the answer shows the priority your move gets if you're right now, counting down. Only you see it, on the card and in Fullscreen.
- In Blitz, Dazzling, Queenly Majesty and Armor Tail don't block priority moves anymore. The opponent's moves get **-5 priority** instead.
- More in [Blitz](docs/modes.md#blitz).

### 2.14.2: No Psychic Terrain in Blitz
- The move Psychic Terrain and the ability Psychic Surge are banned in Blitz, in every format you can play it in. Bring one on your own team
  and the message says what to take off.
- Random teams in Blitz never have them. Mr. Commuting's don't either, so his Tera Rabsca sits Blitz out.
- 1v1 Battle, Skills and Team Raid still have both.

### 2.14.1: Commands you can copy and paste
- [Quick start](README.md#quick-start) has the real repo address, one command per line, and a block of its own for Windows PowerShell.
- The commands and settings in [AMC-QUIZ.md](AMC-QUIZ.md) are in proper code blocks too.
- The Choice items rework is off the [Future Updates](README.md#future-updates) list. Choice items stay as they are.

### 2.14.0: Battles survive restarts
- Restarting the server doesn't end battles anymore. They're saved when it stops and are back when it starts, in every mode: 1v1, Skills, Blitz,
  Team Raid, and against Mr. Commuting. Your open question, the clocks, the ratings and the review all carry on.
- **It waits for you**: the battle stays paused until everyone who was there is back, or for 2 minutes at most, and no clocks run until then.
- A question you had open gets at least 15 seconds, and doesn't change your math rating, since you had the restart to think about it.
- A battle that can't come back is dropped, and you get a message about it. It doesn't count as a win or a loss. See
  [Restarts](docs/playing.md#restarts) for when that happens.
- Refreshing the page during a 1v1 question used to lose the question card. Now it shows again, with the time that's left.

### 2.13.2: The README is split up
- The README was over 1,400 lines, so most of it has moved into files of its own, with the same wording: this update list, the
  [UX changes](docs/ux-changes.md), and guides in [`docs/`](docs) for playing, game modes, stats and ratings, and problem data and code.
- Each bot has a page: [Mr. Commuting](docs/bots/mr-commuting.md), [Jim Bot](docs/bots/jim-bot.md) and [Crackers](docs/bots/crackers.md).
- The README has a **Play now** button, and recordings of a battle in 1v1, Skills, Blitz and Team Raid.

### 2.13.1: Fast answers go first in Team Raid
- Team Raid has a **Game mode** menu for the host, on the `/amchome` card, the lobby card and the card in the battle. **Standard** is how raids
  worked until now, and stays the default.
- **Speed Priority**: a right answer in time for 2x damage (25 seconds, or 40 on MATHCOUNTS) also gives your move **+1 priority** that turn, so
  you can go before a faster boss. All three of you can get it in the same turn, bots included. The damage is the same as in Standard.
- If the host sets their own time for the raid, the limit scales with it, like the damage limits do.
- The question card reminds you of the time limit, and the battle log says who got the priority. `/raid mode speed` works too.
- Game Modes is off the [Future Updates](README.md#future-updates) list.

### 2.13.0: Time warning, and your own time
- **Time warning**: the clock under a problem flashes red when 10 seconds are left. The new **Time warning** menu on the `/amchome` card
  changes that to 5 to 60 seconds, or turns it off, and so does `/quizwarning`.
- **Your own time**: the new **Time** menu, or `/quiztime`, sets a multiplier or a limit for your problems from your next battle. Your
  opponent sees it. In a Team Raid the host's is for the whole party. Ranked battles, tournaments and Blitz keep the normal time.
- Problems you had extra time for don't change your math rating.
- The **Fullscreen** tab's clock is live, and it has one on typed problems too.

### 2.12.54: Your multiplier in Skills, and tidier A to E cards
- On the [UX changes](docs/ux-changes.md#21254-your-multiplier-in-skills-and-tidier-a-to-e-cards) page.

### 2.12.53: Skills questions in their difficulty's color
- On the [UX changes](docs/ux-changes.md#21253-skills-questions-in-their-difficultys-color) page.

### 2.12.52: Colors in the Skills table
- On the [UX changes](docs/ux-changes.md#21252-colors-in-the-skills-table) page.

### 2.12.51: Simpler answer card
- On the [UX changes](docs/ux-changes.md#21251-simpler-answer-card) page.

### 2.12.50: Clearer raid log and a steadier Fullscreen tab
- On the [UX changes](docs/ux-changes.md#21250-clearer-raid-log-and-a-steadier-fullscreen-tab) page.

### 2.12.49: Your multiplier next to the answer box
- On the [UX changes](docs/ux-changes.md#21249-your-multiplier-next-to-the-answer-box) page.

### 2.12.48: Raid bests worth bragging about
- On the [UX changes](docs/ux-changes.md#21248-raid-bests-worth-bragging-about) page.

### 2.12.47: Answer box and buttons line up
- On the [UX changes](docs/ux-changes.md#21247-answer-box-and-buttons-line-up) page.

### 2.12.46: Cleaner problem pictures
- Fixed 165 **Team Raid** pictures that were cut off, showed a cover sheet or held pieces of another question, and
  added 19 questions that were missed before.
- Took out 58 Team Raid questions nobody could answer, mostly because their equations are missing in the original
  test file. There are 2,172 now.
- **2005 AMC 10A #25** is one short picture instead of two giant pages.
- The new pictures come in `problem-pictures-2.12.46.zip`, which goes into `data/`.

### 2.12.45: Readable report notices
- On the [UX changes](docs/ux-changes.md#21245-readable-report-notices) page.

### 2.12.44: Faster answers go first in Blitz
- In **Blitz**, if you both answer right and both use a move, whoever answered faster gets **+1 priority** that turn. The battle log shows both
  times once the turn starts, and your priority number counts it.
- Your time starts when your problem shows up. Switching doesn't race, and one right answer against a miss gets no bonus.
- Mr. Commuting races too: about 25 to 43 seconds on Easy, 16 to 34 on Normal and 9 to 25 on Hard.

### 2.12.43: Nicknames for Mr. Commuting's aces
- His signature Pokémon have new nicknames: Rabsca is **Daily Grind**, Orbeetle is **Heavy Burden** (it was EventHorizon) and
  Heracross is **Rush Hour**. His Serperior is **Peter Principal**. His lines about them use the new names.

### 2.12.42: Priority number in Blitz
- On the [UX changes](docs/ux-changes.md#21242-priority-number-in-blitz) page.

### 2.12.41: Multiplier counter
- On the [UX changes](docs/ux-changes.md#21241-multiplier-counter) page.

### 2.12.40: Blitz keeps answers secret
- In **Blitz**, a wrong or skipped answer and the boost it gives show up when the turn starts, not while your opponent is still picking.
  Before, they could see it and change their move. You still see your own result right away.
- Mr. Commuting's answers wait too, and only you see your own countdown.

### 2.12.39: Bigger Team Meteor
- **Team Meteor** lasts 30 seconds instead of 15.
- Its card has a purple outline and a big purple **TEAM METEOR!** banner, on the Fullscreen tab too. The damage for 1, 2 or 3 right
  is on its own line.

### 2.12.38: Team Raid card matches the AIME card
- On the [UX changes](docs/ux-changes.md#21238-team-raid-card-matches-the-aime-card) page.

### 2.12.37: One bar for All, Missed and Right
- On the [UX changes](docs/ux-changes.md#21237-one-bar-for-all-missed-and-right) page.

### 2.12.36: Teal and coral Study page
- On the [UX changes](docs/ux-changes.md#21236-teal-and-coral-study-page) page.

### 2.12.35: Red and yellow Study page
- On the [UX changes](docs/ux-changes.md#21235-red-and-yellow-study-page) page.

### 2.12.34: Smaller Skip
- On the [UX changes](docs/ux-changes.md#21234-smaller-skip) page.

### 2.12.33: Clearer Study page
- On the [UX changes](docs/ux-changes.md#21233-clearer-study-page) page.

### 2.12.32: Matching boxes in My stats
- On the [UX changes](docs/ux-changes.md#21232-matching-boxes-in-my-stats) page.

### 2.12.31: Tidier card header
- On the [UX changes](docs/ux-changes.md#21231-tidier-card-header) page.

### 2.12.30: Thinner lines on the card
- On the [UX changes](docs/ux-changes.md#21230-thinner-lines-on-the-card) page.

### 2.12.29: Skip is harder to hit by accident
- On the [UX changes](docs/ux-changes.md#21229-skip-is-harder-to-hit-by-accident) page.

### 2.12.28: Fullscreen and Report match
- On the [UX changes](docs/ux-changes.md#21228-fullscreen-and-report-match) page.

### 2.12.27: Bigger answer buttons
- On the [UX changes](docs/ux-changes.md#21227-bigger-answer-buttons) page.

### 2.12.26: Clearer part callout in raids
- On the [UX changes](docs/ux-changes.md#21226-clearer-part-callout-in-raids) page.

### 2.12.25: Steadier raid test
- Nothing changes in the game. The automated MATHCOUNTS Team Raid test failed about half the time, because it used random teams and the
  boss often knocked someone out on turn 1. It uses fixed teams now.

### 2.12.24: Show problem works in the feedback list
- On the [UX changes](docs/ux-changes.md#21224-show-problem-works-in-the-feedback-list) page.

### 2.12.23: Space above the slider
- On the [UX changes](docs/ux-changes.md#21223-space-above-the-slider) page.

### 2.12.22: Skills and Blitz in any format
- **Skills** and **Blitz** have the same **Format & team** menu as 1v1 Battle. Random Battle is still the default. With **Your own team**, you
  pick any format in Showdown's window, so you can play Skills in Ubers or Blitz in Doubles OU, against people, friends or Mr. Commuting.
- Searches in the new combinations aren't ranked. Your answers still count toward your math rating.
- **More formats** for Mr. Commuting is on the Skills and Blitz tabs too.

### 2.12.21: Simpler lists on the card
- On the [UX changes](docs/ux-changes.md#21221-simpler-lists-on-the-card) page.

### 2.12.20: Problems menu on Team Raid
- On the [UX changes](docs/ux-changes.md#21220-problems-menu-on-team-raid) page.

### 2.12.19: One Format & team menu
- On the [UX changes](docs/ux-changes.md#21219-one-format--team-menu) page.

### 2.12.18: Setup guide catch-up
- [AMC-QUIZ.md](AMC-QUIZ.md), the guide to running and changing the server, has the settings, commands and files it was missing.

### 2.12.17: README catch-up
- New [Your setup card](docs/playing.md#your-setup-card) section: every mode, menu and start button on the card in one place.
- [Play it](README.md) and [Team Raid](docs/modes.md#team-raid) say how to start from the card, and that the first press of **Battle!** brings the card up.
- Filled in what was missing: 2 settings in [Quick start](README.md#quick-start), and 6 files in [What the mod changes](docs/hosting.md#what-the-mod-changes).

### 2.12.16: Cancel a search from the card
- On the [UX changes](docs/ux-changes.md#21216-cancel-a-search-from-the-card) page.

### 2.12.15: Sharp text on blue buttons
- On the [UX changes](docs/ux-changes.md#21215-sharp-text-on-blue-buttons) page.

### 2.12.14: One Problems button
- On the [UX changes](docs/ux-changes.md#21214-one-problems-button) page.

### 2.12.13: Clearer lines on the card
- On the [UX changes](docs/ux-changes.md#21213-clearer-lines-on-the-card) page.

### 2.12.12: Problems is a dropdown
- On the [UX changes](docs/ux-changes.md#21212-problems-is-a-dropdown) page.

### 2.12.11: The format and team menu is in one spot
- On the [UX changes](docs/ux-changes.md#21211-the-format-and-team-menu-is-in-one-spot) page.

### 2.12.10: Invite from active on every tab
- On the [UX changes](docs/ux-changes.md#21210-invite-from-active-on-every-tab) page.

### 2.12.9: Moves work with Showdown's new client
- Showdown's client can now add a code after the turn number when you pick a move. The server refused those moves with "Sorry, too
  late to make a different move". It now ignores the code. A pick for an earlier turn is still refused.

### 2.12.8: A welcome for new players
- On the [UX changes](docs/ux-changes.md#2128-a-welcome-for-new-players) page.

### 2.12.7: Clear start buttons
- On the [UX changes](docs/ux-changes.md#2127-clear-start-buttons) page.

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
- New [Ratings](docs/stats.md#ratings) and [Blitz](docs/modes.md#blitz) sections, and the update list has 2.0.0 and 2.0.1, which were missing.
- Everything planned for 2.0.0 is in the game, so those plans are gone from [Future Updates](README.md#future-updates).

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
- On the [UX changes](docs/ux-changes.md#2101-same-layout-on-every-tab) page.

### 2.10.0: Ranks and a leaderboard
- **Ranks:** your math rating and your battle rating each have a rank: Sunkern, Luvdisc, Magikarp, Psyduck, Slowpoke, Porygon,
  Gyarados, Dragonite, Mewtwo, Arceus, and Incineroar at 2500. You're Unown until you've played 30 rated questions, or 10 ranked battles.
- **Leaderboard:** `/leaderboard`, or the **🏆 Ranks** button on the setup card, has everyone in order, by math or battle rating.
- The end of a battle says when you rank up or down. Ranks are also in **My stats** and `/rating`.

### 2.9.1: My stats looks like Showdown
- On the [UX changes](docs/ux-changes.md#291-my-stats-looks-like-showdown) page.

### 2.9.0: AIME
- **Study** now has every AIME problem from 1983 to 2026, 1,065 of them, with no clock. Practice all of them, or only #1-5, #6-10 or
  #11-15. Each one links to its AoPS solution.
- **AIME** is also a question set for battles, off unless you pick it: `/quizlevel aime`, or **AIME #1-5** on any difficulty menu. It
  only uses #1 to #5, with 3 minutes for #1 up to 4 minutes for #5.
- You type the answer, a whole number from 0 to 999.
- New download: `aime-data.zip`, which goes in `data/aime/` (see [Installing the data zips](docs/hosting.md#installing-the-data-zips)).

### 2.8.0: Player stats
- **Stats** is a new first page in the **My stats** tab: your ratings, a chart of your math rating, how often you're right and your
  usual time for each set, and how the last 7 and 30 days compare. It already includes every answer saved so far.
- After a battle the tab still opens on that battle's questions. See [My stats](docs/stats.md#my-stats).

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
- On the [UX changes](docs/ux-changes.md#245-bigger-part-label-in-raids) page.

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
- On the [UX changes](docs/ux-changes.md#234-version-link-closes-its-box) page.

### 2.3.3: MATHCOUNTS Team button
- On the [UX changes](docs/ux-changes.md#233-mathcounts-team-button) page.

### 2.3.2: Cleaner setup card
- On the [UX changes](docs/ux-changes.md#232-cleaner-setup-card) page.

### 2.3.1: Tidier setup card
- On the [UX changes](docs/ux-changes.md#231-tidier-setup-card) page.

### 2.3.0: Skills
- New formats **[Gen 9] AMC Random Skills** and **[Gen 9] AMC Skills**, and a **Skills** tab on the `/amchome` card: the harder a
  question is for your math rating, the more damage a right answer does (1.25x to 2.5x) and the less a miss costs.
- Missing an easier one gives you a weaker random move and heals your opponent. See [Skills](docs/modes.md#skills) for the numbers.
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
- The end of a battle shows how far your math rating moved. See [Ratings](docs/stats.md#ratings).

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
- On the [UX changes](docs/ux-changes.md#1424-start-raid-row-stays-on-the-card) page.

### 1.4.23: Random or chosen raid teams
- A **Teams** toggle on the Team Raid card and the host's lobby card: Random teams (default) or Chosen teams, where each
  player picks one of their own when they join. The raid starts once all 3 have picked, and Raid again keeps the teams.
- **[Gen 9] AMC Team Raid** is now double restricted: bring up to 6 Pokémon with at most 2 restricted legendaries, then
  pick the 3 to bring in.
- The boss gets 10% more HP for each restricted legendary the party brings in, random teams included.

### 1.4.22: Invite list only after you start a raid
- On the [UX changes](docs/ux-changes.md#1422-invite-list-only-after-you-start-a-raid) page.

### 1.4.21: Invite from active players
- On the [UX changes](docs/ux-changes.md#1421-invite-from-active-players) page.

### 1.4.20: Each ? opens only its own rules
- On the [UX changes](docs/ux-changes.md#1420-each--opens-only-its-own-rules) page.

### 1.4.19: Rules move into ? tooltips
- On the [UX changes](docs/ux-changes.md#1419-rules-move-into--tooltips) page.

### 1.4.18: Tidy the Mr. Commuting row
- On the [UX changes](docs/ux-changes.md#1418-tidy-the-mr-commuting-row) page.

### 1.4.17: 2.0.0 plans in the README
- A 2.0.0 section under [Future Updates](README.md#future-updates).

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
  answer key, with **Mark done**. Saved in `logs/feedback.jsonl`. See [Feedback](docs/playing.md#feedback).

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
  Cap`); `Dunce Hat` works as another name for it (see [Dunce Cap](docs/modes.md#dunce-cap)).
- Mr. Commuting now has the Bug Catcher trainer avatar, in battle and on his user card.
- Easter egg: a Pokémon with **Contrary** holding Dunce Cap gets the stat *raised* instead, with "Serperior's Dunce Cap
  activated! Wait—Contrary turned its confusion into confidence!"
- Server only: no new data, no config changes.

### 1.4.7: Mr. Commuting plays any format
- The bot is now called **Mr. Commuting**, and he plays **any two-player format**, singles or doubles:
  `/quizbot gen9randomdoublesbattle`, a format box on the `/amchome` card, or `/challenge Mr. Commuting, gen9ou` with
  your own team. For bring-your-own-team formats he builds a legal team (see [Mr. Commuting](docs/bots/mr-commuting.md#mr-commuting)).
- **Signature Pokémon**, one at random every battle, in any format: Tera Rabsca, G-Max Orbeetle (new ability Orbital
  Command, buffed G-Max Gravitas) or Ubers Mega Heracross, with custom stats, and the rest of his team built from each
  one's partner list.
- **Pick-4 / pick-3 formats**: at team preview he always brings his signature and picks the rest by matchup.
- In doubles he moves and targets with both Pokémon, and picks switch-ins for every fainted slot.
- New player item **Dunce Cap**: a wrong answer lowers your own Pokémon instead of boosting the opponent's (see
  [Dunce Cap](docs/modes.md#dunce-cap)).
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
- On the [UX changes](docs/ux-changes.md#144-one-version-box-at-a-time) page.

### 1.4.3: See which update is running
- On the [UX changes](docs/ux-changes.md#143-see-which-update-is-running) page.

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
  `/quizbot easy|normal|hard`, or **Play vs. AMC Bot** on the `/amchome` card (renamed Mr. Commuting in 1.4.7, see [Mr. Commuting](docs/bots/mr-commuting.md#mr-commuting)).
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
- On the [UX changes](docs/ux-changes.md#1314-fullscreen-for-team-questions) page.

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
- On the [UX changes](docs/ux-changes.md#1311-click-to-pick-menus-everywhere) page.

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
- On the [UX changes](docs/ux-changes.md#138-cards-keep-what-you-picked) page.

### 1.3.7: The raid competition picker works
- On the [UX changes](docs/ux-changes.md#137-the-raid-competition-picker-works) page.

### 1.3.6: Almost twice the Team Raid questions
- **2,045 FAMAT Team questions** (up from 1,104): the answer-key reader now finds final answers written on a question's
  line of a worked solution ("2. 76--- ..."), answers with roots and pi (`5√2`, `3025π`), answers given two ways
  (`2.25 or 9/4`, both accepted), "A. 72" style parts and "The answer is ..." lines.
- When two key documents for a test disagree on an answer, the question is still left out rather than risk a wrong key.
- A crop that held a second copy of its question is now cut at the copy instead of being dropped.
- Get the new `famat-team-data.zip`.

### 1.3.5: Menus on the welcome card
- On the [UX changes](docs/ux-changes.md#135-menus-on-the-welcome-card) page.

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
- On the [UX changes](docs/ux-changes.md#131-a-new-welcome-card) page.

### 1.3.0--beta (Team Famat): Team Raid
- **Team FAMAT is out in beta**: Team Raid, 3 players against a raid boss that attacks back, played with FAMAT Team
  questions. Each player answers their own part (A, B or C) to land their move, and part D is **Team Meteor**: all three
  get 15 seconds, and 1/2/3 right answers give the party 1.25x/1.5x/3x damage that turn. See [Team Raid](docs/modes.md#team-raid).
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
  (see [Timer](docs/playing.md#timer)). Late AMC problems finally get a fair amount of time.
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
