'use strict';
(() => {
  const H=window.Hub;
  const accountMeta=(data,id)=>data?.accountMeta?.[id] || H.accounts[id];
  const score=t=>(t.ease*40+t.proof*35+t.fit*25)/100;
  const rank=(a,b)=>score(b)-score(a);
  const median=list=>{
    const n=list.length;
    if(!n) return 0;
    const v=list.map(x=>Number(x.likes)).sort((a,b)=>a-b);
    return (v[(n-1)>>1]+v[n>>1])/2;
  };
  const ratio=(v,m)=>m>0?v/m:null;
  const times=n=>n===null?'暂无基准':n.toFixed(1)+'×';
  function manuscript(t){
    const s=t.script||{};
    return ['# '+t.title,'## 封面与标题',s.composition,s.big,...(s.titles||[]).map((x,i)=>x?(i+1)+'. '+x:''),s.tags,'## 黄金前 3 秒',s.action,s.first,'## 口播正文',...(s.segments||[]).map(p=>'**'+p.shot+'**\n\n'+p.line)].filter(Boolean).join('\n\n');
  }
  function tables(a){
    const m=median(a.reviews);
    return {
      '候选选题表':[['选题标题','痛点与思路','来源','评估短评','省力好拍','爆款验证','风格','综合分','排期'],...a.topics.slice().sort(rank).map(t=>[t.title,t.idea,t.source,t.comment,t.ease,t.proof,t.fit,score(t).toFixed(1),t.date||'未排期'])],
      '排期计划表':[['发布日期','选题标题','状态','综合分','切入思路'],...a.topics.filter(t=>t.date).sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[t.date,t.title,t.status,score(t).toFixed(1),t.idea])],
      '数据复盘表':[['发布日期','视频标题','观看量','封面点击率(%)','完播率(%)','点赞','收藏','评论','净涨粉','自我爆款倍数','复盘感悟'],...a.reviews.map(v=>[v.date,v.title,v.views,v.click,v.finish,v.likes,v.saves,v.comments,v.followers,times(ratio(v.likes,m)),v.note])]
    };
  }
  function format(rows,csv=false){
    return (csv?'\uFEFF':'')+rows.map(row=>row.map(x=>{
      let s=String(x??'').replace(/[\r\n\t]+/g,' ');
      if(typeof x==='string' && /^\s*[=+\-@]/.test(s)) s="'"+s;
      return csv?'"'+s.replaceAll('"','""')+'"':s;
    }).join(csv?',':'\t')).join('\r\n');
  }
  function download(name,data){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));
    a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  }
  async function copy(value){
    try {await navigator.clipboard.writeText(value);}
    catch {
      const t=document.createElement('textarea');
      (document.querySelector('dialog[open]')||document.body).append(t);
      t.value=value;t.select();
      const ok=document.execCommand('copy');t.remove();
      if(!ok) throw Error('请允许浏览器复制内容，或下载文件。');
    }
  }
  Object.assign(H,{accountMeta,score,rank,median,ratio,times,manuscript,tables,format,download,copy});
})();
