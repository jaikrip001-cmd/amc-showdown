import * as fs from 'fs';
import * as path from 'path';
import * as TypedAnswers from './typed-answers';
import type { MissMode } from './quiz-miss';
import type { SkillTier } from './quiz-skills';

/**
 * Quiz Gate (AMC edition)
 *
 * Every time a player picks a move, they must answer a real AMC 8/10/12 problem first.
 *  - Correct: the move they picked goes through.
 *  - Wrong:   the move is replaced with a random legal one (or weakened, if the player picked that: see quiz-miss), and the OPPONENT
 *             gets a random +1 to Atk/Def/SpA/SpD.
 *  - Blank (/skip, empty /answer) or timeout: random legal move, no boost.
 * Switching (outside Team Raid) needs an easy problem from the same setting: right = switch, anything else = stay in
 * and use a random legal move, no boost. Replacing a fainted Pokemon and switches from moves like U-turn are free.
 *
 * Problems are images (so math/diagrams are exactly as published) in data/amc/:
 *   problems.idx  (JSON) {problems: [{ id, level, exam, year, num, ans, sol }]   ans = accepted letter(s), sol = AoPS solution link }]}
 *   images/<id>.png
 * Each player picks a difficulty with /quizlevel 8|10|12|mix, and gets a review (with solution links) after the battle.
 *
 * FAMAT mode (/quizlevel famat) uses FAMAT Individual test problems instead, from data/famat/ (same layout; entries
 * also carry contest: 'famat', division, round, of). Players narrow it with /famatdivision and /famattest.
 *
 * /quizyear narrows any of these (and Blitz) to one competition year or a range. It has no button.
 *
 * MATHCOUNTS Target (/quizlevel target) uses the Target rounds from data/mathcounts/, with typed answers. The Team
 * rounds are Team Raid's (see team-raid).
 *
 * AIME (/quizlevel aime) uses only #1 to #5 of each AIME in battles, from data/aime/, with typed answers (whole numbers
 * from 0 to 999). The later ones take too long for a turn; Study mode has all of them, with no clock.
 *
 * MATHCOUNTS Blitz (the [Gen 9] MATHCOUNTS Blitz format) has its own problems: MATHCOUNTS Sprint and Countdown, from
 * data/mathcounts/, which no other format uses. Answers are typed (see typed-answers) and every problem gets BLITZ_SECONDS.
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
/** FAMAT Individual: 30 questions in 60 minutes, later ones harder. Same idea, spread over the test's length. */
export const FAMAT_TIME_RANGE: [number, number] = [45, 150];

export const BLITZ_FORMAT_ID = 'gen9mathcountsblitz';
/** Blitz with your own team */
export const BLITZ_CHOSEN_FORMAT_ID = 'gen9mathcountsblitzchosenteams';
/** Any other format is a Blitz one with this rule: `/challenge name, gen9ubers@@@MATHCOUNTS Blitz Mod` */
export const BLITZ_RULE = 'MATHCOUNTS Blitz Mod';
export function isBlitzFormat(formatid: string) {
	if (formatid === BLITZ_FORMAT_ID || formatid === BLITZ_CHOSEN_FORMAT_ID) return true;
	return formatid.includes('@@@') && Dex.formats.getRuleTable(Dex.formats.get(formatid)).has(toID(BLITZ_RULE));
}
/** The clock of the two Blitz formats (config/formats.ts), for the others. It replaces the format's own, like VGC's. */
export const BLITZ_TIMER = { starting: 120, addPerTurn: 30, maxPerTurn: 35, maxFirstTurn: 90, timeoutAutoChoose: true };
/** Blitz: every problem gets the time of a real Countdown round */
export const BLITZ_SECONDS = 45;
/**
 * MATHCOUNTS Target: the real round gives 6 minutes for each pair of problems. #1 to #8, on the same scale as the others,
 * so the last ones get Showdown's 150s ladder turn cap.
 */
export const TARGET_TIME_RANGE: [number, number] = [90, 150];
/** AIME: the battle problems, #1 to AIME_BATTLE_LAST. The real test gives 12 minutes each, but these are the easiest ones. */
export const AIME_BATTLE_LAST = 5;
export const AIME_TIME_RANGE: [number, number] = [180, 240];
/** Seconds for this problem: scales with exam level and problem number, rounded to 5s. `scale` is a host multiplier. */
export function secondsFor(q: QuizQuestion, scale = 1): number {
	const target = isTarget(q);
	if (q.contest === 'mathcounts' && !target) return BLITZ_SECONDS;
	const famat = q.contest === 'famat';
	const aime = q.contest === 'aime';
	const [lo, hi] = target ? TARGET_TIME_RANGE : aime ? AIME_TIME_RANGE : famat ? FAMAT_TIME_RANGE :
		TIME_RANGES[q.level] || [QUIZ_SECONDS, QUIZ_SECONDS];
	const last = target ? 8 : aime ? AIME_BATTLE_LAST : famat ? q.of || 30 : 25;
	const t = Math.min(Math.max((q.num - 1) / (last - 1), 0), 1);
	const secs = (lo + (hi - lo) * t) * (scale > 0 ? scale : 1);
	return Math.max(10, Math.round(secs / 5) * 5);
}
export const BOOST_STATS = ['atk', 'def', 'spa', 'spd'] as const;
export type BoostStat = typeof BOOST_STATS[number];
export const STAT_NAMES: Record<BoostStat, string> = {
	atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def',
};
export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export type Level = '8' | '10' | '12' | 'mix' | 'famat' | 'target' | 'aime';
export const LEVELS: Level[] = ['8', '10', '12', 'mix', 'famat', 'target', 'aime'];

export interface QuizQuestion {
	/** permanent question ID, e.g. "amc10a-2020-05" (see questionId); anything saved about a question uses this */
	id: string;
	/** picture name in images/, without .png: the id in problems.idx, e.g. "10-2020AMC10A-05" */
	file?: string;
	/** current difficulty, higher = harder; can change, so it isn't part of the ID. Missing = not rated yet (FAMAT) */
	difficulty?: number;
	/**
	 * where the starting difficulty came from, which says how sure it is (see quiz-ratings): 'results' = real students'
	 * scores on it, 'same test' = from results on other problems of its test, 'estimate' = a guess, 'position' = its
	 * number on the test (AMC and AIME). Missing = not rated yet.
	 */
	difficultyFrom?: DifficultyFrom;
	level: number;
	exam: string;
	year: number;
	num: number;
	/** accepted answer letter(s); almost always one, e.g. "C" (or "DE" when two were accepted) */
	ans: string;
	/** link to the worked solutions on the AoPS Wiki ('' when there is none, as for FAMAT) */
	sol: string;
	/** 'famat' for FAMAT problems; AMC problems leave it out */
	contest?: 'amc' | 'famat' | 'mathcounts' | 'aime';
	/** the answer is typed instead of picked from A-E: `ans` is then the whole answer, like "3/4" (see typed-answers) */
	typed?: boolean;
	/** typed answers: what the answer is in, like "cm^2" or "$" ('' = nothing) */
	unit?: string;
	/** typed answers: others that count too, but aren't shown as the answer */
	accept?: string[];
	/** MATHCOUNTS: path of the worked solution's picture in the data folder, if it has one */
	solution?: string;
	/** MATHCOUNTS: the modes this problem is for ('blitz' = Sprint and Countdown, 'main' = Target, 'team-raid' = Team) */
	use?: string[];
	/** MATHCOUNTS: School, Chapter, State, National... */
	stage?: string;
	/** FAMAT: division ("Algebra I" ... "Calculus"), test type ("February Regional"), host, questions on the test */
	division?: string;
	round?: string;
	host?: string;
	of?: number;
}

export interface PendingQuiz {
	/** the choice the player originally wanted, e.g. "move 2" or "switch 3" */
	choice: string;
	/** an easy question for switching out, rather than one for a move */
	forSwitch?: boolean;
	/** what a miss does to their move, set when the question opened (see quiz-miss) */
	miss?: MissMode;
	/** Skills formats: how hard the question is for the player (none for a question for switching) */
	skill?: SkillTier;
	/** Blitz: the same, for how much priority a right answer gives (see blitz-priority) */
	tier?: SkillTier;
	/** Skills and Blitz: the move and number on the card (HitBadge.badgeId) */
	badge?: string;
	/** typed answers: why the last one was sent back */
	note?: string;
	rqid: number;
	question: QuizQuestion;
	timeout: NodeJS.Timeout | null;
	/** once-a-second countdown updater */
	ticker?: NodeJS.Timeout | null;
	/** when the question was shown (ms since epoch), and to whom */
	startAt?: number;
	userid?: string;
	/** when the question expires (ms since epoch) and its total allowed seconds, for the fullscreen page */
	endAt?: number;
	total?: number;
	/** the player's own time setting gave it longer than normal (see quiz-time) */
	moreTime?: boolean;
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
	if (['target', 'mathcounts', 'mathcounts target'].includes(t)) return 'target';
	if (t === 'aime') return 'aime';
	if (t === 'famat' || t === 'mat' || t === 'mu alpha theta') return 'famat';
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
export function levelName(level: Level, userid?: string): string {
	return setName(level, userid) + (userid ? yearNote(level, userid) : '');
}
function setName(level: Level, userid?: string): string {
	if (level === 'famat') return `FAMAT (${famatFilterName(userid ? getFamat(userid) : defaultFamat())})`;
	if (level === 'target') return 'MATHCOUNTS Target';
	if (level === 'aime') return AIME_LEVEL_NAME;
	return level === 'mix' ? 'a mix of AMC 8, 10 and 12' : `AMC ${level}`;
}
const AIME_LEVEL_NAME = `AIME #1-${AIME_BATTLE_LAST}`;
export function levelLabel(l: Level) {
	return l === 'aime' ? AIME_LEVEL_NAME : l === 'target' ? 'MATHCOUNTS Target' : l === 'mix' ? 'Mix' : l === 'famat' ? 'FAMAT' : 'AMC ' + l;
}

// ---- FAMAT filters (per user, in memory): division and test type -------------------------------

/** FAMAT divisions in order of difficulty, and the test types of the season. '' means any. */
export const FAMAT_DIVISIONS = ['Algebra I', 'Geometry', 'Algebra II', 'Theta', 'Precalculus', 'Calculus', 'Statistics'];
export const FAMAT_TESTS = [
	'January Regional', 'February Regional', 'March Regional',
	'January Invitational', 'February Invitational', 'March Invitational', 'April Invitational', 'November Invitational',
	'State', 'National',
];
export interface FamatFilter { division: string; test: string }
const famatPrefs = new Map<string, FamatFilter>();

function squash(s: string) {
	return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}
/** "alg 2", "algebra ii", "Algebra2", "calc", "precalc", "geo", "stats", "all" -> canonical division ('' = any) */
export function parseDivision(text: string): string | null {
	const t = squash(text).replace(/two$|2$/, 'ii').replace(/one$|1$/, 'i');
	if (!t || t === 'all' || t === 'any') return '';
	const alias: Record<string, string> = {
		algi: 'Algebra I', algebrai: 'Algebra I', algii: 'Algebra II', algebraii: 'Algebra II',
		geo: 'Geometry', geom: 'Geometry', geometry: 'Geometry',
		precalc: 'Precalculus', precalculus: 'Precalculus', pc: 'Precalculus',
		calc: 'Calculus', calculus: 'Calculus', mu: 'Calculus', calculusmu: 'Calculus', calcab: 'Calculus', calcbc: 'Calculus',
		stat: 'Statistics', stats: 'Statistics', statistics: 'Statistics', theta: 'Theta',
	};
	if (alias[t]) return alias[t];
	for (const d of famatDivisions()) if (squash(d) === t) return d;
	return null;
}
/** "feb reg", "february regional", "march inv", "state", "any" -> canonical test type ('' = any) */
export function parseTest(text: string): string | null {
	const t = text.trim().toLowerCase();
	if (!t || t === 'all' || t === 'any') return '';
	if (/^states?$/.test(t)) return 'State';
	if (/^nat(ionals?)?$/.test(t)) return 'National';
	const m = /^(jan|feb|mar|apr|nov)[a-z]*\.?\s*(reg|inv)[a-z]*\.?$/.exec(t.replace(/\s+/g, ' '));
	if (m) {
		const month = { jan: 'January', feb: 'February', mar: 'March', apr: 'April', nov: 'November' }[m[1]]!;
		const name = `${month} ${m[2] === 'reg' ? 'Regional' : 'Invitational'}`;
		return FAMAT_TESTS.includes(name) ? name : null;
	}
	if (/^reg(ionals?)?$/.test(t)) return 'Regional';
	if (/^inv(itationals?)?$/.test(t)) return 'Invitational';
	return null;
}
function defaultFamat(): FamatFilter {
	const C = (globalThis as any).Config || {};
	return { division: parseDivision(String(C.famatdivision ?? '')) ?? '', test: parseTest(String(C.famattest ?? '')) ?? '' };
}
export function getFamat(userid: string): FamatFilter {
	return famatPrefs.get(userid) || defaultFamat();
}
export function setFamat(userid: string, change: Partial<FamatFilter>) {
	famatPrefs.set(userid, { ...getFamat(userid), ...change });
}
export function famatFilterName(f: FamatFilter): string {
	return `${f.division || 'all divisions'}, ${f.test ? (/^(Regional|Invitational)$/.test(f.test) ? `all ${f.test}s` : f.test) : 'any test'}`;
}
function matchesFamat(q: QuizQuestion, f: FamatFilter) {
	if (q.contest !== 'famat') return false;
	if (f.division && q.division !== f.division) return false;
	if (f.test && q.round !== f.test && !(q.round || '').endsWith(' ' + f.test)) return false;
	return true;
}
/** Divisions present in the data, in FAMAT order, then any others. */
export function famatDivisions(): string[] {
	const have = new Set(famatBank().map(q => q.division || ''));
	return [...FAMAT_DIVISIONS.filter(d => have.has(d)), ...[...have].filter(d => d && !FAMAT_DIVISIONS.includes(d)).sort()];
}
export function famatTests(division = ''): string[] {
	const have = new Set(famatBank().filter(q => !division || q.division === division).map(q => q.round || ''));
	return FAMAT_TESTS.filter(t => have.has(t));
}

// ---- competition year (per user, in memory): /quizyear, on top of the level and the FAMAT filters ----

/** first and last year, the same for a single one */
export type YearRange = [from: number, to: number];
const yearPrefs = new Map<string, YearRange>();

/** "2015", "2010-2015", "2010 to 15" -> years; "any" -> null; undefined if it's neither */
export function parseYears(text: string): YearRange | null | undefined {
	const t = text.trim().toLowerCase();
	if (['any', 'all', 'off', 'reset'].includes(t)) return null;
	const m = /^(\d{4})(?:\s*(?:-|\u2013|to)\s*(\d{4}|\d\d))?$/.exec(t);
	if (!m) return undefined;
	const from = Number(m[1]);
	const to = Number(!m[2] ? m[1] : m[2].length === 2 ? m[1].slice(0, 2) + m[2] : m[2]);
	return from <= to ? [from, to] : [to, from];
}
export function getYears(userid: string): YearRange | null {
	return yearPrefs.get(userid) || null;
}
export function setYears(userid: string, years: YearRange | null) {
	if (years) yearPrefs.set(userid, years);
	else yearPrefs.delete(userid);
}
export function yearsName([from, to]: YearRange): string {
	return from === to ? `${from}` : `${from}-${to}`;
}
function matchesYears(pool: QuizQuestion[], [from, to]: YearRange) {
	return pool.filter(q => q.year >= from && q.year <= to);
}
/** The questions from the player's years. A set with none from those years is used whole, so there's always a question. */
export function inYears(pool: QuizQuestion[], userid: string): QuizQuestion[] {
	const years = getYears(userid);
	const matches = years ? matchesYears(pool, years) : pool;
	return matches.length ? matches : pool;
}
/** How many questions of the player's current set, and of Blitz, are from these years. */
export function yearCounts(userid: string, years: YearRange) {
	const count = (pool: () => QuizQuestion[]) => {
		try {
			return matchesYears(pool(), years).length;
		} catch {
			return 0;
		}
	};
	return { level: count(() => levelPool(getLevel(userid), userid)), blitz: count(blitzBank) };
}
/** The years the player's current set has questions from, as short as it gets: "1985-2020, 2022" */
export function yearsAvailable(userid: string): string {
	let pool: QuizQuestion[] = [];
	try {
		pool = levelPool(getLevel(userid), userid);
	} catch {}
	const runs: YearRange[] = [];
	for (const year of [...new Set(pool.map(q => q.year))].sort((a, b) => a - b)) {
		const last = runs[runs.length - 1];
		if (last && year === last[1] + 1) last[1] = year;
		else runs.push([year, year]);
	}
	return runs.map(yearsName).join(', ');
}
function yearNote(level: Level, userid: string): string {
	const years = getYears(userid);
	if (!years) return '';
	try {
		const pool = levelPool(level, userid);
		if (pool.length && !matchesYears(pool, years).length) return `, any year (it has none from ${yearsName(years)})`;
	} catch {}
	return `, ${yearsName(years)}`;
}

// ---- question bank ----------------------------------------------------------

let bank: QuizQuestion[] | null = null;
let fbank: QuizQuestion[] | null = null;
/** the folder fbank was read from, so pointing Config.famatdata elsewhere reloads it */
let fbankDir = '';

const DATA_SETTING = { amc: 'quizdata', famat: 'famatdata', mathcounts: 'mathcountsdata', aime: 'aimedata' };
export function dataDir(contest: 'amc' | 'famat' | 'mathcounts' | 'aime' = 'amc'): string {
	const configured = (globalThis as any).Config?.[DATA_SETTING[contest]];
	if (configured) return configured;
	// the server may run from dist/server or straight from source; find data/<contest> relative to either
	for (const rel of [`../../data/${contest}`, `../data/${contest}`]) {
		const dir = path.resolve(__dirname, rel);
		if (fs.existsSync(contest === 'mathcounts' ? dir : path.join(dir, 'problems.idx'))) return dir;
	}
	return path.resolve(__dirname, `../../data/${contest}`);
}

/** FAMAT problems (empty if data/famat is missing). */
export function famatBank(): QuizQuestion[] {
	const dir = dataDir('famat');
	if (!fbank || fbankDir !== dir) {
		fbankDir = dir;
		try {
			fbank = loadQuestions(dir).map(q => ({ ...q, contest: 'famat' as const }));
		} catch {
			fbank = [];
		}
	}
	return fbank;
}

// ---- MATHCOUNTS (Blitz, Target, Team) ----------------------------------------

let mbank: QuizQuestion[] | null = null;
let mbankDir = '';

/** One problem in a data/mathcounts/problems-*.json file. */
interface MathcountsEntry {
	id: string;
	year: number;
	/** School, Chapter, State, National... */
	level: string;
	round: string;
	use: string[];
	number: number;
	answer: string;
	unit?: string;
	accept?: string[];
	/** the picture, from the data folder: "2024/2024-state-sprint-04.png" */
	image: string;
	solution?: string;
}
/**
 * A rough starting difficulty for a MATHCOUNTS problem that isn't in difficulty.json, on the same scale as the others:
 * [first problem, last problem] of a Sprint round, which gets harder as it goes, and one number for Countdown, which doesn't.
 */
const MATHCOUNTS_DIFFICULTY: Record<string, { sprint: [number, number], countdown: number }> = {
	School: { sprint: [10, 20], countdown: 11 },
	Chapter: { sprint: [10, 22], countdown: 13 },
	State: { sprint: [12, 28], countdown: 16 },
	National: { sprint: [18, 35], countdown: 21 },
};
/** problems in a round, for where a problem comes in it */
const MATHCOUNTS_COUNT: Record<string, number> = { Sprint: 30, Countdown: 80, Target: 8, Team: 10 };
function mathcountsDifficulty(level: string, round: string, num: number): number | undefined {
	const guess = MATHCOUNTS_DIFFICULTY[level];
	if (!guess) return undefined;
	if (round === 'Countdown') return guess.countdown;
	if (round !== 'Sprint') return undefined;
	const [lo, hi] = guess.sprint;
	return Math.round(lo + (hi - lo) * Math.min(Math.max((num - 1) / 29, 0), 1));
}

/** a picture's path inside data/mathcounts */
const MATHCOUNTS_PICTURE = /^(?:[\w-]+\/)*[\w-]+\.png$/;

/**
 * MATHCOUNTS problems of every round. The folder can hold any number of problems-*.json files (one per year or group of
 * years), so adding years is only unzipping them there. A file that can't be read is left out, not the whole folder.
 */
export function loadMathcounts(dir = dataDir('mathcounts')): QuizQuestion[] {
	const saved = savedDifficultyEntries(dir);
	const questions = new Map<string, QuizQuestion>();
	for (const file of fs.readdirSync(dir).filter(f => /^problems.*\.json$/.test(f)).sort()) {
		let entries: MathcountsEntry[];
		try {
			entries = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
			if (!Array.isArray(entries)) throw new Error('it should be a list of problems');
		} catch (e: any) {
			console.error(`Couldn't read ${path.join(dir, file)}, so its problems are left out: ${e.message}`);
			continue;
		}
		for (const p of entries) {
			if (!/^[\w-]+$/.test(p?.id) || typeof p.answer !== 'string' || !p.answer.trim()) continue;
			if (!MATHCOUNTS_PICTURE.test(p.image) || !fs.existsSync(path.join(dir, p.image))) continue;
			// other contests' IDs start with the contest too, and answers are saved under this one for good
			const id = `mathcounts-${p.id}`;
			const entry = saved.get(p.id) || saved.get(id);
			const difficulty = entry?.difficulty ?? mathcountsDifficulty(p.level, p.round, p.number);
			questions.set(id, {
				id, file: p.image.replace(/\.png$/, ''), contest: 'mathcounts', typed: true, level: 0,
				exam: `${p.year} MATHCOUNTS ${p.level} ${p.round}`, year: p.year, num: p.number, of: MATHCOUNTS_COUNT[p.round],
				round: p.round, stage: p.level, ans: p.answer.trim(), unit: p.unit || '', use: Array.isArray(p.use) ? p.use : [], sol: '',
				accept: Array.isArray(p.accept) ? p.accept.filter(a => typeof a === 'string') : undefined,
				solution: p.solution && MATHCOUNTS_PICTURE.test(p.solution) ? p.solution : undefined,
				difficulty, difficultyFrom: entry?.from ?? (difficulty !== undefined ? 'estimate' : undefined),
			});
		}
	}
	return [...questions.values()];
}
/** Every MATHCOUNTS problem, all rounds (empty if data/mathcounts is missing). */
export function mathcountsBank(): QuizQuestion[] {
	const dir = dataDir('mathcounts');
	if (!mbank || mbankDir !== dir) {
		mbankDir = dir;
		try {
			mbank = loadMathcounts(dir);
		} catch {
			mbank = [];
		}
	}
	return mbank;
}
/** The problems for Blitz: Sprint and Countdown only. */
export function blitzBank(): QuizQuestion[] {
	return mathcountsBank().filter(q => q.use?.includes('blitz') && (q.round === 'Sprint' || q.round === 'Countdown'));
}
function isTarget(q: QuizQuestion) {
	return q.contest === 'mathcounts' && q.round === 'Target';
}
/** The problems for /quizlevel target: Target only. */
export function targetBank(): QuizQuestion[] {
	return mathcountsBank().filter(q => isTarget(q) && q.use?.includes('main'));
}
/** The problems for Team Raid: Team only. */
export function mathcountsTeamBank(): QuizQuestion[] {
	return mathcountsBank().filter(q => q.round === 'Team' && q.use?.includes('team-raid'));
}

// ---- AIME -------------------------------------------------------------------

let abank: Map<string, QuizQuestion> | null = null;
let abankDir = '';

/** AIME problems from a data folder's problems.idx (made by tools/amc-importer/build_aime.py). */
export function loadAime(dir = dataDir('aime')): QuizQuestion[] {
	const raw = JSON.parse(fs.readFileSync(path.join(dir, 'problems.idx'), 'utf8')).problems as QuizQuestion[];
	const saved = savedDifficultyEntries(dir);
	return raw.filter(q => /^aime[12]?-\d{4}-\d\d$/.test(q.id) && /^\d{1,3}$/.test(q.ans) &&
		fs.existsSync(path.join(dir, 'images', `${q.id}.png`))).map(q => {
		const entry = saved.get(q.id);
		return {
			id: q.id, contest: 'aime', typed: true, level: 0, exam: q.exam, year: q.year, num: q.num, of: 15,
			ans: q.ans, accept: q.accept, sol: q.sol || '',
			difficulty: entry?.difficulty ?? byPlace(AIME_DIFFICULTY, q.num), difficultyFrom: entry?.from ?? 'position',
		};
	});
}
function aimeById() {
	const dir = dataDir('aime');
	if (!abank || abankDir !== dir) {
		abankDir = dir;
		try {
			abank = new Map(loadAime(dir).map(q => [q.id, q]));
		} catch {
			abank = new Map();
		}
	}
	return abank;
}
/** Every AIME problem (empty if data/aime is missing). */
export function aimeBank(): QuizQuestion[] {
	return [...aimeById().values()];
}
/** The ones for battles: the first few of each test. */
export function aimeBattleBank(): QuizQuestion[] {
	return aimeBank().filter(q => q.num <= AIME_BATTLE_LAST);
}

/** Difficulty by place on the test: [problem number, difficulty] points, straight lines in between. */
type DifficultyPoints = [num: number, difficulty: number][];
function byPlace(points: DifficultyPoints, num: number): number | undefined {
	if (!Number.isInteger(num) || num < 1 || num > points[points.length - 1][0]) return undefined;
	const next = Math.max(1, points.findIndex(([n]) => num <= n));
	const [[n0, d0], [n1, d1]] = [points[next - 1], points[next]];
	return Math.round(d0 + (d1 - d0) * (num - n0) / (n1 - n0));
}
/** The same for the AIME, from the same AoPS scale. */
const AIME_DIFFICULTY: DifficultyPoints = [[1, 15], [3, 25], [6, 35], [9, 45], [12, 55], [15, 65]];

/**
 * Starting difficulty of an AMC question by its place on the test, in tenths of the AoPS Wiki's competition rating scale
 * (10 = beginner ... 50 = hardest AMC 12 problems).
 */
const AMC_DIFFICULTY: Record<string, DifficultyPoints> = {
	8: [[1, 10], [12, 15], [25, 25]],
	10: [[1, 10], [10, 20], [20, 25], [25, 40]],
	12: [[1, 10], [10, 20], [20, 35], [25, 50]],
};
export function startingDifficulty(level: number, num: number): number | undefined {
	const points = AMC_DIFFICULTY[level];
	return points && byPlace(points, num);
}

export type DifficultyFrom = 'results' | 'same test' | 'estimate' | 'position';
const DIFFICULTY_FROM: DifficultyFrom[] = ['results', 'same test', 'estimate', 'position'];

/**
 * Difficulties saved beside the questions, in difficulty.json in their data folder. They are kept out of the IDs and
 * out of problems.idx, so they can change over time and survive a rebuild of the data. Each entry is either a number,
 *   "<question ID>": 24
 * or a number and where it came from (see difficultyFrom), which decides how far answers can move it at first:
 *   "<question ID>": {"difficulty": 24, "from": "results"}
 * A plain number counts as an estimate.
 */
export function savedDifficultyEntries(dir: string): Map<string, { difficulty: number, from: DifficultyFrom }> {
	const file = path.join(dir, 'difficulty.json');
	const entries = new Map<string, { difficulty: number, from: DifficultyFrom }>();
	if (!fs.existsSync(file)) return entries;
	try {
		for (const [id, value] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) {
			const v = value as any;
			if (Number.isFinite(v)) {
				entries.set(id, { difficulty: v, from: 'estimate' });
			} else if (v && Number.isFinite(v.difficulty)) {
				entries.set(id, { difficulty: v.difficulty, from: DIFFICULTY_FROM.includes(v.from) ? v.from : 'estimate' });
			}
		}
	} catch (e: any) {
		console.error(`Couldn't read ${file}, so its difficulties are ignored: ${e.message}`);
		entries.clear();
	}
	return entries;
}
/** Just the numbers from difficulty.json (see savedDifficultyEntries). */
export function savedDifficulties(dir: string): Map<string, number> {
	return new Map([...savedDifficultyEntries(dir)].map(([id, entry]) => [id, entry.difficulty]));
}

/** For sorting questions from easiest to hardest: questions without a difficulty come last, ties go by ID. */
export function byDifficulty(a: { id: string, difficulty?: number }, b: { id: string, difficulty?: number }): number {
	const [x, y] = [a.difficulty ?? Infinity, b.difficulty ?? Infinity];
	if (x !== y) return x < y ? -1 : 1;
	return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The permanent ID of an AMC question. It only depends on the exam and number, so rebuilding the data can't change it:
 *   2020 AMC 10A #5 -> amc10a-2020-05       2021 Fall AMC 12B #17 -> amc12b-2021f-17
 *   2000 AMC 12 #3  -> amc12-2000-03        1988 AJHSME #12 (the AMC 8's old name) -> amc8-1988-12
 * Returns null for an exam name it doesn't know. FAMAT questions keep the IDs they have (famat-<division>-<test>-<num>).
 */
export function questionId(exam: string, num: number): string | null {
	const m = /^(\d{4})(?: (Fall|Spring))? (?:(AJHSME)|AMC ?(8|10|12) ?([ABP])?)$/.exec(exam.trim());
	if (!m || !Number.isInteger(num) || num < 1 || num > 25) return null;
	const [, year, season, ajhsme, amc, version = ''] = m;
	return `amc${ajhsme ? '8' : amc}${version.toLowerCase()}-${year}${season === 'Fall' ? 'f' : ''}-` +
		String(num).padStart(2, '0');
}

/**
 * Any AMC, FAMAT Individual, MATHCOUNTS or AIME problem by its ID, or null. Older AMC ids still work: the ones with the difficulty in
 * front (d14-amc10a-2020-05, Update 1.4.13) and the ones the pictures are named after (10-2020AMC10A-05).
 */
export function findQuestion(id: string): QuizQuestion | null {
	if (id.startsWith('aime')) return aimeById().get(id) || null;
	try {
		if (!bank) bank = loadQuestions();
	} catch {
		bank = [];
	}
	const amcId = id.replace(/^d\d+-(?=amc)/, '');
	return bank.find(q => q.id === amcId || q.file === id) ||
		famatBank().find(q => q.id === id) || mathcountsBank().find(q => q.id === id) || null;
}

/** Every AMC, FAMAT Individual, MATHCOUNTS and AIME problem (empty for data that is missing). */
export function allQuestions(): QuizQuestion[] {
	try {
		if (!bank) bank = loadQuestions();
	} catch {
		bank = [];
	}
	return [...bank, ...famatBank(), ...mathcountsBank(), ...aimeBank()];
}

export function loadQuestions(dir = dataDir()): QuizQuestion[] {
	const raw = JSON.parse(fs.readFileSync(path.join(dir, 'problems.idx'), 'utf8')).problems as QuizQuestion[];
	const questions = raw.filter(q => typeof q.id === 'string' && /^[A-E]{1,2}$/.test(q.ans) &&
		fs.existsSync(path.join(dir, 'images', `${q.id}.png`)));
	// a question whose exam name isn't recognized, or whose ID is already taken, keeps the id from the data
	const taken = new Set<string>();
	const saved = savedDifficultyEntries(dir);
	return questions.map(q => {
		const famat = q.contest === 'famat';
		let id = famat ? null : questionId(q.exam, q.num);
		if (!id || taken.has(id)) id = q.id;
		taken.add(id);
		const entry = saved.get(id);
		const byPosition = famat || entry ? undefined : startingDifficulty(q.level, q.num);
		const difficulty = entry?.difficulty ?? byPosition;
		const difficultyFrom = entry?.from ?? (byPosition !== undefined ? 'position' : undefined);
		return { ...q, id, file: q.id, difficulty, difficultyFrom };
	});
}

/** Every question of a level (and the player's FAMAT division and test), from any year. */
function levelPool(level: Level, userid?: string): QuizQuestion[] {
	if (level === 'famat') {
		const f = userid ? getFamat(userid) : defaultFamat();
		return famatBank().filter(q => matchesFamat(q, f));
	}
	if (level === 'target') return targetBank();
	if (level === 'aime') return aimeBattleBank();
	if (!bank) bank = loadQuestions();
	return bank.filter(q => level === 'mix' || String(q.level) === level);
}

/** How many questions a player gets from a level, with their years. */
export function questionCount(level: Level, userid?: string): number {
	const pool = levelPool(level, userid);
	return (userid ? inYears(pool, userid) : pool).length;
}

/**
 * The easy questions of a pool, for switching: its easiest fifth by difficulty (at least 10, so a narrow FAMAT setting
 * has some variety). Ties, and questions that aren't rated yet, go by how early they come on their test.
 */
export function easyQuestions(pool: QuizQuestion[]): QuizQuestion[] {
	const place = (q: QuizQuestion) => q.num / (q.of || (q.contest === 'famat' ? 30 : 25));
	const sorted = [...pool].sort((a, b) => {
		const [x, y] = [a.difficulty ?? Infinity, b.difficulty ?? Infinity];
		return x === y ? place(a) - place(b) : x < y ? -1 : 1;
	});
	return sorted.slice(0, Math.max(10, Math.ceil(pool.length / 5)));
}

/**
 * Rating-matched picking (Update 2.0.0, see quiz-ratings): for a player, a rating to aim for (drawn fresh for every
 * question, so there's some spread; `easy` aims well below it, for switching) and each question's rating. Null = every
 * question is equally likely.
 */
export interface Match {
	target: (rng: () => number, easy?: boolean) => number;
	ratingOf: (q: QuizQuestion) => number;
}
type Matcher = (userid: string) => Match | null;
/** picking takes one of this many questions nearest the aim, so it isn't always the same one */
const NEAREST = 12;
let matcher: Matcher | null = null;
export function setMatcher(m: Matcher | null) {
	matcher = m;
}

/**
 * Random question at the player's level that they haven't seen this battle (resets once they've seen them all). With a
 * matcher, questions near the player's math rating are more likely.
 * `easy`: only from the level's easy questions, for switching (and with a matcher, the ones that are easy for them).
 */
export function pickQuestion(
	userid: string, asked: Set<string>, rng: () => number = Math.random, easy = false
): QuizQuestion {
	const level = getLevel(userid);
	const pool = levelPool(level, userid);
	if (!pool.length) {
		if (level === 'famat') throw new Error(`No FAMAT questions for ${famatFilterName(getFamat(userid))} in ${dataDir('famat')}`);
		if (level === 'target') throw new Error(`No MATHCOUNTS Target questions in ${dataDir('mathcounts')}`);
		if (level === 'aime') throw new Error(`No AIME questions in ${dataDir('aime')}`);
		throw new Error(`No questions for level ${level} in ${dataDir()}`);
	}
	return pickFrom(pool, userid, asked, rng, easy);
}
/** Same for Blitz, whose problems don't depend on the player's level setting. */
export function pickBlitzQuestion(
	userid: string, asked: Set<string>, rng: () => number = Math.random, easy = false
): QuizQuestion {
	const pool = blitzBank();
	if (!pool.length) throw new Error(`No MATHCOUNTS Sprint or Countdown questions in ${dataDir('mathcounts')}`);
	return pickFrom(pool, userid, asked, rng, easy);
}
function pickFrom(all: QuizQuestion[], userid: string, asked: Set<string>, rng: () => number, easy: boolean) {
	// a year can be as few as 5 questions: once they've seen those, other years are better than ones they know the answer to
	const pools = [...new Set([inYears(all, userid), all])].map(pool => (easy ? easyQuestions(pool) : pool));
	let fresh: QuizQuestion[] = [];
	for (const pool of pools) {
		fresh = pool.filter(q => !asked.has(q.id));
		if (fresh.length) break;
	}
	if (!fresh.length) {
		for (const pool of pools) for (const q of pool) asked.delete(q.id);
		fresh = pools[0];
	}
	const match = matcher?.(userid);
	let q: QuizQuestion;
	if (match && fresh.length > NEAREST) {
		// aim first, then pick among the questions nearest the aim: a pile of easy questions doesn't crowd out hard ones
		const target = match.target(rng, easy);
		const nearest = fresh.map(question => ({ question, off: Math.abs(match.ratingOf(question) - target) }))
			.sort((a, b) => a.off - b.off).slice(0, NEAREST);
		q = nearest[Math.floor(rng() * nearest.length)].question;
	} else {
		q = fresh[Math.floor(rng() * fresh.length)];
	}
	asked.add(q.id);
	return q;
}

export function pickBoostStat(rng: () => number = Math.random): BoostStat {
	return BOOST_STATS[Math.floor(rng() * BOOST_STATS.length)];
}

/** What a typed answer is worth: right, wrong, blank, or sent back to be fixed (typed questions only). */
export function gradeTyped(question: QuizQuestion, text: string) {
	return TypedAnswers.gradeAnswer(question.ans, text, question.unit, question.accept);
}
/** The right answer, for people to read: "C", "D or E", "3/4 cm". */
export function answerText(q: QuizQuestion): string {
	return q.typed ? TypedAnswers.showAnswer(q.ans, q.unit) : q.ans.split('').join(' or ');
}
export function isCorrect(question: QuizQuestion, letter: string): boolean {
	if (question.typed) return gradeTyped(question, letter).result === 'right';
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

/** Is this choice only about switching out (e.g. "switch 3", or "switch 3, pass" in doubles)? */
export function choiceIsSwitch(choice: string): boolean {
	const parts = choice.split(',');
	return parts.some(part => /^\s*switch\b/i.test(part)) && parts.every(part => /^\s*(switch|pass)\b/i.test(part));
}

/** In doubles, the target of a move that needs one (0 if it doesn't). `slot`: the user's place on its side. */
export function defaultTarget(targetType: string, slot: number): number {
	if (['normal', 'any', 'adjacentFoe'].includes(targetType)) return 1;
	if (targetType === 'adjacentAlly') return slot === 0 ? -2 : -1;
	return targetType === 'adjacentAllyOrSelf' ? -(slot + 1) : 0;
}

/**
 * Build a random legal choice from a request. Handles singles and doubles.
 * `mega`: Mega Evolve if it can (Team Raid's teammate bots). A player's random move never uses it up.
 * Returns null if the request can't be parsed.
 */
export function randomMoveChoice(
	requestJSON: string, rng: () => number = Math.random, mega = false
): string | null {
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
			const target = defaultTarget(moves[idx].target, i);
			if (target) part += ` ${target}`;
		}
		if (mega && r.active[i].canMegaEvo) part += ' mega';
		parts.push(part);
	}
	return parts.join(', ');
}

function esc(str: string) {
	return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function imagePath(q: QuizQuestion): string {
	return path.join(dataDir(q.contest || 'amc'), q.contest === 'mathcounts' ? '' : 'images', `${q.file || q.id}.png`);
}
/** File size of a problem's picture (0 if it's missing), for the shortest reading time in quiz-answers. */
export function imageBytes(q: QuizQuestion): number {
	return fs.statSync(imagePath(q), { throwIfNoEntry: false })?.size || 0;
}
export function imageDataUri(q: QuizQuestion): string {
	const buf = fs.readFileSync(imagePath(q));
	return `data:image/png;base64,${buf.toString('base64')}`;
}

const IMG_STYLE = 'max-width:100%;background:#fff;border-radius:3px';

/**
 * A button that opens a room or page. Pages (view-...) must use this instead of <button name="joinRoom">: the old
 * client's page tabs don't handle joinRoom buttons, so those did nothing there. Both clients open links to their own
 * host as tabs.
 */
export function roomLink(roomid: string, label: string, style = '') {
	return `<a class="button" href="/${esc(roomid)}" style="text-decoration:none${style ? `;${style}` : ''}">${label}</a>`;
}

/** For buttons side by side: the fixed line height keeps them equally tall whatever emoji is in them. */
export const ROW_BUTTON = 'font-size:9pt;line-height:18px;padding:3px 8px;vertical-align:middle';

/**
 * "Report" button for a problem (missing choices, wrong key...): /reportquestion, see chat-plugins/feedback. Small on its
 * own, as on a result line; pass ROW_BUTTON next to another button.
 */
export function reportButton(id: string, roomid = '', style = 'font-size:9pt;padding:1px 6px') {
	const cmd = roomid ? `/msgroom ${roomid},/reportquestion ${id}` : `/reportquestion ${id}`;
	return `<button class="button" name="send" value="${esc(cmd)}" style="${style}" ` +
		`title="Missing answer choices, wrong answer key, cut off...">&#128681; Report</button>`;
}

/** Fullscreen and Report, side by side, for a problem card. `page`: the Fullscreen tab to open. */
function cardButtons(page: string, id: string) {
	return `<button class="button" name="joinRoom" value="${page}" style="${ROW_BUTTON}">&#128421; Fullscreen</button> ` +
		reportButton(id, '', ROW_BUTTON);
}

/** Worked solution image: data/famat/solutions/<id>.png (built by tools/famat-importer), or a MATHCOUNTS problem's own. */
export function solutionPath(q: QuizQuestion): string | null {
	if (q.contest === 'mathcounts') {
		const picture = q.solution && path.join(dataDir('mathcounts'), q.solution);
		return picture && fs.existsSync(picture) ? picture : null;
	}
	if (q.contest !== 'famat' || !/^[\w-]+$/.test(q.id)) return null;
	const file = path.join(dataDir('famat'), 'solutions', `${q.id}.png`);
	return fs.existsSync(file) ? file : null;
}
export function hasSolution(q: QuizQuestion): boolean {
	return !!solutionPath(q);
}
export function solutionDataUri(q: QuizQuestion): string {
	const file = solutionPath(q);
	return file ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : '';
}
/** One problem with its worked solution (FAMAT), for /quizsolution. */
export function renderSolution(q: QuizQuestion): string {
	const sol = solutionDataUri(q);
	const solHtml = sol ?
		`<div><small><b>Solution</b></small></div><div style="margin:6px 0"><img src="${sol}" style="${IMG_STYLE}"></div>` :
		`<div><small>No worked solution for this problem (its test has only an answer key).</small></div>`;
	return `<div class="infobox"><b>📖 ${esc(q.exam)} #${q.num}</b> &mdash; answer: <b>${esc(answerText(q))}</b>` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>${solHtml}</div>`;
}

/**
 * A dropdown menu plus a Go button that sends `cmd` with the picked value (chat HTML has no onchange).
 * With a roomid, the command goes through /msgroom so its reply shows up in that room (the battle).
 */
/**
 * A click-to-pick menu: a <details> whose summary shows the current pick and holds one button per option, so one click
 * applies it (no Go button). The client doesn't run scripts, so a <select> can't apply itself on change, and a
 * submitted form turns into "Submitted!" until it's redrawn; buttons inside <details> have neither problem.
 * Same look as the Team Raid menus. An option with no value starts a new row.
 */
export function picker(label: string, options: [value: string, text: string][], current: string,
	command: (value: string) => string, style = '', stacked = false, minWidth = 0) {
	const now = options.find(([v]) => v === current)?.[1] || current;
	const layout = stacked ? 'display:block;margin:3px 1px' : 'margin:1px';
	const buttons = options.map(([v, t]) => !v ? `<br />` : v === current ?
		`<button class="button disabled" style="${style && `${style};`}${layout};font-weight:bold" disabled>${esc(t)}</button>` :
		`<button class="button" style="${layout}" name="send" value="${esc(command(v))}">${esc(t)}</button>`);
	// menus of one width have their arrows at the right edge, so those line up too
	const widthStyle = minWidth ? `;box-sizing:border-box;min-width:${minWidth}px;text-align:left` : '';
	const arrow = minWidth ? `<span style="float:right;margin-left:6px">&#9662;</span>` : `&#9662;`;
	return `<details style="display:inline-block;vertical-align:top;margin:2px 6px 2px 0">` +
		`<summary class="button" style="display:inline-block;cursor:pointer${style && `;${style}`}${widthStyle}"><small>${esc(label)}:</small> ` +
		`<b>${esc(now)}</b> ${arrow}</summary>` +
		`<div style="margin-top:8px;max-height:160px;overflow-y:auto;padding:3px 0;${stacked ? 'padding-right:8px' : 'max-width:420px'}">${buttons.join('')}</div></details>`;
}
/** A picker that runs `cmd value` (in the battle room when roomid is given). */
function dropdown(label: string, field: string, cmd: string, options: [value: string, text: string][], current: string,
	roomid = '') {
	if (roomid) cmd = `/msgroom ${roomid},${cmd}`;
	return picker(label, options, current, v => `${cmd} ${v}`);
}

/** Dropdown menus for FAMAT mode: division, then test type (only the ones the data has). */
export function renderFamatMenus(f: FamatFilter, roomid = ''): string {
	const division = dropdown('Division', 'famatdiv', '/famatdivision',
		[['all', 'All divisions'], ...famatDivisions().map(d => [d, d] as [string, string])], f.division || 'all', roomid);
	const test = dropdown('Test', 'famattest', '/famattest',
		[['any', 'Any test'], ...famatTests(f.division).map(t => [t, t] as [string, string])], f.test || 'any', roomid);
	return `<div style="margin:4px 0">${division}${test}</div>`;
}

/**
 * The setup card each player gets when a battle starts, before their first problem: the level, plus the division and
 * test when it's FAMAT, all as dropdowns. The card is redrawn after each pick, so those two come and go with the level,
 * and folds into one line when the first problem shows up.
 */
export function renderSetup(level: Level, famat: FamatFilter, roomid = ''): string {
	const levelMenu = dropdown('Problems from', 'quizlevel', '/quizlevel',
		LEVELS.map(l => [l, levelLabel(l)] as [string, string]), level, roomid);
	return `<div class="infobox"><b>📐 Pick your problems for this battle</b>` +
		`<div style="margin:4px 0">${levelMenu}</div>${level === 'famat' ? renderFamatMenus(famat, roomid) : ''}</div>`;
}
function setupName(level: Level, famat: FamatFilter) {
	if (level === 'famat') return `FAMAT (${famatFilterName(famat)})`;
	return levelName(level);
}
/** The one line the setup card folds into once the first problem is up. */
export function renderSetupDone(level: Level, famat: FamatFilter): string {
	return `<div class="infobox"><small>📐 Problems this battle: <b>${esc(setupName(level, famat))}</b>. ` +
		`Change it with the &#9881;&#65039; on the problem card.</small></div>`;
}

/** Skills: a question for a move has its tier's color, with dark text so it's readable in dark mode too. */
function skillStyle(skill?: SkillTier) {
	return skill ? `;background:${skill.colors[0]};color:#222` : '';
}
function topRules(rulesHtml: string) {
	return rulesHtml && `<div style="margin:4px 0">${rulesHtml}</div>`;
}
/** On a problem card: the menu for where the next problems come from. */
function nextLevelMenu(level: Level, roomid: string) {
	return dropdown('Next problems from', 'quizlevel', '/quizlevel',
		LEVELS.map(l => [l, levelLabel(l)] as [string, string]), level, roomid);
}

/**
 * The top of a problem card. `menus` (where the next problems come from) sit behind a gear in the top right corner and open
 * under the title. The empty float keeps the title clear of the gear. The card around it needs position:relative.
 */
function cardTop(title: string, small: string, rulesHtml: string, menus: string) {
	const spacer = menus && `<div style="float:right;width:40px;height:32px"></div>`;
	const gear = menus && `<details><summary class="button" title="Problem options" aria-label="Problem options" ` +
		`style="position:absolute;top:3px;right:4px;width:32px;padding:3px 0;font-size:16px;line-height:20px;` +
		`list-style:none;box-sizing:border-box">&#9881;&#65039;</summary>${menus}</details>`;
	return `${spacer}<b>${title}</b> <small>${small}</small>${topRules(rulesHtml)}${gear}`;
}
/** The bottom of a problem card: the answer row, a line, then Fullscreen, Report and Skip. */
export function cardControls(page: string, id: string, answerRow: string, skip = '') {
	return `<div style="margin:8px 0">${answerRow}<div style="padding-top:8px;border-top:1px solid #8899aa">` +
		`${cardButtons(page, id)}${skip}</div></div>`;
}

/** Skip, next to Report. */
export function skipButton(cmd: string, tag: string) {
	return ` <button class="button" name="send" value="${esc(cmd)} skip ${tag}" style="${ROW_BUTTON}">Skip</button>`;
}
/** A to E in one row at any width. `badge`: goes to its right (Skills), and the buttons shrink to make room in a narrow chat. */
function letterButtons(cmd: string, id: string, badge = '', big = false) {
	const buttons = LETTERS.map((l, i) => `<button class="button" name="send" value="${esc(cmd)} ${l} ${id}" ` +
		`style="font-size:${big ? 22 : 20}px;line-height:24px;padding:${big ? 11 : 9}px 0;width:18.3%;` +
		`margin:0${i < LETTERS.length - 1 ? ` 2% 0 0` : ``};box-sizing:border-box"><b>${l}</b></button>`).join('');
	return `<div style="margin-bottom:6px;max-width:${big ? 460 : 340}px">${badge}<div style="overflow:hidden;padding-bottom:2px">${buttons}</div></div>`;
}
/** How tall that row is, in px: [on a card, on a fullscreen page] */
export const LETTERS_HEIGHT = [44, 48];

/** `rulesHtml`: rules shown above the picture (Skills: what the question is worth). `badge`: see letterButtons. */
export function renderQuestion(
	q: QuizQuestion, seconds = QUIZ_SECONDS, level: Level = '10', famat?: FamatFilter, roomid = '',
	forSwitch = false, rulesHtml = '', skill?: SkillTier, badge = ''
): string {
	const levelMenu = nextLevelMenu(level, roomid);
	const famatRows = level === 'famat' && famat ? renderFamatMenus(famat, roomid) : '';
	const mode = level === 'famat' && famat ? `FAMAT: ${esc(famatFilterName(famat))}` : level === 'mix' ? 'mixed levels' : 'AMC ' + level;
	const top = cardTop(`📐 ${forSwitch ? 'Easy one to switch!' : 'Answer to move!'}`,
		`${esc(q.exam)} #${q.num} &middot; ${mode} &middot; ${seconds}s`, rulesHtml,
		`<div style="margin:4px 0">${levelMenu}</div>${famatRows}`);
	return `<div class="infobox" style="position:relative${skillStyle(skill)}">${top}` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>` +
		cardControls('view-amcquiz', q.id, letterButtons('/answer', q.id, badge), skipButton('/answer', q.id)) + `</div>`;
}

/**
 * The box for typing an answer, with Submit under it at the same width: 1v1 and Team Raid. `cmd` gets the answer and then
 * `tag`, which says what it answers. `field`: the box's name in the form. `big`: for the fullscreen pages. `beside`: goes to
 * the right of both (Team Raid's multiplier, ANSWER_HEIGHT tall), and the box shrinks to make room in a narrow chat.
 * Skip isn't here: it's in the row of small buttons below (skipButton).
 */
export function answerForm({ cmd, tag, field, placeholder = 'Your answer', unit = '', big = false, beside = '' }: {
	cmd: string, tag: string, field: string, placeholder?: string, unit?: string, big?: boolean, beside?: string,
}) {
	const [width, line, boxFont] = big ? [460, 26, 20] : [340, 22, 18];
	const full = `line-height:${line}px;padding:8px;width:100%;box-sizing:border-box;text-align:center`;
	const unitName = `<b>${esc(unit.replace(/\^2/g, '²').replace(/\^3/g, '³'))}</b>`;
	// a short unit goes to the right of the box; a long one, or one next to the multiplier, goes above
	const unitHtml = !unit ? '' : beside || unit.length > 12 ? `<div style="margin-bottom:4px"><small>Answer in ${unitName}</small></div>` :
		`<small style="float:right;line-height:${line + 18}px;margin-left:8px">in ${unitName}</small>`;
	return `<form data-submitsend="${esc(cmd)} {${field}} ${tag}" style="margin:8px 0 6px;max-width:${width}px">${unitHtml}${beside}` +
		`<div style="overflow:hidden;padding-bottom:2px"><input name="${field}" class="textbox" placeholder="${esc(placeholder)}" autocomplete="off" ` +
		`style="font-size:${boxFont}px;${full}" />` +
		`<button class="button" type="submit" style="font-size:18px;${full};display:block;margin:8px 0 0"><b>Submit</b></button>` +
		`</div></form>`;
}
/** The box, the gap and Submit, in px: [on a card, on a fullscreen page] */
export const ANSWER_HEIGHT = [88, 96];
function typedForm(q: QuizQuestion, roomid: string, big = false, beside = '') {
	return answerForm({ cmd: `/msgroom ${roomid},/answer`, tag: q.id, field: 'quizanswer', unit: q.unit, big, beside });
}
/** Why the last typed answer was sent back. */
function typedNote(note: string) {
	return note ? `<div style="margin:4px 0;color:#c0392b"><b>${esc(note)}</b></div>` : '';
}

/**
 * The problem card for a typed question (Blitz, Target and AIME). `note`: why the answer they just typed was sent back.
 * `level`: the player's level, for the menu to change it; left out in Blitz, where levels don't apply.
 * `rulesHtml`: see renderQuestion. `badge`: goes next to the answer box. `tier`: Blitz, how hard it is for them.
 */
export function renderTypedQuestion(
	q: QuizQuestion, seconds: number, roomid: string, forSwitch = false, note = '', level?: Level, rulesHtml = '',
	skill?: SkillTier, badge = '', tier?: SkillTier
): string {
	const levelMenu = level ? nextLevelMenu(level, roomid) : '';
	const hint = isTarget(q) ? `Calculators are allowed, as in the real Target round.` :
		q.contest === 'aime' ? `The answer is a whole number from 0 to 999.` : ``;
	const top = cardTop(`${isTarget(q) ? '&#127919;' : '&#9889;'} ${forSwitch ? 'Easy one to switch!' : 'Answer to move!'}`,
		`${esc(q.exam)} #${q.num} &middot; ${seconds}s${tier ? ` &middot; ${tier.name} for you` : ''}`, rulesHtml, levelMenu);
	return `<div class="infobox" style="position:relative${skillStyle(skill)}">${top}` +
		`<div style="margin:6px 0"><img src="${imageDataUri(q)}" style="${IMG_STYLE}"></div>` +
		typedNote(note) + cardControls('view-amcquiz', q.id, typedForm(q, roomid, false, badge), skipButton(`/msgroom ${roomid},/answer`, q.id)) +
		(hint ? `<small>${hint}</small>` : ``) + `</div>`;
}

/** Blitz: the card at the start of a battle, instead of the one for picking a level. */
export function renderBlitzIntro(): string {
	const count = blitzBank().length;
	return `<div class="infobox"><b>&#9889; MATHCOUNTS Blitz</b><br />Pick a move, then type the answer to a MATHCOUNTS ` +
		`Sprint or Countdown problem. You have <b>${BLITZ_SECONDS} seconds</b> for each one, whatever your level setting is. ` +
		`A right answer gives your move <b>priority</b> that turn: the harder the problem is for you and the faster you are, the ` +
		`more, up to <b>+180</b>. The number next to the answer box is what you'd get right now.` +
		(count ? '' : `<br /><span style="color:#c0392b">This server has no MATHCOUNTS problems yet, so moves go through ` +
			`without a question.</span>`) + `</div>`;
}

export type Outcome = 'correct' | 'wrong' | 'blank' | 'expired';

/** The compact line a problem card collapses into once it's resolved (no buttons, so stale clicks can't happen). */
/**
 * Countdown bar shown under the problem card; updated once a second while the question is open. `warn`: time is running out
 * (see quiz-time), so it flashes. It stays the same height, so that the buttons above don't move under someone's mouse.
 */
export function renderTimer(left: number, total: number, maxWidth = 420, warn = false): string {
	const pct = Math.max(0, Math.min(100, Math.round(100 * left / total)));
	const color = warn ? '#d34a3a' : pct > 50 ? '#3a9a5b' : pct > 20 ? '#d9a21b' : '#d34a3a';
	const time = warn ? `<b style="background:${left % 2 ? '#d34a3a' : '#a3261a'};color:#fff;padding:0 8px;border-radius:3px">` +
		`&#9201; ${left}s left! Time is almost up</b>` : `<b style="color:${color}">&#9201; ${left}s</b>`;
	return `<div style="margin:2px 0">${time}` +
		`<div style="background:#888;height:6px;width:100%;max-width:${maxWidth}px;border-radius:3px;margin-top:2px">` +
		`<div style="background:${color};height:6px;width:${pct}%;border-radius:3px"></div></div></div>`;
}

/** The clock on the fullscreen tab: the battle updates it by itself, so that what they're typing stays */
export function pageClockId(q: QuizQuestion) {
	return `amcquiz-clock-${q.id.replace(/\W/g, '')}`;
}
/** The wide "fullscreen" tab: big problem image, big answer buttons, and the time left. */
export function renderFullPage(
	q: QuizQuestion, left: number, total: number, roomid: string, note = '', skill?: SkillTier, badge = '', warn = false
): string {
	const cmd = `/msgroom ${roomid},/answer`;
	const answer = q.typed ? typedNote(note) + typedForm(q, roomid, true, badge) : letterButtons(cmd, q.id, badge, true);
	return `<div class="pad" style="max-width:1100px;margin:0 auto${skillStyle(skill)}">` +
		`<h2 style="margin:0 0 6px${skill ? ';color:#222' : ''}">&#128208; ${esc(q.exam)} #${q.num}</h2>` +
		`<div id="${pageClockId(q)}">${renderTimer(left, total, 1000, warn)}</div>` +
		`<div style="margin:10px 0"><img src="${imageDataUri(q)}" style="width:100%;background:#fff;border-radius:4px"></div>` +
		answer +
		`<div style="margin:12px 0">${roomLink(roomid, '&#8617; Back to battle', ROW_BUTTON)} ` +
		`${reportButton(q.id, roomid, ROW_BUTTON)}` +
		`${skipButton(cmd, q.id)}</div></div>`;
}

export function renderFullPageEmpty(roomid: string | null): string {
	return `<div class="pad" style="max-width:700px;margin:0 auto"><h2>&#128208; No question right now</h2>` +
		`<p>Your next problem appears here when you pick a move or switch in a battle.</p>` +
		(roomid ? `${roomLink(roomid, '&#8617; Back to battle')}` : ``) + `</div>`;
}

/** `priority`: what a right answer in Blitz gave. `missText`: what a miss did to the move, if it's not the usual random one */
export function renderResolved(
	q: QuizQuestion, letter: string, outcome: Outcome, forSwitch = false, skill?: SkillTier, priority = 0, missText = ''
): string {
	const ans = esc(answerText(q));
	letter = esc(letter);
	const box = `<div class="infobox"${skill ? ` style="${skillStyle(skill).slice(1)}"` : ''}>`;
	const head = `📐 <small>${esc(q.exam)} #${q.num}</small> &mdash; `;
	const report = ` <span style="float:right">${reportButton(q.id)}</span>`;
	const missed = forSwitch ? 'You stayed in and used a random move.' :
		skill ? `A random move was used at ${skill.missDamage}x damage.` : missText || 'A random move was used.';
	const landed = forSwitch ? 'You switch.' : skill ? `Your move does ${skill.right}x damage.` :
		priority ? `Your move goes through with <b>+${priority} priority</b>.` : 'Your move goes through.';
	if (outcome === 'correct') return `${box}${report}${head}✅ <b>Correct!</b> (${letter}) ${landed}</div>`;
	if (outcome === 'wrong') return `${box}${report}${head}❌ <b>Not quite.</b> You said ${letter}; the answer was <b>${ans}</b>. ${missed}</div>`;
	if (outcome === 'blank') return `${box}${report}${head}⏭️ <b>No answer.</b> It was <b>${ans}</b>. ${missed}</div>`;
	return `${box}${report}${head}⌛ <b>Expired.</b> The answer was <b>${ans}</b>.</div>`;
}

/** End-of-battle (or /quizreview) summary: every problem asked, what you answered, and a worked-solution link. */
export function renderReview(log: QuizLogEntry[], maxImages = 6): string {
	if (!log.length) return `<div class="infobox">No quiz questions yet.</div>`;
	const right = log.filter(e => e.outcome === 'correct').length;
	let images = 0;
	const rows = log.map((e, i) => {
		const icon = e.outcome === 'correct' ? '✅' : e.outcome === 'wrong' ? '❌' : '⏭️';
		const you = e.picked || 'no answer';
		const sol = hasSolution(e.q);
		let row = `<div style="margin-top:6px">${icon} <b>${i + 1}.</b> ${esc(e.q.exam)} #${e.q.num} &mdash; you: <b>${esc(you)}</b>, answer: <b>${esc(answerText(e.q))}</b> ` +
			(e.q.sol ? `&mdash; <a href="${esc(e.q.sol)}" target="_blank" rel="noopener">worked solutions</a>` : ``);
		// missed problems are shown with their FAMAT worked solution (up to maxImages); the rest get a button for it
		if (e.outcome !== 'correct' && images < maxImages) {
			images++;
			row += `<div><img src="${imageDataUri(e.q)}" style="${IMG_STYLE};max-width:90%"></div>`;
			if (sol) {
				row += `<div><small><b>Solution:</b></small></div>` +
					`<div><img src="${solutionDataUri(e.q)}" style="${IMG_STYLE};max-width:90%"></div>`;
			}
		} else if (sol) {
			row += `&mdash; <button class="button" name="send" value="/quizsolution ${esc(e.q.id)}">Solution</button>`;
		}
		return row.replace(/^<div style="margin-top:6px">/, `$&<span style="float:right">${reportButton(e.q.id)}</span>`) + `</div>`;
	});
	const famat = log.some(e => e.q.contest === 'famat' || e.q.contest === 'mathcounts');
	return `<div class="infobox"><b>📚 Quiz review: ${right}/${log.length} correct</b>` +
		`<div><small>Problems you missed are shown below` + (famat ? ` with their worked solutions, where the test has them` : ``) +
		(log.every(e => e.q.contest === 'mathcounts') ? `` : `; AMC and AIME entries link to the AoPS solutions`) + `. Something wrong with a problem? Press its &#128681; Report.</small></div>` +
		`${rows.join('')}</div>`;
}
