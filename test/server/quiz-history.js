'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('My stats', () => {
	const PNG = Buffer.from([137, 80, 78, 71]);
	const id = n => `famat-stats-${n}`;
	let History, Answers, QuizGate, Stats, dir, oldData, oldDelay;

	before(() => {
		History = require('../../dist/server/quiz-history');
		Answers = require('../../dist/server/quiz-answers');
		QuizGate = require('../../dist/server/quiz-gate');
		Stats = require('../../dist/server/chat-plugins/amc-stats');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-history-'));
		fs.mkdirSync(path.join(dir, 'images'));
		fs.mkdirSync(path.join(dir, 'solutions'));
		const problems = [];
		for (let num = 1; num <= 30; num++) {
			problems.push({
				id: id(num), contest: 'famat', level: 0, division: 'Geometry', round: 'March Regional', host: 'FAMAT',
				exam: `2019 March Regional Geometry`, year: 2019, num, of: 30, ans: 'A', sol: '',
			});
			fs.writeFileSync(path.join(dir, 'images', `${id(num)}.png`), PNG);
		}
		fs.writeFileSync(path.join(dir, 'solutions', `${id(1)}.png`), PNG);
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		oldData = Config.famatdata;
		Config.famatdata = dir;
		oldDelay = Stats.autoOpen.delay;
		Stats.autoOpen.delay = 80;
	});
	after(() => {
		if (oldData === undefined) delete Config.famatdata;
		else Config.famatdata = oldData;
		Stats.autoOpen.delay = oldDelay;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(() => {
		History.reload();
		History.historyOf('rk'); // as if the log had been read, so new answers are added to it
	});

	const answer = (userid, n, result, more = {}) => Answers.saveAnswer({
		userid, qid: id(n), picked: result === 'right' ? 'A' : result === 'wrong' ? 'B' : '', result, ms: 9000, mode: '1v1', ...more,
	});

	it('keeps a question as missed until it is answered right', () => {
		answer('rk', 1, 'wrong');
		answer('rk', 2, 'skip');
		answer('rk', 3, 'timeout');
		answer('rk', 4, 'right');
		answer('rk', 5, 'unanswered');
		answer('friend', 6, 'wrong');
		const missed = () => History.historyOf('rk').list({ missed: true }).map(e => e.qid);
		assert.deepEqual(missed(), [id(3), id(2), id(1)]);
		assert.equal(History.historyOf('rk').entries.size, 4);
		answer('rk', 1, 'right');
		assert.deepEqual(missed(), [id(3), id(2)]);
		answer('rk', 1, 'wrong');
		assert.deepEqual(missed(), [id(1), id(3), id(2)], 'the latest answer decides, and comes first');
		const { tries, misses } = History.historyOf('rk').entries.get(`${id(1)}:`);
		assert.deepEqual([tries, misses], [3, 2]);
	});

	it('tells the question sets apart, and the parts of a Team question', () => {
		const text = [
			['amc10a-2020-05', '1v1'], ['famat-geometry-1', 'bot'], ['mathcounts-2024-state-target-1', '1v1'],
			['mathcounts-2024-state-sprint-1', 'blitz'], ['famatteam-1', 'raid', 'A'], ['famatteam-1', 'raid', 'B'],
			['mathcounts-2024-state-team-1', 'raid'], ['aime1-2020-05', '1v1'], ['aime-1983-15', 'study'],
		].map(([qid, mode, part]) => JSON.stringify({ userid: 'rk', qid, mode, part, picked: '1', result: 'wrong', ms: 1, time: 1 }))
			.join('\n');
		const sets = [...History.buildHistories(text).get('rk').entries.values()].map(e => e.set);
		assert.deepEqual(sets, ['amc', 'famat', 'target', 'blitz', 'raid', 'raid', 'raid', 'aime', 'aime']);
	});

	it('names a battle the same with and without the password of a hidden room', () => {
		assert.equal(Answers.battleId('battle-gen9ou-12'), 'battle-gen9ou-12');
		assert.equal(Answers.battleId('battle-gen9ou-12-abc123pw'), 'battle-gen9ou-12');
	});

	describe('the tab', () => {
		let user, connection, sent;
		beforeEach(async () => {
			user = makeUser('Stats Fan');
			connection = user.connections[0];
			connection.send = data => sent.push(data);
			await run('/mystats view questions');
			await run('/mystats filter all');
		});
		afterEach(() => {
			user.disconnectAll();
			user.destroy();
		});
		const run = async text => {
			sent = [];
			await Chat.parse(text, null, user, connection);
			await sleep(5);
			return sent.join('\n');
		};

		it('lists, filters and pages through the questions, and shows a picture and its solution', async () => {
			assert((await run('/mystats')).includes('Nothing here yet'));
			for (let n = 30; n >= 1; n--) answer(user.id, n, n <= 27 ? 'wrong' : 'right');
			answer('friend', 1, 'wrong', { picked: 'FRIEND' });

			let page = await run('/mystats filter missed');
			assert(page.includes('Missed (27)') && page.includes('Right (3)') && page.includes('Page 1 of 2'));
			assert(page.includes('Geometry #25<') && !page.includes('Geometry #26<') && !page.includes('FRIEND'));
			assert(!page.includes('data:image'));
			page = await run('/mystats page 2');
			assert(page.includes('Geometry #27<') && !page.includes('Geometry #25<'));
			await run('/mystats page 1');
			page = await run(`/mystats show ${id(1)}:`);
			assert.equal(page.split('<img src="data:image').length, 3, 'the question and its solution');
			assert(!(await run(`/mystats hide ${id(1)}:`)).includes('data:image'));
			assert(!(await run('/mystats filter right')).includes('Geometry #1<'));
		});

		it('opens on the stats, with the ratings and the sets', async () => {
			for (let n = 1; n <= 6; n++) answer(user.id, n, n % 2 ? 'right' : 'wrong');
			const page = await run('/mystats');
			for (const part of ['Math rating', '50%', '3 of 6', 'By question set', 'Last 7 days']) assert(page.includes(part), part);
		});

		it('has a number, a detail and a Pokemon in all four boxes, and the Study button outside of them', async () => {
			for (let n = 1; n <= 6; n++) answer(user.id, n, n % 2 ? 'right' : 'wrong');
			const page = await run('/mystats');
			const boxes = page.slice(page.indexOf('<table', page.indexOf('</h2>')), page.indexOf('</table></div>', page.indexOf('Still missed')));
			assert.equal(boxes.split('<psicon').length - 1, 4, boxes);
			assert(boxes.includes('Best: FAMAT') && boxes.includes('Most: FAMAT') && !boxes.includes('<button'), boxes);
			assert(page.includes('Study the 3 you missed'));
		});

		it('finds the last battle in the saved answers, not only after one ends', async () => {
			assert(!(await run('/mystats view battle')).includes('in this battle'));
			answer(user.id, 1, 'wrong', { battle: 'battle-old-1' });
			answer(user.id, 2, 'right', { battle: 'battle-new-2' });
			answer(user.id, 3, 'wrong', { battle: 'battle-new-2' });
			answer(user.id, 4, 'wrong', { mode: 'study' });
			assert((await run('/mystats view battle')).includes('1/2 right'));
			answer(user.id, 5, 'right', { battle: 'battle-newer-3' });
			assert((await run('/mystats view battle')).includes('1/1 right'), 'and a newer one takes over');
			assert.equal(History.historyOf(user.id).lastBattle(id => id === 'battle-newer-3'), 'battle-new-2');
		});

		it('has one big button for every missed question, and a checkbox for opening by itself', async () => {
			assert((await run('/mystats view study')).includes('no missed questions right now'));
			for (let n = 1; n <= 3; n++) answer(user.id, n, 'wrong');
			const page = await run('/mystats view study');
			assert(page.includes('Study all 3 missed questions') && page.includes('FAMAT (3)') && !page.includes('Everything'));
			assert(page.includes('value="/mystats auto off"') && page.includes('&#10003;'));
			assert((await run('/mystats auto off')).includes('value="/mystats auto on"'));
			await run('/mystats auto on');
		});

		it('reports a question without leaving the tab', async () => {
			answer(user.id, 1, 'wrong');
			await run('/mystats view questions');
			assert((await run(`/mystats show ${id(1)}:`)).includes('Report a problem'));
			assert((await run(`/mystats report ${id(1)}:, other,`)).includes('Type a few words'));
			assert((await run(`/mystats report ${id(1)}:, key`)).includes('Thanks!'));
			await run(`/mystats hide ${id(1)}:`);
		});

		it('escapes typed answers, and copes with a question that is gone', async () => {
			answer(user.id, 1, 'wrong', { picked: '<b>x' });
			answer(user.id, 99, 'wrong');
			const page = await run('/mystats view questions');
			assert(page.includes('&lt;b&gt;x'));
			assert(page.includes('no longer in the question data'));
		});
	});

	it('adds up how often a player is right, by set and lately, with Study mode apart', () => {
		const DAY = 24 * 60 * 60 * 1000;
		const now = 100 * DAY;
		const lines = [
			['amc8-2020-05', '1v1', 'right', 1, 10], ['amc10a-2020-05', 'bot', 'wrong', 2, 20], ['amc10a-2020-06', 'bot', 'right', 20, 30],
			['famat-geometry-t1-01', '1v1', 'skip', 40, 5], ['famatteam-geometry-t1-01', 'raid', 'right', 3, 40],
			['famatteam-geometry-t1-01', 'meteor', 'wrong', 3, 1], ['amc10a-2020-05', 'study', 'right', 1, 999],
			['amc10a-2020-09', '1v1', 'unanswered', 1, 999],
		].map(([qid, mode, result, daysAgo, s]) => JSON.stringify({
			userid: 'rk', qid, mode, result, picked: '', ms: s * 1000, time: now - daysAgo * DAY,
		}));
		const totals = History.totals(History.buildHistories(lines.join('\n')).get('rk'), now);
		const short = t => [t.name, t.right, t.count, t.ms / 1000];
		assert.deepEqual(totals.sets.map(short), [['AMC', 2, 3, 20], ['FAMAT', 0, 1, 0], ['Team Raid', 1, 2, 40]]);
		assert.deepEqual(totals.sets[0].parts.map(short), [['AMC 8', 1, 1, 10], ['AMC 10', 1, 2, 30]]);
		assert.equal(totals.sets[1].parts, undefined, 'one division needs no split');
		assert.deepEqual(totals.periods.map(t => t.count), [4, 5, 6]);
		assert.deepEqual([totals.study.right, totals.study.count], [1, 1]);
	});

	it('draws the math rating, flat or not', () => {
		for (const ratings of [[1500, 1500, 1500, 1500, 1500], [1500, 1700, 1300, 1900, 1604.4]]) {
			const chart = Stats.ratingChart(ratings);
			const svg = Buffer.from(/base64,([^"]+)/.exec(chart)[1], 'base64').toString();
			assert(!/NaN|Infinity|undefined/.test(svg + chart), svg);
			assert(chart.includes(`<b>${Math.round(ratings[4])}</b>`));
		}
	});

	describe('Study mode', () => {
		let user, connection, sent, saved;
		const listener = saving => saved.push(saving);
		before(() => Answers.onSaved.push(listener));
		after(() => Answers.onSaved.splice(Answers.onSaved.indexOf(listener), 1));
		beforeEach(() => {
			saved = [];
			user = makeUser('Studier');
			connection = user.connections[0];
			connection.send = data => sent.push(data);
		});
		afterEach(async () => {
			await run('/mystats stopstudy');
			user.disconnectAll();
			user.destroy();
		});
		const run = async text => {
			sent = [];
			await Chat.parse(text, null, user, connection);
			await sleep(5);
			return sent.join('\n');
		};
		const missed = () => History.historyOf(user.id).list({ missed: true }).map(e => e.qid).sort();
		const current = page => /\/mystats giveup (\S+?)"/.exec(page)[1];

		it('asks each missed question once, and takes the right ones off the list', async () => {
			for (const n of [1, 2, 3]) answer(user.id, n, 'wrong');
			answer(user.id, 4, 'right');
			assert((await run('/study')).includes('FAMAT (3)'));
			saved = [];

			let page = await run('/study famat');
			assert(!page.includes('the answer is'));
			const first = current(page);
			page = await run(`/mystats answer ${first} A`);
			assert(page.includes('Correct!') && page.includes('1/1 right'));
			page = await run(`/mystats answer ${first} B`);
			assert(page.includes('Correct!'), 'one answer each');
			page = await run(`/mystats next ${first}`);
			const second = current(page);
			await run(`/mystats next ${first}`);
			page = await run(`/mystats answer ${second} b`);
			assert(page.includes('Not quite.') && page.includes('1/2 right'));
			page = await run(`/mystats next ${second}`);
			const third = current(page);
			assert.equal(new Set([first, second, third]).size, 3);
			assert((await run(`/mystats giveup ${third}`)).includes('The answer is'));
			page = await run(`/mystats next ${third}`);
			assert(page.includes('1/3 right') && page.includes('Go again'));

			assert.deepEqual(saved.map(a => [a.mode, a.result]), [['study', 'right'], ['study', 'wrong'], ['study', 'skip']]);
			assert.deepEqual(missed(), [second, third].map(key => key.slice(0, -1)).sort());
		});

		it('sends back an answer it cannot read, without saving it', async () => {
			answer(user.id, 1, 'wrong');
			saved = [];
			const key = current(await run('/study all'));
			assert((await run(`/mystats answer ${key} zebra`)).includes('Pick a letter'));
			assert((await run(`/mystats answer ${key}`)).includes('Type an answer first'));
			assert.equal(saved.length, 0);
			assert.deepEqual(missed(), [id(1)]);
		});

		it('can ask questions from a source that has nothing to do with missed ones', async () => {
			const source = { id: 'test', name: 'Test', items: () => [{ qid: id(7), set: 'famat' }] };
			History.STUDY_SOURCES.push(source);
			try {
				assert((await run('/study')).includes('Test (1)'));
				assert.equal(current(await run('/study test')), `${id(7)}:`);
			} finally {
				History.STUDY_SOURCES.pop();
			}
		});

		it('does not change the math rating', () => {
			const { RatingBook } = require('../../dist/server/quiz-ratings');
			const saving = { time: 1, userid: 'rk', qid: id(1), picked: 'A', result: 'right', ms: 9000, mode: 'study' };
			assert.equal(new RatingBook().addAnswer(saving), null);
		});
	});

	describe('after a battle', () => {
		const team = 'Weavile||lifeorb||swordsdance,knockoff|Jolly|,252,,,4,252|||||';
		let users, room, sent;
		beforeEach(async () => {
			users = [makeUser('Ender 1'), makeUser('Ender 2')];
			sent = [];
			users[0].connections[0].send = data => sent.push(data);
			for (const user of users) {
				QuizGate.setLevel(user.id, 'famat');
				QuizGate.setFamat(user.id, { division: '', test: '' });
			}
			room = Rooms.createBattle({
				format: 'gen9customgame', players: users.map(user => ({ user, team })), challengeType: 'challenge',
			});
			await sleep(50);
			for (const user of users) room.battle.choose(user, 'team 1');
			await sleep(50);
			room.battle.choose(users[0], 'move 1');
			room.battle.answer(users[0], 'B');
			await sleep(20);
			sent = [];
		});
		afterEach(async () => {
			await Chat.parse('/mystats auto on', null, users[0], users[0].connections[0]);
			room.destroy();
			for (const user of users) {
				user.disconnectAll();
				user.destroy();
			}
		});
		const tabs = () => sent.filter(data => data.startsWith('>view-amcstats') && data.includes('|init|'));

		it("opens the tab with that battle's questions, the missed one showing", async () => {
			answer('ender1', 30, 'wrong', { battle: 'battle-other-1' });
			room.battle.forfeit(users[1]);
			await sleep(40);
			assert(sent.some(data => data.includes('/mystats battle')), 'a button in the battle chat');
			assert.equal(tabs().length, 0, 'not right away');
			await sleep(150);
			assert.equal(tabs().length, 1);
			assert(tabs()[0].includes('0/1 right') && tabs()[0].includes('data:image'));
		});
		it('finds the battle again when its room was hidden', async () => {
			room.battle.forfeit(users[1]);
			room.setPrivate('hidden', 'secret');
			await sleep(150);
			assert(tabs()[0].includes('0/1 right') && tabs()[0].includes(room.roomid));
		});
		it('stays closed when turned off, or when the player left the battle', async () => {
			await Chat.parse('/mystats auto off', null, users[0], users[0].connections[0]);
			sent = [];
			room.battle.forfeit(users[1]);
			await sleep(150);
			assert.equal(tabs().length, 0);
			await Chat.parse('/mystats auto on', null, users[0], users[0].connections[0]);
			sent = [];
			History.events.onBattleEnd('ender1', room.roomid);
			users[0].leaveRoom(room);
			await sleep(150);
			assert.equal(tabs().length, 0);
		});
	});
});
