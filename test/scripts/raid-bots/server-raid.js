const {OUT} = require('../env');
const fs=require('fs');const ws=new WebSocket('ws://localhost:8000/showdown/websocket');let all='';
const s=m=>ws.send(m);const w=t=>new Promise(r=>setTimeout(r,t));
ws.onmessage=e=>{all+=e.data+'\n'};ws.onopen=async()=>{await w(500);s('|/trn Tester,0,');await w(700);s('|/join lobby');await w(700);
const grab=async(n,room,cmd,re)=>{all='';s(room+'|'+cmd);await w(1500);const m=all.split('\n').filter(l=>/^\|(uhtml|uhtmlchange|raw|html|c:?|pm|error)/.test(l)&&(!re||re.test(l)));const h=m.at(-1)||'';console.log(n,all.split('\n').filter(l=>/error|battle-/.test(l)).slice(0,6).map(l=>l.slice(0,150)));fs.writeFileSync(OUT + '/card-'+n+'.html',h.replace(/^\|(uhtml|uhtmlchange)\|[^|]*\|/,'').replace(/^.*?\/uhtml(change)? [^,]*,/,''))};
await grab('lobby','lobby','/raid new');await grab('lobby1','lobby','/raid addbot Jim Bot');await grab('home','lobby','/amchome raid');
await grab('close','lobby','/raid close');all='';s('lobby|/raid solo');await w(4000);fs.writeFileSync(OUT + '/solo.txt',all);process.exit()};
