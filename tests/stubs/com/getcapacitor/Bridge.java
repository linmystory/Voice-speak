package com.getcapacitor;
public class Bridge {
    public android.webkit.WebView getWebView() { return null; }
    public void releaseCall(PluginCall call) {}
    public void releaseCall(String callbackId) {}
}
