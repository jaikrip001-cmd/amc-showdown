/**
 * Checking typed answers (MATHCOUNTS): is what the player typed the same answer as the key?
 *
 * Everything is compared exactly, never as rounded decimals. Any finished form of the right value counts: 3/4 = 0.75,
 * 5 1/4 = 21/4 = 5.25, 2sqrt3 = 2√(3), 32pi = 32π, 1,440 = 1440. A decimal that is only close (0.33 for 1/3) is wrong.
 *
 * An answer has to be finished, so the checker can't be used as a calculator: 17*23, 2^10, 6/8 and sqrt(12) are sent
 * back ('retry') without saying if they are right. So is anything that can't be read. A retry costs nothing but time.
 *
 * Keys that aren't numbers work too: lists and points, times, expressions with variables (any equal form), and words.
 *
 * Nothing in here knows about battles or rounds, so any mode with typed answers can use it: gradeAnswer(key, typed, unit).
 */

interface Fraction { n: bigint; d: bigint }
/** a sum of terms, by what each is multiplied with: "<number under the root>|<power of pi>" -> its coefficient */
type Value = Map<string, Fraction>;
/** why an answer isn't finished */
type Issue = 'simplify' | 'work out' | 'power' | 'scientific';
interface Parsed { value: Value; issue: Issue | null }

export interface Grade {
	result: 'right' | 'wrong' | 'blank' | 'retry';
	/** for 'retry': what to tell the player */
	message?: string;
}

/** longest answer that is read */
export const MAX_LENGTH = 60;
const ALGEBRA_HELP = `Type it like 4k, x+2, 3b/g or 9a^6b^2.`;
const HOW_TO_TYPE = `Type it like 12, -3/4, 2.5, 1 1/4, 2sqrt3 or 3pi.`;
const ISSUES: Record<Issue, string> = {
	'simplify': `Simplify your answer all the way, then send it again.`,
	'work out': `Work it out to one final answer, then send it again. For a mixed number, use a space: 1 1/4.`,
	'power': `Work out the power, then send it again.`,
	'scientific': `Write the number out in full, then send it again.`,
};

function gcd(a: bigint, b: bigint): bigint {
	if (a < 0n) a = -a;
	if (b < 0n) b = -b;
	while (b) [a, b] = [b, a % b];
	return a;
}
function fraction(n: bigint, d = 1n): Fraction {
	const g = gcd(n, d) || 1n;
	return d < 0n ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g };
}
const times = (a: Fraction, b: Fraction) => fraction(a.n * b.n, a.d * b.d);

function addTerm(value: Value, key: string, f: Fraction) {
	const old = value.get(key);
	const sum = old ? fraction(old.n * f.d + f.n * old.d, old.d * f.d) : f;
	if (sum.n) value.set(key, sum);
	else value.delete(key);
}
function same(a: Value, b: Value) {
	return a.size === b.size && [...a].every(([key, f]) => b.get(key)?.n === f.n && b.get(key)?.d === f.d);
}
/** sqrt(n) = out * sqrt(left), with nothing square left under the root */
function squareFactor(n: number) {
	let out = 1, left = n;
	for (let i = 2; i * i <= left; i++) {
		while (left % (i * i) === 0) {
			left /= i * i;
			out *= i;
		}
	}
	return { out, left };
}

function clean(text: string): string {
	return text.toLowerCase()
		.replace(/[−–—]/g, '-')
		.replace(/[×⋅·]/g, '*')
		.replace(/÷/g, '/')
		.replace(/√/g, 'sqrt')
		.replace(/π/g, 'pi')
		.replace(/²/g, '^2').replace(/³/g, '^3')
		.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
		.replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)')
		.replace(/[\\]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/([^.])\.$/, '$1');
}

class Unreadable extends Error {}

/** Reads one number: an integer, decimal, fraction, mixed number, or a sum of terms with roots and pi. */
class Parser {
	private i = 0;
	private issue: Issue | null = null;
	private readonly s: string;
	constructor(text: string) {
		this.s = text;
	}

	static read(text: string): Parsed | null {
		if (!text || text.length > MAX_LENGTH) return null;
		const parser = new Parser(text);
		try {
			const value = parser.special() || parser.sum();
			parser.space();
			return parser.i === text.length ? { value, issue: parser.issue } : null;
		} catch (e) {
			if (e instanceof Unreadable) return null;
			throw e;
		}
	}

	private flag(issue: Issue) {
		this.issue ||= issue;
	}
	private space() {
		while (this.s[this.i] === ' ') this.i++;
	}
	private match(regex: RegExp): RegExpExecArray | null {
		this.space();
		const m = regex.exec(this.s.slice(this.i));
		if (m) this.i += m[0].length;
		return m;
	}

	/** whole answers that are a power (2^10) or in scientific notation (3.2*10^5) */
	private special(): Value | null {
		const m = /^(-?)(?:(\d+(?:\.\d+)?) ?[*x] ?)?(\d+) ?\^ ?(?:(-?\d+)|\((-?\d+)\))$/.exec(this.s);
		if (!m) return null;
		const [, sign, times10, base, e1, e2] = m;
		const exponent = Number(e1 ?? e2);
		if (Math.abs(exponent) * base.length > 100 || (times10 && base !== '10') || base === '0') throw new Unreadable();
		this.i = this.s.length;
		this.flag(times10 ? 'scientific' : 'power');
		const power = BigInt(base) ** BigInt(Math.abs(exponent));
		let f = exponent < 0 ? fraction(1n, power) : fraction(power);
		if (times10) f = times(f, this.decimal(times10));
		if (sign) f = fraction(-f.n, f.d);
		const value: Value = new Map();
		addTerm(value, '1|0', f);
		return value;
	}

	private decimal(text: string): Fraction {
		const [whole, part = ''] = text.replace(/,/g, '').split('.');
		return fraction(BigInt(whole + part), 10n ** BigInt(part.length));
	}

	private sum(): Value {
		const value: Value = new Map();
		const seen = new Set<string>();
		for (let first = true; ; first = false) {
			const sign = this.match(first ? /^[+-]/ : /^[+-](?! ?[+-])/);
			if (!sign && !first) break;
			for (const [key, f] of this.term()) {
				// two terms that could be added up: 17+23, 2pi+3pi
				if (seen.has(key)) this.flag('work out');
				seen.add(key);
				addTerm(value, key, sign?.[0] === '-' ? fraction(-f.n, f.d) : f);
			}
		}
		return value;
	}

	/** [number] [sqrt and pi, or a sum in brackets] [/ number] */
	private term(): Value {
		let coefficient = fraction(1n);
		let isWhole = true;
		let factors = 0;
		const number = this.match(/^(?:\d{1,3}(?:,\d{3})+(?![\d,])|\d+)(?:\.\d+)?|^\.\d+/);
		if (number) {
			factors++;
			const text = number[0].startsWith('.') ? `0${number[0]}` : number[0];
			coefficient = this.decimal(text);
			isWhole = !text.includes('.');
			const mixed = isWhole && this.match(/^(\d+) ?\/ ?(\d+)(?![\d.,])/);
			if (mixed) {
				if (this.s[this.i - mixed[0].length - 1] !== ' ') throw new Unreadable();
				const [top, bottom] = [BigInt(mixed[1]), BigInt(mixed[2])];
				if (!bottom) throw new Unreadable();
				if (top >= bottom || gcd(top, bottom) !== 1n) this.flag('simplify');
				coefficient = fraction(coefficient.n * bottom + top, bottom);
				isWhole = false;
			} else {
				const over = this.match(/^\/ ?(\d{1,3}(?:,\d{3})+(?![\d,])|\d+)(?![\d.,])/);
				if (over) {
					coefficient = this.divide(coefficient, over[1], isWhole);
					isWhole = false;
				}
			}
		}

		let root = 1, pi = 0;
		let inner: Value | null = null;
		for (;;) {
			const star = factors ? this.match(/^\*/) : null;
			const sqrt = this.match(/^sqrt ?(?:\( ?(\d+) ?\)|(\d+))/);
			if (sqrt) {
				const under = Number(sqrt[1] ?? sqrt[2]);
				if (root !== 1) this.flag('simplify');
				if (under < 1 || under * root > 1e9) throw new Unreadable();
				const { out, left } = squareFactor(under * root);
				if (out > 1 || left === 1) this.flag('simplify');
				coefficient = times(coefficient, fraction(BigInt(out)));
				root = left;
			} else if (this.match(/^pi(?![a-z])/) || this.match(/^pi(?=sqrt)/)) {
				if (pi) throw new Unreadable();
				pi = Number(this.match(/^\^ ?(\d)(?!\d)/)?.[1] ?? 1);
			} else if (!inner && this.match(/^\(/)) {
				inner = this.sum();
				if (!this.match(/^\)/)) throw new Unreadable();
				// 2(5) is a calculation, 2(1+sqrt3) isn't
				if (factors && inner.size < 2) this.flag('work out');
			} else {
				// 3*4
				if (star) {
					if (!this.match(/^\d+/)) throw new Unreadable();
					this.flag('work out');
					factors++;
					// the value no longer matters, since the answer is sent back
					continue;
				}
				break;
			}
			factors++;
		}
		if (!factors) throw new Unreadable();

		// everything over a number (2sqrt5/5), or over pi (25/pi, 3/(2pi))
		const over = this.match(/^\/ ?(?:(\d+)(?![\d.,])|\( ?(\d*) ?\*? ?(pi)? ?\)|(pi))/);
		if (over) {
			const [, plain, inBrackets, bracketPi, justPi] = over;
			if (!plain && !inBrackets && !bracketPi && !justPi) throw new Unreadable();
			if (bracketPi || justPi) pi--;
			const bottom = plain || inBrackets;
			if (bottom) {
				// (4+2sqrt3)/2: every part on top has to share the factor before it can be simplified
				const tops = inner ? [...inner.values()].map(f => times(f, coefficient)) : [coefficient];
				if (!BigInt(bottom)) throw new Unreadable();
				if (tops.every(f => f.d === 1n && gcd(f.n, BigInt(bottom)) > 1n) || bottom === '1') this.flag('simplify');
				if (tops.some(f => f.d !== 1n)) this.flag('simplify');
				coefficient = times(coefficient, fraction(1n, BigInt(bottom)));
			}
		}

		const value: Value = new Map();
		for (const [key, f] of inner || new Map([['1|0', fraction(1n)]])) {
			const [innerRoot, innerPi] = key.split('|').map(Number);
			const { out, left } = squareFactor(innerRoot * root);
			if (innerRoot * root > 1e9) throw new Unreadable();
			addTerm(value, `${left}|${innerPi + pi}`, times(times(f, coefficient), fraction(BigInt(out))));
		}
		return value;
	}

	private divide(top: Fraction, bottomText: string, isWhole: boolean): Fraction {
		const bottom = BigInt(bottomText.replace(/,/g, ''));
		if (!bottom) throw new Unreadable();
		if (!isWhole || bottom === 1n || gcd(top.n, bottom) !== 1n) this.flag('simplify');
		return times(top, fraction(1n, bottom));
	}
}

// ---- answers with variables ------------------------------------------------------

/** Is this key an expression like 4k, x+2 or 72/c (not a word, a date or a point's letter)? */
function isAlgebra(key: string) {
	const letters = key.replace(/sqrt|pi/g, ' ');
	return /[a-z]/.test(letters) && !/[a-z]{4}/.test(letters) && /[\d+\-/^(]/.test(key) && /^[\da-z+\-*/^(). =]+$/.test(key) &&
		key.split('=').every(side => evaluate(side, 1) !== null);
}
/** The value of an expression with a made-up number for each letter (a different one each `round`), or null. */
function evaluate(text: string, round: number): number | null {
	const tokens = text.match(/sqrt|pi|\d+(?:\.\d+)?|\.\d+|[a-z]|[-+*/^()]|[^ ]/g) || [];
	let i = 0;
	const atom = (): number => {
		const token = tokens[i++];
		if (token === '(') {
			const value = sum();
			return tokens[i++] === ')' ? value : NaN;
		}
		if (token === 'sqrt') return Math.sqrt(atom());
		if (token === 'pi') return Math.PI;
		if (/^[a-z]$/.test(token)) return 1.3 + ((token.charCodeAt(0) * 0.6180339887 * round) % 1) * 2;
		return /^[\d.]+$/.test(token) ? parseFloat(token) : NaN;
	};
	const power = (): number => {
		const base = atom();
		if (tokens[i] !== '^') return base;
		i++;
		if (tokens[i] !== '-') return base ** power();
		i++;
		return base ** -power();
	};
	const signed = (): number => {
		if (tokens[i] !== '-') return power();
		i++;
		return -signed();
	};
	const product = (): number => {
		let value = signed();
		while (i < tokens.length && !/^[-+)]$/.test(tokens[i])) {
			const operator = /^[*/]$/.test(tokens[i]) ? tokens[i++] : '*';
			value = operator === '/' ? value / signed() : value * signed();
		}
		return value;
	};
	const sum = (): number => {
		let value = product();
		while (tokens[i] === '+' || tokens[i] === '-') value += tokens[i++] === '+' ? product() : -product();
		return value;
	};
	const value = tokens.length ? sum() : NaN;
	return i === tokens.length && Number.isFinite(value) ? value : null;
}
/** Two expressions are the same if they agree whatever the letters stand for; equations may also be rearranged. */
function gradeAlgebra(key: string, typed: string): Grade {
	const difference = (text: string, round: number) => {
		const sides = text.split('=').map(side => evaluate(side, round));
		if (sides.length > 2 || sides.some(side => side === null)) return null;
		return sides.length === 2 ? sides[0]! - sides[1]! : sides[0];
	};
	// "y = 2x" for a key of 2x
	if (!key.includes('=')) typed = typed.replace(/^[a-z] ?= ?/, '');
	const rounds = [1, 2, 3, 4, 5].map(round => [difference(key, round), difference(typed, round)]);
	if (rounds.some(([want, got]) => want === null || got === null)) return { result: 'retry', message: ALGEBRA_HELP };
	if (key.includes('=') !== typed.includes('=')) return { result: key.includes('=') ? 'retry' : 'wrong', message: `Type the whole equation.` };
	const scale = key.includes('=') ? rounds[0][1]! / rounds[0][0]! : 1;
	const right = Number.isFinite(scale) && scale !== 0 &&
		rounds.every(([want, got]) => Math.abs(want! * scale - got!) <= 1e-9 * Math.max(1, Math.abs(got!)));
	return { result: right ? 'right' : 'wrong' };
}

// ---- units ---------------------------------------------------------------------

/** different ways to write the same unit */
const UNITS = [
	['in', 'inch', 'inches'], ['ft', 'foot', 'feet'], ['yd', 'yard', 'yards'], ['mi', 'mile', 'miles'],
	['mm', 'millimeter', 'millimeters'], ['cm', 'centimeter', 'centimeters'], ['m', 'meter', 'meters'],
	['km', 'kilometer', 'kilometers'], ['g', 'gram', 'grams'], ['kg', 'kilogram', 'kilograms'],
	['lb', 'lbs', 'pound', 'pounds'], ['oz', 'ounce', 'ounces'], ['s', 'sec', 'second', 'seconds'],
	['min', 'minute', 'minutes'], ['h', 'hr', 'hrs', 'hour', 'hours'], ['°', 'deg', 'degree', 'degrees'],
	['%', 'percent'], ['$', 'dollar', 'dollars'], ['¢', 'cent', 'cents'], ['mph', 'mi/h', 'miles per hour'],
];
export function isPercent(unit: string) {
	return /^(%|percent)$/i.test(unit.trim());
}
/** Every way to write this unit, longest first. */
function unitNames(unit: string): string[] {
	// "sq inches" and "square inches" are inches^2
	const u = clean(unit).replace(/^(?:sq\.?|square) (.+)$/, '$1^2').replace(/^(?:cu\.?|cubic) (.+)$/, '$1^3');
	if (!u) return [];
	const names = new Set([u, u.replace(/s$/, ''), `${u}s`]);
	const power = /^(.*?) ?\^([23])$/.exec(u);
	const word = power ? (power[2] === '2' ? ['square ', 'sq '] : ['cubic ', 'cu ']) : [];
	const base = power ? power[1] : u;
	for (const name of UNITS.find(group => group.includes(base)) || [base]) {
		if (power) for (const w of [...word.map(x => x + name), `${name}^${power[2]}`, `${name} ^${power[2]}`]) names.add(w);
		else names.add(name);
	}
	return [...names].filter(Boolean).sort((a, b) => b.length - a.length);
}
/** Drop the question's own unit from the end ("12 cm"), or a dollar sign from the front. */
function dropUnit(text: string, unit: string): string {
	text = text.replace(/^(-?) ?\$ ?/, '$1');
	for (const name of unitNames(unit)) {
		if (!text.endsWith(name)) continue;
		const rest = text.slice(0, -name.length).trim();
		if (/(\d|\)|pi)$/.test(rest)) return rest;
	}
	return text;
}

const ANY_UNIT = (() => {
	const names = [...UNITS.flat(), 'unit', 'units'].sort((a, b) => b.length - a.length)
		.map(name => name.replace(/ /g, ' ?').replace('$', '\\$'));
	return new RegExp(`(\\d|\\)|pi) ?(?:(?:sq\\.?|square|cu\\.?|cubic) ?)?(${names.join('|')})(?: ?\\^ ?[23])?$`);
})();
/**
 * For keys that don't say what their unit is: a typed answer without the unit at its end, whichever one it is
 * ("4%", "90°", "12 sq in"), and whether that was a percent sign.
 */
export function dropAnyUnit(typed: string): { text: string, percent: boolean } {
	const text = clean(typed);
	const unit = ANY_UNIT.exec(text)?.[2];
	return { text: unit ? text.replace(ANY_UNIT, '$1') : text, percent: !!unit && isPercent(unit) };
}

// ---- grading -------------------------------------------------------------------

/** (2, 3) or {1, 2} or 3, 5 and 7: the parts of a key with more than one, or null */
function listParts(key: string): { parts: string[], ordered: boolean } | null {
	const brackets = /^([([{])(.*)[)\]}]$/.exec(key);
	const inside = brackets ? brackets[2] : key;
	const parts = brackets ? inside.split(/,(?!\d{3}(?!\d))|, | and /) : inside.split(/, (?:and )?| and |;/);
	if (parts.length < 2 || !parts.every(part => Parser.read(part.trim()))) return null;
	return { parts: parts.map(part => part.trim()), ordered: !!brackets && brackets[1] !== '{' };
}

function gradeList(key: { parts: string[], ordered: boolean }, typed: string): Grade {
	const inside = typed.replace(/^[([{]\s*|\s*[)\]}]$/g, '');
	const parts = inside.split(/\s*(?:,\s*and\b|,|;|\band\b)\s*/).filter(Boolean);
	const read = parts.map(part => Parser.read(part));
	if (!parts.length || read.some(p => !p)) {
		return { result: 'retry', message: key.ordered ? `Type it like (2, 3).` : `Type the numbers with commas, like 2, 3, 5.` };
	}
	const issue = read.find(p => p!.issue)?.issue;
	if (issue) return { result: 'retry', message: ISSUES[issue] };
	if (parts.length !== key.parts.length) return { result: 'wrong' };
	const left = read.map(p => p!.value);
	for (const part of key.parts) {
		const want = Parser.read(part)!.value;
		const at = key.ordered ? (same(left[0], want) ? 0 : -1) : left.findIndex(value => same(value, want));
		if (at < 0) return { result: 'wrong' };
		left.splice(at, 1);
	}
	return { result: 'right' };
}

const squash = (s: string) => s.replace(/[\s.,'"‘’]/g, '');

/** 9:30, with a.m. or p.m. in the key or as its unit. */
function gradeTime(key: string, typed: string, unit: string): Grade | null {
	const time = /^(\d{1,2}):(\d\d)([ap]m)?$/.exec(squash(key));
	const half = time?.[3] || /^[ap]m$/.exec(squash(clean(unit)))?.[0];
	const got = /^(\d{1,2})(?::(\d\d))?([ap]m?)?$/.exec(squash(typed));
	if (!time || !got) return null;
	if (!got[2] && !got[3] && !half) return null;
	const gotHalf = got[3] ? got[3][0] + 'm' : '';
	// the card shows the unit, so only a half that's part of the key itself has to be typed
	if (time[3] && !gotHalf) return { result: 'retry', message: `Add a.m. or p.m.` };
	const right = Number(got[1]) === Number(time[1]) && (got[2] || '00') === time[2] && (!half || !gotHalf || gotHalf === half);
	return { result: right ? 'right' : 'wrong' };
}

/** Ratios and words: compared as text, without spaces, dots and capitals. */
function gradeText(key: string, typed: string): Grade {
	const ratio = /^\d+( ?: ?\d+)+$/.test(key);
	if (ratio) typed = typed.replace(/\bto\b|\//g, ':');
	const [k, t] = [squash(key), squash(typed)];
	return { result: k === t ? 'right' : 'wrong' };
}

function gradeOne(key: string, typed: string, unit: string): Grade {
	// "20 (June)", "54.4 (°F)": a number with a note
	const cleanKey = clean(key).replace(/^(-?)\$ ?/, '$1').replace(/^([-\d.,/ ]*\d) \([a-z°]+\)$/, '$1');
	const want = Parser.read(isPercent(unit) ? cleanKey.replace(/ ?%$/, '') : cleanKey);
	if (!want) {
		const list = listParts(cleanKey);
		if (list) return gradeList(list, typed);
		const time = gradeTime(cleanKey, typed, unit);
		if (time) return time;
		const name = unitNames(unit).find(n => typed.endsWith(` ${n}`));
		const text = name ? typed.slice(0, -name.length).trim() : typed;
		return isAlgebra(cleanKey) ? gradeAlgebra(cleanKey, text) : gradeText(cleanKey, text);
	}

	// a stray ° or $ at the end never matters
	let text = dropUnit(typed, unit).replace(/(\d|\)|pi) ?[°$]$/, '$1');
	// 25% for a key of 1/4, or 4% for a key of 4 that doesn't say it's a percentage
	const percent = !isPercent(unit) && /^(.*\d) ?(?:%|percent)$/.exec(text);
	if (percent) text = percent[1];
	const got = Parser.read(text);
	if (!got) {
		const hasWords = /[a-z°²³]/.test(text.replace(/sqrt|pi/g, ''));
		return { result: 'retry', message: hasWords ? `Type only the number, without other units or words.` :
			`That can't be read as a finished answer. ${HOW_TO_TYPE}` };
	}
	// a power or scientific notation is only a finished answer when the key is written that way
	if (got.issue && got.issue !== want.issue) return { result: 'retry', message: ISSUES[got.issue] };
	if (percent && !unit && same(got.value, want.value)) return { result: 'right' };
	if (percent) for (const [k, f] of got.value) got.value.set(k, times(f, fraction(1n, 100n)));
	return { result: same(got.value, want.value) ? 'right' : 'wrong' };
}

/**
 * Grade what a player typed against the key; "|" in a key separates different accepted answers. `accept`: other answers
 * that also count, but aren't shown as the answer ("Aug" for August).
 */
export function gradeAnswer(key: string, typed: string, unit = '', accept: string[] = []): Grade {
	const text = clean(typed);
	if (!text) return { result: 'blank' };
	if (text.length > MAX_LENGTH) return { result: 'retry', message: `That's too long. ${HOW_TO_TYPE}` };
	const keys = key.split('|');
	// written just like the key, whatever that looks like (a space between digits matters: 5 1/4 isn't 51/4)
	const plain = (s: string) => s.replace(/['"‘’]/g, '').replace(/ (?!\d)|(?<!\d) /g, '');
	if ([...keys, ...accept].some(k => plain(clean(k)) === plain(text))) return { result: 'right' };
	if (accept.some(k => gradeOne(k, text, unit).result === 'right')) return { result: 'right' };
	const grades = keys.map(alternative => gradeOne(alternative, text, unit));
	return grades.find(g => g.result === 'right') || grades.find(g => g.result === 'retry') || { result: 'wrong' };
}

/** The key for people to read: 2sqrt(13) -> 2√13, with its unit. */
export function showAnswer(key: string, unit = ''): string {
	const text = key.split('|').map(k => k.trim().replace(/\bsqrt|sqrt/g, '√').replace(/√\((\d+)\)/g, '√$1')).join(' or ');
	if (!unit) return text;
	if (unit === '$') return `$${text.replace(/^\$/, '')}`;
	if (isPercent(unit)) return `${text.replace(/ ?%$/, '')}%`;
	return `${text} ${unit.replace(/\^2/g, '²').replace(/\^3/g, '³')}`;
}
