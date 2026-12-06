package android.util;

// Lớp giả của android.util.Log chỉ dùng khi chạy test trên JVM thường
// (android.jar chỉ chứa stub ném "Stub!"). Nuốt mọi lời gọi log.
public final class Log {
    private Log() {}
    public static int v(String tag, String msg) { return 0; }
    public static int d(String tag, String msg) { return 0; }
    public static int i(String tag, String msg) { return 0; }
    public static int w(String tag, String msg) { return 0; }
    public static int w(String tag, String msg, Throwable tr) { return 0; }
    public static int e(String tag, String msg) { return 0; }
    public static int e(String tag, String msg, Throwable tr) { return 0; }
}
