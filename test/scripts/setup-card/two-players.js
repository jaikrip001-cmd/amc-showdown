const {OUT} = require('../env');
(async()=>{const {b,pages}=await require('./lib').open(2,{width:1330,height:900});await pages[0].waitForTimeout(8000);
for(const [i,p] of pages.entries())await p.evaluate(i=>app.send('/trn Tester'+i+',0,'),i);await pages[0].waitForTimeout(1500);
const p=pages[0];
console.log(await p.evaluate(()=>{const c=document.querySelector('.uhtml-amchome .infobox');const s=getComputedStyle(c);const r=c.getBoundingClientRect();return JSON.stringify({font:s.font,w:r.width,btn:[...c.querySelectorAll('button[value^="/amchome level"]')].map(x=>x.textContent+':'+Math.round(x.getBoundingClientRect().left-r.left)+'-'+Math.round(x.getBoundingClientRect().right-r.left))})}));
console.log(await p.evaluate(()=>{const c=document.querySelector('.uhtml-amchome .infobox');const bs=[...c.querySelectorAll('button[value^="/amchome level"]')];const o={};
const w=()=>bs.map(x=>Math.ceil(x.getBoundingClientRect().width));const sum=a=>a.reduce((x,y)=>x+y,0)+(a.length-1)*4;const L=c.querySelector('.infobox b:nth-of-type(1)');
o.label=[...c.querySelectorAll('b')].find(x=>/Problems/.test(x.textContent)).getBoundingClientRect().width;o.normal=[w(),sum(w())];bs[6].textContent='AIME';o.aime=sum(w());bs.forEach(x=>{x.style.fontSize='9pt';x.style.padding='1px 6px'});o.small=[w(),sum(w())];bs.forEach(x=>x.style.fontSize='8pt');o.small8=sum(w());return JSON.stringify(o)}));
for(const q of pages){await q.locator('.uhtml-amchome button[value="/search gen9randombattle"]').click();await q.waitForTimeout(1000);console.log(await q.evaluate(()=>app.user.get('name')+' '+[...document.querySelectorAll('.message-error,.chat')].slice(-3).map(x=>x.textContent).join('|')+' pop:'+(document.querySelector('.ps-popup')||{}).innerText));console.log(q.sent.slice(-3))}
await p.waitForTimeout(3000);console.log(await p.evaluate(()=>Object.keys(app.rooms).join()+' '+document.querySelector('.mainmenu').innerText.slice(0,120)));await p.screenshot({path:OUT + '/full.png'});await b.close()})();
