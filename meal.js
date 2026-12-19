// Standalone WHUHome meal planner. Reuse the existing local preferences and journal.
;(()=>{
const $=selector=>document.querySelector(selector)
const get=(key,d)=>read('whu.'+key,d),put=(key,v)=>write('whu.'+key,v)
const isoDay=t=>cn(t).slice(0,10)
function panel(html){$('#foodPanel').innerHTML=html}
function btn(text,run,selected=false,parent=$('#content')){
 const b=document.createElement('button')
 b.textContent=text;b.onclick=run
 if(selected)b.className='picked'
 parent.append(b)
}
function showDiningMap(p,button){
 const top=window.scrollY
 openGeo()
 mealReturn={top,button}
 $('#mealTrip').hidden=false
 document.getElementById('target').value=p.n
 currentMode=0
 openingMap=true
 try{recalc()}finally{openingMap=false}
 const from=document.getElementById('origin').value
 answer(from===p.n?'起点和目的地相同，请另选起点。':'从'+from+'去'+p.n+'。可修改起点或点“我的位置”重新定位。')
 scrollTo(0,0)
}
$('#backMeal').onclick=()=>{
 if(!mealReturn)return
 const {top,button}=mealReturn
 clearFix();mapUI.stopRun();resetMealTrip();proceed('meals')
 scrollTo(0,top);button.focus({preventScroll:true})
}
$('#mealStart').onclick=()=>reveal($('#origin'))
function placeLink(name){
 const label=String(name||'').trim()
 const aliases=new Map([['湖滨学生食堂','湖滨食堂'],['枫园学生食堂','枫园食堂']])
 const point=places.find(p=>p.n===(aliases.get(label)||label))
 const el=document.createElement(point?'button':'a')
 el.className='mealPlace'
 el.innerHTML=icon('loc')+'<span>'+esc(label)+'</span><b>'+(point?'珞境地图 ›':'高德搜索 ↗')+'</b>'
 if(point)el.onclick=()=>showDiningMap(point,el)
 else{
  const query=label==='广八路沿街小店'?'广八路 美食':label
  el.href='https://uri.amap.com/search?city=武汉&view=map&src=WHUHome&callnative=0&keyword='+encodeURIComponent(query)
  el.rel='noopener noreferrer';el.target=native?'_self':'_blank'
 }
 return el
}
const zones44=[
 ['梅园','梅园食堂','梅园教工食堂'],['桂园','桂园食堂','桂园美食城'],['樱园','樱园食堂'],['湖滨','湖滨学生食堂','湖滨风味食堂'],['枫园','枫园学生食堂','枫园风味食堂'],['工学部','工学部一食堂','工学部二食堂','田园食堂'],['信息学部','信息学部一食堂','信息学部二食堂','星园食堂'],['医学部','杏园食堂','医学部二食堂'],['街道口','群光广场','银泰创意城'],['广八路','广八路沿街小店']
]
const ideas44=[
 ['热干面配豆浆','面食',10,10],['汤粉加蛋','面食',10,12],['清汤面配青菜','清淡',10,12],['小米粥配包子','清淡',10,10],['番茄炒蛋盖饭','米饭',10,15],['青菜豆腐配米饭','米饭',10,14],['鸡丝凉面','面食',15,15],['馄饨配时蔬','清淡',15,15],['香菇鸡肉饭','米饭',15,18],['麻婆豆腐盖饭','香辣',10,15],['酸辣粉','香辣',10,12],['牛肉粉','面食',15,16],['辣子鸡饭','香辣',15,20],['清蒸鱼配米饭','清淡',25,25],['小炒肉套餐','米饭',25,22],['麻辣香锅配米饭','香辣',25,25]
]
let food44=get('meal44',{}),logs44=get('bites44',[])
if(!Array.isArray(logs44))logs44=[]
let zone44=zones44.findIndex(z=>z[0]===food44?.area)
if(zone44<0)zone44=0
let cash44=[10,15,25].includes(food44?.cash)?food44.cash:15,walk44=[5,10,15].includes(food44?.walk)?food44.walk:5,taste44=['米饭','面食','清淡','香辣'].includes(food44?.taste)?food44.taste:'随意',plate44=null,seen44=[]
function mealClock44(){
 let plans=nowPlans(),now=Date.now(),next=plans.filter(p=>p.at>now).sort((a,b)=>a.at-b.at)[0]
 let gap=next?Math.floor((next.at-now)/60000):Infinity
 let active=plans.some(p=>p.at<=now&&endOf(p)>now)
 let left=gap-2*walk44-10
 return {gap,left,active,next}
}
function mealPool44(){
 let clock=mealClock44()
 return ideas44.filter(x=>(taste44==='随意'||x[1]===taste44)&&x[2]<=cash44&&x[3]<=clock.left)
}
function draw44(){
 let pool=mealPool44()
 if(!pool.length){plate44=null;return}
 let unused=pool.filter(x=>!seen44.includes(x[0]))
 if(!unused.length){seen44=[];unused=pool.filter(x=>x[0]!==plate44?.dish)}
 let fresh=unused.filter(x=>!logs44.slice(0,3).some(l=>l.dish===x[0]))
 let pick=a=>a[Math.floor(Math.random()*a.length)]
 let dish=pick(fresh.length?fresh:unused.length?unused:pool)
 let places=zones44[zone44].slice(1).filter(x=>x!==plate44?.place)
 plate44={dish:dish[0],place:pick(places.length?places:zones44[zone44].slice(1)),area:zones44[zone44][0],minutes:dish[3]}
 seen44.push(dish[0])
}
function mealTab44(history=false){
 if(modal.open)modal.close();scrollTo(0,0)
 let unique=new Set(logs44.map(l=>l.area))
 panel('<div id="meal44"><div id="nav44"></div><div id="pane44"></div><div id="friends44"><small>校友作品 · 灵感来源</small></div></div>')
 const bar=$('#nav44'),pane=$('#pane44'),friends=$('#friends44')
 btn('帮我选餐',()=>mealTab44(),!history,bar)
 btn('我的足迹 · '+unique.size+' 区',()=>mealTab44(true),history,bar)
 for(let [label,url] of [['今晚去哪儿吃 · 武大版','https://whu-dinner-picker.app.workbuddy.host/'],['yiko · 一口地图','https://yiko-365730-4-1560814195.sh.run.tcloudbase.com/map']]){
  if(url.includes('workbuddy.host')){
   const link=get('friend44','')
   if(!link||!/^https:\/\/whu-dinner-picker\.app\.workbuddy\.host\/\?/.test(link)){btn(label+' · 填入链接',friend44,false,friends);continue}
   url=link;btn('修改链接',friend44,false,friends)
  }
  let a=document.createElement('a');a.href=url;a.textContent=label+' ↗';a.rel='noopener noreferrer';a.target=native?'_self':'_blank';friends.append(a)
 }
 if(history){
  pane.innerHTML='<h3>吃过的片区　'+unique.size+' / '+zones44.length+'</h3><div id="stamps44"></div><small>点片区去选餐 · 仅在本机保存最近 100 条记录</small><section id="logs44"></section>'
  zones44.forEach(([name],i)=>{let n=logs44.filter(l=>l.area===name).length;btn(name+(n?' ×'+n:''),()=>{zone44=i;plate44=null;mealTab44()},!!n,$('#stamps44'))})
  if(!logs44.length)$('#logs44').textContent='还没有足迹。吃完后记一笔，留下你的第一餐。'
  for(let l of logs44){
   let row=document.createElement('div');row.innerHTML='<div><b>'+esc(l.dish)+'</b><small>'+esc(l.area+' · '+l.day)+'</small></div>'
   row.firstChild.append(placeLink(l.place))
   btn('移除',()=>{let old=logs44;logs44=logs44.filter(x=>x!==l);if(!put('bites44',logs44)){logs44=old;return}mealTab44(true);btn('撤销移除',()=>{if(put('bites44',old)){logs44=old;mealTab44(true)}},false,$('#nav44'))},false,row);$('#logs44').append(row)
  }
  return
 }
 pane.innerHTML='<div id="fields44"></div><div id="clock44"></div><div id="pick44" aria-live="polite"></div><div id="actions44"></div><small>搭配为灵感，地点供寻找餐食参考。价格、菜单、营业时间和路程请现场核实。</small>'
 function select(label,values,value,change){
  let el=document.createElement('label');el.textContent=label
  let input=document.createElement('select');input.setAttribute('aria-label',label)
  for(let [k,n] of values)input.add(new Option(n,k))
  input.value=String(value)
  input.onchange=()=>{change(input.value);seen44=[];plate44=null;update()}
  el.append(input);$('#fields44').append(el)
 }
 select('就餐片区',zones44.map((z,i)=>[i,z[0]]),zone44,v=>zone44=Number(v))
 select('人均目标',[10,15,25].map(n=>[n,'约 ¥'+n]),cash44,v=>cash44=Number(v))
 select('口味偏好',['随意','米饭','面食','清淡','香辣'].map(n=>[n,n]),taste44,v=>taste44=v)
 select('单程预留',[5,10,15].map(n=>[n,n+' 分钟']),walk44,v=>walk44=Number(v))
 function update(another=false){
  put('meal44',{area:zones44[zone44][0],cash:cash44,walk:walk44,taste:taste44})
  let {gap,left,active,next}=mealClock44(),pool=mealPool44()
  $('#clock44').textContent=(active?'当前有日程进行中。':'')+(gap<=180?'距「'+next.name+'」还有 '+gap+' 分钟，扣除往返和 10 分钟机动时间，可用 '+Math.max(0,left)+' 分钟。':'未来 3 小时没有新日程开始。') 
  if(another||!plate44||!pool.some(x=>x[0]===plate44.dish))draw44()
  let box=$('#pick44'),actions=$('#actions44');actions.replaceChildren()
  if(plate44){
   box.innerHTML='<small>'+esc(plate44.area)+'　·　这一餐试试</small><strong>'+esc(plate44.dish)+'</strong><span class="goFood"></span><small>预计用餐 '+plate44.minutes+' 分钟 · 含往返及机动共 '+(plate44.minutes+2*walk44+10)+' 分钟</small>'
   box.querySelector('.goFood').replaceWith(placeLink(plate44.place))
   if(pool.length>1)btn('换个搭配',()=>update(true),true,actions)
  }else{
   box.textContent=left<25?'剩余时间有限，没有合适搭配。建议就近解决，别耽误下一项日程。':'这组条件暂时没有搭配，试试其他口味或预算。'
   btn('查看日历',()=>luo(true),false,actions)
  }
  btn('记一餐',record44,false,actions)
 }
 update()
}
function record44(){
 openSheet('记一餐','<div class="form4"><small>'+esc(zones44[zone44][0])+' · 按实际用餐情况修改</small><label>吃了什么<input id="dish44" maxlength="36"></label><label>食堂或店名<input id="place44" maxlength="36"></label><p id="err44" role="status"></p></div>')
 let area=document.createElement('select');area.setAttribute('aria-label','实际片区')
 for(const [name] of zones44)area.add(new Option(name,name))
 area.selectedIndex=zone44;$('#content .form4 small').replaceWith(area)
 $('#dish44').value=plate44?.dish||'';$('#place44').value=plate44?.place||''
 btn('保存到足迹',()=>{
  let dish=$('#dish44').value.trim(),place=$('#place44').value.trim()
  if(!dish||!place){$('#err44').textContent='请填写餐食和地点。';return}
  let data=[{dish,place,day:isoDay(Date.now()),area:area.value},...logs44].slice(0,100)
  if(!put('bites44',data)){$('#err44').textContent='本机存储空间不足，未保存。';return}
  logs44=data;plate44=null;mealTab44(true)
 },true)
 btn('取消',()=>modal.close())
}
function friend44(){
 openSheet('今晚去哪儿吃 · 武大版','<div class="form4"><p>校友的选餐工具需要分享链接。将你收到的完整链接粘贴到下方，仅保存在本机。</p><label>选餐站分享链接<input type="url" id="url44" placeholder="https://whu-dinner-picker.app.workbuddy.host/…"></label><small id="msg44"></small></div>')
 let field=$('#url44');field.value=get('friend44','')
 btn('保存并返回',()=>{
  try{let u=new URL(field.value.trim());if(u.origin!=='https://whu-dinner-picker.app.workbuddy.host'||u.username||u.password||u.pathname!=='/'||!u.searchParams.get('sharecode')||!u.searchParams.get('shareId'))throw Error()
   if(!put('friend44',u.href))throw Error();mealTab44()
  }catch{$('#msg44').textContent='请检查原站域名、完整分享参数与本机存储。'}
 },true)
 btn('清除链接',()=>{put('friend44','');mealTab44()});btn('返回',()=>mealTab44())
}



function enter(mode){
 proceed('meals')
 if(mode==='pick')draw44()
 if(mode==='log')plate44=null
 mealTab44(mode==='history')
 if(mode==='log'){plate44=null;record44()}
}
$('#mealEnter').onclick=()=>enter('main')
$('#mealPick').onclick=()=>enter('pick')
$('#mealLog').onclick=()=>enter('log')
$('#mealHistory').onclick=()=>enter('history')
$('#foodRecord').onclick=record44
$('#mealMap').onclick=()=>{enter('main');$('#friends44 a:last-child').click()}
})()
