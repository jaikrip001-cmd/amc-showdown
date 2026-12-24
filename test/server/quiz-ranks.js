'use strict';

const assert = require('assert').strict;
const { makeUser } = require('../users-utils');

const sleep = ms => new Promise(resolve => { setTimeout(resolve, ms); });

describe('Ranks and the leaderboard', () => {
	let Ranks, Ratings, Glicko;
	before(() => {
		Ranks = require('../../dist/server/quiz-ranks');
		Ratings = require('../../dist/server/quiz-ratings');
		Glicko = require('../../dist/server/glicko2');
	});
	const player = (math, answers, battle = 1500, battles = 0) => ({
		math: Glicko.newRating(math, 80), battle: Glicko.newRating(battle, 80), mathAt: 0, battleAt: 0, answers, battles,
	});

	it('goes by the rating as shown, with every Pokemon a real one', () => {
		const names = [9.4, 10, 499, 500, 900, 1099.4, 1099.5, 1300, 1500, 1700, 1900, 2100, 2300, 2499.4, 2500, 3000].map(r => Ranks.rankFor(r).name);
		assert.deepEqual(names, ['Sunkern', 'Luvdisc', 'Luvdisc', 'Magikarp', 'Magikarp', 'Magikarp', 'Psyduck', 'Slowpoke', 'Porygon', 'Gyarados', 'Dragonite', 'Mewtwo',
			'Arceus', 'Arceus', 'Incineroar', 'Incineroar']);
		assert.equal(Ranks.rankFor(-50).name, 'Sunkern');
		for (const [i, rank] of Ranks.RANKS.entries()) {
			assert(Dex.species.get(rank.name).exists, rank.name);
			assert(!i || rank.from > Ranks.RANKS[i - 1].from, 'lowest first');
		}
	});

	it('gives a rank after enough questions or ranked battles, each on its own', () => {
		assert.equal(Ranks.rankOf(player(1800, 29, 1200, 10), 'math'), null);
		assert.equal(Ranks.rankOf(player(1800, 30), 'math').name, 'Gyarados');
		assert.equal(Ranks.rankOf(player(1800, 30, 1200, 9), 'battle'), null);
		assert.equal(Ranks.rankOf(player(1800, 0, 1200, 10), 'battle').name, 'Psyduck');
	});

	it('orders everyone, shares a place on a tie, and lists who has not played enough', () => {
		const book = new Ratings.RatingBook(() => null);
		book.players.set('low', player(1200, 50));
		book.players.set('tie1', player(1600.2, 40));
		book.players.set('tie2', player(1599.9, 40));
		book.players.set('top', player(2550, 90));
		book.players.set('new', player(2900, 3));
		book.players.set('newer', player(1500, 7));
		book.players.set('battler', player(1500, 0, 1700, 12));
		const math = Ranks.leaderboard('math', book);
		assert.deepEqual(math.standings.map(s => [s.place, s.userid]), [[1, 'top'], [2, 'tie1'], [2, 'tie2'], [4, 'low']]);
		assert.deepEqual(math.placing.map(p => p.userid), ['newer', 'new']);
		const battle = Ranks.leaderboard('battle', book);
		assert.deepEqual(battle.standings.map(s => s.userid), ['battler']);
		assert.equal(battle.placing.length, 0);
	});

	describe('the tab', () => {
		let user, connection, sent, saved;
		beforeEach(() => {
			saved = new Map(Ratings.ratings().players);
			Ratings.ratings().players.clear();
			user = makeUser('Rank Fan');
			connection = user.connections[0];
			connection.send = data => sent.push(data);
		});
		afterEach(() => {
			Ratings.ratings().players.clear();
			for (const [id, p] of saved) Ratings.ratings().players.set(id, p);
			user.disconnectAll();
			user.destroy();
		});
		const makeAdmin = () => { user.tempGroup = '~'; };
		const run = async text => {
			sent = [];
			await Chat.parse(text, null, user, connection);
			await sleep(5);
			return sent.join('\n');
		};

		it('shows both boards, to someone with no answers too, and your own place when it is far down', async () => {
			assert((await run('/leaderboard')).includes('Nobody has a rank here yet'));
			const { players } = Ratings.ratings();
			for (let i = 0; i < 60; i++) players.set(`p${i}`, player(2600 - i, 40));
			players.set(user.id, player(1550, 35, 1900, 2));
			let page = await run('/leaderboard math');
			assert(page.includes('<b>61</b>') && page.includes('Rank Fan</username></b> <small>(you)'));
			assert(page.includes('name="p49"') && !page.includes('name="p50"'));
			page = await run('/mystats board battle');
			assert(page.includes('pokemon="unownquestion"') && page.includes('(2/10)'));
			page = await run('/rating');
			assert(page.includes('Porygon') && page.includes('Unown'));
		});

		it('lets an admin really set a rating, by rank or number, and undo it', async () => {
			const { players } = Ratings.ratings();
			const me = () => players.get(user.id);
			players.set(user.id, player(1550, 12, 1900, 20));
			await run('/setrating sunkern');
			assert.equal(me().math.rating, 1550, 'admins only');
			makeAdmin();
			let page = await run('/setrating Sunkern');
			assert(page.includes('1550 &rarr; 0') && page.includes('1900 &rarr; 0') && page.includes('/setrating off'));
			page = await run('/rating');
			assert.equal(page.split('Sunkern').length, 3, 'math, which was still Unown, and battle');
			assert.equal(Ranks.leaderboard('math').standings[0].rank.name, 'Sunkern');
			await run('/setrating math, 1200');
			assert.deepEqual([me().math.rating, me().battle.rating], [1200, 0]);
			for (const bad of ['', 'magikarp2', 'math', '99999']) await run(`/setrating ${bad}`);
			assert.deepEqual([me().math.rating, me().battle.rating], [1200, 0]);
			await run('/setrating Some One, battle, luvdisc');
			assert.equal(players.get('someone').battle.rating, 10);
			assert.equal(Ranks.leaderboard('battle').standings.length, 2, 'without any battles too');
			await run('/setrating math, off');
			assert.deepEqual([me().math.rating, me().battle.rating], [1550, 0]);
			await run('/setrating off');
			assert.equal(me().battle.rating, 1900);
			assert.equal(Ranks.rankOf(me(), 'math'), null, 'back to Unown');
		});
	});
});
