const assert=require('node:assert/strict')
const net=require('./network.json')
const createGuide=require('./guide.js')(net)
const m=createGuide
const a=net.pts[900],b=net.pts[901]
const route={path:[900,901]}
const p0=m.progress(route,a)
assert(p0&&p0.on&&p0.off===0&&p0.dist===0&&p0.remain>0,'start on route')
const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
const p1=m.progress(route,mid)
assert(p1.on&&p1.off<1e-6&&p1.dist>0&&p1.dist<p1.total,'mid')
assert(p1.remain<p0.remain,'remain shrinks')
const end=m.progress(route,b)
assert(end.remain<1e-6&&end.dist>0)
// off route
const off=[(a[0]+b[0])/2+300,(a[1]+b[1])/2+300]
const p2=m.progress(route,off,{limit:40})
assert(!p2.on&&p2.off>40)
// invalid
assert.equal(m.progress(route,[NaN,0]),null)
assert.equal(m.progress(route,null),null)
assert.equal(m.progress({path:[1]},a),null)
// nearest
const near=m.nearest(a,45)
assert(near&&near.id===900&&near.dist<1e-6)
assert.equal(m.nearest([-99999,-99999],45),null)
assert.equal(m.nearest(null),null)
console.log('guide.test.cjs OK')

const demo=require('./guide.js')({pts:[[0,90],[0,0],[80,0],[80,-70]]})
const walk={path:[0,1,2,3]},measured=demo.measure(walk)
assert.deepEqual(demo.steps(walk).map(s=>s.kind),['right','left','end'])
assert.deepEqual(demo.pointAt(measured,120).xy,[30,0])
assert.equal(demo.assess(end,5).state,'arrived')
assert.equal(demo.assess(end,60).state,'weak')
assert.equal(demo.assess(p2,10,2).count,3)
assert.equal(demo.assess(p2,35,2).count,0)

const framingAt=xy=>demo.framing(measured,demo.progress(walk,xy))
assert(framingAt([0,90]).ahead>framingAt([0,10]).ahead)
assert.equal(framingAt([0,70]).angle,0)
assert(Math.abs(framingAt([30,0]).angle-Math.PI/2)<1e-6)
assert.equal(framingAt([80,-55]).angle,0)

const az=(alpha,screen=0)=>demo.bearing({alpha,absolute:true},screen)
assert.equal(az(0),0)
assert.equal(az(270),90)
assert.equal(az(0,90),90)
assert.equal(az(0,270),270)
assert.equal(demo.bearing({alpha:40,absolute:false}),null)
assert.equal(demo.bearing({alpha:0,absolute:true,beta:90}),null)
assert.equal(demo.bearing({webkitCompassHeading:350,webkitCompassAccuracy:10},90),80)
assert.equal(demo.bearing({webkitCompassHeading:10,webkitCompassAccuracy:-1}),null)
assert.equal(demo.shortTurn(359,1),2)
assert.equal(demo.shortTurn(1,359),-2)
