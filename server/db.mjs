import {readFileSync,mkdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const read=f=>readFileSync(path.resolve(root,f),'utf8');
export async function sqlite(file){
 const {DatabaseSync}=await import('node:sqlite');
 if(file!==':memory:')mkdirSync(path.dirname(file),{recursive:true});
 const db=new DatabaseSync(file);db.exec('pragma foreign_keys=on; pragma busy_timeout=5000;');
 if(!db.prepare("select name from sqlite_master where type='table' and name='knowledge_base'").get()){
   db.exec('begin');
   try{
    db.exec(read('drizzle/0000_initial.sql'));
    for(const s of JSON.parse(read('generated/seed.json')))db.exec(s);
    db.exec('commit');
   }catch(e){db.exec('rollback');throw e}
 }
 return {kind:'SQLite',all:async(s,p=[])=>db.prepare(s).all(...p),
   batch:async ops=>{db.exec('begin immediate');try{for(const [s,p] of ops)db.prepare(s).run(...p);db.exec('commit')}catch(e){db.exec('rollback');throw e}},
   close:()=>db.close()};
}
// MySQL 客户端从标准输入读取固定模板。字符串统一编码成十六进制，绝不拼接可执行的用户 SQL。
function bind(sql,params){
 let i=0;
 const value=sql.replace(/\?/g,()=>{
  const x=params[i++];
  if(x===null)return 'null';
  if(typeof x==='number'&&Number.isFinite(x))return String(x);
  if(typeof x!=='string')throw Error('非法参数');
  return "convert(x'"+Buffer.from(x,'utf8').toString('hex')+"' using utf8mb4)";
 });
 if(i!==params.length)throw Error('参数数量不匹配');
 return value;
}
export function mysql(env=process.env){
 const database=env.MYSQL_DATABASE||'database_114';
 if(!/^[a-zA-Z0-9_]+$/.test(database))throw Error('数据库名无效');
 const login=env.MYSQL_DEFAULTS_FILE?['--defaults-file='+path.resolve(env.MYSQL_DEFAULTS_FILE)]:['--login-path='+(env.MYSQL_LOGIN_PATH||'yiji')];
 const args=[...login,'--connect-timeout=6','--batch','--default-character-set=utf8mb4','--database='+database];
 function run(s){
   return new Promise((resolve,reject)=>{
    const proc=spawn(env.MYSQL_BIN||'mysql',args,{windowsHide:true,stdio:'pipe',timeout:20000});
    let out='',err='';
    proc.stdout.setEncoding('utf8');proc.stderr.setEncoding('utf8');
    proc.stdout.on('data',b=>out+=b);proc.stderr.on('data',b=>err+=b);
    proc.on('error',reject);
    proc.stdin.on('error',()=>{});
    proc.on('close',code=>code===0?resolve(out):reject(Error(err.slice(0,300)||'MySQL 未响应')));
    proc.stdin.end("set time_zone = '+00:00';\n"+s+';\n');
   });
 }
 function cell(x){
   return x==='NULL'?null:x.replace(/\\([nrt0\\])/g,(_,l)=>({n:'\n',r:'\r',t:'\t',0:'\0','\\':'\\'})[l]);
 }
 return {kind:'MySQL',all:async(s,p=[])=>{
   const lines=(await run(bind(s,p))).trimEnd().split(/\r?\n/);
   const fields=lines.shift().split('\t');
   return lines.filter(Boolean).map(l=>Object.fromEntries(l.split('\t').map((c,i)=>[fields[i],cell(c)])));
 },batch:ops=>run('start transaction;\n'+ops.map(([s,p])=>bind(s,p)).join(';\n')+';\ncommit'),close(){}};
}
