# UX changes

[Back to the README](../README.md)

How the game looks and works to use: the setup card, problem cards, buttons, menus and the Fullscreen tab. Newest first. Every other
update is in the [update list](../CHANGELOG.md).

### 2.15.1: Quests tab, and streaks next to names
- The streaks and challenges moved from the setup card, and from four boxes in **My stats**, to a **Quests** tab. Each challenge has a progress bar
  there, and the tab updates while you play. Its button is next to **Study** on the card.
- Names in a chat room's user list end with the solve streak, like 🔥𝟯.

### 2.15.0: Challenges and streaks on the card
- The setup card starts with your streaks and the challenges for today and this week. New players get them after their 3 steps.
- **My stats** has them in four boxes, and a **By topic** table. The **Study** page has a button for each topic you missed something in.

### 2.14.33: Settings behind a gear
- The setup card has a **⚙️** in its top right corner. **Time** and **Time warning** moved there from under the problems, with the new
  [**If you miss**](playing.md#if-you-miss) setting.
- The **Time** choices are in two rows: normal and the multipliers, then the fixed times.

### 2.14.16: Choosing a name
- Until you've picked a name, the setup card starts with how to get one: names are shared with all of Pokémon Showdown, so many are taken,
  and two words with some numbers usually work. It has an example and a **Choose name** button.

### 2.14.11: Tutorial catch-up
- The 3 steps on a new player's card fit the mode they've picked: what the mode is, where its problems or teams are picked, and
  the newer **Time** and **Invite from active** menus.
- The tip with your first problem says what a wrong answer and **Skip** do, since the problem card doesn't anymore. It's different in
  each mode: speed in **Blitz** and **Team Raid**, harder problems in **Skills**.
- `/tutorial` in a battle shows the tip for that battle's mode.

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

### 2.12.45: Readable report notices
- The message admins get for each problem report or feedback is a plain white box now, like the player's "Thanks!"
  box, with who reported what on one line, their note on the next and **Open the feedback list** below. The old blue
  box was hard to read in PM windows, and its button covered part of the text.

### 2.12.42: Priority number in Blitz
- In **Blitz**, you see your move's priority number when the turn starts, like **+1**, and what it's made of: the move, an ability like
  Prankster, or Grassy Terrain. It also says who goes first on a tie, with Trick Room and Quick Claw counted. Your opponent can't see it.

### 2.12.41: Multiplier counter
- In **Team Raid** and **Skills**, the battle log shows a multiplier under every hit, like **13.5x**, and what it's made of: the question,
  Team Meteor, Helping Hand, stat boosts, items, abilities, weather, STAB, type matchups and critical hits. It doesn't change any damage.
- Team Raid keeps the raid's best hit and names it at the end.
- In Skills, you don't see your opponent's items and abilities in it, and they don't see yours.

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

### 2.12.24: Show problem works in the feedback list
- **Show problem**, the Open / Done / All tabs, Refresh and **Back to the list** on `/feedbacklist` did nothing in the
  classic Showdown client: its page tabs ignore buttons that open another tab. They're links now, which both clients
  open. The same fix covers **Back to battle** on the Fullscreen tabs and the "this battle" answers page.

### 2.12.23: Space above the slider
- The lists on the card and in battles open a little lower, so their scrollbar doesn't touch the button above it.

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

### 2.10.1: Same layout on every tab
- **Start** has a button on every tab of the `/amchome` card. On **1v1 Battle**, **Find an opponent** searches for a Random Battle.
  The formats for playing a friend moved into the `?` after the mode buttons.
- **Problems** looks the same on every tab, with the count in the label, like `Problems (1133):`. Team Raid has it at the top too.
- MATHCOUNTS Target is just **MATHCOUNTS** on the card, and AIME #1-5 is **AIME**, so the problem buttons stay on one line.
- **Solo vs. Mr. Commuting** has the difficulty on one row and the buttons that start a battle on the next.
- The room intro no longer shows above the card in rooms that open it when you join.

### 2.9.1: My stats looks like Showdown
- The **My stats** tab uses Showdown's own look: your trainer and name color at the top, ladder tables, HP bars for how often
  you're right, tags like the status ones, and a Pokémon for each question set. It follows light and dark mode.

### 2.4.5: Bigger part label in raids
- **"Only part A counts for you."** on a raid question is now big and next to the answer box, instead of in the small print.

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

### 1.4.24: Start Raid row stays on the card
- With a raid open, the Start row on the Team Raid card shows how many players are in, with **Show raid card** and
  **Close raid**. It used to disappear.
- The card redraws itself when your raid opens, fills, starts or closes.
- New `/raid card` puts your raid's card back at the bottom of the chat.
- The `?` with the rules is now at the right end of the blue Current bar.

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

### 1.3.14: Fullscreen for Team questions
- Raid questions and Team Meteor now have a **Fullscreen** button, like the AMC and FAMAT Individual problem cards. It
  opens a wide tab with a big question, a big answer box and Skip, the round clock, and who the party is waiting on.
- The tab follows the round by itself: your part, then Team Meteor, then "waiting for your teammates", then the next
  round's part. Pick your move in the battle as usual.

### 1.3.11: Click-to-pick menus everywhere
- **No more Go and Apply buttons**: the FAMAT Division and Test menus and the Team Raid Division, Competition and Year
  menus on the `/amchome` card, and the level, division and test menus on the battle setup card and every problem
  card, now work like the raid menus from 1.3.10. Open one, click a choice, and it applies at once; the card redraws
  showing your pick.
- No more "Submitted!" box replacing a card after you pick something.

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

### 1.3.5: Menus on the welcome card
- The FAMAT Division and Test on the `/amchome` card became menus instead of two rows of buttons.
- The Team Raid view got a **Question set for the whole party** section with Division, Competition and Year. Hosting a
  lobby, it applies to the lobby at once; in someone else's lobby the card shows the host's set and a Leave button.

### 1.3.1: A new welcome card
- **`/amchome`** (or `/amc`): one card, sent to everyone who joins the lobby, with a 1v1 Battle / Team Raid toggle, the
  level and FAMAT pickers (only shown in FAMAT), clickable raid commands (Start Raid, Invite, Join, Leave), and Rules
  and Commands views with a Back button. Clicks redraw the same card instead of posting chat lines, and a status bar
  shows what's in effect.
