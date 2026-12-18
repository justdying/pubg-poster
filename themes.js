// Alternate artwork layouts use the same verified selection and level fields.
const templates=[
 ['wide','横屏全景','16:9','8K'],
 ['full','全景图鉴','竖屏',''],
 ['cover','经典黑金','横版','3840 × 2160'],
 ['neon','霓虹夜战','横版','3840 × 2160'],
 ['race','极速车库','横版','3840 × 2160'],
 ['ice','冰川白','竖版','2880 × 3600'],
 ['classic','经典黑底','长图',''],
 ['section','分类展示','长图','']
];
const special=id=>['neon','race','ice','field','ruby','archive'].includes(id);
function chooseParts(o,items){
 const cars=items.filter(r=>r.cat==='载具'&&(/^1202[01]/.test(r.id)||r.feature==='载具')).sort((a,b)=>order(a,b)||Number(b.id.startsWith('12021'))-Number(a.id.startsWith('12021'))).slice(0,3);
 let pool=items.filter(r=>!cars.includes(r));
 const rank=r=>({'成长型':0,'异色':1,'战场痕迹':2}[r.series]??3);
 const guns=pool.filter(r=>r.cat==='武器'&&!['挂饰','其他','消耗品'].includes(r.sub)).sort((a,b)=>order(a,b)||rank(a)-rank(b));
 const focus=(guns.length?guns:pool).slice(0,5);
 const more=pool.filter(r=>!focus.includes(r));
 const capacity=cars.length?48:70;
 return {cars,focus,rest:more.slice(0,capacity),omitted:Math.max(0,more.length-capacity)}
}
async function themed(o,items){
 if(editions[o.style])return printEdition(o,items);
 const {cars,focus,rest,omitted}=chooseParts(o,items),ice=o.style==='ice',race=o.style==='race';
 const W=ice?1800:2400,H=ice?2250:1350;
 const {a,art,txt,rect,wash,badge,blob}=drawing(W,H),jobs=[];
 const ink=ice?'#102952':'#fff',sub=ice?'#42618b':race?'#f7cfc7':'#c2c8ff';
 const accent=ice?'#1764ed':race?'#ff5637':'#54efff';
 const line=ice?'#b5cde8':race?'#653635':'#41406d';
 const gap=14,outer=50,wide=W-outer*2;
 const add=(...args)=>jobs.push(art(...args));
 function polygon(color,...pts){
  a.beginPath();for(let i=0;i<pts.length;i+=2)a.lineTo(pts[i],pts[i+1]);a.closePath();a.fillStyle=color;a.fill()
 }
 function label(r){return r.label||(r.series==='异色'&&r.model?'异色 '+r.model:r.cat==='武器'?r.name.split(' - ')[0]:r.name)}
 function grid(rows,x,y,w,h,kind){
  const n=rows.length;if(!n)return;
  const small=kind==='more',car=kind==='car';
  let cols=1;
  if(small){
   let best=-Infinity;
   for(let k=1;k<=Math.min(n,16);k++){
    const rows=Math.ceil(n/k),ratio=(w/k)/(h/rows);
    const score=-Math.abs(Math.log(ratio/.94))-(1-n/(rows*k))*.84;
    if(score>best){cols=k;best=score}
   }
  }else if(car)cols=race||ice||!focus.length?n:1;
  else if(race&&cars.length)cols=1;
  else cols=ice?Math.min(n,2):Math.min(n,n===4?2:5);
  let lines=Math.ceil(n/cols),pitch=(h+gap)/lines;
  rows.forEach((r,i)=>{
   let j=Math.floor(i/cols),k=i%cols;
   const across=small?cols:Math.min(cols,n-j*cols);
   const width=(w+gap)/across-gap,height=pitch-gap;
   const X=x+k*(width+gap),Y=y+j*pitch;
   const tint=ice?'#fff':race?(car?'#60180f':'#291e22'):['#352567','#193263','#442153','#1a4056','#413269'][i%5];
   wash(X,Y,width,height,tint,ice?'#f7fbff':race?'#16171d':'#10132d');
   if(small){
    const fs=Math.min(27,height*.195,width*.185);
    const b=levelText(r)?Math.min(38,height*.24):0;
    rect(X,Y,width,4,r.series==='异色'?golden:line);
    add(r,X+6,Y+6+b,width-12,height-fs-21-b);
    if(b)badge(r,X,Y,Math.min(width-4,b*2.75),b);
    txt(label(r),X+width/2,Y+height-fs*.68-5,Math.floor(fs),width-10,ink,'center');
    return
   }
   a.save();a.beginPath();a.rect(X,Y,width,height);a.clip();
   if(race){
    const edge=X+width*.78;
    for(let t=0;t<4;t++){
     const p=edge+t*height*.13;
     polygon(car?'#ff59394d':'#ff56371c',p,Y,p+.075*height,Y,p-.46*height,Y+height,p-.535*height,Y+height)
    }
   }else if(!ice){
    const color=['#fa6ddb','#59eaff','#ff8a5e','#8d8cff','#6afce2'][i%5];
    rect(X,Y,width,5,color);
    a.shadowColor=color;a.shadowBlur=22;a.strokeStyle=color+'85';a.lineWidth=4;
    a.beginPath();a.arc(X+width*.5,Y+height*.44,Math.min(width*.37,height*.36),0,2*Math.PI);a.stroke();
   }else{
    rect(X,Y,7,height,car?'#7faeff':'#2366d7');
    polygon('#e5efff',X+width,Y,X+width,Y+height,X+width*.6,Y+height)
   }
   a.restore();
   const side=!car&&(width/height>2.45||race&&cars.length);
   const has=!!levelText(r);
   if(side){
    const bh=Math.min(61,height*.36),bw=bh*2.69;
    const cut=width*(has ? .425 : .31),tw=cut-(has?bw+16:0)-34;
    txt(label(r),X+22,Y+height*.407,39,tw,ink);
    txt(r.model||r.sub||r.cat,X+22,Y+height*.69,26,tw,sub);
    if(has)badge(r,X+cut-bw-13,Y+(height-bh)/2,bw,bh);
    add(r,X+cut,Y+9,width-cut-16,height-18,true)
   }else{
    const bottom=Math.min(height*.32,102),bh=Math.min(56,bottom*.64),bw=bh*2.65;
    const tw=width-44-(has?bw+14:0);
    add(r,X+16,Y+14,width-32,height-bottom-23,true);
    rect(X,Y+height-bottom,width,bottom,ice?'#f2f7ff':'#080d1d88');
    const center=Y+height-bottom/2;
    if(has)badge(r,X+width-bw-18,center-bh/2,bw,bh);
    if(car)txt(label(r),X+width/2-(has?bw/2:0),center,Math.min(38,bottom*.55),tw,ink,'center');
    else{
     txt(label(r),X+20,center-bottom*.16,Math.min(39,bottom*.43),tw,ink);
     txt(r.model||r.sub||r.cat,X+20,center+bottom*.23,Math.min(25,bottom*.29),tw,sub)
    }
   }
  })
 }
 wash(0,0,W,H,...(ice?['#f1f8ff','#c1dafa']:race?['#261317','#0c0f14']:['#160e36','#060a1c']));
 if(race){
  polygon('#d52d1e',0,0,W*.52,0,W*.48,154,0,154);
  for(let j=0;j<3;j++){let p=W*.52+14+j*34;polygon('#ff5637',p,0,p+20,0,p+20-W*.04,154,p-W*.04,154)}
 }else if(ice){
  rect(0,0,W,15,accent);polygon('#dcecff',1070,0,W,0,W,179,920,179)
 }else{
  let g=a.createLinearGradient(0,0,W,0);g.addColorStop(0,'#fb57f7');g.addColorStop(.55,'#775bff');g.addColorStop(1,accent);rect(0,0,W,11,g);
  for(let i=0;i<28;i++)rect(outer+i*21,148,12,4,i%3?accent:'#fd6cfc')
 }
 txt(o.title||'装备精选',outer,84,ice?70:74,ice?982:1060,ink);
 const stats=[[items.length,'选用装备'],[items.filter(r=>r.series==='成长型').length,'成长型'],[items.filter(r=>r.series==='异色').length,'异色'],[items.filter(r=>r.cat==='载具'&&(/^1202[01]/.test(r.id)||r.feature==='载具')).length,'整车']];
 const step=ice?170:236;
 stats.forEach(([n,t],i)=>{let x=W-outer-(3.5-i)*step;txt(String(n).padStart(2,'0'),x,65,53,step-12,accent,'center',900);txt(t,x,119,25,step-10,sub,'center')});
 const top=184,end=H-83,area=end-top;
 if(ice){
  const height=rest.length?(cars.length?850:930):area;
  const strip=cars.length?(focus.length?Math.round(height*.39):height):0;
  if(focus.length)grid(focus,outer,top,wide,height-(strip?strip+gap:0),'focus');
  if(strip)grid(cars,outer,top+height-strip,wide,strip,'car');
  if(rest.length)grid(rest,outer,top+height+24,wide,area-height-24,'more')
 }else if(race){
  const height=rest.length?(rest.length>30?535:645):area;
  const first=cars.length&&focus.length?1210:wide;
  if(cars.length){
   if(cars.length>1){
    const split=Math.floor(height*.58);
    grid(cars.slice(0,1),outer,top,first,split,'car');
    grid(cars.slice(1),outer,top+split+gap,first,height-split-gap,'car')
   }else grid(cars,outer,top,first,height,'car')
  }
  if(focus.length)grid(focus,cars.length?outer+first+gap:outer,top,cars.length?wide-first-gap:wide,height,'focus');
  if(rest.length)grid(rest,outer,top+height+24,wide,area-height-24,'more')
 }else{
  const height=rest.length||cars.length?(focus.length===4?480:428):area;
  const bottom=focus.length?top+height+22:top;
  grid(focus,outer,top,wide,height,'focus');
  if(rest.length)grid(rest,outer,bottom,cars.length?wide-650:wide,end-bottom,'more');
  if(cars.length)grid(cars,rest.length?W-outer-628:outer,bottom,rest.length?628:wide,end-bottom,'car')
 }
 rect(outer,H-62,wide,2,line);
 txt(omitted?'另有 '+omitted+' 件未展示 · 长图可查看全部':'PUBG   /   装备画报',outer,H-30,24,680,sub);
 txt(o.mark,W-outer,H-30,26,wide-710,sub,'right');
 await Promise.all(jobs);return blob(o.format)
}


// Layouts with an explicit display limit report any hidden entries.
const editions={
 field:['战术橄榄','方图','2880 × 2880','方形封面。首件置顶装备放大展示，最多展示 9 件。',9],
 ruby:['朱砂鎏金','竖版','2592 × 4608','手机全屏海报。上方突出 3 件装备，下方最多展示 16 件。',19],
 archive:['蓝图档案','长图','','按类别展开全部装备，保留型号、名称和等级。',0]
};
for(const [id,info] of Object.entries(editions))templates.splice(templates.length-2,0,[id,...info.slice(0,3)]);
function caption(r){
 return r.label||(r.cat==='武器'&&r.model?r.name.replace(/\s+-\s+[^-]+$/,''):r.name)
}
async function printEdition(o,items){
 if(o.style==='archive')return blueprint(o,items);
 const red=o.style==='ruby',W=red?1620:1800,H=red?2880:1800;
 const {a,art,txt,rect,wash,badge,blob}=drawing(W,H);
 const gold=red?'#ffdf94':'#d8fb65',white=red?'#fff1d7':'#f8faeb',pale=red?'#f0c795':'#b9c4a9';
 const select=items.slice().sort((a,b)=>order(a,b)||Number(!!b.hi)-Number(!!a.hi)).slice(0,editions[o.style][4]);
 const heroes=select.slice(0,red?3:1),extras=select.slice(heroes.length);
 function frame(x,y,w,h,ink,size=2){a.strokeStyle=ink;a.lineWidth=size;a.strokeRect(x,y,w,h)}
 function path(points,ink,size){
  a.strokeStyle=ink;a.lineWidth=size;a.beginPath();points.forEach(p=>a.lineTo(...p));a.stroke()
 }
 function seal(x,y,s){
  a.save();a.translate(x,y);a.rotate(Math.PI/4);
  frame(-s,-s,s*2,s*2,gold,4);frame(-s*.76,-s*.76,1.52*s,s*1.52,gold,2);
  for(let i=0;i<4;i++){
   path([[-s*.55,-s*.55],[0,-s*.55],[0,-s*.22],[-s*.25,-s*.22]],gold,4);a.rotate(Math.PI/2)
  }
  a.restore()
 }
 wash(0,0,W,H,...(red?['#922028','#240815']:['#282e23','#0b110f']));
 if(red){
  frame(26,26,W-52,H-52,'#bd844d',3);frame(39,39,W-78,H-78,'#bd844d',1);
  for(let i=0;i<7;i++){
   a.beginPath();a.arc(W*.75,0,240+38*i,0,Math.PI);a.strokeStyle='#ffcf8429';a.lineWidth=3;a.stroke()
  }
  seal(155,154,52);
  txt(o.title||'珍藏图鉴',274,144,85,1245,white);
  txt('精选 '+select.length+' 件     /     成长型 '+select.filter(r=>r.series==='成长型').length+' 件     /     异色 '+select.filter(r=>r.series==='异色').length+' 件',278,237,35,1250,gold);
 }else{
  rect(0,0,22,H,gold);
  for(let i=0;i<18;i++)rect(1250+i*28,54,i%3?9:16,38,gold);
  txt('P U B G    /    F I E L D   K I T',76,78,32,1110,gold);
  txt(o.title||'战术装备库',70,190,89,1370,white);
  txt(select.length+' 件精选',1730,202,44,300,pale,'right')
 }
 const start=red?324:292,x=red?84:72,width=W-2*x,end=H-(red?159:137);
 const remain=end-start,gap=red?22:18;
 const stage=extras.length?(red?(extras.length<=4?1690:1160):(extras.length<=4?870:615)):remain;
 const hh=(stage-(heroes.length-1)*gap)/heroes.length;
 const jobs=[];
 heroes.forEach((r,i)=>{
  const y=start+i*(hh+gap),mid=y+hh/2;
  wash(x,y,width,hh,...(red?['#3d0b17','#a63227']:['#171e15','#465035']));
  frame(x,y,width,hh,red?'#d59a5e':'#879368',2);
  const big=hh>770,zone=big?width:width*(red?.35:.36);
  const ax=x+(big?34:zone),ay=y+(big?78:21),aw=x+width-ax-36,ah=big?hh-338:hh-42;
  a.save();a.beginPath();a.rect(x+3,y+3,width-6,hh-6);a.clip();
  const cx=ax+aw*.5,cy=ay+ah*.5;
  if(red){
   const radius=Math.min(aw*.42,ah*.61);
   let g=a.createRadialGradient(cx,cy,10,cx,cy,radius);
   g.addColorStop(0,'#ee935688');g.addColorStop(1,'#f7b04400');rect(ax,ay,aw,ah,g);
   for(let k=0;k<3;k++){
    a.beginPath();a.arc(cx,cy,radius-k*12,0,Math.PI*2);a.strokeStyle='#fede9970';a.lineWidth=k===0?5:1;a.stroke()
   }
  }else{
   for(let k=ax;k<ax+aw;k+=54)rect(k,ay,1,ah,'#dcffab23');
   for(let k=ay;k<ay+ah;k+=54)rect(ax,k,aw,1,'#dcffab23');
   for(let u of [-1,1])for(let v of [-1,1]){
    let px=cx+u*(aw/2-20),py=cy+v*(ah/2-20);
    path([[px-u*48,py],[px,py],[px,py-v*48]],gold,5)
   }
  }
  a.restore();
  const tx=x+40,ty=big?y+hh-142:mid,has=!!levelText(r);
  const tw=zone-(big&&has?365:82);
  txt([r.cat,r.series||r.sub].filter(Boolean).join('   /   '),tx,ty-(big?74:104),32,tw,gold);
  txt(caption(r),tx,ty-(big?0:38),big?76:red?58:66,tw,white);
  if(r.model&&r.model!==caption(r))txt(r.model,tx,ty+(big?74:28),36,tw,pale);
  if(has)badge(r,big?x+width-305:tx,big?ty-49:ty+67,big?256:202,big?98:72);
  jobs.push(art(r,ax+24,ay+12,aw-48,ah-24,true))
 });
 if(extras.length){
  const top=start+stage+gap,cols=Math.min(4,extras.length),rows=Math.ceil(extras.length/cols),ch=(end-top+gap)/rows-gap;
  extras.forEach((r,i)=>{
   const row=Math.floor(i/cols),c=i%cols,count=Math.min(cols,extras.length-row*cols);
   const cw=(width+gap)/count-gap,X=x+c*(cw+gap),Y=top+row*(ch+gap);
   wash(X,Y,cw,ch,...(red?['#791c22','#420f1c']:['#333c2c','#192018']));
   frame(X,Y,cw,ch,red?'#b97148':'#627653',1.5);
   const b=levelText(r)?51:0,wide=cw>650;
   if(b)badge(r,X+13,Y+12,142,b);
   jobs.push(art(r,X+16,Y+14+b,cw-32,ch-96-b,wide||!!r.hi));
   txt(caption(r),X+cw/2,Y+ch-43,red?35:38,cw-36,white,'center')
  })
 }
 const missed=items.length-select.length;
 rect(x,H-104,width,2,red?'#be804e':'#687955');
 txt(missed?'另有 '+missed+' 件未展示':'PUBG   /   装备画报',x,H-70,28,510,pale);
 txt(o.mark,W-x,H-70,30,width-540,gold,'right');
 await Promise.all(jobs);return blob(o.format)
}
async function blueprint(o,items){
 const W=1800,cols=[6,8,10,12,14,16].includes(o.cols)?o.cols:10;
 const step=1712/cols,pitch=Math.round(step*1.48),groups=new Map();
 for(let r of items){if(!groups.has(r.cat))groups.set(r.cat,[]);groups.get(r.cat).push(r)}
 let y=o.title?173:48,H=y+108;
 for(let list of groups.values())H+=108+Math.ceil(list.length/cols)*pitch;
 const {a,art,txt,rect,wash,badge,blob}=drawing(W,H),ice='#95f6fa';
 rect(0,0,W,H,'#061829');
 if(o.title){txt(o.title,44,84,73,1420);txt(items.length+' 件',1756,91,43,264,ice,'right')}
 for(let [cat,list] of groups){
  wash(44,y,1712,82,'#186678','#0b2841');rect(44,y,9,82,ice);
  txt(cat,76,y+43,42,1250);txt(list.length+' 件',1720,y+43,33,320,ice,'right');
  y+=98;
  for(let i=0;i<list.length;i+=cols){
   await Promise.all(list.slice(i,i+cols).map(async(r,j)=>{
    const x=44+j*step,w=step-7,h=pitch-12;
    rect(x,y,w,h,'#102f48');rect(x,y,w,3,r.series==='异色'?'#f9bf51':'#328496');
    for(let t=1;t<5;t++){
     rect(x+t*w/5,y+5,1,w-6,'#2a465c');rect(x,y+t*w/5,w,1,'#2a465c')
    }
    const b=levelText(r)?w*.21:0;
    await art(r,x+5,y+b+6,w-10,w-b-9);
    if(b)badge(r,x+2,y+3,w*.6,b);
    txt(caption(r),x+w/2,y+w*1.112,Math.round(w*.153),w-10,light,'center');
    txt(r.model||r.sub,x+w/2,y+w*1.337,Math.round(w*.12),w-10,ice,'center',500)
   }));y+=pitch
  }
  y+=10
 }
 txt(o.mark||'PUBG   /   装备画报',1756,H-57,32,1712,ice,'right');
 return blob(o.format)
}

// One slot per selected record. Plan every row before allocating the canvas.
function inventoryLayout(items,density){
 const buckets=Array.from({length:8},()=>[]);
 for(const r of items){
  const k=r.cut&&!r.feature?7:r.feature==='武器'||r.series==='成长型'?0:
   r.feature==='载具'||r.cat==='载具'&&/^1202[01]/.test(r.id)?1:
   r.cat==='武器'?2:r.cat==='服饰'||r.cat==='装备'?3:
   r.cat==='外貌与大厅'||r.cat==='表情与喷漆'?4:r.cat==='货币与道具'?5:6;
  buckets[k].push(r)
 }
 const names=['主打武器','载具展示','武器与异色','服饰与装备','外貌与大厅 · 动作','货币与道具','其他收藏','原图补充'];
 if(!buckets[2].some(r=>r.series==='异色'))names[2]='武器皮肤';
 const colors=['#fbc152','#60dfd2','#ae9aff','#87baf9','#ff99ba','#ffce79','#a7bed9','#7cd7ef'];
 const rows=[],cols=Math.min(16,Math.max(6,Number(density)||8));
 let y=194,serial=0;
 buckets.forEach((arr,k)=>{
  if(!arr.length)return;
  const wide=k<2,limit=k===0?2:k===1?3:k===5?Math.min(6,cols):cols;
  const lineCount=Math.ceil(arr.length/limit);
  const pitch=k===0?302:k===1?378:k===5?170:Math.round(2320/cols*1.10+28);
  const lines=[];let pos=0;
  const group={k,title:names[k],color:colors[k],count:arr.length,y,lines,num:++serial};
  rows.push(group);y+=95;
  for(let t=0;t<lineCount;t++){
   const count=Math.ceil((arr.length-pos)/(lineCount-t));
   const list=arr.slice(pos,pos+count);
   lines.push({list,y,pitch,step:2320/(wide?count:Math.max(count,Math.min(limit,Math.ceil(limit*.64))))});
   pos+=count;y+=pitch
  }
  y+=18
 });
 return {rows,height:y+94}
}
async function panorama(o,items){
 const {rows,height:H}=inventoryLayout(items,o.cols);
 const {a,art,txt,rect,wash,badge,blob}=drawing(2400,H);
 const ink='#0b1018',gold='#ffbf43',steel='#93a5ba',white='#f8fafc';
 const pad=n=>String(n).padStart(2,'0');
 const slash=(x,y,w,h,c)=>{
  a.fillStyle=c;a.beginPath();a.moveTo(x+16,y);a.lineTo(x+w,y);a.lineTo(x+w-16,y+h);a.lineTo(x,y+h);a.fill()
 };
 function label(t,x,y,w,sz){
  if(!t)return;
  t=String(t).trim();
  a.font='700 '+sz+'px Arial,"Microsoft YaHei",sans-serif';
  if(a.measureText(t).width<w){txt(t,x,y,sz,w,white,'center',700);return}
  let split=1,balance=Infinity;
  for(let j=1;j<t.length;j++){
   if(/[（(《「]/.test(t[j-1])||/[）)》」]/.test(t[j]))continue;
   const l=a.measureText(t.slice(0,j)).width,r=a.measureText(t.slice(j)).width;
   const cost=Math.max(l,r)+(/[a-zA-Z0-9]/.test(t[j-1])&&/[a-zA-Z0-9]/.test(t[j])?sz*5:0);
   if(cost<balance){balance=cost;split=j}
  }
  txt(t.slice(0,split).trim(),x,y-sz*.57,sz,w,white,'center',700);
  txt(t.slice(split).trim(),x,y+sz*.57,sz,w,white,'center',700)
 }
 rect(0,0,2400,H,ink);
 wash(0,0,2400,180,'#202a39','#0d121c');
 for(let j=720;j<2400;j+=32)slash(j,0,18,180,'#ffffff07');
 rect(0,0,2400,9,gold);
 slash(45,48,210,88,gold);txt('PUBG',148,95,62,166,ink,'center',950);
 txt(o.title||'装备全览',290,94,74,948);
 const stats=[[items.length,'展示总数'],[items.filter(r=>r.series==='成长型').length,'成长型'],[items.filter(r=>r.series==='异色').length,'异色'],[items.filter(r=>r.feature==='载具'||!r.cut&&r.cat==='载具').length,'载具']];
 stats.forEach(([n,title],i)=>{
  const x=1400+258*i;
  rect(x-128,47,2,90,'#344255');
  txt(pad(n),x,73,62,233,gold,'center',900);txt(title,x,134,28,224,dim,'center')
 });
 const drawn=new Set();
 for(const {k,title,color,count,y,lines,num} of rows){
  slash(44,y+21,82,49,color);txt(pad(num),83,y+47,29,53,ink,'center',900);
  txt(title,147,y+46,41,620);rect(610,y+47,1610,2,'#2c3a4e');
  txt(count+' 件',2352,y+47,31,170,color,'right');
  for(const line of lines){
   const {list,y,pitch,step}=line,h=pitch-14,w=step-14;
   for(let i=0;i<list.length;i++){
    const r=list[i],x=47+i*step+(2320-list.length*step)/2;
    if(drawn.has(r))throw Error('排版遇到重复记录');
    drawn.add(r);
    const main=k===0,car=k===1,coin=k===5;
    const c=r.series==='异色'?'#fa8dce':main?['#ba8cff','#5ae1d2','#f6b465','#7db9fc','#f49aae','#99ce9a'][(i+2*lines.indexOf(line))%6]:color;
    wash(x,y,w,h,'#1b2534','#111925');
    if(main||car){
     const g=a.createRadialGradient(x+w*.63,y+h*.62,0,x+w*.63,y+h*.62,w*.53);
     g.addColorStop(0,c+'47');g.addColorStop(1,c+'00');rect(x,y,w,h,g);
     for(let n=0;n<4;n++)slash(x+w-125+n*26,y+10,22,54,c+'30')
    }
    rect(x,y,main?8:w,main?h:4,c+(main?'':'cc'));
    const name=r.label||(r.cut?'':r.name);
    if(main){
     const b=Math.min(370,w*.35);
     if(name){
      if(r.level)badge(r,x+34,y+34,190,66);
      txt(r.label||r.name.split(' - ')[0],x+34,y+(r.level?162:121),51,b-36);
      txt(r.model||'',x+34,y+(r.level?229:195),34,b-36,dim);
      await art(r,x+b,y+14,w-b-22,h-28,true)
     }else{
      await art(r,x+15,y+8,w-30,h-16,true);badge(r,x+20,y+16,148,54)
     }
    }else if(car){
     await art(r,x+14,y+14,w-28,h-(name?90:24),true);
     if(name)txt(name,x+w/2,y+h-43,38,w-45,white,'center')
    }else if(coin&&name){
     const u=Math.min(143,w*.37);
     await art(r,x+6,y+13,u,h-26,true);
     label(r.amount?name.replace(/ ×\d+$/,''):name,x+(w+u)/2,y+(r.amount?52:h/2),w-u-25,30);
     if(r.amount)txt('×'+r.amount,x+(w+u)/2,y+110,42,w-u-18,gold,'center',900)
    }else{
     const size=Math.min(31,Math.round(w*.117)),foot=name?size*2.85:0;
     await art(r,x+9,y+13,w-18,h-foot-19,!!r.hi);
     if(name){
      rect(x,y+h-foot,w,foot,'#080c145c');
      label(name,x+w/2,y+h-foot*.5,w-17,size)
     }
     if(r.series==='异色'){slash(x+6,y+8,105,42,c);txt('异色',x+58,y+30,26,78,ink,'center')}
     else if(r.level)badge(r,x+6,y+8,Math.min(125,w-10),41)
    }
   }
  }
 }
 if(drawn.size!==items.length)throw Error('展示数量不一致，请重新生成');
 rect(46,H-86,2308,2,'#344255');
 for(let i=0;i<3;i++)slash(44+i*25,H-58,29,32,gold);
 const originals=items.filter(r=>r.cut).length;
 txt(o.mark||(originals?'图鉴 '+(items.length-originals)+' 件    /    原图 '+originals+' 张':'装备全览'),148,H-41,29,1690,dim);
 txt('共 '+drawn.size+' 件',2352,H-41,30,500,gold,'right');
 return blob(o.format)
}

// Full inventory in a fixed 16:9 frame. Allocate each record exactly once.
function wideLayout(items){
 const mains=[],cars=[],grid=[];
 for(const r of items){
  if(mains.length<8&&(r.feature==='武器'||r.series==='成长型'))mains.push(r);
  else if(cars.length<3&&(r.feature==='载具'||r.cat==='载具'&&!r.cut&&/^1202[01]/.test(r.id)))cars.push(r);
  else grid.push(r)
 }
 const group=r=>r.cut?9:r.series==='异色'?0:({武器:1,载具:2,服饰:3,装备:4,外貌与大厅:5,表情与喷漆:6,货币与道具:7}[r.cat]??8);
 grid.sort((a,b)=>order(a,b)||group(a)-group(b));
 const left=!grid.length?2320:!mains.length&&!cars.length?0:items.length>120?746:items.length>70?850:946;
 const width=left?2320-left-24:2320;
 const n=grid.length;
 let cols=1,rows=1,cost=Infinity;
 for(let i=1;i<=n;i++){
  const y=Math.ceil(n/i),fraction=(width/i)/(1090/y);
  const penalty=Math.abs(Math.log(fraction/.92))+.85*(i*y-n)/n;
  if(penalty<cost){cols=i;rows=y;cost=penalty}
 }
 return {mains,cars,grid,left,width,cols,rows,group}
}
async function landscape(o,items){
 const {mains,cars,grid,left,width,cols,rows,group}=wideLayout(items);
 const output=o.width===3840?3840:7680;
 const {a,art,txt,rect,wash,badge,blob}=drawing(2400,1350,output);
 const W=2400,ink='#0a101a',paper='#f6f8ff',gray='#a8bdd5',gold='#ffbf42';
 const accents=['#ff93c7','#b09afc','#69e0d0','#91baf8','#57c8f5','#ed9dba','#dd90ff','#f4bf60','#89b7cd','#959fae'];
 function stripe(x,y,w,h,color,skew=12){
  a.beginPath();a.moveTo(x+skew,y);a.lineTo(x+w,y);a.lineTo(x+w-skew,y+h);a.lineTo(x,y+h);a.fillStyle=color;a.fill()
 }
 function heading(x,y,w,name,count,color=gold){
  for(let j=0;j<3;j++)stripe(x+j*13,y+9,15,31,color,7);
  txt(name,x+54,y+26,34,303);
  rect(x+286,y+24,w-423,2,'#364256');
  txt(count+' 件',x+w-3,y+26,27,132,color,'right')
 }
 function lines(value,x,y,size,w){
  const t=String(value||'').trim();
  if(!t)return;
  a.font='700 '+size+'px Arial,"Microsoft YaHei",sans-serif';
  if(a.measureText(t).width<=w){txt(t,x,y,size,w,paper,'center',700);return}
  let best=Infinity,k=0;
  for(let j=1;j<t.length;j++){
   if(/[（(《「]/.test(t[j-1])||/[）)》」]/.test(t[j]))continue;
   const weight=/[a-z0-9]/i.test(t[j-1])&&/[a-z0-9]/i.test(t[j])?size*5:0;
   const score=Math.max(a.measureText(t.slice(0,j)).width,a.measureText(t.slice(j)).width)+weight;
   if(score<best){k=j;best=score}
  }
  txt(t.slice(0,k).trim(),x,y-size*.56,size,w,paper,'center',700);
  txt(t.slice(k).trim(),x,y+size*.56,size,w,paper,'center',700)
 }
 wash(0,0,W,1350,'#151e2e','#060b13');
 wash(0,0,W,118,'#26354c','#0b101a');
 for(let i=730;i<W;i+=37)stripe(i,0,88,118,'#ffffff07',85);
 rect(0,0,W,7,gold);stripe(38,30,184,66,gold,15);
 txt('PUBG',128,65,50,146,ink,'center',950);txt(o.title||'装备全览',253,66,62,890);
 const counts=[[items.length,'展示总数'],[items.filter(r=>r.series==='成长型').length,'成长型'],[items.filter(r=>r.series==='异色').length,'异色'],[items.filter(r=>r.feature==='载具'||!r.cut&&r.cat==='载具').length,'载具']];
 counts.forEach(([n,t],i)=>{
  const x=1244+i*287;
  rect(x,36,2,53,'#455672');txt(String(n).padStart(2,'0'),x+117,66,53,103,gold,'right',900);
  txt(t,x+133,68,28,144,gray)
 });
 const carHeight=!cars.length?0:!mains.length?1170:mains.length>5?278:332;
 const tasks=[];
 if(mains.length){
  heading(40,135,left,'主打武器',mains.length);
  const across=!grid.length&&mains.length>4?2:1;
  const unit=(1106-carHeight)/Math.ceil(mains.length/across);
  mains.forEach((r,i)=>{
   const w=(left+10)/across-10,x=40+i%across*(w+10),y=197+Math.floor(i/across)*unit,h=unit-10;
   const c=['#c394ff','#51e5da','#ffb354','#67b4ff','#ff8aba','#98e8b2'][i%6];
   wash(x,y,w,h,'#141d2e','#1a2535');
   let g=a.createRadialGradient(x+w*.62,y+h*.57,0,x+w*.62,y+h*.6,w*.52);
   g.addColorStop(0,c+'55');g.addColorStop(1,c+'00');rect(x,y,w,h,g);
   rect(x,y,6,h,c);
   for(let j=0;j<3;j++)stripe(x+w-89+j*21,y+9,24,36,c+'40',16);
   const name=r.label||(!r.cut?r.name.split(' - ')[0]:'');
   const short=h<164,b=Math.min(362,w*(short?.42:.335));
   if(name){
    const mid=y+h/2;
    if(short){
     const tw=r.level?b*.55:b;
     txt(name,x+19,mid-18,32,tw-23);txt(r.model,x+19,mid+21,23,tw-23,gray);
     if(r.level)badge(r,x+tw,mid-24,b-tw-7,48)
    }else{
     const center=mid+(r.level?30:0);
     if(r.level)badge(r,x+25,mid-82,160,52);
     txt(name,x+25,center-1,42,b-29);txt(r.model,x+26,center+46,27,b-30,gray)
    }
   }
   const start=name?b:12;
   tasks.push(()=>art(r,x+start,y+7,w-start-18,h-14,true))
  })
 }
 if(cars.length){
  const y=1303-carHeight;
  heading(40,y,left,'载具展示',cars.length,'#68e1d0');
  const stacked=!mains.length&&!!grid.length;
  const w=stacked?left:(left+10)/cars.length-10,h=(carHeight-57)/(stacked?cars.length:1)-10;
  cars.forEach((r,i)=>{
   const x=40+(stacked?0:i*(w+10)),top=y+57+(stacked?i*(h+10):0),name=r.label||(!r.cut?r.name:'');
   wash(x,top,w,h,'#253648','#0f1a27');rect(x,top,w,3,'#68e1d0');
   if(name)lines(name,x+w/2,top+h-31,Math.min(24,Math.round(w*.068)),w-18);
   tasks.push(()=>art(r,x+6,top+9,w-12,h-(name?66:16),true))
  })
 }
 if(grid.length){
  const x0=W-40-width;
  heading(x0,135,width,'分类库存',grid.length);
  const dx=width/cols,dy=1106/rows,gap=Math.min(9,dx*.053,dy*.047);
  grid.forEach((r,i)=>{
   const row=Math.floor(i/cols),used=Math.min(cols,grid.length-row*cols);
   const x=x0+(i%cols+(cols-used)/2)*dx,y=197+row*dy,w=dx-gap,h=dy-gap;
   const color=accents[group(r)],name=r.label||(!r.cut?r.name:'');
   const fs=Math.max(4,Math.min(30,Math.floor(Math.min(w*.132,h*.137)))),foot=name?fs*2.46:0;
   wash(x,y,w,h,'#273346','#151e2c');rect(x,y,w,Math.min(3,h*.03),color);
   if(name){
    rect(x,y+h-foot,w,foot,'#080d1688');
    lines(name,x+w*.5,y+h-foot*.48,fs,w*.96)
   }
   tasks.push(async()=>{
    await art(r,x+gap*.42,y+gap*.62,w-gap*.84,h-foot-gap,true);
    if(r.level)badge(r,x+2,y+3,Math.min(97,w*.75),Math.min(35,h*.28));
    else if(r.series==='异色'){
     const q=Math.min(w*.49,h*.53,92);rect(x,y,q,q*.42,color);
     txt('异色',x+q*.5,y+q*.22,q*.29,q*.94,ink,'center')
    }
   })
  })
 }
 if(tasks.length!==items.length)throw Error('海报与清单数量不符');
 for(let i=0;i<tasks.length;i+=6)await Promise.all(tasks.slice(i,i+6).map(fn=>fn()));
 const raw=items.filter(r=>r.cut).length;
 rect(40,1309,2320,1,'#39465b');
 txt(o.mark||'',40,1330,21,1530,gray);
 txt((raw?'图鉴 '+(items.length-raw)+' 件    /    原图 '+raw+' 张     ·     ':'')+'共 '+items.length+' 件',2358,1330,22,750,gray,'right');
 return blob(o.format)
}
