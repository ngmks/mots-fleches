// Moteur de génération des grilles 9×9 : masque (recuit simulé) puis remplissage par contraintes.
// createEngine().build(mots) indexe le dictionnaire ; generate(graine, options) renvoie une grille ou null.
export function createEngine(){
 const B={},ALL={},NW={},CNT={},WL={},TMP={};
 const pc=x=>{x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return Math.imul((x+(x>>>4))&0x0F0F0F0F,0x01010101)>>>24};
 function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 function build(words){
  const g={};for(const w of words)(g[w.length]||(g[w.length]=[])).push(w);
  for(const L in g){const arr=g[L],n=arr.length,nw=(n+31)>>>5,l=+L,bits=new Uint32Array(l*26*nw);
   for(let i=0;i<n;i++){const w=arr[i],wi=i>>>5,b=1<<(i&31);for(let p=0;p<l;p++)bits[(p*26+w.charCodeAt(p)-65)*nw+wi]|=b}
   const all=new Uint32Array(nw).fill(0xffffffff),rem=n&31;if(rem)all[nw-1]=(1<<rem)-1;
   B[l]=bits;ALL[l]=all;NW[l]=nw;CNT[l]=n;WL[l]=arr;TMP[l]=new Uint32Array(nw)}
  const c={};for(const L in CNT)c[L]=CNT[L];return c}
 function slotsOf(m){
  const slots=[],defs=new Uint8Array(81),cov=new Uint8Array(81);
  for(let r=0;r<9;r++){let c=0;while(c<9){if(m[r*9+c]){c++;continue}const s=c;while(c<9&&!m[r*9+c])c++;const L=c-s;
   if(L>=2){if(L>8)return null;let o,t;if(s>0){o=r*9+s-1;t='R'}else if(r>0&&m[(r-1)*9]){o=(r-1)*9;t='DR'}else return null;
    const cells=[];for(let x=s;x<c;x++){cells.push(r*9+x);cov[r*9+x]=1}defs[o]++;slots.push({cells,len:L,dir:'h',owner:o,type:t})}}}
  for(let c=0;c<9;c++){let r=0;while(r<9){if(m[r*9+c]){r++;continue}const s=r;while(r<9&&!m[r*9+c])r++;const L=r-s;
   if(L>=2){if(L>8)return null;let o,t;if(s>0){o=(s-1)*9+c;t='D'}else if(c>0&&m[c-1]){o=c-1;t='RD'}else return null;
    const cells=[];for(let y=s;y<r;y++){cells.push(y*9+c);cov[y*9+c]=1}defs[o]++;slots.push({cells,len:L,dir:'v',owner:o,type:t})}}}
  for(let i=0;i<81;i++){if(!m[i]&&!cov[i])return null;if(m[i]&&(defs[i]<1||defs[i]>2))return null}
  return slots}
 function maskScore(m){
  let hard=0,W=0,two=0,three=0,l7=0,l8=0;const defs=new Uint8Array(81),cov=new Uint8Array(81),cv=new Uint8Array(81),chz=new Uint8Array(81),runs=[];
  for(let r=0;r<9;r++){let c=0;while(c<9){if(m[r*9+c]){c++;continue}const s=c;while(c<9&&!m[r*9+c])c++;const L=c-s;
   if(L>=2){W++;if(L==2)two++;if(L==3)three++;if(L>=7)l7++;if(L==8)l8++;if(L>8)hard+=4*(L-8);
    if(s>0)defs[r*9+s-1]++;else if(r>0&&m[(r-1)*9])defs[(r-1)*9]++;else hard+=3;
    const cl=[];for(let x=s;x<c;x++){cov[r*9+x]=1;chz[r*9+x]=1;cl.push(r*9+x)}runs.push(cl)}}}
  for(let c=0;c<9;c++){let r=0;while(r<9){if(m[r*9+c]){r++;continue}const s=r;while(r<9&&!m[r*9+c])r++;const L=r-s;
   if(L>=2){W++;if(L==2)two++;if(L==3)three++;if(L>=7)l7++;if(L==8)l8++;if(L>8)hard+=4*(L-8);
    if(s>0)defs[(s-1)*9+c]++;else if(c>0&&m[c-1])defs[c-1]++;else hard+=3;
    const cl=[];for(let y=s;y<r;y++){cov[y*9+c]=1;cv[y*9+c]=1;cl.push(y*9+c)}runs.push(cl)}}}
  for(const cl of runs)if(!cl.some(i=>chz[i]&&cv[i]))hard+=2;
  let X=0;for(let i=0;i<81;i++)if(chz[i]&&cv[i])X++;
  for(let i=0;i<81;i++){if(!m[i]&&!cov[i])hard+=2;if(m[i]&&defs[i]==0)hard+=3;if(m[i]&&defs[i]>2)hard+=3*(defs[i]-2)}
  return{hard,W,two,three,l7,l8,X}}
 function genMask(rnd){
  const lo=15,hi=20,L7=6,L8=3;
  for(let t=0;t<60;t++){
   const m=new Uint8Array(81);m[0]=1;const C=8+Math.floor(rnd()*5);
   for(let q=0;q<C;q++)m[1+Math.floor(rnd()*80)]=1;
   const cost=s=>s.hard*10+Math.max(0,lo-s.W,s.W-hi)*3+Math.max(0,s.two-2)*2+Math.max(0,s.three-5)+Math.max(0,s.l7-L7)*2+Math.max(0,s.l8-L8)*2;
   let cur=cost(maskScore(m)),T=2;
   for(let it=0;it<4000&&cur>0;it++){
    const i=1+Math.floor(rnd()*80);m[i]^=1;
    const c=cost(maskScore(m));
    if(c<=cur||rnd()<Math.exp((cur-c)/T))cur=c;else m[i]^=1;
    T*=0.999}
   if(cur===0){const s=slotsOf(m);if(s)return{m,slots:s}}
  }
  return null}
 function fill(mk,rnd,budget,banned){
  const{slots}=mk,grid=new Int8Array(81).fill(-1),cs=Array.from({length:81},()=>[]);
  slots.forEach((s,i)=>s.cells.forEach(c=>cs[c].push(i)));
  const asg=new Int32Array(slots.length).fill(-1),used=new Set();let nodes=0;
  const into=(s,buf)=>{const L=s.len,nw=NW[L],bits=B[L];buf.set(ALL[L]);let f=0;
   for(let p=0;p<L;p++){const ch=grid[s.cells[p]];if(ch>=0){f++;const o=(p*26+ch)*nw;for(let k=0;k<nw;k++)buf[k]&=bits[o+k]}}return f};
  const count=s=>{if(!CNT[s.len])return 0;const buf=TMP[s.len];if(!into(s,buf))return CNT[s.len];let n=0;for(let k=0;k<buf.length;k++)if(buf[k])n+=pc(buf[k]);return n};
  function rec(){
   if(++nodes>budget)return false;
   let best=-1,bc=Infinity;
   for(let i=0;i<slots.length;i++){if(asg[i]>=0)continue;const n=count(slots[i]);if(n<bc){bc=n;best=i;if(!n)return false}}
   if(best<0)return true;
   const s=slots[best],buf=new Uint32Array(NW[s.len]);into(s,buf);
   const idx=[];for(let k=0;k<buf.length;k++){let x=buf[k];while(x){const b=31-Math.clz32(x&-x);idx.push(k*32+b);x&=x-1}}
   for(let i=idx.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]]}
   const lim=Math.min(idx.length,25),cand=[];
   for(let q=0;q<lim;q++){const wi=idx[q],w=WL[s.len][wi];if(used.has(w)||banned.has(w))continue;
    const ch=[];for(let p=0;p<s.len;p++){const c=s.cells[p];if(grid[c]<0){grid[c]=w.charCodeAt(p)-65;ch.push(c)}}
    let sc=0;
    outer:for(const c of ch)for(const j of cs[c])if(j!==best&&asg[j]<0){const n=count(slots[j]);if(!n){sc=-1;break outer}sc+=Math.log(n)}
    for(const c of ch)grid[c]=-1;
    if(sc>=0)cand.push([sc,wi])}
   cand.sort((x,y)=>y[0]-x[0]);
   for(const[,wi]of cand){const w=WL[s.len][wi];if(used.has(w)||banned.has(w))continue;
    const ch=[];for(let p=0;p<s.len;p++){const c=s.cells[p];if(grid[c]<0){grid[c]=w.charCodeAt(p)-65;ch.push(c)}}
    asg[best]=wi;used.add(w);let ok=true;
    if(ok&&rec())return true;
    asg[best]=-1;used.delete(w);for(const c of ch)grid[c]=-1;
    if(nodes>budget)return false}
   return false}
  const ok=rec();
  return ok?{words:slots.map((s,i)=>WL[s.len][asg[i]])}:{fail:true}}
 // options.usedMasks : dispositions déjà prises (chaînes de 81 caractères 0/1), refusées avant remplissage.
 // options.banned : mots interdits (par exemple déjà présents dans trop de grilles).
 function generate(seed,options={}){
  const usedMasks=options.usedMasks||new Set(),banned=options.banned||new Set(),limit=options.timeLimit||40000;
  const rnd=rng(seed),t0=Date.now();let tries=0;
  while(Date.now()-t0<limit){tries++;const mk=genMask(rnd);if(!mk||usedMasks.has(mk.m.join('')))continue;const r=fill(mk,rnd,4000,banned);
   if(!r.fail)return{mask:Array.from(mk.m),slots:mk.slots.map((s,i)=>({cells:s.cells,dir:s.dir,owner:s.owner,type:s.type,word:r.words[i]})),tries,ms:Date.now()-t0}}
  return null}
 return{build,generate};
}
