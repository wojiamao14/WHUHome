const session=chrome.storage.session
const school=url=>['https://jwgl.whu.edu.cn','https://zhlj.whu.edu.cn','https://bkjw.whu.edu.cn'].includes(new URL(url).origin)
async function handle(m,s){
 const id=s.tab?.id
 if(!id||!s.url)return false
 const home=/^https:\/\/wojiamao14\.github\.io\/WHUHome\/(index\.html)?([?#]|$)/.test(s.url)&&s.frameId===0
 if(home&&m.type==='begin'){
  const tab=await chrome.tabs.create({url:'about:blank'})
  await session.set({sync:{id,tab:tab.id,expires:Date.now()+600000}})
  await chrome.tabs.update(tab.id,{url:'https://zhlj.whu.edu.cn/'})
  return true
 }
 const {sync}=await session.get('sync')
 if(!sync||Date.now()>sync.expires)return false
 if(home&&m.type==='cancel'&&id===sync.id){await session.remove('sync');return true}
 if(id!==sync.tab||!school(s.url))return false
 if(m.type==='check')return true
 if(m.type!=='courses'||!Array.isArray(m.rows)||JSON.stringify(m.rows).length>120000)return false
 const sent=await chrome.tabs.sendMessage(sync.id,m,{frameId:0})
 if(sent){await session.remove('sync');await chrome.tabs.update(sync.id,{active:true})}
 return !!sent
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{handle(m,s).then(reply,()=>reply(false));return true})
chrome.action.onClicked.addListener(async tab=>{
 const {sync}=await session.get('sync')
 if(!sync||Date.now()>sync.expires||sync.id===tab.id)return
 await session.set({sync:{...sync,tab:tab.id}})
 chrome.tabs.sendMessage(tab.id,{type:'rescan'}).catch(()=>{})
})