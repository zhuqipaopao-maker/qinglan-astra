import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {loadFabrics} from './details.js'

export function accents(scene){
 const groups=new Map(),pi=Math.PI
 const {grain,cloth}=loadFabrics()
 const mat=(color,roughness=.55,metalness=0,opts={})=>new T.MeshStandardMaterial({color,roughness,metalness,...opts})
 const brass=mat(0xc39c5d,.28,.81),black=mat(0x28251f,.42,.49),ceramic=mat(0xebe6d6,.24),jade=mat(0x355d51,.22)
 const opal=mat(0xfdeac8,.31,0,{emissive:new T.Color(1.44,.828,.335)})
 const oak=mat(0xd0ecee,.47,0,{map:grain,bumpMap:grain,bumpScale:.001})
 const cotton=mat(0xece7d7,.88,0,{map:cloth,bumpMap:cloth,bumpScale:.001,side:T.DoubleSide})
 const limestone=mat(0xdcd4c2,.52,0,{map:new T.TextureLoader().load('./assets/stone.jpg')})
 limestone.map.colorSpace=T.SRGBColorSpace;limestone.map.anisotropy=6
 function put(m,g,x,y,z,rx=0,ry=0,rz=0){
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
  if(!groups.has(m))groups.set(m,[])
  groups.get(m).push(g.index?g.toNonIndexed():g)
 }
 const box=(m,x,y,z,w,h,d,r=.002,angle=0)=>put(m,new RoundedBoxGeometry(w,h,d,1,r),x,y,z,0,0,angle)
 const cyl=(m,x,y,z,r,h,rx=0,rz=0)=>put(m,new T.CylinderGeometry(r,r,h,36),x,y,z,rx,0,rz)
 // Chamfered coping, with expansion joints. Top proud of the deck by 4 mm.
 for(let s of [-1,1]){
  for(let i=0;i<20;i++)box(limestone,3.073*s,-.027,-.375-i*.75,.195,.062,.747,.005)
  for(let i=0;i<8;i++)box(limestone,-2.625+i*.75,-.027,s===1?.066:-15.066,.747,.062,.175,.005)
 }
 for(let i=0;i<8;i++)box(brass,0,-.18*(i+1)+.0006,-.33-i*.36,5.97,.002,.013,.0007)
 // Timber-lined portal, recessed brass shadow gaps, dry threshold.
 for(let x of [-1.238,.998]){
  box(oak,x,1.395,3.155,.054,2.79,.396,.005)
  box(brass,x,1.395,2.952,.032,2.79,.009)
 }
 box(oak,-.12,2.79,3.15,2.282,.061,.4,.004)
 box(brass,-.12,.003,3.159,2.18,.006,.034)
 for(let z of [-2.75,-6.23,-13.65]){
  box(black,5.615,1.76,z,.064,.42,.105,.012)
  for(let s of [-1,1]){
   cyl(brass,5.515,1.76+s*.245,z,.066,.049)
   box(brass,5.566,1.76+s*.18,z,.14,.026,.057)
  }
  cyl(opal,5.515,1.76,z,.049,.455)
  for(let i=0;i<18;i++)cyl(opal,5.515+.052*Math.sin(i*pi/9),1.76,z+.052*Math.cos(i*pi/9),.0035,.45)
 }
 // Quiet analog clock on the return wall, fixed to the scene's afternoon.
 const x=2.61,y=2.15
 cyl(black,x,y,2.954,.257,.079,pi/2);cyl(brass,x,y,2.91,.25,.016,pi/2)
 cyl(ceramic,x,y,2.897,.238,.012,pi/2)
 for(let i=0;i<60;i++){
  const a=i*pi/30
  box(black,x+.211*Math.sin(a),y+.211*Math.cos(a),2.889,.003+i%5*.0002,i%5?.011:.031,.004,.001,-a)
 }
 box(black,x,y+.095,2.88,.008,.207,.007)
 box(black,x-.057,y-.033,2.871,.015,.15,.008,.002,2*pi/3)
 cyl(brass,x,y,2.862,.015,.017,pi/2)
 // Hanging bath robe, wood pegs and ribbed shelf by the entry.
 box(oak,-2.83,1.77,2.963,2.37,.104,.067,.009)
 for(let i=0;i<6;i++)cyl(brass,-3.82+i*.397,1.77,2.87,.022,.143,pi/2)
 for(let [cx,span,drop] of [[-3.423,.51,.95],[-2.232,.59,1.23]]){
  const g=new T.PlaneGeometry(1,1,54,72),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=.5-p.getY(i),f=1-Math.exp(-v*5)
   p.setXYZ(i,span*u*(.11+.87*f)+.03*Math.sin(v*4),-.017*Math.cos(u*6)-drop*v+.048*Math.cos(8*u+.3)*v*v,-.043*Math.cos(u*28+.53*Math.cos(v*4))-.019*Math.sin(u*48+v*2)+.052*v)
  }
  g.computeVertexNormals();put(cotton,g,cx,1.798,2.812)
 }
 // A pair of thrown ceramic vessels on the deep window sill.
 for(let [z,scale,m] of [[-8.37,1,jade],[-8.708,.74,ceramic]]){
  const profile=[[0,0],[.087,0],[.101,.01],[.125,.09],[.116,.152],[.078,.214],[.057,.23],[.053,.29],[.058,.294],[.058,.303],[.048,.303],[.046,.237],[.025,.198],[0,.198]]
  put(m,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*scale,y*scale)),52),5.487,1.186,z)
 }
 for(const [m,gs] of groups){
  const obj=new T.Mesh(mergeGeometries(gs),m);obj.receiveShadow=true;obj.castShadow=m!==opal;obj.name='Pool finishes';scene.add(obj)
 }
}
