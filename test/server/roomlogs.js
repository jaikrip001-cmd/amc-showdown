'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const os = require('os');
const path = require('path');

const { Roomlogs } = require('../../dist/server/roomlogs');

describe('Lobby chat after a server restart', () => {
	let dir = null;
	let file = null;
	let oldConfig = null;
	// a new Roomlog is what a restarted server makes
	const start = (roomid = 'lobby') => new Roomlogs.Roomlog({ roomid });
	const chat = log => log.log.map(line => line.split('|').slice(3).join('|'));

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lobby-chat-'));
		file = path.join(dir, 'lobby-chat.json');
		oldConfig = global.Config;
		global.Config = { ...oldConfig, logsdir: dir, nofswriting: false, logchat: false };
	});
	afterEach(() => {
		global.Config = oldConfig;
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it('brings back the messages with their times, and keeps adding to them', () => {
		const before = start();
		before.add('|c| Alice|hello').add('|c|+Bob|a | b');
		const after = start();
		assert.deepEqual(after.log, before.log);
		after.add('|c| Alice|back again');
		assert.deepEqual(chat(start()), [' Alice|hello', '+Bob|a | b', ' Alice|back again']);
	});

	it('leaves out boxes and buttons', () => {
		start().add('|raw|<b>box</b>').add('|uhtml|raid|<button>Join</button>')
			.add('|c| Alice|/uhtml raid,<button>Join</button>').add('|c| Alice|hi');
		assert.deepEqual(chat(start()), [' Alice|hi']);
	});

	it('keeps only the recent messages', () => {
		const log = start();
		for (let i = 0; i < 150; i++) {
			log.add(`|c| Alice|${i}`);
			log.truncate();
		}
		const after = start();
		after.truncate();
		assert.equal(after.log.length, 100);
		assert.equal(chat(after)[99], ' Alice|149');
	});

	it('does not bring back hidden messages', () => {
		const log = start();
		log.add('|c| Alice|hello').add('|c| Bob|spam');
		log.clearText(['bob']);
		assert.deepEqual(chat(start()), [' Alice|hello']);
	});

	it('only saves the lobby', () => {
		start('staff').add('|c| Alice|secret');
		assert(!fs.existsSync(file));
		assert.deepEqual(start('staff').log, []);
	});

	it('still starts when the file is broken', () => {
		fs.writeFileSync(file, '["|c:|1|');
		assert.deepEqual(start().log, []);
		fs.writeFileSync(file, '{}');
		assert.deepEqual(start().log, []);
	});
});
