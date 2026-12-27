package cn.whuhome.preview;
public final class ReminderPolicyTest {
 static void check(boolean result){if(!result)throw new AssertionError();}
 public static void main(String[] args){
  long due=1800000000000L,start=due+600000;
  check(ReminderPolicy.valid("12345678901234567",due,start));
  check(!ReminderPolicy.valid("trial",due,start));
  check(!ReminderPolicy.valid("1",start,due));
  check(!ReminderPolicy.valid("1",due,start+3600000));
  for(boolean permission:new boolean[]{true,false}){
   check("wait".equals(ReminderPolicy.decide("scheduled",due,start,due-1,permission)));
   check("expired".equals(ReminderPolicy.decide("scheduled",due,start,start,permission)));
   check("expired".equals(ReminderPolicy.decide("scheduled",due,start,start+86400000,permission)));
   for(String state:new String[]{"pending","posted","blocked","expired","failed",""})
    check("ignore".equals(ReminderPolicy.decide(state,due,start,due,permission)));
  }
  for(long t:new long[]{due,due+30000,start-1}){
   check("post".equals(ReminderPolicy.decide("scheduled",due,start,t,true)));
   check("blocked".equals(ReminderPolicy.decide("scheduled",due,start,t,false)));
  }
  check(!ReminderPolicy.canOpen("posted",due,due+1,start,due+2));
  check(!ReminderPolicy.canOpen("scheduled",due,due,start,due+1));
  check(ReminderPolicy.canOpen("posted",due,due,start,due+1));
  check(!ReminderPolicy.canOpen("posted",due,due,start,start+86400000));
  check(!ReminderPolicy.prune(start,start+604799999));
  check(ReminderPolicy.prune(start,start+604800000));
  System.out.println("Reminder policy: restore, delay, suppression, permissions, stale taps and retention passed.");
 }
}
