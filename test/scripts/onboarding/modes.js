'use strict';

/** A new player's card and first-problem tip in each mode, against bots, as pictures. */
const { OUT } = require('../env');
const { chromium } = require('playwright');

const MODES = { battle: '/quizbot', skills: '/quizbot ', blitz: '/quizbot ', raid: '/raid solo' };
const SERVER = `{id:'localtest',protocol:'http',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false}`;

(async () => {
	const browser = await chromium.launch({
		args: ['--disable-web-security', '--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights'],
	});
	const play = async (mode, start) => {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, ignoreHTTPSErrors: true });
		const page = await context.newPage();
		page.setDefaultTimeout(20000);
		await page.route(/config\/config\.js/, async route => {
			const response = await route.fetch();
			const body = `${await response.text()}\n;Config.defaultserver=${SERVER};Config.server=Config.defaultserver;`;
			await route.fulfill({ response, body });
		});
		await page.goto('https://play.pokemonshowdown.com/', { waitUntil: 'domcontentloaded' });
		await page.waitForFunction(() => window.app?.rooms?.lobby, null, { timeout: 20000 });
		// a new name each time, so the server hasn't seen it
		await page.evaluate(name => window.app.send(`/trn ${name},0,`), `${mode} ${Date.now() % 1e7}`);
		await page.waitForSelector('.uhtml-amchome button[value="/tutorial skip"]', { state: 'attached' });
		await page.evaluate(() => window.app.joinRoom('lobby'));
		await page.click(`.uhtml-amchome button[value="/amchome mode ${mode}"]`);
		await page.waitForTimeout(700);
		await (await page.$('.uhtml-amchome')).screenshot({ path: `${OUT}/${mode}-card.png` });
		await page.click(`.uhtml-amchome button[value^="${start}"]`);
		const move = page.locator('button[name=chooseMove]:visible').first();
		// Team Raid and some formats start with picking a lead
		const lead = page.locator('button[name=chooseTeamPreview]:visible').first();
		for (let i = 0; i < 40 && !await move.count(); i++) {
			if (await lead.count()) await lead.click().catch(() => {});
			await page.waitForTimeout(500);
		}
		await page.waitForTimeout(1500);
		await move.click();
		const target = page.locator('button[name=chooseMoveTarget]:visible').first();
		if (await target.count()) await target.click();
		await page.waitForSelector('.uhtml-amctip');
		await page.waitForTimeout(700);
		await page.screenshot({ path: `${OUT}/${mode}-tip.png` });
		console.log(`${mode}: ${await page.locator('.uhtml-amctip').innerText()}\n`);
		await context.close();
	};
	const results = await Promise.allSettled(Object.entries(MODES).map(([mode, start]) => play(mode, start)));
	for (const [i, result] of results.entries()) {
		if (result.status === 'rejected') {
			console.log(`${Object.keys(MODES)[i]} failed: ${result.reason.message.split('\n')[0]}`);
			process.exitCode = 1;
		}
	}
	console.log(`Pictures are in ${OUT}`);
	await browser.close();
})();
