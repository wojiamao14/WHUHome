if(window===top&&['/WHUHome/','/WHUHome/index.html'].includes(location.pathname)){
 document.documentElement.dataset.whuHelper='1'
 document.addEventListener('click',e=>{
  if(e.isTrusted&&e.target.closest('#connectPortal'))chrome.runtime.sendMessage({type:'begin'})
  if(e.isTrusted&&e.target.closest('#endPortal'))chrome.runtime.sendMessage({type:'cancel'})
 },true)
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg.type==='courses'&&document.querySelector('#endPortal')&&document.querySelector('#sheet[open]')){
   document.dispatchEvent(new CustomEvent('whu-classes',{detail:JSON.stringify(msg.rows)}))
   reply(true)
  }
 })
}