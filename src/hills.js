import * as T from 'three'
import {sun} from './art.js'

const {sin,cos,hypot,floor,max,min,exp,PI}=Math
function seed(s){return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
function hash(x,y){
 let a=Math.imul(x,923)+Math.imul(y,13579)
 a=Math.imul(a^(a>>>13),0x7feb352d);a=Math.imul(a^(a>>>15),0x846ca68b)
 return ((a^(a>>>16))>>>0)/4294967296
}
function noise(x,z){
 const i=floor(x),j=floor(z);let a=x-i,b=z-j
 a*=a*(3-2*a);b*=b*(3-2*b)
 return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b
}
function ramp(a,b,x){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function ground(x,z){
 const d=hypot(x,z+5), gap=max(Math.abs(x)-5.85,Math.abs(z+5.2)-13.1)
 const q=d+15*(noise(.024*x,.024*z)-.5)+6*(noise(.051*x,.051*z)-.5)
 const ridge=(r,w)=>exp(-((q-r)*(q-r))/(w*w))
 const folds=(noise(x*.036+13,z*.036)-.5)*7 + (noise(x*.108,z*.108)-.5)*1.75 + .64*noise(x*.25,z*.25)
 const valley=-14+folds+(noise(x*.012,z*.012)-.5)*9
 const h=valley + ridge(52,12)*4.1+ridge(90,14)*8.4+ridge(131,15)*(15+5*noise(.055*x,.05*z))+ridge(179,19)*(19+10*noise(.048*x,.04*z))+ridge(226,24)*(24+12*noise(.04*x,.037*z))+ramp(93,200,d)*(noise(.15*x,.14*z)-.5)*3.2
 return T.MathUtils.lerp(-.39-.44*gap,h,ramp(3,27,gap))
}
// Four silhouettes supply pigment and fine coverage. The light is computed
// from crown depth, slope, neighbour height and orientation toward the sun.
async function crowns(){
 const atlas=await new T.TextureLoader().loadAsync('./assets/canopy.jpg')
 atlas.anisotropy=4
 return atlas
}

const aerial=`
uniform vec3 sunVector;
varying vec3 worldPos;
vec3 air(vec3 base){
  vec3 ray=worldPos-cameraPosition;
  float r=length(ray);
  float glare=pow(max(0.,dot(ray/r,sunVector)),4.);
  vec3 haze=mix(vec3(.163,.30,.474),vec3(.39,.61,.90),smoothstep(80.,275.,r));
  haze+=glare*vec3(.25,.171,.075);
  float fog=1.-exp(-.000013*r*r);
  return mix(base,haze,fog);
}
`
export async function hills(scene){
 const rand=seed(781),sunVector={value:new T.Vector3(...sun).normalize()}
 const p=[],co=[],ix=[],N=416,M=84;
 // Fill the perimeter from the four sides of the actual terrace into the low valley.
 for(let j=0;j<=M;j++)for(let i=0;i<N;i++){
   const a=2*PI*i/N,s=sin(a),c=-cos(a),edge=min(5.85/Math.abs(s),13.1/Math.abs(c))
   const r=edge+(256-edge)*Math.pow(j/M,1.22),x=r*s,z=-5.2+r*c
   const h=ground(x,z),dx=ground(x+1,z)-h,dz=ground(x,z+1)-h
   p.push(x,h,z)
   const lum=max(.11,min(1,(.64+.62*dx+.39*dz)/hypot(1,dx,dz)))
   const variation=.32+.9*noise(.17*x,.17*z)+.22*rand()
   co.push((.027+.115*lum)*variation,(.046+.108*lum)*variation,(.025+.022*lum)*variation)
   if(j){const k=j*N+i,l=j*N+(i+1)%N;ix.push(k,l,l-N,k,l-N,k-N)}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('tint',new T.Float32BufferAttribute(co,3))
 g.setIndex(ix)
 const mesh=new T.Mesh(g,new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{sunVector},vertexShader:`
    varying vec3 worldPos,albedo;attribute vec3 tint;
    void main(){worldPos=position;albedo=tint;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:aerial+`
    varying vec3 albedo;
    void main(){gl_FragColor=vec4(air(albedo),1.);}`
 }))
 mesh.name='Valley · five ridgelines';scene.add(mesh)
 const centers=[],params=[],tints=[],shades=[]
 function scatter(x,z,sz){
   const gap=max(Math.abs(x)-5.85,Math.abs(z+5.2)-13.1)
   if(gap<1.6)return
   const y=ground(x,z),d=hypot(x,z+5)
   const mass=noise(x*.034+3,z*.034),patch=noise(x*.113,z*.113)
   const fir=noise(x*.021+1,z*.021+9)+.32*(rand()-.5)+.19*patch
   const species=fir>.76&&rand()<.63?2:fir>.64&&rand()<.52?3:(rand()*.45+mass<.59?1:0)
   const height=min(gap*.68,sz*(.71+.68*patch)*(.76+.41*rand())*[1,.9,1.16,1.09][species])
   const width=height*[1.18,1.21,.52,.85][species]*(.73+.59*rand())
   const dx=ground(x+1,z)-y,dz=ground(x,z+1)-y
   const slope=max(.05,min(1,(.665+.85*dx+.68*dz)/hypot(1,dx,dz)))
   let cover=0
   for(let l of [3,7,13,22])cover=max(cover,(ground(x-l*.78,z-l*.625)-y)/l)
   const light=(.47+.72*slope)*(.64+.55*rand())*(1.-.67*ramp(.4,.8,cover))
   const warm=.48*rand()+.54*noise(x*.047,z*.047+6)
   centers.push(x,y+height*.41,z)
   params.push(width*.56,height*.59,species,rand()>.5?-1:1)
   tints.push((.7+.43*warm)*light,(.87+.26*mass)*light,(.67+.27*rand())*light)
   shades.push(patch,rand())
 }
 // Stands follow the hillside. Short undergrowth continues into the gaps.
 for(let z=-173;z<163;z+=2.11)for(let x=-168;x<168;x+=2.11){
   const r=hypot(x,z+5)
   if(r>168)continue
   const m=noise(x*.03,z*.03)
   scatter(x+rand()*2.11,z+rand()*2.11,(2.3+rand()*3.8)*(.74+.62*m))
 }
 for(let i=0;i<4200;i++)scatter((rand()-.5)*95,rand()*93-59,.65+rand()*1.97)
 // Break up the visible hillside with asymmetric clusters. Each crown
 // projects at its own depth, independently of the parent tree.
 const count=centers.length/3
 for(let i=0;i<count;i++){
  const x=centers[3*i],z=centers[3*i+2],h=params[4*i+1],w=params[4*i]
  if(z>6||Math.hypot(x,z)>96||h<1.12||params[4*i+2]>1||rand()<.22)continue
  for(let j=0;j<3;j++){
   const a=2.0944*j+rand()*1.5,sz=.26+rand()*.32
   centers.push(x+w*.57*cos(a),centers[3*i+1]+(.13+.51*rand())*h,z+w*.52*sin(a))
   params.push(w*sz,h*sz*(.78+.48*rand()),rand()<.55?1:0,rand()<.5?1:-1)
   const light=.7+.51*rand()
   tints.push(tints[i*3]*light,tints[i*3+1]*light,tints[i*3+2]*light)
   shades.push(rand(),rand())
  }
 }
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 geo.setIndex([0,1,2,0,2,3])
 geo.setAttribute('biome',new T.InstancedBufferAttribute(new Float32Array(shades),2))
 geo.setAttribute('centerPoint',new T.InstancedBufferAttribute(new Float32Array(centers),3))
 geo.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(params),4))
 geo.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(tints),3))
 geo.instanceCount=centers.length/3
 const forest=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{atlas:{value:await crowns()},sunVector},
  vertexShader:`
  attribute vec3 centerPoint,tint;attribute vec2 biome;
  attribute vec4 shape;
  varying vec2 uv0,rel,trait;varying vec3 worldPos,albedo,localSun;
  uniform vec3 sunVector;
  void main(){
    vec3 n=normalize(vec3(-centerPoint.x,0.,-5.-centerPoint.z));
    vec3 across=normalize(vec3(n.z,0.,-n.x)),vertical=cross(n,across);
    vec2 offset=position.xy*shape.xy;offset.x+=(biome.y-.5)*.237*offset.y;
    worldPos=centerPoint+across*offset.x+vertical*offset.y;
    localSun=vec3(dot(across,sunVector),dot(vertical,sunVector),dot(n,sunVector));
    albedo=tint;
    rel=position.xy;trait=biome;
    uv0=(vec2(mod(shape.z,2.),1.-floor(shape.z*.5))+.5+position.xy*vec2(shape.w,1.)*.499)*.5;
    gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);
  }`,
  fragmentShader:aerial+`
  uniform sampler2D atlas;
  varying vec2 uv0,rel,trait;varying vec3 albedo,localSun;
  void main(){
    vec4 leaf=texture2D(atlas,uv0);
    float cover=1.-min(leaf.r,min(leaf.g,leaf.b));
    if(cover<.43)discard;
    vec3 pigment=pow(clamp((leaf.rgb-vec3(1.-smoothstep(.38,.84,cover))*.32),.018,1.),vec3(2.2));
    pigment=mix(pigment,pigment*vec3(.89,1.06,1.08),.72);
    vec2 v=rel*vec2(1.05,.86);
    vec3 n=normalize(vec3(v.x,v.y+.12,.37+.31*sqrt(max(.0,1.-dot(v,v)))));
    float key=max(0.,dot(n,localSun));
    float clump=sin(v.x*8.+trait.y*21.)*cos(v.y*9.+v.x*3.+trait.x*19.);
    key*=.87+.16*clump+.13*sin(v.x*19.+v.y*13.);
    pigment*=mix(vec3(.86,.95,1.08),vec3(1.13,1.07,.91),trait.x);
    float ao=smoothstep(-.86,.52,rel.y);
    vec3 diffuse=vec3(.22,.31,.43)*(.26+.74*ao)+vec3(2.02,1.82,1.26)*key*(.26+.74*ao);
    vec3 base=pigment*albedo*diffuse+vec3(.006,.011,.014)*(.51+ao);
    gl_FragColor=vec4(air(base),1.);
  }`
 }))
 forest.frustumCulled=false;forest.name='Valley · woodland crowns';scene.add(forest)
}
