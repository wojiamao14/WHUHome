const assert=require('node:assert/strict'),R=require('./reminders.js')
const now=Date.parse('2027-02-28T23:35:00+08:00'),M=60000
const p={name:'地图学',location:'教五',placeId:3291,courseSeries:'1',id:'1',at:now+30*M,until:now+100*M,early:-1,notified:false,schoolKey:'keep'}
const q={...p,id:'2',early:15,notified:true}
const rows=[p,q,{...p,id:'3',trial:true},{...p,id:'4',sourceKind:'simulation'},{...p,id:'5',courseSeries:null},{...p,id:'6',at:now+7*86400000,until:now+8*86400000}]
const before=JSON.stringify(rows)
assert.deepEqual(R.list(rows,now),[p,q])
assert.deepEqual(R.list([...rows,p],now),[q])
const a=R.change(rows,new Set(['1']),10,now,true)
assert.equal(a.add.length,1)
assert.equal(a.cancel.length,0)
assert.deepEqual(a.add[0],{...p,early:10})
assert.deepEqual(a.rows.slice(1),rows.slice(1))
assert.equal(JSON.stringify(rows),before)
for(const ids of [[],['2','3'],['5'],['6']])assert.equal(R.change(rows,new Set(ids),10,now,false),undefined)
for(const t of [0,11,30,60,NaN])assert.equal(R.change(rows,new Set(['1']),t,now,true),undefined)
const off=R.change(rows,new Set(['2']),-1,now,true)
assert.deepEqual(off.cancel,[q]);assert.equal(off.add.length,0)
assert.equal(R.list(rows,now+15*M,true)[0],q)
const due=R.due(q),state={enabled:true,2:{start:q.at,due,state:'scheduled'}}
assert.equal(R.status(q,state,true,now),'已登记')
assert.equal(R.status(q,state,false,now),'消息中心')
assert.equal(R.status(q,{...state,enabled:false},true,now),'系统通知已关闭')
assert.equal(R.status(q,state,true,q.at),'已过期')
assert.equal(R.record({...q,early:10},state),null)
const note={id:'1',at:now,due:now-1,answer:'ok',condition:1}
assert.deepEqual(R.ratings([note,null,{...note,condition:9},{...note,answer:'unknown'}],now),[note])
assert.deepEqual(R.ratings([note],now+7*86400000),[])
console.log('Seven-day reminder selection, existing alarms, web fallback and retention passed.')

const T=require('./walk-timing.js')
assert.deepEqual(T.split({start:1000,exit:31000,entry:151000,finish:211000}),{out:30,walk:120,inside:60,total:210})
assert.deepEqual(T.split({exit:31000,entry:151000}),{out:null,walk:120,inside:null,total:120})
for(const marks of [{start:1000,exit:1000,entry:3000},{exit:5000,entry:3000},{entry:1000},{exit:1000,entry:14402000}]){
 assert.equal(T.split(marks),undefined)
}
console.log('Full and outdoor-only timing plus invalid clock handling passed.')
