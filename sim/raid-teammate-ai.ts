/**
 * Team Raid teammate AI: how Jim Bot and Crackers (server/raid-bots.ts) play.
 *
 * Runs inside the battle, like the boss AI (sim/raid-boss-ai.ts), and shares its damage estimate. Every option is
 * scored in one unit, HP taken off the boss, so attacking and helping can be compared:
 * - attacks: the damage now, plus what their drops and boosts are worth later
 * - lowering the boss's defenses, setting up, Decorate, weather and terrain: how much more the party (humans included)
 *   would deal over the next few turns
 * - healing, screens, lowering the boss's attacks: the extra turns the party would last, times what it deals in a turn
 * - Helping Hand: half a hit more from the teammate who hits hardest
 * - switching: when a Pokemon on the bench would do much more from here, e.g. once the lead has worn the boss down
 * Moves that do nothing to the boss (status, hazards, Taunt...) score 0, and so does Leech Seed: percentage damage
 * isn't for raids.
 *
 * It never touches the battle's random number generator, and its choice is logged like any player's.
 */
import type { Battle } from './battle';
import { type AIOptions, estimateDamage } from './raid-boss-ai';
import type { Pokemon } from './pokemon';
import type { Side } from './side';

type Boosts = { [stat: string]: number };

/** move targets that need a slot to aim at; a locked-in move (Outrage, the second turn of Solar Beam) has no target */
const AIMED = ['normal', 'any', 'adjacentFoe', 'adjacentAlly', 'adjacentAllyOrSelf'];
/** turns ahead that a boost, a drop or a screen counts for */
const MAX_HORIZON = 3.5;
/** a turn that a Pokemon lasts longer is worth this share of what it deals in a turn: the next one comes in anyway */
const LASTING_SHARE = 0.6;
/** boss abilities and items that stop stat drops from the party */
const NO_DROPS = ['clearbody', 'whitesmoke', 'fullmetalbody', 'mirrorarmor'];
/** the ones that stop status moves altogether */
const NO_STATUS_MOVES = ['magicbounce', 'goodasgold'];
/** self boosts the move data doesn't list as plain boosts */
const SPECIAL_BOOSTS: { [moveid: string]: Boosts } = {
	bellydrum: { atk: 12 }, curse: { atk: 1, def: 1, spe: -1 },
};

/** Run `fn` as if the Pokemon had these extra stat stages. */
function withBoosts<T>(mon: Pokemon, extra: Boosts, fn: () => T): T {
	const saved = mon.boosts;
	mon.boosts = { ...saved };
	for (const stat in extra) {
		const id = stat as keyof typeof saved;
		mon.boosts[id] = Math.min(Math.max((saved[id] || 0) + extra[stat], -6), 6);
	}
	try {
		return fn();
	} finally {
		mon.boosts = saved;
	}
}

function moveType(battle: Battle, mon: Pokemon, moveid: string, tera: string | false) {
	const item = mon.getItem();
	const weather = battle.field.weather;
	switch (moveid) {
	case 'terablast':
		return tera || mon.terastallized || 'Normal';
	case 'technoblast':
		return item.onDrive || 'Normal';
	case 'multiattack':
		return item.onMemory || 'Normal';
	case 'weatherball':
		if (['sunnyday', 'desolateland'].includes(weather)) return 'Fire';
		if (['raindance', 'primordialsea'].includes(weather)) return 'Water';
		if (['hail', 'snowscape'].includes(weather)) return 'Ice';
		if (weather === 'sandstorm') return 'Rock';
		return 'Normal';
	}
	return battle.dex.moves.get(moveid).type;
}

function speedOf(battle: Battle, mon: Pokemon) {
	const weather = battle.field.weather as string;
	let speed = mon.getStat('spe', false, true);
	if (mon.ability === 'slushrush' && ['hail', 'snowscape'].includes(weather)) speed *= 2;
	if (mon.ability === 'chlorophyll' && ['sunnyday', 'desolateland'].includes(weather)) speed *= 2;
	if (mon.item === 'choicescarf') speed *= 1.5;
	if (mon.side.sideConditions['tailwind']) speed *= 2;
	return speed;
}

/** Damage from a party Pokemon to the boss, with the moves, items and abilities the bots' teams have. */
export function teammateDamage(
	battle: Battle, mon: Pokemon, boss: Pokemon, moveid: string, tera: string | false = false
): number {
	const move = battle.dex.moves.get(moveid);
	if (move.category === 'Status' || !boss.hp) return 0;
	if (move.id === 'firstimpression' && mon.isActive && mon.activeMoveActions > 1) return 0;
	const weather = battle.field.weather as string;
	const terrain = battle.field.terrain as string;
	const type = moveType(battle, mon, move.id, tera);
	let basePower = move.basePower;
	let factor = 1;
	switch (move.id) {
	case 'storedpower':
		basePower = 20 + 20 * Object.values(mon.boosts).reduce((sum, b) => sum + Math.max(b, 0), 0);
		break;
	case 'boltbeak': case 'fishiousrend':
		// a fast answer's +1 priority goes first too (see raceRaid in quiz-results)
		if ((battle as any).raidFirst?.includes(mon.side.id) || speedOf(battle, mon) > speedOf(battle, boss)) factor *= 2;
		break;
	case 'electrodrift':
		if (battle.dex.getEffectiveness(type, boss) > 0) factor *= 1.33;
		break;
	case 'freezedry':
		if (boss.hasType('Water')) factor *= 4;
		break;
	case 'psyblade':
		if (terrain === 'electricterrain') factor *= 1.5;
		break;
	case 'tripleaxel':
		factor *= 2; // 20, 40, 60
		break;
	case 'ficklebeam':
		factor *= 1.3;
		break;
	case 'suckerpunch':
		factor *= 0.7;
		break;
	case 'poltergeist':
		if (!boss.item) return 0;
		break;
	case 'weatherball':
		if (type !== 'Normal') basePower = 100;
		break;
	case 'solarbeam':
		if (['sunnyday', 'desolateland'].includes(weather)) factor *= 2; // no charging turn
		break;
	case 'blizzard':
		if (['hail', 'snowscape'].includes(weather)) factor /= 0.7;
		break;
	}
	let category = move.category;
	if (move.id === 'terablast' && (tera || mon.terastallized)) {
		category = mon.getStat('atk', false, true) > mon.getStat('spa', false, true) ? 'Physical' : 'Special';
	}
	const damage = estimateDamage(battle, mon, boss, move.id, tera, { basePower, type, category });
	if (!damage) return 0;

	const physical = category === 'Physical';
	const grounded = mon.isGrounded();
	if (['sunnyday', 'desolateland'].includes(weather)) {
		factor *= type === 'Fire' ? 1.5 : type === 'Water' ? 0.5 : 1;
	} else if (['raindance', 'primordialsea'].includes(weather)) {
		factor *= type === 'Water' ? 1.5 : type === 'Fire' ? 0.5 : 1;
	}
	if (grounded && terrain === 'electricterrain' && type === 'Electric') factor *= 1.3;
	if (grounded && terrain === 'grassyterrain' && type === 'Grass') factor *= 1.3;
	switch (mon.item) {
	case 'choiceband': if (physical) factor *= 1.5; break;
	case 'choicespecs': if (!physical) factor *= 1.5; break;
	case 'lifeorb': factor *= 1.3; break;
	case 'magnet': if (type === 'Electric') factor *= 1.2; break;
	case 'loadeddice': if (Array.isArray(move.multihit)) factor *= 1.5; break;
	case 'zoomlens': case 'widelens': if (typeof move.accuracy === 'number' && move.accuracy < 100) factor *= 1.1; break;
	}
	switch (mon.ability) {
	case 'technician': if (basePower <= 60) factor *= 1.5; break;
	case 'strongjaw': if (move.flags['bite']) factor *= 1.5; break;
	case 'adaptability': if (mon.hasType(type)) factor *= 4 / 3; break;
	case 'hustle': if (physical) factor *= 1.2; break;
	case 'noguard': if (typeof move.accuracy === 'number') factor *= 100 / move.accuracy; break;
	case 'quarkdrive': case 'hadronengine': if (terrain === 'electricterrain') factor *= 1.3; break;
	case 'solarpower': if (!physical && weather === 'sunnyday') factor *= 1.5; break;
	}
	return Math.min(damage * factor, boss.hp);
}

/** The most this Pokemon can do to the boss in one turn. */
function output(battle: Battle, mon: Pokemon, boss: Pokemon, tera: string | false = false) {
	return mon.moveSlots.reduce((best, slot) => (
		slot.pp > 0 ? Math.max(best, teammateDamage(battle, mon, boss, slot.id, tera)) : best
	), 0);
}

/** What the scores are worked out from: who is up, and how long the fight is likely to last. */
class RaidView {
	readonly battle: Battle;
	readonly mon: Pokemon;
	readonly boss: Pokemon;
	readonly party: Pokemon[];
	/** turns until the boss is down, if nothing changes */
	readonly turnsLeft: number;
	/** turns a boost made now will count for */
	readonly horizon: number;
	constructor(battle: Battle, mon: Pokemon, boss: Pokemon) {
		this.battle = battle;
		this.mon = mon;
		this.boss = boss;
		this.party = battle.sides.filter(side => side !== boss.side).map(side => side.active[0])
			.filter(ally => ally && !ally.fainted && ally.hp > 0);
		if (!this.party.includes(mon)) this.party.push(mon);
		this.turnsLeft = Math.min(Math.max(boss.hp / Math.max(this.partyOutput(), 1), 1), 8);
		this.horizon = Math.min(this.turnsLeft - 1, MAX_HORIZON);
	}
	partyOutput() {
		return this.party.reduce((sum, ally) => sum + output(this.battle, ally, this.boss), 0);
	}
	/** Damage this Pokemon can expect from the boss each turn: single-target moves are spread over the party. */
	incoming(ally: Pokemon, screens: { physical?: boolean, special?: boolean } = {}) {
		let worst = 0;
		for (const slot of this.boss.moveSlots) {
			const move = this.battle.dex.moves.get(slot.id);
			const spread = ['allAdjacent', 'allAdjacentFoes'].includes(move.target);
			let damage = estimateDamage(this.battle, this.boss, ally, slot.id, false) / (spread ? 1 : this.party.length);
			if (screens.physical && move.category === 'Physical') damage /= 2;
			if (screens.special && move.category === 'Special') damage /= 2;
			worst = Math.max(worst, damage);
		}
		return Math.max(worst, 1);
	}
	turnsUp(ally: Pokemon, hp = ally.hp, screens = {}) {
		return Math.min(hp / this.incoming(ally, screens), this.turnsLeft);
	}
	/** What it's worth that the party stays up as long as it does. */
	lasting(screens = {}) {
		return this.party.reduce((sum, ally) => (
			sum + this.turnsUp(ally, ally.hp, screens) * output(this.battle, ally, this.boss) * LASTING_SHARE
		), 0);
	}

	/** Stat stages on the boss: more damage from the party, or less from the boss. */
	bossBoosts(boosts: Boosts) {
		const { boss } = this;
		const drops = Object.values(boosts).some(b => b < 0);
		if (drops && (NO_DROPS.includes(boss.ability) || boss.item === 'clearamulet')) return 0;
		const sign = boss.ability === 'contrary' ? -1 : 1;
		const extra: Boosts = {};
		for (const stat in boosts) extra[stat] = sign * boosts[stat];
		const [dealt, lasted] = [this.partyOutput(), this.lasting()];
		let value = withBoosts(boss, extra, () => (
			(this.partyOutput() - dealt) * this.horizon + (this.lasting() - lasted)
		));
		// the estimates don't know accuracy: a stage is about a quarter of the boss's hits
		if (extra.accuracy && boss.boosts.accuracy > -6) value += 0.25 * -extra.accuracy * dealt * LASTING_SHARE;
		return value;
	}
	/** Stat stages on a party Pokemon. Costing `hpCost` HP. */
	allyBoosts(ally: Pokemon, boosts: Boosts, hpCost = 0) {
		const { battle, boss } = this;
		const before = output(battle, ally, boss);
		const upBefore = this.turnsUp(ally);
		return withBoosts(ally, boosts, () => {
			const upAfter = this.turnsUp(ally, ally.hp - hpCost);
			const after = output(battle, ally, boss);
			return (after - before) * Math.min(this.horizon, Math.max(upAfter - 0.5, 0)) +
				(upAfter - upBefore) * before * LASTING_SHARE;
		});
	}
	heal(ally: Pokemon, amount: number) {
		if (ally.hp >= ally.maxhp) return 0;
		const hp = Math.min(ally.hp + amount, ally.maxhp);
		return (this.turnsUp(ally, hp) - this.turnsUp(ally)) * output(this.battle, ally, this.boss) * LASTING_SHARE;
	}
	/** Weather or terrain, for the party and for the bot's bench, whose team is built around it. */
	field(change: { weather?: string, terrain?: string }) {
		const { battle, boss } = this;
		const field = battle.field as { weather: string, terrain: string };
		const saved = { weather: field.weather, terrain: field.terrain };
		if (change.weather === saved.weather || change.terrain === saved.terrain) return 0;
		const bench = () => Math.max(0, ...benchOf(this.mon.side).map(ally => output(battle, ally, boss)));
		const before = this.partyOutput() + bench() / 2;
		Object.assign(field, change);
		try {
			return (this.partyOutput() + bench() / 2 - before) * this.horizon;
		} finally {
			Object.assign(field, saved);
		}
	}
}

function benchOf(side: Side) {
	return side.pokemon.filter(mon => !side.active.includes(mon) && !mon.fainted && mon.hp > 0);
}

/** What a status move is worth, and which slot to aim it at (0: no target). */
function statusValue(view: RaidView, moveid: string): { score: number, target: number } {
	const { battle, mon, boss } = view;
	const move = battle.dex.moves.get(moveid);
	const allies = view.party.filter(ally => ally !== mon);
	const none = { score: 0, target: 0 };
	const own = (score: number) => ({ score, target: 0 });
	const accuracy = typeof move.accuracy === 'number' ? move.accuracy / 100 : 1;

	switch (move.id) {
	case 'helpinghand': case 'decorate': {
		let best = none;
		for (const ally of allies) {
			const score = move.id === 'decorate' ? view.allyBoosts(ally, { atk: 2, spa: 2 }) : output(battle, ally, boss) / 2;
			if (score > best.score) best = { score, target: mon.getLocOf(ally) };
		}
		return best;
	}
	case 'lifedew':
		return own(view.party.reduce((sum, ally) => sum + view.heal(ally, ally.maxhp / 4), 0));
	case 'strengthsap':
		if (boss.boosts.atk <= -6 || NO_STATUS_MOVES.includes(boss.ability)) return none;
		return own(view.heal(mon, boss.getStat('atk', false, true)) + view.bossBoosts({ atk: -1 }));
	case 'synthesis': case 'morningsun': case 'wish':
		return own(view.heal(mon, mon.maxhp / 2) * (move.id === 'wish' ? 0.5 : 1));
	case 'partingshot':
		return own(NO_STATUS_MOVES.includes(boss.ability) ? 0 : view.bossBoosts({ atk: -1, spa: -1 }));
	case 'electricterrain':
		return own(view.field({ terrain: 'electricterrain' }));
	case 'auroraveil':
		if (!['hail', 'snowscape'].includes(battle.field.weather)) return none;
		if (mon.side.sideConditions['auroraveil']) return none;
		return own(view.lasting({ physical: true, special: true }) - view.lasting());
	case 'reflect': case 'lightscreen': {
		if (mon.side.sideConditions[move.id] || mon.side.sideConditions['auroraveil']) return none;
		const screens = move.id === 'reflect' ? { physical: true } : { special: true };
		return own(view.lasting(screens) - view.lasting());
	}
	case 'tailwind':
		return own(mon.side.sideConditions['tailwind'] ? 0 : 0.2 * output(battle, mon, boss));
	case 'trickroom':
		if (battle.field.pseudoWeather['trickroom']) return none;
		return own(speedOf(battle, mon) < speedOf(battle, boss) ? 0.3 * output(battle, mon, boss) : 0);
	case 'ragepowder': {
		// take the hit for a teammate who wouldn't survive it
		const saved = allies.filter(ally => (
			view.turnsUp(ally) * view.party.length < 1.1 && view.turnsUp(mon) * view.party.length > 1.5
		));
		return own(Math.max(0, ...saved.map(ally => output(battle, ally, boss))) * view.horizon * LASTING_SHARE);
	}
	}
	if (move.weather) return own(view.field({ weather: battle.toID(move.weather) }));
	if (move.heal && move.target === 'self') return own(view.heal(mon, mon.maxhp * move.heal[0] / move.heal[1]));

	const selfBoosts = SPECIAL_BOOSTS[move.id] || (move.target === 'self' ? move.boosts : null);
	if (selfBoosts) {
		const cost = move.id === 'bellydrum' ? mon.maxhp / 2 : 0;
		if (cost >= mon.hp) return none;
		return own(view.allyBoosts(mon, selfBoosts as Boosts, cost));
	}
	// Screech, Metal Sound, Fake Tears, Eerie Impulse...
	if (move.boosts && ['normal', 'any', 'adjacentFoe', 'allAdjacentFoes'].includes(move.target)) {
		if (NO_STATUS_MOVES.includes(boss.ability) || boss.volatiles['substitute']) return none;
		if (move.flags['sound'] && boss.ability === 'soundproof') return none;
		if (mon.ability === 'prankster' && boss.hasType('Dark')) return none;
		return { score: view.bossBoosts(move.boosts as Boosts) * accuracy, target: mon.getLocOf(boss) };
	}
	return none;
}

/** An attack: its damage, its drain, and what its drops and boosts are worth. */
function attackValue(view: RaidView, moveid: string, tera: string | false) {
	const { battle, mon, boss } = view;
	const move = battle.dex.moves.get(moveid);
	const damage = teammateDamage(battle, mon, boss, moveid, tera);
	if (!damage) return 0;
	// finishing the boss beats everything else
	let score = damage >= boss.hp ? damage * 3 : damage;
	if (move.drain) score += view.heal(mon, damage * move.drain[0] / move.drain[1]);
	if (move.id === 'clearsmog') {
		const reset: Boosts = {};
		for (const [stat, stages] of Object.entries(boss.boosts)) reset[stat] = -stages;
		score += view.bossBoosts(reset);
	}
	const mainBoosts = move.self?.boosts;
	if (mainBoosts) score += view.allyBoosts(mon, mainBoosts as Boosts);
	if (boss.item !== 'covertcloak' && boss.ability !== 'shielddust') {
		for (const effect of move.secondaries || []) {
			if (effect.boosts) score += view.bossBoosts(effect.boosts as Boosts) * (effect.chance || 100) / 100;
		}
	}
	for (const effect of move.secondaries || []) {
		if (effect.self?.boosts) {
			score += view.allyBoosts(mon, effect.self.boosts as Boosts) * (effect.chance || 100) / 100;
		}
	}
	if (move.mindBlownRecoil || move.id === 'chloroblast') score += view.allyBoosts(mon, {}, mon.maxhp / 2);
	return score;
}

/** How much a benched Pokemon would do from now on, for picking a switch-in. */
function benchValue(battle: Battle, mon: Pokemon, boss: Pokemon) {
	const view = new RaidView(battle, mon, boss);
	return output(battle, mon, boss) * Math.max(view.turnsUp(mon), 0.5);
}

/** The bot's choice for its current request, e.g. "move 2 1", "switch 3" or "move 1 2 terastallize". */
export function raidTeammateChoice(
	battle: Battle, side: Side, rng: () => number = Math.random, opts: AIOptions = {}
): string {
	const request = side.activeRequest as any;
	if (!request || request.wait) return '';
	const boss = battle.sides[3]?.active[0];
	// the teams are written in the order they should come in
	if (request.teamPreview || !boss || boss.fainted) return 'default';
	const shake = () => 1 + (opts.noise ?? 0.1) * (rng() - 0.5);
	const bench = side.pokemon.map((mon, i) => ({ mon, choice: `switch ${i + 1}` }))
		.filter(({ mon }) => benchOf(side).includes(mon));
	if (request.forceSwitch) {
		const ranked = bench.map(({ mon, choice }) => ({ choice, score: benchValue(battle, mon, boss) * shake() }))
			.sort((a, b) => b.score - a.score);
		return ranked[0]?.choice || 'default';
	}

	const mon = side.active[0];
	const data = request.active?.[0];
	if (!mon || !data) return 'default';
	const view = new RaidView(battle, mon, boss);
	const mega = data.canMegaEvo ? ' mega' : '';
	let best = { choice: '', score: -Infinity };
	const consider = (choice: string, score: number) => {
		score *= shake();
		if (score > best.score) best = { choice, score };
	};
	const plain = output(battle, mon, boss);
	// it Mega Evolves as soon as it can, and after that it can't Terastallize
	const tera: string | false = !mega && data.canTerastallize || false;
	for (const [i, slot] of (data.moves as { id: string, disabled?: boolean | string, target?: string }[]).entries()) {
		if (slot.disabled) continue;
		const move = battle.dex.moves.get(slot.id);
		const chosen = `move ${i + 1}`;
		if (move.category === 'Status') {
			const { score, target } = statusValue(view, move.id);
			const aimed = AIMED.includes(slot.target || '');
			consider(chosen + (aimed ? ` ${target || mon.getLocOf(boss)}` : '') + mega, score);
			continue;
		}
		const aim = AIMED.includes(slot.target || '') ? ` ${mon.getLocOf(boss)}` : '';
		const score = attackValue(view, move.id, false);
		consider(chosen + aim + mega, score);
		// Terastallize once, for the Pokemon it makes a real difference to
		if (tera && teammateDamage(battle, mon, boss, move.id, tera) > plain * 1.25) {
			consider(`${chosen}${aim} terastallize`, attackValue(view, move.id, tera) * 1.05);
		}
	}
	if (!data.trapped && !data.maybeTrapped) {
		for (const { mon: next, choice } of bench) {
			const stays = Math.min(view.horizon, new RaidView(battle, next, boss).turnsUp(next) - 0.5);
			// a tenth less, so that it doesn't go back and forth over nothing
			consider(choice, (output(battle, next, boss) - plain) * Math.max(stays, 0) * 0.9);
		}
	}
	return best.choice || 'default';
}
