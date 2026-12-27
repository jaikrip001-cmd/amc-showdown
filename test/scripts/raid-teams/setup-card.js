const {CLIENT, OUT} = require('../env');
const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--disable-web-security','--allow-running-insecure-content','--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessChecks']});
const c=await b.newContext({viewport:{width:1250,height:900},deviceScaleFactor:2});
await c.route(/^https?:\/\/localhost--8000\.psim\.us\//,r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html',body:require('fs').readFileSync(CLIENT + '/index.html','utf8')}):r.abort());
await c.route(/intergient|google|sim3|\/\/pokemonshowdown\.com/,r=>r.abort());
const p=await c.newPage();p.setDefaultTimeout(6000);const W=ms=>p.waitForTimeout(ms);
try{await p.goto('http://localhost--8000.psim.us/',{waitUntil:'domcontentloaded'});await W(5000);
await p.evaluate(()=>app.send('/trn RaidTester,0,'));await W(1000);await p.evaluate(()=>app.joinRoom('lobby'));await W(1500);
const card=p.locator('.infobox',{hasText:'AMC Showdown setup'}).last();
await card.screenshot({path:OUT + '/n-battle.png'});
const click=async v=>{await p.locator(`button[value="${v}"]`).last().click();await W(600);};
await click('/amchome mode raid');await card.screenshot({path:OUT + '/n-raid.png'});
await click('/amchome view rules');await card.screenshot({path:OUT + '/n-rules.png'});await click('/amchome view main');
await click('/raid new');await card.screenshot({path:OUT + '/n-open.png'});
await click('/raid card');await p.screenshot({path:OUT + '/n-page.png'});
await click('/raid cancel');console.log('start back',await p.locator('button[value="/raid new"]').count());
await click('/raid new');console.log('restarted',await p.locator('button[value="/raid cancel"]').count());
}catch(e){console.log(e.message.slice(0,300));await p.screenshot({path:OUT + '/n-page.png'});}
await b.close();})();
