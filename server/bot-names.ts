/**
 * Names players can't take, because the server uses them itself.
 *
 * The bots (Mr. Commuting, Jim Bot, Crackers and Mewtwo, the raid boss) aren't users, so to the rest of the server
 * their names look free. A player who logged in as "Mr. Commuting" looked just like him in the lobby and in battles,
 * and Challenge on that player's name started a battle with the bot instead. The names of the client's challenge
 * windows (see quiz-modes and team-picker) aren't users either.
 */
import { BOSS_NICKNAME } from '../sim/raid-boss-ai';
import * as QuizBot from './quiz-bot';
import * as QuizModes from './quiz-modes';
import * as RaidBots from './raid-bots';
import * as TeamPicker from './team-picker';
import * as TeamRaid from './team-raid';

let reserved: Set<string> | null = null;

/** Is this userid the name of a bot, or of anything else the server plays or answers for? */
export function isReserved(userid: string): boolean {
	// built on first use: toID isn't a global yet when this file loads
	reserved ||= new Set([
		QuizBot.BOT_NAME, TeamRaid.BOSS_NAME, BOSS_NICKNAME, TeamPicker.SEARCH_NAME,
		...RaidBots.BOT_IDS.map(id => RaidBots.RAID_BOTS[id].name),
		...[QuizBot.BOT_NAME, TeamPicker.SEARCH_NAME].flatMap(name => (
			QuizModes.MODE_IDS.map(mode => QuizModes.windowName(name, mode))
		)),
	].map(toID));
	return reserved.has(userid);
}
