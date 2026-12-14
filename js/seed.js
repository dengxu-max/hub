'use strict';
(() => {
  const accounts = {ai_account:['频道一','私人云端空间'],fitness_account:['频道二','私人云端空间']};
  const platforms = ["小红书低粉热帖","TikTok / YouTube 海外风向","Reddit / 豆瓣真实痛点","抖音 / B站热门"];
  const shots = ["🙂 真人对镜聊感受","💻 转拍电脑屏幕成品","🌿 生活动作过渡","💬 结尾互动抛问题"];
  const statuses = ["待写","制作中","待发布","已发布","放弃"];
  const date = (d = new Date()) => [d.getFullYear(), d.getMonth()+1, d.getDate()].map(x => String(x).padStart(2,'0')).join('-');
  const empty = () => ({radar:[],benchmarks:[],breakdowns:[],topics:[],pendingInbox:[],reviews:[]});
  const valid = data => data?.version===1 && Object.keys(accounts).every(id => {
    const meta=data.accountMeta?.[id];
    if(meta!=null && (!Array.isArray(meta)||meta.length!==2||!meta.every(v=>typeof v==='string')))return false;
    return Object.keys(empty()).every(key => {
      const list=data.accounts?.[id]?.[key];
      return Array.isArray(list) && list.every(x=>x && typeof x.id==='string') && new Set(list.map(x=>x.id)).size===list.length;
    });
  });
  function seed(){return {version:1,accounts:{ai_account:empty(),fitness_account:empty()}};}
  const core = {shellOnly:true,date,accounts,platforms,shots,statuses,seed,valid,empty};
  if(typeof module!=='undefined') module.exports=core;
  else window.Hub=core;
})();
