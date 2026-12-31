/**
 * What Mr. Commuting (server/quiz-bot.ts) says in the battle chat: a tired man in the middle of a midlife crisis who is
 * just trying to commute. His full name is Tired O. Commuting (the O is for "Of"). QuizBotChat reads the public battle
 * log as it comes in, like the raid bots' BotChat (server/raid-bot-chat.ts), so his lines appear right after what they're
 * about and never give away hidden information.
 *
 * To add a line, put it in LINES. {mon} is his own Pokemon. CHANCE is how often he bothers to comment on something.
 * He says at most 2 lines a turn, and only 1 about small things, so that the chat stays readable. His signature Pokemon
 * has its own lines (SIGNATURE_LINES), which he always says.
 */
import { BOT_NAME, type Signature } from './quiz-bot';

export type Moment =
	'start' |
	/** his own answers */
	'right' | 'miss' |
	/** the player's answer was wrong / the player skipped or ran out of time */
	'foeMiss' | 'foeBlank' |
	/** his Pokemon comes in / is his last one / is nearly out / is out */
	'switchIn' | 'lastMon' | 'hurt' | 'faint' |
	'foeFaint' | 'bigHit' | 'missedMove' |
	/** his Pokemon can't move: asleep / anything else */
	'asleep' | 'stuck' |
	/** he raises his own attack */
	'setup' | 'heal' |
	'tera' | 'dynamax' | 'mega' |
	/** the player Terastallizes, Dynamaxes or Mega Evolves */
	'foePower' |
	'rain' | 'gravity' |
	/** nothing else to say for a while / the battle drags on */
	'idle' | 'late' |
	'win' | 'lose' | 'tie' |
	/** the player forfeited or ran out of time */
	'foeLeft';

export const LINES: Record<Moment, string[]> = {
	start: [
		`Is this seat taken? Never mind. Let's just battle.`,
		`I've got until my stop. Let's do this.`,
		`Oh, a battle. Sure. My train's delayed anyway.`,
		`I had dreams once. Now I have a 7:42 train.`,
		`Hold on, let me put my briefcase down. Okay. Go.`,
		`The name's Commuting. Tired O. Commuting. The O stands for "Of". My parents knew.`,
	],
	right: [
		`Got it. See? I was somebody in high school.`,
		`Correct. If only they paid me for this.`,
		`Still got it. My back doesn't, but I do.`,
		`Right answer. Nobody at the office will ever know.`,
		`I did that one on the back of a parking ticket.`,
	],
	miss: [
		`I used to know this one.`,
		`Sorry, I was thinking about my mortgage.`,
		`Wrong. Put it on the list.`,
		`I haven't had my coffee yet.`,
		`My kid could've gotten that. My kid did get that.`,
		`I dozed off and circled something.`,
	],
	foeMiss: [
		`Don't worry. It only gets harder after 40.`,
		`Happens to me every Monday.`,
		`Wrong answer? Welcome to my whole week.`,
		`Shake it off, kid. You've got time. I don't.`,
	],
	foeBlank: [
		`Lost track of time? I lost track of a decade.`,
		`You missed that one like I missed the 7:42.`,
		`Take your time. Everybody else on this line does.`,
	],
	switchIn: [
		`{mon}, you're up. I need to sit down.`,
		`Go on, {mon}. One of us should enjoy this.`,
		`Transferring to {mon}. Mind the gap.`,
		`{mon}, cover my shift.`,
	],
	lastMon: [
		`{mon} is all I've got left. That, and a monthly pass.`,
		`Last stop, {mon}. Everybody off after this.`,
	],
	hurt: [
		`{mon} looks how I feel.`,
		`Hang in there, {mon}. It's almost Friday.`,
		`{mon} is running on fumes. Same.`,
	],
	faint: [
		`{mon} gets to lie down. Lucky.`,
		`Rest up, {mon}. I'd join you, but I have a 9 o'clock.`,
		`And there goes {mon}. Like my knees.`,
		`{mon} has reached its final stop.`,
	],
	foeFaint: [
		`Sorry about that. It's nothing personal. It's just Tuesday.`,
		`Huh. I won something. Is this what that feels like?`,
		`One less thing between me and home.`,
		`That one can take the rest of the day off.`,
	],
	bigHit: [
		`That was for every meeting that could've been an email.`,
		`Felt good. Cheaper than a sports car, too.`,
		`I've been holding that in since the merger.`,
	],
	missedMove: [
		`Missed it. Story of my morning.`,
		`Missed. Just like the 7:42.`,
		`So close. The doors closed right in front of me.`,
	],
	asleep: [
		`Don't wake {mon}. Somebody should get some sleep.`,
		`Eight hours. I remember those.`,
	],
	stuck: [
		`We are being held momentarily. We apologize for the delay.`,
		`Not moving. So it's just like the highway.`,
		`Delays. There are always delays.`,
	],
	setup: [
		`Second coffee. Here we go.`,
		`I read about this in a self-help book.`,
		`I bought a gym membership in January. This is that.`,
	],
	heal: [
		`Finally, a lunch break.`,
		`Five minutes. I just needed five minutes.`,
	],
	tera: [
		`Other guys buy a motorcycle. I bought this.`,
		`It's shiny and I don't need it. My wife is going to ask questions.`,
	],
	dynamax: [
		`This is the biggest thing I've done since college.`,
		`Look at that. It'll never fit in a compact spot.`,
	],
	mega: [
		`See? People can still change at my age.`,
		`New year, new me. It's been the same year for a while.`,
	],
	foePower: [
		`Must be nice to have that kind of energy.`,
		`Very flashy. I had a phase like that. It was last month.`,
	],
	rain: [
		`Rain. And my umbrella is still on the train.`,
		`Of course it's raining. I just had these shoes cleaned.`,
	],
	gravity: [
		`Everything feels heavier these days.`,
		`Gravity. My knees noticed before I did.`,
	],
	idle: [
		`Do you ever just miss your stop on purpose?`,
		`I've been thinking about learning guitar.`,
		`My phone says I sat for eleven hours yesterday.`,
		`I looked at a convertible this weekend. Just looked.`,
		`Somebody microwaved fish at work again.`,
		`Does this suit make me look like my father?`,
		`Stay in school, kid. The train will still be here.`,
		`They moved my desk again. It's by the printer now.`,
		`HR thought "Tired O. Commuting" was a complaint. It's my full name.`,
	],
	late: [
		`That was my train. There's another one in 40 minutes.`,
		`Long battle. I've had shorter performance reviews.`,
		`I texted home that I'd be late. They said "who is this?"`,
	],
	win: [
		`I won? I should call somebody. ...I'll just get on the train.`,
		`A win. I'll think about this one all through the budget meeting.`,
		`Good game. Best part of my commute, honestly.`,
	],
	lose: [
		`Good game. Anyway, this is my stop.`,
		`You win. I'll be here tomorrow. I'm always here tomorrow.`,
		`Well played, kid. Don't let them give you a cubicle.`,
	],
	tie: [`A tie. I wear one of those every day.`, `Nobody wins. Sounds like the office.`],
	foeLeft: [
		`Leaving already? Take me with you.`,
		`You can just leave? Nobody told me you can just leave.`,
	],
};

/** his signature Pokemon, by species id: the first time it comes out, and when it uses its power */
export const SIGNATURE_LINES: Record<string, Record<'entrance' | 'power', string[]>> = {
	rabsca: {
		entrance: [
			`This is Daily Grind. It pushes a ball around all day. We get along.`,
			`Back to the Daily Grind. That's its name. It's also my morning.`,
			`Meet Daily Grind. It carries its whole life in front of it. Mine's in a briefcase.`,
		],
		power: [
			`Look at Daily Grind shine. I got a new tie once. It wasn't like this.`,
			`Everybody gets a midlife crisis. Daily Grind's comes with crystals.`,
			`Go on, Daily Grind. Sparkle. One of us should.`,
		],
	},
	orbeetle: {
		entrance: [
			`This is Heavy Burden. I've got a few of those. This one fights.`,
			`I named it Heavy Burden. I was going through something.`,
			`Heavy Burden's here. Feel that weight? That's every Sunday night for me.`,
		],
		power: [
			`Heavy Burden just got bigger than my mortgage.`,
			`Other guys buy a boat. I have a giant space beetle.`,
			`Gigantamax. Finally, something in my life with some legroom.`,
		],
	},
	heracross: {
		entrance: [
			`Rush Hour and I go way back. We both used to have better knees.`,
			`Here comes Rush Hour. For once I'm not the one stuck in it.`,
			`This is Rush Hour. It lifts. I keep saying I'll start.`,
		],
		power: [
			`Mega Rush Hour. This is what I thought 45 would look like.`,
			`It only gets faster from here. If only the train did that.`,
			`See, Rush Hour? It's never too late to reinvent yourself. I'm still deciding.`,
		],
	},
};

/** how often he comments, for what would come up nearly every turn (the rest: always) */
const CHANCE: Partial<Record<Moment, number>> = {
	right: 0.3, miss: 0.6, foeMiss: 0.5, foeBlank: 0.6, switchIn: 0.4, foeFaint: 0.7, bigHit: 0.5, missedMove: 0.7,
	asleep: 0.6, stuck: 0.6, setup: 0.6, heal: 0.4,
};
/** the big moments, which can be his second line of the turn */
const BIG: Moment[] = ['lastMon', 'faint', 'tera', 'dynamax', 'mega', 'late'];
/** always said */
const ENDING: Moment[] = ['win', 'lose', 'tie', 'foeLeft'];
const MAX_LINES = 2;
/** a hit has to take this much of the Pokemon's HP (%) to be worth a line */
const BIG_HIT = 50;
const LOW_HP = 25;
/** turns without a word before he starts talking about his life */
const QUIET_TURNS = 3;
/** the battle is dragging on, every this many turns */
const LATE_TURNS = 15;

export class QuizBotChat {
	/** his seat, e.g. "p2" */
	readonly slot: string;
	/** did the player forfeit or time out? */
	readonly foeLeft: () => boolean;
	readonly signature: Signature | null;
	/** has his signature Pokemon come out yet? */
	private signatureOut = false;
	private turn = 0;
	/** lines said this turn */
	private said = 0;
	private lastSpoke = 0;
	/** lines not used yet, by moment, so that he goes through all of them before repeating one */
	private unused = new Map<Moment, string[]>();
	private waiting: string[] = [];
	/** the seat whose move is being played now */
	private actor = '';
	/** HP in %, by position ("p2a") */
	private hp = new Map<string, number>();
	private teamSize = 0;
	private fainted = 0;
	/** said once a battle */
	private once = new Set<Moment>();
	/** 2: the next line is the private half of a |split|, 1: the public half */
	private split = 0;

	constructor(slot: string, signature: Signature | null = null, foeLeft: () => boolean = () => false) {
		this.slot = slot;
		this.signature = signature;
		this.foeLeft = foeLeft;
	}

	/** A line of the battle log is about to be added. Returns the chat lines to add before it. */
	before(line: string): string[] {
		// never inside a |split|, and not between an action and its effects: the client plays those together
		if (this.split || !/^\|(?:move|cant|faint|turn|win|tie|upkeep)?(?:\||$)/.test(line)) return [];
		return this.flush();
	}
	/** The lines that are waiting for the current action to end. */
	flush(): string[] {
		const lines = this.waiting.map(text => `|c| ${BOT_NAME}|${text}`);
		this.waiting = [];
		return lines;
	}

	private say(moment: Moment, mon = '') {
		if (!ENDING.includes(moment) && this.said >= (BIG.includes(moment) ? MAX_LINES : 1)) return;
		if (Math.random() >= (CHANCE[moment] ?? 1)) return;
		let lines = this.unused.get(moment);
		if (!lines?.length) this.unused.set(moment, lines = [...LINES[moment]]);
		const [text] = lines.splice(Math.floor(Math.random() * lines.length), 1);
		this.speak(text.replace('{mon}', () => mon));
	}
	private speak(text: string) {
		this.said++;
		this.lastSpoke = this.turn;
		this.waiting.push(text);
	}
	/** Something about his signature Pokemon, if that's who this is: always said. */
	private saySignature(moment: 'entrance' | 'power', mon: string) {
		if (!this.signature || mon !== this.signature.set.name) return false;
		const lines = SIGNATURE_LINES[toID(this.signature.species)]?.[moment];
		if (!lines) return false;
		this.speak(lines[Math.floor(Math.random() * lines.length)]);
		return true;
	}
	private sayPower(moment: 'tera' | 'dynamax' | 'mega', own: boolean, mon: string) {
		if (!own) this.say('foePower');
		else if (this.signature?.power !== moment || !this.saySignature('power', mon)) this.say(moment);
	}
	private sayOnce(moment: Moment) {
		if (this.once.has(moment)) return;
		this.once.add(moment);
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
		const [, position = '', mon = ''] = /^(p\d[a-z]?): (.*)$/.exec(args[0] || '') || [];
		const own = position.startsWith(this.slot);
		const foe = !!position && !own;
		switch (type) {
		case 'split':
			this.split = 2;
			break;
		case 'start':
			this.say('start');
			break;
		case 'teamsize':
			if (args[0] === this.slot) this.teamSize = parseInt(args[1]);
			break;
		case 'turn':
			this.turn = parseInt(args[0]);
			this.said = 0;
			this.actor = '';
			if (this.turn % LATE_TURNS === 0) this.say('late');
			else if (this.turn - this.lastSpoke >= QUIET_TURNS) this.say('idle');
			break;
		case 'upkeep': case '':
			this.actor = '';
			break;
		case 'move':
			this.actor = position.slice(0, 2);
			break;
		case 'switch': case 'drag':
			this.setHP(position, args[2]);
			if (!own) break;
			// even when it leads, before turn 1
			if (!this.signatureOut && this.saySignature('entrance', mon)) {
				this.signatureOut = true;
				break;
			}
			if (!this.turn) break;
			if (this.teamSize > 1 && this.fainted === this.teamSize - 1) {
				if (!this.once.has('lastMon')) this.say('lastMon', mon);
				this.once.add('lastMon');
			} else {
				this.say('switchIn', mon);
			}
			break;
		case 'cant':
			if (own) this.say(args[1] === 'slp' ? 'asleep' : 'stuck', mon);
			break;
		case '-miss':
			if (own) this.say('missedMove');
			break;
		case '-boost':
			if (own && this.actor === this.slot && ['atk', 'spa'].includes(args[1]) && parseInt(args[2]) > 0) this.say('setup');
			break;
		case '-terastallize':
			this.sayPower('tera', own, mon);
			break;
		case '-mega':
			this.sayPower('mega', own, mon);
			break;
		case '-start':
			if (args[1] === 'Dynamax') this.sayPower('dynamax', own, mon);
			break;
		case '-weather':
			if (args[0] === 'RainDance' && !args.includes('[upkeep]')) this.sayOnce('rain');
			break;
		case '-fieldstart':
			if (args[0] === 'move: Gravity') this.sayOnce('gravity');
			break;
		case '-damage': {
			const lost = this.setHP(position, args[1]);
			const hp = this.hp.get(position)!;
			if (!hp) break; // fainting gets its own line
			if (own && hp <= LOW_HP && hp + lost > LOW_HP) this.say('hurt', mon);
			if (foe && this.actor === this.slot && lost >= BIG_HIT && !args[2]) this.say('bigHit');
			break;
		}
		case '-heal':
			this.setHP(position, args[1]);
			if (own && this.actor === this.slot && !args[2]) this.say('heal');
			break;
		case 'faint':
			if (own) this.fainted++;
			this.say(own ? 'faint' : 'foeFaint', mon);
			break;
		case '-message':
			this.readAnswer(args[0]);
			break;
		case 'win':
			if (args[0] !== BOT_NAME) this.say('lose');
			else this.say(this.foeLeft() ? 'foeLeft' : 'win');
			break;
		case 'tie':
			this.say('tie');
			break;
		}
	}

	/** The messages of `>quizresult` and `>quizskill` (sim/battle-stream.ts). */
	private readAnswer(message: string) {
		const own = message.startsWith(`${BOT_NAME} `);
		if (/ got .+ wrong! (?:A random move was used|The move they picked )/.test(message)) this.say(own ? 'miss' : 'foeMiss');
		else if (/ didn't answer in time! (?:A random move was used|The move they picked )/.test(message)) this.say('foeBlank');
		else if (own && / got .+ right!/.test(message)) this.say('right');
	}
	/** "73/100 par", "31/48" or "0 fnt"; returns how much was lost, in % */
	private setHP(position: string, condition = '') {
		const [now, max] = condition.split(' ')[0].split('/').map(Number);
		const before = this.hp.get(position) ?? 100;
		const percent = max ? now / max * 100 : 0;
		this.hp.set(position, percent);
		return before - percent;
	}
}
