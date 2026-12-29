const assert=require('node:assert/strict')
const J=require('./jian.js')
const placeFor=s=>s.includes('信部')?{id:2679,n:'信部一教'}:s.includes('教五')?{id:3291,n:'文理教五'}:null
const W=require('./jian-watch.js')(J,placeFor)
const n={u:'https://example.invalid/work',d:'2026-12-21',t:'2027校内答辩',body:'2030年3月3日10:00-11:00 文理教五答辩。'}
const row=J.extract(n.body)[0];row.place=placeFor(row.source)
const p={...J.draft(row),id:'a',jian:true,jianWatch:W.link(n,row,[row])}
assert.equal(W.link(n,row,[row,row]),null)
assert.equal(W.compare(p,n),null)
const changed={...n,body:'2030年3月4日 15:00-16:00 信部一教答辩。'}
const r=W.compare(p,changed)
assert.equal(r.reason,'')
assert.equal(r.update.at,J.time('2030-03-04T15:00'))
assert.equal(r.update.placeId,2679)
assert.equal(W.compare({...p,...r.update,jianWatch:r.watch},changed),null)
assert.ok(W.compare({...p,early:5},changed).reason)
assert.ok(W.compare({...p,until:p.until+60000},changed).reason)
assert.equal(W.groups([p],[]).size,0)
assert.equal(W.groups([p],[{...changed,u:n.u+'b'}]).size,0)
assert.equal(W.groups([p,{...p,id:'b'}],[changed]).size,1)
assert.equal(W.compare(p,{...n,body:undefined}),null)
for(const diff of [{t:'2028校内答辩'},{body:'答辩取消'},{body:changed.body.repeat(2)},{body:'2030年3月4日 15:00-16:00 答辩。'},{body:undefined,event:'2030-03-05'},{body:changed.body.replace('2030','2031')}]){
 assert.ok(W.compare(p,{...changed,...diff}).reason)
}
assert.ok(!JSON.stringify(p).includes(n.body))
console.log('Linked notices: exact source, no destructive inference, reminder and manual-edit protection OK')
