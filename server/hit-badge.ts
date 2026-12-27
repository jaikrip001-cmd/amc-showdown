/**
 * The number on a problem card that says what multiplies your picked move's damage if you're right: Team Raid and Skills.
 * In Blitz it's the priority the move gets instead (renderPriority).
 * The simulator works out the numbers when the turn starts (sim/hit-preview.ts).
 */
import { Utils } from '../lib/utils';
import { COLORS, multText, priorityColor } from '../sim/battle-counters';
import type { PriorityPreview } from '../sim/blitz-priority';
import type { HitPreview, HitPreviews } from '../sim/hit-preview';

/** The move in a choice like "move 1 +2 terastallize" and what would multiply it; null if there's no number for it. */
export function pickedHit(previews: HitPreviews | null, choice: string): HitPreview | null {
	const words = /^\s*move\s+([^,]+)/i.exec(choice)?.[1].trim().split(/\s+/);
	if (!previews || !words) return null;
	// these change the move or the Pokemon, and the numbers don't cover them
	if (words.slice(1).some(word => /^(mega[xy]?|ultra|zmove|max|dynamax)$/i.test(word))) return null;
	const tera = words.some(word => /^tera(stallize)?$/i.test(word));
	const target = words.slice(1).find(word => /^[+-]?\d$/.test(word));
	if (target && Number(target) !== previews.target) return null;
	const moves = (tera && previews.tera) || previews.moves;
	if (/^\d$/.test(words[0])) return moves[Number(words[0]) - 1] || null;
	const id = toID(words.filter(word => !/^([+-]?\d|tera(stallize)?)$/i.test(word)).join(''));
	return moves.find(hit => hit?.id === id) || null;
}
/** Blitz: the same for its priority. Z- and Max Moves have one of their own, which the numbers don't cover. */
export function pickedPriority(previews: PriorityPreview[] | null, choice: string): PriorityPreview | null {
	const words = /^\s*move\s+([^,]+)/i.exec(choice)?.[1].trim().split(/\s+/);
	if (!previews || !words || words.slice(1).some(word => /^(zmove|max|dynamax)$/i.test(word))) return null;
	if (/^\d$/.test(words[0])) return previews[Number(words[0]) - 1] || null;
	const id = toID(words.filter(word => !/^([+-]?\d|tera(stallize)?|mega[xy]?|ultra)$/i.test(word)).join(''));
	return previews.find(move => move.id === id) || null;
}
/** To notice when they pick another move than the one on the card. */
export function badgeId(hit: HitPreview | null) {
	return hit ? `${hit.id} ${hit.mult}` : '';
}

/** the picture drops this much before a time limit, so it never promises more than you'd get */
const BADGE_EARLY = 0.5;
/**
 * The number as a picture. `steps`: what a right answer multiplies the damage by, as [until this many seconds, multiplier].
 * It steps down by itself, because redrawing the card would clear the answer you're typing. `elapsed`: seconds since the
 * question came up. `key` makes the picture its own, or the browser would show an old one with its clock already running.
 */
export function renderBadge(hit: HitPreview, { steps, height, elapsed = 0, key = '' }: {
	steps: [number, number][], height: number, elapsed?: number, key?: string,
}) {
	const [multY, nameY, multSize] = height < 60 ? [height / 2 + 1, height / 2 + 15, 19] : [height / 2 + 2, height / 2 + 18, 22];
	return drawBadge(steps.map(([until, right]) => {
		const mult = hit.mult * right;
		return { until, color: COLORS.find(([min]) => mult >= min)![1], text: [
			// next to a single row of buttons there's only just room for both lines
			{ text: multText(mult), y: multY, size: multSize, bold: true }, { text: shorten(hit.move), y: nameY, size: 10 },
		] };
	}), { height, elapsed, key, alt: `${hit.move} multiplier` });
}
/**
 * Blitz: the priority the picked move gets for a right answer, in the same place. `steps`: what the answer adds, like above
 * (see prioritySteps in blitz-priority). `picked`: the move's own priority, or null where there's no number for it.
 */
export function renderPriority(picked: PriorityPreview | null, { steps, height, key }: {
	steps: [number, number][], height: number, key: string,
}) {
	return drawBadge(steps.map(([until, added]) => {
		const priority = (picked?.priority || 0) + added;
		return { until, color: priorityColor(priority), text: [
			{ text: `${priority > 0 ? '+' : ''}${priority}`, y: height / 2 - 2, size: Math.min(20 + priority / 10, 30), bold: true },
			{ text: `priority`, y: height / 2 + 14, size: 11 }, { text: shorten(picked?.move || ''), y: height / 2 + 29, size: 10 },
		] };
	}), { height, key, alt: `Your priority if you're right` });
}
function shorten(name: string) {
	return name.length > 13 ? `${name.slice(0, 12).trim()}…` : name;
}
interface Frame { until: number; color: string; text: { text: string, y: number, size: number, bold?: boolean }[] }
function drawBadge(steps: Frame[], { height, elapsed = 0, key = '', alt }: {
	height: number, elapsed?: number, key?: string, alt: string,
}) {
	const fit = (text: string, size: number) => Math.min(size, 105 / text.length).toFixed(1);
	let start = 0;
	let frames = '';
	for (const { until, color, text } of steps) {
		const end = until - BADGE_EARLY - elapsed;
		// each step is drawn over the one before
		if (end > 0) {
			frames += `<g fill="#fff" text-anchor="middle"${start > 0 ? ` visibility="hidden"` : ``}>` +
				(start > 0 ? `<set attributeName="visibility" to="visible" begin="${start.toFixed(1)}s" fill="freeze"/>` : ``) +
				`<rect width="72" height="${height}" rx="8" fill="${color}"/>` +
				text.filter(line => line.text).map(line => `<text x="36" y="${line.y}" font-size="${fit(line.text, line.size)}"` +
					`${line.bold ? ` font-weight="bold"` : ``}>${Utils.escapeHTML(line.text)}</text>`).join('') + `</g>`;
			start = end;
		}
	}
	if (!frames) return '';
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="${height}" font-family="Verdana,Arial,sans-serif">` +
		`<!--${key.replace(/[^a-z0-9]+/gi, '.')}-->${frames}</svg>`;
	return `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="72" height="${height}" ` +
		`alt="${Utils.escapeHTML(alt)}" style="float:right;margin:0 0 0 8px" />`;
}
/** Under the clock, once they've picked another move: the card itself keeps what they've typed. */
export function changedMove(hit: HitPreview | null, right: number) {
	const note = hit ? `<b>${Utils.escapeHTML(hit.move)}</b> would hit for <b>${multText(hit.mult * right)}</b> now.` :
		`The number by the answer box is for the old one.`;
	return `<div style="margin-top:4px">You changed your move. ${note}</div>`;
}
/** The same in Blitz. `added`: what a right answer gives by now */
export function changedPriority(picked: PriorityPreview | null, added: number) {
	const priority = (picked?.priority || 0) + added;
	const note = picked ? `<b>${Utils.escapeHTML(picked.move)}</b> would get <b>${priority > 0 ? '+' : ''}${priority} priority</b> now.` :
		`The number by the answer box is for the old one.`;
	return `<div style="margin-top:4px">You changed your move. ${note}</div>`;
}
