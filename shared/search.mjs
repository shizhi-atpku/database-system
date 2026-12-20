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
 for(const d of docs)for(const word of [d.name,...d.aliases.split(' ')])if(word&&q.includes(word))matches.push({id:d.id,word});
 return [...new Set(matches.filter(m=>!matches.some(t=>t.word!==m.word&&t.word.includes(m.word))).map(m=>m.id))];
}
export function search(q,rows,docs,mode='混合',category='',top=6){
  const expanded=docs.length>=50,hybrid=expanded&&mode==='混合',named=hybrid?subjects(q,docs):[];
  const registry=/名录|列入|列为|入选|申遗|编号|档案号|收录|入遗|成为.{0,4}遗产|哪.{0,3}年.*非遗/.test(q);
  const query=[...new Set(terms(q))],v=vector(q,docs);
  const cand=rows.filter(x=>(!category||x.category===category)&&(!hybrid||registry||x.heading!=='名录记录'));
  const focus=new Map(),locations=new Set();
  if(hybrid&&named.length)for(const d of docs.filter(x=>named.includes(x.id))){
    const words=[d.name,...d.aliases.split(' ')].sort((a,b)=>b.length-a.length);
    const rest=words.reduce((s,w)=>s.replaceAll(w,' '),q);
    if(/哪里|哪儿|在哪|何处|位置|地理|哪座城市|哪个省|流传地区|分布地区/.test(rest)&&!/名录|汇[合流]|交汇|发源|起源|多长|全长/.test(rest))locations.add(d.locationChunk);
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
    if(focus.has(r.docId)){
      const text=r.heading+' '+r.text;
      const exact=focus.get(r.docId).reduce((n,w)=>n+(text.includes(w)?1:0)+(r.heading.includes(w)?1:0),0);
      boost=Math.min(5,exact)*0.00053;
      if(/国家|哪几国|哪三国|跨国/.test(q)&&/跨国|三国|两国/.test(text))boost+=0.002;
      if(/多少|几件|几座/.test(q)&&/万件|余件|千件|[0-9]+座|多座/.test(text))boost+=0.001;
      if(locations.has(r.id))boost+=0.006;
      if(registry&&r.heading==='名录记录')boost+=0.005;
      if(/多长|长度|全长|多高|高度|高多少|多少米/.test(q)&&/(通高|全长|高约|高达|长度|米高|身高)/.test(text))boost+=0.003;
      if(/哪[儿里]|何处|位置|地理|在哪|哪[省市]|哪座城市/.test(q)&&/位置|位于|地处|坐落|分布在|发源于|地理|选址|方位/.test(text))boost+=0.0016;
      if(/发源|起源/.test(q)&&/发源|起源|起于|始于/.test(text))boost+=0.002;
      if(/汇[合流]|交汇|三江/.test(q)&&/汇[合流]/.test(text))boost+=0.002;
      if(/哪.{1,2}个?区|哪几部分|哪几个部分|由哪些部分/.test(q)&&/部分|片区|区域/.test(text))boost+=0.002;
    }
    return {chunkId:r.id,docId:r.docId,kw,sim,kwRank:null,vecRank:null,boost};
  });
  const order=(field,rank,lo)=>data.filter(d=>d[field]>lo).sort((a,b)=>b[field]-a[field]||a.chunkId-b.chunkId).slice(0,20).forEach((r,i)=>r[rank]=i+1);
  if(mode!=='语义')order('kw','kwRank',0);
  if(mode!=='关键词')order('sim','vecRank',0.18);
  const rrf=k=>k?1/(60+k):0;
  const result=data.filter(x=>x.kwRank||x.vecRank).map(x=>({...x,score:mode==='混合'?rrf(x.kwRank)+rrf(x.vecRank)+x.boost:mode==='语义'?x.sim:x.kw}))
    .sort((a,b)=>b.score-a.score||(a.kwRank||99)-(b.kwRank||99)||a.chunkId-b.chunkId)
  // 并列提及不同项目时，优先为每项留一条证据。
  if(named.length>1){
    const first=new Set(named.map(id=>result.find(x=>x.docId===id)).filter(Boolean));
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
