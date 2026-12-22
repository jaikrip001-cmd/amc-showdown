'use strict';

const assert = require('assert').strict;

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Quiz answers: too fast and guessing', () => {
	let Answers, n;
	before(() => {
		Answers = require('../../dist/server/quiz-answers');
	});
	beforeEach(() => {
		n = 0;
	});
	const answer = (right, ms, more = {}) => ({
		time: 0, userid: 'rk', qid: `q${++n}`, picked: 'A', result: right ? 'right' : 'wrong', ms, readMs: 4000, mode: '1v1',
		...more,
	});

	it('gives longer questions more reading time, within limits', () => {
		assert.equal(Answers.readMs(0), 3000);
		assert.equal(Answers.readMs(15000), 5000);
		assert.equal(Answers.readMs(500000), 8000);
	});

	it('leaves out answers that are too fast, right or wrong, but not a fast skip', () => {
		const checker = new Answers.AnswerChecker();
		assert.equal(checker.add(answer(true, 3999)).excluded, 'too fast');
		assert.equal(checker.add(answer(false, 1000)).excluded, 'too fast');
		assert.equal(checker.add(answer(true, 4000)).excluded, '');
		const skip = checker.add(answer(false, 1000, { result: 'skip', picked: '' }));
		assert.equal(skip.tooFast, false);
		assert.equal(skip.excluded, '');
	});

	it('only counts the first time a player sees a question or part', () => {
		const checker = new Answers.AnswerChecker();
		assert.equal(checker.add(answer(false, 9000, { qid: 'x', result: 'unanswered' })).excluded, 'unanswered');
		assert.equal(checker.add(answer(true, 9000, { qid: 'x' })).excluded, 'seen before');
		assert.equal(checker.add(answer(true, 9000, { qid: 'x', userid: 'friend' })).excluded, '');
		assert.equal(checker.add(answer(true, 9000, { qid: 't', part: 'A', mode: 'raid' })).excluded, '');
		assert.equal(checker.add(answer(true, 9000, { qid: 't', part: 'B', mode: 'raid' })).excluded, '');
	});

	it('leaves out everything from a guessing player until their quick answers improve', () => {
		const checker = new Answers.AnswerChecker();
		for (let i = 0; i < 11; i++) checker.add(answer(i % 5 === 0, 5000));
		assert.equal(checker.isGuessing('rk'), false, 'too few quick answers to tell');
		for (let i = 0; i < 4; i++) checker.add(answer(false, 5000));
		assert.equal(checker.isGuessing('rk'), true);
		assert.equal(checker.add(answer(true, 60000)).excluded, 'guessing');
		assert.equal(checker.isGuessing('friend'), false);
		for (let i = 0; i < 10; i++) checker.add(answer(true, 5000));
		assert.equal(checker.isGuessing('rk'), false);
		assert.equal(checker.add(answer(false, 60000)).excluded, '');
	});

	it('clears a player who slows down', () => {
		const checker = new Answers.AnswerChecker();
		for (let i = 0; i < 12; i++) checker.add(answer(false, 5000));
		assert.equal(checker.isGuessing('rk'), true);
		for (let i = 0; i < 29; i++) checker.add(answer(false, 60000));
		assert.equal(checker.isGuessing('rk'), false);
	});

	it('does not take a fast strong player, a slow weak one, or raid answers for guessing', () => {
		for (const [right, ms, mode] of [[true, 5000, '1v1'], [false, 60000, '1v1'], [false, 5000, 'raid']]) {
			const checker = new Answers.AnswerChecker();
			for (let i = 0; i < 50; i++) checker.add(answer(right, ms, { mode }));
			assert.equal(checker.isGuessing('rk'), false, `${right} ${ms} ${mode}`);
		}
	});

	it('skips broken lines in the file', () => {
		const good = JSON.stringify(answer(true, 5000));
		assert.equal(Answers.parseAnswers(`${good}\n{"time":1,"us\nnull\n\n${good}\n`).length, 2);
	});
});

describe('Quiz answers: saving from a battle', () => {
	const team = 'Weavile||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||';
	const question = { id: 'save-test-1', level: 10, exam: 'Test AMC 10', year: 2020, num: 1, ans: 'A', sol: '' };
	let users, room, battle, saved, FSPath, appendSync;

	beforeEach(async () => {
		saved = [];
		FSPath = Object.getPrototypeOf(require('../../dist/lib').FS('logs'));
		appendSync = FSPath.appendSync;
		FSPath.appendSync = function (data) {
			if (this.path.endsWith('answers.jsonl')) saved.push(JSON.parse(data));
		};
		users = [makeUser('Saver 1'), makeUser('Saver 2')];
		room = Rooms.createBattle({
			format: 'gen9customgame', players: users.map(user => ({ user, team })), challengeType: 'challenge',
		});
		battle = room.battle;
		await sleep(50);
		for (const user of users) battle.choose(user, 'team 1');
		await sleep(50);
		battle.p1.quiz = {
			choice: 'move 2', rqid: battle.p1.request.rqid, question, timeout: null, startAt: Date.now() - 12000,
			userid: users[0].id,
		};
	});
	afterEach(() => {
		FSPath.appendSync = appendSync;
		room?.destroy();
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});

	for (const [what, act, picked, result] of [
		['a right answer', () => battle.answer(users[0], 'A'), 'A', 'right'],
		['a wrong answer', () => battle.answer(users[0], 'B'), 'B', 'wrong'],
		['a skip', () => battle.answer(users[0], 'skip'), '', 'skip'],
		['a timeout', () => battle.quizTimeout(battle.p1), '', 'timeout'],
		['a forfeit with the question open', () => battle.forfeit(users[0]), '', 'unanswered'],
	]) {
		it(`saves ${what} once, with the time it took`, async () => {
			act();
			await sleep(50);
			assert.equal(saved.length, 1);
			const { userid, qid, mode, ms } = saved[0];
			assert.deepEqual({ userid, qid, mode }, { userid: 'saver1', qid: 'save-test-1', mode: '1v1' });
			assert.equal(saved[0].picked, picked);
			assert.equal(saved[0].result, result);
			assert(ms >= 12000 && ms < 14000, `${ms}`);
		});
	}
});
