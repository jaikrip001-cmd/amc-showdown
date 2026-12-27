/**
 * The multiplier counter in the battle log of Team Raid and Skills: everything that multiplied a hit's damage. Just for
 * fun: it reads what the battle worked out (Battle#traceHits) and changes nothing. Only the random damage roll and the
 * moves' own power are left out. Blitz has the priority number instead (showPriorities).
 */
import { Utils } from '../lib/utils';
import { findGuard, GUARD_PRIORITY } from './blitz-priority';
import type { Battle } from './battle';
import type { ActiveMove, HitFactor } from './dex-moves';
import type { Pokemon } from './pokemon';

type Factor = Pick<HitFactor, 'name' | 'mult' | 'effectType' | 'side'>;
interface Hit { side: SideID; name: string; move: string; mult: number; factors: Factor[]; hits: number }

/** the counter's color, from this multiplier up */
export const COLORS: [number, string][] = [[20, '#c2185b'], [10, '#7b1fa2'], [5, '#b45309'], [2, '#2f6fd6'], [0, '#6b7280']];

/** Team Raid: the best hit so far is only worth mentioning from here up. 1.5x is just STAB. */
const BEST_MIN = 2;
/** Small text in the log's own color: the client's <small> is a pale gray. */
const small = (html: string) => `<span style="font-size:8pt">${html}</span>`;

export function multText(mult: number) {
	return `${Number(mult.toFixed(mult < 10 ? 2 : 1))}x`;
}
const product = (factors: Factor[]) => factors.reduce((total, { mult }) => total * mult, 1);

/** `quiz`: what the answers did. The format's or rule's own modifier is the same thing, so the rest leaves it out. */
export function readHit(source: Pokemon, target: Pokemon, move: ActiveMove, quiz: Factor[]): Hit | null {
	const traced = target.getMoveHitData(move).factors;
	// fixed damage, like Seismic Toss: nothing multiplies it
	if (!traced || move.damage || move.damageCallback || move.ohko) return null;
	const merged = new Map<string, Factor>();
	for (const factor of [...quiz, ...traced]) {
		if (['Format', 'Rule'].includes(factor.effectType!)) continue;
		// weather names are run together, like RainDance
		const name = factor.effectType === 'Weather' ? factor.name.replace(/([a-z])([A-Z])/g, '$1 $2') : factor.name;
		const key = `${name}|${factor.side || ''}`;
		merged.set(key, { ...factor, name, mult: (merged.get(key)?.mult || 1) * factor.mult });
	}
	const factors = [...merged.values()].filter(({ mult }) => Math.abs(mult - 1) > 0.005);
	return { side: source.side.id, name: source.side.name, move: move.name, mult: product(factors), factors, hits: 1 };
}

function render(hit: Hit, factors = hit.factors, note = '') {
	const mult = product(factors);
	const color = COLORS.find(([min]) => mult >= min)![1];
	const size = Math.min(12 + Math.floor(mult / 2), 22);
	const title = `<b>${Utils.escapeHTML(hit.name)}</b>'s ${Utils.escapeHTML(hit.move)}` +
		(hit.hits > 1 ? ` (best of ${hit.hits} hits)` : ``);
	const parts = factors.map(factor => `<span style="white-space:nowrap">` +
		`${Utils.escapeHTML(factor.name)} <b>${multText(factor.mult)}</b></span>`);
	return `<div style="padding:2px 0"><span style="display:inline-block;padding:1px 8px;border-radius:10px;` +
		`background:${color};color:#fff;font-weight:bold;font-size:${size}px">${multText(mult)}</span> ` +
		small(title) + note +
		(parts.length ? `<br />${small(parts.join(' &times; '))}` : ``) + `</div>`;
}

/** Show the hit that's waiting, if there is one. Call it after every move (onAfterMove). */
export function showHit(battle: Battle) {
	const hit: Hit | null = (battle as any).counterHit;
	if (!hit) return;
	(battle as any).counterHit = null;
	if ((battle as any).raidDamageMod !== undefined) {
		// Team Raid: one party, so everybody sees everything, and there's a best hit to beat
		const best: Hit | null = (battle as any).counterBest;
		const record = !best || hit.mult > best.mult + 0.005;
		if (record) (battle as any).counterBest = hit;
		// a weak best is still the one to beat, but it's nothing to celebrate
		const note = !best || Math.max(best.mult, hit.mult) < BEST_MIN ? `` : record ? ` <b>New raid best!</b>` :
			` ${small(`Raid best: ${multText(best.mult)} by ${Utils.escapeHTML(best.name)}`)}`;
		battle.add('raw', render(hit, hit.factors, note));
		return;
	}
	// against a player: items and abilities stay secret, except your own
	const seenBy = (side?: SideID) => hit.factors.filter(factor => !factor.side || factor.side === side);
	battle.addSplit(hit.side, ['raw', render(hit, seenBy(hit.side))], ['raw', render(hit, seenBy())]);
}
/** A hit landed. A multi-hit move gets one counter, for its best hit, once it's over. */
export function countHit(battle: Battle, source: Pokemon, target: Pokemon, move: ActiveMove, quiz: Factor[]) {
	const hit = readHit(source, target, move, quiz);
	if (!hit) return;
	if ((battle as any).raidDamageMod !== undefined) {
		// the party sees the boss's items and abilities here, so the number on their next card can count them (hit-preview)
		const seen: string[] = (battle as any).counterSeen ||= [];
		for (const { name, side } of hit.factors) {
			const key = `${target.fullname}|${name}`;
			if (side === target.side.id && !seen.includes(key)) seen.push(key);
		}
	}
	const last: Hit | null = move.multihit ? (battle as any).counterHit : null;
	const best = last && last.mult >= hit.mult ? last : hit;
	best.hits = (last?.hits || 0) + 1;
	(battle as any).counterHit = best;
	if (!move.multihit) showHit(battle);
}
/** The end of a raid: the hit with the biggest multiplier, if any was big. */
export function showBestHit(battle: Battle) {
	showHit(battle);
	const best: Hit | null = (battle as any).counterBest;
	if (!best || best.mult < BEST_MIN) return;
	battle.add('-message', `Biggest multiplier of the raid: ${multText(best.mult)}, from ${best.name}'s ${best.move}!`);
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;
/** the colors of a priority number, from this one up. An answer usually gives something in the 20s, and 180 at most. */
export const PRIORITY_COLORS: [number, string][] = [
	[100, '#c2185b'], [50, '#7b1fa2'], [25, '#b45309'], [1, '#2f6fd6'], [0, '#6b7280'], [-Infinity, '#8d4a00'],
];
export function priorityColor(priority: number) {
	return PRIORITY_COLORS.find(([min]) => priority >= min)![1];
}
/** The number in the log, bigger the higher it is. */
export function priorityChip(priority: number) {
	const size = 14 + Math.min(Math.floor(Math.max(priority, 0) / 12), 14);
	return `<span style="display:inline-block;padding:1px 8px;border-radius:10px;background:${priorityColor(priority)};` +
		`color:#fff;font-weight:bold;font-size:${size}px">${signed(priority)}</span>`;
}
/**
 * Blitz: each player's priority number for the move they just locked in, and where it comes from. Only they see it, so
 * it gives nothing away about their moves, items and abilities.
 */
export function showPriorities(battle: Battle) {
	const slowFirst = 'trickroom' in battle.field.pseudoWeather;
	for (const action of battle.queue.list) {
		if (action.choice !== 'move') continue;
		const { pokemon, move, fractionalPriority } = action;
		const bonus = action.quizPriority || 0;
		const guard = findGuard(battle, pokemon, move);
		const own = battle.dex.moves.get(move.id).priority;
		// fractional priority (Quick Claw, Lagging Tail, ...) only counts among moves with the same number
		const total = Math.round(action.priority - fractionalPriority);
		const boost = total - bonus - own - (guard ? GUARD_PRIORITY : 0);
		const parts = [`${move.name} <b>${signed(own)}</b>`];
		if (boost) {
			const source = move.id === 'grassyglide' ? 'Grassy Terrain' : pokemon.getAbility().name;
			parts.push(`${source} <b>${signed(boost)}</b>`);
		}
		if (bonus) parts.push(`Right answer <b>${signed(bonus)}</b>`);
		if (guard) parts.push(`Opponent's ${guard.getAbility().name} <b>${signed(GUARD_PRIORITY)}</b>`);
		let tie = `On a tie with your opponent, the ${slowFirst ? 'slower' : 'faster'} Pok&eacute;mon goes first`;
		if (slowFirst) tie += ` (Trick Room)`;
		if (Math.abs(fractionalPriority) > 0.01) {
			const item = pokemon.getItem();
			const source = (item as any).onFractionalPriority ? item.name : pokemon.getAbility().name;
			tie = `${source}: you go ${fractionalPriority > 0 ? 'first' : 'last'} if your opponent has the same number`;
		}
		const html = `<div style="padding:2px 0">${priorityChip(total)} ` +
			small(`<b>Your priority</b>: ${parts.join(', ')}<br />${tie}.`) + `</div>`;
		battle.addSplit(pokemon.side.id, ['raw', html]);
	}
}
