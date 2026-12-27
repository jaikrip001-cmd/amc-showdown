const {REPO} = require('../env');
const {Dex,Teams,TeamValidator,BattleStream}=require(REPO + "/dist/sim");global.Dex=Dex;global.toID=Dex.toID;global.TeamValidator=TeamValidator;
const Q=require(REPO + '/dist/server/quiz-bot');
const {raidBossChoice}=require(REPO + '/dist/sim/raid-boss-ai');
const fid=process.argv[2]; const sig=[Q.TERA_RABSCA,Q.GMAX_ORBEETLE,Q.MEGA_HERACROSS].find(s=>s.species.startsWith(process.argv[3]));
const bot=Q.makeBotTeam(fid,40,sig); const human=Q.makeBotTeam(fid,40,null);
const s=new BattleStream({keepAlive:true}); let out=[];
s.on?.('data',()=>{});
(async()=>{ for await(const c of s) out.push(c);})();
const info={species:toID(sig.species),power:sig.power,stats:sig.stats,megaAbility:sig.megaAbility?toID(sig.megaAbility):undefined};
s._writeLines(`>start {"formatid":"${fid}"}\n>player p1 {"name":"H","team":"${human.team}"}\n>player p2 {"name":"Bot","team":"${bot.team}"}\n>quizbotsig p2 ${JSON.stringify(info)}`);
const bt=s.battle;
for(let i=0;i<300&&!bt.ended;i++){
 for(const side of bt.sides){ const r=side.activeRequest; if(!r||r.wait||side.isChoiceDone())continue;
  const c=side.id==='p2'?raidBossChoice(bt,side,Math.random,{tera:'auto',smartSwitch:true,signature:toID(sig.species),signaturePower:sig.power}):'default';
  s._writeLines(`>${side.id} ${c||'default'}`);}
}
setTimeout(()=>{const L=bt.log;
console.log(L.filter(l=>/error|-mega|-terastallize|gmax|\|win|\|switch\|p2a: (Rabsca|Orbeetle|Heracross)/i.test(l)).slice(0,10).join('\n'));
console.log(L.slice(-15).join('\n'));console.log('turns',L.filter(l=>l.startsWith('|turn|')).length, 'ended',bt.ended);process.exit(0)},500);
