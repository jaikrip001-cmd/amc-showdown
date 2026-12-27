// Skills random battles: previews vs. a trace of leaks and errors
const {REPO} = require('../env');
const R=REPO + '/dist/sim/';const {BattleStream}=require(R+'battle-stream');const {Teams}=require(R+'teams');
let turns=0,nums=0,ms=0,nul=0;
for(let g=0;g<25;g++){const s=new BattleStream();s._writeLines(`>start {"formatid":"gen9amcrandomskills","seed":"${g+1},2,3,4"}\n>player p1 {"name":"a"}\n>player p2 {"name":"b"}`);const b=s.battle;
 const t=Date.now();while(!b.ended&&b.turn<60){for(const x of b.sides){const h=x.activeRequest?.hitPreviews;if(h){turns++;h.moves.forEach(m=>m?nums++:nul++);
  const foe=x.foe.active[0];const it=foe.getItem().name,ab=foe.getAbility().name;for(const m of h.moves)for(const f of m?.factors||[])if((f.name===it||f.name===ab)&&f.name!==x.active[0].getItem().name&&f.name!==x.active[0].getAbility().name&&!b.log.some(l=>l.includes(f.name)&&!l.startsWith('|raw|')))console.log('LEAK',f.name);
  if(x.activeRequest.active&&!h)console.log('no previews',b.turn)}}
 b.makeChoices()}ms+=Date.now()-t}
console.log({turns,nums,nul,msPerTurn:ms/turns*2});
