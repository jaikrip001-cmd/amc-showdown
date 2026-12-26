'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('Quiz gate: FAMAT mode', () => {
	let QuizGate = null;
	let dir = null;
	const prob = (id, division, round, num, ans) => ({
		id, contest: 'famat', level: 0, division, round, host: 'FAMAT', exam: `2019 ${round} (FAMAT) ${division} Individual`,
		year: 2019, num, of: 30, ans, sol: '',
	});
	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = [
			prob('famat-a2-1', 'Algebra II', 'February Regional', 1, 'A'),
			prob('famat-a2-2', 'Algebra II', 'March Invitational', 30, 'B'),
			prob('famat-calc-1', 'Calculus', 'February Regional', 5, 'E'),
		];
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.mkdirSync(path.join(dir, 'solutions'));
		fs.writeFileSync(path.join(dir, 'solutions', 'famat-a2-1.png'), Buffer.from([137, 80, 78, 71, 1]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		global.Config = { ...global.Config, famatdata: dir };
		QuizGate = require('../../dist/server/quiz-gate');
	});
	after(() => {
		delete global.Config.famatdata;
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it('parses levels, divisions and test types', () => {
		assert.equal(QuizGate.parseLevel('famat'), 'famat');
		assert.equal(QuizGate.parseLevel('12'), '12');
		assert.equal(QuizGate.parseDivision('alg 2'), 'Algebra II');
		assert.equal(QuizGate.parseDivision('Algebra I'), 'Algebra I');
		assert.equal(QuizGate.parseDivision('calc'), 'Calculus');
		assert.equal(QuizGate.parseDivision('all'), '');
		assert.equal(QuizGate.parseDivision('basketweaving'), null);
		assert.equal(QuizGate.parseTest('feb reg'), 'February Regional');
		assert.equal(QuizGate.parseTest('March Invitational'), 'March Invitational');
		assert.equal(QuizGate.parseTest('state'), 'State');
		assert.equal(QuizGate.parseTest('regional'), 'Regional');
		assert.equal(QuizGate.parseTest('any'), '');
		assert.equal(QuizGate.parseTest('june reg'), null);
	});

	it('picks only problems matching the player\'s division and test type', () => {
		QuizGate.setLevel('famattester', 'famat');
		QuizGate.setFamat('famattester', { division: 'Algebra II', test: '' });
		assert.equal(QuizGate.questionCount('famat', 'famattester'), 2);
		QuizGate.setFamat('famattester', { test: 'February Regional' });
		const q = QuizGate.pickQuestion('famattester', new Set());
		assert.equal(q.id, 'famat-a2-1');
		QuizGate.setFamat('famattester', { division: '', test: 'Regional' });
		assert.equal(QuizGate.questionCount('famat', 'famattester'), 2);
		QuizGate.setFamat('famattester', { division: 'Calculus', test: 'March Invitational' });
		assert.throws(() => QuizGate.pickQuestion('famattester', new Set()));
	});

	it('times FAMAT problems over a 30-question test', () => {
		const bank = QuizGate.famatBank();
		const first = bank.find(q => q.num === 1);
		const last = bank.find(q => q.num === 30);
		assert.equal(QuizGate.secondsFor(first), QuizGate.FAMAT_TIME_RANGE[0]);
		assert.equal(QuizGate.secondsFor(last), QuizGate.FAMAT_TIME_RANGE[1]);
	});

	it('renders level, division and test click-to-pick menus on the card', () => {
		QuizGate.setFamat('famattester', { division: 'Algebra II', test: '' });
		const html = QuizGate.renderQuestion(QuizGate.famatBank()[0], 60, 'famat', QuizGate.getFamat('famattester'),
			'battle-gen9randombattle-1');
		// each menu is a <details>: the current pick is a disabled button, every other option sends its command
		assert(html.includes('name="send" value="/msgroom battle-gen9randombattle-1,/quizlevel 12"'));
		assert(html.includes('disabled>FAMAT</button>'));
		assert(html.includes('name="send" value="/msgroom battle-gen9randombattle-1,/famatdivision Calculus"'));
		assert(html.includes('disabled>Algebra II</button>'));
		assert(html.includes('disabled>Any test</button>'));
		assert(html.includes('name="send" value="/msgroom battle-gen9randombattle-1,/famattest February Regional"'));
		assert(!html.includes('data-submitsend'));
		assert(!html.includes('name="send" value="/famatdivision'));
	});

	it('puts the menus behind the gear at the top, then the answers, a line and the Fullscreen/Report row', () => {
		const q = QuizGate.famatBank()[0];
		const inOrder = (html, parts) => parts.reduce((from, part) => {
			const at = html.indexOf(part, from);
			assert(at >= 0, `${part} is missing or out of order`);
			return at;
		}, 0);
		inOrder(QuizGate.renderQuestion(q, 60, 'famat', QuizGate.getFamat('famattester')), [
			'title="Problem options"', 'Next problems from', 'Division', 'Test:', '<img',
			`/answer A ${q.id}`, `/answer skip ${q.id}`, 'border-top', 'Fullscreen', 'Report',
		]);
		const typed = { ...q, typed: true };
		inOrder(QuizGate.renderTypedQuestion(typed, 60, 'battle-1', false, '', 'target'), [
			'title="Problem options"', 'Next problems from', '<img', 'Submit', 'Skip', 'border-top', 'Fullscreen', 'Report',
		]);
		// Blitz has no menus, so no gear
		assert(!QuizGate.renderTypedQuestion(typed, 60, 'battle-1').includes('Problem options'));
	});

	it('leaves out the FAMAT menus outside FAMAT mode', () => {
		const html = QuizGate.renderQuestion(QuizGate.famatBank()[0], 60, '10', QuizGate.getFamat('famattester'));
		assert(html.includes('name="send" value="/quizlevel 8"'));
		assert(!html.includes('famatdiv'));
	});

	it('shows FAMAT worked solutions in the end-of-battle review', () => {
		const [a1, a2] = QuizGate.famatBank().filter(q => q.division === 'Algebra II').sort((x, y) => x.num - y.num);
		assert(QuizGate.hasSolution(a1));
		assert(!QuizGate.hasSolution(a2));
		const sol = QuizGate.solutionDataUri(a1);
		// missed: problem and solution shown inline
		let html = QuizGate.renderReview([{ q: a1, picked: 'B', outcome: 'wrong' }, { q: a2, picked: 'B', outcome: 'correct' }]);
		assert(html.includes(sol));
		assert(html.includes('worked solutions'));
		assert(!html.includes('/quizsolution famat-a2-2'));
		// answered right: a Solution button instead
		html = QuizGate.renderReview([{ q: a1, picked: 'A', outcome: 'correct' }]);
		assert(!html.includes(sol));
		assert(html.includes('/quizsolution famat-a2-1'));
		assert(QuizGate.renderSolution(a1).includes(sol));
		assert(QuizGate.renderSolution(a2).includes('No worked solution'));
	});
});
