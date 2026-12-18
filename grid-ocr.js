function shapeVector(px,stride,[x,y,w,h]){
 let l=w,t=h,r=-1,b=-1;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=((j+y)*stride+x+i)*4;
  if(Math.max(px[k],px[k+1],px[k+2])*px[k+3]<48*255)continue;
  if(i<l)l=i;if(i>r)r=i;if(j<t)t=j;if(j>b)b=j
 }
 const v=new Float32Array(192),out=new Int8Array(192);
 if(r-l<3||b-t<3)return out;
 const span=Math.max(b-t,r-l)+1,dx=(span-r-l)/2,dy=(span-b-t)/2;
 for(let j=t;j<=b;j++)for(let i=l;i<=r;i++){
  const k=((j+y)*stride+x+i)*4,a=px[k+3]/255;
  const R=px[k]*a,G=px[k+1]*a,B=px[k+2]*a;
  const u=Math.max(R,G,B);
  if(u<22)continue;
  const p=Math.floor((j+dy)*8/span)*8+Math.floor((i+dx)*8/span);
  v[p]+=.45*u+.55*Math.min(190,3*u);
  v[p+64]+=(R-B)*.65;v[p+128]+=(G-(R+B)*.5)*.7
 }
 const z=260/(Math.hypot(...v)||1);
 for(let i=0;i<v.length;i++)out[i]=Math.max(-127,Math.min(127,Math.round(z*v[i])));
 return out
}
const gridReader=(()=>{
// Detect inventory cards with saturated gold / purple panels and captions.
function cardLayout(p,w,h,[x,y,b,d]){
 if(b<22||d<22||b/d<.84||b/d>1.2||x<0||x+b>w||y<0||y+d>h)return;
 let gold=0,purple=0,total=0,ribbon=0;
 for(let j=3;j<d-3;j+=3)for(let i=3;i<b-3;i+=3){
  const k=((j+y)*w+x+i)*4,R=p[k],G=p[k+1],B=p[k+2];total++;
  if(R>205&&G>138&&B<56)gold++;
  if(R>68&&B>70&&G<R*.62&&Math.abs(R-B)<.24*R)purple++;
  if(i/b-j/d>.64&&((G>R*1.12&&G>B*1.6)||(R>G*2&&R>B*2)))ribbon++
 }
 if(Math.max(gold,purple)<total*.20)return;
 return {gold:gold>purple,badge:ribbon>total*.018}
}
function maskedIcon(p,w,[x,y,b,d],layout){
 const a=new Uint8ClampedArray(b*d*4),mask=new Uint8Array(b*d);
 const queue=new Int32Array(b*d);
 let bottom=0,middle=0;
 for(let j=3;j<d-3;j++)for(let i=3;i<b-3;i++){
  const n=j*b+i,k=((y+j)*w+x+i)*4,r=p[k],g=p[k+1],z=p[k+2];
  if(layout.gold){
   if(r<115&&i>b*.2&&i<b*.8){
    if(j>d*.84)bottom++;
    if(j>d*.8&&j<d*.885)middle++
   }
   if((r>136&&g>.54*r&&z<r*.21)||(layout.badge&&i/b-j/d>.53))continue
  }else if(r>68&&z>70&&g<r*.62&&Math.abs(r-z)<.24*r)continue;
  mask[n]=1
 }
 if(bottom>b*d*.007&&middle<b*d*.005)mask.fill(0,Math.ceil(d*.826)*b);
 for(let n=0;n<mask.length;n++){
  if(!mask[n])continue;
  let end=1;queue[0]=n;mask[n]=0;
  for(let i=0;i<end;i++)for(let j=queue[i]-b;j<=queue[i]+b;j+=b)
   for(let k=j-1;k<=j+1;k++)if(mask[k]){mask[k]=0;queue[end++]=k}
  if(end<=b*d*.002)continue;
  for(let i=0;i<end;i++){
   const t=queue[i],k=((y+Math.floor(t/b))*w+x+t%b)*4;
   a[t*4]=p[k];a[t*4+1]=p[k+1];a[t*4+2]=p[k+2];a[t*4+3]=255
  }
 }
 return shapeVector(a,b,[0,0,b,d])
}
// Straighten the diagonal level ribbon and isolate white type below each icon.
function textPatch(p,w,h,[x,y,b,d],badge=false){
 const scale=badge?2:1,W=Math.round(b*(badge?.56:1.06)*scale),H=Math.round(d*(badge?.17:(b<80?.26:.188))*scale);
 const a=new Uint8Array(W*H);
 let l=W,r=0,t=H,f=0,ink=0;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  let X,Y;
  if(badge){
   X=x+b*.825+(i-W/2-j+H/2)*Math.SQRT1_2/scale;
   Y=y+d*.175+(i-W/2+j-H/2)*Math.SQRT1_2/scale
  }else{X=x+Math.round((b-W)/2)+i;Y=y+d+1+j}
  if(X<0||Y<0||X>=w||Y>=h)continue;
  const k=(Math.floor(Y)*w+Math.floor(X))*4;
  const white=k=>Math.min(p[k],p[k+1],p[k+2]);
  const u=X%1,v=Y%1;
  const light=badge?(1-v)*((1-u)*white(k)+u*white(k+4))+v*((1-u)*white(k+w*4)+u*white(k+w*4+4)):white(k);
  a[j*W+i]=Math.max(0,light-(badge?55:30));
  if(light<(badge?142:125))continue;
  l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);f=Math.max(f,j);ink++
 }
 if(ink<12||r-l<7||f-t<4||ink>W*H*.56)return;
 const pad=Math.max(1,Math.round((f-t)*.15)),height=f-t+1+2*pad,width=r-l+1+2*pad;
 const out=new Uint8Array(height*width);
 for(let j=t;j<=f;j++)for(let i=l;i<=r;i++)
  out[(j-t+pad)*width+i-l+pad]=255-Math.min(255,a[j*W+i]*(badge?1.45:1.15));
 for(let j=0;j<height;j++)for(let i=0;i<width;i++)
  if(i<pad||i>=width-pad||j<pad||j>=height-pad)out[j*width+i]=255;
 return {pixels:out,width,height,badge}
}
function countPatch(p,w,[x,y,b,d]){
 const l=Math.floor(b*.18),t=Math.floor(d*.827),width=Math.floor(b*.64),height=Math.floor(d*.15);
 let ink=0,start=width,end=-1;
 const img=new Uint8Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const k=((y+t+j)*w+x+l+i)*4,r=Math.min(255,Math.max(p[k],p[k+1],p[k+2])*2.5);
  img[j*width+i]=r;
  if(r<110){ink++;start=Math.min(start,i);end=Math.max(end,i)}
 }
 if(ink<14||ink>width*height*.3||Math.abs((start+end)/2-width/2)>width*.10)return;
 const W=end-start+7,out=new Uint8Array(W*height).fill(255);
 for(let j=0;j<height;j++)out.set(img.subarray(j*width+start,j*width+end+1),j*W+3);
 return {width:W,height,pixels:out}
}
function dictionary(bytes){
 const marker=new TextEncoder().encode('character');
 for(let i=bytes.length-marker.length-2;i>=Math.max(0,bytes.length-60000);i--){
  if(bytes[i]!==marker[0]||!marker.every((n,j)=>bytes[i+j]===n)||bytes[i+marker.length]!==18)continue;
  let k=i+marker.length+1;
  while(bytes[k++]&128){}
  return ['',...new TextDecoder().decode(bytes.subarray(k)).split('\n'),' ']
 }
 throw Error('OCR 字典缺失')
}
async function decodeText({session,chars},patch){
 const {width:w,height:h,pixels:p}=patch;
 const W=Math.min(480,Math.ceil(w*48/h)),stride=Math.max(96,Math.ceil(W/8)*8);
 const n=stride*48,input=new Float32Array(3*n);
 for(let y=0;y<48;y++)for(let x=0;x<W;x++){
  const a=Math.max(0,(x+.5)*w/W-.5),b=Math.max(0,(y+.5)*h/48-.5);
  const i=Math.floor(a),j=Math.floor(b),l=Math.min(w-1,i+1),m=Math.min(h-1,j+1);
  const s=a-i,t=b-j;
  const v=((p[j*w+i]*(1-s)+p[j*w+l]*s)*(1-t)+(p[m*w+i]*(1-s)+p[m*w+l]*s)*t)/127.5-1;
  input[y*stride+x]=input[n+y*stride+x]=input[2*n+y*stride+x]=v
 }
 const feed=new ort.Tensor('float32',input,[1,3,48,stride]);
 const out=(await session.run({[session.inputNames[0]]:feed}))[session.outputNames[0]];
 const {data,dims}=out,size=dims.at(-1);
 if(size!==chars.length)throw Error('OCR 字典与模型不符');
 let text='',prob=0,count=0,last=0;
 for(let i=0;i<data.length;i+=size){
  let best=0;
  for(let j=1;j<size;j++)if(data[i+j]>data[i+best])best=j;
  if(best&&best!==last){text+=chars[best];prob+=data[i+best];count++}
  last=best
 }
 out.dispose?.();feed.dispose?.();
 return {text:text.trim(),confidence:prob/Math.max(1,count)}
}
let cached;
async function readAsset(name,step){
 // Store only validated, versioned public binaries. Never persist inventory input.
 const hashes={
  'categories.bin':'b410cc151e0b8bb4509d0194e7a1f3765b535f0da92c0126a42a04ce0e5e8c2c',
  'ocr/rec.onnx':'48fc40f24f6d2a207a2b1091d3437eb3cc3eb6b676dc3ef9c37384005483683b',
  'ocr/ort-wasm-simd.wasm':'6783fcd6647ce1b426a527c31412a9c40894552faa609e9c931b3239a3438071',
  'compact.bin':'2e07aa4b466cf4833f9b49aedd3c9f17dd2e687e20ae2051f4c9b6e0262ed488',
  'objects.bin':'fc70e96c0196d4360dbf2988873482d8cb14a7c20ba3c1a50e91e11804f7f14e'
 };
 const lengths={'categories.bin':2246016,'ocr/rec.onnx':10857958,'ocr/ort-wasm-simd.wasm':10551547,'compact.bin':3369024,'objects.bin':29212};
 const key=name+'?asset='+hashes[name];
 async function valid(bytes){
  if(bytes.length!==lengths[name])return false;
  if(!globalThis.crypto?.subtle)return true;
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===hashes[name]
 }
 let cache;
 try{
  cache=await caches.open('pubg-poster-public-models-1');
  const hit=await cache.match(key);
  if(hit){
   const bytes=new Uint8Array(await hit.arrayBuffer());
   if(await valid(bytes)){step(bytes.length,false,true);return bytes}
   await cache.delete(key)
  }
 }catch{}
 let delivered=0;
 for(let attempt=0;attempt<2;attempt++){
  const controller=new AbortController();
  let timer;
  function arm(){clearTimeout(timer);timer=setTimeout(()=>controller.abort(),30000)}
  try{
   arm();
   const packed=name.endsWith('.wasm')&&typeof DecompressionStream==='function'&&!attempt;
   const url=packed?'ocr/runtime-gzip.bin':name;
   const res=await fetch(url,{signal:controller.signal,cache:attempt?'reload':'default'});
   if(!res.ok)throw Error('识别资源不可用');
   let stream=res.body;
   if(!stream)stream=new Blob([await res.arrayBuffer()]).stream();
   if(packed)stream=stream.pipeThrough(new DecompressionStream('gzip'));
   const reader=stream.getReader(),bytes=new Uint8Array(lengths[name]);let total=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    arm();bytes.set(value,total);total+=value.length;
    if(total>delivered){step(total-delivered);delivered=total}
   }
   if(!await valid(bytes))throw Error('识别资源校验失败');
   if(cache)try{await cache.put(key,new Response(bytes))}catch{}
   return bytes
  }catch(e){
   controller.abort();
   if(attempt)throw e;
   step(0,true)
  }finally{clearTimeout(timer)}
 }
}
async function loadEngine(progress){
 if(cached)return cached;
 progress('正在加载本地文字识别组件…');
 if(typeof ort==='undefined')importScripts('ocr/ort.wasm.min.js');
 ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;
 let bytes=0,last=-1,cachedCount=0;
 function step(n,retry,hit){
  if(retry){progress('连接中断，正在自动重试…');return}
  if(hit)cachedCount++;
  bytes+=n;const pct=Math.floor(100*bytes/21409505);
  if(pct!==last){last=pct;progress((cachedCount===2?'已从本机读取文字模型':'正在准备文字模型')+'　'+pct+'%')}
 }
 const [model,wasm,shapes]=await Promise.all([readAsset('ocr/rec.onnx',step),readAsset('ocr/ort-wasm-simd.wasm',step),shapesOnly||readAsset('categories.bin',()=>{})]);
 progress('正在准备文字识别…');
 const url=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
 ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':url};
 try{
  const chars=dictionary(model);
  const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
  return cached={session,chars,shape:new Int8Array(shapes.buffer)}
 }finally{URL.revokeObjectURL(url)}
}
function key(s){
 return (s||'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'')
}
function labels(r){
 const keys=[key(r.name)];
 if(keys[0].includes('berylm762'))keys.push(keys[0].replace('berylm762','m762'));
 if(r.series==='异色')keys.push(key(r.name.replace(/\s+-\s+[^（(]+/,' ')));
 // Some inventory exporters translate SCRAP by its gear icon.
 if(r.en==='SCRAP'&&r.sub==='货币')keys.push('齿轮币');
 return keys
}
function ribbonPatch(p,w,h,box,offset=.216,size=.174,th=95){
 const [x,y,b,d]=box;
 const W=100,H=Math.round(size*160),a=new Uint8Array(W*H);
 let l=W,r=-1,t=H,f=-1;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const X=x+b*(1-offset+(i-W*.5-j+H*.5)*Math.SQRT1_2/160);
  const Y=y+d*(offset+(i-W*.5+j-H*.5)*Math.SQRT1_2/160);
  if(X<x+2||Y<y+2||X>x+b-3||Y>y+d-3)continue;
  const k=(Math.floor(Y)*w+Math.floor(X))*4;
  const val=k=>Math.min(p[k],p[k+1],p[k+2]),u=X%1,v=Y%1;
  const tone=(1-v)*((1-u)*val(k)+u*val(k+4))+v*((1-u)*val(k+w*4)+u*val(k+w*4+4));
  a[j*W+i]=Math.min(255,Math.max(0,(tone-th)*2.5));
  if(tone<149)continue;
  l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);f=Math.max(f,j)
 }
 if(f-t<6||r-l<15)return null;
 const width=r-l+9,height=f-t+9,pixels=new Uint8Array(width*height).fill(255);
 for(let j=t;j<=f;j++)for(let i=l;i<=r;i++)pixels[(j-t+4)*width+i-l+4]=255-a[j*W+i];
 return {width,height,pixels}
}
function lastDigit(patch,portion=.63){
 const {width:w,height:h,pixels:a}=patch;
 const start=Math.floor(w*portion),width=w-start+5;
 const pixels=new Uint8Array(h*width).fill(255);
 for(let j=0;j<h;j++)pixels.set(a.subarray(j*w+start,(j+1)*w),j*width+5);
 return {width,height:h,pixels}
}
function cornerNumber(p,w,[x,y,b,d],low=110){
 const l=Math.round(b*.22),r=b-1,t=Math.round(d*.79);
 const W=r-l,H=d-1-t,buf=new Uint8Array(W*H);
 let last=W-1,first=W,bottom=0,top=H,space=0;
 for(let u=W-1;u>=0;u--){
  let ink=0;
  for(let j=0;j<H;j++){
   const k=((y+j+t)*w+x+l+u)*4,z=Math.min(p[k],p[k+1],p[k+2]);
   buf[j*W+u]=Math.min(255,Math.max(0,(z-low)*2.4));
   if(z>165){ink++;bottom=Math.max(bottom,j);top=Math.min(top,j)}
  }
  if(ink){if(first===W)last=u;first=u;space=0}
  else if(++space>Math.ceil(b*.053))break
 }
 if(first===W||bottom-top<5||last-first<3)return;
 const width=last-first+9,height=bottom-top+9,pixels=new Uint8Array(width*height).fill(255);
 for(let j=top;j<=bottom;j++)for(let i=first;i<=last;i++)pixels[(j-top+4)*width+i-first+4]=255-buf[j*W+i];
 return {width,height,pixels}
}
function canLevel(r){return r?.series==='成长型'||r?.sub==='竞争者'}
async function readBadge(engine,p,w,h,box,corner){
 const initial=corner&&await decodeText(engine,corner);
 const old=badgeValue(initial);
 if(old==='异色'||box[2]<70&&old)return initial;
 // A narrow corner crop often cuts the bottom of serif digits. Rectify a wider band.
 const wide=ribbonPatch(p,w,h,box,.222,.20,70);
 if(!wide)return initial;
 const refined=await decodeText(engine,wide),value=badgeValue(refined);
 if(old&&value&&old!==value)return null;
 if(value&&refined.confidence>=.88)return refined;
 if(old)return initial;
 if(/^[li1|][. ]?v[. ]?[a-z\]!1-9]$/i.test(refined.text.replace(/\s/g,''))){
  const a=await decodeText(engine,lastDigit(wide,.65));
  const b=await decodeText(engine,lastDigit(wide,.67));
  const digit=t=>t.text.trim().match(/^[.]?([1-9])$/)?.[1];
  const z=digit(a);
  if(z&&digit(b)===z&&Math.min(a.confidence,b.confidence)>.9)
   return {text:'Lv.'+z,confidence:Math.min(a.confidence,b.confidence)}
 }
 return initial
}
async function readQuantity(engine,p,w,box){
 const qty=countPatch(p,w,box);
 if(qty){
  const value=await decodeText(engine,qty),num=value.text.replace(/[\s,，]/g,'').match(/^[x×X]?([1-9]\d{0,8})$/);
  if(num&&value.confidence>=.83)return num[1]
 }
 if(box[2]<70)return '';
 const a=cornerNumber(p,w,box,70),b=cornerNumber(p,w,box,135);
 if(!a||!b)return '';
 const first=await decodeText(engine,a);
 if(!/^[1-9]\d{0,8}$/.test(first.text)||first.confidence<.92)return '';
 const second=await decodeText(engine,b);
 return first.text===second.text&&second.confidence>.9?first.text:''
}
function badgeValue(read){
 if(!read||read.confidence<.75)return '';
 const s=read.text.normalize('NFKC').replace(/\s/g,'');
 if(s==='异色')return s;
 const m=s.match(/^[lit1|][.]?v[.,:·]?(10|[1-9])$/i);
 return m?m[1]:''
}
function combine(rows,ids,shape,v,caption,ribbon,box){
 const ocr=caption?.text||'',q=key(ocr),strong=caption?.confidence>=.79&&q.length>=2;
 const mark=badgeValue(ribbon);
 const ranked=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  if(!ids[i])continue;
  let dot=0;
  for(let k=0;k<192;k++)dot+=shape[i*192+k]*v[k];
  const visual=Math.max(0,Math.min(1,dot/67600));
  let text=0;
  if(strong)for(const x of r.keys){
   if(x===q)text=1;
   else if(q.length>=3&&x.startsWith(q))text=Math.max(text,.88)
  }
  const agree=mark==='异色'?r.series==='异色':mark?canLevel(r):true;
  let rank=visual+(text?text*.67:0)+(mark?(agree?.1:-.1):0);
  ranked.push({i,rank,text,visual,agree})
 }
 ranked.sort((a,b)=>b.rank-a.rank);
 const best=ranked[0];
 if(!best)return {box,options:[],auto:false,reason:'待核对',ocr};
 const r=rows[best.i];
 const next=ranked.find(e=>rows[e.i].name!==r.name);
 const gap=best.rank-(next?.rank||0);
 const options=ranked.slice(0,6).map(o=>({id:ids[o.i],score:Math.round(100*(o.visual*.59+o.text*.41))}));
 const level=best.agree&&mark!=='异色'?mark:'';
 // Exact labels can disambiguate tiny, almost identical gun silhouettes.
 // Accept a clipped long label only when both channels independently agree.
 const uniquePrefix=best.text===.88&&q.length>=7&&caption.confidence>=.95&&
  /[.。…]{1,}$/.test(ocr.trim())&&best.visual>=.82&&gap>.48&&
  ranked.every(e=>e===best||rows[e.i].name===r.name||(!e.text&&e.visual<best.visual-.08));
 const auto=best.agree&&(!ribbon||!!mark)&&(uniquePrefix||
  (best.text===1&&gap>=.035&&best.visual>=.58)||
  (best.text>=.88&&gap>=.022&&best.visual>=.91&&caption.confidence>=.84)
 );
 return {box,options,auto:!!auto,reason:!best.agree?'角标不符':!best.text?'核对文字':'待核对',ocr,level,
  badge:mark, ...(r.en==='SCRAP'&&q==='齿轮币'?{label:ocr}:{})}
}

// Browser-side multi-scale object proposals
// Multiple scales, independent candidates. Return pixel boxes, not a regular grid.
function components(mask,w,h,minimum){
 const q=new Int32Array(w*h),boxes=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  if(!mask[i])continue;
  let end=1,l=x,t=y,r=x,b=y;q[0]=i;mask[i]=0;
  for(let j=0;j<end;j++){
   const k=q[j],a=k%w,c=Math.floor(k/w);
   if(a<l)l=a;if(a>r)r=a;if(c<t)t=c;if(c>b)b=c;
   for(const v of [k-w,k+w,k-1,k+1])if(mask[v]&&Math.abs(v%w-a)<=1){q[end++]=v;mask[v]=0}
  }
  if(end>minimum)boxes.push([l,t,r-l+1,b-t+1,end])
 }
 return boxes
}
function overlap([x,y,a,b],[u,v,c,d]){
 return Math.max(0,Math.min(x+a,u+c)-Math.max(x,u))*Math.max(0,Math.min(y+b,v+d)-Math.max(y,v))/Math.min(a*b,c*d)
}
function inventory(p,w,h){
 const gold=new Uint8Array(w*h),purple=new Uint8Array(w*h),peach=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++){
  const r=p[i*4],g=p[i*4+1],b=p[i*4+2];
  gold[i]=r>170&&g>125&&b<105&&r>g*.83;
  purple[i]=r>85&&b>80&&g<r*.73&&Math.abs(r-b)<r*.50;
  peach[i]=r>125&&g>57&&b>40&&r-g>26&&r-b>41
 }
 let seeds=[],cards=[];
 for(const mask of [gold,purple]){
  const src=mask.slice();
  for(const [x,y,a,b,n] of components(mask,w,h,120)){
   if(a<22||b<22||a/b<.84||a/b>1.18||n<a*b*.14)continue;
   let sides=[0,0,0,0];
   for(let i=1;i<Math.min(a,b)-1;i++){
    const z=(y+i)*w+x;
    sides[0]+=src[z+1];sides[1]+=src[z+a-2];
    sides[2]+=src[(y+1)*w+x+i];sides[3]+=src[(y+b-2)*w+x+i]
   }
   if(sides.filter(v=>v>Math.min(a,b)*.57).length>=2&&n>a*b*.23)seeds.push([x,y,a,b])
  }
 }
 const same=(a,b)=>Math.abs(a[2]-b[2])<a[2]*.10&&Math.abs(a[3]-b[3])<a[3]*.1;
 const kin=(a,b)=>a!==b&&same(a,b)&&(Math.abs(a[0]-b[0])<a[2]*.12||Math.abs(a[1]-b[1])<a[3]*.12);
 const add=box=>{if(!cards.some(c=>overlap(c,box)>.44))cards.push(box.slice(0,4))};
 for(const s of seeds){
  const [x,y,a,b]=s;
  if(seeds.some(v=>kin(s,v))||seeds.length<4){add(s);continue}
  let jumps=0;
  for(let i=2;i<Math.min(a,b)-2;i++){
   for(const [k,v] of [[(y+i)*w+x,-1],[(y+i)*w+x+a-1,1],[(y*w+x+i),-w],[(y+b-1)*w+x+i,w]]){
    if(k+v<0||k+v>=w*h)continue;
    if(Math.max(...[0,1,2].map(c=>Math.abs(p[4*(k-v)+c]-p[4*(k+v)+c])))>39)jumps++
   }
  }
  if(jumps>Math.min(a,b)*2.5)add(s)
 }
 // Recheck partial borders at intersections only with substantial local color support.
 const tested=new Set();
 const visible=cards.slice(0,320);
 for(const c of visible)for(const r of visible){
  if(!visible.some(t=>t!==c&&same(t,c)&&Math.abs(t[0]-c[0])<3)||!visible.some(t=>t!==r&&same(t,r)&&Math.abs(t[1]-r[1])<3))continue;
  const key=c[0]+','+r[1]+','+c[2];
  if(tested.has(key))continue;tested.add(key);
  if(!same(c,r))continue;
  const box=[c[0],r[1],c[2],r[3]], [x,y,a,b]=box;
  if(x+a>w||y+b>h||cards.some(v=>overlap(v,box)>.44))continue;
  let hits=0,edges=0,green=0;
  for(let j=0;j<b;j++)for(let i=0;i<a;i++){
   const k=(j+y)*w+x+i,R=p[k*4],G=p[k*4+1],B=p[k*4+2];
   if(i/a-j/b>.5&&G>R*1.15&&G>B*1.35)green++;
   if((R>170&&G>125&&B<105&&R>G*.83)||(R>85&&B>80&&G<R*.73&&Math.abs(R-B)<R*.50)){
    hits++;if(j===1||i===1||j===b-2||i===a-2)edges++
   }
  }
  if(green>.028*a*b||hits>a*b*.08&&edges>(a+b)*.42)add(box)
 }
 cards.sort((a,b)=>Math.abs(a[1]-b[1])<5?a[0]-b[0]:a[1]-b[1]);
 // Find wide weapon cards by repeated warm panels, even when text obscures the right edge.
 const raw=components(peach,w,h,600).filter(([x,y,a,b,n])=>b>32&&a>b*.94&&a<b*2.6&&n>.26*a*b);
 const rows=raw.filter(t=>raw.filter(r=>Math.abs(r[0]-t[0])<t[3]*.18&&Math.abs(r[3]-t[3])<t[3]*.15).length>=3);
 const strips=rows.map(([x,y,a,b])=>[x,y,Math.min(w-x,Math.round(2.27*b)),b]);
 return {cards,strips}
}
// Anchor pyramid. Two shared pointwise layers predict background, vehicle, weapon and box offsets.
function scanObjects(p,w,h,weights,blocked){
 const W=w+1,Y=new Uint32Array(W*(h+1)),S=new Uint32Array(Y.length);
 for(let y=1;y<=h;y++){
  let l=0,s=0;
  for(let x=1;x<=w;x++){
   const k=((y-1)*w+x-1)*4,i=y*W+x,r=p[k],g=p[k+1],b=p[k+2];
   l+=Math.round((r+g+b)/3);s+=Math.max(r,g,b)-Math.min(r,g,b);
   Y[i]=Y[i-W]+l;S[i]=S[i-W]+s
  }
 }
 const f=new Float32Array(144),hidden=new Float32Array(48),out=new Float32Array(7);
 function predict(x,y,a,b){
  let m=0,n=0,u=0,v=0,k=0;
  for(let j=0;j<6;j++)for(let i=0;i<12;i++){
   const l=x+Math.round(a*i/12),r=x+Math.round(a*(i+1)/12),t=y+Math.round(b*j/6),d=y+Math.round(b*(j+1)/6);
   const area=(r-l)*(d-t)*255;
   const A=t*W+l,B=t*W+r,C=d*W+l,D=d*W+r;
   const L=f[k++]=(Y[D]+Y[A]-Y[B]-Y[C])/area;
   const H=f[k++]=(S[D]+S[A]-S[B]-S[C])/area;
   m+=L;n+=H;u+=L*L;v+=H*H
  }
  m/=72;n/=72;u=Math.sqrt(Math.max(0,u/72-m*m));v=Math.sqrt(Math.max(0,v/72-n*n));
  if(u<.035)return;
  for(let i=0;i<144;i+=2){f[i]=(f[i]-m)/(u+.055);f[i+1]=(f[i+1]-n)/(v+.055)}
  hidden.set(weights.subarray(6912,6960));out.set(weights.subarray(7296,7303));
  for(let i=0,j=0;i<144;i++)for(let c=0;c<48;c++)hidden[c]+=f[i]*weights[j++];
  for(let i=0,j=6960;i<48;i++)for(let c=0;c<7;c++)out[c]+=Math.max(0,hidden[i])*weights[j++];
  const cls=out[1]>out[2]?1:2;
  const prob=1/(1+Math.exp(out[0]-out[cls])+Math.exp(out[3-cls]-out[cls]));
  if(prob<.78)return;
  const cx=x+a*(.5+out[3]/6),cy=y+b*(.5+out[4]/5);
  const bw=Math.min(a*1.08,Math.max(a*.60,a*(.83+out[5]/4))),bh=Math.min(b*1.08,Math.max(b*.36,b*(.66+out[6]/3)));
  return {cls,prob,cx,cy,bw,bh,box:[Math.max(0,Math.round(cx-bw/2)),Math.max(0,Math.round(cy-bh/2)),Math.round(bw),Math.round(bh)]}
 }
 const props=[],long=Math.max(w,h);
 for(let a=Math.min(w,Math.round(long*.39));a>Math.max(76,long*.11);a=Math.floor(a*.80)){
  const b=Math.round(a*.48);
  if(b>h)continue;
  const nx=Math.ceil((w-a)/(a*.084)),ny=Math.ceil((h-b)/(b*.123));
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const x=Math.round(i*(w-a)/(nx||1)),y=Math.round(j*(h-b)/(ny||1));
   if(blocked.some(c=>overlap(c,[x+a*.16,y+b*.15,a*.68,b*.7])>.38))continue;
   const t=predict(x,y,a,b);if(t)props.push(t)
  }
 }
 const picks=[];
 for(const t of props.sort((a,b)=>b.prob-a.prob)){
  if(t.prob<.96||picks.some(q=>overlap(q.box,t.box)>.38))continue;
  const votes=props.filter(q=>q.cls===t.cls&&q.bw>t.bw*.64&&q.bw<t.bw*1.52&&Math.abs(q.cx-t.cx)<t.bw*.16&&Math.abs(q.cy-t.cy)<t.bh*.27);
  if(votes.length<4)continue;
  const avg=k=>votes.reduce((v,q)=>v+q[k],0)/votes.length;
  const a=Math.round(avg('bw')*1.12),b=Math.round(avg('bh')*1.17);
  const x=Math.max(0,Math.round(avg('cx')-a/2)),y=Math.max(0,Math.round(avg('cy')-b/2));
  picks.push({cls:t.cls,box:[x,y,Math.min(w-x,a),Math.min(h-y,b)],votes:votes.length,score:t.prob})
 }
 return picks.sort((a,b)=>b.votes-a.votes)
}
function widePanels(p,w,h,cards,strips,props){
 const panels=[];
 const edge=Math.min(...cards.map(b=>b[0]));
 for(const [x,y,a,b] of strips){
  const cut=Math.min(w,edge-4,x+Math.round(6*b)),l=x+a;
  const hero=cut>l+b?[l,y,cut-l,b]:[x,y,a,b];
  panels.push({box:hero,sourceBox:[x,y,a,b],kind:'武器'})
 }
 const cars=props.filter(o=>o.cls===1);
 if(!cards.length||!strips.length)return panels;
 const low=cards.filter(s=>s[1]>h*.25);
 const bottom=Math.max(...cards.map(b=>b[1]+b[3]));
 const right=Math.max(...low.map(b=>b[0]+b[2]));
 // In side-by-side layouts, learn panel bounds from simultaneous color changes.
 if(right>w*.4&&right<w*.88&&bottom>h*.55){
  const x=right+Math.round(w*.004),a=w-x;
  const seams=[];
  for(let y=Math.floor(h*.22);y<h;y++){
   let v=0;
   for(let i=0;i<a;i++){
    const k=(y*w+x+i)*4,l=k-w*4;
    if(Math.max(Math.abs(p[k]-p[l]),Math.abs(p[k+1]-p[l+1]),Math.abs(p[k+2]-p[l+2]))>14)v++
   }
   if(v<a*.48)continue;
   if(seams.length&&y-seams.at(-1).end<Math.max(3,a*.03)){
    const last=seams.at(-1);last.end=y;if(last.v<v){last.y=y;last.v=v}
   }else seams.push({y,end:y,v})
  }
  const divs=seams.filter(t=>t.v>a*.77&&t.end-t.y<a*.04).map(t=>t.y);
  let pairs=[];
  for(let i=1;i<divs.length;i++){
   const d=divs[i]-divs[i-1];
   if(d>a*.30&&d<a*.57)pairs.push([divs[i-1],divs[i]])
  }
  const regions=pairs.filter(([u,v])=>cars.some(t=>overlap(t.box,[x,u,a,v-u])>.60));
  if(regions.length){
   let [t,b]=regions[0];
   const prior=seams.filter(q=>q.y<t-a*.30&&q.y>t-a*.53&&q.end-q.y<a*.045).sort((a,b)=>b.v-a.v)[0];
   if(prior)regions.unshift([prior.y,t]);
   for(const [u,v] of regions)panels.push({box:[x,u,a,v-u],kind:'载具'})
  }
 }else if(bottom<h*.58&&cars.some(t=>t.box[0]>w*.61&&t.box[1]>bottom)){
  // A lower gallery can have a different number of horizontal bands on each side.
  const left=edge+Math.round((w-edge)*.075);
  const mid=Math.round((left+w)/2);
  for(const [u,v] of [[left,mid],[mid,w]]){
   const span=v-u,start=Math.round(bottom+.032*span);
   const strength=[];
   for(let y=start;y<h;y++){
    let signal=0;
    for(let x=u;x<v;x++){
     const k=(y*w+x)*4;
     signal+=Math.max(0,Math.max(p[k],p[k+1],p[k+2])-68)
    }
    strength.push(signal/span)
   }
   const rad=Math.max(2,Math.floor(span*.025));
   const curve=strength.map((_,i)=>strength.slice(Math.max(i-rad,0),i+rad+1).reduce((a,b)=>a+b,0)/(2*rad+1));
   const peaks=[];
   for(let i=rad;i<curve.length-rad;i++)
    if(curve[i]>11&&curve[i]>=curve[i-1]&&curve[i]>curve[i+1])peaks.push(i);
   const centers=[];
   for(const t of peaks.sort((a,b)=>curve[b]-curve[a])){
    if(t<span*.08||t>curve.length-span*.18||centers.some(c=>Math.abs(t-c)<span*.297))continue;
    centers.push(t)
   }
   centers.sort((a,b)=>a-b);
   for(const [j,c] of centers.entries()){
    const top=Math.max(0,Math.round(j?(c+centers[j-1])/2:c-.19*span));
    const end=Math.min(curve.length,Math.round(j+1<centers.length?(c+centers[j+1])/2:c+.19*span));
    panels.push({box:[u,top+start,v-u,end-top],kind:'载具'})
   }
  }
 }
 return panels
}
// Split a showcase using detected badge anchors and the horizontal highlights over the inventory.
function showcase(p,w,h){
 const mask=new Uint8Array(w*h);
 for(let i=0;i<mask.length;i++){
  const k=i*4,r=p[k],g=p[k+1],b=p[k+2];
  mask[i]=(r>155&&g>110&&b<112)||(r<173&&g>180&&b>174)
 }
 const bars=components(mask,w,h,160).filter(([x,y,a,b])=>a>w*.034&&a<w*.20&&a/b>2.25&&a/b<4.3);
 const rows=bars.filter(r=>bars.filter(t=>Math.abs(t[0]-r[0])<r[2]*.09&&Math.abs(t[2]-r[2])<r[2]*.12).length>=3);
 if(rows.length<3||rows[0][0]>w*.25)return [];
 const pitch=(rows.at(-1)[1]-rows[0][1])/(rows.length-1);
 if(pitch<rows[0][3]*1.9||pitch>rows[0][3]*5)return [];
 const [x,y,a,b]=rows[0],start=Math.floor(y-b*.50),stop=Math.min(h,Math.ceil(y+b*.20));
 let best=0,left=0,right=0,top=0;
 for(let j=start;j<stop;j++){
  let l=w,r=0,n=0;
  for(let i=Math.floor(.33*w);i<w;i++){
   const k=(j*w+i)*4;
   if(p[k]+p[k+1]+p[k+2]>420){l=Math.min(l,i);r=i;n++}
  }
  if(n>best){best=n;left=l;right=r;top=j}
 }
 if(best<.24*w||left<x+a*2.3)return [];
 const out=[];
 for(const [l,t,d,f] of rows){
  const u=Math.round(l+d*1.36);
  out.push({box:[u,Math.max(0,t-4),left-u-Math.round(.18*pitch),Math.round(.91*pitch)],kind:'武器',title:[l,t,d,f]})
 }
 const width=right-left+1;
 let score=-1,cols=0;
 for(let n=4;n<=16;n++){
  if(width/n<pitch*.45||width/n>pitch*1.3)continue;
  let s=0;
  for(let i=1;i<n;i++)for(let y=top+4;y<Math.min(h,top+pitch*1.9);y+=2){
   const k=(y*w+Math.round(left+i*width/n))*4;s+=p[k]+p[k-8]+p[k+4]
  }
  if(score<0||s/(n-1)<score){cols=n;score=s/(n-1)}
 }
 if(!cols)return [];
 const cw=width/cols;
 let bottom=top;
 for(let i=0;i<rows.length;i++){
  const t=Math.round(top+1.31*cw*i);
  if(t+cw>=h)break;
  let density=0;
  for(let j=t+3;j<t+cw;j+=3)for(let l=left;l<right;l+=3){
   const k=(j*w+l)*4;
   if(p[k]+p[k+1]+p[k+2]>200)density++
  }
  if(density*9/(cw*width)<.23)break;
  for(let c=0;c<cols;c++)out.push({box:[Math.round(left+cw*c),t,Math.floor(cw),Math.floor(cw*1.30)],kind:'装备'});
  bottom=Math.round(t+cw*1.31)
 }
 const floor=Math.min(h,Math.round(rows.at(-1)[1]+pitch*.9));
 if(floor-bottom>pitch*1.5){
  const count=Math.max(1,Math.round(width/(floor-bottom)));
  for(let i=0;i<count;i++)out.push({box:[Math.round(left+width*i/count),Math.round(bottom+pitch*.36),Math.floor(width/count),Math.floor(floor-bottom-.36*pitch)],kind:'载具'})
 }
 return out
}
function looseIcons(p,w,h){
 const rgb=[0,1,2].map(k=>[p[k],p[(w-1)*4+k],p[(h-1)*w*4+k],p[(h*w-1)*4+k]].sort((a,b)=>a-b)[1]);
 let mask=new Uint8Array(w*h),sat=0,total=0;
 for(let i=0;i<w*h;i++){
  let k=i*4,r=p[k],g=p[k+1],b=p[k+2];
  if(p[k+3]>48&&Math.max(Math.abs(r-rgb[0]),Math.abs(g-rgb[1]),Math.abs(b-rgb[2]))>44){
   mask[i]=1;total++;if(Math.max(r,g,b)-Math.min(r,g,b)>32)sat++
  }
 }
 if(total>w*h*.66||total<.003*w*h)return [];
 const boxes=[];
 for(const [x,y,a,b,area] of components(mask,w,h,Math.max(180,w*h*.001))){
  if(a<25||b<25||a>6*b||b>4*a||area<.1*a*b||area>.91*a*b)continue;
  const pad=Math.round(Math.max(a,b)*.035),l=Math.max(0,x-pad),t=Math.max(0,y-pad);
  const box=[l,t,Math.min(w-l,a+2*pad),Math.min(h-t,b+2*pad)];
  if(!boxes.some(r=>overlap(r.box,box)>.40))boxes.push({box,kind:'装备',isolate:rgb})
 }
 return boxes.slice(0,120)
}
async function detectObjects(p,w,h,classic){
 const {cards,strips}=inventory(p,w,h);
 if(cards.length>320)return {cards:cards.slice(0,320),panels:[],overflow:true};
 // Keep the precise contour when every detected card agrees with the existing locator.
 if(classic.length===cards.length&&cards.length&&classic.every(b=>cards.some(c=>overlap(b,c)>.9)))return {cards:classic,panels:[]};
 if(!cards.length&&!strips.length){
  const panels=showcase(p,w,h);
  if(panels.length)return {cards:[],panels};
  if(classic.length>=2)return null;
 }
 if(!strips.length&&cards.length)return {cards,panels:[]};
 const weights=new Float32Array((await readAsset('objects.bin',()=>{})).buffer);
 const props=scanObjects(p,w,h,weights,cards.concat(strips));
 const panels=widePanels(p,w,h,cards,strips,props);
 if(!panels.length&&!cards.length){
  for(const item of looseIcons(p,w,h)){
   const vote=props.find(t=>overlap(t.box,item.box)>.65&&t.votes>=8);
   item.kind=vote?(vote.cls===1?'载具':'武器'):'装备';
   panels.push(item)
  }
 }
 return cards.length||panels.length?{cards,panels}:null
}
function part(p,w,[x,y,a,b],l,t,r,d,mode=0){
 const width=Math.round((r-l)*a)+4,height=Math.round((d-t)*b)+4;
 const pixels=new Uint8Array(width*height).fill(255);
 for(let i=2;i<width-2;i++)for(let j=2;j<height-2;j++){
  let k=((y+Math.round(t*b)+j-2)*w+x+Math.round(l*a)+i-2)*4,R=p[k],G=p[k+1],B=p[k+2];
  let v=mode===0?Math.min(R,G,B):mode===1?R-B:mode===2?G-B:mode===3?G:Math.min(255,Math.max(0,(G-B)*1.9));
  pixels[j*width+i]=255-Math.min(255,Math.max(0,(v-(mode===0?136:mode===3?133:42))*(mode===0?2.5:2)))
 }
 return {width,height,pixels}
}
function commonScore(name,raw){
 const l=key(name),r=key(raw);
 if(l.length<2||r.length<2)return 0;
 let dp=new Uint16Array(r.length+1);
 for(const c of l){
  let last=0;
  for(let i=1;i<=r.length;i++){
   const old=dp[i];
   dp[i]=r[i-1]===c?last+1:Math.max(dp[i-1],dp[i]);last=old
  }
 }
 const n=dp[r.length];
 return n<2?0:2*n/(l.length+r.length)
}
async function readPanel(p,w,panel,rows,ids,engine){
 const {box,sourceBox,kind,title,isolate}=panel;
 const result={box,options:[],auto:true,fragment:kind,reason:'原图展示'};
 if(sourceBox||title){
  const k=title||sourceBox;
  const texts=title?[await decodeText(engine,part(p,w,[k[0],k[1]+k[3],Math.round(k[2]*1.45),Math.round(k[3]*1.87)],0,0,1,1))]:
    await Promise.all([.60,.95].map(r=>decodeText(engine,part(p,w,k,.035,.66,r,.95))));
  const level=await decodeText(engine,title?part(p,w,k,0,0,1,1,1):part(p,w,k,.05,.50,.27,.68,3));
  const z=level.text.replace(/\s/g,'');
  if(!title&&/max/i.test(z)&&level.confidence>=.68)result.level='满级';
  else if(!title&&level.confidence>=.72){
   const ratio=z.match(/^([1-9]|10)\/(10|[1-9])(?!\d)/);
   if(ratio&&+ratio[1]<=+ratio[2])result.level=ratio[1]
  }
  result.ocr=texts[0].text;
  const ranked=[];
  for(let i=0;i<rows.length;i++){
   const r=rows[i];if(!ids[i]||r.series!=='成长型')continue;
   const name=r.name.split(/\s*-\s*/)[0];
   let score=0;
   for(const v of texts){
    const raw=key(v.text);
    let m=Math.max(commonScore(name,raw),commonScore(r.name,raw));
    if(raw.startsWith(key(name)))m=Math.max(m,.93);
    if(r.model&&raw.includes(key(r.model)))m+=.12;
    score=Math.max(score,Math.min(1,m))
   }
   ranked.push({id:ids[i],score:Math.round(score*100)})
  }
  result.options=ranked.sort((a,b)=>b.score-a.score).slice(0,6);
  if(!title&&result.options[0]?.score>=80&&result.options[0].score-(result.options[1]?.score||0)>=9){
   delete result.fragment;result.reason='文字匹配'
  }
  result.sourceBox=sourceBox
 }
 if(isolate){
  const [x,y,a,b]=box,buf=new Uint8Array(a*b*4);
  for(let i=0;i<a*b;i++){
   const k=((y+Math.floor(i/a))*w+x+i%a)*4;
   if(Math.max(...isolate.map((v,j)=>Math.abs(p[k+j]-v)))>42)buf.set(p.subarray(k,k+4),i*4)
  }
  const hit=combine(rows,ids,engine.shape,shapeVector(buf,a,[0,0,a,b]),null,null,box);
  const best=hit.options[0];
  if(!best||best.score<54)return null;
  result.options=hit.options;result.auto=false;
  result.fragment=rows[ids.indexOf(best.id)].cat;
  if(best.score>=58&&best.score-hit.options[1]?.score>=2){delete result.fragment;result.auto=true}
 }
 return result
}
function compactMatch(p,w,box,layout,data,ids,records){
 const [x,y,a,b]=box,hero=layout.badge,src=new Float32Array(144*3),bg=new Float32Array(432);
 let bud=0;
 const weights=new Float32Array(144);
 for(let i=0;i<144;i++){
  const j=i%12,k=Math.floor(i/12),u=Math.round(x+a*j/12),v=Math.round(y+b*k/12);
  const r=Math.round(x+a*(j+1)/12),d=Math.round(y+b*(k+1)/12),n=(r-u)*(d-v);
  for(let yy=v;yy<d;yy++)for(let xx=u;xx<r;xx++)for(let c=0;c<3;c++)src[3*i+c]+=p[(yy*w+xx)*4+c]/n;
  const colors=layout.gold?[246+j,159+4*j+3.4*k,9]:[152+.6*j,72-1.6*k,152+j*.8];
  for(let c=0;c<3;c++)bg[3*i+c]=colors[c];
  weights[i]=hero&&j-k>=6?0:(k*j===0||k===11||j===11?.24:1);
  for(let c=0;c<3;c++)bud+=weights[i]*(bg[3*i+c]-src[3*i+c])**2
 }
 let rank=[];
 for(let i=0;i<ids.length;i++){
  if(!ids[i])continue;
  let error=0,n=i*288;
  for(let k=0;k<144;k++,n+=2){
   const v=data[n],u=data[n+1],alpha=1-(u&15)/15,j=k*3;
   const dr=src[j]-(v>>4)*17-bg[j]*alpha;
   const dg=src[j+1]-(v&15)*17-bg[j+1]*alpha;
   const db=src[j+2]-(u>>4)*17-bg[j+2]*alpha;
   error+=weights[k]*(dr*dr+dg*dg+db*db)
  }
  rank.push({id:ids[i],score:(hero&&records[i].series==='成长型'?1.5:0)+Math.round(1000*(1-error/Math.max(1,bud)))/10})
 }
 rank.sort((a,b)=>b.score-a.score);
 return rank.slice(0,6)
}
let shapesOnly;
function candidateList(p,w,boxes,panels,cards,ids,records,shape){
 const raw=panels.map(({box,kind,sourceBox,title})=>({box,fragment:kind,feature:sourceBox||title||kind==='载具'?kind:'',auto:false,reason:'核对原图',options:[]}));
 return raw.concat(boxes.map((box,j)=>{
  const base={box,auto:false,reason:'仅图标 · 待核对',options:[]};
  if(!shape||!cards[j])return {...base,fragment:'装备'};
  const v=maskedIcon(p,w,box,cards[j]),top=[];
  for(let i=0;i<ids.length;i++){
   if(!ids[i])continue;
   let dot=0;
   for(let k=0;k<192;k++)dot+=shape[i*192+k]*v[k];
   if(dot<.52*67600||(top.length===6&&dot<=top[5].dot))continue;
   top.push({dot,id:ids[i],score:Math.min(100,Math.round(100*dot/67600))});
   top.sort((a,b)=>b.dot-a.dot);
   if(top.length>6)top.pop()
  }
  if(!top.length)return {...base,fragment:'装备'};
  return {...base,options:top.map(({id,score})=>({id,score}))}
 }))
}
async function readGrid(p,w,h,classic,ids,records,progress,lean=false,early=null){
 progress('正在定位不同大小的装备…');
 const found=await detectObjects(p,w,h,classic);
 if(!found&&lean)return classic.map(box=>({box,options:[],auto:false,quick:true,reason:'核对原图',fragment:'装备'}));
 if(!found)return;
 const {cards:boxes,panels}=found;
 const cards=boxes.map(box=>cardLayout(p,w,h,box));
 let quick;
 if(lean||!cached){
  const raw=candidateList(p,w,boxes,panels,cards,ids,records,null);
  if(early)early(raw,'已定位 '+raw.length+' 处，正在匹配图标');
  if(boxes.length){
   let n=0,last=-1;
   try{
    if(!shapesOnly)shapesOnly=cached?.shape||new Int8Array((await readAsset('categories.bin',(v,retry)=>{
     n+=v;const rate=Math.floor(100*n/2246016);
     if(retry)progress('正在重试加载图标索引…');
     else if(rate!==last){last=rate;progress('正在准备图标索引　'+rate+'%')}
    })).buffer);
    quick=candidateList(p,w,boxes,panels,cards,ids,records,shapesOnly)
   }catch{quick=raw}
  }else quick=raw;
  if(lean)return quick.map(r=>({...r,quick:true}));
  if(early)early(quick,'已定位 '+quick.length+' 处 · 候选待核对，正在补充文字和等级')
 }
 const patches=boxes.map((box,i)=>cards[i]&&textPatch(p,w,h,box));
 let engine;
 try{engine=await loadEngine(progress)}
 catch(e){
  if(quick?.length)return quick.map(r=>({...r,noOCR:true,quick:true}));
  throw e
 }
 if(engine.shape.length!==records.length*192)throw Error('图标索引与图鉴不匹配');
 let compact=null;
 if(boxes.length){
  let loaded=0,last=-1;
  compact=await readAsset('compact.bin',n=>{
   loaded+=n;const pct=Math.floor(loaded*100/3369024);
   if(pct!==last){last=pct;progress('正在准备精细图标比对　'+pct+'%')}
  }).catch(()=>null)
 }
 const rows=records.map(r=>({...r,keys:labels(r)})),out=[];
 for(const panel of panels){
  progress('正在核对展示大图　'+(out.length+1)+' / '+panels.length);
  const hit=await readPanel(p,w,panel,rows,ids,engine);
  if(hit){if(panel.sourceBox||panel.title||panel.kind==='载具')hit.feature=panel.kind;out.push(hit)}
 }
 for(let i=0;i<boxes.length;i++){
  const box=boxes[i],layout=cards[i]||(compact?{gold:true,badge:true}:null),patch=patches[i];
  progress('核对图标、名称和等级　'+(i+1)+' / '+boxes.length);
  if(!layout){out.push({box,fragment:'装备',options:[],auto:true});continue}
  const v=maskedIcon(p,w,box,layout);
  const caption=patch&&await decodeText(engine,patch);
  const corner=layout.badge&&textPatch(p,w,h,box,true);
  const badge=layout.badge?await readBadge(engine,p,w,h,box,corner):null;
  const item=combine(rows,ids,engine.shape,v,caption,badge,box);
  if(layout.badge&&!item.badge){item.auto=false;item.reason='核对角标'}
  if(compact&&!item.auto){
   const hits=compactMatch(p,w,box,layout,compact,ids,records);
   if(hits.length){
    const q=key(caption?.text).replace(/^(成长型|异色)/,'');
    const hasText=caption?.confidence>=.78&&q.length>=2;
    const first=hits[0],best=rows[ids.indexOf(first.id)];
    const other=hits.find(z=>rows[ids.indexOf(z.id)].name!==best.name);
    const gap=first.score-(other?.score||0);
    const agrees=hasText&&best.keys.some(n=>n===q||q.length>=3&&n.startsWith(q));
    const conflict=item.badge==='异色'?best.series!=='异色':item.badge&&!canLevel(best);
    const obviousTextConflict=hasText&&q.length>=3&&!agrees&&caption.confidence>.94&&rows.some(r=>r.keys.some(k=>k===q));
    // Do not let a similarly named banner or paint replace the visible gun or full car.
    const evidence=agrees&&(
      (item.badge&&canLevel(best)&&first.score>=56&&gap>=1.5)||
      (first.score>=82&&gap>=1&&q.length>=4)||
      (best.cat==='货币与道具'&&best.keys.includes(q)&&first.score>=75)
    );
    const visual=(first.score>=87&&gap>=3.5)||(first.score>=82&&gap>=12);
    const noCaption=!hasText&&box[2]>=91&&!canLevel(best);
    const silhouette=item.options[0];
    const shapeAgreement=noCaption&&!layout.gold&&silhouette?.score>=55&&
     rows[ids.indexOf(silhouette.id)].name===best.name&&best.cat==='服饰'&&first.score>=76&&gap>=12;
    item.auto=!conflict&&!obviousTextConflict&&(!!evidence||shapeAgreement||visual&&(!noCaption||first.score>=87&&gap>=6));
    item.options=hits.map(o=>({...o,score:Math.min(100,Math.max(0,Math.round(o.score)))}));
    if(!canLevel(best))item.level='';
    if(item.badge&&canLevel(best)&&!conflict)item.level=item.badge;
    if(!item.auto)item.guess=first.score>74?{cat:best.cat,sub:best.sub,guess:true}:null
   }
  }
  const r=records[ids.indexOf(item.options[0]?.id)];
  if(r?.cat==='货币与道具'){
   const value=await readQuantity(engine,p,w,box);
   if(value){
    item.amount=value;
    const base=r.name.replace(/\s*[x×]\s*\d+$/i,'').replace(/^\d+\s+/,'');
    let q=key(caption?.text);
    if(!item.auto&&patch&&caption?.confidence>.8&&r.name===base&&!labels(r).includes(q)){
     // Re-read the caption at higher contrast. Both the icon and an exact
     // second reading must point to the same currency.
     const pixels=Uint8Array.from(patch.pixels,v=>Math.max(0,Math.min(255,(v-70)*2+135)));
     const second=await decodeText(engine,{...patch,pixels});
     if(second.confidence>=.96&&labels(r).includes(key(second.text))){
      q=key(second.text);item.ocr=second.text;caption.confidence=second.confidence
     }
    }
    const exact=rows.find((z,i)=>ids[i]&&z.cat==='货币与道具'&&z.name===base&&z.keys.includes(q));
    if(exact&&caption?.confidence>.9){
     const id=ids[rows.indexOf(exact)];
     if(id&&id!==item.options[0].id)item.options=[{id,score:item.options[0].score},...item.options.filter(z=>z.id!==id)].slice(0,6);
     item.auto=true
    }
   }
  }
  if(!item.auto&&(panels.length||box[2]<80||(!patch&&(!item.options.length||item.options[0].score<70)))){
   const best=item.options[0],visual=(best?.score||0);
   item.fragment=item.guess?.cat||(visual>=74&&r?r.cat:'装备');
   item.guess??=visual>=74&&r?{cat:r.cat,sub:r.sub,guess:true}:null;
   item.auto=false;item.reason='核对原图';item.level='';item.amount='';item.label='';
   if(box[2]<80)item.extra=Math.floor(box[3]*(box[2]<50?.25:.17))
  }
  const same=out.find(t=>t.feature==='武器'&&t.options[0]?.id&&t.options[0].id===item.options[0]?.id);
  if(same&&same.options[0].score>=55&&item.badge!=='异色'&&item.options[0].score>=86){
   // Numeric levels can be compared directly. MAX can correspond to different caps.
   if(same.level&&same.level!=='满级'&&item.badge&&same.level!==item.badge){
    same.auto=item.auto=false;same.reason=item.reason='等级冲突';
    same.level=item.level='';out.push(item);continue
   }
   if(same.fragment){delete same.fragment;same.auto=true}
   delete item.fragment;item.auto=true;
   if(same.level)item.level=same.level;else if(item.level)same.level=item.level
  }
  out.push(item)
 }
 if(found.overflow&&out.length)out[0].overflow=true;
 return out
}
return readGrid
})();