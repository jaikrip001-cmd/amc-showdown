/**
 * What Mewtwo, the raid boss's trainer, says in the battle chat: calm, and sure that it needn't intimidate anyone.
 * BossChat reads the public battle log as it comes in, like the teammate bots' BotChat (server/raid-bot-chat.ts).
 *
 * To add a line, put it in LINES. The boss doesn't try to be scary: it states what it sees, and isn't impressed. It
 * says at most 1 line a turn, waits a few turns before it brings the same thing up again, and uses every line about
 * something before it repeats one. The lines in ALWAYS don't wait for a free turn, and Team Meteor's replace
 * a waiting one.
 */

export type BossMoment =
	'start' |
	/** someone in the party got their question wrong / answered fast enough for 2x damage */
	'wrong' | 'quick' |
	/** someone skipped their question or ran out of time */
	'blank' |
	/** all 3 got Team Meteor right / nobody did */
	'meteor' | 'meteorMiss' |
	/** it Terastallizes or Mega Evolves */
	'power' |
	/** one hit took a lot of its HP */
	'bigHit' |
	/** a Pokemon of the party is out */
	'faint' |
	'halfHP' | 'lowHP' | 'win' | 'lose';

export const LINES: Record<BossMoment, string[]> = {
	start: [
		`Show me what makes you believe you can defeat me.`,
		`Three of you. The number changes nothing.`,
		`You came here by choice. I am curious why.`,
		`Begin whenever you are ready. It makes no difference to me.`,
		`I have no quarrel with you. You simply cannot win.`,
	],
	wrong: [
		`Your understanding is... inadequate.`,
		`You answered with confidence. Not with reason.`,
		`That was a guess. We both know it.`,
		`The problem was not at fault.`,
		`An error. I had already accounted for it.`,
	],
	quick: [
		`Interesting. You may possess some potential.`,
		`You did not hesitate. Good.`,
		`A quick mind. That is rarer than strength.`,
		`So you do understand. Continue.`,
		`Correct, and without delay. I will remember that.`,
	],
	blank: [
		`Silence is also an answer. An incorrect one.`,
		`Time does not wait for you. Neither do I.`,
		`You chose nothing. How curious.`,
		`I gave you time. You gave it back.`,
	],
	meteor: [
		`Three minds, one answer. I see.`,
		`You reached it together. I did not expect that.`,
		`So this is what cooperation can do.`,
		`All three of you. That is... worth noting.`,
	],
	meteorMiss: [
		`Three attempts. Not one of them correct.`,
		`Together, you arrived nowhere.`,
		`The sky remains empty.`,
		`You share your mistakes as well, it seems.`,
	],
	power: [
		`This was not necessary. I was merely curious.`,
		`You have not earned this. Observe it anyway.`,
		`A different form. The same conclusion.`,
	],
	bigHit: [
		`So, you are capable of exceeding expectations.`,
		`I felt that. It has been some time.`,
		`That was not luck. Explain it to me someday.`,
		`You were holding back. So was I.`,
		`Remarkable. Do it again, if you can.`,
	],
	faint: [
		`Predictable.`,
		`It fought well. It was simply not enough.`,
		`One less. The result is unchanged.`,
		`I take no pleasure in this.`,
		`Let it rest. It has done all it could.`,
	],
	halfHP: [
		`Half. You have my attention.`,
		`I see. This requires some thought after all.`,
		`You are further along than I had calculated.`,
		`Few have come this far. None went further.`,
	],
	lowHP: [
		`Impossible. I refuse to accept this outcome.`,
		`This does not follow. I made no errors.`,
		`I was not created to lose.`,
		`Something in you... I failed to measure it.`,
	],
	win: [
		`As expected. Strength without understanding is meaningless.`,
		`It is finished. Return when you have learned something.`,
		`You were not weak. You were unprepared.`,
		`There was never another outcome. Do not blame yourselves.`,
	],
	lose: [
		`Perhaps... I underestimated you.`,
		`So this is what I did not understand.`,
		`You have answered my question. Go.`,
		`I have no explanation for this. I will find one.`,
		`Well reasoned. All of it.`,
	],
};

/** said once a battle, whatever else it said that turn */
const ALWAYS: BossMoment[] = ['start', 'power', 'halfHP', 'lowHP', 'win', 'lose'];
/** turns before it says something about the same thing again */
const COOLDOWN = 3;
/** % of its HP: a hit that takes this much is a big one, and this much left is low */
const BIG_HIT = 20;
const HALF_HP = 50;
const LOW_HP = 20;

export class BossChat {
	/** as shown in the chat; asked for each time, because a raid that's back from a restart keeps the name it had */
	readonly name: () => string;
	readonly slot = 'p4';
	private turn = 0;
	/** has it said something this turn? */
	private spoke = false;
	/** the turn each thing was last said */
	private last = new Map<BossMoment, number>();
	/** lines not used yet, so that it goes through all of them before repeating one */
	private unused = new Map<BossMoment, string[]>();
	private waiting: string[] = [];
	/** HP in % */
	private hp = 100;
	/** 2: the next line is the private half of a |split|, 1: the public half */
	private split = 0;

	constructor(name: () => string) {
		this.name = name;
	}

	/** A line of the battle log is about to be added. Returns the chat lines to add before it. */
	before(line: string): string[] {
		// the last word is about the whole raid, not about the knockout that ended it
		if (line.startsWith('|win|')) this.waiting = [];
		// never inside a |split|, and not between an action and its effects: the client plays those together
		if (this.split || !/^\|(?:move|cant|turn|upkeep)(?:\||$)/.test(line)) return [];
		return this.flush();
	}
	/** The lines that are waiting for the current action to end. */
	flush(): string[] {
		const lines = this.waiting.map(text => `|c| ${this.name()}|${text}`);
		this.waiting = [];
		return lines;
	}

	private say(moment: BossMoment) {
		const last = this.last.get(moment);
		if (ALWAYS.includes(moment)) {
			if (last !== undefined) return;
		} else if (this.spoke || (last !== undefined && this.turn - last < COOLDOWN)) {
			return;
		}
		this.last.set(moment, this.turn);
		this.spoke = true;
		let lines = this.unused.get(moment);
		if (!lines?.length) this.unused.set(moment, lines = [...LINES[moment]]);
		this.waiting.push(...lines.splice(Math.floor(Math.random() * lines.length), 1));
	}

	/** Team Meteor is about the whole party, so it goes before what was going to be said about one answer. */
	private sayInstead(moment: BossMoment) {
		if (this.last.has(moment) && this.turn - this.last.get(moment)! < COOLDOWN) return;
		this.waiting = [];
		this.spoke = false;
		this.say(moment);
	}

	/** Read a line of the battle log. */
	read(line: string) {
		if (this.split === 2) {
			this.split = 1;
			return;
		}
		this.split = 0;
		const [, type, ...args] = line.split('|');
		const isBoss = args[0]?.startsWith(this.slot);
		switch (type) {
		case 'split':
			this.split = 2;
			break;
		case 'start':
			this.say('start');
			break;
		case 'turn':
			this.turn = parseInt(args[0]);
			this.spoke = false;
			break;
		case '-damage': case '-heal': case '-sethp':
			if (isBoss) this.readHP(args[1], type === '-damage' && !args[2]);
			break;
		case 'faint':
			if (!isBoss) this.say('faint');
			break;
		case '-message':
			if (args[0].endsWith(' got the answer wrong! A random move was used.')) this.say('wrong');
			// "Answer speed: Raider 1 2x, Raider 2 0x damage to the boss this turn."
			else if (/^Answer speed: .* 2x(?:,| damage to the boss)/.test(args[0])) this.say('quick');
			else if (/ (?:didn't answer in time|skipped the question)! A random move was used\.$/.test(args[0])) this.say('blank');
			else if (args[0].startsWith('Team Meteor! 3 players got it right')) this.sayInstead('meteor');
			else if (args[0].startsWith('Team Meteor missed')) this.sayInstead('meteorMiss');
			break;
		case '-terastallize': case '-mega': case '-primal':
			if (isBoss) this.say('power');
			break;
		case 'win':
			this.say(args[0] === this.name() ? 'win' : 'lose');
			break;
		}
	}

	/** condition: "73/100" or "0 fnt" */
	private readHP(condition: string, fromMove: boolean) {
		const lost = this.hp - (parseInt(condition) || 0);
		this.hp -= lost;
		// knocked out: that gets its own line
		if (this.hp <= 0 || lost <= 0) return;
		if (this.hp <= LOW_HP) {
			this.say('lowHP');
		} else if (this.hp <= HALF_HP && !this.last.has('halfHP') && !this.last.has('lowHP')) {
			this.say('halfHP');
		} else if (fromMove && lost >= BIG_HIT) {
			this.say('bigHit');
		}
	}
}
