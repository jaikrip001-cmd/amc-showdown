const {REPO} = require('../env');
const R=REPO + '/dist/';
const {Dex}=require(R+'sim/dex');const {Battle}=require(R+'sim/battle');const {Teams}=require(R+'sim/teams');const {PRNG}=require(R+'sim/prng');
global.Dex=Dex;Dex.includeFormats&&Dex.includeFormats();
const [,,fmt,from,to]=process.argv;let n=0,bad=0,wins=0,lines=0,tot={},crash=0;const badl={};
for(let g=+from;g<+to;g++){const raid=fmt.includes('raid');const rng=new PRNG([g,2,3,4]);
 const mk=()=>Teams.pack(Teams.generate('gen9randombattle'));
 const b=new Battle({formatid:fmt,seed:[g,5,6,7]});
 const oa=b.actions.getDamage.bind(b.actions);let last;b.actions.getDamage=(s,t,m,x)=>{const st=s&&s.storedStats&&{a:s.storedStats[m.overrideOffensiveStat||(m.category==='Physical'?'atk':'spa')],d:t.storedStats[m.overrideDefensiveStat||(m.category==='Physical'?'def':'spd')]};const r=oa(s,t,m,x);last={r,st,m,s,t,bp:m.basePower};
  if(typeof r==='number'&&r>40&&!m.basePowerCallback&&!m.damage&&!m.damageCallback&&!m.ohko&&!m.overrideOffensivePokemon&&!('wonderroom' in b.field.pseudoWeather)){
   const f=b.hitFactors;if(!f)return r;const mult=f.reduce((a,x)=>a*x.mult,1);const raw=Math.floor(Math.floor(Math.floor(2*s.level/5+2)*m.basePower*st.a/st.d)/50)+2;
   // +2 isn't scaled by stat/BP factors, so allow some slack
   const q=r/(raw*mult);n++;if(q<0.80||q>1.06){bad++;const k=m.id;badl[k+n]=[q.toFixed(2),m.basePower,r,raw,s.name,s.ability,s.item,Object.keys(s.volatiles).join('+'),t.name,t.ability,t.item,Object.keys(t.volatiles).join('+'),s.terastallized||'',f.map(x=>x.name+' '+x.mult.toFixed(2)).join()]}
   for(const x of f){tot[x.name]=(tot[x.name]||0)+1}}
  return r};
 try{
 const c=raid?4:2;for(let i=1;i<=c;i++)b.setPlayer('p'+i,{name:'P'+i,team:mk()});
 let k=0;while(!b.ended&&k++<250){
  if(raid&&b.requestState==='move'){b.raidDamageMod=[1,1.25,1.5,3][rng.random(4)];b.raidSpeedMods={p1:2,p2:0.5,p3:1}}
  if(!raid)b.skillsDamage={p1:{result:'right',tier:'Hard',damage:2,turn:b.turn},p2:{result:'wrong',tier:'Easy',damage:.5,turn:b.turn}};
  for(const s of b.sides){if(s.isChoiceDone())continue;let ok=false;if(b.requestState==='move'){const m='move '+(1+rng.random(4));ok=s.choose(m+(rng.random(4)?'':' terastallize'))||(s.clearChoice(),s.choose(m));}if(!ok||!s.isChoiceDone()){s.clearChoice();s.autoChoose()}}
  b.commitChoices();}
 if(b.ended)wins++;
 lines+=b.log.filter(l=>l.startsWith('|raw|')).length;
 }catch(e){crash++;console.log(e.stack.slice(0,500))}
}
console.log({fmt,n,bad,wins,lines,crash});console.log(badl);console.log(Object.keys(tot).join(', '));
