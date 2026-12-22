/**
 * Lists every saved quiz answer with the "too fast" and "guessing" checks applied (see "Saved answers" in AMC-QUIZ.md).
 *
 * Usage, from the repo folder:  node build && node tools/answers.js [answers.jsonl] > answers.csv
 * The default is logs/answers.jsonl. The CSV goes to the file; a summary of each player is printed to the screen.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { AnswerChecker, LOG_PATH, parseAnswers } = require('../dist/server/quiz-answers');

const file = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '..', LOG_PATH);
if (!fs.existsSync(file)) {
	console.error(`${file} not found: no answers have been saved yet.`);
	process.exit(1);
}

const cell = value => {
	let text = String(value);
	// a raid answer is whatever the player typed: don't let a spreadsheet run it as a formula
	if (/^[=+@-]/.test(text) && !/^-?[\d.]+$/.test(text)) text = `'${text}`;
	return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const rows = [['time', 'player', 'question', 'part', 'mode', 'answer', 'result', 'seconds', 'read_seconds', 'left_out']];
const checker = new AnswerChecker();
const players = new Map();
for (const saved of parseAnswers(fs.readFileSync(file, 'utf8'))) {
	const a = checker.add(saved);
	rows.push([
		new Date(a.time).toISOString(), a.userid, a.qid, a.part || '', a.mode, a.picked, a.result,
		(a.ms / 1000).toFixed(1), a.readMs ? (a.readMs / 1000).toFixed(1) : '', a.excluded,
	]);
	if (!players.has(a.userid)) players.set(a.userid, { answered: 0, right: 0, tooFast: 0 });
	const player = players.get(a.userid);
	if (a.result === 'right' || a.result === 'wrong') player.answered++;
	if (a.result === 'right') player.right++;
	if (a.tooFast) player.tooFast++;
}
process.stdout.write(rows.map(row => row.map(cell).join(',')).join('\n') + '\n');

for (const [userid, p] of [...players].sort((a, b) => b[1].answered - a[1].answered)) {
	console.error(`${userid}: ${p.answered} answered, ${p.right} right, ${p.tooFast} too fast` +
		`${checker.isGuessing(userid) ? ', GUESSING right now' : ''}`);
}
