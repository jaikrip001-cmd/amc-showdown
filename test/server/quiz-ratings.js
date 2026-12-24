'use strict';

const assert = require('assert').strict;

describe('Ratings: Glicko-2, math, battle and question ratings', () => {
	let Glicko, Ratings;
	before(() => {
		Glicko = require('../../dist/server/glicko2');
		Ratings = require('../../dist/server/quiz-ratings');
	});

	const DAY = 24 * 60 * 60 * 1000;
	let time, n;
	beforeEach(() => {
		time = 1e12;
		n = 0;
	});
	/** a question at the AMC 10's level, with this difficulty */
	const question = (difficulty, more = {}) => ({
		id: `q${++n}`, level: 10, exam: '2020 AMC 10A', year: 2020, num: 10, ans: 'A', sol: '', difficulty,
		difficultyFrom: 'estimate', ...more,
	});
	const bookOf = questions => {
		const byId = new Map(questions.map(q => [q.id, q]));
		return new Ratings.RatingBook(id => byId.get(id) || null);
	};
	const answer = (userid, q, right, more = {}) => ({
		time: (time += 60000), userid, qid: q.id, picked: right ? 'A' : 'B', result: right ? 'right' : 'wrong',
		ms: 40000, readMs: 4000, mode: '1v1', ...more,
	});

	it("matches the worked example in Glickman's paper, game by game in the same direction", () => {
		const r = Glicko.newRating(1500, 200);
		const won = Glicko.update(r, Glicko.newRating(1400, 30), 1);
		const lost = Glicko.update(r, Glicko.newRating(1400, 30), 0);
		assert(won.rating > 1500 && lost.rating < 1500);
		assert(won.rd < 200 && lost.rd < 200);
		assert.equal(Glicko.expectedScore(r, Glicko.newRating(1500, 50)), 0.5);
		// away for a long time: the deviation grows back, up to where it started
		assert(Glicko.age(Glicko.newRating(1500, 60), 30).rd > 60);
		assert.equal(Glicko.age(Glicko.newRating(1500, 340), 1e6).rd, 350);
	});

	it('turns difficulty into a starting rating, surer for difficulties from real results', () => {
		assert.equal(Ratings.difficultyToRating(30), 1500);
		assert.equal(Ratings.difficultyToRating(10), 1000);
		assert.equal(Ratings.difficultyToRating(50), 2000);
		const book = bookOf([]);
		const guess = book.question(question(24));
		const known = book.question(question(24, { difficultyFrom: 'results' }));
		assert.equal(guess.rating.rating, 1350);
		assert(known.rating.rd < guess.rating.rd);
		assert.equal(book.question(question(undefined, { difficultyFrom: undefined })).rating.rd, 350);
	});

	it('can set a rating: only the shown one tanks, and undoing it leaves no trace', () => {
		const questions = () => {
			n = 0;
			return [...Array(60)].map((_, i) => question(20 + i % 25));
		};
		const events = questions().map((q, i) => answer('rk', q, i % 3 > 0));
		const battles = [...Array(6)].map((_, i) => ({ time: 1e12 + i * 600000 + 5, p1: 'rk', p2: 'pal', score: i % 2, format: 'x' }));
		const change = (at, kind, rating) => ({ time: 1e12 + at * 60000 + 1, userid: 'rk', kind, rating, by: 'rk' });
		const text = list => list.map(e => JSON.stringify(e)).join('\n');
		const build = changes => Ratings.buildBook(text(events), text(battles), bookOf(questions()), text(changes));
		const plain = build([]);
		const tanked = build([change(40, 'math', 0), change(20, 'battle', 0)]);
		const undone = build([change(40, 'math', 0), change(20, 'battle', 0), change(50, 'math', null), change(45, 'battle', null)]);
		const close = (a, b) => assert(Math.abs(a - b) < 0.01, `${a} is ${b}`);

		const [was, now, back] = [plain, tanked, undone].map(book => book.player('rk'));
		assert(now.math.rating < 700 && now.math.rating > 0, `answers move it from there: ${now.math.rating}`);
		assert(now.battle.rating < 400);
		assert.equal(now.answers, was.answers);
		for (const kind of ['math', 'battle']) {
			close(Ratings.realRating(now, kind).rating, was[kind].rating);
			close(back[kind].rating, was[kind].rating);
			assert(!back.real?.[kind]);
		}
		for (const book of [tanked, undone]) {
			close(book.player('pal').battle.rating, plain.player('pal').battle.rating);
			for (const [id, q] of plain.questions) close(book.questions.get(id).rating.rating, q.rating.rating);
		}
		assert([...plain.questions.values()].some(q => q.answers), 'some questions did move');
	});

	it('moves the math rating on right and wrong answers, more for a miss on an easy question', () => {
		const easy = question(14);
		const hard = question(46);
		const book = bookOf([easy, hard]);
		const missEasy = book.addAnswer(answer('a', easy, false));
		const missHard = book.addAnswer(answer('b', hard, false));
		assert(missEasy.after < missEasy.before && missHard.after < missHard.before);
		assert(missEasy.before - missEasy.after > missHard.before - missHard.after);
		const getHard = book.addAnswer(answer('c', hard, true));
		assert(getHard.after > getHard.before);
	});

	it('counts skips, timeouts and too-fast answers as misses, and leaves out repeats', () => {
		const qs = [question(30), question(30), question(30)];
		const book = bookOf(qs);
		assert(book.addAnswer(answer('a', qs[0], false, { result: 'skip', picked: '' })).after < 1500);
		const fast = book.addAnswer(answer('b', qs[1], true, { ms: 1000 }));
		assert(fast.after < fast.before, 'right but too fast to have read it');
		assert.equal(book.addAnswer(answer('b', qs[1], true)), null, 'seen before');
		assert.equal(book.addAnswer(answer('c', qs[2], false, { result: 'unanswered' })), null);
		assert.equal(book.addAnswer(answer('c', qs[0], true, { mode: 'raid' })), null);
	});

	it("only lets a player move question ratings after enough answers, and only on right or wrong", () => {
		const qs = Array.from({ length: Ratings.MIN_ANSWERS + 3 }, () => question(30));
		const book = bookOf(qs);
		for (let i = 0; i < Ratings.MIN_ANSWERS; i++) {
			const e = book.addAnswer(answer('a', qs[i], false));
			assert.equal(e.questionAfter, e.questionBefore);
		}
		const miss = book.addAnswer(answer('a', qs.at(-3), false));
		assert(miss.questionAfter > miss.questionBefore, 'a miss makes the question harder');
		assert.equal(qs.at(-3).difficulty, Math.round(Ratings.ratingToDifficulty(miss.questionAfter)));
		const skip = book.addAnswer(answer('a', qs.at(-2), false, { result: 'skip', picked: '' }));
		assert.equal(skip.questionAfter, skip.questionBefore, 'a skip says nothing about the question');
		const right = book.addAnswer(answer('a', qs.at(-1), true));
		assert(right.questionAfter < right.questionBefore, 'a weaker player getting it makes it easier');
	});

	it('gives a small bonus for beating the expected time', () => {
		const q = question(30);
		const book = bookOf([q, question(30)]);
		assert.equal(book.expectedMs(q), 0.5 * 1000 * require('../../dist/server/quiz-gate').secondsFor(q));
		const quick = book.addAnswer(answer('a', q, true, { ms: 6000 }));
		const slow = book.addAnswer(answer('b', q, true, { ms: 200000 }));
		assert(quick.bonus > 0 && quick.bonus <= Ratings.TIME_BONUS);
		assert.equal(slow.bonus, 0);
	});

	it('finds roughly how good a player is, and how hard the questions are', () => {
		let seed = 7;
		const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
		const qs = Array.from({ length: 400 }, (_, i) => question(10 + (i % 41)));
		const book = bookOf(qs);
		const skill = { strong: 1800, weak: 1200 };
		for (const [userid, r] of Object.entries(skill)) {
			for (const q of qs) {
				const p = 1 / (1 + Math.exp(-(r - Ratings.difficultyToRating(q.difficulty)) / 173.7178));
				book.addAnswer(answer(userid, q, rng() < p));
			}
		}
		const strong = book.current('strong', time).math;
		const weak = book.current('weak', time).math;
		assert(Math.abs(strong.rating - 1800) < 150, `strong: ${strong.rating}`);
		assert(Math.abs(weak.rating - 1200) < 150, `weak: ${weak.rating}`);
		assert(strong.rd < 120, `rd: ${strong.rd}`);
	});

	it('picks questions near the math rating, however many easy ones there are', () => {
		let seed = 11;
		const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
		// lots of easy questions, a few hard ones: like the real data
		const qs = [...Array.from({ length: 2000 }, (_, i) => question(20 + (i % 10))),
			...Array.from({ length: 60 }, (_, i) => question(40 + (i % 10)))];
		const book = bookOf(qs);
		book.players.set('top', { ...book.player('top'), math: Glicko.newRating(1900, 60) });
		const match = book.match('top');
		const picked = [];
		for (let i = 0; i < 200; i++) {
			const target = match.target(rng);
			picked.push(qs.map(q => ({ q, off: Math.abs(match.ratingOf(q) - target) })).sort((a, b) => a.off - b.off)[0].q);
		}
		const hard = picked.filter(q => q.difficulty >= 40).length;
		assert(hard > 120, `only ${hard} of 200 were hard`);
		// a new player hasn't shown anything yet, so the aim is spread wide
		const aims = Array.from({ length: 500 }, () => book.match('new').target(rng));
		assert(aims.some(t => t < 1100) && aims.some(t => t > 1700));
	});

	it('aims well below the rating for a switch question', () => {
		let seed = 5;
		const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
		const book = bookOf([]);
		book.players.set('p', { ...book.player('p'), math: Glicko.newRating(1600, 60) });
		const avg = easy => {
			let sum = 0;
			for (let i = 0; i < 400; i++) sum += book.match('p').target(rng, easy);
			return sum / 400;
		};
		assert(Math.abs(avg(false) - 1530) < 40);
		assert(Math.abs(avg(true) - 1200) < 40);
	});

	it("doesn't count skipping a switch question as a miss, but does count answering it", () => {
		const qs = [question(15), question(15), question(15)];
		const book = bookOf(qs);
		assert.equal(book.addAnswer(answer('a', qs[0], false, { result: 'skip', picked: '', forSwitch: true })), null);
		assert.equal(book.addAnswer(answer('a', qs[1], false, { result: 'timeout', picked: '', forSwitch: true })), null);
		const miss = book.addAnswer(answer('a', qs[2], false, { forSwitch: true }));
		assert(miss.after < miss.before, 'missing an easy question still costs');
	});

	it('rates ranked battles separately from math', () => {
		const book = bookOf([]);
		const change = book.addBattle({ time, p1: 'a', p2: 'b', score: 1, format: 'gen9randombattle' });
		assert(change.p1[1] > 1500 && change.p2[1] < 1500);
		assert.equal(book.player('a').battles, 1);
		assert.equal(book.player('a').math.rating, 1500);
		const later = book.current('a', time + 100 * DAY);
		assert(later.battle.rd > book.player('a').battle.rd);
	});

	it('reads the saved logs, skipping lines it cannot read', () => {
		const q = question(30);
		const book = bookOf([q]);
		const answers = [JSON.stringify(answer('a', q, true)), 'not json', ''].join('\n');
		const ranked = [JSON.stringify({ time, p1: 'a', p2: 'b', score: 0, format: 'x' }), '{"p1":"a"}'].join('\n');
		Ratings.buildBook(answers, ranked, book);
		assert.equal(book.player('a').answers, 1);
		assert.equal(book.player('a').battles, 1);
		assert.equal(book.player('b').battles, 1);
	});
});

describe('Ratings: difficulty.json and picking from the real question bank', () => {
	const fs = require('fs');
	const os = require('os');
	const path = require('path');
	let QuizGate, dir;
	const prob = num => ({
		id: `famat-geometry-t1-${num}`, contest: 'famat', level: 0, division: 'Geometry', round: 'State', host: 'FAMAT',
		exam: '2019 State (FAMAT) Geometry Individual', year: 2019, num, of: 40, ans: 'A', sol: '',
	});
	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-ratings-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = Array.from({ length: 40 }, (_, i) => prob(i + 1));
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		const difficulty = {};
		for (const p of problems) difficulty[p.id] = { difficulty: 10 + p.num, from: p.num % 2 ? 'results' : 'estimate' };
		difficulty['famat-geometry-t1-40'] = 50;
		fs.writeFileSync(path.join(dir, 'difficulty.json'), JSON.stringify(difficulty));
		global.Config = { ...global.Config, famatdata: dir };
		QuizGate = require('../../dist/server/quiz-gate');
	});
	after(() => {
		delete global.Config.famatdata;
		QuizGate.setMatcher(userid => require('../../dist/server/quiz-ratings').ratings().match(userid));
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it('reads difficulties with and without where they came from', () => {
		const bank = QuizGate.famatBank();
		const q1 = bank.find(q => q.num === 1);
		assert.equal(q1.difficulty, 11);
		assert.equal(q1.difficultyFrom, 'results');
		assert.equal(bank.find(q => q.num === 2).difficultyFrom, 'estimate');
		const q40 = bank.find(q => q.num === 40);
		assert.equal(q40.difficulty, 50);
		assert.equal(q40.difficultyFrom, 'estimate');
		assert.equal(QuizGate.savedDifficulties(dir).get(q1.id), 11);
	});

	it('picks among the questions nearest the aim', () => {
		QuizGate.setLevel('ratingtester', 'famat');
		QuizGate.setFamat('ratingtester', { division: 'Geometry', test: '' });
		const Ratings = require('../../dist/server/quiz-ratings');
		QuizGate.setMatcher(() => ({ target: () => Ratings.difficultyToRating(45), ratingOf: q => Ratings.difficultyToRating(q.difficulty) }));
		for (let i = 0; i < 30; i++) {
			const q = QuizGate.pickQuestion('ratingtester', new Set());
			assert(Math.abs(q.difficulty - 45) <= 6, `picked difficulty ${q.difficulty}`);
		}
	});
});

describe('Ratings: in a battle', () => {
	const fs = require('fs');
	const os = require('os');
	const path = require('path');
	const { makeUser } = require('../users-utils');
	const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });
	const mon = name => `${name}||lifeorb||swordsdance,knockoff,iceshard,iciclecrash|Jolly|,252,,,4,252|||||`;
	const team = [mon('Weavile'), mon('Sneasler')].join(']');
	let QuizGate, Ratings, dir, users, room, battle, sent;

	before(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'famat-battle-'));
		fs.mkdirSync(path.join(dir, 'images'));
		const problems = Array.from({ length: 80 }, (_, i) => ({
			id: `rated-${i}`, contest: 'famat', level: 0, division: 'Geometry', round: 'State', host: 'FAMAT',
			exam: '2019 State (FAMAT) Geometry Individual', year: 2019, num: i + 1, of: 80, ans: 'A', sol: '',
		}));
		for (const p of problems) fs.writeFileSync(path.join(dir, 'images', `${p.id}.png`), Buffer.from([137, 80, 78, 71]));
		fs.writeFileSync(path.join(dir, 'problems.idx'), JSON.stringify({ problems }));
		global.Config = { ...global.Config, famatdata: dir };
		QuizGate = require('../../dist/server/quiz-gate');
		Ratings = require('../../dist/server/quiz-ratings');
	});
	after(() => {
		delete global.Config.famatdata;
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(async () => {
		users = [makeUser('Rating Tester One'), makeUser('Rating Tester Two')];
		sent = new Map(users.map(u => [u.id, []]));
		for (const user of users) {
			const orig = user.sendTo.bind(user);
			user.sendTo = (roomid, data) => {
				sent.get(user.id).push(String(data));
				return orig(roomid, data);
			};
			QuizGate.setLevel(user.id, 'famat');
			QuizGate.setFamat(user.id, { division: 'Geometry', test: '' });
		}
		room = Rooms.createBattle({
			format: 'gen9customgame', players: users.map(user => ({ user, team })), rated: 1,
		});
		battle = room.battle;
		await sleep(50);
		for (const user of users) battle.choose(user, 'team 12');
		await sleep(50);
	});
	afterEach(() => {
		room?.destroy();
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});

	it('still gives an easy question for switching, and saves it as one', async () => {
		const [u1] = users;
		// rate the questions so the easy fifth (16 of 80) is clear
		for (const q of QuizGate.famatBank()) q.difficulty = 10 + q.num;
		const easy = new Set(QuizGate.easyQuestions(QuizGate.famatBank()).map(q => q.id));
		const strong = require('../../dist/server/glicko2').newRating(2200, 60);
		Ratings.ratings().players.set(u1.id, { ...Ratings.ratings().player(u1.id), math: strong });
		const saved = [];
		const listen = a => saved.push(a);
		require('../../dist/server/quiz-answers').onSaved.push(listen);
		try {
			battle.choose(u1, 'switch 2');
			const quiz = battle.playerTable[u1.id].quiz;
			assert(quiz?.forSwitch, 'a switch question is up');
			assert(easy.has(quiz.question.id), `${quiz.question.id} is one of the easy ones, even for a strong player`);
			battle.answer(u1, 'skip');
			const mine = saved.find(a => a.userid === u1.id);
			assert.equal(mine.forSwitch, true);
			assert.equal(mine.result, 'skip');
		} finally {
			const list = require('../../dist/server/quiz-answers').onSaved;
			list.splice(list.indexOf(listen), 1);
			for (const q of QuizGate.famatBank()) delete q.difficulty;
		}
	});

	it('moves the math rating with answers, shows the change, and saves the ranked result', async () => {
		const [u1, u2] = users;
		const before = 1500;
		const battlesBefore = 9;
		// at the bottom of Porygon, and one battle short of a first battle rank
		Ratings.ratings().players.set(u1.id, {
			...Ratings.ratings().player(u1.id), math: require('../../dist/server/glicko2').newRating(1500, 200), answers: 50, battles: 9,
		});
		battle.choose(u1, 'move 1');
		const quiz = battle.playerTable[u1.id].quiz;
		assert(quiz, 'a question is up');
		await sleep(10);
		battle.answer(u1, 'B');
		assert(Ratings.ratings().player(u1.id).math.rating < before, 'a miss lowers it');
		battle.forfeit(u2);
		await sleep(50);
		assert(sent.get(u1.id).some(m => m.includes('Your math rating:')));
		assert(sent.get(u1.id).some(m => m.includes('You ranked down:') && m.includes('Porygon') && m.includes('Slowpoke')));
		const ranked = room.log.log.find(line => line.includes('Battle ratings:'));
		assert(/Slowpoke|Porygon|Gyarados/.test(ranked) && ranked.includes('Unown'), 'a rank for the one with 10 battles only');
		const r = Ratings.ratings().player(u1.id);
		assert.equal(r.battles, battlesBefore + 1);
		assert(r.battle.rating > 1500, 'the winner goes up');
		assert(Ratings.ratings().player(u2.id).battle.rating < 1500);
	});
});
