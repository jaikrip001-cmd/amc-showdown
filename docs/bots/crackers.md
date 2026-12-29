# Crackers

[Back to the README](../../README.md)

A teammate bot for Team Raid that takes an empty seat. Crackers brings food and garden Pokémon, talks like a baker, and looks like one too.
See [Team Raid](../modes.md#team-raid) for the rules, and [Jim Bot](jim-bot.md) for the other one.

## How Crackers plays
- **Joining:** **Raid with Jim Bot & Crackers** on the `/amchome` card (or `/raid solo`) brings both bots. For one, click **Add** on your raid's
  lobby card, or type `/raid addbot Crackers`. `/raid removebot` takes a bot out.
- **Questions:** Crackers answers a part of each Team question, like everyone else, and Team Meteor too. The chance of a right answer comes from the
  average math rating of the people in the raid (a new player counts as 1500) and how hard the question is. It's never under 5% or over 95%.
- **Speed:** Crackers thinks for at least 15% of the time, and longer when the question is harder. That sets the damage, the same as for you. Once
  every person is done, Crackers is too within 1.5 seconds.
- **Right or wrong:** right, and Crackers uses the move the teammate AI picks. Wrong, and it's a random move that does no damage to the boss.
- **Mega Evolution:** a Pokémon with a Mega Stone Mega Evolves with its first move, even when the answer was wrong. As usual, only one per battle can.
- **Picking moves:** the AI compares attacking with helping: lowering the boss's defenses, setting up, healing, screens, Helping Hand on the teammate
  who hits hardest, or switching.

## What Crackers says
At most 2 lines a turn, about what just happened. Every raid starts with "Crackers is here, and lunch is served! On the menu: (team name)."

Every line there is. In the chat, (Pokémon) is the name of its Pokémon and (number) is its new damage, like "3x".

| When | Lines |
|---|---|
| Its damage is doubled | Double batch! Twice the damage!<br>Rising like dough. Damage doubled!<br>Extra frosting, double damage! |
| Its damage goes up by any other amount | Turning up the heat! Damage is now (number)!<br>More spice for (Pokémon): (number) damage!<br>Fresh from the oven at (number) damage! |
| Its defenses go up | Extra crust. Nice and tough!<br>Tougher than week-old bread now.<br>Wrapped up like a burrito. |
| Its Speed goes up | Fast food, coming through!<br>Sugar rush!<br>Express delivery! |
| It lowers the boss's defenses | The boss is getting crumbly!<br>Tenderizing the boss...<br>That boss is softer than butter now. |
| It lowers the boss's other stats | Watering down the boss's soup.<br>The boss just lost its flavor.<br>Less spice for the boss. |
| It helps the team | Snacks for the whole team!<br>Order up! This one's for you.<br>A little sprinkle of help. |
| It heals | Mmm, snack break.<br>Second helpings!<br>A warm cup of tea fixes everything. |
| It Terastallizes | Ooh, sugar crystals!<br>Glazed and glittering!<br>Rock candy time! |
| It Mega Evolves | Super-sized!<br>One mega meal, coming up! |
| It takes at least 20% of the boss's HP in one hit | That's what I call a full plate!<br>Served hot!<br>Eat that! |
| Its Pokémon drops to 25% HP or less | (Pokémon) is just crumbs now...<br>(Pokémon) is nearly toast!<br>Someone took a big bite out of (Pokémon). |
| Its Pokémon faints | (Pokémon) is toast.<br>(Pokémon) is all eaten up.<br>That's how (Pokémon) crumbles. |
| It sends in the next Pokémon | Next course: (Pokémon)!<br>Now serving (Pokémon)!<br>Fresh out of the oven: (Pokémon)! |
| A teammate's Pokémon faints | Oh crumbs. I'll save you a cookie.<br>Hang in there, dessert is coming! |
| It gets a question wrong | Oops, I burned that one.<br>Oh crumbs, wrong recipe.<br>I counted that on my gingerbread fingers... |
| All 3 get Team Meteor right | Three for three! That's the recipe!<br>Meteor's ready. Careful, it's hot! |
| The boss is down to half its HP | The boss is half baked!<br>Half the pie is gone. Keep eating! |
| The boss is down to 20% HP | Just a few crumbs of boss left!<br>Save room for dessert, we're almost done! |
| You win | Boss is served! Great cooking, everyone!<br>Victory tastes sweet. Cookies for everyone! |
| You lose | The cake fell... Let's bake another one.<br>Oh crumbs. Seconds? |

## Teams
Crackers brings one of these 14 teams at random to every raid, whatever the format. The first Pokémon leads. The full sets are in
[`server/raid-bot-teams.ts`](../../server/raid-bot-teams.ts).

### Afternoon Tea & Bakery

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Alcremie-Rainbow-Swirl | Light Clay | Aroma Veil | Fake Tears, Decorate, Light Screen, Recover |
| Sinistcha-Masterpiece | Leftovers | Hospitality | Strength Sap, Life Dew, Matcha Gotcha, Reflect |
| Polteageist-Antique | Shell Bell | Cursed Body | Nasty Plot, Stored Power, Shadow Ball, Giga Drain |

### Orchard & Harvest

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Pecharunt | Black Sludge | Poison Puppeteer | Acid Spray, Parting Shot, Recover, Malignant Chain |
| Tsareena | Light Clay | Queenly Majesty | Trop Kick, Reflect, Light Screen, Helping Hand |
| Hydrapple | Shell Bell | Regenerator | Nasty Plot, Earth Power, Fickle Beam, Giga Drain |

### Forest Floor & Foragers

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Toedscruel | Wide Lens | Mycelium Might | Screech, Acid Spray, Reflect, Giga Drain |
| Amoonguss | Rocky Helmet | Regenerator | Clear Smog, Pollen Puff, Foul Play, Synthesis |
| Breloom | Shell Bell | Technician | Swords Dance, Drain Punch, Seed Bomb, Mach Punch |

### The Best-Of Food Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Pecharunt | Black Sludge | Poison Puppeteer | Acid Spray, Parting Shot, Recover, Malignant Chain |
| Alcremie-Rainbow-Swirl | Light Clay | Aroma Veil | Decorate, Fake Tears, Light Screen, Recover |
| Hydrapple | Shell Bell | Regenerator | Nasty Plot, Earth Power, Fickle Beam, Giga Drain |

### Top-Tier Doubles Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Amoonguss | Rocky Helmet | Regenerator | Giga Drain, Rage Powder, Pollen Puff, Clear Smog |
| Sinistcha-Masterpiece | Sitrus Berry | Hospitality | Matcha Gotcha, Trick Room, Strength Sap, Rage Powder |
| Tatsugiri-Stretchy | Tatsugirinite | Storm Drain | Draco Meteor, Muddy Water, Icy Wind, Protect |

### Bulky Offense Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Pecharunt | Heavy-Duty Boots | Poison Puppeteer | Malignant Chain, Shadow Ball, Parting Shot, Recover |
| Hydrapple | Assault Vest | Regenerator | Fickle Beam, Giga Drain, Earth Power, Tera Blast |
| Chesnaught | Chesnaughtite | Bulletproof | Body Press, Wood Hammer, Drain Punch, Synthesis |

### Decorate + Stored Power Hyper Offense

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Alcremie-Rainbow-Swirl | Babiri Berry | Aroma Veil | Decorate, Dazzling Gleam, Helping Hand, Protect |
| Polteageist-Antique | Focus Sash | Weak Armor | Shell Smash, Stored Power, Shadow Ball, Protect |
| Amoonguss | Sitrus Berry | Regenerator | Rage Powder, Giga Drain, Pollen Puff, Protect |

### Sun Speed & Breaker Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Scovillain | Scovillainite | Chlorophyll | Flamethrower, Solar Beam, Sunny Day, Protect |
| Tsareena | Wide Lens | Queenly Majesty | Power Whip, Triple Axel, High Jump Kick, Protect |
| Dachsbun | Leftovers | Well-Baked Body | Body Press, Play Rough, Wish, Protect |

### Trick Room Dragon-Pie Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Gourgeist-Super | Colbur Berry | Frisk | Trick Room, Poltergeist, Power Whip, Synthesis |
| Exeggutor-Alola | Choice Specs | Frisk | Draco Meteor, Leaf Storm, Flamethrower, Giga Drain |
| Appletun | Leftovers | Thick Fat | Apple Acid, Dragon Pulse, Draco Meteor, Recover |

### Fast Pressure & Priority Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Breloom | Focus Sash | Technician | Bullet Seed, Mach Punch, Swords Dance, Rock Tomb |
| Toedscruel | Covert Cloak | Mycelium Might | Earth Power, Giga Drain, Knock Off, Rapid Spin |
| Slurpuff | Sitrus Berry | Unburden | Belly Drum, Play Rough, Drain Punch, Thief |

### Snow & Terrain Control Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Vanilluxe | Light Clay | Snow Warning | Aurora Veil, Blizzard, Freeze-Dry, Flash Cannon |
| Arboliva | Leftovers | Seed Sower | Giga Drain, Earth Power, Helping Hand, Strength Sap |
| Sirfetch’d | Leek | Scrappy | Close Combat, Leaf Blade, Brave Bird, First Impression |

### Sun & Dark/Grass Balance Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Vileplume | Black Sludge | Effect Spore | Sludge Bomb, Giga Drain, Strength Sap, Moonblast |
| Shiftry | Focus Sash | Wind Rider | Knock Off, Leaf Blade, Sucker Punch, Tailwind |
| Flapple | Heavy-Duty Boots | Hustle | Grav Apple, Outrage, Dragon Dance, Sucker Punch |

### Sun & Quiver Dance Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Bellossom | Leftovers | Chlorophyll | Quiver Dance, Giga Drain, Strength Sap, Tera Blast |
| Sunflora | Choice Specs | Solar Power | Solar Beam, Weather Ball, Earth Power, Leaf Storm |
| Tropius | Sitrus Berry | Harvest | Sunny Day, Air Slash, Solar Beam, Protect |

### Defend Order Gimmick Core

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Cherrim | Heat Rock | Flower Gift | Sunny Day, Petal Blizzard, Helping Hand, Protect |
| Farfetch’d | Leek | Defiant | Brave Bird, Leaf Blade, First Impression, Knock Off |
| Vespiquen | Heavy-Duty Boots | Pressure | Attack Order, Defend Order, Helping Hand, Roost |
