'use strict';
(() => {
  const H=window.Hub, defaults={repo:'',token:'',pin:'',site:''};
  const get=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('xhs.'+k))??fallback;}catch{return fallback;}};
  const put=(k,v)=>localStorage.setItem('xhs.'+k,JSON.stringify(v));
  function encode(s) {
    const bytes=new TextEncoder().encode(s);
    let bin='';
    for(let i=0;i<bytes.length;i+=8192) bin+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(bin);
  }
  function decode(s) {
    return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
  }
  const check=c=>/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(c.repo) && !/\/\.{1,2}$/.test(c.repo) && typeof c.token==='string' && c.token.trim() && (!c.pin||/^\d{4}$/.test(c.pin));
  // 仅持久化密文和不可导出的浏览器密钥。同源脚本仍需受信任。
  async function vault(action,value){
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('xhs.hub',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('connection');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(req.result);
    });
    try{
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('connection',action==='get'?'readonly':'readwrite');
        const store=tx.objectStore('connection');
        const req=action==='put'?store.put(value,'config'):store[action]('config');
        tx.oncomplete=()=>resolve(req.result);
        tx.onabort=()=>reject(tx.error);
      });
    }finally{db.close();}
  }
  async function remember(c){
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(c)));
    await vault('put',{key,iv,encrypted});
    localStorage.removeItem('xhs.config');
  }
  let config={...defaults,...get('config',{})},mode='',sha='',etag='',linkError='',memoryOnly=false;
  if(!config.site)config.site=defaults.site;
  let incoming;
  if(location.hash.startsWith('#sync=')){
    const raw=location.hash.slice(6);
    history.replaceState(null,'',location.pathname+location.search);
    try {
      const c=JSON.parse(decode(decodeURIComponent(raw)));
      if(!check(c)||location.protocol!=='https:') throw Error();
      incoming={repo:c.repo,token:c.token};
      if(!H.shellOnly){
        config={...defaults,...incoming,pin:config.pin};
        put('trial',false);
      }
    } catch {linkError='手机链接无效，请在自己的安全网址重新生成。';}
  }
  async function restoreConfig(){
    try{
      const saved=await vault('get');
      if(saved){
        const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:saved.iv},saved.key,saved.encrypted);
        const c=JSON.parse(new TextDecoder().decode(bytes));
        if(!check(c))throw Error();
        config={...defaults,...c};
      }
      if(incoming)config={...defaults,...incoming,pin:config.pin};
      if(incoming||(!saved&&check(config)))await remember(config);
    }catch{
      if(incoming)config={...defaults,...incoming,pin:config.pin};
      memoryOnly=true;
    }
    incoming=null;
  }
  async function request(url,opts={},timeout=25000) {
    try {return await fetch(url,{cache:'no-store',redirect:'error',...opts,...(timeout?{signal:AbortSignal.timeout(timeout)}:{})});}
    catch {throw Error('连接失败，请检查网络或本机助手是否已启动。');}
  }
  async function local(route,options={},timeout) {
    const r=await request('/api/'+route,options,timeout);
    let value;
    try {value=await r.json();}catch {throw Error('没有收到本机助手的数据。');}
    if(!r.ok) throw Error(value.error||'本机操作失败。');
    if(route==='data') etag=r.headers.get('etag')||'';
    return value;
  }
  async function github(body) {
    const base='https://api.github.com/repos/'+config.repo+'/contents/data/hub-data.json';
    const r=await request(base+(body?'':'?ref=main'),{
      method:body?'PUT':'GET',headers:{Authorization:'Bearer '+config.token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined
    });
    if([409,422].includes(r.status)) throw Error('云端版本有变化。请先下载备份，刷新后手动合并两边的修改。');
    if(r.status===404) throw Error('找不到私密仓库或数据文件，请核对权限，并先在电脑完成首次推送。');
    if(!r.ok) throw Error([401,403].includes(r.status)?'请检查云端连接口令和仓库内容的读写权限。':'云端暂时无法处理，请稍后再试。');
    return r.json();
  }
  const timeKey=()=>mode+'.time.'+(mode==='cloud'?config.repo:defaults.repo);
  const mark=stamp=>put(timeKey(),stamp||new Date().toISOString());
  async function read() {
    let data;
    if(mode==='local') data=await local('data');
    else if(mode==='cloud') {
      const result=await github();
      if(!result.content) throw Error('云端数据过大或为空，请用电脑检查。');
      try {data=JSON.parse(decode(result.content));}catch{throw Error('云端数据格式异常，请先检查数据文件。');}
      data=H.normalize(data);
      if(!data) throw Error('云端数据格式异常，请检查文件。');
      sha=result.sha;mark();
    } else {
      try {data=JSON.parse(localStorage.getItem('xhs.sandbox')??'null');}
      catch {throw Error('浏览器缓存无法读取，已保留原始内容。');}
      data=data===null?H.seed():H.normalize(data);
      if(data)put('sandbox',data);
    }
    if(!H.valid(data)) throw Error('数据格式不完整，请检查备份。');
    return data;
  }
  async function save(data) {
    if(!H.valid(data)) throw Error('数据不完整，暂未写入。');
    if(mode==='trial') return put('sandbox',data);
    if(mode==='local') return local('data',{method:'POST',headers:{'Content-Type':'application/json','If-Match':etag},body:JSON.stringify(data)});
    if(!sha) throw Error('请先读取云端数据。');
    const result=await github({message:'chore: 同步工作台数据 '+H.date(),content:encode(JSON.stringify(data,null,2)+'\n'),branch:'main',sha});
    sha=result.content.sha;mark();
  }
  H.storage={
    get mode(){return mode;}, get config(){return {...config};},get linkError(){return linkError;},
    get memoryOnly(){return memoryOnly;},
    get time(){return get(timeKey(),'');}, get,put,encode,decode,read,save,
    async detect(){
      await restoreConfig();
      if(H.shellOnly)return mode='cloud';
      if(/^https?:$/.test(location.protocol)){
        try{if((await local('ping',{},1800)).mode==='local') return mode='local';}catch{}
      }
      return mode=get('trial',!config.token && location.protocol==='file:')?'trial':'cloud';
    },
    async configure(c) {
      if(!check(c)) throw Error('请填写“用户名/仓库名”、连接口令，锁屏密码可留空或填四位数字。');
      const next={repo:c.repo,token:c.token,pin:c.pin||'',site:c.site||defaults.site};
      try{await remember(next);}catch{throw Error('请允许浏览器使用网站存储，或退出无痕模式再连接。');}
      config=next;
    },
    useTrial(yes){put('trial',yes);},
    async forget(){
      if(!memoryOnly)await vault('delete');
      localStorage.removeItem('xhs.config');put('trial',false);
    },
    async collect(route,payload){
      if(mode!=='local'||!['transcribe','sync-benchmark'].includes(route))throw Error('请从电脑本机工作台打开。');
      const result=await local(route,{method:'POST',headers:{'Content-Type':'application/json','If-Match':etag},
        body:JSON.stringify(payload)},0);
      // 重新读取完整快照和对应 ETag，包括运行期间其他窗口追加的记录。
      try{return {entry:result.entry,data:await read()};}
      catch{throw Error('已写入本机，但读取新版本失败。请刷新页面，避免重复操作。');}
    },
    async mobileLink(){
      if(mode!=='local')throw Error('请从本机工作台打开。');
      const result=await local('mobile-link',{method:'POST'});
      if(result.site!==defaults.site||result.repo!==defaults.repo)throw Error('手机连接地址不匹配。');
      return result;
    },
    link(c) {
      if(!check(c)) throw Error('请先填写正确的仓库名和云端连接口令。');
      let url;
      try {url=new URL(c.site||location.href);}catch{throw Error('请填写手机可访问的工作台网址。');}
      if(url.protocol!=='https:'||url.username||url.password) throw Error('请填写自己信任的在线工作台网址，须以 https:// 开头。');
      url.hash='sync='+encodeURIComponent(encode(JSON.stringify({repo:c.repo,token:c.token})));
      return url.href;
    },
    async sync(){
      if(mode==='local') mark((await local('sync',{method:'POST',headers:{'If-Match':etag}},0)).syncedAt);
      return read();
    }
  };
})();
