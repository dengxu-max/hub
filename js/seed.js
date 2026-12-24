'use strict';
(() => {
  const keys=["notes","topics","benchmarks","breakdowns","radar","plans","reviews","kits","deals","specs","watchwords"];
  const seed=()=>({version:2,...Object.fromEntries(keys.map(k=>[k,[]]))});
  const sampleTypes=["流量爆款","商单植入","日常固粉"];
  const statuses=["待写","制作中","待发布","已发布"];
  const nature=["商业搞钱实验","纯开心兴趣"];
  const scope=["2 小时内能做出最小版","偏重，需继续砍小"];
  const stages=["洽谈中","制作审稿中","已发待回款","已落袋回款"];
  const checks=["文稿定稿","画面/口播录完","封面按规范做好","置顶评论与标签备好"];
  const date=(d = new Date()) => [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
  const noteKey=function noteKey(value){
    if(typeof value!=='string')return '';
    try{
      const u=new URL(value);
      if(!/^https?:$/.test(u.protocol)||u.port||u.username||u.password)return '';
      if(/^(?:www\.)?xhslink\.com$/.test(u.hostname)&&u.pathname.length>1)return 'short/'+u.pathname;
      if(!/^(?:www\.|m\.)?xiaohongshu\.com$/.test(u.hostname))return '';
      return u.pathname.match(/^\/(?:explore|discovery\/item|search_result|user\/profile\/[\w-]+)\/([\w-]+)\/?$/)?.[1]||'';
    }catch{return '';}
  };
  const valid=data => data?.version===2 && keys.every(k=>{
    const rows=data[k];
    return Array.isArray(rows) && rows.every(x=>typeof x?.id==='string' && x.id.trim()) &&
      new Set(rows.map(x=>x.id)).size===rows.length &&
      (k!=='topics'||rows.every(x=>typeof x.title==='string'&&x.title.trim()&&Array.isArray(x.angles)&&
        new Set(x.angles.map(a=>a?.id)).size===x.angles.length&&
        x.angles.every(a=>typeof a?.id==='string'&&a.id.trim()&&typeof a.say==='string'&&a.say.trim()))) &&
      (k!=='breakdowns'||rows.every(x=>['transcript','transcribedAt'].every(f=>x[f]===undefined||typeof x[f]==='string'))) &&
      (k!=='benchmarks'||rows.every(x=>
        ['likesAndSaves','region','lastSyncedAt'].every(f=>x[f]===undefined||typeof x[f]==='string') &&
        (x.recentNotes===undefined||Array.isArray(x.recentNotes)&&x.recentNotes.length<=20&&
          new Set(x.recentNotes.map(n=>n?.id)).size===x.recentNotes.length&&x.recentNotes.every(n=>
            typeof n?.id==='string'&&n.id&&noteKey(n.url)===n.id&&typeof n.title==='string'&&
            ['图文','视频'].includes(n.type)&&typeof n.pinned==='boolean'&&
            (n.publishDate==null||typeof n.publishDate==='string')&&
            ['likes','saves','commentsCount'].every(f=>n[f]==null||Number.isSafeInteger(n[f])&&n[f]>=0))))) &&
      (k!=='watchwords'||rows.every(x=>typeof x.keyword==='string'&&x.keyword.trim()&&
        ['小红书','Reddit'].includes(x.platform)&&typeof x.enabled==='boolean'&&
        (x.evaluation===undefined||typeof x.evaluation==='string')));
  });
  const tags=text => [...new Set(String(text??'').replace(/https?:\/\/[^\s，。！？]+/gi,'')
    .match(/#[\p{L}\p{N}\p{M}_-]+/gu)||[])];
  const topicTags=x => [...new Set([...String(Array.isArray(x.tags)?x.tags.join(' '):x.tags||'').split(/[\s,，]+/).filter(Boolean)
    .flatMap(t=>tags(t.startsWith('#')?t:'#'+t)),...tags(x.title)])];
  const lines=(...parts)=>parts.filter(Boolean).join('\n');
  const plan=() => ({status:statuses[0],nature:nature[0],scope:scope[0],checks:checks.map(()=>false),body:''});
  const normalize=function normalize(raw){
    if(raw?.version===2){
      if(!Object.hasOwn(raw,'topics'))raw={...raw,topics:[]};
      if(!Object.hasOwn(raw,'watchwords'))raw={...raw,watchwords:[]};
      else if(Array.isArray(raw.watchwords)&&raw.watchwords.some(x=>x&&x.enabled===undefined))
        raw={...raw,watchwords:raw.watchwords.map(x=>({enabled:true,...x}))};
    }
    if(valid(raw))return raw;
    if(raw?.version!==1 || !raw.accounts || typeof raw.accounts!=='object')return null;
    const out=seed(), used=new Set();
    let recognized=false;
    for(const account of Object.values(raw.accounts)){
      const ids=new Map(), rows=[];
      for(const source of ['benchmarks','breakdowns','pendingInbox','radar','topics','reviews','notes','plans','kits','deals','specs']){
        const list=account?.[source];
        if(!Array.isArray(list))continue;
        recognized=true;
        const key=({pendingInbox:'notes',topics:'plans'})[source]||source;
        for(const item of list){
          if(!item || typeof item!=='object' || item.demo===true)continue;
          const old=typeof item.id==='string' && item.id.trim()?item.id:key+'-'+out[key].length;
          let id=old,n=1;
          while(used.has(id))id=old+'-'+(++n);
          used.add(id);
          ids.set(key+':'+old,id);
          const x={...item,id};
          out[key].push(x);
          rows.push([key,x]);
        }
      }
      const ref=(k,id)=>ids.get(k+':'+id)||'';
      for(const [k,x] of rows){
        if(k==='notes'){
          x.type=x.type==='语料'||/语料|好词/.test(x.kind)?'语料':'灵感';
          x.tags=tags(x.text);
        }
        if(k==='benchmarks')x.average??=x.median;
        if(k==='breakdowns'){
          x.benchmarkId=ref('benchmarks',x.benchmarkId);
          x.likes??=out.benchmarks.find(b=>b.id===x.benchmarkId)?.likes;
          x.rhythm??=lines(x.cuts,x.energy,x.quote);
        }
        if(k==='radar')x.pain=lines(x.summary,x.pain,x.message);
        if(k==='plans'){
          const s=x.script||{}, segments=Array.isArray(s.segments)?s.segments:[];
          const body=lines(s.action,s.first,...segments.map(p=>lines(p?.shot,p?.line)));
          const status=statuses.includes(x.status)?x.status:statuses[0];
          if(x.status && x.status!==status)x.previousStatus=x.status;
          Object.assign(x,{...plan(),...x,status,cover:s.big||x.cover,
            titles:Array.isArray(s.titles)?s.titles.join('\n'):s.titles||x.titles,
            topics:s.tags||x.tags,body:x.body||body||x.idea||'',
            reference:lines(x.idea,x.source,x.comment,s.composition),breakdownId:ref('breakdowns',s.ref)});
        }
        if(k==='reviews'){
          x.planId=ref('plans',x.topicId);
          x.rates??=[x.click!=null?'点击率 '+x.click+'%':'',x.finish!=null?'完播率 '+x.finish+'%':''].filter(Boolean).join(' · ');
        }
      }
    }
    return recognized?out:null;
  };
  const core={shellOnly:true,keys,seed,sampleTypes,statuses,nature,scope,stages,checks,date,noteKey,valid,tags,topicTags,lines,plan,normalize};
  if(typeof module!=='undefined')module.exports=core;
  else window.Hub=core;
})();
