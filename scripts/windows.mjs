// Windows 独立演示实例。仅用本地命名管道，禁止绑定 TCP，不使用已安装服务的数据。
import {spawn,spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {root} from '../server/db.mjs';
if(process.platform!=='win32')throw Error('此启动器适用于 Windows，其他系统请参阅 README');
process.chdir(root);
// 部分 Windows 版 mysqld 会错读中文命令行路径。将独立实例放在最近的英文父目录下，以项目路径区分实例。
const ascii=s=>/^[\x20-\x7e]+$/.test(s);
let home=resolve('runtime');
if(process.env.MYSQL_DEMO_HOME)home=resolve(process.env.MYSQL_DEMO_HOME);
else if(!ascii(root)){
 let parent=dirname(root);
 while(!ascii(parent)&&parent!==dirname(parent))parent=dirname(parent);
 if(parent===dirname(parent))throw Error('请设置 MYSQL_DEMO_HOME 为可写的英文目录，或用 Start-SQLite.cmd 启动。');
 home=join(parent,'.yiji-runtime',createHash('sha256').update(root.toLowerCase()).digest('hex').slice(0,16));
}
if(!ascii(home))throw Error('MYSQL_DEMO_HOME 请使用英文目录');
const base=join(home,process.argv.includes('--test')?'test-'+randomBytes(5).toString('hex'):'mysql-v2');
const folder=join(base,'data'),config=join(base,'client.cnf'),tmp=join(base,'temp');
console.log('演示实例目录',base);
mkdirSync(tmp,{recursive:true});process.env.TEMP=process.env.TMP=tmp;
const bin=process.env.MYSQL_HOME?join(process.env.MYSQL_HOME,'bin'):'';
function exec(command,args,input,optional=false){
 const p=spawnSync(join(bin,command+'.exe'),args,{windowsHide:true,encoding:'utf8',input,timeout:90000,maxBuffer:8*1024*1024});
 if(!optional&&(p.status!==0||p.error))throw Error(command+' 运行失败。'+(p.error?.code||p.stderr?.slice(0,260)||'请检查 MySQL 版本'));
 return p;
}
const first=!existsSync(config);
if(first&&existsSync(folder))throw Error('数据目录已存在但配置不完整，未覆盖旧数据。请检查演示实例目录。');
if(first){
 const socket='yiji_'+randomBytes(8).toString('hex'),pw=randomBytes(24).toString('hex');
 exec('mysqld',['--no-defaults','--initialize-insecure','--datadir='+folder,'--mysqlx=0','--innodb-buffer-pool-size=48M','--console']);
 writeFileSync(config,'[client]\nuser=root\nprotocol=pipe\nsocket='+socket+'\npassword='+pw+'\nget-server-public-key\n',{mode:0o600});
}
const cfg=readFileSync(config,'utf8'),socket=cfg.match(/socket=(\w+)/)[1],pw=cfg.match(/password=([a-f0-9]+)/)[1];
const login=['--defaults-file='+config,'--default-character-set=utf8mb4'],init=['--no-defaults','--user=root','--protocol=pipe','--socket='+socket];
if(exec('mysql',[...login,'-N','-e','select 1'],undefined,true).status===0)throw Error('演示实例已启动，请打开原有窗口。');
const db=spawn(join(bin,'mysqld.exe'),['--no-defaults','--skip-networking','--named-pipe','--socket='+socket,'--mysqlx=0','--datadir='+folder,'--tmpdir='+tmp,'--skip-log-bin','--innodb-buffer-pool-size=48M','--console'],{windowsHide:true,stdio:['ignore','ignore','inherit']});
let closing=false;
function stop(){
 if(!closing){closing=true;exec('mysqladmin',['--defaults-file='+config,'shutdown'],undefined,true)}
}
try{
 let ready=false;
 for(let n=0;n<70;n++){
   if(db.exitCode!==null)throw Error('MySQL 启动失败');
   await delay(350);
   if(exec('mysql',[...(first?init:login),'-N','-e','select 1'],undefined,true).status===0){ready=true;break}
 }
 if(!ready)throw Error('无法连接独立实例');
 const actual=exec('mysql',[...(first?init:login),'-N','-r','-e','select @@datadir']).stdout.trim();
 if(resolve(actual).toLowerCase()!==resolve(folder).toLowerCase())throw Error('MySQL 返回的数据路径与演示目录不一致，已停止初始化');
 if(first)exec('mysql',init,"alter user 'root'@'localhost' identified by '"+pw+"';");
 if(!existsSync(join(base,'ready.flag'))){
   if(exec('mysql',[...login,'-N','-e',"show databases like 'database_114'"]).stdout.trim())throw Error('检测到旧库，停止自动初始化，不会覆盖已有数据');
   for(const f of ['01_schema.sql','02_seed.sql'])exec('mysql',login,readFileSync(resolve('sql',f)));
   writeFileSync(join(base,'ready.flag'),'ok');
 }
 process.env.DB_DRIVER='mysql';process.env.MYSQL_DEFAULTS_FILE=config;process.env.MYSQL_BIN=join(bin,'mysql.exe');
 if(process.argv.includes('--test')){for(const name of ['03_queries.sql','04_workflow.sql'])exec('mysql',login,readFileSync(resolve('sql',name)));await import('../tests/check.mjs');await import('../tests/constraints.mjs');await import('../tests/versions.mjs');await import('../tests/admin.mjs');stop()}
 else{
   process.once('SIGINT',stop);process.once('SIGTERM',()=>{stop();process.exit(0)});
   process.on('exit',stop);
   await import('../server/start.mjs');
   if(!process.env.NO_BROWSER)spawn('explorer.exe',['http://127.0.0.1:'+(process.env.PORT||18114)+'/'],{windowsHide:true,stdio:'ignore',detached:true}).unref();
 }
}catch(error){stop();throw error}
