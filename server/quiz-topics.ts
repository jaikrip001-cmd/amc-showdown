/**
 * What each problem is about: algebra, geometry and so on, for My stats, Study mode and the challenges.
 *
 * - FAMAT: its division says it. Algebra I and II are both Algebra, and Theta mixes topics, so it has none.
 * - MATHCOUNTS and AIME: data/quiz-topics.json, one letter for each problem of a test. tools/topics/sort_topics.py made it from
 *   the words in the problems, so some are wrong; change a letter there to fix one.
 * - AMC: not sorted yet. Its tests only have to be added to data/quiz-topics.json.
 */
import { FS } from '../lib';

export const TOPICS = {
	algebra: 'Algebra', geometry: 'Geometry', counting: 'Counting & probability', numbertheory: 'Number theory',
	precalculus: 'Precalculus', calculus: 'Calculus', statistics: 'Statistics',
};
export type Topic = keyof typeof TOPICS;

const LETTERS: Record<string, Topic> = { A: 'algebra', G: 'geometry', C: 'counting', N: 'numbertheory' };
/** FAMAT divisions, as they are in question IDs */
const DIVISIONS: Record<string, Topic> = {
	algebrai: 'algebra', algebraii: 'algebra', geometry: 'geometry', precalculus: 'precalculus', calculus: 'calculus', statistics: 'statistics',
};

let tests: Record<string, string> | null = null;
/** The topic of a question by its permanent ID, or '' if it isn't sorted. */
export function topicOf(qid: string): Topic | '' {
	const famat = /^famat(?:team)?-([a-z]+)-/.exec(qid);
	if (famat) return DIVISIONS[famat[1]] || '';
	if (!tests) {
		try {
			tests = JSON.parse(FS('data/quiz-topics.json').readSync()) as Record<string, string>;
		} catch (e: any) {
			Monitor.crashlog(e, 'Reading data/quiz-topics.json');
			tests = {};
		}
	}
	const [, test, num] = /^(.+)-(\d+)$/.exec(qid) || [];
	return LETTERS[tests[test]?.[Number(num) - 1]] || '';
}
