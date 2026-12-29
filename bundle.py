from release_info import VERSION, VERSION_CODE
from pathlib import Path as P
from split_luo import embedded
import json,base64,sys,zipfile,hashlib
def read(n):return P(n).read_text(encoding='utf-8-sig')
check='--check' in sys.argv
def emit(n,data):
 path=P(n)
 if check:
  if not path.exists() or path.read_bytes()!=data:raise SystemExit('Stale generated file: '+n)
 else:path.write_bytes(data)
def write(n,s):
 import os
 emit(n,s.replace('\n',os.linesep).encode('utf8'))
if not check:
 for dir in ['assets','classes','dex','res/drawable','src','original','release']:P(dir).mkdir(exist_ok=True,parents=True)
if not check and P('../apk').exists() and not P('original/luo.html').exists():
 for a,b in [('assets/index.html','luo.html'),('web.html','browser.html'),('AndroidManifest.xml','AndroidManifest.xml'),('src/Main.java','Main.java'),('src/Reader.java','Reader.java'),('src/Updates.java','Updates.java')]:
  P('original/'+b).write_bytes(P('../apk/'+a).read_bytes())
data={k:json.loads(read(f+'.json')) for k,f in [('access','building-access'),('canopy','canopy'),('campus','campus-buildings'),('context','context'),('net','network'),('raster','raster'),('places','places'),('recognition','recognition'),('signup','signup'),('talks','talks')]}
assert len(data['signup']['rows'])==len(data['recognition']['rows'])==237
for a,b in zip(data['signup']['rows'],data['recognition']['rows']):
 assert a['id']==f"whu:2025:{b['page']}:{b['row']}" and a['name']==b['name']
# Include notice text for local search. Detail views use the existing reader.
snapshot=read('original/browser.html')
rows=json.JSONDecoder().raw_decode(snapshot.split('const items=',1)[1])[0]
data['notices']=[{k:v for k,v in row.items() if k in ('t','d','u','s','c','deadline','event','body','digest')} for row in rows]
data['noticeFeed']=snapshot.split("const FEED='",1)[1].split("'",1)[0]
emit('assets/schedule-table.js',P('schedule-table.js').read_bytes())
for native in (True,False):
 content=read('home.html').replace('{{WHU_VERSION}}', VERSION)
 blob='' if native else base64.b64encode(embedded('browser')).decode()
 for a,b in [('STYLE',read('home.css')+read('section.css')+read('classes.css')+read('messages.css')+read('gap.css')+read('trial.css')+read('buildings.css')+read('proactive.css')+read('reminders.css')+read('jian.css')),('CORE',read('hours.js')+'\n;\n'+read('core.js')),('GUIDE',read('guide.js')),('DOMAIN',read('domain.js')),('MAP',read('forecast.js')+';'+read('campus.js')+'\n;\n'+read('field-review.js')+'\n;\n'+read('field-review-ui.js')+'\n;\n'+read('map.js')),('APP',read('history.js')+';'+read('today.js')+'\n;\n'+read('app.js')+'\n;\n'+read('twin.js')+'\n;\n'+read('garden.js')),('HUB',read('campus-ai.js')+'\n;\n'+read('contest-clocks.js')+'\n;\n'+read('talks.js')+'\n;\n'+read('gap.js')+'\n;\n'+read('gap-ui.js')+'\n;\n'+read('hub.js')+'\n;\n'+read('advice.js')+'\n;\n'+read('advice-ui.js')),('MESSAGES',read('messages.js')+'\n;\n'+read('proactive.js')+'\n;\n'+read('proactive-ui.js')+'\n;\n'+read('reminders.js')+'\n;\n'+read('reminders-ui.js')),('SEARCH',read('search.js')),('CLASSES',read('course-rooms.js')+'\n;\n'+read('classes.js')+'\n;\n'+read('sync.js')+'\n;\n'+read('trial.js')+'\n;\n'+read('trial-ui.js')+'\n;\n'+read('buildings.js')+'\n;\n'+read('walk-timing.js')+'\n;\n'+read('building-ui.js')+'\n;\n'+read('jian-legs.js')+'\n;\n'+read('jian-prep.js')+'\n;\n'+read('jian-window.js')+'\n;\n'+read('jian.js')+'\n;\n'+read('jian-watch.js')+'\n;\n'+read('jian-ui.js')),('MEAL',read('meal.js')),('STUDY',read('study.js')),('DATA','const DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+';const LUO="'+blob+'"')]:
  content=content.replace('/*'+a+'*/',b)
 if native:content=content.replace('<title>',"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'"><title>""")
 write('assets/home.html' if native else 'release/WHUHome.html',content)
emit('assets/index.html',embedded('luo'))

def transform(s):return s.replace('cn.whuknow.campus','cn.whuhome.preview')
s=transform(read('original/AndroidManifest.xml'))
s=s.replace('versionCode="13"',f'versionCode="{VERSION_CODE}"').replace('versionName="4.5.0"',f'versionName="{VERSION}"').replace('android:label="珞知"','android:label="WHUHome"')
s=s.replace('<activity android:name=".Main" android:exported="true"','<activity android:name=".Main" android:exported="false" android:windowSoftInputMode="adjustResize" android:configChanges="orientation|screenSize|keyboardHidden"/>\n<activity android:name=".Home" android:exported="true"')
s=s.replace('<activity android:name=".Reader"', '<activity android:name=".School" android:exported="false" android:configChanges="orientation|screenSize|keyboardHidden"/>\n<activity android:name=".Reader"')
s=s.replace('<uses-permission android:name="android.permission.INTERNET"/>','<uses-permission android:name="android.permission.INTERNET"/>\n<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION"/>\n<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>')
# Isolated preview build. Never sign over a production package.
s=s.replace('android:label="WHUHome"','android:label="whuhome"')
s=s.replace('<receiver android:name=".Updates$Alarm"', '<receiver android:name=".CourseAlarm" android:exported="false"><intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/></intent-filter></receiver>\n<receiver android:name=".Updates$Alarm"')
s=s.replace('<activity android:name=".Home" android:exported="true"', '''<activity android:name=".ShareText" android:exported="true" android:label="分享给珞笺" android:theme="@android:style/Theme.NoDisplay" android:noHistory="true">
<intent-filter><action android:name="android.intent.action.SEND"/><category android:name="android.intent.category.DEFAULT"/><data android:mimeType="text/plain"/></intent-filter>
</activity>
<activity android:name=".Home" android:launchMode="singleTop" android:exported="true"''')
assert s.count('android.intent.action.SEND')==1 and 'android:mimeType="text/plain"' in s
write('AndroidManifest.xml',s)
for name in ['Updates','Reader']:
 text=transform(read('original/'+name+'.java')).replace('whuknow://reminder','whuhome-preview://reminder')
 if name=='Updates':
  assert text.count('.setContentText(name)')==1
  text=text.replace('static void set(Context c,String id,long at,String name){','static void set(Context c,String id,long at,String name){\n  CourseAlarm.cancel(c,id);')
  text=text.replace('.setContentText(name)', '.setVisibility(Notification.VISIBILITY_SECRET).setContentText(name)')
 write('src/'+name+'.java',text)
s=transform(read('original/Main.java'))
s=s.replace('getAssets().open("index.html")','getAssets().open(this instanceof Home?"home.html":"index.html")')
s=s.replace('if(getIntent().getBooleanExtra("planner",false))','if(!(Main.this instanceof Home)&&getIntent().getBooleanExtra("planner",false))')
s=s.replace('public final class Bridge{','''public final class Bridge{
  @JavascriptInterface public void launchLuo(boolean planner){
   if(!(Main.this instanceof Home))return;
   runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())startActivity(new Intent(Main.this,Main.class).putExtra("planner",planner));});
  }''')
s=s.replace('public void onBackPressed(){w.evaluateJavascript','public void onBackPressed(){if(w==null){finish();return;}w.evaluateJavascript')
s=s.replace("  w=new WebView(this);","  try{initPage();}catch(RuntimeException e){showFailure();}\n }\n private void initPage(){\n  w=new WebView(this);")
s=s.replace(' WebView w;',""" WebView w;
 boolean opening,failed,backPending;
 protected void onResume(){super.onResume();opening=false;}
 private void showFailure(){
  if(failed||isDestroyed()||isFinishing())return;
  failed=true;
  android.widget.Button retry=new android.widget.Button(this);
  retry.setText("页面未能启动。请检查 Android 系统 WebView 或 Chrome 是否已启用并更新。点击重试");
  retry.setOnClickListener(v->recreate());
  setContentView(retry);
 }
 private void leavePage(){
  if(!(this instanceof Home)&&isTaskRoot()){
   startActivity(new Intent(this,Home.class));
  }
  finish();
 }""")
s=s.replace('if(i.getBooleanExtra("planner",false))w.evaluateJavascript("planner()",null);','if(!(this instanceof Home)&&i.getBooleanExtra("planner",false)){if(failed){setIntent(i);recreate();}else if(w!=null)w.evaluateJavascript("window.planner && planner()",null);}')
s=s.replace('if(!isFinishing()&&!isDestroyed())startActivity(new Intent(Main.this,Main.class).putExtra("planner",planner));','if(!failed&&!opening&&!isFinishing()&&!isDestroyed()&&hasWindowFocus()){opening=true;startActivity(new Intent(Main.this,Main.class).putExtra("planner",planner));}')
s=s.replace('public void onPageFinished(WebView v,String url){',"""public void onPageFinished(WebView v,String url){
    if(isFinishing()||isDestroyed()||failed)return;
    v.evaluateJavascript(Main.this instanceof Home?"window.whuHomeReady===true":"typeof window.goBack==='function'",ok->{if(!"true".equals(ok))showFailure();else if(Main.this instanceof Home)((Home)Main.this).homeReady();});
    """)
s=s.replace('if(w==null){finish();return;}w.evaluateJavascript("window.goBack?goBack():false",v->{if(!"true".equals(v))finish();});',"""if(w==null||failed){leavePage();return;}
  if(backPending||isFinishing())return;
  backPending=true;
  w.evaluateJavascript("window.goBack?goBack():false",v->{
   backPending=false;
   if(!isDestroyed()&&!isFinishing()&&!"true".equals(v))leavePage();
  });""")
s=s.replace(" WebView w;", """ WebView w;
 private GeolocationPermissions.Callback geo;
 private String geoOrigin;
 private boolean allowed(){
  return checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)==0||checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==0;
 }
 private void resolveLocation(boolean ok){
  GeolocationPermissions.Callback cb=geo;
  geo=null;
  if(cb!=null)cb.invoke(geoOrigin,ok,false);
 }""")
s=s.replace("  if(code==37", "  if(code==38){resolveLocation(allowed());return;}\n  if(code==37")
s=s.replace("w.setWebChromeClient(new WebChromeClient());","""w.getSettings().setGeolocationEnabled(this instanceof Home);
  w.setWebChromeClient(new WebChromeClient(){
   public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){
    if(!(Main.this instanceof Home)||!("https://whuknow.invalid".equals(origin)||"https://whuknow.invalid/".equals(origin))||geo!=null||isFinishing()||isDestroyed()){
     cb.invoke(origin,false,false);return;
    }
    geo=cb;geoOrigin=origin;
    if(allowed()){resolveLocation(true);return;}
    try{requestPermissions(new String[]{android.Manifest.permission.ACCESS_COARSE_LOCATION,android.Manifest.permission.ACCESS_FINE_LOCATION},38);}
    catch(RuntimeException e){resolveLocation(false);}
   }
   public void onGeolocationPermissionsHidePrompt(){geo=null;}
  });""")
s=s.replace("onDestroy(){pool","onDestroy(){geo=null;pool")
s=s.replace('launchLuo(boolean planner)','launchLuo(String action)').replace('.putExtra("planner",planner)', '.putExtra("entry",action)')
s=s.replace('v.evaluateJavascript("planner()",null);}}',"""v.evaluateJavascript("planner()",null);}
    if(!(Main.this instanceof Home)){
     String entry=getIntent().getStringExtra("entry");
     getIntent().removeExtra("entry");
     if("profile".equals(entry))v.evaluateJavascript("window.openProfile()",null);
     else if("notice".equals(entry)||"quickSearch".equals(entry)||"planner".equals(entry)||"chat".equals(entry)||"openRights".equals(entry))
      v.evaluateJavascript("window.openShortcut('"+entry+"')",null);
    }
   }""")
assert 'getStringExtra("entry")' in s and 'putExtra("entry",action)' in s
s=s.replace('startActivity(new Intent(Main.this,Main.class).putExtra("entry",action));','startActivityForResult(new Intent(Main.this,Main.class).putExtra("entry",action),81);')
assert 'startActivityForResult' in s
s=s.replace('public final class Bridge{','''public final class Bridge{
  @JavascriptInterface public void openSchool(){
   if(!(Main.this instanceof Home))return;
   runOnUiThread(()->{
    if(!opening&&!failed&&!isFinishing()&&!isDestroyed()&&hasWindowFocus()){
     opening=true;startActivityForResult(new Intent(Main.this,School.class),82);
    }
   });
  }
  @JavascriptInterface public void sectionAction(String action){
   if(Main.this instanceof Home||action==null)return;
   final int result;
   switch(action){
    case "back": result=RESULT_CANCELED; break;
    case "contest": result=RESULT_OK; break;
    case "stars": result=RESULT_FIRST_USER; break;
    case "favs": result=RESULT_FIRST_USER+1; break;
    default: return;
   }
   runOnUiThread(()->{
    if(isFinishing()||isDestroyed())return;
    setResult(result);
    leavePage();
   });
  }
  @JavascriptInterface public void compass(int session){
   if(Main.this instanceof Home)runOnUiThread(()->((Home)Main.this).compass(session));
  }''')
s=s.replace('v.post(()->{if(!isDestroyed()&&!isFinishing())Updates.install(Main.this);});','v.post(()->{if(!isDestroyed()&&!isFinishing())Updates.install(Main.this);});if(Main.this instanceof Home)CourseAlarm.open((Home)Main.this,getIntent());')
s=s.replace('@JavascriptInterface public void remind(','''@JavascriptInterface public void remindCourse(String id,long due,long start){
   CourseAlarm.request(Main.this,id,due,start);
  }
  @JavascriptInterface public String takeSharedText(){return Main.this instanceof Home?((Home)Main.this).takeText():null;}
  @JavascriptInterface public String courseStatus(){return Main.this instanceof Home?CourseAlarm.report(Main.this):"{}";}
  @JavascriptInterface public void notificationSettings(){
   if(Main.this instanceof Home)runOnUiThread(()->{
    try{startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}catch(RuntimeException ignored){}
   });
  }
  @JavascriptInterface public void remind(''')
s=s.replace('if(at==0){Updates.set(Main.this,id,0,"");return;}','if(at==0){try{Updates.set(Main.this,id,0,"");}catch(RuntimeException ignored){}return;}')
assert 'takeSharedText()' in s and '.homeReady()' in s
assert 'CourseAlarm.open(' in s and 'remindCourse(' in s
write('src/Main.java',s)
# Home.java is maintained directly and included in the source archive.
write('res/drawable/gate.xml','''<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="72dp" android:height="72dp" android:viewportWidth="40" android:viewportHeight="40">
<path android:fillColor="#0C5047" android:pathData="M10,0 H30 Q40,0 40,10 V30 Q40,40 30,40 H10 Q0,40 0,30 V10 Q0,0 10,0"/>
<path android:strokeColor="#DEFF9F" android:strokeWidth="2.8" android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="M7,18 L20,8 L33,18 M10,18 L15,31 L20,21 L25,31 L30,18"/>
</vector>''')
print('Bundle OK',P('assets/home.html').stat().st_size,P('release/WHUHome.html').stat().st_size,hashlib.sha256(P('assets/index.html').read_bytes()).hexdigest())

