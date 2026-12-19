import assert from 'node:assert/strict';
import {sqlite,mysql,read} from '../server/db.mjs';
import {api} from '../shared/api.mjs';
const meta=JSON.parse(read('data/catalog.json'));
export async function verify(db){
 let cookie='';
 const send=async(path,body,code=200,fromOther=false,method=body?'POST':'GET')=>{
   const headers={'Content-Type':'application/json',cookie:fromOther?'':cookie};
   const req=new Request('http://localhost/api/'+path,{method,headers,body:body?JSON.stringify(body):undefined});
   const r=await api(req,db,meta);const result=await r.json();
   if(r.headers.has('set-cookie')&&!fromOther)cookie=r.headers.get('set-cookie').split(';')[0];
   assert.equal(r.status,code,JSON.stringify(result).slice(0,90));
   return result;
 };
 const h=await send('health');console.log(h);assert.equal(h.documents,36);assert.equal(h.chunks,108);
 const c=await send('catalog');assert.equal(c.docs.length,36);assert.equal(c.tests,42);assert.equal(c.docs[0].sections.length,3);
 const a=await send('search',{q:'敦煌壁画体现了怎样的文化交流？'});assert.equal(a.cites[0],3);
 const b=await send('search',{q:'怎样让幕布上的影子动起来？',mode:'语义',top:3});assert.equal(b.cites[0],29);
 const d=await send('search',{q:'宣纸',mode:'关键词',category:'传统技艺',top:3});
 assert.ok(d.hits.length&&d.hits.every(r=>r.docId===12));
 assert.equal((await send('search',{q:'宣纸',mode:'关键词',category:'石窟造像'})).hits.length,0);
 assert.equal((await send('search',{q:'火星探测器燃料标准'})).type,'依据不足');
 await send('search',{q:' '},400);await send('search',{q:'壁画',top:123},400);
 await send('search',{q:"明清故宫 ' 引号、问号 ? 和反斜线 \\"});
 const history=await send('history');assert.equal(history.length,6);
 assert.equal((await send('history',null,200,true)).length,0);
 const ev=await send('evaluate');assert.equal(ev.length,3);assert.equal(ev[0].details.length,42);
 console.log(db.kind,'示例',a.cites,b.cites,d.cites,'历史',history.length,'评测',ev.map(s=>[s.mode,+s.hit.toFixed(3),+s.mrr.toFixed(3)]));
 await send('history',null,200,false,'DELETE');assert.equal((await send('history')).length,0);
 console.log(db.kind,'PASS');
 return JSON.stringify(ev);
}
const connection=await sqlite(':memory:');const s=await verify(connection);connection.close();
if(process.env.MYSQL_DEFAULTS_FILE||process.env.DB_DRIVER==='mysql'){
 const m=await verify(mysql());assert.equal(m,s);console.log('两端 126 组评测排名完全一致');
}
