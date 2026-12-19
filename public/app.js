'use strict';
const main=document.querySelector('#main'),dlg=document.querySelector('#dialog'),modal=document.querySelector('#modal');
const groups=['石窟造像','宫殿古建','园林山水','传统技艺'],modes=['混合','关键词','语义'];
let catalog,docs=[],chunks=[],records=[],result,report,group='',mode='混合',topN=6,q='',live=0,pick=0,filter='',turn=0;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=p=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+p+'</svg>';
const glass=icon('<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>');
const bubble=icon('<path d="M20 12a8 8 0 0 1-8 8 9 9 0 0 1-4-.9L3 21l1.6-4.5A8.2 8.2 0 0 1 4 8.3 8.3 8.3 0 0 1 20 12Z"/><path d="M9 12h.1M12 12h.1M15 12h.1"/>');
const xmark=icon('<path d="m6 6 12 12M18 6 6 18"/>');
const refresh=icon('<path d="M5 6a9 9 0 0 1 15 5M19 18A9 9 0 0 1 4 13M5 2v5h5M19 22v-5h-5"/>');
const byDoc=id=>docs.find(d=>d.id===+id),byChunk=id=>chunks.find(d=>d.id===+id);
async function api(path,data,method){
 if(window.localAPI)return window.localAPI(path,data,method);
 const r=await fetch('./api/'+path,{method:method||(data?'POST':'GET'),headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 const j=await r.json().catch(()=>({error:'服务返回了异常数据'}));
 if(!r.ok||j.error)throw Error(j.error||'连接失败');return j;
}
function toast(text){
 const el=document.querySelector('#toast');el.textContent=text;el.className='show';clearTimeout(live);live=setTimeout(()=>el.className='',2600);
}
const action=(act,label,value='',cl='link')=>'<button type="button" class="'+cl+'" data-action="'+act+'" data-value="'+esc(value)+'">'+label+'</button>';
const options=(opts,v,suffix='')=>opts.map(x=>'<option value="'+esc(x)+'" '+(x===v?'selected':'')+'>'+esc(x)+suffix+'</option>').join('');
function bar(){
 return '<form class="bar" id="search"><label class="mode"><select id="mode" aria-label="检索方式">'+options(modes,mode,'检索')+'</select></label><input type="search" maxlength="160" autocomplete="off" aria-label="检索内容" id="q" name="q" required value="'+esc(q)+'" placeholder="输入关键词或提出问题"><button type="submit" class="primary" aria-label="检索">'+glass+'<span>检索</span></button></form>';
}
const slim=()=>'<div class="slim"><div class="search-area">'+bar()+'</div></div>';
const promptList=['敦煌壁画体现了怎样的文化交流？','传统宣纸用什么原料制作？','苏州园林如何在小院里表现自然山水？','怎样让幕布上的影子动起来？','长城依靠哪些设施传递警讯？','龙门石窟和云冈石窟的造像有什么不同？','颐和园的山水格局有什么特点？','北京故宫和沈阳故宫有什么联系？'];
function prompts(){return promptList.slice(pick,pick+4).map(t=>action('ask',bubble+esc(t),t,'')).join('')}
function home(){
 const tiles=groups.map((g,i)=>{
 const ds=docs.filter(d=>d.category===g);
 return '<a href="#library/'+i+'" class="tile"><span class="photo p'+i+'"></span><strong>'+g+'</strong><small>'+ds.length+' 篇文献　·　'+ds.reduce((n,d)=>n+d.sections.length,0)+' 个片段</small></a>';
 }).join('');
 main.innerHTML='<div class="hero"><div class="search-area"><h1>中国文化遗产知识库</h1><p>查阅遗产文献，追溯每一条回答的出处</p>'+bar()+
 '<div class="suggest"><span>热门检索</span>'+['敦煌壁画','明清故宫','苏州园林','皮影戏','宣纸制作'].map(t=>action('ask',t,t,'')).join('')+'</div></div></div>'+
 '<div class="wrap"><section class="block"><div class="head"><h2>专题浏览</h2><a class="link" href="#library">全部文献（'+docs.length+'）</a></div><div class="collections">'+tiles+'</div></section>'+
 '<section class="block"><div class="head"><h2>试着问一问</h2>'+action('shuffle',refresh+'换一组')+'</div><div class="questions">'+prompts()+'</div></section></div>';
}
function chips(){return '<div class="chips">'+['',...groups].map(g=>action('group',g||'全部专题',g,g===group?'active':'')).join('')+'</div>'}
function library(){
 main.innerHTML='<div class="wrap page"><h1>文献库</h1><p class="sub">共 '+docs.length+' 篇导读，'+chunks.length+' 个可定位的文本片段。选择文献查看正文与参考资料。</p><div class="toolbar">'+chips()+'<input aria-label="筛选文献" class="filter" type="search" placeholder="按标题、地点或正文筛选" maxlength="80" value="'+esc(filter)+'"></div><div id="books"></div></div>';
 books();
}
function books(){
 const list=docs.filter(d=>(!group||group===d.category)&&[d.title,d.place,...d.sections.map(s=>s.text)].join(' ').includes(filter.trim()));
 document.querySelector('#books').innerHTML=list.length?'<div class="grid">'+list.map(d=>action('doc','<div class="line"><span class="tag">'+esc(d.category)+'</span><span class="meta">'+esc(d.place)+'</span></div><strong>'+esc(d.title)+'</strong><p>'+esc(d.sections[0].text)+'</p><div class="meta">'+d.sections.length+' 个片段　·　'+esc(d.origin)+'</div>',d.id,'paper')).join('')+'</div>':'<div class="empty">没有与当前条件相符的文献。'+action('reset','清除筛选','','ghost')+'</div>';
}
function popup(title,body){
 modal.innerHTML='<div class="dialogtop"><h2 class="dialogtitle" id="dlgTitle">'+esc(title)+'</h2><button class="close" data-action="close" aria-label="关闭">'+xmark+'</button></div><div class="modal">'+body+'</div>';
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function readDoc(id,chunk=0){
 const d=byDoc(id);if(!d)return;
 const link=/^https:\/\/(whc|ich)\.unesco\.org\//.test(d.source)?'<a class="source" target="_blank" rel="noopener noreferrer" href="'+esc(d.source)+'">查阅 '+esc(d.origin)+' 收录页</a>':'';
 popup(d.title,'<div class="tags"><span class="tag">'+esc(d.category)+'</span><span class="meta">'+esc(d.place)+'　·　第 '+d.version+' 版　·　'+esc(d.date)+'</span></div>'+
 d.sections.map(s=>'<article class="'+(s.id===+chunk?'matched':'')+'"><h3>'+esc(s.heading)+'</h3><div class="meta">第 '+s.seq+' 段'+(s.id===+chunk?'　·　定位片段':'')+'</div><p>'+esc(s.text)+'</p></article>').join('')+
 '<div class="meta">编写　'+esc(d.author)+'<br>本站导读按公开资料改写，段落编号对应本站文本。</div>'+link);
 const target=dlg.querySelector('.matched');if(target)dlg.scrollTop=Math.max(0,target.offsetTop-90);
}
function safeMark(text){
 const parts=q.match(/[\p{Script=Han}]{2,}|[A-Za-z0-9]{2,}/gu)||[];
 const words=parts.flatMap(t=>t.length<5?[t]:[...t].slice(0,-1).map((_,i)=>t.slice(i,i+2))).filter(t=>t.length>1&&text.includes(t));
 if(!words.length)return esc(text);
 const used=[...text].map(()=>false);
 for(const t of words){let k=-1;while((k=text.indexOf(t,k+1))!==-1)for(let i=k;i<k+t.length;i++)used[i]=true}
 return [...text].map((ch,i)=>(used[i]&&!used[i-1]?'<mark>':'')+esc(ch)+(used[i]&&!used[i+1]?'</mark>':'')).join('');
}
function results(){
 const {answer,cites,type,hits,ms}=result;
 const refs=cites.map((id,i)=>{const s=byChunk(id);return action('chunk','['+(i+1)+'] '+esc(byDoc(s.docId).name)+' · '+esc(s.heading),id,'action')}).join('');
 const ranks=hits.map(h=>{
   const s=byChunk(h.chunkId),d=byDoc(h.docId);
   const info=[h.kwRank?'关键词第 '+h.kwRank+' 名 · BM25 '+h.kw.toFixed(2):'',h.vecRank?'语义第 '+h.vecRank+' 名 · 余弦 '+h.sim.toFixed(3):'',mode==='混合'?'RRF '+h.score.toFixed(4):''].filter(Boolean);
   return '<article class="entry"><div class="meta"><span class="tag">'+esc(d.category)+'</span>'+esc(d.name)+'　·　第 '+s.seq+' 段</div><h3>'+action('chunk',h.rank+'. '+esc(s.heading),s.id,'')+'</h3><p>'+safeMark(s.text)+'</p><div class="marks">'+info.map(t=>'<span>'+t+'</span>').join('')+action('chunk','查看原文',s.id)+'</div></article>';
 }).join('');
 main.innerHTML=slim()+'<div class="wrap fit"><div class="toolbar">'+chips()+'<label class="meta">最多显示　<select id="limit" aria-label="返回条数">'+options([3,6,10],topN,' 条')+'</select></label></div>'+
 '<div class="answer"><div class="line"><h3>知识问答</h3><span class="meta">'+esc(type)+'</span></div><p>'+esc(answer)+'</p><div class="tags">'+refs+'</div></div>'+
 '<div class="head"><h2>检索结果</h2><span>'+hits.length+' 条　·　'+mode+'检索　·　'+ms+' ms</span></div>'+
 (ranks||'<div class="empty">暂无匹配片段。'+action('reset','重新检索','','ghost')+'</div>')+'</div>';
}
async function ask(text,keep=false){
 text=text.trim();if(!text){toast('请输入问题或关键词');return}
 if(!keep)group='';
 q=text;dlg.close();const seq=++turn;
 history.replaceState(null,'','#search');nav('home');
 main.innerHTML=slim()+'<div class="wrap wait">正在查询文献…</div>';scrollTo(0,0);
 try{const r=await api('search',{q,mode,category:group,top:topN});if(seq!==turn)return;result=r;results()}
 catch(e){if(seq===turn)main.innerHTML=slim()+'<div class="wrap empty">'+esc(e.message)+'，请重试。</div>'}
}
async function evaluation(){
 const seq=turn;
 main.innerHTML='<div class="wrap wait">正在用同一组试题计算三种检索结果…</div>';
 try{report=await api('evaluate');if(seq===turn)showEval()}catch(e){if(seq===turn)fail(e)}
}
function showEval(){
 const body=report.map(r=>'<tr><td>'+r.mode+'检索</td><td>'+r.details.filter(x=>x.first).length+' / '+r.details.length+'</td><td>'+r.mrr.toFixed(3)+'</td><td>'+r.ndcg.toFixed(3)+'</td></tr>').join('');
 const detail=report[0].details.map((t,i)=>'<details><summary>'+esc(t.q)+'</summary><div class="detail"><div class="meta">参考片段　'+t.ids.map(id=>esc(byDoc(byChunk(id).docId).name+' · '+byChunk(id).heading)).join('、')+'</div>'+
 report.map(r=>'<h3>'+r.mode+'检索</h3>'+(r.details[i].top.map((id,rank)=>{const s=byChunk(id),ok=t.ids.includes(id);return action('chunk',(rank+1)+'. '+esc(byDoc(s.docId).name+' · '+s.heading)+(ok?'　命中':''),id,ok?'good':'')}).join('')||'<p class="meta">没有匹配结果</p>')).join('')+
 action('evalQuery','用此题检索',i,'ghost')+'</div></details>').join('');
 main.innerHTML='<div class="wrap fit page"><div class="line"><h1>检索评测</h1>'+action('evaluate',refresh+'重新计算')+'</div>'+
 '<p class="sub">使用 '+report[0].details.length+' 道固定测试题和示例相关性标注，比较每种方法返回的前三条片段。</p>'+
 '<div class="scroll"><table class="stats"><thead><tr><th>检索方式</th><th>前三命中题数</th><th>MRR@3</th><th>nDCG@3</th></tr></thead><tbody>'+body+'</tbody></table></div>'+
 '<p class="metric">MRR@3 衡量首条相关片段排得多靠前。nDCG@3 衡量前三条的相关性与排序，1 为理想结果。本组小样本仅供演示，标注由编写者预设。</p>'+
 '<section class="evaluation"><div class="head"><h2>逐题对比</h2><span>展开查看排名</span></div>'+detail+'</section></div>';
}
async function recent(){
 try{records=await api('history');popup('检索历史','<div class="line"><span class="meta">仅显示当前访客最近的 30 条记录</span>'+(records.length?action('clear','清空记录','','warning'):'')+'</div>'+
 (records.map((r,i)=>action('replay','<span>'+esc(r.q)+'</span><span class="meta">'+esc(r.mode)+'检索　·　'+esc(r.category||'全部专题')+'　·　'+esc(new Date(r.time.replace(' ','T')+'Z').toLocaleString('zh-CN',{hour12:false}))+'</span>',i,'record')).join('')||'<div class="empty">还没有检索记录</div>'))}
 catch(e){toast(e.message)}
}
function nav(key){document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
function route(){
 if(!catalog)return;
 ++turn;dlg.close();filter='';window.scrollTo(0,0);
 const [key,g]=location.hash.slice(1).split('/');nav(['test','library'].includes(key)?key:'home');
 if(key==='library'){group=groups[+g]||'';library()}
 else if(key==='test')evaluation();
 else if(key==='search'&&result)results();
 else{group='';q='';home()}
}
function fail(e){main.innerHTML='<div class="empty">暂时无法读取资料。'+esc(e.message)+action('retry','重新加载','','ghost')+'</div>'}
async function init(){
 try{catalog=await api('catalog');docs=catalog.docs;chunks=docs.flatMap(d=>d.sections);route()}catch(e){fail(e)}
}
document.addEventListener('submit',e=>{if(e.target.id==='search'){e.preventDefault();mode=document.querySelector('#mode').value;ask(document.querySelector('#q').value,true)}});
document.addEventListener('change',e=>{if(e.target.id==='mode'){mode=e.target.value;if(location.hash==='#search')ask(document.querySelector('#q').value,true)}
 if(e.target.id==='limit'){topN=+e.target.value;ask(q,true)}});
document.addEventListener('input',e=>{if(e.target.matches('.filter')){filter=e.target.value;books()}});
document.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-action]');if(!btn)return;
 const v=btn.dataset.value;
 try{switch(btn.dataset.action){
 case 'ask':ask(v);break;
 case 'shuffle':pick=pick?0:4;document.querySelector('.questions').innerHTML=prompts();break;
 case 'group':group=v;if(location.hash.startsWith('#library')){history.replaceState(null,'',group?'#library/'+groups.indexOf(group):'#library');library()}else ask(q,true);break;
 case 'doc':readDoc(+v);break;
 case 'chunk':readDoc(byChunk(v).docId,+v);break;
 case 'close':dlg.close();break;
 case 'reset':group='';filter='';if(location.hash.startsWith('#library')){history.replaceState(null,'','#library');library()}else location.hash='home';break;
 case 'history':recent();break;
 case 'replay':{const r=records[+v];mode=r.mode;group=r.category;topN=r.top;ask(r.q,true);break}
 case 'clear':popup('清空当前访客的全部检索记录？','<p>对应的回答和引用将一并删除。此操作无法撤销。</p><div class="tags">'+action('confirm','确认清空','','ghost warning')+action('history','取消','','ghost')+'</div>');break;
 case 'confirm':await api('history',null,'DELETE');dlg.close();toast('检索历史已清空');break;
 case 'about':popup('使用说明与资料来源','<h3>查找与核对</h3><p>输入问题或关键词，选择检索方式。检索后可按专题筛选，也可以点击引用查看导读中的对应段落，再访问文末的 UNESCO 页面核对资料。</p>'+
 '<h3>三种检索方式</h3><p>关键词检索用中文双字词和 BM25 匹配。语义检索将领域词与同义词映射到概念向量，用余弦相似度排序。混合检索按两组排名进行 RRF 融合，常数为 60。</p>'+
 '<h3>资料与回答</h3><p>导读是依据联合国教科文组织世界遗产中心和非物质文化遗产名录编写的教学样本。页面配图为生成式示意图。'+(catalog.llm?'当前已配置外部模型，问题和匹配片段会发送给模型服务，回答请核对引用。':'当前使用原文摘编，从匹配片段提取答案，不调用外部大模型。')+'</p>'+
 '<h3>运行环境与隐私</h3><p>'+esc(catalog.db)+'　·　'+docs.length+' 篇导读　·　'+chunks.length+' 个片段。'+(window.localAPI?'本版本在浏览器内计算，历史保存在本机。':'查询与回答按匿名会话存入数据库。')+'可在检索历史中清空记录。请勿输入个人敏感信息。</p>');break;
 case 'evaluate':evaluation();break;
 case 'evalQuery':mode='混合';topN=3;ask(report[0].details[+v].q);break;
 case 'retry':init();break;
 }}catch(err){toast(err.message)}
});
dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}});
window.addEventListener('hashchange',route);
init();
