'use strict';

// Downloads the parts of Showdown's client that the picture scripts use, into the temp folder (CLIENT in env.js).
const fs = require('fs');
const { CLIENT } = require('./env');

const FILES = [
	'index.html', 'config/config.js',
	'js/battledata.js', 'js/battle-log.js', 'js/battle-text-parser.js',
	'js/lib/jquery-1.11.0.min.js', 'js/lib/jquery-2.2.4.min.js', 'js/lib/ps-polyfill.js', 'js/lib/lodash.core.js',
	'js/lib/html-css-sanitizer-minified.js',
	'style/battle.css', 'style/battle-log.css', 'style/client.css', 'style/oldclient.css',
];

(async () => {
	fs.mkdirSync(CLIENT, { recursive: true });
	for (const file of FILES) {
		const res = await fetch('https://play.pokemonshowdown.com/' + (file === 'index.html' ? '' : file));
		if (!res.ok) throw new Error(`${file}: ${res.status}`);
		fs.writeFileSync(`${CLIENT}/${file.split('/').pop()}`, Buffer.from(await res.arrayBuffer()));
	}
	console.log(`Saved ${FILES.length} files in ${CLIENT}`);
})().catch(err => {
	console.error(err);
	process.exit(1);
});
