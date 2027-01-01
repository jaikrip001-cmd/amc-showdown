/**
 * AMC Showdown home card: one per-user box (uhtml "amchome") that holds the whole setup.
 *
 * - Every click redraws the same box in place (|uhtmlchange|), so picking AMC 8 or Alg I doesn't
 *   print a chat line. The active choice is highlighted, and each problem set shows how many problems it has.
 * - A mode toggle switches the box between 1v1 Battle, Skills, MATHCOUNTS Blitz and Team Raid settings.
 * - The "?" icons show the rules on hover; a tap opens the same lines as a view of the box, with a Back button.
 *   Commands is a view too.
 *
 * Players get the box when they join one of Config.amchomerooms (default: lobby), and can bring it
 * back any time with /amchome. Those rooms don't show their room intro, which would only repeat what's on the card.
 */
import * as Onboarding from '../onboarding';
import * as QuizGate from '../quiz-gate';
import * as QuizGoals from '../quiz-goals';
import { RAID_BOTS } from '../raid-bots';
import * as QuizModes from '../quiz-modes';
import * as QuizTime from '../quiz-time';
import * as TeamPicker from '../team-picker';
import * as TeamRaid from '../team-raid';
import * as QuizAnswers from '../quiz-answers';
import * as QuizBot from '../quiz-bot';
import * as QuizMiss from '../quiz-miss';
import * as QuizSkills from '../quiz-skills';
import * as AmcVersion from '../amc-version';

type Mode = 'battle' | 'skills' | 'blitz' | 'raid';
const MODE_NAMES: Record<Mode, string> = { battle: '1v1 Battle', skills: 'Skills', blitz: 'Blitz', raid: 'Team Raid' };
type HelpView = 'rules' | 'botrules' | 'setrules' | 'teamrules' | 'gamemoderules' | 'chosenrules' | 'timerules' | 'missrules';
type View = 'main' | 'commands' | HelpView;
/** roomid: the room the card was last shown in */
interface HomeState {
	mode: Mode;
	view: View;
	roomid?: RoomID;
	/** the version box is open under the card, so the card's version link closes it */
	versionOpen?: boolean;
	/** the "Invite from active" list is open */
	inviteOpen?: boolean;
	/** the settings are open under the title */
	settingsOpen?: boolean;
	/** the searches the card was last drawn with (see searchingFor) */
	searching?: string;
	/** the example name on a guest's card, so it stays the same when the card is drawn again */
	nameIdea?: string;
}

const UHTML_ID = 'amchome';
const states = new Map<string, HomeState>();

/** Random or chosen teams on the 1v1 tabs (1v1 Battle, Skills, Blitz). Team Raid keeps its own: it's the host's choice. */
const teamModes = new Map<string, TeamRaid.TeamMode>();
/** the format each player last searched in with their own team, which the window opens on */
const chosenFormats = new Map<string, string>();
/** Opens Showdown's window for this player to pick a format and team, for `name`, in the card's mode. */
function pickAttributes(userid: string, mode: Mode, name: string) {
	return challengeAttributes(chosenFormats.get(userid) || 'gen9ou',
		mode === 'skills' || mode === 'blitz' ? QuizModes.windowName(name, mode) : name);
}

/** What the 1v1 tabs play with random teams */
function randomFormat(mode: Mode): string {
	return mode === 'skills' ? QuizSkills.SKILLS_FORMAT_ID : mode === 'blitz' ? QuizGate.BLITZ_FORMAT_ID : QuizBot.DEFAULT_FORMAT;
}

function getState(userid: string): HomeState {
	let state = states.get(userid);
	if (!state) {
		state = { mode: 'battle', view: 'main' };
		states.set(userid, state);
	}
	return state;
}

function esc(str: string) {
	return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** What's picked. Showdown's buttons have a light shadow under their dark text, which smears white text, so it's turned off. */
const ACTIVE_STYLE = 'background:#2f6fd6;color:#fff;text-shadow:none;border-color:#1f4f9e;font-weight:bold';
/** The big start buttons. People are green and bots are purple, so neither looks like the other, or like Showdown's red one. */
const START_COLORS = { people: ['#2e9e4f', '#1f7238'], bot: ['#7446c4', '#50308a'] };
const START_STYLE = 'display:block;width:100%;max-width:340px;box-sizing:border-box;margin:6px 0;padding:7px 10px;' +
	'border-radius:6px;color:#fff;text-shadow:none;text-align:center;font-size:12pt;font-weight:bold;cursor:pointer';
/** The small buttons in a start box: tinted like its big one, so they don't fade into the card next to it. */
const OPTION_STYLES = {
	people: 'background:#dff3e4;color:#17512a;border:2px solid #2e9e4f;text-shadow:none',
	bot: 'background:#ebe2fa;color:#3f2478;border:2px solid #7446c4;text-shadow:none',
};
const SMALL_STYLE = 'font-size:9pt;padding:1px 6px';

function button(cmd: string, label: string, opts: { active?: boolean, small?: boolean } = {}) {
	const style = [opts.small ? SMALL_STYLE : '', opts.active ? ACTIVE_STYLE : ''].filter(Boolean).join(';');
	return `<button class="button" name="send" value="${esc(cmd)}"${style ? ` style="${style}"` : ''}>` +
		`${opts.active ? '&#10003; ' : ''}${esc(label)}</button>`;
}

/** A big button that starts a game, with a line under its label on what it starts. `html` is the label, already escaped. */
function startButton(who: keyof typeof START_COLORS, attributes: string, html: string, detail: string) {
	const [background, border] = START_COLORS[who];
	return `<button class="button" ${attributes} style="${START_STYLE};background:${background};border-color:${border}">${html}` +
		`<br /><span style="font-size:9pt;font-weight:normal">${esc(detail)}</span></button>`;
}
function sendAttributes(cmd: string) {
	return `name="send" value="${esc(cmd)}"`;
}
/**
 * Opens the client's own challenge window (format menu and team picker) for the bot, or for someone else by name.
 * parseCommand runs the command in the client like typing it (old client); data-cmd does the same in the new client.
 */
function challengeAttributes(format: string, name = QuizBot.BOT_NAME) {
	const cmd = esc(`/challenge ${name}${format ? `, ${format}` : ''}`);
	return `name="parseCommand" value="${cmd}" data-cmd="${cmd}"`;
}
function challengeButton(label: string, format = '', style = '') {
	return `<button class="button" ${challengeAttributes(format)}${style ? ` style="${style}"` : ''}>${label}</button>`;
}

const DIVISION_SHORT: Record<string, string> = {
	'Algebra I': 'Alg I', 'Algebra II': 'Alg II', 'Precalculus': 'Precalc', 'Calculus': 'Calc', 'Statistics': 'Stats',
};
function shortDivision(division: string) {
	return division ? DIVISION_SHORT[division] || division : 'All divisions';
}
function shortTest(test: string, any = 'Any test') {
	if (!test) return any;
	if (test === 'Regional' || test === 'Invitational') return `All ${test}s`;
	if (test === 'National') return 'Nationals';
	const m = /^(\w{3})\w* (Regional|Invitational)$/.exec(test);
	return m ? `${m[1]} ${m[2] === 'Regional' ? 'Reg' : 'Inv'}` : test;
}
function levelLabel(level: QuizGate.Level) {
	// short, for the menu; the "?" has the rest
	return level === 'target' ? 'MATHCOUNTS' : level === 'aime' ? 'AIME' : QuizGate.levelLabel(level);
}

/** Competition options: "Any", the umbrella "All Regionals/Invitationals", then each test that has questions. */
function testOptions(tests: string[], any: string, current = ''): [string, string][] {
	const umbrella = ['Regional', 'Invitational'].filter(t => tests.some(c => c.endsWith(' ' + t)));
	const all = [...umbrella, ...tests];
	// keep the current pick in the list even if this division has none of it, so the menu shows what was set
	if (current && !all.includes(current)) all.push(current);
	return [['any', any], ...all.map(t => [t, shortTest(t)] as [string, string])];
}
function divisionOptions(divisions: string[]): [string, string][] {
	return [['any', 'All divisions'], ...divisions.map(d => [d, d] as [string, string])];
}

/** Lines across the card: a thick one above each big part (the problems, the ways to start), thin ones inside the parts. */
const THIN_LINE = `<div style="margin:8px 0;border-top:1px solid rgba(128,128,128,0.7)"></div>`;
const THICK_LINE = `<div style="margin:10px 0;border-top:2px solid rgba(128,128,128,0.75)"></div>`;
/** A row of the card with a faint line above it: the footer. */
function section(html: string) {
	return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(128,128,128,0.35)">${html}</div>`;
}
/** A quiet text link for the footer. It's still a button, because that's what runs a command from chat HTML. */
function footerLink(cmd: string, label: string) {
	return `<button name="send" value="${esc(cmd)}" style="background:none;border:0;padding:2px 0;font-size:8pt;` +
		`color:inherit;text-decoration:underline;cursor:pointer">${esc(label)}</button>`;
}
/** The onboarding color: not green or purple, which are the start buttons, or blue, which is what's picked. */
const WELCOME_COLOR = '#d9620f';
/** The number of a step of the welcome, next to the part of the card it's about. Only for new players (see onboarding). */
function step(userid: string, num: number) {
	if (Onboarding.getStage(userid) !== 'welcome') return '';
	return `<span style="display:inline-block;width:20px;line-height:20px;border-radius:10px;background:${WELCOME_COLOR};` +
		`color:#fff;text-align:center;font-weight:bold">${num}</span> `;
}
/** What each mode is, in a new player's first step: it changes with the mode they've picked. */
const MODE_INTROS: Record<Mode, string> = {
	battle: `<b>1v1 Battle</b>: get the problem right and your move goes through.`,
	skills: `<b>Skills</b>: harder problems make your moves hit harder.`,
	blitz: `<b>Blitz</b>: ${QuizGate.BLITZ_SECONDS} seconds for each problem, and fast answers move first.`,
	raid: `<b>Team Raid</b>: 3 players against one big boss.`,
};
const NAME_IDEAS = [
	['Quiet', 'Lucky', 'Sleepy', 'Brave', 'Clever', 'Speedy', 'Cosmic', 'Mighty', 'Sneaky', 'Jolly'],
	['Fox', 'Otter', 'Panda', 'Falcon', 'Tiger', 'Koala', 'Comet', 'Prime', 'Vector', 'Cactus'],
];
/** A name that's most likely free, like "QuietFox4821". A random one for each guest, or they'd all try the same one. */
function nameIdea(userid: string) {
	const state = getState(userid);
	if (!state.nameIdea) {
		const words = NAME_IDEAS.map(list => list[Math.floor(Math.random() * list.length)]);
		state.nameIdea = `${words.join('')}${1000 + Math.floor(Math.random() * 9000)}`;
	}
	return state.nameIdea;
}
/**
 * How to get a name, at the top of a guest's card. Names come from Showdown's login server, whose popup only says "Your
 * username is no longer available", and this server can't change it: the browser gets it straight from there.
 */
function nameTip(userid: string) {
	// Showdown's own button name, which opens its "Choose name" popup
	return `<div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid rgba(128,128,128,0.35)">` +
		`<b style="font-size:12pt">&#128075; Choose a name to play</b>` +
		`<div style="margin-top:4px">Names are shared with all of Pok&eacute;mon Showdown, so many are taken. If yours is, or it asks for a ` +
		`password you don't have, try two words and some numbers, like <b>${nameIdea(userid)}</b>.</div>` +
		`<div style="margin-top:6px"><button class="button" name="login"><b>Choose name</b></button></div></div>`;
}
/** The 3 steps, at the top of a new player's card until their first battle. */
function welcomeSteps(userid: string) {
	const { mode } = getState(userid);
	const lobby = mode === 'raid' ? TeamRaid.findLobby(userid as ID) : null;
	const inLobby = !!lobby && lobby.host !== userid;
	const steps = [
		`Pick a mode. ${MODE_INTROS[mode]}`,
		inLobby ? `The host picks the problems.` : mode === 'blitz' ? `Pick a random team or your own in <b>Format &amp; team</b>.` :
		`Pick your problems in the blue <b>Problems</b> menu. Want longer for each one? Change <b>Time</b> behind the <b>&#9881;&#65039;</b>.`,
		lobby ? `The raid starts when all 3 players are in. <b>Show raid card</b> has the details.` :
		`Press the <b>green</b> button to play people, or the <b>purple &#129302;</b> one to play bots right away. ` +
		`Friend online? Use <b>Invite from active</b>.`,
	];
	return `<div style="margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid rgba(128,128,128,0.35)">` +
		`<b style="font-size:12pt">&#128075; Welcome, ${esc(Users.get(userid)?.name || userid)}! Start your first battle:</b>` +
		steps.map((text, i) => `<div style="margin-top:4px">${step(userid, i + 1)}${text}</div>`).join('') +
		`<div style="margin-top:6px">${button('/tutorial skip', 'Skip', { small: true })}</div></div>`;
}
/** "Problems (1133):", which starts the row on Blitz and for a raid's guests. Everywhere else it's on the menu itself. */
function problemsLabel(userid: string, count: number) {
	return `${step(userid, 2)}<b>Problems (${count}):</b>`;
}
/**
 * A menu hangs from the top of its row, so that opening it doesn't move the rest. This empty button is as tall as a closed
 * one, which puts the text and the "?" on the row level with the menu's middle. `style` is the menu's.
 */
function menuStrut(style: string) {
	return `<span class="button" style="${style};display:inline-block;visibility:hidden;width:0;margin:2px 0;` +
		`padding-left:0;padding-right:0;border-left:0;border-right:0">&nbsp;</span>`;
}
/** A box of its own for one way to start, so playing people and playing bots don't read as one row of choices. */
function startBox(who: keyof typeof START_COLORS, title: string, html: string) {
	return `<div style="padding:6px 10px;border:1px solid rgba(128,128,128,0.35);border-radius:6px;` +
		`border-left:5px solid ${START_COLORS[who][0]}"><div>${title}</div>${html}</div>`;
}
/** The formats this player is searching in, by name, or '' */
function searchingFor(userid: string) {
	return Ladders.getSearches(userid as ID).map(QuizModes.formatName).join(', ');
}
/** Takes the green button's place during a search: the same size, but light, so it's clear that it changed */
function cancelButton(searching: string) {
	return `<button class="button" ${sendAttributes('/cancelsearch')} style="${START_STYLE};${OPTION_STYLES.people}">Cancel search` +
		`<br /><span style="font-size:9pt;font-weight:normal">Searching for a player in ${esc(searching)}...</span></button>`;
}
/** Playing people: "Find an opponent" searches at once with random teams, through Showdown's window with your own. */
function peopleBox(userid: string, mode: Mode, formatName: string) {
	const chosen = teamModes.get(userid) === 'chosen';
	const attributes = chosen ? pickAttributes(userid, mode, TeamPicker.SEARCH_NAME) : sendAttributes(`/search ${randomFormat(mode)}`);
	const searching = searchingFor(userid);
	// Showdown has no Cancel of its own for a search that starts here, so the button turns into one
	const start = searching ? cancelButton(searching) : startButton('people', attributes, 'Find an opponent',
		chosen ? 'Pick your format and team, then search' : `Search for a player in ${formatName}`);
	return startBox('people', `${step(userid, 3)}<b>&#128101; Play another person</b>`, start + inviteMenu(userid, mode));
}
/**
 * "Invite from active", like on a raid's card. On the 1v1 tabs an invite is Showdown's own challenge, in what the card is
 * set to: sent right away with random teams, through the client's challenge window (which has your teams) with chosen ones.
 */
function inviteMenu(userid: string, mode: Mode) {
	const raid = mode === 'raid';
	const chosen = !raid && teamModes.get(userid) === 'chosen';
	const sent = (Ladders.challenges.get(userid as ID) || []).filter(challenge => challenge.from === userid);
	return TeamRaid.renderActiveMenu({
		open: !!getState(userid).inviteOpen, viewer: userid as ID, members: [], for1v1: !raid,
		invited: raid ? [] : sent.map(challenge => challenge.to),
		style: OPTION_STYLES.people, toggleCmd: '/amchome invites', refreshCmd: '/amchome invites refresh',
		// inviting to a raid opens the lobby too
		inviteCmd: id => raid ? `/raid invite ${id}` : `/amchome invite ${id}`,
		inviteAttributes: chosen ? id => pickAttributes(userid, mode, id) : undefined,
	});
}
/** Playing Mr. Commuting: the difficulty menu, and the button that starts. */
function botBox(userid: string, mode: Mode, randomCommand: string, formatName: string) {
	const difficulty = QuizBot.getDifficulty(userid);
	const levels = QuizBot.DIFFICULTIES.map(d => [d, QuizBot.difficultyName(d)] as [string, string]);
	const chosen = teamModes.get(userid) === 'chosen';
	// Mr. Commuting plays any format. The challenge window opens on one that takes your own team: on a random one its team
	// menu is locked. With your own team, the big button opens the same window
	const more = chosen ? '' : `<div><button class="button" ${pickAttributes(userid, mode, QuizBot.BOT_NAME)} ` +
		`style="${OPTION_STYLES.bot}">More formats</button></div>`;
	return startBox('bot', `${step(userid, 3)}<b>&#129302; Play the bot</b> ${helpIcon('botrules', BOT_RULES)}`,
		`<div style="padding:4px 0 2px">${QuizGate.picker('Difficulty', levels, difficulty, d => `/amchome bot ${d}`, OPTION_STYLES.bot)}</div>` +
		startButton('bot', chosen ? pickAttributes(userid, mode, QuizBot.BOT_NAME) : sendAttributes(randomCommand),
			`&#129302; Battle ${QuizBot.BOT_NAME}`,
			chosen ? 'Pick your format and team, then play' : `Starts right away in ${formatName}`) + more);
}
/**
 * Random or chosen teams, next to the problems, since both ways to start use it. On the 1v1 tabs, your
 * own team comes with a format, and both are picked in Showdown's own window when you press a start button.
 */
function teamsMenu(userid: string, mode: Mode, minWidth = 0) {
	const raid = mode === 'raid';
	const chosen = raid ? TeamRaid.getTeamMode(userid) === 'chosen' : teamModes.get(userid) === 'chosen';
	const help = raid ? helpIcon('teamrules', TEAM_RULES) : helpIcon('chosenrules', CHOSEN_RULES);
	const [label, random, own] = raid ? ['Teams', 'Random teams', 'Chosen teams'] :
		['Format & team', 'Random Battle', 'Your own team'];
	const menu = QuizGate.picker(label, [['random', random], ['chosen', own]], chosen ? 'chosen' : 'random',
		value => `/amchome ${raid ? 'raidteams' : 'teams'} ${value}`, ACTIVE_STYLE, true, minWidth);
	// kept together, so the "?" never wraps to a line of its own
	return `<span style="display:inline-block;vertical-align:top">${menu}${menuStrut(ACTIVE_STYLE)}${help}</span>`;
}
/**
 * The settings, behind the gear at the top of the card: your own time for problems, the warning before it runs out, and what a
 * missed problem does to your move. Only the ones that count in this mode: Blitz has one clock for everyone, in a raid it's the
 * host's, and Skills and raids have their own rules for a miss.
 */
function settingsBox(userid: string, mode: Mode) {
	const clock = QuizTime.getClock(userid);
	const seconds = QuizTime.getWarning(userid);
	const lobby = mode === 'raid' ? TeamRaid.findLobby(userid as ID) : null;
	const rows = [helpRow(QuizGate.picker('Time warning', QuizTime.warningOptions(seconds), seconds ? `${seconds}` : 'off',
		v => `/amchome warning ${v}`), helpIcon('timerules', TIME_RULES))];
	if (mode !== 'blitz' && (!lobby || lobby.host === userid)) {
		rows.unshift(QuizGate.picker('Time', QuizTime.clockOptions(clock), QuizTime.clockId(clock), v => `/amchome time ${v}`));
	}
	if (mode === 'battle' || mode === 'blitz') {
		rows.push(helpRow(QuizGate.picker('If you miss', QuizMiss.missOptions(), QuizMiss.getMiss(userid), v => `/amchome miss ${v}`),
			helpIcon('missrules', MISS_RULES)));
	}
	return `<div style="clear:both;margin:6px 0;padding:6px 10px;border:1px solid rgba(128,128,128,0.35);border-radius:6px">` +
		`<b>&#9881;&#65039; Settings</b>${rows.map(row => `<div>${row}</div>`).join('')}</div>`;
}
/** A menu with its "?" level with it. */
function helpRow(menu: string, help: string) {
	return `${menu}<span style="display:inline-block;vertical-align:top">${menuStrut('')}${help}</span>`;
}
/** The gear in the top right corner, like the one on problem cards. */
function settingsGear(open: boolean) {
	return `<button class="button" name="send" value="/amchome settings" title="Settings" aria-label="Settings" ` +
		`style="float:right;width:32px;padding:1px 0;font-size:14px;line-height:18px;margin-left:6px${open ? `;${ACTIVE_STYLE}` : ''}">&#9881;&#65039;</button>`;
}
/** Does the card already have what a challenge needs? */
function isSetUp(userid: string, setup: QuizGoals.ChallengeSetup) {
	return getState(userid).mode === setup.mode && (!setup.level || QuizGate.getLevel(userid) === setup.level) &&
		(!setup.division || QuizGate.getFamat(userid).division === setup.division) && (!setup.bot || QuizBot.getDifficulty(userid) === setup.bot);
}
/** A challenge's "Set it up" button: the card changes to the mode, problems and bot that it's about. */
function setUpChallenge(userid: string, setup: QuizGoals.ChallengeSetup) {
	getState(userid).mode = setup.mode;
	if (setup.level) QuizGate.setLevel(userid, setup.level);
	if (setup.division) QuizGate.setFamat(userid, { division: setup.division, test: '' });
	if (setup.bot) QuizBot.setDifficulty(userid, setup.bot);
}
/** "Jan 3", from a date like 2027-01-03 */
function shortDate(date: string) {
	const [, month, day] = date.split('-').map(Number);
	return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]} ${day}`;
}
/** Streaks, and the challenges for today and this week. The dates say if a card is from yesterday: it's only redrawn when something happens. */
function goalsBox(userid: string) {
	const { current, today } = QuizGoals.solveStreak(userid);
	const wins = QuizGoals.winStreak(userid).current;
	const days = `<b>${current} day${current === 1 ? '' : 's'}</b> in a row`;
	const streaks = [!current ? `&#128293; Get a problem right today to start a streak` :
		today ? `&#128293; ${days}` : `&#128293; ${days}. Get one right today to keep it!`];
	if (wins > 1) streaks.push(`&#9876;&#65039; <b>${wins} wins</b> in a row`);
	const rows = QuizGoals.PERIODS.map(period => {
		const { challenge, count, done, ends } = QuizGoals.challengeFor(userid, period);
		const when = period === 'day' ? `Today (${shortDate(ends)})` : `This week (to ${shortDate(ends)})`;
		const setup = !done && challenge.setup && !isSetUp(userid, challenge.setup) ?
			` ${button(`/amchome challenge ${period}`, 'Set it up', { small: true })}` : '';
		return `<div style="margin-top:4px">&#127919; <b>${when}:</b> ${esc(challenge.text)} ` +
			`<b style="white-space:nowrap">${done ? '&#10003; Done' : `${count}/${challenge.goal}`}</b>${setup}</div>`;
	});
	return `<div style="margin:6px 0;padding:6px 10px;border:1px solid rgba(128,128,128,0.35);border-radius:6px">` +
		`<div>${streaks.join(' &nbsp;&middot;&nbsp; ')}</div>${rows.join('')}</div>`;
}
function warning(note: string) {
	return note ? `<div style="margin-top:4px"><small style="color:#c0392b">${esc(note)}</small></div>` : ``;
}

// The rules, one HTML line each: the "?" tooltips and the Rules view both use them.
/** "?" after the mode buttons, 1v1 Battle */
const BATTLE_RULES = [
	`Pick a move, then answer the problem that appears. Right = your move goes through.`,
	`Wrong = a random move and your opponent gets a stat boost. Skip or timeout = random move, no boost. ` +
	`After a miss that move is locked in: no Cancel and re-pick. <b>If you miss</b> in the &#9881;&#65039; settings can keep the move you picked, at ${QuizMiss.MISS_DAMAGE.picked}x damage.`,
	`Switching needs an easy problem from your setting. Right = you switch. Anything else = you stay in and use a random ` +
	`move, no boost. Replacing a fainted Pok&eacute;mon and moves like U-turn are free.`,
	`Harder problems get more time.`,
	`<b>Find an opponent</b> searches for a [Gen 9] Random Battle. With <b>Your own team</b> in <b>Format &amp; team</b>, ` +
	`it opens Showdown's window to pick any format and one of your teams first. To play a friend, use <b>Invite from active</b>, or challenge them in any format.`,
	`<b>MATHCOUNTS</b> is the Target round: you type the answer, with 90 to 150 seconds. Any finished form counts, like <code>3/4</code> ` +
	`or <code>0.75</code>, and one that can't be read is sent back so you can fix it. Calculators are allowed.`,
	`<b>AIME</b>: only #1 to #${QuizGate.AIME_BATTLE_LAST} of each test, with 3 to 4 minutes, so turns are slow. You type a whole number from 0 to 999. ` +
	`<b>Study</b> has all 15, with no clock.`,
];
/** "?" next to Play the bot */
const BOT_RULES = [
	`No one around? <b>Battle ${QuizBot.BOT_NAME}</b>: he answers problems from your setting before each move, ` +
	`with the same rules (his misses give you a boost). Easy gets about half right, Hard most of them. ` +
	`<b>Auto</b> goes by your ratings: math for his answers, battle for his moves and team (math for both until you play ranked). He goes easy on you in your first few battles. ` +
	`<b>More formats</b> opens the usual challenge window: any format, with your own team.`,
	`Every battle opens with a card to change the level, FAMAT division and test before your first move.`,
	`After the battle you get a review: AoPS solution links for AMC and AIME, worked solutions for FAMAT and MATHCOUNTS.`,
];
/** "?" after the mode buttons, Skills */
const SKILLS_RULES = [
	`The question matters more than the move. Each one is Easy, Medium, Hard or Very hard <b>for you</b>, from your math rating.`,
	...QuizSkills.SKILL_TIERS.map(tier =>
		`<b>${tier.name}</b>: right = ${tier.right}x damage. Wrong = ${QuizSkills.missText(tier)}.`),
	`Skip or timeout = the same random move, and nothing for your opponent.`,
	`Switching takes an easy question. Miss it and you stay in with a random move at ${QuizSkills.SWITCH_MISS_DAMAGE}x damage.`,
	`To play a friend, use <b>Invite from active</b>, or challenge them in <b>[Gen 9] AMC Random Skills</b>. For Skills in any other format, ` +
	`pick <b>Your own team</b> in <b>Format &amp; team</b> first.`,
];
/** "?" after the mode buttons, Blitz */
const BLITZ_RULES = [
	`1v1, with random teams or your own in any format. Pick a move, then <b>type</b> the answer to a MATHCOUNTS Sprint or Countdown problem.`,
	`You have ${QuizGate.BLITZ_SECONDS} seconds for every problem, and about 30 to pick a move.`,
	`Right = your move goes through. Wrong = a random move and your opponent gets a stat boost. Skip or timeout = random ` +
	`move, no boost. <b>If you miss</b> in the &#9881;&#65039; settings can keep the move you picked, at ${QuizMiss.MISS_DAMAGE.picked}x damage. Switching takes an easier problem, as usual.`,
	`A right answer gives your move <b>priority</b> that turn, even if your opponent missed: how hard the problem is for you ` +
	`(Easy 1, Medium 2, Hard 3, Very hard 4) &times; seconds left &times; seconds left &divide; ${QuizGate.BLITZ_SECONDS}. Medium in ` +
	`20 seconds = +28, and Very hard in under a second = +180. The highest number goes first, even before Protect.`,
	`The box next to the answer shows your move's priority if you're right now. Only you see it.`,
	`Dazzling, Queenly Majesty and Armor Tail don't block priority moves here. Your opponent's moves get -5 priority instead.`,
	`Psychic Terrain and Psychic Surge are banned.`,
	`Any finished form counts: <code>3/4</code> or <code>0.75</code>, <code>1 1/4</code>, <code>2sqrt3</code>, ` +
	`<code>3pi</code>. Units are optional.`,
	`An answer that isn't finished (<code>6/8</code>, <code>17*23</code>) or can't be read is sent back so you can fix it. ` +
	`The clock keeps running.`,
	`To play a friend, use <b>Invite from active</b>, or challenge them in <b>[Gen 9] MATHCOUNTS Blitz</b>. For Blitz in any ` +
	`other format, pick <b>Your own team</b> in <b>Format &amp; team</b> first.`,
];
/** "?" after the mode buttons, Team Raid */
const RAID_RULES = [
	`Three players team up against a raid boss bot that attacks back.`,
	`Each round is one FAMAT Team question. Each player answers their own part (A, B or C), ` +
	`free response like <code>3/4</code>. Right = your move lands: 2x damage within 25 seconds, 1x within 50, 0.5x after that. ` +
	`Skip or timeout = a random move at 0.5x. Wrong = a random move that does no damage to the boss.`,
	`With <b>Game mode</b> on Speed Priority, a right answer in time for 2x also gives your move +1 priority.`,
	`The number next to the answer box is what multiplies your move's damage if you're right.`,
	`If the question has a part D, everyone gets ${TeamRaid.METEOR_SECONDS} seconds for <b>Team Meteor</b>: ` +
	`1/2/3 right = 1.25x/1.5x/3x damage to the boss that turn.`,
	`Or pick <b>MATHCOUNTS Team</b> as the question set: everyone answers the same whole question, with ` +
	`${TeamRaid.MATHCOUNTS_SECONDS} seconds. Within 40 = 2x damage, within 80 = 1x, after that 0.5x.`,
	`Short of players? The teammate bots <b>Jim Bot</b> (${RAID_BOTS.jimbot.about}) and <b>Crackers</b> ` +
	`(${RAID_BOTS.crackers.about}) fill in: add them on your raid's card, or take both at once. Each brings one of its own ` +
	`teams at random, and gets questions right as often as someone with your party's average math rating.`,
	`Any player can change the division or competition from the battle card; it applies from the next round.`,
	`After the raid you get a review with worked solutions for every question you missed.`,
];
/** "?" on the Problems row, Team Raid */
const SET_RULES = [
	`When you host (Start Raid, or challenge friends), all 3 players get questions from this set and only you can change it.`,
	`Pick FAMAT or MATHCOUNTS, then the menus narrow it to one exact test, like Algebra I 2015 Jan Reg or MATHCOUNTS 2024 State.`,
	`If your raid lobby is already open, a change applies to it right away.`,
];
/** "?" next to Teams, Team Raid */
const TEAM_RULES = [
	`<b>Random teams</b>: everyone gets a random team of 3.`,
	`<b>Chosen teams</b>: each player picks one of their own teams in a window that opens when they join. ` +
	`The raid starts once all 3 have picked.`,
	`A chosen team has 3 to 6 Pok&eacute;mon (Doubles Ubers rules) with at most 2 restricted legendaries. ` +
	`You see the boss, then choose which 3 to bring in.`,
	`The boss gets 10% more HP for each restricted legendary the party brings in, random teams included.`,
	`The host's choice counts for the whole party.`,
];
/** "?" next to Game mode, Team Raid */
const GAME_MODE_RULES = [
	`<b>Standard</b>: the faster your right answer, the more damage your move does.`,
	`<b>Speed Priority</b>: the same damage, and a right answer in time for 2x (25 seconds, or 40 on MATHCOUNTS, scaled if the host changed the time) also gives your ` +
	`move <b>+1 priority</b> that turn. It goes before the boss's usual moves, however fast the boss is.`,
	`Everyone who's fast enough gets it, bots included. Between two moves with the same priority, the faster Pok&eacute;mon goes first as usual.`,
	`The host's choice counts for the whole party.`,
];
/** "?" next to Teams, on the 1v1 tabs */
const CHOSEN_RULES = [
	`<b>Random Battle</b>: you both get a random team.`,
	`<b>Your own team</b>: the start buttons open Showdown's window, where you pick any format and one of your saved teams. ` +
	`Build them in the Teambuilder first.`,
	`It works on 1v1 Battle, Skills and Blitz, so you can play all three in any format.`,
	`You only meet players searching in the same mode and format.`,
];
/** "?" on the timer row */
const TIME_RULES = [
	`<b>Time</b>: how long you get for each problem. Pick a multiplier, or one limit for every problem. For any other number, type ` +
	`<code>/quiztime 1.25x</code> or <code>/quiztime 75</code>.`,
	`It counts from your next battle. It's only your clock, and your opponent sees what you picked. In a Team Raid, the host's time is ` +
	`for the whole party, and the time limits for 2x and 1x damage stretch or shrink with it.`,
	`Ranked and tournament battles always have the normal time. Blitz is always ${QuizGate.BLITZ_SECONDS} seconds, and Team Meteor ` +
	`${TeamRaid.METEOR_SECONDS}.`,
	`Problems you had extra time for don't change your math rating.`,
	`<b>Time warning</b>: the clock flashes red when this much time is left, or at half time on a very short problem. It works in every ` +
	`mode, and you can change it during a battle with <code>/quizwarning 20</code> or <code>/quizwarning off</code>.`,
];
/** "?" next to If you miss, on 1v1 Battle and Blitz */
const MISS_RULES = [
	`What a wrong answer, a skip or running out of time does to your move.`,
	`<b>Random move</b>: a random one of your moves, at ${QuizMiss.MISS_DAMAGE.random}x damage.`,
	`<b>Your move</b>: the move you picked, at ${QuizMiss.MISS_DAMAGE.picked}x damage. Status moves, one-hit KOs, Bide and moves that hit on a later turn, like ` +
	`Future Sight, still become a random move.`,
	`Either way, you don't Mega Evolve, Terastallize, Dynamax or use a Z-Move that turn, and a wrong answer still gives your opponent a stat boost.`,
	`Missing the problem for a switch always means a random move.`,
	`It's only for you, and counts from your next problem. During a battle, type <code>/quizmiss picked</code> or <code>/quizmiss random</code>.`,
	`Skills and Team Raid have their own rules for misses.`,
];
/** The page each "?" opens on a tap: its title and its own lines, and which side of the card it's on. */
const HELP_PAGES: Record<Exclude<HelpView, 'rules'>, { title: string, rules: string[], mode: Mode }> = {
	botrules: { title: `Battle ${QuizBot.BOT_NAME}`, rules: BOT_RULES, mode: 'battle' },
	setrules: { title: 'Question set for the whole party', rules: SET_RULES, mode: 'raid' },
	teamrules: { title: 'Random or chosen teams', rules: TEAM_RULES, mode: 'raid' },
	gamemoderules: { title: 'Game mode', rules: GAME_MODE_RULES, mode: 'raid' },
	chosenrules: { title: 'Format and team', rules: CHOSEN_RULES, mode: 'battle' },
	timerules: { title: 'Time and warning', rules: TIME_RULES, mode: 'battle' },
	missrules: { title: 'If you miss', rules: MISS_RULES, mode: 'battle' },
};

/**
 * Small "?" button: hovering shows the rules as a native tooltip (the client keeps title on chat HTML). Phones have no
 * hover, so a tap opens a view with the same lines, and only those.
 */
function helpIcon(view: HelpView, rules: string[]) {
	// the lines are HTML already: drop the tags, keep the entities
	const title = rules.map(rule => `&bull; ${rule.replace(/<[^>]+>/g, '').replace(/"/g, '&quot;')}`).join('&#10;');
	return `<button class="button" name="send" value="/amchome view ${view}" aria-label="Rules" title="${title}" ` +
		`style="font-size:8pt;font-weight:bold;line-height:1;padding:2px 5px;border-radius:9px;vertical-align:middle;cursor:help">?</button>`;
}

/** 1v1 Battle and Skills: the same problems, but Skills has its own formats and rules. */
function battleSettings(userid: string, mode: 'battle' | 'skills' = 'battle') {
	const level = QuizGate.getLevel(userid);
	const famat = QuizGate.getFamat(userid);
	let count = 0;
	try {
		count = QuizGate.questionCount(level, userid);
	} catch {}
	const note = count ? '' :
		`No problems match this yet. Try another ${level === 'famat' ? 'test or division' : 'level'}.`;
	const levels = QuizGate.LEVELS.map(l => [l, levelLabel(l)] as [string, string]);
	const skills = mode === 'skills';
	// one blue button, "Problems (1133): AMC 10", that opens the list
	let problems = `<div>${step(userid, 2)}${menuStrut(ACTIVE_STYLE)}` +
		`${QuizGate.picker(`Problems (${count})`, levels, level, l => `/amchome level ${l}`, ACTIVE_STYLE, true)}${teamsMenu(userid, mode)}</div>`;
	if (level === 'famat') {
		let divisions: string[] = QuizGate.FAMAT_DIVISIONS;
		let tests: string[] = QuizGate.FAMAT_TESTS;
		try {
			divisions = QuizGate.famatDivisions();
			tests = QuizGate.famatTests(famat.division);
		} catch {}
		const d = famat.division || 'any', t = famat.test || 'any';
		problems += `${THIN_LINE}<div>` +
			QuizGate.picker('Division', divisionOptions(divisions), d, v => `/amchome famat ${v}|${t}`) +
			QuizGate.picker('Test', testOptions(tests, 'Any test', famat.test), t, v => `/amchome famat ${d}|${v}`) +
			`</div>`;
	}
	const difficulty = QuizBot.getDifficulty(userid);
	const formatName = skills ? 'Skills' : 'Random Battle';
	const people = peopleBox(userid, mode, formatName);
	const bot = botBox(userid, mode, skills ? `/quizbot ${difficulty}, ${QuizSkills.SKILLS_FORMAT_ID}` : '/quizbot', formatName);
	return (skills ? `<div>The harder a question is for you, the more damage a right answer does.</div>` : ``) +
		THICK_LINE + problems + warning(note) + THICK_LINE + people + THIN_LINE + bot;
}

function blitzSettings(userid: string) {
	const count = QuizGate.inYears(QuizGate.blitzBank(), userid).length;
	const note = count ? '' : 'MATHCOUNTS problems are missing on this server (data/mathcounts).';
	const format = QuizGate.BLITZ_FORMAT_ID;
	const problems = `${menuStrut(ACTIVE_STYLE)}${problemsLabel(userid, count)} MATHCOUNTS Sprint and Countdown, ${QuizGate.BLITZ_SECONDS} seconds each ${teamsMenu(userid, 'blitz')}`;
	return `<div>Fast 1v1: type the answer to land your move.</div>` +
		THICK_LINE + problems + warning(note) + THICK_LINE +
		peopleBox(userid, 'blitz', 'Blitz') + THIN_LINE +
		botBox(userid, 'blitz', `/quizbot ${QuizBot.getDifficulty(userid)}, ${format}`, 'Blitz');
}

/** Standard or Speed Priority: the raid host's choice, like the teams. */
function gameModeMenu(userid: string, minWidth = 0) {
	const menu = QuizGate.picker('Game mode', Object.entries(TeamRaid.GAME_MODES), TeamRaid.getGameMode(userid),
		value => `/amchome raidmode ${value}`, ACTIVE_STYLE, true, minWidth);
	return `<span style="display:inline-block;vertical-align:top">${menu}${menuStrut(ACTIVE_STYLE)}` +
		`${helpIcon('gamemoderules', GAME_MODE_RULES)}</span>`;
}

function raidSettings(userid: ID) {
	// in someone else's lobby, their set is what counts; hosting, yours applies to your lobby right away
	const lobby = TeamRaid.findLobby(userid);
	const guest = lobby && lobby.host !== userid ? lobby : null;
	const division = guest ? guest.division : TeamRaid.getDivision(userid);
	const test = guest ? guest.test : TeamRaid.getTest(userid);
	const year = guest ? guest.year || 0 : TeamRaid.getYear(userid);
	let divisions: string[] = [];
	let tests: string[] = [];
	let years: number[] = [];
	let count = 0;
	let note = '';
	try {
		const order = (d: string) => (QuizGate.FAMAT_DIVISIONS.indexOf(d) + 1) || 99;
		divisions = TeamRaid.divisions().sort((a, b) => order(a) - order(b));
		tests = TeamRaid.tests(division);
		years = TeamRaid.years(division);
		if (year && !years.includes(year)) years.push(year);
		count = TeamRaid.questionCount(division, test, year);
		if (!count) {
			note = 'No Team questions match this exact set yet, so rounds fall back to the same competition, then the division.';
		}
	} catch {
		note = 'Team question data is missing on this server (data/famat/team.idx or data/mathcounts).';
	}
	const teams = guest ? guest.teams || 'random' : TeamRaid.getTeamMode(userid);
	let html = `<div>3 players vs. a raid boss on FAMAT or MATHCOUNTS Team questions.</div>`;
	let set: string;
	if (guest) {
		const hostName = esc(Users.get(guest.host)?.name || guest.host);
		// a guest has no menus, so spell out what the host picked
		const picked = [teams === 'chosen' ? 'Chosen teams' : 'Random teams', division ? shortDivision(division) : 'All FAMAT',
			shortTest(test, 'Any competition'), year ? `${year}` : 'Any year', TeamRaid.GAME_MODES[guest.mode || 'standard']];
		const clock = QuizTime.getClock(guest.host);
		if (clock) picked.push(QuizTime.clockName(clock));
		set = `<div>${problemsLabel(userid, count)} <b>${picked.map(esc).join(' | ')}</b></div>` +
			`<div style="margin-top:4px"><small>You're in <b>${hostName}</b>'s raid lobby. ${hostName} is the host and picks this set ` +
			`for everyone.</small> ${button('/raid card', 'Show raid card', { small: true })} ` +
			`${button('/raid leave', 'Leave lobby', { small: true })}</div>`;
	} else {
		const d = division || 'any', t = test || 'any', y = year ? `${year}` : 'any';
		const yearOptions: [string, string][] = [['any', 'Any year'], ...years.map(n => [`${n}`, `${n}`] as [string, string])];
		const pick = (dv: string, tv: string, yv: string) => `/amchome raidset ${dv}|${tv}|${yv}`;
		const mathcounts = division === TeamRaid.MATHCOUNTS;
		// MATHCOUNTS is a division to the raid code, but a contest of its own to players, so it's in the Problems menu. Changing
		// contest starts from its whole set, since neither has the other's competitions; the active one keeps your picks.
		// Problems and Teams are as wide as each other, so the "?" next to them line up when a narrow chat puts them on two rows
		const menuWidth = mathcounts ? 275 : 235;
		const contests = QuizGate.picker(`Problems (${count})`, [['any', 'FAMAT Team'], [TeamRaid.MATHCOUNTS, 'MATHCOUNTS Team']],
			mathcounts ? TeamRaid.MATHCOUNTS : 'any', v => pick(v, 'any', 'any'), ACTIVE_STYLE, true, menuWidth);
		const famatDivisions = divisions.filter(v => v !== TeamRaid.MATHCOUNTS);
		const menus = [
			mathcounts ? '' :
			QuizGate.picker('Division', divisionOptions(famatDivisions), d, v => pick(v, t, y)),
			mathcounts ? QuizGate.picker('Level', testOptions(tests, 'Any level', test), t, v => pick(d, v, y)) :
			QuizGate.picker('Competition', testOptions(tests, 'Any competition', test), t, v => pick(d, v, y)),
			QuizGate.picker('Year', yearOptions, y, v => pick(d, t, v)),
		];
		const stepNumber = step(userid, 2);
		set = `<div>${stepNumber}<div style="display:inline-block;vertical-align:top${stepNumber && ';max-width:90%'}">` +
			`${menuStrut(ACTIVE_STYLE)}${contests}${helpIcon('setrules', SET_RULES)} ${teamsMenu(userid, 'raid', menuWidth)} ` +
			`${gameModeMenu(userid, menuWidth)}</div></div>` +
			`${THIN_LINE}<div>${menus.join('')}</div>`;
	}
	html += THICK_LINE + set + warning(note);
	if (!guest) html += THICK_LINE;
	if (!guest && lobby) {
		// with a raid open, this row leads back to it, or closes it so you can start over
		html += `<div><b>Start:</b> your raid is open (${TeamRaid.partySize(lobby)}/3 players) ` +
			`${button('/raid card', 'Show raid card')} ${button('/raid cancel', 'Close raid')}</div>`;
	} else if (!guest) {
		html += startBox('people', `${step(userid, 3)}<b>&#128101; Raid with other people</b>`, startButton('people', sendAttributes('/raid new'),
			'Start Raid', 'Opens a lobby for 2 more players') + inviteMenu(userid, 'raid')) + THIN_LINE +
			startBox('bot', `${step(userid, 3)}<b>&#129302; Raid with bots</b>`, startButton('bot', sendAttributes('/raid solo'),
				'&#129302; Raid with Jim Bot &amp; Crackers', 'The bots are your teammates'));
	}
	return html;
}

function rulesView(title: string, rules: string[]) {
	return `<p style="margin:4px 0"><b>${title}</b></p>` + rules.map(rule => `&bull; ${rule}`).join('<br />');
}

function commandRow(buttons: string, text: string) {
	return `<div style="margin:4px 0">${buttons} <small>${text}</small></div>`;
}
function inputForm(cmd: string, field: string, placeholder: string, label: string) {
	return `<form data-submitsend="${esc(cmd)} {${field}}" style="display:inline">` +
		`<input name="${field}" class="textbox" placeholder="${esc(placeholder)}" style="width:110px" /> ` +
		`<button class="button" type="submit" style="${SMALL_STYLE}">${esc(label)}</button></form>`;
}
const STATS_COMMANDS = 'your stats and every question you\'ve answered, or only the ones you missed.';
const LEADERBOARD_COMMANDS = 'everyone\'s rank, by math rating or battle rating.';
const STUDY_COMMANDS = 'practice the questions you missed, or any AIME problem, with no clock.';
const TIME_COMMANDS = [
	commandRow(`<code>/quiztime 1.5x</code>, <code>/quiztime 90</code>, <code>/quiztime normal</code>`, 'same as Time in the &#9881;&#65039; settings, with any number.'),
	commandRow(`<code>/quizwarning 20</code>, <code>/quizwarning off</code>`, 'same as Time warning in the settings. Works during a battle too.'),
];
const MISS_COMMAND = commandRow(`<code>/quizmiss picked</code>, <code>/quizmiss random</code>`,
	'same as If you miss in the settings. Works during a battle too.');
function commandsView(mode: Mode) {
	const small = { small: true };
	if (mode === 'raid') {
		const rows = [
			commandRow(button('/raid new', 'Start Raid', small),
				'opens a lobby in this room; the raid starts when 3 players are in. ' +
				'Or search <b>[Gen 9] AMC Random Team Raid</b> in Find a battle (the first player matched is the host).'),
			commandRow(`<code>/raid teams random</code>, <code>/raid teams chosen</code>`, 'same as the Teams buttons.'),
			commandRow(`<code>/raid mode standard</code>, <code>/raid mode speed</code>`, 'same as the Game mode menu.'),
			commandRow(inputForm('/raid invite', 'username', 'Username', 'Invite'),
				'sends them a PM with a Join button (also works in a raid battle waiting for players).'),
			commandRow(button('/raid solo', 'Raid with the bots', small),
				'starts a raid with Jim Bot and Crackers. <code>/raid addbot Crackers</code> adds just one to your lobby.'),
			commandRow(inputForm('/raid join', 'host', 'Host', 'Join'), 'joins someone\'s lobby.'),
			commandRow(`${button('/raid leave', 'Leave lobby', small)} ${button('/raid cancel', 'Close my lobby', small)}`, ''),
			...TIME_COMMANDS,
			commandRow(`${button('/raid divisions', 'List divisions', small)} ${button('/raid tests', 'List competitions', small)}`,
				'shows how many Team questions each one has.'),
			commandRow(`<code>/mystats</code>, <code>/missed</code>`, STATS_COMMANDS),
			commandRow(`<code>/study</code>`, STUDY_COMMANDS),
			commandRow(`<code>/leaderboard</code>`, LEADERBOARD_COMMANDS),
		];
		return `<p style="margin:4px 0"><b>Team Raid commands</b></p>${rows.join('')}` +
			`<div style="margin-top:4px"><small>With friends: challenge one of them in <b>[Gen 9] AMC Team Raid</b> ` +
			`(your own teams) or the random-teams format, then invite the third player. ` +
			`Typed versions: <code>/raid division [name]</code>, <code>/raid test [name]</code>, ` +
			`<code>/help raid</code>.</small></div>`;
	}
	if (mode === 'blitz') {
		const rows = [
			commandRow(`<code>/answer 3/4</code>, <code>/skip</code>`, 'answer or skip the problem (the box on the card does the same).'),
			commandRow(button('/join view-amcquiz', 'Big problem view', small), 'opens the current problem in a wide tab.'),
			commandRow(`<code>/quizbot [auto|easy|normal|hard], ${QuizGate.BLITZ_FORMAT_ID}</code>`, `plays Blitz against ${QuizBot.BOT_NAME}.`),
			TIME_COMMANDS[1],
			MISS_COMMAND,
			commandRow(`<code>/quizreview</code>`, 'in a battle room, shows the review again.'),
			commandRow(`<code>/mystats</code>, <code>/missed</code>`, STATS_COMMANDS),
			commandRow(`<code>/study</code>`, STUDY_COMMANDS),
			commandRow(`<code>/leaderboard</code>`, LEADERBOARD_COMMANDS),
			commandRow(`<code>/rating [user]</code>`, 'math rating (picks your questions) and battle rating (ranked).'),
		];
		return `<p style="margin:4px 0"><b>Blitz commands</b></p>${rows.join('')}`;
	}
	const rows = [
		commandRow(`<code>/answer A-E</code> (or <code>/answer 3/4</code> for Target, <code>/answer 42</code> for AIME), <code>/skip</code>`,
			'answer or skip the problem blocking your move or switch (the buttons do the same).'),
		commandRow(button('/join view-amcquiz', 'Big problem view', small), 'opens the current problem in a wide tab.'),
		commandRow(`<code>/quizlevel 8|10|12|mix|famat|target|aime</code>`, 'same as the Problems menu.'),
		commandRow(`<code>/famatdivision [name]</code>, <code>/famattest [name]</code>`,
			'same as the FAMAT buttons; short forms like "alg 2" or "feb reg" work.'),
		...TIME_COMMANDS,
		...(mode === 'skills' ? [] : [MISS_COMMAND]),
		commandRow(`<code>/quizreview</code>`, 'in a battle room, shows the review again.'),
		commandRow(`<code>/mystats</code>, <code>/missed</code>`, STATS_COMMANDS),
		commandRow(`<code>/study</code>`, STUDY_COMMANDS),
		commandRow(`<code>/leaderboard</code>`, LEADERBOARD_COMMANDS),
		commandRow(`<code>/rating [user]</code>`, 'math rating (picks your questions) and battle rating (ranked).'),
		commandRow(`&#128681; Report`, 'on any problem card or review row: flag missing answer choices, a wrong answer key, a cut-off picture...'),
		commandRow(button('/feedback', 'Send feedback', small), 'a bug, an idea, anything else, straight to the admins.'),
		commandRow(`<code>/quizbot [auto|easy|normal|hard]</code>`,
			`starts a Random Battle against ${QuizBot.BOT_NAME} (<code>/quizbot hard, gen8randombattle</code> for another format).`),
	];
	if (mode === 'skills') {
		rows.push(commandRow(`<code>/quizbot hard, ${QuizSkills.SKILLS_FORMAT_ID}</code>`, `plays Skills against ${QuizBot.BOT_NAME}.`));
	}
	return `<p style="margin:4px 0"><b>${MODE_NAMES[mode]} commands</b></p>${rows.join('')}`;
}

export function renderHome(userid: string, note = '') {
	const state = getState(userid);
	state.searching = searchingFor(userid);
	const toggle = button('/amchome mode battle', '⚔️ 1v1 Battle', { active: state.mode === 'battle' }) + ' ' +
		button('/amchome mode skills', '🧠 Skills', { active: state.mode === 'skills' }) + ' ' +
		button('/amchome mode blitz', '⚡ Blitz', { active: state.mode === 'blitz' }) + ' ' +
		button('/amchome mode raid', '🛡️ Team Raid', { active: state.mode === 'raid' });
	const modeRules = { battle: BATTLE_RULES, skills: SKILLS_RULES, blitz: BLITZ_RULES, raid: RAID_RULES }[state.mode];
	// one small title line: rooms that show the card on joining leave out their intro (see getIntroMessage in rooms.ts)
	// the buttons stay together: in a chat too narrow for the whole line, all three go under the title
	const main = state.view === 'main';
	const header = `<div>${main ? settingsGear(!!state.settingsOpen) : ''}<b>📐 AMC Showdown setup</b> <span style="white-space:nowrap">${button('/mystats', '📊 My stats', { small: true })} ` +
		`${button('/study', '📖 Study', { small: true })} ${button('/leaderboard', '🏆 Ranks', { small: true })}</span></div>` +
		`${main && state.settingsOpen ? settingsBox(userid, state.mode) : ''}${THIN_LINE}`;
	let body: string;
	if (state.view === 'main') {
		// guests have nothing saved, and a new player has 3 steps to read first
		const goals = Users.get(userid)?.named !== false && Onboarding.getStage(userid) !== 'welcome';
		body = `${goals ? goalsBox(userid) : ''}<div style="margin:6px 0">${step(userid, 1)}${toggle} ${helpIcon('rules', modeRules)}</div>`;
		if (state.mode === 'raid') body += raidSettings(userid as ID);
		else body += state.mode === 'blitz' ? blitzSettings(userid) : battleSettings(userid, state.mode);
	} else {
		body = `<div style="margin:6px 0">${button('/amchome view main', '← Back', { small: true })} ` +
			`<small>${MODE_NAMES[state.mode]}</small></div>` +
			(state.view === 'commands' ? commandsView(state.mode) :
			state.view !== 'rules' ? rulesView(HELP_PAGES[state.view].title, HELP_PAGES[state.view].rules) :
			state.mode === 'raid' ? rulesView('Team Raid rules', RAID_RULES) :
			state.mode === 'skills' ? rulesView('Skills rules', SKILLS_RULES) :
			state.mode === 'blitz' ? rulesView('Blitz rules', BLITZ_RULES) : rulesView('How it works', BATTLE_RULES));
	}
	// the version is which update the server is running, so it's easy to check that a restart picked up a new one
	// clicking it opens the details, and clicking it again closes them
	const links = [footerLink(state.versionOpen ? '/amcversion hide' : '/amcversion', AmcVersion.shortLabel())];
	if (state.view === 'main') {
		links.unshift(footerLink('/tutorial', 'Tutorial'), footerLink('/amchome view commands', 'Commands'), footerLink('/feedback', 'Feedback'));
	}
	const footer = section(`<div style="text-align:right;opacity:0.7">${links.join(' &nbsp;&middot;&nbsp; ')}</div>`);
	const isNew = state.view === 'main' && Onboarding.getStage(userid) === 'welcome';
	const isGuest = state.view === 'main' && Users.get(userid)?.named === false;
	const top = isGuest ? nameTip(userid) : isNew ? welcomeSteps(userid) : '';
	return `<div class="infobox"${top ? ` style="border:3px solid ${WELCOME_COLOR}"` : ''}>${top}` +
		`${header}${body}${warning(note)}${footer}</div>`;
}

/** How long a second press of Showdown's Battle! button counts as "search anyway" */
const SEARCH_ANYWAY_MS = 2 * 60 * 1000;
/** userid -> the last format their Battle! button was stopped for, and when */
const stoppedSearches = new Map<string, { format: ID, time: number }>();

/**
 * Showdown's own Battle! button skips the card, where the mode, problems and teams are picked. The server can't change how
 * that button looks, so the first press brings up the card and a note instead of searching. Pressing it again for the
 * same format searches. Returns true if it stopped the search.
 */
export function sendToCard(context: Chat.CommandContext, format: ID) {
	const { user, connection } = context;
	// without a room for the card there's nowhere to send them, and a wrong format gets its usual error
	const home = Rooms.get(homeRooms()[0]);
	if (!home || !user.named || !Dex.formats.get(format).searchShow) return false;
	const last = stoppedSearches.get(user.id);
	stoppedSearches.delete(user.id);
	if (last?.format === format && Date.now() - last.time < SEARCH_ANYWAY_MS) return false;
	stoppedSearches.set(user.id, { format, time: Date.now() });
	context.parse('/amchome');
	connection.send(`|popup||html|<b style="font-size:12pt">Start from your setup card</b><br />` +
		`It's in the <b>${esc(home.title)}</b> tab. Pick your mode, problems and teams there, then press one of its big start buttons.` +
		`<br /><br /><small>Only want a quick search with your current problems? Press <b>Battle!</b> again.</small>`);
	return true;
}

/** Someone's raid lobby opened, changed or closed: redraw their card if it's showing the Team Raid settings. */
TeamRaid.lobbyEvents.onChange = userid => {
	const state = states.get(userid);
	if (state?.mode !== 'raid' || state.view !== 'main' || !state.roomid) return;
	const room = Rooms.get(state.roomid);
	if (room) Users.get(userid)?.sendTo(room, `|uhtmlchange|${UHTML_ID}|${renderHome(userid)}`);
};

/** A right answer or the end of a battle: redraw the card, and say in the battle if a challenge is done or a streak got longer. */
QuizGoals.events.onNews = (userid, battle, news) => {
	const user = Users.get(userid);
	if (!user) return;
	const roomid = battle && [...user.inRooms].find(id => QuizAnswers.battleId(id) === battle);
	if (roomid && news.length) user.sendTo(roomid, `|html|<div class="infobox">${news.map(line => `<div><b>${line}</b></div>`).join('')}</div>`);
	const state = states.get(userid);
	if (state?.roomid && state.view === 'main') user.sendTo(state.roomid, `|uhtmlchange|${UHTML_ID}|${renderHome(userid)}`);
};

/** The rooms that show the card to everyone who joins. */
function homeRooms(): string[] {
	return (Config as any).amchomerooms ?? ['lobby'];
}
/** A new player started a battle or skipped the welcome: take it off their card. */
Onboarding.events.onChange = userid => {
	const roomid = states.get(userid)?.roomid;
	if (roomid) Users.get(userid)?.sendTo(roomid, `|uhtmlchange|${UHTML_ID}|${renderHome(userid)}`);
};
/** Picking a name: a new one gets the card again, at the bottom, with the welcome on it. Any other just gets its own card. */
export const loginfilter: Chat.LoginFilter = user => {
	if (!user.named || user.namelocked) return;
	const isNew = Onboarding.welcome(user.id);
	const state = getState(user.id);
	if (isNew) state.view = 'main';
	for (const roomid of homeRooms()) {
		if (!user.inRooms.has(roomid as RoomID)) continue;
		state.roomid = roomid as RoomID;
		user.sendTo(state.roomid, `|uhtml${isNew ? '' : 'change'}|${UHTML_ID}|${renderHome(user.id)}`);
	}
};

/** A challenge this player sent was opened, answered or cancelled: their invite list shows who's invited. */
Ladders.challenges.onChange = userid => {
	const state = states.get(userid);
	if (!state?.inviteOpen || state.view !== 'main' || !state.roomid) return;
	Users.get(userid)?.sendTo(state.roomid, `|uhtmlchange|${UHTML_ID}|${renderHome(userid)}`);
};

/** A search started, was cancelled or found someone: the green button turns into Cancel, or back. */
Ladders.onSearchUpdate = userid => {
	const state = states.get(userid);
	if (!state?.roomid || state.view !== 'main' || (state.searching || '') === searchingFor(userid)) return;
	Users.get(userid)?.sendTo(state.roomid, `|uhtmlchange|${UHTML_ID}|${renderHome(userid)}`);
};

/** Change a raid setting quietly, and redraw the lobby the user hosts, if any. */
function setRaidFilter(
	userid: ID, division: string, test: string, year = TeamRaid.getYear(userid), keep = false
) {
	// a competition or year with nothing in the new choice goes back to "any", like /raid division,
	// except from the dropdowns (keep), which set exactly what was picked and only say what rounds fall back to
	const fit = TeamRaid.fitFilter(division, test, year, keep);
	({ test, year } = fit);
	TeamRaid.setDivision(userid, division);
	TeamRaid.setTest(userid, test);
	TeamRaid.setYear(userid, year);
	const lobby = TeamRaid.lobbies.get(userid);
	if (lobby) {
		lobby.division = division;
		lobby.test = test;
		lobby.year = year;
		TeamRaid.updateLobbyCard(lobby);
	}
	return fit.notes.join(' ');
}

export const commands: Chat.ChatCommands = {
	amc: 'amchome',
	async amchome(target, room, user, connection) {
		// typed in a PM or the console: show the card in the lobby (joining it if needed)
		if (!room) {
			const roomid = homeRooms()[0] || 'lobby';
			const home = Rooms.get(roomid);
			if (!home) throw new Chat.ErrorMessage(`Use /amchome in a chat room, like the lobby.`);
			if (!user.inRooms.has(home.roomid)) user.joinRoom(home.roomid, connection);
			getState(user.id).view = 'main';
			getState(user.id).roomid = home.roomid;
			connection.sendTo(home, `|uhtml|${UHTML_ID}|${renderHome(user.id)}`);
			return;
		}
		const state = getState(user.id);
		state.roomid = room.roomid;
		const [action, ...rest] = target.trim().split(' ');
		const arg = rest.join(' ');
		let note = '';
		if (!toID(action)) {
			state.view = 'main';
			return this.sendReply(`|uhtml|${UHTML_ID}|${renderHome(user.id)}`);
		}
		try {
			switch (toID(action)) {
			case 'mode':
				state.mode = Object.hasOwn(MODE_NAMES, toID(arg)) ? toID(arg) as string as Mode : 'battle';
				state.view = 'main';
				break;
			case 'view': {
				const view: string = toID(arg);
				if (Object.hasOwn(HELP_PAGES, view)) {
					state.view = view as keyof typeof HELP_PAGES;
					// these two are on every 1v1 tab and the timer's is on all of them, so Back returns to the one you came from
					if (view !== 'timerules' && (!['botrules', 'chosenrules', 'missrules'].includes(view) || state.mode === 'raid')) state.mode = HELP_PAGES[state.view].mode;
				} else {
					state.view = view === 'rules' || view === 'commands' ? view : 'main';
				}
				break;
			}
			case 'teams': {
				const mode = TeamRaid.parseTeamMode(arg);
				if (!mode) throw new Chat.ErrorMessage(`Usage: /amchome teams random, or /amchome teams chosen`);
				teamModes.set(user.id, mode);
				TeamPicker.close(user);
				break;
			}
			case 'raidmode': {
				state.mode = 'raid';
				const mode = TeamRaid.parseGameMode(arg);
				if (!mode) throw new Chat.ErrorMessage(`Usage: /amchome raidmode standard, or /amchome raidmode speed`);
				const lobby = TeamRaid.findLobby(user.id);
				if (lobby && lobby.host !== user.id) {
					throw new Chat.ErrorMessage(`Only the raid host picks the game mode for this lobby.`);
				}
				TeamRaid.setGameMode(user.id, mode);
				if (lobby) {
					lobby.mode = mode;
					TeamRaid.updateLobbyCard(lobby);
				}
				break;
			}
			case 'raidteams': {
				state.mode = 'raid';
				const mode = TeamRaid.parseTeamMode(arg);
				if (!mode) throw new Chat.ErrorMessage(`Usage: /amchome raidteams random, or /amchome raidteams chosen`);
				const lobby = TeamRaid.findLobby(user.id);
				if (lobby && lobby.host !== user.id) {
					throw new Chat.ErrorMessage(`Only the raid host picks random or chosen teams for this lobby.`);
				}
				TeamRaid.setTeamMode(user.id, mode);
				if (lobby) {
					TeamRaid.setLobbyTeams(lobby, mode);
					const error = TeamRaid.startIfReady(lobby);
					if (error) note = `Couldn't start the raid: ${error}`;
				}
				break;
			}
			case 'level': {
				const level = QuizGate.parseLevel(arg);
				if (!level) throw new Chat.ErrorMessage(`Usage: /amchome level 8, 10, 12, mix, famat or target`);
				QuizGate.setLevel(user.id, level);
				room.battle?.refreshQuizSetup(user);
				break;
			}
			case 'division': {
				const division = QuizGate.parseDivision(arg);
				if (division === null) throw new Chat.ErrorMessage(`Unknown FAMAT division "${arg}".`);
				QuizGate.setFamat(user.id, { division });
				QuizGate.setLevel(user.id, 'famat');
				room.battle?.refreshQuizSetup(user);
				break;
			}
			case 'test': {
				const test = QuizGate.parseTest(arg);
				if (test === null) throw new Chat.ErrorMessage(`Unknown FAMAT test "${arg}".`);
				QuizGate.setFamat(user.id, { test });
				QuizGate.setLevel(user.id, 'famat');
				room.battle?.refreshQuizSetup(user);
				break;
			}
			case 'famat': {
			// the Division/Test menus: "division|test"
				const [divText, testText] = arg.split('|');
				const division = QuizGate.parseDivision(divText || '');
				const test = QuizGate.parseTest(testText || '');
				if (division === null || test === null) throw new Chat.ErrorMessage(`Unknown FAMAT division or test "${arg}".`);
				// set exactly what was picked; the card says if nothing matches
				QuizGate.setFamat(user.id, { division, test });
				QuizGate.setLevel(user.id, 'famat');
				room.battle?.refreshQuizSetup(user);
				break;
			}
			case 'bot': {
				const difficulty = QuizBot.parseDifficulty(arg);
				if (!difficulty) throw new Chat.ErrorMessage(`Usage: /amchome bot auto, easy, normal or hard`);
				QuizBot.setDifficulty(user.id, difficulty);
				break;
			}
			case 'time': {
				const clock = QuizTime.parseClock(arg);
				if (clock === undefined) throw new Chat.ErrorMessage(`Usage: /amchome time ${QuizTime.CLOCK_USAGE}`);
				QuizTime.setClock(user.id, clock);
				const lobby = TeamRaid.lobbies.get(user.id);
				if (lobby) TeamRaid.updateLobbyCard(lobby);
				break;
			}
			case 'warning': {
				const seconds = QuizTime.parseWarning(arg);
				if (seconds === null) throw new Chat.ErrorMessage(`Usage: /amchome warning ${QuizTime.WARNING_USAGE}`);
				QuizTime.setWarning(user.id, seconds);
				break;
			}
			case 'miss': {
				const miss = QuizMiss.parseMiss(arg);
				if (!miss) throw new Chat.ErrorMessage(`Usage: /amchome miss ${QuizMiss.MISS_USAGE}`);
				QuizMiss.setMiss(user.id, miss);
				break;
			}
			case 'challenge': {
				const { challenge } = QuizGoals.challengeFor(user.id, toID(arg) === 'week' ? 'week' : 'day');
				if (challenge.setup) setUpChallenge(user.id, challenge.setup);
				state.view = 'main';
				break;
			}
			case 'settings':
				state.settingsOpen = !state.settingsOpen;
				state.view = 'main';
				break;
			case 'invites':
				state.inviteOpen = toID(arg) === 'refresh' || !state.inviteOpen;
				break;
			case 'invite': {
				const target = Users.get(arg);
				if (state.mode === 'raid' || !target?.connected) {
					throw new Chat.ErrorMessage(target ? `Use /raid invite ${target.name} for a raid.` : `"${arg}" is not online.`);
				}
				// random teams: one left from an earlier battle would get the challenge rejected
				user.battleSettings.team = '';
				await this.parse(`/challenge ${target.id}, ${randomFormat(state.mode)}`);
				break;
			}
			case 'raidset': {
			// the Division/Competition/Year menus: "division|competition|year"
				state.mode = 'raid';
				const lobby = TeamRaid.findLobby(user.id);
				if (lobby && lobby.host !== user.id) {
					throw new Chat.ErrorMessage(`Only the raid host picks the question set for this lobby.`);
				}
				const [divText, testText, yearText] = arg.split('|');
				try {
					const division = TeamRaid.parseDivision(divText || '');
					const test = TeamRaid.parseTest(testText || '');
					const year = TeamRaid.parseYear(yearText || '');
					if (division === null && divText === TeamRaid.MATHCOUNTS) {
						// it's always in the menu, so say why it can't be picked
						note = `MATHCOUNTS Team questions are missing on this server (data/mathcounts).`;
						break;
					}
					if (division === null || test === null || year === null) {
						throw new Chat.ErrorMessage(`Unknown division, competition or year "${arg}".`);
					}
					note = setRaidFilter(user.id, division, test, year, true);
				} catch (err: any) {
					if (err instanceof Chat.ErrorMessage) throw err;
					note = `Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`;
				}
				break;
			}
			case 'raid': {
				const [what, ...valueParts] = arg.split(' ');
				const value = valueParts.join(' ');
				state.mode = 'raid';
				try {
					if (toID(what) === 'division') {
						const division = TeamRaid.parseDivision(value);
						if (division === null) throw new Chat.ErrorMessage(`Unknown division "${value}".`);
						note = setRaidFilter(user.id, division, TeamRaid.getTest(user.id));
					} else if (toID(what) === 'test') {
						const test = TeamRaid.parseTest(value);
						if (test === null) throw new Chat.ErrorMessage(`Unknown competition "${value}".`);
						note = setRaidFilter(user.id, TeamRaid.getDivision(user.id), test);
					}
				} catch (err: any) {
					if (err instanceof Chat.ErrorMessage) throw err;
					note = `Team question data is missing on this server (data/famat/team.idx or data/mathcounts).`;
				}
				break;
			}
			default:
				throw new Chat.ErrorMessage(`Usage: /amchome (opens the AMC Showdown card)`);
			}
		} catch (err: any) {
			// show the problem on the card and redraw it: the client swaps a submitted form for "Submitted!",
			// so without a redraw the dropdowns would be gone
			if (!(err instanceof Chat.ErrorMessage)) throw err;
			note = err.message;
		}
		this.sendReply(`|uhtmlchange|${UHTML_ID}|${renderHome(user.id, note)}`);
	},
	tutorial(target, room, user) {
		const action = toID(target);
		if (action === 'close') {
			// the client removes a box that's changed to nothing
			return this.sendReply(`|uhtmlchange|amctip|`);
		}
		if (action === 'skip') {
			Onboarding.setStage(user.id, 'done');
			return;
		}
		if (action) return this.parse('/help tutorial');
		if (!user.named) throw new Chat.ErrorMessage(`Choose a name first.`);
		const player = room?.battle?.playerTable[user.id];
		if (room?.battle && player) {
			const { blitz, raid } = room.battle;
			const typed = player.quiz ? player.quiz.question.typed : !!raid || blitz ||
				['target', 'aime'].includes(QuizGate.getLevel(user.id));
			const forSwitch = player.quiz?.forSwitch;
			return this.sendReply(`|uhtml|amctip|${Onboarding.renderTip({ mode: Onboarding.tipMode(room.battle), typed, forSwitch, miss: QuizMiss.getMiss(user.id) })}`);
		}
		Onboarding.setStage(user.id, 'welcome');
		return this.parse('/amchome');
	},
	tutorialhelp: [
		`/tutorial - Show the 3 steps for new players on your /amchome card again, and the tip in your next battle.`,
		`In a battle, it shows what a right or wrong answer does in that mode, and what the buttons on a problem do.`,
	],
	/** Search with one of your own teams. The buttons of both windows come back here (see /accept, /reject and /challenge). */
	async findopponent(target, room, user, connection) {
		if (target === 'noteam') {
			TeamPicker.close(user);
			return;
		}
		if (target === 'useteam') {
			const formatid = TeamPicker.close(user);
			if (!formatid) throw new Chat.ErrorMessage(`Pick a format first, like /findopponent gen9ou`);
			const userid = user.id;
			const result = await this.parse(`/search ${formatid}`);
			// a popup has said what's wrong with the team: open the window again to pick another
			if (result === false && user.id === userid) TeamPicker.openForSearch(user, formatid, QuizModes.formatName(formatid));
			return;
		}
		if (target.startsWith('picked ')) {
			// clear the client's "Challenging..." state first
			TeamPicker.sendWindow(user, TeamPicker.SEARCH_NAME, '');
			const formatid = target.slice(7);
			const picked = Dex.formats.get(formatid);
			if (picked.effectType !== 'Format' || !(picked.searchShow || QuizModes.searchMode(formatid))) {
				return this.popupReply(`You can't search for an opponent in ${QuizModes.formatName(formatid)}. Pick another format, or use "Invite from active".`);
			}
			if (picked.team) return this.parse(`/search ${formatid}`);
			chosenFormats.set(user.id, QuizModes.baseFormat(formatid));
			const userid = user.id;
			const result = await this.parse(`/search ${formatid}`);
			if (result === false && user.id === userid) TeamPicker.openForSearch(user, formatid, QuizModes.formatName(formatid));
			return;
		}
		const format = Dex.formats.get(target);
		if (!format.exists || format.effectType !== 'Format' || !format.searchShow) {
			throw new Chat.ErrorMessage(target ? `You can't search for "${target}".` : `Usage: /findopponent [format]`);
		}
		if (format.team) return this.parse(`/search ${format.id}`);
		if (!user.named) throw new Chat.ErrorMessage(`Choose a name first.`);
		TeamPicker.openForSearch(user, format.id, format.name);
	},
	findopponenthelp: [`/findopponent [format] - Search for a battle. If the format takes your own team, a window opens to pick it.`],
	serverversion: 'amcversion',
	amcversion(target, room, user) {
		if (!this.runBroadcast()) return;
		// after the box opens or closes, the card's version link has to do the opposite
		const setOpen = (open: boolean) => {
			const state = getState(user.id);
			if (!room || state.roomid !== room.roomid || !!state.versionOpen === open) return;
			state.versionOpen = open;
			this.sendReply(`|uhtmlchange|${UHTML_ID}|${renderHome(user.id)}`);
		};
		if (!this.broadcasting && toID(target) === 'hide') {
			// the client removes a box that's changed to nothing
			this.sendReply(`|uhtmlchange|amcversion|`);
			setOpen(false);
			return;
		}
		const info = AmcVersion.running;
		const now = Date.now();
		const lines: string[] = [];
		if (!info) {
			lines.push(`<b>Version unknown</b>: git couldn't be read when the server started.`);
		} else {
			lines.push(`<b>${esc(info.update || 'No "Update x.y.z" commit found')}</b>` +
				(info.updateTitle ? `: ${esc(info.updateTitle)}` : ''));
			lines.push(`Commit <code>${esc(info.commit)}</code>, made ${AmcVersion.duration(now - info.commitTime)} ago` +
				(info.extraCommits ? `, ${info.extraCommits} commit${info.extraCommits === 1 ? '' : 's'} after that update` : ''));
		}
		lines.push(`Server started ${AmcVersion.duration(now - AmcVersion.startedAt)} ago.`);
		// the checkout may have moved on since start (git am / git pull without a restart)
		const disk = AmcVersion.readVersion();
		if (info && disk && disk.commit !== info.commit) {
			lines.push(`<span style="color:#c0392b"><b>Restart needed:</b> the code on disk is now ` +
				`${esc(AmcVersion.shortLabel(disk))}, but this server is still running ${esc(info.commit)}.</span>`);
		} else if (info && disk) {
			lines.push(`<small>Up to date with the code on disk.</small>`);
		}
		// !amcversion posts it to the room once; otherwise one private box that each /amcversion redraws,
		// so copies don't stack up
		if (this.broadcasting) return this.sendReplyBox(lines.join('<br />'));
		const checked = `<small style="opacity:0.6">Checked ${esc(Chat.toTimestamp(new Date(now)).split(' ')[1])} ` +
			`server time.</small>`;
		this.sendReply(`|uhtml|amcversion|<div class="infobox">${lines.join('<br />')}<br />${checked}</div>`);
		setOpen(true);
	},
	amcversionhelp: [
		`/amcversion - Show which AMC Showdown update the server is running, when it started, and whether a restart ` +
		`is needed to load newer code. !amcversion shows it to the room. Also /serverversion.`,
		`/amcversion hide - Close it again (the version link on the /amchome card does this too).`,
	],
	amcbot: 'quizbot',
	mrcommuting: 'quizbot',
	async quizbot(target, room, user, connection) {
		const [first = '', formatText = ''] = target.split(',').map(part => part.trim());
		let difficulty = QuizBot.getDifficulty(user.id);
		let format = formatText;
		if (first) {
			const parsed = QuizBot.parseDifficulty(first);
			if (parsed) {
				difficulty = parsed;
			} else if (!format) {
				format = first;
			} else {
				return this.parse('/help quizbot');
			}
		}
		QuizBot.setDifficulty(user.id, difficulty);
		const formatid = toID(format) || QuizBot.DEFAULT_FORMAT;
		const formatError = QuizBot.botFormatError(formatid);
		if (formatError) throw new Chat.ErrorMessage(formatError);
		const dexFormat = Dex.formats.get(formatid);
		if (!dexFormat.team) {
			// your own team: the client's challenge window is where you pick it
			const challenge = `/challenge ${QuizBot.BOT_NAME}, ${dexFormat.id}`;
			return this.sendReplyBox(`${dexFormat.name} needs your own team. Click ` +
				`${challengeButton(`Challenge ${QuizBot.BOT_NAME}`, dexFormat.id)} (or type <code>${challenge}</code>) ` +
				`and pick the team in the challenge window. ${QuizBot.BOT_NAME} (${QuizBot.difficultyName(difficulty)}) ` +
				`accepts right away and brings a legal team of his own.`);
		}
		const error = await QuizBot.startBotBattle(user, connection, difficulty, formatid);
		if (error) throw new Chat.ErrorMessage(error);
	},
	quizbothelp: [
		`/quizbot [auto|easy|normal|hard], [format] - Start a quiz battle against ${QuizBot.BOT_NAME}, a server-run bot ` +
		`that answers problems from your level or FAMAT setting before each move. Default: your last difficulty ` +
		`(Auto at first, which goes by your ratings) in [Gen 9] Random Battle. Any singles or doubles format works.`,
		`/challenge ${QuizBot.BOT_NAME}, [format] - Play the bot in any format with your own team (the client's ` +
		`challenge window picks it). The bot brings a legal team of its own and uses your /quizbot difficulty.`,
	],
	amchomehelp: [
		`/amchome - Show the AMC Showdown card: pick 1v1 Battle, Skills, Blitz or Team Raid settings, and see the rules and commands.`,
	],
};

export const handlers: Chat.Handlers = {
	onBattleStart(user) {
		Onboarding.startedBattle(user.id);
	},
	onRoomJoin(room, user, connection) {
		if (!homeRooms().includes(room.roomid)) return;
		// wait until the room's backlog and intro have been sent, so the card shows under them
		setImmediate(() => {
			if (!connection.inRooms.has(room.roomid)) return;
			const state = getState(user.id);
			state.roomid = room.roomid;
			// a fresh page has no version box on it
			state.versionOpen = false;
			connection.sendTo(room, `|uhtml|${UHTML_ID}|${renderHome(user.id)}`);
		});
	},
};
