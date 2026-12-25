'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('MATHCOUNTS Target and Team', () => {
	let QuizGate, QuizAnswers, TeamRaid, dir, users, room, battle;
	const old = {};
	const sent = [];
	/** record what the server sends each player */
	const watch = player => {
		const send = player.sendRoom.bind(player);
		player.sendRoom = data => {
			sent.push([player.slot, data]);
			send(data);
		};
	};
	const last = (slot, text) => sent.filter(([s, data]) => s === slot && data.includes(text)).pop()?.[1];

	before(() => {
		QuizGate = require('../../dist/server/quiz-gate');
		QuizAnswers = require('../../dist/server/quiz-answers');
		TeamRaid = require('../../dist/server/team-raid');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-mathcounts-'));
		const entry = (level, round, use, number, year = 2024) => {
			const id = `${year}-${level}-${round}-${String(number).padStart(2, '0')}`.toLowerCase();
			fs.writeFileSync(path.join(dir, `${id}.png`), Buffer.from([137, 80, 78, 71]));
			return { id, year, level, round, use, number, answer: '3/4', unit: 'cm^2', image: `${id}.png` };
		};
		const list = [entry('State', 'Sprint', ['blitz'], 1), entry('State', 'Countdown', ['blitz'], 1)];
		for (let n = 1; n <= 8; n++) list.push(entry('State', 'Target', ['main', 'skills'], n));
		for (let n = 1; n <= 3; n++) list.push(entry('State', 'Team', ['team-raid'], n));
		list.push(entry('School', 'Team', ['team-raid'], 1, 2019));
		fs.writeFileSync(path.join(dir, 'problems-2024.json'), JSON.stringify(list));
		for (const key of ['mathcountsdata', 'famatdata']) old[key] = Config[key];
		Config.mathcountsdata = dir;
		// no FAMAT data here: MATHCOUNTS has to work without it
		Config.famatdata = path.join(dir, 'none');
		TeamRaid.reloadBank();
	});
	after(() => {
		for (const key in old) {
			if (old[key] === undefined) delete Config[key];
			else Config[key] = old[key];
		}
		TeamRaid.reloadBank();
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(() => {
		sent.length = 0;
	});
	afterEach(() => {
		if (!battle.raid) for (const player of battle.players) battle.clearQuiz(player);
		room.destroy();
		for (const user of users) {
			QuizGate.setLevel(user.id, '10');
			user.disconnectAll();
			user.destroy();
		}
	});

	describe('Target in normal battles', () => {
		beforeEach(async () => {
			users = [makeUser('Target 1'), makeUser('Target 2')];
			for (const user of users) QuizGate.setLevel(user.id, 'target');
			room = Rooms.createBattle({
				format: 'gen9randombattle', players: users.map(user => ({ user, team: '' })), challengeType: 'challenge',
			});
			battle = room.battle;
			await sleep(100);
			battle.players.forEach(watch);
		});

		it('is its own level, and only has Target questions', () => {
			for (const text of ['target', 'MATHCOUNTS', 'mathcounts target']) assert.equal(QuizGate.parseLevel(text), 'target');
			assert.equal(QuizGate.questionCount('target'), 8);
			for (let i = 0; i < 30; i++) assert.equal(QuizGate.pickQuestion('target1', new Set()).round, 'Target');
			assert(QuizGate.blitzBank().every(q => q.round !== 'Target' && q.round !== 'Team'));
		});
		it('gives 90 seconds for #1 up to 150 for #8, and Blitz still 45', () => {
			const q = n => QuizGate.findQuestion(`mathcounts-2024-state-target-0${n}`);
			assert.deepEqual([1, 8].map(n => QuizGate.secondsFor(q(n))), [90, 150]);
			assert.equal(QuizGate.secondsFor(QuizGate.findQuestion('mathcounts-2024-state-sprint-01')), 45);
		});
		it('takes a typed answer, after sending back an unfinished one', () => {
			battle.p1.turnSecondsLeft = 5;
			battle.choose(users[0], 'move 1');
			const quiz = battle.p1.quiz;
			assert.equal(quiz.question.round, 'Target');
			assert(battle.p1.turnSecondsLeft >= quiz.total);
			assert.match(last('p1', 'quizanswer'), /Calculators are allowed/);
			battle.answer(users[0], `6/8 ${quiz.question.id}`);
			assert.equal(battle.p1.quiz, quiz);
			assert.match(last('p1', 'Simplify'), /Next problems from/);
			battle.answer(users[0], `0.75 ${quiz.question.id}`);
			assert.equal(battle.p1.quizLog[0].outcome, 'correct');
			assert.equal(battle.p1.request.choice, 'move 1');
		});
		it('doesn\'t redraw the Fullscreen tab of someone who is typing when another player\'s question changes', () => {
			const ignored = [];
			const refresh = Chat.refreshPageFor;
			Chat.refreshPageFor = (page, r, prefix, ids) => { ignored.push(ids); };
			try {
				battle.choose(users[0], 'move 1');
				assert.deepEqual(ignored.pop(), []);
				battle.choose(users[1], 'move 1');
				assert.deepEqual(ignored.pop(), [users[0].id]);
			} finally {
				Chat.refreshPageFor = refresh;
			}
		});
		it('leaves typed answers out of the check for guessing A-E', () => {
			const checker = new QuizAnswers.AnswerChecker();
			const answer = (qid, i) => checker.add({
				time: i, userid: 'x', qid: `${qid}-${i}`, picked: '1', result: 'wrong', ms: 5000, readMs: 3000, mode: '1v1',
			});
			for (let i = 0; i < 20; i++) answer('mathcounts-2024-state-target', i);
			assert(!checker.isGuessing('x'));
			for (let i = 0; i < 20; i++) answer('amc10a-2020', i);
			assert(checker.isGuessing('x'));
		});
	});

	describe('Team in Team Raid', () => {
		beforeEach(async () => {
			users = [1, 2, 3].map(n => makeUser(`Mathlete ${n}`));
			// Fixed teams that can't hurt each other. With random ones, the turn often stops for someone to send in a
			// replacement (the boss knocked out their Pokemon, or they used U-turn), so it isn't turn 2 yet.
			const set = species => ({
				name: species, species, ability: 'sturdy', moves: ['splash', 'celebrate', 'holdhands', 'harden'], level: 100, evs: { hp: 252 },
			});
			const team = Teams.pack(['Blissey', 'Snorlax', 'Chansey'].map(set));
			const boss = Teams.pack([set('Magikarp')]);
			room = Rooms.createBattle({
				format: TeamRaid.RANDOM_FORMAT_ID, players: users.map(user => ({ user, team })),
				raidBoss: { name: TeamRaid.BOSS_NAME, team: boss },
				raidDivision: TeamRaid.MATHCOUNTS, raidTest: 'State', challengeType: 'challenge',
			});
			battle = room.battle;
			await sleep(100);
			battle.players.forEach(watch);
		});

		it('is a division of its own, with its levels and years', () => {
			assert.deepEqual(TeamRaid.divisions(), ['MATHCOUNTS']);
			assert.equal(TeamRaid.parseDivision('mathcounts'), 'MATHCOUNTS');
			assert.deepEqual(TeamRaid.tests('MATHCOUNTS'), ['School', 'State']);
			assert.equal(TeamRaid.parseTest('school'), 'School');
			assert.equal(TeamRaid.parseTest('feb reg'), 'February Regional');
			assert.deepEqual(TeamRaid.years('MATHCOUNTS'), [2024, 2019]);
			assert.equal(TeamRaid.questionCount('MATHCOUNTS', 'State', 2024), 3);
			assert.equal(TeamRaid.questionCount(''), 0, 'every FAMAT division, so no MATHCOUNTS');
			assert.equal(TeamRaid.setName('MATHCOUNTS', 'State'), 'MATHCOUNTS, State Team');
		});
		it('is in the Problems menu on the /amchome card, and swaps the FAMAT menus for its levels', async () => {
			const lobby = Rooms.createChatRoom('mathcountsteamtest', 'MATHCOUNTS Team Test', {});
			const [user] = users;
			Users.users.set(user.id, user);
			user.joinRoom(lobby.roomid);
			let card = '';
			user.connections[0].sendTo = (to, msg) => { if (msg.includes('|amchome|')) card = msg; };
			const run = message => Chat.parse(message, lobby, user, user.connections[0]);
			try {
				await run('/amchome mode raid');
				assert.match(card, /value="\/amchome raidset MATHCOUNTS\|any\|any">MATHCOUNTS Team</);
				assert(card.includes('Division:'));
				await run('/amchome raidset MATHCOUNTS|any|any');
				assert.equal(TeamRaid.getDivision(user.id), 'MATHCOUNTS');
				assert.match(card, /<small>Problems \(4\):<\/small> <b>MATHCOUNTS Team<\/b>/);
				assert(card.includes('Level:') && !card.includes('Division:'));
				await run('/amchome raidset MATHCOUNTS|State|2024');
				assert.match(card, /Problems \(3\):/);
				await run('/amchome raidset any|any|any');
				assert.equal(TeamRaid.getDivision(user.id), '');
				assert.match(card, /<small>Problems \(\d+\):<\/small> <b>FAMAT Team<\/b>/);
			} finally {
				lobby.destroy();
			}
		});
		it('drops a competition the other contest doesn\'t have', () => {
			assert.equal(TeamRaid.fitFilter('MATHCOUNTS', 'February Regional', 0, true).test, '');
			assert.equal(TeamRaid.fitFilter('', 'School', 0, true).test, '');
			assert.equal(TeamRaid.fitFilter('MATHCOUNTS', 'State', 0, true).test, 'State');
		});
		it('stretches the speed limits to 40 and 80 of 120 seconds', () => {
			const cases = [[40, 2], [41, 1], [80, 1], [81, 0.5], [120, 0.5]];
			for (const [secs, mult] of cases) assert.equal(TeamRaid.speedMult(secs, TeamRaid.MATHCOUNTS_SECONDS), mult, `${secs}s`);
		});
		it('asks everyone the same whole question for 120 seconds, with no Team Meteor', async () => {
			for (const player of battle.players) player.turnSecondsLeft = 5;
			for (const user of users) battle.choose(user, 'move 1');
			const round = battle.raid.round;
			assert.equal(round.kind, 'whole');
			assert.equal(round.open.size, 3);
			assert.equal(new Set([...round.open.values()].map(pq => pq.q.id)).size, 1);
			assert.match(round.q.id, /^mathcounts-2024-state-team-/);
			for (const pq of round.open.values()) assert.equal(pq.total, 120);
			assert(battle.p1.turnSecondsLeft >= 120);
			assert.match(last('p1', 'raidanswer'), /Right within 40s: 2x damage to the boss, within 80s: 1x/);

			const tag = `${round.q.id}:Q`;
			battle.answer(users[0], `6/8 ${tag}`);
			assert(round.open.has('p1'), 'sent back, not graded');
			assert.match(last('p1', 'Simplify'), /name="raidanswer"/);
			battle.answer(users[0], ` ${tag}`);
			assert(round.open.has('p1'), 'an empty box is a slip');
			battle.answer(users[0], `0.75 ${tag}`);
			battle.answer(users[1], '5');
			battle.answer(users[2], `skip ${tag}`);
			assert.deepEqual([...round.speed], [['p1', 2], ['p2', 0], ['p3', 0.5]]);
			assert(!round.meteor);
			assert(round.done);
			assert.match(last('p2', 'Not quite'), /3\/4 cm²/);
			await sleep(100);
			assert.equal(battle.turn, 2);
			assert.match(TeamRaid.renderReview(battle.raid.logs.get('p2')), /State Team #\d.*3\/4 cm²/);
			assert(TeamRaid.findTeamQuestion(round.q.id));
		});
		it('keeps the Fullscreen tab still while someone types', () => {
			const ignored = [];
			const refresh = Chat.refreshPageFor;
			Chat.refreshPageFor = (page, r, prefix, ids) => { ignored.push(ids); };
			try {
				battle.choose(users[0], 'move 1');
				assert.deepEqual(ignored.pop(), [], 'the new question has to show up');
				assert.match(battle.raid.fullPage(battle.p1), /raidanswer/);
				battle.choose(users[1], 'move 1');
				assert.deepEqual(ignored.pop(), [users[0].id]);
				battle.answer(users[0], '6/8');
				assert.deepEqual(ignored.pop(), [], 'the reason it was sent back has to show up');
				assert.match(battle.raid.fullPage(battle.p1), /Simplify/);
			} finally {
				Chat.refreshPageFor = refresh;
			}
		});
	});
});
