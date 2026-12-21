'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

describe('Feedback: reporting problems', () => {
	let QuizGate = null;
	let Feedback = null;
	let dir = null;
	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-feedback-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = [{
			id: 'famat-theta-t1-01', contest: 'famat', level: 0, division: 'Theta', round: 'February Regional', host: 'FAMAT',
			exam: '2019 February Regional (FAMAT) Theta Individual', year: 2019, num: 1, of: 30, ans: 'C', sol: '',
		}];
		const team = [{
			id: 'famatteam-theta-t2-03', division: 'Theta', exam: '2019 February Regional (FAMAT) Theta Team', num: 3,
			parts: { A: '4', B: '5', C: '6' }, ans: '120',
		}];
		for (const id of [problems[0].id, team[0].id]) {
			fs.writeFileSync(path.join(dir, 'images', `${id}.png`), Buffer.from([137, 80, 78, 71]));
		}
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		fs.writeFileSync(path.join(dir, 'team.idx'), JSON.stringify({ problems: team }));
		global.Config = { ...global.Config, famatdata: dir };
		QuizGate = require('../../dist/server/quiz-gate');
		require('../../dist/server/team-raid').reloadBank();
		Feedback = require('../../dist/server/chat-plugins/feedback');
	});
	after(() => {
		delete global.Config.famatdata;
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it('finds Individual and Team problems by the id the Report button sends', () => {
		const q = Feedback.findQuestion('famat-theta-t1-01');
		assert.equal(q.title, '2019 February Regional (FAMAT) Theta Individual #1');
		assert.equal(q.answer, 'C');
		const t = Feedback.findQuestion('team:famatteam-theta-t2-03');
		assert.equal(t.title, '2019 February Regional (FAMAT) Theta Team #3');
		assert.equal(t.answer, 'A: 4, B: 5, C: 6, final: 120');
		assert.equal(Feedback.findQuestion('nope'), null);
		assert.equal(Feedback.findQuestion('team:famat-theta-t1-01'), null);
		assert.equal(Feedback.findQuestion('<script>'), null);
	});

	it('puts a Report button on the problem card, the result line and the review', () => {
		const q = QuizGate.findQuestion('famat-theta-t1-01');
		const button = '/reportquestion famat-theta-t1-01';
		assert(QuizGate.renderQuestion(q, 60, 'famat', { division: 'Theta', test: '' }).includes(button));
		assert(QuizGate.renderResolved(q, 'B', 'wrong').includes(button));
		assert(QuizGate.renderReview([{ q, picked: 'B', outcome: 'wrong' }]).includes(button));
		assert(QuizGate.renderFullPage(q, 10, 60, 'battle-x').includes(`/msgroom battle-x,${button}`));
	});
});
