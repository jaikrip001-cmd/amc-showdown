/**
 * Skills (Update 2.3.0): the question matters more than the move.
 *
 * In a format with the Skills Mod rule, every question for a move is Easy, Medium, Hard or Very hard *for that player*: how
 * likely they are to get it right, from their math rating and the question's rating (see quiz-ratings). The harder it
 * is, the more damage a right answer adds and the less a miss costs:
 * - Right: the move goes through, with a damage multiplier for the turn.
 * - Wrong: a random move with weaker damage, and by tier the opponent's Pokemon heals and gets a random stat boost.
 * - Skip or timeout: the same weaker random move, and nothing for the opponent.
 * - Switching takes an easy question as usual. A miss means staying in with a random move at SWITCH_MISS_DAMAGE.
 *
 * Every number is in this file. The battle itself (sim/battle-stream.ts, `>quizskill`) is sent the numbers, so changing
 * them here is enough, and old replays keep the ones they were played with.
 */
import * as Glicko from './glicko2';
import * as QuizRatings from './quiz-ratings';
import type { BoostStat, QuizQuestion } from './quiz-gate';

export interface SkillTier {
	name: string;
	/** a question is in the first tier whose `chance` is at or below the player's chance of getting it right */
	chance: number;
	/** damage multiplier for a right answer */
	right: number;
	/** damage multiplier of the random move after a miss, a skip or a timeout */
	missDamage: number;
	/** wrong answers only: share of its max HP the opponent's Pokemon heals */
	heal: number;
	/** wrong answers only: stages the opponent's Pokemon gets in a random stat (2 stages = double the stat) */
	boost: number;
	/**
	 * its backgrounds in the table, by column: the tier's name (also its question cards), right, your random move, your
	 * opponent. All light, so the text on them is dark (see QuizGate.skillStyle).
	 */
	colors: [string, string, string, string];
}
export const SKILL_TIERS: SkillTier[] = [
	{
		name: 'Easy', chance: 0.75, right: 1.25, missDamage: 0.5, heal: 0.25, boost: 2,
		colors: ['#DCF0DC', '#ECF7EC', '#E6EFCE', '#D5E0D6'],
	},
	{
		name: 'Medium', chance: 0.5, right: 1.5, missDamage: 0.5, heal: 0.125, boost: 0,
		colors: ['#DAE8F5', '#EAF2FA', '#E4E9E0', '#D3D9EB'],
	},
	{
		name: 'Hard', chance: 0.25, right: 2, missDamage: 0.75, heal: 0, boost: 0,
		colors: ['#F5DCE6', '#FAECF1', '#F8E0D5', '#E9CEDF'],
	},
	{
		name: 'Very hard', chance: 0, right: 2.5, missDamage: 1, heal: 0, boost: 0,
		colors: ['#E6DCF5', '#F1ECFA', '#EDE0E0', '#DDCEEB'],
	},
];
/** a missed or skipped question for switching, and running out of time without picking anything */
export const SWITCH_MISS_DAMAGE = 0.5;

export const SKILLS_FORMAT_ID = 'gen9amcrandomskills';
/** Skills with your own team */
export const SKILLS_CHOSEN_FORMAT_ID = 'gen9amcskills';
/** Any format can be a Skills one, with the rule: `/challenge name, gen9ou@@@Skills Mod` */
export function isSkillsFormat(formatid: string): boolean {
	return Dex.formats.getRuleTable(Dex.formats.get(formatid, true)).has('skillsmod');
}

export function tierFor(chance: number): SkillTier {
	return SKILL_TIERS.find(tier => chance >= tier.chance) || SKILL_TIERS[SKILL_TIERS.length - 1];
}
/** How likely this player is to get this question right. */
export function chanceFor(userid: string, q: QuizQuestion): number {
	const book = QuizRatings.ratings();
	return Glicko.expectedScore(QuizRatings.realRating(book.current(userid), 'math'), book.question(q).rating);
}

/** What one answer does, for `>quizskill p1 {...}` */
export interface SkillEffect {
	result: 'right' | 'wrong' | 'blank';
	/** the tier's name, for the battle log ('' = no question, or one for switching) */
	tier: string;
	damage: number;
	heal?: number;
	stat?: BoostStat;
	boost?: number;
}
export function skillEffect(tier: SkillTier, result: SkillEffect['result'], stat: BoostStat): SkillEffect {
	if (result === 'right') return { result, tier: tier.name, damage: tier.right };
	const effect: SkillEffect = { result, tier: tier.name, damage: tier.missDamage };
	return result === 'blank' ? effect : { ...effect, heal: tier.heal, stat, boost: tier.boost };
}

function percent(share: number) {
	return `${Math.round(share * 1000) / 10}%`;
}
/** "random move at 0.5x, and your opponent heals 25% and gets +2 in a random stat" */
export function missText(tier: SkillTier): string {
	const gains = [
		...(tier.heal ? [`heals ${percent(tier.heal)}`] : []),
		...(tier.boost ? [`gets +${tier.boost} in a random stat`] : []),
	];
	return `random move at ${tier.missDamage}x damage` + (gains.length ? `, and your opponent ${gains.join(' and ')}` : '');
}
/** The line of rules under a question. */
export function questionRules(tier: SkillTier | undefined, forSwitch?: boolean): string {
	if (forSwitch || !tier) {
		return `Right: you switch. Wrong, skip or timeout: you stay in and use a random move at ${SWITCH_MISS_DAMAGE}x damage. `;
	}
	return `<b>${tier.name} for you.</b> Right: your move does <b>${tier.right}x</b> damage. Wrong: ${missText(tier)}. ` +
		`Skip or timeout: random move at ${tier.missDamage}x damage. `;
}
/** The numbers above as a table, for the card at the start of a battle and the /amchome rules. */
export function renderTable(): string {
	const cell = (tag: string, text: string, color?: string) =>
		`<${tag} style="padding:2px 4px;text-align:left${color ? `;background:${color};color:#222` : ''}">${text}</${tag}>`;
	const row = (tag: string, cells: string[], colors: string[] = []) =>
		`<tr>${cells.map((c, i) => cell(tag, c, colors[i])).join('')}</tr>`;
	return `<table border="1" cellspacing="0" style="border-collapse:collapse;margin:4px 0">` +
		row('th', ['For you', 'Right', 'Wrong: your random move', 'Wrong: your opponent']) +
		SKILL_TIERS.map(t => row('td', [
			t.name, `${t.right}x damage`, `${t.missDamage}x damage`,
			[t.heal ? `heals ${percent(t.heal)}` : '', t.boost ? `+${t.boost} random stat` : ''].filter(Boolean).join(', ') || 'nothing',
		], t.colors)).join('') + `</table>`;
}
export function renderIntro(): string {
	return `<div class="infobox"><b>🧠 Skills</b>: the question matters more than the move. How hard each one is for you ` +
		`comes from your math rating.${renderTable()}<small>Skip or timeout: the same random move, and nothing for your ` +
		`opponent. Switching takes an easy question.</small></div>`;
}
