// 每台设备有独立的 SQLite 副本，写入前重读最新快照，避免多标签互相覆盖。
const schema=/*__SCHEMA__*/null,packed=/*__SEED__*/null,wasm=/*__WASM__*/null;
const bucket='yiji-114-v2',init=async()=>{
 const [SQL,seeds]=await Promise.all([window.initSqlJs(wasm?{wasmBinary:Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))}:{locateFile:f=>'./vendor/'+f}),packed||fetch('./generated/seed.json').then(r=>r.json())]);
 let storeDb,sqlDb,token;
 try{
  storeDb=await new Promise((ok,no)=>{
   const open=indexedDB.open(bucket,1);
   open.onupgradeneeded=()=>open.result.createObjectStore('data');
   open.onsuccess=()=>ok(open.result);
   open.onerror=()=>no(open.error);
  });
 }catch{}
 const read=()=>new Promise((ok,no)=>{
  if(!storeDb)return ok(null);
  const g=storeDb.transaction('data').objectStore('data').get('v2');
  g.onsuccess=()=>ok(g.result);g.onerror=()=>no(g.error);
 });
 const save=()=>new Promise((ok,no)=>{
  if(!storeDb)return ok();
  const tx=storeDb.transaction('data','readwrite');
  tx.objectStore('data').put({token,bytes:sqlDb.export()},'v2');
  sqlDb.exec('pragma foreign_keys=on');
  tx.oncomplete=ok;tx.onabort=()=>no(tx.error);
 });
 async function load(){
  const record=await read();
  if(!record&&sqlDb)return;
  sqlDb?.close();token=record?.token||crypto.randomUUID().replaceAll('-','');
  sqlDb=new SQL.Database(record?.bytes);
  sqlDb.exec('pragma foreign_keys=on');
  if(!record){
   sqlDb.exec(schema);sqlDb.run('begin');
   for(const s of seeds)sqlDb.run(s);
   sqlDb.run('commit');await save();
  }
 }
 const db={kind:storeDb?'SQLite · 浏览器':'SQLite · 临时',all:async(s,p=[])=>{
  const statement=sqlDb.prepare(s);const rows=[];
  try{statement.bind(p);while(statement.step())rows.push(statement.getAsObject());return rows}finally{statement.free()}
 },batch:async ops=>{
   sqlDb.run('begin');
   try{for(const [s,p] of ops)sqlDb.run(s,p);sqlDb.run('commit')}catch(e){sqlDb.run('rollback');throw e}
   await save();
 }};
 await load();
 await upgradeEdition(db,async include=>{
  const [edition,questions]=/*__EDITION__*/null||await Promise.all(['edition','questions'].map(k=>fetch('./data/'+k+'.json').then(r=>r.json())));
  return editionOps(await editionRows(edition,questions,include),db.kind,false);
 });
 await upgradeStudies(db,async()=>{
  const studies=/*__STUDIES__*/null||await fetch('./data/studies.json').then(r=>r.json());
  return editionOps(await editionRows(metadata,[],undefined,studies),db.kind,false);
 });
 return async (path,opt)=>{
  await load();
  return api(new Request('https://browser.local'+path,opt),db,metadata,{BROWSER_TOKEN:token,ALLOW_EDIT:'1'});
 };
};
let start,queue=Promise.resolve();
window.localRequest=(path,opt)=>{
 const run=async()=>{const call=await (start??=init());return call(path,opt)};
 const job=()=>navigator.locks?navigator.locks.request(bucket,run):run();
 const promise=queue.then(job,job);queue=promise.catch(()=>{});return promise;
};
