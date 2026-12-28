# Test scripts

Scripts that were written to try things out while building the quiz, raid and card updates. They print numbers or save
pictures for a person to look at, and almost none of them pass or fail by themselves. The automated tests are in
`test/server`, and `npm test` doesn't run anything in this folder.

**Only run these on your own computer, never on the Pi.** Many play battles, which adds made-up answers to the logs of
the server they use. `rank-tiers/seed-players.js` and `run.js --seed` replace the answer and ranked logs: the old ones
are renamed to `.bak`, not deleted.

## Running one

Run `node build` first, then:

| Kind | How |
| --- | --- |
| no mark | `node test/scripts/<folder>/<script>.js` |
| **P** | the same, but needs [Playwright](https://playwright.dev) with Chromium, and `node test/scripts/download-client.js` once |
| **S** | needs a test server and usually Playwright: `node test/scripts/run.js <folder>/<script>` starts one, runs the script and stops it |
| **M** | `npx mocha --no-config --exit test/main.js test/scripts/<folder>/<script>.js` |

`run.js` starts the server with `--no-security`, so that scripts can take any name without a password. Add `--seed` for
420 made-up answers by "Tester" (for `stats-study`). Pictures go to `amc-scripts/<folder>` in your temp folder.
The question data has to be in `data/famat`, `data/mathcounts` and `data/aime` for the scripts that use real questions.

**Stops partway** means that the script no longer matches the site as of Update 2.12.54, usually because a button moved.

## Scripts

| Script | Kind | What it does |
| --- | --- | --- |
| `answer-buttons/typed-cards` | P | Typed-answer cards at 5 widths: positions of the box, Submit and Skip |
| `answer-buttons/card-layout` | P | A to E, typed and battle-start cards: button positions and sideways scrolling |
| `answer-buttons/button-heights` | P | Heights of the buttons that sit side by side |
| `answer-buttons/sanitizer-css` | P | Which CSS Showdown's sanitizer keeps |
| `battle-counters/counter-accuracy` | | The multiplier counter against the real damage. `<format> <first seed> <stop before>`, such as `gen9amcrandomskills 1 20` |
| `battle-counters/skills-preview-leaks` | | 25 Skills battles: prints LEAK if a preview gives away an item or ability |
| `battle-counters/raid-preview` | | Raid move previews for one setup, and how long they take |
| `battle-counters/raid-counter-shot`, `raid-card-shot`, `skills-card-shot` | P | Pictures of the counter lines and the cards |
| `blitz/grade-answers` | | About 90 typed answers with the result each should get. Prints FAIL for a mismatch. Needs the 2024 MATHCOUNTS data |
| `blitz/check-problems` | | Goes through all the MATHCOUNTS data: pictures, solutions, difficulties and answers |
| `blitz/bot-battle` | S | Plays Blitz against Mr. Commuting. Needs only the 2024 data. Known bug: it can stall on a forced switch |
| `blitz/full-run`, `blitz/screenshots` | S | Two players in Blitz. Stops partway |
| `chosen-teams/chosen-teams-ui` | S | Two players with their own teams. Stops partway |
| `commuting-dialogue/live-quiz` | M | Plays Mr. Commuting and prints the log with his lines |
| `commuting-dialogue/live-signatures` | M | Battles with each signature Pokemon: entrances, power-ups and lines |
| `commuting-dialogue/team-frequency` | M | How often Serperior is on his teams. Set `F` to the formats, such as `F=gen9ou` |
| `elo-ranked/glickman-example` | | Glickman's worked example: should print `1464.05 151.52 0.06000` |
| `elo-ranked/ratings-speed` | | Times rating 100,000 answers |
| `onboarding/make-sample-amc-data.py` | | Makes 25 made-up AMC problems in the folder you give it. Needs Python and Pillow |
| `onboarding/walkthrough` | S | A new player's first visit, from the guest card to the tutorial. The name in it has to be new to the server |
| `onboarding/modes` | S | Pictures of a new player's card and first-problem tip in all four modes. Needs AMC, MATHCOUNTS and FAMAT Team data |
| `quiz-bot/dunce-cap`, `dunce-cap-formats` | | What Dunce Cap does, and which formats refuse it |
| `quiz-bot/champions-sets`, `champions-team-size` | | Champions sets and team size rules |
| `quiz-bot/bot-teams` | | A team for Mr. Commuting in 7 formats |
| `quiz-bot/bot-battle` | | A whole battle against him: `<format> <Rabsca, Orbeetle or Heracross>` |
| `quiz-bot/warm-up-sim` | | How often a beginner beats Mr. Commuting on Normal, on Easy, in each warm-up battle, or on Auto at the ratings you give it (`1500/1900` = math/battle). `200` battles for each number |
| `quiz-bot/avatar` | S | Prints his avatar |
| `raid-bots/raid-sim`, `raid-sim-chat`, `raid-sim-healing` | | Whole raids: wins, turns, moves, chat lines and healing. `bots 60`, and `v` after it prints a battle |
| `raid-bots/teammate-moves`, `support-targets` | | What the teammate AI picks, and which targets support moves accept |
| `raid-bots/boss-residual`, `boss-recoil`, `boss-destiny-bond` | | What those effects do to the boss |
| `raid-bots/list-sets`, `can-learn`, `validate-teams` | | The bots' sets, and whether they're legal |
| `raid-bots/server-raid`, then `card-shot` | S, P | Starts a raid with Jim Bot and saves the cards, then takes pictures of them |
| `raid-part-label/part-label-shot` | P | Pictures of the raid question card |
| `raid-teams/setup-card` | S | One player: opens, closes and reopens a raid |
| `raid-teams/three-players` | S | Three players with their own teams, after `three-players old`. Stops partway |
| `rank-tiers/seed-players` | | Made-up players and ratings for the leaderboard. Needs the FAMAT Geometry data |
| `rank-tiers/rating-floor` | | How low a rating goes if you miss everything |
| `rank-tiers/leaderboard-shots`, `ranked-battle` | S | The leaderboard, My stats and the end of a ranked battle. The moves aren't accepted, so battles end by forfeit |
| `setup-card/tabs` | S | Every tab of the setup card: heights, split rows and overflow |
| `setup-card/two-players` | S | Two players look for a battle. Stops partway |
| `setup-card/version-box` | P | The version box goes away on an empty update |
| `setup-card/render-tabs`, then `shot-tabs` | P | Every tab without a server, checked at 4 widths |
| `setup-card/render-raid`, then `shot-raid` | P | The same for Team Raid with MATHCOUNTS |
| `skills-mode/balance-sim` | | Two AIs with a fixed chance of answering right: `.85:.6 500` |
| `skills-mode/live-battle` | S | A Skills battle against Mr. Commuting |
| `skills-mode/card-colors`, `table-compare`, `table-width` | P | The Skills cards and table. `table-compare` was for choosing between two versions |
| `start-battles/search-cancel` | S | Search and cancel, from the card and from Showdown's own button |
| `start-battles/card-tabs`, `invites` | S | The card's tabs and menus, and inviting a player. Both stop partway |
| `start-battles/connection-debug` | S | Why the client can't connect: errors, failed requests and the socket |
| `start-battles/custom-rules` | | Which formats refuse the Skills and Blitz timer rules |
| `stats-study/stats-pages`, `stats-boxes`, `question-filter`, `study-page`, `report-question` | S | My stats and Study, page by page. Use `--seed` |
| `stats-study/study-round`, `after-battle` | S | A Study round, and My stats after a battle. Both stop partway |
