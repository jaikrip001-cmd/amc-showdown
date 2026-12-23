/**
 * Battle Stream
 * Pokemon Showdown - http://pokemonshowdown.com/
 *
 * Supports interacting with a PS battle in Stream format.
 *
 * This format is VERY NOT FINALIZED, please do not use it directly yet.
 *
 * @license MIT
 */

import { Streams, Utils } from '../lib';
import { Teams } from './teams';
import { toID as idOf } from './dex-data';
import { Battle, extractChannelMessages } from './battle';
import { raidBossChoice } from './raid-boss-ai';
import { raidTeammateChoice } from './raid-teammate-ai';
import type { ChoiceRequest } from './side';
import type { Pokemon } from './pokemon';
import type { Species } from './dex-species';

export class BattleStream extends Streams.ObjectReadWriteStream<string> {
	debug: boolean;
	noCatch: boolean;
	replay: boolean | 'spectator';
	keepAlive: boolean;
	battle: Battle | null;

	constructor(options: {
		debug?: boolean, noCatch?: boolean, keepAlive?: boolean, replay?: boolean | 'spectator',
	} = {}) {
		super();
		this.debug = !!options.debug;
		this.noCatch = !!options.noCatch;
		this.replay = options.replay || false;
		this.keepAlive = !!options.keepAlive;
		this.battle = null;
	}

	override _write(chunk: string) {
		if (this.noCatch) {
			this._writeLines(chunk);
		} else {
			try {
				this._writeLines(chunk);
			} catch (err: any) {
				this.pushError(err, true);
				return;
			}
		}
		if (this.battle) this.battle.sendUpdates();
	}

	_writeLines(chunk: string) {
		for (const line of chunk.split('\n')) {
			if (line.startsWith('>')) {
				const [type, message] = Utils.splitFirst(line.slice(1), ' ');
				this._writeLine(type, message);
			}
		}
	}

	pushMessage(type: string, data: string) {
		if (this.replay) {
			if (type === 'update') {
				if (this.replay === 'spectator') {
					const channelMessages = extractChannelMessages(data, [0]);
					this.push(channelMessages[0].join('\n'));
				} else {
					const channelMessages = extractChannelMessages(data, [-1]);
					this.push(channelMessages[-1].join('\n'));
				}
			}
			return;
		}
		this.push(`${type}\n${data}`);
	}

	_writeLine(type: string, message: string) {
		switch (type) {
		case 'start':
			const options = JSON.parse(message);
			options.send = (t: string, data: any) => {
				if (Array.isArray(data)) data = data.join("\n");
				this.pushMessage(t, data);
				if (t === 'end' && !this.keepAlive) this.pushEnd();
			};
			if (this.debug) options.debug = true;
			this.battle = new Battle(options);
			break;
		case 'player':
			const [slot, optionsText] = Utils.splitFirst(message, ' ');
			this.battle!.setPlayer(slot as SideID, JSON.parse(optionsText));
			break;
		case 'p1':
		case 'p2':
		case 'p3':
		case 'p4':
			if (message === 'undo') {
				this.battle!.undoChoice(type);
			} else {
				this.battle!.choose(type, message);
			}
			break;
		case 'forcewin':
		case 'forcetie':
			this.battle!.win(type === 'forcewin' ? message as SideID : null);
			if (message) {
				this.battle!.inputLog.push(`>forcewin ${message}`);
			} else {
				this.battle!.inputLog.push(`>forcetie`);
			}
			break;
		case 'forcelose':
			this.battle!.lose(message as SideID);
			this.battle!.inputLog.push(`>forcelose ${message}`);
			break;
		case 'reseed':
			this.battle!.resetRNG(message as PRNGSeed);
			// could go inside resetRNG, but this makes using it in `eval` slightly less buggy
			this.battle!.inputLog.push(`>reseed ${this.battle!.prng.getSeed()}`);
			break;
		case 'tiebreak':
			this.battle!.tiebreak();
			break;
		case 'chat-inputlogonly':
			this.battle!.inputLog.push(`>chat ${message}`);
			break;
		case 'chat':
			this.battle!.inputLog.push(`>chat ${message}`);
			this.battle!.add('chat', `${message}`);
			break;
		case 'eval':
			const battle = this.battle!;

			// n.b. this will usually but not always work - if you eval code that also affects the inputLog,
			// replaying the inputlog would double-play the change.
			battle.inputLog.push(`>${type} ${message}`);

			message = message.replace(/\f/g, '\n');
			battle.add('', '>>> ' + message.replace(/\n/g, '\n||'));
			try {
				/* oxlint-disable no-eval, no-unused-vars */
				const p1 = battle.sides[0];
				const p2 = battle.sides[1];
				const p3 = battle.sides[2];
				const p4 = battle.sides[3];
				const p1active = p1?.active[0];
				const p2active = p2?.active[0];
				const p3active = p3?.active[0];
				const p4active = p4?.active[0];
				const toID = battle.toID;
				const player = (input: string) => {
					input = toID(input);
					if (/^p[1-9]$/.test(input)) return battle.sides[parseInt(input.slice(1)) - 1];
					if (/^[1-9]$/.test(input)) return battle.sides[parseInt(input) - 1];
					for (const side of battle.sides) {
						if (toID(side.name) === input) return side;
					}
					return null;
				};
				const pokemon = (side: string | Side, input: string) => {
					if (typeof side === 'string') side = player(side)!;

					input = toID(input);
					if (/^[1-9]$/.test(input)) return side.pokemon[parseInt(input) - 1];
					return side.pokemon.find(p => p.baseSpecies.id === input || p.species.id === input);
				};
				let result = eval(message);
				/* oxlint-enable no-eval, no-unused-vars */

				if (result?.then) {
					result.then((unwrappedResult: any) => {
						unwrappedResult = Utils.visualize(unwrappedResult);
						battle.add('', 'Promise -> ' + unwrappedResult);
						battle.sendUpdates();
					}, (error: Error) => {
						battle.add('', '<<< error: ' + error.message);
						battle.sendUpdates();
					});
				} else {
					result = Utils.visualize(result);
					result = result.replace(/\n/g, '\n||');
					battle.add('', '<<< ' + result);
				}
			} catch (e: any) {
				battle.add('', '<<< error: ' + e.message);
			}
			break;
		case 'editbattle':
			try {
				this.editbattle(message);
				this.battle!.inputLog.push(`>editbattle ${message}`);
			} catch (e: any) {
				this.battle!.add('', '<<< error: ' + e.message);
			}
			break;
		case 'quizresult':
			this.quizresult(message);
			this.battle!.inputLog.push(`>quizresult ${message}`);
			break;
		case 'quizskill':
			this.quizskill(message);
			this.battle!.inputLog.push(`>quizskill ${message}`);
			break;
		case 'raidboss': {
			// Team Raid: the boss AI picks its move from the live battle
			const raid = this.battle!;
			const sideid = message.trim() as SideID;
			const side = raid.sides.find(s => s.id === sideid);
			if (!side?.activeRequest || side.isChoiceDone()) break;
			const choice = raidBossChoice(raid, side) || 'default';
			if (!raid.choose(sideid, choice)) {
				side.clearChoice();
				raid.choose(sideid, 'default');
			}
			// commitChoices logs the choice like any player's, so replays don't need the AI
			break;
		}
		case 'raidteammate': {
			// Team Raid: a teammate bot (server/raid-bots.ts) picks its move, switch-in or team from the live battle
			const raid = this.battle!;
			const sideid = message.trim() as SideID;
			const side = raid.sides.find(s => s.id === sideid);
			if (!side?.activeRequest || side.isChoiceDone()) break;
			const choice = raidTeammateChoice(raid, side) || 'default';
			if (!raid.choose(sideid, choice)) {
				side.clearChoice();
				raid.choose(sideid, 'default');
			}
			break;
		}
		case 'quizbot': {
			// 1v1 quiz bot: `>quizbot p2 hard` picks the bot's move (or switch-in) with the raid boss AI
			const sim = this.battle!;
			const [sideid, difficulty, sig = ''] = message.trim().split(/\s+/) as [SideID, string, string?];
			const side = sim.sides.find(s => s.id === sideid);
			if (!side?.activeRequest || side.isChoiceDone()) break;
			const noise = ({ easy: 0.9, normal: 0.45, hard: 0.15 } as Record<string, number>)[difficulty] ?? 0.45;
			// signature Pokemon, e.g. "rabsca:tera": it Terastallizes / Dynamaxes first
			const [signature, power] = sig.split(':');
			const choice = raidBossChoice(sim, side, Math.random, {
				tera: 'auto', noise, smartSwitch: true, signature, signaturePower: power as any,
			}) || 'default';
			if (!sim.choose(sideid, choice)) {
				side.clearChoice();
				sim.choose(sideid, 'default');
			}
			break;
		}
		case 'quizbotsig':
			this.quizbotsig(message);
			this.battle!.inputLog.push(`>quizbotsig ${message}`);
			break;
		case 'raidmult':
			this.raidmult(message);
			this.battle!.inputLog.push(`>raidmult ${message}`);
			break;
		case 'requestlog':
			this.push(`requesteddata\n${this.battle!.inputLog.join('\n')}`);
			break;
		case 'requestexport':
			this.push(`requesteddata\n${this.battle!.prngSeed}\n${this.battle!.inputLog.join('\n')}`);
			break;
		case 'requestteam':
			message = message.trim();
			const slotNum = parseInt(message.slice(1)) - 1;
			if (isNaN(slotNum) || slotNum < 0) {
				throw new Error(`Team requested for slot ${message}, but that slot does not exist.`);
			}
			const side = this.battle!.sides[slotNum];
			const team = Teams.pack(side.team);
			this.push(`requesteddata\n${team}`);
			break;
		case 'show-openteamsheets':
			this.battle!.showOpenTeamSheets();
			break;
		case 'version':
		case 'version-origin':
			break;
		default:
			throw new Error(`Unrecognized command ">${type} ${message}"`);
		}
	}
	/**
	 * Quiz Gate: `>quizresult p1 wrong atk` / `>quizresult p1 blank`
	 * p1 is the player who answered. On "wrong", their opponent's active Pokemon gets +1 in the given stat.
	 * An optional 4th word names the side that gets the boost.
	 * Stat `none`: no boost (Team Raid: `>quizresult p2 wrong none`).
	 */
	quizresult(message: string) {
		const battle = this.battle!;
		const [slot, outcome, stat, foeSlot] = message.trim().split(/\s+/);
		const sideIndex = parseInt(slot.slice(1)) - 1;
		const side = battle.sides[sideIndex];
		if (!side) return;
		if (outcome === 'blank') {
			battle.add('-message', `${side.name} didn't answer in time! A random move was used.`);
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
		this.quizBoost(side, foe, stat, 1, `${side.name} got the answer wrong! A random move was used`);
	}
	/** A wrong answer: `foe`'s active Pokemon gets the boost, or a Dunce Cap holder on `side` takes the drop instead. */
	quizBoost(side: Side, foe: Side | null, stat: string, stages: number, message: string) {
		const battle = this.battle!;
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
	 * Skills formats (the Skills Mod rule), instead of quizresult:
	 *   >quizskill p1 {"result":"right","tier":"Hard","damage":2}
	 *   >quizskill p1 {"result":"wrong","tier":"Easy","damage":0.5,"heal":0.25,"stat":"atk","boost":2}
	 *   >quizskill p1 {"result":"blank","tier":"Easy","damage":0.5}
	 * `damage` multiplies what p1's side does this turn. The numbers come from server/quiz-skills.ts. A right answer is
	 * only announced once the turn starts (see the rule). An empty `tier` is a question for switching.
	 */
	quizskill(message: string) {
		const battle = this.battle!;
		const space = message.indexOf(' ');
		const sideIndex = battle.sides.findIndex(s => s.id === message.slice(0, space).trim());
		const side = battle.sides[sideIndex];
		let skill: { result: string, tier: string, damage: number, heal?: number, stat?: string, boost?: number };
		try {
			skill = JSON.parse(message.slice(space + 1));
		} catch {
			return;
		}
		if (!side || !battle.ruleTable.has('skillsmod') || !(skill?.damage >= 0 && skill.damage <= 10)) return;
		(battle as any).skillsDamage = {
			...(battle as any).skillsDamage,
			[side.id]: { result: skill.result, tier: skill.tier, damage: skill.damage, turn: battle.turn },
		};
		if (skill.result === 'right') return;
		const random = `A random move was used${skill.damage === 1 ? '' : ` at ${skill.damage}x damage`}`;
		if (skill.result === 'blank') {
			battle.add('-message', `${side.name} didn't answer in time! ${random}.`);
			return;
		}
		const question = skill.tier ? `${skill.tier === 'Easy' ? 'an' : 'a'} ${skill.tier.toLowerCase()} question` : 'the answer';
		const text = `${side.name} got ${question} wrong! ${random}`;
		const foe = battle.sides[sideIndex % 2 === 0 ? 1 : 0];
		if (skill.boost && skill.stat) {
			this.quizBoost(side, foe, skill.stat, skill.boost, text);
		} else {
			battle.add('-message', `${text}.`);
		}
		const target = foe.active.find(p => p && !p.fainted);
		if (skill.heal && target && target.hp < target.maxhp) {
			battle.add('-message', `${foe.name}'s ${target.name} recovers some HP!`);
			target.heal(Math.max(1, Math.floor(target.maxhp * skill.heal)));
			battle.add('-heal', target, target.getHealth, '[silent]');
		}
	}
	/**
	 * 1v1 quiz bot: `>quizbotsig p2 {"species":"orbeetle","power":"dynamax","stats":{"Orbeetle":{"hp":90,...}}}`
	 * sets up the bot's signature Pokemon (server/quiz-bot.ts): custom base stats for each forme it takes (through
	 * ModifySpecies, so Mega Evolution and Gigantamax keep them), its ability after Mega Evolving, and its power
	 * (Terastallization or Dynamax) even in formats or gens that don't have it.
	 */
	quizbotsig(message: string) {
		const battle = this.battle!;
		const space = message.indexOf(' ');
		const side = battle.sides.find(s => s.id === message.slice(0, space).trim());
		let info: { species: string, power: string, stats: { [forme: string]: Partial<StatsTable> }, megaAbility?: string };
		try {
			info = JSON.parse(message.slice(space + 1));
		} catch {
			return;
		}
		if (!side || !info?.species) return;
		const isSignature = (mon: Pokemon) => mon.side === side && idOf(mon.baseSpecies.baseSpecies) === info.species;
		const custom = new Map<string, Species>();
		const customSpecies = (species: Species) => {
			const stats = info.stats?.[species.name];
			if (!stats) return species;
			let result = custom.get(species.name);
			if (!result) {
				result = Object.assign(Object.create(Object.getPrototypeOf(species)), species, {
					baseStats: { ...species.baseStats, ...stats },
				}) as Species;
				custom.set(species.name, result);
			}
			return result;
		};
		battle.onEvent('ModifySpecies', battle.format, (species: Species, pokemon: Pokemon) => (
			isSignature(pokemon) ? customSpecies(species) : species
		));
		if (info.megaAbility) {
			battle.onEvent('AfterMega', battle.format, (pokemon: Pokemon) => {
				const ability = battle.dex.abilities.get(info.megaAbility!);
				if (!isSignature(pokemon) || !ability.exists) return;
				pokemon.baseAbility = ability.id;
				pokemon.setAbility(ability.id, null, null, true);
				battle.add('-ability', pokemon, ability.name);
			});
		}
		for (const mon of side.pokemon) {
			if (!isSignature(mon)) continue;
			// the team was already built: apply the custom stats now
			const species = customSpecies(mon.species);
			const stats = battle.spreadModify(species.baseStats, mon.set);
			const full = mon.hp === mon.maxhp;
			mon.baseMaxhp = mon.maxhp = stats.hp;
			if (full) mon.hp = mon.maxhp;
			mon.species = species;
			mon.baseStoredStats = stats;
			for (const stat of ['atk', 'def', 'spa', 'spd', 'spe'] as const) mon.storedStats[stat] = stats[stat];
			mon.speed = mon.storedStats.spe;
			if (info.power === 'tera' && !mon.terastallized) mon.canTerastallize = mon.teraType;
		}
		if (info.power === 'tera') (side as any).quizBotTera = true;
		if (info.power === 'dynamax') {
			(side as any).quizBotDynamax = true;
			side.dynamaxUsed = false;
		}
		// a request already out (the first turn of a random battle) learns about the power too
		const request = side.activeRequest as any;
		for (const [i, mon] of side.active.entries()) {
			const data = request?.active?.[i];
			if (!data || !mon || !isSignature(mon)) continue;
			if (info.power === 'tera' && mon.canTerastallize) data.canTerastallize = mon.canTerastallize;
			if (info.power === 'dynamax' && mon.getDynamaxRequest()) {
				data.canDynamax = true;
				data.maxMoves = mon.getDynamaxRequest(true);
			}
		}
	}
	/**
	 * Team Raid: `>raidmult 1.5 2 p1=2 p2=0.5 p3=0` sets the party's damage multiplier against the boss for this turn.
	 * The second word is how many players got the Team Meteor question right (`-` if there was no Team Meteor),
	 * for the message. Each `pN=x` is that player's multiplier from answer speed, on top of the Team Meteor one.
	 */
	raidmult(message: string) {
		const battle = this.battle!;
		const [multStr, rightArg, ...speedArgs] = message.trim().split(/\s+/);
		const mult = parseFloat(multStr);
		if (!(mult > 0 && mult <= 10)) return;
		(battle as any).raidDamageMod = mult;
		const speed: Record<string, number> = {};
		const shown: string[] = [];
		for (const arg of speedArgs) {
			const [slot, value] = arg.split('=');
			const m = parseFloat(value);
			const side = /^p[1-4]$/.test(slot) ? battle.sides[parseInt(slot.slice(1)) - 1] : null;
			if (!side || !(m >= 0 && m <= 10)) continue;
			speed[slot] = m;
			shown.push(`${side.name} ${m}x`);
		}
		(battle as any).raidSpeedMods = speed;
		if (shown.length) battle.add('-message', `Answer speed: ${shown.join(', ')} damage to the boss this turn.`);
		const rightStr = rightArg === '-' ? undefined : rightArg;
		if (rightStr !== undefined && mult !== 1) {
			battle.add('-message', `Team Meteor! ${rightStr} player${rightStr === '1' ? '' : 's'} got it right: the party deals ${mult}x damage to the boss this turn.`);
		} else if (rightStr !== undefined) {
			battle.add('-message', `Team Meteor missed: nobody got it right, so no damage bonus this turn.`);
		}
	}
	editbattle(target: string) {
		const battle = this.battle!;
		const toID = battle.toID;
		const getPlayer = (originalInput: string) => {
			const input = toID(originalInput);
			if (/^p[1-9]$/.test(input)) return battle.sides[parseInt(input.slice(1)) - 1];
			if (/^[1-9]$/.test(input)) return battle.sides[parseInt(input) - 1];
			for (const side of battle.sides) {
				if (toID(side.name) === input) return side;
			}
			throw new Error(`Player "${originalInput}" not found`);
		};
		const getPokemon = (side: string | Side, input: string) => {
			if (typeof side === 'string') side = getPlayer(side)!;

			input = toID(input);
			let out = null;
			if (/^[1-9]$/.test(input)) out = side.pokemon[parseInt(input) - 1];
			else out = side.pokemon.find(p => p.baseSpecies.id === input || p.species.id === input);
			if (!out) throw new Error(`Pokemon "${side.name} ${input}" not found`);
			return out;
		};
		const requireInt = (input: string) => {
			const num = Number(input);
			if (!Number.isInteger(num)) throw new Error(`"${input}" is not an integer`);
			return num;
		};

		let user = null;
		if (target.startsWith('user:')) {
			[user, target] = Utils.splitFirst(target.slice(5), ',');
			target = target.trim();
		}
		battle.add('html', Utils.html`<div class="message-warning">${user ? `[${user}] ` : ''}<strong>/editbattle</strong> ${target}</div>`);

		let cmd;
		[cmd, target] = Utils.splitFirst(target, ' ');
		if (cmd.endsWith(',')) cmd = cmd.slice(0, -1);
		const targets = target.split(',');
		if (targets.length === 1 && targets[0] === '') targets.pop();
		switch (cmd) {
		case 'hp':
		case 'h': {
			if (targets.length !== 3) {
				battle.add("||<<< Error: Format should be: hp PLAYER, POKEMON, HP");
				return;
			}
			const [player, pokemon, hp] = targets;
			const p = getPokemon(toID(player), toID(pokemon));
			p.sethp(requireInt(hp));
			if (p.isActive) battle.add('-damage', p, p.getHealth);
			break;
		}
		case 'status':
		case 's': {
			if (targets.length !== 3) {
				battle.add("||<<< Error: Format should be: status PLAYER, POKEMON, STATUS");
				return;
			}
			const [player, pokemon, status] = targets.map(toID);
			const pl = getPlayer(player);
			const p = getPokemon(player, pokemon);
			p.setStatus(toID(status));
			if (!p.isActive) {
				battle.add('', 'please ignore the above');
				battle.add('-status', pl.active[0], pl.active[0].status, '[silent]');
			}
			break;
		}
		case 'pp': {
			if (targets.length !== 4) {
				battle.add("||<<< Error: Format should be: pp PLAYER, POKEMON, MOVE, PP");
				return;
			}
			const [player, pokemon, move, pp] = targets;
			const p = getPokemon(player, pokemon);
			const moveData = p.getMoveData(toID(move)) || p.moveSlots[parseInt(move) - 1];
			if (!moveData) {
				battle.add(`||<<< Error: Move "${move}" not found for Pokemon "${player} ${pokemon}"`);
				return;
			}
			moveData.pp = requireInt(pp);
			break;
		}
		case 'boost':
		case 'b': {
			if (targets.length !== 4) {
				battle.add("||<<< Error: Format should be: boost PLAYER, POKEMON, STAT, VALUE");
				return;
			}
			const [player, pokemon, stat, boostLevel] = targets;
			const p = getPokemon(player, pokemon);
			const statID = toID(stat) as BoostID;
			if (!['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'].includes(statID)) {
				battle.add(`||<<< Error: Invalid boost "${stat}:${boostLevel}"`);
				return;
			}
			battle.boost({ [statID]: requireInt(boostLevel) }, p);
			break;
		}
		case 'volatile':
		case 'v': {
			if (targets.length !== 3) {
				battle.add("||<<< Error: Format should be: volatile PLAYER, POKEMON, VOLATILE");
				return;
			}
			const [player, pokemon, volatile] = targets;
			const p = getPokemon(player, pokemon);
			p.addVolatile(toID(volatile));
			break;
		}
		case 'sidecondition':
		case 'sc': {
			if (targets.length !== 2) {
				battle.add("||<<< Error: Format should be: sidecondition PLAYER, SIDECONDITION");
				return;
			}
			const [player, sideCondition] = targets;
			const side = getPlayer(player);
			side.addSideCondition(toID(sideCondition), 'debug');
			break;
		}
		case 'fieldcondition': case 'pseudoweather':
		case 'fc': {
			if (targets.length !== 1) {
				battle.add("||<<< Error: Format should be: fieldcondition FIELD, PSEUDOWEATHER");
				return;
			}
			const [pseudoWeather] = targets;
			battle.field.addPseudoWeather(toID(pseudoWeather), 'debug');
			break;
		}
		case 'weather':
		case 'w': {
			if (targets.length !== 1) {
				battle.add("||<<< Error: Format should be: weather FIELD, WEATHER");
				return;
			}
			const [weather] = targets;
			battle.field.setWeather(toID(weather), 'debug');
			break;
		}
		case 'terrain':
		case 't': {
			if (targets.length !== 1) {
				battle.add("||<<< Error: Format should be: terrain FIELD, TERRAIN");
				return;
			}
			const [terrain] = targets;
			battle.field.setTerrain(toID(terrain), 'debug');
			break;
		}
		case 'reseed': {
			battle.resetRNG(target as PRNGSeed);
			if (targets.length) battle.add(`||Reseeded to ${targets.join(',')}`);
			break;
		}
		default:
			throw new Error(`Unknown editbattle command: ${cmd}`);
		}
	}

	override _writeEnd() {
		// if battle already ended, we don't need to pushEnd.
		if (!this.atEOF) this.pushEnd();
		this._destroy();
	}

	override _destroy() {
		if (this.battle) this.battle.destroy();
	}
}

/**
 * Splits a BattleStream into omniscient, spectator, p1, p2, p3 and p4
 * streams, for ease of consumption.
 */
export function getPlayerStreams(stream: BattleStream) {
	const streams = {
		omniscient: new Streams.ObjectReadWriteStream({
			write(data: string) {
				void stream.write(data);
			},
			writeEnd() {
				return stream.writeEnd();
			},
		}),
		spectator: new Streams.ObjectReadStream<string>({
			read() {},
		}),
		p1: new Streams.ObjectReadWriteStream({
			write(data: string) {
				void stream.write(data.replace(/(^|\n)/g, `$1>p1 `));
			},
		}),
		p2: new Streams.ObjectReadWriteStream({
			write(data: string) {
				void stream.write(data.replace(/(^|\n)/g, `$1>p2 `));
			},
		}),
		p3: new Streams.ObjectReadWriteStream({
			write(data: string) {
				void stream.write(data.replace(/(^|\n)/g, `$1>p3 `));
			},
		}),
		p4: new Streams.ObjectReadWriteStream({
			write(data: string) {
				void stream.write(data.replace(/(^|\n)/g, `$1>p4 `));
			},
		}),
	};
	(async () => {
		for await (const chunk of stream) {
			const [type, data] = Utils.splitFirst(chunk, `\n`);
			switch (type) {
			case 'update':
				const channelMessages = extractChannelMessages(data, [-1, 0, 1, 2, 3, 4]);
				streams.omniscient.push(channelMessages[-1].join('\n'));
				streams.spectator.push(channelMessages[0].join('\n'));
				streams.p1.push(channelMessages[1].join('\n'));
				streams.p2.push(channelMessages[2].join('\n'));
				streams.p3.push(channelMessages[3].join('\n'));
				streams.p4.push(channelMessages[4].join('\n'));
				break;
			case 'sideupdate':
				const [side, sideData] = Utils.splitFirst(data, `\n`);
				streams[side as SideID].push(sideData);
				break;
			case 'end':
				// ignore
				break;
			}
		}
		for (const s of Object.values(streams)) {
			s.pushEnd();
		}
	})().catch(err => {
		for (const s of Object.values(streams)) {
			s.pushError(err, true);
		}
	});
	return streams;
}

export abstract class BattlePlayer {
	readonly stream: Streams.ObjectReadWriteStream<string>;
	readonly log: string[];
	readonly debug: boolean;

	constructor(playerStream: Streams.ObjectReadWriteStream<string>, debug = false) {
		this.stream = playerStream;
		this.log = [];
		this.debug = debug;
	}

	async start() {
		for await (const chunk of this.stream) {
			this.receive(chunk);
		}
	}

	receive(chunk: string) {
		for (const line of chunk.split('\n')) {
			this.receiveLine(line);
		}
	}

	receiveLine(line: string) {
		if (this.debug) console.log(line);
		if (!line.startsWith('|')) return;
		const [cmd, rest] = Utils.splitFirst(line.slice(1), '|');
		if (cmd === 'request') return this.receiveRequest(JSON.parse(rest));
		if (cmd === 'error') return this.receiveError(new Error(rest));
		this.log.push(line);
	}

	abstract receiveRequest(request: ChoiceRequest): void;

	receiveError(error: Error) {
		throw error;
	}

	choose(choice: string) {
		void this.stream.write(choice);
	}
}

export class BattleTextStream extends Streams.ReadWriteStream {
	readonly battleStream: BattleStream;
	currentMessage: string;

	constructor(options: { debug?: boolean }) {
		super();
		this.battleStream = new BattleStream(options);
		this.currentMessage = '';
		void this._listen();
	}

	async _listen() {
		for await (let message of this.battleStream) {
			if (!message.endsWith('\n')) message += '\n';
			this.push(message + '\n');
		}
		this.pushEnd();
	}

	override _write(message: string | Buffer) {
		this.currentMessage += `${message}`;
		const index = this.currentMessage.lastIndexOf('\n');
		if (index >= 0) {
			void this.battleStream.write(this.currentMessage.slice(0, index));
			this.currentMessage = this.currentMessage.slice(index + 1);
		}
	}

	override _writeEnd() {
		return this.battleStream.writeEnd();
	}
}
