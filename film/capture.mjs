import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {camera} from './route.mjs'
import {exportScene,receiver} from './transfer.mjs'
const mode=process.argv[2]||'proof', width=Number(process.env.WIDTH||(mode==='film'?3840:960)), height=width*9/16
const samples=Number(process.env.SAMPLES||(mode==='film'?8:1))
if(!Number.isInteger(samples)||samples<1)throw Error('SAMPLES must be a positive integer')
const out='work/'+(mode==='film'?'movie':'cine')
fs.mkdirSync(out,{recursive:true})
const cams=Array.from({length:990},(_,k)=>camera((k+.5)/30))
fs.writeFileSync('work/shot.json',JSON.stringify(cams))
const sink=mode==='film'?await receiver(out):null
const hdr=!!process.env.LINEAR
const ext=mode==='film'?(hdr?'.half':'.png'):'.jpg'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
try{
 const page=await b.newPage({viewport:{width,height},deviceScaleFactor:1})
 page.on('pageerror',e=>{console.error(e.message.slice(0,500));process.exitCode=1})
 page.on('console',m=>{if(m.type()==='error') {console.error(m.text().slice(0,650));process.exitCode=1}})
 await page.goto('http://127.0.0.1:8764/?test&cinema')
 await page.waitForFunction(()=>window.ready,null,{timeout:100000})
 console.log(await page.evaluate(()=>[document.querySelector('canvas').width,document.querySelector('canvas').height]))
 if(mode==='export'){await exportScene(page);process.exitCode=0}
 else {
 const frames=mode==='proof'?[527,540,579,612,660,689,714,742,765,787,797,800,802,805,810,823,840,863,890,915,930,950,970,989]:Array.from({length:Number(process.env.COUNT||990)},(_,i)=>i+Number(process.env.START||0))
 const then=Date.now()
 for(const k of frames){
   const path=out+'/'+String(k).padStart(4,'0')+ext
   if(mode==='film'&&fs.existsSync(path)&&!process.env.REDO&&(!hdr||fs.statSync(path).size===width*height*8))continue
   const samplesAt=Array.from({length:samples},(_,i)=>{const t=(k+.5+((i+.5)/samples-.5)*.49)/30;return [t-5+1.3,camera(t)]})
   const data=await page.evaluate(a=>window.cinema.frame(...a),[samplesAt,sink?.url,path.split('/').pop(),hdr])
   if(process.exitCode)throw Error('Renderer error on frame '+k)
   if(sink&&hdr&&fs.statSync(path).size!==width*height*8)throw Error('Incomplete frame '+k)
   if(!sink)fs.writeFileSync(path,Buffer.from(data.split(',')[1],'base64'))
   if(k%10===0||k===frames[0]||k===frames.at(-1))console.log(k,Math.round((Date.now()-then)*.001),'s',data.length??data)
 }
 }
} finally {sink?.close();await b.close()}
