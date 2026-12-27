const assert=require('node:assert/strict')
const B=require('./buildings.js'),data={places:require('./places.json'),net:require('./network.json'),raster:require('./raster.json'),campus:require('./campus-buildings.json'),access:require('./building-access.json'),canopy:require('./canopy.json')},engine=require('./core.js')(data),model=require('./campus.js')(data.campus.rows,require('./twin.js').sun,engine.elevation,data.canopy),list=B.list(data)
const match=require('./course-rooms.js').index(data.places)
assert.equal(list.length,67)
assert.equal(new Set(list.map(x=>x.name)).size,67)
assert.equal(list.filter(x=>x.housing).length,44)
assert.equal(list.flatMap(x=>x.doors).length,78)
assert.equal(list.filter(x=>x.doors.length).length,60)
assert.equal(B.search(list,'梅园1舍')[0].node,5304)
assert.equal(B.search(list,'信部二十二舍')[0].basis,'楼旁道路参考点')
assert.equal(B.search(list,'工学部四教')[0].node,6786)
assert.equal(B.search(list,'梅园三舍')[0].node,5399)
assert(!B.list({...data,access:{...data.access,snapshot:'old'}}).some(x=>x.doors.length))
let samples=0,canopy=0,changed=0,missing=0,night=0
for(const x of list){
 const b=model.buildings.find(b=>b.id===x.id)
 const points=B.samples(b,model,data.net)
 assert(points.length>=2,x.name)
 for(const p of points)assert(!model.at(...p.xy)&&p.d>=2&&p.d<=32)
 for(const day of ['2027-06-21','2027-12-21']){
  const light=B.sun(model,points,day)
  for(const p of light){
   assert.equal(p.times.length,14)
   for(const q of p.times){
    samples++
    if(q.canopy)canopy++
    if(q.unstable)changed++
    if(q.kind==='unknown')missing++
    if(q.kind==='night')night++
   }
  }
 }
 const to=B.walk(engine,x.node,false,72)
 for(const p of data.places){
  const r=to(p)
  assert(r,x.name+' to '+p.n)
  assert.equal(r.path[0],x.node)
  assert.equal(r.path[r.path.length-1],p.id)
 }
}
assert(canopy&&changed&&missing&&night)
const walk=B.walk(engine,5304,false,72),p=data.places.find(x=>x.id===3291)
const at=Date.parse('2027-06-21T08:00:00+08:00'),fixture=(d,location)=>({courseSeries:'g',at:at+d*86400000,until:at+d*86400000+3600000,location})
const courses=[fixture(-1,'总图'),fixture(0,'文理教五'),fixture(3,'未定'),fixture(4,'线上'),fixture(7,'总图')]
const w=B.week(courses,'2027-06-21',data.places,match,walk)
assert.equal(w.days.length,2)
assert.equal(w.complete,1)
assert.equal(w.total,2*walk(p).minutes)
assert.equal(walk(p).minutes,Math.ceil(engine.route({id:5304},p).length/72))
assert.equal(B.walk(engine,5304,true,72)(p),null)
console.log({buildings:list.length,samples,canopy,changed,missing,night,minutes:w.total})
