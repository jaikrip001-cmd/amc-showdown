/**
 * Blitz: the priority a right answer gives, from how hard the question is for the player and how fast they were.
 * It's worth x (seconds left)^2 / 45: usually in the 20s, and 180 for a Very hard one in under a second.
 */
import { BLITZ_SECONDS } from './quiz-gate';
import { SKILL_TIERS, type SkillTier } from './quiz-skills';

/** Easy 1, Medium 2, Hard 3, Very hard 4. The tiers are the ones from Skills, so they go by the player's math rating. */
function worth(tier: SkillTier) {
	return SKILL_TIERS.findIndex(({ name }) => name === tier.name) + 1;
}
/** `ms`: how long they took, over all of the turn's questions */
export function answerPriority(tier: SkillTier, ms: number) {
	const left = Math.max(0, Math.ceil(BLITZ_SECONDS - ms / 1000));
	return Math.max(1, Math.round(worth(tier) * left * left / BLITZ_SECONDS));
}
/** What an answer is worth as time goes by, as [until this many seconds from now, priority]. `ms`: time already used */
export function prioritySteps(tier: SkillTier, ms: number): [number, number][] {
	const steps: [number, number][] = [];
	for (let second = Math.floor(ms / 1000); second < BLITZ_SECONDS; second++) {
		const priority = answerPriority(tier, second * 1000);
		const until = second + 1 - ms / 1000;
		const last = steps[steps.length - 1];
		if (last?.[1] === priority) last[0] = until;
		else steps.push([until, priority]);
	}
	if (steps.length) steps[steps.length - 1][0] = Infinity;
	return steps.length ? steps : [[Infinity, 1]];
}
