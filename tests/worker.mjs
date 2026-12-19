import {DatabaseSync} from 'node:sqlite';
import {read} from '../server/db.mjs';
import app from '../dist/server/index.js';
import assert from 'node:assert/strict';
const d=new DatabaseSync(':memory:');
d.exec('pragma foreign_keys=on;'+read('drizzle/0000_initial.sql'));
const DB={prepare(sql){
 const p=d.prepare(sql);
 const make=args=>({bind:(...v)=>make(v),all:async()=>({results:p.all(...args)}),first:async()=>p.get(...args),run:()=>p.run(...args)});
 return make([]);
},async batch(ops){
 d.exec('begin');try{for(const op of ops)op.run();d.exec('commit')}catch(e){d.exec('rollback');throw e}
}};
const url='https://example.invalid/';
const req=async(p,input={})=>app.fetch(new Request(url+p,input),{DB});
for(const p of ['','style.css','app.js','atlas.jpg','mountain.jpg','icon.svg'])assert.equal((await req(p)).status,200);
const h=await(await req('api/health')).json();assert.equal(h.chunks,108);
const cat=await req('api/catalog'),cookie=cat.headers.get('set-cookie').split(';')[0];
assert.equal((await cat.json()).docs.length,36);
const oldCount=d.prepare('select count(*) as n from citation').get().n;
const post={method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({q:'传统宣纸用什么原料制作？'})};
const a=await(await req('api/search',post)).json();assert.deepEqual(a.cites,[34]);
assert.equal((await(await req('api/history',{headers:{cookie}})).json()).length,1);
assert.equal((await(await req('api/history')).json()).length,0);
assert.equal((await req('api/search',{...post,headers:{...post.headers,origin:'https://other.invalid'}})).status,403);
assert.equal((await(await req('api/evaluate')).json()).length,3);
assert.equal((await req('api/history',{method:'DELETE',headers:{cookie}})).status,200);
assert.equal(d.prepare('select count(*) as n from citation').get().n,oldCount);
assert.deepEqual(d.prepare('pragma foreign_key_check').all(),[]);
console.log('PASS 已构建 Worker 的页面、资源、数据库初始化、检索、会话、评测和外键检查（本地 SQLite 模拟 D1 接口）');
