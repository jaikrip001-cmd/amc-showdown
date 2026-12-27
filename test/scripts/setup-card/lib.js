const {PROXY} = require('../env');
const {chromium}=require('playwright');
exports.open=async(n=1,vp={width:1400,height:900})=>{const b=await chromium.launch({args:['--disable-web-security','--disable-features=PrivateNetworkAccessChecks,LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'],proxy: PROXY});
const cache=new Map();const pages=[];for(let i=0;i<n;i++){const c=await b.newContext({ignoreHTTPSErrors:true,viewport:vp,deviceScaleFactor:2});const p=await c.newPage();
await p.route(/intergient|googletag|google-analytics|venatus/,r=>r.abort());
await p.route(/^http:\/\/[^/]*pokemonshowdown\.com\//,async r=>{const u=r.request().url().replace('http:','https:');try{if(!cache.has(u))cache.set(u,r.fetch({url:u}).then(async x=>({status:x.status(),headers:x.headers(),body:await x.body()})));const x0=await cache.get(u);const x={status:x0.status,headers:{...x0.headers},body:x0.body};if(u.includes('/config/config.js'))x.body=x0.body.toString()+"\n;Config.defaultserver=Config.server={id:'localtest',host:'localhost',port:8000,httpport:8000,altport:8000,registered:false,prefix:'/showdown'};";delete x.headers['content-encoding'];delete x.headers['content-length'];delete x.headers['content-security-policy'];await r.fulfill(x)}catch(e){r.abort().catch(()=>{})}});
p.on('websocket',w=>{p.ws=w.url();w.on('framesent',f=>(p.sent=p.sent||[]).push(String(f.payload)))});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,160)));
await p.goto('http://play.pokemonshowdown.com/',{waitUntil:'domcontentloaded'});await p.addStyleTag({content:"body,input,button,select,.button,.chat,.infobox,.message-log,small,b,div,span,p,summary{font-family:'DejaVu Sans',sans-serif!important}.fa{font-family:FontAwesome!important}"});pages.push(p);}
return {b,pages}};
