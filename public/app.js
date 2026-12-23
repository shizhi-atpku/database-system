'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 prefs:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 admin:'M3 5h18v14H3zM3 10h18M9 10v9M15 13v3M13.5 14.5h3',
 log:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
 home:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2 M8 9h8M8 13h4',
 versions:'M6 7v10M6 12h6q6 0 6-5M9 4a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 20a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 4a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 library:'M3 4h4v16H3zM10 4h3v16h-3zM15 5l4-1 3 15-4 1z',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 intake:'M12 3v12M7 10l5 5 5-5M4 14v6h16v-6',
 chunks:'M3 4h18v6H3zM3 14h8v6H3zM15 14h6v6h-6z',
 models:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
 eval:'M4 3v17h17M9 15v-4M14 15V5M19 15V8',
 schema:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 6v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 go:'M4 12h16M14 6l6 6-6 6',up:'M12 20V4M5 11l7-7 7 7',copy:'M9 9h11v12H9zM15 6V3H4v12h2',
 plus:'M12 4v16M4 12h16',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1-1.5 2M12 16h.1',
 spark:'M12 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9M19 2v5M16.5 4.5h5'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
const menu={home:'问答工作台',versions:'版本记录',history:'回答与引用',library:'文献库',intake:'数据采集',chunks:'分段与索引',models:'模型与向量',eval:'检索评测',schema:'数据表'};
const visitorMenu={home:'问答工作台',history:'回答与引用',library:'文献库',schema:'数据表'};
const guest=()=>cat.managed&&!cat.admin;
const pages='https://shizhi-atpku.github.io/database-system/';
const opts=(a,v)=>a.map(x=>{const [id,name]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(id)+'" '+(String(id)===String(v)?'selected':'')+'>'+esc(name)+'</option>'}).join('');
const badge=x=>'<span class="badge">'+esc(x)+'</span>';
const btn=(a,label,id='',cls='')=>'<button type="button" class="'+cls+'" data-a="'+a+'" data-id="'+esc(id)+'">'+label+'</button>';
const link=(url,label,cl='')=>'<a class="'+cl+'" href="'+esc(url)+'">'+label+'</a>';
const ext=(url,label)=>/^https:\/\//.test(url||'')?'<a class="ink" rel="noopener noreferrer" target="_blank" href="'+esc(url)+'">'+esc(label)+' ↗</a>':esc(label);
const title=(h,p='',a='')=>'<div class="bar"><div><h1>'+esc(h)+'</h1><p>'+esc(p)+'</p></div>'+a+'</div>';
const box=(h,c,side='')=>'<section><div class="bar"><h2>'+h+'</h2>'+side+'</div>'+c+'</section>';
const tbl=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.split('|').map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const empty=s=>'<div class="blank">'+esc(s)+'</div>';
const pct=n=>(100*n).toFixed(1)+'%';
const doc=id=>cat.docs.find(d=>d.id===+id);
const sel=(id,a,v,label)=>'<select id="'+id+'" aria-label="'+label+'">'+opts(a,v)+'</select>';
const names=()=>cat.docs.map(d=>[d.id,d.title]);
const hash=()=>location.hash.slice(1).split('/');
const main=$('main'),modal=$('modal');
let cat,active,ver=[],current,traceData,set='',routeID=0,group='',filter='',mode='混合',topN=6,snapshot=0,style='简答',question='',busy=false;
const searchModes=['混合','关键词','语义'];
try{const last=sessionStorage.getItem('yiji.searchMode');if(searchModes.includes(last))mode=last}catch{}
function selectMode(value){
 if(!searchModes.includes(value))throw Error('请选择检索方式');
 mode=value;
 try{sessionStorage.setItem('yiji.searchMode',mode)}catch{}
}
const prompts=['莫高窟藏经洞是哪一年发现的？','宣纸用什么原料制作，为什么适合书画？','福建土楼与开平碉楼怎样发挥防御功能？'];
async function call(path,data,method){
 const opt={method:method||(data?'POST':'GET'),headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined};
 const res=await (window.localRequest||fetch)('/api/'+path,opt);
 const obj=await res.json().catch(()=>({error:'服务响应异常，请重试'}));
 if((res.status===401||res.status===403&&['versions','chunk','evaluate'].includes(path.split('?')[0]))&&cat?.admin){cat.admin='';cat.editable=false;modal.close();goto('admin');throw Error('管理员登录已失效，请重新登录。')}
 if(!res.ok||obj.error)throw Error(obj.error||'暂时无法读取数据库');
 return obj;
}
let to;
function toast(t){$('toast').textContent=t;clearTimeout(to);to=setTimeout(()=>$('toast').textContent='',t.includes('额度已用完')?9000:3200)}
function pop(h,c){modal.innerHTML='<div class="bar"><h2>'+esc(h)+'</h2>'+btn('close','×','','close')+'</div>'+c;if(!modal.open)modal.showModal();modal.scrollTop=0}
function goto(s){modal.close();if(location.hash==='#'+s)route();else location.hash=s}
function example(){
 if(guest())return box('回答示例',[['敦煌壁画体现了怎样的文化交流？',1],['怎样让幕布上的影子动起来？',10],['福建土楼与开平碉楼怎样发挥防御功能？',38]].map(([q,id])=>link('#trace/'+id,esc(q)+icon('go'),'line')).join(''));
 return '<div class="example"><div><small>版本追溯示例</small><h2>一条回答，三个版本</h2><p>同样的问题，换一版资料会怎样？</p></div>'+['最初的导读缺少依据','新资料补入丝路交流','重分段后精确引用'].map((x,i)=>link('#trace/'+[43,44,1][i],'<b>v'+(i+1)+'</b> '+x+icon('go'),'line')).join('')+link('#versions/1','对照各版原文 '+icon('go'),'ink more')+'</div>';
}
function askForm(){
 const custom=topN!==6||group||snapshot||style!=='简答'&&cat.llm;
 const choices=searchModes.map(m=>'<label><input type="radio" name="how" value="'+m+'" '+(mode===m?'checked':'')+' required><span>'+m+'检索</span></label>').join('');
 return '<form id="ask"><div class="searchModes" role="radiogroup" aria-label="检索方式">'+choices+'</div><div class="query">'+icon('search')+'<input type="text" required maxlength="160" aria-label="输入问题" id="q" placeholder="输入关于文化遗产的问题" value="'+esc(question)+'">'+
 '<button class="primary send" type="submit">'+(cat.llm?'提问':'检索')+icon('go')+'</button></div>'+
 '<div class="under"><div class="quick">'+prompts.slice(0,2).map(q=>btn('prompt',esc(q),q,'plain')).join('')+'</div>'+
 btn('prefs',icon('prefs')+'检索设置'+(custom?' · 已调整':''),'','plain')+'</div>'+
 '<div id="options" '+(custom?'':'hidden')+'><div class="row">'+
 sel('group',[['','全部专题'],...cat.groups],group,'专题')+sel('top',[3,6,10].map(v=>[v,'前 '+v+' 条']),topN,'条数')+
 (guest()?'':sel('snap',[[0,'当前版本'],[1,'初稿 v1'],[2,'更新 v2'],[3,'分段 v3']],snapshot,'语料快照'))+(cat.llm?sel('style',['简答','要点','摘编'],style,'回答方式'):'')+'</div></div></form>';
}
const themes=['石窟造像','宫殿古建','园林山水','传统技艺'];
function sectionHeading(h,action=''){
 return '<div class="sectionHeading"><h2>'+h+'</h2>'+action+'</div>';
}
function home(){
 const choices=themes.filter(x=>cat.docs.some(d=>d.category===x));
 const leads=[1,12,22,32,35,9].map(doc).filter(Boolean);
 const picks=[51,62,96,37,38,39].map(doc).filter(Boolean).slice(0,3);
 const selection=[...picks,...leads,...cat.docs].filter((x,i,a)=>a.indexOf(x)===i).slice(0,6);
 return '<div class="hero"><div class="heroInner"><h1>文化遗产问答</h1>'+askForm()+
 '<small class="notice">'+(cat.llm?esc(cat.model==='deepseek-flash'?'DeepSeek':cat.model)+' 将接收问题和引文，请勿输入隐私信息。':'本地文献检索 · 原文摘编')+'</small></div></div>'+
 sectionHeading('专题浏览',link('#library','全部专题 '+icon('go'),'ink'))+
 '<div class="shelves">'+choices.map(x=>link('#library/'+encodeURIComponent(x),'<span class="cover"><i class="thumb t'+themes.indexOf(x)+'"></i></span><strong>'+esc(x)+icon('go')+'</strong><small>'+cat.docs.filter(d=>d.category===x).length+' 篇文献</small>','feature')).join('')+'</div>'+
 sectionHeading('文献选读',link('#library','文献库 · '+cat.docs.length+' 篇 '+icon('go'),'ink'))+
 '<div class="selections">'+selection.map(d=>link('#read/'+d.id,'<div><small>'+esc(d.category)+(d.place?'　/　'+esc(d.place):'')+'</small><b>'+esc(d.title)+'</b></div>'+icon('go'),'pick')).join('')+'</div>'+
 (guest()?'':'<div class="tools">'+btn('demo','藏经洞 · 更新前后')+link('#versions','版本记录 · '+cat.versions+icon('go'))+link('#intake','采集记录 '+icon('go'))+link('#eval','检索评测 '+icon('go'))+'</div>');
}
function source(d){
 const whc=/^https:\/\/whc\.unesco\.org\//.test(d.source||''),ich=/^https:\/\/ich\.unesco\.org\//.test(d.source||'');
 const label=whc?'联合国教科文组织 · 世界遗产中心':ich?'联合国教科文组织 · 非物质文化遗产':d.publisher||d.origin||'资料来源';
 return ext(d.source,label)+(d.extra?'<br>'+ext(d.extra[1],d.extra[0]):'')+(d.peer?'<br>'+ext(d.peer[1],d.peer[0]):'');
}
function readPage(d,no){
 if(!d)return empty('这篇文献已下架或不存在。')+link('#library','返回文献库','button');
 const pair=cat.docs.filter(x=>x.id!==d.id&&x.project===d.project&&d.project);
 const next=cat.docs.filter(x=>x.category===d.category&&x.id!==d.id&&!pair.includes(x)).slice(0,3);
 const cite=(s,i)=>s.ref===undefined||d.sections[i+1]?.ref===s.ref?'':'<div class="refsrc">'+(s.ref===0?ext(d.source,d.publisher):ext(d.extra[1],d.extra[0])+(s.ref===2?'　'+ext(d.peer[1],d.peer[0]):''))+'</div>';
 const more=s=>s.heading.endsWith('（续）'),num=i=>d.sections.slice(0,i+1).filter(x=>!more(x)).length;
 const jump=(s,i)=>more(s)?'':link('#read/'+d.id+'/'+s.id,'<em>'+String(num(i)).padStart(2,'0')+'</em>'+esc(s.heading),+no===s.id?'here':'');
 const related=(label,items)=>items.length?'<h3>'+label+'</h3>'+items.map(o=>link('#read/'+o.id,esc(o.title)+icon('go'),'line')).join(''):'';
 return '<div class="readTop">'+link('#library','文献库')+' / '+link('#library/'+encodeURIComponent(d.category),esc(d.category))+'</div>'+
 '<div class="reading"><div><h1>'+esc(d.title)+'</h1><p class="byline">'+esc([d.place,d.kind,d.year&&d.year+' 年列入','v'+d.version].filter(Boolean).join('　·　'))+'</p>'+
 '<details class="toc compact"><summary>本文目录</summary>'+d.sections.map(jump).join('')+'</details>'+
 d.sections.map((s,i)=>'<article tabindex="-1" id="part'+s.id+'" class="'+(+no===s.id?'focusText ':'')+(more(s)?'continued':'')+'">'+(more(s)?'':'<h2><em>'+String(num(i)).padStart(2,'0')+'</em>'+esc(s.heading)+'</h2>')+'<p class="prose">'+esc(s.text)+'</p>'+cite(s,i)+'</article>').join('')+
 '<div class="origin"><small>参考资料</small>'+source(d)+'</div></div><div class="related">'+btn('prompt','围绕本文提问 '+icon('go'),d.name+'有哪些特点？','primary')+
 (guest()?'':link('#versions/'+d.id,'版本记录 '+icon('go'),'line'))+related('同一遗产 · 不同资料',pair)+
 '<div class="toc desktop"><h3>本文目录</h3>'+d.sections.map(jump).join('')+'</div>'+related('同一专题',next)+'</div></div>';
}
let facets={},limit=12;
const areas=d=>(d.place||'').split(' · ').filter((s,i)=>i===0||['沈阳','江西','湖北','贵州','吉林','哈萨克斯坦','吉尔吉斯斯坦'].includes(s));
function cards(){
 const docs=cat.docs.filter(d=>(!filter||filter===d.category)&&(!facets.area||areas(d).includes(facets.area))&&(!facets.kind||d.kind===facets.kind)&&(!facets.year||String(d.year)===facets.year)&&(!facets.form||d.form===facets.form)&&(!set||[d.title,d.place,d.category,d.publisher,...d.sections.map(s=>s.heading+s.text)].join(' ').toLowerCase().includes(set.toLowerCase())));
 const label=$('matches');if(label)label.textContent=docs.length+' 篇';
 return docs.length?docs.slice(0,limit).map(d=>'<div class="item">'+link('#read/'+d.id,'<div class="feature mini" aria-hidden="true"><i class="thumb t'+themes.indexOf(d.category)+'"></i></div><div class="summary"><small>'+esc([d.place,d.year&&d.year+' 年',d.form].filter(Boolean).join('　/　'))+'</small><h2>'+esc(d.title)+'</h2><p>'+esc(d.sections[0].text)+'</p></div>'+icon('go'),'docLink')+
 (guest()?'':'<div class="row">'+link('#versions/'+d.id,'版本记录 · v'+d.version,'ink')+link('#chunks/'+d.id,'分段与索引','ink')+'</div>')+'</div>').join('')+
 (limit<docs.length?btn('more','继续浏览 · 还剩 '+(docs.length-limit)+' 篇','','moreDocs'):''):empty('没有匹配的文献。')+btn('resetFilters','清除筛选');
}
function editLink(d){
 if(guest()||d?.removed)return '';
 return cat.editable?btn(d?'edit':'add',icon('plus')+(d?'新建版本':'录入文献'),d?.id||'','primary'):ext(pages+(d?'#versions/'+d.id:'#library'),'在个人副本中编辑');
}
function library(topic){
 let fromUrl='';try{fromUrl=decodeURIComponent(topic||'')}catch{}
 filter=cat.groups.includes(fromUrl)?fromUrl:'';set='';
 facets={};limit=12;
 const facet=(key,label,items)=>sel('by'+key,[['',label],...[...new Set(items.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'zh'))],'',label);
 const count=cat.docs.filter(d=>!filter||filter===d.category).length;
 return title('文献库','',editLink())+'<div class="filterBar"><div class="row filters">'+icon('search')+'<input type="search" id="filter" placeholder="搜索题名、地点或正文" aria-label="查找文献"><span id="matches">'+count+' 篇</span></div>'+
 facet('area','全部地区',cat.docs.flatMap(areas))+facet('kind','遗产类型',cat.docs.map(d=>d.kind))+facet('year','列入年份',cat.docs.map(d=>d.year))+facet('form','资料类型',cat.docs.map(d=>d.form))+btn('resetFilters','重置','','plain')+'</div><div class="row subjects">'+['',...cat.groups].map(x=>btn('subject',esc(x||'全部'),x,x===filter?'sel':'')).join('')+'</div><div id="cards" class="libraryList">'+cards()+'</div>';
}
function chunks(d){
 return title('分段与索引','片段绑定具体版本，字符位置以全文开头为 0，右端不含。',sel('doc',names(),d.id,'文献'))+
 box(esc(d.title)+'　'+badge('v'+d.version),'<p>'+source(d)+'</p>'+d.sections.map(s=>'<article><small>#'+s.id+'　 /　['+s.start+', '+s.end+')</small><h3>'+esc(s.heading)+'</h3><p class="prose">'+esc(s.text)+'</p>'+btn('inspect','查看词频与向量',s.id)+' '+btn('prompt','用此段提问',d.name+'的'+s.heading+'有哪些特点？')+'</article>').join(''),link('#versions/'+d.id,'回溯版本 '+icon('go'),'ink'));
}
function diff(v,other,tag){
 const sentences=s=>s.split(/(?<=[。！？，；])|\n/u).filter(Boolean);
 const lines=other?other.sections.flatMap(s=>sentences(s.text)):[];
 return '<div class="paper"><div class="bar"><h3>v'+v.no+'　'+esc(v.reason)+'</h3>'+badge(v.to?'已归档':'当前生效')+'</div>'+
 '<h3>'+esc(v.title)+'</h3>'+badge(v.category)+'<p>'+esc(v.config.note)+'</p><small>'+esc(v.from)+' ～ '+esc(v.to||'至今')+' UTC</small>'+
 v.sections.map(s=>'<article><div class="bar"><b>'+s.seq+'　'+esc(s.heading)+'</b>'+btn('inspect','#'+s.id,s.id,'plain')+'</div><p class="prose">'+sentences(s.text).map(line=>{const i=lines.indexOf(line);if(i===-1&&other)return '<'+tag+'>'+esc(line)+'</'+tag+'>';lines.splice(i,1);return esc(line)}).join('')+'</p><small>['+s.start+', '+s.end+')　'+esc(s.encoding)+' · '+esc(s.hash?.slice(0,12))+'</small></article>').join('')+
 '<details><summary>原件与正文摘要</summary><code>'+esc(v.file)+'<br>'+esc(v.digest)+'</code></details>'+
 (v.to&&cat.editable&&!current.removed?btn('restore','恢复为新版本',v.no):'')+'</div>';
}
function versionsPage(d,vs,no,base,info){
 current=d;ver=vs;
 const right=ver.find(x=>x.no===+no)||ver[0],left=ver.find(x=>x.no===+base)||ver.find(x=>x.no<right.no)||ver[1];
 const list=ver.map(v=>[v.no,'v'+v.no+' · '+v.reason]);
 return title('版本记录','恢复旧稿时会新建一个版本。',d.removed?link('#admin/trash','回到回收站','button'):sel('doc',names(),d.id,'选择文献'))+
 box(esc(d.title),'<p>'+(d.removed?'已下架，仅供历史核对':source(d))+'</p><div class="timeline">'+[...ver].reverse().map(v=>btn('version','<b>v'+v.no+'　'+esc(v.reason)+'</b><small>'+esc(v.from.slice(0,10))+' · '+v.sections.length+' 段'+(v.to?'':' · 当前')+'</small>',v.no,'step '+(v===right?'on':''))).join('')+'</div>','<div class="row">'+(cat.admin?link('#log/document/'+d.id,'本篇日志','ink')+(d.removed?badge('已删除'):btn('deleteDoc','删除',d.id,'plain warn')):'')+editLink(d)+'</div>')+
 impactView(info)+'<div class="row compare">'+(left?sel('left',list,left.no,'基准版本')+icon('go'):'')+sel('right',list,right.no,'对照版本')+
 (left?(left.digest===right.digest?badge('正文相同，可核对分段与题录'):'<small><del>移除</del>　<ins>新增</ins>　按句对照</small>'):'')+
 (d.id===1&&right.no<=3?link('#trace/'+(right.no===1?43:right.no===2?44:1),'看归档回答 '+icon('go'),'ink'):'')+'</div>'+
 '<div class="'+(left?'twins':'')+'">'+(left?diff(left,right,'del'):'')+diff(right,left,'ins')+'</div>';
}
function compareQuote(s){
 const d=doc(s.docId),lines=d?.sections||[];
 const found=lines.find(x=>x.text===s.text)||lines.find(x=>x.heading===s.heading);
 const h=found?'对照引文':'未找到同名段落';
 const changes=(x,y,tag)=>x.split(/(?<=[。，；！？])/u).map(p=>y.includes(p)?esc(p):'<'+tag+'>'+esc(p)+'</'+tag+'>').join('');
 pop(h,'<h3>'+esc(s.heading)+'</h3><div class="compareQuote"><small>引用时 · v'+s.version+'</small><p>'+changes(s.text,found?.text||'','del')+'</p>'+
 (found?'<small>当前 · v'+d.version+'</small><p>'+changes(found.text,s.text,'ins')+'</p>':'<p>原段落可能被拆分、移除或更名。</p>')+'</div>'+
 (d?link('#read/'+d.id+(found?'/'+found.id:''),'阅读当前文献 '+icon('go'),'ink'):''));
}
function result(t,num){
 traceData=t;
 const a=t.rounds.find(x=>x.round===+num)||t.rounds.at(-1);
 const sources=a.cites.map(x=>t.hits.find(h=>h.chunkId===x.id));
 const refs=sources.map((s,i)=>{
  const d=doc(s.docId),same=d&&d.version===s.version;
  return '<article id="ref'+(i+1)+'" tabindex="-1"><div class="bar"><h3>['+(i+1)+'] '+esc(s.title.split(' · ')[0])+' · '+esc(s.heading)+'</h3>'+badge('引自 v'+s.version)+'</div><div class="refstate">'+(same?'当前版本':d?'已更新至 v'+d.version+'　'+btn('compareQuote','对照引文',s.chunkId,'plain'):'文献已下架 · 保留引用')+'</div><p class="prose">'+esc([...s.text].slice(a.cites[i].from,a.cites[i].to).join(''))+'</p><div class="row">'+
  (d?link('#read/'+s.docId+(same?'/'+s.chunkId:''),same?'定位原文':'当前版本','ink'):'')+(s.ref?ext(s.extra[1],s.extra[0])+(s.ref===2?ext(s.peer[1],s.peer[0]):''):ext(s.source,'参考来源')+(s.ref===undefined&&s.extra?ext(s.extra[1],s.extra[0]):''))+
  (guest()?'':btn('inspect','片段 #'+s.chunkId,s.chunkId)+link('#versions/'+s.docId+'/'+s.version,'版本记录','ink'))+'</div></article>';
 }).join('');
 const answer=esc(a.answer).replace(/\[(\d+)\]/g,(tag,n)=>sources[n-1]?btn('cite',tag,n,'inlineRef'):tag);
 const params=[t.mode+'检索','Top '+t.top,t.snapshot?'快照 v'+t.snapshot:'当时生效的版本',t.category,t.time+' UTC'].filter(Boolean).join('　·　');
 const retry=sel('retryMode',searchModes.map(m=>[m,m+'检索']),t.mode,'重新检索方式');
 return title(t.q,(t.example?'归档示例　·　':'')+params,link('#home','新提问 '+icon('plus'),'button'))+
 '<div class="grid result"><div>'+box('回答',
 '<div class="row">'+t.rounds.map(x=>link('#trace/'+t.id+'/'+x.round,'第 '+x.round+' 轮',x===a?'badge':'ink')).join('')+badge(a.type||a.status)+'</div><div class="answer">'+answer+'</div>'+
 (guest()?'':'<small>'+esc([a.prompt,a.model||'无外部模型',a.time+' UTC'].join('　·　'))+'</small>')+
 '<div class="row actions">'+(t.example&&!guest()?btn('demo','藏经洞 · 更新前后'):'')+retry+btn('repeat','用当前资料再查')+(!t.example&&sources.length?btn('again',cat.llm?'再生成一轮':'追加摘编轮次'):'')+'</div>'+
 '<details><summary>模型输入与证据编号</summary>'+btn('copy',icon('copy')+'复制上下文 JSON')+'<pre>'+esc(contextJSON(t))+'</pre></details>')+
 (!guest()&&t.example&&[43,44,1].includes(t.id)?example():'')+'</div><div>'+box('引用证据　'+sources.length,refs||empty('该轮没有可引用的材料。'))+'</div></div>'+searchResults(t);
}
function searchResults(t){
 const kw=t.mode!=='语义',vec=t.mode!=='关键词',heads=['名次','片段与版本'];
 if(kw)heads.push('关键词排名 / 分数');
 if(vec)heads.push('语义排名 / 相似度');
 heads.push('进入上下文');
 const rows=t.hits.map(h=>{
  const label=esc(h.title.split(' · ')[0])+' · '+esc(h.heading)+' / v'+h.version;
  const target=doc(h.docId)?.version===h.version?link('#read/'+h.docId+'/'+h.chunkId,label,'ink'):label;
  const row=[h.rank,guest()?target:btn('inspect',label,h.chunkId,'plain')];
  if(kw)row.push(h.kwRank?h.kwRank+' / '+h.kw.toFixed(3):'—');
  if(vec)row.push(h.vecRank?h.vecRank+' / '+h.sim.toFixed(3):'—');
  row.push(h.used?badge('已选'):'—');return row;
 });
 return box(t.mode+'检索结果 · '+rows.length+' 条',rows.length?tbl(heads.join('|'),rows):empty('没有命中的候选，可换一种检索方式或调整专题。'));
}
function contextJSON(t){
 return JSON.stringify({question:t.q,requestId:t.id,mode:t.mode,context:t.hits.filter(s=>s.used).map((s,i)=>({number:i+1,document:s.title,docId:s.docId,version:s.version,chunkId:s.chunkId,source:s.ref?s.extra[1]:s.source,peer:s.ref===2?s.peer[1]:undefined,sha256:s.digest,heading:s.heading,text:s.text,start:s.start,end:s.end}))},null,2);
}
function historyPage(items){
 return title('回答与引用','本浏览器最近 30 条提问',items.length?btn('clear','清除我的记录'):'')+
 '<div class="grid"><div>'+box('我的提问',items.map(x=>link('#trace/'+x.id,'<span><small>'+esc(x.time)+' UTC · '+x.mode+'检索 · '+x.round+' 轮</small>'+esc(x.q)+'</span>'+icon('go'),'line')).join('')||empty('提问后可在这里逐轮回看。'))+'</div>'+example()+'</div>';
}
const relations=[["document","knowledge_base","kb_id","kb_id"],["authorship","document","doc_id","doc_id"],["authorship","agent","agent_id","agent_id"],["doc_version","document","doc_id","doc_id"],["doc_version","source_file","file_uri","file_uri"],["acquisition","source","source_id","source_id"],["acquisition","document","doc_id","doc_id"],["acquisition","doc_version","doc_id, first_version_no","doc_id, version_no"],["chunk","doc_version","doc_id, version_no","doc_id, version_no"],["doc_topic","document","doc_id","doc_id"],["doc_topic","topic","topic_name","topic_name"],["chunk_topic","chunk","chunk_id","chunk_id"],["chunk_topic","topic","topic_name","topic_name"],["chunk_keyword","chunk","chunk_id","chunk_id"],["chunk_keyword","keyword","lang, term","lang, term"],["embedding_config","model_config","config_id","config_id"],["embedding_vector","embedding_config","config_id","config_id"],["chunk_embedding","chunk","chunk_id","chunk_id"],["chunk_embedding","embedding_config","config_id","config_id"],["chunk_embedding","embedding_vector","config_id, input_digest","config_id, input_digest"],["search_request","app_user","user_id","user_id"],["search_request","knowledge_base","kb_id","kb_id"],["search_request","embedding_config","embed_config_id","config_id"],["search_request","test_question","question_id","question_id"],["search_result","search_request","request_id","request_id"],["search_result","chunk","chunk_id","chunk_id"],["answer","search_request","request_id","request_id"],["answer","model_config","gen_config_id","config_id"],["citation","answer","request_id, round_no","request_id, round_no"],["citation","search_result","request_id, chunk_id","request_id, chunk_id"],["relevance_label","test_question","question_id","question_id"],["relevance_label","chunk","chunk_id","chunk_id"]];
function relationView(name){
 const item=n=>data.tables.find(t=>t.name===n),t=item(name);
 const related=relations.filter(([a,b])=>a===name||b===name);
 const side=left=>'<div class="neighbors"><small>'+(left?'引用本表':'本表引用')+'</small>'+related.filter(([a,b])=>(left?b:a)===name).map(([a,b,src,dest])=>{
  const peer=item(left?a:b);
  return btn('entity','<b>'+esc(peer.label)+'</b><small>'+esc(left?src:dest)+'</small>',peer.name,'neighbor');
 }).join('')+'</div>';
 return '<div class="erMap">'+side(true)+'<div class="central"><small>当前实体</small><h2>'+esc(t.label)+'</h2><code>'+t.name+'</code>'+btn('table','查看 '+t.cols.length+' 个字段',data.tables.indexOf(t))+'</div>'+side(false)+'</div>'+
 '<details><summary>外键关系 · '+related.length+'</summary>'+tbl('引用表|外键|目标表|被引用字段',related.map(([a,b,src,dest])=>[item(a).label,esc(src),item(b).label,esc(dest)]))+'</details>';
}
function impactView(info){
 if(!info?.totals.length)return '<p class="byline">未发现引用旧稿的回答。</p>';
 return '<details class="auditImpact"><summary>历史回答影响分析 · '+info.totals.reduce((n,x)=>n+Number(x.review),0)+' 条需复核</summary>'+
 '<p>按引用版本统计提问。原段落已改写、拆分或移除时标记复核，旧回答仍保留。仅公开示例和本人提问可打开。</p>'+
 tbl('引用版本|历史提问|需复核',info.totals.map(x=>['v'+x.version,x.queries,x.review]))+
 info.items.map(x=>link('#trace/'+x.id+'/'+x.round,'<small>v'+x.version+' · '+(+x.review?'需复核':'原文仍在')+'</small>'+esc(x.question)+icon('go'),'line')).join('')+'</details>';
}
function statsPage(k,s){
 const n=t=>s.tables.find(x=>x.name===t).count;
 if(k==='intake')return title('数据采集','这里记录编辑导入、重复采集与失败尝试。日期为演示任务时间，公开链接指向参考来源。',editLink())+
 box('采集记录 · '+s.acq.length,'<div class="row">'+['全部','成功','重复','仅书目','失败'].map(t=>btn('acq',t+' '+s.acq.filter(x=>t==='全部'||x.status===t).length,t)).join('')+'</div>'+
 tbl('文献|来源 / 责任者|初收版本|处理状态|采集时间 UTC',s.acq.map(x=>[link('#versions/'+x.doc_id,esc(x.title),'ink'),ext(x.locator,x.name)+'<small>'+esc(x.author)+'</small>',x.first_version_no?'v'+x.first_version_no:'—','<span data-state="'+esc(x.status)+'">'+badge(x.status)+'</span><small>'+esc(x.fail_reason)+'</small>',esc(x.acquired_at)])));
 if(k==='models')return title('模型与向量','向量编码与回答生成分别配置。可从片段查看实际向量、输入摘要与提取词。',link('#chunks','检查片段 '+icon('go'),'button'))+
 '<div class="twins">'+box('嵌入索引','<div class="big">'+n('embedding_vector')+' <small>份唯一向量</small></div><p>'+n('chunk_embedding')+' 条历版片段编码 · 相同输入按摘要复用</p><p>以文献别名和领域概念构造 '+cat.dim+' 维归一化向量，按余弦相似度排序。它只识别已定义的词组。</p>')+
 box('生成服务',badge(cat.llm?'已配置模型':'原文摘编')+'<p>'+esc(cat.model||'当前未配置生成模型。可在问答页复制包含资料版本和偏移量的 JSON，交给生成式 AI。')+'</p><p>混合检索通过倒数排名融合两路候选，每路取 20 项，融合参数为 60。扩充版按问题中的项目、地点、尺度与章节词匹配调整次序，名录段只参与相关问题的混合检索。</p>')+'</div>'+
 box('模型配置',tbl('配置|模型|用途|修订|距离度量',s.models.map(m=>[m.config_id,esc(m.model_name),esc(m.purpose),esc(m.revision),esc(m.distance_metric||'—')])))+
 box('给生成式 AI 的检索接口','<p>向服务端提交问题，返回带文献、版本、片段及原文位置的上下文。此接口不会写入回答历史。</p><pre>POST /api/context\nContent-Type: application/json\n\n{"q":"宣纸的原料有哪些？","mode":"混合","top":6}</pre>'+btn('sample','试运行接口'));
 return title('数据表','用户相关数据仅统计公共示例与本会话。'+(s.packed?'另有 '+s.packed+' 份按内容复用的词频索引，未计入下方逐词记录。':''))+
 box('实体关系图','<div id="relation">'+relationView('doc_version')+'</div>',sel('entity',s.tables.map(t=>[t.name,t.label]),'doc_version','查看实体'))+
 sectionHeading('全部业务表')+'<div class="cards schema">'+s.tables.map((t,i)=>btn('table','<span>'+esc(t.label)+'<small>'+t.name+' · '+t.cols.length+' 个字段</small></span><b>'+t.count+'</b>',i,'line')).join('')+'</div>';
}
function evaluation({metrics:e,checks}){
 return title('检索评测','当前索引 · '+e[0].details.length+' 道标注题 · 取前三条候选',btn('reload','重新评测'))+
 '<div class="cards">'+e.map(s=>box(s.mode+'检索','<div class="big">'+pct(s.hit)+' <small>命中率</small></div><p>MRR@3　'+s.mrr.toFixed(3)+'　　 nDCG@3　'+s.ndcg.toFixed(3)+'</p>')).join('')+'</div>'+
 box('留出题 · '+checks.filter(x=>x.ok&&x.set==='留出').length+' / 12　 回归题 · '+checks.filter(x=>x.ok&&x.set==='回归').length+' / 40','<p>核对送入模型的证据是否覆盖预期要点。预期为“无证据”时应拒答。此项不评价生成文字的准确性。</p>'+
 tbl('类别|问题|预期证据|实际片段|结果',checks.slice(40).concat(checks.slice(0,40)).map(x=>[esc(x.set+' · '+x.kind),esc(x.q),esc(x.expect.join('、')||'无证据'),x.ids.map(id=>btn('inspect','#'+id,id,'plain')).join(' ')||'无证据',x.ok?badge('通过'):'需复核'])))+
 box('逐题核对','<p>各列显示首个相关片段的排名，横线表示前 3 项中未命中。标注绑定原片段，编辑资料后可能需要重新标注。</p>'+
 tbl('题目|标注片段|混合|关键词|语义',e[0].details.map((x,i)=>[btn('prompt',esc(x.q),x.q,'plain'),x.ids.map(id=>btn('inspect','#'+id,id,'plain')).join(' '),...e.map(m=>m.details[i].first||'—')])));
}
let data;
async function route(){
 const seq=++routeID;
 modal.close();
 let [k,id,no,base]=hash();
 const nav=guest()?visitorMenu:cat.admin?{admin:'数据管理',versions:'版本记录',log:'操作日志',...visitorMenu,intake:menu.intake,chunks:menu.chunks,models:menu.models,eval:menu.eval}:menu;
 if(!Object.hasOwn(nav,k)&&!['trace','read'].includes(k)&&!(cat.managed&&k==='admin'))k=guest()&&['log','versions','intake','chunks','models','eval'].includes(k)?'admin':'home';
 active=k;
 const d=doc(id)||cat.docs[0],selected=k==='trace'?'history':k==='read'?'library':k,page=nav[selected]||'管理员登录';
 document.body.classList.toggle('staff',!guest());
 document.body.classList.toggle('console',!guest()&&['admin','log','versions','chunks','intake','models','eval','schema'].includes(k));
 document.body.classList.toggle('front',k==='home');
 $('nav').innerHTML=Object.entries(nav).map(([key,name])=>link('#'+key,name,key===selected?'active':'')).join('');
 $('toolbar').innerHTML=(window.localRequest?ext('https://yiji-heritage-114.pages.dev/','在线问答'):'')+(cat.admin?btn('logout','退出管理'):guest()?link('#admin',icon('lock')+'管理员','ink'):'');
 $('status').innerHTML=(cat.admin?'管理端 · '+esc(cat.admin):guest()?'文化遗产资料库':'个人演示库')+btn('help','使用说明','','plain');
 document.title=page+' · 遗迹智库';
 main.innerHTML='<p class="loading">正在读取'+page+'…</p>';
 window.scrollTo(0,0);
 try{
  let markup;
  if(k==='admin')markup=guest()?await adminLogin():await managePage(id);
  if(k==='log')markup=await auditPage(id,no,base);
  if(k==='home')markup=home();
  if(k==='library')markup=library(id);
  if(k==='read')markup=readPage(doc(id),no);
  if(k==='chunks')markup=d?chunks(d):empty('暂无在库文献');
  if(k==='versions'){
   const target=Number(id)||d?.id;
   const [vs,info]=target?await Promise.all([call('versions?id='+target),call('impact?id='+target)]):[[]];
   if(routeID!==seq)return;
   const v=vs[0];
   const item={...doc(target),id:target,title:v?.title,name:v?.title,version:v?.no,removed:!!v?.to};
   markup=v?versionsPage(item,vs,no,base,info):empty('未找到文献版本。')+link('#library','返回文献库','button');
  }
  if(k==='trace'){const [t,fresh]=await Promise.all([call('trace?id='+Number(id)),call('catalog')]);if(routeID!==seq)return;cat=fresh;markup=result(t,no)}
  if(k==='history')markup=historyPage(await call('history'));
  if(k==='eval'){
   const input=await call('evaluate?review=1'+(window.runReview?'&client=1':''));
   markup=evaluation(window.runReview?window.runReview(input):input);
  }
  if(['models','schema','intake'].includes(k))markup=statsPage(k,data=await call('stats'));
  if(routeID===seq){
   main.innerHTML=markup;
   if(k==='read'&&no){const item=document.querySelector('.focusText');item?.focus({preventScroll:true});item?.scrollIntoView({block:'center'})}
   if(k==='home'&&question)$('q')?.focus({preventScroll:true});
   const activeLink=document.querySelector('nav .active');if(activeLink)activeLink.setAttribute('aria-current','page');
  }
 }catch(e){if(routeID===seq)main.innerHTML=empty(e.message)+btn('reload','重试')}
}
function part(s={heading:'',text:''}){
 return '<fieldset><div class="row"><input required maxlength="60" placeholder="小标题" aria-label="小标题" value="'+esc(s.heading)+'">'+btn('remove','移除')+'</div><textarea required placeholder="正文" aria-label="正文">'+esc(s.text)+'</textarea></fieldset>';
}
function editor(add){
 pop(add?'录入新文献':'编辑 '+current.name+' · v'+current.version,'<form id="editor" data-add="'+Number(add)+'">'+
  '<div class="row"><input id="name" required maxlength="120" placeholder="文献题名" aria-label="文献题名" value="'+esc(add?'':current.title)+'">'+sel('category',cat.groups,add?'':current.category,'文献专题')+'</div><p>每个输入框对应一个片段。发布后重建索引，保留历史版本和引用。</p>'+
 '<div id="parts">'+(add?part():(ver.find(x=>x.no===current.version).sections.map(part).join('')))+'</div><div class="row">'+btn('part',icon('plus')+'添加片段')+'<small>最多 20 段，共 4000 字</small></div>'+
 '<input id="note" placeholder="本次修改说明" required maxlength="200" aria-label="修改说明"><button type="submit" class="primary">发布'+(add?'文献':'新版本')+'</button></form>');
}
async function publishChange(body){
 const p=cat.admin?await call('admin/document',{action:body.restore?'restore':body.doc?'edit':'create',...body}):await call('publish',body);
 cat=await call('catalog');goto('versions/'+p.doc+'/'+p.version);toast('已发布 v'+p.version+'，原有引用保持不变');
}
async function submit(q){
 if(busy)return;busy=true;
 const b=document.querySelector('.send');
 if(b){b.disabled=true;b.textContent='正在检索…'}
 const origin=routeID;
 try{
  const r=await call('search',{q,mode,top:topN,category:group,snapshot,style});
  question=q;
  if(routeID===origin)goto('trace/'+r.id);else toast('检索完成，可在回答与引用中查看');
 }finally{busy=false;if(b){b.disabled=false;b.textContent=cat.llm?'提问':'检索'}}
}
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target;
 try{
  if(cat.managed)await manageSubmit(f);
  if(f.id==='ask'){
   selectMode(f.elements.namedItem('how').value);topN=+$('top').value;group=$('group').value;snapshot=+($('snap')?.value||0);style=$('style')?.value||'摘编';
   await submit($('q').value.trim());
  }
  if(f.id==='editor'){
   const add=+f.dataset.add,sections=[...f.querySelectorAll('fieldset')].map(el=>({heading:el.querySelector('input').value.trim(),text:el.querySelector('textarea').value.trim()}));
   const info={name:$('name').value,category:$('category').value,...(add?{}:{doc:current.id,base:current.version})};
   e.submitter.disabled=true;
   try{await publishChange({...info,sections,note:$('note').value})}finally{e.submitter.disabled=false}
  }
 }catch(err){if(modal.open){$('editorError')?.remove();modal.insertAdjacentHTML('afterbegin','<p id="editorError">'+esc(err.message)+'</p>');modal.scrollTop=0}else toast(err.message)}
});
document.addEventListener('input',e=>{if(e.target.id==='filter'){set=e.target.value.trim();limit=12;$('cards').innerHTML=cards()}});
document.addEventListener('change',e=>{
 const {id,value}=e.target;
 if(e.target.name==='how'&&e.target.checked)selectMode(value);
 if(active==='library'&&id.startsWith('by')){facets[id.slice(2)]=value;limit=12;$('cards').innerHTML=cards()}
 if(id==='entity')$('relation').innerHTML=relationView(value);
 if(id==='doc')goto(active+'/'+value);

 if(['left','right'].includes(id)){
  let l=$('left')?.value,r=$('right').value;
  if(l===r){const prev=hash();if(id==='right')l=prev[2]||ver[0].no;else r=ver.find(x=>x.no!==+l).no}
  goto('versions/'+current.id+'/'+r+'/'+(l||''));
 }
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(!b)return;
 e.preventDefault();const {a,id}=b.dataset;
 try{
  if(cat.managed)await manageClick(a,id);
  if(a==='close')modal.close();
  if(a==='compareQuote')compareQuote(traceData.hits.find(h=>h.chunkId===+id));
  if(a==='resetFilters')goto('library');
  if(a==='more'){limit+=12;$('cards').innerHTML=cards()}
  if(a==='subject'){filter=id;limit=12;document.querySelectorAll('.subjects button').forEach(x=>x.classList.toggle('sel',x===b));$('cards').innerHTML=cards()}
  if(a==='prefs'){$('options').hidden=!$('options').hidden;b.setAttribute('aria-expanded',String(!$('options').hidden))}
  if(a==='cite'){$('ref'+id)?.focus();$('ref'+id)?.scrollIntoView({block:'center'})}
  if(a==='help'&&guest())pop('如何核对回答','<ol><li>选择关键词、语义或混合检索后输入问题。选择“摘编”直接查阅原文。</li><li>在回答页查看检索排名和引用。切换检索方式后点“用当前资料再查”即可比较同一问题。</li><li>在“回答与引用”回看本浏览器的记录。请勿输入个人隐私。</li></ol><p>导读据联合国教科文组织名录等资料编写，专题配图为示意图。可在文末查看来源。</p>');
  if(a==='help'&&!guest())pop('如何演示这套知识库','<ol><li>从问答工作台选择敦煌示例，查看不同时间保存的三次请求。</li><li>点开版本记录，对照正文和分段。点击片段号核对来源、词项和向量。</li><li>换用不同快照检索同一个问题，比较名次。点击复制上下文，可把证据交给生成模型。</li><li>在个人库尝试追加一个版本，再回看旧回答，引用仍指向原片段。</li></ol><p>最初 36 篇的前三版为教学样例，第 4 版增补地理与名录信息。新增文献从第 1 版开始。配图为示意图，时间使用 UTC。请勿录入隐私信息。</p><p>'+esc(cat.db)+' · '+(cat.admin?'管理端操作会修改共享库并记录到操作日志。':cat.editable?'个人副本，修改只保存在此环境。浏览器清理站点数据后会重置。':'共享资料只读，匿名历史以当前浏览器的会话标识隔离。')+'</p>'+ext('https://github.com/shizhi-atpku/database-system','项目源码'));
  if(a==='version')goto('versions/'+current.id+'/'+id);
  if(a==='reload')route();
  if(a==='prompt'){question=id.slice(0,160);if(active==='home'){$('q').value=question;$('q').focus()}else{group='';snapshot=0;topN=6;goto('home')}}
  if(a==='repeat'&&!busy){
   selectMode($('retryMode').value);snapshot=0;group=traceData.category;topN=traceData.top;
   b.disabled=true;b.textContent='正在检索…';
   try{await submit(traceData.q)}finally{b.disabled=false;b.textContent='用当前资料再查'}
  }
  if(a==='sample')pop('检索接口返回值','<pre>'+esc(JSON.stringify(await call('context',{q:'宣纸的原料有哪些？',mode:'混合',top:6}),null,2))+'</pre>');
  if(a==='clear')pop('清除本会话的所有提问？','<p>将同时删除本会话的候选结果、回答及引用。此操作无法撤销。</p>'+btn('confirm','清除记录','','primary')+' '+btn('close','取消'));
  if(a==='confirm'){await call('history',null,'DELETE');route()}
  if(a==='copy'){try{await navigator.clipboard.writeText(contextJSON(traceData));toast('已复制上下文 JSON')}catch{pop('选择并复制','<textarea id="copy">'+esc(contextJSON(traceData))+'</textarea>');$('copy').select()}}
  if(a==='again'){
   b.disabled=true;
   try{const v=await call('regenerate',{id:traceData.id,style:cat.llm?'要点':'摘编'});goto('trace/'+v.id+'/'+v.round)}finally{b.disabled=false}
  }
  if((a==='edit'||a==='add')&&cat.editable)editor(a==='add');
  if(a==='part')$('parts').insertAdjacentHTML('beforeend',part());
  if(a==='remove')b.closest('fieldset').remove();
  if(a==='restore')pop('将 v'+id+' 恢复为新版本？','<p>原版本和旧回答会继续保留。后续检索使用恢复后的正文。</p>'+btn('restoreNow','确认恢复',id,'primary')+' '+btn('close','取消'));
  if(a==='restoreNow'){b.disabled=true;try{await publishChange({doc:current.id,base:current.version,restore:+id,note:'恢复 v'+id+' 为新版本'})}catch(e){modal.close();throw e}}
  if(a==='acq')document.querySelectorAll('[data-state]').forEach(el=>el.closest('tr').hidden=id!=='全部'&&id!==el.dataset.state);
  if(a==='entity'){$('relation').innerHTML=relationView(id);$('entity').value=id}
  if(a==='table'){ const t=data.tables[id];pop(t.label+' · '+t.name,tbl('字段|含义',t.cols.map(([key,l])=>['<code>'+key+'</code>',l]))+btn('showRelation','查看实体关系',t.name))}
  if(a==='showRelation'){modal.close();$('relation').innerHTML=relationView(id);$('entity').value=id;$('relation').scrollIntoView({block:'center'})}
  if(a==='demo'){
   const q='莫高窟藏经洞是哪一年发现的？';
   const [past,now]=await Promise.all([3,0].map(snapshot=>call('context',{q,snapshot})));
   const quote=t=>t.context.map(c=>'<p><b>'+esc(c.document)+' · v'+c.version+'</b><br>'+esc(c.text)+'</p>').join('')||empty('当前快照依据不足');
   pop(q,'<h3>教学快照 v3</h3>'+quote(past)+'<h3>当前资料</h3>'+quote(now)+link('#versions/1','核对历次修改 '+icon('go'),'ink'));
  }
  if(a==='inspect'){
   const x=await call('chunk?id='+id);
   pop('片段 #'+id+' · v'+x.version_no,'<h3>'+esc(x.title)+'</h3><p>'+esc(x.sources)+' · '+esc(x.locator)+'　'+badge(x.tags)+'</p><blockquote>'+esc(x.content)+'</blockquote><p>全文位置 ['+x.char_start+', '+x.char_end+') · 编码'+esc(x.status)+' · '+x.vec.length+' 维</p><small>输入摘要</small><code>'+esc(x.input_digest)+'</code><details><summary>查看向量值</summary><code>['+x.vec.join(', ')+']</code></details>'+link('#versions/'+x.doc_id+'/'+x.version_no,'查看该版本 '+icon('go'),'ink')+'<h3>索引词</h3>'+tbl('词项|词频|权重',x.words.map(w=>[esc(w.term),w.term_freq,Number(w.weight).toFixed(5)])));
  }
 }catch(err){toast(err.message)}
});
modal.addEventListener('click',e=>{if(e.target.closest('a'))modal.close()});
window.addEventListener('hashchange',()=>{if(cat)route()});
(async()=>{try{cat=await call('catalog');await route()}catch(e){main.innerHTML=empty('知识库未加载成功。'+e.message)+'<div class="row">'+link(pages,'打开个人版','button')+'</div>'}})();
