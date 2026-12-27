const {REPO} = require('../env');
const {BattleStream}=require(REPO + '/dist/sim/battle-stream');
const {Teams}=require(REPO + '/dist/sim/teams');
(async()=>{const s=new BattleStream();
const t1=Teams.pack(Teams.import('Serperior @ Dunce Cap\nAbility: Contrary\n- Leaf Storm'));
const t2=Teams.pack(Teams.import('Garchomp @ Dunce Cap\nAbility: Rough Skin\n- Earthquake'));
s.write(`>start {"formatid":"gen9ou"}\n>player p1 {"name":"A","team":"${t1}"}\n>player p2 {"name":"B","team":"${t2}"}\n>p1 team 1\n>p2 team 1\n>quizresult p1 wrong spa\n>quizresult p2 wrong atk`);
let out='';setTimeout(()=>{console.log(out.split('\n').filter(l=>/Dunce|boost/.test(l)).join('\n'));process.exit()},1500);
for await(const c of s) out+=c;})();
