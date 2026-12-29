'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');
const HitBadge = require('../../dist/server/hit-badge');
const TeamRaid = require('../../dist/server/team-raid');
const { BossChat, LINES } = require('../../dist/server/raid-boss-chat');
const common = require('../common');
global.Ladders = require('../../dist/server/ladders').Ladders;

// 1x1 white PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC', 'base64');

function makeBank(problems) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-'));
	fs.mkdirSync(path.join(dir, 'images'));
	for (const q of problems) fs.writeFileSync(path.join(dir, 'images', `${q.id}.png`), PNG);
	fs.writeFileSync(path.join(dir, 'team.idx'), JSON.stringify({ problems }));
	return dir;
}

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Team Raid', () => {
	describe('free-response answers', () => {
		const cases = [
			['11', '11', true], ['11', ' 11. ', true], ['11', '12', false],
			['1/30', '1/30', true], ['1/30', '0.033', false], ['1/30', '2/60', true],
			['-3/4', '-0.75', true], ['-3/4', '−3/4', true],
			['2sqrt3', '2√3', true], ['2sqrt3', 'sqrt(12)', true], ['2\\sqrt{3}', '2 sqrt 3', true],
			['3pi', '3π', true], ['DNE|no solution', 'dne', true], ['DNE|no solution', 'No Solution', true],
			['(2,3)', '(2, 3)', true], ['(2,3)', '(3,2)', false], ['1,000', '1000', true],
			['5', '', false], ['2^10', '1024', true],
			// units: the key never says which one, so any is fine
			['4', '4%', true], ['4', '4 percent', true], ['0.04', '4%', true], ['1/25', '4%', true], ['4', '5%', false],
			['4', '0.04', false], ['90', '90°', true], ['90', '90 degrees', true], ['12', '$12', true], ['12', '12$', true],
			['12', '12 cm', true], ['12', '12 sq. in.', true], ['12', '12 cm²', true], ['12', '12 square units', true],
			['3pi', '3π ft^3', true], ['2sqrt3', '2√3 m', true], ['1/2', '1/2 mile', true], ['12', '13 cm', false],
			// big numbers have to be exact
			['2011015', '2011016', false], ['2011015', '2,011,015', true], ['679500000000000', '679500000000001', false],
			['2000000.5', '2000001.5', false], ['100pi', '314.1593', true], ['1/3', '0.3333333', true],
			['3pi', '3', false], ['4', '%', false], ['4', 'cm', false], ['4', '4x', false],
		];
		for (const [key, typed, ok] of cases) {
			it(`${JSON.stringify(typed)} ${ok ? 'matches' : 'does not match'} ${JSON.stringify(key)}`, () => {
				assert.equal(TeamRaid.isCorrectAnswer(key, typed), ok);
			});
		}
	});

	describe('answer speed', () => {
		it('gives 2x within 25s, 1x within 50s and 0.5x after that', () => {
			assert.equal(TeamRaid.PART_SECONDS, 75);
			const cases = [[0, 2], [25, 2], [25.1, 1], [50, 1], [50.5, 0.5], [75, 0.5], [75.1, 0.5]];
			for (const [secs, mult] of cases) assert.equal(TeamRaid.speedMult(secs), mult, `${secs}s`);
		});
	});

	describe('random party teams', () => {
		it('draws 3 Doubles Ubers Pokemon with at most one Restricted Legendary', () => {
			const ruleTable = Dex.formats.getRuleTable(Dex.formats.get('gen9doublesubers'));
			let sawRestricted = false;
			for (let i = 0; i < 300; i++) {
				const team = Teams.unpack(TeamRaid.makePartyTeam());
				assert.equal(team.length, 3);
				const species = team.map(set => Dex.species.get(set.species));
				assert.equal(new Set(species.map(sp => sp.baseSpecies)).size, 3);
				for (const sp of species) assert(!ruleTable.isBannedSpecies(sp), `${sp.name} is banned in Doubles Ubers`);
				const restricted = species.filter(sp => sp.tags.includes('Restricted Legendary')).length;
				assert(restricted <= 1, `${species.map(sp => sp.name).join(', ')} has ${restricted} restricted`);
				if (restricted) sawRestricted = true;
			}
			assert(sawRestricted);
		});
	});

	describe('support moves', () => {
		// p1 sees p2 at 1, p4 (the boss) at 2 and p3 at -2
		function raid() {
			const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[{ species: 'Wynaut', moves: ['helpinghand', 'healpulse'] }],
				[{ species: 'Magikarp', moves: ['tackle'] }],
				[{ species: 'Magikarp', moves: ['tackle'] }],
				[{ species: 'Snorlax', moves: ['sleeptalk', 'helpinghand'] }],
			]);
			assert.equal(battle.p1.active[0].getLocOf(battle.p4.active[0]), 2);
			return battle;
		}

		it('lets a 0x (slow or wrong) attacker do nothing to the boss', () => {
			const battle = raid();
			battle.raidSpeedMods = { p2: 0, p3: 2 };
			battle.makeChoices('move helpinghand -2', 'move tackle', 'move tackle', 'move sleeptalk');
			assert(battle.log.some(line => line.includes(`does no damage to the boss`)));
			const hits = battle.log.filter(line => /^\|-damage\|p4\w: .*\/2305$/.test(line));
			assert.equal(hits.length, 1, 'only the 2x attacker hurts the boss');
		});

		it('previews each move without giving away the boss\'s item and ability, or changing the battle', () => {
			const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed: [1, 2, 3, 4] }, [
				[{ species: 'Snorlax', item: 'choiceband', moves: ['tackle', 'seismictoss', 'curse', 'shadowball'] }],
				[{ species: 'Flareon', moves: ['flamewheel'], teraType: 'Fire' }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Snorlax', ability: 'thickfat', item: 'chilanberry', moves: ['sleeptalk'] }],
			]);
			const [tackle, toss, curse, ghost] = battle.p1.activeRequest.hitPreviews.moves;
			assert.deepEqual(tackle.factors.map(f => f.name), ["Snorlax's +1 Def", 'Choice Band', 'STAB']);
			assert.equal(toss, null);
			assert.equal(curse, null);
			assert.equal(ghost.mult, 0);
			const fire = () => battle.p2.activeRequest.hitPreviews;
			const names = hit => hit.factors.map(f => f.name);
			assert(!names(fire().moves[0]).includes('Thick Fat'));
			assert.equal(fire().tera[0].factors.find(f => f.name === 'STAB').mult, 2);
			assert.equal(battle.p4.activeRequest.hitPreviews, undefined);
			assert.equal(battle.p4.active[0].item, 'chilanberry');
			battle.makeChoices('move curse', 'move flamewheel', 'move splash', 'move sleeptalk');
			assert(names(fire().moves[0]).includes('Thick Fat'), 'shown in the log by now');
		});

		it('gives previews that match the hit', () => {
			const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed: [1, 2, 3, 4] }, [
				[{ species: 'Snorlax', item: 'lifeorb', moves: ['tackle'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Snorlax', ability: 'battlearmor', moves: ['sleeptalk'] }],
			]);
			battle.p1.active[0].boosts.atk = 2;
			battle.makeChoices('move tackle', 'move splash', 'move splash', 'move sleeptalk');
			const from = battle.log.length;
			const { mult } = battle.p1.activeRequest.hitPreviews.moves[0];
			battle.makeChoices('move tackle', 'move splash', 'move splash', 'move sleeptalk');
			const counter = battle.log.slice(from).find(line => line.startsWith('|raw|')).replace(/<[^>]+>/g, '');
			assert(counter.startsWith(`|raw|${Number(mult.toFixed(2))}x`), `${mult}: ${counter}`);
		});

		it('lets Helping Hand boost the teammate it was aimed at', () => {
			const battle = raid();
			battle.makeChoices('move helpinghand -2', 'move tackle', 'move tackle', 'move sleeptalk');
			assert(battle.log.some(line => line.startsWith('|-singleturn|p3b: Magikarp|Helping Hand')));
		});

		it('counts what multiplied each hit on the boss, without changing any damage', () => {
			const play = trace => {
				const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed: [1, 2, 3, 4] }, [
					[{ species: 'Wynaut', moves: ['helpinghand'] }],
					[{ species: 'Magikarp', item: 'lifeorb', moves: ['tackle'] }],
					[{ species: 'Snorlax', item: 'choiceband', moves: ['tackle'] }],
					[{ species: 'Snorlax', moves: ['sleeptalk'] }],
				]);
				if (!trace) battle.traceHits = false;
				battle.raidDamageMod = 1.5;
				battle.raidSpeedMods = { p2: 0.5, p3: 2 };
				battle.p3.active[0].boosts.atk = 2;
				battle.makeChoices('move helpinghand -2', 'move tackle', 'move tackle', 'move sleeptalk');
				return battle.log.filter(line => !line.startsWith('|t:|'));
			};
			const log = play(true);
			const counters = log.filter(line => line.startsWith('|raw|'));
			assert.equal(counters.length, 2);
			const text = counters.find(line => line.includes('Choice Band')).replace(/<[^>]+>/g, '');
			for (const part of ['Answer speed 2x', 'Team Meteor 1.5x', 'Helping Hand 1.5x', '+2 Atk 2x', 'Choice Band 1.5x', 'STAB 1.5x', '+1 Def 0.67x']) {
				assert(text.includes(part), `${part}: ${text}`);
			}
			assert(!text.includes('AMC Random Team Raid'));
			// 2 * 1.5 * 1.5 * 2 * 1.5 * 1.5 / 1.5, and half as much again for a critical hit
			assert(text.includes(text.includes('Critical hit') ? '|raw|20.3x' : '|raw|13.5x'), text);
			assert.deepEqual(log.filter(line => !line.startsWith('|raw|')), play(false));
		});

		it('sends Helping Hand aimed at the boss to a teammate instead', () => {
			const battle = raid();
			battle.makeChoices('move helpinghand 2', 'move tackle', 'move tackle', 'move sleeptalk');
			assert(!battle.log.some(line => /\|-singleturn\|p4/.test(line)));
			assert(battle.log.some(line => /^\|-singleturn\|p[23][ab]: Magikarp\|Helping Hand/.test(line)));
		});

		it('never heals the boss with Heal Pulse', () => {
			const battle = raid();
			const boss = battle.p4.active[0];
			boss.hp = 100;
			battle.makeChoices('move healpulse 2', 'move tackle', 'move tackle', 'move sleeptalk');
			assert(!battle.log.some(line => line.startsWith('|-heal|p4')));
			assert(battle.log.some(line => /^\|move\|p1a: Wynaut\|Heal Pulse\|p[23][ab]: Magikarp/.test(line)));
		});

		it('makes the boss fail support moves on the party', () => {
			const battle = raid();
			battle.makeChoices('move healpulse -2', 'move tackle', 'move tackle', 'move helpinghand 1');
			assert(!battle.log.some(line => /\|-singleturn\|p[123]/.test(line)));
			assert(battle.log.some(line => line.startsWith('|-fail|p4b: Snorlax')));
		});
	});

	describe('the raid\'s best hit', () => {
		const { showBestHit, showHit } = require('../../dist/sim/battle-counters');
		const play = mults => {
			const log = [];
			const battle = { raidDamageMod: 1, add: (...parts) => log.push(parts.join('|').replace(/<[^>]+>/g, '')) };
			for (const mult of mults) {
				const factors = [{ name: 'Answer speed', mult }];
				battle.counterHit = { side: 'p1', name: 'Ann', move: 'Crunch', mult, factors, hits: 1 };
				showHit(battle);
			}
			showBestHit(battle);
			return log;
		};
		it('is not mentioned while every hit is weak', () => {
			const log = play([0.5, 0.75, 1.5, 0.5]);
			assert.equal(log.length, 4);
			for (const line of log) assert.doesNotMatch(line, /best|Biggest/);
		});
		it('is celebrated from 2x up, when it beats the last one', () => {
			const log = play([3, 0.75, 4, 1, 4]);
			assert.doesNotMatch(log[0], /best/);
			assert.match(log[1], /Raid best: 3x by Ann/);
			assert.match(log[2], /New raid best!/);
			assert.match(log[3], /Raid best: 4x by Ann/);
			assert.doesNotMatch(log[4], /New raid best/);
			assert.match(log[5], /Biggest multiplier of the raid: 4x, from Ann's Crunch!/);
			assert.match(play([0.5, 2])[1], /New raid best!/);
		});
	});
	describe('boss AI', () => {
		const { raidBossChoice } = require('../../dist/sim/raid-boss-ai');
		function raid(boss, party) {
			return common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [...party.map(set => [set]), [boss]]);
		}
		const flat = () => 0.5;

		it('skips moves the party is immune to and hits a weakness', () => {
			const battle = raid({ species: 'Garchomp', moves: ['earthquake', 'dragonclaw', 'stoneedge', 'firefang'] }, [
				{ species: 'Corviknight', moves: ['bravebird'] },
				{ species: 'Rotom-Wash', ability: 'levitate', moves: ['hydropump'] },
				{ species: 'Togekiss', moves: ['airslash'] },
			]);
			const togekiss = battle.p4.active[0].getLocOf(battle.p3.active[0]);
			assert.equal(raidBossChoice(battle, battle.p4, flat), `move 3 ${togekiss}`);
		});

		it('uses a spread move when it hits everyone hard', () => {
			const battle = raid({ species: 'Garchomp', moves: ['earthquake', 'dragonclaw', 'stoneedge', 'firefang'] }, [
				{ species: 'Heatran', moves: ['flamethrower'] },
				{ species: 'Tyranitar', moves: ['crunch'] },
				{ species: 'Excadrill', moves: ['ironhead'] },
			]);
			assert.equal(raidBossChoice(battle, battle.p4, flat), 'move 1');
		});

		it('heals when low and attacks when healthy', () => {
			const battle = raid({ species: 'Blissey', moves: ['softboiled', 'seismictoss', 'thunderwave', 'calmmind'] }, [
				{ species: 'Garchomp', moves: ['earthquake'] },
				{ species: 'Dragapult', moves: ['dracometeor'] },
				{ species: 'Kingambit', moves: ['ironhead'] },
			]);
			const boss = battle.p4.active[0];
			boss.hp = Math.floor(boss.maxhp * 0.3);
			assert.equal(raidBossChoice(battle, battle.p4, flat), 'move 1');
			boss.hp = boss.maxhp;
			assert.notEqual(raidBossChoice(battle, battle.p4, flat), 'move 1');
		});

		it('Terastallizes as a Tera boss only', () => {
			const choice = set => {
				const battle = raid({ species: 'Kyogre', moves: ['surf', 'icebeam'], ...set }, [
					{ species: 'Rillaboom', moves: ['woodhammer'] },
					{ species: 'Landorus-Therian', moves: ['earthquake'] },
					{ species: 'Garchomp', moves: ['earthquake'] },
				]);
				return raidBossChoice(battle, battle.p4, flat);
			};
			assert.match(choice({ name: 'Raid Boss', teraType: 'Water' }), / terastallize$/);
			assert.doesNotMatch(choice({ name: 'Raid Boss' }), /terastallize/);
			// saved before Update 2.14.24
			assert.match(choice({ name: 'Tera Kyogre', teraType: 'Water' }), / terastallize$/);
			assert.doesNotMatch(choice({ name: 'Kyogre', teraType: 'Water' }), /terastallize/);
		});
	});

	describe('makeBoss', () => {
		const { isTeraBoss, isDynamaxBoss } = require('../../dist/sim/raid-boss-ai');
		for (const kind of ['legendary', 'tera', 'mega', 'dynamax', 'eternamax']) {
			it(`calls a ${kind} boss Raid Boss, and it's still one`, () => {
				for (let i = 0; i < 15; i++) {
					const packed = TeamRaid.makeBoss(kind);
					const [set] = Teams.unpack(packed);
					assert.equal(set.name, 'Raid Boss');
					const species = Dex.species.get(set.species);
					assert(species.exists, packed);
					assert.equal(isTeraBoss(set), kind === 'tera');
					assert.equal(isDynamaxBoss(set), kind === 'dynamax');
					assert.equal(species.isMega || species.forme === 'Primal', kind === 'mega');
					assert.equal(species.forme === 'Eternamax', kind === 'eternamax');
					const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
						...[1, 2, 3].map(() => [{ species: 'Pawmot', moves: ['tackle'] }]), [set],
					]);
					const [mon] = battle.p4.pokemon;
					const base = battle.spreadModify(species.baseStats, mon.set).hp;
					// Terapagos changes its form, and its HP, as it comes in
					if (species.id !== 'terapagos') assert.equal(mon.maxhp, Math.floor(base * 5 * (kind === 'dynamax' ? 2 : 1)));
					assert(mon.maxhp >= 1000, packed);
					const log = battle.log.join('\n');
					assert(log.includes(`|switch|p4b: Raid Boss|${species.baseSpecies}`), log);
					assert.equal(log.includes('The boss is Dynamaxed'), kind === 'dynamax');
				}
			});
		}
	});

	describe('boss HP after a forme change', () => {
		const raid = (set, mate = 'Pawmot') => common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
			[{ species: mate, moves: ['tackle', 'splash'] }], [{ species: 'Pawmot', moves: ['splash'] }],
			[{ species: 'Pawmot', moves: ['splash'] }], [{ name: 'Raid Boss', moves: ['splash'], ...set }],
		]);
		const hpOf = (battle, species) => battle.spreadModify(Dex.species.get(species).baseStats, battle.p4.pokemon[0].set).hp;

		it('Terapagos has 5x HP, and more as a Tera boss once it Terastallizes', () => {
			const battle = raid({ species: 'Terapagos', ability: 'terashift', teraType: 'Stellar' });
			const boss = battle.p4.active[0] || battle.p4.pokemon[0];
			assert.equal(boss.species.name, 'Terapagos-Terastal');
			assert.equal(boss.maxhp, 5 * hpOf(battle, 'Terapagos-Terastal'));
			assert.equal(boss.hp, boss.maxhp);
			battle.makeChoices('move splash', 'move splash', 'move splash', 'move splash terastallize');
			assert.equal(boss.species.name, 'Terapagos-Stellar');
			assert.equal(boss.maxhp, 5 * hpOf(battle, 'Terapagos-Stellar'));
			assert.equal(boss.hp, boss.maxhp);
		});

		it('keeps double HP, and what restricted legendaries add', () => {
			assert.equal(raid({ species: 'Terapagos', ability: 'terashift', gigantamax: true }).p4.pokemon[0].maxhp, 10 * 331);
			const battle = raid({ species: 'Terapagos', ability: 'terashift' }, 'Kyogre');
			assert.equal(battle.p4.pokemon[0].maxhp, Math.floor(5.5 * hpOf(battle, 'Terapagos-Terastal')));
		});

		it('Mimikyu keeps its HP when its Disguise breaks', () => {
			const battle = raid({ species: 'Mimikyu', ability: 'disguise' });
			const boss = battle.p4.pokemon[0];
			const { maxhp } = boss;
			boss.formeChange('Mimikyu-Busted', battle.dex.abilities.get('disguise'), true);
			assert.equal(boss.maxhp, maxhp);
			assert.equal(boss.hp, maxhp);
		});
	});

	describe('Speed Priority', () => {
		function raid(moves = ['tackle', 'splash']) {
			const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[{ species: 'Shuckle', moves }, { species: 'Pyukumuku', moves }],
				[{ species: 'Magikarp', moves: ['tackle'] }],
				[{ species: 'Pyukumuku', moves: ['tackle'] }],
				[{ species: 'Regieleki', moves: ['splash', 'quickattack'] }],
			]);
			battle.p1.name = 'Ann';
			battle.p3.name = 'Cal';
			return battle;
		}
		/** sends the round's multipliers, plays the turn and returns who moved, in order */
		function turn(battle, mult, p1 = 'move 1', boss = 'move splash') {
			const stream = Object.create(require('../../dist/sim/battle-stream').BattleStream.prototype);
			stream.battle = battle;
			stream.raidmult(mult);
			const from = battle.log.length;
			battle.makeChoices(p1, 'move 1', 'move 1', boss);
			return battle.log.slice(from).filter(line => line.startsWith('|move|')).map(line => line.slice(6, 8)).join(' ');
		}
		const message = battle => battle.log.filter(line => line.includes('+1 priority'));

		it('moves the fast answers ahead of a faster boss, for that turn only', () => {
			const battle = raid();
			assert.equal(turn(battle, '1 - p1=2 p2=1 p3=2 first=p1,p3'), 'p3 p1 p4 p2');
			assert.deepEqual(message(battle), ['|-message|Fast answers! Ann and Cal get +1 priority this turn.']);
			assert.equal(turn(battle, '1 - p1=2 p2=1 p3=2'), 'p4 p2 p3 p1');
			assert.equal(message(battle).length, 1);
		});

		it('is one step: a boss with a +1 move ties, and its Speed decides', () => {
			assert.equal(turn(raid(), '1 - p1=2 first=p1', 'move 1', 'move quickattack 1'), 'p4 p1 p2 p3');
		});

		it('does nothing, and says nothing, for someone who switches', () => {
			const battle = raid();
			assert.equal(turn(battle, '1 - p1=2 first=p1', 'switch 2'), 'p4 p2 p3');
			assert.deepEqual(message(battle), []);
		});
	});

	describe('Imposter', () => {
		const ditto = { species: 'Ditto', ability: 'imposter', moves: ['transform'] };
		function raid(slot, leadFirst = false) {
			const teams = ['Garbodor', 'Hydrapple', 'Magikarp'].map(species => [{ species, moves: ['splash'] }]);
			teams[slot] = leadFirst ? [...teams[slot], ditto] : [ditto];
			return common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				...teams, [{ species: 'Delphox', moves: ['sleeptalk'] }],
			]);
		}

		for (const slot of [0, 1, 2]) {
			it(`copies the boss, not a teammate, as p${slot + 1}`, () => {
				const battle = raid(slot);
				const mon = battle.sides[slot].active[0];
				assert.equal(mon.species.name, 'Delphox');
				assert.deepEqual(mon.moves, ['sleeptalk']);
				assert(mon.maxhp < battle.p4.active[0].maxhp / 2, 'keeps its own HP');
			});

			it(`copies the boss when p${slot + 1} switches it in later`, () => {
				const battle = raid(slot, true);
				const choices = ['move splash', 'move splash', 'move splash', 'move sleeptalk'];
				choices[slot] = 'switch 2';
				battle.makeChoices(...choices);
				assert.equal(battle.sides[slot].active[0].species.name, 'Delphox');
			});
		}
	});

	describe('teammates are not opponents', () => {
		const splash = species => ({ species, moves: ['splash'] });
		/** p1's Pokemon and bench, p2's, the boss's; p3 has a Magikarp */
		function raid(first, second, boss, seed = [1, 2, 3, 4]) {
			return common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed }, [
				[].concat(first), [].concat(second), [splash('Magikarp')], [{ species: 'Snorlax', moves: ['sleeptalk'], ...boss }],
			]);
		}
		const mon = (battle, n) => battle.sides[n - 1].active[0];

		it('Trace copies the boss\'s ability', () => {
			for (let i = 1; i <= 8; i++) {
				const battle = raid({ species: 'Porygon2', ability: 'trace', moves: ['splash'] },
					{ species: 'Gyarados', ability: 'moxie', moves: ['splash'] }, { ability: 'thickfat' }, [i, 2, 3, 4]);
				assert.equal(mon(battle, 1).ability, 'thickfat');
			}
		});

		it('Download compares the boss\'s defenses only', () => {
			// the boss's Defense is lower, but with Steelix's added it wouldn't be
			const battle = raid({ species: 'Genesect', ability: 'download', moves: ['splash'] }, splash('Steelix'));
			assert.equal(mon(battle, 1).boosts.spa, 0);
			assert.equal(mon(battle, 1).boosts.atk, 1);
		});

		for (const [ability, species] of [['shadowtag', 'Gothitelle'], ['arenatrap', 'Dugtrio'], ['magnetpull', 'Magnezone']]) {
			it(`${ability} doesn't trap teammates`, () => {
				const battle = raid([splash('Steelix'), splash('Magikarp')], { species, ability, moves: ['splash'] });
				assert(!mon(battle, 1).trapped && !mon(battle, 1).maybeTrapped);
				battle.makeChoices('switch 2', 'move splash', 'move splash', 'move sleeptalk');
				assert.equal(mon(battle, 1).species.name, 'Magikarp');
			});
		}

		it('still lets the boss trap the party', () => {
			const battle = raid([splash('Steelix'), splash('Magikarp')], splash('Magikarp'), { species: 'Gothitelle', ability: 'shadowtag' });
			assert(mon(battle, 1).trapped);
		});

		it('Unnerve only stops the boss\'s Berries', () => {
			const battle = raid({ species: 'Snorlax', item: 'sitrusberry', moves: ['splash'] },
				{ species: 'Tyranitar', ability: 'unnerve', moves: ['splash'] }, { item: 'lumberry' });
			assert(battle.runEvent('TryEatItem', mon(battle, 1), null, null, mon(battle, 1).getItem()));
			assert(!battle.runEvent('TryEatItem', mon(battle, 4), null, null, mon(battle, 4).getItem()));
		});

		for (const holder of ['opportunist', 'mirrorherb']) {
			it(`${holder} doesn't copy a teammate's boosts`, () => {
				const battle = raid({ species: 'Espathra', ability: holder === 'opportunist' ? holder : 'frisk', moves: ['splash'] },
					{ species: 'Scizor', moves: ['swordsdance'] });
				// now, or the boss's own boosts would use it up
				if (holder === 'mirrorherb') mon(battle, 1).setItem(holder);
				const before = mon(battle, 1).boosts.atk;
				battle.makeChoices('move splash', 'move swordsdance', 'move splash', 'move sleeptalk');
				assert.equal(mon(battle, 2).boosts.atk, 2);
				assert.equal(mon(battle, 1).boosts.atk, before);
			});
		}

		it('Imprison doesn\'t block teammates', () => {
			const battle = raid({ species: 'Mew', moves: ['imprison', 'splash'] }, splash('Magikarp'));
			battle.makeChoices('move imprison', 'move splash', 'move splash', 'move sleeptalk');
			assert(!battle.log.some(line => line.startsWith('|cant|p2')));
			assert(!mon(battle, 2).moveSlots[0].disabled);
		});

		it('Follow Me doesn\'t take a teammate\'s support move', () => {
			const battle = raid({ species: 'Clefable', moves: ['followme'] }, { species: 'Blissey', moves: ['healpulse'] });
			mon(battle, 3).hp = 1;
			battle.makeChoices('move followme', `move healpulse ${mon(battle, 2).getLocOf(mon(battle, 3))}`, 'move splash', 'move sleeptalk');
			assert(mon(battle, 3).hp > 1);
		});

		it('Frisk, Forewarn and Anticipation only look at the boss', () => {
			for (const ability of ['frisk', 'forewarn', 'anticipation']) {
				const battle = raid({ species: 'Snorlax', ability, moves: ['splash'] },
					{ species: 'Machamp', item: 'leftovers', moves: ['closecombat'] });
				assert(!battle.log.some(line => /Frisk|Forewarn|Anticipation/.test(line)), ability);
			}
		});

		it('Intimidate and Supersweet Syrup lower the boss only', () => {
			for (const [ability, stat] of [['intimidate', 'atk'], ['supersweetsyrup', 'evasion']]) {
				const battle = raid({ species: 'Snorlax', ability, moves: ['splash'] }, splash('Magikarp'));
				for (const n of [2, 3]) assert.equal(mon(battle, n).boosts[stat], 0);
				assert(battle.log.some(line => line.startsWith(`|-unboost|p4b: Snorlax|${stat}`)));
			}
		});

		it('keeps what teammates\' auras do for each other', () => {
			const damage = ability => {
				const battle = raid({ species: 'Clefable', moves: ['moonblast'] }, { species: 'Xerneas', ability, moves: ['splash'] });
				battle.makeChoices('move moonblast', 'move splash', 'move splash', 'move sleeptalk');
				return mon(battle, 4).maxhp - mon(battle, 4).hp;
			};
			assert(damage('fairyaura') > damage('honeygather') * 1.2);
		});

		it('keeps the damage of spread moves', () => {
			const battle = raid({ species: 'Garchomp', moves: ['earthquake'] }, splash('Magikarp'));
			battle.makeChoices('move earthquake', 'move splash', 'move splash', 'move sleeptalk');
			assert(battle.log.some(line => line.startsWith('|raw|') && line.includes('Spread move')));
			assert.equal(mon(battle, 2).hp, mon(battle, 2).maxhp);
		});
	});

	describe('teammates are allies', () => {
		const splash = { species: 'Magikarp', moves: ['splash'] };
		function raid(first, second, boss, third = splash) {
			return common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed: [1, 2, 3, 4] }, [
				[].concat(first), [].concat(second), [third], [{ species: 'Snorlax', ability: 'honeygather', moves: ['sleeptalk'], ...boss }],
			]);
		}
		const mon = (battle, n) => battle.sides[n - 1].active[0];
		const attacker = move => ({ species: 'Porygon2', ability: 'honeygather', moves: [move] });
		/** how much damage p1's move does to the boss next to a p2 with this ability */
		function damage(move, species, ability, weather) {
			const battle = raid(attacker(move), { species, ability, moves: ['splash'] });
			if (weather) battle.field.setWeather(weather, mon(battle, 1));
			battle.makeChoices(`move ${move}`, 'move splash', 'move splash', 'move sleeptalk');
			return mon(battle, 4).maxhp - mon(battle, 4).hp;
		}

		for (const [name, move, species, mult, weather] of [
			['Power Spot', 'triattack', 'Stonjourner', 1.3], ['Battery', 'triattack', 'Charjabug', 1.3],
			['Steely Spirit', 'flashcannon', 'Perrserker', 1.5], ['Flower Gift', 'bodyslam', 'Cherrim', 1.5, 'sunnyday'],
		]) {
			it(`${name} boosts a teammate's attack`, () => {
				const ratio = damage(move, species, toID(name), weather) / damage(move, species, 'honeygather', weather);
				assert(Math.abs(ratio - mult) < 0.1, `${ratio}`);
			});
		}

		it('Telepathy or not, Earthquake doesn\'t hurt a teammate, but the boss\'s does', () => {
			for (const ability of ['telepathy', 'honeygather']) {
				const battle = raid(attacker('earthquake'), { species: 'Snorlax', ability, moves: ['splash'] }, { moves: ['earthquake'] });
				battle.p4.active[0].addVolatile('flinch');
				battle.makeChoices('move earthquake', 'move splash', 'move splash', 'move earthquake');
				assert.equal(mon(battle, 2).hp, mon(battle, 2).maxhp);
				assert(mon(battle, 4).hp < mon(battle, 4).maxhp);
				battle.makeChoices('move earthquake', 'move splash', 'move splash', 'move earthquake');
				assert(mon(battle, 2).hp < mon(battle, 2).maxhp);
			}
		});

		it('Friend Guard protects a teammate from the boss, and doesn\'t protect the boss', () => {
			const lost = (ability, n, moves) => {
				const battle = raid(attacker('triattack'), { species: 'Clefairy', ability, moves: ['splash'] }, { moves });
				battle.makeChoices('move triattack', 'move splash', 'move splash', moves[0] === 'tackle' ? 'move tackle 1' : 'move splash');
				return mon(battle, n).maxhp - mon(battle, n).hp;
			};
			// the boss aims at p1 (its location 1)
			assert(Math.abs(lost('friendguard', 1, ['tackle']) / lost('honeygather', 1, ['tackle']) - 0.75) < 0.05);
			assert.equal(lost('friendguard', 4, ['splash']), lost('honeygather', 4, ['splash']));
		});

		it('Plus and Minus work together', () => {
			const spa = ability => {
				const battle = raid({ species: 'Plusle', ability: 'plus', moves: ['splash'] },
					{ species: 'Minun', ability, moves: ['splash'] });
				return mon(battle, 1).getStat('spa', false, false);
			};
			assert(Math.abs(spa('minus') / spa('honeygather') - 1.5) < 0.05);
		});

		for (const [ability, move, broken] of [
			['sweetveil', 'spore', mon1 => mon1.status], ['pastelveil', 'toxic', mon1 => mon1.status],
			['aromaveil', 'taunt', mon1 => mon1.volatiles['taunt']],
		]) {
			it(`${ability} protects a teammate`, () => {
				const hit = other => {
					const battle = raid(attacker('splash'), { species: 'Alcremie', ability: other, moves: ['splash'] },
						{ moves: [move] });
					mon(battle, 4).boosts.accuracy = 6;
					battle.makeChoices('move splash', 'move splash', 'move splash', `move ${move} 1`);
					return !!broken(mon(battle, 1));
				};
				assert(hit('honeygather'));
				assert(!hit(ability));
			});
		}

		it('Queenly Majesty stops the boss\'s priority moves against a teammate, not a teammate\'s own', () => {
			const battle = raid(attacker('quickattack'), { species: 'Tsareena', ability: 'queenlymajesty', moves: ['splash'] },
				{ moves: ['quickattack'] });
			battle.makeChoices('move quickattack', 'move splash', 'move splash', 'move quickattack 1');
			assert.equal(mon(battle, 1).hp, mon(battle, 1).maxhp);
			assert(mon(battle, 4).hp < mon(battle, 4).maxhp);
		});

		it('Hospitality heals and Costar copies a teammate', () => {
			const bench = (species, ability) => [splash, { species, ability, moves: ['splash'] }];
			let battle = raid(bench('Sinistcha', 'hospitality'), { species: 'Blissey', moves: ['splash'] });
			mon(battle, 2).hp = 1;
			battle.makeChoices('switch 2', 'move splash', 'move splash', 'move sleeptalk');
			assert.equal(mon(battle, 2).hp, 1 + Math.floor(mon(battle, 2).maxhp / 4));
			battle = raid(bench('Flamigo', 'costar'), { species: 'Scizor', moves: ['splash'] });
			mon(battle, 2).boosts.atk = 3;
			battle.makeChoices('switch 2', 'move splash', 'move splash', 'move sleeptalk');
			assert.equal(mon(battle, 1).boosts.atk, 3);
		});

		it('Healer cures teammates, and Receiver takes the Ability of one that faints', () => {
			let battle = raid({ species: 'Blissey', ability: 'healer', moves: ['splash'] }, splash);
			mon(battle, 2).setStatus('par');
			for (let i = 0; i < 12 && mon(battle, 2).status; i++) battle.makeChoices('move splash', 'move splash', 'move splash', 'move sleeptalk');
			assert.equal(mon(battle, 2).status, '');
			battle = raid({ species: 'Passimian', ability: 'receiver', moves: ['splash'] },
				[{ species: 'Gyarados', ability: 'moxie', moves: ['splash'] }, splash], { moves: ['swift'] });
			mon(battle, 2).hp = 1;
			battle.makeChoices('move splash', 'move splash', 'move splash', 'move swift');
			assert.equal(mon(battle, 1).ability, 'moxie');
		});

		it('Symbiosis passes its item to a teammate, and Flower Veil guards a Grass-type one', () => {
			const battle = raid({ species: 'Snorlax', item: 'sitrusberry', moves: ['bellydrum'] },
				{ species: 'Oranguru', ability: 'symbiosis', item: 'leftovers', moves: ['splash'] });
			mon(battle, 1).hp = Math.floor(mon(battle, 1).maxhp * 0.6);
			battle.makeChoices('move bellydrum', 'move splash', 'move splash', 'move sleeptalk');
			assert.equal(mon(battle, 1).item, 'leftovers');
			const veil = raid({ species: 'Shaymin', moves: ['splash'] },
				{ species: 'Comfey', ability: 'flowerveil', moves: ['splash'] }, { moves: ['growl'] });
			veil.makeChoices('move splash', 'move splash', 'move splash', 'move growl');
			assert.equal(mon(veil, 1).boosts.atk, 0);
			assert.equal(mon(veil, 3).boosts.atk, -1);
		});

		it('party-wide moves still work once per player', () => {
			const battle = raid({ species: 'Blissey', moves: ['lifedew', 'howl'] }, splash);
			for (const n of [1, 2, 3]) mon(battle, n).hp = 1;
			battle.makeChoices('move lifedew', 'move splash', 'move splash', 'move sleeptalk');
			for (const n of [1, 2, 3]) assert.equal(mon(battle, n).hp, 1 + Math.round(mon(battle, n).maxhp / 4), `p${n}`);
			battle.makeChoices('move howl', 'move splash', 'move splash', 'move sleeptalk');
			for (const n of [1, 2, 3]) assert.equal(mon(battle, n).boosts.atk, 1, `p${n}`);
		});
	});

	describe('party-wide moves', () => {
		function raid(moves) {
			return common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[{ species: 'Wynaut', moves }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Snorlax', moves: ['sleeptalk'] }],
			]);
		}

		it('puts Reflect and Tailwind up for the whole party, not the boss', () => {
			for (const move of ['reflect', 'tailwind']) {
				const battle = raid([move]);
				battle.makeChoices('move 1', 'move splash', 'move splash', 'move sleeptalk');
				for (const side of [battle.p1, battle.p2, battle.p3]) assert(side.sideConditions[move], `${move} on ${side.id}`);
				assert(!battle.p4.sideConditions[move]);
			}
		});

		it('says it once when a side move covers the whole party, and names teams when it doesn\'t', () => {
			const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[{ species: 'Wynaut', moves: ['splash', 'rapidspin'] }],
				[{ species: 'Wynaut', moves: ['reflect', 'quickguard', 'splash'] }],
				[{ species: 'Wynaut', moves: ['splash'] }],
				[{ species: 'Snorlax', moves: ['stealthrock', 'spikes', 'sleeptalk'] }],
			]);
			battle.sides.forEach((side, i) => { side.name = ['Ann', 'Bo', 'Cy', 'Boss'][i]; });
			const turn = (...choices) => {
				const from = battle.log.length;
				battle.makeChoices(...choices);
				return battle.log.slice(from);
			};
			const said = lines => lines.filter(line => line.startsWith('|-message|')).map(line => line.slice(10));
			let lines = turn('move splash', 'move reflect', 'move splash', 'move stealthrock');
			assert.deepEqual(said(lines).sort(), [
				'Pointed stones float in the air around the whole raid party!',
				'Reflect made the whole raid party stronger against physical moves!',
			]);
			const rocks = lines.filter(line => line.startsWith('|-sidestart|') && line.includes('Stealth Rock'));
			assert.equal(rocks.length, 3, 'the client still draws the rocks on all three sides');
			assert(rocks.every(line => line.endsWith('|[silent]')));
			for (const side of battle.sides.slice(0, 3)) assert(side.sideConditions.stealthrock);
			assert(!battle.p4.sideConditions.stealthrock);

			lines = turn('move rapidspin', 'move quickguard', 'move splash', 'move sleeptalk');
			assert.deepEqual(said(lines).filter(line => line.includes('stones')), [`The pointed stones disappeared from around Ann's team!`]);
			assert.equal(lines.filter(line => line.startsWith('|-singleturn|')).length, 1);
			assert(said(lines).includes('Quick Guard covers the whole raid party. The Raid Boss is not affected.'));

			// each layer of Spikes says so again
			for (let i = 0; i < 2; i++) {
				lines = turn('move splash', 'move splash', 'move splash', 'move spikes');
				assert.deepEqual(said(lines).filter(line => line.includes('Spikes')), ['Spikes were scattered on the ground all around the whole raid party!']);
			}
			lines = turn('move splash', 'move splash', 'move splash', 'move sleeptalk');
			assert.deepEqual(said(lines), [`The whole raid party's Reflect wore off!`]);
		});

		it('speeds up every party member with Tailwind, never the boss', () => {
			const battle = raid(['tailwind']);
			const before = battle.sides.map(side => side.active[0].getActionSpeed());
			battle.makeChoices('move 1', 'move splash', 'move splash', 'move sleeptalk');
			const after = battle.sides.map(side => side.active[0].getActionSpeed());
			for (const i of [0, 1, 2]) assert.equal(after[i], before[i] * 2, `p${i + 1} doubled`);
			assert.equal(after[3], before[3], 'the boss is not affected');
		});

		it('heals and boosts every teammate with Life Dew and Howl', () => {
			let battle = raid(['lifedew']);
			const hurt = battle.p2.active[0];
			hurt.hp = 10;
			battle.makeChoices('move 1', 'move splash', 'move splash', 'move sleeptalk');
			assert(hurt.hp > 10);

			battle = raid(['howl']);
			battle.makeChoices('move 1', 'move splash', 'move splash', 'move sleeptalk');
			for (const side of [battle.p1, battle.p2, battle.p3]) assert.equal(side.active[0].boosts.atk, 1);
			assert.equal(battle.p4.active[0].boosts.atk, 1); // only the raid's starting +1
		});

		it('cures the whole party with Heal Bell', () => {
			const battle = raid(['healbell']);
			battle.p3.active[0].setStatus('brn');
			battle.makeChoices('move 1', 'move splash', 'move splash', 'move sleeptalk');
			assert.equal(battle.p3.active[0].status, '');
		});
	});

	describe('support moves without a target, like a random move after a wrong answer', () => {
		const make = (move, seed) => common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed }, [
			[{ species: 'Snorlax', moves: [move] }],
			[{ species: 'Blissey', moves: ['splash'] }],
			[{ species: 'Chansey', moves: ['splash'] }],
			[{ species: 'Snorlax', moves: ['splash'] }],
		]);
		const helped = (battle, choice, slot = 'p1') => {
			const choices = ['p1', 'p2', 'p3', 'p4'].map(id => (id === slot ? choice : 'move 1'));
			battle.makeChoices(...choices);
			return battle.log.filter(line => /^\|(-singleturn|-boost)\|p[1-4]/.test(line) && !line.includes('Raid')).at(-1).split('|')[2].slice(0, 2);
		};

		for (const move of ['helpinghand', 'coaching', 'aromaticmist']) {
			it(`${move} goes to either teammate, never to nobody`, () => {
				const seen = new Set();
				for (let i = 1; i <= 12; i++) {
					const battle = make(move, [i, 2, 3, 4]);
					seen.add(helped(battle, 'move 1'));
					assert(!battle.log.some(line => line.startsWith('|-fail|')));
				}
				assert(seen.has('p2') && seen.has('p3'));
			});
		}

		it('goes to the teammate who is left when the other one is out', () => {
			for (let i = 1; i <= 6; i++) {
				const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID, seed: [i, 2, 3, 4] }, [
					[{ species: 'Snorlax', moves: ['splash', 'helpinghand'] }],
					[{ species: 'Blissey', moves: ['memento'] }],
					[{ species: 'Chansey', moves: ['splash'] }],
					[{ species: 'Snorlax', moves: ['splash'] }],
				]);
				battle.makeChoices('move 1', 'move 1 2', 'move 1', 'move 1');
				assert(battle.p2.active[0].fainted);
				battle.choose('p1', 'move 2');
				battle.choose('p3', 'move 1');
				battle.choose('p4', 'move 1');
				assert(battle.log.some(line => line.startsWith('|-singleturn|p3')));
			}
		});

		it('lets every player aim Helping Hand at either teammate', () => {
			for (const [slot, others] of [['p1', ['p2', 'p3']], ['p2', ['p1', 'p3']], ['p3', ['p1', 'p2']]]) {
				for (const other of others) {
					const set = move => [{ species: 'Snorlax', moves: [move] }];
					const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID },
						['p1', 'p2', 'p3', 'p4'].map(id => set(id === slot ? 'helpinghand' : 'splash')));
					const loc = battle[slot].active[0].getLocOf(battle[other].active[0]);
					assert.equal(helped(battle, `move 1 ${loc}`, slot), other);
				}
			}
		});
	});

	describe('Leech Seed', () => {
		const make = (moves, bossMoves) => common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
			[{ species: 'Ferrothorn', ability: 'noguard', moves }],
			[{ species: 'Blissey', ability: 'shellarmor', moves: ['splash'] }],
			[{ species: 'Chansey', ability: 'shellarmor', moves: ['splash'] }],
			[{ species: 'Snorlax', ability: 'noguard', moves: bossMoves }],
		]);

		it('does nothing to the boss', () => {
			const battle = make(['leechseed'], ['splash']);
			const boss = battle.p4.active[0];
			battle.makeChoices('move leechseed -2', 'move splash', 'move splash', 'move splash');
			assert(!boss.volatiles['leechseed']);
			assert.equal(boss.hp, boss.maxhp);
			assert(battle.log.some(line => line.startsWith('|-immune|p4')));
		});

		it('takes the seeds off Sappy Seed, not its damage', () => {
			const battle = make(['sappyseed'], ['splash']);
			const boss = battle.p4.active[0];
			battle.makeChoices('move sappyseed -2', 'move splash', 'move splash', 'move splash');
			assert(!boss.volatiles['leechseed']);
			assert(boss.hp < boss.maxhp);
		});

		it('still works for the boss', () => {
			const battle = make(['splash'], ['leechseed']);
			const mon = battle.p2.active[0];
			const loc = battle.p4.active[0].getLocOf(mon);
			battle.makeChoices('move splash', 'move splash', 'move splash', `move leechseed ${loc}`);
			assert(mon.volatiles['leechseed']);
			assert(mon.hp < mon.maxhp);
		});
	});

	describe('percentage damage each turn', () => {
		// everyone else splashes, so all the damage to the boss comes from this Pokemon
		const make = (species, move, ability = 'noguard', bossMove = 'splash') => common.createBattle({
			formatid: TeamRaid.RANDOM_FORMAT_ID,
		}, [
			[{ species, ability, moves: [move, 'splash'] }],
			[{ species: 'Blissey', ability: 'shellarmor', moves: ['splash'] }],
			[{ species: 'Chansey', ability: 'shellarmor', moves: ['splash'] }],
			[{ species: 'Snorlax', ability: 'noguard', moves: [bossMove] }],
		]);
		const splash = battle => battle.makeChoices('move splash', 'move splash', 'move splash', 'move splash');

		it('Curse from a Ghost type does nothing to the boss, and costs the user nothing', () => {
			const battle = make('Dusclops', 'curse');
			const [mon, boss] = [battle.p1.active[0], battle.p4.active[0]];
			battle.makeChoices('move curse -2', 'move splash', 'move splash', 'move splash');
			splash(battle);
			assert.equal(boss.hp, boss.maxhp);
			assert.equal(mon.hp, mon.maxhp);
		});

		it('Curse from any other type still boosts the user', () => {
			const battle = make('Snorlax', 'curse');
			battle.makeChoices('move curse', 'move splash', 'move splash', 'move splash');
			assert.equal(battle.p1.active[0].boosts.atk, 1);
		});

		for (const [species, move] of [['Garganacl', 'saltcure'], ['Heatran', 'magmastorm'], ['Toxapex', 'infestation']]) {
			it(`${move} only does the damage of its hit`, () => {
				const battle = make(species, move);
				const boss = battle.p4.active[0];
				battle.makeChoices(`move ${move} -2`, 'move splash', 'move splash', 'move splash');
				const { hp } = boss;
				assert(hp < boss.maxhp);
				assert(!boss.volatiles['saltcure'] && !boss.volatiles['partiallytrapped']);
				splash(battle);
				assert.equal(boss.hp, hp);
			});
		}

		it('Perish Song fails, for the party too', () => {
			const battle = make('Politoed', 'perishsong');
			battle.makeChoices('move perishsong', 'move splash', 'move splash', 'move splash');
			for (let i = 0; i < 4; i++) splash(battle);
			assert(!battle.ended);
			assert(battle.sides.every(side => side.active[0].hp === side.active[0].maxhp));
		});

		it('Destiny Bond fails, so the boss survives knocking out its user', () => {
			const battle = make('Gengar', 'destinybond', 'shellarmor', 'crunch');
			const [mon, boss] = [battle.p1.active[0], battle.p4.active[0]];
			mon.hp = 1;
			battle.makeChoices('move destinybond', 'move splash', 'move splash', `move crunch ${boss.getLocOf(mon)}`);
			assert(mon.fainted);
			assert.equal(boss.hp, boss.maxhp);
			assert(!battle.ended);
		});

		it('leaves the boss\'s own moves alone', () => {
			const battle = make('Blissey', 'splash', 'shellarmor', 'saltcure');
			const loc = battle.p4.active[0].getLocOf(battle.p2.active[0]);
			battle.makeChoices('move splash', 'move splash', 'move splash', `move saltcure ${loc}`);
			assert(battle.p2.active[0].volatiles['saltcure']);
		});

		it('Sandstorm and Hail still hurt the boss', () => {
			for (const ability of ['sandstream', 'snowwarning']) {
				const battle = make('Tyranitar', ability === 'snowwarning' ? 'hail' : 'splash', ability);
				const boss = battle.p4.active[0];
				battle.makeChoices(ability === 'snowwarning' ? 'move hail' : 'move splash', 'move splash', 'move splash', 'move splash');
				assert.equal(boss.maxhp - boss.hp, Math.floor(boss.maxhp / 16));
			}
		});
	});

	describe('abilities', () => {
		it('lets a party Intimidate lower only the boss, and the boss\'s Intimidate the whole party', () => {
			const battle = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[{ species: 'Incineroar', ability: 'intimidate', moves: ['splash'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Snorlax', moves: ['sleeptalk'] }],
			]);
			const bossBoosts = battle.p4.active[0].boosts;
			assert.equal(bossBoosts.atk, bossBoosts.def - 1, 'the boss is intimidated');
			assert.equal(battle.p2.active[0].boosts.atk, 0, 'a teammate is not');
			assert.equal(battle.p3.active[0].boosts.atk, 0, 'a teammate is not');
			const bossSide = common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Magikarp', moves: ['splash'] }],
				[{ species: 'Incineroar', ability: 'intimidate', moves: ['splash'] }],
			]);
			for (const side of [bossSide.p1, bossSide.p2, bossSide.p3]) assert.equal(side.active[0].boosts.atk, -1);
		});
	});

	describe('what the boss says', () => {
		const say = (lines, bossChat = new BossChat(() => TeamRaid.BOSS_NAME)) => {
			const said = [];
			for (const line of ['|turn|1', ...lines]) {
				said.push(...bossChat.before(line));
				bossChat.read(line);
			}
			return [...said, ...bossChat.flush()].map(line => {
				assert(line.startsWith('|c| Mewtwo|'));
				return Object.keys(LINES).find(moment => LINES[moment].includes(line.slice('|c| Mewtwo|'.length)));
			});
		};
		const wrong = '|-message|Raider 1 got the answer wrong! A random move was used.';
		const speed = (a, b) => `|-message|Answer speed: Raider 1 ${a}x, Raider 2 ${b}x damage to the boss this turn.`;
		const hp = (left, from = '') => ['|split|p4', `|-damage|p4b: Boss|${left * 20}/2000${from}`, `|-damage|p4b: Boss|${left}/100${from}`];

		it('has lines for every moment', () => {
			for (const [moment, ...lines] of [
				['start', '|start'], ['wrong', wrong], ['quick', speed(2, 0)], ['quick', speed(0.5, 2)], [null, speed(1, 0.5)],
				['blank', '|-message|Raider 1 skipped the question! A random move was used.'],
				['blank', `|-message|Raider 1 didn't answer in time! A random move was used.`],
				['power', '|-terastallize|p4b: Boss|Fire'], ['power', '|-mega|p4b: Boss|Mewtwo|Mewtwonite Y'], [null, '|-mega|p2a: Mewtwo|Mewtwo|Mewtwonite Y'],
				['faint', '|faint|p2a: Pawmot'],
				['bigHit', ...hp(80)], [null, ...hp(81)], [null, ...hp(70, '|[from] Sandstorm')], ['halfHP', ...hp(50)], ['lowHP', ...hp(20)],
				['win', '|win|Mewtwo'], ['lose', '|win|Raider 1, Raider 2 & Raider 3'],
			]) assert.deepEqual(say(lines), moment ? [moment] : [], lines.join('\n'));
			for (const texts of Object.values(LINES)) assert(texts.length >= 3 && texts.every(text => !text.includes('|')));
		});

		it('says one thing a turn, and leaves a subject alone for a while', () => {
			assert.deepEqual(say([wrong, wrong, speed(2, 0), '|faint|p2a: Pawmot']), ['wrong']);
			assert.deepEqual(say([wrong, '|turn|2', wrong, speed(2, 0), '|turn|3', wrong, '|turn|4', wrong]), ['wrong', 'quick', 'wrong']);
		});

		it('goes through its lines before repeating one', () => {
			const bossChat = new BossChat(() => TeamRaid.BOSS_NAME);
			const said = LINES.wrong.flatMap((_, i) => {
				for (const line of [`|turn|${1 + i * 3}`, wrong]) bossChat.read(line);
				return bossChat.flush();
			});
			assert.equal(new Set(said).size, LINES.wrong.length);
		});

		it('talks about Team Meteor instead of one answer', () => {
			const all = '|-message|Team Meteor! 3 players got it right: the party deals 3x damage to the boss this turn.';
			const none = '|-message|Team Meteor missed: nobody got it right, so no damage bonus this turn.';
			assert.deepEqual(say([wrong, speed(2, 0), all]), ['meteor']);
			assert.deepEqual(say([wrong, none]), ['meteorMiss']);
			assert.deepEqual(say([wrong, all.replace('3 players', '2 players')]), ['wrong']);
		});

		it('always mentions low HP, once', () => {
			assert.deepEqual(say([wrong, ...hp(15), '|turn|2', '|-heal|p4b: Boss|60/100', ...hp(12)]), ['wrong', 'lowHP']);
		});

		it('ends with only its last word', () => {
			assert.deepEqual(say(['|faint|p2a: Pawmot', '|', '|win|Mewtwo']), ['win']);
			assert.deepEqual(say(['|split|p4', '|-damage|p4b: Boss|0 fnt', '|-damage|p4b: Boss|0 fnt', '|faint|p4b: Boss', '|win|Raider 1']), ['lose']);
		});

		it('never talks in the middle of a split message', () => {
			const bossChat = new BossChat(() => TeamRaid.BOSS_NAME);
			for (const line of ['|turn|1', wrong, '|split|p4']) bossChat.read(line);
			assert.deepEqual(bossChat.before('|move|p4b: Boss|Tackle'), []);
		});
	});

	describe('review with worked solutions', () => {
		let oldData;
		const q1 = { id: 'famatteam-x-t1-01', division: 'Algebra I', exam: '2020 X Algebra I Team', num: 1, of: 15,
			parts: { A: '4', B: '-6', C: '8', D: '4' } };
		const q2 = { id: 'famatteam-x-t1-02', division: 'Algebra I', exam: '2020 X Algebra I Team', num: 2, of: 15,
			ans: '12' };
		const more = [3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ id: `famatteam-x-t1-${String(n).padStart(2, '0')}`,
			division: 'Algebra I', exam: '2020 X Algebra I Team', num: n, of: 15, ans: String(n) }));
		before(() => {
			oldData = Config.famatdata;
			Config.famatdata = makeBank([q1, q2, ...more]);
			fs.mkdirSync(path.join(Config.famatdata, 'solutions'));
			fs.writeFileSync(path.join(Config.famatdata, 'solutions', `${q1.id}.png`), Buffer.concat([PNG, Buffer.from([1])]));
			more.forEach((q, i) => fs.writeFileSync(path.join(Config.famatdata, 'solutions', `${q.id}.png`),
				Buffer.concat([PNG, Buffer.from([2, i])])));
		});
		it('shows the solution of every missed question, past the first four, over several messages', () => {
			const log = more.map(q => ({ q, label: '', picked: '', outcome: 'blank' }));
			const msgs = TeamRaid.renderReviewMessages(log);
			assert(msgs.length > 1);
			const all = msgs.join('');
			for (const q of more) assert(all.includes(TeamRaid.solutionDataUri(q)), q.id);
			// 4 question pictures, then solutions only
			assert.equal(all.split('<img').length - 1, 4 + more.length);
		});
		after(() => {
			fs.rmSync(Config.famatdata, { recursive: true, force: true });
			Config.famatdata = oldData;
		});
		it('shows the solution under a missed question, once, and a button for the rest', () => {
			const sol = TeamRaid.solutionDataUri(q1);
			assert(sol);
			assert(!TeamRaid.hasSolution(q2));
			let html = TeamRaid.renderReview([
				{ q: q1, label: 'C', picked: '', outcome: 'blank' },
				{ q: q1, label: 'D', picked: '3', outcome: 'wrong' },
				{ q: q2, label: '', picked: '12', outcome: 'correct' },
			]);
			assert.equal(html.split(sol).length - 1, 1);
			assert(!html.includes('/quizsolution'));
			html = TeamRaid.renderReview([{ q: q1, label: 'A', picked: '4', outcome: 'correct' }]);
			assert(!html.includes(sol));
			assert(html.includes(`/quizsolution ${q1.id}`));
			assert(TeamRaid.renderSolution(q1).includes(sol));
			assert(TeamRaid.renderSolution(q1).includes('D: <b>4</b>'));
			assert(TeamRaid.renderSolution(q2).includes('No worked solution'));
		});
	});

	describe('battle', () => {
		const party = 'Weavile||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||';
		const boss = 'Snorlax||leftovers||bodyslam,earthquake,curse,rest|Adamant|252,252,4,,,|||||100';
		let users, room, battle, oldData, oldMathcounts;

		beforeEach(() => {
			oldData = Config.famatdata;
			oldMathcounts = Config.mathcountsdata;
			Config.mathcountsdata = fs.mkdtempSync(path.join(os.tmpdir(), 'raid-mathcounts-'));
			const parts = { A: '11', B: '1/30', C: '55', D: '11/5' };
			Config.famatdata = makeBank([
				{ id: 'famat-test-1', division: 'Algebra I', exam: 'Test Invitational Algebra I Team', round: 'February Regional', year: 2015, num: 1, of: 15, parts },
				{ id: 'famat-test-3', division: 'Algebra I', exam: 'Test Regional Algebra I Team', round: 'February Regional', year: 2016, num: 1, of: 15, parts },
				{ id: 'famat-test-2', division: 'Algebra I', exam: 'Test Invitational Algebra I Team', round: 'State', year: 2015, num: 2, of: 15, parts },
				{ id: 'famat-test-nod', division: 'Geometry', exam: 'Test Geometry Team', num: 3, of: 15, parts: { A: '1', B: '2', C: '3' } },
				// parts plus a final answer that combines them ("Find DC/AB"): Team Meteor asks for the final answer
				{ id: 'famat-test-fin', division: 'Theta', exam: 'Test Theta Team', num: 8, of: 15, ans: '3/2', parts: { A: '1', B: '2', C: '3', D: '1' } },
				// no part answers: used whole
				{ id: 'famat-test-w1', division: 'Calculus', exam: 'Test Calculus Team', num: 5, of: 15, ans: '7' },
				{ id: 'famat-test-w2', division: 'Calculus', exam: 'Test Calculus Team', num: 6, of: 15, ans: '8' },
				{ id: 'famat-test-w3', division: 'Calculus', exam: 'Test Calculus Team', num: 7, of: 15, ans: '9' },
				// not usable: no answers at all
				{ id: 'famat-test-bad', division: 'Statistics', exam: 'x', num: 4 },
			]);
			TeamRaid.reloadBank();
			users = [1, 2, 3].map(n => makeUser(`Raider ${n}`));
		});
		afterEach(() => {
			room?.destroy();
			for (const user of users) {
				user.disconnectAll();
				user.destroy();
			}
			Config.famatdata = oldData;
			fs.rmSync(Config.mathcountsdata, { recursive: true, force: true });
			if (oldMathcounts === undefined) delete Config.mathcountsdata;
			else Config.mathcountsdata = oldMathcounts;
			TeamRaid.reloadBank();
		});

		function create(division, bossTeam = boss) {
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID,
				players: users.map(user => ({ user, team: party })),
				raidBoss: { name: TeamRaid.BOSS_NAME, team: bossTeam },
				raidDivision: division,
				challengeType: 'challenge',
			});
			battle = room.battle;
		}
		function log() {
			return room.log.log.join('\n');
		}

		it('only lists questions with answers', () => {
			assert.deepEqual(TeamRaid.divisions(), ['Algebra I', 'Calculus', 'Geometry', 'Theta']);
			assert.equal(TeamRaid.questionCount('Algebra I'), 3);
			assert.equal(TeamRaid.parseDivision('alg 1'), 'Algebra I');
		});

		it('creates a 3 vs. 1 battle where the boss moves by itself', async () => {
			create('Algebra I');
			assert(battle.raid);
			assert.equal(battle.players.length, 4);
			assert(battle.p4.isRaidBoss);
			assert.equal(battle.p4.name, TeamRaid.BOSS_NAME);
			await sleep(50);
			assert(log().includes(`|player|p4|${TeamRaid.BOSS_NAME}|${TeamRaid.BOSS_AVATAR}|`));
			assert(fs.existsSync(path.join(__dirname, '../../config/avatars', TeamRaid.BOSS_AVATAR)));
			assert.equal(battle.p4.request.isWait, true, 'the boss should have chosen already');
			for (const p of [battle.p1, battle.p2, battle.p3]) assert.equal(p.request.isWait, false);
			assert.equal(battle.joinGame(makeUser('Intruder'), 'p4'), false);
		});

		it('shows the picked move\'s multiplier by the answer box, and never redraws the card for it', async () => {
			create('Algebra I');
			const sent = [];
			const sendRoom = battle.p1.sendRoom.bind(battle.p1);
			battle.p1.sendRoom = data => {
				sent.push(data);
				return sendRoom(data);
			};
			await sleep(50);
			assert(!battle.p1.request.request.includes('hitPreviews'), 'players do not get the numbers for every move');
			const moves = JSON.parse(battle.p1.request.request).active[0].moves.map(m => m.id);
			const svg = html => Buffer.from(/svg\+xml;base64,([^"]+)/.exec(html)[1], 'base64').toString();
			battle.choose(users[0], `move ${moves.indexOf('iciclecrash') + 1} +2`);
			const card = sent.find(line => line.startsWith('|uhtml|raidq1|'));
			// 0.67 (+1 Def) * 1.5 (STAB) * 1.3 (Life Orb), times the answer speed
			for (const mult of ['2.6x', '1.3x', '0.65x']) assert(svg(card).includes(`>${mult}<`), svg(card));
			assert.match(svg(card), /begin="24\.5s".*begin="49\.5s"/);
			assert.doesNotMatch(card, /if you're right|Right within|\/answer 12/);
			sent.length = 0;
			battle.choose(users[0], `move ${moves.indexOf('knockoff') + 1} +2`);
			await sleep(1100);
			assert(!sent.some(line => line.startsWith('|uhtmlchange|raidq1|')));
			assert(sent.some(line => line.startsWith('|uhtmlchange|raidq1t|') && /changed your move.*Knock Off/.test(line)));
			// a status move has no number
			battle.choose(users[1], `move ${moves.indexOf('swordsdance') + 1}`);
			assert.equal(HitBadge.pickedHit(battle.p2.hitPreviews, battle.raid.round.open.get('p2').choice), null);
			// nor does one aimed at a teammate; names work too
			assert.equal(HitBadge.pickedHit(battle.p1.hitPreviews, 'move 2 +1'), null);
			assert.equal(HitBadge.pickedHit(battle.p1.hitPreviews, 'move ice shard +2').move, 'Ice Shard');
		});

		it('runs a round: parts A-C gate the moves, then Team Meteor sets the damage multiplier', async () => {
			create('Algebra I');
			await sleep(50);
			for (const user of users) battle.choose(user, 'move 4');
			const round = battle.raid.round;
			assert(round);
			assert.equal(round.kind, 'parts');
			assert.equal(round.assign.size, 3);
			assert.deepEqual([...round.assign.values()].map(a => a.label).sort((a, b) => a.localeCompare(b)), ['A', 'B', 'C']);
			assert.equal(round.open.size, 3);
			const key = { A: '11', B: '1/30', C: '55' };
			const [u1, u2, u3] = users;
			battle.answer(u1, key[round.assign.get('p1').label]); // right
			battle.answer(u2, '999'); // wrong: random move, 0x, no boss boost
			battle.answer(u3, 'skip');
			assert.equal(round.open.size, 0);
			assert(round.meteor, 'Team Meteor should start');
			assert.equal(battle.turn, 1, 'the turn waits for Team Meteor');
			assert(LINES.start.some(text => log().includes(`|c| Mewtwo|${text}`)));
			battle.answer(u1, '2.2');
			battle.answer(u2, '11/5');
			battle.answer(u3, '3');
			await sleep(100);
			assert(round.done);
			assert.match(log(), /Team Meteor! 2 players got it right: the party deals 1\.5x damage/);
			assert.match(log(), /Raider 2 got the answer wrong! A random move was used\./);
			assert([...LINES.wrong, ...LINES.quick].some(text => log().includes(`|c| Mewtwo|${text}`)));
			assert.doesNotMatch(log(), /Raid Boss's \S+ gets \+1/);
			assert.match(log(), /Answer speed: Raider 1 2x, Raider 2 0x, Raider 3 0.5x damage to the boss this turn/);
			assert.deepEqual([...round.speed], [['p1', 2], ['p2', 0], ['p3', 0.5]]);
			assert.equal(battle.turn, 2);
			const review = battle.raid.logs.get('p1');
			assert.equal(review.length, 2);
		});

		it('Speed Priority: only right answers in time for 2x go first, and a new mode waits for the next round', async () => {
			// no Team Meteor, and a boss that can't knock anyone out
			create('Geometry', 'Snorlax||leftovers||splash|Adamant|252,252,4,,,|||||100');
			const written = [];
			const write = battle.stream.write.bind(battle.stream);
			battle.stream.write = data => {
				if (data.startsWith('>raidmult')) written.push(data);
				return write(data);
			};
			for (const user of users) {
				Users.users.set(user.id, user);
				user.joinRoom(room.roomid);
			}
			const run = (user, message) => Chat.parse(message, room, user, user.connections[0]);
			const key = { A: '1', B: '2', C: '3' };
			const play = async () => {
				for (const user of users) battle.choose(user, 'move 1');
				const round = battle.raid.round;
				round.open.get('p2').startAt -= 30 * 1000;
				battle.answer(users[0], key[round.assign.get('p1').label]);
				battle.answer(users[1], key[round.assign.get('p2').label]); // right, but only in time for 1x
				battle.answer(users[2], '999');
				await sleep(100);
				return written.at(-1);
			};
			try {
				await sleep(50);
				await run(users[1], '/raid mode speed');
				assert.equal(battle.raid.mode, 'standard', 'only the host can change it');
				await run(users[0], '/raid mode speed');
				assert.equal(battle.raid.mode, 'speed');
				assert.equal(await play(), '>raidmult 1 - p1=2 p2=1 p3=0', 'this round had already started');
				await sleep(50);
				assert.equal(await play(), '>raidmult 1 - p1=2 p2=1 p3=0 first=p1');
				assert.match(log(), /Fast answer! Raider 1 gets \+1 priority this turn\./);
				// the limit follows the host's own time: 30 seconds is within 2x when everyone has twice as long
				Object.assign(battle.raid, { clock: { scale: 2 } });
				await sleep(50);
				assert.equal(await play(), '>raidmult 1 - p1=2 p2=2 p3=0 first=p1,p2');
			} finally {
				TeamRaid.setGameMode(users[0].id, 'standard');
			}
		});

		it('Speed Priority: is set on the lobby by its host, and Raid again keeps it', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest8', 'Raid Test 8', {});
			for (const user of users) {
				Users.users.set(user.id, user);
				user.joinRoom(lobbyRoom.roomid);
			}
			const [host, friend, other] = users;
			const run = (user, message) => Chat.parse(message, lobbyRoom, user, user.connections[0]);
			const raidOf = not => [...Rooms.rooms.values()].find(r => r !== not && r.battle?.raid && r.battle.playerTable[other.id]);
			let made, next;
			try {
				await run(host, '/raid new');
				const lobby = TeamRaid.lobbies.get(host.id);
				assert.equal(lobby.mode, 'standard', 'raids stay as they were by default');
				await run(friend, `/raid join ${host.id}`);
				await run(friend, '/raid mode speed');
				assert.equal(lobby.mode, 'standard');
				await run(host, '/amchome raidmode speed');
				assert.equal(lobby.mode, 'speed');
				assert.match(TeamRaid.renderLobby(lobby), /Game mode: <b>Speed Priority<\/b>/);
				assert.match(TeamRaid.renderLobby(lobby, '', host.id), /value="\/raid mode standard"/);
				await run(other, `/raid join ${host.id}`);
				made = raidOf();
				assert.equal(made.battle.raid.mode, 'speed');
				made.battle.end(TeamRaid.BOSS_NAME);
				for (const user of users) assert.equal(made.battle.raid.again(user), null);
				next = raidOf(made);
				assert.equal(next.battle.raid.mode, 'speed');
			} finally {
				made?.destroy();
				next?.destroy();
				TeamRaid.setGameMode(host.id, 'standard');
				TeamRaid.lobbies.delete(host.id);
				lobbyRoom.destroy();
			}
		});

		it('keeps going for several rounds', async () => {
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID,
				players: users.map(user => ({ user })),
				raidDivision: 'Algebra I',
				challengeType: 'challenge',
			});
			battle = room.battle;
			await sleep(100);
			const key = { A: '11', B: '1/30', C: '55' };
			let stalls = 0;
			let lastTurn = 0;
			for (let step = 0; step < 200 && !battle.ended && battle.turn < 8; step++) {
				for (const [i, user] of users.entries()) {
					const player = battle.players[i];
					const round = battle.raid.round;
					const open = round?.open.get(player.slot);
					if (open) {
						battle.answer(user, i === 1 ? '999' : (i === 2 && step % 3 === 0 ? 'skip' : key[open.label]));
					} else if (round?.meteor && !round.done && !round.meteor.answers.has(player.slot)) {
						battle.answer(user, '11/5');
					} else if (player.request.isWait === false) {
						const req = JSON.parse(player.request.request);
						// the first move that isn't disabled (Choice lock, Taunt, no PP...)
						const slot = req.forceSwitch ? 0 : req.active[0].moves.findIndex(m => !m.disabled) + 1;
						battle.choose(user, `${slot ? `move ${slot}` : 'default'}|${player.request.rqid}`);
					}
				}
				await sleep(20);
				if (battle.turn === lastTurn) stalls++;
				else stalls = 0;
				lastTurn = battle.turn;
				if (stalls > 30) {
					const round = battle.raid.round;
					console.log('STALL turn', battle.turn, round && [round.num, round.done, round.open.size, !!round.meteor, [...round.held.keys()]],
						battle.players.map(p => [p.slot, p.request.isWait, p.request.choice, p.request.request.slice(0, 80)]));
					console.log(log().split('\n').slice(-40).join('\n'));
					assert.fail(`stuck on turn ${battle.turn}`);
				}
			}
			assert(battle.ended || battle.turn >= 8, `only reached turn ${battle.turn}`);
		});

		it('picks questions from the chosen competition', () => {
			assert.deepEqual(TeamRaid.tests('Algebra I'), ['February Regional', 'State']);
			assert.equal(TeamRaid.parseTest('feb reg'), 'February Regional');
			for (let i = 0; i < 10; i++) {
				assert.equal(TeamRaid.pickTeamQuestion('Algebra I', new Set(), Math.random, false, 'State').id, 'famat-test-2');
				assert.equal(TeamRaid.pickTeamQuestion('', new Set(), Math.random, false, 'Regional', 2015).id, 'famat-test-1');
				assert.equal(TeamRaid.pickTeamQuestion('Algebra I', new Set(), Math.random, false, 'February Regional', 2016).id,
					'famat-test-3');
			}
		});

		it('picks one exact test with a year', () => {
			assert.equal(TeamRaid.parseYear('2015'), 2015);
			assert.equal(TeamRaid.parseYear("'16"), 2016);
			assert.equal(TeamRaid.parseYear('any'), 0);
			assert.equal(TeamRaid.parseYear('soon'), null);
			assert.deepEqual(TeamRaid.years('Algebra I', 'February Regional'), [2016, 2015]);
			assert.equal(TeamRaid.questionCount('Algebra I', 'February Regional', 2016), 1);
			assert.equal(TeamRaid.filterName('Algebra I', 'February Regional', 2016), 'Algebra I, 2016 February Regional');
			// nothing from that year: falls back to the competition
			const q = TeamRaid.pickTeamQuestion('Algebra I', new Set(), Math.random, false, 'State', 2010);
			assert.equal(q.id, 'famat-test-2');
		});

		it('only lets the host change the question set in the battle', async () => {
			create('Algebra I');
			await sleep(50);
			assert.match(log(), /Raid questions/);
			assert.equal(battle.raid.host, users[0].id);
			for (const user of users) Users.users.set(user.id, user);
			users[0].joinRoom(room.roomid);
			users[1].joinRoom(room.roomid);
			await Chat.parse(`/raid test state`, room, users[1], users[1].connections[0]);
			assert.equal(battle.raid.test, '', 'a teammate cannot change it');
			await Chat.parse(`/raid test state`, room, users[0], users[0].connections[0]);
			assert.equal(battle.raid.test, 'State');
			assert.equal(battle.raid.division, 'Algebra I');
			for (const user of users) battle.choose(user, 'move 4');
			assert.equal(battle.raid.round.q.id, 'famat-test-2');
			await Chat.parse(`/raid test national`, room, users[0], users[0].connections[0]);
			assert.equal(battle.raid.test, 'State', 'no Algebra I Team questions from Nationals');
			await Chat.parse(`/raid test feb reg`, room, users[0], users[0].connections[0]);
			await Chat.parse(`/raid year 2016`, room, users[0], users[0].connections[0]);
			assert.equal(battle.raid.year, 2016);
			await Chat.parse(`/raid test state`, room, users[0], users[0].connections[0]);
			assert.equal(battle.raid.year, 0, 'no 2016 State questions: back to any year');
			for (const n of [0, 1]) {
				TeamRaid.setDivision(users[n].id, '');
				TeamRaid.setTest(users[n].id, '');
				TeamRaid.setYear(users[n].id, 0);
			}
		});

		it('uses the host\'s competition in a new lobby', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest2', 'Raid Test 2', {});
			for (const user of users) Users.users.set(user.id, user);
			users[0].joinRoom(lobbyRoom.roomid);
			try {
				await Chat.parse(`/raid division algebra 1`, lobbyRoom, users[0], users[0].connections[0]);
				await Chat.parse(`/raid test feb reg`, lobbyRoom, users[0], users[0].connections[0]);
				await Chat.parse(`/raid new`, lobbyRoom, users[0], users[0].connections[0]);
				const lobby = TeamRaid.lobbies.get(users[0].id);
				assert.equal(lobby.test, 'February Regional');
				await Chat.parse(`/raid year 2016`, lobbyRoom, users[0], users[0].connections[0]);
				assert.equal(lobby.year, 2016);
				assert.match(TeamRaid.renderLobby(lobby), /2016 February Regional/);
				await Chat.parse(`/raid test state`, lobbyRoom, users[0], users[0].connections[0]);
				assert.equal(lobby.test, 'State');
				assert.equal(lobby.year, 0);
			} finally {
				TeamRaid.lobbies.delete(users[0].id);
				TeamRaid.setYear(users[0].id, 0);
				TeamRaid.setTest(users[0].id, '');
				TeamRaid.setDivision(users[0].id, '');
				lobbyRoom.destroy();
			}
		});

		it('asks for the final combined answer in Team Meteor when the key has it', async () => {
			create('Theta');
			await sleep(50);
			const round = battle.raid.round;
			assert.equal(TeamRaid.meteorLabel(round.q), '');
			for (const user of users) battle.choose(user, 'move 4');
			for (const [i, user] of users.entries()) battle.answer(user, String({ A: 1, B: 2, C: 3 }[round.assign.get(`p${i + 1}`).label]));
			assert(round.meteor, 'Team Meteor starts');
			assert.match(log(), /seconds to answer the final answer/);
			battle.answer(users[0], '1.5');
			battle.answer(users[1], '1'); // part D, not the final answer
			battle.answer(users[2], '3/2');
			await sleep(100);
			assert(round.done);
			assert.match(log(), /2 players got it right/);
			assert.equal(battle.raid.logs.get('p2').at(-1).label, '');
		});

		it('skips Team Meteor for questions without a part D', async () => {
			create('Geometry');
			await sleep(50);
			for (const user of users) battle.choose(user, 'move 4');
			const round = battle.raid.round;
			for (const [i, user] of users.entries()) battle.answer(user, String({ A: 1, B: 2, C: 3 }[round.assign.get(`p${i + 1}`).label]));
			await sleep(100);
			assert.equal(round.meteor, null);
			assert(round.done);
			assert.equal(battle.turn, 2);
			assert.doesNotMatch(log(), /Team Meteor/);
		});

		it('rotates the parts each round', async () => {
			create('Geometry');
			await sleep(50);
			for (const user of users) battle.choose(user, 'move 4');
			const first = battle.raid.round.assign.get('p1').label;
			for (const user of users) battle.answer(user, 'skip');
			await sleep(100);
			for (const user of users) battle.choose(user, 'move 4');
			assert.notEqual(battle.raid.round.assign.get('p1').label, first);
		});

		it('gives the whole party the same question when part answers are missing', async () => {
			create('Calculus');
			await sleep(50);
			for (const user of users) battle.choose(user, 'move 4');
			const round = battle.raid.round;
			assert.equal(round.kind, 'whole');
			const qs = [...round.assign.values()];
			assert.equal(new Set(qs.map(a => a.q.id)).size, 1, 'everyone gets the same Team question');
			assert(qs.every(a => a.label === ''));
			for (const [i, user] of users.entries()) battle.answer(user, round.assign.get(`p${i + 1}`).q.ans);
			await sleep(100);
			assert(round.done);
			assert.equal(round.meteor, null);
			assert.equal(battle.turn, 2);
			assert.equal(battle.raid.logs.get('p2')[0].outcome, 'correct');
		});

		it('fills the 4th slot with a random boss in challenge battles of the base format', async () => {
			const team3 = [party, party.replace('Weavile', 'Garchomp'), party.replace('Weavile', 'Kingambit')].join(']');
			room = Rooms.createBattle({
				format: TeamRaid.FORMAT_ID,
				players: users.slice(0, 2).map(user => ({ user, team: team3 })),
				delayedStart: 'multi',
				challengeType: 'challenge',
			});
			battle = room.battle;
			assert(battle.raid);
			assert(battle.p4.isRaidBoss);
			assert.equal(battle.invitesFull(), false);
			room.auth.set(users[2].id, Users.PLAYER_SYMBOL);
			assert(battle.joinGame(users[2], 'p3', { team: team3 }));
			assert(battle.started);
			await sleep(100);
			const request = JSON.parse(battle.p1.request.request);
			assert.equal(request.side.pokemon.length, 3);
		});

		it('is listed under Find a battle and starts once 3 players search', () => {
			assert(Dex.formats.get(TeamRaid.RANDOM_FORMAT_ID).searchShow);
			assert(Dex.formats.get(TeamRaid.FORMAT_ID).searchShow);
			const ips = ['10.1.0.1', '10.1.0.2', '10.1.0.3'];
			const searchers = users.map((user, i) => {
				user.destroy();
				const searcher = makeUser(`Searcher ${i + 1}`, ips[i]);
				Users.users.set(searcher.id, searcher);
				return searcher;
			});
			users = searchers;
			for (const [i, user] of users.entries()) {
				const ready = new Ladders.BattleReady(user.id, TeamRaid.RANDOM_FORMAT_ID, user.battleSettings, 1000);
				Ladders(TeamRaid.RANDOM_FORMAT_ID).addSearch(ready, user);
				if (i < 2) assert.equal(user.games.size, 0, 'no battle before the third player');
			}
			assert.equal(Ladders.searches.get(TeamRaid.RANDOM_FORMAT_ID).searches.size, 0);
			const [roomid] = [...users[0].games];
			room = Rooms.get(roomid);
			battle = room.battle;
			assert(battle.raid);
			assert(battle.p4.isRaidBoss);
			assert(battle.started);
			assert.deepEqual(battle.players.slice(0, 3).map(p => p.id).sort(), users.map(u => u.id).sort());
		});

		it('/raid invite fills the open slot of a raid challenge', async () => {
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID,
				players: users.slice(0, 2).map(user => ({ user })),
				delayedStart: 'multi',
				challengeType: 'challenge',
			});
			battle = room.battle;
			assert.match(log(), /This Team Raid needs a third player/);
			for (const user of users) Users.users.set(user.id, user);
			users[0].joinRoom(room.roomid);
			await Chat.parse(`/raid invite ${users[2].name}`, room, users[0], users[0].connections[0]);
			assert.equal(battle.p3.invite, users[2].id);
			await Chat.parse(`/acceptbattle ${users[0].id}`, null, users[2], users[2].connections[0]);
			assert(battle.started);
			assert.equal(battle.p3.id, users[2].id);
		});

		it('/raid invite sends a Join button to a lobby', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest', 'Raid Test', {});
			for (const user of users) {
				Users.users.set(user.id, user);
				user.joinRoom(lobbyRoom.roomid);
			}
			try {
				await Chat.parse(`/raid new`, lobbyRoom, users[0], users[0].connections[0]);
				const sent = [];
				users[1].send = msg => sent.push(msg);
				await Chat.parse(`/raid invite ${users[1].name}`, lobbyRoom, users[0], users[0].connections[0]);
				assert(sent.some(msg => msg.includes('invited you to a Team Raid') && msg.includes(`/raid join ${users[0].id}`)));
			} finally {
				TeamRaid.lobbies.delete(users[0].id);
				lobbyRoom.destroy();
			}
		});

		it('/raid with opens a lobby, invites both, and starts once both click Join', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest3', 'Raid Test 3', {});
			for (const user of users) Users.users.set(user.id, user);
			users[0].joinRoom(lobbyRoom.roomid);
			const sent = [[], []];
			users[1].send = msg => sent[0].push(msg);
			users[2].send = msg => sent[1].push(msg);
			try {
				await Chat.parse(`/raid with ${users[1].name}, ${users[2].name}`, lobbyRoom, users[0], users[0].connections[0]);
				const lobby = TeamRaid.lobbies.get(users[0].id);
				assert(lobby, 'a lobby opened');
				assert.deepEqual(lobby.invited, [users[1].id, users[2].id]);
				for (const msgs of sent) assert(msgs.some(m => m.includes(`/raid join ${users[0].id}`) && m.includes('/raid decline')));
				await Chat.parse(`/raid join ${users[0].id}`, null, users[1], users[1].connections[0]);
				assert.equal(lobby.members.length, 2);
				const before = Rooms.rooms.size;
				await Chat.parse(`/raid join ${users[0].id}`, null, users[2], users[2].connections[0]);
				assert(!TeamRaid.lobbies.has(users[0].id), 'the raid started');
				assert(Rooms.rooms.size > before, 'a battle room was made');
				const made = [...Rooms.rooms.values()].find(r => r.battle?.raid && r.battle.playerTable[users[2].id]);
				made?.destroy();
			} finally {
				TeamRaid.lobbies.delete(users[0].id);
				lobbyRoom.destroy();
			}
		});

		it('chosen teams: each player picks in the team window, and the raid starts once all three have', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest6', 'Raid Test 6', {});
			for (const user of users) {
				Users.users.set(user.id, user);
				user.joinRoom(lobbyRoom.roomid);
			}
			const [host, friend, other] = users;
			const sent = users.map(() => []);
			for (const [i, user] of users.entries()) user.send = msg => sent[i].push(msg);
			const window = i => sent[i].filter(m => m.startsWith('|pm| Team Raid|')).at(-1)?.split('|/challenge')[1];
			const run = (user, message) => Chat.parse(message, lobbyRoom, user, user.connections[0]);
			const team = ['Garchomp', 'Kingambit', 'Weavile'].map(species =>
				`${species}||leftovers|H|protect,swordsdance,rest,sleeptalk|Adamant|252,252,,,4,|||||`).join(']');
			const popups = [];
			host.connections[0].popup = msg => popups.push(msg);
			const accept = async (user, packed) => {
				await Chat.parse(`/utm ${packed}`, null, user, user.connections[0]);
				await Chat.parse(`/accept teamraid`, null, user, user.connections[0]);
			};
			let made;
			try {
				await run(host, `/raid new`);
				const lobby = TeamRaid.lobbies.get(host.id);
				assert.equal(lobby.teams, 'random', 'random is the default');
				assert.equal(window(0), undefined);
				await run(host, `/raid teams chosen`);
				assert(window(0).startsWith(` ${TeamRaid.FORMAT_ID}|${TeamRaid.FORMAT_ID}|`), 'the host gets the team window');
				await run(friend, `/raid join ${host.id}`);
				await run(other, `/raid join ${host.id}`);
				assert(window(1) && window(2), 'so does everyone who joins');
				assert(TeamRaid.lobbies.has(host.id), 'three players, but no teams yet');

				await accept(host, party);
				assert(!lobby.picked?.has(host.id), 'one Pokemon is not a legal team');
				assert(window(0), 'the window comes back to try again');
				await accept(host, team);
				assert(lobby.picked?.has(host.id), popups.at(-1));
				assert.equal(window(0), '', 'the window closes');
				assert(TeamRaid.renderLobby(lobby).includes('team ready'));
				await run(friend, `/raid teams random`);
				assert.equal(lobby.teams, 'chosen', 'only the host can switch');
				await accept(friend, team);
				assert(TeamRaid.lobbies.has(host.id));
				await accept(other, team);
				assert(!TeamRaid.lobbies.has(host.id), 'the raid started');
				made = [...Rooms.rooms.values()].find(r => r.battle?.raid && r.battle.playerTable[other.id]);
				assert.equal(made.battle.format, TeamRaid.FORMAT_ID);
				await sleep(100);
				for (const user of users) made.battle.choose(user, 'team 123');
				await sleep(100);
				const mons = JSON.parse(made.battle.p1.request.request).side.pokemon.map(p => p.details.split(',')[0]);
				assert.deepEqual(mons.sort(), ['Garchomp', 'Kingambit', 'Weavile']);

				// Raid again keeps the teams
				made.battle.end(TeamRaid.BOSS_NAME);
				for (const user of users) assert.equal(made.battle.raid.again(user), null);
				const next = [...Rooms.rooms.values()].find(r => r !== made && r.battle?.raid && r.battle.playerTable[other.id]);
				assert.equal(next.battle.format, TeamRaid.FORMAT_ID);
				assert.equal(next.battle.p2.raidTeam, made.battle.p2.raidTeam);
				next.destroy();
			} finally {
				made?.destroy();
				for (const user of users) TeamRaid.setTeamMode(user.id, 'random');
				TeamRaid.lobbies.delete(host.id);
				lobbyRoom.destroy();
			}
		});

		it('own teams: up to 6 with at most two restricted legendaries, and each player brings 3', async () => {
			const set = species => `${species}||leftovers|pressure|protect,earthquake,rest,sleeptalk|Adamant|252,252,,,4,||||50|`;
			const validate = team => new (require('../../dist/sim').TeamValidator)(TeamRaid.FORMAT_ID)
				.validateTeam(Teams.unpack(team)) || [];
			const six = ['Garchomp', 'Kingambit', 'Weavile', 'Groudon', 'Kyogre', 'Tyranitar'];
			const isLimit = p => /up to two restricted/.test(p);
			assert(!validate(six.map(set).join(']')).some(p => isLimit(p) || /at most|must bring/.test(p)));
			assert(validate(['Garchomp', 'Groudon', 'Kyogre', 'Rayquaza'].map(set).join(']')).some(isLimit));

			room = Rooms.createBattle({
				format: TeamRaid.FORMAT_ID,
				players: users.map(user => ({ user, team: six.map(set).join(']') })),
				raidBoss: { name: TeamRaid.BOSS_NAME, team: boss },
				challengeType: 'challenge',
			});
			battle = room.battle;
			await sleep(100);
			const request = JSON.parse(battle.p1.request.request);
			assert(request.teamPreview);
			assert.equal(request.maxChosenTeamSize, 3);
			assert.equal(request.side.pokemon.length, 6);
			assert.equal(battle.raid.round, null, 'no question while picking');
			battle.choose(users[0], 'team 642');
			battle.choose(users[1], 'team 123');
			battle.choose(users[2], 'team 531');
			await sleep(100);
			const mons = JSON.parse(battle.p1.request.request).side.pokemon.map(p => p.details.split(',')[0]);
			assert.deepEqual(mons, ['Tyranitar', 'Groudon', 'Kingambit']);
			assert(battle.raid.round, 'the first question round starts after the picks');
			assert.match(log(), /The party brought 2 restricted legendaries: the boss has 20% more HP!/, 'only the ones picked');
		});

		it('the /amchome card always has a way to start a raid, or back to the open one', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest8', 'Raid Test 8', {});
			const [host] = users;
			Users.users.set(host.id, host);
			host.joinRoom(lobbyRoom.roomid);
			const sent = [];
			host.sendTo = (to, msg) => sent.push(msg);
			host.connections[0].sendTo = (to, msg) => sent.push(msg);
			const home = () => sent.filter(m => m.startsWith('|uhtmlchange|amchome|')).at(-1) || '';
			const run = message => Chat.parse(message, lobbyRoom, host, host.connections[0]);
			try {
				await run(`/amchome mode raid`);
				await run(`/amchome raidset MATHCOUNTS|any|any`);
				assert(home().includes('MATHCOUNTS Team questions are missing'), 'the card says why when there is no data');
				await run(`/raid new`);
				assert(home().includes('value="/raid card"') && home().includes('value="/raid cancel"'));
				assert(!home().includes('value="/raid new"'));
				assert(home().includes('<small>Teams:</small>'), 'the Teams menu stays in its place while a raid is open');
				await run(`/raid card`);
				assert(sent.some(m => m.startsWith(`|uhtml|teamraid-${host.id}|`)), 'the raid card is posted again');
				await run(`/raid cancel`);
				assert(home().includes('value="/raid new"'), 'closing the raid brings Start Raid back');
			} finally {
				TeamRaid.lobbies.delete(host.id);
				lobbyRoom.destroy();
			}
		});

		it('switching a full lobby from chosen to random teams starts the raid', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest7', 'Raid Test 7', {});
			for (const user of users) {
				Users.users.set(user.id, user);
				user.joinRoom(lobbyRoom.roomid);
			}
			const [host, friend, other] = users;
			let made;
			try {
				TeamRaid.setTeamMode(host.id, 'chosen');
				await Chat.parse(`/raid new`, lobbyRoom, host, host.connections[0]);
				assert.equal(TeamRaid.lobbies.get(host.id).teams, 'chosen', 'the saved choice applies to a new lobby');
				await Chat.parse(`/raid join ${host.id}`, lobbyRoom, friend, friend.connections[0]);
				await Chat.parse(`/raid join ${host.id}`, lobbyRoom, other, other.connections[0]);
				assert(TeamRaid.lobbies.has(host.id));
				await Chat.parse(`/amchome raidteams random`, lobbyRoom, host, host.connections[0]);
				assert(!TeamRaid.lobbies.has(host.id), 'the raid started');
				made = [...Rooms.rooms.values()].find(r => r.battle?.raid && r.battle.playerTable[other.id]);
				assert.equal(made.battle.format, TeamRaid.RANDOM_FORMAT_ID);
			} finally {
				made?.destroy();
				TeamRaid.setTeamMode(host.id, 'random');
				TeamRaid.lobbies.delete(host.id);
				lobbyRoom.destroy();
			}
		});

		it('Invite from active lists who is online with a status, to the person who opened it', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest5', 'Raid Test 5', {});
			for (const user of users) {
				Users.users.set(user.id, user);
				user.joinRoom(lobbyRoom.roomid);
			}
			const [host, friend, other] = users;
			const sent = users.map(() => []);
			for (const [i, user] of users.entries()) user.sendTo = (to, msg) => sent[i].push(msg);
			const label = id => TeamRaid.activePlayers(host.id, [host.id], TeamRaid.lobbies.get(host.id)?.invited)
				.find(p => p.id === id)?.label;
			const other2 = makeUser('Raid Extra', '10.2.0.9');
			Users.users.set(other2.id, other2);
			try {
				await Chat.parse(`/raid new`, lobbyRoom, host, host.connections[0]);
				const lobby = TeamRaid.lobbies.get(host.id);
				assert(!TeamRaid.renderLobby(lobby).includes('Invite from active'), 'only for people in the raid');
				assert(sent[0].some(m => m.includes('Invite from active')), 'the host gets the menu');
				assert(!sent[1].some(m => m.includes('Invite from active')));
				await Chat.parse(`/raid active ${host.id}`, lobbyRoom, host, host.connections[0]);
				assert(sent[0].at(-1).includes(`/raid invite ${friend.id}`));
				assert.equal(sent[1].filter(m => m.includes('/raid invite raid')).length, 0);

				assert.equal(label(friend.id), 'Free');
				friend.statusType = 'idle';
				assert.equal(label(friend.id), 'Away');
				friend.statusType = 'online';
				friend.settings.blockChallenges = true;
				assert.equal(label(friend.id), 'Not taking invites');
				friend.settings.blockChallenges = false;
				room = Rooms.createBattle({ format: 'gen9randombattle', players: [{ user: friend }, { user: other }] });
				battle = room.battle;
				assert.equal(label(friend.id), 'In a battle');
				const order = TeamRaid.activePlayers(host.id, [host.id]).map(p => p.id);
				assert(order.indexOf(other2.id) < order.indexOf(friend.id), 'free players first');

				await Chat.parse(`/raid invite ${friend.id}`, lobbyRoom, host, host.connections[0]);
				assert.equal(label(friend.id), 'Invited');
				assert(sent[0].at(-1).includes('Invited</span>'), 'the open list is redrawn after an invite');
				await Chat.parse(`/raid active ${host.id}`, lobbyRoom, host, host.connections[0]);
				assert(!sent[0].at(-1).includes('Refresh'), 'a second click closes it');

				await Chat.parse(`/raid new`, lobbyRoom, other, other.connections[0]);
				assert.equal(label(other.id), 'In a raid lobby');
				friend.connected = false;
				assert.equal(label(friend.id), undefined, 'offline players are left out');
				friend.connected = true;
			} finally {
				for (const user of users) TeamRaid.lobbies.delete(user.id);
				other2.destroy();
				lobbyRoom.destroy();
			}
		});

		it('Invite from active works in a raid challenge waiting for its third player', async () => {
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID,
				players: users.slice(0, 2).map(user => ({ user })),
				delayedStart: 'multi',
				challengeType: 'challenge',
			});
			battle = room.battle;
			for (const user of users) Users.users.set(user.id, user);
			users[0].joinRoom(room.roomid);
			const sent = [];
			users[0].connections[0].sendTo = (to, msg) => sent.push(msg);
			await Chat.parse(`/raid active`, room, users[0], users[0].connections[0]);
			const cmd = `/msgroom ${room.roomid},/raid invite ${users[2].id}`;
			assert(sent.at(-1).includes(cmd));
			await Chat.parse(cmd, null, users[0], users[0].connections[0]);
			assert.equal(battle.p3.invite, users[2].id);
		});

		it('/raid decline takes the invite back and tells the host', async () => {
			const lobbyRoom = Rooms.createChatRoom('raidtest4', 'Raid Test 4', {});
			for (const user of users) Users.users.set(user.id, user);
			users[0].joinRoom(lobbyRoom.roomid);
			try {
				await Chat.parse(`/raid invite ${users[1].name}`, lobbyRoom, users[0], users[0].connections[0]);
				const lobby = TeamRaid.lobbies.get(users[0].id);
				assert(lobby, '/raid invite opens a lobby when you have none');
				await Chat.parse(`/raid decline ${users[0].id}`, null, users[1], users[1].connections[0]);
				assert.deepEqual(lobby.invited, []);
			} finally {
				TeamRaid.lobbies.delete(users[0].id);
				lobbyRoom.destroy();
			}
		});

		it('Raid again starts a new raid once the whole party clicks it', async () => {
			create('Algebra I');
			await sleep(50);
			for (const user of users) Users.users.set(user.id, user);
			battle.end(TeamRaid.BOSS_NAME);
			assert(battle.ended);
			assert.match(log(), /Raid again with the same party/);
			assert.equal(battle.raid.again(users[0]), null);
			assert.match(log(), /1\/3 ready/);
			battle.raid.again(users[1]);
			const before = Rooms.rooms.size;
			assert.equal(battle.raid.again(users[2]), null);
			assert(Rooms.rooms.size > before, 'a new raid battle started');
			const made = [...Rooms.rooms.values()].find(r => r !== room && r.battle?.raid && r.battle.playerTable[users[0].id]);
			assert(made);
			assert.equal(made.battle.raid.division, 'Algebra I', 'same question set');
			made.destroy();
		});

		it('trims random teams to 3 Pokemon and makes status fail on the boss', async () => {
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID,
				players: users.map(user => ({ user })),
				raidBoss: { name: TeamRaid.BOSS_NAME, team: boss },
				challengeType: 'challenge',
			});
			battle = room.battle;
			await sleep(100);
			assert.equal(JSON.parse(battle.p1.request.request).side.pokemon.length, 3);
			void battle.stream.write(`>eval battle.sides[3].active[0].trySetStatus('brn', battle.sides[0].active[0])`);
			await sleep(50);
			assert.match(log(), /\|-message\|Status conditions and percentage-based moves don't work on the boss/);
		});

		it('shows nobody a question or a clock until they pick a move', async () => {
			create('Algebra I');
			await sleep(50);
			const round = battle.raid.round;
			assert(round, 'the round starts with the turn');
			assert.equal(round.assign.size, 3, 'every part is dealt');
			assert.equal(round.open.size, 0, 'but no question is up yet');
			battle.answer(users[0], '11');
			assert(!round.results.has('p1'), 'no answering before picking a move');
			battle.choose(users[0], 'move 4');
			const pq = round.open.get('p1');
			assert(pq, 'picking a move shows the part');
			assert.equal(pq.choice, 'move 4');
			assert(pq.endAt - pq.startAt === TeamRaid.PART_SECONDS * 1000, 'with its own clock, from the pick');
			assert(!round.open.has('p2'));
		});

		it('lands the picked move once the part is answered right', async () => {
			create('Algebra I');
			await sleep(50);
			const round = battle.raid.round;
			const key = { A: '11', B: '1/30', C: '55' };
			const [u1, u2, u3] = users;
			battle.choose(u1, 'move 4');
			battle.answer(u1, key[round.assign.get('p1').label]);
			assert.equal(round.results.get('p1'), 'correct');
			assert.equal(round.held.get('p1'), 'move 4', 'a right answer keeps the picked move');
			battle.choose(u2, 'move 4');
			battle.answer(u2, '999');
			assert(round.held.has('p2'));
			battle.choose(u3, 'move 4');
			battle.answer(u3, key[round.assign.get('p3').label]);
			assert(round.meteor, 'Team Meteor once all three are in');
			await sleep(50);
			assert.match(log(), /Raider 2 got the answer wrong! A random move was used\./);
		});

		it('skips a part whose own clock runs out, and only random-picks for a player who never picked', async () => {
			create('Geometry');
			await sleep(50);
			const round = battle.raid.round;
			battle.choose(users[0], 'move 4');
			battle.choose(users[1], 'move 4');
			round.open.get('p2').endAt = Date.now() - 1;
			await sleep(1100);
			assert.equal(round.results.get('p2'), 'blank', 'p2\'s own clock ran out');
			assert.equal(round.speed.get('p2'), TeamRaid.TIMEOUT_MULT, 'running out still hits, at 0.5x');
			assert(round.open.has('p1'), 'p1 still has time');
			battle.raid.deadline(round);
			assert(round.held.has('p3'), 'p3 never picked: random move');
			assert(round.open.has('p1'), 'p1 is still answering');
			battle.answer(users[0], String({ A: 1, B: 2, C: 3 }[round.assign.get('p1').label]));
			await sleep(100);
			assert(round.done);
			assert.equal(battle.turn, 2);
		});

		it('has a Fullscreen tab with your part, then Team Meteor, then a waiting page', async () => {
			create('Algebra I');
			await sleep(50);
			const round = battle.raid.round;
			assert.match(TeamRaid.renderPart(round.q, 'A', 75, room.roomid), /view-amcraid/);
			assert.match(TeamRaid.renderPart(round.q, 'A', 75, room.roomid), /<b>Only part <span [^>]*>A<\/span> counts for you<\/b>.*name="raidanswer"/);
			const page = () => battle.raid.fullPage(battle.p1);
			const label = round.assign.get('p1').label;
			battle.choose(users[0], 'move 4');
			assert.match(page(), new RegExp(`You answer part ${label}`));
			assert.match(page(), /name="raidanswer"/);
			// the same answer row as a typed 1v1 card, then the line, then Fullscreen and Report
			assert.match(TeamRaid.renderPart(round.q, 'A', 75, room.roomid),
				/placeholder="Answer to part A"[^>]*text-align:center".*Submit.*border-top.*Fullscreen.*Report.*Skip/);
			const key = { A: '11', B: '1/30', C: '55' };
			for (const [i, user] of users.entries()) {
				battle.choose(user, 'move 4');
				battle.answer(user, key[round.assign.get(`p${i + 1}`).label]);
				if (i === 0) assert.match(page(), /Waiting for your teammates|picking a move|Raid round/);
			}
			assert(round.meteor);
			assert.match(page(), /TEAM METEOR!.*Everyone answers <b>part D<\/b> in 30 seconds/);
			assert.match(TeamRaid.renderMeteor(round.q, room.roomid), /border:3px solid.*TEAM METEOR!.*name="raidanswer".*Report.*all 3 right 3x/);
			battle.answer(users[0], '11/5');
			assert.match(page(), /Team Meteor answer locked in/);
		});

		for (const [division, kind] of [['Algebra I', 'parts'], ['Calculus', 'whole']]) {
			it(`puts the answer box back after an empty submit (${kind})`, async () => {
				for (const user of users) Users.users.set(user.id, user);
				create(division);
				await sleep(50);
				const round = battle.raid.round;
				assert.equal(round.kind, kind);
				battle.choose(users[0], 'move 4');
				const { q, label } = round.assign.get('p1');
				const tag = `${q.id}:${label || 'Q'}`;
				const conn = users[0].connections[0];
				const send = conn.send;
				const sent = [];
				conn.send = msg => sent.push(msg);
				users[0].joinRoom(room, conn);
				conn.openPages = new Set(['amcraid']);
				battle.raid.fullPage(battle.p1);
				sent.length = 0;
				try {
					battle.answer(users[0], ` ${tag}`);
					await sleep(20);
					assert.match(sent.join('\n'), /\|uhtmlchange\|raidq1\|.*Type an answer first, or press Skip.*name="raidanswer"/);
					assert(sent.some(msg => msg.startsWith('>view-amcraid') && msg.includes('name="raidanswer"')), 'Fullscreen too');
				} finally {
					conn.send = send;
					conn.openPages = null;
				}
				assert(round.open.has('p1'), 'an empty box is not an answer');
				battle.answer(users[0], `${q.ans || q.parts[label]} ${tag}`);
				assert.equal(round.results.get('p1'), 'correct');
			});
		}

		describe('Team Meteor for a player who is out', () => {
			let round, sent, conn, send, card;
			const key = { A: '11', B: '1/30', C: '55' };
			beforeEach(async () => {
				for (const user of users) Users.users.set(user.id, user);
				create('Algebra I');
				await sleep(50);
				round = battle.raid.round;
				// p1's last Pokemon fainted: no request to answer, and no part
				battle.p1.request.isWait = true;
				const request = JSON.parse(battle.p1.request.request);
				for (const mon of request.side.pokemon) mon.condition = '0 fnt';
				battle.p1.request.request = JSON.stringify(request);
				round.assign.delete('p1');
				sent = [];
				conn = users[0].connections[0];
				send = conn.send;
				conn.send = msg => sent.push(msg);
				users[0].joinRoom(room, conn);
				sent.length = 0;
				card = (typed, q = round.q) => battle.answer(users[0], `${typed} ${q.id}:D`);
			});
			afterEach(() => { conn.send = send; });
			function others() {
				for (const n of [2, 3]) {
					battle.choose(users[n - 1], 'move 4');
					battle.answer(users[n - 1], key[round.assign.get(`p${n}`).label]);
				}
				assert(round.meteor);
			}

			it('gets the card and all 30 seconds, and the answer counts', () => {
				battle.answer(users[0], '11/5');
				assert.match(sent.join('\n'), /don't have a raid question right now/);
				others();
				assert.match(sent.join('\n'), /\|uhtml\|raidm1\|.*TEAM METEOR!/);
				assert(round.meteor.endAt - Date.now() > 29000);
				card('');
				// the client swapped the form for "Submitted!", so the card has to come back with its box
				assert.match(sent.join('\n'), /\|uhtmlchange\|raidm1\|.*Type an answer first, or press Skip.*name="raidanswer"/);
				assert.match(battle.raid.fullPage(battle.p1), /Type an answer first, or press Skip.*name="raidanswer"/);
				assert(!round.meteor.answers.has('p1'), 'an empty box is not an answer');
				card('11/5');
				assert.equal(round.meteor.answers.get('p1'), '11/5');
			});

			it('gets the card again after a refresh', () => {
				others();
				const to = [];
				battle.raid.onConnect(battle.p1, { sendTo: (r, msg) => to.push(msg) });
				assert(to.some(msg => msg.startsWith('|uhtml|raidm1|') && msg.includes('TEAM METEOR!')));
				card('11/5');
				to.length = 0;
				battle.raid.onConnect(battle.p1, { sendTo: (r, msg) => to.push(msg) });
				assert(!to.some(msg => msg.startsWith('|uhtml|raidm1|')), 'already answered');
			});

			it('never redraws the Fullscreen tab under what they type, only its clock', async function () {
				this.timeout(6000);
				others();
				conn.openPages = new Set(['amcraid']);
				battle.raid.fullPage(battle.p1);
				sent.length = 0;
				await sleep(3300);
				const page = sent.filter(msg => msg.startsWith('>view-amcraid'));
				assert(page.length >= 3);
				assert(page.every(msg => msg.includes('|selectorhtml|#amcraid-')), page.map(msg => msg.slice(0, 80)).join('\n'));
				card('11/5');
				await sleep(20);
				assert(sent.some(msg => msg.includes('Team Meteor answer locked in')), 'then it moves on');
				conn.openPages = null;
			});

			it('says so when the answer came after the time was up', () => {
				others();
				const q = round.q;
				battle.raid.finishRound(round, round.meteor);
				sent.length = 0;
				card('11/5', q);
				assert.match(sent.join('\n'), /Team Meteor's 30 seconds were already up/);
			});
		});

		it('says skipped for a skip, not that time ran out', async () => {
			create('Algebra I');
			await sleep(50);
			battle.choose(users[0], 'move 4');
			battle.answer(users[0], 'skip');
			battle.choose(users[1], 'move 4');
			battle.raid.timeout(battle.p2);
			await sleep(50);
			assert.match(log(), /Raider 1 skipped the question! A random move was used/);
			assert.match(log(), /Raider 2 didn't answer in time! A random move was used/);
		});

		it('gives a player whose turn loaded late the same question and the part nobody has', async () => {
			create('Algebra I');
			await sleep(50);
			const round = battle.raid.round;
			const label = round.assign.get('p3').label;
			// as if p3's move request came in after the round started
			round.assign.delete('p3');
			round.open.delete('p3');
			battle.raid.onRequest(battle.p3);
			await sleep(10);
			assert.equal(round.assign.get('p3').q.id, round.q.id, 'the same question');
			assert.equal(round.assign.get('p3').label, label, 'the part nobody had');
			battle.choose(users[2], 'move 4');
			assert(round.open.has('p3'), 'the question is up once they pick');
		});

		it('sends the host the question-set menus once they are in the battle room', async () => {
			for (const user of users) Users.users.set(user.id, user);
			create('Algebra I');
			const sent = [];
			const conn = users[0].connections[0];
			const send = conn.sendTo;
			conn.sendTo = (r, msg) => sent.push(msg);
			try {
				// joining the battle room, or reconnecting to it
				battle.onConnect(users[0], conn);
				assert(sent.some(msg => msg.includes('|uhtml|raidfilterhost|') && msg.includes('/raid set')));
			} finally {
				conn.sendTo = send;
			}
		});

		it('shows who the round is waiting on', () => {
			const html = TeamRaid.renderStatus(3, [
				{ name: 'Ann', label: 'A', outcome: 'correct', picked: true },
				{ name: 'Bo', label: 'B', picked: false },
				{ name: 'Cy', label: 'C', outcome: 'wrong', picked: false },
			]);
			assert.match(html, /waiting on Bo, Cy/);
			assert.doesNotMatch(html, /waiting on Ann/);
		});

		it('does not gate switches', async () => {
			create('Algebra I');
			await sleep(50);
			battle.choose(users[0], 'move 4');
			const round = battle.raid.round;
			assert.equal(round.open.size, 1, 'only the player who picked has a question up');
			// p2 and p3 have only one Pokemon, so "move" is all they can do; a held choice can't be undone
			battle.answer(users[0], 'skip');
			battle.undo(users[0], '');
			assert.equal(battle.p1.request.isWait, true);
		});
	});
});
