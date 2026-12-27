const {REPO} = require('../env');
const R=REPO + '/dist/';
process.chdir(REPO);
const sim=require(R+'sim');Object.assign(global,{Dex:sim.Dex,Teams:sim.Teams,toID:sim.Dex.toID,Config:{}});
const TR=require(R+'server/team-raid'),RB=require(R+'server/raid-bots'),T=require(R+'server/raid-bot-teams');
const {Battle}=sim;const {raidBossChoice}=require(R+'sim/raid-boss-ai');const {raidTeammateChoice}=require(R+'sim/raid-teammate-ai');const QG=require(R+'server/quiz-gate');
const mode=process.argv[2],N=+process.argv[3],verbose=process.argv[4];
let wins=0,turns=0,bad=0;const uses={},dead={};
for(let g=0;g<N;g++){
 const boss=TR.makeBoss();const b=new Battle({formatid:'gen9amcrandomteamraid'});
 const ents=[g%2?'jimbot':'crackers',g%2?'crackers':'jimbot','jimbot'].map((id,i)=>{const l=RB.RAID_BOTS[id].teams;return {name:l[(g+i*5)%l.length].name,team:RB.packTeam(l[(g+i*5)%l.length],boss)}});
 ents.forEach((e,i)=>b.setPlayer('p'+(i+1),{name:'B'+i,team:mode==='party'&&i==2?TR.makePartyTeam():e.team}));
 b.setPlayer('p4',{name:'Boss',team:boss});
 let guard=0;
 while(!b.ended&&guard++<300){
  const sp={};
  if(b.requestState==='move'){const m=[1,1.25,1.5,3][Math.floor(Math.random()*4)];b.raidDamageMod=m;for(const s of ['p1','p2','p3'])sp[s]=Math.random()<.6?(Math.random()<.5?2:1):0;b.raidSpeedMods=sp;}
  const cs=[];
  for(const s of b.sides){ if(!s.activeRequest||s.isChoiceDone()||s.activeRequest.wait)continue;
   const move=b.requestState==='move';const seed=JSON.stringify(b.prng.getSeed());
   let c=s.id==='p4'?raidBossChoice(b,s):(mode==='random'||sp[s.id]===0&&move)&&move?QG.randomMoveChoice(JSON.stringify(s.activeRequest)):raidTeammateChoice(b,s);
   if(seed!==JSON.stringify(b.prng.getSeed()))throw Error('prng touched');
   if(move&&s.id!=='p4'&&sp[s.id]!==0){const m=/^move (\d)/.exec(c);const mon=s.active[0];const k=mon.species.baseSpecies+': '+(m?s.activeRequest.active[0].moves[m[1]-1].id:c.split(' ')[0])+(c.includes('terast')?'+tera':'');uses[k]=(uses[k]||0)+1;}
   if(move&&s.id!=='p4'&&sp[s.id]!==0){const m=/^move (\d)/.exec(c);const mon=s.active[0];const id=m&&s.activeRequest.active[0].moves[m[1]-1].id;
 if(['recover','slackoff','softboiled','roost','synthesis','morningsun','strengthsap','wish','lifedew','milkdrink','moonlight'].includes(id)){global.H=(global.H||[]);H.push([Math.round(100*mon.hp/mon.maxhp),id,mon.species.name])}
 if(id){const mv=Dex.moves.get(id);if(mv.category==='Status'){global.Z=global.Z||{};}}}
 cs.push([s,c]);}
  const t=b.turn;
  for(const [s,c] of cs){if(b.ended)break; if(!s.activeRequest||s.isChoiceDone())continue; if(!b.choose(s.id,c)){bad++;console.log('BAD',s.id,c,s.choice.error);s.clearChoice();b.choose(s.id,'default');}}
 }
 if(guard>=300)console.log('LONG',g);
 if(b.log.some(l=>l.includes('raid boss is defeated')))wins++; turns+=b.turn;
 if(verbose&&g==0)console.log(ents.map(e=>e.name),b.log.filter(l=>/^\|(turn|move|switch|-boost|-unboost|win|-tera|-mega|-weather|-fieldstart|-sidestart)/.test(l)).slice(0,150).join('\n'));
}
console.log(mode,'wins',wins+'/'+N,'avg turns',(turns/N).toFixed(1),'bad',bad);
const heals=global.H||[];heals.sort((a,b)=>b[0]-a[0]);console.log('heals',heals.length,JSON.stringify(heals.slice(0,15)));if(0)console.log(Object.entries(uses).sort().map(([k,v])=>k+' '+v).join(', '));
