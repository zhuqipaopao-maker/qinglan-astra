import {immersion,bubbles} from './dive.js'
import {waves} from './ripples.js'
import {camera as walkCamera} from '../film/route.mjs'
import {apothecary} from './apothecary.js'
import {accents} from './accents.js'
import {traces} from './traces.js'
import {extended} from './display.js'
import {audio,sound,silence} from './sound.js'
let hdrScreen=null,mute=false,native=false
import {entry} from './entry.js'
import {hills} from './hills.js'
import {lighting} from './light.js'
import * as T from 'three'
import {sun} from './art.js'
import {build,U} from './materials.js'
import {garden} from './garden.js'
import {details} from './details.js'
const cinema=location.search.includes('cinema')&&location.search.includes('test');if(cinema)native=true
const test=location.search.includes('test'),V=T.Vector3,S=new V(...sun).normalize()
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:test})
const canvas=renderer.domElement;document.body.append(canvas)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
const scene=new T.Scene(),cam=new T.PerspectiveCamera(71,1,.028,350),refCam=cam.clone()
scene.background=new T.Color(0xbde2ff)
const sunLight=new T.DirectionalLight(new T.Color(1,.752,.492),Math.PI*3.8)
sunLight.target.position.set(0,0,-5);sunLight.position.copy(S).multiplyScalar(36).add(sunLight.target.position)
sunLight.castShadow=true;sunLight.shadow.mapSize.set(3072,3072)
Object.assign(sunLight.shadow.camera,{left:-15,right:15,top:13,bottom:-13,near:.1,far:65})
sunLight.shadow.normalBias=.008;sunLight.shadow.bias=-.00015;sunLight.shadow.radius=2
scene.add(sunLight,sunLight.target,new T.HemisphereLight(0xfff8ef,0x798684,.83))
const sky=new T.Mesh(new T.SphereGeometry(290,48,32),new T.ShaderMaterial({side:T.BackSide,uniforms:{sun:{value:S}},vertexShader:`varying vec3 ray;void main(){ray=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 ray;uniform vec3 sun;
float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float skyNoise(vec2 p){float v=0.,w=.51;for(int i=0;i<6;i++){v+=w*nn(p);p=mat2(1.7,-1.27,1.27,1.7)*p+5.;w*=.51;}return v;}
void main(){
vec3 d=normalize(ray);float a=max(dot(d,sun),0.);
vec3 c=mix(vec3(1.25,1.61,1.98),vec3(.081,.29,.675),smoothstep(-.128,.256,d.y));
if(d.y>.015){
 vec2 q=d.xz/(d.y+.04)*1.62;
 float cloud=skyNoise(q);
 float m=smoothstep(.62,.795,cloud)*smoothstep(.015,.13,d.y)*(1.-smoothstep(.22,.65,d.y));
 c=mix(c,vec3(1.94,1.88,1.79)*(.82+.5*cloud),m*.385);}
gl_FragColor=vec4(c+vec3(1.,.75,.41)*(.55*pow(a,9.)+5.*pow(a,320.)+95.*pow(a,9000.)),1.);}`}))
scene.add(sky)
await hills(scene);entry(scene);apothecary(scene);traces(scene);accents(scene)
// Mirror-side key casts a separate static shadow at the scale of the fixtures.
const taskLight=new T.SpotLight(0xffe6c6,2.1,3.8,.87,.82,2)
taskLight.position.set(-.34,2.72,6.42);taskLight.target.position.set(.13,.84,7.035)
taskLight.castShadow=true;taskLight.shadow.mapSize.set(1024,1024)
taskLight.shadow.camera.near=.23;taskLight.shadow.camera.far=3.8
taskLight.shadow.normalBias=.0012;taskLight.shadow.bias=-.000045;taskLight.shadow.radius=3.7
scene.add(taskLight,taskLight.target)
const makeup=new T.PointLight(0xffce97,.26,1.58,2);makeup.position.set(.57,1.64,7.18);scene.add(makeup)

await build(scene);let done;const pending=new Promise(resolve=>done=resolve);T.DefaultLoadingManager.onLoad=done;const trees=garden(scene),props=details(scene);await pending;T.DefaultLoadingManager.onLoad=undefined
const hdr=(w,h)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType})
const mirror=hdr(2,2),main=hdr(2,2)
const plane=new T.Plane(new V(0,1,0),.089)
const cube=new T.WebGLCubeRenderTarget(384,{type:T.HalfFloatType})
const cubeCam=new T.CubeCamera(.1,310,cube);cubeCam.position.set(0,1.4,-6)
renderer.shadowMap.needsUpdate=true;U.passId.value=1;cubeCam.update(renderer,scene)
U.room.value=cube.texture;scene.environment=cube.texture;scene.environmentIntensity=.51
taskLight.shadow.autoUpdate=false
const dressing=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType})
const capture=new T.CubeCamera(.04,160,dressing);capture.position.set(.1,1.25,6.87)
capture.update(renderer,scene)
scene.traverse(o=>{
 if(o.name==='Spa changing room'||o.name.startsWith('Vanity ·')){
  if(o.material?.isMeshStandardMaterial){
   o.material.envMap=dressing.texture
   o.material.envMapIntensity*=o.material.metalness>.35?1.32:.58
   o.material.needsUpdate=true
  }
 }
})
const poolLayer=new T.Scene(),refractTex=hdr(2,2)
const underPlane=new T.Plane(new V(0,-1,0),-.091)
const airCloud=bubbles(scene,U.clock)
const water=new T.Mesh(new T.PlaneGeometry(6,15),new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{...U,lensMatrix:{value:cam.projectionMatrix},behind:{value:refractTex.texture},sun:{value:S}},vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`
varying vec3 wp;uniform float clock;uniform sampler2D mirrorMap;uniform mat4 reflectionPV;uniform mat4 lensMatrix;uniform samplerCube room;uniform vec3 sun;uniform sampler2D behind;
${waves}
void main(){
 vec2 q=wp.xz;float t=clock;float coupling;
 vec2 slope=poolWave(q,t,coupling).xy;
 // Wind-driven chop and much shorter capillary ripples around the pool walls.
 float shore=min(3.-abs(q.x),min(-q.y,q.y+15.));
 vec2 wind=vec2(sin(dot(q,vec2(2.6,.95))-1.55*t),cos(dot(q,vec2(-1.3,1.8))+.96*t));
 slope+=.006*wind;
 float d=length(q-vec2(1.34,-1.34));
 slope+=.009*normalize(q-vec2(1.34,-1.34)+.0001)*sin(56.*d-6.1*t)*exp(-1.96*d);
 slope+=.0036*sin(q.yx*99.+wind*4.+t*vec2(5.,-4.))*(1.-smoothstep(.0,.8,shore));
 vec3 n=normalize(vec3(slope.x,1.,slope.y)),v=normalize(cameraPosition-wp);
 float f=.023+.977*pow(1.-clamp(dot(n,v),0.,1.),5.);
 vec4 pp=reflectionPV*vec4(wp,1.);vec2 uv=pp.xy/pp.w*.5+.5;
 vec3 refl=texture2D(mirrorMap,clamp(uv+vec2(slope.x,slope.y*1.6)*.55,.001,.999)).rgb;
 if(cameraPosition.y<-.09){
   // From the dense medium the upper hemisphere contracts to Snell's window.
   vec3 through=refract(-v,-n,1.333);
   float cosine=clamp(dot(-v,n),0.,1.);
   float disc=1.-1.333*1.333*(1.-cosine*cosine);
   float windowLight=smoothstep(-.012,.025,disc);
   vec3 skyDir=normalize(through+vec3(0.,.0001,0.));
   vec3 upper=textureCube(room,wp+skyDir*(4.1/max(.18,skyDir.y))-vec3(0.,1.4,-6.)).rgb;
   float fres=.021+.979*pow(1.-sqrt(max(0.,disc)),5.);
   vec3 bounce=refl*vec3(.57,.87,.94)+vec3(.006,.026,.031);
   gl_FragColor=vec4(mix(bounce,upper,windowLight*(1.-fres)),1.);
   return;
 }
 float deep=smoothstep(-.4,3.,-wp.z);float a=mix(.11,.59,deep);
 float glint=pow(max(0.,dot(reflect(-v,n),sun)),800.);
 vec2 dim=vec2(textureSize(behind,0));
 vec2 screenUV=gl_FragCoord.xy/dim;
 float edge=clamp(min(3.-abs(q.x),min(-q.y,q.y+15.))*3.,0.,1.);
 vec3 ray=refract(-v,n,1./1.333);
 float bed=min(1.39,max(.09,-q.y*.50));
 float path=bed/max(.3,-ray.y);
 vec3 target=wp+ray*path;
 vec4 refracted=lensMatrix*viewMatrix*vec4(target,1.);
 vec2 hitUV=refracted.xy/max(.001,refracted.w)*.5+.5;
 vec2 shift=hitUV-screenUV;
 float falloff=smoothstep(.00,.09,min(min(screenUV.x,screenUV.y),min(1.-screenUV.x,1.-screenUV.y)));
 vec2 coord=screenUV+edge*falloff*(shift*min(.42,.062/max(.001,length(shift)))+slope*.135);
 vec3 transmitted=texture2D(behind,clamp(coord,.001,.999)).rgb;
 transmitted*=exp(-vec3(.118,.014,.026)*path);
 vec3 body=mix(transmitted*vec3(.74,1.,1.02),vec3(.003,.084,.071),a*.87);
 gl_FragColor=vec4(mix(body,refl,f)+vec3(7.5,5.,2.8)*glint,1.);
}`}))
water.rotation.x=-Math.PI/2;water.position.set(0,-.09,-7.5);poolLayer.add(water)
// Only the vanity reflection camera sees this water layer. Reuse the
// pool normal field and the HDR room capture without a recursive render.
const reflectedPool=new T.Mesh(water.geometry,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{clock:U.clock,room:U.room},
  vertexShader:water.material.vertexShader,
  fragmentShader:`varying vec3 wp; uniform samplerCube room; uniform float clock;
  ${waves}
  void main(){
    float xy;vec2 slope=poolWave(wp.xz,clock,xy).xy;
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 v=normalize(cameraPosition-wp),r=reflect(-v,n);
    float f=.023+.977*pow(1.-clamp(dot(n,v),0.,1.),5.);
    vec3 rgb=textureCube(room,wp+r*(4./max(.11,r.y))-vec3(0.,1.4,-6.)).rgb;
    gl_FragColor=vec4(mix(vec3(.006,.084,.085),rgb,f),.48+.52*f);
  }`}))
reflectedPool.rotation.copy(water.rotation);reflectedPool.position.copy(water.position)
reflectedPool.layers.set(6);scene.add(reflectedPool)
const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
const post=new T.ShaderMaterial({uniforms:{frame:{value:main.texture},px:{value:new T.Vector2()},expv:{value:1},extendedMode:{value:0}},vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
varying vec2 st;uniform vec2 px;uniform sampler2D frame;uniform float expv,extendedMode;
void main(){vec2 p=st-.5;float r=dot(p,p);vec2 q=p*(.974+.052*r)+.5;
vec3 c=texture2D(frame,q).rgb;
float vignette=smoothstep(.15,.55,r);
c.r=mix(c.r,texture2D(frame,q+px*p*1.35).r,vignette);
c.b=mix(c.b,texture2D(frame,q-px*p*1.35).b,vignette);
vec3 bloom=vec3(0.);
for(int i=0;i<12;i++){float k=float(i)+1.;vec2 d=vec2(cos(k*2.4),sin(k*2.4));bloom+=max(texture2D(frame,q+d*px*k*k*.22).rgb-1.6,vec3(0.));}
vec3 veil=vec3(0.);
 for(int i=0;i<6;i++){
   float k=float(i);vec2 dir=vec2(cos(k*2.4),sin(k*2.4));
   veil+=min(vec3(6.),max(vec3(0.),texture2D(frame,q+dir*(.013+.011*k)).rgb-2.2));
 }
 c=(c+.011*bloom+.0026*veil*vec3(1.,.86,.68))*expv*(1.-.718*r);
c=max(c,vec3(0.));c*=c/(c+vec3(.009,.009,.006));
vec3 hdrExcess=max(vec3(0.),c-.86);c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
float grain=${test?'0.':'fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5'};
c=max(vec3(0.),c+.008*grain*sqrt(c));
if(extendedMode>.5)c=(c+3.*hdrExcess/(hdrExcess+4.))*.25;gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`})
screen.add(new T.Mesh(new T.PlaneGeometry(2,2),post))
const atmosphere=lighting(main,sunLight,cam,S,post,screen,ortho)
const setLens=immersion(post,cam,U.clock)
main.samples=4
// Keep the full-resolution targets resident. Movement never reallocates the
// still camera buffers, and native mode bypasses the budget entirely.
const walking={color:hdr(2,2),behind:hdr(2,2),reflection:hdr(2,2)}
walking.color.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType)
let fast=false,frameCost=16,holdMotion=0,lastShadow=-1,slowCount=0
const priorEye=cam.position.clone(),priorView=cam.quaternion.clone()
function resize(){
 const s=Math.min(devicePixelRatio,native?devicePixelRatio:Math.sqrt(2350000/(innerWidth*innerHeight)))
 const w=Math.round(innerWidth*s),h=Math.round(innerHeight*s)
 renderer.setSize(w,h,false);canvas.style.cssText='width:100vw;height:100dvh'
 main.setSize(w,h);refractTex.setSize(w,h);mirror.setSize(Math.round(w*.72),Math.round(h*.72))
 const ratio=Math.min(1,Math.sqrt(435000/(w*h))),mw=Math.round(w*ratio),mh=Math.round(h*ratio)
 walking.color.setSize(mw,mh);walking.behind.setSize(mw,mh)
 walking.reflection.setSize(Math.ceil(mw*.57),Math.ceil(mh*.57))
 cam.aspect=w/h;cam.updateProjectionMatrix();refCam.copy(cam)
}
resize();window.onresize=resize
let tri=0,frames=0
const upperFrame=hdr(2,2)
post.uniforms.upperView={value:upperFrame.texture}
post.uniforms.crossHeight={value:1}
function draw(t,accum=null,phase=0){
 if(!phase){
   const h=cam.position.y+.09
   post.uniforms.crossHeight.value=h
   if(Math.abs(h)<.081&&Math.abs(cam.position.x)<3&&cam.position.z<0&&cam.position.z>-15){
     const y=cam.position.y
     cam.position.y=-.009;draw(t,accum,1)
     cam.position.y=-.171;draw(t,accum,2)
     cam.position.y=y
     return
   }
 }
 cam.updateMatrixWorld()

 U.clock.value=t;props(t);trees(t)
 const color=fast?walking.color:main,behind=fast?walking.behind:refractTex,reflection=fast?walking.reflection:mirror
 post.uniforms.frame.value=color.texture;post.uniforms.px.value.set(1/color.width,1/color.height)
 water.material.uniforms.behind.value=behind.texture
 if(!test&&(t-lastShadow>(fast?.23:.095))){renderer.shadowMap.needsUpdate=true;lastShadow=t}
 const v=cam.getWorldDirection(new V());refCam.position.copy(cam.position);refCam.position.y=-.18-cam.position.y;v.y*=-1;refCam.lookAt(v.clone().add(refCam.position));refCam.updateMatrixWorld()
 U.reflectionPV.value.multiplyMatrices(refCam.projectionMatrix,refCam.matrixWorldInverse)
 airCloud(1,color.height);U.passId.value=1;U.mirrorMap.value=null;water.visible=false;renderer.clippingPlanes=[cam.position.y<-.09?underPlane:plane];renderer.setRenderTarget(reflection);renderer.render(scene,refCam)
 setLens();airCloud(cam.position.y,color.height);U.mirrorMap.value=reflection.texture;U.passId.value=0;water.visible=true;renderer.clippingPlanes=[];renderer.setRenderTarget(color);renderer.render(scene,cam);tri=renderer.info.render.triangles
 if(cam.position.z<3.65||v.z<.62){
   renderer.initRenderTarget(behind);renderer.copyTextureToTexture(color.texture,behind.texture)
   renderer.setRenderTarget(null);renderer.setRenderTarget(color);renderer.autoClear=false;renderer.render(poolLayer,cam);renderer.autoClear=true
 }
 if(phase===1){
   upperFrame.setSize(color.width,color.height);renderer.initRenderTarget(upperFrame)
   renderer.copyTextureToTexture(color.texture,upperFrame.texture);return
 }
 atmosphere(renderer,color,fast);renderer.setRenderTarget(accum);renderer.autoClear=!accum;renderer.render(screen,ortho);renderer.autoClear=true;if(hdrScreen)hdrScreen.show();frames++
}
const start=[2.69,1.52,2.49,.39,-.102],hint=document.querySelector('aside')
function set(c){let [x,y,z,a,b]=c;cam.position.set(x,y,z);cam.rotation.set(b,a,0,'YXZ')}
const stops={leaf:[.29,1.52,1.18,.54,-.055],vanity:[-.31,1.52,6.43,2.94,-.682]}
let holdEnd=false
let touring=!test&&location.hash==='#walk',tourOrigin=null
function tour(active){holdEnd=false;touring=active;tourOrigin=null;keys={};step=0;stick.x=stick.y=0;hint.style.opacity=0}
const arrival=stops[location.hash.slice(1)]||start
set(arrival)
window.shot=(c,gi=1)=>{set(c||start);cam.fov=c?.[5]||71;cam.updateProjectionMatrix();refCam.copy(cam);U.bounce.value=gi;draw(1.3);return canvas.toDataURL()}
window.stats=()=>({tri,frames,fast,touring,fov:cam.fov,cam:cam.position.toArray()})
let keys={},a=arrival[3],b=arrival[4],drag=false,step=0,last=0,dist=0
window.addEventListener('hashchange',()=>{tour(location.hash==='#walk');const dest=stops[location.hash.slice(1)]||start;set(dest);a=dest[3];b=dest[4];step=0;dist=0})
function look(dx,dy){if(touring)return;if(dx||dy)holdEnd=false;a-=dx*.0023*cam.fov/71;b=T.MathUtils.clamp(b-dy*.0023*cam.fov/71,-1.546,1.51)}
let msgTimer
function message(msg){clearTimeout(msgTimer);hint.textContent=msg;hint.style.opacity=1;msgTimer=setTimeout(()=>hint.style.opacity=0,3500)}
async function toggleHDR(){
 if(hdrScreen){hdrScreen.close();hdrScreen=null;post.uniforms.extendedMode.value=0;message('标准显示');return}
 try{hdrScreen=await extended(canvas,post);post.uniforms.extendedMode.value=1;message(matchMedia('(dynamic-range: high)').matches?'HDR · 扩展亮度':'已启用扩展输出，当前屏幕未报告 HDR')}
 catch(e){message('已保留标准显示 · '+e.message)}}
window.onkeydown=e=>{
 if(e.code==='KeyP'){if(!e.repeat)tour(!touring);return}
 if((touring||holdEnd)&&['KeyC','KeyZ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyS','KeyA','KeyD','KeyR','Escape'].includes(e.code))tour(false)
 keys[e.code]=1;hint.style.opacity=0;if(e.code==='KeyR'){set(start);a=start[3];b=start[4]}if(e.repeat)return
if(e.code==='KeyG'){U.bounce.value=1-U.bounce.value;message(U.bounce.value?'间接光已开启':'仅直射光和天光')}
if(e.code==='KeyH')toggleHDR()
if(e.code==='KeyM'){mute=!mute;silence(mute);message(mute?'已静音':'环境声已开启')}
if(e.code==='KeyN'){native=!native;resize();message((native?'原生':'自动')+' · '+canvas.width+' × '+canvas.height)}}
window.onkeyup=e=>keys[e.code]=0;window.onblur=()=>{keys={};drag=false;stick.x=stick.y=0}
const stick={x:0,y:0},touches=new Map()
function touchdown(e){touches.set(e.pointerId,{x:e.clientX,y:e.clientY,move:e.clientX<innerWidth*.45})}
function touchend(e){if(touches.get(e.pointerId)?.move)stick.x=stick.y=0;touches.delete(e.pointerId);drag=false}
canvas.onpointercancel=touchend
canvas.onpointerdown=e=>{if(!mute)audio();drag=true;hint.style.opacity=0;canvas.setPointerCapture(e.pointerId);if(e.pointerType==='touch')touchdown(e);if(e.pointerType==='mouse')canvas.requestPointerLock?.()?.catch(()=>{})}
canvas.onpointerup=touchend
window.onpointermove=e=>{const point=touches.get(e.pointerId)
if(point){let dx=e.clientX-point.x,dy=e.clientY-point.y
 if(point.move){holdEnd=false;stick.x=T.MathUtils.clamp(dx/57,-1,1);stick.y=T.MathUtils.clamp(dy/57,-1,1)}
 else{look(dx*2,dy*2);point.x=e.clientX;point.y=e.clientY}return}
if(document.pointerLockElement||drag)look(e.movementX,e.movementY)}
function valid(x,z){
 if(z>6.49&&x> -1.16)return false
 if(z>6.33&&x< -4.18)return false
 if(x< -4.64||x>5.32||z>7.23||z< -17.7)return false
 if(z>2.58&&z<3.68&&(x< -1.02||x>.78))return false
 if(x< -4.45&&z< -11.65||x< -4.17&&z< -9.43&&z> -11.6)return false
 if(x>3.78&&z< -2.72&&z> -5.86||x> -1.39&&x<.19&&z>.02&&z<1.32)return false
 if(z< -16.13&&Math.abs(x)>2.7||z>6.36&&x<-.93&&x> -4.2)return false
 if(Math.abs(x-1.35)<.19&&z> -1.8&&z<.66||Math.abs(x+3)<.38&&Math.abs(z+5)<.59)return false
 return true}
function tick(ms){
 const elapsed=ms-last
 if(last&&elapsed>0&&elapsed<220&&!fast){
   frameCost+=.22*(elapsed-frameCost)
   slowCount=frameCost>29?Math.min(10,slowCount+1):Math.max(0,slowCount-1)
 }
 let dt=Math.min(.08,elapsed/1000);last=ms
 if(touring){
  if(tourOrigin===null){tourOrigin=ms;hint.style.opacity=0}
  const time=Math.min(33,(ms-tourOrigin)/1000),c=walkCamera(time)
  set(c);a=c[3];b=c[4];cam.rotation.z=c[6];cam.fov=c[5];cam.updateProjectionMatrix();refCam.copy(cam)
  post.uniforms.expv.value=c[7];fast=!native&&slowCount>=3
  dist=c[8];sound(cam.position,a,dist,cam.position.z<0,mute);draw(1.3+time-5)
  if(time===33){touring=false;holdEnd=true}
  requestAnimationFrame(tick);return
 }
 if(holdEnd){draw(1.3+(ms-tourOrigin)/1000-5);requestAnimationFrame(tick);return}
 const lens=keys.KeyZ?36:71
 if(Math.abs(cam.fov-lens)>.001){
  cam.fov=T.MathUtils.lerp(cam.fov,lens,1-Math.exp(-dt*15));cam.updateProjectionMatrix()
  refCam.copy(cam)
 }
 let x=stick.x+(keys.KeyD||0)-(keys.KeyA||0),z=stick.y+(keys.KeyS||0)-(keys.KeyW||0)
 a+=dt*1.55*((keys.ArrowLeft||0)-(keys.ArrowRight||0));b=T.MathUtils.clamp(b+dt*((keys.ArrowUp||0)-(keys.ArrowDown||0)),-1.546,1.51)
 let p=cam.position,s=dt*(keys.ShiftLeft?3.9:1.75)/Math.max(1,Math.hypot(x,z)),dx=s*(Math.cos(a)*x+Math.sin(a)*z),dz=s*(Math.cos(a)*z-Math.sin(a)*x)
 let old=p.clone();if(valid(p.x+dx,p.z))p.x+=dx;if(valid(p.x,p.z+dz))p.z+=dz
 let moved=old.distanceTo(p);dist+=moved;step+=(Number(moved>.0001)-step)*dt*9
 let h=Math.abs(p.x)<3&&p.z<0&&p.z> -15?Math.min(1.05,.18*Math.ceil(-p.z/.36),.12+Math.max(0,3.-Math.abs(p.x))*1.65,.12+(p.z+15.)*1.65):0
 p.y+=(1.52-h-(keys.KeyC?(h>.85?1.13:.49):0)+.023*Math.sin(dist*10)*step-p.y)*(1-Math.exp(-dt*12))
 cam.rotation.set(b+.0035*Math.sin(dist*10)*step,a,.009*Math.sin(dist*5)*step,'YXZ')
 sound(p,a,dist,h>0,mute)
 let target=1.07-.17*Math.max(0,Math.cos(a))*Math.max(0,Math.cos(b))+.27*T.MathUtils.smoothstep(p.z,2.4,5.6)
 post.uniforms.expv.value+=(target-post.uniforms.expv.value)*(1-Math.exp(-dt*(target<post.uniforms.expv.value?4:1.55)))
 if(priorEye.distanceToSquared(cam.position)>.000002||1-Math.abs(priorView.dot(cam.quaternion))>.00000065)holdMotion=ms+230
 priorEye.copy(cam.position);priorView.copy(cam.quaternion)
 fast=!native&&holdMotion>ms&&(slowCount>=3||fast)
 draw(ms*.001);requestAnimationFrame(tick)}
// Offline frame clock. Integrate samples in linear space before the film curve.
if(cinema){
 const accum=hdr(2,2)
 const resolve=new T.ShaderMaterial({uniforms:{inputFrame:{value:accum.texture},px:{value:post.uniforms.px.value},frameNumber:{value:0}},vertexShader:post.vertexShader,fragmentShader:`
 uniform sampler2D inputFrame;uniform vec2 px;uniform float frameNumber;varying vec2 st;
 void main(){
  vec3 c=texture2D(inputFrame,st).rgb;
  vec3 base=max(c,vec3(0.));c=base*base/(base+vec3(.009,.009,.006));
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  c=pow(c,vec3(.4545));
  float g=fract(52.982*fract(dot(gl_FragCoord.xy+frameNumber*vec2(23.,71.),vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(clamp(c+g*.009,0.,1.),1.);
 }`})
 const quad=screen.children[0]
 post.uniforms.weight={value:1}
 post.fragmentShader='uniform float weight;\n'+post.fragmentShader.slice(0,post.fragmentShader.indexOf('c=max(c,vec3(0.))'))+'gl_FragColor=vec4(c*weight,1.);}'
 post.transparent=true;post.blending=T.AdditiveBlending;post.depthWrite=false;post.depthTest=false;post.needsUpdate=true
 window.cinema={scene,sky,T,async frame(points,url,name,hdr){
  accum.setSize(main.width,main.height);renderer.setRenderTarget(accum);renderer.clear()
  post.uniforms.weight.value=1/points.length
  for(let i=0;i<points.length;i++){
   const [t,c]=points[i];set(c);cam.rotation.z=c[6];cam.fov=c[5];cam.updateProjectionMatrix()
   // Subpixel integration with a centred, rotated sample pattern.
   if(points.length>1){
    const dx=(i+.5)/points.length-.5,dy=((i*3)%points.length+.5)/points.length-.5
    cam.projectionMatrix.elements[8]+=2*dx/main.width
    cam.projectionMatrix.elements[9]+=2*dy/main.height
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   }
   refCam.copy(cam)
   post.uniforms.expv.value=c[7];renderer.shadowMap.needsUpdate=i===0
   draw(t,accum)
  }
  resolve.uniforms.frameNumber.value=Math.floor(points[0][0]*30)
  quad.material=resolve;renderer.setRenderTarget(null);renderer.render(screen,ortho);quad.material=post
  if(url){
    let blob
    if(hdr){
      const raw=new Uint16Array(accum.width*accum.height*4)
      renderer.readRenderTargetPixels(accum,0,0,accum.width,accum.height,raw)
      blob=new Blob([raw])
    }else blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'))
    const res=await fetch(url+name,{method:'POST',body:new Blob([blob])})
    if(!res.ok)throw Error('frame transfer failed')
    return blob.size
  }
  return canvas.toDataURL('image/jpeg',.987)
 }}
}
draw(1.3);window.ready=true;hint.textContent=matchMedia('(pointer:coarse)').matches?'左侧滑动行走　·　右侧滑动环顾':'点击进入　·　WASD 行走　·　鼠标环顾　·　Z 细看　·　C 蹲下　·　P 重走样片';if(test)hint.hidden=true;else requestAnimationFrame(tick)
