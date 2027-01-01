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
import { TOPICS, topicOf, type Topic } from './quiz-topics';
import * as TeamRaid from './team-raid';
import type { Grade } from './typed-answers';

/** The question sets, which are also how the game modes differ: Blitz and Team Raid have their own. */
export type QuestionSet = 'amc' | 'famat' | 'target' | 'aime' | 'blitz' | 'raid';
export const SETS: QuestionSet[] = ['amc', 'famat', 'target', 'aime', 'blitz', 'raid'];
export const SET_NAMES: Record<QuestionSet, string> = {
	amc: 'AMC', famat: 'FAMAT', target: 'MATHCOUNTS Target', aime: 'AIME', blitz: 'MATHCOUNTS Blitz', raid: 'Team Raid',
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
	if (answer.mode === 'raid' || answer.mode === 'meteor' || answer.qid.startsWith('famatteam-')) return 'raid';
	if (answer.mode === 'blitz') return 'blitz';
	if (answer.qid.startsWith('famat-')) return 'famat';
	if (answer.qid.startsWith('aime')) return 'aime';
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
	/** The latest battle with an answer in it, from the saved answers ('' = none). `skip`: ones that don't count, like one still going. */
	lastBattle(skip: (id: string) => boolean = () => false) {
		return this.answers.findLast(a => a.battle && !skip(a.battle))?.battle || '';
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
	found.clear();
}
// before the log has been read, the answer is already in it
// first in the list, whichever file was loaded first: the streaks and challenges look here when they hear of an answer
QuizAnswers.onSaved.unshift(answer => {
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
	/** answered with the A-E buttons; otherwise it's typed */
	choices: boolean;
	/** typed: what the answer is in, like "cm^2" ('' = nothing) */
	unit: string;
	/** 'retry' = sent back with a message, because it can't be read or isn't finished (6/8) */
	grade: (text: string) => Grade;
}
/** questions found so far, since Study mode looks up every missed one each time it's drawn */
const found = new Map<string, ShownQuestion>();
/** The question behind an entry, or null if it's no longer in the question data. */
export function findQuestion(entry: StudyItem): ShownQuestion | null {
	const key = `${entry.set}:${keyOf(entry)}`;
	const q = found.get(key) || lookUp(entry);
	if (q) found.set(key, q);
	return q;
}
function lookUp(entry: StudyItem): ShownQuestion | null {
	if (entry.set === 'raid') {
		const q = TeamRaid.findTeamQuestion(entry.qid);
		if (!q) return null;
		const label = (entry.part || '') as TeamRaid.Label;
		return {
			title: `${q.exam} #${q.num}${label ? ` part ${label}` : ''}`, answer: TeamRaid.answerText(q, label), link: q.sol || '',
			reportId: `team:${q.id}`, image: () => TeamRaid.imageDataUri(q), solution: () => TeamRaid.solutionDataUri(q),
			choices: false, unit: q.mathcounts?.unit || '',
			grade: text => {
				if (q.mathcounts) return QuizGate.gradeTyped(q.mathcounts, text);
				return { result: !text.trim() ? 'blank' : TeamRaid.isRight(q, label, text) ? 'right' : 'wrong' };
			},
		};
	}
	const q = QuizGate.findQuestion(entry.qid);
	if (!q) return null;
	return {
		title: `${q.exam} #${q.num}`, answer: QuizGate.answerText(q), link: q.sol,
		reportId: q.id, image: () => QuizGate.imageDataUri(q), solution: () => QuizGate.solutionDataUri(q),
		choices: !q.typed, unit: q.unit || '',
		grade: text => {
			if (q.typed) return QuizGate.gradeTyped(q, text);
			const letter = QuizGate.parseAnswer(text);
			if (letter === null) return { result: 'retry', message: `Pick a letter, A to E.` };
			return { result: !letter ? 'blank' : QuizGate.isCorrect(q, letter) ? 'right' : 'wrong' };
		},
	};
}

// ---- totals --------------------------------------------------------------------

export interface Tally {
	name: string;
	count: number;
	right: number;
	/** the middle time for an answer, in ms, over right and wrong ones (0 = none) */
	ms: number;
	/** the same for each part of a set that has more than one: AMC 8, 10 and 12, or the FAMAT divisions */
	parts?: Tally[];
}
function tally(name: string, answers: QuizAnswers.SavedAnswer[]): Tally {
	// a skip or a timeout says nothing about how long an answer takes, and Team Meteor is always a rush
	const times = answers.filter(a => (a.result === 'right' || a.result === 'wrong') && a.mode !== 'meteor')
		.map(a => a.ms).sort((a, b) => a - b);
	return {
		name, count: answers.length, right: answers.filter(a => a.result === 'right').length,
		ms: times[Math.floor(times.length / 2)] || 0,
	};
}
/** The part of a set an answer belongs to, from its question's ID ('' = the set isn't split up). */
function partOf(answer: QuizAnswers.SavedAnswer, set: QuestionSet) {
	if (set === 'amc') {
		const m = /^amc(8|10|12)/.exec(answer.qid);
		return m ? `AMC ${m[1]}` : '';
	}
	if (set !== 'famat') return '';
	const division = answer.qid.split('-')[1];
	return QuizGate.FAMAT_DIVISIONS.find(d => toID(d) === division) || '';
}
const PART_ORDER = ['AMC 8', 'AMC 10', 'AMC 12', ...QuizGate.FAMAT_DIVISIONS];
const DAY = 24 * 60 * 60 * 1000;

/** How a player has been doing in battles and raids. Study mode is counted on its own: it's repeats, or practice with no clock. */
export function totals(history: PlayerHistory, now = Date.now()) {
	const played = history.answers.filter(a => a.mode !== 'study');
	const sets = SETS.map(set => {
		const answers = played.filter(a => setOf(a) === set);
		const parts = PART_ORDER.map(part => tally(part, answers.filter(a => partOf(a, set) === part))).filter(t => t.count);
		return { ...tally(SET_NAMES[set], answers), ...(parts.length > 1 ? { parts } : {}) };
	}).filter(t => t.count);
	const topics = (Object.keys(TOPICS) as Topic[]).map(topic => ({
		topic, ...tally(TOPICS[topic], played.filter(a => topicOf(a.qid) === topic)),
	})).filter(t => t.count).sort((a, b) => b.right / b.count - a.right / a.count);
	const since = (days: number) => played.filter(a => a.time >= now - days * DAY);
	return {
		all: tally('All time', played),
		periods: [tally('Last 7 days', since(7)), tally('Last 30 days', since(30)), tally('All time', played)],
		sets,
		/** best first */
		topics,
		study: tally('Study mode', history.answers.filter(a => a.mode === 'study')),
	};
}

/** What Study mode asks: a question, or one part of a Team question. */
export interface StudyItem { qid: string; part?: string; set: QuestionSet }
/** One choice in Study mode. Its questions don't have to be missed ones, or have been answered before. */
export interface StudySource {
	id: string;
	name: string;
	/** it asks questions the player may never have seen, rather than ones they missed */
	fresh?: boolean;
	/** it's one topic, from every set */
	topic?: boolean;
	items: (userid: string) => StudyItem[];
}
/** AIME problems by their number, first to last, that the player hasn't gotten right yet. */
function aimeItems(userid: string, first: number, last: number): StudyItem[] {
	const { entries } = historyOf(userid);
	return QuizGate.aimeBank().filter(q => {
		const entry = entries.get(keyOf({ qid: q.id }));
		return q.num >= first && q.num <= last && (!entry || entry.missed);
	}).map(q => ({ qid: q.id, set: 'aime' }));
}

/** The choices in Study mode: the missed questions of all sets, of each set and of each topic, then every AIME problem. */
export const STUDY_SOURCES: StudySource[] = [
	{ id: 'all', name: 'Everything', items: userid => historyOf(userid).list({ missed: true }) },
	...SETS.map(set => ({
		id: set, name: SET_NAMES[set], items: (userid: string) => historyOf(userid).list({ missed: true, set }),
	})),
	...(Object.keys(TOPICS) as Topic[]).map(topic => ({
		id: topic, name: TOPICS[topic], topic: true,
		items: (userid: string) => historyOf(userid).list({ missed: true }).filter(entry => topicOf(entry.qid) === topic),
	})),
	...([['aimeall', 'All AIME', 1, 15], ['aimeeasy', 'AIME #1-5', 1, 5], ['aimemedium', 'AIME #6-10', 6, 10],
		['aimehard', 'AIME #11-15', 11, 15]] as const).map(([id, name, first, last]) => ({
		id, name, fresh: true, items: (userid: string) => aimeItems(userid, first, last),
	})),
];

/** A battle ended for a player who was asked at least one question in it (the My stats tab opens itself on this). */
export const events: { onBattleEnd: ((userid: ID, roomid: RoomID) => void) | null } = { onBattleEnd: null };
