'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');

describe('/amchome card', () => {
	const cardRooms = Config.amchomerooms;
	let room, user, sent;
	let count = 0;
	const run = message => Chat.parse(message, room, user, user.connections[0]);
	/** what the card's version link does now */
	const link = () => /value="(\/amcversion[^"]*)"/.exec(sent.filter(m => m.includes('|amchome|')).at(-1))?.[1];
	const box = () => sent.filter(m => m.includes('|amcversion|')).at(-1);

	beforeEach(() => {
		room = Rooms.createChatRoom('amchometest', 'AMC Home Test', {});
		// an address of its own: battle searches are limited per address, and other tests need theirs
		user = makeUser(`Card Clicker ${++count}`, `127.0.1.${count}`);
		user.joinRoom(room.roomid);
		sent = [];
		user.connections[0].sendTo = (to, msg) => { sent.push(msg); };
	});
	afterEach(() => {
		Config.amchomerooms = cardRooms;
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

	it('starts games with people and with bots from separate boxes on every tab', async () => {
		const starts = {
			battle: ['/search gen9randombattle', '/quizbot'],
			skills: ['/search gen9amcrandomskills', '/quizbot hard, gen9amcrandomskills'],
			blitz: ['/search gen9mathcountsblitz', '/quizbot hard, gen9mathcountsblitz'],
			raid: ['/raid new', '/raid solo'],
		};
		await run('/amchome');
		await run('/amchome bot hard');
		for (const mode in starts) {
			await run(`/amchome mode ${mode}`);
			const card = sent.at(-1);
			assert.match(card, /<(b|small)>Problems \(\d+\):<\/\1>/, mode);
			const [people, bot] = card.split('border-left:5px solid').slice(1);
			assert(people.includes(`value="${starts[mode][0]}"`) && !people.includes('&#129302;'), mode);
			assert(bot.includes(`value="${starts[mode][1]}"`) && bot.includes('>&#129302; '), mode);
		}
	});

	it('has the format and team menu once, next to the problems', async () => {
		await run('/amchome');
		const label = () => {
			const [setup, ...boxes] = sent.at(-1).split('border-left:5px solid');
			for (const box of boxes) assert(!/<small>(Format &amp; team|Teams):/.test(box), 'not in the boxes');
			const found = [...setup.matchAll(/<small>((?:Format &amp; team|Teams):)<\/small> <b>([^<]*)<\/b>/g)];
			assert.equal(found.length, 1);
			assert(setup.indexOf('Problems (') < found[0].index, 'after the problems');
			return found[0].slice(1);
		};
		for (const [mode, name, random, chosen, pick] of [
			['battle', 'Format &amp; team:', 'Random Battle', 'Your own team', 'teams chosen'],
			['skills', 'Format &amp; team:', 'Random Battle', 'Your own team', 'teams chosen'],
			['blitz', 'Format &amp; team:', 'Random Battle', 'Your own team', 'teams chosen'],
			['raid', 'Teams:', 'Random teams', 'Chosen teams', 'raidteams chosen'],
		]) {
			await run(`/amchome mode ${mode}`);
			await run(mode === 'raid' ? '/amchome raidteams random' : '/amchome teams random');
			assert.deepEqual(label(), [name, random], mode);
			await run(`/amchome ${pick}`);
			assert.deepEqual(label(), [name, chosen], mode);
			assert.equal(sent.at(-1).includes('More formats</button>'), false, 'the big button opens the same window');
		}
	});

	it('has the game mode menu on Team Raid only', async () => {
		await run('/amchome');
		for (const mode of ['battle', 'skills', 'blitz']) {
			await run(`/amchome mode ${mode}`);
			assert(!sent.at(-1).includes('Game mode'), mode);
		}
		await run('/amchome mode raid');
		assert.match(sent.at(-1), /<small>Game mode:<\/small> <b>Standard<\/b>/);
		await run('/amchome raidmode speed');
		assert.match(sent.at(-1), /<small>Game mode:<\/small> <b>Speed Priority<\/b>/);
		await run('/amchome view gamemoderules');
		assert.match(sent.at(-1), /\+1 priority/);
		await run('/amchome raidmode standard');
	});

	it('has the problem sets in a dropdown, with the FAMAT menus under it', async () => {
		await run('/amchome');
		for (const mode of ['battle', 'skills']) {
			await run(`/amchome mode ${mode}`);
			await run('/amchome level 12');
			assert.match(sent.at(-1), /<summary[^>]*><small>Problems \(\d+\):<\/small> <b>AMC 12<\/b>/, mode);
			for (const level of ['8', '10', 'mix', 'famat', 'target', 'aime']) {
				assert(sent.at(-1).includes(`value="/amchome level ${level}"`), level);
			}
			assert(!sent.at(-1).includes('<small>Division:'), mode);
			await run('/amchome level famat');
			assert(sent.at(-1).includes('<small>Division:') && sent.at(-1).includes('<small>Test:'), mode);
		}
	});

	it('has thick lines between the parts of the card and thin ones inside them', async () => {
		await run('/amchome');
		await run('/amchome level 10');
		const lines = () => [...sent.at(-1).matchAll(/border-top:(\d)px solid rgba\(128,128,128,0\.7/g)].map(m => m[1] === '1' ? 'thin' : 'thick');
		const plain = ['thin', 'thick', 'thick', 'thin'];
		const withMenus = ['thin', 'thick', 'thin', 'thick', 'thin'];
		for (const [mode, expected] of [['battle', plain], ['skills', plain], ['blitz', plain], ['raid', withMenus]]) {
			await run(`/amchome mode ${mode}`);
			assert.deepEqual(lines(), expected, mode);
		}
		await run('/amchome mode battle');
		await run('/amchome level famat');
		assert.deepEqual(lines(), withMenus, 'FAMAT has menus under the problem sets');
	});

	it('has the time and warning menus behind the gear, without the time on Blitz', async () => {
		await run('/amchome');
		assert(sent.at(-1).includes('value="/amchome settings"') && !sent.at(-1).includes('Time warning:'));
		await run('/amchome settings');
		for (const mode of ['battle', 'skills', 'blitz', 'raid']) {
			await run(`/amchome mode ${mode}`);
			assert.equal(sent.at(-1).includes('<small>Time:</small>'), mode !== 'blitz', mode);
			assert(sent.at(-1).includes('<small>Time warning:</small> <b>10s left</b>'), mode);
			await run('/amchome view timerules');
			await run('/amchome view main');
			assert(sent.at(-1).includes(`&#10003; ${{ battle: '⚔️ 1v1 Battle', skills: '🧠 Skills', blitz: '⚡ Blitz', raid: '🛡️ Team Raid' }[mode]}`), mode);
		}
		await run('/amchome time 75');
		assert(sent.at(-1).includes('<small>Time:</small> <b>75s</b>'));
		await run('/amchome time 9000');
		assert(sent.at(-1).includes('Usage: /amchome time') && sent.at(-1).includes('<b>75s</b>'));
		await run('/amchome time normal');
		await run('/amchome warning off');
		assert(sent.at(-1).includes('<small>Time warning:</small> <b>Off</b>'));
		await run('/amchome warning on');
		await run('/amchome settings');
		assert(!sent.at(-1).includes('Time warning:'));
	});

	it('has what a miss does in the settings, only on 1v1 Battle and Blitz', async () => {
		await run('/amchome');
		await run('/amchome settings');
		assert(sent.at(-1).includes('<small>If you miss:</small> <b>Random move, 1x</b>'));
		await run('/amchome miss picked');
		for (const mode of ['battle', 'skills', 'blitz', 'raid']) {
			await run(`/amchome mode ${mode}`);
			assert.equal(sent.at(-1).includes('<small>If you miss:</small> <b>Your move, 0.5x</b>'), ['battle', 'blitz'].includes(mode), mode);
		}
		await run('/amchome miss maybe');
		assert(sent.at(-1).includes('Usage: /amchome miss'));
		await run('/amchome miss random');
	});

	it('has no text shadow on colored buttons, where it would smear white text', async () => {
		await run('/amchome');
		for (const mode of ['battle', 'skills', 'blitz', 'raid']) {
			await run(`/amchome mode ${mode}`);
			const white = [...sent.at(-1).matchAll(/<(?:button|summary) [^>]*style="([^"]*color:#fff[^"]*)"/g)].map(m => m[1]);
			assert(white.length >= 3, mode);
			for (const style of white) assert(style.includes('text-shadow:none'), `${mode}: ${style}`);
		}
	});

	it('has the bot difficulty in a dropdown', async () => {
		await run('/amchome');
		await run('/amchome bot hard');
		const card = sent.at(-1);
		assert.match(card, /<summary[^>]*><small>Difficulty:<\/small> <b>Hard<\/b>/);
		assert(card.includes('value="/amchome bot easy"') && card.includes('value="/amchome bot normal"'));
	});

	it('has a Teams toggle on every 1v1 tab, which changes what Start and Solo open', async () => {
		const bots = { battle: 'Mr. Commuting', skills: 'Mr. Commuting (Skills)', blitz: 'Mr. Commuting (Blitz)' };
		const starts = {
			battle: 'data-cmd="/challenge an opponent, gen9ou"', skills: 'data-cmd="/challenge an opponent (Skills), gen9ou"',
			blitz: 'data-cmd="/challenge an opponent (Blitz), gen9ou"',
		};
		for (const mode in bots) {
			await run(`/amchome mode ${mode}`);
			await run(`/amchome teams chosen`);
			const card = sent.at(-1);
			assert(card.includes(starts[mode]), mode);
			assert(card.includes(`data-cmd="/challenge ${bots[mode]}, gen9ou"`), mode);
			assert(!card.includes('value="/search'), mode);
			await run(`/amchome view chosenrules`);
			await run(`/amchome view main`);
			assert(sent.at(-1).includes(starts[mode]), `Back goes to ${mode}`);
			await run(`/amchome teams random`);
			assert(!sent.at(-1).includes(starts[mode]), mode);
		}
	});

	it('searches with the format and team picked in the challenge window', async () => {
		const windows = [], popups = [];
		user.sendTo = (to, msg) => { sent.push(msg); };
		user.send = msg => { if (/^\|pm\| (an opponent|Team Picker)\|/.test(msg)) windows.push(msg); };
		user.popup = msg => popups.push(msg);
		user.connections[0].popup = msg => popups.push(msg);
		Users.users.set(user.id, user);
		const details = JSON.parse(await new Promise(resolve => {
			user.connections[0].send = msg => { if (msg.startsWith('|queryresponse|userdetails|')) resolve(msg.slice(27)); };
			void run('/cmd userdetails anopponent');
		}));
		assert(details.rooms, 'the client opens the window only for someone online');
		assert.equal(details.name, 'an opponent');

		await run('/amchome mode battle');
		await run('/amchome teams chosen');
		await run('/utm Garchomp||leftovers|roughskin|earthquake|Adamant|252,252,,,4,|||||');
		await run('/challenge anopponent, gen9ubers');
		assert(Ladders('gen9ubers').hasSearch(user), popups.at(-1));
		assert(windows.at(-1).startsWith('|pm| an opponent|') && windows.at(-1).endsWith('|/challenge'), 'the window closes');
		await run('/cancelsearch');
		assert(sent.filter(m => m.includes('|amchome|')).at(-1).includes('data-cmd="/challenge an opponent, gen9ubers"'), 'it opens on that format next time');

		await run('/utm Garchomp||leftovers|roughskin|spore|Adamant|252,252,,,4,|||||');
		await run('/challenge anopponent, gen9ou');
		assert(!Ladders('gen9ou').hasSearch(user));
		assert.match(windows.at(-1), /^\|pm\| Team Picker\|.*\/challenge gen9ou\|/, 'pick another team after a rejected one');

		await run('/challenge anopponent, gen9ou@@@Sleep Clause Mod');
		assert.match(popups.at(-1), /can't search for an opponent/);
		assert.equal(Ladders.getSearches(user.id).length, 0);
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

	it('plays Skills and Blitz in any format', async () => {
		const other = makeUser(`Card Skiller ${count}`, `127.0.4.${count}`);
		const popups = [];
		for (const u of [user, other]) {
			Users.users.set(u.id, u);
			u.joinRoom(room.roomid);
			u.popup = msg => popups.push(msg);
			u.connections[0].popup = msg => popups.push(msg);
		}
		user.sendTo = (to, msg) => { sent.push(msg); };
		const as = (u, message) => Chat.parse(message, null, u, u.connections[0]);
		const team = '/utm Garchomp||leftovers|roughskin|earthquake|Adamant|252,252,,,4,|||||]Skarmory||leftovers|sturdy|bravebird|Impish|252,,252,,4,|||||';
		const battleOf = u => Rooms.get([...u.games].at(-1))?.battle;
		const end = () => { for (const roomid of [...user.games]) Rooms.get(roomid)?.destroy(); };
		try {
			await run('/amchome mode skills');
			await run('/amchome teams chosen');
			// two players in the same mode and format meet; a player in the plain format doesn't
			await as(other, team);
			await as(other, '/challenge anopponent, gen9doublesou');
			await as(user, team);
			await as(user, '/challenge anopponentskills, gen9doublesou');
			assert.deepEqual(Ladders.getSearches(user.id), ['gen9doublesou@@@Skills Mod'], popups.at(-1));
			assert(sent.filter(m => m.includes('|amchome|')).at(-1).includes('Searching for a player in Doubles OU (Skills)...'));
			await as(other, '/cancelsearch');
			await as(other, team);
			await as(other, '/challenge anopponentskills, gen9doublesou');
			assert.equal(Ladders.getSearches(user.id).length, 0);
			assert(battleOf(user).skills && battleOf(user).gameType === 'doubles');
			assert.equal(battleOf(user).challengeType, 'unrated');
			end();

			// OU and Random Battle are the formats in Find a battle
			await as(user, team);
			await as(user, '/challenge anopponentblitz, gen9ou');
			assert.deepEqual(Ladders.getSearches(user.id), ['gen9mathcountsblitzchosenteams'], popups.at(-1));
			await as(user, '/cancelsearch');

			// Mr. Commuting, in a format with a clock of its own
			await as(user, '/challenge mrcommutingblitz, gen9bssfactory');
			let battle = battleOf(user);
			assert(battle?.quizBot && battle.blitz, popups.at(-1));
			assert.equal(battle.timer.settings.starting, 120);
			assert.equal(battle.timer.settings.maxPerTurn, 35);
			assert(battle.timer.timerRequesters.size, 'the clock is on');
			end();
			await as(user, team);
			await as(user, '/challenge mrcommutingskills, gen9ubers');
			battle = battleOf(user);
			assert(battle?.quizBot && battle.skills && !battle.blitz, popups.at(-1));
			end();

			// other custom rules still can't be searched
			await as(user, team);
			await as(user, '/challenge anopponent, gen9ou@@@Skills Mod, !Sleep Clause Mod');
			assert.equal(Ladders.getSearches(user.id).length, 0);
		} finally {
			end();
			for (const u of [user, other]) Ladders.cancelSearches(u);
			other.disconnectAll();
			other.destroy();
		}
	});

	it('invites active players from every tab', async () => {
		const friend = makeUser(`Card Friend ${count}`, `127.0.2.${count}`);
		for (const u of [user, friend]) Users.users.set(u.id, u);
		user.sendTo = (to, msg) => { sent.push(msg); };
		const friendRow = () => sent.filter(m => m.includes('|amchome|')).at(-1).split(/<\/?tr>/).find(row => row.includes(friend.name));
		const formats = { battle: 'gen9randombattle', skills: 'gen9amcrandomskills', blitz: 'gen9mathcountsblitz' };
		try {
			await run('/amchome');
			assert(!friendRow(), 'closed at first');
			await run('/amchome invites');
			for (const mode in formats) {
				await run(`/amchome mode ${mode}`);
				assert(friendRow().includes(`value="/amchome invite ${friend.id}"`), mode);
				user.lastChallenge = 0;
				user.battleSettings.team = 'Pikachu||||thunderbolt|||||||';
				await run(`/amchome invite ${friend.id}`);
				const challenge = Ladders.challenges.search(user.id, friend.id);
				assert.equal(challenge?.format, formats[mode]);
				assert(friendRow().includes('>Invited<') && !friendRow().includes('<button'), mode);
				await Chat.parse(`/reject ${user.id}`, null, friend, friend.connections[0]);
				assert(friendRow().includes('>Invite</button>'), 'they can be invited again once they say no');
			}
			await run('/amchome mode battle');
			await run('/amchome teams chosen');
			assert(friendRow().includes(`data-cmd="/challenge ${friend.id}, gen9ou"`), 'your own team is picked in the challenge window');
			await run('/amchome mode skills');
			assert(friendRow().includes(`data-cmd="/challenge ${friend.id} (Skills), gen9ou"`));
			for (const [mode, rule] of [['skills', 'Skills Mod'], ['blitz', 'MATHCOUNTS Blitz Mod']]) {
				user.lastChallenge = 0;
				await run('/utm Garchomp||leftovers|roughskin|earthquake|Adamant|252,252,,,4,|||||');
				await run(`/challenge ${friend.id}${mode}, gen9ubers`);
				assert.equal(Ladders.challenges.search(user.id, friend.id)?.format, `gen9ubers@@@${rule}`);
				await Chat.parse(`/reject ${user.id}`, null, friend, friend.connections[0]);
			}
			await run('/amchome mode raid');
			assert(friendRow().includes(`value="/raid invite ${friend.id}"`));
		} finally {
			Ladders.challenges.clearFor(user.id);
			friend.disconnectAll();
			friend.destroy();
		}
	});

	it('turns the green button into Cancel while a search is running', async () => {
		const other = makeUser(`Card Rival ${count}`, `127.0.3.${count}`);
		for (const u of [user, other]) Users.users.set(u.id, u);
		other.joinRoom(room.roomid);
		user.sendTo = (to, msg) => { sent.push(msg); };
		const card = () => sent.filter(m => m.includes('|amchome|')).at(-1);
		const canCancel = () => card().includes('value="/cancelsearch"');
		const ladder = Ladders('gen9randombattle');
		try {
			await run('/amchome');
			for (let i = 0; i < 2; i++) {
				assert(!canCancel() && card().includes('value="/search gen9randombattle"'));
				await run('/search gen9randombattle');
				assert(canCancel() && !card().includes('value="/search gen9randombattle"'));
				assert(card().includes('Searching for a player in Random Battle...'));
				if (i) break;
				await run('/cancelsearch');
				assert(!ladder.hasSearch(user));
			}
			// other tabs can cancel it too
			await run('/amchome mode blitz');
			assert(canCancel() && card().includes('Searching for a player in Random Battle...'));
			// finding someone ends the search
			await Chat.parse('/search gen9randombattle', room, other, other.connections[0]);
			assert(!ladder.hasSearch(user), 'they were matched');
			assert(!canCancel());
		} finally {
			for (const roomid of [...user.games]) Rooms.get(roomid)?.destroy();
			Ladders.cancelSearches(user);
			other.disconnectAll();
			other.destroy();
		}
	});

	it('answers the first press of Showdown\'s Battle! button with the card, and searches on the second', async () => {
		const got = [];
		user.connections[0].send = msg => got.push(msg);
		Users.users.set(user.id, user);
		const ladder = Ladders('gen9randombattle');
		const press = () => Chat.parse('/search gen9randombattle', null, user, user.connections[0]);
		Config.amchomerooms = [room.roomid];
		for (let i = 0; i < 2; i++) {
			sent.length = got.length = 0;
			await press();
			assert(!ladder.hasSearch(user));
			assert(sent.at(-1).startsWith('|uhtml|amchome|'));
			assert(got.some(msg => msg.startsWith('|popup||html|')));
			assert(got.some(msg => msg.startsWith('|updatesearch|{"searching":[]')), 'the button stops saying Connecting');
			await press();
			assert(ladder.hasSearch(user));
			await run('/cancelsearch');
		}
		// the card's own buttons search at once
		await run('/search gen9randombattle');
		assert(ladder.hasSearch(user));
		await run('/cancelsearch');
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
