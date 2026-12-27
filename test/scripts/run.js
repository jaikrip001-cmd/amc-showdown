'use strict';

/**
 * Starts a local test server, runs one browser script against it, and stops the server.
 *
 *     node test/scripts/run.js stats-study/study-page [--seed] [arguments for the script]
 *
 * --seed first puts 420 made-up answers by "Tester" in logs/answers.jsonl. The real logs are renamed, not deleted.
 * The server lets anybody take any name (--no-security), so only run this on your own computer, never on the Pi.
 */
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, spawnSync } = require('child_process');
const { REPO, TEMP, setAside } = require('./env');

const PORT = 8000;
const args = process.argv.slice(2).filter(arg => arg !== '--seed');
const script = args.shift();
if (!script) {
	console.log('Which script? For example: node test/scripts/run.js start-battles/card-tabs');
	process.exit(1);
}
const file = path.join(__dirname, script.replace(/(\.js)?$/, '.js'));
if (!fs.existsSync(file)) {
	console.log(`There's no ${file}`);
	process.exit(1);
}

const isUp = () => new Promise(resolve => {
	const socket = net.connect(PORT, '127.0.0.1');
	socket.on('connect', () => { socket.destroy(); resolve(true); });
	socket.on('error', () => resolve(false));
});

(async () => {
	if (await isUp()) throw new Error(`Something is already running on port ${PORT}. Stop it first.`);
	if (spawnSync('node', ['build'], { cwd: REPO, stdio: 'inherit' }).status) throw new Error('The build failed');
	if (process.argv.includes('--seed')) {
		for (const log of ['logs/answers.jsonl', 'logs/ranked.jsonl']) setAside(log);
		fs.copyFileSync(path.join(__dirname, 'stats-study/seed.jsonl'), path.join(REPO, 'logs/answers.jsonl'));
	}
	const log = fs.openSync(`${TEMP}/server.log`, 'w');
	const server = spawn('node', ['pokemon-showdown', 'start', '--no-security', '--skip-build', String(PORT)], {
		cwd: REPO, stdio: ['ignore', log, log],
	});
	try {
		for (let i = 0; i < 60 && !await isUp(); i++) await new Promise(resolve => { setTimeout(resolve, 500); });
		if (!await isUp()) throw new Error(`The server didn't start: see ${TEMP}/server.log`);
		await new Promise(resolve => { setTimeout(resolve, 2000); });
		await new Promise(resolve => {
			spawn('node', [file, ...args], { stdio: 'inherit' }).on('close', code => {
				process.exitCode = code || 0;
				resolve();
			});
		});
	} finally {
		server.kill();
	}
})().catch(err => {
	console.error(err.message);
	process.exitCode = 1;
});
