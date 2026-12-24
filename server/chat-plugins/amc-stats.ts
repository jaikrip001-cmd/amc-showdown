/**
 * My stats: a tab (view-amcstats) with every question a player got right or wrong.
 *
 * - /mystats opens it, and so does the My stats button on the /amchome card. A few seconds after a battle it opens by
 *   itself with that battle's questions, unless the player turned that off in the tab.
 * - Everything stays in one tab: its buttons run /mystats with a change (a filter, a page, show a question), which is
 *   kept per player in memory, and the tab is drawn again.
 * - Players only see their own.
 *
 * What a player has answered comes from quiz-history.
 */
import { Utils } from '../../lib';
import * as QuizAnswers from '../quiz-answers';
import * as QuizHistory from '../quiz-history';
import * as Feedback from './feedback';

const PAGE_ID = 'amcstats';
const PER_PAGE = 25;
/** the battle view shows the picture of this many missed questions right away; the rest have a Show button */
const OPEN_AFTER_BATTLE = 4;
/** After a battle, the tab waits this long: the client is still playing the last turn when the server is done. */
export const autoOpen = { delay: 6000 };

const VIEWS = { battle: 'Last battle', questions: 'All questions' };
type View = keyof typeof VIEWS;
const FILTERS = { all: 'All', missed: 'Missed', right: 'Right' };
type Filter = keyof typeof FILTERS;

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
}
const states = new Map<string, StatsState>();
/** players who don't want the tab to open by itself */
const autoOff = new Set<string>();

function getState(userid: string): StatsState {
	let state = states.get(userid);
	if (!state) {
		state = { view: 'questions', filter: 'all', set: '', page: 0, battle: '', open: new Set(), reports: new Map() };
		states.set(userid, state);
	}
	return state;
}

const esc = Utils.escapeHTML;
const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';

/** the same blue as the active button on the /amchome card */
const ACTIVE_STYLE = 'background:#2f6fd6;color:#fff;border-color:#1f4f9e;font-weight:bold';

function button(cmd: string, label: string, active = false) {
	return `<button class="button" name="send" value="/mystats ${esc(cmd)}" style="margin:1px${active ? `;${ACTIVE_STYLE}` : ''}">` +
		`${active ? '&#10003; ' : ''}${label}</button>`;
}
function ago(time: number) {
	const min = Math.round((Date.now() - time) / 60000);
	if (min < 1) return 'just now';
	if (min < 60) return `${min}m ago`;
	if (min < 48 * 60) return `${Math.round(min / 60)}h ago`;
	return `${Math.round(min / 1440)}d ago`;
}

const ICONS: Record<QuizAnswers.AnswerResult, string> = {
	right: '&#9989;', wrong: '&#10060;', skip: '&#9197;&#65039;', timeout: '&#8987;', unanswered: '',
};
function yourAnswer(answer: QuizAnswers.SavedAnswer) {
	if (answer.result === 'skip') return `you skipped it`;
	if (answer.result === 'timeout') return `you ran out of time`;
	return `you: <b>${esc(answer.picked)}</b>`;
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
	const box = (html: string) =>
		`<div style="padding:6px 0;border-top:1px solid rgba(128,128,128,0.35)">${ICONS[answer.result]} ${html}</div>`;
	if (!q) return box(`${esc(entry.qid)} <small>(no longer in the question data)</small> &mdash; ${yourAnswer(answer)}`);
	const about = [QuizHistory.SET_NAMES[entry.set], ago(answer.time)];
	if (entry.tries > 1) about.push(`right ${entry.tries - entry.misses} of ${entry.tries} times`);
	let html = `<b>${esc(q.title)}</b> &mdash; ${yourAnswer(answer)}, answer: <b>${esc(q.answer)}</b> ` +
		button(`${open ? 'hide' : 'show'} ${entry.key}`, open ? 'Hide' : 'Show') +
		` <small style="opacity:0.7">${about.join(' &middot; ')}</small>`;
	if (open) {
		let image = '', solution = '';
		try {
			image = q.image();
			solution = q.solution();
		} catch {} // a picture that went missing: the line is still worth showing
		html += `<div style="margin:6px 0">${image ? `<img src="${image}" style="${IMG_STYLE}">` : `<small>Its picture is missing.</small>`}</div>`;
		if (solution) html += `<div><small><b>Solution</b></small></div><div style="margin:6px 0"><img src="${solution}" style="${IMG_STYLE}"></div>`;
		html += `<div>` +
			(q.link ? `<a href="${esc(q.link)}" target="_blank" rel="noopener">Worked solutions on the AoPS Wiki</a> ` : ``) +
			`${renderReport(entry.key, state)}</div>`;
	}
	return box(html);
}

function renderBattle(history: QuizHistory.PlayerHistory, state: StatsState, room: Room | null | undefined) {
	const answers = history.battle(state.battle);
	if (!answers.length) return `<p>Your next battle's questions show up here when it ends.</p>`;
	const right = answers.filter(a => a.result === 'right').length;
	const rows = answers.map(answer => {
		const entry = history.entries.get(QuizHistory.keyOf(answer))!;
		return renderRow(entry, answer, state);
	});
	const back = room ? ` <button class="button" name="joinRoom" value="${room.roomid}">&#8617; Back to battle</button>` : ``;
	return `<p><b>${right}/${answers.length} right</b> in this battle${back}</p>${rows.join('')}`;
}

function renderQuestions(history: QuizHistory.PlayerHistory, state: StatsState) {
	const inSet = history.list({ set: state.set });
	const missed = inSet.filter(e => e.missed);
	const counts = { all: inSet.length, missed: missed.length, right: inSet.length - missed.length };
	const filters = (Object.keys(FILTERS) as Filter[]).map(f =>
		button(`filter ${f}`, `${FILTERS[f]} (${counts[f]})`, state.filter === f));
	const have = new Set([...history.entries.values()].map(e => e.set));
	const sets = ['' as const, ...QuizHistory.SETS.filter(s => have.has(s) || s === state.set)].map(s =>
		button(`set ${s || 'any'}`, s ? QuizHistory.SET_NAMES[s] : 'Every set', state.set === s));
	const list = state.filter === 'all' ? inSet : state.filter === 'missed' ? missed : inSet.filter(e => !e.missed);
	const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
	state.page = Math.min(state.page, pages - 1);
	const rows = list.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE)
		.map(entry => renderRow(entry, entry.latest, state));
	const pager = pages < 2 ? `` : `<p>${state.page ? button(`page ${state.page}`, '&#9664; Newer') : ``} ` +
		`Page ${state.page + 1} of ${pages} ${state.page < pages - 1 ? button(`page ${state.page + 2}`, 'Older &#9654;') : ``}</p>`;
	const none = state.filter === 'missed' ? `Nothing missed here. Nice!` : `No questions here yet.`;
	return `<p>${filters.join(' ')}</p>${have.size > 1 ? `<p>${sets.join(' ')}</p>` : ``}` +
		`<p><small>Missed = wrong, skipped or out of time. A question leaves Missed once you get it right.</small></p>` +
		(rows.length ? rows.join('') + pager : `<p>${none}</p>`);
}

export function renderPage(userid: string): string {
	const state = getState(userid);
	const history = QuizHistory.historyOf(userid);
	const wrap = (html: string) => `<div class="pad" style="max-width:900px;margin:0 auto"><h2>&#128202; My stats</h2>${html}</div>`;
	if (!history.answers.length) {
		return wrap(`<p>Nothing here yet. Every question you answer in a battle or a Team Raid shows up here, right or wrong.</p>`);
	}
	const views = (Object.keys(VIEWS) as View[]).map(v => button(`view ${v}`, VIEWS[v], state.view === v));
	const auto = !autoOff.has(userid);
	return wrap(`<p>${views.join(' ')}</p>` +
		(state.view === 'battle' ? renderBattle(history, state, openBattleRoom(Users.get(userid), state.battle)) : renderQuestions(history, state)) +
		`<p style="margin-top:12px"><small>Open this tab after every battle: <b>${auto ? 'on' : 'off'}</b></small> ` +
		`${button(`auto ${auto ? 'off' : 'on'}`, `Turn ${auto ? 'off' : 'on'}`)}</p>`);
}

/** Show the tab with this battle's questions, the first few missed ones open. */
function setBattle(userid: string, battle: string) {
	const state = getState(userid);
	state.view = 'battle';
	state.battle = battle;
	const missed = QuizHistory.historyOf(userid).battle(battle).filter(a => a.result !== 'right').map(QuizHistory.keyOf);
	state.open = new Set([...new Set(missed)].slice(0, OPEN_AFTER_BATTLE));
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

export const pages: Chat.PageTable = {
	amcstats(args, user) {
		this.title = 'My stats';
		if (!user.named) return `<div class="pad"><h2>&#128202; My stats</h2><p>Choose a name first: your questions are saved under it.</p></div>`;
		return renderPage(user.id);
	},
};

export const commands: Chat.ChatCommands = {
	missed(target, room, user) {
		const state = getState(user.id);
		Object.assign(state, { view: 'questions', filter: 'missed', set: '', page: 0 });
		return this.parse('/mystats');
	},
	missedhelp: [`/missed - Opens My stats with the questions you got wrong and haven't gotten right since.`],
	myquestions: 'mystats',
	async mystats(target, room, user, connection) {
		const [action, ...rest] = target.trim().split(' ');
		const arg = rest.join(' ');
		const state = getState(user.id);
		switch (toID(action)) {
		case '':
			await openTab(user, connection);
			return;
		case 'battle':
			setBattle(user.id, QuizAnswers.battleId(arg));
			await openTab(user, connection);
			return;
		case 'view':
			if (!Object.hasOwn(VIEWS, arg)) return this.parse('/help mystats');
			state.view = arg as View;
			break;
		case 'filter':
			if (!Object.hasOwn(FILTERS, arg)) return this.parse('/help mystats');
			state.filter = arg as Filter;
			state.page = 0;
			break;
		case 'set':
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
			const entry = QuizHistory.historyOf(user.id).entries.get(key);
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
		`/mystats - Opens a tab with every question you've answered, right or wrong, with its solution. It also opens after a battle; turn that off in the tab, or with /mystats auto off.`,
		`/missed - Opens it with only the questions you got wrong and haven't gotten right since.`,
	],
};
