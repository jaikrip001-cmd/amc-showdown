const {OUT} = require('../env');
require('./lib')(async p => {
  const click = (s, i = 0) => p.evaluate(([s, i]) => app.curRoom.$(s)[i].click(), [s, i]);
  await p.click('button[value="/study"]'); await p.waitForTimeout(1000);
  await p.screenshot({ path: OUT + '/s1.png' });
  await click('button[value="/mystats study raid"]'); await p.waitForTimeout(800);
  await p.fill('input[name=studyanswer]', '123456'); await p.screenshot({ path: OUT + '/s2.png' });
  await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/study-2.7.0.png' });
  await click('button[value^="/mystats next"]'); await p.waitForTimeout(500);
  await click('button[value^="/mystats stopstudy"]'); await p.waitForTimeout(500);
  await click('button[value="/mystats study famat"]'); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/s5.png' });
  await click('button[value^="/mystats answer"]', 1); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/s4.png' });
}, { width: 1300, height: 850 }, 2);
