use database_114;
set names utf8mb4;
set time_zone = '+00:00';

# 在空白演示库导入 01 和 02 后运行。写入示例均以 rollback 结束
# 查看每次采集及对应的文件，包括失败和重复任务
select a.acq_id, s.name, d.title, a.status, a.fail_reason, a.acquired_at,
       a.first_version_no, a.locator, f.file_uri, f.file_digest
from acquisition a join source s on a.source_id = s.source_id
left join document d on d.doc_id = a.doc_id
left join doc_version v on v.doc_id = a.doc_id and v.version_no = a.first_version_no
left join source_file f on f.file_uri = v.file_uri
order by a.acquired_at desc, a.acq_id desc;

# 查看知识库、责任者和文献主题
select k.name, d.title, g.name, a.role, d.pub_date, d.mgmt_status, t.topic_name
from knowledge_base k join document d on k.kb_id = d.kb_id
join authorship a on d.doc_id = a.doc_id
join agent g on g.agent_id = a.agent_id
join doc_topic t on d.doc_id = t.doc_id
where k.kb_id = 1 order by d.doc_id, a.seq_no;

# 比较同一篇文献各版的分段、位置、主题与编码状态
select v.version_no, v.change_reason, v.parse_config, c.chunk_id, c.seq_no, c.section_path,
       c.char_start, c.char_end, c.content, t.topic_name, b.status, b.input_digest
from doc_version v join chunk c on c.doc_id = v.doc_id and c.version_no = v.version_no
join chunk_topic t on t.chunk_id = c.chunk_id
join chunk_embedding b on b.chunk_id = c.chunk_id
where v.doc_id = 1 order by v.version_no, c.seq_no;

# 查看任一时间点可用的证据。同样的查询分别在 10 月、11 月和 12 月执行
set @as_of = '2025-11-15 12:00:00';
select d.title, v.version_no, c.chunk_id, c.content
from document d join doc_version v on d.doc_id = v.doc_id
join chunk c on c.doc_id = v.doc_id and c.version_no = v.version_no
join knowledge_base k on k.kb_id = d.kb_id
where d.doc_id = 1 and d.mgmt_status = '在库' and k.status = '启用'
  and v.valid_from <= @as_of and (v.valid_to is null or v.valid_to > @as_of)
order by c.seq_no;

# 模型用途、维度和向量复用
select m.model_name, m.revision, m.purpose, e.dimension, e.distance_metric,
       count(b.chunk_id) as encodings, count(distinct b.input_digest) as vectors
from model_config m left join embedding_config e on e.config_id = m.config_id
left join chunk_embedding b on b.config_id = e.config_id
group by m.config_id, e.config_id;

# 仅选取本次请求实际送入模型的片段
select r.query_text, x.final_rank, v.title, v.version_no, c.chunk_id, c.content, c.char_start, c.char_end
from search_request r join search_result x on r.request_id = x.request_id
join v_chunk_citation v on v.chunk_id = x.chunk_id
join chunk c on c.chunk_id = v.chunk_id
where r.request_id = 38 and x.in_context = 1 order by x.final_rank;

# 给样例请求追加一轮带引用的回答，保留第一轮
start transaction;
insert into answer (request_id, gen_config_id, answer_text, status, prompt_version, gen_params, generated_at)
values (1, 2, '敦煌地处丝绸之路交通要道。 [1]', '已生成', 'sql-demo', json_object('type','原文摘编'), now());
insert into citation (request_id, round_no, chunk_id, cite_order, ev_start, ev_end)
values (1, 2, 3, 1, 0, char_length('敦煌地处丝绸之路交通要道。'));
select a.round_no, a.prompt_version, a.gen_params, a.answer_text, c.version_no,
       substring(c.content, x.ev_start+1, x.ev_end-x.ev_start) as evidence
from answer a join citation x on a.request_id = x.request_id and a.round_no = x.round_no
join chunk c on c.chunk_id = x.chunk_id
where a.request_id = 1 order by a.round_no, x.cite_order;
rollback;

# 恢复第 1 版为新版本。复制原片段与标注，复用同一输入的向量
start transaction;
set @at = now();
select max(version_no)+1 into @next from doc_version where doc_id = 1;
select file_uri, text_digest into @uri, @digest from doc_version where doc_id = 1 and version_no = 1;
update doc_version set valid_to = @at where doc_id = 1 and valid_to is null and valid_from is not null;
insert into doc_version (doc_id, version_no, file_uri, text_uri, text_digest, parse_config, change_reason, status, valid_from)
values (1, @next, @uri, @uri, @digest, json_object('restoredFrom',1), '原件更新', '成功', @at);
insert into chunk (doc_id, version_no, seq_no, content, section_path, para_no, char_start, char_end, loc_precision, completeness)
select doc_id, @next, seq_no, content, section_path, para_no, char_start, char_end, loc_precision, completeness
from chunk where doc_id = 1 and version_no = 1 order by seq_no;
insert into chunk_topic (chunk_id, topic_name)
select c.chunk_id, t.topic_name
from chunk c join chunk o on o.doc_id = c.doc_id and o.version_no = 1 and o.seq_no = c.seq_no
join chunk_topic t on o.chunk_id = t.chunk_id
where c.doc_id = 1 and c.version_no = @next;
insert into chunk_keyword (chunk_id, lang, term, term_freq, weight)
select c.chunk_id, k.lang, k.term, k.term_freq, k.weight
from chunk c join chunk o on o.doc_id = c.doc_id and o.version_no = 1 and o.seq_no = c.seq_no
join chunk_keyword k on o.chunk_id = k.chunk_id
where c.doc_id = 1 and c.version_no = @next;
insert into chunk_embedding (chunk_id, config_id, input_digest, status, succeeded_at)
select c.chunk_id, b.config_id, b.input_digest, b.status, @at
from chunk c join chunk o on o.doc_id = c.doc_id and o.version_no = 1 and o.seq_no = c.seq_no
join chunk_embedding b on o.chunk_id = b.chunk_id
where c.doc_id = 1 and c.version_no = @next and b.status = '成功';
select chunk_id, version_no, seq_no, content from v_current_chunk where doc_id = 1 order by seq_no;
select c.version_no, c.content from citation x join chunk c on c.chunk_id = x.chunk_id where x.request_id = 1;
rollback;

# 验证下架和停用只影响当前可检索范围
start transaction;
update document set mgmt_status = '下架' where doc_id = 1;
select count(*) as visible_chunks from v_current_chunk where doc_id = 1;
select count(*) as saved_chunks from chunk where doc_id = 1;
update knowledge_base set status = '停用' where kb_id = 1;
select count(*) as visible_in_library from v_current_chunk;
rollback;

# 取样例请求的前三命中率，全部三路的实时重算在 shared/search.mjs 中完成
select count(*) as questions, avg(hit) as hit_at_3
from (
    select s.question_id, max(case when x.final_rank <= 3 and l.grade+0 >= 2 then 1 else 0 end) as hit
    from search_request s left join search_result x on x.request_id = s.request_id
    left join relevance_label l on l.question_id = s.question_id and l.chunk_id = x.chunk_id
    where s.user_id = 1 and s.question_id is not null
    group by s.question_id
) as scores;
