// In-memory only. Never attach a saved credential to an edited endpoint.
function createCampusAI(sendNative){
 let active=null,revision=0
 const pending=new Set()
 function readConfig(endpoint,name,key){
  let url
  try{url=new URL(endpoint.trim())}catch{throw Error('请填写完整的 HTTPS 地址')}
  if(url.protocol!=='https:'||url.username||url.password||/[?#]/.test(url.href))throw Error('只支持不带账号和查询参数的 HTTPS 地址')
  if(url.pathname==='/'||/\/v1\/?$/.test(url.pathname))url.pathname=url.pathname==='/'?'/v1/chat/completions':url.pathname.replace(/\/$/,'')+'/chat/completions'
  if(!name.trim())throw Error('请填写服务商提供的模型名')
  if(/[\r\n]/.test(key))throw Error('请检查密钥格式')
  return {url:url.href,model:name.trim(),key:key.trim()||((active?.url===url.href&&active.key)||'')}
 }
 function failure(status){
  const labels={400:'请核对模型名和聊天接口格式',401:'密钥未通过，请检查或重新输入',403:'当前密钥没有访问权限',404:'找不到接口或模型，请核对地址和模型名',429:'请求过多或额度不足，请稍后再试'}
  return Error(labels[status]||(+status>=500?'模型服务暂不可用':'连接失败，请检查网络、地址及浏览器跨域许可'))
 }
 async function call(config,system,input){
  if(!config)throw Error('请先连接 AI')
  const {url,key,model}=config,rev=revision,controller=new AbortController()
  let timer,cancel
  const cancelled=new Promise((_,reject)=>{cancel=()=>reject(Error('连接设置已变化，请重试'))})
  const body=JSON.stringify({model,stream:false,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}]})
  const work=async()=>{
   if(sendNative)return sendNative(url,body,key,controller.signal,failure)
   const headers={'Content-Type':'application/json'}
   if(key)headers.Authorization='Bearer '+key
   let r
   try{r=await fetch(url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',headers,body,signal:controller.signal})}catch{throw failure()}
   if(!r.ok)throw failure(r.status)
   return r.text()
  }
  try{
   pending.add(cancel)
   const raw=await Promise.race([cancelled,work(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('等待超过 35 秒，请重试')),35000))])
   if(revision!==rev)throw Error('连接设置已变化，请重试')
   let answer
   try{answer=JSON.parse(raw).choices[0].message.content}catch{}
   if(typeof answer!=='string'||!answer.trim()||answer.length>24000)throw Error('未收到有效回答，请检查聊天接口的返回格式')
   return answer.trim()
  }finally{pending.delete(cancel);clearTimeout(timer);controller.abort()}
 }
 function settings(done){
  openSheet('连接 AI',`<div class="classForm" id="aiPanel">
   <label>聊天接口<input id="lxApi" type="url" placeholder="https://…/v1/chat/completions" autocomplete="off"></label>
   <label>模型名<input id="lxModel" maxlength="140" autocomplete="off" placeholder="按服务商提供的名称填写"></label>
   <label>API 密钥<input id="lxToken" type="password" autocomplete="off" maxlength="512" placeholder="${active?.key?'留空沿用同一地址的密钥':'使用免密代理时留空'}"></label>
   <small>仅本次打开有效。请使用信任的服务。测试只发送一句问候，可能产生费用。浏览器需要服务方允许跨域。</small>
   <p role="status" id="aiStatus"></p>
   <div class="classPair"><button id="testAI">测试连接</button><button class="classGo" id="saveAI">使用此连接</button></div>
   <button id="forgetAI">${active?'断开并清除密钥':'返回'}</button></div>`)
  const endpoint=$('lxApi'),name=$('lxModel'),token=$('lxToken'),test=$('testAI'),status=$('aiStatus')
  endpoint.value=active?.url||'';name.value=active?.model||''
  let epoch=0
  const wipe=()=>{token.value='';epoch++}
  const leave=()=>{
   if(modal.open&&token.isConnected)return
   modal.removeEventListener('close',leave)
   wipe()
   if(!modal.open&&token.isConnected)done?.()
  }
  modal.addEventListener('close',leave)
  $('aiPanel').oninput=e=>{if(e.target===endpoint)token.value='';epoch++;test.disabled=false;status.textContent=''}
  const config=()=>readConfig(endpoint.value,name.value,token.value)
  test.onclick=async()=>{
   if(test.disabled)return
   const n=++epoch;test.disabled=true;status.textContent='正在测试…'
   try{
    const c=config()
    await call(c,'请只回复 OK','你好')
    if(n===epoch)status.textContent='已收到 '+c.model+' 的回答，点击使用此连接生效。'
   }catch(e){if(n===epoch)status.textContent=e.message}
   finally{if(n===epoch)test.disabled=false}
  }
  function finish(c){modal.removeEventListener('close',leave);active=c;revision++;for(const cancel of pending)cancel();wipe();modal.close();done?.()}
  $('saveAI').onclick=()=>{try{finish(config())}catch(e){status.textContent=e.message}}
  $('forgetAI').onclick=()=>finish(null)
 }
 return {settings,ask:(system,input)=>call(active,system,input),get revision(){return revision},get ready(){return !!active},get host(){return active?new URL(active.url).host:''}}
}
if(typeof module!=='undefined')module.exports=createCampusAI
