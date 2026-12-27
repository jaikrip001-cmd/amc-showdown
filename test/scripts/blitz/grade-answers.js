const {REPO} = require('../env');
const T=require(REPO + '/dist/server/typed-answers');
const L=require(REPO + '/data/mathcounts/problems-2024.json');
let bad=0;
for(const p of L){const g=T.gradeAnswer(p.answer,p.answer,p.unit);const h=T.gradeAnswer(p.answer,T.showAnswer(p.answer,p.unit),p.unit);if(g.result!='right'||h.result!='right'){bad++;console.log(p.id,p.answer,p.unit,T.showAnswer(p.answer,p.unit),g,h)}}
console.log('bad',bad,'of',L.length);
const c=(k,t,u,e)=>{const r=T.gradeAnswer(k,t,u);if(r.result!==e)console.log('FAIL',k,'<-',t,u,r,'want',e)};
const R='right',W='wrong',Y='retry';
for(const [k,t,u,e] of [
['3/4','.75','',R],['3/4','0.75','',R],['3/4','6/8','',Y],['3/4','75%','',R],['1/3','0.3333333','',W],['1/3','0.33','',W],
['5 1/4','21/4','hours',R],['5 1/4','5.25 hrs','hours',R],['5 1/4','5-1/4','hours',Y],['5 1/4','51/4','hours',W],['1 1/4','1  1/4','cups',R],
['1024','2^10','',Y],['391','17*23','',Y],['391','17x23','',Y],['40','17+23','',Y],['5','10/2','',Y],['7','sqrt49','',Y],
['sqrt(85)','√85','units',R],['sqrt(85)','9.2195444573','units',W],['2sqrt(3)','sqrt12','',Y],['2sqrt(3)','2*sqrt(3)','',R],['2sqrt(3)','2 root 3','',Y],
['(2sqrt(5))/5','2√5/5','cm',R],['(2sqrt(5))/5','2/5 sqrt5','cm',R],['(2sqrt(5))/5','2/sqrt5','cm',Y],
['32πsqrt(3)','32pi sqrt3','',R],['32πsqrt(3)','32sqrt3pi','',R],['7π/3','7/3 pi','cm^2',R],['7π/3','7pi/3 sq cm','cm^2',R],['3π/2','1.5pi','ft^2',R],
['−105','-105','',R],['-105','105','',W],['50,500','50500','dollars',R],['50,500','$50,500','dollars',R],['50,500','50,50','dollars',Y],
['2.40','2.4','$',R],['2.40','$2.40','$',R],['80','80%','%',R],['80','0.8','%',W],['80','80 percent','%',R],['12','12cm','cm',R],['12','12 inches','cm',Y],
['(2, 3)','(2,3)','',R],['(2, 3)','2,3','',R],['(2, 3)','(3,2)','',W],['(2, 3)','23','',W],['(2, 3)','x','',Y],['3, 5, 7','7,5,3','',R],['3 and 5','5, 3','',R],
['2:3','2 to 3','',R],['1:30 p.m.','1:30 PM','',R],['1:30 p.m.','1:30','',Y],['Tuesday','tuesday','',R],['Tuesday','monday','',W],
['3.2 × 10^5','3.2*10^5','',R],['3.2 × 10^5','3.2x10^5','',R],['320000','3.2x10^5','',Y],['3+2sqrt(2)','2sqrt2+3','',R],['3+2sqrt(2)','2√2 + 3','',R],['1+sqrt(5)','(2+2sqrt5)/2','',Y],['(1+sqrt(5))/2','(1+√5)/2','',R],['(1+sqrt(5))/2','.5+sqrt5/2','',R],
['25/π','25/pi','',R],['36π','36','cm^2',W],['12','twelve','',Y],['12','','',"blank"],['12','12.','',R],['12','12.0','',R],['1440','1440/1','',Y],['0','0','',R],['0','-0','',R],['0','5-5','',Y],['5','1/0','',Y],['1/2','1/2/3','',Y],['6','3!','',Y],['7','(7)','',R],['12','3(4)','',Y],['1/2','1 / 2','',R],['123,475,869','123475869','',R],['4','<b>4</b>','',Y],['1/30,000','1/30000','',R],['1/30,000','1/30,000','',R]
]) c(k,t,u,e);
console.log(T.showAnswer('(2sqrt(5))/5','cm'),T.showAnswer('32πsqrt(3)','units^2'));
