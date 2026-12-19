create database database_114 default character set utf8mb4;
use database_114;
# E07 文化遗产知识库
create table knowledge_base (
    kb_id bigint auto_increment primary key comment '知识库ID',
    name varchar(100) not null comment '名称',
    domain_desc text comment '领域说明',
    created_at timestamp not null default current_timestamp comment '创建时间',
    status enum('启用','停用') not null default '启用' comment '状态'
) collate=utf8mb4_0900_bin comment='文化遗产知识库';

#E08 文献
create table document (
    doc_id bigint auto_increment primary key comment '文献ID',
    kb_id bigint not null comment '知识库ID',
    title varchar(500) not null comment '题名',
    category varchar(30) comment '文献类别',
    pub_date varchar(40) comment '发布日期',
    std_identifier varchar(100) unique comment '标准标识',
    mgmt_status enum('在库','下架') not null default '在库' comment '管理状态',
    foreign key (kb_id) references knowledge_base (kb_id)
) collate=utf8mb4_0900_bin comment='文献';

#E15 责任者
create table agent (
    agent_id bigint auto_increment primary key comment '责任者ID',
    name varchar(200) not null comment '规范名称',
    agent_type enum('个人','机构') not null comment '责任者类型',
    authority_id varchar(100) unique comment '权威标识'
) collate=utf8mb4_0900_bin comment='责任者';

#R03 署名
create table authorship (
    doc_id bigint comment '文献ID',
    agent_id bigint comment '责任者ID',
    role varchar(20) not null comment '主要角色',
    seq_no smallint not null comment '署名顺序',
    foreign key (doc_id) references document (doc_id),
    foreign key (agent_id) references agent (agent_id),
    primary key (doc_id, agent_id),
    unique (doc_id, seq_no),
    check (seq_no >= 1)
) collate=utf8mb4_0900_bin comment='署名';

#E13 来源
create table source (
    source_id bigint auto_increment primary key comment '来源ID',
    name varchar(200) not null comment '来源名称',
    source_type varchar(20) not null comment '来源类型',
    entry_url varchar(500) comment '入口地址'
) collate=utf8mb4_0900_bin comment='来源';

#E09 原件文件
create table source_file (
    file_uri varchar(500) primary key comment '原件地址',
    file_digest char(64) not null comment '原件摘要'
) collate=utf8mb4_0900_bin comment='原件文件';
create index idx_source_file_digest on source_file (file_digest);

#E09 处理版本
create table doc_version (
    doc_id bigint comment '文献ID',
    version_no integer comment '版本序号',
    file_uri varchar(500) not null comment '原件地址',
    text_uri varchar(500) comment '规范文本地址',
    text_digest char(64) comment '规范文本摘要',
    parse_config json comment '解析分段配置',
    change_reason enum('首次导入','原件更新','重新分段') not null comment '变更原因',
    status enum('待处理','处理中','成功','失败','无有效正文') not null default '待处理' comment '处理状态',
    valid_from timestamp null comment '生效时间',
    valid_to timestamp null comment '失效时间',
    foreign key (doc_id) references document (doc_id),
    foreign key (file_uri) references source_file (file_uri),
    primary key (doc_id, version_no),
    check (version_no >= 1),
    check (valid_from is null or status = '成功'),
    check (valid_to is null or (valid_from is not null and valid_to >= valid_from)),
    check (status <> '成功' or (text_uri is not null or text_digest is not null))
) collate=utf8mb4_0900_bin comment='处理版本';

#E14 采集记录
create table acquisition (
    acq_id bigint auto_increment primary key comment '采集ID',
    source_id bigint not null comment '来源ID',
    doc_id bigint comment '文献ID',
    first_version_no integer comment '初收版本序号',
    locator varchar(500) comment '来源定位符',
    acquired_at timestamp not null comment '采集时间',
    status enum('成功','重复','仅书目','失败') not null comment '采集状态',
    fail_reason text comment '失败原因',
    foreign key (source_id) references source (source_id),
    foreign key (doc_id) references document (doc_id),
    foreign key (doc_id, first_version_no) references doc_version (doc_id, version_no),
    check (status not in ('成功','重复')
        or (doc_id is not null and first_version_no is not null)),
    check (status <> '仅书目' or (doc_id is not null and first_version_no is null)),
    check (fail_reason is null or status = '失败'),
    check (status <> '失败' or first_version_no is null)
) collate=utf8mb4_0900_bin comment='采集记录';
create index idx_acquisition_doc on acquisition (doc_id);

#E10 文本片段
create table chunk (
    chunk_id bigint auto_increment primary key comment '片段ID',
    doc_id bigint not null comment '文献ID',
    version_no integer not null comment '版本序号',
    seq_no integer not null comment '片段序号',
    content text not null comment '正文',
    section_path varchar(500) comment '章节路径',
    page_start integer comment '起页',
    page_end integer comment '止页',
    para_no integer comment '段落号',
    char_start integer unsigned not null comment '起偏移',
    char_end integer not null comment '止偏移',
    loc_precision enum('精确','近似','未知') not null default '未知' comment '定位精度',
    completeness enum('完整','不完整','未评估') not null default '未评估' comment '语义完整性',
    unique (doc_id, version_no, seq_no),
    unique (doc_id, version_no, char_start),
    foreign key (doc_id, version_no) references doc_version (doc_id, version_no),
    check (seq_no >= 1),
    check (char_end = char_start + char_length(content)),
    check (page_end is null or (page_start is not null and page_end >= page_start))
) collate=utf8mb4_0900_bin comment='文本片段';

# E11 主题标签
create table topic (
    topic_name varchar(100) primary key comment '规范主题名',
    description text comment '主题说明'
) collate=utf8mb4_0900_bin comment='主题标签';

# R08 文献标注
create table doc_topic (
    doc_id bigint comment '文献ID',
    topic_name varchar(100) comment '规范主题名',
    foreign key (doc_id) references document (doc_id),
    foreign key (topic_name) references topic (topic_name) on update cascade,
    primary key (doc_id, topic_name)
) collate=utf8mb4_0900_bin comment='文献标注';

# R09 片段标注
create table chunk_topic (
    chunk_id bigint comment '片段ID',
    topic_name varchar(100) comment '规范主题名',
    foreign key (chunk_id) references chunk (chunk_id),
    foreign key (topic_name) references topic (topic_name) on update cascade,
    primary key (chunk_id, topic_name)
) collate=utf8mb4_0900_bin comment='片段标注';

# E12 关键词
create table keyword (
    lang varchar(10) comment '语言',
    term varchar(100) comment '规范词',
    primary key (lang, term)
) collate=utf8mb4_0900_bin comment='关键词';

# R10 提取
create table chunk_keyword (
    chunk_id bigint comment '片段ID',
    lang varchar(10) comment '语言',
    term varchar(100) comment '规范词',
    term_freq integer not null comment '词频',
    weight numeric(10,6) not null comment '权重',
    foreign key (chunk_id) references chunk (chunk_id),
    primary key (chunk_id, lang, term),
    foreign key (lang, term) references keyword (lang, term),
    check (term_freq >= 1),
    check (weight >= 0)
) collate=utf8mb4_0900_bin comment='提取';
create index idx_chunk_keyword_term on chunk_keyword (lang, term);

# E05 模型配置
create table model_config (
    config_id bigint auto_increment primary key comment '配置ID',
    model_name varchar(200) not null comment '模型名称',
    revision varchar(100) not null comment '修订标识',
    purpose enum('嵌入','生成') not null comment '用途'
) collate=utf8mb4_0900_bin comment='模型配置';

# E05 嵌入配置
create table embedding_config (
    config_id bigint primary key comment '配置ID',
    dimension integer not null comment '输出维度',
    distance_metric enum('cosine','l2','inner_product') not null comment '距离度量',
    query_preprocess text comment '查询预处理',
    doc_preprocess text comment '文档预处理',
    foreign key (config_id) references model_config (config_id),
    check (dimension > 0)
) collate=utf8mb4_0900_bin comment='嵌入配置';

# E06 向量内容，vec 用 JSON 数组保存。
create table embedding_vector (
    config_id bigint comment '配置ID',
    input_digest char(64) comment '输入摘要',
    vec json not null comment '向量值',
    foreign key (config_id) references embedding_config (config_id),
    primary key (config_id, input_digest),
    check (json_schema_valid('{"type":"array","items":{"type":"number"},"minItems":1}',vec))
) collate=utf8mb4_0900_bin comment='向量内容';

# E06 片段编码
create table chunk_embedding (
    chunk_id bigint comment '片段ID',
    config_id bigint comment '配置ID',
    input_digest char(64) comment '输入摘要',
    status enum('待生成','处理中','成功','失败','跳过') not null default '待生成' comment '生成状态',
    succeeded_at timestamp null comment '成功时间',
    fail_reason text comment '失败原因',
    foreign key (chunk_id) references chunk (chunk_id),
    foreign key (config_id) references embedding_config (config_id),
    primary key (chunk_id, config_id),
    foreign key (config_id, input_digest) references embedding_vector (config_id, input_digest),
    check ((status = '成功') = (input_digest is not null)),
    check ((status = '成功') = (succeeded_at is not null)),
    check (fail_reason is null or status = '失败')
) collate=utf8mb4_0900_bin comment='片段编码';

# E01 用户
create table app_user (
    user_id bigint auto_increment primary key comment '用户ID',
    display_name varchar(100) not null comment '显示名称',
    account_status enum('正常','停用') not null default '正常' comment '账户状态'
) collate=utf8mb4_0900_bin comment='用户';

# E16 测试题
create table test_question (
    question_id bigint auto_increment primary key comment '测试题ID',
    question_text text not null comment '题目正文',
    note text comment '题目说明',
    created_at timestamp not null default current_timestamp comment '创建时间'
) collate=utf8mb4_0900_bin comment='测试题';

# E02 检索请求
create table search_request (
    request_id bigint auto_increment primary key comment '请求ID',
    user_id bigint not null comment '用户ID',
    kb_id bigint not null comment '知识库ID',
    embed_config_id bigint comment '嵌入配置ID',
    question_id bigint comment '测试题ID',
    query_text text not null comment '问题正文',
    search_mode enum('关键词','语义','混合') not null comment '检索方式',
    filters json comment '筛选条件',
    tokenizer_config varchar(100) comment '分词配置',
    channel_k integer not null comment '通道候选数',
    rrf_k integer comment '融合常数',
    top_n integer not null comment '返回数',
    exec_status enum('成功','失败','超时') not null comment '执行状态',
    requested_at timestamp not null comment '发起时间',
    elapsed_ms integer comment '耗时',
    foreign key (user_id) references app_user (user_id),
    foreign key (kb_id) references knowledge_base (kb_id),
    foreign key (embed_config_id) references embedding_config (config_id),
    foreign key (question_id) references test_question (question_id),
    check ((search_mode = '关键词') = (embed_config_id is null)),
    check ((search_mode = '混合') = (rrf_k is not null)),
    check (channel_k > 0 and top_n > 0 and rrf_k > 0)
) collate=utf8mb4_0900_bin comment='检索请求';
create index idx_search_request_question on search_request (question_id);
create index idx_search_request_kb_time on search_request (kb_id, requested_at);

# E03 检索结果项
create table search_result (
    request_id bigint comment '请求ID',
    chunk_id bigint comment '片段ID',
    kw_rank integer comment '关键词名次',
    vec_rank integer comment '向量名次',
    kw_score numeric(12,6) comment '词项分数',
    vec_distance double precision comment '向量距离',
    final_rank integer comment '最终名次',
    in_context bit(1) not null default b'0' comment '是否入上下文',
    origin enum('检索命中','邻文扩展') not null comment '产生方式',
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
) collate=utf8mb4_0900_bin comment='检索结果项';

# E04 回答文本
create table answer (
    request_id bigint comment '请求ID',
    round_no smallint comment '回答轮次',
    gen_config_id bigint comment '生成配置ID',
    answer_text text comment '回答正文',
    status enum('已生成','依据不足','失败') not null comment '回答状态',
    prompt_version varchar(50) comment '提示词版本',
    gen_params json comment '生成参数',
    generated_at timestamp not null comment '生成时间',
    fail_reason text comment '失败原因',
    foreign key (request_id) references search_request (request_id),
    foreign key (gen_config_id) references model_config (config_id),
    primary key (request_id, round_no),
    check (round_no >= 1),
    check (status <> '已生成' or (answer_text is not null and gen_config_id is not null)),
    check (fail_reason is null or status = '失败')
) collate=utf8mb4_0900_bin comment='回答文本';

# R19 引用
create table citation (
    request_id bigint comment '请求ID',
    round_no smallint comment '回答轮次',
    chunk_id bigint comment '片段ID',
    cite_order smallint not null comment '引用顺序',
    ev_start integer unsigned not null comment '证据起偏移',
    ev_end integer not null comment '证据止偏移',
    primary key (request_id, round_no, chunk_id),
    unique (request_id, round_no, cite_order),
    foreign key (request_id, round_no) references answer (request_id, round_no),
    foreign key (request_id, chunk_id) references search_result (request_id, chunk_id),
    check (cite_order >= 1),
    check (ev_end > ev_start)
) collate=utf8mb4_0900_bin comment='引用';

# R21 相关性标注
create table relevance_label (
    question_id bigint comment '测试题ID',
    chunk_id bigint comment '片段ID',
    grade bit(2) not null comment '相关等级',
    labeled_at timestamp not null comment '标注时间',
    foreign key (question_id) references test_question (question_id),
    foreign key (chunk_id) references chunk (chunk_id),
    primary key (question_id, chunk_id)
) collate=utf8mb4_0900_bin comment='相关性标注';

# 自动编号和版本生效时间
delimiter $$

# 版本号缺失继续编号
create trigger doc_version_before_insert before insert on doc_version for each row
begin
    declare next_version int;
    if new.version_no is null then
        select coalesce(max(v.version_no),0) + 1 into next_version
        from doc_version v where v.doc_id = new.doc_id for share;
        set new.version_no = next_version;
    end if;
end$$

# 保证生效区间不重叠
create trigger doc_version_after_insert after insert on doc_version for each row
begin
    if new.valid_from is not null
       and (new.valid_to is null or new.valid_from < new.valid_to) and exists (
        select 1 from doc_version v
        where v.doc_id = new.doc_id and v.version_no <> new.version_no
          and v.valid_from is not null
          and (v.valid_to is null or (v.valid_from < v.valid_to and new.valid_from < v.valid_to))
          and (new.valid_to is null or v.valid_from < new.valid_to)
        for share
    ) then
        signal sqlstate '45000' set message_text = '同一文献的版本生效区间不能重叠';
    end if;
end$$

create trigger doc_version_after_update after update on doc_version for each row
begin
    if new.valid_from is not null
       and (new.valid_to is null or new.valid_from < new.valid_to) and exists (
        select 1 from doc_version v
        where v.doc_id = new.doc_id and v.version_no <> new.version_no
          and v.valid_from is not null
          and (v.valid_to is null or (v.valid_from < v.valid_to and new.valid_from < v.valid_to))
          and (new.valid_to is null or v.valid_from < new.valid_to)
        for share
    ) then
        signal sqlstate '45000' set message_text = '同一文献的版本生效区间不能重叠';
    end if;
end$$

# 补充失效时间
create trigger document_withdraw after update on document for each row
begin
    if old.mgmt_status = '在库' and new.mgmt_status = '下架' then
        update doc_version set valid_to = greatest(valid_from, now())
        where doc_id = new.doc_id and valid_from is not null
          and (valid_to is null or valid_to > now());
    end if;
end$$

# 处理回答轮次缺失的情况
create trigger answer_before_insert before insert on answer for each row
begin
    declare next_round int;
    if new.gen_config_id is not null and exists (
        select 1 from model_config where config_id = new.gen_config_id and purpose <> '生成'
    ) then
        signal sqlstate '45000' set message_text = '回答须使用生成配置';
    end if;
    if new.round_no is null then
        select coalesce(max(a.round_no),0) + 1 into next_round
        from answer a where a.request_id = new.request_id for share;
        set new.round_no = next_round;
    end if;
end$$

create trigger answer_before_update before update on answer for each row
begin
    if new.gen_config_id is not null and exists (
        select 1 from model_config where config_id = new.gen_config_id and purpose <> '生成'
    ) then
        signal sqlstate '45000' set message_text = '回答须使用生成配置';
    end if;
end$$

delimiter ;

# 查询用视图

# 文献及其来源
create view v_doc_source as
select distinct a.doc_id, s.source_id, s.name as source_name, s.source_type
from acquisition a join source s on s.source_id = a.source_id
where a.doc_id is not null and a.status <> '失败';

# 当前生效版本的片段
create view v_current_chunk as
select c.* from chunk c
join doc_version v on v.doc_id = c.doc_id and v.version_no = c.version_no
join document d on d.doc_id = c.doc_id
join knowledge_base k on k.kb_id = d.kb_id
where d.mgmt_status = '在库' and k.status = '启用'
  and v.valid_from <= now() and (v.valid_to is null or v.valid_to > now());

# 片段的题名、来源、作者和原文位置
create view v_chunk_citation as
select c.chunk_id, c.doc_id, c.version_no, c.seq_no, d.title,
       (select group_concat(ds.source_name order by ds.source_name separator '；')
        from v_doc_source ds where ds.doc_id = d.doc_id) as sources,
       (select group_concat(g.name order by au.seq_no separator '；')
        from authorship au join agent g on g.agent_id = au.agent_id
        where au.doc_id = d.doc_id) as authors,
       c.section_path, c.page_start, c.page_end, c.para_no, c.loc_precision,
       concat_ws('，', c.section_path,
           case when c.page_start is null then null
                when c.page_end is null or c.page_end = c.page_start then concat('第',c.page_start,'页')
                else concat('第',c.page_start,'–',c.page_end,'页') end,
           case when c.para_no is not null then concat('第',c.para_no,'段') end,
           case when c.loc_precision <> '精确' then concat('定位',c.loc_precision) end) as locator
from chunk c join document d on d.doc_id = c.doc_id;
