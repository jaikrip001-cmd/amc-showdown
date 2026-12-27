const {OUT} = require('../env');
(async()=>{const {b,pages:[p]}=await require('./lib').open(1,{width:1330,height:760});await p.waitForTimeout(8000);
await p.evaluate(()=>app.send('/trn Tab Tester,0,'));await p.waitForTimeout(1200);
const card=p.locator('.uhtml-amchome .infobox').first();
const split=()=>p.evaluate(()=>{const c=document.querySelector('.uhtml-amchome .infobox');return [...c.querySelectorAll('span')].filter(s=>s.style.display=='inline-block').map(s=>new Set([...s.querySelectorAll('button')].map(x=>Math.round(x.getBoundingClientRect().bottom/6))).size)+' over='+(c.scrollWidth-c.clientWidth)});
console.log('intro',await p.locator('.infobox-roomintro').count(),(await card.boundingBox()).width);
const click=async v=>{await p.locator(`.uhtml-amchome button[value="${v}"]`).first().evaluate(e=>e.click());await p.waitForTimeout(500);await p.mouse.move(5,755);};
for(const m of ['battle','skills','blitz','raid']){await click('/amchome mode '+m);console.log(m,Math.round((await card.boundingBox()).height),await split());await card.screenshot({path:`${OUT}/tab-${m}.png`});}
await click('/amchome mode battle');for(const l of ['target','aime','10']){await click('/amchome level '+l);console.log(l,await split());}
await p.screenshot({path:OUT + '/full.png'});
await b.close()})();
