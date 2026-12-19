/**
 * 1v1 quiz bot: practice AMC or FAMAT quiz battles alone.
 *
 * `/quizbot [easy|normal|hard]` starts a random-team singles battle (Gen 9 Random Battle by default) against
 * "AMC Bot", a server-run player. The player gets the usual problem before every move. The bot plays by the
 * same rules:
 * - Before each move it "answers" a problem drawn from the player's own setting (AMC 8 / 10 / 12 / Mix, or the
 *   FAMAT division and test), after a short think. How often it gets one right depends on the difficulty, the
 *   level or division, and how late the problem is on its test (later problems are harder).
 * - Right: it uses the move the raid boss AI (sim/raid-boss-ai.ts) picks. Easy plays loosely, Hard sharply.
 * - Wrong: a random legal move, and the player's active Pokemon gets a random +1, just like a player's miss.
 * When one of its Pokemon faints it sends in the one that hits hardest, and it Terastallizes when that pays off.
 */
import * as QuizGate from './quiz-gate';
import type { RoomBattle, RoomBattlePlayer } from './room-battle';

export const BOT_NAME = 'AMC Bot';
export const DEFAULT_FORMAT = 'gen9randombattle';

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
/** chance of a right answer on an average problem */
const BASE_CHANCE: Record<Difficulty, number> = { easy: 0.45, normal: 0.65, hard: 0.85 };
/** share of the problem's time limit the bot spends thinking */
const THINK_SHARE: Record<Difficulty, [number, number]> = { easy: [0.2, 0.4], normal: [0.12, 0.3], hard: [0.08, 0.2] };
const THINK_MIN_MS = 3000;
const THINK_MAX_MS = 15000;

/** easier levels and divisions: the bot is right more often */
const LEVEL_SHIFT: Record<string, number> = { '8': 0.1, '10': 0, '12': -0.1 };
const DIVISION_SHIFT: Record<string, number> = {
	'Algebra I': 0.05, 'Geometry': 0.05, 'Theta': 0, 'Algebra II': 0,
	'Precalculus': -0.05, 'Statistics': -0.05, 'Calculus': -0.1,
};

const prefs = new Map<string, Difficulty>();
export function parseDifficulty(text: string): Difficulty | null {
	const id = toID(text);
	if (['easy', 'e', '1'].includes(id)) return 'easy';
	if (['normal', 'medium', 'n', 'm', '2'].includes(id)) return 'normal';
	if (['hard', 'h', '3'].includes(id)) return 'hard';
	return null;
}
export function getDifficulty(userid: string): Difficulty {
	return prefs.get(userid) || 'normal';
}
export function setDifficulty(userid: string, difficulty: Difficulty) {
	prefs.set(userid, difficulty);
}
export function difficultyName(difficulty: Difficulty) {
	return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}

/** How likely the bot is to get this problem right (no problem data: just the difficulty). */
export function correctChance(difficulty: Difficulty, q: QuizGate.QuizQuestion | null): number {
	let chance = BASE_CHANCE[difficulty];
	if (q) {
		const famat = q.contest === 'famat';
		const total = famat ? q.of || 30 : 25;
		const position = Math.min(Math.max((q.num - 1) / (total - 1), 0), 1);
		chance += 0.1 - 0.2 * position;
		chance += famat ? DIVISION_SHIFT[q.division || ''] || 0 : LEVEL_SHIFT[String(q.level)] || 0;
	}
	return Math.min(Math.max(chance, 0.05), 0.97);
}

export function thinkMs(difficulty: Difficulty, q: QuizGate.QuizQuestion | null, rng: () => number = Math.random) {
	const seconds = q ? QuizGate.secondsFor(q) : QuizGate.QUIZ_SECONDS;
	const [lo, hi] = THINK_SHARE[difficulty];
	const ms = seconds * 1000 * (lo + (hi - lo) * rng());
	return Math.round(Math.min(Math.max(ms, THINK_MIN_MS), THINK_MAX_MS));
}

export function questionLabel(q: QuizGate.QuizQuestion) {
	return `${q.exam} #${q.num}`;
}

/** Can the bot play this format? Singles, two players, and the server makes both teams. */
export function botFormatError(formatid: string): string | null {
	const format = Dex.formats.get(formatid);
	if (!format.exists || format.effectType !== 'Format') return `"${formatid}" isn't a format on this server.`;
	if (!format.team) return `The bot only plays random-team formats, like [Gen 9] Random Battle.`;
	if ((format.gameType || 'singles') !== 'singles' || format.playerCount !== 2) {
		return `The bot only plays singles (1v1) formats, like [Gen 9] Random Battle.`;
	}
	return null;
}

export class QuizBotController {
	readonly battle: RoomBattle;
	readonly difficulty: Difficulty;
	/** the human player, whose level and FAMAT setting the bot's problems come from */
	readonly opponentId: ID;
	readonly asked = new Set<string>();
	right = 0;
	answered = 0;
	thinking: NodeJS.Timeout | null = null;
	constructor(battle: RoomBattle, difficulty: Difficulty, opponentId: ID) {
		this.battle = battle;
		this.difficulty = difficulty;
		this.opponentId = opponentId;
	}

	/** The bot got a request: switch-ins and team preview right away, moves after answering a problem. */
	onRequest(player: RoomBattlePlayer) {
		const request = player.request;
		if (request.isWait !== false || this.battle.ended) return;
		if (this.thinking) clearTimeout(this.thinking);
		this.thinking = null;
		const quizOn = (Config as any).quizgate !== false;
		if (!quizOn || !QuizGate.isMoveRequest(request.request)) {
			this.commit(player, request.rqid, null);
			return;
		}
		let q: QuizGate.QuizQuestion | null = null;
		try {
			q = QuizGate.pickQuestion(this.opponentId, this.asked);
		} catch {}
		const right = Math.random() < correctChance(this.difficulty, q);
		// the bot's request stays open while it thinks, so the player can still Cancel their own move
		this.thinking = setTimeout(() => {
			this.thinking = null;
			if (this.battle.ended || request !== player.request || request.isWait !== false) return;
			this.answered++;
			if (right) {
				this.right++;
				void this.battle.stream.write(`>quizresult ${player.slot} right ${q ? questionLabel(q) : ''}`.trimEnd());
				this.commit(player, request.rqid, null);
				return;
			}
			const random = QuizGate.randomMoveChoice(request.request);
			void this.battle.stream.write(`>quizresult ${player.slot} wrong ${QuizGate.pickBoostStat()}`);
			this.commit(player, request.rqid, random);
		}, thinkMs(this.difficulty, q));
	}

	/** Lock in a choice: a given one (the random move after a miss), or the AI's pick from inside the battle. */
	commit(player: RoomBattlePlayer, rqid: number, choice: string | null) {
		const request = player.request;
		if (request.rqid !== rqid || request.isWait !== false) return;
		request.isWait = true;
		request.choice = choice || 'quizbot';
		void this.battle.stream.write(choice ? `>${player.slot} ${choice}` : `>quizbot ${player.slot} ${this.difficulty}`);
	}

	stop() {
		if (this.thinking) clearTimeout(this.thinking);
		this.thinking = null;
	}

	/** Battle over: stop thinking and say how the bot did. */
	end() {
		this.stop();
		if (!this.answered) return;
		this.battle.room.add(`|html|<div class="infobox"><b>${BOT_NAME}</b> ` +
			`(${difficultyName(this.difficulty)}) got ${this.right} of ${this.answered} problem` +
			`${this.answered === 1 ? '' : 's'} right.</div>`).update();
	}
}

/** Start a bot battle for this user. Returns an error message, or null once the battle room exists. */
export function startBotBattle(user: User, difficulty: Difficulty, formatid = DEFAULT_FORMAT): string | null {
	const error = botFormatError(formatid);
	if (error) return error;
	if (Rooms.global.lockdown) return `The server is restarting. Try again in a few minutes.`;
	if (!user.named) return `Choose a name first.`;
	const room = Rooms.createBattle({
		format: Dex.formats.get(formatid).id,
		players: [{ user, team: '' }],
		quizBot: { difficulty },
		challengeType: 'challenge',
		rated: 0,
	} as any);
	return room ? null : `The server couldn't start the battle.`;
}
