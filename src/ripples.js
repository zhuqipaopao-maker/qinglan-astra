// One surface for the visible water and the refracted sunlight. Units: m, s.
// xy first derivatives, zw axial curvature, xz coupling returned separately.
export const waves=`
vec4 poolWave(vec2 p,float t,out float crossTerm){
 vec4 sum=vec4(0.); crossTerm=0.;
 for(int i=0;i<12;i++){
  float k=float(i);
  float angle=2.399963*k+.26*sin(k*7.37);
  vec2 dir=vec2(cos(angle),sin(angle));
  float freq=3.45+.53*k*k;
  float omega=sqrt(9.81*freq)*.53;
  float amp=.0135/(1.+.017*k*k);
  float phase=freq*dot(dir,p)-omega*t+3.1*k+.68*sin(dot(p,dir.yx)*1.9+.43*t+k);
  vec2 d=dir*amp;
  sum.xy+=d*sin(phase);
  float curvature=amp*freq*cos(phase);
  sum.zw+=curvature*dir*dir;
  crossTerm+=curvature*dir.x*dir.y;
 }
 return sum;
}
float caustic(vec2 p,float t){
 // Compression of a bundle of refracted rays at the floor.
 float xy;
 vec4 q=poolWave(p,t,xy);
 q=poolWave(p+.26*q.xy,t,xy);
 float detJ=(1.-.54*q.z)*(1.-.43*q.w)-.2322*xy*xy;
 float gain=1./max(.16,abs(detJ)+.55*fwidth(detJ));
 return smoothstep(1.05,3.8,gain)*.56+.07*max(0.,gain-.93);
}
`
