/**
 * The client's own team window, opened by the server.
 *
 * Only the client knows a player's saved teams, and it only offers them in its own windows. So the server sends the player
 * a challenge from a name that isn't a real user: the client shows its usual team menu for that format, and the accept
 * button sends the team, then "/accept <that name>". Team Raid lobbies have their own (see TeamRaid.openTeamPicker).
 * This one is for searches: the "Find an opponent" button on the /amchome card, with chosen teams.
 *
 * On 1v1 Battle, where you pick the format too, that button opens the client's "Challenge ...?" window instead, which has both
 * menus. It's addressed to SEARCH_NAME, which isn't a user either: challenging them searches (see /challenge).
 */
export const PICKER_NAME = 'Team Picker';
export const PICKER_ID = 'teampicker';
export const SEARCH_NAME = 'an opponent';
export const SEARCH_ID = 'anopponent';

/** userid -> the format they're picking a team for, while the window is open */
const picking = new Map<ID, ID>();

/** Show a challenge from `from` in the user's client. '' closes it. */
export function sendWindow(user: User, from: string, challenge: string) {
	user.send(`|pm| ${from}|${user.getIdentity()}|/challenge${challenge}`);
}

export function openForSearch(user: User, format: Format) {
	picking.set(user.id, format.id);
	const message = `Pick your team to find an opponent in ${format.name}.`;
	sendWindow(user, PICKER_NAME, ` ${format.id}|${format.id}|${message}|Find an opponent|Not now`);
}
/** Close the window and forget it. Returns the format it was open for, if it was. */
export function close(user: User): ID | null {
	const formatid = picking.get(user.id);
	if (!formatid) return null;
	picking.delete(user.id);
	sendWindow(user, PICKER_NAME, '');
	return formatid;
}
export function isOpen(userid: ID) {
	return picking.has(userid);
}
