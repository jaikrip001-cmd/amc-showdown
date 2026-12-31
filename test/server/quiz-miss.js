'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Quiz gate: what a miss does to your move', () => {
	const QuizMiss = require('../../dist/server/quiz-miss');
	const { Dex, Teams } = require('../../dist/sim');
	const { BattleStream } = require('../../dist/sim/battle-stream');

	const move = (id, target = 'normal', more = {}) => ({ move: id, id, target, ...more });
	const request = (...active) => JSON.stringify({
		active, side: { pokemon: active.map(() => ({ condition: '100/100' })) },
	});
	/** the choice after a miss; its random move is always the first one that can be used */
	const missed = (req, choice, mode = 'picked') => QuizMiss.missedMove(req, choice, mode, Dex, () => 0);

	describe('the move', () => {
		const single = request({
			moves: [move('tackle'), move('earthquake', 'allAdjacent'), move('swordsdance', 'self'), move('icebeam', 'normal', { disabled: true }),
				move('futuresight'), move('fissure'), move('seismictoss')],
			canMegaEvo: true,
		});

		it('is random by default, with nothing extra for the battle', () => {
			assert.equal(QuizMiss.getMiss('someonenew'), 'random');
			assert.deepEqual(missed(single, 'move 2', 'random'), { choice: 'move 1', moves: '', text: 'A random move was used.' });
		});

		it('is the picked one at 0.5x, without Mega Evolution and the like', () => {
			for (const choice of ['move 2', 'move earthquake', 'move Earthquake', 'move 2 mega', 'move 2 zmove', 'move 2 dynamax', 'move 2 terastallize']) {
				const miss = missed(single, choice);
				assert.equal(miss.choice, 'move 2', choice);
				assert.equal(miss.moves, 'picked:0.5');
			}
			assert.equal(missed(single, 'move 7').choice, 'move 7');
		});

		it('is still random for moves that less damage does nothing to, and ones that can\'t be used', () => {
			for (const choice of ['move 3', 'move 4', 'move 5', 'move 6', 'move 9', 'move surf', 'switch 2', 'default', '']) {
				assert.equal(missed(single, choice).choice, 'move 1', choice);
				assert.equal(missed(single, choice).moves, '', choice);
			}
		});

		it('is worked out for each Pokemon in doubles, with its target', () => {
			const moves = [move('tackle'), move('earthquake', 'allAdjacent'), move('swordsdance', 'self')];
			const req = request({ moves }, { moves });
			assert.equal(missed(req, 'move 1 2, move 2').choice, 'move 1 2, move 2');
			assert.equal(missed(req, 'move 1 +2 mega, move 1 -1').choice, 'move 1 2, move 1 -1');
			// a Z-Move or Max Move has a target when the plain move has none
			assert.equal(missed(req, 'move 2 1 zmove, move 2 2 dynamax').choice, 'move 2, move 2');
			const mixed = missed(req, 'move 1 2, move 3');
			assert.equal(mixed.choice, 'move 1 2, move 1 1');
			assert.equal(mixed.moves, 'picked:0.5,random:1');
			assert.equal(missed(req, 'move 1 2, switch 3').moves, 'picked:0.5,random:1');
			// already Dynamaxed: Max Quake has a target
			const max = request({ moves, maxMoves: { maxMoves: moves.map(m => ({ move: 'max', target: 'adjacentFoe' })) } }, { moves });
			assert.equal(missed(max, 'move 2 2, move 2').choice, 'move 2 2, move 2');
		});

		it('sends the random move\'s damage too once it isn\'t 1x', () => {
			QuizMiss.MISS_DAMAGE.random = 0.8;
			try {
				assert.equal(missed(single, 'move 2', 'random').moves, 'random:0.8');
				assert.match(missed(single, 'move 2', 'random').text, /at 0\.8x damage/);
			} finally {
				QuizMiss.MISS_DAMAGE.random = 1;
			}
		});
	});

	describe('the damage', () => {
		const set = (species, moves, more = {}) => ({ species, moves, ability: 'Shell Armor', level: 100, evs: { hp: 252 }, ...more });
		/** plays turns with the same seed every time, and returns the battle */
		const play = (format, p1, p2, ...turns) => {
			const stream = new BattleStream({ keepAlive: true });
			const player = (name, team) => JSON.stringify({ name, team: Teams.pack(team) });
			stream._writeLines(`>start ${JSON.stringify({ formatid: format, seed: 'sodium,00000000000000000000000000000001' })}\n` +
				`>player p1 ${player('Ann', p1)}\n>player p2 ${player('Bob', p2)}`);
			if (stream.battle.requestState === 'teampreview') stream._writeLines('>p1 team 1234\n>p2 team 1234');
			for (const turn of turns) stream._writeLines(turn);
			return stream.battle;
		};
		const lost = (battle, side = 'p2', i = 0) => battle[side].active[i].maxhp - battle[side].active[i].hp;
		const half = (weak, full) => assert(full > 10 && Math.abs(weak - full / 2) <= 1, `${weak} isn't half of ${full}`);
		const FOE = [set('Blissey', ['splash', 'seismictoss'])];

		it('is halved for the picked move, in every kind of generation and for fixed damage', () => {
			for (const [format, name] of [['gen9customgame', 'earthquake'], ['gen3customgame', 'earthquake'], ['gen2customgame', 'earthquake'],
				['gen1customgame', 'earthquake'], ['gen9customgame', 'seismictoss'], ['gen1customgame', 'seismictoss']]) {
				const foe = format.startsWith('gen1') || format.startsWith('gen2') ? [set('Chansey', ['splash', 'softboiled'])] : FOE;
				const turn = miss => play(format, [set('Snorlax', [name])], foe, `${miss}>p1 move 1\n>p2 move 1`);
				half(lost(turn('>quizresult p1 blank picked:0.5\n')), lost(turn('')));
			}
		});

		it('only counts for that turn and for the one who missed', () => {
			const turn = '>p1 move 1\n>p2 move 2';
			const one = play('gen9customgame', [set('Snorlax', ['seismictoss'])], FOE, `>quizresult p1 blank picked:0.5\n${turn}`);
			assert.equal(lost(one), 50);
			assert.equal(lost(one, 'p1'), 100);
			const two = play('gen9customgame', [set('Snorlax', ['seismictoss'])], FOE, `>quizresult p1 blank picked:0.5\n${turn}`, turn);
			assert.equal(lost(two), 150);
		});

		it('says what happened, and still boosts the opponent after a wrong answer', () => {
			const log = miss => play('gen9customgame', [set('Snorlax', ['tackle'])], FOE, `>quizresult p1 ${miss}\n>p1 move 1\n>p2 move 1`).log.join('\n');
			assert.match(log('wrong atk picked:0.5'), /Ann got the answer wrong! The move they picked does 0\.5x damage, and Bob's Blissey gets \+1 Attack!/);
			assert.match(log('blank picked:0.5'), /Ann didn't answer in time! The move they picked does 0\.5x damage\./);
			assert.match(log('blank'), /Ann didn't answer in time! A random move was used\./);
			assert.match(log('blank random:0.8'), /A random move was used at 0\.8x damage\./);
		});

		it('is halved for only one Pokemon in doubles', () => {
			const team = [set('Snorlax', ['seismictoss']), set('Chansey', ['seismictoss'])];
			const foes = [set('Blissey', ['splash']), set('Blissey', ['splash'])];
			const battle = play('gen9doublescustomgame', team, foes,
				'>quizresult p1 blank picked:0.5,random:1\n>p1 move 1 1, move 1 2\n>p2 move 1, move 1');
			assert.deepEqual([lost(battle), lost(battle, 'p2', 1)], [50, 100]);
			assert.match(battle.log.join('\n'), /The move they picked does 0\.5x damage, and the other one is random\./);
		});

		it('waits for both moves in Blitz', () => {
			const turn = '>quizresult p1 blank picked:0.5\n>p1 move 1';
			const team = [set('Snorlax', ['seismictoss'])];
			const waiting = play('gen9customgame@@@MATHCOUNTS Blitz Mod', team, FOE, turn);
			assert.doesNotMatch(waiting.log.join('\n'), /answer in time/);
			const done = play('gen9customgame@@@MATHCOUNTS Blitz Mod', team, FOE, turn, '>p2 move 1');
			assert.match(done.log.join('\n'), /The move they picked does 0\.5x damage/);
			assert.equal(lost(done), 50);
		});
	});

	describe('in a battle', () => {
		const team = 'Weavile||lifeorb||swordsdance,knockoff|Jolly|,252,,,4,252|||||';
		const question = { id: 'miss-test-1', level: 10, exam: 'Test AMC 10', year: 2020, num: 1, ans: 'A', sol: '' };
		let users, room, battle, written;
		const start = async format => {
			users = [makeUser('Misser 1'), makeUser('Misser 2')];
			room = Rooms.createBattle({ format, players: users.map(user => ({ user, team })), challengeType: 'challenge' });
			battle = room.battle;
			await sleep(50);
			for (const user of users) battle.choose(user, 'team 1');
			await sleep(50);
			written = [];
			const write = battle.stream.write.bind(battle.stream);
			battle.stream.write = data => {
				written.push(data);
				return write(data);
			};
		};
		const answer = (choice, letter, miss) => {
			battle.p1.quiz = { choice, rqid: battle.p1.request.rqid, question, timeout: null, miss };
			battle.answer(users[0], letter);
		};
		afterEach(() => {
			room?.destroy();
			for (const user of users) {
				QuizMiss.setMiss(user.id, 'random');
				user.disconnectAll();
				user.destroy();
			}
		});

		for (const [label, letter, word] of [['wrong', 'B', /^>quizresult p1 wrong (atk|def|spa|spd) picked:0\.5$/],
			['skipped', 'skip', /^>quizresult p1 blank picked:0\.5$/]]) {
			it(`keeps and locks in the picked move after a ${label} problem`, async () => {
				await start('gen9customgame');
				answer('move 2', letter, 'picked');
				assert.match(written[0], word);
				assert.equal(written[1], '>p1 move 2');
				assert.equal(battle.p1.request.isWait, 'cantUndo');
			});
		}

		it('changes nothing in Skills', async () => {
			await start('gen9customgame@@@Skills Mod');
			answer('move 2', 'skip', 'picked');
			assert.match(written[0], /^>quizskill p1 /);
			assert(!written.some(line => line.includes('picked')));
		});

		it('/quizmiss sets it', async () => {
			await start('gen9customgame');
			const Chat = require('../../dist/server/chat').Chat;
			Chat.loadPlugins();
			const [user] = users;
			const run = async message => {
				const replies = [];
				const context = new Chat.CommandContext({ message, room: null, user, connection: user.connections[0] });
				context.sendReply = text => { replies.push(text); };
				context.errorReply = text => { replies.push(text); };
				await context.parse();
				return replies.join('\n');
			};
			assert.match(await run('/quizmiss chosen'), /you use the move you picked, at 0\.5x damage/);
			assert.equal(QuizMiss.getMiss(user.id), 'picked');
			assert.match(await run('/quizmiss maybe'), /Usage: \/quizmiss random or picked/);
		});
	});
});
