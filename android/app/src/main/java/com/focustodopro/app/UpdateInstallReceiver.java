package com.focustodopro.app;
import android.app.*;
import android.content.*;
import android.content.pm.PackageInstaller;
import android.os.Build;

public class UpdateInstallReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context context,Intent intent){
  if(Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())){UpdateNotice.installed(context);return;}
  if(!"com.focustodopro.app.UPDATE_INSTALL_STATUS".equals(intent.getAction()))return;
  android.content.SharedPreferences pref=context.getSharedPreferences(UpdateNotice.PREF,0);
  int sid=intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1);
  if(sid<0||sid!=pref.getInt("session",-2))return;
  int status=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
  if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
   Intent confirm=intent.getParcelableExtra(Intent.EXTRA_INTENT);
   if(confirm==null){pref.edit().remove("installPending").remove("session").apply();UpdateNotice.post(context,UpdateNotice.ID,"Update needs attention","Installer confirmation unavailable. Retry from Focus Pro Personal Edition.",-1,false,null);return;}
   confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
   PendingIntent tap=PendingIntent.getActivity(context,sid,confirm,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
   UpdateNotice.post(context,UpdateNotice.ID,"Update ready to install","Tap to confirm in the Android installer.",-1,false,tap);
   MainActivity.openUpdateConfirmation(confirm);
  }else if(status==PackageInstaller.STATUS_SUCCESS){
   UpdateNotice.installed(context);
  }else{
   pref.edit().remove("installPending").remove("session").apply();
   UpdateNotice.post(context,UpdateNotice.ID,"Update not installed",status==PackageInstaller.STATUS_FAILURE_ABORTED?"Installation cancelled.":"Android could not install this update. Retry from Focus Pro Personal Edition.",-1,false,null);
  }
 }
}
