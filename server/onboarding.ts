/**
 * Onboarding for new players: the 3-step welcome on the /amchome card, and one tip in their first battle that says what a
 * right or wrong answer does in that mode and what the buttons on a problem do. The card itself is in chat-plugins/amc-home.
 *
 * It starts when someone picks a name this server hasn't seen: one with no line in logs/onboarding.jsonl and no saved
 * answers. Skip ends it, and /tutorial starts it again. Each step a player reaches is one line in that file, the last
 * line for a name counts, and it's a .jsonl so the nightly backup has it.
 */
import { FS } from '../lib';
import * as QuizHistory from './quiz-history';
import * as QuizMiss from './quiz-miss';

export const LOG_PATH = 'logs/onboarding.jsonl';

/** welcome = the card shows the 3 steps; battle = they've started a battle, and get the tip with its first problem */
export type Stage = 'welcome' | 'battle' | 'done';
const STAGES: Stage[] = ['welcome', 'battle', 'done'];

/** the /amchome card redraws itself when a player's stage changes */
export const events: { onChange: ((userid: ID) => void) | null } = { onChange: null };

let stages: Map<string, Stage> | null = null;

export function parseStages(text: string) {
	const parsed = new Map<string, Stage>();
	for (const line of text.split('\n')) {
		if (!line.trim()) continue;
		try {
			const { userid, stage } = JSON.parse(line);
			if (typeof userid === 'string' && STAGES.includes(stage)) parsed.set(userid, stage);
		} catch {
			// a line that was cut off when the server stopped
		}
	}
	return parsed;
}
function allStages() {
	if (!stages) {
		let text = '';
		try {
			text = FS(LOG_PATH).readIfExistsSync();
		} catch (e: any) {
			Monitor.crashlog(e, 'Reading the onboarding log');
		}
		stages = parseStages(text);
	}
	return stages;
}
/** Forget it all, so it's read again from the log (for tests). */
export function reload() {
	stages = null;
}

export function getStage(userid: string): Stage {
	return allStages().get(userid) || 'done';
}
export function setStage(userid: ID, stage: Stage) {
	if (allStages().get(userid) === stage) return;
	allStages().set(userid, stage);
	try {
		FS(LOG_PATH).appendSync(JSON.stringify({ time: Date.now(), userid, stage }) + '\n');
	} catch (e: any) {
		Monitor.crashlog(e, 'The onboarding log');
	}
	events.onChange?.(userid);
}

/** Someone picked this name: starts the welcome if the server hasn't seen it before, and says whether it did. */
export function welcome(userid: ID): boolean {
	if (allStages().has(userid) || QuizHistory.historyOf(userid).answers.length) return false;
	setStage(userid, 'welcome');
	return true;
}
/** They started a battle, so the card goes back to normal. */
export function startedBattle(userid: ID) {
	if (getStage(userid) === 'welcome') setStage(userid, 'battle');
}

/** The rules a battle is played by, which decide what a right or wrong answer does. */
export type TipMode = 'battle' | 'skills' | 'blitz' | 'raid';
export function tipMode(battle: { raid: unknown, blitz: boolean, skills: boolean }): TipMode {
	return battle.raid ? 'raid' : battle.blitz ? 'blitz' : battle.skills ? 'skills' : 'battle';
}
export interface TipOptions {
	mode?: TipMode;
	/** the answer is typed, not A to E */
	typed?: boolean;
	/** the problem is for switching, not for a move */
	forSwitch?: boolean;
	/** what a miss does to their move (see quiz-miss) */
	miss?: QuizMiss.MissMode;
}
/** For someone's first problem: the tip to send with it, or '' once they've had it. */
export function takeTip(userid: ID, options: TipOptions): string {
	if (getStage(userid) === 'done') return '';
	setStage(userid, 'done');
	return renderTip(options);
}
/** What a miss does. The problem cards don't say it, except in Skills. */
function missRows(mode: TipMode, forSwitch?: boolean, miss: QuizMiss.MissMode = 'random'): string[] {
	if (forSwitch) return [`<b>Wrong</b> or <b>Skip</b>: you stay in and use a random move.`];
	switch (mode) {
	case 'raid':
		return [`<b>Wrong</b>: a random move that does no damage to the boss.`, `<b>Skip</b>: a random move at half damage.`];
	case 'skills':
		return [`<b>Wrong</b>: a random move, usually weaker. On easier problems your opponent gets a bonus too.`,
			`<b>Skip</b>: the same random move, and nothing for your opponent.`];
	default:
		if (miss === 'picked') {
			const move = `${QuizMiss.missName(miss)} (a random one if it's a status move)`;
			return [`<b>Wrong</b>: ${move}, and your opponent gets a stat boost.`, `<b>Skip</b>: the same, but no boost.`];
		}
		return [`<b>Wrong</b>: a random move, and your opponent gets a stat boost.`, `<b>Skip</b>: a random move, no boost.`];
	}
}
/** What else counts in this mode, besides being right. */
const MODE_ROWS: Record<TipMode, string> = {
	battle: ``,
	skills: `<b>Harder is better</b>: the harder a problem is for you, the more damage a right answer does.`,
	blitz: `<b>Be fast</b>: the number next to the answer box is your move's priority. The higher one goes first.`,
	raid: `<b>Be fast</b>: the sooner you're right, the more damage your move does.`,
};
export function renderTip({ mode = 'battle', typed, forSwitch, miss }: TipOptions = {}): string {
	const levelMenu = mode === 'battle' || mode === 'skills';
	const rows = [
		typed ? `<b>Submit</b>: type your answer in the box first.` : `<b>A</b> to <b>E</b>: click your answer.`,
		forSwitch ? `` : MODE_ROWS[mode],
		...missRows(mode, forSwitch, miss),
		`<b>&#128421; Fullscreen</b>: makes the problem big. <b>Back to battle</b> brings you back here.`,
		levelMenu ? `<b>&#9881;&#65039; Gear</b>: opens <b>Next problems from</b>, to make the next ones easier or harder.` : ``,
		`<b>&#128681; Report</b>: tells us something is wrong with the problem.`,
	].filter(Boolean);
	return `<div class="infobox" style="border:2px solid #2f6fd6">` +
		`<b>&#128075; Get the problem right and ${forSwitch ? 'you switch' : 'your move goes through'}!</b>` +
		rows.map(row => `<br />&bull; ${row}`).join('') +
		`<div style="margin-top:4px"><button class="button" name="send" value="/tutorial close">Got it</button></div></div>`;
}
