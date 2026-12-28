/**
 * How often a player beats Mr. Commuting, in simulated Random Battles without a server.
 *
 *   node test/scripts/quiz-bot/warm-up-sim.js [battles for each number]                 warm-up battles, Easy and Normal
 *   node test/scripts/quiz-bot/warm-up-sim.js [battles for each number] 1500,1500/1900  Auto at these ratings (math/battle)
 *
 * Both sides follow the quiz rules: right = the move they pick, wrong = a random move and a +1 for the opponent.
 * A beginner gets 30%, 40% or 50% right. On Auto it's 40%, 60% or 75%: questions are picked so that about 60% are right.
 * "knows Pokemon" picks moves like his Easy AI, "new to it" picks half of
 * them at random. Nobody switches by choice.
 */
'use strict';

const { Dex, toID } = require('../../../dist/sim/dex');
// the server's globals, for quiz-bot
Object.assign(global, { Dex, toID, Config: {} });
const { BattleStream } = require('../../../dist/sim/battle-stream');
const { raidBossChoice } = require('../../../dist/sim/raid-boss-ai');
const { Teams } = require('../../../dist/sim/teams');
const QuizGate = require('../../../dist/server/quiz-gate');
const QuizBot = require('../../../dist/server/quiz-bot');

const BATTLES = Number(process.argv[2]) || 200;
const FORMAT = 'gen9randombattle';

/** 1 = the beginner won, 0 = he did, 0.5 = a tie or it never ended */
function play(bot, right, novice) {
	const stream = new BattleStream({ keepAlive: true });
	stream.push = () => {};
	const write = line => stream._write(line);
	write(`>start ${JSON.stringify({ formatid: FORMAT })}`);
	write(`>player p1 ${JSON.stringify({ name: 'Player', team: Teams.pack(Teams.generate(FORMAT)) })}`);
	const { team, signature } = bot.team();
	write(`>player p2 ${JSON.stringify({ name: 'Mr. Commuting', team: team || Teams.pack(Teams.generate(FORMAT)) })}`);
	if (signature) {
		write(`>quizbotsig p2 ${JSON.stringify({
			species: toID(signature.species), power: signature.power, stats: signature.stats,
			megaAbility: signature.megaAbility ? toID(signature.megaAbility) : undefined,
		})}`);
	}
	const battle = stream.battle;
	const sig = signature ? ` ${toID(signature.species)}:${signature.power}` : '';
	const chance = { p1: right, p2: bot.chance };
	for (let step = 0; step < 1000 && !battle.ended; step++) {
		// every choice is worked out before either is made
		const turns = battle.sides.filter(side => side.activeRequest && !side.isChoiceDone());
		const misses = turns.filter(side => side.activeRequest.active && Math.random() >= chance[side.id]);
		for (const side of misses) write(`>quizresult ${side.id} wrong ${QuizGate.pickBoostStat()}`);
		for (const side of turns) {
			let choice = null;
			if (misses.includes(side) || (side.id === 'p1' && novice && side.activeRequest.active && Math.random() < 0.5)) {
				choice = QuizGate.randomMoveChoice(JSON.stringify(side.activeRequest));
			}
			if (choice) {
				write(`>${side.id} ${choice}`);
			} else if (side.id === 'p2') {
				write(`>quizbot p2 ${bot.difficulty}${sig}`);
			} else {
				write(`>p1 ${raidBossChoice(battle, side, Math.random, { tera: 'auto', noise: 0.9, smartSwitch: true }) || 'default'}`);
			}
		}
	}
	const score = battle.winner === 'Player' ? 1 : battle.winner ? 0 : 0.5;
	battle.destroy();
	return score;
}
const normal = difficulty => ({
	name: difficulty, difficulty, chance: QuizBot.correctChance(difficulty === 'easy' ? 0 : 1, null), team: () => QuizBot.makeBotTeam(FORMAT),
});
const warmUps = [normal('normal'), normal('easy'), ...QuizBot.WARM_UP.map((step, i) => ({
	name: `warm-up ${i + 1}`, difficulty: 'easy', chance: QuizBot.correctChance(0, null) + step.chance,
	team: () => QuizBot.makePlainTeam(FORMAT, step.levels),
}))];
/** "1500", or "1500/1900" for math/battle */
const auto = text => {
	const [math, battle = math] = text.split('/').map(Number);
	const { strength, skill } = QuizBot.autoPlan(math, battle);
	return {
		name: `auto ${text}`, difficulty: QuizBot.noiseFor(skill), chance: QuizBot.correctChance(strength, null),
		team: () => {
			const { aces, levels } = QuizBot.autoPlan(math, battle);
			return aces ? QuizBot.makeBotTeam(FORMAT) : QuizBot.makePlainTeam(FORMAT, levels);
		},
	};
};
const ratings = process.argv[3]?.split(',');
const rows = ratings?.map(auto) || warmUps;
const shares = ratings ? [0.4, 0.6, 0.75] : [0.3, 0.4, 0.5];
console.log('player:'.padEnd(14), '--knows Pokemon-- ----new to it----');
console.log('gets right'.padEnd(14), [...shares, ...shares].map(share => `${share * 100}%`.padStart(5)).join(' '));
for (const bot of rows) {
	const cells = [];
	for (const novice of [false, true]) {
		for (const right of shares) {
			let won = 0;
			for (let i = 0; i < BATTLES; i++) won += play(bot, right, novice);
			cells.push(`${Math.round(100 * won / BATTLES)}%`.padStart(5));
		}
	}
	console.log(bot.name.padEnd(14), cells.join(' '));
}
