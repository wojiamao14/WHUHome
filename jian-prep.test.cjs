const assert=require('node:assert/strict'),{arrange}=require('./jian-prep.js')
const M=60000,base=Date.parse('2027-09-12T00:00:00+08:00')
const at=(h,m=0)=>base+(h*60+m)*M
const plan=(a,b)=>({at:at(a),until:at(b)})
const plans=[plan(8,9),plan(10,12),plan(14,17)]
const common={now:at(8),due:at(18),minutes:180,from:480,to:18*60,plans,walk:()=>({walk:20})}
const calculate=extra=>arrange({...common,...extra})
const r=calculate()
assert.deepEqual(r.slots.map(x=>x.cost),[29,94,57])
assert.equal(r.left,0)
assert.equal(r.slots[0].until,at(9,37))
assert.equal(r.slots[1].at,at(12,3))
assert.equal(calculate({minutes:220}).left,35)
assert.equal(calculate({walk:()=>null}).left,123)
assert.equal(calculate({walk:()=>null}).unknown,2)
assert.equal(calculate({plans:plans.concat(plan(8,16))}).slots.length,1)
const late=calculate({now:at(17,10),busy:[{at:at(17,22),until:at(17,44)}]})
assert.deepEqual(late.slots.map(x=>x.cost),[12,16])
assert.equal(calculate({now:at(17,59)}).left,180)
for(let i=0;i<100;i++){
 const events=Array.from({length:9},(_,j)=>{const at=base+((i*7+j*71)%540+480)*M;return {at,until:at+((i+j*3)%80+1)*M}})
 const taken=[plan(9,10),plan(12,13)]
 const result=calculate({plans:events,busy:taken,minutes:360})
 assert.equal(result.left+result.slots.reduce((n,x)=>n+x.cost,0),360)
 for(const [idx,x] of result.slots.entries()){
  assert.ok(x.at>=at(8)&&x.until<=at(18)&&x.until-x.at===x.cost*M)
  assert.ok(idx===0||result.slots[idx-1].until<=x.at)
  assert.ok(!events.concat(taken).some(p=>p.at<x.until&&p.until>x.at))
 }
}
assert.equal(calculate({due:at(24*36),from:18*60,to:19*60,plans:[],minutes:600}).left,180)
assert.equal(calculate({now:at(17,50),minutes:5}).slots[0].at,at(17,55))
assert.throws(()=>calculate({from:1500}))
assert.throws(()=>calculate({due:at(8)}))
console.log('Seven day deadline, travel, occupied study periods, overlaps and shortage OK')
