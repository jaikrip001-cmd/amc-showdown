/**
 * Names with a banned word (`/filter add namefilter, word`): nobody can take one, and one that somebody already played
 * under is left out of the rank lists, the ladders and /rating. Its answers and results are kept.
 *
 * The words themselves are only in config/chat-plugins/chat-filter.json, which isn't in git. Don't write one here: it
 * may be somebody's real name.
 */

/** digits that stand in for a letter; a 1 can be an i or an l */
const LOOKALIKES: Record<string, string> = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };

/** The ways to read a name: as typed, and then with no spaces or symbols, no digits, and digits read as letters. */
function readings(name: string) {
	// NFKD splits an accent from its letter, and toID then drops it
	const id: string = toID(name.normalize('NFKD'));
	const letters = id.replace(/[034578]/g, digit => LOOKALIKES[digit]);
	return new Set([name, id, id.replace(/[0-9]+/g, ''), letters.replace(/1/g, 'i'), letters.replace(/1/g, 'l')]);
}
/** Does this name have a word from the namefilter list? One an admin let through with /noforcerename add doesn't count. */
export function isBanned(name: string): boolean {
	const words = Chat.filterWords['namefilter'];
	if (!words?.length || Punishments.namefilterwhitelist.has(toID(name))) return false;
	const all = [...readings(name)];
	return words.some(({ regex }) => all.some(reading => regex.test(reading)));
}
