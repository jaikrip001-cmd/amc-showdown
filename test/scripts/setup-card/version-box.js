const {CLIENT} = require('../env');
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent('<div id=l></div>');
await p.evaluate(()=>{window.Config={};});
for(const f of ['jquery-1.11.0.min.js','html-css-sanitizer-minified.js','battledata.js','battle-text-parser.js','battle-log.js'])await p.addScriptTag({content:fs.readFileSync(CLIENT + '/'+f,'utf8')});
console.log(await p.evaluate(()=>{const l=new BattleLog(document.getElementById('l'));const n=()=>document.querySelectorAll('.uhtml-amcversion').length;const o=[];
for(let i=0;i<2;i++){l.add(['uhtml','amcversion','<div class="infobox">v</div>']);o.push(n());l.add(['uhtmlchange','amcversion','']);o.push(n());}return o}));await b.close()})();
