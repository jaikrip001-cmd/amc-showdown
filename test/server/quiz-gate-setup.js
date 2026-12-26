'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Quiz gate: picking the FAMAT division at battle start', () => {
	const team = 'Weavile||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||';
	let QuizGate, dir, users, room, battle, sent;

	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-setup-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = ['Geometry', 'Calculus'].map((division, i) => ({
			id: `setup-${i}`, contest: 'famat', level: 0, division, round: 'February Regional', host: 'FAMAT',
			exam: `2019 February Regional (FAMAT) ${division} Individual`, year: 2019, num: 1, of: 30, ans: 'A', sol: '',
		}));
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		global.Config = { ...global.Config, famatdata: dir };
		QuizGate = require('../../dist/server/quiz-gate');
	});
	after(() => {
		delete global.Config.famatdata;
		fs.rmSync(dir, { recursive: true, force: true });
	});

	beforeEach(async () => {
		users = [makeUser('Setup Tester 1'), makeUser('Setup Tester 2')];
		sent = new Map(users.map(u => [u.id, []]));
		for (const user of users) {
			const orig = user.sendTo.bind(user);
			user.sendTo = (roomid, data) => {
				sent.get(user.id).push(String(data));
				return orig(roomid, data);
			};
		}
		room = Rooms.createBattle({
			format: 'gen9customgame',
			players: users.map(user => ({ user, team })),
			challengeType: 'challenge',
		});
		battle = room.battle;
		await sleep(50);
	});
	afterEach(() => {
		room?.destroy();
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});
	const lines = (user, prefix) => sent.get(user.id).filter(m => m.startsWith(prefix));

	it('takes a choice with a token after the turn number, but not one for another turn', () => {
		const [user] = users;
		const { rqid } = battle.p1.request;
		battle.choose(user, `team 1|${rqid + 1}.ece76a441c4bfd23`);
		assert.equal(battle.p1.request.isWait, false);
		assert.equal(lines(user, '|error|[Invalid choice] Sorry, too late').length, 1);
		battle.choose(user, `team 1|${rqid}.ece76a441c4bfd23`);
		assert.equal(battle.p1.request.isWait, true);
		assert.equal(battle.p1.request.choice, 'team 1');
	});

	it('shows each player the setup card once, at the start', async () => {
		for (const user of users) {
			const cards = lines(user, '|uhtml|quizsetup|');
			assert.equal(cards.length, 1);
			assert(!cards[0].includes('/famatdivision'), 'division and test are only for FAMAT');
			assert(cards[0].includes(`value="/msgroom ${battle.roomid},/quizlevel `));
		}
		for (const user of users) battle.choose(user, 'team 1');
		await sleep(50);
		assert.equal(battle.turn, 1);
		for (const user of users) assert.equal(lines(user, '|uhtml|quizsetup|').length, 1, 'not re-sent every turn');
	});

	it('redraws the card after a pick and folds it when the first problem shows', async () => {
		const [u1] = users;
		QuizGate.setFamat(u1.id, { division: 'Geometry', test: '' });
		QuizGate.setLevel(u1.id, 'famat');
		battle.refreshQuizSetup(u1);
		const redraw = lines(u1, '|uhtmlchange|quizsetup|');
		assert.equal(redraw.length, 1);
		assert(redraw[0].includes('disabled>Geometry</button>'));
		assert(redraw[0].includes(`value="/msgroom ${battle.roomid},/famatdivision Calculus">Calculus</button>`));
		assert(redraw[0].includes(`value="/msgroom ${battle.roomid},/famattest February Regional">`));

		for (const user of users) battle.choose(user, 'team 1');
		await sleep(50);
		battle.choose(u1, `move 1|${battle.p1.request.rqid}`);
		assert(battle.p1.quiz);
		assert.equal(battle.p1.quiz.question.division, 'Geometry');
		assert.equal(battle.p1.quizSetup, 'done');
		const last = lines(u1, '|uhtmlchange|quizsetup|').pop();
		assert(last.includes('Problems this battle: <b>FAMAT (Geometry, any test)</b>'));
		battle.clearQuiz(battle.p1);

		// later picks (from the problem card) no longer touch the folded card
		const before = lines(u1, '|uhtmlchange|quizsetup|').length;
		battle.refreshQuizSetup(u1);
		assert.equal(lines(u1, '|uhtmlchange|quizsetup|').length, before);
	});
});
