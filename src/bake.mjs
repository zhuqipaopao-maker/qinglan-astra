// Run from project root after exporting the axis-aligned building geometry.
// node src/bake.mjs [texels-per-metre] [samples-per-texel] [diffuse-bounces]
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const density=Number(process.argv[2]||7), spp=Number(process.argv[3]||192), depth=Number(process.argv[4]||4);
mkdirSync('work',{recursive:true});
mkdirSync('assets',{recursive:true});
const src=String.raw`
#include <algorithm>
#include <atomic>
#include <cmath>
#include <fstream>
#include <iostream>
#include <vector>
#include <numeric>
#include <thread>
#include <cstdint>
using namespace std;
struct Vec {
 float x,y,z;
 float& operator[](int a){return (&x)[a];}
 Vec operator+(Vec b)const{return {x+b.x,y+b.y,z+b.z};}
 Vec operator-(Vec b)const{return {x-b.x,y-b.y,z-b.z};}
 Vec operator*(Vec b)const{return {x*b.x,y*b.y,z*b.z};}
 Vec operator*(float s)const{return {x*s,y*s,z*s};}
 float dot(Vec b)const{return x*b.x+y*b.y+z*b.z;}
 Vec norm()const{return *this*(1.f/sqrt(dot(*this)));}
 Vec inv()const{return {1.f/x,1.f/y,1.f/z};}
};
const Vec sun=Vec{-.85,.665,-.68}.norm(), sunI={3.8,2.85,1.8}, skyI={.46,.62,.82};
const Vec normals[]={{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{0,0,1},{0,0,-1}};
const int tang[]={5,4,0,0,0,1},bitang[]={2,2,5,4,2,2};
constexpr float eps=.00035f;
struct Bounds {
 Vec a={1e8,1e8,1e8},b={-1e8,-1e8,-1e8};
 void join(Bounds r){for(int i=0;i<3;i++){a[i]=min(a[i],r.a[i]);b[i]=max(b[i],r.b[i]);}}
 bool interval(Vec p, Vec inv, float limit,float &nearT,int &axis)const{
   Vec l=(a-p)*inv,h=(b-p)*inv;
   float x=min(l.x,h.x),y=min(l.y,h.y),z=min(l.z,h.z);
   nearT=max(x,max(y,z));
   float farT=min(max(l.x,h.x),min(max(l.y,h.y),max(l.z,h.z)));
   axis=(nearT==x?0:nearT==y?1:2);
   return farT>=max(nearT,0.f)&&nearT<limit;
 }
};
struct Box{Bounds bounds;Vec c,size,color;};
struct Node{Bounds bounds;int lo,hi,left=-1,right=-1,split=0;};
vector<Box> boxes;
vector<int> order;
vector<Node> tree;
int split(int lo,int hi){
 Node n;n.lo=lo;n.hi=hi;
 Bounds centers;
 for(int k=lo;k<hi;k++){auto &b=boxes[order[k]];n.bounds.join(b.bounds);centers.join({b.c,b.c});}
 int id=tree.size();tree.push_back(n);
 if(hi-lo>3){
   Vec d=centers.b-centers.a;int axis=d.x>d.y?0:1;if(d.z>d[axis])axis=2;
   int m=(lo+hi)/2;
   nth_element(order.begin()+lo,order.begin()+m,order.begin()+hi,[axis](int i,int j){return boxes[i].c[axis]<boxes[j].c[axis];});
   n.split=axis;n.left=split(lo,m);n.right=split(m,hi);tree[id]=n;
 }
 return id;
}
struct Hit{float t=1e7f;int box=-1,face=0;};
template<bool shadow> Hit trace(Vec p,Vec d){
 Vec inv=d.inv();int stack[64]={0};int top=1; Hit h;
 while(top){
  auto &n=tree[stack[--top]];
  float t;int axis;
  if(!n.bounds.interval(p,inv,h.t,t,axis))continue;
  if(n.left>=0){
   bool rev=d[n.split]<0;
   stack[top++]=rev?n.left:n.right;stack[top++]=rev?n.right:n.left;
  }else for(int k=n.lo;k<n.hi;k++){
   int id=order[k];auto &b=boxes[id];
   if(b.bounds.interval(p,inv,h.t,t,axis)){
     h={t,id,axis*2+(d[axis]>0)};
     if(shadow||t<0)return h;
   }
  }
 }
 return h;
}
unsigned hash32(unsigned x){
 x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x;
}
float rnd(unsigned &s){s^=s<<13;s^=s>>17;s^=s<<5;return ((s>>9)+.5f)*(1.f/8388608);}
Vec cosine(float u,float v,int f){
 float r=sqrt(u),a=v*6.28318530718f;
 return normals[f]*sqrt(1-u)+normals[tang[f]]*(r*cos(a))+normals[bitang[f]]*(r*sin(a));
}
struct Face{int x,y,w,h,box,f;};
struct L{Vec rgb;float sky;};
int samples,maxdepth;
L gather(Vec origin,int face,unsigned seed){
 Vec total{};float sky=0;
 float jitter=rnd(seed),rotation=rnd(seed);
 for(int i=0;i<samples;i++){
   // Equal-area strata in the cosine-weighted disk; rotate each texel's lattice.
   Vec d=cosine((i+jitter)/samples,fmodf(rotation+i*.61803398875f,1.f),face);
   Vec p=origin,weight={1,1,1};
   for(int bounce=0;bounce<=maxdepth;bounce++){
    Hit hit=trace<false>(p,d);
    if(hit.box<0){
      if(d.y>0){
        total=total+weight*skyI;
        if(!bounce)sky+=1;
      }else{
        // Distant ground outside the modeled shell, treated as a Lambert emitter.
        total=total+weight*Vec{.105f,.125f,.083f};
      }
      break;
    }
    if(hit.t<0||bounce==maxdepth)break;
    Vec n=normals[hit.face];
    p=p+d*hit.t+n*eps;
    weight=weight*boxes[hit.box].color;
    float ndl=n.dot(sun);
    if(ndl>0&&trace<true>(p,sun).box<0)total=total+weight*sunI*ndl;
    float u=rnd(seed),v=rnd(seed);
    d=cosine(u,v,hit.face);
   }
 }
 return {total*(1.f/samples),sky/samples};
}
int main(){
 int count,width,height;
 cin>>count>>width>>height>>samples>>maxdepth;
 for(int k=0;k<count;k++){
   Box b;
   for(Vec *v:{&b.c,&b.size,&b.color})cin>>v->x>>v->y>>v->z;
   b.bounds={b.c-b.size*.5,b.c+b.size*.5};
   boxes.push_back(b);order.push_back(k);
 }
 int extras;cin>>extras;
 for(int k=0;k<extras;k++){
   Box b;
   for(Vec *v:{&b.c,&b.size,&b.color})cin>>v->x>>v->y>>v->z;
   b.bounds={b.c-b.size*.5,b.c+b.size*.5};
   order.push_back(boxes.size());boxes.push_back(b);
 }
 split(0,count+extras);
 vector<Face> faces(count*6);
 vector<pair<int,int>> jobs;
 for(int k=0;k<count*6;k++){
  auto &r=faces[k];cin>>r.x>>r.y>>r.w>>r.h;r.box=k/6;r.f=k%6;
  for(int j=0;j<r.h;j++)jobs.emplace_back(k,j);
 }
 vector<L> raw(width*height);
 vector<unsigned char> data(4*width*height);
 atomic<int> head(0);
 auto worker=[&](){
   for(;;){
    int job=head++;if(job>=jobs.size())break;
    auto [k,j]=jobs[job];auto r=faces[k];auto &b=boxes[r.box];int f=r.f;
    auto coord=[](int i,int len,float span){float inset=min(.02f,span*.22f);return (float(i)/(len-1)-.5f)*(span-2*inset);};
    Vec base=b.c+normals[f]*(.5f*b.size[f/2]+eps)+normals[bitang[f]]*coord(j,r.h,b.size[bitang[f]/2]);
    for(int i=0;i<r.w;i++){
      Vec p=base+normals[tang[f]]*coord(i,r.w,b.size[tang[f]/2]);
      int idx=(r.y+j)*width+r.x+i;
      raw[idx]=gather(p,f,hash32(idx+1)|1);
    }
   }
 };
 vector<thread> threads;
 for(int i=0;i<min(8u,max(1u,thread::hardware_concurrency()-2));i++)threads.emplace_back(worker);
 for(auto &t:threads)t.join();
 // Never blur across charts or across abrupt changes of visibility.
 for(auto r:faces)for(int j=-1;j<=r.h;j++)for(int i=-1;i<=r.w;i++){
    int x=clamp(i,0,r.w-1)+r.x,y=clamp(j,0,r.h-1)+r.y;
    L center=raw[y*width+x];Vec col{};float sum=0,sky=0;
    for(int v=max(r.y,y-1);v<=min(r.y+r.h-1,y+1);v++)
    for(int u=max(r.x,x-1);u<=min(r.x+r.w-1,x+1);u++){
      L s=raw[v*width+u];float delta=s.sky-center.sky;
      float w=(u==x?2.f:1.f)*(v==y?2.f:1.f)/(1.f+delta*delta*140);
      sum+=w;col=col+s.rgb*w;sky+=s.sky*w;
    }
    int idx=4*((r.y+j)*width+r.x+i);
    for(int a=0;a<3;a++)data[idx+a]=clamp(int(col[a]*(127.5f/sum)+.5f),0,255);
    data[idx+3]=clamp(int(sky*(255.f/sum)+.5f),0,255);
 }
 ofstream f("work/gi.bin",ios::binary);f.write((char*)data.data(),data.size());
}
`;
writeFileSync('work/bake.cpp',src);
execFileSync('c++',['-std=c++17','-O3','-ffp-contract=fast','work/bake.cpp','-o','work/bake'],{stdio:'inherit'});
const boxes=JSON.parse(readFileSync('work/boxes.json'));
if(!boxes.length||boxes.some(b=>b.length!==9||!b.every(Number.isFinite)||b.slice(3,6).some(x=>x<=0)))throw Error('Invalid box dimensions or colors');
const W=2048;
const faces=boxes.flatMap((b,k)=>[[5,4],[5,4],[3,5],[3,5],[3,4],[3,4]].map(([u,v],f)=>({k,f,w:Math.ceil(b[u]*density)+1,h:Math.ceil(b[v]*density)+1})));
let x=0,y=0,row=0;
for(const r of [...faces].sort((a,b)=>b.h-a.h)){
 if(r.w+2>W)throw Error('Surface wider than atlas');
 if(x+r.w+2>W){x=0;y+=row;row=0;}
 r.x=x+1;r.y=y+1;x+=r.w+2;row=Math.max(row,r.h+2);
}
const H=y+row;
const proxies=JSON.parse(readFileSync("assets/bounce.json"));
const input=[[boxes.length,W,H,spp,depth],...boxes,[proxies.length],...proxies,...faces.map(r=>[r.x,r.y,r.w,r.h])].map(a=>a.join(' ')).join('\n');
const rects=boxes.map(()=>[]);
for(const r of faces)rects[r.k].push([(r.x+.5)/W,(r.y+.5)/H,(r.w-1)/W,(r.h-1)/H]);
console.log({W,H,spp,depth,texels:faces.reduce((s,r)=>s+r.w*r.h,0)});
console.time('bake');
execFileSync('work/bake',[],{input});
writeFileSync('work/gi.json',JSON.stringify(rects));
renameSync('work/gi.bin','assets/gi.bin');
renameSync('work/gi.json','assets/gi.json');
console.timeEnd('bake');
