const {CLIENT, OUT} = require('../env');
const {chromium}=require('playwright');
const kind=process.argv[2]||'old', scale=2;
const url=kind==='old'?'http://localhost--8000.psim.us/':'https://play.pokemonshowdown.com/beta';
const set=(s,m)=>`${s}||leftovers||${m}|Adamant|252,252,,,4,|||||`;
const six=[set('Koraidon','protect,flareblitz,closecombat,uturn'),set('Groudon','protect,earthquake,rest,sleeptalk'),set('Garchomp','protect,earthquake,dragonclaw,rockslide'),set('Kingambit','protect,ironhead,suckerpunch,swordsdance'),set('Weavile','protect,iciclecrash,knockoff,swordsdance'),set('Tyranitar','protect,rockslide,crunch,earthquake')];
const bad=[...six.slice(0,2),set('Kyogre','protect,waterfall,rest,sleeptalk'),six[2]];
const teams=`gen9amcteamraid]Raid six|${six.join(']')}\ngen9amcteamraid]Three legends|${bad.join(']')}`;
(async()=>{
 const b=await chromium.launch({args:['--disable-web-security','--allow-running-insecure-content','--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessChecks']});
 const sfx=kind[0]+(Date.now()%1000);const names=['RaidHost'+sfx,'Friend One'+sfx,'Friend Two'+sfx];
 const pages=await Promise.all(names.map(async(n,i)=>{
  const c=await b.newContext({viewport:{width:1250,height:900},deviceScaleFactor:i?1:scale});
  await c.addInitScript(t=>{try{localStorage.setItem('showdown_teams',t);}catch{}},teams);
await c.route(/^https?:\/\/localhost--8000\.psim\.us\//,r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html',body:require('fs').readFileSync(CLIENT + '/index.html','utf8')}):r.abort());
  await c.route(/intergient|google|sim3|\/\/pokemonshowdown\.com/,r=>r.abort());
  const p=await c.newPage();p.on('websocket',w=>{const f=t=>e=>{const m=String(e.payload);if(/choose|team \d|Invalid|rqid|sentchoice/.test(m))console.log(n,t,m.replace(/"side".*?"rqid"/,'..rqid').slice(-700));};w.on('framesent',f('>>'));w.on('framereceived',f('<<'));});p.on('pageerror',e=>console.log(n,'PAGEERR',e.message.slice(0,150)));p.on('dialog',d=>{console.log('DIALOG',d.message().slice(0,150));d.dismiss()});
  await p.goto(url,{waitUntil:'domcontentloaded'});p.setDefaultTimeout(9000);await p.waitForTimeout(5000);if(!process.x){process.x=1;console.log('SERVER',await p.evaluate(()=>JSON.stringify(Config.server)))};
  if(kind==='new'){await p.evaluate(()=>{PS.connection.worker?.terminate();PS.connection.worker=null;PS.connection.socket=null;Object.assign(PS.server,{id:'localhost',host:'localhost',port:8000,httpport:8000,protocol:'http',prefix:'/showdown',registered:false});PS.connection.connected=false;PS.connection.directConnect();});await p.waitForTimeout(2500);}
  return p;}));
 const send=(p,m,room='')=>p.evaluate(([m,room,k])=>k==='old'?app.send(m,room):PS.connection.send((room||'')+'|'+m),[m,room,kind]);
 const S=(p,f)=>p.screenshot({path:`${OUT}/${kind}-${f}.png`});
 const W=ms=>new Promise(r=>setTimeout(r,ms));
 try{
 await Promise.all(pages.map((p,i)=>send(p,`/trn ${names[i]},0,`)));await W(1500);
 await Promise.all(pages.map(p=>p.evaluate(k=>k==='old'?app.joinRoom('lobby'):PS.join('lobby'),kind)));await W(2000);
 const [h,f1,f2]=pages;const id=names[0].toLowerCase().replace(/ /g,'');
 await send(h,'/amchome mode raid','lobby');await W(700);await S(h,'1home');
 const card=h.locator('.infobox',{hasText:'AMC Showdown setup'}).last();await card.screenshot({path:`${OUT}/${kind}-card.png`});
 for(const v of []){await h.locator(`button[value="/amchome view ${v}"]`).last().click();await W(500);await card.screenshot({path:`${OUT}/${kind}-${v}.png`});await h.locator('button[value="/amchome view main"]').last().click();await W(400);}
 console.log('title',await h.locator('button[value="/amchome view setrules"]').last().getAttribute('title'));
 await h.locator('button[value="/amchome raidteams chosen"]').last().click();await W(500);await card.screenshot({path:`${OUT}/${kind}-card-chosen.png`});
 await h.locator('button[value="/raid new"]').last().click();await W(1200);await S(h,'2picker');
 await Promise.all([f1,f2].map(p=>p.locator(`button[value="/raid join ${id}"]`).last().click()));await W(1200);await S(f1,'3join');
 const accept=async(p)=>{for(let i=0;i<4;i++){const ok=p.locator('.ps-popup button:has-text("OK"), .ps-overlay button:has-text("OK")').last();if(await ok.count())await ok.click().catch(()=>{});await W(150);}await p.locator('button:has-text("Use this team")').last().click();await W(1200);};
 // the illegal team first, on friend one
 if(kind==='old'){await f1.evaluate(()=>{$('.pm-window[data-userid=teamraid] button[name=team]').val(1)});await accept(f1);await S(f1,'4illegal');await f1.locator(".ps-popup button:has-text(\"OK\")").click();}
 await accept(h);await S(h,'5picked');
 await accept(f1);await accept(f2);await W(2500);
 await S(h,'6preview');console.log('url',h.url());
 const btns=await h.evaluate(()=>[...document.querySelectorAll('.battle-controls button')].map(b=>(b.name||b.dataset.cmd||'')+':'+b.value+':'+b.innerText.trim()).join(' ; '));console.log(btns);
 const pick=async(p,order)=>{for(const i of order){await p.locator(kind==='old'?`button[name="chooseTeamPreview"]`:`button[data-cmd^="/switch"]`).nth(i).click();await W(250);}};
 try{await pick(h,kind==='old'?[0,1,2]:[0,1,2]);await W(500);await S(h,'7chosen');
 console.log(await h.evaluate(()=>[...document.querySelectorAll('.battle-controls button')].map(b=>(b.name||b.dataset.cmd||'')+':'+b.innerText.trim()).join(' ; ')));
 const r=await h.evaluate(k=>k==='old'?app.curRoom.id:PS.room.id,kind);await Promise.all([f1,f2].map(p=>pick(p,[3,2,1])));await W(500);await W(9000);await S(h,'8battle');console.log(await f1.evaluate(()=>document.querySelector('.battle-controls')?.innerText.replace(/\n/g,' | ')));await S(f1,'8friend');
 const mv=h.locator('button[name=chooseMove]').first();if(await mv.count()){await mv.click();await W(1500);await S(h,'9question');console.log('CARD',(await h.locator('.battle-log').first().innerText()).slice(-400));}console.log((await h.locator('.battle-log').first().innerText()).slice(600));}catch(e){console.log('pick err',e.message.slice(0,200));}
 }catch(e){console.log('ERR',e.message.slice(0,500));await Promise.all(pages.map((p,i)=>S(p,'err'+i)));}
 await b.close();
})();
