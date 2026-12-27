// win rate of one kind of player against another in Skills random battles, both choosing moves with the raid boss AI
const {REPO} = require('../env');
const R=REPO + '/dist/';
const {BattleStream}=require(R+'sim/battle-stream');
const {raidBossChoice}=require(R+'sim/raid-boss-ai');
const {Teams}=require(R+'sim');
global.Dex=require(R+'sim').Dex;
const S=require(R+'server/quiz-skills');const G=require(R+'server/quiz-gate');
if(process.env.T)JSON.parse(process.env.T).forEach((t,i)=>['right','missDamage','heal','boost'].forEach((k,j)=>{S.SKILL_TIERS[i][k]=t[j]}));
const [,,arg,n]=process.argv;
const [a,b]=arg.split(':'); // each: chance, or n<chance> for normal rules
function act(st,bt,side,spec){
  const req=side.activeRequest; if(!req||side.isChoiceDone()) return;
  let choice=null;
  if(req.active&&!req.forceSwitch){
    const p=+spec; const t=S.tierFor(p); const ok=Math.random()<p;
    const e=S.skillEffect(t,ok?'right':'wrong',G.pickBoostStat());
    st.quizskill(`${side.id} ${JSON.stringify(e)}`);
    if(!ok) choice=G.randomMoveChoice(JSON.stringify(req));
  }
  choice=choice||raidBossChoice(bt,side,Math.random,{tera:'auto',noise:.3,smartSwitch:true})||'default';
  if(!bt.choose(side.id,choice)){side.clearChoice();bt.choose(side.id,'default');}
}
let win=0,done=0,turns=0;
(async()=>{for(let i=0;i<n;i++){
  const st=new BattleStream({noCatch:true});(async()=>{for await(const _ of st);})();
  st._writeLines('>start {"formatid":"gen9amcrandomskills"}');
  st._writeLines('>player p1 '+JSON.stringify({name:'A',team:Teams.pack(Teams.generate('gen9randombattle'))}));
  st._writeLines('>player p2 '+JSON.stringify({name:'B',team:Teams.pack(Teams.generate('gen9randombattle'))}));
  const bt=st.battle;let k=0;
  while(!bt.ended&&k++<600&&bt.turn<200){act(st,bt,bt.sides[0],a);act(st,bt,bt.sides[1],b);}
  if(bt.ended){done++;turns+=bt.turn;if(bt.winner==='A')win++;else if(!bt.winner)win+=.5;}
}
console.log(arg,'A wins',(100*win/done).toFixed(1)+'%','of',done,'turns',(turns/done).toFixed(1));process.exit()})();
