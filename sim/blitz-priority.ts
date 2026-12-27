/**
 * Blitz: the numbers that aren't from the answer itself. Dazzling, Queenly Majesty and Armor Tail take priority off the
 * other side's moves instead of blocking them (the Blitz Priority Mod rule), and the players' cards show what each of their
 * moves starts from. What an answer adds is in quiz-results, and how much that is in server/blitz-priority.
 */
import { wasShown } from './hit-preview';
import type { Battle } from './battle';
import type { Move } from './dex-moves';
import type { Pokemon } from './pokemon';
import type { MoveRequest } from './side';

const GUARDS = ['dazzling', 'queenlymajesty', 'armortail'];
/** what they add to the other side's moves */
export const GUARD_PRIORITY = -5;

export interface PriorityPreview { move: string; id: ID; priority: number }

/** The opponent whose ability slows this move down, if there is one. One that's about to switch out doesn't count. */
export function findGuard(battle: Battle, pokemon: Pokemon, move: Move): Pokemon | null {
	// what ignores these abilities outside Blitz ignores them here too
	const ignores = (move as any).ignoreAbility || pokemon.hasAbility(['moldbreaker', 'teravolt', 'turboblaze']) ||
		(move.category === 'Status' && pokemon.hasAbility('myceliummight'));
	return pokemon.foes().find(foe => foe.hasAbility(GUARDS) && !battle.queue.willSwitch(foe) &&
		(!ignores || foe.hasItem('abilityshield'))) || null;
}

/** Name the abilities that slow down a move this turn, once for each time the Pokemon comes in. */
export function showGuards(battle: Battle) {
	for (const action of battle.queue.list) {
		if (action.choice !== 'move') continue;
		const guard = findGuard(battle, action.pokemon, action.move);
		if (!guard || guard.abilityState.blitzShown) continue;
		guard.abilityState.blitzShown = true;
		battle.add('-ability', guard, guard.getAbility().name);
		battle.add('-message', `${action.pokemon.side.name}'s moves get ${GUARD_PRIORITY} priority!`);
	}
}
/** One of them came in with moves still to go: from Gen 8 on the order is worked out again anyway, before that it isn't. */
export function guardSwitchedIn(battle: Battle) {
	if (battle.gen < 8) {
		for (const action of battle.queue.list) {
			if (action.choice === 'move') battle.getActionSpeed(action);
		}
		battle.queue.sort();
	}
	showGuards(battle);
}

/**
 * Adds `priorities` to the players' move requests: each move's priority before the answer. The server takes it out again.
 * An ability of the opponent's that hasn't been shown isn't counted, or the number would give it away.
 */
export function addPriorityPreviews(battle: Battle) {
	if (battle.gameType !== 'singles') return;
	for (const side of battle.sides) {
		const request = side.activeRequest as MoveRequest | null;
		const pokemon = side.active[0];
		if (!request?.active?.[0] || !pokemon) continue;
		request.priorities = request.active[0].moves.map(({ id }): PriorityPreview => {
			const move = battle.dex.getActiveMove(id);
			let priority = move.priority;
			priority = battle.singleEvent('ModifyPriority', move, null, pokemon, null, null, priority);
			priority = battle.runEvent('ModifyPriority', pokemon, null, move, priority);
			const guard = findGuard(battle, pokemon, move);
			if (guard && !wasShown(battle, guard, guard.getAbility().name)) priority -= GUARD_PRIORITY;
			return { move: move.name, id: move.id, priority };
		});
	}
}
