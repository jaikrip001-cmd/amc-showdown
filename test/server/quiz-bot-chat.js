'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');
const QuizBot = require('../../dist/server/quiz-bot');
const { QuizBotChat, LINES, SIGNATURE_LINES } = require('../../dist/server/quiz-bot-chat');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('What Mr. Commuting says', () => {
	let random;
	beforeEach(() => {
		random = Math.random;
		Math.random = () => 0; // he always feels like talking
	});
	afterEach(() => {
		Math.random = random;
	});

	/** everything he says about these battle log lines */
	const chat = (lines, botChat = new QuizBotChat('p2')) => {
		const said = [];
		for (const line of ['|turn|1', ...lines]) {
			said.push(...botChat.before(line));
			botChat.read(line);
		}
		return [...said, ...botChat.flush()].map(line => {
			assert(line.startsWith('|c| Mr. Commuting|'), line);
			return line.slice('|c| Mr. Commuting|'.length);
		});
	};
	const says = (moment, lines, botChat) => {
		const said = chat(lines, botChat);
		assert.equal(said.length, 1, `${moment}: ${said.join(' / ')}`);
		const options = LINES[moment].map(text => text.replace('{mon}', 'Rabsca'));
		assert(options.includes(said[0]), `${moment}: ${said[0]}`);
	};

	it('has lines for every moment that fit in the chat', () => {
		for (const [moment, texts] of Object.entries(LINES)) {
			assert(texts.length >= 2, moment);
			for (const text of texts) assert(!text.includes('|') && text.length < 120, text);
		}
	});

	it('knows whose answer it was, in normal and Skills battles', () => {
		says('right', ['|-message|Mr. Commuting got AMC 10 2019 A #14 right!']);
		says('miss', [`|-message|Mr. Commuting got the answer wrong! A random move was used, and Ann's Mew gets +1 Attack!`]);
		says('miss', ['|-message|Mr. Commuting got an easy question wrong! A random move was used at 0.5x damage.']);
		says('foeMiss', [`|-message|Ann got the answer wrong! A random move was used, and Mr. Commuting's Mew gets +1 Attack!`]);
		says('foeBlank', [`|-message|Ann didn't answer in time! A random move was used.`]);
	});

	it('comments on the battle from his own side', () => {
		says('faint', ['|faint|p2a: Rabsca']);
		says('foeFaint', ['|faint|p1a: Mew']);
		says('hurt', ['|-damage|p2a: Rabsca|20/100']);
		assert.deepEqual(chat(['|-damage|p1a: Mew|20/100']), [], 'not his hit');
		says('bigHit', ['|move|p2a: Rabsca|Bug Buzz|p1a: Mew', '|-damage|p1a: Mew|40/100']);
		assert.deepEqual(chat(['|move|p2a: Rabsca|Bug Buzz|p1a: Mew', '|-damage|p1a: Mew|60/100']), []);
		says('asleep', ['|cant|p2a: Rabsca|slp']);
		says('tera', ['|-terastallize|p2a: Rabsca|Psychic']);
		says('foePower', ['|-terastallize|p1a: Mew|Fire']);
		says('rain', ['|-weather|RainDance|[from] ability: Drizzle|[of] p1a: Pelipper', '|-weather|RainDance|[upkeep]']);
	});

	it('does not call a boost from a missed question his own setup', () => {
		assert.deepEqual(chat(['|-boost|p2a: Rabsca|atk|1']), []);
		says('setup', ['|move|p2a: Rabsca|Nasty Plot|p2a: Rabsca', '|-boost|p2a: Rabsca|spa|2']);
	});

	it('notices his last Pokemon', () => {
		const lines = ['|teamsize|p1|6', '|teamsize|p2|2', '|faint|p2a: Mew', '|turn|2', '|switch|p2a: Rabsca|Rabsca, L91|100/100'];
		const said = chat(lines);
		assert(LINES.lastMon.map(text => text.replace('{mon}', 'Rabsca')).includes(said[1]), said[1]);
	});

	describe('about his signature Pokemon', () => {
		const powers = {
			tera: '|-terastallize|p2a: NAME|Psychic', dynamax: '|-start|p2a: NAME|Dynamax|Gmax', mega: '|-mega|p2a: NAME|NAME|Stone',
		};
		for (const signature of QuizBot.SIGNATURES) {
			const { name } = signature.set;
			const enter = `|switch|p2a: ${name}|${signature.species}, L80|100/100`;
			const lines = SIGNATURE_LINES[signature.species.toLowerCase()];

			it(`has lines for ${name} coming out and using its power`, () => {
				const said = chat([enter, '|turn|2', powers[signature.power].replaceAll('NAME', name)], new QuizBotChat('p2', signature));
				assert.equal(said.length, 2);
				assert(lines.entrance.includes(said[0]), said[0]);
				assert(lines.power.includes(said[1]), said[1]);
				for (const text of [...lines.entrance, ...lines.power]) assert(!text.includes('|') && text.length < 120, text);
			});
		}

		it('says them when it leads, even in a busy turn, and introduces it only once', () => {
			const { entrance } = SIGNATURE_LINES.rabsca;
			const enter = '|switch|p2a: Daily Grind|Rabsca, L91|100/100';
			const lead = new QuizBotChat('p2', QuizBot.TERA_RABSCA);
			for (const line of ['|start', enter]) lead.read(line);
			const intro = lead.flush().map(line => line.split('|')[3]);
			assert.equal(intro.length, 2);
			assert(entrance.includes(intro[1]), intro[1]);
			const said = chat(['|faint|p2b: A', '|faint|p2a: B', enter, '|turn|2', enter], new QuizBotChat('p2', QuizBot.TERA_RABSCA));
			assert(entrance.includes(said[2]));
			assert(LINES.switchIn.map(text => text.replace('{mon}', 'Daily Grind')).includes(said[3]), said[3]);
		});

		it('are not said about anyone else', () => {
			const others = [
				'|switch|p1a: Daily Grind|Rabsca, L91|100/100', '|-terastallize|p1a: Daily Grind|Psychic', '|turn|2',
				'|switch|p2a: Mew|Mew, L80|100/100', '|turn|3', '|-terastallize|p2a: Mew|Fire',
			];
			const all = Object.values(SIGNATURE_LINES).flatMap(lines => [...lines.entrance, ...lines.power]);
			const said = chat(others, new QuizBotChat('p2', QuizBot.TERA_RABSCA));
			assert.equal(said.length, 3);
			assert(said.every(text => !all.includes(text)));
		});
	});

	it('talks about his life when it is quiet, and sees the end of the battle', () => {
		says('idle', ['|turn|2', '|turn|3']);
		says('win', ['|win|Mr. Commuting']);
		says('lose', ['|win|Ann']);
		says('tie', ['|tie']);
		says('foeLeft', ['|win|Mr. Commuting'], new QuizBotChat('p2', null, () => true));
	});

	it('says at most 2 lines a turn, and not the same one again right away', () => {
		assert.equal(chat(['|faint|p2a: A', '|faint|p2b: B', '|faint|p1a: C', '|cant|p2a: D|par']).length, 2);
		const said = chat(['|cant|p2a: D|par', '|turn|2', '|cant|p2a: D|par', '|turn|3', '|cant|p2a: D|par']);
		assert.equal(new Set(said).size, 3);
	});

	it('never talks in the middle of a split message', () => {
		const botChat = new QuizBotChat('p2');
		for (const line of ['|turn|1', '|faint|p2a: Rabsca', '|split|p2']) botChat.read(line);
		assert.deepEqual(botChat.before('|switch|p2a: Mew|Mew|300/300'), []);
		botChat.read('|switch|p2a: Mew|Mew|300/300');
		assert.deepEqual(botChat.before('|switch|p2a: Mew|Mew|100/100'), []);
		botChat.read('|switch|p2a: Mew|Mew|100/100');
		assert.equal(botChat.before('|turn|2').length, 1);
	});

	describe('in a battle', () => {
		let user, room, quizgate;
		beforeEach(() => {
			Math.random = random;
			quizgate = Config.quizgate;
			Config.quizgate = false;
			user = makeUser('Commuter Fan');
			Users.users.set(user.id, user);
		});
		afterEach(() => {
			Config.quizgate = quizgate;
			room?.destroy();
			room = null;
			user.disconnectAll();
			user.destroy();
		});
		const start = format => {
			const { team, signature } = QuizBot.makeBotTeam(format);
			room = Rooms.createBattle({
				format, players: [{ user, team: '' }], quizBot: { difficulty: 'hard', team, signature }, challengeType: 'challenge',
			});
			return room.battle;
		};
		const lines = () => room.log.log.filter(line => line.startsWith('|c| Mr. Commuting|')).map(line => line.split('|')[3]);

		for (const format of ['gen9randombattle', 'gen9randomdoublesbattle']) {
			it(`talks through ${format}, from the start to the end`, async () => {
				const battle = start(format);
				for (let step = 0; step < 1500 && !battle.ended; step++) {
					if (battle.p1.request.isWait === false) battle.choose(user, `default|${battle.p1.request.rqid}`);
					await sleep(4);
				}
				assert(battle.ended, `stuck on turn ${battle.turn}`);
				const said = lines();
				assert(LINES.start.includes(said[0]), said[0]);
				assert([...LINES.win, ...LINES.lose, ...LINES.tie].includes(said[said.length - 1]), said[said.length - 1]);
				assert(said.every(text => !text.includes('{')));
				if (process.env.SHOW_CHAT) console.log(battle.turn, 'turns\n' + room.log.log.filter(l => /^\|(c|turn|faint|-message|move|win)\|/.test(l)).join('\n'));
			}).timeout(8000);
		}

		it('has something to say when the player forfeits', async () => {
			const battle = start('gen9randombattle');
			await sleep(50);
			assert(room.log.log.some(line => line.startsWith('|player|p2|Mr. Commuting|mrcommuting.png|')), 'with his sprite');
			battle.forfeit(user);
			await sleep(100);
			assert(battle.ended);
			assert(LINES.foeLeft.includes(lines().pop()));
		});
	});
});
