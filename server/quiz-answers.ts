/**
 * Saved quiz answers, and the two checks that tell real tries from guesses.
 *
 * Every problem a player is shown in a battle (1v1, against Mr. Commuting, or in a Team Raid) adds one line to
 * logs/answers.jsonl once it's over: who, which question, right or wrong, and how long it took. Only plain facts are
 * saved. The checks are worked out from them afterwards (AnswerChecker), so changing a limit below also applies to
 * every answer that is already saved.
 *
 * - Too fast: answered before the question could have been read. The limit depends on the size of the question.
 * - Guessing: a player whose quick multiple-choice answers are right about as often as chance (1 in 5). All their
 *   answers are left out until that improves.
 *
 * Math ratings and question ratings (quiz-ratings, Update 2.0.0) are worked out from these answers and the checks.
 */
import { FS } from '../lib';

export const LOG_PATH = 'logs/answers.jsonl';

/** skip = gave up; timeout = ran out of time; unanswered = the turn or battle ended while the question was open */
export type AnswerResult = 'right' | 'wrong' | 'skip' | 'timeout' | 'unanswered';
/** blitz = MATHCOUNTS Blitz, against a player or the bot; meteor = Team Meteor, the 15-second bonus part of a question the party has already been looking at;
 * study = Study mode in the My stats tab, which has no clock and doesn't change any rating */
export type AnswerMode = '1v1' | 'bot' | 'raid' | 'meteor' | 'blitz' | 'study';

export interface SavedAnswer {
	/** when it was over, ms since epoch */
	time: number;
	userid: string;
	/** permanent question ID (see questionId in quiz-gate) */
	qid: string;
	/** Team questions: the part they answered, A-D ('' = the whole question) */
	part?: string;
	/** what they answered, '' if nothing */
	picked: string;
	result: AnswerResult;
	/** how long the question was up, in ms, as seen by the server */
	ms: number;
	/** the shortest time it takes to read this question, in ms (see readMs); missing for Team Meteor */
	readMs?: number;
	mode: AnswerMode;
	/** an easy question for switching out (Update 1.4.27), rather than one for a move */
	forSwitch?: boolean;
	/** they had more than the normal time for it, by their own setting (Update 2.13.0), so it doesn't change any rating */
	moreTime?: boolean;
	/** Blitz against Mr. Commuting (Update 2.14.12); in other battles the mode says it */
	vsBot?: boolean;
	/** the battle it was asked in (Update 2.6.0; missing on older answers), see battleId */
	battle?: string;
}

/** A battle's room ID without the password that hiding the room puts at the end, so it's the same before and after. */
export function battleId(roomid: string) {
	return roomid.replace(/-[a-z0-9]+pw$/, '');
}

// ---- too fast ------------------------------------------------------------------

const READ_MIN_MS = 3000;
const READ_MAX_MS = 8000;
/**
 * The shortest time in which someone could have read a question, from the file size of its picture: the pictures are
 * all saved the same way, so more text and drawing means a bigger file. About 3s for one line, 5s for two full lines,
 * and never more than 8s, so a real shortcut on a long problem isn't taken for a guess.
 */
export function readMs(pictureBytes: number): number {
	const ms = 2000 + pictureBytes / 5;
	return Math.round(Math.min(Math.max(ms, READ_MIN_MS), READ_MAX_MS) / 100) * 100;
}

// ---- guessing ------------------------------------------------------------------

/** an answer is quick when it took less than this many times the reading time */
const QUICK_FACTOR = 2;
/** how many of a player's latest multiple-choice answers are looked at, and how many must be quick to judge them */
const WINDOW = 40;
const MIN_QUICK = 12;
/** share of quick answers that are right: guessing at or below the first, no longer guessing at or above the second */
const GUESSING_AT = 0.25;
const CLEARED_AT = 0.4;

/** why an answer says nothing about how hard the question is; '' = it does */
export type Excluded = '' | 'unanswered' | 'seen before' | 'too fast' | 'guessing';

export interface CheckedAnswer extends SavedAnswer {
	/** answered (right or wrong) before the question could have been read */
	tooFast: boolean;
	/** the player was guessing at this point */
	guessing: boolean;
	excluded: Excluded;
}

interface PlayerRecord {
	seen: Set<string>;
	/** the latest first-try multiple-choice answers, oldest first */
	latest: { quick: boolean, right: boolean }[];
	guessing: boolean;
}

/** Give it saved answers in order (add); it checks each one against what the same player did before. */
export class AnswerChecker {
	private readonly players = new Map<string, PlayerRecord>();

	isGuessing(userid: string): boolean {
		return !!this.players.get(userid)?.guessing;
	}

	add(answer: SavedAnswer): CheckedAnswer {
		let player = this.players.get(answer.userid);
		if (!player) this.players.set(answer.userid, player = { seen: new Set(), latest: [], guessing: false });
		const key = `${answer.qid}:${answer.part || ''}`;
		const seenBefore = player.seen.has(key);
		player.seen.add(key);

		const answered = answer.result === 'right' || answer.result === 'wrong';
		const readTime = answer.readMs || 0;
		const tooFast = answered && answer.ms < readTime;
		// Team Raid, MATHCOUNTS and AIME answers are typed in, so luck doesn't get anyone to 1 in 5 there
		const typed = /^(?:mathcounts-|aime)/.test(answer.qid);
		if (answered && !seenBefore && !typed && (answer.mode === '1v1' || answer.mode === 'bot')) {
			player.latest.push({ quick: answer.ms < readTime * QUICK_FACTOR, right: answer.result === 'right' });
			if (player.latest.length > WINDOW) player.latest.shift();
			const quick = player.latest.filter(a => a.quick);
			const share = quick.filter(a => a.right).length / quick.length;
			if (quick.length < MIN_QUICK || share >= CLEARED_AT) {
				player.guessing = false;
			} else if (share <= GUESSING_AT) {
				player.guessing = true;
			}
		}
		const guessing = player.guessing;
		const excluded = answer.result === 'unanswered' ? 'unanswered' : seenBefore ? 'seen before' :
			tooFast ? 'too fast' : guessing ? 'guessing' : '';
		return { ...answer, tooFast, guessing, excluded };
	}
}

// ---- the file ------------------------------------------------------------------

/** Called with every answer once it's saved (quiz-ratings uses this to keep the ratings up to date). */
export const onSaved: ((answer: SavedAnswer) => void)[] = [];

export function saveAnswer(answer: Omit<SavedAnswer, 'time'>) {
	// guest names are handed out again after a restart, so they don't stand for one person
	if (!answer.userid || answer.userid.startsWith('guest')) return;
	const saved: SavedAnswer = { time: Date.now(), ...answer };
	try {
		FS(LOG_PATH).appendSync(JSON.stringify(saved) + '\n');
	} catch (e: any) {
		Monitor.crashlog(e, 'The quiz answer log');
		return;
	}
	for (const listener of onSaved) {
		try {
			listener(saved);
		} catch (e: any) {
			Monitor.crashlog(e, 'A quiz answer listener');
		}
	}
}

/** The answers in the text of an answers.jsonl, oldest first. Lines that can't be read are left out. */
export function parseAnswers(text: string): SavedAnswer[] {
	const answers: SavedAnswer[] = [];
	for (const line of text.split('\n')) {
		if (!line.trim()) continue;
		try {
			const answer = JSON.parse(line);
			if (answer?.userid && answer.qid && Number.isFinite(answer.ms)) answers.push(answer);
		} catch {}
	}
	return answers;
}
