const assert=require('node:assert/strict')
const create=require('./campus-ai.js')
const fields=new Map()
global.$=id=>{
 if(!fields.has(id))fields.set(id,{value:''})
 return fields.get(id)
}
global.openSheet=()=>fields.clear()
global.modal={addEventListener(){},removeEventListener(){},close(){}}
async function main(){
 const responses=[]
 let calls=0,aborted=0
 const ai=create((url,body,key,signal,failure)=>{
  calls++;signal.addEventListener('abort',()=>aborted++)
  assert.equal(url,'https://test.invalid/v1/chat/completions')
  assert.equal(key,'TEMP')
  assert.ok(!body.includes('TEMP'))
  const reply=responses.shift()
  if(typeof reply==='number')throw failure(reply)
  if(reply==='hold')return new Promise(()=>{})
  return reply
 })
 ai.settings()
 $('lxApi').value='http://test.invalid/'
 $('lxModel').value='model'
 $('lxToken').value='TEMP'
 $('saveAI').onclick()
 assert.equal(ai.ready,false)
 $('lxApi').value='https://test.invalid/v1'
 $('saveAI').onclick()
 assert.ok(ai.ready)
 assert.equal($('lxToken').value,'')
 const ask=()=>ai.ask('规则','问题')
 for(const [value,pattern] of [[401,/密钥/],[403,/权限/],[429,/额度/],[503,/服务/],['broken',/有效回答/],['{}',/有效回答/]]){
  responses.push(value)
  await assert.rejects(ask(),pattern)
 }
 responses.push('hold')
 const original=global.setTimeout
 global.setTimeout=(fn,ms)=>{assert.equal(ms,35000);return original(fn,1)}
 try{await assert.rejects(ask(),/35 秒/)}finally{global.setTimeout=original}
 assert.equal(calls,7)
 responses.push('hold')
 const late=ask()
 ai.settings();$('forgetAI').onclick()
 await assert.rejects(late,/连接设置已变化/)
 assert.equal(aborted,8)
 await assert.rejects(ask(),/先连接/)
 assert.equal(calls,8)
 console.log('AI test transport, revocation, timeouts, failure messages and no auto-retry OK')
}
main().catch(e=>{console.error(e);process.exitCode=1})
