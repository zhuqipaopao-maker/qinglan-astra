import http from 'node:http';import fs from 'node:fs';import {build} from 'esbuild'
http.createServer(async(req,res)=>{try{
let url=req.url.split('?')[0];if(url==='/')url='/index.html'
if(url==='/pool.js'){let a=await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false});res.setHeader('content-type','text/javascript');res.end(a.outputFiles[0].contents);return}
if(!/^\/(index.html|assets\/[\w.-]+)$/.test(url))throw Error()
let data=fs.readFileSync('.'+url);res.setHeader('content-type',url.endsWith('html')?'text/html':url.endsWith('jpg')?'image/jpeg':'application/octet-stream');res.end(data)
}catch(e){res.writeHead(404);res.end('missing')}}).listen(8764,'127.0.0.1')
