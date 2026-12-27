const {OUT} = require('../env');
require('./lib')(async p => {
  await p.click('button[value="/mystats"]'); await p.waitForTimeout(1200);
  await p.click('button[value="/mystats view questions"]'); await p.waitForTimeout(700);
  await p.click('button[value="/mystats filter missed"]'); await p.waitForTimeout(700);
  for (const d of [1, 0]) { await p.evaluate(d => { for (const e of [document.documentElement, document.body]) e.classList.toggle('dark', !!d); }, d); await p.waitForTimeout(250);
  await p.screenshot({ path: `${OUT}/bar-${d ? 'dark' : 'light'}.png`, clip: { x: 0, y: 0, width: 660, height: 420 } }); }
}, { width: 1300, height: 950 }, 2);
