package com.focustodopro.app;

import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FocusShare")
public class FocusSharePlugin extends Plugin {
    @PluginMethod
    public void shareApp(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType("text/plain");
                intent.putExtra(Intent.EXTRA_SUBJECT, "Focus Pro Personal Edition");
                intent.putExtra(Intent.EXTRA_TEXT, "Try Focus Pro Personal Edition - plan your tasks and stay focused. https://focustodopro.vercel.app/");
                getActivity().startActivity(Intent.createChooser(intent, "Share Focus Pro Personal Edition"));
                call.resolve();
            } catch (Exception ex) {
                call.reject("Could not open Android sharing.");
            }
        });
    }
}
