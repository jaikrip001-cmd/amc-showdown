const {REPO} = require('../env');
const R=REPO + '/dist/';
const {Dex}=require(R+'sim/dex');const {Teams}=require(R+'sim/teams');const {TeamValidator}=require(R+'sim/team-validator');
const T=require(R+'server/raid-bot-teams');
const v=TeamValidator.get('gen9nationaldexag');
for(const [n,l] of [['JIM',T.JIM_BOT_TEAMS],['CRACKERS',T.CRACKERS_TEAMS]]) for(const t of l){
 const team=Teams.import(t.team); if(team.length!==3) console.log('LEN',t.name,team.length);
 for(const s of team){const sp=Dex.species.get(s.species);if(!sp.exists||s.moves.length!==4)console.log('BAD',s.species,s.moves);
 const p=v.validateSet(JSON.parse(JSON.stringify(s)),{}); if(p)console.log(n,'|',t.name,'|',s.species,'|',p.join(' ; '));}}
