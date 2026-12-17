#include <cstdio>
#include <vector>
#include <cstdint>
#include <cmath>
#include <cstring>
#include <algorithm>
int main(int argc,char**argv){
 const int w=3840,h=2160;
 std::vector<uint16_t> input(w*h*4),out(w*h*3);
 uint16_t lut[3][65536];
 for(int i=0;i<65536;i++)for(int k=0;k<3;k++){
   _Float16 f;memcpy(&f,&i,2);double a=std::max(0.,double(f));
   double x=a*a/(a+(k==2?.006:.009));
   double q=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
   double y=pow(std::clamp(q,0.,1.),1./2.2);
   lut[k][i]=std::clamp(int(65535*y+.5),0,65535);
 }
 int start=argc>1?atoi(argv[1]):0,end=argc>2?atoi(argv[2]):990;
 for(int k=start;k<end;k++){
  char path[128];snprintf(path,sizeof(path),"work/movie/%04d.half",k);
  FILE *fp=fopen(path,"rb");if(!fp||fread(input.data(),2,input.size(),fp)!=input.size())return 2;fclose(fp);
  uint32_t state=(k+72)*7345751u;
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){
   int src=4*((h-1-j)*w+i),dst=3*(j*w+i);
   state=state*1664525u+1013904223u;
   int grain=int(state>>24)-128;
   for(int c=0;c<3;c++)out[dst+c]=std::clamp(int(lut[c][input[src+c]])+grain,0,65535);
  }
  if(fwrite(out.data(),2,out.size(),stdout)!=out.size())return 3;
 }
}
