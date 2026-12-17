import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
const assets={}
for(const name of ['tray.jpg','young.jpg','mature.jpg','soil.jpg','1.jpg','oak.jpg','cloth.jpg','bark.jpg','canopy.jpg','leaf.jpg','stone.jpg','crete.jpg','glaze.jpg','gi.bin','gi.json']){
 const mime=name.endsWith('jpg')?'image/jpeg':'application/octet-stream'
 assets[name]='data:'+mime+';base64,'+read('assets/'+name).toString('base64')
}
const output=await build({entryPoints:['src/main.js'],format:'esm',bundle:true,minify:true,write:false,plugins:[{name:'inline',setup(b){
 b.onLoad({filter:/src\/(details|materials|entry|garden|hills|accents|apothecary)\.js$/},args=>{
 const contents=read(args.path,'utf8').replaceAll("'assets/'+i+'.jpg'","POOL_ASSETS[i+'.jpg']").replaceAll("'./assets/'+i+'.jpg'","POOL_ASSETS[i+'.jpg']").replaceAll("'./assets/2.jpg'","POOL_ASSETS['2.jpg']").replaceAll("'assets/gi.json'","POOL_ASSETS['gi.json']").replaceAll("'assets/gi.bin'","POOL_ASSETS['gi.bin']")
 return {contents:contents.replace(/['"](?:\.\/)?assets\/([\w.-]+\.jpg)['"]/g,(_,name)=>{if(!assets[name])throw Error(name);return "POOL_ASSETS['"+name+"']"}),loader:'js'}
 })
}}]})
let code=output.outputFiles[0].text.replaceAll('</script','<\\/script')
mkdirSync('dist',{recursive:true})
write('dist/Pool.html',read('index.html','utf8').replace('<script type=module src="./pool.js"></script>',()=>'<script type="module">const POOL_ASSETS='+JSON.stringify(assets)+';\n'+code+'</script>')+'\n<!--\n'+read('node_modules/three/LICENSE','utf8')+'\n-->')
