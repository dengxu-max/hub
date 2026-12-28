'use strict';
(() => {
  const H=window.Hub;
  const names={notes:'灵感与语料',topics:'我的话题拆解',benchmarks:'对标账号名册',breakdowns:'单篇爆款拆解',radar:'热门与需求雷达',plans:'计划排期',reviews:'作品数据复盘',kits:'引流资料包',deals:'商单与变现台账',specs:'账号规范'};
  names.watchwords='监测词';
  // 表单和导出共用字段顺序、中文标签与选项。首项为必填标题（或正文）。
  const fields={
    watchwords:[['keyword','关键词'],['platform','平台'],['enabled','启用','check'],['evaluation','备注/体检结论'],['date','更新日期'],['updatedAt','更新时间']],
    notes:[['text','正文（用 #标签 增删分类）','area'],['type','类型',['灵感','语料']]],
    topics:[['title','话题母题'],['tags','标签'],['pain','观众痛点 / 讨论起点','area'],
      ['material','我的真实经历与原话素材（标明假设和外部启发）','area'],['source','参考来源','area']],
    angles:[['name','视角名称'],['purpose','适合目的 / 备注'],['say','具体怎么说','area'],['firstLine','开口第一句','area']],
    benchmarks:[['name','博主名称'],['platform','平台与方向'],['url','主页链接','url'],
      ['persona','1. 人设与受众 · 她是谁、说给谁听','area'],['highlight','2. 我重点学她什么 · 核心表达与选题长板','area'],
      ['fans','粉丝量'],['likesAndSaves','获赞与收藏'],['region','地区'],['average','非置顶点赞中位数','decimal'],['income','3. 变现画像 · 常接商单 / 自有产品','area'],
      ['avoid','4. 清醒避坑 · 不学什么 / 局限','area'],['verifyNote','核对范围与进度备注','area']],
    breakdowns:[['title','作品标题'],['benchmarkId','关联对标博主','benchmarks'],['sampleType','样本类型',H.sampleTypes],
      ['brand','涉及品牌 / 变现产品'],['takeaway','一句话可抄重点','area'],['likes','本篇点赞数','number'],
      ['saves','收藏数','number'],['commentsCount','评论数','number'],['baseline','平时基准赞数（留空随博主）','decimal'],
      ['url','原帖链接','url'],['cover','1. 门面钩子 · 标题套路与封面画面 / 大字','area'],
      ['hook','2. 黄金前 3 秒 · 开口第一句与真人状态','area'],['rhythm','3. 中段推进 / 商单丝滑转折点','area'],
      ['questions','4. 评论区真金白银 · 高赞共鸣、追问与异议','area'],
      ['myTopic','落到我身上 · 我能延伸做什么话题 & 换角度怎么说','area'],['transcript','口播逐字稿','area'],['verifyNote','核对范围与进度备注','area']],
    radar:[['title','话题/需求标题'],['platform','来源平台','platform'],['date','发现日期','date'],['heat','热度表现'],
      ['paid','是否有变现/付费信号','check'],['pain','评论区真实痛点 / 求购信号','area'],['angle','我的切入角度','area'],['url','参考链接','url']],
    plans:[['title','计划标题'],['tags','自定义标签'],['specId','关联账号规范','specs'],['date','计划发布日期','date'],
      ['status','当前状态',H.statuses],['nature','这件事的性质',H.nature],['scope','体量检查',H.scope],['goal','止损线 / 预期目标'],
      ['cover','封面两行大字','area'],['titles','备选标题（每行一个）','area'],['commentGuide','置顶评论互动引导语','area'],['topics','#话题标签','area'],
      ['reference','创作参考','area'],['body','正文','area']],
    reviews:[['title','作品标题'],['date','发布日期','date'],['views','播放/阅读量','number'],['rates','点击率/完播率备注'],
      ['likes','点赞数','number'],['saves','收藏数','number'],['comments','评论数','number'],['followers','净涨粉','signed'],
      ['note','实验复盘结论（验证了什么？下一步放大还是调整？）','area']],
    kits:[['name','资料包名称'],['trigger','发放触发词/适用视频'],['message','发送话术与网盘/文档链接','area']],
    deals:[['name','品牌/项目名称'],['type','变现类型',['商单广告','数字产品·模板售卖','买手带货','其他']],
      ['amount','金额（元）','money'],['date','交稿或发布日','date'],['status','状态',H.stages],['remark','合作备注','area']],
    specs:[['name','账号或专栏名称'],['persona','给谁看 & 一句话人设','area'],['ratio','封面固定比例'],['style','固定色调与字体规则'],
      ['form','固定拍摄/呈现形式','area'],['bio','主页简介定稿','area']]
  };
  const filled=x=>x!=='' && x!=null;
  const ratio=(v,base)=>filled(v)&&Number.isFinite(+v)&&base>0?v/base:null;
  function median(list){
    const v=list.map(x=>x.likes).filter(filled).map(Number).filter(Number.isFinite).sort((a,b)=>a-b);
    const n=v.length;
    return n?(v[(n-1)>>1]+v[n>>1])/2:0;
  }
  const baseline=(x,d)=>filled(x.baseline)?x.baseline:d.benchmarks.find(b=>b.id===x.benchmarkId)?.average;
  const multiple=(x,d)=>ratio(x.likes,baseline(x,d));
  const saveRatio=x=>filled(x.saves)&&x.saves>=0&&x.likes>0?(x.savesApprox?'约':'')+Number((100*x.saves/x.likes).toFixed(1))+'%':'';
  const brands=(x,d)=>[...new Set(d.breakdowns.filter(a=>a.benchmarkId===x.id).map(a=>a.brand?.trim()).filter(Boolean))];
  function totals(deals){
    const sum=stage=>deals.filter(x=>x.status===stage).reduce((s,x)=>s+Math.round((Number(x.amount)||0)*100),0)/100;
    return {paid:sum(H.stages[3]),due:sum(H.stages[2]),active:deals.filter(x=>x.status!==H.stages[3]).length};
  }
  function columns(key,d){
    const cols=fields[key].map(([k,label,type])=>[label,x=>{
      if(type==='specs'||type==='benchmarks')return d[type].find(y=>y.id===x[k])?.name;
      if(type==='check')return x[k]?'是':'否';
      if(k==='saves'&&x.savesApprox)return '约'+x.saves;
      if(k==='sampleType')return x.sampleType||H.sampleTypes[0];
      if(key==='topics'&&k==='tags')return H.topicTags(x).join(' ');
      if(k==='baseline')return baseline(x,d);
      return x[k];
    }]);
    if(key==='notes')cols.push(['日期',x=>x.date],['标签',x=>H.tags(x.text).join(' ')],['置顶',x=>x.pinned?'是':'否']);
    if(key==='plans')H.checks.forEach((label,i)=>cols.push([label,x=>x.checks?.[i]?'完成':'待办']));
    if(key==='topics'){
      cols.push(['日期',x=>x.date],['创建时间',x=>x.created],['角度数',x=>x.angles.length]);
      const count=d.topics.reduce((n,t)=>Math.max(n,t.angles.length),0);
      for(let i=0;i<count;i++)for(const [field,label] of fields.angles)
        cols.push(['角度 '+(i+1)+' · '+label,x=>x.angles[i]?.[field]]);
    }
    if(key==='benchmarks')cols.push(['最近同步日期',x=>x.lastSyncedAt],['关联品牌 / 产品（不代表已确认合作）',x=>brands(x,d).join('、')]);
    if(key==='breakdowns')cols.push(['转写日期',x=>x.transcribedAt],['藏赞比',saveRatio],['平时的倍数',x=>multiple(x,d)?.toFixed(1)]);
    if(key==='reviews'){
      const m=median(d.reviews);
      cols.push(['平时的倍数',x=>ratio(x.likes,m)?.toFixed(1)]);
    }
    return cols;
  }
  function tables(d){
    return Object.fromEntries(H.keys.map(k=>{
      const cols=columns(k,d);
      return [names[k],[cols.map(c=>c[0]),...d[k].map(x=>cols.map(([,get])=>get(x)))]];
    }));
  }
  function entry(key,x,cols,level){
    const h='#'.repeat(level);
    const title=key==='notes'?[x.date,x.type].filter(Boolean).join(' · '):x.title||x.name||x.keyword;
    const parts=[h+' '+(title||names[key])];
    for(const [label,get] of cols.slice(1)){
      const v=get(x);
      if(!filled(v) || key==='notes'&&['日期','类型'].includes(label) || key==='plans'&&['正文',...H.checks].includes(label))continue;
      parts.push('**'+label+'**  \n'+String(v).replace(/\n/g,'  \n'));
    }
    if(key==='notes')parts.push(x.text);
    if(key==='plans'){
      parts.push(h+'# 正文',x.body||'',h+'# 发布前检查',H.checks.map((c,i)=>'- ['+(x.checks?.[i]?'x':' ')+'] '+c).join('\n'));
    }
    return parts.join('\n\n');
  }
  const manuscript=(x,d=H.seed())=>entry('plans',x,columns('plans',d),1)+'\n';
  function markdown(d){
    const parts=['# 自媒体跨端工作台'];
    for(const key of H.keys){
      const cols=columns(key,d);
      parts.push('## '+names[key]);
      for(const x of d[key])parts.push(entry(key,x,cols,3));
    }
    return parts.join('\n\n')+'\n';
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
  Object.assign(H,{fields,names,filled,median,ratio,baseline,multiple,saveRatio,brands,totals,tables,markdown,manuscript,format,download,copy});
})();
