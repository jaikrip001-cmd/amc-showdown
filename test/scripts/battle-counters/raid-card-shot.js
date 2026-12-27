const {CLIENT, OUT, REPO} = require('../env');
global.Config={};
const fs=require('fs'),os=require('os'),path=require('path');const{chromium}=require('playwright');
const R=REPO + '/';process.chdir(R);
(async()=>{const br=await chromium.launch();
const g=await br.newPage({viewport:{width:1160,height:120}});await g.setContent('<body style="margin:8px;font:19px serif;width:860px">6. A coin is weighted such that the probability of flipping a head is <i>p</i>. This coin is flipped 10 times. Given that the probability of flipping 3 heads is equal to the probability of flipping 5 tails, find [100p].');
const dir=fs.mkdtempSync(os.tmpdir()+'/famat-');fs.mkdirSync(dir+'/images');await g.screenshot({path:dir+'/images/x.png'});
const q0={id:'x',division:'Statistics',exam:'2011 January Regional (FAMAT) Statistics Team',num:6,of:15,ans:'36'};
fs.writeFileSync(dir+'/team.idx',JSON.stringify({problems:[q0]}));Config.famatdata=dir;
const T=require(R+'dist/server/team-raid');const QG=require(R+'dist/server/quiz-gate');T.reloadBank();const HB=require(R+'dist/server/hit-badge');
const hit={move:'Crunch',id:'crunch',mult:2.25*.6667*1.5,factors:[{name:"Landorus's +1 Def",mult:.6667},{name:'Choice Band',mult:1.5},{name:'STAB',mult:1.5},{name:'Strong Jaw',mult:1.5}]};
const card=(secs,k,h=hit,label='')=>`<div class="notice uhtml-a">${''}</div>`&&T.renderPart(q0,label,secs,'battle-1','',HB.renderBadge(h,{steps:T.speedTiers(75),height:QG.ANSWER_HEIGHT[0],key:k}))+QG.renderTimer(71,75);
const css=['battle-log','client'].map(f=>fs.readFileSync(CLIENT + '/'+f+'.css')).join('\n');
const p=await br.newPage({viewport:{width:1220,height:640},deviceScaleFactor:1.4});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
const long={...hit,move:'Mountain Gale Extra',mult:24.3};
await p.setContent(`<style>${css} body{overflow:auto!important;background:#eef2f5}.w{float:left;margin:8px;font-family:Verdana,sans-serif;font-size:10pt;color:#000}.d{background:#222;color:#ddd}</style>`);
for(const f of ['html-css-sanitizer-minified.js'])await p.addScriptTag({content:fs.readFileSync(CLIENT + '/'+f,'utf8')});
await p.evaluate(()=>{window.exports={};window.Config={routes:{}};});
for(const f of ['battledata.js','battle-log.js'])await p.addScriptTag({content:fs.readFileSync(CLIENT + '/'+f,'utf8')});
console.log('sanitizer', await p.evaluate(()=>typeof BattleLog+' '+typeof BattleLog?.sanitizeHTML));
await p.evaluate(cs=>{for(const [w,h,d] of cs){const e=document.createElement('div');e.className='w chat-log '+(d?'dark d':'');e.style.cssText=`width:${w}px;position:static`;e.innerHTML='<div class="inner"><div class="notice">'+BattleLog.sanitizeHTML(h)+'</div></div>';document.body.append(e)}},
 (()=>{const B=(u,o)=>QG.renderTypedQuestion({id:'x',file:'x',contest:'famat',typed:true,exam:'2000 MATHCOUNTS Chapter Sprint',num:1,unit:u},45,'battle-1',false,'',o)+QG.renderTimer(41,45);return [[306,card(75,'a')],[306,B('hours')],[250,B('square centimeters')],[306,T.renderMeteor(q0,'battle-1')],[540,card(75,'c'),1]]})());
await p.waitForTimeout(300);await p.screenshot({path:OUT + '/s1.png'});
// timing
await p.evaluate(c=>{document.body.innerHTML='<div id=t style="width:300px"></div><div style="height:4000px"></div>';t.innerHTML=BattleLog.sanitizeHTML(c)},card(9,'t1'));
const img=()=>p.locator('#t img[alt*=multiplier]').screenshot();
await p.waitForTimeout(500);const shots=[];shots.push(await img()); // tiers 3,6,9 less .5
await p.waitForTimeout(2700);shots.push(await img());
await p.evaluate(()=>scrollTo(0,3000));await p.waitForTimeout(2900);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150);shots.push(await img());
const m=await br.newPage({viewport:{width:300,height:60}});await m.setContent(shots.map(b=>`<img src="data:image/png;base64,${b.toString('base64')}"> `).join(''));await m.screenshot({path:OUT + '/s2.png'});
await br.close();process.exit()})()
