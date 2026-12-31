/**
 * Two timer settings that each player picks for themselves, on the /amchome card or with a command:
 *
 * - Time (/quiztime): a limit for every problem or a multiplier, instead of the server's time. It's read when a battle starts,
 *   and only changes that player's own clock; the opponent is told. In a Team Raid the host's counts for the whole party.
 *   Ranked and tournament battles keep the normal time, and so do Blitz (a race on one clock) and Team Meteor.
 *   An answer that had more than the normal time doesn't change math ratings, as in Study mode.
 * - Warning (/quizwarning): how long before the end the clock warns them. It can be changed any time.
 *
 * Both are kept in memory, like the problem level.
 */

/** A player's own time: one of the two is set. */
export interface Clock {
	/** times the normal time */
	scale?: number;
	/** seconds for every problem */
	limit?: number;
}

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 3;
/** the shortest and longest a problem can be set to. One that normally takes longer than the longest keeps its time. */
export const MIN_SECONDS = 10;
export const MAX_SECONDS = 300;
export const CLOCK_USAGE = `a multiplier from ${MIN_SCALE}x to ${MAX_SCALE}x (like 1.5x), ` +
	`seconds from ${MIN_SECONDS} to ${MAX_SECONDS} (like 90), or normal`;

/** seconds left when the warning starts, unless they pick something else */
export const DEFAULT_WARNING = 10;
export const MAX_WARNING = 60;
export const WARNING_USAGE = `on, off, or how many seconds before the end, from 1 to ${MAX_WARNING}`;

const clocks = new Map<string, Clock>();
const warnings = new Map<string, number>();

/** "1.5x", "x2", "90", "90s", "2 min", "normal" (null) -> a clock; undefined if it can't be read or is out of range */
export function parseClock(text: string): Clock | null | undefined {
	const t = text.toLowerCase().replace(/\s/g, '');
	if (['normal', 'default', 'off', 'reset', '1x', 'x1'].includes(t)) return null;
	const scale = /^(?:(\d*\.?\d+)x|x(\d*\.?\d+))$/.exec(t);
	if (scale) {
		const value = Number(scale[1] || scale[2]);
		return value >= MIN_SCALE && value <= MAX_SCALE ? { scale: value } : undefined;
	}
	const limit = /^(\d+)(s|secs?|seconds?|m|mins?|minutes?)?$/.exec(t);
	if (!limit) return undefined;
	const seconds = Number(limit[1]) * (limit[2]?.startsWith('m') ? 60 : 1);
	return seconds >= MIN_SECONDS && seconds <= MAX_SECONDS ? { limit: seconds } : undefined;
}
export function getClock(userid: string): Clock | null {
	return clocks.get(userid) || null;
}
export function setClock(userid: string, clock: Clock | null) {
	if (clock) clocks.set(userid, clock);
	else clocks.delete(userid);
}
/** What parseClock reads back: "1.5x", "90" or "normal" */
export function clockId(clock: Clock | null): string {
	if (!clock) return 'normal';
	return clock.scale ? `${clock.scale}x` : `${clock.limit!}`;
}
/** "1.5x time", "90 seconds for every problem" or "the normal time" */
export function clockName(clock: Clock | null): string {
	if (!clock) return 'the normal time';
	return clock.scale ? `${clock.scale}x time` : `${clock.limit!} seconds for every problem`;
}
/** How long a problem gets with this clock, if it normally gets `normal` seconds. */
export function secondsWith(clock: Clock | null, normal: number): number {
	if (!clock) return normal;
	const seconds = clock.limit || Math.round(normal * clock.scale! / 5) * 5;
	return Math.min(Math.max(seconds, MIN_SECONDS), Math.max(MAX_SECONDS, normal));
}

/** "on", "off", "20", "20s" -> seconds (0 = off); null if it can't be read or is out of range */
export function parseWarning(text: string): number | null {
	const t = text.toLowerCase().replace(/\s/g, '');
	if (t === 'off') return 0;
	if (t === 'on') return DEFAULT_WARNING;
	const seconds = Number(/^(\d+)(?:s|secs?|seconds?)?$/.exec(t)?.[1]);
	return seconds >= 1 && seconds <= MAX_WARNING ? seconds : null;
}
export function getWarning(userid: string): number {
	return warnings.get(userid) ?? DEFAULT_WARNING;
}
export function setWarning(userid: string, seconds: number) {
	warnings.set(userid, seconds);
}
/** Is it time to warn them? Never before half of the problem's time is gone, so a short one isn't a warning from the start. */
export function warns(userid: string, left: number, total: number): boolean {
	return left <= Math.min(getWarning(userid), total / 2);
}

const CLOCK_OPTIONS = ['normal', '0.5x', '1.5x', '2x', '3x', '30', '60', '90', '120', '180', '300'];
const WARNING_OPTIONS = [0, 5, 10, 20, 30, 60];

/**
 * The choices of each menu on the card, with the current one added if it was typed. The times are in two rows: normal and the
 * multipliers, then the fixed limits (['', ''] is the row break, see QuizGate.picker).
 */
export function clockOptions(current: Clock | null): [string, string][] {
	const ids = [...CLOCK_OPTIONS];
	if (!ids.includes(clockId(current))) ids.push(clockId(current));
	const inOrder = ids.slice(1).sort((a, b) => parseFloat(a) - parseFloat(b));
	return [
		['normal', 'Normal'], ...inOrder.filter(id => id.endsWith('x')).map(id => [id, id] as [string, string]),
		['', ''], ...inOrder.filter(id => !id.endsWith('x')).map(id => [id, `${id}s`] as [string, string]),
	];
}
export function warningOptions(current: number): [string, string][] {
	return [...new Set([...WARNING_OPTIONS, current])].sort((a, b) => a - b)
		.map(seconds => [seconds ? `${seconds}` : 'off', seconds ? `${seconds}s left` : 'Off']);
}
