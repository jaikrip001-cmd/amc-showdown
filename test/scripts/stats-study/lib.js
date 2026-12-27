const {PROXY} = require('../env');
const { chromium } = require('playwright');
module.exports = async (fn, size = { width: 1300, height: 850 }, scale = 1) => {
  const b = await chromium.launch({ proxy: PROXY });
  try {
    const p = await b.newPage({ viewport: size, deviceScaleFactor: scale }); p.setDefaultTimeout(6000);
    await p.route('**/config/config.js*', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: await res.text() + "\n;Config.server={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};Config.defaultserver=Config.server;" }); });
    await p.goto('https://play.pokemonshowdown.com/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.app && app.rooms.lobby && app.user.get('name'), { timeout: 15000 });
    p.raw = (t, r = '') => p.evaluate(([t, r]) => app.socket.send(r + '|' + t), [t, r]);
    await p.raw('/trn Tester,0,'); await p.waitForTimeout(800);
    await fn(p);
  } catch (e) { console.log('FAIL', e.message); } finally { await b.close(); }
};
