const {REPO} = require('../env');
const {Dex}=require(REPO + '/dist/sim/dex');const {TeamValidator}=require(REPO + '/dist/sim/team-validator');
const v=TeamValidator.get('gen9nationaldexag');
const c={Chesnaught:["drainpunch","helpinghand","rockslide","closecombat"],Toedscruel:["gigadrain","acidspray","leafstorm"],"Gourgeist-Super":["synthesis","shadowsneak","explosion","rockslide"]};
for(const s in c)console.log(s,c[s].filter(m=>!v.checkCanLearn(Dex.moves.get(m),Dex.species.get(s))).join(' '))
