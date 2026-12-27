const {OUT} = require('../env');
const { chromium } = require('playwright');
const team = 'gen9ou]My OU Six|Garchomp||leftovers|roughskin|earthquake,dragonclaw,swordsdance,stealthrock|Jolly|,252,,,4,252|||||]Kingambit||blackglasses|supremeoverlord|kowtowcleave,suckerpunch,ironhead,swordsdance|Adamant|252,252,,,4,|||||';
(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
  const b = await chromium.launch({ proxy, args: ['--disable-features=PrivateNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,LocalNetworkAccessChecks', '--allow-running-insecure-content'] });
  const mk = async name => {
    const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 850 }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', e => console.log(name, 'ERR', e.message.slice(0, 150)));
    await p.route('**/config/config.js*', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: await res.text() + "\nConfig.defaultserver={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};Config.server=Config.defaultserver;" }); });
    await p.goto('https://play.pokemonshowdown.com/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.app && app.socket && window.BattleFormats && Object.keys(BattleFormats).length > 5, null, { timeout: 25000 }).catch(async e => { await p.screenshot({ path: OUT + '/fail.png' }); throw e; });
    await p.evaluate(([n, t]) => { app.send('/trn ' + n + ',0,'); Storage.unpackAllTeams ? Storage.teams = Storage.unpackAllTeams(t) : 0; }, [name, team]);
    await p.waitForTimeout(1000);
    await p.evaluate(() => { app.tryJoinRoom ? app.tryJoinRoom('lobby') : app.joinRoom('lobby'); });
    await p.waitForTimeout(1500);
    await p.evaluate(() => app.send('/amchome', 'lobby'));
    await p.waitForTimeout(700);
    return p;
  };
  const [a, c] = await Promise.all([mk('Tester A'), mk('Tester B')]);
  const click = async (p, v) => { await p.locator(`button[value="${v}"]`).last().evaluate(e => e.click()); await p.waitForTimeout(500); };
  await a.screenshot({ path: OUT + '/0.png' });
  for (const p of [a, c]) { await click(p, '/amchome mode battle'); await click(p, '/amchome teams chosen'); }
  await a.screenshot({ path: OUT + '/battle.png' });
  for (const p of [a, c]) await click(p, '/amchome mode blitz');
  await a.screenshot({ path: OUT + '/blitz.png' });
  for (const p of [a, c]) await click(p, '/findopponent gen9mathcountsblitzchosenteams');
  await a.screenshot({ path: OUT + '/picker.png' });
  for (const p of [a, c]) { await p.locator('button[name=acceptChallenge]').click(); await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/after-${p === a ? 'a' : 'b'}.png` }); }
  console.log(await c.evaluate(() => Object.keys(app.rooms)));
  await a.waitForTimeout(500);
  await a.evaluate(() => app.send('/cancelsearch')); await a.waitForTimeout(300);
  for (const m of ['skills', 'battle', 'blitz']) {
    await click(a, '/amchome mode ' + m);
    await a.locator('button[name=parseCommand]:visible').last().click(); await a.waitForTimeout(700);
    await a.screenshot({ path: `${OUT}/solo-${m}.png` });
    if (m !== 'blitz') { await a.locator('button[name=dismissChallenge]').click(); continue; }
    await a.locator('button[name=makeChallenge]').click(); await a.waitForTimeout(3500);
    console.log(await a.evaluate(() => Object.keys(app.rooms)));
    await a.screenshot({ path: OUT + '/battle-start.png' });
  }
  // random search right after sending a team
  await click(c, '/amchome teams random');
  await c.evaluate(() => app.send('/cancelsearch')); await c.waitForTimeout(300);
  await click(c, '/search gen9mathcountsblitz'); await c.waitForTimeout(700);
  await c.screenshot({ path: OUT + '/random-after.png' });
  await b.close();
})().catch(e => { console.log(e); process.exit(1); });
