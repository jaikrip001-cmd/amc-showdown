# Jim Bot

[Back to the README](../../README.md)

A teammate bot for Team Raid that takes an empty seat. Jim Bot brings robot Pokémon that shred the boss's stats, talks like a robot, and has
the ChatGPT logo with a smiley face in it for a trainer picture.
See [Team Raid](../modes.md#team-raid) for the rules, and [Crackers](crackers.md) for the other one.

## How Jim Bot plays
- **Joining:** **Raid with Jim Bot & Crackers** on the `/amchome` card (or `/raid solo`) brings both bots. For one, click **Add** on your raid's
  lobby card, or type `/raid addbot Jim Bot`. `/raid removebot` takes a bot out.
- **Questions:** Jim Bot answers a part of each Team question, like everyone else, and Team Meteor too. The chance of a right answer comes from the
  average math rating of the people in the raid (a new player counts as 1500) and how hard the question is. It's never under 5% or over 95%.
- **Speed:** Jim Bot thinks for at least 15% of the time, and longer when the question is harder. That sets the damage, the same as for you. Once
  every person is done, Jim Bot is too within 1.5 seconds.
- **Right or wrong:** right, and Jim Bot uses the move the teammate AI picks. Wrong, and it's a random move that does no damage to the boss.
- **Mega Evolution:** a Pokémon with a Mega Stone Mega Evolves with its first move, even when the answer was wrong. As usual, only one per battle can.
- **Picking moves:** the AI compares attacking with helping: lowering the boss's defenses, setting up, healing, screens, Helping Hand on the teammate
  who hits hardest, or switching.

## What Jim Bot says
At most 2 lines a turn, about what just happened. Every raid starts with "BEEP BOOP. Jim Bot online. Loading: (team name)."

Every line there is. In the chat, (Pokémon) is the name of its Pokémon and (number) is its new damage, like "3x".

| When | Lines |
|---|---|
| Its damage is doubled | Beep Boop Bop. Damage doubled!<br>BEEP. Power output: 200%.<br>Overclock complete. Damage doubled! |
| Its damage goes up by any other amount | Beep Boop Bop. Damage is now (number)!<br>BZZT. Attack systems upgraded to (number).<br>Overclocking (Pokémon). Damage: (number). |
| Its defenses go up | Shields up. Beep.<br>Armor plating installed.<br>Firewall enabled. |
| Its Speed goes up | Processor speed increased. Zoom boop.<br>Turbo mode: ON.<br>Lag removed. |
| It lowers the boss's defenses | Beep Boop Bop. Boss armor shredded!<br>Uninstalling the boss's defenses...<br>Weak point detected. Fire at will. |
| It lowers the boss's other stats | Boss attack power reduced. Boop.<br>Boss.exe is running slowly.<br>Downgrading the boss's weapons. |
| It helps the team | Assist mode engaged. You are welcome, human.<br>Sharing power with the team. Bzzt.<br>Teamwork.exe is running. |
| It heals | Self-repair complete.<br>Recharging... beep.<br>Installing a health update. |
| It Terastallizes | Crystal upgrade installed. SHINY. BEEP.<br>Terastal drive online!<br>New hardware detected: sparkles. |
| It Mega Evolves | MEGA UPGRADE COMPLETE. BEEP BOOP BEEP.<br>Mega mode: activated. |
| It takes at least 20% of the boss's HP in one hit | CRITICAL AMOUNTS OF DAMAGE. BOOP.<br>Target dented.<br>Calculations correct: that hurt. |
| Its Pokémon drops to 25% HP or less | Warning: (Pokémon) battery low.<br>Error 404: health not found.<br>(Pokémon) needs a mechanic. Bzzt. |
| Its Pokémon faints | (Pokémon) has stopped responding.<br>(Pokémon) is shutting down... beep... boop...<br>(Pokémon) is offline. Sad boop. |
| It sends in the next Pokémon | Deploying (Pokémon). Beep Boop.<br>(Pokémon) is online.<br>Now loading (Pokémon)... 100%. |
| A teammate's Pokémon faints | Teammate unit down. Sad beep.<br>We will avenge them. Boop. |
| It gets a question wrong | Does not compute. Bzzt.<br>ERROR: math module needs an update.<br>Syntax error. Pressing a random button. |
| All 3 get Team Meteor right | 3 out of 3! METEOR PROTOCOL: MAXIMUM. BEEP!<br>All units correct. Launching the meteor! |
| The boss is down to half its HP | Boss health at 50%. Continue the program.<br>Progress bar: halfway. Beep. |
| The boss is down to 20% HP | Boss battery critical. Finish it! BOOP!<br>Victory loading... 90%. |
| You win | BEEP BOOP BOP! Victory achieved. High five.exe!<br>Raid complete. Good work, humans. |
| You lose | System failure... Reboot and try again?<br>Sad beep. We will get it next time. |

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
| Magearna | Magearnite | Soul-Heart | Draining Kiss, Stored Power, Calm Mind, Iron Defense |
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
| Necrozma | Shell Bell | Prism Armor | Photon Geyser, Calm Mind, Earth Power, Moonlight |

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
| Metagross | Metagrossite | Clear Body | Meteor Mash, Psychic Fangs, Earthquake, Hone Claws |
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
| Golurk | Golurkite | No Guard | Earthquake, Shadow Punch, Dynamic Punch, Power-Up Punch |
| Dracozolt | Choice Band | Hustle | Bolt Beak, Dragon Claw, Earthquake, Aerial Ace |
