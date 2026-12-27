/**
 * Battles that survive a restart.
 *
 * `sudo systemctl restart` sends SIGTERM. Every battle is then paused and written to logs/saved-battles.jsonl, and the
 * next start brings them back: the simulator plays the input log again (sim/battle-snapshot), and the server's side
 * (requests, the open question, clocks, raid round, bots, chat) is put back from the file (RoomBattle.save and load).
 *
 * A battle that's back stays paused until its players are there too, or for WAIT_MS at most. No clocks run until then.
 *
 * A battle that can't come back is dropped, and its players are told when they log in. That happens to
 * - best-of-3 sets and tournament battles, which are part of something bigger that isn't saved;
 * - battles that an update made go differently, such as one that changes a move they used;
 * - all of them if the server was down for longer than MAX_DOWN_MS, or stopped while bringing them back. The file is
 *   moved out of the way before it's read, so a save that breaks the server only does it once.
 *
 * Nothing is saved when the server is killed the hard way (kill -9, a crash, a power cut).
 */
import { ProcessManager, Utils, type Streams } from '../lib';
import type { BattleSnapshot } from '../sim/battle-snapshot';
import { PM, RESUME_MIN_SECONDS, type RoomBattle, type RoomBattleOptions, type SavedState } from './room-battle';
import type { GameRoom, RoomSettings } from './rooms';

const FILE = 'saved-battles.jsonl';
const LOADING_FILE = 'saved-battles.loading.jsonl';
const FAILED_FILE = 'saved-battles.failed.jsonl';
const VERSION = 1;

/** how long a battle that's back waits for its players */
export const WAIT_MS = 2 * 60 * 1000;
/** after this long, nobody is waiting for their battle anymore */
export const MAX_DOWN_MS = 30 * 60 * 1000;
/** how long the simulator gets for one battle, and how long stopping may take in all (systemd gives up after 90 seconds) */
const SIM_MS = 15 * 1000;
const SHUTDOWN_MS = 30 * 1000;
/** for the last messages to reach the players */
const FLUSH_MS = 300;

interface BattleName {
	roomid: RoomID;
	title: string;
	players: ID[];
}
interface SavedBattle extends BattleName {
	options: Pick<RoomBattleOptions, 'format' | 'challengeType' | 'allowRenames' | 'rated' | 'ratedMessage'>;
	log: string[];
	room: {
		settings: Pick<RoomSettings, 'isPrivate' | 'modchat' | 'modjoin' | 'slowchat' | 'creationTime'>,
		auth: [ID, GroupSymbol | ''][], privacySetter: ID[] | null, rated: number, hideReplay: boolean, modchatUser: string,
	};
	snapshot: BattleSnapshot;
	state: SavedState;
}
interface LostBattle extends BattleName {
	/** why it can't come back, to finish "Your battle couldn't be brought back: " */
	lost: string;
}
interface Header {
	version: number;
	savedAt: number;
}

const BROKEN = `something in it couldn't be read.`;

/** Moves an open question's clock past a pause. There are always a few seconds left, to find the question again. */
export function shiftClock(clock: { startAt: number, endAt: number }, pausedAt: number) {
	const now = Date.now();
	const total = clock.endAt - clock.startAt;
	const left = Math.min(Math.max(clock.endAt - pausedAt, RESUME_MIN_SECONDS * 1000), total);
	clock.endAt = now + left;
	clock.startAt = clock.endAt - total;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
	let timer: NodeJS.Timeout;
	return Promise.race([
		promise,
		new Promise<never>((resolve, reject) => {
			timer = setTimeout(() => reject(new Error(`No answer from the simulator`)), ms);
		}),
	]).finally(() => clearTimeout(timer));
}

// ---- saving ------------------------------------------------------------------------------

function nameOf(room: GameRoom): BattleName {
	return { roomid: room.roomid, title: room.title, players: room.battle!.players.map(p => p.id as ID).filter(Boolean) };
}

async function saveBattle(room: GameRoom): Promise<SavedBattle | LostBattle | null> {
	const battle = room.battle!;
	const name = nameOf(room);
	if (!name.players.length) return null;
	if (room.parent?.bestOf) return { ...name, lost: `best-of sets can't be saved.` };
	if (room.tour) return { ...name, lost: `tournament battles can't be saved.` };
	try {
		const snapshot = await withTimeout(battle.getSnapshot(), SIM_MS);
		// its last turn was already on the way
		if (battle.ended) return null;
		const { format, challengeType, allowRenames, rated, ratedMessage } = battle.options;
		const { isPrivate, modchat, modjoin, slowchat, creationTime } = room.settings;
		const saved: SavedBattle = {
			...nameOf(room), options: { format, challengeType, allowRenames, rated, ratedMessage }, log: room.log.log,
			room: {
				settings: { isPrivate, modchat, modjoin, slowchat, creationTime }, auth: [...room.auth],
				privacySetter: room.privacySetter ? [...room.privacySetter] : null,
				rated: room.rated, hideReplay: room.hideReplay, modchatUser: room.modchatUser,
			},
			snapshot, state: battle.save(),
		};
		// a copy as it is now, and a check that it can be written at all
		return JSON.parse(JSON.stringify(saved));
	} catch (err: any) {
		Monitor.crashlog(err, `Saving ${room.roomid}`);
		return { ...name, lost: `it couldn't be saved.` };
	}
}

/** Pauses every battle and writes them all down. They stay paused, so what's saved stays true. Returns how many it saved. */
export async function saveAll(): Promise<number> {
	const rooms = [...Rooms.rooms.values()].filter(room => room.battle && !room.battle.ended) as GameRoom[];
	for (const room of rooms) room.battle!.pause();
	const entries = (await Promise.all(rooms.map(saveBattle))).filter(entry => entry !== null);
	if (!entries.length) {
		Monitor.logPath(FILE).unlinkIfExistsSync();
		return 0;
	}
	const header: Header = { version: VERSION, savedAt: Date.now() };
	Monitor.logPath(FILE).safeWriteSync([header, ...entries].map(line => JSON.stringify(line)).join('\n') + '\n');
	return entries.filter(entry => !('lost' in entry)).length;
}

let stopping = false;
async function shutdown(signal: string) {
	// a second Ctrl+C is somebody who doesn't want to wait
	if (stopping) return signal === 'SIGINT' && process.exit(1);
	stopping = true;
	setTimeout(() => process.exit(1), SHUTDOWN_MS);
	try {
		Rooms.global.lockdown = true;
		for (const room of Rooms.rooms.values()) {
			if (!room.battle || room.battle.ended) continue;
			room.send(`|raw|<div class="broadcast-blue"><strong>The server is restarting.</strong><br />` +
				`This battle is being saved. Reconnect in a minute to go on where you left off.</div>`);
		}
		const count = await saveAll();
		if (count) console.log(`Saved ${count} battle${count === 1 ? '' : 's'} for the next start.`);
		await new Promise(resolve => { setTimeout(resolve, FLUSH_MS); });
	} catch (err: any) {
		Monitor.crashlog(err, 'Saving the battles before a restart');
	}
	// they stop by themselves too, but not one that hangs
	for (const manager of ProcessManager.processManagers) {
		for (const child of manager.processes) child.getProcess().kill('SIGKILL');
	}
	process.exit(0);
}
export function listenForShutdown() {
	for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => void shutdown(signal));
}

// ---- restoring ---------------------------------------------------------------------------

/** What to tell players when they log in, about battles that didn't come back. */
const news = new Map<ID, string[]>();

export function tellNews(user: User) {
	const messages = news.get(user.id);
	if (!messages) return;
	news.delete(user.id);
	user.popup(messages.join('\n\n'));
}
function drop(battle: BattleName, why: string) {
	const text = `The server restarted, and your battle "${battle.title}" couldn't be brought back: ${why}\n` +
		`It doesn't count as a win or a loss for anyone.`;
	for (const id of battle.players) {
		news.set(id, [...news.get(id) || [], text]);
		const user = Users.getExact(id);
		if (user) tellNews(user);
	}
}

/** Has the simulator play a saved battle again. Throws if it doesn't end up the same. */
async function replay(snapshot: BattleSnapshot): Promise<Streams.ObjectReadWriteStream<string>> {
	const stream = PM.createStream();
	try {
		void stream.write(`>restore ${JSON.stringify(snapshot)}`);
		const answer = await withTimeout(stream.read(), SIM_MS);
		if (!answer?.startsWith('requesteddata\n')) throw new Error(`Unexpected answer from the simulator`);
		const problem = answer.slice('requesteddata\n'.length);
		if (problem) throw new Error(problem);
		return stream;
	} catch (err) {
		void stream.destroy();
		throw err;
	}
}

async function restoreBattle(saved: SavedBattle) {
	const { roomid, title, options, state } = saved;
	if (Rooms.rooms.has(roomid)) throw new Error(`There's already a ${roomid}`);
	if (!Dex.formats.get(options.format).exists) throw new Error(`There's no format ${options.format} anymore`);
	// before there's a room, so nobody gets to see a battle that doesn't work
	const stream = await replay(saved.snapshot);
	let room: GameRoom | null = null;
	try {
		const battleOptions = { ...options, players: [], saved: { state, stream } };
		// its real title can have commas, which rooms aren't created with
		room = Rooms.createGameRoom(roomid, roomid, { ...battleOptions, ...saved.room.settings, isPersonal: true });
		room.title = room.settings.title = title;
		room.log.log = saved.log;
		for (const [id, symbol] of saved.room.auth) if (symbol) room.auth.set(id, symbol);
		room.game = new Rooms.RoomBattle(room, battleOptions);
		Object.assign(room.settings, saved.room.settings);
		room.privacySetter = saved.room.privacySetter && new Set(saved.room.privacySetter);
		room.rated = saved.room.rated;
		room.hideReplay = saved.room.hideReplay;
		room.modchatUser = saved.room.modchatUser;
	} catch (err) {
		try {
			room?.destroy();
		} catch {}
		Rooms.rooms.delete(roomid);
		void stream.destroy();
		throw err;
	}
	const num = Number(roomid.split('-')[2]);
	if (num > Rooms.global.lastBattle) Rooms.global.lastBattle = num;
	waitForPlayers(room.battle!);
}

const CARD = 'restarted';
/** Leaves a battle paused until the players who were there before the restart are back. */
function waitForPlayers(battle: RoomBattle) {
	const { room } = battle;
	const people = battle.players.filter(player => player.id && !player.isServerBot);
	const were = new Set(battle.options.saved!.state.players.filter(player => player.active).map(player => player.id));
	const awaited = people.filter(player => were.has(player.id));
	const players = awaited.length ? awaited : people;
	battle.waitingFor = new Set(players.map(player => player.id as ID));
	// an older one is from another restart
	room.log.log = room.log.log.filter(line => !line.startsWith(`|uhtml|${CARD}|`));
	room.add(`|uhtml|${CARD}|<div class="broadcast-blue"><strong>The server restarted, and this battle is back.</strong><br />` +
		`It goes on once ${Utils.escapeHTML(players.map(player => player.name).join(', '))} ${players.length === 1 ? 'is' : 'are'} here, ` +
		`or after ${WAIT_MS / 60000} minutes. No clocks run until then.</div>`).update();
	setTimeout(() => {
		if (battle.waitingFor) goOn(battle);
	}, WAIT_MS);
	for (const player of people) {
		const user = player.getUser();
		if (user) Rooms.global.rejoinGames(user);
	}
}
/** Everyone is here, or it has waited long enough. */
export function goOn(battle: RoomBattle) {
	if (battle.ended || !battle.room) return;
	battle.waitingFor = null;
	battle.room.uhtmlchange(CARD, `<div class="broadcast-blue">The server restarted here. The battle goes on where it was.</div>`);
	battle.room.update();
	battle.resume();
}

function parseSaves(text: string): { header: Header | null, battles: (SavedBattle | LostBattle)[] } {
	const [first, ...lines] = text.split('\n').filter(line => line.trim()).map(line => {
		try {
			return JSON.parse(line);
		} catch {
			return null;
		}
	});
	const battles = lines.filter(battle => typeof battle?.roomid === 'string' && Array.isArray(battle.players));
	if (battles.length < lines.length) Monitor.warn(`${lines.length - battles.length} saved battles couldn't be read`);
	return { header: first?.savedAt ? first : null, battles };
}

/** Brings back the battles from before the restart. It never throws: a battle that doesn't work is dropped. */
export async function loadAll(): Promise<number> {
	let count = 0;
	try {
		const loading = Monitor.logPath(LOADING_FILE);
		const unfinished = loading.readIfExistsSync();
		if (unfinished) {
			// the last start stopped in the middle of this, maybe because of one of them
			loading.renameSync(Monitor.logPath(FAILED_FILE).path);
			for (const battle of parseSaves(unfinished).battles) drop(battle, `the server stopped again while it was coming back.`);
		}
		const text = Monitor.logPath(FILE).readIfExistsSync();
		if (!text) return 0;
		Monitor.logPath(FILE).renameSync(loading.path);
		const { header, battles } = parseSaves(text);
		const tooLate = !header || Date.now() - header.savedAt > MAX_DOWN_MS;
		for (const battle of battles) {
			if ('lost' in battle) {
				drop(battle, battle.lost);
			} else if (tooLate) {
				drop(battle, `the server was down for too long.`);
			} else if (header.version !== VERSION) {
				drop(battle, `an update changed how battles are saved.`);
			} else {
				try {
					await restoreBattle(battle);
					count++;
				} catch (err: any) {
					Monitor.warn(`Couldn't bring back ${battle.roomid}: ${err.stack || err}`);
					drop(battle, err.message?.includes('went differently') ? `an update changed something that happened in it.` : BROKEN);
				}
			}
		}
		loading.unlinkIfExistsSync();
		Monitor.notice(`Brought back ${count} of ${battles.length} battles`);
	} catch (err: any) {
		Monitor.crashlog(err, 'Bringing back the saved battles');
	}
	return count;
}
