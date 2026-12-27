const {OUT} = require('../env');
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900},deviceScaleFactor:2});
p.on('console',m=>{if(/choose|WRAP/.test(m.text()))console.log('CON',m.text().slice(0,600))});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)));
await p.routeWebSocket(/psim\.us/,ws=>{const path=new URL(ws.url()).pathname;const up=new WebSocket('ws://localhost:8000'+path);const q=[];global.up=up;
up.onopen=()=>{q.forEach(m=>up.send(m));q.length=0};up.onmessage=e=>(/request\|./.test(e.data)&&console.log('REQ',e.data.match(/.{0,30}rqid.{0,20}/g)),ws.send(e.data));up.onclose=()=>ws.close();ws.onMessage(m=>{if(/choose/.test(m))console.log('SENT',m);up.readyState===1?up.send(m):q.push(m)});});
await p.route(/psim\.us/,async r=>{const u=new URL(r.request().url());try{const x=await fetch('http://localhost:8000'+u.pathname+u.search);r.fulfill({status:x.status,headers:{'content-type':x.headers.get('content-type')||'','access-control-allow-origin':'https://play.pokemonshowdown.com','access-control-allow-credentials':'true'},body:Buffer.from(await x.arrayBuffer())})}catch{r.abort()}});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded',timeout:40000});
await p.waitForTimeout(4000);
await p.evaluate(()=>{app.send('/trn Preview Player,0,')});await p.waitForTimeout(1500);
await p.evaluate(()=>{app.send('/join lobby')});await p.waitForTimeout(1500);
await p.evaluate(()=>{app.send('/amchome mode skills','lobby')});await p.waitForTimeout(1500);
await p.screenshot({path:OUT + '/1.png'});
await p.evaluate(()=>{app.send('/quizbot normal, gen9amcrandomskills','lobby')});await p.waitForTimeout(5000);
await p.screenshot({path:OUT + '/2.png'});
for(let i=0;i<1;i++){
 const room=await p.evaluate(()=>Object.keys(app.rooms).filter(r=>r.startsWith('battle')).pop());
global.up.send(JSON.stringify([room+'|/choose move 1']));await p.waitForTimeout(1500);
 await p.screenshot({path:`${OUT}/3-${i}.png`});
 await p.evaluate(([r,l])=>app.send('/answer '+l,r),[room,'CBD'[i]]);await p.waitForTimeout(400);await p.screenshot({path:`${OUT}/ans-${i}.png`});await p.waitForTimeout(i===0?1500:9000);
}
const t=await p.evaluate(()=>[...document.querySelectorAll('.battle-log .inner')].map(e=>e.innerText).join('=====')); console.log(t.slice(-3000)); process.stdout.write('');
await p.screenshot({path:OUT + '/4.png'});
process.exit(0)})().catch(e=>{console.log(e);process.exit(1)});
