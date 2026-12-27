// throwaway: Glickman's worked example, using the same steps as server/glicko2.ts but summed over 3 games
const S=173.7178, TAU=0.5;
const g=p=>1/Math.sqrt(1+3*p*p/(Math.PI**2));
let mu=0, phi=200/S, sigma=0.06;
const opp=[[1400,30,1],[1550,100,0],[1700,300,0]].map(([r,rd,s])=>({mu:(r-1500)/S,phi:rd/S,s}));
let vinv=0, dsum=0;
for(const o of opp){const gj=g(o.phi);const E=1/(1+Math.exp(-gj*(mu-o.mu)));vinv+=gj*gj*E*(1-E);dsum+=gj*(o.s-E);}
const v=1/vinv, delta=v*dsum, a=Math.log(sigma*sigma);
const f=x=>{const ex=Math.exp(x),d=phi*phi+v+ex;return ex*(delta*delta-phi*phi-v-ex)/(2*d*d)-(x-a)/(TAU*TAU)};
let A=a,B; if(delta*delta>phi*phi+v)B=Math.log(delta*delta-phi*phi-v); else{let k=1;while(f(a-k*TAU)<0)k++;B=a-k*TAU}
let fA=f(A),fB=f(B);while(Math.abs(B-A)>1e-6){const C=A+(A-B)*fA/(fB-fA),fC=f(C);if(fC*fB<=0){A=B;fA=fB}else fA/=2;B=C;fB=fC}
const s2=Math.exp(A/2), ps=Math.sqrt(phi*phi+s2*s2), pn=1/Math.sqrt(1/(ps*ps)+1/v), mn=mu+pn*pn*dsum;
console.log((1500+S*mn).toFixed(2),(S*pn).toFixed(2),s2.toFixed(5));
