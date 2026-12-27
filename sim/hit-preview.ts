/**
 * Team Raid and Skills: what multiplies the damage of each move you could pick, for the number next to the answer box. It's
 * worked out on a copy of the battle when the turn starts, so it can't change anything (no used-up items, no random numbers
 * drawn). What the answer itself does isn't in it, and nor is anything about the target that the player hasn't seen yet.
 */
import { toID } from './dex';
import { State } from './state';
import { readHit } from './battle-counters';
import { addPriorityPreviews } from './blitz-priority';
import type { Battle } from './battle';
import type { MoveRequest, Side } from './side';
import type { Pokemon } from './pokemon';

export interface HitPreview { move: string; id: ID; mult: number; factors: { name: string, mult: number }[] }
export interface HitPreviews {
	/** the position of the Pokemon they're for (in a raid, the boss), as in "move 1 +2" */
	target: number;
	/** in the order of the request's moves; null: a status move, or one with fixed damage */
	moves: (HitPreview | null)[];
	/** the same after Terastallizing */
	tera?: (HitPreview | null)[];
}

/** Has the battle log named this item or ability of theirs? Private lines are skipped. */
export function wasShown(battle: Battle, pokemon: Pokemon, name: string) {
	if ((battle as any).counterSeen?.includes(`${pokemon.fullname}|${name}`)) return true;
	const ident = `${pokemon.side.id}a: ${pokemon.name}`;
	const idents = [ident, `${pokemon}`];
	return battle.log.some((line, i) => idents.some(id => line.includes(id)) &&
		(line.endsWith(`|${name}`) || line.includes(`|${name}|`) || line.includes(`: ${name}`)) &&
		!battle.log[i - 1]?.startsWith('|split|'));
}

/** A copy to try moves on: nothing is random, used up or sent. */
function copyBattle(battle: Battle) {
	const state: AnyObject = State.serializeBattle(battle);
	// the copy has no use for its history, and no requests
	Object.assign(state, { log: [], inputLog: [], messageLog: [], requestState: '' });
	for (const side of state.sides) side.activeRequest = null;
	const copy = State.deserializeBattle(JSON.stringify(state));
	copy.randomChance = (numerator, denominator) => numerator >= denominator;
	copy.randomizer = damage => damage;
	for (const pokemon of copy.getAllActive()) {
		// a Berry that weakens the hit counts, but it's still there for the next move we try
		pokemon.eatItem = () => true;
		pokemon.useItem = () => true;
	}
	return copy;
}

function previewMove(battle: Battle, source: Pokemon, target: Pokemon, id: string): HitPreview | null {
	let move = battle.dex.getActiveMove(id);
	if (move.category === 'Status') return null;
	source.stellarBoostedTypes = [];
	battle.setActiveMove(move, source, target);
	battle.singleEvent('ModifyType', move, null, source, target, move, move);
	battle.singleEvent('ModifyMove', move, null, source, target, move, move);
	move = battle.runEvent('ModifyType', source, target, move, move);
	move = battle.runEvent('ModifyMove', source, target, move, move);
	if (!move) return null;
	move.hit = 1;
	move.spreadHit = source.getMoveTargets(move, target).targets.length > 1;
	battle.hitFactors = [];
	const damage = battle.actions.getDamage(source, target, move, true);
	target.getMoveHitData(move).factors = battle.hitFactors;
	battle.hitFactors = null;
	if (damage === false) return { move: move.name, id: toID(id), mult: 0, factors: [{ name: 'No effect', mult: 0 }] };
	const hit = damage ? readHit(source, target, move, []) : null;
	return hit && {
		move: hit.move, id: toID(id), mult: hit.mult, factors: hit.factors.map(({ name, mult }) => ({ name, mult })),
	};
}

/** Hide from the copy what this player can't know about the target. Leaving the number out instead would give it away too. */
function hideUnseen(battle: Battle, target: Pokemon, copy: Pokemon) {
	if (!wasShown(battle, target, target.getItem().name)) copy.item = '' as ID;
	if (!wasShown(battle, target, target.getAbility().name)) copy.ability = '' as ID;
	// Illusion: it has the types it looks like it has
	if (copy.illusion && !copy.terastallized) copy.types = [...copy.illusion.species.types];
}

/** Adds each of these sides' `hitPreviews` against the target to its move request. */
function previewSides(battle: Battle, sides: Side[], target: Pokemon | null | undefined) {
	if (!target || target.fainted) return;
	const copy = copyBattle(battle);
	const copiedTarget = copy.sides[target.side.n]!.active[target.position];
	hideUnseen(battle, target, copiedTarget);
	for (const side of sides) {
		const request = side.activeRequest as MoveRequest | null;
		const active = request?.active?.[0];
		const source = copy.sides[side.n]!.active[0];
		if (!active || !source || source.fainted) continue;
		const tryAll = () => active.moves.map(({ id }) => {
			try {
				return previewMove(copy, source, copiedTarget, id);
			} catch {
				return null;
			}
		});
		const previews: HitPreviews = { target: source.getLocOf(copiedTarget), moves: tryAll() };
		if (active.canTerastallize) {
			source.terastallized = active.canTerastallize;
			previews.tera = tryAll();
			source.terastallized = undefined;
		}
		request.hitPreviews = previews;
	}
}

/** Adds `hitPreviews` (in Blitz, `priorities`) to the players' move requests. The server takes it out again before they get them. */
export function addHitPreviews(battle: Battle) {
	try {
		if ((battle as any).raidDamageMod !== undefined) {
			previewSides(battle, battle.sides.slice(0, 3), battle.sides[3]?.active[0]);
		} else if ((battle as any).skillsDamage && battle.gameType === 'singles') {
			// a copy for each player, as each one knows different things
			for (const side of battle.sides) previewSides(battle, [side], side.foe.active[0]);
		} else if ((battle as any).quizHold) {
			addPriorityPreviews(battle);
		}
	} catch (err) {
		// just for fun, so never worth stopping a battle for
		battle.debug(`No hit previews: ${err as any}`);
	}
}
