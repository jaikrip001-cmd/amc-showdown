/**
 * Ranks (Update 2.10.0): each math rating and battle rating has a Pokemon, from Sunkern up to Incineroar, and the
 * leaderboard is everyone in order of rating. Both are worked out from the ratings (quiz-ratings), so nothing is saved.
 *
 * To swap a Pokemon, move a cutoff, or add or remove a rank, change RANKS and rebuild. Everything else follows it.
 */
import * as BotNames from './bot-names';
import * as NameFilter from './name-filter';
import * as QuizRatings from './quiz-ratings';

export interface Rank {
	/** the rank's name, and the Pokemon whose icon it has */
	name: string;
	/** the lowest rating in this rank */
	from: number;
}
/** lowest first; the first one also has everybody below it */
export const RANKS: Rank[] = [
	{ name: 'Sunkern', from: 0 },
	{ name: 'Luvdisc', from: 10 },
	{ name: 'Magikarp', from: 500 },
	{ name: 'Psyduck', from: 1100 },
	{ name: 'Slowpoke', from: 1300 },
	{ name: 'Porygon', from: 1500 },
	{ name: 'Gyarados', from: 1700 },
	{ name: 'Dragonite', from: 1900 },
	{ name: 'Mewtwo', from: 2100 },
	{ name: 'Arceus', from: 2300 },
	{ name: 'Incineroar', from: 2500 },
];

/** what a player has until they've played enough for a rank (see PLACEMENT), with the icon of the ? one */
export const UNRANKED = 'Unown';
const UNRANKED_ICON = 'unownquestion';

export type RatingKind = QuizRatings.RatingKind;
/**
 * Rated questions (or ranked battles) before a player gets a rank: the first few move a rating by hundreds of points.
 * For math it's when their answers start to count for the questions' ratings too.
 */
export const PLACEMENT: Record<RatingKind, number> = { math: QuizRatings.MIN_ANSWERS, battle: 10 };

/** By the rating as it's shown, so 1499.6 (shown as 1500) is in the 1500 rank. */
export function rankFor(rating: number): Rank {
	const shown = Math.round(rating);
	return RANKS.findLast(rank => shown >= rank.from) || RANKS[0];
}
export function nextRank(rank: Rank): Rank | null {
	return RANKS[RANKS.indexOf(rank) + 1] || null;
}
/** What a rating is made of: rated questions, or ranked battles. */
export function countOf(player: QuizRatings.PlayerRatings, kind: RatingKind) {
	return kind === 'math' ? player.answers : player.battles;
}
/** A player's rank, or null (Unown) while they haven't played enough. A rating set by an admin has its rank right away. */
export function rankOf(player: QuizRatings.PlayerRatings, kind: RatingKind): Rank | null {
	return countOf(player, kind) >= PLACEMENT[kind] || player.real?.[kind] ? rankFor(player[kind].rating) : null;
}

export interface Standing {
	userid: string;
	/** 1 = first; players with the same shown rating share a place */
	place: number;
	rank: Rank;
	rating: QuizRatings.PlayerRatings['math'];
	count: number;
}
/**
 * Everyone with a rank, best first, and who hasn't played enough for one yet, closest to it first. Not names with a
 * banned word, or the bots' names, which players could take before Update 2.14.14.
 */
export function leaderboard(kind: RatingKind, book = QuizRatings.ratings(), now = Date.now()) {
	const standings: Standing[] = [];
	const placing: { userid: string, count: number }[] = [];
	for (const userid of book.players.keys()) {
		if (BotNames.isReserved(userid) || NameFilter.isBanned(userid)) continue;
		const player = book.current(userid, now);
		const count = countOf(player, kind);
		const rank = rankOf(player, kind);
		if (rank) standings.push({ userid, place: 0, rank, rating: player[kind], count });
		else if (count) placing.push({ userid, count });
	}
	standings.sort((a, b) => b.rating.rating - a.rating.rating);
	for (const [i, s] of standings.entries()) {
		const above = standings[i - 1];
		s.place = above && Math.round(above.rating.rating) === Math.round(s.rating.rating) ? above.place : i + 1;
	}
	placing.sort((a, b) => b.count - a.count);
	return { standings, placing };
}

/** A rank's icon and name (Unown's for null). The icon has empty space around it, so it's pulled in to fit in a line of text. */
export function renderRank(rank: Rank | null) {
	const name = rank?.name || UNRANKED;
	// not a <span>: the client's ladder tables gray those out
	return `<b style="white-space:nowrap"><psicon pokemon="${rank ? toID(name) : UNRANKED_ICON}" ` +
		`style="vertical-align:middle;margin:-12px -2px -6px -4px" /> ${name}</b>`;
}
