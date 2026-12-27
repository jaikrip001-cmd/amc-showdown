const {REPO} = require('../env');
const common=require(REPO + '/test/common');const TR=require(REPO + '/dist/server/team-raid');
const b=common.createBattle({formatid:TR.RANDOM_FORMAT_ID},[[{species:'Gengar',ability:'shellarmor',moves:['destinybond']}],[{species:'Blissey',moves:['splash']}],[{species:'Chansey',moves:['splash']}],[{species:'Snorlax',ability:'noguard',moves:['crunch']}]]);
const s=b.p4.active[0];b.p1.active[0].hp=1;b.makeChoices('auto','auto','auto','move crunch '+s.getLocOf(b.p1.active[0]));console.log(s.hp,s.maxhp,b.ended);process.exit()
