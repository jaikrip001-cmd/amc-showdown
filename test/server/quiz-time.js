'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Quiz time: your own time and warning', () => {
	const team = 'Weavile||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||';
	let QuizTime, QuizGate, TeamRaid, dir, users, room, sent;

	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-time-'));
		fs.mkdirSync(path.join(dir, 'images'));
		// FAMAT #1: normally 45 seconds
		const problems = [1, 2, 3].map(i => ({
			id: `time-${i}`, contest: 'famat', level: 0, division: 'Geometry', round: 'February Regional', host: 'FAMAT',
			exam: `201${i} February Regional (FAMAT) Geometry Individual`, year: 2010 + i, num: 1, of: 30, ans: 'A', sol: '',
		}));
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		global.Config = { ...global.Config, famatdata: dir };
		QuizTime = require('../../dist/server/quiz-time');
		QuizGate = require('../../dist/server/quiz-gate');
		TeamRaid = require('../../dist/server/team-raid');
	});
	after(() => {
		delete global.Config.famatdata;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(() => {
		users = [makeUser('Time Tester 1'), makeUser('Time Tester 2')];
		sent = [];
		const orig = users[0].sendTo.bind(users[0]);
		users[0].sendTo = (roomid, data) => {
			sent.push(String(data));
			return orig(roomid, data);
		};
		for (const user of users) QuizGate.setLevel(user.id, 'famat');
	});
	afterEach(() => {
		room?.destroy();
		room = null;
		for (const user of users) {
			QuizTime.setClock(user.id, null);
			QuizTime.setWarning(user.id, QuizTime.DEFAULT_WARNING);
			user.disconnectAll();
			user.destroy();
		}
	});
	/** Starts a battle and gives both players a problem. */
	async function play(options = {}) {
		room = Rooms.createBattle({
			format: 'gen9customgame', players: users.map(user => ({ user, team })), challengeType: 'challenge', ...options,
		});
		const battle = room.battle;
		await sleep(50);
		for (const user of users) battle.choose(user, 'team 1');
		await sleep(50);
		for (const user of users) battle.choose(user, `move 1|${battle.playerTable[user.id].request.rqid}`);
		assert(battle.p1.quiz && battle.p2.quiz);
		return battle;
	}

	it('reads times and warnings', () => {
		const read = text => QuizTime.parseClock(text);
		assert.deepEqual(['1.5x', 'x2', '.5x'].map(read), [{ scale: 1.5 }, { scale: 2 }, { scale: 0.5 }]);
		assert.deepEqual(['90', '90s', '2 min', '300'].map(read), [{ limit: 90 }, { limit: 90 }, { limit: 120 }, { limit: 300 }]);
		assert.deepEqual(['normal', '1x'].map(read), [null, null]);
		for (const text of ['', '0', '9', '301', '6 min', '4x', '0.4x', '0x', '1.5', '-60', 'Infinity', 'fast', '1.2.3x']) {
			assert.equal(read(text), undefined, text);
		}
		for (const [id] of QuizTime.clockOptions(null)) if (id) assert.equal(QuizTime.clockId(read(id)), id);
		const rows = clock => QuizTime.clockOptions(clock).map(([id]) => id || '|').join(' ');
		assert.equal(rows(null), 'normal 0.5x 1.5x 2x 3x | 30 60 90 120 180 300');
		assert.equal(rows({ scale: 1.25 }), 'normal 0.5x 1.25x 1.5x 2x 3x | 30 60 90 120 180 300');
		assert.equal(rows({ limit: 75 }), 'normal 0.5x 1.5x 2x 3x | 30 60 75 90 120 180 300');
		assert.deepEqual(['on', 'off', '20', '5s', '60'].map(QuizTime.parseWarning), [10, 0, 20, 5, 60]);
		assert.deepEqual(['', '0', '61', '-5', 'x'].map(QuizTime.parseWarning), [null, null, null, null, null]);
	});

	it('changes the normal time, within 10 seconds to 5 minutes', () => {
		assert.equal(QuizTime.secondsWith(null, 45), 45);
		assert.equal(QuizTime.secondsWith({ scale: 1.5 }, 45), 70);
		assert.equal(QuizTime.secondsWith({ scale: 3 }, 240), 300);
		assert.equal(QuizTime.secondsWith({ scale: 0.5 }, 10), 10);
		assert.equal(QuizTime.secondsWith({ scale: 1.5 }, 400), 400, 'a server that gives more than 5 minutes');
		assert.equal(QuizTime.secondsWith({ limit: 90 }, 240), 90);
	});

	it('warns at the chosen time, but not in the first half of a problem', () => {
		const warnedAt = total => Array.from({ length: total + 1 }, (_, left) => left).filter(left => QuizTime.warns('x', left, total)).pop();
		assert.equal(warnedAt(45), 10);
		assert.equal(warnedAt(10), 5);
		QuizTime.setWarning('x', 60);
		assert.equal(warnedAt(240), 60);
		QuizTime.setWarning('x', 0);
		assert(!QuizTime.warns('x', 1, 45));
		assert(QuizGate.renderTimer(9, 45, 420, true).includes('9s left! Time is almost up'));
		assert(!QuizGate.renderTimer(9, 45).includes('left!'));
	});

	it('changes only your own clock, tells the opponent, and gives the battle timer enough time', async () => {
		QuizTime.setClock(users[0].id, { limit: 300 });
		const battle = await play();
		assert.equal(battle.p1.quiz.total, 300);
		assert.equal(battle.p2.quiz.total, 45);
		assert(battle.p1.quiz.moreTime && !battle.p2.quiz.moreTime);
		assert(battle.p1.turnSecondsLeft >= 300);
		assert(room.log.log.includes('|-message|Time Tester 1 plays with 300 seconds for every problem.'));

		// a change during the battle waits for the next one
		QuizTime.setClock(users[0].id, { limit: 30 });
		battle.clearQuiz(battle.p1);
		battle.choose(users[0], `move 1|${battle.p1.request.rqid}`);
		assert.equal(battle.p1.quiz.total, 300);
	});

	it('keeps the normal time in ranked and tournament battles', async () => {
		QuizTime.setClock(users[0].id, { scale: 2 });
		let battle = await play({ rated: 1000, challengeType: 'rated' });
		assert.equal(battle.p1.quiz.total, 45);
		assert(sent.some(line => line.includes('This is a ranked battle')));
		room.destroy();
		battle = await play({ challengeType: 'tour' });
		assert.equal(battle.p1.quiz.total, 45);
	});

	it('shows the warning on the clock, and stops when it is turned off mid-battle', async function () {
		this.timeout(8000);
		QuizTime.setClock(users[0].id, { limit: 10 });
		const battle = await play();
		const { quiz } = battle.p1;
		const clocks = () => sent.filter(line => line.startsWith(`|uhtmlchange|quiztime${quiz.rqid}|`));
		await sleep(1200);
		assert(clocks().length && !clocks().some(line => line.includes('Time is almost up')));
		QuizTime.setWarning(users[0].id, 5);
		await sleep(4300);
		assert(clocks().pop().includes('Time is almost up'));
		QuizTime.setWarning(users[0].id, 0);
		await sleep(1100);
		assert(!clocks().pop().includes('Time is almost up'));
	});

	it('leaves the math rating alone when you had extra time', () => {
		const { RatingBook } = require('../../dist/server/quiz-ratings');
		const q = QuizGate.famatBank()[0];
		const book = new RatingBook(() => q);
		const answer = { time: 1, userid: 'a', qid: q.id, picked: 'A', result: 'right', ms: 30000, readMs: 3000, mode: '1v1' };
		assert.equal(book.addAnswer({ ...answer, moreTime: true }), null);
		assert(book.addAnswer({ ...answer, userid: 'b' }).after > 1500);
	});

	it("uses the host's time for the whole raid, and stretches the speed limits", () => {
		const battle = { rated: 0 };
		QuizTime.setClock('raidhost', { scale: 2 });
		const raid = new TeamRaid.RaidController(battle, '', '', 0, 'raidhost');
		assert.equal(raid.secondsFor({}), 150);
		assert.equal(raid.secondsFor({ mathcounts: {} }), 240);
		assert.equal(TeamRaid.speedMult(50, raid.secondsFor({})), 2);
		assert(raid.setText().endsWith(', 2x time'));
		assert.equal(new TeamRaid.RaidController({ rated: 1000 }, '', '', 0, 'raidhost').secondsFor({}), 75);
		assert.equal(new TeamRaid.RaidController(battle, '', '', 0, 'guest').secondsFor({}), 75);
		QuizTime.setClock('raidhost', null);
	});
});
