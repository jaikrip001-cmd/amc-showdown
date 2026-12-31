/**
 * What a missed problem does to your move in a normal 1v1 battle or Blitz. Each player picks (/quizmiss, and "If you miss"
 * in the /amchome settings):
 * - random (default): a random legal move.
 * - picked: the move they picked, with weaker damage. A miss still costs them their Mega Evolution, Z-Move, Dynamax or
 *   Terastallization that turn, as it does with a random move.
 *
 * Skips and timeouts work the same way. The opponent's +1 after a wrong answer doesn't depend on this.
 * Weaker damage means nothing to a status move (and a few others, see canWeaken), so those become a random move anyway.
 * Skills and Team Raid have their own numbers (quiz-skills, team-raid).
 *
 * The battle is sent the numbers (`>quizresult`, sim/quiz-results.ts), so changing MISS_DAMAGE is enough, and old
 * replays keep the ones they were played with.
 */
import * as QuizGate from './quiz-gate';

export type MissMode = 'random' | 'picked';
/** Damage multiplier of the move used after a miss. */
export const MISS_DAMAGE: Record<MissMode, number> = { random: 1, picked: 0.5 };
export const DEFAULT_MISS: MissMode = 'random';
export const MISS_USAGE = `random or picked`;

// ---- the setting (per user, in memory) ----

const modes = new Map<string, MissMode>();

export function parseMiss(text: string): MissMode | null {
	const t = toID(text);
	if (['random', 'randommove', 'normal', 'default'].includes(t)) return 'random';
	if (['picked', 'pick', 'chosen', 'choose', 'mymove', 'selected'].includes(t)) return 'picked';
	return null;
}
export function getMiss(userid: string): MissMode {
	return modes.get(userid) || DEFAULT_MISS;
}
export function setMiss(userid: string, mode: MissMode) {
	modes.set(userid, mode);
}
function at(mode: MissMode) {
	return `${MISS_DAMAGE[mode]}x damage`;
}
/** "a random move at 1x damage" */
export function missName(mode: MissMode): string {
	return mode === 'picked' ? `the move you picked, at ${at(mode)}` : `a random move at ${at(mode)}`;
}
export function missOptions(): [MissMode, string][] {
	return [['random', `Random move, ${MISS_DAMAGE.random}x`], ['picked', `Your move, ${MISS_DAMAGE.picked}x`]];
}

// ---- the move ----

/** Can less damage make this move weaker? If not, a miss would cost nothing. */
export function canWeaken(move: Move): boolean {
	// Future Sight and Bide hit on a later turn, and a one-hit KO that doesn't KO isn't one
	return move.exists && move.category !== 'Status' && !move.ohko && !move.flags['futuremove'] && move.id !== 'bide';
}

/** One Pokemon's part of a choice without Mega and the like: "move 2 +1 mega" -> "move 2 1". '' if it can't be kept. */
function keepMove(part: string, active: any, slot: number, dex: ModdedDex): string {
	let text = /^\s*move\s+(.+?)\s*$/i.exec(part)?.[1].toLowerCase() || '';
	let target = '';
	for (;;) {
		const event = /\s(?:mega[xy]?|zmove|ultra|dynamax|max|gigantamax|terastal|terastallize)$/.exec(text);
		// Conversion 2 is a status move, so it doesn't matter that its 2 looks like a target
		const loc = !target && /\s([-+]?[1-3])$/.exec(text);
		if (event) text = text.slice(0, event.index);
		else if (loc) [text, target] = [text.slice(0, loc.index), `${Number(loc[1])}`];
		else break;
	}
	const moves: any[] = active.moves || [];
	const index = /^\d+$/.test(text) ? Number(text) - 1 : moves.findIndex(m => m.id === toID(text));
	const picked = moves[index];
	if (!picked || picked.disabled || !canWeaken(dex.moves.get(picked.id || picked.move))) return '';
	// While Dynamaxed, the Max Move's target counts. Otherwise it's the plain move's, which can differ from its Z-Move's
	const maxed = active.maxMoves && !active.canDynamax;
	const targetType = maxed ? active.maxMoves.maxMoves[index]?.target : picked.target;
	const usual = QuizGate.defaultTarget(targetType, slot);
	return `move ${index + 1}${usual && target ? ` ${target}` : ''}`;
}

export interface Miss {
	choice: string;
	/** for `>quizresult`: what each active Pokemon does, "picked:0.5,random:1". '' for only random moves at full damage */
	moves: string;
	/** for the result line on the problem card */
	text: string;
}
/** The move after a miss. Null if the request can't be read. */
export function missedMove(
	requestJSON: string, choice: string, mode: MissMode, dex: ModdedDex = Dex, rng: () => number = Math.random
): Miss | null {
	const random = QuizGate.randomMoveChoice(requestJSON, rng);
	if (!random) return null;
	const { active } = JSON.parse(requestJSON);
	const wanted = choice.split(',');
	const used: (MissMode | 'none')[] = [];
	const parts = random.split(', ').map((part, i) => {
		const kept = mode === 'picked' && part !== 'pass' && keepMove(wanted[i] || '', active[i], i, dex);
		used.push(part === 'pass' ? 'none' : kept ? 'picked' : 'random');
		return kept || part;
	});
	const plain = used.every(kind => kind !== 'picked') && MISS_DAMAGE.random === 1;
	const moves = plain ? '' : used.map(kind => (kind === 'none' ? kind : `${kind}:${MISS_DAMAGE[kind]}`)).join(',');
	let text = `A random move was used${MISS_DAMAGE.random === 1 ? '' : ` at ${at('random')}`}.`;
	if (used.includes('picked')) {
		text = `The move you picked does ${at('picked')}${used.includes('random') ? `, and the other one is random` : ``}.`;
	} else if (mode === 'picked' && QuizGate.choiceHasMove(choice)) {
		text += ` Weaker damage doesn't affect the one you picked.`;
	}
	return { choice: parts.join(', '), moves, text };
}
