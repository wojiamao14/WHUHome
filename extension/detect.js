let timer,previous
async function scan(){
 clearTimeout(timer)
 if(!await chrome.runtime.sendMessage({type:'check'}))return
 if(!document.hidden&&!document.querySelector('input[type=password]')){
  const rows=whuTables(document)
  const key=JSON.stringify(rows)
  if(rows&&key===previous&&await chrome.runtime.sendMessage({type:'courses',rows}))return
  previous=key
 }
 timer=setTimeout(scan,2000)
}
chrome.runtime.onMessage.addListener(m=>{if(m.type==='rescan')scan()})
scan()