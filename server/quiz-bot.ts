/**
 * 1v1 quiz bot: practice AMC or FAMAT quiz battles alone.
 *
 * `/quizbot [auto|easy|normal|hard]` starts a Gen 9 Random Battle against "Mr. Commuting", a server-run player.
 * Any two-player format works: `/quizbot hard, gen9vgc2025regi`, or challenge "Mr. Commuting" from the client in
 * any format with your own team. For bring-your-own-team formats the bot builds a legal team from random-battle
 * sets (see makeBotTeam). The player gets the usual problem before every move. The bot plays by the
 * same rules:
 * - Before each move it "answers" a problem drawn from the player's own setting (AMC 8 / 10 / 12 / Mix, or the
 *   FAMAT division and test), after a short think. How often it gets one right depends on the difficulty, the
 *   level or division, and how late the problem is on its test (later problems are harder).
 * - Right: it uses the move the raid boss AI (sim/raid-boss-ai.ts) picks. Easy plays loosely, Hard sharply.
 * - Wrong: a random legal move, and the player's active Pokemon gets a random +1, just like a player's miss.
 * He goes easy on a player in their first battle against him, and a little less in each of the next 3 (see WARM_UP).
 * When one of its Pokemon faints it sends in the one that hits hardest, and it Terastallizes when that pays off.
 * What he says during the battle is in server/quiz-bot-chat.ts.
 */
import { Utils } from '../lib';
import { Teams } from '../sim/teams';
import { QuizBotChat } from './quiz-bot-chat';
import * as BlitzPriority from './blitz-priority';
import * as QuizGate from './quiz-gate';
import * as QuizHistory from './quiz-history';
import * as QuizRatings from './quiz-ratings';
import * as QuizSkills from './quiz-skills';
import type { RoomBattle, RoomBattlePlayer } from './room-battle';

export const BOT_NAME = 'Mr. Commuting';
/** toID(BOT_NAME), written out: this module also loads in child processes where toID isn't a global yet */
export const BOT_ID = 'mrcommuting';
/** trainer sprite, in battle and on his user card. The dot makes the client load it from this server's config/avatars. */
export const BOT_AVATAR = 'mrcommuting.png';
export const DEFAULT_FORMAT = 'gen9randombattle';

/** what the player picks; auto = by their ratings (see autoPlan) */
export type Difficulty = 'auto' | 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['auto', 'easy', 'normal', 'hard'];
/** How well he plays: 0 = Easy, 1 = Normal, 2 = Hard, and anything between. */
export type Strength = number;
const STRENGTH = { easy: 0, normal: 1, hard: 2 };
/** The value at this strength, from the ones for Easy, Normal and Hard. */
function at(strength: Strength, values: [number, number, number]) {
	const s = Math.min(Math.max(strength, 0), 2);
	const i = Math.min(Math.floor(s), 1);
	return values[i] + (values[i + 1] - values[i]) * (s - i);
}
/** chance of a right answer on an average problem */
const BASE_CHANCE: [number, number, number] = [0.45, 0.65, 0.85];
/** how loosely he picks moves (`noise` in sim/raid-boss-ai.ts) */
const NOISE: [number, number, number] = [0.9, 0.45, 0.15];
export function noiseFor(strength: Strength) {
	return at(strength, NOISE).toFixed(3);
}
/** share of the problem's time limit the bot spends thinking: the shortest and the longest */
const THINK_SHARE: [number, number, number][] = [[0.2, 0.12, 0.08], [0.4, 0.3, 0.2]];
/**
 * Blitz: the share of the 45 seconds his answer counts as having taken, for his priority. It's what a person might
 * need. He locks in sooner than that, so that nobody waits for him.
 */
const BLITZ_SHARE: [number, number, number][] = [[0.55, 0.35, 0.2], [0.95, 0.75, 0.55]];
const THINK_MIN_MS = 3000;
const THINK_MAX_MS = 15000;

/** easier levels and divisions: the bot is right more often */
const LEVEL_SHIFT: Record<string, number> = { '8': 0.1, '10': 0, '12': -0.1 };
/** on top of the shift for a problem's place, which is high for all the battle ones */
const AIME_SHIFT = -0.15;
const DIVISION_SHIFT: Record<string, number> = {
	'Algebra I': 0.05, 'Geometry': 0.05, 'Theta': 0, 'Algebra II': 0,
	'Precalculus': -0.05, 'Statistics': -0.05, 'Calculus': -0.1,
};

/**
 * A player's first battles against him are a warm-up: he plays like Easy with no signature Pokemon, and each step says
 * what is added to his chance of a right answer and what his team's levels are multiplied by. In Random Battles, a
 * beginner who gets 30 to 50% of their problems right wins about 85%, 75%, 50% and 40% of them, and then about 10% on
 * Normal (test/scripts/quiz-bot/warm-up-sim.js).
 */
export const WARM_UP = [
	{ chance: -0.2, levels: 0.88 },
	{ chance: -0.1, levels: 0.93 },
	{ chance: 0, levels: 0.97 },
	{ chance: 0, levels: 1 },
];
/** How many battles against him this player has had a problem in. */
export function battlesPlayed(userid: string) {
	const battles = new Set<string>();
	for (const answer of QuizHistory.historyOf(userid).answers) {
		if (answer.mode === 'bot' || answer.vsBot) battles.add(answer.battle || '');
	}
	return battles.size;
}
/** Which warm-up battle this player's next one is, from 1, or 0 for a normal one. After the first, Hard skips the rest. */
export function warmUpFor(userid: string, difficulty: Difficulty) {
	const played = battlesPlayed(userid);
	return played >= WARM_UP.length || (played && difficulty === 'hard') ? 0 : played + 1;
}

/** How he plays one battle. */
export interface Plan {
	/** at math: how often he's right, and how long he takes */
	strength: Strength;
	/** at battling: how well he picks moves */
	skill: Strength;
	/** what his team's levels are multiplied by; only without aces */
	levels: number;
	/** he brings his signature Pokemon, and sometimes Peter Principal */
	aces: boolean;
}
/** Where `value` is between two numbers, from 0 (at `from` or below) to 1 (at `to` or above). */
function between(value: number, from: number, to: number) {
	return Math.min(Math.max((value - from) / (to - from), 0), 1);
}
/** ranked battles before a player's battle rating counts in full on Auto */
export const RANKED_TO_COUNT = 10;
/**
 * Auto: his plan against a player with these ratings. A new player's ratings start at 1500, where he's like the last
 * warm-up battle.
 * - Math rating: how often he's right and how long he takes. Easy up to 1500, Normal at 1900, Hard from 2200.
 * - Battle rating: how well he picks moves, on the same scale, and his team. His levels are lower below 1400 (10% lower
 *   at 1100), and aces come in more and more of his battles from 1600, and in all from 1900. The team matters far more
 *   than the moves.
 */
export function autoPlan(math: number, battle = math, rng: () => number = Math.random): Plan {
	const strengthAt = (rating: number) => between(rating, 1500, 1900) + between(rating, 1900, 2200);
	const aces = rng() < between(battle, 1600, 1900);
	return {
		strength: strengthAt(math), skill: strengthAt(battle), aces,
		levels: aces ? 1 : 0.9 + 0.1 * between(battle, 1100, 1400),
	};
}
/**
 * The two ratings Auto goes by. Battles against him don't move the battle rating, so the math rating stands in for it
 * until they've played ranked, and counts for less with each ranked battle. Ratings set by an admin don't count, like
 * for the odds in Skills.
 */
export function autoRatings(userid: string) {
	const player = QuizRatings.ratings().player(userid);
	const math = QuizRatings.realRating(player, 'math').rating;
	const battle = QuizRatings.realRating(player, 'battle').rating;
	return { math, battle: math + (battle - math) * between(player.battles, 0, RANKED_TO_COUNT) };
}
/** His plan for a battle with this player. */
export function planFor(userid: string, difficulty: Difficulty, warmUp = 0): Plan {
	const easy = STRENGTH.easy;
	if (warmUp) return { strength: easy, skill: easy, levels: WARM_UP[warmUp - 1].levels, aces: false };
	if (difficulty !== 'auto') return { strength: STRENGTH[difficulty], skill: STRENGTH[difficulty], levels: 1, aces: true };
	const { math, battle } = autoRatings(userid);
	return autoPlan(math, battle);
}
/** "Normal", or "between Easy and Normal" */
export function strengthName(strength: Strength) {
	const names = ['Easy', 'Normal', 'Hard'];
	const near = Math.round(strength);
	if (Math.abs(strength - near) <= 0.2) return `about ${names[near]}`;
	return `between ${names[Math.floor(strength)]} and ${names[Math.ceil(strength)]}`;
}

const prefs = new Map<string, Difficulty>();
export function parseDifficulty(text: string): Difficulty | null {
	const id = toID(text);
	if (['auto', 'a', 'rating'].includes(id)) return 'auto';
	if (['easy', 'e', '1'].includes(id)) return 'easy';
	if (['normal', 'medium', 'n', 'm', '2'].includes(id)) return 'normal';
	if (['hard', 'h', '3'].includes(id)) return 'hard';
	return null;
}
export function getDifficulty(userid: string): Difficulty {
	return prefs.get(userid) || 'auto';
}
export function setDifficulty(userid: string, difficulty: Difficulty) {
	prefs.set(userid, difficulty);
}
export function difficultyName(difficulty: Difficulty) {
	return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}

/** How likely the bot is to get this problem right (no problem data: just how strong he is). */
export function correctChance(strength: Strength, q: QuizGate.QuizQuestion | null): number {
	let chance = at(strength, BASE_CHANCE);
	if (q) {
		const famat = q.contest === 'famat';
		const total = q.of || (famat ? 30 : 25);
		const position = Math.min(Math.max((q.num - 1) / (total - 1), 0), 1);
		chance += 0.1 - 0.2 * position;
		if (q.contest === 'aime') chance += AIME_SHIFT;
		else if (q.contest !== 'mathcounts') chance += famat ? DIVISION_SHIFT[q.division || ''] || 0 : LEVEL_SHIFT[String(q.level)] || 0;
	}
	return Math.min(Math.max(chance, 0.05), 0.97);
}

export function thinkMs(strength: Strength, q: QuizGate.QuizQuestion | null, rng: () => number = Math.random) {
	const seconds = q ? QuizGate.secondsFor(q) : QuizGate.QUIZ_SECONDS;
	const [lo, hi] = THINK_SHARE.map(share => at(strength, share));
	const ms = seconds * 1000 * (lo + (hi - lo) * rng());
	return Math.round(Math.min(Math.max(ms, THINK_MIN_MS), THINK_MAX_MS));
}

export function blitzMs(strength: Strength, rng: () => number = Math.random) {
	const [lo, hi] = BLITZ_SHARE.map(share => at(strength, share));
	return Math.round(QuizGate.BLITZ_SECONDS * 1000 * (lo + (hi - lo) * rng()));
}

export function questionLabel(q: QuizGate.QuizQuestion) {
	return `${q.exam} #${q.num}`;
}

/** Can the bot play this format? Any two-player format (singles, doubles, triples), but not Team Raid. */
export function botFormatError(formatid: string): string | null {
	const format = Dex.formats.get(formatid);
	if (!format.exists || format.effectType !== 'Format') return `"${formatid}" isn't a format on this server.`;
	if (format.playerCount !== 2 || ['freeforall', 'multi'].includes(format.gameType)) {
		return `${BOT_NAME} only plays two-player formats (singles or doubles), not ${format.name}.`;
	}
	return null;
}

/** Random-team formats whose sets the bot can borrow: same mod first, then same gen; same game type first. */
function setSources(format: Format): string[] {
	const all = Dex.formats.all().filter(f => f.team && f.effectType === 'Format' && f.playerCount === 2 &&
		!['freeforall', 'multi'].includes(f.gameType) && !f.team.includes('Factory') && !f.team.includes('BSS'));
	const gameType = format.gameType || 'singles';
	const rank = (f: Format) => (f.mod === format.mod ? 0 : 4) + (f.gameType === gameType ? 0 : 2) +
		(f.team === 'random' ? 0 : 1);
	return all.filter(f => f.mod === format.mod || Dex.forFormat(f).gen === Dex.forFormat(format).gen)
		.sort((a, b) => rank(a) - rank(b)).map(f => f.id).slice(0, 6);
}

/**
 * The bot's signature Pokemon: one per team, picked at random each battle (Tera Rabsca, G-Max Orbeetle or Mega
 * Heracross), in any format. It is put on the team as written, without the format's checks, and the battle is told
 * (`>quizbotsig`) about its custom stats, ability and power, so Tera, Gigantamax and Mega Evolution work in any gen.
 */
export interface Signature {
	species: string;
	/** the power it uses on its first move; the battle enables it for this Pokemon even where the format can't */
	power: 'tera' | 'dynamax' | 'mega';
	/** custom base stats by forme name, applied whenever it is in that forme */
	stats: { [forme: string]: Partial<StatsTable> };
	/** ability after Mega Evolving */
	megaAbility?: string;
	/** its level in random formats (others use the format's level) */
	randomLevel: number;
	/** teammates it's built around (species ids), drawn before random ones */
	partners: { singles: string[], doubles: string[] };
	set: Omit<PokemonSet, 'level'>;
}
const SPREAD = (stats: Partial<StatsTable>): StatsTable => ({
	hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...stats,
});
const IVS: StatsTable = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
export const TERA_RABSCA: Signature = {
	species: 'Rabsca', power: 'tera', randomLevel: 91,
	stats: { 'Rabsca': { spa: 120, spe: 150 } },
	set: {
		name: 'Daily Grind', species: 'Rabsca', item: 'Twisted Spoon', ability: 'Psychic Surge', gender: '',
		moves: ['Expanding Force', 'Bug Buzz', 'Protect', 'Earth Power'], nature: 'Timid', teraType: 'Psychic',
		evs: SPREAD({ hp: 4, spa: 252, spe: 252 }), ivs: IVS,
	},
	partners: {
		// fast pivots and setup sweepers that love Psychic Terrain's priority block
		singles: [
			'hawlucha', 'sneasler', 'polteageist', 'ironvaliant', 'greattusk', 'kingambit', 'volcarona', 'roaringmoon',
			'gholdengo', 'dragapult', 'weavile', 'heatran', 'corviknight', 'tinglu', 'cinderace',
		],
		// spread Expanding Force partners, Tailwind / redirection support
		doubles: [
			'chiyu', 'ironcrown', 'armarouge', 'hatterene', 'tornadus', 'whimsicott', 'urshifurapidstrike',
			'ogerponhearthflame', 'maushold', 'incineroar', 'fluttermane', 'landorus', 'farigiraf', 'gallade', 'primarina',
		],
	},
};
const ORBEETLE_STATS = { hp: 90, atk: 45, def: 115, spa: 145, spd: 125, spe: 120 };
export const GMAX_ORBEETLE: Signature = {
	species: 'Orbeetle', power: 'dynamax', randomLevel: 86,
	stats: { 'Orbeetle': ORBEETLE_STATS, 'Orbeetle-Gmax': ORBEETLE_STATS },
	set: {
		// Psychic becomes the buffed G-Max Gravitas; Earth Power and Focus Blast never miss or get resisted under Gravity
		name: 'Heavy Burden', species: 'Orbeetle', item: 'Life Orb', ability: 'Orbital Command', gender: '', gigantamax: true,
		moves: ['Psychic', 'Earth Power', 'Focus Blast', 'Bug Buzz'], nature: 'Timid', teraType: 'Psychic',
		evs: SPREAD({ hp: 4, spa: 252, spe: 252 }), ivs: IVS,
	},
	partners: {
		singles: [
			'zygarde', 'darkrai', 'excadrill', 'landorustherian', 'koraidon', 'miraidon', 'tinglu', 'hooh', 'arceusground',
			'calyrexshadow', 'kyuremwhite', 'yveltal', 'garchomp', 'deoxysspeed', 'corviknight',
		],
		doubles: [
			'groudon', 'landorus', 'dracozolt', 'kyogre', 'indeedeef', 'chiyu', 'calyrexshadow', 'fluttermane', 'incineroar',
			'tornadus', 'venusaur', 'lilliganthisui', 'rhyperior', 'ogerponhearthflame', 'porygon2', 'tyranitar',
		],
	},
};
export const MEGA_HERACROSS: Signature = {
	species: 'Heracross', power: 'mega', randomLevel: 80, megaAbility: 'Speed Boost',
	// the Ubers spread: 80 HP / 185 Atk / 100 Def / 40 SpA / 95 SpD / 125 Spe
	stats: { 'Heracross-Mega': { atk: 185, def: 100, spa: 40, spd: 95, spe: 125 } },
	set: {
		name: 'Rush Hour', species: 'Heracross', item: 'Heracronite', ability: 'Moxie', gender: '',
		moves: ['Close Combat', 'Megahorn', 'First Impression', 'Stone Edge'], nature: 'Jolly', teraType: 'Bug',
		evs: SPREAD({ atk: 252, def: 4, spe: 252 }), ivs: IVS,
	},
	partners: {
		// wallbreakers, hazard setters and pivots that clear its checks
		singles: [
			'koraidon', 'miraidon', 'necrozmaduskmane', 'zaciancrowned', 'calyrexshadow', 'eternatus', 'tinglu',
			'arceusground', 'groudon', 'deoxysspeed', 'hooh', 'kyogre', 'giratinaorigin', 'yveltal', 'tapulele',
		],
		// Fake Out / priority protection, redirection for its Flying weakness, speed control
		doubles: [
			'indeedeef', 'calyrexshadow', 'miraidon', 'koraidon', 'zaciancrowned', 'ogerponwellspring', 'tornadus',
			'incineroar', 'chiyu', 'fluttermane', 'ragingbolt', 'kyogre', 'farigiraf', 'whimsicott', 'lunala',
		],
	},
};
export const SIGNATURES = [TERA_RABSCA, GMAX_ORBEETLE, MEGA_HERACROSS];
/** Gen 1-3 have no abilities, held items or Physical/Special split to speak of, so no signature there */
const SIGNATURE_MIN_GEN = 4;

/** Blitz's ban on Psychic Terrain and Psychic Surge (data/rulesets.ts) */
function hasTerrainClause(format: Format) {
	return Dex.formats.getRuleTable(format).has('psychicterrainclause');
}

/** A random signature for this battle, or null in Gen 1-3. */
export function pickSignature(format: Format, rng: () => number = Math.random): Signature | null {
	if (Dex.forFormat(format).gen < SIGNATURE_MIN_GEN) return null;
	// Blitz bans Psychic Surge, so Tera Rabsca stays home
	const signatures = hasTerrainClause(format) ? SIGNATURES.filter(sig => !Teams.breaksTerrainClause(sig.set)) : SIGNATURES;
	return signatures[Math.floor(rng() * signatures.length)];
}

/** The signature's set for this format: moves the format's gen doesn't have are dropped. */
function signatureSet(sig: Signature, dex: ModdedDex, level?: number): PokemonSet {
	const set = Utils.deepClone(sig.set) as PokemonSet;
	set.moves = set.moves.filter(move => dex.moves.get(move).exists);
	if (level) set.level = level;
	return set;
}

/** how often Serperior, with its Dunce Cap, is one of the partners */
const SERPERIOR_CHANCE = 1 / 3;
export const SERPERIOR_NAME = 'Peter Principal';

/** the most Ubers and AG Pokemon on his team besides the signature, where the format doesn't make the team */
export const MAX_UBERS = 2;
/** Is this an Ubers or AG Pokemon in this format's gen (or one that Mega Evolves into one)? */
export function isUber(set: PokemonSet, format: Format) {
	const dex = Dex.forFormat(format);
	const doubles = (format.gameType || 'singles') !== 'singles';
	const natDex = /national ?dex|natdex/i.test(format.name);
	const species = dex.species.get(set.species);
	const mega = dex.items.get(set.item).megaStone?.[species.baseSpecies];
	return [species, ...(mega ? [dex.species.get(mega)] : [])].some(({ tier, natDexTier, doublesTier, tags }) => {
		if (doubles) return doublesTier === 'DUber' || tags.includes('Restricted Legendary');
		// one that's not in the gen's own games has only a National Dex tier
		return ['Uber', '(Uber)', 'AG'].includes(natDex || tier === 'Illegal' ? natDexTier : tier);
	});
}

/**
 * Shuffled random-battle sets for the signature's partners that exist in the format's gen, sometimes with Serperior in
 * front. Random formats get only Serperior: the rest of that team is as random as the player's.
 */
function partnerSets(sig: Signature, format: Format): PokemonSet[] {
	const dex = Dex.forFormat(format);
	const doubles = (format.gameType || 'singles') !== 'singles';
	let generator: any = null;
	for (const id of [`gen${dex.gen}randombattle`, 'gen9randombattle']) {
		try {
			generator = Teams.getGenerator(id);
			break;
		} catch {}
	}
	if (!generator) return [];
	const sets: PokemonSet[] = [];
	const ids = format.team ? [] : Utils.shuffle([...(doubles ? sig.partners.doubles : sig.partners.singles)]);
	if (Math.random() < SERPERIOR_CHANCE) {
		// a few sets to pick from where they're checked, since some formats ban Tera Blast, which half of them have
		ids.unshift(...Array(format.team ? 1 : 5).fill('serperior'));
	}
	for (const id of ids) {
		// partners from later gens (Koraidon in a Gen 7 format) are skipped
		const species = dex.species.get(id);
		if (!species.exists || species.gen > dex.gen) continue;
		try {
			const set = generator.randomSet(id, {}, false, doubles) as PokemonSet;
			// Gen 5's has no Contrary, so there's no joke
			if (id === 'serperior' && withDunceCap(set, dex) === set) continue;
			sets.push(set);
		} catch {}
	}
	return sets;
}

/** His Serperior holds Dunce Cap: with Contrary, his wrong answers raise its stats. Any other set stays as it is. */
export function withDunceCap(set: PokemonSet, dex: ModdedDex): PokemonSet {
	if (dex.species.get(set.species).id !== 'serperior' || toID(set.ability) !== 'contrary') return set;
	return { ...set, item: 'Dunce Cap' };
}

/** The finished team, packed, with a nickname for his Serperior (the signatures have theirs in their sets). */
function packTeam(team: PokemonSet[], dex: ModdedDex) {
	return Teams.pack(team.map(set => (
		dex.species.get(set.species).id === 'serperior' ? { ...set, name: SERPERIOR_NAME } : set
	)));
}

export interface BotTeam {
	/** packed team, '' for "let the format make one" */
	team: string;
	/** the signature on it, if any */
	signature: Signature | null;
}

/**
 * The bot's team. In random formats it's the format's own random team with his aces put in: a random signature, and
 * sometimes Serperior. Other formats get a signature, then partners and fillers (at most MAX_UBERS Ubers and AG Pokemon)
 * from random-battle sets of the same mod or gen, at the format's level, each checked with the format's validator and
 * then as a team; the signature itself skips the checks.
 * null if no legal team was found.
 */
export function makeBotTeam(
	formatid: string, tries = 40, sig = pickSignature(Dex.formats.get(formatid))
): BotTeam | null {
	const format = Dex.formats.get(formatid);
	const dex = Dex.forFormat(format);
	if (sig && !dex.species.get(sig.species).exists) sig = null;
	if (format.team) {
		let generated: PokemonSet[];
		try {
			generated = Teams.generate(format);
		} catch {
			return { team: '', signature: null };
		}
		if (!sig || !generated.length) return { team: '', signature: null };
		// this team skips the validator, so Serperior has to be checked here
		const aces = partnerSets(sig, format).filter(set => !hasTerrainClause(format) || !Teams.breaksTerrainClause(set));
		const picked = [signatureSet(sig, dex, sig.randomLevel), ...aces].slice(0, generated.length)
			.map(set => withDunceCap(set, dex));
		const seen = new Set(picked.map(set => dex.species.get(set.species).baseSpecies));
		for (const set of generated) {
			if (picked.length >= generated.length) break;
			const base = dex.species.get(set.species).baseSpecies;
			if (seen.has(base)) continue;
			picked.push(withDunceCap(set, dex));
			seen.add(base);
		}
		return { team: packTeam(Utils.shuffle(picked), dex), signature: sig };
	}
	const validator = TeamValidator.get(format);
	const ruleTable = validator.ruleTable;
	const size = Math.min(6, ruleTable.maxTeamSize);
	const level: number | undefined = ruleTable.adjustLevel || ruleTable.maxLevel || undefined;
	const itemClause = ruleTable.has('itemclause');
	const sources = setSources(format);
	if (!sources.length) return null;
	for (let attempt = 0; attempt < tries; attempt++) {
		const team: PokemonSet[] = [];
		const species = new Set<string>(sig ? [dex.species.get(sig.species).baseSpecies] : []);
		let ubers = 0;
		const items = new Set<string>(sig?.set.item ? [toID(sig.set.item)] : []);
		// partners first (leaving a slot for the signature), on the first half of the attempts
		const partners = sig && attempt < tries / 2 ? partnerSets(sig, format) : [];
		const room = sig ? size - 1 : size;
		for (let round = -1; round < 6 && team.length < room; round++) {
			let sets: PokemonSet[];
			try {
				sets = round < 0 ? partners : Teams.generate(sources[(attempt + round) % sources.length]);
			} catch {
				continue;
			}
			for (const raw of sets) {
				if (team.length >= room) break;
				let set: PokemonSet = Utils.deepClone(raw);
				if (level) set.level = level;
				else delete (set as any).level; // the format's own default (100)
				// a format that doesn't allow the cap keeps the usual item
				const capped = withDunceCap(set, dex);
				if (capped !== set && !validator.validateSet(Utils.deepClone(capped), {})) set = capped;
				const base = dex.species.get(set.species).baseSpecies;
				if (species.has(base) || (itemClause && set.item && items.has(toID(set.item)))) continue;
				const uber = isUber(set, format);
				if (uber && ubers >= MAX_UBERS) continue;
				if (validator.validateSet(Utils.deepClone(set), {})) continue;
				if (uber) ubers++;
				species.add(base);
				if (set.item) items.add(toID(set.item));
				team.push(set);
			}
		}
		if (team.length < Math.max(room, ruleTable.minTeamSize - (sig ? 1 : 0))) continue;
		// the signature fills the last slot unchecked, so a "bring at least N" error for the team without it is fine
		// (Champions VGC needs all 6)
		const problems = validator.validateTeam(Utils.deepClone(team))?.filter(problem =>
			!(sig && team.length >= ruleTable.minTeamSize - 1 && problem.startsWith('You must bring at least')));
		if (problems?.length) continue;
		if (!sig) return { team: packTeam(team, dex), signature: null };
		const signed = [...team, signatureSet(sig, dex, level)];
		// partners up front, the signature somewhere random among them
		return { team: packTeam(Utils.shuffle(signed), dex), signature: sig };
	}
	return null;
}

/** His team without aces: no signature, and no Dunce Cap (it would reward his misses). `levels` multiplies its levels. */
export function makePlainTeam(formatid: string, levels = 1): BotTeam | null {
	const format = Dex.formats.get(formatid);
	const made = makeBotTeam(formatid, 40, null);
	if (!made) return null;
	let team: PokemonSet[] | null;
	try {
		team = made.team ? Teams.unpack(made.team) : Teams.generate(format);
	} catch {
		return made;
	}
	if (!team?.length) return made;
	const sets = team.map(set => ({
		...set, item: set.item === 'Dunce Cap' ? 'Leftovers' : set.item,
		level: Math.max(1, Math.round((set.level || format.ruleTable?.defaultLevel || 100) * levels)),
	}));
	return { team: Teams.pack(sets), signature: null };
}

export class QuizBotController {
	readonly battle: RoomBattle;
	/** what the player picked; `strength` and `skill` are how he plays (see Plan) */
	readonly difficulty: Difficulty;
	/** which warm-up battle this is for the player, from 1 (0 = none) */
	readonly warmUp: number;
	readonly strength: Strength;
	readonly skill: Strength;
	/** the human player, whose level and FAMAT setting the bot's problems come from */
	readonly opponentId: ID;
	readonly asked = new Set<string>();
	right = 0;
	answered = 0;
	thinking: NodeJS.Timeout | null = null;
	readonly signature: Signature | null;
	/** what he says during the battle */
	readonly chat: QuizBotChat;
	constructor(battle: RoomBattle, difficulty: Difficulty, opponentId: ID, signature: Signature | null = null,
		slot: SideID = 'p2', restored = false, warmUp = 0,
		{ strength, skill = strength }: { strength: Strength, skill?: Strength } = planFor(opponentId, difficulty, warmUp)) {
		this.battle = battle;
		this.difficulty = difficulty;
		this.warmUp = warmUp;
		this.strength = strength;
		this.skill = skill;
		this.opponentId = opponentId;
		this.signature = signature;
		this.chat = new QuizBotChat(slot, signature, () => battle.endType === 'forfeit');
		// the signature's custom stats, Mega ability and power (logged like a player's input, so replays match)
		if (signature && !restored) {
			const info = {
				species: toID(signature.species), power: signature.power, stats: signature.stats,
				megaAbility: signature.megaAbility ? toID(signature.megaAbility) : undefined,
			};
			void battle.stream.write(`>quizbotsig ${slot} ${JSON.stringify(info)}`);
		}
	}
	/** For a restart (see battle-saves). If he's thinking, he starts over with another problem. */
	save() {
		return {
			difficulty: this.difficulty, opponentId: this.opponentId, slot: this.chat.slot as SideID, asked: [...this.asked],
			right: this.right, answered: this.answered, signature: this.signature?.species || null,
			warmUp: this.warmUp, strength: this.strength, skill: this.skill,
		};
	}
	static load(battle: RoomBattle, saved: ReturnType<QuizBotController['save']> & { firstBattle?: boolean }) {
		const signature = SIGNATURES.find(sig => sig.species === saved.signature) || null;
		// battles saved by 2.14.12 only have firstBattle
		const warmUp = saved.warmUp ?? (saved.firstBattle ? 1 : 0);
		const bot = new QuizBotController(battle, saved.difficulty, saved.opponentId, signature, saved.slot, true, warmUp,
			saved.strength === undefined ? undefined : saved);
		for (const id of saved.asked) bot.asked.add(id);
		bot.right = saved.right;
		bot.answered = saved.answered;
		return bot;
	}
	/** what the battle's AI needs to know about the signature, e.g. "rabsca:tera" */
	signatureArg() {
		const sig = this.signature;
		if (!sig) return '';
		return ` ${toID(sig.species)}:${sig.power}`;
	}

	/** The bot got a request: switch-ins and team preview right away, moves after answering a problem. */
	onRequest(player: RoomBattlePlayer) {
		const request = player.request;
		if (request.isWait !== false || this.battle.ended) return;
		if (this.thinking) clearTimeout(this.thinking);
		this.thinking = null;
		const quizOn = (Config as any).quizgate !== false;
		if (!quizOn || !QuizGate.isMoveRequest(request.request)) {
			this.commit(player, request.rqid, null);
			return;
		}
		let q: QuizGate.QuizQuestion | null = null;
		try {
			q = QuizGate.isBlitzFormat(this.battle.format) ?
				QuizGate.pickBlitzQuestion(this.opponentId, this.asked) :
				QuizGate.pickQuestion(this.opponentId, this.asked);
		} catch {}
		const chance = correctChance(this.strength, q);
		const right = Math.random() < chance + (this.warmUp ? WARM_UP[this.warmUp - 1].chance : 0);
		// Skills: he has no math rating, so how hard a question is for him is his own chance of getting it
		const tier = this.battle.skills ? QuizSkills.tierFor(chance) : undefined;
		// the bot's request stays open while it thinks, so the player can still Cancel their own move
		this.thinking = setTimeout(() => {
			this.thinking = null;
			if (this.battle.ended || request !== player.request || request.isWait !== false) return;
			this.answered++;
			if (right) {
				this.right++;
				void this.battle.stream.write(`>quizresult ${player.slot} right ${q ? questionLabel(q) : ''}`.trimEnd());
				if (tier) this.battle.sendSkill(player, 'right', tier);
				if (this.battle.blitz && q) {
					// how hard it is for the player he's up against, so that being good at math doesn't make him slower than you
					const worth = QuizSkills.tierFor(QuizSkills.chanceFor(this.opponentId, q));
					const ms = blitzMs(this.strength);
					void this.battle.stream.write(`>quizpriority ${player.slot} ${BlitzPriority.answerPriority(worth, ms)} ${ms} ${worth.name}`);
				}
				this.commit(player, request.rqid, null);
				return;
			}
			const random = QuizGate.randomMoveChoice(request.request);
			if (tier) this.battle.sendSkill(player, 'wrong', tier);
			else void this.battle.stream.write(`>quizresult ${player.slot} wrong ${QuizGate.pickBoostStat()}`);
			this.commit(player, request.rqid, random);
		}, thinkMs(this.strength, q));
	}

	/** Lock in a choice: a given one (the random move after a miss), or the AI's pick from inside the battle. */
	commit(player: RoomBattlePlayer, rqid: number, choice: string | null) {
		const request = player.request;
		if (request.rqid !== rqid || request.isWait !== false) return;
		request.isWait = true;
		request.choice = choice || 'quizbot';
		const ai = `>quizbot ${player.slot} ${noiseFor(this.skill)}${this.signatureArg()}`;
		void this.battle.stream.write(choice ? `>${player.slot} ${choice}` : ai);
	}

	stop() {
		if (this.thinking) clearTimeout(this.thinking);
		this.thinking = null;
	}

	/** Battle over: stop thinking and say how the bot did. */
	end() {
		this.stop();
		if (!this.answered) return;
		const auto = this.difficulty === 'auto';
		const split = this.skill === this.strength ? '' : ` at math and ${strengthName(this.skill)} at battling`;
		const name = auto ? `Auto, ${strengthName(this.strength)}${split}` : difficultyName(this.difficulty);
		const plays = auto ? `goes by your ratings` : `plays on ${name}`;
		const left = this.difficulty === 'hard' ? 0 : WARM_UP.length - this.warmUp;
		const next = `He went easy on you${this.warmUp === 1 ? ' for your first battle' : ''}. ` + (left ?
			`He gets a little harder in ${left === 1 ? 'the next one' : `each of the next ${left}`}, then he ${plays}. ` +
			`Pick Hard on your card to skip that.` :
			`Next time he ${plays}${this.difficulty === 'easy' ? '' : ', or pick Easy on your card'}.`);
		this.battle.room.add(`|html|<div class="infobox"><b>${BOT_NAME}</b> ` +
			`${this.warmUp ? '' : `(${name}) `}got ${this.right} of ${this.answered} problem` +
			`${this.answered === 1 ? '' : 's'} right.${this.warmUp ? `<br />${next}` : ''}</div>`).update();
	}
}

/**
 * Start a bot battle for this user. Random-team formats start right away; for any other format the user's team is
 * the one their client sent with `/challenge Mr. Commuting, <format>` (or the last one it sent), checked like any
 * challenge. Returns an error message, or null once the battle has started (or a popup has said why not).
 */
export async function startBotBattle(
	user: User, connection: Connection, difficulty: Difficulty, formatid = DEFAULT_FORMAT
): Promise<string | null> {
	const error = botFormatError(formatid);
	if (error) return error;
	try {
		// keeps custom rules, like "gen9ubers@@@Skills Mod"
		formatid = Dex.formats.validate(formatid);
	} catch (e: any) {
		return `Your selected format is invalid: ${e.message}`;
	}
	if (!user.named) return `Choose a name first.`;
	const format = Dex.formats.get(formatid);
	let team = '';
	let ready: any = null;
	if (!format.team) {
		// validates the user's team (and lockdown, battle bans) just like a challenge
		ready = await Ladders(formatid).prepBattle(connection, 'challenge');
		if (!ready) return null;
	} else if (Rooms.global.lockdown) {
		return `The server is restarting. Try again in a few minutes.`;
	}
	const warmUp = warmUpFor(user.id, difficulty);
	const plan = planFor(user.id, difficulty, warmUp);
	const botTeam = plan.aces ? makeBotTeam(format.id) : makePlainTeam(format.id, plan.levels);
	if (!botTeam) {
		return `${BOT_NAME} couldn't build a legal team for ${format.name}. Try another format, like [Gen 9] OU.`;
	}
	if (ready) team = ready.settings.team;
	const room = Rooms.createBattle({
		format: formatid,
		players: [{ user, team, rating: 0, hidden: ready?.settings.hidden, inviteOnly: ready?.settings.inviteOnly }],
		quizBot: { difficulty, team: botTeam.team, signature: botTeam.signature, warmUp, plan },
		challengeType: 'challenge',
		rated: 0,
	} as any);
	return room ? null : `The server couldn't start the battle.`;
}
