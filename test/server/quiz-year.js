'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('Quiz gate: competition year', () => {
	const ID = 'yeartester';
	let QuizGate = null;
	let dir = null;
	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quizyear-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = [];
		for (const [division, years] of [['Algebra II', [2010, 2011, 2015]], ['Calculus', [2019]]]) {
			for (const year of years) {
				for (let num = 1; num <= 3; num++) {
					problems.push({
						id: `famat-${division[0]}-${year}-${num}`, contest: 'famat', level: 0, division, round: 'State', host: 'FAMAT',
						exam: `${year} State`, year, num, of: 30, ans: 'A', sol: '',
					});
				}
			}
		}
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		global.Config = { ...global.Config, famatdata: dir };
		QuizGate = require('../../dist/server/quiz-gate');
	});
	beforeEach(() => {
		QuizGate.setLevel(ID, 'famat');
		QuizGate.setFamat(ID, { division: 'Algebra II', test: '' });
		QuizGate.setYears(ID, null);
	});
	after(() => {
		QuizGate.setYears(ID, null);
		delete global.Config.famatdata;
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it('parses a year, a range and "any"', () => {
		assert.deepEqual(QuizGate.parseYears('2015'), [2015, 2015]);
		assert.deepEqual(QuizGate.parseYears('2010-2015'), [2010, 2015]);
		assert.deepEqual(QuizGate.parseYears(' 2010 to 15 '), [2010, 2015]);
		assert.deepEqual(QuizGate.parseYears('2015 – 2010'), [2010, 2015]);
		assert.equal(QuizGate.parseYears('any'), null);
		for (const bad of ['', '15', 'soon', '2010-', '20155']) assert.equal(QuizGate.parseYears(bad), undefined, bad);
	});

	it('narrows the set the player already has', () => {
		assert.equal(QuizGate.questionCount('famat', ID), 9);
		QuizGate.setYears(ID, [2010, 2011]);
		assert.equal(QuizGate.questionCount('famat', ID), 6);
		assert.equal(QuizGate.questionCount('famat', 'someoneelse'), 12);
		const asked = new Set();
		for (let i = 0; i < 6; i++) assert([2010, 2011].includes(QuizGate.pickQuestion(ID, asked).year));
		assert.equal(asked.size, 6);
	});

	it('goes on to other years after the last one, and repeats only when there are none left', () => {
		QuizGate.setYears(ID, [2015, 2015]);
		for (const easy of [false, true]) {
			const asked = new Set();
			const years = [];
			for (let i = 0; i < 10; i++) years.push(QuizGate.pickQuestion(ID, asked, Math.random, easy).year);
			assert(years.slice(0, 3).every(year => year === 2015));
			assert(years.slice(3, 9).every(year => year !== 2015));
			assert.equal(years[9], 2015);
		}
	});

	it('uses any year for a set with none from those years', () => {
		QuizGate.setYears(ID, [2010, 2011]);
		QuizGate.setFamat(ID, { division: 'Calculus' });
		assert.equal(QuizGate.questionCount('famat', ID), 3);
		assert.equal(QuizGate.pickQuestion(ID, new Set()).year, 2019);
		assert(QuizGate.levelName('famat', ID).endsWith(', any year (it has none from 2010-2011)'));
	});

	it('/quizyear sets, shows and clears it, and refuses a year with no problems', async () => {
		const { makeUser } = require('../users-utils');
		const user = makeUser('Year Tester');
		const Chat = require('../../dist/server/chat').Chat;
		Chat.loadPlugins();
		QuizGate.setLevel(user.id, 'famat');
		QuizGate.setFamat(user.id, { division: 'Algebra II', test: '' });
		const run = async message => {
			const replies = [];
			const context = new Chat.CommandContext({ message, room: null, user, connection: user.connections[0] });
			context.sendReply = text => { replies.push(text); };
			context.errorReply = text => { replies.push(text); };
			await context.parse();
			return replies.join('\n');
		};
		try {
			assert((await run('/quizyear 2010-2011')).includes('any test), 2010-2011 (6 problems).'));
			assert.deepEqual(QuizGate.getYears(user.id), [2010, 2011]);
			assert((await run('/quizyear 1901')).includes('Years it has: 2010-2011, 2015.'));
			assert.deepEqual(QuizGate.getYears(user.id), [2010, 2011]);
			assert((await run('/quizyear')).includes('Years it has: 2010-2011, 2015.'));
			assert((await run('/quizyear any')).includes('any test), any year.'));
			assert.equal(QuizGate.getYears(user.id), null);
		} finally {
			QuizGate.setYears(user.id, null);
			user.destroy();
		}
	});
});
