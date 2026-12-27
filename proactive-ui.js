;(()=>{
 const P=CampusPrompts,key='lx.proactive.v1',ledger='lx.proactive.log.v1'
 const labels={notice:'教学楼公告',transfer:'课间赶路',rain:'课间天气'}
 const settings=()=>read(key,{})||{}
 const time=t=>cn(t).slice(11,16)
 const root=$('promptCenter')
 const getEngine=()=>engine||(engine=createSense(DATA))
 let lastDemo=false
 function state(now){
  const prefs=settings()
  if(!P.active(prefs)){
   const old=read(ledger,[])
   const result=P.admit([],prefs,old,now)
   if(JSON.stringify(old)!==JSON.stringify(result.log))write(ledger,result.log)
   return {...result,prefs}
  }
  const routePrefs=read('home.route',{})||{},avoid=routePrefs.avoid===true
  const age=now-assistantFetchedAt
  const rows=age>=0&&age<600000&&!read('whu.customData','')?assistantFeed:[]
  let sunny
  const hour=Number(cn(now).slice(11,13))
  if(prefs.quiet!==false&&(hour>=22||hour<7))return {...P.admit([],prefs,read(ledger,[]),now),prefs}
  const items=P.evaluate({now,plans:nowPlans(),prefs,places,rows,speed:routePrefs.speed,
   route:(a,b)=>getEngine().route(a,b,0,avoid)?.length,
   preview:leg=>{if(!sunny)sunny=leg},
   forecast:(at,duration)=>{
    if(!document.hidden)forecastRefresh()
    return tripWeather.trip(hourlyWeather,at,duration,now)
   }})
  const old=read(ledger,[]),result=P.admit(items,prefs,old,now)
  if(JSON.stringify(old)!==JSON.stringify(result.log)&&!write(ledger,result.log))return {visible:[],ignored:[],log:[],prefs,error:true}
  return {...result,prefs,avoid,sunny}
 }
 function title(x){
  const at=time(x.p.at)
  if(x.hit)return at+' 的课与封楼时段重叠'
  if(x.kind==='rain')return at+' 上课，路上降雨概率 '+x.wx.chance+'%'
  return at+' 上课，步行预计差 '+(x.walk-x.gap)+' 分钟'
 }
 function detail(x){
  if(x.hit)return `<p>${esc(x.p.name)}，${esc(x.to.n)}。课表仍有这节课，请向老师核对安排。</p><small>${esc(x.hit.row.t)}<br>封楼时间为 ${stamp(x.hit.start)} 至 ${stamp(x.hit.end)}</small>`
  const basis=`从上节课的${esc(x.from.n)}到${esc(x.to.n)}，按每分钟 ${x.speed} 米估算。起点可在地图修改。`
  return `<p>${esc(x.a.name)} ${time(x.a.until)} 下课，${esc(x.p.name)} ${time(x.p.at)} 开始。课间 ${x.gap} 分钟，最短约 ${x.metres} 米，步行约 ${x.walk} 分钟，未计进出楼。</p>
   <small>${basis}${x.wx?'<br>Open-Meteo 校园预报，'+time(Math.floor(x.a.until/3600000)*3600000)+' 至 '+time((Math.floor(x.a.until/3600000)+x.wx.hours)*3600000)+' 最高降雨概率。':'楼门和通行情况待核实。'}</small>`
 }
 function card(x,i){
  return `<article><h3>${title(x)}</h3>${detail(x)}<div class="promptActions">
   ${x.hit?'<button data-notice="'+i+'">核对公告</button>':'<button data-map="'+i+'">查看最短路线</button>'}
   <button data-plan="${i}">查看课表</button><button data-skip="${i}">忽略本次</button></div></article>`
 }
 function demo(){
  const notice=DATA.notices.find(x=>x.u==='https://uc.whu.edu.cn/info/1520/129351.htm')
  const at=Date.parse('2026-12-18T16:00:00+08:00')
  const test=placeId=>P.evaluate({plans:[{courseSeries:'sample',name:'示例课',id:'a',at,until:at+5400000,placeId}],places,rows:[notice],now:at-3600000,prefs:{notice:true}})
  const hit=test(3291)[0]
  if(!hit||test(4871).length)return '历史样例暂不可用'
  return `<p>2026 年 12 月 18 日，模拟课从 16:00 上到 17:30。本科生院公告的封楼时段从 ${time(hit.hit.start)} 开始。</p>
   <b>文理教五，提醒核对</b><p>课上到一半时开始封楼。换到文理教二，同一时间不提醒。</p>
   <b>只限制机动车，不提醒步行</b><p>车辆管控不能说明教室停用。这次演示不使用你的课表。</p>`
 }
 function render(){
  const {visible,ignored,log,prefs,quiet,error,sunny,avoid}=state(Date.now())
  const enabled=P.active(prefs),focus=root.contains(document.activeElement)?document.activeElement.id:''
  const hint=error?'本机存储不可用，已暂停建议':!enabled?'按需开启，只在应用内显示':quiet?'夜间免打扰，早上 7 点恢复':!nowPlans().some(p=>p.courseSeries&&p.at>Date.now())?'暂无后续课程':log.length>=2?'今天已给过两条建议':'目前没有需要处理的事'
  root.innerHTML=`<h2>课前助手</h2>
   ${visible.map(card).join('')||'<p role="status">'+hint+'</p>'}
    ${sunny?'<article><h3>'+time(sunny.a.until)+' 下课后</h3><p>'+esc(sunny.from.n)+' 到 '+esc(sunny.to.n)+'</p><button id="compareShade">比较两条路线的日晒</button><p id="compareResult" role="status"></p></article>':''}
   <section class="promptPrefs">${Object.entries({...labels,quiet:'夜间免打扰'}).map(([k,name])=>`<label><span>${name}<small>${({notice:'只匹配有完整时间和楼栋的本科生院原文',transfer:'从上节课步行到下一节课，时间可能不够',rain:'用校园固定坐标查询天气。降雨概率达到 70% 时提醒，晴天可比较遮阴',quiet:'22:00 至次日 7:00'})[k]}</small></span><input id="assist-${k}" type="checkbox" role="switch" ${(k==='quiet'?prefs[k]!==false:prefs[k]===true)?'checked':''}></label>`).join('')}</section>
   <p class="promptFoot">只在本机对照正式课表，每天最多两条。关闭对应开关即可静音，原有日程闹钟不受影响。</p>
   <details id="promptDemo" ${lastDemo?'open':''}><summary>看一次封楼回放</summary><div>${lastDemo?demo():''}</div></details>
   ${ignored.length?'<h3>今天已忽略</h3>'+ignored.map(x=>'<p>'+title(x)+'</p>').join(''):''}
   ${enabled||log.length||Object.keys(prefs).length?'<button id="assistErase">关闭助手并清除记录</button>':''}`
  for(const name of [...P.kinds,'quiet']){
   $('assist-'+name).onchange=e=>{
    if(!write(key,{...settings(),[name]:e.target.checked}))toast('无法保存，请检查本机存储空间')
    render()
   }
  }
  if(sunny)$('compareShade').onclick=()=>{
   const current=state(Date.now()).sunny
   if(!current||current.key!==sunny.key||current.rev!==sunny.rev){render();return}
   const {from,to,a,speed,walk}=current
   const routes=getEngine().alternatives(from,to,avoid,{model:campusProjection(),mode:'remote',speed,time:a.until,detour:walkPrefs.detour})
   const q=P.shade(current,routes,(t,d)=>tripWeather.trip(hourlyWeather,t,d))
   $('compareResult').textContent=q?'最短路线约 '+walk+' 分钟，预计直晒 '+q.exposed+' 米。阴凉路线约 '+q.minutes+' 分钟，多走 '+(q.minutes-walk)+' 分钟，预计少晒 '+q.less+' 米。按下课时出发推演，未实测。':'没有找到留足 3 分钟且预计能少晒至少 150 米的可靠对比。'
  }
  const demoPanel=$('promptDemo')
  demoPanel.ontoggle=()=>{
   if(!demoPanel.isConnected)return
   lastDemo=demoPanel.open
   if(lastDemo)demoPanel.querySelector('div').innerHTML=demo()
  }
  if($('assistErase'))$('assistErase').onclick=()=>{
   try{removeLocal(key);removeLocal(ledger);lastDemo=false;render();toast('已关闭助手并清除记录')}
   catch{toast('未能清除记录，请检查存储权限')}
  }
  root.onclick=e=>{
   const b=e.target.closest('button[data-map],button[data-plan],button[data-skip],button[data-notice]')
   if(!b)return
   const {map,plan,skip,notice}=b.dataset,x=visible[Number(map??plan??skip??notice)]
   const fresh=state(Date.now()),same=v=>v.key===x.key&&v.rev===x.rev&&v.kind===x.kind
   const current=fresh.visible.find(same)
   if(!current){render();toast('安排已更新，请重新查看');return}
   const {p,a,from,to,speed,hit}=current
   if(skip!=null){
    if(!write(ledger,fresh.log.map(v=>same(v)?{...v,ignored:true}:v)))toast('未保存忽略状态')
    render()
   }else if(plan!=null)messageCenter.child('classesPage',b,()=>openClasses(p.at))
   else if(map!=null)messageCenter.child('geo',b,()=>openGeo({proactive:true,at:a.until,until:p.at,
    trip:{from:from.n,to:to.n,speed,mode:0,buffer:0,avoid:fresh.avoid}}))
   else if(write('whu.homeNotice',hit.row))messageCenter.child(native?null:'reader',b,()=>luo('notice'))
   else toast('存储空间不足，无法打开原文')
  }
  if(focus)$(focus)?.focus({preventScroll:true})
 }
 window.coursePrompts={render,first(now){
  const x=state(now).visible[0]
  if(x)return {text:title(x),url:x.hit?.row.u,tag:'查看',open:()=>{lastEntry='openInbox';lobbyScroll=scrollY;messageCenter.open('assist')}}
 }}
 function refresh(){
  if(document.hidden)return
  if(page==='messagePage'&&!root.hidden){refreshHomeFeed();render()}
  else if(page==='lobby')paintToday()
 }
 window.coursePrompts.refresh=refresh
 setInterval(()=>{if(page==='messagePage'&&!root.hidden)refresh()},60000)
 document.addEventListener('visibilitychange',()=>{if(page==='messagePage')refresh()})
 window.addEventListener('storage',e=>{if(!e.key||[key,ledger,'whu.plans'].some(k=>e.key===k||e.key==='whuhome.web.'+k))refresh()})
 if(page==='lobby'&&(P.active(settings())||read(ledger,null)))paintToday()
})()
