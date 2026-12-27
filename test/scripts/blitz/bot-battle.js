// Mr. Commuting plays Blitz on the local server over a plain websocket
const {REPO} = require('../env');
const {WebSocket}=globalThis; const L=require(REPO + '/data/mathcounts/problems-2024.json');
const ws=new WebSocket('ws://localhost:8000/showdown/websocket'); let room='',n=0,bot=0,asked=null;
const T0=Date.now();const lg=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(1),...a);const out=s=>{if(/choose|answer/.test(s))lg('>>',s.split('|').slice(1).join('|').slice(0,80));ws.send(s)};
ws.onmessage=e=>{const m=String(e.data);
 if(m.includes('|challstr|')){out('|/trn Solo'+Date.now()%9999+',0,');setTimeout(()=>out('|/quizbot hard, gen9mathcountsblitz'),800)}
 const r=/^>(battle-\S+)/.exec(m); if(!r)return; room=r[1];
 for(const l of m.split('\n')){
  if(/Mr\. Commuting (got|didn)/.test(l)){bot++;if(bot<5)console.log(l)}
  if(l.startsWith('|request|{')){const q=JSON.parse(l.slice(9)); lg('req',q.rqid,q.wait?'wait':q.forceSwitch?'switch':'move',q.noCancel?'noCancel':''); if(q.wait||q.noCancel)continue;
   if(q.forceSwitch){const i=q.side.pokemon.findIndex((p,i)=>i&&!p.condition.endsWith('fnt'));if(i>0)out(`${room}|/choose switch ${i+1}|${q.rqid}`)}
   else if(q.active)out(`${room}|/choose move ${q.active[0].moves.findIndex(m=>!m.disabled)+1||1}|${q.rqid}`)}
  const c=/quizanswer\} (mathcounts-[\w-]+)/.exec(l); if(c&&l.startsWith('|uhtml|quiz')){asked=c[1];n++;const p=L.find(x=>'mathcounts-'+x.id===asked);setTimeout(()=>out(`${room}|/answer ${p.answer} ${asked}`),50)}
  if(/^\|(win|tie|error|bigerror|inactive|turn|faint)/.test(l))lg(l);
  if(l.startsWith('|win|')){console.log('questions',n,'bot answers',bot);setTimeout(()=>process.exit(),800)}
 }};
setTimeout(()=>{console.log('stopped after',n,'questions; bot',bot);process.exit()},55000);
