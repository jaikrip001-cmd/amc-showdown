'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Onboarding for new players', () => {
	const team = 'Weavile||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||';
	let Onboarding, QuizGate, dir, room, user, sent, others;
	let count = 0;

	/** the server's own path for a name: rename, then the login filters */
	const rename = (to, name) => to.handleRename(name, toID(name), false, '1');
	const run = (message, where = room) => Chat.parse(message, where, user, user.connections[0]);
	const cards = () => sent.filter(m => /\|uhtml(change)?\|amchome\|/.test(m));
	const tips = () => sent.filter(m => m.includes('|uhtml|amctip|'));
	const welcomed = card => card.includes('value="/tutorial skip"');
	const listen = to => {
		to.connections[0].send = msg => { sent.push(msg); };
		to.connections[0].sendTo = (_, msg) => { sent.push(msg); };
	};
	const newName = () => `New Player ${++count}`;

	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onboarding-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = [1, 2, 3].map(num => ({
			id: `onboarding-${num}`, contest: 'famat', level: 0, division: 'Geometry', round: 'February Regional', host: 'FAMAT',
			exam: `2019 February Regional (FAMAT) Geometry Individual`, year: 2019, num, of: 30, ans: 'A', sol: '',
		}));
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		global.Config = { ...global.Config, famatdata: dir, amchomerooms: ['onboardingtest'] };
		Onboarding = require('../../dist/server/onboarding');
		QuizGate = require('../../dist/server/quiz-gate');
		Chat.loadPlugins();
	});
	after(() => {
		delete global.Config.famatdata;
		delete global.Config.amchomerooms;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(async () => {
		room = Rooms.createChatRoom('onboardingtest', 'Onboarding Test', {});
		user = makeUser();
		others = [];
		sent = [];
		listen(user);
		user.joinRoom(room.roomid);
		await sleep(5);
	});
	afterEach(() => {
		for (const u of [user, ...others]) {
			u.disconnectAll();
			u.destroy();
		}
		room.destroy();
	});

	it('shows the welcome when a guest picks a new name, and not before', () => {
		assert(cards().length);
		assert(!cards().some(welcomed), 'guests get the usual card');
		rename(user, newName());
		assert(cards().at(-1).includes('|uhtml|amchome|'), 'the card moves to the bottom');
		assert(welcomed(cards().at(-1)));
	});

	it('tells a guest how to get a name, until they have one', async () => {
		const tip = card => /all of Pok&eacute;mon Showdown.*like <b>([A-Z][a-z]+[A-Z][a-z]+\d{4})<\/b>.*name="login"/.exec(card);
		const idea = tip(cards().at(-1))?.[1];
		assert(idea, cards().at(-1));
		assert(toID(idea).length <= 18);
		await run('/amchome mode blitz');
		assert.equal(tip(cards().at(-1))?.[1], idea, 'the same example when the card is drawn again');
		rename(user, newName());
		assert(!tip(cards().at(-1)));
		await run('/tutorial skip');
		assert(!tip(cards().at(-1)));
	});

	it('shows it once per name', async () => {
		const name = newName();
		rename(user, name);
		await run('/tutorial skip');
		assert(!welcomed(cards().at(-1)));
		rename(user, newName());
		assert(welcomed(cards().at(-1)), 'another new name');
		rename(user, name);
		assert(cards().at(-1).includes('|uhtmlchange|amchome|'));
		assert(!welcomed(cards().at(-1)), 'back to the first name');
	});

	it('does not welcome a name that has answered problems before', () => {
		const QuizHistory = require('../../dist/server/quiz-history');
		const name = newName();
		QuizHistory.historyOf('');
		require('../../dist/server/quiz-answers').saveAnswer({
			userid: toID(name), qid: 'amc8-2020-01', picked: 'A', result: 'right', ms: 9000, readMs: 0, mode: '1v1',
		});
		rename(user, name);
		assert(!welcomed(cards().at(-1)));
	});

	it('has steps that fit the mode', async () => {
		rename(user, newName());
		const steps = {
			battle: ['your move goes through', 'blue <b>Problems</b> menu'], skills: ['harder problems', 'blue <b>Problems</b> menu'],
			blitz: ['fast answers move first', 'Format &amp; team'], raid: ['3 players against', 'blue <b>Problems</b> menu'],
		};
		for (const mode in steps) {
			await run(`/amchome mode ${mode}`);
			for (const text of [...steps[mode], 'Invite from active']) {
				assert(cards().at(-1).split('/tutorial skip')[0].includes(text), `${mode}: ${text}`);
			}
		}
	});

	it('has a tip that fits the mode', () => {
		const tip = options => Onboarding.renderTip(options);
		assert.match(tip({}), /Wrong<\/b>: a random move, and your opponent gets a stat boost/);
		assert.match(tip({ mode: 'skills' }), /Harder is better.*Next problems from/);
		assert.match(tip({ mode: 'blitz', typed: true }), /Be fast.*priority.*Skip/);
		assert.match(tip({ mode: 'raid', typed: true }), /Be fast.*no damage to the boss.*half damage/);
		for (const mode of ['blitz', 'raid']) assert(!tip({ mode }).includes('Gear'), `${mode} has no gear`);
		for (const mode of ['battle', 'skills', 'blitz']) {
			assert.match(tip({ mode, forSwitch: true }), /you switch!.*you stay in/);
			assert(!tip({ mode, forSwitch: true }).includes('stat boost'));
		}
	});

	it('comes back with /tutorial', async () => {
		rename(user, newName());
		await run('/tutorial skip');
		await run('/tutorial');
		assert(welcomed(cards().at(-1)));
		await run('/amchome mode raid');
		assert(welcomed(cards().at(-1)), 'on every tab');
	});

	it('ends at the first battle, which has one tip with the first problem', async () => {
		rename(user, newName());
		const foe = makeUser(newName());
		others.push(foe);
		for (const u of [user, foe]) {
			QuizGate.setLevel(u.id, 'famat');
			QuizGate.setFamat(u.id, { division: '', test: '' });
		}
		const battleRoom = Rooms.createBattle({
			format: 'gen9customgame', players: [user, foe].map(u => ({ user: u, team })), challengeType: 'challenge',
		});
		try {
			assert(!welcomed(cards().at(-1)), 'the card is back to normal');
			await sleep(50);
			const battle = battleRoom.battle;
			for (const u of [user, foe]) battle.choose(u, 'team 1');
			await sleep(50);
			assert.equal(tips().length, 0, 'not before a problem is up');
			for (const turn of [1, 2]) {
				battle.choose(user, 'move 1');
				battle.choose(foe, 'move 1');
				assert.equal(tips().length, 1, `turn ${turn}`);
				for (const u of [user, foe]) battle.resolveQuiz(battle.playerTable[u.id], 'A');
				await sleep(50);
			}
			for (const text of ['your move goes through', 'Fullscreen', 'Skip', 'Report', 'Next problems from', '/tutorial close']) {
				assert(tips()[0].includes(text), text);
			}
			await run('/tutorial', battleRoom);
			assert.equal(tips().length, 2, '/tutorial in a battle shows it again');
		} finally {
			battleRoom.destroy();
		}
	});

	it('keeps the last stage of each name, and reads past a broken line', () => {
		const text = `{"userid":"a","stage":"welcome"}\n{"userid":"b","stage":"welcome"}\n{"userid":"a","stage":"done"}\n{"userid":"b","sta`;
		assert.deepEqual([...Onboarding.parseStages(text)], [['a', 'done'], ['b', 'welcome']]);
	});
});
