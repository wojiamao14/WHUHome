package cn.whuhome.preview;

import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;
import android.view.Surface;

public final class Home extends Main implements SensorEventListener {
 private final TextInbox textInbox=new TextInbox();
 private boolean ready;
 private SensorManager sensors;
 @Override public void onCreate(android.os.Bundle state){
  super.onCreate(state);
  acceptText(getIntent());
 }
 private boolean acceptText(android.content.Intent intent){
  if(intent==null||!TextInbox.ACTION.equals(intent.getAction()))return false;
  setIntent(new android.content.Intent(this,Home.class));
  try{
   String text=intent.getStringExtra(android.content.Intent.EXTRA_TEXT);
   intent.removeExtra(android.content.Intent.EXTRA_TEXT);
   if(!textInbox.offer(text)){
    android.widget.Toast.makeText(this,"请先处理上一条分享，或检查文本长度。",android.widget.Toast.LENGTH_SHORT).show();
   }else notifyText();
  }catch(RuntimeException ignored){}
  return true;
 }
 String takeText(){return textInbox.take();}
 void homeReady(){ready=true;notifyText();}
 private void notifyText(){
  if(ready&&foreground&&textInbox.waiting()&&w!=null&&!failed&&!isDestroyed()&&!isFinishing())
   w.evaluateJavascript("window.receiveJianShare && window.receiveJianShare()",null);
 }
 private int token;
 private boolean foreground, listening, haveGravity, haveMagnet;
 private long lastSent;
 private float declination;
 private final float[] matrix=new float[9], display=new float[9], angles=new float[3];
 private final float[] gravity=new float[3], magnetic=new float[3];

 void compass(int session){
  if(isFinishing()||isDestroyed()||failed)return;
  stopSensors();
  token=session;
  if(token>0&&foreground)startSensors();
 }
 private boolean register(int type){
  Sensor sensor=sensors.getDefaultSensor(type);
  return sensor!=null&&sensors.registerListener(this,sensor,SensorManager.SENSOR_DELAY_UI);
 }
 private void startSensors(){
  if(listening||token<=0)return;
  sensors=(SensorManager)getSystemService(SENSOR_SERVICE);
  // The map is local to WHU. Correct magnetic north without requesting another fix.
  declination=new GeomagneticField(30.54f,114.36f,40f,System.currentTimeMillis()).getDeclination();
  try{
   listening=sensors!=null&&(register(Sensor.TYPE_ROTATION_VECTOR)
    ||register(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR)
    ||(register(Sensor.TYPE_ACCELEROMETER)&&register(Sensor.TYPE_MAGNETIC_FIELD)));
  }catch(RuntimeException ignored){listening=false;}
  if(!listening){stopSensors();sendHeading("null");}
 }
 private void stopSensors(){
  if(sensors!=null)sensors.unregisterListener(this);
  haveGravity=haveMagnet=listening=false;
  lastSent=0;
 }
 private void sendHeading(String value){
  if(w!=null&&foreground&&!failed&&!isFinishing()&&!isDestroyed())
   w.evaluateJavascript("window.campusBearing && window.campusBearing("+token+","+value+")",null);
 }
 public void onAccuracyChanged(Sensor sensor,int accuracy){}
 public void onSensorChanged(SensorEvent e){
  if(!foreground||!listening||token<=0)return;
  int type=e.sensor.getType();
  if(type==Sensor.TYPE_ACCELEROMETER||type==Sensor.TYPE_MAGNETIC_FIELD){
   if(type==Sensor.TYPE_ACCELEROMETER){System.arraycopy(e.values,0,gravity,0,3);haveGravity=true;}
   else{System.arraycopy(e.values,0,magnetic,0,3);haveMagnet=e.accuracy!=SensorManager.SENSOR_STATUS_UNRELIABLE;}
   if(!haveGravity||!haveMagnet||!SensorManager.getRotationMatrix(matrix,null,gravity,magnetic))return;
  }else{
   if(e.accuracy==SensorManager.SENSOR_STATUS_UNRELIABLE||e.values.length>4&&e.values[4]>Math.PI/4)return;
   SensorManager.getRotationMatrixFromVector(matrix,e.values);
  }
  long now=SystemClock.elapsedRealtime();
  if(now-lastSent<55)return;
  lastSent=now;
  int x=SensorManager.AXIS_X,y=SensorManager.AXIS_Y;
  switch(getWindowManager().getDefaultDisplay().getRotation()){
   case Surface.ROTATION_90:x=SensorManager.AXIS_Y;y=SensorManager.AXIS_MINUS_X;break;
   case Surface.ROTATION_180:x=SensorManager.AXIS_MINUS_X;y=SensorManager.AXIS_MINUS_Y;break;
   case Surface.ROTATION_270:x=SensorManager.AXIS_MINUS_Y;y=SensorManager.AXIS_X;break;
  }
  if(!SensorManager.remapCoordinateSystem(matrix,x,y,display))return;
  if(Math.hypot(display[1],display[4])<0.18){sendHeading("null");return;}
  SensorManager.getOrientation(display,angles);
  double degrees=(Math.toDegrees(angles[0])+declination+360)%360;
  if(Double.isFinite(degrees))sendHeading(Double.toString(degrees));
 }
 @Override protected void onActivityResult(int code,int result,android.content.Intent data){
  super.onActivityResult(code,result,data);
  if(code==82&&w!=null&&!failed&&!isFinishing()&&!isDestroyed()){
   String rows=result==RESULT_OK&&data!=null?data.getStringExtra("courses"):null;
   String payload=rows==null?"null":org.json.JSONObject.quote(rows);
   w.evaluateJavascript("window.receiveCourses && window.receiveCourses("+payload+")",null);
   return;
  }
  if(code==81 && w!=null && !failed && !isFinishing() && !isDestroyed()){
   String action=result==RESULT_OK?"contest":result==RESULT_FIRST_USER?"stars":result==RESULT_FIRST_USER+1?"favs":"back";
   w.evaluateJavascript("window.readerAction('"+action+"')",null);
  }
 }
 @Override protected void onNewIntent(android.content.Intent intent){
  super.onNewIntent(intent);
  if(!acceptText(intent))CourseAlarm.open(this,intent);
 }
 protected void onResume(){
  super.onResume();
  foreground=true;
  notifyText();
  startSensors();
  if(w!=null&&!failed)w.post(()->{if(!isFinishing()&&!isDestroyed())w.evaluateJavascript("window.onWaking && window.onWaking()",null);});
 }
 protected void onPause(){foreground=false;stopSensors();super.onPause();}
 protected void onDestroy(){stopSensors();super.onDestroy();}
}