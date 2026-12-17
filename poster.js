// Public catalog sheets are loaded on demand. Screenshot pixels never go over the network.
const sheetURL=r=>'art/'+Math.floor(r.idx/100)+'.webp';
function icon(id){
 const r=db.get(id),n=r.idx%100,b=el('span',null,'sprite');
 b.style.backgroundImage='url('+sheetURL(r)+')';
 b.style.backgroundPosition=(n%10*100/9)+'% '+(Math.floor(n/10)*100/9)+'%';
 b.setAttribute('role','img');b.setAttribute('aria-label',r.name);
 return b
}
let worker;
async function recognize(s,boxes){
 const image=s.img,k=Math.min(1,1920/Math.max(image.width,image.height));
 const c=el('canvas'),w=c.width=Math.round(image.width*k),h=c.height=Math.round(image.height*k),ctx=c.getContext('2d');
 ctx.drawImage(image,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h).data;
 const ids=[...db.values()].map(r=>!s.config.cat||s.config.cat===r.cat?r.id:null);
 // Keep dimensions of tiny manually selected tiles.
 const res=await new Promise((resolve,reject)=>{
  worker??=new Worker('recognize.js');
  worker.onerror=()=>{worker.terminate();worker=null;reject(Error('识别模块未加载，请刷新页面重试'))};
  worker.onmessage=({data})=>{
   if(data.step)$('busy').textContent='正在本机匹配装备　'+data.step;
   else if(data.error)reject(Error(data.error));else resolve(data.results)
  };
  worker.postMessage({pixels,w,h,ids,boxes:boxes.map(b=>b.map(a=>a*k)),scale:+s.config.scale},[pixels.buffer])
 });
 c.width=144;c.height=144;
 for(let r of res){
  r.box=r.box.map(v=>Math.round(v/k));
  let [x,y,w,h]=r.box,z=144/Math.max(w,h);
  ctx.clearRect(0,0,144,144);ctx.drawImage(image,x,y,w,h,(144-w*z)/2,(144-h*z)/2,w*z,h*z);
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
function drawing(w,h){
 let c=el('canvas'),k=Math.min(1,15000/h,Math.sqrt(15400000/(w*h)));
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
  const high=hero&&r.hi,src=high?'art/h'+r.id+'.webp':sheetURL(r);
  if(!cache.has(src)){
   if(cache.size>14)cache.delete(cache.keys().next().value);
   let im=pic(src);cache.set(src,im)
  }
  let im=cache.get(src);
  if(!im.complete||!im.naturalWidth)try{await im.decode()}catch{throw Error('图标加载失败，请检查网络后重试')}
  let u=high?im.width:im.width/10,v=high?im.height:im.height/10;
  let z=Math.min(b/u,d/v),m=r.idx%100;
  a.drawImage(im,high?0:m%10*u,high?0:Math.floor(m/10)*v,u,v,x+(b-u*z)/2,y+(d-v*z)/2,u*z,v*z)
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
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('当前设备内存不足，请减少装备数量')),'image/'+(type==='jpg'?'jpeg':'png'),.95))
 }
 return {a,art,txt,rect,wash,badge,blob}
}
function order(a,b){return Number(!!b.pin)-Number(!!a.pin)||(a.priority||999)-(b.priority||999)}
function compose(opts){
 const items=opts.items.map(o=>({...db.get(o.id),...o})).sort(order);
 if(items.length>3500)throw Error('单次最多导出 3500 件装备');
 if(special(opts.style))return themed(opts,items);
 return opts.style==='cover'?coverArt(opts,items):longArt(opts,items)
}
async function coverArt(o,items){
 let cars=items.filter(r=>r.cat==='载具'&&/^1202[01]/.test(r.id)).sort((a,b)=>order(a,b)||Number(b.id.startsWith('12021'))-Number(a.id.startsWith('12021')));
 const rank=r=>({'成长型':0,'异色':1,'战场痕迹':2}[r.series]??3);
 let garage=cars.slice(0,3),pool=items.filter(r=>!garage.includes(r));
 if(!pool.length){pool=garage;garage=[]}
 let guns=pool.filter(r=>r.cat==='武器'&&!['挂饰','其他','消耗品'].includes(r.sub)).sort((a,b)=>order(a,b)||rank(a)-rank(b));
 const left=(guns.length?guns:pool).slice(0,5),rest=pool.filter(r=>!left.includes(r)).slice(0,garage.length?30:50);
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

