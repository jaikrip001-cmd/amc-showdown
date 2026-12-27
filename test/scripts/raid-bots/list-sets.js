const {REPO} = require('../env');
const {Dex}=require(REPO + '/dist/sim/dex');const T=require(REPO + '/dist/server/raid-bot-teams');const {Teams}=require(REPO + '/dist/sim/teams');
for(const [b,l] of [['Jim',T.JIM_BOT_TEAMS],['Crackers',T.CRACKERS_TEAMS]])for(const t of l)for(const s of Teams.import(t.team)){
const st=s.moves.filter(m=>Dex.moves.get(m).category==='Status');const bad=st.filter(m=>{const x=Dex.moves.get(m);return x.status||['yawn','confusion','leechseed','attract','taunt','encore','torment','disable'].includes(x.volatileStatus)||/spikes|web|stealth/i.test(m)});
console.log(b,'|',t.name,'|',s.species,'@',s.item,s.ability,s.nature,JSON.stringify(s.evs),'|',s.moves.join(', '),bad.length?'  <<< '+bad.join(', '):'')}
