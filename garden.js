$('garden').onclick=()=>{
 try{gardenView(Twin.graph(Twin.demo))}catch(e){openSheet('模拟场景不可用',esc(e.message))}
}
function gardenView(g){
 const list=g.find(),opts=list.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')
 openSheet('示范花园 · 模拟',`<div id="lab">
 <small>独立合成街区 · 非武大 · 不可导航 · studio-v1</small>
 <div class="pair"><label>从<select id="gFrom">${opts}</select></label><label>到<select id="gTo">${opts}</select></label></div>
 <div class="pair"><label>北京时间<input type="datetime-local" id="gDate" value="${cn(Date.now())}"></label><label>出发偏好<select id="gPref"><option value="fast">时间优先</option><option value="cool">遮阴优先</option></select></label></div>
 <div class="pair"><button id="gNow">现在</button><button id="gNoon">冬至样例 · 12:24</button></div>
 <label><b id="gStamp"></b><input type="range" id="gTime" min="0" max="120" step="15" value="0"></label>
 <details id="gChat"><summary>珞智 · 问路线和空档</summary>
 <input id="gQ" maxlength="120" aria-label="空间问题" value="下午三点去食堂，想尽量走阴凉处">
 <label>空档查询的返回地点<select id="gBack"><option value="">请选择</option>${opts}</select></label>
 <div class="pair"><button id="gAsk">本地规则查询</button><button id="gModel">交给已配代理解析偏好</button></div>
 <small>代理仅接收问题文本。示例：还有 40 分钟，去哪儿合适？</small>
 <p id="gAnswer" role="status"></p><button id="gApply" hidden>在地图打开</button></details>
 <div id="gCanvas"><div class="pair"><button id="gTilt" aria-pressed="false">2.5D 体块</button><button id="gShade" aria-pressed="true">建筑投影</button></div>
 <div id="gMap"></div><small id="gAngle"></small></div>
 <small>上北 · 绿线为所选路线，虚线限制通行 · 蓝灰为建筑投影 · 单位米</small>
 <div id="gResult" role="status"></div>
 <details><summary>珞娱 · 探索附近地点</summary>
 <div class="pair"><input id="gText" placeholder="地点名" aria-label="搜索地点"><select id="gCategory" aria-label="分类"><option value="">全部分类</option>${list.map(p=>'<option>'+esc(p.category)+'</option>').join('')}</select></div>
 <div id="gList"></div></details>
 <small>步速 1.2 米/秒 · 高程、台阶和无障碍情况未知。点击地图地点更换终点。</small><details><summary>估算方法与限制</summary>平地直射，按进入各段时刻每约 2 米采样。遮阴优先比较用时加两倍暴晒时间。忽略树木、天气和人流。无观测，非安全建议。</details></div>`)
 let tilted=false,showShade=true
 const from=$('gFrom'),to=$('gTo'),map=$('gMap'),result=$('gResult')
 to.value='c'
 const xy=p=>p.x+','+(110-p.y)
 function draw(r,frame){
  const buildings=g.d.blocks.map(b=>{
   const x=b.x,y=110-b.y,w=b.w,h=tilted&&b.h?b.h*.55:0
   return '<g transform="translate('+x+' '+y+')"><path d="M0 0h'+w+'v-'+h+'H0Z" fill="#819b9a"/><path d="M'+w+' 0v-'+b.d+'l0 -'+h+'v'+b.d+'Z" fill="#527070"/><rect y="'+(-b.d-h)+'" width="'+w+'" height="'+b.d+'" fill="#c2d3d5" stroke="#7e9999" stroke-width=".6"/></g>'
  }).join('')
  const shade=frame.shadows.map(({b,dx,dy})=>{
   const pts=[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.d],[b.x,b.y+b.d]]
   return pts.map(([x,y],i)=>{
    const [u,v]=pts[(i+1)%4]
    return '<polygon points="'+[[x,y],[u,v],[u+dx,v+dy],[x+dx,y+dy]].map(([x,y])=>xy({x,y})).join(' ')+'"/>'
   }).join('')
  }).join('')
  const road=g.d.edges.map(e=>'<polyline points="'+xy(g.by.get(e.a))+' '+xy(g.by.get(e.b))+'" stroke="'+(e.access==='walkable'?'white':'#998876')+'" stroke-width="4" '+(e.access==='walkable'?'':'stroke-dasharray="3 3"')+'/>').join('')
  const route=r.steps.map(e=>xy(e.b)).join(' ')
  map.innerHTML='<svg viewBox="0 0 240 110" aria-label="模拟路网"><g transform="'+(tilted?'translate(0 11) scale(1 .8)':'')+'">'+road+'<g fill="#48577c" opacity=".42">'+(showShade?shade:'')+'</g>'+buildings+'<polyline points="'+xy(g.by.get(from.value))+' '+route+'" fill="none" stroke="#008263" stroke-width="3"/>'+list.map(p=>'<g data-place="'+p.id+'" transform="translate('+xy(p)+')"><circle r="5" fill="'+(p.id===to.value?'#ca5236':'#164c46')+'"/><text y="-8" font-size="8" text-anchor="middle">'+esc(p.name)+'</text><circle r="13" fill="transparent"/></g>').join('')+'</g></svg>'
  $('gAngle').textContent=(tilted?'2.5D · 高度压缩示意':'二维平面')+' · '+(showShade?'投影图层开启':'投影已隐藏，指标仍计算')
 }
 function search(){
  const hits=g.find({text:$('gText').value,category:$('gCategory').value,origin:from.value})
  $('gList').innerHTML=hits.map(p=>'<button data-place="'+p.id+'">'+esc(p.name)+' · 直线 '+Math.round(p.metres)+' 米 · '+(p.hours?p.hours.join('–')+' 时':'开放未知')+'</button>').join('')||'没有匹配地点'
 }
 function refresh(){
  search()
  try{
   const base=Date.parse($('gDate').value+':00+08:00'),time=base+60000*Number($('gTime').value)
   const {frame,fast,cool}=Twin.compare(g,from.value,to.value,time)
   const r=$('gPref').value==='cool'&&cool?cool:fast
   const p=g.by.get(to.value)
   $('gStamp').textContent=(Math.abs(time-Date.now())<60000?'现在':time<Date.now()?'历史假设':'未来假设')+' · '+stamp(time)+'　+'+$('gTime').value+' 分钟'
   const info=q=>Math.round(q.m)+' 米 · '+(q.seconds/60).toFixed(1)+' 分 · 遮阴 '+(q.ratio===null?'未知':Math.round(q.ratio*100)+'%')
   result.innerHTML='<b>'+esc(p.name)+' · '+(p.hours?p.hours.join('–')+' 时':'开放未知')+'</b><br>'+
    (!r.m?'起终点相同':'最快 '+info(fast)+'<br>'+(!cool?'遮阴不可评估，采用最快路线':cool.id===fast.id?'两种偏好路线相同':'少晒 '+info(cool)+'<br>多走 '+Math.round(cool.m-fast.m)+' 米，约多 '+Math.round(cool.seconds-fast.seconds)+' 秒')+
    '<br>途经 '+r.steps.map(e=>esc(e.b.name)).join(' → '))+
    '<br><small>'+frame.state+' · 太阳高度 '+frame.alt.toFixed(1)+'°'+(frame.shadows.some(s=>s.capped)?' · 投影截至120米':'')+' · flat-v1</small>'
   const prior=Twin.compare(g,from.value,to.value,base)
   if(time!==base)result.innerHTML+='<br><small>起始时刻 '+stamp(base)+' · '+info($('gPref').value==='cool'&&prior.cool?prior.cool:prior.fast)+'</small>'
   try{draw(r,frame)}catch{if(tilted){tilted=false;$('gTilt').setAttribute('aria-pressed','false');draw(r,frame);return}map.textContent='地图不可用，请用列表选点'}
  }catch(e){$('gStamp').textContent='时间或路线不可用';$('gAngle').textContent='';result.textContent=e.message;map.replaceChildren()}
 }
 $('lab').onclick=e=>{
  const hit=e.target.closest('[data-place]')
  if(hit){to.value=hit.dataset.place;refresh()}
 }
 $('gText').oninput=$('gCategory').onchange=search
 $('gTime').oninput=$('gDate').onchange=$('gPref').onchange=refresh
 function chooseDate(v){$('gDate').value=v;$('gTime').value=0;refresh()}
 $('gNow').onclick=()=>chooseDate(cn(Date.now()))
 $('gNoon').onclick=()=>chooseDate('2026-12-21T12:24')
 $('gTilt').onclick=()=>{tilted=!tilted;$('gTilt').setAttribute('aria-pressed',String(tilted));refresh()}
 $('gShade').onclick=()=>{showShade=!showShade;$('gShade').setAttribute('aria-pressed',String(showShade));refresh()}
 let ticket=0
 async function query(remote){
  const request=++ticket,text=$('gQ').value,out=$('gAnswer'),apply=$('gApply')
  const base=Date.parse($('gDate').value+':00+08:00')+Number($('gTime').value)*60000
  const start=from.value,back=$('gBack').value
  apply.hidden=true
  let label='本地规则',mode
  try{
   const local=Twin.ask(g,text,start,base,back)
   if(remote){
    out.textContent='解析中…'
    try{mode=await window.gardenPreference(text);label='代理解析偏好 + 本地计算'}
    catch{label='代理不可用 · 本地规则'}
   }
   if(request!==ticket||!out.isConnected)return
   const plan=mode?Twin.ask(g,text,start,base,back,mode):local
   out.textContent=label+' · 模拟 studio-v1 · '+stamp(plan.time)+' · '+plan.answer+'。平地晴空假设，未计人流。'
   apply.hidden=false
   apply.onclick=()=>{
    from.value=plan.start;to.value=plan.end;$('gPref').value=plan.pref
    chooseDate(cn(plan.time));$('gChat').open=false
    map.scrollIntoView({block:'center'})
   }
  }catch(e){out.textContent=e.message}
 }
 $('gQ').oninput=$('gBack').onchange=()=>{ticket++;$('gApply').hidden=true;$('gAnswer').textContent=''}
 $('gAsk').onclick=()=>query(false)
 $('gModel').onclick=()=>query(true)
 from.onchange=to.onchange=refresh
 refresh()
}
