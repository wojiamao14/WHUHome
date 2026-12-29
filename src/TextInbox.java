package cn.whuhome.preview;

// One volatile hand-off, no files, history, clipboard reads or network access.
final class TextInbox {
 static final String ACTION="cn.whuhome.preview.PREVIEW_TEXT";
 private String pending;
 static String clean(CharSequence value){
  if(value==null||value.length()>6000)return null;
  String s=value.toString().replace("\r\n","\n").replace('\r','\n').trim();
  if(s.isEmpty()||s.length()>6000||s.indexOf(0)>=0)return null;
  return s;
 }
 synchronized boolean offer(CharSequence input){
  String text=clean(input);
  if(text==null||pending!=null)return false;
  pending=text;return true;
 }
 synchronized boolean waiting(){return pending!=null;}
 synchronized String take(){String text=pending;pending=null;return text;}
}
