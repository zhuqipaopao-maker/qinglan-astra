import {chromium} from 'playwright-core'
import {camera} from './route.mjs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:960,height:540}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 page.on('request',r=>{if(r.url().startsWith('http'))errors.push('Online resource')})
 await page.goto(pathToFileURL(process.cwd()+'/dist/Pool.html').href,{timeout:120000})
 await page.waitForFunction(()=>window.ready,null,{timeout:100000})
 await page.keyboard.press('p')
 await page.waitForFunction(()=>window.stats().touring)
 await page.waitForFunction(()=>!window.stats().touring,null,{timeout:60000})
 const end=await page.evaluate(()=>window.stats().cam)
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
 assert(distance(end,camera(33))<.035)
 await page.screenshot({path:'work/cine/end.png'})
 await page.keyboard.press('p');await page.waitForFunction(()=>window.stats().touring)
 await page.keyboard.down('s');await page.waitForTimeout(600);await page.keyboard.up('s')
 assert.equal(await page.evaluate(()=>window.stats().touring),false)
 await page.keyboard.press('r')
 await page.waitForFunction(()=>Math.abs(window.stats().cam[0]-2.69)<.02)
 assert.deepEqual(errors,[])
 console.log('Offline camera route, interrupt, return and resources verified',end)
}finally{await browser.close()}
