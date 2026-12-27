'use strict';

/**
 * Shared by the scripts in this folder: where the repo is, and where pictures and downloads go.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

/** the repo, so the scripts work from any folder */
const REPO = path.resolve(__dirname, '../..').replace(/\\/g, '/');
const TEMP = path.join(os.tmpdir(), 'amc-scripts').replace(/\\/g, '/');
/** Showdown's client files, from download-client.js */
const CLIENT = `${TEMP}/client`;
/** what a script saves: a folder in the temp folder for each topic */
const OUT = `${TEMP}/${path.basename(path.dirname(require.main?.filename || __filename))}`;
fs.mkdirSync(OUT, { recursive: true });

/** for Playwright: the proxy in HTTPS_PROXY, if there is one */
const PROXY = process.env.HTTPS_PROXY ?
	{ server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;

/** Renames a log out of the way before made-up data takes its place. Never deletes anything. */
function setAside(file) {
	const full = path.join(REPO, file);
	if (!fs.existsSync(full)) return;
	const backup = `${full}.${Date.now()}.bak`;
	fs.renameSync(full, backup);
	console.log(`Moved ${file} to ${path.basename(backup)}`);
}

module.exports = { REPO, TEMP, CLIENT, OUT, PROXY, setAside };
