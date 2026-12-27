const {REPO} = require('../env');
const common=require(REPO + '/test/common');const TR=require(REPO + '/dist/server/team-raid');
for(const [o] of [[{ability:'shellarmor',item:'rockyhelmet',moves:['splash']}],[{ability:'roughskin',moves:['splash']}],[{ability:'shellarmor',moves:['destinybond'],level:20}]]){
const b=common.createBattle({formatid:TR.RANDOM_FORMAT_ID},[[{species:'Gholdengo',...o}],[{species:'Blissey',moves:['splash']}],[{species:'Chansey',moves:['splash']}],[{species:'Snorlax',ability:'noguard',moves:['crunch']}]]);
const s=b.p4.active[0];b.makeChoices('auto','auto','auto','move crunch '+s.getLocOf(b.p1.active[0]));console.log(JSON.stringify(o),(s.hp/s.maxhp).toFixed(3),b.ended)}
process.exit()
