const {REPO} = require('../env');
const G=require(REPO + '/dist/server/glicko2');
// misses everything, one a minute; questions at the easiest starting rating (1000), or matched to the player but no easier than 1000
for(const floor of [1000,800]){let r=G.newRating(),o=[];for(let i=1;i<=5000;i++){r=G.update(r,G.newRating(Math.max(floor,r.rating-70),100),0);if([10,30,100,300,1000,5000].includes(i))o.push(i+':'+Math.round(r.rating));}console.log('miss all, easiest q',floor,o.join(' '));}
let r=G.newRating(),o=[];for(let i=1;i<=1000;i++){r=G.update(r,G.newRating(1500,80),0);if([5,10,30,100,300,1000].includes(i))o.push(i+':'+Math.round(r.rating));}console.log('lose every ranked battle vs 1500',o.join(' '));
