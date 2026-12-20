// 编译时嵌入页面资源、共用检索逻辑和可重复的种子数据，数据库结构由迁移管理。
import {initAdmin} from '../shared/admin.mjs';
import {api,json} from '../shared/api.mjs';
import {editionRows,editionOps,upgradeEdition,upgradeStudies} from '../shared/edition.mjs';
import {assets,metadata,seed,changes,studyChanges,edition,questions} from './bundle.js';
let ready;
async function ensureData(DB,hasDeepSeek,db){
 const {n}=await DB.prepare('select count(*) as n from knowledge_base where kb_id=1').first();
 if(!n)await DB.batch(seed.map(statement=>DB.prepare(statement)));
 const tables=new Set((await db.all("select name from sqlite_master where type='table' and name in ('admin_device','admin_session','admin_log','llm_daily_usage')")).map(x=>x.name));
 if(!['admin_device','admin_session','admin_log'].every(t=>tables.has(t)))await initAdmin({kind:db.kind,all:s=>DB.prepare(s).run()});
 await upgradeEdition(db,async (include,all)=>all?changes:editionOps(await editionRows(edition,questions,include),db.kind,true));
 await upgradeStudies(db,()=>studyChanges);
 if(hasDeepSeek&&!tables.has('llm_daily_usage'))await DB.prepare('create table if not exists llm_daily_usage(day text primary key, requests integer not null)').run();
}
function databaseFailure(e){
 let message='';
 for(let i=0;i<4&&e;i++,e=e.cause)message+=' '+String(e.message||e);
 const daily=/daily row (read|write) limit/i.exec(message);
 const writing=/\b(row[s]? (?:written|write)|writes?)\b/i.test(message);
 const reading=/\b(row[s]? read|reads?)\b/i.test(message);
 if(daily||(/\bD1\b|D1_ERROR/i.test(message)&&/exceeded|reached|too many/i.test(message)&&
   (/daily|per day|one day|midnight UTC|for the day/i.test(message)||/free tier/i.test(message)&&(writing||reading))&&!/storage|per query/i.test(message))){
  const now=Date.now(),reset=new Date((Math.floor(now/86400000)+1)*86400000);
  const action=daily?daily[1].toLowerCase()==='write'?'写入':'读取':writing===reading?'读写':writing?'写入':'读取';
  const error='数据库今日'+action+'额度已用完，请在北京时间 '+(reset.getUTCMonth()+1)+' 月 '+reset.getUTCDate()+' 日 08:00 后重试。';
  return json({error,code:'D1_DAILY_LIMIT',resetAt:reset.toISOString()},429,{'Retry-After':String(Math.ceil((reset-now)/1000))});
 }
 console.error('数据库请求失败');
 return json({error:'数据库暂不可用，请稍后重试'},503);
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(Object.hasOwn(assets,path)){
   const [mime,raw]=assets[path],img=mime==='image/jpeg';
   return new Response(img?Uint8Array.from(atob(raw),s=>s.charCodeAt(0)):raw,{headers:{'Content-Type':mime,'Cache-Control':img?'public, max-age=86400':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  }
  if(!path.startsWith('/api/'))return new Response('Not found',{status:404});
  if(!env.DB)return Response.json({error:'尚未绑定 DB 数据库'},{status:503});
  try{
   const prep=(s,p)=>p.length?env.DB.prepare(s).bind(...p):env.DB.prepare(s);
   const db={managed:true,kind:'Cloudflare D1',all:async(s,p=[])=> (await prep(s,p).all()).results,batch:ops=>env.DB.batch(ops.map(([s,p])=>prep(s,p)))};
   ready??=ensureData(env.DB,!!env.DEEPSEEK_API_KEY,db).catch(e=>{ready=null;throw e});await ready;
   return await api(request,db,metadata,env);
  }catch(e){return databaseFailure(e)}
 }
};