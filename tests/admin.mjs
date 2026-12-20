import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mysql,read} from '../server/db.mjs';
import {api} from '../shared/api.mjs';
import {initAdmin} from '../shared/admin.mjs';
import app from '../dist/server/index.js';
import {upgradeStudies,upgradeEdition,editionRows,editionOps} from '../shared/edition.mjs';
const meta=JSON.parse(read('data/edition.json')),studies=JSON.parse(read('data/studies.json'));
for(const d of meta)d.kind=studies[d.id-1].kind;
const sql=process.env.DB_DRIVER==='mysql',db=sql?mysql():new DatabaseSync(':memory:');
if(sql){
 db.managed=true;await initAdmin(db);
 await upgradeEdition(db,async include=>editionOps(await editionRows(meta,JSON.parse(read('data/questions.json')),include),db.kind,true));
 await upgradeStudies(db,async()=>editionOps(await editionRows(meta,[],undefined,studies),db.kind,true));
}
else db.exec('pragma foreign_keys=on;'+read('drizzle/0000_initial.sql'));
let failWrite=false;
const DB={prepare(s){
 const stmt=db.prepare(s),wrap=args=>({bind:(...p)=>wrap(p),all:async()=>({results:stmt.all(...args)}),first:async()=>stmt.get(...args),run:()=>stmt.run(...args)});
 return wrap([]);
},async batch(ops){
 assert(ops.length<50||!db.prepare('select count(*) as n from knowledge_base').get().n,'D1 事务过大');
 db.exec('begin');try{
  for(const op of ops){
   op.run();
   if(failWrite)throw Error('D1_ERROR',{cause:Error("Your account has exceeded D1's free tier daily row write limit.")});
  }
  db.exec('commit')
 }catch(e){db.exec('rollback');throw e}
}};
const origin='https://test.invalid',jar={};
async function call(path,data,expected=200,cookies=jar,from=origin){
 const headers={'Content-Type':'application/json',cookie:Object.values(cookies).join('; '),origin:from};
 const req=new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined});
 const r=sql?await api(req,db,meta,{}):await app.fetch(req,{DB});
 const c=r.headers.get('set-cookie')?.split(';')[0];if(c)cookies[c.split('=')[0]]=c;
 const out=await r.json();assert.equal(r.status,expected,path+' '+JSON.stringify(out).slice(0,120));
 return out;
}
const exec=async(s,p=[])=>sql?db.batch([[s,p]]):db.prepare(s).run(...p);
const catalog=await call('catalog');assert(!catalog.admin&&!catalog.editable);
assert.equal(catalog.docs.filter(d=>d.id<=50).length,50);assert.equal(catalog.dim,92);
for(const p of ['versions?id=1','chunk?id=3','impact?id=1','evaluate'])await call(p,null,403);
for(const p of ['log','rows?table=source','trash'])await call('admin/'+p,null,401);
assert(!('acq' in await call('stats')));
await call('context',{q:'敦煌',snapshot:2},403);
await call('publish',{},403);await call('admin/document',{},401);
const device=await call('admin/device',{});assert.equal(device.trusted,false);
await call('admin/login',{},403);
await exec('insert into admin_device(device_id,label) values(?,?)',[device.id,'测试设备']);
await call('admin/login',{},403,jar,'https://other.invalid');await call('admin/login',{});
assert((await call('catalog')).editable);
assert.equal((await call('versions?id=1'))[0].no,4);
assert.equal((await call('versions?id=50')).length,1);
assert.equal((await call('versions?id=51'))[0].sections.length,14);
assert.equal((await call('context',{q:'莫高窟藏经洞是哪一年发现的？',snapshot:3})).context.length,0);
const active=await call('context',{q:'莫高窟藏经洞是哪一年发现的？'});
assert.match(active.context[0].text,/1900/);
assert((await call('impact?id=1')).totals.length>0);
assert.equal((await call('admin/log?doc=1')).rows[0].actor,'资料编校');
assert.equal((await call('chunk?id=10001')).vec.length,92);
assert.equal((await call('trace?id=1')).hits[0].version,3);
await call('admin/log',null,401,{'sid':jar['__Host-yj_admin']});
await call('admin/rows?table=admin_session',null,400);
await call('admin/row',{note:'x',entity:'admin_log',action:'delete'},409);
const note='测试写入',entity='topic',key='测试类目';
const row={entity,key,action:'add',values:{description:'新类目'},note};
await call('admin/row',row);
const rows=async()=> (await call('admin/rows?table=topic')).rows.find(x=>x.topic_name===key);
const edit={...row,before:await rows(),action:'update',values:{description:'新版类目'}};
await call('admin/row',edit);await call('admin/row',edit,409);
await call('admin/row',{...row,action:'delete',before:await rows()});
assert(!(await rows()));
for(const [t,pk,fields] of [['source','source_id',{name:'测试来源',source_type:'测试',entry_url:'https://example.org/'}],
 ['agent','agent_id',{name:'测试责任者',agent_type:'机构'}],['test_question','question_id',{question_text:'测试问题？'}]]){
 const send=(action,extra={})=>call('admin/row',{action,entity:t,note,values:fields,...extra});
 const k=(await send('add')).key;
 const fetchRow=async()=> (await call('admin/rows?table='+t)).rows.find(x=>+x[pk]===k);
 const first=Object.keys(fields)[0];
 await send('update',{key:k,before:await fetchRow(),values:{...fields,[first]:'更改测试'}});
 const updated=await fetchRow();assert.equal(updated[first],'更改测试');
 await send('delete',{key:k,before:updated});assert(!(await fetchRow()));
}
const other={};
const newDevice=(await call('admin/device',{},200,other)).id;
const allow={entity:'admin_device',action:'add',key:newDevice,values:{label:'第二台设备'},note};
if(!sql){
 failWrite=true;
 const denied=await call('admin/row',allow,429);
 assert.equal(denied.code,'D1_DAILY_LIMIT');
 assert.match(denied.error,/写入额度已用完.*北京时间.*08:00/);
 assert.match(denied.resetAt,/T00:00:00.000Z$/);
 assert(!(await call('admin/rows?table=admin_device')).rows.some(x=>x.device_id===newDevice));
 assert.equal((await call('admin/log?entity=admin_device')).rows.length,0);
 failWrite=false;
}
await call('admin/row',allow);await call('admin/login',{},200,other);
assert.equal((await call('admin/log?entity=admin_device')).rows.filter(x=>x.record_key===newDevice).length,1);
assert((await call('catalog',null,200,other)).admin);
const list=await call('admin/rows?table=admin_device');
await call('admin/row',{...allow,action:'delete',before:list.rows.find(r=>r.device_id===newDevice)});
await call('admin/log',null,401,other);
const sections=[{heading:'制作原料',text:'竹篾灯笼采用竹篾和棉纸。'}];
const docReq=(action,extra={},code)=>call('admin/document',{action,note,...extra},code);
const {doc}=await docReq('create',{name:'竹篾灯笼',category:'传统技艺',sections});
const test=await call('search',{q:'竹篾灯笼采用竹篾和棉纸',style:'摘编'});
const past=await call('trace?id='+test.id);assert.equal(past.hits[0].docId,doc);
const change={doc,base:1,sections,name:'传统竹篾灯笼',category:'园林山水'};
await docReq('edit',{...change,note:' '},400);
const [v2,v2other]=await Promise.allSettled([docReq('edit',change),docReq('edit',change)]);
assert.equal([v2,v2other].filter(x=>x.status==='fulfilled').length,1);
assert.match([v2,v2other].find(x=>x.status==='rejected').reason.message,/409/);
assert.deepEqual((await call('trace?id='+test.id)).hits,past.hits);
const ownerImpact=await call('impact?id='+doc);
assert.equal(+ownerImpact.totals[0].queries,1);
assert.equal(+ownerImpact.totals[0].review,0);
assert.equal(ownerImpact.items.length,1);
const anonymousImpact=await call('impact?id='+doc,null,200,{...jar,yj_session:''});
assert.equal(anonymousImpact.items.length,0);
await docReq('restore',{doc,base:2,restore:1});
await docReq('remove',{doc,base:2},409);
await docReq('remove',{doc,base:3});
assert(!(await call('catalog',null,200,{})).docs.some(d=>d.id===doc));
assert.equal(+(await call('admin/trash'))[0].doc_id,doc);
assert.deepEqual((await call('trace?id='+test.id)).hits,past.hits);
await docReq('recover',{doc,base:3});
const versions=await call('versions?id='+doc);
assert.deepEqual(versions.map(v=>v.title),['竹篾灯笼','竹篾灯笼','传统竹篾灯笼','竹篾灯笼']);
assert.equal(versions.filter(x=>!x.to).length,1);
assert.equal((await call('admin/log?doc='+doc)).rows.length,5);
if(!sql){
 db.exec("create trigger simulate_failure before insert on chunk begin select raise(abort,'test constraint');end");
 await docReq('edit',{...change,base:4},409);
 assert.equal((await call('versions?id='+doc)).length,4);
 assert.equal((await call('admin/log?doc='+doc)).rows.length,5);
 db.exec('drop trigger simulate_failure');
 db.exec("create trigger simulate_failure before insert on admin_log begin select raise(abort,'test constraint');end");
 await docReq('remove',{doc,base:4},409);
 assert((await call('catalog')).docs.some(d=>d.id===doc));
 db.exec('drop trigger simulate_failure');
 assert.deepEqual(db.prepare('pragma foreign_key_check').all(),[]);
}
const prior={...jar};
await call('admin/logout',{});await call('admin/log',null,401,prior);
await call('admin/login',{});
await exec('update admin_session set expires=0 where device_id=?',[device.id]);await call('admin/log',null,401);
await call('admin/login',{});
await exec('delete from admin_device where device_id=?',[device.id]);await call('admin/log',null,401);
db.close();
console.log('PASS',sql?'MySQL':'D1 模拟','登录与注销、设备撤销、来源校验、访客隔离、数据维护、并发控制、版本恢复、删除与旧引用、日志一致性');
