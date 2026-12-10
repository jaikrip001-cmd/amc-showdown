import * as fs from 'fs';
import * as path from 'path';

/**
 * Quiz Gate (AMC edition)
 *
 * Every time a player picks a move, they must answer a real AMC 8/10/12 problem first.
 *  - Correct: the move they picked goes through.
 *  - Wrong:   the move is replaced with a random legal one, and the OPPONENT
 *             gets a random +1 to Atk/Def/SpA/SpD.
 *  - Blank (/skip, empty /answer) or timeout: random legal move, no boost.
 *
 * Problems are images (so math/diagrams are exactly as published) in data/amc/:
 *   problems.idx  (JSON) {problems: [{ id, level, exam, year, num, ans, sol }]   ans = accepted letter(s), sol = AoPS solution link }]}
 *   images/<id>.png
 * Each player picks a difficulty with /quizlevel 8|10|12|mix, and gets a review (with solution links) after the battle.
 */

export const QUIZ_SECONDS = 45;
/**
 * Auto timer: seconds allowed for problem #1 and problem #25 of each exam, interpolated in between.
 * Later problems are harder, so they get more time. AMC 12's top end matches Showdown's 150s ladder turn cap.
 */
export const TIME_RANGES: Record<number, [number, number]> = {
	8: [30, 75],
	10: [45, 120],
	12: [60, 150],
};
/** Seconds for this problem: scales with exam level and problem number, rounded to 5s. `scale` is a host multiplier. */
export function secondsFor(q: QuizQuestion, scale = 1): number {
	const [lo, hi] = TIME_RANGES[q.level] || [QUIZ_SECONDS, QUIZ_SECONDS];
	const t = Math.min(Math.max((q.num - 1) / 24, 0), 1);
	const secs = (lo + (hi - lo) * t) * (scale > 0 ? scale : 1);
	return Math.max(10, Math.round(secs / 5) * 5);
}
export const BOOST_STATS = ['atk', 'def', 'spa', 'spd'] as const;
export type BoostStat = typeof BOOST_STATS[number];
export const STAT_NAMES: Record<BoostStat, string> = {
	atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def',
};
export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export type Level = '8' | '10' | '12' | 'mix';
export const LEVELS: Level[] = ['8', '10', '12', 'mix'];

export interface QuizQuestion {
	id: string;
	level: number;
	exam: string;
	year: number;
	num: number;
	/** accepted answer letter(s); almost always one, e.g. "C" (or "DE" when two were accepted) */
	ans: string;
	/** link to the worked solutions on the AoPS Wiki */
	sol: string;
}

export interface PendingQuiz {
	/** the move choice the player originally wanted, e.g. "move 2" */
	choice: string;
	rqid: number;
	question: QuizQuestion;
	timeout: NodeJS.Timeout | null;
	/** once-a-second countdown updater */
	ticker?: NodeJS.Timeout | null;
	/** when the question expires (ms since epoch) and its total allowed seconds, for the fullscreen page */
	endAt?: number;
	total?: number;
}

export interface QuizLogEntry {
	q: QuizQuestion;
	picked: string;
	outcome: 'correct' | 'wrong' | 'blank';
}

// ---- difficulty preference (per user, in memory) --------------------------

const prefs = new Map<string, Level>();

export function parseLevel(text: string): Level | null {
	const t = text.trim().toLowerCase().replace(/^amc\s*/, '');
	if (t === 'mix' || t === 'mixed' || t === 'all' || t === 'random') return 'mix';
	return (t === '8' || t === '10' || t === '12') ? t : null;
}
export function getLevel(userid: string): Level {
	const def = parseLevel(String((globalThis as any).Config?.quizlevel ?? '10')) || '10';
	return prefs.get(userid) || def;
}
export function setLevel(userid: string, level: Level) {
	prefs.set(userid, level);
}
export function levelName(level: Level): string {
	return level === 'mix' ? 'a mix of AMC 8, 10 and 12' : `AMC ${level}`;
}

// ---- question bank ----------------------------------------------------------

let bank: QuizQuestion[] | null = null;

export function dataDir(): string {
	const configured = (globalThis as any).Config?.quizdata;
	if (configured) return configured;
	// the server may run from dist/server or straight from source; find data/amc relative to either
	for (const rel of ['../../data/amc', '../data/amc']) {
		const dir = path.resolve(__dirname, rel);
		if (fs.existsSync(path.join(dir, 'problems.idx'))) return dir;
	}
	return path.resolve(__dirname, '../../data/amc');
}

export function loadQuestions(dir = dataDir()): QuizQuestion[] {
	const raw = JSON.parse(fs.readFileSync(path.join(dir, 'problems.idx'), 'utf8')).problems as QuizQuestion[];
	return raw.filter(q => typeof q.id === 'string' && /^[A-E]{1,2}$/.test(q.ans) &&
		fs.existsSync(path.join(dir, 'images', `${q.id}.png`)));
}

export function questionCount(level: Level): number {
	if (!bank) bank = loadQuestions();
	return bank.filter(q => level === 'mix' || String(q.level) === level).length;
}

/** Random question at the player's level that they haven't seen this battle (resets once they've seen them all). */
export function pickQuestion(userid: string, asked: Set<string>, rng: () => number = Math.random): QuizQuestion {
	if (!bank) bank = loadQuestions();
	const level = getLevel(userid);
	const pool = bank.filter(q => level === 'mix' || String(q.level) === level);
	if (!pool.length) throw new Error(`No questions for level ${level} in ${dataDir()}`);
	let fresh = pool.filter(q => !asked.has(q.id));
	if (!fresh.length) {
		asked.clear();
		fresh = pool;
	}
	const q = fresh[Math.floor(rng() * fresh.length)];
	asked.add(q.id);
	return q;
}

export function pickBoostStat(rng: () => number = Math.random): BoostStat {
	return BOOST_STATS[Math.floor(rng() * BOOST_STATS.length)];
}

export function isCorrect(question: QuizQuestion, letter: string): boolean {
	return !!letter && question.ans.includes(letter.toUpperCase());
}

/**
 * Parse a user's answer. Returns the letter A-E, '' for blank, or null if invalid.
 * Accepts "C", "c", "(C)", "C)".
 */
export function parseAnswer(text: string): string | null {
	const t = text.trim().replace(/[()\s.]/g, '').toUpperCase();
	if (!t) return '';
	return LETTERS.includes(t) && t.length === 1 ? t : null;
}

/** Is this request JSON a "pick your moves" request (as opposed to forced switch / team preview / wait)? */
export function isMoveRequest(requestJSON: string): boolean {
	if (!requestJSON) return false;
	try {
		const r = JSON.parse(requestJSON);
		return !!r.active && !r.forceSwitch && !r.teamPreview && !r.wait;
	} catch {
		return false;
	}
}

/** Does this choice string contain at least one actual move (as opposed to only switches/passes)? */
export function choiceHasMove(choice: string): boolean {
	return choice.split(',').some(part => /^\s*move\b/i.test(part));
}

/**
 * Build a random legal choice from a request. Handles singles and doubles.
 * Returns null if the request can't be parsed.
 */
export function randomMoveChoice(requestJSON: string, rng: () => number = Math.random): string | null {
	let r;
	try {
		r = JSON.parse(requestJSON);
	} catch {
		return null;
	}
	if (!r?.active || !r.side?.pokemon) return null;
	const doubles = r.active.length > 1;
	const parts: string[] = [];
	for (let i = 0; i < r.active.length; i++) {
		const mon = r.side.pokemon[i];
		if (!mon || /\bfnt\b/.test(mon.condition || '')) {
			parts.push('pass');
			continue;
		}
		const moves: any[] = r.active[i].moves || [];
		const legal: number[] = [];
		moves.forEach((m, idx) => {
			if (!m.disabled) legal.push(idx);
		});
		if (!legal.length) {
			// Struggle / locked into something; "move 1" is always accepted in these cases
			parts.push('move 1');
			continue;
		}
		const idx = legal[Math.floor(rng() * legal.length)];
		let part = `move ${idx + 1}`;
		if (doubles) {
			const target = moves[idx].target;
			if (target === 'normal' || target === 'any' || target === 'adjacentFoe') {
				part += ' 1';
			} else if (target === 'adjacentAlly') {
				part += ` -${i === 0 ? 2 : 1}`;
			} else if (target === 'adjacentAllyOrSelf') {
				part += ` -${i + 1}`;
			}
		}
		parts.push(part);
	}
	return parts.join(', ');
}

function esc(str: string) {
	return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function imageDataUri(q: QuizQuestion): string {
	const buf = fs.readFileSync(path.join(dataDir(), 'images', `${q.id}.png`));
	return `data:image/png;base64,${buf.toString('base64')}`;
}

const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';

export function renderQuestion(q: QuizQuestion, seconds = QUIZ_SECONDS, level: Level = '10'): string {
	const answerButtons = LETTERS.map(l =>
		`<button class="button" name="send" value="/answer ${l} ${q.id}" style="min-width:36px"><b>${l}</b></button>`).join(' ');
	const skip = `<button class="button" name="send" value="/answer skip ${q.id}">Skip</button>`;
	const full = `<button class="button" name="joinRoom" value="view-amcquiz">&#128421; Fullscreen</button>`;
	const levelButtons = LEVELS.map(l => l === level ?
		`<b>[${l === 'mix' ? 'Mix' : 'AMC ' + l}]</b>` :
		`<button class="button" name="send" value="/quizlevel ${l}">${l === 'mix' ? 'Mix' : 'AMC ' + l}</button>`).join(' ');
	return `<div class="infobox"><b>📐 Answer to move!</b> <small>${esc(q.exam)} #${q.num} &middot; ` +
		`${level === 'mix' ? 'mixed levels' : 'AMC ' + level} &middot; ${seconds}s</small>` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>` +
		`<div style="margin:4px 0">${answerButtons} &nbsp; ${skip} &nbsp; ${full}</div>` +
		`<div style="margin:4px 0"><small>Next problems from: ${levelButtons}</small></div>` +
		`<small>Right: your move goes through. Wrong: random move + the opponent gets a boost. Skip or timeout: random move, no boost. ` +
		`You can also type <code>/answer C</code>.</small></div>`;
}

export type Outcome = 'correct' | 'wrong' | 'blank' | 'expired';

/** The compact line a problem card collapses into once it's resolved (no buttons, so stale clicks can't happen). */
/** Countdown bar shown under the problem card; updated once a second while the question is open. */
export function renderTimer(left: number, total: number, maxWidth = 420): string {
	const pct = Math.max(0, Math.min(100, Math.round(100 * left / total)));
	const color = pct > 50 ? '#3a9a5b' : pct > 20 ? '#d9a21b' : '#d34a3a';
	return `<div style="margin:2px 0"><b style="color:${color}">&#9201; ${left}s</b>` +
		`<div style="background:#888;height:6px;width:100%;max-width:${maxWidth}px;border-radius:3px;margin-top:2px">` +
		`<div style="background:${color};height:6px;width:${pct}%;border-radius:3px"></div></div></div>`;
}

/** The wide "fullscreen" tab: big problem image, big answer buttons, and the time left as of this refresh. */
export function renderFullPage(q: QuizQuestion, left: number, total: number, roomid: string): string {
	const send = (a: string) => `/msgroom ${roomid},/answer ${a} ${q.id}`;
	const answerButtons = LETTERS.map(l =>
		`<button class="button" name="send" value="${send(l)}" style="font-size:22px;padding:10px 26px;margin:4px"><b>${l}</b></button>`).join(' ');
	return `<div class="pad" style="max-width:1100px;margin:0 auto">` +
		`<h2 style="margin:0 0 6px">&#128208; ${esc(q.exam)} #${q.num}</h2>` +
		`${renderTimer(left, total, 1000)}` +
		`<div style="margin:10px 0"><img src="${imageDataUri(q)}" style="width:100%;background:#fff;border-radius:4px"></div>` +
		`<div style="margin:8px 0">${answerButtons} &nbsp; ` +
		`<button class="button" name="send" value="${send('skip')}" style="font-size:16px;padding:10px 18px;margin:4px">Skip</button></div>` +
		`<div style="margin:12px 0"><button class="button" name="joinRoom" value="${roomid}">&#8617; Back to battle</button> ` +
		`<small>The time shown here refreshes every few seconds; the exact live bar is in the battle chat.</small></div></div>`;
}

export function renderFullPageEmpty(roomid: string | null): string {
	return `<div class="pad" style="max-width:700px;margin:0 auto"><h2>&#128208; No question right now</h2>` +
		`<p>Your next problem appears here when you pick a move in a battle.</p>` +
		(roomid ? `<button class="button" name="joinRoom" value="${roomid}">&#8617; Back to battle</button>` : ``) + `</div>`;
}

export function renderResolved(q: QuizQuestion, letter: string, outcome: Outcome): string {
	const ans = esc(q.ans.split('').join(' or '));
	const head = `📐 <small>${esc(q.exam)} #${q.num}</small> &mdash; `;
	if (outcome === 'correct') return `<div class="infobox">${head}✅ <b>Correct!</b> (${letter}) Your move goes through.</div>`;
	if (outcome === 'wrong') return `<div class="infobox">${head}❌ <b>Not quite.</b> You said ${letter}; the answer was <b>${ans}</b>. A random move was used.</div>`;
	if (outcome === 'blank') return `<div class="infobox">${head}⏭️ <b>No answer.</b> It was <b>${ans}</b>. A random move was used.</div>`;
	return `<div class="infobox">${head}⌛ <b>Expired.</b> The answer was <b>${ans}</b>.</div>`;
}

/** End-of-battle (or /quizreview) summary: every problem asked, what you answered, and a worked-solution link. */
export function renderReview(log: QuizLogEntry[], maxImages = 6): string {
	if (!log.length) return `<div class="infobox">No quiz questions yet.</div>`;
	const right = log.filter(e => e.outcome === 'correct').length;
	let images = 0;
	const rows = log.map((e, i) => {
		const icon = e.outcome === 'correct' ? '✅' : e.outcome === 'wrong' ? '❌' : '⏭️';
		const you = e.picked || 'no answer';
		let row = `<div style="margin-top:6px">${icon} <b>${i + 1}.</b> ${esc(e.q.exam)} #${e.q.num} &mdash; you: <b>${you}</b>, answer: <b>${esc(e.q.ans.split('').join(' or '))}</b> ` +
			`&mdash; <a href="${esc(e.q.sol)}" target="_blank" rel="noopener">worked solutions</a>`;
		if (e.outcome !== 'correct' && images < maxImages) {
			images++;
			row += `<div><img src="${imageDataUri(e.q)}" style="${IMG_STYLE};max-width:90%"></div>`;
		}
		return row + `</div>`;
	});
	return `<div class="infobox"><b>📚 Quiz review: ${right}/${log.length} correct</b>` +
		`<div><small>Problems you missed are shown below; every entry links to the AoPS solutions.</small></div>${rows.join('')}</div>`;
}
