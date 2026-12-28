'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');
const QuizBot = require('../../dist/server/quiz-bot');
const { Teams } = require('../../dist/sim/teams');
const { TeamValidator } = require('../../dist/sim/team-validator');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe(`Mr. Commuting's Serperior`, () => {
	const serperior = {
		name: 'Serperior', species: 'Serperior', item: 'Leftovers', ability: 'Contrary', gender: '', nature: 'Timid', level: 80,
		moves: ['Leaf Storm', 'Glare', 'Synthesis', 'Dragon Pulse'],
		evs: { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 }, ivs: { hp: 31, atk: 0, def: 31, spa: 31, spd: 31, spe: 31 },
	};
	const dex = Dex.forFormat('gen9ou');
	let generate, user, room;
	beforeEach(() => {
		generate = Teams.generate;
	});
	afterEach(() => {
		Teams.generate = generate;
		room?.destroy();
		room = null;
		if (user) {
			user.disconnectAll();
			user.destroy();
			user = null;
		}
	});

	it('holds Dunce Cap with Contrary, and nobody else does', () => {
		assert.equal(QuizBot.withDunceCap(serperior, dex).item, 'Dunce Cap');
		assert.equal(serperior.item, 'Leftovers', 'the original set is left alone');
		for (const other of [{ ...serperior, ability: 'Overgrow' }, { ...serperior, species: 'Malamar', name: 'Malamar' }]) {
			assert.equal(QuizBot.withDunceCap(other, dex), other);
		}
	});

	it('has it on teams that pass the format checks, and its usual item where the cap is banned', () => {
		for (const [format, item] of [['gen9ou', 'Dunce Cap'], ['gen9ou@@@-Dunce Cap', 'Leftovers']]) {
			const others = generate.call(Teams, 'gen9randombattle').filter(set => set.species !== 'Serperior');
			Teams.generate = (...args) => [serperior, ...(args.length ? generate.apply(Teams, args) : others)];
			const { team } = QuizBot.makeBotTeam(format, 40, null);
			const sets = Teams.unpack(team);
			assert.equal(sets.find(set => set.species === 'Serperior').item, item, format);
			assert.equal(TeamValidator.get(format).validateTeam(sets), null);
		}
	});

	it('joins every signature Pokemon, with the cap in random formats too', () => {
		for (const signature of QuizBot.SIGNATURES) {
			const items = [];
			for (let i = 0; i < 100 && !items.length; i++) {
				const sets = Teams.unpack(QuizBot.makeBotTeam('gen9randombattle', 40, signature).team);
				items.push(...sets.filter(set => set.species === 'Serperior').map(set => set.item));
			}
			assert.deepEqual(items, ['Dunce Cap'], signature.species);
		}
	});

	it('plays with a random team in random formats, and at most 2 Ubers in others', () => {
		const random = generate.call(Teams, 'gen9randombattle').filter(set => !/Serperior|Rabsca|Orbeetle|Heracross/.test(set.species));
		Teams.generate = () => random;
		for (const signature of QuizBot.SIGNATURES) {
			const names = Teams.unpack(QuizBot.makeBotTeam('gen9randombattle', 40, signature).team).map(set => set.name);
			const aces = ['Peter Principal', signature.set.name];
			assert(names.includes(signature.set.name));
			assert(names.every(name => aces.includes(name) || random.some(set => set.name === name)), names.join());
		}
		Teams.generate = generate;
		for (const format of ['gen9ubers', 'gen9anythinggoes', 'gen9nationaldexag', 'gen8ubers', 'gen9doublesubers']) {
			for (let i = 0; i < 8; i++) {
				const sets = Teams.unpack(QuizBot.makeBotTeam(format).team);
				assert.equal(sets.length, 6, format);
				const ubers = sets.filter(set => !/Rabsca|Orbeetle|Heracross/.test(set.species) &&
					QuizBot.isUber(set, Dex.formats.get(format)));
				assert(ubers.length <= QuizBot.MAX_UBERS, `${format}: ${ubers.map(set => set.species).join()}`);
			}
		}
	});

	it('goes by its nickname, like the signature Pokemon', () => {
		const names = { Rabsca: 'Daily Grind', Orbeetle: 'Heavy Burden', Heracross: 'Rush Hour', Serperior: 'Peter Principal' };
		for (const format of ['gen9randombattle', 'gen9ou']) {
			const seen = new Set();
			for (let i = 0; i < 200 && seen.size < 4; i++) {
				for (const set of Teams.unpack(QuizBot.makeBotTeam(format).team)) {
					if (!names[set.species]) continue;
					assert.equal(set.name, names[set.species]);
					seen.add(set.species);
				}
			}
			assert.equal(seen.size, 4, format);
		}
	});

	for (const format of ['gen9randombattle', 'gen9amcrandomskills']) {
		it(`gets stronger from his wrong answers in ${format}`, async () => {
			user = makeUser('Cap Tester');
			Users.users.set(user.id, user);
			const team = Teams.pack([QuizBot.withDunceCap(serperior, dex)]);
			room = Rooms.createBattle({
				format, players: [{ user, team: '' }], quizBot: { difficulty: 'easy', team }, challengeType: 'challenge',
			});
			await sleep(50);
			const skill = { result: 'wrong', tier: 'Easy', damage: 0.5, stat: 'spa', boost: 1 };
			void room.battle.stream.write(room.battle.skills ? `>quizskill p2 ${JSON.stringify(skill)}` : '>quizresult p2 wrong spa');
			await sleep(50);
			const log = room.log.log.join('\n');
			assert.match(log, /Serperior's Dunce Cap activated! Wait—Contrary turned its confusion into confidence!/);
			assert.match(log, /\|-boost\|p2a: Serperior\|spa\|1/);
			// only from the answer on: the player's random lead can have an ability that boosts it
			assert(!/\|-boost\|p1a/.test(log.slice(log.indexOf('got '))), 'and the player gets nothing');
		});
	}
});

describe(`A player's first battles against Mr. Commuting`, () => {
	const QuizAnswers = require('../../dist/server/quiz-answers');
	const QuizHistory = require('../../dist/server/quiz-history');
	const answer = (userid, more) => {
		const saved = { time: 1, userid, qid: 'amc-1', picked: 'A', result: 'wrong', ms: 9000, mode: 'bot', ...more };
		for (const listener of QuizAnswers.onSaved) listener(saved);
	};
	let user, room;
	before(() => {
		QuizHistory.historyOf('');
	});
	after(() => {
		QuizHistory.reload();
	});
	afterEach(() => {
		room?.destroy();
		user?.disconnectAll();
		user?.destroy();
		room = user = null;
	});

	it('is the first of 4 warm-ups, counted by battles with an answer in them', () => {
		const next = (difficulty = 'normal') => QuizBot.warmUpFor('firsttimer', difficulty);
		assert.equal(next('hard'), 1, 'the first one is easy on any difficulty');
		answer('firsttimer', { mode: '1v1', battle: 'battle-a' });
		answer('firsttimer', { mode: 'blitz', battle: 'battle-b' });
		answer('firsttimer', { result: 'unanswered', battle: 'battle-c' });
		assert.equal(next(), 1, 'battles against people do not count, nor does leaving at once');
		answer('firsttimer', { battle: 'battle-d' });
		answer('firsttimer', { battle: 'battle-d' });
		assert.deepEqual([next('easy'), next(), next('hard')], [2, 2, 0], 'Hard skips the rest');
		answer('firsttimer', { mode: 'blitz', vsBot: true, battle: 'battle-e' });
		assert.equal(next(), 3);
		answer('firsttimer', { battle: 'battle-f' });
		assert.equal(next(), 4);
		answer('firsttimer', { battle: 'battle-g' });
		assert.equal(next(), 0);
	});

	it('have a weaker team in any format', () => {
		const signatures = QuizBot.SIGNATURES.map(sig => sig.set.name);
		for (const [format, top] of [
			['gen9randombattle', 88], ['gen1randombattle', 88], ['gen9ou', 88], ['gen9vgc2025regi', 44],
			['gen9amcrandomskills', 88], ['gen9randomdoublesbattle', 88],
		]) {
			for (let i = 0; i < 5; i++) {
				const { team, signature } = QuizBot.makePlainTeam(format, QuizBot.WARM_UP[0].levels);
				const sets = Teams.unpack(team);
				assert.equal(signature, null);
				assert.equal(sets.length, 6, format);
				for (const set of sets) {
					assert(set.level >= 1 && set.level <= top, `${format}: ${set.species} is level ${set.level}`);
					assert(!signatures.includes(set.name) && set.item !== 'Dunce Cap');
				}
			}
		}
	});

	it('are played on Easy, and the end says what comes next', async () => {
		user = makeUser('First Battler');
		Users.users.set(user.id, user);
		const start = async difficulty => {
			const before = new Set(Rooms.rooms.keys());
			assert.equal(await QuizBot.startBotBattle(user, user.connections[0], difficulty), null);
			room = [...Rooms.rooms.values()].find(r => r.battle && !before.has(r.roomid));
			return room.battle.quizBot;
		};
		const ending = bot => {
			bot.answered = 3;
			bot.end();
			return room.log.log.join('\n');
		};
		let bot = await start('hard');
		assert.deepEqual([bot.warmUp, bot.strength, bot.difficulty, bot.signature], [1, 0, 'hard', null]);
		const saved = JSON.parse(JSON.stringify(bot.save()));
		assert.equal(QuizBot.QuizBotController.load(room.battle, saved).warmUp, 1, 'also after a restart');
		assert.match(ending(bot), /got 0 of 3 problems right\.<br \/>He went easy on you for your first battle\. Next time he plays on Hard/);
		room.destroy();

		answer(user.id, { battle: 'battle-1' });
		bot = await start('normal');
		assert.deepEqual([bot.warmUp, bot.strength], [2, 0]);
		assert.match(ending(bot), /He went easy on you\. He gets a little harder in each of the next 2, then he plays on Normal\./);
		room.destroy();

		for (const battle of ['battle-2', 'battle-3']) answer(user.id, { battle });
		bot = await start('normal');
		assert.equal(bot.warmUp, 4);
		assert.match(ending(bot), /He went easy on you\. Next time he plays on Normal, or pick Easy/);
		room.destroy();

		answer(user.id, { battle: 'battle-4' });
		bot = await start('normal');
		assert.deepEqual([bot.warmUp, bot.strength], [0, 1]);
		assert(bot.signature);
	});
});

describe(`Mr. Commuting's Auto difficulty`, () => {
	const QuizRatings = require('../../dist/server/quiz-ratings');
	const { newRating } = require('../../dist/server/glicko2');
	const rate = (userid, rating, real) => {
		const player = { ...QuizRatings.ratings().player(userid), math: newRating(rating) };
		if (real) player.real = { math: newRating(real) };
		QuizRatings.ratings().players.set(userid, player);
	};
	after(() => {
		QuizRatings.reload();
	});

	it('is what players start with, and Easy, Normal and Hard stay as they were', () => {
		assert.equal(QuizBot.getDifficulty('nobodyyet'), 'auto');
		const plans = ['easy', 'normal', 'hard'].map(difficulty => QuizBot.planFor('nobodyyet', difficulty));
		assert.deepEqual(plans, [0, 1, 2].map(strength => ({ strength, skill: strength, levels: 1, aces: true })));
		assert.deepEqual([0, 1, 2].map(s => QuizBot.correctChance(s, null).toFixed(2)), ['0.45', '0.65', '0.85']);
		assert.deepEqual([0, 1, 2].map(QuizBot.noiseFor), ['0.900', '0.450', '0.150']);
	});

	it('gets harder with the rating, and never easier', () => {
		let last = { strength: 0, levels: 0.9 };
		for (let rating = 800; rating <= 2600; rating += 50) {
			const plan = QuizBot.autoPlan(rating, rating, () => 0.999999);
			assert(plan.strength >= last.strength && plan.strength <= 2 && plan.levels >= last.levels && plan.levels <= 1);
			last = plan;
		}
		assert.deepEqual(QuizBot.autoPlan(1500), { strength: 0, skill: 0, levels: 1, aces: false });
		assert.deepEqual(QuizBot.autoPlan(1900), { strength: 1, skill: 1, levels: 1, aces: true });
		assert.equal(QuizBot.autoPlan(2200).strength, 2);
		assert.deepEqual([0.4, 0.6].map(roll => QuizBot.autoPlan(1500, 1750, () => roll).aces), [true, false]);
	});

	it('uses the rating from their answers, not one an admin set, and the warm-up comes first', () => {
		rate('autoplayer', 2300);
		assert.equal(QuizBot.planFor('autoplayer', 'auto').strength, 2);
		assert.deepEqual(QuizBot.planFor('autoplayer', 'auto', 1), { strength: 0, skill: 0, levels: 0.88, aces: false });
		rate('autoplayer', 2300, 1200);
		assert.equal(QuizBot.planFor('autoplayer', 'auto').strength, 0);
	});

	it('goes by the battle rating for moves and team, more with each ranked battle', () => {
		rate('rankedplayer', 1500);
		const player = QuizRatings.ratings().player('rankedplayer');
		const play = (battles, rating, real) => {
			const battle = newRating(rating);
			QuizRatings.ratings().players.set('rankedplayer', { ...player, battles, battle, ...(real ? { real: { battle: newRating(real) } } : {}) });
			return QuizBot.autoRatings('rankedplayer');
		};
		assert.deepEqual(play(0, 1900), { math: 1500, battle: 1500 }, 'never played ranked');
		assert.deepEqual(play(5, 1900), { math: 1500, battle: 1700 });
		assert.deepEqual(play(10, 1900), { math: 1500, battle: 1900 });
		assert.deepEqual(QuizBot.planFor('rankedplayer', 'auto'), { strength: 0, skill: 1, levels: 1, aces: true });
		assert.deepEqual(play(30, 1100), { math: 1500, battle: 1100 });
		const plan = QuizBot.planFor('rankedplayer', 'auto');
		assert.deepEqual([plan.strength, plan.skill, plan.levels, plan.aces], [0, 0, 0.9, false]);
		assert.equal(play(30, 2500, 1300).battle, 1300, 'not one an admin set');
	});

	it('stays the same through a restart and says how he played', () => {
		const lines = [];
		const battle = { stream: { write() {} }, room: { add: line => { lines.push(line); return { update() {} }; } } };
		rate('restartplayer', 1700);
		const bot = new QuizBot.QuizBotController(battle, 'auto', 'restartplayer');
		assert.equal(bot.strength, 0.5);
		rate('restartplayer', 2300);
		const restored = QuizBot.QuizBotController.load(battle, JSON.parse(JSON.stringify(bot.save())));
		assert.equal(restored.strength, 0.5);
		restored.answered = 2;
		restored.end();
		assert(lines[0].includes('<b>Mr. Commuting</b> (Auto, between Easy and Normal) got 0 of 2 problems right.'), lines[0]);

		const split = new QuizBot.QuizBotController(battle, 'auto', 'restartplayer', null, 'p2', false, 0, { strength: 0, skill: 1 });
		assert.equal(QuizBot.QuizBotController.load(battle, JSON.parse(JSON.stringify(split.save()))).skill, 1);
		split.answered = 1;
		split.end();
		assert(lines[1].includes('(Auto, about Easy at math and about Normal at battling)'), lines[1]);
		const { skill, ...old } = restored.save();
		assert.equal(QuizBot.QuizBotController.load(battle, old).skill, 0.5, 'saved by 2.14.15');
	});
});

describe('Battle announcements in the lobby', () => {
	const old = Config.reportbattles;
	let lobby, user, room;
	afterEach(() => {
		Config.reportbattles = old;
		room?.destroy();
		lobby?.destroy();
		user?.disconnectAll();
		user?.destroy();
		room = lobby = user = null;
	});

	it('name Mr. Commuting as the opponent', () => {
		lobby = Rooms.createChatRoom('reporttest', 'Report Test', {});
		Config.reportbattles = [lobby.roomid];
		user = makeUser('Report Tester');
		Users.users.set(user.id, user);
		room = Rooms.createBattle({
			format: 'gen9randombattle', players: [{ user, team: '' }], quizBot: { difficulty: 'easy', team: '' }, challengeType: 'challenge',
		});
		const line = lobby.log.log.find(entry => entry.startsWith('|b|'));
		assert.equal(line, `|b|${room.roomid}| Report Tester| Mr. Commuting`);
	});
});
