import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const revision=process.argv.includes('--revision')
const [left,right]=revision?['work/v4/first.mp4','dist/SDR.mp4']:['dist/SDR.mp4','dist/Cycles.mp4']
let template=fs.readFileSync('film/player.html','utf8')
if(revision)template=template.replace('自研引擎','上一版').replace('Cycles','本轮').replace('逐帧对照','自研版逐帧对照')
execFileSync('ffmpeg',['-v','error','-y','-threads','3','-i',left,'-i',right,'-filter_complex','[0:v]scale=1280:720:flags=lanczos,setsar=1[a];[1:v]scale=1280:720:flags=lanczos,setsar=1[b];[a][b]vstack=shortest=1[out]','-map','[out]','-map','0:a','-c:a','copy','-c:v','libx264','-threads','4','-crf','15','-preset','fast','-movflags','+faststart','work/compare-shot.mp4'])
const details={}
if(revision){
 for(const [frame,x,y] of [[12,780,740],[96,1380,560],[135,790,380],[228,1500,1240]]){
   details[frame]=[left,right].map(file=>execFileSync('ffmpeg',['-v','error','-ss',String((frame-1)/30),'-i',file,'-frames:v','1','-vf',`crop=1280:720:${x}:${y}`,'-q:v','1','-f','image2pipe','-c:v','mjpeg','-'],{maxBuffer:4000000}).toString('base64'))
 }
}
template=template.replace('/*DETAILS*/{}',()=>JSON.stringify(details))
fs.writeFileSync('dist/Film.html',template.replace('__EMBEDDED__',()=>fs.readFileSync('work/compare-shot.mp4').toString('base64')))
