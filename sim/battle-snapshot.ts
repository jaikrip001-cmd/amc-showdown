/**
 * Saving a battle and bringing it back in another process, for server restarts (server/battle-saves.ts).
 *
 * A battle comes back by playing its input log again: the same inputs and the same seed give the same battle. That stops
 * being true when an update changes a move, an ability or the rules, so the snapshot also has a fingerprint of how
 * things stood. If the replayed battle doesn't match it, it isn't the same battle anymore and must not be used.
 */
import type { Battle } from './battle';

export interface BattleSnapshot {
	inputLog: string[];
	/** choices made for the turn that hasn't started yet, which the input log doesn't have: side -> choice */
	choices: { [side: string]: string };
	fingerprint: string;
}

/** Everything a player would notice if it changed, and the state of the random numbers. */
export function fingerprint(battle: Battle): string {
	return JSON.stringify([
		battle.turn, battle.requestState, battle.prng.getSeed(), battle.field.weather, battle.field.terrain,
		Object.keys(battle.field.pseudoWeather),
		battle.sides.map(side => side && [
			side.requestState, Object.keys(side.sideConditions),
			side.pokemon.map(mon => [
				mon.species.id, mon.position, mon.isActive, mon.hp, mon.maxhp, mon.status, mon.ability, mon.item, mon.terastallized || '',
				Object.values(mon.boosts), Object.values(mon.storedStats), Object.keys(mon.volatiles), mon.moveSlots.map(move => [move.id, move.pp]),
			]),
		]),
	]);
}

export function takeSnapshot(battle: Battle): BattleSnapshot {
	const choices: BattleSnapshot['choices'] = {};
	for (const side of battle.sides) {
		if (side?.requestState && side.choice.actions.length && side.isChoiceDone()) choices[side.id] = side.getChoice();
	}
	return { inputLog: battle.inputLog, choices, fingerprint: fingerprint(battle) };
}

/** After the input log has been played again: check the result, then put back the choices for the coming turn. */
export function finishRestore(battle: Battle | null, snapshot: BattleSnapshot) {
	if (!battle) throw new Error(`The input log doesn't start a battle`);
	if (battle.ended) throw new Error(`The battle ended while it was played again`);
	if (fingerprint(battle) !== snapshot.fingerprint) throw new Error(`The battle went differently when it was played again`);
	for (const side of battle.sides) {
		const choice = side && snapshot.choices[side.id];
		if (choice && !battle.choose(side.id, choice)) throw new Error(`${side.id} can't choose "${choice}" anymore`);
	}
}
