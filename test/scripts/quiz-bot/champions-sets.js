const {REPO} = require('../env');
const {Dex,Teams,TeamValidator}=require(REPO + '/dist/sim');
global.Dex=Dex;
const f=Dex.formats.get('gen9championsvgc2026regmd');
console.log(f.id, f.exists);
const all = Dex.formats.all().filter(x => x.team && x.mod==='champions');
console.log(all.map(x=>x.id+':'+x.team+':'+x.gameType));
const v=TeamValidator.get(f);
const src=all[0];
const sets=Teams.generate(src);
for(const s of sets.slice(0,4)){ s.level=50; console.log(s.species, JSON.stringify(s.evs), v.validateSet(JSON.parse(JSON.stringify(s)),{}));}
