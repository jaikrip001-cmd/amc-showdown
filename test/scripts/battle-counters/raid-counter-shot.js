const {CLIENT, OUT, REPO} = require('../env');
const {showHit}=require(REPO + '/dist/sim/battle-counters');const fs=require('fs');const{chromium}=require('playwright');
let h='';const b={raidDamageMod:1,add:(t,x)=>h+=`<div class="notice">${x}</div>`};
const f=(...a)=>a.map(([name,mult])=>({name,mult}));
const go=(name,move,fs)=>{b.counterHit={side:'p1',name,move,mult:fs.reduce((t,x)=>t*x.mult,1),factors:fs,hits:1};showHit(b)};
go('Ann','Tackle',f(['Answer speed',.5]));
go('Bob','Crunch',f(['Answer speed',.5],["Landorus's +1 Def",.67],['Choice Band',1.5],['STAB',1.5]));
go('Bob','Crunch',f(['Answer speed',2],['Choice Band',1.5],['STAB',1.5]));
go('Ann','Tackle',f(['Answer speed',.5]));
const css=fs.readFileSync(CLIENT + '/battle-log.css')+''+fs.readFileSync(CLIENT + '/client.css');
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:900,height:260}});
await p.setContent(`<style>${css} .w{width:430px;float:left;padding:8px;font-family:Verdana,sans-serif;font-size:10pt}</style><div class="w battle-log" style="position:static;background:#eef2f5;color:#000"><div class="inner message-log">${h}</div></div><div class="w battle-log" style="position:static;background:#222;color:#ddd"><div class="inner message-log">${h}</div></div>`);
await p.screenshot({path:OUT + '/shot.png'});await br.close()})()
