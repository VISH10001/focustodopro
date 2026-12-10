package com.focustodopro.app;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.widget.RemoteViews;
import org.json.JSONObject;
import com.getcapacitor.JSObject;

public class FocusTimerService extends Service {
    static final String CHANNEL="focus_timer_v1";
    static final int ID=48721;
    static volatile FocusTimerService instance;
    static volatile JSObject pending;
    static volatile FocusTimerPlugin plugin;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private String session="",title="",project="",mode="countdown",status="idle",phase="running",task="";
    private int duration=1,base=0,estimate=1,elapsed=0,color=Color.BLUE;
    private long anchor=0;
    private boolean started=false, finished=false;
    private final Runnable tick=new Runnable(){public void run(){if(!started)return;refresh();handler.postDelayed(this,1000);}};
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){super.onCreate();instance=this;
        if(Build.VERSION.SDK_INT>=26){NotificationChannel c=new NotificationChannel(CHANNEL,"Focus timer",NotificationManager.IMPORTANCE_LOW);c.setDescription("Active focus sessions and timer controls");c.setShowBadge(false);c.setSound(null,null);getSystemService(NotificationManager.class).createNotificationChannel(c);}
    }
    private int nowElapsed(){int e=elapsed;if("running".equals(status)||"break".equals(status))e+=(int)Math.max(0,(SystemClock.elapsedRealtime()-anchor)/1000L);return "countdown".equals(mode)?Math.min(duration,e):e;}
    @Override public int onStartCommand(Intent i,int flags,int startId){
        if(i==null){stopSelf();return START_NOT_STICKY;}
        String a=i.getAction();
        if("stop".equals(a)){pending=null;stopNow();return START_NOT_STICKY;}
        if("sync".equals(a)){
            try{
                JSONObject j=new JSONObject(i.getStringExtra("state"));
                String next=j.optString("session");
                if(pending!=null&&next.equals(pending.optString("session")))return START_NOT_STICKY;
                if(!session.equals(next)){pending=null;finished=false;}
                session=next;title=j.optString("title","Focus Session");project=j.optString("project","Free Focus");task=j.optString("task");mode=j.optString("mode","countdown");status=j.optString("status");phase=j.optString("phase","running");
                duration=Math.max(1,j.optInt("duration",1));base=Math.max(0,j.optInt("base"));estimate=Math.max(1,j.optInt("estimate",duration));elapsed=Math.max(0,j.optInt("elapsed"));try{color=Color.parseColor(j.optString("color","#3b82f6"));}catch(Exception ex){color=Color.BLUE;}
                anchor=SystemClock.elapsedRealtime();finished=false;
                if(!started){startForeground(ID,notification());started=true;handler.post(tick);}else refresh();
            }catch(Exception ex){android.util.Log.e("FocusTimer","Unable to display timer",ex);stopNow();}
            return START_NOT_STICKY;
        }
        if(!started||!session.equals(i.getStringExtra("session")))return START_NOT_STICKY;
        int e=nowElapsed();
        if("pause".equals(a)&&("running".equals(status)||"break".equals(status))){elapsed=e;status="paused";publish("pause",e);refresh();}
        else if("resume".equals(a)&&"paused".equals(status)&&!finished){elapsed=e;anchor=SystemClock.elapsedRealtime();status=phase;publish("resume",e);refresh();}
        else if("complete".equals(a)&&"paused".equals(status)){elapsed=e;publish("complete",e);stopNow();}
        return START_NOT_STICKY;
    }
    private void publish(String action,int e){
        JSObject o=new JSObject();o.put("id",java.util.UUID.randomUUID().toString());o.put("session",session);o.put("task",task);o.put("action",action);o.put("elapsed",e);o.put("phase",phase);o.put("at",System.currentTimeMillis());pending=o;
        FocusTimerPlugin p=plugin;if(p!=null)p.emit(o);
    }
    private void refresh(){if(!started)return;
        if(!finished&&"countdown".equals(mode)&&nowElapsed()>=duration&&!"paused".equals(status)){elapsed=duration;status="paused";finished=true;publish("elapsed",duration);}
        getSystemService(NotificationManager.class).notify(ID,notification());
    }
    private PendingIntent action(String a,int code){
        Intent i=new Intent(this,FocusTimerService.class).setAction(a).putExtra("session",session);
        i.setData(android.net.Uri.parse("focustimer://"+session+"/"+a));
        return PendingIntent.getService(this,code,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private RemoteViews views(int e){
        RemoteViews v=new RemoteViews(getPackageName(),R.layout.focus_timer_notification);
        int n="countdown".equals(mode)?Math.max(0,duration-e):e;
        String t=String.format(java.util.Locale.US,"%02d:%02d",n/60,n%60);
        v.setTextViewText(R.id.focus_title,title);
        v.setTextViewText(R.id.focus_time,t);
        v.setTextViewText(R.id.focus_project,project+" · "+(finished?"Finished":"paused".equals(status)?"Paused":"break".equals(phase)?"Break":"Focusing"));
        int progress="break".equals(phase)?e:base+e,max="break".equals(phase)?duration:estimate;
        Bitmap b=Bitmap.createBitmap(480,12,Bitmap.Config.ARGB_8888);
        Canvas c=new Canvas(b);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0x556f7887);c.drawRoundRect(0,0,480,12,6,6,p);
        p.setColor(color);float width=480f*Math.min(1f,Math.max(0f,(float)progress/Math.max(1,max)));
        if(width>0)c.drawRoundRect(0,0,width,12,6,6,p);
        v.setImageViewBitmap(R.id.focus_progress,b);v.setTextColor(R.id.focus_time,Color.rgb(229,57,53));
        return v;
    }
    private Notification notification(){
        int e=nowElapsed();
        Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap=PendingIntent.getActivity(this,48721,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(title).setContentText(project).setColor(color).setContentIntent(tap).setOnlyAlertOnce(true).setOngoing(true).setShowWhen(false).setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(Notification.CATEGORY_STOPWATCH).setCustomContentView(views(e)).setCustomBigContentView(views(e)).setStyle(new Notification.DecoratedCustomViewStyle());
        if(Build.VERSION.SDK_INT>=31)b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        if(!finished)b.addAction(new Notification.Action.Builder("paused".equals(status)?android.R.drawable.ic_media_play:android.R.drawable.ic_media_pause,"paused".equals(status)?"Resume":"Pause",action("paused".equals(status)?"resume":"pause",1)).build());
        if("paused".equals(status)) b.addAction(new Notification.Action.Builder(android.R.drawable.checkbox_on_background,task.isEmpty()||"break".equals(phase)?"Stop":"Complete",action("complete",2)).build());
        return b.build();
    }
    private void stopNow(){started=false;handler.removeCallbacks(tick);stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
    @Override public void onDestroy(){started=false;handler.removeCallbacks(tick);if(instance==this)instance=null;super.onDestroy();}
}
