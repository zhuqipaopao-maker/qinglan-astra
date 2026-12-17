import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function traces(scene){
 let seed=9034
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const leaves=[],details=[]
 for(let i=0;i<97;i++){
  const x=i<40?3.14+rand()**2*2.35:i<71?-4.86+rand()*1.7:rand()*8-4
  const z=i<71?-(rand()**1.8)*15:.09+rand()*2.2
  const g=new T.PlaneGeometry(1,1,6,10),p=g.attributes.position,col=[]
  const len=.054+rand()*.1,hue=new T.Color().setHSL(.077+rand()*.095,.49+rand()*.36,.24+rand()*.24)
  for(let j=0;j<p.count;j++){
   const u=p.getX(j),v=p.getY(j),a=Math.pow(Math.max(0,Math.cos(v*Math.PI)),.78)
   p.setXYZ(j,u*len*.49*a,.002+len*(.09*Math.abs(u)+.14*v*v+.013*rand()),v*len)
   const c=hue.clone().multiplyScalar(u===0?1.28:.67+rand()*.41)
   col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.rotateY(rand()*6.28);g.translate(x,.001,z);g.computeVertexNormals();leaves.push(g)}
 const leaf=new T.Mesh(mergeGeometries(leaves),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5}))
 leaf.receiveShadow=leaf.castShadow=true;scene.add(leaf)
 for(let i=0;i<430;i++)details.push(new T.BoxGeometry(.091,.003,.006).translate(3.263,.005,-.033-i*.0348))
 for(let i=0;i<2;i++)details.push(new T.BoxGeometry(.009,.004,14.99).translate(3.217+.092*i,.004,-7.5))
 const channel=new T.Mesh(mergeGeometries(details),new T.MeshStandardMaterial({color:0xb6aea1,metalness:.69,roughness:.32}));channel.receiveShadow=true;scene.add(channel)
}
