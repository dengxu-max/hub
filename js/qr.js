'use strict';
// 固定使用第 15 版、低纠错等级的字节模式。只在本机内存内排版，不会请求外部制码服务。
(() => {
  const size=77;
  function multiply(a,b){
    let value=0;
    for(;b;b>>=1){
      if(b&1)value^=a;
      a=(a<<1)^((a&128)?0x11d:0);
    }
    return value;
  }
  function remainder(block) {
    let poly=[1],root=1;
    for(let i=0;i<22;i++){
      const next=[...poly,0];
      poly.forEach((n,k)=>next[k+1]^=multiply(n,root));
      poly=next;root=multiply(root,2);
    }
    const result=Array(22).fill(0);
    for(const x of block){
      const factor=result.shift()^x;
      result.push(0);
      for(let j=0;j<22;j++)result[j]^=multiply(factor,poly[j+1]);
    }
    return result;
  }
  function codewords(bytes){
    const bits=[];
    function append(n,count){
      for(let i=count-1;i>=0;i--)bits.push(n>>>i&1);
    }
    append(4,4);append(bytes.length,16);
    for(const b of bytes)append(b,8);
    append(0,4);
    const words=[];
    for(let i=0;i<bits.length;i+=8)words.push(bits.slice(i,i+8).reduce((v,b)=>v*2+b,0));
    for(let i=0;words.length<523;i++)words.push(i%2?17:236);
    const blocks=Array.from({length:6},(_,i)=>words.splice(0,i===5?88:87));
    const ecc=blocks.map(remainder);
    const output=[];
    for(const list of [blocks,ecc])for(let i=0;i<list[5].length;i++)for(const block of list)if(i<block.length)output.push(block[i]);
    return output;
  }
  function bch(data,n,poly){
    let value=data;
    for(let i=0;i<n;i++)value=(value<<1)^((value>>(n-1))?poly:0);
    return data<<n|value;
  }
  function matrix(bytes){
    const words=codewords(bytes);
    const m=Array.from({length:size},()=>Array(size).fill(null));
    const set=(x,y,v)=>{if(m[y]&&x>=0&&x<size)m[y][x]=Number(v);};
    function square(cx,cy,r,light){
      for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)set(cx+x,cy+y,!light.includes(Math.max(Math.abs(x),Math.abs(y))));
    }
    for(let i=0;i<size;i++){set(6,i,!(i%2));set(i,6,!(i%2));}
    for(const [x,y] of [[3,3],[73,3],[3,73]])square(x,y,4,[2,4]);
    for(const x of [6,26,48,70])for(const y of [6,26,48,70]){
      if(x===6&&(y===6||y===70)||x===70&&y===6)continue;
      square(x,y,2,[1]);
    }
    const version=bch(15,12,0x1f25);
    for(let i=0;i<18;i++){
      const x=size-11+i%3,y=Math.floor(i/3),v=version>>i&1;
      set(x,y,v);set(y,x,v);
    }
    // 等级 L，掩码 0
    const format=bch(8,10,0x537)^0x5412;
    for(let i=0;i<15;i++){
      const v=format>>i&1;
      if(i<8){set(8,i<6?i:i+1,v);set(size-1-i,8,v);}
      else{set(i===8?7:14-i,8,v);set(8,size-15+i,v);}
    }
    set(8,size-8,1);
    let index=0,up=true;
    for(let right=size-1;right>0;right-=2){
      if(right===6)right--;
      for(let i=0;i<size;i++){
        const y=up?size-1-i:i;
        for(const x of [right,right-1])if(m[y][x]===null){
          const bit=words[index>>3]>>(7-index%8)&1;
          set(x,y,bit^Number((x+y)%2===0));index++;
        }
      }
      up=!up;
    }
    if(index!==655*8+3)throw Error('二维码生成失败，请直接复制链接。');
    return m;
  }
  Hub.qr=url=>{
    const bytes=new TextEncoder().encode(url);
    if(bytes.length>520)return '<p>链接较长，请直接复制到手机。</p>';
    const m=matrix(bytes);
    let path='';
    m.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)path+='M'+x+' '+y+'h1v1h-1z';}));
    return '<svg role="img" aria-label="手机免输配置二维码" class="qr" viewBox="-4 -4 85 85" shape-rendering="crispEdges"><rect x="-4" y="-4" width="85" height="85" fill="white"/><path fill="black" d="'+path+'"/></svg>';
  };
})();
