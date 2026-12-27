const {CLIENT} = require('../env');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
for(const f of ['jquery-2.2.4.min.js','ps-polyfill.js','config.js','html-css-sanitizer-minified.js','lodash.core.js','battledata.js','battle-log.js'])await p.addScriptTag({path:CLIENT + '/'+f}).catch(e=>console.log(f,e.message));
console.log(await p.evaluate(()=>BattleLog.sanitizeHTML('<div style="position:relative;display:flex;flex:1;gap:4px;flex-wrap:wrap;align-items:center"><details style="position:absolute;right:0;top:0;display:inline-block;float:right;margin-top:-20px;clear:both;list-style:none;border-top:2px solid rgba(128,128,128,0.6);min-width:44px;overflow:hidden;width:100%;display:table-cell;margin:-3px;line-height:1.2;min-height:40px;box-sizing:border-box;vertical-align:middle"><summary class="button" title="x" aria-label="y">&#9881;</summary>z</details></div>')));
await b.close()})()
