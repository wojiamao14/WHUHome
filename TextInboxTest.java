package cn.whuhome.preview;

public final class TextInboxTest {
 static void check(boolean ok){if(!ok)throw new AssertionError();}
 public static void main(String[] args){
  TextInbox inbox=new TextInbox();
  check(inbox.take()==null&&!inbox.offer(null)&&!inbox.offer(" \r\n"));
  String payload="引号 \" '\\ <script>不要执行</script>\nhttps://example.invalid";
  check(inbox.offer(" "+payload.replace("\n","\r\n")+" "));
  check(!inbox.offer("第二条")&&inbox.waiting());
  check(payload.equals(inbox.take())&&!inbox.waiting()&&inbox.take()==null);
  String full=new String(new char[6000]).replace((char)0,'字');
  check(!inbox.offer(full+"字")&&!inbox.offer("a\0b"));
  check(inbox.offer(full)&&full.equals(inbox.take()));
  System.out.println("Plain text validation, no overwrite, one-time handoff OK");
 }
}
