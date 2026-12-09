# Contributing to AMC Showdown

Thanks for your interest in contributing! Whether you're reporting a wrong answer key, fixing a bad PDF crop, or helping build out new contest importers, help is welcome.

> Upstream Pokémon Showdown's original contribution guide (including its TypeScript comment standards) is kept in [CONTRIBUTING-showdown.md](CONTRIBUTING-showdown.md).

## Reporting Bugs & Wrong Answer Keys
* **Wrong Answer Keys / Bad Crops:** If a problem displays the wrong answer key, is cut off, or won't load, please open a GitHub Issue with the **contest, year, and problem number** (e.g., `2018 AMC 10A #14`).
* **Gameplay Bugs:** Include what move/item triggered the issue (especially involving Choice items, switching, or timers) and any console errors.

## Local Development Setup
1. Fork and clone the repository, then install dependencies:
   ```bash
   npm install
   cp config/config-example.js config/config.js
   ```
2. Follow the steps in [AMC-QUIZ.md](AMC-QUIZ.md) to generate your local problem bank from the Toomates compendium PDFs.
3. Start the local server without login security:
   ```bash
   node pokemon-showdown start --no-security
   ```
4. Open `https://pokemonshowdown.com` in two browser windows to test battles.

## Where to Contribute
Before starting work on a large feature (such as a new game mode or UI overhaul), please open an Issue to discuss the approach first. High-priority areas include:
* **Contest Importers (`tools/amc-importer/`):** Scripts to parse and crop MATHCOUNTS, FAMAT, or AIME problem sets, or recover missing AMC 10 years.
* **Quiz Engine (`server/quiz-gate.ts`, `server/room-battle.ts`):** Difficulty-based timer scaling, Choice item edge cases, and pre-match settings.
* **Tests:** Run existing unit tests with `npm test`. If you modify quiz parsing or battle-stream hooks, please verify that standard Showdown tests still pass.

## Code Style & License
* Follow upstream Pokémon Showdown's comment conventions (self-documenting variable names, JSDoc `/** ... */` comments where needed—see `CONTRIBUTING-showdown.md`).
* All submitted code must be **MIT licensed**, matching the project's `LICENSE` file. Do not commit copyrighted MAA problem text or images directly into pull requests.
