'use strict';

const assert = require('assert').strict;

const { makeUser, destroyUser } = require('../users-utils');
const BotNames = require('../../dist/server/bot-names');
const QuizBot = require('../../dist/server/quiz-bot');
const RaidBots = require('../../dist/server/raid-bots');

describe('Bot names', () => {
	let user, sent, noguestsecurity;
	beforeEach(() => {
		// lets a test log in without the login server
		noguestsecurity = Config.noguestsecurity;
		Config.noguestsecurity = true;
		user = makeUser();
		sent = [];
		user.send = message => sent.push(message);
	});
	afterEach(() => {
		Config.noguestsecurity = noguestsecurity;
		destroyUser(user);
	});
	const login = name => user.rename(name, '', false, user.connections[0]);

	for (const name of [
		'Mr. Commuting', 'mrcommuting', 'MR COMMUTING', 'Jim Bot', 'jimbot', 'Crackers', 'Mewtwo', 'MEWTWO', 'Raid Boss',
		'Mr Commuting Blitz', 'mrcommutingskills', 'an opponent',
	]) {
		it(`should not let a player log in as "${name}"`, async () => {
			const guest = user.id;
			await login(name);
			assert.equal(user.id, guest);
			assert.equal(user.named, false);
			assert(!Users.getExact(toID(name)));
			assert(sent.some(message => message.startsWith(`|nametaken|${name}|`)), sent.join('\n'));
		});
	}

	it('should keep the name of a player who tries to change to a bot\'s', async () => {
		await login('Plain Player');
		await login('Mr. Commuting');
		assert.equal(user.name, 'Plain Player');
		assert.equal(user.named, true);
	});

	it('should allow names that only look a little like one', async () => {
		for (const name of ['Commuter', 'Jim', 'Crackers Fan', 'Mewtwo Fan']) {
			assert(!BotNames.isReserved(toID(name)));
		}
		await login('Crackers Fan');
		assert.equal(user.name, 'Crackers Fan');
	});

	it('should cover every bot', () => {
		for (const name of [QuizBot.BOT_NAME, ...RaidBots.BOT_IDS.map(id => RaidBots.RAID_BOTS[id].name)]) {
			assert(BotNames.isReserved(toID(name)), name);
		}
	});
});
