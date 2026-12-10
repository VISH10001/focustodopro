package com.focustodopro.app;

import android.content.Intent;
import android.app.PendingIntent;
import android.content.pm.PackageInstaller;
import android.os.Handler;
import android.os.Looper;
import java.util.concurrent.atomic.AtomicBoolean;
import java.io.OutputStream;
import java.io.FileInputStream;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private volatile int activeInstall = -1;
    private final PackageInstaller.SessionCallback installCallback = new PackageInstaller.SessionCallback(){
      public void onCreated(int id){}
      public void onBadgingChanged(int id){}
      public void onActiveChanged(int id,boolean active){}
      public void onProgressChanged(int id,float progress){
        if(id!=activeInstall || progress<=0.80f || !getContext().getSharedPreferences(UpdateNotice.PREF,0).getBoolean("installPending",false))return;
        UpdateNotice.post(getContext(),UpdateNotice.ID,"Installing Focus Pro Personal Edition update","Android installer is processing the update.",Math.min(99,Math.round(progress*100)),true,null);
      }
      public void onFinished(int id,boolean success){if(id==activeInstall){activeInstall=-1;busy.set(false);}}
    };
    @Override public void load(){
      UpdateNotice.init(getContext());
      UpdateNotice.installed(getContext());
      getContext().getPackageManager().getPackageInstaller().registerSessionCallback(installCallback,new Handler(Looper.getMainLooper()));
    }
    @Override protected void handleOnDestroy(){
      getContext().getPackageManager().getPackageInstaller().unregisterSessionCallback(installCallback);
      super.handleOnDestroy();
    }
    @PluginMethod public void notifyAvailable(PluginCall call){
      Integer code=call.getInt("versionCode");
      String version=call.getString("versionName");
      try{if(code!=null&&version!=null&&code>getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0).versionCode)UpdateNotice.available(getContext(),code,version);}
      catch(Exception ignored){}
      call.resolve();
    }

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);

            JSObject result = new JSObject();
            result.put("versionCode", info.versionCode);
            result.put("versionName", info.versionName);
            call.resolve(result);

        } catch (Exception e) {
            call.reject("Could not read app version: " + e.getMessage());
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        String expectedHash = call.getString("sha256");

        if (url == null || !url.startsWith("https://")) {
            call.reject("A valid HTTPS APK URL is required.");
            return;
        }

        if (expectedHash == null || !expectedHash.matches("(?i)[a-f0-9]{64}")) {
            call.reject("A valid SHA-256 checksum is required.");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !getContext().getPackageManager().canRequestPackageInstalls()) {

            Intent settingsIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );

            getActivity().startActivity(settingsIntent);

            JSObject result = new JSObject();
            result.put("permissionRequired", true);
            call.resolve(result);
            return;
        }

        if(!busy.compareAndSet(false,true)){call.reject("An update is already running.");return;}
        UpdateNotice.begin(getContext());
        executor.execute(() -> {
            HttpURLConnection connection = null;
            File apkFile = null;
            int sessionId=-1;
            boolean committed=false;

            try {
                apkFile = new File(
                    getContext().getCacheDir(),
                    "focustodopro-update.apk"
                );

                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(30000);
                connection.setInstanceFollowRedirects(true);
                connection.connect();

                if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
                    throw new Exception("APK download failed. HTTP " +
                        connection.getResponseCode());
                }

                long totalBytes = connection.getContentLengthLong();

                if (totalBytes > 300L * 1024L * 1024L) {
                    throw new Exception("APK exceeds the 300 MB download limit.");
                }

                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long downloaded = 0;
                int lastProgress = -1;
                long lastNotice=0;

                try (InputStream input = connection.getInputStream();
                     FileOutputStream output = new FileOutputStream(apkFile)) {

                    byte[] buffer = new byte[8192];
                    int count;

                    while ((count = input.read(buffer)) != -1) {
                        output.write(buffer, 0, count);
                        digest.update(buffer, 0, count);
                        downloaded += count;
                        if (downloaded > 300L * 1024L * 1024L) throw new Exception("APK exceeds the 300 MB download limit.");

                        int progress = totalBytes > 0 ? (int) (downloaded * 100 / totalBytes) : 0;
                        if (progress != lastProgress || downloaded == totalBytes) {
                            lastProgress = progress;
                            JSObject progressData = new JSObject();
                            progressData.put("progress", progress);
                            progressData.put("bytesDownloaded", downloaded);
                            progressData.put("totalBytes", totalBytes);
                            notifyListeners("downloadProgress", progressData);
                        }
                        long now=android.os.SystemClock.elapsedRealtime();
                        if(now-lastNotice>=500 || downloaded==totalBytes){lastNotice=now;UpdateNotice.download(getContext(),downloaded,totalBytes);}
                    }
                }
                UpdateNotice.post(getContext(),UpdateNotice.ID,"Verifying Focus Pro Personal Edition update","Checking APK integrity and version.",-2,true,null);

                StringBuilder actualHash = new StringBuilder();

                for (byte b : digest.digest()) {
                    actualHash.append(String.format("%02x", b));
                }

                if (!actualHash.toString().equalsIgnoreCase(expectedHash)) {
                    apkFile.delete();
                    throw new Exception("APK security verification failed. Checksum mismatch.");
                }

                PackageInfo candidate = getContext().getPackageManager().getPackageArchiveInfo(apkFile.getAbsolutePath(), 0);
                PackageInfo installed = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
                if (candidate == null || !getContext().getPackageName().equals(candidate.packageName) || candidate.versionCode <= installed.versionCode) {
                    apkFile.delete();
                    throw new Exception("APK package or version validation failed.");
                }
                PackageInstaller installer=getContext().getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(getContext().getPackageName());
                params.setSize(apkFile.length());
                if(Build.VERSION.SDK_INT>=31)params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
                sessionId=installer.createSession(params);activeInstall=sessionId;
                UpdateNotice.post(getContext(),UpdateNotice.ID,"Preparing installation","Preparing verified APK for Android.",-2,true,null);
                try(PackageInstaller.Session session=installer.openSession(sessionId);
                    InputStream in=new FileInputStream(apkFile);
                    OutputStream out=session.openWrite("base.apk",0,apkFile.length())){
                    byte[] buffer=new byte[65536];int count;
                    while((count=in.read(buffer))!=-1)out.write(buffer,0,count);
                    session.fsync(out);out.close();
                    getContext().getSharedPreferences(UpdateNotice.PREF,0).edit().putBoolean("installPending",true).putInt("previousCode",installed.versionCode).putInt("session",sessionId).apply();
                    Intent status=new Intent(getContext(),UpdateInstallReceiver.class).setAction("com.focustodopro.app.UPDATE_INSTALL_STATUS");
                    PendingIntent result=PendingIntent.getBroadcast(getContext(),sessionId,status,PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0));
                    session.commit(result.getIntentSender());committed=true;
                }
                JSObject result=new JSObject();result.put("permissionRequired",false);result.put("downloaded",true);call.resolve(result);

            } catch (Exception e) {
                if(sessionId>=0&&!committed){try{getContext().getPackageManager().getPackageInstaller().abandonSession(sessionId);}catch(Exception ignored){}}
                if(!committed)getContext().getSharedPreferences(UpdateNotice.PREF,0).edit().remove("installPending").remove("session").apply();
                UpdateNotice.post(getContext(),UpdateNotice.ID,"Focus Pro Personal Edition update failed","Download or verification failed. Open the app to retry.",-1,false,null);
                call.reject("Update failed: " + e.getMessage());

            } finally {
                if(apkFile!=null)apkFile.delete();
                if(!committed){activeInstall=-1;busy.set(false);}
                if (connection != null) {
                    connection.disconnect();
                }
            }
        });
    }
}

