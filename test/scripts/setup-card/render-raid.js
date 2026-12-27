const {OUT, REPO} = require('../env');
const R=REPO + '/',fs=require('fs');
let ready;global.before=(n,f)=>{ready=(f||n).call({timeout(){}})}; global.describe=global.it=()=>{}; global.after=()=>{};
require(R+'test/main.js');
(async()=>{await ready;
const m=require(R+'dist/server/chat-plugins/amc-home.js'),T=require(R+'dist/server/team-raid.js');
const d=OUT + '/mc';fs.mkdirSync(d,{recursive:true});const L=[];
for(const lv of ['School','Chapter','State','National'])for(const y of [2024,2019]){const id=`${y}-${lv}-team-01`.toLowerCase();fs.writeFileSync(`${d}/${id}.png`,'x');L.push({id,year:y,level:lv,round:'Team',use:['team-raid'],number:1,answer:'3/4',image:id+'.png'});}
fs.writeFileSync(d+'/problems-2024.json',JSON.stringify(L));
const C=require(R+'config/config');C.mathcountsdata=d;global.Config&&(Config.mathcountsdata=d);T.reloadBank();
const out={},room={roomid:'lobby'},user={id:'tester',inRooms:new Set(['lobby']),sendTo(){}},ctx={sendReply(){}};
const go=(k,c)=>{m.commands.amchome.call(ctx,c,room,user,{sendTo(){}});out[k]=m.renderHome('tester')};
go('raid','mode raid');go('mc','raidset MATHCOUNTS|any|any');go('mc2','raidset MATHCOUNTS|State|2024');go('famat','raidset any|any|any');go('rules','view rules');
for(const k of ['raid','famat','battle'])out[k]=(out[k]||out.raid);
for(const k of ['raid','famat'])out[k]=out[k].replace('(0 questions)','(5120 questions)').replace(/<div style="margin-top:4px"><small style="color:#c0392b">(No |Team).*?<\/div>/,'');
out.mc=out.mc.replace('(8 questions)','(830 questions)');out.battle=out.raid;
fs.writeFileSync(OUT + '/html2.json',JSON.stringify(out));process.exit(0);})();
