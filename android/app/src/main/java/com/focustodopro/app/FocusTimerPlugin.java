package com.focustodopro.app;
import android.content.Intent;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="FocusTimer")
public class FocusTimerPlugin extends Plugin {
    @Override public void load(){FocusTimerService.plugin=this;}
    public void emit(JSObject event){notifyListeners("action",event,true);}
    @PluginMethod public void sync(PluginCall call){
        try{
            JSObject state=call.getObject("state");
            if(state==null){call.reject("Missing timer state");return;}
            Intent i=new Intent(getContext(),FocusTimerService.class).setAction("sync").putExtra("state",state.toString());
            if(FocusTimerService.instance!=null)getContext().startService(i);else ContextCompat.startForegroundService(getContext(),i);
            call.resolve();
        }catch(Exception e){call.reject("Timer notification unavailable",e);}
    }
    @PluginMethod public void pendingAction(PluginCall call){JSObject r=new JSObject();r.put("event",FocusTimerService.pending);call.resolve(r);}
    @PluginMethod public void acknowledge(PluginCall call){
        JSObject p=FocusTimerService.pending;
        if(p!=null&&p.optString("id").equals(call.getString("id")))FocusTimerService.pending=null;
        call.resolve();
    }
    @PluginMethod public void stop(PluginCall call){
        FocusTimerService.pending=null;
        getContext().stopService(new Intent(getContext(),FocusTimerService.class));call.resolve();
    }
}
