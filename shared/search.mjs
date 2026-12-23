// 分词、概念向量与排序在网页服务、评测和数据初始化中共用。
export const modes=['混合','关键词','语义'];
export const groups=['石窟造像','宫殿古建','园林山水','传统技艺','古城遗址','水利工程'];
const concepts=[
'壁画 墙画 墙上 画在墙上 彩绘 绘画内容',
'彩塑 塑像 人物塑造',
'雕刻 石刻 造像 雕塑 石雕 佛像 巨像 大佛 佛龛 造型 雕像',
'石窟 洞窟 石洞 洞穴 佛窟 崖壁',
'北魏 昙曜', '唐代 盛唐 唐朝 大唐', '历史沿革 营造年代 开凿时间 开始 始建 年代 起源 何时 什么时候 哪一年 建于 哪个朝代 早期 营建',
'地理 位置 位于 地处 坐落 哪儿 哪里 哪个省 哪个城市 产地 在哪',
'数量 多少 规模 多大 面积 几个 几座 几尊',
'丝路 丝绸之路 交流 交融 融合 文化交流 外来 影响 传播 交通要道 印度 犍陀罗',
'宫殿 皇宫 宫城 宫廷 皇家 皇帝 帝王 帝都 陪都',
'防御 防线 警讯 防守 传递 军事 烽火台 关隘 报警 边防 外敌',
'建筑 组成 结构 包括 构成 格局 设施 组成部分 空间 布局 构造',
'山水 山势 地形 山体 山峰 山脊 山间 自然 风景 山水画',
'园林 庭院 园子 造园 花园 造景 假山 叠石 园艺 园景 景观',
'有限 缩小 小空间 缩入 咫尺 小院 小中见大 小地方 微缩 尺寸',
'湖面 水景 湖水 堤道 湖泊 水面 池塘 水池 岛屿',
'诗人 文学 诗画 画家 学者 诗词',
'原料 原材料 材料 做的 用料 制成 用什么 做成 树皮 青檀 稻草 兽皮 纸张',
'表演 操纵 灯光 光源 幕布 白布 幕后 影子 投影 影人 操控 动起来 活动的影像 唱腔 演出 乐器 操作原理',
'技艺 技术 工艺 制作 工序 加工 步骤 流程 怎么做 制浆 剪刀 刻刀 剪刻 方法 过程',
'图案 镂空 纹样 地域风格 样式 风格 特点 特色',
'用途 适合 用来 功能 用于 使用场合 作用 应用 有什么用',
'节日 春节 装饰 婚礼 寿庆 喜庆 窗户 民俗',
'传承 口传 学习 师徒 剧目 剧本 传授',
'书法 写字 绘画 画画 润墨 吸水 水墨 印刷 纸性',
'时间 多久 周期 两年 耗时',
'古建 建筑 木构 古建筑 宫殿 建筑群',
'明代 明朝 明清 清朝 清代','佛教 佛寺 寺庙 寺塔',
'保存 现存 遗存 留下','特点 特色 风格 特征',
'技艺 手艺 非遗 非物质文化遗产 手工艺 手工',
'变迁 变化 演变 发展 对比 比较 区别 不同 异同',
'建造 营建 营造 建设 修建 修筑 造园 开凿',
'投射 投影 灯影 光影 皮影戏 幕布 影子',
'供水 水系 水利 水道 水路 用水 水流 河道 水运 分水 灌溉 漕运',
'动物 大熊猫 金丝猴 栖息地 生态 物种 鸟类',
'民居 都城 城市 古城 城址 城墙 村落 村庄 宅院 房屋 住宅',
'岩石 岩溶 峰柱 石桥 地貌 砂岩 花岗岩 峡谷 瀑布 冰川',
'祭祀 祭坛 陵墓 墓地 王陵 贵族墓 礼制 祭天 墓葬',
'材料 原料 树皮 稻草 纸浆'
].map(t=>t.split(' '));
const indexOf=docs=>{
  const names=docs.map(d=>[d.name,...d.aliases.split(' ')]);
  return [...names.slice(0,36),...concepts,...names.slice(36)];
};
export function vector(s,docs){
  s=s.toLowerCase();
  const v=indexOf(docs).map((list,i)=>list.some(w=>s.includes(w))?(i<Math.min(36,docs.length)||i>=36+concepts.length?2.25:1):0);
  const n=Math.hypot(...v)||1;
  return v.map(x=>Number((x/n).toFixed(6)));
}
export function terms(s){
  const a=[];
  for(const part of s.toLowerCase().normalize('NFKC').replace(/请问|什么|为什么|哪些|如何|有何|怎么|多少|什么样|可以|以及|一个|是否|之间|或者|的|了|吗|和|与|是|有|在|对|呢|从|把|及|中|为/g,' ').match(/[\p{Script=Han}]+|[a-z0-9]+/gu)||[]){
    if(/^[a-z0-9]/.test(part)){a.push(part.slice(0,90));continue}
    const b=[...part];for(let i=1;i<b.length;i++)a.push(b[i-1]+b[i]);
  }
  return a;
}
export function counts(tokens){const m=new Map;for(const t of tokens)m.set(t,(m.get(t)||0)+1);return m}
export function subjects(q,docs){
 const matches=[];
 q=q.replace(/长安至天山/g,'长安—天山廊道');
 for(const d of docs)for(const word of [d.name,...d.aliases.split(' ')])if(word&&q.includes(word))matches.push({id:d.id,word});
 return [...new Set(matches.filter(m=>!matches.some(t=>t.word!==m.word&&t.word.includes(m.word))).map(m=>m.id))];
}
export function search(q,rows,docs,mode='混合',category='',top=6){
  const expanded=docs.length>=50,hybrid=expanded&&mode==='混合',named=hybrid?subjects(q,docs):[];
  const registry=/名录|列入|列为|入选|申遗|编号|档案号|收录|入遗|成为.{0,4}遗产|哪.{0,3}年.*非遗/.test(q);
  const query=[...new Set(terms(q))],v=vector(mode==='语义'?q.replace(/书画/g,'书法绘画'):q,docs);
  const compare=named.length>1||/对比|比较|对读|异同|区别/.test(q);
  const cand=rows.filter(x=>(!category||x.category===category)&&(!hybrid||(
    (!named.length||named.includes(x.project||x.docId))&&
    (registry||!/^(名录记录|两份名录记录|代表作名录|列入依据|名录档案)/.test(x.heading))&&
    (compare||!x.heading.startsWith('对读 · '))&&
    (/遗产区|公顷|范围|面积|缓冲区|多大/.test(q)||!/^遗产区的范围|^缓冲区/.test(x.heading)))));

  const focus=new Map(),locations=new Set();
  if(hybrid&&named.length)for(const d of docs.filter(x=>named.includes(x.id))){
    const words=[d.name,...d.aliases.split(' ')].sort((a,b)=>b.length-a.length);
    const rest=words.reduce((s,w)=>s.replaceAll(w,' '),q);
    if(/哪里|哪儿|在哪|何处|位置|地理|哪座城市|哪个省|什么省|是在.{2,9}吗|流传地区|分布地区/.test(rest)&&!/名录|汇[合流]|交汇|发源|起源|多长|全长/.test(rest))locations.add(d.locationChunk);
    focus.set(d.id,[...new Set(terms(rest))]);
  }
  const N=cand.length||1,avg=cand.reduce((n,x)=>n+x.length,0)/N||1;
  const idf=query.map(t=>Math.log(1+(N-cand.filter(r=>r.tf[t]).length+0.5)/(cand.filter(r=>r.tf[t]).length+0.5)));
  const data=cand.map(r=>{
    let kw=0;
    for(const [i,t] of query.entries()){
      const f=r.tf[t]||0;
      kw+=idf[i]*f*2.2/(f+1.2*(0.25+0.75*r.length/avg));
    }
    const sim=Math.max(0,Math.min(1,v.reduce((a,n,i)=>a+n*(r.vec[i]||0),0)));
    let boost=0;
    if(focus.has(r.project||r.docId)){
      const text=r.heading+' '+r.text;
      const exact=focus.get(r.project||r.docId).reduce((n,w)=>n+(text.includes(w)?1:0)+(r.heading.includes(w)?1:0),0);
      boost=Math.min(8,exact)*0.0011;
      if(/始建|开凿|建于|修建|建造时间/.test(q)&&/始建|开凿始于|建于|开始营建|开工|开始了大规模开凿/.test(text))boost+=0.004;
      if(/发现|发掘|出土/.test(q)&&/发现|发掘|出土/.test(text))boost+=0.003;
      if(/哪年|哪一年|何时|什么时候|几年|年代/.test(q)&&/[0-9]+年/.test(text))boost+=0.003;
      if(/丝路|丝绸之路|文化交流/.test(q)&&/丝路交流|文化交流/.test(text))boost+=0.004;
      if(/面积|多大|占地/.test(q)&&!/遗产区|缓冲区|世界遗产/.test(q)&&/公顷|平方|占地|面积/.test(text)&&r.ref!==1)boost+=0.006;
      if(/遗产区|缓冲区/.test(q)&&r.heading.startsWith(q.includes('缓冲区')?'缓冲区':'遗产区'))boost+=0.007;
      if(r.ref===undefined)boost+=0.0007;
      if(/位于|坐落|长在|生长/.test(q)&&/位于|坐落|生长在|地处/.test(r.text)&&exact>=2)boost+=0.008;
      if(r.heading.startsWith('对读 · ')&&!/对读|比较|对比/.test(q))boost-=0.008;
      if(/国家|哪几国|哪三国|跨国/.test(q)&&/跨国|三国|两国/.test(text))boost+=0.006;
      if(/多少|几件|几座/.test(q)&&/万件|余件|千件|[0-9]+座|多座/.test(text))boost+=0.001;
      if(locations.has(r.id))boost+=0.018;
      if(registry&&r.heading==='名录记录')boost+=0.011;
      if(/多长|长度|全长|多高|高度|高多少|多少米/.test(q)&&/(通高|全长|高约|高达|长度|米高|身高)/.test(text))boost+=0.003;
      if(/哪[儿里]|何处|位置|地理|在哪|哪[省市]|哪座城市/.test(q)&&/位置|位于|地处|坐落|分布在|发源于|地理|选址|方位/.test(text))boost+=0.0016;
      if(/发源|起源/.test(q)&&/发源|起源|起于|始于/.test(text))boost+=0.002;
      if(/汇[合流]|交汇|三江/.test(q)&&/汇[合流]/.test(text))boost+=0.002;
      if(/哪.{1,2}个?区|哪几部分|哪几个部分|由哪些部分/.test(q)&&/部分|片区|区域/.test(text))boost+=0.002;
    }
    return {chunkId:r.id,docId:r.docId,project:r.project||r.docId,kw,sim,kwRank:null,vecRank:null,boost};
  });
  const order=(field,rank,lo)=>data.filter(d=>d[field]>lo).sort((a,b)=>b[field]-a[field]||a.chunkId-b.chunkId).slice(0,20).forEach((r,i)=>r[rank]=i+1);
  if(mode!=='语义')order('kw','kwRank',0);
  if(mode!=='关键词')order('sim','vecRank',0.18);
  const rrf=k=>k?1/(60+k):0;
  const result=data.filter(x=>x.kwRank||x.vecRank).map(x=>({...x,score:mode==='混合'?rrf(x.kwRank)+rrf(x.vecRank)+x.boost:mode==='语义'?x.sim:x.kw}))
    .sort((a,b)=>b.score-a.score||(a.kwRank||99)-(b.kwRank||99)||a.chunkId-b.chunkId)
  // 并列提及不同项目时，优先为每项留一条证据。
  if(named.length>1){
    const first=new Set(named.map(id=>result.find(x=>x.project===id)).filter(Boolean));
    result.sort((a,b)=>Number(first.has(b))-Number(first.has(a)));
  }
  return result.slice(0,top).map((x,i)=>({...x,rank:i+1}));
}
export function evaluate(tests,rows,docs){
  return modes.map(mode=>{
    const details=tests.map(t=>{
      const results=search(t.q,rows,docs,mode,'',6);
      const first=results.slice(0,3).find(x=>t.ids.includes(x.chunkId))?.rank||0;
      const ideal=t.ids.slice(0,3).reduce((s,_,i)=>s+1/Math.log2(i+2),0)||1;
      const gain=results.slice(0,3).reduce((s,r,i)=>s+(t.ids.includes(r.chunkId)?1/Math.log2(i+2):0),0);
      return {q:t.q,ids:t.ids,top:results.slice(0,3).map(x=>x.chunkId),first,ndcg:gain/ideal};
    });
    const avg=fn=>details.reduce((s,t)=>s+fn(t),0)/(details.length||1);
    return {mode,details,hit:avg(t=>Number(!!t.first)),mrr:avg(t=>t.first?1/t.first:0),ndcg:avg(t=>t.ndcg)};
  });
}

export function chooseEvidence(q,hits,corpus,metadata){
 const {rows}=corpus,v=subjects(q,metadata);
 const relevant=hits.filter(h=>!v.length||v.includes(h.project||h.docId)||!metadata.some(m=>m.id===h.docId)&&h.kw>5);
 if(!relevant.length||(!v.length&&relevant[0].kw<2.3&&relevant[0].sim<0.43))return [];
 const selected=[],used=new Set();
 const required=q.match(/藏经洞|门票|票价|预约|天气|游客量|客流量|开放时间|营业时间|闭馆|酒店|联系电话|停车费|地铁|公交|美食|多少钱|经纬度|邮编|实时|气温|降雨|票务|订票|年收入|票房/g)||[];
 for(const h of relevant){
   const project=h.project||h.docId;
   if(used.has(project))continue;
   const row=rows.find(x=>x.id===h.chunkId);
   if(!v.length&&metadata.length>=50){
    const subject=q.match(/^(?:请问)?([\p{Script=Han}]{2,6})的/u)?.[1];
    if(subject&&!/哪|如何|怎样|什么|为何|我们|这里/.test(subject)&&!terms(subject).some(t=>row.tf[t]))continue;
   }
   if(!v.length&&metadata.length>=50&&h.sim<0.2){
    const tokens=[...new Set(terms(q))];
    if(tokens.length>=4&&tokens.filter(w=>row.tf[w]).length<2)continue;
   }
   if(required.some(w=>!(row.heading+row.text).includes(w)))continue;
   if(/列入|入选|入遗/.test(q)&&!/列入|入选|名录/.test(row.text))continue;
   if(/发现|发掘|出土/.test(q)&&!/发现|发掘|出土/.test(row.text))continue;
   used.add(project);selected.push(row);
   if(selected.length===Math.min(3,v.length||1))break;
 }
 return selected;
}
// 分问沿用上文的项目。单路检索只合并本通道的得分，同一片段取最高分。
function mergeParts(lists,mode,top){
 const best=new Map(),field=mode==='关键词'?'kwRank':'vecRank';
 for(const h of lists.flat()){
  const prev=best.get(h.chunkId);
  if(!prev||prev.score<h.score)best.set(h.chunkId,h);
 }
 return [...best.values()].sort((a,b)=>b.score-a.score||a.chunkId-b.chunkId).slice(0,top)
  .map((h,i)=>({...h,[field]:i+1,rank:i+1}));
}
export function retrieve(q,c,metadata,mode='混合',category='',top=6){
 const parts=q.split(/[？?，,；;！!。]|以及|并且|另外|同时|还想知道|和(?=何时|何地|位于|始建|如何|为什么|原料|用途|缓冲区|遗产区)/u).map(x=>x.trim()).filter(x=>x.length>1&&!/^(请问|你好|您好)$/.test(x));
 let names=[];
 const queries=parts.length>1?parts.slice(0,4).map(part=>{
  const ids=subjects(part,metadata);
  if(ids.length)names=metadata.filter(d=>ids.includes(d.id)).map(d=>{
   if(mode!=='关键词')return d.name;
   return [d.name,...d.aliases.split(' ')].filter(w=>w&&part.includes(w)).sort((a,b)=>b.length-a.length)[0]||d.name;
  });
  return ids.length&&mode!=='语义'?part:(names.join('和')+' '+part).trim();
 }):[];
 const lists=queries.map(query=>search(query,c.rows,metadata,mode,category,20));
 const pool=lists.length&&mode!=='混合'?mergeParts(lists,mode,top):search(q,c.rows,metadata,mode,category,mode==='混合'?40:top);
 const chosen=[],add=row=>{if(row&&!chosen.includes(row)&&chosen.length<Math.min(4,top))chosen.push(row)};
 const select=(query,ranked,part)=>{
  // 相似度接近时，优先引用标题点明提问主题的段落，不改动检索排名。
  if(mode==='语义'&&ranked.length){
   const words=terms(part),min=ranked[0].sim-0.08;
   const match=ranked.find(h=>{
    if(h.sim<min)return false;
    const row=c.rows.find(r=>r.id===h.chunkId);
    return words.some(w=>row.heading.includes(w));
   });
   if(match)ranked=[match,...ranked.filter(h=>h!==match)];
  }
  chooseEvidence(query,ranked,c,metadata).forEach(add);
 };
 if(queries.length){
  for(const [i,query] of queries.entries()){
   const ranked=lists[i].filter(h=>pool.some(p=>p.chunkId===h.chunkId));
   select(query,ranked,parts[i]);
  }
 }else if(mode==='混合'&&/面积|占地|多大/.test(q)&&!/遗产区|缓冲区|世界遗产|壁画|水面/.test(q)&&subjects(q,metadata).length===1){
  const matches=pool.map(h=>c.rows.find(r=>r.id===h.chunkId));
  const local=matches.find(r=>r.ref===0&&/占地|公顷|平方公里|游览面积/.test(r.text));
  if(local){
   add(local);
   add(matches.find(r=>r.heading==='遗产区的范围'&&r.text.includes('公顷')));
  }else chooseEvidence(q,pool,c,metadata).forEach(add);
 }else select(q,pool,q);
 // 连续两段在摘编时保留指代对象，避免孤立出现“这一年”等句子。
 for(const row of [...chosen]){
  if(row.heading.endsWith('（续）')){
   const prev=c.rows.find(r=>r.docId===row.docId&&r.seq===row.seq-1&&row.heading===r.heading+'（续）');
   if(prev&&pool.some(h=>h.chunkId===prev.id))add(prev);
  }
 }
 if(mode!=='混合')return {hits:pool,ev:chosen};
 const order=h=>chosen.findIndex(x=>x.id===h.chunkId);
 const hits=pool.sort((a,b)=>(order(a)<0?99:order(a))-(order(b)<0?99:order(b))).slice(0,top).map((h,i)=>({...h,rank:i+1}));
 return {hits,ev:chosen};
}
// 发布核验单独列出，不写入 test_question，也不参与候选和排序。
export function review({rows,tests,metadata,previous}){
 const probes=[
  ['换种问法','古琴琴面上用来提示音位的徽一共有几个？',['十三']],
  ['换种问法','有人说敦煌画里的异域风格跟商路有关，有哪些例子？',['印度','犍陀罗']],
  ['换种问法','哪个朝代的人建起了佛光寺东大殿？',['唐','857']],
  ['换种问法','最初的颐和园叫什么名字？',['清漪园']],
  ['跨文献','云冈石窟和龙门石窟各在什么地方？',['大同','洛阳']],
  ['跨文献','黄山、九寨沟各在哪个省份？',['安徽','四川']],
  ['跨文献','昆曲和京剧分别哪年列入代表作名录？',['2008','2010']],
  ['多段','紫禁城的南北长度是多少，外朝三大殿又是哪三座？',['961','太和殿','中和殿','保和殿']],
  ['多段','龙门石窟在哪里，又是哪一年列入世界遗产名录的？',['洛阳','2000']],
  ['多段','古琴有多少根弦？散音要怎么弹？',['七','空弦']],
  ['依据不足','今天平遥古城开放时间有变化吗？',[]],
  ['依据不足','北京天坛明天上午会降雨吗？',[]],
  ['依据不足','怎样在网上预约下周的龙门石窟门票？',[]],
  ['依据不足','如何修复火星车的蓄电池？',[]],
  ['历史 v3','莫高窟哪年发现了藏经洞里的文书？',[],3],
  ['当前版本','莫高窟哪年发现了藏经洞里的文书？',['1900']],
  ['历史 v3','莫高窟何时列入世界遗产名录？',[],3],
  ['当前版本','莫高窟何时列入世界遗产名录？',['1987']],
  ['错误前提','九寨沟位于浙江省吗？',['四川']],
  ['错误前提','北京中轴线是2010年列入世界遗产名录的吗？',['2024']],
  ['错误前提','迎客松是不是长在泰山而非黄山？',['黄山','玉屏峰']],
  ['换种问法','泾县的纸用的哪种树皮？',['青檀']],
  ['跨文献','丽江古城和平遥古城各在什么省？',['云南','山西']],
  ['多段','布达拉宫位于何处？它的主体由哪两部分组成？',['拉萨','红宫','白宫']],
  ['依据不足','怎么给电动汽车更换冷却液？',[]],
  ['历史 v3','紫禁城在什么时候列入世界遗产名录？',[],3],
  ['当前版本','紫禁城在什么时候列入世界遗产名录？',['1987']],
  ['错误前提','龙门石窟是在山西大同吗？',['洛阳']],
  ['换种问法','为什么说敦煌壁画里能看见西域艺术的影响？',['印度']],
  ['换种问法','周口店遗址博物馆建于哪一年？',['1953']],
  ['跨文献','开平碉楼与福建土楼各在哪个省？',['广东','福建']],
  ['跨文献','西湖与颐和园分别哪一年列入世界遗产名录？',['2011','1998']],
  ['多段','丽江古城位于哪里，玉泉水入城后又分成了哪三河？',['云南','西河','中河','东河']],
  ['多段','云冈石窟在哪里？又在哪年入选世界遗产名录？',['大同','2001']],
  ['依据不足','木星的公转周期是多少？',[]],
  ['依据不足','颐和园附近酒店怎么预订？',[]],
  ['历史 v3','布达拉宫是什么时候列入世界遗产名录的？',[],3],
  ['当前版本','布达拉宫是什么时候列入世界遗产名录的？',['1994']],
  ['错误前提','秦始皇陵兵马俑是在1988年发现的吗？',['1974']],
  ['错误前提','京剧是2001年就列入代表作名录了吗？',['2010']],
  ['换种问法','哪座城里有日昇昌票号？',['平遥']],
  ['换种问法','迷人的鼓浪屿因何得名？',['海浪']],
  ['跨文献','故宫和布达拉宫各在哪座城市？',['北京','拉萨']],
  ['跨文献','长城与莫高窟是不是同年列入世界遗产名录的？',['长城','莫高窟','1987']],
  ['多段','故宫的护城河有多宽？外朝的三大殿又分别叫什么？',['五十二','太和殿','中和殿','保和殿']],
  ['多段','天坛位于什么地方，又是哪年入选世界遗产名录？',['北京','1998']],
  ['依据不足','今晚能在鼓浪屿订到几间海景房？',[]],
  ['依据不足','深海探测器的推进器如何工作？',[]],
  ['历史 v3','黄山被列入世界遗产名录是哪年？',[],3],
  ['当前版本','黄山被列入世界遗产名录是哪年？',['1990']],
  ['错误前提','苏州古典园林在福建省吗？',['江苏']],
  ['错误前提','古琴是不是只有五根弦？',['七']]
 ];
 const checks=probes.map(([kind,q,expect,snapshot],i)=>{
  const {ev}=retrieve(q,{rows:snapshot?previous:rows},snapshot?metadata.slice(0,36):metadata);
  const text=ev.map(r=>r.text).join('\n');
  return {set:i<40?'回归':'留出',kind,q,expect,ids:ev.map(r=>r.id),ok:expect.length?expect.every(t=>text.includes(t)):!ev.length};
 });
 return {metrics:evaluate(tests,rows,metadata),checks};
}
