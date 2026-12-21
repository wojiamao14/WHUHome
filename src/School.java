package cn.whuhome.preview;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;

// Separate WebView with no Campus bridge. Only the table result goes back to Home.
public final class School extends Activity {
 private WebView web;
 private TextView status;
 private boolean active,done;
 private String scan,previous="";
 private static boolean campus(Uri u){
  String host=u.getHost();
  return "https".equals(u.getScheme()) && host!=null && (host.equals("whu.edu.cn")||host.endsWith(".whu.edu.cn"))
   && u.getUserInfo()==null && (u.getPort()==-1||u.getPort()==443);
 }
 private static boolean schedule(String url){
  if(url==null)return false;
  Uri u=Uri.parse(url);String h=u.getHost();
  return campus(u)&&("jwgl.whu.edu.cn".equals(h)||"zhlj.whu.edu.cn".equals(h)||"bkjw.whu.edu.cn".equals(h));
 }
 private final Runnable check=new Runnable(){
  public void run(){
   if(!active||done)return;
   String url=web.getUrl();
   if(schedule(url))web.evaluateJavascript(scan,value->{
    if(!active||done||!url.equals(web.getUrl()))return;
    if(value==null||!value.startsWith("[{")||value.length()>120000){previous="";return;}
    if(!previous.equals(value)){previous=value;return;}
    done=true;
    setResult(RESULT_OK,new Intent().putExtra("courses",value));
    finish();
   });
   web.postDelayed(this,1800);
  }
 };
 public void onCreate(Bundle state){
  super.onCreate(state);
  try{
   String js=Main.read(getAssets().open("schedule-table.js"));
   scan="(function(){if(!['https://jwgl.whu.edu.cn','https://zhlj.whu.edu.cn','https://bkjw.whu.edu.cn'].includes(location.origin)||document.querySelector('input[type=password]'))return null;\n"+js+"\nreturn whuTables(document)})()";
  }catch(Exception e){finish();return;}
  LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
  box.setOnApplyWindowInsetsListener((v,in)->{v.setPadding(in.getSystemWindowInsetLeft(),in.getSystemWindowInsetTop(),in.getSystemWindowInsetRight(),in.getSystemWindowInsetBottom());return in.consumeSystemWindowInsets();});
  LinearLayout bar=new LinearLayout(this);
  Button cancel=new Button(this);cancel.setText("取消");cancel.setOnClickListener(v->finish());bar.addView(cancel);
  status=new TextView(this);status.setTextColor(Color.rgb(14,80,64));bar.addView(status,new LinearLayout.LayoutParams(0,-2,1));
  Button portal=new Button(this);portal.setText("门户");portal.setOnClickListener(v->web.loadUrl("https://zhlj.whu.edu.cn/"));bar.addView(portal);
  box.addView(bar);
  web=new WebView(this);box.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(box);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setBuiltInZoomControls(true);s.setDisplayZoomControls(false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
    if(!req.isForMainFrame())return false;
    if(campus(req.getUrl()))return false;
    Toast.makeText(School.this,"仅支持武大 HTTPS 页面",Toast.LENGTH_SHORT).show();return true;
   }
   public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
    previous="";Uri u=Uri.parse(url);
    if(!campus(u)){v.stopLoading();finish();return;}
    status.setText(u.getHost()+"\n打开个人课表后自动识别");
   }
  });
  web.loadUrl("https://zhlj.whu.edu.cn/");
 }
 protected void onResume(){super.onResume();active=true;if(web!=null)web.post(check);}
 protected void onPause(){active=false;if(web!=null)web.removeCallbacks(check);super.onPause();}
 public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else finish();}
 protected void onDestroy(){active=false;if(web!=null){web.removeCallbacks(check);((ViewGroup)web.getParent()).removeView(web);web.destroy();}super.onDestroy();}
}
