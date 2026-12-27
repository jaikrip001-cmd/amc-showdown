const {OUT} = require('../env');
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:640,height:900},deviceScaleFactor:2});
const c=f=>fs.readFileSync(OUT + '/card-'+f+'.html','utf8');const box=h=>`<div class="notice" style="margin:8px 0">${h}</div>`;
await p.setContent(`<link rel="stylesheet" href="https://play.pokemonshowdown.com/style/client.css"><style>html,body{overflow:auto!important;height:auto!important;background:#eef2f5!important;background-image:none!important}</style><div id="x" class="chat" style="padding:10px;font:10pt Verdana;width:600px">${box(c('home'))}${box(c('lobby1'))}</div>`,{waitUntil:'networkidle',timeout:20000}).catch(e=>console.log(e.message));
await (await p.$('#x')).screenshot({path:OUT + '/raid-bots-cards.png'});await b.close()})();
