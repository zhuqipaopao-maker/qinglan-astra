import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), C=hex=>new T.Color(hex);
const tau=2*Math.PI, {sin,cos,pow}=Math;
const up=V(0,1,0), right=V(1,0,0);
function rng(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
function batch(nearOak=false){
  const p=[],col=[],uv=[],ix=[];
  function vertex(v,c,u=0,w=0){
    p.push(v.x,v.y,v.z); col.push(c.r,c.g,c.b);uv.push(u,w);return p.length/3-1;
  }
  function quad(a,b,c,d){ix.push(a,b,d,b,c,d)}
  function tube(path,r1,r2,c,n=7){
    let axis=V(),first,arclen=0;
    for(let i=0;i<path.length;i++){
      if(i)arclen+=path[i].distanceTo(path[i-1]);
      const tangent=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      if(!i) axis.crossVectors(tangent,Math.abs(tangent.y)>.91?right:up).normalize();
      else axis.addScaledVector(tangent,-axis.dot(tangent)).normalize();
      const ortho=V().crossVectors(tangent,axis), r=T.MathUtils.lerp(r1,r2,i/(path.length-1));
      first=p.length/3;
      for(let j=0;j<=n;j++){
        const a=tau*j/n;
        if(nearOak){
        const thick=n>=32;
        const theta=a+.23*sin(arclen*1.85+1.6*a)+.11*sin(4*a-arclen)
        const flare=thick?.17*Math.exp(-((arclen-5.73)**2)/.085)*(.62+.38*cos(3*a+2.))+.11*Math.exp(-((arclen-6.92)**2)/.13):0;
        const ridge=thick?flare+.059*sin(11*theta+.87*arclen)+.034*sin(23*a+arclen*.44)+.028*sin(6*a-2.6*arclen):0
        const rad=r1>.028?r*(1+.061*sin(a*5+arclen*1.6)+.041*sin(3*a-arclen)+ridge) : r;
        vertex(path[i].clone().addScaledVector(axis,rad*cos(a)).addScaledVector(ortho,rad*sin(a)),c.clone().multiplyScalar(.91+.09*cos(a*3+1)),j/n*Math.max(.15,Math.round(tau*r1/1.32)),arclen/1.07+.026*sin(3*a+arclen));
        }else{
        const rad=r1>.028?r*(1+.042*sin(a*5+arclen*1.6)+.026*sin(3*a-arclen)) : r;
        vertex(path[i].clone().addScaledVector(axis,rad*cos(a)).addScaledVector(ortho,rad*sin(a)),c.clone().multiplyScalar(.91+.09*cos(a*3+1)),j/n*Math.max(.1,Math.round(tau*r1/.9)),arclen/1.76);
        }
        if(i&&j<n){const k=first+j;quad(k-n-1,k-n,k+1,k)}
      }
    }
  }
  function add(parent,name,material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(ix);g.computeVertexNormals();
    let m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=true;m.name=name;parent.add(m);return m;
  }
  return {vertex,quad,tube,add,tri:(a,b,c)=>ix.push(a,b,c)};
}

function foliage(map=null){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:map?.54:.69,vertexColors:true,map});
  if(map){mat.bumpMap=map;mat.bumpScale=.0014}
  mat.defines={USE_UV:''};
  mat.customProgramCacheKey=()=>map?'planted.banana-v3':'planted.shrub-v3';
  mat.onBeforeCompile=shader=>{
    // Evaluate the transmission lobe inside Three's shadowed directional-light loop.
    const frag=T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,[^;]+;/g,
      `$&
        reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*
          vec3(1.23,1.08,.67)*(.024+.219*max(0.,-dot(geometryNormal,directLight.direction)))*
          (.73+.81*pow(max(0.,-dot(geometryViewDir,directLight.direction)),6.));`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',frag);
    if(map) {
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float span=abs(vUv.x-.5)*2.;
        float rib=1.-smoothstep(.004,.023,span);
        float chlorophyll=texture2D(map,vMapUv).g;
        if(!gl_FrontFacing)diffuseColor.rgb=diffuseColor.rgb*vec3(1.05,1.07,1.21)+vec3(.008,.015,.009);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.205,.296,.092),.38*rib);
        // Amber along the thin, older margin. Filter away the cuticle at distance.
        float margin=abs(leafCoords.y);
        float brittle=.5+.3*sin(38.*leafCoords.x+leafCoords.z)+.2*sin(161.*leafCoords.x);
        float border=1.-smoothstep(.002,.012+fwidth(margin),1.-margin);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.165,.032),border*brittle*.53*(1.-smoothstep(.013,.06,fwidth(margin))));
        float luminance=dot(diffuseColor.rgb,vec3(.23,.68,.09));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(luminance)*vec3(.86,1.,1.02),.088);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp((gl_FrontFacing?.53:.6)+.29*chlorophyll-.06*rib,.38,.68);
      `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(.28,.28,.19)*(.4+.6*vUv.y);
      `);
    }
  };
  return mat;
}
function strelitzia(group){
  const stalk=batch(),r=rng(796);
  const defs=[
   // azimuth, petiole height, reach, rise, arch, blade width radius, mean roll, twist, age tint
   [-.84,1.14,.745,.72,.166,.20,1.16,.71,0xe7ee9a],
   [-1.31,.76,1.015,.455,.198,.169,.92,-.75,0xcbdd7d],
   [-.61,.585,.78,.071,.213,.136,.48,-.73,0xaccd85],
   [.19,.44,.57,-.09,.176,.127,.27,.68,0x94b794],
   [-2.27,.99,.54,.56,.165,.135,.82,-1.02,0xd3ce6d],
   [2.41,.54,.41,.27,.161,.128,-.18,.88,0x93c68f],
   [-1.9,.45,.54,.03,.165,.114,.34,.89,0xadc38e],
   [.015,.87,.345,.57,.079,.084,.33,-.55,0xd6e997],
   [2.83,.77,.50,.53,.105,.148,-.85,.58,0xb6c589],
   [.65,.73,.60,.24,.188,.161,-.46,-.57,0xa7cb80],
   [-1.76,.35,.675,.26,.18,.126,-.82,.8,0xb1c78a]
  ];
  const drops=[],states=[[],[],[]],sets=[batch(),batch(),batch()];
  const maps=['./assets/mature.jpg','./assets/young.jpg','./assets/leaf.jpg'].map(path=>{
    const tex=new T.TextureLoader().load(path);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=12;return tex;
  });
  const ages=[0,2,0,0,1,0,2,1,0,0,0];
  defs.forEach(([a,h,l,lift,b,w,roll,twist,tone],idx)=>{
    const age=ages[idx],mesh=sets[age],seed=r()*tau;
    const d=V(cos(a),0,sin(a)),cross=V(-d.z,0,d.x),base=V(.008+.074*r(),-.036,.075*r());
    const stem=new T.QuadraticBezierCurve3(base,base.clone().addScaledVector(d,.038).addScaledVector(up,h*.68),
      base.clone().addScaledVector(d,.16+.08*r()).addScaledVector(up,h+.01));
    const petiole=C(0x52632c).lerp(C(0x91a359),.61*r());
    stalk.tube(stem.getPoints(20),.021,.0063,petiole,12);
    // Overlapping basal sheaths, papery brown outside and softer green on new stems.
    const bottom=idx===3||idx===6||idx===10;
    const stop=bottom?.43:.36+.19*(1+sin(seed));
    for(let i=0;i<=26;i++)for(let j=0;j<=16;j++){
      const t=i/26,f=j/8-1,q=Math.abs(f);
      const u=t*stop*(1-.46*q**3);
      const axis=stem.getTangent(u),along=stem.getPoint(u);
      const forward=cross.clone().cross(axis).normalize().negate();
      const angle=f*(2.48-2.27*t*t)+.21*sin(u*6+seed);
      const rad=.027-.018*u+.007*(1-t)*sin(Math.PI*t)+.004*(1-t)+.00044*cos(58*f+seed);
      const p=along.addScaledVector(forward,rad*cos(angle)).addScaledVector(cross,rad*sin(angle))
        .addScaledVector(d,(bottom?.048:.009)*t**5*(.92+.08*sin(f*16)));
      const c=C(bottom?0x845431:0x9ca66a).lerp(petiole,.55*t)
        .multiplyScalar((.19+.83*t**.65)*(.86+.12*cos(f*45)+.06*sin(f*27+seed)));
      c.lerp(C(0xa87239),(.19+.61*Number(bottom))*Math.max(0,(q-.84)/.16));
      const k=stalk.vertex(p,c,f,t);
      if(i&&j)stalk.quad(k-18,k-17,k,k-1);
    }
    const start=stem.v2;
    const blade=t=>start.clone().addScaledVector(d,l*(.55*t+.45*t*t)).addScaledVector(up,lift*t+4*b*t*(1-t)-.055*t**7)
      .addScaledVector(cross,.042*sin(4*t+seed)*t);
    const n=idx<3?146:96,m=idx<3?40:28;
    const splits=idx===0?[[.68,.64,1],[.37,.825,-1]]:age===1?[]:[[.34+.42*r(),.35+.46*r(),r()>.5?-1:1]];
    const tint=new T.Color().setRGB(...[[1.24,1.47,1.26],[.52,.62,.94],[.64,.70,1.22]][age]).lerp(C(tone),.13);
    for(let i=0;i<=n;i++){
      const t=i/n,s=sin(Math.PI*t),shape=pow(sin(Math.PI*pow(t,.845)),.68);
      for(let j=0;j<=m;j++){
        const f=j/m*2-1,q=Math.abs(f),sg=Math.sign(f);
        const u=t+(.129*q-.032*q*q)*s;
        const tangent=blade(u+.002).sub(blade(u-.002)).normalize();
        const side=cross.clone().applyAxisAngle(tangent,roll+twist*(u-.5)+.2*sin(u*5+a)+.21*sin(seed+u*7)*u*u);
        const norm=V().crossVectors(side,tangent).normalize();
        const size=w*(.003+shape)*(1+.065*sg*sin(5*t+seed)+q*(.012*sin(39*t+seed+sg)+.006*sin(91*t-sg)));
        const flute=sin(31*t+a+f*2)*.069+sin(54*t+seed-2*f)*.035+.009*sin(115*t+f);
        const ridge=.0048*pow(1-t,.63)*Math.exp(-q*q*320.);
        const point=blade(u).addScaledVector(side,size*f)
          .addScaledVector(norm,ridge+size*(.32*q-.55*f*f+flute*q*q+.09*f*f*f*sin(seed+8*t)+.008*sin(171*t-4*q)*q));
        let scar=0,skip=false;
        for(const [loc,str,sign] of splits){
          const line=Math.round(n*loc),hinge=i-line;
          if(hinge===0&&sign*(f-1/m)>str)skip=true;
          if(sign*f>str&&Math.abs(hinge+.5)<8){
            const rift=(q-str)/(1-str),fold=rift*rift*(1-Math.abs(hinge+.5)/8)**2,wing=hinge>=0?1:-1;
            point.addScaledVector(norm,wing*.013*fold);
            point.addScaledVector(tangent,wing*(.0028*fold-.36/n*(1-rift)));
            if(hinge===0||hinge===-1)scar=.38*rift;
          }
        }
        const color=tint.clone().multiplyScalar((.81+.38*t+.12*q)*(1+.024*sin(134*t)+.025*r()));
        if(q>.95)scar+=.21*pow(Math.max(0,sin(17*t+seed+sg)+.18*sin(75*t)),4);
        color.lerp(new T.Color(2.5,.57,.17),scar);
        states[age].push(t,f,seed);
        const k=mesh.vertex(point,color,.5+f*.492*(.12+.88*shape),.032+.935*u);
        if(i&&j&&!skip)mesh.quad(k-m-2,k-m-1,k,k-1);
        if(r()<.0014&&t>.09&&t<.92&&q<.92&&norm.y>0) drops.push([point,norm,.0009+.0027*r(),t,f,seed]);
      }
    }
  });
  // A young rolled spear. Its two surfaces unwind around an inclined axis.
  const budBase=V(.019,-.034,.073);
  const shaft=t=>budBase.clone().add(V(-.175*t*t,1.29*t,.124*t+.014*sin(t*4)));
  stalk.tube(Array.from({length:28},(_,i)=>shaft(i/27*.58)),.017,.009,C(0x788a44),12)
  for(let i=0;i<=72;i++)for(let j=0;j<=32;j++){
    const t=i/72,v=j/32,theta=7.39*v-2.8*t
    const radius=(.006+.014*v)*(.25+.75*sin(t*Math.PI)**.62)
    const p=shaft(.568+.432*t).add(V(radius*cos(theta),.045*v*t*t,radius*sin(theta)))
    const c=new T.Color().setRGB(.49,.65,1.1).multiplyScalar((.54+.53*v)*(.87+.26*t))
    states[1].push(t,v*2-1,2.1)
    const k=sets[1].vertex(p,c,.36+v*.34,.04+.91*t)
    if(i&&j)sets[1].quad(k-34,k-33,k,k-1)
  }
  const sheath=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,side:T.DoubleSide});
  sheath.defines={USE_UV:''};
  sheath.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float ridges=137.*vUv.x+vUv.y*1.95;
      float sharp=1.-smoothstep(.65,3.,fwidth(ridges));
      diffuseColor.rgb*=1.+(.16*sin(ridges)+.075*sin(ridges*2.7+.3))*sharp+.062*sin(31.*vUv.x);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.189,.072),.09*(1.-smoothstep(.09,.43,vUv.y)));
    `);
  };
  stalk.add(group,'Petioles',sheath);
  // Each lamina bends independently. Identical displacements run in the depth
  // pass and on the instanced drops so the contact points stay fixed.
  const windTime={value:0};
  function flex(obj,params,instanced=false){
    const Attr=instanced?T.InstancedBufferAttribute:T.BufferAttribute;
    obj.geometry.setAttribute('bladeState',new Attr(new Float32Array(params),3));
    obj.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
    for(const material of [obj.material,obj.customDepthMaterial]){
      const prior=material.onBeforeCompile,priorKey=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>priorKey+'-flex'+Number(instanced);
      material.onBeforeCompile=function(shader,renderer){
        prior.call(this,shader,renderer);
        shader.uniforms.windTime=windTime;
        const motion=`
          float tLeaf=bladeState.x,bank=bladeState.y,phaseLeaf=bladeState.z;
          float breeze=sin(1.84*windTime+phaseLeaf+.74*tLeaf)+.39*sin(2.94*windTime+3.1*phaseLeaf);
          float twist=.006*bank*sin(3.21*windTime+phaseLeaf+4.*tLeaf+bank*.35);
          vec3 travel=vec3(.011*breeze,.004*breeze+twist,-.006*breeze)*tLeaf*tLeaf;
        `;
        let vert='uniform float windTime;attribute vec3 bladeState;\n'+shader.vertexShader;
        if(!instanced&&material===obj.material){
          vert='varying vec3 leafCoords;\n'+vert.replace('#include <uv_vertex>', '#include <uv_vertex>\nleafCoords=bladeState;');
          shader.fragmentShader='varying vec3 leafCoords;\n'+shader.fragmentShader;
        }
        if(instanced){
          vert=vert.replace('#include <project_vertex>',motion+T.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', 'mvPosition.xyz+=travel; mvPosition=modelViewMatrix*mvPosition;'));
        }else vert=vert.replace('#include <begin_vertex>','#include <begin_vertex>\n'+motion+'transformed+=travel;');
        shader.vertexShader=vert;
      }
    }
  }
  sets.forEach((batch,k)=>flex(batch.add(group,'Strelitzia '+k,foliage(maps[k])),states[k]));

  if(drops.length){
    const droplets=new T.InstancedMesh(new T.SphereGeometry(1,12,8),new T.MeshPhysicalMaterial({
     color:0xbad59d,transparent:true,opacity:.43,roughness:.03,clearcoat:1,depthWrite:false}),drops.length);
    const stamp=new T.Object3D();
    drops.forEach(([p,n,sz],i)=>{
      stamp.position.copy(p).addScaledVector(n,.13*sz);stamp.scale.set(sz,.62*sz,sz*.87);
      stamp.quaternion.setFromUnitVectors(up,n);stamp.updateMatrix();droplets.setMatrixAt(i,stamp.matrix);
    });group.add(droplets);
    flex(droplets,drops.flatMap(d=>d.slice(3)),true);
  }
  return t=>windTime.value=t;
}
// Folded paired leaflets, also used for the fine outer sprays of the tree.
function leaflet(b,v,dir,side,color,bend,twist){
  // The axis follows the pinna's rachilla. Each pair gets its own roll,
  // tapered midrib and asymmetric rounded base, sharing a root on the stem.
  const length=dir.length(),axis=dir.clone().normalize();
  const normal=V().crossVectors(side,axis).normalize();if(normal.y<0)normal.negate();
  const vertex=(t,w)=>{
    const bank=side.clone().applyAxisAngle(axis,twist*(t-.3));
    const point=v.clone().addScaledVector(dir,t)
      .addScaledVector(bank,w+sin(Math.PI*t)*.19)
      .addScaledVector(normal,bend*4*t*(1-t)+length*.068*Math.abs(w));
    return b.vertex(point,color.clone().multiplyScalar((.57+.56*t+.09*Math.sin(t*5))*(w===0?1.12:1)),w,t);
  };
  const k=vertex(0,0);
  vertex(.16,-.71);vertex(.19,0);vertex(.225,.88);
  vertex(.45,-1);vertex(.475,0);vertex(.49,.94);
  vertex(.78,-.59);vertex(.75,0);vertex(.71,.66);
  vertex(1,0);
  b.tri(k,k+1,k+2);b.tri(k,k+2,k+3);
  for(const s of [1,4]) {
    const j=k+s;b.quad(j,j+3,j+4,j+1);b.quad(j+1,j+4,j+5,j+2);
  }
  b.tri(k+7,k+10,k+8);b.tri(k+8,k+10,k+9);
}
function fern(b,origin,size,r,n){
  const tone=C(0x20462b).lerp(C(0x9cae33),.17+.59*r());
  for(let i=0;i<n;i++){
    const a=2.4*i+r()*.65, d=V(cos(a),0,sin(a)),s=V(-sin(a),0,cos(a));
    const age=i/n,reach=size*(.35+.59*age+.21*r()), h=size*(.66+.23*r()-.43*age);
    const retract=size*(.06+r()*.18);
    const stem=new T.CubicBezierCurve3(origin,
      origin.clone().addScaledVector(up,h*.66).addScaledVector(d,reach*.18),
      origin.clone().addScaledVector(up,h*1.12).addScaledVector(d,reach*.68).addScaledVector(s,retract),
      origin.clone().addScaledVector(d,reach).addScaledVector(up,h*(.18+.8*(1-age))));
    const count=Math.ceil(10+5*r()),path=stem.getPoints(count*2),roll=r()-.5;
    const c=tone.clone().lerp(C(0xbdcc46),.25*(1-age)).multiplyScalar(.77+r()*.34);
    b.tube(path,.0048*size,.001*size,c.clone().lerp(C(0xb7af62),.38),3);
    for(let k=2;k<=count;k++)for(let sign of [-1,1]){
      const idx=2*k-(sign>0?1:0),t=idx/(count*2);
      const tangent=stem.getTangent(t);
      const offset=s.clone().applyAxisAngle(tangent,roll+.32*sin(4*t+a)+sign*.16);
      const len=size*(.037+.152*pow(sin(Math.PI*t),.79))*(.91+.18*r());
      const pinna=offset.multiplyScalar(sign*len*(.95-.52*t)).addScaledVector(tangent,len*(.32+.53*t));
      const across=V().crossVectors(tangent,s).cross(pinna).normalize().multiplyScalar(len*(.114+.052*r()));
      leaflet(b,path[idx],pinna,across,c.clone().multiplyScalar(.53+.62*t+.2*r()),len*(.04+r()*.094),.68*(r()-.47));
    }
  }
}
function plantedMaterial(canopy=false){
  const material=foliage();
  const before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>canopy?'foliage-oak-4':'foliage-fern-4';
  material.onBeforeCompile=shader=>{
    before(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float crossBlade=abs(vUv.x);
      float veinCoord=(vUv.y-.24*crossBlade+.045*crossBlade*crossBlade)*21.;
      float sharpness=1.-smoothstep(.2,.75,fwidth(veinCoord));
      float veins=sin(veinCoord*6.283185);
      float spine=1.-smoothstep(.008,.045+fwidth(crossBlade),crossBlade);
      diffuseColor.rgb*=1.+sharpness*(.075*veins+.13*pow(.5+.5*veins,8.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.32,.067),spine*.56*sharpness);
      diffuseColor.rgb*=1.+vec3(.38,.22,.07)*smoothstep(.75,1.,crossBlade);
    `);
  };
  return material;
}
function oakLeaf(b,p,d,across,color,cup){
  const point=(t,w,y)=>p.clone().addScaledVector(d,t).addScaledVector(across,w).addScaledVector(up,cup*y);
  const k=b.vertex(p,color.clone().multiplyScalar(.53),0,0);
  b.vertex(point(.28,-.85,.45),color.clone().multiplyScalar(.82),-.89,.23);
  b.vertex(point(.43,0,1.2),color.clone().multiplyScalar(1.21),0,.43);
  b.vertex(point(.29,.83,.61),color,.91,.29);
  b.vertex(point(.664,-.82,.97),color,-.88,.664);
  b.vertex(point(.684,.75,.73),color.clone().multiplyScalar(1.12),.89,.684);
  b.vertex(point(1,0,.1),color.clone().multiplyScalar(1.14),0,1);
  b.tri(k,k+1,k+2);b.tri(k,k+2,k+3);
  b.quad(k+1,k+4,k+6,k+2);b.quad(k+2,k+6,k+5,k+3);
}
function tree(scene){
  // Original generator states immediately after the first oak. Keep the
  // other three crowns unchanged when the near oak changes branch count.
  const leaves=batch(),nearBark=batch(true),farBark=batch();
  const farRandom=rng(4286033929),farSprigs=rng(1460075211);
  // Two independently grown oaks divide above the sill, leaving the pool's shaft of light clear.
  function oak(x,z,sign,scale,branchCount,near=false){
    const r=near?rng(2066):farRandom,sprigs=near?rng(3241):farSprigs,bark=near?nearBark:farBark;
    function pt(X,y,Z){return V(x+X*scale*(x>0?-1:1),y*scale-(z< -18?2.45:0),z+Z*scale*sign)}
    const trunk=new T.CatmullRomCurve3([
      pt(-.53,-3,.14),pt(-.08,.1,.18),pt(.05,1.35,-.07),pt(near?.36:.28,2.42,-.22),
      pt(near?.21:.25,3.54,near?-.47:-.58),pt(near?.67:.58,4.36,near?-.71:-.68),pt(.89,4.94,-1.12),
      pt(1.17,5.48,-1.35),pt(1.24,6.12,-1.78),pt(1.15,6.88,-1.63)
    ]).getPoints(near?152:38);
    bark.tube(trunk,.35*scale,.049,C(near?0xfff6e8:0xe5d6c6),near?64:19);
    function shoot(start,d,len,radius,level){
      let last=start;
      const path=[last];
      const bend=V(r()-.5,r()-.56,r()-.5).multiplyScalar(.34*len);
      for(let i=1;i<=4;i++){
        const p=start.clone().addScaledVector(d,len*i*.25).addScaledVector(bend,sin(Math.PI*i*.25));
        p.y+=len*(r()-.5)*(near?.122:.064);
        if(near){
          p.z+=.042*len*sin(i*3.4+start.y*13.);
          p.x+=.029*len*sin(i*2.7+start.x*12.);
        }
        if(p.z>-17. &&p.x>-5.55&&p.x<0&&p.y<4.53){if(start.y<4.35)p.x=-5.6;else p.y=4.53}
        path.push(p);
      }
      const smoothed=level>1?new T.CatmullRomCurve3(path).getPoints(8):path;
      if(near && level>1 && radius>.032){
        const base=smoothed[0],end=smoothed[3];
        const collar=[base,base.clone().lerp(end,.35),base.clone().lerp(end,.56),end];
        bark.tube(collar,radius*1.72,radius*.61,C(0xb9a892),13);
      }
      bark.tube(smoothed,radius,radius*(level?.45:.11),C(0xdac7ac).multiplyScalar(.66+r()*.43),level>1?8:4);
      if(level>0){
        for(let j=0;j<3;j++){
          const idx=4-j;
          const a=tau*r(),v=d.clone().multiplyScalar(.79).add(V(cos(a),r()*.95-.27,sin(a)).multiplyScalar(j?.94:.43)).normalize();
          shoot(path[idx],v,len*(.51+.225*r()),radius*(j?.48:.55),level-1);
        }
      }
      if(level<2){
        const tone=C(0x28512b).lerp(C(0xa5ad26),sprigs()**1.25);
        const count=level===0?23:9;
        for(let i=0;i<count;i++){
          const a=i*2.39+len*8,sz=.067+.123*sprigs();
          const t=.14+3.86*sprigs(),idx=Math.floor(t);
          const pos=path[idx].clone().lerp(path[idx+1],t-idx);
          const tip=V(cos(a),sprigs()-.29,sin(a)).multiplyScalar(sz).addScaledVector(d,sz*.42);
          oakLeaf(leaves,pos,tip,V(-sin(a),1.2*sprigs()-.6,cos(a)).multiplyScalar(sz*(.252+.112*sprigs())),tone.clone().multiplyScalar(.6+.65*sprigs()),sz*(.085+.18*sprigs()));
        }
      }
    }
    for(let i=0;i<branchCount;i++){
      const a=2.4*i+r()*.85;
      const idx=21+Math.floor((i/branchCount)*17);
      shoot(trunk[near?4*idx:idx],V(cos(a),r()*.55+.03,sin(a)*sign).normalize(),(1.17+r()*1.23)*scale,.074+.039*r(),3);
    }
    if(near){
    // One ascending scaffold and an unequal lateral, with a curved,
    // continuously tapering union instead of a ladder of opposed twigs.
    const scaffold=(k,points,radius,dir)=>{
      const curve=new T.CatmullRomCurve3([trunk[k],...points]).getPoints(32)
      bark.tube(curve,radius*scale,.039*scale,C(0xeee2cf),26)
      shoot(curve[32],dir.normalize(),1.05*scale,.044*scale,2)
      const outward=curve[24].clone().sub(curve[12]).normalize()
      shoot(curve[23],outward.add(V(-.31,.45,-dir.z*1.35)).normalize(),.82*scale,.035*scale,2)
    }
    scaffold(60,[pt(.14,2.77,-.05),pt(.05,2.93,.19),pt(-.08,3.04,.47),pt(-.19,3.33,.68),pt(-.13,3.73,.86),pt(-.27,3.99,1.18)],.151,V(-.3,.73,.77*sign))
    scaffold(77,[pt(.18,3.65,-.69),pt(.08,3.86,-.87),pt(-.21,4.14,-1.23),pt(-.31,4.39,-1.69),pt(-.49,4.84,-1.94)],.115,V(-.2,.53,-sign))
    shoot(trunk[152],V(.32,.94,-.35).normalize(),1.15,.048,2);
      return;
    }
    for(let i=0;i<5;i++){
      const a=sign*(i%2?-1:1);
      shoot(trunk[13+i],V(-.2+r()*.27,.33+.38*r(),a).normalize(),(.85+.91*r())*scale,.036+.021*r(),2);
    }
    shoot(trunk[38],V(.32,.94,-.35).normalize(),1.15,.048,2);
  }
  oak(-7.07,-.29,1,1.01,13,true);
  oak(-6.93,-10.65,-1,1.13,11);
  // Terraced garden below the parapet. Branches frame the valley from the sides.
  oak(-7.04,-21.95,1,.76,6);
  oak(7.46,-22.6,-1,.67,7);
  const wood=new T.TextureLoader().load('./assets/bark.jpg');
  wood.wrapS=wood.wrapT=T.RepeatWrapping;wood.anisotropy=4;wood.colorSpace=T.SRGBColorSpace;
  const nearWood=wood.clone();nearWood.anisotropy=8;nearWood.needsUpdate=true;
  const cortex=new T.MeshStandardMaterial({map:nearWood,bumpMap:nearWood,bumpScale:.058,vertexColors:true,roughness:.95});
  cortex.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 coarse=texture2D(map,vMapUv*vec2(.34,.32)+vec2(.32,.68)).rgb;
      float fissure=smoothstep(.067,.20,coarse.g);
      float lichen=smoothstep(.24,.44,coarse.g);
      diffuseColor.rgb*=mix(vec3(.21,.20,.17),vec3(1.58,1.54,1.49),fissure);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.35,.21),.55*lichen);
    `);
  }
  nearBark.add(scene,'Near oak',cortex);
  farBark.add(scene,'Oak limbs',new T.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.036,vertexColors:true,roughness:.89}));
  return leaves.add(scene,'Sun canopy',plantedMaterial(true));
}


// Slender sedges emerge from damp margins. The central spears stand upright;
// older blades recurve and turn ochre at their tips.
function sedge(b,origin,size,r,count,tone,broad=false){
  for(let i=0;i<count;i++){
    const a=2.4*i+r()*.68, d=V(cos(a),0,sin(a)),s=V(-sin(a),0,cos(a));
    const age=i/count,len=size*(.66+.48*r()),curl=(.33+age*.64)*(.89+.2*r());
    const w=len*(broad?.082+.04*r():.018+.016*r()),color=C(tone).multiplyScalar(.69+r()*.63);
    const twist=(r()-.47)*1.95, dry=r()<age*.31, n=broad?11:7;
    const start=origin.clone().addScaledVector(d,r()*size*.09);
    for(let j=0;j<=n;j++){
      const t=j/n;
      const center=start.clone().addScaledVector(d,len*t*curl*(.26+.73*t))
        .addScaledVector(up,len*(t*(1.015+.31*age)-curl*t*t*t*1.22));
      const width=w*(.025+pow(Math.max(0,sin(Math.PI*pow(t,broad?.88:.51))),broad?.75:.61));
      const c=color.clone().multiplyScalar(.22+.89*t);
      if(dry)c.lerp(C(0x9b6227),Math.max(0,(t-.73)*3.68));
      const across=s.clone().applyAxisAngle(d,twist*t).multiplyScalar(width);
      const k=b.vertex(center.clone().add(across),c,-1,t);
      b.vertex(center.clone().addScaledVector(up,-.31*width),c.clone().multiplyScalar(1.13),0,t);
      b.vertex(center.clone().sub(across),c,1,t);
      if(j){b.quad(k-3,k-2,k+1,k);b.quad(k-2,k-1,k+2,k+1)}
    }
  }
}

function bed(scene,x,z,w,d,h,stone,soil,randomSeed,near){
  const r=rng(randomSeed),t=.051;
  function segment(dx,dz,width,depth){
    const shape=new RoundedBoxGeometry(width,h,depth,1,.0055);
    const p=shape.attributes.position,u=shape.attributes.uv,n=shape.attributes.normal;
    for(let j=0;j<p.count;j++){
      const side=Math.abs(n.getX(j))>.6;
      u.setXY(j,(side?p.getZ(j)+dz:p.getX(j)+dx)*.72,(Math.abs(n.getY(j))>.5?p.getZ(j)+dz:p.getY(j))*.72);
    }
    const box=new T.Mesh(shape,stone);
    box.position.set(x+dx,h*.5,z+dz);box.castShadow=box.receiveShadow=true;scene.add(box);
  }
  for(const side of [-1,1]){
    segment((w-t)*.5*side,0,t,d);
    segment(0,(d-t)*.5*side,w-2*t,t);
  }
  const hw=w*.5-t,hd=d*.5-t;
  const earth=batch(),grit=batch(),litter=batch(),green=batch(),mulch=batch();
  const level=(X,Z)=>h-.017+.0047*cos(X*14+Z*9)+.0032*sin(39*Z-X*24)+.0023*cos(X*51+Z*11)
     +.0015*sin(X*83+Z*75);
  const point=(X,Z,y=0)=>V(x+X,level(X,Z)+y,z+Z);
  const sample=(margin=.03)=>[(2*r()-1)*(hw-margin),(2*r()-1)*(hd-margin)];
  const nx=near?48:26,nz=near?34:17;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const X=(i/nx*2-1)*(hw+.002),Z=(j/nz*2-1)*(hd+.002);
    const falloff=Math.max(0,Math.min(1,Math.min(hw-Math.abs(X),hd-Math.abs(Z))*21));
    const c=C(0xeee4d6).multiplyScalar((.47+.63*falloff)*(.76+.41*r()));
    const k=earth.vertex(point(X,Z),c,X*1.68+.37,Z*1.68+.43);
    if(i&&j)earth.quad(k-nx-2,k-1,k,k-nx-1);
  }
  earth.add(scene,'Damp loam',new T.MeshStandardMaterial({map:soil,bumpMap:soil,bumpScale:.006,roughness:.89,vertexColors:true}));

  // River gravel is irregular, partly buried, and darkened at its contact with the soil.
  function stonelet(X,Z,s,tone,b,elongation){
    const tilt=r()*tau,dx=cos(tilt),dz=sin(tilt),height=s*(.36+.44*r())*(b===mulch?.29:1);
    const n=s>.022?8:5, levels=s>.022?3:2;
    const phase=tau*r(),mottle=r();
    const top=b.vertex(point(X,Z,height),tone.clone().multiplyScalar(1.1),X*4,Z*4);
    for(let j=0;j<levels;j++){
      const k=j/(levels-1),radius=(levels===3?[.48,.9,1.02]:[.71,1])[j];
      for(let i=0;i<n;i++){
        const a=tau*i/n,rad=s*radius*(.97+.1*sin(3*a+phase)+.064*r());
        const l=rad*cos(a),q=rad*sin(a)*elongation;
        const u=X+l*dx-q*dz,v=Z+l*dz+q*dx;
        const y=height*(.84-.91*k*k+.11*sin(a+phase)+.07*r())-(k===1?.003:0);
        const c=tone.clone().multiplyScalar((1-.68*k*k)*(.89+.23*r()));
        const index=b.vertex(point(u,v,y),c,u*4+mottle,v*4);
        const edge=i===n-1?index-n+1:index+1;
        if(!j)b.tri(top,edge,index);else b.quad(index-n,edge-n,edge,index);
      }
    }
  }
  const colors=[0x6d6557,0x44423d,0x797267,0x403537,0x6d5f48,0x94897c,0x373a35];
  for(let i=0;i<(near?550:138);i++){
    const sz=(near?.004:.01)+r()**3*(i<45?.039:.013);
    let [X,Z]=sample(sz+.002);
    const c=C(colors[Math.floor(r()*colors.length)]).multiplyScalar(.58+.84*r());
    stonelet(X,Z,sz,c,grit,.5+.46*r());
  }
  grit.add(scene,'Wet gravel',new T.MeshStandardMaterial({vertexColors:true,roughness:.57,bumpMap:soil,bumpScale:.0026}));

  // Moss follows a few moist sheltered pockets instead of covering the whole bed.
  for(let i=0;i<(near?8:4);i++){
    const [X,Z]=sample(.07),width=.046+.061*r();
    const tone=C(0x343917).lerp(C(0x545e2e),r());
    for(let j=0;j<20;j++){
      const a=tau*r(),dist=width*Math.sqrt(r());
      const u=X+dist*cos(a),v=Z+dist*sin(a)*.64;
      if(Math.abs(u)>hw-.026||Math.abs(v)>hd-.026)continue;
      const sz=.009+.012*r();
      stonelet(u,v,sz,tone.clone().multiplyScalar(.61+.45*r()),mulch,.79+.2*r());
      for(let n=0;n<(near?11:4);n++){
        const lx=u+(r()-.5)*sz,lz=v+(r()-.5)*sz;
        const angle=tau*r(),rise=sz*(.45+.49*r()),s=.0012+.0019*r();
        const b=mulch.vertex(point(lx-s,lz),tone.clone().multiplyScalar(.31));
        mulch.vertex(point(lx+s,lz+s),tone.clone().multiplyScalar(.51));
        mulch.vertex(point(lx+s*cos(angle),lz+s*sin(angle),rise),tone.clone().multiplyScalar(1.16+.68*r()));
        mulch.tri(b,b+1,b+2);
      }
    }
  }
  const moss=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.92,bumpMap:soil,bumpScale:.003});
  moss.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vBumpMapUv=position.xz*4.6;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 turf=texture2D(bumpMap,vBumpMapUv).rgb;
      float fleck=smoothstep(.011,.148,turf.r);
      diffuseColor.rgb*=mix(vec3(.26,.26,.23),vec3(1.47,1.52,1.1),fleck);
    `);
  };
  mulch.add(scene,'Moss hummocks',moss);
  for(let i=0;i<(near?125:58);i++){
    const l=.017+.074*r(),[X,Z]=sample(l*.55),a=r()*tau;
    const s=i%5===0?.004+.007*r():.00055+.0014*r(),bow=r()*.013;
    const tone=C(0x654120).lerp(C(0xc9a56d),r()*.87);
    for(let j=0;j<=5;j++){
      const f=j/5,m=l*(f-.5),spread=.08+.92*sin(Math.PI*f);
      const u=X+m*cos(a)-sin(a)*bow*spread,v=Z+m*sin(a)+cos(a)*bow*spread;
      const y=.0005+.0024*sin(f*Math.PI);
      const k=litter.vertex(point(u-s*sin(a)*spread,v+s*cos(a)*spread,y),tone);
      litter.vertex(point(u+s*sin(a)*spread,v-s*cos(a)*spread,y+.001),tone.clone().multiplyScalar(.66));
      if(j)litter.quad(k-2,k-1,k+1,k);
    }
  }
  litter.add(scene,'Leaf litter',new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.81}));

  if(near){
    for(const [u,v,height,pinnae] of [[-.31,-.17,.23,5],[.29,.17,.265,7],[.03,-.21,.31,5],[-.2,.19,.207,6],[.34,-.16,.22,6]]){
      fern(green,point(u,v,-.009),height,r,pinnae);
    }
    for(let i=0;i<20;i++){
      const [u,v]=sample(.051);
      sedge(green,point(u,v,-.01),.076+.124*r(),r,8,i%3?0x6e8d37:0x376d38,i%4===0);
    }
  }else{
    for(let i=0;i<4;i++){
      const [u,v]=sample(.193);
      fern(green,point(u,v,-.012),.31+.37*r(),r,5);
    }
    for(let i=0;i<18;i++){
      const [u,v]=sample(.112);
      const tone=[0x658449,0x577469,0x96a053,0x899967][i%4];
      const size=i<4?.53+.29*r():.18+.26*r();
      sedge(green,point(u,v,-.018),size,r,i<4?18:11,tone,i<4||i%5===0);
    }
  }
  green.add(scene,'Fern beds',plantedMaterial());
}
export function garden(scene){
  const hero=new T.Group();hero.position.set(-.73,.085,.75);scene.add(hero);const bend=strelitzia(hero);
  const canopy=tree(scene);
  const slate=new T.TextureLoader().load('./assets/1.jpg');
  slate.colorSpace=T.SRGBColorSpace;slate.wrapS=slate.wrapT=T.RepeatWrapping;slate.anisotropy=4;
  const soil=new T.TextureLoader().load('./assets/soil.jpg');
  soil.colorSpace=T.SRGBColorSpace;soil.wrapS=soil.wrapT=T.RepeatWrapping;soil.anisotropy=4;
  const stone=new T.MeshStandardMaterial({color:0xb8b3a5,map:slate,bumpMap:slate,bumpScale:.0018,roughness:.65});
  bed(scene,-.6,.65,1.15,.85,.085,stone,soil,991,true);
  for(const sign of [-1,1])bed(scene,4*sign,-17,2.16,1.26,.17,stone,soil,1381+sign*97,false);
  return t=>{
    bend(t);hero.rotation.z=.002*sin(t*1.14)+.0015*sin(t*1.76);
    hero.rotation.x=.002*sin(t*.94);
    canopy.position.x=.0026*sin(t*1.39)+.0014*sin(t*1.94);
    canopy.position.z=.0025*sin(t*1.7);
  };
}

