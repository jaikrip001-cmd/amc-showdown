'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');
const TeamRaid = require('../../dist/server/team-raid');
const QuizGate = require('../../dist/server/quiz-gate');
const RaidBots = require('../../dist/server/raid-bots');
const { BotChat, LINES } = require('../../dist/server/raid-bot-chat');
const { LINES: BOSS_LINES } = require('../../dist/server/raid-boss-chat');
const QuizRatings = require('../../dist/server/quiz-ratings');
const { raidTeammateChoice } = require('../../dist/sim/raid-teammate-ai');
const { TeamValidator } = require('../../dist/sim/team-validator');
const common = require('../common');
global.Ladders = require('../../dist/server/ladders').Ladders;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC', 'base64');
const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Team Raid teammate bots', () => {
	describe('teams', () => {
		const validator = TeamValidator.get('gen9nationaldexag');
		for (const id of RaidBots.BOT_IDS) {
			for (const { name, team } of RaidBots.RAID_BOTS[id].teams) {
				it(`${RaidBots.RAID_BOTS[id].name}: ${name} has 3 Pokemon that can really have their sets`, () => {
					const sets = Teams.import(team);
					assert.equal(sets.length, 3);
					for (const set of sets) {
						assert.equal(set.moves.length, 4, set.species);
						let problems = validator.validateSet(set, {}) || [];
						// the one exception, on purpose (see raid-bot-teams.ts)
						if (set.species === 'Castform') problems = problems.filter(p => !p.includes('Snowscape'));
						// the newest Mega Stones aren't in Gen 9, but they work in raids
						if (Dex.items.get(set.item).isNonstandard === 'Future') problems = problems.filter(p => !p.includes('Gen 9'));
						assert.deepEqual(problems, []);
					}
				});
			}
		}

		it('fits Silvally, Genesect and Rotom to the boss, and leaves the rest alone', () => {
			const boss = species => Teams.pack([{ species, name: species, moves: ['tackle'], ability: '', item: '' }]);
			const find = part => RaidBots.RAID_BOTS.jimbot.teams.find(t => t.team.includes(part));
			const mon = (part, against) => Teams.unpack(RaidBots.packTeam(find(part), boss(against)))
				.find(set => (set.species || set.name).startsWith(part));
			assert.equal(mon('Silvally', 'Garchomp').item, 'Ice Memory');
			assert.equal(mon('Silvally', 'Garchomp').species, 'Silvally-Ice');
			assert.equal(mon('Genesect', 'Garchomp').item, 'Chill Drive');
			const rotom = mon('Rotom', 'Ferrothorn');
			assert.equal(rotom.species || rotom.name, 'Rotom-Heat');
			assert(rotom.moves.includes('Overheat') || rotom.moves.includes('overheat'));
		});

		it('has no moves that do nothing to the boss', () => {
			const percentMoves = ['superfang', 'ruination', 'naturesmadness', 'endeavor', 'painsplit', 'finalgambit'];
			const conditions = ['confusion', 'yawn', 'attract', 'taunt', 'encore', 'torment', 'disable', 'leechseed'];
			for (const id of RaidBots.BOT_IDS) {
				for (const { name, team } of RaidBots.RAID_BOTS[id].teams) {
					for (const set of Teams.import(team)) {
						for (const move of set.moves.map(m => Dex.moves.get(m))) {
							const message = `${name}: ${set.species} has ${move.name}`;
							assert(!percentMoves.includes(move.id), message);
							if (move.category !== 'Status') continue;
							assert(!move.status && !conditions.includes(move.volatileStatus) && move.target !== 'foeSide', message);
						}
					}
				}
			}
		});

		it('gives every Pokemon that has a Mega Evolution its stone', () => {
			const megas = Dex.species.all().filter(species => species.isMega);
			for (const id of RaidBots.BOT_IDS) {
				for (const { name, team } of RaidBots.RAID_BOTS[id].teams) {
					for (const { species, item } of Teams.import(team)) {
						if (!megas.some(mega => mega.requiredItem && mega.name.startsWith(`${species}-Mega`))) continue;
						assert(Dex.items.get(item).megaStone?.[species], `${name}: ${species} has ${item}`);
					}
				}
			}
		});

		it('has no Mewtwo, because that\'s the boss', () => {
			for (const id of RaidBots.BOT_IDS) {
				for (const { name, team } of RaidBots.RAID_BOTS[id].teams) {
					assert(!Teams.import(team).some(set => Dex.species.get(set.species).baseSpecies === 'Mewtwo'), name);
				}
			}
		});

		it('picks among all of its teams', () => {
			for (const id of RaidBots.BOT_IDS) {
				const { teams } = RaidBots.RAID_BOTS[id];
				const seen = teams.map((t, i) => RaidBots.makeBotEntry(id, '', () => (i + 0.5) / teams.length).teamName);
				assert.deepEqual(seen, teams.map(t => t.name));
			}
		});
	});

	describe('how often they are right', () => {
		it('follows the mean math rating of the people in the raid', () => {
			const book = QuizRatings.ratings();
			const rate = (id, rating) => {
				const p = book.player(id);
				book.players.set(id, { ...p, math: { ...p.math, rating } });
			};
			rate('raidratinga', 1200);
			rate('raidratingb', 1900);
			try {
				assert.equal(RaidBots.meanRating(['raidratinga', 'raidratingb']), 1550);
				assert.equal(RaidBots.meanRating(['raidratinga', 'nobodyyet']), 1350, 'a new player counts as 1500');
				assert.equal(RaidBots.meanRating([]), 1500);
			} finally {
				book.players.delete('raidratinga');
				book.players.delete('raidratingb');
			}
		});

		it('is higher for a better party, an easier question, and one part of a question', () => {
			assert.equal(RaidBots.correctChance(1500, 30, false), 0.5);
			assert(RaidBots.correctChance(1800, 30, false) > 0.75);
			assert(RaidBots.correctChance(1200, 30, false) < 0.25);
			assert(RaidBots.correctChance(1500, 20, false) > RaidBots.correctChance(1500, 40, false));
			assert(RaidBots.correctChance(1500, 30, true) > 0.55);
			assert.equal(RaidBots.correctChance(1500, undefined, false), 0.5);
			assert(RaidBots.correctChance(4000, 10, true) <= 0.95);
		});

		it('takes between 15% and 85% of the time', () => {
			for (const chance of [0.05, 0.5, 0.95]) {
				for (const roll of [0, 0.5, 0.999]) {
					const seconds = RaidBots.thinkSeconds(75, chance, () => roll);
					assert(seconds >= 0.15 * 75 && seconds <= 0.85 * 75);
				}
			}
		});
	});

	describe('what they say', () => {
		const seats = new Map([['p2', { id: 'jimbot', name: 'Jim Bot' }], ['p3', { id: 'crackers', name: 'Crackers' }]]);
		/** every chat line for these battle log lines, as [name, text] */
		const chat = (lines, bots = seats) => {
			const botChat = new BotChat(() => bots);
			const said = [];
			for (const line of ['|turn|1', ...lines]) {
				said.push(...botChat.before(line));
				botChat.read(line);
			}
			return [...said, ...botChat.flush()].map(line => line.slice(4).split('|'));
		};
		const boost = (stat, stages, slot = 'p2a') => `|-boost|${slot}: Mewtwo|${stat}|${stages}`;

		it('has lines for every moment, for both bots', () => {
			assert.deepEqual(Object.keys(LINES.jimbot).sort(), Object.keys(LINES.crackers).sort());
			for (const lines of Object.values(LINES)) {
				for (const texts of Object.values(lines)) assert(texts.length >= 2 && texts.every(text => !text.includes('|')));
			}
		});

		it('says that the damage doubled only when it did', () => {
			const [[name, text]] = chat(['|move|p2a: Mewtwo|Nasty Plot|p2a: Mewtwo', boost('spa', 2)]);
			assert.equal(name, 'Jim Bot');
			assert(LINES.jimbot.doubled.includes(text));
			assert.match(chat([boost('spa', 1, 'p3b')])[0][1], /1\.5x/);
			const twice = chat([boost('spa', 2), '|turn|2', boost('spa', 2)]);
			assert.match(twice[1][1], /\b3x/);
			const lowered = chat(['|-unboost|p2a: Mewtwo|spa|2', boost('spa', 1)]);
			assert.deepEqual(lowered, [], 'still under normal');
		});

		it('says one thing about a move that raises more than one stat', () => {
			const said = chat([boost('spd', 1), boost('spa', 1), boost('spe', 1)]);
			assert.equal(said.length, 1);
			assert.match(said[0][1], /1\.5x/);
		});

		it('cheers for its own drops on the boss, not for anyone else\'s', () => {
			const drop = '|-unboost|p4b: Boss|spd|2';
			assert(LINES.crackers.shred.includes(chat(['|move|p3b: Alcremie|Fake Tears|p4b: Boss', drop])[0][1]));
			assert.deepEqual(chat(['|move|p1a: Pawmot|Fake Tears|p4b: Boss', drop]), []);
			assert.deepEqual(chat(['|move|p4b: Boss|Draco Meteor|p1a: Pawmot', drop]), []);
		});

		it('never talks in the middle of a split message, and keeps it short', () => {
			const botChat = new BotChat(() => seats);
			botChat.read('|turn|1');
			botChat.read(boost('atk', 2));
			botChat.read('|split|p2');
			assert.deepEqual(botChat.before('|faint|p2a: Mewtwo'), []);
			botChat.read('|-damage|p2a: Mewtwo|50/300');
			assert.deepEqual(botChat.before('|move|p1a: Pawmot|Tackle|p4b: Boss'), []);
			botChat.read('|-damage|p2a: Mewtwo|17/100');
			assert.equal(botChat.before('|move|p1a: Pawmot|Tackle|p4b: Boss').length, 1, 'a small thing isn\'t a second line');
			const lines = [1, 2, 3, 4].flatMap(() => [`|-terastallize|p2a: Mewtwo|Fire`, '|upkeep']);
			assert.equal(chat(lines).length, 2);
		});

		it('says nothing without bots', () => {
			assert.deepEqual(chat([boost('atk', 2), '|faint|p1a: Pawmot', '|win|Mewtwo'], new Map()), []);
		});
	});

	describe('picking moves', () => {
		function raid(set, boss = 'Snorlax', mate = { species: 'Mewtwo', moves: ['psychic'] }, bossMove = 'bodyslam') {
			return common.createBattle({ formatid: TeamRaid.RANDOM_FORMAT_ID }, [
				[mate], [set].flat(), [{ species: 'Magikarp', moves: ['tackle'] }], [{ species: boss, moves: [bossMove] }],
			]);
		}
		const choose = battle => raidTeammateChoice(battle, battle.p2, () => 0.5);

		it('Mega Evolves right away, whatever move it picks', () => {
			for (const moves of [['tackle'], ['synthesis'], ['bodypress', 'synthesis']]) {
				const battle = raid({ species: 'Chesnaught', item: 'Chesnaughtite', moves });
				assert.match(choose(battle), / mega$/);
				battle.makeChoices('auto', choose(battle), 'auto', 'auto');
				assert.equal(battle.p2.active[0].species.name, 'Chesnaught-Mega');
			}
		});

		it('Mega Evolves with a random move too, but a player doesn\'t', () => {
			const battle = raid({ species: 'Chesnaught', item: 'Chesnaughtite', moves: ['tackle', 'synthesis'] });
			const request = JSON.stringify(battle.p2.activeRequest);
			assert.match(QuizGate.randomMoveChoice(request), /^move [12]$/);
			const choice = QuizGate.randomMoveChoice(request, Math.random, true);
			assert.match(choice, /^move [12] mega$/);
			battle.makeChoices('auto', choice, 'auto', 'auto');
			assert.equal(battle.p2.active[0].species.name, 'Chesnaught-Mega');
			assert.doesNotMatch(QuizGate.randomMoveChoice(JSON.stringify(battle.p2.activeRequest), Math.random, true), /mega/);
		});

		it('lowers the boss\'s Sp. Def for a special attacker, not its Defense', () => {
			const battle = raid({ species: 'Toedscruel', moves: ['screech', 'metalsound', 'spikes', 'spore'] });
			assert.equal(choose(battle), `move 2 ${battle.p2.active[0].getLocOf(battle.p4.active[0])}`);
		});

		it('stops lowering it at -6', () => {
			const battle = raid({ species: 'Toedscruel', moves: ['metalsound', 'gigadrain'] });
			battle.p4.active[0].boosts.spd = -6;
			assert.match(choose(battle), /^move 2/);
		});

		it('aims Decorate and Helping Hand at the teammate who hits hardest', () => {
			for (const move of ['decorate', 'helpinghand']) {
				const battle = raid({ species: 'Alcremie', moves: [move, 'tackle'] });
				assert.equal(choose(battle), `move 1 ${battle.p2.active[0].getLocOf(battle.p1.active[0])}`);
			}
		});

		it('never uses status, hazards or Leech Seed on the boss', () => {
			const battle = raid({ species: 'Tropius', moves: ['leechseed', 'spore', 'toxic', 'tackle'] });
			assert.match(choose(battle), /^move 4/);
		});

		it('heals when it is about to go down', () => {
			const battle = raid({ species: 'Porygon-Z', moves: ['recover', 'tackle'] }, 'Snorlax', undefined, 'tackle');
			assert.match(choose(battle), /^move 2/);
			battle.p2.active[0].hp = 30;
			assert.match(choose(battle), /^move 1/);
		});

		it('brings in the sweeper once the support Pokemon is done', () => {
			const team = [{ species: 'Magnezone', moves: ['metalsound'] }, { species: 'Miraidon', moves: ['electrodrift'] }];
			const battle = raid(team);
			assert.match(choose(battle), /^move 1/);
			battle.p4.active[0].boosts.spd = -6;
			assert.equal(choose(battle), 'switch 2');
		});
	});

	describe('in a raid', () => {
		let users, room, battle, oldData, oldMathcounts, random;
		const key = { A: '11', B: '1/30', C: '55' };

		beforeEach(() => {
			random = Math.random;
			oldData = Config.famatdata;
			oldMathcounts = Config.mathcountsdata;
			Config.mathcountsdata = fs.mkdtempSync(path.join(os.tmpdir(), 'raid-mathcounts-'));
			const dir = Config.famatdata = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-'));
			fs.mkdirSync(path.join(dir, 'images'));
			const problems = [1, 2, 3].map(num => ({
				id: `famat-bots-${num}`, division: 'Algebra I', exam: 'Test Algebra I Team', num, of: 15, parts: { ...key, D: '11/5' },
			}));
			for (const q of problems) fs.writeFileSync(path.join(dir, 'images', `${q.id}.png`), PNG);
			fs.writeFileSync(path.join(dir, 'team.idx'), JSON.stringify({ problems }));
			TeamRaid.reloadBank();
			users = [1, 2].map(n => makeUser(`Bot Raider ${n}`));
			for (const user of users) Users.users.set(user.id, user);
		});
		afterEach(() => {
			Math.random = random;
			room?.destroy();
			room = null;
			for (const user of users) {
				TeamRaid.lobbies.delete(user.id);
				user.disconnectAll();
				user.destroy();
			}
			fs.rmSync(Config.famatdata, { recursive: true, force: true });
			fs.rmSync(Config.mathcountsdata, { recursive: true, force: true });
			if (oldData === undefined) delete Config.famatdata;
			else Config.famatdata = oldData;
			if (oldMathcounts === undefined) delete Config.mathcountsdata;
			else Config.mathcountsdata = oldMathcounts;
			TeamRaid.reloadBank();
		});

		function create(players = [users[0]], bots = RaidBots.BOT_IDS, format = TeamRaid.RANDOM_FORMAT_ID) {
			room = Rooms.createBattle({
				format, players: players.map(user => ({ user })), raidBots: bots.map(id => RaidBots.makeBotEntry(id)),
				raidDivision: 'Algebra I', challengeType: 'challenge',
			});
			battle = room.battle;
		}
		const log = () => room.log.log.join('\n');
		/** the raid battle this user was just put in */
		const findRaid = user => [...Rooms.rooms.values()].find(r => r.battle?.raid && r.battle.playerTable[user.id]);
		async function inLobby(test) {
			const chat = Rooms.createChatRoom('raidbots', 'Raid Bots', {});
			for (const user of users) user.joinRoom(chat.roomid);
			try {
				await test((cmd, user = users[0]) => Chat.parse(cmd, chat, user, user.connections[0]), chat);
			} finally {
				chat.destroy();
			}
		}

		it('/raid solo starts a raid with both bots at once', async () => {
			await inLobby(async parse => {
				await parse('/raid solo');
				room = findRaid(users[0]);
				battle = room.battle;
				assert.deepEqual(battle.players.map(p => p.name), [users[0].name, 'Jim Bot', 'Crackers', TeamRaid.BOSS_NAME]);
				assert.match(log(), /\|c\| Jim Bot\|BEEP BOOP/);
				assert(!TeamRaid.findLobby(users[0].id));
			});
		});

		it('the host adds and removes a bot, and the raid starts when a friend takes the last seat', async () => {
			await inLobby(async (parse, chat) => {
				await parse('/raid new');
				const lobby = TeamRaid.findLobby(users[0].id);
				assert(TeamRaid.renderLobby(lobby, '', users[0].id).includes('/raid addbot Jim Bot'));
				await parse('/raid addbot jim');
				assert.match(TeamRaid.renderLobby(lobby, '', users[0].id), /\(2\/3\).*Jim Bot.*\/raid removebot Jim Bot/s);
				await parse('/raid removebot Jim Bot');
				assert.deepEqual(lobby.bots, []);
				await parse('/raid invite Crackers');
				assert.deepEqual(lobby.bots, ['crackers']);
				await parse(`/raid join ${users[0].id}`, users[1]);
				room = findRaid(users[1]);
				battle = room.battle;
				assert.deepEqual(battle.players.map(p => p.raidBot), [null, null, 'crackers', null]);
			});
		});

		it('fills the open slot of a raid challenge', async () => {
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID, players: users.map(user => ({ user })),
				delayedStart: 'multi', challengeType: 'challenge',
			});
			battle = room.battle;
			users[0].joinRoom(room.roomid);
			await Chat.parse(`/raid addbot Crackers`, room, users[0], users[0].connections[0]);
			assert(battle.started);
			assert.equal(battle.p3.raidBot, 'crackers');
			await sleep(100);
			assert.equal(battle.turn, 1);
			assert.equal(battle.raid.round.open.size, 1, 'the bot is on its part already');
		});

		it('hurries along once everyone else is done, and answers Team Meteor', async () => {
			Math.random = () => 0.1; // right on everything
			create();
			await sleep(50);
			const { round } = battle.raid;
			assert.deepEqual([...round.bots.keys()], ['p2', 'p3']);
			assert.equal(round.assign.size, 3, 'and every part is dealt');
			const labels = new Set([...round.assign.values()].map(a => a.label));
			assert.equal(labels.size, 3);
			battle.choose(users[0], 'move 1');
			battle.answer(users[0], key[round.assign.get('p1').label]);
			assert.equal(round.open.size, 2, 'still thinking');
			await sleep(1600);
			assert(round.meteor);
			assert.deepEqual([...round.results.values()], ['correct', 'correct', 'correct']);
			assert.equal(round.speed.get('p2'), 2);
			battle.answer(users[0], '11/5');
			assert(round.done, 'the bots answer as soon as the last person has');
			await sleep(400);
			assert.match(log(), /Team Meteor! 3 players got it right/);
			// the turn is played, up to the switch-in when the person's Pokemon fainted in it
			assert(battle.turn === 2 || battle.p1.request.request.includes('forceSwitch'));
			assert.match(log(), /\|move\|p[23]/);
		}).timeout(5000);

		it('a miss is a random move that does nothing to the boss', async () => {
			create();
			await sleep(50);
			const { round } = battle.raid;
			round.bots.get('p2').right = false;
			battle.raid.resolveBot(battle.p2, round);
			assert.equal(round.results.get('p2'), 'wrong');
			assert.equal(round.speed.get('p2'), 0);
			assert.match(round.held.get('p2'), /^move \d/);
			await sleep(20);
			assert.match(log(), /Jim Bot got the answer wrong! A random move was used/);
		});

		it('Mega Evolves even with a miss', async () => {
			create();
			await sleep(50);
			const { round } = battle.raid;
			const request = JSON.parse(battle.p2.request.request);
			request.active[0].canMegaEvo = true;
			battle.p2.request.request = JSON.stringify(request);
			round.bots.get('p2').right = false;
			battle.raid.resolveBot(battle.p2, round);
			assert.match(round.held.get('p2'), /^move \d mega$/);
		});

		it('the host can still change the question set while only the bots are thinking', async () => {
			create();
			await sleep(50);
			const before = battle.raid.round;
			battle.raid.setFilter('Algebra I', '');
			assert.notEqual(battle.raid.round, before);
			assert.equal(battle.raid.round.bots.size, 2);
		});

		for (const format of [TeamRaid.RANDOM_FORMAT_ID, TeamRaid.FORMAT_ID]) {
			it(`plays ${format} to the end`, async () => {
				if (format === TeamRaid.FORMAT_ID) {
					room = Rooms.createBattle({
						format, players: [{ user: users[0], team: TeamRaid.makePartyTeam() }],
						raidBots: RaidBots.BOT_IDS.map(id => RaidBots.makeBotEntry(id)), raidDivision: 'Algebra I', challengeType: 'challenge',
					});
					battle = room.battle;
				} else {
					create();
				}
				for (let step = 0; step < 1500 && !battle.ended; step++) {
					const { round } = battle.raid;
					if (round && !round.done) {
						if (round.open.has('p1')) battle.answer(users[0], key[round.assign.get('p1').label]);
						for (const slot of round.bots.keys()) battle.raid.resolveBot(battle[slot], round);
						if (round.meteor && !round.meteor.answers.has('p1')) battle.answer(users[0], '11/5');
					}
					const { request } = battle.p1;
					if (request.isWait === false) {
						const active = JSON.parse(request.request).active;
						battle.choose(users[0], `${active ? `move ${active[0].moves.findIndex(m => !m.disabled) + 1}` : 'default'}|${request.rqid}`);
					}
					await sleep(4);
				}
				assert(battle.ended, `stuck on turn ${battle.turn}`);
				assert(!/\[Invalid choice\]|bigerror/.test(log()));
				assert.match(log(), /Raid again/);
				const ending = [...LINES.jimbot.win, ...LINES.jimbot.lose];
				assert(ending.some(text => log().includes(`|c| Jim Bot|${text}`)), 'has the last word');
				assert([...BOSS_LINES.win, ...BOSS_LINES.lose].some(text => log().includes(`|c| Mewtwo|${text}`)), 'so does the boss');
			}).timeout(8000);
		}

		it('Raid again only waits for the people, and keeps the bots', async () => {
			create();
			await sleep(50);
			battle.end(TeamRaid.BOSS_NAME);
			const old = room;
			assert.equal(battle.raid.again(users[0]), null);
			const next = [...Rooms.rooms.values()].find(r => r !== old && r.battle?.raid && r.battle.playerTable[users[0].id]);
			assert(next);
			assert.deepEqual(next.battle.players.map(p => p.raidBot), [null, 'jimbot', 'crackers', null]);
			next.destroy();
		});

		it('ends the raid when the last person forfeits', async () => {
			create();
			await sleep(50);
			battle.forfeit(users[0]);
			await sleep(100);
			assert(battle.ended);
		});
	});
});
