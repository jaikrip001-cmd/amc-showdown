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
});
