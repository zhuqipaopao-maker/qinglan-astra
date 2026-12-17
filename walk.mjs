import fs from 'node:fs'
import {chromium} from 'playwright-core'
fs.mkdirSync("work",{recursive:true})
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',console.log);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,600))})
await p.goto('http://127.0.0.1:8764/')
await p.waitForFunction(()=>window.ready,null,{timeout:90000})
await p.click('canvas');await p.keyboard.down('w')
const measure=()=>p.evaluate(()=>[window.stats(),performance.now(),!!document.pointerLockElement])
let a=await measure();await p.waitForTimeout(2000);await p.keyboard.up('w');let c=await measure();console.log(a,c,'fps',(c[0].frames-a[0].frames)*1000/(c[1]-a[1]))
await p.keyboard.press('r');await p.keyboard.down('ArrowDown');await p.waitForTimeout(1100);await p.keyboard.up('ArrowDown');await p.screenshot({path:'work/walk.png'})
}finally{await b.close()}
