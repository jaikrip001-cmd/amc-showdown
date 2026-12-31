'use strict';

// each test runs by itself, so nothing else changes `battle` during a restart
/* eslint-disable ps/require-atomic-updates */

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');
const { BattleStream } = require('../../dist/sim/battle-stream');
global.Ladders = require('../../dist/server/ladders').Ladders;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC', 'base64');
const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });
async function until(check, what) {
	for (let i = 0; i < 100; i++) {
		if (check()) return;
		await sleep(20);
	}
	assert.fail(`Waited too long for ${what}`);
}

describe('Battles through a restart', function () {
	this.timeout(15000);
	let BattleSaves, QuizGate, QuizMiss, QuizTime, QuizAnswers, TeamRaid, dir, logs, oldConfig, users, roomid;
	const answers = [];
	const onSaved = answer => answers.push(answer);

	before(() => {
		BattleSaves = require('../../dist/server/battle-saves');
		QuizGate = require('../../dist/server/quiz-gate');
		QuizMiss = require('../../dist/server/quiz-miss');
		QuizTime = require('../../dist/server/quiz-time');
		QuizAnswers = require('../../dist/server/quiz-answers');
		TeamRaid = require('../../dist/server/team-raid');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'battle-saves-'));
		logs = path.join(dir, 'logs');
		for (const folder of ['logs', 'images', '2024']) fs.mkdirSync(path.join(dir, folder));
		const problems = [];
		const team = [];
		const mathcounts = [];
		for (let num = 1; num <= 20; num++) {
			const famat = {
				division: 'Geometry', round: 'State', exam: '2015 State (FAMAT) Geometry', year: 2015, num, of: 20, sol: '',
			};
			problems.push({ ...famat, id: `saves-${num}`, contest: 'famat', level: 0, host: 'FAMAT', ans: 'A' });
			team.push({ ...famat, id: `savesteam-${num}`, ans: '10', parts: { A: '1', B: '2', C: '3', D: '4' } });
			const id = `2024-state-sprint-${num}`;
			mathcounts.push({
				id, year: 2024, level: 'State', round: 'Sprint', use: ['blitz'], number: num, answer: '3/4', unit: '', image: `2024/${id}.png`,
			});
			for (const name of [`images/saves-${num}`, `images/savesteam-${num}`, `2024/${id}`]) {
				fs.writeFileSync(path.join(dir, `${name}.png`), PNG);
			}
		}
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		fs.writeFileSync(path.join(dir, 'team.idx'), JSON.stringify({ problems: team }));
		fs.writeFileSync(path.join(dir, 'problems-2024.json'), JSON.stringify(mathcounts));
		oldConfig = global.Config;
		global.Config = { ...oldConfig, famatdata: dir, mathcountsdata: dir, logsdir: logs, nofswriting: false };
		TeamRaid.reloadBank();
		QuizAnswers.onSaved.push(onSaved);
	});
	after(() => {
		global.Config = oldConfig;
		TeamRaid.reloadBank();
		QuizAnswers.onSaved.splice(QuizAnswers.onSaved.indexOf(onSaved), 1);
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(() => {
		// left open by other tests
		for (const room of [...Rooms.rooms.values()]) if (room.battle) room.destroy();
		answers.length = 0;
		users = [];
		for (const file of fs.readdirSync(logs)) fs.rmSync(path.join(logs, file), { recursive: true });
		// answers go to logs/answers.jsonl whatever logsdir says: keep them out of it
		Config.nofswriting = true;
	});
	afterEach(() => {
		for (const room of [...Rooms.rooms.values()]) if (room.battle) room.destroy();
		logOut();
	});

	function logIn(...names) {
		for (const name of names) {
			const user = makeUser(name);
			user.sent = [];
			const [connection] = user.connections;
			for (const method of ['send', 'sendTo']) {
				const send = connection[method].bind(connection);
				connection[method] = (...args) => {
					user.sent.push(String(args[args.length - 1]));
					return send(...args);
				};
			}
			user.popup = text => user.sent.push(`popup: ${text}`);
			users.push(user);
			QuizGate.setLevel(user.id, 'famat');
		}
		return users;
	}
	function logOut() {
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
		users = [];
	}
	const got = (user, text) => user.sent.some(data => data.includes(text));
	function start(options) {
		const room = Rooms.createBattle({ players: users.map(user => ({ user, team: '' })), challengeType: 'challenge', ...options });
		roomid = room.roomid;
		return room.battle;
	}
	async function save() {
		Config.nofswriting = false;
		const count = await BattleSaves.saveAll();
		Config.nofswriting = true;
		return count;
	}
	async function load() {
		Config.nofswriting = false;
		const count = await BattleSaves.loadAll();
		Config.nofswriting = true;
		return count;
	}
	/** Everything in memory goes away: the players leave and the rooms close. */
	function shutDown() {
		const names = users.map(user => user.name);
		Rooms.get(roomid).destroy();
		assert(!Rooms.get(roomid));
		logOut();
		for (const name of names) {
			QuizGate.setLevel(toID(name), '10');
			QuizTime.setClock(toID(name), null);
			QuizGate.setYears(toID(name), null);
		}
		return names;
	}
	async function restart() {
		assert.equal(await save(), 1);
		shutDown();
		assert.equal(await load(), 1);
		assert.deepEqual(fs.readdirSync(logs), [], 'the file is used once');
		return Rooms.get(roomid).battle;
	}
	/** The players come back. */
	function reconnect(...names) {
		for (const user of logIn(...names).slice(-names.length)) {
			user.sent.length = 0;
			Rooms.global.rejoinGames(user);
		}
		return users;
	}
	const choose = (battle, user, choice) => battle.choose(user, `${choice}|${battle.playerTable[user.id].request.rqid}`);

	it('puts back a 1v1 with its questions, clocks and settings, and waits for both players', async () => {
		logIn('Saver One', 'Saver Two');
		QuizTime.setClock('saverone', { limit: 100 });
		QuizGate.setYears('saverone', [2010, 2015]);
		QuizMiss.setMiss('saverone', 'picked');
		let battle = start({ format: 'gen9randombattle' });
		await until(() => battle.turn === 1, 'turn 1');
		for (const user of users) choose(battle, user, 'move 1');
		battle.answer(users[0], 'A');
		await sleep(30);
		assert.equal(battle.p1.request.isWait, true);
		battle.p2.quiz.startAt -= 20000;
		battle.p2.quiz.endAt -= 20000;
		battle.timer.start(users[0]);
		battle.p1.secondsLeft = 77;
		const before = {
			log: [...battle.room.log.log], request: battle.p1.request, id: battle.p2.quiz.question.id, choice: battle.p2.quiz.choice,
			left: battle.p2.quiz.endAt - Date.now(), asked: [...battle.p1.quizAsked],
		};

		battle = await restart();
		assert(battle.frozen);
		assert.deepEqual(QuizGate.getYears('saverone'), [2010, 2015]);
		assert.equal(QuizMiss.getMiss('saverone'), 'picked');
		QuizMiss.setMiss('saverone', 'random');
		QuizGate.setYears('saverone', null);
		assert.deepEqual(battle.room.log.log.slice(0, before.log.length), before.log);
		assert.deepEqual(battle.p1.request, before.request);
		assert.deepEqual([...battle.p1.quizAsked], before.asked);
		assert.equal(battle.p1.quizLog[0].outcome, 'correct');
		assert.equal(battle.p1.secondsLeft, 77);
		assert.deepEqual(battle.p1.clock, { limit: 100 });
		assert.equal(QuizGate.getLevel('savertwo'), 'famat');

		const [one] = reconnect('Saver One');
		assert(battle.frozen, 'still waiting for the other player');
		assert(got(one, 'It goes on once Saver One, Saver Two are here'));
		assert(!got(one, '|request|'));
		await sleep(50);
		const [, two] = reconnect('Saver Two');
		assert(!battle.frozen);
		assert(got(one, '|request|') && got(one, `|sentchoice|${before.request.choice}`));
		assert(got(two, '|request|') && got(two, `|uhtml|quiz${battle.p2.quiz.rqid}|`));
		assert.equal(battle.p2.quiz.question.id, before.id);
		assert.equal(battle.p2.quiz.choice, before.choice);
		assert(Math.abs(battle.p2.quiz.endAt - Date.now() - before.left) < 500, 'the clock stood still');
		assert(battle.timer.timer && battle.timer.timerRequesters.has('saverone'));

		// p1's move was made before the restart, so this answer plays the turn
		answers.length = 0;
		battle.answer(two, 'B');
		await until(() => battle.turn === 2 || battle.p1.request.request.includes('forceSwitch') || battle.p2.request.request.includes('forceSwitch'), 'the next turn');
		assert.equal(battle.p2.quizLog[0].outcome, 'wrong');
		assert.equal(answers[0].result, 'wrong');
		assert(answers[0].moreTime, 'they had the restart to think about it');
	});

	it('goes on by itself when someone stays away, with at least 15 seconds on the clock', async () => {
		logIn('Saver One', 'Saver Two');
		let battle = start({ format: 'gen9randombattle' });
		await until(() => battle.turn === 1, 'turn 1');
		choose(battle, users[0], 'move 1');
		const spent = battle.p1.quiz.endAt - Date.now() - 2000;
		battle.p1.quiz.startAt -= spent;
		battle.p1.quiz.endAt -= spent;
		battle = await restart();
		BattleSaves.goOn(battle);
		assert(!battle.frozen);
		const left = battle.p1.quiz.endAt - Date.now();
		assert(left > 14000 && left <= 15000, `${left}`);
		assert(battle.p1.quiz.timeout && battle.p1.quiz.ticker);
	});

	it('keeps a ranked battle ranked, and Skills and custom rules what they are', async () => {
		logIn('Saver One', 'Saver Two');
		let battle = start({ format: 'gen9randombattle@@@Skills Mod', rated: 1234, challengeType: 'rated' });
		await until(() => battle.turn === 1, 'turn 1');
		choose(battle, users[0], 'move 1');
		const { skill } = battle.p1.quiz;
		assert(skill);
		battle = await restart();
		assert(battle.skills);
		assert.equal(battle.rated, 1234);
		assert.equal(battle.room.rated, 1234);
		assert.equal(battle.allowRenames, false);
		const [one, two] = reconnect('Saver One', 'Saver Two');
		assert.deepEqual(battle.p1.quiz.skill, skill);
		battle.answer(one, 'A');
		choose(battle, two, 'move 1');
		battle.answer(two, 'A');
		await until(() => battle.room.log.log.some(line => line.includes('|move|')), 'a move');

		const ranked = [];
		battle.updateLadder = async () => {};
		battle.saveRankedResult = score => ranked.push(score);
		battle.forfeit(two);
		await until(() => battle.ended, 'the end');
		assert.deepEqual(ranked, [1]);
	});

	it('puts back a Blitz battle with the time already used this turn', async () => {
		logIn('Saver One', 'Saver Two');
		let battle = start({ format: 'gen9mathcountsblitz' });
		await until(() => battle.turn === 1, 'turn 1');
		choose(battle, users[0], 'move 1');
		battle.p1.quiz.startAt -= 6000;
		battle.answer(users[0], '3/4');
		choose(battle, users[1], 'move 1');
		battle = await restart();
		assert(battle.blitz && battle.p1.quizTime.ms >= 6000);
		const [, two] = reconnect('Saver One', 'Saver Two');
		assert(battle.timer.timerRequesters.size, 'Blitz always has the timer');
		battle.answer(two, '3/4');
		await until(() => battle.p2.quizLog.length === 1 && battle.room.log.log.some(line => line.startsWith('|move|')), 'the turn');
	});

	it('puts back a battle against Mr. Commuting, who starts over with his problem', async () => {
		logIn('Saver One');
		const QuizBot = require('../../dist/server/quiz-bot');
		for (const signature of QuizBot.SIGNATURES) {
			const { team } = QuizBot.makeBotTeam('gen9randombattle', 40, signature);
			let battle = start({ format: 'gen9randombattle', quizBot: { difficulty: 'hard', team, signature } });
			await until(() => battle.turn === 1, 'turn 1');
			battle.quizBot.answered = 7;
			battle = await restart();
			assert.equal(battle.quizBot.signature, signature);
			assert.equal(battle.quizBot.answered, 7);
			assert(!battle.quizBot.thinking);
			const [user] = reconnect('Saver One');
			assert(!battle.frozen && battle.quizBot.thinking);
			choose(battle, user, 'move 1');
			battle.answer(user, 'A');
			battle.quizBot.stop();
			battle.quizBot.commit(battle.p2, battle.p2.request.rqid, null);
			await until(() => battle.room.log.log.some(line => line.startsWith('|move|')), 'the turn');
			Rooms.get(roomid).destroy();
			logOut();
			logIn('Saver One');
		}
	});

	const raid = (options = {}) => start({ format: TeamRaid.RANDOM_FORMAT_ID, ...options });
	async function raidTurn(battle) {
		await until(() => battle.players.every(p => p.request.request), 'team preview');
		for (const user of users) {
			if (battle.playerTable[user.id].request.request.includes('teamPreview')) choose(battle, user, 'team 1');
		}
		await until(() => battle.raid.round, 'a round');
	}

	it('puts back a raid in the middle of a round, with a teammate bot', async () => {
		logIn('Saver One', 'Saver Two');
		const RaidBots = require('../../dist/server/raid-bots');
		let battle = raid({ raidBots: [RaidBots.makeBotEntry('crackers')] });
		await raidTurn(battle);
		choose(battle, users[0], 'move 1');
		choose(battle, users[1], 'move 1');
		const key = { A: '1', B: '2', C: '3', D: '4' };
		battle.answer(users[0], key[battle.raid.round.open.get('p1').label]);
		const { q } = battle.raid.round;
		const label = battle.raid.round.open.get('p2').label;
		assert.equal(battle.raid.round.results.get('p1'), 'correct');
		assert.equal(battle.raid.round.speed.get('p1'), 2);

		battle = await restart();
		const { round } = battle.raid;
		assert.equal(round.q.id, q.id);
		assert.equal(round.speed.get('p1'), 2);
		assert.equal(battle.p3.raidBot, 'crackers');
		assert(battle.p4.isRaidBoss);
		const [, two] = reconnect('Saver One', 'Saver Two');
		assert(got(two, `|uhtml|raidq${round.num}|`));
		assert(round.ticker && round.timeout);
		battle.answer(two, key[label]);
		await until(() => battle.raid.round.meteor, 'Team Meteor');

		// and once more, in Team Meteor
		battle.answer(two, '4');
		assert.equal(battle.raid.round.meteor.answers.get('p2'), '4');
		battle = await restart();
		const meteor = battle.raid.round.meteor;
		assert.equal(meteor.answers.get('p2'), '4');
		const [one] = reconnect('Saver One', 'Saver Two');
		assert(got(one, `|uhtml|raidm${battle.raid.round.num}|`));
		battle.answer(one, '4');
		// not a move of the boss: it can flinch, or faint
		await until(() => battle.room.log.log.some(line => line.startsWith('|-message|Answer speed')), 'the turn');
		await until(() => battle.ended || battle.raid.round.num === 2 ||
			battle.players.some(p => p.request.request.includes('forceSwitch')), 'the next round');
		assert.equal(battle.raid.log(battle.p1).length, 2);
	});

	it('puts back a raid that is still waiting for its third player', async () => {
		logIn('Saver One', 'Saver Two');
		let battle = raid({ delayedStart: 'multi' });
		await sleep(50);
		assert(!battle.started);
		battle = await restart();
		assert(!battle.started);
		reconnect('Saver One', 'Saver Two');
		assert.equal(battle.addRaidBot('jimbot'), null);
		await raidTurn(battle);
		assert.equal(battle.raid.round.num, 1);
	});

	it('drops a battle that went differently, and tells its players once', async () => {
		logIn('Saver One', 'Saver Two');
		const battle = start({ format: 'gen9randombattle' });
		await until(() => battle.turn === 1, 'turn 1');
		assert.equal(await save(), 1);
		shutDown();
		const file = path.join(logs, 'saved-battles.jsonl');
		const [header, saved] = fs.readFileSync(file, 'utf8').split('\n');
		// as if an update had changed the speed of something in it
		const changed = JSON.parse(saved);
		changed.snapshot.fingerprint = changed.snapshot.fingerprint.replace(/"maxhp"|\d{3}/, '1');
		fs.writeFileSync(file, `${header}\n${JSON.stringify(changed)}\n`);
		assert.equal(await load(), 0);
		assert(!Rooms.get(roomid));
		const [one] = reconnect('Saver One');
		assert(got(one, `couldn't be brought back: an update changed something that happened in it.`));
		one.sent.length = 0;
		Rooms.global.rejoinGames(one);
		assert(!got(one, 'popup'));
		reconnect('Saver Two');
	});

	it('survives files that make no sense, and one bad battle doesn\'t take the others with it', async () => {
		logIn('Saver One', 'Saver Two');
		const battle = start({ format: 'gen9randombattle' });
		await until(() => battle.turn === 1, 'turn 1');
		assert.equal(await save(), 1);
		shutDown();
		const file = path.join(logs, 'saved-battles.jsonl');
		const good = fs.readFileSync(file, 'utf8');
		const [header, saved] = good.split('\n');
		const broken = change => {
			const copy = JSON.parse(saved);
			copy.roomid = 'battle-gen9randombattle-99999';
			copy.players = ['savernone'];
			change(copy);
			return JSON.stringify(copy);
		};
		const lockdown = Rooms.global.lockdown;
		fs.writeFileSync(file, [
			header, '{', 'null', '[]', '{"roomid":"battle-x-1","players":["savernone"]}',
			broken(copy => { copy.snapshot.inputLog = ['>start {']; }),
			broken(copy => { copy.snapshot.inputLog = copy.snapshot.inputLog.slice(0, 2); }),
			broken(copy => { copy.snapshot.choices = { p1: 'move 9' }; }),
			broken(copy => { copy.options.format = 'gen9nothing'; }),
			broken(copy => { copy.state = {}; }),
			broken(copy => { copy.state.players.pop(); }),
			saved,
		].join('\n'));
		const { warn } = global.Monitor;
		global.Monitor.warn = () => {};
		try {
			assert.equal(await load(), 1);
			assert(!Rooms.get('battle-gen9randombattle-99999'));
			assert(Rooms.get(roomid));
			assert.equal(Rooms.global.lockdown, lockdown);
			Rooms.get(roomid).destroy();
			for (const text of ['', '\n', 'nonsense', '{"savedAt":1}', header, saved]) {
				fs.writeFileSync(file, text);
				assert.equal(await load(), 0);
			}
		} finally {
			global.Monitor.warn = warn;
		}
	});

	it('gives up on battles that are too old, or that the last start stopped on', async () => {
		logIn('Saver One', 'Saver Two');
		const battle = start({ format: 'gen9randombattle' });
		await until(() => battle.turn === 1, 'turn 1');
		assert.equal(await save(), 1);
		shutDown();
		const file = path.join(logs, 'saved-battles.jsonl');
		const [, saved] = fs.readFileSync(file, 'utf8').split('\n');
		fs.writeFileSync(file, `${JSON.stringify({ version: 1, savedAt: Date.now() - BattleSaves.MAX_DOWN_MS - 1000 })}\n${saved}\n`);
		assert.equal(await load(), 0);
		assert(got(reconnect('Saver One')[0], 'the server was down for too long'));

		fs.writeFileSync(path.join(logs, 'saved-battles.loading.jsonl'), `{"version":1,"savedAt":1}\n${saved}\n`);
		assert.equal(await load(), 0);
		assert.deepEqual(fs.readdirSync(logs), ['saved-battles.failed.jsonl']);
		assert(got(reconnect('Saver Two')[1], 'the server stopped again'));
	});

	it('tells players of a best-of set that it is gone', async () => {
		logIn('Saver One', 'Saver Two');
		const room = Rooms.createBattle({
			format: 'gen9randombattle@@@Best of = 3', players: users.map(user => ({ user, team: '' })), challengeType: 'challenge',
		});
		await sleep(50);
		roomid = [...Rooms.rooms.values()].find(r => r.parent === room).roomid;
		assert.equal(await save(), 0);
		Rooms.get(roomid).destroy();
		room.destroy();
		logOut();
		assert.equal(await load(), 0);
		assert(got(reconnect('Saver One')[0], `best-of sets can't be saved`));
		reconnect('Saver Two');
	});

	it('plays a Dynamaxed Pokemon that Terastallizes again (Mr. Commuting\'s Orbeetle in Gen 9)', async () => {
		const QuizBot = require('../../dist/server/quiz-bot');
		const signature = QuizBot.SIGNATURES.find(sig => sig.species.startsWith('Orbeetle'));
		const { team } = QuizBot.makeBotTeam('gen9randombattle', 40, signature);
		// Orbeetle leads, so there's no turn first in which it could faint
		const mons = Teams.unpack(team).sort((a, b) => +b.species.startsWith('Orbeetle') - +a.species.startsWith('Orbeetle'));
		const info = { species: 'orbeetle', power: 'dynamax', stats: signature.stats };
		const stream = new BattleStream({ keepAlive: true });
		await stream.write(`>start {"formatid":"gen9randombattle"}\n>player p1 {"name":"A"}\n` +
			`>player p2 {"name":"B","team":${JSON.stringify(Teams.pack(mons))}}\n>quizbotsig p2 ${JSON.stringify(info)}`);
		const { p2 } = stream.battle;
		assert(p2.pokemon[0].species.id.startsWith('orbeetle'));
		p2.pokemon[0].addVolatile('dynamax');
		assert(stream.battle.choose('p2', 'move 1 terastallize'), p2.choice.error);
		assert(p2.choice.actions[0].maxMove);
		assert(/^move \w+ terastallize$/.test(p2.getChoice()), p2.getChoice());
	});

	it('plays on exactly as it would have, in every kind of format', async () => {
		const formats = ['gen9randombattle', 'gen9randomdoublesbattle', 'gen1randombattle', 'gen7randombattle', 'gen8randombattle', 'gen9mathcountsblitz', 'gen9amcrandomskills'];
		for (const format of formats) {
			const read = stream => {
				const lines = stream.buf.join('\n').split('\n').filter(line => !line.startsWith('|t:|'));
				stream.buf = [];
				return lines.filter(line => line && !line.startsWith('requesteddata'));
			};
			const old = new BattleStream({ keepAlive: true });
			// the players' seeds pick their teams, so these are the same battles every time
			await old.write(`>start {"formatid":"${format}","seed":"gen5,0001000200030004"}\n` +
				`>player p1 {"name":"A","seed":"gen5,0001000200030005"}\n>player p2 {"name":"B","seed":"gen5,0001000200030006"}`);
			const choices = ['>p1 default', '>p2 default'];
			for (let i = 0; i < 8; i++) {
				await old.write(i % 3 ? choices.join('\n') : `>quizresult p1 wrong atk\n${choices.join('\n')}`);
			}
			await old.write('>p1 default');
			assert(!old.battle.ended, `${format} should still be going, or there's nothing to bring back`);
			old.buf = [];
			await old.write('>requestsnapshot');
			const snapshot = old.buf.pop().slice('requesteddata\n'.length);
			const back = new BattleStream({ keepAlive: true });
			await back.write(`>restore ${snapshot}`);
			assert.deepEqual(back.buf, ['requesteddata\n'], `${format} says nothing twice`);
			back.buf = [];
			for (let i = 0; i < 5; i++) {
				for (const stream of [old, back]) await stream.write(i ? choices.join('\n') : '>p2 default');
				assert.deepEqual(read(back), read(old), format);
			}
		}
	});

	it('plays the second turn of a move like Solar Beam again in doubles', async () => {
		const stream = new BattleStream({ keepAlive: true });
		const team = Teams.pack(['Venusaur', 'Blissey'].map(species => ({ species, ability: 'noability', moves: ['solarbeam', 'softboiled'], level: 100 })));
		await stream.write(`>start {"formatid":"gen9doublescustomgame"}\n>player p1 {"name":"A","team":"${team}"}\n` +
			`>player p2 {"name":"B","team":"${team}"}\n>p1 team 12\n>p2 team 12`);
		await stream.write('>p1 move solarbeam +1, move softboiled\n>p2 move softboiled, move softboiled');
		assert.equal(stream.battle.turn, 2);
		// what the client sends: the request has only that move, and no target to pick
		await stream.write('>p1 move 1, move softboiled\n>p2 move softboiled, move softboiled');
		assert.equal(stream.battle.turn, 3);
		assert(stream.battle.inputLog.includes('>p1 move solarbeam, move softboiled'));
		stream.buf = [];
		await stream.write('>requestsnapshot');
		const snapshot = stream.buf.pop().slice('requesteddata\n'.length);
		const back = new BattleStream({ keepAlive: true });
		await back.write(`>restore ${snapshot}`);
		assert.deepEqual(back.buf, ['requesteddata\n']);
	});
});
