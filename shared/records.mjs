import {vector,terms,counts} from './search.mjs';
export const fields=[["knowledge_base","文化遗产知识库",[["kb_id","知识库ID"],["name","名称"],["domain_desc","领域说明"],["created_at","创建时间"],["status","状态"]]],["document","文献",[["doc_id","文献ID"],["kb_id","知识库ID"],["title","题名"],["category","文献类别"],["pub_date","发布日期"],["std_identifier","标准标识"],["mgmt_status","管理状态"]]],["agent","责任者",[["agent_id","责任者ID"],["name","规范名称"],["agent_type","责任者类型"],["authority_id","权威标识"]]],["authorship","署名",[["doc_id","文献ID"],["agent_id","责任者ID"],["role","主要角色"],["seq_no","署名顺序"]]],["source","来源",[["source_id","来源ID"],["name","来源名称"],["source_type","来源类型"],["entry_url","入口地址"]]],["source_file","原件文件",[["file_uri","原件地址"],["file_digest","原件摘要"]]],["doc_version","处理版本",[["doc_id","文献ID"],["version_no","版本序号"],["file_uri","原件地址"],["text_uri","规范文本地址"],["text_digest","规范文本摘要"],["parse_config","解析分段配置"],["change_reason","变更原因"],["status","处理状态"],["valid_from","生效时间"],["valid_to","失效时间"]]],["acquisition","采集记录",[["acq_id","采集ID"],["source_id","来源ID"],["doc_id","文献ID"],["first_version_no","初收版本序号"],["locator","来源定位符"],["acquired_at","采集时间"],["status","采集状态"],["fail_reason","失败原因"]]],["chunk","文本片段",[["chunk_id","片段ID"],["doc_id","文献ID"],["version_no","版本序号"],["seq_no","片段序号"],["content","正文"],["section_path","章节路径"],["page_start","起页"],["page_end","止页"],["para_no","段落号"],["char_start","起偏移"],["char_end","止偏移"],["loc_precision","定位精度"],["completeness","语义完整性"]]],["topic","主题标签",[["topic_name","规范主题名"],["description","主题说明"]]],["doc_topic","文献标注",[["doc_id","文献ID"],["topic_name","规范主题名"]]],["chunk_topic","片段标注",[["chunk_id","片段ID"],["topic_name","规范主题名"]]],["keyword","关键词",[["lang","语言"],["term","规范词"]]],["chunk_keyword","提取",[["chunk_id","片段ID"],["lang","语言"],["term","规范词"],["term_freq","词频"],["weight","权重"]]],["model_config","模型配置",[["config_id","配置ID"],["model_name","模型名称"],["revision","修订标识"],["purpose","用途"]]],["embedding_config","嵌入配置",[["config_id","配置ID"],["dimension","输出维度"],["distance_metric","距离度量"],["query_preprocess","查询预处理"],["doc_preprocess","文档预处理"]]],["embedding_vector","向量内容",[["config_id","配置ID"],["input_digest","输入摘要"],["vec","向量值"]]],["chunk_embedding","片段编码",[["chunk_id","片段ID"],["config_id","配置ID"],["input_digest","输入摘要"],["status","生成状态"],["succeeded_at","成功时间"],["fail_reason","失败原因"]]],["app_user","用户",[["user_id","用户ID"],["display_name","显示名称"],["account_status","账户状态"]]],["test_question","测试题",[["question_id","测试题ID"],["question_text","题目正文"],["note","题目说明"],["created_at","创建时间"]]],["search_request","检索请求",[["request_id","请求ID"],["user_id","用户ID"],["kb_id","知识库ID"],["embed_config_id","嵌入配置ID"],["question_id","测试题ID"],["query_text","问题正文"],["search_mode","检索方式"],["filters","筛选条件"],["tokenizer_config","分词配置"],["channel_k","通道候选数"],["rrf_k","融合常数"],["top_n","返回数"],["exec_status","执行状态"],["requested_at","发起时间"],["elapsed_ms","耗时"]]],["search_result","检索结果项",[["request_id","请求ID"],["chunk_id","片段ID"],["kw_rank","关键词名次"],["vec_rank","向量名次"],["kw_score","词项分数"],["vec_distance","向量距离"],["final_rank","最终名次"],["in_context","是否入上下文"],["origin","产生方式"]]],["answer","回答文本",[["request_id","请求ID"],["round_no","回答轮次"],["gen_config_id","生成配置ID"],["answer_text","回答正文"],["status","回答状态"],["prompt_version","提示词版本"],["gen_params","生成参数"],["generated_at","生成时间"],["fail_reason","失败原因"]]],["citation","引用",[["request_id","请求ID"],["round_no","回答轮次"],["chunk_id","片段ID"],["cite_order","引用顺序"],["ev_start","证据起偏移"],["ev_end","证据止偏移"]]],["relevance_label","相关性标注",[["question_id","测试题ID"],["chunk_id","片段ID"],["grade","相关等级"],["labeled_at","标注时间"]]]];
export const makeId=()=>parseInt(crypto.randomUUID().replaceAll('-','').slice(0,12),16)+10;
export const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
export async function versions(db,doc,meta=[]){
 const r=await db.all(`select d.title,d.category,v.version_no,v.file_uri,v.text_digest,v.change_reason,v.status,v.valid_from,v.valid_to,v.parse_config,
   c.chunk_id,c.seq_no,c.section_path,c.content,c.char_start,c.char_end,b.input_digest,b.status as encoding
   from doc_version v join document d on d.doc_id=v.doc_id
   left join chunk c on c.doc_id=v.doc_id and c.version_no=v.version_no
   left join chunk_embedding b on b.chunk_id=c.chunk_id and b.config_id in (1,4)
   where v.doc_id=? and d.kb_id=1 order by v.version_no desc,c.seq_no`,[doc]);
 const list=[];
 for(const x of r){
  let v=list.at(-1);
  if(v?.no!==+x.version_no){
   v={no:+x.version_no,file:x.file_uri,digest:x.text_digest,reason:x.change_reason,from:x.valid_from,to:x.valid_to,status:x.status,config:JSON.parse(x.parse_config||'{}'),sections:[]};
   const original=meta.find(m=>m.id===+doc);
   v.title=v.config.title||original?.title||x.title;
   v.category=v.config.category||original?.category||x.category;
   list.push(v);
  }
  if(x.chunk_id)v.sections.push({id:+x.chunk_id,heading:x.section_path,text:x.content,seq:+x.seq_no,start:+x.char_start,end:+x.char_end,hash:x.input_digest,encoding:x.encoding});
 }
 return list;
}
// D1 新索引按向量输入摘要复用。旧库只读时不建表，也不回填历史片段。
export async function hasTermPack(db){
 return db.kind==='Cloudflare D1'&&!!(await db.all("select 1 from sqlite_master where type='table' and name='term_pack'")).length;
}
export async function initTermPack(db){
 if(db.kind==='Cloudflare D1'&&!await hasTermPack(db))await db.all(`create table if not exists term_pack (
 config_id integer not null, input_digest text not null, weights text not null,
 primary key(config_id,input_digest),
 foreign key(config_id,input_digest) references embedding_vector(config_id,input_digest)
 ) without rowid`);
}
export async function stats(db,user,full=true){
 // 个人表仅计本会话和公共样例，匿名用户标识不返回。
 const privateTables=['search_request','search_result','answer','citation'];
 const sizes=fields.map(([table])=>{
  const scope=privateTables.includes(table)?' where request_id in (select request_id from search_request where user_id=1 or user_id=?)':table==='app_user'?' where user_id=1 or user_id=?':'';
  return '(select count(*) from '+table+scope+') as '+table+'_n';
 });
 if(await hasTermPack(db))sizes.push('(select count(*) from term_pack) as packed');
 const [n]=await db.all('select '+sizes.join(','),Array(5).fill(user));
 const tables=fields.map(([name,label,cols])=>({name,label,cols,count:+n[name+'_n']}));
 if(!full)return {tables,packed:n.packed};
 const models=await db.all('select m.*,e.dimension,e.distance_metric,e.query_preprocess,e.doc_preprocess from model_config m left join embedding_config e on m.config_id=e.config_id order by m.config_id');
 const acq=await db.all(`select a.acq_id,a.doc_id,a.first_version_no,a.status,a.fail_reason,a.acquired_at,a.locator,s.name,d.title,g.name as author
 from acquisition a join source s on a.source_id=s.source_id left join document d on d.doc_id=a.doc_id
 left join authorship au on au.doc_id=a.doc_id and au.seq_no=1 left join agent g on g.agent_id=au.agent_id
 order by a.acquired_at desc,a.acq_id desc limit 500`);
 return {models,acq,tables,packed:n.packed};
}
export async function inspect(db,id){
 const [row]=await db.all(`select c.*,v.title,v.locator,v.sources,v.authors,b.status,b.input_digest,b.config_id,e.vec,
 (select group_concat(t.topic_name) from chunk_topic t where t.chunk_id=c.chunk_id) as tags
 from chunk c join v_chunk_citation v on v.chunk_id=c.chunk_id
 left join chunk_embedding b on b.chunk_id=c.chunk_id and b.config_id in (1,4)
 left join embedding_vector e on e.config_id=b.config_id and e.input_digest=b.input_digest where c.chunk_id=?`,[id]);
 if(!row)return;
 const pack=row.input_digest&&await hasTermPack(db)&&(await db.all('select weights from term_pack where config_id=? and input_digest=?',[row.config_id,row.input_digest]))[0];
 const words=pack?await db.all(`select key as term,value as term_freq,round(1.0*value/sum(value) over(),6) as weight
 from json_each(?) order by weight desc,term`,[pack.weights]):await db.all('select term,term_freq,weight from chunk_keyword where chunk_id=? order by weight desc,term',[id]);
 return {...row,words,vec:JSON.parse(row.vec||'[]')};
}
// 对比实际引用与当前正文，仅向本人和教学样例提供可回放的问题。
export async function impact(db,id,owner){
 const joins=` from citation x join chunk c on c.chunk_id=x.chunk_id
 join search_request r on r.request_id=x.request_id join app_user u on u.user_id=r.user_id
 left join doc_version v on v.doc_id=c.doc_id and v.valid_to is null and v.status='成功'
 where c.doc_id=? and (v.version_no is null or c.version_no<>v.version_no)`;
 const changed=`not exists(select 1 from chunk live where live.doc_id=c.doc_id and live.version_no=v.version_no and live.content=c.content)`;
 const totals=await db.all(`select c.version_no as version,count(distinct x.request_id) as queries,
 count(distinct case when `+changed+` then x.request_id end) as review`+joins+' group by c.version_no order by c.version_no desc',[id]);
 const items=await db.all(`select distinct x.request_id as id,x.round_no as round,c.version_no as version,r.query_text as question,
 case when `+changed+` then 1 else 0 end as review`+joins+` and (r.user_id=1 or (r.user_id=? and u.display_name=?))
 order by version desc,id desc limit 40`,[id,...owner]);
 return {totals,items};
}
export async function trace(db,id,user,meta=[]){
 const [r]=await db.all(`select s.* from search_request s join app_user u on u.user_id=s.user_id where s.request_id=? and (s.user_id=1 or (s.user_id=? and u.display_name=?))`,[id,...user]);
 if(!r)return;
 const [hits,answers,links]=await Promise.all([
 db.all(`select x.*,x.in_context+0 as used,c.doc_id,c.version_no,c.content,c.section_path,c.char_start,c.char_end,c.seq_no,d.title,v.parse_config,v.text_digest,
 (select a.locator from acquisition a join doc_version av on av.doc_id=a.doc_id and av.version_no=a.first_version_no where a.doc_id=c.doc_id and av.file_uri=v.file_uri and a.status='成功' order by a.acq_id limit 1) as url
 from search_result x join chunk c on c.chunk_id=x.chunk_id join document d on d.doc_id=c.doc_id
 join doc_version v on v.doc_id=c.doc_id and v.version_no=c.version_no where x.request_id=? order by x.final_rank`,[id]),
 db.all('select * from answer where request_id=? order by round_no',[id]),
 db.all('select * from citation where request_id=? order by round_no,cite_order',[id])]);
 const policy=JSON.parse(r.filters||'{}');
 return {id,q:r.query_text,mode:r.search_mode,category:policy.category||'',snapshot:policy.snapshot||0,top:+r.top_n,time:r.requested_at,ms:+r.elapsed_ms,example:+r.user_id===1,
 hits:hits.map(h=>({chunkId:+h.chunk_id,docId:+h.doc_id,version:+h.version_no,title:JSON.parse(h.parse_config||'{}').title||meta.find(m=>m.id===+h.doc_id)?.title||h.title,source:h.url,peer:JSON.parse(h.parse_config||'{}').peer,ref:JSON.parse(h.parse_config||'{}').refs?.[+h.seq_no-1],extra:JSON.parse(h.parse_config||'{}').extra,heading:h.section_path,text:h.content,start:+h.char_start,end:+h.char_end,seq:+h.seq_no,digest:h.text_digest,kwRank:+h.kw_rank,vecRank:+h.vec_rank,rank:+h.final_rank,kw:+h.kw_score,sim:h.vec_distance===null?0:1-Number(h.vec_distance),used:!!+h.used})),
 rounds:answers.map(a=>({round:+a.round_no,answer:a.answer_text,prompt:a.prompt_version,config:+a.gen_config_id,status:a.status,time:a.generated_at,...JSON.parse(a.gen_params||'{}'),
 cites:links.filter(l=>+l.round_no===+a.round_no).map(x=>({id:+x.chunk_id,from:+x.ev_start,to:+x.ev_end}))}))};
}
// 一次事务发布一个新版本。复用旧文件时不改变旧片段和引用。
export async function publish(db,input,meta,at,audit){
 const doc=Number(input.doc)||0,create=!doc;
 const prior=create?[]:await versions(db,doc,meta),base=prior[0];
 if(!create&&(!base||base.no!==input.base||!!base.to!==!!input.recover))return {error:'当前版本已更新，请刷新后再试'};
 const id=doc||makeId(),no=(base?.no||0)+1;
 const old=input.restore?prior.find(x=>x.no===input.restore):null;
 if(input.restore&&!old)return {error:'未找到历史版本'};
 const name=String(old?.title??input.name??base?.title??'').trim(),category=old?.category??input.category??base?.category;
 if(!name||name.length>120||name.includes('\0')||typeof category!=='string'||!(await db.all('select topic_name from topic where topic_name=?',[category])).length)return {error:'请填写标题和有效专题'};
 const sections=(old?.sections||input.sections);
 if(!Array.isArray(sections)||!sections.length||sections.length>20||sections.some(s=>typeof s?.heading!=='string'||!s.heading.trim()||s.heading.length>60||typeof s.text!=='string'||!s.text.trim()||s.text.includes('\0')))return {error:'请填写 1 至 20 段正文和小标题'};
 const body=sections.map(s=>s.text).join('\n');
 if([...body].length>4000)return {error:'演示库单篇最多接收 4000 字'};
 if(!create&&!input.recover&&base.title===name&&base.category===category&&JSON.stringify(base.sections.map(s=>[s.heading,s.text]))===JSON.stringify(sections.map(s=>[s.heading,s.text])))return {error:'与当前版本完全相同，未重复发布'};
 const hash=await digest(body),same=prior.find(x=>x.digest===hash),file=same?.file||'db://document/'+id+'/v'+no;
 const reason=create?'首次导入':base.digest===hash&&base.title===name&&base.category===category?'重新分段':'原件更新';
 const note=(old?'从 v'+old.no+' 恢复为新版本。':'')+String(input.note||reason).trim().slice(0,200);
 const ops=[],put=(s,...p)=>ops.push([s,p]),ignore=db.kind==='MySQL'?'insert ignore into ':'insert or ignore into ';
 if(audit)ops.push(audit(id,name,category,no));
 if(create){
  put("insert into document(doc_id,kb_id,title,category,pub_date,std_identifier) values(?,1,?,?,?,?)",id,name,category,at.slice(0,10),'LOCAL-'+id);
  put(ignore+"agent(agent_id,name,agent_type) values(2,'知识库编辑','个人')");
  put("insert into authorship(doc_id,agent_id,role,seq_no) values(?,2,'录入',1)",id);
  put('insert into doc_topic(doc_id,topic_name) values(?,?)',id,category);
 }else{
  if(!input.recover)put('update doc_version set valid_to=? where doc_id=? and version_no=? and valid_to is null',at,id,input.base);
  put("update document set title=?,category=?,mgmt_status='在库' where doc_id=?",name,category,id);
  if(category!==base.category){
   put('delete from doc_topic where doc_id=? and topic_name=?',id,base.category);
   put(ignore+'doc_topic(doc_id,topic_name) values(?,?)',id,category);
  }
 }
 if(!same)put('insert into source_file(file_uri,file_digest) values(?,?)',file,hash);
 put("insert into doc_version(doc_id,version_no,file_uri,text_uri,text_digest,parse_config,change_reason,status,valid_from) values(?,?,?,?,?,?,?,'成功',?)",id,no,file,file,hash,JSON.stringify({...(same?.config||{project:base?.config.project,kind:base?.config.kind,year:base?.config.year}),title:name,category,note,split:'section',offset:'codepoint',restoredFrom:old?.no}),reason,at);
 if(!same){
  put(ignore+"source(source_id,name,source_type) values(3,'编辑录入','用户录入')");
  put("insert into acquisition(acq_id,source_id,doc_id,first_version_no,locator,acquired_at,status) values(?,3,?,?,?,?,'成功')",makeId(),id,no,file,at);
 }
 // D1 将同类数据放入 JSON 数组，避免按每个分词发一条操作。
 const pack=new Map();
 function write(s,...p){
  if(db.kind!=='Cloudflare D1')return put(s,...p);
  if(!pack.has(s))pack.set(s,[]);
  pack.get(s).push(p);
 }
 const config=meta.length>=50?4:1;
 let pos=0;
 for(const [i,s] of sections.entries()){
  const cid=makeId(),end=pos+[...s.text].length;
  write("insert into chunk(chunk_id,doc_id,version_no,seq_no,content,section_path,para_no,char_start,char_end,loc_precision,completeness) values(?,?,?,?,?,?,?,?,?,'精确','完整')",cid,id,no,i+1,s.text,s.heading,i+1,pos,end);pos=end+1;
  write('insert into chunk_topic(chunk_id,topic_name) values(?,?)',cid,category);
  const value=[name,category,s.heading,s.text].join(' '),tokens=terms(value),key=await digest(value);
  if(db.kind!=='Cloudflare D1')for(const [t,n] of counts(tokens)){
   write(ignore+"keyword(lang,term) values('zh',?)",t);
   write("insert into chunk_keyword(chunk_id,lang,term,term_freq,weight) values(?,'zh',?,?,?)",cid,t,n,+(n/tokens.length).toFixed(6));
  }
  write(ignore+'embedding_vector(config_id,input_digest,vec) values(?,?,?)',config,key,JSON.stringify(vector(value,meta)));
  if(db.kind==='Cloudflare D1')write(ignore+'term_pack(config_id,input_digest,weights) values(?,?,?)',config,key,JSON.stringify(Object.fromEntries(counts(tokens))));
  write("insert into chunk_embedding(chunk_id,config_id,input_digest,status,succeeded_at) values(?,?,?,'成功',?)",cid,config,key,at);
 }
 for(const [sql,rows] of pack){
  let i=0;
  const query=sql.replace(/ values\((.+)\)$/,(_,v)=>' select '+v.replace(/\?/g,()=>"json_extract(value,'$["+(i++)+"]')")+' from json_each(?)');
  put(query,JSON.stringify(rows));
 }
 await initTermPack(db);
 await db.batch(ops);
 return {doc:id,version:no,reason};
}
