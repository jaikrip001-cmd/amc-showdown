/**
 * Lists every AMC question with its permanent ID, easiest first, and checks the IDs (see "Question IDs" in AMC-QUIZ.md).
 *
 * Usage, from the repo folder:  node build && node tools/question-ids.js [data folder] > question-ids.csv
 * The CSV goes to the file; the summary and any problems are printed to the screen.
 */
'use strict';

const path = require('path');
const QuizGate = require('../dist/server/quiz-gate');

const dir = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../data/amc');
const questions = QuizGate.loadQuestions(dir).sort((a, b) => a.id < b.id ? -1 : 1);

const cell = value => /[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value);
const rows = [['id', 'difficulty', 'level', 'exam', 'year', 'num', 'answer', 'picture']];
const exams = new Map();
const unassigned = [];
for (const q of questions) {
	rows.push([q.id, /^d(\d+)-/.exec(q.id)?.[1] || '', q.level, q.exam, q.year, q.num, q.ans, `${q.file}.png`]);
	if (q.id !== QuizGate.questionId(q.exam, q.num)) unassigned.push(q);
	if (!exams.has(q.exam)) exams.set(q.exam, new Set());
	exams.get(q.exam).add(q.num);
}
process.stdout.write(rows.map(row => row.map(cell).join(',')).join('\n') + '\n');

console.error(`${questions.length - unassigned.length} of ${questions.length} questions have an ID, from ${exams.size} exams.`);
for (const q of unassigned) {
	const why = QuizGate.questionId(q.exam, q.num) ? 'its ID is already taken' : 'exam name not recognized';
	console.error(`NO ID: ${q.file} (${q.exam} #${q.num}): ${why}`);
}
for (const [exam, nums] of exams) {
	const missing = [];
	for (let n = 1; n <= 25; n++) if (!nums.has(n)) missing.push(n);
	if (missing.length) console.error(`${exam}: not in the data: ${missing.map(n => `#${n}`).join(', ')}`);
}
if (unassigned.length) process.exitCode = 1;
