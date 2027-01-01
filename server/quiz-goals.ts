/**
 * Reasons to come back (Update 2.15.0): a daily and a weekly challenge, a streak of days with a right answer, and a streak of
 * wins. They show on the /amchome card and in My stats.
 *
 * Progress is worked out from what's saved anyway: every answer (quiz-answers) and every finished battle, which is one line for
 * each player in logs/battle-results.jsonl. So it survives restarts, and days of answers go back to the first saved one. Only
 * finishing a challenge is saved by itself, in logs/challenges.jsonl, so that changing the lists below doesn't undo it.
 *
 * Everyone has the same challenge, and the next one in the list comes up at midnight (weeks start on Monday), by the server's
 * clock. Ones that need problems this server doesn't have are left out. To add or change one, edit DAILY or WEEKLY and rebuild.
 */
import { FS } from '../lib';
import * as QuizAnswers from './quiz-answers';
import * as QuizGate from './quiz-gate';
import * as QuizHistory from './quiz-history';
import { topicOf, type Topic } from './quiz-topics';
import type { Difficulty } from './quiz-bot';

export const RESULTS_PATH = 'logs/battle-results.jsonl';
export const DONE_PATH = 'logs/challenges.jsonl';

/** a win only counts with this many right answers in the battle, so a friend who forfeits right away doesn't help */
export const MIN_RIGHT = 3;
/** days in a row worth aiming for */
export const MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365];

// ---- battle results -------------------------------------------------------------

export type BattleMode = '1v1' | 'skills' | 'blitz' | 'raid';
export interface BattleResult {
	time: number;
	userid: string;
	/** see QuizAnswers.battleId */
	battle: string;
	mode: BattleMode;
	/** against Mr. Commuting: the level they picked */
	bot?: Difficulty;
	result: 'won' | 'lost' | 'tie';
	/** problems they got right in it */
	right: number;
}
interface DoneChallenge { time: number; userid: string; period: string; id: string }

function readLines<T>(path: string, ok: (line: any) => boolean): T[] {
	let text = '';
	try {
		text = FS(path).readIfExistsSync();
	} catch (e: any) {
		Monitor.crashlog(e, `Reading ${path}`);
	}
	const lines: T[] = [];
	for (const line of text.split('\n')) {
		if (!line.trim()) continue;
		try {
			const parsed = JSON.parse(line);
			if (parsed?.userid && Number.isFinite(parsed.time) && ok(parsed)) lines.push(parsed);
		} catch {
			// a line that was cut off when the server stopped
		}
	}
	return lines;
}
function append(path: string, line: BattleResult | DoneChallenge) {
	try {
		FS(path).appendSync(JSON.stringify(line) + '\n');
	} catch (e: any) {
		Monitor.crashlog(e, `Saving to ${path}`);
	}
}

let results: Map<string, BattleResult[]> | null = null;
/** userid -> period -> the challenge they finished in it */
let done: Map<string, Map<string, string>> | null = null;
function resultsOf(userid: string): BattleResult[] {
	if (!results) {
		results = new Map();
		for (const r of readLines<BattleResult>(RESULTS_PATH, line => !!line.battle && !!line.result)) addResult(r);
	}
	return results.get(userid) || [];
}
function addResult(r: BattleResult) {
	const list = results!.get(r.userid);
	if (list) list.push(r);
	else results!.set(r.userid, [r]);
}
function doneBy(userid: string): Map<string, string> {
	if (!done) {
		done = new Map();
		for (const d of readLines<DoneChallenge>(DONE_PATH, line => !!line.period && !!line.id)) {
			if (!done.has(d.userid)) done.set(d.userid, new Map());
			done.get(d.userid)!.set(d.period, d.id);
		}
	}
	let periods = done.get(userid);
	if (!periods) done.set(userid, periods = new Map());
	return periods;
}
/** Forget it all, so it's read again from the logs (for tests). */
export function reload() {
	results = null;
	done = null;
	badges.clear();
}

// ---- days and streaks -----------------------------------------------------------

/** The day of a time by the server's clock, as a number that goes up by 1 each day (also over a clock change). */
export function dayOf(time: number): number {
	const date = new Date(time);
	return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / (24 * 60 * 60 * 1000));
}
/** The Monday of a day's week: day 0 was a Thursday. */
function mondayOf(day: number) {
	return day - (day + 3) % 7;
}
function dateOf(day: number) {
	return new Date(day * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export interface Streak {
	current: number;
	best: number;
}
/** Days in a row with a right answer, Study mode included. `today`: today already counts; if not, the streak ends at midnight. */
export function solveStreak(userid: string, now = Date.now()): Streak & { today: boolean, next: number | null } {
	const today = dayOf(now);
	let [run, best, last] = [0, 0, -Infinity];
	for (const answer of QuizHistory.historyOf(userid).answers) {
		if (answer.result !== 'right') continue;
		const day = dayOf(answer.time);
		if (day <= last) continue;
		run = day === last + 1 ? run + 1 : 1;
		last = day;
		best = Math.max(best, run);
	}
	const current = last >= today - 1 ? run : 0;
	return { current, best, today: last >= today, next: MILESTONES.find(days => days > current) ?? null };
}
/** Wins in a row in 1v1 battles of any kind, bot or not. A tie, and a win with too few right answers, leave it as it was. */
export function winStreak(userid: string): Streak {
	let [current, best] = [0, 0];
	for (const r of resultsOf(userid)) {
		if (r.mode === 'raid') continue;
		if (r.result === 'lost') current = 0;
		else if (countsAsWin(r)) current++;
		best = Math.max(best, current);
	}
	return { current, best };
}
/** userid -> their badge, and the day and number of answers that it's from */
const badges = new Map<string, { day: number, answers: number, text: string }>();
/**
 * The solve streak for after a name in the user list, like " 🔥𝟯" ('' = no streak). The digits are the bold ones from Unicode's math
 * letters: the client makes the ID from the whole name, and a plain 3 would be part of it.
 */
export function streakBadge(userid: string, now = Date.now()): string {
	const [day, answers] = [dayOf(now), QuizHistory.historyOf(userid).answers.length];
	const old = badges.get(userid);
	if (old?.day === day && old.answers === answers) return old.text;
	const { current } = solveStreak(userid, now);
	const text = current ? ` \u{1F525}${[...`${current}`].map(d => String.fromCodePoint(0x1D7EC + Number(d))).join('')}` : '';
	badges.set(userid, { day, answers, text });
	return text;
}
function countsAsWin(r: BattleResult) {
	return r.result === 'won' && r.right >= MIN_RIGHT;
}

// ---- challenges -----------------------------------------------------------------

/** What a player did in a day or week. Study mode isn't in it: its answers can be looked up first. */
interface Progress {
	answers: QuizAnswers.SavedAnswer[];
	right: QuizAnswers.SavedAnswer[];
	wins: BattleResult[];
	/** right answers in one battle */
	rightIn: (battle: string) => QuizAnswers.SavedAnswer[];
}
/** What "Set it up" changes on the card. */
export interface ChallengeSetup {
	mode: 'battle' | 'skills' | 'blitz' | 'raid';
	level?: QuizGate.Level;
	division?: string;
	bot?: Difficulty;
}
export interface Challenge {
	id: string;
	text: string;
	goal: number;
	count: (p: Progress) => number;
	/** missing = any mode and problems will do */
	setup?: ChallengeSetup;
	/** does the server have the problems for it? */
	has?: () => boolean;
}

const hasBlitz = () => QuizGate.mathcountsBank().some(q => q.use?.includes('blitz'));
const hasLevel = (level: QuizGate.Level) => () => {
	try {
		return QuizGate.questionCount(level) > 0;
	} catch {
		return false; // its data is missing
	}
};
const inSet = (set: QuizHistory.QuestionSet) => (p: Progress) => p.right.filter(a => QuizHistory.setOf(a) === set).length;
function famat(division: string, goal: number): Challenge {
	// not toID: the battle process loads this file too, before there is one
	const id = division.toLowerCase().replace(/[^a-z]/g, '');
	const prefix = `famat-${id}-`;
	return {
		id: `famat${id}`, text: `Get ${goal} FAMAT ${division} problems right`, goal,
		count: p => p.right.filter(a => a.qid.startsWith(prefix)).length,
		setup: { mode: 'battle', level: 'famat', division }, has: () => QuizGate.famatBank().some(q => q.division === division),
	};
}
/** Topics come up by chance in Blitz, so these goals are low. */
function blitzTopic(topic: Topic, name: string, goal: number): Challenge {
	return {
		id: `blitz${topic}`, text: `Get ${goal} ${name} problems right in Blitz`, goal,
		count: p => p.right.filter(a => a.mode === 'blitz' && topicOf(a.qid) === topic).length,
		setup: { mode: 'blitz' }, has: hasBlitz,
	};
}
function longestRun(answers: QuizAnswers.SavedAnswer[]) {
	let [run, best] = [0, 0];
	for (const a of answers) {
		run = a.result === 'right' ? run + 1 : 0;
		best = Math.max(best, run);
	}
	return best;
}

/** One a day, in this order, over and over. */
export const DAILY: Challenge[] = [
	famat('Geometry', 5),
	{
		id: 'blitzwin', text: `Win a Blitz battle with 2 Geometry problems right in it`, goal: 1,
		count: p => p.wins.filter(r => r.mode === 'blitz' && p.rightIn(r.battle).filter(a => topicOf(a.qid) === 'geometry').length >= 2).length,
		setup: { mode: 'blitz' }, has: hasBlitz,
	},
	{ id: 'row', text: `Get 5 problems right in a row`, goal: 5, count: p => longestRun(p.answers) },
	{
		id: 'bothard', text: `Beat Mr. Commuting on Hard`, goal: 1,
		count: p => p.wins.filter(r => r.bot === 'hard').length, setup: { mode: 'battle', bot: 'hard' },
	},
	blitzTopic('numbertheory', 'Number theory', 3),
	famat('Algebra I', 6),
	{ id: 'skillswin', text: `Win a Skills battle`, goal: 1, count: p => p.wins.filter(r => r.mode === 'skills').length, setup: { mode: 'skills' } },
	{ id: 'target', text: `Get 4 MATHCOUNTS Target problems right`, goal: 4, count: inSet('target'), setup: { mode: 'battle', level: 'target' }, has: hasLevel('target') },
	{ id: 'right', text: `Get 10 problems right`, goal: 10, count: p => p.right.length },
	blitzTopic('counting', 'Counting & probability', 2),
	famat('Algebra II', 4),
	{ id: 'amc', text: `Get 6 AMC problems right`, goal: 6, count: inSet('amc'), setup: { mode: 'battle', level: 'mix' }, has: hasLevel('mix') },
	{ id: 'win', text: `Win a 1v1 battle in any mode`, goal: 1, count: p => p.wins.filter(r => r.mode !== 'raid').length },
];
/** One a week, the same way. */
export const WEEKLY: Challenge[] = [
	{ id: 'week40', text: `Get 40 problems right`, goal: 40, count: p => p.right.length },
	{
		id: 'weekaime', text: `Beat Mr. Commuting with 3 AIME problems right in the battle`, goal: 1,
		count: p => p.wins.filter(r => r.bot && p.rightIn(r.battle).filter(a => QuizHistory.setOf(a) === 'aime').length >= 3).length,
		setup: { mode: 'battle', level: 'aime' }, has: hasLevel('aime'),
	},
	{ id: 'weekdays', text: `Get a problem right on 5 different days`, goal: 5, count: p => new Set(p.right.map(a => dayOf(a.time))).size },
	{ id: 'weekwins', text: `Win 5 battles in any mode`, goal: 5, count: p => p.wins.length },
	{ id: 'weekblitz', text: `Get 25 problems right in Blitz`, goal: 25, count: inSet('blitz'), setup: { mode: 'blitz' }, has: hasBlitz },
	{ id: 'weekraid', text: `Beat the raid boss twice`, goal: 2, count: p => p.wins.filter(r => r.mode === 'raid').length, setup: { mode: 'raid' } },
];

export type Period = 'day' | 'week';
export const PERIODS: Period[] = ['day', 'week'];
/** A player's challenge for today or this week. */
export interface ChallengeStatus {
	period: Period;
	challenge: Challenge;
	/** never more than the goal */
	count: number;
	done: boolean;
	/** the last day it can be done, as a date */
	ends: string;
}
export function challengeFor(userid: string, period: Period, now = Date.now()): ChallengeStatus {
	const today = dayOf(now);
	const first = period === 'day' ? today : mondayOf(today);
	const list = period === 'day' ? DAILY : WEEKLY;
	const have = list.filter(c => !c.has || c.has());
	const finished = doneBy(userid).get(periodKey(period, first));
	const challenge = list.find(c => c.id === finished) || have[(period === 'day' ? first : Math.floor((first + 3) / 7)) % have.length];
	const ends = dateOf(period === 'day' ? first : first + 6);
	if (finished) return { period, challenge, count: challenge.goal, done: true, ends };

	const history = QuizHistory.historyOf(userid);
	const answers: QuizAnswers.SavedAnswer[] = [];
	for (let i = history.answers.length - 1; i >= 0 && dayOf(history.answers[i].time) >= first; i--) {
		if (history.answers[i].mode !== 'study') answers.unshift(history.answers[i]);
	}
	const count = Math.min(challenge.goal, challenge.count({
		answers, right: answers.filter(a => a.result === 'right'),
		wins: resultsOf(userid).filter(r => dayOf(r.time) >= first && countsAsWin(r)),
		rightIn: battle => history.battle(battle).filter(a => a.result === 'right'),
	}));
	return { period, challenge, count, done: count >= challenge.goal, ends };
}
function periodKey(period: Period, first: number) {
	return `${period}-${dateOf(first)}`;
}
/** Challenges a player has finished, ever. */
export function challengesDone(userid: string, period: Period) {
	return [...doneBy(userid).keys()].filter(key => key.startsWith(`${period}-`)).length;
}

// ---- news -----------------------------------------------------------------------

/**
 * A player got a problem right or a battle ended, so their progress may have changed. `news`: what to tell them, if they finished
 * a challenge or a streak got longer. `battle`: where it was ('' = Study mode).
 */
export const events: {
	onNews: ((userid: ID, battle: string, news: string[]) => void) | null,
	/** draw the Quests tab again, if it's open */
	redraw: ((userid: ID) => void) | null,
} = { onNews: null, redraw: null };

/** Saves the challenges this player has just finished, and returns what to tell them. */
function finishChallenges(userid: string): string[] {
	const news: string[] = [];
	for (const period of PERIODS) {
		const today = dayOf(Date.now());
		const key = periodKey(period, period === 'day' ? today : mondayOf(today));
		const status = challengeFor(userid, period);
		if (!status.done || doneBy(userid).has(key)) continue;
		doneBy(userid).set(key, status.challenge.id);
		append(DONE_PATH, { time: Date.now(), userid, period: key, id: status.challenge.id });
		news.push(`&#127919; ${period === 'day' ? 'Daily' : 'Weekly'} challenge done: ${status.challenge.text.replace(/&/g, '&amp;')}!`);
	}
	return news;
}

// quiz-history is imported above, so its listener has already added the answer
QuizAnswers.onSaved.push(answer => {
	if (answer.result !== 'right') return;
	const news: string[] = [];
	const today = dayOf(answer.time);
	// only the first right answer of a day makes the streak longer
	const { answers } = QuizHistory.historyOf(answer.userid);
	const first = answers.findLast((a, i) => i < answers.length - 1 && a.result === 'right');
	if (!first || dayOf(first.time) < today) {
		const { current, next } = solveStreak(answer.userid, answer.time);
		if (MILESTONES.includes(current)) news.push(`&#128293; ${current} days in a row! That's a milestone.`);
		else if (current > 1) news.push(`&#128293; ${current} days in a row!${next ? ` Next milestone: ${next}.` : ''}`);
	}
	news.push(...finishChallenges(answer.userid));
	events.onNews?.(answer.userid as ID, answer.battle || '', news);
});

/** A battle ended for a player. */
export function saveResult(result: Omit<BattleResult, 'time' | 'right'>) {
	// guest names are handed out again after a restart, so they don't stand for one person
	if (!result.userid || result.userid.startsWith('guest')) return;
	const { userid, battle } = result;
	resultsOf(userid); // read the log first, or this one would be in it twice
	const right = QuizHistory.historyOf(userid).battle(battle).filter(a => a.result === 'right').length;
	const saved: BattleResult = { time: Date.now(), ...result, right };
	append(RESULTS_PATH, saved);
	addResult(saved);
	const news = finishChallenges(userid);
	if (saved.mode !== 'raid' && countsAsWin(saved)) {
		const { current, best } = winStreak(userid);
		if (current > 1) news.push(`&#9876;&#65039; ${current} wins in a row!${current === best && current > 2 ? ` Your best yet.` : ''}`);
	}
	events.onNews?.(userid as ID, battle, news);
}
