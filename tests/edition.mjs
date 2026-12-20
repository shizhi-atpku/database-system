import assert from 'node:assert/strict';
import {sqlite,read} from '../server/db.mjs';
import {initAdmin} from '../shared/admin.mjs';
import {editionOps,editionRows,upgradeEdition} from '../shared/edition.mjs';
import {digest,versions,publish} from '../shared/records.mjs';
import {readCorpus,chooseEvidence} from '../shared/api.mjs';
import {search,evaluate} from '../shared/search.mjs';
const docs=JSON.parse(read('data/edition.json')),questions=JSON.parse(read('data/questions.json'));
const db=await sqlite(':memory:');
await initAdmin(db);
const upgrade=()=>upgradeEdition(db,async include=>editionOps(await editionRows(docs,questions,include),db.kind,true));
await upgrade();await upgrade();
const c=await readCorpus(db,docs);
assert.equal(c.docs.length,50);assert.equal(c.tests.length,56);assert.equal(c.rows.length,300);
assert.deepEqual(await db.all('pragma foreign_key_check'),[]);
assert.equal((await db.all('select count(*) as n from admin_log'))[0].n,50);
for(const doc of c.docs){
 const vs=await versions(db,doc.id,docs);
 assert.equal(vs.length,doc.id<=36?4:1);
 assert.equal(vs.filter(v=>!v.to).length,1);
 assert.equal(await digest(doc.sections.map(s=>s.text).join('\n')),vs[0].digest);
 assert.equal(doc.source,docs[doc.id-1].source);
 assert.equal(doc.sections.length,6);
 assert.equal(doc.sections[5].text.includes(docs[doc.id-1].year+'年'),true);
}
const answer=q=>chooseEvidence(q,search(q,c.rows,docs),c,docs);
for(const q of ['龙门石窟在哪里？','宣纸用什么原料制作？','北京中轴线有多长？','昆曲发源于哪里？','乐山大佛位于哪三条江的交汇处？','九寨沟位于哪里？','古琴艺术哪一年入选非遗？','秦始皇陵兵马俑何时发现？','福建土楼与开平碉楼怎样发挥防御功能？']){
 console.log(q,answer(q).map(x=>x.docId+' '+x.heading).join(' / '));
}
const metrics=evaluate(c.tests,c.rows,docs);
console.log(metrics.map(t=>[t.mode,t.hit,t.mrr,t.ndcg]));
console.log('前三名未命中',metrics[0].details.filter(d=>!d.first).map(d=>d.q));
console.log('名录题首段匹配',docs.filter(d=>answer(d.name+'哪年列入名录？')[0]?.id===d.sections[5].id).length);
assert.equal(docs.filter(d=>answer(d.name+'哪年列入名录？')[0]?.id===d.sections[5].id).length,50);
for(const [q,needle] of [['龙门石窟在哪里？','洛阳'],['北京中轴线有多长？','7.8公里'],['昆曲发源于哪里？','昆山'],['秦始皇陵兵马俑何时发现？','1974'],['乐山大佛位于哪三条江的交汇处？','青衣江']])assert(answer(q)[0].text.includes(needle),q);
for(const d of docs.slice(36))assert.equal(answer(d.test[0])[0]?.id,d.sections[d.test[1]-1].id,d.name);
for(const d of docs)assert.equal(answer(d.name+'在哪里？')[0]?.id,d.locationChunk,d.name);
console.log('PASS 历史版本、标注、来源、50 道名录题、50 道位置题与 14 道新增样例');
db.close();

// 自行修订过的副本保留用户版本。中途失败时，索引和日志不能部分生效。
const local=await sqlite(':memory:');
await initAdmin(local);
const original=JSON.parse(read('data/catalog.json'));
const own=await publish(local,{doc:1,base:3,sections:[{heading:'独立编辑',text:'用于验证的用户修订。'}]},original,'2026-01-01 00:00:00');
assert(!own.error);
const apply=()=>upgradeEdition(local,async include=>editionOps(await editionRows(docs,questions,include),local.kind,true));
await local.all("create trigger stop_log before insert on admin_log begin select raise(abort,'拒绝测试日志'); end");
await assert.rejects(apply,/拒绝测试日志/);
assert.equal((await versions(local,2,original)).length,3);
assert.equal((await local.all('select count(*) as n from model_config where config_id=4'))[0].n,0);
await local.all('drop trigger stop_log');
await apply();
assert.equal((await versions(local,1,docs))[0].sections[0].text,'用于验证的用户修订。');
assert.equal((await versions(local,2,docs))[0].no,4);
assert.equal((await local.all('select count(*) as n from admin_log'))[0].n,49);
console.log('PASS 故障回滚、保留用户版本和重试');
local.close();
