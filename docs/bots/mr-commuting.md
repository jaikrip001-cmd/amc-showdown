# Mr. Commuting

[Back to the README](../../README.md)

Practice alone, any time, against **Mr. Commuting**, a bot run by the server. Pick Auto / Easy / Normal / Hard on the
`/amchome` card (or `/quizbot auto|easy|normal|hard`), then:

- **Random Battle**: the purple **Battle Mr. Commuting** button (or `/quizbot`) starts a [Gen 9] Random Battle at once. On the
  Skills and Blitz tabs the same button starts those modes.
- **Your own team**: pick **Your own team** in the menu next to the problems, and the button opens the challenge window, where you pick
  your format and team.
- **Any format**: **More formats** under the button opens Showdown's usual challenge window for him: the normal
  format menu, grouped by section, and your team picker. Pick both and click Challenge; he accepts at once. Random
  formats need no team; for the others he brings a legal team of his own. Typing `/challenge Mr. Commuting` (or
  `/challenge Mr. Commuting, gen9ou`) or clicking his name and **Challenge** does the same.

**Your first 4 battles** against him are a warm-up. He picks moves loosely, brings no signature Pokémon, and gets a little harder each time:

| Battle | Problems he gets right | His team's levels |
|---|---|---|
| 1st | about 25% | 12% lower |
| 2nd | about 35% | 7% lower |
| 3rd | about 45% | 3% lower |
| 4th | about 45% | normal |

A battle counts once you've had a problem in it, even if you leave. From the 5th on he plays as described below. The first one is easy on any
difficulty; after that, picking **Hard** skips the rest of the warm-up.

**Auto** is what you start with. He goes by [your two ratings](../stats.md):

| Your rating | Math rating: how often he's right, and how fast | Battle rating: his moves | Battle rating: his team |
|---|---|---|---|
| 1100 or less | Easy | Easy | No aces, and 10% lower in level (less so up to 1400) |
| 1500 | Easy | Easy | No aces |
| 1700 | Between Easy and Normal | Between Easy and Normal | Aces in 1 of 3 battles |
| 1900 | Normal | Normal | Aces |
| 2200 or more | Hard | Hard | Aces |

His aces are his signature Pokémon and Peter Principal. Battles against him move your math rating but not your battle rating, which only ranked
battles do. So until you've played ranked, he goes by your math rating for everything. After that your battle rating counts for more with each
ranked battle, and in full from the 10th.

On Easy, Normal and Hard he always plays the same, with his aces.

How he plays:
- He has his own trainer picture: a tired man on the train, with a trench coat, a coffee and a briefcase. His full name is Tired O. Commuting.
- He talks during the battle, mostly about his commute, at most 2 lines a turn, plus lines of their own for his signature Pokémon. [Every line is below](#what-he-says).
- You play exactly as in a normal quiz battle: a problem before every move, from your level or FAMAT setting.
- Before each of his moves he "answers" a problem from **your** setting too, after a few seconds of thinking.
  Right: the battle log says which problem he got, and he uses the move the raid boss AI picks (damage estimates,
  type matchups, KO chances, setup and recovery). Wrong: a random move, and your Pokémon gets the +1 boost.
- How often he is right: about 45% on Easy, 65% on Normal and 85% on Hard for an average problem. Early problems on a
  test are easier for him and late ones harder, AMC 8 is easier than AMC 12, and in FAMAT mode Algebra I and Geometry
  are easier than Calculus. Easy also picks moves more loosely; Hard plays sharply.
- He thinks for 3 to 15 seconds. The AIME is harder for him than the AMC.
- In [Blitz](../modes.md#blitz), his priority counts his answers as taking 9 to 25 seconds on Hard, 16 to 34 on Normal and 25 to 43 on Easy.
  He locks in sooner, so you don't wait for that.
- **His signature Pokémon**: every battle after the warm-up (on Auto, from a battle rating of 1900), he brings one of three at random, in any format from Gen 4 on:
  - **Tera Rabsca**, nicknamed **Daily Grind**: 120 base Sp. Atk and 150 base Speed, Psychic Surge, Twisted Spoon, Tera Psychic, Expanding Force /
    Bug Buzz / Protect / Earth Power. It Terastallizes on its first move; the rest of his team saves Tera for it.
  - **G-Max Orbeetle**, nicknamed **Heavy Burden**: 90 / 45 / 115 / 145 / 125 / 120, and the new ability **Orbital Command** (Gravity on switch-in,
    Psychic and Ground moves 1.3x while Gravity is up). Life Orb, Timid, Psychic / Earth Power / Focus Blast / Bug Buzz.
    It Gigantamaxes on its first attack; its G-Max Gravitas hits at 150 power and lowers every foe's Sp. Def and evasion.
  - **Mega Heracross**, nicknamed **Rush Hour** (Ubers spread): 80 / 185 / 100 / 40 / 95 / 125 and Speed Boost once it Mega Evolves. Jolly,
    252 Atk / 4 Def / 252 Spe, Close Combat / Megahorn / First Impression / Stone Edge (Pin Missile in Gen 6).
  - The signature skips the format's rules, and Tera, Gigantamax and Mega Evolution work for it in any gen.
- **The rest of his team**: in Random Battles, Skills, Blitz and other random formats it's a normal random team, like yours. In formats
  where you bring a team, it comes from [the signature's list of partners](#who-his-signature-pokémon-plays-with), then random Pokémon, with at
  most 2 Ubers or AG Pokémon besides the signature.
- On about 1 in 3 of his teams he has a Contrary Serperior, **Peter Principal**, holding [Dunce Cap](../modes.md#dunce-cap): his wrong answers raise its stats
  instead of yours.
- **Bring 6, pick 4 (or 3)**: at team preview (VGC, Doubles, 1v1, BSS...) he always brings his signature and fills
  the rest with his best matchups against your team, leading with the best one.
- In doubles he picks a move and target for both Pokémon (Helping Hand and the like go to his partner). He sends in
  his hardest hitters when Pokémon faint. At the end the battle says how many problems he got right.
- Not for Free-For-All or 2v2 Multi formats, which need more players.

## What he says
At most 2 lines a turn, and he doesn't comment on everything. This is every line there is. In the chat, (Pokémon) is the name of his Pokémon.

| When | Lines |
|---|---|
| The battle starts | Is this seat taken? Never mind. Let's just battle.<br>I've got until my stop. Let's do this.<br>Oh, a battle. Sure. My train's delayed anyway.<br>I had dreams once. Now I have a 7:42 train.<br>Hold on, let me put my briefcase down. Okay. Go.<br>The name's Commuting. Tired O. Commuting. The O stands for "Of". My parents knew. |
| He gets a problem right | Got it. See? I was somebody in high school.<br>Correct. If only they paid me for this.<br>Still got it. My back doesn't, but I do.<br>Right answer. Nobody at the office will ever know.<br>I did that one on the back of a parking ticket. |
| He gets a problem wrong | I used to know this one.<br>Sorry, I was thinking about my mortgage.<br>Wrong. Put it on the list.<br>I haven't had my coffee yet.<br>My kid could've gotten that. My kid did get that.<br>I dozed off and circled something. |
| You get one wrong | Don't worry. It only gets harder after 40.<br>Happens to me every Monday.<br>Wrong answer? Welcome to my whole week.<br>Shake it off, kid. You've got time. I don't. |
| You run out of time | Lost track of time? I lost track of a decade.<br>You missed that one like I missed the 7:42.<br>Take your time. Everybody else on this line does. |
| He sends in a Pokémon | (Pokémon), you're up. I need to sit down.<br>Go on, (Pokémon). One of us should enjoy this.<br>Transferring to (Pokémon). Mind the gap.<br>(Pokémon), cover my shift. |
| He sends in his last one | (Pokémon) is all I've got left. That, and a monthly pass.<br>Last stop, (Pokémon). Everybody off after this. |
| His Pokémon drops to 25% HP or less | (Pokémon) looks how I feel.<br>Hang in there, (Pokémon). It's almost Friday.<br>(Pokémon) is running on fumes. Same. |
| His Pokémon faints | (Pokémon) gets to lie down. Lucky.<br>Rest up, (Pokémon). I'd join you, but I have a 9 o'clock.<br>And there goes (Pokémon). Like my knees.<br>(Pokémon) has reached its final stop. |
| Your Pokémon faints | Sorry about that. It's nothing personal. It's just Tuesday.<br>Huh. I won something. Is this what that feels like?<br>One less thing between me and home.<br>That one can take the rest of the day off. |
| His move takes at least half of your Pokémon's HP | That was for every meeting that could've been an email.<br>Felt good. Cheaper than a sports car, too.<br>I've been holding that in since the merger. |
| His move misses | Missed it. Story of my morning.<br>Missed. Just like the 7:42.<br>So close. The doors closed right in front of me. |
| His Pokémon is asleep | Don't wake (Pokémon). Somebody should get some sleep.<br>Eight hours. I remember those. |
| His Pokémon can't move for another reason | We are being held momentarily. We apologize for the delay.<br>Not moving. So it's just like the highway.<br>Delays. There are always delays. |
| He raises his Attack or Sp. Atk | Second coffee. Here we go.<br>I read about this in a self-help book.<br>I bought a gym membership in January. This is that. |
| He heals | Finally, a lunch break.<br>Five minutes. I just needed five minutes. |
| He Terastallizes | Other guys buy a motorcycle. I bought this.<br>It's shiny and I don't need it. My wife is going to ask questions. |
| He Dynamaxes | This is the biggest thing I've done since college.<br>Look at that. It'll never fit in a compact spot. |
| He Mega Evolves | See? People can still change at my age.<br>New year, new me. It's been the same year for a while. |
| You Terastallize, Dynamax or Mega Evolve | Must be nice to have that kind of energy.<br>Very flashy. I had a phase like that. It was last month. |
| It starts raining | Rain. And my umbrella is still on the train.<br>Of course it's raining. I just had these shoes cleaned. |
| Gravity goes up | Everything feels heavier these days.<br>Gravity. My knees noticed before I did. |
| He hasn't said anything for 3 turns | Do you ever just miss your stop on purpose?<br>I've been thinking about learning guitar.<br>My phone says I sat for eleven hours yesterday.<br>I looked at a convertible this weekend. Just looked.<br>Somebody microwaved fish at work again.<br>Does this suit make me look like my father?<br>Stay in school, kid. The train will still be here.<br>They moved my desk again. It's by the printer now.<br>HR thought "Tired O. Commuting" was a complaint. It's my full name. |
| Every 15 turns | That was my train. There's another one in 40 minutes.<br>Long battle. I've had shorter performance reviews.<br>I texted home that I'd be late. They said "who is this?" |
| He wins | I won? I should call somebody. ...I'll just get on the train.<br>A win. I'll think about this one all through the budget meeting.<br>Good game. Best part of my commute, honestly. |
| You win | Good game. Anyway, this is my stop.<br>You win. I'll be here tomorrow. I'm always here tomorrow.<br>Well played, kid. Don't let them give you a cubicle. |
| It's a tie | A tie. I wear one of those every day.<br>Nobody wins. Sounds like the office. |
| You forfeit | Leaving already? Take me with you.<br>You can just leave? Nobody told me you can just leave. |

His signature Pokémon have lines of their own, which he always says:

| When | Lines |
|---|---|
| **Daily Grind** comes out for the first time | This is Daily Grind. It pushes a ball around all day. We get along.<br>Back to the Daily Grind. That's its name. It's also my morning.<br>Meet Daily Grind. It carries its whole life in front of it. Mine's in a briefcase. |
| **Daily Grind** Terastallizes | Look at Daily Grind shine. I got a new tie once. It wasn't like this.<br>Everybody gets a midlife crisis. Daily Grind's comes with crystals.<br>Go on, Daily Grind. Sparkle. One of us should. |
| **Heavy Burden** comes out for the first time | This is Heavy Burden. I've got a few of those. This one fights.<br>I named it Heavy Burden. I was going through something.<br>Heavy Burden's here. Feel that weight? That's every Sunday night for me. |
| **Heavy Burden** Gigantamaxes | Heavy Burden just got bigger than my mortgage.<br>Other guys buy a boat. I have a giant space beetle.<br>Gigantamax. Finally, something in my life with some legroom. |
| **Rush Hour** comes out for the first time | Rush Hour and I go way back. We both used to have better knees.<br>Here comes Rush Hour. For once I'm not the one stuck in it.<br>This is Rush Hour. It lifts. I keep saying I'll start. |
| **Rush Hour** Mega Evolves | Mega Rush Hour. This is what I thought 45 would look like.<br>It only gets faster from here. If only the train did that.<br>See, Rush Hour? It's never too late to reinvent yourself. I'm still deciding. |

## Who his signature Pokémon plays with
In formats where you bring your own team, most of his comes from these lists, in random order. Pokémon the format doesn't allow are left out, and so
are Ubers and AG Pokémon after the first 2. Random ones fill the empty spots. In random formats these lists aren't used.

| Signature | Singles | Doubles |
|---|---|---|
| **Daily Grind** | Hawlucha, Sneasler, Polteageist, Iron Valiant, Great Tusk, Kingambit, Volcarona, Roaring Moon, Gholdengo, Dragapult, Weavile, Heatran, Corviknight, Ting-Lu, Cinderace | Chi-Yu, Iron Crown, Armarouge, Hatterene, Tornadus, Whimsicott, Urshifu-Rapid-Strike, Ogerpon-Hearthflame, Maushold, Incineroar, Flutter Mane, Landorus, Farigiraf, Gallade, Primarina |
| **Heavy Burden** | Zygarde, Darkrai, Excadrill, Landorus-Therian, Koraidon, Miraidon, Ting-Lu, Ho-Oh, Arceus-Ground, Calyrex-Shadow, Kyurem-White, Yveltal, Garchomp, Deoxys-Speed, Corviknight | Groudon, Landorus, Dracozolt, Kyogre, Indeedee-F, Chi-Yu, Calyrex-Shadow, Flutter Mane, Incineroar, Tornadus, Venusaur, Lilligant-Hisui, Rhyperior, Ogerpon-Hearthflame, Porygon2, Tyranitar |
| **Rush Hour** | Koraidon, Miraidon, Necrozma-Dusk-Mane, Zacian-Crowned, Calyrex-Shadow, Eternatus, Ting-Lu, Arceus-Ground, Groudon, Deoxys-Speed, Ho-Oh, Kyogre, Giratina-Origin, Yveltal, Tapu Lele | Indeedee-F, Calyrex-Shadow, Miraidon, Koraidon, Zacian-Crowned, Ogerpon-Wellspring, Tornadus, Incineroar, Chi-Yu, Flutter Mane, Raging Bolt, Kyogre, Farigiraf, Whimsicott, Lunala |
