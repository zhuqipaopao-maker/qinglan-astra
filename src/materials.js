import {waves} from './ripples.js'
import * as T from 'three'
import {boxes,sun} from './art.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const U={room:{value:null},clock:{value:0},mirrorMap:{value:null},passId:{value:0},reflectionPV:{value:new T.Matrix4()},giTex:{value:null},bounce:{value:1}}
const noise=`
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float sno(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}

${waves}
`
export async function build(scene){
const loader=new T.TextureLoader(), maps=await Promise.all(['crete','stone','oak','glaze'].map(i=>loader.loadAsync('assets/'+i+'.jpg')))
for(let m of maps){m.wrapS=m.wrapT=T.RepeatWrapping;m.colorSpace=T.SRGBColorSpace;m.anisotropy=8}
let atlas
try{atlas=await (await fetch('assets/gi.json')).json();let bytes=new Uint8Array(await(await fetch('assets/gi.bin')).arrayBuffer());let tex=new T.DataTexture(bytes,2048,bytes.length/8192);tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;U.giTex.value=tex}catch(e){console.warn('bake pending')}
let sets=[[],[],[],[],[]]
for(let [i,[x,y,z,w,h,d,r,g,b,k]] of boxes.entries()){
 let geo=new T.BoxGeometry(w,h,d).translate(x,y,z),uv=geo.attributes.uv,attr=uv.clone()
 // Retain the deck outline and the baked coordinates, but recess the
 // buried slab behind the ceramic liner. No two wet faces share a plane.
 if(k===1 && y===-.15 && (d===15||z===-16.5||z===1.5)){
   const v=geo.attributes.position
   for(let j=0;j<v.count;j++){
     if(v.getY(j)>-.2)continue
     if(d===15&&Math.abs(v.getX(j))<3.01)v.setX(j,Math.sign(x)*3.14)
     if(z===-16.5&&v.getZ(j)>-15.01)v.setZ(j,-15.14)
     if(z===1.5&&v.getZ(j)<.01)v.setZ(j,-.006)
   }
 }
 if(k===1 && y===-.043){
   const v=geo.attributes.position
   for(let j=0;j<v.count;j++)if(v.getY(j)<-.07)v.setY(j,-.08)
 }
 for(let j=0;j<24;j++){
 const [u,v,du,dv]=atlas?.[i]?.[j>>2]||[0,0,1,1]
 attr.setXY(j,u+du*uv.getX(j),v+dv*uv.getY(j))
 }
 geo.setAttribute('baked',attr);sets[k].push(geo)
}
function finish(k){
let m=new T.MeshStandardMaterial({map:maps[Math.min(k,3)],roughness:.65,color:[0xfffefa,0xf5ebd9,0xcac5b9,0xafcdc5,0x8dbac4][k]})
m.customProgramCacheKey=()=> 'pool'+k
m.onBeforeCompile=s=>{
Object.assign(s.uniforms,U)
s.vertexShader='varying vec3 place;attribute vec2 baked;varying vec2 luv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplace=position;luv=baked;')
s.fragmentShader='varying vec3 place;varying vec2 luv;uniform samplerCube room;uniform sampler2D giTex,mirrorMap;uniform mat4 reflectionPV;uniform float clock,bounce,passId;\n'+noise+s.fragmentShader.replace('#include <map_fragment>',`
vec3 p=place;vec3 wn=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
vec2 q=wn.y>.6?p.xz:(wn.x>.6?p.zy:p.xy);
vec2 dims=vec2(${['2.4,.48','.90,.60','2.,.15','.155,.155','.10,.10'][k]});
${k===2?`bool vertical=wn.y<.5;
q=vertical?q.yx:p.zx;
dims=vec2(4.,.128);`:''}
vec2 cell=q/dims;vec2 edge=(.5-abs(fract(cell)-.5))*dims;
float dist=min(edge.x,edge.y); float aa=max(fwidth(dist),.0004);
float grout=1.-smoothstep(.0008-aa,.0025+aa,dist);
float seed=hash(floor(cell));
vec2 st=q*vec2(${['.32,.42','.57,.57','.42,.86','.54,.54','.75,.75'][k]});
vec2 off=vec2(seed,hash(floor(cell)+31.));
vec2 grainUV=st+off*.65;
vec3 albedo=textureGrad(map,grainUV,dFdx(st),dFdy(st)).rgb;
${k===0?`albedo=mix(albedo,vec3(.42,.396,.359),.265);`:''}
float pores=sno(q*367.);
float mineral=dot(albedo,vec3(.22,.68,.10));
float fine=sno(q*119.);float wet=0.;
float bump=.0013*(mineral+.044*fine+.021*pores);
diffuseColor.rgb*=albedo*(.855+.235*seed);
${k===0?`diffuseColor.rgb*=1.-.4*grout;
float forming=1.-smoothstep(.00035,.0015+fwidth(q.y),abs(fract(q.y/.16)-.5)*.16);
diffuseColor.rgb*=1.-.19*forming;
bump+=.0015*mineral-.00055*forming;
float hole=length((fract(q/vec2(1.2,.96)+.5)-.5)*vec2(1.2,.96));diffuseColor.rgb*=.32+.68*smoothstep(.010,.018,hole);
bump-=.004*(1.-smoothstep(.008,.017,hole));
if(p.x< -4.7)diffuseColor.rgb*=1.-.21*smoothstep(.5,.8,sno(vec2(q.x*10.,q.y*.5))); `:''}
${k===1?`wet=smoothstep(.38,.57,.45*sno(q*2.1)+.26*sno(q*7.)+.12*sno(q*24.)+.17*fine+.12*(1.-smoothstep(.0,1.3,abs(p.x)-3.)));
wet*=1.-smoothstep(2.79,3.52,p.z);
diffuseColor.rgb*=1.-.49*wet;diffuseColor.rgb*=1.-grout*.57;bump*=1.-.89*wet;
float aoEdge=min(abs(p.z+18.),min(abs(p.x-5.65),abs(p.x+5.)));
float shore=min(min(abs(abs(p.x)-3.),abs(p.z)),abs(p.z+15.));
float salt=exp(-shore*18.)*(.25+.75*sno(q*25.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.49,.38),salt*.31);
float edgeBand=1.-smoothstep(.002,.006+aa,dist);
bump-=.001*edgeBand;
float aoChair=length(max(abs(p.xz-vec2(4.69,-4.53))-vec2(.39,.8),0.));
float aoPlant=length(max(abs(p.xz-vec2(-.6,.65))-vec2(.58,.42),0.));
wet*=smoothstep(.015,.13,aoEdge);diffuseColor.rgb*=(1.-.62*exp(-aoEdge*7.))*(1.-.61*exp(-aoChair*6.))*(1.-.68*exp(-aoPlant*16.));
diffuseColor.rgb*=1.-.55*exp(-length(p.xz-vec2(5.04,-3.12))*4.);`:''}
${k>=3?`float drip=smoothstep(.57,.86,sno(vec2(q.x*24.,q.y*.77)))*smoothstep(1.05,1.71,p.y)*step(p.z,-0.1)*step(-3.13,p.z);
diffuseColor.rgb*=1.-.33*drip;
float chip=step(.976,seed)*step(abs(p.y+.12),.11)*step(.45,sno(q*39.));
float rust=(1.-smoothstep(.012,.065,min(abs(p.z+7.),abs(p.z+9.))))*smoothstep(.1,1.,p.y)*(1.-smoothstep(1.,1.16,p.y))*step(p.x,-4.9);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.11,.036),rust*.55);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.225,.19),max(grout*.79,chip));float lip=1.-smoothstep(.0012,.008+aa,dist);
bump=.00028*mineral-.0014*lip+.00094*sno(q*9.)-.004*chip;
diffuseColor.rgb*=1.-.15*exp(-abs(p.y+.115)*72.);
`:''}
bump-=.0014*grout;
${k===2?`diffuseColor.rgb*=vec3(1.,1.15,1.08);bump=.00046*mineral;diffuseColor.rgb*=vec3(.69,1.04,1.21);`:''}`)
.replace('#include <roughnessmap_fragment>',`float roughnessFactor=${['.72','.55-.465*wet','.43','.19','.26'][k]}+.18*grout+.048*fine;`)
.replace('#include <normal_fragment_maps>',`
vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
vec3 rx=cross(dy,normal),ry=cross(normal,dx);float det=dot(dx,rx);
normal=normalize(normal-sign(det)*(rx*dFdx(bump)+ry*dFdy(bump))/max(.0000001,abs(det)));`)
.replace('#include <opaque_fragment>',`
${atlas&&k!==2?`vec4 bakedLight=texture2D(giTex,luv);
outgoingLight-=reflectedLight.indirectDiffuse;
outgoingLight+=diffuseColor.rgb*mix(vec3(.46,.62,.82)*bakedLight.a,bakedLight.rgb*2.,bounce);`:''}
${k===3?`if(passId<.5 && p.x< -4.95 && wn.x>.9){
  vec3 eye=normalize(cameraPosition-p);
  vec3 worldN=inverseTransformDirection(normal,viewMatrix);
  vec3 ray=reflect(-eye,worldN);
  vec3 boxHit=max((vec3(-5.,0.,-15.9)-p)/ray,(vec3(5.65,4.,3.)-p)/ray);
  vec3 hit=p+ray*min(boxHit.x,min(boxHit.y,boxHit.z));
  vec3 reflected=textureCube(room,hit-vec3(0.,1.4,-6.)).rgb;
  float glossy=.048+.53*pow(1.-clamp(dot(eye,worldN),0.,1.),4.);
  outgoingLight=mix(outgoingLight,reflected,glossy*(1.-grout)*(.86+.14*seed));}`:''}
${k===1?`if(passId<.5&&p.y>-.005&&wn.y>.8){
vec4 pr=reflectionPV*vec4(p.x,-.09,p.z,1.);
vec2 co=pr.xy/pr.w*.5+.5;float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),5.);
vec3 refl=texture2D(mirrorMap,clamp(co+(vec2(fine,sno(q*27.))-.5)*.009,.001,.999)).rgb;
outgoingLight=mix(outgoingLight,refl,(.113+.69*fr)*wet*(1.-grout));
outgoingLight*=.09+.91*smoothstep(.023,.096,aoEdge);
outgoingLight*=1.-.91*(1.-smoothstep(.0,.059,abs(p.z-3.32)))*step(1.13,abs(p.x+.12));
outgoingLight*=1.-.91*smoothstep(7.43,7.63,p.z);}`:''}
if(wn.y<.1&&p.y>=0.&&p.y<.24)outgoingLight*=.32+.68*smoothstep(.055,.185,p.y);
if(wn.x>.98&&p.x< -4.93&&p.y<.14)outgoingLight*=smoothstep(.064,.142,p.y);
if(p.x>5.63 && wn.x>.99){
 float dz=min(abs(p.z+2.75),min(abs(p.z+6.23),abs(p.z+13.65)));
 float dh=max(0.,abs(p.y-1.76)-.17);
 outgoingLight+=vec3(.39,.19,.076)*exp(-6.3*length(vec2(dz,dh)));
}
if((p.y<-.06&&abs(p.x)<3.02&&p.z<0.&&p.z> -15.1)|| (p.x< -4.95 &&p.y<1.6&&wn.x>.98&&p.y>.09)){
float c=caustic(p.xz+p.y*vec2(.535,.427),clock);
if(cameraPosition.y<-.01&&p.y<-.06){
 vec2 floorUV=p.xz+p.y*vec2(.55,.41);
 float x=sin(7.*floorUV.x+2.6*floorUV.y+clock*1.7)+sin(9.1*floorUV.y-1.6*floorUV.x-clock*1.21);
 float net=pow(max(0.,1.-abs(x+.37*sin(13.*floorUV.x+clock))),6.);
 float lit=.14+.86*smoothstep(.03,.34,length(reflectedLight.directDiffuse));
 outgoingLight*=vec3(1.,1.24,1.34)*(.86+.26*lit);
 outgoingLight+=vec3(.17,.53,.42)*lit*(.31*net+.62*c);
}
outgoingLight+=vec3(.35,.68,.48)*c*(p.y<0.?(.08+length(reflectedLight.directDiffuse)*1.08):.056*max(0.,1.6-p.y));}
#include <opaque_fragment>`)
}
return m}
function add(geo,m){let mesh=new T.Mesh(geo,m);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)}
for(let k of [0,1,3,4])add(mergeGeometries(sets[k]),finish(k))
let wood=[],metal=[]
const rail=(a,x,y,z,w,h,d)=>a.push(new T.BoxGeometry(w,h,d).translate(x,y,z))
for(let i=0;i<43;i++)rail(wood,.36+i*.126,3.985,-6.4,.105,.08,18.99)
for(let i=0;i<31;i++)rail(wood,5.72,2.22,-6.91-.183*i,.067,2.12,.052)
for(let i=0;i<20;i++)rail(wood,-4.82,1.62,-11.99-.18*i,.19,3.24,.088)
for(let i=0;i<23;i++)rail(wood,-5.27+i*.182,1.49,7.53,.094,2.98,.14)
for(let i=0;i<21;i++)rail(wood,1.32+i*.205,1.5,3.37,.108,3,.12)
for(let i=0;i<5;i++)rail(wood,-2.46,.44,6.6+i*.09,3,.07,.08)
for(let x of [-3.6,-1.32])rail(wood,x,.21,6.78,.11,.42,.42)
for(let i=0;i<3;i++)rail(metal,3.24+i*.024,.002,-7.5,.015,.004,14.95)
for(let i=0;i<7;i++)rail(wood,5.55,1.51,3.55+i*.62,.17,3.02,.12)
const skirt=[]
for(const side of [-1,1])rail(skirt,side<0?-4.987:5.637,.038,-6.32,.036,.083,18.48)
rail(skirt,0,.033,7.603,11.3,.07,.08)
rail(skirt,-3.15,.036,2.978,3.8,.074,.052)
rail(skirt,3.325,.036,2.978,4.63,.074,.052)
add(mergeGeometries(skirt),new T.MeshStandardMaterial({color:0x534c3e,roughness:.48,metalness:.37}))
add(mergeGeometries(wood),finish(2));add(mergeGeometries(metal),new T.MeshStandardMaterial({color:0x282620,metalness:.6}))
}
