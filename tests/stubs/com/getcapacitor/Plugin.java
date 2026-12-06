package com.getcapacitor;
import android.content.Context;
import android.content.res.Configuration;
import androidx.appcompat.app.AppCompatActivity;
public class Plugin {
    public void load() {}
    public Context getContext() { return null; }
    public AppCompatActivity getActivity() { return null; }
    protected void notifyListeners(String eventName, JSObject data, boolean retainUntilConsumed) {}
    protected void notifyListeners(String eventName, JSObject data) {}
    protected boolean hasListeners(String eventName) { return false; }
    protected void handleOnConfigurationChanged(Configuration newConfig) {}
    protected void handleOnStart() {}
    protected void handleOnResume() {}
    protected void handleOnPause() {}
    protected void handleOnStop() {}
    protected void handleOnDestroy() {}
}
