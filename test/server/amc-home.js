'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');

describe('/amchome card', () => {
	let room, user, sent;
	let count = 0;
	const run = message => Chat.parse(message, room, user, user.connections[0]);
	/** what the card's version link does now */
	const link = () => /value="(\/amcversion[^"]*)"/.exec(sent.filter(m => m.includes('|amchome|')).at(-1))?.[1];
	const box = () => sent.filter(m => m.includes('|amcversion|')).at(-1);

	beforeEach(() => {
		room = Rooms.createChatRoom('amchometest', 'AMC Home Test', {});
		user = makeUser(`Card Clicker ${++count}`);
		user.joinRoom(room.roomid);
		sent = [];
		user.connections[0].sendTo = (to, msg) => { sent.push(msg); };
	});
	afterEach(() => {
		user.disconnectAll();
		user.destroy();
		room.destroy();
	});

	it('opens the version box on one click of the version link and closes it on the next', async () => {
		await run('/amchome');
		assert.equal(link(), '/amcversion');
		for (let i = 0; i < 2; i++) {
			await run(link());
			assert.match(box(), /^\|uhtml\|amcversion\|.*Server started/);
			assert.equal(link(), '/amcversion hide');
			await run(link());
			assert.equal(box(), '|uhtmlchange|amcversion|', 'an empty change removes the box');
			assert.equal(link(), '/amcversion');
		}
	});

	it('keeps the version box open when typed again, and sends no card to a room without one', async () => {
		await run('/amcversion');
		assert.equal(sent.length, 1, 'no card here to redraw');
		await run('/amchome');
		await run('/amcversion');
		await run('/amcversion');
		assert.match(box(), /Server started/);
		assert.equal(link(), '/amcversion hide');
	});

	it('has the same Problems label and a Start button on every tab', async () => {
		const starts = {
			battle: '/search gen9randombattle', skills: '/search gen9amcrandomskills', blitz: '/search gen9mathcountsblitz', raid: '/raid new',
		};
		for (const mode in starts) {
			await run(`/amchome mode ${mode}`);
			const card = sent.at(-1);
			assert.match(card, /<b>Problems \(\d+\):<\/b>/, mode);
			assert(card.includes(`<b>Start:</b> <button class="button" name="send" value="${starts[mode]}">`), mode);
		}
	});

	it('has a Teams toggle on every 1v1 tab, which changes what Start and Solo open', async () => {
		const formats = { battle: 'gen9ou', skills: 'gen9amcskills', blitz: 'gen9mathcountsblitzchosenteams' };
		for (const mode in formats) {
			await run(`/amchome mode ${mode}`);
			await run(`/amchome teams chosen`);
			const card = sent.at(-1);
			assert(card.includes(`value="/findopponent ${formats[mode]}">`), mode);
			assert(card.includes(`data-cmd="/challenge Mr. Commuting, ${formats[mode]}"`), mode);
			assert(!card.includes('value="/search'), mode);
			await run(`/amchome view chosenrules`);
			await run(`/amchome view main`);
			assert(sent.at(-1).includes(`value="/findopponent ${formats[mode]}">`), `Back goes to ${mode}`);
			await run(`/amchome teams random`);
			assert(!sent.at(-1).includes('/findopponent'), mode);
		}
		await run(`/amchome mode battle`);
		await run(`/amchome teams chosen`);
		await run(`/amchome format gen9doublesou`);
		assert(sent.at(-1).includes(`value="/findopponent gen9doublesou">`));
		await run(`/amchome format gen9randombattle`);
		assert(sent.at(-1).includes(`value="/findopponent gen9doublesou">`), 'only formats on the menu');
	});

	it('picks a team in the team window, then searches with it', async () => {
		const windows = [], popups = [];
		user.send = msg => { if (msg.startsWith('|pm| Team Picker|')) windows.push(msg.split('|/challenge')[1]); };
		user.connections[0].popup = msg => popups.push(msg);
		Users.users.set(user.id, user);
		const format = 'gen9mathcountsblitzchosenteams';
		const accept = async team => {
			await run(`/utm ${team}`);
			await run(`/accept teampicker`);
		};
		const garchomp = moves => `Garchomp||leftovers|roughskin|${moves}|Adamant|252,252,,,4,|||||`;
		await run(`/findopponent ${format}`);
		assert(windows.at(-1).startsWith(` ${format}|${format}|`));
		await accept(garchomp('spore'));
		assert.match(popups.at(-1), /rejected/);
		assert(!Ladders(format).hasSearch(user));
		assert(windows.at(-1).startsWith(` ${format}|`), 'the window comes back to try again');
		await accept(garchomp('earthquake'));
		assert.equal(windows.at(-1), '', 'the window closes');
		assert(Ladders(format).hasSearch(user), popups.at(-1));
		await run(`/cancelsearch`);

		// a team sent for one search doesn't end up in a random-teams one
		await run(`/search gen9randombattle`);
		assert(Ladders('gen9randombattle').hasSearch(user), popups.at(-1));
		const search = Ladders.searches.get('gen9randombattle').searches.get(user.id);
		assert.equal(search.settings.team, '');
		await run(`/cancelsearch`);

		await run(`/findopponent ${format}`);
		await run(`/reject teampicker`);
		assert.equal(windows.at(-1), '');
	});

	it('takes the place of the room intro in rooms that show it on joining', () => {
		room.settings.introMessage = 'Banner';
		const old = Config.amchomerooms;
		try {
			Config.amchomerooms = [];
			assert(room.getIntroMessage(user).includes('Banner'));
			Config.amchomerooms = [room.roomid];
			assert(!room.getIntroMessage(user).includes('Banner'));
		} finally {
			if (old === undefined) delete Config.amchomerooms;
			else Config.amchomerooms = old;
		}
	});
});
