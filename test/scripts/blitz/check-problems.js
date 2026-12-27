const {REPO} = require('../env');
const T=require(REPO + '/dist/server/typed-answers'),fs=require('fs');
let L=[];for(const f of fs.readdirSync(REPO + '/data/mathcounts'))if(/^problems.*json$/.test(f))L.push(...JSON.parse(fs.readFileSync(REPO + '/data/mathcounts/'+f)));
const D=JSON.parse(fs.readFileSync(REPO + '/data/mathcounts/difficulty.json'));
console.log(L.length,'blitz',L.filter(p=>p.use.includes('blitz')).length,'no diff',L.filter(p=>!D[p.id]).length,'no img',L.filter(p=>!fs.existsSync(REPO + '/data/mathcounts/'+p.image)).length,'sol',L.filter(p=>p.solution).length,'solmissing',L.filter(p=>p.solution&&!fs.existsSync(REPO + '/data/mathcounts/'+p.solution)).length,'dup',L.length-new Set(L.map(p=>p.id)).size);
console.log('ex',JSON.stringify(L.find(p=>p.solution)), JSON.stringify(L.filter(p=>p.accept).slice(0,400).map(p=>[p.answer,p.unit,p.accept])));
console.log(Object.entries(L.reduce((a,p)=>(a[p.round+p.use]=(a[p.round+p.use]||0)+1,a),{})));
const show=[],text=[];
for(const p of L){const s=T.gradeAnswer(p.answer,p.answer,p.unit||'',p.accept).result,h=T.gradeAnswer(p.answer,T.showAnswer(p.answer,p.unit||'',p.accept),p.unit||'',p.accept).result;
 if(s!=='right'||h!=='right')show.push([p.id,p.answer,p.unit,s,h].join(' ~ '));
 const g=T.gradeAnswer(p.answer,'zzz',p.unit||'',p.accept).result; if(g==='wrong')text.push(p.answer+(p.unit?' ['+p.unit+']':''))}
console.log('SELF-FAIL',show.length);console.log(show.join('\n'));
let bad=0;for(const p of L)for(const a of p.accept||[])if(T.gradeAnswer(p.answer,a,p.unit,p.accept).result!=='right'){bad++;console.log('ACC',p.answer,a)}
// numeric keys that count as unfinished themselves, and odd units
console.log('UNFINISHED KEYS',L.filter(p=>T.gradeAnswer('0',p.answer,p.unit).result==='retry').filter(p=>/^[\d\s.,\/^*×−sqrtπ()+-]+$/.test(p.answer)).map(p=>p.id+': '+p.answer).join(' ; '));
const u={};for(const p of L)if(p.unit)u[p.unit]=(u[p.unit]||0)+1;console.log(Object.entries(u).sort((a,b)=>b[1]-a[1]).slice(0,90).map(x=>x.join(':')).join(' | '));
// false positives: every key against other keys' answers and near misses must not be right unless the numbers are really equal
let fp=[];for(let i=0;i<L.length;i++){const p=L[i];for(const j of [1,7,31,113,509,1201]){const o=L[(i+j)%L.length];if(o.answer!==p.answer&&T.gradeAnswer(p.answer,o.answer,p.unit,p.accept).result==='right')fp.push(p.answer+' <- '+o.answer)}
 const m=/^[−-]?(\d+)$/.exec(p.answer);if(m&&T.gradeAnswer(p.answer,String(+m[1]+1),p.unit).result!=='wrong')fp.push(p.answer+' <- +1')}
console.log('FP',[...new Set(fp)].join(' ; '));
