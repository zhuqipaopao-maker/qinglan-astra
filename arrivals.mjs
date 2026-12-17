import fs from 'node:fs'
fs.mkdirSync('work',{recursive:true})
import {chromium} from 'playwright-core'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try {
 const p=await b.newPage({viewport:{width:1440,height:810}})
 p.on('pageerror',e=>{console.error(e.message.slice(0,250));process.exitCode=1})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,450));process.exitCode=1}})
 await p.goto('http://127.0.0.1:8764/#leaf')
 await p.waitForFunction(()=>window.ready)
 await p.click('canvas')
 for(const [name,x,z] of [['leaf',.29,1.18],['vanity',-.31,6.43]]){
   await p.evaluate(n=>location.hash=n,name)
   await p.waitForFunction(([x,z])=>Math.abs(window.stats().cam[0]-x)<.01&&Math.abs(window.stats().cam[2]-z)<.01,[x,z])
   await p.waitForTimeout(650)
   await p.screenshot({path:'work/live-'+name+'.png'})
   await p.keyboard.down('z');await p.waitForTimeout(500)
   await p.screenshot({path:'work/live-'+name+'-zoom.png'})
   await p.keyboard.up('z');await p.keyboard.down('a');await p.waitForTimeout(145);await p.keyboard.up('a')
   const pos=await p.evaluate(()=>window.stats().cam)
   console.log(name,pos)
   if(Math.hypot(pos[0]-x,pos[2]-z)<.023)throw Error('Movement failed')
 }
 await p.keyboard.press('r')
 await p.waitForFunction(()=>Math.abs(window.stats().cam[0]-2.69)<.01)
}finally{await b.close()}
