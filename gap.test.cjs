'use strict'
const assert=require('node:assert/strict'),gap=require('./gap.js')
const data={net:require('./network.json'),raster:require('./raster.json'),places:require('./places.json')}
const engine=require('./core.js')(data),places=data.places,poi=name=>places.find(p=>p.n===name)
const from=poi('武汉大学图书馆'),to=poi('文理学部第五教学楼'),meal=poi('梅园食堂')
const M=60000,depart=Date.parse('2026-12-26T23:50:00+08:00')
const plan=(opts={})=>gap.plan(engine,{from,to,depart,free:45,stay:15,stops:[meal],...opts})
const staff=poi('梅园教工食堂')
assert.equal(engine.eligibleStop(staff),false)
assert(!engine.windowFind(meal,'用餐',120,10,72,false).fit.some(r=>r.p.id===staff.id))
assert.equal(plan({stops:[staff]}).fits.length,0)
const c=plan(),row=c.fits[0]
assert.deepEqual([row.out,row.back,row.spare,row.maxStay,row.extra],[4,7,14,29,4])
assert.equal(row.leaveBy,depart+33*M)
assert.equal(row.reach,depart+26*M)
assert.equal(c.paths(row)[0][0],from.id)
assert.equal(c.paths(row)[1].at(-1),to.id)
assert.equal(c.fitsNode(meal.id),true)
// This visit would falsely fit by doubling only the first leg.
assert.equal(plan({free:28}).fits.length,0)
assert.equal(plan({free:28}).nearest.spare,-3)
assert.equal(plan({free:28}).fitsNode(meal.id),false)
assert.equal(plan({free:28,to:from}).fits.length,1)
assert.equal(plan({deadline:depart+31*M}).fits[0].spare,0)
assert.equal(plan({deadline:depart+31*M,depart:depart+1}).fits.length,0)
assert.equal(plan({to:meal}).fits.length,0)
assert.equal(plan({kind:'自习'}).fits.length,0)
assert.equal(plan({stops:[{...meal,access:'restricted'},{...meal,closed:true},{...meal,open:false},{...meal,access:'private'}]}).fits.length,0)
for(const opts of [{free:0},{speed:0},{stay:NaN},{stay:2.2},{buffer:-1},{from:null},{to:{...to,access:'closed'}}])assert.throws(()=>plan(opts))
const later={name:'高数',at:depart+45*M,placeId:to.id},prev={at:depart-50*M,until:depart,placeId:from.id}
const saved={...gap.draft(c,row,{...later,id:'lesson'}),id:'gap'}
const lesson={...later,id:'lesson'}
assert.equal(gap.conflict(saved,[lesson],depart), '')
assert.match(gap.conflict(saved,[saved,lesson],depart),/已经保存/)
assert.match(gap.conflict(saved,[lesson],depart+1),/出发时间/)
assert.match(gap.conflict(saved,[lesson,{at:depart+M}],depart),/重叠/)
assert.match(gap.conflict(saved,[{...lesson,at:lesson.at+M}],depart),/更改/)
assert.match(gap.conflict(saved,[{...lesson,placeId:0}],depart),/更改/)
assert.equal(gap.conflict(saved,[lesson,saved],depart+30*M,true),'')
assert.equal(gap.restore(engine,saved).row.leaveBy,row.leaveBy)
assert.equal(gap.restore(engine,{...saved,gapTrip:{...saved.gapTrip,stop:-4}}),null)
assert.equal(gap.restore(engine,{...saved,until:saved.until+M}),null)
assert.equal(gap.restore(engine,{...saved,gapTrip:{...saved.gapTrip,leaveBy:null}}),null)
assert(!JSON.stringify(saved).includes('高数'))
const win=(ps,now=depart)=>gap.windowAt(ps,now,places)
assert.equal(win([later,prev]).from,from)
assert.equal(win([later,prev]).to,to)
assert.equal(win([later,prev],depart-1).active,true)
assert.equal(win([later,prev],depart+1).available,44)
assert.equal(win([prev,later,{at:depart-M,until:depart+6*M},{at:depart+4*M,until:depart+15*M}]).available,30)
assert.equal(win([later,{...later,placeId:from.id}]).overlap,true)
assert.equal(win([{at:later.at,location:to.n}]).to,to)
assert.equal(win([{at:later.at,name:to.n}]).to,undefined)
assert.equal(win([prev],depart+61*M).from,null)
assert.equal(win([]).next,null)
const day=Date.parse('2026-12-27T09:30:00+08:00')
const block=(a,b,courseSeries='')=>({at:day+a*M,until:day+b*M,courseSeries})
const busy=[block(-45,0,'a'),block(75,120,'b'),block(15,25),block(16,40)]
assert.deepEqual(gap.breaks(busy,day).map(x=>x.minutes),[15,35])
assert.deepEqual(gap.breaks(busy,day+12*M).map(x=>x.minutes),[35])
assert.deepEqual(gap.breaks(busy,day+76*M),[])
assert.deepEqual(gap.breaks([...busy,block(-10,90)],day),[])
assert.deepEqual(gap.breaks([block(-45,0,'a'),block(1440,1490,'b')],day),[])
assert.deepEqual(gap.breaks([block(-45,0,'a'),block(15,60,'b'),block(100,150,'c')],day).map(x=>x.minutes),[15,40])
const question=gap.question(engine,'从总图到教五，还有四十五分钟，想吃饭15分钟，不走楼梯')
assert.deepEqual([question.from,question.to,question.total,question.stay,question.kind,question.avoid],[from,to,45,15,'用餐',true])
assert.equal(gap.question(engine,'去教五上课，想自习20分钟').stay,20)
assert.equal(gap.question(engine,'下一节课前还有40分钟，附近有什么值得去的地方？').total,40)
const isolated={eligibleStop:()=>true,pts:[[0],[1],[2]],solve:i=>({dist:i===0?[0,1,2]:[2,Infinity,0]})}
assert.equal(gap.plan(isolated,{from:{id:0},to:{id:2},stops:[{id:1}],depart,free:40,stay:15}).fits.length,0)
let checked=0
for(const [a,b] of [[from,to],[places[0],places[26]],[places[12],places[8]],[from,from]]){
 for(const avoid of [true,false]){
  const trip=plan({from:a,to:b,avoid,stops:places,free:120})
  for(const hit of trip.fits){
   const [out,back]=trip.paths(hit)
   for(const [start,end,path,n] of [[a,hit.p,out,hit.out],[hit.p,b,back,hit.back]]){
    const leg=engine.route(start,end,0,avoid)
    assert.equal(path[0],start.id);assert.equal(path.at(-1),end.id)
    assert.equal(engine.estimate(leg,trip.speed),n)
   }
   assert(trip.fitsNode(hit.p.id))
   assert(hit.reach<=trip.finish-trip.buffer*M)
   checked++
  }
 }
}
assert(checked>100)
console.log('CampusGap OK ·',checked,'two-leg plans, calendar boundaries, Chinese input, access and no-route fallback')

// One extra minute changes which leg can take a shady detour. Based on
// campus geometry and the physical model, not a claim of actual shade.
const future=require('./campus.js'),sun=require('./twin.js').sun
const forecast=future(require('./campus-buildings.json').rows,sun,engine.elevation,require('./canopy.json'))
const morning=Date.parse('2027-06-21T10:00+08:00')
assert.equal(gap.question(engine,'从总图到教五，想吃饭，尽量走阴凉处').shade,true)
for(const [free,expected,percent] of [[28,[0,0],46],[29,[0,1],58],[30,[1,1],66]]){
 const t=plan({depart:morning,stay:12,free})
 const {best,baseline,options,tryLess}=gap.compare(engine,t,t.fits[0],forecast)
 assert.equal(tryLess,free<30?1:null)
 assert.deepEqual(best.shade.modes,expected)
 assert.equal(Math.round(best.shade.ratio*100),percent)
 assert.equal(baseline.walk,11)
 assert.equal(best.walk+12+5,free)
 assert.equal(best.spare,0)
 for(const r of options){
  assert.equal(r.legs[0].shadow.start,t.depart)
  assert.equal(r.legs[1].shadow.start,r.arrive+12*M)
  assert.equal(r.legs[1].shadow.start,r.leave)
  assert(r.reach<=t.finish-5*M)
  assert(r.shade.ratio<=best.shade.ratio)
  assert.equal(r.shade.covered+r.shade.sun+r.shade.unknown,r.shade.day)
  assert.deepEqual(t.paths(r),r.legs.map(l=>l.path))
 }
 const record=gap.draft(t,best)
 assert(!JSON.stringify(record).includes('path'))
 const restored=gap.restore(engine,record,forecast)
 assert(restored)
 assert.deepEqual(restored.trip.paths(restored.row),t.paths(best))
 if(free>28){
  assert.equal(gap.restore(engine,record),null)
  record.gapTrip.shade.out++
  assert.equal(gap.restore(engine,record,forecast),null)
 }
 const strict=gap.compare(engine,t,t.fits[0],forecast,0)
 assert.equal(strict.best,strict.baseline)
}
assert.equal(gap.compare(engine,c,row,forecast).best.shade.ratio,null)
assert.equal(gap.compare(engine,c,row,null),null)
assert.equal(gap.compare(engine,c,row,forecast,200),null)
console.log('Campus gap shade budgets 28/29/30, individual leg times, night, detour and reload OK')

// Optional broader offline sweep. Never interpret this as a field accuracy test.
if(process.argv.includes('--matrix')){
 const stops=places.filter(p=>p.kind==='用餐')
 const ms=[],counts={queries:0,unreachable:0,pairs:0,improved:0,night:0,moreSun:0}
 for(const [a,b] of [[4,16],[15,27],[8,26],[20,4]])for(const hour of [6,10,14,22]){
  for(const speed of [55,72,90])for(const avoid of [true,false]){
   counts.queries++
   const t=plan({from:places[a],to:places[b],speed,avoid,depart:morning+(hour-10)*60*M,free:52,stay:12,stops})
   if(!t.fits.length)counts.unreachable++
   for(const r of t.fits.slice(0,2)){
    const start=performance.now()
    const {baseline,best,options}=gap.compare(engine,t,r,forecast)
    ms.push(performance.now()-start);counts.pairs++
    assert.equal(baseline.walk,r.walk)
    if(best!==baseline)counts.improved++
    if(best.shade.ratio===null)counts.night++
    if(best.shade.sun>baseline.shade.sun+.01)counts.moreSun++
    for(const q of options){
     assert(q.spare>=0&&q.reach+5*M<=t.finish)
     assert(q.shade.ratio===null||q.shade.ratio<=best.shade.ratio+1e-8)
     assert(q.legs[0].shadow.start===t.depart&&q.legs[1].shadow.start===q.leave)
     for(let i=0;i<2;i++){
      assert(q.legs[i].length<=baseline.legs[i].length*1.3+.01)
      if(avoid)assert.equal(q.legs[i].stairs,0)
     }
    }
   }
  }
 }
 ms.sort((a,b)=>a-b)
 console.log('Visit matrix',counts,{p50ms:ms[Math.floor(ms.length*.5)],p95ms:ms[Math.floor(ms.length*.95)]})
}

{
 const end=row.arrive+10*M,tasks=[
  {id:1,cost:10,due:end},{id:2,cost:10,due:end-1},{id:3,cost:12,priority:'高'},
  {id:4,cost:16},{id:5,cost:2,done:depart},{id:6,cost:3},{id:7,cost:0}]
 const future=gap.focusWindow(row,tasks,depart)
 assert.equal(future.ready,false)
 assert.equal(future.minutes,15)
 assert.deepEqual(future.fits.map(t=>t.id),[1,3,6])
 assert(gap.focusWindow(row,tasks,row.arrive).ready)
 assert.deepEqual(gap.focusWindow(row,tasks,row.arrive+1).fits.map(t=>t.id),[3,6])
 assert.deepEqual(gap.focusWindow(row,tasks,row.leave-2*M).fits,[])
 assert.equal(gap.focusWindow(row,tasks,row.leave).ready,false)
 assert.equal(gap.focusWindow({...row,leaveBy:row.arrive+M},tasks,depart).minutes,1)
 console.log('Visit study respects both walks, deadlines and arrival buffer')
}

{
 const raw=(text,ps=[])=>gap.timeRequest(engine,text,day,ps)
 assert.equal(raw('两小时后从梅园去教五，想尽量走阴凉处').start,'2026-12-27T11:30')
 assert.equal(raw('一个半小时后到教五').limit,'2026-12-27T11:00')
 assert.equal(raw('半小时后去吃饭').rest,'去吃饭')
 assert.equal(raw('一刻钟后去看展').start,'2026-12-27T09:45')
 assert(raw('半小时后或两个小时后去看展').error)
 assert.deepEqual(raw('下午三点去食堂，想尽量走阴凉处'),{start:'2026-12-27T15:00'})
 assert.deepEqual(raw('下午三点前到教五'),{limit:'2026-12-27T15:00'})
 assert.deepEqual(raw('明天下午三点出发，四点半前到教五'),{start:'2026-12-28T15:00',limit:'2026-12-28T16:30'})
 assert.deepEqual(raw('今晚十一点出发，明天凌晨一点到教五'),{start:'2026-12-27T23:00',limit:'2026-12-28T01:00'})
 assert.deepEqual(raw('下午三点前往食堂'),{start:'2026-12-27T15:00'})
 assert.deepEqual(raw('明早八点三十分出发，从梅园去教五'),{start:'2026-12-28T08:30'})
 for(const text of ['明天13:00或15:30','今天九点去食堂','明天25:00去食堂','明早十八点出发','后天去看展','下午四点出发，下午三点到教五','下周四去教三','明天课间'])
  assert(raw(text).error,text)
 const ps=busy.map(p=>({...p,at:p.at+86400000,until:p.until+86400000}))
 assert(raw('明天课间',ps).error)
 assert.deepEqual(raw('明天第一段课间',ps),{start:'2026-12-28T09:30',limit:'2026-12-28T09:45'})
 const schedule=(start,limit)=>gap.schedule(busy,day,places,{start,limit})
 const s=schedule('2026-12-27T09:30','2026-12-27T10:30')
 assert.equal(s.deadline,day+15*M)
 assert.equal(s.available,15)
 assert(s.capped)
 assert(schedule('2026-12-27T09:45').error)
 assert(schedule('2026-12-27T09:29').error)
 assert(schedule('2026-12-27T09:30','2026-12-27T09:25').error)
 assert(schedule('2026-12-27T09:30','2026-12-27T09:42').manualEnd)
 assert(schedule('2026-02-30T02:30').error)
 assert.equal(gap.question(engine,'下午三点出发，四点三十分前到教五，吃饭20分钟').total,null)
 assert.equal(gap.question(engine,'八点三十分出发，吃饭30分钟，空档40分钟').total,40)
 console.log('Explicit Shanghai departure, arrival and break constraints OK')
}

{
 const midnight=Date.parse('2026-12-31T00:00:00+08:00')
 for(let i=0;i<1440;i++){
  const time=String(Math.floor(i/60)).padStart(2,'0')+':'+String(i%60).padStart(2,'0')
  const wanted='2027-01-01T'+time
  assert.equal(gap.timeRequest(engine,'明天'+time+'出发',midnight).start,wanted)
  assert.equal(gap.timeRequest(engine,'明天'+time+'前到教五',midnight).limit,wanted)
 }
 console.log('All 2880 minute/role queries across Shanghai year boundary OK')
}
