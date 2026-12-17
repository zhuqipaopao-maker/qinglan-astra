import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {shadowPatch,contactFinish} from './details.js'

import {packaging} from './labels.js'
export function apothecary(scene){
 const groups=new Map(),pi=Math.PI,TAU=pi*2
 const standard=(color,roughness,metalness=0,opts={})=>new T.MeshStandardMaterial({color,roughness,metalness,...opts})
 const brass=standard(0xd5b27b,.26,.88),dark=standard(0x393834,.29,.12),rubber=standard(0x171410,.64)
 const amber=new T.MeshPhysicalMaterial({color:0x692d10,roughness:.185,clearcoat:1,clearcoatRoughness:.085})
 const cream=new T.MeshPhysicalMaterial({color:0xe9dfc8,roughness:.36,clearcoat:.32,clearcoatRoughness:.24})
 const lip=standard(0x29170c,.16,.22),contact=contactFinish()
 const rock=new T.TextureLoader().load('./assets/tray.jpg');rock.colorSpace=T.SRGBColorSpace;rock.anisotropy=8
 const tray=standard(0xffffff,.27,0,{map:rock,bumpMap:rock,bumpScale:.00019})
 tray.color.setRGB(3.35,3.54,3.68)
 // The luminous ring is narrower than a filtered cube-map sample. Intersect the
 // reflected ray with its plane and convolve the result with the finish's lobe.
 for(const finish of [amber,cream,dark,tray,brass]){
   finish.customProgramCacheKey=()=>'ringLight.v2.'+(finish===tray?'stone':finish===amber?'amber':'other')
   finish.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 V=normalize(vViewPosition);
       vec3 N=inverseTransformDirection(normal,viewMatrix);
       vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
       vec3 P=cameraPosition-inverseTransformDirection(V,viewMatrix)*length(vViewPosition);
       vec3 delta=vec3(.167,1.791,7.408)-P;
       float run=delta.z/max(.035,R.z);
       float distRing=abs(length(R.xy*run-delta.xy)-.666);
       float sigma=.014+.9*roughnessFactor*roughnessFactor*run;
       float imageRing=exp(-distRing*distRing/(sigma*sigma))*.014/sigma*smoothstep(.03,.13,R.z);
       float F=.04+.96*pow(1.-clamp(dot(normal,V),0.,1.),5.);
       outgoingLight+=vec3(1.,.69,.34)*imageRing*F*5.;
       outgoingLight+=vec3(.98,.84,.69)*diffuseColor.rgb*(.079+.107*max(0.,dot(N,normalize(delta))));
       ${finish===tray?`
        // Glossy green marble. Sample a rough ray cone against the three
        // physical bottle profiles, fading the reflection at the far shoulder.
        if(N.y>.7 && abs(P.y-.8785)<.002){
          vec3 image=vec3(0.);
          float coverage=0.,shadowFactor=1.;
          for(int b=0;b<3;b++){
            vec2 centre=b==0?vec2(-.664,7.094):b==1?vec2(-.548,7.055):vec2(-.416,7.084);
            float radius=b==0?.043:b==1?.039:.052;
            float top=b==0?.177:b==1?.153:.083;
            vec2 from=P.xz-centre;
            float gap=max(0.,length(from)-radius);
            shadowFactor*=1.-.54*exp(-gap*177.);
            float spread=1.-smoothstep(radius*.67,radius*1.95,length(from-vec2(-.016,.01)));
            shadowFactor*=1.-.2*spread;
            float runXZ=max(.001,dot(R.xz,R.xz));
            float centreD=max(0.,-dot(from,R.xz)/runXZ);
            float miss=length(from+R.xz*centreD);
            float blur=.002+centreD*.146;
            float nearD=centreD-sqrt(max(0.,radius*radius-miss*miss)/runXZ);
            float y=R.y*nearD;
            float vis=(1.-smoothstep(radius-blur,radius+blur,miss))*smoothstep(-.006,.002,y)*(1.-smoothstep(top*.78,top*1.16,y));
            vec3 materialCol=b==1?vec3(.53,.43,.32):vec3(.128,.032,.011);
            vec3 paperCol=b==1?vec3(.02,.06,.044):vec3(.59,.51,.36);
            float label=smoothstep(.011,.034,y)*(1.-smoothstep(.59*top,.78*top,y));
            image+=mix(materialCol,paperCol,label)*vis;
            coverage+=vis;
          }
          outgoingLight=mix(outgoingLight,image*.47,min(coverage,1.)*min(.31,.062+.48*F))*shadowFactor;
        }` : ''}
       ${finish===amber?`
         float cosEye=clamp(dot(normal,V),0.,1.);
         float bottom=smoothstep(.878,.896,P.y);
         vec3 attenuation=exp(-vec3(1.12,2.77,4.35)*(.35+cosEye*1.6));
         outgoingLight+=vec3(.161,.152,.093)*attenuation*bottom*(.64+.36*N.y);
         outgoingLight*=.65+.35*bottom;
       ` : ''}
       #include <opaque_fragment>
     `)
   }
 }
 const pos=new T.Vector3(),rot=new T.Matrix4()
 function put(g,m,x,y,z,rx=0,ry=0,rz=0){
   g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z).applyMatrix4(rot)
   if(!groups.has(m))groups.set(m,[])
   groups.get(m).push(g.index?g.toNonIndexed():g)
 }
 function box(m,x,y,z,w,h,d,r,rx=0){put(new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z,rx)}
 function cylinder(m,y,r,h,z=0,x=0,n=56){put(new T.CylinderGeometry(r,r,h,n),m,x,y,z)}
 function turn(m,pts){put(new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),80),m,0,0,0)}
 function ring(m,y,r,t=.0007){put(new T.TorusGeometry(r,t,8,72),m,0,y,0,pi/2)}
 function stain(x,y,z,w,d,a){put(shadowPatch(w,d,a),contact,x,y,z,-pi/2)}
 const X=-.536,Z=7.075
 rot.makeTranslation(X,.8525,Z)
 stain(0,.0004,0,.68,.39,.66)
 box(brass,0,.0055,0,.436,.009,.222,.004)
 box(tray,0,.0165,0,.45,.019,.235,.007)
 for(let s of [-1,1]){
  box(tray,0,.029,s*.112,.45,.014,.011,.004)
  box(tray,s*.219,.029,0,.012,.014,.218,.004)
  box(brass,0,.021,s*.1175,.433,.0015,.001,.0004)
 }
 for(let i=0;i<3;i++){
  const r=[.043,.039,.052][i],h=[.177,.153,.083][i]
  const x=X+[-.128,-.012,.12][i],z=Z+[.019,-.020,.009][i]
  rot.makeRotationY([.24,-.24,.08][i]).setPosition(pos.set(x,.8785,z))
  stain(0,.0003,0,r*3.1,r*3.1,.95);stain(.016,.0005,-.016,r*3.5,r*3.8,.61)
  const mat=i===1?cream:amber
  const shoulder=i===2?.012:.028
  const curve=[[0,.001],[r-.009,.001],[r-.005,.0004],[r-.002,.0016],[r-.0005,.004],[r,.008],[r,h-shoulder]]
  for(let j=1;j<=14;j++){
   let a=j/14*pi*.5
   curve.push([(i===2?.044:.016)+(r-(i===2?.044:.016))*Math.cos(a),h-shoulder+shoulder*Math.sin(a)])
  }
  turn(mat,[...curve,[i===2?.044:.016,h+.009],[0,h+.009]])
  ring(mat,.007,r-.0002,.00052)
  const paper=standard(0xffffff,.68,0,{map:packaging(i)})
  const band=i===2?.051:i===0?.104:.094
  const wrap=new T.CylinderGeometry(r+.00044,r+.00044,band,120,1,true,0,TAU-.008)
  put(wrap,paper,0,(h-shoulder+.008)*.5,0)
  if(i===2){
    cylinder(lip,h+.003,.049,.008)
    cylinder(brass,h+.014,.0515,.019)
    cylinder(dark,h+.024,.0498,.002)
    ring(brass,h+.025,.048,.0009)
    for(let k=0;k<90;k++)cylinder(brass,h+.014,.00056,.014,.0515*Math.cos(k*TAU/90),.0515*Math.sin(k*TAU/90),5)
    continue
  }
  rot.multiply(new T.Matrix4().makeRotationY(i===0?.34:-.25))
  cylinder(lip,h+.003,.018,.006)
  cylinder(dark,h+.014,.0195,.021)
  ring(brass,h+.006,.01945,.00072)
  for(let k=0;k<66;k++)cylinder(dark,h+.015,.00046,.015,.0195*Math.cos(k*TAU/66),.0195*Math.sin(k*TAU/66),5)
  cylinder(dark,h+.025,.014,.003)
  cylinder(brass,h+.035,.007,.018)
  cylinder(dark,h+.043,.012,.009)
  box(dark,0,h+.05,-.005,.027,.012,.034,.005)
  box(dark,0,h+.0485,-.035,.015,.009,.047,.0037,-.105)
  cylinder(dark,h+.043,.0069,.009,-.055)
  cylinder(brass,h+.0384,.0042,.0012,-.055)
  cylinder(rubber,h+.0376,.0028,.001,-.055)
 }
 for(const [m,gs] of groups){
  const obj=new T.Mesh(mergeGeometries(gs),m);obj.castShadow=!m.transparent;obj.receiveShadow=true;obj.name='Vanity · bathing collection'
  scene.add(obj);gs.forEach(g=>g.dispose())
 }
}
