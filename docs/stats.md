# Stats, ratings and ranks

[Back to the README](../README.md)

- [My stats](#my-stats)
- [Challenges](#challenges)
- [Streaks](#streaks)
- [Ratings](#ratings)
- [Ranks](#ranks)

## My stats

`/mystats`, or the **📊 My stats** button on the `/amchome` card, opens a tab with how you've been doing and every question
you've answered in a battle or a Team Raid, right or wrong. Only you can see yours.

- **Stats** comes first: your math and battle ratings, how often you're right, how many you still have missed, and a chart of your
  math rating over your last 200 rated questions. Below that is how often you're right and your usual time, for each set (AMC split
  into 8, 10 and 12, and FAMAT into its divisions) and for the last 7 days, the last 30 days and all time. Skips and timeouts
  count as not right. Study mode is counted on its own, since it's repeats and practice.
- **By topic**, on the same page, is how often you're right in each topic, best first, with your best one and the one to work on (once you have
  5 answers in at least two). FAMAT goes by division, with Algebra I and II together. MATHCOUNTS and AIME problems were sorted by the words in
  them, so some are in the wrong topic. AMC and FAMAT Theta problems aren't sorted.
- **After a battle** the tab opens by itself a few seconds later, with that battle's questions, and the first few you missed
  already showing their solutions. It stays away if you've already started another battle or left this one. Turn it off at
  the bottom of the tab (or `/mystats auto off`); the battle chat always has a button for it too.
- **All questions** lists everything, 25 at a time, newest first. Narrow it to **Missed** or **Right**, and to one set: AMC, FAMAT,
  MATHCOUNTS Target, AIME, MATHCOUNTS Blitz or Team Raid. **Show** opens the picture and the worked solution.
- **Missed** (`/missed` goes straight there) means wrong, skipped or out of time. A question leaves it once you get it right.
- **Study** (`/study`, or **📖 Study** on the card) asks the questions you missed again, one at a time and in random order. Pick one
  set, one topic (`/study geometry`) or everything. There's no clock, and it doesn't change your ratings. You see the solution after each answer; get one right and
  it's off your Missed list. **Study these** on the Missed list starts with the set you're looking at.
- **Practice the AIME**, also under **Study** (or `/study aime`), has all 1,065 AIME problems from 1983 to 2026, whether you've seen them or
  not: all of them, #1-5, #6-10 or #11-15. You type a whole number from 0 to 999, and each answer links to its AoPS solution. A
  problem stops coming up once you get it right.
- It goes back to your first saved answer (Update 1.4.15). Guests don't have one, since guest names are reused.

## Challenges

The **Quests** tab has a challenge for today and one for this week, next to your streaks. Open it with **🎯 Quests** on the `/amchome` card or `/quests`.
Everyone gets the same ones. **Set it up** changes your setup card to the mode, problems and bot that the challenge is about.

- A new one comes up at midnight, and on Monday for the week, by the server's clock.
- What you've already done that day or week counts. Study mode doesn't.
- A win only counts with at least 3 right answers in the battle, so a friend who forfeits right away doesn't help.
- Guests don't get them.

To change the challenges, edit `DAILY` and `WEEKLY` in `server/quiz-goals.ts` and rebuild. Ones that need problems the server doesn't have are
left out.

## Streaks

- **Solve streak:** days in a row with at least one right answer, in any mode, Study mode too. You have until midnight to keep it. The milestones
  are 3, 7, 14, 30, 60, 100, 200 and 365 days.
- **Win streak:** 1v1 battles won in a row, against people or the bot, in any mode but Team Raid. A loss ends it. A tie, or a win with fewer than 3
  right answers, doesn't change it. Battles from before Update 2.15.0 weren't saved, so they don't count.
- **Next to names:** the user list of a chat room, like the Lobby, shows everyone's solve streak after their name (🔥𝟯). No streak, no flame.

## Ratings

`/rating` (or `/elo`) shows your two ratings, and `/rating name` shows someone else's. Both start at 1500 and run on Glicko-2, so
each one comes with a ± for how sure it is, and a `?` while it's still settling in.

- **Math rating**: goes up for right answers and down for misses, by how hard the question was for you. Skips, timeouts and answers
  too fast to have read the question (under 3 to 8 seconds, by how long it is) count as misses, except that skipping or running out of
  time on a switch question doesn't.
  A right answer that beats the question's expected time adds a small bonus, up to 6 points. The end of a battle shows how far yours moved.
- **Battle rating**: from ranked wins and losses only. Being good at Pokémon won't get you harder questions.
- **Your questions are picked near your math rating**, so you should get about 3 in 5 right, and about 9 in 10 of the ones for switching.
- **Every question has its own rating** too. If a strong player misses it, it goes up. If a weaker player gets it, it goes down.
  Speed never changes it, and guesses, too-fast answers, repeats and answers from players with fewer than 30 don't count.
- Team Raid and Study mode don't change any rating, and guests don't get one, since guest names are reused.

To pick questions at random instead, set `quizmatching` to `false` (see [Quick start](../README.md#quick-start)). The details are in
[AMC-QUIZ.md](../AMC-QUIZ.md#ratings).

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
- **Banning a name (admins only):** `/filter add namefilter, word` stops anyone from logging in with that word in their name, however it's
  spaced or capitalized. Names that already have it are left out of the leaderboard, the Ladder tab, `/rating` and `/rank`, but nothing is
  deleted. If somebody is online with one, `/forcerename name` makes them pick another. `/filter remove namefilter, word` takes it off,
  and `/noforcerename add name` lets one name through. The words are kept in `config/chat-plugins/chat-filter.json` on the server, not in git.
- **Setting a rating (admins only):** `/setrating sunkern` drops both of your ratings to 0. Any rank or number works, and
  `/setrating math, sunkern` or `/setrating battle, 1200` sets just one. It moves with your answers and battles from there, and your
  questions are picked near it. `/setrating off` brings your real rating back, with everything you played in between counted.
  Question ratings, your opponents' ratings, Skills and the raid bots go by the real one the whole time.

To swap a Pokémon or move a cutoff, change `RANKS` (or `PLACEMENT`, for how long you're Unown) at the top of `server/quiz-ranks.ts` and rebuild.
