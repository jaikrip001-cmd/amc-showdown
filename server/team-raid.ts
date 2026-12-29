import * as fs from 'fs';
import * as path from 'path';
import { BOSS_NICKNAME } from '../sim/raid-boss-ai';
import * as BattleSaves from './battle-saves';
import * as HitBadge from './hit-badge';
import * as Onboarding from './onboarding';
import * as QuizAnswers from './quiz-answers';
import * as QuizGate from './quiz-gate';
import * as QuizTime from './quiz-time';
import { BotChat } from './raid-bot-chat';
import * as RaidBots from './raid-bots';
import { BossChat } from './raid-boss-chat';
import * as TeamPicker from './team-picker';
import { dropAnyUnit, showAnswer } from './typed-answers';
import type { RoomBattle, RoomBattlePlayer } from './room-battle';

/**
 * Team Raid (FAMAT Team edition)
 *
 * Three players (p1-p3) fight one raid boss bot (p4) that attacks back. Every turn is a round:
 *  - Each player who picks a move first answers their own part of a FAMAT Team question (A, B or C,
 *    rotating each round). Every part gets a 75-second countdown, and how fast a right answer comes in
 *    sets that player's damage against the boss for the turn: within 25s 2x, within 50s 1x, within 75s 0.5x.
 *    Wrong: random legal move that deals no damage to the boss (0x). Skip or timeout: random move at 0.5x.
 *  - Then all three get 30 seconds for "Team Meteor": the question's final answer (what it combines the parts into)
 *    when the key has it, else part D.
 *    How many got it right sets the party's damage against the boss for that turn:
 *    0: 1x, 1: 1.25x, 2: 1.5x, 3: 3x, on top of each player's speed multiplier.
 *    Questions without a D skip Team Meteor.
 *  - Questions without answers for parts A-C are used whole: like the base format, each player gets
 *    their own Team question (graded on its final answer), and there is no Team Meteor that round.
 *  - MATHCOUNTS Team questions (the "MATHCOUNTS" division) have no parts, so they are always used whole. Their answers are
 *    typed as in Blitz (see typed-answers), and they get 120 seconds, with the speed limits stretched to match.
 * Teammate bots (Jim Bot and Crackers, see raid-bots) can take p2 and p3. They answer their part by chance.
 * The moves are held by the server until the round ends, then sent to the simulator together.
 *
 * Problem data (built by tools/famat-importer, see AMC-QUIZ.md), in data/famat/:
 *   team.idx  JSON {problems: [{ id, division, exam, year, num, of, ans, parts: {A, B, C, D?}, sol }]}
 *             ans and each part are free-response answers; "|" separates accepted alternatives
 *   images/<id>.png  the whole question, as published
 * MATHCOUNTS Team questions come from data/mathcounts/ (see QuizGate.mathcountsTeamBank).
 */

export const PART_LABELS = ['A', 'B', 'C'] as const;
export type PartLabel = 'A' | 'B' | 'C' | 'D';
/** '' = the whole question (graded on its final answer) */
export type Label = PartLabel | '';
export const METEOR_SECONDS = 30;
/** how long the party has to pick moves before anyone still picking gets a random one (an away player can't stall the raid) */
export const PICK_SECONDS = 120;
/** the countdown for each part (or whole question) */
export const PART_SECONDS = 75;
/** the countdown for a MATHCOUNTS Team question, which is a whole problem: the real round's pace, 20 minutes for 10 */
export const MATHCOUNTS_SECONDS = 120;
/** damage multiplier by answer speed: [answered within this many of PART_SECONDS, multiplier]; slower: 0.5x */
export const SPEED_TIERS: [number, number][] = [[25, 2], [50, 1], [75, 0.5]];
/** damage multiplier when the clock runs out (or you skip): your random move still hits, at half damage */
export const TIMEOUT_MULT = 0.5;
/** the speed limits for a question with this many seconds: the same shares of its time as SPEED_TIERS */
export function speedTiers(total = PART_SECONDS): [number, number][] {
	return SPEED_TIERS.map(([secs, mult]) => [secs * total / PART_SECONDS, mult]);
}
export function speedMult(elapsedSeconds: number, total = PART_SECONDS) {
	return speedTiers(total).find(([secs]) => elapsedSeconds <= secs)?.[1] ?? TIMEOUT_MULT;
}
/** damage multiplier by how many players got Team Meteor right */
export const METEOR_MULT = [1, 1.25, 1.5, 3];
/** the boss's trainer. Its Pokemon is called Raid Boss (BOSS_NICKNAME in sim/raid-boss-ai). */
export const BOSS_NAME = 'Mewtwo';
/** the boss's trainer picture, a Mewtwo: a file in config/avatars, which the client loads from this server */
export const BOSS_AVATAR = 'raidboss.png';
/** the base format (players bring their own teams) and the random-teams format */
export const FORMAT_ID = 'gen9amcteamraid';
export const RANDOM_FORMAT_ID = 'gen9amcrandomteamraid';
export function isRaidFormat(formatid: string) {
	const id = toID(formatid);
	return id === FORMAT_ID || id === RANDOM_FORMAT_ID;
}
export const PARTY_TEAM_SIZE = 3;
/** What a chosen team can be: the rules of FORMAT_ID, in short. */
export const OWN_TEAM_RULES = `up to 6 Pokémon, at most 2 restricted legendaries; you pick ${PARTY_TEAM_SIZE} when the raid starts`;

export interface TeamQuestion {
	id: string;
	division: string;
	exam: string;
	/** the competition, e.g. "February Regional", "State" */
	round?: string;
	year?: number;
	num: number;
	/** questions in that test (for scaling time by question number) */
	of?: number;
	/** final answer of the whole question */
	ans?: string;
	/** answers to the lettered parts */
	parts?: Partial<Record<PartLabel, string>>;
	sol?: string;
	/** current difficulty from difficulty.json (see quiz-gate); missing = not rated yet */
	difficulty?: number;
	/** MATHCOUNTS Team questions: the question as quiz-gate has it, with its unit, accepted answers and pictures */
	mathcounts?: QuizGate.QuizQuestion;
}

/** The "division" of MATHCOUNTS Team questions; its competitions are the levels. */
export const MATHCOUNTS = 'MATHCOUNTS';
export const MATHCOUNTS_LEVELS = ['School', 'Chapter', 'State', 'National', 'Practice'];
/** How long a player gets for their part, or the whole question. */
export function secondsFor(q: TeamQuestion) {
	return q.mathcounts ? MATHCOUNTS_SECONDS : PART_SECONDS;
}

export interface RaidLogEntry {
	q: TeamQuestion;
	label: Label;
	picked: string;
	outcome: 'correct' | 'wrong' | 'blank';
}

// ---- question bank ----------------------------------------------------------

let bank: TeamQuestion[] | null = null;

export function dataDir(): string {
	const configured = (globalThis as any).Config?.famatdata;
	if (configured) return configured;
	for (const rel of ['../../data/famat', '../data/famat']) {
		const dir = path.resolve(__dirname, rel);
		if (fs.existsSync(path.join(dir, 'team.idx'))) return dir;
	}
	return path.resolve(__dirname, '../../data/famat');
}

/** Has answers for parts A, B and C (so it can be split between the three players). */
export function hasParts(q: TeamQuestion) {
	return !!q.parts && PART_LABELS.every(l => typeof q.parts![l] === 'string' && !!q.parts![l]!.trim());
}
function hasAnswer(q: TeamQuestion) {
	return typeof q.ans === 'string' && !!q.ans.trim();
}
/** A question is usable when it has an image and either part answers (A-C) or a final answer. */
export function loadTeamQuestions(dir = dataDir()): TeamQuestion[] {
	const raw = JSON.parse(fs.readFileSync(path.join(dir, 'team.idx'), 'utf8')).problems as TeamQuestion[];
	const saved = QuizGate.savedDifficulties(dir);
	return raw.filter(q => typeof q.id === 'string' && (hasParts(q) || hasAnswer(q)) &&
		fs.existsSync(path.join(dir, 'images', `${q.id}.png`))).map(q => ({ ...q, difficulty: saved.get(q.id) }));
}
/** The MATHCOUNTS Team questions as raid questions (none if data/mathcounts is missing). */
export function loadMathcountsTeam(): TeamQuestion[] {
	return QuizGate.mathcountsTeamBank().map(q => ({
		id: q.id, division: MATHCOUNTS, exam: q.exam, round: q.stage, year: q.year, num: q.num, of: q.of, ans: q.ans,
		difficulty: q.difficulty, mathcounts: q,
	}));
}
/** The accepted answer(s) for a part, or for the whole question when label is ''. */
export function answerKey(q: TeamQuestion, label: Label) {
	return (label ? q.parts?.[label] : q.ans) || '';
}
/** The answer to a part or the whole question, for people to read. */
export function answerText(q: TeamQuestion, label: Label) {
	if (q.mathcounts) return showAnswer(q.mathcounts.ans, q.mathcounts.unit);
	return (answerKey(q, label) || '?').split('|')[0];
}
/** Is a typed answer to this part (or the whole question) right? */
export function isRight(q: TeamQuestion, label: Label, typed: string) {
	if (q.mathcounts) return QuizGate.gradeTyped(q.mathcounts, typed).result === 'right';
	return isCorrectAnswer(answerKey(q, label), typed);
}
/** A Team question by its id (for /reportquestion team:<id>), or null. */
export function findTeamQuestion(id: string): TeamQuestion | null {
	try {
		return getBank().find(q => q.id === id) || null;
	} catch {
		return null;
	}
}
export function reloadBank() {
	bank = null;
}
function getBank() {
	if (!bank) {
		const mathcounts = loadMathcountsTeam();
		try {
			bank = [...loadTeamQuestions(), ...mathcounts];
		} catch (err) {
			// no FAMAT Team data: MATHCOUNTS still works on its own
			if (!mathcounts.length) throw err;
			bank = mathcounts;
		}
	}
	return bank;
}
/** Is this question in the division? '' is every FAMAT division: MATHCOUNTS is its own contest, so it has to be picked. */
function inDivision(q: TeamQuestion, division: string) {
	return division ? q.division === division : !q.mathcounts;
}

export function divisionId(division: string) {
	return division.toLowerCase().replace(/[^a-z]/g, '');
}
export function divisions(): string[] {
	const all = [...new Set(getBank().map(q => q.division))].sort();
	return all.includes(MATHCOUNTS) ? [...all.filter(d => d !== MATHCOUNTS), MATHCOUNTS] : all;
}
/** parseDivision, or null when the data is missing too. */
export function parseDivisionSafe(text: string): string | null {
	try {
		return parseDivision(text);
	} catch {
		return null;
	}
}
/** Match a typed division ("alg 2", "Algebra II", "calc", "mathcounts") to one in the bank; '' means any FAMAT one. */
export function parseDivision(text: string): string | null {
	const t = divisionId(text.replace(/\b2\b/, 'ii').replace(/\b1\b/, 'i'));
	if (!t || t === 'any' || t === 'all' || t === 'mix' || t === 'mixed') return '';
	const all = divisions();
	return all.find(d => divisionId(d) === t) ||
		all.find(d => divisionId(d).startsWith(t)) ||
		all.find(d => divisionId(d).replace('algebra', 'alg').startsWith(t)) || null;
}
/** Division each user wants for raids they start ('' = any). */
const divisionPrefs = new Map<string, string>();
export function getDivision(userid: string) {
	return divisionPrefs.get(userid) || '';
}
export function setDivision(userid: string, division: string) {
	divisionPrefs.set(userid, division);
}
/** Competition each user wants for raids they start ('' = any), e.g. "February Regional", or "Regional" for all. */
const testPrefs = new Map<string, string>();
export function getTest(userid: string) {
	return testPrefs.get(userid) || '';
}
export function setTest(userid: string, test: string) {
	testPrefs.set(userid, test);
}
/** "feb reg", "state", "invitational", "any" -> a competition ('' = any), like /famattest; also MATHCOUNTS levels. */
export function parseTest(text: string): string | null {
	const level = MATHCOUNTS_LEVELS.find(l => toID(l) === toID(text));
	if (level) return level;
	return QuizGate.parseTest(text);
}
function matchesTest(q: TeamQuestion, test: string) {
	return !test || q.round === test || (q.round || '').endsWith(' ' + test);
}
/** Year each user wants for raids they start (0 = any). With a division and competition it picks one exact test. */
const yearPrefs = new Map<string, number>();
export function getYear(userid: string) {
	return yearPrefs.get(userid) || 0;
}
export function setYear(userid: string, year: number) {
	yearPrefs.set(userid, year);
}
/**
 * How the party gets its Pokemon in lobbies this user opens: 'random' (the server makes everyone a team) or
 * 'chosen' (each player picks one of their own).
 */
export type TeamMode = 'random' | 'chosen';
const teamModePrefs = new Map<string, TeamMode>();
export function getTeamMode(userid: string): TeamMode {
	return teamModePrefs.get(userid) || 'random';
}
export function setTeamMode(userid: string, mode: TeamMode) {
	teamModePrefs.set(userid, mode);
}
export function parseTeamMode(text: string): TeamMode | null {
	const t = toID(text);
	if (['random', 'randoms', 'randomteams', 'rand'].includes(t)) return 'random';
	if (['chosen', 'choose', 'chosenteams', 'own', 'ownteams', 'custom', 'pick', 'my', 'myteam'].includes(t)) return 'chosen';
	return null;
}
/**
 * How a raid uses the answers. 'standard': a faster right answer only means more damage. 'speed' (Speed Priority): one in
 * time for the top damage also gives the player's moves +1 priority that turn (see raceRaid in sim/quiz-results).
 */
export type GameMode = 'standard' | 'speed';
export const GAME_MODES: Record<GameMode, string> = { standard: 'Standard', speed: 'Speed Priority' };
const gameModePrefs = new Map<string, GameMode>();
export function getGameMode(userid: string): GameMode {
	return gameModePrefs.get(userid) || 'standard';
}
export function setGameMode(userid: string, mode: GameMode) {
	gameModePrefs.set(userid, mode);
}
export function parseGameMode(text: string): GameMode | null {
	const t = toID(text);
	if (['standard', 'normal', 'default', 'off'].includes(t)) return 'standard';
	if (['speed', 'speedpriority', 'priority', 'fast', 'on'].includes(t)) return 'speed';
	return null;
}
/** "2015", "'15", "15" -> 2015; "any" -> 0; anything else -> null */
export function parseYear(text: string): number | null {
	const t = text.trim().toLowerCase().replace(/^'/, '');
	if (!t || t === 'any' || t === 'all') return 0;
	if (!/^\d{2}(\d{2})?$/.test(t)) return null;
	const n = Number(t);
	return t.length === 2 ? 2000 + n : n;
}
function matchesYear(q: TeamQuestion, year: number) {
	return !year || q.year === year;
}
/** Years that have Team questions in this division and competition, newest first. */
export function years(division = '', test = ''): number[] {
	const have = new Set(getBank()
		.filter(q => inDivision(q, division) && matchesTest(q, test) && q.year)
		.map(q => q.year!));
	return [...have].sort((a, b) => b - a);
}
/** Competitions that have Team questions (in this division), in FAMAT's order; for MATHCOUNTS, its levels. */
export function tests(division = ''): string[] {
	const have = new Set(getBank().filter(q => inDivision(q, division)).map(q => q.round || ''));
	return (division === MATHCOUNTS ? MATHCOUNTS_LEVELS : QuizGate.FAMAT_TESTS).filter(t => have.has(t));
}
export function questionCount(division: string, test = '', year = 0) {
	return getBank().filter(q => inDivision(q, division) && matchesTest(q, test) &&
		matchesYear(q, year)).length;
}
/** "Algebra I, February Regional" / "Algebra I, 2015 January Regional" / "all divisions, any competition" */
export function filterName(division: string, test: string, year = 0) {
	const umbrella = /^(Regional|Invitational)$/.test(test);
	let comp = test ? (umbrella ? `all ${test}s` : test) : 'any competition';
	if (year) comp = test ? (umbrella ? `${year} ${test}s` : `${year} ${test}`) : `any competition from ${year}`;
	return `${division || 'all divisions'}, ${comp}`;
}
/** The question set with its contest: "FAMAT Algebra I, State Team" / "MATHCOUNTS, State Team" */
export function setName(division: string, test: string, year = 0) {
	return `${division === MATHCOUNTS ? '' : 'FAMAT '}${filterName(division, test, year)} Team`;
}

export function pickTeamQuestion(
	division: string, asked: Set<string>, rng: () => number = Math.random, wholeOnly = false, test = '', year = 0
): TeamQuestion {
	const all = getBank().filter(q => inDivision(q, division) && (!wholeOnly || hasAnswer(q)));
	const inTest = all.filter(q => matchesTest(q, test));
	const inYear = inTest.filter(q => matchesYear(q, year));
	// a test with nothing for this kind of round falls back to the competition, then to the whole division
	const pool = inYear.length ? inYear : inTest.length ? inTest : all;
	if (!pool.length) throw new Error(`No ${division || 'FAMAT'} Team questions in ${dataDir()}`);
	let fresh = pool.filter(q => !asked.has(q.id));
	if (!fresh.length) {
		asked.clear();
		fresh = pool;
	}
	const q = fresh[Math.floor(rng() * fresh.length)];
	asked.add(q.id);
	return q;
}

// ---- free-response answers ---------------------------------------------------

/** Lowercase, drop spaces/$/\ and trailing period, unify minus signs, roots and pi. */
export function normalizeAnswer(text: string): string {
	return text.toLowerCase()
		.replace(/[−–—]/g, '-')
		.replace(/√/g, 'sqrt')
		.replace(/π/g, 'pi')
		.replace(/\\(d?frac)\{([^}]*)\}\{([^}]*)\}/g, '($2)/($3)')
		.replace(/\\sqrt\{([^}]*)\}/g, 'sqrt($1)')
		.replace(/[\s$\\{}]/g, '')
		.replace(/\.$/, '')
		.replace(/^\+/, '');
}

/**
 * Evaluate a plain numeric answer: integers, decimals, fractions, + - * / ^, parentheses,
 * sqrt(...) or sqrt3, pi, and implied multiplication like 2sqrt3 or 3pi. Returns null otherwise.
 */
export function evalNumeric(text: string): number | null {
	const s = normalizeAnswer(text).replace(/,(?=\d{3}(\D|$))/g, '');
	if (!s || s.length > 60 || !/^[0-9.+\-*/^()a-z]+$/.test(s)) return null;
	let i = 0;
	const peek = () => s[i];
	function number(): number | null {
		const m = /^\d*\.?\d+/.exec(s.slice(i));
		if (!m) return null;
		i += m[0].length;
		return parseFloat(m[0]);
	}
	function atom(): number | null {
		if (peek() === '(') {
			i++;
			const v = expr();
			if (v === null || peek() !== ')') return null;
			i++;
			return v;
		}
		if (s.startsWith('sqrt', i)) {
			i += 4;
			const v = peek() === '(' ? atom() : number();
			return v === null || v < 0 ? null : Math.sqrt(v);
		}
		if (s.startsWith('pi', i)) {
			i += 2;
			return Math.PI;
		}
		if (peek() === 'e' && !/[a-z]/.test(s[i + 1] || '')) {
			i++;
			return Math.E;
		}
		return number();
	}
	function power(): number | null {
		const b = atom();
		if (b === null) return null;
		if (peek() === '^') {
			i++;
			const e = unary();
			return e === null ? null : b ** e;
		}
		return b;
	}
	function unary(): number | null {
		if (peek() === '-') {
			i++;
			const v = unary();
			return v === null ? null : -v;
		}
		if (peek() === '+') {
			i++;
			return unary();
		}
		return power();
	}
	function term(): number | null {
		let v = unary();
		if (v === null) return null;
		for (;;) {
			const c = peek();
			if (c === '*' || c === '/') {
				i++;
				const r = unary();
				if (r === null) return null;
				v = c === '*' ? v * r : v / r;
			} else if (c === '(' || c === 's' || c === 'p' || (c && /\d/.test(c))) {
				// implied multiplication: 2sqrt3, 3pi, 2(5)
				const r = power();
				if (r === null) return null;
				v *= r;
			} else {
				return v;
			}
		}
	}
	function expr(): number | null {
		let v = term();
		if (v === null) return null;
		while (peek() === '+' || peek() === '-') {
			const c = s[i++];
			const r = term();
			if (r === null) return null;
			v = c === '+' ? v + r : v - r;
		}
		return v;
	}
	const v = expr();
	return v !== null && i === s.length && Number.isFinite(v) ? v : null;
}

/**
 * Is a typed answer right? Matches any "|"-separated alternative, as text or numerically. FAMAT keys are bare numbers, so
 * a unit after the number is ignored: 4% is right for a key of 4, and also for 0.04.
 */
export function isCorrectAnswer(key: string, typed: string): boolean {
	const t = normalizeAnswer(typed);
	if (!t) return false;
	const { text, percent } = dropAnyUnit(typed);
	const tv = evalNumeric(text);
	const values = tv === null ? [] : percent ? [tv, tv / 100] : [tv];
	for (const alt of key.split('|')) {
		if (normalizeAnswer(alt) === t) return true;
		const av = evalNumeric(alt);
		if (av === null) continue;
		// room for a decimal of something like 100pi, but never enough to take 1000001 for 1000000
		const slack = 1e-6 * (Number.isInteger(av) ? 1 : Math.min(Math.max(1, Math.abs(av)), 1000));
		if (values.some(v => Math.abs(av - v) <= slack)) return true;
	}
	return false;
}

// ---- rendering -----------------------------------------------------------------

function esc(str: string) {
	return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function imagePath(q: TeamQuestion): string {
	if (q.mathcounts) return QuizGate.imagePath(q.mathcounts);
	return path.join(dataDir(), 'images', `${q.id}.png`);
}
export function imageDataUri(q: TeamQuestion): string {
	const buf = fs.readFileSync(imagePath(q));
	return `data:image/png;base64,${buf.toString('base64')}`;
}
const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';

/**
 * Worked solution of a Team question: data/famat/solutions/<id>.png (from famat-importer/build_team_solutions.py), or a
 * MATHCOUNTS question's own.
 */
function solutionPath(q: TeamQuestion): string | null {
	if (q.mathcounts) return QuizGate.solutionPath(q.mathcounts);
	if (!/^[\w-]+$/.test(q.id)) return null;
	const file = path.join(dataDir(), 'solutions', `${q.id}.png`);
	return fs.existsSync(file) ? file : null;
}
export function hasSolution(q: TeamQuestion): boolean {
	return !!solutionPath(q);
}
export function solutionDataUri(q: TeamQuestion): string {
	const file = solutionPath(q);
	return file ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : '';
}
/** Every answer of a question, for the solution card: "A: 4, B: -6, C: 8, D: 4" or the final answer. */
function allAnswers(q: TeamQuestion) {
	const parts = Object.entries(q.parts || {}).filter(([, v]) => v)
		.map(([k, v]) => `${k}: <b>${esc(v!.split('|')[0])}</b>`);
	if (q.ans) parts.push(`${parts.length ? 'final: ' : ''}<b>${esc(answerText(q, ''))}</b>`);
	return parts.join(', ') || '?';
}
/** One Team question with its worked solution, for /quizsolution in a raid. */
export function renderSolution(q: TeamQuestion): string {
	const sol = solutionDataUri(q);
	const solHtml = sol ?
		`<div><small><b>Solution</b></small></div><div style="margin:6px 0"><img src="${sol}" style="${IMG_STYLE}"></div>` :
		`<div><small>No worked solution for this question (its test has only an answer key).</small></div>`;
	return `<div class="infobox"><b>&#128214; ${title(q)}</b> &mdash; answers: ${allAnswers(q)}` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>${solHtml}</div>`;
}
/** "Report" button for a Team question; the team: prefix tells /reportquestion which bank to look in. */
function report(q: TeamQuestion) {
	return QuizGate.reportButton(`team:${q.id}`);
}

/** Why an empty box from a card was sent back. */
const BLANK_NOTE = `Type an answer first, or press Skip.`;
/** Why the last answer was sent back. */
function noteLine(note: string) {
	return note ? `<div style="margin:4px 0;color:#c0392b"><b>${esc(note)}</b></div>` : ``;
}
function answerForm(roomid: string, q: TeamQuestion, label: Label, big = false, beside = '') {
	return QuizGate.answerForm({
		cmd: `/msgroom ${roomid},/answer`, tag: `${q.id}:${label || 'Q'}`, field: 'raidanswer',
		placeholder: label ? `Answer to part ${label}` : `Your answer`, unit: q.mathcounts?.unit, big, beside,
	});
}
function skipButton(roomid: string, q: TeamQuestion, label: Label) {
	return QuizGate.skipButton(`/msgroom ${roomid},/answer`, `${q.id}:${label || 'Q'}`);
}
/** The bottom of a raid card, the same as on a 1v1 card with a typed answer. */
function cardControls(roomid: string, q: TeamQuestion, label: Label, beside = '') {
	return QuizGate.cardControls('view-amcraid', `team:${q.id}`, answerForm(roomid, q, label, false, beside), skipButton(roomid, q, label));
}
function partName(label: Label) {
	return label ? `part ${label}` : `the question`;
}
function title(q: TeamQuestion) {
	return `${esc(q.exam)} #${q.num}`;
}

/** Which part is yours: a green callout between the question and the answer box, with the letter as a badge. */
function yourPartOnly(label: Label) {
	if (!label) return ``;
	return `<div style="margin:8px 0;padding:8px 12px;border-left:5px solid #2e9e4f;border-radius:4px;` +
		`background:rgba(46,158,79,0.16);font-size:20px;line-height:30px"><b>Only part ` +
		`<span style="display:inline-block;padding:0 10px;border-radius:4px;background:#1f7a3d;color:#fff">${label}</span> ` +
		`counts for you</b></div>`;
}

export function renderPart(
	q: TeamQuestion, label: Label, seconds: number, roomid: string, note = '', badge = '', mode: GameMode = 'standard'
): string {
	const hints = q.mathcounts ? [`Calculators are allowed, as in the real Team round.`] : [];
	if (mode === 'speed') hints.unshift(`Speed Priority: right within ${Math.floor(speedTiers(seconds)[0][0])}s gives your move +1 priority.`);
	const hint = hints.length ? `<small>${hints.join('<br />')}</small>` : ``;
	return `<div class="infobox"><b>&#9876;&#65039; Raid round: you answer ${partName(label)}!</b> ` +
		`<small>(your move is picked: answer to land it)</small> ` +
		`<small>${title(q)}${q.mathcounts ? `` : ` &middot; ${esc(q.division)} Team`} &middot; ${seconds}s</small>` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>` +
		yourPartOnly(label) + noteLine(note) +
		cardControls(roomid, q, label, badge) + `${hint}</div>`;
}

/**
 * What Team Meteor asks on a multi-part question: the question's final answer (what it combines the parts into,
 * like "DC/AB") when the key has it, else part D. null: no Team Meteor.
 */
export function meteorLabel(q: TeamQuestion): Label | null {
	if (q.ans?.trim()) return '';
	if (q.parts?.D?.trim()) return 'D';
	return null;
}
function meteorWhat(label: Label) {
	return label ? `part ${label}` : `the final answer`;
}

/** The purple banner on Team Meteor's card and Fullscreen tab, so nobody takes it for another raid question. */
function meteorBanner(label: Label) {
	return `<div style="padding:8px 10px;border-radius:4px;background:#7d3cb5;color:#fff;text-align:center">` +
		`<div style="font-size:22px;line-height:28px"><b>&#9732;&#65039; TEAM METEOR!</b></div>` +
		`<div style="font-size:14px;line-height:20px">Everyone answers <b>${meteorWhat(label)}</b> in ${METEOR_SECONDS} seconds</div></div>`;
}
/** What the party gets for it. */
const METEOR_PAYOFF = `<div style="margin:6px 0 2px"><b>Damage to the boss this turn:</b> 1 right 1.25x &middot; 2 right 1.5x &middot; ` +
	`<b>all 3 right 3x</b></div>`;

export function renderMeteor(q: TeamQuestion, roomid: string, note = ''): string {
	const label = meteorLabel(q) ?? 'D';
	const hint = label ? `` : `<small>Put the parts together: the answer the question asks for at the end.</small><br />`;
	return `<div class="infobox" style="border:3px solid #7d3cb5;padding:4px">${meteorBanner(label)}` +
		`<div style="margin-top:4px"><small>${title(q)}</small></div>` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>` + hint + noteLine(note) +
		cardControls(roomid, q, label) + `${METEOR_PAYOFF}</div>`;
}

export function renderPartResolved(
	q: TeamQuestion, label: Label, typed: string, outcome: RaidLogEntry['outcome'] | 'expired', pickNext = false
): string {
	if (pickNext && outcome !== 'expired') {
		const next = outcome === 'correct' ? `Now pick your move: it goes through.` : `Pick a move: a random one will be used.`;
		return renderPartResolved(q, label, typed, outcome)
			.replace(/(Your move goes through\.|A random move was used\.)<\/div>$/, `${next}</div>`);
	}
	const key = esc(answerText(q, label));
	const head = `<span style="float:right">${report(q)}</span>` +
		`&#9876;&#65039; <small>${title(q)}${label ? ` part ${label}` : ``}</small> &mdash; `;
	const was = `${label ? `Part ${label}` : `The answer`} was <b>${key}</b>.`;
	if (outcome === 'correct') {
		return `<div class="infobox">${head}&#9989; <b>Correct!</b> (${esc(typed)}) Your move goes through.</div>`;
	}
	if (outcome === 'wrong') {
		return `<div class="infobox">${head}&#10060; <b>Not quite.</b> You said ${esc(typed)}. ${was} A random move was used.</div>`;
	}
	if (outcome === 'blank') {
		return `<div class="infobox">${head}&#9197;&#65039; <b>No answer.</b> ${was} A random move was used.</div>`;
	}
	return `<div class="infobox">${head}&#8987; <b>Expired.</b> ${was}</div>`;
}

/** the pieces of the Fullscreen tab that change while you're answering */
const PAGE_CLOCK = 'amcraid-clock';
const PAGE_STATUS = 'amcraid-status';
/**
 * The Fullscreen tab (/join view-amcraid): your open part, or Team Meteor, big, with a big answer box. The raid
 * redraws it when the question changes. While you're answering, only the clock and the status line do.
 */
export function renderFullPage(
	q: TeamQuestion, label: Label, meteor: boolean, left: number, total: number, roomid: string, status = '', note = '',
	badge = '', warn = false
): string {
	const heading = meteor ? meteorBanner(label) + METEOR_PAYOFF :
		`<h2 style="margin:0 0 6px">&#9876;&#65039; You answer ${partName(label)}</h2>`;
	return `<div class="pad" style="max-width:1100px;margin:0 auto">${heading}` +
		`<small>${title(q)}${q.mathcounts ? `` : ` &middot; ${esc(q.division)} Team`}</small>` +
		`<div id="${PAGE_CLOCK}">${QuizGate.renderTimer(left, total, 1000, warn)}</div>` +
		`<div style="margin:10px 0"><img src="${imageDataUri(q)}" style="width:100%;background:#fff;border-radius:4px"></div>` + noteLine(note) +
		answerForm(roomid, q, label, true, badge) +
		status +
		`<div style="margin:12px 0">${QuizGate.roomLink(roomid, '&#8617; Back to battle', QuizGate.ROW_BUTTON)} ` +
		`${QuizGate.reportButton(`team:${q.id}`, roomid, QuizGate.ROW_BUTTON)}${skipButton(roomid, q, label)}</div></div>`;
}
export function renderFullPageWaiting(
	roomid: string | null, status = '', note = 'No raid question for you right now.'
) {
	return `<div class="pad" style="max-width:900px;margin:0 auto"><h2>&#9876;&#65039; ${esc(note)}</h2>` + status +
		`<p>Your next part shows up here as soon as the next round starts.</p>` +
		(roomid ? `${QuizGate.roomLink(roomid, '&#8617; Back to battle')}` : ``) + `</div>`;
}

export function renderMeteorResolved(q: TeamQuestion, typed: string | undefined, right: boolean) {
	const label = meteorLabel(q) ?? 'D';
	const key = esc(answerText(q, label));
	let verdict = `&#10060; You said ${esc(typed || '(skip)')}. `;
	if (typed === undefined) verdict = `&#8987; <b>Time's up.</b> `;
	if (right) verdict = `&#9989; <b>Correct!</b> `;
	const what = label ? `Part ${label}` : `The final answer`;
	return `<div class="infobox">&#9732;&#65039; <small>${title(q)} ${meteorWhat(label)}</small> &mdash; ${verdict}${what} was <b>${key}</b>.</div>`;
}

/**
 * The raid recap, split into several chat messages so no single one gets huge: every missed question shows its worked
 * solution (the question's own picture only for the first `maxImages`), and questions you got right get a Solution
 * button. A new message starts after every `perMessage` pictures.
 */
export function renderReviewMessages(log: RaidLogEntry[], maxImages = 4, perMessage = 6): string[] {
	if (!log.length) return [`<div class="infobox">No raid questions yet.</div>`];
	const right = log.filter(e => e.outcome === 'correct').length;
	let images = 0;
	const pics: number[] = [];
	// a question can show up twice (part A-C, then part D): show its picture and solution only once
	const shown = new Set<string>();
	const rows = log.map((e, i) => {
		const icon = e.outcome === 'correct' ? '&#9989;' : e.outcome === 'wrong' ? '&#10060;' : '&#9197;&#65039;';
		let row = `<div style="margin-top:6px">${icon} <b>${i + 1}.</b> ${title(e.q)}${e.label ? ` part ${e.label}` : ``} ` +
			`&mdash; you: <b>${esc(e.picked || 'no answer')}</b>, ` +
			`answer: <b>${esc(answerText(e.q, e.label))}</b>` +
			(e.q.sol ? ` &mdash; <a href="${esc(e.q.sol)}" target="_blank" rel="noopener">solutions</a>` : ``);
		pics[i] = 0;
		if (shown.has(e.q.id)) return row + `</div>`;
		row = row.replace(/^<div style="margin-top:6px">/, `$&<span style="float:right">${report(e.q)}</span>`);
		const sol = hasSolution(e.q);
		if (e.outcome !== 'correct') {
			if (images < maxImages) {
				images++;
				shown.add(e.q.id);
				pics[i]++;
				row += `<div><img src="${imageDataUri(e.q)}" style="${IMG_STYLE};max-width:90%"></div>`;
			}
			if (sol) {
				shown.add(e.q.id);
				pics[i]++;
				row += `<div><small><b>Solution:</b></small></div>` +
					`<div><img src="${solutionDataUri(e.q)}" style="${IMG_STYLE};max-width:90%"></div>`;
			}
		} else if (sol) {
			shown.add(e.q.id);
			row += ` &mdash; <button class="button" name="send" value="/quizsolution ${esc(e.q.id)}">Solution</button>`;
		}
		return row + `</div>`;
	});
	const note = log.some(e => hasSolution(e.q)) ?
		`<div><small>Missed questions are shown with their worked solutions, where the test has them; ` +
		`the rest have a Solution button.</small></div>` : ``;
	const chunks: string[][] = [[]];
	let count = 0;
	rows.forEach((row, i) => {
		if (pics[i] && count + pics[i] > perMessage && chunks[chunks.length - 1].length) {
			chunks.push([]);
			count = 0;
		}
		chunks[chunks.length - 1].push(row);
		count += pics[i];
	});
	const head = `<b>&#128218; Raid review: ${right}/${log.length} correct</b>${note}`;
	const more = `<b>&#128218; Raid review (continued)</b>`;
	return chunks.map((c, k) => `<div class="infobox">${k ? more : head}${c.join('')}</div>`);
}
export function renderReview(log: RaidLogEntry[], maxImages = 4): string {
	return renderReviewMessages(log, maxImages).join('');
}

// ---- per-battle controller -------------------------------------------------------------

interface PartQuestion {
	/** who it was shown to */
	userid: string;
	q: TeamQuestion;
	label: Label;
	choice: string;
	rqid: number;
	timeout: NodeJS.Timeout | null;
	ticker: NodeJS.Timeout | null;
	startAt: number;
	endAt: number;
	total: number;
	/** MATHCOUNTS: why the last answer was sent back */
	note?: string;
	/** the Fullscreen tab shows the question as it is now, so redrawing it would only clear what they're typing */
	onPage?: boolean;
	/** the move and multiplier on the card (see HitBadge.badgeId), to notice when they pick another one */
	badge?: string;
}

/** A teammate bot's answer, decided when it gets its question. */
interface BotPlan {
	right: boolean;
	/** how long it takes; this counts for its damage even if it's hurried along */
	seconds: number;
	timer: NodeJS.Timeout | null;
	hurried?: boolean;
}
/** a held choice that means "let the teammate AI pick when the turn is sent" */
const BOT_CHOICE = 'raidteammate';
/** once every person in the party is done, the bots still thinking finish within this */
const BOT_HURRY_MS = 1500;
/** how long a bot takes for Team Meteor, ms: at least, and up to this much more */
const BOT_METEOR_MS = [3000, 6000];

interface Round {
	num: number;
	/** 'parts': the players split one question's parts A-C; 'whole': each player gets their own question */
	kind: 'parts' | 'whole';
	/** the game mode when the round started: a change waits for the next one */
	mode: GameMode;
	/** the question (in a 'whole' round, the first player's) */
	q: TeamQuestion;
	/** slot -> the question and part they answer */
	assign: Map<string, { q: TeamQuestion, label: Label }>;
	open: Map<string, PartQuestion>;
	/** slot -> final choice, held until the round ends */
	held: Map<string, string>;
	results: Map<string, RaidLogEntry['outcome']>;
	/** slot -> damage multiplier from answer speed (0 for wrong, skip or timeout) */
	speed: Map<string, number>;
	/** players who switched instead of attacking: no question for them this round */
	skipped?: Set<string>;
	/** the shared clock: every part question of the round ends at endAt */
	startAt: number;
	endAt: number;
	timeout: NodeJS.Timeout | null;
	ticker: NodeJS.Timeout | null;
	/** teammate bots' slot -> how their part will go, and when they'll be done */
	bots: Map<string, BotPlan>;
	/** while the battle is paused: the clock for picking a move was still running */
	picking?: boolean;
	meteor: {
		answers: Map<string, string>,
		/** slot -> when they answered (ms since epoch) */
		answeredAt: Map<string, number>,
		startAt: number,
		timeout: NodeJS.Timeout | null,
		ticker: NodeJS.Timeout | null,
		endAt: number,
		/** slots whose Fullscreen tab shows it */
		onPage: Set<string>,
		/** slots that last sent an empty box, so their card says why it came back */
		blank: Set<string>,
	} | null;
	done: boolean;
}

export interface RaidStatusRow {
	name: string;
	label: Label;
	/** undefined: still answering */
	outcome?: RaidLogEntry['outcome'];
	picked: boolean;
	/** no question this round (switching, or nothing to answer) */
	free?: boolean;
}
/** Who the round is waiting on: each player's part, whether they answered, and whether they picked a move. */
export function renderStatus(num: number, rows: RaidStatusRow[], done = false): string {
	const icon: Record<string, string> = { correct: '&#9989;', wrong: '&#10060;', blank: '&#9197;&#65039;' };
	const cells = rows.map(r => {
		const ans = r.free ? '' : r.outcome ? `${icon[r.outcome]} ` : `&#9999;&#65039; `;
		const part = r.free ? '' : r.label ? `part ${r.label} ` : `own question `;
		const move = r.picked ? `&#127919;` : `<span style="opacity:.6">picking a move</span>`;
		return `<span style="white-space:nowrap;margin-right:12px"><b>${esc(r.name)}</b> ${ans}${part}${move}</span>`;
	});
	const waiting = rows.filter(r => !r.free && !r.outcome || !r.picked).map(r => esc(r.name));
	const tail = done ? `` : waiting.length ? ` &middot; waiting on ${waiting.join(', ')}` : ``;
	return `<div class="infobox"><small><b>Raid round ${num}</b>${tail}</small><br />${cells.join('')}</div>`;
}

export class RaidController {
	readonly battle: RoomBattle;
	division: string;
	/** competition, e.g. "February Regional" ('' = any) */
	test: string;
	/** year of the test (0 = any) */
	year: number;
	/** the player who sets the question set for everyone: the lobby host or the challenger */
	host: ID;
	/** the host's own time for problems, for the whole party; set when the raid starts (null = the normal time) */
	clock: QuizTime.Clock | null;
	asked = new Set<string>();
	logs = new Map<string, RaidLogEntry[]>();
	round: Round | null = null;
	roundCount = 0;
	/** the tag on the last Team Meteor's answers, to recognize one that came too late */
	lastMeteor = '';
	/** the boss, packed: some teammate bots' Pokemon take the form it's weakest to */
	bossTeam = '';
	/** players who have the "Invite from active" list open, while the raid waits for its third player */
	inviteOpen = new Set<ID>();
	mode: GameMode;
	constructor(
		battle: RoomBattle, division = '', test = '', year = 0, host = '' as ID, mode: GameMode = 'standard'
	) {
		this.battle = battle;
		this.division = division;
		this.test = test;
		this.year = year;
		this.host = host;
		this.mode = mode;
		this.clock = battle.rated ? null : QuizTime.getClock(host);
	}
	/** How long a player gets for their part, or the whole question, in this raid. */
	secondsFor(q: TeamQuestion) {
		return QuizTime.secondsWith(this.clock, secondsFor(q));
	}

	/** The battle is paused: every clock of the round stops, and so do the bots. */
	pause() {
		const round = this.round;
		if (!round || round.done) return;
		round.picking = !!round.timeout;
		if (round.timeout) clearTimeout(round.timeout);
		round.timeout = null;
		this.stopTicker(round);
		this.stopBots(round);
		if (!round.meteor) return;
		if (round.meteor.timeout) clearTimeout(round.meteor.timeout);
		round.meteor.timeout = null;
		this.stopTicker(round.meteor);
	}
	resume(pausedAt: number) {
		const round = this.round;
		if (round && !round.done) {
			// the round's own clock is for picking a move
			round.startAt += Date.now() - pausedAt;
			round.endAt += Date.now() - pausedAt;
			for (const [slot, pq] of round.open) {
				if (round.bots.has(slot)) {
					pq.startAt += Date.now() - pausedAt;
					pq.endAt += Date.now() - pausedAt;
				} else {
					BattleSaves.shiftClock(pq, pausedAt);
				}
			}
			if (round.meteor) {
				const before = round.meteor.startAt;
				BattleSaves.shiftClock(round.meteor, pausedAt);
				for (const [slot, time] of round.meteor.answeredAt) round.meteor.answeredAt.set(slot, time + round.meteor.startAt - before);
				this.startMeteorClock(round, round.meteor);
			} else {
				this.startRoundClock(round, round.picking);
				for (const p of this.party()) {
					const plan = round.bots.get(p.slot);
					const pq = round.open.get(p.slot);
					if (!plan || !pq) continue;
					const left = plan.hurried ? BOT_HURRY_MS : pq.startAt + plan.seconds * 1000 - Date.now();
					plan.timer = setTimeout(() => this.resolveBot(p, round), Math.max(left, 0));
				}
			}
			for (const p of this.party()) {
				p.sendRoom(`|uhtml|raidstat${round.num}|${renderStatus(round.num, this.statusRows(round), round.done)}`);
			}
		}
		// the turn's requests may have come in while it was paused
		setImmediate(() => {
			this.maybeStartRound();
			this.checkRound();
		});
	}
	/** For a restart (see battle-saves), while the battle is paused. */
	save() {
		const round = this.round;
		return {
			division: this.division, test: this.test, year: this.year, host: this.host, mode: this.mode, clock: this.clock,
			asked: [...this.asked], logs: [...this.logs], roundCount: this.roundCount, lastMeteor: this.lastMeteor, bossTeam: this.bossTeam,
			round: round && {
				...round, timeout: null, ticker: null,
				assign: [...round.assign], held: [...round.held], results: [...round.results], speed: [...round.speed],
				open: [...round.open].map(([slot, pq]) => [slot, { ...pq, timeout: null, ticker: null, onPage: false }] as const),
				skipped: [...round.skipped || []],
				bots: [...round.bots].map(([slot, plan]) => [slot, { ...plan, timer: null }] as const),
				meteor: round.meteor && {
					...round.meteor, timeout: null, ticker: null, onPage: null, blank: null,
					answers: [...round.meteor.answers], answeredAt: [...round.meteor.answeredAt],
				},
			},
		};
	}
	static load(battle: RoomBattle, saved: ReturnType<RaidController['save']>) {
		const raid = new RaidController(battle, saved.division, saved.test, saved.year, saved.host, saved.mode);
		raid.clock = saved.clock;
		raid.asked = new Set(saved.asked);
		raid.logs = new Map(saved.logs);
		raid.roundCount = saved.roundCount;
		raid.lastMeteor = saved.lastMeteor;
		raid.bossTeam = saved.bossTeam;
		const round = saved.round;
		raid.round = round && {
			...round, assign: new Map(round.assign), held: new Map(round.held), results: new Map(round.results),
			speed: new Map(round.speed), open: new Map(round.open), skipped: new Set(round.skipped), bots: new Map(round.bots),
			meteor: round.meteor && {
				...round.meteor, answers: new Map(round.meteor.answers), answeredAt: new Map(round.meteor.answeredAt),
				onPage: new Set(), blank: new Set(),
			},
		};
		return raid;
	}
	/** What the raid plays with: the question set, and the time if the host changed it. */
	setText() {
		return setName(this.division, this.test, this.year) + (this.clock ? `, ${QuizTime.clockName(this.clock)}` : ``);
	}
	hostName() {
		return this.battle.playerTable[this.host]?.name || Users.get(this.host)?.name || this.host;
	}
	/** Only the host changes the question set, so the whole party works from the same test. */
	canChangeFilter(userid: ID) {
		const host = this.host && this.battle.playerTable[this.host];
		// nobody to ask (no host, or the host left the battle): any party member can
		return !host || userid === this.host;
	}
	/** Change the game mode mid-raid, from the next round. */
	setMode(mode: GameMode) {
		if (this.mode === mode) return;
		this.mode = mode;
		this.battle.room.add(`|-message|Game mode from the next round: ${GAME_MODES[mode]}.`);
		this.showFilterCard(true);
	}
	/** Change the question pool mid-raid; it applies from the next round (or now, if nobody has started this one). */
	setFilter(division: string, test: string, year = 0) {
		this.division = division;
		this.test = test;
		this.year = year;
		this.battle.room.add(`|-message|Raid questions from now on: ${setName(division, test, year)}.`);
		this.showFilterCard(true);
		// nobody has started on the round in progress: deal it again from the new set
		const round = this.round;
		// (a teammate bot that's still thinking hasn't really started)
		if (round && !round.done && !this.battle.frozen && !round.results.size && !round.held.size &&
			![...round.open].some(([slot, o]) => o.choice && !round.bots.has(slot))) {
			if (round.timeout) clearTimeout(round.timeout);
			this.stopBots(round);
			this.stopTicker(round);
			round.done = true;
			for (const p of this.party()) {
				p.sendRoom(`|uhtmlchange|raidq${round.num}t|<div></div>`);
				p.sendRoom(`|uhtmlchange|raidq${round.num}|<div class="infobox"><small>Question set changed: new question below.</small></div>`);
				p.sendRoom(`|uhtmlchange|raidstat${round.num}|<div></div>`);
			}
			this.roundCount--;
			this.startRound();
		}
	}
	/**
	 * The card with the raid's question set. Only the host gets the menus (a teammate's click would just be refused);
	 * everyone else sees what is set and who sets it. If the host left, the menus go to the whole room.
	 */
	showFilterCard(change = false) {
		const host = this.host && this.battle.playerTable[this.host];
		const head = `<b>&#128218; Raid questions:</b> ${esc(this.setText())}`;
		const when = `<small>New questions apply from the next round, or right away if nobody has answered yet. A new game mode waits for the next round.</small>`;
		const menus = renderFilterMenus(this.division, this.test, this.year, this.battle.roomid);
		const verb = change ? 'uhtmlchange' : 'uhtml';
		if (host) {
			this.battle.room.add(`|${verb}|raidfilter|<div class="infobox">${head} <small>(set by ${esc(this.hostName())}, ` +
				`the raid host)</small>${renderGameMode(this.mode, false)}</div>`).update();
			host.sendRoom(`|${verb}|raidfilterhost|${this.hostCard()}`);
		} else {
			this.battle.room.add(`|${verb}|raidfilter|<div class="infobox">${head} <small>(any player can change it)</small>` +
				`${menus}${renderGameMode(this.mode, true, this.battle.roomid)}${when}</div>`).update();
		}
	}

	/** The host's own copy of the question-set card, with the menus. */
	hostCard() {
		const head = `<b>&#128218; Raid questions:</b> ${esc(this.setText())}`;
		const when = `<small>New questions apply from the next round, or right away if nobody has answered yet. A new game mode waits for the next round.</small>`;
		const menus = renderFilterMenus(this.division, this.test, this.year, this.battle.roomid);
		return `<div class="infobox">${head} <small>(you're the host: pick below and it's set for everyone)</small>` +
			`${menus}${renderGameMode(this.mode, true, this.battle.roomid)}${when}</div>`;
	}

	/**
	 * A player's client joined the battle room (the battle starting, a refresh or a reconnect). What was sent only to
	 * them before they were in the room never arrived: the host's menus (sent as the battle is made, before the
	 * players join it) and their open question or Team Meteor. Send those again.
	 */
	onConnect(player: RoomBattlePlayer, to: { sendTo(roomid: RoomID, data: string): void }) {
		const roomid = this.battle.roomid;
		if (this.host === player.id) to.sendTo(roomid, `|uhtml|raidfilterhost|${this.hostCard()}`);
		const round = this.round;
		const pq = round && !round.done && !round.meteor ? round.open.get(player.slot) : null;
		if (round && pq) {
			try {
				const id = `raidq${round.num}`;
				const left = Math.max(1, Math.ceil((pq.endAt - Date.now()) / 1000));
				to.sendTo(roomid, `|uhtml|${id}|${this.partCard(player, round, pq)}`);
				to.sendTo(roomid, `|uhtml|${id}t|${this.partTimer(player, pq, Math.min(left, pq.total))}`);
			} catch {}
		}
		const meteor = round && !round.done ? round.meteor : null;
		if (round && meteor && !meteor.answers.has(player.slot)) {
			try {
				const id = `raidm${round.num}`;
				const left = Math.max(1, Math.ceil((meteor.endAt - Date.now()) / 1000));
				to.sendTo(roomid, `|uhtml|${id}|${renderMeteor(round.q, roomid, meteor.blank.has(player.slot) ? BLANK_NOTE : '')}`);
				to.sendTo(roomid, `|uhtml|${id}t|${this.timerFor(player, Math.min(left, METEOR_SECONDS), METEOR_SECONDS)}`);
			} catch {}
		}
	}

	party() {
		return this.battle.players.filter(p => !p.isRaidBoss);
	}
	boss() {
		return this.battle.players.find(p => p.isRaidBoss) || null;
	}
	log(player: RoomBattlePlayer) {
		let log = this.logs.get(player.slot);
		if (!log) this.logs.set(player.slot, log = []);
		return log;
	}

	/** The boss got a request: answer it straight away. */
	bossRequest(player: RoomBattlePlayer) {
		const request = player.request;
		if (request.isWait !== false) return;
		// the AI runs inside the battle (sim/raid-boss-ai.ts), where it can see the party
		request.isWait = true;
		request.choice = 'raidboss';
		void this.battle.stream.write(`>raidboss ${player.slot}`);
	}

	/** what the teammate bots and the boss say during the battle */
	readonly chats = [
		new BotChat(() => new Map(this.party().filter(p => p.raidBot).map(p => (
			[p.slot, { id: p.raidBot!, name: RaidBots.RAID_BOTS[p.raidBot!].name }]
		)))),
		new BossChat(() => this.boss()?.name || BOSS_NAME),
	];
	/** The people in the party (not teammate bots, and not a seat whose player left). */
	humans() {
		return this.party().filter(p => !p.raidBot && p.id);
	}
	/** Teammate bots aren't users, so they get no messages: this is what one of them says in the battle. */
	greet(player: RoomBattlePlayer, teamName: string) {
		const bot = RaidBots.RAID_BOTS[player.raidBot!];
		this.battle.room.add(`|c| ${bot.name}|${bot.greet(teamName)}`);
	}
	/** A teammate bot got a request: a team or a switch-in right away; a move waits for its part of the round. */
	botRequest(player: RoomBattlePlayer) {
		if (player.request.isWait !== false || QuizGate.isMoveRequest(player.request.request)) return;
		this.sendBotChoice(player);
	}
	/** The AI runs inside the battle (sim/raid-teammate-ai.ts), like the boss's. */
	sendBotChoice(player: RoomBattlePlayer) {
		player.request.isWait = true;
		player.request.choice = BOT_CHOICE;
		void this.battle.stream.write(`>${BOT_CHOICE} ${player.slot}`);
	}
	/** Start the teammate bots on their parts, as soon as they have one. */
	startBots(round: Round) {
		if (round.done || round.meteor) return;
		for (const p of this.participants()) {
			const assigned = round.assign.get(p.slot);
			if (!p.raidBot || !assigned || round.bots.has(p.slot) || round.held.has(p.slot)) continue;
			const { q, label } = assigned;
			const total = this.secondsFor(q);
			const chance = this.botChance(q, label);
			const seconds = RaidBots.thinkSeconds(total, chance);
			const now = Date.now();
			round.open.set(p.slot, {
				q, label, choice: BOT_CHOICE, rqid: p.request.rqid, userid: '',
				timeout: null, ticker: null, startAt: now, endAt: now + total * 1000, total,
			});
			round.bots.set(p.slot, {
				right: Math.random() < chance, seconds, timer: setTimeout(() => this.resolveBot(p, round), seconds * 1000),
			});
			// thinking doesn't use up a turn timer
			this.battle.timer.allow(p, total);
		}
	}
	/** From the mean math rating of the people in the raid, and the question's difficulty. */
	botChance(q: TeamQuestion, label: Label) {
		const part = label === 'A' || label === 'B' || label === 'C';
		return RaidBots.correctChance(RaidBots.meanRating(this.humans().map(p => p.id)), q.difficulty, part);
	}
	resolveBot(player: RoomBattlePlayer, round: Round) {
		const plan = round.bots.get(player.slot);
		const pq = round.open.get(player.slot);
		if (!plan || !pq || this.round !== round || round.done || this.battle.ended) return;
		if (plan.timer) clearTimeout(plan.timer);
		round.open.delete(player.slot);
		round.results.set(player.slot, plan.right ? 'correct' : 'wrong');
		round.speed.set(player.slot, plan.right ? speedMult(plan.seconds, pq.total) : 0);
		let choice = BOT_CHOICE;
		if (!plan.right) {
			choice = QuizGate.randomMoveChoice(player.request.request, Math.random, true) || choice;
			void this.battle.stream.write(`>quizresult ${player.slot} wrong none`);
		}
		this.hold(player, choice);
	}
	/** Nobody waits for a bot: when every person is done with their part, the bots wrap up. */
	hurryBots(round: Round) {
		if (this.participants().some(p => !p.raidBot)) return;
		if ([...round.open.keys()].some(slot => !round.bots.has(slot))) return;
		for (const p of this.party()) {
			const plan = round.bots.get(p.slot);
			if (!plan || plan.hurried || !round.open.has(p.slot)) continue;
			plan.hurried = true;
			const left = round.open.get(p.slot)!.startAt + plan.seconds * 1000 - Date.now();
			if (left <= BOT_HURRY_MS) continue;
			if (plan.timer) clearTimeout(plan.timer);
			plan.timer = setTimeout(() => this.resolveBot(p, round), BOT_HURRY_MS);
		}
	}
	stopBots(round: Round) {
		for (const plan of round.bots.values()) if (plan.timer) clearTimeout(plan.timer);
	}
	/** Everyone left but the bots: the raid is over, instead of the bots playing on by themselves. */
	checkAbandoned() {
		if (this.battle.ended || !this.party().some(p => p.raidBot) || this.humans().length) return;
		const boss = this.boss();
		if (boss) void this.battle.stream.write(`>forcewin ${boss.slot}`);
	}

	/** Players who must lock in a move this round: party members holding an open move request. */
	participants() {
		return this.party().filter(p => p.request.isWait === false && QuizGate.isMoveRequest(p.request.request));
	}

	startRound(): Round | null {
		let q: TeamQuestion;
		try {
			q = pickTeamQuestion(this.division, this.asked, Math.random, false, this.test, this.year);
		} catch (err: any) {
			console.error(`[teamraid] could not load a question: ${err.message}`);
			this.battle.room.add(`|error|Team question data is missing on this server, so moves go through without questions. Tell the host.`).update();
			return null;
		}
		const num = ++this.roundCount;
		const players = this.participants().sort((a, b) => a.num - b.num);
		const kind = hasParts(q) ? 'parts' : 'whole';
		const assign: Round['assign'] = new Map();
		players.forEach((p, i) => {
			if (kind === 'parts') {
				assign.set(p.slot, { q, label: PART_LABELS[(i + num - 1) % PART_LABELS.length] });
			} else {
				// a Team question is for the team: everyone answers the same one
				assign.set(p.slot, { q, label: '' });
			}
		});
		const now = Date.now();
		const round: Round = this.round = {
			num, kind, mode: this.mode, q, assign, open: new Map(), held: new Map(), results: new Map(), speed: new Map(),
			startAt: now, endAt: now + this.secondsFor(q) * 1000, timeout: null, ticker: null, meteor: null, done: false,
			skipped: new Set(), bots: new Map(),
		};
		// each player's part shows, with their own clock, once they pick their move
		this.startRoundClock(round, true);
		this.startBots(round);
		this.showStatus(round);
		return round;
	}
	/** The countdowns under the open parts and, unless its time is already up, the clock for picking a move. */
	startRoundClock(round: Round, picking = false) {
		const pickUntil = round.startAt + PICK_SECONDS * 1000;
		if (picking) round.timeout = setTimeout(() => this.deadline(round), Math.max(pickUntil - Date.now(), 0));
		round.ticker = setInterval(() => {
			if (this.round !== round || round.done || round.meteor || this.battle.ended) return this.stopTicker(round);
			const t = Date.now();
			for (const [slot, pq] of [...round.open]) {
				const p = this.battle[slot as 'p1'];
				if (!p) continue;
				const left = Math.max(0, Math.ceil((pq.endAt - t) / 1000));
				if (left <= 0) {
					this.resolvePart(p, '', true);
					continue;
				}
				p.sendRoom(`|uhtmlchange|raidq${round.num}t|${this.partTimer(p, pq, left)}`);
				this.updatePageClock(p, left, pq.total);
			}
		}, 1000);
	}

	/** A new turn: start its round as soon as the party's move requests are in. */
	maybeStartRound() {
		if (this.battle.ended || this.battle.frozen) return;
		if (this.round && !this.round.done) return this.addLatePlayers(this.round);
		if (!this.participants().length || this.startRound()) return;
		// no question data: moves go straight through
		for (const p of this.participants()) if (p.raidBot) this.sendBotChoice(p);
	}

	/**
	 * A teammate whose move request came in after the round started (the server sends each player's request
	 * separately): give them the same question, and the part nobody has yet, instead of leaving them out of the round
	 * (left out, they'd get no question and the round's clock would pick a random move for them).
	 */
	addLatePlayers(round: Round) {
		if (round.done || round.meteor) return;
		let added = false;
		for (const p of this.participants()) {
			if (round.assign.has(p.slot) || round.held.has(p.slot) || round.skipped?.has(p.slot)) continue;
			let label: Label = '';
			if (round.kind === 'parts') {
				const used = new Set([...round.assign.values()].map(a => a.label));
				label = PART_LABELS.find(L => !used.has(L)) || PART_LABELS[(round.num + round.assign.size - 1) % PART_LABELS.length];
			}
			round.assign.set(p.slot, { q: round.q, label });
			added = true;
		}
		this.startBots(round);
		if (added) this.showStatus(round, true);
	}

	/** Show a player their part of the round, once they've picked their move; their own clock starts now. */
	present(player: RoomBattlePlayer, round: Round, choice: string, rqid: number) {
		const assigned = round.assign.get(player.slot);
		if (!assigned) return;
		const seconds = this.secondsFor(assigned.q);
		const now = Date.now();
		const pq: PartQuestion = {
			q: assigned.q, label: assigned.label, choice, rqid, userid: player.id,
			timeout: null, ticker: null, startAt: now, endAt: now + seconds * 1000, total: seconds,
		};
		let html;
		try {
			html = this.partCard(player, round, pq);
		} catch (err: any) {
			console.error(`[teamraid] could not render ${assigned.q.id}: ${err.message}`);
			round.assign.delete(player.slot);
			return;
		}
		round.open.set(player.slot, pq);
		// the battle timer's turn is made for 75-second parts, so a longer question asks it for the time
		if (assigned.q.mathcounts || this.clock) this.battle.timer.allow(player, seconds);
		const id = `raidq${round.num}`;
		player.sendRoom(`|uhtml|${id}|${html}`);
		player.sendRoom(`|uhtml|${id}t|${QuizGate.renderTimer(seconds, seconds)}`);
		const tip = Onboarding.takeTip(player.id, { mode: 'raid', typed: true });
		if (tip) player.sendRoom(`|uhtml|amctip|${tip}`);
	}

	/** A player's question card, with the multiplier of the move they've picked. */
	partCard(player: RoomBattlePlayer, round: Round, pq: PartQuestion) {
		pq.badge = HitBadge.badgeId(HitBadge.pickedHit(player.hitPreviews, pq.choice));
		return renderPart(pq.q, pq.label, pq.total, this.battle.roomid, pq.note, this.badgeFor(player, round, pq), round.mode);
	}
	badgeFor(player: RoomBattlePlayer, round: Round, pq: PartQuestion, big = false) {
		const hit = HitBadge.pickedHit(player.hitPreviews, pq.choice);
		if (!hit) return '';
		const elapsed = Date.now() - pq.startAt;
		return HitBadge.renderBadge(hit, {
			steps: speedTiers(pq.total), height: QuizGate.ANSWER_HEIGHT[big ? 1 : 0], elapsed: elapsed / 1000,
			key: `${this.battle.roomid} ${round.num} ${player.slot} ${elapsed}`,
		});
	}
	timerFor(player: RoomBattlePlayer, left: number, total: number, maxWidth?: number) {
		return QuizGate.renderTimer(left, total, maxWidth, QuizTime.warns(player.id, left, total));
	}
	/** The clock under the card. If they picked another move, its multiplier goes here: the card keeps what they've typed. */
	partTimer(player: RoomBattlePlayer, pq: PartQuestion, left: number) {
		const hit = HitBadge.pickedHit(player.hitPreviews, pq.choice);
		const timer = this.timerFor(player, left, pq.total);
		if (HitBadge.badgeId(hit) === pq.badge || !pq.choice) return timer;
		return timer + HitBadge.changedMove(hit, speedMult((Date.now() - pq.startAt) / 1000, pq.total));
	}

	/** What this player's Fullscreen tab shows right now. */
	fullPage(player: RoomBattlePlayer): string {
		const roomid = this.battle.roomid;
		const round = this.round;
		const status = round ? renderStatus(round.num, this.statusRows(round), round.done) : '';
		if (!round || round.done) return renderFullPageWaiting(roomid, status);
		const meteor = round.meteor;
		if (meteor) {
			if (meteor.answers.has(player.slot)) return renderFullPageWaiting(roomid, status, 'Team Meteor answer locked in.');
			const left = Math.max(0, Math.ceil((meteor.endAt - Date.now()) / 1000));
			meteor.onPage.add(player.slot);
			return renderFullPage(round.q, meteorLabel(round.q) ?? 'D', true, left, METEOR_SECONDS, roomid, status,
				meteor.blank.has(player.slot) ? BLANK_NOTE : '', '',
				QuizTime.warns(player.id, left, METEOR_SECONDS));
		}
		const pq = round.open.get(player.slot);
		if (!pq) {
			const done = round.results.get(player.slot);
			return renderFullPageWaiting(roomid, status, done ? 'Answer in! Waiting for your teammates.' : undefined);
		}
		const left = Math.max(0, Math.ceil((pq.endAt - Date.now()) / 1000));
		pq.onPage = true;
		return renderFullPage(pq.q, pq.label, false, left, pq.total, roomid, status, pq.note,
			this.badgeFor(player, round, pq, true), QuizTime.warns(player.id, left, pq.total));
	}
	/** Players whose Fullscreen tab already shows the question they're answering. */
	typingOnPage(): RoomBattlePlayer[] {
		const round = this.round;
		if (!round || round.done) return [];
		const meteor = round.meteor;
		return this.humans().filter(p => meteor ?
			meteor.onPage.has(p.slot) && !meteor.answers.has(p.slot) : round.open.get(p.slot)?.onPage);
	}
	/**
	 * Redraw everyone's Fullscreen tab, except one with the player's question already on it: that would clear what they're
	 * typing, so only the status line above it changes.
	 */
	refreshFullPage() {
		const typing = this.typingOnPage();
		try {
			Chat.refreshPageFor('amcraid', this.battle.room, false, typing.map(p => p.id as ID));
		} catch {}
		if (!typing.length) return;
		const status = renderStatus(this.round!.num, this.statusRows(this.round!));
		for (const p of typing) this.updatePage(p, PAGE_STATUS, status);
	}
	/** Change one piece of a player's Fullscreen tab, leaving the answer box alone. */
	updatePage(player: RoomBattlePlayer, piece: string, html: string) {
		for (const conn of player.getUser()?.connections || []) {
			if (conn.openPages?.has('amcraid')) conn.send(`>view-amcraid\n|selectorhtml|#${piece}|${html}`);
		}
	}
	updatePageClock(player: RoomBattlePlayer, left: number, total: number) {
		this.updatePage(player, PAGE_CLOCK, this.timerFor(player, left, total, 1000));
	}

	statusRows(round: Round): RaidStatusRow[] {
		return this.party().map(p => {
			const assigned = round.assign.get(p.slot);
			return {
				name: p.name,
				label: assigned?.label || '',
				outcome: round.results.get(p.slot),
				picked: round.held.has(p.slot) || !!round.open.get(p.slot)?.choice || p.request.isWait !== false,
				free: !assigned,
			};
		});
	}
	showStatus(round: Round, change = false) {
		const html = renderStatus(round.num, this.statusRows(round), round.done);
		for (const p of this.party()) p.sendRoom(`|${change ? 'uhtmlchange' : 'uhtml'}|raidstat${round.num}|${html}`);
		// every change of the round (an answer, a pick, the end) also redraws the Fullscreen tabs
		this.refreshFullPage();
	}

	/**
	 * The round's pick clock ran out: anyone still without a move gets a random one at 0.5x (so an away player
	 * can't stall the raid). Players already answering keep their own question clock.
	 */
	deadline(round: Round) {
		if (this.round !== round || round.done || this.battle.ended) return;
		round.timeout = null;
		this.forceMoves(round);
	}

	/** Anyone in the round who hasn't picked a move yet gets a random one. */
	forceMoves(round: Round) {
		for (const p of this.participants()) {
			if (round.held.has(p.slot) || round.open.has(p.slot)) continue;
			p.sendRoom(`|error|Nobody picked a move for ${Math.round(PICK_SECONDS / 60)} minutes, so a random one was used.`);
			const choice = QuizGate.randomMoveChoice(p.request.request) || 'default';
			if (round.results.get(p.slot) !== 'correct') void this.battle.stream.write(`>quizresult ${p.slot} blank`);
			if (!round.speed.has(p.slot)) round.speed.set(p.slot, TIMEOUT_MULT);
			this.hold(p, choice);
		}
	}

	/** A party member chose something on a move request. Always handled here (the choice is held). */
	choose(player: RoomBattlePlayer, choice: string, rqid: number) {
		let round = this.round;
		if (!round || round.done) round = this.startRound();
		if (!round) {
			// no data: behave like a normal battle
			player.request.isWait = true;
			player.request.choice = choice;
			void this.battle.stream.write(`>${player.slot} ${choice}`);
			return;
		}
		if (round.held.has(player.slot) || round.meteor) {
			player.sendRoom(`|error|Your move is locked in for this raid round.`);
			return;
		}
		if (QuizGate.choiceHasMove(choice) && !round.assign.has(player.slot)) this.addLatePlayers(round);
		const open = round.open.get(player.slot);
		if (!QuizGate.choiceHasMove(choice)) {
			// switching out instead of attacking: nothing to answer this round
			if (open) this.closeOpen(player, round, open, 'expired');
			round.assign.delete(player.slot);
			round.skipped?.add(player.slot);
			this.hold(player, choice);
			return;
		}
		if (open) {
			// the question is up: the move waits for the answer (re-picking just changes the move)
			open.choice = choice;
			open.rqid = rqid;
			// their Fullscreen tab gets the new move's multiplier
			if (!open.q.mathcounts) open.onPage = false;
			this.showStatus(round, true);
			return;
		}
		if (round.assign.has(player.slot) && !round.results.has(player.slot)) {
			// move picked: now their part shows, and their clock starts
			this.present(player, round, choice, rqid);
			if (round.open.has(player.slot)) {
				this.showStatus(round, true);
				return;
			}
		}
		this.hold(player, choice);
	}

	closeOpen(player: RoomBattlePlayer, round: Round, pq: PartQuestion, outcome: 'expired') {
		round.open.delete(player.slot);
		this.saveAnswer(pq.userid, pq.q, pq.label, '', 'unanswered', Date.now() - pq.startAt);
		const id = `raidq${round.num}`;
		player.sendRoom(`|uhtmlchange|${id}t|<div></div>`);
		player.sendRoom(`|uhtmlchange|${id}|${renderPartResolved(pq.q, pq.label, '', outcome)}`);
	}

	stopTicker(t: { ticker: NodeJS.Timeout | null }) {
		if (t.ticker) clearInterval(t.ticker);
		t.ticker = null;
	}

	/** Save how a part went (or Team Meteor, which has no reading time: the party already knows the question). */
	saveAnswer(
		userid: string, q: TeamQuestion, label: Label, picked: string, result: QuizAnswers.AnswerResult,
		ms: number, meteor = false
	) {
		if (!userid) return; // a teammate bot
		const bytes = meteor ? 0 : fs.statSync(imagePath(q), { throwIfNoEntry: false })?.size || 0;
		QuizAnswers.saveAnswer({
			userid, qid: q.id, part: label, picked: picked.slice(0, 60), result, ms,
			readMs: meteor ? undefined : QuizAnswers.readMs(bytes), mode: meteor ? 'meteor' : 'raid',
			battle: QuizAnswers.battleId(this.battle.roomid),
		});
	}

	/** typed: the answer text, '' for skip/timeout */
	resolvePart(player: RoomBattlePlayer, typed: string, timedOut = false) {
		const round = this.round;
		const pq = round?.open.get(player.slot);
		if (!round || !pq) return;
		round.open.delete(player.slot);
		const id = `raidq${round.num}`;
		player.sendRoom(`|uhtmlchange|${id}t|<div></div>`);
		const outcome: RaidLogEntry['outcome'] = !typed ? 'blank' : isRight(pq.q, pq.label, typed) ? 'correct' : 'wrong';
		round.results.set(player.slot, outcome);
		const elapsed = Math.min((Date.now() - pq.startAt) / 1000, pq.total);
		round.speed.set(player.slot, outcome === 'correct' ? speedMult(elapsed, pq.total) : outcome === 'blank' ? TIMEOUT_MULT : 0);
		this.log(player).push({ q: pq.q, label: pq.label, picked: typed, outcome });
		const result = outcome === 'correct' ? 'right' : outcome === 'wrong' ? 'wrong' : timedOut ? 'timeout' : 'skip';
		if (player.id === pq.userid) {
			this.saveAnswer(pq.userid, pq.q, pq.label, typed, result, Date.now() - pq.startAt);
		} else { // someone else took over this seat with the question already up
			this.saveAnswer(pq.userid, pq.q, pq.label, '', 'unanswered', Date.now() - pq.startAt);
		}
		player.sendRoom(`|uhtmlchange|${id}|${renderPartResolved(pq.q, pq.label, typed, outcome, !pq.choice)}`);
		if (!pq.choice) {
			// answered before picking a move: the move is locked in when they pick it
			this.showStatus(round, true);
			return;
		}
		let choice = pq.choice;
		const request = player.request;
		if (outcome !== 'correct' && request.rqid === pq.rqid) {
			choice = QuizGate.randomMoveChoice(request.request) || choice;
			// no boost for the boss on a wrong answer: the 0x damage is the penalty
			void this.battle.stream.write(`>quizresult ${player.slot} ${outcome === 'wrong' ? 'wrong none' : timedOut ? 'blank' : 'skip'}`);
		}
		if (this.battle.ended || request.rqid !== pq.rqid || request.isWait !== false) return this.showStatus(round, true);
		this.hold(player, choice);
	}

	hold(player: RoomBattlePlayer, choice: string) {
		const round = this.round!;
		player.request.isWait = true;
		player.request.choice = choice;
		round.held.set(player.slot, choice);
		this.showStatus(round, true);
		this.checkRound();
	}

	/** Everyone who had to choose has a held choice: run Team Meteor (if the question has a D), then send the turn. */
	checkRound() {
		const round = this.round;
		if (!round || round.done || round.meteor) return;
		if (round.bots.size) this.hurryBots(round);
		if (round.open.size || this.participants().length) return;
		const hasD = round.kind === 'parts' && meteorLabel(round.q) !== null;
		if (hasD && !(Config as any).raidnometeor) {
			this.startMeteor(round);
		} else {
			this.finishRound(round, null);
		}
	}

	startMeteor(round: Round) {
		let html;
		try {
			html = renderMeteor(round.q, this.battle.roomid);
		} catch {
			return this.finishRound(round, null);
		}
		const seconds = METEOR_SECONDS;
		const meteor: NonNullable<Round['meteor']> = {
			answers: new Map(),
			answeredAt: new Map(),
			startAt: Date.now(),
			timeout: null,
			ticker: null,
			endAt: Date.now() + seconds * 1000,
			onPage: new Set(),
			blank: new Set(),
		};
		round.meteor = meteor;
		const id = `raidm${round.num}`;
		this.battle.room.add(`|-message|Team Meteor! The party has ${seconds} seconds to answer ` +
			`${meteorWhat(meteorLabel(round.q) ?? 'D')}.`).update();
		for (const p of this.party()) {
			p.sendRoom(`|uhtml|${id}|${html}`);
			p.sendRoom(`|uhtml|${id}t|${QuizGate.renderTimer(seconds, seconds)}`);
		}
		this.refreshFullPage();
		this.startMeteorClock(round, meteor);
	}
	/** Team Meteor's countdown, and the bots' answers to it. */
	startMeteorClock(round: Round, meteor: NonNullable<Round['meteor']>) {
		const id = `raidm${round.num}`;
		const seconds = METEOR_SECONDS;
		meteor.timeout = setTimeout(() => this.finishRound(round, meteor), meteor.endAt - Date.now());
		for (const p of this.party()) {
			if (!p.raidBot || meteor.answers.has(p.slot)) continue;
			setTimeout(() => this.botMeteor(p, round), BOT_METEOR_MS[0] + BOT_METEOR_MS[1] * Math.random());
		}
		meteor.ticker = setInterval(() => {
			if (round.meteor !== meteor || round.done || this.battle.ended) return this.stopTicker(meteor);
			const left = Math.max(0, Math.ceil((meteor.endAt - Date.now()) / 1000));
			for (const p of this.party()) {
				if (meteor.answers.has(p.slot)) continue;
				p.sendRoom(`|uhtmlchange|${id}t|${this.timerFor(p, left, seconds)}`);
				this.updatePageClock(p, left, seconds);
			}
		}, 1000);
	}

	/** A teammate bot's Team Meteor answer: the right one, or '?' for a miss. */
	botMeteor(player: RoomBattlePlayer, round: Round) {
		if (this.round !== round || round.done || !round.meteor || this.battle.ended || this.battle.frozen) return;
		if (round.meteor.answers.has(player.slot)) return;
		const label = meteorLabel(round.q) ?? 'D';
		const right = Math.random() < this.botChance(round.q, label);
		this.answerMeteor(player, right ? answerKey(round.q, label).split('|')[0] : '?');
	}

	answerMeteor(player: RoomBattlePlayer, typed: string) {
		const round = this.round!;
		const meteor = round.meteor!;
		if (meteor.answers.has(player.slot)) {
			player.sendRoom(`|error|You already answered Team Meteor. Waiting for your teammates...`);
			return;
		}
		meteor.answers.set(player.slot, typed);
		meteor.answeredAt.set(player.slot, Date.now());
		const id = `raidm${round.num}`;
		player.sendRoom(`|uhtmlchange|${id}|<div class="infobox">&#9732;&#65039; Answer locked in: <b>${typed ? typed.replace(/</g, '&lt;') : '(skip)'}</b>. Waiting for your teammates...</div>`);
		this.refreshFullPage();
		if (this.party().every(p => meteor.answers.has(p.slot))) return this.finishRound(round, meteor);
		// only bots left to answer: they don't keep anyone waiting
		if (!player.raidBot && this.humans().every(p => meteor.answers.has(p.slot))) {
			for (const p of this.party()) if (p.raidBot) this.botMeteor(p, round);
		}
	}

	finishRound(round: Round, meteor: Round['meteor']) {
		if (round.done || this.battle.ended) return;
		round.done = true;
		if (round.timeout) clearTimeout(round.timeout);
		round.timeout = null;
		this.stopTicker(round);
		this.stopBots(round);
		this.showStatus(round, true);
		let mult = 1;
		let right = 0;
		if (meteor) {
			if (meteor.timeout) clearTimeout(meteor.timeout);
			this.stopTicker(meteor);
			this.lastMeteor = `${round.q.id}:${meteorLabel(round.q) || 'Q'}`;
			const id = `raidm${round.num}`;
			const label = meteorLabel(round.q) ?? 'D';
			for (const p of this.party()) {
				const typed = meteor.answers.get(p.slot);
				const ok = !!typed && isRight(round.q, label, typed);
				if (ok) right++;
				if (p.raidBot) continue;
				this.log(p).push({ q: round.q, label, picked: typed || '', outcome: ok ? 'correct' : typed ? 'wrong' : 'blank' });
				const result = ok ? 'right' : typed ? 'wrong' : typed === '' ? 'skip' : 'timeout';
				const ms = (meteor.answeredAt.get(p.slot) || Date.now()) - meteor.startAt;
				this.saveAnswer(p.id, round.q, label, typed || '', result, ms, true);
				p.sendRoom(`|uhtmlchange|${id}t|<div></div>`);
				p.sendRoom(`|uhtmlchange|${id}|${renderMeteorResolved(round.q, typed, ok)}`);
			}
			mult = METEOR_MULT[Math.min(right, METEOR_MULT.length - 1)];
		}
		const icons: Record<string, string> = { correct: '&#9989;', wrong: '&#10060;', blank: '&#9197;&#65039;' };
		const parts = [...round.assign].map(([slot, { q, label }]) => {
			const p = this.battle[slot as 'p1'];
			const res = round.results.get(slot);
			const what = label || `${q.exam} #${q.num}`;
			return `${esc(p ? p.name : slot)} ${res ? icons[res] : '&#128260;'} (${esc(what)})`;
		});
		if (parts.length) {
			const head = round.kind === 'parts' ? `, ${esc(round.q.exam)} #${round.q.num}` : ``;
			this.battle.room.add(`|html|<div class="infobox"><small>Raid round ${round.num}${head}: ${parts.join(', ')}</small></div>`);
		}
		const speed = [...round.speed].map(([slot, m]) => `${slot}=${m}`).join(' ');
		// only a right answer in time for the top damage has that multiplier
		const fast = round.mode === 'speed' ? [...round.speed].filter(([, m]) => m === SPEED_TIERS[0][1]).map(([slot]) => slot) : [];
		void this.battle.stream.write(`>raidmult ${mult} ${meteor ? right : '-'}${speed ? ` ${speed}` : ''}` +
			`${fast.length ? ` first=${fast.join(',')}` : ''}`);
		for (const [slot, choice] of round.held) {
			const player = this.battle[slot as 'p1'];
			if (player?.request.isWait !== true) continue;
			void this.battle.stream.write(choice === BOT_CHOICE ? `>${BOT_CHOICE} ${slot}` : `>${slot} ${choice}`);
		}
		this.battle.room.update();
	}

	/** The battle timer ran out for this player: skip their question / lock in a random move. Returns true if handled. */
	timeout(player: RoomBattlePlayer): boolean {
		const round = this.round;
		if (round && !round.done && round.open.has(player.slot)) {
			this.resolvePart(player, '', true);
			return true;
		}
		if (!QuizGate.isMoveRequest(player.request.request) || player.request.isWait !== false) return false;
		const choice = QuizGate.randomMoveChoice(player.request.request) || 'default';
		void this.battle.stream.write(`>quizresult ${player.slot} blank`);
		if (!round || round.done) this.startRound();
		if (!this.round) return false;
		if (!this.round.speed.has(player.slot)) this.round.speed.set(player.slot, TIMEOUT_MULT);
		this.hold(player, choice);
		return true;
	}

	/** Every Pokemon this player brought has fainted: no more moves or parts, but Team Meteor is still theirs to answer. */
	isOut(player: RoomBattlePlayer) {
		try {
			const pokemon: { condition: string }[] = JSON.parse(player.request.request).side.pokemon;
			return pokemon.length > 0 && pokemon.every(p => p.condition.endsWith(' fnt'));
		} catch {
			return false;
		}
	}

	/** /answer from a party member: their open part, or Team Meteor. */
	answer(player: RoomBattlePlayer, data: string) {
		const round = this.round;
		// From a button: "/answer <text> <questionId>:<part>"; typed: "/answer <text>"
		let text = data.trim();
		let tag = '';
		const m = /(?:^|\s+)(\S+:[A-DQ])$/.exec(text);
		if (m) {
			tag = m[1];
			text = text.slice(0, m.index).trim();
		}
		const skip = text.toLowerCase() === 'skip';
		if (skip) text = '';
		// the last Team Meteor's card, sent as its time ran out
		if (tag && tag === this.lastMeteor && !(round && !round.done && round.meteor)) {
			player.sendRoom(`|error|Team Meteor's ${METEOR_SECONDS} seconds were already up, so that answer didn't count. ` +
				`The next question shows up here when it's your turn to answer.`);
			return;
		}
		if (!round || round.done) {
			player.sendRoom(this.isOut(player) ? `|error|You're out of Pokémon, so there's no question for you right now. You can still answer the next Team Meteor!` :
				`|error|You don't have a raid question right now. Pick a move first!`);
			return;
		}
		const pq = round.open.get(player.slot);
		if (pq && (!tag || tag === `${pq.q.id}:${pq.label || 'Q'}`)) {
			if (!skip && this.sendBack(player, round, pq, text, !!tag)) return;
			return this.resolvePart(player, text);
		}
		const meteorTag = `${round.q.id}:${meteorLabel(round.q) || 'Q'}`;
		if (tag && !(round.meteor && tag === meteorTag)) {
			player.sendRoom(`|error|That question is already over.${pq ? ` Answer the current one!` : ``}`);
			return;
		}
		if (round.meteor && (!tag || tag === meteorTag)) {
			if (tag && !text && !skip && !round.meteor.answers.has(player.slot)) return this.sendBackMeteor(player, round, round.meteor);
			return this.answerMeteor(player, text);
		}
		if (round.assign.has(player.slot) && !round.results.has(player.slot)) {
			player.sendRoom(`|error|Pick your move first: your raid question shows up once you have.`);
			return;
		}
		player.sendRoom(`|error|You don't have a raid question right now${round.assign.size ? ` (waiting for your teammates)` : ``}.`);
	}

	/**
	 * An empty box, and MATHCOUNTS answers that aren't finished (6/8) or can't be read: the card is redrawn with the reason,
	 * as in Blitz, because the client swaps a submitted form for "Submitted!". The clock keeps running. Returns false for an
	 * answer that can be graded.
	 */
	sendBack(player: RoomBattlePlayer, round: Round, pq: PartQuestion, text: string, fromCard: boolean) {
		const grade = pq.q.mathcounts && QuizGate.gradeTyped(pq.q.mathcounts, text);
		const blank = grade ? grade.result === 'blank' : !text;
		// an empty box from the card is a slip; a plain "/answer" is giving up
		const note = grade?.result === 'retry' ? grade.message! : blank && fromCard ? BLANK_NOTE : '';
		if (!note) return false;
		pq.note = text ? `${text}: ${note}` : note;
		player.sendRoom(`|uhtmlchange|raidq${round.num}|${this.partCard(player, round, pq)}`);
		pq.onPage = false;
		this.refreshFullPage();
		return true;
	}

	/** The same for an empty box on Team Meteor's card. */
	sendBackMeteor(player: RoomBattlePlayer, round: Round, meteor: NonNullable<Round['meteor']>) {
		meteor.blank.add(player.slot);
		player.sendRoom(`|uhtmlchange|raidm${round.num}|${renderMeteor(round.q, this.battle.roomid, BLANK_NOTE)}`);
		meteor.onPage.delete(player.slot);
		this.refreshFullPage();
	}

	/** A new request arrived for this player: anything still open from an older request is stale. */
	onRequest(player: RoomBattlePlayer) {
		const round = this.round;
		// the request is stored right after this call: look once all of this turn's requests are in
		if (!round || round.done) return void setImmediate(() => this.maybeStartRound());
		const pq = round.open.get(player.slot);
		// a question answered early is kept for the move this player is about to pick; one still open from an
		// older request (a stale move) is over
		if (pq?.choice) this.closeOpen(player, round, pq, 'expired');
		// a teammate's request that came in after the round started gets the same question; and e.g. a teammate
		// knocked out of the battle mid-round may make the round complete
		setImmediate(() => {
			if (this.round !== round || this.battle.frozen) return;
			this.addLatePlayers(round);
			this.checkRound();
		});
	}

	/** Undo is not allowed once a raid move is held. Returns true if the undo was refused. */
	refuseUndo(player: RoomBattlePlayer) {
		if (this.round && !this.round.done && this.round.held.has(player.slot)) {
			player.sendRoom(`|error|[Invalid choice] Your move is locked in for this raid round.`);
			return true;
		}
		return false;
	}

	end() {
		const round = this.round;
		if (round) {
			if (round.timeout) clearTimeout(round.timeout);
			this.stopTicker(round);
			this.stopBots(round);
			for (const [slot, pq] of round.open) {
				const p = this.battle[slot as 'p1'];
				this.saveAnswer(pq.userid, pq.q, pq.label, '', 'unanswered', Date.now() - pq.startAt);
				p?.sendRoom(`|uhtmlchange|raidq${round.num}t|<div></div>`);
			}
			round.open.clear();
			if (round.meteor) {
				if (round.meteor.timeout) clearTimeout(round.meteor.timeout);
				this.stopTicker(round.meteor);
			}
			round.done = true;
		}
		for (const p of this.party()) {
			const log = this.logs.get(p.slot);
			if (log?.length) {
				try {
					for (const html of renderReviewMessages(log)) p.sendRoom(`|html|${html}`);
				} catch {}
			}
		}
		// one click to go again with the same party, no re-inviting
		const want = this.party().filter(p => p.id).length;
		if (want) this.battle.room.add(`|uhtml|raidagain|${renderAgain(this.battle.roomid, 0, want, [], this.ownTeams())}`).update();
	}
	/** players brought their own teams, instead of random ones */
	ownTeams() {
		return toID(this.battle.format) === FORMAT_ID;
	}
	/** party members who clicked Raid again */
	againVotes = new Set<ID>();
	/** After the raid: when everyone in the party has asked, start a new raid with the same players and questions. */
	again(user: User): string | null {
		if (!this.battle.ended) return `The raid isn't over yet.`;
		const party = this.party().filter(p => p.id);
		if (!party.some(p => p.id === user.id)) return `Only the raid party can start the next raid.`;
		this.againVotes.add(user.id);
		const want = party.map(p => p.id);
		const ready = want.filter(id => this.againVotes.has(id));
		if (ready.length < want.length) {
			const waiting = party.filter(p => !this.againVotes.has(p.id)).map(p => esc(p.name));
			this.battle.room.add(`|uhtmlchange|raidagain|${renderAgain(this.battle.roomid, ready.length, want.length, waiting,
				this.ownTeams())}`).update();
			return null;
		}
		const host = want.includes(this.host) ? this.host : want[0];
		const lobby: RaidLobby = {
			host, roomid: this.battle.roomid, division: this.division, test: this.test, year: this.year,
			members: [host, ...want.filter(id => id !== host)],
			bots: this.party().map(p => p.raidBot).filter(id => id !== null), mode: this.mode,
		};
		if (this.ownTeams()) {
			// an own-teams raid stays one: everyone keeps the team they brought
			lobby.teams = 'chosen';
			lobby.picked = new Map(party.filter(p => p.raidTeam).map(p => [p.id as ID, { team: p.raidTeam }]));
		}
		if (partySize(lobby) < 3) {
			// someone left: open a lobby with whoever's here, so the host can invite a third
			const home = Rooms.get('lobby');
			if (!home) return `Someone left the raid, and there's no lobby room to find a third player in.`;
			lobby.roomid = home.roomid;
			lobbies.set(host, lobby);
			home.add(`|uhtml|teamraid-${host}|${renderLobby(lobby)}`).update();
			for (const id of lobby.members) sendLobbyCard(lobby, id);
			this.battle.room.add(`|uhtmlchange|raidagain|<div class="infobox">A new raid lobby is open in the Lobby room. ` +
				`Invite a third player with <code>/raid invite [name]</code>.</div>`).update();
			return null;
		}
		const error = startRaid(lobby);
		if (error) return `Couldn't start the next raid: ${error}`;
		this.battle.room.add(`|uhtmlchange|raidagain|<div class="infobox">&#9876;&#65039; The next raid has started!</div>`).update();
		return null;
	}
	review(player: RoomBattlePlayer) {
		for (const html of renderReviewMessages(this.logs.get(player.slot) || [])) player.sendRoom(`|html|${html}`);
	}
	/** /quizsolution: a question this player already answered in this raid, with its worked solution. */
	solution(player: RoomBattlePlayer, id: string): boolean {
		const entry = (this.logs.get(player.slot) || []).find(e => e.q.id === id);
		if (!entry) return false;
		player.sendRoom(`|html|${renderSolution(entry.q)}`);
		return true;
	}
}

// ---- lobbies: /raid new, /raid join ------------------------------------------------------

export interface RaidLobby {
	host: ID;
	roomid: RoomID;
	division: string;
	/** competition ('' = any) */
	test: string;
	/** year (0 = any) */
	year?: number;
	members: ID[];
	/** teammate bots taking a seat */
	bots?: RaidBots.RaidBotId[];
	/** invited, not joined yet (shown on the card) */
	invited?: ID[];
	/** members who have the "Invite from active" list open: their copy of the card shows it */
	inviteOpen?: Set<ID>;
	/** random teams (the default), or each player picks their own */
	teams?: TeamMode;
	mode?: GameMode;
	/** chosen teams: the validated team of each member who has picked one */
	picked?: Map<ID, PickedTeam>;
	/** chosen teams: members whose client has the team window open */
	picking?: Set<ID>;
}
export interface PickedTeam {
	team: string;
	/** "Don't allow spectators" in the team window */
	hidden?: boolean;
	inviteOnly?: boolean;
}
export const lobbies = new Map<ID, RaidLobby>();
/** Set by the /amchome card, which shows whether you're in a lobby: called for each player whose lobby changed. */
export const lobbyEvents: { onChange: ((userid: ID) => void) | null } = { onChange: null };

/** Seats taken: people and teammate bots. */
export function partySize(lobby: RaidLobby) {
	return lobby.members.length + (lobby.bots?.length || 0);
}

export function findLobby(userid: ID) {
	for (const lobby of lobbies.values()) if (lobby.members.includes(userid)) return lobby;
	return null;
}

// ---- chosen teams: each player picks theirs in the client's own team window --------------

/**
 * The server sends each player a challenge in the own-teams format from "Team Raid" (see team-picker.ts). The accept
 * button sends the team, then "/accept teamraid" (see /accept, which hands it to /raid useteam).
 */
export const PICKER_NAME = 'Team Raid';
export const PICKER_ID = 'teamraid';

/** Open (or redraw) the team window for a member of a chosen-teams lobby. */
export function openTeamPicker(lobby: RaidLobby, userid: ID) {
	const user = Users.get(userid);
	if (!user) return;
	(lobby.picking ||= new Set()).add(userid);
	const host = (Users.get(lobby.host)?.name || lobby.host).replace(/\|/g, '');
	const whose = lobby.host === userid ? 'your raid' : `${host}'s raid`;
	const message = `Pick your team for ${whose}: ${OWN_TEAM_RULES}.`;
	TeamPicker.sendWindow(user, PICKER_NAME, ` ${FORMAT_ID}|${FORMAT_ID}|${message}|Use this team|Not now`);
}
/** Close the team window, if it's open: an update to someone without one would only pop up an empty PM. */
export function closeTeamPicker(lobby: RaidLobby, userid: ID) {
	if (!lobby.picking?.delete(userid)) return;
	const user = Users.get(userid);
	if (user) TeamPicker.sendWindow(user, PICKER_NAME, '');
}
/** Someone left the lobby: their team goes with them. */
export function removeMember(lobby: RaidLobby, userid: ID) {
	lobby.members = lobby.members.filter(id => id !== userid);
	lobby.picked?.delete(userid);
	closeTeamPicker(lobby, userid);
	lobbyEvents.onChange?.(userid);
}
/** Switch an open lobby between random and chosen teams. Teams already picked are kept, in case it's switched back. */
export function setLobbyTeams(lobby: RaidLobby, mode: TeamMode) {
	if ((lobby.teams || 'random') === mode) return;
	lobby.teams = mode;
	for (const id of lobby.members) {
		if (mode === 'random') closeTeamPicker(lobby, id);
		else if (!lobby.picked?.has(id)) openTeamPicker(lobby, id);
	}
}
/** Three players in, and with chosen teams, everyone has picked. */
export function lobbyReady(lobby: RaidLobby) {
	return partySize(lobby) >= 3 &&
		(lobby.teams !== 'chosen' || lobby.members.every(id => lobby.picked?.has(id)));
}
/** Start the raid if the lobby is ready, and redraw its card either way. Returns what went wrong, if anything. */
export function startIfReady(lobby: RaidLobby): string | null {
	if (!lobbyReady(lobby)) {
		updateLobbyCard(lobby);
		return null;
	}
	const error = startRaid(lobby);
	if (error) {
		// free the slots of players who went offline, so the host can invite someone else
		for (const id of lobby.members) {
			if (id !== lobby.host && !Users.get(id)?.connected) removeMember(lobby, id);
		}
	}
	updateLobbyCard(lobby, error ? '' : `started!`);
	return error;
}

// ---- "Invite from active": who's online, and whether they're free ------------------------

export interface ActivePlayer {
	id: ID;
	name: string;
	/** Free, In a battle, In a raid, Away... */
	label: string;
	color: string;
	canInvite: boolean;
	/** list order: free players first */
	rank: number;
}
const GREEN = '#2e7d32', ORANGE = '#b45309', BLUE = '#2f6fd6', GRAY = '#6b7280';
/** Longest list shown; past this, typing the name is quicker. */
const ACTIVE_MAX = 40;

function activeStatus(target: User, viewer: User | null, invited: readonly ID[], for1v1 = false) {
	if (invited.includes(target.id)) return { label: 'Invited', color: BLUE, canInvite: false, rank: 5 };
	// joining a second lobby is refused, so an invite to a raid would only fail
	if (findLobby(target.id)) return { label: 'In a raid lobby', color: ORANGE, canInvite: for1v1, rank: 4 };
	if (target.settings.blockChallenges && !viewer?.can('bypassblocks', target)) {
		return { label: 'Not taking invites', color: GRAY, canInvite: false, rank: 6 };
	}
	const battles = [...target.games].map(roomid => Rooms.get(roomid)?.battle)
		.filter(battle => battle && !battle.ended && battle.playerTable[target.id]);
	if (battles.some(battle => battle!.raid)) return { label: 'In a raid', color: ORANGE, canInvite: true, rank: 3 };
	if (battles.length) return { label: 'In a battle', color: ORANGE, canInvite: true, rank: 2 };
	if (target.statusType === 'busy') return { label: 'Busy', color: GRAY, canInvite: true, rank: 1 };
	if (target.statusType === 'idle') return { label: 'Away', color: GRAY, canInvite: true, rank: 1 };
	return { label: 'Free', color: GREEN, canInvite: true, rank: 0 };
}
/** Everyone online with a name, except the people already in this raid; free players first, then by name. */
export function activePlayers(
	viewerid: ID, members: readonly ID[], invited: readonly ID[] = [], for1v1 = false
): ActivePlayer[] {
	const viewer = Users.get(viewerid);
	const list: ActivePlayer[] = [];
	for (const user of Users.users.values()) {
		if (!user.connected || !user.named || user.id === viewerid || members.includes(user.id)) continue;
		list.push({ id: user.id, name: user.name, ...activeStatus(user, viewer, invited, for1v1) });
	}
	return list.sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1));
}

/**
 * The "Invite from active" dropdown. Unlike the other menus it's opened by the server (toggleCmd), so the list and
 * the labels are fresh each time, and only the person who opened it sees it.
 */
export function renderActiveMenu(opts: {
	open: boolean, viewer: ID, members: readonly ID[], invited?: readonly ID[],
	toggleCmd: string, refreshCmd: string, inviteCmd: (id: ID) => string,
	/** for the button that opens the list */
	style?: string,
	/** the invite is a 1v1 challenge, not a seat in a raid */
	for1v1?: boolean,
	/** the Invite button's attributes, when it doesn't just send inviteCmd */
	inviteAttributes?: (id: ID) => string,
}) {
	const toggle = `<button class="button" name="send" value="${esc(opts.toggleCmd)}"${opts.style ? ` style="${opts.style}"` : ''}>` +
		`<b>Invite from active</b> ${opts.open ? '&#9652;' : '&#9662;'}</button>`;
	if (!opts.open) return `<div style="margin:4px 0">${toggle}</div>`;
	const refresh = ` <button class="button" name="send" value="${esc(opts.refreshCmd)}">Refresh</button>`;
	const players = activePlayers(opts.viewer, opts.members, opts.invited, opts.for1v1);
	const inviteButton = (id: ID) => `<button class="button" ` +
		`${opts.inviteAttributes?.(id) || `name="send" value="${esc(opts.inviteCmd(id))}"`}>Invite</button>`;
	const rows = players.slice(0, ACTIVE_MAX).map(p =>
		`<tr><td style="padding:2px 8px 2px 0"><b>${esc(p.name)}</b></td>` +
		`<td style="padding:2px 8px 2px 0"><span style="background:${p.color};color:#fff;border-radius:8px;padding:1px 7px;` +
		`font-size:8pt;white-space:nowrap">${p.label}</span></td>` +
		`<td style="padding:2px 0">${p.canInvite ? inviteButton(p.id) : ``}</td></tr>`);
	const more = players.length - rows.length;
	const list = rows.length ? `<table style="border-collapse:collapse">${rows.join('')}</table>` :
		`<small>Nobody else is online right now.</small>`;
	return `<div style="margin:4px 0">${toggle}${refresh}` +
		`<div style="max-height:180px;overflow-y:auto;max-width:420px;padding:4px 0">${list}` +
		`${more > 0 ? `<small>and ${more} more: type their name to invite them.</small>` : ``}</div></div>`;
}

/** Redraw a lobby's card for the room, then the members' own copies, which have the invite menu. */
export function updateLobbyCard(lobby: RaidLobby, closed = '') {
	const room = Rooms.get(lobby.roomid);
	if (!room) return;
	room.add(`|uhtmlchange|teamraid-${lobby.host}|${renderLobby(lobby, closed)}`).update();
	for (const id of lobby.members) {
		if (closed) lobbyEvents.onChange?.(id);
		else sendLobbyCard(lobby, id);
	}
}
/** A member's own copy of the card: only people in the raid get the "Invite from active" menu. */
export function sendLobbyCard(lobby: RaidLobby, userid: ID, repost = false) {
	lobbyEvents.onChange?.(userid);
	const room = Rooms.get(lobby.roomid);
	// uhtml moves the card to the bottom of the chat, uhtmlchange redraws it where it is
	const type = repost ? 'uhtml' : 'uhtmlchange';
	if (room) Users.get(userid)?.sendTo(room, `|${type}|teamraid-${lobby.host}|${renderLobby(lobby, '', userid)}`);
}

/** Buttons for a choice, with the current one in blue; each sends `cmd value`. */
function renderToggle(options: [value: string, label: string][], current: string, cmd: string) {
	return options.map(([value, label]) => {
		const active = current === value;
		return `<button class="button" name="send" value="${esc(`${cmd} ${value}`)}"` +
			`${active ? ' style="background:#2f6fd6;color:#fff;text-shadow:none;border-color:#1f4f9e;font-weight:bold"' : ''}>` +
			`${active ? '&#10003; ' : ''}${label}</button>`;
	}).join(' ');
}

/** The Random / Chosen buttons; each sends `cmd random` or `cmd chosen`. */
export function renderTeamToggle(current: TeamMode | undefined, cmd: string) {
	return renderToggle([['random', 'Random teams'], ['chosen', 'Chosen teams']], current || 'random', cmd);
}
/** The game mode row of a raid's card: buttons for the host, the name for everyone else. */
export function renderGameMode(mode: GameMode | undefined, canChange: boolean, roomid = '') {
	const current = mode || 'standard';
	const cmd = `${roomid ? `/msgroom ${roomid},` : ''}/raid mode`;
	const value = canChange ? renderToggle(Object.entries(GAME_MODES), current, cmd) : `<b>${GAME_MODES[current]}</b>`;
	const note = `<small>(${canChange ? `${GAME_MODES.speed}: ` : ``}a right answer in time for 2x damage also gets +1 priority)</small>`;
	return `<div style="margin:4px 0">Game mode: ${value}${canChange || current === 'speed' ? ` ${note}` : ``}</div>`;
}

/** Add and Remove buttons for the teammate bots. `prefix` sends them to a battle room, where bots can only be added. */
export function renderBotButtons(joined: readonly RaidBots.RaidBotId[], prefix = '', addOnly = false) {
	return RaidBots.BOT_IDS.filter(id => !addOnly || !joined.includes(id)).map(id => {
		const { name, icon } = RaidBots.RAID_BOTS[id];
		const here = joined.includes(id);
		return `<button class="button" name="send" value="${esc(`${prefix}/raid ${here ? 'removebot' : 'addbot'} ${name}`)}">` +
			`${icon} ${here ? 'Remove' : 'Add'} ${name}</button>`;
	}).join(' ');
}

/** ", 2x time", if the host has a time of their own: it's for the whole party */
function lobbyTime(lobby: RaidLobby) {
	const clock = QuizTime.getClock(lobby.host);
	return clock ? `, ${QuizTime.clockName(clock)}` : ``;
}
export function renderLobby(lobby: RaidLobby, closed = '', viewer: ID = '') {
	const names = lobby.members.map(id => Users.get(id)?.name || id).map(n => n.replace(/</g, '&lt;'));
	const chosen = lobby.teams === 'chosen';
	const players = !chosen ? `<b>${names.join(', ')}</b>` : names.map((name, i) => `<b>${name}</b> <small>` +
		`${lobby.picked?.has(lobby.members[i]) ? '(&#10003; team ready)' : '(picking a team)'}</small>`).join(', ');
	const bots = (lobby.bots || []).map(id => `, <b>${RaidBots.RAID_BOTS[id].name}</b> <small>(bot)</small>`).join('');
	const viewerIn = lobby.members.includes(viewer);
	const div = esc(filterName(lobby.division, lobby.test, lobby.year));
	if (closed) {
		return `<div class="infobox">&#9876;&#65039; Team Raid (${div}) by ${names[0] || lobby.host}: ${closed}</div>`;
	}
	let teamsRow = `<b>${chosen ? 'Chosen' : 'Random'}</b>`;
	if (viewerIn && viewer === lobby.host) teamsRow = renderTeamToggle(lobby.teams, '/raid teams');
	if (chosen && viewerIn) {
		teamsRow += ` <button class="button" name="send" value="/raid team">` +
			`${lobby.picked?.has(viewer) ? 'Change my team' : '<b>Pick my team</b>'}</button>`;
	} else if (chosen) {
		teamsRow += ` <small>(bring your own: ${OWN_TEAM_RULES})</small>`;
	}
	let botsRow = '';
	if (viewerIn && viewer === lobby.host) {
		botsRow = `<div style="margin:4px 0">Teammate bots: ${renderBotButtons(lobby.bots || [])} ` +
			`<small>(as good at math as your party's average rating)</small></div>`;
	}
	return `<div class="infobox"><b>&#9876;&#65039; Team Raid</b> <small>${esc(setName(lobby.division, lobby.test, lobby.year))} questions${lobbyTime(lobby)}</small><br />` +
		`3 players vs. a raid boss. Players (${partySize(lobby)}/3): ${players}${bots}` +
		`${lobby.invited?.length ? ` <small>(invited: ${lobby.invited.map(id => esc(Users.get(id)?.name || id)).join(', ')})</small>` : ``}<br />` +
		`${renderFilterMenus(lobby.division, lobby.test, lobby.year)}<small>(only ${names[0] || lobby.host} can change these; ` +
		`click a menu, then an option)</small><br />` +
		`<div style="margin:4px 0">Teams: ${teamsRow}</div>` +
		renderGameMode(lobby.mode, viewerIn && viewer === lobby.host) +
		botsRow +
		`<button class="button" name="send" value="/raid join ${lobby.host}">Join</button> ` +
		`<button class="button" name="send" value="/raid leave">Leave</button>` +
		(!viewerIn ? '' : renderActiveMenu({
			open: !!lobby.inviteOpen?.has(viewer),
			viewer, members: lobby.members, invited: lobby.invited,
			toggleCmd: `/raid active ${lobby.host}`, refreshCmd: `/raid active ${lobby.host}, refresh`,
			inviteCmd: id => `/raid invite ${id}`,
		})) +
		`<form data-submitsend="/raid invite {username}" style="margin-top:4px">` +
		`<input name="username" class="textbox" placeholder="Names, comma separated" /> ` +
		`<button class="button" type="submit">Invite</button></form></div>`;
}

/**
 * One click-to-pick menu: a collapsed button showing the current pick; open it and click an option, and it is set at
 * once (no Set button). The official client doesn't run scripts, so a <select> can't apply itself on change, and a
 * submitted form turns into "Submitted!" until the card is redrawn: buttons inside <details> have neither problem.
 */
function picker(label: string, options: [string, string][], current: string, command: (value: string) => string) {
	const now = options.find(([v]) => v === current)?.[1] || current;
	const buttons = options.map(([v, t]) => v === current ?
		`<button class="button disabled" style="margin:1px;font-weight:bold" disabled>${esc(t)}</button>` :
		`<button class="button" style="margin:1px" name="send" value="${esc(command(v))}">${esc(t)}</button>`);
	return `<details style="display:inline-block;vertical-align:top;margin:2px 6px 2px 0">` +
		`<summary class="button" style="display:inline-block;cursor:pointer"><small>${label}:</small> <b>${esc(now)}</b> &#9662;</summary>` +
		`<div style="margin-top:8px;max-height:160px;overflow-y:auto;max-width:420px;padding:3px 0">${buttons.join('')}</div></details>`;
}
/**
 * The raid's division, competition and year as click-to-pick menus: each click sends /raid set with the other two
 * picks unchanged, and the card is redrawn with the new pick. /raid set checks the combination.
 */
export function renderFilterMenus(division: string, test: string, year = 0, roomid = '') {
	let divs: string[] = [];
	let comps: string[] = [];
	let yrs: number[] = [];
	try {
		divs = divisions();
		// every competition and year in the division, so a pick isn't limited by the old competition
		comps = tests(division);
		yrs = years(division);
	} catch {}
	const umbrella = ['Regional', 'Invitational'].filter(t => comps.some(c => c.endsWith(' ' + t)));
	const divOptions: [string, string][] = [['any', 'All FAMAT divisions'], ...divs.map(d => [d, d] as [string, string])];
	// keep the current pick in the list even if this division has none of it, so the menus show what was set
	if (test && !umbrella.includes(test) && !comps.includes(test)) comps.push(test);
	if (year && !yrs.includes(year)) yrs.push(year);
	const testOptions: [string, string][] = [['any', 'Any competition'],
		...umbrella.map(t => [t, `All ${t}s`] as [string, string]), ...comps.map(t => [t, t] as [string, string])];
	if (/^(Regional|Invitational)$/.test(test) && !umbrella.includes(test)) testOptions.push([test, `All ${test}s`]);
	const yearOptions: [string, string][] = [['any', 'Any year'], ...yrs.map(y => [`${y}`, `${y}`] as [string, string])];
	const d = division || 'any', t = test || 'any', y = year ? `${year}` : 'any';
	const cmd = (args: string) => `${roomid ? `/msgroom ${roomid},` : ''}/raid set ${args}`;
	return `<div style="margin:4px 0">` +
		picker('Division', divOptions, d, v => cmd(`${v}|${t}|${y}`)) +
		picker('Competition', testOptions, t, v => cmd(`${d}|${v}|${y}`)) +
		picker('Year', yearOptions, y, v => cmd(`${d}|${t}|${v}`)) + `</div>`;
}
/**
 * Make a division/competition/year pick fit the Team data: a competition the division doesn't have, or a year that
 * competition doesn't have, goes back to "any", and notes say so (instead of the pick silently not sticking).
 */
export function fitFilter(division: string, test: string, year: number, keep = false) {
	const notes: string[] = [];
	// moving between FAMAT and MATHCOUNTS: the other contest's competitions mean nothing here
	const known = division === MATHCOUNTS ? MATHCOUNTS_LEVELS : [...QuizGate.FAMAT_TESTS, 'Regional', 'Invitational'];
	if (test && !known.includes(test)) {
		notes.push(`${division === MATHCOUNTS ? MATHCOUNTS : 'FAMAT'} has no ${test} competition, so it went back to any.`);
		test = '';
	}
	if (test && !questionCount(division, test)) {
		const comp = filterName('', test).split(', ')[1];
		notes.push(keep ?
			`${division || 'No division'} has no ${comp} Team questions yet, so rounds will come from all of ${division || 'every division'}.` :
			`${division || 'No division'} has no ${comp} Team questions, so the competition went back to any.`);
		if (!keep) test = '';
	}
	if (year && !questionCount(division, test, year)) {
		const have = years(division, test);
		const also = have.length ? ` (years that have them: ${have.join(', ')})` : ``;
		notes.push(keep ?
			`There are no ${filterName(division, test)} Team questions from ${year}${also}, so rounds will use any year.` :
			`There are no ${filterName(division, test)} Team questions from ${year}, so the year went back to any${also}.`);
		if (!keep) year = 0;
	}
	return { division, test, year, notes };
}

/** The card at the end of a raid: Raid again with the same party. */
export function renderAgain(roomid: string, ready: number, total: number, waiting: string[], sameTeams = false) {
	const wait = waiting.length ? `, waiting on ${waiting.join(', ')}` : ``;
	const status = ready ? ` <small>(${ready}/${total} ready${wait})</small>` : ``;
	return `<div class="infobox"><b>&#9876;&#65039; Raid again with the same party?</b> ` +
		`<button class="button" name="send" value="/msgroom ${roomid},/raid again"><b>Raid again</b></button>${status}<br />` +
		`<small>The next raid starts when everyone has clicked. Same questions setting, ${sameTeams ? 'same teams, new boss' : 'new boss and teams'}.</small></div>`;
}

/** The PM a lobby invite sends: who's in, and a Join button. */
export function renderInvite(lobby: RaidLobby, from: string) {
	const names = lobby.members.map(id => esc(Users.get(id)?.name || id));
	const bots = (lobby.bots || []).map(id => `${RaidBots.RAID_BOTS[id].name} (bot)`);
	return `<div class="infobox"><b>&#9876;&#65039; ${esc(from)} invited you to a Team Raid</b> ` +
		`<small>${esc(setName(lobby.division, lobby.test, lobby.year))} questions${lobbyTime(lobby)}, ` +
		`${lobby.teams === 'chosen' ? `your own team (${OWN_TEAM_RULES})` : `random teams`}` +
		`${lobby.mode === 'speed' ? `, ${GAME_MODES.speed}` : ``}</small><br />` +
		`Players (${partySize(lobby)}/3): ${[...names, ...bots].join(', ')}<br />` +
		`<button class="button" name="send" value="/raid join ${lobby.host}"><b>Join</b></button> ` +
		`<button class="button" name="send" value="/raid decline ${lobby.host}">Can't now</button></div>`;
}

export type BossKind = 'legendary' | 'tera' | 'mega' | 'dynamax' | 'eternamax';
export const BOSS_KINDS: [BossKind, number][] = [
	['legendary', 35], ['tera', 25], ['mega', 20], ['dynamax', 12], ['eternamax', 8],
];
function pick<T>(list: T[], rng: () => number): T {
	return list[Math.floor(rng() * list.length)];
}
/**
 * A random boss at level 100: a legendary, a Terastallizing Pokemon, a Mega, a "Dynamax" Pokemon
 * (the format doubles its HP; Gen 9 has no Max Moves) or Eternamax Eternatus.
 * Moves come from the Gen 9 Random Battle sets.
 */
export function makeBoss(kind?: BossKind, rng: () => number = Math.random): string {
	if (!kind) {
		let roll = rng() * BOSS_KINDS.reduce((sum, [, w]) => sum + w, 0);
		kind = BOSS_KINDS.find(([, w]) => (roll -= w) < 0)?.[0] || 'legendary';
	}
	const gen: any = Teams.getGenerator(RANDOM_FORMAT_ID);
	const ids = Object.keys(gen.randomSets as object);
	const species = ids.map(id => Dex.species.get(id)).filter(sp => sp.exists);
	const bst = (sp: Species) => Object.values(sp.baseStats).reduce((a, b) => a + b, 0);
	let base: Species;
	let forme: Species | null = null;
	if (kind === 'eternamax' && ids.includes('eternatus')) {
		base = Dex.species.get('eternatus');
		forme = Dex.species.get('eternatuseternamax');
	} else if (kind === 'mega') {
		const megas = Dex.species.all()
			.filter(sp => (sp.isMega || sp.forme === 'Primal') && ids.includes(toID(sp.baseSpecies)));
		forme = pick(megas, rng);
		base = Dex.species.get(forme.baseSpecies);
	} else if (kind === 'legendary' || kind === 'eternamax') {
		kind = 'legendary';
		const legendTags = ['Restricted Legendary', 'Sub-Legendary', 'Mythical'];
		base = pick(species.filter(sp => sp.tags.some(t => legendTags.includes(t))), rng);
	} else {
		base = pick(species.filter(sp => bst(sp) >= 480), rng);
	}
	const set: PokemonSet = gen.randomSet(base, {}, false, false);
	set.level = 100;
	if (forme) {
		set.species = forme.name;
		set.ability = forme.abilities[0];
		if (set.item && Dex.items.get(set.item).megaStone) set.item = 'Leftovers';
	}
	// the battle tells the kinds apart by these two (see isTeraBoss and isDynamaxBoss in sim/raid-boss-ai.ts)
	set.gigantamax = kind === 'dynamax';
	if (kind !== 'tera') delete set.teraType;
	set.species ||= base.name;
	set.name = BOSS_NICKNAME;
	return Teams.pack([set]);
}
/** random party teams come from the Gen 9 Random Doubles sets, which cover the Doubles Ubers pool */
export const PARTY_TEAM_FORMAT_ID = 'gen9randomdoublesbattle';
/** at most this many Restricted Legendaries (Koraidon, Calyrex-Shadow, Zacian...) per party team */
export const PARTY_RESTRICTED_LIMIT = 1;
/**
 * A random 3-Pokemon party team from the Gen 9 Doubles Ubers pool: Doubles Random Battle sets,
 * no repeated species, and only one Restricted Legendary.
 */
export function makePartyTeam(rng: () => number = Math.random): string {
	const gen: any = Teams.getGenerator(PARTY_TEAM_FORMAT_ID);
	const doublesUbers = Dex.formats.getRuleTable(Dex.formats.get('gen9doublesubers'));
	const pool = Object.keys(gen.randomDoublesSets as object)
		.map(id => Dex.species.get(id))
		.filter(sp => sp.exists && !doublesUbers.isBannedSpecies(sp));
	const isRestricted = (sp: Species) => sp.tags.includes('Restricted Legendary');
	const team: PokemonSet[] = [];
	const used = new Set<string>();
	let restricted = 0;
	const teamDetails = {};
	while (team.length < PARTY_TEAM_SIZE) {
		const options = pool.filter(sp => !used.has(sp.baseSpecies) &&
			(!isRestricted(sp) || restricted < PARTY_RESTRICTED_LIMIT));
		if (!options.length) break;
		const species = pick(options, rng);
		used.add(species.baseSpecies);
		if (isRestricted(species)) restricted++;
		team.push(gen.randomSet(species, teamDetails, !team.length, true));
	}
	return Teams.pack(team);
}

export function startRaid(lobby: RaidLobby) {
	const users = lobby.members.map(id => Users.get(id));
	const missing = lobby.members.filter((id, i) => !users[i]?.connected);
	if (missing.length) return `${missing.join(', ')} went offline.`;
	const chosen = lobby.teams === 'chosen';
	if (chosen && !lobbyReady(lobby)) return `Not everyone has picked a team.`;
	for (const id of lobby.members) closeTeamPicker(lobby, id);
	const open = lobbies.get(lobby.host) === lobby;
	lobbies.delete(lobby.host);
	const boss = makeBoss();
	const room = Rooms.createBattle({
		format: chosen ? FORMAT_ID : RANDOM_FORMAT_ID,
		players: users.map(user => ({
			user: user!, ...(chosen ? lobby.picked!.get(user!.id)! : { team: makePartyTeam() }),
		})),
		raidBots: (lobby.bots || []).map(id => RaidBots.makeBotEntry(id, boss)),
		raidBoss: { name: BOSS_NAME, team: boss },
		raidDivision: lobby.division,
		raidTest: lobby.test,
		raidYear: lobby.year || 0,
		raidMode: lobby.mode || 'standard',
		challengeType: 'challenge',
		rated: 0,
	} as any);
	if (room) return null;
	if (open) lobbies.set(lobby.host, lobby);
	return `The server couldn't start the battle.`;
}
