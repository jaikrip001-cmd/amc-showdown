const {REPO} = require('../env');
const {Dex,TeamValidator}=require(REPO + "/dist/sim");
const bad={};let n=0;
for(const f of Dex.formats.all()){ if(f.effectType!=='Format'||f.team||!f.searchShow&&!f.challengeShow) continue;
 let v; try{v=TeamValidator.get(f);}catch{continue}
 const dex=Dex.forFormat(f); if(dex.gen<2) continue;
 const sp=['Pikachu','Garchomp','Snorlax','Heracross','Raichu','Dragonite'].find(s=>{const x=dex.species.get(s);return x.exists&&!x.isNonstandard;})||'Pikachu';
 const set={name:'',species:sp,item:'Dunce Cap',ability:dex.species.get(sp).abilities[0],moves:['Protect'],nature:'Serious',evs:{},ivs:{},level:f.mod==='champions'?50:undefined};
 let p; try{p=v.validateSet(set,{});}catch(e){p=['ERR '+e.message]}
 n++; if(p&&p.some(x=>/dunce/i.test(x))) bad[f.id]=p.filter(x=>/dunce/i.test(x));
}
console.log(n, Object.keys(bad).length); console.log(Object.entries(bad).slice(0,40).map(([k,v])=>k+': '+v[0]).join('\n'));
