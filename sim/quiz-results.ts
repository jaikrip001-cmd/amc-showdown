/** What a quiz answer does in the battle: `>quizresult` (see sim/battle-stream.ts). */
import type { Battle } from './battle';
import { Utils } from '../lib/utils';
import { priorityChip, showPriorities } from './battle-counters';
import { showGuards } from './blitz-priority';
import type { Side } from './side';

/**
 * Quiz Gate: `>quizresult p1 wrong atk` / `>quizresult p1 blank` (time ran out) / `>quizresult p1 skip` (Team Raid)
 * p1 is the player who answered. On "wrong", their opponent's active Pokemon gets +1 in the given stat.
 * An optional 4th word names the side that gets the boost.
 * Stat `none`: no boost (Team Raid: `>quizresult p2 wrong none`).
 * In Blitz it waits until the turn starts (see BLITZ_EVENTS), so the other player learns nothing while they pick.
 */
export function quizResult(battle: Battle, message: string, now = false) {
	const hold: { [sideid: string]: string } | undefined = (battle as any).quizHold;
	const [slot, outcome, stat, foeSlot] = message.trim().split(/\s+/);
	const sideIndex = parseInt(slot.slice(1)) - 1;
	const side = battle.sides[sideIndex];
	if (!side) return;
	if (hold && !now) {
		hold[side.id] = message;
		if (outcome !== 'right') delete (battle as any).quizAnswers[side.id];
		return;
	}
	if (outcome === 'blank') {
		battle.add('-message', `${side.name} didn't answer in time! A random move was used.`);
		return;
	}
	if (outcome === 'skip') {
		battle.add('-message', `${side.name} skipped the question! A random move was used.`);
		return;
	}
	if (outcome === 'right') {
		// the 1v1 quiz bot's right answers: `>quizresult p2 right AMC 10 2019 A #14`
		const label = message.trim().split(/\s+/).slice(2).join(' ');
		battle.add('-message', `${side.name} got ${label || 'the problem'} right!`);
		return;
	}
	if (outcome !== 'wrong') return;
	if (stat === 'none') {
		battle.add('-message', `${side.name} got the answer wrong! A random move was used.`);
		return;
	}
	if (!['atk', 'def', 'spa', 'spd'].includes(stat)) {
		battle.add(`||<<< Error: Invalid quizresult stat "${stat}" (only atk, def, spa, spd)`);
		return;
	}
	const foe = foeSlot && /^p[1-4]$/.test(foeSlot) ?
		battle.sides[parseInt(foeSlot.slice(1)) - 1] : battle.sides[sideIndex % 2 === 0 ? 1 : 0];
	quizBoost(battle, side, foe, stat, 1, `${side.name} got the answer wrong! A random move was used`);
}
/** A wrong answer: `foe`'s active Pokemon gets the boost, or a Dunce Cap holder on `side` takes the drop instead. */
export function quizBoost(
	battle: Battle, side: Side, foe: Side | null, stat: string, stages: number, message: string
) {
	const names: Record<string, string> = { atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def' };
	// Dunce Cap: the holder takes the -1 itself instead of boosting the foe (same random stat)
	const dunce = side.active.find(p => p && !p.fainted && p.hasItem('duncecap'));
	if (dunce) {
		battle.add('-message', `${message}.`);
		if (dunce.hasAbility('contrary')) {
			// easter egg: Contrary flips the drop into a rise
			battle.add('-message', `${dunce.name}'s Dunce Cap activated! Wait—Contrary turned its confusion into confidence!`);
			const rise = dunce.boostBy({ [stat]: stages } as SparseBoostsTable);
			if (rise) battle.add('-boost', dunce, stat, rise, '[silent]');
			return;
		}
		battle.add('-message', `${dunce.name}'s Dunce Cap activated! Its ${names[stat]} fell!`);
		const change = dunce.boostBy({ [stat]: -stages } as SparseBoostsTable);
		// keep the client's stat display in step, without its own "fell" line
		if (change) battle.add('-unboost', dunce, stat, -change, '[silent]');
		return;
	}
	const target = foe?.active.find(p => p && !p.fainted);
	if (!target) {
		battle.add('-message', `${message}.`);
		return;
	}
	battle.add('-message', `${message}, and ${foe!.name}'s ${target.name} gets +${stages} ${names[stat]}!`);
	battle.boost({ [stat]: stages } as SparseBoostsTable, target);
}

/**
 * MATHCOUNTS Blitz: nobody can see that the other player answered, or how it went, until both moves are locked in.
 * For the Blitz formats (config/formats.ts). The MATHCOUNTS Blitz Mod rule (data/rulesets.ts) does the same.
 */
export const BLITZ_EVENTS = {
	onBegin(this: Battle) {
		(this as any).quizHold = {};
		(this as any).quizAnswers = {};
	},
	onBeforeTurn(this: Battle) {
		startBlitzTurn(this);
	},
};
/**
 * Blitz: `>quizpriority p1 28 19400 Medium`, a right answer that gives +28, for a Medium question answered in 19.4 seconds.
 * 0 is one for switching, which has no move to give it to.
 * Like the result, it stays secret until the turn starts.
 */
export function quizPriority(battle: Battle, message: string) {
	const answers: { [sideid: string]: Answer } | undefined = (battle as any).quizAnswers;
	const [sideid, priority, ms, ...tier] = message.trim().split(/\s+/);
	if (!answers || !battle.sides.some(side => side.id === sideid)) return;
	if (Number(priority) > 0) answers[sideid] = { priority: Number(priority), ms: Number(ms), tier: tier.join(' ') };
	else delete answers[sideid];
}
interface Answer { priority: number; ms: number; tier: string }

/** Add these sides' priority to their moves this turn. Returns the sides that have a move to use it on. */
function addPriority(battle: Battle, priorities: { [sideid: string]: number }) {
	const helped = new Set<Side>();
	for (const action of battle.queue.list) {
		if (action.choice !== 'move') continue;
		const priority = priorities[action.pokemon.side.id];
		if (priority) {
			// it's kept when the queue is sorted again mid-turn, and isn't the move's own priority, so Psychic Terrain, Quick
			// Guard and the like don't block a move for being answered fast
			action.quizPriority = priority;
			helped.add(action.pokemon.side);
		}
		battle.getActionSpeed(action);
	}
	battle.queue.sort();
	return battle.sides.filter(side => helped.has(side));
}
/**
 * Team Raid with Speed Priority: everyone who answered fast enough (`first=` in `>raidmult`) moves with +1 priority.
 * They race the boss, not each other. BeforeTurn runs once for each active Pokemon, so the first one uses the list up.
 */
export function raceRaid(battle: Battle) {
	const first: string[] = (battle as any).raidFirst || [];
	(battle as any).raidFirst = [];
	if (!first.length) return;
	const names = addPriority(battle, Object.fromEntries(first.map(id => [id, 1]))).map(side => side.name);
	if (!names.length) return;
	const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
	battle.add('-message', `Fast answer${names.length > 1 ? 's' : ''}! ${list} get${names.length > 1 ? '' : 's'} +1 priority this turn.`);
}
/** Everyone who answered right gets their priority for the moves they picked, and the log says how much. */
function addAnswers(battle: Battle) {
	const answers: { [sideid: string]: Answer } = (battle as any).quizAnswers || {};
	(battle as any).quizAnswers = {};
	const priorities = Object.fromEntries(Object.entries(answers).map(([sideid, { priority }]) => [sideid, priority]));
	const sides = addPriority(battle, priorities).sort((a, b) => priorities[b.id] - priorities[a.id]);
	for (const side of sides) {
		const { priority, ms, tier } = answers[side.id];
		const bolts = '&#9889;'.repeat(Math.min(Math.floor(priority / 30), 6));
		const question = `${tier === 'Easy' ? 'an' : 'a'} <b>${Utils.escapeHTML(tier)}</b> question`;
		const text = `<b>${Utils.escapeHTML(side.name)}</b> got ${question} right in <b>${(ms / 1000).toFixed(1)}s</b>`;
		battle.add('raw', `<div style="padding:2px 0">${priorityChip(priority)} ${text} ${bolts}</div>`);
	}
}
/** both moves are locked in: say what the answers did */
export function startBlitzTurn(battle: Battle) {
	const held: { [sideid: string]: string } = (battle as any).quizHold || {};
	(battle as any).quizHold = {};
	for (const side of battle.sides) {
		if (held[side.id]) quizResult(battle, held[side.id], true);
	}
	// BeforeTurn runs once for each active Pokemon
	if ((battle as any).priorityTurn === battle.turn) return;
	(battle as any).priorityTurn = battle.turn;
	addAnswers(battle);
	showGuards(battle);
	showPriorities(battle);
}
