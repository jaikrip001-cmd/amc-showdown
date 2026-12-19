/**
 * Which AMC Showdown update this server process is running.
 *
 * Read once from git when the server starts, so it names the code that is actually loaded, not whatever was
 * pulled since. /amcversion also reads the checkout again and says when a restart is still needed.
 */
import { execFileSync } from 'child_process';

export interface VersionInfo {
	/** "Update 1.4.3", from the newest commit whose title starts with "Update x.y.z" */
	update: string;
	/** that commit's title after "Update x.y.z: " */
	updateTitle: string;
	/** short hash of HEAD */
	commit: string;
	/** HEAD's commit time, ms */
	commitTime: number;
	/** commits on top of the last "Update" commit (local changes not yet named as a release) */
	extraCommits: number;
}

function git(args: string[]) {
	return execFileSync('git', args, {
		cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000,
	}).trim();
}

export function readVersion(): VersionInfo | null {
	try {
		const [commit, time] = git(['log', '-1', '--format=%h%x09%ct']).split('\t');
		const release = git(['log', '-1', '--extended-regexp', '--grep=^Update [0-9]+\\.[0-9]+', '--format=%H%x09%s']);
		let update = '', updateTitle = '', extraCommits = 0;
		if (release) {
			const [hash, subject] = release.split('\t');
			const m = /^(Update [0-9][\w.-]*)(?::\s*(.*))?$/.exec(subject);
			update = m ? m[1] : subject;
			updateTitle = m?.[2] || '';
			extraCommits = Number(git(['rev-list', '--count', `${hash}..HEAD`])) || 0;
		}
		return { update, updateTitle, commit, commitTime: Number(time) * 1000, extraCommits };
	} catch {
		return null;
	}
}

/** what was loaded when this process started */
export const running = readVersion();
export const startedAt = Date.now();

export function duration(ms: number) {
	const min = Math.floor(ms / 60000);
	if (min < 1) return 'under a minute';
	const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
	return [d && `${d}d`, h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ');
}

/** "Update 1.4.3 (+2) · abc1234", or a fallback when git can't be read */
export function shortLabel(info = running) {
	if (!info) return 'version unknown';
	const name = info.update || 'no Update commit';
	return `${name}${info.extraCommits ? ` (+${info.extraCommits})` : ''} · ${info.commit}`;
}
