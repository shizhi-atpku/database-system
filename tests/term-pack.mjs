import assert from 'node:assert/strict';
import app from '../dist/server/index.js';
import {sqlite,read} from '../server/db.mjs';
import {initAdmin} from '../shared/admin.mjs';
import {editionOps,editionRows,upgradeEdition,upgradeStudies} from '../shared/edition.mjs';
import {readCorpus,retrieve} from '../shared/api.mjs';
import {inspect,publish,versions,hasTermPack} from '../shared/records.mjs';

const docs=JSON.parse(read('data/edition.json')),questions=JSON.parse(read('data/questions.json'));
const data=[await editionRows(docs,questions),await editionRows(docs,[],undefined,JSON.parse(read('data/studies.json')))];
const dbs=[await sqlite(':memory:'),await sqlite(':memory:')],sizes=[];
const [legacy,packed]=dbs;
packed.kind='Cloudflare D1';
for(const db of dbs){
 await initAdmin(db);
 const changes=async()=>+(await db.all('select total_changes() as n'))[0].n;
 const start=await changes();
 const ops=i=>{
  const batch=editionOps(data[i],db.kind,true);
  if(db===packed){
   assert(batch.length<50);
   assert(batch.every(([,p])=>p.every(v=>Buffer.byteLength(String(v))<100000)));
  }
  return batch;
 };
 const upgrade=async()=>{
  await upgradeEdition(db,()=>ops(0));
  await upgradeStudies(db,()=>ops(1));
 };
 await upgrade();
 const end=await changes();
 await upgrade();
 assert.equal(await changes(),end);
 sizes.push(end-start);
}
assert(sizes[1]<sizes[0]/4);
console.log('两轮文献扩充的 SQLite 行变更数（不含底稿与物理索引）',sizes);
legacy.kind='Cloudflare D1';
assert(!await hasTermPack(legacy));
const [a,b]=await Promise.all(dbs.map(db=>readCorpus(db,docs)));
assert.deepEqual(b,a);
for(const t of a.tests)assert.deepEqual(retrieve(t.q,b,docs),retrieve(t.q,a,docs));
for(const id of [1,10001,20001])assert.deepEqual((await inspect(packed,id)).words,(await inspect(legacy,id)).words);
assert(!await hasTermPack(legacy));
// 已完成导入的旧库即使当日不能写入，也应能冷启动和读取。
const DB={prepare(s){
 assert.match(s,/^select /i);
 const query=p=>({bind:(...v)=>query(v),first:async()=>(await legacy.all(s,p))[0],all:async()=>({results:await legacy.all(s,p)})});
 return query([]);
}};
const catalog=await app.fetch(new Request('https://example.invalid/api/catalog'),{DB});
assert.equal(catalog.status,200);
const result=await catalog.json();
assert.deepEqual([result.docs.length,result.versions,result.total],[100,208,1252]);
const previous=await readCorpus(legacy,docs,3);
const count=async db=>+(await db.all('select count(*) as n from term_pack'))[0].n;
for(const db of dbs){
 const [v]=await versions(db,1,docs);
 const sections=v.sections.map(({heading,text})=>({heading,text}));
 sections[0].text+='本地对照测试。';
 const n=db===legacy?0:await count(db);
 assert.equal((await publish(db,{doc:1,base:v.no,sections},docs,'2027-01-01 00:00:01')).version,5);
 const changed=await count(db);
 assert(changed>n&&changed<=n+sections.length);
 assert.equal((await publish(db,{doc:1,base:5,restore:v.no},docs,'2027-01-01 00:00:02')).version,6);
 assert((await count(db))<=changed+1);
 assert.deepEqual((await versions(db,1,docs)).map(x=>x.no),[6,5,4,3,2,1]);
 const restored=await count(db);
 sections[0].text+='第二处修改。';
 assert.equal((await publish(db,{doc:1,base:6,sections},docs,'2027-01-01 00:00:03')).version,7);
 assert.equal(await count(db),restored+1);
 assert.deepEqual(await readCorpus(db,docs,3),previous);
 assert.deepEqual(await db.all('pragma foreign_key_check'),[]);
 db.close();
}
console.log('PASS 全量词频、'+a.tests.length+' 道检索、片段明细、重复升级、版本复用与历史快照');
