const assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
let session={},listener,action,delivery
const chrome={
 runtime:{onMessage:{addListener(fn){listener=fn}}},
 storage:{session:{get:async()=>session,set:async v=>{session=v},remove:async()=>{session={}}}},
 tabs:{create:async()=>({id:11}),update:async()=>{},sendMessage:async(id,m)=>{delivery={id,m};return true}},
 action:{onClicked:{addListener(fn){action=fn}}}
}
vm.runInNewContext(fs.readFileSync('extension/worker.js','utf8'),{chrome,URL})
const home={tab:{id:5},frameId:0,url:'https://wojiamao14.github.io/WHUHome/?v=2.5.0'}
const school={tab:{id:11},frameId:0,url:'https://jwgl.whu.edu.cn/'}
const message=(sender,type,rows)=>new Promise(resolve=>listener({type,rows},sender,resolve))
;(async()=>{
 assert(!await message(school,'check'))
 assert(!await message({...home,url:'https://wojiamao14.github.io/'},'begin'))
 assert(await message(home,'begin'))
 assert(!await message({...school,url:'https://other.invalid/'},'check'))
 assert(!await message({...school,tab:{id:12}},'check'))
 assert(await message(school,'check'))
 assert(!await message(school,'courses',['a'.repeat(120001)]))
 assert(await message(school,'courses',[{name:'地图学'}]))
 assert.equal(delivery.id,5)
 assert(!await message(school,'check'))
 assert(await message(home,'begin'))
 assert(await message(home,'cancel'))
 assert(!await message(school,'check'))
 assert(await message(home,'begin'))
 session.sync.expires=0
 assert(!await message(school,'check'))
 console.log('Extension message scope, expiry and cancellation OK')
})().catch(e=>{console.error(e);process.exitCode=1})
