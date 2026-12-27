const {REPO} = require('../env');
const common=require(REPO + '/test/common');const {raidTeammateChoice}=require(REPO + '/dist/sim/raid-teammate-ai');
for(const m of [{species:'Mewtwo',moves:['psychic']},{species:'Magikarp',moves:['tackle']}]){const TR=require(REPO + '/dist/server/team-raid');
const b=common.createBattle({formatid:TR.RANDOM_FORMAT_ID},[[m],[{species:'Porygon-Z',moves:['recover','tackle']}],[{species:'Magikarp',moves:['tackle']}],[{species:'Snorlax',moves:['bodyslam']}]]);
const f=()=>raidTeammateChoice(b,b.p2,()=>.5);const a=f();b.p2.active[0].hp=30;console.log(b.p4.active[0].maxhp,a,f())}

const {estimateDamage}=require(REPO + '/dist/sim/raid-boss-ai');const T=require(REPO + '/dist/sim/raid-teammate-ai');
const TR=require(REPO + '/dist/server/team-raid');
const b=common.createBattle({formatid:TR.RANDOM_FORMAT_ID},[[{species:'Magikarp',moves:['tackle']}],[{species:'Porygon-Z',moves:['recover','tackle']}],[{species:'Magikarp',moves:['tackle']}],[{species:'Snorlax',moves:['bodyslam']}]]);
const [m,boss]=[b.p2.active[0],b.p4.active[0]];
console.log(m.hp,m.maxhp,m.level,'in',estimateDamage(b,boss,m,'bodyslam',false),'out',T.teammateDamage(b,m,boss,'tackle'),T.teammateDamage(b,m,boss,'tackle','Normal'),b.dex.moves.get('recover').heal);process.exit()
