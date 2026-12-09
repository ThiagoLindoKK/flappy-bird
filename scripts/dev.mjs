// Servidor local para as duas APIs.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import handler from '../api/game.js';
import multi from '../api/multi.js';
try { process.loadEnvFile('.env.local'); } catch {}
const root=resolve('public'),port=Number(process.env.PORT||8080);
http.createServer(async(req,res)=>{
  if(req.url.startsWith('/api/')){
    let bytes=0,parts=[];
    for await(const chunk of req){bytes+=chunk.length;if(bytes>100000){res.writeHead(413);res.end();return;}parts.push(chunk);}
    req.body=Buffer.concat(parts).toString();res.status=code=>{res.statusCode=code;return res;};res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};
    await (req.url.startsWith('/api/multi')?multi:handler)(req,res);return;
  }
  try{const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)),file=resolve(root,name);if(!file.startsWith(root+'/'))throw Error();const data=await readFile(file);res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404);res.end('Not found');}
}).listen(port,'0.0.0.0',()=>console.log(`Flappy Natal: http://localhost:${port}`));
