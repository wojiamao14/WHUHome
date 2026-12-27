package cn.whuhome.preview;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import org.json.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;

public final class Updates extends JobService {
 static final String FEED="https://wojiamao14.github.io/--whuknow/campus.json";
 static SharedPreferences db(Context c){return c.getSharedPreferences("campus_v3",MODE_PRIVATE);}
 static void channel(Context c){
  NotificationManager nm=c.getSystemService(NotificationManager.class);
  nm.createNotificationChannel(new NotificationChannel("dates","日程与截止提醒",NotificationManager.IMPORTANCE_HIGH));
 }
 static void install(Context c){
  try{channel(c);}catch(RuntimeException e){android.util.Log.w("WHUKnow","Notification channel unavailable",e);}
  try{
  JobScheduler jobs=c.getSystemService(JobScheduler.class);
  if(jobs==null||c.checkSelfPermission(android.Manifest.permission.ACCESS_NETWORK_STATE)!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
  if(jobs.getPendingJob(310)==null)jobs.schedule(new JobInfo.Builder(310,new ComponentName(c,Updates.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(3600000L).setPersisted(true).build());
  }catch(RuntimeException e){android.util.Log.w("WHUKnow","Periodic sync unavailable; using foreground refresh",e);}
 }
 volatile Thread worker;
 public boolean onStartJob(JobParameters params){
  worker=new Thread(()->{
   boolean retry=false;
   HttpsURLConnection c=null;
   try{
    c=(HttpsURLConnection)new URL(FEED).openConnection();
    c.setConnectTimeout(12000);c.setReadTimeout(18000);c.setInstanceFollowRedirects(false);
    String data=Main.read(c.getInputStream());
    if(new JSONArray(data).length()>0)db(this).edit().putString("feed",data).putLong("time",System.currentTimeMillis()).apply();
   }catch(Exception e){retry=true;}finally{if(c!=null)c.disconnect();}
   if(!Thread.currentThread().isInterrupted())jobFinished(params,retry);
  });worker.start();return true;
 }
 public boolean onStopJob(JobParameters p){if(worker!=null)worker.interrupt();return true;}
 static void set(Context c,String id,long at,String name){
  CourseAlarm.cancel(c,id);
  Intent i=new Intent(c,Alarm.class).setData(Uri.parse("whuhome-preview://reminder/"+id));
  PendingIntent pending=PendingIntent.getBroadcast(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  AlarmManager am=c.getSystemService(AlarmManager.class);am.cancel(pending);
  if(at<=0){db(c).edit().remove("a"+id).remove("n"+id).apply();return;}
  db(c).edit().putLong("a"+id,at).putString("n"+id,name).apply();
  am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pending);
 }
 public static final class Alarm extends BroadcastReceiver{
  public void onReceive(Context c,Intent i){
   SharedPreferences d=db(c);
   if(Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())){
    for(String k:d.getAll().keySet())if(k.startsWith("a")){
     String id=k.substring(1);long at=d.getLong(k,0);
     set(c,id,at>System.currentTimeMillis()?at:0,d.getString("n"+id,"日程"));
    }return;
   }
   if(i.getData()==null)return;
   String id=i.getData().getLastPathSegment(),name=d.getString("n"+id,"");
   if(name.isEmpty())return;
   Intent open=new Intent(c,Main.class).putExtra("planner",true).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
   PendingIntent p=PendingIntent.getActivity(c,1,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
   Notification n=new Notification.Builder(c,"dates").setSmallIcon(c.getApplicationInfo().icon).setContentTitle("珞知 · 日程提醒").setVisibility(Notification.VISIBILITY_SECRET).setContentText(name).setStyle(new Notification.BigTextStyle().bigText(name)).setAutoCancel(true).setContentIntent(p).build();
   try{c.getSystemService(NotificationManager.class).notify(id.hashCode(),n);}catch(SecurityException ignored){}
   set(c,id,0,"");
  }
 }
}
