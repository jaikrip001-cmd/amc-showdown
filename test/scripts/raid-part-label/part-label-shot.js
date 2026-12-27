const {CLIENT, OUT, REPO} = require('../env');
const {chromium}=require('playwright');const fs=require('fs');
const orig=fs.readFileSync;fs.readFileSync=(f,...a)=>String(f).endsWith('x.png')?Buffer.from('x'):orig(f,...a);
const TR=require(REPO + '/dist/server/team-raid.js');
(async()=>{
const b=await chromium.launch();
const q={id:'x',exam:'2015 State Statistics Team',num:4,division:'Statistics',parts:{A:'1',B:'2',C:'3',D:'4'},image:'x.png',img:'x.png'};
let h;try{h=TR.renderPart(q,'A',75,'battle-1')}catch(e){console.log(e.stack);process.exit(1)}
h=h.replace(/<img src="[^"]*"/,'<img src="data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="850" height="200"><rect width="850" height="200" fill="#fff"/><text x="20" y="100" font-size="22">question picture</text></svg>').toString('base64')+'"');
for(const [w,dark] of [[880,0],[400,0],[400,1]]){
const p=await b.newPage({viewport:{width:w,height:430},deviceScaleFactor:2,colorScheme:dark?'dark':'light'});
await p.setContent(`<html class="${dark?'dark':''}"><style>${fs.readFileSync(CLIENT + '/client.css')}${fs.readFileSync(CLIENT + '/battle-log.css')}</style><body style="background:${dark?'#222':'#eef2f5'}"><div class="battle-log" style="position:static;width:auto;background:none;color:${dark?'#ddd':'#000'}"><div class="inner message-log" id="o"></div></div></body></html>`);
for(const f of ['battledata.js','html-css-sanitizer-minified.js','battle-log.js'])await p.addScriptTag({path:CLIENT + '/'+f}).catch(e=>console.log(f,e.message));
const out=await p.evaluate(h=>{const s=BattleLog.sanitizeHTML(h);document.getElementById('o').innerHTML='<div class="chat">'+s+'</div>';return s},h);
console.log(out.replace(/base64,[^"]*/,'').slice(0,2600));
await p.screenshot({path:`${OUT}/n${w}${dark}.png`});}
await b.close();process.exit(0)})().catch(e=>{console.log(e);process.exit(1)})
