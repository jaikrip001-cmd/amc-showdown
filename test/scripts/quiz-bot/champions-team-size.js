const {REPO} = require('../env');
const {Dex,Teams,TeamValidator}=require(REPO + '/dist/sim');
const f=Dex.formats.get('gen9championsvgc2026regmd');
const v=TeamValidator.get(f); const rt=v.ruleTable;
console.log('maxTeam',rt.maxTeamSize,'min',rt.minTeamSize,'adjust',rt.adjustLevel,'max',rt.maxLevel,'item',rt.has('itemclause'));
const sets=Teams.generate('gen9championsrandomdoublesbattle').concat(Teams.generate('gen9championsrandombattle'));
let team=[],seen=new Set(),items=new Set();let fails={};
for(const s of sets){ s.level=rt.adjustLevel||rt.maxLevel; const base=Dex.forFormat(f).species.get(s.species).baseSpecies;
 if(seen.has(base)||items.has(s.item))continue; const p=v.validateSet(JSON.parse(JSON.stringify(s)),{}); if(p){fails[s.species]=p;continue;} team.push(s);seen.add(base);items.add(s.item); if(team.length>=5)break;}
console.log(team.length, Object.entries(fails).slice(0,5));
console.log(v.validateTeam(JSON.parse(JSON.stringify(team))));
