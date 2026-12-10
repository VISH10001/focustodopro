package com.focustodopro.app;
import android.app.job.*;
import android.content.*;
import android.content.pm.PackageInfo;
import java.net.*;
import java.io.*;
import org.json.JSONObject;

public class UpdateCheckJob extends JobService {
 private static final int JOB=48724;
 private volatile Thread worker;
 static void schedule(Context c){
  try{
   JobScheduler scheduler=c.getSystemService(JobScheduler.class);
   if(scheduler.getPendingJob(JOB)!=null)return;
   scheduler.schedule(new JobInfo.Builder(JOB,new ComponentName(c,UpdateCheckJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(6*60*60*1000L).setPersisted(true).build());
  }catch(Exception e){android.util.Log.w("FocusUpdate","Background check scheduling unavailable",e);}
 }
 @Override public boolean onStartJob(JobParameters params){
  worker=new Thread(()->{
   HttpURLConnection conn=null;
   try{
    conn=(HttpURLConnection)new URL("https://focustodopro.vercel.app/updates/update.json").openConnection();
    conn.setConnectTimeout(10000);conn.setReadTimeout(10000);conn.setInstanceFollowRedirects(false);conn.setUseCaches(false);
    if(conn.getResponseCode()!=200)return;
    ByteArrayOutputStream buf=new ByteArrayOutputStream();
    try(InputStream in=conn.getInputStream()){byte[] b=new byte[2048];int n;while((n=in.read(b))!=-1){if(Thread.currentThread().isInterrupted()||buf.size()+n>65536)return;buf.write(b,0,n);}}
    JSONObject u=new JSONObject(buf.toString("UTF-8"));
    double versionCode=u.getDouble("versionCode");String version=u.getString("versionName"),hash=u.getString("sha256");
    URI url=new URI(u.getString("apkUrl"));String host=url.getHost();
    PackageInfo info=getPackageManager().getPackageInfo(getPackageName(),0);
    if(versionCode>info.versionCode&&versionCode<=Integer.MAX_VALUE&&versionCode==Math.floor(versionCode)&&!version.trim().isEmpty()&&hash.matches("(?i)[a-f0-9]{64}")&&"https".equals(url.getScheme())&&url.getUserInfo()==null&&("focustodopro.vercel.app".equals(host)||"github.com".equals(host))&&!Thread.currentThread().isInterrupted())UpdateNotice.available(this,(int)versionCode,version);
   }catch(Exception e){android.util.Log.w("FocusUpdate","Background update check failed",e);}
   finally{if(conn!=null)conn.disconnect();if(!Thread.currentThread().isInterrupted())jobFinished(params,false);}
  },"focus-update-check");
  worker.start();return true;
 }
 @Override public boolean onStopJob(JobParameters p){Thread t=worker;if(t!=null)t.interrupt();return true;}
}
