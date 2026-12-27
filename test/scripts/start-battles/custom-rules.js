const {REPO} = require('../env');
const {Dex}=require(REPO + '/dist/sim');
const f=Dex.formats.get('gen9ubers@@@Skills Mod');console.log(f.id,f.name,f.searchShow,f.customRules,Dex.formats.validate('gen9ubers@@@skillsmod'));
for(const rules of [['Skills Mod'],['Timer Starting = 120','Timer Add Per Turn = 30','Timer Max Per Turn = 35','Timer Max First Turn = 90','Timeout Auto Choose']]){let bad=[],n=0;
for(const x of Dex.formats.all()){if(!x.searchShow&&!x.challengeShow)continue;n++;try{const y=Dex.formats.get(x.id+'@@@'+rules.join(','),true);Dex.formats.getRuleTable(y)}catch(e){bad.push(x.id+': '+e.message.slice(0,90))}}console.log(rules[0],n,bad.length,bad.slice(0,12))}
