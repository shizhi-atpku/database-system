create table knowledge_base (
    kb_id integer primary key,
    name text not null,
    domain_desc text,
    created_at text not null default current_timestamp,
    status text check (status in ('启用','停用')) not null default '启用'
);
--> statement-breakpoint
create table document (
    doc_id integer primary key,
    kb_id integer not null,
    title text not null,
    category text,
    pub_date text,
    std_identifier text unique,
    mgmt_status text check (mgmt_status in ('在库','下架')) not null default '在库',
    foreign key (kb_id) references knowledge_base (kb_id)
);
--> statement-breakpoint
create table agent (
    agent_id integer primary key,
    name text not null,
    agent_type text check (agent_type in ('个人','机构')) not null,
    authority_id text unique
);
--> statement-breakpoint
create table authorship (
    doc_id integer not null,
    agent_id integer not null,
    role text not null,
    seq_no integer not null,
    foreign key (doc_id) references document (doc_id),
    foreign key (agent_id) references agent (agent_id),
    primary key (doc_id, agent_id),
    unique (doc_id, seq_no),
    check (seq_no >= 1)
);
--> statement-breakpoint
create table source (
    source_id integer primary key,
    name text not null,
    source_type text not null,
    entry_url text
);
--> statement-breakpoint
create table source_file (
    file_uri text primary key,
    file_digest text not null
);
--> statement-breakpoint
create table doc_version (
    doc_id integer not null,
    version_no integer not null,
    file_uri text not null,
    text_uri text,
    text_digest text,
    parse_config text check (parse_config is null or json_valid(parse_config)),
    change_reason text check (change_reason in ('首次导入','原件更新','重新分段')) not null,
    status text check (status in ('待处理','处理中','成功','失败','无有效正文')) not null default '待处理',
    valid_from text null,
    valid_to text null,
    foreign key (doc_id) references document (doc_id),
    foreign key (file_uri) references source_file (file_uri),
    primary key (doc_id, version_no),
    check (version_no >= 1),
    check (valid_from is null or status = '成功'),
    check (valid_to is null or (valid_from is not null and valid_to >= valid_from)),
    check (status <> '成功' or (text_uri is not null or text_digest is not null))
);
--> statement-breakpoint
create table acquisition (
    acq_id integer primary key,
    source_id integer not null,
    doc_id integer,
    first_version_no integer,
    locator text,
    acquired_at text not null,
    status text check (status in ('成功','重复','仅书目','失败')) not null,
    fail_reason text,
    foreign key (source_id) references source (source_id),
    foreign key (doc_id) references document (doc_id),
    foreign key (doc_id, first_version_no) references doc_version (doc_id, version_no),
    check (status not in ('成功','重复')
        or (doc_id is not null and first_version_no is not null)),
    check (status <> '仅书目' or (doc_id is not null and first_version_no is null)),
    check (fail_reason is null or status = '失败'),
    check (status <> '失败' or first_version_no is null)
);
--> statement-breakpoint
create table chunk (
    chunk_id integer primary key,
    doc_id integer not null,
    version_no integer not null,
    seq_no integer not null,
    content text not null,
    section_path text,
    page_start integer,
    page_end integer,
    para_no integer,
    char_start integer not null,
    char_end integer not null,
    loc_precision text check (loc_precision in ('精确','近似','未知')) not null default '未知',
    completeness text check (completeness in ('完整','不完整','未评估')) not null default '未评估',
    unique (doc_id, version_no, seq_no),
    unique (doc_id, version_no, char_start),
    foreign key (doc_id, version_no) references doc_version (doc_id, version_no),
    check (seq_no >= 1),
    check (char_end = char_start + length(content)),
    check (page_end is null or (page_start is not null and page_end >= page_start))
);
--> statement-breakpoint
create table topic (
    topic_name text primary key,
    description text
);
--> statement-breakpoint
create table doc_topic (
    doc_id integer not null,
    topic_name text not null,
    foreign key (doc_id) references document (doc_id),
    foreign key (topic_name) references topic (topic_name) on update cascade,
    primary key (doc_id, topic_name)
);
--> statement-breakpoint
create table chunk_topic (
    chunk_id integer not null,
    topic_name text not null,
    foreign key (chunk_id) references chunk (chunk_id),
    foreign key (topic_name) references topic (topic_name) on update cascade,
    primary key (chunk_id, topic_name)
);
--> statement-breakpoint
create table keyword (
    lang text not null,
    term text not null,
    primary key (lang, term)
);
--> statement-breakpoint
create table chunk_keyword (
    chunk_id integer not null,
    lang text not null,
    term text not null,
    term_freq integer not null,
    weight numeric(10,6) not null,
    foreign key (chunk_id) references chunk (chunk_id),
    primary key (chunk_id, lang, term),
    foreign key (lang, term) references keyword (lang, term),
    check (term_freq >= 1),
    check (weight >= 0)
);
--> statement-breakpoint
create table model_config (
    config_id integer primary key,
    model_name text not null,
    revision text not null,
    purpose text check (purpose in ('嵌入','生成')) not null
);
--> statement-breakpoint
create table embedding_config (
    config_id integer primary key,
    dimension integer not null,
    distance_metric text check (distance_metric in ('cosine','l2','inner_product')) not null,
    query_preprocess text,
    doc_preprocess text,
    foreign key (config_id) references model_config (config_id),
    check (dimension > 0)
);
--> statement-breakpoint
create table embedding_vector (
    config_id integer not null,
    input_digest text not null,
    vec text check (vec is null or json_valid(vec)) not null,
    foreign key (config_id) references embedding_config (config_id),
    primary key (config_id, input_digest),
    check (json_valid(vec) and json_type(vec) = 'array' and json_array_length(vec) > 0)
);
--> statement-breakpoint
create table chunk_embedding (
    chunk_id integer not null,
    config_id integer not null,
    input_digest text,
    status text check (status in ('待生成','处理中','成功','失败','跳过')) not null default '待生成',
    succeeded_at text null,
    fail_reason text,
    foreign key (chunk_id) references chunk (chunk_id),
    foreign key (config_id) references embedding_config (config_id),
    primary key (chunk_id, config_id),
    foreign key (config_id, input_digest) references embedding_vector (config_id, input_digest),
    check ((status = '成功') = (input_digest is not null)),
    check ((status = '成功') = (succeeded_at is not null)),
    check (fail_reason is null or status = '失败')
);
--> statement-breakpoint
create table app_user (
    user_id integer primary key,
    display_name text not null,
    account_status text check (account_status in ('正常','停用')) not null default '正常'
);
--> statement-breakpoint
create table test_question (
    question_id integer primary key,
    question_text text not null,
    note text,
    created_at text not null default current_timestamp
);
--> statement-breakpoint
create table search_request (
    request_id integer primary key,
    user_id integer not null,
    kb_id integer not null,
    embed_config_id integer,
    question_id integer,
    query_text text not null,
    search_mode text check (search_mode in ('关键词','语义','混合')) not null,
    filters text check (filters is null or json_valid(filters)),
    tokenizer_config text,
    channel_k integer not null,
    rrf_k integer,
    top_n integer not null,
    exec_status text check (exec_status in ('成功','失败','超时')) not null,
    requested_at text not null,
    elapsed_ms integer,
    foreign key (user_id) references app_user (user_id),
    foreign key (kb_id) references knowledge_base (kb_id),
    foreign key (embed_config_id) references embedding_config (config_id),
    foreign key (question_id) references test_question (question_id),
    check ((search_mode = '关键词') = (embed_config_id is null)),
    check ((search_mode = '混合') = (rrf_k is not null)),
    check (channel_k > 0 and top_n > 0 and rrf_k > 0)
);
--> statement-breakpoint
create table search_result (
    request_id integer not null,
    chunk_id integer not null,
    kw_rank integer,
    vec_rank integer,
    kw_score numeric(12,6),
    vec_distance double precision,
    final_rank integer,
    in_context integer not null default 0,
    origin text check (origin in ('检索命中','邻文扩展')) not null,
    foreign key (request_id) references search_request (request_id),
    foreign key (chunk_id) references chunk (chunk_id),
    primary key (request_id, chunk_id),
    unique (request_id, final_rank),
    unique (request_id, kw_rank),
    unique (request_id, vec_rank),
    check (kw_score is null or kw_rank is not null),
    check (vec_distance is null or vec_rank is not null),
    check (origin <> '检索命中'
        or ((kw_rank is not null or vec_rank is not null) and final_rank is not null)),
    check (origin <> '邻文扩展'
        or (kw_rank is null and vec_rank is null and final_rank is null)),
    check (kw_rank >= 1 and vec_rank >= 1 and final_rank >= 1)
);
--> statement-breakpoint
create table answer (
    request_id integer not null,
    round_no integer not null,
    gen_config_id integer,
    answer_text text,
    status text check (status in ('已生成','依据不足','失败')) not null,
    prompt_version text,
    gen_params text check (gen_params is null or json_valid(gen_params)),
    generated_at text not null,
    fail_reason text,
    foreign key (request_id) references search_request (request_id),
    foreign key (gen_config_id) references model_config (config_id),
    primary key (request_id, round_no),
    check (round_no >= 1),
    check (status <> '已生成' or (answer_text is not null and gen_config_id is not null)),
    check (fail_reason is null or status = '失败')
);
--> statement-breakpoint
create table citation (
    request_id integer not null,
    round_no integer not null,
    chunk_id integer not null,
    cite_order integer not null,
    ev_start integer not null,
    ev_end integer not null,
    primary key (request_id, round_no, chunk_id),
    unique (request_id, round_no, cite_order),
    foreign key (request_id, round_no) references answer (request_id, round_no),
    foreign key (request_id, chunk_id) references search_result (request_id, chunk_id),
    check (cite_order >= 1),
    check (ev_end > ev_start)
);
--> statement-breakpoint
create table relevance_label (
    question_id integer not null,
    chunk_id integer not null,
    grade integer not null,
    labeled_at text not null,
    foreign key (question_id) references test_question (question_id),
    foreign key (chunk_id) references chunk (chunk_id),
    primary key (question_id, chunk_id)
);
--> statement-breakpoint
create index idx_source_file_digest on source_file (file_digest);
--> statement-breakpoint
create index idx_acquisition_doc on acquisition (doc_id);
--> statement-breakpoint
create index idx_chunk_keyword_term on chunk_keyword (lang, term);
--> statement-breakpoint
create index idx_search_request_question on search_request (question_id);
--> statement-breakpoint
create index idx_search_request_kb_time on search_request (kb_id, requested_at);
--> statement-breakpoint
create view v_doc_source as
select distinct a.doc_id, s.source_id, s.name as source_name, s.source_type
from acquisition a join source s on s.source_id = a.source_id
where a.doc_id is not null and a.status <> '失败';
--> statement-breakpoint
create view v_current_chunk as
select c.* from chunk c
join doc_version v on v.doc_id = c.doc_id and v.version_no = c.version_no
join document d on d.doc_id = c.doc_id
join knowledge_base k on k.kb_id = d.kb_id
where d.mgmt_status = '在库' and k.status = '启用'
  and v.valid_from <= current_timestamp and (v.valid_to is null or v.valid_to > current_timestamp);
--> statement-breakpoint
create view v_chunk_citation as
select c.chunk_id, c.doc_id, c.version_no, c.seq_no, d.title,
       (select group_concat(s.source_name,'；') from v_doc_source s where s.doc_id=c.doc_id) as sources,
       (select group_concat(g.name,'；') from authorship au join agent g on g.agent_id=au.agent_id where au.doc_id=c.doc_id) as authors,
       c.section_path, c.page_start, c.page_end, c.para_no, c.loc_precision,
       coalesce(c.section_path,'') ||
       case when c.page_start is null then '' else '，第'||c.page_start||case when c.page_end>c.page_start then '–'||c.page_end else '' end||'页' end ||
       case when c.para_no is null then '' else '，第'||c.para_no||'段' end as locator
from chunk c join document d on d.doc_id=c.doc_id;
--> statement-breakpoint
create trigger answer_before_insert before insert on answer
when new.gen_config_id is not null and exists (select 1 from model_config where config_id=new.gen_config_id and purpose<>'生成')
begin
    select raise(abort, '回答须使用生成配置');
end;
--> statement-breakpoint
create trigger doc_version_after_insert after insert on doc_version
when new.valid_from is not null and (new.valid_to is null or new.valid_to>new.valid_from)
and exists (select 1 from doc_version v where v.doc_id=new.doc_id and v.version_no<>new.version_no
    and v.valid_from is not null and (v.valid_to is null or v.valid_to>v.valid_from)
    and (new.valid_to is null or v.valid_from<new.valid_to) and (v.valid_to is null or v.valid_to>new.valid_from))
begin
    select raise(abort, '同一文献的版本生效区间不能重叠');
end;
--> statement-breakpoint
create trigger answer_before_update before update on answer
when new.gen_config_id is not null and exists (select 1 from model_config where config_id=new.gen_config_id and purpose<>'生成')
begin
    select raise(abort, '回答须使用生成配置');
end;
--> statement-breakpoint
create trigger doc_version_after_update after update on doc_version
when new.valid_from is not null and (new.valid_to is null or new.valid_to>new.valid_from)
and exists (select 1 from doc_version v where v.doc_id=new.doc_id and v.version_no<>new.version_no
    and v.valid_from is not null and (v.valid_to is null or v.valid_to>v.valid_from)
    and (new.valid_to is null or v.valid_from<new.valid_to) and (v.valid_to is null or v.valid_to>new.valid_from))
begin
    select raise(abort, '同一文献的版本生效区间不能重叠');
end;
--> statement-breakpoint
create trigger document_withdraw after update on document
when old.mgmt_status='在库' and new.mgmt_status='下架'
begin
    update doc_version set valid_to=max(valid_from,current_timestamp)
    where doc_id=new.doc_id and valid_from is not null and (valid_to is null or valid_to>current_timestamp);
end;
