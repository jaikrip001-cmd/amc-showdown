const {makeUser}=require('../../users-utils');const QB=require('../../../dist/server/quiz-bot');
describe('LIVESIG',()=>{let q;before(()=>{q=Config.quizgate;Config.quizgate=false});after(()=>{Config.quizgate=q});
for(const sig of QB.SIGNATURES)it(sig.species,async()=>{const u=makeUser('Live '+sig.species);Users.users.set(u.id,u);const out=new Set();
 for(let g=0;g<6;g++){const {team,signature}=QB.makeBotTeam('gen9randombattle',40,sig);
 const room=Rooms.createBattle({format:'gen9randombattle',players:[{user:u,team:''}],quizBot:{difficulty:'hard',team,signature},challengeType:'challenge'});const b=room.battle;
 for(let i=0;i<1500&&!b.ended;i++){if(b.p1.request.isWait===false)b.choose(u,'default|'+b.p1.request.rqid);await new Promise(r=>setTimeout(r,3));}
 for(const l of room.log.log)if(/^\|(switch|-terastallize|-mega|-start)\|p2a: (Daily|Heavy|Rush|Peter)|^\|c\|.*(Daily G|Heavy B|Rush H|Peter)|bigerror/.test(l))out.add(l.replace(/\|\d+\/\d+.*/,''));room.destroy();}
 console.log([...out].join('\n'));}).timeout(60000)});
