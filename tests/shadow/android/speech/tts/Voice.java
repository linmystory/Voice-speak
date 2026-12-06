package android.speech.tts;

import java.util.Locale;
import java.util.Set;

// Lớp giả của android.speech.tts.Voice (cùng chữ ký công khai) chỉ dùng khi chạy test
// trên JVM thường.
public class Voice {
    private final String name;
    private final Locale locale;
    private final boolean requiresNetwork;
    private final Set<String> features;

    public Voice(String name, Locale locale, int quality, int latency,
                 boolean requiresNetworkConnection, Set<String> features) {
        this.name = name;
        this.locale = locale;
        this.requiresNetwork = requiresNetworkConnection;
        this.features = features;
    }

    public String getName() { return name; }
    public Locale getLocale() { return locale; }
    public boolean isNetworkConnectionRequired() { return requiresNetwork; }
    public Set<String> getFeatures() { return features; }
}
