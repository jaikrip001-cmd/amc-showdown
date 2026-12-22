'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Quiz gate: an easy question before switching', () => {
	const mon = (name, moves) => `${name}||leftovers||${moves}|Jolly|,252,,,4,252|||||`;
	const team = [mon('Weavile', 'swordsdance,uturn,explosion'), mon('Blissey', 'softboiled'), mon('Snorlax', 'rest')].join(']');
	let QuizGate, dir, oldData, users, room, battle;

	before(() => {
		QuizGate = require('../../dist/server/quiz-gate');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-switch-'));
		fs.mkdirSync(path.join(dir, 'images'));
		// two AMC 10-style tests of 25 as FAMAT problems, so the AMC bank other tests may have loaded isn't touched
		const problems = [];
		for (const test of ['February Regional', 'March Regional']) {
			for (let num = 1; num <= 25; num++) {
				problems.push({
					id: `famat-sw-${test.slice(0, 3).toLowerCase()}-${num}`, contest: 'famat', level: 0, division: 'Algebra I',
					round: test, host: 'FAMAT', exam: `2019 ${test} Algebra I`, year: 2019, num, of: 25, ans: 'A', sol: '',
				});
			}
		}
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		oldData = Config.famatdata;
		Config.famatdata = dir;
	});
	after(() => {
		if (oldData === undefined) delete Config.famatdata;
		else Config.famatdata = oldData;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(async () => {
		users = [makeUser('Switcher 1'), makeUser('Switcher 2')];
		for (const user of users) {
			QuizGate.setLevel(user.id, 'famat');
			QuizGate.setFamat(user.id, { division: '', test: '' });
		}
		room = Rooms.createBattle({
			format: 'gen9customgame', players: users.map(user => ({ user, team })), challengeType: 'challenge',
		});
		battle = room.battle;
		await sleep(50);
		for (const user of users) battle.choose(user, 'team 123');
		await sleep(50);
		assert.equal(battle.turn, 1);
	});
	afterEach(() => {
		for (const player of battle.players) battle.clearQuiz(player);
		room?.destroy();
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});

	const log = () => room.log.log.join('\n');
	/** p2 uses its first move, answering right */
	const foeMoves = async () => {
		battle.choose(users[1], 'move 1');
		battle.answer(users[1], 'A');
		await sleep(100);
	};

	it('tells switches from moves', () => {
		for (const c of ['switch 2', 'switch Blissey', 'switch 3, pass', 'switch 3, switch 4']) assert(QuizGate.choiceIsSwitch(c), c);
		for (const c of ['move 1', 'move 1, switch 3', 'pass', 'switch 2, default', 'default']) assert(!QuizGate.choiceIsSwitch(c), c);
	});

	it('picks from the easiest fifth, by difficulty and then place on the test', () => {
		const q = (id, num, difficulty) => ({ id, num, difficulty, level: 10, ans: 'A' });
		const pool = Array.from({ length: 100 }, (_, i) => q(`r${i}`, 25, 50 - i / 4));
		pool.push(...Array.from({ length: 25 }, (_, i) => q(`u${i}`, i + 1)));
		const easy = QuizGate.easyQuestions(pool);
		assert.equal(easy.length, 25);
		assert(easy.every(e => e.difficulty <= 50 - 75 / 4));
		assert.deepEqual(QuizGate.easyQuestions(pool.slice(100)).map(e => e.num), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
		// unrated data: both tests' first 5; a 11th pick starts over without forgetting the harder ones already asked
		const asked = new Set(['famat-sw-feb-20']);
		for (let i = 0; i < 11; i++) assert(QuizGate.pickQuestion(users[0].id, asked, Math.random, true).num <= 5);
		assert(asked.has('famat-sw-feb-20'));
	});

	it('switches after a right answer', async () => {
		battle.choose(users[0], 'switch 2');
		const quiz = battle.p1.quiz;
		assert(quiz.forSwitch);
		assert(quiz.question.num <= 5);
		assert.equal(battle.p1.request.isWait, false);
		battle.answer(users[0], 'A');
		assert.equal(battle.p1.request.choice, 'switch 2');
		await foeMoves();
		assert.equal(battle.turn, 2);
		assert.match(log(), /\|switch\|p1a: Blissey/);
	});

	for (const [label, answer] of [['wrong', 'B'], ['skipped', 'skip']]) {
		it(`stays in with a locked random move and no boost after a ${label} answer`, async () => {
			battle.choose(users[0], 'switch 2');
			battle.answer(users[0], answer);
			assert.match(battle.p1.request.choice, /^move /);
			assert.equal(battle.p1.request.isWait, 'cantUndo');
			battle.choose(users[1], 'switch 3');
			battle.answer(users[1], 'A');
			await sleep(100);
			assert.match(log(), /Switcher 1 .*A random move was used/);
			assert.doesNotMatch(log(), /\|switch\|p1a: Blissey[^]*\|turn\|2|gets \+1/);
		});
	}

	it('can\'t trade the easy question for a move, but can change who comes in', () => {
		battle.choose(users[0], 'switch 2');
		const question = battle.p1.quiz.question;
		battle.choose(users[0], 'move 1');
		assert.equal(battle.p1.quiz.choice, 'switch 2');
		battle.choose(users[0], 'switch 3');
		assert.equal(battle.p1.quiz.choice, 'switch 3');
		assert.equal(battle.p1.quiz.question, question);
	});

	it('can\'t dodge a move\'s question by switching', () => {
		battle.choose(users[0], 'move 1');
		battle.choose(users[0], 'switch 2');
		assert.equal(battle.p1.request.isWait, false);
		assert(battle.p1.quiz && !battle.p1.quiz.forSwitch);
		battle.answer(users[0], 'A');
		assert.equal(battle.p1.request.choice, 'switch 2');
	});

	it('leaves the switch from U-turn free', async () => {
		battle.choose(users[0], 'move 2');
		battle.answer(users[0], 'A');
		await foeMoves();
		assert.match(battle.p1.request.request, /"forceSwitch"/);
		battle.choose(users[0], 'switch 2');
		assert.equal(battle.p1.quiz, null);
		await sleep(100);
		assert.equal(battle.turn, 2);
		assert.match(log(), /\|switch\|p1a: Blissey/);
	});

	it('leaves replacing a fainted Pokemon free', async () => {
		battle.choose(users[0], 'move 3');
		battle.answer(users[0], 'A');
		await foeMoves();
		assert.match(log(), /\|faint\|p1a: Weavile/);
		assert.match(battle.p1.request.request, /"forceSwitch"/);
		battle.choose(users[0], 'switch 2');
		battle.choose(users[1], 'switch 3'); // Explosion took the foe down too
		assert.equal(battle.p1.quiz, null);
		assert.equal(battle.p2.quiz, null);
		await sleep(100);
		assert.match(log(), /\|switch\|p1a: Blissey/);
	});
});
