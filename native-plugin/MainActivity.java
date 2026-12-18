package com.docdoc.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.util.Log;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

// ============================================================================
// File này THAY THẾ cho file MainActivity.java mặc định mà Capacitor tự tạo
// ra tại: android/app/src/main/java/com/docdoc/app/MainActivity.java
//
// Điểm khác biệt so với bản mặc định:
//   1) registerPlugin(TtsFileSaverPlugin.class) để Capacitor biết nạp plugin
//      TtsFileSaverPlugin mà ta viết tay.
//   2) Bọc registerPlugin() trong try/catch: nếu vì lý do nào đó việc đăng ký
//      plugin thất bại (ví dụ lỗi build/thiếu class do quên copy file), ứng
//      dụng vẫn mở lên bình thường và chạy được ở chế độ Web Speech API
//      (JS trong www/index.html đã tự kiểm tra window.Capacitor.Plugins và
//      chuyển sang thông báo phù hợp) thay vì bị crash ngay khi khởi động.
// ============================================================================
public class MainActivity extends BridgeActivity {

    private static final String TAG = "MainActivity";

    private static volatile String shared = "";

    @CapacitorPlugin(name = "ShareBox")
    public static class ShareBox extends Plugin {
        @PluginMethod
        public void take(PluginCall call) {
            JSObject result = new JSObject();
            result.put("text", shared);
            shared = "";
            call.resolve(result);
        }
    }

    @SuppressWarnings("unchecked")
    private void registerOptionalPlugin(String simpleName) {
        try {
            registerPlugin((Class<? extends com.getcapacitor.Plugin>) Class.forName(getPackageName() + "." + simpleName));
        } catch (Throwable ignored) {
            // không có lớp này trong bản build: bỏ qua
        }
    }

    private void capture(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text != null) shared = text.subSequence(0, Math.min(text.length(), 25000)).toString();
        intent.removeExtra(Intent.EXTRA_TEXT);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        capture(intent);
        super.onNewIntent(intent);
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        try {
            registerPlugin(TtsFileSaverPlugin.class);
        } catch (Throwable t) {
            Log.e(TAG, "Không thể đăng ký TtsFileSaverPlugin, ứng dụng sẽ chạy" +
                    " ở chế độ giới hạn (chỉ đọc bằng Web Speech API): " + t.getMessage(), t);
        }
        registerPlugin(ShareBox.class);
        registerOptionalPlugin("PdfOcr"); // OCR: chỉ có khi script build bật OCR_ENABLED
        if (savedInstanceState == null) capture(getIntent());
        super.onCreate(savedInstanceState);
        // Nút Back của máy: hỏi trang web trước (window.__onBack trả true nếu đã tự xử lý, ví dụ đóng
        // trang Cài đặt). Không xử lý thì thoát app như mặc định.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) { exitApp(); return; }
                getBridge().getWebView().evaluateJavascript(
                    "(function(){try{return !!(window.__onBack&&window.__onBack());}catch(e){return false;}})()",
                    value -> { if (!"true".equals(value)) exitApp(); });
            }

            private void exitApp() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
            }
        });
    }
}
