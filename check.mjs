import {chromium} from 'playwright-core'
import {PNG} from 'pngjs'
import fs from 'node:fs'
fs.mkdirSync("work",{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
const page=await browser.newPage({viewport:{width:1152,height:648}})
page.on('console',m=>{if(m.type()==='error')process.exitCode=1;if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,1600))})
page.on('pageerror',e=>{console.error(e.stack);process.exitCode=1})
await page.goto('http://127.0.0.1:8764/?test')
await page.waitForFunction(()=>window.ready,null,{timeout:90000})
async function shot(name,cam,gi=1){
const data=await page.evaluate(([c,g])=>window.shot(c,g),[cam,gi])
const buf=Buffer.from(data.split(',')[1],'base64')
fs.writeFileSync('work/'+name+'.png',buf);return PNG.sync.read(buf).data}
await shot('roots',[-1.42,1.03,1.05,-1.14,-.91,36])
await shot('showerKit',[-4.35,1.52,-8,Math.PI/2,-.33,36])
await shot('tray',[-.27,1.17,6.485,2.733,-.29,36])
await shot('label',[-.545,1.04,6.476,3.126,-.112,36])
await shot('macro',[.29,1.52,1.18,.54,.007,36])
await shot('soap',[.808,1.03,6.48,3.16,-.285,36])
await shot('blade',[.29,1.52,1.18,.54,-.055])
await shot('bladeBack',[-1.40,1.52,.34,-1.59,-.19])
await shot('soil',[.24,1.52,1.12,1.,-1.11])
await shot('bottles',[-.545,1.52,6.45,3.126,-.67])
await shot('basin',[.44,1.52,6.46,2.83,-.765])
await shot('towels',[.948,1.52,6.465,3.11,-.765])
await shot('plant',[.54,1.30,1.63,.88,-.31])
await shot('tree',[.8,1.58,-1.7,1.22,.55])
await shot('lounge',[3.41,1.42,-1.95,-.46,-.49])
await shot('vanity',[.3,1.53,5.63,3.15,-.32])
const first=await shot('start',null)
if(!process.argv.includes('quick')){
 const off=await shot('skyOnly',null,0)
 let increase=0;for(let i=0;i<off.length;i+=4)increase+=first[i+1]-off[i+1]
 console.log('Mean green increase from bounced light',increase*4/off.length)
 if(increase<=0)process.exitCode=1
}
if(!process.argv.includes('quick')){
await shot('right',[3.65,1.52,-6.8,-1.05,-.05]);await shot('doorway',[.13,1.52,-1.81,3.102,-.05]);await shot('terrace',[0,1.52,-16.3,0,-.18]);await shot('wet',[1.9,.56,-4,.64,.06]);await shot('back',[2,1.55,-13,3.04,-.11])
await shot('feet',[3.5,1.55,-2.5,-.4,-1.23])
await shot('entry',[0,1.55,6,0,-.08])
await shot('shower',[-3.55,1.56,-4, .45,-.08])
for(const angle of [0,Math.PI]){
const a=await shot('door'+angle+0,[0,1.56,3.159995,angle,0]);const b=await shot('door'+angle+1,[0,1.56,3.160005,angle,0])
let sum=0,n=0;for(let i=0;i<a.length;i++){let d=Math.abs(a[i]-b[i]);sum+=d;if(d>10)n++}
console.log('door',angle,'mean',sum/a.length,'>10',n/a.length);if(sum/a.length>.15||n/a.length>.002)process.exitCode=1
}}
console.log(await page.evaluate(()=>window.stats()))
}finally{await browser.close()}
