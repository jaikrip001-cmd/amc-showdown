const {OUT} = require('../env');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
let LOG=()=>{};
const mk=async(name,dark)=>{const c=await b.newContext({viewport:{width:1250,height:1000},deviceScaleFactor:2,colorScheme:dark?'dark':'light'});const p=await c.newPage();p.on('websocket',w=>{w.on('framesent',f=>/choose|answer/.test(f.payload)&&console.log(name,'>',String(f.payload).slice(0,150)));w.on('framereceived',f=>/request|rror/.test(f.payload)&&console.log(name,'<',String(f.payload).slice(0,230)))});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/config\/config\.js/,async r=>{const x=await r.fetch();r.fulfill({response:x,body:(await x.text())+"\n;Config.defaultserver={id:'localhost',protocol:'http',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false};"});});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded',timeout:40000});
await p.waitForFunction(()=>window.app&&app.socket&&app.socket.readyState===1,null,{timeout:25000}).catch(e=>console.log('nosock'));
await p.waitForTimeout(2000);
await p.evaluate(([n,d])=>{Storage.prefs('theme',d?'dark':'light');document.documentElement.classList.toggle('dark',d);app.send('/trn '+n+',0,');},[name,dark]);
await p.waitForTimeout(1500);return p;};
LOG=p=>p.on('websocket',w=>{w.on('framesent',f=>/choose|answer/.test(f.payload)&&console.log('>',String(f.payload).slice(0,150)));w.on('framereceived',f=>/request|error/.test(f.payload)&&console.log('<',String(f.payload).slice(0,230)))});
const L=await mk('Player',false),D=await mk('Mathlete',true);
// a battle with a rating change at the end
await L.evaluate(()=>app.send('/famatdivision geometry'));await D.evaluate(()=>app.send('/famatdivision geometry'));
await D.evaluate(()=>app.send('/challenge Player, gen9randombattle'));await L.waitForTimeout(1000);await L.evaluate(()=>app.send('/accept Mathlete'));await L.waitForTimeout(3000);
await L.waitForTimeout(3000);console.log(await L.evaluate(()=>{const r=app.rooms[Object.keys(app.rooms).find(r=>r.startsWith('battle-'))];return JSON.stringify([r.request&&r.request.rqid,r.request&&r.request.wait,r.choice])}));for(let i=0;i<3;i++){for(const p of [L,D]){await p.click('button[name=chooseMove]',{timeout:6000}).catch(e=>console.log('nomove'));await p.waitForTimeout(700);await p.evaluate(()=>{const id=Object.keys(app.rooms).find(r=>r.startsWith('battle-'));app.send('/answer A',id)});}await L.waitForTimeout(4000);}
await D.evaluate(()=>app.send('/forfeit',Object.keys(app.rooms).find(r=>r.startsWith('battle-'))));
await L.waitForTimeout(3000);await L.screenshot({path:OUT + '/battle.png'});
console.log(await L.evaluate(()=>[...document.querySelectorAll('.infobox')].map(e=>e.innerText).filter(t=>/rating/i.test(t)).join('\n---\n')));
await b.close();})().catch(e=>{console.log(e);process.exit(1)});
