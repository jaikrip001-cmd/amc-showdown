/**
 * My stats: a tab (view-amcstats) with how a player has been doing, and every question they got right or wrong.
 *
 * - /mystats opens it, and so does the My stats button on the /amchome card. A few seconds after a battle it opens by
 *   itself with that battle's questions, unless the player turned that off in the tab.
 * - Everything stays in one tab: its buttons run /mystats with a change (a filter, a page, show a question), which is
 *   kept per player in memory, and the tab is drawn again.
 * - Players only see their own, except for the leaderboard (/leaderboard), which has everyone's rank and rating.
 *
 * /quests opens it on the streaks and the challenges for today and this week (see quiz-goals).
 *
 * Study mode (/study) asks the questions a player missed again, one at a time and with no clock, until they get them right.
 * Answers there are saved like any other (mode 'study'), so a right one takes the question off the Missed list, but no
 * rating changes. It also has every AIME problem, seen before or not. What it can ask is in QuizHistory.STUDY_SOURCES.
 *
 * What a player has answered comes from quiz-history.
 *
 * The look is the client's own (its ladder tables, HP bars, status tags, section headers and Pokemon icons), through the
 * class names in its CSS, so it follows the light and dark themes by itself.
 */
import { Utils } from '../../lib';
import * as QuizAnswers from '../quiz-answers';
import * as QuizGate from '../quiz-gate';
import * as QuizGoals from '../quiz-goals';
import * as QuizHistory from '../quiz-history';
import * as QuizRanks from '../quiz-ranks';
import * as QuizRatings from '../quiz-ratings';
import { isSetUp } from './amc-home';
import * as Feedback from './feedback';

const PAGE_ID = 'amcstats';
const PER_PAGE = 25;
/** the battle view shows the picture of this many missed questions right away; the rest have a Show button */
const OPEN_AFTER_BATTLE = 4;
/** After a battle, the tab waits this long: the client is still playing the last turn when the server is done. */
export const autoOpen = { delay: 6000 };

const VIEWS = { stats: 'Stats', battle: 'Last battle', questions: 'All questions', study: 'Study', quests: 'Quests', ranks: 'Leaderboard' };
type View = keyof typeof VIEWS;
/** the client's (Font Awesome) icon on each tab */
const VIEW_ICONS: Record<View, string> = {
	stats: 'bar-chart', battle: 'history', questions: 'list-ul', study: 'book', quests: 'bullseye', ranks: 'trophy',
};
/** the Pokemon next to each question set */
const SET_POKEMON: Record<QuizHistory.QuestionSet, string> = {
	amc: 'alakazam', famat: 'metagross', target: 'decidueye', aime: 'deoxys', blitz: 'jolteon', raid: 'terapagos',
};
const FILTERS = { all: 'All', missed: 'Missed', right: 'Right' };
type Filter = keyof typeof FILTERS;

/** A round of Study mode. */
interface StudyRound {
	source: string;
	/** the question that's up (null = went through all of them) */
	item: QuizHistory.StudyItem | null;
	/** when it was shown */
	startAt: number;
	/** the answer to it, once there is one */
	answer: { picked: string, result: 'right' | 'wrong' | 'skip' } | null;
	/** why the last typed answer was sent back */
	note: string;
	/** keys asked in this round, and how many were right */
	asked: Set<string>;
	right: number;
}

interface StatsState {
	view: View;
	filter: Filter;
	set: QuizHistory.QuestionSet | '';
	/** from 0 */
	page: number;
	/** the battle in the Last battle view ('' = none yet) */
	battle: string;
	/** questions whose picture is showing (keys, see QuizHistory.keyOf) */
	open: Set<string>;
	/** what came of reporting a question (by key), shown where its Report button was */
	reports: Map<string, string>;
	study: StudyRound | null;
	/** which leaderboard */
	board: QuizRanks.RatingKind;
}
const states = new Map<string, StatsState>();
/** players who don't want the tab to open by itself */
const autoOff = new Set<string>();

function getState(userid: string): StatsState {
	let state = states.get(userid);
	if (!state) {
		state = {
			view: 'stats', filter: 'all', set: '', page: 0, battle: '', open: new Set(), reports: new Map(), study: null, board: 'math',
		};
		states.set(userid, state);
	}
	return state;
}

const esc = Utils.escapeHTML;
const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';

/** the same blue as the active button on the /amchome card */
const ACTIVE_STYLE = 'background:#2f6fd6;color:#fff;text-shadow:none;border-color:#1f4f9e;font-weight:bold';

function button(cmd: string, label: string, active = false) {
	return `<button class="button" name="send" value="/mystats ${esc(cmd)}" style="margin:1px${active ? `;${ACTIVE_STYLE}` : ''}">` +
		`${active ? '&#10003; ' : ''}${label}</button>`;
}
/** Choices joined into one bar, where the blue one is picked: for a filter that shouldn't look like the buttons around it. */
function segments(options: [cmd: string, label: string][], current: string) {
	return `<div style="white-space:nowrap">${options.map(([cmd, label], i) => {
		const [left, right] = [i ? 0 : 6, i < options.length - 1 ? 0 : 6];
		return `<button class="button" name="send" value="/mystats ${esc(cmd)}" style="margin:0 0 0 ${i ? -1 : 0}px;padding:5px 14px;` +
			`border-radius:${left}px ${right}px ${right}px ${left}px${cmd === current ? `;${ACTIVE_STYLE}` : ''}">${label}</button>`;
	}).join('')}</div>`;
}
/** The client takes real checkboxes out of chat HTML, so this is a button that looks like one. */
function checkbox(cmd: string, label: string, checked: boolean) {
	const box = `<span style="display:inline-block;width:14px;height:14px;line-height:14px;margin-right:6px;border-radius:3px;text-align:center;` +
		`font-size:11px;font-weight:bold;color:#fff;border:1px solid ${checked ? '#1f4f9e;background:#2f6fd6' : 'rgba(128,128,128,0.9)'}">` +
		`${checked ? '&#10003;' : '&nbsp;'}</span>`;
	return `<button name="send" value="/mystats ${esc(cmd)}" style="background:none;border:0;padding:2px 0;color:inherit;font-size:9pt;font-family:Verdana,Helvetica,Arial,sans-serif;cursor:pointer" ` +
		`aria-label="${esc(label)}: ${checked ? 'on' : 'off'}">${box}${label}</button>`;
}
function ago(time: number) {
	const min = Math.round((Date.now() - time) / 60000);
	if (min < 1) return 'just now';
	if (min < 60) return `${min}m ago`;
	if (min < 48 * 60) return `${Math.round(min / 60)}h ago`;
	return `${Math.round(min / 1440)}d ago`;
}

/** How an answer went, as a tag like the status ones under an HP bar (BRN, PAR). */
const TAGS: Record<QuizAnswers.AnswerResult, [label: string, color: string]> = {
	right: ['RIGHT', '#2e8b3d'], wrong: ['WRONG', '#d04526'], skip: ['SKIP', '#777777'], timeout: ['TIME', '#8a6d00'],
	unanswered: ['', '#777777'],
};
function tag(result: QuizAnswers.AnswerResult) {
	const [label, color] = TAGS[result];
	return `<span style="display:inline-block;width:46px;text-align:center;font-size:7pt;font-weight:bold;padding:1px 2px;` +
		`border-radius:3px;background:${color};color:#fff">${label}</span>`;
}
/** `inline`: next to text in a button or header, where the icon's empty top and sides would make it too big */
function setIcon(set: QuizHistory.QuestionSet, inline = false) {
	return `<psicon pokemon="${SET_POKEMON[set]}" style="vertical-align:middle${inline ? ';margin:-12px -4px -6px -8px' : ''}" />`;
}
/** A section header, like the ones in the teambuilder's lists. */
function header(html: string) {
	return `<div class="utilichart" style="margin:12px 0 6px"><h3 style="margin:0">${html}</h3></div>`;
}
function yourAnswer(answer: QuizAnswers.SavedAnswer) {
	if (answer.result === 'skip') return `you skipped it`;
	if (answer.result === 'timeout') return `you ran out of time`;
	return `you: <b>${esc(answer.picked)}</b>`;
}

/** A picture that went missing shouldn't take the whole tab with it. */
function safePicture(get: () => string) {
	try {
		return get();
	} catch {
		return '';
	}
}
function solutionLink(q: QuizHistory.ShownQuestion) {
	return q.link ? `<a href="${esc(q.link)}" target="_blank" rel="noopener">Worked solutions on the AoPS Wiki</a> ` : ``;
}

/** The Report button: replies to /reportquestion only show in chat rooms, so here it's all on the page. */
function renderReport(key: string, state: StatsState) {
	const done = state.reports.get(key);
	if (done) return `<small>&#128681; ${esc(done)}</small>`;
	const reasons = Object.entries(Feedback.QUESTION_REASONS).filter(([reason]) => reason !== 'other')
		.map(([reason, label]) => button(`report ${key}, ${reason}`, esc(label)));
	return `<details><summary style="cursor:pointer"><small>&#128681; Report a problem with this question</small></summary>` +
		`<div>${reasons.join(' ')}</div><form data-submitsend="/mystats report ${esc(key)}, other, {note}" style="margin:4px 0">` +
		`<input name="note" class="textbox" placeholder="Or tell us what's wrong" style="width:260px" autocomplete="off" /> ` +
		`<button class="button" type="submit">Send</button></form></details>`;
}

/** One question: a line about it, and its picture and solution when it's open. `answer`: the one the line is about. */
function renderRow(entry: QuizHistory.HistoryEntry, answer: QuizAnswers.SavedAnswer, state: StatsState) {
	const open = state.open.has(entry.key);
	const q = QuizHistory.findQuestion(entry);
	const row = (title: string, details: string[], right = '', below = '') =>
		`<div class="infobox" style="margin:4px 0"><table style="width:100%;border-spacing:0"><tr>` +
		`<td style="width:44px;padding:0">${setIcon(entry.set)}</td><td style="padding:2px 6px">${tag(answer.result)} <b>${title}</b>` +
		`<div style="margin-top:2px"><small>${details.join(' &middot; ')}</small></div></td>` +
		`<td style="width:60px;padding:0;text-align:right">${right}</td></tr></table>${below}</div>`;
	if (!q) return row(esc(entry.qid), ['no longer in the question data', yourAnswer(answer)]);
	const details = [yourAnswer(answer), `answer: <b>${esc(q.answer)}</b>`, QuizHistory.SET_NAMES[entry.set], ago(answer.time)];
	if (entry.tries > 1) details.push(`right ${entry.tries - entry.misses} of ${entry.tries} times`);
	let html = '';
	if (open) {
		const image = safePicture(q.image);
		const solution = safePicture(q.solution);
		html += `<div style="margin:6px 0">${image ? `<img src="${image}" style="${IMG_STYLE}">` : `<small>Its picture is missing.</small>`}</div>`;
		if (solution) html += `<div><small><b>Solution</b></small></div><div style="margin:6px 0"><img src="${solution}" style="${IMG_STYLE}"></div>`;
		html += `<div>${solutionLink(q)}${renderReport(entry.key, state)}</div>`;
	}
	return row(esc(q.title), details, button(`${open ? 'hide' : 'show'} ${entry.key}`, open ? 'Hide' : 'Show'), html);
}

// ---- stats ----------------------------------------------------------------------

const CHART_COLOR = '#4a86e8';
const CHART_HEIGHT = 160;
/** the rating chart covers this many questions, and needs this many to be worth drawing */
const CHART_QUESTIONS = 200;
const CHART_MIN = 5;

function percent(t: QuizHistory.Tally) {
	return Math.round(100 * t.right / t.count);
}
function duration(ms: number) {
	const seconds = Math.round(ms / 1000);
	return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
/**
 * The math rating after each question, as a line. It's an SVG inside an <img>, because the client strips drawings from
 * chat HTML. The labels are outside it, so that they take the color of the client's theme.
 */
export function ratingChart(ratings: number[]): string {
	const values = ratings.slice(-CHART_QUESTIONS);
	const [min, max] = [Math.min(...values), Math.max(...values)];
	const step = [25, 50, 100, 200, 500].find(s => (max - min) / s <= 4) || 1000;
	const low = Math.floor(min / step) * step;
	const high = Math.max(Math.ceil(max / step) * step, low + step);
	const steps = (high - low) / step;
	const last = Math.round(values[values.length - 1]);
	const x = (i: number) => Math.round((4 + 986 * i / (values.length - 1)) * 10) / 10;
	const y = (v: number) => Math.round((6 + CHART_HEIGHT * (high - v) / (high - low)) * 10) / 10;
	// the picture stretches to the width of the tab, and non-scaling-stroke keeps its lines even
	const line = (d: string, color: string, width: number) =>
		`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
	let svg = '', labels = '';
	for (let i = 0; i <= steps; i++) {
		svg += line(`M0 ${y(high - i * step)}H1000`, 'rgba(128,128,128,0.45)', 1);
		labels += `<div style="height:${i < steps ? CHART_HEIGHT / steps : 12}px;line-height:12px">${high - i * step}</div>`;
	}
	svg += line(`M${values.map((v, i) => `${x(i)} ${y(v)}`).join('L')}`, CHART_COLOR, 2);
	svg += line(`M${x(values.length - 1)} ${y(values[values.length - 1])}h0`, CHART_COLOR, 9);
	const height = CHART_HEIGHT + 12;
	svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${height}" viewBox="0 0 1000 ${height}" preserveAspectRatio="none">${svg}</svg>`;
	return `<table style="width:100%;border-spacing:0"><tr>` +
		`<td style="width:40px;vertical-align:top;text-align:right;padding:0 6px 0 0;font-size:8pt">${labels}</td>` +
		`<td style="padding:0;vertical-align:top"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" ` +
		`alt="Math rating over the last ${values.length} questions, now ${last}" style="display:block;width:100%;height:${height}px"></td>` +
		`<td style="width:44px;vertical-align:top;padding:0 0 0 6px"><div style="padding-top:${Math.max(0, Math.round(y(values[values.length - 1])) - 8)}px;` +
		`line-height:16px"><b>${last}</b></div></td></tr>` +
		`<tr><td></td><td style="padding:2px 0 0"><small style="float:right">now</small><small>${values.length} questions ago</small></td><td></td></tr></table>`;
}

/** A battle's HP bar, for how often a player is right: green, yellow from half down and red from a fifth, as in battles. */
function hpBar(t: QuizHistory.Tally) {
	const pct = percent(t);
	const color = pct > 50 ? '' : pct > 20 ? ' hp-yellow' : ' hp-red';
	return `<div class="statbar rstatbar" style="position:static;display:block;width:190px;min-height:0;padding:1px 0">` +
		`<div class="hpbar"><div class="hp${color}" style="width:${pct}%${pct ? '' : ';border:0'}"></div>` +
		`<div class="hptextborder"></div><div class="hptext">${pct}%</div></div></div>`;
}

function tallyRow(t: QuizHistory.Tally, icon = '', part = false) {
	const name = part ? `<small style="padding-left:46px">${esc(t.name)}</small>` : `${icon} <b>${esc(t.name)}</b>`;
	if (!t.count) return `<tr><td>${name}</td><td colspan="3"><small>none</small></td></tr>`;
	return `<tr><td>${name}</td><td>${hpBar(t)}</td><td>${t.right} of ${t.count}</td><td>${t.ms ? duration(t.ms) : '&ndash;'}</td></tr>`;
}
function tallyTable(first: string, rows: string[]) {
	const heads = [['', first], ['200px', 'Right'], ['90px', 'Questions'], ['90px', 'Usual time']]
		.map(([width, name]) => `<th${width ? ` style="width:${width}"` : ''}>${name}</th>`);
	return `<div class="ladder"><table style="width:100%"><tr>${heads.join('')}</tr>${rows.join('')}</table></div>`;
}

/** a set needs this many answers to be the one a player is best at */
const BEST_MIN = 5;

/** One of the boxes at the top: they all have a big number, a detail and a Pokemon with a name, so that they match. */
interface StatBox { title: string; value: string; detail: string; badge: string }

function ratingBox(player: QuizRatings.PlayerRatings, kind: QuizRanks.RatingKind): StatBox {
	const rank = QuizRanks.rankOf(player, kind);
	const box = { title: BOARDS[kind], badge: QuizRanks.renderRank(rank) };
	if (!QuizRatings.isRated(player, kind)) {
		return { ...box, value: '&ndash;', detail: kind === 'math' ? 'answer one in a 1v1 battle' : 'play a ranked battle' };
	}
	const left = QuizRanks.PLACEMENT[kind] - QuizRanks.countOf(player, kind);
	const { rd } = player[kind];
	const settled = rd > QuizRatings.PROVISIONAL_RD ? 'still settling in' : `&plusmn;${Math.round(rd)}`;
	return {
		...box, value: QuizRatings.showRating(player[kind]),
		detail: rank ? settled : `${left} more ${UNITS[kind]}${left === 1 ? '' : 's'} for a rank`,
	};
}
/** A set's Pokemon and name, in the same shape as a rank. */
function setBadge(label: string, set: QuizHistory.QuestionSet) {
	return `<b style="white-space:nowrap">${setIcon(set, true)} ${label}: ${QuizHistory.SET_NAMES[set].replace('MATHCOUNTS ', '')}</b>`;
}
function renderBoxes(boxes: StatBox[]) {
	// the badges have a row of their own, so they line up even when a detail takes two lines
	const row = (cell: (box: StatBox) => string) => `<tr>${boxes.map(cell).join('')}</tr>`;
	return `<div class="ladder"><table style="width:100%">${row(box => `<th style="width:25%">${box.title}</th>`)}` +
		row(box => `<td style="vertical-align:top;border-bottom:0"><div style="font-size:16pt;font-weight:bold">${box.value}</div><small>${box.detail}</small></td>`) +
		`${row(box => `<td style="border-top:0;padding:8px 5px 6px"><small>${box.badge}</small></td>`)}</table></div>`;
}

function days(count: number) {
	return `${count} day${count === 1 ? '' : 's'}`;
}
function streakBoxes(userid: string): StatBox[] {
	const solve = QuizGoals.solveStreak(userid);
	const wins = QuizGoals.winStreak(userid);
	const done = QuizGoals.PERIODS.map(period => QuizGoals.challengesDone(userid, period));
	return [
		{
			title: '&#128293; Solve streak', value: days(solve.current),
			detail: solve.today ? 'today is in' : solve.current ? 'get one right today to keep it' : 'get one right today to start one',
			badge: `<b>Best: ${days(solve.best)}</b>`,
		},
		{ title: '&#9876;&#65039; Win streak', value: `${wins.current}`, detail: '1v1 battles in a row', badge: `<b>Best: ${wins.best}</b>` },
		{
			title: '&#127937; Next milestone', value: solve.next ? days(solve.next) : '&ndash;',
			detail: solve.next ? `${days(solve.next - solve.current)} to go` : 'you passed them all', badge: `<b>Solve streak</b>`,
		},
		{ title: '&#127919; Quests done', value: `${done[0] + done[1]}`, detail: 'all time', badge: `<b>${done[0]} daily, ${done[1]} weekly</b>` },
	];
}
/** "Jan 3", from a date like 2027-01-03 */
function shortDate(date: string) {
	const [, month, day] = date.split('-').map(Number);
	return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]} ${day}`;
}
/** The Quests view: streaks, and the challenges for today and this week. */
function renderQuests(userid: string) {
	const quests = QuizGoals.PERIODS.map(period => {
		const { challenge, count, done, ends } = QuizGoals.challengeFor(userid, period);
		const [color, when] = period === 'day' ? ['#2f6fd6', `Today (${shortDate(ends)})`] : ['#7445c4', `This week (to ${shortDate(ends)})`];
		const bar = `<div style="max-width:340px;height:12px;margin:8px 0 4px;border:1px solid rgba(128,128,128,0.7);border-radius:7px;background:rgba(128,128,128,0.2)">` +
			`<div style="width:${Math.round(100 * count / challenge.goal)}%;height:12px;border-radius:6px;background:${done ? '#2e9e4f' : color}"></div></div>`;
		let action = '';
		if (!done && challenge.setup) {
			action = isSetUp(userid, challenge.setup) ? `<div><small>&#10003; Your setup card is ready for it. Start a battle there.</small></div>` :
				`<div style="margin-top:6px"><button class="button" name="send" value="/amchome challenge ${period}">Set it up</button> ` +
				`<small>changes your setup card to match</small></div>`;
		}
		return studyCard(color, when, `<div style="font-size:12pt;margin-top:4px"><b>${esc(challenge.text)}</b></div>${bar}` +
			`<div><b>${done ? '&#10003; Done' : `${count} of ${challenge.goal}`}</b></div>${action}`);
	});
	return renderBoxes(streakBoxes(userid)) + quests.join('') +
		`<p><small>Everyone gets the same quests, with a new one each midnight and each Monday. A win counts with at least ${QuizGoals.MIN_RIGHT} ` +
		`right answers in the battle. Study mode counts for your solve streak, but not for quests.</small></p>`;
}
/** How often they're right in each topic, best first, and the one to work on. */
function renderTopics(userid: string, totals: ReturnType<typeof QuizHistory.totals>) {
	const { topics, all } = totals;
	const unsorted = all.count - topics.reduce((sum, t) => sum + t.count, 0);
	const note = unsorted ? `<p><small>AMC and FAMAT Theta problems aren't sorted by topic, so ${unsorted} of your ${all.count} answers aren't in here.</small></p>` : '';
	if (!topics.length) return header('By topic') + note;
	const sure = topics.filter(t => t.count >= BEST_MIN);
	let summary = '';
	if (sure.length > 1) {
		const [best, worst] = [sure[0], sure[sure.length - 1]];
		const left = studyItems(studySource(worst.topic)!, userid).length;
		const study = left ? ` ${button(`study ${worst.topic}`, `Study the ${left} you missed`)}` : '';
		summary = `<p><b>Best:</b> ${esc(best.name)}, ${percent(best)}% &nbsp;&middot;&nbsp; <b>Work on:</b> ${esc(worst.name)}, ${percent(worst)}%${study}</p>`;
	}
	return header('By topic') + summary + tallyTable('Topic', topics.map(t => tallyRow(t))) + note;
}

function renderStats(userid: string, history: QuizHistory.PlayerHistory) {
	const totals = QuizHistory.totals(history);
	const book = QuizRatings.ratings();
	const now = book.current(userid);
	const missed = history.list({ missed: true });
	const setNamed = (name: string) => QuizHistory.SETS.find(s => QuizHistory.SET_NAMES[s] === name)!;
	const best = Utils.sortBy(totals.sets.filter(t => t.count >= BEST_MIN), t => -t.right / t.count)[0];
	const missedIn = (set: QuizHistory.QuestionSet) => missed.filter(entry => entry.set === set).length;
	const most = Utils.sortBy([...QuizHistory.SETS], set => -missedIn(set))[0];
	let html = renderBoxes([
		ratingBox(now, 'math'),
		ratingBox(now, 'battle'),
		{
			title: 'Right',
			value: totals.all.count ? `${percent(totals.all)}%` : '&ndash;',
			detail: totals.all.count ? `${totals.all.right} of ${totals.all.count}` : 'none yet',
			badge: best ? setBadge('Best', setNamed(best.name)) : '<b>Best: &ndash;</b>',
		},
		{
			title: 'Still missed',
			value: `${missed.length}`,
			detail: missed.length ? `of ${history.entries.size} different questions` : 'all caught up',
			badge: missed.length ? setBadge('Most', most) : '<b>Most: &ndash;</b>',
		},
	]);
	if (missed.length) {
		html += `<p>${button('view study', `<i class="fa fa-${VIEW_ICONS.study}" aria-hidden="true"></i> Study the ${missed.length === 1 ? 'one' : missed.length} you missed`)}</p>`;
	}
	const ratings = book.mathHistory.get(userid) || [];
	if (ratings.length >= CHART_MIN) html += header('Math rating') + ratingChart(ratings);
	if (totals.all.count) {
		const sets = totals.sets.flatMap(set => {
			return [tallyRow(set, setIcon(setNamed(set.name))), ...(set.parts || []).map(part => tallyRow(part, '', true))];
		});
		html += header('By question set') + tallyTable('Set', sets) +
			renderTopics(userid, totals) + header('Lately') + tallyTable('When', totals.periods.map(t => tallyRow(t)));
	}
	if (totals.study.count) {
		html += `<p><b>Study mode:</b> ${totals.study.right} of ${totals.study.count} right <small>(not counted above)</small></p>`;
	}
	return html + `<p><small>Skips and timeouts count as not right. Usual time is the middle one of your answers. ` +
		`Team Raid doesn't change your math rating.</small></p>`;
}

// ---- leaderboard -----------------------------------------------------------------

const BOARDS: Record<QuizRanks.RatingKind, string> = { math: 'Math rating', battle: 'Battle rating' };
const UNITS: Record<QuizRanks.RatingKind, string> = { math: 'question', battle: 'ranked battle' };
/** the leaderboard shows this many players, and yours under them if you're further down */
const BOARD_SIZE = 50;

function playerName(userid: string) {
	return `<username name="${esc(userid)}">${esc(Users.get(userid)?.name || userid)}</username>`;
}
function renderLeaderboard(userid: string, state: StatsState) {
	const kind = state.board;
	const { standings, placing } = QuizRanks.leaderboard(kind);
	const boards = (Object.keys(BOARDS) as QuizRanks.RatingKind[]).map(k => button(`board ${k}`, BOARDS[k], k === kind));
	const row = (s: QuizRanks.Standing) => {
		const mine = s.userid === userid;
		return `<tr${mine ? ' style="background:rgba(74,134,232,0.25)"' : ''}><td><b>${s.place}</b></td>` +
			`<td><b>${playerName(s.userid)}</b>${mine ? ' <small>(you)</small>' : ''}</td><td>${QuizRanks.renderRank(s.rank)}</td>` +
			`<td><b>${QuizRatings.showRating(s.rating)}</b> <small>&plusmn;${Math.round(s.rating.rd)}</small></td><td>${s.count}</td></tr>`;
	};
	const rows = standings.slice(0, BOARD_SIZE).map(row);
	const mine = standings.findIndex(s => s.userid === userid);
	if (mine >= BOARD_SIZE) rows.push(row(standings[mine]));
	const heads = [['40px', '#'], ['', 'Player'], ['150px', 'Rank'], ['110px', 'Rating'], ['110px', kind === 'math' ? 'Questions' : 'Ranked battles']]
		.map(([width, name]) => `<th${width ? ` style="width:${width}"` : ''}>${name}</th>`);
	let html = `<p>${boards.join(' ')}</p>`;
	html += rows.length ? `<div class="ladder"><table style="width:100%"><tr>${heads.join('')}</tr>${rows.join('')}</table></div>` :
		`<p>Nobody has a rank here yet. The first one takes ${QuizRanks.PLACEMENT[kind]} ${UNITS[kind]}s.</p>`;
	if (placing.length) {
		const names = placing.slice(0, BOARD_SIZE).map(p => `${playerName(p.userid)} (${p.count}/${QuizRanks.PLACEMENT[kind]})`);
		html += `<p><small>${QuizRanks.renderRank(null)}: ${names.join(', ')}</small></p>`;
	}
	const own = QuizRanks.rankOf(QuizRatings.ratings().current(userid), kind);
	const tiers = [...QuizRanks.RANKS].reverse().map(rank => {
		const next = QuizRanks.nextRank(rank);
		const range = !next ? `${rank.from} and up` : rank === QuizRanks.RANKS[0] ? `Under ${next.from}` : `${rank.from} to ${next.from - 1}`;
		const players = standings.filter(s => s.rank === rank).length;
		return `<tr${rank === own ? ' style="background:rgba(74,134,232,0.25)"' : ''}><td>${QuizRanks.renderRank(rank)}` +
			`${rank === own ? ' <small>(you)</small>' : ''}</td><td>${range}</td><td>${players || '&ndash;'}</td></tr>`;
	});
	const unranked = `<tr${own ? '' : ' style="background:rgba(74,134,232,0.25)"'}><td>${QuizRanks.renderRank(null)}` +
		`${own ? '' : ' <small>(you)</small>'}</td><td>Under ${QuizRanks.PLACEMENT[kind]} ${UNITS[kind]}s</td><td>${placing.length || '&ndash;'}</td></tr>`;
	return html + header('Ranks') + `<div class="ladder"><table style="width:100%"><tr><th>Rank</th><th style="width:170px">Rating</th>` +
		`<th style="width:110px">Players</th></tr>${tiers.join('')}${unranked}</table></div>` +
		`<p><small>Everyone starts at 1500, as ${QuizRanks.UNRANKED}. You get a rank after ${QuizRanks.PLACEMENT.math} rated questions for math, ` +
		`or ${QuizRanks.PLACEMENT.battle} ranked battles for battle. ? = still settling in.</small></p>`;
}

// ---- questions --------------------------------------------------------------------

function renderBattle(history: QuizHistory.PlayerHistory, state: StatsState, room: Room | null | undefined) {
	const answers = history.battle(state.battle);
	if (!answers.length) return `<p>Your next battle's questions show up here when it ends.</p>`;
	const right = answers.filter(a => a.result === 'right').length;
	const rows = answers.map(answer => {
		const entry = history.entries.get(QuizHistory.keyOf(answer))!;
		return renderRow(entry, answer, state);
	});
	const back = room ? ` ${QuizGate.roomLink(room.roomid, '&#8617; Back to battle')}` : ``;
	return `<p><b>${right}/${answers.length} right</b> in this battle <small>&middot; ${ago(answers[answers.length - 1].time)}</small>${back}</p>${rows.join('')}`;
}

function renderQuestions(history: QuizHistory.PlayerHistory, state: StatsState) {
	const inSet = history.list({ set: state.set });
	const missed = inSet.filter(e => e.missed);
	const counts = { all: inSet.length, missed: missed.length, right: inSet.length - missed.length };
	const filters = segments((Object.keys(FILTERS) as Filter[]).map(f => [`filter ${f}`, `${FILTERS[f]} (${counts[f]})`]), `filter ${state.filter}`);
	const have = new Set([...history.entries.values()].map(e => e.set));
	const sets = ['' as const, ...QuizHistory.SETS.filter(s => have.has(s) || s === state.set)].map(s =>
		button(`set ${s || 'any'}`, s ? `${setIcon(s, true)} ${QuizHistory.SET_NAMES[s]}` : 'Every set', state.set === s));
	const list = state.filter === 'all' ? inSet : state.filter === 'missed' ? missed : inSet.filter(e => !e.missed);
	const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
	state.page = Math.min(state.page, pages - 1);
	const rows = list.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE)
		.map(entry => renderRow(entry, entry.latest, state));
	const pager = pages < 2 ? `` : `<p>${state.page ? button(`page ${state.page}`, '&#9664; Newer') : ``} ` +
		`Page ${state.page + 1} of ${pages} ${state.page < pages - 1 ? button(`page ${state.page + 2}`, 'Older &#9654;') : ``}</p>`;
	const study = state.filter === 'missed' && missed.length ? ` ${button(`study ${state.set || 'all'}`, 'Study these')}` : ``;
	const none = state.filter === 'missed' ? `Nothing missed here. Nice!` : `No questions here yet.`;
	return `<div style="margin:10px 0">${filters}</div>${have.size > 1 ? `<p>${sets.join(' ')}</p>` : ``}` +
		`<p><small>Missed = wrong, skipped or out of time. A question leaves Missed once you get it right.</small>${study}</p>` +
		(rows.length ? rows.join('') + pager : `<p>${none}</p>`);
}

// ---- Study mode -----------------------------------------------------------------

/** The questions of a source that can still be shown. */
function studyItems(source: QuizHistory.StudySource, userid: string) {
	return source.items(userid).filter(item => QuizHistory.findQuestion(item));
}
function studySource(id: string) {
	return QuizHistory.STUDY_SOURCES.find(source => source.id === id);
}
function startStudy(userid: string, source: string) {
	const state = getState(userid);
	state.view = 'study';
	state.study = { source, item: null, startAt: 0, answer: null, note: '', asked: new Set(), right: 0 };
	nextStudy(userid, state.study);
}
/** Put up a random question that hasn't been asked in this round. */
function nextStudy(userid: string, round: StudyRound) {
	const source = studySource(round.source);
	const left = source ? studyItems(source, userid).filter(item => !round.asked.has(QuizHistory.keyOf(item))) : [];
	const item = left.length ? left[Math.floor(Math.random() * left.length)] : null;
	Object.assign(round, { item, startAt: Date.now(), answer: null, note: '' });
	if (item) round.asked.add(QuizHistory.keyOf(item));
}
/** Grade an answer ('' = show me), save it, or send it back with a note. */
function answerStudy(userid: string, round: StudyRound, text: string, giveUp = false) {
	const q = round.item && QuizHistory.findQuestion(round.item);
	if (!round.item || !q || round.answer) return;
	const grade = q.grade(text);
	if (!giveUp && (grade.result === 'retry' || grade.result === 'blank')) {
		round.note = grade.result === 'blank' ? `Type an answer first, or press Show answer.` : `${text}: ${grade.message || ''}`;
		return;
	}
	const result = giveUp ? 'skip' : grade.result === 'right' ? 'right' : 'wrong';
	round.answer = { picked: giveUp ? '' : text, result };
	if (result === 'right') round.right++;
	QuizAnswers.saveAnswer({
		userid, qid: round.item.qid, ...(round.item.part ? { part: round.item.part } : {}),
		picked: round.answer.picked.slice(0, 60), result, ms: Date.now() - round.startAt, mode: 'study',
	});
}

/** The Study page is teal and coral, apart from the /amchome card's green and purple. Only the main button is a strong color. */
const STUDY_COLORS = {
	missed: { bar: '#0f7b83', main: 'background:#0f7b83;border-color:#0a565c;color:#fff', option: 'background:#d9f0f1;color:#0a4b50;border:1px solid #0f7b83' },
	aime: { bar: '#ee6c4d', option: 'background:#ffe6df;color:#7a2a14;border:1px solid #ee6c4d' },
};
/** A box for one way to study, like the ones for starting a battle on the /amchome card. */
function studyCard(color: string, title: string, html: string) {
	return `<div style="margin:10px 0;padding:8px 12px 10px;border:1px solid rgba(128,128,128,0.35);border-left:5px solid ${color};` +
		`border-radius:6px;background:rgba(128,128,128,0.1)"><div style="font-size:12pt"><b>${title}</b></div>${html}</div>`;
}
function renderStudyMenu(userid: string) {
	const choices = (fresh: boolean) => QuizHistory.STUDY_SOURCES.filter(source => !!source.fresh === fresh)
		.map(source => ({ id: source.id, name: esc(source.name), topic: source.topic, count: studyItems(source, userid).length }))
		.filter(({ count }) => count);
	const send = (id: string, html: string, style: string) =>
		`<button class="button" name="send" value="/mystats study ${id}" style="${style}">${html}</button>`;

	const missed = choices(false);
	const all = missed.find(({ id }) => id === 'all');
	const pills = (topic: boolean) => missed.filter(choice => choice !== all && !!choice.topic === topic).map(({ id, name, count }) => send(id, `${name} (${count})`,
		'margin:2px 4px 2px 0;padding:3px 10px;border-radius:12px;text-shadow:none;' + STUDY_COLORS.missed.option)).join('');
	const main = all && send('all', `Study ${all.count === 1 ? 'the 1 missed question' : `all ${all.count} missed questions`}`,
		'display:block;width:100%;max-width:340px;box-sizing:border-box;margin:8px 0;padding:10px;border-radius:6px;' +
		`text-shadow:none;font-size:12pt;font-weight:bold;${STUDY_COLORS.missed.main}`);
	let html = `${main || `<p>You have no missed questions right now. Nice!</p>`}<div>${pills(false)}</div>${pills(true) ? `<div style="margin-top:4px"><small><b>By topic</b></small><br />${pills(true)}</div>` : ''}`;
	if (main) {
		html += `<div style="margin-top:6px"><small>One at a time, with no clock, and your ratings don't change. ` +
			`Get one right and it's off your Missed list.</small></div>`;
	}
	html = studyCard(STUDY_COLORS.missed.bar, '&#128214; Study missed', html);

	const aime = choices(true);
	if (aime.length) {
		// a table, so they're all as wide and stay on one row
		const cells = aime.map(({ id, name, count }) => {
			const label = `<b>${name}</b><br /><small>${count} left</small>`;
			return `<td style="width:${100 / aime.length}%;padding:0 4px 0 0">${send(id, label, `width:100%;box-sizing:border-box;padding:6px 2px;text-shadow:none;${STUDY_COLORS.aime.option}`)}</td>`;
		});
		html += studyCard(STUDY_COLORS.aime.bar, '&#127942; Practice the AIME', `<table style="width:100%;border-spacing:0;margin:8px 0 6px"><tr>${cells.join('')}</tr></table>` +
		`<small>Every AIME problem you haven't gotten right yet, new ones too. Answers are whole numbers from 0 to 999. No clock here either.</small>`);
	}
	return html;
}

function renderStudy(userid: string, state: StatsState) {
	const round = state.study;
	const source = round && studySource(round.source);
	if (!round || !source) return renderStudyMenu(userid);
	const done = round.asked.size - (round.item && !round.answer ? 1 : 0);
	const left = studyItems(source, userid).filter(item => !round.asked.has(QuizHistory.keyOf(item))).length;
	const head = `<p><b>${esc(source.name)}</b> <small>${done ? `&middot; ${round.right}/${done} right so far ` : ``}&middot; ${left} more after this</small> ` +
		`${button('stopstudy', 'Stop')}</p>`;
	const q = round.item && QuizHistory.findQuestion(round.item);
	if (!round.item || !q) {
		return `<p><b>That's all of them: ${round.right}/${done} right.</b></p>` +
			(studyItems(source, userid).length ? `<p>${button(`study ${source.id}`, 'Go again')} with the ones that are left.</p>` : ``) +
			`<p>${button('stopstudy', 'Pick another set')}</p>`;
	}
	const key = QuizHistory.keyOf(round.item);
	const big = 'font-size:16px;padding:8px 18px;margin:3px';
	const image = safePicture(q.image);
	let html = `${head}${header(`${setIcon(round.item.set, true)} ${esc(q.title)}`)}` +
		`<div style="margin:6px 0">${image ? `<img src="${image}" style="${IMG_STYLE}">` : `<small>Its picture is missing.</small>`}</div>`;
	if (round.answer) {
		const { picked, result } = round.answer;
		const verdict = result === 'right' ? `<b>Correct!</b> (${esc(picked)})` :
			result === 'wrong' ? `<b>Not quite.</b> You said ${esc(picked)}; the answer is <b>${esc(q.answer)}</b>.` :
			`The answer is <b>${esc(q.answer)}</b>.`;
		const solution = safePicture(q.solution);
		return html + `<p style="font-size:12pt">${tag(result)} ${verdict}</p>` +
			`<p><button class="button" name="send" value="/mystats next ${esc(key)}" style="${big}"><b>${left ? 'Next question' : 'Finish'}</b></button></p>` +
			(solution ? `<div><small><b>Solution</b></small></div><div style="margin:6px 0"><img src="${solution}" style="${IMG_STYLE}"></div>` : ``) +
			`<div>${solutionLink(q)}${renderReport(key, state)}</div>`;
	}
	const giveUp = `<button class="button" name="send" value="/mystats giveup ${esc(key)}" style="${big}">Show answer</button>`;
	if (round.note) html += `<p style="color:#c0392b"><b>${esc(round.note)}</b></p>`;
	if (q.choices) {
		return html + `<p>${QuizGate.LETTERS.map(l =>
			`<button class="button" name="send" value="/mystats answer ${esc(key)} ${l}" style="${big}"><b>${l}</b></button>`
		).join('')} &nbsp; ${giveUp}</p>`;
	}
	const unit = q.unit ? `<small>in <b>${esc(q.unit.replace(/\^2/g, '²').replace(/\^3/g, '³'))}</b></small> ` : ``;
	return html + `<form data-submitsend="/mystats answer ${esc(key)} {studyanswer}"><p>` +
		`<input name="studyanswer" class="textbox" placeholder="Your answer" style="font-size:16px;padding:7px;width:220px" autocomplete="off" /> ${unit}` +
		`<button class="button" type="submit" style="${big}"><b>Submit</b></button> ${giveUp}</p></form>`;
}

// ---- the tab --------------------------------------------------------------------

/** The ones a player starts with are numbers (DEFAULT_TRAINER_SPRITES in users.ts), and only the client knows their names. */
const STARTER_AVATARS: Record<string, string> = {
	1: 'lucas', 2: 'dawn', 101: 'ethan', 102: 'lyra', 169: 'hilbert', 170: 'hilda', 265: 'rosa', 266: 'nate',
};
function avatarUrl(avatar: string | number): string {
	const name = /^[0-9]+$/.test(`${avatar}`) ? STARTER_AVATARS[avatar] || 'unknown' : `${avatar}`;
	return Chat.plugins.avatars?.Avatars.src(name) || '';
}

export function renderPage(userid: string): string {
	const state = getState(userid);
	const history = QuizHistory.historyOf(userid);
	const user = Users.get(userid);
	const avatar = user ? avatarUrl(user.avatar) : '';
	const views = (Object.keys(VIEWS) as View[]).map(v => (
		`<button class="button" name="send" value="/mystats view ${v}" style="padding:5px 8px;margin:0 4px 4px 0` +
		`${state.view === v ? `;${ACTIVE_STYLE}` : ''}"><i class="fa fa-${VIEW_ICONS[v]}" aria-hidden="true"></i> ${VIEWS[v]}</button>`));
	const top = `<table style="border-spacing:0"><tr>${avatar ? `<td style="padding:0 10px 0 0"><img src="${esc(avatar)}" width="80" height="80" class="trainersprite"></td>` : ''}` +
		`<td><h2 style="margin:0 0 10px"><username name="${userid}">${esc(user?.name || userid)}</username> <small>My stats</small></h2>${views.join('')}</td></tr></table>`;
	const auto = !autoOff.has(userid);
	return `<div class="readable-bg" style="min-height:100%"><div class="pad" style="max-width:900px;margin:0 auto">${top}` +
		// Study mode and the leaderboard can have something for someone who hasn't answered any yet
		(state.view === 'study' ? renderStudy(userid, state) :
		state.view === 'quests' ? renderQuests(userid) :
		state.view === 'ranks' ? renderLeaderboard(userid, state) :
		!history.answers.length ? `<p>Nothing here yet. Every question you answer in a battle or a Team Raid shows up here, right or wrong.</p>` :
		state.view === 'stats' ? renderStats(userid, history) :
		state.view === 'battle' ? renderBattle(history, state, openBattleRoom(Users.get(userid), state.battle)) :
		renderQuestions(history, state)) +
		`<p style="margin-top:12px">${checkbox(`auto ${auto ? 'off' : 'on'}`, 'Open this tab after every battle', auto)}</p></div></div>`;
}

/** Show the tab with this battle's questions, the first few missed ones open. */
function setBattle(userid: string, battle: string) {
	const state = getState(userid);
	state.view = 'battle';
	state.battle = battle;
	const missed = QuizHistory.historyOf(userid).battle(battle).filter(a => a.result !== 'right').map(QuizHistory.keyOf);
	state.open = new Set([...new Set(missed)].slice(0, OPEN_AFTER_BATTLE));
}

/** The battle a player finished last. One that's still going isn't it yet. */
function lastBattle(userid: string) {
	const going = new Set([...Users.get(userid)?.games || []].filter(roomid => {
		const battle = Rooms.get(roomid)?.battle;
		return !!battle && !battle.ended;
	}).map(QuizAnswers.battleId));
	return QuizHistory.historyOf(userid).lastBattle(id => going.has(id));
}

/** Open the tab and switch to it. The client only switches to a tab that's new to it, so one that's open closes first. */
function openTab(user: User, connection: Connection) {
	if (connection.openPages?.has(PAGE_ID)) connection.send(`>view-${PAGE_ID}\n|deinit`);
	return Chat.resolvePage(`view-${PAGE_ID}`, user, connection);
}

/** The battle's room, if this player still has it open (hiding a room changes its ID, so look for the battle's). */
function openBattleRoom(user: User | null | undefined, battle: string) {
	const roomid = battle && user && [...user.inRooms].find(id => QuizAnswers.battleId(id) === battle);
	return roomid ? Rooms.get(roomid) : null;
}

/** Is this player in a battle that's still going? Then the tab shouldn't jump in front of it. */
function isBattling(user: User) {
	return [...user.games].some(roomid => {
		const battle = Rooms.get(roomid)?.battle;
		return !!battle && !battle.ended && !!battle.playerTable[user.id];
	});
}

QuizHistory.events.onBattleEnd = (userid, roomid) => {
	if (userid.startsWith('guest')) return; // their answers aren't saved
	const battle = QuizAnswers.battleId(roomid);
	const link = `&#128202; These questions are in <b>My stats</b>, with every other one you've answered. ` +
		button(`battle ${battle}`, 'Open My stats');
	Users.get(userid)?.sendTo(roomid, `|html|<div class="infobox">${link}</div>`);
	if (autoOff.has(userid)) return;
	setTimeout(() => {
		const user = Users.get(userid);
		if (!user || user.id !== userid || autoOff.has(userid) || isBattling(user)) return;
		// only where the battle is still open: someone who left it has moved on
		const room = openBattleRoom(user, battle);
		if (!room) return;
		const watching = user.connections.filter(connection => connection.inRooms.has(room.roomid));
		setBattle(userid, battle);
		for (const connection of watching) void openTab(user, connection);
	}, autoOpen.delay).unref();
};

QuizGoals.events.redraw = userid => {
	const user = Users.get(userid);
	if (!user || states.get(userid)?.view !== 'quests') return;
	for (const connection of user.connections) {
		if (connection.openPages?.has(PAGE_ID)) void Chat.resolvePage(`view-${PAGE_ID}`, user, connection);
	}
};

export const pages: Chat.PageTable = {
	amcstats(args, user) {
		this.title = 'My stats';
		if (!user.named) return `<div class="pad"><h2>&#128202; My stats</h2><p>Choose a name first: your questions are saved under it.</p></div>`;
		return renderPage(user.id);
	},
};

export const commands: Chat.ChatCommands = {
	async missed(target, room, user, connection) {
		const state = getState(user.id);
		Object.assign(state, { view: 'questions', filter: 'missed', set: '', page: 0 });
		await openTab(user, connection);
	},
	missedhelp: [`/missed - Opens My stats with the questions you got wrong and haven't gotten right since.`],
	async study(target, room, user, connection) {
		if (!toID(target)) {
			getState(user.id).view = 'study';
			await openTab(user, connection);
			return;
		}
		// the AIME set is for practice, so it's all of them and not only the missed ones
		const id = toID(target) === 'aime' ? 'aimeall' : toID(target);
		const source = QuizHistory.STUDY_SOURCES.find(s => s.id === id || toID(s.name).endsWith(id));
		if (!source) return this.parse('/help study');
		return this.parse(`/mystats study ${source.id}`);
	},
	studyhelp: [
		`/study - Study mode: go over the questions you missed one at a time, with no clock. Ratings don't change.`,
		`/study [${QuizHistory.STUDY_SOURCES.filter(s => !s.fresh).map(s => s.id).join(' | ')}] - Start with one set. AIME is every AIME problem you haven't gotten right yet; aimeeasy, aimemedium and aimehard are #1-5, #6-10 and #11-15.`,
	],
	quest: 'quests',
	async quests(target, room, user, connection) {
		getState(user.id).view = 'quests';
		await openTab(user, connection);
	},
	questshelp: [`/quests - Opens the Quests tab, with your streaks and the challenges for today and this week.`],
	ranks: 'leaderboard',
	async leaderboard(target, room, user, connection) {
		const kind = toID(target);
		if (kind && !Object.hasOwn(BOARDS, kind)) return this.parse('/help leaderboard');
		const state = getState(user.id);
		state.view = 'ranks';
		if (kind) state.board = kind as QuizRanks.RatingKind;
		await openTab(user, connection);
	},
	leaderboardhelp: [
		`/leaderboard [math | battle] - Opens the leaderboard, with everyone's rank by math rating or battle rating, and what each rank takes. Also /ranks.`,
	],
	setrating(target, room, user) {
		this.checkCan('lockdown');
		const parts = target.split(',').map(part => part.trim());
		const value = parts.pop() || '';
		const kinds = parts.length && Object.hasOwn(BOARDS, toID(parts[parts.length - 1])) ?
			[toID(parts.pop()) as string as QuizRanks.RatingKind] : Object.keys(BOARDS) as QuizRanks.RatingKind[];
		const name = parts.join(' ') || user.name;
		const userid = toID(name);
		const rank = QuizRanks.RANKS.find(r => toID(r.name) === toID(value));
		const off = toID(value) === 'off';
		const rating = rank ? rank.from : /^-?[0-9]{1,4}$/.test(value) ? Number(value) : null;
		if (!userid || (rating === null && !off)) return this.parse('/help setrating');
		if (userid.startsWith('guest')) throw new Chat.ErrorMessage(`Guests don't get ratings, since guest names are reused.`);
		const book = QuizRatings.ratings();
		const lines = kinds.map(kind => {
			if (off && !book.player(userid).real?.[kind]) return `${BOARDS[kind]}: it's already the real one`;
			const [before, after] = QuizRatings.setRating(userid, kind, rating, user.id);
			return `${BOARDS[kind]}: <b>${QuizRatings.showChange(before, after)}</b> ` +
				QuizRanks.renderRank(QuizRanks.rankOf(book.player(userid), kind));
		});
		const undo = `/setrating ${userid === user.id ? '' : `${userid}, `}${kinds.length === 1 ? `${kinds[0]}, ` : ''}off`;
		this.sendReplyBox(`<b>${esc(name)}</b><br />${lines.join('<br />')}` + (off ? '' :
			`<br /><small>The real rating is kept, with what you play from here on. To go back to it: <code>${undo}</code></small>`));
	},
	setratinghelp: [
		`/setrating [rank or number] - Really sets your math and battle ratings, like /setrating sunkern or /setrating 1200. Requires: ~`,
		`/setrating [math | battle], [rank or number] - Sets only one of them. Requires: ~`,
		`/setrating [user], [math | battle], [rank or number] - Does it for someone else (math or battle is optional). Requires: ~`,
		`/setrating off - Goes back to the real rating, as if it had never been set. It works with a user, math and battle too.`,
	],
	myquestions: 'mystats',
	async mystats(target, room, user, connection) {
		const [action, ...rest] = target.trim().split(' ');
		const arg = rest.join(' ');
		const state = getState(user.id);
		switch (toID(action)) {
		case '':
			state.view = 'stats';
			await openTab(user, connection);
			return;
		case 'battle':
			setBattle(user.id, QuizAnswers.battleId(arg));
			await openTab(user, connection);
			return;
		case 'study':
			if (!studySource(arg)) return this.parse('/help study');
			// started from the tab it stays where it is; typed in a chat it opens the tab
			startStudy(user.id, arg);
			if (!connection.openPages?.has(PAGE_ID)) {
				await openTab(user, connection);
				return;
			}
			break;
		case 'answer':
		case 'giveup':
		case 'next': {
			// the buttons name their question, so a second click can't answer the next one
			const [key, ...text] = rest;
			const round = state.study;
			if (!round?.item || QuizHistory.keyOf(round.item) !== key) break;
			if (action !== 'next') answerStudy(user.id, round, text.join(' ').trim(), action === 'giveup');
			else if (round.answer) nextStudy(user.id, round);
			break;
		}
		case 'stopstudy':
			state.study = null;
			break;
		case 'view':
			if (!Object.hasOwn(VIEWS, arg)) return this.parse('/help mystats');
			state.view = arg as View;
			// looked up each time: it's not in memory after a restart, and the tab may not have opened after the latest one
			if (state.view === 'battle') setBattle(user.id, lastBattle(user.id));
			break;
		case 'board':
			if (!Object.hasOwn(BOARDS, arg)) return this.parse('/help leaderboard');
			state.view = 'ranks';
			state.board = arg as QuizRanks.RatingKind;
			break;
		case 'filter':
			if (!Object.hasOwn(FILTERS, arg)) return this.parse('/help mystats');
			state.view = 'questions';
			state.filter = arg as Filter;
			state.page = 0;
			break;
		case 'set':
			state.view = 'questions';
			state.set = QuizHistory.SETS.find(s => s === arg) || '';
			state.page = 0;
			break;
		case 'page':
			state.page = Math.max(0, (parseInt(arg) || 1) - 1);
			break;
		case 'show':
			state.open.add(arg);
			state.reports.delete(arg);
			break;
		case 'hide':
			state.open.delete(arg);
			break;
		case 'report': {
			const [key, reason = '', ...note] = arg.split(',').map(part => part.trim());
			// a Study mode question may not be in their history yet
			const asked = state.study?.item;
			const entry = QuizHistory.historyOf(user.id).entries.get(key) || (asked && QuizHistory.keyOf(asked) === key ? asked : null);
			const q = entry && QuizHistory.findQuestion(entry);
			const found = q && Feedback.findQuestion(q.reportId);
			if (!found) return this.parse('/help mystats');
			try {
				Feedback.reportQuestion(user, found, toID(reason), note.join(', '));
				state.reports.set(key, `Thanks! The admins will take a look.`);
			} catch (e: any) {
				if (!(e instanceof Chat.ErrorMessage)) throw e;
				state.reports.set(key, e.message);
			}
			break;
		}
		case 'auto':
			if (arg === 'off') autoOff.add(user.id);
			else autoOff.delete(user.id);
			break;
		default:
			return this.parse('/help mystats');
		}
		await Chat.resolvePage(`view-${PAGE_ID}`, user, connection);
	},
	mystatshelp: [
		`/mystats - Opens a tab with your ratings, how often you're right in each set, and every question you've answered with its solution. It also opens after a battle; turn that off in the tab, or with /mystats auto off.`,
		`/missed - Opens it with only the questions you got wrong and haven't gotten right since.`,
	],
};
