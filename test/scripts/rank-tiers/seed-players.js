const {REPO, setAside} = require('../env');
const fs=require('fs');process.chdir(REPO);
global.Config={};global.Monitor={crashlog:e=>console.error(e)};
const G=require(REPO + '/dist/server/quiz-gate');
const qs=G.famatBank().filter(q=>/geometry/.test(q.id));
// difficulties so the ratings can spread
const diff={};qs.forEach((q,i)=>diff[q.id]=10+(i*7)%81);
if(!fs.existsSync('data/famat/difficulty.json'))fs.writeFileSync('data/famat/difficulty.json',JSON.stringify(diff));
else for(const [id,d] of Object.entries(JSON.parse(fs.readFileSync('data/famat/difficulty.json','utf8'))))if(id in diff)diff[id]=typeof d==='number'?d:d.difficulty;
const people={bulbafan:3000,mathlete:2450,quadratic:2200,player:1650,pythagoras:1900,eulerfan:1750,slowsolver:1400,guesser:1150,splash:800};
let t=Date.now()-20*864e5,out='';let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
const add=(u,skill,n)=>{for(let i=0;i<n;i++){const q=qs[Math.floor(rnd()*qs.length)];const r=1500+(diff[q.id]-30)*25;
 const p=1/(1+10**((r-skill)/400));const right=rnd()<p;t+=60000;
 out+=JSON.stringify({time:t,userid:u,qid:q.id,picked:'A',result:right?'right':'wrong',ms:60000,readMs:4000,mode:'1v1',battle:'battle-gen9ou-1'})+'\n';}};
for(const u in people)add(u,people[u],120);add('newkid',1500,6);add('oops',-4000,110);add('sleepy',-9000,900);
fs.mkdirSync('logs',{recursive:true});setAside('logs/answers.jsonl');setAside('logs/ranked.jsonl');fs.writeFileSync('logs/answers.jsonl',out);
let o='';const ids=Object.keys(people);for(let i=0;i<60;i++){const a=ids[i%9],b=ids[(i*5+1)%9];if(a===b)continue;t+=60000;o+=JSON.stringify({time:t,p1:a,p2:b,score:people[a]>people[b]?1:0,format:'gen9ou'})+'\n';}
fs.writeFileSync('logs/ranked.jsonl',o);
