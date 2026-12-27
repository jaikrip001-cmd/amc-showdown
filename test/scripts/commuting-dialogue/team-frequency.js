const QB=require('../../../dist/server/quiz-bot');const {Teams}=require('../../../dist/sim/teams');
describe('CAPS',()=>{for(const f of process.env.F.split(','))it(f,()=>{const end=Date.now()+6000;let n=0,c=0,dup=0,nul=0,bad=0;while(Date.now()<end){n++;const t=QB.makeBotTeam(f);if(!t){nul++;continue}
const s=Teams.unpack(t.team)||[];const k=s.filter(x=>x.species==='Serperior');if(k.length)c++;if(k.length>1)dup++;if(k.some(x=>x.item!=='Dunce Cap'))bad++;}
console.log(f,n,'null',nul,'dup',dup,'nocap',bad,(100*c/n).toFixed(0)+'%');}).timeout(60000)});
