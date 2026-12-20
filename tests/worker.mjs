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
for(const p of ['','style.css','app.js','admin.js','atlas.jpg','mountain.jpg','icon.svg'])assert.equal((await req(p)).status,200);
const h=await(await req('api/health')).json();assert.equal(h.chunks,1000);
const cat=await req('api/catalog'),cookie=cat.headers.get('set-cookie').split(';')[0];
assert.equal((await cat.json()).docs.length,100);
const oldCount=d.prepare('select count(*) as n from citation').get().n;
const post={method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({q:'传统宣纸用什么原料制作？'})};
const a=await(await req('api/search',post)).json();assert.deepEqual(a.cites,[10067]);
assert.equal((await(await req('api/history',{headers:{cookie}})).json()).length,1);
assert.equal((await(await req('api/history')).json()).length,0);
assert.equal((await req('api/search',{...post,headers:{...post.headers,origin:'https://other.invalid'}})).status,403);
assert.equal((await req('api/evaluate')).status,403);
assert.equal((await req('api/evaluate?review=1&client=1')).status,403);
const multi=await (await req('api/search',{...post,body:JSON.stringify({q:'宣纸用什么原料制作，为什么适合书画？'})})).json();
assert.deepEqual(multi.cites,[10067,10069]);
const past=await (await req('api/trace?id='+multi.id,{headers:{cookie}})).json();
assert.deepEqual(past.rounds[0].cites.map(s=>s.id),multi.cites);
assert.equal((await req('api/history',{method:'DELETE',headers:{cookie}})).status,200);
assert.equal(d.prepare('select count(*) as n from citation').get().n,oldCount);
assert.deepEqual(d.prepare('pragma foreign_key_check').all(),[]);
const deepSeekApp=(await import('../dist/server/index.js?deepseek-test')).default;
const providerEnv={DB,DEEPSEEK_API_KEY:'test-only',AI:{run:()=>{throw Error('Cloudflare AI should not be selected')}}};
const realFetch=globalThis.fetch;
let calls=0;
globalThis.fetch=async(target,init)=>{
 calls++;
 assert.equal(target,'https://api.deepseek.com/chat/completions');
 assert.equal(init.headers.Authorization,'Bearer test-only');
 const data=JSON.parse(init.body);
 assert.equal(data.model,'deepseek-flash');
 assert.deepEqual(data.thinking,{type:'disabled'});
 return Response.json({choices:[{message:{content:'安徽泾县采用青檀树皮与稻草 [1]。'}}]});
};
try{
 const search=()=>deepSeekApp.fetch(new Request(url+'api/search',post),providerEnv).then(res=>res.json());
 const generated=await search();
 assert.equal(generated.type,'模型生成');
 assert.deepEqual(generated.cites,[10067]);
 d.prepare('update llm_daily_usage set requests=49').run();
 const reports=await Promise.all([search(),search()]);
 assert.deepEqual(reports.map(r=>r.type).sort(),['原文摘编（今日生成次数已用完）','模型生成'].sort());
 assert.equal(calls,2);
 console.log('PASS DeepSeek 模型选择、引文记录与并发额度上限');
}finally{globalThis.fetch=realFetch}
console.log('PASS 已构建 Worker 的页面、资源、数据库初始化、检索、会话、评测和外键检查（本地 SQLite 模拟 D1 接口）');

const fail=message=>app.fetch(new Request(url+'api/health'),{DB:{prepare(){throw Error('D1_ERROR: '+message)}}});
const limited=await fail("Your account has exceeded D1's free tier daily row read limit.");
assert.equal(limited.status,429);
assert(+limited.headers.get('Retry-After')>0&&+limited.headers.get('Retry-After')<=86400);
assert.match((await limited.json()).error,/读取额度已用完.*08:00/);
for(const msg of ['Exceeded maximum account storage limit','Too many SQL variables','SQLITE_BUSY']){
 const response=await fail(msg);
 assert.equal(response.status,503);
 assert.equal((await response.json()).error,'数据库暂不可用，请稍后重试');
}
console.log('PASS 日读取额度、重试时间与其他故障分开处理');
