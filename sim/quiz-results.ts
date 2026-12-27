/** What a quiz answer does in the battle: `>quizresult` (see sim/battle-stream.ts). */
import type { Battle } from './battle';
import { showPriorities } from './battle-counters';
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
		if (outcome !== 'right') delete (battle as any).quizSpeed[side.id];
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
		(this as any).quizSpeed = {};
	},
	onBeforeTurn(this: Battle) {
		startBlitzTurn(this);
	},
};
/**
 * Blitz: `>quizspeed p1 8200`, a right answer for a move that took 8.2 seconds.
 * 0 is one for switching, which doesn't race.
 * Like the result, it stays secret until the turn starts.
 */
export function quizSpeed(battle: Battle, message: string) {
	const speeds: { [sideid: string]: number } | undefined = (battle as any).quizSpeed;
	const [sideid, time] = message.trim().split(/\s+/);
	if (!speeds || !battle.sides.some(side => side.id === sideid)) return;
	const ms = Number(time);
	if (ms > 0) speeds[sideid] = ms;
	else delete speeds[sideid];
}
/** These sides' moves get +1 priority this turn. Returns the sides that have a move to use it on. */
function addPriority(battle: Battle, sides: Side[]) {
	const helped = new Set<Side>();
	for (const action of battle.queue.list) {
		if (action.choice !== 'move' || !sides.includes(action.pokemon.side)) continue;
		// fractionalPriority is kept when the queue is sorted again mid-turn. It only decides the order, so Psychic Terrain
		// and abilities like Armor Tail don't block a move for being answered fast.
		action.fractionalPriority += 1;
		action.priority += 1;
		helped.add(action.pokemon.side);
	}
	battle.queue.sort();
	return sides.filter(side => helped.has(side));
}
/**
 * Team Raid with Speed Priority: everyone who answered fast enough (`first=` in `>raidmult`) moves with +1 priority.
 * They race the boss, not each other. BeforeTurn runs once for each active Pokemon, so the first one uses the list up.
 */
export function raceRaid(battle: Battle) {
	const first: string[] = (battle as any).raidFirst || [];
	(battle as any).raidFirst = [];
	if (!first.length) return;
	const names = addPriority(battle, battle.sides.filter(side => first.includes(side.id))).map(side => side.name);
	if (!names.length) return;
	const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
	battle.add('-message', `Fast answer${names.length > 1 ? 's' : ''}! ${list} get${names.length > 1 ? '' : 's'} +1 priority this turn.`);
}
/** When everyone answered right and uses a move, the fastest one's moves get +1 priority this turn. */
function raceForPriority(battle: Battle) {
	const speeds: { [sideid: string]: number } = (battle as any).quizSpeed || {};
	(battle as any).quizSpeed = {};
	(battle as any).quizFastest = '';
	const moves = battle.queue.list.flatMap(action => action.choice === 'move' ? [action] : []);
	const racers = battle.sides.filter(side => speeds[side.id] && moves.some(action => action.pokemon.side === side));
	if (racers.length < 2 || racers.length < battle.sides.length) return;
	racers.sort((a, b) => speeds[a.id] - speeds[b.id]);
	const [first, second] = racers;
	if (speeds[first.id] === speeds[second.id]) return;
	(battle as any).quizFastest = first.id;
	addPriority(battle, [first]);
	const seconds = (side: Side) => `${(speeds[side.id] / 1000).toFixed(1)}s`;
	battle.add('-message', `${first.name} answered faster (${seconds(first)} to ${seconds(second)}): +1 priority this turn!`);
}
/** both moves are locked in: say what the answers did */
export function startBlitzTurn(battle: Battle) {
	const held: { [sideid: string]: string } = (battle as any).quizHold || {};
	(battle as any).quizHold = {};
	for (const side of battle.sides) {
		if (held[side.id]) quizResult(battle, held[side.id], true);
	}
	raceForPriority(battle);
	showPriorities(battle);
}
