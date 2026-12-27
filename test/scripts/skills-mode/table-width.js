const {REPO} = require('../env');
global.Dex=require(REPO + '/dist/sim').Dex;
const now=require(REPO + '/dist/server/quiz-skills').renderIntro();const old=now.replace(/padding:2px 4px/g,'padding:2px 8px');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded',timeout:40000});await p.waitForTimeout(2500);
console.log(await p.evaluate(([old,now])=>{const o=[];for(const px of [300,320,330,340,350,360,380])o.push([px,...[old,now].map(h=>{const d=document.createElement('div');d.className='battle-log';d.style.cssText=`position:static;width:${px}px;font:10pt "DejaVu Sans"`;d.innerHTML=BattleLog.sanitizeHTML(h);document.body.appendChild(d);const i=d.querySelector('.infobox');const r=i.scrollWidth-i.clientWidth;d.remove();return r})]);return JSON.stringify(o)},[old,now]));process.exit()})()
