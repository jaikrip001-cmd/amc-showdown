const {OUT} = require('../env');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--disable-web-security','--proxy-bypass-list=localhost;127.0.0.1','--allow-running-insecure-content']});
const c=await b.newContext({viewport:{width:1280,height:1000},deviceScaleFactor:2});const p=await c.newPage();
p.on('console',m=>{const t=m.text();if(/^>>/.test(t))console.log(t.slice(0,140))});
await p.route('**/config/config.js*',async r=>{const x=await r.fetch();await r.fulfill({response:x,body:(await x.text())+"\n;Config.defaultserver={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};Config.server=Config.defaultserver;"})});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.app&&app.socket&&app.socket.readyState===1&&window.BattleFormats&&app.rooms.lobby,null,{timeout:25000});
await p.evaluate(()=>app.send('/trn Carol,0,'));await p.waitForTimeout(1500);
const card=()=>p.locator('.infobox:has-text("AMC Showdown setup")').last();
await p.evaluate(()=>app.send('/tutorial','lobby'));await p.waitForTimeout(600);await p.screenshot({path:OUT + '/qnew.png',clip:{x:770,y:40,width:510,height:680}});await card().locator('button[value="/tutorial skip"]').click();await p.waitForTimeout(600);

console.log('plain button shadow:',await card().locator('button[value="/mystats"]').evaluate(e=>getComputedStyle(e).textShadow));
const white=async w=>console.log(w,JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('button.button,summary.button')].filter(e=>e.offsetParent&&getComputedStyle(e).color==='rgb(255, 255, 255)'&&e.closest('.infobox,.pad,.ps-room .chat')).map(e=>e.textContent.trim().slice(0,18)+'='+getComputedStyle(e).textShadow))));
const rows=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('.infobox')].filter(e=>/AMC Showdown setup/.test(e.textContent)).pop();
return [...c.querySelectorAll('button[aria-label=Rules]')].map(q=>{const m=e=>{const r=e.getBoundingClientRect();return (r.top+r.bottom)/2};
let e=q.previousElementSibling;while(e&&(e.tagName==='SPAN'&&e.style.visibility==='hidden'))e=e.previousElementSibling;if(!e)return 'none';const t=e.tagName==='DETAILS'?e.querySelector('summary'):e;
return t.textContent.trim().slice(0,22)+': '+(m(q)-m(t)).toFixed(1)})});
for(const m of ['battle','skills','blitz','raid']){await card().locator(`button[value="/amchome mode ${m}"]`).click();await p.waitForTimeout(400);await white(m);await p.screenshot({path:`${OUT}/q${m}.png`,clip:{x:770,y:40,width:510,height:680}});}
await card().locator('button[value="/amchome mode battle"]').click();await p.waitForTimeout(400);
await card().locator('summary:has-text("Problems (")').click();await p.waitForTimeout(300);await p.screenshot({path:OUT + '/qprob.png',clip:{x:770,y:40,width:510,height:680}});await card().locator('button[value="/amchome level famat"]').click();await p.waitForTimeout(500);await card().locator('summary:has-text("Format & team")').first().click();await p.waitForTimeout(300);
console.log('open',JSON.stringify(await rows()));await p.screenshot({path:OUT + '/qopen.png',clip:{x:770,y:40,width:510,height:680}});
await p.evaluate(()=>app.send('/amchome mode raid','lobby'));await p.waitForTimeout(400);await p.evaluate(()=>app.send('/raid new','lobby'));await p.waitForTimeout(700);await card().screenshot({path:OUT + '/qlobby.png'});await white('lobby card');await p.evaluate(()=>app.send('/mystats','lobby'));await p.waitForTimeout(1500);await white('mystats');await p.screenshot({path:OUT + '/qstats.png'});await p.evaluate(()=>{app.send('/raid cancel','lobby');app.send('/amchome mode battle','lobby');app.send('/amchome level 10','lobby')});await p.waitForTimeout(800);await p.setViewportSize({width:1500,height:900});await p.waitForTimeout(600);
await p.addStyleTag({content:'.infobox{width:690px!important;box-sizing:border-box}.ps-room .chat-log{overflow:visible}'});
await p.setViewportSize({width:1500,height:900});
const S=async n=>{await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/s${n}.png`})};

await p.addStyleTag({content:'::-webkit-scrollbar{width:15px}::-webkit-scrollbar-thumb{background:#888;border-radius:8px}::-webkit-scrollbar-track{background:#eee}'});
await p.evaluate(()=>{app.send('/raid cancel','lobby');app.send('/amchome mode battle','lobby');app.send('/amchome level 10','lobby')});await p.waitForTimeout(3500);
const shot=async(n,f,w)=>{await p.evaluate(([f,w])=>{let t=document.getElementById('zz')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'zz'}));t.textContent=`.infobox,.infobox button,.infobox summary{font-family:"${f}"!important}.infobox{width:${w}px!important;box-sizing:content-box!important}`},[f,w]);await p.waitForTimeout(300);
console.log('RAID',n,f,w,JSON.stringify(await card().evaluate(c=>{const L=e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),+r.width.toFixed(1)]};return {q:[...c.querySelectorAll('button[value$=setrules],button[value$=teamrules]')].map(L),m:[...c.querySelectorAll('summary')].filter(e=>/Problems|Teams/.test(e.textContent)).map(L)}})));await card().screenshot({path:`${OUT}/r_${n}.png`})};
await p.evaluate(()=>app.send('/amchome mode raid','lobby'));await p.waitForTimeout(1200);await shot('famat','DejaVu Sans',437);await shot('arial','Arial',437);await shot('wide','DejaVu Sans',620);
console.log('RAID natural',JSON.stringify(await card().evaluate(c=>{const s=[...c.querySelectorAll('summary')].find(e=>/Problems/.test(e.textContent));const o=[s.innerHTML,s.style.minWidth];s.style.minWidth='0';s.style.fontFamily='DejaVu Sans';const r=['2045|FAMAT Team','2045|MATHCOUNTS Team'].map(t=>{const [n,m]=t.split('|');s.querySelector('small').textContent=`Problems (${n}):`;s.querySelector('b').textContent=m;return s.getBoundingClientRect().width});s.innerHTML=o[0];s.style.minWidth=o[1];return r})));
await p.evaluate(()=>app.send('/amchome raidset MATHCOUNTS|any|any','lobby'));await p.waitForTimeout(1200);await shot('mc','DejaVu Sans',437);
await p.evaluate(()=>app.send('/tutorial','lobby'));await p.waitForTimeout(1200);await p.evaluate(()=>app.send('/amchome mode raid','lobby'));await p.waitForTimeout(1200);await shot('welcome','DejaVu Sans',437);
await b.close();})().catch(e=>{console.log(e.message);process.exit(1)});
