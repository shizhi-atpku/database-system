'use strict';
const adminTables={
 topic:['主题标签','topic_name','主题名称',['description','主题说明',300,false]],
 agent:['责任者','agent_id','责任者编号',['name','规范名称',200],['agent_type','责任者类型',['机构','个人']],['authority_id','权威标识',100,false]],
 source:['来源','source_id','来源编号',['name','来源名称',200],['source_type','来源类型',20],['entry_url','入口地址（HTTPS）',500,false]],
 test_question:['测试题','question_id','题目编号',['question_text','题目正文',160],['note','说明',300,false]],
 admin_device:['授权设备','device_id','设备编号',['label','设备名称',60]]
};
const adminTabs={document:'文献管理',trash:'回收站',...Object.fromEntries(Object.entries(adminTables).map(([k,v])=>[k,v[0]]))};
let adminRows=[],adminTable,trash=[],rowDraft,adminSelf,deviceInfo;
const safeNum=n=>Number.isSafeInteger(+n)&&+n>0?+n:0;
const flag=(x,kind='')=>'<span class="flag '+kind+'">'+esc(x)+'</span>';
const notes='<label>操作说明<input name="note" required maxlength="200" placeholder="填写原因，保存至操作日志"></label>';
const submitButton=(label,danger=false)=>'<div class="row"><button type="submit" class="primary'+(danger?' danger':'')+'">'+label+'</button>'+btn('close','取消')+'</div>';
const tabs=(obj,key,prefix)=>'<div class="row tabbar">'+Object.entries(obj).map(([k,v])=>link('#'+prefix+'/'+k,v,key===k?'chosen':'')).join('')+'</div>';
async function adminLogin(){
 const a=deviceInfo=await call('admin/device',{});
 return '<section class="login"><div class="row">'+icon('lock')+flag('管理员入口')+'</div><h1>登录知识库管理端</h1>'+
 (a.trusted?'<p>已识别授权浏览器。登录后可维护共享文献、对照版本和查阅操作日志。</p>':'<p>此浏览器尚未授权。请在已授权浏览器中打开「数据管理 → 授权设备」，添加下面的设备编号。</p>')+
 '<div class="identity"><small>本浏览器的设备编号</small><code>'+esc(a.id)+'</code></div>'+
 '<form id="login">'+(!a.trusted&&a.local?'<label>本地服务启动窗口显示的登录码<input name="code" type="password" autocomplete="off" maxlength="32"></label>':'')+
 '<div class="row"><button type="submit" class="primary">'+(a.trusted?'使用本机登录':'验证并登录')+icon('go')+'</button>'+link('#home','返回用户版','ink')+'</div></form>'+
 '<p id="loginError" role="alert"></p><small>登录有效期 8 小时。请只授权自己的浏览器，公用电脑请使用用户版。</small></section>';
}
function manageDocs(q=''){
 const list=cat.docs.filter(d=>[d.title,d.category,...d.sections.map(s=>s.text)].join(' ').includes(q));
 return list.length?tbl('题名|专题|当前版本|操作',list.map(d=>[
 link('#versions/'+d.id,esc(d.title),'ink'),esc(d.category),badge('v'+d.version)+'<small>'+d.sections.length+' 个片段</small>',
 '<div class="row">'+btn('changeDoc','编辑',d.id,'plain')+link('#versions/'+d.id,'版本对照','ink')+link('#log/document/'+d.id,'日志','ink')+btn('deleteDoc','删除',d.id,'plain warn')+'</div>'])):empty('没有符合条件的文献');
}
async function managePage(tab){
 const key=Object.hasOwn(adminTabs,tab)?tab:'document';
 const top=title('数据管理','操作将同步到共享知识库，每次保存都会留下记录。',link('#log','查看操作日志 '+icon('go'),'button'))+tabs(adminTabs,key,'admin');
 if(key==='document')return top+box('在库文献 · '+cat.docs.length,'<input type="search" id="manageFilter" placeholder="查找题名、专题或正文" aria-label="筛选文献"><div id="docRows">'+manageDocs()+'</div>',editLink());
 if(key==='trash'){
  trash=await call('admin/trash');
  return top+box('已删除文献 · '+trash.length,'<p>这些文献已退出检索。可核对原版本，恢复时会发布一个新版本。</p>'+(trash.length?tbl('题名|末版|删除时间 UTC|操作',trash.map(d=>[esc(d.title),'v'+d.ver,esc(d.removed),'<div class="row">'+link('#versions/'+d.doc_id,'查看版本','ink')+link('#log/document/'+d.doc_id,'日志','ink')+btn('recoverDoc','恢复',d.doc_id)+'</div>'])):empty('回收站为空')));
 }
 const obj=await call('admin/rows?table='+key);
 adminRows=obj.rows;adminSelf=obj.self;adminTable=key;
 const [label,pk,pkLabel,...cols]=adminTables[key],device=key==='admin_device';
 const help={admin_device:'仅授权你信任的浏览器。任何能使用该浏览器配置的人都可登录。撤销设备将同时终止其管理会话。',topic:'新主题会出现在文献编辑和问答筛选中。已被引用的主题不能删除。',test_question:'新增题目保存在题库中。只有标注了相关片段的题目才计入检索评测。',agent:'责任者与文献通过署名关联。已被引用的记录无法直接删除。',source:'来源通过采集记录关联文献。维护来源名称和入口网址不会改变历史片段。'};
 return top+box(label+' · '+adminRows.length,'<p>'+help[key]+'</p>'+tbl([pkLabel,...cols.map(x=>x[1]),'操作'].join('|'),adminRows.map((r,i)=>[device?'<code>'+esc(r[pk])+'</code>':esc(r[pk]),...cols.map(c=>esc(r[c[0]]||'—')),device&&r[pk]===obj.self?badge('本机'):'<div class="row">'+btn('rowEdit','编辑',i,'plain')+btn('rowDel',device?'撤销':'删除',i,'plain warn')+'</div>'])),btn('rowAdd',icon('plus')+(device?'授权新设备':'新增'+label),'','primary'));
}
function rowForm(action,index){
 const t=adminTable,[label,pk,pkLabel,...cols]=adminTables[t],before=action==='add'?null:adminRows[index],remove=action==='delete',device=t==='admin_device';
 const op=remove?device?'撤销授权':'删除':before?'修改':device?'授权':'新增';
 rowDraft={action,entity:t,before,key:before?.[pk]};
 const key=before?'<p>'+pkLabel+'　'+esc(before[pk])+'</p>':device||t==='topic'?'<label>'+pkLabel+'<input name="key" required '+(device?'pattern="[0-9a-f]{32}" maxlength="32" placeholder="粘贴另一浏览器显示的 32 位设备编号"':'maxlength="30"')+'></label>':'';
 const fields=cols.map(([field,title,limit,required=true])=>'<label>'+esc(title)+(required?'':'（可选）')+(Array.isArray(limit)?'<select name="'+field+'">'+opts(limit,before?.[field])+'</select>':'<input name="'+field+'" '+(required?'required':'')+' maxlength="'+limit+'" value="'+esc(before?.[field])+'">')+'</label>').join('');
 pop(op+' · '+label,'<form id="rowForm" class="stack">'+key+(remove?'<blockquote>'+esc(before[cols[0][0]])+'</blockquote><p>确认'+op+'这条记录？操作日志将保留本次变更。</p>':fields)+notes+submitButton('确认'+op,remove)+'</form>');
}
function stateText(v){
 if(!v)return '—';
 const labels={title:'题名',category:'专题',status:'状态',version:'版本',restoredFrom:'恢复自',topic_name:'主题',description:'说明',label:'设备名称',device_id:'设备编号',name:'名称',source_type:'来源类型',entry_url:'入口地址',agent_type:'类型',authority_id:'权威标识',question_text:'题目',note:'备注',created_at:'创建时间'};
 return Object.entries(v).filter(([k,x])=>labels[k]&&x!==null).map(([k,x])=>'<div>'+labels[k]+'　'+esc(['version','restoredFrom'].includes(k)?'v'+x:x)+'</div>').join('');
}
async function auditPage(table,id,cursor){
 const filters={all:'全部',document:'文献',...Object.fromEntries(Object.entries(adminTables).map(([k,v])=>[k,v[0]]))};
 const key=Object.hasOwn(filters,table)?table:'all',docId=key==='document'?safeNum(id):0;
 const params=new URLSearchParams();
 if(key!=='all')params.set('entity',key);
 if(docId)params.set('doc',docId);
 if(safeNum(cursor))params.set('before',safeNum(cursor));
 const {rows,more}=await call('admin/log?'+params);
 const subject=docId?' · '+(doc(docId)?.name||'文献 #'+docId):'';
 return title('操作日志'+subject,'展示管理端成功提交的操作，按时间倒序排列。展开可查看变更前后。',link('#admin','返回数据管理','button'))+tabs(filters,key,'log')+
 box('变更记录',rows.map(r=>{
  const a=r.after_json,b=r.before_json,v=a||b;
  const summary=v.title||v.name||v.question_text||v.topic_name||v.label||r.record_key;
  return '<details class="entry"><summary><span>'+flag(r.operation,r.operation.includes('删')?'removed':'')+' '+esc(filters[r.entity])+' · '+esc(summary)+'</span><small>'+esc(r.at_utc)+' UTC　'+esc(r.actor)+'</small><p>'+esc(r.reason)+'</p></summary>'+
  '<div class="twins"><div><small>变更前</small>'+stateText(b)+'</div><div><small>变更后</small>'+stateText(a)+'</div></div><div class="row"><small>记录 #'+r.log_id+'　'+esc(r.entity)+' / '+esc(r.record_key)+'</small>'+
  (r.entity==='document'?link('#versions/'+r.record_key+'/'+a.version+(b&&a.version!==b.version?'/'+b.version:''),'查看版本原文 '+icon('go'),'ink'):'')+'</div></details>';
 }).join('')||empty('还没有符合条件的操作记录。'))+
 '<div class="row actions">'+(safeNum(cursor)?link('#log/'+key+'/'+docId,'回到最新','button'):'')+(more?link('#log/'+key+'/'+docId+'/'+rows.at(-1).log_id,'更早记录 '+icon('go'),'button'):'')+'</div>';
}
function docAction(kind,id){
 const d=kind==='recover'?trash.find(x=>+x.doc_id===+id):doc(id),remove=kind==='remove';
 const text=remove?'删除后将从文献库和检索结果移除。原有版本、旧引用与操作日志仍然保留，可从回收站恢复。':'恢复后将生成新的生效版本，并重新进入问答检索。';
 pop((remove?'删除':'恢复')+'文献','<form class="stack" id="docAction" data-kind="'+kind+'" data-doc="'+id+'" data-base="'+(d.version||d.ver)+'"><blockquote>'+esc(d.title)+'</blockquote><p>'+text+'</p>'+notes+submitButton(remove?'确认删除':'确认恢复',remove)+'</form>');
}
async function manageSubmit(f){
 if(!['login','docAction','rowForm'].includes(f.id))return;
 const b=f.querySelector('[type=submit]'),values=Object.fromEntries(new FormData(f));
 b.disabled=true;
 try{
  if(f.id==='login'){
   await call('admin/login',{code:values.code});cat=await call('catalog');
   if(!cat.admin)throw Error('请允许本站使用 Cookie 后再登录');
   goto('admin/document');return;
  }
  if(f.id==='docAction'){
   const p=await call('admin/document',{action:f.dataset.kind,doc:+f.dataset.doc,base:+f.dataset.base,note:values.note});
   cat=await call('catalog');goto(p.removed?'admin/trash':'versions/'+p.doc);toast(p.removed?'已移入回收站，操作已记录':'已恢复为 v'+p.version);return;
  }
  await call('admin/row',{...rowDraft,key:rowDraft.key||values.key,values,note:values.note});
  if(rowDraft.entity!=='admin_device'){
   try{cat=await call('catalog')}catch(e){modal.close();toast('数据已保存，刷新失败。'+e.message);return}
  }
  goto('admin/'+rowDraft.entity);toast('数据已保存，操作已记录');
 }catch(e){if(f.id==='login')$('loginError').textContent=e.message;else throw e}
 finally{b.disabled=false}
}
async function manageClick(a,id){
 if(a==='logout'){
  await call('admin/logout',{});cat=await call('catalog');snapshot=0;ver=[];adminRows=[];trash=[];current=data=rowDraft=null;goto('home');toast('已退出管理端');return;
 }
 if(a==='changeDoc'){
  current=doc(id);ver=await call('versions?id='+current.id);
  if(!ver[0]||ver[0].no!==current.version||ver[0].to)throw Error('文献已变动，请刷新页面');
  editor(false);
 }
 if(a==='deleteDoc')docAction('remove',id);
 if(a==='recoverDoc')docAction('recover',id);
 if(['rowAdd','rowEdit','rowDel'].includes(a))rowForm({rowAdd:'add',rowEdit:'update',rowDel:'delete'}[a],+id);
}
document.addEventListener('input',e=>{if(e.target.id==='manageFilter')$('docRows').innerHTML=manageDocs(e.target.value.trim())});

