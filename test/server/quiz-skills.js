'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Skills', () => {
	const mon = (name, item, moves) => `${name}||${item}||${moves}|Hardy|,,,,,|||||`;
	const team = [mon('Snorlax', 'leftovers', 'tackle'), mon('Blissey', '', 'softboiled')].join(']');
	const FORMAT = 'gen9customgame@@@Skills Mod';
	const TIERS = ['Easy', 'Medium', 'Hard', 'Very hard'];
	let QuizGate, QuizSkills, QuizRatings, dir, oldData, users, room, battle, sent;

	before(() => {
		QuizGate = require('../../dist/server/quiz-gate');
		QuizSkills = require('../../dist/server/quiz-skills');
		QuizRatings = require('../../dist/server/quiz-ratings');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-skills-'));
		fs.mkdirSync(path.join(dir, 'images'));
		// one FAMAT division per tier, from far below a new player's 1500 rating to far above it
		const problems = [];
		const difficulties = {};
		for (const [division, difficulty] of [['Algebra I', 10], ['Geometry', 28], ['Algebra II', 34], ['Calculus', 50]]) {
			for (let num = 1; num <= 12; num++) {
				const id = `famat-skills-${toID(division)}-${num}`;
				problems.push({
					id, contest: 'famat', level: 0, division, round: 'March Regional', host: 'FAMAT',
					exam: `2019 March Regional ${division}`, year: 2019, num, of: 30, ans: 'A', sol: '',
				});
				difficulties[id] = { difficulty, from: 'results' };
				fs.writeFileSync(path.join(dir, 'images', `${id}.png`), Buffer.from([137, 80, 78, 71]));
			}
		}
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		fs.writeFileSync(path.join(dir, 'difficulty.json'), JSON.stringify(difficulties));
		oldData = Config.famatdata;
		Config.famatdata = dir;
	});
	after(() => {
		if (oldData === undefined) delete Config.famatdata;
		else Config.famatdata = oldData;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	const start = async (format = FORMAT) => {
		room = Rooms.createBattle({ format, players: users.map(user => ({ user, team })), challengeType: 'challenge' });
		battle = room.battle;
		sent = [];
		const write = battle.stream.write.bind(battle.stream);
		battle.stream.write = data => {
			sent.push(data);
			return write(data);
		};
		await sleep(50);
		for (const user of users) battle.choose(user, 'team 12');
		await sleep(50);
		assert.equal(battle.turn, 1);
	};
	beforeEach(() => {
		QuizRatings.reload();
		users = [makeUser('Skilled 1'), makeUser('Skilled 2')];
		for (const user of users) {
			QuizGate.setLevel(user.id, 'famat');
			QuizGate.setFamat(user.id, { division: 'Geometry', test: '' });
		}
	});
	afterEach(() => {
		for (const player of battle?.players || []) battle.clearQuiz(player);
		room?.destroy();
		room = battle = null;
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});
	const log = () => room.log.log.join('\n');
	const skills = () => sent.filter(line => line.startsWith('>quizskill'));
	/** both sides pick `choice` and answer */
	const turn = async (a, b, choice = 'move 1') => {
		battle.choose(users[0], choice);
		battle.answer(users[0], a);
		battle.choose(users[1], 'move 1');
		battle.answer(users[1], b);
		await sleep(100);
	};

	it('rewards harder questions more and punishes missing them less', () => {
		const tiers = QuizSkills.SKILL_TIERS;
		assert.deepEqual(tiers.map(t => t.name), TIERS);
		for (let i = 1; i < tiers.length; i++) {
			const [easier, harder] = [tiers[i - 1], tiers[i]];
			assert(harder.chance < easier.chance);
			assert(harder.right > easier.right);
			assert(harder.missDamage >= easier.missDamage && harder.heal <= easier.heal && harder.boost <= easier.boost);
		}
		assert.equal(tiers[tiers.length - 1].chance, 0);
		assert.deepEqual([0.9, 0.75, 0.6, 0.3, 0.1].map(c => QuizSkills.tierFor(c).name), ['Easy', 'Easy', 'Medium', 'Hard', 'Very hard']);
	});

	it('goes by the player\'s math rating', () => {
		const tier = (userid, division) => QuizSkills.tierFor(QuizSkills.chanceFor(userid,
			QuizGate.findQuestion(`famat-skills-${division}-1`))).name;
		assert.deepEqual(['algebrai', 'geometry', 'algebraii', 'calculus'].map(d => tier('skillednew', d)), TIERS);
		QuizRatings.ratings().players.set('skilledpro', {
			...QuizRatings.ratings().player('skilledpro'), math: { rating: 2000, rd: 50, volatility: 0.06 },
		});
		assert.equal(tier('skilledpro', 'algebraii'), 'Easy');
		assert.equal(tier('skilledpro', 'calculus'), 'Medium');
	});

	it('is only on in formats with the rule', () => {
		for (const id of ['gen9amcskills', 'gen9amcrandomskills', FORMAT]) assert(QuizSkills.isSkillsFormat(id), id);
		for (const id of ['gen9ou', 'gen9randombattle', 'gen9mathcountsblitz', 'gen9amcteamraid']) assert(!QuizSkills.isSkillsFormat(id), id);
	});

	it('leaves normal battles alone', async () => {
		await start('gen9customgame');
		await turn('B', 'A');
		assert.match(log(), /Skilled 1 got the answer wrong! A random move was used, and Skilled 2's Snorlax gets \+1 /);
		assert.doesNotMatch(log(), /x damage/);
		assert.deepEqual(skills(), []);
	});

	it('multiplies damage for a right answer, for that turn only', async () => {
		await start();
		QuizGate.setFamat(users[0].id, { division: 'Algebra II' });
		battle.choose(users[0], 'move 1');
		assert.equal(battle.p1.quiz.skill.name, 'Hard');
		battle.answer(users[0], 'A');
		await sleep(50);
		// not said before the other player has picked
		assert.doesNotMatch(log(), /question right/);
		battle.choose(users[1], 'move 1');
		battle.answer(users[1], 'skip');
		await sleep(100);
		assert.equal(log().match(/Skilled 1 got a hard question right: 2x damage this turn!/g).length, 1);
		assert.match(log(), /Skilled 2 didn't answer in time! A random move was used at 0\.5x damage\./);
		// each line is logged twice: for its owner, and for everyone else
		const lines = new Set(log().match(/\|-damage\|p[12]a: Snorlax\|\d+\/\d+/g));
		const lost = [...lines].map(line => /(p[12])a: Snorlax\|(\d+)\/(\d+)/.exec(line)).map(m => [m[1], m[3] - m[2]]);
		assert.equal(lost.length, 2);
		const [dealt, taken] = ['p2', 'p1'].map(side => lost.find(l => l[0] === side)[1]);
		// 2x against 0.5x is 4x; damage rolls (85% to 100%) and crits can move it
		assert(dealt / taken > 2, `${dealt} vs ${taken}`);
		await turn('A', 'A');
		assert.equal(skills().length, 4);
	});

	it('heals and boosts the opponent for a wrong answer to an easy question', async () => {
		await start();
		await turn('A', 'A');
		QuizGate.setFamat(users[0].id, { division: 'Algebra I' });
		battle.choose(users[0], 'move 1');
		battle.answer(users[0], 'B');
		await sleep(50);
		assert.match(log(), /Skilled 1 got an easy question wrong! A random move was used at 0\.5x damage, and Skilled 2's Snorlax gets \+2 /);
		assert.match(log(), /\|-boost\|p2a: Snorlax\|(atk|def|spa|spd)\|2/);
		assert.match(log(), /Skilled 2's Snorlax recovers some HP!\n[^]*\|-heal\|p2a: Snorlax\|/);
		assert.equal(battle.p1.request.isWait, 'cantUndo');
	});

	it('gives the opponent nothing for missing a hard one', async () => {
		await start();
		QuizGate.setFamat(users[0].id, { division: 'Calculus' });
		await turn('B', 'A');
		assert.match(log(), /Skilled 1 got a very hard question wrong! A random move was used\./);
		assert.doesNotMatch(log(), /\|-boost\||recovers/);
	});

	it('takes an easy question to switch, with a weak random move and nothing for the opponent after a miss', async () => {
		await start();
		battle.choose(users[0], 'switch 2');
		assert(battle.p1.quiz.forSwitch && !battle.p1.quiz.skill);
		battle.answer(users[0], 'A');
		assert.equal(battle.p1.request.choice, 'switch 2');
		battle.choose(users[1], 'switch 2');
		battle.answer(users[1], 'B');
		await sleep(100);
		assert.match(log(), /\|switch\|p1a: Blissey/);
		assert.match(log(), /Skilled 2 got the answer wrong! A random move was used at 0\.5x damage\./);
		assert.doesNotMatch(log(), /\|-boost\||question right/);
	});

	it('uses the weak random move when the turn timer runs out', async () => {
		await start();
		assert(battle.quizTimeout(battle.p1));
		assert.deepEqual(skills(), ['>quizskill p1 {"result":"blank","tier":"","damage":0.5}']);
	});

	it('colors a question for a move by its difficulty, and nothing outside Skills', async () => {
		await start();
		const boxes = [];
		battle.p1.sendRoom = data => boxes.push(data);
		battle.choose(users[0], 'move 1');
		const { skill, question } = battle.p1.quiz;
		const color = `background:${skill.colors[0]};color:#222`;
		assert.equal(skill.name, 'Medium');
		assert(boxes.find(box => /^\|uhtml\|quiz\d/.test(box)).includes(color));
		assert(QuizGate.renderFullPage(question, 40, 45, '', '', skill).includes(color));
		battle.answer(users[0], 'B');
		assert(boxes.findLast(box => /^\|uhtmlchange\|quiz\d/.test(box)).includes(color));
		for (const html of [QuizGate.renderQuestion(question), QuizGate.renderFullPage(question, 40, 45, ''),
			QuizGate.renderResolved(question, 'B', 'wrong')]) assert.doesNotMatch(html, /color:#222/);
	});

	it('shows what the picked move would hit for next to the answers', async () => {
		await start();
		const boxes = [];
		battle.p1.sendRoom = data => boxes.push(data);
		assert(!battle.p1.request.request.includes('hitPreviews'));
		battle.choose(users[0], 'move 1');
		const card = boxes.find(box => /^\|uhtml\|quiz\d/.test(box));
		const svg = Buffer.from(/svg\+xml;base64,([^"]+)/.exec(card)[1], 'base64').toString();
		// STAB 1.5x and a Medium question's 1.5x
		assert.match(svg, />2\.25x<.*>Tackle</);
		assert.doesNotMatch(svg, /<set/);
		assert.match(card, /image\/svg.*>A<.*>E<.*border-top.*Fullscreen.*Report.*Skip/);
		assert.doesNotMatch(card, /You can also type/);
		battle.answer(users[0], 'A');
		// nothing for switching
		boxes.length = 0;
		battle.choose(users[1], 'switch 2');
		assert.equal(battle.quizBadge(battle.p2, battle.p2.quiz), '');
	});

	it('puts another move\'s number on the card, or under the clock when they\'re typing', async () => {
		await start();
		const boxes = [];
		battle.p1.sendRoom = data => boxes.push(data);
		battle.choose(users[0], 'move 1');
		const hit = battle.p1.hitPreviews.moves[0];
		battle.p1.hitPreviews.moves.push({ ...hit, move: 'Body Slam', id: 'bodyslam', mult: 3 });
		battle.choose(users[0], 'move 2');
		assert(boxes.some(box => /^\|uhtmlchange\|quiz\d.*Body Slam multiplier/.test(box)));
		battle.p1.quiz.question = { ...battle.p1.quiz.question, typed: true };
		boxes.length = 0;
		battle.choose(users[0], 'move 1');
		assert(!boxes.some(box => /^\|uhtmlchange\|quiz\d/.test(box)));
		assert.match(battle.changedMove(battle.p1, battle.p1.quiz), /Tackle<\/b> would hit for <b>2\.25x/);
	});

	it('shows what the question is worth before the answer', () => {
		const tier = QuizSkills.SKILL_TIERS[0];
		const html = QuizGate.renderQuestion(QuizGate.findQuestion('famat-skills-algebrai-1'), 45, 'famat', undefined, '', false,
			QuizSkills.questionRules(tier));
		assert.match(html, /Easy for you\.<\/b> Right: your move does <b>1\.25x<\/b> damage\. Wrong: random move at 0\.5x damage, and your opponent heals 25% and gets \+2 in a random stat/);
		assert.doesNotMatch(html, /your move goes through/);
		assert(html.indexOf('Easy for you') < html.indexOf('<img'));
		// typed questions (MATHCOUNTS Target) too
		const typed = { ...QuizGate.findQuestion('famat-skills-algebrai-1'), typed: true, ans: '3/4' };
		assert.match(QuizGate.renderTypedQuestion(typed, 90, '', false, '', 'target', QuizSkills.questionRules(tier)), /Easy for you/);
	});
});

describe('Skills hit previews', () => {
	const common = require('../common');
	const preview = (foe, mine = {}) => {
		const battle = common.createBattle({ formatid: 'gen9customgame@@@Skills Mod' }, [
			[{ species: 'Garchomp', item: 'choiceband', moves: ['earthquake', 'swordsdance'], ...mine }], foe,
		]);
		battle.makeChoices('team 1', 'team 12');
		return battle;
	};
	const hit = battle => battle.p1.activeRequest.hitPreviews.moves[0];
	const names = battle => hit(battle).factors.map(f => f.name);

	it('has the player\'s own item, for both players', () => {
		const battle = preview([{ species: 'Snorlax', item: 'lifeorb', moves: ['tackle'] }, { species: 'Blissey', moves: ['tackle'] }]);
		assert.deepEqual(names(battle), ['Choice Band', 'STAB']);
		assert.equal(battle.p1.activeRequest.hitPreviews.moves[1], null);
		assert.deepEqual(battle.p2.activeRequest.hitPreviews.moves[0].factors.map(f => f.name), ['STAB', 'Life Orb']);
	});
	it('does not give away an ability or item the opponent has not shown', () => {
		const levitate = preview([{ species: 'Weezing', ability: 'levitate', moves: ['tackle'] }, { species: 'Blissey', moves: ['tackle'] }]);
		assert.equal(hit(levitate).mult, 4.5, 'super effective, as far as they know');
		const berry = preview([{ species: 'Pikachu', item: 'shucaberry', moves: ['tackle'] }, { species: 'Blissey', moves: ['tackle'] }]);
		assert(!names(berry).includes('Shuca Berry'));
		assert.equal(berry.p2.active[0].item, 'shucaberry');
		// an Air Balloon says so as it comes in
		const balloon = preview([{ species: 'Pikachu', item: 'airballoon', moves: ['tackle'] }, { species: 'Blissey', moves: ['tackle'] }]);
		assert.equal(hit(balloon).mult, 0);
	});
	it('goes by what Illusion looks like', () => {
		const battle = preview([{ species: 'Zoroark', ability: 'illusion', moves: ['tackle'] }, { species: 'Charizard', moves: ['tackle'] }]);
		assert.equal(hit(battle).mult, 0, 'Earthquake on what looks like Charizard');
	});
});

describe('Skills in the battle engine', () => {
	const { BattleStream } = require('../../dist/sim/battle-stream');
	const battleWith = item => {
		const stream = new BattleStream();
		const set = `Snorlax||${item}||seismictoss,tackle|Hardy|,,,,,|||||`;
		stream._writeLines(`>start {"formatid":"gen9customgame@@@Skills Mod","seed":"1,2,3,4"}`);
		for (const p of ['p1', 'p2']) stream._writeLines(`>player ${p} {"name":"${p}","team":"${set}"}`);
		stream._writeLines('>p1 team 1\n>p2 team 1');
		return stream;
	};
	const wrong = '>quizskill p1 {"result":"wrong","tier":"Easy","damage":0.5,"heal":0.25,"stat":"atk","boost":2}';

	it('lowers a Dunce Cap holder instead of boosting the opponent, by the same amount', () => {
		const stream = battleWith('duncecap');
		stream._writeLines(wrong);
		assert.equal(stream.battle.p1.active[0].boosts.atk, -2);
		assert.equal(stream.battle.p2.active[0].boosts.atk, 0);
	});
	it('heals 25% of max HP, up to full', () => {
		const stream = battleWith('');
		const foe = stream.battle.p2.active[0];
		foe.sethp(100);
		stream._writeLines(wrong);
		assert.equal(foe.hp, 100 + Math.floor(foe.maxhp / 4));
		foe.sethp(foe.maxhp - 5);
		stream._writeLines(wrong);
		assert.equal(foe.hp, foe.maxhp);
	});
	it('replays the same from its input log', () => {
		const stream = battleWith('');
		stream._writeLines(`${wrong}\n>p1 move 2\n>quizskill p2 {"result":"right","tier":"Hard","damage":2}\n>p2 move 2`);
		const replay = new BattleStream();
		replay._writeLines(stream.battle.inputLog.join('\n'));
		const lines = battle => battle.log.filter(line => !line.startsWith('|t:|'));
		assert.equal(replay.battle.turn, 2);
		assert.deepEqual(lines(replay.battle), lines(stream.battle));
	});
	it('counts what multiplied each hit, and shows an item only to its owner', () => {
		const stream = battleWith('choiceband');
		stream._writeLines(`${wrong}\n>p1 move 2\n>quizskill p2 {"result":"right","tier":"Hard","damage":2}\n>p2 move 2`);
		const { log } = stream.battle;
		const shown = side => {
			const i = log.findIndex((line, at) => line === `|split|${side}` && log[at + 1].startsWith('|raw|'));
			return log.slice(i + 1, i + 3).map(line => line.replace(/<[^>]+>/g, ''));
		};
		const [own, others] = shown('p2');
		assert.match(own, /Hard question 2x.*Choice Band 1\.5x.*STAB 1\.5x|Hard question 2x.*STAB 1\.5x.*Choice Band 1\.5x/);
		assert.match(others, /Hard question 2x.*STAB 1\.5x/);
		assert.doesNotMatch(others, /Choice Band/);
		assert.match(shown('p1')[0], /Missed question 0\.5x/);
	});
	it('ignores the command outside Skills formats', () => {
		const stream = new BattleStream();
		stream._writeLines(`>start {"formatid":"gen9randombattle"}\n>player p1 {"name":"a"}\n>player p2 {"name":"b"}`);
		stream._writeLines(wrong);
		assert.doesNotMatch(stream.battle.log.join('\n'), /got an easy question wrong/);
	});
});
