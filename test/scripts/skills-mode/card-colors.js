const {OUT, REPO} = require('../env');
const R=REPO + '/dist/';global.Dex=require(R+'sim').Dex;global.Config={famatdata:REPO + '/data/famat'};
const S=require(R+'server/quiz-skills'),G=require(R+'server/quiz-gate');const {chromium}=require('playwright');
const q=G.famatBank().filter(x=>x.division==='Algebra I');const T=S.SKILL_TIERS;
const card=(i,typed)=>typed?G.renderTypedQuestion({...q[40+i],typed:true,ans:'3/4',unit:'cm'},90,'battle-x',false,'6/8: Simplify your answer','target',S.questionRules(T[i]),T[i]):G.renderQuestion(q[40+i*7],60,'famat',{division:'',test:''},'battle-x',false,S.questionRules(T[i]),T[i]);
const cards=[card(0),card(1),card(2),card(3,true)+G.renderResolved(q[3],'B','wrong',false,T[2])];
const full=G.renderFullPage(q[41],40,60,'battle-x','',T[1]);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:900},deviceScaleFactor:2});
await p.goto('https://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded',timeout:40000});await p.waitForTimeout(2500);
for(const dark of [false,true]){await p.evaluate(([cards,full,dark])=>{document.documentElement.className=dark?'dark':'';document.body.className=dark?'dark':'';document.body.style.cssText=`margin:0;overflow:auto;position:static;height:auto;background:${dark?'#222':'#eef2f5'};color:${dark?'#ddd':'#000'}`;
document.body.innerHTML='<div id=x style="display:flex;gap:12px;padding:12px;width:1476px;font:10pt Verdana,sans-serif">'+cards.map(c=>`<div class="battle-log" style="position:static;width:357px;height:auto;border:0;background:none;color:inherit">${BattleLog.sanitizeHTML(c)}</div>`).join('')+'</div><div id=f style="width:1000px">'+BattleLog.sanitizeHTML(full)+'</div>';
const d=document.querySelectorAll('#x details')[1];if(d)d.open=true;},[cards,full,dark]);await p.waitForTimeout(500);
await p.locator('#x').screenshot({path:`${OUT}/e-${dark?'dark':'light'}.png`});if(dark)await p.locator('#f').screenshot({path:OUT + '/e-full.png'});}
process.exit()})();
