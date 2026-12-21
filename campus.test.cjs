const assert=require('node:assert/strict'),future=require('./campus.js')
const T=require('./twin.js'),D=require('./campus-buildings.json'),pts=require('./network.json').pts
assert.ok(D.credit.includes('ODbL'))
assert.equal(new Set(D.rows.map(b=>b[0])).size,D.rows.length)
for(const [id,source,h,l,name,ring] of D.rows){
 assert.ok(Number.isInteger(id)&&D.sources[source]&&(!h||h>0)&&(!l||l>0)&&ring.length>=3&&ring.flat().every(Number.isFinite))
}
const campus=future(D.rows,T.sun),museum=campus.buildings.find(b=>b.id===103752732)
assert.equal(museum.height,28)
const t=Date.parse('2026-12-21T12:24:00+08:00'),frame=campus.frame(t,'levels')
assert.ok(frame.shift(museum)[1]<-36)
const mock=future([[1,0,20,null,'',[[0,0],[10,0],[10,10],[0,10]]]],()=>({alt:45,az:180}))
const f=mock.frame(t,'levels')
assert.equal(mock.hit(5,-12,mock.buildings[0],f),true)
assert.equal(mock.hit(5,-22,mock.buildings[0],f),false)
assert.equal(mock.estimate([0,1],[[5,-20],[5,0]],t,72,'levels').shade,20)
assert.equal(campus.estimate([0,1],pts,t+43200000,72,'levels').shade,null)
const data={net:require('./network.json'),places:require('./places.json'),raster:require('./raster.json')}
const m=require('./core.js')(data),a=data.places.find(p=>p.n==='梅园食堂'),b=data.places.find(p=>p.n==='万林艺术博物馆')
const path=m.alternatives(a,b,false)[0].path
const samples=[9,12,15,17].map(h=>campus.estimate(path,pts,t+(h-12)*3600000,72,'levels').shade)
console.log('campus',D.rows.length,'museum',museum.name,'shadow lengths',samples)
assert.ok(new Set(samples).size>1)

assert.match(D.heightCredit,/CNBH-10m 2020/)
const extra=campus.buildings.filter(b=>!b.height&&!b.levels&&b.remote)
assert.ok(extra.length>350)
for(const b of extra){
 assert.ok(b.remote[1]>=3&&b.remote[1]*2>=b.remote[2]&&b.remote[1]<=b.remote[2])
 assert.equal(campus.elevation(b,'remote'),b.remote[0])
 assert.equal(campus.elevation(b,'levels'),0)
 assert.equal(campus.elevation(b,'tags'),0)
}
for(const b of campus.buildings){
 if(b.height||b.levels)assert.equal(campus.elevation(b,'remote'),b.height||b.levels*3.2)
 else if(!b.remote)assert.equal(campus.elevation(b,'remote'),0)
}
assert.equal(new Set(D.features.map(x=>x[1]+x[2])).size,D.features.length)
assert.ok(['gate','steps','toilets'].every(k=>D.features.some(x=>x[0]===k)))
for(const [k,type,id,name,x,y,line] of D.features)assert.ok([x,y,...line.flat()].every(Number.isFinite))
console.log('CNBH additional buildings',extra.length,'map features',D.features.length)
