/**
 * Team Raid lobby commands: /raid new [division], /raid join [host], /raid leave, /raid cancel, /raid divisions.
 * Three players gather in a chat room; when the third joins, the raid battle (3 players vs. a boss bot) starts.
 * See server/team-raid.ts for how the battle itself works.
 */
import * as TeamRaid from '../team-raid';

function updateCard(lobby: TeamRaid.RaidLobby, closed = '') {
	const room = Rooms.get(lobby.roomid);
	if (!room) return;
	room.add(`|uhtmlchange|teamraid-${lobby.host}|${TeamRaid.renderLobby(lobby, closed)}`).update();
}

export const commands: Chat.ChatCommands = {
	teamraid: 'raid',
	raid: {
		''(target, room, user) {
			this.parse('/help raid');
		},
		new: 'create',
		create(target, room, user) {
			room = this.requireRoom();
			if (room.battle) throw new Chat.ErrorMessage(`Start a raid from a chat room (like the lobby), not a battle.`);
			this.checkChat();
			if (TeamRaid.findLobby(user.id)) throw new Chat.ErrorMessage(`You're already in a raid lobby. Use /raid leave first.`);
			let division = TeamRaid.getDivision(user.id);
			if (target.trim()) try {
				const parsed = TeamRaid.parseDivision(target);
				if (parsed === null) {
					throw new Chat.ErrorMessage(`Unknown division "${target}". Choose from: ${TeamRaid.divisions().join(', ')} (or leave it blank for all).`);
				}
				division = parsed;
			} catch (err: any) {
				if (err instanceof Chat.ErrorMessage) throw err;
				throw new Chat.ErrorMessage(`FAMAT Team data is missing on this server (data/famat/team.idx). Tell the host.`);
			}
			const lobby: TeamRaid.RaidLobby = { host: user.id, roomid: room.roomid, division, members: [user.id] };
			TeamRaid.lobbies.set(user.id, lobby);
			room.add(`|uhtml|teamraid-${user.id}|${TeamRaid.renderLobby(lobby)}`).update();
		},
		join(target, room, user) {
			const host = toID(target);
			const lobby = TeamRaid.lobbies.get(host);
			if (!lobby) throw new Chat.ErrorMessage(`That raid isn't open anymore.`);
			if (lobby.members.includes(user.id)) throw new Chat.ErrorMessage(`You're already in this raid.`);
			if (TeamRaid.findLobby(user.id)) {
				throw new Chat.ErrorMessage(`You're already in another raid lobby. Use /raid leave first.`);
			}
			if (lobby.members.length >= 3) throw new Chat.ErrorMessage(`This raid is full.`);
			lobby.members.push(user.id);
			if (lobby.members.length < 3) return updateCard(lobby);
			const error = TeamRaid.startRaid(lobby);
			if (error) {
				lobby.members.pop();
				updateCard(lobby);
				throw new Chat.ErrorMessage(`Couldn't start the raid: ${error}`);
			}
			updateCard(lobby, `started!`);
		},
		leave(target, room, user) {
			const lobby = TeamRaid.findLobby(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not in a raid lobby.`);
			if (lobby.host === user.id) return this.parse('/raid cancel');
			lobby.members = lobby.members.filter(id => id !== user.id);
			updateCard(lobby);
			this.sendReply(`You left the raid.`);
		},
		cancel(target, room, user) {
			const lobby = TeamRaid.lobbies.get(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not hosting a raid lobby.`);
			TeamRaid.lobbies.delete(user.id);
			updateCard(lobby, `cancelled.`);
		},
		division(target, room, user) {
			if (!target.trim()) {
				const current = TeamRaid.getDivision(user.id);
				return this.sendReply(`Your raids use ${current ? `${current} Team questions` : `Team questions from every division`}. ` +
					`Change it with /raid division [name] (or "any").`);
			}
			let division: string | null;
			try {
				division = TeamRaid.parseDivision(target);
			} catch {
				throw new Chat.ErrorMessage(`FAMAT Team data is missing on this server (data/famat/team.idx).`);
			}
			if (division === null) {
				throw new Chat.ErrorMessage(`Unknown division "${target}". Choose from: ${TeamRaid.divisions().join(', ')}, or "any".`);
			}
			TeamRaid.setDivision(user.id, division);
			this.sendReply(`Raids you start (lobby or challenge) will use ${division || 'every division'}. It applies to the next raid.`);
		},
		divisions(target, room, user) {
			let list: string[];
			try {
				list = TeamRaid.divisions().map(d => `${d} (${TeamRaid.questionCount(d)})`);
			} catch {
				throw new Chat.ErrorMessage(`FAMAT Team data is missing on this server (data/famat/team.idx).`);
			}
			this.sendReply(`FAMAT Team questions usable in raids: ${list.join(', ') || 'none'}`);
		},
		reload(target, room, user) {
			this.checkCan('lockdown');
			TeamRaid.reloadBank();
			this.sendReply(`Reloaded the FAMAT Team question bank.`);
		},
	},
	raidhelp: [
		`/raid new [division] - Open a random-teams Team Raid lobby in this room (3 players vs. a raid boss). ` +
		`Division is optional, e.g. "Algebra II".`,
		`/raid join [host] - Join a raid lobby (or click Join). The battle starts when the third player joins.`,
		`/raid leave - Leave the lobby you're in. /raid cancel - Close the lobby you're hosting.`,
		`/raid division [name|any] - Choose the FAMAT division for raids you start (also for challenge battles you start).`,
		`/raid divisions - List the divisions that have FAMAT Team questions.`,
		`Random teams: /raid new. Your own teams (Doubles Ubers rules, 3 Pok&eacute;mon): challenge a player in ` +
		`[Gen 9] AMC Team Raid, then /addplayer the third player as p3. The boss (p4) is always a random bot.`,
		`In the battle: each player answers their part (A, B or C) of a FAMAT Team question to land their move; ` +
		`if the question has a part D, everyone gets 15 seconds for Team Meteor (1/2/3 right: 1.25x/1.5x/3x damage that turn).`,
	],
};
