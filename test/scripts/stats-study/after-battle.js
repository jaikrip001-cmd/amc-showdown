const {OUT} = require('../env');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.setDefaultTimeout(6000);
  p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 200)));
  await p.route('**/config/config.js*', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: await res.text() + "\n;Config.server={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};Config.defaultserver=Config.server;" }); });
  await p.goto('https://play.pokemonshowdown.com/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  console.log(await p.evaluate(() => ({ rooms: Object.keys(app.rooms), name: app.user.get('name') })));
  const send = (t, r = '') => p.evaluate(([t, r]) => app.send(t, r), [t, r]);
  await send('/trn Tester,0,'); await p.waitForTimeout(1500);
  await send('/join lobby'); await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '/1.png' });
  await send('/quizlevel famat', 'lobby');
  await send('/quizbot easy', 'lobby'); await p.waitForTimeout(3000);
  const room = await p.evaluate(() => Object.keys(app.rooms).find(r => r.startsWith('battle-')));
  console.log(room);
  // straight to the local test server
  const raw = m => p.evaluate(([m, r]) => app.socket.send(r + '|' + m), [m, room]);
  for (let i = 0; i < 5; i++) {
    const fs = await p.evaluate(r => !!app.rooms[r].request?.forceSwitch, room);
    if (fs) { for (let k = 2; k < 7; k++) await raw('/choose switch ' + k); await p.waitForTimeout(1000); continue; }
    await raw('/choose move 1'); await p.waitForTimeout(500);
    if (!i) await p.screenshot({ path: OUT + '/0.png' });
    await raw(['/answer A', '/skip', '/answer B', '/answer C'][i % 4]); await p.waitForTimeout(4500);
  }
  await send('/forfeit', room); await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + '/2.png' });
  console.log('cur before', await p.evaluate(() => app.curRoom.id));
  await p.waitForTimeout(6000);
  console.log('cur after', await p.evaluate(() => [app.curRoom.id, app.curSideRoom && app.curSideRoom.id]));
  await p.screenshot({ path: OUT + '/3.png' });
  await p.click('button[value="/mystats view questions"]'); await p.waitForTimeout(1200);
  await p.screenshot({ path: OUT + '/4.png' });
  console.log('cur q', await p.evaluate(() => app.curRoom.id));
  // focus from the battle when the tab is already open
  await p.evaluate(r => app.focusRoom(r), room); await p.waitForTimeout(500);
  await p.click('button[value^="/mystats battle"]'); await p.waitForTimeout(1500);
  console.log('refocus', await p.evaluate(() => app.curRoom.id));
  // scroll kept on hide/show; report from the tab
  await p.evaluate(() => { app.curRoom.$el.scrollTop(400); }); 
  const s0 = await p.evaluate(() => app.curRoom.$el.scrollTop());
  await p.evaluate(() => app.curRoom.$('button[value^="/mystats show"], button[value^="/mystats hide"]').last().click()); await p.waitForTimeout(800);
  console.log('scroll', s0, await p.evaluate(() => app.curRoom.$el.scrollTop()));
  await p.evaluate(() => app.curRoom.$('button[value^="/reportquestion"]').first().click()); await p.waitForTimeout(1000);
  await p.screenshot({ path: OUT + '/5.png' });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
