import {digest,makeId,publish} from './records.mjs';

// 运维表独立于课程的 25 张业务表。首次授权由库所有者在控制台完成。
export async function initAdmin(db){
 const auto=db.kind==='MySQL'?'bigint primary key auto_increment':'integer primary key autoincrement';
 const ddl=[
  `create table if not exists admin_device (device_id varchar(32) primary key, label varchar(60) not null)`,
  `create table if not exists admin_session (token_hash varchar(64) primary key, device_id varchar(32) not null, expires bigint not null,
   foreign key (device_id) references admin_device(device_id) on delete cascade)`,
  `create table if not exists admin_log (log_id `+auto+`, actor varchar(100) not null, at_utc varchar(19) not null,
   operation varchar(20) not null, entity varchar(40) not null, record_key varchar(120) not null, revision integer not null,
   reason varchar(220) not null, before_json text not null, after_json text not null, unique(entity,record_key,revision))`
 ];
 for(const sql of ddl)await db.all(sql);
}
const nowUTC=()=>new Date().toISOString().slice(0,19).replace('T',' ');
const token=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
const deviceId=async t=>(await digest('device:'+t)).slice(0,32);
const lifetime=8*3600;
const sqlSession=`select d.device_id,d.label from admin_device d join admin_session s on s.device_id=d.device_id
 where s.token_hash=? and s.device_id=? and s.expires>?`;
function cookies(req){
 const secure=req.url.startsWith('https:'),key=k=>(secure?'__Host-':'')+'yj_'+k;
 const get=k=>req.headers.get('Cookie')?.match(new RegExp('(?:^|;\\s*)'+key(k)+'=([a-f0-9]{64})(?:;|$)'))?.[1];
 const set=(k,t,seconds)=>({'Set-Cookie':key(k)+'='+t+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+seconds+(secure?'; Secure':'')});
 return {device:get('device'),sid:get('admin'),set};
}
export async function signedIn(req,db){
 const {device,sid}=cookies(req);
 if(!device||!sid)return;
 const params=[await digest(sid),await deviceId(device),Date.now()];
 const [row]=await db.all(sqlSession,params);
 if(row)return {...row,params};
}
async function revision(db,entity,key){
 const [r]=await db.all('select max(revision) as n from admin_log where entity=? and record_key=?',[entity,String(key)]);
 return Number(r.n||0);
}
// 更新和日志同一事务提交。唯一修订号拦截过期写入，写入时再次核对会话。
function logOp(admin,entity,key,rev,operation,reason,old,value){
 return [`insert into admin_log(actor,at_utc,operation,entity,record_key,revision,reason,before_json,after_json)
 values((case when exists (`+sqlSession+`) then ? else null end),?,?,?,?,?,?,?,?)`,
 [admin.params[0],admin.device_id,Date.now(),admin.label+' · '+admin.device_id.slice(0,8),nowUTC(),operation,entity,String(key),rev+1,reason,JSON.stringify(old),JSON.stringify(value)]];
}
const clean=(x,n)=>typeof x==='string'&&x.trim().length<=n&&!x.includes('\0')?x.trim():'';
const num=x=>Number.isSafeInteger(+x)&&+x>0?+x:0;
const stale='记录已变化，请刷新页面后再试';
const invalid=error=>({error});
const docState=(d,v)=>({title:d.title,category:d.category,status:d.mgmt_status,version:v});
async function writeDoc(db,admin,input,meta,reason){
 const id=num(input.doc),kind=input.action;
 if(!['create','edit','restore','remove','recover'].includes(kind)||(kind==='create'?!!input.doc:!id))return invalid('请选择文献与操作');
 const rev=id?await revision(db,'document',id):0;
 let old=null;
 if(id){
  const [d]=await db.all(`select d.title,d.category,d.mgmt_status,max(v.version_no) as ver from document d join doc_version v on d.doc_id=v.doc_id
   where d.kb_id=1 and d.doc_id=? group by d.title,d.category,d.mgmt_status`,[id]);
  if(!d||+d.ver!==input.base||d.mgmt_status!==(kind==='recover'?'下架':'在库'))return invalid(stale);
  old=docState(d,+d.ver);
  if(kind==='remove'){
   await db.batch([logOp(admin,'document',id,rev,'删除文献',reason,old,{...old,status:'下架'}),
    ["update document set mgmt_status='下架' where doc_id=? and mgmt_status='在库'",[id]]]);
   return {doc:id,removed:true};
  }
 }
 const restore=kind==='recover'?input.base:kind==='restore'?num(input.restore):0;
 if(kind==='restore'&&!restore)return invalid('请选择历史版本');
 const op={create:'新增文献',edit:'修改文献',restore:'恢复旧版',recover:'恢复文献'}[kind];
 const audit=(doc,title,category,version)=>logOp(admin,'document',doc,rev,op,reason,old,{title,category,status:'在库',version,restoredFrom:restore||undefined});
 return publish(db,{doc:id,base:input.base,name:input.name,category:input.category,sections:input.sections,note:reason,restore,recover:kind==='recover'},meta,nowUTC(),audit);
}

// 可维护的基础数据由白名单决定，外键、历史和派生表不开放任意写入。
const entities={
 agent:{pk:'agent_id',fields:['name','agent_type','authority_id'],limits:[200,2,100],required:2},
 source:{pk:'source_id',fields:['name','source_type','entry_url'],limits:[200,20,500],required:2},
 test_question:{pk:'question_id',fields:['question_text','note'],limits:[160,300],required:1},
 topic:{pk:'topic_name',fields:['description'],limits:[300],required:0},
 admin_device:{pk:'device_id',fields:['label'],limits:[60],required:1}
};
async function writeRow(db,admin,input,reason){
 const {entity,action,values}=input,def=entities[entity];
 if(!Object.hasOwn(entities,entity)||!['add','update','delete'].includes(action))return invalid('该操作不可用');
 const {pk,fields,limits,required}=def,create=action==='add',remove=action==='delete';
 const key=entity==='topic'?clean(input.key,30):entity==='admin_device'?clean(input.key,32):create?makeId():num(input.key);
 if(!key||entity==='admin_device'&&(!/^[a-f0-9]{32}$/.test(key)||key===admin.device_id))return invalid('请检查主键，不能操作当前登录设备');
 const rev=await revision(db,entity,key);
 const [old]=await db.all('select * from '+entity+' where '+pk+'=?',[key]);
 if(create&&old)return invalid('记录已存在');
 if(!create&&(!old||JSON.stringify(old)!==JSON.stringify(input.before)))return invalid(stale);
 const row={[pk]:key},ops=[];
 if(!remove){
  for(const [i,col] of fields.entries()){
   const x=clean(values?.[col],limits[i]);
   if(!x&&(i<required||String(values?.[col]??'').trim()))return invalid('字段为空或过长，请核对后提交');
   row[col]=x||null;
  }
  if(entity==='agent'&&!['个人','机构'].includes(row.agent_type))return invalid('责任者类型无效');
  if(entity==='source'&&row.entry_url&&!/^https:\/\/[^\s]+$/.test(row.entry_url))return invalid('来源地址须使用 HTTPS');
  if(!create&&fields.every(f=>old[f]===row[f]))return invalid('记录没有改动');
  if(entity==='test_question')row.created_at=old?.created_at||nowUTC();
  if(create)ops.push(['insert into '+entity+'('+Object.keys(row).join(',')+') values('+Object.keys(row).map(()=>'?').join(',')+')',Object.values(row)]);
  else ops.push(['update '+entity+' set '+fields.map(f=>f+'=?').join(',')+' where '+pk+'=?',[...fields.map(f=>row[f]),key]]);
 }else{
  if((entity==='agent'&&key===2)||(entity==='source'&&key===3))return invalid('系统录入项不可删除');
  ops.push(['delete from '+entity+' where '+pk+'=?',[key]]);
 }
 ops.unshift(logOp(admin,entity,key,rev,create?'新增':remove?'删除':'修改',reason,old||null,remove?null:row));
 await db.batch(ops);
 return {saved:true,key};
}
export async function adminApi(req,db,meta,env,admin,reply){
 const {pathname,searchParams}=new URL(req.url),p=pathname.slice('/api/admin/'.length);
 const err=(s,c=400)=>reply({error:s},c);
 const {device,sid,set}=cookies(req);
 if(req.method==='GET'){
  if(!admin)return err('请先完成管理员登录',401);
  if(p==='trash')return reply(await db.all(`select d.doc_id,d.title,d.category,max(v.version_no) as ver,max(v.valid_to) as removed
   from document d join doc_version v on v.doc_id=d.doc_id where d.kb_id=1 and d.mgmt_status='下架'
   group by d.doc_id,d.title,d.category order by removed desc`));
  if(p==='log'){
   const entity=searchParams.get('entity'),before=num(searchParams.get('before')),doc=num(searchParams.get('doc'));
   const args=[],where=[];
   if(entity){where.push('entity=?');args.push(entity)}
   if(doc){where.push("entity='document' and record_key=?");args.push(String(doc))}
   if(before){where.push('log_id<?');args.push(before)}
   const rows=await db.all('select * from admin_log'+(where.length?' where '+where.join(' and '):'')+' order by log_id desc limit 41',args);
   return reply({rows:rows.slice(0,40).map(r=>({...r,before_json:JSON.parse(r.before_json),after_json:JSON.parse(r.after_json)})),more:rows.length>40});
  }
  if(p==='rows'){
   const t=searchParams.get('table');
   if(!Object.hasOwn(entities,t))return err('不支持该表');
   return reply({rows:await db.all('select * from '+t+' order by '+entities[t].pk),self:admin.device_id});
  }
  return err('未找到接口',404);
 }
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||!req.headers.get('content-type')?.startsWith('application/json'))return err('请从本站操作',403);
 if(Number(req.headers.get('content-length'))>24000)return err('请求过长',413);
 let input;
 try{const s=await req.text();if(s.length>15000)return err('请求过长',413);input=JSON.parse(s)}catch{return err('请求格式错误')}
 if(!input||typeof input!=='object')return err('参数无效');
 if(p==='device'){
  const raw=device||token(),id=await deviceId(raw);
  const [known]=await db.all('select label from admin_device where device_id=?',[id]);
  return reply({id,trusted:!!known,local:!!env.localAdmin},200,set('device',raw,180*86400));
 }
 if(p==='logout'){
  if(sid)await db.batch([['delete from admin_session where token_hash=?',[await digest(sid)]]]);
  return reply({ok:true},200,set('admin','',0));
 }
 if(p==='login'&&device){
  const id=await deviceId(device);
  let [known]=await db.all('select label from admin_device where device_id=?',[id]);
  if(!known&&env.localAdmin&&env.localAdmin===input.code){
   known={label:'本机管理员 · '+id.slice(0,6)};
   await db.batch([['insert into admin_device(device_id,label) values(?,?)',[id,known.label]]]);
  }
  if(!known)return err('此浏览器尚未授权，请先核对设备编号',403);
  const raw=token();
  await db.batch([['delete from admin_session where expires<=? or device_id=?',[Date.now(),id]],
   ['insert into admin_session(token_hash,device_id,expires) values(?,?,?)',[await digest(raw),id,Date.now()+lifetime*1000]]]);
  return reply({ok:true},200,set('admin',raw,lifetime));
 }
 if(!admin)return err('请先完成管理员登录',401);
 const reason=clean(input.note,200);
 if(!reason)return err('请填写 1 至 200 字的修改说明');
 try{
  const r=p==='document'?await writeDoc(db,admin,input,meta,reason):p==='row'?await writeRow(db,admin,input,reason):invalid('未找到接口');
  return r.error?err(r.error,409):reply(r);
 }catch(e){
  if(/foreign key|referenced/i.test(e.message))return err('该记录仍被其他数据引用，不能删除。请保留历史关联。',409);
  if(/unique|duplicate|constraint/i.test(e.message))return err('记录冲突或已更新，请刷新后核对编号与内容',409);
  throw e;
 }
}

