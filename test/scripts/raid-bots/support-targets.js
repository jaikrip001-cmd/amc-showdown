const {REPO} = require('../env');
const common=require(REPO + '/test/common');const TR=require(REPO + '/dist/server/team-raid');
for(const mv of ['helpinghand','decorate','healpulse','coaching','aromaticmist','acupressure','lifedew'])for(const t of ['',' 1',' 2',' -1',' -2']){let r={};for(let i=0;i<6;i++){
const b=common.createBattle({formatid:TR.RANDOM_FORMAT_ID},[[{species:'Snorlax',moves:[mv]}],[{species:'Blissey',moves:['softboiled','tackle']}],[{species:'Chansey',moves:['tackle']}],[{species:'Snorlax',ability:'noguard',moves:['splash']}]]);
if(b.p1.active[0].side.active[0]){for(const s of [b.p2,b.p3])s.active[0].hp=100}
b.strictChoices=false;let k;if(!b.choose('p1','move 1'+t)){k='REJECT '+b.p1.choice.error.slice(0,70)}else{b.choose('p2','move 2 '+b.p2.active[0].getLocOf(b.p4.active[0]));b.choose('p3','move 1 '+b.p3.active[0].getLocOf(b.p4.active[0]));b.choose('p4','move 1');
const n=b.log.indexOf('|turn|1');const L=b.log.slice(n);const i=L.findIndex(l=>l.startsWith('|move|p1'));k=L.slice(i,i+2).join(' ').slice(0,110)}r[k]=(r[k]||0)+1}console.log(mv+t,JSON.stringify(r))}
process.exit()
