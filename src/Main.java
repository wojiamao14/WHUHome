package cn.whuhome.preview;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.net.URL;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
public class Main extends Activity {
 WebView w;
 private GeolocationPermissions.Callback geo;
 private String geoOrigin;
 private boolean allowed(){
  return checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)==0||checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==0;
 }
 private void resolveLocation(boolean ok){
  GeolocationPermissions.Callback cb=geo;
  geo=null;
  if(cb!=null)cb.invoke(geoOrigin,ok,false);
 }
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
 }
 Runnable pending;
 public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
  super.onRequestPermissionsResult(code,permissions,results);
  if(code==38){resolveLocation(allowed());return;}
  if(code==37&&pending!=null){pending.run();pending=null;}
 }
 protected void onNewIntent(Intent i){super.onNewIntent(i);if(!(this instanceof Home)&&i.getBooleanExtra("planner",false)){if(failed){setIntent(i);recreate();}else if(w!=null)w.evaluateJavascript("window.planner && planner()",null);}}
 ExecutorService pool=Executors.newFixedThreadPool(4);
 static String read(InputStream stream) throws IOException{
  try(InputStream in=stream; ByteArrayOutputStream out=new ByteArrayOutputStream()){
   byte[] buf=new byte[8192];int n;
   while((n=in.read(buf))!=-1){if(out.size()+n>4194304)throw new IOException("数据超过 4 MB");out.write(buf,0,n);}
   return out.toString("UTF-8");
  }
 }
 public void onCreate(Bundle b){
  super.onCreate(b);
  try{initPage();}catch(RuntimeException e){showFailure();}
 }
 private void initPage(){
  w=new WebView(this);setContentView(w);
  w.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();});
  WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  w.setWebViewClient(new WebViewClient(){
   public void onPageFinished(WebView v,String url){
    if(isFinishing()||isDestroyed()||failed)return;
    v.evaluateJavascript(Main.this instanceof Home?"window.whuHomeReady===true":"typeof window.goBack==='function'",ok->{if(!"true".equals(ok))showFailure();else if(Main.this instanceof Home)((Home)Main.this).homeReady();});
    v.post(()->{if(!isDestroyed()&&!isFinishing())Updates.install(Main.this);});if(Main.this instanceof Home)CourseAlarm.open((Home)Main.this,getIntent());if(!(Main.this instanceof Home)&&getIntent().getBooleanExtra("planner",false)){getIntent().removeExtra("planner");v.evaluateJavascript("planner()",null);}
    if(!(Main.this instanceof Home)){
     String entry=getIntent().getStringExtra("entry");
     getIntent().removeExtra("entry");
     if("profile".equals(entry))v.evaluateJavascript("window.openProfile()",null);
     else if("notice".equals(entry)||"quickSearch".equals(entry)||"planner".equals(entry)||"chat".equals(entry)||"openRights".equals(entry))
      v.evaluateJavascript("window.openShortcut('"+entry+"')",null);
    }
   }
   public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req){
    Uri u=req.getUrl();if(req.isForMainFrame()&&"https".equals(u.getScheme()))try{startActivity(new Intent(Main.this,Reader.class).setData(u));}catch(Exception ignored){}return true;
   }
  });
  w.getSettings().setGeolocationEnabled(this instanceof Home);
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
  });w.addJavascriptInterface(new Bridge(),"Campus");
  try{w.loadDataWithBaseURL("https://whuknow.invalid/",read(getAssets().open(this instanceof Home?"home.html":"index.html")),"text/html","UTF-8",null);}catch(Exception e){throw new RuntimeException(e);}
 }
 public final class Bridge{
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
  }
  @JavascriptInterface public void launchLuo(String action){
   if(!(Main.this instanceof Home))return;
   runOnUiThread(()->{if(!failed&&!opening&&!isFinishing()&&!isDestroyed()&&hasWindowFocus()){opening=true;startActivityForResult(new Intent(Main.this,Main.class).putExtra("entry",action),81);}});
  }
  @JavascriptInterface public String cache(){return Updates.db(Main.this).getString("feed","[]");}
  @JavascriptInterface public String syncTime(){return Long.toString(Updates.db(Main.this).getLong("time",0));}
  @JavascriptInterface public void remindCourse(String id,long due,long start){
   CourseAlarm.request(Main.this,id,due,start);
  }
  @JavascriptInterface public String takeSharedText(){return Main.this instanceof Home?((Home)Main.this).takeText():null;}
  @JavascriptInterface public String courseStatus(){return Main.this instanceof Home?CourseAlarm.report(Main.this):"{}";}
  @JavascriptInterface public void notificationSettings(){
   if(Main.this instanceof Home)runOnUiThread(()->{
    try{startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}catch(RuntimeException ignored){}
   });
  }
  @JavascriptInterface public void remind(String id,long at,String title){
   if(!id.matches("[0-9]{1,18}")||title.length()>240)return;
   runOnUiThread(()->{
    if(at==0){try{Updates.set(Main.this,id,0,"");}catch(RuntimeException ignored){}return;}
    Runnable task=()->{
     if(isDestroyed()||isFinishing())return;
     boolean ok=false;
     try{
      Updates.channel(Main.this);
      android.app.NotificationManager n=getSystemService(android.app.NotificationManager.class);
      android.app.NotificationChannel channel=n==null?null:n.getNotificationChannel("dates");
      if(channel!=null&&channel.getImportance()!=0&&n.areNotificationsEnabled()){
       Updates.set(Main.this,id,at,title);ok=true;
      }
     }catch(RuntimeException e){android.util.Log.w("WHUKnow","Could not schedule reminder",e);}
     w.evaluateJavascript("reminderResult('"+id+"',"+ok+")",null);
    };
    if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
      pending=task;requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},37);
    }else task.run();
   });
  }
  @JavascriptInterface public void calendar(String title,long begin,long end){
   runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_INSERT).setData(android.provider.CalendarContract.Events.CONTENT_URI).putExtra("title",title).putExtra("beginTime",begin).putExtra("endTime",end));}
    catch(Exception e){android.widget.Toast.makeText(Main.this,"请先安装日历应用",0).show();}});
  }

  @JavascriptInterface public void request(int id,String endpoint,String body,String key){
   pool.execute(()->{
    HttpsURLConnection c=null;String data="",err="";
    try{
     URL url=new URL(endpoint);
     if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||url.getHost().isEmpty())throw new IOException();
     c=(HttpsURLConnection)url.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(body.isEmpty()?16000:55000);c.setUseCaches(false);
     if(!body.isEmpty()){
      c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
      if(!key.isEmpty())c.setRequestProperty("Authorization","Bearer "+key);
      try(OutputStream out=c.getOutputStream()){out.write(body.getBytes("UTF-8"));}
     }
     int code=c.getResponseCode();
     if(code==200)data=read(c.getInputStream());else err="HTTP "+code;
    }catch(Exception e){err="连接失败，请检查网络和接口地址";}finally{if(c!=null)c.disconnect();}
    String call="window.receive("+id+","+JSONObject.quote(data)+","+JSONObject.quote(err)+")";
    runOnUiThread(()->{if(!isDestroyed())w.evaluateJavascript(call,null);});
   });
  }
 }
 public void onBackPressed(){if(w==null||failed){leavePage();return;}
  if(backPending||isFinishing())return;
  backPending=true;
  w.evaluateJavascript("window.goBack?goBack():false",v->{
   backPending=false;
   if(!isDestroyed()&&!isFinishing()&&!"true".equals(v))leavePage();
  });}
 protected void onDestroy(){geo=null;pool.shutdownNow();if(w!=null)w.destroy();super.onDestroy();}
}
