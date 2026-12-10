package com.focustodopro.app;
import android.app.*;
import android.content.*;
import android.content.pm.PackageInstaller;
import android.os.Build;
import androidx.core.app.NotificationCompat;

final class UpdateNotice {
 static final int ID=48722, AVAILABLE=48723;
 static final String CHANNEL="focus_updates_v1";
 static final String PREF="focus_update_notifications";
 static void init(Context c){
  if(Build.VERSION.SDK_INT>=26)c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL,"App updates",NotificationManager.IMPORTANCE_DEFAULT));
 }
 static PendingIntent open(Context c){
  return PendingIntent.getActivity(c,48722,new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
 }
 static void post(Context c,int id,String title,String body,int percent,boolean ongoing,PendingIntent target){
  try{
   init(c);
   NotificationCompat.Builder b=new NotificationCompat.Builder(c,CHANNEL).setSmallIcon(android.R.drawable.stat_sys_download).setContentTitle(title).setContentText(body).setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setContentIntent(target==null?open(c):target).setOnlyAlertOnce(true).setOngoing(ongoing).setAutoCancel(!ongoing).setPriority(NotificationCompat.PRIORITY_DEFAULT);
   if(percent>=0)b.setProgress(100,Math.min(100,percent),false);
   if(percent==-2)b.setProgress(100,0,true);
   if(target!=null)b.addAction(android.R.drawable.ic_menu_save,"Confirm installation",target);
   c.getSystemService(NotificationManager.class).notify(id,b.build());
  }catch(Exception e){android.util.Log.w("FocusUpdate","Notification unavailable",e);}
 }
 static synchronized void available(Context c,int code,String version){
  if(c.getSharedPreferences(PREF,0).getInt("notified",0)>=code)return;
  post(c,AVAILABLE,"Focus Pro Personal Edition update available","Version "+version+" is ready. Open Focus Pro Personal Edition to update.",-1,false,null);
  if(androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled())c.getSharedPreferences(PREF,0).edit().putInt("notified",code).apply();
 }
 static void begin(Context c){c.getSystemService(NotificationManager.class).cancel(AVAILABLE);post(c,ID,"Downloading Focus Pro Personal Edition update","Connecting…",-2,true,null);}
 static void download(Context c,long bytes,long total){
  int p=total>0?(int)Math.min(100,bytes*100/total):-2;
  String detail=String.format(java.util.Locale.US,"%.1f MB",bytes/1048576.0)+(total>0?String.format(java.util.Locale.US," / %.1f MB · %d%%",total/1048576.0,p):" downloaded");
  post(c,ID,"Downloading Focus Pro Personal Edition update",detail,p,true,null);
 }
 static void installed(Context c){
  android.content.SharedPreferences pref=c.getSharedPreferences(PREF,0);
  if(!pref.getBoolean("installPending",false))return;
  try{
   android.content.pm.PackageInfo info=c.getPackageManager().getPackageInfo(c.getPackageName(),0);
   if(info.versionCode<=pref.getInt("previousCode",Integer.MAX_VALUE))return;
   pref.edit().remove("installPending").remove("session").apply();
   post(c,ID,"Focus Pro Personal Edition updated successfully","Version "+info.versionName+" installed.",-1,false,null);
  }catch(Exception ignored){}
 }
}
