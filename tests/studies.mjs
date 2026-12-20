import assert from 'node:assert/strict';
import {sqlite,read} from '../server/db.mjs';
import {initAdmin} from '../shared/admin.mjs';
import {editionOps,editionRows,upgradeEdition,upgradeStudies} from '../shared/edition.mjs';
import {readCorpus,retrieve} from '../shared/api.mjs';
import {review} from '../shared/search.mjs';
const docs=JSON.parse(read('data/edition.json')),questions=JSON.parse(read('data/questions.json')),studies=JSON.parse(read('data/studies.json'));
const db=await sqlite(':memory:');
await initAdmin(db);
await upgradeEdition(db,async include=>editionOps(await editionRows(docs,questions,include),db.kind,true));
const rows=await editionRows(docs,[],undefined,studies);
db.kind='Cloudflare D1';
const ops=editionOps(rows,db.kind,true);
assert(ops.length<50);
assert(ops.every(([,p])=>Buffer.byteLength(p[0])<100000));
const load=()=>upgradeStudies(db,()=>ops);
await db.all("create trigger block_study before insert on admin_log begin select raise(abort,'模拟写入失败');end");
await assert.rejects(load,/模拟写入失败/);
assert.equal((await db.all('select count(*) as n from document'))[0].n,50);
await db.all('drop trigger block_study');
await load();await load();
const c=await readCorpus(db,docs),old=await readCorpus(db,docs,3);
assert.deepEqual([c.docs.length,c.rows.length,c.tests.length],[100,1000,156]);
assert.deepEqual(await db.all('pragma foreign_key_check'),[]);
for(const d of studies){
 const saved=c.docs.find(a=>a.id===d.id);
 assert.equal(saved.source,d.source);
 assert.equal(saved.sections.length,14);
 assert.equal(new Set([d.source,d.extra[1],d.peer[1]]).size,3);
 assert(d.sections.every(s=>s.text&&s.heading&&!/NaN|undefined/.test(s.text)));
}
const {metrics,checks}=review({rows:c.rows,tests:c.tests,metadata:docs,previous:old.rows});
for(const x of checks)assert(!c.tests.some(t=>t.q===x.q));
for(const label of ['回归','留出']){const items=checks.filter(t=>t.set===label);console.log(label,items.filter(t=>t.ok).length,'/',items.length,items.filter(t=>!t.ok))}
console.log(metrics.map(t=>[t.mode,t.hit,t.mrr,t.ndcg]));
console.log('前三名未命中',metrics[0].details.filter(d=>!d.first).map(d=>d.q));
const ask=q=>retrieve(q,c,docs).ev;
for(const q of ['莫高窟藏经洞是哪一年发现的？','莫高窟位于哪里？始建于什么时候？为什么能够体现丝绸之路上的文化交流？','莫高窟和龙门石窟分别位于哪里？','莫高窟藏经洞是什么时候发现的，最初是什么用途？','莫高窟门票多少钱？','福建土楼与开平碉楼怎样发挥防御功能？','颐和园面积是多少？','北京中轴线有多长？','敦煌莫高窟的遗产区和缓冲区分别有多大？','宣纸用什么原料制作，为什么适合书画？'])console.log(q,ask(q).map(e=>e.id+' '+e.heading));
console.log('位置题', docs.filter(d=>ask(d.name+'在哪里？')[0]?.id!==d.locationChunk).map(d=>d.name));
console.log('名录题', docs.filter(d=>ask(d.name+'哪年列入名录？')[0]?.id!==d.sections[5].id).map(d=>d.name));

assert.deepEqual(ask('莫高窟位于哪里？始建于什么时候？为什么能够体现丝绸之路上的文化交流？').map(e=>e.id),[10004,10001,10003]);
assert.deepEqual(ask('颐和园面积是多少？').map(e=>e.id),[20143,20149]);
assert.equal(ask('莫高窟门票多少钱？').length,0);
assert.equal(ask('莫高窟藏经洞是哪一年发现的？')[0].id,10005);
assert.equal(retrieve('莫高窟藏经洞是哪一年发现的？',old,docs.slice(0,36)).ev.length,0);
for(const d of docs){
 assert.equal(ask(d.name+'在哪里？')[0]?.id,d.locationChunk,d.name);
 assert.equal(ask(d.name+'哪年列入名录？')[0]?.id,d.sections[5].id,d.name);
}
db.close();
console.log('PASS 百篇语料迁移、回滚、来源、分段和跨版本核对');
