const assert=require('node:assert/strict'),F=require('./field-review.js')
const start=Date.parse('2026-12-21T10:00:00+08:00'),now=start+7200000
function note(min,walk,extra={},access='可通行',period='普通时段'){
 return {way:3,to:4,at:'2026-12-21T10:'+String(min).padStart(2,'0'),timing:{out:null,inside:null,walk,total:walk,
  estimate:5,rev:false,fields:[period,'晴','没有台阶',access,'未记录楼层'],...extra}}
}
const a=note(0,480),b=note(1,481),c=note(2,323,{rev:true}),d=note(3,221,{out:89,inside:44,total:354},'可通行','换课时段')
const list=[a,b,c,d,note(4,399,{},'入口不符'),note(5,525,{},'临时绕行'),note(6,391,{},'未核实通行'),
 {way:3,to:4,what:'实走 12 分钟，预计 4 分钟'},a,{...a,to:5},{...a,way:8},note(7,270,{estimate:-1}),note(8,210,{walk:1})]
const copy=JSON.stringify(list)
const {stats,skipped,items}=F.walks(list,3,4,now)
assert.deepEqual(stats,[
 {label:'去程，普通时段',count:2,typical:480.5,error:180.5,late:1},
 {label:'返程，普通时段',count:1,typical:323,error:23,late:0},
 {label:'去程，换课时段',count:1,typical:221,error:79,late:0}
])
assert.equal(skipped,6)
assert.equal(items.get(d).delta,-79)
assert.equal(JSON.stringify(list),copy)
assert.deepEqual(F.walks([b],3,4,start).stats,[])
assert.deepEqual(F.walks([a],3,4,now).stats[0].late,0)
const route=(length,covered,inside=0)=>({length,day:length,covered,inside})
const base=route(400,100),shade=route(440,240,20)
assert.deepEqual(F.delta(base,shade),[100,120])
// An increased shade fraction may cost more exposed distance.
assert.deepEqual(F.delta(base,route(600,200)),[-100,-100])
assert.equal(F.delta(base,{...shade,day:300}),null)
const spec={starts:[start,start+1200000],samples:[[300,180],[320,195]],error:10,speed:72,now,clear:true}
const pair=(args={},fn=()=>[base,shade])=>F.pair({...spec,...args},fn)
const {record}=pair()
assert(F.valid(record))
assert.equal(record.date,'2026-12-21')
assert.equal(record.hour,10)
assert.deepEqual(Object.keys(record).sort(),['date','error','hour','rounds','speed'])
assert(!F.valid({...record,rounds:[{}]}))
assert(!F.valid({...record,error:0}))
const result=r=>F.verdict(r.record.rounds,r.record.error).result
assert.equal(result(pair()),'与推演一致')
assert.equal(result(pair({samples:[[200,300],[195,321]]})),'与推演相反')
assert.equal(result(pair({samples:[[200,300],[310,195]]})),'无结论')
assert.equal(result(pair({samples:[[220,200],[300,170]]})),'无结论')
assert.match(F.verdict(pair({samples:[[220,200],[300,170]]}).record.rounds,10).reason,/20 米误差/)
assert.match(F.verdict(pair({samples:[[200,300],[310,195]]}).record.rounds,10).reason,/换路后/)
assert.equal(result(pair({},()=>[base,route(440,120,60)])),'无结论')
assert.equal(result(pair({},t=>t===start?[base,shade]:[base,route(440,100)])),'无结论')
for(const args of [{starts:[start,start]},{starts:[start,start+3660000]},{starts:[start,start+60000]},
 {now:start+1200000},{now:start-1},{samples:[[401,0],[1,1]]},{samples:[[1,2],[null,5]]},
 {clear:false},{error:0},{error:NaN},{speed:0},{starts:[NaN,NaN]}])assert(pair(args).issue,JSON.stringify(args))
assert(pair({},()=>[base,{...shade,day:0}]).issue)
assert.deepEqual(F.walks([],3,4,now).stats,[])
console.log('Walk estimates, timing exclusions, crossover comparisons, uncertainty and privacy passed.')
