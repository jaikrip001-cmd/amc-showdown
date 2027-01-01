'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const DAY = 24 * 60 * 60 * 1000;

describe('Challenges, streaks and topics', () => {
	let Goals, History, Answers, Topics, QuizGate, Stats, dir, oldConfig, realNow;
	const noon = new Date(2027, 0, 6, 12).getTime(); // a Wednesday
	const setNow = time => { Date.now = () => time; };
	const answer = (qid, result, more = {}) => Answers.saveAnswer({
		userid: 'goalie', qid, picked: 'A', result, ms: 9000, mode: '1v1', ...more,
	});
	const battle = (id, result, more = {}) => Goals.saveResult({ userid: 'goalie', battle: id, mode: '1v1', result, ...more });
	/** a battle with this many right answers */
	const played = (id, right, result, more = {}) => {
		for (let i = 0; i < right; i++) answer(`famat-geometry-t1-0${i + 1}`, 'right', { battle: id });
		battle(id, result, more);
	};
	/** moves the clock to the next day or week that has this challenge */
	const goTo = (period, id) => {
		for (let i = 0; i < 200; i++) {
			setNow(noon + i * DAY);
			if (Goals.challengeFor('goalie', period).challenge.id === id) return;
		}
		assert.fail(`${id} never comes up`);
	};

	before(() => {
		Goals = require('../../dist/server/quiz-goals');
		History = require('../../dist/server/quiz-history');
		Answers = require('../../dist/server/quiz-answers');
		Topics = require('../../dist/server/quiz-topics');
		QuizGate = require('../../dist/server/quiz-gate');
		Stats = require('../../dist/server/chat-plugins/amc-stats');
		Chat.loadPlugins();
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-goals-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = [1, 2, 3].map(num => ({
			id: `famat-geometry-t1-0${num}`, contest: 'famat', level: 0, division: 'Geometry', round: 'March Regional', host: 'FAMAT',
			exam: '2019 March Regional Geometry', year: 2019, num, of: 30, ans: 'A', sol: '',
		}));
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		oldConfig = global.Config;
		const none = path.join(dir, 'none');
		global.Config = { ...global.Config, famatdata: dir, quizdata: none, mathcountsdata: none, aimedata: none };
		realNow = Date.now;
	});
	after(() => {
		global.Config = oldConfig;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(() => {
		setNow(noon);
		History.reload();
		Goals.reload();
		History.historyOf('goalie'); // as if the logs had been read, so new lines are added to them
		Goals.winStreak('goalie');
	});
	afterEach(() => { Date.now = realNow; });

	it('counts days in a row with a right answer, until a whole day is missed', () => {
		const streak = () => {
			const { current, best, today } = Goals.solveStreak('goalie');
			return [current, best, today];
		};
		assert.deepEqual(streak(), [0, 0, false]);
		for (let i = 0; i < 3; i++) {
			setNow(noon + i * DAY);
			answer('famat-geometry-t1-01', 'right', { mode: 'study' });
			answer('famat-geometry-t1-01', 'right');
		}
		assert.deepEqual(streak(), [3, 3, true]);
		setNow(noon + 3 * DAY);
		answer('famat-geometry-t1-01', 'wrong');
		assert.deepEqual(streak(), [3, 3, false], 'not lost until midnight');
		setNow(noon + 4 * DAY);
		assert.deepEqual(streak(), [0, 3, false]);
		answer('famat-geometry-t1-01', 'right');
		assert.deepEqual(streak(), [1, 3, true]);
		assert.equal(Goals.solveStreak('goalie').next, 3);
	});

	it('counts days by the calendar, also when the clocks change', () => {
		for (const [month, day] of [[2, 13], [2, 14], [10, 6], [10, 7]]) {
			const midnight = new Date(2027, month, day).getTime();
			assert.equal(Goals.dayOf(midnight) - Goals.dayOf(midnight - 1), 1);
			assert.equal(Goals.dayOf(new Date(2027, month, day, 23, 59)), Goals.dayOf(midnight));
		}
	});

	it('counts wins in a row, but not quick forfeits or raids', () => {
		const streak = () => Object.values(Goals.winStreak('goalie'));
		played('battle-1', 3, 'won');
		played('battle-2', 3, 'won', { bot: 'easy' });
		played('battle-3', 1, 'won');
		played('battle-4', 3, 'won', { mode: 'raid' });
		battle('battle-5', 'tie');
		assert.deepEqual(streak(), [2, 2]);
		battle('battle-6', 'lost');
		assert.deepEqual(streak(), [0, 2]);
		Goals.saveResult({ userid: 'guest12', battle: 'battle-7', mode: '1v1', result: 'won' });
		assert.equal(Goals.winStreak('guest12').current, 0);
	});

	it('gives everyone the same challenge, and only ones the server has problems for', () => {
		const ids = { day: new Set(), week: new Set() };
		for (let i = 0; i < 100; i++) {
			for (const period of ['day', 'week']) {
				const { challenge } = Goals.challengeFor('goalie', period, noon + i * DAY);
				assert.equal(challenge, Goals.challengeFor('friend', period, noon + i * DAY).challenge);
				ids[period].add(challenge.id);
			}
		}
		assert(ids.day.has('famatgeometry') && ids.day.has('bothard'));
		for (const id of ['famatalgebrai', 'blitzwin', 'amc', 'target']) assert(!ids.day.has(id), id);
		assert(!ids.week.has('weekaime'));
		const week = [3, 4, 5, 9, 10, 11].map(day => Goals.challengeFor('goalie', 'week', new Date(2027, 0, day, 12).getTime()).ends);
		assert.deepEqual(week, ['2027-01-03', '2027-01-10', '2027-01-10', '2027-01-10', '2027-01-10', '2027-01-17']);
	});

	it('finishes a challenge once, and remembers it', () => {
		const news = [];
		const old = Goals.events.onNews;
		Goals.events.onNews = (userid, id, lines) => news.push(...lines);
		try {
			goTo('day', 'famatgeometry');
			for (let i = 0; i < 4; i++) answer('famat-geometry-t1-01', 'right');
			answer('famat-geometry-t1-01', 'right', { mode: 'study' });
			answer('famat-algebrai-t1-01', 'right');
			assert.equal(Goals.challengeFor('goalie', 'day').count, 4);
			assert(!news.some(line => line.includes('Daily challenge done')));
			for (let i = 0; i < 3; i++) answer('famat-geometry-t1-02', 'right');
			assert.equal(news.filter(line => line.includes('Daily challenge done')).length, 1);
			const { done, count } = Goals.challengeFor('goalie', 'day');
			assert.deepEqual([done, count, Goals.challengesDone('goalie', 'day')], [true, 5, 1]);
			assert.equal(Goals.challengeFor('goalie', 'day', Date.now() + DAY).done, false);
		} finally {
			Goals.events.onNews = old;
		}
	});

	it('knows which battles finish a challenge', () => {
		goTo('day', 'bothard');
		const count = () => Goals.challengeFor('goalie', 'day').count;
		played('battle-1', 3, 'won');
		played('battle-2', 3, 'won', { bot: 'normal' });
		played('battle-3', 3, 'lost', { bot: 'hard' });
		played('battle-4', 2, 'won', { bot: 'hard' });
		assert.equal(count(), 0);
		played('battle-5', 3, 'won', { bot: 'hard' });
		assert.equal(count(), 1);
		// one in the middle of the night before doesn't count for the next day
		assert.equal(Goals.challengeFor('goalie', 'day', Date.now() + 13 * DAY).done, false);
	});

	it('sorts questions by topic', () => {
		const topics = {
			'famat-algebraii-t5-01': 'algebra', 'famatteam-geometry-t5-01': 'geometry', 'famat-theta-t5-01': '', 'amc10a-2020-05': '',
			'mathcounts-2020-chapter-countdown-20': 'counting', 'aime1-2003-05': 'geometry', 'aime1-2003-16': '', 'nonsense': '',
		};
		for (const [qid, topic] of Object.entries(topics)) assert.equal(Topics.topicOf(qid), topic, qid);
		// every letter in the file is one it knows
		const file = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/quiz-topics.json'), 'utf8'));
		for (const [test, letters] of Object.entries(file)) assert(/^[AGCN-]+$/.test(letters), test);
	});

	it('shows topics best first in My stats, with the missed ones to study', () => {
		for (let i = 0; i < 5; i++) answer(`famat-calculus-t1-0${i + 1}`, i ? 'right' : 'wrong');
		for (let i = 1; i <= 5; i++) answer(`famat-geometry-t1-0${i}`, i > 1 ? 'wrong' : 'right');
		answer('amc8-2020-01', 'right');
		const { topics } = History.totals(History.historyOf('goalie'));
		assert.deepEqual(topics.map(t => [t.topic, t.right, t.count]), [['calculus', 4, 5], ['geometry', 1, 5]]);
		const html = Stats.renderPage('goalie');
		assert(html.includes('<b>Best:</b> Calculus, 80%'));
		assert(html.includes('<b>Work on:</b> Geometry, 20%'));
		assert(html.includes('/mystats study geometry'));
		assert(html.includes('1 of your 11 answers'));
	});

	it('is in the Quests tab, which sets up the card for a challenge', async () => {
		const room = Rooms.createChatRoom('goalstest', 'Goals Test', {});
		const user = makeUser('Goalie');
		const config = global.Config;
		global.Config = { ...config, amchomerooms: ['goalstest'] };
		try {
			const sent = [];
			const connection = user.connections[0];
			connection.send = msg => { sent.push(msg); };
			connection.sendTo = (to, msg) => { sent.push(`>${to.roomid || to}\n${msg}`); };
			await user.joinRoom(room.roomid);
			goTo('day', 'famatgeometry');
			await Chat.parse('/amchome', room, user, connection);
			assert(sent.at(-1).includes('value="/quests"') && !sent.at(-1).includes('/amchome challenge'));

			await Chat.parse('/quests', room, user, connection);
			const last = () => sent.findLast(msg => msg.startsWith('>view-amcstats') && msg.includes('pagehtml'));
			assert(last().includes('to start one') && last().includes('0 of 5'));
			assert(last().includes('value="/amchome challenge day"'));
			// its button is in a tab, so there's no room
			await Chat.parse('/amchome challenge day', null, user, connection);
			await new Promise(resolve => { setImmediate(resolve); });
			assert(sent.some(msg => msg.startsWith('>goalstest\n|uhtml|amchome|')));
			assert(!last().includes('value="/amchome challenge day"') && last().includes('ready for it'));
			assert.deepEqual([QuizGate.getLevel(user.id), QuizGate.getFamat(user.id).division], ['famat', 'Geometry']);
			// and it updates by itself
			answer('famat-geometry-t1-01', 'right');
			await new Promise(resolve => { setImmediate(resolve); });
			assert(last().includes('1 day</div>') && last().includes('1 of 5'));
		} finally {
			global.Config = config;
			user.disconnectAll();
			user.destroy();
			room.destroy();
		}
	});

	it('shows the solve streak after the name in user lists, without changing the ID', async () => {
		const room = Rooms.createChatRoom('goalstest', 'Goals Test', {});
		const user = makeUser('Goalie');
		try {
			const sent = [];
			room.send = msg => { sent.push(msg); };
			await user.joinRoom(room.roomid);
			sent.length = 0;
			assert(room.getUserList().endsWith(',' + user.getIdentity(room)));
			const day = Date.now();
			for (let i = 0; i < 12; i++) {
				setNow(day + i * DAY);
				answer('famat-geometry-t1-01', 'right');
			}
			const badge = ' \u{1F525}\u{1D7ED}\u{1D7EE}'; // 12
			assert(room.getUserList().endsWith(`Goalie${badge}`));
			assert.equal(sent.filter(msg => msg.endsWith('|goalie') && msg.includes('\u{1F525}')).length, 12);
			assert(sent.at(-1).includes(`Goalie${badge}|goalie`));
			assert.equal(toID(`Goalie${badge}`), 'goalie');
			assert(!user.getIdentityWithStatus().includes(badge), 'only in a room');
			// a day later it can still be kept, and then it's gone
			const { updateBadges } = require('../../dist/server/chat-plugins/amc-home');
			setNow(day + 12 * DAY);
			updateBadges();
			assert.equal(sent.length, 12);
			setNow(day + 13 * DAY);
			updateBadges();
			assert.equal(sent.length, 13);
			assert(room.getUserList().endsWith('Goalie'));
		} finally {
			user.disconnectAll();
			user.destroy();
			room.destroy();
		}
	});
});
