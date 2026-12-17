import {chromium} from 'playwright-core'
import {PNG} from 'pngjs'
import fs from 'node:fs'
fs.mkdirSync("work",{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await b.newPage({viewport:{width:1280,height:720}})
 await page.goto('http://127.0.0.1:8764/?test')
 await page.waitForFunction(()=>window.ready,null,{timeout:90000})
 for(const s of [-1,1]){
  const shot=async dx=>{
    const c=[s*(1.3+dx),-.65,-7.2,-s*Math.PI/2,.22,58]
    const raw=await page.evaluate(c=>window.shot(c),c)
    const buf=Buffer.from(raw.split(',')[1],'base64')
    if(!dx) fs.writeFileSync('work/wall'+s+'.png',buf)
    return PNG.sync.read(buf).data
  }
  const a=await shot(0)
  for(const delta of [.00001,.0005]){
   const c=await shot(delta);let sum=0,count=0,large=0
   for(let y=167;y<366;y++)for(let x=112;x<1168;x++)for(let k=0;k<3;k++){
     const i=(1280*y+x)*4+k,d=Math.abs(a[i]-c[i]);sum+=d;large+=Number(d>10);count++
   }
   if(delta===.00001&&(sum/count>=.15||large/count>=.002))process.exitCode=1
   console.log(s,delta,'mean',sum/count,'>10',large/count)
  }
 }
} finally{await b.close()}
