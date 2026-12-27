'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Typed answers', () => {
	let grade, showAnswer;
	before(() => {
		const TypedAnswers = require('../../dist/server/typed-answers');
		grade = (key, typed, unit) => TypedAnswers.gradeAnswer(key, typed, unit).result;
		showAnswer = TypedAnswers.showAnswer;
	});
	const check = (expected, cases) => {
		for (const [key, typed, unit] of cases) assert.equal(grade(key, typed, unit), expected, `${key} <- ${typed} (${unit || ''})`);
	};

	it('takes any finished form of the right value', () => {
		check('right', [
			['3/4', '0.75'], ['3/4', '.75'], ['3/4', '75%'], ['5 1/4', '21/4', 'hours'], ['5 1/4', '5.25'], ['1 1/4', '1 1/4', 'cups'],
			['−105', '-105'], ['50,500', '50500'], ['123,475,869', '123475869'], ['2.40', '$2.4', '$'], ['1/30,000', '1/30000'],
			['sqrt(85)', '√85'], ['(2sqrt(5))/5', '2√5/5'], ['(2sqrt(5))/5', '2/5 sqrt5'], ['32πsqrt(3)', '32sqrt3 pi'],
			['7π/3', '7/3 pi'], ['3π/2', '1.5pi'], ['25/π', '25/pi'], ['3+2sqrt(2)', '2√2 + 3'], ['(2, 3)', '2,3'],
			['3, 5, 7', '7, 3 and 5'], ['2:3', '2 to 3'], ['1:30 p.m.', '1:30 PM'], ['Tuesday', 'tuesday'], ['3.2 × 10^5', '3.2x10^5'],
		]);
	});
	it('ignores the question\'s own unit, and only that one', () => {
		check('right', [['12', '12 cm', 'cm'], ['40', '40 square cm', 'cm^2'], ['80', '80%', '%'], ['15', '15 degrees', 'degrees']]);
		check('retry', [['12', '12 inches', 'cm']]);
	});
	it('ignores a stray %, $ or °', () => {
		check('right', [
			['4', '4%'], ['4', '4 percent'], ['0.04', '4%'], ['1/25', '4%'], ['15', '15°'], ['15', '15°', 'cm'], ['12', '$12'],
			['12', '12$'], ['12', '12 $', '$'], ['3π', '3pi°'],
		]);
		check('wrong', [['4', '5%'], ['4', '4%', 'cm'], ['4', '0.04'], ['15', '16°']]);
		check('wrong', [['80', '0.8', '%']]);
	});
	it('doesn\'t take rounded or different values', () => {
		check('wrong', [['1/3', '0.33'], ['1/3', '0.3333333333'], ['sqrt(85)', '9.219544457'], ['36π', '36'], ['(2, 3)', '(3, 2)'], ['5 1/4', '51/4'], ['12.5', '125'], ['2.1', '21']]);
	});
	it('sends back unfinished and unreadable answers, right or not', () => {
		check('retry', [
			['391', '17*23'], ['390', '17*23'], ['40', '17+23'], ['1024', '2^10'], ['3/4', '6/8'], ['4/5', '6/8'], ['5', '10/2'],
			['2sqrt(3)', 'sqrt12'], ['7', 'sqrt49'], ['12', '3(4)'], ['0', '5-5'], ['320000', '3.2x10^5'], ['5', '1/0'], ['12', 'twelve'],
			['50,500', '50,50'], ['4', '<b>4</b>'], ['1:30 p.m.', '1:30'], ['4', '4'.repeat(80)],
		]);
		assert.equal(grade('4', '  '), 'blank');
	});
	it('reads expressions, times, dates and words', () => {
		check('right', [
			['4k', '4*k'], ['x+2', '2 + x'], ['72/c', '72/c days', 'days'], ['(3b)/g', '3b/g', 'boys'], ['9a^6b^2', '9b^2a^6'],
			['m/(m−1)', '-m/(1-m)'], ['5x + 4y = −13', '-4y - 13 = 5x'], ['C^2/(4π)', 'c^2/4/pi'], ['4a+asqrt(5)', 'a(4+sqrt5)'],
			['2x', 'y=2x'], ['s^2sqrt(2)', 's^2√2 units^2', 'units^2'], ['21π/2', '21/2 pi sq in', 'sq inches'],
			['4:30', '4:30 PM', 'p.m.'], ['4:30', '4:30', 'p.m.'], ['9:00', '9 am', 'a.m.'], ['2:05', '2:05'], ['October 30', 'october 30'],
			['20 (June)', '20'], ['54.4 (°F)', '54.4'], ['A, A, D, C', 'AADC'], ['CD', 'cd'], ['2^70,000', '2^70000'],
		]);
		check('wrong', [
			['4k', '4m'], ['4k', '4'], ['x+2', 'x-2'], ['5x + 4y = −13', '5x+4y=13'], ['CD', 'DC'], ['4:30', '4:30 am', 'p.m.'],
			['4:30', '4:31', 'p.m.'], ['B', 'C'], ['Tuesday', 'Thursday'],
		]);
		check('retry', [['4k', '4k)'], ['x+2', '$$'], ['5x + 4y = −13', '5x+4y']]);
	});
	it('takes the other accepted answers without letting them change what a miss is', () => {
		const { gradeAnswer } = require('../../dist/server/typed-answers');
		assert.equal(gradeAnswer('October 30', '10/30', '', ['10/30']).result, 'right');
		assert.equal(gradeAnswer('CD', 'dc', '', ['DC']).result, 'right');
		assert.equal(gradeAnswer('B', 'C', 'point', ['(15, 4)']).result, 'wrong');
		assert.equal(gradeAnswer('1955', '55', '', ['‘55']).result, 'right');
	});
	it('shows keys readably', () => {
		assert.equal(showAnswer('2sqrt(13)', 'units^2'), '2√13 units²');
		assert.equal(showAnswer('2.40', '$'), '$2.40');
		assert.equal(showAnswer('80', '%'), '80%');
	});
});

describe('MATHCOUNTS Blitz', () => {
	let QuizGate, QuizAnswers, QuizRatings, dir, oldData, users, room, battle;
	const saved = [];
	const onSaved = answer => saved.push(answer);

	before(() => {
		QuizGate = require('../../dist/server/quiz-gate');
		QuizAnswers = require('../../dist/server/quiz-answers');
		QuizRatings = require('../../dist/server/quiz-ratings');
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'quiz-blitz-'));
		fs.mkdirSync(path.join(dir, '2024'));
		const entry = (level, round, use, number, year = 2024) => {
			const id = `${year}-${level}-${round}-${String(number).padStart(2, '0')}`.toLowerCase();
			fs.writeFileSync(path.join(dir, '2024', `${id}.png`), Buffer.from([137, 80, 78, 71]));
			return { id, year, level, round, use, number, answer: '3/4', unit: 'cm', image: `2024/${id}.png` };
		};
		const first = [];
		for (let n = 1; n <= 30; n++) first.push(entry('State', 'Sprint', ['blitz'], n));
		first[0].solution = first[0].image;
		first[1].solution = '../../etc/passwd.png';
		first.push(entry('State', 'Target', ['main', 'skills'], 1), entry('State', 'Team', ['raid'], 1));
		first.push({ ...entry('State', 'Sprint', ['blitz'], 99), image: '../../etc/passwd.png' });
		fs.writeFileSync(path.join(dir, 'problems-2024.json'), JSON.stringify(first));
		fs.writeFileSync(path.join(dir, 'problems-2023.json'), JSON.stringify([entry('School', 'Countdown', ['blitz'], 5, 2023)]));
		fs.writeFileSync(path.join(dir, 'problems-broken.json'), '{');
		fs.writeFileSync(path.join(dir, 'difficulty.json'), JSON.stringify({ '2024-state-sprint-02': { difficulty: 41, from: 'results' } }));
		oldData = Config.mathcountsdata;
		Config.mathcountsdata = dir;
		QuizAnswers.onSaved.push(onSaved);
	});
	after(() => {
		if (oldData === undefined) delete Config.mathcountsdata;
		else Config.mathcountsdata = oldData;
		QuizAnswers.onSaved.splice(QuizAnswers.onSaved.indexOf(onSaved), 1);
		fs.rmSync(dir, { recursive: true, force: true });
	});
	beforeEach(async () => {
		saved.length = 0;
		users = [makeUser('Blitzer 1'), makeUser('Blitzer 2')];
		room = Rooms.createBattle({
			format: 'gen9mathcountsblitz', players: users.map(user => ({ user, team: '' })), challengeType: 'challenge',
		});
		battle = room.battle;
		await sleep(100);
		assert.equal(battle.turn, 1);
	});
	afterEach(() => {
		for (const player of battle.players) battle.clearQuiz(player);
		room?.destroy();
		for (const user of users) {
			user.disconnectAll();
			user.destroy();
		}
	});

	it('loads every problems file, and uses only Sprint and Countdown', () => {
		assert.equal(QuizGate.mathcountsBank().length, 33);
		assert.equal(QuizGate.blitzBank().length, 31);
		const q = QuizGate.findQuestion('mathcounts-2024-state-sprint-01');
		assert(QuizGate.hasSolution(q));
		assert(!QuizGate.hasSolution(QuizGate.findQuestion('mathcounts-2024-state-sprint-02')));
		assert(QuizGate.blitzBank().every(q => ['Sprint', 'Countdown'].includes(q.round)));
	});
	it('gives questions their saved difficulty, or an estimate', () => {
		const q = QuizGate.findQuestion('mathcounts-2024-state-sprint-02');
		assert.deepEqual([q.difficulty, q.difficultyFrom], [41, 'results']);
		const other = QuizGate.findQuestion('mathcounts-2024-state-sprint-30');
		assert.deepEqual([other.difficulty, other.difficultyFrom], [28, 'estimate']);
	});
	it('counts Blitz answers toward ratings', () => {
		const book = new QuizRatings.RatingBook();
		const effect = book.addAnswer({
			time: 1, userid: 'x', qid: 'mathcounts-2024-state-sprint-02', picked: '3/4', result: 'right', ms: 9000, readMs: 3000, mode: 'blitz',
		});
		assert(effect.after > effect.before);
	});
	it('turns the timer on and gives every question 45 seconds, however late the move was', () => {
		assert(battle.timer.timerRequesters.size);
		battle.p1.turnSecondsLeft = 5;
		battle.choose(users[0], 'move 1');
		assert.equal(battle.p1.quiz.total, 45);
		assert(battle.p1.turnSecondsLeft >= 45);
		assert(battle.p1.secondsLeft >= 45);
	});
	it('sends an unfinished answer back, then takes the fixed one', async () => {
		battle.choose(users[0], 'move 1');
		const quiz = battle.p1.quiz;
		battle.answer(users[0], `6/8 ${quiz.question.id}`);
		assert.equal(battle.p1.quiz, quiz);
		assert.match(quiz.note, /^6\/8: Simplify/);
		battle.answer(users[0], ` ${quiz.question.id}`);
		assert.equal(battle.p1.quiz, quiz);
		battle.answer(users[0], `0.75 cm ${quiz.question.id}`);
		assert.equal(battle.p1.quiz, null);
		assert.equal(battle.p1.request.choice, 'move 1');
		assert.equal(battle.p1.quizLog[0].outcome, 'correct');
		battle.choose(users[1], 'move 1');
		battle.answer(users[1], '3/4');
		await sleep(100);
		assert(battle.turn >= 2 || battle.players.some(p => p.request.isWait === false));
	});
	it('gives a random move and a boost for a wrong answer, and none for a skip', async () => {
		battle.choose(users[0], 'move 1');
		battle.answer(users[0], '5');
		assert.equal(battle.p1.request.isWait, 'cantUndo');
		battle.choose(users[1], 'move 1');
		battle.answer(users[1], 'skip');
		await sleep(100);
		const log = room.log.log.join('\n');
		assert.match(log, /Blitzer 1 got the answer wrong/);
		assert.match(log, /Blitzer 2 didn't answer in time/);
	});
	it('says nothing about an answer until both moves are locked in', async () => {
		const log = () => room.log.log.join('\n');
		const before = log();
		battle.choose(users[0], 'move 1');
		battle.answer(users[0], '5');
		await sleep(100);
		assert.equal(log(), before, 'a wrong answer is not in the public log');
		battle.choose(users[1], 'move 1');
		battle.answer(users[1], '3/4');
		await sleep(100);
		const lines = log().slice(before.length);
		assert.match(lines, /Blitzer 1 got the answer wrong! A random move was used, and Blitzer 2's .+ gets \+1/);
		assert(lines.indexOf('got the answer wrong') < lines.indexOf('|move|'));
		assert.equal(lines.match(/got the answer wrong/g).length, 1);
	});
	it('shows each player only their own priority number, once the turn starts', () => {
		const common = require('../common');
		const mons = [
			[{ species: 'Sableye', ability: 'prankster', item: 'laggingtail', moves: ['thunderwave', 'fakeout', 'knockoff'] }],
			[{ species: 'Rillaboom', ability: 'grassysurge', moves: ['grassyglide', 'dragontail', 'grassyterrain'] }],
		];
		const blitz = common.createBattle({ formatid: 'gen9customgame@@@MATHCOUNTS Blitz Mod' }, mons);
		blitz.makeChoices();
		const turn = (a, b) => {
			const from = blitz.log.length;
			blitz.makeChoices(a, b);
			const lines = blitz.log.slice(from);
			const at = lines.map((line, i) => line.includes('Your priority') ? i : -1).filter(i => i >= 0);
			assert.equal(at.length, 2);
			assert(at.every(i => i < lines.findIndex(line => line.startsWith('|move|'))));
			// nothing in the public copy
			assert(at.every(i => lines[i + 1] === ''));
			return ['p1', 'p2'].map(side => lines[at.find(i => lines[i - 1] === `|split|${side}`)].replace(/<[^>]+>/g, ''));
		};
		let [p1, p2] = turn('move thunderwave', 'move grassyterrain');
		assert.match(p1, /\+1 Your priority: Thunder Wave 0, Prankster \+1Lagging Tail: you go last/);
		assert.match(p2, /\|0 Your priority: Grassy Terrain 0On a tie with your opponent, the faster/);
		[p1, p2] = turn('move fakeout', 'move grassyglide');
		assert.match(p1, /\+3 Your priority: Fake Out \+3/);
		assert.match(p2, /\+1 Your priority: Grassy Glide 0, Grassy Terrain \+1/);
		[, p2] = turn('move knockoff', 'move dragontail');
		assert.match(p2, /-6 Your priority: Dragon Tail -6/);
	});
	describe('the race for priority', () => {
		const { BattleStream } = require('../../dist/sim/battle-stream');
		// Regieleki is far faster than Snorlax, so only priority puts Snorlax first
		const start = (move = 'tackle') => {
			const stream = new BattleStream();
			const set = (species, ability, moves) => `${species}|||${ability}|${moves}|Hardy|,,,,,|||||`;
			stream._writeLines('>start {"formatid":"gen9customgame@@@MATHCOUNTS Blitz Mod","seed":"1,2,3,4"}');
			stream._writeLines(`>player p1 {"name":"Slow","team":"${set('Snorlax', 'thickfat', `${move},rest`)}]${set('Blissey', '', 'rest')}"}`);
			stream._writeLines(`>player p2 {"name":"Fast","team":"${set('Regieleki', 'transistor', 'electroweb,protect')}]${set('Zapdos', '', 'rest')}"}`);
			stream._writeLines('>p1 team 12\n>p2 team 12');
			return stream;
		};
		const play = (stream, lines) => {
			const from = stream.battle.log.length;
			stream._writeLines(lines);
			const log = stream.battle.log.slice(from);
			return { log: log.join('\n'), first: log.find(line => line.startsWith('|move|'))?.split('|')[2] };
		};
		const plain = text => text.replace(/<[^>]+>/g, '');
		it('gives every right answer its own number, for one turn', () => {
			const stream = start();
			let turn = play(stream, '>quizpriority p1 28 19400 Medium\n>p1 move 1\n>quizpriority p2 20 14800 Easy\n>p2 move 1');
			assert.equal(turn.first, 'p1a: Snorlax');
			assert.match(plain(turn.log), /\+28 Slow got a Medium question right in 19\.4s[^]*\+20 Fast got an Easy question right in 14\.8s/);
			assert.match(plain(turn.log), /\+28 Your priority: Tackle 0, Right answer \+28On a tie/);
			turn = play(stream, '>p1 move 1\n>p2 move 1');
			assert.equal(turn.first, 'p2a: Regieleki');
			assert.doesNotMatch(turn.log, /question right|Right answer/);
			const replay = new BattleStream();
			replay._writeLines(stream.battle.inputLog.join('\n'));
			const lines = battle => battle.log.filter(line => !line.startsWith('|t:|'));
			assert.deepEqual(lines(replay.battle), lines(stream.battle));
		});
		it('gives it even if the opponent missed', () => {
			for (const miss of ['blank', 'wrong atk']) {
				const turn = play(start(), `>quizpriority p1 1 44900 Easy\n>p1 move 1\n>quizresult p2 ${miss}\n>p2 move 1`);
				assert.equal(turn.first, 'p1a: Snorlax');
			}
		});
		it('says nothing before both moves are in', () => {
			const { log } = play(start(), '>quizpriority p1 28 19400 Medium\n>p1 move 1');
			assert.equal(log, '');
		});
		it('gives nothing for a miss or a switch, and leaves a tie to Speed', () => {
			for (const [lines, said] of [
				['>quizpriority p1 28 19400 Medium\n>quizresult p1 wrong atk\n>p1 move 1\n>p2 move 1', /^$/],
				['>quizpriority p1 28 19400 Medium\n>quizpriority p1 0 1\n>p1 switch 2\n>p2 move 1', /^$/],
				['>quizpriority p1 28 19400 Medium\n>p1 switch 2\n>p2 move 1', /^$/],
				['>quizpriority p1 28 19400 Medium\n>p1 move 1\n>quizpriority p2 28 19400 Medium\n>p2 move 1', /Slow[^]*Fast|Fast[^]*Slow/],
			]) {
				const turn = play(start(), lines);
				assert.equal(turn.first, 'p2a: Regieleki', lines);
				assert.match(plain(turn.log).split('\n').filter(line => line.includes('question right')).join('\n'), said);
			}
		});
		it('goes before Protect, and ignores Trick Room unless the numbers are the same', () => {
			let turn = play(start(), '>quizpriority p1 180 900 Very hard\n>p1 move 1\n>p2 move 2');
			assert.equal(turn.first, 'p1a: Snorlax');
			assert.match(turn.log, /\|-damage\|p2a: Regieleki/);
			for (const [p1, p2, first] of [[20, 180, 'p2a: Regieleki'], [28, 28, 'p1a: Snorlax']]) {
				const stream = start();
				stream.battle.field.addPseudoWeather('trickroom', stream.battle.p1.active[0]);
				turn = play(stream, `>quizpriority p1 ${p1} 9000 Easy\n>p1 move 1\n>quizpriority p2 ${p2} 900 Easy\n>p2 move 1`);
				assert.equal(turn.first, first);
			}
		});
		it('lets Pursuit catch a switch, however big the number', () => {
			const stream = start('pursuit');
			const turn = play(stream, '>quizpriority p1 180 900 Very hard\n>p1 move 1\n>p2 switch 2');
			const lines = turn.log.split('\n');
			assert(lines.findIndex(line => line.startsWith('|move|p1a')) < lines.findIndex(line => line.startsWith('|switch|p2a')), turn.log);
		});
		it('does not let Psychic Terrain block the faster move', () => {
			const stream = start();
			stream.battle.field.setTerrain('psychicterrain', stream.battle.p1.active[0]);
			const turn = play(stream, '>quizpriority p1 28 19400 Medium\n>p1 move 1\n>p2 move 1');
			assert.equal(turn.first, 'p1a: Snorlax');
			assert.match(turn.log, /\|-damage\|p2a: Regieleki/);
		});
	});
	describe('Dazzling, Queenly Majesty and Armor Tail', () => {
		const common = require('../common');
		const FORMAT = 'gen9customgame@@@MATHCOUNTS Blitz Mod';
		const attacker = extra => ({ species: 'Dragonite', ability: 'innerfocus', moves: ['extremespeed', 'protect', 'tackle'], ...extra });
		const make = (holder, extra = {}, formatid = FORMAT) => common.createBattle({ formatid }, [
			[attacker(extra)], [{ species: 'Blissey', moves: ['softboiled'], ...holder }, { species: 'Blissey', moves: ['softboiled'] }],
		]);
		const firstMove = (battle, a, b) => {
			const from = battle.log.length;
			battle.makeChoices(a, b);
			return battle.log.slice(from).find(line => line.startsWith('|move|')).split('|')[2];
		};
		const own = battle => battle.log.findLast(line => line.includes('Your priority</b>: Extreme Speed')).replace(/<[^>]+>/g, '');

		for (const ability of ['dazzling', 'queenlymajesty', 'armortail']) {
			it(`${ability}: -5 for the opponent's moves instead of blocking them`, () => {
				const battle = make({ ability });
				battle.makeChoices();
				const hidden = battle.p1.activeRequest.priorities.map(move => move.priority);
				assert.deepEqual(hidden, [2, 4, 0]);
				// Blissey is far slower than Dragonite
				assert.equal(firstMove(battle, 'move extremespeed', 'move softboiled'), 'p2a: Blissey');
				assert(battle.p2.active[0].hp < battle.p2.active[0].maxhp);
				assert.match(own(battle), /-3 Your priority: Extreme Speed \+2, Opponent's .+ -5/);
				assert.equal(battle.log.filter(line => line.includes('-ability|p2a: Blissey')).length, 1);
				// now that it's been shown, it counts
				assert.deepEqual(battle.p1.activeRequest.priorities.map(move => move.priority), [-3, -1, -5]);
				battle.makeChoices('move extremespeed', 'move softboiled');
				assert.equal(battle.log.filter(line => line.includes('-ability|p2a: Blissey')).length, 1);
			});
		}
		it('is ignored by Mold Breaker, and gone once the holder leaves', () => {
			let battle = make({ ability: 'dazzling' }, { ability: 'moldbreaker' });
			battle.makeChoices();
			assert.equal(firstMove(battle, 'move extremespeed', 'move softboiled'), 'p1a: Dragonite');
			battle = make({ ability: 'dazzling' });
			battle.makeChoices();
			battle.makeChoices('move extremespeed', 'switch 2');
			assert.match(own(battle), /\+2 Your priority: Extreme Speed \+2On a tie/);
			assert(!battle.log.some(line => line.includes('Dazzling|') || line.endsWith('|Dazzling')));
		});
		it('counts at once when the holder comes in, from Gen 7 on', () => {
			for (const gen of [7, 8, 9]) {
				const battle = common.createBattle({ formatid: `gen${gen}customgame@@@MATHCOUNTS Blitz Mod` }, [
					[attacker()], [{ species: 'Blissey', moves: ['softboiled'] }, { species: 'Bruxish', ability: 'dazzling', moves: ['splash'] }],
				]);
				battle.makeChoices();
				battle.makeChoices('move extremespeed', 'switch 2');
				assert(battle.log.includes('|-ability|p2a: Bruxish|Dazzling'), `gen ${gen}`);
				assert(battle.p2.active[0].hp < battle.p2.active[0].maxhp);
				assert.equal(firstMove(battle, 'move extremespeed', 'move splash'), 'p2a: Bruxish');
			}
		});
		it('still blocks priority moves in other formats', () => {
			const battle = make({ ability: 'dazzling' }, {}, 'gen9customgame');
			battle.makeChoices();
			battle.makeChoices('move extremespeed', 'move softboiled');
			assert(battle.log.some(line => line.startsWith('|cant|p2a: Blissey|ability: Dazzling')));
		});
	});
	it('works out the priority from the difficulty and the seconds left', () => {
		const { answerPriority, prioritySteps } = require('../../dist/server/blitz-priority');
		const { SKILL_TIERS: [easy, medium, hard, veryHard] } = require('../../dist/server/quiz-skills');
		for (const [tier, seconds, priority] of [
			[veryHard, 0.9, 180], [veryHard, 0, 180], [medium, 20, 28], [hard, 25, 27], [veryHard, 30, 20], [easy, 15, 20],
			[easy, 44.9, 1], [easy, 45.2, 1], [veryHard, 90, 1],
		]) assert.equal(answerPriority(tier, seconds * 1000), priority, `${tier.name} in ${seconds}s`);
		// the number on the card is always the one an answer at that moment gives
		for (const used of [0, 12345, 44000, 60000]) {
			for (let ms = 0; ms < 45000; ms += 700) {
				const shown = prioritySteps(hard, used).find(([until]) => ms / 1000 < until)[1];
				assert.equal(shown, answerPriority(hard, used + ms), `${used} + ${ms}`);
			}
		}
	});
	it('shows the priority of the picked move next to the answer box, and only to them', () => {
		const svg = html => Buffer.from(/svg\+xml;base64,([\w+/=]+)/.exec(html)[1], 'base64').toString();
		assert.equal(battle.p1.priorities.length, JSON.parse(battle.p1.request.request).active[0].moves.length);
		assert(!battle.p1.request.request.includes('priorities'));
		battle.choose(users[0], 'move 1');
		const quiz = battle.p1.quiz;
		battle.p1.priorities[0] = { move: 'Fake Out', id: 'fakeout', priority: 3 };
		battle.p1.priorities[1] = { move: 'Tackle', id: 'tackle', priority: 0 };
		const best = 45 * (1 + ['Easy', 'Medium', 'Hard', 'Very hard'].indexOf(quiz.tier.name));
		quiz.startAt = undefined;
		quiz.badge = battle.badgeFor(battle.p1, quiz);
		const card = battle.quizCard(battle.p1, quiz);
		assert.match(card, new RegExp(`45s &middot; ${quiz.tier.name} for you`));
		assert.match(svg(card), new RegExp(`>\\+${best + 3}<.*>priority<.*>Fake Out<`));
		assert(card.indexOf('Answer in') < card.indexOf('<img src="data:image/svg'));
		// another move, with 25 seconds gone: the card stays as it is, and the clock says it
		assert.equal(battle.changedMove(battle.p1, quiz), '');
		quiz.choice = 'move 2';
		quiz.startAt = Date.now() - 24900;
		assert.match(battle.changedMove(battle.p1, quiz), new RegExp(`Tackle</b> would get <b>\\+${Math.round(best / 45 * 441 / 45)} priority`));
	});
	it('keeps the card short: Submit under the box, Skip next to Report and no rules', () => {
		const q = QuizGate.blitzBank()[0];
		const card = QuizGate.renderTypedQuestion({ ...q, unit: 'hours' }, 45, 'battle-1');
		assert.match(card, /in <b>hours<\/b>.*name="quizanswer".*Submit.*border-top.*Fullscreen.*Report.*Skip/);
		assert.doesNotMatch(card, /Wrong|priority|finished form|You can also type/);
		assert.match(QuizGate.renderTypedQuestion({ ...q, unit: 'square centimeters' }, 45, 'battle-1'), /Answer in <b>square centimeters/);
	});
	it('sends how long a right answer took, adding up a turn\'s problems', async () => {
		const sent = [];
		const write = battle.stream.write.bind(battle.stream);
		battle.stream.write = data => {
			sent.push(data);
			return write(data);
		};
		const speeds = () => sent.filter(line => line.startsWith('>quizpriority')).map(line => Number(line.split(' ')[3]));
		battle.choose(users[0], 'move 1');
		battle.p1.quiz.startAt -= 20000;
		battle.answer(users[0], '3/4');
		battle.undo(users[0], '');
		await sleep(50);
		battle.choose(users[0], 'move 2');
		battle.p1.quiz.startAt -= 5000;
		battle.answer(users[0], '3/4');
		assert(speeds()[0] >= 20000 && speeds()[0] < 21000);
		assert(speeds()[1] >= 25000 && speeds()[1] < 26000);
		const before = room.log.log.length;
		await sleep(50);
		assert.equal(room.log.log.length, before);
		battle.choose(users[1], 'move 1');
		battle.p2.quiz.startAt -= 9000;
		battle.answer(users[1], '3/4');
		await sleep(100);
		assert.match(room.log.log.join('\n').replace(/<[^>]+>/g, ''), /Blitzer 2 got an? .+ question right in 9\.\ds[^]*Blitzer 1 got an? .+ question right in 25\.\ds/);
	});
	it('lets a player who answered right change their move until the other one is done', async () => {
		battle.choose(users[0], 'move 1');
		battle.answer(users[0], '3/4');
		const before = room.log.log.length;
		battle.undo(users[0], '');
		await sleep(50);
		assert.equal(battle.p1.request.isWait, false);
		battle.choose(users[0], 'move 2');
		assert(battle.p1.quiz);
		assert.equal(room.log.log.length, before);
	});
	it('shows a countdown only to the player it is for', () => {
		const sent = [[], []];
		for (const i of [0, 1]) battle.players[i].sendRoom = message => sent[i].push(message);
		const before = room.log.log.length;
		battle.p1.turnSecondsLeft = 25;
		battle.p1.knownActive = true;
		battle.timer.nextTick();
		assert(sent[0].some(message => message.includes('Blitzer 1 has 20 seconds left')));
		assert(!sent[1].some(message => message.includes('Blitzer 1')));
		assert.equal(room.log.log.length, before);
	});
	it('escapes what players type', () => {
		const q = QuizGate.blitzBank()[0];
		for (const html of [QuizGate.renderResolved(q, '<img>', 'wrong'), QuizGate.renderReview([{ q, picked: '<img>', outcome: 'wrong' }]),
			QuizGate.renderTypedQuestion(q, 45, 'battle-x', false, '<img>: no')]) {
			assert(!html.includes('<img>'));
			assert(html.includes('&lt;img&gt;'));
		}
	});
	it('saves answers as Blitz ones', () => {
		battle.choose(users[0], 'move 1');
		battle.answer(users[0], '3/4');
		const answer = saved.find(a => a.userid === users[0].id);
		assert.equal(answer?.mode, 'blitz');
		assert.equal(answer.result, 'right');
		assert.match(answer.qid, /^mathcounts-/);
	});
	describe('the ban on Psychic Terrain and Psychic Surge', () => {
		const { Teams } = require('../../dist/sim/teams');
		const { TeamValidator } = require('../../dist/sim/team-validator');
		const QuizBot = require('../../dist/server/quiz-bot');
		const RULE = '@@@MATHCOUNTS Blitz Mod';
		const problems = (format, set) => (TeamValidator.get(format).validateTeam(Teams.unpack(set)) || []).join('\n');
		const surge = 'Indeedee||leftovers|psychicsurge|psychic|Timid|,,4,252,,252|M||||';
		const terrain = 'Hatterene||leftovers|magicbounce|psychicterrain,psychic|Modest|252,,4,252,,|F||||';
		const hasBanned = team => team.some(set => Teams.breaksTerrainClause(set));

		it('turns down teams that have them, in Blitz only', () => {
			for (const [blitz, normal] of [
				[QuizGate.BLITZ_CHOSEN_FORMAT_ID, 'gen9ou'], [`gen9ubers${RULE}`, 'gen9ubers'], [`gen9customgame${RULE}`, 'gen9customgame'],
			]) {
				assert.match(problems(blitz, surge), /Indeedee's ability Psychic Surge is banned/, blitz);
				assert.match(problems(blitz, terrain), /Hatterene's move Psychic Terrain is banned/, blitz);
				for (const team of [surge, terrain]) assert.doesNotMatch(problems(normal, team), /Psychic (Surge|Terrain)/, normal);
			}
			assert.doesNotMatch(problems('gen9amcskills', surge), /Psychic Surge/);
		});
		it('makes another random team when one has them', () => {
			const Generator = require('../../dist/data/random-battles/gen9/teams').default;
			const original = Generator.prototype.getTeam;
			const set = ability => ({ species: 'Indeedee', ability, moves: ['psychic'] });
			let made = 0;
			Generator.prototype.getTeam = () => [set(++made % 3 ? 'Psychic Surge' : 'Synchronize')];
			try {
				assert.equal(Teams.generate(QuizGate.BLITZ_FORMAT_ID)[0].ability, 'Synchronize');
				assert.equal(made, 3);
				assert.equal(Teams.generate(`gen9randomdoublesbattle${RULE}`)[0].ability, 'Synchronize');
				assert.equal(Teams.generate('gen9randombattle')[0].ability, 'Psychic Surge');
			} finally {
				Generator.prototype.getTeam = original;
			}
		});
		it('covers Mr. Commuting, who leaves Tera Rabsca at home', () => {
			for (const id of [QuizGate.BLITZ_FORMAT_ID, QuizGate.BLITZ_CHOSEN_FORMAT_ID, `gen9randomdoublesbattle${RULE}`]) {
				const format = Dex.formats.get(id);
				for (let i = 0; i < 10; i++) assert.notEqual(QuizBot.pickSignature(format, () => i / 10), QuizBot.TERA_RABSCA);
				for (let i = 0; i < 10; i++) assert(!hasBanned(Teams.unpack(QuizBot.makeBotTeam(id).team)), id);
			}
			assert.equal(QuizBot.pickSignature(Dex.formats.get('gen9randombattle'), () => 0), QuizBot.TERA_RABSCA);
		});
	});
	it('plays the same with chosen teams', async () => {
		for (const player of battle.players) battle.clearQuiz(player);
		room.destroy();
		const team = 'Garchomp||leftovers|roughskin|earthquake,dragonclaw|Adamant|252,252,,,4,|||||';
		room = Rooms.createBattle({
			format: QuizGate.BLITZ_CHOSEN_FORMAT_ID, players: users.map(user => ({ user, team })), challengeType: 'challenge',
		});
		battle = room.battle;
		assert(battle.blitz);
		assert(battle.timer.timerRequesters.size);
		await sleep(100);
		for (const user of users) battle.choose(user, 'team 1');
		await sleep(100);
		assert.equal(battle.turn, 1);
		battle.choose(users[0], 'move 1');
		assert(['Sprint', 'Countdown'].includes(battle.p1.quiz.question.round));
		assert.equal(battle.p1.quiz.total, 45);
		battle.answer(users[0], '3/4');
		assert.equal(battle.p1.request.choice, 'move 1');
	});
});
