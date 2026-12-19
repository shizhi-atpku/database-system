// 面向 GitHub Pages 的浏览器版本。离线时用相同索引和排序器，不伪装成远程服务。
const demo=/*__DEMO__*/null,schema=/*__SCHEMA__*/null,seeds=/*__SEED__*/null;
const docs=demo.docs,rows=demo.rows,tests=demo.tests;
for(const d of docs){
 d.author='遗迹文库编写组（模拟）';d.date='2026-12';d.version=1;
 d.origin=d.id<10?'UNESCO 世界遗产中心':'UNESCO 非物质文化遗产名录';
 d.sections.forEach((s,i)=>{s.seq=i+1;s.docId=d.id;s.category=d.category});
}
let memory=[],cookie='',database;
const localKey='yiji.recent.v1';
const dbPromise=(async()=>{
 if(location.protocol==='file:')return;
 try{
  const base='https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/';
  const script=document.createElement('script');
  await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;script.src=base+'sql-wasm.js';document.head.append(script)});
  const SQL=await window.initSqlJs({locateFile:file=>base+file});
  const d=new SQL.Database();d.run('pragma foreign_keys=on;');d.run(schema);
  d.run('begin');for(const s of seeds)d.run(s);d.run('commit');
  database={kind:'SQLite · 浏览器本机',all:async(s,p=[])=>{const st=d.prepare(s);try{st.bind(p);const arr=[];while(st.step())arr.push(st.getAsObject());return arr}finally{st.free()}},
   batch:async ops=>{d.run('begin');try{for(const [s,p] of ops)d.run(s,p);d.run('commit')}catch(e){d.run('rollback');throw e}}};
 }catch{database=null}
})();
function recent(){try{return JSON.parse(localStorage.getItem(localKey)||'[]')}catch{return memory}}
function save(a){memory=a;try{localStorage.setItem(localKey,JSON.stringify(a))}catch{}}
async function queryLocal(path,data){
 const r=await api(new Request('https://local.invalid/api/'+path,{method:data?'POST':'GET',headers:{'content-type':'application/json',cookie},body:data?JSON.stringify(data):undefined}),database,docs);
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
 const val=await r.json();if(!r.ok)throw Error(val.error);return val;
}
window.localAPI=async(path,data,method)=>{
 if(path==='history'){
  if(method==='DELETE'){save([]);if(database&&cookie)await api(new Request('https://local.invalid/api/history',{method:'DELETE',headers:{cookie}}),database,docs);return {cleared:true}}
  return recent();
 }
 if(path==='catalog'){
  if(location.protocol!=='file:')await Promise.race([dbPromise,new Promise(resolve=>setTimeout(resolve,1300))]);
  if(database){try{return await queryLocal(path)}catch{database=null}}
  return {docs,chunks:rows.length,tests:tests.length,db:'浏览器本地索引',llm:false};
 }
 if(path==='evaluate')return database?queryLocal(path):evaluate(tests,rows,docs);
 if(path==='search'){
   const {q,mode,category,top}=data,t=Date.now();
   let result;
   if(database)result=await queryLocal(path,data);
   else{
     const hits=search(q,rows,docs,mode,category,top),a=await answerFor(q,hits,demo,docs,{});
     result={...data,hits,answer:a.text,type:a.type,cites:a.ev.map(x=>x.id),ms:Date.now()-t};
   }
   save([{q,mode,category,top,time:dateString()},...recent()].slice(0,30));
   return result;
 }
 throw Error('接口不存在');
};
