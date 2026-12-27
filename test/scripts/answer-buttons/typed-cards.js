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

const c2={raidA:cards.raid,meteor:cards.meteor,aime:G.renderTypedQuestion({...q,typed:true},180,'battle-1',false,'','aime'),blitz:G.renderTypedQuestion({...q,typed:true},30,'battle-1'),unit:G.renderTypedQuestion({...q,typed:true,unit:'cm^2'},180,'battle-1',false,'','target'),raidfull:cards.raidfull};
for(const [w,dark] of [[230,0],[280,0],[340,1],[440,0],[680,0]]){const p=await b.newPage({viewport:{width:w,height:1700},deviceScaleFactor:2});
 await p.setContent(`<html class="${dark?'dark':''}"><body style="margin:0;font:10pt 'DejaVu Sans',sans-serif;background:${dark?'#222':'#eef2f5'};color:${dark?'#ddd':'#000'}"><div id="r"></div></body></html>`);
 for(const f of ['battle-log.css','battle.css','oldclient.css'])await p.addStyleTag({path:CLIENT + '/'+f});
 await p.addStyleTag({content:"html,body{overflow:visible!important}.button,.textbox{font-family:'DejaVu Sans'!important}"});
 for(const f of ['jquery-2.2.4.min.js','ps-polyfill.js','config.js','html-css-sanitizer-minified.js','lodash.core.js','battledata.js','battle-log.js'])await p.addScriptTag({path:CLIENT + '/'+f});
 console.log(w,await p.evaluate(cs=>{document.querySelector('#r').innerHTML=Object.entries(cs).map(([n,h])=>`<div id="${n}" style="margin-bottom:8px">${BattleLog.sanitizeHTML(h)}</div>`).join('');
 return Object.keys(cs).map(n=>n+' '+[...document.querySelectorAll('#'+n+' .button')].filter(e=>/^(Submit|Skip)$/.test(e.textContent.trim())).map(e=>{const x=e.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(e);const t=g.getBoundingClientRect();return e.textContent+' '+[x.left,x.top,x.right,x.bottom].map(Math.round)+' offcenter '+((t.left+t.right-x.left-x.right)/2).toFixed(1)+','+((t.top+t.bottom-x.top-x.bottom)/2).toFixed(1)}).join(' | ')+' box:'+(e=>{const x=e.getBoundingClientRect();return [x.left,x.top,x.right,x.bottom].map(Math.round)})(document.querySelector('#'+n+' input'))+' input:'+(i=>{i.value=i.placeholder;const o=i.scrollWidth>i.clientWidth;i.value='';return getComputedStyle(i).textAlign+(o?' CLIPPED':' fits')})(document.querySelector('#'+n+' input'))+' hscroll:'+[...document.querySelectorAll('#'+n+' .infobox')].map(e=>e.scrollWidth>e.clientWidth)).join('\n')},c2));
 await p.locator('#r').screenshot({path:`${OUT}/N${w}.png`});}
{const p=await b.newPage({viewport:{width:440,height:900}});await p.setContent('<div id=r></div>');for(const f of ['battle-log.css','battle.css','oldclient.css'])await p.addStyleTag({path:CLIENT + '/'+f});await p.evaluate(h=>{document.querySelector('#r').innerHTML=h},c2.aime);console.log('AIME440',await p.evaluate(()=>[...document.querySelectorAll('.infobox, .infobox > div, form, form > div')].map(e=>{const x=e.getBoundingClientRect();return e.tagName+' '+[x.left,x.top,x.width,x.height].map(Math.round)}).join(' | ')))}
await b.close()})()
