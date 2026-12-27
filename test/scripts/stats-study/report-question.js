const {OUT} = require('../env');
require('./lib')(async p => {
  await p.click('button[value="/mystats"]'); await p.waitForTimeout(1200);
  await p.click('button[value="/mystats view questions"]'); await p.waitForTimeout(700);
  const click = s => p.evaluate(s => app.curRoom.$(s)[0].click(), s);
  await click('button[value^="/mystats show"]'); await p.waitForTimeout(500);
  await click('summary'); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/a3.png' });
  await p.fill('input[name=note]', 'hello, "world"'); await click('form button'); await p.waitForTimeout(600);
  console.log(await p.evaluate(() => app.curRoom.$el.text().includes('Thanks!')));
});
