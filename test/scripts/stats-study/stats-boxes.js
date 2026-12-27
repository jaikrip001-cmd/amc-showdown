const {OUT} = require('../env');
require('./lib')(async p => {
  const dark = d => p.evaluate(d => { for (const e of [document.documentElement, document.body]) e.classList.toggle('dark', d); }, d);
  await p.click('button[value="/mystats"]'); await p.waitForTimeout(1500);
  for (const d of [0, 1]) { await dark(!!d); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/boxes-${d ? 'dark' : 'light'}.png`, clip: { x: 0, y: 0, width: 660, height: 560 } }); }
  await p.click('button[value="/mystats view battle"]'); await p.waitForTimeout(900); await p.screenshot({ path: OUT + '/last.png' }); await p.click('button[value="/mystats view stats"]'); await p.waitForTimeout(700);
  await p.click('text=/Study the \\d+ you missed/'); await p.waitForTimeout(700); console.log((await p.innerText('body')).includes('Go over the questions you missed'));
}, { width: 1300, height: 950 }, 2);
