import * as T from 'three'

// Light paths in the water. Path length is limited by the surface hit for
// upward rays, and by the actual scene depth for downward rays.
export function immersion(post,cam,clock){
 Object.assign(post.uniforms,{diveInv:{value:new T.Matrix4()},lens:{value:cam.position},timeWet:clock})
 post.fragmentShader='uniform sampler2D upperView;uniform float crossHeight;uniform mat4 diveInv;uniform vec3 lens;uniform float timeWet;\n'+post.fragmentShader.replace('vec3 bloom=',`
 if(lens.y<.015 && abs(lens.x)<3. && lens.z<0. && lens.z> -15.){
   vec4 deepP=diveInv*vec4(q*2.-1.,texture2D(depths,q).r*2.-1.,1.);
   vec3 path=deepP.xyz/deepP.w-lens;
   vec3 rd=normalize(path);
   float pathLen=min(length(path),16.);
   float surface=-.09-lens.y;
   if(rd.y>.0001 && surface>0.)pathLen=min(pathLen,surface/rd.y);
   vec3 trans=exp(-vec3(.39,.115,.083)*pathLen);
   float phase=pow(max(0.,dot(rd,vec3(-.51,.76,-.4))),5.);
   vec3 scatter=vec3(.011,.174,.205)*(.54+.46*smoothstep(-.72,.35,rd.y)+phase*.69);
   vec3 wet=c*trans*vec3(.74,1.04,1.09)+scatter*(1.-trans);
   if(surface>0.){
     // Light scattered along a short segment of the viewing ray.
     float shafts=0.;
     for(int k=0;k<8;k++){
       vec3 pp=lens+rd*(float(k)+.5)*pathLen/8.;
       vec2 beam=pp.xz+pp.y*vec2(.55,.41);
       float sheet=sin(beam.x*8.6+beam.y*3.+timeWet*1.6)+.45*sin(beam.x*13.-beam.y*4.-timeWet);
       shafts+=smoothstep(.77,1.44,sheet)*smoothstep(-2.,.0,pp.y);
     }
     wet+=vec3(.014,.062,.051)*shafts*(1.-exp(-.30*pathLen))/8.;
     c=wet;
     if(abs(crossHeight)<.081){
       float edge=.005*sin(q.x*10.+timeWet*4.)+.0032*sin(q.x*19.-timeWet*5.)+.0009*sin(q.x*65.+timeWet);
       float line=-crossHeight-.104*(q.y-.49)+edge+.009*(q.x-.5);
       float layer=smoothstep(-.006,.006,line);
       float film=exp(-abs(line)*126.);
       vec2 uv=q+vec2(.005*sin(46.*q.x),.054)*film;
       vec3 upper=texture2D(upperView,uv).rgb;
       c=mix(upper,wet,layer);
       c=mix(c,vec3(.01,.055,.064)+.48*c,film);
       c+=vec3(.075,.145,.12)*exp(-abs(line+.008)*420.);
     }
   }
 }
 vec3 bloom=`)
 return ()=>post.uniforms.diveInv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
}

// Small rising bubbles concentrated near the disturbed stair water.
export function bubbles(scene,clock){
 let seed=873
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pos=[],attr=[]
 for(let i=0;i<460;i++){
   const group=i<170
   pos.push(group?1.02+(r()-.5)*1.32:r()*5.6-2.8,-1.34+r()*1.2,group?-3.64+(r()-.5)*1.1:-3-r()*6)
   attr.push(r(),r(),r())
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('seed',new T.Float32BufferAttribute(attr,3))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock,H:{value:1}},vertexShader:`
 uniform float clock,H;attribute vec3 seed;varying float strength;
 void main(){
   vec3 p=position;
   float t=clock-14.;
   float y=mod(p.y+1.4+t*(.09+.26*seed.y),1.29);
   p.y=y-1.4;
   p.xz+=.033*vec2(sin(t*3.+seed.z*81.),cos(t*2.+seed.y*62.));
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float rad=H*(.00032+.004*pow(seed.x,4.))/max(.05,-mv.z);
   strength=smoothstep(.35,2.1,rad)*smoothstep(0.,.16,-mv.z)*smoothstep(0.,.15,y)*smoothstep(0.,.09,1.29-y);
   gl_Position=projectionMatrix*mv;
   gl_PointSize=clamp(rad,1.,H*.034);
 }`,fragmentShader:`varying float strength;
 void main(){
   vec2 p=gl_PointCoord*2.-1.;float d=length(p);
   float arc=exp(-abs(d-.8)*9.);
   float hot=exp(-36.*dot(p+vec2(.34,.48),p+vec2(.34,.48)));
   gl_FragColor=vec4(vec3(.4,.83,.94)*(.08+.45*arc+hot*1.7),strength*(1.-smoothstep(.88,1.,d))*(.12+arc*.58+hot*.8));
 }`})
 const cloud=new T.Points(geo,m);cloud.name='Water · entrained air';scene.add(cloud)
 return (y,height)=>{cloud.visible=y<-.10;m.uniforms.H.value=height}
}
