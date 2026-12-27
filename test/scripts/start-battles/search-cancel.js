const {OUT} = require('../env');
const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({args:['--disable-web-security','--proxy-bypass-list=localhost;127.0.0.1','--allow-running-insecure-content']});
const open=async name=>{const c=await b.newContext({viewport:{width:1280,height:900},deviceScaleFactor:2});const p=await c.newPage();
p.on('console',m=>{const t=m.text();if(/^>>/.test(t))console.log(name,t.slice(0,140))});
await p.route('**/config/config.js*',async r=>{const x=await r.fetch();await r.fulfill({response:x,body:(await x.text())+"\n;Config.defaultserver={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};Config.server=Config.defaultserver;"})});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.app&&app.socket&&app.socket.readyState===1&&window.BattleFormats&&app.rooms.lobby,null,{timeout:25000});
await p.evaluate(n=>app.send('/trn '+n+',0,'),name);await p.waitForTimeout(1500);return p;};
const [a,f]=await Promise.all([open('Alice'),open('Bob')]);
const card=()=>a.locator('.infobox:has-text("AMC Showdown setup")').last();
const big=()=>a.locator('.mainmenu button.big').first().innerText().catch(()=>'gone');
await card().locator('button:has-text("Find an opponent")').click();await a.waitForTimeout(800);
await a.screenshot({path:OUT + '/c1.png'});console.log('searching:',(await big()).trim(),await card().locator('button:has-text("Cancel search")').count());
await card().locator('button:has-text("Cancel search")').click();await a.waitForTimeout(700);
console.log('cancelled:',(await big()).trim(),await card().locator('button:has-text("Find an opponent")').count());
// Showdown's own button, pressed twice, shows it too
for(let i=0;i<2;i++){await a.locator('.mainmenu button.big').first().click();await a.waitForTimeout(3800);if(!i)await a.locator('.ps-popup button[name=close]').click();}
console.log('red button:',await card().locator('button:has-text("Cancel search")').count());
await a.locator('button[name=cancelSearch]').click();await a.waitForTimeout(600);
console.log('after its own cancel:',await card().locator('button:has-text("Find an opponent")').count());
await b.close();})().catch(e=>{console.log(e.message);process.exit(1)});
