importScripts('grid-ocr.js?v=fast1');
// All pixel data stays in a dedicated local browser worker.
function locate(p,w,h){
 const n=w*h,g=new Uint8Array(n),min=Math.max(26,Math.min(w,h)*.049);
 for(let i=0;i<n;i++)g[i]=(p[i*4]+2*p[i*4+1]+p[i*4+2])>>2;
 let groups=[];
 for(const limit of [17,7,35]){
  const edges=new Uint8Array(n),q=new Int32Array(n);
  for(let i=w+1;i<n;i++)if(Math.max(Math.abs(g[i]-g[i-w]),Math.abs(g[i]-g[i-1]))>=limit)edges[i]=1;
  for(let i=w;i<n;i++){
   if(!edges[i])continue;
   let end=1,x=w,y=h,r=0,b=0;q[0]=i;edges[i]=0;
   for(let j=0;j<end;j++){
    let u=q[j],xx=u%w,yy=(u/w)|0;
    x=Math.min(xx,x);y=Math.min(yy,y);r=Math.max(xx,r);b=Math.max(yy,b);
    for(let k=u-w;k<=u+w;k+=w)for(let a=k-1;a<=k+1;a++)if(edges[a]){q[end++]=a;edges[a]=0}
   }
   let W=r-x,H=b-y;
   if(W<min||H<min||W/H<.6||W/H>2.15||W>w*.52||H>h*.52||end<(W+H)*1.45)continue;
   const sides=[new Set(),new Set(),new Set(),new Set()];
   for(let j=0;j<end;j++){
    let u=q[j],xx=u%w,yy=(u/w)|0;
    if(xx<=x+3)sides[0].add(yy);if(xx>=r-3)sides[1].add(yy);
    if(yy<=y+3)sides[2].add(xx);if(yy>=b-3)sides[3].add(xx);
   }
   if(sides.filter((a,j)=>a.size>(j<2?H:W)*.64).length<3)continue;
   let row=groups.find(t=>Math.abs(t[0][2]-W)<W*.065&&Math.abs(t[0][3]-H)<H*.065);
   if(!row)groups.push([[x,y,W,H]]);
   else if(!row.some(v=>Math.abs(v[0]-x)<W*.5&&Math.abs(v[1]-y)<H*.5))row.push([x,y,W,H]);
  }
 }
 let a=groups.sort((a,b)=>b.length-a.length)[0]||[];
 return a.filter(t=>a.some(o=>o!==t&&(Math.abs(t[0]-o[0])<4||Math.abs(t[1]-o[1])<4))).sort((a,b)=>Math.abs(a[1]-b[1])<8?a[0]-b[0]:a[1]-b[1]).slice(0,180)
}
function tile(p,w,h,[x,y,W,H]){
 let u=Math.max(0,Math.round(x)),v=Math.max(0,Math.round(y)),tw=Math.min(w-u,Math.round(W)),th=Math.min(h-v,Math.round(H));
 const stride=tw+1,sz=stride*(th+1),s=new Int32Array(sz*3);
 for(let j=1;j<=th;j++){
  let r=0,g=0,b=0,idx=((j+v-1)*w+u)*4;
  for(let i=1;i<=tw;i++){
   let k=j*stride+i;r+=p[idx];g+=p[idx+1];b+=p[idx+2];idx+=4;
   s[k]=r+s[k-stride];k+=sz;s[k]=g+s[k-stride];k+=sz;s[k]=b+s[k-stride]
  }
 }
 return (scale,dy)=>{
  let l=Math.min(tw,th)*scale,feat=new Float32Array(432),offset=(th-l)/2+dy*th;
  for(let j=0;j<12;j++)for(let i=0;i<12;i++){
   let a=Math.round((tw-l)/2+i*l/12),b=Math.round((tw-l)/2+(i+1)*l/12),
   c=Math.max(0,Math.round(offset+j*l/12)),d=Math.min(th,Math.max(c+1,Math.round(offset+(j+1)*l/12)));
   let avg=t=>(s[t+d*stride+b]-s[t+c*stride+b]-s[t+d*stride+a]+s[t+c*stride+a])/Math.max(1,(b-a)*(d-c));
   let r=avg(0),g=avg(sz),blue=avg(2*sz),k=j*12+i;
   feat[k]=.3*r+.57*g+.13*blue;feat[k+144]=r-blue;feat[k+288]=g-(r+blue)*.5
  }
  let norm=0;
  for(let j=0;j<3;j++){
   const k=j*144;let mean=0,n=0;
   for(let i=0;i<144;i++)mean+=feat[k+i]/144;
   for(let i=0;i<144;i++){let t=feat[k+i]=(feat[k+i]-mean)*(i<12||i>=132||i%12===0||i%12===11?.18:1);n+=t*t}
   const z=[1,.62,.47][j]/Math.max(Math.sqrt(n),[115,160,135][j]);norm+=n*z*z;
   for(let i=0;i<144;i++)feat[k+i]*=z;
  }
  if(norm<.12)return null;
  let f=new Int16Array(432);
  for(let i=0;i<432;i++)f[i]=Math.round(feat[i]*512/Math.sqrt(norm));
  return f
 }
}
function match(p,w,h,boxes,scale,ids,vec,progress){
 let scales=scale>0?[Number(scale)]:[.8,.68,.92,.56,1,.45,.74,.86,.62];
 let indices=ids.map((id,i)=>id?i:-1).filter(i=>i>=0);
 return boxes.map((box,j)=>{
  progress(j,boxes.length);
  let get=tile(p,w,h,box),scores=new Float32Array(ids.length);
  function score(f,pool){
   if(!f)return;
   for(let z=0;z<pool.length;z++){
    let i=pool[z],s=0,k=i*432;
    for(let m=0;m<432;m++)s+=f[m]*vec[k+m];
    if(s>scores[i])scores[i]=s;
   }
  }
  for(let l of scales)score(get(l,0),indices);
  let sort=(a,b)=>scores[b]-scores[a],top=indices.slice().sort(sort).slice(0,100);
  for(let l of scales)for(let dy of [-.08,-.04,.04])score(get(l,dy),top);
  let options=top.sort(sort).slice(0,6).filter(i=>scores[i]>0).map(i=>({id:ids[i],score:Math.min(100,Math.round(scores[i]/(365*512)*100))}));
  let best=options[0]?.score||0,delta=best-(options[1]?.score||0);
  return {box,options,auto:best>=79&&delta>=6,reason:best<79?'待核对':'候选相似'}
 })
}
let index;
if(typeof self!=='undefined')self.onmessage=async({data:{pixels,w,h,boxes,scale,ids,manual,records,lean,showPreview}})=>{
 try{
  if(!boxes.length)boxes=locate(pixels,w,h);

  let notice='';
  if(!manual&&records){
   try{
    const results=await gridReader(pixels,w,h,boxes,ids,records,step=>postMessage({step}),lean,showPreview?(rows,text)=>postMessage({early:{rows,text}}):null);
    if(results){
     if(results[0]?.quick)return postMessage({results,notice:(results[0].noOCR?'文字识别暂不可用。':'省流识别。')+'仅提供图标候选和原图，未识别等级，请核对后选用。'});
     const n=results.filter(r=>!r.fragment).length,clips=results.length-n,lv=new Set(results.filter(r=>r.level).map(r=>r.fragment?r.box:r.options[0]?.id)).size,colors=results.filter(r=>r.badge==='异色').length,qty=results.filter(r=>r.amount).length;
     return postMessage({results,notice:(results[0]?.overflow?'单图最多检测 320 个彩色图标。':'')+(results[0]?.noOCR?'文字识别暂不可用。':'')+'图鉴候选 '+n+' 件，保留原图 '+clips+' 件。'+(lv?'读到 '+lv+' 个等级。':'')+(colors?colors+' 个异色标记。':'')+(qty?qty+' 项数量。':'')})
    }
   }catch(e){
    console.warn('OCR unavailable',e);
    notice='文字识别组件未能加载或运行，已改用图标匹配。请检查候选，等级需手动填写。';
   }
  }
  if(!boxes.length)return postMessage({results:[],notice});
  if(!index){
   let res=await fetch('features.bin');
   let buf=await res.arrayBuffer();if(!res.ok||buf.byteLength!==ids.length*432)throw Error('图鉴索引加载失败，请刷新重试');
   index=new Int8Array(buf)
  }
  let results=match(pixels,w,h,boxes,scale,ids,index,(j,n)=>postMessage({step:'正在本机匹配装备　'+(j+1)+' / '+n}));
  postMessage({results,notice})
 }catch(e){postMessage({error:e.message})}
};

