import assert from 'node:assert/strict';
import {mysql} from '../server/db.mjs';
import {randomInt} from 'node:crypto';
const db=mysql(),n=randomInt(1000000,2000000);
const ops=[
 ["insert into document(doc_id,kb_id,title,pub_date) values(?,1,'纪年样本','清光绪年间（约）')",[n]],
 ["insert into doc_version(doc_id,file_uri,text_uri,change_reason,status,valid_from) values(?,'catalog.json#doc-1','catalog.json#doc-1','重新分段','成功','2025-01-01')",[n]],
 ["insert into acquisition(source_id,doc_id,status,acquired_at) values(1,?,'失败',now())",[n]],
 ["insert into search_request(request_id,user_id,kb_id,query_text,search_mode,channel_k,top_n,exec_status,requested_at) values(?,1,1,'自检','关键词',3,3,'成功',now())",[n]],
 ["insert into search_result(request_id,chunk_id,kw_rank,final_rank,origin) values(?,2,1,1,'检索命中')",[n]],
 ["insert into answer(request_id,status,generated_at) values(?,'失败',now())",[n]],
 ["insert into answer(request_id,gen_config_id,answer_text,status,generated_at) values(?,2,'摘编','已生成',now())",[n]],
 ["insert into citation(request_id,round_no,chunk_id,cite_order,ev_start,ev_end) values(?,2,2,1,0,3)",[n]]
];
const query=async s=>(await db.all(s,[n]))[0];
const refuses=async(s,code)=>assert.rejects(db.batch([[s,[n]]]),e=>e.message.includes('ERROR '+code));
await db.batch(ops);
try{
 assert.equal(+(await query('select version_no as value from doc_version where doc_id=?')).value,1);
 assert.equal(+(await query('select max(round_no) as value from answer where request_id=?')).value,2);
 console.log('PASS 纪年、共享地址、缺省摘要、失败说明可空、仅排名、版本与回答自动编号');
 await refuses("insert into doc_version(doc_id,file_uri,text_uri,change_reason,status,valid_from) values(?,'catalog.json#doc-1','catalog.json#doc-1','重新分段','成功','2025-06-01')",1644);
 await refuses("update answer set gen_config_id=1 where request_id=? and round_no=2",1644);
 await refuses("insert into answer(request_id,gen_config_id,answer_text,status,generated_at) values(?,1,'错误模型','已生成',now())",1644);
 await refuses('insert into citation(request_id,round_no,chunk_id,cite_order,ev_start,ev_end) values(?,2,3,2,0,4)',1452);
 await refuses('update citation set ev_end=0 where request_id=?',3819);
 console.log('PASS 阻止版本重叠、错误用途模型写入与更新、越过检索结果引用、无效偏移');
 await db.batch([["update document set mgmt_status='下架' where doc_id=?",[n]]]);
 assert.equal(+(await query('select count(*) as value from doc_version where doc_id=? and valid_to is null')).value,0);
 console.log('PASS 下架时关闭生效区间');
}finally{
 await db.batch(['citation','answer','search_result','search_request','acquisition','doc_version','document'].map((t,i)=>['delete from '+t+' where '+(i<4?'request_id':'doc_id')+'=?',[n]]));
}
