package cn.whuhome.preview;
public final class Home extends Main {
 protected void onResume(){
  super.onResume();
  if(w!=null&&!failed)w.post(()->{if(!isFinishing()&&!isDestroyed())w.evaluateJavascript("window.onWaking && window.onWaking()",null);});
 }
}