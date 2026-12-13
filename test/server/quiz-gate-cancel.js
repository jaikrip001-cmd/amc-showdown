'use strict';

const assert = require('assert').strict;

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Quiz gate: Cancel after a question', () => {
	const team = 'Weavile||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||';
	const question = { id: 'cancel-test-1', level: 10, exam: 'Test AMC 10', year: 2020, num: 1, ans: 'A', sol: '' };
	let users, room, battle;

	beforeEach(async () => {
		users = [makeUser('Quizzer 1'), makeUser('Quizzer 2')];
		room = Rooms.createBattle({
			format: 'gen9customgame',
			players: users.map(user => ({ user, team })),
			challengeType: 'challenge',
		});
		battle = room.battle;
		await sleep(50);
		for (const user of users) battle.choose(user, 'team 1'); // team preview
		await sleep(50);
		assert.equal(battle.turn, 1);
	});
	afterEach(() => {
		room?.destroy();
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});

	/** p1 picked "move 2" and has a question up (set directly, so no problem bank is needed) */
	function pending() {
		const player = battle.p1;
		assert.equal(player.request.isWait, false);
		player.quiz = { choice: 'move 2', rqid: player.request.rqid, question, timeout: null };
		return player;
	}

	for (const [label, answer] of [['a missed', 'B'], ['a skipped', 'skip']]) {
		it(`locks in the random move after ${label} question`, () => {
			const player = pending();
			battle.answer(users[0], answer);
			assert.equal(player.quiz, null);
			assert.equal(player.request.isWait, 'cantUndo');
			const locked = player.request.choice;
			assert(locked);
			assert.equal(JSON.parse(player.request.request).noCancel, true);

			battle.undo(users[0], `undo|${player.request.rqid}`);
			assert.equal(player.request.isWait, 'cantUndo', 'Cancel should be refused');
			assert.equal(player.request.choice, locked);

			battle.choose(users[0], `move 1|${player.request.rqid}`);
			assert.equal(player.quiz, null, 'no fresh question to retry with');
			assert.equal(player.request.choice, locked);
			assert.equal(player.quizLog.length, 1);
		});
	}

	it('still lets a player cancel after a correct answer', () => {
		const player = pending();
		battle.answer(users[0], 'A');
		assert.equal(player.request.isWait, true);
		assert.equal(player.request.choice, 'move 2');
		battle.undo(users[0], `undo|${player.request.rqid}`);
		assert.equal(player.request.isWait, false);
	});

	it('locks in the random move when the turn timer runs out', () => {
		const player = battle.p1;
		assert(battle.quizTimeout(player));
		assert.equal(player.request.isWait, 'cantUndo');
		battle.undo(users[0], `undo|${player.request.rqid}`);
		assert.equal(player.request.isWait, 'cantUndo');
	});

	it('unlocks on the next turn', async () => {
		const player = pending();
		battle.answer(users[0], 'B');
		battle.p2.quiz = { choice: 'move 1', rqid: battle.p2.request.rqid, question, timeout: null };
		battle.answer(users[1], 'A');
		await sleep(100);
		assert.equal(battle.turn, 2);
		assert(battle.p1.request.request.includes('"active"'));
		assert.equal(player.request.isWait, false);
	});
});
