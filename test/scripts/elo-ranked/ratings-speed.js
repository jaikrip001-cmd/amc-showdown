// Times rating 100,000 answers over 20,000 questions and 300 players, and one rating-matched pick.
// Run `node build` first.
const {REPO} = require('../env');
global.Config={};global.Monitor={crashlog:console.error};
const R=require(REPO + '/dist/server/quiz-ratings');
const qs=Array.from({length:20000},(_,i)=>({id:'q'+i,level:10,num:10,difficulty:10+i%41,difficultyFrom:'estimate'}));
const m=new Map(qs.map(q=>[q.id,q]));const b=new R.RatingBook(id=>m.get(id));
let t=Date.now(), time=1e12;
for(let i=0;i<100000;i++){b.addAnswer({time:time+=1000,userid:'u'+(i%300),qid:'q'+((i*7919)%20000),picked:'A',result:Math.random()<.5?'right':'wrong',ms:20000,readMs:4000,mode:'1v1'})}
console.log('100k answers', Date.now()-t,'ms');
t=Date.now();const mt=b.match('u1');for(let k=0;k<20;k++){const x=mt.target(Math.random);qs.map(q=>({q,o:Math.abs(mt.ratingOf(q)-x)})).sort((a,c)=>a.o-c.o).slice(0,12)}
console.log('pick', (Date.now()-t)/20,'ms');
