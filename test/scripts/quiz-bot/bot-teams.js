const {REPO} = require('../env');
const {Dex,Teams,TeamValidator}=require(REPO + "/dist/sim");global.Dex=Dex;global.toID=Dex.toID;global.TeamValidator=TeamValidator;
const Q=require(REPO + '/dist/server/quiz-bot');
for(const id of ['gen9championsvgc2026regmd','gen9championsvgc2026regmdbo3','gen9championsbssregmd','gen9championsou','gen9championsdoublesou','gen9ou','gen9vgc2025regi']){
 const r=Q.makeBotTeam(id); console.log(id, r?Teams.unpack(r.team).map(s=>s.species+'@'+s.level).join(', ')+' | sig '+(r.signature&&r.signature.species):'NULL');}
