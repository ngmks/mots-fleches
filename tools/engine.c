// Moteur de génération des grilles 9×9 en C (même méthode que engine.mjs, beaucoup plus rapide).
// Compilation : gcc -O3 -march=native -o /tmp/mf-engine tools/engine.c -lm
// Usage : mf-engine mots.txt masques.txt graine secondes maxDeux maxTrois [dispositions.txt]
//   mots.txt : une ligne par mot autorisé « MOT favori(0|1) clé clé… » (clés de famille = entiers)
//   masques.txt : dispositions déjà prises, 81 caractères 0/1 par ligne
// Sortie : « masque sens:type:case départ:case définition:MOT … » ou rien si aucun résultat dans le temps imparti.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include <time.h>
#define MAXW 24000
#define MAXK 6
typedef uint64_t u64;
// Hasard sur 64 bits (splitmix64) : avec 32 bits, une longue recherche faisait le tour du cycle et redonnait les mêmes grilles.
static u64 st;static double rnd(void){u64 z=(st+=0x9E3779B97F4A7C15ull);z=(z^z>>30)*0xBF58476D1CE4E5B9ull;z=(z^z>>27)*0x94D049BB133111EBull;return ((z^z>>31)>>11)*0x1.0p-53;}
typedef struct{char w[9];int pref,nk,k[MAXK];}Word;
static Word *W[9];static int N[9],NW[9];static u64 *B[9];static unsigned char *usedKey;static int maxKey=1;
typedef struct{int cells[8],len,owner,dir;char type[3];}Slot;
static Slot S[60];static int nS;static char *masks;static int nMasks,maxTwo,maxThree;
static double now(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return t.tv_sec+t.tv_nsec*1e-9;}
// Coût d'une disposition ; si build=1, remplit aussi S.
static int evalMask(const unsigned char*m,int build){
 int hard=0,w=0,two=0,three=0,l7=0,l8=0;unsigned char defs[81]={0},ch[81]={0},cv[81]={0};
 int rs[60],rl[60],rd[60],nr=0;if(build)nS=0;
 for(int d=0;d<2;d++){int a=d?9:1,b=d?1:9;for(int l=0;l<9;l++){int c=0;while(c<9){if(m[l*b+c*a]){c++;continue;}int s=c;while(c<9&&!m[l*b+c*a])c++;int L=c-s;if(L<2)continue;
  w++;if(L==2)two++;if(L==3)three++;if(L>=7)l7++;if(L==8)l8++;if(L>8)hard+=4*(L-8);
  int o=-1;const char*t="";if(s>0){o=l*b+(s-1)*a;t=d?"D":"R";}else if(l>0&&m[(l-1)*b]){o=(l-1)*b;t=d?"RD":"DR";}
  if(o<0)hard+=3;else defs[o]++;
  for(int x=s;x<c;x++)(d?cv:ch)[l*b+x*a]=1;
  if(build&&L<=8){Slot*q=&S[nS++];q->len=L;q->owner=o;q->dir=d;strcpy(q->type,t);for(int x=0;x<L;x++)q->cells[x]=l*b+(s+x)*a;}
  rs[nr]=l*b+s*a;rl[nr]=L;rd[nr++]=a;}}}
 for(int i=0;i<nr;i++){int ok=0;for(int x=0;x<rl[i];x++){int c=rs[i]+x*rd[i];if(ch[c]&&cv[c]){ok=1;break;}}if(!ok)hard+=2;}
 for(int i=0;i<81;i++){if(!m[i]&&!ch[i]&&!cv[i])hard+=2;if(m[i]&&!defs[i])hard+=3;if(m[i]&&defs[i]>2)hard+=3*(defs[i]-2);}
#define P(x) ((x)>0?(x):0)
 return hard*10+(w<15?15-w:P(w-20))*3+P(two-maxTwo)*2+P(three-maxThree)+P(l7-6)*2+P(l8-3)*2;}
// Dispositions modèles (7e argument facultatif) : on en part, avec quelques cases changées, au lieu d'inventer à partir de rien.
static char *cand;static int nCand;
static int genMask(unsigned char*m){
 for(int t=0;t<200;t++){double T=2;
  if(nCand){char*s=cand+81*(int)(rnd()*nCand);for(int i=0;i<81;i++)m[i]=s[i]-'0';int q=(int)(rnd()*4);while(q--)m[1+(int)(rnd()*80)]^=1;T=0.6;}
  else{memset(m,0,81);m[0]=1;int C=8+(int)(rnd()*5);for(int q=0;q<C;q++)m[1+(int)(rnd()*80)]=1;}
  int cur=evalMask(m,0);
  for(int it=0;it<4000&&cur>0;it++){int i=1+(int)(rnd()*80);m[i]^=1;int c=evalMask(m,0);if(c<=cur||rnd()<exp((cur-c)/T))cur=c;else m[i]^=1;T*=0.999;}
  if(!cur){char s[82];for(int i=0;i<81;i++)s[i]='0'+m[i];int dup=0;for(int i=0;i<nMasks;i++)if(!memcmp(masks+81*i,s,81)){dup=1;break;}if(!dup){evalMask(m,1);return 1;}}}
 return 0;}
static signed char grid[81];static int asg[60],nodes,budget,cs[81][2],ncs[81];
static int count(int si){Slot*s=&S[si];int L=s->len,nw=NW[L];const u64*p[8];int f=0;for(int i=0;i<L;i++){int c=grid[s->cells[i]];if(c>=0)p[f++]=B[L]+(size_t)(i*26+c)*nw;}
 if(!f)return N[L];int n=0;for(int k=0;k<nw;k++){u64 x=p[0][k];for(int i=1;i<f;i++)x&=p[i][k];n+=__builtin_popcountll(x);}return n;}
static int clash(int L,int wi){Word*w=&W[L][wi];for(int k=0;k<w->nk;k++)if(usedKey[w->k[k]])return 1;for(int i=0;i<nS;i++)if(asg[i]==wi&&S[i].len==L)return 1;return 0;}
typedef struct{double sc;int wi;}Cand;static int cmp(const void*a,const void*b){double d=((Cand*)b)->sc-((Cand*)a)->sc;return d>0?1:d<0?-1:0;}
static int put(Slot*s,const char*w,int*ch){int n=0;for(int p=0;p<s->len;p++){int c=s->cells[p];if(grid[c]<0){grid[c]=w[p]-'A';ch[n++]=c;}}return n;}
static int rec(void){
 if(++nodes>budget)return 0;int best=-1,bc=1<<30;
 for(int i=0;i<nS;i++)if(asg[i]<0){int n=count(i);if(!n)return 0;if(n<bc){bc=n;best=i;}}
 if(best<0)return 1;
 Slot*s=&S[best];int L=s->len,nw=NW[L];int*idx=malloc(sizeof(int)*(bc+1)),n=0;
 for(int k=0;k<nw;k++){u64 x=~0ull;if(k==nw-1&&(N[L]&63))x=(1ull<<(N[L]&63))-1;for(int i=0;i<L;i++){int c=grid[s->cells[i]];if(c>=0)x&=B[L][(size_t)(i*26+c)*nw+k];}while(x){idx[n++]=k*64+__builtin_ctzll(x);x&=x-1;}}
 int lim=n<60?n:60;Cand cd[60];int nc=0;
 for(int q=0;q<lim;q++){int j=q+(int)(rnd()*(n-q));int wi=idx[j];idx[j]=idx[q];if(clash(L,wi))continue;
  int ch[8],m=put(s,W[L][wi].w,ch);double sc=0;int dead=0;
  for(int a=0;a<m&&!dead;a++)for(int b=0;b<ncs[ch[a]];b++){int o=cs[ch[a]][b];if(o==best||asg[o]>=0)continue;int c=count(o);if(!c){dead=1;break;}sc+=log(c);}
  for(int a=0;a<m;a++)grid[ch[a]]=-1;if(!dead){cd[nc].sc=sc+(W[L][wi].pref?1.0:0)+rnd()*0.6;cd[nc++].wi=wi;}}
 free(idx);qsort(cd,nc,sizeof(Cand),cmp);
 for(int q=0;q<nc;q++){Word*w=&W[L][cd[q].wi];int ch[8],m=put(s,w->w,ch);asg[best]=cd[q].wi;for(int k=0;k<w->nk;k++)usedKey[w->k[k]]++;
  if(rec())return 1;asg[best]=-1;for(int k=0;k<w->nk;k++)usedKey[w->k[k]]--;for(int a=0;a<m;a++)grid[ch[a]]=-1;if(nodes>budget)return 0;}
 return 0;}
int main(int c,char**v){
 if(c<7)return 2;st=strtoull(v[3],0,10)*0xD1342543DE82EF95ull;double lim=atof(v[4]);maxTwo=atoi(v[5]);maxThree=atoi(v[6]);
 for(int l=2;l<9;l++)W[l]=calloc(MAXW,sizeof(Word));
 FILE*f=fopen(v[1],"r");char line[512];while(fgets(line,512,f)){char*t=strtok(line," \n");if(!t)continue;int L=strlen(t);if(L<2||L>8)continue;Word*w=&W[L][N[L]++];strcpy(w->w,t);w->pref=atoi(strtok(0," \n"));while((t=strtok(0," \n"))&&w->nk<MAXK){w->k[w->nk++]=atoi(t);if(atoi(t)>=maxKey)maxKey=atoi(t)+1;}}fclose(f);
 usedKey=calloc(maxKey,1);masks=malloc(81*5000);f=fopen(v[2],"r");while(f&&fgets(line,512,f))if(strlen(line)>=81)memcpy(masks+81*nMasks++,line,81);if(f)fclose(f);
 if(c>7){cand=malloc(81*5000);f=fopen(v[7],"r");while(f&&fgets(line,512,f))if(strlen(line)>=81)memcpy(cand+81*nCand++,line,81);if(f)fclose(f);}
 for(int L=2;L<9;L++){NW[L]=(N[L]+63)/64;B[L]=calloc((size_t)L*26*(NW[L]+1),8);for(int i=0;i<N[L];i++)for(int p=0;p<L;p++)B[L][(size_t)(p*26+W[L][i].w[p]-'A')*NW[L]+i/64]|=1ull<<(i&63);}
 double t0=now();unsigned char m[81];int tries=0;
 while(now()-t0<lim){if(!genMask(m))continue;tries++;memset(ncs,0,sizeof ncs);for(int i=0;i<nS;i++)for(int p=0;p<S[i].len;p++){int x=S[i].cells[p];cs[x][ncs[x]++]=i;}
  for(int r=0;r<2;r++){memset(grid,-1,81);memset(asg,-1,sizeof asg);memset(usedKey,0,maxKey);nodes=0;budget=3000;
   if(rec()){for(int i=0;i<81;i++)putchar('0'+m[i]);for(int i=0;i<nS;i++)printf(" %c:%s:%d:%d:%s",S[i].dir?'v':'h',S[i].type,S[i].cells[0],S[i].owner,W[S[i].len][asg[i]].w);printf("\n");fprintf(stderr,"%d dispositions, %.1f s\n",tries,now()-t0);return 0;}}}
 fprintf(stderr,"echec apres %d dispositions\n",tries);return 1;}
