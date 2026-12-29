/**
 * The teams of the Team Raid teammate bots (see server/raid-bots.ts), in the Showdown export format, so a team from the
 * teambuilder can be pasted in as it is. Each team has 3 Pokemon, in the order they come in: the first one leads.
 * The bot picks one of its teams at random for every raid, whatever the format. They aren't checked against a format's
 * rules, so past-gen Pokemon and Megas work; test/server/raid-bots.js checks that every move can really be learned.
 *
 * Changed from the original lists, because the Pokemon can't learn the move: Iron Treads has Metal Sound for Screech,
 * Iron Jugulis Work Up for Nasty Plot, Hisuian Electrode Screech for Eerie Impulse, and Hydrapple Earth Power for Apple
 * Acid. Castform keeps Snowscape, which it can't learn either: its other option, Hail, would hurt the whole party.
 * Moves that do nothing to the boss (Spore, Toxic, Leech Seed, Taunt, Encore, Spikes, Pain Split...) were swapped for
 * attacks, Helping Hand, Swords Dance and Synthesis. Jim Bot's two Mewtwo are Necrozma and Metagross now: the raid
 * boss's trainer is Mewtwo, so no bot can have one.
 * Every Pokemon that has a Mega Evolution holds its stone.
 */
export interface BotTeamText {
	name: string;
	/** Showdown export text */
	team: string;
}

/** Jim Bot: the "Core Meta Stat-Shredding Teams" and the "Miscellaneous Teams" */
export const JIM_BOT_TEAMS: BotTeamText[] = [
	{
		name: 'The Electric Terrain OHKO Squad',
		team: `
Magnezone @ Zoom Lens
Ability: Sturdy
Tera Type: Steel
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
- Metal Sound
- Reflect
- Light Screen
- Helping Hand

Miraidon @ Magnet
Ability: Hadron Engine
Tera Type: Electric
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Electro Drift
- Parabolic Charge
- Metal Sound
- Calm Mind

Iron Hands @ Shell Bell
Ability: Quark Drive
Tera Type: Electric
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Belly Drum
- Drain Punch
- Wild Charge
- Close Combat`,
	},
	{
		name: 'The Shield-Piercing Special Squad',
		team: `
Iron Moth @ Shell Bell
Ability: Quark Drive
Tera Type: Fire
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Acid Spray
- Fiery Dance
- Sludge Wave
- Morning Sun

Magearna @ Magearnite
Ability: Soul-Heart
Tera Type: Fairy
EVs: 252 HP / 4 Def / 252 SpA
Modest Nature
- Draining Kiss
- Stored Power
- Calm Mind
- Iron Defense

Iron Crown @ Shell Bell
Ability: Quark Drive
Tera Type: Steel
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Tachyon Cutter
- Calm Mind
- Metal Sound
- Psychic`,
	},
	{
		name: 'The Physical Armor-Shredder Squad',
		team: `
Iron Treads @ Zoom Lens
Ability: Quark Drive
Tera Type: Ground
EVs: 252 HP / 252 Def / 4 SpD
Impish Nature
- Metal Sound
- Earthquake
- Iron Head
- Electric Terrain

Iron Valiant @ Shell Bell
Ability: Quark Drive
Tera Type: Fighting
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Drain Punch
- Spirit Break
- Swords Dance
- Close Combat

Iron Boulder @ Shell Bell
Ability: Quark Drive
Tera Type: Rock
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Mighty Cleave
- Swords Dance
- Psycho Cut
- Close Combat`,
	},
	{
		name: 'The Offensive Mitigation Squad',
		team: `
Iron Bundle @ Shell Bell
Ability: Quark Drive
Tera Type: Ice
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Chilling Water
- Freeze-Dry
- Hydro Pump
- Electric Terrain

Iron Jugulis @ Shell Bell
Ability: Quark Drive
Tera Type: Dark
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Snarl
- Dark Pulse
- Air Slash
- Work Up

Necrozma @ Shell Bell
Ability: Prism Armor
Tera Type: Psychic
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Photon Geyser
- Calm Mind
- Earth Power
- Moonlight`,
	},
	{
		name: 'The Dual-Acid & Download Squad',
		team: `
Revavroom @ Shell Bell
Ability: Filter
Tera Type: Poison
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Acid Spray
- Screech
- Gunk Shot
- Shift Gear

Muk-Alola @ Shell Bell
Ability: Poison Touch
Tera Type: Dark
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Acid Spray
- Crunch
- Gunk Shot
- Curse

Genesect @ Shock Drive
Ability: Download
Tera Type: Bug
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Techno Blast
- Bug Buzz
- Flash Cannon
- Metal Sound`,
	},
	{
		name: 'The Legacy Defense-Crush Squad',
		team: `
Banette @ Banettite
Ability: Cursed Body
Tera Type: Ghost
EVs: 252 HP / 252 Def / 4 SpD
Impish Nature
- Screech
- Knock Off
- Shadow Claw
- Helping Hand

Metagross @ Metagrossite
Ability: Clear Body
Tera Type: Steel
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Meteor Mash
- Psychic Fangs
- Earthquake
- Hone Claws

Dracovish @ Choice Band
Ability: Strong Jaw
Tera Type: Water
EVs: 252 Atk / 4 SpD / 252 Spe
Adamant Nature
- Fishious Rend
- Outrage
- Crunch
- Psychic Fangs`,
	},
	{
		name: 'The Electric-Terrain Blade & Claw Squad',
		team: `
Electrode-Hisui @ Shell Bell
Ability: Soundproof
Tera Type: Grass
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Screech
- Giga Drain
- Thunderbolt
- Chloroblast

Iron Leaves @ Shell Bell
Ability: Quark Drive
Tera Type: Psychic
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Psyblade
- Leaf Blade
- Swords Dance
- Electric Terrain

Iron Thorns @ Loaded Dice
Ability: Quark Drive
Tera Type: Rock
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Rock Blast
- Wild Charge
- Swords Dance
- Screech`,
	},
	{
		name: 'The Steel Fortress & Screen Control Squad',
		team: `
Claydol @ Light Clay
Ability: Levitate
Tera Type: Ground
EVs: 252 HP / 128 Def / 128 SpD
Calm Nature
- Reflect
- Light Screen
- Mud-Slap
- Earth Power

Registeel @ Shell Bell
Ability: Clear Body
Tera Type: Fighting
EVs: 252 HP / 252 Def / 4 SpD
Impish Nature
- Body Press
- Iron Defense
- Amnesia
- Heavy Slam

Klinklang @ Shell Bell
Ability: Clear Body
Tera Type: Steel
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Gear Grind
- Shift Gear
- Wild Charge
- Screech`,
	},
	{
		name: 'The Digital Voltage & Adaptability Squad',
		team: `
Porygon-Z @ Shell Bell
Ability: Adaptability
Tera Type: Normal
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Tri Attack
- Nasty Plot
- Eerie Impulse
- Recover

Rotom-Wash @ Shell Bell
Ability: Levitate
Tera Type: Electric
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Thunderbolt
- Nasty Plot
- Eerie Impulse
- Hydro Pump

Silvally @ Fairy Memory
Ability: RKS System
Tera Type: Normal
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Multi-Attack
- Swords Dance
- Crunch
- Iron Head`,
	},
	{
		name: 'The Slush Rush & Weather Blitz Squad',
		team: `
Castform @ Icy Rock
Ability: Forecast
Tera Type: Ice
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
- Snowscape
- Weather Ball
- Helping Hand
- Blizzard

Arctozolt @ Choice Band
Ability: Slush Rush
Tera Type: Electric
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Bolt Beak
- Icicle Crash
- Low Kick
- Stomping Tantrum

Arctovish @ Choice Band
Ability: Slush Rush
Tera Type: Water
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Fishious Rend
- Icicle Crash
- Psychic Fangs
- Crunch`,
	},
	{
		name: 'The Heavy Ground & Poison Cleanup Squad',
		team: `
Garbodor @ Shell Bell
Ability: Aftermath
Tera Type: Poison
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Acid Spray
- Gunk Shot
- Stomping Tantrum
- Drain Punch

Golurk @ Golurkite
Ability: No Guard
Tera Type: Ground
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Earthquake
- Shadow Punch
- Dynamic Punch
- Power-Up Punch

Dracozolt @ Choice Band
Ability: Hustle
Tera Type: Electric
EVs: 252 Atk / 4 SpD / 252 Spe
Adamant Nature
- Bolt Beak
- Dragon Claw
- Earthquake
- Aerial Ace`,
	},
];

/**
 * Crackers: the food raid squads, the mixed one, and the ten ranked teams. The list's "3v1 Raid Boss Core" is the mixed
 * squad again, and its shorter ranking repeats the first two of the ten.
 */
export const CRACKERS_TEAMS: BotTeamText[] = [
	{
		name: 'Afternoon Tea & Bakery',
		team: `
Alcremie-Rainbow-Swirl @ Light Clay
Ability: Aroma Veil
Tera Type: Fairy
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Fake Tears
- Decorate
- Light Screen
- Recover

Sinistcha-Masterpiece @ Leftovers
Ability: Hospitality
Tera Type: Grass
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Strength Sap
- Life Dew
- Matcha Gotcha
- Reflect

Polteageist-Antique @ Shell Bell
Ability: Cursed Body
Tera Type: Psychic
EVs: 252 HP / 4 Def / 252 SpA
Modest Nature
IVs: 0 Atk
- Nasty Plot
- Stored Power
- Shadow Ball
- Giga Drain`,
	},
	{
		name: 'Orchard & Harvest',
		team: `
Pecharunt @ Black Sludge
Ability: Poison Puppeteer
Tera Type: Poison
EVs: 252 HP / 128 Def / 128 SpD
Bold Nature
IVs: 0 Atk
- Acid Spray
- Parting Shot
- Recover
- Malignant Chain

Tsareena @ Light Clay
Ability: Queenly Majesty
Tera Type: Grass
EVs: 252 HP / 252 Def / 4 SpD
Impish Nature
IVs: 0 SpA
- Trop Kick
- Reflect
- Light Screen
- Helping Hand

Hydrapple @ Shell Bell
Ability: Regenerator
Tera Type: Dragon
EVs: 252 HP / 4 Def / 252 SpA
Modest Nature
IVs: 0 Atk
- Nasty Plot
- Earth Power
- Fickle Beam
- Giga Drain`,
	},
	{
		name: 'Forest Floor & Foragers',
		team: `
Toedscruel @ Wide Lens
Ability: Mycelium Might
Tera Type: Ground
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Screech
- Acid Spray
- Reflect
- Giga Drain

Amoonguss @ Rocky Helmet
Ability: Regenerator
Tera Type: Water
EVs: 252 HP / 160 Def / 96 SpD
Calm Nature
IVs: 0 Atk
- Clear Smog
- Pollen Puff
- Foul Play
- Synthesis

Breloom @ Shell Bell
Ability: Technician
Tera Type: Fighting
EVs: 252 HP / 252 Atk / 4 Def
Adamant Nature
IVs: 0 SpA
- Swords Dance
- Drain Punch
- Seed Bomb
- Mach Punch`,
	},
	{
		name: 'The Best-Of Food Squad',
		team: `
Pecharunt @ Black Sludge
Ability: Poison Puppeteer
Tera Type: Poison
EVs: 252 HP / 128 Def / 128 SpD
Bold Nature
IVs: 0 Atk
- Acid Spray
- Parting Shot
- Recover
- Malignant Chain

Alcremie-Rainbow-Swirl @ Light Clay
Ability: Aroma Veil
Tera Type: Fairy
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Decorate
- Fake Tears
- Light Screen
- Recover

Hydrapple @ Shell Bell
Ability: Regenerator
Tera Type: Dragon
EVs: 252 HP / 4 Def / 252 SpA
Modest Nature
IVs: 0 Atk
- Nasty Plot
- Earth Power
- Fickle Beam
- Giga Drain`,
	},
	{
		name: 'Top-Tier Doubles Core',
		team: `
Amoonguss @ Rocky Helmet
Ability: Regenerator
Tera Type: Water
EVs: 252 HP / 164 Def / 92 SpD
Relaxed Nature
IVs: 0 Atk / 0 Spe
- Giga Drain
- Rage Powder
- Pollen Puff
- Clear Smog

Sinistcha-Masterpiece @ Sitrus Berry
Ability: Hospitality
Tera Type: Fairy
EVs: 252 HP / 156 Def / 100 SpD
Relaxed Nature
IVs: 0 Atk / 0 Spe
- Matcha Gotcha
- Trick Room
- Strength Sap
- Rage Powder

Tatsugiri-Stretchy @ Tatsugirinite
Ability: Storm Drain
Tera Type: Stellar
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
IVs: 0 Atk
- Draco Meteor
- Muddy Water
- Icy Wind
- Protect`,
	},
	{
		name: 'Bulky Offense Core',
		team: `
Pecharunt @ Heavy-Duty Boots
Ability: Poison Puppeteer
Tera Type: Dark
EVs: 252 HP / 4 Def / 252 Spe
Timid Nature
IVs: 0 Atk
- Malignant Chain
- Shadow Ball
- Parting Shot
- Recover

Hydrapple @ Assault Vest
Ability: Regenerator
Tera Type: Steel
EVs: 248 HP / 8 Def / 252 SpA
Modest Nature
IVs: 0 Atk
- Fickle Beam
- Giga Drain
- Earth Power
- Tera Blast

Chesnaught @ Chesnaughtite
Ability: Bulletproof
Tera Type: Steel
EVs: 252 HP / 252 Def / 4 SpD
Impish Nature
IVs: 0 SpA
- Body Press
- Wood Hammer
- Drain Punch
- Synthesis`,
	},
	{
		name: 'Decorate + Stored Power Hyper Offense',
		team: `
Alcremie-Rainbow-Swirl @ Babiri Berry
Ability: Aroma Veil
Tera Type: Fairy
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Decorate
- Dazzling Gleam
- Helping Hand
- Protect

Polteageist-Antique @ Focus Sash
Ability: Weak Armor
Tera Type: Psychic
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
IVs: 0 Atk
- Shell Smash
- Stored Power
- Shadow Ball
- Protect

Amoonguss @ Sitrus Berry
Ability: Regenerator
Tera Type: Dark
EVs: 252 HP / 164 Def / 92 SpD
Relaxed Nature
IVs: 0 Atk / 0 Spe
- Rage Powder
- Giga Drain
- Pollen Puff
- Protect`,
	},
	{
		name: 'Sun Speed & Breaker Core',
		team: `
Scovillain @ Scovillainite
Ability: Chlorophyll
Tera Type: Fire
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
IVs: 0 Atk
- Flamethrower
- Solar Beam
- Sunny Day
- Protect

Tsareena @ Wide Lens
Ability: Queenly Majesty
Tera Type: Ice
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Power Whip
- Triple Axel
- High Jump Kick
- Protect

Dachsbun @ Leftovers
Ability: Well-Baked Body
Tera Type: Steel
EVs: 252 HP / 252 Def / 4 SpD
Impish Nature
IVs: 0 SpA
- Body Press
- Play Rough
- Wish
- Protect`,
	},
	{
		name: 'Trick Room Dragon-Pie Core',
		team: `
Gourgeist-Super @ Colbur Berry
Ability: Frisk
Tera Type: Ghost
EVs: 252 HP / 252 Def / 4 SpD
Relaxed Nature
IVs: 0 SpA / 0 Spe
- Trick Room
- Poltergeist
- Power Whip
- Synthesis

Exeggutor-Alola @ Choice Specs
Ability: Frisk
Tera Type: Fire
EVs: 252 HP / 4 Def / 252 SpA
Quiet Nature
IVs: 0 Atk / 0 Spe
- Draco Meteor
- Leaf Storm
- Flamethrower
- Giga Drain

Appletun @ Leftovers
Ability: Thick Fat
Tera Type: Steel
EVs: 252 HP / 4 Def / 252 SpA
Quiet Nature
IVs: 0 Atk / 0 Spe
- Apple Acid
- Dragon Pulse
- Draco Meteor
- Recover`,
	},
	{
		name: 'Fast Pressure & Priority Core',
		team: `
Breloom @ Focus Sash
Ability: Technician
Tera Type: Fighting
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Bullet Seed
- Mach Punch
- Swords Dance
- Rock Tomb

Toedscruel @ Covert Cloak
Ability: Mycelium Might
Tera Type: Ghost
EVs: 252 HP / 4 Def / 252 Spe
Timid Nature
IVs: 0 Atk
- Earth Power
- Giga Drain
- Knock Off
- Rapid Spin

Slurpuff @ Sitrus Berry
Ability: Unburden
Tera Type: Fairy
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Belly Drum
- Play Rough
- Drain Punch
- Thief`,
	},
	{
		name: 'Snow & Terrain Control Core',
		team: `
Vanilluxe @ Light Clay
Ability: Snow Warning
Tera Type: Ground
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
IVs: 0 Atk
- Aurora Veil
- Blizzard
- Freeze-Dry
- Flash Cannon

Arboliva @ Leftovers
Ability: Seed Sower
Tera Type: Water
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Giga Drain
- Earth Power
- Helping Hand
- Strength Sap

Sirfetch’d @ Leek
Ability: Scrappy
Tera Type: Fighting
EVs: 4 HP / 252 Atk / 252 Spe
Adamant Nature
IVs: 0 SpA
- Close Combat
- Leaf Blade
- Brave Bird
- First Impression`,
	},
	{
		name: 'Sun & Dark/Grass Balance Core',
		team: `
Vileplume @ Black Sludge
Ability: Effect Spore
Tera Type: Fire
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Sludge Bomb
- Giga Drain
- Strength Sap
- Moonblast

Shiftry @ Focus Sash
Ability: Wind Rider
Tera Type: Dark
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Knock Off
- Leaf Blade
- Sucker Punch
- Tailwind

Flapple @ Heavy-Duty Boots
Ability: Hustle
Tera Type: Dragon
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Grav Apple
- Outrage
- Dragon Dance
- Sucker Punch`,
	},
	{
		name: 'Sun & Quiver Dance Core',
		team: `
Bellossom @ Leftovers
Ability: Chlorophyll
Tera Type: Fire
EVs: 252 HP / 4 Def / 252 Spe
Timid Nature
IVs: 0 Atk
- Quiver Dance
- Giga Drain
- Strength Sap
- Tera Blast

Sunflora @ Choice Specs
Ability: Solar Power
Tera Type: Fire
EVs: 4 HP / 252 SpA / 252 Spe
Modest Nature
IVs: 0 Atk
- Solar Beam
- Weather Ball
- Earth Power
- Leaf Storm

Tropius @ Sitrus Berry
Ability: Harvest
Tera Type: Steel
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Sunny Day
- Air Slash
- Solar Beam
- Protect`,
	},
	{
		name: 'Defend Order Gimmick Core',
		team: `
Cherrim @ Heat Rock
Ability: Flower Gift
Tera Type: Fire
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Sunny Day
- Petal Blizzard
- Helping Hand
- Protect

Farfetch’d @ Leek
Ability: Defiant
Tera Type: Flying
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Brave Bird
- Leaf Blade
- First Impression
- Knock Off

Vespiquen @ Heavy-Duty Boots
Ability: Pressure
Tera Type: Steel
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
IVs: 0 Atk
- Attack Order
- Defend Order
- Helping Hand
- Roost`,
	},
];
