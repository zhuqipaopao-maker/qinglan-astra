import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U } from './materials.js';
import {contactFinish,shadowPatch,loadFabrics} from './details.js';

// A recessed changing area on the dry side of the threshold.
export function entry(scene) {
  const finishes=new Map(),pi=Math.PI;
  const mat=(color,roughness=.55,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const lamp=mat(0x291e13,.6,0,{emissive:new T.Color(3.9,1.98,.73)}),
    brass=mat(0xc29d65,.29,.69),black=mat(0x201c17,.48,.34),cork=mat(0x945925),
    cloth=mat(0xffefd7,.98),grey=mat(0xaca78b,.92),porcelain=mat(0xfaf2dd,.22),
    amber=mat(0x8e421c,.23),stone=mat(0xf5ebd8,.45),dark=mat(0x463125);
  const wood=[0xfff9ed,0xe5e2e0,0xf5f3f0,0xded7cd].map(c=>mat(c,.51));
  const contact=contactFinish();
  const patch=(x,y,z,w,d,a)=>put(shadowPatch(w,d,a),contact,x,y,z,-pi/2);

  const faucet=mat(0xe4c99c,.18,.91), satin=mat(0xab8358,.32,.76), silk=mat(0xefe9dd,.27);
  const wound=mat(0xfff9f0,.98,0,{side:T.DoubleSide,vertexColors:true});
  const bowl=mat(0xf8f5e9,.165,0,{vertexColors:true});
  const soap=mat(0xb4bc90,.55,0,{vertexColors:true});
  const sinkMetal=mat(0xd5be99,.22,.93);
  faucet.envMapIntensity=1.21; sinkMetal.envMapIntensity=1.13;
  brass.envMapIntensity=1.54;
  amber.envMapIntensity=1.32;
  porcelain.envMapIntensity=.74;
  if(typeof document!=='undefined'){

    const {grain,cloth:terry}=loadFabrics();
    wood.forEach(m=>{m.map=m.bumpMap=grain;m.bumpScale=.0006;m.color.multiply(new T.Color(.75,1.34,2.13));});stone.map=new T.TextureLoader().load('./assets/stone.jpg');
    stone.map.wrapS=stone.map.wrapT=T.RepeatWrapping;
    stone.map.anisotropy=8;stone.map.colorSpace=T.SRGBColorSpace;
    stone.roughness=.365;
    stone.bumpMap=stone.map;stone.bumpScale=.00033;
    for(const m of [cloth,grey,wound]){m.map=m.bumpMap=terry;m.bumpScale=.00235;}
    wound.color.setRGB(1.13,1.12,1.13);
    const pile=terry.clone();pile.repeat.set(1.23,1.22);pile.needsUpdate=true;
    wound.map=wound.bumpMap=pile;
    cloth.color.setRGB(1.16,1.12,1.02);
    // Warm radial spill from the mirror across the basin, fixtures, and wall side of the slab.
    for(const m of [stone,brass,porcelain,cloth,grey,amber,wound,bowl,soap,silk,faucet,sinkMetal,satin]){
      m.customProgramCacheKey=()=>m===stone?'counter-v3':m===wound||m===cloth||m===grey?'terry-v3':m===bowl?'glaze-v3':'entry-v3';
      m.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 fixtureXYZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfixtureXYZ=position;');
        shader.fragmentShader='varying vec3 fixtureXYZ;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 q=fixtureXYZ-vec3(.167,1.791,7.387);
          float lampD=length(vec2(length(q.xy)-.65,q.z));
          float warmth=.16/(.11+lampD*lampD);
          vec3 nW=inverseTransformDirection(normal,viewMatrix);
          float incident=max(.04,dot(nW,normalize(vec3(-.25*q.x,.35,-q.z))));
          outgoingLight+=(diffuseColor.rgb*.36+.018)*vec3(1.,.607,.26)*warmth*incident;
          ${m===stone?`
          // Occlusion from the actual solid profiles and backsplash rather than one shadow disk.
          vec2 co=fixtureXYZ.xz;
          if(nW.y>.7 && abs(fixtureXYZ.y-.852)<.003){
            vec2 qB=co-vec2(.167,7.027);
            float aoB=exp(-max(0.,length(qB)-.113)*21.);
            float aoR=0.;
            for(int j=0;j<2;j++){
              vec2 v=co-vec2(.887+float(j)*.164,7.107+.012*float(j));
              float e=max(0.,abs(v.y)-.122);
              aoR+=exp(-v.x*v.x*250.-e*e*590.)*.71;
            }
            vec2 qS=co-vec2(.641,7.009);
            float aoD=exp(-max(0.,length(qS*vec2(.73,1.))-.041)*73.);
            float aoW=exp(-max(0.,7.414-co.y)*39.);
            vec2 trayGap=max(abs(co-vec2(-.536,7.075))-vec2(.215,.109),vec2(0.));
            outgoingLight*=1.-.72*exp(-length(trayGap)*104.);
            // Residual darkening of the honed stone beneath wet hands.
            vec2 hand=(co-vec2(.455,7.032))*vec2(10.,15.);
            float mottled=sin(co.x*85.+sin(co.y*49.))*sin(co.y*101.+sin(co.x*87.));
            outgoingLight*=1.-.21*exp(-dot(hand,hand))*(.79+.21*mottled);
            float aoT=exp(-max(0.,length(co-vec2(.245,7.307))-.031)*74.);
            float aoH=exp(-max(0.,length(co-vec2(.391,7.26))-.023)*74.);
            outgoingLight*=clamp((1.-.84*aoB)*(1.-aoR)*(1.-.67*aoD)*(1.-.43*aoW)*(1.-.76*aoT)*(1.-.7*aoH),.043,1.);
          }`:''}
          ${m===wound||m===cloth||m===grey?`
          // Fine terry pile, expressed in world units so it remains stable when moving.
          vec3 coord=fixtureXYZ*1040.;
          float rate=max(length(dFdx(coord)),length(dFdy(coord)));
          vec3 g=fract(floor(coord)*vec3(.1031,.1137,.0983));
          g+=dot(g,g.zxy+31.71);
          float fibre=fract((g.x+g.y)*g.z);
          float fuzz=1.-smoothstep(.72,3.8,rate);
          outgoingLight*=1.+fuzz*(fibre-.5)*.49;
          outgoingLight+=diffuseColor.rgb*.047*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          `:''}
          ${m===bowl?`
          // Interior of the vessel loses sky visibility toward the drain.
          float rr=length(fixtureXYZ.xz-vec2(.167,7.027));
          outgoingLight*=mix(.52,1.,smoothstep(.026,.079,rr));
          `:''}
          #include <opaque_fragment>`);
      };
    }
  }
  function lathe(m,x,y,z,points,n=64){
    const g=new T.LatheGeometry(points.map(p=>new T.Vector2(p[0],p[1])),n);
    if(m.vertexColors){
      const c=[];
      for(let i=0;i<g.attributes.position.count;i++){
        const a=points[i%points.length][2]??1;c.push(a,a,a);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    }
    put(g,m,x,y,z);
  }
  function put(g,m,x,y,z,rx=0,ry=0,rz=0){
    if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
    if(wood.includes(m)||m===stone){
      const {uv,position:p}=g.attributes;
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
        if(m===stone)uv.setXY(i,(a+x)*.54,(b+c+z)*.55);
        else uv.setXY(i,b*.68+c*.64+.7*Math.sin(x*11+y),a*.82+c*.67+.57*Math.cos(x*3+y*6));
      }
    }
    g.translate(x,y,z);
    if(!finishes.has(m))finishes.set(m,[]);
    finishes.get(m).push(g.index?g.toNonIndexed():g);
  }
  function slab(m,x,y,z,w,h,d,r=.004){
    put(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  }
  function drum(m,x,y,z,r,h,rx=0,rz=0,n=32){
    put(new T.CylinderGeometry(r,r,h,n),m,x,y,z,rx,0,rz);
  }
  function pipe(m,pts,r,t=24){
    put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a))),t,r,10),m,0,0,0);
  }
  function rim(m,x,y,z,r,w){
    put(new T.TorusGeometry(r,w,8,64),m,x,y,z);
  }
  // Diffuse falloff behind the floating mirror and along the under-cabinet reveal.
  function glow(x,y,z,w,h,mode){
    const material=new T.ShaderMaterial({
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){vec2 q=abs(2.*v-1.);float g='+
        (mode===0?'exp(-max(0.,length(q)-.598)*13.)*(1.-smoothstep(.88,1.,length(q)))':
        'exp(-q.y*5.)*(1.-smoothstep(.76,1.,q.x))*(1.-smoothstep(.7,1.,q.y))')+
        ';gl_FragColor=vec4(vec3(.86,.382,.098)*g,1.);}'});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);
    mesh.position.set(x,y,z); if(mode===2)mesh.rotation.x=-pi/2;
    mesh.name='Warm reflected light'; scene.add(mesh);
  }
  // Joinery, finger pulls and small flush brass number plates.
  slab(wood[3],3.41,1.31,7.248,3.768,2.29,.48,.003);
  slab(black,3.41,1.31,7.006,3.75,2.28,.012,.002);
  slab(wood[0],1.529,1.326,7.218,.023,2.302,.537,.005);
  slab(wood[3],3.41,.09,7.27,3.64,.18,.39);
  slab(wood[0],3.41,2.487,7.199,3.778,.075,.59);
  slab(lamp,3.41,.161,7.055,3.66,.018,.02);
  slab(lamp,3.41,2.535,7.28,3.71,.018,.025);
  glow(3.41,.005,7.019,3.67,.66,2);
  glow(3.41,2.549,7.494,3.76,.86,1);
  const labels=[];
  for(let i=0;i<8;i++)for(let row=0;row<2;row++){
    const x=1.765+i*.47,y=.739+row*1.14;
    slab(wood[(i*3+row*2)%4],x,y,6.99,.461,1.13,.052,.006);
    const hx=x-.159,hy=y+(row?-.293:.293);
    slab(black,hx,hy,6.959,.044,.183,.013,.004);
    slab(brass,hx,hy,6.933,.012,.162,.014,.004);
    for(const s of [-1,1])slab(brass,hx,hy+s*.069,6.944,.012,.012,.032,.002);
    drum(brass,x+.14,y+.424,6.958,.043,.012,pi/2);
    labels.push([x+.14,y+.424,i+1+(1-row)*8]);
  }
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=64;
    const ctx=canvas.getContext('2d');ctx.font='500 33px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#241a0e';
    const tag=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,side:T.DoubleSide});
    for(const [x,y,n] of labels){
      ctx.fillText(String(n).padStart(2,'0'),(n-.5)*64,33);
      const g=new T.PlaneGeometry(.069,.069),uv=g.attributes.uv;
      for(let i=0;i<4;i++)uv.setX(i,(n-1+uv.getX(i))/16);
      put(g,tag,x,y,6.950,0,pi);
    }
  }
  // Vanity; a true reflected view down the axis through the doorway.
  const cx=.167;
  slab(stone,cx,.809,7.11,2.46,.086,.746,.009);
  slab(dark,cx,.744,7.146,2.32,.052,.636,.005);
  slab(stone,cx,.897,7.45,2.456,.09,.068,.005);
  patch(cx,.8529,7.027,.69,.66,.85);
  patch(cx,.8532,7.027,.439,.418,.65);
  patch(.971,.8529,7.11,.565,.571,.73);
  patch(-.527,.8529,7.094,.754,.432,.87);
  patch(-3.37,.476,6.795,1.06,.676,.68);
  slab(wood[3],cx,.495,7.15,2.31,.418,.63);
  slab(black,cx,.495,6.837,2.31,.42,.009,.001);
  for(let i=-1;i<=1;i++)slab(wood[1],cx+i*.772,.495,6.828,.765,.414,.034,.002);
  slab(lamp,cx,.709,6.85,2.282,.014,.024);
  for(let i=-1;i<=1;i++){
    const x=cx+i*.772;
    for(const s of [-1,1]){
      drum(satin,x+s*.098,.626,6.808,.014,.006,pi/2);
      drum(faucet,x+s*.098,.626,6.791,.0065,.033,pi/2);
      slab(wood[3],x+s*.365,.495,6.808,.003,.383,.005,.001);
    }
    drum(faucet,x,.626,6.775,.007,.244,0,pi/2);
    for(const s of [-1,1])drum(satin,x+s*.119,.626,6.775,.0074,.003,0,pi/2);
  }
  glow(cx,.004,7.03,2.53,1.46,2);
  drum(brass,cx,1.791,7.403,.657,.079,pi/2,0,96);
  rim(lamp,cx,1.791,7.414,.668,.013);
  rim(brass,cx,1.791,7.361,.651,.006);
  glow(cx,1.791,7.484,2.145,2.145,0);
  const mirror=new Reflector(new T.CircleGeometry(.646,96),{textureWidth:location.search.includes('cinema')?2560:896,textureHeight:location.search.includes('cinema')?1440:576,multisample:2,color:0xbbbab4,clipBias:.001});
  mirror.name='Vanity mirror';mirror.position.set(cx,1.791,7.358);mirror.rotation.y=pi;
  const reflect=mirror.onBeforeRender;
  mirror.onBeforeRender=function(renderer,sc,camera,...rest){
    if(U.passId.value!==0)return;
    this.getReflectionCamera(camera).layers.enable(6);
    reflect.call(this,renderer,sc,camera,...rest);
  };
  scene.add(mirror);
  // Splashes follow the two hand paths from the basin to the soap and the pump.
  // Shallow caps catch a narrow image of the illuminated mirror in their rims.
  const drops=new T.MeshPhysicalMaterial({color:0xb8a684,transparent:true,opacity:.37,
    roughness:.069,clearcoat:1,clearcoatRoughness:.035,depthWrite:false});
  drops.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec3 hit=cameraPosition-inverseTransformDirection(eye,viewMatrix)*length(vViewPosition);
      vec3 offset=vec3(.167,1.791,7.408)-hit;
      float ring=abs(length(ray.xy*offset.z/max(.01,ray.z)-offset.xy)-.666);
      float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      diffuseColor.a+=.4*grazing;
      outgoingLight+=vec3(2.4,1.85,1.14)*exp(-ring*ring*176.)*smoothstep(.06,.18,ray.z);
      #include <opaque_fragment>
    `);
  };
  let wetSeed=2415;
  const rand=()=>((wetSeed=Math.imul(wetSeed,1664525)+1013904223>>>0)/4294967296);
  for(const [x,z,count,radius] of [[.476,7.03,29,.097],[-.164,7.081,18,.092],[.346,7.239,22,.074],[.54,6.965,12,.048]]){
    for(let i=0;i<count;i++){
      const a=rand()*2*pi,dist=rand()**.7*radius;
      const X=x+Math.sin(a)*dist,Z=z+Math.cos(a)*dist*.8;
      if(Math.hypot(X-cx,Z-7.027)<.22||Math.hypot(X-.391,Z-7.26)<.029)continue;
      const r=.00087+.00425*rand()**3;
      const bead=new T.SphereGeometry(1,12,6,0,2*pi,0,pi*.5);
      bead.scale(r*(1+.48*rand()),r*.42,r);
      put(bead,drops,X,.85212,Z,0,a);
      if(r>.0022)patch(X,.85217,Z,r*3.1,r*2.7,.32);
    }
  }
  // Thin vitreous china, fully modelled return under the rim and an open 48 mm waste.
  const bowlProfile=[[.024,0,.2],[.106,0,.28],[.111,.0009,.34],[.113,.003,.48],[.114,.008,.56],
    [.118,.011,.59],[.143,.016,.67],[.163,.024,.72],[.18,.035,.78],[.195,.049,.85],
    [.207,.065,.9],[.217,.084,.93],[.224,.106,.98],[.228,.126],[.229,.138],[.2287,.142],
    [.2276,.144],[.2255,.1454],[.2225,.1454],[.2204,.144],[.2194,.141],[.218,.126,.94],
    [.214,.104,.85],[.207,.085,.77],[.196,.068,.72],[.18,.055,.72],[.162,.045,.73],
    [.14,.038,.76],[.113,.033,.82],[.085,.03,.87],[.056,.027,.88],[.032,.024,.89],[.026,.022,.78],[.024,.019,.55],[.024,0,.29]];
  lathe(bowl,cx,.8524,7.027,bowlProfile,112);
  lathe(sinkMetal,cx,.8524,7.027,[[.024,0],[.024,.018],[.027,.021],[.028,.022],[.027,.023],[.022,.022],[.02,.02],[.019,.001]],64);
  drum(black,cx,.862,7.027,.0198,.013,0,0,48);
  drum(satin,cx,.874,7.027,.006,.02,0,0,32);
  lathe(faucet,cx,.8524,7.027,[[0,.026],[.018,.026],[.0208,.0265],[.021,.0282],[.019,.0293],[.011,.03],[0,.0304]],64);
  // A single-piece swan neck bent toward the drain. The nozzle has a recessed dark mesh.
  const tx=.245,tz=7.307;
  lathe(satin,tx,.852,tz,[[0,0],[.034,0],[.035,.0018],[.035,.004],[.033,.0055],[.027,.006],[.025,.008],[.025,.015],[.021,.017],[0,.017]]);
  drum(black,tx,.871,tz,.0218,.003);
  lathe(faucet,tx,.871,tz,[[.021,0],[.021,.003],[.022,.0045],[.022,.092],[.021,.094],[.018,.096],[.016,.098],[.015,.104],[0,.104]]);
  const spout=new T.CurvePath();
  const axis=new T.Vector3(-.292,0,-.9564).normalize();
  const sp=(d,y)=>new T.Vector3(tx,y,tz).addScaledVector(axis,d);
  spout.add(new T.LineCurve3(sp(0,.962),sp(0,1.076)));
  spout.add(new T.CubicBezierCurve3(sp(0,1.076),sp(0,1.151),sp(.050,1.208),sp(.123,1.208)));
  spout.add(new T.CubicBezierCurve3(sp(.123,1.208),sp(.194,1.208),sp(.237,1.157),sp(.237,1.098)));
  spout.add(new T.LineCurve3(sp(.237,1.098),sp(.237,1.085)));
  put(new T.TubeGeometry(spout,78,.0152,32),faucet,0,0,0);
  const tip=sp(.237,1.085);
  drum(black,tip.x,1.084,tip.z,.015,.003);
  lathe(sinkMetal,tip.x,1.061,tip.z,[[.0105,.004],[.0105,.001],[.011,.0002],[.0145,.0002],[.0154,.0016],[.0154,.019],[.0152,.021],[.014,.022],[0,.022]]);
  drum(black,tip.x,1.066,tip.z,.0107,.0025);
  for(let i=-3;i<=3;i++)slab(satin,tip.x+i*.0026,1.064,tip.z,.0007,.0006,.018-.002*Math.abs(i),0);
  const hx=.391,hz=7.26;
  lathe(satin,hx,.852,hz,[[0,0],[.031,0],[.032,.002],[.032,.005],[.028,.0065],[.022,.007],[.022,.064],[.021,.066],[0,.066]]);
  drum(black,hx,.919,hz,.021,.003);
  lathe(faucet,hx,.921,hz,[[0,0],[.021,0],[.022,.001],[.022,.028],[.021,.03],[.018,.031],[0,.031]]);
  put(new RoundedBoxGeometry(.092,.009,.017,3,.004),faucet,hx-.022,.956,hz-.028,0,-.91);
  drum(faucet,hx,.953,hz,.012,.007);
  const loops=mat(0xe4d7bf,.99,0,{side:T.DoubleSide,vertexColors:true});
  function roll(x,y,z,r,d,layer,index,turn=0){
    // Sweep a closed, folded piece of terry through an Archimedean spiral.
    // The lip rolls inward on both ends. Darkening is limited to the inner
    // curvature and neighbouring layers — there is no painted spiral.
    const sec=[
      [.51,-.442,.76],[.484,-.468,.86],[.405,-.485,.96],[.267,-.495,1],
      [.115,-.499,.95],[-.016,-.495,.84],[-.073,-.488,.68],[-.136,-.493,.82],
      [-.28,-.489,.78],[-.405,-.48,.61],[-.49,-.46,.38],[-.517,-.419,.28],
      [-.514,.413,.28],[-.482,.463,.4],[-.37,.482,.68],[-.112,.495,.87],
      [.173,.494,.93],[.373,.484,.93],[.494,.459,.84],[.514,.42,.99],
      [.517,.334,1],[.51,.223,1],[.511,.204,.96],[.513,.193,.54],[.513,.18,.54],
      [.51,.17,.95],[.514,.15,.98],[.514,.136,.66],[.514,.126,.66],[.51,.118,.98],
      [.517,.012,1],[.508,-.148,1],[.515,-.284,1],[.506,-.368,1],[.511,-.418,.95],[.51,-.442,.76]
    ];
    const seed=13.1*x+1.6*index+4.3*layer;
    const turns=3.59+.25*Math.sin(seed*1.35), count=x<0?111:188;
    const g=new T.PlaneGeometry(1,1,count,sec.length-1);
    const {position:p,uv}=g.attributes,cols=[];
    for(let i=0;i<p.count;i++){
      const n=i%(count+1),t=n/count,j=Math.floor(i/(count+1));
      const [a,b,tint]=sec[j],angle=2*pi*turns*(t-1)-1.27+.51*Math.cos(seed);
      const rise=.901/turns;
      const taper=Math.min(1,Math.max(0,(1-t)*count)*.62+.21);
      const q=.112+t*.901+rise*a*taper;
      const crimp=.014*Math.sin(3*angle+seed+b*4)+.011*Math.sin(6*angle+seed*.8+b*5)
        +.006*Math.sin(11*angle+seed*.8+b*3)+.0035*Math.sin(47*angle+seed+b*18);
      const radius=r*q*(1+crimp+.015*Math.sin(9*b+seed));
      const dx=radius*Math.cos(angle)*1.055;
      let dy=radius*Math.sin(angle);
      if(!layer&&dy<-.785*r)dy=-.785*r+(dy+.785*r)*.52;
      if(layer&&dy<-.79*r)dy=-.79*r+(dy+.79*r)*.76;
      const dz=d*b+.0033*Math.sin(1.63*angle+seed)+.0017*Math.cos(4*angle+seed)
        +.001*Math.sin(11*angle+4*seed)+.00058*Math.sin(44*angle+b*7)+.007*t+.0037*Math.cos(11*t+seed)*(1-t);
      p.setXYZ(i,dx,dy,dz);
      uv.setXY(i,(t*.118+t*t*.45)*turns*r*17+index*.128,b*d*4.2+a*.066);
      let ao=.97;
      if(!layer)ao*=.35+.65*T.MathUtils.smoothstep(dy/r,-.92,-.23);
      if(layer)ao*=.49+.51*T.MathUtils.smoothstep(dy/r,-.98,-.53);
      if((index!==0&&dx<0)||(index!==(x<0&&!layer?2:1)&&dx>0)){
        ao*=1-.49*T.MathUtils.smoothstep(Math.abs(dx/r),.7,1.05);
      }
      if(!layer)ao*=1-.36*T.MathUtils.smoothstep(dy/r,.54,.88)*T.MathUtils.smoothstep(Math.abs(dx/r),.22,.55);
      const endShade=.27+.73*T.MathUtils.smoothstep(q,.02,.38);
      const amount=tint*ao*endShade*(.97+.026*Math.sin(seed+angle*7));
      const band=j===23||j===24||j===27||j===28;
      cols.push(amount*(band?.76:1),amount*(band?.82:1),amount*(band?.68:1));
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    g.computeVertexNormals();
    if(x>0){
      // Small, interrupted tufts follow the true spiral instead of its bounding circle.
      const vertices=[],tints=[];
      const norm=g.attributes.normal;
      for(let f=0;f<3300;f++){
        const i=Math.floor((.12+.87*rand())*count)+(count+1)*(2+Math.floor(rand()*7));
        const loc=new T.Vector3().fromBufferAttribute(p,i).lerp(new T.Vector3().fromBufferAttribute(p,i+1),rand());
        const normal=new T.Vector3().fromBufferAttribute(norm,i);
        if(normal.z>0)normal.negate();
        const c=cols[i*3]*(.62+rand()*.63),size=.00036+.00125*rand();
        const theta=rand()*2*pi;
        const lateral=new T.Vector3(Math.cos(theta),Math.sin(theta),0).multiplyScalar(.00024);
        const tip=loc.clone().addScaledVector(normal,size).addScaledVector(lateral,rand()*3-1.5);
        vertices.push(...loc.clone().sub(lateral).toArray(),...loc.clone().add(lateral).toArray(),...tip.toArray());
        tints.push(.69*c,.69*c,.69*c,c,c,c,c*1.31,c*1.31,c*1.31);
      }
      const fuzz=new T.BufferGeometry();
      fuzz.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      fuzz.setAttribute('color',new T.Float32BufferAttribute(tints,3));
      fuzz.computeVertexNormals();put(fuzz,loops,x,y,z,0,turn);
    }
    put(g,wound,x,y,z,0,turn);
    if(!layer){
      const floor=x<0?.476:.853;
      patch(x,floor,z,.19,d*1.35,.49);
    }
  }
  roll(.887,.923,7.107,.077,.309,0,0,.024);
  roll(1.048,.925,7.126,.079,.32,0,1,-.034);
  roll(.972,1.048,7.107,.077,.304,1,0,-.038);
  for(let i=0;i<3;i++)roll(-3.59+i*.217,.571,6.794+.008*Math.sin(i),.105,.398,0,i,.026*Math.cos(i));
  for(let i=0;i<2;i++)roll(-3.481+i*.217,.747,6.794,.104,.397,1,i,-.026*Math.cos(i));
  // Shallow flared ceramic dish with an inset olive soap and a pressed oval rim.
  const dish=[[0,0],[.044,0],[.049,.002],[.051,.004],[.061,.009],[.074,.018],[.078,.024],[.079,.027],[.077,.029],[.074,.029],[.072,.026],[.067,.021],[.055,.015],[.045,.011],[0,.011]];
  const dishGeo=new T.LatheGeometry(dish.map(v=>new T.Vector2(...v)),68);
  dishGeo.scale(1.12,1,.792);
  put(dishGeo,silk,.641,.8525,7.009,0,-.15);
  for(const s of [-1,0,1])put(new RoundedBoxGeometry(.005,.004,.064,2,.002),silk,.641+s*.029,.865,7.009+s*.004,0,-.15);
  const bar=new RoundedBoxGeometry(.101,.032,.066,6,.0159),bp=bar.attributes.position,bc=[];
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i),z=bp.getZ(i),y=bp.getY(i);
    const shade=.6+.4*T.MathUtils.smoothstep(y,-.015,.009);
    bp.setXYZ(i,x*(1-.07*(z/.033)**2),y+.00062*Math.cos(76*x+2*z)*Math.cos(65*z),z*(1-.12*(x/.051)**2));
    bc.push(shade,shade,shade);
  }
  bar.setAttribute('color',new T.Float32BufferAttribute(bc,3));bar.computeVertexNormals();
  put(bar,soap,.641,.882,7.009,0,-.195);
  const inset=new T.TorusGeometry(.012,.00062,6,40).scale(1.61,.71,1);
  put(inset,mat(0x899769,.63),.641,.8984,7.009,pi/2,-.195);
  patch(.646,.8529,7.012,.253,.189,.79);
  for(let i=0;i<6;i++){
    const x=-1.263-.546*i;
    // Wall rosette, shadow gasket, a tapered peg and polished button at the lip.
    drum(black,x,1.865,7.458,.038,.006,pi/2);
    drum(satin,x,1.865,7.45,.036,.014,pi/2);
    drum(faucet,x,1.865,7.437,.022,.016,pi/2);
    put(new T.CylinderGeometry(.013,.017,.106,26),faucet,x,1.865,7.381,pi/2);
    drum(satin,x,1.865,7.324,.023,.013,pi/2);
    rim(faucet,x,1.865,7.317,.021,.0021);
    pipe(faucet,[[x,1.864,7.331],[x,1.871,7.319],[x,1.889,7.314],[x,1.904,7.314]],.008,13);
    put(new T.SphereGeometry(.008,12,8),faucet,x,1.904,7.314);
    for(const side of [-1,1]){
      drum(sinkMetal,x+side*.026,1.865,7.442,.0037,.002,pi/2,10);
      slab(black,x+side*.026,1.865,7.4406,.0048,.00065,.0008,0);
    }
    if(i===1||i===4){
      const geo=new T.PlaneGeometry(1,1,44,40),p=geo.attributes.position;
      for(let k=0;k<p.count;k++){
        const u=k%45/44,v=Math.floor(k/45)/40;
        p.setXYZ(k,x+(u-.5)*(.055+.414*Math.pow(v,.65))+.025*Math.sin(v*5),1.919-v*(i===1?1.147:.9)-v*.061*Math.cos(8*u+.3)-.021*Math.sin(u*19),7.293-.058*v+(.016+.042*v)*Math.cos(29*u+v*1.4)+.011*Math.sin(53*u));
      }
      const hem=[];
      for(let j=0;j<45;j++){
        const a=45*38+j;hem.push([p.getX(a),p.getY(a),p.getZ(a)-.0018]);
      }
      pipe(i===1?grey:cloth,hem,.0027,76);
      for(const row of [39,40]){
        const edge=[];
        for(let j=0;j<45;j++){const a=45*row+j;edge.push([p.getX(a),p.getY(a),p.getZ(a)-.0018]);}
        pipe(i===1?cloth:grey,edge,.0034,84);
      }
      for(const col of [0,44]){
        const side=[];for(let j=0;j<=40;j++){const a=45*j+col;side.push([p.getX(a),p.getY(a),p.getZ(a)]);}
        pipe(i===1?cloth:grey,side,.0034,60);
      }
      geo.computeVertexNormals();cloth.side=grey.side=T.DoubleSide;
      put(geo,i===1?cloth:grey,0,0,0);
    }
  }
  slab(wood[2],-3.177,2.233,7.332,4.145,.052,.319);
  slab(satin,-3.177,2.206,7.302,4.065,.014,.028);
  slab(lamp,-3.177,2.197,7.302,4.06,.007,.018);
  for(const x of [-4.904,-3.084,-1.446]){
    slab(satin,x,2.149,7.445,.029,.127,.016);
    slab(satin,x,2.194,7.342,.029,.02,.217);
    pipe(faucet,[[x,2.096,7.444],[x,2.174,7.346],[x,2.188,7.322]],.005,11);
  }
  glow(-3.177,2.172,7.451,4.17,.774,1);
  for(const [finish,list] of finishes){
    const obj=new T.Mesh(mergeGeometries(list),finish);
    obj.castShadow=!finish.transparent&&finish!==lamp;obj.receiveShadow=true;
    obj.name='Spa changing room'; scene.add(obj);list.forEach(g=>g.dispose());
  }
}
