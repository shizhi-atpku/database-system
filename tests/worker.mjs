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
const paper='宣纸用什么原料制作，为什么适合书画？';
const multi=await (await req('api/search',{...post,body:JSON.stringify({q:paper})})).json();
assert.deepEqual(multi.cites,[10067,10069]);
const past=await (await req('api/trace?id='+multi.id,{headers:{cookie}})).json();
assert.deepEqual(past.rounds[0].cites.map(s=>s.id),multi.cites);
// 同一问题换检索方式后，返回结果、历史记录和回放应一致。
for(const mode of ['关键词','语义','混合']){
 const body=JSON.stringify({q:'莫高窟藏经洞是哪一年发现的？',mode,top:6,style:'摘编'});
 const response=await req('api/search',{...post,body});
 assert.equal(response.status,200);
 const answer=await response.json();
 const trace=await(await req('api/trace?id='+answer.id,{headers:{cookie}})).json();
 const history=await(await req('api/history',{headers:{cookie}})).json();
 assert.equal(answer.mode,mode);assert.equal(trace.mode,mode);
 assert.equal(history.find(x=>x.id===answer.id).mode,mode);
 assert.equal(trace.hits.length,6);
 assert.deepEqual(trace.hits.map(h=>h.chunkId),answer.hits.map(h=>h.chunkId));
 assert.ok(trace.hits.some(h=>h.kwRank)===(mode!=='语义'));
 assert.ok(trace.hits.some(h=>h.vecRank)===(mode!=='关键词'));
 if(mode!=='混合')assert.ok(trace.hits.every((h,i)=>(mode==='关键词'?h.kwRank:h.vecRank)===i+1));
 assert.ok(answer.cites.length&&answer.cites.every(id=>trace.hits.some(h=>h.chunkId===id&&h.used)));
}
console.log('PASS 三种检索方式、单路排名、引用、回放和历史记录');
// 同一篇文献的不同段落可以分别回答两问。每个引文必须出现在本次检索结果中。
for(const mode of ['关键词','语义','混合']){
 for(const top of [3,6,10]){
  const body=JSON.stringify({q:paper,mode,top,style:'摘编'});
  const answer=await(await req('api/search',{...post,body})).json();
  assert.deepEqual(answer.cites,[10067,10069]);
  assert.equal(new Set(answer.hits.map(h=>h.chunkId)).size,top);
  const trace=await(await req('api/trace?id='+answer.id,{headers:{cookie}})).json();
  assert.deepEqual(trace.rounds[0].cites.map(s=>s.id),answer.cites);
  assert.ok(answer.cites.every(id=>trace.hits.some(h=>h.chunkId===id&&h.used)));
  if(mode!=='混合')assert.ok(trace.hits.every((h,i)=>mode==='关键词'?h.kwRank===i+1&&!h.vecRank:h.vecRank===i+1&&!h.kwRank));
 }
 const ask=async(q,category='')=>(await(await req('api/search',{...post,body:JSON.stringify({q,mode,category,top:3,style:'摘编'})})).json()).cites;
 assert.deepEqual(await ask('宣纸的原料是什么？为什么适合书法和绘画？','传统技艺'),[10067,10069]);
 assert.deepEqual(await ask('宣纸用什么原料制作？'),[10067]);
 assert.deepEqual(await ask('宣纸为什么适合书画？'),[10069]);
 assert.deepEqual(await ask(paper,'石窟造像'),[]);
 assert.deepEqual(await ask('莫高窟门票多少钱？'),[]);
}
console.log('PASS 复合问题、单问、专题限制与无依据问题');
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
 const input=JSON.parse(data.messages[1].content);
 if(input.question===paper){
  assert.deepEqual(input.evidence.map(e=>e.number),[1,2]);
  assert.match(input.evidence[0].text,/青檀树皮.*稻草/);
  assert.match(input.evidence[1].text,/吸水润墨.*书法.*绘画/);
  return Response.json({choices:[{message:{content:'以青檀树皮和稻草为原料 [1]。纸张吸水润墨，适合书画 [2]。'}}]});
 }
 return Response.json({choices:[{message:{content:'安徽泾县采用青檀树皮与稻草 [1]。'}}]});
};
try{
 const search=()=>deepSeekApp.fetch(new Request(url+'api/search',post),providerEnv).then(res=>res.json());
 const generated=await search();
 assert.equal(generated.type,'模型生成');
 assert.deepEqual(generated.cites,[10067]);
 for(const mode of ['关键词','语义','混合']){
  const body=JSON.stringify({q:paper,mode,style:'简答',top:6});
  const answer=await(await deepSeekApp.fetch(new Request(url+'api/search',{...post,body}),providerEnv)).json();
  assert.equal(answer.type,'模型生成');
  assert.deepEqual(answer.cites,[10067,10069]);
 }
 assert.equal(calls,4);
 d.prepare('update llm_daily_usage set requests=49').run();
 const reports=await Promise.all([search(),search()]);
 assert.deepEqual(reports.map(r=>r.type).sort(),['原文摘编（今日生成次数已用完）','模型生成'].sort());
 assert.equal(calls,5);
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
