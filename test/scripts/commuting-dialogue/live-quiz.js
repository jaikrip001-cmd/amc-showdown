const {REPO} = require('../env');
const {makeUser}=require(REPO + '/test/users-utils');const QB=require(REPO + '/dist/server/quiz-bot');
describe('LIVEQUIZ',()=>{for(const f of ['gen9randombattle','gen9amcrandomskills'])it('LIVEQUIZ '+f,async()=>{
 const u=makeUser('Live '+f.slice(4,12));Users.users.set(u.id,u);const {team,signature}=QB.makeBotTeam(f);
 const room=Rooms.createBattle({format:f,players:[{user:u,team:''}],quizBot:{difficulty:'easy',team,signature},challengeType:'challenge'});const b=room.battle;
 const end=Date.now()+40000;while(Date.now()<end&&!b.ended){if(b.p1.request.isWait===false){b.choose(u,'default|'+b.p1.request.rqid);if(b.p1.quiz)b.answer(u,'A');}await new Promise(r=>setTimeout(r,50));}
 console.log(f+'\n'+room.log.log.filter(l=>/^\|(c|turn|faint|-message|move|win)\|/.test(l)).join('\n'));room.destroy();}).timeout(60000)});
