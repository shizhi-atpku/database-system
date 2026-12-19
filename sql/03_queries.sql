use database_114;

# 统计各专题当前可见的文献和片段
select d.category, count(distinct c.doc_id) as documents, count(*) as chunks
from v_current_chunk c join document d on d.doc_id = c.doc_id
group by d.category order by d.category;

# 按主题及关键词筛选
select k.term, d.title, c.section_path, k.term_freq, k.weight
from chunk_keyword k join v_current_chunk c on c.chunk_id = k.chunk_id
join document d on d.doc_id = c.doc_id
where k.lang = 'zh' and k.term = '壁画' and d.category = '石窟造像'
order by k.term_freq desc, c.chunk_id;

# 核对向量维度
select e.config_id, e.dimension, json_length(v.vec) as actual_dimension, count(*) as vectors
from embedding_vector v join embedding_config e on v.config_id = e.config_id
group by e.config_id, e.dimension, json_length(v.vec);

# 对比两路检索的名次，查看最终采用的结果
select r.query_text, x.chunk_id, x.kw_rank, x.vec_rank, x.final_rank, x.in_context + 0 as selected, c.section_path
from search_request r join search_result x on x.request_id = r.request_id
join chunk c on x.chunk_id = c.chunk_id
where r.request_id = 1 order by x.final_rank;

# 核对示例回答与引用证据。偏移量以 Unicode 码点计，从 0 开始，右侧不含
select r.query_text, a.answer_text, x.cite_order, v.version_no, v.title, v.authors, v.sources, v.locator,
       substring(c.content, x.ev_start+1, x.ev_end-x.ev_start) as evidence, ac.locator as reference_url
from search_request r join answer a on a.request_id = r.request_id
join citation x on x.request_id = a.request_id and x.round_no = a.round_no
join chunk c on c.chunk_id = x.chunk_id
join v_chunk_citation v on v.chunk_id = c.chunk_id
join doc_version dv on dv.doc_id = c.doc_id and dv.version_no = c.version_no
left join acquisition ac on ac.doc_id = c.doc_id and ac.status = '成功'
    and ac.first_version_no = (select min(av.version_no) from doc_version av
        where av.doc_id = dv.doc_id and av.file_uri = dv.file_uri)
where r.request_id = 1 order by a.round_no, x.cite_order;

# 查看评测参照段落
select q.question_text, l.grade + 0 as grade, c.title, c.locator
from test_question q join relevance_label l on q.question_id = l.question_id
join v_chunk_citation c on l.chunk_id = c.chunk_id
order by q.question_id;


# 查看正文摘要和版本区间，第二版与第三版正文相同，片段数量不同
select v.version_no, v.change_reason, v.valid_from, v.valid_to, v.text_digest, count(c.chunk_id) as chunks
from doc_version v left join chunk c on c.doc_id = v.doc_id and c.version_no = v.version_no
where v.doc_id = 1
group by v.doc_id, v.version_no
order by v.version_no;

# 回放同一问题的三次归档请求，依据不足时仍保留回答记录
select r.request_id, r.requested_at, a.round_no, a.status, a.answer_text,
       c.version_no, c.section_path, x.chunk_id, x.ev_start, x.ev_end
from search_request r join answer a on a.request_id = r.request_id
left join citation x on a.request_id = x.request_id and a.round_no = x.round_no
left join chunk c on c.chunk_id = x.chunk_id
where r.request_id in (1, 43, 44)
order by r.requested_at, a.round_no, x.cite_order;
