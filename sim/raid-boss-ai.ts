/**
 * Team Raid boss AI (see server/team-raid.ts).
 *
 * Runs inside the battle, so it sees the whole field: the party's types, stats, HP, abilities and status.
 * Each usable move gets a score and the best one is picked, with a little randomness so it isn't fully
 * predictable:
 * - attacks: estimated damage against each party Pokemon (stats, boosts, STAB, Tera, type matchups,
 *   immunities from types and abilities, accuracy, multi-hit), with a bonus for knocking one out and for
 *   hitting a boosted threat; spread moves add up every target they hit
 * - setup moves early while the boss is healthy, recovery when it's hurt, status moves on Pokemon that can
 *   get that status, Protect now and then when low (never twice in a row), hazards once
 * - moves that would fail (stat already maxed, target already statused or immune, healing at full HP)
 *   score nothing
 * A Tera boss Terastallizes and a Mega boss Mega Evolves on its first move.
 *
 * The 1v1 quiz bot (server/quiz-bot.ts) uses the same scoring, with more or less randomness for its
 * difficulty, Terastallizing when it pays off, and picking a switch-in when one of its Pokemon faints.
 *
 * It never touches the battle's random number generator: the choice it makes is logged like any player's,
 * so replays stay exact.
 */
import type { Battle } from './battle';
import { toID } from './dex-data';
import type { Pokemon } from './pokemon';
import type { Side } from './side';

/** what every raid boss's Pokemon is called; its trainer is Mewtwo (see server/team-raid.ts) */
export const BOSS_NICKNAME = 'Raid Boss';
/**
 * What kind of boss it is, from its set (see makeBoss in server/team-raid.ts): only a Tera boss has a Tera Type, and
 * only a "Dynamax" one can Gigantamax. Up to Update 2.14.23 the nickname said it, like "Tera Kyogre", and raids that
 * were saved for a restart still have those.
 */
export function isTeraBoss(set: PokemonSet) {
	return set.name === BOSS_NICKNAME ? !!set.teraType : !!set.name?.startsWith('Tera ');
}
export function isDynamaxBoss(set: PokemonSet) {
	return set.name === BOSS_NICKNAME ? !!set.gigantamax : !!set.name?.startsWith('Dynamax ');
}

type Scored = { choice: string, score: number };

/** abilities that make a Pokemon immune to a move type */
const TYPE_IMMUNE_ABILITIES: { [type: string]: string[] } = {
	Fire: ['flashfire', 'wellbakedbody'],
	Water: ['waterabsorb', 'stormdrain', 'dryskin'],
	Electric: ['voltabsorb', 'lightningrod', 'motordrive'],
	Grass: ['sapsipper'],
	Ground: ['eartheater'],
};
const STATUS_IMMUNE_TYPES: { [status: string]: string[] } = {
	brn: ['Fire'], par: ['Electric'], psn: ['Poison', 'Steel'], tox: ['Poison', 'Steel'], frz: ['Ice'],
};
const OFFENSE = ['atk', 'spa'] as const;

function foesOf(battle: Battle, boss: Pokemon) {
	return battle.sides.filter(side => side !== boss.side)
		.flatMap(side => side.active)
		.filter((mon): mon is Pokemon => !!mon && !mon.fainted && mon.hp > 0);
}

/** the types the boss attacks with this turn (its Tera type once it Terastallizes) */
function attackingTypes(boss: Pokemon, willTera: string | false) {
	const types = new Set(boss.getTypes(false, true));
	if (willTera && willTera !== 'Stellar') types.add(willTera);
	return types;
}

function immune(battle: Battle, move: { type: string, flags: { [k: string]: any } }, target: Pokemon) {
	if (!battle.dex.getImmunity(move.type, target)) return true;
	if (move.type === 'Ground' && !target.isGrounded()) return true;
	if (TYPE_IMMUNE_ABILITIES[move.type]?.includes(target.ability) && !target.ignoringAbility()) return true;
	const powderProof = target.hasType('Grass') || target.ability === 'overcoat' || target.item === 'safetygoggles';
	if (move.flags['powder'] && powderProof) return true;
	if (move.flags['sound'] && target.ability === 'soundproof') return true;
	if (move.flags['bullet'] && target.ability === 'bulletproof') return true;
	return false;
}

/**
 * Rough damage from boss to target (no randomness, no crits). `override`: what a move with a changing type or power is
 * right now (the raid's teammate bots work these out, see sim/raid-teammate-ai.ts).
 */
export function estimateDamage(
	battle: Battle, boss: Pokemon, target: Pokemon, moveid: string, willTera: string | false,
	override?: { basePower?: number, type?: string, category?: 'Physical' | 'Special' }
) {
	let move = battle.dex.moves.get(moveid);
	if (override) move = { ...move, ...override } as typeof move;
	if (move.category === 'Status') return 0;
	if (immune(battle, move, target)) return 0;
	if (move.ohko) return 0; // the raid bans these on the party side anyway; don't gamble with them
	if (move.damage === 'level') return boss.level;
	if (typeof move.damage === 'number') return move.damage;
	if (move.damageCallback) return target.hp / 2; // Super Fang, Endeavor, etc.
	let basePower = move.basePower || (move.basePowerCallback ? 60 : 0);
	if (move.id === 'knockoff' && target.item) basePower = 97;
	if (!basePower) return 0;

	const physical = move.category === 'Physical';
	const attackStat = move.overrideOffensiveStat || (physical ? 'atk' : 'spa');
	const defenseStat = move.overrideDefensiveStat || (physical ? 'def' : 'spd');
	const attacker = move.overrideOffensivePokemon === 'target' ? target : boss;
	const attack = attacker.getStat(attackStat as 'atk', false, true);
	const defense = Math.max(1, target.getStat(defenseStat as 'def', false, true));

	let damage = Math.floor(Math.floor(Math.floor(2 * boss.level / 5 + 2) * basePower * attack / defense) / 50) + 2;
	const types = attackingTypes(boss, willTera);
	if (types.has(move.type)) {
		const doubleStab = willTera === move.type && boss.getTypes(false, true).includes(move.type);
		damage *= doubleStab ? 2 : 1.5;
	}
	damage *= 2 ** battle.dex.getEffectiveness(move.type, target);
	if (physical && target.status === 'brn' && boss.ability !== 'guts') damage /= 2;
	if (boss.status === 'brn' && physical && boss.ability !== 'guts') damage /= 2;
	if (move.multihit) {
		damage *= Array.isArray(move.multihit) ? (boss.ability === 'skilllink' ? move.multihit[1] : 3) : move.multihit;
	}
	const sideConds = target.side.sideConditions;
	if (sideConds['auroraveil'] || (physical ? sideConds['reflect'] : sideConds['lightscreen'])) damage *= 0.5;
	if (target.volatiles['substitute'] && !move.flags['bypasssub'] && !move.infiltrates) damage = Math.min(damage, 1);
	if (typeof move.accuracy === 'number') damage *= move.accuracy / 100;
	if (move.flags['charge'] && !boss.hasItem('powerherb')) damage *= 0.5;
	if (move.flags['recharge'] || move.self?.volatileStatus === 'mustrecharge') damage *= 0.6;
	return damage;
}

/** How much the boss wants to deal `damage` to `target`: share of its HP, a KO bonus and a threat bonus. */
function damageValue(target: Pokemon, damage: number) {
	if (damage <= 0) return 0;
	const share = Math.min(damage / target.hp, 1);
	let value = share * 100;
	if (damage >= target.hp) value += 40;
	const boosts = Object.values(target.boosts).reduce((sum, b) => sum + Math.max(b, 0), 0);
	value *= 1 + 0.15 * Math.min(boosts, 4);
	return value;
}

function partyValue(battle: Battle, boss: Pokemon, foes: Pokemon[], moveid: string, willTera: string | false) {
	return foes.reduce((total, foe) => total + damageValue(foe, estimateDamage(battle, boss, foe, moveid, willTera)), 0);
}

function statusScore(battle: Battle, boss: Pokemon, moveid: string, foes: Pokemon[], turn: number): Scored[] {
	const move = battle.dex.moves.get(moveid);
	const hpShare = boss.hp / boss.maxhp;
	const results: Scored[] = [];
	const self = ['self', 'allySide', 'allies', 'adjacentAllyOrSelf'].includes(move.target);

	// Protect and friends: only when low, never twice in a row
	if (move.stallingMove) {
		const score = boss.volatiles['stall'] || hpShare > 0.35 ? 0 : 25;
		return [{ choice: '', score }];
	}
	// recovery
	const healing = ['rest', 'synthesis', 'moonlight', 'morningsun', 'shoreup', 'roost', 'strengthsap'];
	if (move.heal || healing.includes(move.id)) {
		if (move.id === 'rest' && (boss.status === 'slp' || hpShare > 0.4)) return [{ choice: '', score: 0 }];
		const score = hpShare < 0.35 ? 110 : hpShare < 0.55 ? 70 : hpShare < 0.75 ? 25 : 0;
		return [{ choice: '', score }];
	}
	// setup (self boosts)
	const selfBoosts = self ? move.boosts : move.self?.boosts;
	if (selfBoosts && (self || move.target === 'self')) {
		let useful = 0;
		for (const [stat, amount] of Object.entries(selfBoosts)) {
			const current = boss.boosts[stat as 'atk'] || 0;
			if (!(amount! > 0) || current >= 6) continue;
			const weight = OFFENSE.includes(stat as 'atk') || stat === 'spe' ? 1.5 : 1;
			useful += weight * Math.min(amount!, 6 - current);
		}
		const offense = Math.max(boss.boosts.atk, boss.boosts.spa);
		const worth = useful && hpShare > 0.6 && offense < 3;
		const score = worth ? Math.min(20 + useful * 12, 60) * (turn <= 3 ? 1.2 : 0.8) : 0;
		return [{ choice: '', score }];
	}
	// hazards and screens: once
	if (move.sideCondition) {
		const sides = move.target === 'foeSide' ? battle.sides.filter(s => s !== boss.side) : [boss.side];
		const missing = sides.filter(s => !s.sideConditions[move.sideCondition!]).length;
		const score = missing ? (move.target === 'foeSide' ? 12 + 4 * missing : (hpShare > 0.5 ? 30 : 10)) : 0;
		return [{ choice: '', score }];
	}
	// status on a party member
	if (move.status || move.volatileStatus === 'confusion' || move.id === 'yawn') {
		for (const foe of foes) {
			const loc = boss.getLocOf(foe);
			let score = 0;
			const status = move.status;
			if (status && !foe.status && !immune(battle, move, foe) &&
				!STATUS_IMMUNE_TYPES[status]?.some(type => foe.hasType(type)) &&
				!foe.side.sideConditions['safeguard'] && !foe.volatiles['substitute'] &&
				!(foe.ability === 'magicbounce' || foe.ability === 'goodasgold')) {
				const accuracy = typeof move.accuracy === 'number' ? move.accuracy / 100 : 1;
				if (status === 'slp') score = 70;
				else if (status === 'brn') score = foe.getStat('atk', true, true) > foe.getStat('spa', true, true) ? 55 : 20;
				else if (status === 'par') score = foe.getStat('spe', true, true) > boss.getStat('spe', false, true) ? 50 : 30;
				else if (status === 'tox' || status === 'psn') score = 35;
				score *= accuracy * (foe.hp / foe.maxhp);
			}
			if (move.id === 'yawn' && !foe.status && !foe.volatiles['yawn']) score = 35;
			results.push({ choice: ` ${loc}`, score });
		}
		return results.length ? results : [{ choice: '', score: 0 }];
	}
	return [{ choice: '', score: 5 }];
}

/** Options for the 1v1 quiz bot (server/quiz-bot.ts); the raid boss uses the defaults. */
export interface AIOptions {
	/** 'boss': only a Tera boss Terastallizes, on its first move. 'auto': Terastallize when it pays off. */
	tera?: 'boss' | 'auto';
	/** how much each score is shaken up: 0.2 means x0.9 to x1.1 */
	noise?: number;
	/** on a forced switch, send in the Pokemon that hits the foe hardest (the boss has no bench) */
	smartSwitch?: boolean;
	/** the quiz bot's signature Pokemon (species id), which uses its power on its first move */
	signature?: string;
	signaturePower?: 'tera' | 'dynamax' | 'mega';
}

/** The best move for this request, scored as if the mon does (or doesn't) Terastallize. */
function bestMove(
	battle: Battle, boss: Pokemon, moves: { id: string, disabled?: boolean | string, target?: string }[],
	foes: Pokemon[], willTera: string | false, noise: number, rng: () => number
): Scored | null {
	let best: Scored | null = null;
	for (const [i, moveSlot] of moves.entries()) {
		if (moveSlot.disabled) continue;
		const move = battle.dex.moves.get(moveSlot.id);
		const target = moveSlot.target || move.target;
		let options: Scored[];
		if (battle.gameType !== 'singles' && ['adjacentAlly', 'adjacentAllyOrSelf'].includes(target)) {
			// Helping Hand and the like: aim at the partner (or itself), never at a foe
			const ally = boss.side.active.find(mon => mon && mon !== boss && !mon.fainted && boss.isAdjacent(mon));
			const loc = ally ? boss.getLocOf(ally) : target === 'adjacentAllyOrSelf' ? -(boss.position + 1) : 0;
			if (!loc) continue;
			const [scored] = statusScore(battle, boss, move.id, foes, battle.turn);
			options = [{ choice: ` ${loc}`, score: scored?.score ?? 5 }];
		} else if (['recharge', 'struggle'].includes(move.id) || moves.length === 1) {
			options = [{ choice: '', score: 1 }];
		} else if (move.category !== 'Status') {
			if (['allAdjacent', 'allAdjacentFoes', 'all', 'foeSide'].includes(target)) {
				options = [{ choice: '', score: partyValue(battle, boss, foes, move.id, willTera) * 0.85 }];
			} else if (['normal', 'any', 'adjacentFoe'].includes(target)) {
				options = foes.map(foe => ({
					choice: battle.gameType === 'singles' ? '' : ` ${boss.getLocOf(foe)}`,
					score: damageValue(foe, estimateDamage(battle, boss, foe, move.id, willTera)),
				}));
			} else {
				// randomNormal and the like: average over the party
				const sum = partyValue(battle, boss, foes, move.id, willTera);
				options = [{ choice: '', score: foes.length ? sum / foes.length : 0 }];
			}
			if (move.selfdestruct || move.mindBlownRecoil) {
				for (const option of options) option.score *= boss.hp / boss.maxhp < 0.2 ? 1 : 0.1;
			}
		} else {
			options = statusScore(battle, boss, move.id, foes, battle.turn);
			if (battle.gameType === 'singles') {
				for (const option of options) option.choice = '';
			} else if (['normal', 'any', 'adjacentFoe'].includes(target) && foes.length) {
				// Taunt, Encore and the like still need a target in doubles
				for (const option of options) option.choice ||= ` ${boss.getLocOf(foes[0])}`;
			}
		}
		for (const option of options) {
			const score = option.score * (1 - noise / 2 + noise * rng());
			if (!best || score > best.score) best = { choice: `move ${i + 1}${option.choice}`, score };
		}
	}
	return best;
}

/** Forced switch: for each slot that must switch, the benched Pokemon whose best attack does the most to the foes. */
function switchChoice(battle: Battle, side: Side, noise: number, rng: () => number): string {
	const request = side.activeRequest as any;
	const anchor = side.active.find(Boolean) || side.pokemon[0];
	const foes = anchor ? foesOf(battle, anchor) : [];
	const ranked: Scored[] = [];
	for (const [i, mon] of side.pokemon.entries()) {
		if (i < side.active.length || mon.fainted || mon.hp <= 0) continue;
		let attack = 0;
		for (const slot of mon.moveSlots) {
			attack = Math.max(attack, partyValue(battle, mon, foes, slot.id, false));
		}
		const score = (attack + 20 * mon.hp / mon.maxhp) * (1 - noise / 2 + noise * rng());
		ranked.push({ choice: `switch ${i + 1}`, score });
	}
	ranked.sort((a, b) => b.score - a.score);
	const flags: boolean[] = Array.isArray(request.forceSwitch) ? request.forceSwitch : [true];
	const parts: string[] = [];
	for (const flag of flags) {
		if (!flag) continue; // the battle passes for slots that don't switch
		parts.push(ranked.shift()?.choice || 'pass');
	}
	return parts.length ? parts.join(', ') : 'default';
}

/**
 * Team preview (including bring-6-pick-4 or pick-3 formats): rank the bot's Pokemon by how hard they hit the
 * player's whole team minus how hard that team hits them, always bring the signature, and lead with the best.
 */
function previewChoice(battle: Battle, side: Side, opts: AIOptions, noise: number, rng: () => number): string {
	const request = side.activeRequest as any;
	const foes = battle.sides.filter(s => s !== side).flatMap(s => s.pokemon);
	const best = (attacker: Pokemon, targets: Pokemon[]) => attacker.moveSlots.reduce(
		(max, slot) => Math.max(max, partyValue(battle, attacker, targets, slot.id, false)), 0);
	const ranked = side.pokemon.map((mon, i) => {
		const offense = best(mon, foes);
		const defense = foes.reduce((sum, foe) => sum + best(foe, [mon]), 0);
		return { index: i + 1, mon, score: (offense - 0.6 * defense) * (1 - noise / 2 + noise * rng()) };
	}).sort((a, b) => b.score - a.score);
	const size = Math.min(request.maxChosenTeamSize || ranked.length, ranked.length);
	const picked = ranked.slice(0, size);
	const signature = ranked.find(r => opts.signature && toID(r.mon.species.baseSpecies) === opts.signature);
	if (signature && !picked.includes(signature)) picked[picked.length - 1] = signature;
	return `team ${picked.map(r => r.index).join(', ')}`;
}

/** The boss's (or quiz bot's) choice for its current request, e.g. "move 2 1 terastallize" or, in doubles,
 * "move 1 2, move 3 terastallize". */
export function raidBossChoice(
	battle: Battle, side: Side, rng: () => number = Math.random, opts: AIOptions = {}
): string {
	const request = side.activeRequest as any;
	if (!request || request.wait) return '';
	const noise = opts.noise ?? 0.2;
	if (request.forceSwitch && opts.smartSwitch) return switchChoice(battle, side, noise, rng);
	if (request.teamPreview && opts.smartSwitch) return previewChoice(battle, side, opts, noise, rng);
	if (request.forceSwitch || request.teamPreview) return 'default';
	const parts: string[] = [];
	let teraUsed = false;
	let megaUsed = false;
	for (const [i, boss] of side.active.entries()) {
		// fainted and Commanding Pokemon are passed by the battle itself
		if (!boss || boss.fainted || boss.volatiles['commanding']) continue;
		const data = request.active?.[i];
		if (!data) return 'default';
		const foes = foesOf(battle, boss);
		const moves: { id: string, disabled?: boolean | string, target?: string }[] = data.moves;
		const mega = data.canMegaEvo && !megaUsed ? ' mega' : '';

		if (opts.tera === 'auto') {
			const isSignature = !!opts.signature && toID(boss.species.baseSpecies) === opts.signature;
			// a Tera signature saves the side's Tera for itself while it's still around
			const saveTera = opts.signaturePower === 'tera' && !isSignature && side.pokemon.some(mon =>
				toID(mon.species.baseSpecies) === opts.signature && !mon.fainted && !mon.terastallized);
			const plain = bestMove(battle, boss, moves, foes, false, noise, rng);
			if (isSignature && opts.signaturePower === 'tera' && boss.canTerastallize && !teraUsed) {
				const tera = bestMove(battle, boss, moves, foes, boss.canTerastallize, noise, rng);
				if (tera) {
					teraUsed = true;
					parts.push(tera.choice + ' terastallize');
					continue;
				}
			}
			if (isSignature && opts.signaturePower === 'dynamax' && (data.canDynamax || boss.getDynamaxRequest()) && plain) {
				// Gigantamax with an attack (a status move would become Max Guard)
				const index = parseInt(plain.choice.slice(5)) - 1;
				if (battle.dex.moves.get(moves[index]?.id).category !== 'Status') {
					parts.push(plain.choice + ' dynamax');
					continue;
				}
			}
			const tera = data.canTerastallize && !teraUsed && !saveTera ?
				bestMove(battle, boss, moves, foes, data.canTerastallize, noise, rng) : null;
			// Terastallize for a clearly better hit, or on the last Pokemon standing
			const last = side.pokemon.filter(mon => !mon.fainted && mon.hp > 0).length === 1;
			if (tera && plain && (tera.score > plain.score * 1.3 || (last && tera.score > plain.score))) {
				teraUsed = true;
				parts.push(tera.choice + ' terastallize');
			} else if (plain) {
				if (mega) megaUsed = true;
				parts.push(plain.choice + mega);
			} else {
				return 'default';
			}
			continue;
		}

		const willTera: string | false = data.canTerastallize && !teraUsed && isTeraBoss(boss.set) ?
			data.canTerastallize : false;
		const extra = willTera ? ' terastallize' : mega;
		if (willTera) teraUsed = true;
		if (mega && !willTera) megaUsed = true;
		const best = bestMove(battle, boss, moves, foes, willTera, noise, rng);
		if (!best) return 'default';
		parts.push(best.choice + extra);
	}
	return parts.length ? parts.join(', ') : 'default';
}
