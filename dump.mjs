import {boxes} from './src/art.js'
import fs from 'node:fs'
fs.mkdirSync('work',{recursive:true})
const proxies=[],wood=[.32,.156,.064],leaf=[.095,.245,.052],linen=[.62,.55,.41],metal=[.22,.19,.16]
function proxy(c,d,a){proxies.push([...c,...d,...a])}
// Loose furniture and vegetation occlude and return diffuse light only.
// Direct visibility still uses the original detailed meshes.
proxy([-.6,.067,.65],[1.13,.098,.84],[.14,.097,.055])
for(const x of [-4,4])proxy([x,.245,-17],[2,.29,1.1],leaf)
for(let i=0;i<4;i++){
 let t=(i-1.5)*.49
 proxy([4.69+.45*t,.265,-4.53-.89*t],[.75,.174,.47],wood)
 proxy([4.69+.45*t,.399,-4.53-.89*t],[.78,.11,.47],linen)
}
proxy([5.04,.23,-3.12],[.36,.40,.36],wood)
proxy([-.12,.615,7.14],[2.12,.47,.65],wood)
proxy([.167,.917,7.027],[.381,.121,.381],[.79,.74,.68])
proxy([.98,.954,7.109],[.32,.19,.3],linen)
for(const [x,h] of [[-.664,.19],[-.548,.17],[-.416,.1]])proxy([x,.88+h/2,7.07],[.082,h,.081],metal)
proxy([3.41,1.32,7.26],[3.72,2.25,.46],wood)
proxy([-2.46,.38,6.8],[3,.16,.44],wood)
proxy([-4.69,.32,-10.52],[.46,.55,1.43],wood)
proxy([-4.88,1.31,-8],[.13,.18,.38],metal)
for(let j=0;j<20;j++)proxy([-4.82,1.62,-11.99-.18*j],[.19,3.24,.088],wood)
for(let i=0;i<43;i++)proxy([.36+i*.126,3.97,-6.4],[.093,.071,18.99],wood)
for(let j=0;j<31;j++)proxy([5.72,2.22,-6.91-.183*j],[.067,2.12,.052],wood)
// Fit small axis-aligned clusters of the near leaves from the exported vertices.
if(fs.existsSync('work/cycles/scene.json')){
 for(const o of JSON.parse(fs.readFileSync('work/cycles/scene.json')).filter(o=>o.name.startsWith('Strelitzia'))){
  const file=fs.readFileSync('work/cycles/geo'+o.id+'.bin'),[off,count]=o.arrays.position
  const p=new Float32Array(file.buffer,file.byteOffset+off,count),cells=new Map()
  for(let i=0;i<count;i+=3){
   const c=[0,1,2].map(j=>p[i+j]+o.world[12+j]),key=c.map(v=>Math.floor(v/.24)).join(',')
   if(!cells.has(key))cells.set(key,[c.slice(),c.slice(),0])
   const val=cells.get(key);val[2]++
   for(let j=0;j<3;j++){val[0][j]=Math.min(c[j],val[0][j]);val[1][j]=Math.max(c[j],val[1][j])}
  }
  for(const [a,b,n] of cells.values())if(n>38)proxy(a.map((x,j)=>(x+b[j])/2),a.map((x,j)=>Math.max(.012,(b[j]-x)*.75)),leaf)
 }
 fs.writeFileSync('assets/bounce.json',JSON.stringify(proxies))
}
fs.writeFileSync('work/boxes.json',JSON.stringify(boxes.map(b=>b.slice(0,9))))
