// Display transform from scene-linear Rec.709 primaries to BT.2020 / ST 2084.
// 18% grey sits near 48 nits, with a continuous shoulder below 1,000 nits.
#include <cstdint>
#include <cstdio>
#include <cmath>
#include <cstring>
#include <vector>
#include <algorithm>
int main(int argc,char**argv){
 const int w=3840,h=2160;
 std::vector<uint16_t> input(w*h*4),out(w*h*3);
 constexpr double m1=2610./16384.,m2=2523./32.,c1=3424./4096.,c2=2413./128.,c3=2392./128.;
 float val[65536];uint16_t pq[65536];
 for(int i=0;i<65536;i++){
  _Float16 f;memcpy(&f,&i,2);double x=std::max(0.,double(f));
  val[i]=std::clamp(x*x/(x+.009),0.,128.);
  double a=pow(i/65535.*.1,m1);
  pq[i]=round(65535.*pow((c1+c2*a)/(1+c3*a),m2));
 }
 auto encode=[&](float x)->uint16_t{return pq[std::min(65535,int(65535.f*x/(3.405f+x)+.5f))];};
 const int start=argc>1?atoi(argv[1]):0,end=argc>2?atoi(argv[2]):990;
 for(int k=start;k<end;k++){
  char path[128];snprintf(path,sizeof(path),"work/movie/%04d.half",k);
  FILE *fp=fopen(path,"rb");if(!fp||fread(input.data(),2,input.size(),fp)!=input.size())return 2;fclose(fp);
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){
   int src=4*((h-1-j)*w+i),dst=3*(j*w+i);
   float r=val[input[src]],g=val[input[src+1]],b=val[input[src+2]];
   out[dst]=encode(.627404f*r+.329283f*g+.043313f*b);
   out[dst+1]=encode(.069097f*r+.919540f*g+.011363f*b);
   out[dst+2]=encode(.016391f*r+.088013f*g+.895596f*b);
  }
  if(fwrite(out.data(),2,out.size(),stdout)!=out.size())return 3;
 }
}
