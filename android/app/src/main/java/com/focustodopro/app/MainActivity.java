package com.focustodopro.app;

import android.graphics.Color;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowManager;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static java.lang.ref.WeakReference<MainActivity> current=new java.lang.ref.WeakReference<>(null);
    static void openUpdateConfirmation(android.content.Intent intent){MainActivity a=current.get();if(a!=null&&a.hasWindowFocus())a.runOnUiThread(()->{try{a.startActivity(intent);}catch(Exception ignored){}}); }
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(NotificationSchedulerPlugin.class);
        registerPlugin(FocusSharePlugin.class);
        registerPlugin(FocusTimerPlugin.class);
        super.onCreate(savedInstanceState);
        current=new java.lang.ref.WeakReference<>(this);
        UpdateCheckJob.schedule(this);
        android.webkit.WebSettings webSettings = getBridge().getWebView().getSettings();
        webSettings.setSupportZoom(false);
        webSettings.setBuiltInZoomControls(false);
        webSettings.setDisplayZoomControls(false);



        // Android 15+ enforces edge-to-edge. Keep the entire web viewport,
        // including fixed-position overlays, inside the native safe rectangle.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowManager.LayoutParams params = getWindow().getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            getWindow().setAttributes(params);
        }
        View decor = getWindow().getDecorView();
        decor.setBackgroundColor(Color.rgb(16, 20, 32));
        WindowCompat.getInsetsController(getWindow(), decor).setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), decor).setAppearanceLightNavigationBars(false);
        WindowCompat.getInsetsController(getWindow(), decor).setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        ViewCompat.setOnApplyWindowInsetsListener(decor, (view, insets) -> {
            int bars = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
            boolean immersive = !insets.isVisible(WindowInsetsCompat.Type.statusBars())
                && !insets.isVisible(WindowInsetsCompat.Type.navigationBars());
            Insets safe = immersive ? Insets.NONE : insets.getInsets(bars);
            view.setBackgroundColor(immersive ? Color.BLACK : Color.rgb(16, 20, 32));
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            int bottom = Math.max(safe.bottom, ime.bottom);
            view.setPadding(safe.left, safe.top, safe.right, bottom);
            // Native layout owns these insets; prevent double web padding.
            return new WindowInsetsCompat.Builder(insets)
                .setInsets(bars, Insets.NONE)
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .setVisible(WindowInsetsCompat.Type.ime(), false)
                .build();
        });
        ViewCompat.requestApplyInsets(decor);
    }
}
