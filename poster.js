// Public catalog sheets are loaded on demand. Screenshot pixels never go over the network.
const sheetURL=r=>'art/'+Math.floor(r.idx/100)+'.webp';
function icon(id){
 const r=db.get(id),n=r.idx%100,b=el('span',null,'sprite');
 b.style.backgroundImage='url('+sheetURL(r)+')';
 b.style.backgroundPosition=(n%10*100/9)+'% '+(Math.floor(n/10)*100/9)+'%';
 b.setAttribute('role','img');b.setAttribute('aria-label',r.name);
 return b
}
function resetQuick(){
 $('earlyPanel').hidden=true;$('earlyItems').replaceChildren();$('takeEarly').onclick=null
}
function showQuick(image,k,payload,take){
 $('earlyPanel').hidden=false;
 $('earlyText').textContent=payload.text;
 const next=document.createDocumentFragment();
 for(const r of payload.rows.slice(0,24)){
  const [x,y,w,h]=r.box.map(v=>v/k);
  const c=el('canvas');c.width=116;c.height=90;
  const z=Math.min(116/w,90/h);
  c.getContext('2d').drawImage(image,x,y,w,h,(116-w*z)/2,(90-h*z)/2,w*z,h*z);
  const entry=el('div'),name=db.get(r.options[0]?.id)?.name;
  entry.append(c,el('small',name||'原图'));next.append(entry)
 }
 $('earlyItems').replaceChildren(next);
 $('takeEarly').textContent=payload.rows.some(r=>r.options.length)?'停止等待，先核对候选':'停止等待，先核对原图';
 $('takeEarly').onclick=take
}
let worker;
async function recognize(s,boxes){
 const image=s.img,k=Math.min(1,1920/Math.max(image.width,image.height));
 const c=el('canvas'),w=c.width=Math.round(image.width*k),h=c.height=Math.round(image.height*k),ctx=c.getContext('2d');
 ctx.drawImage(image,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h).data;
 const records=[...db.values()].filter(r=>Number.isInteger(r.idx)).sort((a,b)=>a.idx-b.idx);
 const ids=records.map(r=>!s.config.cat||s.config.cat===r.cat?r.id:null);
 // Keep dimensions of tiny manually selected tiles.
 const res=await new Promise((resolve,reject)=>{
  worker??=new Worker('recognize.js?v=fast1');
  worker.onerror=()=>{resetQuick();worker.terminate();worker=null;reject(Error('识别模块未加载，请刷新页面重试'))};
  worker.onmessage=({data})=>{
   if(data.early){
    showQuick(image,k,data.early,()=>{
     worker.terminate();worker=null;resetQuick();
     s.notice='已停止等待，未核对文字或等级，请手动选用。';
     resolve(data.early.rows)
    });return
   }
   if(!data.step)resetQuick();
   if(data.step)$('busy').textContent=data.step;
   else if(data.error)reject(Error(data.error));else {s.notice=data.notice||'';resolve(data.results)}
  };
  worker.postMessage({pixels,w,h,ids,lean:$('lean').checked,showPreview:true,manual:!!boxes.length,records:records.map(({name,cat,sub,en,series})=>({name,cat,sub,en,series})),boxes:boxes.map(b=>b.map(a=>a*k)),scale:+s.config.scale},[pixels.buffer])
 });
 c.width=224;c.height=224;
 for(let r of res){
  r.box=r.box.map(v=>Math.round(v/k));
  let [x,y,w,h]=r.box,z=224/Math.max(w,h);
  ctx.clearRect(0,0,224,224);ctx.drawImage(image,x,y,w,h,(224-w*z)/2,(224-h*z)/2,w*z,h*z);
  r.thumb=c.toDataURL('image/webp',.86)
 }
 return res
}
const golden='#ffc145',light='#f7f9fc',dim='#b4c3d7',mint='#67efff';
function levelText(r){
 let t=String(r.level||'').trim().replace(/^lv\s*\.?\s*/i,'').slice(0,10);
 return /^(满级?|max级?)$/i.test(t)?'满级':t?'LV.'+t.replace(/(\d)\s*级$/,'$1'):''
}
function isMaximum(r){
 const l=levelText(r);
 return l==='满级'||(l==='LV.10'&&r.series==='成长型'&&r.sub!=='近战')
}
function drawing(w,h,outputWidth=0){
 let c=el('canvas'),k=outputWidth?outputWidth/w:Math.min(1.6,15000/h,Math.sqrt((matchMedia("(max-width: 760px)").matches?15500000:30000000)/(w*h)));
 c.width=Math.round(w*k);c.height=Math.round(h*k);
 let a=c.getContext('2d');if(!a)throw Error('画布过大，请减少选用数量');
 a.scale(k,k);a.imageSmoothingQuality='high';
 function rect(x,y,b,d,bg){a.fillStyle=bg;a.fillRect(x,y,b,d)}
 function wash(x,y,b,d,c1,c2){
  let g=a.createLinearGradient(x,y,x+b,y+d);g.addColorStop(0,c1);g.addColorStop(1,c2);rect(x,y,b,d,g)
 }
 function txt(t,x,y,size,width,color=light,align='left',weight=750){
  if(!t)return;
  t=String(t).slice(0,96);a.textAlign=align;a.textBaseline='middle';a.fillStyle=color;
  const font=()=>a.font=weight+' '+size+'px Arial,"Microsoft YaHei","PingFang SC",sans-serif';
  let low=Math.round(size*.72);font();
  while(a.measureText(t).width>width&&size>low){size--;font()}
  if(a.measureText(t).width>width){
   while(t.length&&a.measureText(t+'…').width>width)t=t.slice(0,-1);t+='…'
  }
  a.fillText(t,x,y,width)
 }
 let cache=new Map();
 async function art(r,x,y,b,d,hero=false){
  if(r.cut){
   const im=pic(r.cut);await im.decode();
   const z=Math.min(b/im.width,d/im.height);
   a.drawImage(im,x+(b-im.width*z)/2,y+(d-im.height*z)/2,im.width*z,im.height*z);
   return
  }
  const high=hero&&r.hi,hd=outputWidth&&!high;
  let src=high?'art/h'+r.id+'.webp':sheetURL(r);
  if(hd){
   const sheet='art/'+(90000+Math.floor(r.idx/16))+'.webp';
   src=typeof asset==='function'?asset(sheet):sheet
  }
  if(!cache.has(src)){
   if(cache.size>14)cache.delete(cache.keys().next().value);
   let im=pic(src);cache.set(src,im)
  }
  let im=cache.get(src);
  if(!im.complete||!im.naturalWidth)try{await im.decode()}catch{throw Error('图标加载失败，请检查网络后重试')}
  const stride=hd?4:10;let u=high?im.width:im.width/stride,v=high?im.height:im.height/stride;
  let z=Math.min(b/u,d/v),m=r.idx%(stride*stride);
  a.drawImage(im,high?0:m%stride*u,high?0:Math.floor(m/stride)*v,u,v,x+(b-u*z)/2,y+(d-v*z)/2,u*z,v*z)
 }
 function badge(r,x,y,w,h){
  let l=levelText(r);if(!l)return;
  const top=isMaximum(r),fill=top?golden:mint,ink='#10151b',cut=h*.20;
  a.fillStyle=fill;a.beginPath();a.moveTo(x,y);a.lineTo(x+w,y);a.lineTo(x+w-cut,y+h);a.lineTo(x,y+h);a.fill();
  const crown=top&&w>=130;
  if(crown){
   a.fillStyle=ink;a.beginPath();
   for(const [u,v] of [[.09,.28],[.28,.42],[.46,.16],[.63,.42],[.82,.28],[.73,.68],[.18,.68]])a.lineTo(x+u*h,y+v*h);
   a.fill();rect(x+.19*h,y+.74*h,.53*h,.07*h,ink)
  }
  const offset=crown?h*.85:0;
  a.fillStyle=ink;a.textAlign='center';a.textBaseline='middle';
  a.font='900 '+Math.round(h*(l.length>4?.57:.65))+'px Arial,"Microsoft YaHei",sans-serif';
  a.fillText(l,x+(w-cut+offset)/2,y+h*.54,Math.max(1,w-cut-offset-7))
 }
 function blob(type){
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('当前设备内存不足，请切换到 4K 或减少装备数量')),'image/'+(type==='png'?'png':'jpeg'),.90))
 }
 return {a,art,txt,rect,wash,badge,blob}
}
function order(a,b){return Number(!!b.pin)-Number(!!a.pin)||(a.priority||999)-(b.priority||999)}
function compose(opts){
 const items=opts.items.map(o=>({...(o.cut?clipInfo(o):db.get(o.id)),...o})).sort(order);
 for(const r of items)if(r.amount)r.label=(r.label||r.name)+' ×'+r.amount;
 if(items.length>3500)throw Error('单次最多导出 3500 件装备');
 if(opts.style==='wide')return landscape(opts,items);
 if(opts.style==='full')return panorama(opts,items);
 if(opts.style==='section'&&items.some(r=>r.feature))return overview(opts,items);
 if(['classic','section'].includes(opts.style)&&items.some(i=>i.cut))return clipsLong(opts,items);
 if(special(opts.style))return themed(opts,items);
 return opts.style==='cover'?coverArt(opts,items):longArt(opts,items)
}
async function coverArt(o,items){
 let cars=items.filter(r=>r.cat==='载具'&&(/^1202[01]/.test(r.id)||r.feature==='载具')).sort((a,b)=>order(a,b)||Number(b.id.startsWith('12021'))-Number(a.id.startsWith('12021')));
 const rank=r=>({'成长型':0,'异色':1,'战场痕迹':2}[r.series]??3);
 let garage=cars.slice(0,3),pool=items.filter(r=>!garage.includes(r));
 if(!pool.length){pool=garage;garage=[]}
 let guns=pool.filter(r=>r.cat==='武器'&&!['挂饰','其他','消耗品'].includes(r.sub)).sort((a,b)=>order(a,b)||rank(a)-rank(b));
 const left=(guns.length?guns:pool).slice(0,5),rest=pool.filter(r=>!left.includes(r)).slice(0,garage.length?48:70);
 const {art,txt,rect,wash,badge,blob}=drawing(2400,1350);
 let side=rest.length||garage.length?983:2312;
 wash(0,0,2400,1350,'#171d28','#070a0f');
 rect(44,42,14,79,golden);txt(o.title||'装备精选',88,85,71,1220);
 let stats=[[items.length,'选用装备'],[items.filter(r=>r.series==='成长型').length,'成长型'],[items.filter(r=>r.series==='异色').length,'异色'],[cars.length,'载具皮肤']];
 stats.forEach(([n,t],i)=>{let x=1340+i*255;txt(n,x+84,88,55,112,golden,'right',900);txt(t,x+102,89,30,144,light)});
 rect(44,155,2312,2,'#414953');
 const h=(1100-(left.length-1)*10)/left.length;
 const tasks=[];
 left.forEach((r,i)=>{
  // Name/model, level and artwork each occupy an independent column.
  const y=184+i*(h+10),mid=y+h/2,l=levelText(r);
  const [bg,accent]=[['#49306c','#cf9fff'],['#16484d','#5be1cf'],['#623922','#ffb355'],['#1b3b69','#70c7ff'],['#642438','#fd8da6']][i];
  wash(44,y,side,h,'#111620',bg);rect(44,y,7,h,accent);
  const start=44+Math.round(side*(l ? .38 : .325)),bw=Math.min(225,Math.round(side*.168)),bh=Math.round(bw/2.55);
  const bx=start-bw-19,tw=(l?bx-22:start-14)-70;
  if(l){rect(bx-11,mid-50,2,100,accent+'70');badge(r,bx,mid-bh/2,bw,bh)}
  const name=r.label||(r.cat==='武器'?r.name.split(' - ')[0]:r.name);
  txt(name,70,mid-22,45,tw);txt(r.model||r.sub||r.cat,70,mid+36,30,tw,dim);
  tasks.push(art(r,start,y+10,44+side-start-17,h-20,true))
 });
 let x0=1051,width=1305,bottom=1284;
 if(garage.length){
  let y=rest.length?890:184;
  txt('载具精选',x0,y+23,34,300,golden);
  let w=(width+10)/garage.length;
  garage.forEach((r,i)=>{
   let x=x0+i*w;
   wash(x,y+60,w-10,bottom-y-60,'#273242','#131b24');
   tasks.push(art(r,x+8,y+74,w-26,bottom-y-150,true));txt(r.label||r.name,x+w/2-5,bottom-41,31,w-36,light,'center')
  })
 }
 if(rest.length){
  let height=(garage.length?862:1284)-184;
  let cols=Math.min(10,Math.ceil(Math.sqrt(rest.length*width/height))),rows=Math.ceil(rest.length/cols),w=width/cols,h=height/rows;
  rest.forEach((r,i)=>{
   let x=x0+i%cols*w,y=184+Math.floor(i/cols)*h;
   wash(x,y,w-7,h-7,rank(r)<=1?'#845724':'#303b4d','#171e28');
   let fs=Math.min(27,Math.floor(h*.18));
   tasks.push(art(r,x+4,y+4,w-15,h-fs-22));
   txt(r.label||r.name,x+w/2-4,y+h-fs*.65-11,fs,w-16,light,'center');

  });
  await Promise.all(tasks);
  rest.forEach((r,i)=>badge(r,x0+i%cols*w,184+Math.floor(i/cols)*h,74,30))
 }else await Promise.all(tasks);
 txt(o.mark||'',2356,1318,25,2000,dim,'right');
 return blob(o.format)
}
async function longArt(o,items){
 let cols=[6,8,10,12,14,16].includes(o.cols)?o.cols:10,cell=1760/cols,h=Math.round(cell*1.25),section=o.style==='section';
 let groups=new Map();
 for(let r of items){let group=section?r.cat:'';if(!groups.has(group))groups.set(group,[]);groups.get(group).push(r)}
 let y=o.title?126:25,H=y+30+(o.mark?68:0);
 for(let rows of groups.values())H+=(section?90:0)+h*Math.ceil(rows.length/cols);
 const {art,txt,rect,wash,badge,blob}=drawing(1800,H);
 rect(0,0,1800,H,section?'#0e1319':'#000');txt(o.title,32,69,68,1736);
 for(let [cat,rows] of groups){
  if(cat){rect(25,y+22,10,44,golden);txt(cat,52,y+47,38,800,golden);txt(rows.length+' 件',1770,y+47,29,300,dim,'right');y+=90}
  for(let i=0;i<rows.length;i+=cols){
   const chunk=rows.slice(i,i+cols);
   await Promise.all(chunk.map(async(r,j)=>{
    let x=20+cell*j;
    if(section)wash(x+4,y,cell-8,h-9,'#243041','#171d26');
    await art(r,x+3,y+3,cell-6,cell-6);
    txt(r.label||r.name,x+cell/2,y+cell*1.09,Math.round(cell*.145),cell-12,light,'center');
    badge(r,x+5,y+3,cell*.6,cell*.24)
   }));y+=h
  }
 }
 txt(o.mark,1768,y+37,36,1720,dim,'right');
 return blob(o.format)
}


// Detect a finished contact sheet by repeated white captions on black.
// Keep each caption with its icon. No catalog ids or levels are inferred here.
function sheetBoxes(px,w,h){
 if(h<w*.49||w<300)return null;
 const white=new Float32Array(h),ink=new Float32Array(h),mask=new Uint8Array(w*h);
 for(let i=0,y=0;y<h;y++){
  let a=0,b=0;
  for(let x=0;x<w;x++,i++){
   let k=i*4,r=px[k],g=px[k+1],v=px[k+2];
   if(Math.min(r,g,v)>145)a++;
   if(Math.max(r,g,v)>64){mask[i]=1;b++}
  }
  white[y]=a/w;ink[y]=b/w
 }
 const peaks=[];
 for(let y=1;y<h-3;y++){
  if(white[y]>.72||white[y]<.115||white[y+1]>=.115)continue;
  const step=Math.max(2,Math.round(w*.004));
  let base=0;for(let i=y+step;i<y+step*2;i++)base+=ink[i]||0;
  if(base/step<.11)peaks.push(y)
 }
 let group=[],pitch=0;
 for(let i=0;i<peaks.length;i++)for(let j=i+1;j<peaks.length;j++){
  const d=peaks[j]-peaks[i];if(d>Math.min(w*.28,h*.32))break;
  if(d<Math.max(20,w*.037))continue;
  let found=[peaks[i],peaks[j]],idx=j+1;
  while(idx<peaks.length){
   let pred=found[0]+(found.at(-1)-found[0])*found.length/(found.length-1);
   while(idx<peaks.length&&peaks[idx]<pred-d*.10)idx++;
   if(idx===peaks.length)break;
   if(peaks[idx]>pred+d*.10&&found.length>=4){
    let jump=0;
    for(let gap=1;gap<=2;gap++){
     const goal=pred+gap*(pred-found.at(-1));
     while(idx<peaks.length&&peaks[idx]<goal-d*.09)idx++;
     if(idx<peaks.length&&peaks[idx]<=goal+d*.09){jump=gap;break}
    }
    if(!jump)break;
    const step=pred-found.at(-1);
    for(let j=0;j<jump;j++)found.push(pred+j*step)
   }
   if(idx>=peaks.length||peaks[idx]>found.at(-1)+d*1.12)break;
   found.push(peaks[idx++])
  }
  if(found.length>group.length){group=found;pitch=(found.at(-1)-found[0])/(found.length-1)}
 }
 if(group.length<4||group.length*pitch<h*.33)return null;
 const xsum=new Float32Array(w);
 for(let r=0;r<group.length;r++){
  const y0=group[0]+r*pitch;
  for(let y=Math.max(0,Math.round(y0-.76*pitch));y<y0-.18*pitch;y++)
   for(let x=0;x<w;x++)xsum[x]+=mask[y*w+x]
 }
 // Fit cell centers and side margins to the repeating ink density.
 const total=xsum.reduce((a,b)=>a+b,0);
 let score=0,cols=0,dx=0,margin=0;
 for(let count=4;count<=Math.min(28,Math.floor(w/(.56*pitch)));count++){
  for(let m=0;m<=17;m++){
   let spacing=w/(count+m*.05),pad=(w-count*spacing)/2;
   if(spacing>pitch*1.23)continue;
   let corr=0;
   for(let x=0;x<w;x++)corr-=Math.cos(2*Math.PI*(x+.5-pad)/spacing)*xsum[x];
   if(corr/total>score){score=corr/total;cols=count;dx=spacing;margin=pad}
  }
 }
 if(score<.14||!cols||cols*group.length>1200)return null;
 const cells=[],headers=[];
 for(let r=0;r<group.length;r++){
  const end=group[0]+r*pitch;
  const top=Math.max(0,Math.round(end-pitch*.89)),bottom=Math.min(h,Math.round(end+pitch*.09));
  for(let i=0;i<cols;i++){
   let x=Math.round(margin+i*dx),right=Math.round(margin+(i+1)*dx),active=0;
   for(let y=top;y<bottom;y++)for(let k=x;k<right;k++)active+=mask[y*w+k];
   if(active>.019*(right-x)*(bottom-top))cells.push([x,top,right-x,bottom-top])
  }
 }
 if(cells.length<cols*3)return null;
 const bands=[],edges=[];
 for(let y=0;y<group[0]-pitch*.88;){
  if(white[y]<.68){y++;continue}
  const top=y;while(y<h&&white[y]>=.68)y++;
  edges.push([top,y])
 }
 for(let j=0;j+1<edges.length;j++){
  const top=edges[j][0],bottom=edges[j+1][1];
  if(bottom-top>pitch*.5&&bottom-top<w*.25){bands.push([top,bottom]);j++}
 }
 for(const [top,bottom] of bands){
  const hh=bottom-top,spans=[];
  let start=-1;
  for(let x=0;x<=w;x++){
   let count=0;
   const thick=Math.max(1,Math.round(hh*.035));
   if(x<w)for(let y=top;y<top+thick;y++){
    const k=(y*w+x)*4;
    if(Math.min(px[k],px[k+1],px[k+2])>145)count++
   }
   if(count>thick*.45){if(start<0)start=x}
   else if(start>=0){
    if(x-start>hh*1.4&&x-start<hh*2.9)spans.push([start,top,x-start,hh]);
    start=-1
   }
  }
  if(spans.length>=2&&spans.reduce((s,b)=>s+b[2],0)>.6*w)headers.push(...spans)
 }
 return {headers,cells,cols,rows:group.length}
}
let fragmentSeq=0;
function clipItem(img,box,kind,ordinal,source){
 const [x,y,w,h]=box,scale=Math.min(1,960/Math.max(w,h));
 const c=el('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
 const a=c.getContext('2d');a.drawImage(img,x,y,w,h,0,0,c.width,c.height);
 const cut=c.toDataURL('image/png');
 return {id:'fragment-'+(++fragmentSeq),cut,kind,ordinal,box,thumb:cut,use:true,skip:false,options:[],source}
}
async function detectSheet(s){
 const w=s.img.naturalWidth,h=s.img.naturalHeight;
 const c=el('canvas'),k=Math.min(1,1440/w,4096/h);
 c.width=Math.round(w*k);c.height=Math.round(h*k);
 const a=c.getContext('2d');a.drawImage(s.img,0,0,c.width,c.height);
 const px=a.getImageData(0,0,c.width,c.height).data;
 const sheet=sheetBoxes(px,c.width,c.height);
 if(!sheet)return false;
 const {headers,cells,cols}=sheet;
 function clips(boxes,kind){
  return boxes.map(([x,y,b,d],i)=>{
   const x1=Math.round(x*w/c.width),y1=Math.round(y*h/c.height);
   const item=clipItem(s.img,[x1,y1,Math.round((x+b)*w/c.width)-x1,Math.round((y+d)*h/c.height)-y1],kind,i+1,s.name);
   if(kind==='装备'){item.sourceCols=cols;item.rowStart=i===0||boxes[i-1][1]!==y}
   return item
  })
 }
 s.items=clips(headers,'通行证').concat(clips(cells,'装备'));
 s.rect=null;
 s.msg='识别到装备长图，已按原图选用 '+(headers.length?headers.length+' 张通行证和 ':'')+cells.length+' 件装备。保留图中文字和遮挡，未推断名称或等级。点击卡片可调整。';
 await classifySheet(s,px,c.width,sheet);
 if(!chosen().length&&['cover','full'].includes(chooser.value)&&!pickedTemplate){
  chooser.value='classic';$('columns').value=String([6,8,10,12,14,16].reduce((a,b)=>Math.abs(a-cols)<Math.abs(b-cols)?a:b));styleUI()
 }
 return true
}
function isClip(i){
 return !!i&&typeof i.cut==='string'&&i.cut.length<5500000&&/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(i.cut)&&['装备','通行证','截图'].includes(i.kind)
}
function clipInfo(i){
 return {name:(i.category?.cat||i.kind)+' '+i.ordinal,cat:i.category?.cat||i.kind,sub:i.category?.sub||'原图',cut:i.cut,kind:i.kind,ordinal:i.ordinal}
}
async function clipsLong(o,items){
 const columns=+o.cols||10,section=o.style==='section';
 let y=o.title?130:30;
 const groups=[];
 for(const r of items){
  const key=r.cut?r.kind:section?r.cat:'图鉴装备';
  if(!groups.length||groups.at(-1).key!==key)groups.push({key,rows:[]});
  groups.at(-1).rows.push(r)
 }
 for(const g of groups){
  const pass=g.key==='通行证',single=g.key==='截图';
  g.cols=single?1:pass?Math.min(5,g.rows.length):columns;
  g.step=1752/g.cols;
  g.pitch=Math.round(single?930:pass?g.step*.55:g.step*1.34);
  g.top=y+(section?84:0);
  // Preserve partial rows only when the source and output column counts agree.
  g.lines=[];
  for(const item of g.rows){
   if(!g.lines.length||g.lines.at(-1).length===g.cols||
      (item.rowStart&&item.sourceCols===g.cols&&!item.pin))g.lines.push([]);
   g.lines.at(-1).push(item)
  }
  y=g.top+g.lines.length*g.pitch+18
 }
 const {art,txt,rect,wash,badge,blob}=drawing(1800,y+(o.mark?74:12));
 rect(0,0,1800,y+84,section?'#0e1319':'#000');
 txt(o.title,28,68,64,1740);
 for(const {key,rows,lines,cols,step,pitch,top} of groups){
  if(section){rect(24,top-66,9,42,golden);txt(key,53,top-45,38,1100,golden);txt(rows.length+' 件',1772,top-45,29,290,dim,'right')}
  for(const [n,line] of lines.entries()){
   const left=24+(cols-line.length)*step/2;
   await Promise.all(line.map(async(r,j)=>{
    const x=left+step*j,v=top+n*pitch,pad=section?6:2;
    if(section)wash(x+3,v,step-6,pitch-6,'#243041','#171d26');
    const cap=r.label||(!r.cut?r.name:''),fs=Math.min(32,Math.round(step*.15));
    const bh=levelText(r)?Math.min(52,step*.26):0;
    await art(r,x+pad,v+pad+bh,step-pad*2,pitch-pad*2-bh-(cap?fs+13:0),!r.cut&&step>220);
    if(cap)txt(cap,x+step/2,v+pitch-fs*.68-6,fs,step-10,light,'center');
    if(bh)badge(r,x+5,v,Math.min(step-10,bh*2.8),bh)
   }))
  }
 }
 txt(o.mark,1760,y+27,30,1720,dim,'right');
 return blob(o.format)
}



function shapeClass(v,data,refs){
 let top=-1,best=0,second=0;
 const scores=new Float32Array(categoryTree().size+1);
 for(let i=0;i<refs.length;i++){
  let sum=0;
  for(let k=0,p=i*192;k<192;k++)sum+=v[k]*data[p+k];
  if(sum>best){top=i;best=sum}
  const c=refs[i].group;
  if(sum>scores[c])scores[c]=sum
 }
 if(top<0)return {};
 const {cat,sub,group}=refs[top];
 scores[group]=0;second=Math.max(...scores);
 return {cat,sub,score:Math.round(best/676),gap:Math.round((best-second)/676)}
}
let tree,indexData,activeGroup='',activeType='';
function categoryTree(){
 if(!tree){
  tree=new Map();
  for(const r of db.values()){
   if(!tree.has(r.cat))tree.set(r.cat,new Set());
   if(r.sub&&r.sub!==r.cat)tree.get(r.cat).add(r.sub)
  }
 }
 return tree
}
async function classifySheet(s,px,stride,sheet){
 try{
  if(!indexData){
   const response=await fetch('categories.bin');
   if(!response.ok)throw Error('分类索引未加载');
   const data=new Int8Array(await response.arrayBuffer());
   const names=[...categoryTree().keys()];
   const refs=[...db.values()].filter(r=>Number.isInteger(r.idx)).sort((a,b)=>a.idx-b.idx)
    .map(r=>({cat:r.cat,sub:r.sub,group:names.indexOf(r.cat)}));
   if(!refs.length||data.length!==refs.length*192)throw Error('分类索引版本不符');
   indexData={data,refs}
  }
  const {data,refs}=indexData;
  for(const [i,[x,y,w,h]] of sheet.cells.entries()){
   if(i%12===0){
    $('busy').textContent='正在按图标分类 '+(i+1)+' / '+sheet.cells.length;
    await new Promise(done=>setTimeout(done,0))
   }
   // Ignore captions below the icon. Never replace the crop with a guessed identity.
   const v=shapeVector(px,stride,[x,y,w,Math.floor(h*.78)]);
   const m=shapeClass(v,data,refs);
   if(m.score>=92&&m.gap>=1){
    const item=s.items[sheet.headers.length+i];
    item.category={cat:m.cat,sub:m.sub===m.cat?'':m.sub,guess:true}
   }
  }
 }catch(e){
  console.warn(e);
  s.msg+=' 分类索引暂不可用，可手动分类。'
 }
}
function cleanGroup(c){
 if(c?.cat==='未分类')return {cat:'未分类'};
 if(!c||!categoryTree().has(c.cat))return null;
 return {cat:c.cat,sub:categoryTree().get(c.cat).has(c.sub)?c.sub:'',guess:c.guess===true}
}
function itemGroup(m){
 if(m.cut)return m.category||(m.kind==='通行证'?{cat:'通行证'}:{cat:'未分类'});
 return db.get(m.id)||{cat:'未分类'}
}
function groupLabel(m){
 const {cat,sub,guess}=itemGroup(m);
 return [guess?'推测':'',cat,sub!==cat?sub:''].filter(Boolean).join(' · ')
}
function resetGroups(){activeGroup=activeType='';page=0}
function resetResults(){
 resetGroups();$('filter').selectedIndex=0;$('query').value='';render()
}
function filterGroups(list){
 const bar=$('groups'),type=$('subgroup'),state=$('filter').selectedIndex,q=$('query').value.trim();
 const counts=new Map(),subs=new Map();
 const pool=list.filter(m=>{
  if(![true,!m.skip&&!m.use,m.use,m.skip,current?.items.includes(m),m.use&&!!m.cut,m.use&&!m.cut][state])return false;
  const r=itemGroup(m);
  if(q&&!search({...r,name:[m.label,m.ocr,m.cut?m.kind+' '+m.ordinal:r.name,m.cut?m.ordinal:''].join(' ')},q))return false;
  counts.set(r.cat,(counts.get(r.cat)||0)+1);
  if(r.cat===activeGroup&&r.sub&&r.sub!==r.cat)subs.set(r.sub,(subs.get(r.sub)||0)+1);
  return true
 });
 const order=['武器','载具','服饰','装备','外貌与大厅','通行证','表情与喷漆','名牌与徽章','奖牌','套装与礼包','宝箱与钥匙','货币与道具','未分类'];
 bar.replaceChildren();
 $('groupPanel').hidden=!list.length;
 for(const cat of ['',...new Set([...order,...counts.keys()])]){
  if(cat&&!counts.has(cat)&&activeGroup!==cat)continue;
  const button=el('button',cat||'全部');
  button.append(el('span',cat?counts.get(cat)||0:pool.length));
  button.setAttribute('aria-pressed',String(cat===activeGroup));
  button.onclick=()=>{resetGroups();activeGroup=cat;render()};
  bar.append(button)
 }
 if(activeType&&!subs.has(activeType))subs.set(activeType,0);
 type.replaceChildren(new Option('全部细分',''));
 for(const [name,n] of subs)type.add(new Option(name+' ('+n+')',name));
 type.hidden=!subs.size;type.value=activeType;
 type.onchange=()=>{activeType=type.value;page=0;render()};
 $('resetGroups').hidden=!(activeGroup||q||state);
 $('resetGroups').onclick=resetResults;
 $('groupHint').textContent=(list.some(m=>m.cut)?'裁片分类仅供参考，点卡片可修改。':'')+'筛选只影响列表，导出仍按全部已选用装备。';
 return activeGroup?pool.filter(m=>{
  const r=itemGroup(m);return r.cat===activeGroup&&(!activeType||r.sub===activeType)
 }):pool
}
function editGroup(m){
 const a=$('editGroup'),b=$('editType');
 $('groupEdit').hidden=!m?.cut;
 if(!m?.cut)return;
 const c=itemGroup(m);
 a.replaceChildren(new Option('未分类','未分类'));
 for(const cat of categoryTree().keys())a.add(new Option(cat,cat));
 a.value=c.cat;
 a.onchange=()=>{
  b.replaceChildren(new Option('不指定细分',''));
  for(const sub of categoryTree().get(a.value)||[])b.add(new Option(sub,sub));
  b.hidden=b.options.length===1
 };
 a.onchange();b.value=c.sub||''
}
function saveGroup(m){
 const cat=$('editGroup').value,sub=$('editType').value,old=itemGroup(m);
 if(cat===old.cat&&sub===(old.sub||''))return;
 m.category=cleanGroup({cat,sub})||{cat:'未分类'}
}

async function overview(o,items){
 const parts=new Map();
 for(const r of items){
  const id=r.feature==='武器'?'主打武器':r.feature==='载具'?'载具展示':r.cat||'其他';
  if(!parts.has(id))parts.set(id,[]);
  parts.get(id).push(r)
 }
 const cols=+o.cols||10,step=1728/cols;
 const sections=Array.from(parts,([name,list])=>{
  const hero=name==='主打武器',cars=name==='载具展示';
  const n=hero?2:cars?Math.min(3,list.length):cols;
  return {name,list,hero,cars,n,pitch:hero?240:cars?280:Math.round(step*1.28)}
 });
 const H=sections.reduce((y,s)=>y+92+s.pitch*Math.ceil(s.list.length/s.n),148)+(o.mark?76:32);
 const {rect,txt,art,wash,badge,blob}=drawing(1800,H);
 rect(0,0,1800,H,'#0b1018');rect(0,0,1800,9,golden);
 txt(o.title||'装备一览',40,81,70,1280);txt(items.length+' 件选用',1754,82,36,380,golden,'right');
 let y=148;
 for(const {name,list,hero,cars,n,pitch} of sections){
  rect(40,y+20,10,39,golden);txt(name,66,y+41,38,1060);
  txt(String(list.length).padStart(2,'0'),1756,y+42,34,260,dim,'right');
  y+=84;
  for(let j=0;j<list.length;j+=n){
   const line=list.slice(j,j+n),wide=hero||cars;
   const d=1728/(wide?line.length:n);
   await Promise.all(line.map(async (r,i)=>{
    const x=36+i*d,b=d-10,h=pitch-12;
    wash(x,y,b,h,hero?'#302948':'#222d3e','#141b27');
    if(hero){
     rect(x,y,5,h,golden);
     const label=r.label||(!r.cut?r.name.split(' - ')[0]:'');
     if(label){
      const q=Math.min(264,b*.33);
      if(r.level)badge(r,x+24,y+22,156,56);
      txt(label,x+24,y+117,38,q-30);txt(r.model||'',x+24,y+171,28,q-32,dim);
      await art(r,x+q,y+12,b-q-15,h-24,true)
     }else{
      await art(r,x+10,y+9,b-20,h-18,true);badge(r,x+8,y+8,144,50)
     }
    }else{
     const label=r.label||(!r.cut?r.name:'');
     const fs=cars?32:Math.floor(d*.148),bottom=label?fs+24:6;
     await art(r,x+6,y+7,b-12,h-bottom-7,cars||!!r.hi);
     if(label)txt(label,x+b/2,y+h-fs*.67-9,fs,b-15,light,'center');
     if(r.level)badge(r,x+4,y+4,Math.min(b-8,112),40)
    }
   }));
   y+=pitch
  }
  y+=8
 }
 if(o.mark)txt(o.mark,1756,H-45,30,1650,dim,'right');
 return blob(o.format)
}