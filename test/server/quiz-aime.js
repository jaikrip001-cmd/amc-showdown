'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('AIME', () => {
	let QuizGate, QuizAnswers, QuizBot, History, dir, old;

	before(() => {
		QuizGate = require('../../dist/server/quiz-gate');
		QuizAnswers = require('../../dist/server/quiz-answers');
		QuizBot = require('../../dist/server/quiz-bot');
		History = require('../../dist/server/quiz-history');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-aime-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const entry = (id, exam, num, ans, more = {}) => {
			fs.writeFileSync(path.join(dir, 'images', `${id}.png`), Buffer.from([137, 80, 78, 71]));
			return { id, contest: 'aime', exam, year: 2022, num, ans, sol: `https://artofproblemsolving.com/wiki/${id}`, ...more };
		};
		const problems = [];
		for (let n = 1; n <= 15; n++) {
			const more = n === 8 ? { accept: ['81'] } : {};
			problems.push(entry(`aime2-2022-${String(n).padStart(2, '0')}`, '2022 AIME II', n, n === 8 ? '80' : '42', more));
		}
		problems.push(entry('aime-1983-01', '1983 AIME', 1, '60'));
		problems.push(entry('aime3-2022-01', 'no such test', 1, '1'), entry('aime1-2022-01', 'bad answer', 1, '3/4'));
		problems.push({ ...problems[0], id: 'aime1-2022-02' }); // no picture
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		old = Config.aimedata;
		Config.aimedata = dir;
	});
	after(() => {
		if (old === undefined) delete Config.aimedata;
		else Config.aimedata = old;
		fs.rmSync(dir, { recursive: true, force: true });
	});

	const q = n => QuizGate.findQuestion(`aime2-2022-${String(n).padStart(2, '0')}`);

	it('loads every usable problem, but only uses #1 to #5 in battles', () => {
		assert.equal(QuizGate.aimeBank().length, 16);
		assert.equal(QuizGate.questionCount('aime'), 6);
		QuizGate.setLevel('aimer', 'aime');
		for (let i = 0; i < 40; i++) {
			const picked = QuizGate.pickQuestion('aimer', new Set());
			assert(picked.contest === 'aime' && picked.num <= 5);
		}
		QuizGate.setLevel('aimer', '10');
		assert.equal(q(15).num, 15);
		assert.equal(QuizGate.findQuestion('aime1-2022-02'), null);
		assert.equal(QuizGate.parseLevel('AIME'), 'aime');
	});
	it('stays out of every other level', () => {
		for (const level of ['8', '10', '12', 'mix', 'famat', 'target']) {
			QuizGate.setLevel('aimer', level);
			for (let i = 0; i < 10; i++) {
				let picked = null;
				try {
					picked = QuizGate.pickQuestion('aimer', new Set());
				} catch {} // no data for this level here
				assert.notEqual(picked?.contest, 'aime');
			}
		}
		QuizGate.setLevel('aimer', '10');
	});
	it('gives 3 minutes for #1 up to 4 minutes for #5', () => {
		assert.deepEqual([1, 3, 5].map(n => QuizGate.secondsFor(q(n))), [180, 210, 240]);
	});
	it('gets harder through the test, for the bot too', () => {
		assert.deepEqual([1, 3, 6, 9, 12, 15].map(n => q(n).difficulty), [15, 25, 35, 45, 55, 65]);
		assert(QuizBot.correctChance('normal', q(1)) < 0.65);
		assert(QuizBot.correctChance('normal', q(1)) > QuizBot.correctChance('normal', q(5)));
	});
	it('grades whole numbers, with leading zeros and second answers', () => {
		const grade = (n, text) => QuizGate.gradeTyped(q(n), text).result;
		assert.deepEqual(['42', '042', '43', ''].map(text => grade(1, text)), ['right', 'right', 'wrong', 'blank']);
		assert.deepEqual(['80', '81', '82'].map(text => grade(8, text)), ['right', 'right', 'wrong']);
	});
	it('leaves its typed answers out of the check for guessing A-E', () => {
		const checker = new QuizAnswers.AnswerChecker();
		for (let i = 0; i < 20; i++) {
			checker.add({ time: i, userid: 'x', qid: `aime1-2020-${i}`, picked: '1', result: 'wrong', ms: 5000, readMs: 3000, mode: '1v1' });
		}
		assert(!checker.isGuessing('x'));
	});

	describe('in a battle', () => {
		let users, room, battle, sent;
		beforeEach(async () => {
			users = [makeUser('Aime 1'), makeUser('Aime 2')];
			for (const user of users) QuizGate.setLevel(user.id, 'aime');
			room = Rooms.createBattle({
				format: 'gen9randombattle', players: users.map(user => ({ user, team: '' })), challengeType: 'challenge',
			});
			battle = room.battle;
			await sleep(100);
			sent = [];
			const send = battle.p1.sendRoom.bind(battle.p1);
			battle.p1.sendRoom = data => {
				sent.push(data);
				send(data);
			};
		});
		afterEach(() => {
			for (const player of battle.players) battle.clearQuiz(player);
			room.destroy();
			for (const user of users) {
				QuizGate.setLevel(user.id, '10');
				user.disconnectAll();
				user.destroy();
			}
		});

		it('takes a typed answer and gives the full time, even with the battle timer low', () => {
			battle.p1.turnSecondsLeft = 5;
			battle.choose(users[0], 'move 1');
			const quiz = battle.p1.quiz;
			assert.equal(quiz.question.contest, 'aime');
			assert(quiz.total >= 180 && quiz.total <= 240);
			assert(battle.p1.turnSecondsLeft >= quiz.total);
			assert(sent.some(data => data.includes('whole number from 0 to 999')));
			battle.answer(users[0], `0${quiz.question.ans} ${quiz.question.id}`);
			assert.equal(battle.p1.quizLog[0].outcome, 'correct');
			assert.equal(battle.p1.request.choice, 'move 1');
		});
		it('ignores an answer meant for an older question', () => {
			battle.choose(users[0], 'move 1');
			const quiz = battle.p1.quiz;
			battle.answer(users[0], `${quiz.question.ans} aime2-2022-15`);
			assert.equal(battle.p1.quiz, quiz);
		});
	});

	describe('in Study mode', () => {
		let user, connection, sent;
		beforeEach(() => {
			user = makeUser('Aime Studier');
			connection = user.connections[0];
			connection.send = data => sent.push(data);
		});
		afterEach(async () => {
			await run('/mystats stopstudy');
			user.disconnectAll();
			user.destroy();
		});
		const run = async text => {
			sent = [];
			await Chat.parse(text, null, user, connection);
			await sleep(5);
			return sent.join('\n');
		};
		const current = page => /\/mystats giveup (\S+?)"/.exec(page)[1];

		it('has every problem, new or missed, until it\'s right', async () => {
			const menu = await run('/study');
			assert(menu.includes('no missed questions'));
			for (const name of ['All AIME</b><br /><small>16 left', 'AIME #1-5</b><br /><small>6 left', 'AIME #6-10</b><br /><small>5 left', 'AIME #11-15</b><br /><small>5 left']) assert(menu.includes(name), name);

			let page = await run('/study aimehard');
			let key = current(page);
			assert.match(key, /^aime2-2022-1[1-5]:$/);
			page = await run(`/mystats answer ${key} 41`);
			assert(page.includes('Not quite.') && page.replaceAll('&#x2f;', '/').includes(`https://artofproblemsolving.com/wiki/${key.slice(0, -1)}`));
			page = await run('/mystats stopstudy');
			assert(page.includes('AIME (1)'), 'on the Missed list');
			assert(page.includes('AIME #11-15</b><br /><small>5 left'), 'still there to practice');

			page = await run('/study aimehard');
			key = current(page);
			assert((await run(`/mystats answer ${key} 042`)).includes('Correct!'));
			assert((await run('/mystats stopstudy')).includes('AIME #11-15</b><br /><small>4 left'));
			assert.equal(History.totals(History.historyOf(user.id)).all.count, 0, 'not counted with battles');
		});
		it('starts all of them with /study aime', async () => {
			assert((await run('/study aime')).includes('All AIME'));
		});
	});
});
