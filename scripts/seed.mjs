import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {groups,terms,counts,vector,search,evaluate} from '../shared/search.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>JSON.parse(readFileSync(resolve(root,'data',f),'utf8'));
const docs=read('catalog.json'), questions=read('questions.json');
const hash=x=>createHash('sha256').update(x).digest('hex');
const data={},rows=[],words=new Set(),author='遗迹文库编写组（模拟）',time='2025-12-01 08:00:00';
function add(table,cols,...values){
 if(!data[table])data[table]={cols,rows:[]};
 if(cols!==data[table].cols)throw Error('列不一致 '+table);
 if(cols.split(',').length!==values.length)throw Error(table);
 data[table].rows.push(values);
}
add('knowledge_base','kb_id,name,domain_desc,created_at',1,'文化遗产知识库','给生成式人工智能提供可追溯的文化遗产证据','2025-10-01 08:00:00');
add('agent','agent_id,name,agent_type',1,author,'机构');
for(let i=1;i<3;i++)add('source','source_id,name,source_type,entry_url',i,i===1?'UNESCO 世界遗产中心':'UNESCO 非物质文化遗产名录','公开网页',i===1?'https://whc.unesco.org/':'https://ich.unesco.org/');
for(const g of groups)add('topic','topic_name,description',g,g+'专题');
add('model_config','config_id,model_name,revision,purpose',1,'中文领域概念向量','2.0','嵌入');
add('model_config','config_id,model_name,revision,purpose',2,'基于原句的证据摘编','1.0','生成');
add('model_config','config_id,model_name,revision,purpose',3,'外部文本生成接口','兼容接口 v1','生成');
add('embedding_config','config_id,dimension,distance_metric,query_preprocess,doc_preprocess',1,vector('',docs).length,'cosine','同义概念匹配、归一化','标题、主题、节名及正文概念归一化');
const vectors=new Set(),prior=[[],[],[]];
const dates=['2025-10-01 08:00:00','2025-11-01 08:00:00',time,null];
for(const d of docs){
 const id=d.id,uri='catalog.json#doc-'+id,source=d.source.includes('ich.unesco')?2:1;
 add('document','doc_id,kb_id,title,category,pub_date,std_identifier',id,1,d.title,d.category,'2025-10','YJ-'+String(id).padStart(3,'0'));
 add('authorship','doc_id,agent_id,role,seq_no',id,1,'编写',1);
 add('doc_topic','doc_id,topic_name',id,d.category);
 const [a,b,c]=d.sections;
 const versions=[[a,b],[a,{heading:b.heading+' / '+c.heading,text:b.text+'\n'+c.text}],d.sections];
 const notes=['收录「'+a.heading+'」与「'+b.heading+'」','补入「'+c.heading+'」，与上一节合并索引','将「'+c.heading+'」拆为独立证据，正文未变'];
 for(const [v,sections] of versions.entries()){
 const file=v?uri:'drafts.json#doc-'+id,body=sections.map(s=>s.text).join('\n'),digest=hash(body);
 if(v!==2)add('source_file','file_uri,file_digest',file,digest);
 add('doc_version','doc_id,version_no,file_uri,text_uri,text_digest,parse_config,change_reason,status,valid_from,valid_to',id,v+1,file,file,digest,JSON.stringify({split:v===1?'merge-last':'section',offset:'codepoint',note:notes[v]}),['首次导入','原件更新','重新分段'][v],'成功',dates[v],dates[v+1]);
 if(v!==2)add('acquisition','acq_id,source_id,doc_id,first_version_no,locator,acquired_at,status,fail_reason',id+v*100,source,id,v+1,d.source,dates[v],'成功',null);
 let off=0;
 for(const [n,original] of sections.entries()){
   const s={...original,id:v===2?original.id:1000*(v+1)+id*10+n+1};
   const end=off+[...s.text].length;
   add('chunk','chunk_id,doc_id,version_no,seq_no,content,section_path,para_no,char_start,char_end,loc_precision,completeness',s.id,id,v+1,n+1,s.text,s.heading,n+1,off,end,'精确','完整');off=end+1;
   add('chunk_topic','chunk_id,topic_name',s.id,d.category);
   const input=[d.name,d.category,s.heading,s.text].join(' '),tokens=terms(input),vec=vector(input,docs),key=hash(input);
   for(const [t,f] of counts(tokens)){
     if(!words.has(t)){words.add(t);add('keyword','lang,term','zh',t)}
     add('chunk_keyword','chunk_id,lang,term,term_freq,weight',s.id,'zh',t,f,+(f/tokens.length).toFixed(6));
   }
   if(!vectors.has(key)){vectors.add(key);add('embedding_vector','config_id,input_digest,vec',1,key,JSON.stringify(vec))}
   add('chunk_embedding','chunk_id,config_id,input_digest,status,succeeded_at',s.id,1,key,'成功',dates[v]);
   const row={docId:id,category:d.category,tf:Object.fromEntries(counts(tokens)),length:tokens.length,vec,...s};
   prior[v].push(row);if(v===2)rows.push(row);
 }
 }
}
for(const [n,status] of ['重复','失败','仅书目'].entries()){
 add('acquisition','acq_id,source_id,doc_id,first_version_no,locator,acquired_at,status,fail_reason',300+n,1,n+1,n?null:2,docs[n].source,time,status,n===1?'模拟任务超时，保留已收录版本':null);
}
for(const [i,[q,ids]] of questions.entries()){
 add('test_question','question_id,question_text,note,created_at',i+1,q,'示例相关性判断，非独立盲评',time);
 for(const id of ids)add('relevance_label','question_id,chunk_id,grade,labeled_at',i+1,id,3,time);
}
add('app_user','user_id,display_name',1,'示例读者');
// 三次不同时间的归档请求保留当时的候选顺序和证据，供课堂复核。
for(const [index,[q,ids]] of [...questions,questions[0],questions[0]].entries()){
 const rid=index+1,v=index<questions.length?2:index-questions.length,at=dates[v].replace('08:','09:');
 const pool=prior[v],hits=search(q,pool,docs);
 add('search_request','request_id,user_id,kb_id,embed_config_id,question_id,query_text,search_mode,filters,tokenizer_config,channel_k,rrf_k,top_n,exec_status,requested_at',rid,1,1,1,index<questions.length?rid:null,q,'混合',JSON.stringify({snapshot:v+1}),'中文双字词',20,60,6,'成功',at);
 const ev=hits.filter(h=>ids.includes(h.chunkId)||v<2&&h.docId===1).slice(0,2);
 if(!ev.length)ev.push(hits[0]);
 for(const h of hits)add('search_result','request_id,chunk_id,kw_rank,vec_rank,kw_score,vec_distance,final_rank,in_context,origin',rid,h.chunkId,h.kwRank,h.vecRank,h.kwRank?+h.kw.toFixed(6):null,h.vecRank?1-h.sim:null,h.rank,ev.includes(h)?1:0,'检索命中');
 const texts=ev.map(h=>pool.find(x=>x.id===h.chunkId));
 const ok=v!==0;
 add('answer','request_id,round_no,gen_config_id,answer_text,status,prompt_version,gen_params,generated_at',rid,1,ok?2:null,ok?texts.map((x,i)=>x.text+' ['+(i+1)+']').join('\n'):'当时的导读尚未收录丝路文化交流的段落。',ok?'已生成':'依据不足','evidence-v1',JSON.stringify({type:ok?'原文摘编':'依据不足'}),at);
 if(ok)texts.forEach((lead,i)=>add('citation','request_id,round_no,chunk_id,cite_order,ev_start,ev_end',rid,1,lead.id,i+1,0,[...lead.text].length));
}
const literal=x=>x===null?'null':typeof x==='number'?String(x):"'"+x.replaceAll("'","''")+"'";
const sql=[];
for(const [k,v] of Object.entries(data)){
 const step=k==='chunk_keyword'||k==='keyword'?600:100;
 for(let i=0;i<v.rows.length;i+=step)sql.push('insert into '+k+' ('+v.cols+') values\n'+v.rows.slice(i,i+step).map(r=>'('+r.map(literal).join(', ')+')').join(',\n'));
}
const save=(f,x)=>writeFileSync(resolve(root,f),x);
mkdirSync(resolve(root,'generated'),{recursive:true});
save('generated/seed.json',JSON.stringify(sql.map(x=>x.replace(/^insert into/,'insert or ignore into'))));
save('data/drafts.json',JSON.stringify(docs.map(d=>({id:d.id,sections:d.sections.slice(0,2).map(({heading,text})=>({heading,text}))})),null,2));
save('sql/02_seed.sql',"use database_114;\nset names utf8mb4;\nset time_zone = '+00:00';\nstart transaction;\n\n"+sql.join(';\n\n')+';\n\ncommit;\n');
console.log('batches',sql.length,'max bytes',Math.max(...sql.map(x=>Buffer.byteLength(x))));
console.log('tables',Object.keys(data).length,'docs',docs.length,'chunks',rows.length,'terms',words.size,'tests',questions.length);
console.log(evaluate(questions.map(([q,ids])=>({q,ids})),rows,docs).map(x=>[x.mode,x.hit,x.mrr,x.ndcg,x.details.map(d=>d.first)]));
