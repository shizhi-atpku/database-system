import {terms,counts,vector} from './search.mjs';
import {digest,initTermPack} from './records.mjs';

// 只给未被改写的底稿追加版本。保留原有引用、分段和向量。
export async function editionRows(docs,questions,include=()=>true,studies=null){
 const tables={},words=new Set(),labels=new Map(),at='__EDITION_TIME__';
 function add(table,cols,...values){
  tables[table]??={cols,rows:[]};
  tables[table].rows.push(values);
 }
 const sources=new Map();
 if(!studies)add('model_config','config_id,model_name,revision,purpose',4,'中文领域概念向量','2.1','嵌入');
 if(!studies)add('embedding_config','config_id,dimension,distance_metric,query_preprocess,doc_preprocess',4,vector('',docs).length,'cosine','同义概念匹配、归一化','保留原始维度，追加十四个遗产项目');
 for(const d of studies||docs){
  const {id,name,title,category,sections,source,year,extra,test}=d;
  if(!include(id))continue;
  const fresh=id>36,no=fresh?1:4,file=(studies?'studies':'edition')+'.json#doc-'+id,hash=await digest(sections.map(s=>s.text).join('\n'));
  const note=studies?'增收地方资料、名录档案和对读专题':fresh?'首次收录，补入地理、沿革和名录依据':'增补地理背景、历史细节和名录记录'+(id===29?'，移除来源内不一致的海拔值':id===35?'，统一谷口高坝名称':id===19?'，补充北京市文物局的建造时间资料':'');
  if(fresh){
   add('document','doc_id,kb_id,title,category,pub_date,std_identifier',id,1,title,category,'2026-12','YJ-'+String(id).padStart(3,'0'));
   add('authorship','doc_id,agent_id,role,seq_no',id,1,'编写',1);
   add('doc_topic','doc_id,topic_name',id,category);
  }
  add('source_file','file_uri,file_digest',file,hash);
  add('doc_version','doc_id,version_no,file_uri,text_uri,text_digest,parse_config,change_reason,status,valid_from',id,no,file,file,hash,JSON.stringify({title,category,note,split:'section',offset:'codepoint',year,extra,project:d.project,publisher:d.publisher,peer:d.peer,kind:d.kind,refs:studies?sections.map(s=>s.ref):undefined}),fresh?'首次导入':'原件更新','成功',at);
  const acq=(n,src,url)=>add('acquisition','acq_id,source_id,doc_id,first_version_no,locator,acquired_at,status',n+id,src,id,no,url,at,'成功');
  if(studies){
   const url=new URL(source).origin+'/';
   if(!sources.has(url)){
    sources.set(url,1000+id);
    add('source','source_id,name,source_type,entry_url',1000+id,d.publisher,'公开网页',url);
   }
   acq(20000,sources.get(url),source);
   acq(21000,extra[1].includes('ich.unesco')?2:1,extra[1]);
   acq(22000,d.peer[1].includes('ich.unesco')?2:1,d.peer[1]);
  }else acq(10000,source.includes('ich.unesco')?2:1,source);
  if(!studies&&extra){
   const src=id===14?4:id===46?5:6;
   add('source','source_id,name,source_type,entry_url',src,extra[0].split(' · ')[0],'公开网页',new URL(extra[1]).origin+'/');
   acq(11000,src,extra[1]);
  }
  let off=0;
  for(const [i,s] of sections.entries()){
   const end=off+[...s.text].length;
   add('chunk','chunk_id,doc_id,version_no,seq_no,content,section_path,para_no,char_start,char_end,loc_precision,completeness',s.id,id,no,i+1,s.text,s.heading,i+1,off,end,'精确','完整');
   add('chunk_topic','chunk_id,topic_name',s.id,category);
   off=end+1;
   const value=[name,category,s.heading,s.text].join(' '),tokens=terms(value),key=await digest(value);
   for(const [term,f] of counts(tokens)){
    if(!words.has(term)){words.add(term);add('keyword','lang,term','zh',term)}
    add('chunk_keyword','chunk_id,lang,term,term_freq,weight',s.id,'zh',term,f,+(f/tokens.length).toFixed(6));
   }
   add('embedding_vector','config_id,input_digest,vec',4,key,JSON.stringify(vector(value,docs)));
   add('chunk_embedding','chunk_id,config_id,input_digest,status,succeeded_at',s.id,4,key,'成功',at);
   if(!fresh&&i<3)labels.set((id-1)*3+i+1,s.id);
  }
  for(const [i,[q,seq]] of (d.tests||[]).entries()){
   const key=200+(id-51)*2+i;
   add('test_question','question_id,question_text,note,created_at',key,q,'专题研读段落标注',at);
   add('relevance_label','question_id,chunk_id,grade,labeled_at',key,sections[seq-1].id,3,at);
  }
  if(test){
   add('test_question','question_id,question_text,note,created_at',id+64,test[0],'扩充文献的示例标注',at);
   add('relevance_label','question_id,chunk_id,grade,labeled_at',id+64,sections[test[1]-1].id,3,at);
  }
  const state=version=>JSON.stringify({title,category,status:'在库',version});
  add('admin_log','actor,at_utc,operation,entity,record_key,revision,reason,before_json,after_json','资料编校',at,fresh?'新增文献':'修改文献','document',String(id),1,note,fresh?'null':state(3),state(no));
 }
 for(const [k,[,ids]] of questions.entries())for(const id of ids)if(labels.has(id))add('relevance_label','question_id,chunk_id,grade,labeled_at',k+1,labels.get(id),3,at);
 return tables;
}

export function editionOps(tables,kind,managed){
 const ops=[],mysql=kind==='MySQL';
 if(kind==='Cloudflare D1'){
  const weights=new Map(tables.chunk.rows.map(([id])=>[id,Object.create(null)]));
  for(const [id,,term,n] of tables.chunk_keyword.rows)weights.get(id)[term]=n;
  const rows=tables.chunk_embedding.rows.map(([id,config,key])=>[config,key,JSON.stringify(weights.get(id))]);
  tables={...tables,keyword:null,chunk_keyword:null,term_pack:{cols:'config_id,input_digest,weights',rows}};
 }
 const ids=tables.doc_version.rows.filter(r=>r[1]===4).map(r=>r[0]);
 if(ids.length)ops.push(['update doc_version set valid_to=? where version_no=3 and valid_to is null and doc_id in ('+ids.map(()=>'?')+')',[tables.doc_version.rows[0][8],...ids]]);
 for(const name of ['model_config','embedding_config','source','document','authorship','doc_topic','source_file','doc_version','acquisition','chunk','chunk_topic','keyword','chunk_keyword','embedding_vector','term_pack','chunk_embedding','test_question','relevance_label','admin_log']){
  if(!tables[name]||name==='admin_log'&&!managed)continue;
  const {cols,rows}=tables[name],prefix=(['keyword','embedding_vector','term_pack'].includes(name)?(mysql?'insert ignore into ':'insert or ignore into '):'insert into ')+name+'('+cols+') ';
  const step=kind==='Cloudflare D1'?({chunk:320,term_pack:90,embedding_vector:245}[name]||2100):mysql?750:64;
  for(let i=0;i<rows.length;i+=step){
   const batch=rows.slice(i,i+step);
   if(kind==='Cloudflare D1'){
    const expr=cols.split(',').map((_,j)=>"json_extract(value,'$["+j+"]')");
    ops.push([prefix+'select '+expr+' from json_each(?)',[JSON.stringify(batch)]]);
   }else{
    const row='('+batch[0].map(()=>'?').join(',')+')';
    ops.push([prefix+'values '+batch.map(()=>row).join(','),batch.flat()]);
   }
  }
 }
 return ops;
}

export async function upgradeEdition(db,build){
 const done=async()=>(await db.all("select config_id from model_config where config_id=4 and revision='2.1'")).length;
 if(await done())return;
 const original=await db.all("select d.doc_id from document d join doc_version v on d.doc_id=v.doc_id where d.doc_id between 1 and 36 and d.mgmt_status='在库' and v.version_no=3 and v.valid_to is null and v.file_uri like 'catalog.json#doc-%'");
 const eligible=new Set(original.map(r=>+r.doc_id));
 const ops=await build(id=>id>36||eligible.has(id),eligible.size===36);
 await appendBatch(db,ops,done);
}

export async function upgradeStudies(db,build){
 const done=async()=>(await db.all("select file_uri from source_file where file_uri='studies.json#doc-100'")).length;
 if(!await done())await appendBatch(db,await build(),done);
}

async function appendBatch(db,ops,done){
 await initTermPack(db);
 const utc=new Date().toISOString().slice(0,19).replace('T',' ');
 const batch=ops.map(([s,p])=>[s,p.map(v=>typeof v==='string'?v.replaceAll('__EDITION_TIME__',utc):v)]);
 try{await db.batch(batch)}catch(e){if(!await done())throw e}
}
