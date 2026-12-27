const {OUT} = require('../env');
require('./lib')(async p => {
  const dark = d => p.evaluate(d => { for (const e of [document.documentElement, document.body]) e.classList.toggle('dark', d); }, d);
  const shot = async n => { for (const d of [0, 1]) { await dark(!!d); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${n}-${d ? 'dark' : 'light'}.png` }); } };
  await p.click('button[value="/mystats"]'); await p.waitForTimeout(1500); await shot('stats');
  await p.click('button[value="/mystats view questions"]'); await p.waitForTimeout(700); await p.click('button[value^="/mystats show"]'); await p.waitForTimeout(700); await shot('questions');
  await p.click('button[value="/mystats view study"]'); await p.waitForTimeout(500); await p.click('button[value="/mystats study famat"]'); await p.waitForTimeout(900); await shot('study');
}, { width: 1300, height: 950 }, 2);
