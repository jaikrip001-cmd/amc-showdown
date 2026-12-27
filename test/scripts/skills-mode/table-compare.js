const {OUT, REPO} = require('../env');
global.Dex=require(REPO + '/dist/sim').Dex;
const S=require(REPO + '/dist/server/quiz-skills');const {chromium}=require('playwright');
const now=S.renderIntro(), old=now.replace(/padding:2px 4px/g,'padding:2px 8px').replace(/;background:rgba[^"]*/g,'');
const full=now.replace(/,0\.2\)/g,',1);color:#222');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:940,height:900},deviceScaleFactor:2});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded',timeout:40000});await p.waitForTimeout(3000);
console.log(await p.evaluate(({now,old,full})=>{
 const san=h=>BattleLog.sanitizeHTML(h);const kept=(san(now).match(/background:/g)||[]).length;
 const w=(h,px)=>{const d=document.createElement('div');d.className='battle-log';d.style.cssText=`position:static;width:${px}px;font:10pt Verdana,sans-serif`;d.innerHTML=san(h);document.body.appendChild(d);const i=d.querySelector('.infobox');const r=i.scrollWidth-i.clientWidth;d.remove();return r};
 const out={kept,over:{}};for(const px of [260,280,300,320,340,360,420])out.over[px]=[w(old,px),w(now,px)];
 const pane=(dark)=>`<div class="${dark?'dark':''}" style="background:${dark?'#222':'#eef2f5'};color:${dark?'#ddd':'#000'};padding:14px;display:flex;gap:20px">`+[['20% opacity (in the patch)',now],['Full-strength colors',full]].map(([t,h])=>`<div style="width:440px"><b>${dark?'Dark':'Light'}: ${t}</b><div class="battle-log" style="position:static;width:440px;height:auto;border:0;background:none;color:inherit">${san(h)}</div></div>`).join('')+'</div>';
 document.documentElement.className='';document.body.className='';document.body.style.cssText='margin:0;overflow:auto;position:static;height:auto;background:#fff';document.body.innerHTML='<div id=x style="width:940px;font:10pt Verdana,sans-serif">'+pane(false)+pane(true)+'</div>';
 return JSON.stringify(out)},{now,old,full}));
await p.locator('#x').screenshot({path:OUT + '/cmp.png'});process.exit()})();
