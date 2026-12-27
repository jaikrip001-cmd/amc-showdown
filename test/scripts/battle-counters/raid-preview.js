const {REPO} = require('../env');
process.chdir(REPO);const common=require(REPO + '/test/common');
const mk=(o)=>common.createBattle({formatid:'gen9amcrandomteamraid',seed:[1,2,3,4]},[
[{species:'Wynaut',moves:['helpinghand','seismictoss']}],
[{species:'Magikarp',item:'lifeorb',moves:['tackle','earthquake','waterfall','shadowball'],teraType:'Water'}],
[{species:'Snorlax',item:'choiceband',moves:['tackle','closecombat']}],
[{species:'Snorlax',item:'chilanberry',ability:'thickfat',moves:['sleeptalk'],...o}]]);
const b=mk();for(const s of b.sides.slice(0,3))console.log(JSON.stringify(s.activeRequest.hitPreviews));
const t=process.hrtime.bigint();for(let i=0;i<50;i++)require(REPO + '/dist/sim/hit-preview').addHitPreviews(b);console.log(Number(process.hrtime.bigint()-t)/5e7,'ms each');
