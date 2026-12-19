package cn.whuhome.preview;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.text.TextUtils;

public final class Reader extends Activity {
 WebView page;
 TextView title,host,back,next,notice;
 ProgressBar loading;
 String address;
 boolean portal;
 static final int GREEN=0xff115740,NAVY=0xff002554;
 int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
 TextView text(String s,int size){
  TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(NAVY);
  t.setSingleLine(true);t.setEllipsize(TextUtils.TruncateAt.END);return t;
 }
 TextView action(LinearLayout l,String name,View.OnClickListener click,int width){
  TextView b=text(name,15);b.setTextColor(GREEN);b.setGravity(Gravity.CENTER);
  b.setTypeface(Typeface.DEFAULT_BOLD);b.setBackgroundResource(android.R.drawable.list_selector_background);
  b.setOnClickListener(click);b.setFocusable(true);
  l.addView(b,new LinearLayout.LayoutParams(dp(width),dp(52),width==0?1:0));return b;
 }
 static boolean valid(Uri u){return u!=null&&"https".equals(u.getScheme())&&u.getHost()!=null&&u.getUserInfo()==null;}
 void update(){
  String url=page.getUrl();
  if(url!=null&&valid(Uri.parse(url)))address=url;
  host.setText(Uri.parse(address).getHost());
  back.setEnabled(page.canGoBack());back.setAlpha(back.isEnabled()?1f:.35f);
  next.setEnabled(page.canGoForward());next.setAlpha(next.isEnabled()?1f:.35f);
 }
 void message(String s){notice.setText(s);notice.setVisibility(View.VISIBLE);}
 void external(String url){
  Uri u=Uri.parse(url);if(!valid(u))return;
  try{startActivity(new Intent(Intent.ACTION_VIEW,u).addCategory(Intent.CATEGORY_BROWSABLE));}
  catch(ActivityNotFoundException e){message("未找到可打开链接的应用");}
 }
 void options(View anchor){
  PopupMenu m=new PopupMenu(this,anchor);
  if(!portal)m.getMenu().add("复制链接").setOnMenuItemClickListener(i->{
   ((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("校园原文",address));
   Toast.makeText(this,"链接已复制",Toast.LENGTH_SHORT).show();return true;});
  m.getMenu().add("在外部浏览器打开").setOnMenuItemClickListener(i->{external(portal?getIntent().getDataString():address);return true;});
  m.show();
 }
 public void onCreate(Bundle state){
  super.onCreate(state);
  Uri u=getIntent().getData();if(!valid(u)){finish();return;}address=u.toString();portal="zhlj.whu.edu.cn".equalsIgnoreCase(u.getHost());
  LinearLayout root=row();root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(0xfff4f8f7);
  root.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();});
  setContentView(root);
  LinearLayout header=row();root.addView(header,-1,dp(58));
  action(header,"关闭",v->finish(),64);
  LinearLayout captions=row();captions.setOrientation(LinearLayout.VERTICAL);
  title=text(portal?"智慧珞珈":"正在加载原文…",16);title.setTypeface(Typeface.DEFAULT_BOLD);
  host=text(u.getHost(),12);host.setTextColor(GREEN);
  captions.addView(title,-1,-2);captions.addView(host,-1,-2);
  header.addView(captions,new LinearLayout.LayoutParams(0,-2,1));
  action(header,"更多",this::options,64);
  loading=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);root.addView(loading,-1,dp(3));
  notice=text("",14);notice.setSingleLine(false);notice.setPadding(dp(14),dp(8),dp(14),dp(8));notice.setVisibility(View.GONE);root.addView(notice,-1,-2);
  page=new WebView(this);root.addView(page,new LinearLayout.LayoutParams(-1,0,1));
  LinearLayout nav=row();root.addView(nav,-1,dp(52));
  back=action(nav,"‹ 后退",v->page.goBack(),0);
  next=action(nav,"前进 ›",v->page.goForward(),0);
  action(nav,"刷新",v->page.reload(),0);
  if(portal)action(nav,"门户首页",v->page.loadUrl(getIntent().getDataString()),0);
  action(nav,"回到通知",v->finish(),0);
  WebSettings s=page.getSettings();s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
  s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);
  s.setUseWideViewPort(true);s.setLoadWithOverviewMode(true);s.setBuiltInZoomControls(true);s.setDisplayZoomControls(false);
  CookieManager.getInstance().setAcceptThirdPartyCookies(page,false);
  page.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
    if(valid(req.getUrl()))return false;
    if(req.isForMainFrame())message("此链接需要其他应用支持，可从“更多”选择在外部浏览器打开。");
    return true;
   }
   public void onPageStarted(WebView v,String url,Bitmap icon){notice.setVisibility(View.GONE);title.setText(portal?"智慧珞珈":"正在加载原文…");update();if(valid(Uri.parse(url)))host.setText(Uri.parse(url).getHost());}
   public void onPageFinished(WebView v,String url){update();if(v.getTitle()!=null)title.setText(v.getTitle());}
   public void doUpdateVisitedHistory(WebView v,String url,boolean reload){update();}
   public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
    if(req.isForMainFrame())message("未能加载原文。请检查网络，或连接校园网后刷新。");
   }
  });
  page.setWebChromeClient(new WebChromeClient(){
   public void onReceivedTitle(WebView v,String t){title.setText(t);update();}
   public void onProgressChanged(WebView v,int n){loading.setProgress(n);loading.setVisibility(n==100?View.INVISIBLE:View.VISIBLE);}
  });
  page.setDownloadListener((url,agent,disposition,type,size)->{
   if(!valid(Uri.parse(url))){message("此附件无法在应用内打开。");return;}
   new AlertDialog.Builder(this).setTitle("打开附件").setMessage("是否使用外部应用处理此附件？").setPositiveButton("打开",(d,i)->external(url)).setNegativeButton("取消",null).show();
  });
  update();page.loadUrl(address);
 }
 public void onBackPressed(){if(page!=null&&page.canGoBack())page.goBack();else finish();}
 protected void onPause(){if(page!=null)page.onPause();super.onPause();}
 protected void onResume(){super.onResume();if(page!=null)page.onResume();}
 protected void onDestroy(){if(page!=null){((ViewGroup)page.getParent()).removeView(page);page.destroy();}super.onDestroy();}
}
