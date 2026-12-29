'use strict';
(async () => {
  const H=window.Hub, S=H.storage, {escape:e,rich,names,fields,filled}=H;
  const $=s=>document.querySelector(s);
  const root=$('#root'), modal=$('#modal');
  const modules=['灵感与语料','对标与雷达','计划与创作','数据与变现'];
  const groups=[['notes'],['benchmarks','breakdowns','radar'],['plans'],['reviews','kits','deals']];
  const views=['清单视图','月历视图'];
  let data, key='notes', writer='', drawer=false, month=H.date().slice(0,7), view=0;
  let query='', tag='', kind='', noteType='灵感', draft='', paid=false, recent=true, byRatio=false, status='';
  let editing, mobileUrl='', toastTimer, saveTimer, pending, dirty=false, failed=false, busy=false;
  const tab=()=>groups.findIndex(g=>g.includes(key));
  const find=(k,id)=>data[k].find(x=>x.id===id);
  const now=()=>new Date().toISOString();
  const btn=(act,label,id='',cls='',list=key)=>`<button type="button" class="${cls}" data-act="${act}" data-list="${list}" data-id="${e(id)}">${e(label)}</button>`;
  const empty=msg=>`<p class="empty">${msg||'还没有记录，点击「新增」写下第一条吧。'}</p>`;
  const hasText=value=>!!String(value??'').trim();
  const meta=(...parts)=>{
    const text=parts.filter(hasText).map(e).join('　·　');
    return text?'<div class="meta">'+text+'</div>':'';
  };
  const row=(left,right,cls='')=>`<div class="row ${cls}">${left}<div class="actions">${right}</div></div>`;
  const select=(name,options,value,attrs='')=>`<select name="${name}" ${attrs}>${options.map(opt=>{
    const [v,label]=Array.isArray(opt)?opt:[opt,opt];
    return `<option value="${e(v)}" ${value===v?'selected':''}>${e(label)}</option>`;
  }).join('')}</select>`;
  const tabs=(act,items,current,cls='')=>`<div class="tabs ${cls}">${items.map(([value,label])=>btn(act,label,value,value===current?'active':'')).join('')}</div>`;
  const search=()=>`<label class="search">${H.searchIcon}<input type="search" id="search" value="${e(query)}" placeholder="搜索${key==='notes'?'正文或标签':''}" aria-label="搜索"></label>`;
  const match=x=>{
    if(!query)return true;
    const values=key==='notes'?[x.text]:[...fields[key].map(([name])=>x[name]),find('benchmarks',x.benchmarkId)?.name];
    return values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  };
  function toast(message){
    const el=modal.open&&$('#dialogStatus')||$('#toast');
    el.textContent=message;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>el.textContent='',3600);
  }
  function popup(title,html){
    modal.className='';
    modal.removeAttribute('aria-label');
    modal.innerHTML=row(`<h2 id="dialog-title">${e(title)}</h2>`,btn('close','关闭'),'dialogHead')+html+'<div id="dialogStatus" role="status"></div>';
    modal.setAttribute('aria-labelledby','dialog-title');
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  function close(){
    stopPrompt();
    mobileUrl='';
    modal.close();
    modal.innerHTML='';
  }
  modal.addEventListener('cancel',ev=>{ev.preventDefault();close();});
  function saveState(){
    const state=failed?'保存失败':dirty||pending?'保存中…':'已自动保存';
    if($('#saved'))$('#saved').textContent=state;
    if($('#sync')){
      $('#sync').textContent=busy?'同步中…':failed?'重试保存':'同步';
      $('#sync').title=state+(S.time?' · 最近同步 '+new Date(S.time).toLocaleString():'');
      $('#sync').classList.toggle('saving',!!(dirty||pending));
    }
  }
  // 串行提交快照，等上一次返回新版 ETag / SHA 后再发下一次。
  async function flush(){
    clearTimeout(saveTimer);
    if(pending)return pending;
    if(!dirty)return true;
    failed=false;
    pending=(async()=>{
      while(dirty){
        dirty=false;
        await S.save(structuredClone(data));
      }
      return true;
    })().catch(err=>{dirty=failed=true;toast(err.message);return false;}).finally(()=>{pending=null;saveState();});
    saveState();
    return pending;
  }
  function changed(delay=0){
    dirty=true;
    clearTimeout(saveTimer);
    if(delay)saveTimer=setTimeout(flush,delay);
    else flush();
    saveState();
  }
  addEventListener('beforeunload',ev=>{
    if(dirty||pending||draft.trim()){ev.preventDefault();ev.returnValue='';}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&!failed)flush();});
  function grow(el){
    if(!el)return;
    el.style.height='auto';
    el.style.height=el.scrollHeight+2+'px';
  }
  addEventListener('resize',()=>{grow($('#compose'));grow($('#body'));});
  // 一级栏目和筛选状态留在原处，详情只保存路径与进入前的滚动位置。
  const trail=[];
  let owner='',sample='',onlyTranscript=false;
  function openDetail(k,id){
    if(!find(k,id))return;
    trail.push({k,id,y:window.scrollY||0});
    render();scrollTo(0,0);
    $('[data-act=return]')?.focus({preventScroll:true});
  }
  function returnDetail(){
    const {k,id,y}=trail.pop();
    render();scrollTo(0,y);
    const source=[...document.querySelectorAll('[data-act=detail]')].find(el=>el.dataset.list===k&&el.dataset.id===id);
    source?.focus({preventScroll:true});
  }
  function navigate(next){
    trail.length=0;owner=sample='';onlyTranscript=false;
    key=next; writer=''; drawer=false; query=tag=kind=status=''; paid=false;
    render();scrollTo(0,0);
  }
  function render(){
    // 同步或删除后跳过路径里已不存在的记录。
    for(let i=trail.length-1;i>=0;i--)if(!find(trail[i].k,trail[i].id))trail.splice(i,1);
    const current=trail.at(-1);
    const content=current?detail(current):writer?paper(find('plans',writer)):key==='notes'?notes():key==='plans'?plans():library();
    const mainClass=current?'recordPage':key==='notes'?'stream'+(kind==='topics'?' topicStream':''):key==='plans'?'':'directory';
    const navigation=modules.map((label,i)=>btn('tab',label,i,i===tab()?'active':'')).join('');
    const menu=btn('mobile','手机扫码打开')+btn('export','复制到腾讯文档')+btn('markdown','导出 Markdown (.md)')+btn('settings','备份与连接设置');
    root.innerHTML=`<header><strong>工作台</strong><nav>${navigation}</nav>
      <div class="tools">${btn('specs','账号规范')}<button id="sync" data-act="sync">同步</button>
      <details id="more"><summary>更多</summary><div class="menu">${menu}</div></details></div></header>
      <main class="${mainClass}">${content}</main>`;
    if($('#list'))refresh();
    if(current){
      for(const link of document.querySelectorAll('.record .prose a,.angle .prose a')){
        if(link.textContent.length<=48)continue;
        link.title=link.textContent;
        link.textContent='打开 '+link.hostname+' ↗';
        link.className='linkChip';
      }
    }
    grow($('#compose'));grow($('#body'));
    for(const active of document.querySelectorAll('nav .active,.tabs .active')){
      const bar=active.parentElement;
      if(bar.scrollWidth>bar.clientWidth)bar.scrollLeft=active.offsetLeft-bar.offsetLeft-12;
    }
    saveState();
  }
  function notes(){
    const counts=[['','全部 '+(data.notes.length+data.topics.length)],['灵感','灵感便签 '+data.notes.filter(x=>x.type==='灵感').length],
      ['topics','我的话题拆解 '+data.topics.length],['语料','好词与语料 '+data.notes.filter(x=>x.type==='语料').length]];
    const all=[...new Set([...(kind==='topics'?[]:data.notes.filter(x=>!kind||x.type===kind).flatMap(x=>H.tags(x.text))),
      ...(!kind||kind==='topics'?data.topics.flatMap(H.topicTags):[])])];
    const create=kind==='topics'?btn('new','＋ 新建话题','','primary','topics'):'';
    if(!all.includes(tag))tag='';
    return `<section class="card composer">
      <textarea id="compose" rows="${kind==='topics'?1:3}" aria-label="随手记录" placeholder="随手记下灵感、和 AI 聊出的想法、或好词金句…（输入 #标签 自由归类）">
${e(draft)}</textarea>
      ${row(tabs('type',[['灵感','灵感便签'],['语料','好词与开头语料']],noteType,'pills'),'<small>Ctrl+Enter</small>'+btn('record','记下','','primary'))}
      </section>${row(tabs('kind',counts,kind),search()+create,'filters')}
      ${all.length?tabs('tag',['',...all].map(t=>[t,t||'全部']),tag,'tags'):''}<section id="list"></section>`;
  }
  const editButtons=(k,x)=>btn('edit','编辑',x.id,'',k)+btn('delete','删除',x.id,'',k);
  function noteList(){
    const topics=data.topics.filter(x=>(!tag||H.topicTags(x).includes(tag))&&(!query||
      [x.title,x.pain,x.material,x.source,...H.topicTags(x),...x.angles.flatMap(a=>fields.angles.map(([k])=>a[k]))]
        .join(' ').toLowerCase().includes(query.trim().toLowerCase())));
    if(kind==='topics')return topics.length?directory('topics',topics):empty(data.topics.length?'没有符合筛选条件的话题。':'点「＋ 新建话题」，再试试不同说法。');
    const list=data.notes.filter(x=>(!kind||x.type===kind)&&(!tag||H.tags(x.text).includes(tag))&&match(x));
    const topicSet=new Set(topics);
    if(!kind)list.push(...topics);
    list.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.created||b.date||'').localeCompare(String(a.created||a.date||'')));
    return list.map(x=>compact(topicSet.has(x)?'topics':'notes',x)).join('')||
      empty(data.notes.length||data.topics.length?'没有符合筛选条件的记录。':'还没有记录，在上方写下第一条灵感吧。');
  }
  function addNote(text,type){
    data.notes.unshift({id:crypto.randomUUID(),text,type,date:H.date(),created:now(),tags:H.tags(text)});
    changed();
  }
  function record(){
    const text=draft.trim();
    if(!text)return toast('先写点内容吧。');
    addNote(text,noteType);
    draft=kind=query=tag='';
    render();$('#compose').focus();
  }
  function library(){
    const nav=tabs('sub',groups[tab()].map(k=>[k,names[k]]),key);
    let extras='';
    if(key==='breakdowns'){
      const transcriptTotal=data.breakdowns.filter(x=>hasText(x.transcript)).length;
      extras=tabs('sample',[['','全部类型'],...H.sampleTypes.map(t=>[t,t])],sample,'pills samples')+ownerFilters()+
        btn('sort',byRatio?'按时间排序':'按倍数排序')+
        btn('onlyTranscript','只看有逐字稿 ('+transcriptTotal+')','',onlyTranscript?'active':'outline');
    }
    if(key==='radar')extras=`<label><input id="recent" type="checkbox" ${recent?'checked':''}>近 30 天</label>
      <label><input id="paid" type="checkbox" ${paid?'checked':''}>只看有付费需求信号</label>`;
    if(key==='reviews'){
      const list=data.reviews;
      extras=meta('已复盘 '+list.length+' 篇','平时点赞中位数 '+H.median(list),'累计涨粉 '+list.reduce((n,x)=>n+(+x.followers||0),0));
    }
    if(key==='deals'){
      const t=H.totals(data.deals);
      extras=meta('已回款 ¥'+t.paid,'待回款 ¥'+t.due,'进行中 '+t.active+' 单');
    }
    const total=data.watchwords.length;
    const watch=btn('watch','监测词'+(total?' ('+total+')':''),'','outline');
    return row(nav,(tab()===1?search()+watch:'')+btn('new','＋ 新增','','primary'),'filters')+
      (extras?`<div class="extras">${extras}</div>`:'')+'<section id="list"></section>';
  }
  const fastStatus=(k,x)=>select('status',k==='plans'?H.statuses:H.stages,x.status,`aria-label="快速改状态" data-fast="${k}" data-id="${e(x.id)}"`);
  function fact(label,value){
    return hasText(value)?`<div class="fact"><span>${e(label)}</span><div class="prose">${rich(value)}</div></div>`:'';
  }
  function highlight(cls,label,value){
    const content=fact(label,value);
    return content?`<div class="${cls}">${content}</div>`:'';
  }
  function facts(k,x,skip=[]){
    return fields[k].slice(1).map(([field,label,type])=>{
      if(skip.includes(field)||!filled(x[field]))return '';
      const value=type==='check'?(x[field]?'有':'无'):x[field];
      return fact(label,value);
    }).join('');
  }
  const join=(...items)=>items.filter(hasText).join(' · ');
  const preview=(...items)=>String(items.find(v=>String(v??'').trim())??'').trim().split(/[\r\n]/,1)[0].trim();
  const learning=x=>String(x.highlight??'').replace(/https?:\/\/[^\s，。！？；、）】]+/gi,'')
    .split(/[\r\n。！？]/).map(s=>s.trim()).find(Boolean)||'';
  const fans=x=>join(filled(x.fans)?x.fans+'粉':'',filled(x.average)?'中位赞 '+x.average:'');
  const score=(n,suffix)=>n==null?'':n.toFixed(1)+suffix;
  function original(value,label='原帖 ↗'){
    const url=String(value??'').trim();
    if(!/^https?:\/\//i.test(url))return '';
    try{new URL(url);}catch{return '';}
    return `<a class="linkChip" href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}</a>`;
  }
  function noteParts(text){
    const [first,...lines]=String(text??'').trim().split(/\r\n?|\n/);
    const split=first.search(/[｜|]/);
    const headline=first.slice(split+1).trim();
    const title=split<0
      ?headline.replace(/https?:\/\/\S+|#[\p{L}\p{N}\p{M}_-]+/gu,s=>s.startsWith('#')?'':s).trim()
      :headline.replace(/^(?:#[\p{L}\p{N}\p{M}_-]+\s*)+|(?:\s*#[\p{L}\p{N}\p{M}_-]+)+$/gu,'').trim();
    return {title:title||headline||first,first,prefix:split<0?'':first.slice(0,split).trim(),body:lines.join('\n').trim()};
  }
  const sampleType=x=>x.sampleType||H.sampleTypes[0];
  const takeaway=x=>preview(x.takeaway)||preview(x.hook).match(/^[^。！？!?]+[。！？!?]?/u)?.[0]||preview(x.cover,x.rhythm,x.questions);
  const engagement=x=>H.saveRatio(x)?'藏赞比 '+H.saveRatio(x):'';
  const stats=x=>join(filled(x.likes)?x.likes+' 赞':'',filled(x.saves)?(x.savesApprox?'约':'')+x.saves+' 藏':'',filled(x.commentsCount)?x.commentsCount+' 评':'');
  function compact(k,x,context){
    let title=x.title,summary='',badges=[],quick='';
    switch(k){
      case 'benchmarks':
        title=x.name;
        badges=[fans(x),'已拆 '+(context.get(x.id)||0)+' 篇'];
        summary=join(x.platform,learning(x));
        break;
      case 'topics':
        badges=[H.topicTags(x).slice(0,3).join(' '),'已拆 '+x.angles.length+' 个角度'];
        summary=preview(x.pain,x.material);
        break;
      case 'breakdowns':{
        const type=x.brand&&sampleType(x)==='商单植入'?'商单':sampleType(x);
        const multiple=H.multiple(x,data);
        const performance=multiple?score(multiple,'x'):filled(x.likes)?x.likes+' 赞':'';
        badges=[find('benchmarks',x.benchmarkId)?.name,[type,x.brand].filter(hasText).join('·'),join(performance,engagement(x)),hasText(x.transcript)?'含逐字稿':''];
        summary=takeaway(x);
        quick=original(x.url);
        break;
      }
      case 'radar':
        badges=[x.platform,x.paid?'付费线索':'',join(x.heat,x.date)];
        summary=preview(x.pain,x.angle);
        break;
      case 'reviews':
        badges=[x.date,join(filled(x.views)?x.views+' 阅读':'',filled(x.likes)?x.likes+' 赞':''),score(H.ratio(x.likes,context),' 倍')];
        summary=preview(x.note,x.rates);
        break;
      case 'deals':
        title=x.name;
        badges=[x.type,filled(x.amount)?'¥'+x.amount:'',x.date];
        summary=preview(x.remark);
        quick=fastStatus(k,x);
        break;
      case 'kits':
        title=x.name;
        badges=[x.trigger];
        summary=preview(x.message);
        quick=btn('copy','复制',x.id,'',k);
        break;
      case 'notes':{
        const parts=noteParts(x.text);
        title=parts.title;
        summary=parts.body.replace(/\n+/g,' ');
        badges=[join(x.pinned?'置顶':'',x.type),H.tags(x.text).slice(0,3).join(' '),x.date];
        if(x.type==='语料')quick=btn('copy','复制',x.id,'',k);
        break;
      }
    }
    const chips=badges.filter(hasText).map(v=>`<span title="${e(v)}">${e(v)}</span>`).join('');
    return `<article class="entry ${k}"><button type="button" class="cells" data-act="detail" data-list="${k}" data-id="${e(x.id)}">
      <span class="entryTitle">${e(title)}</span>${chips?'<span class="badges">'+chips+'</span>':''}
      ${summary?'<span class="entrySummary">'+e(summary)+'</span>':''}</button>${quick}</article>`;
  }
  function breakdownCounts(){
    const counts=new Map();
    for(const x of data.breakdowns)counts.set(x.benchmarkId,(counts.get(x.benchmarkId)||0)+1);
    return counts;
  }
  function ownerFilters(){
    const counts=breakdownCounts(), options=[['','全部博主']];
    let rest=data.breakdowns.length;
    for(const b of data.benchmarks){
      const n=counts.get(b.id);
      if(n){options.push(['id:'+b.id,b.name+' ('+n+')']);rest-=n;}
    }
    if(rest&&options.length>1)options.push(['none','未归属 ('+rest+')']);
    if(!options.some(([v])=>v===owner))owner='';
    return data.benchmarks.length?tabs('owner',options,owner,'pills owners'):'';
  }
  function directory(k,list){
    if(!list.length)return data[k].length?empty('没有符合筛选条件的记录。'):empty();
    const context=k==='reviews'?H.median(data.reviews):k==='benchmarks'?breakdownCounts():null;
    return list.map(x=>compact(k,x,context)).join('');
  }
  function refresh(){
    if(key==='notes')return $('#list').innerHTML=noteList();
    const cutoff=new Date();cutoff.setDate(cutoff.getDate()-29);
    const list=data[key].filter(x=>{
      if(!match(x))return false;
      if(key==='radar')return (!paid||x.paid)&&(!recent||!x.date||x.date>=H.date(cutoff)&&x.date<=H.date());
      if(key==='breakdowns'&&sample&&sampleType(x)!==sample)return false;
      if(key==='breakdowns'&&onlyTranscript&&!hasText(x.transcript))return false;
      if(key==='breakdowns'&&owner)return owner==='none'?!find('benchmarks',x.benchmarkId):owner==='id:'+x.benchmarkId;
      return true;
    });
    if(key==='breakdowns'){
      if(byRatio)list.sort((a,b)=>(H.multiple(b,data)??-1)-(H.multiple(a,data)??-1));
      else list.sort((a,b)=>String(b.created||'').localeCompare(String(a.created||'')));
    }
    $('#list').innerHTML=directory(key,list);
  }

  function recentTable(b){
    if(!b.recentNotes?.length)return '';
    const sorted=trail.at(-1).byLikes;
    const notes=sorted?[...b.recentNotes].sort((a,z)=>(z.likes??-1)-(a.likes??-1)):b.recentNotes;
    const rows=notes.map(n=>{
      const existing=data.breakdowns.find(d=>H.noteKey(d.url)===n.id);
      const multiple=H.ratio(n.likes,b.average);
      const actions=existing?btn('detail','已拆解 →',existing.id,'','breakdowns'):
        btn('collectNote','收进拆解',n.id)+(n.type==='视频'&&S.mode==='local'?btn('collectVideo','转逐字稿并拆解',n.id,'outline'):'');
      return `<tr><th scope="row">${n.pinned?'<small>置顶</small> ':''}${e(n.title||'未标标题')}</th>
        <td>${n.type}</td><td>${e(n.publishDate||'—')}</td>
        <td><strong>${n.likes??'—'}</strong> 赞${multiple==null?'':`<span>平时的 ${multiple.toFixed(1)} 倍</span>`}</td>
        <td><a href="${e(n.url)}" target="_blank" rel="noopener noreferrer">原帖 ↗</a></td>
        <td><div class="actions">${actions}</div></td></tr>`;
    }).join('');
    return `<section class="related recentNotes">${row('<h3>近期笔记数据一览表（'+notes.length+' 篇）</h3>',
      btn('sortNotes',sorted?'按主页顺序':'按点赞从高到低',b.id,'outline'))}
      <table aria-label="近期笔记数据"><thead><tr><th>标题</th><th>类型</th><th>发布时间</th><th>点赞 / 非置顶中位赞</th><th>链接</th><th>拆解</th></tr></thead>
      <tbody>${rows}</tbody></table></section>`;
  }
  function collectNote(noteId,video){
    const b=find('benchmarks',trail.at(-1).id);
    const note=b.recentNotes.find(n=>n.id===noteId);
    const prior=data.breakdowns.find(d=>H.noteKey(d.url)===noteId);
    if(prior)return openDetail('breakdowns',prior.id);
    const entry={id:crypto.randomUUID(),created:now(),title:note.title||'未标标题',url:note.url,benchmarkId:b.id,
      sampleType:H.sampleTypes[0],verifyNote:'自动草稿，来自博主主页，样本类型与合作待核实。'};
    for(const name of ['likes','saves','commentsCount'])if(filled(note[name]))entry[name]=note[name];
    data.breakdowns.unshift(entry);
    changed();
    openDetail('breakdowns',entry.id);
    if(video)return collect('transcribe',{breakdownId:entry.id});
  }
  async function collect(route,payload){
    if(busy||S.mode!=='local')return;
    busy=true;
    root.inert=true;
    const video=route==='transcribe';
    const trigger=$(video?'[data-act=transcribe]':'[data-act=syncProfile]');
    try{
      trigger.disabled=true;
      trigger.textContent=video?'转写中（约20~50秒）…':'正在慢速同步博主主页数据…';
      toast(video?'正在本机提取声音转写，完成后自动删原视频，请稍候':'正在慢速同步博主主页数据…');
      if(!await flush())return;
      const result=await S.collect(route,payload);
      data=result.data;
      toast(video?'逐字稿已保存，临时媒体已删除。':'已更新 '+result.entry.recentNotes.length+' 篇近期笔记。');
    }catch(err){
      popup(video?'转写未完成':'近期数据未更新','<p>'+e(err.message)+'</p>');
    }finally{busy=false;root.inert=false;render();}
  }
  const backNames={notes:'灵感与语料',benchmarks:'对标名册',breakdowns:'拆解列表',radar:'需求雷达',
    reviews:'作品复盘',kits:'引流资料包',deals:'商单台账'};
  function detail({k,id}){
    const x=find(k,id),parent=trail.at(-2);
    const back=k==='topics'?'我的话题':parent?.k==='benchmarks'?'「'+find(parent.k,parent.id).name+'」档案':parent?'拆解详情':backNames[key];
    const primary=(act,label)=>btn(act,label,id,'primary',k);
    let title=x.name||x.title,actions='',info='',body='',related='',edits=editButtons(k,x);
    const verify=['benchmarks','breakdowns'].includes(k)&&hasText(x.verifyNote)?
      `<details class="fold verification"><summary>核对范围与进度备注</summary><div class="prose">${rich(x.verifyNote)}</div></details>`:'';

    switch(k){
      case 'notes':{
        actions=btn('toTopic','整理为我的话题',id,'',k)+(x.type==='语料'?primary('copy','复制全文'):primary('plan','转入计划'))+
          btn('pin',x.pinned?'取消置顶':'置顶',id,'',k);
        const parts=noteParts(x.text);
        const short=parts.title.length<=48&&!/https?:\/\//i.test(parts.first);
        title=short?parts.title:x.type;
        const tags=short?H.tags(parts.first).filter(t=>!title.includes(t)&&!parts.prefix.includes(t)).join(' '):'';
        info=meta(short?x.type:'',x.pinned?'置顶':'',short?parts.prefix:'',tags,x.date);
        const rest=short?parts.body:x.text;
        if(rest)body=`<div class="prose noteText">${rich(rest)}</div>`;
        break;
      }
      case 'topics':
        actions=primary('addAngle','＋ 新增一个说法角度');
        edits=btn('edit','编辑话题底料',id,'',k)+btn('delete','删除话题',id,'',k);
        info=meta(H.topicTags(x).join(' '),x.date);
        body=facts(k,x,['tags']);
        related=`<section class="angles"><h2>这个话题还能被怎么说？</h2>${x.angles.map((a,i)=>
          `<article class="card angle"><h3>${i+1}. ${e(a.name||'未命名视角')}</h3>${meta(a.purpose)}
            ${fact('具体怎么说',a.say)}${fact('开口第一句',a.firstLine)}
            <div class="actions">${btn('anglePlan','拿这个角度去排期写稿 →',a.id,'outline',k)}
            ${btn('editAngle','编辑角度',a.id,'',k)}${btn('deleteAngle','删除角度',a.id,'',k)}</div></article>`
        ).join('')||empty('从一个具体场景开始，新增第一个说法角度。')}</section>`;
        break;
      case 'benchmarks':{
        actions=primary('analyze','＋ 记一篇她的拆解');
        if(S.mode==='local')actions+=btn('syncProfile','同步近期数据',id,'outline',k);
        info=meta(x.platform,fans(x),x.likesAndSaves&&'获赞与收藏 '+x.likesAndSaves,x.region&&'地区 '+x.region,
          x.lastSyncedAt&&'最近同步日期 '+x.lastSyncedAt);
        const brands=H.brands(x,data).join('、');
        body=fields[k].filter(([name])=>['persona','highlight','income','avoid'].includes(name))
          .map(([name,label])=>fact(label,x[name])+(name==='income'?fact('关联品牌 / 产品（不代表已确认合作）',brands):'')).join('');
        info+=original(x.url,'打开博主主页 ↗');
        const works=data.breakdowns.filter(a=>a.benchmarkId===id);
        related=recentTable(x)+`<section class="related"><h3>她名下的爆款拆解（${works.length} 篇）</h3>${works.length?directory('breakdowns',works):empty('还没有关联的拆解。')}</section>`;
        break;
      }
      case 'breakdowns':{
        actions=primary('toTopic','延伸进「我的话题」')+btn('plan','直接建排期计划',id,'',k)+btn('hook','把钩子收进语料',id,'',k);
        const localVideo=S.mode==='local'&&H.noteKey(x.url);
        if(localVideo)actions+=btn('transcribe',x.transcript?'重提逐字稿':'提取视频逐字稿',id,'outline',k);
        const b=find('benchmarks',x.benchmarkId),base=H.baseline(x,data),multiple=H.multiple(x,data);
        const author=b?btn('detail',b.name,b.id,'author','benchmarks'):'';
        info=`<div class="byline">${author}${meta(sampleType(x),x.brand,stats(x),engagement(x),filled(base)?'基准 '+base+' 赞':'',
          multiple==null?'':'超出平时 '+score(multiple,' 倍'))}</div>`;
        info+=original(x.url,'打开原帖 ↗')+highlight('takeaway','一句话可抄重点',x.takeaway);
        body=fields[k].filter(([name])=>['cover','hook','rhythm','questions'].includes(name))
          .map(([name,label])=>fact(label,x[name])).join('')||'<p class="outlineHint">可补充封面、开场、中段和读者追问。</p>';
        body+=highlight('conversion','延伸到我的选题',x.myTopic);
        if(hasText(x.transcript)){
          body+=`<details class="fold transcript" open><summary><span>口播逐字稿</span></summary>
            ${row(meta(x.transcribedAt),btn('copyTranscript','复制逐字稿',id,'outline',k))}
            <pre>${e(x.transcript)}</pre></details>`;
        }
        break;
      }
      case 'radar':
        actions=primary('toTopic','延伸进我的话题')+btn('plan','转入计划',id,'',k)+btn('idea','转入灵感',id,'',k);
        info=meta(x.platform,x.date,x.heat,x.paid?'付费线索':x.paid===false?'无付费信号':'')+original(x.url,'打开参考链接 ↗');
        body=facts(k,x,['platform','date','heat','paid','url']);
        break;
      case 'reviews':{
        const r=H.ratio(x.likes,H.median(data.reviews));
        if(r!=null)info=meta('平时水准的 '+score(r,' 倍'));
        body=facts(k,x);
        break;
      }
      case 'kits':
        actions=primary('copy','一键复制话术与链接');
        body=facts(k,x);
        break;
      case 'deals':
        actions=fastStatus(k,x);
        body=facts(k,x,['status']);
    }
    return row(btn('return','← 返回'+back,'','return'),actions+edits,'detailBar')+
      `<article class="record"><h1>${e(title)}</h1>${info}${body}${verify}</article>${related}`;
  }

  function field([name,label,type='text'],x,required=false,inline=false){
    const v=name==='tags'&&Array.isArray(x.tags)?x.tags.join(' '):x[name]??'';
    const attr=`name="${name}" ${required?'required':''}`;
    let control,wide=required||['transcript','material','source','takeaway','verifyNote','myTopic','say','firstLine','goal','persona','bio','message','note','text','url'].includes(name);
    if(type==='specs'||type==='benchmarks'){
      control=select(name,[['','不关联'],...data[type].map(a=>[a.id,a.name])],v);
    }else if(Array.isArray(type)){
      if(!inline&&['scope','nature'].includes(name)){
        return `<fieldset class="wide"><legend>${label}</legend>${type.map(a=>`<label><input type="radio" ${attr} value="${a}" ${v===a?'checked':''}>${a}</label>`).join('')}</fieldset>`;
      }
      control=select(name,type,v);
    }else if(type==='check')return `<label class="tick"><input type="checkbox" ${attr} ${v?'checked':''}>${label}</label>`;
    else if(type==='area')control=`<textarea rows="${name==='transcript'?8:name==='text'?5:2}" ${attr}>
${e(v)}</textarea>`;
    else if(type==='platform')control=`<input list="platforms" ${attr} value="${e(v)}"><datalist id="platforms">${['小红书','抖音','TikTok·YouTube','Reddit·豆瓣','其他'].map(a=>'<option>'+a+'</option>').join('')}</datalist>`;
    else{
      const numeric=['money','signed','number','decimal'].includes(type);
      const constraints=numeric?`step="${type==='money'?'0.01':type==='decimal'?'any':1}" ${type==='signed'?'':'min="0"'}`:'';
      const hint={goal:'试 3 期没人问模板就停',ratio:'如 3:4 竖版',tags:'输入 #标签',url:'https://'}[name]||'';
      control=`<input type="${numeric?'number':type}" ${attr} ${constraints} placeholder="${hint}" value="${e(v)}">`;
    }
    return `<label class="field ${wide?'wide':''}">${e(label)}${required?' *':''}${control}</label>`;
  }
  function edit(k,id='',pre={}){
    const x=id?find(k,id):{...(k==='plans'?H.plan():k==='radar'?{date:H.date()}:k==='topics'?{date:H.date(),angles:[]}:{}),...pre};
    editing={k,id,x};
    let controls='';
    if(k==='reviews'){
      const published=data.plans.filter(p=>p.status==='已发布');
      if(published.length)controls=`<label class="field wide">从已发布计划带入${select('planId',[['','自行填写'],...published.map(p=>[p.id,p.title])],x.planId)}</label>`;
    }
    const defs=k==='plans'?fields.plans.slice(0,8):fields[k];
    controls+=defs.map((def,i)=>field(def,x,!i)).join('');
    if(k==='plans'&&x.reference)controls+=field(fields.plans.find(f=>f[0]==='reference'),x);
    const title=k==='plans'?'新建计划':k==='specs'?'新建规范卡':names[k];
    popup((id?'编辑':'')+title,`<form id="editForm"><div class="grid">${controls}</div>
      <div class="actions submit">${btn(k==='specs'?'specs':'close','取消')}<button class="primary">保存</button></div></form>`);
    $('#editForm [required]').focus();
  }
  function saveForm(form){
    const {k,id,x}=editing, values=Object.fromEntries(new FormData(form)), title=fields[k][0][0];
    if(!values[title]?.trim())return toast('请填写'+fields[k][0][1]+'。');
    values[title]=values[title].trim();
    for(const [name,,type] of fields[k]){
      if(type==='check')values[name]=!!values[name];
      if(['number','money','signed','decimal'].includes(type)&&filled(values[name]))values[name]=Number(values[name]);
    }
    if(k==='topics'){
      if(data.topics.some(t=>t.id!==id&&t.title.trim()===values.title))return toast('同名话题已存在，请从原话题新增角度或换个标题。');
      values.tags=H.topicTags(values);
    }
    if(k==='breakdowns'&&x.savesApprox&&values.saves!==x.saves)delete x.savesApprox;
    if(k==='notes')values.tags=H.tags(values.text);
    if(k==='plans'&&values.reference!==undefined)values.body=values.reference;
    Object.assign(x,values);
    if(!id)data[k].unshift(Object.assign(x,{id:crypto.randomUUID(),created:now()}));
    changed();
    close();
    if(k==='specs'){render();return specs();}
    if(!id){
      if(k==='topics'){
        navigate('notes');kind='topics';return openDetail('topics',x.id);
      }
      if(k==='plans'){month=x.date?.slice(0,7)||H.date().slice(0,7);if(!x.date)view=0;}
      if(k==='radar'&&x.date){
        const cutoff=new Date();cutoff.setDate(cutoff.getDate()-29);
        if(x.date<H.date(cutoff)||x.date>H.date())recent=false;
      }
      if(k==='breakdowns'&&trail.at(-1)?.k==='benchmarks'&&x.benchmarkId===trail.at(-1).id)return openDetail(k,x.id);
      navigate(k);
    }else render();
  }
  function watchwords(x={}){
    const rows=data.watchwords.map(w=>row(
      `<div><strong>${e(w.keyword)}</strong>${meta(w.platform,w.date)}${meta(w.evaluation)}</div>`,
      `<label><input type="checkbox" role="switch" aria-label="启用 ${e(w.keyword)}" data-watch="${e(w.id)}" ${w.enabled?'checked':''}>${w.enabled?'启用':'暂停'}</label>`+
      editButtons('watchwords',w),'watchRow')).join('');
    popup('监测词',`<p class="watchHint">在手机或电脑随手添想测的词；电脑双击「4-热点与拆解小助手.bat」或喊 AI 即可按启用词巡检小红书与 Reddit。</p>
      <form id="watchForm" data-id="${e(x.id||'')}">
        <input required name="keyword" aria-label="关键词" placeholder="关键词（或 Reddit 的 r/板块名）" value="${e(x.keyword||'')}">
        ${select('platform',['小红书','Reddit'],x.platform,'aria-label="平台"')}
        <input name="evaluation" aria-label="备注或体检结论" placeholder="备注/体检结论（选填）" value="${e(x.evaluation||'')}">
        <div class="actions">${x.id?btn('watch','取消'):''}<button class="primary">${x.id?'保存':'添加'}</button></div>
      </form>${rows||empty('还没有监测词。')}`);
    if(x.id)$('#watchForm [name=keyword]').focus();
  }
  function saveWatch(form){
    const {keyword:input,platform,evaluation}=Object.fromEntries(new FormData(form));
    const keyword=input.trim(),id=form.dataset.id;
    if(!keyword)return toast('请填写关键词。');
    if(data.watchwords.some(w=>w.id!==id&&w.keyword===keyword&&w.platform===platform))
      return toast('这个平台已有该词，请在列表中编辑。');
    const w=id?find('watchwords',id):{id:crypto.randomUUID(),enabled:true,created:now()};
    Object.assign(w,{keyword,platform,evaluation:evaluation.trim(),updatedAt:now(),date:H.date()});
    if(!id)data.watchwords.unshift(w);
    changed();render();watchwords();
  }
  function specs(){
    popup('账号规范',btn('new','＋ 新建规范卡','','primary','specs')+`<section class="specs">${data.specs.map(x=>
      `<article class="card"><h2>${e(x.name)}</h2>${facts('specs',x)}<div class="actions foot">${editButtons('specs',x)}</div></article>`).join('')||
      empty('还没有建立账号规范。建一张小卡片钉死封面比例和色调，每次发稿前瞄一眼，防止主页跑偏。')}</section>`);
  }
  function remove(k,x){
    if(!confirm(k==='plans'?'删除计划及其文稿？已做的复盘将保留。':'删除这条记录？此操作无法撤销。'))return;
    data[k]=data[k].filter(a=>a!==x);
    if(k==='benchmarks')for(const a of data.breakdowns)if(a.benchmarkId===x.id){
      if(!filled(a.baseline))a.baseline=x.average;
      a.benchmarkId='';
    }
    if(k==='specs')for(const p of data.plans)if(p.specId===x.id)p.specId='';
    if(k==='plans')for(const r of data.reviews)if(r.planId===x.id)r.planId='';
    if(k==='breakdowns')for(const p of data.plans)if(p.breakdownId===x.id)p.breakdownId='';
    changed();
    if(trail.at(-1)?.k===k&&trail.at(-1).id===x.id)return returnDetail();
    render();if(k==='specs')specs();
    if(k==='watchwords')watchwords();
  }
  function toTopic(k,x){
    if(k==='notes')return edit('topics','',{title:preview(x.text).slice(0,100),tags:H.tags(x.text),
      source:H.lines('灵感便签 · 请核对素材归属',x.text)});
    const idea=k==='radar'?x.angle:x.myTopic;
    edit('topics','',{title:preview(idea,x.questions,x.title),pain:x.questions||x.pain||'',
      source:H.lines(names[k]+' · '+x.title,x.url,idea,x.verifyNote)});
  }
  function angleAction(action,id){
    const topic=find('topics',trail.at(-1).id);
    const angle=topic.angles.find(a=>a.id===id);
    if(action==='deleteAngle'){
      if(confirm('删除这个角度？已创建的稿件会保留。')){
        topic.angles=topic.angles.filter(a=>a!==angle);changed();render();
      }
      return;
    }
    if(action==='anglePlan'){
      const plan={...H.plan(),id:crypto.randomUUID(),created:now(),tags:H.topicTags(topic).join(' '),
        title:topic.title+'（'+(angle.name||'角度 '+(topic.angles.indexOf(angle)+1))+'）',
        body:[angle.firstLine,angle.say,topic.material].filter(Boolean).join('\n\n'),reference:topic.source||''};
      data.plans.unshift(plan);changed();view=0;
      navigate('plans');writer=plan.id;render();return;
    }
    editing={topic,angle};
    const controls=fields.angles.map(def=>field(def,angle||{},def[0]==='say')).join('');
    popup(angle?'编辑角度':'新增一个说法角度',`<form id="angleForm"><div class="grid">${controls}</div>
      <div class="actions submit">${btn('close','取消')}<button class="primary">保存</button></div></form>`);
    $('#angleForm [name=name]').focus();
  }
  function saveAngle(form){
    const values=Object.fromEntries(new FormData(form)),{topic,angle}=editing;
    if(!values.say?.trim())return toast('请填写具体怎么说。');
    if(angle)Object.assign(angle,values);
    else topic.angles.push({...values,id:crypto.randomUUID()});
    changed();close();render();
  }
  function transfer(k,x){
    const reference=(k==='notes'?[x.text]:k==='radar'?[x.pain,x.angle,x.url]:[x.myTopic,x.questions,x.url]).filter(Boolean).join('\n');
    edit('plans','',{title:x.title||x.text?.split('\n')[0].slice(0,80),tags:H.tags(x.text).join(' '),reference,body:reference});
  }
  const progress=x=>H.checks.filter((_,i)=>x.checks?.[i]).length;
  function planRow(x,scheduling=false){
    const details=meta(x.tags,x.nature===H.nature[1]?'纯兴趣':'搞钱实验',x.date||'待排期','进度 '+progress(x)+'/4');
    const label=`<button class="planTitle" data-act="write" data-id="${e(x.id)}">${e(x.title)}${details}</button>`;
    const schedule=`<input type="date" aria-label="安排发布日期" data-fast="plans" data-id="${e(x.id)}" name="date">`;
    return row(label,(scheduling?schedule:fastStatus('plans',x))+btn('write','写稿 →',x.id)+btn('delete','删除',x.id),'card planRow');
  }
  function calendar(list){
    const [year,m]=month.split('-').map(Number);
    const offset=(new Date(year,m-1,1).getDay()+6)%7, days=new Date(year,m,0).getDate();
    let cells=Array.from('一二三四五六日',d=>`<div class="weekday">${d}</div>`).join('');
    for(let i=0;i<Math.ceil((offset+days)/7)*7;i++){
      const n=i-offset+1, day=month+'-'+String(n).padStart(2,'0');
      cells+=n<1||n>days?'<div class="blank"></div>':`<div class="day"><span class="${day===H.date()?'today':''}">${n}</span>
        ${list.filter(x=>x.date===day).map(x=>btn('write',x.title,x.id,'event')).join('')}</div>`;
    }
    const unscheduled=list.filter(x=>!x.date);
    return row('<h2>'+year+' 年 '+m+' 月</h2>',btn('month','上月',-1)+btn('month','本月',0)+btn('month','下月',1),'monthBar')+
      `<section class="calendar">${cells}</section><h3>未排日期的计划</h3>${unscheduled.map(x=>planRow(x,true)).join('')||empty('没有待排期的计划。')}`;
  }
  function plans(){
    const list=data.plans.filter(x=>!status||x.status===status);
    return row(tabs('view',views.map((v,i)=>[i,v]),view),btn('new','＋ 新建计划','','primary'),'filters')+
      tabs('status',['',...H.statuses].map(s=>[s,s||'全部']),status,'tags')+
      (view?calendar(list):list.map(x=>planRow(x)).join('')||empty(status?'没有这个状态的计划。':'还没有计划，先定下一个小目标吧。'));
  }
  function reminder(id){
    const s=find('specs',id);
    return s?'规范提醒：'+[s.name,s.ratio,s.style,s.form,s.persona].filter(Boolean).join(' · '):'';
  }
  function references(){
    const entries=[];
    for(const k of ['notes','breakdowns'])for(const x of data[k]){
      const text=k==='notes'?x.type==='语料'&&x.text:x.hook;
      if(text)entries.push(`<div class="ref"><small>${k==='notes'?'语料':e(x.title)}</small><div class="prose">${rich(text)}</div>
        <div class="actions">${btn('insert','插入到文稿',x.id,'',k)}${btn('copy','复制',x.id,'',k)}</div></div>`);
    }
    return `<h3>语料与钩子</h3>${entries.join('')||empty('还没有语料或拆解钩子。')}`;
  }
  function paper(p){
    const actions='<small id="saved" role="status"></small>'+btn('drawer','语料参考抽屉')+btn('prompt','全屏提词')+btn('single','下载本文 .md');
    const controls=fields.plans.slice(1,-1).map(f=>field(f,p,false,true)).join('');
    return row(btn('back','← 返回计划列表'),actions,'paperBar')+`<article class="card paper" id="paper">
      <div class="meta" id="reminder">${e(reminder(p.specId))}</div>
      <input name="title" aria-label="计划标题" class="headline" placeholder="计划标题" required value="${e(p.title)}">
      <details><summary>发布门面打包</summary><div class="grid">${controls}</div></details>
      <div id="work" class="${drawer?'split':''}"><textarea id="body" aria-label="正文" name="body" rows="12" placeholder="写下正文、口播逐字稿或镜头提示…">
${e(p.body)}</textarea><aside ${drawer?'':'hidden'}>${drawer?references():''}</aside></div>
      <footer>${H.checks.map((label,i)=>`<label><input type="checkbox" name="check" value="${i}" ${p.checks?.[i]?'checked':''}>${label}</label>`).join('')}</footer></article>`;
  }
  function paperInput(el){
    const p=find('plans',writer);
    if(el.name==='check'){
      p.checks=H.checks.map((_,i)=>i===+el.value?el.checked:!!p.checks?.[i]);
    }else if(el.name==='title'&&!el.value.trim()){
      el.setCustomValidity('请保留一个计划标题。');return;
    }else{
      el.setCustomValidity('');
      p[el.name]=el.value;
    }
    if(el.name==='specId')$('#reminder').textContent=reminder(el.value);
    if(el.id==='body')grow(el);
    changed(400);
  }
  function insert(text){
    const el=$('#body');
    el.setRangeText(text,el.selectionStart,el.selectionEnd,'end');
    paperInput(el);el.focus();
  }

  let playing=false,frame,last,position,size=42,speed=45;
  function stopPrompt(){
    playing=false;cancelAnimationFrame(frame);
    if(document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{});
    modal.className='';
  }
  function promptScreen(){
    const body=find('plans',writer).body;
    if(!body?.trim())return toast('先写下要朗读的正文。');
    modal.className='prompt dark';
    modal.setAttribute('aria-label','全屏提词');
    modal.removeAttribute('aria-labelledby');
    modal.innerHTML=`<div class="controls">${btn('size','字号 −',-4)}${btn('size','字号 ＋',4)}
      <button data-act="play" id="play">播放</button><label>速度 <input id="speed" type="range" min="10" max="160" value="${speed}"></label>
      ${btn('theme','切换底色')}${btn('close','退出提词')}</div><div id="scroll"><div id="speech" style="font-size:${size}px">${e(body)}</div></div>`;
    modal.showModal();
    document.documentElement.requestFullscreen?.().catch(()=>{});
  }
  function togglePlay(){
    const el=$('#scroll');
    playing=!playing;
    $('#play').textContent=playing?'暂停':'播放';
    if(!playing)return cancelAnimationFrame(frame);
    if(el.scrollTop+el.clientHeight>=el.scrollHeight-1)el.scrollTop=0;
    last=performance.now();position=el.scrollTop;
    function advance(time){
      if(!playing)return;
      if(Math.abs(position-el.scrollTop)>2)position=el.scrollTop;
      position+=speed*Math.min(100,time-last)/1000;
      last=time;el.scrollTop=position;
      if(el.scrollTop+el.clientHeight>=el.scrollHeight-1)return togglePlay();
      frame=requestAnimationFrame(advance);
    }
    frame=requestAnimationFrame(advance);
  }
  function connection(){
    return `<label class="field">私密仓库<input name="repo" required placeholder="用户名/仓库名" value="${e(S.config.repo)}"></label>
      <label class="field">云端连接口令<input name="token" type="password" autocomplete="off" placeholder="${S.config.token?'留空保留当前口令':''}" ${S.config.token?'':'required'}></label>
      <label class="field">4 位手机锁屏密码<input name="pin" type="password" autocomplete="off" pattern="[0-9]{4}" maxlength="4" inputmode="numeric" placeholder="${S.config.pin?'留空保留当前密码':'选填'}"></label>
      ${S.config.pin?'<label><input type="checkbox" name="resetPin">取消锁屏密码</label>':''}`;
  }
  function settings(){
    const mode={local:'本机文件',cloud:'私密云端',trial:'当前浏览器'}[S.mode];
    popup('备份与连接设置',`<p>当前保存位置 · ${mode}</p>
      <div class="actions">${btn('backup','下载 JSON 备份','','outline')}${btn('restore','导入 JSON 备份','','outline')}
      <input type="file" id="restore" accept=".json,application/json" hidden></div>
      <hr><form id="connect">${connection()}<p>密码仅用于这台设备的云端界面。请在手机上单独设置。</p>
      <div class="actions"> <button class="primary">保存连接</button>${S.mode==='cloud'&&S.config.pin?btn('lock','立即锁屏'):''}
      ${S.config.token?btn('forget','清除本机连接'):''}</div></form>`);
  }
  function gate(message='',locked=false){
    const unlock='<label class="field">输入 4 位锁屏密码<input name="unlock" type="password" inputmode="numeric" required maxlength="4" autofocus></label>';
    root.innerHTML=`<main class="gate card"><h2>工作台</h2><p>${e(message)}</p><form id="gate">${locked?unlock:connection()}
      <div class="actions"><button class="primary">${locked?'解锁工作台':'连接私密云端'}</button>
      ${locked?btn('forget','清除连接后重连'):H.shellOnly?'':btn('trial','仅保存在浏览器')}</div></form></main>`;
  }
  async function configure(form){
    const v=Object.fromEntries(new FormData(form));
    if('unlock' in v){
      if(v.unlock!==S.config.pin)return toast('锁屏密码不正确。');
      return load();
    }
    if(data&&!await flush())return;
    const repo=v.repo.trim(),token=v.token.trim();
    if(!token&&repo!==S.config.repo)return toast('更换仓库请重新填写连接口令。');
    await S.configure({repo,token:token||S.config.token,pin:v.resetPin?'':v.pin||S.config.pin});
    S.useTrial(false);
    if(S.mode==='local'){close();return toast('连接已保存，本机仍写入本地文件。');}
    location.reload();
  }
  async function restore(file){
    if(!file)return;
    let next;
    try{next=H.normalize(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));}
    catch{}
    if(!next)throw Error('备份格式不正确，未修改当前数据。');
    if(!confirm('导入将覆盖当前工作台全部内容，确定已备份并继续？'))return;
    if(!await flush())return;
    busy=true;
    const form=$('#restore').closest('dialog');
    form.inert=true;
    try{
      await S.save(next);
      data=next;close();navigate('notes');toast('已恢复备份。');
    }finally{busy=false;form.inert=false;}
  }
  async function sync(mobile=false){
    if(S.mode==='trial')return settings();
    if(mobile&&S.mode!=='local')return toast('请从电脑本机工作台生成二维码。');
    if(busy)return;
    busy=true;saveState();
    root.inert=true;
    try{
      if(!await flush())return;
      data=await S.sync();
      if(writer&&!find('plans',writer))writer='';
      render();
      if(!mobile)return toast('已同步。');
      const c=await S.mobileLink();
      mobileUrl=S.link(c);
      popup('手机扫码打开',`<p>二维码含本机 GitHub 登录口令，仅限自己的手机扫码。请勿截图或转发。</p>
        ${H.qr(mobileUrl)}<p>打开后等地址栏移除连接信息再收藏。用完请关闭此窗口。</p>${btn('copyMobile','复制手机链接','','outline')}`);
    }catch(err){
      popup(mobile?'暂时无法扫码':'同步未完成',`<p>${e(err.message)}</p>${btn('settings','备份与连接设置')}`);
    }finally{busy=false;root.inert=false;saveState();}
  }
  function exportMenu(){
    popup('复制到腾讯文档',`<p>复制后在腾讯文档表格中按 Ctrl+V 即可分列。</p>${H.keys.map(k=>
      row('<span>'+names[k]+'</span>',btn('tsv','复制',k)+btn('csv','下载 CSV',k),'tableRow')).join('')}`);
  }
  async function copy(text){
    if(!text)return toast('暂无可复制的内容。');
    await H.copy(text);toast('已复制。');
  }
  async function act({act,id,list:k}){
    const x=id&&data?.[k]?.find?.(a=>a.id===id);
    const p=writer&&find('plans',writer);
    switch(act){
      case 'tab':if(writer)flush();return navigate(groups[id][0]);
      case 'sub':return navigate(id);
      case 'detail':return openDetail(k,id);
      case 'return':return returnDetail();
      case 'sample':sample=id;return render();
      case 'onlyTranscript':onlyTranscript=!onlyTranscript;return render();
      case 'toTopic':return toTopic(k,x);
      case 'addAngle':case 'editAngle':case 'deleteAngle':case 'anglePlan':return angleAction(act,id);
      case 'owner':owner=id;return render();
      case 'close':return close();
      case 'new':return edit(k);
      case 'watch':return watchwords();
      case 'edit':return k==='watchwords'?watchwords(x):edit(k,id);
      case 'delete':return remove(k,x);
      case 'specs':return specs();
      case 'type':noteType=id;render();return $('#compose').focus();
      case 'record':return record();
      case 'kind':kind=id;return render();
      case 'tag':tag=id;return render();
      case 'pin':x.pinned=!x.pinned;changed();return render();
      case 'plan':return transfer(k,x);
      case 'syncProfile':
        return popup('同步近期数据',`<form id="profileForm" data-id="${e(id)}">
          <label class="field">采集篇数（1～20）<input required type="number" name="limit" min="1" max="20" step="1" value="12"></label>
          <div class="actions submit"><button class="primary">开始同步</button></div></form>`);
      case 'sortNotes':trail.at(-1).byLikes=!trail.at(-1).byLikes;return render();
      case 'collectNote':case 'collectVideo':return collectNote(id,act==='collectVideo');
      case 'transcribe':return collect('transcribe',{breakdownId:id});
      case 'copyTranscript':return copy(x.transcript);
      case 'analyze':return edit('breakdowns','',{benchmarkId:id});
      case 'sort':byRatio=!byRatio;return render();
      case 'hook':
        if(!x.hook&&!x.cover)return toast('先在拆解里填写开场或门面钩子。');
        addNote(x.hook||x.cover,'语料');return toast('已收进语料库。');
      case 'idea':addNote([x.title,x.pain,x.angle,x.url].filter(Boolean).join('\n'),'灵感');return toast('已转入灵感。');
      case 'view':view=Number(id);return render();
      case 'month':{
        const [y,m]=month.split('-').map(Number);
        month=H.date(+id?new Date(y,m-1+Number(id),1):new Date()).slice(0,7);
        return render();
      }
      case 'status':status=id;return render();
      case 'write':writer=id;render();return scrollTo(0,0);
      case 'back':writer='';drawer=false;flush();render();return scrollTo(0,0);
      case 'drawer':{
        drawer=!drawer;
        const aside=$('#work aside');
        aside.hidden=!drawer;aside.innerHTML=drawer?references():'';
        $('#work').classList.toggle('split',drawer);grow($('#body'));return;
      }
      case 'insert':return insert(k==='notes'?x.text:x.hook);
      case 'copy':return copy(k==='notes'?x.text:k==='kits'?x.message:x.hook);
      case 'prompt':return promptScreen();
      case 'play':return togglePlay();
      case 'theme':return modal.classList.toggle('dark');
      case 'size':size=Math.min(100,Math.max(20,size+Number(id)));$('#speech').style.fontSize=size+'px';return;
      case 'single':return H.download(String(p.title||'稿件').slice(0,100).replace(/[\\/:*?"<>|]/g,'_')+'.md',H.manuscript(p,data));
      case 'markdown':return H.download('工作台-'+H.date()+'.md',H.markdown(data));
      case 'export':return exportMenu();
      case 'tsv':case 'csv':{
        const text=H.format(H.tables(data)[names[id]],act==='csv');
        return act==='csv'?H.download(names[id]+'.csv',text):copy(text);
      }
      case 'backup':return H.download('工作台-'+H.date()+'.json',JSON.stringify(data,null,2));
      case 'restore':return $('#restore').click();
      case 'settings':return settings();
      case 'mobile':return sync(true);
      case 'copyMobile':if(mobileUrl)return copy(mobileUrl);return;
      case 'sync':return failed?flush():sync();
      case 'trial':S.useTrial(true);return location.reload();
      case 'lock':if(await flush())location.reload();return;
      case 'forget':
        if(confirm('清除此设备上的连接口令和锁屏密码？')&&await flush()){await S.forget();location.reload();}
    }
  }
  const report=err=>toast(err.message||'操作失败，请重试。');
  document.addEventListener('click',ev=>{
    const button=ev.target.closest('[data-act]'),more=$('#more');
    if(more&&(button||!more.contains(ev.target)))more.open=false;
    if(ev.target.closest('.entry a,.entry [data-act=copy],.entry select'))ev.stopPropagation();
    if(button&&!busy)act(button.dataset).catch(report);
  });
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&$('#more'))$('#more').open=false;
    if(ev.target.id==='compose'&&ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey)&&!ev.isComposing){
      ev.preventDefault();record();
    }
  });
  document.addEventListener('submit',async ev=>{
    ev.preventDefault();
    try{
      if(ev.target.id==='profileForm'){
        const payload={benchmarkId:ev.target.dataset.id,limit:ev.target.elements.limit.valueAsNumber};
        close();
        await collect('sync-benchmark',payload);
      }else if(ev.target.id==='editForm')saveForm(ev.target);
      else if(ev.target.id==='angleForm')saveAngle(ev.target);
      else if(ev.target.id==='watchForm')saveWatch(ev.target);
      else await configure(ev.target);
    }catch(err){report(err);}
  });
  document.addEventListener('input',({target:el})=>{
    if(el.id==='compose'){draft=el.value;grow(el);}
    if(el.id==='search'){query=el.value;refresh();}
    if(el.id==='speed')speed=+el.value;
    if(el.closest('#paper')&&el.name)paperInput(el);
  });
  document.addEventListener('change',({target:el})=>{
    if(el.dataset.watch){
      const w=find('watchwords',el.dataset.watch);
      Object.assign(w,{enabled:el.checked,updatedAt:now(),date:H.date()});
      el.nextSibling.textContent=w.enabled?'启用':'暂停';
      el.closest('.watchRow').querySelector('.meta').textContent=w.platform+'　·　'+w.date;
      changed();return;
    }
    const k=el.dataset.fast;
    if(k){
      find(k,el.dataset.id)[el.name]=el.value;
      if(el.name==='date'&&el.value)month=el.value.slice(0,7);
      changed();render();
    }
    if(el.id==='recent'){recent=el.checked;refresh();}
    if(el.id==='paid'){paid=el.checked;refresh();}
    if(el.id==='restore'){restore(el.files[0]).catch(report);el.value='';}
    if(el.name==='title'&&el.closest('#paper')&&!el.value.trim()){
      el.value=find('plans',writer).title;el.setCustomValidity('');toast('已保留原计划标题。');
    }
    if(el.name==='planId'&&el.value){
      const x=find('plans',el.value);
      el.form.elements.title.value=x.title;el.form.elements.date.value=x.date||'';
    }
  });
  async function load(){
    try{
      data=await S.read();
      render();
      if(S.memoryOnly)toast('浏览器无法保存连接，下次需重新扫码。');
    }catch(err){gate(err.message);}
  }
  await S.detect();
  if(S.linkError)return gate(S.linkError,!!S.config.pin);
  if(S.mode==='cloud'&&S.config.pin)return gate('',true);
  if(S.mode==='cloud'&&!S.config.token)return gate('连接私密云端，或在本机工作台选择「手机扫码打开」。');
  await load();
})();
