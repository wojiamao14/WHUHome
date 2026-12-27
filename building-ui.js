// Self-contained building view over the current search, map, class or home screen.
;(()=>{
 const B=CampusBuildings, catalog=B.list(DATA),root=$('buildingPage')
 const options=(rows,value)=>rows.map(([k,n])=>`<option value="${k}" ${k===value?'selected':''}>${esc(n)}</option>`).join('')
 const select=(id,label,html)=>`<label><span>${label}</span><select id="${id}">${html}</select></label>`
 const dest=places.filter(p=>['教学','自习','用餐'].includes(p.kind))
 const labels={sun:'直晒',building:'楼影',tree:'树荫',hill:'地形遮挡',unknown:'待核实',night:'日落前后无直射'}
 const colors={sun:'#ffbe54',building:'#5483aa',tree:'#249573',hill:'#7f699e',unknown:'#aaa99f',night:'#3b5167'}
 let previous,model,ids,tab,when,hour,speed,avoid,target,range,kind,allow,date,route,point,areas
 const chosen=()=>ids.map(id=>catalog.find(x=>x.id===id))
 const nowDate=()=>cn(Date.now()).slice(0,10)
 let inspection=null
 function open(id,preview=null){
  if(previous||guideActive)return
  if(!engine)engine=createSense(DATA)
  model=campusProjection()
  const today=nowDate()
  when=today;hour=15;speed=72;avoid=false;target=3291;range=10;kind='用餐';allow=false
  tab='sun';date=cn(CourseTrial.monday(Date.now())).slice(0,10)
  ids=[catalog.some(x=>x.id===id)?id:catalog[0].id]
  if(chosen()[0].node===target)target=2679
  point=new Map();areas=new Map()
  previous={page,y:scrollY,focus:document.activeElement,bar:$('mainbar').hidden}
  armBack()
  $(page).hidden=true;$('mainbar').hidden=true;page='buildingPage';root.hidden=false
  root.focus({preventScroll:true})
  if(preview){inspection=preview;showInspection();return}
  paint();scrollTo(0,0)
 }
 function back(){
  if(inspection){
   const {local,y,idx}=inspection
   inspection=null
   if(local){
    paint();scrollTo(0,y)
    root.querySelectorAll('.doorOffer')[idx]?.focus({preventScroll:true})
    return true
   }
  }
  if(route){const y=route.y;route=null;paint();scrollTo(0,y);return true}
  const p=previous
  root.hidden=true;root.replaceChildren();previous=null
  page=p.page;$(page).hidden=false;$('mainbar').hidden=p.bar
  allow=false;areas.clear();point.clear();ids=[]
  if(page==='lobby'&&!native&&!popping&&history.state?.whuView){leaving=true;history.back()}
  if(p.focus?.isConnected&&p.focus.tagName!=='INPUT')p.focus.focus({preventScroll:true})
  scrollTo(0,p.y);return true
 }
 const wall=x=>model.buildings.find(b=>b.id===x.id)
 const location=x=>DATA.net.pts[x.node]
 const mode=x=>{
  const b=wall(x)
  return b.height?'地图标高 '+b.height+' 米':b.levels?b.levels+' 层，估高 '+(b.levels*3.2).toFixed(1)+' 米':b.remote?'遥感估高 '+b.remote[0]+' 米':'楼高未知，仅作局部示意'
 }
 const el=(t,x)=>$(t+x.id)
 function walk(x){
  if(!areas.has(x.id))areas.set(x.id,B.walk(engine,x.node,avoid,speed))
  return areas.get(x.id)
 }
 function canvas(node,x,walkPath,samples,selected,inset){
  const width=Math.max(210,Math.round(node.clientWidth)),height=inset?215:walkPath?310:206
  const dpr=Math.min(devicePixelRatio||1,2)
  node.width=width*dpr;node.height=height*dpr
  const ctx=node.getContext('2d');ctx.scale(dpr,dpr)
  const b=wall(x),coords=walkPath?walkPath.map(i=>DATA.net.pts[i]):[...b.ring,...samples.map(q=>q.xy),location(x)]
  const extent=inset?[...b.ring,DATA.net.pts[inset.p.id],DATA.net.pts[inset.id]]:coords
  const xs=extent.map(p=>p[0]),ys=extent.map(p=>p[1])
  const frame=model.frame(Date.parse(when+'T'+pad(hour)+':00:00+08:00'),'remote')
  const lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
  const cx=(hi+lo)/2,cy=(bottom+top)/2
  const z=Math.min((width-68)/Math.max(hi-lo,65),(height-64)/Math.max(bottom-top,42)),rx=width/z/2,ry=height/z/2
  const screen=([a,c])=>[width/2+(a-cx)*z,height/2+(c-cy)*z]
  const inView=([a,c])=>Math.abs(a-cx)<rx+60&&Math.abs(c-cy)<ry+60
  const path=points=>{ctx.beginPath();for(const p of points)ctx.lineTo(...screen(p))}
  const paint=(pts,color)=>{path(pts);ctx.closePath();ctx.fillStyle=color;ctx.fill()}
  ctx.fillStyle='#e6efe5';ctx.fillRect(0,0,width,height)
  ctx.lineCap='round';ctx.lineJoin='round'
  if(!walkPath){
   ctx.fillStyle='#bbd9b999'
   for(let a=Math.floor((cx-rx)/4)*4;a<=cx+rx;a+=4)for(let c=Math.floor((cy-ry)/4)*4;c<=cy+ry;c+=4){
    if((model.crown(a,c)&7)<4)continue
    ctx.beginPath();ctx.arc(...screen([a+2,c+2]),z*2.95,0,Math.PI*2);ctx.fill()
   }
  }
  ctx.beginPath()
  for(const [i,j] of DATA.net.lines){
   const a=DATA.net.pts[i],c=DATA.net.pts[j]
   if(!inView(a)&&!inView(c))continue
   ctx.moveTo(...screen(a));ctx.lineTo(...screen(c))
  }
  ctx.strokeStyle='#fffefa';ctx.lineWidth=Math.max(1.5,3*z);ctx.stroke()
  const buildings=model.buildings.filter(v=>v.x<cx+rx+120&&v.u>cx-rx-120&&v.y<cy+ry+120&&v.v>cy-ry-120)
  if(!walkPath&&frame.alt>0){
   ctx.fillStyle='#6988a333'
   for(const v of buildings){
    const [dx,dy]=frame.shift(v)
    if(!dx&&!dy)continue
    const shifted=v.ring.map(([a,c])=>[a+dx,c+dy])
    paint(shifted,'#6988a333')
    for(let j=0;j<v.ring.length;j++){
     const k=(j+1)%v.ring.length
     paint([v.ring[j],shifted[j],shifted[k],v.ring[k]],'#6988a31a')
    }
   }
  }
  for(const v of buildings){
   paint(v.ring,v===b?'#186c59':'#c8d5d5')
   ctx.lineWidth=1;ctx.strokeStyle=v===b?'#104639':'#afc2c4';ctx.stroke()
  }
  function dot(xy,label,bg,r){
   const [a,c]=screen(xy)
   ctx.beginPath();ctx.arc(a,c,r,0,Math.PI*2);ctx.fillStyle=bg;ctx.fill()
   ctx.lineWidth=2;ctx.strokeStyle='white';ctx.stroke()
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px system-ui';ctx.fillStyle='white';ctx.fillText(label,a,c)
  }
  if(walkPath){
   path(coords);ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#2675b5';ctx.lineWidth=4;ctx.stroke()
   if(inset){
    if(inset.arrival)dot(DATA.net.pts[inset.id],inset.door?'门':'终','#135848',12)
    else{
     dot(DATA.net.pts[inset.p.id],'原','#73695b',12)
     dot(DATA.net.pts[inset.id],'备','#135848',12)
    }
   }else{
    dot(coords[0],'起','#135848',11);dot(coords[coords.length-1],'终','#b44e34',11)
   }
  }else{
   dot(location(x),'','#c94e30',5)
   for(const p of samples)dot(p.xy,p.dir,p===selected?'#0b4039':'#547779',p===selected?13:10)
   node.onclick=e=>{
    const a=e.offsetX,c=e.offsetY
    for(const p of samples){
     const [u,v]=screen(p.xy)
     if(Math.hypot(a-u,c-v)<18){side(x,p.dir);break}
    }
   }
  }
  ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#153b35';ctx.fillText('北 ↑',width-22,17)
  const scale=[5,10,20,50,100,200,500].filter(n=>n*z<70).pop()||5
  ctx.fillStyle='#ffffffdc';ctx.fillRect(7,height-27,scale*z+14,22)
  ctx.fillStyle='#234b45';ctx.fillRect(14,height-11,scale*z,2);ctx.fillText(scale+' m',14+scale*z/2,height-18)
 }
  function compare(){
  const pair=chosen()
  if(pair.length<2)return
  const title=tab==='sun'?hour+':00 楼外道路':tab==='near'?range+' 分钟内的'+({教学:'教学楼',用餐:'食堂',自习:'图书馆'})[kind]:'步行到'+esc(dest.find(p=>p.id===target).n)
  const plans=tab==='trip'&&allow?nowPlans():null
  const info=pair.map(x=>{
   if(tab==='sun'){
    const p=point.get(x.id),sample=el('bLight',x)
    return [p+'侧 '+(sample.querySelector('strong')?.textContent.split('　')[1]||'暂无样点'),model.elevation(wall(x),'remote')?'':'本楼缺高']
   }
   if(tab==='near'){
    const count=el('bBody',x).querySelectorAll('.bvRoute').length
    return [count+' 处','']
   }
   const to=walk(x),r=to(places.find(p=>p.id===target))
   let note=''
   if(plans){
    const w=B.week(plans,date,places,CourseRooms.index(places),to)
    note=!w.days.length?'没有线下课':w.complete===w.days.length?'七天往返 '+w.total+' 分钟':'课表路线不全'
   }
   return [r?r.minutes+' 分钟':'未找到路线',note]
  })
  $('bSummary').innerHTML=`<small>${title}</small><div class="bvChoice">${pair.map((x,i)=>`<div><small>${esc(x.name)}</small><b>${info[i][0]}</b><small>${info[i][1]}</small></div>`).join('')}</div>`
 }
 function side(x,dir){
  for(const entry of chosen()){
   if(entry.id===x.id||B.samples(wall(entry),model,DATA.net).some(p=>p.dir===dir))point.set(entry.id,dir)
   renderSun(entry)
  }
  compare()
 }
 function renderSun(x){
  const samples=B.sun(model,B.samples(wall(x),model,DATA.net),when)
  const active=samples.find(q=>q.dir===point.get(x.id))||samples[0]
  if(active)point.set(x.id,active.dir)
  const q=active?.times[hour-6]
  canvas(el('bCanvas',x),x,null,samples,active)
  const panel=el('bLight',x)
  if(!active){panel.textContent='没有合适的楼外道路样点';return}
  panel.innerHTML=`<div class="bvPills">${samples.map(p=>`<button data-dir="${p.dir}" aria-pressed="${p===active}">${p.dir}侧</button>`).join('')}</div>
   <div class="bvReading"><strong>${hour}:00　${q.unstable?'遮挡不确定':labels[q.kind]}</strong><span>距楼约 ${Math.round(active.d)} 米</span></div>
   <div class="bvHours">${active.times.map(t=>`<button data-hour="${t.hour}" aria-label="${t.hour}点，${t.unstable?'不确定':labels[t.kind]}" aria-pressed="${hour===t.hour}"><i style="background:${colors[t.unstable?'unknown':t.kind]}"></i>${t.hour}</button>`).join('')}</div>
   <small>${q.unstable?'换用另一组楼高后结果改变。':q.kind==='unknown'?'日照方向有缺少高度的楼栋。':q.canopy?'去掉树冠后预计变为直晒，落叶期请留意。':q.kind==='sun'?'按晴空推演，未计云层。':'按当前楼高和地表模型估计。'}</small>`
  for(const b of panel.querySelectorAll('[data-dir]'))b.onclick=()=>{side(x,b.dataset.dir)}
  for(const b of panel.querySelectorAll('[data-hour]'))b.onclick=()=>{hour=+b.dataset.hour;for(const entry of chosen())renderSun(entry);compare()}
 }
 // Read-only door preview shared by the route planner, timetable and building cards.
 function offer(host,from,to,pace,budget){
  if(!host||!engine||guideActive)return
  const plan=B.alternative(engine,catalog,from,to,pace)
  if(!plan)return
  const button=document.createElement('button')
  button.className='doorOffer';button.type='button'
  const changes=[plan.a,plan.b].filter(v=>v.x)
  button.textContent='查看'+(changes.length===1?changes[0].dir+'侧':'两端的')+'备选入口'
  button.onclick=()=>{
   if(guideActive||!button.isConnected)return
   const local=page==='buildingPage'
   if(previous&&!local)return
   const next={plan,changes,budget,local,y:scrollY,idx:Array.from(root.querySelectorAll('.doorOffer')).indexOf(button)}
   if(local){inspection=next;showInspection()}
   else open(changes[0].x.id,next)
  }
  host.append(button)
 }
 function drawInspection(){
  const {plan,changes}=inspection
  canvas($('doorOverview'),changes[0].x,plan.path)
  changes.forEach((v,i)=>canvas($('doorInset'+i),v.x,plan.path,null,null,v))
 }
 function arrival(from,to,at,pace,skipSteps){
  const x=catalog.find(x=>x.poi?.id===to.id&&x.name===to.n)
  if(!x||previous||guideActive)return
  const plan=engine.route(from,to,0,skipSteps)
  if(!plan)return toast('当前条件下找不到路线')
  const door=x.doors.find(d=>d[3]===to.id)
  const dest={x,p:to,id:to.id,arrival:true,door}
  open(x.id,{plan,changes:[dest],at,pace,from,to,arrival:true})
 }
 function showInspection(){
  const {plan,changes,budget}=inspection
  if(inspection.arrival){
   const {from,to,at,pace}=inspection
   const [dest]=changes
   const role=dest.door?(dest.door[2]==='main'?'地图标注主入口':'地图标注入口'):'教学楼参考点'
   root.innerHTML=`<div class="headGeo"><button class="back" id="bBack">‹ 试排</button><h1>到达教学楼</h1></div>
    <section class="bvCard"><h2>${esc(to.n)}</h2>
     <p>${role}。另留找教室和进楼时间。</p>
     <canvas id="doorInset0" aria-label="教学楼与路线终点局部图"></canvas>
     <small>${dest.door?'地图入口编号 '+dest.door[1]+'，开放情况未经现场核验。':'没有匹配到这个点的入口标注，请核对楼门。'}</small></section>
    <section class="bvCard"><h2>从${esc(from.n)}出发</h2>
     <p>${cn(at).replace('T',' ')} 出发，最短路约 ${Math.round(plan.length)} 米，步行约 ${engine.estimate(plan,pace)} 分钟。</p>
     <canvas id="doorOverview" aria-label="最短路线全程"></canvas></section>
    <p class="bvCredit">© OpenStreetMap contributors，ODbL 1.0</p>`
   $('bBack').onclick=goBack
   drawInspection();scrollTo(0,0)
   return
  }
  const {a,b,minutes,length}=plan
  const diff=minutes-budget
  const timeNote=!Number.isFinite(budget)?'':diff>0?'计入课间预留时间后，还差 '+diff+' 分钟。':'扣除预留时间后，估计还剩 '+(-diff)+' 分钟。实际通行待核实。'
  root.innerHTML=`<div class="headGeo"><button class="back" id="bBack">‹ 返回</button><h1>备选入口</h1></div>
   <section class="bvCard"><h2>${esc(a.p.n)} → ${esc(b.p.n)}</h2>
    <div class="bvReading"><strong>约 ${minutes} 分钟</strong>${Math.round(length)} 米</div>
    <p>仅供看图核对。已避开地图标注的台阶，入口开放、坡道和路缘未经现场确认。</p>
    ${timeNote?'<p>'+timeNote+'不会更改试排结果。</p>':''}
    <canvas id="doorOverview" aria-label="备选入口之间的室外路线"></canvas>
    <small>按每分钟 ${plan.speed} 米估算，不含进出楼和换入口的时间。</small></section>
   <div class="bvGrid">${changes.map((v,i)=>`<section class="bvCard"><h2>${v===a?'起点':'终点'}　${esc(v.x.name)}</h2>
    <p>备选入口在默认点${v.dir}约 ${v.offset} 米处，图中灰色为默认点，绿色为备选入口。</p>
    <canvas id="doorInset${i}" aria-label="默认点和备选入口局部图"></canvas>
    <small>地图入口编号 ${v.node}。两点之间为直线距离，请勿按直线穿行。</small></section>`).join('')}</div>
   <p class="bvCredit">© OpenStreetMap contributors，ODbL 1.0</p>`
  $('bBack').onclick=goBack
  drawInspection();scrollTo(0,0)
 }
 function routeButton(x,r){
  if(!r)return '<p>未找到符合条件的路线</p>'
  if(r.p.id===x.node)return '<p>起点与终点是同一个路网点</p>'
  return `<button class="bvRoute" data-from="${x.id}" data-to="${r.p.id}"><span>${esc(r.p.n)}<small>${r.metres} 米</small></span><strong>${r.minutes} 分钟　›</strong></button>`
 }
 function routeView(x,r){
  if(!route)route={x,r,y:scrollY}
  const q=model.estimate(r.path,DATA.net.pts,Date.parse(when+'T'+pad(hour)+':00:00+08:00'),speed,'remote')
  const rule=CampusHours.rule(r.p)
  root.innerHTML=`<div class="headGeo"><button class="back" id="bBack">‹ 返回</button><h1>步行路线</h1></div>
   <section class="bvCard"><h2>${esc(x.name)} → ${esc(r.p.n)}</h2>
    <p>从${x.basis}起算，未含进出楼时间。</p>
    <canvas id="bRouteMap" style="height:310px" aria-label="从${esc(x.name)}到${esc(r.p.n)}的步行路线"></canvas>
    <div class="bvReading"><strong>约 ${r.minutes} 分钟</strong>${r.metres} 米</div>
    <p>${when} ${hour}:00 出发，${q.shade==null?'无直射日光':'预计遮阴 '+q.shade+' 米，累计上坡约 '+Math.round(q.climb)+' 米'}。</p>
    <small>${rule?.area?esc(rule.area)+' 常规 '+pad(Math.floor(rule.open/60))+':'+pad(rule.open%60)+' 至 '+pad(Math.floor(rule.close/60))+':'+pad(rule.close%60)+'，请核对当天开放安排。':'开放时间与通行情况待核实。'}</small></section>
    <section class="bvCard"><h2>本机实走记录</h2><div id="walkReview" hidden></div><details id="walkTiming"></details><label>出发时间<input id="bAt" type="datetime-local" max="${cn(Date.now())}" value="${cn(Date.now())}"></label>
    <label>记录内容<select id="bReason"><option>入口与地图不符</option><option>当时未开放</option><option>实际用时</option></select></label>
    <label id="bDur" hidden>实际步行分钟<input id="bMinutes" type="number" min="1" max="240"></label>
    <button class="bvPrimary" id="bSave">保存到本机</button><p id="bStatus" role="status"></p><div id="bNotes"></div></section>
    <p class="bvCredit">© OpenStreetMap contributors，ODbL。记录不会上传或自动修改路线。</p>`
  $('bBack').onclick=goBack
  canvas($('bRouteMap'),x,r.path)
  const key='lx.building.notes.v1'
  const notes=()=>{const a=read(key,[]);return Array.isArray(a)?a.filter(n=>n&&n.way!=null&&n.to!=null):[]}
  function show(){
   const list=notes(),compare=FieldReviewUI.review(list,x.id,r.p.id)
   $('bNotes').innerHTML=list.map((n,i)=>n.way===x.id&&n.to===r.p.id?`<div class="bvReading"><small>${compare(n)}${esc(String(n.at).replace('T',' '))}　${esc(n.what)}</small><button data-del="${i}">删除</button></div>`:'').join('')
   for(const b of $('bNotes').querySelectorAll('[data-del]'))b.onclick=()=>{
    const fresh=read(key,[])
    if(!Array.isArray(fresh)||JSON.stringify(notes())!==JSON.stringify(list)){show();return toast('记录已更新，请核对后再删除')}
    const selected=list[+b.dataset.del],i=fresh.findIndex(n=>JSON.stringify(n)===JSON.stringify(selected))
    if(i<0)return show()
    if(write(key,fresh.filter((_,j)=>j!==i)))show();else toast('未删除')
   }
  }
  show()
  WalkTiming.mount($('walkTiming'),x.name,r.p.n,r.minutes,note=>{
   const list=notes()
   if(list.length>=100)return '已有 100 条记录，请清理后再保存'
   if(list.some(n=>n.way===x.id&&n.to===r.p.id&&n.at===note.at&&n.timing?.rev===note.timing.rev))return '已有本分钟同方向计时'
   if(JSON.stringify(read(key,[],null))!==JSON.stringify(list))return '本机记录已变化或格式异常，计时已保留'
   if(!write(key,[{way:x.id,to:r.p.id,...note},...list]))return '保存失败，计时已保留'
   show()
  })
  $('bReason').onchange=()=>$('bDur').hidden=$('bReason').selectedIndex!==2
  $('bSave').onclick=()=>{
   const at=$('bAt').value,t=Date.parse(at+':00+08:00'),minutes=+$('bMinutes').value
   if(!Number.isFinite(t)||t>Date.now())return $('bStatus').textContent='请核对实际出发时间'
   if(!$('bDur').hidden&&(!Number.isInteger(minutes)||minutes<1||minutes>240))return $('bStatus').textContent='请填写 1 到 240 的整数分钟'
   const what=$('bDur').hidden?$('bReason').value:'实走 '+minutes+' 分钟，预计 '+r.minutes+' 分钟'
   const list=notes()
   if(list.some(n=>n.way===x.id&&n.to===r.p.id&&n.at===at&&n.what===what))return $('bStatus').textContent='已有这条记录'
   if(list.length>=100)return $('bStatus').textContent='已有 100 条记录，请清理后再保存'
   if(JSON.stringify(read(key,[],null))!==JSON.stringify(list))return $('bStatus').textContent='本机记录已变化或格式异常，原记录已保留'
   $('bStatus').textContent=write(key,[{way:x.id,to:r.p.id,at,what},...list])?'已保存到本机':'保存失败'
   show()
  }
  scrollTo(0,0)
 }
 function commute(x){
  const to=walk(x)
  const r=to(places.find(p=>p.id===target))
  let html=!r&&avoid?'<div class="bBlocked">默认点之间没有避开已标台阶的路线。</div>':routeButton(x,r)
  if(!allow)return html
  const w=B.week(nowPlans(),date,places,CourseRooms.index(places),to)
  if(!w.days.length)return html+'<p>这七天没有可用的线下课程，可改选起始日。</p>'
  html+=`<div class="bvReading"><strong>${w.complete?'往返约 '+w.total+' 分钟':'没有完整往返'}</strong><small>已算 ${w.complete}/${w.days.length} 天</small></div>`
  for(const d of w.days){
   const start=d.out?cn(d.at-d.out.minutes*60000):''
   html+=`<div class="bvDay"><b>${cn(d.t).slice(5,10)}　${d.out?((start.slice(0,10)!==cn(d.at).slice(0,10)?'前一天 ':'')+start.slice(11)+' 前动身'):'首课地点待确认'}</b>
    <small>去　${d.out?esc(d.out.p.n)+' '+d.out.minutes+' 分钟':'未算出'}<br>回　${d.back?esc(d.back.p.n)+' '+d.back.minutes+' 分钟':'未算出'}</small></div>`
  }
  return html
 }
 function nearby(x){
  const to=walk(x)
  const items=dest.filter(p=>p.kind===kind&&p.id!==x.node).map(to).filter(r=>r&&r.minutes<=range).sort((a,b)=>a.metres-b.metres)
  return items.length?items.map(r=>routeButton(x,r)).join(''):'<p>这个时限内没有匹配地点，试试更长时间。</p>'
 }
 function card(x){
  return `<section class="bvCard" id="bBody${x.id}"><h2>${esc(x.name)}</h2>
   <small>${x.basis}，${mode(x)}</small>
   ${tab==='sun'?`<canvas id="bCanvas${x.id}" aria-label="${esc(x.name)}楼外道路和日照样点"></canvas><div id="bLight${x.id}"></div>`:tab==='trip'?commute(x):nearby(x)}
   <details class="bvSource"><summary>起点与数据依据</summary>
    <small>楼体 ${x.id}，路网点 ${x.node}。${x.doors.length?'入口标注 '+x.doors[0][0]+'，已与道路坐标匹配。':'未找到与路网匹配的入口，未计从楼门到参考点的路程。'}未实地确认通行。${wall(x).remote?'CNBH 2020 遥感中位数 '+wall(x).remote[0]+' 米。':''}${wall(x).levels?'按每层 3.2 米估算。':''}</small></details></section>`
 }
 function paint(){
  const pair=chosen(),today=nowDate(),year=when.slice(0,4)
  const opts=exclude=>catalog.filter(x=>x.id!==exclude).map(x=>[x.id,x.name])
  root.innerHTML=`<div class="headGeo"><button id="bBack" class="back">‹ 返回</button><h1>楼栋与宿舍</h1><button id="bCompare">${pair.length===2?'结束对比':'＋ 对比'}</button></div>
   <div class="bvChoice">${select('bFirst','查看楼栋',options(opts(ids[1]),ids[0]))}${pair.length===2?select('bSecond','对比楼栋',options(opts(ids[0]),ids[1])):''}</div>
   <div class="bvTabs">${[['sun','楼外日照'],['trip','上课通勤'],['near','周边步行']].map(([k,n])=>`<button data-btab="${k}" aria-pressed="${tab===k}">${n}</button>`).join('')}</div>
   ${tab==='sun'?`<div class="bvDates"><input type="date" id="bDate" aria-label="推演日期" min="2000-01-01" max="2099-12-31" value="${when}">
    ${[[today,'今天'],[year+'-06-21','夏季'],[year+'-12-21','冬季']].map(([d,n])=>`<button data-date="${d}" aria-pressed="${d===when}">${n}</button>`).join('')}</div>`:
   `<div class="bvCard bvFilter">${tab==='trip'?select('bGoal','常去地点',options(dest.map(p=>[p.id,p.n]),target)):
   `<div class="bvChoice">${select('bKind','想去哪里',options([['教学','教学楼'],['用餐','食堂'],['自习','图书馆']],kind))}${select('bRange','步行范围',options([5,10,15].map(n=>[n,n+' 分钟内']),range))}</div>`}
    <div class="bvChoice">${select('bSpeed','每分钟步行',options([55,72,90].map(n=>[n,n+' 米']),speed))}
    <label class="bvToggle"><input type="checkbox" id="bAvoid" ${avoid?'checked':''}>避开标注台阶</label></div>
    ${tab==='trip'?`<label class="bvToggle"><input type="checkbox" id="bAllow" ${allow?'checked':''}>本次对照本机课表</label>${allow?`<label>从这天起算七天<input type="date" id="bWeek" min="2000-01-01" max="2099-12-31" value="${date}"></label><small>只计每天首课去程和末课返程，部分日期无法计算时仅汇总完整天。请另留进出楼时间。</small>`:''}`:''}
   </div>`}
   <section id="bSummary" aria-live="polite" ${pair.length===1?'hidden':''}></section><div class="bvGrid">${pair.map(card).join('')}</div>
   ${tab==='sun'?`<div class="bvLegend">${Object.entries(labels).map(([k,v])=>`<span><i style="background:${colors[k]}"></i>${k==='night'?'夜间':v}</span>`).join('')}</div>
   <p class="bvCredit">红点为步行起算点。方向按钮选取楼外道路上的一个样点，点击小时查看遮挡。树冠会随季节变化。仅估计室外日照，不能判断寝室窗向或温度。</p>`:'<p class="bvCredit">只计地图道路。路网可达不代表场所当前开放。点击地点可查看路线和记录实际用时。</p>'}
   <p class="bvCredit">© OpenStreetMap contributors，ODbL 1.0<br>CNBH 2020，Meta 与 WRI 树冠高度，Copernicus 地表模型</p>`
  $('bBack').onclick=goBack
  $('bCompare').onclick=()=>{
   if(ids.length===2)ids.pop()
   else {
    ids.push(catalog.find(x=>x.id!==ids[0]&&x.housing===pair[0].housing).id)
    point.set(ids[1],point.get(ids[0]))
   }
   paint()
  }
  for(const [i,k] of ['bFirst','bSecond'].entries())if($(k))$(k).onchange=e=>{ids[i]=+e.target.value;point.set(ids[i],point.get(ids[1-i]));paint()}
  for(const b of root.querySelectorAll('[data-btab]'))b.onclick=()=>{tab=b.dataset.btab;paint()}
  if(tab==='sun'){
   for(const x of pair)renderSun(x)
   $('bDate').onchange=e=>{if(e.target.value&&e.target.validity.valid)when=e.target.value;paint()}
   for(const b of root.querySelectorAll('[data-date]'))b.onclick=()=>{when=b.dataset.date;paint()}
  }else{
   $('bSpeed').onchange=e=>{speed=+e.target.value;areas.clear();paint()}
   $('bAvoid').onchange=e=>{avoid=e.target.checked;areas.clear();paint()}
   if(tab==='trip'){
    $('bGoal').onchange=e=>{target=+e.target.value;paint()}
    $('bAllow').onchange=e=>{allow=e.target.checked;paint()}
    if(allow)$('bWeek').onchange=e=>{if(e.target.value&&e.target.validity.valid)date=e.target.value;paint()}
   }else{
    $('bKind').onchange=e=>{kind=e.target.value;paint()}
    $('bRange').onchange=e=>{range=+e.target.value;paint()}
   }
   if(tab==='trip'&&avoid)for(const x of pair)offer(el('bBody',x).querySelector('.bBlocked'),{way:x.id,id:x.node,n:x.name},places.find(p=>p.id===target),speed)
   for(const b of root.querySelectorAll('[data-to]'))b.onclick=()=>{
    const x=pair.find(x=>x.id===+b.dataset.from)
    routeView(x,walk(x)(places.find(p=>p.id===+b.dataset.to)))
   }
  }
  compare()
 }
 window.buildingView={open,back,arrival,offer,byPlace:p=>catalog.find(x=>x.poi?.id===p.id),has:id=>catalog.some(x=>x.id===id),matches:q=>B.search(catalog,q)}
 $('buildingEntry').onclick=$('buildingFind').onclick=()=>open()
 let resized
 window.addEventListener('resize',()=>{
  if(page!=='buildingPage')return
  clearTimeout(resized)
  resized=setTimeout(()=>{
   if(page!=='buildingPage')return
   if(inspection)drawInspection()
   else if(route)canvas($('bRouteMap'),route.x,route.r.path)
   else if(tab==='sun')for(const x of chosen())renderSun(x)
  },150)
 })
})()
