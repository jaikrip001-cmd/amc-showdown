/**
 * Room Battle
 * Pokemon Showdown - http://pokemonshowdown.com/
 *
 * This file wraps the simulator in an implementation of the RoomGame
 * interface. It also abstracts away the multi-process nature of the
 * simulator.
 *
 * For the actual battle simulation, see sim/
 *
 * @license MIT
 */

import type { HitPreviews } from '../sim/hit-preview';
import type { PriorityPreview } from '../sim/blitz-priority';
import * as BlitzPriority from './blitz-priority';
import * as HitBadge from './hit-badge';
import { execSync } from "child_process";
import { ProcessManager, Utils, type Streams } from '../lib';
import { BattleStream } from "../sim/battle-stream";
import type { BattleSnapshot } from '../sim/battle-snapshot';
import { RoomGamePlayer, RoomGame } from "./room-game";
import * as ConfigLoader from './config-loader';
import type { Tournament } from './tournaments/index';
import type { RoomSettings } from './rooms';
import type { BestOfGame } from './room-battle-bestof';
import type { GameTimerSettings } from '../sim/dex-formats';
import type { LadderRating } from './ladders';
import * as BattleSaves from './battle-saves';
import * as Onboarding from './onboarding';
import * as QuizAnswers from './quiz-answers';
import * as QuizGate from './quiz-gate';
import * as QuizMiss from './quiz-miss';
import * as QuizGoals from './quiz-goals';
import * as QuizHistory from './quiz-history';
import * as QuizRanks from './quiz-ranks';
import * as QuizRatings from './quiz-ratings';
import * as QuizSkills from './quiz-skills';
import * as QuizTime from './quiz-time';
import * as RaidBots from './raid-bots';
import * as TeamRaid from './team-raid';
import * as QuizBot from './quiz-bot';

type ChannelIndex = 0 | 1 | 2 | 3 | 4;
export type PlayerIndex = 1 | 2 | 3 | 4;
export type ChallengeType = 'rated' | 'unrated' | 'challenge' | 'tour';

interface BattleRequestTracker {
	rqid: number;
	request: string;
	/**
	 * - true = user has decided,
	 * - false = user has yet to decide,
	 * - 'cantUndo' = waiting on other user (U-turn, faint-switch) or uncancellable (trapping ability)
	 */
	isWait: 'cantUndo' | true | false;
	choice: string;
}

/** 5 seconds */
const TICK_TIME = 5;
const SECONDS = 1000;

// Timer constants: In seconds, should be multiple of TICK_TIME
const STARTING_TIME = 150;
const MAX_TURN_TIME = 150;
const STARTING_TIME_CHALLENGE = 300;
const STARTING_GRACE_TIME = 60;
const MAX_TURN_TIME_CHALLENGE = 300;

const DISCONNECTION_TIME = 60;
const DISCONNECTION_BANK_TIME = 300;

// time after a player disabling the timer before they can re-enable it
const TIMER_COOLDOWN = 20 * SECONDS;
/** a question that was up when the battle was paused gets at least this long when it goes on */
export const RESUME_MIN_SECONDS = 15;
const LOCKDOWN_PERIOD = 30 * 60 * 1000; // 30 minutes

export class RoomBattlePlayer extends RoomGamePlayer<RoomBattle> {
	readonly slot: SideID;
	readonly channelIndex: ChannelIndex;
	request: BattleRequestTracker;
	wantsTie: boolean;
	wantsOpenTeamSheets: boolean | null;
	eliminated: boolean;
	/**
	 * Total timer.
	 *
	 * Starts at 210 per player in a ladder battle. Goes down by 5
	 * every tick. Goes up by 10 every turn (with some complications -
	 * see `nextRequest`), capped at starting time. The player loses if
	 * this reaches 0.
	 *
	 * The equivalent of "Your Time" in VGC.
	 *
	 */
	secondsLeft: number;
	/**
	 * Current turn timer.
	 *
	 * Set equal to the player's overall timer, but capped at 150
	 * seconds in a ladder battle. Goes down by 5 every tick.
	 * Tracked separately from the overall timer, and the player also
	 * loses if this reaches 0 (except in VGC where the default choice
	 * is chosen if it reaches 0).
	 */
	turnSecondsLeft: number;
	/**
	 * Disconnect timer.
	 *
	 * Starts at 60 seconds. While the player is disconnected, this
	 * will go down by 5 every tick. Tracked separately from the
	 * overall timer, and the player also loses if this reaches 0.
	 *
	 * Mostly exists so impatient players don't have to wait the full
	 * 150 seconds against a disconnected opponent.
 	*/
	dcSecondsLeft: number;
	/**
	 * Is the user actually in the room?
	 */
	active: boolean;
	/**
	 * Used to track a user's last known connection status, and display
	 * the proper message when it changes.
	 *
	 * `.active` is set right when the user joins/leaves, but `.knownActive`
	 * is only set after the timer knows about it.
	 */
	knownActive: boolean;
	invite: ID;
	/**
	 * Has the simulator received this player's team yet?
	 * Basically always yes except when creating a 4-player battle,
	 * in which case players will need to bring their own team.
	 */
	hasTeam: boolean;
	/** Team Raid: the packed team this player brought ('' = random), so Raid again can use it again */
	raidTeam = '';
	/** Quiz Gate: question the player must answer before their move or switch is committed */
	quiz: QuizGate.PendingQuiz | null = null;
	/** Quiz Gate: problems already asked this battle (no repeats) and the running log for the review */
	quizAsked = new Set<string>();
	/** Blitz: time spent on this turn's questions, so picking again after a slow answer doesn't restart the clock */
	quizTime = { rqid: 0, ms: 0 };
	/** this player's own time for problems, set when the battle starts (null = the normal time) */
	clock: QuizTime.Clock | null = null;
	/** Team Raid and Skills: what multiplies each of this turn's moves (see sim/hit-preview) */
	hitPreviews: HitPreviews | null = null;
	/** Blitz: the priority of each of this turn's moves, before the answer (see sim/blitz-priority) */
	priorities: PriorityPreview[] | null = null;
	quizLog: QuizGate.QuizLogEntry[] = [];
	/** battle-start setup card: 'open' once shown, 'done' once folded away by the first problem */
	quizSetup: '' | 'open' | 'done' = '';
	/** Quiz Gate: this player's math rating when their first question came up, for the change shown at the end */
	mathStart: number | null = null;
	/** ...and their rank then (null = hadn't played enough) */
	mathRankStart: QuizRanks.Rank | null = null;
	/** Team Raid: this slot is the raid boss, played by the server */
	isRaidBoss = false;
	/** 1v1 quiz bot: this slot is the bot (Mr. Commuting), played by the server */
	isQuizBot = false;
	/** Team Raid: this seat in the party is a teammate bot (Jim Bot or Crackers), played by the server */
	raidBot: RaidBots.RaidBotId | null = null;
	/** played by the server (raid boss, teammate bot or quiz bot), not a user */
	get isServerBot() {
		return this.isRaidBoss || this.isQuizBot || !!this.raidBot;
	}
	constructor(user: User | string | null, game: RoomBattle, num: PlayerIndex) {
		super(user, game, num);
		if (typeof user === 'string') user = null;

		this.slot = `p${num}` as SideID;
		this.channelIndex = (game.gameType === 'multi' && num > 2 ? num - 2 : num) as ChannelIndex;

		this.request = { rqid: 0, request: '', isWait: 'cantUndo', choice: '' };
		this.wantsTie = false;
		this.wantsOpenTeamSheets = null;
		this.active = !!user?.connected;
		this.eliminated = false;

		this.secondsLeft = 1;
		this.turnSecondsLeft = 1;
		this.dcSecondsLeft = 1;

		this.knownActive = true;
		this.invite = '';
		this.hasTeam = false;

		if (user) {
			user.games.add(this.game.roomid);
			user.updateSearch();
			for (const connection of user.connections) {
				if (connection.inRooms.has(game.roomid)) {
					Sockets.channelMove(connection.worker, this.game.roomid, this.channelIndex, connection.socketid);
				}
			}
		}
	}
	override destroy() {
		const user = this.getUser();
		if (user) {
			this.updateChannel(user, 0);
		}
		this.knownActive = false;
		this.active = false;
	}
	updateChannel(user: User | Connection, channel = this.channelIndex) {
		for (const connection of (user.connections || [user])) {
			Sockets.channelMove(connection.worker, this.game.roomid, channel, connection.socketid);
		}
	}
}

export class RoomBattleTimer {
	readonly battle: RoomBattle;
	readonly timerRequesters = new Set<ID>();
	timer: NodeJS.Timeout | null = null;
	isFirstRequest = true;
	turn: number | null = null;
	/**
	 * Last tick, as milliseconds since UNIX epoch.
	 * Represents the last time a tick happened.
	 */
	lastTick = 0;
	/** Debug mode; true to output detailed timer info every tick */
	debug = false;
	lastDisabledTime = 0;
	lastDisabledByUser: null | ID = null;
	settings: GameTimerSettings;
	constructor(battle: RoomBattle) {
		this.battle = battle;

		const format = Dex.formats.get(battle.format, true);
		const hasLongTurns = format.gameType !== 'singles';
		const isChallenge = (battle.challengeType === 'challenge');
		const ruleTable = Dex.formats.getRuleTable(format);
		const timerSettings = ruleTable.has('mathcountsblitzmod') ? { ...QuizGate.BLITZ_TIMER } : ruleTable.timer?.[0];

		// so that Object.assign doesn't overwrite anything with `undefined`
		for (const k in timerSettings) {
			// @ts-expect-error prop access
			if (timerSettings[k] === undefined) delete timerSettings[k];
		}

		this.settings = {
			dcTimer: !isChallenge,
			dcTimerBank: isChallenge,
			starting: isChallenge ? STARTING_TIME_CHALLENGE : STARTING_TIME,
			grace: STARTING_GRACE_TIME,
			addPerTurn: hasLongTurns ? 25 : 10,
			maxPerTurn: isChallenge ? MAX_TURN_TIME_CHALLENGE : MAX_TURN_TIME,
			maxFirstTurn: isChallenge ? MAX_TURN_TIME_CHALLENGE : MAX_TURN_TIME,
			timeoutAutoChoose: false,
			accelerate: !timerSettings && !isChallenge,
			...timerSettings,
		};
		if (this.settings.maxPerTurn <= 0) this.settings.maxPerTurn = Infinity;

		for (const player of this.battle.players) {
			player.secondsLeft = this.settings.starting + this.settings.grace;
			player.turnSecondsLeft = player.secondsLeft;
			player.dcSecondsLeft = this.settings.dcTimerBank ? DISCONNECTION_BANK_TIME : DISCONNECTION_TIME;
		}
	}
	start(requester?: User) {
		if (this.battle.frozen) {
			requester?.sendTo(this.battle.roomid, `|inactiveoff|This battle is paused. Try again once it goes on.`);
			return false;
		}
		const userid = requester ? requester.id : 'staff' as ID;
		if (this.timerRequesters.has(userid)) return false;
		if (this.battle.ended) {
			requester?.sendTo(this.battle.roomid, `|inactiveoff|The timer can't be enabled after a battle has ended.`);
			return false;
		}
		if (this.timerRequesters.size) {
			this.battle.room.add(`|inactive|${requester ? requester.name : userid} also wants the timer to be on.`).update();
			this.timerRequesters.add(userid);
			return false;
		}
		if (requester && this.battle.playerTable[requester.id] && this.lastDisabledByUser === requester.id) {
			const remainingCooldownMs = (this.lastDisabledTime || 0) + TIMER_COOLDOWN - Date.now();
			if (remainingCooldownMs > 0) {
				this.battle.playerTable[requester.id].sendRoom(
					`|inactiveoff|The timer can't be re-enabled so soon after disabling it (${Math.ceil(remainingCooldownMs / SECONDS)} seconds remaining).`
				);
				return false;
			}
		}
		this.timerRequesters.add(userid);
		const requestedBy = requester ? ` (requested by ${requester.name})` : ``;
		this.battle.room.add(`|inactive|Battle timer is ON: inactive players will automatically lose when time's up.${requestedBy}`).update();

		this.checkActivity();
		for (const player of this.battle.players) this.nextRequest(player);
		return true;
	}
	stop(requester?: User) {
		if (this.battle.frozen) return false;
		if (requester) {
			if (!this.timerRequesters.has(requester.id)) return false;
			this.timerRequesters.delete(requester.id);
			this.lastDisabledByUser = requester.id;
			this.lastDisabledTime = Date.now();
		} else {
			this.timerRequesters.clear();
		}
		if (this.timerRequesters.size) {
			this.battle.room.add(`|inactive|${requester!.name} no longer wants the timer on, but the timer is staying on because ${[...this.timerRequesters].join(', ')} still does.`).update();
			return false;
		}
		if (this.end()) {
			this.battle.room.add(`|inactiveoff|Battle timer is now OFF.`).update();
			return true;
		}
		return false;
	}
	end() {
		this.timerRequesters.clear();
		if (!this.timer) return false;
		clearTimeout(this.timer);
		this.timer = null;
		return true;
	}
	updateTurn() {
		if (this.turn === null) {
			// first request since timer was turned on
			this.turn = this.battle.turn;
			return;
		}
		if (this.battle.turn <= this.turn) {
			if (this.battle.players.filter(p => !p.request.isWait).length <= 1) {
				// first request of a mid-turn request (U-turn or faint-switch)
				this.isFirstRequest = false;
				const addPerMidTurnRequest = Math.min(this.settings.addPerTurn, TICK_TIME);
				for (const curPlayer of this.battle.players) {
					curPlayer.secondsLeft += addPerMidTurnRequest;
				}
			} else {
				// second player of a request we've already updated the timer for
			}
			return;
		}

		// new turn
		this.turn = this.battle.turn;
		this.isFirstRequest = false;

		let addPerTurn = this.settings.addPerTurn;
		if (this.settings.accelerate && addPerTurn) {
			// after turn 100: 15s/turn -> 10s/turn
			if (this.turn > 100 && addPerTurn > TICK_TIME) {
				addPerTurn -= TICK_TIME;
			}
			// after turn 200: 10s/turn -> 7s/turn
			if (this.turn > 200 && Math.floor(this.battle.requestCount / 2) % 2) {
				addPerTurn = 0;
			}
		}

		for (const player of this.battle.players) {
			player.secondsLeft = Math.min(player.secondsLeft + addPerTurn, this.settings.starting);
		}
	}
	nextRequest(player: RoomBattlePlayer) {
		if (player.secondsLeft <= 0) return;
		if (player.request.isWait) {
			player.turnSecondsLeft = this.settings.maxPerTurn;
			return;
		}

		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = null;
		}
		if (this.battle.ended || !this.timerRequesters.size) return;
		// if there's only 1 player left
		if (this.battle.players.filter(p => p.secondsLeft > 0).length <= 1) return;

		const room = this.battle.room;
		this.updateTurn();
		const maxTurnTime = (this.isFirstRequest ? this.settings.maxFirstTurn : 0) || this.settings.maxPerTurn;
		player.turnSecondsLeft = Math.min(player.secondsLeft, maxTurnTime);

		const secondsLeft = player.turnSecondsLeft;
		let grace = player.secondsLeft - this.settings.starting;
		if (grace < 0) grace = 0;
		player.sendRoom(`|inactive|Time left: ${secondsLeft} sec this turn | ${player.secondsLeft - grace} sec total` + (grace ? ` | ${grace} sec grace` : ``));
		if (secondsLeft <= 30 && secondsLeft < this.settings.starting) {
			this.addCountdown(player, `|inactive|${player.name} has ${secondsLeft} seconds left this turn.`);
		}
		if (this.debug) {
			room.add(`||${player.name} | Time left: ${secondsLeft} sec this turn | ${player.secondsLeft} sec total`);
		}
		room.update();
		this.lastTick = Date.now();
		this.keepTicking();
	}
	keepTicking() {
		if (!this.battle.frozen) this.timer = setTimeout(() => this.nextTick(), TICK_TIME * SECONDS);
	}
	/** The battle is paused: the clocks stop where they are. */
	pause() {
		if (this.timer) clearTimeout(this.timer);
		this.timer = null;
	}
	/** Go on after a pause. Nobody gets less than a few seconds for a turn they have to look at again first. */
	resume() {
		for (const player of this.battle.players) {
			if (player.request.isWait || player.secondsLeft <= 0) continue;
			player.turnSecondsLeft = Math.max(player.turnSecondsLeft, 2 * RESUME_MIN_SECONDS);
			player.secondsLeft = Math.max(player.secondsLeft, player.turnSecondsLeft);
		}
		if (this.timerRequesters.size) this.keepTicking();
		this.checkActivity();
	}
	/**
	 * Typed questions (Blitz, Target, AIME, MATHCOUNTS in raids) and players with their own time: a question gets its whole time, however long the player took to pick a move (plus 2 ticks, for
	 * rounding), and never runs their total down so far that the next turn or switch-in is cut short.
	 */
	allow(player: RoomBattlePlayer, seconds: number) {
		player.turnSecondsLeft = Math.max(player.turnSecondsLeft, seconds + 2 * TICK_TIME);
		player.secondsLeft = Math.max(player.secondsLeft, player.turnSecondsLeft + 30);
		if (!this.timerRequesters.size) return;
		player.sendRoom(`|inactive|Time left: ${player.turnSecondsLeft} sec this turn | ${player.secondsLeft} sec total`);
	}
	/** In Blitz only the player sees their own countdown: one that stops tells the opponent that they've answered. */
	addCountdown(player: RoomBattlePlayer, message: string) {
		if (this.battle.blitz) player.sendRoom(message);
		else this.battle.room.add(message);
	}
	nextTick() {
		if (this.timer) clearTimeout(this.timer);
		if (this.battle.ended || !this.timerRequesters.size) return;
		// if there are no active requests
		if (this.battle.players.every(p => p.request.isWait === 'cantUndo')) return;

		const room = this.battle.room;
		for (const player of this.battle.players) {
			if (player.request.isWait) continue;
			if (player.knownActive) {
				player.secondsLeft -= TICK_TIME;
				player.turnSecondsLeft -= TICK_TIME;
			} else {
				player.dcSecondsLeft -= TICK_TIME;
				if (!this.settings.dcTimerBank) {
					player.secondsLeft -= TICK_TIME;
					player.turnSecondsLeft -= TICK_TIME;
				}
			}

			const dcSecondsLeft = player.dcSecondsLeft;
			if (dcSecondsLeft <= 0) {
				player.turnSecondsLeft = 0;
			}
			const secondsLeft = player.turnSecondsLeft;
			if (!secondsLeft) continue;

			if (!player.knownActive && (dcSecondsLeft <= secondsLeft || this.settings.dcTimerBank)) {
				// dc timer is shown only if it's lower than turn timer or you're in timer bank mode
				if (dcSecondsLeft % 30 === 0 || dcSecondsLeft <= 20) {
					room.add(`|inactive|${player.name} has ${dcSecondsLeft} seconds to reconnect!`);
				}
			} else {
				// regular turn timer shown
				if (secondsLeft % 30 === 0 || secondsLeft <= 20) {
					this.addCountdown(player, `|inactive|${player.name} has ${secondsLeft} seconds left.`);
				}
			}
			if (this.debug) {
				room.add(`||[${player.name} has ${player.turnSecondsLeft}s this turn / ${player.secondsLeft}s total]`);
			}
		}
		room.update();
		// checkTimeout can return true without resetting the timer in FFA
		if (!this.checkTimeout() || this.battle.gameType === 'freeforall') {
			this.timer = setTimeout(() => this.nextTick(), TICK_TIME * SECONDS);
		}
	}
	checkActivity() {
		if (this.battle.ended || this.battle.frozen) return;
		for (const player of this.battle.players) {
			const isActive = !!player.active;

			if (isActive === player.knownActive) continue;

			if (!isActive) {
				// player has disconnected
				player.knownActive = false;
				if (!this.settings.dcTimerBank) {
					// don't wait longer than 6 ticks (1 minute)
					if (this.settings.dcTimer) {
						player.dcSecondsLeft = DISCONNECTION_TIME;
					} else {
						// arbitrary large number
						player.dcSecondsLeft = DISCONNECTION_TIME * 10;
					}
				}

				if (this.timerRequesters.size) {
					let msg = `!`;

					if (this.settings.dcTimer) {
						msg = ` and has a minute to reconnect!`;
					}
					if (this.settings.dcTimerBank) {
						if (player.dcSecondsLeft > 0) {
							msg = ` and has ${player.dcSecondsLeft} seconds to reconnect!`;
						} else {
							msg = ` and has no disconnection time left!`;
						}
					}
					this.battle.room.add(`|inactive|${player.name} disconnected${msg}`).update();
				}
			} else {
				// player has reconnected
				player.knownActive = true;
				if (this.timerRequesters.size) {
					let timeLeft = ``;
					if (!player.request.isWait && !this.battle.blitz) {
						timeLeft = ` and has ${player.turnSecondsLeft} seconds left`;
					}
					this.battle.room.add(`|inactive|${player.name} reconnected${timeLeft}.`).update();
				}
			}
		}
	}
	checkTimeout() {
		const players = this.battle.players;
		if (players.every(player => player.turnSecondsLeft <= 0)) {
			if (!this.settings.timeoutAutoChoose || players.every(player => player.secondsLeft <= 0)) {
				this.battle.room.add(`|-message|All players are inactive.`).update();
				this.battle.tie();
				return true;
			}
		}
		let didSomething = false;
		for (const player of players) {
			if (player.eliminated) continue;
			if (player.turnSecondsLeft > 0) continue;
			if (this.settings.timeoutAutoChoose && player.secondsLeft > 0 && player.knownActive) {
				if (!this.battle.quizTimeout(player)) void this.battle.stream.write(`>${player.slot} default`);
				didSomething = true;
			} else {
				this.battle.forfeitPlayer(player, ' lost due to inactivity.');
				didSomething = true;
			}
		}
		return didSomething;
	}
}

export interface RoomBattlePlayerOptions {
	user: User;
	/** should be '' for random teams */
	team?: string;
	rating?: number;
	inviteOnly?: boolean;
	hidden?: boolean;
	isBot?: boolean | string;
	isAllowingBots?: boolean;
	/** server-run players (the 1v1 quiz bot) have no user to take an avatar from */
	avatar?: string;
}

export interface RoomBattleOptions {
	format: string;
	/**
	 * length should be equal to the format's playerCount, except in two
	 * special cases:
	 * - `/importinputlog`, where it's empty (players have to be invited/restored)
	 * - challenge ffa/multi, where it's 2 (the rest have to be invited)
	 * - restoring saved battles after a restart (they come from `saved`)
	 * In all special cases, `delayedStart`, `inputLog` or `saved` must be set
	 */
	players: RoomBattlePlayerOptions[];
	delayedStart?: boolean | 'multi';
	challengeType?: ChallengeType;
	allowRenames?: boolean;
	rated?: number | boolean | null;
	tour?: Tournament | null;
	inputLog?: string;
	ratedMessage?: string;
	seed?: PRNGSeed;
	roomid?: RoomID;
	/**
	 * If false and the format is a best-of format, creates a best-of game
	 * rather than a battle.
	 */
	isBestOfSubBattle?: boolean;
	/** Team Raid: the bot that fills the last slot */
	raidBoss?: { name: string, team: string };
	/** Team Raid: teammate bots, for the seats after the players */
	raidBots?: RaidBots.RaidBotEntry[];
	/** Team Raid: FAMAT division for the questions ('' = any) */
	raidDivision?: string;
	/** Team Raid: the FAMAT competition ('' = any); defaults to the first player's /raid test */
	raidTest?: string;
	/** Team Raid: the year of the test (0 = any); defaults to the first player's /raid year */
	raidYear?: number;
	/** Team Raid: Standard or Speed Priority; defaults to the first player's /raid mode */
	raidMode?: TeamRaid.GameMode;
	/** 1v1 quiz bot: the server plays the last slot as Mr. Commuting */
	quizBot?: { difficulty: QuizBot.Difficulty, team?: string, signature?: QuizBot.Signature | null, warmUp?: number, plan?: QuizBot.Plan };
	/** A battle saved before a restart (see battle-saves), with the simulator that has already played it again */
	saved?: { state: SavedState, stream: Streams.ObjectReadWriteStream<string> };
}

/** What the server keeps about a battle, next to the battle itself. Everything in it goes through JSON. */
export type SavedState = ReturnType<RoomBattle['save']>;

export class RoomBattle extends RoomGame<RoomBattlePlayer> {
	override readonly gameid = 'battle' as ID;
	/** Team Raid controller (only in raid battles) */
	raid: TeamRaid.RaidController | null = null;
	/** MATHCOUNTS Blitz: its own problems, typed answers, a flat time for each */
	blitz = false;
	/** Skills: how hard each question is for the player decides how much damage their move does */
	skills = false;
	/** 1v1 quiz bot controller (only in bot battles) */
	quizBot: QuizBot.QuizBotController | null = null;
	override readonly room!: GameRoom;
	override readonly title: string;
	override readonly allowRenames: boolean;
	readonly format: string;
	/** Will exist even if the game is unrated, in case it's later forced to be rated */
	readonly ladder: string;
	readonly gameType: string | undefined;
	readonly challengeType: ChallengeType;
	/**
	 * The lower player's rating, for searching purposes.
	 * 0 for unrated battles. 1 for unknown ratings.
	 */
	readonly rated: number;
	/**
	 * userid that requested extraction -> playerids that accepted the extraction
	 */
	readonly allowExtraction: { [k: string]: Set<ID> } = {};
	readonly stream: Streams.ObjectReadWriteStream<string>;
	override readonly timer: RoomBattleTimer;
	started = false;
	active = false;
	password = "";
	replaySaved: boolean | 'auto' = false;
	forcedSettings: { modchat?: string | null, privacy?: string | null } = {};
	p1: RoomBattlePlayer = null!;
	p2: RoomBattlePlayer = null!;
	p3: RoomBattlePlayer = null!;
	p4: RoomBattlePlayer = null!;
	inviteOnlySetter: ID | null = null;
	logData: AnyObject | null = null;
	endType: 'forfeit' | 'forced' | 'normal' = 'normal';
	/**
	 * If the battle is ended: an array of the number of Pokemon left for each side.
	 */
	score: number[] | null = null;
	inputLog: string[] | null = null;
	turn = 0;
	rqid = 1;
	requestCount = 0;
	options: RoomBattleOptions;
	/** paused: the clocks stand still, and there are no moves or answers (see pause) */
	frozen?: boolean;
	pausedAt = 0;
	/** back after a restart, and paused until these players are here too */
	waitingFor: Set<ID> | null = null;
	dataResolvers?: [((args: string[]) => void), ((error: Error) => void)][];
	constructor(room: GameRoom, options: RoomBattleOptions) {
		super(room);
		const format = Dex.formats.get(options.format, true);
		this.title = format.name;
		this.options = options;
		if (!this.title.endsWith(" Battle")) this.title += " Battle";
		this.allowRenames = options.allowRenames !== undefined ? !!options.allowRenames : (!options.rated && !options.tour);

		this.format = options.format;
		this.gameType = format.gameType;
		this.challengeType = options.challengeType || 'challenge';
		this.rated = options.rated === true ? 1 : options.rated || 0;
		this.ladder = typeof format.rated === 'string' ? toID(format.rated) : options.format;
		this.playerCap = format.playerCount;
		this.blitz = QuizGate.isBlitzFormat(this.format);
		this.skills = QuizSkills.isSkillsFormat(this.format);

		this.stream = options.saved?.stream || PM.createStream();

		let ratedMessage = options.ratedMessage || '';
		if (this.rated) {
			ratedMessage = 'Rated battle';
		} else if (this.room.tour) {
			ratedMessage = 'Tournament battle';
		}

		this.room.battle = this;
		if (options.saved) {
			void this.listen();
			for (let i = 0; i < this.playerCap; i++) this.addPlayer(null);
			this.timer = new RoomBattleTimer(this);
			this.load(options.saved.state);
			return;
		}

		const battleOptions = {
			formatid: this.format,
			roomid: this.roomid,
			rated: ratedMessage,
			seed: options.seed,
		};
		if (options.inputLog) {
			void this.stream.write(options.inputLog);
		} else {
			void this.stream.write(`>start ` + JSON.stringify(battleOptions));
		}

		void this.listen();

		if (options.players.length > this.playerCap) {
			throw new Error(`${options.players.length} players passed to battle ${room.roomid} but ${this.playerCap} players expected`);
		}
		for (let i = 0; i < this.playerCap; i++) {
			const p = options.players[i];
			if (TeamRaid.isRaidFormat(this.format) && i === this.playerCap - 1) {
				// Team Raid: the last slot is the boss bot, always with a random set
				const bossOpts = options.raidBoss || { name: TeamRaid.BOSS_NAME, team: TeamRaid.makeBoss() };
				const boss = this.addPlayer(bossOpts.name, { team: bossOpts.team, avatar: TeamRaid.BOSS_AVATAR } as RoomBattlePlayerOptions);
				if (!boss) throw new Error(`failed to create the raid boss in ${room.roomid}`);
				boss.isRaidBoss = true;
				boss.active = true;
				boss.knownActive = true;
				boss.hasTeam = true;
				const host = options.players[0]?.user;
				// the first player (lobby host, challenger, or first in the Find a battle queue) sets the question set
				this.raid = new TeamRaid.RaidController(this, options.raidDivision ?? (host ? TeamRaid.getDivision(host.id) : ''),
					options.raidTest ?? (host ? TeamRaid.getTest(host.id) : ''),
					options.raidYear ?? (host ? TeamRaid.getYear(host.id) : 0), host?.id || '' as ID,
					options.raidMode ?? (host ? TeamRaid.getGameMode(host.id) : 'standard'));
				this.raid.bossTeam = bossOpts.team;
				continue;
			}
			const teammate = p ? null : options.raidBots?.[i - options.players.length];
			if (teammate && TeamRaid.isRaidFormat(this.format)) {
				const { name, avatar } = RaidBots.RAID_BOTS[teammate.id];
				const bot = this.addPlayer(name, { team: teammate.team, avatar } as RoomBattlePlayerOptions);
				if (!bot) throw new Error(`failed to create ${name} in ${room.roomid}`);
				this.setRaidBot(bot, teammate.id);
				continue;
			}
			if (options.quizBot && i === this.playerCap - 1 && !p) {
				// 1v1 quiz bot: the server plays the last slot ('' = the format's random team)
				const bot = this.addPlayer(QuizBot.BOT_NAME, {
					team: options.quizBot.team || '', avatar: QuizBot.BOT_AVATAR,
				} as RoomBattlePlayerOptions);
				if (!bot) throw new Error(`failed to create the quiz bot in ${room.roomid}`);
				bot.isQuizBot = true;
				bot.active = true;
				bot.knownActive = true;
				bot.hasTeam = true;
				this.quizBot = new QuizBot.QuizBotController(this, options.quizBot.difficulty,
					options.players[0]?.user?.id || '' as ID, options.quizBot.signature, bot.slot, false,
					options.quizBot.warmUp, options.quizBot.plan);
				continue;
			}
			const player = this.addPlayer(p?.user || null, p || null);
			if (!player) throw new Error(`failed to create player ${i + 1} in ${room.roomid}`);
		}
		if (options.inputLog) {
			let scanIndex = 0;
			for (const player of this.players) {
				const nameIndex1 = options.inputLog.indexOf(`"name":"`, scanIndex);
				const nameIndex2 = options.inputLog.indexOf(`"`, nameIndex1 + 8);
				if (nameIndex1 < 0 || nameIndex2 < 0) break; // shouldn't happen. incomplete inputlog?
				scanIndex = nameIndex2 + 1;
				const name = options.inputLog.slice(nameIndex1 + 8, nameIndex2);
				player.name = name;
				player.hasTeam = true;
				// a raid restored after a restart: its teammate bots play on
				const teammate = this.raid && !player.isRaidBoss && RaidBots.BOT_IDS.find(id => RaidBots.RAID_BOTS[id].name === name);
				if (teammate) this.setRaidBot(player, teammate);
			}
		}
		this.timer = new RoomBattleTimer(this);
		if (Config.forcetimer || this.format.includes('blitz') || this.blitz) this.timer.start();
		this.start();
		for (const [i, { teamName }] of (options.raidBots || []).entries()) {
			this.raid?.greet(this.players[options.players.length + i], teamName);
		}
	}

	setRaidBot(player: RoomBattlePlayer, id: RaidBots.RaidBotId) {
		player.raidBot = id;
		player.active = true;
		player.knownActive = true;
		player.hasTeam = true;
	}
	/** Team Raid waiting for players: a teammate bot takes an open seat. Returns what's wrong, if anything. */
	addRaidBot(id: RaidBots.RaidBotId): string | null {
		const { name, avatar } = RaidBots.RAID_BOTS[id];
		if (!this.raid || this.started) return `This raid has already started.`;
		if (this.players.some(player => player.raidBot === id)) return `${name} is already in this raid.`;
		const seat = this.players.find(player => !player.id && !player.invite && !player.isServerBot);
		if (!seat) return `Every slot in this raid is already filled or invited.`;
		const entry = RaidBots.makeBotEntry(id, this.raid.bossTeam);
		this.setRaidBot(seat, id);
		seat.name = name;
		void this.stream.write(`>player ${seat.slot} ${JSON.stringify({ name, avatar, team: entry.team })}`);
		this.room.add(`|player|${seat.slot}|${name}|${avatar}|`);
		this.raid.greet(seat, entry.teamName);
		if (this.players.every(player => player.id || player.isServerBot)) this.startFilled();
		else this.sendInviteForm(true);
		this.room.update();
		return null;
	}
	/** All seats of a battle that was waiting for players are taken: start it. */
	startFilled() {
		// onCreateBattleRoom crashes if some users are unavailable at start of battle
		// what do we do??? no clue but I guess just exclude them from the array for now
		const users = this.players.map(player => player.getUser()).filter(Boolean);
		Rooms.global.onCreateBattleRoom(users, this.room, { rated: this.rated });
		this.started = true;
		this.room.add(`|uhtmlchange|invites|`);
	}

	checkActive() {
		const active = (this.started && !this.ended && this.players.every(p => p.active));
		Rooms.global.battleCount += (active ? 1 : 0) - (this.active ? 1 : 0);
		this.room.active = active;
		this.active = active;
		if (Rooms.global.battleCount === 0) Rooms.global.automaticKillRequest();
	}
	override choose(user: User, data: string) {
		if (this.frozen) {
			user.popup(`Your battle is currently paused, so you cannot move right now.`);
			return;
		}
		const player = this.playerTable[user.id];
		// Showdown's client may put a token after the number, like "3.ece76a441c4bfd23". Only the number says which turn it's for.
		const [choice, rqid] = data.split('|', 2).map((part, i) => i ? part.split('.')[0] : part);
		if (!player) return;
		const request = player.request;
		if (request.isWait !== false && request.isWait !== true) {
			player.sendRoom(`|error|[Invalid choice] There's nothing to choose`);
			if (this.quizLocked(player)) player.sendRoom(`|request|${request.request}\n|sentchoice|${request.choice}`);
			return;
		}
		const allPlayersWait = this.players.every(p => !!p.request.isWait);
		if (allPlayersWait || // too late
			(rqid && rqid !== `${request.rqid}`)) { // WAY too late
			player.sendRoom(`|error|[Invalid choice] Sorry, too late to make a different move; the next turn has already started`);
			return;
		}
		if (this.raid && QuizGate.isMoveRequest(request.request)) {
			this.raid.choose(player, choice, request.rqid);
			return;
		}
		if (this.quizEnabled() && QuizGate.isMoveRequest(request.request)) {
			// switching out costs an easy question; forced switches (a faint, U-turn...) aren't move requests, so they're free
			const forSwitch = QuizGate.choiceIsSwitch(choice);
			if ((forSwitch || QuizGate.choiceHasMove(choice)) &&
				this.startQuiz(player, choice, request.rqid, forSwitch)) return;
		}
		request.isWait = true;
		request.choice = choice;

		void this.stream.write(`>${player.slot} ${choice}`);
	}

	// ---- Quiz Gate ----------------------------------------------------

	quizEnabled() {
		return (Config as any).quizgate !== false;
	}
	/** Returns true if a question was opened (the move is held); false means "no quiz, commit the move normally". */
	startQuiz(player: RoomBattlePlayer, choice: string, rqid: number, forSwitch = false): boolean {
		if (player.quiz?.forSwitch && !forSwitch) {
			// An easy question can't pay for a move: the switch stays, and the client goes back to showing it.
			player.sendRoom(`|error|This easy question is for switching, so you can't change to a move now. Answer it or /skip.`);
			player.sendRoom(`|request|${player.request.request}\n|sentchoice|${player.quiz.choice}`);
			return true;
		}
		if (player.quiz) {
			// Same question stays up (no rerolling an easy one); just remember the newer choice.
			player.quiz.choice = choice;
			this.updateBadge(player, player.quiz);
			player.sendRoom(`|error|You already have a question pending! Answer it or /skip.`);
			return true;
		}
		let question, html, seconds;
		let moreTime = false;
		let skill: QuizSkills.SkillTier | undefined;
		let tier: QuizSkills.SkillTier | undefined;
		try {
			if (player.mathStart === null && player.id) {
				const rated = QuizRatings.ratings().player(player.id);
				player.mathStart = rated.math.rating;
				player.mathRankStart = QuizRanks.rankOf(rated, 'math');
			}
			const pick = this.blitz ? QuizGate.pickBlitzQuestion : QuizGate.pickQuestion;
			question = pick(player.id, player.quizAsked, Math.random, forSwitch);
			// A positive quizseconds is a flat limit for every problem; otherwise the time scales with level and problem number.
			const flat = Number((Config as any).quizseconds);
			const normal = this.blitz ? QuizGate.BLITZ_SECONDS : flat > 0 ? flat :
				QuizGate.secondsFor(question, Number((Config as any).quiztimescale) || 1);
			seconds = QuizTime.secondsWith(player.clock, normal);
			moreTime = seconds > normal;
			if (this.skills && !forSwitch) skill = QuizSkills.tierFor(QuizSkills.chanceFor(player.id, question));
			if (this.blitz && !forSwitch) tier = QuizSkills.tierFor(QuizSkills.chanceFor(player.id, question));
			html = this.quizCard(player, { question, total: seconds, forSwitch, skill, tier, choice, rqid });
		} catch (err: any) {
			console.error(`[quizgate] could not load a question: ${err.message}`);
			if (this.blitz) {
				player.sendRoom(`|error|This server has no MATHCOUNTS problems (data/mathcounts), so your ${forSwitch ? 'switch' : 'move'} goes through. Tell the host.`);
				return false;
			}
			player.sendRoom(`|error|Quiz data is missing on this server (data/amc, data/famat, data/mathcounts or data/aime), or no problems match your /famatdivision and /famattest, so your ${forSwitch ? 'switch' : 'move'} goes through.`);
			if (QuizGate.getLevel(player.id) !== 'famat') player.sendRoom(`|error|Tell the host.`);
			return false;
		}
		const quiz: QuizGate.PendingQuiz = {
			choice, rqid, question, forSwitch, skill, tier, moreTime, timeout: null, miss: QuizMiss.getMiss(player.id),
		};
		quiz.badge = this.badgeFor(player, quiz);
		quiz.startAt = Date.now();
		quiz.userid = player.id;
		const total = seconds;
		quiz.endAt = quiz.startAt + seconds * 1000;
		quiz.total = total;
		player.quiz = quiz;
		if (question.typed || player.clock) this.timer.allow(player, seconds);
		this.closeQuizSetup(player);
		player.sendRoom(`|uhtml|quiz${rqid}|${html}`);
		// live countdown under the card (only this small line is re-sent each second, not the image)
		player.sendRoom(`|uhtml|quiztime${rqid}|${QuizGate.renderTimer(total, total)}`);
		const tip = Onboarding.takeTip(player.id, { mode: Onboarding.tipMode(this), typed: question.typed, forSwitch, miss: quiz.miss });
		if (tip) player.sendRoom(`|uhtml|amctip|${tip}`);
		this.refreshFullPage(player);
		this.startQuizClock(player, quiz);
		return true;
	}
	/** The time limit of an open question, and the countdown under its card. */
	startQuizClock(player: RoomBattlePlayer, quiz: QuizGate.PendingQuiz) {
		const { question, rqid } = quiz;
		const endAt = quiz.endAt!;
		const total = quiz.total!;
		quiz.timeout = setTimeout(() => this.resolveQuiz(player, '', true), endAt - Date.now());
		let ticks = 0;
		quiz.ticker = setInterval(() => {
			if (player.quiz !== quiz || this.ended) {
				if (quiz.ticker) clearInterval(quiz.ticker);
				quiz.ticker = null;
				return;
			}
			const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
			const warn = QuizTime.warns(player.id, left, total);
			player.sendRoom(`|uhtmlchange|quiztime${rqid}|${QuizGate.renderTimer(left, total, undefined, warn)}${this.changedMove(player, quiz)}`);
			this.updatePageClock(player, question, QuizGate.renderTimer(left, total, 1000, warn));
			// a redraw would clear what they're typing
			if (++ticks % 3 === 0 && !question.typed) this.refreshFullPage();
		}, 1000);
	}
	/** Change only the clock on a player's Fullscreen tab. */
	updatePageClock(player: RoomBattlePlayer, question: QuizGate.QuizQuestion, html: string) {
		for (const conn of player.getUser()?.connections || []) {
			if (conn.openPages?.has('amcquiz')) conn.send(`>view-amcquiz\n|selectorhtml|#${QuizGate.pageClockId(question)}|${html}`);
		}
	}
	/** The card for a question. A typed one outside Blitz has the menu for changing level. */
	quizCard(
		player: RoomBattlePlayer,
		quiz: Pick<QuizGate.PendingQuiz, 'question' | 'total' | 'forSwitch' | 'skill' | 'tier' | 'choice' | 'note' | 'rqid' | 'startAt'>
	) {
		const { question: q, total, forSwitch, skill, note } = quiz;
		const rules = this.skills ? QuizSkills.questionRules(skill, forSwitch) : '';
		const level = QuizGate.getLevel(player.id);
		const badge = this.quizBadge(player, quiz);
		if (!q.typed) {
			return QuizGate.renderQuestion(q, total, level, QuizGate.getFamat(player.id), this.roomid, forSwitch, rules, skill, badge);
		}
		return QuizGate.renderTypedQuestion(q, total!, this.roomid, forSwitch, note,
			this.blitz ? undefined : level, rules, skill, badge, quiz.tier);
	}
	/** What the picked move would hit for if they're right (Skills), or the priority it would get (Blitz), for next to the answers. */
	quizBadge(
		player: RoomBattlePlayer,
		quiz: Pick<QuizGate.PendingQuiz, 'question' | 'skill' | 'tier' | 'choice' | 'rqid' | 'startAt'>, big = false
	) {
		if (quiz.tier) {
			const ms = this.quizMs(player, quiz);
			return HitBadge.renderPriority(HitBadge.pickedPriority(player.priorities, quiz.choice), {
				steps: BlitzPriority.prioritySteps(quiz.tier, ms), height: QuizGate.ANSWER_HEIGHT[big ? 1 : 0],
				key: `${this.roomid} ${quiz.rqid} ${player.slot} ${quiz.question.id} ${ms}`,
			});
		}
		const hit = quiz.skill ? HitBadge.pickedHit(player.hitPreviews, quiz.choice) : null;
		const heights = quiz.question.typed ? QuizGate.ANSWER_HEIGHT : QuizGate.LETTERS_HEIGHT;
		return hit ? HitBadge.renderBadge(hit, { steps: [[Infinity, quiz.skill!.right]], height: heights[big ? 1 : 0] }) : '';
	}
	/** Blitz: how long they've taken this turn so far, counting problems from before a Cancel. */
	quizMs(player: RoomBattlePlayer, quiz: Pick<QuizGate.PendingQuiz, 'rqid' | 'startAt'>) {
		return (player.quizTime.rqid === quiz.rqid ? player.quizTime.ms : 0) + (quiz.startAt ? Math.max(1, Date.now() - quiz.startAt) : 0);
	}
	/** Which move and number the card shows, to notice when they pick another move. */
	badgeFor(player: RoomBattlePlayer, quiz: QuizGate.PendingQuiz) {
		if (quiz.skill) return HitBadge.badgeId(HitBadge.pickedHit(player.hitPreviews, quiz.choice));
		const picked = quiz.tier && HitBadge.pickedPriority(player.priorities, quiz.choice);
		return picked ? `${picked.id} ${picked.priority}` : '';
	}
	/** They picked another move with the question up. A typed one isn't redrawn, so its new number goes under the clock. */
	updateBadge(player: RoomBattlePlayer, quiz: QuizGate.PendingQuiz) {
		const badge = this.badgeFor(player, quiz);
		if (!quiz.skill || quiz.question.typed || badge === quiz.badge) return;
		quiz.badge = badge;
		player.sendRoom(`|uhtmlchange|quiz${quiz.rqid}|${this.quizCard(player, quiz)}`);
	}
	changedMove(player: RoomBattlePlayer, quiz: QuizGate.PendingQuiz) {
		if (quiz.tier) {
			if (this.badgeFor(player, quiz) === quiz.badge) return '';
			return HitBadge.changedPriority(HitBadge.pickedPriority(player.priorities, quiz.choice),
				BlitzPriority.answerPriority(quiz.tier, this.quizMs(player, quiz)));
		}
		const hit = quiz.skill ? HitBadge.pickedHit(player.hitPreviews, quiz.choice) : null;
		return !quiz.skill || HitBadge.badgeId(hit) === quiz.badge ? '' : HitBadge.changedMove(hit, quiz.skill.right);
	}
	/** Battle start: show this player the card for picking their level, FAMAT division and test. */
	showQuizSetup(player: RoomBattlePlayer) {
		if (this.raid || player.isServerBot || !this.quizEnabled() || this.ended || !player.id) return;
		if (this.blitz) {
			player.quizSetup = 'done';
			player.sendRoom(`|uhtml|quizsetup|${QuizGate.renderBlitzIntro()}`);
			return;
		}
		this.setClock(player);
		player.quizSetup = 'open';
		this.sendQuizSetup(player);
	}
	sendQuizSetup(player: RoomBattlePlayer) {
		if (this.skills) player.sendRoom(`|uhtml|skillsintro|${QuizSkills.renderIntro()}`);
		player.sendRoom(`|uhtml|quizsetup|${QuizGate.renderSetup(QuizGate.getLevel(player.id),
			QuizGate.getFamat(player.id), this.roomid)}`);
	}
	/** Battle start: this player's own time counts from now on, unless the battle is ranked. Both players see it. */
	setClock(player: RoomBattlePlayer) {
		const clock = QuizTime.getClock(player.id);
		if (!clock) return;
		if (this.rated || this.challengeType === 'tour') {
			player.sendRoom(`|-message|This is a ${this.rated ? 'ranked' : 'tournament'} battle, so problems have the normal time, not your own setting.`);
			return;
		}
		player.clock = clock;
		this.room.add(`|-message|${player.name} plays with ${QuizTime.clockName(clock)}.`).update();
	}
	/** Redraw the setup card after a /quizlevel, /famatdivision or /famattest pick, while it's still open. */
	refreshQuizSetup(user: User) {
		const player = this.playerTable[user.id];
		if (player?.quizSetup !== 'open') return;
		player.sendRoom(`|uhtmlchange|quizsetup|${QuizGate.renderSetup(QuizGate.getLevel(player.id),
			QuizGate.getFamat(player.id), this.roomid)}`);
	}
	closeQuizSetup(player: RoomBattlePlayer) {
		if (player.quizSetup !== 'open') return;
		player.quizSetup = 'done';
		player.sendRoom(`|uhtmlchange|quizsetup|${QuizGate.renderSetupDone(QuizGate.getLevel(player.id),
			QuizGate.getFamat(player.id))}`);
	}
	/** A request moved on without an answer (e.g. the turn timer fired): collapse the card and drop the pending quiz. */
	expireQuiz(player: RoomBattlePlayer) {
		const quiz = player.quiz;
		if (!quiz) return;
		this.clearQuiz(player);
		this.saveQuizAnswer(player, quiz, '', 'unanswered');
		player.sendRoom(`|uhtmlchange|quiz${quiz.rqid}|${QuizGate.renderResolved(quiz.question, '', 'expired', quiz.forSwitch, quiz.skill)}`);
	}
	saveQuizAnswer(
		player: RoomBattlePlayer, quiz: QuizGate.PendingQuiz, picked: string, result: QuizAnswers.AnswerResult
	) {
		if (!quiz.startAt || !quiz.userid) return;
		// someone who took over this seat with the question already up didn't have its whole time
		if (quiz.userid !== player.id) [picked, result] = ['', 'unanswered'];
		QuizAnswers.saveAnswer({
			userid: quiz.userid, qid: quiz.question.id, picked, result, ms: Date.now() - quiz.startAt,
			readMs: QuizAnswers.readMs(QuizGate.imageBytes(quiz.question)), mode: this.blitz ? 'blitz' : this.quizBot ? 'bot' : '1v1',
			...(quiz.forSwitch ? { forSwitch: true } : {}), ...(quiz.moreTime ? { moreTime: true } : {}),
			...(this.blitz && this.quizBot ? { vsBot: true } : {}), battle: QuizAnswers.battleId(this.roomid),
		});
	}
	clearQuiz(player: RoomBattlePlayer) {
		const quiz = player.quiz;
		if (quiz?.timeout) clearTimeout(quiz.timeout);
		if (quiz?.ticker) {
			clearInterval(quiz.ticker);
			quiz.ticker = null;
			player.sendRoom(`|uhtmlchange|quiztime${quiz.rqid}|<div></div>`);
		}
		player.quiz = null;
		this.refreshFullPage(player);
	}
	/**
	 * Redraw the "fullscreen" problem tab for anyone who has it open in this battle, except others with a typed question
	 * up: a redraw would clear what they're typing. `player`: whose question changed, if anyone's.
	 */
	refreshFullPage(player?: RoomBattlePlayer) {
		const typing = this.players.filter(p => p !== player && p.quiz?.question.typed).map(p => p.id as ID);
		try {
			Chat.refreshPageFor('amcquiz', this.room, false, typing);
		} catch {}
	}
	override answer(user: User, data: string) {
		const player = this.playerTable[user.id];
		if (!player) return;
		if (this.frozen) {
			player.sendRoom(`|error|This battle is paused, and so is your clock. Answer once it goes on.`);
			return;
		}
		if (this.raid) return this.raid.answer(player, data);
		if (!player.quiz) {
			player.sendRoom(`|error|You don't have a question pending. Pick a move or switch first!`);
			return;
		}
		if (player.quiz.question.typed) return this.answerTyped(player, player.quiz, data);
		// Typed: "/answer C". From a button: "/answer C <questionId>" or "/answer skip <questionId>".
		const [first = '', qid = ''] = data.trim().split(/\s+/);
		if (qid && player.quiz.question.id !== qid) {
			player.sendRoom(`|error|That question is already over. Answer the current one!`);
			return;
		}
		const letter = first.toLowerCase() === 'skip' ? '' : QuizGate.parseAnswer(first);
		if (letter === null) {
			player.sendRoom(`|error|Answer with a letter A-E, like /answer C (or /skip).`);
			return;
		}
		this.resolveQuiz(player, letter);
	}
	/** Typed questions (Blitz, Target and AIME): "/answer 1 1/4", or "/answer 1 1/4 <questionId>" from the card. */
	answerTyped(player: RoomBattlePlayer, quiz: QuizGate.PendingQuiz, data: string) {
		const q = quiz.question;
		const [, text, qid] = /^(.*?)\s*((?:mathcounts|aime[12]?)-[\w-]+)?$/.exec(data.trim().replace(/\s+/g, ' ')) || [null, '', ''];
		if (qid && q.id !== qid) {
			player.sendRoom(`|error|That question is already over. Answer the current one!`);
			return;
		}
		if (text.toLowerCase() === 'skip') return this.resolveQuiz(player, '');
		const grade = QuizGate.gradeTyped(q, text);
		// an empty box from the card is a slip; a plain "/answer" or "/skip" is giving up
		const note = grade.result === 'retry' ? grade.message! : grade.result === 'blank' && qid ? `Type an answer first, or press Skip.` : '';
		if (!note) return this.resolveQuiz(player, text);
		// not finished or not readable: say why and put the box back, without saying if it's right. The clock keeps running.
		quiz.note = text ? `${text}: ${note}` : note;
		player.sendRoom(`|uhtmlchange|quiz${quiz.rqid}|` +
			this.quizCard(player, quiz));
		quiz.badge = this.badgeFor(player, quiz);
		this.refreshFullPage(player);
	}
	/** letter: 'A'-'E' (or what they typed, for typed questions) for an answer, '' for blank/timeout */
	resolveQuiz(player: RoomBattlePlayer, letter: string, timedOut = false) {
		const quiz = player.quiz;
		if (!quiz) return;
		this.clearQuiz(player);
		const request = player.request;
		if (this.ended || this.frozen || quiz.rqid !== request.rqid || request.isWait !== false ||
			this.players.every(p => !!p.request.isWait)) { // too late
			this.saveQuizAnswer(player, quiz, '', 'unanswered');
			return;
		}

		player.quizTime = { rqid: quiz.rqid, ms: this.quizMs(player, quiz) };
		let finalChoice = quiz.choice;
		const outcome = letter && QuizGate.isCorrect(quiz.question, letter) ? 'correct' : letter ? 'wrong' : 'blank';
		const priority = quiz.tier ? BlitzPriority.answerPriority(quiz.tier, player.quizTime.ms) : 0;
		const miss = outcome === 'correct' ? null : this.missedMove(player, quiz);
		player.quizLog.push({ q: quiz.question, picked: letter, outcome });
		const result = outcome === 'correct' ? 'right' : outcome === 'wrong' ? 'wrong' : timedOut ? 'timeout' : 'skip';
		this.saveQuizAnswer(player, quiz, letter, result);
		player.sendRoom(`|uhtmlchange|quiz${quiz.rqid}|${QuizGate.renderResolved(quiz.question, letter, outcome, quiz.forSwitch, quiz.skill, priority, miss?.text)}`);
		if (outcome !== 'correct') {
			finalChoice = miss?.choice || quiz.choice;
			const moves = miss?.moves ? ` ${miss.moves}` : '';
			if (this.skills) {
				this.sendSkill(player, letter ? 'wrong' : 'blank', quiz.skill);
			} else if (letter) {
				const stat = quiz.forSwitch ? 'none' : QuizGate.pickBoostStat(); // a missed switch gives no boost
				void this.stream.write(`>quizresult ${player.slot} wrong ${stat}${moves}`);
			} else {
				void this.stream.write(`>quizresult ${player.slot} blank${moves}`);
			}
		} else if (this.skills) {
			this.sendSkill(player, 'right', quiz.skill);
		} else if (this.blitz) {
			void this.stream.write(`>quizpriority ${player.slot} ${priority} ${player.quizTime.ms} ${quiz.tier?.name || ''}`.trimEnd());
		}
		request.isWait = true;
		request.choice = finalChoice;
		void this.stream.write(`>${player.slot} ${finalChoice}`);
		// A skipped or missed question is final: no Cancel, so it can't be retried with a fresh question.
		if (outcome !== 'correct') this.lockQuizChoice(player);
	}
	/** The move after a miss, a skip or a timeout. Skills has its own numbers, sent with sendSkill. */
	missedMove(player: RoomBattlePlayer, quiz?: QuizGate.PendingQuiz) {
		const request = player.request.request;
		if (this.skills) {
			const choice = QuizGate.randomMoveChoice(request);
			return choice ? { choice, moves: '', text: '' } : null;
		}
		return QuizMiss.missedMove(request, quiz?.choice || '', quiz?.miss || 'random', Dex.forFormat(this.format));
	}
	/** Skills: tell the battle what an answer does this turn. No tier = a question for switching, or no question at all. */
	sendSkill(player: RoomBattlePlayer, result: QuizSkills.SkillEffect['result'], tier?: QuizSkills.SkillTier) {
		const effect = tier ? QuizSkills.skillEffect(tier, result, QuizGate.pickBoostStat()) :
			{ result, tier: '', damage: result === 'right' ? 1 : QuizSkills.SWITCH_MISS_DAMAGE };
		void this.stream.write(`>quizskill ${player.slot} ${JSON.stringify(effect)}`);
	}
	/** Is this player's move locked in by a skipped, missed or timed-out question? */
	quizLocked(player: RoomBattlePlayer) {
		return player.request.isWait === 'cantUndo' && !!player.request.choice && !this.raid && this.quizEnabled();
	}
	/**
	 * Lock in the move that comes from a skipped, missed or timed-out question. The request is re-sent with
	 * noCancel and the choice already made, which hides the client's Cancel button and keeps it on "waiting".
	 */
	lockQuizChoice(player: RoomBattlePlayer) {
		const request = player.request;
		request.isWait = 'cantUndo';
		try {
			request.request = JSON.stringify({ ...JSON.parse(request.request), noCancel: true });
		} catch {}
		player.sendRoom(`|request|${request.request}\n|sentchoice|${request.choice}`);
	}
	override quizReview(user: User) {
		if (this.raid) {
			const p = this.playerTable[user.id];
			if (p) this.raid.review(p);
			return;
		}
		const player = this.playerTable[user.id];
		if (!player) return;
		player.sendRoom(`|html|${QuizGate.renderReview(player.quizLog)}`);
	}
	/** /quizsolution: one problem you've already answered in this battle, with its worked solution (FAMAT). */
	override quizSolution(user: User, id: string) {
		const player = this.playerTable[user.id];
		if (this.raid) return !!player && this.raid.solution(player, id);
		const entry = player?.quizLog.find(e => e.q.id === id);
		if (!player || !entry) return false;
		player.sendRoom(`|html|${QuizGate.renderSolution(entry.q)}`);
		return true;
	}
	sendQuizReviews() {
		if (this.raid) {
			this.raid.end();
			for (const player of this.raid.party()) {
				if (player.id && this.raid.log(player).length) QuizHistory.events.onBattleEnd?.(player.id as ID, this.roomid);
			}
			return;
		}
		this.quizBot?.end();
		if (!this.quizEnabled()) return;
		for (const player of this.players) {
			this.expireQuiz(player);
			if (player.quizLog.length) player.sendRoom(`|html|${QuizGate.renderReview(player.quizLog)}`);
			this.showMathRating(player);
			if (player.quizLog.length && player.id) QuizHistory.events.onBattleEnd?.(player.id as ID, this.roomid);
		}
	}
	/** End of battle: who won, for win streaks and challenges (see quiz-goals). */
	saveQuizResults(winnerName: unknown) {
		if (!this.raid && !this.quizEnabled()) return;
		const winnerid = toID(winnerName);
		const winner = winnerid && this.players.find(p => (p.id || toID(p.name)) === winnerid);
		// someone who changed their name during the battle can't be told apart from the one who lost
		if (winnerid && !winner) return;
		for (const player of this.players) {
			if (!player.id || player.isServerBot) continue;
			const won = winner && (this.raid ? !winner.isRaidBoss : winner === player);
			QuizGoals.saveResult({
				userid: player.id, battle: QuizAnswers.battleId(this.roomid),
				mode: this.raid ? 'raid' : this.blitz ? 'blitz' : this.skills ? 'skills' : '1v1',
				...(this.quizBot ? { bot: this.quizBot.difficulty } : {}), result: !winner ? 'tie' : won ? 'won' : 'lost',
			});
		}
	}
	/** End of battle: this player's math rating, and how much this battle moved it (guests have none). */
	showMathRating(player: RoomBattlePlayer) {
		if (player.mathStart === null || !player.id || player.id.startsWith('guest')) return;
		const rated = QuizRatings.ratings().current(player.id);
		const now = rated.math;
		const [before, rank] = [player.mathRankStart, QuizRanks.rankOf(rated, 'math')];
		if (Math.round(now.rating) === Math.round(player.mathStart) && before === rank) return;
		const news = !rank || before === rank ? ` ${QuizRanks.renderRank(rank)}` :
			`<br />${!before ? 'Your first rank' : rank.from > before.from ? 'You ranked up' : 'You ranked down'}: ` +
			`${QuizRanks.renderRank(before)} &rarr; ${QuizRanks.renderRank(rank)}`;
		player.sendRoom(`|html|<div class="infobox">Your math rating: ` +
			`<strong>${QuizRatings.showChange(player.mathStart, now.rating)}</strong>` +
			`${now.rd > QuizRatings.PROVISIONAL_RD ? ' (still settling in)' : ''}${news} ` +
			`<button class="button" name="send" value="/leaderboard math">Leaderboard</button></div>`);
	}
	/** A ranked battle ended: save it, and show both players' new battle ratings. */
	saveRankedResult(p1score: number) {
		const [p1, p2] = [this.p1, this.p2];
		if (!p1?.id || !p2?.id || p1.isServerBot || p2.isServerBot) return;
		if (p1.id.startsWith('guest') || p2.id.startsWith('guest')) return;
		try {
			const change = QuizRatings.saveRanked(p1.id, p2.id, p1score, this.format);
			const line = (player: RoomBattlePlayer, [before, after]: number[]) => {
				const rank = QuizRanks.rankOf(QuizRatings.ratings().player(player.id), 'battle');
				return `${Utils.escapeHTML(player.name)} ${QuizRatings.showChange(before, after)} ${QuizRanks.renderRank(rank)}`;
			};
			this.room.add(`|raw|<div class="infobox">Battle ratings: ${line(p1, change.p1)}, ${line(p2, change.p2)}</div>`).update();
		} catch (e: any) {
			Monitor.crashlog(e, 'Saving a ranked result');
		}
	}
	/**
	 * Called by the turn timer instead of `default`. Returns true if handled.
	 * Timeout = random move, no boost.
	 */
	quizTimeout(player: RoomBattlePlayer): boolean {
		if (this.raid) return this.raid.timeout(player);
		if (!this.quizEnabled()) return false;
		if (player.quiz) {
			this.resolveQuiz(player, '', true);
			return true;
		}
		if (!QuizGate.isMoveRequest(player.request.request)) return false;
		const miss = this.missedMove(player);
		if (!miss) return false;
		const { choice, moves } = miss;
		if (this.skills) this.sendSkill(player, 'blank');
		else void this.stream.write(`>quizresult ${player.slot} blank ${moves}`.trimEnd());
		player.request.isWait = true;
		player.request.choice = choice;
		void this.stream.write(`>${player.slot} ${choice}`);
		this.lockQuizChoice(player);
		return true;
	}

	override undo(user: User, data: string) {
		const player = this.playerTable[user.id];
		const [, rqid] = data.split('|', 2);
		if (!player) return;
		if (this.frozen) {
			player.sendRoom(`|error|[Invalid choice] This battle is paused right now.`);
			return;
		}
		const request = player.request;
		if (this.quizLocked(player)) {
			// a skipped, missed or timed-out question locked this move in; put the client back on "waiting"
			player.sendRoom(`|error|[Invalid choice] Can't undo: you skipped or missed the question, so your move is locked in.`);
			player.sendRoom(`|request|${request.request}\n|sentchoice|${request.choice}`);
			return;
		}
		if (request.isWait !== true) {
			player.sendRoom(`|error|[Invalid choice] There's nothing to cancel`);
			return;
		}
		const allPlayersWait = this.players.every(p => !!p.request.isWait);
		if (allPlayersWait || // too late
			(rqid && rqid !== `${request.rqid}`)) { // WAY too late
			player.sendRoom(`|error|[Invalid choice] Sorry, too late to cancel; the next turn has already started`);
			return;
		}
		if (this.raid?.refuseUndo(player)) return;
		request.isWait = false;
		request.choice = '';

		void this.stream.write(`>${player.slot} undo`);
	}
	override joinGame(user: User, slot?: SideID, playerOpts?: { team?: string }) {
		if (user.id in this.playerTable) {
			user.popup(`You have already joined this battle.`);
			return false;
		}

		const validSlots = this.players.filter(player => !player.id && !player.eliminated && !player.isServerBot)
			.map(player => player.slot);

		if (slot && !validSlots.includes(slot)) {
			if (this[slot]?.eliminated) {
				user.popup(`The player in slot ${slot} has already been eliminated.`);
			} else if (this.players.some(player => player.slot === slot)) {
				user.popup(`This battle already has a user in slot ${slot}.`);
			} else {
				user.popup(`Slot "${slot}" doesn't exist in this battle.`);
			}
			return false;
		}

		if (!validSlots.length) {
			user.popup(`This battle has no available player slots.`);
			return false;
		}

		slot ||= validSlots.find(validSlot => this[validSlot].invite === user.id);
		if (!slot && validSlots.length > 1) {
			user.popup(`Which slot would you like to join into? Use something like \`/joingame ${validSlots[0]}\``);
			return false;
		}
		slot ||= validSlots[0];

		if (this[slot].invite === user.id) {
			this.room.auth.set(user.id, Users.PLAYER_SYMBOL);
		} else if (!user.can('joinbattle', null, this.room)) {
			user.popup(`You must be set as a player to join a battle you didn't start. Ask a player to use /addplayer on you to join this battle.`);
			return false;
		}

		this.setPlayerUser(this[slot], user, playerOpts);
		if (validSlots.length - 1 <= 0) {
			// all players have joined, start the battle
			this.startFilled();
		} else if (!this.started && this.invitesFull()) {
			this.sendInviteForm(true);
		}
		if (user.inRooms.has(this.roomid)) this.onConnect(user);
		this.room.update();
		return true;
	}
	override leaveGame(user: User) {
		if (!user) return false; // ...
		if (this.room.rated || this.room.tour) {
			user.popup(`Players can't be swapped out in a ${this.room.tour ? "tournament" : "rated"} battle.`);
			return false;
		}
		const player = this.playerTable[user.id];
		if (!player) {
			user.popup(`Failed to leave battle - you're not a player.`);
			return false;
		}
		Chat.runHandlers('onBattleLeave', user, this.room);

		this.updatePlayer(player, null);
		this.room.update();
		return true;
	}

	override startTimer() {
		this.timer.start();
	}

	async listen() {
		let disconnected = false;
		try {
			for await (const next of this.stream) {
				if (!this.room) return; // room deleted in the middle of simulation
				this.receive(next.split('\n'));
			}
		} catch (err: any) {
			// Disconnected processes are already crashlogged when they happen;
			// also logging every battle room would overwhelm the crashlogger
			if (err.message.includes('Process disconnected')) {
				disconnected = true;
			} else {
				Monitor.crashlog(err, 'A sim stream');
			}
		}
		if (!this.ended) {
			this.room.add(`|bigerror|The simulator process crashed. We've been notified and will fix this ASAP.`);
			if (!disconnected) Monitor.crashlog(new Error(`Sim stream interrupted`), `A sim stream`);
			this.setEnded();
		}
	}
	override setEnded() {
		this.started = true;
		for (const player of this.players) {
			player.request = { rqid: 0, request: '', isWait: 'cantUndo', choice: '' };
		}
		super.setEnded();
		this.quizBot?.stop();
		this.timer.end();
		this.checkActive();
	}
	/** A request for a player that the server plays. While the battle is paused it waits for resume(). */
	askBot(player: RoomBattlePlayer) {
		if (this.frozen) return;
		if (player.isRaidBoss) this.raid?.bossRequest(player);
		if (player.raidBot) this.raid?.botRequest(player);
		if (player.isQuizBot) this.quizBot?.onRequest(player);
	}
	/** The bots in this battle that talk. */
	botChats() {
		return this.raid?.chats || (this.quizBot ? [this.quizBot.chat] : []);
	}
	receive(lines: string[]) {
		for (const player of this.players) player.wantsTie = false;

		switch (lines[0]) {
		case 'requesteddata':
			lines = lines.slice(1);
			const [resolver] = this.dataResolvers!.shift()!;
			resolver(lines);
			break;

		case 'update':
			// the raid's boss and teammate bots, and Mr. Commuting, talk about what happens
			const botChats = this.botChats();
			for (const line of lines.slice(1)) {
				if (line.startsWith('|turn|')) {
					this.turn = parseInt(line.slice(6));
				}
				for (const chat of botChats.flatMap(bot => bot.before(line))) this.room.add(chat);
				this.room.add(line);
				for (const bot of botChats) bot.read(line);
				if (line.startsWith(`|bigerror|You will auto-tie if `) && Config.allowrequestingties && !this.room.tour) {
					this.room.add(`|-hint|If you want to tie earlier, consider using \`/offertie\`.`);
				}
			}
			for (const chat of botChats.flatMap(bot => bot.flush())) this.room.add(chat);
			this.room.update();
			this.checkActive();
			break;

		case 'sideupdate': {
			const slot = lines[1] as SideID;
			const player = this[slot];
			if (lines[2].startsWith(`|error|[Invalid choice] Can't do anything`)) {
				// ... should not happen
			} else if (lines[2].startsWith(`|error|[Invalid choice]`)) {
				const undoFailed = lines[2].includes(`Can't undo`);
				const request = this[slot].request;
				request.isWait = undoFailed ? 'cantUndo' : false;
				request.choice = '';
			} else if (lines[2].startsWith(`|request|`)) {
				this.rqid++;
				if (player) this.expireQuiz(player);
				if (player && this.raid && !player.isRaidBoss) this.raid.onRequest(player);
				const request = JSON.parse(lines[2].slice(9));
				request.rqid = this.rqid;
				if (player) player.hitPreviews = request.hitPreviews || null;
				delete request.hitPreviews;
				if (player) player.priorities = request.priorities || null;
				delete request.priorities;
				const requestJSON = JSON.stringify(request);
				this[slot].request = {
					rqid: this.rqid,
					request: requestJSON,
					isWait: request.wait ? 'cantUndo' : false,
					choice: '',
				};
				this.requestCount++;
				player?.sendRoom(`|request|${requestJSON}`);
				if (player && !player.quizSetup) this.showQuizSetup(player);
				if (!request.update) this.timer.nextRequest(player);
				if (player) this.askBot(player);
				break;
			}
			player?.sendRoom(lines[2]);
			break;
		}

		case 'error': {
			if (process.uptime() * 1000 < LOCKDOWN_PERIOD) {
				const error = new Error();
				error.stack = lines.slice(1).join('\n');
				// lock down the server
				Rooms.global.startLockdown(error);
			}
			break;
		}

		case 'end':
			this.logData = JSON.parse(lines[1]);
			this.score = this.logData!.score;
			this.inputLog = this.logData!.inputLog;
			this.started = true;
			void this.end(this.logData!.winner);
			break;
		}
	}
	end(winnerName: unknown) {
		if (this.ended) return;
		this.setEnded();
		this.sendQuizReviews();
		this.saveQuizResults(winnerName);
		// Declare variables here in case we need them for non-rated battles logging.
		let p1score = 0.5;
		const winnerid = toID(winnerName);

		// Check if the battle was rated to update the ladder, return its response, and log the battle.
		if (winnerid === this.p1.id) {
			p1score = 1;
		} else if (winnerid === this.p2.id) {
			p1score = 0;
		}
		Chat.runHandlers('onBattleEnd', this, winnerid, this.players.map(p => p.id));
		if (this.room.rated && !this.options.isBestOfSubBattle) {
			if (!this.raid && this.quizEnabled()) this.saveRankedResult(p1score);
			void this.updateLadder(p1score, winnerid);
		} else if (Config.logchallenges) {
			void this.logBattle(p1score);
		} else if (!this.options.isBestOfSubBattle) {
			this.logData = null;
		}
		this.room.parent?.game?.onBattleWin?.(this.room, winnerid);
		// If the room's replay was hidden, don't let users join after the game is over
		if (this.room.hideReplay) {
			this.room.settings.modjoin = '%';
			this.room.setPrivate('hidden', this.password);
		}
		this.room.update();

		// so it stops showing up in the users' games list
		for (const player of this.players) {
			player.getUser()?.games.delete(this.roomid);
		}

		// If a replay was saved at any point or we were configured to autosavereplays,
		// reupload when the battle is over to overwrite the partial data (and potentially
		// reflect any changes that may have been made to the replay's hidden status).
		if (this.replaySaved || Config.autosavereplays) {
			const options = Config.autosavereplays === 'private' ? undefined : 'silent';
			return this.room.uploadReplay(undefined, undefined, options);
		}
	}
	async updateLadder(p1score: number, winnerid: ID) {
		this.room.rated = 0;
		const winner = Users.get(winnerid);
		if (winner && !winner.registered) {
			this.room.sendUser(winner, '|askreg|' + winner.id);
		}
		const p1 = this.p1.name;
		const p2 = this.p2.name;
		/** stored here because players can rename after the battle, while awaiting updateRating */
		const playerIsBot = this.players.map(player => player.getUser()?.isUserBot);
		const [score, ...ratings] = await Ladders(this.ladder).updateRating(
			p1, p2, p1score, this.room
		);
		for (const [i, rating] of ratings.entries()) {
			if (rating) rating.isBot = !!playerIsBot[i];
		}
		void this.logBattle(score, ...ratings);
		Chat.runHandlers('onBattleRanked', this, winnerid, ratings, [p1, p2].map(toID));
	}
	async logBattle(
		p1score: number, p1rating: LadderRating | null = null, p2rating: LadderRating | null = null,
		p3rating: LadderRating | null = null, p4rating: LadderRating | null = null
	) {
		if (Dex.formats.get(this.format, true).noLog) return;
		const logData = this.logData;
		if (!logData) return;
		this.logData = null; // deallocate to save space
		logData.log = this.room.getLog(-1).split('\n'); // replay log (exact damage)

		// clean up
		for (const rating of [p1rating, p2rating, p3rating, p4rating]) {
			if (rating) {
				delete rating.formatid;
				delete rating.username;
				delete rating.rpsigma;
				delete rating.sigma;
			}
		}

		logData.p1rating = p1rating;
		logData.p2rating = p2rating;
		if (this.playerCap > 2) {
			logData.p3rating = p3rating;
			logData.p4rating = p4rating;
		}
		if (this.replaySaved) logData.replaySaved = this.replaySaved;
		logData.endType = this.endType;
		if (!p1rating) logData.ladderError = true;
		const date = new Date();
		logData.timestamp = `${date}`;
		logData.roomid = this.room.roomid;
		logData.format = this.room.format;

		const logsubfolder = Chat.toTimestamp(date).split(' ')[0];
		const logfolder = logsubfolder.split('-', 2).join('-');
		const tier = Dex.formats.get(this.room.format).id;
		const logpath = `${logfolder}/${tier}/${logsubfolder}/`;

		await Monitor.logPath(logpath).mkdirp();
		await Monitor.logPath(`${logpath}${this.room.getReplayData().id}.log.json`).write(JSON.stringify(logData));
		// console.log(JSON.stringify(logData));
	}
	override onConnect(user: User, connection: Connection | null = null) {
		if (this.ended && this.room.parent?.game?.constructor.name === 'BestOfGame') {
			const parentGame = this.room.parent.game as BestOfGame;
			parentGame.playerTable[user.id]?.updateReadyButton();
		}
		// this handles joining a battle in which a user is a participant,
		// where the user has already identified before attempting to join
		// the battle
		const player = this.playerTable[user.id];
		if (!player) return;
		player.updateChannel(connection || user);
		const request = player.request;
		if (request.request && !this.frozen) {
			let data = `|request|${request.request}`;
			// an open question holds the move they picked, so their client shows it as picked, with Cancel
			const choice = request.choice || player.quiz?.choice;
			if (choice) data += `\n|sentchoice|${choice}`;
			(connection || user).sendTo(this.roomid, data);
		}
		if (!this.started) {
			this.sendInviteForm(connection || user);
		}
		if (!this.frozen) {
			this.raid?.onConnect(player, connection || user);
			this.showOpenQuiz(player, connection || user);
		}
		if (!player.active) this.onJoin(user);
		if (this.waitingFor?.delete(player.id)) this.checkWaiting();
	}
	/** Their open question again, after a refresh or a reconnect. */
	showOpenQuiz(player: RoomBattlePlayer, to: User | Connection) {
		const quiz = player.quiz;
		if (!quiz) return;
		try {
			const left = Math.max(1, Math.ceil((quiz.endAt! - Date.now()) / 1000));
			quiz.badge = this.badgeFor(player, quiz);
			to.sendTo(this.roomid, `|uhtml|quiz${quiz.rqid}|${this.quizCard(player, quiz)}`);
			to.sendTo(this.roomid, `|uhtml|quiztime${quiz.rqid}|${QuizGate.renderTimer(Math.min(left, quiz.total!), quiz.total!)}`);
		} catch (err: any) {
			console.error(`[quizgate] could not show ${quiz.question.id} again: ${err.message}`);
		}
	}
	override onRename(user: User, oldUserid: ID, isJoining: boolean, isForceRenamed: boolean) {
		if (user.id === oldUserid) return;
		if (!this.playerTable) {
			// !! should never happen but somehow still does
			user.games.delete(this.roomid);
			return;
		}
		if (!(oldUserid in this.playerTable)) {
			if (user.id in this.playerTable) {
				// this handles a user renaming themselves into a user in the
				// battle (e.g. by using /nick)
				this.onConnect(user);
			}
			return;
		}
		if (!this.allowRenames) {
			const player = this.playerTable[oldUserid];
			if (player) {
				const message = isForceRenamed ? " lost by having an inappropriate name." : " forfeited by changing their name.";
				this.forfeitPlayer(player, message);
			}
			if (!(user.id in this.playerTable)) {
				user.games.delete(this.roomid);
			}
			return;
		}
		if (!user.named) {
			this.onLeave(user, oldUserid);
			return;
		}
		if (user.id in this.playerTable) return;
		const player = this.playerTable[oldUserid];
		if (player) {
			this.updatePlayer(player, user);
		}
		const options = {
			name: user.name,
			avatar: user.avatar,
		};
		void this.stream.write(`>player ${player.slot} ` + JSON.stringify(options));
	}
	override onJoin(user: User) {
		const player = this.playerTable[user.id];
		if (player && !player.active) {
			player.active = true;
			this.timer.checkActivity();
			this.room.add(`|player|${player.slot}|${user.name}|${user.avatar}|`);
			Chat.runHandlers('onBattleJoin', player.slot, user, this);
		}
	}
	override onLeave(user: User, oldUserid?: ID) {
		const player = this.playerTable[oldUserid || user.id];
		if (player?.active) {
			player.sendRoom(`|request|null`);
			player.active = false;
			this.timer.checkActivity();
			this.room.add(`|player|${player.slot}|`);
		}
	}

	win(user: User) {
		if (!user) {
			this.tie();
			return true;
		}
		const player = this.playerTable[user.id];
		if (!player) return false;
		void this.stream.write(`>forcewin ${player.slot}`);
	}
	tie() {
		void this.stream.write(`>forcetie`);
	}
	tiebreak() {
		void this.stream.write(`>tiebreak`);
	}
	override forfeit(user: User | string, message = '') {
		if (typeof user !== 'string') user = user.id;
		else user = toID(user);

		if (!(user in this.playerTable)) return false;
		return this.forfeitPlayer(this.playerTable[user], message);
	}

	forfeitPlayer(player: RoomBattlePlayer, message = '') {
		if (this.ended || !this.started || player.eliminated) return false;

		player.eliminated = true;
		this.room.add(`|-message|${player.name}${message || ' was made to forfeit.'}`);
		this.endType = 'forfeit';
		if (this.playerCap > 2) {
			player.sendRoom(`|request|null`);
			this.setPlayerUser(player, null);
		}
		void this.stream.write(`>forcelose ${player.slot}`);
		this.raid?.checkAbandoned();
		return true;
	}

	/**
	 * playerOpts should be empty only if importing an inputlog
	 * (so the player isn't recreated)
	 */
	override addPlayer(user: User | string | null, playerOpts?: RoomBattlePlayerOptions | null) {
		const player = super.addPlayer(user);
		if (typeof user === 'string') user = null;
		if (!player) return null;
		const slot = player.slot;
		this[slot] = player;

		if (playerOpts) {
			const options = {
				name: player.name,
				avatar: user ? `${user.avatar}` : playerOpts.avatar || '',
				// Random Team Raid: party teams come from the Doubles Ubers pool (see TeamRaid.makePartyTeam)
				team: playerOpts.team || (toID(this.format) === TeamRaid.RANDOM_FORMAT_ID ? TeamRaid.makePartyTeam() : undefined),
				rating: Math.round(playerOpts.rating || 0),
			};
			void this.stream.write(`>player ${slot} ${JSON.stringify(options)}`);
			player.hasTeam = true;
			if (toID(this.format) === TeamRaid.FORMAT_ID) player.raidTeam = playerOpts.team || '';
		}

		if (user) {
			this.room.auth.set(player.id, Users.PLAYER_SYMBOL);
		}
		if (user?.inRooms.has(this.roomid)) this.onConnect(user);
		return player;
	}

	checkPrivacySettings(options: RoomBattleOptions & Partial<RoomSettings>) {
		let inviteOnly = false;
		const privacySetter = new Set<ID>([]);
		for (const p of options.players) {
			if (p.user) {
				if (p.inviteOnly) {
					inviteOnly = true;
					privacySetter.add(p.user.id);
				} else if (p.hidden) {
					privacySetter.add(p.user.id);
				}
				this.checkForcedUserSettings(p.user);
			}
		}

		if (privacySetter.size) {
			const room = this.room;
			if (this.forcedSettings.privacy) {
				room.setPrivate(false);
				room.settings.modjoin = null;
				room.add(`|raw|<div class="broadcast-blue"><strong>This battle is required to be public due to a player having a name starting with '${this.forcedSettings.privacy}'.</div>`);
			} else if (!options.tour || (room.tour?.allowModjoin)) {
				room.setPrivate('hidden');
				if (inviteOnly) room.settings.modjoin = '%';
				room.privacySetter = privacySetter;
				if (inviteOnly) {
					room.settings.modjoin = '%';
					room.add(`|raw|<div class="broadcast-red"><strong>This battle is invite-only!</strong><br />Users must be invited with <code>/invite</code> (or be staff) to join</div>`);
				}
			}
		}
	}

	checkForcedUserSettings(user: User) {
		this.forcedSettings = {
			modchat: this.forcedSettings.modchat || RoomBattle.battleForcedSetting(user, 'modchat'),
			privacy: !!this.options.rated && (this.forcedSettings.privacy || RoomBattle.battleForcedSetting(user, 'privacy')),
		};
		if (
			this.players.some(p => p.getUser()?.battleSettings.special) ||
			(this.rated && this.forcedSettings.modchat)
		) {
			this.room.settings.modchat = '\u2606';
		}
	}

	static battleForcedSetting(user: User, key: 'modchat' | 'privacy') {
		if (Config.forcedpublicprefixes) {
			for (const prefix of Config.forcedpublicprefixes) {
				Chat.plugins['username-prefixes']?.prefixManager.addPrefix(prefix, 'privacy');
			}
			delete Config.forcedpublicprefixes;
		}
		if (!Config.forcedprefixes) return null;
		for (const { type, prefix } of Config.forcedprefixes) {
			if (user.id.startsWith(toID(prefix)) && type === key) return prefix;
		}
		return null;
	}

	makePlayer(user: User) {
		const num = (this.players.length + 1) as PlayerIndex;
		return new RoomBattlePlayer(user, this, num);
	}

	override setPlayerUser(player: RoomBattlePlayer, user: User | null, playerOpts?: { team?: string }) {
		if (user === null && this.room.auth.get(player.id) === Users.PLAYER_SYMBOL) {
			this.room.auth.set(player.id, '+');
		}
		super.setPlayerUser(player, user);

		player.invite = '';
		const slot = player.slot;
		if (user) {
			player.active = user.inRooms.has(this.roomid);
			player.knownActive = true;
			const options = {
				name: player.name,
				avatar: user.avatar,
				team: playerOpts?.team,
			};
			void this.stream.write(`>player ${slot} ` + JSON.stringify(options));
			if (playerOpts) player.hasTeam = true;

			this.room.add(`|player|${slot}|${player.name}|${user.avatar}|`);
			Chat.runHandlers('onBattleJoin', slot as string, user, this);
		} else {
			player.active = false;
			player.knownActive = false;
			const options = {
				name: '',
			};
			void this.stream.write(`>player ${slot} ` + JSON.stringify(options));

			this.room.add(`|player|${slot}|`);
		}
	}

	start() {
		if (this.gameType === 'multi') {
			this.room.title = `Team ${this.p1.name} vs. Team ${this.p2.name}`;
		} else if (this.raid) {
			this.room.title = `Team Raid: ${this.players.filter(p => !p.isRaidBoss).map(p => p.name).join(', ')}`;
		} else if (this.gameType === 'freeforall') {
			// p1 vs. p2 vs. p3 vs. p4 is too long of a title
			this.room.title = `${this.p1.name} and friends`;
		} else {
			this.room.title = `${this.p1.name} vs. ${this.p2.name}`;
		}
		this.room.send(`|title|${this.room.title}`);
		const suspectTest = Chat.plugins['suspect-tests']?.suspectTests[this.format] ||
			Chat.plugins['suspect-tests']?.suspectTests.suspects[this.format];
		if (suspectTest) {
			const format = Dex.formats.get(this.format);
			this.room.add(
				`|html|<div class="broadcast-blue"><strong>${format.name} is currently suspecting ${suspectTest.suspect}! ` +
				`For information on how to participate check out the <a href="${suspectTest.url}">suspect thread</a>.</strong></div>`
			).update();
		}

		// run onCreateBattleRoom handlers

		if (this.options.inputLog && this.players.every(player => player.hasTeam)) {
			// already started
			this.started = true;
		}
		const delayStart = this.options.delayedStart || !!this.options.inputLog;
		const users = this.players.filter(player => !player.isServerBot).map(player => {
			const user = player.getUser();
			if (!user && !delayStart) {
				throw new Error(`User ${player.id} not found on ${this.roomid} battle creation`);
			}
			return user;
		});
		this.raid?.showFilterCard();
		if (!delayStart) {
			Rooms.global.onCreateBattleRoom(users as User[], this.room, { rated: this.rated });
			this.started = true;
		} else if (delayStart === 'multi' && this.raid) {
			this.room.add(`|uhtml|invites|<div class="broadcast broadcast-blue"><strong>This Team Raid needs a third player</strong><br />Invite someone with the box below or <code>/raid invite [name]</code>, or add a bot with <code>/raid addbot Jim Bot</code> or <code>Crackers</code>. The boss is already here.</div>`);
		} else if (delayStart === 'multi') {
			this.room.add(`|uhtml|invites|<div class="broadcast broadcast-blue"><strong>This is a 4-player challenge battle</strong><br />The players will need to add more players before the battle can start.</div>`);
		}
	}

	invitesFull() {
		return this.players.every(player => player.id || player.invite || player.isServerBot);
	}
	/** true = send to every player; falsy = send to no one */
	sendInviteForm(connection: Connection | User | null | boolean) {
		if (connection === true) {
			for (const player of this.players) this.sendInviteForm(player.getUser());
			return;
		}
		if (!connection) return;

		const playerForms = this.players.map(player => (
			player.isServerBot ? (
				`<form><label>Player ${player.num}: <strong>${player.name}</strong> (bot)</label></form>`
			) : player.id ? (
				`<form><label>Player ${player.num}: <strong>${player.name}</strong></label></form>`
			) : player.invite ? (
				`<form data-submitsend="/msgroom ${this.roomid},/uninvitebattle ${player.invite}"><label>Player ${player.num}: <strong>${player.invite}</strong> (invited) <button type="submit">Uninvite</button></label></form>`
			) : (
				`<form data-submitsend="/msgroom ${this.roomid},/invitebattle {username}, p${player.num}"><label>Player ${player.num}: <input name="username" class="textbox" placeholder="Username" /></label> <button class="button" type="submit">Add Player</button></form>`
			)
		));
		if (this.gameType === 'multi') {
			[playerForms[1], playerForms[2]] = [playerForms[2], playerForms[1]];
			playerForms.splice(2, 0, '&mdash; vs &mdash;');
		}
		const viewer = connection instanceof Users.User ? connection.id : (connection as Connection).user.id;
		if (this.raid && this.playerTable[viewer] && !this.invitesFull()) {
			const cmd = `/msgroom ${this.roomid},/raid`;
			playerForms.push(TeamRaid.renderActiveMenu({
				open: this.raid.inviteOpen.has(viewer), viewer,
				members: this.players.map(player => player.id).filter(Boolean) as ID[],
				invited: this.players.map(player => player.invite).filter(Boolean),
				toggleCmd: `${cmd} active`, refreshCmd: `${cmd} active , refresh`,
				inviteCmd: id => `${cmd} invite ${id}`,
			}));
			const bots = this.players.map(player => player.raidBot).filter(id => id !== null);
			playerForms.push(`<div style="margin:4px 0">Or a teammate bot: ` +
				`${TeamRaid.renderBotButtons(bots, `/msgroom ${this.roomid},`, true)}</div>`);
		}
		connection.sendTo(
			this.room,
			`|uhtmlchange|invites|<div class="broadcast broadcast-blue"><strong>This battle needs more players to start</strong><br /><br />${playerForms.join(``)}</div>`
		);
	}

	override destroy() {
		if (!this.ended) {
			this.setEnded();
			this.room.parent?.game?.onBattleWin?.(this.room, '');
		}
		for (const player of this.players) {
			player.destroy();
		}
		this.playerTable = {};
		this.players = [];
		this.p1 = null!;
		this.p2 = null!;
		this.p3 = null!;
		this.p4 = null!;

		void this.stream.destroy();
		if (this.active) {
			Rooms.global.battleCount += -1;
			this.active = false;
		}

		(this as any).room = null;
		if (this.dataResolvers) {
			for (const [, reject] of this.dataResolvers) {
				// reject the promise, make whatever function called it return undefined
				reject(new Error('Battle was destroyed.'));
			}
		}
	}
	async getTeam(user: User | string) {
		// toID extracts user.id
		const id = toID(user);
		const player = this.playerTable[id];
		if (!player) return;
		return this.getPlayerTeam(player);
	}
	async getPlayerTeam(player: RoomBattlePlayer) {
		void this.stream.write(`>requestteam ${player.slot}`);
		const teamDataPromise = new Promise<string[]>((resolve, reject) => {
			if (!this.dataResolvers) this.dataResolvers = [];
			this.dataResolvers.push([resolve, reject]);
		});
		const resultStrings = await teamDataPromise;
		if (!resultStrings) return;
		const result = Teams.unpack(resultStrings[0]);
		return result;
	}
	override onChatMessage(message: string, user: User) {
		const parts = message.split('\n');
		for (const line of parts) {
			void this.stream.write(`>chat-inputlogonly ${user.getIdentity(this.room)}|${line}`);
		}
	}

	// ---- Pausing, and saving through a restart (see battle-saves) ------------------------------

	/**
	 * Stops every clock, and refuses moves and answers. The players that the server plays stop too, so nothing new gets
	 * to the simulator and the battle stays as it is.
	 */
	pause() {
		if (this.frozen || this.ended) return;
		this.frozen = true;
		this.pausedAt = Date.now();
		this.timer.pause();
		for (const { quiz } of this.players) {
			if (quiz?.timeout) clearTimeout(quiz.timeout);
			if (quiz?.ticker) clearInterval(quiz.ticker);
			if (quiz) quiz.timeout = quiz.ticker = null;
		}
		this.quizBot?.stop();
		this.raid?.pause();
	}
	/** Goes on where pause() stopped it. */
	resume() {
		if (!this.frozen || this.ended) return;
		this.frozen = false;
		this.waitingFor = null;
		for (const player of this.players) {
			const quiz = player.quiz;
			if (!quiz) continue;
			BattleSaves.shiftClock(quiz as Required<QuizGate.PendingQuiz>, this.pausedAt);
			// they've had the pause to think about it too, so it doesn't change any rating
			quiz.moreTime = true;
			this.startQuizClock(player, quiz);
		}
		this.timer.resume();
		this.raid?.resume(this.pausedAt);
		for (const player of this.players) {
			const user = player.getUser();
			if (user?.inRooms.has(this.roomid)) {
				if (player.quizSetup === 'open') this.sendQuizSetup(player);
				this.onConnect(user);
			}
			if (player.isServerBot && player.request.isWait === false) this.askBot(player);
		}
		this.refreshFullPage();
	}
	/** Goes on once everyone it's waiting for is here. */
	checkWaiting() {
		if (this.waitingFor && !this.waitingFor.size) BattleSaves.goOn(this);
	}
	/** The simulator's side of the battle, after everything that was already on its way to it. */
	async getSnapshot(): Promise<BattleSnapshot> {
		const lines = await new Promise<string[]>((resolve, reject) => {
			(this.dataResolvers ||= []).push([resolve, reject]);
			void this.stream.write('>requestsnapshot');
		});
		return JSON.parse(lines[0]);
	}
	/** The server's side of the battle. Only while it's paused. */
	save() {
		const { timer } = this;
		return {
			pausedAt: this.pausedAt,
			started: this.started, turn: this.turn, rqid: this.rqid, requestCount: this.requestCount,
			password: this.password, replaySaved: this.replaySaved, forcedSettings: this.forcedSettings,
			inviteOnlySetter: this.inviteOnlySetter, endType: this.endType,
			timer: {
				requesters: [...timer.timerRequesters], isFirstRequest: timer.isFirstRequest, turn: timer.turn,
				lastDisabledTime: timer.lastDisabledTime, lastDisabledByUser: timer.lastDisabledByUser,
			},
			players: this.players.map(player => ({
				id: player.id, name: player.name, active: player.active, request: player.request,
				wantsTie: player.wantsTie, wantsOpenTeamSheets: player.wantsOpenTeamSheets, eliminated: player.eliminated,
				// no limit is Infinity, which JSON turns into null
				secondsLeft: player.secondsLeft as number | null, turnSecondsLeft: player.turnSecondsLeft as number | null,
				dcSecondsLeft: player.dcSecondsLeft, invite: player.invite, hasTeam: player.hasTeam, raidTeam: player.raidTeam,
				quiz: player.quiz && { ...player.quiz, timeout: null, ticker: null },
				quizAsked: [...player.quizAsked], quizTime: player.quizTime, clock: player.clock, hitPreviews: player.hitPreviews, priorities: player.priorities,
				quizLog: player.quizLog, quizSetup: player.quizSetup,
				mathStart: player.mathStart, mathRankStart: player.mathRankStart?.name || null,
				isRaidBoss: player.isRaidBoss, isQuizBot: player.isQuizBot, raidBot: player.raidBot,
				// their settings are only kept in memory, and their next question depends on them
				settings: player.id ? {
					level: QuizGate.getLevel(player.id), famat: QuizGate.getFamat(player.id), years: QuizGate.getYears(player.id), miss: QuizMiss.getMiss(player.id),
					clock: QuizTime.getClock(player.id), warning: QuizTime.getWarning(player.id),
				} : null,
			})),
			raid: this.raid?.save() || null,
			quizBot: this.quizBot?.save() || null,
		};
	}
	/** Puts back what save() returned, in a new battle. It stays paused until resume(). */
	private load(saved: SavedState) {
		this.frozen = true;
		this.pausedAt = saved.pausedAt;
		this.started = saved.started;
		this.turn = saved.turn;
		this.rqid = saved.rqid;
		this.requestCount = saved.requestCount;
		this.password = saved.password;
		this.replaySaved = saved.replaySaved;
		this.forcedSettings = saved.forcedSettings;
		this.inviteOnlySetter = saved.inviteOnlySetter;
		this.endType = saved.endType;
		const { requesters, ...timer } = saved.timer;
		Object.assign(this.timer, timer);
		for (const id of requesters) this.timer.timerRequesters.add(id);
		for (const [i, player] of this.players.entries()) {
			const { id, active, settings, quizAsked, mathRankStart, secondsLeft, turnSecondsLeft, ...rest } = saved.players[i];
			Object.assign(player, rest);
			player.quizAsked = new Set(quizAsked);
			player.mathRankStart = QuizRanks.RANKS.find(rank => rank.name === mathRankStart) || null;
			player.secondsLeft = secondsLeft ?? Infinity;
			player.turnSecondsLeft = turnSecondsLeft ?? Infinity;
			player.active = player.isServerBot;
			player.knownActive = true;
			if (!id) continue;
			(player.id as ID) = id;
			this.playerTable[id] = player;
			this.playerCount++;
			this.room.auth.set(id, Users.PLAYER_SYMBOL);
			if (!settings) continue;
			QuizGate.setLevel(id, settings.level);
			QuizGate.setFamat(id, settings.famat);
			QuizGate.setYears(id, settings.years);
			QuizMiss.setMiss(id, settings.miss || QuizMiss.DEFAULT_MISS);
			QuizTime.setClock(id, settings.clock);
			QuizTime.setWarning(id, settings.warning);
		}
		if (saved.raid) this.raid = TeamRaid.RaidController.load(this, saved.raid);
		if (saved.quizBot) this.quizBot = QuizBot.QuizBotController.load(this, saved.quizBot);
		// what the bots know about the battle comes from its log. What they say to it was said before the restart.
		for (const botChat of this.botChats()) {
			for (const line of this.room.log.log) {
				botChat.before(line);
				botChat.read(line);
			}
			botChat.flush();
		}
	}

	async getInputLog(): Promise<string[] | void> {
		if (!this.logData) this.logData = {};
		void this.stream.write('>requestlog');
		const logPromise = new Promise<string[]>((resolve, reject) => {
			if (!this.dataResolvers) this.dataResolvers = [];
			this.dataResolvers.push([resolve, reject]);
		});
		const result = await logPromise;
		return result;
	}
}

export class RoomBattleStream extends BattleStream {
	override readonly battle: Battle;
	constructor() {
		super({ keepAlive: true });
		this.battle = null!;
	}

	override _write(chunk: string) {
		const startTime = Date.now();
		if (this.battle && Config.debugsimprocesses && process.send) {
			process.send('DEBUG\n' + this.battle.inputLog.join('\n') + '\n' + chunk);
		}
		try {
			this._writeLines(chunk);
		} catch (err: any) {
			const battle = this.battle;
			Monitor.crashlog(err, 'A battle', {
				chunk,
				inputLog: battle ? '\n' + battle.inputLog.join('\n') : '',
				log: battle ? '\n' + battle.getDebugLog() : '',
			});

			this.push(`update\n|html|<div class="broadcast-red"><b>The battle crashed</b><br />Don't worry, we're working on fixing it.</div>`);
			if (battle) {
				for (const side of battle.sides) {
					if (side?.requestState) {
						this.push(`sideupdate\n${side.id}\n|error|[Invalid choice] The battle crashed`);
					}
				}
			}
			// public crashlogs only have the stack anyways
			this.push(`error\n${err.stack}`);
		}
		if (this.battle) this.battle.sendUpdates();
		const deltaTime = Date.now() - startTime;
		if (deltaTime > 1000) {
			Monitor.slow(`[slow battle] ${deltaTime}ms - ${chunk.replace(/\n/ig, ' | ')}`);
		}
	}
}

/*********************************************************
 * Process manager
 *********************************************************/

export const PM = new ProcessManager.StreamProcessManager('sim', module, () => new RoomBattleStream(), message => {
	if (message.startsWith(`SLOW\n`)) {
		Monitor.slow(message.slice(5));
	}
});

export function start(processCount: ConfigLoader.SubProcessesConfig) {
	PM.spawn(processCount['simulator'] ?? 1);
}

if (!PM.isParentProcess) {
	ConfigLoader.ensureLoaded();
	try {
		require('source-map-support').install();
	} catch {}
	global.Dex = require('../sim/dex').Dex;
	global.Monitor = {
		crashlog(error: Error, source = 'A simulator process', details: AnyObject | null = null) {
			const repr = JSON.stringify([error.name, error.message, source, details]);
			process.send!(`THROW\n@!!@${repr}\n${error.stack ?? error}`);
		},
		slow(text: string) {
			process.send!(`CALLBACK\nSLOW\n${text}`);
		},
	} as typeof Monitor;
	global.__version = { head: '' };
	try {
		const head = execSync('git rev-parse HEAD', {
			stdio: ['ignore', 'pipe', 'ignore'],
		});
		const merge = execSync('git merge-base origin/master HEAD', {
			stdio: ['ignore', 'pipe', 'ignore'],
		});
		global.__version.head = `${head}`.trim();
		const origin = `${merge}`.trim();
		if (origin !== global.__version.head) global.__version.origin = origin;
	} catch {}

	if (Config.crashguard) {
		// graceful crash - allow current battles to finish before restarting
		process.on('uncaughtException', err => {
			Monitor.crashlog(err, 'A simulator process');
		});
		process.on('unhandledRejection', err => {
			Monitor.crashlog(err as any || {}, 'A simulator process Promise');
		});
	}

	// oxlint-disable-next-line no-eval
	PM.startRepl(cmd => eval(cmd));
}
