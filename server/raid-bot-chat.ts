/**
 * What the Team Raid teammate bots (server/raid-bots.ts) say in the battle chat: Jim Bot like a robot, Crackers like a
 * baker. BotChat reads the public battle log as it comes in, so the lines appear right after what they're about.
 *
 * To add a line, put it in LINES. {mon} is the bot's Pokemon, {x} the damage multiplier after a boost, like "3x".
 * A bot says at most 2 lines a turn, and only 1 about small things, so that the chat stays readable.
 */
import type { RaidBotId } from './raid-bots';

export type BotMoment =
	/** its attack is raised to exactly 2x / to anything else */
	'doubled' | 'boost' |
	/** its defenses or its speed are raised */
	'guard' | 'speed' |
	/** it lowers the boss's defenses / its attacks */
	'shred' | 'weaken' |
	/** Helping Hand, Decorate, screens and the like */
	'support' | 'heal' | 'tera' | 'mega' | 'bigHit' |
	/** its Pokemon is nearly out / is out / the next one comes in */
	'hurt' | 'faint' | 'switchIn' |
	/** a teammate's Pokemon is out */
	'allyFaint' |
	/** it got its question wrong */
	'miss' |
	/** everyone got Team Meteor right */
	'meteor' |
	'bossHalf' | 'bossLow' | 'win' | 'lose';

export const LINES: Record<RaidBotId, Record<BotMoment, string[]>> = {
	jimbot: {
		doubled: [
			`Beep Boop Bop. Damage doubled!`, `BEEP. Power output: 200%.`, `Overclock complete. Damage doubled!`,
		],
		boost: [
			`Beep Boop Bop. Damage is now {x}!`, `BZZT. Attack systems upgraded to {x}.`, `Overclocking {mon}. Damage: {x}.`,
		],
		guard: [`Shields up. Beep.`, `Armor plating installed.`, `Firewall enabled.`],
		speed: [`Processor speed increased. Zoom boop.`, `Turbo mode: ON.`, `Lag removed.`],
		shred: [
			`Beep Boop Bop. Boss armor shredded!`, `Uninstalling the boss's defenses...`, `Weak point detected. Fire at will.`,
		],
		weaken: [`Boss attack power reduced. Boop.`, `Boss.exe is running slowly.`, `Downgrading the boss's weapons.`],
		support: [`Assist mode engaged. You are welcome, human.`, `Sharing power with the team. Bzzt.`, `Teamwork.exe is running.`],
		heal: [`Self-repair complete.`, `Recharging... beep.`, `Installing a health update.`],
		tera: [`Crystal upgrade installed. SHINY. BEEP.`, `Terastal drive online!`, `New hardware detected: sparkles.`],
		mega: [`MEGA UPGRADE COMPLETE. BEEP BOOP BEEP.`, `Mega mode: activated.`],
		bigHit: [`CRITICAL AMOUNTS OF DAMAGE. BOOP.`, `Target dented.`, `Calculations correct: that hurt.`],
		hurt: [`Warning: {mon} battery low.`, `Error 404: health not found.`, `{mon} needs a mechanic. Bzzt.`],
		faint: [`{mon} has stopped responding.`, `{mon} is shutting down... beep... boop...`, `{mon} is offline. Sad boop.`],
		switchIn: [`Deploying {mon}. Beep Boop.`, `{mon} is online.`, `Now loading {mon}... 100%.`],
		allyFaint: [`Teammate unit down. Sad beep.`, `We will avenge them. Boop.`],
		miss: [`Does not compute. Bzzt.`, `ERROR: math module needs an update.`, `Syntax error. Pressing a random button.`],
		meteor: [`3 out of 3! METEOR PROTOCOL: MAXIMUM. BEEP!`, `All units correct. Launching the meteor!`],
		bossHalf: [`Boss health at 50%. Continue the program.`, `Progress bar: halfway. Beep.`],
		bossLow: [`Boss battery critical. Finish it! BOOP!`, `Victory loading... 90%.`],
		win: [`BEEP BOOP BOP! Victory achieved. High five.exe!`, `Raid complete. Good work, humans.`],
		lose: [`System failure... Reboot and try again?`, `Sad beep. We will get it next time.`],
	},
	crackers: {
		doubled: [`Double batch! Twice the damage!`, `Rising like dough. Damage doubled!`, `Extra frosting, double damage!`],
		boost: [`Turning up the heat! Damage is now {x}!`, `More spice for {mon}: {x} damage!`, `Fresh from the oven at {x} damage!`],
		guard: [`Extra crust. Nice and tough!`, `Tougher than week-old bread now.`, `Wrapped up like a burrito.`],
		speed: [`Fast food, coming through!`, `Sugar rush!`, `Express delivery!`],
		shred: [`The boss is getting crumbly!`, `Tenderizing the boss...`, `That boss is softer than butter now.`],
		weaken: [`Watering down the boss's soup.`, `The boss just lost its flavor.`, `Less spice for the boss.`],
		support: [`Snacks for the whole team!`, `Order up! This one's for you.`, `A little sprinkle of help.`],
		heal: [`Mmm, snack break.`, `Second helpings!`, `A warm cup of tea fixes everything.`],
		tera: [`Ooh, sugar crystals!`, `Glazed and glittering!`, `Rock candy time!`],
		mega: [`Super-sized!`, `One mega meal, coming up!`],
		bigHit: [`That's what I call a full plate!`, `Served hot!`, `Eat that!`],
		hurt: [`{mon} is just crumbs now...`, `{mon} is nearly toast!`, `Someone took a big bite out of {mon}.`],
		faint: [`{mon} is toast.`, `{mon} is all eaten up.`, `That's how {mon} crumbles.`],
		switchIn: [`Next course: {mon}!`, `Now serving {mon}!`, `Fresh out of the oven: {mon}!`],
		allyFaint: [`Oh crumbs. I'll save you a cookie.`, `Hang in there, dessert is coming!`],
		miss: [`Oops, I burned that one.`, `Oh crumbs, wrong recipe.`, `I counted that on my gingerbread fingers...`],
		meteor: [`Three for three! That's the recipe!`, `Meteor's ready. Careful, it's hot!`],
		bossHalf: [`The boss is half baked!`, `Half the pie is gone. Keep eating!`],
		bossLow: [`Just a few crumbs of boss left!`, `Save room for dessert, we're almost done!`],
		win: [`Boss is served! Great cooking, everyone!`, `Victory tastes sweet. Cookies for everyone!`],
		lose: [`The cake fell... Let's bake another one.`, `Oh crumbs. Seconds?`],
	},
};

/** said once a turn at most, and only when the bot hasn't said anything else yet */
const SMALL: BotMoment[] = ['guard', 'speed', 'weaken', 'support', 'heal', 'bigHit', 'switchIn', 'allyFaint', 'hurt'];
/** always said */
const ENDING: BotMoment[] = ['win', 'lose'];
const MAX_LINES = 2;
/** the boss has to lose this much of its HP (%) for a hit to be worth a line */
const BIG_HIT = 20;
const SUPPORT_MOVES = [
	'Helping Hand', 'Decorate', 'Life Dew', 'Reflect', 'Light Screen', 'Aurora Veil', 'Tailwind', 'Rage Powder',
];

interface Speaker {
	id: RaidBotId;
	/** as shown in the chat */
	name: string;
}

export class BotChat {
	/** the seats with a bot, e.g. "p2" */
	readonly speakers: () => Map<string, Speaker>;
	readonly bossSlot = 'p4';
	private turn = 0;
	/** lines said this turn, by seat */
	private said = new Map<string, number>();
	/** the last line of each bot, so it doesn't repeat itself */
	private last = new Map<string, string>();
	private waiting: { slot: string, name: string, text: string }[] = [];
	/** stat stages of the Pokemon that are in, by seat */
	private stages = new Map<string, { [stat: string]: number }>();
	/** what is being done now */
	private actor = '';
	/** HP in %, by seat */
	private hp = new Map<string, number>();
	private milestones = new Set<BotMoment>();
	/** 2: the next line is the private half of a |split|, 1: the public half */
	private split = 0;

	constructor(speakers: () => Map<string, Speaker>) {
		this.speakers = speakers;
	}

	/** A line of the battle log is about to be added. Returns the chat lines to add before it. */
	before(line: string): string[] {
		// never inside a |split|, and not between an action and its effects: the client plays those together
		if (this.split || !/^\|(?:move|cant|faint|turn|win|upkeep)?(?:\||$)/.test(line)) return [];
		return this.flush();
	}
	/** The lines that are waiting for the current action to end. */
	flush(): string[] {
		const lines = this.waiting.map(({ name, text }) => `|c| ${name}|${text}`);
		this.waiting = [];
		return lines;
	}

	private say(slot: string, moment: BotMoment, fill: { mon?: string, x?: string } = {}) {
		const speaker = this.speakers().get(slot);
		if (!speaker) return;
		const said = this.said.get(slot) || 0;
		if (!ENDING.includes(moment) && said >= (SMALL.includes(moment) ? 1 : MAX_LINES)) return;
		const all = LINES[speaker.id][moment];
		const fresh = all.filter(text => text !== this.last.get(slot));
		const text = fresh[Math.floor(Math.random() * fresh.length)];
		this.last.set(slot, text);
		this.said.set(slot, said + 1);
		this.waiting.push({
			slot, name: speaker.name, text: text.replace('{mon}', fill.mon || 'my Pokemon').replace('{x}', fill.x || 'higher'),
		});
	}
	/** Something for the whole party: one of the bots says it. */
	private sayAny(moment: BotMoment, except = '') {
		const slots = [...this.speakers().keys()].filter(slot => slot !== except);
		if (slots.length) this.say(slots[Math.floor(Math.random() * slots.length)], moment);
	}

	/** Read a line of the battle log. */
	read(line: string) {
		if (this.split === 2) {
			this.split = 1;
			return;
		}
		this.split = 0;
		const [, type, ...args] = line.split('|');
		const slot = (args[0] || '').slice(0, 2);
		const mon = (args[0] || '').replace(/^p\d[a-z]?: /, '');
		const ownBot = this.speakers().has(slot);
		switch (type) {
		case 'split':
			this.split = 2;
			break;
		case 'turn':
			this.turn = parseInt(args[0]);
			this.said.clear();
			this.actor = '';
			break;
		case 'upkeep': case '':
			this.actor = '';
			break;
		case 'move':
			this.actor = slot;
			if (ownBot && SUPPORT_MOVES.includes(args[1])) this.say(slot, 'support');
			break;
		case '-fail':
			// a support move that failed isn't worth bragging about
			this.unsay(this.actor);
			break;
		case 'switch': case 'drag':
			this.stages.delete(slot);
			this.setHP(slot, args[2]);
			if (this.turn) this.say(slot, 'switchIn', { mon });
			break;
		case '-boost': case '-unboost': case '-setboost':
			this.readBoost(type, slot, mon, args[1], parseInt(args[2]));
			break;
		case '-clearallboost':
			this.stages.clear();
			break;
		case '-terastallize':
			this.say(slot, 'tera');
			break;
		case '-mega':
			this.say(slot, 'mega');
			break;
		case '-damage':
			this.readDamage(slot, mon, args[1], !args[2]);
			break;
		case '-heal':
			this.setHP(slot, args[1]);
			if (ownBot && this.actor === slot && !args[2]) this.say(slot, 'heal');
			break;
		case 'faint':
			this.stages.delete(slot);
			if (ownBot) this.say(slot, 'faint', { mon });
			else if (slot !== this.bossSlot) this.sayAny('allyFaint');
			break;
		case '-message':
			for (const [seat, { name }] of this.speakers()) {
				if (args[0].startsWith(`${name} got the answer wrong!`)) this.say(seat, 'miss');
			}
			if (args[0].startsWith('Team Meteor! 3 players got it right')) this.sayAny('meteor');
			break;
		case 'win':
			for (const [seat, { name }] of this.speakers()) this.say(seat, args[0].includes(name) ? 'win' : 'lose');
			break;
		}
	}

	private unsay(slot: string) {
		const i = this.waiting.findIndex(waiting => waiting.slot === slot);
		if (i < 0) return;
		this.waiting.splice(i, 1);
		this.said.set(slot, this.said.get(slot)! - 1);
	}
	/** "73/100" or "0 fnt"; returns how much was lost */
	private setHP(slot: string, condition = '') {
		const before = this.hp.get(slot) ?? 100;
		const now = parseInt(condition) || 0;
		this.hp.set(slot, now);
		return before - now;
	}
	private readDamage(slot: string, mon: string, condition: string, fromMove: boolean) {
		const lost = this.setHP(slot, condition);
		const hp = this.hp.get(slot)!;
		if (slot === this.bossSlot) {
			if (!hp) return; // the win gets its own line
			for (const [moment, limit] of [['bossLow', 20], ['bossHalf', 50]] as const) {
				if (hp > limit || this.milestones.has(moment)) continue;
				this.milestones.add('bossHalf').add(moment);
				this.sayAny(moment);
				return;
			}
			if (fromMove && lost >= BIG_HIT) this.say(this.actor, 'bigHit');
		} else if (hp > 0 && hp <= 25 && hp + lost > 25) {
			this.say(slot, 'hurt', { mon });
		}
	}
	private readBoost(type: string, slot: string, mon: string, stat: string, amount: number) {
		if (!amount) return;
		const stages = this.stages.get(slot) || {};
		this.stages.set(slot, stages);
		const before = stages[stat] || 0;
		const after = type === '-setboost' ? amount : before + (type === '-boost' ? amount : -amount);
		stages[stat] = Math.max(-6, Math.min(6, after));
		if (slot === this.bossSlot) {
			if (after >= before || !this.speakers().has(this.actor)) return;
			// only once for a move that lowers more than one stat
			if (this.waiting.some(waiting => waiting.slot === this.actor)) return;
			this.say(this.actor, ['def', 'spd'].includes(stat) ? 'shred' : 'weaken');
			return;
		}
		if (after <= before || !this.speakers().has(slot)) return;
		if (['atk', 'spa'].includes(stat)) {
			// Quiver Dance and the like: the damage is what matters
			this.unsaySmall(slot);
			if (this.waiting.some(waiting => waiting.slot === slot)) return;
			const x = stages[stat] >= 0 ? (2 + stages[stat]) / 2 : 2 / (2 - stages[stat]);
			// still below normal: nothing to be proud of
			if (x > 1) this.say(slot, x === 2 ? 'doubled' : 'boost', { mon, x: `${x}x` });
		} else if (!this.waiting.some(waiting => waiting.slot === slot)) {
			this.say(slot, stat === 'spe' ? 'speed' : 'guard');
		}
	}
	private unsaySmall(slot: string) {
		const speaker = this.speakers().get(slot)!;
		const lines = LINES[speaker.id];
		if (this.waiting.some(({ slot: s, text }) => s === slot && [...lines.guard, ...lines.speed].includes(text))) {
			this.unsay(slot);
		}
	}
}
