/**
 * Team Raid teammate bots: Jim Bot and Crackers fill open seats in a raid party, so one or two people can raid.
 *
 * Players choose which bots join (the buttons on the raid lobby card, or `/raid addbot`). In every raid, random or
 * chosen teams, a bot brings one of its own teams at random (see raid-bot-teams.ts). It plays by the party's rules:
 * - It gets its own part of the Team question. Its chance of getting it right comes from the mean math rating of the
 *   people in the raid against the question's rating, like a player with that rating (see quiz-ratings). Someone
 *   without a rating yet counts as the starting 1500.
 * - It thinks for a while, less when the question is easy for it, and the time sets its damage like anyone's: 2x, 1x or
 *   0.5x. Once every person in the party is done, it doesn't keep them waiting.
 * - Right: the move sim/raid-teammate-ai.ts picks. Wrong: a random move that does no damage to the boss.
 * - It answers Team Meteor too, with the same kind of chance.
 * server/team-raid.ts runs the rounds; this file is who the bots are and how good they are.
 */
import { isTeraBoss } from '../sim/raid-boss-ai';
import * as Glicko from './glicko2';
import * as QuizRatings from './quiz-ratings';
import { type BotTeamText, CRACKERS_TEAMS, JIM_BOT_TEAMS } from './raid-bot-teams';

export type RaidBotId = 'jimbot' | 'crackers';
export interface RaidBot {
	id: RaidBotId;
	name: string;
	/** trainer sprite; a name with a dot is a file in config/avatars, which the client loads from this server.
	 * Change the number after the ? along with the file, or browsers keep showing the old one for hours. */
	avatar: string;
	/** for buttons and cards (HTML) */
	icon: string;
	/** what it is, for the rules */
	about: string;
	teams: BotTeamText[];
	/** what it says when the raid starts */
	greet: (team: string) => string;
}
export const RAID_BOTS: Record<RaidBotId, RaidBot> = {
	jimbot: {
		id: 'jimbot', name: 'Jim Bot', avatar: 'jimbot.png?2', icon: '&#129302;', about: 'robot Pok&eacute;mon that shred stats',
		teams: JIM_BOT_TEAMS,
		greet: team => `BEEP BOOP. Jim Bot online. Loading: ${team}.`,
	},
	crackers: {
		id: 'crackers', name: 'Crackers', avatar: 'baker', icon: '&#127850;', about: 'food and garden Pok&eacute;mon',
		teams: CRACKERS_TEAMS,
		greet: team => `Crackers is here, and lunch is served! On the menu: ${team}.`,
	},
};
export const BOT_IDS = Object.keys(RAID_BOTS) as RaidBotId[];

/** "jim", "Jim Bot", "crackers" -> the bot's id */
export function parseBot(text: string): RaidBotId | null {
	const id = toID(text);
	if (['jim', 'jimbot'].includes(id)) return 'jimbot';
	if (['cracker', 'crackers', 'crackersbot'].includes(id)) return 'crackers';
	return null;
}

/** Part A, B or C is one step of its question, so it's this much easier than the whole question, in rating points. */
export const PART_EASIER = 100;
/** a bot is never surer or more lost than this */
const CHANCE_LIMITS = [0.05, 0.95];

/** The mean math rating of the people in the party; new players count as the starting rating. */
export function meanRating(userids: readonly string[]): number {
	if (!userids.length) return Glicko.START_RATING;
	const book = QuizRatings.ratings();
	return userids.reduce((sum, id) => sum + QuizRatings.realRating(book.player(id), 'math').rating, 0) / userids.length;
}
/** How likely a bot is to get a Team question right. `part`: only one of its parts A-C, not the whole question. */
export function correctChance(rating: number, difficulty: number | undefined, part: boolean): number {
	const question = difficulty === undefined ? Glicko.START_RATING : QuizRatings.difficultyToRating(difficulty);
	const chance = Glicko.expectedScore(
		{ ...Glicko.newRating(), rating },
		{ ...Glicko.newRating(), rating: question - (part ? PART_EASIER : 0), rd: QuizRatings.START_RD['estimate'] }
	);
	return Math.min(Math.max(chance, CHANCE_LIMITS[0]), CHANCE_LIMITS[1]);
}
/** How long a bot takes on a question with this many seconds: 15% of the time at least, more for one that's hard for it. */
export function thinkSeconds(total: number, chance: number, rng: () => number = Math.random): number {
	const longest = 0.35 + 0.5 * (1 - chance);
	return total * (0.15 + (longest - 0.15) * rng());
}

/** Rotom's forms and the move each one gets */
const ROTOM_FORMS: [species: string, type: string, move: string][] = [
	['Rotom-Wash', 'Water', 'Hydro Pump'], ['Rotom-Heat', 'Fire', 'Overheat'], ['Rotom-Mow', 'Grass', 'Leaf Storm'],
	['Rotom-Frost', 'Ice', 'Blizzard'], ['Rotom-Fan', 'Flying', 'Air Slash'],
];
/** The boss's types, from its packed team; a Tera boss is its Tera type from its first move on. */
function bossTypes(bossTeam: string): string[] {
	const boss = Teams.unpack(bossTeam)?.[0];
	if (!boss) return [];
	if (isTeraBoss(boss) && boss.teraType && boss.teraType !== 'Stellar') return [boss.teraType];
	return Dex.species.get(boss.species || boss.name).types;
}
/** The option that hits these types hardest; the first one on a tie. */
function bestType<T>(options: T[], typeOf: (option: T) => string, types: string[]): T {
	const score = (option: T) => {
		if (types.some(type => !Dex.getImmunity(typeOf(option), type))) return -10;
		return types.reduce((sum, type) => sum + Dex.getEffectiveness(typeOf(option), type), 0);
	};
	return options.reduce((best, option) => score(option) > score(best) ? option : best);
}
/** Silvally's Memory, Genesect's Drive and Rotom's form are whatever the boss is weakest to. */
function fitToBoss(set: PokemonSet, types: string[]) {
	const base = Dex.species.get(set.species).baseSpecies;
	if (!types.length) return;
	if (base === 'Rotom') {
		const [species, , move] = bestType(ROTOM_FORMS, form => form[1], types);
		const signature = ROTOM_FORMS.map(form => form[2]);
		set.moves = set.moves.map(m => signature.includes(m) ? move : m);
		set.species = set.name = species;
		return;
	}
	const kind = base === 'Silvally' ? 'onMemory' : base === 'Genesect' ? 'onDrive' : null;
	if (!kind) return;
	const items = Dex.items.all().filter(item => item[kind] && item.forcedForme && item.gen <= 9);
	const item = bestType(items, option => option[kind]!, types);
	set.item = item.name;
	set.species = item.forcedForme!;
	set.name = base;
}

export interface RaidBotEntry {
	id: RaidBotId;
	/** packed */
	team: string;
	teamName: string;
}
/** One of the bot's teams at random, ready for a raid against this boss. */
export function makeBotEntry(id: RaidBotId, bossTeam = '', rng: () => number = Math.random): RaidBotEntry {
	const { teams } = RAID_BOTS[id];
	const picked = teams[Math.floor(rng() * teams.length)];
	return { id, team: packTeam(picked, bossTeam), teamName: picked.name };
}
export function packTeam(picked: BotTeamText, bossTeam = ''): string {
	const sets = Teams.import(picked.team)!;
	const types = bossTypes(bossTeam);
	for (const set of sets) {
		set.level = 100;
		set.species ||= set.name;
		fitToBoss(set, types);
	}
	return Teams.pack(sets);
}
