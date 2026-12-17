import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await b.newPage({viewport:{width:1280,height:840}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 await page.goto(pathToFileURL(process.cwd()+'/dist/Film.html').href,{timeout:90000})
 await page.waitForFunction(()=>document.querySelector('video').readyState>=2)
 await page.click('#play')
 await page.waitForFunction(()=>document.querySelector('video').currentTime>.25)
 await page.click('[data-frame="135"]')
 await page.waitForFunction(()=>document.querySelector('time').textContent.startsWith('135'))
 await page.keyboard.press('ArrowRight')
 await page.waitForFunction(()=>document.querySelector('time').textContent.startsWith('136'))
 const r=await page.locator('#split').boundingBox()
 await page.mouse.move(r.x+r.width*.5,r.y+r.height*.5);await page.mouse.down()
 await page.mouse.move(r.x+r.width*.63,r.y+r.height*.5);await page.mouse.up()
 const v=Number(await page.locator('#split').inputValue());assert(v>760&&v<860)
 if(await page.isVisible('#detail')){
   await page.click('#detail')
   await page.waitForFunction(()=>document.querySelector('#detail').textContent==='还原全景'&&document.querySelector('time').textContent.startsWith('135'))
   await page.screenshot({path:'work/cine/detail.png'})
   await page.click('#detail')
 }
 await page.screenshot({path:'work/cine/compare.png'})
 assert.deepEqual(errors,[]);console.log('Frame, seek, playback and slider passed',v)
}finally{await b.close()}
