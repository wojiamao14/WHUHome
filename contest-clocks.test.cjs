const assert=require('node:assert/strict'),C=require('./contest-clocks.js')
const rows=require('./signup.json').rows
const byId=id=>rows.find(x=>x.id===id)
const verified=rows.map(x=>C.resolve(x,x)).filter(Boolean)
assert.equal(verified.length,4)
const [c,m,r,b]=C.decisions.map(x=>C.resolve(byId(x.id),byId(x.id)))
const date=d=>Date.parse(d+':00+08:00')
assert.equal(c.at,date('2027-01-04T12:00'))
assert.equal(m.at,date('2027-01-29T04:00'))
assert.equal(r.at,date('2026-12-31T00:00'))
assert.equal(b.at,date('2027-04-26T14:00'))
for(const clock of verified){
 const base=byId(clock.id)
 assert(!C.resolve(base,{...base,info:'新时段'}))
 assert(!C.resolve(base,{...base,background:{}}))
 assert(!C.resolve(base,{...base,notices:[],tracks:[]}))
 assert(!C.resolve(base,base,[{kind:'延期截止',day:clock.day}]))
 assert(!C.resolve(base,base,[{kind:'报名截止',day:clock.day,time:'11:59'}]))
 assert(!C.resolve(base,base,[{kind:'报名截止',day:clock.day,quote:'报名截止时间已调整'}]))
 assert(C.resolve(base,base,[{kind:'校内截止',day:'2027-01-03',quote:'校内报名截止'}]))
 assert(C.resolve(base,base,[{kind:'报名截止',day:clock.day,scope:'其他高校参考',time:'09:00'}]))
}
const p={id:'3',courseSeries:'geo',name:'课表',at:c.at-60000,until:c.at+60000}
assert.equal(C.match(c,[p],c.at-1).length,1)
assert.equal(C.match(c,[p],c.at).length,0)
assert.equal(C.match(c,[{...p,at:c.at}],c.at-1).length,1)
for(const patch of [{courseSeries:null},{until:c.at},{at:c.at+1},{trial:true},{draft:true},{sourceKind:'simulation'},{until:c.at+86400000}]){
 assert.deepEqual(C.match(c,[{...p,...patch}],c.at-1000),[])
}
const alert={id:c.id},row={alert,read:false,note:'报名变更',key:'old'},hit={clock:c,title:'花旗杯',note:'课程冲突'}
const combined=C.combine([row],[hit])
assert.equal(combined.length,1)
assert.equal(combined[0].alert,alert)
assert.equal(combined[0].read,false)
assert.equal(row.note,'报名变更')
assert.equal(C.combine([], [hit])[0].read,true)
assert.deepEqual(C.combine([row],[]),[row])
console.log('Four verified cutoffs, timezone, updates, partial dates, course boundaries and merge passed.')
