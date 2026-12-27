/**
 * Team Raid lobby commands: /raid new [division], /raid join [host], /raid leave, /raid cancel, /raid divisions.
 * Three players gather in a chat room; when the third joins, the raid battle (3 players vs. a boss bot) starts.
 * Teammate bots (/raid addbot, /raid solo) can take the seats of missing players.
 * See server/team-raid.ts for how the battle itself works.
 */
import * as RaidBots from '../raid-bots';
import * as TeamRaid from '../team-raid';

/** The division/competition/year in effect where the user is: their raid battle, their lobby, or their own setting. */
function currentFilter(room: Room | null, user: User) {
	const raid = room?.battle?.raid;
	if (raid && room!.battle!.playerTable[user.id]) return { division: raid.division, test: raid.test, year: raid.year };
	const lobby = TeamRaid.lobbies.get(user.id);
	if (lobby) return { division: lobby.division, test: lobby.test, year: lobby.year || 0 };
	return { division: TeamRaid.getDivision(user.id), test: TeamRaid.getTest(user.id), year: TeamRaid.getYear(user.id) };
}
/** In a raid battle only the host picks the questions, so everyone works from the same set. */
function checkHost(room: Room | null, user: User) {
	const raid = room?.battle?.raid;
	if (raid && room!.battle!.playerTable[user.id] && !raid.canChangeFilter(user.id)) {
		throw new Chat.ErrorMessage(`Only ${raid.hostName()}, the raid host, can change the question set ` +
			`(now ${TeamRaid.filterName(raid.division, raid.test, raid.year)}).`);
	}
}
/** Save the new division/competition/year and apply it to the user's raid battle or the lobby they host. */
function applyFilter(
	context: Chat.CommandContext, room: Room | null, user: User, division: string, test: string, year: number
) {
	const battle = room?.battle;
	const name = TeamRaid.setName(division, test, year);
	TeamRaid.setDivision(user.id, division);
	TeamRaid.setTest(user.id, test);
	TeamRaid.setYear(user.id, year);
	if (battle?.raid && battle.playerTable[user.id] && !battle.playerTable[user.id].isRaidBoss) {
		battle.raid.setFilter(division, test, year);
		return context.sendReply(`This raid now uses ${name} questions for everyone (from the next round).`);
	}
	const lobby = TeamRaid.lobbies.get(user.id);
	if (lobby) {
		lobby.division = division;
		lobby.test = test;
		lobby.year = year;
		TeamRaid.updateLobbyCard(lobby);
		return context.sendReply(`Your raid will use ${name} questions for everyone.`);
	}
	context.sendReply(`Raids you start will use ${name} questions.`);
}
/** A competition or year with nothing left in the new choice goes back to "any". */
function fitFilter(division: string, test: string, year: number, keep = false) {
	return TeamRaid.fitFilter(division, test, year, keep);
}

/** The chat room a lobby opened from here lives in: this room, or the main lobby from a battle, PM or nowhere. */
function lobbyRoom(room: Room | null) {
	if (room && !room.battle && room.type === 'chat') return room;
	return Rooms.get('lobby') || null;
}
/** Open a raid lobby for this user (with their saved question set) and post its card. */
function openLobby(user: User, room: Room) {
	let division = TeamRaid.getDivision(user.id);
	let test = TeamRaid.getTest(user.id);
	let year = TeamRaid.getYear(user.id);
	try {
		({ division, test, year } = fitFilter(division, test, year, true));
	} catch {}
	const lobby: TeamRaid.RaidLobby = {
		host: user.id, roomid: room.roomid, division, test, year, members: [user.id],
		teams: TeamRaid.getTeamMode(user.id), mode: TeamRaid.getGameMode(user.id),
	};
	TeamRaid.lobbies.set(user.id, lobby);
	if (!user.inRooms.has(room.roomid)) void user.tryJoinRoom(room.roomid, user.connections[0]);
	room.add(`|uhtml|teamraid-${user.id}|${TeamRaid.renderLobby(lobby)}`).update();
	TeamRaid.sendLobbyCard(lobby, user.id);
	if (lobby.teams === 'chosen') TeamRaid.openTeamPicker(lobby, user.id);
	return lobby;
}
/** The host adds a teammate bot to their lobby, which starts the raid if that fills it. Returns what's wrong, if anything. */
function addBotToLobby(lobby: TeamRaid.RaidLobby, id: RaidBots.RaidBotId): string | null {
	const { name } = RaidBots.RAID_BOTS[id];
	if (lobby.bots?.includes(id)) return `${name} is already in your raid.`;
	if (TeamRaid.partySize(lobby) >= 3) return `Your raid is full.`;
	(lobby.bots ||= []).push(id);
	const error = TeamRaid.startIfReady(lobby);
	if (!error) return null;
	lobby.bots = lobby.bots.filter(bot => bot !== id);
	TeamRaid.updateLobbyCard(lobby);
	return `Couldn't start the raid: ${error}`;
}
/** PM each name a Join button for the lobby. Returns what to tell the inviter, one line per name. */
function inviteToLobby(lobby: TeamRaid.RaidLobby, user: User, names: string[]) {
	const out: string[] = [];
	for (const name of names) {
		const targetUser = Users.get(name);
		const bot = targetUser?.connected ? null : RaidBots.parseBot(name);
		if (bot) {
			if (user.id !== lobby.host) {
				out.push(`Only the raid host can add ${RaidBots.RAID_BOTS[bot].name}.`);
				continue;
			}
			out.push(addBotToLobby(lobby, bot) || `${RaidBots.RAID_BOTS[bot].name} joined your raid.`);
			// the last seat: the raid has started
			if (TeamRaid.lobbies.get(lobby.host) !== lobby) return out;
		} else if (!targetUser?.connected) {
			out.push(`${name} is not online.`);
		} else if (targetUser.id === user.id) {
			out.push(`You're already in your raid.`);
		} else if (lobby.members.includes(targetUser.id)) {
			out.push(`${targetUser.name} is already in your raid.`);
		} else if (TeamRaid.partySize(lobby) >= 3) {
			out.push(`Your raid is full.`);
		} else if (targetUser.settings.blockChallenges && !user.can('bypassblocks', targetUser)) {
			Chat.maybeNotifyBlocked('challenge', targetUser, user);
			out.push(`${targetUser.name} is not accepting challenges right now.`);
		} else {
			if (!lobby.invited) lobby.invited = [];
			if (!lobby.invited.includes(targetUser.id)) lobby.invited.push(targetUser.id);
			Chat.PrivateMessages.send(`/raw ${TeamRaid.renderInvite(lobby, user.name)}`, user, targetUser);
			out.push(`Invited ${targetUser.name}: they got a PM with a Join button.`);
		}
	}
	TeamRaid.updateLobbyCard(lobby);
	return out;
}
function nameList(target: string) {
	return target.split(/[,;]/).map(n => n.trim()).filter(Boolean).slice(0, 4);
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
			// "/raid new alice, bob": open it and invite them in one go
			if (target.includes(',') || RaidBots.parseBot(target) || (target.trim() && Users.get(target.trim()) && !TeamRaid.parseDivisionSafe(target))) {
				return this.parse(`/raid with ${target}`);
			}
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
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts). Tell the host.`);
			}
			let test = TeamRaid.getTest(user.id);
			let year = TeamRaid.getYear(user.id);
			try {
				({ test, year } = fitFilter(division, test, year, true));
			} catch {}
			const lobby: TeamRaid.RaidLobby = {
				host: user.id, roomid: room.roomid, division, test, year, members: [user.id],
				teams: TeamRaid.getTeamMode(user.id), mode: TeamRaid.getGameMode(user.id),
			};
			TeamRaid.lobbies.set(user.id, lobby);
			room.add(`|uhtml|teamraid-${user.id}|${TeamRaid.renderLobby(lobby)}`).update();
			TeamRaid.sendLobbyCard(lobby, user.id);
			if (lobby.teams === 'chosen') TeamRaid.openTeamPicker(lobby, user.id);
		},
		party: 'with',
		with(target, room, user) {
			const names = nameList(target);
			if (!names.length) throw new Chat.ErrorMessage(`Usage: /raid with [name], [name] - start a raid and invite them both.`);
			let lobby = TeamRaid.findLobby(user.id);
			if (lobby && lobby.host !== user.id) {
				throw new Chat.ErrorMessage(`You're in someone else's raid lobby. /raid leave first.`);
			}
			if (!lobby) {
				const home = lobbyRoom(room);
				if (!home) throw new Chat.ErrorMessage(`Use this in a chat room.`);
				lobby = openLobby(user, home);
			}
			for (const line of inviteToLobby(lobby, user, names)) this.sendReply(line);
		},
		join(target, room, user) {
			const host = toID(target);
			const lobby = TeamRaid.lobbies.get(host);
			if (!lobby) throw new Chat.ErrorMessage(`That raid isn't open anymore.`);
			if (lobby.members.includes(user.id)) throw new Chat.ErrorMessage(`You're already in this raid.`);
			if (TeamRaid.findLobby(user.id)) {
				throw new Chat.ErrorMessage(`You're already in another raid lobby. Use /raid leave first.`);
			}
			if (TeamRaid.partySize(lobby) >= 3) throw new Chat.ErrorMessage(`This raid is full.`);
			lobby.members.push(user.id);
			lobby.invited = lobby.invited?.filter(id => id !== user.id);
			// clicked Join in a PM: bring them to the lobby so they see the card
			const lobbyHome = Rooms.get(lobby.roomid);
			if (lobbyHome && !user.inRooms.has(lobbyHome.roomid) && TeamRaid.partySize(lobby) < 3) {
				void user.tryJoinRoom(lobbyHome.roomid, this.connection);
			}
			const hostUser = Users.get(lobby.host);
			if (hostUser && TeamRaid.partySize(lobby) < 3) {
				hostUser.popup(`${user.name} joined your Team Raid (${TeamRaid.partySize(lobby)}/3).`);
			}
			if (lobby.teams === 'chosen') {
				TeamRaid.updateLobbyCard(lobby);
				return TeamRaid.openTeamPicker(lobby, user.id);
			}
			if (TeamRaid.partySize(lobby) < 3) return TeamRaid.updateLobbyCard(lobby);
			const error = TeamRaid.startRaid(lobby);
			if (error) {
				lobby.members.pop();
				TeamRaid.updateLobbyCard(lobby);
				throw new Chat.ErrorMessage(`Couldn't start the raid: ${error}`);
			}
			TeamRaid.updateLobbyCard(lobby, `started!`);
		},
		/** Random or chosen teams, for the lobby you host and the ones you open later. */
		teams(target, room, user) {
			const hosted = TeamRaid.lobbies.get(user.id);
			const names = { random: 'random teams', chosen: 'chosen teams (each player picks their own)' };
			if (!target.trim()) {
				return this.sendReply(`Raids you start use ${names[hosted?.teams || TeamRaid.getTeamMode(user.id)]}. ` +
					`Change it with /raid teams random or /raid teams chosen.`);
			}
			const mode = TeamRaid.parseTeamMode(target);
			if (!mode) throw new Chat.ErrorMessage(`Usage: /raid teams random, or /raid teams chosen`);
			if (!hosted && TeamRaid.findLobby(user.id)) {
				throw new Chat.ErrorMessage(`Only the raid host picks random or chosen teams for this lobby.`);
			}
			TeamRaid.setTeamMode(user.id, mode);
			if (!hosted) return this.sendReply(`Raids you start will use ${names[mode]}.`);
			TeamRaid.setLobbyTeams(hosted, mode);
			const error = TeamRaid.startIfReady(hosted);
			if (error) throw new Chat.ErrorMessage(`Couldn't start the raid: ${error}`);
		},
		/** Standard or Speed Priority, for the raid or lobby you host and the ones you open later. */
		gamemode: 'mode',
		mode(target, room, user) {
			const raid = room?.battle?.playerTable[user.id] ? room.battle.raid : null;
			const lobby = raid ? null : TeamRaid.findLobby(user.id);
			if (!target.trim()) {
				const now = (raid || lobby)?.mode || TeamRaid.getGameMode(user.id);
				return this.sendReply(`Game mode: ${TeamRaid.GAME_MODES[now]}. Change it with /raid mode standard or /raid mode speed.`);
			}
			const mode = TeamRaid.parseGameMode(target);
			if (!mode) throw new Chat.ErrorMessage(`Usage: /raid mode standard, or /raid mode speed`);
			if (raid && !raid.canChangeFilter(user.id)) {
				throw new Chat.ErrorMessage(`Only ${raid.hostName()}, the raid host, can change the game mode.`);
			}
			if (lobby && lobby.host !== user.id) {
				throw new Chat.ErrorMessage(`Only the raid host picks the game mode for this lobby.`);
			}
			TeamRaid.setGameMode(user.id, mode);
			if (raid) return raid.setMode(mode);
			if (!lobby) return this.sendReply(`Raids you start will use ${TeamRaid.GAME_MODES[mode]}.`);
			lobby.mode = mode;
			TeamRaid.updateLobbyCard(lobby);
		},
		/** Chosen teams: open the client's team window (again). */
		pickteam: 'team',
		team(target, room, user) {
			const lobby = TeamRaid.findLobby(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not in a raid lobby. Open one with /raid new.`);
			if (lobby.teams !== 'chosen') {
				throw new Chat.ErrorMessage(`This raid uses random teams. The host can change that with /raid teams chosen.`);
			}
			TeamRaid.openTeamPicker(lobby, user.id);
		},
		/** Sent by the team window's accept button, right after the client sends the team itself (see /accept). */
		async useteam(target, room, user, connection) {
			const lobby = TeamRaid.findLobby(user.id);
			if (lobby?.teams !== 'chosen') throw new Chat.ErrorMessage(`You're not in a raid that needs a team.`);
			const userid = user.id;
			// checks the team against the format's rules, and pops up what's wrong with it
			const ready = await Ladders(TeamRaid.FORMAT_ID).prepBattle(connection, 'challenge');
			// the lobby may have started, closed or changed while the team was being checked
			if (user.id !== userid || TeamRaid.lobbies.get(lobby.host) !== lobby || lobby.teams !== 'chosen' ||
				!lobby.members.includes(userid)) return;
			if (!ready) return TeamRaid.openTeamPicker(lobby, userid);
			const { team, hidden, inviteOnly } = ready.settings;
			(lobby.picked ||= new Map()).set(userid, { team, hidden, inviteOnly });
			TeamRaid.closeTeamPicker(lobby, userid);
			const error = TeamRaid.startIfReady(lobby);
			if (error) throw new Chat.ErrorMessage(`Couldn't start the raid: ${error}`);
		},
		/** The team window's "Not now" button. */
		noteam(target, room, user) {
			const lobby = TeamRaid.findLobby(user.id);
			if (lobby) TeamRaid.closeTeamPicker(lobby, user.id);
		},
		invite(target, room, user) {
			const names = nameList(target);
			if (!names.length) throw new Chat.ErrorMessage(`Usage: /raid invite [name], [name]`);
			// in a raid battle that's still waiting for players: invite them into the open slots
			const battle = room?.battle;
			if (battle?.raid) {
				if (battle.started) throw new Chat.ErrorMessage(`This raid has already started.`);
				for (const name of names) {
					const bot = Users.get(name)?.connected ? null : RaidBots.parseBot(name);
					if (bot) {
						this.parse(`/raid addbot ${bot}`);
						continue;
					}
					const open = battle.players.find(player => !player.isRaidBoss && !player.id && !player.invite);
					if (!open) throw new Chat.ErrorMessage(`Every slot in this raid is already filled or invited.`);
					this.parse(`/invitebattle ${name}, p${open.num}`);
				}
				return;
			}
			// otherwise: the lobby you're in, or a new one if you aren't in any
			let lobby = TeamRaid.findLobby(user.id);
			if (!lobby) {
				const home = lobbyRoom(room);
				if (!home) throw new Chat.ErrorMessage(`Use this in a chat room.`);
				lobby = openLobby(user, home);
			}
			for (const line of inviteToLobby(lobby, user, names)) this.sendReply(line);
		},
		/** A teammate bot takes a seat: in the lobby you host (a new one if you have none), or in a raid waiting for players. */
		bot: 'addbot',
		addbot(target, room, user) {
			const id = RaidBots.parseBot(target);
			if (!id) throw new Chat.ErrorMessage(`Usage: /raid addbot Jim Bot, or /raid addbot Crackers`);
			const battle = room?.battle;
			if (battle?.raid && !battle.ended) {
				if (!battle.playerTable[user.id]) throw new Chat.ErrorMessage(`Only players in this raid can add a bot.`);
				const error = battle.addRaidBot(id);
				if (error) throw new Chat.ErrorMessage(error);
				return;
			}
			let lobby = TeamRaid.findLobby(user.id);
			if (lobby && lobby.host !== user.id) throw new Chat.ErrorMessage(`Only the raid host can add a bot.`);
			if (!lobby) {
				const home = lobbyRoom(room);
				if (!home) throw new Chat.ErrorMessage(`Use this in a chat room.`);
				lobby = openLobby(user, home);
			}
			const error = addBotToLobby(lobby, id);
			if (error) throw new Chat.ErrorMessage(error);
		},
		removebot(target, room, user) {
			const id = RaidBots.parseBot(target);
			if (!id) throw new Chat.ErrorMessage(`Usage: /raid removebot Jim Bot, or /raid removebot Crackers`);
			const lobby = TeamRaid.lobbies.get(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not hosting a raid lobby.`);
			if (!lobby.bots?.includes(id)) throw new Chat.ErrorMessage(`${RaidBots.RAID_BOTS[id].name} isn't in your raid.`);
			lobby.bots = lobby.bots.filter(bot => bot !== id);
			TeamRaid.updateLobbyCard(lobby);
		},
		/** Raid with both bots, right away. */
		solo(target, room, user) {
			this.checkChat();
			this.parse(`/raid with ${RaidBots.BOT_IDS.map(id => RaidBots.RAID_BOTS[id].name).join(', ')}`);
		},
		/** The "Invite from active" dropdown on the lobby card and in a raid battle waiting for players: open or close it. */
		active(target, room, user, connection) {
			const [hostText, action] = target.split(',').map(toID);
			const toggle = (open: Set<ID>) => {
				if (action === 'refresh' || !open.has(user.id)) open.add(user.id);
				else open.delete(user.id);
			};
			const battle = room?.battle;
			if (battle?.raid) {
				if (!battle.playerTable[user.id]) throw new Chat.ErrorMessage(`Only players in this raid can invite others.`);
				if (battle.started) throw new Chat.ErrorMessage(`This raid has already started.`);
				toggle(battle.raid.inviteOpen);
				return battle.sendInviteForm(connection);
			}
			const lobby = TeamRaid.findLobby(user.id);
			if (hostText && !TeamRaid.lobbies.has(hostText)) throw new Chat.ErrorMessage(`That raid isn't open anymore.`);
			if (!lobby || (hostText && lobby.host !== hostText)) {
				throw new Chat.ErrorMessage(hostText ? `Join this raid first, then you can invite others.` :
					`You're not in a raid lobby. Open one with /raid new.`);
			}
			toggle(lobby.inviteOpen ||= new Set());
			TeamRaid.sendLobbyCard(lobby, user.id);
		},
		/** Bring the card of the lobby you're in back to the bottom of the chat. */
		show: 'card',
		async card(target, room, user, connection) {
			const lobby = TeamRaid.findLobby(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not in a raid lobby. Open one with /raid new.`);
			if (!user.inRooms.has(lobby.roomid)) await user.tryJoinRoom(lobby.roomid, connection);
			TeamRaid.sendLobbyCard(lobby, user.id, true);
		},
		decline(target, room, user) {
			const lobby = TeamRaid.lobbies.get(toID(target));
			if (!lobby?.invited?.includes(user.id)) throw new Chat.ErrorMessage(`That invite isn't open anymore.`);
			lobby.invited = lobby.invited.filter(id => id !== user.id);
			TeamRaid.updateLobbyCard(lobby);
			Users.get(lobby.host)?.popup(`${user.name} can't join your Team Raid right now.`);
			this.sendReply(`You declined the raid invite.`);
		},
		rematch: 'again',
		again(target, room, user) {
			const raid = room?.battle?.raid;
			if (!raid) throw new Chat.ErrorMessage(`Use this in a Team Raid battle that has ended.`);
			const error = raid.again(user);
			if (error) throw new Chat.ErrorMessage(error);
		},
		leave(target, room, user) {
			const lobby = TeamRaid.findLobby(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not in a raid lobby.`);
			if (lobby.host === user.id) return this.parse('/raid cancel');
			TeamRaid.removeMember(lobby, user.id);
			TeamRaid.updateLobbyCard(lobby);
			this.sendReply(`You left the raid.`);
		},
		cancel(target, room, user) {
			const lobby = TeamRaid.lobbies.get(user.id);
			if (!lobby) throw new Chat.ErrorMessage(`You're not hosting a raid lobby.`);
			TeamRaid.lobbies.delete(user.id);
			for (const id of lobby.members) TeamRaid.closeTeamPicker(lobby, id);
			TeamRaid.updateLobbyCard(lobby, `cancelled.`);
		},
		division(target, room, user) {
			if (!target.trim()) {
				const current = TeamRaid.getDivision(user.id);
				return this.sendReply(`Your raids use ${current ? `${current} Team questions` : `Team questions from every FAMAT division`}. ` +
					`Change it with /raid division [name] (or "any").`);
			}
			let division: string | null;
			try {
				division = TeamRaid.parseDivision(target);
			} catch {
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
			}
			if (division === null) {
				throw new Chat.ErrorMessage(`Unknown division "${target}". Choose from: ${TeamRaid.divisions().join(', ')}, or "any".`);
			}
			checkHost(room, user);
			// a competition or year that has nothing in the new division goes back to "any"
			const cur = currentFilter(room, user);
			const next = fitFilter(division, cur.test, cur.year);
			applyFilter(this, room, user, next.division, next.test, next.year);
		},
		test: 'competition',
		comp: 'competition',
		competition(target, room, user) {
			if (!target.trim()) {
				const cur = currentFilter(room, user);
				return this.sendReply(`Your raids use ${TeamRaid.filterName(cur.division, cur.test, cur.year)}. ` +
					`Change the competition with /raid test [name] (like "feb reg", "state", "invitational" or "any"); /raid tests lists them.`);
			}
			const test = TeamRaid.parseTest(target);
			if (test === null) {
				throw new Chat.ErrorMessage(`Unknown competition "${target}". Try "feb reg", "march inv", "state", "national", "regional", "invitational" or "any" (MATHCOUNTS: school, chapter, state, national).`);
			}
			checkHost(room, user);
			const cur = currentFilter(room, user);
			const division = cur.division;
			let count: number;
			try {
				count = TeamRaid.questionCount(division, test);
			} catch {
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
			}
			if (test && !count) {
				throw new Chat.ErrorMessage(`There are no ${division || ''} Team questions from ${test}. ` +
					`Ones that have them: ${TeamRaid.tests(division).join(', ') || 'none'}.`);
			}
			// a year with nothing in the new competition goes back to "any"
			const next = fitFilter(division, test, cur.year);
			applyFilter(this, room, user, division, test, next.year);
		},
		/** The dropdown form: "division|competition|year", all three at once. */
		set(target, room, user) {
			try {
				const [divText, testText, yearText] = target.split('|');
				let division: string | null;
				try {
					division = TeamRaid.parseDivision(divText || '');
				} catch {
					throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
				}
				const test = TeamRaid.parseTest(testText || '');
				const year = TeamRaid.parseYear(yearText || '');
				if (division === null || test === null || year === null) {
					throw new Chat.ErrorMessage(`Usage: /raid set [division]|[competition]|[year] (each can be "any").`);
				}
				checkHost(room, user);
				// the dropdowns set exactly what was picked; if a part has no questions, say what rounds fall back to
				const next = fitFilter(division, test, year, true);
				for (const note of next.notes) this.sendReply(note);
				applyFilter(this, room, user, next.division, next.test, next.year);
			} catch (err) {
				// the client swaps a submitted form for "Submitted!": redraw the card so the dropdowns come back
				const raid = room?.battle?.raid;
				if (raid) {
					raid.showFilterCard(true);
				} else {
					const lobby = TeamRaid.findLobby(user.id);
					if (lobby) TeamRaid.sendLobbyCard(lobby, user.id);
				}
				throw err;
			}
		},

		year(target, room, user) {
			const cur = currentFilter(room, user);
			if (!target.trim()) {
				return this.sendReply(`Your raids use ${TeamRaid.filterName(cur.division, cur.test, cur.year)}. ` +
					`Change the year with /raid year [year] (or "any"); /raid years lists them.`);
			}
			const year = TeamRaid.parseYear(target);
			if (year === null) throw new Chat.ErrorMessage(`Unknown year "${target}". Try "2015" or "any".`);
			checkHost(room, user);
			let count: number;
			try {
				count = TeamRaid.questionCount(cur.division, cur.test, year);
			} catch {
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
			}
			if (year && !count) {
				throw new Chat.ErrorMessage(`There are no ${TeamRaid.filterName(cur.division, cur.test)} Team questions from ${year}. ` +
					`Years that have them: ${TeamRaid.years(cur.division, cur.test).join(', ') || 'none'}.`);
			}
			applyFilter(this, room, user, cur.division, cur.test, year);
		},
		years(target, room, user) {
			const cur = currentFilter(room, user);
			let list: string[];
			try {
				list = TeamRaid.years(cur.division, cur.test)
					.map(y => `${y} (${TeamRaid.questionCount(cur.division, cur.test, y)})`);
			} catch {
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
			}
			this.sendReply(`Years with ${TeamRaid.filterName(cur.division, cur.test)} Team questions: ${list.join(', ') || 'none'}`);
		},
		tests(target, room, user) {
			const division = target.trim() ? TeamRaid.parseDivision(target) : currentFilter(room, user).division;
			if (division === null) throw new Chat.ErrorMessage(`Unknown division "${target}".`);
			let list: string[];
			try {
				list = TeamRaid.tests(division).map(t => `${t} (${TeamRaid.questionCount(division, t)})`);
			} catch {
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
			}
			this.sendReply(`Competitions with ${division || 'any FAMAT division'} Team questions: ${list.join(', ') || 'none'}`);
		},
		divisions(target, room, user) {
			let list: string[];
			try {
				list = TeamRaid.divisions().map(d => `${d} (${TeamRaid.questionCount(d)})`);
			} catch {
				throw new Chat.ErrorMessage(`Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`);
			}
			this.sendReply(`Team questions usable in raids: ${list.join(', ') || 'none'}`);
		},
		reload(target, room, user) {
			this.checkCan('lockdown');
			TeamRaid.reloadBank();
			this.sendReply(`Reloaded the Team question bank.`);
		},
	},
	raidhelp: [
		`/raid new [division] - Open a Team Raid lobby in this room (3 players vs. a raid boss). ` +
		`Division is optional, e.g. "Algebra II".`,
		`/raid join [host] - Join a raid lobby (or click Join). The battle starts when the third player joins.`,
		`/raid teams [random|chosen] - Random teams for everyone (the default), or chosen: each player picks one of their ` +
		`own teams, and the raid starts once all 3 have. For the lobby you host and later ones.`,
		`/raid mode [standard|speed] - The game mode for raids you host. Speed Priority: a right answer in time for 2x damage ` +
		`(25s, or 40s on MATHCOUNTS) also gives your move +1 priority that turn.`,
		`Chosen teams: ${TeamRaid.OWN_TEAM_RULES}. Doubles Ubers rules otherwise.`,
		`/raid team - In a chosen-teams lobby, opens the window to pick or change your team.`,
		`/raid with [name], [name] - The quick way: opens a raid lobby and PMs both of them a Join button. ` +
		`The battle starts the moment both join. (/raid new [name], [name] does the same.)`,
		`/raid invite [name], [name] - Invite people to your raid (opens a lobby if you aren't in one). In a Team Raid ` +
		`battle that's waiting for players, it fills the open slots instead.`,
		`/raid solo - Raid with the teammate bots Jim Bot and Crackers, right away. /raid addbot [Jim Bot|Crackers] adds one to ` +
		`the raid you host (or one waiting for players), and /raid removebot takes it out. Each raid they bring one of ` +
		`their own teams at random, and get questions right as often as someone with your party's average math rating would.`,
		`/raid active - Open or close the "Invite from active" list on your raid's card: who's online, and whether ` +
		`they're free, in a battle, in a raid, in a raid lobby, busy or away.`,
		`/raid again - After a raid, click Raid again: when the whole party has, a new raid starts with the same players.`,
		`/raid card - Show the card of the raid lobby you're in again, at the bottom of the chat.`,
		`/raid leave - Leave the lobby you're in. /raid cancel - Close the lobby you're hosting.`,
		`/raid division [name|any] - Choose the FAMAT division for raids you start (also for challenge battles you start). ` +
		`In a raid battle, the host (the lobby host or challenger) can change it for the next round; it applies to everyone.`,
		`/raid division mathcounts - Use MATHCOUNTS Team questions instead: all 3 players answer the whole question, with ` +
		`${TeamRaid.MATHCOUNTS_SECONDS} seconds. /raid test school, chapter, state or national picks the level.`,
		`/raid test [competition|any] - Choose the FAMAT competition, e.g. "feb reg", "march inv", "state", "national", ` +
		`or "regional"/"invitational" for all of them. Works like /raid division. /raid tests lists the ones with Team questions.`,
		`/raid year [year|any] - Choose the year, e.g. 2015. With a division and competition this is one exact test ` +
		`(like 2015 January Regional Algebra I Team), so the whole party works the same paper. /raid years lists them.`,
		`/raid set [division]|[competition]|[year] - Set all three at once (what the Set button on the raid cards does).`,
		`/raid divisions - List the divisions that have Team questions, and MATHCOUNTS.`,
		`Quickest way in: pick [Gen 9] AMC Team Raid (your own teams, Doubles Ubers rules, at most 2 restricted) or ` +
		`[Gen 9] AMC Random Team Raid in the format list and click Battle! The raid starts once 3 players are searching.`,
		`With friends: challenge one of them in either raid format, then invite the third with /raid invite [name] or the ` +
		`Add Player box. Or open a lobby with /raid new. The boss (p4) is always a random bot.`,
		`In the battle: each player answers their part (A, B or C) of a FAMAT Team question to land their move, with 75 seconds ` +
		`on the clock. Right within 25s deals 2x damage to the boss, 50s 1x, 75s 0.5x; skip or timeout is a random move at 0.5x, and wrong deals none. ` +
		`If the question has a part D, everyone gets ${TeamRaid.METEOR_SECONDS} seconds for Team Meteor (1/2/3 right: 1.25x/1.5x/3x damage that turn).`,
	],
};

export const pages: Chat.PageTable = {
	/** /join view-amcraid: the Fullscreen tab for your Team Raid question (see RaidController.fullPage). */
	amcraid(args, user) {
		this.title = 'Team Raid Question';
		for (const roomid of user.inRooms) {
			const battle = Rooms.get(roomid)?.battle;
			const player = battle?.playerTable[user.id];
			if (!battle?.raid || !player || player.isRaidBoss || battle.ended) continue;
			return battle.raid.fullPage(player);
		}
		return TeamRaid.renderFullPageWaiting(null, '', `You're not in a Team Raid right now.`);
	},
};

export const handlers: Chat.Handlers = {
	/** Joining or reloading shows the room's copy of the card: give members of the raid theirs, with the invite menu. */
	onRoomJoin(room, user) {
		if (TeamRaid.findLobby(user.id)?.roomid !== room.roomid) return;
		// wait until the room's backlog has been sent
		setImmediate(() => {
			const lobby = TeamRaid.findLobby(user.id);
			if (lobby?.roomid !== room.roomid) return;
			// everyone had picked but someone was offline: this may be them coming back
			if (lobby.teams === 'chosen' && TeamRaid.lobbyReady(lobby) && lobby.members.every(id => Users.get(id)?.connected)) {
				TeamRaid.startIfReady(lobby);
			} else {
				TeamRaid.sendLobbyCard(lobby, user.id);
			}
		});
	},
};
