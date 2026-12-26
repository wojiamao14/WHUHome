from pathlib import Path

def embedded(name):
    # Keep standalone 4.5 snapshots intact. Remove the old food module only in WHUHome.
    s=Path('original/'+name+'.html').read_bytes().decode('utf8')
    s=s[:s.index('const zones44=')]+s[s.index('function center4()',s.index('const zones44=')):]
    for old in [
        "btn('吃什么',()=>mealTab44(),false,bar)",
        "['foot44','bowl','美食足迹',logs44.length+' 餐'],",
        "$('#foot44').onclick=()=>mealTab44(true);",
        '''<button id="food44">'+ico('bowl')+'吃什么</button>''',
        "$('#food44').onclick=()=>mealTab44();",
    ]:
        assert s.count(old)==1,old
        s=s.replace(old,'')
    s=s.replace('mealTab44();return', '''modal('吃什么','<p>选餐和美食足迹已移到 whuhome 首页的「吃什么」。</p>');return''')
    assert 'mealTab44' not in s and 'logs44.length' not in s
    # Both snapshots use the same guest store and feed. Profile is now a root entry.
    def replace_once(old,new):
        nonlocal s
        assert s.count(old)==1,old
        s=s.replace(old,new)
    replace_once("['home','首页'],['find','发现'],['ai','问助手'],['portal','智慧珞珈'],['save','我的']", "['portal','智慧珞珈']")
    s=s.replace("navigate('find');sources()", "sources()").replace("navigate('find');reset();search.focus()", "quickSearch()").replace('其他通知仍可在发现中查看','其他通知仍可在最新中查看')
    replace_once("goBack=function(){if(!dlg.open&&screenMode!=='home'){navigate('home');return true}return oldBack()}", """goBack=function(){return oldBack()}
window.openProfile=()=>navigate('save')
window.openShortcut=action=>{
 const shortcuts={planner,quickSearch,chat,openRights,notice(){
  const target=get('homeNotice',null)
  put('homeNotice',null)
  const item=items.find(i=>i.u===target?.u)||normal(target)
  if(item)detail(item)
  else quickSearch()
 }}
 if(!Object.hasOwnProperty.call(shortcuts,action))return
 shortcuts[action]()
 if(!dlg.open)return
 function leave(){
  if(dlg.open)return
  dlg.removeEventListener('close',leave)
  sectionAction('back')
 }
 dlg.addEventListener('close',leave)
}
function sectionAction(action){
 if(window.Campus){Campus.sectionAction(action);return}
 if(parent!==window)parent.readerAction(action)
}
document.addEventListener('click',event=>{
 const action=event.target.closest('[data-whu]')?.dataset.whu
 if(action==='assistant')chat()
 else if(action==='back'){if(!goBack())sectionAction('back')}
 else if(['contest','stars','favs'].includes(action))sectionAction(action)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!dlg.open){e.preventDefault();sectionAction('back')}
})""")
    replace_once("""<strong>'+ico('portal')+'珞知<small>作者 · 我家猫</small></strong>""","""<button class="whuBack" data-whu="back">‹ 返回</button><strong>'+(saved?'我的':'珞知')+'</strong>""")
    replace_once("""else hub.innerHTML=top+'<div class="layout4 """, """else hub.innerHTML=top+(saved?'':'<nav class="newsSwitch" aria-label="珞知"><button aria-current="page">校园通知</button><button data-whu="contest">学科竞赛</button></nav>')+'<div class="layout4 """)
    replace_once("return splash+quick+dayButton(days)+mine+strip+collectionLinks()", """return '<div class="entryTools"><button id="focus">关注偏好</button><button data-whu="assistant">问助手</button>'+dock.querySelector('a').outerHTML+'</div>'+mine+'<details class="noticeTools"><summary>日程、考试与新生指南</summary>'+quick+dayButton(days)+strip+collectionLinks()+'</details>'""")
    replace_once("""return '<aside class="guest43">'+card+""", """return '<aside class="guest43">'+card+'<div class="entryTools"><button data-whu="stars">关注赛事</button><button data-whu="favs">地点与活动收藏</button></div>'+""")
    replace_once('let p={id,name,at,until,early:minutes', 'let p={...(old?.courseSeries||old?.gapTrip&&old.at===at&&old.until===until?old:{}),id,name,at,until,early:minutes')
    # Newly rendered portal links must open outside the iframe even before webSync.
    if name=='browser':
        s=s.replace('<a href="https://zhlj.whu.edu.cn/casLogin">','<a target="_blank" rel="noopener" href="https://zhlj.whu.edu.cn/casLogin">')
    css=''.join(Path(f).read_text(encoding='utf8') for f in ('section.css','reader.css'))
    s=s.replace('</style><body>',css+'</style><body>',1)
    assert '.whuBack' in s
    return s.encode('utf8')

