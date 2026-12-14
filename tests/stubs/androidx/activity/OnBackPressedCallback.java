package androidx.activity;
// Stub tối thiểu của androidx.activity.OnBackPressedCallback (chỉ để biên dịch MainActivity.java khi test).
public abstract class OnBackPressedCallback {
    private boolean enabled;
    public OnBackPressedCallback(boolean enabled) { this.enabled = enabled; }
    public final void setEnabled(boolean enabled) { this.enabled = enabled; }
    public final boolean isEnabled() { return enabled; }
    public abstract void handleOnBackPressed();
}
