import fs from 'node:fs'
fs.mkdirSync('work',{recursive:true})
import {chromium} from 'playwright-core'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',e=>{console.error(e);process.exitCode=1});
p.on('requestfailed',req=>{console.error('Failed asset',req.url().slice(0,100));process.exitCode=1})
p.on('request',req=>{if(/^https?:/.test(req.url()))throw Error('Unexpected online asset')})
p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,600));process.exitCode=1}})
await p.goto('file://'+process.cwd()+'/dist/Pool.html')
await p.waitForFunction(()=>window.ready,null,{timeout:90000})
await p.click('canvas');await p.keyboard.down('w')
const measure=()=>p.evaluate(()=>[window.stats(),performance.now(),!!document.pointerLockElement])
let a=await measure();await p.waitForTimeout(2000);await p.keyboard.up('w');let c=await measure();console.log(a,c,'fps',(c[0].frames-a[0].frames)*1000/(c[1]-a[1]))
if(a[0].cam[2]-c[0].cam[2]<.22)throw Error('Walking did not move the camera')
await p.keyboard.press('r')
await p.keyboard.down('z');await p.keyboard.down('c')
await p.waitForFunction(()=>window.stats().fov<36.25&&window.stats().cam[1]<1.05,null,{timeout:10000})
await p.waitForFunction(()=>!window.stats().fast,null,{timeout:5000})
console.log('near',await measure())
await p.keyboard.up('z');await p.keyboard.up('c')
await p.waitForFunction(()=>window.stats().fov>70.8&&window.stats().cam[1]>1.50,null,{timeout:10000})
await p.waitForFunction(()=>!window.stats().fast,null,{timeout:5000})
console.log('stand',await measure())
await p.keyboard.down('ArrowDown');await p.waitForTimeout(1100);await p.keyboard.up('ArrowDown');await p.screenshot({path:'work/walk.png'})
}finally{await b.close()}
