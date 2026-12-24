/**
 * Lists every question with its permanent ID and current difficulty, easiest first, and checks the AMC IDs
 * (see "Question IDs and difficulty" in AMC-QUIZ.md). Questions with no difficulty yet come last.
 *
 * Usage, from the repo folder:  node build && node tools/question-ids.js [data folder] > question-ids.csv
 * The data folder holds amc/, famat/, mathcounts/ and aime/ (default: data). The CSV goes to the file; the summary and any problems are
 * printed to the screen.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const QuizGate = require('../dist/server/quiz-gate');
const TeamRaid = require('../dist/server/team-raid');

const data = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../data');
const load = (index, loader) => {
	if (fs.existsSync(path.join(data, index))) return loader(path.join(data, path.dirname(index)));
	console.error(`${path.join(data, index)} not found, skipped.`);
	return [];
};
const amc = load('amc/problems.idx', QuizGate.loadQuestions);
const famat = load('famat/problems.idx', QuizGate.loadQuestions);
const team = load('famat/team.idx', TeamRaid.loadTeamQuestions);

const mathcounts = fs.existsSync(path.join(data, 'mathcounts')) ? QuizGate.loadMathcounts(path.join(data, 'mathcounts')) : [];

const aime = load('aime/problems.idx', QuizGate.loadAime);

const cell = value => /[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value);
const rows = [['id', 'difficulty', 'exam', 'year', 'num', 'picture']];
for (const q of [...amc, ...famat, ...team, ...mathcounts, ...aime].sort(QuizGate.byDifficulty)) {
	rows.push([q.id, q.difficulty ?? '', q.exam, q.year ?? '', q.num, `${q.file || q.id}.png`]);
}
process.stdout.write(rows.map(row => row.map(cell).join(',')).join('\n') + '\n');

const summary = (name, list) =>
	console.error(`${name}: ${list.length} questions, ${list.filter(q => q.difficulty !== undefined).length} with a difficulty`);
summary('AMC', amc);
summary('FAMAT Individual', famat);
summary('FAMAT Team', team);
summary('MATHCOUNTS', mathcounts);
summary('AIME', aime);

const exams = new Map();
for (const q of amc) {
	const id = QuizGate.questionId(q.exam, q.num);
	if (q.id !== id) {
		console.error(`NO ID: ${q.file} (${q.exam} #${q.num}): ${id ? 'its ID is already taken' : 'exam name not recognized'}`);
		process.exitCode = 1;
	}
	if (!exams.has(q.exam)) exams.set(q.exam, new Set());
	exams.get(q.exam).add(q.num);
}
for (const [exam, nums] of exams) {
	const missing = [];
	for (let n = 1; n <= 25; n++) if (!nums.has(n)) missing.push(n);
	if (missing.length) console.error(`${exam}: not in the data: ${missing.map(n => `#${n}`).join(', ')}`);
}
