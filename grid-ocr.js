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
 if(b<42||d<42||b/d<.84||b/d>1.2||x<0||x+b>w||y<0||y+d>h)return;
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
 const scale=badge?2:1,W=Math.round(b*(badge?.56:1.06)*scale),H=Math.round(d*(badge?.17:.188)*scale);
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
 // Retry once after network stalls, without penalising slow steady downloads.
 let delivered=0;
 for(let attempt=0;attempt<2;attempt++){
  const controller=new AbortController();
  let timer;
  function arm(){clearTimeout(timer);timer=setTimeout(()=>controller.abort(),75000)}
  try{
   arm();
   const packed=name.endsWith('.wasm')&&typeof DecompressionStream==='function'&&!attempt;
   const url=packed?'ocr/runtime-gzip.bin':name;
   const res=await fetch(url,{signal:controller.signal});
   if(!res.ok)throw Error('OCR 数据暂时不可用');
   let stream=res.body;
   if(!stream)stream=new Blob([await res.arrayBuffer()]).stream();
   if(packed)stream=stream.pipeThrough(new DecompressionStream('gzip'));
   const reader=stream.getReader(),chunks=[];let total=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    arm();chunks.push(value);total+=value.length;
    if(total>delivered){step(total-delivered);delivered=total}
   }
   if(name.endsWith('.wasm')&&total!==10551547||name.endsWith('.onnx')&&total!==10857958)throw Error('文字模型下载不完整');
   const bytes=new Uint8Array(total);let pos=0;
   for(const v of chunks){bytes.set(v,pos);pos+=v.length}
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
 let bytes=0,last=-1;
 function step(n,retry){
  if(retry){progress('连接中断，正在自动重试…');return}
  bytes+=n;const mb=Math.floor(bytes/1048576);
  if(mb>last){last=mb;progress('正在准备文字识别和图标索引　'+mb+' / 23 MB')}
 }
 const [model,wasm,shapes]=await Promise.all(['ocr/rec.onnx','ocr/ort-wasm-simd.wasm','categories.bin'].map(name=>readAsset(name,step)));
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
function badgeValue(read){
 if(!read||read.confidence<.75)return '';
 const s=read.text.normalize('NFKC').replace(/\s/g,'');
 if(s==='异色')return s;
 const m=s.match(/^[lit1|]v[.,:·]?(10|[1-9])$/i);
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
  const agree=mark==='异色'?r.series==='异色':mark?r.series==='成长型':true;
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
 const auto=best.agree&&(!ribbon||!!mark)&&(
  (best.text===1&&gap>=.035&&best.visual>=.58)||
  (best.text>=.88&&gap>=.022&&best.visual>=.91&&caption.confidence>=.84)
 );
 return {box,options,auto:!!auto,reason:!best.agree?'角标不符':!best.text?'核对文字':'待核对',ocr,level,
  badge:mark, ...(r.en==='SCRAP'&&q==='齿轮币'?{label:ocr}:{})}
}
async function readGrid(p,w,h,boxes,ids,records,progress){
 const cards=boxes.map(box=>cardLayout(p,w,h,box));
 if(!boxes.length||cards.filter(Boolean).length<boxes.length*.8)return;
 const patches=boxes.map((box,i)=>cards[i]&&textPatch(p,w,h,box));
 if(patches.filter(Boolean).length<boxes.length*.45)return;
 const engine=await loadEngine(progress);
 if(engine.shape.length!==records.length*192)throw Error('图标索引与图鉴不匹配');
 const rows=records.map(r=>({...r,keys:labels(r)})),out=[];
 for(let i=0;i<boxes.length;i++){
  const box=boxes[i],layout=cards[i],patch=patches[i];
  progress('核对图标、名称和等级　'+(i+1)+' / '+boxes.length);
  if(!layout){out.push({box,options:[],reason:'未读到卡片',auto:false});continue}
  const v=maskedIcon(p,w,box,layout);
  const caption=patch&&await decodeText(engine,patch);
  const corner=layout.badge&&textPatch(p,w,h,box,true);
  const badge=corner&&await decodeText(engine,corner);
  const item=combine(rows,ids,engine.shape,v,caption,badge,box);
  if(layout.badge&&!item.badge){item.auto=false;item.reason='核对角标'}
  const r=records[ids.indexOf(item.options[0]?.id)];
  if(r?.cat==='货币与道具'){
   const qty=countPatch(p,w,box);
   if(qty){
    const value=await decodeText(engine,qty),num=value.text.replace(/[\s,，]/g,'').match(/^[x×X]?([1-9]\d{0,8})$/);
    if(num&&value.confidence>=.83)item.amount=num[1]
   }
  }
  out.push(item)
 }
 return out
}
return readGrid
})();