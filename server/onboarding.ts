/**
 * Onboarding for new players: the 3-step welcome on the /amchome card, and one tip in their first battle that says what
 * the buttons on a problem do. The card itself is in chat-plugins/amc-home.
 *
 * It starts when someone picks a name this server hasn't seen: one with no line in logs/onboarding.jsonl and no saved
 * answers. Skip ends it, and /tutorial starts it again. Each step a player reaches is one line in that file, the last
 * line for a name counts, and it's a .jsonl so the nightly backup has it.
 */
import { FS } from '../lib';
import * as QuizHistory from './quiz-history';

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

export interface TipOptions {
	/** the answer is typed, not A to E */
	typed?: boolean;
	/** the problem is for switching, not for a move */
	forSwitch?: boolean;
	/** the card has the "Next problems from" menu */
	levelMenu?: boolean;
}
/** For someone's first problem: the tip to send with it, or '' once they've had it. */
export function takeTip(userid: ID, options: TipOptions): string {
	if (getStage(userid) === 'done') return '';
	setStage(userid, 'done');
	return renderTip(options);
}
export function renderTip({ typed, forSwitch, levelMenu }: TipOptions = {}): string {
	const rows = [
		typed ? `<b>Submit</b>: type your answer in the box first.` : `<b>A</b> to <b>E</b>: click your answer.`,
		`<b>Skip</b>: gives up on this problem. You use a random move.`,
		`<b>&#128421; Fullscreen</b>: makes the problem big. <b>Back to battle</b> brings you back here.`,
		levelMenu ? `<b>&#9881;&#65039; Gear</b>: opens <b>Next problems from</b>, to make the next ones easier or harder.` : ``,
		`<b>&#128681; Report</b>: tells us something is wrong with the problem.`,
	].filter(Boolean);
	return `<div class="infobox" style="border:2px solid #2f6fd6">` +
		`<b>&#128075; Get the problem right and ${forSwitch ? 'you switch' : 'your move goes through'}!</b>` +
		rows.map(row => `<br />&bull; ${row}`).join('') +
		`<div style="margin-top:4px"><button class="button" name="send" value="/tutorial close">Got it</button></div></div>`;
}
