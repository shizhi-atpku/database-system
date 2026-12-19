import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {groups,terms,counts,vector,search,evaluate} from '../shared/search.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>JSON.parse(readFileSync(resolve(root,'data',f),'utf8'));
const docs=read('catalog.json'), questions=read('questions.json');
const hash=x=>createHash('sha256').update(x).digest('hex');
const data={},rows=[],words=new Set(),author='遗迹文库编写组（模拟）',time='2026-12-01 08:00:00';
function add(table,cols,...values){
 if(!data[table])data[table]={cols,rows:[]};
 if(cols.split(',').length!==values.length)throw Error(table);
 data[table].rows.push(values);
}
add('knowledge_base','kb_id,name,domain_desc,created_at',1,'文化遗产知识库','中国文化遗产主题导读与检索示例',time);
add('agent','agent_id,name,agent_type',1,author,'机构');
for(let i=1;i<3;i++)add('source','source_id,name,source_type,entry_url',i,i===1?'UNESCO 世界遗产中心':'UNESCO 非物质文化遗产名录','公开网页',i===1?'https://whc.unesco.org/':'https://ich.unesco.org/');
for(const g of groups)add('topic','topic_name,description',g,g+'专题');
add('model_config','config_id,model_name,revision,purpose',1,'中文领域概念向量','1.0','嵌入');
add('model_config','config_id,model_name,revision,purpose',2,'基于原句的证据摘编','1.0','生成');
add('model_config','config_id,model_name,revision,purpose',3,'外部文本生成接口','兼容接口 v1','生成');
add('embedding_config','config_id,dimension,distance_metric,query_preprocess,doc_preprocess',1,vector('',docs).length,'cosine','同义概念匹配、归一化','标题、主题、节名及正文概念归一化');
for(const d of docs){
 const id=d.id,uri='catalog.json#doc-'+id,body=d.sections.map(s=>s.text).join('\n'),digest=hash(body);
 add('document','doc_id,kb_id,title,category,pub_date,std_identifier',id,1,d.title,d.category,'2026-12','YJ-'+String(id).padStart(3,'0'));
 add('authorship','doc_id,agent_id,role,seq_no',id,1,'编写',1);
 add('source_file','file_uri,file_digest',uri,digest);
 add('doc_version','doc_id,version_no,file_uri,text_uri,text_digest,parse_config,change_reason,status,valid_from',id,1,uri,uri,digest,JSON.stringify({split:'section',offset:'codepoint'}),'首次导入','成功',time);
 add('acquisition','acq_id,source_id,doc_id,first_version_no,locator,acquired_at,status',id,id<10?1:2,id,1,d.source,time,'成功');
 add('doc_topic','doc_id,topic_name',id,d.category);
 let off=0;
 for(const [n,s] of d.sections.entries()){
   const end=off+[...s.text].length;
   add('chunk','chunk_id,doc_id,version_no,seq_no,content,section_path,para_no,char_start,char_end,loc_precision,completeness',s.id,id,1,n+1,s.text,s.heading,n+1,off,end,'精确','完整');off=end+1;
   add('chunk_topic','chunk_id,topic_name',s.id,d.category);
   const input=[d.name,d.category,s.heading,s.text].join(' '),tokens=terms(input),v=vector(input,docs),key=hash(input);
   for(const [t,f] of counts(tokens)){
     if(!words.has(t)){words.add(t);add('keyword','lang,term','zh',t)}
     add('chunk_keyword','chunk_id,lang,term,term_freq,weight',s.id,'zh',t,f,+(f/tokens.length).toFixed(6));
   }
   add('embedding_vector','config_id,input_digest,vec',1,key,JSON.stringify(v));
   add('chunk_embedding','chunk_id,config_id,input_digest,status,succeeded_at',s.id,1,key,'成功',time);
   rows.push({id:s.id,docId:id,category:d.category,tf:Object.fromEntries(counts(tokens)),length:tokens.length,vec:v,...s});
 }
}
for(const [i,[q,ids]] of questions.entries()){
 add('test_question','question_id,question_text,note,created_at',i+1,q,'示例相关性判断，非独立盲评',time);
 for(const id of ids)add('relevance_label','question_id,chunk_id,grade,labeled_at',i+1,id,3,time);
}
add('app_user','user_id,display_name',1,'示例读者');
const q=questions[0][0],hits=search(q,rows,docs);
add('search_request','request_id,user_id,kb_id,embed_config_id,question_id,query_text,search_mode,filters,tokenizer_config,channel_k,rrf_k,top_n,exec_status,requested_at',1,1,1,1,1,q,'混合','{}','中文双字词',20,60,6,'成功',time);
for(const h of hits)add('search_result','request_id,chunk_id,kw_rank,vec_rank,kw_score,vec_distance,final_rank,in_context,origin',1,h.chunkId,h.kwRank,h.vecRank,h.kwRank?+h.kw.toFixed(6):null,h.vecRank?1-h.sim:null,h.rank,h.rank===1?1:0,'检索命中');
const lead=rows.find(x=>x.id===hits[0].chunkId);
add('answer','request_id,round_no,gen_config_id,answer_text,status,generated_at',1,1,2,lead.text+' [1]','已生成',time);
add('citation','request_id,round_no,chunk_id,cite_order,ev_start,ev_end',1,1,lead.id,1,0,[...lead.text].length);
const literal=x=>x===null?'null':typeof x==='number'?String(x):"'"+x.replaceAll("'","''")+"'";
const sql=[];
for(const [k,v] of Object.entries(data)){
 for(let i=0;i<v.rows.length;i+=160)sql.push('insert into '+k+' ('+v.cols+') values\n'+v.rows.slice(i,i+160).map(r=>'('+r.map(literal).join(', ')+')').join(',\n'));
}
const save=(f,x)=>writeFileSync(resolve(root,f),x);
mkdirSync(resolve(root,'generated'),{recursive:true});
save('generated/seed.json',JSON.stringify(sql.map(x=>x.replace(/^insert into/,'insert or ignore into'))));
save('generated/demo.json',JSON.stringify({docs,rows,tests:questions.map(([q,ids])=>({q,ids}))}));
save('generated/02_seed.sql',"use database_114;\nset names utf8mb4;\nstart transaction;\n\n"+sql.join(';\n\n')+';\n\ncommit;\n');
console.log('tables',Object.keys(data).length,'docs',docs.length,'chunks',rows.length,'terms',words.size,'tests',questions.length);
console.log(evaluate(questions.map(([q,ids])=>({q,ids})),rows,docs).map(x=>[x.mode,x.hit,x.mrr,x.ndcg,x.details.map(d=>d.first)]));
