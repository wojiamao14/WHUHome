const assert=require('node:assert/strict'),rooms=require('./course-rooms.js')
const places=require('./places.json'),build=require('./campus-buildings.json'),net=require('./network.json')
const engine=require('./core.js')({places,net,raster:require('./raster.json')}),match=rooms.index(places)
const list=places.filter(x=>x.kind==='教学')
let paths=0,stepAvoid=0,aliasCount=0
assert.equal(list.length,16)
for(const p of list){
 const rows=build.rows.filter(x=>x[4]===p.n)
 assert.equal(rows.length,1)
 for(const name of rooms.aliases(p.n)){
  assert.equal(match(name+' 201')?.id,p.id,name)
  aliasCount++
 }
 for(const b of list)if(p!==b){
  if(engine.route(p,b))paths++
  if(engine.route(p,b,0,true))stepAvoid++
 }
 if(process.argv.includes('--list'))console.log([p.n,rows[0][0],p.id,p.offset,rooms.aliases(p.n).slice(-3).join('、')].join(' | '))
}
assert.equal(paths,240)
assert.equal(stepAvoid,182)
for(const s of ['三教','教五 201','医学部教三','信息学部5号教学楼','工学部教4102','梅园三舍','枫园','信部一教/信部二教','文理教五 线上','工部十一教、文理教四','文理一教/二教'])assert.equal(match(s),undefined,s)
assert.equal(match('教五 201',true).id,3291)
assert.equal(match('信部一教 ２０１').id,2679)
assert.equal(match('工学部四教').id,6786)
assert.equal(match('文理学部图书馆总馆E1第一培训室（E103-104）').id,4838)
assert.equal(match('信息学部图书馆五楼培训教室').id,2767)
console.log({aliasCount,paths,stepAvoid})
