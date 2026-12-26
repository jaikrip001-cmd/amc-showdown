/**
 * Feedback: players flag a broken problem or send general feedback, and admins read it all in one place.
 *
 * - Every problem card, result line, review row and fullscreen tab has a small "Report" button. It runs
 *   /reportquestion <id> (team:<id> for Team Raid questions), which shows a box with one-click reasons (answer choices
 *   missing, wrong answer key, cut off or hard to read, ...) and a line for a note.
 * - /feedback (or the Feedback button on the /amchome card) opens a tab with a short form: a bug, an idea, or anything
 *   else.
 * - Everything goes to logs/feedback.jsonl, one JSON object per line, so it survives restarts and can be read on the
 *   server with `tail ~/amc-showdown/logs/feedback.jsonl`. Marking an item done appends a {"done": ...} line.
 * - Admins (anyone with the lockdown permission) see it all on /feedbacklist: problem reports grouped by problem, with
 *   the picture and the answer key, and general feedback newest first. Each new item is also posted in the staff room,
 *   if the server has one, and sent as a private message from the server to every admin who is online.
 */
import { FS, Utils } from '../../lib';
import * as QuizGate from '../quiz-gate';
import * as TeamRaid from '../team-raid';

const LOG_PATH = 'logs/feedback.jsonl';
const NOTE_MAX = 500;
const MESSAGE_MAX = 1000;
/** per user: at most this many reports and feedback messages in RATE_WINDOW */
const RATE_LIMIT = 8;
const RATE_WINDOW = 10 * 60 * 1000;

export const QUESTION_REASONS: Record<string, string> = {
	choices: 'Answer choices missing',
	key: 'Answer key looks wrong',
	cutoff: 'Cut off or hard to read',
	picture: 'Wrong picture / not a full problem',
	other: 'Something else',
};
export const FEEDBACK_KINDS: Record<string, string> = {
	bug: 'Bug',
	idea: 'Idea',
	other: 'Other',
};

export interface FeedbackEntry {
	id: number;
	/** ms since epoch */
	time: number;
	user: string;
	userid: string;
	kind: 'question' | 'feedback';
	/** question reports: the problem id as used by /reportquestion (team: prefix for Team questions) */
	qid?: string;
	/** question reports: e.g. "2019 February Regional (Hillsborough) Geometry Individual #7", answer key */
	title?: string;
	answer?: string;
	/** question reports: a QUESTION_REASONS key; feedback: a FEEDBACK_KINDS key */
	reason: string;
	note: string;
	room?: string;
	done?: { by: string, time: number };
}

let entries: FeedbackEntry[] = [];
let nextId = 1;

function load() {
	entries = [];
	const byId = new Map<number, FeedbackEntry>();
	let text = '';
	try {
		text = FS(LOG_PATH).readIfExistsSync();
	} catch {}
	for (const line of text.split('\n')) {
		if (!line.trim()) continue;
		let obj: any;
		try {
			obj = JSON.parse(line);
		} catch {
			continue;
		}
		if (typeof obj.done === 'number') {
			const e = byId.get(obj.done);
			if (e) e.done = { by: obj.by || '', time: obj.time || 0 };
		} else if (typeof obj.undone === 'number') {
			const e = byId.get(obj.undone);
			if (e) delete e.done;
		} else if (typeof obj.id === 'number') {
			entries.push(obj);
			byId.set(obj.id, obj);
			nextId = Math.max(nextId, obj.id + 1);
		}
	}
}
load();

function write(obj: AnyObject) {
	try {
		FS(LOG_PATH).appendSync(JSON.stringify(obj) + '\n');
	} catch (e: any) {
		Monitor.crashlog(e, 'The feedback log');
	}
}

const recent = new Map<string, number[]>();
function rateLimited(userid: string) {
	const now = Date.now();
	const times = (recent.get(userid) || []).filter(t => now - t < RATE_WINDOW);
	recent.set(userid, times);
	if (times.length >= RATE_LIMIT) return true;
	times.push(now);
	return false;
}

function checkSender(user: User) {
	if (!user.named) throw new Chat.ErrorMessage(`Choose a name first, so we know who to ask if we need more details.`);
	if (user.locked || user.semilocked || user.namelocked) {
		throw new Chat.ErrorMessage(`You can't send feedback while you're locked.`);
	}
	if (rateLimited(user.id)) {
		throw new Chat.ErrorMessage(`Thanks, that's a lot of reports at once. Please wait a few minutes and try again.`);
	}
}

function canManage(user: User) {
	return user.can('lockdown');
}

function cleanText(text: string, max: number) {
	return text.replace(/\s+/g, ' ').trim().slice(0, max);
}

// ---- problems ------------------------------------------------------------------

export interface FoundQuestion {
	tag: string;
	title: string;
	answer: string;
	image: () => string;
	solution: () => string;
}

/** The problem behind a /reportquestion id: AMC, FAMAT Individual or MATHCOUNTS, or a Team question with a team: prefix. */
export function findQuestion(tag: string): FoundQuestion | null {
	tag = tag.trim();
	if (!/^(team:)?[\w~-]{1,120}$/.test(tag)) return null;
	if (tag.startsWith('team:')) {
		const q = TeamRaid.findTeamQuestion(tag.slice(5));
		if (!q) return null;
		const parts = Object.entries(q.parts || {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v!.split('|')[0]}`);
		if (q.ans) parts.push(`final: ${q.ans.split('|')[0]}`);
		return {
			tag, title: `${q.exam} #${q.num}`, answer: parts.join(', ') || '?',
			image: () => TeamRaid.imageDataUri(q), solution: () => TeamRaid.solutionDataUri(q),
		};
	}
	const q = QuizGate.findQuestion(tag);
	if (!q) return null;
	return {
		tag: q.id, title: `${q.exam} #${q.num}`, answer: QuizGate.answerText(q),
		image: () => QuizGate.imageDataUri(q), solution: () => QuizGate.solutionDataUri(q),
	};
}

function safeImage(get: () => string) {
	try {
		return get();
	} catch {
		return '';
	}
}

function uhtmlName(tag: string) {
	return `report-${tag.replace(/[^\w]/g, '')}`.slice(0, 60);
}

function button(cmd: string, label: string, small = true) {
	return `<button class="button" name="send" value="${Utils.escapeHTML(cmd)}"` +
		`${small ? ` style="font-size:9pt;padding:1px 6px;margin:1px"` : ``}>${label}</button>`;
}

function renderReportBox(q: FoundQuestion) {
	const reasons = Object.entries(QUESTION_REASONS).filter(([k]) => k !== 'other')
		.map(([k, label]) => button(`/reportquestion ${q.tag}, ${k}`, Utils.escapeHTML(label))).join(' ');
	return `<div class="infobox">&#128681; <b>Report a problem with ${Utils.escapeHTML(q.title)}</b>` +
		`<div style="margin:4px 0">${reasons}</div>` +
		`<form data-submitsend="/reportquestion ${Utils.escapeHTML(q.tag)}, other, {note}" style="margin:4px 0">` +
		`<input name="note" placeholder="Or tell us what's wrong" maxlength="${NOTE_MAX}" style="width:260px" autocomplete="off" /> ` +
		`<button class="button" type="submit">Send</button></form>` +
		`<small>Reports go to the server admins so the problem can be fixed or removed. Your battle carries on.</small></div>`;
}

function notifyAdmins(entry: FeedbackEntry) {
	const esc = Utils.escapeHTML;
	const head = entry.kind === 'question' ? `New problem report` : `New feedback`;
	const what = entry.kind === 'question' ?
		`<b>${esc(entry.user)}</b> reported <b>${esc(entry.title || entry.qid || '')}</b>: ` +
		`${esc(QUESTION_REASONS[entry.reason] || entry.reason)}` :
		`<b>${esc(entry.user)}</b> sent feedback (${esc(FEEDBACK_KINDS[entry.reason] || entry.reason)})`;
	const note = entry.note ? `<div>&ldquo;${esc(entry.note.slice(0, 200))}&rdquo;</div>` : ``;
	// a plain white box like the player's "Thanks!" box: the old blue one was hard to read in PM windows
	const html = `<div class="infobox">&#128681; <b>${head}</b><div>${what}</div>${note}` +
		`<div style="margin-top:4px">${QuizGate.roomLink('view-feedbacklist', 'Open the feedback list')}</div></div>`;
	Rooms.get('staff')?.add(`|html|${html}`).update();
	// also a private message from the server to each admin who's online, since the staff room is easy to miss
	for (const u of Users.users.values()) {
		if (u.connected && canManage(u)) u.send(`|pm|~|${u.getIdentity()}|/raw ${html}`);
	}
}

function addEntry(entry: Omit<FeedbackEntry, 'id' | 'time'>) {
	const full: FeedbackEntry = { id: nextId++, time: Date.now(), ...entry };
	entries.push(full);
	write(full);
	notifyAdmins(full);
	return full;
}

/** Save a player's report of a problem and tell the admins. Throws an error message for them if it can't be sent. */
export function reportQuestion(user: User, q: FoundQuestion, reason: string, text: string, roomid?: RoomID) {
	if (!QUESTION_REASONS[reason]) {
		throw new Chat.ErrorMessage(`Reasons: ${Object.keys(QUESTION_REASONS).join(', ')}.`);
	}
	const note = cleanText(text, NOTE_MAX);
	if (reason === 'other' && !note) throw new Chat.ErrorMessage(`Type a few words about what's wrong, then press Send.`);
	const dupe = entries.some(e => !e.done && e.userid === user.id && e.qid === q.tag && e.reason === reason && !note);
	if (!dupe) {
		checkSender(user);
		addEntry({
			user: user.name, userid: user.id, kind: 'question', qid: q.tag, title: q.title, answer: q.answer,
			reason, note, room: roomid,
		});
	}
}

function setDone(ids: number[], by: User, done: boolean) {
	let n = 0;
	for (const id of ids) {
		const e = entries.find(x => x.id === id);
		if (!e || !!e.done === done) continue;
		if (done) {
			e.done = { by: by.name, time: Date.now() };
			write({ done: id, by: by.name, time: e.done.time });
		} else {
			delete e.done;
			write({ undone: id, by: by.name, time: Date.now() });
		}
		n++;
	}
	return n;
}

// ---- pages ----------------------------------------------------------------------

function ago(time: number) {
	const min = Math.round((Date.now() - time) / 60000);
	if (min < 1) return 'just now';
	if (min < 60) return `${min}m ago`;
	if (min < 48 * 60) return `${Math.round(min / 60)}h ago`;
	return `${Math.round(min / 1440)}d ago`;
}

function renderFeedbackForm(sent: boolean) {
	const kinds = Object.entries(FEEDBACK_KINDS).map(([k, label]) => `<option value="${k}">${label}</option>`).join('');
	return `<div class="pad" style="max-width:700px"><h2>&#128172; Send feedback</h2>` +
		(sent ? `<div class="infobox">&#9989; <b>Thanks!</b> Your feedback was sent to the server admins.</div>` : ``) +
		`<p>Found a bug, have an idea, or something felt off? Tell us here. ` +
		`For a broken problem (missing answer choices, wrong answer key, cut off), the <b>&#128681; Report</b> button ` +
		`on the problem card is quicker: it tells us exactly which problem.</p>` +
		`<form data-submitsend="/feedback {kind}, {message}">` +
		`<p><label>Kind: <select name="kind">${kinds}</select></label></p>` +
		`<p><input name="message" class="textbox" maxlength="${MESSAGE_MAX}" style="width:100%" ` +
		`placeholder="What happened, or what would you like to see?" autocomplete="off" /></p>` +
		`<p><button class="button" type="submit"><b>Send</b></button></p></form></div>`;
}

type ListFilter = 'open' | 'done' | 'all';

function renderList(filter: ListFilter) {
	const shown = entries.filter(e => filter === 'all' || (filter === 'done' ? !!e.done : !e.done));
	const open = entries.filter(e => !e.done).length;
	const tabs = (['open', 'done', 'all'] as ListFilter[]).map(f => f === filter ?
		`<button class="button disabled" disabled><b>${f[0].toUpperCase() + f.slice(1)}</b></button>` :
		QuizGate.roomLink(`view-feedbacklist-${f}`, f[0].toUpperCase() + f.slice(1)))
		.join(' ');
	let buf = `<div class="pad"><h2>&#128681; Feedback (${open} open)</h2><p>${tabs} ` +
		`${QuizGate.roomLink(`view-feedbacklist-${filter}`, '<i class="fa fa-refresh"></i> Refresh')}</p>` +
		`<p><small>Also saved on the server in <code>${LOG_PATH}</code>.</small></p>`;

	// problem reports, grouped by problem, most-reported first
	const groups = new Map<string, FeedbackEntry[]>();
	for (const e of shown) {
		if (e.kind !== 'question' || !e.qid) continue;
		if (!groups.has(e.qid)) groups.set(e.qid, []);
		groups.get(e.qid)!.push(e);
	}
	const sorted = [...groups.entries()].sort((a, b) => b[1].length - a[1].length ||
		Math.max(...b[1].map(e => e.time)) - Math.max(...a[1].map(e => e.time)));
	buf += `<h3>Problem reports (${sorted.length} problem${sorted.length === 1 ? '' : 's'})</h3>`;
	if (!sorted.length) buf += `<p><small>None.</small></p>`;
	for (const [qid, list] of sorted) {
		const tally = new Map<string, number>();
		for (const e of list) tally.set(e.reason, (tally.get(e.reason) || 0) + 1);
		const reasons = [...tally].map(([r, n]) =>
			`${Utils.escapeHTML(QUESTION_REASONS[r] || r)}${n > 1 ? ` &times;${n}` : ''}`);
		const notes = list.filter(e => e.note).map(e =>
			`<div><small>&ldquo;${Utils.escapeHTML(e.note)}&rdquo; &mdash; ${Utils.escapeHTML(e.user)}, ${ago(e.time)}</small></div>`);
		const allDone = list.every(e => e.done);
		const ids = list.map(e => e.id).join(' ');
		buf += `<div class="infobox" style="margin:4px 0"><b>${Utils.escapeHTML(list[0].title || qid)}</b> ` +
			`<small>(${list.length} report${list.length === 1 ? '' : 's'}, latest ${ago(Math.max(...list.map(e => e.time)))}; ` +
			`answer key: ${Utils.escapeHTML(list[0].answer || '?')}; id <code>${Utils.escapeHTML(qid)}</code>)</small>` +
			`<div>${reasons.join(' &middot; ')}</div>${notes.join('')}` +
			`<div style="margin-top:3px">${QuizGate.roomLink(`view-feedbacklist-q-${list[0].id}`, 'Show problem')} ` +
			(allDone ? button(`/feedbackdone undo ${ids}`, 'Reopen') : button(`/feedbackdone ${ids}`, '&#10003; Mark done')) +
			`</div></div>`;
	}

	const general = shown.filter(e => e.kind === 'feedback').reverse();
	buf += `<h3>General feedback (${general.length})</h3>`;
	if (!general.length) buf += `<p><small>None.</small></p>`;
	for (const e of general) {
		buf += `<div class="infobox" style="margin:4px 0"><b>${Utils.escapeHTML(FEEDBACK_KINDS[e.reason] || e.reason)}</b> ` +
			`<small>from <b>${Utils.escapeHTML(e.user)}</b>, ${ago(e.time)}${e.room ? ` in ${Utils.escapeHTML(e.room)}` : ''}` +
			`${e.done ? `, done by ${Utils.escapeHTML(e.done.by)}` : ''}</small>` +
			`<div>${Utils.escapeHTML(e.note)}</div>` +
			`<div style="margin-top:3px">` +
			(e.done ? button(`/feedbackdone undo ${e.id}`, 'Reopen') : button(`/feedbackdone ${e.id}`, '&#10003; Mark done')) +
			`</div></div>`;
	}
	return buf + `</div>`;
}

const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';
function renderProblemPage(qid: string) {
	const list = entries.filter(e => e.qid === qid);
	const q = findQuestion(qid);
	let buf = `<div class="pad" style="max-width:1000px"><p>${QuizGate.roomLink('view-feedbacklist', '&#8617; Back to the list')}</p>`;
	if (!q) {
		buf += `<h2>${Utils.escapeHTML(list[0]?.title || qid)}</h2><p>This problem isn't in the question data any more.</p>`;
	} else {
		const img = safeImage(q.image), sol = safeImage(q.solution);
		buf += `<h2>${Utils.escapeHTML(q.title)}</h2><p>Answer key: <b>${Utils.escapeHTML(q.answer)}</b> &middot; ` +
			`id <code>${Utils.escapeHTML(qid)}</code></p>` +
			(img ? `<div><img src="${img}" style="${IMG_STYLE}"></div>` : `<p>(no picture)</p>`) +
			(sol ? `<p><b>Solution</b></p><div><img src="${sol}" style="${IMG_STYLE}"></div>` : ``);
	}
	buf += `<h3>Reports</h3>`;
	for (const e of list) {
		buf += `<div><small>${Utils.escapeHTML(QUESTION_REASONS[e.reason] || e.reason)} &mdash; ${Utils.escapeHTML(e.user)}, ` +
			`${ago(e.time)}${e.done ? ` (done)` : ''}${e.note ? `: &ldquo;${Utils.escapeHTML(e.note)}&rdquo;` : ''}</small></div>`;
	}
	return buf + `</div>`;
}

export const pages: Chat.PageTable = {
	feedback(args, user) {
		this.title = 'Feedback';
		return renderFeedbackForm(args[0] === 'sent');
	},
	feedbacklist(args, user) {
		this.title = 'Feedback list';
		if (!canManage(user)) return `<div class="pad"><p>Only server admins can see the feedback list.</p></div>`;
		if (args[0] === 'q') {
			// by the number of one of its reports: problem ids have characters a page name can't hold (team:...)
			const qid = entries.find(e => e.id === Number(args[1]))?.qid;
			this.title = 'Reported problem';
			if (!qid) return `<div class="pad"><p>No such report.</p></div>`;
			return renderProblemPage(qid);
		}
		const filter: ListFilter = args[0] === 'done' || args[0] === 'all' ? args[0] : 'open';
		return renderList(filter);
	},
};

export const commands: Chat.ChatCommands = {
	reportproblem: 'reportquestion',
	reportquestion(target, room, user) {
		const [tagText, reasonText, ...noteParts] = target.split(',');
		const q = findQuestion(tagText || '');
		if (!q) {
			throw new Chat.ErrorMessage(`Usage: /reportquestion [problem id], [reason], [note]. ` +
				`Use the Report button on a problem card.`);
		}
		const name = uhtmlName(q.tag);
		const reason = toID(reasonText || '');
		if (!reason) {
			// first click: show the reasons
			if (room) return this.sendReply(`|uhtml|${name}|${renderReportBox(q)}`);
			return this.sendReply(`|html|${renderReportBox(q)}`);
		}
		reportQuestion(user, q, reason, noteParts.join(','), room?.roomid);
		const thanks = `<div class="infobox">&#128681; <small>Thanks! You reported <b>${Utils.escapeHTML(q.title)}</b> ` +
			`(${Utils.escapeHTML(QUESTION_REASONS[reason])}). The admins will take a look.</small></div>`;
		if (room) return this.sendReply(`|uhtmlchange|${name}|${thanks}`);
		this.sendReply(`|html|${thanks}`);
	},
	reportquestionhelp: [
		`/reportquestion [problem id] - Report a broken problem (answer choices missing, wrong answer key, cut off...). ` +
		`The Report button on each problem card and review row does this for you.`,
	],

	feedback(target, room, user) {
		if (!target.trim()) return this.parse('/join view-feedback');
		let [kind, message] = Utils.splitFirst(target, ',').map(s => s.trim());
		if (!FEEDBACK_KINDS[toID(kind)]) {
			message = target.trim();
			kind = 'other';
		}
		message = cleanText(message, MESSAGE_MAX);
		if (!message) throw new Chat.ErrorMessage(`Type your feedback in the box, then press Send.`);
		checkSender(user);
		addEntry({
			user: user.name, userid: user.id, kind: 'feedback', reason: toID(kind), note: message, room: room?.roomid,
		});
		// sent from the form: show it again with a thank-you line (and an empty box)
		const formOpen = ['feedback', 'feedback-sent'].filter(p => this.connection.openPages?.has(p));
		if (formOpen.length) {
			for (const p of formOpen) this.closePage(p);
			return this.parse('/join view-feedback-sent');
		}
		this.sendReply(`Thanks! Your feedback was sent to the server admins.`);
	},
	feedbackhelp: [
		`/feedback - Opens a form to send a bug report, an idea, or other feedback to the server admins.`,
		`/feedback [bug|idea|other], [message] - Sends it straight away.`,
	],

	feedbacklist(target, room, user) {
		this.checkCan('lockdown');
		const f = toID(target);
		return this.parse(`/join view-feedbacklist${f === 'done' || f === 'all' ? `-${f}` : ''}`);
	},
	feedbacklisthelp: [`/feedbacklist [open|done|all] - Shows reported problems and feedback. Requires: ~`],

	feedbackdone(target, room, user) {
		this.checkCan('lockdown');
		const undo = /^\s*undo\b/i.test(target);
		const ids = target.replace(/^\s*undo\b/i, '').split(/[\s,]+/).map(Number).filter(n => Number.isInteger(n) && n > 0);
		if (!ids.length) throw new Chat.ErrorMessage(`Usage: /feedbackdone [ids], or /feedbackdone undo [ids]`);
		const n = setDone(ids, user, !undo);
		const listPages = [...this.connection.openPages || []].filter(p => p.startsWith('feedbacklist'));
		for (const pageid of listPages) this.refreshPage(pageid);
		if (!listPages.length) this.sendReply(`${n} item${n === 1 ? '' : 's'} ${undo ? 'reopened' : 'marked done'}.`);
	},
	feedbackdonehelp: [`/feedbackdone [ids] - Marks feedback items done (/feedbackdone undo [ids] reopens them). Requires: ~`],
};
