const {CLIENT, OUT, REPO} = require('../env');
const fs=require('fs');const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const dir=fs.mkdtempSync(OUT + '/q-');fs.mkdirSync(dir+'/images');
const c=await b.newPage({viewport:{width:900,height:110},deviceScaleFactor:2});await c.setContent('<body style="font:20px serif">Sample question');
await c.screenshot({path:dir+'/images/t1.png'});
const q={id:'t1',contest:'famat',division:'Algebra I',round:'State',exam:'Sample',year:2008,num:4,of:30,ans:'B',parts:{A:'1',B:'2',C:'3',D:'4'}};
fs.writeFileSync(dir+'/problems.idx',JSON.stringify({problems:[q]}));
global.Config={famatdata:dir,famatteamdata:dir,teamraiddata:dir};
const D=REPO + '/dist/server/';const G=require(D+'quiz-gate');let R=require(D+'team-raid');
const t={...q,typed:true};
const cards={mc:G.renderQuestion(q,55,'famat',{division:'',test:''},'battle-1'),blitz:G.renderTypedQuestion(t,55,'battle-1'),full:G.renderFullPage(q,30,55,'battle-1')};
const rfs=fs.readFileSync;fs.readFileSync=(p,...a)=>rfs(String(p).endsWith('t1.png')?dir+'/images/t1.png':p,...a);
cards.raid=R.renderPart(q,'A',60,'battle-1');cards.meteor=R.renderMeteor(q,'battle-1');cards.raidfull=R.renderFullPage(q,'A',false,30,60,'battle-1');
for(const dark of [0,1])for(const w of [680,340]){const p=await b.newPage({viewport:{width:w,height:900},deviceScaleFactor:2});
 await p.setContent(`<html class="${dark?'dark':''}"><body style="margin:0;background:${dark?'#222':'#eef2f5'};color:${dark?'#ddd':'#000'}"><div id="r"></div></body></html>`);
 for(const f of ['battle-log.css','battle.css','oldclient.css'])await p.addStyleTag({path:CLIENT + '/'+f});
 for(const f of ['jquery-2.2.4.min.js','ps-polyfill.js','config.js','html-css-sanitizer-minified.js','lodash.core.js','battledata.js','battle-log.js'])await p.addScriptTag({path:CLIENT + '/'+f});
 console.log(w,dark,await p.evaluate(cs=>{const r=document.querySelector('#r');r.innerHTML=Object.entries(cs).map(([n,h])=>`<div id="${n}">${BattleLog.sanitizeHTML(h)}</div>`).join('');
 return Object.keys(cs).map(n=>n+' '+[...document.querySelectorAll('#'+n+' .button')].filter(e=>/Fullscreen|Report|Back to/.test(e.textContent)).map(e=>{const x=e.getBoundingClientRect();return e.textContent.trim().slice(-10)+' top'+x.top.toFixed(1)+' h'+x.height.toFixed(1)}).join(' | ')).join('\n')},cards));
 if(!dark&&w===680)await p.locator('#mc').screenshot({path:OUT + '/match.png'});}
await b.close()})()
