'use strict';
(() => {
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const searchIcon='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>';
  function rich(text){
    return String(text??'').split(/(https?:\/\/[^\s<>"'，。！？、；（）【】]+)/gi).map((s,i)=>{
      if(i%2){
        try{
          const url=new URL(s);
          return '<a target="_blank" rel="noopener noreferrer" href="'+escape(url.href)+'">'+escape(s)+'</a>';
        }catch{}
      }
      return escape(s);
    }).join('');
  }
  Object.assign(window.Hub,{escape,rich,searchIcon});
})();
