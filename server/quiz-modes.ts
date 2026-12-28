/**
 * Skills and Blitz in any format.
 *
 * Both have formats of their own (Random Battle and OU). Any other one becomes a Skills or Blitz one with the mode's rule,
 * like "gen9ubers@@@Skills Mod".
 *
 * On those tabs of the /amchome card, the format is picked in the client's own challenge window, which only tells the server a
 * name and a format. So the mode goes in the name: the window is for "Mr. Commuting (Skills)", and a challenge to
 * "mrcommutingskills" is one to Mr. Commuting with the rule added (see /challenge).
 */
import * as QuizBot from './quiz-bot';
import * as QuizGate from './quiz-gate';
import * as QuizSkills from './quiz-skills';
import * as TeamPicker from './team-picker';
import * as TeamRaid from './team-raid';

export type QuizMode = 'skills' | 'blitz';
interface ModeInfo {
	name: string;
	rule: string;
	/** formats that have one of their own for this mode, so everyone who picks them is in the same search */
	own: { [formatid: string]: string };
}
const MODES: Record<QuizMode, ModeInfo> = {
	skills: {
		name: 'Skills', rule: 'Skills Mod',
		own: { gen9ou: QuizSkills.SKILLS_CHOSEN_FORMAT_ID, gen9randombattle: QuizSkills.SKILLS_FORMAT_ID },
	},
	blitz: {
		name: 'Blitz', rule: QuizGate.BLITZ_RULE,
		own: { gen9ou: QuizGate.BLITZ_CHOSEN_FORMAT_ID, gen9randombattle: QuizGate.BLITZ_FORMAT_ID },
	},
};
export const MODE_IDS = Object.keys(MODES) as QuizMode[];

/** The format to play for this one in Skills or Blitz. One that has a mode already stays as it is. */
export function modeFormat(formatid: string, mode: QuizMode): string {
	const [base, rules] = formatid.split('@@@', 2);
	const id = Dex.formats.get(base).id;
	if (!rules && MODES[mode].own[id]) return MODES[mode].own[id];
	if (TeamRaid.isRaidFormat(id) || QuizGate.isBlitzFormat(formatid) || QuizSkills.isSkillsFormat(formatid)) return formatid;
	return `${id}@@@${rules ? `${rules}, ` : ''}${MODES[mode].rule}`;
}
/** The mode whose rule, and nothing else, was added to a format that can be searched for: the only custom rules a search takes */
export function searchMode(formatid: string): QuizMode | null {
	const [base, rule] = formatid.split('@@@', 2);
	if (!rule || !Dex.formats.get(base).searchShow) return null;
	return MODE_IDS.find(mode => MODES[mode].rule === rule) || null;
}
/** The format without its mode, for a window to open on */
export function baseFormat(formatid: string): string {
	for (const mode of MODE_IDS) {
		const own = MODES[mode].own;
		const base = Object.keys(own).find(id => own[id] === formatid);
		if (base) return base;
	}
	return formatid.split('@@@')[0];
}
/** "Ubers (Skills)" */
export function formatName(formatid: string): string {
	const mode = searchMode(formatid);
	return Dex.formats.get(formatid).name.replace('[Gen 9] ', '') + (mode ? ` (${MODES[mode].name})` : '');
}

/** Who the challenge window is for: "Mr. Commuting (Skills)" */
export function windowName(name: string, mode: QuizMode): string {
	return `${name} (${MODES[mode].name})`;
}
/** Who and which mode a window's name stands for, if it's one of these. A real user by that name comes first. */
export function parseWindow(username: string): { mode: QuizMode, id: ID, name: string } | null {
	const id = toID(username);
	const mode = MODE_IDS.find(m => id.endsWith(m) && id !== m);
	if (!mode || Users.getExact(id)?.connected) return null;
	const target = id.slice(0, -mode.length) as ID;
	const user = Users.getExact(target);
	const name = target === QuizBot.BOT_ID ? QuizBot.BOT_NAME : target === TeamPicker.SEARCH_ID ? TeamPicker.SEARCH_NAME :
		user?.connected ? user.name : '';
	return name ? { mode, id: target, name: windowName(name, mode) } : null;
}
