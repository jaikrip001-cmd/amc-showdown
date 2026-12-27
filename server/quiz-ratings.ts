/**
 * Ratings (Update 2.0.0), all on Glicko-2 (see glicko2.ts):
 *
 * - Math rating, per player: goes up for right answers and down for misses, by how hard the question was for them.
 *   Skips, timeouts and answers too fast to have read the question count as misses (except a skipped or timed-out
 *   question for switching, which is staying in rather than a miss). Beating the question's expected
 *   time with a right answer adds a small bonus. Question picking aims at it.
 * - Battle rating, per player: from the wins and losses of ranked (rated) battles. Being good at Pokemon doesn't get
 *   you harder questions.
 * - Question rating, per question: starts from its difficulty (difficulty.json, or its number on the test for AMC) and
 *   moves only on right or wrong answers. If a strong player misses it, it goes up; if a weaker player gets it, it goes
 *   down. Answers that are left out by the checks in quiz-answers (too fast, guessing, seen before) don't move it, and
 *   neither do the answers of a player who hasn't answered MIN_ANSWERS questions yet.
 *
 * An admin can set a player's rating to anything (/setrating). It's theirs from then on: it's shown, ranked, moved by
 * answers and battles, and aimed at by question picking. The one they'd have without it is kept up to date under it
 * (PlayerRatings.real), and that's what moves question ratings and other players' battle ratings, sets the odds in Skills
 * and Team Raid, and comes back when it's undone.
 *
 * Only plain facts are saved: the answers in logs/answers.jsonl, the ranked results in logs/ranked.jsonl and the ratings
 * set by an admin in logs/setratings.jsonl. Every rating is worked out from them when the server first needs one, then
 * kept up to date as new ones come in, so changing a number below also applies to everything that's already saved, and the nightly backup already covers them.
 * Only 1v1, Blitz and Mr. Commuting answers count for now: Team Raid questions are typed in and have no difficulties yet.
 * Answers given with more than the normal time (/quiztime) don't count either.
 */
import { FS } from '../lib';
import * as Glicko from './glicko2';
import * as QuizAnswers from './quiz-answers';
import * as QuizGate from './quiz-gate';

export const RANKED_LOG_PATH = 'logs/ranked.jsonl';
export const SET_LOG_PATH = 'logs/setratings.jsonl';

/**
 * Difficulty (10 = beginner ... 50 = hardest AMC 12 problems, see quiz-gate) and rating are the same thing on two
 * scales: difficulty 30 is a 1500 question, and every difficulty point is 25 rating points, so 10 is 1000 and 50 is
 * 2000.
 */
export const POINTS_PER_DIFFICULTY = 25;
export function difficultyToRating(difficulty: number) {
	return Glicko.START_RATING + (difficulty - 30) * POINTS_PER_DIFFICULTY;
}
export function ratingToDifficulty(rating: number) {
	return 30 + (rating - Glicko.START_RATING) / POINTS_PER_DIFFICULTY;
}
/** How sure a question's starting difficulty is, as a starting deviation (lower = harder to move). */
export const START_RD: Record<QuizGate.DifficultyFrom, number> = {
	'results': 75,
	'same test': 110,
	'estimate': 150,
	'position': 150,
};
/** answers a player needs before their answers move question ratings */
export const MIN_ANSWERS = 30;
/** the most a right answer can add for beating the question's expected time, in rating points */
export const TIME_BONUS = 6;
/** a question's expected time is the median of its latest right answers once there are this many... */
const EXPECTED_TIME_MIN = 5;
const EXPECTED_TIME_KEEP = 51;
/** ...and until then this share of its time limit */
const EXPECTED_TIME_SHARE = 0.5;
/** a player's deviation grows back a little for every day without answers (or ranked battles) */
const RATING_PERIOD_MS = 24 * 60 * 60 * 1000;
/** a rating with a deviation above this is still provisional, and is shown with a "?" */
export const PROVISIONAL_RD = 110;
/**
 * Picking aims a little below the player's math rating, so about 3 in 5 questions are expected to be right. The aim is
 * drawn from a bell curve around that, wider while the player's rating is still unsure.
 */
const PICK_BELOW = 70;
const PICK_SPREAD = 150;
/** a question for switching aims this far below instead, so about 9 in 10 are expected to be right */
const PICK_BELOW_EASY = 400;

/** the deviation of a rating set by an admin: low enough that it takes more than an answer or two to get out of */
export const SET_RD = 60;

export type RatingKind = 'math' | 'battle';
export interface PlayerRatings {
	math: Glicko.Rating;
	battle: Glicko.Rating;
	/** when each last changed, ms since epoch (0 = never) */
	mathAt: number;
	battleAt: number;
	/** answers that changed the math rating, and ranked battles */
	answers: number;
	battles: number;
	/** for a rating that was set by an admin, what it would be if it hadn't been */
	real?: { math?: Glicko.Rating, battle?: Glicko.Rating };
}
/** An admin set a rating, or undid that (rating: null). */
export interface SetRating {
	time: number;
	userid: string;
	kind: RatingKind;
	rating: number | null;
	/** the admin */
	by: string;
}
export interface QuestionRating {
	rating: Glicko.Rating;
	/** times of its latest counted right answers, in ms, oldest first */
	rightMs: number[];
	/** answers that moved it */
	answers: number;
}
export interface RankedResult {
	time: number;
	p1: string;
	p2: string;
	/** 1 = p1 won, 0 = p2 won, 0.5 = tie */
	score: number;
	format: string;
}
export interface AnswerEffect {
	before: number;
	after: number;
	bonus: number;
	/** the question's rating before and after (the same when the answer doesn't move it) */
	questionBefore: number;
	questionAfter: number;
}

function aged(r: Glicko.Rating, since: number, now: number) {
	return since ? Glicko.age(r, (now - since) / RATING_PERIOD_MS) : r;
}
/** What a player's rating is without one set by an admin. */
export function realRating(player: PlayerRatings, kind: RatingKind) {
	return player.real?.[kind] || player[kind];
}
/** Is there a rating to show: from an answer or a ranked battle, or set by an admin? */
export function isRated(player: PlayerRatings, kind: RatingKind) {
	return !!player.real?.[kind] || (kind === 'math' ? player.answers : player.battles) > 0;
}
function median(sorted: number[]) {
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export class RatingBook {
	readonly players = new Map<string, PlayerRatings>();
	/** every math rating a player has had, oldest first, for the chart in My stats */
	readonly mathHistory = new Map<string, number[]>();
	readonly questions = new Map<string, QuestionRating>();
	private readonly checker = new QuizAnswers.AnswerChecker();
	private index: Map<string, QuizGate.QuizQuestion> | null = null;
	/** finds a question by its ID; the default looks through the server's question data */
	private readonly lookup: (qid: string) => QuizGate.QuizQuestion | null;
	constructor(lookup?: (qid: string) => QuizGate.QuizQuestion | null) {
		this.lookup = lookup || (id => {
			if (!this.index) this.index = new Map(QuizGate.allQuestions().map(q => [q.id, q]));
			return this.index.get(id) || QuizGate.findQuestion(id);
		});
	}

	/** A player's ratings (new ones if they have none yet; nothing is stored until they change). */
	player(userid: string): PlayerRatings {
		return this.players.get(userid) || {
			math: Glicko.newRating(), battle: Glicko.newRating(), mathAt: 0, battleAt: 0, answers: 0, battles: 0,
		};
	}
	/** Ratings as of `now`: deviations grow while a player is away. */
	current(userid: string, now = Date.now()) {
		const p = this.player(userid);
		const current = { ...p, math: aged(p.math, p.mathAt, now), battle: aged(p.battle, p.battleAt, now) };
		if (p.real) {
			current.real = {
				math: p.real.math && aged(p.real.math, p.mathAt, now), battle: p.real.battle && aged(p.real.battle, p.battleAt, now),
			};
		}
		return current;
	}

	/** Take in a rating set by an admin (in time order). */
	setRating({ time, userid, kind, rating }: SetRating) {
		const player = { ...this.player(userid) };
		const now = this.current(userid, time);
		const { [kind]: _, ...others } = player.real || {};
		const real = now.real?.[kind];
		if (rating === null) {
			if (!real) return;
			player[kind] = real;
			player.real = others;
		} else {
			player.real = { ...others, [kind]: real || now[kind] };
			player[kind] = Glicko.newRating(rating, SET_RD);
		}
		// the real one was aged up to now
		player[kind === 'math' ? 'mathAt' : 'battleAt'] = time;
		this.players.set(userid, player);
		if (kind === 'math') this.addHistory(userid, player.math.rating);
	}
	private addHistory(userid: string, rating: number) {
		const history = this.mathHistory.get(userid);
		if (history) history.push(rating);
		else this.mathHistory.set(userid, [rating]);
	}

	question(q: QuizGate.QuizQuestion): QuestionRating {
		let rated = this.questions.get(q.id);
		if (!rated) {
			const rating = q.difficulty === undefined ? Glicko.newRating() :
				Glicko.newRating(difficultyToRating(q.difficulty), START_RD[q.difficultyFrom || 'estimate']);
			rated = { rating, rightMs: [], answers: 0 };
			this.questions.set(q.id, rated);
		}
		return rated;
	}
	/** How long a right answer to this question usually takes, in ms. */
	expectedMs(q: QuizGate.QuizQuestion): number {
		const times = this.questions.get(q.id)?.rightMs || [];
		if (times.length >= EXPECTED_TIME_MIN) return median([...times].sort((a, b) => a - b));
		return QuizGate.secondsFor(q) * 1000 * EXPECTED_TIME_SHARE;
	}

	/** Take in one saved answer (in time order). Returns how it moved the math rating, or null if it didn't. */
	addAnswer(answer: QuizAnswers.SavedAnswer): AnswerEffect | null {
		// every answer goes through the checker, so seen-before and guessing work just as in tools/answers.js
		const checked = this.checker.add(answer);
		if (answer.mode !== '1v1' && answer.mode !== 'bot' && answer.mode !== 'blitz') return null;
		if (answer.moreTime) return null;
		if (checked.excluded === 'unanswered' || checked.excluded === 'seen before') return null;
		// skipping a switch question is choosing to stay in, not missing it
		if (answer.forSwitch && answer.result !== 'right' && answer.result !== 'wrong') return null;
		const q = this.lookup(answer.qid);
		if (!q) return null;
		const question = this.question(q);
		const player = { ...this.player(answer.userid) };
		const math = aged(player.math, player.mathAt, answer.time);
		const real = player.real?.math && aged(player.real.math, player.mathAt, answer.time);
		const right = answer.result === 'right' && !checked.tooFast;
		const counted = checked.excluded === '' && (answer.result === 'right' || answer.result === 'wrong');

		const questionBefore = question.rating.rating;
		let bonus = 0;
		if (right && counted) {
			const expected = this.expectedMs(q);
			if (answer.ms < expected) bonus = TIME_BONUS * (1 - answer.ms / expected);
		}
		player.math = Glicko.update(math, question.rating, right ? 1 : 0);
		player.math.rating += bonus;
		if (real) {
			const next = Glicko.update(real, question.rating, right ? 1 : 0);
			next.rating += bonus;
			player.real = { ...player.real, math: next };
		}
		if (counted && player.answers >= MIN_ANSWERS) {
			question.rating = Glicko.update(question.rating, real || math, right ? 0 : 1);
			question.answers++;
			q.difficulty = Math.round(ratingToDifficulty(question.rating.rating));
		}
		if (counted && right) {
			question.rightMs.push(answer.ms);
			if (question.rightMs.length > EXPECTED_TIME_KEEP) question.rightMs.shift();
		}
		player.answers++;
		player.mathAt = answer.time;
		this.players.set(answer.userid, player);
		this.addHistory(answer.userid, player.math.rating);
		return {
			before: math.rating, after: player.math.rating, bonus,
			questionBefore, questionAfter: question.rating.rating,
		};
	}

	/** Take in one ranked battle result (in time order). */
	addBattle(result: RankedResult) {
		const [p1, p2] = [{ ...this.player(result.p1) }, { ...this.player(result.p2) }];
		const [r1, r2] = [aged(p1.battle, p1.battleAt, result.time), aged(p2.battle, p2.battleAt, result.time)];
		// against what the opponent's rating really is, so that one set by an admin doesn't change what a win is worth
		const real1 = p1.real?.battle && aged(p1.real.battle, p1.battleAt, result.time);
		const real2 = p2.real?.battle && aged(p2.real.battle, p2.battleAt, result.time);
		p1.battle = Glicko.update(r1, real2 || r2, result.score);
		p2.battle = Glicko.update(r2, real1 || r1, 1 - result.score);
		if (real1) p1.real = { ...p1.real, battle: Glicko.update(real1, real2 || r2, result.score) };
		if (real2) p2.real = { ...p2.real, battle: Glicko.update(real2, real1 || r1, 1 - result.score) };
		for (const p of [p1, p2]) {
			p.battles++;
			p.battleAt = result.time;
		}
		this.players.set(result.p1, p1);
		this.players.set(result.p2, p2);
		return { p1: [r1.rating, p1.battle.rating], p2: [r2.rating, p2.battle.rating] };
	}

	/** What question picking aims at for this player (see QuizGate.pickQuestion). */
	match(userid: string): QuizGate.Match {
		const math = this.current(userid).math;
		const spread = Math.sqrt(PICK_SPREAD * PICK_SPREAD + math.rd * math.rd);
		return {
			target: (rng, easy) => {
				// Box-Muller: a normal draw from two uniform ones
				const z = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
				return math.rating - (easy ? PICK_BELOW_EASY : PICK_BELOW) + z * spread;
			},
			ratingOf: q => this.question(q).rating.rating,
		};
	}
}

export function parseRanked(text: string): RankedResult[] {
	const results: RankedResult[] = [];
	for (const line of text.split('\n')) {
		if (!line.trim()) continue;
		try {
			const r = JSON.parse(line);
			if (r?.p1 && r.p2 && Number.isFinite(r.score) && Number.isFinite(r.time)) results.push(r);
		} catch {}
	}
	return results;
}

export function parseSetRatings(text: string): SetRating[] {
	const changes: SetRating[] = [];
	for (const line of text.split('\n')) {
		if (!line.trim()) continue;
		try {
			const c = JSON.parse(line);
			if (c?.userid && (c.kind === 'math' || c.kind === 'battle') && Number.isFinite(c.time) &&
				(c.rating === null || Number.isFinite(c.rating))) changes.push(c);
		} catch {}
	}
	return changes;
}

/** A RatingBook with every saved answer, ranked result and set rating in it. */
export function buildBook(answersText: string, rankedText: string, book = new RatingBook(), setText = '') {
	const changes = parseSetRatings(setText);
	// answers only touch math ratings and battles only battle ratings, so each goes through its own changes in order
	const replay = <T extends { time: number }>(kind: RatingKind, events: T[], add: (event: T) => void) => {
		const left = changes.filter(c => c.kind === kind);
		for (const event of events) {
			while (left.length && left[0].time <= event.time) book.setRating(left.shift()!);
			add(event);
		}
		for (const change of left) book.setRating(change);
	};
	replay('math', QuizAnswers.parseAnswers(answersText), answer => book.addAnswer(answer));
	replay('battle', parseRanked(rankedText), result => book.addBattle(result));
	return book;
}

// ---- the server's ratings --------------------------------------------------------

let book: RatingBook | null = null;

function readLog(path: string) {
	try {
		return FS(path).readIfExistsSync();
	} catch (e: any) {
		Monitor.crashlog(e, `Reading ${path} for the ratings`);
		return '';
	}
}
export function ratings(): RatingBook {
	if (!book) book = buildBook(readLog(QuizAnswers.LOG_PATH), readLog(RANKED_LOG_PATH), undefined, readLog(SET_LOG_PATH));
	return book;
}
/** Forget the ratings, so they're worked out again from the logs (for tests, or after editing the logs by hand). */
export function reload() {
	book = null;
}

// keep up with new answers once the ratings exist (before that, the log already has them)
QuizAnswers.onSaved.push(answer => {
	book?.addAnswer(answer);
});
QuizGate.setMatcher(userid => (Config as any).quizmatching === false ? null : ratings().match(userid));

/** Save a ranked battle's result and update both battle ratings. Returns each player's rating before and after. */
export function saveRanked(p1: string, p2: string, score: number, format: string) {
	const result: RankedResult = { time: Date.now(), p1, p2, score, format };
	const current = ratings();
	try {
		FS(RANKED_LOG_PATH).appendSync(JSON.stringify(result) + '\n');
	} catch (e: any) {
		Monitor.crashlog(e, 'The ranked results log');
	}
	return current.addBattle(result);
}

/** Set a player's rating (null = back to the real one), and save that. Returns the rating before and after. */
export function setRating(userid: string, kind: RatingKind, rating: number | null, by: string) {
	const change: SetRating = { time: Date.now(), userid, kind, rating, by };
	const current = ratings();
	const before = current.player(userid)[kind].rating;
	// not caught: without the line it would be gone after a restart
	FS(SET_LOG_PATH).appendSync(JSON.stringify(change) + '\n');
	current.setRating(change);
	return [before, current.player(userid)[kind].rating];
}

export function showRating(r: Glicko.Rating) {
	return `${Math.round(r.rating)}${r.rd > PROVISIONAL_RD ? '?' : ''}`;
}
export function showChange(before: number, after: number) {
	const change = Math.round(after) - Math.round(before);
	return `${Math.round(before)} &rarr; ${Math.round(after)} (${change >= 0 ? '+' : ''}${change})`;
}
