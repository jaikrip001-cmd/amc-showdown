/**
 * Team Raid's battle log. Each raid player is their own side, so a move that covers the whole party (Stealth Rock, Reflect,
 * Quick Guard, ...) used to print once per player, and players' screens call both teammates "the opposing team".
 */
import type { Battle } from './battle';
import { toID } from './dex-data';
import type { Side } from './side';

/** Showdown's own texts for a side condition starting and ending (they live in the client) */
const TEXTS: { [id: string]: [start: string, end: string] } = {
	auroraveil: ['Aurora Veil made [TEAM] stronger against physical and special moves!', `[TEAM]'s Aurora Veil wore off!`],
	firepledge: ['A sea of fire enveloped [TEAM]!', 'The sea of fire around [TEAM] disappeared!'],
	gmaxsteelsurge: [
		'Sharp-pointed pieces of steel started floating around [TEAM]!', 'The pieces of steel surrounding [TEAM] disappeared!',
	],
	grasspledge: ['A swamp enveloped [TEAM]!', 'The swamp around [TEAM] disappeared!'],
	lightscreen: ['Light Screen made [TEAM] stronger against special moves!', `[TEAM]'s Light Screen wore off!`],
	luckychant: ['Lucky Chant shielded [TEAM] from critical hits!', `[TEAM]'s Lucky Chant wore off!`],
	mist: ['Mist now protects [TEAM]!', 'Mist no longer protects [TEAM]!'],
	reflect: ['Reflect made [TEAM] stronger against physical moves!', `[TEAM]'s Reflect wore off!`],
	safeguard: ['Safeguard now protects [TEAM]!', 'Safeguard no longer protects [TEAM]!'],
	spikes: [
		'Spikes were scattered on the ground all around [TEAM]!', 'The spikes disappeared from the ground around [TEAM]!',
	],
	stealthrock: ['Pointed stones float in the air around [TEAM]!', 'The pointed stones disappeared from around [TEAM]!'],
	stickyweb: [
		'A sticky web has been laid out on the ground around [TEAM]!',
		'The sticky web has disappeared from the ground around [TEAM]!',
	],
	tailwind: ['The Tailwind blew from behind [TEAM]!', `[TEAM]'s Tailwind petered out!`],
	toxicspikes: [
		'Poison spikes were scattered on the ground all around [TEAM]!',
		'The poison spikes disappeared from the ground around [TEAM]!',
	],
	waterpledge: [`A rainbow appeared in the sky above [TEAM]!`, `The rainbow above [TEAM] disappeared!`],
};

/** "the whole raid party", or whose teams it is when it's not everyone's */
function teamNames(sides: Side[]) {
	if (sides.length === 3) return 'the whole raid party';
	return `${sides.map(side => `${side.name}'s`).join(' and ')} team${sides.length > 1 ? 's' : ''}`;
}

/**
 * Called for every line of a raid's log; returns true if it took care of the line. The party's side conditions still go to
 * the client one by one, so it can draw them, but silently: one message says it for all of them.
 */
export function addRaidLine(battle: Battle, parts: unknown[]): boolean {
	const [type, holder, effect] = parts;
	const last = battle.log.length - 1;
	// Quick Guard and the like, once for each player they cover
	if (type === '-singleturn') return last >= battle.sentLogPos && battle.log[last] === `|${parts.join('|')}`;
	if (type !== '-sidestart' && type !== '-sideend') return false;

	const party = battle.sides.slice(0, 3);
	const side = holder as Side;
	if (!party.includes(side)) return false;
	const name = `${effect as string}`.replace(/^move: /, '');
	const template = TEXTS[toID(name)]?.[type === '-sidestart' ? 0 : 1] ||
		(type === '-sidestart' ? `${name} started on [TEAM]!` : `${name} ended on [TEAM]!`);

	// the same thing just happened to a teammate: one message for both
	let sides = [side.id as string];
	const before = (battle as any).raidSideLine as { index: number, template: string, sides: string[] } | undefined;
	if (before?.index === last && last >= battle.sentLogPos && before.template === template && !before.sides.includes(side.id)) {
		battle.log.pop();
		sides = [...before.sides, side.id];
	}
	battle.log.push(`|${parts.join('|')}|[silent]`);
	const text = template.replace('[TEAM]', teamNames(party.filter(s => sides.includes(s.id))));
	battle.log.push(`|-message|${text.charAt(0).toUpperCase()}${text.slice(1)}`);
	(battle as any).raidSideLine = { index: battle.log.length - 1, template, sides };
	return true;
}
