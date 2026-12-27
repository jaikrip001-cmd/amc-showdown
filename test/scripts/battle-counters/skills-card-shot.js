const {CLIENT, OUT, REPO} = require('../env');
global.Config={};global.toID=require(REPO + '/dist/sim/dex-data').toID;
const fs=require('fs'),os=require('os');const{chromium}=require('playwright');const R=REPO + '/';process.chdir(R);
(async()=>{const br=await chromium.launch();const dir=fs.mkdtempSync(os.tmpdir()+'/famat-');fs.mkdirSync(dir+'/images');Config.famatdata=dir;
const T={easy:'1. What is the value of 3 + 4 × 5?<br><br>A) 17 &emsp; B) 23 &emsp; C) 27 &emsp; D) 35 &emsp; E) 60',hard:'14. How many positive integers less than 100 are divisible by 6 but not by 4?<br><br>A) 4 &emsp; B) 8 &emsp; C) 12 &emsp; D) 16 &emsp; E) 20',typed:'5. A triangle has sides of 9 cm, 12 cm and 15 cm. How long is the altitude to its longest side?'};
for(const [k,t] of Object.entries(T)){const g=await br.newPage({viewport:{width:640,height:k=='typed'?50:90}});await g.setContent(`<body style="margin:6px;font:19px serif">${t}`);await g.screenshot({path:`${dir}/images/${k}.png`});await g.close()}
const G=require(R+'dist/server/quiz-gate'),S=require(R+'dist/server/quiz-skills'),H=require(R+'dist/server/hit-badge');
const hit=(move,mult)=>({id:toID(move),move,mult,factors:[]});
const q=(k,exam,num,o={})=>({id:k,file:k,contest:'famat',exam,num,ans:'B',level:0,...o});
const sk=(k,ti,mv,typed)=>{const t=S.SKILL_TIERS[ti];const h=H.renderBadge(hit(...mv),{steps:[[Infinity,t.right]],height:(typed?G.ANSWER_HEIGHT:G.LETTERS_HEIGHT)[0]});
 const x=typed?G.renderTypedQuestion(q(k,'Sample Target',5,{unit:'cm',typed:true}),90,'battle-1',false,'','target',S.questionRules(t),t,h):G.renderQuestion(q(k,'Sample Test',ti?14:1),60,'10',undefined,'battle-1',false,S.questionRules(t),t,h);return x+G.renderTimer(50,60)};
const plain=G.renderQuestion(q('hard','Sample Test',14),60,'10',undefined,'battle-1')+G.renderTimer(50,60);
const cs=[[306,sk('easy',0,['Tackle',1.5])],[306,sk('hard',2,['Earthquake',2.25])],[306,sk('typed',3,['Moonblast',3],1)],[306,plain],
[306,sk('easy',0,['Tackle',1.5]),1],[306,sk('hard',2,['Earthquake',2.25]),1],[306,sk('typed',3,['Moonblast',3],1),1],[306,plain,1]];
if(process.argv[2])cs.splice(0,8,[210,sk('hard',2,['Earthquake',2.25])],[210,plain],[600,sk('hard',2,['Earthquake',2.25]),1],[306,sk('easy',0,['Tackle',1.5]).replace('<details>','<details open>'),1],[900,G.renderFullPage(q('hard','Sample Test',14),50,60,'battle-1','',S.SKILL_TIERS[2],H.renderBadge(hit('Earthquake',2.25),{steps:[[99,2]],height:48}))]);
const css=['battle-log','client'].map(f=>fs.readFileSync(CLIENT + '/'+f+'.css')).join('\n');
const p=await br.newPage({viewport:{width:1320,height:760},deviceScaleFactor:process.argv[2]?1:2});
await p.setContent(`<style>${css} body{overflow:auto!important;background:#eef2f5}.w{float:left;margin:4px;padding:4px;font-family:Verdana,sans-serif;font-size:10pt;color:#000}.d{background:#222;color:#ddd}</style>`);
await p.addScriptTag({content:fs.readFileSync(CLIENT + '/html-css-sanitizer-minified.js','utf8')});await p.evaluate(()=>{window.exports={};window.Config={routes:{}}});
for(const f of ['battledata.js','battle-log.js'])await p.addScriptTag({content:fs.readFileSync(CLIENT + '/'+f,'utf8')});
await p.evaluate(cs=>{cs.forEach(([w,h,d],i)=>{const e=document.createElement('div');e.className='w chat-log '+(d?'dark d':'');e.style.cssText=`width:${w}px;position:static;`+(i==4&&cs.length==8?'clear:left':'');e.innerHTML='<div class="inner"><div class="notice">'+BattleLog.sanitizeHTML(h)+'</div></div>';document.body.append(e)})},cs);
await p.waitForTimeout(300);await p.screenshot({path:process.argv[2]?OUT + '/s4.png':OUT + '/s3.png',fullPage:true});await br.close();process.exit()})()
