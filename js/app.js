'use strict';
(() => {
const H=window.Hub,S=H.storage,I=H.icon;
const $=s=>document.querySelector(s), root=$('#root'),modal=$('#modal');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
const today=()=>H.date(),monthNow=()=>today().slice(0,7);
const modes={local:'本地直连已就绪',cloud:'云端直连已开启',trial:'浏览器本地试用'};
const tabs=['情报雷达','对标拆解','候选选题池','排期日历','口播创作间','数据复盘'];
const icons=['radar','search','star','cal','mic','chart'];
const names={radar:'情报',benchmarks:'对标笔记',breakdowns:'拆解卡',topics:'选题',reviews:'复盘记录',pendingInbox:'灵感或链接'};
const dims=['省力好拍','爆款验证','风格人设'],keys=['ease','proof','fit'];
const sections={cover:'3:4 封面构图与大字公式',hook:'黄金前 3 秒 · 神态动作与第一句话',energy:'表现方式与情绪节奏',cuts:'画面切换结构',quote:'核心口播金句或逐字稿摘录',questions:'评论区高频追问'};
let data,account=S.get('account','ai_account'),tab=0,sub=0,filter='',query='',month=monthNow(),selected='',plain=false;
if(!Object.hasOwn(H.accounts,account))account='ai_account';
const space=()=>data.accounts[account];
const meta=id=>H.accountMeta(data,id);
const lookup=(list,id)=>space()[list].find(x=>x.id===id);
const current=()=>lookup('topics',selected)||space().topics[0];
const attr=(k,v)=>' data-'+k+'="'+esc(v)+'"';
const btn=(act,label,cls='',id='',extra='')=>'<button type="button" class="'+cls+'"'+attr('act',act)+attr('id',id)+extra+'>'+label+'</button>';
const tag=(s,cls='')=>'<span class="tag '+cls+'">'+esc(s)+'</span>';
const demo=t=>t.demo?'<small class="sample">演示样例（可随时删）</small>':'';
const empty=msg=>'<div class="empty">'+I('spark')+esc(msg)+'</div>';
const options=(list,value)=>list.map(x=>{
  const [v,n]=Array.isArray(x)?x:[x,x];
  return '<option value="'+esc(v)+'" '+(v===value?'selected':'')+'>'+esc(n)+'</option>';
}).join('');
function field(key,label,value='',type='text',extra=''){
  const attrs=' name="'+key+'" '+extra;
  let control;
  if(Array.isArray(type)) control='<select'+attrs+'>'+options(type,value)+'</select>';
  else if(type==='area') control='<textarea rows="3"'+attrs+'>'+esc(value)+'</textarea>';
  else control='<input type="'+type+'"'+attrs+' value="'+esc(value)+'">';
  return '<label class="field">'+label+control+'</label>';
}
const link=x=>/^https?:\/\//i.test(x.url)?'<a class="button light" href="'+esc(x.url)+'" target="_blank" rel="noreferrer">'+I('link')+(x.search?'搜同类原帖':'原帖直达')+'</a>':'';
const edit=(list,x)=>btn('edit','编辑','light',x.id,attr('list',list))+btn('delete','删除','light danger',x.id,attr('list',list));
const status=x=>tag(x.date?x.status:'未排期','s'+H.statuses.indexOf(x.status));
const score=x=>'<strong class="score">★ '+H.score(x).toFixed(1)+'</strong>';
const textBlock=(title,body,cls='')=>body?'<div class="block '+cls+'"><b>'+title+'</b><p>'+esc(body)+'</p></div>':'';
let hideToast;
function toast(msg){
  const el=$('#toast');
  (modal.open?modal:document.body).append(el);
  el.textContent=msg;el.classList.add('show');
  clearTimeout(hideToast);hideToast=setTimeout(()=>el.classList.remove('show'),3600);
}
let submitHandler,frame=0,mobileUrl='';
function close(){
  mobileUrl='';
  cancelAnimationFrame(frame);
  if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  if(modal.contains($('#toast')))document.body.append($('#toast'));
  modal.close();modal.className='';modal.innerHTML='';submitHandler=null;
}
function dialog(title,html,submit,label='保存',cls=''){
  close();modal.className=cls;
  modal.innerHTML='<div class="dialog-head"><h2>'+title+'</h2>'+btn('close',I('close'),'iconbtn','',' aria-label="关闭"')+'</div>'+
    (submit?'<form id="dialogForm">'+html+'<div class="dialog-actions">'+btn('close','取消')+'<button class="primary" type="submit">'+label+'</button></div></form>':html);
  submitHandler=submit;modal.showModal();modal.scrollTop=0;
}
modal.addEventListener('cancel',e=>{e.preventDefault();close();});
let version=0,written=0,saving=null,timer,error='',busy=false;
function updateState(){
  const s=$('#saveState');
  if(s){
    s.textContent=error|| (busy?'正在同步…':version!==written?'保存中…':'已自动保存');
    s.classList.toggle('error',!!error);
  }
  const time=$('#syncTime');
  if(time)time.textContent=modes[S.mode]+(S.time?' · '+new Date(S.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'');
  if($('#draftState'))$('#draftState').textContent=error?'保存失败':version===written?'已自动保存':'保存中…';
  if($('#rescue'))$('#rescue').hidden=!error;
}
function changed(delay=0){
  version++;clearTimeout(timer);updateState();
  timer=setTimeout(()=>flush().catch(()=>{}),delay || (S.mode==='cloud'?650:0));
}
async function flush(){
  clearTimeout(timer);
  if(saving)return saving;
  saving=(async()=>{
    try{
      while(written<version){
        const n=version;
        await S.save(structuredClone(data));
        written=n;
      }
      error='';
    }catch(e){error=e.message;throw e;}
    finally{updateState();}
  })();
  try{await saving;}finally{saving=null;}
}
window.addEventListener('beforeunload',e=>{if(version!==written||busy){e.preventDefault();e.returnValue=true;}});
document.addEventListener('visibilitychange',()=>{if(document.hidden && version!==written)flush().catch(()=>{});});
function done(message){
  close();changed();render();if(message)toast(message);
}
function navigate(i){
  tab=i;filter='';query='';plain=false;close();render();window.scrollTo(0,0);
}
function render(){
  document.body.classList.toggle('fitness',account==='fitness_account');
  const count=space().pendingInbox.length;
  root.innerHTML=`<header><div class="wrap">
    <div class="row mast"><div class="brand"><span class="logo">${I('book')}</span>小红书创作工作台</div>
      <div class="row tools">
      ${btn('inbox',I('add')+'随手塞灵感/链接 <span class="count">'+count+'</span>','primary')}
      ${btn('sync',I('cloud')+'云端同步')}${btn('export',I('export')+'导出至腾讯文档')}
      ${S.mode==='local'?btn('mobile','📱 手机打开','tint') : ''}
      ${btn('settings',I('settings'),'iconbtn','',' aria-label="设置" title="设置"')}</div>
    </div>
    <div class="row account"><div class="switch">${Object.keys(H.accounts).map(k=>btn('account',esc(meta(k)[0]),k===account?'active':'',k)).join('')}</div>
    <div class="connection"><span id="syncTime"></span> · <span id="saveState" role="status"></span></div></div>
    <div class="subtitle">${esc(meta(account)[1])}</div>
    <nav>${tabs.map((t,i)=>btn('tab',I(icons[i])+t,i===tab?'active':'',i)).join('')}</nav>
  </div></header><main class="wrap"><div class="warning" id="rescue" hidden>当前修改还未保存，请先下载备份。${btn('backup','下载工作台备份')}${btn('retry','重试保存')}</div><div id="page"></div></main>`;
  updateState();renderPage();
  const nav=$('nav'),active=$('nav .active');nav.scrollLeft=active.offsetLeft-nav.offsetLeft-16;
}
function renderPage(){
  $('#page').innerHTML=[radar,benchmarks,topics,calendar,editor,reviews][tab]();
  updateState();
}
const heading=(s,actions='')=>'<div class="row heading"><h1>'+s+'</h1><div class="actions">'+actions+'</div></div>';
const add=(list,label)=>btn('new',I('add')+label,'primary',list);
function filters(items){
  return '<div class="filters">'+['全部',...items].map((x,i)=>btn('filter',x,filter===(i?x:'')?'active':'',i?x:'')).join('')+'</div>';
}
function radar(){
  return heading(I('spark')+'今日精选 <em>前三篇</em>',add('radar','添一条情报'))+
  '<div class="bar">'+filters(H.platforms)+'<label class="search">'+I('search')+'<input type="search" id="query" placeholder="搜索标题、痛点…" aria-label="搜索情报" value="'+esc(query)+'"></label></div><div id="results">'+radarResults()+'</div>';
}
function radarResults(){
  const all=space().radar.slice().sort((a,b)=>b.date.localeCompare(a.date));
  const top=all.filter(x=>x.featured).slice(0,3);
  const matches=x=>(!filter||x.platform===filter)&&Object.values(x).join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const recent=new Date();recent.setDate(recent.getDate()-29);
  const rest=all.filter(x=>!top.includes(x)&&matches(x)),featured=top.filter(matches);
  const cards=list=>'<div class="grid">'+list.map(x=>radarCard(x,top.indexOf(x))).join('')+'</div>';
  const fresh=rest.filter(x=>x.date>=H.date(recent)),older=rest.filter(x=>!fresh.includes(x));
  return (featured.length?cards(featured):empty('没有匹配的精选情报。给喜欢的情报点亮星标吧。'))+
    (fresh.length?'<h2 class="section">近 30 天的其他情报</h2>'+cards(fresh):'')+
    (older.length?'<details><summary>更早的情报（'+older.length+'）</summary>'+cards(older)+'</details>':'');
}
function radarCard(x,i){
  return `<article class="card story art${i}">
    ${i>=0?'<div class="cover"><div><div class="number">0'+(i+1)+'</div>'+tag(x.platform)+'</div>'+H.art(i)+'</div>':''}
    <div class="inside"><div class="row meta">${i<0?tag(x.platform):''}<small>${esc(x.date)} ${x.demo?'· 演示':''}</small><b>${esc(x.heat)}</b></div>
    <h2>${esc(x.title)}</h2><p>${esc(x.summary)}</p>
    ${textBlock('评论区都在问',x.pain,'pain')}${textBlock('真人露脸怎么拍',x.angle,'angle')}
    ${textBlock('待深挖 · 留给助手',x.message,'pain')}
    <div class="bottom"><div class="actions">${btn('collect',I('star')+(space().topics.some(t=>t.radarId===x.id)?'已收入候选池':'收入候选池'),'tint',x.id)}${btn('message',x.message?'修改留言':'留话给助手','',x.id)}</div>
    <div class="actions foot">${link(x)}${btn('feature',x.featured?'★ 取消精选':'☆ 设为精选','light',x.id)}${edit('radar',x)}</div></div></div></article>`;
}
function benchmarkBadge(x){
  const n=H.ratio(x.likes,x.median);
  return tag(H.times(n)+(n>=50?' 超级爆款':n>=10?' 黑马':''),n>=10?'hot':'');
}
function benchmarks(){
  const list=sub?'breakdowns':'benchmarks';
  const items=space()[list].slice();
  if(!sub)items.sort((a,b)=>(H.ratio(b.likes,b.median)||0)-(H.ratio(a.likes,a.median)||0));
  return heading('对标追踪与爆款拆解',add(list,sub?'新建拆解卡':'添加对标笔记'))+
    '<div class="switch">'+['对标黑马与爆款倍数','视频深度拆解卡片库'].map((x,i)=>btn('sub',x,sub===i?'active':'',i)).join('')+'</div>'+
    '<div class="notice">'+(sub?'💡 对标视频由小助手提取图文卡片上云后，本地临时原视频自动删除不留痕。此处只记录图文，临时素材可用收工脚本清理。':'按爆款倍数从高到低排列 · 单篇点赞数 ÷ 平时点赞中位数')+'</div>'+
    (items.length?'<div class="grid wide">'+items.map(x=>`<article class="card pad">
    <div class="row">${sub?tag('视频拆解'):benchmarkBadge(x)}${demo(x)}</div>
    <h2>${sub?btn('detail',esc(x.title)+I('arrow'),'titlebtn',x.id):esc(x.title)}</h2>
    ${sub?textBlock('前 3 秒',x.hook)+textBlock('表现亮点',x.energy,'pain'):'<p>'+esc(x.name)+' · '+esc(x.fans)+' 粉丝</p>'+textBlock('单篇 '+esc(x.likes)+' 赞 · 平时中位数 '+esc(x.median)+' 赞',x.highlight,'pain')}
    <div class="actions bottom">${sub?btn('detail','展开完整拆解','tint',x.id):btn('break','去拆解这条','tint',x.id)}${link(x)}${edit(list,x)}</div></article>`).join('')+'</div>':empty('还没有记录，先加一条喜欢的作品吧。'));
}
function detail(id){
  const x=lookup('breakdowns',id);
  dialog('视频深度拆解','<h2>'+esc(x.title)+'</h2>'+Object.entries(sections).map(([k,s],i)=>textBlock((i+1)+' · '+s,x[k]||'待补充',i%2?'pain':'')).join('')+
    '<div class="actions">'+(link(x)||'原视频链接待补充')+edit('breakdowns',x)+'</div><hr>'+btn('skeleton',I('mic')+'拿这篇当骨架去写口播稿','primary',id));
}
function sliders(x){
  return keys.map((k,i)=>'<label class="slider">'+dims[i]+'<input type="range" min="1" max="10" name="'+k+'" value="'+Number(x[k]||5)+'"><output>'+Number(x[k]||5)+'</output></label>').join('');
}
function topics(){
  const list=space().topics.filter(x=>!filter||!!x.date===(filter==='已排期')).sort(H.rank);
  return heading('候选选题池',add('topics','添加选题'))+
  '<div class="notice">省力好拍度 <b>40%</b> ＋ 爆款痛点验证 <b>35%</b> ＋ 个人风格贴合度 <b>25%</b></div>'+
  filters(['未排期','已排期'])+(list.length?'<div class="grid topics">'+list.map(x=>`<article class="card pad" data-topic="${esc(x.id)}">
  <div class="row">${score(x)}${status(x)}</div><h2>${esc(x.title)}</h2>
  <p>${esc(x.idea)}</p><small>来源 · ${esc(x.source||'自己想到的')} ${x.demo?'· 演示':''}</small>
  ${textBlock('评估短评',x.comment,'pain')}<div class="bottom"><div class="sliders">${sliders(x)}</div>
  <div class="actions">${btn('schedule',I('cal')+(x.date?esc(x.date.slice(5)):'排入日历'),'tint',x.id)}${btn('write','写口播稿','',x.id)}${edit('topics',x)}</div></div></article>`).join('')+'</div>':empty('这里还没有选题，可以从情报雷达收入一条。'));
}
const stats=rows=>'<div class="stats">'+rows.map(([k,v])=>'<div class="card"><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>';
function calendar(){
  const [y,m]=month.split('-').map(Number);
  const items=space().topics.filter(x=>x.date?.startsWith(month));
  const waiting=space().topics.filter(x=>!x.date).sort(H.rank);
  const count=(...states)=>items.filter(x=>states.includes(x.status)).length;
  const start=(new Date(y,m-1,1).getDay()+6)%7,days=new Date(y,m,0).getDate();
  let cells='';
  for(let i=1-start;i<=Math.ceil((start+days)/7)*7-start;i++){
    const d=H.date(new Date(y,m-1,i));
    cells+=i<1||i>days?'<div class="day dim"></div>':'<div class="day '+(d===today()?'today':'')+'" data-date="'+d+'"><b>'+i+'</b>'+
      items.filter(x=>x.date===d).map(x=>btn('schedule',status(x)+'<span>'+esc(x.title)+'</span>','event',x.id,' draggable="true" title="'+esc(x.title)+'"')).join('')+'</div>';
  }
  return heading(y+' 年 '+m+' 月',btn('month','‹ 上个月','','-1')+btn('month','今天','','0')+btn('month','下个月 ›','','1'))+
    stats([['本月已发布',count('已发布')],['制作中',count('制作中')],['待拍摄 / 待发布',count('待写','待发布')],['暂时放弃',count('放弃')]])+
    '<div class="notice">📌 按发布日期安排创作进度</div>'+
    '<div class="columns"><div class="card calendar"><div class="days">'+[...'一二三四五六日'].map(d=>'<small>周'+d+'</small>').join('')+cells+'</div></div>'+
    '<aside><h2>高分待排期 <small>'+waiting.length+' 篇</small></h2><small>选日期排入，或拖到左侧日历</small>'+
    waiting.map(x=>'<div class="card queue" draggable="true" data-drag="'+esc(x.id)+'">'+score(x)+'<h3>'+esc(x.title)+'</h3><div class="actions"><input aria-label="排期日期" type="date" value="'+(month===monthNow()?today():month+'-01')+'">'+btn('queue','排入','primary',x.id)+'</div></div>').join('')+(waiting.length?'':empty('都安排好啦。'))+'</aside></div>';
}
function schedule(id){
  const t=lookup('topics',id);
  dialog(t.date?'调整排期':'排入日历','<h3>'+esc(t.title)+'</h3>'+field('date','发布日期',t.date||today(),'date','required')+
    field('status','制作状态',t.status||'待写',H.statuses)+'<div class="actions">'+btn('write','去创作间写稿','tint',id)+(t.date?btn('unschedule','移回候选池','',id):'')+'</div>',v=>{
      Object.assign(t,v,{demo:false});month=t.date.slice(0,7);done('已排入 '+t.date);
    },'保存排期');
}
function plan(id,date){
  const x=lookup('topics',id);
  if(!x||!date)return toast('请先选好日期。');
  x.date=date;x.demo=false;month=date.slice(0,7);done('已排入 '+date);
}
let dragging='';
root.addEventListener('dragstart',e=>{
  const el=e.target.closest('[draggable=true]');
  if(el){dragging=el.dataset.drag||el.dataset.id;e.dataTransfer.setData('text/plain',dragging);}
});
root.addEventListener('dragover',e=>{
  const target=e.target.closest('[data-date]');
  if(dragging&&target){e.preventDefault();target.classList.add('over');}
});
root.addEventListener('dragleave',e=>e.target.closest('[data-date]')?.classList.remove('over'));
root.addEventListener('dragend',()=>{dragging='';document.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));});
root.addEventListener('drop',e=>{
  const d=e.target.closest('[data-date]')?.dataset.date;
  if(d&&dragging){e.preventDefault();plan(dragging,d);dragging='';}
});
function editor(){
  const t=current(),s=t?.script||{};
  const ref=lookup('breakdowns',s.ref);
  const segments=s.segments||[];
  return heading('真人口播创作间',add('draft','直接新建一篇稿子'))+
    '<div class="studio"><aside class="library">'+space().topics.map(x=>btn('write','<div>'+status(x)+' <small>'+esc(x.date)+'</small></div>'+esc(x.title),t===x?'active':'',x.id)).join('')+'</aside>'+
    (!t?empty('新建一篇稿子，写下你想说的第一句话。'):`<div class="card pad" id="editor">
      <div class="row"><h2>${esc(t.title)}</h2><div class="actions">${btn('edit','改选题','light',t.id,attr('list','topics'))}${btn('clearScript','清空稿件','light danger',t.id)}</div></div>
      <div class="actions sticky">${btn('prompter',I('mic')+'开启手机全屏提词器','primary')}${btn('copyScript','复制整篇文稿')}<small id="draftState"></small></div>
      ${field('ref','关联拆解参考',s.ref||'',[['','暂不关联'],...space().breakdowns.map(x=>[x.id,x.title])])}
      ${ref?'<details open><summary>展开或收起参考</summary>'+textBlock('前 3 秒',ref.hook)+textBlock('情绪节奏',ref.energy)+'</details>':''}
      <h3>一 · 3:4 竖版封面与标题</h3>
      ${field('composition','封面画面构图建议',s.composition,'area')}${field('big','封面两行醒目大字',s.big,'area')}
      ${[0,1,2].map(i=>field('title'+i,'备选标题 '+(i+1),s.titles?.[i])).join('')}${field('tags','底部话题标签',s.tags)}
      <h3>二 · 黄金前 3 秒</h3>${field('action','神态与动作',s.action)}${field('first','开口第一句',s.first,'area')}
      <div class="row"><h3>三 · 口播正文</h3>${btn('plain',plain?'分段编辑':'纯文本编辑')}</div>
      ${plain?field('plain','空一行换段，按顺序沿用镜头标签',segments.map(p=>p.line).join('\n\n'),'area','class="long"'):segments.map((p,i)=>'<div class="segment">'+field('shot'+i,'镜头 '+(i+1),p.shot,H.shots)+field('line'+i,'口语台词',p.line,'area')+btn('removeSegment','删除本段','light danger',i)+'</div>').join('')+btn('segment',I('add')+'再加一段','tint')}
    </div>` )+'</div>';
}
function editDraft(el){
  const key=el.name,s=current().script??={};current().demo=false;
  if(!key)return;
  const val=el.value,m=key.match(/^(title|shot|line)(\d+)$/);
  if(m){
    if(m[1]==='title')(s.titles??=[])[m[2]]=val;
    else s.segments[m[2]][m[1]]=val;
  }else if(key==='plain'){
    s.segments=val.split(/\n\s*\n/).map((line,i)=>({line,shot:s.segments?.[i]?.shot||H.shots[0]}));
  }else s[key]=val;
  changed(600);if(key==='ref')renderPage();
}
function prompter(){
  const s=current().script||{};
  if(!s.first&&!s.segments?.some(p=>p.line))return toast('先写一句开场白或一段台词吧。');
  close();modal.className='reader';
  modal.innerHTML=`<div class="scroll"><div class="words">${textBlock(esc(s.action||'开场'),s.first)}
    ${(s.segments||[]).map(p=>textBlock(esc(p.shot),p.line)).join('')}</div></div>
    <div class="readerControls">${btn('font','小字','','-1')}${btn('font','大字','','1')}${btn('play','播放','primary')}
    <label>速度 <input id="speed" type="range" min="5" max="130" value="36"></label>
    ${btn('theme','护眼米底')}${btn('top','回到顶部')}${btn('close','退出提词器')}</div>`;
  modal.showModal();document.documentElement.requestFullscreen?.().catch(()=>{});
}
function play(){
  const b=$('[data-act="play"]'),box=$('.scroll');
  if(frame){cancelAnimationFrame(frame);frame=0;b.textContent='播放';return;}
  b.textContent='暂停';
  let prev=performance.now(),delta=0;
  function step(now){
    delta+=Math.min(100,now-prev)*Number($('#speed').value)/1000;prev=now;
    box.scrollTop+=Math.floor(delta);delta%=1;
    if(box.scrollTop+box.clientHeight>=box.scrollHeight-1){frame=0;b.textContent='播放';return;}
    frame=requestAnimationFrame(step);
  }
  frame=requestAnimationFrame(step);
}
function reviews(){
  const list=space().reviews.slice().sort((a,b)=>b.date.localeCompare(a.date)),m=H.median(list);
  const sum=k=>list.reduce((n,x)=>n+Number(x[k]),0);
  return heading('账号数据复盘',add('reviews','记录新发布视频数据'))+
    stats([['已发布视频数',list.length],['平时点赞中位数',m],['最高自我爆款倍数',H.times(list.length?H.ratio(Math.max(...list.map(x=>x.likes)),m):null)],['累计净涨粉',sum('followers')],['平均完播率',list.length?(sum('finish')/list.length).toFixed(1)+'%':'—']])+
    '<div class="notice">按已录入的作品统计 · 本篇点赞 ÷ 全部作品点赞中位数，达到 2 倍就值得拍续集。中位数为零时暂不计算。</div>'+
    (list.length?'<div class="grid wide">'+list.map(x=>{
      const n=H.ratio(x.likes,m);
      return '<article class="card pad"><div class="row">'+tag(H.times(n)+(n>=2?' 🔥 超常发挥黑马 · 试试拍续集':''),n>=2?'hot':'')+'<small>'+esc(x.date)+'</small></div><h2>'+esc(x.title)+'</h2>'+demo(x)+
      '<div class="metrics">'+Object.entries(metrics).map(([k,v])=>'<div>'+v+'<b>'+esc(x[k])+'</b></div>').join('')+'</div>'+textBlock('一句话复盘',x.note,'pain')+'<div class="actions bottom">'+edit('reviews',x)+'</div></article>';
    }).join('')+'</div>':empty('发出第一篇作品后，回来记下表现。'));
}
const metrics={views:'观看量',click:'封面点击率（%）',finish:'完播率（%）',likes:'点赞数',saves:'收藏数',comments:'评论数',followers:'本篇净涨粉'};
function newTopic(title,extra={}){
  return {id:uid(),title,idea:'',comment:'',source:'',fit:5,proof:5,ease:5,status:'待写',date:'',script:{},...extra};
}
function form(list,id='',pre={},inboxId=''){
  const draft=list==='draft';if(draft)list='topics';
  const x=lookup(list,id)||{...pre},numbers=[];
  const f=(k,label,type='text',fallback='',required=false)=>field(k,label,x[k]??fallback,type,required?'required':'');
  const number=(k,label,min=0,rate=false)=>{
    numbers.push(k);
    return field(k,label,x[k]??0,'number','required '+(min===null?'':'min="'+min+'" ')+(rate?'max="100" step="any"':'step="1"'));
  };
  const title=f('title','标题','text','',true),url=f('url','原帖链接（可稍后补充）','url');
  const date=f('date',list==='reviews'?'发布日期':'发现日期','date',today(),true);
  let html='';
  if(list==='radar')html=title+f('platform','来源平台',H.platforms)+date+f('heat','热度表现')+f('summary','大白话核心摘要','area')+f('pain','评论区高频提问与痛点','area')+f('angle','真人露脸切入建议','area')+url+'<label><input type="checkbox" name="featured" '+(x.featured?'checked':'')+'> 精选推荐（按日期展示前三篇）</label>';
  if(list==='benchmarks')html=f('name','博主昵称','text','',true)+number('fans','粉丝量')+field('median','平时点赞中位数',x.median??0,'number','required min="0" step="0.5"')+title+number('likes','这篇的实际点赞数')+url+f('highlight','人设与风格亮点','area');
  if(list==='benchmarks')numbers.push('median');
  if(list==='breakdowns')html=title+Object.entries(sections).map(([k,v])=>f(k,v,'area')).join('')+url;
  if(list==='topics')html=title+(draft?'':f('idea','核心痛点与切入思路','area')+f('source','参考来源')+f('comment','评估短评','area')+'<div class="sliders">'+sliders(x)+score({ease:5,proof:5,fit:5,...x})+'</div>');
  if(list==='reviews'){
    const published=space().topics.filter(t=>t.date&&t.status==='已发布');
    html=f('topicId','关联已发布选题',[['','直接录入'],...published.map(t=>[t.id,t.title])])+date+title+
      '<div class="pairs">'+Object.entries(metrics).map(([k,v])=>number(k,v,k==='followers'?null:0,['click','finish'].includes(k))).join('')+'</div>'+f('note','一句话复盘感悟','area');
  }
  if(list==='pendingInbox')html=f('kind','想收下什么？',['待拆解对标链接','新选题灵感'])+f('text','分享链接或一句话灵感','area','',true);
  dialog((id?'编辑':'新建')+(draft?'口播稿':names[list]),html,v=>{
    if(list==='radar')v.featured=!!v.featured;
    if(list==='topics'&&!draft)numbers.push(...keys);
    for(const k of numbers)v[k]=Number(v[k]);
    if(x.search&&v.url!==x.url)v.search=false;
    const obj=id?x:list==='topics'?newTopic(v.title,pre):{id:uid(),...pre};
    // An edited example is now personal content.
    Object.assign(obj,v,{demo:false});
    if(!id)space()[list].unshift(obj);
    if(inboxId)remove('pendingInbox',inboxId);
    if(draft){selected=obj.id;plain=false;}
    if(list==='pendingInbox'&&!obj.date)obj.date=today();
    if(list==='breakdowns'){sub=1;tab=1;}
    if(inboxId&&list==='topics')tab=2;
    if(!id){filter='';query='';}
    done('已保存到当前账号');
    if(list==='pendingInbox')inbox();
  },draft?'开始写稿':'保存');
}
function remove(list,id){
  const a=space();a[list]=a[list].filter(x=>x.id!==id);
  if(list==='breakdowns')for(const t of a.topics)if(t.script?.ref===id)t.script.ref='';
  if(list==='topics')for(const r of a.reviews)if(r.topicId===id)r.topicId='';
}
function confirmAction(title,msg,action,label='确认删除'){
  dialog(title,'<p>'+esc(msg)+'</p>',action,label);
}
function inbox(){
  dialog('随手塞灵感或链接',field('text','粘贴分享内容，或写一句话','','area','required autofocus')+
    field('kind','想收下什么？','待拆解对标链接',['待拆解对标链接','新选题灵感'])+
    '<details open><summary>待助手处理的收件箱 · '+space().pendingInbox.length+' 条</summary>'+
    space().pendingInbox.map(x=>'<article class="inbox">'+tag(x.kind)+' <small>'+esc(x.date)+'</small><p>'+esc(x.text)+'</p><div class="actions">'+btn('convert','转为候选选题','tint',x.id)+btn('unpack','新建拆解卡','',x.id)+edit('pendingInbox',x)+'</div></article>').join('')+'</details>',v=>{
      space().pendingInbox.unshift({id:uid(),date:today(),...v});done('已放入收件箱');
    },'放入收件箱');
}
function exportPanel(){
  const t=current();
  dialog('导出至腾讯文档','<p>复制后，在腾讯文档的在线表格里选中第一个单元格，直接粘贴即可分列。</p>'+
    Object.keys(H.tables(space())).map(k=>'<div class="row exportline"><b>'+k+'</b><div class="actions">'+btn('copyTable','复制表格','tint',k)+btn('csv','下载表格','',k)+'</div></div>').join('')+
    (t?'<hr><p>当前口播稿 · '+esc(t.title)+'</p>'+btn('markdown','下载口播稿（.md）','primary'):''));
}
function connectionForm(){
  const c=S.config;
  return field('repo','私密仓库名',c.repo,'text','required autocomplete="off"')+
    field('token','云端连接口令',c.token,'password','required autocomplete="off"')+
    '<small>在 <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">GitHub 口令设置</a> 创建，只给这个仓库的内容读写权限。口令保存在本浏览器，请勿在共用设备上保存。</small>'+
    field('pin','本机锁屏密码（可选，4 位数字）',c.pin,'password','maxlength="4" pattern="[0-9]{4}" inputmode="numeric" autocomplete="off"')+
    '<details><summary>生成手机免输配置链接</summary><p>只填写你自己信任的工作台网址。链接含完整口令，请私下传给自己，使用后清除剪贴板。锁屏密码不会随链接发送。</p>'+
    field('site','已部署的工作台网址',c.site||(location.protocol==='https:'?location.href:''),'url','placeholder="https://…"')+
    btn('link','一键生成手机免输配置链接','tint')+'<div id="generated"></div></details>';
}
function settings(){
  dialog('工作台设置','<p>'+modes[S.mode]+' · '+esc(meta(account)[0])+'</p><div class="actions">'+btn('backup','下载双账号备份')+btn('clearDemo','一键清空演示数据','danger')+'</div><hr>'+
    (S.mode==='local'?'<p>电脑由本机助手同步。下方仅用于给手机生成连接链接，电脑无需填写口令。</p>':'')+connectionForm()+
    '<div class="actions">'+(S.mode==='cloud'&&S.config.pin?btn('lock','立即锁屏'):'')+btn('forget','清除本机连接口令','danger')+'</div>'+
    (S.mode==='trial'?'<p>连接后显示私密仓库里的数据。试用内容保留在本浏览器，不会覆盖云端。</p>':''),
    S.mode==='local'?null:connect,'保存并连接');
}
function gate(msg='',locked=false){
  root.innerHTML='<main class="center"><div class="card gate"><span class="logo">'+I('book')+'</span><h1>私人工作台解锁</h1>'+(msg?'<p class="error">'+esc(msg)+'</p>':'')+
    (H.shellOnly?'<p class="notice">此页面仅为加密前端外壳，不包含任何公开数据。请在电脑工作台点击右上角「手机打开」扫码直连，或手动输入云端连接口令解锁。</p>':'')+
    '<form id="gate">'+(locked?field('unlock','输入 4 位锁屏密码','','password','required autofocus inputmode="numeric" maxlength="4"'):connectionForm())+
    '<button type="submit" class="primary">'+(locked?'解锁工作台':'连接私密云端')+'</button></form>'+
    (locked?btn('forget','忘记密码，清除连接后重连','light'):H.shellOnly?'':btn('trial','先在浏览器本地试用','light'))+'</div></main>';
}
async function connect(v){
  if(data)await flush();
  await S.configure(v);S.useTrial(false);location.reload();
}
async function load(){
  try {data=await S.read();render();if(S.memoryOnly)toast('浏览器无法保存连接，下次打开请重新扫码。');}
  catch(e){
    if(S.mode==='cloud')gate(e.message);
    else root.innerHTML='<div class="center"><div class="card pad"><p>'+esc(e.message)+'</p>'+btn('reload','重新打开')+'</div></div>';
  }
}
function values(form){
  const v=Object.fromEntries(new FormData(form));
  for(const k in v)if(typeof v[k]==='string')v[k]=v[k].trim();
  return v;
}
document.addEventListener('submit',async e=>{
  e.preventDefault();
  const v=values(e.target);
  if([...e.target.querySelectorAll('[required]')].some(x=>!x.value.trim()))return toast('请填好必填内容。');
  try{
    if(e.target.id==='gate'){
      if('unlock' in v){if(v.unlock!==S.config.pin)return toast('锁屏密码不对，请再试一次。');await load();}
      else await connect(v);
    }else if(submitHandler) await submitHandler(v);
  }catch(err){toast(err.message);}
});
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='query'){query=el.value;$('#results').innerHTML=radarResults();}
  if(el.closest('#editor'))editDraft(el);
  if(el.closest('.slider')){
    el.nextElementSibling.value=el.value;
    const card=el.closest('[data-topic]'),box=card||el.closest('.sliders');
    const t=card?lookup('topics',card.dataset.topic):{};
    box.querySelectorAll('input[type=range]').forEach(s=>t[s.name]=Number(s.value));
    box.querySelector('.score').textContent='★ '+H.score(t).toFixed(1);
    if(card){t.demo=false;changed(350);}
  }
  if(el.name==='topicId'&&el.value){
    const t=lookup('topics',el.value);
    el.form.elements.title.value=t.title;el.form.elements.date.value=t.date;
  }
});
document.addEventListener('change',e=>{
  if(e.target.closest('[data-topic] .slider'))renderPage();
});
function mobileDialog(url){
  dialog('📱 手机扫码随时打开工作台',
    '<p>请用手机系统相机或浏览器扫一扫。确认网址为 <b>https://dengxu-max.github.io/hub/</b>。</p>'+
    H.qr(url)+
    '<p class="error"><b>二维码和链接含完整 GitHub 登录口令，权限可能涉及其他仓库。请勿截图、转发或发到微信群。</b></p>'+
    '<p>扫开后地址栏会自动清除口令。请收藏清理后的网址，以后用同一浏览器从收藏夹打开。可在手机右上角设置 4 位锁屏密码。</p>'+
    '<div class="dialog-actions">'+btn('settings','设置')+btn('copyMobile','复制手机专属直连链接','primary')+'</div>',
    null,'','mobile-dialog');
  mobileUrl=url;
}
async function sync(mobile=false){
  if(mobile&&S.mode!=='local')return;
  if(S.mode==='trial')return settings();
  if(busy)return;
  busy=true;root.inert=true;updateState();
  try {
    try{await flush();data=await S.sync();}
    catch(e){
      if(!mobile)throw e;
      return dialog('请先完成云端同步','<p>'+esc(e.message)+'</p><p>保存并同步成功后，再点击「手机打开」。</p>'+
        '<div class="dialog-actions">'+btn('close','返回工作台','primary')+'</div>');
    }
    render();
    if(!mobile)return toast('已同步最新数据');
    try{mobileDialog(S.link(await S.mobileLink()));}
    catch(e){
      dialog('已同步，暂时无法生成二维码','<p>'+esc(e.message)+'</p><div class="dialog-actions">'+
        btn('close','关闭')+btn('settings','打开设置','primary')+'</div>');
    }
  }finally{busy=false;root.inert=false;updateState();}
}
async function act(b){
  const {act,id,list}=b.dataset;
  const a=data&&space();
  switch(act){
    case 'close':return close();
    case 'reload':return location.reload();
    case 'trial':if(H.shellOnly)return;S.useTrial(true);return location.reload();
    case 'forget':if(data)await flush();await S.forget();return location.reload();
    case 'lock':await flush();return location.reload();
    case 'link':{
      const scope=b.closest('form')||modal;
      const v=Object.fromEntries(['repo','token','site','pin'].map(k=>[k,scope.querySelector('[name="'+k+'"]').value.trim()]));
      const url=S.link(v);
      $('#generated').innerHTML=H.qr(url)+field('share','仅供自己使用，打开后地址栏会自动清除配置',url,'area','readonly')+btn('copyLink','复制免输链接');
      return;
    }
    case 'copyLink':await H.copy($('[name=share]').value);return toast('已复制，请私下传到自己的手机。');
    case 'backup':return H.download('双账号工作台备份-'+today()+'.json',JSON.stringify(data,null,2));
    case 'retry':await flush();return toast('修改已保存');
    case 'clearDemo':return confirmAction('清空两个账号的演示数据？','只删除仍标为演示的记录。自己新建、编辑过的内容会保留。',()=>{
      const prev=account;
      for(account of Object.keys(H.accounts))for(const list of Object.keys(H.empty()))for(const x of space()[list])if(x.demo)remove(list,x.id);
      account=prev;selected='';done('已清空演示数据');
    },'确认清空');
    case 'settings':return settings();
    case 'sync':return sync();
    case 'mobile':return sync(true);
    case 'copyMobile':
      if(!mobileUrl)return;
      await H.copy(mobileUrl);return toast('已复制，使用后请清除剪贴板。');
    case 'inbox':return inbox();
    case 'export':return exportPanel();
    case 'copyTable':await H.copy(H.format(H.tables(a)[id]));return toast('表格已复制，可以直接粘贴了。');
    case 'csv':return H.download(id+'.csv',H.format(H.tables(a)[id],true));
    case 'markdown':return H.download('口播稿-'+today()+'.md',H.manuscript(current()));
    case 'copyScript':await H.copy(H.manuscript(current()));return toast('整篇文稿已复制');
    case 'account':account=id;S.put('account',id);selected='';month=monthNow();return navigate(tab);
    case 'tab':return navigate(Number(id));
    case 'sub':sub=Number(id);return renderPage();
    case 'filter':filter=id;return renderPage();
    case 'new':return form(id);
    case 'edit':return form(list,id);
    case 'delete':return confirmAction('删除这条'+names[list]+'？',list==='topics'?'关联排期和口播稿也会一起删除，复盘记录会保留。':'删除后无法撤销。',()=>{
      remove(list,id);done('已删除');
    });
    case 'convert':{
      const x=lookup('pendingInbox',id);
      a.topics.unshift(newTopic(x.text,{source:'随手灵感',idea:x.text}));
      remove('pendingInbox',id);changed();navigate(2);return toast('已转为候选选题');
    }
    case 'unpack':{
      const x=lookup('pendingInbox',id),url=x.text.match(/https?:\/\/[^\s，。]+/)?.[0]||'';
      return form('breakdowns','',{title:x.text.replace(url,'').trim()||'待拆解的作品',url},id);
    }
    case 'collect':{
      if(a.topics.some(t=>t.radarId===id))return navigate(2);
      const x=lookup('radar',id);
      a.topics.unshift(newTopic(x.title,{idea:[x.pain,x.angle].filter(Boolean).join('\n'),source:x.platform,radarId:id}));
      return done('已收入候选池，可去调整评分。');
    }
    case 'feature':{
      const x=lookup('radar',id);x.featured=!x.featured;x.demo=false;
      return done(x.featured?'已设为精选，按发现日期展示前三篇':'已取消精选');
    }
    case 'message':{
      const x=lookup('radar',id);
      return dialog('留话给助手深挖',field('message','想追问什么？清空后保存可取消待深挖标记。',x.message,'area'),v=>{
        x.message=v.message;x.demo=false;done(x.message?'已标记为待深挖':'已取消待深挖');
      });
    }
    case 'break':{
      const x=lookup('benchmarks',id),old=a.breakdowns.find(t=>t.benchmarkId===id);
      if(old)return detail(old.id);
      return form('breakdowns','',{benchmarkId:id,title:x.title,url:x.url,energy:x.highlight,search:x.search});
    }
    case 'detail':return detail(id);
    case 'skeleton':{
      const x=lookup('breakdowns',id);
      let t=a.topics.find(t=>t.script?.ref===id);
      if(!t){
        t=newTopic(x.title,{idea:x.questions,source:'对标拆解',script:{ref:id,composition:x.cover,segments:[{shot:H.shots[0],line:''}]}});
        a.topics.unshift(t);changed();
      }
      selected=t.id;return navigate(4);
    }
    case 'schedule':return schedule(id);
    case 'queue':return plan(id,b.previousElementSibling.value);
    case 'unschedule':Object.assign(lookup('topics',id),{date:'',status:'待写',demo:false});return done('稿件已保留，选题已移回候选池。');
    case 'month':{
      const [y,m]=month.split('-').map(Number);
      month=Number(id)?H.date(new Date(y,m-1+Number(id),1)).slice(0,7):monthNow();return renderPage();
    }
    case 'write':selected=id;return navigate(4);
    case 'clearScript':return confirmAction('清空这篇稿件？','选题和排期会保留，封面、台词和关联参考会清空。',()=>{
      current().script={};current().demo=false;done('已清空稿件');
    },'确认清空');
    case 'plain':plain=!plain;return renderPage();
    case 'segment':case 'removeSegment':{
      const t=current();t.demo=false;
      const segments=((t.script??={}).segments??=[]);
      if(act==='segment')segments.push({shot:H.shots[0],line:''});else segments.splice(Number(id),1);
      changed();renderPage();
      if(act==='segment')$('#editor [name="line'+(segments.length-1)+'"]').focus();
      return;
    }
    case 'prompter':return prompter();
    case 'play':return play();
    case 'theme':b.textContent=modal.classList.toggle('warm')?'深色黑底':'护眼米底';return;
    case 'top':$('.scroll').scrollTop=0;return;
    case 'font':{
      const w=$('.words');w.style.fontSize=Math.min(100,Math.max(22,parseFloat(getComputedStyle(w).fontSize)+Number(id)*4))+'px';return;
    }
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(b)act(b).catch(err=>toast(err.message));
});
return (async()=>{
  await S.detect();
  if(S.linkError)return gate(S.linkError,!!S.config.pin);
  if(S.mode==='cloud'&&!S.config.token)return gate();
  if(S.mode==='cloud'&&S.config.pin)return gate('',true);
  await load();
})().catch(e=>gate(e.message));
})();
