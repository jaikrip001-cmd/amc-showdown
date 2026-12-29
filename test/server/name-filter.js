'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Names with a banned word', () => {
	// made up: a real banned word never goes in the repo
	const WORD = 'zorblatin';
	let NameFilter, Ranks, Ratings, Glicko, admin, sent, words;
	const run = async text => {
		sent = [];
		await Chat.parse(text, null, admin, admin.connections[0]);
		await sleep(5);
		return sent.join('\n');
	};
	before(() => {
		NameFilter = require('../../dist/server/name-filter');
		Ranks = require('../../dist/server/quiz-ranks');
		Ratings = require('../../dist/server/quiz-ratings');
		Glicko = require('../../dist/server/glicko2');
	});
	beforeEach(async () => {
		words = [...(Chat.filterWords.namefilter || [])];
		admin = makeUser('Filter Admin');
		admin.tempGroup = '~';
		admin.connections[0].send = data => sent.push(data);
		await run(`/filter add namefilter, ${WORD}`);
	});
	afterEach(() => {
		Chat.filterWords.namefilter = words;
		admin.disconnectAll();
		admin.destroy();
	});

	it('finds the word in capitals, in a longer name, and with spaces, symbols, digits or accents in it', () => {
		for (const name of [
			WORD, 'ZorBlatin', `xx${WORD}99`, 'Zorb Latin', 'z.o.r.b.l.a.t.i.n', 'zorb7latin', 'zorblat1n', 'Zórblatîn',
		]) assert(NameFilter.isBanned(name), name);
		for (const name of ['zorb', 'latin', 'RK', 'player 12']) assert(!NameFilter.isBanned(name), name);
	});

	it("doesn't let anybody take one, and an admin can allow one or take the word off", async () => {
		const player = makeUser('Name Tester');
		const got = [];
		player.connections[0].send = data => got.push(data);
		try {
			await player.rename('Zorb Latin 5', '', false, player.connections[0]);
			assert.equal(player.id, 'nametester');
			assert(got.join('\n').includes('banned word'));
			assert.equal(Chat.namefilter('Zorblatin', player), '');
			assert.equal(Chat.namefilter('Someone', player), 'Someone');
			await run(`/filter remove namefilter, ${WORD}`);
			assert.equal(Chat.namefilter('Zorblatin', player), 'Zorblatin');
		} finally {
			player.disconnectAll();
			player.destroy();
		}
	});

	it('leaves them and the bots out of the lists, without losing their ratings', async () => {
		const player = (rating, count) => ({
			math: Glicko.newRating(rating, 80), battle: Glicko.newRating(rating, 80), mathAt: 0, battleAt: 0, answers: count, battles: count,
		});
		const { players } = Ratings.ratings();
		const saved = new Map(players);
		players.clear();
		const Ladder = require('../../dist/server/ladders-local').LadderStore;
		const row = (name, elo) => [toID(name), elo, name, 1, 0, 0, ''];
		Ladder.ladderCaches.set('gen9ou', [row('Zorblatin', 1300), row('Friend', 1200)]);
		try {
			players.set('zorblatin1', player(1800, 50));
			players.set('zorblatin2', player(1700, 5));
			players.set('mrcommuting', player(1500, 11));
			players.set('friend', player(1600, 50));
			for (const kind of ['math', 'battle']) {
				const { standings, placing } = Ranks.leaderboard(kind);
				assert.deepEqual(standings.map(s => [s.place, s.userid]), [[1, 'friend']]);
				assert.deepEqual(placing, []);
			}
			assert(!(await run('/leaderboard')).toLowerCase().includes('zorblatin'));
			const rating = await run('/rating zorblatin1');
			assert(rating.includes('not rated yet') && !rating.includes('1800'));
			assert.equal(players.get('zorblatin1').math.rating, 1800);

			const [, top] = await new Ladder('gen9ou').getTop();
			assert(!top.includes('Zorblatin') && top.includes('<td>1</td><td>Friend</td>'), top);
			assert.equal(await new Ladder('gen9ou').visualize('Zorblatin'), '');
			assert.equal((await new Ladder('gen9ou').getLadder()).length, 2);
		} finally {
			Ladder.ladderCaches.delete('gen9ou');
			players.clear();
			for (const [id, p] of saved) players.set(id, p);
		}
	});
});
