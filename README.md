# AMC Showdown

**Pokémon Showdown, but every move has to be earned by solving a real contest math problem.**

[![Play now](docs/images/play-now.svg)](https://amc-showdown.tech)

![Pikachu knocks out Gyarados, then Terastallizes and knocks out Garchomp](docs/images/1v1.gif)

It's live at **[amc-showdown.tech](https://amc-showdown.tech)**. Nothing to install: pick a name, press the green button to play a person or the
purple one to play a bot. A turn goes like this:

1. Pick a move, and a real contest problem shows up.
2. Get it right, and your move goes through.
3. Get it wrong, and a random move comes out instead, and your opponent gets a stat boost for your trouble.

It started as a dumb idea and turned into a surprisingly good way to practice contest math.

**Current version: 2.15.2** (Team Raid is still in beta; see [Updates](CHANGELOG.md))

## What you get

The problems are real ones from the AMC 8, 10 and 12, the AIME, MATHCOUNTS and FAMAT, shown as pictures so the math looks the way it was printed.
Everyone picks their own set, so your friend on AMC 8 can battle you on AMC 12 and nobody has to pretend it's fair.

If plain 1v1 gets old, there are [three more modes](docs/modes.md). In Skills, harder questions hit harder. In Blitz, you get 45 seconds, and
answering fast lets you move first. In Team Raid, three of you do FAMAT Team questions while a boss with 5x HP hits back.

Nobody online? [Mr. Commuting](docs/bots/mr-commuting.md) always is. He plays by the same rules, goes easy on you for your first four battles, and
after that he keeps up with your rating. He also talks.

> I had dreams once. Now I have a 7:42 train.

[Jim Bot](docs/bots/jim-bot.md) ("Syntax error. Pressing a random button.") and [Crackers](docs/bots/crackers.md) ("I counted that on my
gingerbread fingers...") fill the empty seats in a raid.

You get [two ratings](docs/stats.md#ratings), one for math and one for battling, so being good at Pokémon won't get you harder questions.
Your problems are picked near your math rating, and each rating has a [rank](docs/stats.md#ranks), from Sunkern to Incineroar.

After a battle you see every problem you got and its answer, with a worked solution if there is one. The ones you missed wait for you in
[Study mode](docs/stats.md#my-stats), with no clock and no opponent.

There's a [new challenge](docs/stats.md#challenges) every day and every week, and a [streak](docs/stats.md#streaks) next to your name for
everyone to see, which goes away the first day you don't get one right.

## Everything else

The details are on their own pages, so this one doesn't turn into a manual again.

- [Playing](docs/playing.md): the full rules of a turn, the problem sets, the timer, your settings and every command
- [Game modes](docs/modes.md): Skills, Blitz and Team Raid, with GIFs, and an item called Dunce Cap
- [Stats, ratings and ranks](docs/stats.md): also challenges, streaks and the leaderboard
- The bots: [Mr. Commuting](docs/bots/mr-commuting.md), [Jim Bot](docs/bots/jim-bot.md) and [Crackers](docs/bots/crackers.md), with every line they say
- [Updates](CHANGELOG.md) and [UX changes](docs/ux-changes.md): what changed, and when
- [Problem data and code](docs/hosting.md) and [AMC-QUIZ.md](AMC-QUIZ.md): for running your own server or changing this one

## Quick start

Only if you want to run your own server. You need Node.js 22.18 or newer. This works in PowerShell too:

```bash
git clone https://github.com/jaikrip001-cmd/amc-showdown.git
cd amc-showdown
npm install
cp config/config-example.js config/config.js
```

Add the [problem data](docs/hosting.md#installing-the-data-zips), which isn't in the repo because it isn't mine. Without it the server still
runs, but every move is free. Then start it:

```bash
node pokemon-showdown start --no-security
```

Open `https://play.pokemonshowdown.com/~~localhost:8000`, challenge a second window, and pick a move. Never use `--no-security` on a server other
people can reach, because it gives everyone admin rights. All the settings are [here](docs/hosting.md#settings).

## Future Updates

Updates that may come, organized from most to least likely
1. Importing Competitions, maybe, but likely not soon since it shouldn't be cumbersome but it also shouldn't be too complex
   currently not a priority.
2. UI Overhaul, although favorable, insanely annoying to pull off since it would require me to fully separate from the client
   so don't be surprised if it never comes. It would also allow a true click-the-question-to-fill-the-screen mode, since
   the current Fullscreen tab is a workaround within the official client.

## Known gaps

Not every problem is right, and FAMAT is the shakiest. Scripts cut about 20,300 FAMAT Individual problems out of PDFs, nobody has checked them
all by eye, and around 700 of the pictures look cut off or show a bit of the next question. Some FAMAT Team answers may be wrong too. One said
2563 when it meant 256/3. That one's fixed, and so are the 12 others like it, but I could only check the typed answer keys, not the scanned ones.

Some years are missing, and it's not because they're cursed. AMC 10 for 2015, 2016 and 2019 is gone, and 2014A, 2017A and 2017B are only partly
there, because those pages are scans and my cropper had nothing to grab onto. That's roughly 170 problems. Fixing them by hand, one screenshot at
a time, was not gonna happen.

AMC 12 2025A #25 is left out on purpose, because the official key says none of its answer choices was correct.

If something looks wrong, press **🚩 Report** on it. That's a bug, not a feature. The full list, set by set, is [here](docs/hosting.md#known-gaps).

---

Unofficial fan project. Not affiliated with Nintendo, The Pokémon Company, Smogon, the MAA, or AoPS. Showdown's original README is kept as
[README-showdown.md](README-showdown.md).
