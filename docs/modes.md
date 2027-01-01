# Game modes

[Back to the README](../README.md)

- [Skills](#skills)
- [Blitz](#blitz)
- [Dunce Cap](#dunce-cap)
- [Team Raid](#team-raid)

The bots have their own pages: [Mr. Commuting](bots/mr-commuting.md), [Jim Bot](bots/jim-bot.md) and [Crackers](bots/crackers.md).

## Skills

A 1v1 format where the question matters more than the move. Every question is Easy, Medium, Hard or Very hard **for you**: how
likely you are to get it right, from your math rating and the question's own rating. The card shows which one it is, and
what it's worth, before you answer.

![Raichu knocks out Kyogre with a 9.75x Thunderbolt](images/skills.gif)

A very hard question for 2.5x damage, so Raichu knocks out Kyogre in one hit. (The teams and questions in these GIFs were picked for the recordings.)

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

![Torkoal moves first with +157 priority and knocks out Regieleki](images/blitz.gif)

A hard problem and a fast answer, so Torkoal moves before Regieleki.

- You have 45 seconds for every problem, whatever your level setting is, and about 30 to pick a move.
- You type the answer. Any finished form of the exact value counts: `3/4` or `0.75`, `1 1/4`, `2sqrt3`, `3pi`. Units are optional, and a stray `%`, `$` or `°` is ignored.
- An answer that isn't finished (`6/8`, `17*23`) or can't be read is sent back so you can fix it, while the clock keeps running.
- Right and wrong answers do the same as in any 1v1 battle, and switching takes an easier problem.
- **Priority:** a right answer gives your move priority that turn, even if your opponent missed. The harder the problem is for you and the
  faster you are, the more you get: **difficulty × seconds left × seconds left ÷ 45**. Easy counts as 1, Medium 2, Hard 3 and Very hard 4.

  | Problem   | Your time      | Priority |
  | --------- | -------------- | -------- |
  | Easy      | 15s            | +20      |
  | Medium    | 20s            | +28      |
  | Hard      | 25s            | +27      |
  | Very hard | 30s            | +20      |
  | Very hard | under a second | +180     |

  - It's usually in the 20s. 180 is the most you can get, and a right answer always gives at least 1.
  - How hard a problem is for you comes from your math rating, with the same four difficulties as [Skills](#skills). The same problem can
    be Medium for you and Hard for your opponent, and it's worth more to them then.
  - Your time starts when your problem shows up, so picking a move quickly doesn't help. If you cancel and pick again, both problems' times
    add up. A miss, a skip or a switch gives nothing.
  - It's added to the move's own priority. The highest number goes first, so a big one even goes before Protect. Speed breaks ties.
- The box next to the answer shows the priority your move gets if you're right at that moment, and it counts down. Only you see it. When the
  turn starts, you also see your final number and what it's made of.
- **Dazzling, Queenly Majesty and Armor Tail** don't block priority moves in Blitz. While that Pokémon is out, the opponent's moves get
  **-5 priority** instead, right answer or not. Mold Breaker and the like ignore it.
- **Banned:** the move Psychic Terrain and the ability Psychic Surge, in every Blitz format. Random teams never have them, and
  Mr. Commuting leaves Tera Rabsca at home.
- Nobody else can see that you answered, or how it went, until both moves are locked in.
- Your answers count toward your math rating.
- **Start:** the **Blitz** tab of the `/amchome` card, or Find a battle: **[Gen 9] MATHCOUNTS Blitz** (random teams) or
  **[Gen 9] MATHCOUNTS Blitz (Chosen Teams)** (your own team, OU rules). Mr. Commuting plays both. For any other format, pick
  **Your own team** on the card, or challenge someone with the rule added: `/challenge name, gen9ubers@@@MATHCOUNTS Blitz Mod`.

## Dunce Cap

A held item for players: **Dunce Cap**. When its holder's player gets a problem wrong, the opponent doesn't get the
usual +1. The holder loses one stage of a random stat instead: *"Garchomp's Dunce Cap activated! Its Sp. Atk fell!"*
A **Contrary** holder gets the stat raised instead: *"Serperior's Dunce Cap activated! Wait—Contrary turned its
confusion into confidence!"* It does nothing else, and it's legal in every format with items. Showdown's teambuilder has its own item list, which
a server can't add to, so Dunce Cap won't show up when you search the item box. Add it by importing instead: in the
teambuilder, open the team's **Import/Export**, put `@ Dunce Cap` (or `@ Dunce Hat`) after the Pokémon's name, for
example `Garchomp @ Dunce Cap`, and save. The item box then shows Dunce Cap with no picture, and the server accepts it.

You can also throw it: Fling has 30 power with it. Mr. Commuting has a Contrary holder of his own, [Peter Principal](bots/mr-commuting.md).

## Team Raid

> **Beta** since 1.3.0. Team Raid works end to end, but expect balance changes and the odd rough crop.

![A 48.1x Mach Punch finishes the raid boss Arceus](images/team-raid.gif)

All three get Team Meteor right for 3x damage, and Crackers finishes Arceus.

Three players team up against one raid boss run by the server. Two formats, both under **Find a battle**:
**[Gen 9] AMC Team Raid** (your own team: Doubles Ubers rules with at most 2 restricted legendaries; bring
up to 6 Pokémon and pick 3 before the raid starts) and **[Gen 9] AMC Random Team Raid** (3 random Pokémon each, at most 1 of
them a restricted legendary).

- **The boss**: Mewtwo, with a Pokémon named Raid Boss. The Pokémon is a random level 100 set: a legendary, a Terastallizing Pokémon, a Mega, a "Dynamax" Pokémon (double HP)
  or Eternamax Eternatus. It has 5x HP (plus 10% for each restricted legendary the
  party brings in) and +1 in every stat, picks its moves with a real damage estimate (it goes for
  KOs, uses Protect when it's low, sets up and heals when it makes sense).
  Status conditions and percentage moves (Super Fang, Ruination, Endeavor, Pain Split, Leech Seed, Curse, Salt Cure, ...) don't work on it.
  Neither do confusion, Yawn, Attract, Taunt, Encore, Torment, Disable, Perish Song and Destiny Bond. Sandstorm and Hail do hurt it.

  | Boss | Chance | What it is |
  |---|---|---|
  | Legendary | 35% | Any legendary or mythical Pokémon from Random Battle |
  | Tera | 25% | A Pokémon with base stats of 480 or more in total. It Terastallizes on its first move |
  | Mega | 20% | A Mega Evolution, or Primal Groudon or Kyogre |
  | Dynamax | 12% | Same Pokémon as Tera, with double HP instead |
  | Eternamax Eternatus | 8% | Just Eternatus, but very big |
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
- **Teammate bots**: [**Jim Bot**](bots/jim-bot.md) (robot Pokémon that shred the boss's stats) and [**Crackers**](bots/crackers.md) (food and garden Pokémon) take
  seats for missing players, one or both. Each raid they bring a random one of their own teams (11 for Jim Bot, 14 for
  Crackers), in both formats. They answer their own part of each question, and how often they're right follows the
  average math rating of the people in the raid (a new player counts as 1500) and how hard the question is. They never
  keep you waiting: once every person is done, so are they within 1.5 seconds.
- **Multiplier counter**: under every hit on the boss, the battle log shows everything that multiplied it: answer speed, Team Meteor,
  Helping Hand, stat boosts, items, abilities, weather, STAB, type matchups and critical hits. It keeps the raid's best hit, from 2x up. Just for fun.
  Before you answer, the number next to the answer box shows what your picked move would hit for if you're right.
- **Recap**: when the raid ends you get every question, the answers, and the worked solution under each one you missed.

#### What Mewtwo says
The boss's trainer is Mewtwo: calm, and sure that it has no need to scare anyone. It says at most 1 line a turn, waits 3 turns before it comments on
the same thing again, and goes through all its lines about something before it repeats one. Its Pokémon's new form, half HP and 20% HP each get a line once a raid,
even if it already spoke that turn.

| When | Lines |
|---|---|
| The raid starts | Show me what makes you believe you can defeat me.<br>Three of you. The number changes nothing.<br>You came here by choice. I am curious why.<br>Begin whenever you are ready. It makes no difference to me.<br>I have no quarrel with you. You simply cannot win. |
| Someone gets a question wrong | Your understanding is... inadequate.<br>You answered with confidence. Not with reason.<br>That was a guess. We both know it.<br>The problem was not at fault.<br>An error. I had already accounted for it. |
| Someone answers fast enough for 2x | Interesting. You may possess some potential.<br>You did not hesitate. Good.<br>A quick mind. That is rarer than strength.<br>So you do understand. Continue.<br>Correct, and without delay. I will remember that. |
| Someone skips or runs out of time | Silence is also an answer. An incorrect one.<br>Time does not wait for you. Neither do I.<br>You chose nothing. How curious.<br>I gave you time. You gave it back. |
| All 3 get Team Meteor right | Three minds, one answer. I see.<br>You reached it together. I did not expect that.<br>So this is what cooperation can do.<br>All three of you. That is... worth noting. |
| Nobody gets Team Meteor right | Three attempts. Not one of them correct.<br>Together, you arrived nowhere.<br>The sky remains empty.<br>You share your mistakes as well, it seems. |
| It Terastallizes or Mega Evolves | This was not necessary. I was merely curious.<br>You have not earned this. Observe it anyway.<br>A different form. The same conclusion. |
| One hit takes at least 20% of its HP | So, you are capable of exceeding expectations.<br>I felt that. It has been some time.<br>That was not luck. Explain it to me someday.<br>You were holding back. So was I.<br>Remarkable. Do it again, if you can. |
| A party Pokémon faints | Predictable.<br>It fought well. It was simply not enough.<br>One less. The result is unchanged.<br>I take no pleasure in this.<br>Let it rest. It has done all it could. |
| It's down to half its HP | Half. You have my attention.<br>I see. This requires some thought after all.<br>You are further along than I had calculated.<br>Few have come this far. None went further. |
| It's down to 20% HP | Impossible. I refuse to accept this outcome.<br>This does not follow. I made no errors.<br>I was not created to lose.<br>Something in you... I failed to measure it. |
| It wins | As expected. Strength without understanding is meaningless.<br>It is finished. Return when you have learned something.<br>You were not weak. You were unprepared.<br>There was never another outcome. Do not blame yourselves. |
| It loses | Perhaps... I underestimated you.<br>So this is what I did not understand.<br>You have answered my question. Go.<br>I have no explanation for this. I will find one.<br>Well reasoned. All of it. |

#### Starting a raid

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
