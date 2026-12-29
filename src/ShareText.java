package cn.whuhome.preview;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

// Keep external extras, clip data, URI grants and task flags out of the WebView activity.
public final class ShareText extends Activity {
 @Override protected void onCreate(Bundle state){
  super.onCreate(state);
  try{
   Intent source=getIntent();
   if(state!=null||source==null||!Intent.ACTION_SEND.equals(source.getAction())
    ||!"text/plain".equals(source.getType()))return;
   CharSequence value=source.getCharSequenceExtra(Intent.EXTRA_TEXT);
   String text=TextInbox.clean(value);
   if(text==null){
    Toast.makeText(this,"请分享 1 至 6000 字的纯文本，长通知请分段。",Toast.LENGTH_LONG).show();
    return;
   }
   Intent target=new Intent(this,Home.class).setAction(TextInbox.ACTION)
    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_REORDER_TO_FRONT|Intent.FLAG_ACTIVITY_SINGLE_TOP)
    .putExtra(Intent.EXTRA_TEXT,text);
   startActivity(target);
  }catch(RuntimeException ignored){
   Toast.makeText(this,"未能接收分享，请在珞笺粘贴原文。",Toast.LENGTH_LONG).show();
  }finally{finish();}
 }
}
