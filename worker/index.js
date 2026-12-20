// 编译时嵌入页面资源、共用检索逻辑和可重复的种子数据，数据库结构由迁移管理。
import {initAdmin} from '../shared/admin.mjs';
import {api} from '../shared/api.mjs';
import {editionRows,editionOps,upgradeEdition,upgradeStudies} from '../shared/edition.mjs';
import {assets,metadata,seed,changes,studyChanges,edition,questions} from './bundle.js';
let ready;
async function ensureData(DB,hasDeepSeek,db){
 const {n}=await DB.prepare('select count(*) as n from knowledge_base where kb_id=1').first();
 if(!n)await DB.batch(seed.map(statement=>DB.prepare(statement)));
 await initAdmin({kind:'Cloudflare D1',all:s=>DB.prepare(s).run()});
 await upgradeEdition(db,async (include,all)=>all?changes:editionOps(await editionRows(edition,questions,include),db.kind,true));
 await upgradeStudies(db,()=>studyChanges);
 if(hasDeepSeek)await DB.prepare('create table if not exists llm_daily_usage(day text primary key, requests integer not null)').run();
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
  }catch(e){console.error('查询失败',e.name);return Response.json({error:'数据库暂不可用，请稍后重试'},{status:503})}
 }
};