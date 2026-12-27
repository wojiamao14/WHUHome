package cn.whuhome.preview;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import org.json.JSONObject;

/** Only confirmed course occurrences. No course name, location or weather in storage. */
public final class CourseAlarm extends BroadcastReceiver {
 private static final String KEY="course.v1.";
 private static SharedPreferences store(Context c){return c.getSharedPreferences("course_checks",Context.MODE_PRIVATE);}
 static boolean enabled(Context c){
  try{
   NotificationManager m=c.getSystemService(NotificationManager.class);
   NotificationChannel ch=m.getNotificationChannel("dates");
   return m.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=0);
  }catch(RuntimeException e){return false;}
 }
 private static JSONObject read(Context c,String id){
  try{return new JSONObject(store(c).getString(KEY+id,"{}"));}catch(Exception e){return new JSONObject();}
 }
 private static void save(Context c,String id,JSONObject v,String state){
  try{
   v.put("state",state).put("changed",System.currentTimeMillis());
   store(c).edit().putString(KEY+id,v.toString()).apply();
  }catch(Exception ignored){}
 }
 static String report(Context c){
  JSONObject out=new JSONObject();
  try{
   out.put("enabled",enabled(c));
   long now=System.currentTimeMillis();
   for(String k:store(c).getAll().keySet())if(k.startsWith(KEY)){
    String id=k.substring(KEY.length());
    JSONObject v=read(c,id);
    if(ReminderPolicy.prune(v.optLong("start"),now))store(c).edit().remove(k).apply();
    else out.put(id,v);
   }
  }catch(Exception ignored){}
  return out.toString();
 }
 private static PendingIntent alarm(Context c,String id,long due){
  Intent i=new Intent(c,CourseAlarm.class).setData(Uri.parse("whuhome-preview://course/"+id+"/"+due));
  return PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static void cancel(Context c,String id){
  long due=read(c,id).optLong("due");
  if(due<=0)return;
  store(c).edit().remove(KEY+id).apply();
  try{c.getSystemService(AlarmManager.class).cancel(alarm(c,id,due));}catch(RuntimeException ignored){}
  try{c.getSystemService(NotificationManager.class).cancel(KEY+id,1);}catch(RuntimeException ignored){}
 }
 private static boolean schedule(Context c,String id,JSONObject v){
  try{
   long due=v.getLong("due");
   c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,due,alarm(c,id,due));
   save(c,id,v,"scheduled");return true;
  }catch(Exception e){save(c,id,v,"failed");return false;}
 }
 static void request(Main a,String id,long due,long start){
  if(!(a instanceof Home)||!ReminderPolicy.valid(id,due,start))return;
  a.runOnUiThread(()->{
   if(a.isFinishing()||a.isDestroyed())return;
   try{
    Updates.set(a,id,0,"");
    JSONObject v=new JSONObject().put("due",due).put("start",start);
    save(a,id,v,"pending");
    Runnable task=()->{
     if(a.isFinishing()||a.isDestroyed())return;
     JSONObject live=read(a,id);
     boolean ok=false;
     if(ReminderPolicy.same(live.optLong("due"),due)&&"pending".equals(live.optString("state"))){
      if(System.currentTimeMillis()>=due)save(a,id,live,"expired");
      else if(!enabled(a))save(a,id,live,"blocked");
      else ok=schedule(a,id,live);
     }
     result(a,id,due,ok);
    };
    Updates.channel(a);
    if(Build.VERSION.SDK_INT>=33&&a.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
     if(a.pending!=null){save(a,id,v,"blocked");result(a,id,due,false);return;}
     a.pending=task;
     try{a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},37);}
     catch(RuntimeException e){a.pending=null;task.run();}
    }else task.run();
   }catch(Exception e){result(a,id,due,false);}
  });
 }
 private static void result(Main a,String id,long due,boolean ok){
  if(a.w!=null&&!a.isDestroyed())a.w.evaluateJavascript("window.classReminderResult && window.classReminderResult('"+id+"',"+ok+","+due+")",null);
 }
 static void open(Home a,Intent intent){
  if(intent==null||a.w==null||a.failed||a.isDestroyed())return;
  String id=intent.getStringExtra("courseId");long due=intent.getLongExtra("due",0);
  if(id==null||!id.matches("[0-9]{1,18}"))return;
  intent.removeExtra("courseId");
  JSONObject v=read(a,id);
  if(!ReminderPolicy.canOpen(v.optString("state"),v.optLong("due"),due,v.optLong("start"),System.currentTimeMillis()))return;
  a.w.evaluateJavascript("window.openCourseAlert && window.openCourseAlert('"+id+"',"+due+")",null);
 }
 @Override public void onReceive(Context c,Intent i){
  long now=System.currentTimeMillis();
  if(Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())){
   for(String k:store(c).getAll().keySet())if(k.startsWith(KEY)){
    String id=k.substring(KEY.length());
    JSONObject v=read(c,id);
    if(ReminderPolicy.prune(v.optLong("start"),now)){store(c).edit().remove(k).apply();continue;}
    if(!"scheduled".equals(v.optString("state")))continue;
    try{v.put("restored",true);}catch(Exception ignored){}
    process(c,id,v,now);
   }
  }else if(i.getData()!=null&&i.getData().getPathSegments().size()==2){
   String id=i.getData().getPathSegments().get(0);
   JSONObject v=read(c,id);
   if(String.valueOf(v.optLong("due")).equals(i.getData().getLastPathSegment()))process(c,id,v,now);
  }
 }
 private static void process(Context c,String id,JSONObject v,long now){
  long due=v.optLong("due"),start=v.optLong("start");
  if(!ReminderPolicy.valid(id,due,start))return;
  String action=ReminderPolicy.decide(v.optString("state"),due,start,now,enabled(c));
  if("ignore".equals(action))return;
  if("wait".equals(action)){schedule(c,id,v);return;}
  if(!"post".equals(action)){save(c,id,v,action);return;}
  try{
   Intent open=new Intent(c,Home.class).setData(Uri.parse("whuhome-preview://open-course/"+id+"/"+due))
    .putExtra("courseId",id).putExtra("due",due)
    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
   PendingIntent p=PendingIntent.getActivity(c,0,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
   Notification n=new Notification.Builder(c,"dates").setSmallIcon(c.getApplicationInfo().icon)
    .setContentTitle("珞序课前提醒").setContentText("有一节课即将开始，点此查看教室和路线")
    .setVisibility(Notification.VISIBILITY_SECRET).setTimeoutAfter(start-now)
    .setAutoCancel(true).setContentIntent(p).build();
   c.getSystemService(NotificationManager.class).notify(KEY+id,1,n);
   save(c,id,v,"posted");
  }catch(SecurityException e){save(c,id,v,"blocked");}
  catch(RuntimeException e){save(c,id,v,"failed");}
 }
}
