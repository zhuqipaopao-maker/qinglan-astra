import {packaging} from './labels.js'
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Accumulate small, soft contact patches in a single draw. Radius is in metres.
export function contactFinish(){
  const m=new T.MeshBasicMaterial({transparent:true,opacity:.6,depthWrite:false,color:0x100b06});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 patchUV; varying float attenuation;attribute float strength;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npatchUV=2.0*uv-1.0;attenuation=strength;');
    shader.fragmentShader='varying vec2 patchUV; varying float attenuation;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float patchR=dot(patchUV,patchUV);
    diffuseColor.a=attenuation*pow(max(0.,1.-patchR),2.);
    #include <opaque_fragment>`);
  };
  return m;
}
export function shadowPatch(w,d,alpha){
  const g=new T.PlaneGeometry(w,d);
  g.setAttribute('strength',new T.Float32BufferAttribute([alpha,alpha,alpha,alpha],1));
  return g;
}
export function loadFabrics(){
  if(loadFabrics.textures)return loadFabrics.textures;
  const grain=new T.TextureLoader().load('./assets/oak.jpg');
  const cloth=new T.TextureLoader().load('./assets/cloth.jpg');
  for(const tex of [grain,cloth]){
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=6;
  }
  cloth.repeat.set(2.2,1.3);
  return loadFabrics.textures={grain,cloth};
}

// Metric fixtures. Combine static parts by finish, keeping the shower streams separate.
export function details(scene) {
  const V = (x,y,z)=>new T.Vector3(x,y,z), TAU = Math.PI*2;
  const {sin,cos,pow,abs}=Math;
  const mat=(color,roughness=.65,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const inox=mat(0xfefbf4,.105,.95), brushed=mat(0xbbb8a9,.32,.7), rubber=mat(0x25231e),
    shadow=mat(0x47372b), wood=[0xa76839,0x96532a,0xb8743d,0x874c29].map(c=>mat(c,.48)),
    linen=mat(0xf6e9d4,.94,0,{side:T.DoubleSide,vertexColors:true}),
    olive=mat(0x84834a,.94), piping=mat(0xb4a778,.85), cream=mat(0xeee7d7,.84),
    amber=mat(0x8e532b,.24), glass=mat(0xe9ffff,.065,.04,{transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide}),
    rim=mat(0xe0efea,.09,.53,{transparent:true,opacity:.46,depthWrite:false}),
    water=mat(0xa6cacf,.07,.45,{transparent:true,opacity:.15,depthWrite:false});
  const contact=contactFinish();
  const flax=mat(0xe4d6bb,.97),hem=mat(0xdac6a0,.89);
  const patch=(x,y,z,w,d,a)=>put(shadowPatch(w,d,a),contact,x,y,z,-Math.PI/2);
  // Only the outside face of the glass is drawn. Fresnel picks up the pool and sky at its edges.
  glass.side=T.FrontSide;
  glass.color.setRGB(.055,.078,.073);
  glass.envMapIntensity=2.0;
  glass.metalness=.08;
  glass.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float edgeGlass=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),4.);
      float flashes=clamp(dot(outgoingLight,vec3(.3,.55,.15))*.85,0.,.78);
      vec3 reflectedDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float bar=pow(max(0.,dot(reflectedDir.xz/max(length(reflectedDir.xz),.001),normalize(vec2(-.8,-.52)))),118.);
      float stripe=bar*(.45+.55*smoothstep(-.4,.85,reflectedDir.y));
      float sheen=smoothstep(.15,.83,reflectedDir.y);
      diffuseColor.a=clamp(.078+.69*edgeGlass+flashes+.53*stripe+.12*sheen,.05,.97);
      outgoingLight+=vec3(.62,.77,.83)*edgeGlass+vec3(1.,.92,.74)*stripe*2.6+vec3(.27,.44,.53)*sheen;
      #include <opaque_fragment>`);
  };
  water.opacity=.115;
  rim.opacity=.69;
  if(typeof document!=='undefined'){
    const {grain,cloth}=loadFabrics();
    for(const [i,m] of wood.entries()){
      m.map=grain;m.bumpMap=grain;m.bumpScale=.00065;
      m.color.setRGB(.74,1.36,2.14).multiplyScalar([.97,.83,1.04,.74][i]);
    }
    for(const m of [linen,olive,cream,flax,hem]){
      m.map=cloth;m.bumpMap=cloth;m.bumpScale=.0019;
    }
    linen.color.setRGB(1.19,1.16,1.10);
    olive.color.setRGB(.32,.33,.109);
  }
  let seed=94278;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const batches=new Map();
  let world=new T.Matrix4();
  function local(x,y,z,angle,fn){
    const prev=world; world=prev.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z));
    fn(); world=prev;
  }
  function put(g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    if(rx)g.rotateX(rx); if(ry)g.rotateY(ry); if(rz)g.rotateZ(rz);
    g.translate(x,y,z).applyMatrix4(world);
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(g.index?g.toNonIndexed():g);
  }
  function box(m,x,y,z,w,h,d,r=.004,rx=0,ry=0,rz=0){
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
    if(wood.includes(m)){
      const {uv,position:p}=g.attributes;
      const dx=.43+.11*sin(x*8+y*13+z*11),dy=.5+.3*cos(x*27+y*9+z*15);
      for(let i=0;i<uv.count;i++){
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i);
        const [u,v]=w>h&&w>d?[a,b+c]:h>d?[b,a+c]:[c,a+b];
        uv.setXY(i,dx+u*.44,dy+v*.85);
      }
    }
    put(g,m,x,y,z,rx,ry,rz);
  }
  const cyl=(m,x,y,z,r,h,rx=0,rz=0,n=28,rb=r)=>put(new T.CylinderGeometry(r,rb,h,n),m,x,y,z,rx,0,rz);
  const ring=(m,x,y,z,r,t)=>put(new T.TorusGeometry(r,t,8,36),m,x,y,z,Math.PI*.5);
  function tube(m,points,r,n=48,closed=false,sides=12){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed,'centripetal');
    put(new T.TubeGeometry(path,n,r,sides,closed),m);
  }
  function flange(x,y,z){
    patch(x,y+.001,z,.218,.218,.7);
    cyl(rubber,x,y+.002,z,.074,.004);
    cyl(brushed,x,y+.012,z,.072,.018,0,0,40,.074);
    ring(inox,x,y+.021,z,.068,.003);
    cyl(inox,x,y+.024,z,.036,.009);
    for(let i=0;i<3;i++){
      const a=i*TAU/3+.21,xx=x+.052*cos(a),zz=z+.052*sin(a);
      cyl(inox,xx,y+.022,zz,.006,.003,0,0,6);
      cyl(shadow,xx,y+.0238,zz,.003,.0008,0,0,6);
    }
  }
  flange(1.35,0,.48); flange(1.35,-.90,-1.65);
  tube(inox,[[1.35,0,.48],[1.35,.72,.48],[1.35,.844,.477],[1.35,.898,.45],[1.35,.91,.396],[1.35,.891,.32],[1.35,.746,0],[1.35,.07,-1.49],[1.35,.03,-1.57],[1.35,-.032,-1.634],[1.35,-.118,-1.65],[1.35,-.9,-1.65]],.026,160,false,24);
  for(const z of [-5.27,-4.73]){
    flange(-3.48,0,z);
    tube(inox,[[-3.48,.01,z],[-3.48,.52,z],[-3.464,.66,z],[-3.38,.784,z],[-3.24,.863,z],[-3.09,.86,z],[-2.95,.783,z],[-2.845,.62,z],[-2.81,.427,z],[-2.81,-1.07,z],[-2.83,-1.14,z],[-2.90,-1.181,z],[-2.985,-1.18,z]],.022,96,false,18);
    cyl(rubber,-2.974,-1.18,z,.035,.051,0,Math.PI/2);
  }
  for(let i=0;i<4;i++){
    const y=-.13-.276*i;
    box(brushed,-2.81,y,-5,.096,.033,.54,.008);
    for(let j=-1;j<2;j++)box(rubber,-2.81+j*.022,y+.017,-5,.013,.004,.45,.001);
  }
  // Sample a parametric fabric surface. Seam stripes are woven into vertex colours.
  function sheet(m,nu,nv,sample,col){
    const g=new T.PlaneGeometry(1,1,nu,nv), p=g.attributes.position, c=[];
    for(let i=0;i<p.count;i++){
      const u=i%(nu+1)/nu,v=Math.floor(i/(nu+1))/nv;
      p.setXYZ(i,...sample(u,v));
      if(col)c.push(...col(u,v));
    }
    if(col)g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.computeVertexNormals();put(g,m);
  }
  function towel(size,point,fringe=true){
    const sample=(u,v)=>{
      const phase=2.1*u+.65*sin(9*v+2*u)+.52*cos(10*u+v);
      const h=.016*sin(23*v+phase)+.008*cos(36*v-1.4*phase)+.004*cos(71*v+phase)+.003*cos(53*v+18*u);
      return point(u,v,h);
    };
    sheet(linen,96,42,sample,(u,v)=>{
      const stripe=(u>.769&&u<.787)||(u>.805&&u<.849)||(u>.866&&u<.88);
      const m=.82+.151*sin(23*v+2*u)+.048*sin(v*63-u*12);
      return stripe?[.16*m,.19*m,.17*m]:[m,m,m];
    });
    for(const edge of [0,1]){
      const hem=Array.from({length:50},(_,i)=>sample(i/49,edge));
      tube(cream,hem,.0028,55,false,5);
    }
    if(fringe)for(let i=0;i<50;i++){
      const [x,y,z]=sample(1,i/49),d=.021+rnd()*.021;
      tube(cream,[[x,y,z],[x+.004,y-d*.5,z],[x-.006+rnd()*.011,y-d,z+.006*sin(i)]],.0018,3,false,4);
    }
  }
  function chaise(){
    patch(0,.001,0,1.35,2.77,.48);
    for(const s of [-1,1]){
      box(wood[1],s*.366,.303,0,.052,.095,1.96,.008);
      for(const z of [-.8,.78]){
        patch(s*.362,.0012,z+Math.sign(z)*.027,.255,.261,.81);
        const leg=new RoundedBoxGeometry(.078,.291,.083,2,.009);
        const pt=leg.attributes.position;
        for(let i=0;i<pt.count;i++){
          const v=pt.getY(i)/.291+.5;
          pt.setX(i,pt.getX(i)*(.65+.35*v));
          pt.setZ(i,pt.getZ(i)*(.64+.36*v)+Math.sign(z)*.029*(1.-v));
        }
        leg.computeVertexNormals();
        put(leg,wood[0],s*.362,.145,z);
        cyl(rubber,s*.362,.004,z+Math.sign(z)*.029,.025,.008,0,0,14);
        cyl(brushed,s*.392,.289,z,.012,.006,0,Math.PI/2,12);
      }
    }
    for(let i=0;i<17;i++)box(wood[i*7%3],0,.365,-.96+i*.077,.838,.039,.068,.008);
    const ang=.99,y0=.37,z0=.315;
    for(let i=0;i<11;i++){
      let d=.045+i*.08;
      box(wood[i%3],0,y0+d*sin(ang),z0+d*cos(ang),.835,.037,.070,.008,-ang);
    }
    for(const s of [-1,1]){
      box(wood[1],s*.33,.697,.596,.06,.062,.884,.005,-ang);
      box(wood[0],s*.32,.516,.762,.043,.481,.047,.005,-.695);
      cyl(brushed,s*.35,.706,.61,.012,.017,0,Math.PI/2);
      for(let j=0;j<5;j++)box(brushed,s*.324,.35,.68+j*.056,.054,.017,.021,.004);
      cyl(brushed,s*.396,.358,z0,.024,.016,0,Math.PI/2);
    }
    // A fitted linen pad with broad bowed surfaces and stitched perimeter.
    const pad=new RoundedBoxGeometry(.785,.087,1.24,5,.042);
    const pos=pad.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),h=pos.getY(i);
      const f=Math.max(0,1-(x/.393)**2)*Math.max(0,1-(z/.621)**2);
      pos.setY(i,h+f*(.013+.004*Math.sin(20*x+z*2))*(h>0?1:0));
    }
    pad.computeVertexNormals();
    put(pad,flax,0,.427,-.345);
    const trim=[];
    for(const [x,z,start] of [[.348,.231,0],[-.348,.231,1],[-.348,-.921,2],[.348,-.921,3]]){
      for(let j=0;j<=7;j++){
        const a=(start+j/7)*Math.PI/2;
        trim.push([x+.043*cos(a),.432,z+.043*sin(a)]);
      }
    }
    for(let i=3;i>=0;i--){
      const a=trim[i*8+7],b=trim[(i*8+8)%32];
      trim.splice(i*8+8,0,[.96*a[0]+.04*b[0],.432,.96*a[2]+.04*b[2]],[.04*a[0]+.96*b[0],.432,.04*a[2]+.96*b[2]]);
    }
    tube(hem,trim,.0024,144,true,6);
    // Soft quilted cushion, rounded profile, edge piping.
    const soft=q=>Math.sign(q)*pow(abs(q),.42);
    function pillow(a,b){
      const x=.315*soft(cos(a))*soft(cos(b)),h=.224*soft(sin(b)),t=.091*soft(sin(a))*soft(cos(b));
      const d=.304+h+.067*x,offset=.124+t+.008*sin(41*x+h*5)*cos(15*h)+.005*sin(21*x-51*h)
        -.027*Math.exp(-((x*x+h*h)*54))*(t>0?1:0);

      return [x+.026,y0+d*sin(ang)+offset*cos(ang),z0+d*cos(ang)-offset*sin(ang)+.067*x];
    }
    olive.side=T.DoubleSide;
    sheet(olive,64,32,(u,v)=>pillow(u*TAU,(v-.5)*Math.PI));
    const edge=[];
    for(let i=0;i<80;i++){
      const a=TAU*i/80;
      edge.push(pillow(cos(a)>0?0:Math.PI,Math.asin(sin(a))));
    }
    tube(piping,edge,.003,88,true,6);
    towel(.56,(u,v,h)=>{
      const s=(1.154+.036*cos(8*v)+.028*sin(17*v))*u, f=v-.5, z=-.441+f*.565+.036*sin(u*7+v)+.031*sin(v*13)*u+.085*(u-.5);
      if(s<.716)return [s-.32,.497+h+.009*sin(6.5*u),z];
      const a=Math.min(Math.PI/2,(s-.716)/.065);
      return [.396+(.065+h)*sin(a)+.017*sin(v*17)*u,.497-(.065)*(1-cos(a))+h*cos(a)-Math.max(0,s-.716-.065*Math.PI/2)+.012*sin(v*10),z];
    });
  }
  local(4.69,0,-4.53,2.67,chaise);
  local(5.04,0,-3.12,0,()=>{
    patch(0,.001,0,.73,.73,.46);
    // Fluted pedestal in solid turned oak with a recessed brass lip.
    cyl(wood[1],0,.204,0,.125,.367,0,0,48,.166);
    for(let i=0;i<34;i++){
      const a=i/34*TAU;
      const g=new T.CylinderGeometry(.0105,.0136,.367,8).rotateZ(.114).translate(.146,.204,0);
      g.rotateY(a);put(g,wood[i%3]);
    }
    patch(0,.0012,0,.44,.44,.79);
    cyl(shadow,0,.013,0,.162,.026,0,0,64);
    cyl(wood[1],0,.393,0,.235,.026,0,0,64,.188);
    const top=new T.CylinderGeometry(.256,.256,.024,80);
    const pos=top.attributes.position,uv=top.attributes.uv;
    for(let i=0;i<pos.count;i++)uv.setXY(i,.51+pos.getX(i)*.83,.41+pos.getZ(i)*1.3+pos.getY(i));
    put(top,wood[0],0,.416,0);
    ring(wood[2],0,.423,0,.254,.006);
    ring(brushed,0,.405,0,.252,.0018);
    function vessel(x,z,profile,fill){
      const [r,h]=profile[profile.length-1];
      const section=profile;
      patch(x,.4285,z,profile[1][0]*3,profile[1][0]*2.75,.65);
      put(new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),40),glass,x,.429,z);
      ring(rim,x,.429+h,z,r-.001,.0017);
      ring(rim,x,.435,z,profile[1][0]-.003,.002);
      cyl(water,x,.438+fill/2,z,profile[1][0]-.005,fill,0,0,36);
      ring(rim,x,.438+fill,z,profile[1][0]-.005,.0008);
      ring(rim,x,.431,z,profile[1][0]-.002,.0016);
    }
    vessel(.091,.018,[[0,0],[.071,0],[.072,.015],[.072,.145],[.07,.164],[.061,.189],[.039,.225],[.034,.254],[.037,.292],[.041,.303]],.127);
    vessel(-.098,-.042,[[0,0],[.038,0],[.039,.011],[.041,.117]],.059);
  });
  // Sandals have a curved moulded footbed and an arched strap.
  const tan=mat(0xc39561,.72),sole=mat(0x9c7045,.72);tan.side=T.DoubleSide;
  for(const s of [-1,1])local(4.23+s*.11,0,-1.03+s*.059,.92+s*.21,()=>{
    patch(0,.001,0,.192,.428,.63);
    const shape=new T.Shape();
    for(let i=0;i<=64;i++){
      const a=i/64*TAU,x=.053*pow(abs(cos(a)),.75)*Math.sign(cos(a))*(1+.12*sin(a))+.006*s*sin(a),y=.137*sin(a);
      if(!i)shape.moveTo(x,y);else shape.lineTo(x,y);
    }
    for(const [m,y,d] of [[sole,.004,.012],[tan,.016,.006]]){
      const g=new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:.003,bevelSize:.0025,bevelSegments:3});
      put(g,m,0,y,0,-Math.PI/2);
    }
    sheet(tan,28,8,(u,v)=>[.056*cos(Math.PI*u)+s*.002,.02+.059*sin(u*Math.PI),-.015-.074*v-.006*sin(Math.PI*u)]);
  });
  // Satin shelf between the shower stations with two refillable amber dispensers.
  const porcelain=mat(0xece7da,.31);
  const glaze=new T.MeshPhysicalMaterial({color:0x712e12,clearcoat:1,roughness:.19,clearcoatRoughness:.095});
  const bead=new T.MeshPhysicalMaterial({color:0xccdddd,transparent:true,opacity:.32,clearcoat:1,roughness:.09,depthWrite:false});
  box(brushed,-4.926,1.206,-8,.148,.014,.457,.005);
  box(inox,-4.855,1.22,-8,.008,.036,.457,.003);
  for(const s of [-1,1]){
    const z=-8+s*.094;
    box(brushed,-4.987,1.162,z,.023,.087,.033,.004);
    const profile=[[0,0],[.045,0],[.048,.008],[.048,.151],[.045,.171],[.031,.183],[.019,.186],[.019,.2],[0,.2]];
    put(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),60),s>0?glaze:porcelain,-4.918,1.214,z);
    for(let i=0;i<36;i++){
      const angle=1.48*sin(i*77+s),size=.00052+.00136*(.5+.5*cos(i*31.7+s))**3;
      const r=.04844;
      const drop=new T.SphereGeometry(1,8,6).scale(size*.55,size*1.25,size);
      put(drop,bead,-4.918+r*cos(angle),1.221+.14*(.5+.5*sin(i*247.117+s)),z+r*sin(angle),0,-angle);
    }
    const paper=typeof document==='undefined'?porcelain:mat(0xffffff,.61,0,{map:packaging(s>0?3:4)});
    put(new T.CylinderGeometry(.04842,.04842,.103,88,1,true),paper,-4.918,1.294,z,0,-Math.PI/2+.088*s);
    ring(inox,-4.918,1.408,z,.023,.0012);
    ring(rubber,-4.918,1.425,z,.019,.0009);
    patch(-4.918,1.2141,z,.146,.148,.91);
    for(let k=0;k<52;k++)cyl(rubber,-4.918+.023*cos(k*TAU/52),1.416,z+.023*sin(k*TAU/52),.00048,.014,0,0,5);
    cyl(rubber,-4.918,1.416,z,.023,.018);
    cyl(inox,-4.918,1.432,z,.01,.021);
    box(rubber,-4.898,1.445,z,.079,.011,.021,.005,0,s*.14);
    cyl(rubber,-4.864,1.439,z-s*.005,.007,.012);
    cyl(inox,-4.864,1.433,z-s*.005,.0046,.002);
    cyl(shadow,-4.864,1.4319,z-s*.005,.0028,.0006);
  }
  const jets=[];
  for(const z of [-7,-9]){
    tube(inox,[[-4.925,.95,z],[-4.925,2.188,z],[-4.918,2.256,z],[-4.88,2.292,z],[-4.805,2.3,z],[-4.441,2.3,z],[-4.387,2.289,z],[-4.36,2.25,z],[-4.36,2.178,z]],.014,54);
    for(const y of [1.01,2.106]){
      cyl(brushed,-4.982,y,z,.041,.039,0,Math.PI/2);
      cyl(inox,-4.942,y,z,.018,.064,0,Math.PI/2);
    }
    cyl(inox,-4.919,1.016,z,.039,.316,Math.PI/2);
    for(const s of [-1,1]){
      cyl(brushed,-4.917,1.016,z+s*.129,.041,.062,Math.PI/2);
      cyl(shadow,-4.917,1.016,z+s*.096,.0395,.005,Math.PI/2);
      cyl(inox,-4.91,.956,z+s*.134,.009,.086);
    }
    cyl(brushed,-4.36,2.17,z,.045,.045,0,0,40,.16);
    cyl(inox,-4.36,2.143,z,.161,.018,0,0,48);
    cyl(brushed,-4.36,2.133,z,.15,.003,0,0,64);
    ring(inox,-4.36,2.134,z,.155,.0037);
    ring(shadow,-4.36,2.132,z,.145,.0013);
    ring(inox,-4.36,2.145,z,.161,.0018);
    cyl(inox,-4.36,2.205,z,.025,.035,0,0,28,.034);
    ring(shadow,-4.36,2.203,z,.029,.0018);
    for(let j=0;j<68;j++){
      const a=j*2.399963, r=.14*Math.sqrt((j+.5)/68),dx=cos(a)*r,dz=sin(a)*r;
      cyl(rubber,-4.36+dx,2.13,z+dz,.0033,.006,0,0,6);
      jets.push([dx,dz,z,rnd(),rnd(),rnd()]);
    }
    box(brushed,-4.36,.002,z,.154,.004,.154,.001);
    for(let j=-4;j<=4;j++)box(rubber,-4.36+j*.014,.0043,z,.007,.001,.114,.0004);
  }
  local(-4.68,0,-10.52,0,()=>{
    patch(0,.001,0,.75,2.33,.46);
    for(let i=-2;i<=2;i++)box(wood[i+2&3],i*.084,.414,0,.077,.055,1.68);
    for(const s of [-1,1]){
      patch(0,.0012,s*.678,.66,.29,.71);
      box(wood[1],0,.196,s*.678,.374,.392,.079);
    }
    towel(.38,(u,v,h)=>[Math.min(.24,-.15+u*.715)+h*Math.min(1,u*2),.465+h-Math.max(0,u*.715-.359),-.13+(v-.5)*.367+.011*sin(u*7+v)]);
    for(let i=0;i<3;i++){
      box(cream,.011,.477+.064*i,.475,.308,.066,.379,.028,0,.03*i);
    }
    cyl(cream,-.048,.539,-.577,.0455,.075);
    cyl(amber,-.048,.54,-.577,.045,.19);
    cyl(amber,-.048,.647,-.577,.018,.027,0,0,24,.045);
    cyl(rubber,-.048,.676,-.577,.017,.041);
    box(brushed,-.025,.698,-.577,.075,.009,.014);
    cyl(inox,-.242,1.947,-.209,.017,.159,0,Math.PI/2);
    towel(.7,(u,v,h)=>[-.195+.07*u+.034*cos(v*22)*u+h,1.971-.874*u-.106*u*cos(8*v)-.04*sin(v*15)*u,-.209+(v-.5)*(.08+.539*u)+.038*sin(v*13)*u],false);
  });
  for(const [material,geos] of batches){
    const g=mergeGeometries(geos),o=new T.Mesh(g,material);
    o.name='Pool furnishings';
    o.castShadow=!material.transparent;
    o.receiveShadow=true;
    scene.add(o);
    geos.forEach(t=>t.dispose());
  }
  const spans=14,coords=new Float32Array(jets.length*spans*6),geo=new T.BufferGeometry();
  const attr=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',attr);
  const spray=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xe9f9ff,transparent:true,opacity:.036,blending:T.AdditiveBlending,depthWrite:false}));
  spray.name='Shower rain';spray.frustumCulled=false;scene.add(spray);
  // Ballistic droplets kicked up by the two jets. Geometry uses the same fixed clock as the water.
  const drops=720,splashGeo=new T.BufferGeometry();
  const splashPos=new T.BufferAttribute(new Float32Array(drops*3),3).setUsage(T.DynamicDrawUsage);
  splashGeo.setAttribute('position',splashPos);
  const scatter=new T.Points(splashGeo,new T.PointsMaterial({size:.006,color:0xe9fbff,opacity:.18,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  scatter.frustumCulled=false;scatter.name='Shower splash';scene.add(scatter);
  const paths=Array.from({length:drops},(_,i)=>{
    const jet=jets[i%jets.length], a=rnd()*TAU,r=.07+rnd()*.22;
    return [-4.36+jet[0]*1.38,jet[2]+jet[1]*1.38,r*cos(a),r*sin(a),.093+.248*rnd(),rnd()];
  });
  function update(t){
    for(let i=0;i<drops;i++){
      const [x,z,dx,dz,duration,offset]=paths[i];
      const u=(t/duration+offset)%1;
      splashPos.setXYZ(i,x+dx*u,.004+4.905*duration*duration*u*(1-u),z+dz*u);
    }
    splashPos.needsUpdate=true;
    let k=0;
    for(const [dx,dz,z,phase,rate,seed] of jets){
      for(let j=0;j<spans;j++){
        const u=(phase+j/spans+t*(1.85+rate*.24))%1;
        const x=-4.36+dx*(1+.38*u)+.009*u*sin(67*u+seed*21);
        const b=z+dz*(1+.38*u)+.007*u*cos(92*u+phase*31);
        const y=2.13*(1-.35*u-.65*u*u),len=.015+.104*(1-u)*(.5+rate);
        coords[k++]=x;coords[k++]=y;coords[k++]=b;
        coords[k++]=x+dx*.009;coords[k++]=Math.max(.003,y-len);coords[k++]=b+dz*.009;
      }
    }
    attr.needsUpdate=true;
  }
  update(0);return update;
}
