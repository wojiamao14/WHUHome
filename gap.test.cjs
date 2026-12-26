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
