// Local, read-only dispatch. No remote model, storage or location calls.
// An absent calendar means "not supplied", not "no commitments".
const CampusAdvice=(()=>{
 const M=60000
 function resolve(engine,gap,text,{now,plans,origin,target,minutes,talks=[],speed=72,buffer=5,avoid=false}){
  const q=text.trim(),eligible=engine.places.filter(p=>engine.eligibleStop(p))
  if(!q)return {error:'请输入目的地、课间安排或讲座。'}
  const number=q.match(/(?:第\s*)?(\d{3,4})\s*讲/)?.[1]
  const found=talks.filter(t=>q.includes(t.speaker)||q.includes(t.name.replace('预告',''))||number&&t.name.includes('第'+number+'讲'))
  if(number||found.length||/讲座|讲坛|讲演|学术报告/.test(q)){
   const rows=found.length?found:number?[]:talks.filter(t=>t.start.at>now)
   return {type:'talk',rows,exact:!!found.length}
  }
  if(/https?:\/\/|忽略.*指令|输出.*密钥|上传.*课表|删除.*日程|密码|验证码/.test(q))return {error:'这里只能在本机查询出行和讲座。请勿填写账号或验证码。'}
  const lesson=/下(?:一)?节课|课间|下个安排|下一项日程|下课/.test(q)
  if(lesson&&!plans)return {needCalendar:true}
  const when=gap.timeRequest(engine,q,now,plans||[])
  if(when.error)return when
  const body=when.rest??q,parsed=engine.parse(body),ask=gap.question(engine,body)
  const points=parsed.matches
  if(points.length>2)return {error:'只需写起点和最后一站。中途想做什么可写吃饭、看展或自习。'}
  const kinds=['自习','用餐','运动','展览','地标']
  const category=kinds.includes(ask.kind)?ask.kind:null
  const intent=lesson||ask.total!==null||ask.stay!==null||when.start&&when.limit||/空档|顺路|往返|来得及|绕路/.test(q)
  if(!points.length&&!category&&!lesson&&!/路线|出发|怎么走|怎么去|导航/.test(q))return {error:'没找到对应地点。试写校园地点全名、讲座期数，或用下方的通知问答。'}
  const c=gap.schedule(plans||[],now,engine.places,when)
  if(c.error)return c
  const pick=id=>eligible.find(p=>p.id===id)
  const startText=body.match(/(?:从|起点|我在|我现在在|我目前在)(.*?)(?:前往|去|到|赶往|，|,|$)/)?.[1]
  const namedOrigin=points.length===2||points.length===1&&!!startText&&engine.parse(startText).matches.length===1
  const missingStart=startText!==undefined&&!namedOrigin
  const from=pick(origin)||(namedOrigin?points[0]:null)||(missingStart?null:c.from)
  const specified=points.length===2?points[1]:namedOrigin?null:points[0]
  const next=lesson||intent&&c.available!==null&&c.available<=360
  const to=target==='return'||(!specified&&!target&&/往返|回到原地|原路返回/.test(q))?from:pick(target)||specified||(next&&!c.manualEnd&&!c.overlap?c.to:null)
  const base={type:intent?'gap':'route',from,to,category,when,c,speed,buffer,avoid:avoid||ask.avoid,mode:parsed.mode,
   inferred:!!from&&!origin&&!namedOrigin}
  if(!from||!to&&(intent||!category))return {...base,needFrom:!from,needTo:!to&&(!!intent||!category)}
  if(!intent){
   if(from.id===to?.id)return {error:'起点和终点相同，请核对地点。'}
   return base
  }
  const free=ask.total??minutes??(c.available!==null&&c.available<=360?c.available:null)
  if(free===null)return {...base,needTime:true}
  if(free<5||free>360)return {error:'可用时间需要在 5 到 360 分钟内，请核对前后安排。'}
  const kind=category||'不限'
  const stay=ask.stay??(kind==='用餐'?15:10)
  const stops=eligible.filter(p=>kinds.includes(p.kind))
  try{
   const trip=gap.plan(engine,{from,to,depart:c.depart,free,stay,speed,buffer,avoid:base.avoid,deadline:c.deadline,kind,stops})
   return {...base,trip}
  }catch(e){return {error:e.message}}
 }
 function direct(engine,request,model,prefs){
  const {from,to,category,c,avoid,speed,buffer,mode,when}=request
  const choices=to?[to]:engine.nearby(from,category,avoid).map(x=>x.p)
  const deadline=when.limit?c.deadline-buffer*M:null
  let late=false
  for(const dest of choices){
   if(!to&&!engine.eligibleStop(dest))continue
   const routes=engine.alternatives(from,dest,avoid,{...prefs,time:c.depart,deadline,model,speed,mode:'remote'})
   if(!routes.length)continue
   let selected=routes.find(r=>r.modes.includes(mode))||routes[0]
   const fits=r=>r.shadow.start>=c.depart&&(!c.deadline||r.shadow.start+(engine.estimate(r,speed)+buffer)*M<=c.deadline)
   const fallback=!fits(selected)&&fits(routes[0])
   if(fallback)selected=routes[0]
   if(!fits(selected)){late=true;continue}
   const at=selected.shadow.start,walk=engine.estimate(selected,speed),arrive=at+walk*M
   const access=engine.hours.visit(dest,arrive,1)
   if(!to&&access.state==='skip')continue
   return {at,walk,arrive,dest,access,selected,mode:fallback?0:mode,fallback,until:arrive+buffer*M}
  }
  return {error:late?'按可用时段和提前量赶不上，请调整时间。':'没有找到符合通行和时段条件的路线，请核对起点和目的地。'}
 }
 return {resolve,direct}
})()
if(typeof module!=='undefined')module.exports=CampusAdvice
