const {OUT, PROXY, REPO} = require('../env');
const {chromium}=require('playwright');
const L=require(REPO + '/data/mathcounts/problems-2024.json');
const N=Date.now()%10000;
(async()=>{
 const b=await chromium.launch({proxy: PROXY});
 const open=async name=>{
  const ctx=await b.newContext({viewport:{width:1300,height:800},deviceScaleFactor:2,ignoreHTTPSErrors:true});
  const p=await ctx.newPage(); p.setDefaultTimeout(6000);
  await p.route(/config\/config\.js/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:await res.text()+`\n;Config.defaultserver={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false,prefix:'/showdown'};`})});
  await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded',timeout:30000});
  await p.waitForFunction(()=>window.app&&app.socket&&app.socket.readyState===1&&app.user,{timeout:20000}).catch(e=>console.log('no socket'));
  await p.evaluate(n=>app.send('/trn '+n+',0,'),name);
  await p.waitForTimeout(1000); return p;
 };
 const [p1,p2]=await Promise.all([open('Alice '+N),open('Bob '+N)]);
 console.log(await p1.evaluate(()=>[location.href,app.user.get('name'),Object.keys(app.rooms)]));
 await p1.evaluate(()=>app.send('/join lobby')); await p1.waitForTimeout(1500);
 await p1.evaluate(()=>app.focusRoom('lobby'));
 await p1.evaluate(()=>app.send('/amchome mode blitz','lobby')); await p1.waitForTimeout(800);
 await p1.screenshot({path:OUT + '/ui-home.png'});
 for(const p of [p1,p2]) await p.evaluate(()=>app.send('/search gen9mathcountsblitz'));
 await p1.waitForTimeout(4000);
 const rid=await p1.evaluate(()=>Object.keys(app.rooms).find(r=>r.startsWith('battle-')));
 console.log('battle',rid);
 for(const p of [p1,p2]){const t=await p.evaluate(()=>[...document.querySelectorAll('.ps-overlay')].map(e=>e.innerText.slice(0,200))); if(t.length)console.log('popup',t); await p.evaluate(()=>{while(app.popups.length)app.popups[app.popups.length-1].close()});}
 for(let k=0;k<5&&!(await p1.$('button[name=chooseMove]'));k++) await p1.waitForTimeout(1500);
 await p1.click('button[name=chooseMove]:not([disabled])'); await p1.waitForTimeout(900);
 await p1.screenshot({path:OUT + '/ui-q.png'});
 const qid=await p1.evaluate(()=>[...document.querySelectorAll('form[data-submitsend]')].pop().dataset.submitsend.split(' ').pop());
 const q=L.find(x=>'mathcounts-'+x.id===qid); console.log(qid,q.answer);
 const submit=async(p,t)=>{const i=p.locator('input[name=quizanswer]').last();await i.fill(t);await i.press('Enter');await p.waitForTimeout(700)};
 await submit(p1,'6/8'); await p1.screenshot({path:OUT + '/ui-retry.png'});
 await b.close();})().catch(e=>{console.log(e.message);process.exit(1)});
