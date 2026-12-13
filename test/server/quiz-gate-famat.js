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

	it('renders level, division and test dropdown menus on the card', () => {
		QuizGate.setFamat('famattester', { division: 'Algebra II', test: '' });
		const html = QuizGate.renderQuestion(QuizGate.famatBank()[0], 60, 'famat', QuizGate.getFamat('famattester'),
			'battle-gen9randombattle-1');
		assert(html.includes('<form data-submitsend="/msgroom battle-gen9randombattle-1,/quizlevel {quizlevel}"'));
		assert(html.includes('<option value="famat" selected>FAMAT</option>'));
		assert(html.includes('<form data-submitsend="/msgroom battle-gen9randombattle-1,/famatdivision {famatdiv}"'));
		assert(html.includes('<select name="famatdiv">'));
		assert(html.includes('<option value="Calculus">Calculus</option>'));
		assert(html.includes('<option value="Algebra II" selected>Algebra II</option>'));
		assert(html.includes('<option value="any" selected>Any test</option>'));
		assert(html.includes('<option value="February Regional">February Regional</option>'));
		assert(!html.includes('name="send" value="/famatdivision'));
	});

	it('leaves out the FAMAT menus outside FAMAT mode', () => {
		const html = QuizGate.renderQuestion(QuizGate.famatBank()[0], 60, '10', QuizGate.getFamat('famattester'));
		assert(html.includes('<form data-submitsend="/quizlevel {quizlevel}"'));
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
