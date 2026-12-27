package cn.whuhome.preview;

/** Shared by the Android receiver and the offline JVM replay. */
public final class ReminderPolicy {
 static final long WEEK=7L*86400000;
 static boolean valid(String id,long due,long start){
  return id!=null && id.matches("[0-9]{1,18}") && due>0 && start>due && start-due<=3600000;
 }
 static String decide(String state,long due,long start,long now,boolean enabled){
  if(!"scheduled".equals(state))return "ignore";
  if(now>=start)return "expired";
  if(now<due)return "wait";
  return enabled?"post":"blocked";
 }
 static boolean same(long expected,long received){return expected>0&&expected==received;}
 static boolean canOpen(String state,long expected,long due,long start,long now){
  return "posted".equals(state)&&same(expected,due)&&now>=due&&now<start+86400000;
 }
 static boolean prune(long start,long now){return start<=0||now-start>=WEEK;}
 private ReminderPolicy(){}
}
