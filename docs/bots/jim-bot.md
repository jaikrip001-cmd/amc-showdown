# Jim Bot

[Back to the README](../../README.md)

A teammate bot for Team Raid that takes an empty seat. Jim Bot brings robot Pokémon that shred the boss's stats, talks like a robot, and looks
like Colress.
See [Team Raid](../modes.md#team-raid) for the rules, and [Crackers](crackers.md) for the other one.

## How Jim Bot plays
- **Joining:** **Raid with Jim Bot & Crackers** on the `/amchome` card (or `/raid solo`) brings both bots. For one, click **Add** on your raid's
  lobby card, or type `/raid addbot Jim Bot`. `/raid removebot` takes a bot out.
- **Questions:** Jim Bot answers a part of each Team question, like everyone else, and Team Meteor too. The chance of a right answer comes from the
  average math rating of the people in the raid (a new player counts as 1500) and how hard the question is. It's never under 5% or over 95%.
- **Speed:** Jim Bot thinks for at least 15% of the time, and longer when the question is harder. That sets the damage, the same as for you. Once
  every person is done, Jim Bot is too within 1.5 seconds.
- **Right or wrong:** right, and Jim Bot uses the move the teammate AI picks. Wrong, and it's a random move that does no damage to the boss.
- **Picking moves:** the AI compares attacking with helping: lowering the boss's defenses, setting up, healing, screens, Helping Hand on the teammate
  who hits hardest, or switching.

## What Jim Bot says
At most 2 lines a turn, about what just happened. Every raid starts with "BEEP BOOP. Jim Bot online. Loading: (team name)."

| When | For example |
|---|---|
| Its damage is doubled | "Beep Boop Bop. Damage doubled!" |
| It lowers the boss's defenses | "Beep Boop Bop. Boss armor shredded!" |
| It helps a teammate | "Assist mode engaged. You are welcome, human." |
| It heals | "Self-repair complete." |
| It gets a question wrong | "Does not compute. Bzzt." |
| All 3 get Team Meteor right | "3 out of 3! METEOR PROTOCOL: MAXIMUM. BEEP!" |
| Its Pokémon faints | "Iron Moth has stopped responding." |
| You win | "BEEP BOOP BOP! Victory achieved. High five.exe!" |
| You lose | "System failure... Reboot and try again?" |

All the lines are in [`server/raid-bot-chat.ts`](../../server/raid-bot-chat.ts).

## Teams
Jim Bot brings one of these 11 teams at random to every raid, whatever the format. The first Pokémon leads. Rotom's
form, Silvally's Memory and Genesect's Drive change to what the boss is weakest to. The full sets are in
[`server/raid-bot-teams.ts`](../../server/raid-bot-teams.ts).

### The Electric Terrain OHKO Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Magnezone | Zoom Lens | Sturdy | Metal Sound, Reflect, Light Screen, Helping Hand |
| Miraidon | Magnet | Hadron Engine | Electro Drift, Parabolic Charge, Metal Sound, Calm Mind |
| Iron Hands | Shell Bell | Quark Drive | Belly Drum, Drain Punch, Wild Charge, Close Combat |

### The Shield-Piercing Special Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Iron Moth | Shell Bell | Quark Drive | Acid Spray, Fiery Dance, Sludge Wave, Morning Sun |
| Magearna | Shell Bell | Soul-Heart | Draining Kiss, Stored Power, Calm Mind, Iron Defense |
| Iron Crown | Shell Bell | Quark Drive | Tachyon Cutter, Calm Mind, Metal Sound, Psychic |

### The Physical Armor-Shredder Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Iron Treads | Zoom Lens | Quark Drive | Metal Sound, Earthquake, Iron Head, Electric Terrain |
| Iron Valiant | Shell Bell | Quark Drive | Drain Punch, Spirit Break, Swords Dance, Close Combat |
| Iron Boulder | Shell Bell | Quark Drive | Mighty Cleave, Swords Dance, Psycho Cut, Close Combat |

### The Offensive Mitigation Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Iron Bundle | Shell Bell | Quark Drive | Chilling Water, Freeze-Dry, Hydro Pump, Electric Terrain |
| Iron Jugulis | Shell Bell | Quark Drive | Snarl, Dark Pulse, Air Slash, Work Up |
| Mewtwo | Shell Bell | Pressure | Psystrike, Nasty Plot, Aura Sphere, Recover |

### The Dual-Acid & Download Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Revavroom | Shell Bell | Filter | Acid Spray, Screech, Gunk Shot, Shift Gear |
| Muk-Alola | Shell Bell | Poison Touch | Acid Spray, Crunch, Gunk Shot, Curse |
| Genesect | Shock Drive | Download | Techno Blast, Bug Buzz, Flash Cannon, Metal Sound |

### The Legacy Defense-Crush Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Banette | Banettite | Cursed Body | Screech, Knock Off, Shadow Claw, Helping Hand |
| Mewtwo | Mewtwonite Y | Pressure | Psystrike, Calm Mind, Aura Sphere, Recover |
| Dracovish | Choice Band | Strong Jaw | Fishious Rend, Outrage, Crunch, Psychic Fangs |

### The Electric-Terrain Blade & Claw Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Electrode-Hisui | Shell Bell | Soundproof | Screech, Giga Drain, Thunderbolt, Chloroblast |
| Iron Leaves | Shell Bell | Quark Drive | Psyblade, Leaf Blade, Swords Dance, Electric Terrain |
| Iron Thorns | Loaded Dice | Quark Drive | Rock Blast, Wild Charge, Swords Dance, Screech |

### The Steel Fortress & Screen Control Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Claydol | Light Clay | Levitate | Reflect, Light Screen, Mud-Slap, Earth Power |
| Registeel | Shell Bell | Clear Body | Body Press, Iron Defense, Amnesia, Heavy Slam |
| Klinklang | Shell Bell | Clear Body | Gear Grind, Shift Gear, Wild Charge, Screech |

### The Digital Voltage & Adaptability Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Porygon-Z | Shell Bell | Adaptability | Tri Attack, Nasty Plot, Eerie Impulse, Recover |
| Rotom-Wash | Shell Bell | Levitate | Thunderbolt, Nasty Plot, Eerie Impulse, Hydro Pump |
| Silvally | Fairy Memory | RKS System | Multi-Attack, Swords Dance, Crunch, Iron Head |

### The Slush Rush & Weather Blitz Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Castform | Icy Rock | Forecast | Snowscape, Weather Ball, Helping Hand, Blizzard |
| Arctozolt | Choice Band | Slush Rush | Bolt Beak, Icicle Crash, Low Kick, Stomping Tantrum |
| Arctovish | Choice Band | Slush Rush | Fishious Rend, Icicle Crash, Psychic Fangs, Crunch |

### The Heavy Ground & Poison Cleanup Squad

| Pokémon | Item | Ability | Moves |
|---|---|---|---|
| Garbodor | Shell Bell | Aftermath | Acid Spray, Gunk Shot, Stomping Tantrum, Drain Punch |
| Golurk | Shell Bell | No Guard | Earthquake, Shadow Punch, Dynamic Punch, Power-Up Punch |
| Dracozolt | Choice Band | Hustle | Bolt Beak, Dragon Claw, Earthquake, Aerial Ace |
