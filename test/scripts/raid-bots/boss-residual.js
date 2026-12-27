const {REPO} = require('../env');
const common=require(REPO + '/test/common');const TR=require(REPO + '/dist/server/team-raid');
for(const [sp,m] of [['Garganacl','saltcure'],['Gengar','curse'],['Heatran','magmastorm'],['Politoed','perishsong'],['Ferrothorn','leechseed'],['Gengar','destinybond'],['Tyranitar','splash']]){
const b=common.createBattle({formatid:TR.RANDOM_FORMAT_ID},[[{species:sp,ability:sp==='Tyranitar'?'sandstream':'noguard',moves:[m]}],[{species:'Blissey',moves:['splash']}],[{species:'Chansey',moves:['splash']}],[{species:'Snorlax',ability:'noguard',moves:['splash']}]]);
const o=b.p4.active[0];const hp=[];for(let i=0;i<4&&!b.ended;i++){try{b.makeChoices()}catch(e){hp.push(e.message.slice(0,50))};hp.push((o.hp/o.maxhp).toFixed(2))}console.log(m,hp.join(' '))}
process.exit()
