const ws=new WebSocket('ws://localhost:8000/showdown/websocket');
let done=false;
ws.onmessage=e=>{const d=String(e.data);
 if(d.includes('|challstr|')){ws.send('|/trn Avtest,0,');setTimeout(()=>ws.send('|/quizbot'),800);}
 if(!done){console.log(d.slice(0,300));}for(const l of d.split('\n')) if(/^\|player\|/.test(l)) {console.log(l);}
 if(/\|player\|p2/.test(d)){process.exit(0)}
};
setTimeout(()=>{console.log('timeout');process.exit(1)},15000);
