// Tiny local server: serves /public and runs /api/*.js (same handler shape Vercel uses). No dependencies.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
if(process.argv.includes('--offline')){process.env.ABYSS_OFFLINE='1';console.log('Offline mode: answering from data/offline/')}
const root=path.dirname(fileURLToPath(import.meta.url)),pub=path.join(root,'public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname.startsWith('/api/')){
    try{
      const name=u.pathname.slice(5).replace(/[^a-z0-9-]/gi,'');
      const mod=await import(pathToFileURL(path.join(root,'api',name+'.js')).href);
      req.query=Object.fromEntries(u.searchParams);
      res.status=c=>{res.statusCode=c;return res};
      res.json=o=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(o))};
      if(req.method==='POST'){let b='';for await(const c of req)b+=c;try{req.body=JSON.parse(b||'{}')}catch{req.body={}}}
      await mod.default(req,res);
    }catch(e){console.error(e);res.statusCode=500;res.setHeader('content-type','application/json');res.end(JSON.stringify({error:String(e.message||e)}))}
    return;
  }
  const f=path.join(pub,u.pathname==='/'?'index.html':u.pathname.slice(1));
  if(!f.startsWith(pub)){res.statusCode=403;return res.end('Forbidden')}
  try{const b=await readFile(f);res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');res.end(b)}
  catch{res.statusCode=404;res.end('Not found')}
}).listen(3000,()=>console.log('ABYSS running at http://localhost:3000'));
