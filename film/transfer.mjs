import fs from 'node:fs'
import http from 'node:http'
import {pipeline} from 'node:stream/promises'
// Local ephemeral receiver for binary geometry and high-bit-depth frame buffers.
export async function receiver(folder){
 fs.mkdirSync(folder,{recursive:true})
 const key=crypto.randomUUID()
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','http://127.0.0.1:8764')
  const name=req.url.slice(key.length+2)
  if(req.method!=='POST'||!req.url.startsWith('/'+key+'/')||!/^\w+\.(bin|json|png|half|jpg)$/.test(name)){res.writeHead(403);res.end();return}
  try{await pipeline(req,fs.createWriteStream(folder+'/'+name+'.part'));fs.renameSync(folder+'/'+name+'.part',folder+'/'+name);res.end('ok')}catch{res.destroy()}
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 return {url:'http://127.0.0.1:'+server.address().port+'/'+key+'/',close:()=>server.close()}
}
export async function exportScene(page){
 const dest=await receiver('work/cycles')
 try{
 await page.evaluate(async url=>{
  const {scene,sky,T}=window.cinema
  const send=async (name,bytes)=>{const r=await fetch(url+name,{method:'POST',body:new Blob([bytes])});if(!r.ok)throw Error('transfer '+name)}
  const data=[],objs=[]
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{if(o.isMesh&&o!==sky&&!o.isInstancedMesh&&o.visible)objs.push(o)})
  for(const o of objs){
   const g=o.geometry,m=o.material,attr=g.attributes
   const forest=!!attr.centerPoint
   const shader=m.isShaderMaterial
   if(m.isMeshBasicMaterial||(!o.name.startsWith('Valley')&&shader&&o.name!=='Vanity mirror'))continue
   const desc={id:data.length,name:o.name,world:o.matrixWorld.toArray(),col:m.color?.toArray()||[1,1,1],rough:m.roughness??.65,metal:m.metalness??0,emit:m.emissive?.toArray(),alpha:m.opacity,tag:m.customProgramCacheKey().slice(0,40),arrays:{}}
   const tex=m.map
   if(tex){
    desc.map=tex.image.src?.split('/').pop();desc.scale=tex.repeat.toArray()
    if(tex.image.toBlob){desc.map='label'+desc.id+'.png';await send(desc.map,await new Promise(r=>tex.image.toBlob(r)))}
   }
   const fields=forest?['centerPoint','shape','tint']:['position','normal','color','uv','tint','bladeState','index']
   let bytes=0,parts=[]
   for(const name of fields){
    const ar=name==='index'?g.index:attr[name]
    if(!ar)continue
    const a=name==='index'?new Uint32Array(ar.array):new Float32Array(ar.array)
    desc.arrays[name]=[bytes,a.length,ar.itemSize]
    parts.push(a);bytes+=a.byteLength
   }
   await send('geo'+desc.id+'.bin',new Blob(parts));data.push(desc)
  }
  await send('scene.json',JSON.stringify(data))
 },dest.url)
 }finally{dest.close()}
}
