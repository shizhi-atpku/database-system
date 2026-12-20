import http from 'node:http';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {read,root,sqlite,mysql} from './db.mjs';
import {initAdmin} from '../shared/admin.mjs';
import {upgradeStudies,editionRows,editionOps,upgradeEdition} from '../shared/edition.mjs';
import {api} from '../shared/api.mjs';
const env=process.env,port=+(env.PORT||18114),host=env.HOST||'127.0.0.1';
const localAdmin=host==='127.0.0.1'?crypto.randomUUID().replaceAll('-',''):null;
const db=env.DB_DRIVER==='mysql'?mysql():await sqlite(env.SQLITE_PATH||path.resolve(root,'runtime/heritage-v2.sqlite'));
db.managed=true;
await initAdmin(db);
if(localAdmin)console.log('仅供本机首次授权的登录码（重启后更换）',localAdmin);
const meta=JSON.parse(read('data/edition.json')),studies=JSON.parse(read('data/studies.json'));
for(const d of meta)d.kind=studies[d.id-1].kind;
await upgradeEdition(db,async include=>editionOps(await editionRows(meta,JSON.parse(read('data/questions.json')),include),db.kind,true));
await upgradeStudies(db,async()=>editionOps(await editionRows(meta,[],undefined,studies),db.kind,true));
const staticFiles={'/':['public/index.html','text/html'],'/admin.js':['public/admin.js','text/javascript'],'/app.js':['public/app.js','text/javascript'],'/style.css':['public/style.css','text/css'],'/mountain.jpg':['public/mountain.jpg','image/jpeg'],'/atlas.jpg':['public/atlas.jpg','image/jpeg'],'/icon.svg':['public/icon.svg','image/svg+xml']};
const health=await api(new Request('http://localhost/api/health'),db,meta);
console.log('数据检查',await health.text());
const server=http.createServer(async (req,res)=>{
 try{
  const origin=(env.PUBLIC_ORIGIN||('http://'+req.headers.host)),url=new URL(req.url,origin);
  if(url.origin!==origin||(!env.PUBLIC_ORIGIN&&host==='127.0.0.1'&&!['127.0.0.1','localhost'].includes(url.hostname))){res.writeHead(403).end();return}
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
  if(Object.hasOwn(staticFiles,url.pathname)){
    const [file,mime]=staticFiles[url.pathname];res.setHeader('Content-Type',mime+(mime.startsWith('image/')?'':'; charset=utf-8'));
    res.setHeader('Cache-Control',mime.startsWith('image/')?'public, max-age=86400':'no-cache');
    res.end(readFileSync(path.join(root,file)));return;
  }
  if(!url.pathname.startsWith('/api/')){res.writeHead(404).end();return}
  const chunks=[];let len=0;
  for await(const part of req){len+=part.length;if(len>24000){res.writeHead(413).end();return}chunks.push(part)}
  const headers=new Headers(req.headers);
  if(env.TRUST_PROXY==='1'&&req.headers.origin==='https://'+req.headers.host)headers.set('origin',origin);
  const request=new Request(url,{method:req.method,headers,body:len?Buffer.concat(chunks):undefined});
  const result=await api(request,db,meta,{...env,localAdmin});
  res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch(e){console.error('请求失败',e.message.slice(0,160));res.writeHead(500,{'content-type':'application/json;charset=utf-8'}).end(JSON.stringify({error:'数据库暂不可用，请检查服务连接。'}))}
});
server.listen(port,host,()=>console.log('遗迹智库 http://'+host+':'+port+'/   '+db.kind));
process.on('SIGINT',()=>server.close(()=>{db.close();process.exit()}));
