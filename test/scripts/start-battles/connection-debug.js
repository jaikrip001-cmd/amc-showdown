const {OUT} = require('../env');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--disable-web-security','--proxy-bypass-list=localhost;127.0.0.1']});
const p=await b.newPage();p.on('console',m=>console.log('C',m.text().slice(0,250)));p.on('pageerror',e=>console.log('E',e.message.slice(0,200)));p.on('requestfailed',r=>console.log('F',r.url().slice(0,120),r.failure().errorText));
await p.route('**/config/config.js*',async r=>{const x=await r.fetch();await r.fulfill({response:x,body:(await x.text())+"\n;Config.defaultserver={id:'localhost',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};Config.server=Config.defaultserver;"})});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded'});await p.waitForTimeout(9000);
console.log(await p.evaluate(()=>JSON.stringify({app:!!window.app,s:window.app&&app.socket&&[app.socket.readyState,app.socket.url],bf:!!window.BattleFormats,srv:window.Config&&Config.server,u:location.href})));
await p.screenshot({path:OUT + '/d.png'});await b.close()})()
