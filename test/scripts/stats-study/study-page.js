const {OUT} = require('../env');
require('./lib')(async p => {
  const dark = d => p.evaluate(d => { for (const e of [document.documentElement, document.body]) e.classList.toggle('dark', d); }, d);
  await p.click('button[value="/mystats"]'); await p.waitForTimeout(1500);
  await p.click('button[value="/mystats view study"]'); await p.waitForTimeout(900);
  for (const d of [1, 0]) { await dark(!!d); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/study-${d ? 'dark' : 'light'}.png`, clip: { x: 0, y: 0, width: 660, height: 520 } }); }
  await p.click('button[value="/mystats auto off"]'); await p.waitForTimeout(500);
  await p.setViewportSize({ width: 900, height: 700 }); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/study-narrow.png' });
  await p.click('button[value="/mystats study aimehard"]'); await p.waitForTimeout(900); await p.click('button[value="/mystats view stats"]'); await p.waitForTimeout(700); console.log(await p.evaluate(() => getComputedStyle(document.querySelector('button[value^="/mystats auto"]')).fontFamily)); console.log(/AIME.*#1[1-5]/.test(await p.innerText('body')));
}, { width: 1300, height: 950 }, 2);
