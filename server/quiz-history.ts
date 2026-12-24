/**
 * What each player has answered, for the My stats tab (chat-plugins/amc-stats).
 *
 * Like the ratings, nothing here is saved: it's worked out from logs/answers.jsonl (see quiz-answers) when it's first
 * needed, then kept up to date as new answers come in. So it goes back to the first saved answer, and the nightly
 * backup already covers it.
 *
 * A question counts as missed after a wrong answer, a skip or a timeout, and stops being missed once the player gets it
 * right. Questions that were still open when the turn or battle ended don't count either way.
 */
import { FS } from '../lib';
import * as QuizAnswers from './quiz-answers';
import * as QuizGate from './quiz-gate';
import * as TeamRaid from './team-raid';

/** The question sets, which are also how the game modes differ: Blitz and Team Raid have their own. */
export type QuestionSet = 'amc' | 'famat' | 'target' | 'blitz' | 'raid';
export const SETS: QuestionSet[] = ['amc', 'famat', 'target', 'blitz', 'raid'];
export const SET_NAMES: Record<QuestionSet, string> = {
	amc: 'AMC', famat: 'FAMAT', target: 'MATHCOUNTS Target', blitz: 'MATHCOUNTS Blitz', raid: 'Team Raid',
};

/** One question (or one part of a Team question) in a player's history. */
export interface HistoryEntry {
	key: string;
	qid: string;
	part: string;
	set: QuestionSet;
	/** their latest answer to it */
	latest: QuizAnswers.SavedAnswer;
	tries: number;
	/** tries that weren't right */
	misses: number;
	/** the latest try wasn't right */
	missed: boolean;
}

/** Which question an answer is about: Team questions are answered part by part. */
export function keyOf(answer: { qid: string, part?: string }) {
	return `${answer.qid}:${answer.part || ''}`;
}
export function setOf(answer: { qid: string, mode: QuizAnswers.AnswerMode }): QuestionSet {
	if (answer.mode === 'raid' || answer.mode === 'meteor') return 'raid';
	if (answer.mode === 'blitz') return 'blitz';
	if (answer.qid.startsWith('famat-')) return 'famat';
	return answer.qid.startsWith('mathcounts-') ? 'target' : 'amc';
}

export class PlayerHistory {
	/** every answer that counts, oldest first */
	readonly answers: QuizAnswers.SavedAnswer[] = [];
	readonly entries = new Map<string, HistoryEntry>();

	add(answer: QuizAnswers.SavedAnswer) {
		if (answer.result === 'unanswered') return;
		this.answers.push(answer);
		const key = keyOf(answer);
		const old = this.entries.get(key);
		const missed = answer.result !== 'right';
		// put back at the end, so the entries stay in order of their latest answer
		this.entries.delete(key);
		this.entries.set(key, {
			key, qid: answer.qid, part: answer.part || '', set: old?.set || setOf(answer), latest: answer,
			tries: (old?.tries || 0) + 1, misses: (old?.misses || 0) + (missed ? 1 : 0), missed,
		});
	}
	/** Questions, the latest first. */
	list(filter: { missed?: boolean, set?: QuestionSet | '' } = {}): HistoryEntry[] {
		return [...this.entries.values()].filter(e =>
			(filter.missed === undefined || e.missed === filter.missed) && (!filter.set || e.set === filter.set)
		).reverse();
	}
	/** The answers from one battle, in order. */
	battle(id: string) {
		return this.answers.filter(a => a.battle === id);
	}
}

export function buildHistories(text: string) {
	const histories = new Map<string, PlayerHistory>();
	for (const answer of QuizAnswers.parseAnswers(text)) addTo(histories, answer);
	return histories;
}
function addTo(histories: Map<string, PlayerHistory>, answer: QuizAnswers.SavedAnswer) {
	let history = histories.get(answer.userid);
	if (!history) histories.set(answer.userid, history = new PlayerHistory());
	history.add(answer);
}

let all: Map<string, PlayerHistory> | null = null;
export function historyOf(userid: string): PlayerHistory {
	if (!all) {
		let text = '';
		try {
			text = FS(QuizAnswers.LOG_PATH).readIfExistsSync();
		} catch (e: any) {
			Monitor.crashlog(e, 'Reading the answers for My stats');
		}
		all = buildHistories(text);
	}
	return all.get(userid) || new PlayerHistory();
}
/** Forget it all, so it's read again from the log (for tests, or after editing the log by hand). */
export function reload() {
	all = null;
}
// before the log has been read, the answer is already in it
QuizAnswers.onSaved.push(answer => {
	if (all) addTo(all, answer);
});

/** A question from any contest, ready to show. */
export interface ShownQuestion {
	title: string;
	/** the right answer, for people to read */
	answer: string;
	/** the AoPS Wiki's worked solutions, if any */
	link: string;
	/** its id for /reportquestion */
	reportId: string;
	image: () => string;
	/** picture of the worked solution ('' = none) */
	solution: () => string;
}
/** The question behind an entry, or null if it's no longer in the question data. */
export function findQuestion(entry: { qid: string, part?: string, set: QuestionSet }): ShownQuestion | null {
	if (entry.set === 'raid') {
		const q = TeamRaid.findTeamQuestion(entry.qid);
		if (!q) return null;
		const label = (entry.part || '') as TeamRaid.Label;
		return {
			title: `${q.exam} #${q.num}${label ? ` part ${label}` : ''}`, answer: TeamRaid.answerText(q, label), link: q.sol || '',
			reportId: `team:${q.id}`, image: () => TeamRaid.imageDataUri(q), solution: () => TeamRaid.solutionDataUri(q),
		};
	}
	const q = QuizGate.findQuestion(entry.qid);
	if (!q) return null;
	return {
		title: `${q.exam} #${q.num}`, answer: QuizGate.answerText(q), link: q.sol,
		reportId: q.id, image: () => QuizGate.imageDataUri(q), solution: () => QuizGate.solutionDataUri(q),
	};
}

/** A battle ended for a player who was asked at least one question in it (the My stats tab opens itself on this). */
export const events: { onBattleEnd: ((userid: ID, roomid: RoomID) => void) | null } = { onBattleEnd: null };
