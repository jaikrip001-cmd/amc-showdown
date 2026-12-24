/**
 * Lists the ratings worked out from the saved answers and ranked results (see "Ratings" in AMC-QUIZ.md).
 *
 * Usage, from the repo folder:  node build && node tools/ratings.js players > players.csv
 *                               node build && node tools/ratings.js questions > questions.csv
 * Reads logs/answers.jsonl, logs/ranked.jsonl and logs/setratings.jsonl, and the question data in data/amc and data/famat.
 */
'use strict';

const fs = require('fs');
const path = require('path');

global.Config = global.Config || {};
global.Monitor = global.Monitor || { crashlog: e => console.error(e) };
const QuizAnswers = require('../dist/server/quiz-answers');
const Ratings = require('../dist/server/quiz-ratings');

const what = process.argv[2];
if (what !== 'players' && what !== 'questions') {
	console.error('Usage: node tools/ratings.js players|questions > file.csv');
	process.exit(1);
}
const read = file => {
	const full = path.resolve(__dirname, '..', file);
	return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
};
const book = Ratings.buildBook(read(QuizAnswers.LOG_PATH), read(Ratings.RANKED_LOG_PATH), undefined, read(Ratings.SET_LOG_PATH));
const now = Date.now();
const round = n => Math.round(n);

let rows;
if (what === 'players') {
	rows = [['player', 'math_rating', 'math_rd', 'answers', 'battle_rating', 'battle_rd', 'ranked_battles']];
	const players = [...book.players.keys()].map(id => [id, book.current(id, now)]);
	players.sort((a, b) => b[1].math.rating - a[1].math.rating);
	for (const [id, p] of players) {
		rows.push([id, round(p.math.rating), round(p.math.rd), p.answers, round(p.battle.rating), round(p.battle.rd), p.battles]);
	}
} else {
	rows = [['question', 'rating', 'rd', 'difficulty', 'answers', 'expected_seconds']];
	const questions = [...book.questions.entries()].filter(([, q]) => q.answers || q.rightMs.length);
	questions.sort((a, b) => b[1].rating.rating - a[1].rating.rating);
	for (const [id, q] of questions) {
		const median = q.rightMs.length >= 5 ? [...q.rightMs].sort((a, b) => a - b)[q.rightMs.length >> 1] / 1000 : '';
		rows.push([id, round(q.rating.rating), round(q.rating.rd), round(Ratings.ratingToDifficulty(q.rating.rating)),
			q.answers, median === '' ? '' : median.toFixed(1)]);
	}
}
process.stdout.write(rows.map(row => row.join(',')).join('\n') + '\n');
console.error(`${rows.length - 1} ${what}`);
