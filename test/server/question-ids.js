'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('Question IDs', () => {
	let QuizGate = null;
	let dir = null;
	const row = (id, exam, num, ans = 'C') => ({ id, level: 10, exam, year: Number(exam.slice(0, 4)), num, ans, sol: '' });
	before(() => {
		QuizGate = require('../../dist/server/quiz-gate');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'question-ids-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = [
			row('10-2020AMC10A-05', '2020 AMC 10A', 5),
			row('10-2020AMC10A-05b', '2020 AMC 10A', 5),
			row('10-Mystery-01', '2020 Mystery Exam', 1),
			{ ...row('famat-theta-t1-01', '2019 February Regional (FAMAT) Theta Individual', 1), contest: 'famat' },
		];
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), p.id);
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
	});
	after(() => fs.rmSync(dir, { recursive: true, force: true }));

	it('come from the exam and number', () => {
		const ids = [
			['2020 AMC 10A', 5, 'd14-amc10a-2020-05'], ['2021 AMC 12B', 17, 'd31-amc12b-2021-17'],
			['2021 Spring AMC 12B', 17, 'd31-amc12b-2021-17'], ['2021 Fall AMC 12B', 17, 'd31-amc12b-2021f-17'],
			['2000 AMC 12', 3, 'd12-amc12-2000-03'], ['2002 AMC 10P', 25, 'd40-amc10p-2002-25'],
			['1999 AMC 8', 1, 'd10-amc8-1999-01'], ['1988 AJHSME', 12, 'd15-amc8-1988-12'],
			['2020 Mystery Exam', 1, null], ['2020 AMC 10A', 26, null],
		];
		for (const [exam, num, id] of ids) assert.equal(QuizGate.questionId(exam, num), id, `${exam} #${num}`);
	});

	it('start with a difficulty that never drops along a test, and is the same as when IDs were first given out', () => {
		const expected = { 8: [10, 14, 15, 21, 25], 10: [10, 20, 21, 25, 40], 12: [10, 20, 23, 35, 50] };
		for (const [level, want] of Object.entries(expected)) {
			const all = Array.from({ length: 25 }, (_, i) =>
				Number(QuizGate.questionId(`2020 AMC ${level}`, i + 1).slice(1, 3)));
			assert.deepEqual([1, 10, 12, 20, 25].map(n => all[n - 1]), want);
			assert.deepEqual(all, [...all].sort((a, b) => a - b));
		}
	});

	it('are unique, and keep the picture name', () => {
		const questions = QuizGate.loadQuestions(dir);
		assert.deepEqual(questions.map(q => q.id),
			['d14-amc10a-2020-05', '10-2020AMC10A-05b', '10-Mystery-01', 'famat-theta-t1-01']);
		assert.deepEqual(questions.map(q => q.file),
			['10-2020AMC10A-05', '10-2020AMC10A-05b', '10-Mystery-01', 'famat-theta-t1-01']);
	});

	it('find the question and its picture, with or without the difficulty, or by the older id', () => {
		const before = global.Config;
		global.Config = { ...before, quizdata: dir };
		try {
			// a fresh copy of the module, so its question bank loads from the test folder
			const file = require.resolve('../../dist/server/quiz-gate');
			const cached = require.cache[file];
			delete require.cache[file];
			const Fresh = require(file);
			require.cache[file] = cached;
			const q = Fresh.findQuestion('d14-amc10a-2020-05');
			assert.equal(q.exam, '2020 AMC 10A');
			assert.equal(Fresh.findQuestion('amc10a-2020-05'), q);
			assert.equal(Fresh.findQuestion('10-2020AMC10A-05'), q);
			const picture = Buffer.from(Fresh.imageDataUri(q).split(',')[1], 'base64').toString();
			assert.equal(picture, '10-2020AMC10A-05');
			assert(Fresh.renderQuestion(q).includes('/answer C d14-amc10a-2020-05'));
		} finally {
			global.Config = before;
		}
	});
});
